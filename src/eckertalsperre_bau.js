// Eckertalsperre: Bauteile (31.12.2026). Alles im Rahmen der Mauer: t längs (vom Ostende zum Westende), d quer (0 = Wasserseite, wächst flussab nach Nordwesten),
// y in m ü. NHN (Umrechnung ins Spiel in F.p). Maße: daten/eckertalsperre.json (werkzeug/eckertalsperre_erzeuge.py), Aussehen nach Fotos (Commons, nur angesehen).
import * as THREE from 'three';
import { zufall } from './hoefe/bau.js';

// ---------- Rahmen ----------
export function rahmen(D) {
	const m = D.mauer, h0 = D.h0, A = m.A, e = m.e, n = m.n, f = D.fuss;
	const F = {
		h0, A, e, n, RY: Math.atan2(-e[1], e[0]),
		p: (t, d, y) => [A[0] + e[0] * t + n[0] * d, y - h0, A[1] + e[1] * t + n[1] * d],
		// (x, z) → [t, d]
		tr: (x, z) => { const dx = x - A[0], dz = z - A[1]; return [dx * e[0] + dz * e[1], dx * n[0] + dz * n[1]]; },
		// Gelände am Fuß (NHN) aus dem Raster in D.fuss; außerhalb: null
		gh: (t, d) => {
			const fx = (t - f.t0) / f.s, fz = (d - f.d0) / f.s; if (fx < 0 || fz < 0 || fx > f.nt - 1.001 || fz > f.nd - 1.001) return null;
			const a = fx | 0, b = fz | 0, u = fx - a, v = fz - b, H = f.h, q = (i, k) => H[k][i] / 10;
			return (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v;
		},
	};
	const S = m.schnitte; // [t, ghKrone, ghWasser, dFuss, yFuss]
	F.fussY = t => { if (t <= S[0][0]) return S[0][4]; for (let i = 1; i < S.length; i++) if (t <= S[i][0]) { const a = S[i - 1], b = S[i], k = (t - a[0]) / (b[0] - a[0]); return a[4] + (b[4] - a[4]) * k; } return S[S.length - 1][4]; };
	return F;
}

// Fläche aus vier Punkten, Normale nach `want` ausrichten
function fl(sam, mat, P, U, want, farbe = 0xffffff) {
	const a = P[0], b = P[1], c = P[2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
	const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
	if (nx * want[0] + ny * want[1] + nz * want[2] < 0) { P = [P[0], P[3], P[2], P[1]]; U = [U[0], U[3], U[2], U[1]]; }
	sam.vier(mat, P[0], P[1], P[2], P[3], U[0], U[1], U[2], U[3], farbe);
}
const grau = (r, a = 0.82, b = 1.0) => { const g = Math.min(255, Math.round(255 * (a + (b - a) * r()))); return (g << 16) | (g << 8) | g; };
// Kasten im Mauerrahmen: t0..t1 längs, d0..d1 quer, y0..y1 (NHN)
const bx = (sam, F, mat, t0, t1, d0, d1, y0, y1, farbe = 0xffffff) => { const c = F.p((t0 + t1) / 2, (d0 + d1) / 2, (y0 + y1) / 2); return sam.box(mat, c[0], c[1], c[2], t1 - t0, y1 - y0, d1 - d0, F.RY, farbe); };

// ---------- Maße (Meter) ----------
export const M = {
	hP: 1.3,            // Brüstungshöhe über dem Weg
	tor: [215.4, 220.8], // offene Stelle der Luftbrüstung (t)
	dW0: 1.3, dW1: 4.4, // Weg zwischen den Brüstungen (3,1 m); Wasserbrüstung d 0…1,3, Luftbrüstung d 4,4…Kronenbreite
	t0: -6, t1: 226,    // Ausdehnung der Krone (Enden laufen in den Hang)
	hausT: 83.5, hausD: -3.6, hausB: 11.2, hausTief: 8.2,
	rippen: [4, 44, 84, 124, 164, 204],  // Pfeilerrippen auf der Luftseite (alle 40 m)
	ueberlauf: [88, 120],               // Schlitz unter der Krone (nach Foto: Hochwasserentlastung)
};

// ---------- Mauer ----------
export function bauMauer(sam, F, D, S) {
	const m = D.mauer, W = m.kronenbreite, yTop = m.kroneNhn, yWeg = yTop - M.hP, yKu = m.kopfUntenNhn, k = m.neigungLuft, yWsp = D.see.spiegelNhn, yStau = D.see.stauzielNhn, r = zufall(4711);
	const nW = [F.n[0], 0, F.n[1]], eW = [F.e[0], 0, F.e[1]], nM = [-F.n[0], 0, -F.n[1]];
	const sek = []; for (let t = M.t0; t <= M.t1 + 0.01; t += 5) sek.push(t);
	const tuTief = yWsp - 9; // Wasserseite reicht unter Wasser
	// -- Wasserseite: unter Wasser dunkel, im Absenkbereich (Spiegel…Stauziel) hell und trocken, darüber normal
	for (let i = 0; i < sek.length - 1; i++) {
		const t0 = sek[i], t1 = sek[i + 1], c = grau(r, 0.9, 1.0);
		const band = (ya, yb, mat, farbe) => fl(sam, mat, [F.p(t0, 0, ya), F.p(t1, 0, ya), F.p(t1, 0, yb), F.p(t0, 0, yb)], [[t0, ya], [t1, ya], [t1, yb], [t0, yb]], nM, farbe);
		band(tuTief, yWsp, 'betonWasser', 0x56524a); band(yWsp, yStau, 'betonWasser', 0xd8d2c0); band(yStau, yTop - M.hP, 'betonWasser', c);
	}
	// -- Wasserbrüstung (d 0…1,3), Lücke am Schieberhaus; Pfeiler alle 20 m; Luftbrüstung (d 4,4…W) bis zum Kopfband; Weg
	const hs = m.haeuser.schieberhaus, lueckeA = hs.t0 - 0.4, lueckeB = hs.t1 + 0.4;
	const teile = (a, b, cut) => { const o = []; let s = a; for (const [c0, c1] of cut) { if (c0 > s) o.push([s, Math.min(c0, b)]); s = Math.max(s, c1); } if (s < b) o.push([s, b]); return o; };
	for (const [a, b] of teile(M.t0, M.t1, [[lueckeA, lueckeB]])) bx(sam, F, 'betonKopf', a, b, 0, M.dW0, yWeg, yTop, grau(r));
	for (const [a, b] of teile(M.t0, M.t1, [M.tor])) bx(sam, F, 'betonKopf', a, b, M.dW1, W, yWeg, yTop, grau(r)); // Lücke: Weg vom Haus auf die Krone (Luftbild, 01.01.2027)
	// Kragplatte unter der Luftbrüstung: ragt 0,3 m vor, trennt Kopfband und Brüstung
	for (const [a, b] of teile(M.t0, M.t1, [M.tor])) bx(sam, F, 'betonKopf', a, b, W, W + 0.3, yTop - 0.55, yTop - 0.15, 0xe0dccf);
	bx(sam, F, 'betonKopf', M.tor[0], M.tor[1], M.dW1, W + 0.3, yWeg - 0.3, yWeg + 0.004, 0xb7b0a0);
	for (let t = M.t0 + 6; t < M.t1; t += 20) {
		if (t > lueckeA - 1 && t < lueckeB + 1) continue;
		bx(sam, F, 'betonKopf', t - 0.8, t + 0.8, -0.3, M.dW0, yWeg, yTop + 0.14, 0xb7b0a0); if (t < M.tor[0] - 1 || t > M.tor[1] + 1) bx(sam, F, 'betonKopf', t - 0.8, t + 0.8, M.dW1, W + 0.25, yWeg, yTop + 0.14, 0xb7b0a0);
	}
	// Weg (Asphalt, leicht aufgewölbt) mit Gosse an der Wasserseite und zwei Kanaldeckeln
	const zw = (t0, t1, d0, d1, y, mat, farbe = 0xffffff) => fl(sam, mat, [F.p(t0, d0, y), F.p(t1, d0, y), F.p(t1, d1, y), F.p(t0, d1, y)], [[t0, d0], [t1, d0], [t1, d1], [t0, d1]], [0, 1, 0], farbe);
	for (let t = M.t0; t < M.t1; t += 8) zw(t, Math.min(t + 8, M.t1), M.dW0, M.dW1, yWeg + 0.005, 'asphalt', grau(r, 0.88, 1.0));
	zw(M.t0, M.t1, M.dW0, M.dW0 + 0.3, yWeg + 0.012, 'schwarz', 0x707070);
	for (const t of [62, 140]) { zw(t - 0.55, t + 0.55, 2.4, 3.2, yWeg + 0.02, 'stahl', 0x9a9a9a); }
	// Unterseite/Schluss: Enden der Brüstungen
	for (const t of [M.t0, M.t1]) { bx(sam, F, 'betonKopf', t - 0.6, t + 0.6, -0.2, W + 0.2, yWeg - 1.5, yTop + 0.2, 0xaaa294); }
	// -- Luftseite: Kopfband senkrecht (d = W), darunter geböschte Fläche 1 : 0,68 bis zum Fuß; Offset 0,25 m nach außen (liegt sonst im DGM-Gelände)
	const dK = W + 0.25;
	for (let i = 0; i < sek.length - 1; i++) {
		const t0 = sek[i], t1 = sek[i + 1], yF0 = F.fussY(t0), yF1 = F.fussY(t1), c = grau(r, 0.85, 1.0);
		const kb0 = yF0 >= yKu ? yF0 - 0.6 : yKu, kb1 = yF1 >= yKu ? yF1 - 0.6 : yKu;
		fl(sam, 'betonKopf', [F.p(t0, dK, kb0), F.p(t1, dK, kb1), F.p(t1, dK, yTop - 0.55), F.p(t0, dK, yTop - 0.55)], [[t0, kb0], [t1, kb1], [t1, yTop - 0.55], [t0, yTop - 0.55]], nW, c);
		const s0 = Math.min(yKu, yF0) - 0.9, s1 = Math.min(yKu, yF1) - 0.9;
		if (s0 < yKu - 0.2 || s1 < yKu - 0.2) {
			const d0 = dK + (yKu - s0) * k, d1 = dK + (yKu - s1) * k, w0 = Math.hypot(d0 - dK, yKu - s0), w1 = Math.hypot(d1 - dK, yKu - s1);
			fl(sam, 'betonLuft', [F.p(t0, d0, s0), F.p(t1, d1, s1), F.p(t1, dK, kb1), F.p(t0, dK, kb0)], [[t0, -w0], [t1, -w1], [t1, 0], [t0, 0]], [nW[0], 0.7, nW[2]], c);
		}
	}
	// Seitenwände der geböschten Fläche an den Enden (Flanken laufen in den Hang)
	// -- Pfeilerrippen: 2,2 m breit, 0,55 m vor der Fläche
	for (const tr of M.rippen) {
		const yF = Math.min(yKu, F.fussY(tr)) - 0.9; if (yF > yKu - 0.3) continue;
		const dF = dK + (yKu - yF) * k, dR = dF + 0.55, hw = 1.1, w = Math.hypot(dF - dK, yKu - yF);
		const a = [F.p(tr - hw, dK + 0.55, yKu), F.p(tr + hw, dK + 0.55, yKu), F.p(tr + hw, dR, yF), F.p(tr - hw, dR, yF)];
		fl(sam, 'betonLuft', a, [[0, 0], [2.2, 0], [2.2, -w], [0, -w]], [nW[0], 0.7, nW[2]], 0xc4bfb2);
		for (const sg of [-1, 1]) fl(sam, 'betonLuft', [F.p(tr + sg * hw, dK, yKu), F.p(tr + sg * hw, dK + 0.55, yKu), F.p(tr + sg * hw, dR, yF), F.p(tr + sg * hw, dF, yF)], [[0, 0], [0.55, 0], [0.55, -w], [0, -w]], [eW[0] * sg, 0, eW[2] * sg], 0x9a968a);
		fl(sam, 'betonKopf', [F.p(tr - hw, dK, yKu), F.p(tr + hw, dK, yKu), F.p(tr + hw, dK + 0.55, yKu), F.p(tr - hw, dK + 0.55, yKu)], [[0, 0], [2.2, 0], [2.2, 0.55], [0, 0.55]], [0, 1, 0], 0xd8d3c4);
		// Rippe im Kopfband: senkrechter Pfeiler bis zur Kragplatte
		bx(sam, F, 'betonKopf', tr - hw, tr + hw, dK, dK + 0.55, yKu, yTop - 0.55, 0xc4bfb2);
	}
	// -- Schlitz unter der Krone (Überlauf, nach Foto Luftseite): dunkle Öffnung zwischen zwei Rippen, hellere Schwelle darunter
	{ const [a, b] = M.ueberlauf, yO = yTop - 2.6; bx(sam, F, 'dunkel', a, b, dK, dK + 0.05, yO, yO + 1.05); bx(sam, F, 'betonKopf', a - 0.2, b + 0.2, dK, dK + 0.45, yO - 0.4, yO, 0xe6e2d6); bx(sam, F, 'betonKopf', a - 0.2, b + 0.2, dK, dK + 0.35, yO + 1.05, yO + 1.3, 0xc8c3b6); }
}

// ---------- Schieberhaus auf der Wasserseite (weißes Haus mit Zeltdach auf Betonkonsole) ----------
// Grundriss, Traufe und First aus dem Gebäudemodell (LoD2, D.mauer.haeuser.schieberhaus); Aussehen nach Foto: weißer Putz, schmale hohe Fenster, dunkles Zeltdach
export function bauSchieberhaus(sam, F, D) {
	const m = D.mauer, h = m.haeuser.schieberhaus, yTop = m.kroneNhn, yFl = yTop - 0.35, t0 = h.t0, t1 = h.t1, d0 = h.d0, d1 = Math.min(h.d1, 0.55), tm = (t0 + t1) / 2, dm = (d0 + d1) / 2, y1 = h.traufe;
	// Konsole (Betonschaft vom Seegrund bis zum Boden) und auskragende Bodenplatte
	bx(sam, F, 'betonWasser', t0 + 1.2, t1 - 1.2, d0 + 1.0, d1 - 0.2, D.see.spiegelNhn - 9, yFl - 0.7, 0x8a857a);
	bx(sam, F, 'betonKopf', t0 - 0.4, t1 + 0.4, d0 - 0.4, d1 + 0.3, yFl - 0.7, yFl, 0xcdc8ba);
	bx(sam, F, 'putz', t0, t1, d0, d1, yFl, y1, 0xffffff);
	bx(sam, F, 'rahmen', t0 - 0.05, t1 + 0.05, d0 - 0.05, d1 + 0.05, y1 - 0.3, y1, 0xf4f3ee); // Traufband
	bx(sam, F, 'betonKopf', t0 - 0.05, t1 + 0.05, d0 - 0.05, d1 + 0.05, yFl, yFl + 0.45, 0xb9b3a4); // Sockel
	// Fenster: schmal und hoch (Foto), je zwei an den Langseiten, eines an den Giebeln
	const fen = (t, d, nt, nd) => { const c = F.p(t, d, yFl + 2.8), ry = F.RY + (nd !== 0 ? 0 : Math.PI / 2), ox = F.e[0] * nt + F.n[0] * nd, oz = F.e[1] * nt + F.n[1] * nd;
		sam.box('rahmen', c[0] + ox * 0.03, c[1], c[2] + oz * 0.03, 0.78, 2.3, 0.1, ry, 0xffffff); sam.box('glas', c[0] + ox * 0.06, c[1], c[2] + oz * 0.06, 0.6, 2.1, 0.04, ry, 0xffffff); };
	for (const k of [-1, 1]) { fen(tm + k * 2.7, d0, 0, -1); fen(t1, dm + k * 1.5, 1, 0); fen(t0, dm + k * 1.5, -1, 0); }
	{ const c = F.p(tm, d1, yFl + 1.1); sam.box('rahmen', c[0] + F.n[0] * 0.03, c[1], c[2] + F.n[1] * 0.03, 1.2, 2.2, 0.1, F.RY, 0x3c3a36); } // Tür zur Krone
	// Zeltdach (Pyramide) mit 0,6 m Überstand
	const ov = 0.6, ya = y1 - 0.3, A = [F.p(t0 - ov, d0 - ov, ya), F.p(t1 + ov, d0 - ov, ya), F.p(t1 + ov, d1 + ov, ya), F.p(t0 - ov, d1 + ov, ya)], top = F.p(tm, dm, h.first), W = t1 - t0 + 2 * ov, Dp = d1 - d0 + 2 * ov, hh = h.first - ya;
	for (let i = 0; i < 4; i++) { const a = A[i], b = A[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[2] - a[2]); const mid = [(a[0] + b[0]) / 2 - (top[0]), 0, (a[2] + b[2]) / 2 - top[2]]; const sl = Math.hypot(Math.hypot(mid[0], mid[2]), hh);
		sam.tri('ziegel', a, b, top, [0, 0], [l, 0], [l / 2, sl]); sam.tri('ziegel', b, a, top, [l, 0], [0, 0], [l / 2, sl]); }
	sam.cyl('stahl', top[0], top[1] - 0.1, top[2], 0.07, 0.03, 0.9, 6, 0x555555);
}

// ---------- Fuß der Mauer: Kraftwerkhaus, Überlaufbecken, Rinne mit Steg, Wege ----------
export function bauFuss(sam, F, D) {
	const m = D.mauer, h = m.haeuser.kraftwerk, tc = (h.t0 + h.t1) / 2, y0 = h.boden, yE = h.traufe, yR = h.first, d0 = h.d0, d1 = h.d1;
	// Haus: Sockel aus Beton, darüber weißer Putz mit Sprossenfenstern, dunkles Satteldach (First längs), Patina-Blech als Vordach vorn (Foto)
	bx(sam, F, 'betonKopf', h.t0 - 0.15, h.t1 + 0.15, d0 - 0.15, d1 + 0.15, y0 - 1.2, y0 + 3.2, 0xb0a998);
	bx(sam, F, 'putz', h.t0, h.t1, d0, d1, y0 + 3.2, yE, 0xffffff);
	bx(sam, F, 'kupfer', h.t0 - 0.3, h.t1 + 0.3, d1, d1 + 1.1, y0 + 3.0, y0 + 3.12, 0xffffff);
	for (let i = 0; i < 4; i++) { const tt = h.t0 + 1.9 + i * ((h.t1 - h.t0 - 3.8) / 3), c = F.p(tt, d1 + 0.04, y0 + 5.2), c2 = F.p(tt, d0 - 0.04, y0 + 5.2); sam.box('rahmen', c[0], c[1], c[2], 1.2, 1.7, 0.1, F.RY, 0xffffff); sam.box('glas', c[0] + F.n[0] * 0.03, c[1], c[2] + F.n[1] * 0.03, 1.0, 1.5, 0.04, F.RY, 0xffffff); sam.box('rahmen', c2[0], c2[1], c2[2], 1.2, 1.7, 0.1, F.RY, 0xffffff); }
	{ const ov = 0.5, tA = h.t0 - ov, tB = h.t1 + ov, dA = d0 - ov, dB = d1 + ov, dM = (d0 + d1) / 2, ln = Math.hypot(dM - dA, yR - yE);
		fl(sam, 'ziegel', [F.p(tA, dA, yE - 0.2), F.p(tB, dA, yE - 0.2), F.p(tB, dM, yR), F.p(tA, dM, yR)], [[0, 0], [tB - tA, 0], [tB - tA, ln], [0, ln]], [-F.n[0], 0.8, -F.n[1]]);
		fl(sam, 'ziegel', [F.p(tA, dB, yE - 0.2), F.p(tB, dB, yE - 0.2), F.p(tB, dM, yR), F.p(tA, dM, yR)], [[0, 0], [tB - tA, 0], [tB - tA, ln], [0, ln]], [F.n[0], 0.8, F.n[1]]);
		for (const tt of [h.t0, h.t1]) sam.tri('putz', F.p(tt, d0, yE), F.p(tt, d1, yE), F.p(tt, dM, yR), [0, 0], [d1 - d0, 0], [(d1 - d0) / 2, yR - yE]); }
	// Rinne (Ecker-Bett): Betonwände beidseitig bis zur Geländehöhe; das Wasser zeichnet die Welt (Ecker, daten/stadt) selbst
	const rb = 4.6, wob = 505.4, wuy = 499.0, tcr = 84.0;
	for (const sg of [-1, 1]) bx(sam, F, 'betonKopf', tcr + sg * rb - 0.3, tcr + sg * rb + 0.3, d1 + 0.3, d1 + 50, wuy, wob + 0.35, 0xb0ab9c);
	// Steg über die Rinne 12 m vor dem Haus: Betonplatte mit Stahlgeländer
	{ const ds = d1 + 12; bx(sam, F, 'betonKopf', tcr - rb - 0.8, tcr + rb + 0.8, ds - 0.7, ds + 0.7, wob - 0.3, wob + 0.1, 0xa8a396); for (const sg of [-1, 1]) bx(sam, F, 'stahl', tcr - rb - 0.8, tcr + rb + 0.8, ds + sg * 0.62 - 0.03, ds + sg * 0.62 + 0.03, wob + 0.1, wob + 1.1, 0x70767a); }
	// Überlaufbecken (trocken, links vom Haus): Betonsohle, Außenwand, Prallwand zur Mauer
	{ const tb0 = 56, tb1 = h.t0 - 0.6, db0 = d0 - 0.2, db1 = d1 + 8, yb = (F.gh(tb0 + 8, db0 + 6) ?? 505.6) + 0.03;
		bx(sam, F, 'betonKopf', tb0, tb1, db0, db1, yb - 0.6, yb, 0xa09b8c);
		bx(sam, F, 'betonLuft', tb0 - 0.8, tb0, db0, db1 + 0.8, yb - 0.6, yb + 3.4, 0xbab4a4); bx(sam, F, 'betonLuft', tb0 - 0.8, tb1, db1, db1 + 0.8, yb - 0.6, yb + 1.5, 0xbab4a4); }
	// Weg östlich der Rinne (Asphalt), 3,2 m breit, folgt dem Gelände
	{ const tw = tcr + rb + 3.5, pts = []; for (let d = d1 + 6; d <= d1 + 70; d += 4) { const gy = F.gh(tw, d); if (gy !== null) pts.push([d, gy]); }
		for (let i = 0; i < pts.length - 1; i++) { const [da, ya] = pts[i], [db, yb2] = pts[i + 1]; fl(sam, 'asphalt', [F.p(tw - 1.6, da, ya + 0.07), F.p(tw + 1.6, da, ya + 0.07), F.p(tw + 1.6, db, yb2 + 0.07), F.p(tw - 1.6, db, yb2 + 0.07)], [[0, da], [3.2, da], [3.2, db], [0, db]], [0, 1, 0], 0xd0d0d0); } }
}

// ---------- Schranke am Ostende (offen, Foto: rot-weißer Schwenkbaum) ----------
export function bauSchranke(sam, F, D) {
	const yWeg = D.mauer.kroneNhn - M.hP, t = 3.0;
	bx(sam, F, 'stahl', t - 0.08, t + 0.08, 4.0, 4.16, yWeg, yWeg + 1.2, 0x7a8084); bx(sam, F, 'stahl', t - 0.08, t + 0.08, 1.46, 1.62, yWeg, yWeg + 1.2, 0x7a8084);
	bx(sam, F, 'rotweiss', t - 0.1, t + 3.2, 1.42, 1.54, yWeg + 1.0, yWeg + 1.12, 0xffffff); // Baum aufgeschwenkt, parallel zur Brüstung
}

// ---------- See und Uferrand ----------
// Seefläche als ebene Fläche auf Spiegelhöhe (Stoff der Welt: S.wasser, gleiche Spiegelung und Wellen wie die Teiche)
export function seeGeometrie(D, F) {
	const pk = D.see.punkte, n = pk.length / 2, y = D.see.spiegelNhn - D.h0 + 0.3;
	const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
	for (let i = 0; i < n; i++) { P[i * 3] = pk[i * 2]; P[i * 3 + 1] = y; P[i * 3 + 2] = pk[i * 2 + 1]; N[i * 3 + 1] = 1; U[i * 2] = pk[i * 2] / 5; U[i * 2 + 1] = pk[i * 2 + 1] / 5; }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
	g.setIndex(D.see.tri); g.computeBoundingSphere(); return g;
}
// Uferrand: Band vom Wasserrand bis zur Stauzielhöhe (freiliegender Steinrand im Absenkbereich), auf das gemessene Gelände gelegt, Rand leicht ausgefranst
export function bauUfer(sam, D) {
	const ring = D.see.ring, n = ring.length, h0 = D.h0, yw = D.see.spiegelNhn - h0 + 0.05, r = zufall(2026), F4 = [0, 1 / 3, 2 / 3, 1];
	const rauh = ring.map(() => 0.72 + 0.5 * r()), ton = ring.map(() => 0.86 + 0.24 * r());
	const pos = (i, k) => { const q = ring[i], w = q[4] * (k === 0 ? 0 : rauh[i]) * F4[k]; return [q[0] + q[2] * w, Math.max(q[5][k] - h0 + 0.1, yw + 0.03 * k), q[1] + q[3] * w]; };
	for (let i = 0; i < n; i++) {
		const j = (i + 1) % n;
		for (let k = 0; k < 3; k++) {
			const a = pos(i, k), b = pos(j, k), c = pos(j, k + 1), d = pos(i, k + 1), g = Math.round(255 * ton[i] * (k === 0 ? 0.8 : 1));
			sam.vier('kies', a, b, c, d, [a[0], a[2]], [b[0], b[2]], [c[0], c[2]], [d[0], d[2]], (g << 16) | (Math.round(g * 0.97) << 8) | Math.round(g * 0.9));
		}
	}
}
// Steine auf dem Uferrand: Instanzen (grobe Brocken, ein Zeichenaufruf je Gebiet)
// Felsbrocken: Ikosaeder (1 Unterteilung) mit verbeulten Ecken, flach schattiert – wirkt wie gebrochener Stein statt Kristall
export function felsGeo(seed = 5) {
	let g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), r = zufall(seed), p = g.attributes.position, m = new Map();
	for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3); if (!m.has(k)) m.set(k, 0.72 + r() * 0.5); const f = m.get(k); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.9, p.getZ(i) * f); }
	g.computeVertexNormals(); return g;
}
export function ufersteine(D, F, S, klein) {
	const ring = D.see.ring, n = ring.length, h0 = D.h0, r = zufall(77), je = klein ? 3 : 7, chunks = new Map(), Z = 160, geo = felsGeo(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
	const liste = [];
	for (let i = 0; i < n; i++) for (let a = 0; a < je; a++) {
		const q0 = ring[i], f = 0.05 + 0.95 * r(), k = Math.min(2, (f * 3) | 0), kf = f * 3 - k, w = q0[4] * (0.72 + 0.5 * r()), y = q0[5][k] + (q0[5][k + 1] - q0[5][k]) * kf;
		if (w < 0.8) continue;
		const gr = r() < 0.08 ? 0.7 + r() * 0.9 : 0.15 + r() * r() * 0.55; liste.push([q0[0] + q0[2] * w * f + (r() - 0.5) * 1.2, y - h0 + gr * 0.25, q0[1] + q0[3] * w * f + (r() - 0.5) * 1.2, gr]);
	}
	for (const L of liste) { const key = Math.floor(L[0] / Z) + ',' + Math.floor(L[2] / Z); let c2 = chunks.get(key); if (!c2) chunks.set(key, c2 = { mx: (Math.floor(L[0] / Z) + 0.5) * Z, mz: (Math.floor(L[2] / Z) + 0.5) * Z, L: [] }); c2.L.push(L); }
	const G = new THREE.Group(); G.name = 'talsperre-steine'; G.userData.chunks = [];
	for (const ch of chunks.values()) {
		const mesh = new THREE.InstancedMesh(geo, S.felsen, ch.L.length); ch.L.forEach((L, i) => {
			e.set(r() * 6, r() * 6, r() * 6); q.setFromEuler(e); s.set(L[3] * (0.9 + r() * 0.6), L[3] * (0.55 + r() * 0.4), L[3] * (0.9 + r() * 0.6)); v.set(L[0], L[1], L[2]); m.compose(v, q, s); mesh.setMatrixAt(i, m);
			const g = 0.2 + r() * 0.2; c.setRGB(g * 1.04, g, g * 0.88); mesh.setColorAt(i, c);
		});
		mesh.userData.mx = ch.mx; mesh.userData.mz = ch.mz; mesh.castShadow = false; mesh.receiveShadow = true; mesh.frustumCulled = true; mesh.computeBoundingSphere?.(); G.add(mesh); G.userData.chunks.push(mesh);
	}
	return G;
}
