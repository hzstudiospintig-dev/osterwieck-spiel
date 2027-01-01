// Überführungen über Bodenstraßen (Wunsch 16.12.2026: „im Ortseingang Dardesheim von Deersheim ist eigentlich eine Brücke dort, wo sich die Straßen kreuzen“).
// Daten: daten/strasse/bruecken.json (werkzeug/bruecken_erzeuge.py): OSM-Brücken (bridge=yes), die eine Fahrstraße kreuzen und dort ≥ 3 m darüber liegen,
// z. B. K 1334 über die B 79-Umgehung Dardesheim, B 79 über die Straße nach Deersheim. Das Kachel-Gelände hat nur eine Höhe je Stelle, deshalb legt
// baue_stadt.py (ebne_wege) solche Brücken auf den Boden. Dieses Modul nimmt die Boden-Wege der Brücke beim Laden der Kachel heraus (kachelDaten) und baut
// ein eigenes Bauwerk: Fahrbahn auf Deckhöhe (gerade zwischen den Rampen), Randlinien, Betonbrüstungen mit Geländer, Unterseite, Widerlager, Pfeiler
// neben der Straße darunter. Fahren: boden(x, z, y) liefert das Deck nur, wenn es höchstens 2 m über y liegt (wer unten fährt, bleibt unten);
// blockiert() kennt die Brüstungen nur auf Deckhöhe. Dasselbe Verfahren wie die Überführungen der A36 (welt_autobahn.js).
import * as THREE from 'three';
import { B as BEL } from './fahrzeuge/untergrund.js';
import { zusatzLichter } from './tageszeit.js';
import { SPERR_PRUEFER } from './talwiese/sperre.js'; // nichts wächst durch die Fahrbahn

const K = 250, ZELL = 16;
const zk = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
const C = h => new THREE.Color(h);
const SEG = { um: false };
const FARBE = { fahr: C(0xb8b8b8), beton: C(0x9e9d98), kante: C(0xb3b1aa), pfeiler: C(0x8f8e89), gel: C(0x6f7377), weiss: C(0xf2f2ec), voll: C(0xffffff), hell: C(0xd6d6d6), geh: C(0xb9b9b4), holz: [C(0x8a6f52), C(0x7c6248), C(0x94795b), C(0x84694c)], holzDunkel: C(0x4d3d2d), pfosten: C(0x6f5840), orange: C(0xd8502c), stahl: C(0x39424a) };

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
	kasten(x, z, ux, uz, l, b, y0, y1, c, ohneUnten = true, steig = 0) { // steig = Höhe am Ende minus Mitte (Geländer folgt der Neigung)
		const rx = -uz, rz = ux, E = (a, s, y) => [x + ux * a * l + rx * s * b, y + a * steig, z + uz * a * l + rz * s * b];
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
	constructor(welt) { this.welt = welt; this.bereit = false; this.liste = []; this.zellen = new Map(); this.sperrZ = new Map(); this.jeKachel = new Map(); this.kleinIn = new Set(); this.refY = 0; }

	async lade() {
		try {
			const a = await fetch('daten/strasse/bruecken.json'); if (!a.ok) return;
			this.daten = await a.json();
		} catch (e) { console.warn('Brücken', e); return; }
		let klein = []; try { const a = await fetch('daten/strasse/bruecken_klein.json'); if (a.ok) klein = (await a.json()).bruecken || []; } catch (e) { console.warn('kleine Brücken', e); } // über Bäche, Gräben, Bahn, Wege (werkzeug/bruecken_klein.py, 31.12.2026)
		const ilseWeg = new Set((this.welt.ilse?.bereit ? this.welt.ilse.d.klein_weg || [] : []).map(p => p[0] + '_' + p[1])); // kleine Brücken, die die Ilse-Brücken ersetzen (Strecke verlängert 01.01.2027)
		if (ilseWeg.size) klein = klein.filter(d => !ilseWeg.has(d.p[0] + '_' + d.p[1]));
		for (const d of [...(this.daten.bruecken || []), ...klein, ...(this.welt.ilse?.bereit ? this.welt.ilse.d.bruecken : [])]) { // dazu die Brücken über die Ilse (ilse.js)
			const pts = []; for (let i = 0; i < d.p.length; i += 2) pts.push([d.p[i], d.p[i + 1]]);
			const u = { k: d.k, b: d.b, o: d.o || '', pts, y: d.y, unter: d.unter || [], hw: d.b / 2, fl: d.fl || 0, dicke: d.dicke, deckel: d.deckel || 0, offen: d.offen || null, klein: d.klein || 0, holz: d.holz || 0, spirale: d.spirale || 0, maste: d.maste || null, hg: d.b / 2 + (d.gw || 0), gw: d.gw || 0, ohne: d.ohne || d.deckel || 0 };
			if (u.klein) { const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]), r = u.hw + 3; for (let i = Math.floor((Math.min(...xs) - r) / K); i <= Math.floor((Math.max(...xs) + r) / K); i++) for (let j = Math.floor((Math.min(...zs) - r) / K); j <= Math.floor((Math.max(...zs) + r) / K); j++) this.kleinIn.add(i + ',' + j); }
			this.liste.push(u);
			for (let i = 0; i < pts.length - 1; i++) {
				const s = { ax: pts[i][0], az: pts[i][1], bx: pts[i + 1][0], bz: pts[i + 1][1], u, i };
				this.trage(this.zellen, s, u.hg + 2);
				// Brüstungen als Hindernis (nur für den, der auf Deckhöhe ist)
				const l = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1, nx = -(s.bz - s.az) / l, nz = (s.bx - s.ax) / l, y = (u.y[i] + u.y[i + 1]) / 2;
				if (!u.ohne) for (const sd of [1, -1]) {
					const o = sd * (u.hg + 0.25), ux = (s.bx - s.ax) / l, uz = (s.bz - s.az) / l, k0 = i === 0 ? Math.min(1.2, l * 0.45) : 0, k1 = i === pts.length - 2 ? Math.min(1.2, l * 0.45) : 0; // Kollision: Brüstung beginnt 1,2 m hinter dem Deckanfang und endet 1,2 m davor (kreuzende Wege am Deckende, 31.12.2026)
					this.trage(this.sperrZ, { ax: s.ax + nx * o + ux * k0, az: s.az + nz * o + uz * k0, bx: s.bx + nx * o - ux * k1, bz: s.bz + nz * o - uz * k1, y, r: 0.2, top: 1.05, u, i }, 1);
				}
			}
			const m = pts[pts.length >> 1], key = Math.floor(m[0] / K) + ',' + Math.floor(m[1] / K);
			if (!this.jeKachel.has(key)) this.jeKachel.set(key, []); this.jeKachel.get(key).push(u);
		}
		// Zwei Decks nebeneinander (Straße und Fußweg über die Ilse): kein Geländer dort, wo es auf dem Nachbardeck stünde
		for (const l of this.sperrZ.values()) for (let k = l.length - 1; k >= 0; k--) { const s = l[k]; if ([0.02, 0.25, 0.5, 0.75, 0.98].some(f => { const x = s.ax + (s.bx - s.ax) * f, z = s.az + (s.bz - s.az) * f; return this.luecke(x, z, s.u) || this.nachbar(x, z, s.u, s.i, s.y); })) l.splice(k, 1); }
		this.bereit = this.liste.length > 0;
		for (const u of this.liste) if (u.klein) { const w = { k: u.k, o: u.o, b: u.b, p: u.pts[0] }; u.art = this.welt.belag(w); if (u.art === 'feldweg' || u.art === 'plattenweg') u.art = u.holz ? u.art : 'betonplatte'; u.code = u.holz ? BEL.PFLASTER : this.welt.belagCode(w, u.art); }
		SPERR_PRUEFER.push((x, z) => { const q = this.naechste(x, z, 0.4); return !!q && !!q.s.u.klein; });
	}
	trage(H, s, rand) {
		for (let cx = Math.floor((Math.min(s.ax, s.bx) - rand) / ZELL); cx <= Math.floor((Math.max(s.ax, s.bx) + rand) / ZELL); cx++)
			for (let cz = Math.floor((Math.min(s.az, s.bz) - rand) / ZELL); cz <= Math.floor((Math.max(s.az, s.bz) + rand) / ZELL); cz++) { const k = zk(cx, cz); let l = H.get(k); if (!l) H.set(k, l = []); l.push(s); }
	}
	nachbar(x, z, u, nr = -1, y = null) { // steht (x, z) auf einem anderen Deck (oder auf einem anderen Stück des eigenen, Innenseite scharfer Knicke)?
		for (const s of this.zellen.get(zk(Math.floor(x / ZELL), Math.floor(z / ZELL))) || []) {
			const v = s.u, eigen = v === u; if ((!v.fl && y === null) || (eigen && s.i === nr)) continue; // große Decks nur mit Höhenvergleich (Auffahrten, die auf der Brücke zusammenlaufen: Ilsenburg, 31.12.2026)
			const dx = s.bx - s.ax, dz = s.bz - s.az, f = klemme(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
			if (Math.hypot(x - s.ax - dx * f, z - s.az - dz * f) < v.hg + (eigen ? 0.05 : 0.3) && !(y !== null && Math.abs(v.y[s.i] + (v.y[s.i + 1] - v.y[s.i]) * f - y) > 1.5)) return true; // Spiralrampe: das Stück eine Windung höher zählt nicht (31.12.2026)
		}
		return false;
	}
	luecke(x, z, u) { return !!u.offen && u.offen.some(o => Math.hypot(x - o[0], z - o[1]) < o[2]); } // Geländerlücke für einmündende Wege
	// Meter hinter dem Ende des Decks (0 = auf dem Deck)
	dahinter(q, x, z) { const e = q.s; if (!(e.i === 0 && q.f === 0 || e.i === e.u.pts.length - 2 && q.f === 1)) return 0; const l = Math.hypot(e.bx - e.ax, e.bz - e.az) || 1; return Math.abs((x - (q.f ? e.bx : e.ax)) * (e.bx - e.ax) + (z - (q.f ? e.bz : e.az)) * (e.bz - e.az)) / l; }
	// Nächste Stelle auf einem Deck: { s, f, ab (Abstand von der Mittellinie) } oder null
	naechste(x, z, rand = 0, y = null) { // y: Höhe des Fragenden; Decks mehr als 2 m darüber zählen dann nicht (Spiralrampe unter dem eigenen Steg)
		const l = this.zellen.get(zk(Math.floor(x / ZELL), Math.floor(z / ZELL))); if (!l) return null;
		let best = null;
		for (const s of l) {
			const dx = s.bx - s.ax, dz = s.bz - s.az, f = klemme(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1), 0, 1), ab = Math.hypot(x - s.ax - dx * f, z - s.az - dz * f);
			if (y !== null && s.u.y[s.i] + (s.u.y[s.i + 1] - s.u.y[s.i]) * f > y + 1.94) continue;
			if (ab <= s.u.hg + rand && (!best || ab < best.ab)) best = { s, f, ab };
		}
		return best;
	}

	// ---------- Kachel laden: Boden-Wege der Brücke heraus, nichts auf/unter dem Deck, was durchstäche ----------
	kachelDaten(t, d) {
		if (!this.bereit) return;
		const K0x = t.i * K, K0z = t.j * K;
		// Brücken über die Ilse: jeder Weg endet am Deck (auch Wege ohne Brücken-Kennung), das Deck übernimmt
		if (d.wege) {
			const neu = [], hatKlein = this.kleinIn.has(t.i + ',' + t.j); let anders = false;
			for (const w of d.wege) {
				if (!w.p || !(hatKlein || this.flussNah(w.p))) { neu.push(w); continue; }
				const auf = p => { const q = this.naechste(p[0], p[1], 0.4), u = q?.s.u; if (!u?.fl || this.dahinter(q, p[0], p[1]) >= 0.1) return false; if (u.deckel || (u.k === w.k && Math.abs(u.b - w.b) < 0.6)) return true; const s = q.s, l = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1; return !!u.klein && q.ab < 0.35 && Math.abs((s.bx - s.ax) * p[3] + (s.bz - s.az) * p[4]) / l > 0.85; }; // kleine Brücke: auch ein anders eingestufter Weg, der in derselben Achse weiterführt
				const pts = []; for (let i = 0; i < w.p.length - 2; i += 2) { const dx = w.p[i + 2] - w.p[i], dz = w.p[i + 3] - w.p[i + 1], L = Math.hypot(dx, dz), m = Math.max(1, Math.ceil(L / 0.5)); for (let k = 0; k < m; k++) pts.push([w.p[i] + dx * k / m, w.p[i + 1] + dz * k / m, k === 0, dx / (L || 1), dz / (L || 1)]); } pts.push([w.p[w.p.length - 2], w.p[w.p.length - 1], true, pts.at(-1)[3], pts.at(-1)[4]]);
				if (!pts.some(p => auf(p))) { neu.push(w); continue; }
				anders = true; let lauf = []; const ab = () => { if (lauf.length > 1) { const p = []; lauf.forEach((q, n) => { if (q[2] || !n || n === lauf.length - 1) p.push(Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100); }); neu.push({ ...w, p }); } lauf = []; };
				for (const p of pts) auf(p) ? ab() : lauf.push(p); ab();
			}
			if (anders) { d.wege = neu; t.wege = neu; }
		}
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

	flussNah(p) { for (let i = 0; i < p.length; i += 2) if (this.welt.ilse?.bereit && this.welt.ilse.naechste(p[i], p[i + 1], 34)) return true; for (let i = 0; i < p.length - 2; i += 2) if (this.welt.ilse?.bereit && this.welt.ilse.naechste((p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2, 34)) return true; return false; }
	// ---------- Bauen ----------
	stoffe() {
		if (this.M) return this.M;
		const S = this.welt.S, mk = o => { const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }); m.userData.geteilt = true; return m; };
		this.M = { deck: mk({ map: S.asphalt?.map || null, vertexColors: true, roughness: 0.94 }), strich: mk({ color: 0xf2f2ec, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), beton: mk({ vertexColors: true, roughness: 0.95 }), teil: mk({ vertexColors: true, roughness: 0.55, metalness: 0.3 }) };
		for (const k of ['kopf', 'pflaster', 'schotter', 'betonplatte']) if (S[k]) this.M['deck_' + k] = mk({ map: S[k].map, vertexColors: true, roughness: 0.94 }); // kleine Brücken: Belag wie die Straße davor
		return this.M;
	}
	baueKachel(t) {
		const L = this.bereit && this.jeKachel.get(t.i + ',' + t.j); if (!L) return;
		const M = this.stoffe(), deck = new Bau(), strich = new Bau(), beton = new Bau(), teil = new Bau();
		const belag = {}; for (const u of L) this.baueEine(u, u.klein && M['deck_' + u.art] ? (belag[u.art] ||= new Bau()) : deck, strich, beton, teil);
		for (const k in belag) t.gruppe.add(belag[k].mesh(M['deck_' + k], true, false));
		t.gruppe.add(deck.mesh(M.deck, true, false), strich.mesh(M.strich, true, false), beton.mesh(M.beton, true, true), teil.mesh(M.teil, false, false));
	}
	baueEine(u, deck, strich, beton, teil) {
		const w = this.welt, n = u.pts.length, hw = u.hw, fuss = u.k === 'footway' || u.k === 'path' || u.k === 'cycleway' || u.k === 'steps' || u.k === 'pedestrian', fussFarbe = u.holz ? FARBE.holzDunkel : !u.klein ? (fuss ? FARBE.gel : FARBE.fahr) : u.k === 'service' ? FARBE.hell : FARBE.voll, kachel = u.klein ? { kopf: 1.6, pflaster: 2, schotter: 2, betonplatte: 8 }[u.art] || 4 : 4;
		const F = [];
		for (let i = 0; i < n; i++) {
			const a = u.pts[Math.max(0, i - 1)], b = u.pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
			F.push({ x: u.pts[i][0], z: u.pts[i][1], y: u.y[i] + 0.06, tx: dx / l, tz: dz / l, s: i ? F[i - 1].s + Math.hypot(u.pts[i][0] - u.pts[i - 1][0], u.pts[i][1] - u.pts[i - 1][1]) : 0 });
		}
		const ort = (p, o, dy = 0) => [p.x - p.tz * o, p.y + dy, p.z + p.tx * o];
		// Anschluss an die Kachelstraße: 1,2 m Fahrbahn vor/hinter dem Deck, 2 cm tiefer (die Straße liegt darüber; ohne das sah man einen hellen Spalt)
		for (const [p, sg] of [[F[0], -1], [F[n - 1], 1]]) {
			const q = { ...p, x: p.x + p.tx * sg * 1.2, z: p.z + p.tz * sg * 1.2, y: p.y - 0.02 }, r0 = { ...p, y: p.y - 0.005 };
			const [P0, P1] = sg < 0 ? [q, r0] : [r0, q], c = fussFarbe;
			const A = ort(P0, -hw), B = ort(P0, hw), D = ort(P1, -hw), E = ort(P1, hw);
			deck.q(deck.v(A[0], A[1], A[2], 0, 1, 0, -hw / kachel, 0, c), deck.v(B[0], B[1], B[2], 0, 1, 0, hw / kachel, 0, c), deck.v(E[0], E[1], E[2], 0, 1, 0, hw / kachel, 1.2 / kachel, c), deck.v(D[0], D[1], D[2], 0, 1, 0, -hw / kachel, 1.2 / kachel, c));
		}
		const dicke = u.dicke ?? (fuss ? 0.5 : 1.1), rand = u.hg + (u.holz ? 0.14 : 0.45);
		for (let i = 0; i < n - 1; i++) {
			const p0 = F[i], p1 = F[i + 1];
			// Fahrbahn
			const A = ort(p0, -hw), B = ort(p0, hw), D = ort(p1, -hw), E = ort(p1, hw), c = fussFarbe;
			const a = deck.v(A[0], A[1], A[2], 0, 1, 0, -hw / kachel, p0.s / kachel, c), b = deck.v(B[0], B[1], B[2], 0, 1, 0, hw / kachel, p0.s / kachel, c), cc = deck.v(E[0], E[1], E[2], 0, 1, 0, hw / kachel, p1.s / kachel, c), d = deck.v(D[0], D[1], D[2], 0, 1, 0, -hw / kachel, p1.s / kachel, c);
			deck.q(a, b, cc, d);
			// Kappen (Randstreifen), Brüstung, Geländer
			if (!u.ohne) for (const sd of [-1, 1]) {
				const o = sd * (u.hg + 0.225), P = ort(p0, o), Q = ort(p1, o), l = Math.hypot(Q[0] - P[0], Q[2] - P[2]) || 1, ux = (Q[0] - P[0]) / l, uz = (Q[2] - P[2]) / l, mx = (P[0] + Q[0]) / 2, mz = (P[2] + Q[2]) / 2, my = (P[1] + Q[1]) / 2, st = (Q[1] - P[1]) / 2;
				if ([0.02, 0.25, 0.5, 0.75, 0.98].some(f => { const x = P[0] + (Q[0] - P[0]) * f, z = P[2] + (Q[2] - P[2]) * f; return this.luecke(x, z, u) || this.nachbar(x, z, u, i, P[1] + (Q[1] - P[1]) * f); })) continue;
				if (u.klein && (u.holz || fuss || u.k === 'track' || u.k === 'service')) { this.gelaender(u, beton, teil, P, Q, l, ux, uz, my, st, dicke, sd); continue; }
				beton.kasten(mx, mz, ux, uz, l / 2 + 0.01, 0.225, my - dicke, my + 0.15, FARBE.kante, true, st);       // Kappe 15 cm hoch
				beton.kasten(mx + (-uz) * sd * 0.12, mz + ux * sd * 0.12, ux, uz, l / 2 + 0.01, 0.1, my + 0.15, my + 0.55, FARBE.beton, true, st); // niedrige Betonbrüstung
				teil.kasten(mx + (-uz) * sd * 0.12, mz + ux * sd * 0.12, ux, uz, l / 2 + 0.01, 0.035, my + 1.0, my + 1.06, FARBE.pfeiler, false, st); // Handlauf
				const m = Math.max(1, Math.round(l / 2));
				for (let k = 0; k < m; k++) { const f = (k + 0.5) / m; teil.kasten(P[0] + (Q[0] - P[0]) * f + (-uz) * sd * 0.12, P[2] + (Q[2] - P[2]) * f + ux * sd * 0.12, ux, uz, 0.025, 0.025, P[1] + (Q[1] - P[1]) * f + 0.55, P[1] + (Q[1] - P[1]) * f + 1.0, FARBE.pfeiler); }
			}
			if (u.gw) for (const sd of [-1, 1]) { // Gehwege innerorts: 9 cm über der Fahrbahn, Bordkante
				const a0 = ort(p0, sd * hw, 0.09), a1 = ort(p1, sd * hw, 0.09), b0 = ort(p0, sd * u.hg, 0.09), b1 = ort(p1, sd * u.hg, 0.09);
				beton.flaeche([a0, a1, b1, b0], 0, 1, 0, FARBE.geh); beton.flaeche([ort(p0, sd * hw, 0), ort(p1, sd * hw, 0), a1, a0], p0.tz * sd, 0, -p0.tx * sd, FARBE.kante);
			}
			// Holzsteg: Querbohlen auf dem Deck
			if (u.holz) { const l = Math.hypot(p1.x - p0.x, p1.z - p0.z), m = Math.max(1, Math.round(l / 0.22)); for (let k = 0; k < m; k++) { const P = [], f0 = k / m, f1 = (k + 0.9) / m; for (const [f, o] of [[f0, -hw - 0.1], [f1, -hw - 0.1], [f1, hw + 0.1], [f0, hw + 0.1]]) P.push([p0.x + (p1.x - p0.x) * f - p0.tz * o, p0.y + (p1.y - p0.y) * f + 0.03, p0.z + (p1.z - p0.z) * f + p0.tx * o]); beton.flaeche(P, 0, 1, 0, FARBE.holz[(k * 7 + i * 3) % 4]); } }
			// Unterseite und Seitenflächen des Überbaus
			const U = [ort(p0, -rand, -dicke), ort(p0, rand, -dicke), ort(p1, rand, -dicke), ort(p1, -rand, -dicke)];
			beton.flaeche(U, 0, -1, 0, u.holz ? FARBE.holzDunkel : u.spirale ? FARBE.stahl : FARBE.beton);
			for (const sd of [-1, 1]) { const P = ort(p0, sd * rand, -dicke), Q = ort(p1, sd * rand, -dicke), P2 = ort(p0, sd * rand, u.ohne || u.klein && fuss ? 0 : 0.15), Q2 = ort(p1, sd * rand, u.ohne || u.klein && fuss ? 0 : 0.15); beton.flaeche([P, Q, Q2, P2], -p0.tz * sd, 0, p0.tx * sd, u.holz ? FARBE.pfosten : u.spirale ? FARBE.orange : FARBE.kante); }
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
		// Fußgängerbrücke mit zwei Spiralrampen (Wernigerode, Halberstädter Straße; nach Street View 09/2022): orange Randträger, dunkle Unterseite, in jeder Spirale ein dunkler Mast mit Flügelleuchte
		for (const [mx, mz] of u.maste || []) {
			const g = w.hoehe(mx, mz); beton.kasten(mx, mz, 1, 0, 0.24, 0.24, g - 1, g + 8.2, FARBE.stahl); beton.kasten(mx, mz, 1, 0, 0.16, 0.16, g + 8.2, g + 11.6, FARBE.stahl); beton.kasten(mx, mz, 1, 0, 0.5, 0.5, g - 1, g + 0.12, FARBE.pfeiler);
			for (const sg of [-1, 1]) { teil.kasten(mx + sg * 0.55, mz, 1, 0, 0.45, 0.05, g + 9.0, g + 9.12, FARBE.stahl, false, sg * 0.12); teil.kasten(mx + sg * 1.15, mz, 1, 0, 0.42, 0.2, g + 9.1, g + 9.26, FARBE.stahl, false, sg * 0.08); }
			for (let k = 0; k < 6; k++) { let best = null; const wi = k * Math.PI / 3; for (const p of F) { const d = Math.hypot(p.x - mx, p.z - mz); if (d < 5 || d > 9) continue; const a = Math.abs(Math.atan2(Math.sin(Math.atan2(p.z - mz, p.x - mx) - wi), Math.cos(Math.atan2(p.z - mz, p.x - mx) - wi))); if (a < 0.45 && p.y - g > 1.4 && (!best || p.y > best.y)) best = p; } if (!best) continue; const dx = best.x - mx, dz = best.z - mz, l = Math.hypot(dx, dz); teil.kasten(mx + dx / 2, mz + dz / 2, dx / l, dz / l, l / 2, 0.08, best.y - dicke - 0.22, best.y - dicke, FARBE.stahl, false); } // Kragarme vom Mast unter das Deck
			zusatzLichter.push({ x: mx, z: mz, kopf: g + 9, farbe: 0xffe2b8, staerke: 34 });
		}
		// Pfeiler: wo der Boden mehr als 2,5 m unter dem Deck liegt, alle ~16 m, nicht auf der Straße darunter (Abstand ≥ halbe Breite + 2,5 m)
		let letzte = -99;
		for (let i = 1; i < n - 1; i++) {
			const p = F[i]; if (p.s - letzte < (u.spirale ? 9 : 16) || p.s < 8 || F[n - 1].s - p.s < 8) continue;
			if (u.unter.some(q => { const l = Math.hypot(q.dx, q.dz) || 1, nx = -q.dz / l, nz = q.dx / l; return Math.abs((p.x - q.x) * nx + (p.z - q.z) * nz) < q.b / 2 + 2.5; })) continue;
			const g = w.hoehe(p.x, p.z); if (p.y - dicke - g < (u.spirale ? 1 : 2.5)) continue;
			if (u.spirale) { beton.kasten(p.x, p.z, p.tx, p.tz, 0.13, 0.13, g - 1, p.y - dicke + 0.02, FARBE.stahl); letzte = p.s; continue; } // schlanke dunkle Stützen
			for (const sd of fuss ? [0] : [-1, 1]) beton.kasten(p.x - p.tz * sd * hw * 0.55, p.z + p.tx * sd * hw * 0.55, p.tx, p.tz, 0.45, 0.45, g - 1, p.y - dicke + 0.02, FARBE.pfeiler);
			beton.kasten(p.x, p.z, -p.tz, p.tx, rand, 0.5, p.y - dicke - 0.6, p.y - dicke + 0.02, FARBE.pfeiler, false); // Pfeilerkopf (Querriegel)
			letzte = p.s;
		}
	}

	// Leichtes Geländer kleiner Brücken: Holzpfosten mit zwei Holmen (Stege) oder Stahlrohr auf schmaler Betonkappe (Feldwege, Zufahrten, befestigte Fußwege)
	gelaender(u, beton, teil, P, Q, l, ux, uz, my, st, dicke, sd) {
		const mx = (P[0] + Q[0]) / 2, mz = (P[2] + Q[2]) / 2, ein = u.holz ? -0.16 : 0, ox = -uz * sd * ein, oz = ux * sd * ein, C1 = u.holz ? FARBE.pfosten : u.spirale ? FARBE.hell : FARBE.gel, d = u.holz ? 0.05 : 0.025;
		if (!u.holz) beton.kasten(mx, mz, ux, uz, l / 2 + (u.spirale ? 0.06 : 0.01), u.spirale ? 0.1 : 0.225, my - dicke, my + 0.12, u.spirale ? FARBE.orange : FARBE.kante, true, st);
		if (u.spirale) { const k = Math.max(1, Math.round(l / 0.16)); for (let i = 0; i < k; i++) { const f = (i + 0.5) / k, y = P[1] + (Q[1] - P[1]) * f; teil.kasten(P[0] + (Q[0] - P[0]) * f, P[2] + (Q[2] - P[2]) * f, ux, uz, 0.009, 0.009, y + 0.12, y + 1.0, C1); } } // Füllstabgeländer
		for (const h of [0.52, 0.98]) teil.kasten(mx + ox, mz + oz, ux, uz, l / 2 + 0.01, d, my + h, my + h + 2 * d, C1, false, st);
		const m = Math.max(1, Math.round(l / 1.6));
		for (let k = 0; k <= m; k++) { const f = Math.min(0.98, Math.max(0.02, k / m)), y = P[1] + (Q[1] - P[1]) * f; teil.kasten(P[0] + (Q[0] - P[0]) * f + ox, P[2] + (Q[2] - P[2]) * f + oz, ux, uz, d, d, y - (u.holz ? 0.15 : 0), y + 1.0, C1); }
	}

	// ---------- Fahren ----------
	boden(x, z, y) {
		if (!this.bereit || !(y > -500)) return null;
		this.refY = y; // immer merken, auch unter der Brücke: sonst galt die Höhe des letzten, der oben fuhr, und die Straße darunter war gesperrt (24.12.2026)
		const q = this.naechste(x, z, 0.25, y); if (!q) return null;
		if (q.s.u.fl && this.dahinter(q, x, z) > 0.6) return null; // hinter dem Deckende gilt wieder die Straße (vorher ragte das Deck unsichtbar um die halbe Breite weiter: Kante bis 0,3 m)
		const s = q.s, dy = s.u.y[s.i] + (s.u.y[s.i + 1] - s.u.y[s.i]) * q.f + 0.06 + (s.u.gw && q.ab > s.u.hw ? 0.09 : 0);
		if (s.u.fl && this.unten && dy > y - 0.3) return null; // im Gummireifen auf der Ilse: das Deck ist über mir
		if (dy > y + 2.0) return null;          // Deck weit über dem Fragenden: er ist unten (Straße unter der Brücke)
		return { y: dy, b: s.u.code ?? BEL.ASPHALT };
	}
	blockiert(x, z, r, y) {
		if (!this.bereit) return null;
		const l = this.sperrZ.get(zk(Math.floor(x / ZELL), Math.floor(z / ZELL))); if (!l) return null;
		const yy = y ?? this.refY;
		for (const s of l) {
			if (yy - s.y > 3.2 || s.y - yy > 2.3) continue; // wer 2,3 m tiefer steht, ist unter der Brücke (Wegbrücken sind nur knapp 3 m hoch)
			if (yy < s.y - (s.u.dicke ?? 1.1) - 0.1) continue; // unter der Deckunterseite: die Brüstung oben gilt nicht (Weg unter der Brücke, 31.12.2026)
			const dx = s.bx - s.ax, dz = s.bz - s.az, f = klemme(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
			if (Math.hypot(x - s.ax - dx * f, z - s.az - dz * f) - s.r < r) { const top = s.y + s.top; return { zaun: true, top, oben: top, art: 'l', seg: SEG, umfahrbar: false }; }
		}
		return null;
	}
}
