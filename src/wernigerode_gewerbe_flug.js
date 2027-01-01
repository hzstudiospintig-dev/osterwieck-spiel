// Wernigerode, Paket C (31.12.2026): Flugzeuge des Luftfahrtmuseums – Transall C-160 auf dem Hallendach (silber, 51+01), Antonov An-2 (dunkel, ungarische Zeichen),
// Fiat G.91 und MiG-23 auf Pfählen am Zaun. Formen nach Commons-Fotos des Museums (nur angesehen) und Typdaten (Längen, Spannweiten); Lack/Markierungen im Code gemalt.
// Aufbau: Rumpf aus Querschnitten (Superellipse, Farbe je Punkt), Flächen als verjüngte Keile, Luftschrauben aus Blättern, alles durch EINE Matrix (Lage, Gier, Nick, Roll) gesetzt.
// Lokal: +x = Nase, +y = oben, +z = rechts (Steuerbord). Gier ry: Nase zeigt auf Welt (cos ry, 0, −sin ry), ry = π/2 → Nase nach Norden (−z).
import * as THREE from 'three';
import { DEKO } from './wernigerode_gewerbe_stoffe.js';

const PI = Math.PI;
const _c = new THREE.Color();
class Fl {
	constructor(sam, x, y, z, gier, nick = 0, roll = 0, klein = false) {
		this.sam = sam; this.klein = klein; this.M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(roll, gier, nick, 'YZX')), new THREE.Vector3(1, 1, 1));
	}
	P(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.M).toArray(); }
	geo(mat, g, farbe) { return this.sam.geo(mat, g, this.M, farbe); }
	// Kasten, Mitte (cx,cy,cz), Maße (x = Länge, y = Höhe, z = Breite), lokale Drehung
	box(mat, cx, cy, cz, w, h, d, farbe, ry = 0, rz = 0, rx = 0) {
		const g = new THREE.BoxGeometry(w, h, d); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(cx, cy, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YZX')), new THREE.Vector3(1, 1, 1)));
		return this.geo(mat, g, farbe);
	}
	// Zylinder/Kegel, Achse lang x: r0 hinten, r1 vorn
	cyx(mat, x0, x1, cy, cz, r0, r1, farbe, seg = 14) {
		const g = new THREE.CylinderGeometry(r1, r0, Math.abs(x1 - x0), this.klein ? Math.min(seg, 8) : seg, 1, false); g.rotateZ(-PI / 2); g.translate((x0 + x1) / 2, cy, cz); return this.geo(mat, g, farbe);
	}
	cyy(mat, cx, y0, y1, cz, r0, r1, farbe, seg = 8) { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, seg, 1, false); g.translate(cx, (y0 + y1) / 2, cz); return this.geo(mat, g, farbe); }
	cyz(mat, cx, cy, cz, r, len, farbe, seg = 14) { const g = new THREE.CylinderGeometry(r, r, len, this.klein ? 8 : seg, 1, false); g.rotateX(PI / 2); g.translate(cx, cy, cz); return this.geo(mat, g, farbe); }
	kugel(mat, cx, cy, cz, r, farbe, sx = 1, sy = 1, sz = 1) { const g = new THREE.SphereGeometry(r, this.klein ? 8 : 14, this.klein ? 6 : 10); g.scale(sx, sy, sz); g.translate(cx, cy, cz); return this.geo(mat, g, farbe); }
	strebe(mat, a, b, r, farbe) {
		const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); if (L < 1e-3) return;
		const g = new THREE.CylinderGeometry(r, r, L, 5, 1, false); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return this.geo(mat, g, farbe);
	}
	// Rumpf: Querschnitte [x, halbe Breite, halbe Höhe, Mitte y, Exponent] von hinten (x klein) nach vorn; farbe(x, winkel, i) → Zahl
	rumpf(mat, st, farbe, n = 16) {
		if (this.klein) n = 10; const pos = [], col = [], idx = [], m = st.length;
		st.forEach(([x, a, b, yc, e = 2.6], i) => { for (let j = 0; j < n; j++) { const t = j / n * PI * 2, c = Math.cos(t), s = Math.sin(t), ex = 2 / e;
			pos.push(x, yc + b * Math.sign(s) * Math.pow(Math.abs(s), ex), a * Math.sign(c) * Math.pow(Math.abs(c), ex)); _c.set(farbe(x, t, i)); col.push(_c.r, _c.g, _c.b); } });
		for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = (i + 1) * n + (j + 1) % n, d = (i + 1) * n + j; idx.push(a, b, c, a, c, d); }
		const kap = (i, rev) => { const ci = pos.length / 3; pos.push(st[i][0], st[i][3], 0); _c.set(farbe(st[i][0], 0, i)); col.push(_c.r, _c.g, _c.b); for (let j = 0; j < n; j++) rev ? idx.push(ci, i * n + (j + 1) % n, i * n + j) : idx.push(ci, i * n + j, i * n + (j + 1) % n); };
		kap(0, false); kap(m - 1, true);
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
		return this.geo(mat, g, -1);
	}
	// Fläche als Keil: Wurzel (x vorn, x hinten, y, z) und Spitze (…), Dicke oben/unten; seite = ±1 spiegelt nach z
	flaeche(mat, r, s, dick0, dick1, seite, farbeO, farbeU) {
		const z = v => v * seite, p = (v, y, w) => [v[0], y, z(w)];
		const A = [r.xv, r.y - dick0 / 2, r.z], B = [r.xh, r.y - dick0 / 2, r.z], C = [s.xh, s.y - dick1 / 2, s.z], D = [s.xv, s.y - dick1 / 2, s.z];
		const A2 = [r.xv, r.y + dick0 / 2, r.z], B2 = [r.xh, r.y + dick0 / 2, r.z], C2 = [s.xh, s.y + dick1 / 2, s.z], D2 = [s.xv, s.y + dick1 / 2, s.z];
		const quad = (a, b, c, d, f) => { const g = new THREE.BufferGeometry(); const v = [a, b, c, a, c, d].flatMap(q => [q[0], q[1], q[2] * seite]); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); this.geo(mat, g, f); };
		quad(A2, B2, C2, D2, farbeO); quad(A, D, C, B, farbeU); quad(A, A2, D2, D, farbeO); quad(B, C, C2, B2, farbeO); quad(D, D2, C2, C, farbeO); quad(A, B, B2, A2, farbeO);
	}
	// senkrechte Fläche (Seitenleitwerk): Wurzel (x vorn/hinten, y), Spitze, Dicke in z
	finne(mat, r, s, dicke, farbe, farbe2 = farbe) {
		const t = dicke / 2, L = [[r.xv, r.y], [r.xh, r.y], [s.xh, s.y], [s.xv, s.y]];
		for (const sg of [-1, 1]) { const g = new THREE.BufferGeometry(), v = [0, 1, 2, 0, 2, 3].flatMap(i => [L[i][0], L[i][1], t * sg]); g.setAttribute('position', new THREE.Float32BufferAttribute(sg > 0 ? v : [0, 2, 1, 0, 3, 2].flatMap(i => [L[i][0], L[i][1], t * sg]), 3)); g.computeVertexNormals(); this.geo(mat, g, farbe); }
		for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0]]) { const g = new THREE.BufferGeometry(), v = [[L[i][0], L[i][1], -t], [L[j][0], L[j][1], -t], [L[j][0], L[j][1], t], [L[i][0], L[i][1], -t], [L[j][0], L[j][1], t], [L[i][0], L[i][1], t]].flat(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); this.geo(mat, g, farbe2); }
	}
	// Luftschraube: n Blätter um die x-Achse bei (x, y, z), Radius r, Drehwinkel w0
	schraube(x, y, z, r, n, w0, farbe, spitze = 0xd8d4c0, breit = 0.34) {
		for (let k = 0; k < n; k++) { const w = w0 + k * PI * 2 / n, cw = Math.cos(w), sw = Math.sin(w);
			const g = new THREE.BoxGeometry(0.06, r - 0.25, breit); g.translate(0, (r - 0.25) / 2 + 0.25, 0); g.rotateX(0.35); g.applyMatrix4(new THREE.Matrix4().makeRotationX(w)); g.translate(x, y, z); this.geo('lack', g, farbe);
			const t = new THREE.BoxGeometry(0.065, 0.36, breit * 0.8); t.translate(0, r - 0.2, 0); t.rotateX(0.35); t.applyMatrix4(new THREE.Matrix4().makeRotationX(w)); t.translate(x, y, z); this.geo('lack', t, spitze); }
	}
	// Markierung als Viereck in der Ebene x–y bei z (Normale ±z), seite = +1 rechts, −1 links (Bild spiegelt, damit Schrift von außen lesbar ist)
	deko(name, cx, cy, z, w, h, seite = 1, farbe = 0xffffff) {
		const R = DEKO[name], u0 = R[0] / 1024, u1 = (R[0] + R[2]) / 1024, v1 = 1 - R[1] / 512, v0 = 1 - (R[1] + R[3]) / 512, zz = z * seite, fl = seite < 0;
		const a = this.P(cx - w / 2, cy - h / 2, zz), b = this.P(cx + w / 2, cy - h / 2, zz), c = this.P(cx + w / 2, cy + h / 2, zz), d = this.P(cx - w / 2, cy + h / 2, zz);
		this.sam.vier('deko', a, b, c, d, [fl ? u1 : u0, v0], [fl ? u0 : u1, v0], [fl ? u0 : u1, v1], [fl ? u1 : u0, v1], farbe);
	}
	// Markierung als Viereck auf der waagerechten Fläche (Oberseite Fläche): Mitte (cx, y, cz)
	dekoOben(name, cx, y, cz, w, h, farbe = 0xffffff) {
		const R = DEKO[name], u0 = R[0] / 1024, u1 = (R[0] + R[2]) / 1024, v1 = 1 - R[1] / 512, v0 = 1 - (R[1] + R[3]) / 512;
		this.sam.vier('deko', this.P(cx - w / 2, y, cz + h / 2), this.P(cx + w / 2, y, cz + h / 2), this.P(cx + w / 2, y, cz - h / 2), this.P(cx - w / 2, y, cz - h / 2), [u0, v0], [u1, v0], [u1, v1], [u0, v1], farbe);
	}
}

// ============================================================ Transall C-160 ============================================================
// Maße: Länge 32,4 · Spannweite 40,0 · Höhe 11,65 m. Silber (Aluminium) mit dunkler Nase, schwarzem Radom, dunkelblauen Luftschrauben (4 Blätter), Hochdecker mit zwei Turboprops,
// Fahrwerksverkleidungen an den Rumpfseiten, aufwärts schwingende Heckrampe, Seitenleitwerk mit dunklem Kopf. Kennzeichen 51+01 und Balkenkreuze (Foto: Commons, Transall im Außengelände).
export function transall(sam, x, y, z, gier, klein = false) {
	const f = new Fl(sam, x, y, z, gier, 0, 0, klein), top = 0xe2e5e8, unten = 0xbfc4c8, mitte = 0xd3d7da, dunkel = 0x24272b;
	const farbeR = (px, t, i) => px > 14.2 ? dunkel : px > 13 && Math.sin(t) > 0.15 && Math.sin(t) < 0.9 && Math.abs(Math.cos(t)) < 0.9 ? 0x2a3240 : Math.sin(t) > 0.35 ? top : Math.sin(t) > -0.5 ? mitte : unten;
	f.rumpf('alu', [[-16.4, 0.38, 0.34, 2.0, 2.4], [-15.2, 0.7, 0.62, 1.8, 2.6], [-13.4, 1.15, 1.02, 1.35, 2.8], [-11.4, 1.65, 1.5, 0.9, 3], [-9.4, 2.05, 1.95, 0.4, 3.2], [-7.2, 2.25, 2.2, 0, 3.4], [-1, 2.28, 2.22, 0, 3.4], [6, 2.28, 2.22, 0, 3.4], [9, 2.2, 2.15, 0, 3.0], [11.4, 1.98, 2.0, -0.05, 2.7], [13.2, 1.55, 1.7, -0.15, 2.4], [14.6, 1.0, 1.2, -0.2, 2.2], [15.7, 0.55, 0.7, -0.22, 2.1], [16.3, 0.12, 0.15, -0.22, 2]], farbeR, 20);
	// Cockpitfenster: Frontscheiben, Seitenscheiben
	f.box('lack', 12.4, 1.1, 0, 1.4, 0.55, 2.2, 0x1b2230, 0, -0.5); f.box('lack', 11.9, 1.2, 0, 1.2, 0.55, 2.35, 0x1b2230, 0, 0);
	for (const sg of [-1, 1]) { f.box('lack', 12.6, 0.9, sg * 1.62, 1.4, 0.52, 0.06, 0x1b2230, 0.3 * sg, 0); f.box('lack', 11.0, 0.95, sg * 2.02, 0.9, 0.5, 0.05, 0x1b2230); }
	// Heckrampe als dunkle Fugen
	f.box('lack', -11.8, 0.1, 0, 5.6, 0.04, 3.2, 0x70757a, 0, -0.45); for (const sg of [-1, 1]) f.box('lack', -9.0, 0.3, sg * 1.7, 5.0, 0.04, 0.04, 0x3a3e42);
	// Tragflächen: Hochdecker, Wurzeltiefe 5,4 m, Spitze 2,6 m, leichte Verjüngung
	for (const sg of [-1, 1]) {
		f.flaeche('alu', { xv: 3.0, xh: -2.5, y: 2.1, z: 0 }, { xv: 1.5, xh: -1.1, y: 2.55, z: 20 }, 0.9, 0.32, sg, 0xc9cdd0, 0xa8adb1);
		f.flaeche('alu', { xv: -2.5, xh: -4.0, y: 2.05, z: 0 }, { xv: -1.1, xh: -1.9, y: 2.5, z: 19.8 }, 0.5, 0.2, sg, 0xbfc4c8, 0x9fa4a8);   // Hinterkante (Klappen)
		// Triebwerk: Gondel unter der Fläche, Lufteinlass vorn, Luftschraube 4 Blätter
		const zc = sg * 5.9, yc = 1.2;
		f.cyx('alu', -4.3, 3.6, yc, zc, 0.62, 0.88, 0xbfc4c8, 14); f.cyx('alu', 3.6, 4.5, yc, zc, 0.88, 0.8, 0xa6abae, 14);
		f.cyx('alu', 4.5, 5.3, yc, zc, 0.5, 0.06, 0xbfc3c6, 12); f.kugel('alu', 4.5, yc, zc, 0.5, 0xbfc3c6, 0.9, 1, 1);
		f.cyx('alu', 3.9, 4.15, yc, zc, 0.97, 0.97, 0x30343a, 14);
		f.schraube(4.75, yc, zc, 2.75, 4, sg > 0 ? 0.5 : 1.3, 0x1f2736, 0xc8c6b4);
		f.box('alu', 0.3, 1.55, zc, 6.8, 0.5, 0.9, 0xb4b9bd);   // Gondelträger zur Fläche
		// Fahrwerksverkleidung am Rumpf
		f.cyx('alu', -9.0, 1.0, -1.45, sg * 2.0, 0.7, 0.85, 0xb7bcc0, 14); f.cyx('alu', 1.0, 2.2, -1.45, sg * 2.0, 0.85, 0.5, 0xb7bcc0, 14);
		// Markierungen: Balkenkreuz und Kennung auf dem Rumpf (von außen lesbar)
		f.deko('kreuz', -3.5, 0.75, 2.285, 1.5, 1.5, sg); f.deko('nr5101', 1.8, 0.7, 2.285, 3.4, 0.85, sg);
		// Tragflächen-Spitzen: kleine Positionsleuchten
		f.box('lack', 1.1, 2.55, sg * 20.0, 0.25, 0.12, 0.25, sg > 0 ? 0x2a8a3a : 0xc03030);
	}
	// Seitenleitwerk (Höhe 11,65 m gesamt), Höhenleitwerk (Spannweite ≈ 13,4 m) hoch am Rumpfende
	f.finne('alu', { xv: -9.8, xh: -16.0, y: 2.7 }, { xv: -14.2, xh: -16.7, y: 7.15 }, 0.36, 0xc6cacd, 0xb0b5b9);
	for (const sg of [-1, 1]) f.flaeche('alu', { xv: -12.6, xh: -16.0, y: 3.2, z: 0.3 }, { xv: -14.6, xh: -16.5, y: 3.5, z: 6.7 }, 0.3, 0.14, sg, 0xc6cacd, 0xa8adb1);
	f.box('alu', -14.9, 3.2, 0, 3.6, 0.2, 0.8, 0xb0b5b9);
	// Antennen / Staurohr
	f.cyx('alu', 16.2, 17.1, -0.1, 0, 0.03, 0.02, 0x2a2d30, 5);
	return f;
}

// ============================================================ Antonov An-2 ============================================================
// Doppeldecker, Länge 12,4 · obere Spannweite 18,2 · Höhe 6,1 m; dunkelgrauer Lack, Sternmotor mit rundem Zylinderkranz, ungarisches Rundel (rot-weiß-grün), Rumpftiefe: Foto Commons (An-2 im Museum)
export function an2(sam, x, y, z, gier, klein = false) {
	const f = new Fl(sam, x, y, z, gier, 0, 0, klein), korp = 0x23272c, unter = 0x3a3f46, hell = 0x5a5f66;
	f.rumpf('lack', [[-6.3, 0.14, 0.14, 0.9, 2.2], [-5.2, 0.28, 0.32, 0.7, 2.3], [-3.2, 0.55, 0.78, 0.35, 2.4], [-1.4, 0.82, 1.15, 0.05, 2.6], [0.8, 0.9, 1.25, 0, 2.6], [2.8, 0.88, 1.2, 0, 2.6], [4.3, 0.8, 1.0, -0.05, 2.5], [4.9, 0.74, 0.88, -0.05, 2.5]], (px, t) => Math.sin(t) > -0.35 ? korp : unter, 16);
	f.cyx('lack', 4.9, 6.1, -0.05, 0, 0.78, 0.78, 0x383b40, 18); f.cyx('lack', 5.95, 6.25, -0.05, 0, 0.72, 0.55, 0x8a8d90, 14);   // Motorhaube (Sternmotor)
	for (let k = 0; k < 9; k++) { const w = k / 9 * PI * 2; f.box('lack', 5.5, -0.05 + Math.sin(w) * 0.68, Math.cos(w) * 0.68, 0.5, 0.14, 0.18, 0x55595e); }
	f.cyx('lack', 6.25, 6.55, -0.05, 0, 0.18, 0.04, 0x6a6e72, 10); f.schraube(6.3, -0.05, 0, 1.95, 4, 0.8, 0x15171a, 0x8a7a40, 0.3);
	f.box('lack', 2.4, 0.8, 0, 3.0, 0.04, 1.45, 0x15171a); for (let k = 0; k < 4; k++) for (const sg of [-1, 1]) f.box('lack', 2.2 - k * 0.8, 0.45, sg * 0.88, 0.42, 0.5, 0.04, 0x161a20);   // Kabinenfenster
	f.box('lack', 3.4, 0.55, 0, 1.0, 0.65, 1.52, 0x161a20, 0, -0.2);
	// obere Fläche (Spannweite 18,2 m, Tiefe 2,4), untere (14,2 m, 1,9 m), Streben
	for (const sg of [-1, 1]) {
		f.flaeche('lack', { xv: 1.9, xh: -0.5, y: 1.75, z: 0 }, { xv: 1.7, xh: -0.55, y: 1.75, z: 9.1 }, 0.22, 0.18, sg, korp, hell);
		f.flaeche('lack', { xv: 1.6, xh: -0.3, y: -0.95, z: 0.8 }, { xv: 1.4, xh: -0.3, y: -0.95, z: 7.1 }, 0.16, 0.14, sg, korp, hell);
		for (const zz of [2.0, 4.2, 6.6]) f.strebe('lack', [1.5, 1.7, sg * zz], [1.3, -0.9, sg * Math.min(zz, 7.0)], 0.04, 0x15171a);
		f.strebe('lack', [1.4, 1.7, sg * 0.5], [1.2, 0.7, sg * 0.82], 0.05, 0x15171a);
		f.deko('rundelHU', -2.4, 0.2, 0.92, 1.1, 1.1, sg);
		// Höhenleitwerk mit Streben
		f.flaeche('lack', { xv: -4.3, xh: -6.3, y: 0.6, z: 0.2 }, { xv: -5.2, xh: -6.4, y: 0.66, z: 2.7 }, 0.1, 0.07, sg, korp, hell); f.strebe('lack', [-5.2, 0.62, sg * 1.6], [-4.4, -0.1, sg * 0.25], 0.03, 0x15171a);
		// Fahrwerk: Haupträder mit V-Streben
		const zr = sg * 2.1; f.cyz('gummi', 1.2, -2.1, zr, 0.55, 0.28, 0x16171a, 14); f.strebe('lack', [1.3, -1.1, sg * 0.8], [1.2, -2.0, zr], 0.05, 0x3a3d40); f.strebe('lack', [0.5, -1.0, sg * 0.8], [1.2, -2.0, zr], 0.04, 0x3a3d40);
	}
	f.finne('lack', { xv: -3.9, xh: -6.3, y: 0.7 }, { xv: -5.4, xh: -6.6, y: 3.4 }, 0.14, korp, 0x3a3f46); f.cyz('gummi', -5.6, -0.35, 0, 0.16, 0.1, 0x16171a, 10); f.strebe('lack', [-5.2, 0.5, 0], [-5.6, -0.3, 0], 0.03, 0x3a3d40);
	// ungarische Farben am Seitenruder
	for (const sg of [-1, 1]) f.deko('streifenHU', -5.7, 1.9, 0.09, 0.95, 1.2, sg);
	f.cyx('lack', 0.3, 0.9, 1.35, 0.4, 0.1, 0.1, 0x3a3d40, 6);
	return f;
}

// ============================================================ Fiat G.91 ============================================================
// Länge 10,3 · Spannweite 8,6 m; Pfeilflügel, runde Nase, Lufteinläufe an den Flügelwurzeln, Wurfzusatztank; dreifarbige Tarnung (Sand, Oliv, Hellgrau unten), Balkenkreuz. Foto: Commons, Fiat G-91 am Museum.
export function fiat(sam, x, y, z, gier, nick, roll, klein = false) {
	const f = new Fl(sam, x, y, z, gier, nick, roll, klein), sand = 0xa8997a, oliv = 0x5f6a4a, grau = 0xb9bdbc;
	const tarn = (px, t) => Math.sin(t) < -0.1 ? grau : (Math.sin(px * 0.9 + Math.cos(t) * 2.1) > 0.15 ? oliv : sand);
	f.rumpf('lack', [[-5.2, 0.3, 0.3, 0.4, 2.2], [-4.2, 0.45, 0.5, 0.35, 2.3], [-2.2, 0.72, 0.78, 0.15, 2.4], [0.0, 0.88, 0.86, 0, 2.4], [2.2, 0.82, 0.8, 0, 2.4], [3.8, 0.6, 0.6, -0.05, 2.3], [4.9, 0.32, 0.34, -0.08, 2.2], [5.2, 0.08, 0.1, -0.1, 2]], tarn, 14);
	f.box('lack', 1.1, 0.78, 0, 1.9, 0.5, 0.9, 0x23303a, 0, -0.15); f.box('lack', 2.0, 0.55, 0, 0.7, 0.3, 0.96, 0x23303a);
	for (const sg of [-1, 1]) {
		f.flaeche('lack', { xv: 1.2, xh: -1.8, y: -0.1, z: 0.8 }, { xv: -1.5, xh: -2.7, y: 0.0, z: 4.3 }, 0.28, 0.12, sg, sand, grau);
		f.box('lack', 1.6, 0.1, sg * 1.0, 1.2, 0.7, 0.45, 0x2a2d30);                     // Lufteinlauf am Flügelansatz
		f.flaeche('lack', { xv: -3.7, xh: -5.0, y: 0.55, z: 0.3 }, { xv: -4.8, xh: -5.3, y: 0.6, z: 1.9 }, 0.1, 0.06, sg, sand, grau);
		f.cyx('lack', -1.0, 1.3, -0.45, sg * 2.2, 0.28, 0.2, 0x6a7058, 10); f.cyx('lack', 1.3, 1.9, -0.45, sg * 2.2, 0.2, 0.04, 0x6a7058, 10);   // Zusatztank
		f.deko('balkenFiat', -2.6, 0.1, 0.8, 1.1, 1.1, sg); f.deko('kreuz', -1.7, 0.18, 2.8, 1.0, 1.0, 1);
	}
	f.finne('lack', { xv: -2.6, xh: -5.1, y: 0.7 }, { xv: -4.5, xh: -5.4, y: 2.8 }, 0.1, sand, oliv);
	f.cyx('lack', 5.1, 5.9, 0.0, 0, 0.035, 0.02, 0x2a2d30, 5);
	return f;
}

// ============================================================ MiG-23 ============================================================
// Länge 16,7 · Spannweite gepfeilt 7,8 m; grüne Tarnung oben, hellgrau unten, weißlicher Radom, seitliche rechteckige Einläufe, Bauchfinne, rote Nummer 586 und rote Sterne (Foto: Commons, MiG-23 Museum).
export function mig23(sam, x, y, z, gier, nick, roll, klein = false) {
	const f = new Fl(sam, x, y, z, gier, nick, roll, klein), gruen = 0x66744a, gruen2 = 0x8d9565, grau = 0xbdc2c2;
	const tarn = (px, t) => px > 5.9 ? 0xd9dcdc : Math.sin(t) < -0.2 ? grau : (Math.sin(px * 0.55 + Math.cos(t) * 1.7) > 0.2 ? gruen2 : gruen);
	f.rumpf('lack', [[-7.8, 0.55, 0.5, 0.2, 2.2], [-6.3, 0.78, 0.8, 0.2, 2.3], [-3.5, 0.95, 1.0, 0.1, 2.5], [-0.5, 1.0, 0.95, 0.05, 2.6], [2.5, 0.88, 0.9, 0, 2.5], [4.8, 0.62, 0.7, -0.05, 2.3], [6.0, 0.55, 0.55, -0.05, 2.1], [7.6, 0.34, 0.34, -0.05, 2], [8.5, 0.05, 0.06, -0.05, 2]], tarn, 14);
	f.box('lack', 3.3, 0.95, 0, 2.0, 0.55, 0.9, 0x1f2a33, 0, -0.12);
	for (const sg of [-1, 1]) {
		f.box('lack', 1.2, -0.05, sg * 1.2, 2.6, 1.0, 0.7, 0x4a4e48);                                                   // Lufteinlauf
		f.box('lack', -1.2, 0.3, sg * 1.25, 3.6, 0.5, 0.3, gruen2);
		f.flaeche('lack', { xv: 0.4, xh: -2.8, y: 0.4, z: 1.0 }, { xv: -2.6, xh: -3.6, y: 0.4, z: 3.9 }, 0.3, 0.12, sg, gruen, grau);                 // Pfeilflügel (gepfeilt)
		f.flaeche('lack', { xv: -5.4, xh: -7.2, y: 0.2, z: 0.8 }, { xv: -7.0, xh: -8.0, y: 0.25, z: 2.9 }, 0.14, 0.08, sg, gruen, grau);              // Höhenleitwerk
		f.cyx('lack', -7.4, -5.8, 0.2, sg * 0.28, 0.38, 0.45, 0x3a3532, 10);
		f.deko('sternRot', -2.3, 0.18, 0.96, 1.2, 1.2, sg); f.deko('nr586', 3.0, 0.1, 0.9, 1.9, 0.9, sg, 0xffffff); f.deko('sternRot', -2.5, 0.42, 3.4, 1.1, 1.1, 1);
	}
	f.cyx('lack', -7.9, -6.4, 0.18, 0, 0.5, 0.52, 0x3a3532, 12);
	f.finne('lack', { xv: -3.5, xh: -8.0, y: 0.8 }, { xv: -6.8, xh: -8.3, y: 3.6 }, 0.12, gruen, gruen2); f.box('lack', -2.4, -1.0, 0, 3.2, 0.5, 0.1, grau);
	f.cyx('lack', 8.4, 9.9, -0.05, 0, 0.04, 0.02, 0x2a2d30, 5);
	return f;
}
