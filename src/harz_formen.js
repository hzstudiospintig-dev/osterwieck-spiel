// Formen für den Harz (31.12.2026): Wollreitgras-Horst, Heidelbeere, Farn, Heidekraut, Granitblöcke, Klippen, Totholz, Stümpfe, Wurzelteller.
// Alle Formen stehen in Einheitsgröße (Pflanzen: Höhe 1; Blöcke: Radius 1; Stämme: Länge 1, Radius 1), die Größe kommt je Instanz.
// Farben je Ecke in Bildschirm-Werten (Rechnung unten: Quadrat = grob linear), nach Fotos vom Harz (nur angesehen).
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const streu = (a, b, n = 0) => {
	let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(n + 1, 2147483647);
	h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
};
const lin = (r, g, b, k = 1) => [r * r * k, g * g * k, b * b * k];

// Sammler: Dreiecke ohne Index, je Ecke Ort, Normale, Farbe
class Form {
	constructor() { this.p = []; this.n = []; this.c = []; }
	tri(a, b, c, ca, cb, cc, na, nb, nc) {
		for (const [q, f, nn] of [[a, ca, na], [b, cb, nb || na], [c, cc, nc || na]]) { this.p.push(q[0], q[1], q[2]); this.c.push(f[0], f[1], f[2]); if (nn) this.n.push(nn[0], nn[1], nn[2]); }
	}
	geo(rechne = false) {
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
		if (rechne || this.n.length !== this.p.length) g.computeVertexNormals(); else g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
		g.computeBoundingSphere(); return g;
	}
}
const OBEN = [0, 1, 0];
// Band (Halm, Wedel): von (x0,0,z0) in Richtung w, Länge h, Biegung bieg (Neigung nach außen am Ende), Breite b unten (läuft spitz zu), seg Teilstücke
function band(f, x0, z0, w, h, bieg, b, seg, cu, co, normal = OBEN, drehQuer = 0) {
	const dx = Math.cos(w), dz = Math.sin(w), qx = -dz * Math.cos(drehQuer), qz = dx * Math.cos(drehQuer), qy = Math.sin(drehQuer);
	const pt = k => { const t = k / seg, o = bieg * t * t * h; return [x0 + dx * o, h * t * (1 - 0.12 * t * bieg), z0 + dz * o, b * (1 - t) * (k === seg ? 0 : 1), t]; };
	let a = pt(0);
	for (let k = 1; k <= seg; k++) {
		const e = pt(k), fa = cu.map((v, i) => v + (co[i] - v) * a[4]), fe = cu.map((v, i) => v + (co[i] - v) * e[4]);
		const A1 = [a[0] - qx * a[3], a[1] - qy * a[3], a[2] - qz * a[3]], A2 = [a[0] + qx * a[3], a[1] + qy * a[3], a[2] + qz * a[3]], E1 = [e[0] - qx * e[3], e[1] - qy * e[3], e[2] - qz * e[3]], E2 = [e[0] + qx * e[3], e[1] + qy * e[3], e[2] + qz * e[3]];
		f.tri(A1, A2, E2, fa, fa, fe, normal); if (k < seg) f.tri(A1, E2, E1, fa, fe, fe, normal);
		a = e;
	}
}
const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// ---------- Pflanzen ----------
// Wollreitgras: Horst aus 11 langen, überhängenden Halmen mit Rispen; Farbe kommt hauptsächlich aus der Instanz (hell = 1)
export function reitForm() {
	const f = new Form();
	for (let n = 0; n < 9; n++) {
		const a = n / 9 * 6.2832 + streu(n, 1, 70) * 0.8, r = 0.005 + streu(n, 2, 70) * 0.06, h = 0.62 + streu(n, 3, 70) * 0.38, bieg = 0.25 + streu(n, 4, 70) * 0.55, hell = 0.82 + streu(n, 7, 70) * 0.36;
		band(f, Math.cos(a) * r, Math.sin(a) * r, a, h, bieg, 0.011 + streu(n, 5, 70) * 0.007, 3, [0.5 * hell, 0.46 * hell, 0.34 * hell], [1.12 * hell, 1.08 * hell, 0.95 * hell]);
		if (n % 2 === 0) { // Rispe: schmale helle Fahne an der Spitze
			const o = bieg * h * 0.9, x = Math.cos(a) * (r + o), z = Math.sin(a) * (r + o), y = h * 0.9;
			f.tri([x - 0.012, y, z], [x + 0.012, y, z], [x + Math.cos(a) * 0.03, y + 0.15, z + Math.sin(a) * 0.03], [1.1, 1.05, 0.9], [1.1, 1.05, 0.9], [1.3, 1.22, 1.0], OBEN);
		}
	}
	return f.geo();
}
// Heidelbeere: kleiner Strauch aus Zweigen mit vielen Blättchen und einigen blauschwarzen Beeren, Höhe 1 = 40 cm
export function beereForm() {
	const f = new Form(), gruen = lin(0.13, 0.22, 0.06), hellg = lin(0.22, 0.34, 0.09), dunkel = lin(0.09, 0.15, 0.045), beere = lin(0.2, 0.2, 0.42);
	for (let n = 0; n < 8; n++) { // Zweige
		const a = n / 8 * 6.2832 + streu(n, 1, 71), h = 0.55 + streu(n, 2, 71) * 0.45, neig = 0.35 + streu(n, 3, 71) * 0.5;
		const ex = Math.cos(a) * neig * h, ez = Math.sin(a) * neig * h;
		for (let k = 0; k < 7; k++) { // Blättchen entlang des Zweigs
			const t = 0.25 + k / 7 * 0.75, x = ex * t, z = ez * t, y = h * (0.15 + t * 0.85) - 0.1 * t * t * h, w = a + (streu(n, k, 72) - 0.5) * 2.4, l = 0.085 + streu(n, k, 73) * 0.05, b = l * 0.5;
			const c = mix3(dunkel, hellg, streu(n, k, 74)), dx = Math.cos(w), dz = Math.sin(w);
			f.tri([x, y, z], [x + dx * l * 0.5 - dz * b * 0.5, y + 0.03, z + dz * l * 0.5 + dx * b * 0.5], [x + dx * l, y + 0.05, z + dz * l], gruen, c, c, OBEN);
			f.tri([x, y, z], [x + dx * l, y + 0.05, z + dz * l], [x + dx * l * 0.5 + dz * b * 0.5, y + 0.03, z + dz * l * 0.5 - dx * b * 0.5], gruen, c, hellg, OBEN);
			if (streu(n, k, 75) < 0.05) { const s = 0.022; f.tri([x, y - 0.04, z], [x + s, y - 0.01, z], [x, y - 0.01, z + s], beere, beere, beere, OBEN); f.tri([x, y - 0.04, z], [x - s, y - 0.01, z], [x, y - 0.01, z - s], beere, beere, beere, OBEN); }
		}
	}
	return f.geo();
}
// Farn (Wurmfarn, Frauenfarn): 9 überhängende Wedel mit gefiederten Rändern
export function farnForm() {
	const f = new Form(), c0 = lin(0.1, 0.19, 0.055), c1 = lin(0.2, 0.34, 0.09);
	for (let n = 0; n < 8; n++) {
		const a = n / 8 * 6.2832 + streu(n, 1, 76) * 0.5, h = 0.55 + streu(n, 2, 76) * 0.4, bieg = 0.8 + streu(n, 3, 76) * 0.6, seg = 9;
		const P = t => [Math.cos(a) * bieg * t * t * h * 0.8, h * t * (1 - 0.3 * t * bieg * 0.5) + 0.02, Math.sin(a) * bieg * t * t * h * 0.8];
		for (let k = 0; k < seg; k++) { // gefiederter Wedel: Fiedern abwechselnd links/rechts, nach vorn zur Spitze kürzer
			const t0 = k / seg, t1 = (k + 1) / seg, br = Math.sin(Math.PI * Math.min(1, 0.25 + t0 * 0.9)) * 0.1 * (1 - t0 * 0.55) + 0.008, A = P(t0), E = P(t1), qx = -Math.sin(a), qz = Math.cos(a), cm = mix3(c0, c1, t0), ce = mix3(c0, c1, t1);
			const M = [(A[0] + E[0]) / 2, (A[1] + E[1]) / 2, (A[2] + E[2]) / 2];
			for (const s2 of [-1, 1]) f.tri(A, [M[0] + qx * br * s2, M[1] - 0.015, M[2] + qz * br * s2], E, cm, ce, ce, OBEN);
		}
	}
	return f.geo();
}
// Heidekraut (Besenheide): flacher Polster aus vielen dünnen, aufrechten Trieben; Spitzen violett (Instanzfarbe regelt Jahreszeit)
export function heideForm() {
	const f = new Form(), cu = lin(0.3, 0.26, 0.12), co = lin(0.52, 0.4, 0.34);
	for (let n = 0; n < 34; n++) {
		const a = streu(n, 1, 77) * 6.2832, r = Math.sqrt(streu(n, 2, 77)) * 0.5, h = 0.5 + streu(n, 3, 77) * 0.5 - r * 0.25;
		band(f, Math.cos(a) * r, Math.sin(a) * r, a, h, 0.35 + streu(n, 4, 77) * 0.4, 0.02, 2, cu, co, OBEN, 0.8 * streu(n, 5, 77));
	}
	return f.geo();
}

// ---------- Granit ----------
// Rundblock („Wollsack“): Ikosaeder, zur Kissenform verformt, oben mit Flechten, unten dunkel/feucht. Radius ≈ 1. seed bestimmt Form, breit/flach das Verhältnis.
export function blockForm(seed, detail, breit = 1, flach = 0.66, eckig = 0) {
	let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, c = [];
	const v = new THREE.Vector3(), ph = [streu(seed, 1, 80) * 6, streu(seed, 2, 80) * 6, streu(seed, 3, 80) * 6, streu(seed, 4, 80) * 6];
	const wert = (x, y, z) => 1 + 0.2 * Math.sin(x * 2.1 + ph[0]) * Math.cos(z * 1.7 + ph[1]) + 0.13 * Math.sin(y * 3.3 + x * 1.4 + ph[2]) + 0.06 * Math.sin(z * 6.1 + y * 4.3 + ph[3]);
	for (let i = 0; i < p.count; i++) {
		v.set(p.getX(i), p.getY(i), p.getZ(i)).normalize();
		const k = wert(v.x, v.y, v.z);
		if (eckig) { const e = 1 - eckig * 0.3; v.set(Math.sign(v.x) * Math.pow(Math.abs(v.x), e), Math.sign(v.y) * Math.pow(Math.abs(v.y), e), Math.sign(v.z) * Math.pow(Math.abs(v.z), e)); }
		let y = v.y * k * flach; if (y < 0) y *= 0.55; // Unterseite flacher: sitzt auf
		p.setXYZ(i, v.x * k * breit, y, v.z * k * breit * (0.82 + 0.3 * streu(seed, 9, 80)));
	}
	g.computeVertexNormals(); const n = g.attributes.normal;
	for (let i = 0; i < p.count; i++) {
		const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i);
		const fleck = Math.max(0, Math.sin(x * 4.2 + ph[0] * 2) * Math.sin(z * 3.7 + ph[1] * 2) + Math.sin(y * 5.1 + x * 2.3) * 0.5); // Flechtenflecken
		const flechte = Math.min(1, fleck * 1.3) * Math.max(0, ny * 0.9 + 0.25);
		let t = 0.78 + 0.22 * Math.sin(x * 3 + z * 2.2 + ph[2]) + 0.1 * Math.sin(y * 9 + x * 5); // Tönung
		t *= 0.7 + 0.3 * Math.min(1, Math.max(0, ny + 0.6)); // unten dunkler
		const grau = lin(0.52, 0.52, 0.5, t * 1.0), fl = lin(0.62, 0.64, 0.42, t * 1.0), moos = lin(0.3, 0.36, 0.2, 1);
		const unten = Math.max(0, -ny) * 0.6 + Math.max(0, 0.15 - y) * 1.2, wc = mix3(mix3(grau, fl, flechte * 0.75), moos, Math.min(1, unten * 0.7));
		c.push(wc[0], wc[1], wc[2]);
	}
	g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeBoundingSphere(); return g;
}
// Klippe: mehrere Blöcke zu einer Felsgruppe übereinandergelegt (Harzer Granit, Teufelskanzel-Art), insgesamt etwa 3,5 breit und 2,6 hoch (Radius 1 ≙ 2 m)
export function klippeForm(seed, detail) {
	const teile = [], T = new THREE.Matrix4(), S = new THREE.Matrix4(), Rm = new THREE.Matrix4();
	const bl = [[0, 0.0, 0, 1.0, 0.8, 1.05, 0.2], [0.95, -0.05, 0.25, 0.8, 0.68, 0.85, 1.1], [-0.8, -0.1, -0.5, 0.78, 0.7, 0.78, 2.2], [0.1, 0.5, 0.05, 0.75, 0.6, 0.85, 0.6], [-0.2, 0.95, 0.15, 0.55, 0.5, 0.6, 1.9], [0.7, 0.35, -0.7, 0.62, 0.55, 0.6, 3.0]];
	bl.forEach((q, i) => {
		const g = blockForm(seed * 7 + i, detail, 1, 0.8, 0.5); T.makeTranslation(q[0] + (streu(seed, i, 81) - 0.5) * 0.2, q[1] + 0.55, q[2]); S.makeScale(q[3], q[4], q[5]); Rm.makeRotationY(q[6] + seed);
		g.applyMatrix4(T.multiply(Rm).multiply(S)); teile.push(g);
	});
	const m = mergeGeometries(teile); for (const g of teile) g.dispose(); return m;
}
function mergeSimple(liste) {
	let n = 0; for (const g of liste) n += g.attributes.position.count;
	const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
	for (const g of liste) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
	const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('color', new THREE.BufferAttribute(C, 3)); r.computeBoundingSphere(); return r;
}

// ---------- Totholz ----------
// Liegender toter Stamm (Fichte): Länge 1 entlang +y (wird gelegt), Radius 1, leicht verjüngt, Aststummel, silbergrau; Ende heller (Holz)
export function stammForm() {
	const f = new Form(), seiten = 7, seg = 4, rinde = lin(0.58, 0.54, 0.48), silber = lin(0.72, 0.69, 0.64), holz = lin(0.74, 0.66, 0.5), dunkel = lin(0.36, 0.32, 0.27);
	const R = (t, w) => { const r = 1 - 0.38 * t + 0.07 * Math.sin(t * 17 + w * 3) + 0.05 * Math.sin(w * 5 + t * 5); return r; };
	const Q = (t, w) => { const r = R(t, w); return [Math.cos(w) * r, t, Math.sin(w) * r]; };
	for (let k = 0; k < seg; k++) for (let s = 0; s < seiten; s++) {
		const t0 = k / seg, t1 = (k + 1) / seg, w0 = s / seiten * 6.2832, w1 = (s + 1) / seiten * 6.2832, c = mix3(rinde, silber, ((s * 7 + k * 3) % 5) / 5 * 0.8);
		const a = Q(t0, w0), b = Q(t0, w1), d = Q(t1, w0), e = Q(t1, w1), cc = mix3(c, dunkel, streu(s, k, 82) * 0.4);
		f.tri(a, d, b, c, cc, c); f.tri(b, d, e, c, cc, cc);
	}
	for (const [t, y] of [[0, 0], [1, 1]]) for (let s = 0; s < seiten; s++) { const w0 = s / seiten * 6.2832, w1 = (s + 1) / seiten * 6.2832, a = Q(t, w0), b = Q(t, w1); if (t) f.tri([0, y, 0], a, b, holz, holz, holz); else f.tri([0, y, 0], b, a, holz, holz, holz); }
	for (let n = 0; n < 6; n++) { // Aststummel
		const t = 0.1 + streu(n, 1, 83) * 0.8, w = streu(n, 2, 83) * 6.2832, l = 0.5 + streu(n, 3, 83) * 0.9, r = R(t, w) * 0.9, o = [Math.cos(w) * r, t, Math.sin(w) * r], sp = [Math.cos(w) * (r + l), t + 0.08 * l, Math.sin(w) * (r + l)], q = [-Math.sin(w) * 0.1, 0, Math.cos(w) * 0.1];
		f.tri([o[0] - q[0], o[1], o[2] - q[2]], [o[0] + q[0], o[1], o[2] + q[2]], sp, rinde, rinde, silber); f.tri([o[0], o[1] - 0.04, o[2]], [o[0], o[1] + 0.04, o[2]], sp, dunkel, dunkel, silber);
	}
	return f.geo(true);
}
// Baumstumpf: Zylinder mit gezackter Bruchkante (Windwurf/Borkenkäfer) – Höhe 1, Radius 1
export function stumpfForm() {
	const f = new Form(), seiten = 9, rinde = lin(0.5, 0.44, 0.37), silber = lin(0.68, 0.65, 0.6), holz = lin(0.76, 0.68, 0.52), fasern = lin(0.6, 0.5, 0.36);
	const Z = (w, k) => 0.55 + 0.45 * streu(k, Math.floor(w * 3), 84) + 0.25 * Math.sin(w * 3 + k); // Höhe der Kante je Winkel
	const unten = s => [Math.cos(s / seiten * 6.2832) * (1.12 + 0.08 * streu(s, 1, 85)), 0, Math.sin(s / seiten * 6.2832) * (1.12 + 0.08 * streu(s, 1, 85))], oben = s => [Math.cos(s / seiten * 6.2832) * 0.9, Math.min(1, Z(s / seiten * 6.2832, 1)), Math.sin(s / seiten * 6.2832) * 0.9];
	for (let s = 0; s < seiten; s++) {
		const a = unten(s), b = unten(s + 1), c = oben(s), d = oben(s + 1), cu = mix3(rinde, silber, streu(s, 2, 85) * 0.6);
		f.tri(a, c, b, cu, silber, cu); f.tri(b, c, d, cu, silber, silber); f.tri([0, Math.min(1, Z(0, 1)) * 0.82, 0], c, d, holz, fasern, fasern); // Bruchfläche (flach gehalten)
	}
	return f.geo(true);
}
// Wurzelteller: senkrecht stehende Scheibe aus Erde, Wurzeln und Steinen (umgestürzte Fichte). Radius 1, Dicke 0.4, steht auf der Kante
export function wurzelForm() {
	const f = new Form(), erde = lin(0.24, 0.17, 0.11), erdeh = lin(0.34, 0.26, 0.17), wurz = lin(0.3, 0.22, 0.15), steinc = lin(0.45, 0.43, 0.4);
	const seiten = 14, rad = s => 0.88 + 0.16 * streu(s % seiten, 1, 86);
	const pt = (s, dick) => { const w = s / seiten * 6.2832, r = rad(s) * (dick ? 0.82 : 1); return [Math.cos(w) * r, 1 + Math.sin(w) * r * 0.9, dick ? 0.22 : -0.1 + 0.08 * Math.sin(w * 2)]; };
	for (let s = 0; s < seiten; s++) { // Vorderseite: Wurzelfläche
		const a = pt(s, 1), b = pt(s + 1, 1), m = [0, 1, 0.34]; f.tri(m, a, b, erdeh, erde, erde, [0, 0, 1]);
		const a2 = pt(s, 0), b2 = pt(s + 1, 0); f.tri(a2, b2, a, erde, erde, erde); f.tri(b2, b, a, erde, erde, erde);
		f.tri([0, 1, -0.1], b2, a2, erde, erde, erde, [0, 0, -1]);
	}
	for (let n = 0; n < 16; n++) { // Wurzeln, Steine
		const w = streu(n, 1, 87) * 6.2832, r = 0.15 + streu(n, 2, 87) * 0.75, x = Math.cos(w) * r, y = 1 + Math.sin(w) * r * 0.9, l = 0.35 + streu(n, 3, 87) * 0.6, d = streu(n, 4, 87) * 6.2832;
		if (n % 4 === 3) { const s = 0.07 + streu(n, 5, 87) * 0.06; f.tri([x - s, y - s, 0.3], [x + s, y - s, 0.3], [x, y + s, 0.4], steinc, steinc, steinc, [0, 0, 1]); continue; }
		const t = 0.045 - 0.01 * streu(n, 5, 87);
		f.tri([x - Math.sin(d) * t, y + Math.cos(d) * t, 0.28], [x + Math.sin(d) * t, y - Math.cos(d) * t, 0.28], [x + Math.cos(d) * l, y + Math.sin(d) * l, 0.28 + l * 0.9], wurz, wurz, erdeh, [0, 0, 1]);
	}
	return f.geo(true);
}
