// Straßen- und Fußtunnel (31.12.2026, Wunsch: „wernigerode sollte … wirklich richtig funktionieren bitte mit tunnel brücken straßen“).
// Daten: daten/strasse/tunnel.json (werkzeug/tunnel_erzeuge.py): OSM-Wege mit tunnel=yes, deren Dach das Geländemodell sieht (Altstadtkreisel/Heltauer Platz Wernigerode:
// B 244, L 86 und Heltauer Platz kreuzen unter dem Kreisel; Fußwege, Schlosswege …). Das Kachel-Gelände hat nur eine Höhe je Stelle: die Straße läge sonst auf dem Dach.
// Dasselbe Verfahren wie Ilse-Tunnel (ilse.js) und Brücken (welt_bruecken.js), zwei Ebenen über boden(x, z, y):
//   kachelDaten  Boden-Wege des Tunnels heraus (auch das Stück im offenen Trog davor), Gelände in der Röhre ausgraben (nur gezeichnet, t.hBild),
//                begehbare Höhe t.h darüber mindestens Decke + 0,9 m, offene Rampen/Tröge: Gelände auf Sohlenhöhe
//   baueKachel   Deckel in alter Geländeform (Luftbild darauf), Sohle, Wände, Decke, Lampenbänder, Portalwände mit Öffnung, Stützwände im offenen Trog
//   boden        Sohle nur, wenn man unter der Decke ist (y < Sohle + lichte Höhe); wer oben fährt, bleibt oben
//   blockiert    Seitenwände (nur für den, der unten ist), an Kreuzungen/Einmündungen offen
import * as THREE from 'three';
import { B as BEL } from './fahrzeuge/untergrund.js';
import { FAHRBAHN } from './welt_fahrbahn.js';
import { SPERR_PRUEFER } from './talwiese/sperre.js'; // auf der Sohle im offenen Trog wächst nichts

const K = 250, N = 101, SCH = 2.5, ZELL = 16;
const zk = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
const SEG = { um: false };
const C = h => new THREE.Color(h);
const FARBE = { wandU: C(0xb9bbb6), wandO: C(0xd2d3ce), decke: C(0xb4b6b1), gehweg: C(0xa9aaa5), kante: C(0x8e8f8a), weiss: C(0xf1f1ea), gelb: C(0xe0b030), portal: C(0xbdbbb4), portalK: C(0x9c9a93), betonU: C(0x8b8c88) };

class Bau {
	constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; this.n = 0; }
	v(x, y, z, nx, ny, nz, u, w, c) { this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.uv.push(u, w); this.col.push(c.r, c.g, c.b); return this.n++; }
	// Viereck aus vier Punkten [x, y, z] mit Normale (nx, ny, nz); u/w = Texturkoordinaten je Punkt
	quad(P, nx, ny, nz, c, UV = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
		const a = P[1][0] - P[0][0], b = P[1][1] - P[0][1], cc = P[1][2] - P[0][2], d = P[2][0] - P[0][0], e = P[2][1] - P[0][1], f = P[2][2] - P[0][2];
		const dot = (b * f - cc * e) * nx + (cc * d - a * f) * ny + (a * e - b * d) * nz;
		const R = dot >= 0 ? [0, 1, 2, 3] : [0, 3, 2, 1], i = P.map((p, k) => this.v(p[0], p[1], p[2], nx, ny, nz, UV[k][0], UV[k][1], c));
		this.idx.push(i[R[0]], i[R[1]], i[R[2]], i[R[0]], i[R[2]], i[R[3]]);
	}
	mesh(mat, empfaengt = true, wirft = false, name = 'tunnel') {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setIndex(this.idx);
		const m = new THREE.Mesh(g, mat); m.receiveShadow = empfaengt; m.castShadow = wirft; m.visible = this.idx.length > 0; m.name = name; return m;
	}
}

export class Tunnel {
	constructor(welt) { FAHRBAHN.w = welt; this.welt = welt; this.bereit = false; this.liste = []; this.zellen = new Map(); this.sperrZ = new Map(); this.jeKachel = new Map(); this.refY = 0; this.M = null; }

	async lade() {
		let d; try { const a = await fetch('daten/strasse/tunnel.json'); if (!a.ok) return; d = await a.json(); } catch (e) { console.warn('Tunnel', e); return; }
		for (const q of d.tunnel || []) {
			const pts = []; for (let i = 0; i < q.p.length; i += 2) pts.push([q.p[i], q.p[i + 1]]);
			if (pts.length < 2) continue;
			const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
			const fuss = q.art === 'fuss', hw = q.b / 2 + (fuss ? 0.45 : 0.6);
			const u = { portale: [], id: q.id, k: q.k, art: q.art, fuss, b: q.b, hw, licht: q.licht, pts, y: q.y, s, L: s[s.length - 1], bd: Array.from(q.bd, c => c === '1'), name: q.name || '', o: q.o || '', ud: q.ud || null };
			for (let i = 0; i < u.bd.length - 1; i++) if (u.bd[i] !== u.bd[i + 1]) u.portale.push(u.s[i]); // Abstände (m vom Anfang) der Portale
			this.liste.push(u);
			for (let i = 0; i < pts.length - 1; i++) this.trage(this.zellen, { ax: pts[i][0], az: pts[i][1], bx: pts[i + 1][0], bz: pts[i + 1][1], u, i }, hw + 16);
		}
		if (!this.liste.length) return;
		// Wände als Hindernisse: Teilstücke, die in der Röhre eines anderen Tunnels liegen (Kreuzung, Einmündung), fallen weg
		for (const u of this.liste) for (let i = 0; i < u.pts.length - 1; i++) {
			const [ax, az] = u.pts[i], [bx, bz] = u.pts[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, y = (u.y[i] + u.y[i + 1]) / 2;
			for (const sd of [1, -1]) {
				const mx = (ax + bx) / 2 + nx * sd * u.hw, mz = (az + bz) / 2 + nz * sd * u.hw;
				if (this.imAnderen(mx, mz, u, 0.15)) continue;
				const o = sd * (u.hw + 0.25); this.trage(this.sperrZ, { ax: ax + nx * o, az: az + nz * o, bx: bx + nx * o, bz: bz + nz * o, y, r: 0.25, top: u.licht, u, i }, 1);
			}
			const m = u.pts[i], key = Math.floor(m[0] / K) + ',' + Math.floor(m[1] / K); let l2 = this.jeKachel.get(key); if (!l2) this.jeKachel.set(key, l2 = new Set()); l2.add(u);
		}
		SPERR_PRUEFER.push((x, z) => { const q = this.naechste(x, z, 0.8); return !!q && !this.bedeckt(q); });
		this.bereit = true;
	}
	trage(H, s, rand) {
		for (let cx = Math.floor((Math.min(s.ax, s.bx) - rand) / ZELL); cx <= Math.floor((Math.max(s.ax, s.bx) + rand) / ZELL); cx++)
			for (let cz = Math.floor((Math.min(s.az, s.bz) - rand) / ZELL); cz <= Math.floor((Math.max(s.az, s.bz) + rand) / ZELL); cz++) { const k = zk(cx, cz); let l = H.get(k); if (!l) H.set(k, l = []); l.push(s); }
	}
	// Nächste Stelle in einer Röhre (nur zwischen den Enden, nicht dahinter): { s, f, ab, u, y } oder null
	naechste(x, z, rand = 0, ohne = null) {
		const l = this.zellen.get(zk(Math.floor(x / ZELL), Math.floor(z / ZELL))); if (!l) return null;
		let best = null;
		for (const s of l) {
			if (s.u === ohne) continue;
			const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1, fr = ((x - s.ax) * dx + (z - s.az) * dz) / l2, n = s.u.pts.length - 1;
			if ((s.i === 0 && fr < 0) || (s.i === n - 1 && fr > 1)) continue;
			const f = klemme(fr, 0, 1), ab = Math.hypot(x - s.ax - dx * f, z - s.az - dz * f);
			if (ab <= s.u.hw + rand && (!best || ab < best.ab)) best = { s, f, ab, u: s.u, i: s.i, y: s.u.y[s.i] + (s.u.y[s.i + 1] - s.u.y[s.i]) * f };
		}
		return best;
	}
	// Unterkante eines Brückendecks über dem Trog an der Stelle s (m vom Anfang), sonst Infinity: Wände dürfen dort nicht durch die Fahrbahn ragen (werkzeug/tunnel_unter_deck.py)
	unterDeck(u, s) { if (!u.ud) return Infinity; let i = 0; while (i < u.s.length - 2 && u.s[i + 1] < s) i++; return Math.min(u.ud[i] ?? Infinity, u.ud[i + 1] ?? Infinity); }
	imAnderen(x, z, u, rand = 0) { return !!this.naechste(x, z, -rand, u); } // steht (x, z) in der Röhre eines anderen Tunnels (Kreuzung, Einmündung)?
	// liegt (x, z) in einer überdeckten Stelle? (für Gelände, Deckel)
	bedeckt(q) { return q.u.bd[q.i] && q.u.bd[q.i + 1]; }

	// ---------- Kachel laden ----------
	kachelDaten(t, d) {
		if (!this.bereit || !t.h) return;
		const x0 = t.i * K, z0 = t.j * K, key = t.i + ',' + t.j;
		let da = false; for (let a = -1; a <= 1 && !da; a++) for (let b = -1; b <= 1 && !da; b++) da = this.jeKachel.has((t.i + a) + ',' + (t.j + b));
		if (!da) return;
		// 1. Boden-Wege heraus: Wege mit tun=1 im Tunnel, dazu gleichgerichtete Wege im offenen Trog davor
		if (d.wege) {
			const neu = []; let anders = false;
			for (const w of d.wege) {
				if (!w.p || w.br) { neu.push(w); continue; }
				const pts = []; for (let i = 0; i < w.p.length - 2; i += 2) { const dx = w.p[i + 2] - w.p[i], dz = w.p[i + 3] - w.p[i + 1], L = Math.hypot(dx, dz), m = Math.max(1, Math.ceil(L / 0.5)); for (let k = 0; k < m; k++) pts.push([w.p[i] + dx * k / m, w.p[i + 1] + dz * k / m, k === 0, dx / (L || 1), dz / (L || 1)]); }
				pts.push([w.p[w.p.length - 2], w.p[w.p.length - 1], true, pts.at(-1)?.[3] ?? 1, pts.at(-1)?.[4] ?? 0]);
				const auf = p => { const q = this.naechste(p[0], p[1], w.tun ? 0.6 : -w.b / 2 + 0.2); if (!q) return false; if (w.tun) return true; const sg = q.u.pts, a = sg[q.i], c = sg[q.i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return Math.abs(((c[0] - a[0]) * p[3] + (c[1] - a[1]) * p[4]) / l) > 0.8 && q.ab < q.u.hw - 0.3; };
				if (!pts.some(auf)) { neu.push(w); continue; }
				anders = true; let lauf = []; const ab = () => { if (lauf.length > 1) { const p = []; lauf.forEach((q, n) => { if (q[2] || !n || n === lauf.length - 1) p.push(Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100); }); neu.push({ ...w, p }); } lauf = []; };
				for (const p of pts) auf(p) ? ab() : lauf.push(p); ab();
			}
			if (anders) { d.wege = neu; t.wege = neu; }
		}
		// 2. Gelände: Röhre ausgraben (gezeichnet), begehbare Oberfläche über der Decke, offene Tröge auf Sohlenhöhe
		const h = t.h, st = new Uint8Array(N * N); let hb = null; const orig = h.slice();
		for (let c = 0; c < N; c++) for (let a = 0; a < N; a++) {
			const x = x0 + a * SCH, z = z0 + c * SCH, o = c * N + a;
			const q = this.naechste(x, z, 14); if (!q) continue;
			const lat = q.ab - q.u.hw, bed = this.bedeckt(q);
			if (bed) st[o] = 3;                                           // Dach (auch seitlich bis 14 m): gehört zum Deckel
			if (lat > 2.6) continue;                                      // zwei Rasterfelder Rand: die Böschung beginnt hinter der Wand, nicht in der Röhre
			const yf = q.y, decke = yf + q.u.licht + 0.9;
			if (bed) { hb ||= (t.hBild || (t.hBild = h.slice())); hb[o] = Math.round((yf - 1.2) * 100); h[o] = Math.max(h[o], Math.round(decke * 100)); st[o] = 2; }
			else { hb ||= (t.hBild || (t.hBild = h.slice())); h[o] = hb[o] = Math.round((yf - 0.06) * 100); st[o] = 1; }
		}
		if (hb) { t.tunnelSt = st; t.tunnelOrig = orig; }
		// 3. Dinge, die auf der Tunnelstraße stünden (Autos längs der Röhre, Laternen am Rand)
		const auf = (x, z, r) => !!this.naechste(x, z, r);
		// Bäume und Büsche: nicht im offenen Trog, nicht auf dem Trogrand (2,6 m neben der Wand) und nicht dicht am Portal (8 m davor/dahinter, 3 m neben der Wand); auf dem Dach über der Röhre bleiben sie
		const stoert = (x, z) => { const q = this.naechste(x, z, 3.2); if (!q) return false; const lat = q.ab - q.u.hw; if (!this.bedeckt(q)) return lat < 2.6; const s = q.u.s[q.i] + (q.u.s[q.i + 1] - q.u.s[q.i]) * q.f; return lat < 3.0 && q.u.portale.some(ps => Math.abs(ps - s) < 8); };
		const siebT = (liste, breite) => { if (!liste || !liste.length || typeof liste[0] !== 'number') return liste; const neu = []; for (let n = 0; n < liste.length; n += breite) if (!stoert(x0 + liste[n] / 10, z0 + liste[n + 1] / 10)) for (let k = 0; k < breite; k++) neu.push(liste[n + k]); return neu; };
		d.baeume = siebT(d.baeume, 5); d.buesche = siebT(d.buesche, 3);
		if (d.autos?.length && typeof d.autos[0] === 'number') { const neu = []; for (let n = 0; n < d.autos.length; n += 7) { const x = x0 + d.autos[n] / 10, z = z0 + d.autos[n + 1] / 10; if (!auf(x, z, 1.5)) for (let k = 0; k < 7; k++) neu.push(d.autos[n + k]); } d.autos = neu; }
		if (d.laternen?.length) { d.laternen = d.laternen.filter(p => !auf(p[0], p[2], 0.3)); t.laternen = d.laternen; }
	}

	// ---------- Bauen ----------
	stoffe() {
		if (this.M) return this.M;
		const S = this.welt.S, mk = o => { const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }); m.userData.geteilt = true; return m; };
		const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#c8c9c4'; g.fillRect(0, 0, 128, 128);
		for (let i = 0; i < 1600; i++) { const v = 170 + Math.random() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v - 4},0.35)`; g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 2, 1 + Math.random() * 2); }
		g.strokeStyle = 'rgba(70,72,68,0.5)'; g.lineWidth = 1.2; g.strokeRect(0.5, 0.5, 127, 127); // Fugen alle 2,5 m (Plattenmaß)
		const beton = new THREE.CanvasTexture(cv); beton.wrapS = beton.wrapT = THREE.RepeatWrapping; beton.colorSpace = THREE.SRGBColorSpace; beton.userData.geteilt = true;
		this.M = {
			sohle: mk({ map: S.asphalt?.map || null, vertexColors: true, roughness: 0.92, emissive: 0x24241f }), beton: mk({ map: beton, vertexColors: true, roughness: 0.9, emissive: 0x5c5d58 }),
			strich: mk({ color: 0xf2f2ec, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, emissive: 0x303030 }),
			lampe: new THREE.MeshBasicMaterial({ color: 0xfff1d0, side: THREE.DoubleSide }), portal: mk({ map: beton, vertexColors: true, roughness: 0.95 }),
		};
		this.M.lampe.userData.geteilt = true; return this.M;
	}
	// Welle der Querschnitte einer Röhre: Punkt i mit Tangente und Normale
	rahmen(u) {
		const n = u.pts.length, F = [];
		for (let i = 0; i < n; i++) {
			const a = u.pts[Math.max(0, i - 1)], b = u.pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
			F.push({ x: u.pts[i][0], z: u.pts[i][1], y: u.y[i], tx: dx / l, tz: dz / l, s: u.s[i], bd: u.bd[i] });
		}
		return F;
	}
	baueKachel(t) {
		if (!this.bereit) return;
		const M = this.stoffe(), x0 = t.i * K, z0 = t.j * K, sohle = new Bau(), beton = new Bau(), strich = new Bau(), lampen = [], portal = new Bau();
		const L = this.jeKachel.get(t.i + ',' + t.j);
		const dr = (x, z) => x >= x0 && x < x0 + K && z >= z0 && z < z0 + K;
		const orig = (x, z) => { // alte Geländehöhe (vor dem Ausgraben) an (x, z)
			const h = t.tunnelOrig || t.h, a = klemme((x - x0) / SCH, 0, N - 1.001), c = klemme((z - z0) / SCH, 0, N - 1.001), i = Math.floor(a), j = Math.floor(c), u = a - i, v = c - j, o = j * N + i;
			return ((h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + N] * (1 - u) + h[o + N + 1] * u) * v) / 100;
		};
		for (const u of L || []) {
			const F = this.rahmen(u), hw = u.hw, fuss = u.fuss, lt = u.licht;
			const ort = (p, o, dy = 0) => [p.x - p.tz * o, p.y + dy, p.z + p.tx * o];
			// Mauerkrone im offenen Trog: Höhe des alten Geländes an jedem Wandpunkt, über ±7,5 m gemittelt (glatte Linie statt Treppe, 31.12.2026)
			const kronen = [-1, 1].map(sd => { const r = F.map(p => orig(p.x - p.tz * sd * hw, p.z + p.tx * sd * hw) + 0.1); return r.map((v, k) => { let a = 0, n = 0; for (let m = Math.max(0, k - 5); m <= Math.min(r.length - 1, k + 5); m++) { a += r[m]; n++; } return a / n; }); });
			for (let i = 0; i < F.length - 1; i++) {
				const p0 = F[i], p1 = F[i + 1], mx = (p0.x + p1.x) / 2, mz = (p0.z + p1.z) / 2; if (!dr(mx, mz)) continue;
				const bed = p0.bd && p1.bd, l = p1.s - p0.s;
				// Sohle
				const c = fuss ? FARBE.gehweg : C(0xffffff), k = 4;
				const A = ort(p0, -hw), B = ort(p0, hw), D = ort(p1, -hw), E = ort(p1, hw), y0 = 0.0;
				sohle.quad([A, B, E, D], 0, 1, 0, fuss ? FARBE.gehweg : c, [[-hw / k, p0.s / k], [hw / k, p0.s / k], [hw / k, p1.s / k], [-hw / k, p1.s / k]]);
				// Bankett (Notgehweg) und Randlinien
				if (!fuss) {
					for (const sd of [-1, 1]) { const a0 = ort(p0, sd * u.b / 2, 0.012), b0 = ort(p0, sd * hw, 0.012), a1 = ort(p1, sd * u.b / 2, 0.012), b1 = ort(p1, sd * hw, 0.012); beton.quad([a0, b0, b1, a1], 0, 1, 0, FARBE.gehweg, [[0, 0], [1, 0], [1, l / 2.5], [0, l / 2.5]]); }
					const linie = (o, br, gestrichelt, farbe) => {
						if (gestrichelt && Math.floor(p0.s / 6) % 2) return;
						const P = ort(p0, o - br / 2, 0.016), P2 = ort(p0, o + br / 2, 0.016), Q = ort(p1, o - br / 2, 0.016), Q2 = ort(p1, o + br / 2, 0.016);
						strich.quad([P, P2, Q2, Q], 0, 1, 0, farbe || FARBE.weiss);
					};
					linie(-u.b / 2 + 0.25, 0.15, false); linie(u.b / 2 - 0.25, 0.15, false); if (u.b >= 6) linie(0, 0.12, true);
				}
				// Wände (nicht in der Röhre eines anderen Tunnels), bei offenem Trog bis zum alten Gelände
				for (const sd of [-1, 1]) {
					const m0 = ort(p0, sd * hw), m1 = ort(p1, sd * hw), mm = [(m0[0] + m1[0]) / 2, (m0[2] + m1[2]) / 2];
					if (this.imAnderen(mm[0], mm[1], u, 0.15)) continue;
					const kr = kronen[sd > 0 ? 1 : 0], top = bed ? p0.y + lt : Math.min(Math.max(p0.y + 0.6, kr[i]), this.unterDeck(u, p0.s)), top1 = bed ? p1.y + lt : Math.min(Math.max(p1.y + 0.6, kr[i + 1]), this.unterDeck(u, p1.s));
					const nrm = [-p0.tz * -sd, 0, p0.tx * -sd]; // zur Röhrenmitte
					const hu0 = p0.y + Math.min(2.2, top - p0.y), hu1 = p1.y + Math.min(2.2, top1 - p1.y);
					beton.quad([m0, m1, [m1[0], hu1, m1[2]], [m0[0], hu0, m0[2]]], nrm[0], 0, nrm[2], FARBE.wandU, [[p0.s / 2.5, 0], [p1.s / 2.5, 0], [p1.s / 2.5, 0.9], [p0.s / 2.5, 0.9]]);
					if (top > hu0 + 0.01 || top1 > hu1 + 0.01) beton.quad([[m0[0], hu0, m0[2]], [m1[0], hu1, m1[2]], [m1[0], top1, m1[2]], [m0[0], top, m0[2]]], nrm[0], 0, nrm[2], FARBE.wandO, [[p0.s / 2.5, 0.9], [p1.s / 2.5, 0.9], [p1.s / 2.5, 1.7], [p0.s / 2.5, 1.7]]);
					if (bed) { // Lampenband an der Wand (Leuchtstoffbalken), alle 5 m ein Stück
						if (Math.floor(p0.s / 5) !== Math.floor(p1.s / 5) || i % 3 === 0) {
							const e = (p, dy, ein) => ort(p, sd * (hw - ein), dy);
							const a = e(p0, lt - 0.55, 0.03), b = e(p1, lt - 0.55, 0.03), c2 = e(p1, lt - 0.38, 0.03), d2 = e(p0, lt - 0.38, 0.03);
							lampen.push([a, b, c2, d2, nrm]);
						}
					}
				}
				// Decke
				if (bed) { const U = [ort(p0, -hw, lt), ort(p0, hw, lt), ort(p1, hw, lt), ort(p1, -hw, lt)]; beton.quad(U, 0, -1, 0, FARBE.decke, [[0, p0.s / 2.5], [hw * 2 / 2.5, p0.s / 2.5], [hw * 2 / 2.5, p1.s / 2.5], [0, p1.s / 2.5]]);
					// Leuchtreihe in der Deckenmitte (alle 6 m ein Balken, bei Fußwegen alle 8 m)
					if (Math.floor(p0.s / (fuss ? 8 : 6)) !== Math.floor(p1.s / (fuss ? 8 : 6))) { const w = fuss ? 0.12 : 0.16, a = ort(p0, -w, lt - 0.02), b = ort(p0, w, lt - 0.02), c2 = ort(p1, w, lt - 0.02), d2 = ort(p1, -w, lt - 0.02); lampen.push([a, b, c2, d2, [0, -1, 0]]); }
				}
			}
			// Portale: Wechsel offen ↔ überdeckt, nicht dort, wo eine andere Röhre anschließt
			for (let i = 0; i < F.length - 1; i++) {
				const p0 = F[i], p1 = F[i + 1]; if (p0.bd === p1.bd) continue;
				const dr0 = dr(p0.x, p0.z); if (!dr0) continue;
				const innen = p0.bd ? p0 : p1, aussen = p0.bd ? p1 : p0, sg = p0.bd ? 1 : -1; // sg = Richtung vom Portal nach außen entlang der Linie
				const px = (p0.x + p1.x) / 2, pz = (p0.z + p1.z) / 2, py = (p0.y + p1.y) / 2, tx = p1.x - p0.x, tz = p1.z - p0.z, l = Math.hypot(tx, tz) || 1, ux = (tx / l) * (p0.bd ? 1 : -1), uz = (tz / l) * (p0.bd ? 1 : -1); // ux: nach innen
				if (this.imAnderen(px, pz, u, 0)) continue;
				const rx = -uz, rz = ux, br = hw + 3.2, ST = 1.2; // Querrichtung
				const dick = 0.7, y = py;
				const oben = o => { let g = -99; for (const dd of [0, 1.5, 3, 5]) g = Math.max(g, orig(px + rx * o + ux * dd, pz + rz * o + uz * dd)); return Math.min(Math.max(y + lt + 0.45, g + 0.3), this.unterDeck(u, p0.s)); };
				const unt = o => Math.min(y - 0.4, orig(px + rx * o, pz + rz * o) - 0.4);
				const O = []; for (let o = -br; o <= br + 0.01; o += ST) O.push(Math.abs(o) < ST / 2 ? 0 : o);
				const stuetz = [-br]; for (const o of [-hw, hw]) stuetz.push(o); stuetz.push(br); const pos = [...new Set([...stuetz, ...O])].sort((a, b) => a - b);
				for (let k = 0; k < pos.length - 1; k++) {
					const a = pos[k], b = pos[k + 1], im = Math.abs((a + b) / 2) < hw; // innerhalb der Öffnung nur über der lichten Höhe
					const ya = im ? y + lt : unt(a), yb = im ? y + lt : unt(b), oa = oben(a), ob = oben(b);
					const v = (o, hy, d) => [px + rx * o + ux * d, hy, pz + rz * o + uz * d];
					for (const d of [0, dick]) { const P = [v(a, ya, d), v(b, yb, d), v(b, ob, d), v(a, oa, d)]; portal.quad(P, -ux, 0, -uz, FARBE.portal, [[a / 2.5, ya / 2.5], [b / 2.5, yb / 2.5], [b / 2.5, ob / 2.5], [a / 2.5, oa / 2.5]]); }
					portal.quad([v(a, oa, 0), v(b, ob, 0), v(b, ob, dick), v(a, oa, dick)], 0, 1, 0, FARBE.portalK); // Kopf
				}
				// Laibung der Öffnung (Seiten und Sturz)
				for (const sd of [-1, 1]) portal.quad([[px + rx * sd * hw, y, pz + rz * sd * hw], [px + rx * sd * hw + ux * dick, y, pz + rz * sd * hw + uz * dick], [px + rx * sd * hw + ux * dick, y + lt, pz + rz * sd * hw + uz * dick], [px + rx * sd * hw, y + lt, pz + rz * sd * hw]], -rx * sd, 0, -rz * sd, FARBE.portalK);
				portal.quad([[px - rx * hw, y + lt, pz - rz * hw], [px + rx * hw, y + lt, pz + rz * hw], [px + rx * hw + ux * dick, y + lt, pz + rz * hw + uz * dick], [px - rx * hw + ux * dick, y + lt, pz - rz * hw + uz * dick]], 0, -1, 0, FARBE.portalK);
			}
		}
		// Deckel: Gelände über der Röhre in alter Form mit dem Luftbild der Kachel (die gezeichnete Oberfläche ist ausgegraben)
		if (t.tunnelSt && t.boden) {
			const st = t.tunnelSt, h = t.h, pos = [], nor = [], uv = [], idx = [];
			for (let c = 0; c < N - 1; c++) for (let a = 0; a < N - 1; a++) {
				const E = [[a, c], [a + 1, c], [a, c + 1], [a + 1, c + 1]], s = E.map(([p, q]) => st[q * N + p]);
				if (!s.some(v => v === 2) || s.some(v => v < 2)) continue;
				const o = pos.length / 3; for (const [p, q] of E) { pos.push(x0 + p * SCH, h[q * N + p] / 100 - 0.06, z0 + q * SCH); nor.push(0, 1, 0); uv.push(p / (N - 1), 1 - q / (N - 1)); } idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
			}
			if (idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, t.boden.material); m.receiveShadow = m.castShadow = true; m.name = 'tunnel-deckel'; t.gruppe.add(m); }
		}
		if (lampen.length) { const b = new Bau(); for (const [a, bb, c, d, nr] of lampen) b.quad([a, bb, c, d], nr[0], nr[1], nr[2], C(0xffffff)); t.gruppe.add(b.mesh(M.lampe, false, false, 'tunnel-lampen')); }
		t.gruppe.add(sohle.mesh(M.sohle, true, false, 'tunnel-sohle'), beton.mesh(M.beton, true, true, 'tunnel-beton'), strich.mesh(M.strich, true, false, 'tunnel-striche'), portal.mesh(M.portal, true, true, 'tunnel-portal'));
	}

	// ---------- Fahren ----------
	boden(x, z, y) {
		if (!this.bereit || !(y > -500)) return null;
		this.refY = y;
		const q = this.naechste(x, z, 0); if (!q) return null;
		if (y > q.y + q.u.licht - 0.15 && this.bedeckt(q)) return null; // über der Decke: das Dach (Gelände) gilt
		if (y > q.y + 2.2 && !this.bedeckt(q)) return null;               // offener Trog: wer weit darüber ist, steht auf der Böschung/Brücke
		return { y: q.y, b: q.u.fuss ? BEL.PFLASTER : BEL.ASPHALT };
	}
	blockiert(x, z, r, y) {
		if (!this.bereit) return null;
		const l = this.sperrZ.get(zk(Math.floor(x / ZELL), Math.floor(z / ZELL))); if (!l) return null;
		const yy = y ?? this.refY;
		for (const s of l) {
			if (yy - s.y > s.u.licht + 0.2 || s.y - yy > 2.3 || (s.u.ud && yy > Math.min(s.u.ud[s.i] ?? Infinity, s.u.ud[s.i + 1] ?? Infinity) - 0.2)) continue; // über der Decke / weit unterhalb: Wand gilt nicht
			const dx = s.bx - s.ax, dz = s.bz - s.az, f = klemme(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
			if (Math.hypot(x - s.ax - dx * f, z - s.az - dz * f) - s.r < r) { const top = s.y + s.top; return { zaun: true, top, oben: top, art: 'l', seg: SEG, umfahrbar: false }; }
		}
		return null;
	}
}
