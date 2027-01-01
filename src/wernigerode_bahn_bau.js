// Wernigerode, Paket „bahn“: gemeinsame Bauhilfen – Wand mit echten Öffnungen (Löcher im Mauerwerk, Laibungen, Glas, Rahmen, Türen), Bänder (Sockel, Gesims, Lisenen),
// Schornstein, Laterne, Bank. Wand-Koordinaten: u = waagerecht von außen gesehen nach rechts (ab dem kleinsten u), y = Höhe, ab = Abstand nach außen (wie brocken_geo.js).
import * as THREE from 'three';
import { wandAchsen, newell, imVieleck2, baueDach } from './brocken_geo.js';

const PI = Math.PI;
// gemeinsamer Zustand des Pakets (setzt baue() in wernigerode_bahn.js)
export const ST = { S: null, W: null, c: null, hy: null, klein: false, M: null, D: null, platten: [], dampf: [], dampfMesh: null, zuege: null };

export const fl2 = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const schneideY = (p, h, unten) => { const aus = [], ok = q => unten ? q[1] <= h : q[1] >= h; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], oa = ok(a), ob = ok(b); if (oa) aus.push(a); if (oa !== ob) { const t = (h - a[1]) / (b[1] - a[1]); aus.push([a[0] + (b[0] - a[0]) * t, h]); } } return aus; };
const dedup = p => p.filter((q, i) => { const r = p[(i + 1) % p.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-4; });
export const zuWelt = (A, u, y, ab = 0) => [A.ox + A.ex * u + A.nx * ab, y, A.oz + A.ez * u + A.nz * ab];
// Punkt im Vieleck (flach [x, z, …])
export const imPoly2 = (x, z, p) => { let d = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) d = !d; return d; };
// Hauptachse eines Grundrisses (flach [x, z, …]): Mitte, Drehwinkel ang, Länge a, Breite b
export function rechteck(f) {
	let mx = 0, mz = 0; const n = f.length / 2; for (let i = 0; i < f.length; i += 2) { mx += f[i]; mz += f[i + 1]; } mx /= n; mz /= n;
	let sxx = 0, sxz = 0, szz = 0; for (let i = 0; i < f.length; i += 2) { const dx = f[i] - mx, dz = f[i + 1] - mz; sxx += dx * dx; sxz += dx * dz; szz += dz * dz; }
	const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz), c = Math.cos(ang), s = Math.sin(ang); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
	for (let i = 0; i < f.length; i += 2) { const dx = f[i] - mx, dz = f[i + 1] - mz, u = dx * c + dz * s, v = -dx * s + dz * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
	return { winkel: ang, x: mx + c * (u0 + u1) / 2 - s * (v0 + v1) / 2, z: mz + s * (u0 + u1) / 2 + c * (v0 + v1) / 2, ang, c, s, a: u1 - u0, b: v1 - v0 };
}
export const hoeheAn = (x, z) => ST.hy(x, z);

// Glas je Fenster einzeln verschieden (nachts warm, kühl, dunkel): Zufall aus der Lage → für alle Mitspieler gleich
export function glasWahl(x, z, y, dunkel = 0.45) {
	const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233 + y * 37.719) * 43758.5453) % 1;
	return h < dunkel ? 'glasC' : h < dunkel + (1 - dunkel) * 0.55 ? 'glasA' : 'glasB';   // nachts warm, kühl, dunkel gemischt
}

// ---------- Form einer Öffnung als Vieleck (u, y), gegen den Uhrzeigersinn, konvex ----------
export function oeffPoly(op) {
	const u0 = op.u0, u1 = u0 + op.w, y0 = op.y0, y1 = y0 + op.h, wm = op.w / 2, um = u0 + wm, n = op.n || (ST.klein ? 6 : 12);
	if (!op.bogen) return [[u0, y0], [u1, y0], [u1, y1], [u0, y1]];
	const pts = [[u0, y0], [u1, y0]];
	if (op.bogen === 'rund') { const ys = y1 - wm; pts.push([u1, ys]); for (let i = 1; i < n; i++) { const a = PI * i / n; pts.push([um + Math.cos(a) * wm, ys + Math.sin(a) * wm]); } pts.push([u0, ys]); }
	else if (op.bogen === 'stich') { const rise = Math.min(op.w * 0.22, op.h * 0.4), ys = y1 - rise, R = (wm * wm + rise * rise) / (2 * rise), yc = ys + rise - R; pts.push([u1, ys]); for (let k = 1; k < n; k++) { const x = u1 - op.w * k / n; pts.push([x, yc + Math.sqrt(R * R - (x - um) * (x - um))]); } pts.push([u0, ys]); }
	else { // spitz: zwei Kreisbögen mit Radius R (Standard 0,95·w), Spitze mittig
		const R = op.R || op.w * 0.95, tm = Math.acos((R - wm) / R), ys = y1 - R * Math.sin(tm), m = Math.max(4, n >> 1); pts.push([u1, ys]);
		for (let k = 1; k <= m; k++) { const t = tm * k / m; pts.push([u1 - R + R * Math.cos(t), ys + R * Math.sin(t)]); }
		for (let k = m - 1; k >= 0; k--) { const t = tm * k / m; pts.push([u0 + R - R * Math.cos(t), ys + R * Math.sin(t)]); }
	}
	return pts;
}
function flachMitLoch(sam, A, q, loecher, stoff, farbe) {
	const V = q.map(p => new THREE.Vector2(p[0], p[1])), H = loecher.map(l => l.map(p => new THREE.Vector2(p[0], p[1]))), alle = q.concat(...loecher);
	for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(V, H)) { const pa = alle[a], pb = alle[b], pc = alle[c]; sam.tri(stoff, zuWelt(A, pa[0], pa[1]), zuWelt(A, pb[0], pb[1]), zuWelt(A, pc[0], pc[1]), [pa[0], pa[1]], [pb[0], pb[1]], [pc[0], pc[1]], farbe); }
}
// Laibung: Streifen entlang des Lochrands, t tief in die Wand
function laibung(sam, A, pts, t, stoff, farbe, ohneBoden) {
	for (let i = ohneBoden ? 1 : 0; i < pts.length; i++) {
		const p = pts[i], q = pts[(i + 1) % pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-4) continue;
		sam.vier(stoff, zuWelt(A, p[0], p[1], 0), zuWelt(A, q[0], q[1], 0), zuWelt(A, q[0], q[1], -t), zuWelt(A, p[0], p[1], -t), [0, 0], [l, 0], [l, t], [0, t], farbe);
	}
}
// Fan aus Mittelpunkt (konvexes Vieleck) in Tiefe ab
function faecher(sam, A, pts, ab, stoff, farbe, norm = null) {
	let cu = 0, cy = 0; for (const p of pts) { cu += p[0]; cy += p[1]; } cu /= pts.length; cy /= pts.length; const C = zuWelt(A, cu, cy, ab), uv = p => norm ? [(p[0] - norm.u0) / norm.w, (p[1] - norm.y0) / norm.h] : [p[0], p[1]];
	for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; sam.tri(stoff, C, zuWelt(A, p[0], p[1], ab), zuWelt(A, q[0], q[1], ab), uv([cu, cy]), uv(p), uv(q), farbe); }
}
// Kasten in Wandmaß: u0..u1 (Breite), y0..y1, ab0..ab1 (Abstand nach außen)
export function kastenU(sam, A, mat, u0, u1, y0, y1, ab0, ab1, farbe = 0xffffff) {
	const m = zuWelt(A, (u0 + u1) / 2, (y0 + y1) / 2, (ab0 + ab1) / 2);
	return sam.box(mat, m[0], m[1], m[2], u1 - u0, y1 - y0, ab1 - ab0, Math.atan2(A.nx, A.nz), farbe);
}
export const bandU = (sam, A, mat, u0, u1, y0, y1, vor, farbe = 0xffffff, ein = 0) => kastenU(sam, A, mat, u0, u1, y0, y1, -ein, vor, farbe);

// ---------- Einzelheiten einer Öffnung (in D): Glas, Rahmen, Sprossen, Bank, Sturz, Tür ----------
function oeffDetail(D, A, op, pts) {
	const t = op.tiefe ?? 0.25, u0 = op.u0, u1 = u0 + op.w, y0 = op.y0, y1 = y0 + op.h, um = (u0 + u1) / 2, ym = (y0 + y1) / 2, ry = Math.atan2(A.nx, A.nz);
	const NORM = { u0, y0, w: op.w, h: op.h }, wp = zuWelt(A, um, ym, 0), art = op.art || 'fenster', rf = op.rahmen ?? 0xe9e6dc, klein = ST.klein;
	if (art === 'durchgang') return;
	const glas = op.glas || glasWahl(wp[0], wp[2], wp[1], op.dunkel ?? 0.45);
	if (klein) { // kleine Stufe: nur aufgesetzt, ohne Tiefe
		if (art === 'tor') { faecher(D, A, pts, 0.03, op.stoff || 'rolltor', op.farbe ?? 0xffffff); return; }
		if (art === 'tuer') { faecher(D, A, pts, 0.03, 'farbe', op.tuer ?? 0x4a2f1f); return; }
		const pad = 0.05, big = pts.map(p => [p[0] + (p[0] < um ? -pad : pad), p[1] + (p[1] < ym ? -pad : pad)]); faecher(D, A, big, 0.012, 'farbe', rf); faecher(D, A, pts, 0.026, art === 'luke' ? 'farbe' : glas, art === 'luke' ? (op.dunkel2 ?? 0x15161a) : 0xffffff, art === 'luke' ? null : NORM); return;
	}
	if (art === 'luke') { faecher(D, A, pts, -t + 0.03, 'farbe', op.dunkel2 ?? 0x15161a); return; }
	if (art === 'tor') { // Rolltor: Blatt ganz in der Öffnung, leicht zurück; Führungsschienen seitlich
		faecher(D, A, pts, -0.25, op.stoff || 'rolltor', op.farbe ?? 0xffffff);
		kastenU(D, A, 'farbe', u0 - 0.04, u0 + 0.12, y0, y1, -0.3, 0.04, 0x55585c); kastenU(D, A, 'farbe', u1 - 0.12, u1 + 0.04, y0, y1, -0.3, 0.04, 0x55585c);
		kastenU(D, A, 'farbe', u0 - 0.04, u1 + 0.04, y1 - 0.12, y1 + 0.05, -0.3, 0.06, 0x55585c); return;
	}
	if (art === 'tuer') { // Tür: Blatt mit Füllungen, Klinke; oben optional Glas
		faecher(D, A, pts, -0.12, 'farbe', op.tuer ?? 0x4a2f1f);
		const hb = op.h - (op.bogen ? op.w / 2 : 0), tb = op.w * 0.5 - 0.18;
		if (op.glasOben) { kastenU(D, A, 'farbe', u0 + 0.18, u1 - 0.18, y0 + hb * 0.45, y0 + hb * 0.93, -0.14, -0.08, rf); D.geo(glas, new THREE.PlaneGeometry(1, 1), (() => { const m = zuWelt(A, um, y0 + hb * 0.69, -0.075); return new THREE.Matrix4().compose(new THREE.Vector3(m[0], m[1], m[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(op.w - 0.48, hb * 0.42, 1)); })(), 0xffffff); }
		else { kastenU(D, A, 'farbe', u0 + 0.16, um - 0.04, y0 + 0.15, y0 + hb * 0.45, -0.12, 0.0, op.tuerFuellung ?? 0x5b3d28); kastenU(D, A, 'farbe', um + 0.04, u1 - 0.16, y0 + 0.15, y0 + hb * 0.45, -0.12, 0.0, op.tuerFuellung ?? 0x5b3d28); kastenU(D, A, 'farbe', u0 + 0.16, um - 0.04, y0 + hb * 0.5, y0 + hb * 0.92, -0.12, 0.0, op.tuerFuellung ?? 0x5b3d28); kastenU(D, A, 'farbe', um + 0.04, u1 - 0.16, y0 + hb * 0.5, y0 + hb * 0.92, -0.12, 0.0, op.tuerFuellung ?? 0x5b3d28); }
		kastenU(D, A, 'farbe', u1 - 0.28, u1 - 0.14, y0 + hb * 0.42, y0 + hb * 0.44, -0.12, 0.1, 0xb8a878);
		if (op.schwelle !== false) kastenU(D, A, 'farbe', u0 - 0.1, u1 + 0.1, y0 - 0.02, y0 + 0.07, -0.4, 0.2, 0xb4ac9c);
		if (op.sturz) kastenU(D, A, 'farbe', u0 - 0.14, u1 + 0.14, y1 - (op.bogen ? op.w / 2 : 0) + (op.bogen ? 0.0 : 0.02), y1 + 0.2, -0.02, 0.1, op.sturz);
		return;
	}
	// Fenster: Glas tief in der Laibung, Rahmen, Kreuz, Bank, Sturz
	faecher(D, A, pts, -t + 0.07, glas, op.glasFarbe ?? 0xffffff, NORM);
	const fb = 0.06, fa = -t + 0.05, fe = -t + 0.12, rect = !op.bogen, hr = rect ? op.h : op.h - (op.bogen === 'rund' ? op.w / 2 : op.w * 0.5);
	kastenU(D, A, 'farbe', u0, u1, y0, y0 + fb, fa, fe, rf); kastenU(D, A, 'farbe', u0, u0 + fb, y0, y0 + hr, fa, fe, rf); kastenU(D, A, 'farbe', u1 - fb, u1, y0, y0 + hr, fa, fe, rf);
	if (rect) kastenU(D, A, 'farbe', u0, u1, y1 - fb, y1, fa, fe, rf);
	if (op.kreuz !== 0) { const nk = op.kreuz ?? (op.w > 1.0 ? 2 : 1); for (let k = 1; k <= nk; k++) { const uu = u0 + op.w * k / (nk + 1); kastenU(D, A, 'farbe', uu - 0.02, uu + 0.02, y0, y0 + hr, fa, fe + 0.01, rf); } kastenU(D, A, 'farbe', u0, u1, y0 + hr * 0.66 - 0.02, y0 + hr * 0.66 + 0.02, fa, fe + 0.01, rf); }
	if (op.masswerk) { const sc = op.masswerk === true ? 0xcfc4a8 : op.masswerk; kastenU(D, A, 'farbe', um - 0.045, um + 0.045, y0, y0 + hr + 0.1, fa, fe + 0.04, sc); kastenU(D, A, 'farbe', u0, u1, y0 + hr * 0.62 - 0.04, y0 + hr * 0.62 + 0.04, fa, fe + 0.04, sc);
		const rr = Math.min(op.w * 0.2, 0.28), yr = y0 + hr + (op.h - hr) * 0.42 - 0.05; if (op.bogen) { const m = zuWelt(A, um, yr, -t + 0.1); D.geo('farbe', new THREE.TorusGeometry(rr, 0.035, 6, 14), new THREE.Matrix4().compose(new THREE.Vector3(m[0], m[1], m[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1)), sc); } }
	if (op.bank !== false) kastenU(D, A, 'farbe', u0 - 0.1, u1 + 0.1, y0 - 0.06, y0 + 0.02, -0.1, op.bankVor ?? 0.14, op.bankFarbe ?? 0xc9c1ae);
	if (op.sturz) kastenU(D, A, 'farbe', u0 - 0.12, u1 + 0.12, y1 + 0.01, y1 + 0.2, -0.02, 0.1, op.sturz);
	if (op.laden) { for (const s of [-1, 1]) { const ua = s < 0 ? u0 - op.w * 0.5 - 0.04 : u1 + 0.04, ub = s < 0 ? u0 - 0.04 : u1 + op.w * 0.5 + 0.04; kastenU(D, A, 'farbe', ua, ub, y0 - 0.02, y1 + 0.02, 0, 0.06, op.laden); } }
}

// ---------- Wand mit Zonen, Öffnungen und Beiwerk ----------
// o: { zonen: [[hoch, stoff, farbe], …], fuss, basis, oeff: info → [Öffnungen], sockel: {h, stoff, farbe, vor}, gesims: {h, vor, stoff, farbe}, ecken: {b, vor, stoff, farbe}, laibung: Stoff, nurM }
export function wand(M, D, P, o) {
	const A = wandAchsen(P); if (!A) return null;
	let poly = P.map(p => [(p[0] - A.ox) * A.ex + (p[2] - A.oz) * A.ez, p[1]]); if (fl2(poly) < 0) poly.reverse();
	let ymin = 1e9, ymax = -1e9, umin = 1e9, umax = -1e9; for (const p of poly) { ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); umin = Math.min(umin, p[0]); umax = Math.max(umax, p[0]); }
	if (umax - umin < 0.3 || ymax - ymin < 0.3) return null;
	const I = { A, poly, ymin, ymax, umin, umax, L: umax - umin, H: ymax - ymin, basis: o.basis ?? ymin };
	const klein = ST.klein;
	let oeff = (o.oeff ? o.oeff(I) : []).filter(op => {
		const pts = oeffPoly(op); op.pts = pts;
		return pts.every(p => p[0] > umin + 0.06 && p[0] < umax - 0.06 && imVieleck2(p[0], Math.min(p[1] + 0.02, ymax - 0.02) , poly) || (p[1] <= ymin + 0.01 && p[0] > umin + 0.06 && p[0] < umax - 0.06));
	});
	const zonen = o.zonen || [[Infinity, 'farbe', 0xffffff]];
	let ydn = ymin;
	for (const [hoch, stoff, farbe] of zonen) {
		const yup = Math.min(ymax, I.basis + hoch); if (yup - ydn < 0.02) { if (yup >= ymax) break; continue; }
		let q = schneideY(poly, yup, true); q = dedup(schneideY(q, ydn, false)); const y0z = ydn; ydn = yup;
		if (q.length >= 3) {
			const inZ = oeff.filter(op => (!klein || op.art === 'durchgang') && !op.ueber && op.y0 >= y0z - 1e-6 && op.y0 + op.h <= yup + 1e-6);   // Durchgänge bleiben auch auf kleinen Stufen offen
			flachMitLoch(M, A, q, inZ.map(op => op.pts), stoff, farbe);
			for (const op of inZ) laibung(M, A, op.pts, op.tiefe ?? 0.25, o.laibung || stoff, op.laibFarbe ?? farbe, op.kein === 'boden');
		}
		if (yup >= ymax) break;
	}
	if (o.fuss) for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (a[1] < ymin + 0.05 && b[1] < ymin + 0.05 && Math.abs(a[0] - b[0]) > 0.05) { const s = a[0] < b[0] ? [a, b] : [b, a]; flachMitLoch(M, A, [[s[0][0], ymin - o.fuss], [s[1][0], ymin - o.fuss], [s[1][0], ymin], [s[0][0], ymin]], [], zonen[0][1], zonen[0][2]); } }
	// Beiwerk
	if (o.sockel && ymin - 0 < ymin + 0.01) { const sk = o.sockel, bodenOp = oeff.filter(op => op.y0 <= ymin + sk.h), segs = []; let ua = umin; for (const op of bodenOp.sort((p, q) => p.u0 - q.u0)) { if (op.u0 - 0.05 > ua) segs.push([ua, op.u0 - 0.05]); ua = op.u0 + op.w + 0.05; } if (umax > ua) segs.push([ua, umax]);
		for (const [a, b] of segs) if (b - a > 0.1) bandU(M, A, sk.stoff, a, b, ymin - (o.fuss ? 0.3 : 0), ymin + sk.h, sk.vor ?? 0.07, sk.farbe ?? 0xffffff, 0.02); }
	if (o.gesims) { const tops = poly.filter(p => p[1] > ymax - 0.06).map(p => p[0]); if (tops.length >= 2) { const a = Math.min(...tops), b = Math.max(...tops); if (b - a > 1) bandU(M, A, o.gesims.stoff, a - 0.1, b + 0.1, ymax - o.gesims.h, ymax + 0.02, o.gesims.vor ?? 0.16, o.gesims.farbe ?? 0xffffff, 0.02); } }
	if (o.baender && !klein) for (const [yy, hh, vv] of o.baender) if (ymin + yy + hh < ymax - 0.3) bandU(M, A, o.baenderStoff || 'sandstein', umin, umax, ymin + yy, ymin + yy + hh, vv, o.baenderFarbe ?? 0xe6d8b2, 0.02);
	if (o.ecken && !klein) { const e = o.ecken; for (const [ue, dir] of [[umin, 1], [umax, -1]]) { const yt = Math.max(...poly.filter(p => Math.abs(p[0] - ue) < 0.08).map(p => p[1])); if (yt > ymin + 0.5) bandU(M, A, e.stoff === 'sandstein' ? 'eck' : e.stoff, dir > 0 ? ue - 0.02 : ue - e.b + 0.02, dir > 0 ? ue + e.b : ue + 0.02, ymin, yt, e.vor ?? 0.06, e.farbe ?? 0xffffff, 0.02); } }
	for (const op of oeff) oeffDetail(D, A, op, op.pts);
	I.oeff = oeff; o.fertig?.(I); return I;
}

// ---------- Kleinteile ----------
export function schornstein(M, x, y0, z, y1, w = 0.6, d = 0.6, farbe = 0xb4633f, ry = 0) {
	M.box('backstein', x, (y0 + y1) / 2, z, w, y1 - y0, d, ry, farbe); M.box('farbe', x, y1 + 0.07, z, w + 0.16, 0.14, d + 0.16, ry, 0x8a867c); M.box('farbe', x, y1 + 0.17, z, w * 0.62, 0.08, d * 0.62, ry, 0x1b1b1d);
}
// Lichtpfütze auf dem Boden (nachts sichtbar): Gitter folgt dem Gelände
export function pfuetze(D, x, z, r, dy = 0.08) {
	const n = ST.klein ? 1 : 6, g = new THREE.PlaneGeometry(2 * r, 2 * r, n, n); g.rotateX(-PI / 2); const p = g.attributes.position;
	for (let i = 0; i < p.count; i++) { const X = p.getX(i) + x, Z = p.getZ(i) + z; p.setXYZ(i, X, ST.hy(X, Z) + dy, Z); }
	g.computeVertexNormals(); D.geo('pfuetze', g, null, 0xffffff);
}
// Bahnsteig-/Platzlampe: Stab, Ausleger, Leuchtkopf (nachts hell)
export function laterneStab(D, x, y, z, h = 4.6, farbe = 0x3a3d40, ry = 0, ausleger = 0.5, kalt = false) {
	D.cyl('farbe', x, y, z, 0.07, 0.05, h, 8, farbe); D.cyl('farbe', x, y, z, 0.12, 0.12, 0.25, 8, farbe);
	const dx = Math.sin(ry) * ausleger, dz = Math.cos(ry) * ausleger;
	D.box('farbe', x + dx / 2, y + h - 0.02, z + dz / 2, 0.05, 0.05, ausleger, ry, farbe);
	D.box('farbe', x + dx, y + h + 0.02, z + dz, 0.34, 0.07, 0.5, ry, farbe); D.box('lampeA', x + dx, y + h - 0.03, z + dz, 0.28, 0.04, 0.42, ry, 0xffffff); pfuetze(D, x + dx, z + dz, 5.5, y - ST.hy(x, z) + 0.08);
}
export function bank(D, x, y, z, ry, l = 1.8, farbe = 0x6a4a30) {
	if (ST.klein) { D.box('farbe', x, y + 0.45, z, l, 0.45, 0.4, ry, farbe); return; }
	const ex = [Math.cos(ry), -Math.sin(ry)], nz = [Math.sin(ry), Math.cos(ry)], P = (a, b) => [x + ex[0] * a + nz[0] * b, z + ex[1] * a + nz[1] * b];
	for (const o of [-0.1, 0.0, 0.1]) { const [px, pz] = P(0, o); D.box('farbe', px, y + 0.44, pz, l, 0.04, 0.09, ry, farbe); }
	for (const o of [0.0, 0.16]) { const [px, pz] = P(0, -0.19); D.box('farbe', px, y + 0.68 + o, pz, l, 0.08, 0.03, ry, farbe); }
	for (const s of [-1, 1]) { const [px, pz] = P(s * (l / 2 - 0.15), 0); D.box('farbe', px, y + 0.22, pz, 0.05, 0.44, 0.4, ry, 0x2e3033); }
}

// ---------- Fensterreihen nach Regel ----------
// R: { etage, bruestung, w, h, abstand, rand, obenFrei, maxEtagen, ueberspringe(k, i, n, I), hEG, bruestungEG, bogen, kreuz, rahmen, sturz, tiefe, art, glas, dunkel, bankFarbe, laden, … }
export function fensterReihen(I, R) {
	const out = [], w = R.w, ab = R.abstand, rand = R.rand ?? 0.9, nU = Math.floor((I.L - 2 * rand + (ab - w)) / ab); if (nU < 1) return out;
	const off = (I.L - ((nU - 1) * ab + w)) / 2;
	for (let k = 0; ; k++) {
		const h = k === 0 && R.hEG ? R.hEG : R.h, br = (k === 0 && R.bruestungEG != null ? R.bruestungEG : R.bruestung) + (k > 0 ? (R.bruestungEG != null && k > 0 ? R.bruestungEG - R.bruestung : 0) : 0), y0 = I.ymin + (k === 0 ? br : R.bruestung + k * R.etage);
		if (y0 + h > I.ymax - (R.obenFrei ?? 0.7) || (R.maxEtagen && k >= R.maxEtagen)) break;
		for (let i = 0; i < nU; i++) {
			if (R.ueberspringe?.(k, i, nU, I)) continue;
			out.push({ u0: I.umin + off + i * ab, y0, w, h, art: R.art, bogen: k === 0 && R.bogenEG !== undefined ? R.bogenEG : R.bogen, kreuz: R.kreuz, rahmen: R.rahmen, sturz: R.sturz, tiefe: R.tiefe ?? 0.24, glas: R.glas, dunkel: R.dunkel, bankFarbe: R.bankFarbe, laden: R.laden, bank: R.bank });
		}
	}
	return out;
}
// Öffnungen ohne Überschneidung zusammenführen (zuerst genannte gewinnen)
export function ohneUeberlapp(liste) {
	const aus = [];
	for (const o of liste) if (!aus.some(p => o.u0 < p.u0 + p.w + 0.25 && o.u0 + o.w > p.u0 - 0.25 && o.y0 < p.y0 + p.h + 0.2 && o.y0 + o.h > p.y0 - 0.2)) aus.push(o);
	return aus;
}

// ---------- ganzes LoD2-Gebäude: Wände nach Regel, Dächer ----------
// spec: { wand(info) → wand()-Optionen | null, dach, dachFarbe, flach, flachFarbe, extras }  info = { P, n, g, L, ymin, ymax, boden, A? }
export function komplex(M, D, b, spec) {
	const g = b.g, ringe = (b.f || []).filter(f => f.length >= 6), pts = a => Array.from({ length: a.length / 3 }, (_, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]);
	let idx = -1;
	for (const w of b.w) {
		idx++; let P = pts(w); const n = newell(P), hn = Math.hypot(n[0], n[2]);
		if (spec.helm && Math.abs(n[1]) >= 0.045 && Math.abs(n[1]) < 0.9) { baueDach(M, P, spec.helm, spec.helmFarbe ?? 0xffffff); baueDach(M, P.slice().reverse(), spec.helm, spec.helmFarbe ?? 0xffffff); continue; }
		if (hn < 0.5) continue;
		let cx = 0, cz = 0, ymin = 1e9, ymax = -1e9, L = 0; for (const p of P) { cx += p[0]; cz += p[2]; ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); } cx /= P.length; cz /= P.length;
		for (const p of P) for (const q of P) L = Math.max(L, Math.hypot(p[0] - q[0], p[2] - q[2]));
		if (L < 0.7 || ymax - ymin < 0.3) continue;
		if (ringe.some(r => imPoly2(cx + n[0] / hn * 0.25, cz + n[2] / hn * 0.25, r)) && !ringe.some(r => imPoly2(cx - n[0] / hn * 0.25, cz - n[2] / hn * 0.25, r))) P = P.slice().reverse(), n[0] *= -1, n[2] *= -1;   // nur umdrehen, wenn eindeutig nach innen (LoD2-Normalen zeigen sonst nach außen)
		const o = spec.wand({ P, idx, n: [n[0] / hn, 0, n[2] / hn], g, L, ymin, ymax, H: ymax - ymin, boden: ymin - g < 1.2, b }); if (!o) continue;
		wand(M, D, P, o);
	}
	for (const d of b.d) {
		const P = pts(d), n = newell(P); if (n[1] < 0.02) continue;
		const miny = Math.min(...P.map(p => p[1])), hochDach = (spec.hochAb != null && miny > g + spec.hochAb) || (spec.steilSchiefer && n[1] < 0.55);
		if (n[1] > 0.96) { if (spec.flach) baueDach(M, P, spec.flach, spec.flachFarbe ?? 0xffffff); } else baueDach(M, P, hochDach && spec.helm ? spec.helm : spec.dach, spec.dachFarbe ?? 0xffffff);
		if (n[1] <= 0.96 && n[1] > 0.1) dachDetails(M, D, P, n, g, spec);
	}
	spec.extras?.(M, D);
}
// Traufrinne mit Fallrohr, Firstkappe und Gauben an einer geneigten Dachfläche
function dachDetails(M, D, P, n, g, spec) {
	if (ST.klein) return;   // kleine Stufen: ohne Rinnen, Firstkappen, Gauben
	const hy = ST.hy, hn = Math.hypot(n[0], n[2]) || 1, nx = n[0] / hn, nz = n[2] / hn, ys = P.map(p => p[1]), miny = Math.min(...ys), maxy = Math.max(...ys);
	const kante = (y, tol) => { const q = P.filter(p => Math.abs(p[1] - y) < tol); if (q.length < 2) return null; let best = null, bl = 0; for (const a of q) for (const b of q) { const l = Math.hypot(a[0] - b[0], a[2] - b[2]); if (l > bl) { bl = l; best = [a, b]; } } return bl > 2 ? { a: best[0], b: best[1], l: bl } : null; };
	const tr = spec.traufe ? kante(miny, 0.06) : null;
	if (tr && miny - g < 20) { const { a, b, l } = tr, mx = (a[0] + b[0]) / 2 + nx * 0.1, mz = (a[2] + b[2]) / 2 + nz * 0.1, ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
		M.box('zink', mx, miny - 0.06, mz, l + 0.1, 0.1, 0.15, ry, spec.traufe);
		if (l > 4.5) { const px = a[0] + nx * 0.12, pz = a[2] + nz * 0.12, h0 = hy(px, pz); if (miny - h0 > 2.2 && miny - h0 < 16) M.cyl('zink', px, h0, pz, 0.05, 0.05, miny - h0 - 0.1, 8, spec.traufe); } }
	const fi = spec.first ? kante(maxy, 0.06) : null;
	if (fi && fi.l > 2.5 && maxy - miny > 1.2) { const { a, b, l } = fi, ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]); M.box('farbe', (a[0] + b[0]) / 2, maxy + 0.07, (a[2] + b[2]) / 2, l + 0.05, 0.16, 0.34, ry, spec.first); }
	if (spec.gauben && !ST.klein && tr && tr.l > spec.gauben.ab * 1.6 && maxy - miny > 2.4) {
		const { a, b, l } = tr, k = Math.floor(l / spec.gauben.ab), tan = hn / n[1], t = Math.min(2.6, (maxy - miny) * 0.5 / tan), ry = Math.atan2(nx, nz), ex = (b[0] - a[0]) / l, ez = (b[2] - a[2]) / l;
		for (let i = 0; i < k; i++) { const u = (i + 0.5) * l / k, x = a[0] + ex * u - nx * t, z = a[2] + ez * u - nz * t, y = miny + t * tan, yF = y - 0.6 * tan - 0.1;   // yF = Dachhöhe an der Vorderkante der Gaube
			M.box('schieferHell', x, yF + 0.95, z, 1.1, 1.9, 1.2, ry, 0xe4e4e8);                                  // Backen und Wangen reichen bis ins Dach, nichts schwebt
			for (const sg of [-1, 1]) M.box('schieferHell', x + ex * sg * 0.36, yF + 2.0, z + ez * sg * 0.36, 0.78, 0.07, 1.5, ry, 0xffffff, 0, sg * 0.8, 0);
			const fx = x + nx * 0.62, fz = z + nz * 0.62, w = 0.3;
			D.box('farbe', fx, yF + 0.95, fz, 0.76, 1.0, 0.05, ry, 0xe9e6dc);
			D.vier('glasC', [fx - ex * w + nx * 0.03, yF + 0.5, fz - ez * w + nz * 0.03], [fx + ex * w + nx * 0.03, yF + 0.5, fz + ez * w + nz * 0.03], [fx + ex * w + nx * 0.03, yF + 1.35, fz + ez * w + nz * 0.03], [fx - ex * w + nx * 0.03, yF + 1.35, fz - ez * w + nz * 0.03], [0, 0], [1, 0], [1, 1], [0, 1], 0xffffff); }
	}
}
// Wandwäsche (nachts): weicher Lichtfleck an der Wand, Mitte (u, y), Breite/Höhe
export function wandLicht(D, A, u, y, w, h) {
	const P = (du, dy) => zuWelt(A, u + du, y + dy, 0.07); D.vier('pfuetze', P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2), [0, 0], [1, 0], [1, 1], [0, 1], 0xffffff);
}
// Bodenhöhe der Wandunterkante: Öffnung am Boden?
export function ohneBoden(op) { return op; }

// ---------- Bahnsteig: Fläche (Belag), Seiten, Granitkante an den Gleisseiten; flach ring [x, z, …] ----------
export function bahnsteig(M, D, ring, hoehe, gleise, o = {}) {
	const hy = ST.hy, n = ring.length / 2, P = []; for (let i = 0; i < n; i++) P.push([ring[i * 2], ring[i * 2 + 1]]);
	if (P[0][0] === P[n - 1][0] && P[0][1] === P[n - 1][1]) P.pop();
	const flach = []; for (const p of P) flach.push(p[0], p[1]);
	M.geo(o.belag || 'verbund', pflasterGeo2(flach, hy, hoehe), null, 0xf2efe8);
	let area = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; area += a[0] * b[1] - b[0] * a[1]; }
	const dist = (x, z) => { let m = 1e9; for (const g of gleise) for (let i = 0; i < g.length - 1; i++) { const a = g[i], b = g[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; };
	for (let i = 0; i < P.length; i++) {
		const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) continue;
		const k = ST.klein ? 1 : Math.max(1, Math.ceil(L / 3)), gleisSeite = dist((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) < 2.6;
		for (let j = 0; j < k; j++) {
			const t0 = j / k, t1 = (j + 1) / k, x0 = a[0] + (b[0] - a[0]) * t0, z0 = a[1] + (b[1] - a[1]) * t0, x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1, h0 = hy(x0, z0), h1 = hy(x1, z1), l = Math.hypot(x1 - x0, z1 - z0);
			const A0 = [x0, h0 - 0.25, z0], B0 = [x1, h1 - 0.25, z1], B1 = [x1, h1 + hoehe, z1], A1 = [x0, h0 + hoehe, z0];
			M.vier('granit', A0, B0, B1, A1, [0, 0], [l, 0], [l, hoehe + 0.25], [0, hoehe + 0.25], 0xffffff); M.vier('granit', A0, A1, B1, B0, [0, 0], [0, hoehe + 0.25], [l, hoehe + 0.25], [l, 0], 0xffffff);
			if (gleisSeite && !ST.klein) { const ex = (x1 - x0) / l, ez = (z1 - z0) / l, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, ry = Math.atan2(-ez, ex), s = area > 0 ? 1 : -1, ix = -ez * s * -0.0; M.box('granit', mx + ez * 0.0, (h0 + h1) / 2 + hoehe - 0.035, mz, l + 0.02, 0.09, 0.34, ry, 0xdadada); }
		}
	}
	const xs = P.map(p => p[0]), zs = P.map(p => p[1]); ST.platten.push({ x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), r: flach, h: hoehe });
	return P;
}

// ---------- Prisma über einem Grundriss: Wände je Kante mit wand() (außen sichtbar), Kante n von ring [[x, z], …]; optFn(kantenNr, länge, I) → wand()-Optionen oder null ----------
export function waendeRing(M, D, ring, y0, y1, optFn, o = {}) {
	const n = ring.length, flach = []; for (const p of ring) flach.push(p[0], p[1]);
	for (let i = 0; i < n; i++) {
		const A = ring[i], B = ring[(i + 1) % n], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.4) continue;
		let P = [[A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]]]; const nn = newell(P), hn = Math.hypot(nn[0], nn[2]) || 1;
		if (imPoly2((A[0] + B[0]) / 2 + nn[0] / hn * 0.3, (A[1] + B[1]) / 2 + nn[2] / hn * 0.3, flach)) P = P.reverse();
		const opt = optFn(i, L, { A, B }); if (opt) wand(M, D, P, opt);
	}
	if (o.dach) { const pts = ring.map(p => [p[0], y1, p[1]]); baueDach(M, pts, o.dach, o.dachFarbe ?? 0xffffff); }
}
// Rahmen eines Gebäudes aus einem Umriss: Ursprung o, Längsrichtung e (Einheitsvektor), Querrichtung q; pt(u, w) → [x, z]
export function rahmen(o, e, q) { return { o, e, q, pt: (u, w) => [o[0] + e[0] * u + q[0] * w, o[1] + e[1] * u + q[1] * w], ang: Math.atan2(-e[1], e[0]) }; }
// Rechteck im Rahmen als Ring [[x,z]…] (gegen den Uhrzeigersinn egal; waendeRing richtet aus)
export const ringUW = (F, u0, u1, w0, w1) => [F.pt(u0, w0), F.pt(u1, w0), F.pt(u1, w1), F.pt(u0, w1)];
import { pflasterGeo } from './wernigerode_teile.js';
const pflasterGeo2 = (flach, hy, dy) => pflasterGeo(flach, null, hy, dy);
