// Wernigerode Altstadt (31.12.2026): Baukasten für Fachwerk – Wandrahmen (Frame) mit Kästen/Flächen/Streben in Wandmaß, Fachwerkfelder mit echten Balken,
// Sprossenfenster, Gauben, Blumenkästen und eine Wand-Maschine, die LoD2-Wände in Zonen (Putz / Fachwerk / Stein) mit Balkenköpfen und Fenstern bekleidet.
// Wandmaß: u nach rechts (von außen gesehen), v hoch, w nach außen. Alle Teile gehen in einen Sam (brocken_geo.js), Stoffe aus wernigerode_altstadt_stoffe.js.
import * as THREE from 'three';
import { wandAchsen, newell, imVieleck2, baueDach } from './brocken_geo.js';
import { fen } from './wernigerode_altstadt_wand.js';

export const hex = c => new THREE.Color(c);
const WARM = [0xffd58a, 0xffe6b0, 0xffc070, 0xfff0cf, 0xffb860, 0xffdca0, 0xff9a50, 0xd8e6ff];
const flaeche2 = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const schneideY = (p, h, unten) => { const aus = [], ok = q => unten ? q[1] <= h : q[1] >= h; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], oa = ok(a), ob = ok(b); if (oa) aus.push(a); if (oa !== ob) { const t = (h - a[1]) / (b[1] - a[1]); aus.push([a[0] + (b[0] - a[0]) * t, h]); } } return aus; };
const dedup = p => p.filter((q, i) => { const r = p[(i + 1) % p.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-4; });
export const hash = (a, b = 0, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// Wandrahmen: Ursprung (ox, oy, oz), Normale (nx, nz) nach außen
export class Frame {
	constructor(sam, ox, oy, oz, nx, nz, klein = false) { this.s = sam; this.ox = ox; this.oy = oy; this.oz = oz; const l = Math.hypot(nx, nz); this.nx = nx / l; this.nz = nz / l; this.ex = this.nz; this.ez = -this.nx; this.ry = Math.atan2(-this.ez, this.ex); this.klein = klein; }
	P(u, v, w = 0) { return [this.ox + this.ex * u + this.nx * w, this.oy + v, this.oz + this.ez * u + this.nz * w]; }
	// Kasten von u0..u1, v0..v1, w0..w1
	box(mat, u0, u1, v0, v1, w0, w1, farbe = 0xffffff, rz = 0) {
		if (rz === 0 && this.klein) { this.quad(mat, u0, u1, v0, v1, w1, farbe, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); return; }   // niedrigste Stufe: nur die Vorderfläche
		if (rz === 0 && mat === 'balken' && w1 > w0) { const s = this.s, P = (u, v, w) => this.P(u, v, w), t = w1 - w0; s.vier(mat, P(u0, v0, w1), P(u1, v0, w1), P(u1, v1, w1), P(u0, v1, w1), [u0, v0], [u1, v0], [u1, v1], [u0, v1], farbe);
			if (v1 - v0 >= u1 - u0) { s.vier(mat, P(u0, v0, w0), P(u0, v0, w1), P(u0, v1, w1), P(u0, v1, w0), [0, v0], [t, v0], [t, v1], [0, v1], farbe); s.vier(mat, P(u1, v0, w1), P(u1, v0, w0), P(u1, v1, w0), P(u1, v1, w1), [0, v0], [t, v0], [t, v1], [0, v1], farbe); }
			else { s.vier(mat, P(u0, v1, w1), P(u1, v1, w1), P(u1, v1, w0), P(u0, v1, w0), [u0, 0], [u1, 0], [u1, t], [u0, t], farbe); s.vier(mat, P(u0, v0, w0), P(u1, v0, w0), P(u1, v0, w1), P(u0, v0, w1), [u0, 0], [u1, 0], [u1, t], [u0, t], farbe); } return; }
		const c = this.P((u0 + u1) / 2, (v0 + v1) / 2, (w0 + w1) / 2); return this.s.box(mat, c[0], c[1], c[2], u1 - u0, v1 - v0, w1 - w0, this.ry, farbe, 0, rz); }
	// Fläche in der Wandebene (Normale nach außen), uv in Metern (u, v)
	quad(mat, u0, u1, v0, v1, w, farbe = 0xffffff, uv = null) { const a = uv || [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; this.s.vier(mat, this.P(u0, v0, w), this.P(u1, v0, w), this.P(u1, v1, w), this.P(u0, v1, w), a[0], a[1], a[2], a[3], farbe); }
	// beliebiges Vieleck in (u, v)
	poly(mat, q, w, farbe = 0xffffff) { const gl = mat === 'glas', L = this.glasLit ?? 1.3; const V = q.map(p => new THREE.Vector2(p[0], p[1])); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(V, [])) { const pa = q[a], pb = q[b], pc = q[c]; const k = (pb[0] - pa[0]) * (pc[1] - pa[1]) - (pb[1] - pa[1]) * (pc[0] - pa[0]); const ua = gl ? [L, 0] : pa, ub = gl ? [L, 0] : pb, uc = gl ? [L, 0] : pc, fc = gl ? WARM[0] : farbe; if (k >= 0) this.s.tri(mat, this.P(pa[0], pa[1], w), this.P(pb[0], pb[1], w), this.P(pc[0], pc[1], w), ua, ub, uc, fc); else this.s.tri(mat, this.P(pa[0], pa[1], w), this.P(pc[0], pc[1], w), this.P(pb[0], pb[1], w), ua, uc, ub, fc); } }
	// Strebe/Stab von (u0, v0) nach (u1, v1), Breite b, Tiefe t (ab w0)
	strebe(mat, u0, v0, u1, v1, b, t, w0 = 0, farbe = 0xffffff) {
		if (mat === 'balken' && !this.klein) { const L0 = Math.hypot(u1 - u0, v1 - v0) || 1e-6, du = -(v1 - v0) / L0 * b / 2, dv = (u1 - u0) / L0 * b / 2, w = w0 + t * 0.9; this.s.vier(mat, this.P(u0 - du, v0 - dv, w), this.P(u1 - du, v1 - dv, w), this.P(u1 + du, v1 + dv, w), this.P(u0 + du, v0 + dv, w), [0, 0], [L0, 0], [L0, b], [0, b], farbe); return; }
		const L = Math.hypot(u1 - u0, v1 - v0), a = Math.atan2(v1 - v0, u1 - u0), c = this.P((u0 + u1) / 2, (v0 + v1) / 2, w0 + t / 2); return this.s.box(mat, c[0], c[1], c[2], L, b, t, this.ry, farbe, 0, a); }
	// Kasten in Wandmaß, aber um w0 versetzt und mit Mitte (u, v) – Kurzform für Zierteile
	klotz(mat, u, v, w, du, dv, dw, farbe = 0xffffff) { return this.box(mat, u - du / 2, u + du / 2, v - dv / 2, v + dv / 2, w, w + dw, farbe); }
	// Scheibe (Zylinderstück) in der Wand (Uhr, Wappen, Rosette): Achse nach außen
	scheibe(mat, u, v, w, r, d, farbe = 0xffffff, seg = 20) { if (this.klein) { if (r < 0.16 && mat === 'gold') return; seg = Math.min(seg, 7); } const c = this.P(u, v, w + d / 2); const g = new THREE.CylinderGeometry(r, r, d, seg); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 6.28, uv.getY(i) * d); return this.s.geo(mat, g, this.s.mx(c[0], c[1], c[2], this.ry, Math.PI / 2, 0), farbe); }
	// Glasfläche mit Helligkeit lit (0…1) für die Nacht
	glas(u0, u1, v0, v1, w, lit, col = null) { const c = lit > 0 ? (col ?? WARM[Math.floor(hash(Math.round(this.ox * 5 + u0 * 9), Math.round(v0 * 7), Math.round(this.oz * 3)) * WARM.length)]) : 0xffffff; this.s.vier('glas', this.P(u0, v0, w), this.P(u1, v0, w), this.P(u1, v1, w), this.P(u0, v1, w), [lit, 0], [lit, 0], [lit, 0], [lit, 0], c); }
}

// ---------- Fenster ----------
// o: { rahmen, sprossen: [spalten, zeilen], lit (0…1), bank (Farbe | false), kasten (Blumenkasten: Farbe der Blüten | false), laden (Farbe), bogen: Rundbogen-Kopf, tiefe }
export function fenster(F, u, v, b, h, o = {}) {
	const rah = o.rahmen ?? 0xf1eee6, lit = o.lit ?? 0, t = o.tiefe ?? 0.1;
	if (F.klein) { F.quad('farbe', u - b / 2 - 0.05, u + b / 2 + 0.05, v - 0.05, v + h + 0.05, 0.03, rah); F.glas(u - b / 2, u + b / 2, v, v + h, 0.045, lit); if (o.kasten) F.box('laub', u - b / 2, u + b / 2, v - 0.1, v + 0.12, 0.05, 0.3, o.kasten); return; }
	// schlanke Fassung (Flächen statt Kästen): siehe fen() in wernigerode_altstadt_wand.js
	fen({ frei: () => true, klein: false, F, w: { a: [F.ox, F.oz] }, fenN: 0 }, u, v, b, h, { rahmen: rah, lit, spr: o.sprossen || [2, 2], bank: o.bank, kasten: o.kasten, laden: o.laden, tief: t, form: o.bogen ? 'bogen' : 'rect', gardine: o.gardine });
}

// ---------- Fachwerkfeld ----------
// o: { gefach (Farbe), holz (Farbe), tw (Balkentiefe), st (Ständerbreite), sw (Schwellenhöhe), abst, muster: 'x' | 'k' | 'raute' | 'leer', mitte: Riegelhöhe (0…1) | null, aus: (u0,u1,v0,v1) => true wenn dort Fenster/Tür ist (keine Streben) }
export function fachwerk(F, u0, u1, v0, v1, o = {}) {
	const tw = o.tw ?? 0.12, st = o.st ?? 0.14, sw = o.sw ?? 0.18, hz = o.holz ?? 0x2b2522, gef = o.gefach ?? 0xe8dcc4, H = v1 - v0;
	if (F.klein) { const n = Math.max(1, Math.round((u1 - u0) / (o.abst ?? 1.1))), d = (u1 - u0) / n; for (let i = 0; i < n; i++) fachTile(F, u0 + i * d, u0 + (i + 1) * d, v0, v1, { muster: o.muster || 'leer', holz: hz, tw, st, sw, farbe: gef, sill: o.mitte != null ? v0 + H * o.mitte : null, head: o.mitte != null ? v0 + H * o.mitte + 0.0 : null }); return; }
	F.quad('gefach', u0, u1, v0, v1, 0, gef, [[u0 / 1, v0], [u1, v0], [u1, v1], [u0, v1]]);
	F.box('balken', u0, u1, v0, v0 + sw, 0, tw + 0.03, hz); F.box('balken', u0, u1, v1 - sw, v1, 0, tw + 0.03, hz);
	const n = Math.max(1, Math.round((u1 - u0) / (o.abst ?? 1.1))), d = (u1 - u0) / n;
	for (let i = 0; i <= n; i++) { const x = u0 + i * d; F.box('balken', Math.max(u0, x - st / 2), Math.min(u1, x + st / 2), v0 + sw, v1 - sw, 0, tw, hz); }
	const rm = o.mitte; if (rm != null) F.box('balken', u0, u1, v0 + H * rm - 0.05, v0 + H * rm + 0.05, 0, tw, hz);
	if (o.muster && o.muster !== 'leer' && !F.klein) for (let i = 0; i < n; i++) {
		const a = u0 + i * d + st / 2, b = u0 + (i + 1) * d - st / 2, ya = v0 + sw, yb = v1 - sw;
		if (o.aus && o.aus(a, b, ya, yb)) continue;
		const sb = 0.09, sd = tw * 0.85;
		if (o.muster === 'x') { F.strebe('balken', a, ya, b, yb, sb, sd, 0, hz); F.strebe('balken', a, yb, b, ya, sb, sd, 0, hz); }
		else if (o.muster === 'k') { const s = i % 2 ? 1 : -1, m = s > 0 ? a : b; F.strebe('balken', m, ya, s > 0 ? b : a, ya + (yb - ya) * 0.62, sb, sd, 0, hz); F.strebe('balken', m, yb, s > 0 ? b : a, yb - (yb - ya) * 0.35, sb, sd, 0, hz); }
		else if (o.muster === 'raute') { const m = (a + b) / 2, ym = (ya + yb) / 2; F.strebe('balken', a, ym, m, yb, sb, sd, 0, hz); F.strebe('balken', m, yb, b, ym, sb, sd, 0, hz); F.strebe('balken', b, ym, m, ya, sb, sd, 0, hz); F.strebe('balken', m, ya, a, ym, sb, sd, 0, hz); }
	}
}
// Gitter-Zierfüllung (Zierrauten/„Fächerrosetten“-Ersatz): Rautengitter in einem Feld
export function gitter(F, u0, u1, v0, v1, w, holz, dicht = 0.28, tief = 0.05) {
	if (F.klein) return;
	for (let x = u0 - (v1 - v0); x < u1; x += dicht) { const a = Math.max(u0, x), b = Math.min(u1, x + (v1 - v0)); if (b - a < 0.03) continue; const va = v0 + (a - x), vb = v0 + (b - x); F.strebe('balken', a, va, b, vb, 0.035, tief, w, holz); }
	for (let x = u0; x < u1 + (v1 - v0); x += dicht) { const a = Math.max(u0, x - (v1 - v0)), b = Math.min(u1, x); if (b - a < 0.03) continue; const va = v1 - (a - (x - (v1 - v0))), vb = v1 - (b - (x - (v1 - v0))); F.strebe('balken', a, va, b, vb, 0.035, tief, w, holz); }
}

// ---------- Dachfenster (Gaube) ----------
// Mitte (u, v-Fuß) auf einer Dachfläche der Neigung α; hier als Wandmaß-Gaube über der Traufe: Fenster, zwei Wangen, Satteldach
export function gaube(F, u, v, b, h, o = {}) {
	const fa = o.wand ?? 0xe8dcc4, rah = o.rahmen ?? 0xf1eee6, dach = o.dach ?? 'schiefer', tief = o.tiefe ?? 1.1;
	F.box('gefach', u - b / 2 - 0.1, u + b / 2 + 0.1, v, v + h, 0, 0.12, fa);
	for (const s2 of [-1, 1]) F.box('gefach', s2 < 0 ? u - b / 2 - 0.18 : u + b / 2 + 0.1, s2 < 0 ? u - b / 2 - 0.1 : u + b / 2 + 0.18, v, v + h + 0.1, -tief, 0.0, fa);
	F.box('balken', u - b / 2 - 0.1, u - b / 2 - 0.0, v, v + h, 0, 0.16, o.holz ?? 0x2b2522); F.box('balken', u + b / 2, u + b / 2 + 0.1, v, v + h, 0, 0.16, o.holz ?? 0x2b2522);
	fenster(F, u, v + 0.25, b * 0.8, h - 0.65, { rahmen: rah, lit: o.lit ?? 0, sprossen: [2, 2], bank: false, kasten: o.kasten });
	// Giebeldreieck + Satteldach (zwei Platten)
	const hw = b / 2 + 0.28, ds = 0.7;
	F.poly('gefach', [[u - hw + 0.18, v + h], [u + hw - 0.18, v + h], [u, v + h + ds]], 0.02, fa);
	for (const s of [-1, 1]) { const c = F.P(u + s * hw / 2, v + h + ds / 2 + 0.04, -tief * 0.5); const L = Math.hypot(hw, ds); const g = F.s.box(dach, c[0], c[1], c[2], L, 0.08, tief + 0.3, F.ry, 0xffffff, 0, -s * Math.atan2(ds, hw)); void g; }
}

// ---------- Wand-Maschine für LoD2-Wände ----------
// Zonen: [{ h (Oberkante über Basis), mat: 'putz' | 'stein' | 'gefach', farbe, fach: {…Fachwerk-Optionen} }, …]; fenster: { reihen: [{ v, h, b }], abst, rand, o: Fensteroptionen, tuer? }
export function lodWand(sam, P, ringe, o) {
	let Q = P; { const n = newell(P); let cx = 0, cz = 0; for (const p of P) { cx += p[0]; cz += p[2]; } cx /= P.length; cz /= P.length; const hn = Math.hypot(n[0], n[2]); if (hn > 0.3) { const aussen = ringe.some(r => imVieleckF(cx + n[0] / hn * 0.25, cz + n[2] / hn * 0.25, r)), innen = ringe.some(r => imVieleckF(cx - n[0] / hn * 0.25, cz - n[2] / hn * 0.25, r)); if (aussen && !innen) Q = P.slice().reverse(); } }
	const A = wandAchsen(Q); if (!A) return null;
	const basis = o.basis ?? Math.min(...Q.map(p => p[1]));
	let poly = Q.map(p => [(p[0] - A.ox) * A.ex + (p[2] - A.oz) * A.ez, p[1] - basis]); if (flaeche2(poly) < 0) poly.reverse();
	const us = poly.map(p => p[0]), vs = poly.map(p => p[1]); const umin = Math.min(...us), umax = Math.max(...us), vmin = Math.min(...vs), vmax = Math.max(...vs);
	if (umax - umin < 0.04 || vmax - vmin < 0.2) return null;
	const F = new Frame(sam, A.ox, basis, A.oz, A.nx, A.nz, o.klein);
	const rot = (q, mat, farbe, w = 0) => { const V = q.map(p => new THREE.Vector2(p[0], p[1])); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(V, [])) { const pa = q[a], pb = q[b], pc = q[c]; sam.tri(mat, F.P(pa[0], pa[1], w), F.P(pb[0], pb[1], w), F.P(pc[0], pc[1], w), pa, pb, pc, farbe); } };
	const zoneR = []; let nWin = 0, nTuer = 0;
	const inP = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]].every(q => imVieleck2(q[0], q[1], poly));
	// Fensterraster: erst die Achsen festlegen; Ständer stehen zwischen den Fenstern (Mitte der Achsenfelder), nie quer durch ein Fenster
	const fz = o.fenster; let grid = null;
	if (fz) { const rand = fz.rand ?? 0.9, ab = fz.abst ?? 2.0, nU = Math.floor((umax - umin - 2 * rand) / ab) + 1; if (nU >= 1) { const off = (umax - umin - (nU - 1) * ab) / 2; grid = { nU, ab, off, u: i => umin + off + i * ab }; } }
	const zeile = (v0, v1) => fz && fz.reihen.find(r => r.v >= v0 - 0.01 && r.v + r.h <= v1 + 0.01);
	let v0 = Math.min(0, vmin); const hzG = o.holz ?? 0x2b2522;
	for (const z of o.zonen) {
		const v1 = Math.min(vmax, z.h); if (v1 - v0 < 0.02) { if (v1 >= vmax) break; continue; }
		let q = schneideY(poly, v1, true); q = dedup(schneideY(q, v0, false));
		let kr = z.krag || 0; if (z.h >= 99 && kr) { const spT = spanAt(poly, vmax - 0.08); if (!spT || spT[1] - spT[0] < 0.9 * (umax - umin)) kr = 0; }   // Giebelfeld bleibt zurückgesetzt, ragt nie über die Dachkante
		const Fz = kr ? vor(F, kr) : F; zoneR.push([v0, v1, Fz]);
		if (q.length >= 3) {
			rot(kr ? q.map(p => [Math.abs(p[0] - umin) < 1e-3 ? p[0] - kr : Math.abs(p[0] - umax) < 1e-3 ? p[0] + kr : p[0], p[1]]) : q, z.mat, z.farbe, kr);   // Gehrung: Geschoss reicht um die Ecke
			if (kr > 0) { // Vorkragung: Untersicht (Balkenlage) und seitliche Wangen schließen die versetzte Ebene
				const sp0 = spanAt(poly, v0 + 0.02), sp1 = spanAt(poly, v1 - 0.02);
				if (sp0) { F.box('balken', sp0[0], sp0[1], v0 - 0.02, v0 + 0.05, 0, kr + 0.02, o.holz ?? hzG); }
			}
			if (z.mat === 'gefach' && z.fach) {
				const F = Fz, f = z.fach, tw = f.tw ?? 0.12, st = f.st ?? 0.12, sw = f.sw ?? 0.17, hz = f.holz ?? hzG, row = grid ? zeile(v0, v1) : null;
				const ya = v0 + (z.schwelle !== false ? sw : 0), yb = v1 - (z.raehm === false ? 0 : sw);
				// Schwelle (profiliert: Balken + schmale Leiste darunter) und Rähm über die ganze Breite
				if (z.schwelle !== false) { const sp = spanAt(poly, v0 + 0.01); if (sp) { if (!o.klein) { F.box('balken', sp[0], sp[1], v0, v0 + sw, 0, tw + 0.03, hz); F.box('balken', sp[0] + 0.02, sp[1] - 0.02, v0 - 0.07, v0, 0, tw + 0.09, hz); } } }
				if (z.raehm !== false) { const sp = spanAt(poly, v1 - 0.01); if (sp && !o.klein) F.box('balken', sp[0], sp[1], v1 - sw, v1, 0, tw + 0.03, hz); }
				// Pfosten: Grenzen der Achsenfelder (zwischen den Fenstern) + Enden
				let posts = []; if (grid) { posts.push(umin, umax); for (let k = 0; k <= grid.nU; k++) { const u = grid.u(0) - grid.ab / 2 + k * grid.ab; if (u > umin + 0.35 && u < umax - 0.35) posts.push(u); } } else { const n = Math.max(1, Math.round((umax - umin) / (f.abst ?? 1.3))); for (let i = 0; i <= n; i++) posts.push(umin + i * (umax - umin) / n); }
				posts = [...new Set(posts.map(u => +u.toFixed(3)))].sort((a, b) => a - b);
				const kante = u => Math.min(umax - st / 2, Math.max(umin + st / 2, u));
				if (!o.klein) for (const u of posts) { const vsp = vSpanAt(poly, kante(u)); if (!vsp) continue; const top = Math.min(yb, vsp[1] - 0.04), bot = Math.max(ya, vsp[0]); if (top - bot > 0.3) F.box('balken', kante(u) - st / 2, kante(u) + st / 2, bot, top, 0, tw, hz); }
				// Felder: mit Fenster → Riegel an Brüstung und Sturz, Streben nur unter dem Fenster; ohne Fenster (Ecken, Brandwand) → Fußstreben/Kreuz über die volle Höhe
				for (let i = 0; i + 1 < posts.length; i++) {
					const a = posts[i] + st / 2, b = posts[i + 1] - st / 2, cw = b - a; if (cw < 0.3) continue; const um = (a + b) / 2;
					let wi = -1; if (grid && row) for (let k = 0; k < grid.nU; k++) { const uk = grid.u(k); if (uk > a && uk < b && !(fz.aus && fz.aus(uk, row, k, grid.nU)) && inP(uk - row.b / 2 - 0.1, uk + row.b / 2 + 0.1, row.v - 0.1, row.v + row.h + 0.1)) { wi = k; break; } }
					const sill = wi >= 0 ? row.v - 0.1 : yb, head = wi >= 0 ? row.v + row.h + 0.1 : yb;
					if (!inP(a, b, ya + 0.02, yb - 0.02)) { if (!inP(a, b, ya + 0.02, Math.min(yb - 0.02, sill))) continue; }
					const mu = f.muster || 'leer';
					if (o.klein) { fachTile(F, a - st / 2, b + st / 2, v0, v1, { muster: mu, sill: wi >= 0 ? sill : null, head: wi >= 0 ? head : null, holz: hz, tw, st, sw, farbe: z.farbe, gefachFarbe: 0xffffff, ohneQuad: true }); continue; }
					if (wi >= 0) { F.box('balken', a - st / 2, b + st / 2, sill - 0.05, sill + 0.05, 0, tw * 0.9, hz); F.box('balken', a - st / 2, b + st / 2, head - 0.05, head + 0.05, 0, tw * 0.9, hz); }
					if (mu === 'leer') continue; const sb = f.sb ?? 0.08, sd = tw * 0.8;
					const y0 = ya, y1 = wi >= 0 ? sill - 0.05 : yb; if (y1 - y0 < 0.45) continue;
					if (mu === 'x' || (wi >= 0 && mu === 'k' && (i % 2))) { F.strebe('balken', a, y0, b, y1, sb, sd, 0, hz); F.strebe('balken', a, y1, b, y0, sb, sd, 0, hz); }
					else if (mu === 'k') { const s = i % 2 ? 1 : -1; F.strebe('balken', s > 0 ? a : b, y0, s > 0 ? b : a, y0 + (y1 - y0) * 0.7, sb, sd, 0, hz); if (wi < 0) F.strebe('balken', s > 0 ? a : b, y1, s > 0 ? b : a, y1 - (y1 - y0) * 0.4, sb, sd, 0, hz); }
				}
			}
		}
		v0 = v1; if (v1 >= vmax) break;
	}
	// Fundamentstreifen bis unter das Gelände
	{ const sp = spanAt(poly, 0.05); if (sp && o.fuss !== false) F.quad(o.zonen[0].mat, sp[0], sp[1], -1.4, 0.02, 0.0, o.zonen[0].farbe); }
	// Balkenköpfe/Kragbänder an den Zonengrenzen (Vorkragung je Geschoss): Balken + Füllhölzer + Knaggen
	if (o.kragen) for (const kv of o.kragen) { const sp = spanAt(poly, kv + 0.05); if (!sp) continue; const hz = o.holz ?? hzG;
		F.box('balken', sp[0] - 0.05, sp[1] + 0.05, kv - 0.16, kv + 0.06, 0, 0.34, hz);
		if (!F.klein) { F.box('balken', sp[0] + 0.02, sp[1] - 0.02, kv - 0.26, kv - 0.16, 0, 0.3, hz); const n = Math.floor((sp[1] - sp[0]) / 1.2); for (let i = 0; i < n; i++) { const x = sp[0] + (i + 0.5) * (sp[1] - sp[0]) / n; F.box('balken', x - 0.07, x + 0.07, kv - 0.55, kv - 0.26, 0.02, 0.3, hz); F.box('balken', x + 0.3 - 0.03, x + 0.3 + 0.03, kv - 0.26, kv - 0.2, 0.0, 0.26, hz); } } }
	// Fenster (auf dem Raster), in der Ebene des jeweiligen Geschosses (Vorkragung)
	const fzAt = v => { for (const [a, b, Fq] of zoneR) if (v >= a - 0.01 && v < b) return Fq; return F; };
	if (grid) for (const [ri, r] of fz.reihen.entries()) for (let i = 0; i < grid.nU; i++) {
		const u = grid.u(i); if (fz.aus && fz.aus(u, r, i, grid.nU)) continue;
		if (inP(u - r.b / 2 - 0.15, u + r.b / 2 + 0.15, r.v - 0.2, r.v + r.h + 0.15)) { nWin++; fenster(fzAt(r.v + 0.1), u, r.v, r.b, r.h, { ...(fz.o || {}), lit: fz.licht === 0 ? 0 : (hash(Math.round(A.ox * 3 + u * 7), Math.round(r.v * 5), ri) < (fz.licht ?? 0.55) ? 0.25 + hash(i, ri, 9) * 0.75 : 0), kasten: r.kasten ? (hash(i, ri, 3) < 0.5 ? 0xc92a2a : 0xe46a8a) : (fz.o?.kasten || false) }); }
	}
	// Tür (Seiten-/Rückwand): Rahmen, Blatt, Oberlicht, Stufe
	if (o.tuer && umax - umin > 2.2) { const tu = umin + (umax - umin) * (o.tuer.u ?? 0.3), tw = 0.55; if (inP(tu - tw - 0.1, tu + tw + 0.1, 0.05, 2.5)) { nTuer++;
		F.box('stein', tu - tw - 0.12, tu - tw, 0, 2.35, 0, 0.16, 0xcfc3a3); F.box('stein', tu + tw, tu + tw + 0.12, 0, 2.35, 0, 0.16, 0xcfc3a3); F.box('stein', tu - tw - 0.12, tu + tw + 0.12, 2.25, 2.4, 0, 0.18, 0xcfc3a3); F.box('stein', tu - tw - 0.2, tu + tw + 0.2, -0.05, 0.12, 0, 0.45, 0xbdb299);
		F.poly('balken', [[tu - tw, 0.12], [tu + tw, 0.12], [tu + tw, 2.25], [tu - tw, 2.25]], 0.1, o.tuer.farbe ?? 0x5a3a26); F.box('eisen', tu + tw - 0.2, tu + tw - 0.14, 1.0, 1.1, 0.1, 0.18); F.quad('glas', tu - tw + 0.12, tu + tw - 0.12, 1.55, 2.1, 0.115, 0xffffff, [[0.3, 0], [0.3, 0], [0.3, 0], [0.3, 0]]); } }
	return { F, poly, umin, umax, vmin, vmax, A, grid, laenge: umax - umin, nWin, nTuer };
}
const imVieleckF = (x, z, p) => { let d = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) d = !d; return d; };
// waagerechte Ausdehnung des Wandvielecks in Höhe v
export function vSpanAt(poly, u) { const ys = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if ((a[0] > u) !== (b[0] > u)) ys.push(a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0])); } if (ys.length < 2) return null; return [Math.min(...ys), Math.max(...ys)]; }
export function spanAt(poly, v) { const xs = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if ((a[1] > v) !== (b[1] > v)) xs.push(a[0] + (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1])); } if (xs.length < 2) return null; return [Math.min(...xs), Math.max(...xs)]; }

// Dachfläche aus LoD2 (Vieleck in Welt) mit Material; uv nach Weltmetern
export function dachFlaeche(sam, P, mat, farbe = 0xffffff) { baueDach(sam, P, mat, farbe); }
export { newell, imVieleck2, wandAchsen, baueDach };

// Ebene Dachfläche (konvexes Vieleck [[x, y, z], …]) mit uv in Metern der Fläche (längs der ersten Kante / quer dazu), Normale nach oben
export function ebene(sam, mat, pts, farbe = 0xffffff) {
	let P = pts; const nn = newell(P); if (nn[1] < 0) { P = pts.slice().reverse(); nn[0] = -nn[0]; nn[1] = -nn[1]; nn[2] = -nn[2]; } if (nn[1] < 0.08) return;
	const n = new THREE.Vector3(nn[0], nn[1], nn[2]), t1 = new THREE.Vector3(P[1][0] - P[0][0], 0, P[1][2] - P[0][2]); if (t1.lengthSq() < 1e-6) t1.set(1, 0, 0); t1.normalize(); const t2 = new THREE.Vector3().crossVectors(n, t1);
	const o = new THREE.Vector3(...P[0]), uv = p => { const d = new THREE.Vector3(...p).sub(o); return [d.dot(t1), d.dot(t2)]; };
	const V = P.map(p => new THREE.Vector2(p[0], p[2]));
	for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(V, [])) { let A = P[a], B = P[b], C = P[c]; const k = (B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]); if (k > 0) [B, C] = [C, B]; sam.tri(mat, A, B, C, uv(A), uv(B), uv(C), farbe); }
}
// Hilfsfunktion: Frame verschoben um d nach außen
export const vor = (F, d) => new Frame(F.s, F.ox + F.nx * d, F.oy, F.oz + F.nz * d, F.nx, F.nz, F.klein);

// Geschosszonen: Sockelzone [h, mat, farbe] + n gleiche Fachwerkgeschosse (je mit eigener Schwelle/Rähm) darüber
export function geschosse(sockel, stock, n, mat, farbe, fach, oben = null, krag = 0) { const z = [{ h: sockel[0], mat: sockel[1], farbe: sockel[2] }]; for (let k = 1; k <= n; k++) z.push({ h: sockel[0] + k * stock, mat, farbe, fach, krag: k * krag }); z.push(oben ? { h: 99, krag: (n + 1) * krag, ...oben } : { h: 99, mat, farbe, fach, krag: n * krag }); return z; }

// Gemaltes Fachwerkfeld (Minimal-Stufe): Atlaszelle je Muster; opt.ohneQuad = Wandfläche liegt schon darunter (nur Balkenfeld darüber, mit Gefachfarbe)
export function fachTile(F, u0, u1, v0, v1, o) {
	const A = F.s.S.fachAtlas, cw = u1 - u0, ch = v1 - v0; if (!A || cw < 0.2 || ch < 0.2) return;
	const hz = '#' + new THREE.Color(o.holz ?? 0x2b2522).getHexString(), sillF = o.sill != null ? Math.round(Math.max(0, Math.min(1, (o.sill - v0) / ch)) * 20) : -1, headF = o.head != null ? Math.round(Math.max(0, Math.min(1, (o.head - v0) / ch)) * 20) : -1;
	const key = [o.muster, sillF, headF, hz, Math.round(cw * 4), Math.round(ch * 4)].join('|');
	const uv = A.zelle(key, (x, s) => {
		x.fillStyle = '#f7f3ea'; x.fillRect(0, 0, s, s); x.fillStyle = hz; const bw = Math.min(0.17 * s, Math.max(3, (o.st ?? 0.13) / cw * s)), bh = Math.min(0.17 * s, Math.max(3, (o.sw ?? 0.17) / ch * s)), tb = Math.max(2.5, 0.09 / Math.max(cw, ch) * s);
		x.fillRect(0, 0, bw, s); x.fillRect(s - bw, 0, bw, s); x.fillRect(0, 0, s, bh); x.fillRect(0, s - bh, s, bh);
		const yS = sillF >= 0 ? s - sillF / 20 * s : null, yH = headF >= 0 ? s - headF / 20 * s : null;
		if (yS != null) { x.fillRect(0, yS - tb / 2, s, tb); x.fillRect(0, yH - tb / 2, s, tb); }
		x.strokeStyle = hz; x.lineWidth = tb; const y0 = s - bh, y1 = yS != null ? yS : bh;
		if (o.muster === 'x' && y0 - y1 > 14) { x.beginPath(); x.moveTo(bw, y0); x.lineTo(s - bw, y1); x.moveTo(bw, y1); x.lineTo(s - bw, y0); x.stroke(); }
		else if (o.muster === 'k' && y0 - y1 > 14) { x.beginPath(); x.moveTo(bw, y0); x.lineTo(s - bw, y0 - (y0 - y1) * 0.7); x.stroke(); }
	});
	F.s.vier('fachK', F.P(u0, v0, 0.01), F.P(u1, v0, 0.01), F.P(u1, v1, 0.01), F.P(u0, v1, 0.01), [uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]], o.farbe ?? 0xffffff);
}
