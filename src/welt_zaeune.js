// Zäune, Stützmauern, Stadtmauer, Leitplanken, Hecken (Kollision): Daten aus daten/zaeune/zaeune.json (werkzeug/zaeune_erzeuge.py).
// Je Kachel (250 m) werden nur wenige zusammengeführte Gitter gebaut (Zaunfelder mit Durchsicht-Textur, Pfosten/Leitplanken in
// Vertexfarben, Stein), und nur in Sichtweite; die Kollision (blockiert) gilt für alle gebauten Kacheln.
// Art-Kürzel: h Holzzaun · m Metall/Maschendraht · d Weidedraht · g Geländer · r Stützmauer · s Stadtmauer · l Leitplanke · e Hecke (nur Kollision)
// Hindernis-Rückgabe von blockiert(): { zaun: true, top (Oberkante, absolut), art, seg } – top nutzt main.js zum Überspringen/Klettern.
// Seit 08.12.2026 (Wunsch): Hecken (e) sind KEIN Hindernis mehr (strauchBei() meldet sie nur, Fahrzeuge verlieren dort etwas Tempo und es raschelt);
// Holz-, Maschendraht- und Weidezäune (h, m, d) kippt ein Fahrzeug ab ca. 9 km/h um (faelleZaun(): nur die getroffenen Felder, mit kurzer
// Kipp-Animation; seit 12.12.2026 auch bei den Mitspielern über welt_amt.faelleBei; beim Neuladen der Kachel steht der Zaun wieder).
// Mauern, Geländer und Leitplanken bleiben fest.
const UMFAHRBAR = new Set(['h', 'm', 'd']);
import * as THREE from 'three';
import { treffZaunfrei } from './wernigerode_treff.js';

const K = 250, ZELLE = 10;
const nr = (i, j) => (i + 512) * 1024 + (j + 512);
const FELD = 2.5;                                   // Länge eines Zaunfelds
const DICKE = { h: 0.05, m: 0.04, d: 0.03, g: 0.05, r: 0.2, s: 0.35, l: 0.15, e: 0.4 };   // halbe Dicke für die Kollision
const FARBE = { pfosten: new THREE.Color(0x6b5a45), metall: new THREE.Color(0x777b7f), leit: new THREE.Color(0xb8bcc0), leitPfosten: new THREE.Color(0x8a8d90) };

// Steinton je Mauer(-stück): fast weiß bis warm beige (Vertexfarbe × Textur), stabil je Lage
const STEIN_TON = [0xffffff, 0xf7f1e2, 0xefe7d3, 0xfaf5e8, 0xe9e0ca];
function steinTon(x, z, art) { const i = Math.abs(Math.floor(x / 14) * 31 + Math.floor(z / 14) * 17) % STEIN_TON.length; return new THREE.Color(STEIN_TON[art === 's' ? 4 : i]); }
function leinwand(b, h, zeichne) { const c = document.createElement('canvas'); c.width = b; c.height = h; zeichne(c.getContext('2d'), b, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
function texturen() {
	return {
		h: leinwand(128, 64, (g, b, h) => { // Lattenzaun: senkrechte Latten mit Spitze, zwei Querriegel
			g.fillStyle = '#6a5037'; g.fillRect(0, h * 0.2, b, 5); g.fillRect(0, h * 0.72, b, 5);
			for (let x = 4; x < b; x += 16) { g.fillStyle = (x / 16) % 2 ? '#c9b48a' : '#d6c39a'; g.beginPath(); g.moveTo(x, h); g.lineTo(x, 6); g.lineTo(x + 6, 0); g.lineTo(x + 12, 6); g.lineTo(x + 12, h); g.fill(); }
		}),
		m: leinwand(64, 64, (g, b, h) => { // Maschendraht: Rauten, oben und unten eine Stange
			g.strokeStyle = '#8c9094'; g.lineWidth = 1.5;
			for (let k = -b; k < b * 2; k += 8) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.moveTo(k + h, 0); g.lineTo(k, h); g.stroke(); }
			g.fillStyle = '#6f7378'; g.fillRect(0, 0, b, 4); g.fillRect(0, h - 3, b, 3);
		}),
		g: leinwand(64, 64, (g, b, h) => { // Geländer: Stäbe und Handlauf
			g.fillStyle = '#5d6166'; g.fillRect(0, 2, b, 6); g.fillRect(0, h - 5, b, 5);
			for (let x = 4; x < b; x += 10) g.fillRect(x, 0, 3, h);
		}),
		d: leinwand(64, 32, (g, b, h) => { g.fillStyle = '#c8c8c8'; g.fillRect(0, 4, b, 2); g.fillRect(0, 15, b, 2); g.fillRect(0, 26, b, 2); }),
		stein: leinwand(256, 256, (g, b, h) => { // Kalk-/Bruchstein (Harz/Huy: hell, weiß-beige, unregelmäßige Lagen; Wunsch 15.12.2026: „nicht backsteinfarben, die ist so weiß, beige“)
			let sd = 1234567; const zu = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
			g.fillStyle = '#a89f8a'; g.fillRect(0, 0, b, h);                                   // Fugenmörtel (dunkler als der Stein)
			const hell = ['#ebe5d4', '#e2d9c3', '#d9ceb4', '#e8e0cc', '#d3c8ae', '#efe9da', '#dcd2bb', '#cfc4aa'];
			const reihen = []; let sumH = 0;
			while (sumH < h) { const rh = 30 + Math.floor(zu() * 26); reihen.push(Math.min(rh, h - sumH)); sumH += rh; }
			if (reihen.length > 1 && reihen[reihen.length - 1] < 18) { reihen[reihen.length - 2] += reihen.pop(); }
			let y = 0;
			for (const rh of reihen) {
				let x = -zu() * 60;
				while (x < b) {
					const sw = 44 + Math.floor(zu() * 70), f = hell[Math.floor(zu() * hell.length)], gap = 3 + zu() * 2;
					const x0 = x + gap / 2, y0 = y + gap / 2, w = sw - gap, hh = rh - gap, r = 3 + zu() * 5;
					for (const dx of [0, -b, b]) {                                               // über den Rand wiederholen (nahtlos)
						if (x0 + dx > b || x0 + dx + w < 0) continue;
						g.fillStyle = f; g.beginPath(); g.roundRect(x0 + dx, y0, w, hh, r); g.fill();
						const gr = g.createLinearGradient(0, y0, 0, y0 + hh); gr.addColorStop(0, 'rgba(255,255,255,0.28)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(60,45,20,0.20)');
						g.fillStyle = gr; g.beginPath(); g.roundRect(x0 + dx, y0, w, hh, r); g.fill();
						if (zu() < 0.35) { g.fillStyle = 'rgba(150,130,90,0.14)'; g.beginPath(); g.ellipse(x0 + dx + w * zu(), y0 + hh * zu(), w * 0.25, hh * 0.3, 0, 0, 7); g.fill(); }   // Flecken (Flechten, Verwitterung)
						for (let k = 0; k < 6; k++) { g.fillStyle = zu() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(90,75,50,0.10)'; g.fillRect(x0 + dx + zu() * w, y0 + zu() * hh, 1 + zu() * 2, 1 + zu() * 2); }
					}
					x += sw;
				}
				y += rh;
			}
		}),
	};
}

// Lange Linien (Leitplanken, Weidezäune: bis 600 m) je Kachel aufteilen. Vorher hing die ganze Linie an der Kachel ihres ersten Punkts
// und fehlte, sobald man weiter hinten stand (29.12.2026). Kurze Linien innerhalb einer Kachel bleiben, wie sie sind.
function jeKachel(l) {
	const p = l[2], q = [p[0], p[1]], aus = [];
	for (let k = 2; k < p.length; k += 2) { // sehr lange Stücke zwischenteilen (höchstens 60 m)
		const x = p[k - 2], z = p[k - 1], dx = p[k] - x, dz = p[k + 1] - z, m = Math.ceil(Math.hypot(dx, dz) / 60) || 1;
		for (let i = 1; i < m; i++) q.push(x + dx * i / m, z + dz * i / m);
		q.push(p[k], p[k + 1]);
	}
	const von = nr(Math.floor(q[0] / K), Math.floor(q[1] / K)); let n0 = -1, st = null;
	for (let k = 2; k < q.length; k += 2) {
		const n = nr(Math.floor((q[k] + q[k - 2]) / 2 / K), Math.floor((q[k + 1] + q[k - 1]) / 2 / K));
		if (n !== n0) { if (st) aus.push([n0, st]); st = [q[k - 2], q[k - 1]]; n0 = n; }
		st.push(q[k], q[k + 1]);
	}
	if (st) aus.push([n0, st]);
	return aus.length < 2 ? [[n0 < 0 ? von : n0, l]] : aus.map(([n, s]) => [n, [l[0], l[1], s, ...l.slice(3)]]);
}

export class Zaeune {
	constructor(welt, scene) {
		this.welt = welt; this.scene = scene;
		this.gruppe = new THREE.Group(); this.gruppe.name = 'zaeune'; scene.add(this.gruppe);
		this.linien = new Map();      // Kachel-Nummer → [[art, hoehe, [x, z, …]], …]
		this.gebaut = new Map();      // Kachel-Nummer → { meshes: [], nummern: Set(Zellen) }
		this.zellen = new Map();      // "cx,cz" → [Segment]; Segment = { ax, az, bx, bz, top, art, r, kachel }
		this.tex = null; this.mat = null; this.letzte = 0; this.stat = { dreiecke: 0, kacheln: 0, segmente: 0 };
		// zaeune.json (OSM, Fahrtbilder, Leitplanken) und zaeune_orte.json (08.12.2026: geschätzte Zäune/Mauern/Hecken der Orte, 4. Wert 1; werkzeug/orte_beleben.py)
		const holen = (pfad, pflicht) => fetch(pfad).then(a => a.ok ? a.json() : Promise.reject(a.status)).catch(e => { if (pflicht) throw e; return { z: [] }; });
		this.bereit = Promise.all([holen('daten/zaeune/zaeune.json', true), holen('daten/zaeune/zaeune_orte.json', false)]).then(ds => {
			for (const d of ds) for (const l of d.z) for (const [n, teil] of jeKachel(l)) (this.linien.get(n) || this.linien.set(n, []).get(n)).push(teil);
			return true;
		}).catch(e => { console.warn('Zäune fehlen', e); return false; });
	}

	materialien() {
		if (this.mat) return;
		const t = this.tex = texturen();
		const feld = map => new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide });
		this.mat = { h: feld(t.h), m: feld(t.m), g: feld(t.g), d: feld(t.d), stein: new THREE.MeshLambertMaterial({ map: t.stein, vertexColors: true }), fest: new THREE.MeshLambertMaterial({ vertexColors: true }) };
	}

	// Ruft main.js jedes Bild mit dem Ort der Kamera/Figur auf
	pflege(x, z, jetzt = performance.now()) {
		this.animiere(jetzt);
		if (jetzt - this.letzte < 400) return; this.letzte = jetzt;
		const w = this.welt, niedrig = w.Q && w.Q.fein < 0, sicht = w.Q?.zaun || (niedrig ? 110 : 170), halten = sicht + 120, reich = Math.ceil(sicht / K) + 1, mehr = sicht > 300 ? 2 : 1; // Umkreis je Stufe (FEINHEIT.zaun; vorher 110/170 m)
		const ci = Math.floor(x / K), cj = Math.floor(z / K);
		for (const [n, g] of [...this.gebaut]) {
			const i = Math.floor(n / 1024) - 512, j = (n % 1024) - 512;
			const t = w.kacheln.get(n);
			if (!t || t.zustand !== 'da' || Math.hypot((i + 0.5) * K - x, (j + 0.5) * K - z) > halten + K * 0.7) this.verwirf(n);
			else for (const m of g.meshes) m.visible = this.naehe(i, j, x, z) < sicht;
		}
		let baut = 0;
		for (let i = ci - reich; i <= ci + reich && baut < mehr; i++) for (let j = cj - reich; j <= cj + reich && baut < mehr; j++) {
			const n = nr(i, j), L = this.linien.get(n);
			if (!L || this.gebaut.has(n)) continue;
			const t = w.kacheln.get(n); if (!t || t.zustand !== 'da' || t.unfertig) continue;
			if (this.naehe(i, j, x, z) > sicht) continue;
			// auch die Nachbarkacheln müssen stehen, sonst fehlt am Rand die Bodenhöhe (Zaun schwebt)
			let ok = true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = w.kacheln.get(nr(i + a, j + b)); if (w.gibtEs?.(i + a, j + b) && (!u || u.zustand !== 'da' || u.unfertig)) ok = false; }
			if (!ok) continue;
			this.baue(n, this.ohneBau(L), i, j, niedrig); baut++;
		}
	}
	// Geschätzte Zäune, die über einen nachgebauten Platz laufen (Sonderbau mit „zaunfrei“, z. B. EDEKA-Parkplatz), fallen dort weg (28.12.2026)
	ohneBau(L) {
		const frei = (this.welt.sonder?.daten?.bauten || []).flatMap(b => b.zaunfrei || []).concat(treffZaunfrei(), [[5905, 14985, 6095, 14985, 6095, 15135, 5905, 15135]]); // dazu Schlossberg Wernigerode: dort stehen die echten Mauern
		const drin = (x, z) => frei.some(p => { let d = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) d = !d; return d; }), neu = [];
		for (const l of L) {
			const p = l[2]; let st = [];
			const ab = () => { if (st.length > 3) neu.push([l[0], l[1], st, ...l.slice(3)]); st = []; };
			for (let i = 0; i < p.length - 2; i += 2) if (drin((p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2)) ab(); else { if (!st.length) st.push(p[i], p[i + 1]); st.push(p[i + 2], p[i + 3]); }
			ab();
		}
		return neu;
	}
	naehe(i, j, x, z) { const dx = Math.max(i * K - x, 0, x - (i + 1) * K), dz = Math.max(j * K - z, 0, z - (j + 1) * K); return Math.hypot(dx, dz); }

	verwirf(n) {
		const g = this.gebaut.get(n); if (!g) return;
		for (const m of g.meshes) { this.gruppe.remove(m); m.geometry.dispose(); this.stat.dreiecke -= m.userData.dreiecke; }
		for (const k of g.nummern) { const rest = this.zellen.get(k)?.filter(s => s.kachel !== n); if (rest?.length) this.zellen.set(k, rest); else this.zellen.delete(k); }
		this.stat.kacheln--; this.stat.segmente -= g.seg; this.gebaut.delete(n);
	}

	baue(n, linien, ti, tj, niedrig) {
		this.materialien();
		const w = this.welt, B = {};   // B[materialname] = { p: [], n: [], u: [], c: [], i: [] }
		const puffer = name => B[name] ||= { p: [], n: [], u: [], c: [], i: [] };
		const quad = (b, a1, a2, a3, a4, nx, ny, nz, u0, u1, v0, v1, farbe) => {
			const o = b.p.length / 3; for (const q of [a1, a2, a3, a4]) { b.p.push(q[0], q[1], q[2]); b.n.push(nx, ny, nz); b.c.push(farbe?.r ?? 1, farbe?.g ?? 1, farbe?.b ?? 1); }
			b.u.push(u0, v0, u1, v0, u1, v1, u0, v1); b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
		};
		const nummern = new Set(); let seg = 0;
		// Z-Fighting (Auftrag 11): Pfosten an derselben Stelle (Zaunlinien, die sich berühren oder doppelt gezeichnet sind: OSM + Fahrtbilder + Flurstück) nur einmal bauen,
		// sonst liegen ihre Seitenflächen in denselben Ebenen übereinander. Raster 10 cm je Puffer.
		const posten = new Set();
		const pfosten = (b, x, z, y, h, hb, farbe) => { const k = (b === B.fest ? 'f' : 'l') + Math.round(x * 10) + ',' + Math.round(z * 10); if (posten.has(k)) return; posten.add(k); postenKasten(b, x, z, y, h, hb, farbe); };
		const eintragen = s => {
			seg++; const r = DICKE[s.art] + 1.3;
			for (let cx = Math.floor((Math.min(s.ax, s.bx) - r) / ZELLE); cx <= Math.floor((Math.max(s.ax, s.bx) + r) / ZELLE); cx++)
				for (let cz = Math.floor((Math.min(s.az, s.bz) - r) / ZELLE); cz <= Math.floor((Math.max(s.az, s.bz) + r) / ZELLE); cz++) {
					const k = cx + ',' + cz; (this.zellen.get(k) || this.zellen.set(k, []).get(k)).push(s); nummern.add(k);
				}
		};
		const bd = (x, z) => w.boden(x, z).y;
		// Z-Fighting (Auftrag 11): Zaunfelder (Durchsichtsplatten ohne Dicke) auf der Grundstücksgrenze liegen oft genau auf einer Hauswand (Haus steht an der Grenze): beide in derselben Ebene.
		// Dort wird die Platte nicht gezeichnet (die Wand ist der Zaun); die Kollision bleibt (eintragen). ?z11=aus schaltet das ab.
		const Z11 = !/[?&]z11=aus/.test(location.search);
		const anWand = (ax, az, bx, bz) => {
			const mx = (ax + bx) / 2, mz = (az + bz) / 2, l = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / l, uz = (bz - az) / l;
			for (let cx = Math.floor((mx - 12) / 20); cx <= Math.floor((mx + 12) / 20); cx++) for (let cz = Math.floor((mz - 12) / 20); cz <= Math.floor((mz + 12) / 20); cz++) {
				const lst = w.zellen.get(cx + ',' + cz); if (!lst) continue;
				for (const e of lst) for (const ring of e.f) for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
					const kx = ring[i] - ring[j], kz = ring[i + 1] - ring[j + 1], kl = Math.hypot(kx, kz); if (kl < 0.3) continue;
					const vx = kx / kl, vz = kz / kl; if (Math.abs(vx * uz - vz * ux) > 0.03) continue; // parallel?
					const d = (a, b) => (a - ring[j]) * -vz + (b - ring[j + 1]) * vx; // Abstand zur Wandlinie
					if (Math.abs(d(mx, mz)) > 0.07 || Math.abs(d(ax, az)) > 0.09 || Math.abs(d(bx, bz)) > 0.09) continue;
					const sa = (ax - ring[j]) * vx + (az - ring[j + 1]) * vz, sb = (bx - ring[j]) * vx + (bz - ring[j + 1]) * vz;
					if (Math.min(sa, sb) > -0.15 && Math.max(sa, sb) < kl + 0.15) return true; // Feld liegt ganz im Bereich der Wand
				}
			}
			return false;
		};
		for (const [art, hoch, p] of linien) {
			for (let a = 0; a < p.length - 2; a += 2) {
				const x0 = p[a], z0 = p[a + 1], l = Math.hypot(p[a + 2] - x0, p[a + 3] - z0); if (l < 0.05) continue;
				const ux = (p[a + 2] - x0) / l, uz = (p[a + 3] - z0) / l, teile = Math.max(1, Math.round(l / FELD));
				// Stein (Mauern) und Hecken folgen dem Gelände in 2-m-Stücken, Zaunfelder in 2,5-m-Feldern
				let y1 = bd(x0, z0);
				for (let k = 0; k < teile; k++) {
					const ax = x0 + ux * l * k / teile, az = z0 + uz * l * k / teile, bx = x0 + ux * l * (k + 1) / teile, bz = z0 + uz * l * (k + 1) / teile;
					const ya = y1, yb = bd(bx, bz); y1 = yb;
					const top = Math.max(ya, yb) + hoch, stueck = l / teile;
					if (UMFAHRBAR.has(art) && Math.abs(yb - ya) > Math.max(1.2, stueck * 0.9)) continue; // kein Zaunfeld an einer Felswand oder Stützmauer hoch (Schlossberg, 01.01.2027)
					const sg = { ax, az, bx, bz, top, art, r: DICKE[art], kachel: n, ya, yb, hoch, stueck, um: false };
					eintragen(sg);
					if (art === 'e') continue;
					if (UMFAHRBAR.has(art)) { sg.v0 = { fest: (B.fest?.p.length || 0) / 3, [art]: (B[art]?.p.length || 0) / 3 }; sg.v1 = null; sg.puffer = B; }
					if (art === 'r' || art === 's') { // Mauerkörper: zwei Seiten, Krone, Stirn (Boden unten wird weggelassen)
						const b = puffer('stein'), d = DICKE[art], qx = -uz * d, qz = ux * d, ub = Math.min(ya, yb) - 0.35, ta = ya + hoch, tb = yb + hoch, f = steinTon(ax, az, art), u1 = stueck / 1.5;
						quad(b, [ax + qx, ub, az + qz], [bx + qx, ub, bz + qz], [bx + qx, tb, bz + qz], [ax + qx, ta, az + qz], qx / d, 0, qz / d, 0, u1, 0, (hoch + 0.35) / 0.95, f);
						quad(b, [bx - qx, ub, bz - qz], [ax - qx, ub, az - qz], [ax - qx, ta, az - qz], [bx - qx, tb, bz - qz], -qx / d, 0, -qz / d, 0, u1, 0, (hoch + 0.35) / 0.95, f);
						quad(b, [ax + qx, ta, az + qz], [bx + qx, tb, bz + qz], [bx - qx, tb, bz - qz], [ax - qx, ta, az - qz], 0, 1, 0, 0, u1, 0, 0.3, f);
						if (k === 0 && a === 0 || k === teile - 1 && a >= p.length - 4) { const s2 = k === 0 && a === 0 ? -1 : 1, ex = s2 > 0 ? bx : ax, ez = s2 > 0 ? bz : az, ey = s2 > 0 ? yb : ya; quad(b, [ex + qx * s2, ub, ez + qz * s2], [ex - qx * s2, ub, ez - qz * s2], [ex - qx * s2, ey + hoch, ez - qz * s2], [ex + qx * s2, ey + hoch, ez + qz * s2], ux * s2, 0, uz * s2, 0, 1, 0, 1, f); }
						continue;
					}
					if (art === 'l') { // Leitplanke: Band 0,3 m hoch in 0,5–0,8 m Höhe + Pfosten alle 4 m (jedes zweite Feld)
						const b = puffer('fest'), nx = -uz, nz = ux, ea = (y) => [ax, ya + y, az], eb = (y) => [bx, yb + y, bz];
						for (const s of [1, -1]) { const o = 0.06 * s; const A = [ax + nx * o, 0, az + nz * o], Bq = [bx + nx * o, 0, bz + nz * o]; quad(b, [A[0], ya + 0.5, A[2]], [Bq[0], yb + 0.5, Bq[2]], [Bq[0], yb + 0.8, Bq[2]], [A[0], ya + 0.8, A[2]], nx * s, 0, nz * s, 0, 1, 0, 1, FARBE.leit); }
						if (k % 2 === 0) pfosten(b, ax, az, ya, 0.75, 0.05, FARBE.leitPfosten);
						continue;
					}
					// Zaunfeld: Durchsichtsplatte + Pfosten
					const b = puffer(art), nx = -uz, nz = ux, u1 = stueck / FELD;
					const unten = art === 'g' ? 0 : -0.05;
					const fa = Math.round(ax * 10) + ',' + Math.round(az * 10), fb = Math.round(bx * 10) + ',' + Math.round(bz * 10), fk = art + (fa < fb ? fa + '|' + fb : fb + '|' + fa);
					if (!posten.has(fk)) { posten.add(fk); if (!(Z11 && anWand(ax, az, bx, bz))) quad(b, [ax, ya + unten, az], [bx, yb + unten, bz], [bx, yb + hoch, bz], [ax, ya + hoch, az], nx, 0, nz, 0, u1, 0, 1); } // doppelt gezeichnete Zaunfelder (gleiche Enden) nur einmal
					pfosten(puffer('fest'), ax, az, ya, hoch + 0.05, art === 'h' ? 0.06 : 0.04, art === 'h' ? FARBE.pfosten : FARBE.metall);
					if (k === teile - 1 && a >= p.length - 4) pfosten(puffer('fest'), bx, bz, yb, hoch + 0.05, art === 'h' ? 0.06 : 0.04, art === 'h' ? FARBE.pfosten : FARBE.metall);
					if (sg.v0) { sg.teile = [['fest', sg.v0.fest, B.fest.p.length / 3], [art, sg.v0[art], B[art].p.length / 3]]; delete sg.v0; delete sg.v1; delete sg.puffer; }
				}
			}
		}
		const meshes = []; let dreiecke = 0;
		for (const [name, b] of Object.entries(B)) {
			if (!b.i.length) continue;
			const geo = new THREE.BufferGeometry();
			geo.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
			geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
			geo.setIndex(b.i); geo.computeBoundingSphere();
			const m = new THREE.Mesh(geo, this.mat[name]); m.castShadow = !niedrig && name !== 'fest'; m.receiveShadow = !niedrig; m.matrixAutoUpdate = false; m.updateMatrix();
			m.userData.dreiecke = b.i.length / 3; dreiecke += b.i.length / 3; m.name = 'zaun_' + name;
			this.gruppe.add(m); meshes.push(m);
		}
		this.stat.dreiecke += dreiecke; this.stat.kacheln++; this.stat.segmente += seg;
		this.gebaut.set(n, { meshes, nummern, seg });
	}

	// Steht an (x, z) ein Zaun/eine Mauer/Leitplanke/Hecke im Umkreis r? → Hindernis { zaun, top, art } oder null
	blockiert(x, z, r = 0.35, y = null) { // y (optional): Höhe dessen, der fragt – Leitplanken und Zäune unter der eigenen Brücke bzw. auf der Brücke darüber zählen nicht
		const liste = this.zellen.get(Math.floor(x / ZELLE) + ',' + Math.floor(z / ZELLE)); if (!liste) return null;
		let best = null, bd = 1e9;
		for (const s of liste) {
			const dx = s.bx - s.ax, dz = s.bz - s.az, f = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
			if (y !== null && y !== undefined && s.top !== undefined && (s.top < y - 1.5 || (s.top > y + 3.5 && s.art !== 'r' && s.art !== 's'))) continue;
			if (s.art === 'e' || s.um) continue; // Hecken: durchfahrbar; umgekippte Zäune: weg
			const d = Math.hypot(x - s.ax - dx * f, z - s.az - dz * f) - s.r;
			if (d < r && d < bd) { bd = d; best = s; }
		}
		return best ? { zaun: true, top: best.top, art: best.art, oben: best.top, seg: best, umfahrbar: UMFAHRBAR.has(best.art) } : null;
	}
	// Steht an (x, z) eine Hecke (OSM oder geschätzt) im Umkreis r? → true. Nur zum Bremsen/Rascheln, kein Hindernis.
	strauchBei(x, z, r = 0.9) {
		const liste = this.zellen.get(Math.floor(x / ZELLE) + ',' + Math.floor(z / ZELLE)); if (!liste) return false;
		for (const s of liste) {
			if (s.art !== 'e') continue;
			const dx = s.bx - s.ax, dz = s.bz - s.az, f = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
			if (Math.hypot(x - s.ax - dx * f, z - s.az - dz * f) - s.r < r) return true;
		}
		return false;
	}
	// Zaun umfahren: das getroffene Feld und die Felder gleicher Art bis 2,6 m um die Trefferstelle (x, z) kippen weg (vom Fahrzeug weg: dir = Fahrtrichtung sin, cos).
	// Gilt nur lokal. Das Feld verschwindet aus dem Kachel-Gitter (Eckpunkte auf einen Punkt), ein Kippstück fällt 0,5 s und liegt dann noch 25 s.
	faelleZaun(b, x, z, sin, cos) {
		const ziel = b?.seg; if (!ziel || ziel.um || !UMFAHRBAR.has(ziel.art)) return 0;
		const g = this.gebaut.get(ziel.kachel); if (!g) return 0;
		let zahl = 0;
		const liste = this.zellen.get(Math.floor(x / ZELLE) + ',' + Math.floor(z / ZELLE)) || [];
		for (const s of [ziel, ...liste]) {
			if (s.um || s.art !== ziel.art || !s.teile) continue;
			if (s !== ziel) { const mx = (s.ax + s.bx) / 2, mz = (s.az + s.bz) / 2; if (Math.hypot(mx - x, mz - z) > 2.6) continue; }
			s.um = true; zahl++;
			const gg = this.gebaut.get(s.kachel); if (!gg) continue;
			for (const [name, v0, v1] of s.teile) {
				const m = gg.meshes.find(q => q.name === 'zaun_' + name); if (!m) continue;
				const p = m.geometry.attributes.position; for (let i = v0; i < v1; i++) p.setXYZ(i, 0, -50, 0); p.needsUpdate = true;
			}
			this.kippe(s, sin, cos);
		}
		return zahl;
	}
	kippe(s, sin, cos) {
		this.materialien();
		const l = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1, ux = (s.bx - s.ax) / l, uz = (s.bz - s.az) / l, nx = -uz, nz = ux;
		const geo = new THREE.BufferGeometry(), h = s.hoch, u1 = s.stueck / FELD;
		geo.setAttribute('position', new THREE.Float32BufferAttribute([-l / 2, 0, 0, l / 2, 0, 0, l / 2, h, 0, -l / 2, h, 0], 3));
		geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u1, 0, u1, 1, 0, 1], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals();
		const m = new THREE.Mesh(geo, this.mat[s.art]); m.castShadow = false;
		m.position.set((s.ax + s.bx) / 2, Math.min(s.ya, s.yb) - 0.02, (s.az + s.bz) / 2); m.rotation.order = 'YXZ'; m.rotation.y = -Math.atan2(uz, ux);
		m.userData = { t0: performance.now(), vorz: (sin * nx + cos * nz) >= 0 ? 1 : -1, ende: 0 };
		this.gruppe.add(m); (this.kippend ||= []).push(m);
	}
	// jedes Bild (main.js ruft pflege(); hier nur die Kipp-Animation)
	animiere(jetzt = performance.now()) {
		if (!this.kippend?.length) return;
		for (let i = this.kippend.length - 1; i >= 0; i--) {
			const m = this.kippend[i], t = (jetzt - m.userData.t0) / 1000, f = Math.min(1, t / 0.5);
			m.rotation.x = m.userData.vorz * (Math.PI / 2 - 0.08) * (1 - Math.pow(1 - f, 2) * Math.cos(f * 3));   // kippt mit kleinem Nachwippen
			if (t > 25) { this.gruppe.remove(m); m.geometry.dispose(); this.kippend.splice(i, 1); }
		}
	}
}

// Pfosten als Kasten ohne Boden und Deckel-Unterseite (5 Flächen)
function postenKasten(b, x, z, y, h, hb, farbe) {
	const q = (a1, a2, a3, a4, nx, ny, nz) => { const o = b.p.length / 3; for (const v of [a1, a2, a3, a4]) { b.p.push(v[0], v[1], v[2]); b.n.push(nx, ny, nz); b.c.push(farbe.r, farbe.g, farbe.b); b.u.push(0, 0); } b.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
	const y0 = y - 0.1, y1 = y + h, x0 = x - hb, x1 = x + hb, z0 = z - hb, z1 = z + hb;
	q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1);
	q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0);
	q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0);
}
