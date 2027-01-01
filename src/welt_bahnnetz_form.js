// Bahnnetz (31.12.2026): Geometrie-Sammler und Bauteile für Gleis, Schwellen, Schienen, Signale, Tafeln. Leichter als Sam (brocken_geo.js): schreibt direkt in Zahlenfelder,
// ein Gitter je Stoffname. Normalen aus der Reihenfolge der Ecken (Stoffe sind doppelseitig: Beleuchtung stimmt von beiden Seiten).
// Maße nach Regelwerk: Schiene UIC 60 (Kopf 72 mm breit, 172 mm hoch, Fuß 150 mm), Schwelle B 70 (2,6 × 0,3 × 0,21 m, Abstand 0,6 m), Holzschwelle 2,6 (Normalspur) bzw. 1,8 m (Schmalspur) × 0,26 × 0,16 m, Schotterkrone 3,5 m.
import * as THREE from 'three';

export class Netz {
	constructor() { this.m = {}; this.n = 0; }
	_g(mat) { return this.m[mat] || (this.m[mat] = { p: [], c: [], u: [], n: [], i: 0 }); }
	// Viereck a-b-c-d (gegen den Uhrzeigersinn von vorn gesehen), Eckfarbe col = [r, g, b] (0–1), uv je Ecke optional
	quad(mat, a, b, c, d, col, uv) {
		const g = this._g(mat);
		let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
		const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
		g.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
		for (let k = 0; k < 6; k++) { g.n.push(nx, ny, nz); g.c.push(col[0], col[1], col[2]); }
		if (uv) g.u.push(uv[0][0], uv[0][1], uv[1][0], uv[1][1], uv[2][0], uv[2][1], uv[0][0], uv[0][1], uv[2][0], uv[2][1], uv[3][0], uv[3][1]);
		else g.u.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
		this.n += 2;
	}
	tri(mat, a, b, c, col) {
		const g = this._g(mat);
		let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
		const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
		g.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
		for (let k = 0; k < 3; k++) { g.n.push(nx, ny, nz); g.c.push(col[0], col[1], col[2]); g.u.push(0, 0); }
		this.n += 1;
	}
	// Kasten ohne Boden. (cx, cy, cz) = Mitte; hl = halbe Länge längs (ux, uz), hw = halbe Breite quer, hh = halbe Höhe; ohne Deckel: oben = false
	box(mat, cx, cy, cz, hl, hw, hh, ux, uz, col, oben = true, boden = false) {
		const sx = -uz, sz = ux, y0 = cy - hh, y1 = cy + hh;
		const P = (a, b, y) => [cx + ux * hl * a + sx * hw * b, y, cz + uz * hl * a + sz * hw * b];
		const a0 = P(-1, -1, y0), b0 = P(1, -1, y0), c0 = P(1, 1, y0), d0 = P(-1, 1, y0), a1 = P(-1, -1, y1), b1 = P(1, -1, y1), c1 = P(1, 1, y1), d1 = P(-1, 1, y1);
		this.quad(mat, a0, b0, b1, a1, col); this.quad(mat, b0, c0, c1, b1, col); this.quad(mat, c0, d0, d1, c1, col); this.quad(mat, d0, a0, a1, d1, col);
		if (oben) this.quad(mat, a1, b1, c1, d1, col);
		if (boden) this.quad(mat, a0, d0, c0, b0, col);
	}
	// senkrechter Zylinder (Stange): Mitte (x, z), von y0 bis y0 + h, Radius r, seg Seiten
	zyl(mat, x, y0, z, r, h, seg, col) {
		for (let k = 0; k < seg; k++) {
			const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2, p0 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r];
			this.quad(mat, [p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y0 + h, p1[1]], [p0[0], y0 + h, p0[1]], col);
		}
	}
	// Streifen längs eines Linienzugs mit Querschnitt [[seitlich, hoch], …] (Rohdaten pts: [x, y, z]); Fläche je Teilstück ein Viereck; uvMass: Meter je Bildkachel
	band(mat, pts, profil, col, uvMass = 1, von = 0, bis = pts.length - 1, farbeFn = null) {
		const n = pts.length; let lauf = 0;
		for (let i = 0; i < von; i++) lauf += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][2] - pts[i][2]);
		const Q = [];
		for (let i = Math.max(0, von); i <= Math.min(n - 1, bis); i++) {
			const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dz = b[2] - a[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
			Q.push(profil.map(([s, h]) => [pts[i][0] - dz * s, pts[i][1] + h, pts[i][2] + dx * s]));
		}
		for (let i = 0; i < Q.length - 1; i++) {
			const l0 = lauf / uvMass; lauf += Math.hypot(pts[von + i + 1][0] - pts[von + i][0], pts[von + i + 1][2] - pts[von + i][2]); const l1 = lauf / uvMass;
			const c = farbeFn ? farbeFn(von + i) : col;
			for (let k = 0; k < profil.length - 1; k++) {
				const s0 = profil[k][0] / uvMass, s1 = profil[k + 1][0] / uvMass;
				this.quad(mat, Q[i][k], Q[i + 1][k], Q[i + 1][k + 1], Q[i][k + 1], c, [[s0, l0], [s0, l1], [s1, l1], [s1, l0]]);
			}
		}
	}
	geometrien() {
		const r = {};
		for (const [mat, g] of Object.entries(this.m)) {
			if (!g.p.length) continue;
			const geo = new THREE.BufferGeometry();
			geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3));
			geo.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2));
			geo.computeBoundingSphere(); r[mat] = geo;
		}
		return r;
	}
}

export const hex = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
export const rnd = (a, b, k = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
const mulc = (c, f) => [c[0] * f, c[1] * f, c[2] * f];

// Schienenquerschnitt UIC 60 (Mitte = 0, Fußunterkante = 0): [seitlich, hoch]
const SCHIENE = [[-0.075, 0], [0.075, 0], [0.075, 0.02], [0.017, 0.04], [0.017, 0.13], [0.036, 0.145], [0.036, 0.172], [-0.036, 0.172], [-0.036, 0.145], [-0.017, 0.13], [-0.017, 0.04], [-0.075, 0.02], [-0.075, 0]];
export const SCHIENE_HOEHE = 0.172;

// Zwei Schienen (Steg rostig-dunkel, Kopf blank) auf Punkten pts [x, y, z] (y = Schotterkrone); sw0 = Schwellenoberkante über Krone. Unterbrechungen: aus[i] = true → Teilstück i weglassen
export function schienen(netz, pts, halb, von, bis, aus) {
	const steg = hex(0x5b5047), kopf = hex(0xb4b1a9), fuss = hex(0x4a423b);
	for (const sg of [-1, 1]) {
		const q = pts.map(p => [p[0], p[1] + 0.04, p[2]]);
		const prof = SCHIENE.map(([s, h]) => [sg * halb + s, h]);
		for (let i = von; i < bis; i++) {
			if (aus && aus[i]) continue;
			const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], c = pts[i], d = pts[i + 1], e = pts[Math.min(pts.length - 1, i + 2)];
			const fr = (p0, p1, y) => { let dx = p1[0] - p0[0], dz = p1[2] - p0[2]; const l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
			const t0 = fr(a, d), t1 = fr(c, e);
			const P0 = prof.map(([s, h]) => [c[0] - t0[1] * s, c[1] + 0.04 + h, c[2] + t0[0] * s]), P1 = prof.map(([s, h]) => [d[0] - t1[1] * s, d[1] + 0.04 + h, d[2] + t1[0] * s]);
			for (let k = 0; k < prof.length - 1; k++) {
				const farbe = k === 6 ? kopf : k < 2 || k > 9 ? fuss : steg;
				netz.quad('stahl', P0[k], P1[k], P1[k + 1], P0[k + 1], farbe);
			}
		}
	}
}

// Schwelle quer zum Gleis bei (x, y, z), Längsrichtung des Gleises (tx, tz). beton: B 70, sonst Holz
export function schwelle(netz, x, y, z, tx, tz, spur, beton, k) {
	const lang = beton ? 2.6 : (spur > 1200 ? 2.6 : 1.8), breit = beton ? 0.30 : 0.25, hoch = beton ? 0.21 : 0.16;
	let col;
	if (beton) { const v = 0.52 + rnd(k, 3) * 0.06; col = [v, v * 0.985, v * 0.95]; }
	else { const v = 0.20 + rnd(k, 5) * 0.12; col = [v * 1.05, v * 0.88, v * 0.74]; }
	netz.box('beton', x, y + 0.02 - hoch / 2, z, lang / 2, breit / 2, hoch / 2, -tz, tx, col, true);   // Längsachse der Schwelle quer zum Gleis: (−tz, tx)
}

// Hauptsignal Ks (Mast, Mastschild, Kopf mit zwei Lichtern oben und rotem unten); (x, z) am Mastfuß, Blick (fx, fz) = Richtung zum Zug hin (Lichter weisen dem Zug entgegen)
export function signal(netz, x, y, z, fx, fz, zeigt = 'rot') {
	const sx = -fz, sz = fx, mast = hex(0x7d8084);
	netz.box('stahl', x, y + 2.0, z, 0.07, 0.07, 2.0, fx, fz, mast);
	netz.box('stahl', x, y + 1.2, z, 0.015, 0.34, 0.2, fx, fz, hex(0xe8e8e6));            // Mastschild weiß mit rotem Rand
	netz.box('stahl', x + fx * 0.02, y + 1.2, z + fz * 0.02, 0.012, 0.28, 0.14, fx, fz, hex(0xc0242a));
	netz.box('stahl', x + fx * 0.04, y + 1.2, z + fz * 0.04, 0.012, 0.24, 0.1, fx, fz, hex(0xe8e8e6));
	netz.box('stahl', x + fx * 0.12, y + 3.6, z + fz * 0.12, 0.08, 0.26, 0.55, fx, fz, hex(0x1b1d20));   // Kopfplatte schwarz
	const lampe = (h, c) => netz.box('stahl', x + fx * 0.22, y + h, z + fz * 0.22, 0.012, 0.09, 0.09, fx, fz, hex(c));
	lampe(3.95, 0x2a2e2a); lampe(3.65, 0x2a2e2a); lampe(3.3, zeigt === 'rot' ? 0x8c1a1e : 0x2a2e2a);
}

// Andreaskreuz (rot-weiß) und Pfosten: (x, z) am Mastfuß, Vorderseite blickt in Richtung (fx, fz), Mittelhöhe h
export function andreaskreuz(netz, x, y, z, fx, fz, h = 2.45) {
	netz.box('stahl', x, y + h / 2, z, 0.04, 0.04, h / 2, fx, fz, hex(0xc9cbcc));
	const w = 1.26, sx = -fz, sz = fx;
	for (const sg of [-1, 1]) {   // zwei gekreuzte Balken (rot außen, weiß innen), um 45° gegeneinander
		const a = sg * Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
		for (const [dick, col, vor] of [[0.2, 0xb8262c, 0.045], [0.14, 0xeceae4, 0.058]]) {
			// Balken in der Tafelebene (Quer-Achse s, Höhe y): Richtung (ca, sa) → eine Lage aus einem schmalen Quader mit Drehung in der Ebene: über vier Ecken gelegt
			const lx = ca * w / 2, ly = sa * w / 2, nx = -sa * dick / 2, ny = ca * dick / 2;
			const P = (u, v) => [x + sx * (u) + fx * vor, y + h + v, z + sz * (u) + fz * vor];
			const A = P(-lx - nx, -ly - ny), B = P(lx - nx, ly - ny), C = P(lx + nx, ly + ny), D = P(-lx + nx, -ly + ny);
			netz.quad('stahl', A, B, C, D, hex(col));
			const hinten = (p) => [p[0] - fx * (vor * 2 - 0.02), p[1], p[2] - fz * (vor * 2 - 0.02)];
			netz.quad('stahl', hinten(D), hinten(C), hinten(B), hinten(A), hex(col === 0xeceae4 ? 0xb9b9b5 : 0x8f8f8f));
		}
	}
}

// Kilometertafel: weißer Schild auf Betonpfosten (Zahl wird als Strichbild aus Kästchen gesetzt: nur Pegel, nicht Schrift) – hier nur Pfosten und Tafel
export function kmTafel(netz, x, y, z, fx, fz) {
	netz.box('stahl', x, y + 0.55, z, 0.06, 0.06, 0.55, fx, fz, hex(0xaaa89f));
	netz.box('stahl', x + fx * 0.05, y + 1.2, z + fz * 0.05, 0.012, 0.22, 0.2, fx, fz, hex(0xe9e6dd));
	netz.box('stahl', x + fx * 0.062, y + 1.2, z + fz * 0.062, 0.006, 0.17, 0.02, fx, fz, hex(0x2a2a2a));
	netz.box('stahl', x + fx * 0.062, y + 1.28, z + fz * 0.062, 0.006, 0.03, 0.1, fx, fz, hex(0x2a2a2a));
}

// Kabelschacht: flacher Betondeckel neben dem Gleis
export function kabelschacht(netz, x, y, z, tx, tz) {
	netz.box('beton', x, y + 0.04, z, 0.5, 0.35, 0.05, tx, tz, hex(0x8c8a85));
	netz.box('beton', x, y + 0.02, z, 0.55, 0.4, 0.03, tx, tz, hex(0x6f6d68));
}
export { mulc };
