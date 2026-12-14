// Autobahn A36 (G4, Ole 15.12.2026: „die Autobahn auf dem Stück, das durch unsere Map läuft, die will ich schon nutzen können … vernünftig darstellen“).
// Daten: daten/strasse/autobahn.json (werkzeug/autobahn_erzeuge.py: OSM-Linien aller Fahrbahnen und Rampen, geplante Höhen weich aus dem Gelände,
// Brücken, Wegweiser). Die Autobahn ist KEINE Kachel-Straße: sie liegt in einer eigenen Datei, wird pro Kachel gebaut (baueKachel) und gleicht
// beim Laden jeder Kachel das Gelände an (kachelDaten: Einschnitt/Damm mit Böschung 1:2) – dieselbe Rechnung für jeden Geländepunkt, deshalb gibt es an
// Kachelgrenzen keine Lücken. Gebaut wird je Richtungsfahrbahn (2 bzw. 3 Fahrstreifen, Standstreifen, Randlinien, gestrichelte Fahrstreifenlinie),
// Mittelleitplanke (doppelt, mittig zwischen den Fahrbahnen), Außenleitplanken, Brücken mit Seitenwänden und Pfeilern, Auf- und Abfahrten und
// blaue Wegweiser (1000 m und 500 m vor der Ausfahrt und an der Ausfahrt, Namen aus OSM).
// Überführungen (andere Straßen auf Brücken über der Autobahn) bekommen ein eigenes Deck mit eigener Höhe: Das Gelände ist dort aus der Kachel-Datei bis zur
// Brückenhöhe aufgefüllt (ebne_wege), das Deck wird aus dieser Füllhöhe gelesen, die Füllung unter dem Deck wird ausgeschnitten.
// Zwei Ebenen übereinander (Überführung / Autobahn, Brücke / Straße darunter) löst boden(x, z, y): Es zählt das höchste Deck, das höchstens 2 m über y liegt.
// Kollision (blockiert): Leitplanken, Brückenwände und Pfosten, nur wenn der Fragende in Höhe der jeweiligen Ebene ist (letztes y aus boden()).
import * as THREE from 'three';
import { B as BEL } from './fahrzeuge/untergrund.js';

const K = 250, ZELL = 16;
const nr = (i, j) => (i + 512) * 1024 + (j + 512);
const zk = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
const C = h => new THREE.Color(h);
// Maße (m): Fahrstreifen 3,75 · Standstreifen 3,0 · innen 0,5 Randstreifen; Mittelstreifen ca. 2,5 m zwischen den Fahrbahnen (OSM-Abstand der Linien 11 m)
const FS = 3.75, STAND = 3.25, INNEN = 0.5, LEIT_AUSSEN = 0.9, LEIT_MITTE = 1.25;
const FARBE = { fahr: C(0xb4b4b4), stand: C(0xa6a6a2), rampe: C(0xaaaaaa), beton: C(0x9a9a96), pfeiler: C(0x8d8c88), plank: C(0xc9ccce), pfosten: C(0x80848a), weiss: C(0xf4f4ee), pf: C(0xf0f0ea), dunkel: C(0x2a2c30), blau: C(0x0a4f9e) };

// ---------- Mesh-Sammler ----------
class Bau {
	constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; this.n = 0; }
	v(x, y, z, nx, ny, nz, u, w, c) { this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.uv.push(u, w); this.col.push(c.r, c.g, c.b); return this.n++; }
	q(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
	// Fläche aus 4 Punkten; Umlaufsinn so, dass die Flächennormale zu (nx, ny, nz) passt
	flaeche(P, nx, ny, nz, c) {
		const ax = P[1][0] - P[0][0], ay = P[1][1] - P[0][1], az = P[1][2] - P[0][2], bx = P[2][0] - P[0][0], by = P[2][1] - P[0][1], bz = P[2][2] - P[0][2];
		const dot = (ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz;
		const R = dot >= 0 ? P : [P[0], P[3], P[2], P[1]];
		const i = R.map(p => this.v(p[0], p[1], p[2], nx, ny, nz, 0, 0, c));
		this.q(i[0], i[1], i[2], i[3]);
	}
	// Kasten, entlang (ux, uz) ausgerichtet; l = halbe Länge, b = halbe Breite, von y0 bis y1
	kasten(x, z, ux, uz, l, b, y0, y1, c, ohneUnten = false) {
		const rx = -uz, rz = ux, E = (a, s, y) => [x + ux * a * l + rx * s * b, y, z + uz * a * l + rz * s * b];
		this.flaeche([E(-1, -1, y1), E(1, -1, y1), E(1, 1, y1), E(-1, 1, y1)], 0, 1, 0, c);
		if (!ohneUnten) this.flaeche([E(-1, -1, y0), E(1, -1, y0), E(1, 1, y0), E(-1, 1, y0)], 0, -1, 0, c);
		this.flaeche([E(-1, 1, y0), E(1, 1, y0), E(1, 1, y1), E(-1, 1, y1)], rx, 0, rz, c);
		this.flaeche([E(-1, -1, y0), E(1, -1, y0), E(1, -1, y1), E(-1, -1, y1)], -rx, 0, -rz, c);
		this.flaeche([E(1, -1, y0), E(1, 1, y0), E(1, 1, y1), E(1, -1, y1)], ux, 0, uz, c);
		this.flaeche([E(-1, -1, y0), E(-1, 1, y0), E(-1, 1, y1), E(-1, -1, y1)], -ux, 0, -uz, c);
	}
	mesh(mat, schatten = true, wirft = false) {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setIndex(this.idx);
		const m = new THREE.Mesh(g, mat); m.receiveShadow = schatten; m.castShadow = wirft; m.visible = this.idx.length > 0; m.matrixAutoUpdate = false;
		return m;
	}
}

export class Autobahn {
	constructor(welt) {
		this.welt = welt; this.bereit = false; this.bahnen = []; this.refY = 0;
		this.hashT = new Map(); this.hashB = new Map(); this.sperrZ = new Map(); this.ueberZ = new Map(); this.jeKachel = new Map(); this.kachelSatz = new Set();
		this.zeilen = [];
	}

	// ---------- Daten lesen und vorbereiten ----------
	async lade() {
		try {
			const a = await fetch('daten/strasse/autobahn.json'); if (!a.ok) return;
			this.daten = await a.json();
		} catch (e) { console.warn('Autobahn', e); return; }
		this.bahnen = this.daten.bahnen.map((b, n) => this.bereite(b, n));
		this.baueHashes();
		this.baueSperren();
		this.bereit = true;
	}
	bereite(d, nummer) {
		const n = d.y.length, b = { nr: nummer, art: d.art, n, x: new Float32Array(n), z: new Float32Array(n), y: Float32Array.from(d.y), tx: new Float32Array(n), tz: new Float32Array(n), s: new Float32Array(n),
			br: new Uint8Array(n), pl: new Float32Array(n), pr: new Float32Array(n), oL: new Float32Array(n), oR: new Float32Array(n), zone: new Uint8Array(n), zwei: !!d.zwei };
		for (let i = 0; i < n; i++) { b.x[i] = d.p[2 * i]; b.z[i] = d.p[2 * i + 1]; }
		for (let i = 0; i < n; i++) {
			const a = Math.max(0, i - 1), c = Math.min(n - 1, i + 1), dx = b.x[c] - b.x[a], dz = b.z[c] - b.z[a], l = Math.hypot(dx, dz) || 1;
			b.tx[i] = dx / l; b.tz[i] = dz / l;
			if (i) b.s[i] = b.s[i - 1] + Math.hypot(b.x[i] - b.x[i - 1], b.z[i] - b.z[i - 1]);
		}
		for (const [a, c] of d.br || []) for (let i = a; i <= c; i++) b.br[i] = 1;
		if (d.art === 'a') {                    // Hauptfahrbahn: Fahrstreifen je Abschnitt (2 oder 3), über 24 m weich überblendet
			const lanes = new Float32Array(n).fill(2);
			for (const [a, c, v] of d.sp) for (let i = a; i <= c; i++) lanes[i] = v;
			for (let i = 0; i < n; i++) {
				let s = 0, w = 0; for (let k = -6; k <= 6; k++) { const j = klemme(i + k, 0, n - 1), g = 7 - Math.abs(k); s += lanes[j] * g; w += g; }
				const L = s / w;
				b.oL[i] = -FS; b.oR[i] = -FS + FS * L; b.pl[i] = FS + INNEN; b.pr[i] = b.oR[i] + STAND;
			}
		} else {                                // Rampe: ein Fahrstreifen 4,5 m (Gegenverkehr: zwei zu 3,5 m)
			for (let i = 0; i < n; i++) {
				if (b.zwei) { b.oL[i] = -3.5; b.oR[i] = 3.5; b.pl[i] = 3.9; b.pr[i] = 3.9; } else { b.oL[i] = -2.25; b.oR[i] = 2.25; b.pl[i] = 2.6; b.pr[i] = 3.25; }
			}
		}
		return b;
	}
	// Zellen-Verzeichnisse: hashT (Gelände angleichen: Pavement + 26 m), hashB (Fahren: Pavement + 1 m); je Eintrag [Bahn, Segment]
	baueHashes() {
		const eintrag = (H, b, i, rand) => {
			const x0 = Math.min(b.x[i], b.x[i + 1]) - rand, x1 = Math.max(b.x[i], b.x[i + 1]) + rand, z0 = Math.min(b.z[i], b.z[i + 1]) - rand, z1 = Math.max(b.z[i], b.z[i + 1]) + rand;
			for (let cx = Math.floor(x0 / ZELL); cx <= Math.floor(x1 / ZELL); cx++) for (let cz = Math.floor(z0 / ZELL); cz <= Math.floor(z1 / ZELL); cz++) {
				const k = zk(cx, cz); let l = H.get(k); if (!l) H.set(k, l = []); l.push(b.nr, i);
			}
		};
		for (const b of this.bahnen) {
			for (let i = 0; i < b.n - 1; i++) {
				eintrag(this.hashT, b, i, Math.max(b.pl[i], b.pr[i]) + 26); eintrag(this.hashB, b, i, Math.max(b.pl[i], b.pr[i]) + 1);
				const k = Math.floor((b.x[i] + b.x[i + 1]) / 2 / K) + ',' + Math.floor((b.z[i] + b.z[i + 1]) / 2 / K);
				let l = this.jeKachel.get(k); if (!l) this.jeKachel.set(k, l = []); l.push([b.nr, i]);
				const ti = Math.floor(b.x[i] / K), tj = Math.floor(b.z[i] / K);
				for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) this.kachelSatz.add(nr(ti + a, tj + c));
			}
		}
		// Ausfahrts- und Einfahrtszonen an der Hauptfahrbahn: dort keine Außenleitplanke, Randlinie gestrichelt
		for (const r of this.bahnen) {
			if (r.art !== 'l') continue;
			for (const [pt, vor, nach] of [[0, 14, 10], [r.n - 1, 10, 14]]) {
				const x = r.x[pt], z = r.z[pt];
				for (const h of this.bahnen) {
					if (h.art !== 'a') continue;
					let best = -1, bd = 7;
					for (let i = 0; i < h.n; i++) { const dd = Math.hypot(h.x[i] - x, h.z[i] - z); if (dd < bd) { bd = dd; best = i; } }
					if (best >= 0) for (let i = Math.max(0, best - vor); i <= Math.min(h.n - 1, best + nach); i++) h.zone[i] = 1;
				}
			}
		}
	}
	// Leitplanken und Pfosten als Kollisionsstrecken [ax, az, bx, bz, y, Radius, Obergrenze]; alle Fahrbahnen, einmal beim Laden
	baueSperren() {
		this.leit = [];                          // Bauliste der Leitplanken für den Kachelbau: { b, i, o, art }
		for (const b of this.bahnen) {
			if (b.art !== 'a') continue;
			const mitte = b.nr === this.bahnen.findIndex(q => q.art === 'a');   // die erste Fahrbahn (Richtung Osten) trägt die Mittelleitplanke
			for (let i = 0; i < b.n - 1; i++) {
				if (!b.zone[i] || !b.zone[i + 1]) this.leit.push({ b, i, o: b.pr[i] + LEIT_AUSSEN, art: 'a' });
				if (mitte) this.leit.push({ b, i, o: -(b.pl[i] + LEIT_MITTE), art: 'm' });
			}
		}
		this.leitJe = new Map();
		for (const L of this.leit) {
			this.sperre(L.b, L.i, L.o, L.art === 'm' ? 0.28 : 0.14, 0.85);
			const k = Math.floor((L.b.x[L.i] + L.b.x[L.i + 1]) / 2 / K) + ',' + Math.floor((L.b.z[L.i] + L.b.z[L.i + 1]) / 2 / K);
			let l = this.leitJe.get(k); if (!l) this.leitJe.set(k, l = []); l.push(L);
		}
	}
	sperre(b, i, o, rad, hoch) {
		const ax = b.x[i] - b.tz[i] * o, az = b.z[i] + b.tx[i] * o, bx = b.x[i + 1] - b.tz[i + 1] * o, bz = b.z[i + 1] + b.tx[i + 1] * o;
		const s = { ax, az, bx, bz, y: (b.y[i] + b.y[i + 1]) / 2, r: rad, top: hoch };
		this.trageSperre(s, this.sperrZ);
		return s;
	}
	trageSperre(s, H) {
		for (let cx = Math.floor((Math.min(s.ax, s.bx) - 2) / ZELL); cx <= Math.floor((Math.max(s.ax, s.bx) + 2) / ZELL); cx++)
			for (let cz = Math.floor((Math.min(s.az, s.bz) - 2) / ZELL); cz <= Math.floor((Math.max(s.az, s.bz) + 2) / ZELL); cz++) { const k = zk(cx, cz); let l = H.get(k); if (!l) H.set(k, l = []); l.push(s); }
	}

	// ---------- Geometrie einer Stelle: nächstes Fahrbahnstück ----------
	// Liefert (für Gelände und Fahren) das Stück, das (x, z) am nächsten liegt: { y (Deckhöhe), ausser (Abstand zum Fahrbahnrand, 0 = auf der Fahrbahn), br (Brücke) }
	naechste(x, z, H, grenze) {
		const l = H.get(zk(Math.floor(x / ZELL), Math.floor(z / ZELL))); if (!l) return null;
		let best = null, bd = grenze;
		for (let k = 0; k < l.length; k += 2) {
			const b = this.bahnen[l[k]], i = l[k + 1], ax = b.x[i], az = b.z[i], dx = b.x[i + 1] - ax, dz = b.z[i + 1] - az, l2 = dx * dx + dz * dz || 1;
			const f = klemme(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), px = ax + dx * f, pz = az + dz * f;
			const tx = b.tx[i] + (b.tx[i + 1] - b.tx[i]) * f, tz = b.tz[i] + (b.tz[i + 1] - b.tz[i]) * f, tl = Math.hypot(tx, tz) || 1;
			const o = ((x - px) * -tz + (z - pz) * tx) / tl, pl = b.pl[i] + (b.pl[i + 1] - b.pl[i]) * f, pr = b.pr[i] + (b.pr[i + 1] - b.pr[i]) * f;
			let aus = o < -pl ? -pl - o : o > pr ? o - pr : 0;
			const abstand = Math.hypot(x - px, z - pz), quer = Math.abs(o);
			if (abstand > quer + 0.01) aus = Math.hypot(aus, Math.sqrt(Math.max(0, abstand * abstand - quer * quer))); // über das Ende hinaus
			if (aus < bd) { bd = aus; best = { b, i, f, o, aus, y: b.y[i] + (b.y[i + 1] - b.y[i]) * f, br: b.br[i] && b.br[i + 1] }; }
		}
		return best;
	}

	// ---------- Kachel laden: Überführungen finden, Objekte räumen, Gelände angleichen ----------
	kachelDaten(t, d) {
		if (!this.bereit || !this.kachelSatz.has(t.nr)) return;
		const K0x = t.i * K, K0z = t.j * K, h = t.h;
		const hl = (x, z) => { // Gelände dieser Kachel (vor der Änderung), bilinear
			const fx = klemme((x - K0x) / 2.5, 0, 99.999), fz = klemme((z - K0z) / 2.5, 0, 99.999), a = Math.floor(fx), c = Math.floor(fz), u = fx - a, v = fz - c, o = c * 101 + a;
			return ((h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + 101] * (1 - u) + h[o + 102] * u) * v) / 100;
		};
		// 1. Überführungen: Brücken-Wege dieser Kachel, die in die Autobahn-Schneise reichen
		t.ueber = [];
		if (d.wege) {
			const bleibt = [];
			for (const w of d.wege) {
				if (!w.br || !w.p || w.p.length < 4) { bleibt.push(w); continue; }
				const pts = [];
				for (let i = 0; i < w.p.length - 2; i += 2) {
					const dx = w.p[i + 2] - w.p[i], dz = w.p[i + 3] - w.p[i + 1], l = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(l / 3));
					for (let k = 0; k < n; k++) pts.push([w.p[i] + dx * k / n, w.p[i + 1] + dz * k / n]);
				}
				pts.push([w.p[w.p.length - 2], w.p[w.p.length - 1]]);
				const trifft = pts.some(p => { const q = this.naechste(p[0], p[1], this.hashT, 14); return q && q.aus < 4 + w.b / 2 && !q.br; });
				if (!trifft || pts.length < 2) { bleibt.push(w); continue; }
				// Deckhöhe = Gelände der Kachel (dort liegt die Füllung bis Brückenhöhe), leicht geglättet
				const y0 = pts.map(p => hl(p[0], p[1])), y = y0.map((v, i) => { let s = 0, c = 0; for (let k = -2; k <= 2; k++) { const j = klemme(i + k, 0, y0.length - 1); s += y0[j]; c++; } return s / c; });
				y[0] = y0[0]; y[y.length - 1] = y0[y0.length - 1];
				const u = { k: w.k, b: w.b, o: w.o || '', pts, y, kachel: t.nr, pl: w.b / 2 + 0.25, pr: w.b / 2 + 0.25 };
				t.ueber.push(u); this.trageUeber(u);
			}
			d.wege = bleibt; t.wege = bleibt;
		}
		// 2. Objekte, die auf der Fahrbahn stehen würden: Autos aus dem Luftbild, Bäume, Büsche, Laternen, Sitze weglassen
		const frei = (x, z, r) => { const q = this.naechste(x, z, this.hashT, r + 2); return q && q.aus < r; };
		const sieb = (liste, breite, teiler, r) => {
			if (!liste || !liste.length || typeof liste[0] !== 'number') return liste;
			const neu = []; for (let n = 0; n < liste.length; n += breite) if (!frei(K0x + liste[n] / teiler, K0z + liste[n + 1] / teiler, r)) for (let k = 0; k < breite; k++) neu.push(liste[n + k]);
			return neu;
		};
		// Brückenbauwerke der Autobahn (und der Überführungen darüber) stehen im Gebäudemodell als flache „Häuser“ (Platten ≤ 3 m hoch): weg, die Brücke baut dieses Modul
		if (d.haeuser?.length) d.haeuser = d.haeuser.filter(hs => { if (!(hs.h < 3.2) || !hs.f) return true; for (const r of hs.f) for (let i = 0; i < r.length; i += 2) if (frei(r[i], r[i + 1], 2.5)) return false; return true; });
		d.autos = sieb(d.autos, 7, 10, 6.0); d.baeume = sieb(d.baeume, 5, 10, 3.5); d.buesche = sieb(d.buesche, 3, 10, 3.5);
		if (d.laternen?.length) { d.laternen = d.laternen.filter(p => !frei(p[0], p[2], 4)); t.laternen = d.laternen; }
		if (d.sitze?.length) d.sitze = d.sitze.filter(s => !frei(s[0], s[1], 5));
		if (d.zaeune?.length) d.zaeune = d.zaeune.filter(zn => !this.linieStoert(zn.p, 1.5));
		// 3. Gelände angleichen: auf der Fahrbahn 25 cm unter dem Deck, daneben Böschung 1:2 (Einschnitt: Gelände höchstens so hoch, Damm: mindestens so hoch)
		const sp = new Uint8Array(101 * 101);
		for (let iz = 0; iz < 101; iz++) for (let ix = 0; ix < 101; ix++) {
			const x = K0x + ix * 2.5, z = K0z + iz * 2.5, q = this.naechste(x, z, this.hashT, 26);
			if (!q || q.br) continue;
			const o = iz * 101 + ix, orig = h[o] / 100, ref = q.y - 0.25, e = Math.max(0, q.aus - 1.0);
			const neu = e <= 0 ? ref : orig >= ref ? Math.min(orig, ref + 0.5 * e) : Math.max(orig, ref - 0.5 * e);
			if (Math.abs(neu - orig) > 0.004) { h[o] = Math.round(neu * 100); sp[o] = 1; }
		}
	}
	trageUeber(u) {
		for (let i = 0; i < u.pts.length - 1; i++) {
			const s = { ax: u.pts[i][0], az: u.pts[i][1], bx: u.pts[i + 1][0], bz: u.pts[i + 1][1], u, i };
			for (let cx = Math.floor((Math.min(s.ax, s.bx) - 8) / ZELL); cx <= Math.floor((Math.max(s.ax, s.bx) + 8) / ZELL); cx++)
				for (let cz = Math.floor((Math.min(s.az, s.bz) - 8) / ZELL); cz <= Math.floor((Math.max(s.az, s.bz) + 8) / ZELL); cz++) { const k = zk(cx, cz); let l = this.ueberZ.get(k); if (!l) this.ueberZ.set(k, l = []); l.push(s); }
			// Brückenwände der Überführung als Kollisionsstrecken (nur für Fahrer in Deckhöhe)
			const l = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1, nx = -(s.bz - s.az) / l, nz = (s.bx - s.ax) / l, ya = (u.y[i] + u.y[i + 1]) / 2;
			for (const sd of [1, -1]) {
				const o = sd * (u.b / 2 + 0.3), w = { ax: s.ax + nx * o, az: s.az + nz * o, bx: s.bx + nx * o, bz: s.bz + nz * o, y: ya, r: 0.2, top: 1.0, u };
				(u.sperren ||= []).push(w); this.trageSperre(w, this.sperrZ);
			}
		}
	}
	entferne(t) {
		if (t.schildSperren) for (const [k, l] of this.sperrZ) { const r = l.filter(q => q.u !== t); if (r.length) this.sperrZ.set(k, r); else this.sperrZ.delete(k); }
		for (const u of t.ueber || []) {
			for (const H of [this.ueberZ, this.sperrZ]) for (const [k, l] of H) { const r = l.filter(s => s.u !== u); if (r.length) H.set(k, r); else H.delete(k); }
		}
		t.ueber = null;
	}

	// ---------- Fahren: Deckhöhe und Hindernisse ----------
	// Wird von Welt.boden() zuerst gefragt: liefert { y, b } nur, wenn (x, z) auf einem Deck liegt, das höchstens 2 m über y ist (sonst null → normales Gelände).
	boden(x, z, y) {
		if (!this.bereit || !(y > -500)) return null;
		this.refY = y;
		let best = null;
		const l = this.hashB.get(zk(Math.floor(x / ZELL), Math.floor(z / ZELL)));
		if (l) for (let k = 0; k < l.length; k += 2) {
			const b = this.bahnen[l[k]], i = l[k + 1], ax = b.x[i], az = b.z[i], dx = b.x[i + 1] - ax, dz = b.z[i + 1] - az, l2 = dx * dx + dz * dz || 1;
			const f = ((x - ax) * dx + (z - az) * dz) / l2; if (f < -0.02 || f > 1.02) continue;
			const fc = klemme(f, 0, 1), px = ax + dx * fc, pz = az + dz * fc, tx = b.tx[i] + (b.tx[i + 1] - b.tx[i]) * fc, tz = b.tz[i] + (b.tz[i + 1] - b.tz[i]) * fc, tl = Math.hypot(tx, tz) || 1;
			const o = ((x - px) * -tz + (z - pz) * tx) / tl;
			if (o < -(b.pl[i] + (b.pl[i + 1] - b.pl[i]) * fc) || o > b.pr[i] + (b.pr[i + 1] - b.pr[i]) * fc) continue;
			const dy = b.y[i] + (b.y[i + 1] - b.y[i]) * fc;
			if (dy <= y + 2.0 && (!best || dy > best.y)) best = { y: dy, b: BEL.ASPHALT };
		}
		const u = this.ueberZ.get(zk(Math.floor(x / ZELL), Math.floor(z / ZELL)));
		if (u) for (const s of u) {
			const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1, f = klemme(((x - s.ax) * dx + (z - s.az) * dz) / l2, 0, 1);
			if (Math.hypot(x - s.ax - dx * f, z - s.az - dz * f) > s.u.b / 2 + 0.25) continue;
			const dy = s.u.y[s.i] + (s.u.y[s.i + 1] - s.u.y[s.i]) * f + 0.06;
			if (dy <= y + 2.0 && (!best || dy > best.y)) best = { y: dy, b: s.u.k === 'track' || s.u.k === 'path' ? BEL.SCHOTTER : BEL.ASPHALT };
		}
		return best;
	}
	// Leitplanken, Brückenwände, Pfosten: Hindernis wie ein Zaun ({ zaun, top, art … }), nur auf der Höhe der jeweiligen Ebene
	blockiert(x, z, r, y) {
		if (!this.bereit) return null;
		const l = this.sperrZ.get(zk(Math.floor(x / ZELL), Math.floor(z / ZELL))); if (!l) return null;
		const yy = y ?? this.refY;
		for (const s of l) {
			if (Math.abs(yy - s.y) > 3.2) continue;                 // Fragender ist auf einer anderen Ebene (Brücke darüber/darunter, Flug)
			const dx = s.bx - s.ax, dz = s.bz - s.az, f = klemme(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
			if (Math.hypot(x - s.ax - dx * f, z - s.az - dz * f) - s.r < r) { const top = s.y + s.top; return { zaun: true, top, oben: top, art: 'l', seg: SEG, umfahrbar: false }; }
		}
		return null;
	}
	// Alte OSM-Leitplanken entlang der Autobahn (daten/zaeune, Art l) fallen weg: Die Autobahn bringt ihre eigenen mit
	bereinigeZaeune() {
		const Z = this.welt.zaeune; if (!Z?.linien || this.zaeuneOk) return; this.zaeuneOk = true;
		let weg = 0;
		for (const [n, L] of Z.linien) Z.linien.set(n, L.filter(l => {
			const raus = this.linieStoert(l[2], l[0] === 'l' ? 18 : 1.2, l[0] === 'l'); if (raus) weg++; return !raus;
		}));
		this.zaeuneWeg = weg;
	}
	// Läuft die Linie (flache Liste x, z, …) über die Fahrbahn bzw. – bei Leitplanken – in ihre Nähe? Abgetastet alle 2 m, auch zwischen den Punkten.
	linieStoert(p, r, nurPunkte = false) {
		for (let i = 0; i < p.length; i += 2) {
			const q = this.naechste(p[i], p[i + 1], this.hashT, r + 2); if (q && q.aus < r) return true;
			if (nurPunkte || i + 3 >= p.length) continue;
			const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz), n = Math.floor(l / 2);
			for (let k = 1; k <= n; k++) { const t = this.naechste(p[i] + dx * k / (n + 1), p[i + 1] + dz * k / (n + 1), this.hashT, r + 2); if (t && t.aus < r) return true; }
		}
		return false;
	}
	update() { if (this.bereit && !this.zWarte && this.welt.zaeune?.bereit) { this.zWarte = true; this.welt.zaeune.bereit.then(() => this.bereinigeZaeune()); } }

	// ---------- Kachel bauen ----------
	stoffe() {
		if (this.M) return this.M;
		const S = this.welt.S, mk = (o) => { const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }); m.userData.geteilt = true; return m; };
		this.M = {
			deck: mk({ map: S.asphalt.map, vertexColors: true, roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
			strich: mk({ color: 0xf3f3ee, roughness: 0.62, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }),
			teil: mk({ vertexColors: true, roughness: 0.7, metalness: 0.15 }),
			beton: mk({ vertexColors: true, roughness: 0.95 }),
		};
		return this.M;
	}
	punkt(b, i, f) { // Stelle auf der Fahrbahnlinie: Segment i, Anteil f
		const j = Math.min(i + 1, b.n - 1), tx = b.tx[i] + (b.tx[j] - b.tx[i]) * f, tz = b.tz[i] + (b.tz[j] - b.tz[i]) * f, l = Math.hypot(tx, tz) || 1;
		return { x: b.x[i] + (b.x[j] - b.x[i]) * f, z: b.z[i] + (b.z[j] - b.z[i]) * f, y: b.y[i] + (b.y[j] - b.y[i]) * f, tx: tx / l, tz: tz / l, s: b.s[i] + (b.s[j] - b.s[i]) * f,
			oL: b.oL[i] + (b.oL[j] - b.oL[i]) * f, oR: b.oR[i] + (b.oR[j] - b.oR[i]) * f, pl: b.pl[i] + (b.pl[j] - b.pl[i]) * f, pr: b.pr[i] + (b.pr[j] - b.pr[i]) * f };
	}
	baueKachel(t) {
		if (!this.bereit) return;
		const lauf = this.jeKachel.get(t.i + ',' + t.j), ue = t.ueber;
		if (!lauf && !(ue && ue.length)) return;
		const M = this.stoffe(), deck = new Bau(), strich = new Bau(), teil = new Bau(), beton = new Bau();
		const nied = ['minimal', 'niedrig'].includes(this.welt.letzteStufe?.name);
		const ort = (p, o, dy = 0) => [p.x - p.tz * o, p.y + dy, p.z + p.tx * o];
		// Streifen zwischen den Seitenabständen oa und ob (o > 0 = rechts), Höhe y + dy, gemeinsam für Fahrbahn und Linien
		const streifen = (B, p0, p1, oa0, ob0, oa1, ob1, dy, c0, c1, uvs) => {
			const A = ort(p0, oa0, dy), Bq = ort(p0, ob0, dy), D = ort(p1, oa1, dy), E = ort(p1, ob1, dy);
			const a = B.v(A[0], A[1], A[2], 0, 1, 0, uvs ? oa0 / 5 : 0, uvs ? p0.s / 5 : 0, c0), b = B.v(Bq[0], Bq[1], Bq[2], 0, 1, 0, uvs ? ob0 / 5 : 0, uvs ? p0.s / 5 : 0, c1);
			const c = B.v(E[0], E[1], E[2], 0, 1, 0, uvs ? ob1 / 5 : 0, uvs ? p1.s / 5 : 0, c1), d = B.v(D[0], D[1], D[2], 0, 1, 0, uvs ? oa1 / 5 : 0, uvs ? p1.s / 5 : 0, c0);
			B.q(a, b, c, d);
		};
		for (const [bn, i0] of lauf || []) { // (Segmente dieser Kachel, einzeln: wenige je Kachel, einfach und sicher)
			const b = this.bahnen[bn], p0 = this.punkt(b, i0, 0), p1 = this.punkt(b, i0, 1);
			const br = b.br[i0] && b.br[i0 + 1];
			// Fahrbahn: Randstreifen · Fahrstreifen · Standstreifen
			streifen(deck, p0, p1, -p0.pl, p0.oL, -p1.pl, p1.oL, 0, FARBE.stand, FARBE.stand, true);
			streifen(deck, p0, p1, p0.oL, p0.oR, p1.oL, p1.oR, 0, FARBE.fahr, FARBE.fahr, true);
			streifen(deck, p0, p1, p0.oR, p0.pr, p1.oR, p1.pr, 0, b.art === 'a' ? FARBE.stand : FARBE.rampe, b.art === 'a' ? FARBE.stand : FARBE.rampe, true);
			// Linien (weiß): Randlinien, Fahrstreifenlinie gestrichelt (6 m Strich, 12 m Lücke), in den Ausfahrt-Zonen die rechte Randlinie gestrichelt
			const strichBand = (oc, br_, gestrichelt, P, D) => { // Linie bei Seitenabstand oc (Mitte), Breite br_; Striche P = Periode, D = Länge
				// Linien einer Rampe, die noch auf der Hauptfahrbahn liegen (Anfang/Ende der Rampe), entfallen: dort gelten die Linien der Hauptfahrbahn
				const aufHaupt = (q, oq) => { if (b.art !== 'l') return false; if (i0 < 3 || i0 >= b.n - 4) return true; // Rampenenden: keine Linien (Anschluss an die Straße, nie Linien quer über eine Fahrbahn)
				 const P = ort(q, oq), m = this.naechste(P[0], P[2], this.hashB, 1.5); return !!m && m.b.art === 'a' && m.aus <= 0.3; };
				const a0 = (b.s[i0] / P) | 0;
				if (!gestrichelt) { if (aufHaupt(p0, oc(p0)) || aufHaupt(p1, oc(p1))) return; streifen(strich, p0, p1, oc(p0) - br_ / 2, oc(p0) + br_ / 2, oc(p1) - br_ / 2, oc(p1) + br_ / 2, 0.03, FARBE.weiss, FARBE.weiss, false); return; }
				for (let k = a0 - 1; k <= a0 + 1; k++) {
					const s0 = Math.max(k * P, b.s[i0]), s1 = Math.min(k * P + D, b.s[i0 + 1]); if (s1 - s0 < 0.2) continue;
					if (false) continue;
					const f0 = (s0 - b.s[i0]) / (b.s[i0 + 1] - b.s[i0] || 1), f1 = (s1 - b.s[i0]) / (b.s[i0 + 1] - b.s[i0] || 1), q0 = this.punkt(b, i0, f0), q1 = this.punkt(b, i0, f1);
					if (aufHaupt(q0, oc(q0)) || aufHaupt(q1, oc(q1))) continue;
					streifen(strich, q0, q1, oc(q0) - br_ / 2, oc(q0) + br_ / 2, oc(q1) - br_ / 2, oc(q1) + br_ / 2, 0.03, FARBE.weiss, FARBE.weiss, false);
				}
			};
			if (b.art === 'a') {
				strichBand(p => p.oL - 0.15, 0.3, false);
				const zone = b.zone[i0] || b.zone[i0 + 1];
				strichBand(p => p.oR + 0.15, zone ? 0.3 : 0.3, zone, 6, 3);
				const spuren = Math.floor((p0.oR - p0.oL) / FS + 0.15);
				for (let k = 1; k < spuren; k++) strichBand(p => p.oL + FS * k, 0.15, true, 18, 6);
			} else if (b.zwei) { strichBand(() => 0, 0.15, true, 9, 3); strichBand(p => p.oL - 0.1, 0.2, false); strichBand(p => p.oR + 0.1, 0.2, false); }
			else { strichBand(p => p.oL - 0.1, 0.2, false); strichBand(p => p.oR + 0.1, 0.2, false); }
			// Brücke: Seitenwände und Unterseite aus Beton (Fahrbahndicke 1,1 m), Pfeiler alle 24 m
			if (br) {
				for (const [o0, o1, nz] of [[-p0.pl, -p1.pl, -1], [p0.pr, p1.pr, 1]]) {
					const A = ort(p0, o0), D = ort(p1, o1), Ah = [A[0], A[1] - 1.1, A[2]], Dh = [D[0], D[1] - 1.1, D[2]];
					beton.flaeche([Ah, Dh, D, A], -p0.tz * nz, 0, p0.tx * nz, FARBE.beton);
				}
				{ const A = ort(p0, -p0.pl, -1.1), Bq = ort(p0, p0.pr, -1.1), D = ort(p1, p1.pr, -1.1), E = ort(p1, -p1.pl, -1.1); beton.flaeche([A, Bq, D, E], 0, -1, 0, FARBE.beton); }
				if (i0 % 6 === 0) {
					const mx = (p0.pr - p0.pl) / 2, P = ort(p0, mx), g = this.welt.hoehe(P[0], P[2]), unten = g - 0.4, oben = p0.y - 1.1;
					if (oben - unten > 1.0) for (const sx of [-0.28, 0.28]) { const Q = ort(p0, mx + sx * (p0.pl + p0.pr)); beton.kasten(Q[0], Q[2], p0.tx, p0.tz, 0.7, 0.7, unten, oben, FARBE.pfeiler, true); }
				}
			}
		}
		// Leitplanken (Bauliste von baueSperren): Außen- und Mittelleitplanke
		for (const L of this.leitJe.get(t.i + ',' + t.j) || []) {
			const i0 = L.i, b = L.b, p0 = this.punkt(b, i0, 0), p1 = this.punkt(b, i0, 1), A = ort(p0, L.o), D = ort(p1, L.o), mitte = L.art === 'm', dick = mitte ? 0.14 : 0.07;
			const ux = D[0] - A[0], uz = D[2] - A[2], l = Math.hypot(ux, uz) || 1, tx = ux / l, tz = uz / l;
			// Planke als Kasten entlang des Stücks (Mitte), dazu Pfosten alle 4 m (jeder Pfosten am Stückanfang)
			const mx = (A[0] + D[0]) / 2, mz = (A[2] + D[2]) / 2, my = (A[1] + D[1]) / 2;
			teil.kasten(mx, mz, tx, tz, l / 2 + 0.02, dick, my + 0.50, my + 0.80, FARBE.plank);
			if (!nied) { teil.kasten(A[0], A[2], tx, tz, 0.05, mitte ? 0.10 : 0.05, A[1] - 0.25, A[1] + 0.85, FARBE.pfosten); }
			if (b.br[i0] && b.br[i0 + 1]) beton.kasten(mx, mz, tx, tz, l / 2, 0.12, my, my + 0.55, FARBE.beton, true); // auf Brücken zusätzlich ein Betonsockel
		}
		// Überführungen: Deck, Brüstungen, Unterseite
		for (const u of ue || []) this.baueUeber(t, u, deck, strich, beton, teil, ort);
		// Wegweiser dieser Kachel
		for (const s of this.daten.schilder || []) {
			const k = Math.floor(s.x / K) + ',' + Math.floor(s.z / K); if (k !== t.i + ',' + t.j) continue;
			this.baueSchild(t, s);
		}
		const g = t.gruppe;
		g.add(deck.mesh(M.deck, true, false), strich.mesh(M.strich, true, false), teil.mesh(M.teil, true, !nied), beton.mesh(M.beton, true, true));
	}
	baueUeber(t, u, deck, strich, beton, teil, ort) {
		const n = u.pts.length, asph = u.k !== 'track' && u.k !== 'path', c = asph ? FARBE.fahr : C(0xa89a80);
		const F = []; // Rahmen je Punkt: Mitte, Richtung, Länge
		for (let i = 0; i < n; i++) {
			const a = u.pts[Math.max(0, i - 1)], b = u.pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
			F.push({ x: u.pts[i][0], z: u.pts[i][1], y: u.y[i] + 0.06, tx: dx / l, tz: dz / l, s: i ? F[i - 1].s + Math.hypot(u.pts[i][0] - u.pts[i - 1][0], u.pts[i][1] - u.pts[i - 1][1]) : 0 });
		}
		const hw = u.b / 2;
		for (let i = 0; i < n - 1; i++) {
			const p0 = F[i], p1 = F[i + 1];
			const A = ort(p0, -hw), Bq = ort(p0, hw), D = ort(p1, -hw), E = ort(p1, hw);
			const a = deck.v(A[0], A[1], A[2], 0, 1, 0, -hw / 5, p0.s / 5, c), b = deck.v(Bq[0], Bq[1], Bq[2], 0, 1, 0, hw / 5, p0.s / 5, c), cc = deck.v(E[0], E[1], E[2], 0, 1, 0, hw / 5, p1.s / 5, c), d = deck.v(D[0], D[1], D[2], 0, 1, 0, -hw / 5, p1.s / 5, c);
			deck.q(a, b, cc, d);
			// Brüstung (Beton, 1 m) und Seitenwand/Unterseite
			for (const sd of [-1, 1]) {
				const o = sd * (hw + 0.2), P = ort(p0, o), Q = ort(p1, o), l = Math.hypot(Q[0] - P[0], Q[2] - P[2]) || 1;
				beton.kasten((P[0] + Q[0]) / 2, (P[2] + Q[2]) / 2, (Q[0] - P[0]) / l, (Q[2] - P[2]) / l, l / 2 + 0.02, 0.2, Math.min(P[1], Q[1]) - 0.9, Math.max(P[1], Q[1]) + 0.95, FARBE.beton);
			}
			if (asph && u.k !== 'service' && u.k !== 'residential') { // Mittellinie und Randlinien bei Landes-/Kreisstraßen
				for (const o of [-hw + 0.3, hw - 0.3]) { const P = ort(p0, o - 0.075, 0.03), P2 = ort(p0, o + 0.075, 0.03), Q = ort(p1, o - 0.075, 0.03), Q2 = ort(p1, o + 0.075, 0.03); const a1 = strich.v(P[0], P[1], P[2], 0, 1, 0, 0, 0, FARBE.weiss), b1 = strich.v(P2[0], P2[1], P2[2], 0, 1, 0, 0, 0, FARBE.weiss), c1 = strich.v(Q2[0], Q2[1], Q2[2], 0, 1, 0, 0, 0, FARBE.weiss), d1 = strich.v(Q[0], Q[1], Q[2], 0, 1, 0, 0, 0, FARBE.weiss); strich.q(a1, b1, c1, d1); }
			}
		}
		// Unterseite des Decks (damit man von unten keinen Himmel sieht)
		for (let i = 0; i < n - 1; i++) {
			const p0 = F[i], p1 = F[i + 1], A = ort(p0, -hw - 0.4, -1.0), Bq = ort(p0, hw + 0.4, -1.0), D = ort(p1, -hw - 0.4, -1.0), E = ort(p1, hw + 0.4, -1.0);
			beton.flaeche([A, Bq, E, D], 0, -1, 0, FARBE.beton);
			for (const sd of [-1, 1]) { const o = sd * (hw + 0.4), P = ort(p0, o, -1.0), Q = ort(p1, o, -1.0), P2 = ort(p0, o, 0), Q2 = ort(p1, o, 0); beton.flaeche([P, Q, Q2, P2], -p0.tz * sd, 0, p0.tx * sd, FARBE.beton); }
		}
	}
	// ---------- Wegweiser (blau, weiße Schrift; Namen und Nummern aus OSM) ----------
	schildBild(s) {
		const key = [s.art, s.abstand, s.name, s.ref, s.dest, s.park].join('|');
		this.schildM ||= new Map(); if (this.schildM.has(key)) return this.schildM.get(key);
		const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d');
		const blau = '#0b4f9f', weiss = '#ffffff';
		g.fillStyle = blau; g.fillRect(0, 0, 512, 320); g.strokeStyle = weiss; g.lineWidth = 8; g.strokeRect(10, 10, 492, 300);
		g.fillStyle = weiss; g.textBaseline = 'middle';
		const text = (t, x, y, px, ausr = 'left', fett = true) => { g.font = `${fett ? 'bold ' : ''}${px}px "DIN Alternate","Arial Narrow",Arial,sans-serif`; g.textAlign = ausr; let q = px; while (g.measureText(t).width > 440 && q > 18) { q -= 2; g.font = `${fett ? 'bold ' : ''}${q}px "DIN Alternate","Arial Narrow",Arial,sans-serif`; } g.fillText(t, x, y); };
		if (s.park) {
			g.fillStyle = weiss; g.fillRect(36, 40, 110, 110); g.fillStyle = blau; g.font = 'bold 100px Arial'; g.textAlign = 'center'; g.fillText('P', 91, 98);
			g.fillStyle = weiss; text('Parkplatz', 170, 70, 46, 'left'); text(s.name.replace('Parkplatz ', ''), 170, 125, 52, 'left');
		} else {
			if (s.ref) { g.fillStyle = weiss; g.fillRect(34, 36, 96, 70); g.fillStyle = blau; g.font = 'bold 52px Arial'; g.textAlign = 'center'; g.fillText(s.ref, 82, 73); }
			g.fillStyle = weiss; text(s.name, s.ref ? 150 : 40, 72, 56, 'left');
			const zweite = (s.dest || '').split(' · ').filter(q => q && q !== s.name).join(' · '); if (zweite) text(zweite, 40, 140, 40, 'left', false);
		}
		g.fillStyle = weiss;
		if (s.art === 'aus') { // Pfeil schräg nach unten rechts auf die Ausfahrt
			g.save(); g.translate(256, 235); g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(-50, -22); g.lineTo(10, -22); g.lineTo(10, -52); g.lineTo(70, 0); g.lineTo(10, 52); g.lineTo(10, 22); g.lineTo(-50, 22); g.closePath(); g.fill(); g.restore();
		} else { text(s.abstand + ' m', 480, 255, 62, 'right'); g.beginPath(); g.moveTo(40, 255); g.lineTo(150, 255); g.lineTo(130, 238); g.moveTo(150, 255); g.lineTo(130, 272); g.lineWidth = 9; g.strokeStyle = weiss; g.stroke(); }
		const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.userData.geteilt = true;
		const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.0, side: THREE.DoubleSide, emissive: 0x0a1a30, emissiveMap: tex, emissiveIntensity: 0.0 });
		mat.userData.geteilt = true; this.schildM.set(key, mat); return mat;
	}
	baueSchild(t, s, teil) {
		const b = this.bahnen[s.bahn], dx = s.dx, dz = s.dz, rx = -dz, rz = dx, k = s.k, pr = b.pr[k] + 3.0;
		const cx = s.x + rx * pr, cz = s.z + rz * pr, hw = 1.7, H = 2.15, y0 = b.y[k] + 2.1, y1 = y0 + H;
		const mat = this.schildBild(s);
		const V = [[-1, y1, 0, 0], [1, y1, 1, 0], [1, y0, 1, 1], [-1, y0, 0, 1]].map(([sg, y, u, v]) => [cx + rx * hw * sg - dx * 0.04, y, cz + rz * hw * sg - dz * 0.04, u, v]);
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(V.flatMap(q => [q[0], q[1], q[2]]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(V.flatMap(() => [-dx, 0, -dz]), 3));
		g.setIndex([0, 2, 1, 0, 3, 2]);
		// Reihenfolge der Ecken: links oben, rechts oben, rechts unten, links unten (von vorn gesehen); UV (0,0) = links unten im Bild
		g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
		const m = new THREE.Mesh(g, mat); m.receiveShadow = false; m.castShadow = false; t.gruppe.add(m);
		// Rückseite und Pfosten
		const rueck = new Bau(), grau = C(0xb2b6ba);
		rueck.kasten(cx, cz, dx, dz, 0.025, hw + 0.04, y0 - 0.04, y1 + 0.04, grau);
		for (const o of [-1.2, 1.2]) {
			const px = cx + rx * o, pz = cz + rz * o, boden = Math.min(this.welt.hoehe(px, pz) - 0.3, b.y[k] - 0.6);
			rueck.kasten(px, pz, dx, dz, 0.06, 0.06, boden, y1, FARBE.pfosten);
			this.trageSperre({ ax: px, az: pz, bx: px, bz: pz, y: b.y[k], r: 0.1, top: 3.0, u: t }, this.sperrZ); (t.schildSperren ||= []).push(px);
		}
		t.gruppe.add(rueck.mesh(this.M.teil, true, false));
	}
}
const SEG = { um: false };
