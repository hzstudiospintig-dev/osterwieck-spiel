// Schloss Wernigerode (31.12.2026): Einzelteile der Handarbeit – Fenster, Portale, Gauben, Schornsteine, Erker, Spitzhelme, Zinnen, Treppen, Kanonen.
// Alle Funktionen schreiben in einen Sam (brocken_geo.js). Wand-Koordinaten (u, y, ab): u längs der Wand, y absolut, ab = Abstand nach außen.
// Maße und Farben nach angesehenen Commons-Fotos (siehe stand_wr_schloss.md), nichts davon ist abgepaust.
import * as THREE from 'three';

export const zuWelt = (A, u, y, ab = 0) => [A.ox + A.ex * u + A.nx * ab, y, A.oz + A.ez * u + A.nz * ab];
const hash = (a, b = 0, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export { hash };
const SAND = 0xffffff, HELL = 0xeadfc6, ROTBRAUN = 0x6a2e24, CREME = 0xe9d9a4;

// Kasten in Wandmaß: Mitte (u, y), Breite w (entlang der Wand), Höhe h, Tiefe d, Mitte bei Abstand ab
export function wk(N, A, mat, u, y, ab, w, h, d, farbe = 0xffffff) { const p = zuWelt(A, u, y, ab); return N.box(mat, p[0], p[1], p[2], w, h, d, Math.atan2(A.nx, A.nz), farbe); }
// Viereck in Wandmaß (Ecken gegen den Uhrzeigersinn von außen gesehen), uv in Metern
export function wq(N, A, mat, u0, y0, u1, y1, ab, farbe = 0xffffff, uv = null) {
	const a = zuWelt(A, u0, y0, ab), b = zuWelt(A, u1, y0, ab), c = zuWelt(A, u1, y1, ab), d = zuWelt(A, u0, y1, ab), q = uv || [[u0, y0], [u1, y0], [u1, y1], [u0, y1]];
	N.vier(mat, a, b, c, d, q[0], q[1], q[2], q[3], farbe);
}

// ---------- Fenster ----------
// art: 'r' Rechteck, 'z' Zwilling (zwei Flügel, Mittelpfosten), 's' Spitzbogen (neugotisch). stufe klein: nur Glas mit gemalten Sprossen + Sohlbank.
// glas: 'sFenster' | 'sFensterW' | 'sFensterK' (Nacht: warm erleuchtet, hell erleuchtet, dunkel)
export function fenster(N, A, u0, y0, w, h, o = {}) {
	const art = o.art || 'r', glas = o.glas || 'sFenster', klein = !!o.klein, rahmenFarbe = o.rahmen ?? HELL;
	const flaeche = (ua, ub, ya, yb, ab) => wq(N, A, glas, ua, ya, ub, yb, ab, 0xffffff, [[0, 0], [1, 0], [1, 1.5], [0, 1.5]]);
	if (art === 's' || art === 'b') return spitzfenster(N, A, u0, y0, w, h, glas, klein, rahmenFarbe, art === 'b');
	if (o.fleck !== false) wq(N, A, 'sFleck', u0 - 0.12, y0 - 1.35, u0 + w + 0.12, y0 - 0.08, 0.025, 0xffffff, [[0, 0], [1, 0], [1, 1], [0, 1]]);   // Wasserfahne unter der Sohlbank
	if (art === 'z') { const m = 0.22, wf = (w - m) / 2; flaeche(u0, u0 + wf, y0, y0 + h, 0.05); flaeche(u0 + wf + m, u0 + w, y0, y0 + h, 0.05); if (!klein) wk(N, A, 'sQuader', u0 + w / 2, y0 + h / 2, 0.08, m, h, 0.16, rahmenFarbe); }
	else flaeche(u0, u0 + w, y0, y0 + h, 0.05);
	if (klein) { wk(N, A, 'sQuader', u0 + w / 2, y0 - 0.06, 0.1, w + 0.2, 0.1, 0.2, rahmenFarbe); return; }
	// Hausteinrahmen: Gewände links/rechts, Sohlbank, Sturz mit Verdachung
	const b = o.breit ?? 0.17;
	wk(N, A, 'sQuader', u0 - b / 2 + 0.01, y0 + h / 2, 0.07, b, h + 0.34, 0.14, rahmenFarbe); wk(N, A, 'sQuader', u0 + w + b / 2 - 0.01, y0 + h / 2, 0.07, b, h + 0.34, 0.14, rahmenFarbe);
	wk(N, A, 'sQuader', u0 + w / 2, y0 - 0.1, 0.12, w + 2 * b + 0.14, 0.13, 0.28, rahmenFarbe);
	wk(N, A, 'sQuader', u0 + w / 2, y0 + h + 0.09, 0.08, w + 2 * b, 0.19, 0.17, rahmenFarbe);
	if (o.verdachung) wk(N, A, 'sQuader', u0 + w / 2, y0 + h + 0.28, 0.1, w + 2 * b + 0.2, 0.08, 0.24, rahmenFarbe);
	if (o.laden) for (const s of [-1, 1]) wk(N, A, 'sHolz', u0 + w / 2 + s * (w / 2 + b + 0.24), y0 + h / 2, 0.06, 0.46, h + 0.1, 0.05, 0x8a6a48);
}
function spitzfenster(N, A, u0, y0, w, h, glas, klein, farbe, rund = false) {
	const ys = y0 + h - w * (rund ? 0.5 : 0.866); // Kämpferhöhe (Spitzbogen gleichseitig, Rundbogen Halbkreis)
	const L = [], n = 7; // Umriss: links unten, rechts unten, rechts hoch bis Kämpfer, Bogen zum Scheitel, Bogen zurück
	L.push([u0, y0], [u0 + w, y0], [u0 + w, ys]);
	if (rund) for (let i = 1; i < 10; i++) { const t = Math.PI * i / 10; L.push([u0 + w / 2 + Math.cos(t) * w / 2, ys + Math.sin(t) * w / 2]); }
	else { for (let i = 1; i <= n; i++) { const t = Math.PI / 3 * i / n; L.push([u0 + w - w * (1 - Math.cos(t)) * 1, ys + w * Math.sin(t)]); }
	for (let i = n - 1; i >= 1; i--) { const t = Math.PI / 3 * i / n; L.push([u0 + w * (1 - Math.cos(t)), ys + w * Math.sin(t)]); } }
	L.push([u0, ys]);
	const V = L.map(p => new THREE.Vector2(p[0], p[1])), tri = THREE.ShapeUtils.triangulateShape(V, []);
	const uvp = p => [(p[0] - u0) / w, (p[1] - y0) / h * 1.5];
	for (const [a, b, c] of tri) { const pa = L[a], pb = L[b], pc = L[c], cr = (pb[0] - pa[0]) * (pc[1] - pa[1]) - (pb[1] - pa[1]) * (pc[0] - pa[0]); const [p1, p2, p3] = cr > 0 ? [pa, pb, pc] : [pa, pc, pb]; N.tri(glas, zuWelt(A, p1[0], p1[1], 0.05), zuWelt(A, p2[0], p2[1], 0.05), zuWelt(A, p3[0], p3[1], 0.05), uvp(p1), uvp(p2), uvp(p3)); }
	if (klein) return;
	// Steinband um den Bogen (Außenkante 0,15 m breiter)
	const ring = L.slice(2, L.length - 1); ring.unshift([u0 + w, y0]); ring.push([u0, y0]);
	const m = [(u0 + u0 + w) / 2, ys];
	for (let i = 0; i < ring.length - 1; i++) {
		const a = ring[i], b = ring[i + 1], f = p => { const dx = p[0] - m[0], dy = Math.max(0.0001, p[1] - m[1] + 0.3); const l = Math.hypot(dx, dy) || 1; return [p[0] + dx / l * 0.16, p[1] + (p[1] > ys ? dy / l * 0.16 : 0)]; };
		const a2 = f(a), b2 = f(b);
		N.vier('sQuader', zuWelt(A, a[0], a[1], 0.08), zuWelt(A, b[0], b[1], 0.08), zuWelt(A, b2[0], b2[1], 0.08), zuWelt(A, a2[0], a2[1], 0.08), [a[0], a[1]], [b[0], b[1]], [b2[0], b2[1]], [a2[0], a2[1]], farbe);
	}
	wk(N, A, 'sQuader', u0 + w / 2, y0 - 0.09, 0.12, w + 0.5, 0.12, 0.28, farbe);
}

// ---------- Portal ----------
// Rund- oder Spitzbogen aus Hausteinquadern, Holztür mit Eisenbändern, Stufen davor. (u0 = linke Kante, y0 = Schwelle)
export function portal(N, A, u0, y0, w, h, o = {}) {
	const art = o.art || 'r', klein = !!o.klein, stufen = o.stufen ?? 2;
	const hs = h - (art === 's' ? w * 0.866 : w / 2);   // Kämpferhöhe
	const um = u0 + w / 2, ab = 0.04, tiefe = o.tiefe ?? 0.3, rand = 0.34;
	// Holztür (flach, leicht eingerückt) mit Bogenkopf
	const L = [[u0, y0], [u0 + w, y0], [u0 + w, hs + y0]]; const n = 9;
	if (art === 's') { for (let i = 1; i <= n; i++) { const t = Math.PI / 3 * i / n; L.push([u0 + w - w * (1 - Math.cos(t)), y0 + hs + w * Math.sin(t)]); } for (let i = n - 1; i >= 1; i--) { const t = Math.PI / 3 * i / n; L.push([u0 + w * (1 - Math.cos(t)), y0 + hs + w * Math.sin(t)]); } }
	else for (let i = 1; i < n; i++) { const t = Math.PI * i / n; L.push([um + Math.cos(t) * w / 2, y0 + hs + Math.sin(t) * w / 2]); }
	L.push([u0, y0 + hs]);
	const V = L.map(p => new THREE.Vector2(p[0], p[1]));
	const door = o.tuer ?? 'sHolz';
	for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(V, [])) { const pa = L[a], pb = L[b], pc = L[c], cr = (pb[0] - pa[0]) * (pc[1] - pa[1]) - (pb[1] - pa[1]) * (pc[0] - pa[0]); const [p1, p2, p3] = cr > 0 ? [pa, pb, pc] : [pa, pc, pb]; N.tri(door, zuWelt(A, p1[0], p1[1], ab), zuWelt(A, p2[0], p2[1], ab), zuWelt(A, p3[0], p3[1], ab), [p1[0], p1[1]], [p2[0], p2[1]], [p3[0], p3[1]], 0xb08a62); }
	if (!klein) {
		// Gewände (Pfosten) und Bogen als Steinband
		wk(N, A, 'sQuader', u0 - rand / 2, y0 + hs / 2, 0.12, rand, hs, tiefe, HELL); wk(N, A, 'sQuader', u0 + w + rand / 2, y0 + hs / 2, 0.12, rand, hs, tiefe, HELL);
		const m = [um, y0 + hs];
		for (let i = 2; i < L.length - 2; i++) {
			const a = L[i], b = L[i + 1], f = p => { const dx = p[0] - m[0], dy = p[1] - m[1] + (art === 's' ? 0.35 : 0); const l = Math.hypot(dx, dy) || 1; return [p[0] + dx / l * rand, p[1] + dy / l * rand]; };
			const a2 = f(a), b2 = f(b), q = z => zuWelt(A, z[0], z[1], 0.1);
			N.vier('sQuader', q(a), q(b), q(b2), q(a2), [a[0], a[1]], [b[0], b[1]], [b2[0], b2[1]], [a2[0], a2[1]], HELL);
		}
		// Eisenbänder und Klinke
		for (const k of [0.22, 0.55, 0.85]) wk(N, A, 'sEisen', um, y0 + hs * k, 0.07, w - 0.12, 0.09, 0.03);
		wk(N, A, 'sEisen', u0 + w * 0.88, y0 + 1.05, 0.1, 0.05, 0.22, 0.06);
		if (o.wappen) wappenWand(N, A, um, y0 + h + 0.75, 0.14, 0.9);
		if (o.lampe) { const p = zuWelt(A, u0 - 0.9, y0 + 2.5, 0.3); laterne(N, p[0], p[1], p[2], 0.9); }
		for (let i = 0; i < stufen; i++) wk(N, A, 'sQuader', um, y0 - 0.17 * (i + 0.5) + 0.02, 0.3 + 0.32 * (stufen - i) - 0.1 + 0.32, w + 0.9 + i * 0.1, 0.17, 0.34, HELL);
	}
}

// ---------- Wappen (Schild, golden mit schwarzem Hirsch – Stolberg-Wernigerode; vereinfacht) über Portalen ----------
export function wappenWand(N, A, u, y, ab = 0.12, gr = 1) {
	wk(N, A, 'sQuader', u, y, ab - 0.02, 0.84 * gr, 0.98 * gr, 0.1, 0xcfc2a2);       // Steintafel
	wk(N, A, 'sGold', u, y + 0.04 * gr, ab + 0.05, 0.62 * gr, 0.72 * gr, 0.05);       // Schild
	wk(N, A, 'sEisen', u, y + 0.06 * gr, ab + 0.09, 0.34 * gr, 0.42 * gr, 0.04);      // Hirsch (Fläche)
	wk(N, A, 'sEisen', u - 0.1 * gr, y + 0.36 * gr, ab + 0.09, 0.05 * gr, 0.2 * gr, 0.04); wk(N, A, 'sEisen', u + 0.1 * gr, y + 0.36 * gr, ab + 0.09, 0.05 * gr, 0.2 * gr, 0.04); // Geweih
	wk(N, A, 'sGold', u, y + 0.58 * gr, ab + 0.05, 0.3 * gr, 0.12 * gr, 0.08);       // Helmzier
}
export function wappenWelt(N, x, y, z, ry, gr = 1) { // freistehend: Blickrichtung ry (local z), Mitte (x, y, z)
	N.box('sQuader', x, y, z, 0.84 * gr, 0.98 * gr, 0.1, ry, 0xcfc2a2); const c = Math.cos(ry), s = Math.sin(ry), f = (d) => [x + s * d, z + c * d];
	let q = f(0.07); N.box('sGold', q[0], y + 0.04 * gr, q[1], 0.62 * gr, 0.72 * gr, 0.05, ry); q = f(0.11); N.box('sEisen', q[0], y + 0.06 * gr, q[1], 0.34 * gr, 0.42 * gr, 0.04, ry);
	q = f(0.07); N.box('sGold', q[0], y + 0.58 * gr, q[1], 0.3 * gr, 0.12 * gr, 0.08, ry);
}

// ---------- Laterne (schwarzer Mast, Glaskopf; nachts hell) ----------
export function laterne(N, x, y, z, hoch = 2.6) {
	N.cyl('sEisen', x, y, z, 0.05, 0.04, hoch, 6); N.box('sEisen', x, y + hoch + 0.02, z, 0.24, 0.06, 0.24, 0);
	N.box('sLaterne', x, y + hoch + 0.2, z, 0.2, 0.3, 0.2, 0); N.cyl('sEisen', x, y + hoch + 0.35, z, 0.19, 0.02, 0.14, 4, 0xffffff, false, Math.PI / 4);
}

// ---------- Dachgaube auf einer Dachfläche ----------
// (x, y, z) = Fußpunkt der Frontkante auf dem Dach; (dx, dz) = Fallrichtung (nach unten, normiert); neig = Dachneigung (rad). Gaube mit Satteldach, Front dunkelbraunes Holz/Putz.
export function gaube(N, x, y, z, dx, dz, neig, o = {}) {
	const w = o.w ?? 1.25, hf = o.h ?? 1.45, tief = (hf + 0.5) / Math.tan(neig) + 0.1; // Länge in den Hang, bis die Seitenwände das Dach schneiden
	const ex = -dz, ez = dx;                                                      // Querrichtung
	const P = (le, ly, ld) => [x + ex * le - dx * ld, y + ly, z + ez * le - dz * ld];   // ld > 0: bergauf (gegen die Fallrichtung)
	const holz = o.holz ?? 'fach1', front = o.front ?? 0x8a5642;      // Front: rotbraunes Holz (Foto 12/14), nicht weiß
	// Front (Fachwerk-Gaube): Quadrat mit Fenster
	const a = P(-w / 2, -0.1, 0), b = P(w / 2, -0.1, 0), c = P(w / 2, hf, 0), d = P(-w / 2, hf, 0);
	N.vier('fach1', a, b, c, d, [0, 0], [w, 0], [w, hf], [0, hf], front);
	// Fenster auf der Front
	const fa = P(-w * 0.28, 0.25, 0.03), fb = P(w * 0.28, 0.25, 0.03), fc = P(w * 0.28, hf - 0.3, 0.03), fd = P(-w * 0.28, hf - 0.3, 0.03);
	N.vier(o.glas ?? 'sFenster', fa, fb, fc, fd, [0, 0], [1, 0], [1, 1.5], [0, 1.5], 0xffffff);
	// Wangen (Dreiecke seitlich)
	for (const s of [-1, 1]) { const q0 = P(s * w / 2, -0.1, 0), q1 = P(s * w / 2, hf, 0), q2 = P(s * w / 2, -0.1, tief), q3 = P(s * w / 2, hf + 0.0, tief * 0.0 + 0.0); N.tri('sSchiefer', s > 0 ? q0 : q1, s > 0 ? q1 : q0, q2, [0, 0], [1, 0], [0, 1]); }
	// Satteldach: First über der Front
	const hr = w * 0.62, fi = P(0, hf + hr, -0.1), fh = P(0, hf + hr * 0.2, tief * 0.9);
	const tl = P(-w / 2 - 0.12, hf, 0.14), tr = P(w / 2 + 0.12, hf, 0.14), hl = P(-w / 2 - 0.12, hf - 0.05, tief * 0.8), hr2 = P(w / 2 + 0.12, hf - 0.05, tief * 0.8);
	N.vier('sSchiefer', tl, fi, fh, hl, [0, 0], [1.4, 0], [1.4, 2], [0, 2], 0xffffff); N.vier('sSchiefer', tr, hr2, fh, fi, [0, 0], [0, 2], [1.4, 2], [1.4, 0], 0xffffff);
	N.tri(holz, tl, tr, fi, [0, 0], [w, 0], [w / 2, hr], front);
	if (o.spitze) { const t = P(0, hf + hr, -0.1); N.cyl('sKupfer', t[0], t[1], t[2], 0.03, 0.0, 0.5, 4); N.kugel('sKupfer', t[0], t[1] + 0.5, t[2], 0.06, 8); }
}

// ---------- Schornstein ----------
export function schornstein(N, x, y, z, hoch = 2.4, w = 0.9, farbe = 0xb28a66) {
	N.box('sBruch', x, y + hoch / 2 - 0.3, z, w, hoch + 0.6, w, 0, farbe); N.box('sQuader', x, y + hoch + 0.05, z, w + 0.2, 0.12, w + 0.2, 0, 0xcdbf9f);
	N.box('sEisen', x, y + hoch + 0.2, z, w * 0.55, 0.22, w * 0.55, 0, 0xffffff);
}

// ---------- Spitze: Wetterfahne mit Kupferkugel ----------
export function spitzenSchmuck(N, x, y, z, kugel = 0.17, stab = 1.6, fahne = true) {
	N.kugel('sKupfer', x, y + kugel, z, kugel, 10, 0xffffff, 1.2); N.cyl('sEisen', x, y + kugel * 2, z, 0.018, 0.012, stab, 5);
	if (fahne) N.box('sEisen', x + 0.22, y + kugel * 2 + stab * 0.75, z, 0.44, 0.22, 0.012, 0);
}
// Kegel-/Pyramidenhelm aus Schiefer (n Seiten), Kupferrand unten, Kugel oben
export function helm(N, x, y0, z, r, h, seg = 8, o = {}) {
	N.cyl('sSchiefer', x, y0, z, r, 0.02, h, seg, 0xffffff, false, o.dreh ?? Math.PI / seg);
	if (o.rand !== false) N.cyl('sKupfer', x, y0 - 0.05, z, r + 0.04, r * 0.95, 0.2, seg, 0xffffff, false, o.dreh ?? Math.PI / seg);
	if (o.spitze !== false) spitzenSchmuck(N, x, y0 + h - 0.1, z, 0.16 + r * 0.02, 0.9 + r * 0.25, o.fahne !== false);
}

// ---------- Zinnenkranz auf einem Linienzug ----------
// pts = [[x, z], …] geschlossen oder offen, y = Oberkante der Mauer, aussen = Normalenrichtung (+1/-1 aus Sicht Laufrichtung links), dicke = Mauerdicke
export function zinnen(N, pts, y, o = {}) {
	const takt = o.takt ?? 1.5, hoch = o.hoch ?? 1.0, tief = o.dicke ?? 0.7, farbe = o.farbe ?? 0xe0d2b0, mat = o.mat ?? 'sQuader';
	for (let i = 0; i < pts.length - 1; i++) {
		const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.8) continue;
		const dx = (bx - ax) / L, dz = (bz - az) / L, ry = Math.atan2(-dz, dx), n = Math.max(1, Math.round(L / takt));
		for (let k = 0; k < n; k++) if (k % 2 === 0) { const u = (k + 0.5) * L / n; N.box(mat, ax + dx * u, y + hoch / 2, az + dz * u, L / n * 0.98, hoch, tief, ry, farbe); }
		if (o.kappe !== false) N.box(mat, (ax + bx) / 2, y + 0.06, (az + bz) / 2, L, 0.14, tief + 0.16, ry, farbe);
	}
}

// ---------- Treppe: Stufen von (x0, z0) nach (x1, z1) mit Breite b, Fußhöhe yF, Kopfhöhe yK ----------
export function treppe(N, x0, z0, x1, z1, b, yF, yK, o = {}) {
	const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round((yK - yF) / 0.17)), dx = (x1 - x0) / L, dz = (z1 - z0) / L, ry = Math.atan2(-dz, dx), sh = (yK - yF) / n, lauf = L / n, mat = o.mat ?? 'sQuader';
	for (let i = 0; i < n; i++) { const t = (i + 0.5) * lauf, hh = sh * (i + 1) + (o.fuss ?? 0.4); N.box(mat, x0 + dx * t, yF + sh * (i + 1) - hh / 2, z0 + dz * t, lauf + 0.01, hh, b, ry, o.farbe ?? 0xe6d9bc); }
	if (o.wangen !== false) for (const s of [-1, 1]) { // Wangen und Balustrade (Pfosten mit Kugel, Brüstungsband)
		const px = -dz * s * (b / 2 + 0.2), pz = dx * s * (b / 2 + 0.2);
		const len = L + 0.4, cx = (x0 + x1) / 2 + px, cz = (z0 + z1) / 2 + pz, steig = Math.atan2(yK - yF, L), cy = (yF + yK) / 2 + 0.55;
		N.box(mat, cx, cy, cz, len / Math.cos(steig), 0.28, 0.34, ry, o.farbe ?? 0xe6d9bc, 0, -steig);
		for (const t of [0.02, 0.98]) { const y = yF + (yK - yF) * t; N.box(mat, x0 + (x1 - x0) * t + px, y + 0.55, z0 + (z1 - z0) * t + pz, 0.45, 1.4, 0.45, ry, o.farbe ?? 0xe6d9bc); N.kugel(mat, x0 + (x1 - x0) * t + px, y + 1.38, z0 + (z1 - z0) * t + pz, 0.2, 10, o.farbe ?? 0xe6d9bc); }
	}
}

// ---------- Kanone auf Holzlafette (Bronze grünlich, Räder dunkelbraun mit Eisen) ----------
export function kanone(N, x, y, z, ry = 0) {
	const c = Math.cos(ry), s = Math.sin(ry); // lokale z-Achse = Rohrrichtung (Mündung vorn)
	const P = (a, b, h) => [x + s * b + c * a, y + h, z + c * b - s * a];
	const m = P(0, 0.2, 0.86);                                                       // Rohrmitte
	N.cyl('sKupfer', m[0], m[1] - 1.1, m[2], 0.17, 0.115, 2.2, 10, 0x6f9a86, false, ry, Math.PI / 2, 0); // Bronze, grünlich
	const mu = P(0, 1.28, 0.86); N.cyl('sKupfer', mu[0], mu[1] - 0.08, mu[2], 0.14, 0.14, 0.16, 10, 0x5a8472, false, ry, Math.PI / 2, 0);
	for (const k of [-1, 1]) { const w = P(k * 0.62, 0, 0.45); N.cyl('sHolz', w[0], w[1] - 0.05, w[2], 0.45, 0.45, 0.1, 14, 0x5a3a26, false, ry, 0, Math.PI / 2); N.cyl('sEisen', w[0], w[1] - 0.11, w[2], 0.1, 0.1, 0.22, 8, 0xffffff, false, ry, 0, Math.PI / 2); }
	for (const k of [-1, 1]) { const w = P(k * 0.3, -0.3, 0.62); N.box('sHolz', w[0], w[1], w[2], 0.12, 0.22, 2.0, ry, 0x4a3022); }
	const sp = P(0, -1.2, 0.2); N.box('sHolz', sp[0], sp[1], sp[2], 0.5, 0.1, 0.12, ry, 0x4a3022);
}

// ---------- Fachwerk-Erker auf Steinkonsole (Foto: Schloss 06/07/09) ----------
// (x, y, z) = Unterkante der Konsole an der Wand, (nx, nz) = Wandnormale (nach außen). Holz braunrot, Gefach cremegelb, Schieferhaube mit Kupferkugel.
export function erker(N, x, y, z, nx, nz, breit = 2.0, hoch = 2.1, klein = false) {
	const ry = Math.atan2(nx, nz), ox = nx * 0.55, oz = nz * 0.55;
	N.box('sQuader', x + nx * 0.3, y + 0.35, z + nz * 0.3, breit * 0.7, 0.7, 0.7, ry, 0xe6d9bc);                      // Konsole
	N.box('sQuader', x + ox, y + 0.78, z + oz, breit + 0.2, 0.16, 1.15, ry, 0xe6d9bc);
	N.box('fach1', x + ox, y + 0.86 + hoch / 2, z + oz, breit, hoch, 1.0, ry, 0xe6cf9a);                               // Fachwerkkasten
	N.box('sKupfer', x + ox, y + 0.86 + hoch + 0.05, z + oz, breit + 0.5, 0.12, 1.55, ry, 0x4a3a30);                    // Traufbalken
	N.cyl('sSchiefer', x + ox, y + 0.9 + hoch + 0.1, z + oz, breit * 0.78, 0.02, breit * 1.15, 4, 0xffffff, false, ry + Math.PI / 4);
	spitzenSchmuck(N, x + ox, y + 0.9 + hoch + breit * 1.15, z + oz, 0.12, 0.7, false);
}

// ---------- Wachhäuschen (Terrasse): Steinkasten mit Schuppendach ----------
export function wachhaus(N, x, y, z) {
	N.box('sQuader', x, y + 1.2, z, 2.6, 2.4, 2.6, 0, 0xd8c8a2); N.cyl('sQuader', x, y + 2.4, z, 2.35, 0.2, 1.6, 4, 0xd0c09a, false, Math.PI / 4);
	N.box('sHolz', x + 1.31, y + 0.9, z, 0.05, 1.8, 1.0, 0, 0x3a281c); spitzenSchmuck(N, x, y + 3.95, z, 0.18, 0.2, false);
}

// ---------- Brunnenbecken (gelappt, weißgrau) ----------
export function becken(N, x, y, z, r = 3.6) {
	const seg = 18; N.cyl('sQuader', x, y, z, r, r, 0.75, seg, 0xdad7cf, true); N.cyl('sQuader', x, y, z, r, r, 0.06, seg, 0xcfcbc1); N.cyl('sQuader', x, y + 0.74, z, r + 0.14, r + 0.14, 0.14, seg, 0xe5e2da);
	N.cyl('sQuader', x, y + 0.3, z, r - 0.4, r - 0.4, 0.04, seg, 0x7a8a8a); N.cyl('sQuader', x, y, z, 0.7, 0.55, 1.3, 8, 0xa6a090); N.kugel('sQuader', x, y + 1.4, z, 0.38, 10, 0xa6a090);
}

// ---------- Bank (Holz + Eisen) ----------
export function bank(N, x, y, z, ry) {
	N.box('sHolz', x, y + 0.45, z, 1.6, 0.07, 0.42, ry, 0x7a5a3a); const c = Math.cos(ry), s = Math.sin(ry);
	N.box('sHolz', x - s * 0.2, y + 0.78, z - c * 0.2, 1.6, 0.4, 0.06, ry, 0x7a5a3a, -0.15);
	for (const k of [-0.65, 0.65]) N.box('sEisen', x + c * k, y + 0.22, z - s * k, 0.06, 0.44, 0.4, ry, 0xffffff);
}

// ---------- Efeu: Blattquadrate (Alpha-Ausschnitt) in Wandmaß, dichter unten, nach oben ausdünnend (Fotos 12–15) ----------
export function efeu(N, A, u0, u1, y0, hoch, saat, dichte = 0.8) {
	for (let y = y0; y < y0 + hoch; y += 0.42) for (let u = u0; u < u1; u += 0.42) {
		const k = hash(saat, Math.round(u * 3), Math.round(y * 3)), f = 1 - (y - y0) / hoch;
		if (k > dichte * (0.25 + 0.75 * f) || k < 0.02) continue;
		const du = (hash(k * 99, 1) - 0.5) * 0.5, dy = (hash(k * 77, 2) - 0.5) * 0.5, s = 0.45 + hash(k * 55, 3) * 0.5, g = 0.55 + hash(k * 33, 4) * 0.4, rot = (hash(k * 11, 5) - 0.5) * 1.2, c = Math.cos(rot) * s / 2, sn = Math.sin(rot) * s / 2;
		const um = u + du, ym = y + dy, ab = 0.05 + 0.04 * hash(k * 5, 6), farbe = (Math.round(255 * Math.min(1, g * 0.8)) << 16) | (Math.round(255 * Math.min(1, g)) << 8) | Math.round(255 * g * 0.7);
		const P = (a, b) => zuWelt(A, um + a * c - b * sn, ym + a * sn + b * c, ab + hash(a + b + k, 7) * 0.03);
		N.vier('sEfeu', P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), [0, 0], [1, 0], [1, 1], [0, 1], farbe);
	}
}

// ---------- sitzender Steinlöwe/Greif auf einem Pfosten (Treppenfuß, Foto 14: Skulpturen auf der Balustrade) ----------
export function skulptur(N, x, y, z, ry) {
	const c = Math.cos(ry), s = Math.sin(ry), P = (a, b) => [x + s * b + c * a, z + c * b - s * a];
	N.box('sQuader', x, y + 0.45, z, 0.9, 0.9, 0.9, ry, 0xe0d4b6); N.box('sQuader', x, y + 0.95, z, 1.05, 0.12, 1.05, ry, 0xe8dcc0);          // Sockel
	let p = P(0, -0.1); N.box('sQuader', p[0], y + 1.45, p[1], 0.55, 0.8, 0.9, ry, 0xd6c9a8);                                                   // Körper
	p = P(0, 0.35); N.box('sQuader', p[0], y + 1.75, p[1], 0.4, 0.7, 0.35, ry, 0xd6c9a8, -0.25);                                               // Brust
	p = P(0, 0.5); N.kugel('sQuader', p[0], y + 2.15, p[1], 0.22, 10, 0xd6c9a8);                                                                // Kopf
	for (const k of [-1, 1]) { p = P(k * 0.3, 0.25); N.box('sQuader', p[0], y + 1.25, p[1], 0.14, 0.7, 0.2, ry, 0xd0c3a2); }                  // Vorderbeine
	for (const k of [-1, 1]) { p = P(k * 0.32, -0.45); N.box('sQuader', p[0], y + 1.75, p[1], 0.06, 0.8, 0.7, ry, 0xd0c3a2, 0, k * 0.35); }     // Flügel/Mähne
}

// ---------- Fallrohr (Kupfer, grün patiniert) mit Schellen ----------
export function fallrohr(N, x, y0, y1, z) {
	N.cyl('sKupfer', x, y0, z, 0.07, 0.07, y1 - y0, 6, 0x9ad0b8); for (let y = y0 + 1.2; y < y1 - 0.5; y += 2.6) N.cyl('sEisen', x, y, z, 0.1, 0.1, 0.07, 6);
}

// ---------- Dachreiter: kleiner Schieferturm auf dem First (Foto Agnesberg: zwei auf den Hauptdächern) ----------
export function dachreiter(N, x, y, z, ry) {
	N.box('sSchiefer', x, y + 1.0, z, 1.5, 2.4, 1.5, ry, 0x6a707a); N.cyl('sKupfer', x, y + 2.2, z, 1.1, 0.9, 0.18, 8, 0x8fd0b8, false, ry);
	for (const k of [0, 1, 2, 3]) { const a = ry + k * Math.PI / 2; N.box('sFensterK', x + Math.sin(a) * 0.76, y + 1.3, z + Math.cos(a) * 0.76, 0.5, 0.8, 0.04, a); }                         // Schallluken
	N.cyl('sSchiefer', x, y + 2.35, z, 1.2, 0.03, 2.2, 4, 0xffffff, false, ry + Math.PI / 4); spitzenSchmuck(N, x, y + 4.45, z, 0.13, 0.9, true);
}
