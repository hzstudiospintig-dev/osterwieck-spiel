// Brockenkuppe: Geometrie-Sammler und Wandbau (30.12.2026).
// Sam sammelt alle Teile je Stoff und fügt sie am Ende zu EINEM Gitter je Stoff zusammen (wenige Zeichenaufrufe).
// Bildstellen (uv) werden in Weltmetern geschrieben und beim Zusammenfügen durch das Maß des Stoffs geteilt.
// Wandbau: LoD2-Wände (Vielecke in Spielkoordinaten) werden in Höhenzonen geschnitten (Granitsockel, Verkleidung), mit Fenstern besetzt und unten
// mit einem Fundamentstreifen bis unter das Gelände versehen, damit am Hang keine Lücke klafft.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color();

export class Sam {
	constructor(S) { this.S = S; this.t = new Map(); this.z = 0; }
	liste(mat) { let l = this.t.get(mat); if (!l) this.t.set(mat, l = []); return l; }
	// fertige Geometrie (Weltmaß-uv) hinzufügen; farbe = Eckfarbe (Zahl/Color), matrix = Platzierung
	geo(mat, g, matrix = null, farbe = 0xffffff) {
		g = g.index ? g.toNonIndexed() : g.clone();
		if (matrix) g.applyMatrix4(matrix);
		const n = g.attributes.position.count; _c.set(farbe); const a = new Float32Array(n * 3);
		for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
		g.setAttribute('color', new THREE.BufferAttribute(a, 3));
		if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
		for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
		this.liste(mat).push(g); this.z += n; return g;
	}
	mx(x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) { _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); return new THREE.Matrix4().compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz)); }
	// Kasten mit Weltmaß-uv; (cx, cy, cz) = Mitte, w längs x, h hoch, d längs z (vor Drehung)
	box(mat, cx, cy, cz, w, h, d, ry = 0, farbe = 0xffffff, rx = 0, rz = 0) {
		const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, f = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
		for (let i = 0; i < 24; i++) { const [a, b] = f[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b); }
		return this.geo(mat, g, this.mx(cx, cy, cz, ry, rx, rz), farbe);
	}
	// Kasten, dessen Unterkante bei y0 liegt
	kiste(mat, cx, y0, cz, w, h, d, ry = 0, farbe = 0xffffff) { return this.box(mat, cx, y0 + h / 2, cz, w, h, d, ry, farbe); }
	cyl(mat, cx, y0, cz, rUnten, rOben, h, seg = 12, farbe = 0xffffff, offen = false, ry = 0, rx = 0, rz = 0) {
		const g = new THREE.CylinderGeometry(rOben, rUnten, h, seg, 1, offen), uv = g.attributes.uv, u = Math.PI * 2 * Math.max(rUnten, rOben);
		for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * h);
		return this.geo(mat, g, this.mx(cx, y0 + h / 2, cz, ry, rx, rz), farbe);
	}
	// Rohr mit Mittelpunkt (cx, cy, cz), Achse 'x' | 'y' | 'z'
	rohr(mat, cx, cy, cz, rU, rO, h, achse = 'y', seg = 12, farbe = 0xffffff, offen = false) {
		const g = new THREE.CylinderGeometry(rO, rU, h, seg, 1, offen), uv = g.attributes.uv, u = Math.PI * 2 * Math.max(rU, rO);
		for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * h);
		return this.geo(mat, g, this.mx(cx, cy, cz, 0, achse === 'z' ? Math.PI / 2 : 0, achse === 'x' ? Math.PI / 2 : 0), farbe);
	}
	kugel(mat, cx, cy, cz, r, seg = 24, farbe = 0xffffff, sy = 1) { return this.geo(mat, new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.6 | 0)), this.mx(cx, cy, cz, 0, 0, 0, 1, sy, 1), farbe); }
	// Dreieck/Viereck aus Punkten; Normale folgt der Reihenfolge (rechte Hand); uv = Weltmeter über (u, v) der Fläche
	tri(mat, a, b, c, ua, ub, uc, farbe = 0xffffff) {
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute([...ua, ...ub, ...uc], 2)); g.computeVertexNormals(); return this.geo(mat, g, null, farbe);
	}
	vier(mat, a, b, c, d, ua, ub, uc, ud, farbe = 0xffffff) { this.tri(mat, a, b, c, ua, ub, uc, farbe); this.tri(mat, a, c, d, ua, uc, ud, farbe); }
	// Streifen längs eines Linienzugs mit Querschnittsprofil [[seitlich, hoch], …] (Schotter, Schiene, Zaunband …); pts = [[x, y, z], …]
	band(mat, pts, profil, farbe = 0xffffff, schliesse = false, uvMass = 1) {
		const P = [], U = [], I = []; let lauf = 0; const n = pts.length;
		for (let i = 0; i < n; i++) {
			const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dz = b[2] - a[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
			if (i > 0) lauf += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
			profil.forEach(([s, h], k) => { P.push(pts[i][0] - dz * s, pts[i][1] + h, pts[i][2] + dx * s); U.push(lauf / uvMass, k); });
		}
		const m = profil.length;
		for (let i = 0; i < n - 1; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k, b = a + 1, c = a + m + 1, d = a + m; I.push(a, d, c, a, c, b); }
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
		return this.geo(mat, g, null, farbe);
	}
	// alles zu Netzen: eine Gruppe, ein Gitter je Stoff
	gruppe(name, schatten = true, empf = true) {
		const G = new THREE.Group(); G.name = name;
		for (const [mat, liste] of this.t) {
			const m = this.S[mat]; if (!m) throw new Error('Stoff fehlt: ' + mat);
			const mass = m.userData.mass || [1, 1];
			for (const g of liste) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / mass[0], uv.getY(i) / mass[1]); }
			const g = mergeGeometries(liste, false); if (!g) continue; g.computeBoundingSphere();
			const mesh = new THREE.Mesh(g, m); mesh.name = name + '-' + mat; mesh.castShadow = schatten && !m.transparent; mesh.receiveShadow = empf; G.add(mesh);
			for (const x of liste) x.dispose();
		}
		this.t.clear(); this.z = 0; return G;
	}
}

// ---------- Flächenhilfen ----------
export const newell = P => { let nx = 0, ny = 0, nz = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); } const l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; };
export const imVieleck2 = (x, y, p) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) d = !d; } return d; };
// Vieleck an waagerechter Linie y = h schneiden: behalte unten (unten = true) bzw. oben
function schneideY(p, h, unten) {
	const aus = [], ok = q => unten ? q[1] <= h : q[1] >= h;
	for (let i = 0; i < p.length; i++) {
		const a = p[i], b = p[(i + 1) % p.length], oa = ok(a), ob = ok(b);
		if (oa) aus.push(a);
		if (oa !== ob) { const t = (h - a[1]) / (b[1] - a[1]); aus.push([a[0] + (b[0] - a[0]) * t, h]); }
	}
	return aus;
}
const flaeche2 = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const dedup = p => p.filter((q, i) => { const r = p[(i + 1) % p.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-4; });

// Wand-Achsen aus dem Vieleck: Ursprung, waagerechte Richtung e, nach außen zeigende Normale n
export function wandAchsen(P) {
	const n = newell(P); if (Math.abs(n[1]) > 0.35) return null;
	const h = Math.hypot(n[0], n[2]) || 1, nx = n[0] / h, nz = n[2] / h, ex = nz, ez = -nx; // e = up × n: von außen gesehen nach rechts; (u, y) gegen den Uhrzeigersinn ergibt Normale nach außen
	let u0 = 1e9; for (const p of P) u0 = Math.min(u0, p[0] * ex + p[2] * ez);
	let o = P[0]; for (const p of P) if (p[0] * ex + p[2] * ez < o[0] * ex + o[2] * ez) o = p;
	return { ex, ez, nx, nz, u0, ox: o[0], oz: o[2], P: (x, y, z) => [(x * ex + z * ez) - u0, y] };
}
const zuWelt = (A, u, y, ab = 0) => { // Wandmaß (u, y, Abstand nach außen) → Welt
	// Ursprung der Wand: Punkt mit u = 0
	return [A.ox + A.ex * u + A.nx * ab, y, A.oz + A.ez * u + A.nz * ab];
};

// Eine Wand (Vieleck P in Welt, [x, y, z]) bauen. o: { zonen: [[hoehe über Wandfuß, stoff], …, [Infinity, stoff]], fuss: Fundament nach unten (m), fenster: Regel | null, farbe }
export function baueWand(sam, P, o) {
	const A = wandAchsen(P); if (!A) return null;
	const poly = P.map(p => [(p[0] - A.ox) * A.ex + (p[2] - A.oz) * A.ez, p[1]]); // (u, y) mit u ab Ursprung (kleinstes u)
	// Umlaufsinn: gegen den Uhrzeigersinn in (u, y), damit die Vorderseite nach außen zeigt
	if (flaeche2(poly) < 0) poly.reverse();
	let ymin = 1e9, ymax = -1e9, umin = 1e9, umax = -1e9;
	for (const p of poly) { ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); umin = Math.min(umin, p[0]); umax = Math.max(umax, p[0]); }
	if (umax - umin < 0.25 || ymax - ymin < 0.25) return null;
	const zonen = o.zonen || [[Infinity, 'farbe']];
	let ydn = ymin;
	for (const [hoch, stoff] of zonen) {
		const yup = Math.min(ymax, (o.basis ?? ymin) + hoch); if (yup - ydn < 0.02) { if (yup >= ymax) break; continue; }
		let q = schneideY(poly, yup, true); q = dedup(schneideY(q, ydn, false)); ydn = yup;
		if (q.length >= 3) flach(sam, A, q, stoff, o.farbe ?? 0xffffff);
		if (yup >= ymax) break;
	}
	// Fundament: Unterkanten (Ecken auf ymin) nach unten verlängern
	if (o.fuss) {
		const sock = o.fussStoff || zonen[0][1];
		for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (a[1] < ymin + 0.05 && b[1] < ymin + 0.05 && Math.abs(a[0] - b[0]) > 0.05) { const s = a[0] < b[0] ? [a, b] : [b, a]; flach(sam, A, [[s[0][0], ymin - o.fuss], [s[1][0], ymin - o.fuss], [s[1][0], ymin], [s[0][0], ymin]], sock, o.farbe ?? 0xffffff, ymin); } }
	}
	if (o.fenster) fensterAuf(sam, A, poly, ymin, ymax, o.fenster);
	return { A, poly, ymin, ymax, umin, umax };
}
function flach(sam, A, q, stoff, farbe, uvY0 = null) { // Vieleck in Wandmaß als Fläche (Normale nach außen)
	const V = q.map(p => new THREE.Vector2(p[0], p[1]));
	for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(V, [])) {
		const pa = q[a], pb = q[b], pc = q[c];
		sam.tri(stoff, zuWelt(A, pa[0], pa[1]), zuWelt(A, pb[0], pb[1]), zuWelt(A, pc[0], pc[1]), [pa[0], pa[1]], [pb[0], pb[1]], [pc[0], pc[1]], farbe);
	}
}
// Fenster: Regel { etage, bruestung, w, h, abstand, rand, rahmen (Stoff), glas (Stoff), obenFrei, anzahlMax, fuss0 (Höhe der ersten Etage über Wandfuß), bandPaar }
function fensterAuf(sam, A, poly, ymin, ymax, R) {
	const w = R.w, h = R.h, ab = R.abstand, rand = R.rand ?? 0.9, et = R.etage, e0 = R.fuss0 ?? R.bruestung;
	const rahmen = R.rahmen || 'rahmen', glas = R.glas || 'glas', t = R.tiefe ?? 0.06;
	const umin = Math.min(...poly.map(p => p[0])), umax = Math.max(...poly.map(p => p[0]));
	const nU = Math.floor((umax - umin - 2 * rand + (ab - w)) / ab); if (nU < 1) return;
	const off = (umax - umin - ((nU - 1) * ab + w)) / 2;
	for (let k = 0; ; k++) {
		const y0 = ymin + e0 + k * et; if (y0 + h > ymax - (R.obenFrei ?? 0.7)) break;
		for (let i = 0; i < nU; i++) {
			if (R.ueberspringe?.(k, i, nU)) continue;
			const u0 = umin + off + i * ab, u1 = u0 + w;
			const ok = [[u0 - 0.1, y0 - 0.1], [u1 + 0.1, y0 - 0.1], [u1 + 0.1, y0 + h + 0.1], [u0 - 0.1, y0 + h + 0.1]].every(c => imVieleck2(c[0], c[1], poly));
			if (!ok) continue;
			fensterEin(sam, A, u0, y0, w, h, rahmen, glas, t, R.sprossen);
		}
	}
}
export function fensterEin(sam, A, u0, y0, w, h, rahmen, glas, t = 0.06, sprossen = 0) {
	const u1 = u0 + w, y1 = y0 + h, b = 0.07; // Rahmenbreite
	sam.vier(rahmen, zuWelt(A, u0 - b, y0 - b, 0.025), zuWelt(A, u1 + b, y0 - b, 0.025), zuWelt(A, u1 + b, y1 + b, 0.025), zuWelt(A, u0 - b, y1 + b, 0.025), [0, 0], [1, 0], [1, 1], [0, 1]);
	sam.vier(glas, zuWelt(A, u0, y0, t), zuWelt(A, u1, y0, t), zuWelt(A, u1, y1, t), zuWelt(A, u0, y1, t), [0, 0], [1, 0], [1, 1], [0, 1]);
	for (let s = 1; s <= sprossen; s++) { const um = u0 + w * s / (sprossen + 1); sam.vier(rahmen, zuWelt(A, um - 0.025, y0, t + 0.012), zuWelt(A, um + 0.025, y0, t + 0.012), zuWelt(A, um + 0.025, y1, t + 0.012), zuWelt(A, um - 0.025, y1, t + 0.012), [0, 0], [1, 0], [1, 1], [0, 1]); }
	// Fensterbank
	const M = zuWelt(A, (u0 + u1) / 2, y0 - b - 0.02, 0.08); sam.box('rahmen', M[0], M[1], M[2], w + 0.3, 0.05, 0.16, Math.atan2(A.nx, A.nz));
}

// Dachfläche (Vieleck in Welt): Normale nach oben, uv = Weltmeter x/z
export function baueDach(sam, P, stoff, farbe = 0xffffff) {
	const n = newell(P); if (Math.abs(n[1]) < 0.02) return;
	const Q = n[1] < 0 ? P.slice().reverse() : P;
	// auf die Ebene mit der größten Normalenkomponente projizieren (nahezu immer x/z)
	const V = Q.map(p => new THREE.Vector2(p[0], p[2]));
	const flip = THREE.ShapeUtils.isClockWise(V); // triangulateShape verlangt keine Richtung, die Reihenfolge der Dreiecke prüfen wir selbst
	for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(V, [])) {
		let A = Q[a], B = Q[b], C = Q[c];
		const k = (B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]); // Vorzeichen in der Draufsicht: für Normale +y muss k < 0 sein
		if (k > 0) [B, C] = [C, B];
		sam.tri(stoff, A, B, C, [A[0], A[2]], [B[0], B[2]], [C[0], C[2]], farbe);
	}
}
