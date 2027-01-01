// Brockenbahn: Strecke (31.12.2026). Schmalspurgleis 1000 mm in Stücken von 250 m (je Stück zwei Zeichenaufrufe: Schotter mit Bild, alles Farbige = Schwellen, Schienen, Böschung, Übergänge),
// gebaut erst, wenn man näher kommt. Höhenlinie aus daten/brockenbahn.json (DGM1-Ausgleichsrechnung, Neigung ≤ 33 ‰); Dämme und Einschnitte werden mit dem Gelände der Welt
// (welt.hoehe) verschnitten: Böschung 1 : 1,5 mit Grasnarbe, im Einschnitt Fels/Schotterwand. Bahnübergänge (Bohlen, Andreaskreuz, Pfeiftafel), Kilometertafeln, Tafeln, Waldtor am Kartenrand.
// Maße: Spurweite 1000 mm, Schwellen 1,8 × 0,2 × 0,13 m alle 0,66 m, Schiene 0,12 m hoch (Schienenoberkante 0,13 m über Schotter), Schotterkrone 3,1 m breit.
import * as THREE from 'three';
import { Sam } from './brocken_geo.js';
import { BB, pose } from './brockenbahn_daten.js';

export const CHUNK = 500;        // m je Streckenstück
const DS = 1.5;                  // Teilung im Stück (Gleisbogen R ≥ 53 m: Sehnenfehler < 5 mm)
const SCHW = 0.66;               // Schwellenabstand
const SPUR = 0.5;                // halbe Spurweite (Schienenmitte 0,535 m: Kopf 0,07 breit)
const rnd = (a, b, k) => { const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };

// Schotter nach Fotos (Commons 20190513Brockenfahrt, Schierke): helles Grau, eckige Steine 3–6 cm, wenig Dunkelkorn dazwischen
function schotterBild() {
	const k = document.createElement('canvas'); k.width = k.height = 256; const x = k.getContext('2d'); x.fillStyle = '#7d7c78'; x.fillRect(0, 0, 256, 256);
	let a = 12345; const r = () => { a = (a * 1664525 + 1013904223) | 0; return ((a >>> 8) & 0xffff) / 65536; };
	for (let i = 0; i < 2600; i++) { const c = 96 + r() * 100 | 0, px = r() * 256, py = r() * 256, rr = 1.4 + r() * 3.2; x.fillStyle = `rgb(${c},${c - 2},${c - 6})`; x.beginPath(); x.ellipse(px, py, rr, rr * (0.55 + r() * 0.3), r() * 3, 0, 7); x.fill(); if (px < 6) { x.beginPath(); x.ellipse(px + 256, py, rr, rr * 0.7, 0, 0, 7); x.fill(); } }
	for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(40,40,38,${0.2 + r() * 0.3})`; x.beginPath(); x.ellipse(r() * 256, r() * 256, 1 + r() * 2, 1 + r(), r() * 3, 0, 7); x.fill(); }
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
export class Strecke {
	// S = Stoffe (brockenStoffe), hy = Gelände der Welt, bis = Bogenlänge, bis zu der gebaut wird (dahinter baut brocken_bahn.js den Bahnhof)
	constructor(S, hy, bis, opt = {}) {
		// Bahnkörper bleibt schneefrei (Gleis wird geräumt): eigene Stoffe ohne Schneeauflage; Böschung nimmt Schnee an
		if (!S.bbFest) { S.bbFest = S.farbe2.clone(); S.bbFest.userData.keinSchnee = true; S.bbSchotter = new THREE.MeshStandardMaterial({ map: schotterBild(), vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide }); S.bbSchotter.userData.keinSchnee = true; S.bbSchotter.userData.mass = [2.4, 2.4]; }
		this.S = S; this.hy = hy; this.bis = bis; this.klein = !!opt.klein; this.stuecke = []; this.G = new THREE.Group(); this.G.name = 'brockenbahn-strecke';
		const n = Math.ceil(bis / CHUNK); this.n = n; this.reichweite = opt.reichweite || 900;
		for (let k = 0; k < n; k++) this.stuecke.push({ k, s0: k * CHUNK, s1: Math.min(bis, (k + 1) * CHUNK), gruppe: null, mx: 0, mz: 0 });
		for (const c of this.stuecke) { const p = pose((c.s0 + c.s1) / 2); c.mx = p.x; c.mz = p.z; c.halb = (c.s1 - c.s0) / 2 + 40; }
		this.schilder = null; this.bauMs = 0; this.dreiecke = 0;
	}
	// jedes Bild: Stücke in Reichweite bauen/zeigen
	update(kam, weite = this.reichweite) {
		for (const c of this.stuecke) {
			const d = Math.hypot(kam.x - c.mx, kam.z - c.mz) - c.halb, soll = d < weite;
			if (soll && !c.gruppe) this.baue(c);
			if (c.gruppe) c.gruppe.visible = soll;
		}
	}
	baue(c) {
		const t0 = performance.now(), S = this.S, hy = this.hy, sam = new Sam(S);
		const pts = [], s0 = Math.max(0, c.s0 - 2), s1 = Math.min(this.bis, c.s1 + 2);
		const DSx = this.klein ? 3 : DS, sw = this.klein ? 0.95 : SCHW;   // minimal/niedrig: gröber geteilt, Schwellen weiter auseinander (es fehlt nichts)
		for (let s = s0; s <= s1 + 1e-6; s += DSx) pts.push(pose(s, {}));
		const P = pts.map(p => [p.x, p.y, p.z]);
		// Schotterbett: Krone 3,1 m, Böschung nach unten, Bild mit Weltmaß-uv
		sam.band('bbSchotter', P.map(p => [p[0], p[1] - 0.04, p[2]]), [[-1.95, -0.34], [-1.4, 0.0], [1.4, 0.0], [1.95, -0.34]], 0xffffff, false, 2);
		// Schienen: Fuß, Steg, Kopf (Eckfarben: Steg rostbraun, Kopf blank)
		for (const sg of [-1, 1]) {
			const q = P.map(p => [p[0], p[1] + 0.0, p[2]]), m = sg * 0.535;
			sam.band('bbFest', q, [[m - 0.05, 0.02], [m + 0.05, 0.02], [m + 0.05, 0.045], [m + 0.017, 0.06], [m + 0.017, 0.1], [m + 0.04, 0.12], [m + 0.04, 0.135], [m - 0.04, 0.135], [m - 0.04, 0.12], [m - 0.017, 0.1], [m - 0.017, 0.06], [m - 0.05, 0.045], [m - 0.05, 0.02]], 0x6b5f55, false, 1);
			sam.band('bbFest', q, [[m - 0.036, 0.1355], [m + 0.036, 0.1355]], 0xb9b6ae, false, 1);   // Fahrfläche blank
		}
		// Schwellen (Holz, dunkel), Laschen alle 12 m (Schienenstoß)
		let akku = 0, kk = 0;
		for (let i = 1; i < pts.length; i++) {
			const a = pts[i - 1], b = pts[i], l = Math.hypot(b.x - a.x, b.z - a.z); akku += l;
			while (akku >= sw) {
				akku -= sw; kk++; const f = 1 - akku / l, x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f, y = a.y + (b.y - a.y) * f;
				if (x === undefined) continue;
				const ry = Math.atan2(-(b.z - a.z), b.x - a.x), v = 0.30 + rnd(c.k, kk, 1) * 0.1;
				sam.box('bbFest', x, y + 0.01, z, 0.2, 0.13, 1.8, ry, ((v * 255 | 0) << 16) | (((v * 0.95) * 255 | 0) << 8) | ((v * 0.88) * 255 | 0), 0, Math.atan2(b.y - a.y, l) * 0.0);
			}
		}
		this.boeschung(sam, pts, c);
		this.uebergaenge(sam, c);
		const g = sam.gruppe('bb-' + c.k, true, true); this.dreiecke += this.zaehle(g);
		c.gruppe = g; this.G.add(g); this.bauMs += performance.now() - t0;
	}
	zaehle(g) { let n = 0; g.traverse(o => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return n; }
	// Damm und Einschnitt: vom Schotterrand (u = 2,15 m, 0,34 m unter Schienenfuß) bis dahin, wo die Böschung das Gelände trifft; Dämme 1 : 1,5 (Gras), Einschnitte 1 : 0,8 (Fels, Schotter)
	boeschung(sam, pts, c) {
		const hy = this.hy, n = pts.length, seiten = [-1, 1], ST = this.klein ? 1 : 2;   // jeder 2. Punkt (2 m)
		for (const sg of seiten) {
			const Pp = [], Cc = [], Uv = [], Ii = []; let lauf = 0, vorher = null, dn = 0;
			for (let i = 0; i < n; i += ST) {
				const p = pts[i], tx = p.tx, tz = p.tz, nx = -tz * sg, nz = tx * sg, ye = p.y - 0.38, u0 = 1.95;
				const ht = u => hy(p.x + nx * u, p.z + nz * u);
				const h0 = ht(u0), fuell = h0 < ye + 0.02; const col = [];
				// Schnittpunkt Böschung–Gelände suchen
				let uh = u0, yh = ye, ok = false;
				if (fuell) {
					for (let u = u0 + 0.3; u <= 16; u += 0.3) { const yb = ye - (u - u0) / 1.5, hg = ht(u); if (yb <= hg) { uh = u; yh = hg - 0.03; ok = true; break; } }
				} else {
					for (let u = u0 + 0.3; u <= 12; u += 0.3) { const yb = ye + (u - u0) / 0.8, hg = ht(u); if (yb >= hg) { uh = u; yh = hg + 0.02; ok = true; break; } }
				}
				if (!ok) { uh = u0 + 0.01; yh = ye; }
				const r = rnd(Math.floor(p.x / 3), Math.floor(p.z / 3), sg);
				const cF = fuell ? [0.14 + r * 0.05, 0.26 + r * 0.08, 0.09] : [0.26 + r * 0.06, 0.27 + r * 0.05, 0.24 + r * 0.04], cO = fuell ? [0.12, 0.24, 0.07] : [0.36, 0.36, 0.33];
				const m = 3, base = Pp.length / 3;
				for (let k = 0; k <= m; k++) { const f = k / m, u = u0 + (uh - u0) * f, y = ye + (yh - ye) * f; Pp.push(p.x + nx * u, y, p.z + nz * u); const t = f; Cc.push(cF[0] + (cO[0] - cF[0]) * t, cF[1] + (cO[1] - cF[1]) * t, cF[2] + (cO[2] - cF[2]) * t); Uv.push(lauf / 2, f); }
				if (vorher !== null) for (let k = 0; k < m; k++) { const a = vorher + k, b = a + 1, c2 = base + k + 1, d = base + k; Ii.push(a, d, c2, a, c2, b); }
				vorher = base; if (vorher !== null && i + ST < n) { const q = pts[Math.min(n - 1, i + ST)]; lauf += Math.hypot(q.x - p.x, q.z - p.z); }
				dn++;
			}
			if (Pp.length < 18) continue;
			const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); g.setIndex(Ii); g.computeVertexNormals();
			const ng = g.toNonIndexed(); g.dispose(); sam.liste('farbe2').push(ng); sam.z += ng.attributes.position.count;
		}
	}
	// Bahnübergänge: Bohlen zwischen und neben den Schienen (Weg 2,6 m breit, Straße 5 m), schräg zum Gleis wie der Weg
	uebergaenge(sam, c) {
		for (const u of BB.d.uebergaenge) {
			if (u.s < c.s0 || u.s >= c.s1) continue;
			const p = pose(u.s), breit = u.weg === 'unclassified' ? 5.0 : 2.6, ang = (u.winkel || 90) * Math.PI / 180, ry = Math.atan2(-p.tz, p.tx), lg = breit / Math.max(0.5, Math.abs(Math.sin(ang)));
			const asph = u.weg === 'unclassified';
			// Belag in den Gleisen und außen (Bohlen bzw. Asphalt), Oberkante knapp unter Schienenkopf
			sam.box('bbFest', p.x, p.y + 0.055, p.z, lg, 0.1, 3.0, ry, asph ? 0x3a3a3c : 0x6b563c);
			// Querfugen der Bohlen (dunkle Streifen)
			if (!asph) for (let k = -2; k <= 2; k++) sam.box('bbFest', p.x + p.tx * k * lg / 5.5, p.y + 0.106, p.z + p.tz * k * lg / 5.5, 0.025, 0.004, 2.9, ry, 0x2a2118);
		}
	}
}
