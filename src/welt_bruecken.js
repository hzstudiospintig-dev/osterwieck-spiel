// Überführungen über Bodenstraßen (Ole 16.12.2026: „im Ortseingang Dardesheim von Deersheim ist eigentlich eine Brücke dort, wo sich die Straßen kreuzen“).
// Daten: daten/strasse/bruecken.json (werkzeug/bruecken_erzeuge.py): OSM-Brücken (bridge=yes), die eine Fahrstraße kreuzen und dort ≥ 3 m darüber liegen,
// z. B. K 1334 über die B 79-Umgehung Dardesheim, B 79 über die Straße nach Deersheim. Das Kachel-Gelände hat nur eine Höhe je Stelle, deshalb legt
// baue_stadt.py (ebne_wege) solche Brücken auf den Boden. Dieses Modul nimmt die Boden-Wege der Brücke beim Laden der Kachel heraus (kachelDaten) und baut
// ein eigenes Bauwerk: Fahrbahn auf Deckhöhe (gerade zwischen den Rampen), Randlinien, Betonbrüstungen mit Geländer, Unterseite, Widerlager, Pfeiler
// neben der Straße darunter. Fahren: boden(x, z, y) liefert das Deck nur, wenn es höchstens 2 m über y liegt (wer unten fährt, bleibt unten);
// blockiert() kennt die Brüstungen nur auf Deckhöhe. Dasselbe Verfahren wie die Überführungen der A36 (welt_autobahn.js).
import * as THREE from 'three';
import { B as BEL } from './fahrzeuge/untergrund.js';

const K = 250, ZELL = 16;
const zk = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
const C = h => new THREE.Color(h);
const SEG = { um: false };
const FARBE = { fahr: C(0xb8b8b8), beton: C(0x9e9d98), kante: C(0xb3b1aa), pfeiler: C(0x8f8e89), gel: C(0x6f7377), weiss: C(0xf2f2ec) };

class Bau {
	constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; this.n = 0; }
	v(x, y, z, nx, ny, nz, u, w, c) { this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.uv.push(u, w); this.col.push(c.r, c.g, c.b); return this.n++; }
	q(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
	flaeche(P, nx, ny, nz, c) {
		const ax = P[1][0] - P[0][0], ay = P[1][1] - P[0][1], az = P[1][2] - P[0][2], bx = P[2][0] - P[0][0], by = P[2][1] - P[0][1], bz = P[2][2] - P[0][2];
		const dot = (ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz;
		const R = dot >= 0 ? P : [P[0], P[3], P[2], P[1]];
		const i = R.map(p => this.v(p[0], p[1], p[2], nx, ny, nz, 0, 0, c)); this.q(i[0], i[1], i[2], i[3]);
	}
	// Kasten längs (ux, uz): l, b = halbe Länge/Breite, von y0 bis y1
	kasten(x, z, ux, uz, l, b, y0, y1, c, ohneUnten = true) {
		const rx = -uz, rz = ux, E = (a, s, y) => [x + ux * a * l + rx * s * b, y, z + uz * a * l + rz * s * b];
		this.flaeche([E(-1, -1, y1), E(1, -1, y1), E(1, 1, y1), E(-1, 1, y1)], 0, 1, 0, c);
		if (!ohneUnten) this.flaeche([E(-1, -1, y0), E(1, -1, y0), E(1, 1, y0), E(-1, 1, y0)], 0, -1, 0, c);
		this.flaeche([E(-1, -1, y0), E(1, -1, y0), E(1, -1, y1), E(-1, -1, y1)], -rx, 0, -rz, c);
		this.flaeche([E(-1, 1, y0), E(1, 1, y0), E(1, 1, y1), E(-1, 1, y1)], rx, 0, rz, c);
		this.flaeche([E(-1, -1, y0), E(-1, 1, y0), E(-1, 1, y1), E(-1, -1, y1)], -ux, 0, -uz, c);
		this.flaeche([E(1, -1, y0), E(1, 1, y0), E(1, 1, y1), E(1, -1, y1)], ux, 0, uz, c);
	}
	mesh(mat, empfaengt = true, wirft = false) {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setIndex(this.idx);
		const m = new THREE.Mesh(g, mat); m.receiveShadow = empfaengt; m.castShadow = wirft; m.visible = this.idx.length > 0; m.name = 'bruecke';
		return m;
	}
}

export class Bruecken {
	constructor(welt) { this.welt = welt; this.bereit = false; this.liste = []; this.zellen = new Map(); this.sperrZ = new Map(); this.jeKachel = new Map(); this.refY = 0; }

	async lade() {
		try {
			const a = await fetch('daten/strasse/bruecken.json'); if (!a.ok) return;
			this.daten = await a.json();
		} catch (e) { console.warn('Brücken', e); return; }
		for (const d of this.daten.bruecken || []) {
			const pts = []; for (let i = 0; i < d.p.length; i += 2) pts.push([d.p[i], d.p[i + 1]]);
			const u = { k: d.k, b: d.b, o: d.o || '', pts, y: d.y, unter: d.unter || [], hw: d.b / 2 };
			this.liste.push(u);
			for (let i = 0; i < pts.length - 1; i++) {
				const s = { ax: pts[i][0], az: pts[i][1], bx: pts[i + 1][0], bz: pts[i + 1][1], u, i };
				this.trage(this.zellen, s, u.hw + 2);
				// Brüstungen als Hindernis (nur für den, der auf Deckhöhe ist)
				const l = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1, nx = -(s.bz - s.az) / l, nz = (s.bx - s.ax) / l, y = (u.y[i] + u.y[i + 1]) / 2;
				for (const sd of [1, -1]) { const o = sd * (u.hw + 0.25); this.trage(this.sperrZ, { ax: s.ax + nx * o, az: s.az + nz * o, bx: s.bx + nx * o, bz: s.bz + nz * o, y, r: 0.2, top: 1.05, u }, 1); }
			}
			const m = pts[pts.length >> 1], key = Math.floor(m[0] / K) + ',' + Math.floor(m[1] / K);
			if (!this.jeKachel.has(key)) this.jeKachel.set(key, []); this.jeKachel.get(key).push(u);
		}
		this.bereit = this.liste.length > 0;
	}
	trage(H, s, rand) {
		for (let cx = Math.floor((Math.min(s.ax, s.bx) - rand) / ZELL); cx <= Math.floor((Math.max(s.ax, s.bx) + rand) / ZELL); cx++)
			for (let cz = Math.floor((Math.min(s.az, s.bz) - rand) / ZELL); cz <= Math.floor((Math.max(s.az, s.bz) + rand) / ZELL); cz++) { const k = zk(cx, cz); let l = H.get(k); if (!l) H.set(k, l = []); l.push(s); }
	}
	// Nächste Stelle auf einem Deck: { s, f, ab (Abstand von der Mittellinie) } oder null
	naechste(x, z, rand = 0) {
		const l = this.zellen.get(zk(Math.floor(x / ZELL), Math.floor(z / ZELL))); if (!l) return null;
		let best = null;
		for (const s of l) {
			const dx = s.bx - s.ax, dz = s.bz - s.az, f = klemme(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1), 0, 1), ab = Math.hypot(x - s.ax - dx * f, z - s.az - dz * f);
			if (ab <= s.u.hw + rand && (!best || ab < best.ab)) best = { s, f, ab };
		}
		return best;
	}

	// ---------- Kachel laden: Boden-Wege der Brücke heraus, nichts auf/unter dem Deck, was durchstäche ----------
	kachelDaten(t, d) {
		if (!this.bereit) return;
		const K0x = t.i * K, K0z = t.j * K;
		if (d.wege) {
			const bleibt = d.wege.filter(w => {
				if (!w.br || !w.p) return true;
				for (let i = 0; i < w.p.length; i += 2) { const q = this.naechste(w.p[i], w.p[i + 1], 0.6); if (!q || Math.abs(q.s.u.b - w.b) > 0.6) return true; }
				return false; // jeder Punkt liegt auf der Brücke: der Boden-Weg entfällt, das Deck übernimmt
			});
			if (bleibt.length !== d.wege.length) { d.wege = bleibt; t.wege = bleibt; }
		}
		const auf = (x, z, r) => !!this.naechste(x, z, r);
		const sieb = (liste, breite, teiler, r) => {
			if (!liste || !liste.length || typeof liste[0] !== 'number') return liste;
			const neu = []; for (let n = 0; n < liste.length; n += breite) if (!auf(K0x + liste[n] / teiler, K0z + liste[n + 1] / teiler, r)) for (let k = 0; k < breite; k++) neu.push(liste[n + k]);
			return neu;
		};
		d.autos = sieb(d.autos, 7, 10, 2.5); d.baeume = sieb(d.baeume, 5, 10, 3); d.buesche = sieb(d.buesche, 3, 10, 1.5);
		if (d.laternen?.length) { d.laternen = d.laternen.filter(p => !auf(p[0], p[2], 1.5)); t.laternen = d.laternen; }
		if (d.sitze?.length) d.sitze = d.sitze.filter(s => !auf(s[0], s[1], 1.5));
	}

	// ---------- Bauen ----------
	stoffe() {
		if (this.M) return this.M;
		const S = this.welt.S, mk = o => { const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }); m.userData.geteilt = true; return m; };
		this.M = { deck: mk({ map: S.asphalt?.map || null, vertexColors: true, roughness: 0.94 }), strich: mk({ color: 0xf2f2ec, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), beton: mk({ vertexColors: true, roughness: 0.95 }), teil: mk({ vertexColors: true, roughness: 0.55, metalness: 0.3 }) };
		return this.M;
	}
	baueKachel(t) {
		const L = this.bereit && this.jeKachel.get(t.i + ',' + t.j); if (!L) return;
		const M = this.stoffe(), deck = new Bau(), strich = new Bau(), beton = new Bau(), teil = new Bau();
		for (const u of L) this.baueEine(u, deck, strich, beton, teil);
		t.gruppe.add(deck.mesh(M.deck, true, false), strich.mesh(M.strich, true, false), beton.mesh(M.beton, true, true), teil.mesh(M.teil, false, false));
	}
	baueEine(u, deck, strich, beton, teil) {
		const w = this.welt, n = u.pts.length, hw = u.hw, fuss = u.k === 'footway' || u.k === 'path' || u.k === 'cycleway';
		const F = [];
		for (let i = 0; i < n; i++) {
			const a = u.pts[Math.max(0, i - 1)], b = u.pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
			F.push({ x: u.pts[i][0], z: u.pts[i][1], y: u.y[i] + 0.06, tx: dx / l, tz: dz / l, s: i ? F[i - 1].s + Math.hypot(u.pts[i][0] - u.pts[i - 1][0], u.pts[i][1] - u.pts[i - 1][1]) : 0 });
		}
		const ort = (p, o, dy = 0) => [p.x - p.tz * o, p.y + dy, p.z + p.tx * o];
		// Anschluss an die Kachelstraße: 1,2 m Fahrbahn vor/hinter dem Deck, 2 cm tiefer (die Straße liegt darüber; ohne das sah man einen hellen Spalt)
		for (const [p, sg] of [[F[0], -1], [F[n - 1], 1]]) {
			const q = { ...p, x: p.x + p.tx * sg * 1.2, z: p.z + p.tz * sg * 1.2, y: p.y - 0.02 }, r0 = { ...p, y: p.y - 0.005 };
			const [P0, P1] = sg < 0 ? [q, r0] : [r0, q], c = fuss ? FARBE.gel : FARBE.fahr;
			const A = ort(P0, -hw), B = ort(P0, hw), D = ort(P1, -hw), E = ort(P1, hw);
			deck.q(deck.v(A[0], A[1], A[2], 0, 1, 0, -hw / 4, 0, c), deck.v(B[0], B[1], B[2], 0, 1, 0, hw / 4, 0, c), deck.v(E[0], E[1], E[2], 0, 1, 0, hw / 4, 0.3, c), deck.v(D[0], D[1], D[2], 0, 1, 0, -hw / 4, 0.3, c));
		}
		const dicke = fuss ? 0.5 : 1.1, rand = hw + 0.45;
		for (let i = 0; i < n - 1; i++) {
			const p0 = F[i], p1 = F[i + 1];
			// Fahrbahn
			const A = ort(p0, -hw), B = ort(p0, hw), D = ort(p1, -hw), E = ort(p1, hw), c = fuss ? FARBE.gel : FARBE.fahr;
			const a = deck.v(A[0], A[1], A[2], 0, 1, 0, -hw / 4, p0.s / 4, c), b = deck.v(B[0], B[1], B[2], 0, 1, 0, hw / 4, p0.s / 4, c), cc = deck.v(E[0], E[1], E[2], 0, 1, 0, hw / 4, p1.s / 4, c), d = deck.v(D[0], D[1], D[2], 0, 1, 0, -hw / 4, p1.s / 4, c);
			deck.q(a, b, cc, d);
			// Kappen (Randstreifen), Brüstung, Geländer
			for (const sd of [-1, 1]) {
				const o = sd * (hw + 0.225), P = ort(p0, o), Q = ort(p1, o), l = Math.hypot(Q[0] - P[0], Q[2] - P[2]) || 1, ux = (Q[0] - P[0]) / l, uz = (Q[2] - P[2]) / l, mx = (P[0] + Q[0]) / 2, mz = (P[2] + Q[2]) / 2, my = (P[1] + Q[1]) / 2;
				beton.kasten(mx, mz, ux, uz, l / 2 + 0.01, 0.225, my - dicke, my + 0.15, FARBE.kante);       // Kappe 15 cm hoch
				beton.kasten(mx + (-uz) * sd * 0.12, mz + ux * sd * 0.12, ux, uz, l / 2 + 0.01, 0.1, my + 0.15, my + 0.55, FARBE.beton); // niedrige Betonbrüstung
				teil.kasten(mx + (-uz) * sd * 0.12, mz + ux * sd * 0.12, ux, uz, l / 2 + 0.01, 0.035, my + 1.0, my + 1.06, FARBE.pfeiler, false); // Handlauf
				const m = Math.max(1, Math.round(l / 2));
				for (let k = 0; k < m; k++) { const f = (k + 0.5) / m; teil.kasten(P[0] + (Q[0] - P[0]) * f + (-uz) * sd * 0.12, P[2] + (Q[2] - P[2]) * f + ux * sd * 0.12, ux, uz, 0.025, 0.025, P[1] + (Q[1] - P[1]) * f + 0.55, P[1] + (Q[1] - P[1]) * f + 1.0, FARBE.pfeiler); }
			}
			// Unterseite und Seitenflächen des Überbaus
			const U = [ort(p0, -rand, -dicke), ort(p0, rand, -dicke), ort(p1, rand, -dicke), ort(p1, -rand, -dicke)];
			beton.flaeche(U, 0, -1, 0, FARBE.beton);
			for (const sd of [-1, 1]) { const P = ort(p0, sd * rand, -dicke), Q = ort(p1, sd * rand, -dicke), P2 = ort(p0, sd * rand, 0.15), Q2 = ort(p1, sd * rand, 0.15); beton.flaeche([P, Q, Q2, P2], -p0.tz * sd, 0, p0.tx * sd, FARBE.kante); }
			// Randlinien und Mittellinie (Kreis-/Landes-/Bundesstraßen)
			if (!fuss && ['primary', 'secondary', 'tertiary', 'trunk'].includes(u.k)) {
				const linie = (o, br, gestrichelt) => {
					if (gestrichelt && Math.floor(p0.s / 6) % 2) return;
					const P = ort(p0, o - br / 2, 0.012), P2 = ort(p0, o + br / 2, 0.012), Q = ort(p1, o - br / 2, 0.012), Q2 = ort(p1, o + br / 2, 0.012);
					const i0 = strich.v(P[0], P[1], P[2], 0, 1, 0, 0, 0, FARBE.weiss), i1 = strich.v(P2[0], P2[1], P2[2], 0, 1, 0, 0, 0, FARBE.weiss), i2 = strich.v(Q2[0], Q2[1], Q2[2], 0, 1, 0, 0, 0, FARBE.weiss), i3 = strich.v(Q[0], Q[1], Q[2], 0, 1, 0, 0, 0, FARBE.weiss);
					strich.q(i0, i1, i2, i3);
				};
				linie(-hw + 0.3, 0.15, false); linie(hw - 0.3, 0.15, false); if (hw > 2.6) linie(0, 0.12, true);
			}
		}
		// Widerlager an beiden Enden: Betonwand vom Deck bis 1,5 m in den Boden
		for (const [p, sg] of [[F[0], 1], [F[n - 1], -1]]) {
			const g = Math.min(w.hoehe(p.x, p.z), p.y - dicke) - 1.5;
			beton.kasten(p.x + p.tx * sg * 0.5, p.z + p.tz * sg * 0.5, -p.tz, p.tx, rand + 0.3, 0.5, g, p.y - dicke + 0.02, FARBE.pfeiler);
		}
		// Pfeiler: wo der Boden mehr als 2,5 m unter dem Deck liegt, alle ~16 m, nicht auf der Straße darunter (Abstand ≥ halbe Breite + 2,5 m)
		let letzte = -99;
		for (let i = 1; i < n - 1; i++) {
			const p = F[i]; if (p.s - letzte < 16 || p.s < 8 || F[n - 1].s - p.s < 8) continue;
			if (u.unter.some(q => { const l = Math.hypot(q.dx, q.dz) || 1, nx = -q.dz / l, nz = q.dx / l; return Math.abs((p.x - q.x) * nx + (p.z - q.z) * nz) < q.b / 2 + 2.5; })) continue;
			const g = w.hoehe(p.x, p.z); if (p.y - dicke - g < 2.5) continue;
			for (const sd of fuss ? [0] : [-1, 1]) beton.kasten(p.x - p.tz * sd * hw * 0.55, p.z + p.tx * sd * hw * 0.55, p.tx, p.tz, 0.45, 0.45, g - 1, p.y - dicke + 0.02, FARBE.pfeiler);
			beton.kasten(p.x, p.z, -p.tz, p.tx, rand, 0.5, p.y - dicke - 0.6, p.y - dicke + 0.02, FARBE.pfeiler, false); // Pfeilerkopf (Querriegel)
			letzte = p.s;
		}
	}

	// ---------- Fahren ----------
	boden(x, z, y) {
		if (!this.bereit || !(y > -500)) return null;
		const q = this.naechste(x, z, 0.25); if (!q) return null;
		const s = q.s, dy = s.u.y[s.i] + (s.u.y[s.i + 1] - s.u.y[s.i]) * q.f + 0.06;
		if (dy > y + 2.0) return null;          // Deck weit über dem Fragenden: er ist unten (Straße unter der Brücke)
		this.refY = y;
		return { y: dy, b: BEL.ASPHALT };
	}
	blockiert(x, z, r, y) {
		if (!this.bereit) return null;
		const l = this.sperrZ.get(zk(Math.floor(x / ZELL), Math.floor(z / ZELL))); if (!l) return null;
		const yy = y ?? this.refY;
		for (const s of l) {
			if (Math.abs(yy - s.y) > 3.2) continue;
			const dx = s.bx - s.ax, dz = s.bz - s.az, f = klemme(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
			if (Math.hypot(x - s.ax - dx * f, z - s.az - dz * f) - s.r < r) { const top = s.y + s.top; return { zaun: true, top, oben: top, art: 'l', seg: SEG, umfahrbar: false }; }
		}
		return null;
	}
}
