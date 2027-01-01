// Nahbewuchs (bis 28.12.2026 nur Hoch/Ultra, seit 29.12.2026 auf allen Stufen, unten dünner und kürzer: FEINHEIT.bewF/bewS): echte kleine Pflanzen und Steine rund um die Kamera auf den flachen
// Flächen, die sonst nur Luftbild (plus die Fell-Schichten aus welt_felder.js und die Kreuz-Büschel aus welt_amt.js) sind.
// Alles ist abgeleitet aus Daten, die die Kachel schon hat – nichts Neues zu laden:
//   · Wiese/Rasen   = Grasraster der Kachel (2 m, Farbe aus dem Luftbild) → Grasbüschel aus einzelnen Halmen (je 6, mit Knick)
//   · Äcker         = Bewuchs-Raster (Art, Reihenrichtung) → Pflanzen in Reihen genau auf den Reihen des Fells:
//                     Getreide (Halme mit Ähren), Raps (Blattrosetten), Mais (Stängel mit Blättern), Stoppeln
//   · Schotter, Feldweg, Acker, unbefestigte Reste (Belag-Code aus welt.boden()) → Steine in drei Grautönen
//   · unter Bäumen  → Laub (flache Blättchen, herbstlich)
//   · Wiesen        → kleine Büsche (Brombeer-/Hartriegel-Büsche), vereinzelt
//   · Mehr Dichte (14.12.2026): Farn und Waldkraut unter Bäumen auf Waldboden (Fallstein, Talwiese-Hang), Wildblumen in Gruppen und hohes Gras
//     (Flecken und Feldraine) auf Wiesen. Jede Art ein InstancedMesh; ?dichte=aus schaltet sie ab. Kein Pflanzenteil hat Kollision.
// Je Art EIN InstancedMesh um die Kamera. Die Plätze kommen aus einem festen Zufallsraster (kein Flackern beim Laufen);
// nach außen werden die Teile dünner und kleiner, bis sie ganz verschwinden.
import * as THREE from 'three';
import { B as BEL } from './fahrzeuge/untergrund.js';
import { LANDEPLATZ } from './heli.js';
import { natur, GRUEN } from './boden_detail.js'; // gedeckte Naturgrüns, Jahreszeit
import { LOCH_GLSL, lochAn } from './fahrzeugloch.js'; // keine Halme im Innenraum
import { sperrt } from './talwiese/sperre.js'; // Sperrkreise (Talwiese, Fallstein-Hütte …): dort wächst nichts dazu
import { waldBoden, wegRand, DICHTE } from './welt_unterholz.js'; // mehr Dichte 14.12.2026: Farn, Waldkraut, Wildblumen, hohes Gras

const nr = (i, j) => (i + 512) * 1024 + (j + 512); // wie in welt_amt.js
// fester Zufallswert 0…1 aus zwei ganzen Zahlen und einer Nummer (wie in welt_amt.js)
function streu(a, b, n = 0) {
	let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(n + 1, 2147483647);
	h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
	return (h >>> 0) / 4294967296;
}
const lin = v => v * v; // grob sRGB → linear (Farben unten sind „Bildschirm-Werte“)

// ---------- Formen (Höhe 1 = Pflanzenhöhe, Ort/Größe kommt je Instanz) ----------
// Sammler für Dreiecke mit Farbe je Ecke; Normale zeigt nach oben (Pflanzen sollen wie der Boden beleuchtet sein), außer bei Steinen.
class Form {
	constructor() { this.p = []; this.c = []; }
	dreieck(a, b, c, fa, fb, fc) { for (const [q, f] of [[a, fa], [b, fb], [c, fc]]) { this.p.push(q[0], q[1], q[2]); this.c.push(f, f, f); } }
	gitter(normalOben = true) {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
		if (normalOben) { const n = new Float32Array(this.p.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); } else g.computeVertexNormals();
		g.computeBoundingSphere(); return g;
	}
}
// Ein Halm: Grundlinie von (x0, z0) mit Breite w, Richtung der Breite (dx, dz); Spitze versetzt um (lx, lz); Knick in halber Höhe
function halm(f, x0, z0, w, dx, dz, lx, lz, h = 1, hell = [0.5, 0.85, 1]) {
	const mx = x0 + lx * 0.3, mz = z0 + lz * 0.3, tx = x0 + lx, tz = z0 + lz;
	const A = [x0 - dx * w / 2, 0, z0 - dz * w / 2], Bk = [x0 + dx * w / 2, 0, z0 + dz * w / 2];
	const C = [mx - dx * w * 0.36, h * 0.55, mz - dz * w * 0.36], D = [mx + dx * w * 0.36, h * 0.55, mz + dz * w * 0.36], T = [tx, h, tz];
	f.dreieck(A, Bk, D, hell[0], hell[0], hell[1]); f.dreieck(A, D, C, hell[0], hell[1], hell[1]); f.dreieck(C, D, T, hell[1], hell[1], hell[2]);
}
function grasForm() {
	const f = new Form();
	for (let n = 0; n < 6; n++) {
		const a = n / 6 * 6.283 + streu(n, 1, 90) * 0.8, r = 0.012 + streu(n, 2, 90) * 0.05, len = 0.025 + streu(n, 3, 90) * 0.1;
		halm(f, Math.cos(a) * r, Math.sin(a) * r, 0.034, -Math.sin(a), Math.cos(a), Math.cos(a) * len, Math.sin(a) * len, 0.7 + streu(n, 4, 90) * 0.3);
	}
	return f.gitter();
}
// Getreide: vier Halme mit Ähre (heller, dicker Kopf oben)
function kornForm() {
	const f = new Form();
	for (let n = 0; n < 7; n++) {
		const a = n * 1.7 + 0.3, r = 0.03 + streu(n, 1, 91) * 0.04, x = Math.cos(a) * r, z = Math.sin(a) * r, lx = Math.cos(a + 1) * 0.07, lz = Math.sin(a + 1) * 0.07, h = 0.86 + streu(n, 2, 91) * 0.14;
		halm(f, x, z, 0.014, -Math.sin(a), Math.cos(a), lx * 0.7, lz * 0.7, h * 0.8, [0.45, 0.7, 0.85]);
		const ox = x + lx * 0.7, oz = z + lz * 0.7; // Ähre: schmales Dreieck oben, Spitze nach oben
		f.dreieck([ox - 0.018, h * 0.78, oz], [ox + 0.018, h * 0.78, oz], [ox + lx * 0.15, h, oz + lz * 0.15], 1.0, 1.0, 1.15);
		f.dreieck([ox, h * 0.78, oz - 0.018], [ox, h * 0.78, oz + 0.018], [ox + lx * 0.15, h, oz + lz * 0.15], 0.95, 0.95, 1.1);
	}
	return f.gitter();
}
// Raps: Rosette aus fünf breiten, nach außen kippenden Blättern und ein dünner Stängel
function rapsForm() {
	const f = new Form();
	for (let n = 0; n < 5; n++) {
		const a = n / 5 * 6.283 + 0.4, l = 0.16 + streu(n, 1, 92) * 0.1, h = 0.38 + streu(n, 2, 92) * 0.25;
		const bx = Math.cos(a) * 0.015, bz = Math.sin(a) * 0.015, tx = Math.cos(a) * l, tz = Math.sin(a) * l, px = -Math.sin(a) * 0.08, pz = Math.cos(a) * 0.08;
		f.dreieck([bx, 0.04, bz], [bx + px * 0.2, 0.04, bz + pz * 0.2], [tx * 0.55 + px, h * 0.55, tz * 0.55 + pz], 0.5, 0.5, 0.9);
		f.dreieck([bx, 0.04, bz], [tx * 0.55 + px, h * 0.55, tz * 0.55 + pz], [tx, h, tz], 0.5, 0.9, 1.0);
		f.dreieck([bx, 0.04, bz], [tx, h, tz], [tx * 0.55 - px, h * 0.55, tz * 0.55 - pz], 0.5, 1.0, 0.9);
	}
	halm(f, 0, 0, 0.02, 1, 0, 0.02, 0.01, 1.0, [0.5, 0.8, 1.0]);
	return f.gitter();
}
// Mais: ein hoher Stängel und fünf bogig überhängende Blätter in wachsender Höhe
function maisForm() {
	const f = new Form();
	halm(f, 0, 0, 0.05, 1, 0, 0, 0, 1.0, [0.45, 0.7, 0.9]);
	for (let n = 0; n < 5; n++) {
		const a = n * 2.4 + 0.2, y0 = 0.22 + n * 0.14, l = 0.34 - n * 0.025, bx = 0, bz = 0;
		const dx = Math.cos(a), dz = Math.sin(a), px = -dz * 0.07, pz = dx * 0.07;
		const M = [dx * l * 0.55, y0 + 0.17, dz * l * 0.55], T = [dx * l, y0 + 0.06, dz * l];
		f.dreieck([bx, y0, bz], [M[0] + px, M[1], M[2] + pz], [M[0] - px, M[1], M[2] - pz], 0.6, 0.95, 0.95);
		f.dreieck([M[0] + px, M[1], M[2] + pz], [T[0], T[1], T[2]], [M[0] - px, M[1], M[2] - pz], 0.95, 1.0, 0.95);
	}
	return f.gitter();
}
// Zuckerrübe: dichte Rosette aus zehn aufrechten, breiten Blättern, dunkler Stiel, helle Blattfläche (28.12.2026)
function ruebenForm() {
	const f = new Form();
	for (let n = 0; n < 10; n++) {
		const innen = n % 2, a = n / 10 * 6.283 + streu(n, 1, 111) * 0.5, dx = Math.cos(a), dz = Math.sin(a), l = (innen ? 0.13 : 0.25) + streu(n, 2, 111) * 0.05, h = (innen ? 0.95 : 0.66) + streu(n, 3, 111) * 0.1, b = 0.06 + streu(n, 4, 111) * 0.02, px = -dz, pz = dx;
		const S = [dx * l * 0.35, h * 0.38, dz * l * 0.35], M = [dx * l * 0.72, h * 0.82, dz * l * 0.72], T = [dx * l * 1.15, h * (innen ? 1 : 0.9), dz * l * 1.15];
		const s = (p, k, y = 0) => [p[0] + px * b * k, p[1] + y, p[2] + pz * b * k];
		f.dreieck([dx * 0.02, 0, dz * 0.02], s(S, 0.25), s(S, -0.25), 0.45, 0.62, 0.62);
		f.dreieck(s(S, 0.35), s(M, 1, 0.03), M, 0.6, 1.0, 0.84); f.dreieck(s(S, 0.35), M, s(S, -0.35), 0.6, 0.84, 0.6); f.dreieck(s(S, -0.35), M, s(M, -1, 0.03), 0.6, 0.84, 1.0);
		f.dreieck(M, s(M, 1, 0.03), T, 0.84, 1.0, 1.12); f.dreieck(s(M, -1, 0.03), M, T, 1.0, 0.84, 1.12);
	}
	return f.gitter();
}
// Kartoffel: buschiges Kraut auf dem Damm, viele kleine Blätter in einer Kuppel, dazu ein kleiner Erddamm
function kartoffelForm() {
	const f = new Form();
	for (let n = 0; n < 22; n++) {
		const u = (n + 0.5) / 22, a = n * 2.4, y = 0.35 + 0.62 * (1 - u), r = 0.06 + 0.22 * Math.sqrt(u), cx = Math.cos(a) * r, cz = Math.sin(a) * r, s = 0.07 + streu(n, 1, 112) * 0.03, w = a + streu(n, 2, 112), hell = 0.55 + 0.55 * (1 - u);
		const e = (k, l) => [cx + Math.cos(w + k) * s * l, y + (l > 1 ? -0.05 : 0.02), cz + Math.sin(w + k) * s * l];
		f.dreieck(e(0, 1.4), e(1.7, 0.7), e(3.14, 0.9), hell, hell * 1.05, hell * 0.8); f.dreieck(e(0, 1.4), e(3.14, 0.9), e(-1.7, 0.7), hell, hell * 0.8, hell * 0.95);
	}
	return f.gitter();
}
// Stoppeln: fünf abgeschnittene Halme, schräg abgeschnitten
function stoppelForm() {
	const f = new Form();
	for (let n = 0; n < 5; n++) {
		const a = n * 1.3, r = 0.02 + streu(n, 1, 93) * 0.07, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.6 + streu(n, 2, 93) * 0.4;
		halm(f, x, z, 0.02, 1, 0, 0.01, 0.02 * (n % 2 ? 1 : -1), h, [0.7, 0.9, 1.0]);
	}
	return f.gitter();
}
// Farn: sieben bogig überhängende Wedel (je vier Abschnitte, zur Spitze heller)
function farnForm() {
	const f = new Form();
	for (let n = 0; n < 7; n++) {
		const a = n / 7 * 6.283 + streu(n, 1, 96) * 0.5, l = 0.3 + streu(n, 2, 96) * 0.14, dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
		let alt = [[0, 0.03, 0], [0, 0.03, 0]], t0 = 0;
		for (let k = 1; k <= 4; k++) {
			const t = k / 4, br = 0.075 * Math.pow(Math.sin(Math.PI * Math.min(t * 1.08, 1)), 0.7), y = 0.03 + 0.26 * Math.sin(t * 1.55) - 0.05 * t * t, r = l * t;
			const neu = [[dx * r + px * br, y, dz * r + pz * br], [dx * r - px * br, y, dz * r - pz * br]], h0 = 0.45 + 0.5 * t0, h1 = 0.45 + 0.55 * t;
			f.dreieck(alt[0], alt[1], neu[0], h0, h0, h1); f.dreieck(alt[1], neu[1], neu[0], h0, h1, h1);
			alt = neu; t0 = t;
		}
	}
	return f.gitter();
}
// Waldkraut: sechs flache, runde Blätter dicht am Boden (Sauerklee, Waldmeister)
function krautForm() {
	const f = new Form();
	for (let n = 0; n < 6; n++) {
		const a = n / 6 * 6.283 + streu(n, 1, 97) * 0.9, r = 0.03 + streu(n, 2, 97) * 0.08, cx = Math.cos(a) * r, cz = Math.sin(a) * r, y = 0.03 + streu(n, 3, 97) * 0.09, s = 0.05 + streu(n, 4, 97) * 0.03, w = streu(n, 5, 97) * 3;
		const e = k => [cx + Math.cos(w + k * 1.5708) * s * (k % 2 ? 0.7 : 1), y + (k === 0 ? 0.01 : 0), cz + Math.sin(w + k * 1.5708) * s * (k % 2 ? 0.7 : 1)];
		f.dreieck([cx, y + 0.02, cz], e(0), e(1), 1, 0.7, 0.85); f.dreieck([cx, y + 0.02, cz], e(1), e(2), 1, 0.85, 0.6); f.dreieck([cx, y + 0.02, cz], e(2), e(3), 1, 0.6, 0.8); f.dreieck([cx, y + 0.02, cz], e(3), e(0), 1, 0.8, 0.7);
	}
	return f.gitter();
}
// Wildblume: drei Stängel mit je einem flachen Blütenstern (Blütenfarbe kommt aus der Instanzfarbe; Stängel dunkler)
function blumeForm() {
	const f = new Form();
	for (let n = 0; n < 3; n++) {
		const a = n * 2.1 + streu(n, 1, 98), r = 0.02 + streu(n, 2, 98) * 0.06, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.7 + streu(n, 3, 98) * 0.3;
		halm(f, x, z, 0.012, -Math.sin(a), Math.cos(a), 0.02, 0.01, h, [0.28, 0.4, 0.5]);
		const cx = x + 0.02, cz = z + 0.01, s = 0.045;
		for (let k = 0; k < 5; k++) { const w0 = k / 5 * 6.283, w1 = (k + 1) / 5 * 6.283; f.dreieck([cx, h + 0.01, cz], [cx + Math.cos(w0) * s, h, cz + Math.sin(w0) * s], [cx + Math.cos(w1) * s, h, cz + Math.sin(w1) * s], 1.5, 1.2, 1.2); }
	}
	return f.gitter();
}
// Hohes Gras: neun lange, überhängende Halme mit Samenständen (an Feldrainen und in ungemähten Flecken)
function hochgrasForm() {
	const f = new Form();
	for (let n = 0; n < 9; n++) {
		const a = n / 9 * 6.283 + streu(n, 1, 99) * 0.6, r = 0.01 + streu(n, 2, 99) * 0.05, len = 0.05 + streu(n, 3, 99) * 0.14, h = 0.65 + streu(n, 4, 99) * 0.35, x = Math.cos(a) * r, z = Math.sin(a) * r;
		halm(f, x, z, 0.022, -Math.sin(a), Math.cos(a), Math.cos(a) * len, Math.sin(a) * len, h, [0.5, 0.85, 1]);
		const ox = x + Math.cos(a) * len, oz = z + Math.sin(a) * len;
		f.dreieck([ox - 0.014, h * 0.82, oz], [ox + 0.014, h * 0.82, oz], [ox + Math.cos(a) * 0.03, h * 1.04, oz + Math.sin(a) * 0.03], 1.1, 1.1, 1.3);
	}
	return f.gitter();
}
// Stein: gedrückter, eckiger Brocken (Ikosaeder, Ecken leicht durcheinander), flache Schattierung
function steinForm() {
	const g = new THREE.IcosahedronGeometry(0.5, 0), p = g.attributes.position, c = [];
	for (let i = 0; i < p.count; i++) {
		const k = 0.78 + streu(Math.round(p.getX(i) * 100), Math.round(p.getZ(i) * 100), 94) * 0.4 + p.getY(i) * 0.1;
		p.setXYZ(i, p.getX(i) * k, Math.max(p.getY(i) * k, -0.18) * 0.62 + 0.09, p.getZ(i) * k);
		const fl = Math.floor(i / 3), v = (0.7 + 0.42 * streu(fl, 5, 95)) * (0.72 + 0.55 * Math.min(1, Math.max(0, p.getY(i) + 0.1) * 2)); c.push(v * (0.98 + 0.06 * streu(fl, 9, 96)), v, v * 0.97); // jede Bruchfläche etwas anders, unten erdig dunkel (31.12.2026)
	}
	g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
// Laub: ein Blättchen (zwei Dreiecke, Raute), Spitze und Stielende dunkler
function laubForm() {
	const f = new Form();
	f.dreieck([-0.03, 0, -0.05], [0.03, 0, -0.05], [0, 0, 0.0], 0.7, 0.7, 1.0); f.dreieck([-0.03, 0, -0.05], [0, 0, 0.0], [0, 0, 0.06], 0.7, 1.0, 0.85);
	f.dreieck([0.03, 0, -0.05], [0, 0, 0.06], [0, 0, 0.0], 0.7, 0.85, 1.0);
	return f.gitter();
}
// Busch: gewölbter, unregelmäßiger Klumpen (Ikosaeder, zweimal unterteilt, Oberfläche zerzaust), unten dunkel, oben hell
function buschForm() { // Kleinbusch aus Blättern (28.12.2026, vorher ein kantiger dunkler Klumpen): 260 Blätter auf einer Kuppel, innen dunkler, Licht wie auf einer Kugel
	const p = [], c = [], n = [];
	for (let i = 0; i < 260; i++) {
		const w = i * 2.39996, h = (i + 0.5) / 260, r = Math.sqrt(1 - h * h), k = 0.72 + streu(i, 7, 95) * 0.36, x = Math.cos(w) * r, z = Math.sin(w) * r, l = 0.09 + streu(i, 11, 96) * 0.07, d = streu(i, 13, 97) * 6.283;
		const ax = Math.cos(d), az = Math.sin(d), hoch = 0.35 + streu(i, 17, 98) * 0.5, X = x * k, Y = h * k * 0.85 + 0.12, Z = z * k, hell = (0.8 + 0.8 * h) * (0.8 + streu(i, 19, 99) * 0.45);
		const P = [[X - ax * l, Y - hoch * l, Z - az * l], [X + az * l * 0.62, Y, Z - ax * l * 0.62], [X + ax * l, Y + hoch * l, Z + az * l], [X - az * l * 0.62, Y, Z + ax * l * 0.62]];
		for (const j of [0, 1, 2, 0, 2, 3]) { p.push(...P[j]); n.push(x * 0.6, 0.45 + h * 0.6, z * 0.6); const v = hell * (j === 0 ? 0.7 : j === 2 ? 1.15 : 1); c.push(v, v, v); }
	}
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeBoundingSphere(); return g;
}

export class Bewuchs {
	constructor(welt) {
		this.welt = welt; this.gebaut = false; this.ort = new THREE.Vector3(1e9, 0, 1e9); this.alt = true; this.zuletzt = -1e9;
		this.wind = { value: 0 };
	}

	bauen() {
		const wind = this.wind, F = this.faktor = this.welt.Q?.bewF || 1; // 08.12.2026: Reichweite × F, Rasterabstand × √F (Anzahl × F), Platz × F (hoch 1,3 · ultra 2)
		const klein = F < 1, dicht = this.welt.Q?.bewS || Math.sqrt(F), Mat = klein ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial, glatt = klein ? {} : { roughness: 1, metalness: 0 }; // kleine Stufen: billigeres Material, weiteres Raster
		const pflanze = new Mat({ vertexColors: true, side: THREE.DoubleSide, ...glatt });
		pflanze.onBeforeCompile = sh => { // Wind: die Spitzen schwanken, je höher desto mehr (Phase aus dem Ort der Instanz)
			sh.uniforms.uWind = wind; lochAn(sh);
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;' + LOCH_GLSL).replace('#include <begin_vertex>', `#include <begin_vertex>
				#ifdef USE_INSTANCING
				{ float w = uWind * 1.6 + instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29; float s = transformed.y * transformed.y;
				transformed.x += sin(w) * 0.16 * s; transformed.z += cos(w * 0.83 + 1.3) * 0.12 * s;
				{ vec4 lw = instanceMatrix * vec4(transformed, 1.0); float lb = lochBoden(lw.xz, 0.32); if (lw.y > lb) transformed.y -= (lw.y - lb) / max(instanceMatrix[1][1], 0.001); } }
				#endif`);
			// Optik-Update 15.12.2026: Blätter und Halme, die von Sonne und Himmel wegzeigen, waren fast schwarz (harte dunkle Dreiecke).
			// Die Flächen werden deshalb überwiegend wie „nach oben“ beleuchtet (dünnes Laub lässt Licht durch), ein Rest Eigenform bleibt.
			sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.72));');
		};
		pflanze.customProgramCacheKey = () => 'bewuchs-pflanze'; pflanze.userData.geteilt = true; pflanze.userData.laub = pflanze.userData.pistenfrei = true; // laub: schnee.js deckelt den Schnee und lässt auf der Snowboard-Piste nichts wachsen
		const fest = new Mat({ vertexColors: true, flatShading: true, ...glatt });
		fest.userData.geteilt = true; fest.userData.pistenfrei = true; // Steine und Festes: nicht auf der Snowboard-Piste (schnee.js)
		// Arten: Form, Stoff, Größe des Platzes, Abstand der Rasterpunkte (m), Reichweite R (m)
		const art = (name, geo, stoff, max, schritt, R) => {
			max = Math.max(60, Math.round(klein ? max * F * F / (dicht * dicht) * 1.3 : max * F)); if (klein && (name === 'busch' || name === 'laub' || name === 'farn' || name === 'kraut')) R *= Math.max(F, 0.6); else R *= F; schritt *= klein && name === 'busch' ? 1 : dicht;
			const m = new THREE.InstancedMesh(geo, stoff, max);
			m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.visible = false; m.name = 'bewuchs-' + name;
			m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
			m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
			this.welt.scene.add(m);
			return { name, m, max, schritt, R, n: 0, mat: m.instanceMatrix.array, farbe: m.instanceColor.array };
		};
		this.arten = {
			gras: art('gras', grasForm(), pflanze, 14000, 0.62, 42),
			korn: art('korn', kornForm(), pflanze, 14000, 0.42, 26),
			raps: art('raps', rapsForm(), pflanze, 9000, 0.5, 26),
			mais: art('mais', maisForm(), pflanze, 13000, 0.45, 32),
			stoppel: art('stoppel', stoppelForm(), pflanze, 11000, 0.4, 24),
			ruebe: art('ruebe', ruebenForm(), pflanze, 11000, 0.4, 26), // 28.12.2026: Rüben, Kartoffeln, junge Saat (Feldfrüchte)
			kartoffel: art('kartoffel', kartoffelForm(), pflanze, 10000, 0.42, 26),
			saat: art('saat', grasForm(), pflanze, 14000, 0.3, 20),
			stein: art('stein', steinForm(), fest, 9000, 0.7, 26),
			laub: art('laub', laubForm(), pflanze, 12000, 1, 36),
			busch: art('busch', buschForm(), pflanze, 1400, 5.5, 75),
			farn: art('farn', farnForm(), pflanze, 9000, 1, 42),
			kraut: art('kraut', krautForm(), pflanze, 9000, 1, 34),
			blume: art('blume', blumeForm(), pflanze, 8000, 0.8, 26),
			hochgras: art('hochgras', hochgrasForm(), pflanze, 9000, 0.8, 26),
		};
		this.gebaut = true;
	}

	abbauen() { for (const k in this.arten) { const m = this.arten[k].m; this.welt.scene.remove(m); m.dispose(); m.geometry.dispose(); } this.arten = null; this.gebaut = false; this.alt = true; this.lauf = null; }
	zeigeAlles(an) { if (!this.gebaut) return; for (const k in this.arten) { const a = this.arten[k]; a.m.visible = an && a.m.count > 0; } }

	// einmal pro Bild (welt_amt.js update): nur auf „hoch“ aktiv
	update(kam) {
		const w = this.welt;
		if (!w.geladen || new URLSearchParams(location.search).get('bewuchs') === 'aus') { if (this.gebaut) this.zeigeAlles(false); this.alt = true; return; }
		if (this.gebaut && this.faktor !== (w.Q?.bewF || 1)) this.abbauen(); // Stufe gewechselt: Reichweiten neu
		if (!this.gebaut) this.bauen();
		const jetzt = performance.now();
		this.wind.value = (jetzt / 1000) % 3600;
		const hoch = kam.y - w.hoehe(kam.x, kam.z);
		if (hoch > 45) { this.zeigeAlles(false); this.alt = true; this.lauf = null; return; } // im Flug: nichts davon sichtbar
		// Nachfüllen, wenn die Kamera 3 m gewandert ist, die Stufe gerade gewechselt hat oder alle 4 s (neue Kacheln sind fertig geworden)
		if (this.lauf) { // läuft noch: ein paar Millisekunden weiterrechnen
			let e; const bis = jetzt + 2.5; do e = this.lauf.next(); while (!e.done && e.value !== 'bild' && performance.now() < bis);
			if (e.done) this.lauf = null; return;
		}
		if (!this.alt && Math.hypot(kam.x - this.ort.x, kam.z - this.ort.z) < Math.max(2.4, 3 * this.faktor, Math.min(9, (this.tempo || 0) * 0.25)) && jetzt - this.zuletzt < 4000) { this.zeigeAlles(true); return; }
		this.tempo = Math.hypot(kam.x - this.ort.x, kam.z - this.ort.z) / Math.max(0.05, (jetzt - this.zuletzt) / 1000); // m/s: schnell unterwegs seltener füllen
		this.lauf = this.fuelle(kam.x, kam.z); if (this.alt) { this.tempo = 0; for (const _ of this.lauf); this.lauf = null; } // nach Sprung oder Stufenwechsel sofort alles
		this.alt = false; this.zuletzt = jetzt; this.ort.set(kam.x, 0, kam.z);
	}

	// Neu füllen als Ablauf mit Pausen: je Bild nur wenige Millisekunden rechnen, und jede Pflanzenart geht in einem eigenen Bild zur Grafikkarte
	// (vorher alles am Stück: 15 ms Rechnen + 30–50 ms Hochladen, spürbar beim schnellen Fahren). Gezeichnet wird bis dahin der alte Stand.
	*fuelle(cx, cz) {
		const w = this.welt, K = w.K, A = this.arten;
		for (const k in A) A[k].n = 0;
		let t = null, ti = 1e9, tj = 1e9;
		const kachel = (x, z) => { const i = Math.floor(x / K), j = Math.floor(z / K); if (i !== ti || j !== tj) { ti = i; tj = j; t = w.kacheln.get(nr(i, j)); if (t && (t.zustand !== 'da' || t.unfertig)) t = null; } return t; };
		const L = LANDEPLATZ, ls = Math.sin(L.drehung), lc = Math.cos(L.drehung);
		const platz = (x, z) => { const dx = x - L.x, dz = z - L.z; if (Math.abs(dx) > 17 || Math.abs(dz) > 17) return false; return Math.abs(dx * lc - dz * ls) <= L.halb + 0.8 && Math.abs(dx * ls + dz * lc) <= L.halb + 0.8; }; // Hubschrauber-Landeplatz (Beton liegt über dem Gelände)
		// Flächen der Sonderbauten (Tankstelle, Märkte: „frei“ = dort liegt Pflaster/Platz), ohne Bewuchs
		const sperr = []; for (const S of [w.sonder, w.sonder3, w.sonderB?.sonder]) if (S?.jeKachel) for (const liste of S.jeKachel.values()) for (const bau of liste) for (const p of bau.frei || []) {
			let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
			if (x1 > cx - 90 && x0 < cx + 90 && z1 > cz - 90 && z0 < cz + 90) sperr.push({ p, x0, x1, z0, z1 });
		}
		const imSperr = (x, z) => { for (const q of sperr) { if (x < q.x0 || x > q.x1 || z < q.z0 || z > q.z1) continue; let drin = false; const p = q.p; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) drin = !drin; } if (drin) return true; } return false; };
		const lege = (a, x, y, z, yaw, sx, sy, sz, r, g, b) => { // eine Instanz eintragen (Matrix und Farbe direkt in die Zahlenfelder)
			if (platz(x, z) || (sperr.length && imSperr(x, z)) || sperrt(x, z)) return;
			const n = a.n++, o = n * 16, c = Math.cos(yaw), s = Math.sin(yaw), M = a.mat;
			M[o] = sx * c; M[o + 1] = 0; M[o + 2] = -sx * s; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = sy; M[o + 6] = 0; M[o + 7] = 0;
			M[o + 8] = sz * s; M[o + 9] = 0; M[o + 10] = sz * c; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
			a.farbe[n * 3] = r; a.farbe[n * 3 + 1] = g; a.farbe[n * 3 + 2] = b;
		};
		const farbe = new THREE.Color();
		// Gelände-Raster einer Art ablaufen: Rasterpunkte mit festem Zufall; nach außen dünner (dicht · (1 − (d/R)²)) und kleiner
		const lauf = function* (a, besuche) {
			const R = a.R, s = a.schritt;
			for (let ia = Math.floor((cx - R) / s); ia <= Math.floor((cx + R) / s) && a.n < a.max; ia++) for (let ib = Math.floor((cz - R) / s); ib <= Math.floor((cz + R) / s) && a.n < a.max; ib++) {
				const x = (ia + 0.1 + streu(ia, ib, 1) * 0.8) * s, z = (ib + 0.1 + streu(ia, ib, 2) * 0.8) * s, d = Math.hypot(x - cx, z - cz);
				if (d > R) continue;
				const u = d / R; if (streu(ia, ib, 3) > 1 - u * u) continue;
				const tk = kachel(x, z); if (!tk) continue;
				besuche(tk, x, z, ia, ib, 1 - u * u * u);
				if (ib === Math.floor((cz + R) / s) || !(ib & 15)) yield;
			}
		};
		// --- Gras ---
		{
			const a = A.gras;
			yield* lauf(a, (tk, x, z, ia, ib, klein) => {
				const art = w.felder ? w.felder.artBei(tk, x, z) : 0; if (art > 1) return;
				const sp = Math.floor((x - tk.i * K - (tk.grasV?.[0] || 0)) / 2), ze = Math.floor((z - tk.j * K - (tk.grasV?.[1] || 0)) / 2);
				const wert = tk.gras && sp >= 0 && ze >= 0 && sp < 125 && ze < 125 ? tk.gras[ze * 125 + sp] : 0;
				if (!wert && art !== 1) return;
				if (w.boden(x, z).b !== BEL.WIESE) return; // Wege und Straßen dazwischen auslassen
				const hell = 0.85 + streu(ia, ib, 4) * 0.4;
				if (wert) { const c = natur(((wert >> 5) + 0.5) / 8 * 1.05, (((wert >> 2) & 7) + 0.5) / 8 * 1.05, ((wert & 3) + 0.5) / 4); { const l = Math.max(1, 0.34 / Math.max(0.05, c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1)); c[0] *= l; c[1] *= l * 1.05; c[2] = Math.min(c[2] * l, c[1] * 0.55); } /* Schattenstellen im Luftbild: kein dunkles Blauviolett (26.12.2026) */ farbe.setRGB(c[0] * hell, c[1] * hell, c[2] * hell, THREE.SRGBColorSpace); } // Luftbild-Farbe, gedeckt (vorher aufgehellt und grüner gezogen)
				else { const c = natur(0.27, 0.34, 0.14); farbe.setRGB(c[0] * hell, c[1] * hell, c[2] * hell, THREE.SRGBColorSpace); }
				const hoeh = (0.11 + streu(ia, ib, 5) * 0.2) * klein * (art === 1 ? 1.2 : 1);
				if (hoeh < 0.03) return;
				const wi = 0.8 + streu(ia, ib, 6) * 0.6;
				lege(a, x, w.hoehe(x, z) - 0.05, z, streu(ia, ib, 7) * 6.283, wi, hoeh, wi, farbe.r, farbe.g, farbe.b);
			});
		}
		const wegNah = (tk, x, z) => { // Weg oder Straße im eigenen oder in einem der acht Nachbarfelder (1,25 m) des Untergrund-Rasters
			const g = tk.fgB; if (!g) return false; const cx = Math.round((x - tk.i * K) / 1.25), cz = Math.round((z - tk.j * K) / 1.25);
			for (let b = Math.max(0, cz - 1); b <= Math.min(200, cz + 1); b++) for (let a = Math.max(0, cx - 1); a <= Math.min(200, cx + 1); a++) { const q = g[b * 201 + a]; if (q && q !== 7 && q !== 8) return true; }
			return false;
		};
		// --- Äcker: Reihen wie die Fell-Schichten (Querabstand 0,45 m, Mais 0,9 m) ---
		const reihe = (a, art0, sp, hoch, farben, breite) => lauf(a, (tk, x, z, ia, ib, klein) => {
			const art = w.felder ? w.felder.artBei(tk, x, z) : 0; if (art !== art0) return;
			const fx = Math.floor((x - tk.i * K - tk.feldV[0]) / 5), fz = Math.floor((z - tk.j * K - tk.feldV[1]) / 5);
			if (fx < 0 || fz < 0 || fx >= 50 || fz >= 50) return;
			const wi = (tk.feld[fz * 50 + fx] & 15) * Math.PI / 16, dx = Math.cos(wi), dz = Math.sin(wi), px = -dz, pz = dx;
			const q = x * px + z * pz, zeile = Math.round(q / sp) * sp, nx = x + px * (zeile - q), nz = z + pz * (zeile - q);
			if (wegNah(tk, nx, nz)) return; // keine Rüben, Halme, Kartoffeln auf Fahrbahn und Bankett (31.12.2026: das 5-m-Fruchtraster reicht über den Straßenrand)
			const u = streu(ia, ib, 8), f = farben[Math.floor(u * farben.length) % farben.length], hh = hoch * (0.8 + streu(ia, ib, 9) * 0.35) * klein;
			if (hh < 0.04) return;
			farbe.setRGB(f[0] * (0.85 + u * 0.3), f[1] * (0.85 + u * 0.3), f[2] * (0.85 + u * 0.3), THREE.SRGBColorSpace);
			lege(a, nx, w.hoehe(nx, nz) - 0.03, nz, wi + (streu(ia, ib, 10) - 0.5) * 0.9, breite, hh, breite, farbe.r, farbe.g, farbe.b);
		});
		yield* reihe(A.korn, 2, 0.45, 0.75, [[0.78, 0.7, 0.32], [0.7, 0.66, 0.3], [0.62, 0.64, 0.28], [0.82, 0.72, 0.38]], 1);
		yield* reihe(A.raps, 3, 0.45, 1.1, [[0.24, 0.4, 0.14], [0.27, 0.43, 0.14], [0.31, 0.44, 0.14], [0.36, 0.43, 0.11]], 1.5);
		yield* reihe(A.blume, 3, 0.45, 1.3, [[0.98, 0.84, 0.1], [0.95, 0.8, 0.12], [0.9, 0.82, 0.16]], 1.0); // Rapsblüten
		yield* reihe(A.mais, 4, 0.9, 1.9, [[0.25, 0.4, 0.15], [0.29, 0.43, 0.16], [0.34, 0.45, 0.16]], 1.1);
		yield* reihe(A.stoppel, 5, 0.45, 0.14, [[0.68, 0.58, 0.3], [0.6, 0.52, 0.26], [0.74, 0.64, 0.36]], 1);
		yield* reihe(A.ruebe, 6, 0.45, 0.46, [[0.27, 0.4, 0.17], [0.3, 0.43, 0.18], [0.35, 0.46, 0.2], [0.25, 0.37, 0.17]], 1.05);
		yield* reihe(A.kartoffel, 8, 0.75, 0.52, [[0.24, 0.38, 0.17], [0.28, 0.42, 0.18], [0.22, 0.35, 0.15]], 1.15);
		yield* reihe(A.saat, 9, 0.225, 0.19, [[0.38, 0.48, 0.21], [0.42, 0.5, 0.23], [0.34, 0.44, 0.2]], 0.9);
		// --- Steine: auf Schotter und Feldweg dicht, sonst auf Acker und unbefestigtem Rest vereinzelt ---
		{
			const a = A.stein, grau = [[0.4, 0.385, 0.35], [0.49, 0.465, 0.41], [0.35, 0.32, 0.28], [0.56, 0.52, 0.44]], moos = [0.27, 0.31, 0.15];
			yield* lauf(a, (tk, x, z, ia, ib, klein) => {
				const b = w.boden(x, z).b, art = w.felder ? w.felder.artBei(tk, x, z) : 0;
				// Sperren: Asphalt und Pflaster haben keine losen Steine, Gras (Wiese) und Weg-Gras auch nicht
				let dicht; if (b === BEL.SCHOTTER) dicht = 0.6; else if (b === BEL.FELDWEG) dicht = 0.5; else if (b === BEL.ACKER) dicht = 0.12; else if (b === BEL.GRASWEG) dicht = 0.06; else if (b === BEL.WIESE && art === 0) { const o = Math.floor((z - tk.j * K - (tk.grasV?.[1] || 0)) / 2) * 125 + Math.floor((x - tk.i * K - (tk.grasV?.[0] || 0)) / 2); if (tk.gras?.[o] || (tk.fest && (tk.fest[o >> 3] >> (7 - (o & 7))) & 1)) return; dicht = 0.3; } else return; // Gras und befestigte Höfe: keine losen Steine
				if (art === 7) { // gepflügte Erde: Schollen statt Steine
					if (streu(ia, ib, 11) > 0.8) return;
					const v = 0.8 + streu(ia, ib, 13) * 0.35, gr = (0.05 + Math.pow(streu(ia, ib, 14), 2) * 0.16) * (0.4 + 0.6 * klein); farbe.setRGB(0.42 * v, 0.33 * v, 0.25 * v, THREE.SRGBColorSpace);
					lege(a, x, w.hoehe(x, z) - 0.03, z, streu(ia, ib, 15) * 6.283, gr * (1 + streu(ia, ib, 16) * 0.6), gr * 0.65, gr * (0.8 + streu(ia, ib, 17) * 0.4), farbe.r, farbe.g, farbe.b); return;
				}
				if (streu(ia, ib, 11) > dicht) return;
				if (dicht === 0.3 && streu(ia, ib, 19) > 0.12) { const hart = (u, v) => { const q = w.boden(u, v).b; return q === 1 || q === 2 || q === 3 || q === 6; }; if (hart(x + 8, z) || hart(x - 8, z) || hart(x, z + 8) || hart(x, z - 8)) return; } // Plätze und Vorgärten neben Straße und Pflaster: fast nichts Loses (31.12.2026)
				const g = grau[Math.floor(streu(ia, ib, 12) * grau.length)], v = 0.85 + streu(ia, ib, 13) * 0.3;
				const wald = b === BEL.WIESE || !b ? 1 : 0, mo = wald * Math.max(0, streu(ia, ib, 18) - 0.35) * 0.9, dk = 1 - 0.14 * wald; // abseits der Wege dunkler und bemoost
				farbe.setRGB((g[0] + (moos[0] - g[0]) * mo) * v * dk, (g[1] + (moos[1] - g[1]) * mo) * v * dk, (g[2] + (moos[2] - g[2]) * mo) * v * dk, THREE.SRGBColorSpace);
				const gr = (0.025 + Math.pow(streu(ia, ib, 14), 3) * 0.12) * (0.4 + 0.6 * klein);
				lege(a, x, w.hoehe(x, z) - 0.015, z, streu(ia, ib, 15) * 6.283, gr * (1 + streu(ia, ib, 16) * 0.5), gr * 0.9, gr * (0.8 + streu(ia, ib, 17) * 0.4), farbe.r, farbe.g, farbe.b);
			});
		}
		// --- Laub unter Bäumen (Herbstfarben) und Büsche ---
		{
			const a = A.laub, R = a.R, farben = [[0.55, 0.36, 0.12], [0.62, 0.45, 0.14], [0.42, 0.27, 0.1], [0.7, 0.55, 0.18], [0.5, 0.2, 0.08], [0.36, 0.3, 0.1]];
			const i0 = Math.floor((cx - R - 6) / K), i1 = Math.floor((cx + R + 6) / K), j0 = Math.floor((cz - R - 6) / K), j1 = Math.floor((cz + R + 6) / K);
			for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
				const tk = w.kacheln.get(nr(i, j)); if (!tk || tk.zustand !== 'da' || tk.unfertig || !tk.baeume) continue;
				const Bm = tk.baeume;
				for (let o = 0; o < Bm.length; o += 10) {
					const bx = Bm[o], bz = Bm[o + 2], dd = Math.hypot(bx - cx, bz - cz); if (dd > R + 6) continue;
					const kr = Math.min(4.6, Math.max(1.4, Bm[o + 3] * 0.26)), anzahl = Math.round(34 * Math.min(1, this.faktor * this.faktor * 1.2) * (1 - Math.pow(Math.max(dd - 6, 0) / R, 2)));
					for (let n = 0; n < anzahl && a.n < a.max; n++) {
						const ka = Math.round(bx * 10) + n * 7, kb = Math.round(bz * 10) - n * 3;
						const ang = streu(ka, kb, 20) * 6.283, ra = kr * Math.sqrt(streu(ka, kb, 21)) * 1.1, x = bx + Math.cos(ang) * ra, z = bz + Math.sin(ang) * ra;
						const d = Math.hypot(x - cx, z - cz); if (d > R) continue;
						const u = d / R; if (streu(ka, kb, 22) > 1 - u * u * 0.8) continue;
						const tx = kachel(x, z); if (!tx) continue;
						const art = w.felder ? w.felder.artBei(tx, x, z) : 0; if (art > 1) continue;
						const f = farben[Math.floor(streu(ka, kb, 23) * farben.length)], v = 0.8 + streu(ka, kb, 24) * 0.4;
						farbe.setRGB(f[0] * v, f[1] * v, f[2] * v, THREE.SRGBColorSpace);
						const sc = 0.8 + streu(ka, kb, 25) * 0.8;
						lege(a, x, w.hoehe(x, z) + 0.025, z, streu(ka, kb, 26) * 6.283, sc, 1, sc, farbe.r, farbe.g, farbe.b);
					}
				}
			}
		}
		{
			const a = A.busch, grun = [[0.17, 0.26, 0.1], [0.2, 0.29, 0.11], [0.24, 0.26, 0.1], [0.26, 0.31, 0.13], [0.18, 0.23, 0.11]].map(c => natur(c[0], c[1], c[2]));
			yield* lauf(a, (tk, x, z, ia, ib, klein) => {
				if (streu(ia, ib, 30) > 0.2) return;
				const art = w.felder ? w.felder.artBei(tk, x, z) : 0; if (art > 1) return;
				const sp = Math.floor((x - tk.i * K - (tk.grasV?.[0] || 0)) / 2), ze = Math.floor((z - tk.j * K - (tk.grasV?.[1] || 0)) / 2);
				if (!(tk.gras && sp >= 0 && ze >= 0 && sp < 125 && ze < 125 && tk.gras[ze * 125 + sp])) return; // nur auf Gras
				if (w.boden(x, z).b !== BEL.WIESE || w.blockiert(x, z, 0.9)) return; // nicht auf Wegen, nicht in Hausnähe oder an Bäumen
				const f = grun[Math.floor(streu(ia, ib, 31) * grun.length)], v = 0.8 + streu(ia, ib, 32) * 0.4, gr = (0.45 + streu(ia, ib, 33) * 0.75) * (0.3 + 0.7 * klein);
				farbe.setRGB(f[0] * v, f[1] * v, f[2] * v, THREE.SRGBColorSpace);
				lege(a, x, w.hoehe(x, z) - 0.1, z, streu(ia, ib, 34) * 6.283, gr * (1 + streu(ia, ib, 35) * 0.4), gr * (0.7 + streu(ia, ib, 36) * 0.5), gr, farbe.r, farbe.g, farbe.b);
			});
		}
		// --- Mehr Dichte (14.12.2026): Wildblumen und hohes Gras auf Wiesen (ein Rasterlauf für beide), Farn und Waldkraut unter Bäumen ---
		if (!DICHTE.aus) {
			const ab = A.blume, ah = A.hochgras, bunt = [[1, 1, 0.94], [1, 0.84, 0.16], [0.66, 0.46, 0.92], [1, 0.55, 0.7], [0.46, 0.62, 1], [1, 0.62, 0.2], [1, 1, 0.94]];
			const hg = [[0.42, 0.44, 0.17], [0.5, 0.5, 0.2], [0.36, 0.4, 0.15], [0.56, 0.52, 0.24]].map(c => natur(c[0], c[1], c[2]));
			yield* lauf(ab, (tk, x, z, ia, ib, klein) => {
				const art = w.felder ? w.felder.artBei(tk, x, z) : 0; if (art > 1) return;
				const sp = Math.floor((x - tk.i * K - (tk.grasV?.[0] || 0)) / 2), ze = Math.floor((z - tk.j * K - (tk.grasV?.[1] || 0)) / 2);
				const grasda = tk.gras && sp >= 0 && ze >= 0 && sp < 125 && ze < 125 && tk.gras[ze * 125 + sp];
				if (!grasda) { // kein Gras im Luftbild: nur am Rand von Feld-, Gras- und Schotterwegen wuchert hohes Gras (und selten Blumen)
					if (!wegRand(tk, K, x, z) || streu(ia, ib, 53) > 0.8) return;
					if (ah.n >= ah.max) return;
					const c = hg[Math.floor(streu(ia, ib, 44) * hg.length)], v = 0.8 + streu(ia, ib, 45) * 0.3, hh = (0.35 + streu(ia, ib, 46) * 0.45) * klein, wi = 0.7 + streu(ia, ib, 47) * 0.5;
					if (hh < 0.1) return;
					if (streu(ia, ib, 54) < 0.2 && ab.n < ab.max) { const bc = bunt[Math.floor(streu(ia, ib, 55) * bunt.length)]; farbe.setRGB(bc[0], bc[1], bc[2], THREE.SRGBColorSpace); lege(ab, x, w.hoehe(x, z) - 0.03, z, streu(ia, ib, 52) * 6.283, 1, hh * 0.9, 1, farbe.r, farbe.g, farbe.b); return; }
					farbe.setRGB(c[0] * v, c[1] * v, c[2] * v, THREE.SRGBColorSpace);
					lege(ah, x, w.hoehe(x, z) - 0.04, z, streu(ia, ib, 48) * 6.283, wi, hh, wi, farbe.r, farbe.g, farbe.b);
					return;
				}
				const rain = (w.felder ? w.felder.artBei(tk, x + 3, z) >= 2 || w.felder.artBei(tk, x - 3, z) >= 2 || w.felder.artBei(tk, x, z + 3) >= 2 || w.felder.artBei(tk, x, z - 3) >= 2 : false);
				const fl = streu(Math.floor(x / 6), Math.floor(z / 6), 41), bl = streu(Math.floor(x / 9), Math.floor(z / 9), 42), u2 = streu(ia, ib, 43);
				const dh = rain ? 0.6 : fl > 0.6 ? 0.2 + (fl - 0.6) * 1.2 : 0, db = bl > 0.7 ? 0.7 : rain ? 0.15 : 0;
				if (u2 < dh) { // hohes Gras
					if (ah.n >= ah.max || w.boden(x, z).b !== BEL.WIESE) return;
					const c = hg[Math.floor(streu(ia, ib, 44) * hg.length)], v = 0.85 + streu(ia, ib, 45) * 0.3, hh = (0.5 + streu(ia, ib, 46) * 0.5) * klein, wi = 0.8 + streu(ia, ib, 47) * 0.6;
					if (hh < 0.1) return;
					farbe.setRGB(c[0] * v, c[1] * v, c[2] * v, THREE.SRGBColorSpace);
					lege(ah, x, w.hoehe(x, z) - 0.04, z, streu(ia, ib, 48) * 6.283, wi, hh, wi, farbe.r, farbe.g, farbe.b);
				} else if (streu(ia, ib, 49) < db) { // Wildblumen
					if (ab.n >= ab.max || w.boden(x, z).b !== BEL.WIESE) return;
					const c = bunt[Math.floor(bl * 977 % 1 * bunt.length)], v = 0.9 + streu(ia, ib, 50) * 0.2, hh = (0.4 + streu(ia, ib, 51) * 0.4) * klein;
					if (hh < 0.12) return;
					farbe.setRGB(Math.min(1, c[0] * v), Math.min(1, c[1] * v), Math.min(1, c[2] * v), THREE.SRGBColorSpace);
					lege(ab, x, w.hoehe(x, z) - 0.03, z, streu(ia, ib, 52) * 6.283, 1, hh, 1, farbe.r, farbe.g, farbe.b);
				}
			});
			// Farn und Waldkraut: auf Waldboden (kein Gras im Luftbild, kein Weg, kein Hof) im Kronenbereich der Bäume
			{
				const af = A.farn, ak = A.kraut, R = af.R, ff = [[0.3, 0.5, 0.17], [0.34, 0.54, 0.18], [0.42, 0.52, 0.17], [0.28, 0.44, 0.16], [0.5, 0.48, 0.16]].map(c => natur(c[0], c[1], c[2]));
				const kk = [[0.3, 0.52, 0.2], [0.4, 0.58, 0.22], [0.26, 0.44, 0.17]].map(c => natur(c[0], c[1], c[2]));
				const i0 = Math.floor((cx - R - 6) / K), i1 = Math.floor((cx + R + 6) / K), j0 = Math.floor((cz - R - 6) / K), j1 = Math.floor((cz + R + 6) / K);
				for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
					const tk = w.kacheln.get(nr(i, j)); if (!tk || tk.zustand !== 'da' || tk.unfertig || !tk.baeume) continue;
					const Bm = tk.baeume;
					for (let o = 0; o < Bm.length; o += 10) {
						const bx = Bm[o], bz = Bm[o + 2], dd = Math.hypot(bx - cx, bz - cz); if (dd > R + 6 || Bm[o + 3] < 6 || Bm[o + 1] < -1e3) continue;
						const kr = Math.min(4.6, Math.max(1.4, Bm[o + 3] * 0.26)) * 1.5 + 1.2, fk = Math.min(1, this.faktor * this.faktor * 1.2) * (1 - Math.pow(Math.max(dd - 6, 0) / R, 2));
						for (let n = 0; n < Math.round(11 * fk) + Math.round(12 * fk) && (af.n < af.max || ak.n < ak.max); n++) {
							const ka = Math.round(bx * 10) + n * 5, kb = Math.round(bz * 10) - n * 11, istFarn = n < Math.round(11 * fk);
							const ang = streu(ka, kb, 60) * 6.283, ra = 0.6 + kr * Math.sqrt(streu(ka, kb, 61)), x = bx + Math.cos(ang) * ra, z = bz + Math.sin(ang) * ra;
							const d = Math.hypot(x - cx, z - cz); if (d > R) continue;
							const u = d / R; if (streu(ka, kb, 62) > 1 - u * u * 0.7) continue;
							const tx = kachel(x, z); if (!tx || !waldBoden(tx, K, x, z)) continue;
							const art = w.felder ? w.felder.artBei(tx, x, z) : 0; if (art > 1) continue;
							const kl = 1 - u * u * u, v = 0.8 + streu(ka, kb, 63) * 0.4, sc = (0.7 + streu(ka, kb, 64) * 0.7) * kl;
							if (sc < 0.2) continue;
							const c = istFarn ? ff[Math.floor(streu(ka, kb, 65) * ff.length)] : kk[Math.floor(streu(ka, kb, 65) * kk.length)];
							farbe.setRGB(c[0] * v, c[1] * v, c[2] * v, THREE.SRGBColorSpace);
							const ar = istFarn ? af : ak; if (ar.n >= ar.max) continue;
							lege(ar, x, w.hoehe(x, z) - 0.02, z, streu(ka, kb, 66) * 6.283, sc, sc, sc, farbe.r, farbe.g, farbe.b);
						}
					}
				}
			}
		}
		for (const k in A) { // nur den gefüllten Teil hochladen
			const a = A[k]; if (!a.n && !a.m.count) continue;
			a.da = a.m.count = a.n; a.m.visible = a.n > 0;
			for (const [f, g] of [[a.m.instanceMatrix, 16], [a.m.instanceColor, 3]]) { f.clearUpdateRanges(); f.addUpdateRange(0, a.n * g); f.needsUpdate = true; }
			yield 'bild'; // Rest im nächsten Bild
		}
		this.statistik = Object.fromEntries(Object.keys(A).map(k => [k, A[k].n]));
	}
}
