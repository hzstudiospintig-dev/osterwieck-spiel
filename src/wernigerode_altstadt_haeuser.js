// Wernigerode Altstadt (31.12.2026): die bekannten Fachwerkhäuser als eigene Bauten – Form aus LoD2 (daten/wernigerode_altstadt.json), Aussehen nach Commons-Fotos (nur angesehen):
//  Krummelsches Haus (Breite Str. 72): ganz in braunem Schnitzwerk, vier Geschosse, Reliefbänder, Arkaden im EG, zwei Gauben, Dachbrüstung
//  Kleinstes Haus (Kochstr. 43): winzig, ockerorange Gefach, braune Balken, grüne Tür, Holzschindeln seitlich, Dachfenster
//  Schiefes Haus (Klintgasse 5): freistehend, weißes Gefach mit Streben, steiles Ziegeldach, Bruchsteinsockel – wirklich geneigt (Scherung)
//  Café Wien (Breite Str. 4): dunkle Balken, bunt bemalte Brüstungsbänder (blau/rot/ocker), Zierschild „Café Wien“
//  Gadenstedtsches Haus (Oberpfarrkirchhof 13): hoher Bruchsteinsockel, ockergelbes Gefach, braune Balken, Ziegeldach mit Gauben
//  Krellsche Schmiede (Breite Str. 95): weiße Gefache, dunkelrotbraune Balken, grünes Rundbogentor, Stirngauben
//  Gothisches Haus (Marktplatz 2): Steinarkade mit drei Spitzbögen, Fachwerk dunkel/ockercreme, großes Schieferdach mit Gauben
// Kennungen ↔ Haus sind nach Lage gewählt (siehe werkzeug/wernigerode_altstadt_erzeuge.py); Kleinstes Haus ist mit den echten Maßen (2,95 × 3,6 m) gesetzt.
import * as THREE from 'three';
import { geschosse, Frame, fenster, fachwerk, gitter, gaube, lodWand, hash, spanAt, ebene, vor, newell, wandAchsen } from './wernigerode_altstadt_bau.js';
import { SCHNITZ } from './wernigerode_altstadt_stoffe.js';
import { Sam } from './brocken_geo.js';
import { ausleger, wandSchild, markise, laterne, kuebel, aufsteller } from './wernigerode_altstadt_dinge.js';

const HZ = 0x3d3531, PI = Math.PI;
const pts = d => { const P = []; for (let i = 0; i < d.length; i += 3) P.push([d[i], d[i + 1], d[i + 2]]); return P; };

// Gauben auf einer Dachfläche: Reihe entlang der Traufe
function daecherGauben(sam, roofs, o) {
	for (const d of roofs) {
		const P = pts(d), n = newell(P); if (n[1] < 0.35 || n[1] > 0.93) continue;
		const sorted = P.slice().sort((a, b) => a[1] - b[1]), A = sorted[0], B = sorted[1];
		const L = Math.hypot(B[0] - A[0], B[2] - A[2]); if (L < 4) continue;
		const hn = Math.hypot(n[0], n[2]), dx = n[0] / hn, dz = n[2] / hn, tanF = hn / n[1];
		let run = 0; for (const p of P) run = Math.max(run, -((p[0] - A[0]) * dx + (p[2] - A[2]) * dz)); if (run < 3.5) continue;
		const cnt = Math.max(1, Math.floor(L / (o.abst || 4.0))), fr = o.hoehe ?? 0.35;
		for (let i = 0; i < cnt; i++) { const t = (i + 0.5) / cnt, bx = A[0] + (B[0] - A[0]) * t, bz = A[2] + (B[2] - A[2]) * t, r = run * fr, x = bx - dx * r, z = bz - dz * r, y = (A[1] + B[1]) / 2 + r * tanF;
			gaube(new Frame(sam, x, y - 0.55, z, dx, dz, o.klein), 0, 0, o.b ?? 0.85, o.h ?? 1.6, { wand: o.wand ?? 0xe6d8b0, holz: o.holz ?? HZ, dach: o.dachMat ?? 'ziegel', tiefe: 1.3, lit: hash(x, z) < 0.5 ? 0.7 : 0 }); }
	}
}
// breiteste Wand (Straßenfront) – Wand mit größter Fläche und mindestens 4 m Breite
function frontWand(h) { let best = null, bl = 0; for (const w of h.w) { const P = pts(w), n = newell(P); if (Math.abs(n[1]) > 0.3) continue; let u0 = 1e9, u1 = -1e9; const hn = Math.hypot(n[0], n[2]) || 1, ex = n[2] / hn, ez = -n[0] / hn; for (const p of P) { const u = p[0] * ex + p[2] * ez; u0 = Math.min(u0, u); u1 = Math.max(u1, u); } const A = (u1 - u0) * (Math.max(...P.map(p => p[1])) - Math.min(...P.map(p => p[1]))); if (A > bl) { bl = A; best = P; } } return best; }
// Frame auf einer Wand (u von links nach rechts, v über Basis) – gleiche Achsen wie lodWand
function wandFrame(sam, P, ringe, basis, klein) {
	const imV = (x, z, p) => { let d = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) d = !d; return d; };
	let Q = P; { const n = newell(P); let cx = 0, cz = 0; for (const p of P) { cx += p[0]; cz += p[2]; } cx /= P.length; cz /= P.length; const hn = Math.hypot(n[0], n[2]); if (hn > 0.3) { const au = ringe.some(r => imV(cx + n[0] / hn * 0.25, cz + n[2] / hn * 0.25, r)), inn = ringe.some(r => imV(cx - n[0] / hn * 0.25, cz - n[2] / hn * 0.25, r)); if (au && !inn) Q = P.slice().reverse(); } }
	const A = wandAchsen(Q); if (!A) return null; const us = Q.map(p => (p[0] - A.ox) * A.ex + (p[2] - A.oz) * A.ez);
	return { F: new Frame(sam, A.ox, basis, A.oz, A.nx, A.nz, klein), umin: Math.min(...us), umax: Math.max(...us) };
}
// Geometrien eines Hilfs-Sam um die Basis scheren (Schiefes Haus): Versatz = k·(y − y0) in Richtung (dx, dz)
function scheren(q, y0, k, dx, dz) { for (const l of q.t.values()) for (const g of l) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const o = k * Math.max(0, p.getY(i) - y0); p.setX(i, p.getX(i) + dx * o); p.setZ(i, p.getZ(i) + dz * o); } g.computeVertexNormals(); } }
function uebernehme(ziel, q) { for (const [m, l] of q.t) { const zl = ziel.liste(m); for (const g of l) { zl.push(g); ziel.z += g.attributes.position.count; } } q.t.clear(); }

// Index der Straßenfront (größte Wandfläche)
function frontIdx(h) { let best = -1, bl = 0; h.w.forEach((w, i) => { const P = pts(w), n = newell(P); if (Math.abs(n[1]) > 0.3) return; let u0 = 1e9, u1 = -1e9; const hn = Math.hypot(n[0], n[2]) || 1, ex = n[2] / hn, ez = -n[0] / hn; for (const p of P) { const u = p[0] * ex + p[2] * ez; u0 = Math.min(u0, u); u1 = Math.max(u1, u); } const A = (u1 - u0) * (Math.max(...P.map(p => p[1])) - Math.min(...P.map(p => p[1]))); if (A > bl) { bl = A; best = i; } }); return best; }
function wandLaenge(w) { const P = pts(w), n = newell(P); const hn = Math.hypot(n[0], n[2]) || 1, ex = n[2] / hn, ez = -n[0] / hn; let u0 = 1e9, u1 = -1e9; for (const p of P) { const u = p[0] * ex + p[2] * ez; u0 = Math.min(u0, u); u1 = Math.max(u1, u); } return u1 - u0; }
const sq = (F, u0, u1, v0, v1, w, key, tint) => { const r = SCHNITZ[key]; F.quad('schnitz', u0, u1, v0, v1, w, tint, [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]); };
const LICHT = (k, a = 0.55) => hash(k, 17) < a ? 0.25 + hash(k, 3) * 0.75 : 0;
export const WAENDE = [];   // Prüfliste: Haus, Wand, Länge, Fenster, Türen (Wände ab 3 m)
// alle Wände eines Hauses: Front/Seiten getrennt, Erdgeschossfenster und eine Tür an der längsten Seitenwand
function waende(sam, h, o, c) {
	const fi = frontIdx(h), order = h.w.map((w, i) => i).sort((a, b) => wandLaenge(h.w[b]) - wandLaenge(h.w[a])); let door = c.tuer === false ? 1 : 0;
	for (const i of order) { const fr = i === fi, L = wandLaenge(h.w[i]), n = newell(pts(h.w[i])), flach = c.flach && (!fr || c.flachAlle);
		const R = lodWand(sam, pts(h.w[i]), h.f, { basis: h.g, zonen: fr ? c.zonF : (c.zonS || c.zonF), fenster: fr ? c.fzF : (c.fzS || c.fzF), kragen: c.kragen, holz: c.holz, klein: o.klein || flach, tuer: !fr && !door && L >= 3 && Math.abs(n[1]) < 0.3 ? (c.tuer || {}) : null });
		if (R && R.nTuer) door++;
		if (R && R.laenge >= 3 && !o.fern) WAENDE.push({ haus: h.key, wand: i, front: fr, laenge: +R.laenge.toFixed(1), fenster: R.nWin, tueren: R.nTuer }); }
	return fi;
}
// Dach: Flächen, Dachrinne, Fallrohre, Schornstein
function daecher(sam, h, mat, farbe = 0xffffff, o = {}) {
	const roofs = []; for (const d of h.d) { const P = pts(d); if (P.length >= 3 && Math.abs(newell(P)[1]) > 0.08) { ebene(sam, mat, P, farbe); if (newell(P)[1] > 0.3) roofs.push(P); } }
	if (o.fern) return;
	// Traufbrett, Ortgang- und First-Bretter auf den Dachkanten (kein loses Plattenende, Dachkante sichtbar)
	for (const P of roofs) for (let i = 0; i < P.length; i++) { const A = P[i], B = P[(i + 1) % P.length], dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], Lh = Math.hypot(dx, dz), L = Math.hypot(Lh, dy); if (L < 0.8) continue; sam.vier('farbe2', [A[0], A[1] + 0.06, A[2]], [B[0], B[1] + 0.06, B[2]], [B[0], B[1] - 0.1, B[2]], [A[0], A[1] - 0.1, A[2]], [0, 0], [L, 0], [L, 0.16], [0, 0.16], 0x4a3a30); }
	roofs.sort((a, b) => b.length - a.length); let pipes = 0;
	for (const P of roofs.slice(0, 5)) { const sorted = P.slice().sort((a, b) => a[1] - b[1]), A = sorted[0], B = sorted[1], L = Math.hypot(B[0] - A[0], B[2] - A[2]); if (L < 2.5 || Math.abs(A[1] - B[1]) > 0.4) continue;
		const n = newell(P), hn = Math.hypot(n[0], n[2]) || 1, dx = n[0] / hn, dz = n[2] / hn, ry = Math.atan2(-(B[2] - A[2]), B[0] - A[0]);
		sam.box('farbe', (A[0] + B[0]) / 2 + dx * 0.13, (A[1] + B[1]) / 2 - 0.07, (A[2] + B[2]) / 2 + dz * 0.13, L, 0.1, 0.13, ry, 0x8d9296);                // Dachrinne
		if (pipes < 3) { const E = (hash(A[0], A[2]) < 0.5 ? A : B); const gy = h.g; sam.cyl('farbe', E[0] + dx * 0.2, gy, E[2] + dz * 0.2, 0.05, 0.05, E[1] - gy - 0.1, sam.klein ? 4 : 8, 0x80858a); if (!sam.klein) sam.box('farbe', E[0] + dx * 0.2, E[1] - 0.15, E[2] + dz * 0.2, 0.14, 0.12, 0.14, 0, 0x80858a); pipes++; } }
	// Schornstein am First der größten Fläche
	const P0 = roofs[0]; if (P0) { const top = P0.slice().sort((a, b) => b[1] - a[1]), A = top[0], B = top[1], t = o.kamin ?? 0.35; if (Math.hypot(B[0] - A[0], B[2] - A[2]) > 1.5) { const x = A[0] + (B[0] - A[0]) * t, z = A[2] + (B[2] - A[2]) * t, y = A[1] + (B[1] - A[1]) * t, ry = Math.atan2(-(B[2] - A[2]), B[0] - A[0]);
		sam.box('ziegel', x, y + 0.45, z, 0.75, 2.0, 0.75, ry, 0xc87a5a); sam.box('stein', x, y + 1.5, z, 0.95, 0.14, 0.95, ry, 0xb8b2a4); sam.box('farbe', x, y + 1.62, z, 0.55, 0.1, 0.55, ry, 0x2a2a2c); } }
}
// ---------- Krummelsches Haus: Schnitzfassade (Breite Str. 72, 1674) ----------
function schnitzFassade(F, umin, umax, g, o) {
	const W = umax - umin, N = 5, x0 = umin + 0.45, sp = (W - 0.9) / N, B = k => x0 + k * sp, TI = 0xffe6cc, TD = 0xf0c496, PIL = 0.34;
	// Erdgeschoss: Pilaster + vier Rundbögen (Auslagen und Türen), Bogenfelder
	for (let k = 0; k <= N; k++) sq(F, B(k) - PIL / 2, B(k) + PIL / 2, 0.45, 3.9, 0.05, 'pilaster', TD);
	for (let i = 0; i < N; i++) { const u = (B(i) + B(i + 1)) / 2, hw = sp / 2 - 0.28, tür = i === 1 || i === 3 || (N === 5 && i === 4);
		F.poly(tür ? 'balken' : 'glas', [[u - hw, 0.5], [u + hw, 0.5], [u + hw, 2.3], [u + hw * 0.7, 2.8], [u, 3.05], [u - hw * 0.7, 2.8], [u - hw, 2.3]], 0.1, tür ? 0x5a3520 : 0xffffff);
		if (!tür && !F.klein) { F.box('balken', u - hw, u + hw, 1.3, 1.36, 0.1, 0.16, 0x5a3520); }
		sq(F, u - sp / 2 + 0.2, u + sp / 2 - 0.2, 3.1, 3.9, 0.05, 'bogen', TI); }
	let v = 3.9;
	for (let f = 0; f < 3; f++) {
		F.box('balken', umin, umax, v - 0.1, v + 0.04, 0, 0.3, 0x8a5430);                                   // Gurtgesims
		for (let i = 0; i < N; i++) sq(F, B(i) + PIL / 2, B(i + 1) - PIL / 2, v + 0.04, v + 0.9, 0.05, (i + f) % 2 ? 'ranken' : 'figuren', TI);   // Brüstungsrelief
		for (let k = 0; k <= N; k++) sq(F, B(k) - PIL / 2, B(k) + PIL / 2, v + 0.9, v + 2.5, 0.05, 'pilaster', TD);
		for (let i = 0; i < N; i++) { const u = (B(i) + B(i + 1)) / 2; fenster(F, u, v + 1.0, 0.92, 1.45, { rahmen: 0xd9d6cc, sprossen: [2, 2], lit: LICHT(i * 7 + f), bank: 0x9a5c34, tiefe: 0.12 }); sq(F, u - 0.5, u + 0.5, v + 2.5, v + 2.88, 0.05, 'fenster', TI); }
		sq(F, umin + 0.1, umax - 0.1, v + 2.5, v + 2.88, 0.045, 'konsolen', TD);
		v += 2.88; }
	for (let i = 0; i < N; i++) sq(F, B(i) + PIL / 2, B(i + 1) - PIL / 2, v, v + 0.95, 0.05, 'figuren', TI);
	F.box('balken', umin - 0.05, umax + 0.05, v + 0.95, v + 1.25, 0, 0.45, 0x7a4426); F.box('balken', umin + 0.1, umax - 0.1, v + 0.8, v + 0.95, 0.1, 0.3, 0x6a3a20);
	if (!F.klein) { F.box('eisen', umin, umax, v + 2.1, v + 2.17, 0.38, 0.43); for (let i = 0; i <= 18; i++) { const u = umin + i * W / 18; F.box('eisen', u - 0.015, u + 0.015, v + 1.25, v + 2.1, 0.39, 0.42); } }
	// zwei Zwerchhäuser (Flachdach) über der Traufe
	for (const s of [-1, 1]) { const u = (umin + umax) / 2 + s * W * 0.27, V0 = v + 1.25;
		sq(F, u - 0.95, u + 0.95, V0, V0 + 2.1, 0.0, 'konsolen', TD);
		F.box('balken', u - 0.95, u + 0.95, V0, V0 + 2.1, -1.5, -0.01, 0xb97a4a); for (const sd of [-1, 1]) F.box('balken', sd < 0 ? u - 0.97 : u + 0.89, sd < 0 ? u - 0.89 : u + 0.97, V0, V0 + 2.1, -1.5, 0, 0xa8683c);
		F.box('balken', u - 1.1, u + 1.1, V0 + 2.1, V0 + 2.3, -1.6, 0.25, 0x6a4a34); fenster(F, u, V0 + 0.35, 0.8, 1.2, { rahmen: 0xd9d6cc, sprossen: [2, 2], lit: s > 0 ? 0.7 : 0, bank: 0x9a5c34 }); }
}
// Frame auf einer Wand (u von links nach rechts, v über Basis) – gleiche Achsen wie lodWand; Rückgabe + u-Spanne
// Fensterzeilen: Front und Seite; Seiten bekommen zusätzlich Erdgeschossfenster
const FZ = (reihen, abst, o, licht = 0.5, rand = 0.9) => ({ reihen, abst, rand, o, licht });
const REGELN = {
	krummel(sam, h, o) {
		const g = h.g, side = [{ h: 0.6, mat: 'stein', farbe: 0xcfc3a3 }, { h: 99, mat: 'putz', farbe: 0xe6d6b0 }];
		const fi = waende(sam, h, o, { zonF: [{ h: 0.45, mat: 'stein', farbe: 0xcfc3a3 }, { h: 99, mat: 'putz', farbe: 0xb87a4e }], fzF: null, zonS: side, fzS: FZ([{ v: 1.3, h: 1.4, b: 0.9 }, { v: 4.6, h: 1.4, b: 0.9 }, { v: 7.8, h: 1.4, b: 0.9 }, { v: 10.9, h: 1.3, b: 0.85 }], 2.4, { rahmen: 0xece6d6, sprossen: [2, 2], bank: 0xbfb49a }, 0.4, 1.0), holz: 0x4a2f20 });
		const R = wandFrame(sam, pts(h.w[fi]), h.f, g, o.klein); if (R) schnitzFassade(R.F, R.umin, R.umax, g, o);
		daecher(sam, h, 'ziegel', 0xffffff, { fern: o.fern });
	},
	schief(sam, h, o) {
		const q = new Sam(sam.S), fach = { holz: 0x5a4030, abst: 1.5, muster: 'x', tw: 0.13, sb: 0.1 };
		const zon = geschosse([1.2, 'stein', 0xb8ad94], 3.8, 3, 'gefach', 0xe2d6bf, fach, null, 0.22), ro = { rahmen: 0x7a5538, sprossen: [2, 2], bank: 0xa89b80 };
		waende(q, h, o, { zonF: zon, fzF: FZ([{ v: 2.2, h: 1.2, b: 0.8 }, { v: 6.0, h: 1.2, b: 0.8 }, { v: 9.8, h: 1.1, b: 0.8 }], 2.6, ro, 0.3, 1.0), kragen: [4.9, 8.7], holz: 0x5a4030 });
		daecher(q, h, 'ziegel', 0xf2b08a, { fern: o.fern }); daecherGauben(q, h.d, { klein: o.klein, abst: 4.5, wand: 0xe2d6bf, b: 0.8, h: 1.4 });
		scheren(q, h.g, 0.13, 0.7, 0.714); uebernehme(sam, q);
	},
	wien(sam, h, o) {
		const fach = { holz: 0x2a201c, abst: 1.4, muster: 'k', tw: 0.12 };
		const zF = [{ h: 0.5, mat: 'stein', farbe: 0xbdb298 }, { h: 3.6, mat: 'balken', farbe: 0x7a5038 }, ...geschosse([3.6, 'balken', 0x7a5038], 3.3, 2, 'gefach', 0xeae0c6, fach, null, 0.25).slice(1)];
		const zS = [{ h: 0.5, mat: 'stein', farbe: 0xbdb298 }, { h: 3.6, mat: 'putz', farbe: 0xe0d3b4 }, ...geschosse([3.6, 'putz', 0xe0d3b4], 3.3, 2, 'gefach', 0xeae0c6, fach, null, 0.25).slice(1)];
		const ro = { rahmen: 0xf0ece2, sprossen: [2, 2], bank: 0xb9ad94 };
		const fi = waende(sam, h, o, { zonF: zF, zonS: zS, fzF: FZ([{ v: 4.6, h: 1.4, b: 0.85, kasten: true }, { v: 7.9, h: 1.3, b: 0.85, kasten: true }], 1.5, ro, 0.6, 0.8), fzS: FZ([{ v: 1.2, h: 1.5, b: 0.9 }, { v: 4.6, h: 1.4, b: 0.85, kasten: true }, { v: 7.9, h: 1.3, b: 0.85, kasten: true }], 1.9, ro, 0.6, 0.8), kragen: [3.6, 6.9], holz: 0x2a201c });
		const R = wandFrame(sam, pts(h.w[fi]), h.f, g0(h), o.klein); if (R) { const { F, umin, umax } = R, FARB = [0x3a5fa8, 0xb23a2a, 0xd9a43a, 0x2f6f78], m = (umin + umax) / 2;
			for (const v of [3.75, 7.05]) { const n = Math.max(3, Math.floor((umax - umin) / 0.85)); for (let i = 0; i < n; i++) { const u0 = umin + i * (umax - umin) / n, u1 = u0 + (umax - umin) / n - 0.05; F.quad('farbe', u0 + 0.05, u1, v + 0.05, v + 0.6, 0.4, FARB[(i + (v > 5 ? 1 : 0)) % 4]); F.scheibe('gold', (u0 + u1) / 2, v + 0.33, 0.41, 0.1, 0.02, 0xffffff, 8); } }
			const hwid = Math.min(0.95, (umax - umin) / 5.5);
			for (const [c, tür] of [[umin + (umax - umin) * 0.22, false], [umin + (umax - umin) * 0.52, false], [umin + (umax - umin) * 0.82, true]]) { F.poly(tür ? 'balken' : 'glas', [[c - hwid, 0.7], [c + hwid, 0.7], [c + hwid, 2.2], [c + hwid * 0.6, 2.8], [c, 3.0], [c - hwid * 0.6, 2.8], [c - hwid, 2.2]], 0.12, tür ? 0x3a2a20 : 0xffffff); if (!tür) { F.box('farbe', c - hwid - 0.08, c - hwid, 0.6, 2.4, 0.08, 0.2, 0xefe8d6); F.box('farbe', c + hwid, c + hwid + 0.08, 0.6, 2.4, 0.08, 0.2, 0xefe8d6); } }
			wandSchild(F, m, 3.0, 10, Math.min(3.2, umax - umin - 0.5), 0.5, 0.05); F.poly('farbe', [[m - 1.4, 11.1], [m + 1.4, 11.1], [m, 12.6]], 0.45, 0x3a5fa8); }
		daecher(sam, h, 'ziegel', 0xffffff, { fern: o.fern }); daecherGauben(sam, h.d, { klein: o.klein, abst: 4.5, wand: 0x3a2a22, b: 0.8, h: 1.4 });
	},
	gadenstedt(sam, h, o) {
		const fach = { holz: 0x3a2a1e, abst: 1.5, muster: 'k', tw: 0.13 }, zon = geschosse([3.2, 'stein', 0xa89c84], 3.5, 2, 'gefach', 0xe9dca8, fach, null, 0.25);
		const ro = { rahmen: 0x6a4a34, sprossen: [3, 2], tiefe: 0.1, bank: 0xa89b80 };
		const fi = waende(sam, h, o, { zonF: zon, fzF: FZ([{ v: 1.4, h: 0.8, b: 0.55 }, { v: 4.6, h: 1.15, b: 0.8 }, { v: 8.1, h: 1.1, b: 0.8 }], 2.2, ro, 0.4, 1.0), kragen: [3.2, 6.7], holz: 0x3a2a1e });
		const R = wandFrame(sam, pts(h.w[fi]), h.f, h.g, o.klein); if (R) { const { F, umin, umax } = R;
			F.box('balken', umax - 2.6, umax - 1.2, 0.0, 2.3, 0.02, 0.2, 0x3a2a1a); F.poly('balken', [[umax - 2.5, 0.0], [umax - 1.3, 0.0], [umax - 1.3, 1.9], [umax - 1.9, 2.15], [umax - 2.5, 1.9]], 0.22, 0x5a3a26);
			const eu = umin + (umax - umin) * 0.3; F.box('balken', eu - 1.0, eu + 1.0, 4.0, 6.2, 0.0, 0.7, 0x4a3426); fenster(F, eu, 4.5, 1.3, 1.1, { rahmen: 0xd8cdb2, sprossen: [3, 2], bank: false, tiefe: 0.1, lit: 0.6 }); }
		daecher(sam, h, 'ziegel', 0xffffff, { fern: o.fern }); daecherGauben(sam, h.d, { klein: o.klein, abst: 4.5, wand: 0xe9dca8, b: 0.8, h: 1.4 });
	},
	krell(sam, h, o) {
		const HZ2 = 0x6a2a2e, fach = { holz: HZ2, abst: 1.2, muster: 'x', tw: 0.14, st: 0.15 }, zon = geschosse([0.8, 'stein', 0xc2b79c], 3.4, 3, 'gefach', 0xf3efe4, fach, null, 0.2);
		const ro = { rahmen: 0xf0ece0, sprossen: [2, 3], bank: 0xcfc5a8 };
		const fi = waende(sam, h, o, { zonF: zon, fzF: FZ([{ v: 1.7, h: 1.3, b: 0.8 }, { v: 5.1, h: 1.3, b: 0.8 }, { v: 8.5, h: 1.2, b: 0.75 }], 1.9, ro, 0.5, 1.0), kragen: [4.2, 7.6], holz: HZ2, tuer: { farbe: 0x2f6a45 } });
		const R = wandFrame(sam, pts(h.w[fi]), h.f, h.g, o.klein); if (R) { const { F, umin, umax } = R, u = umax - 1.5;
			for (const [v0, v1] of [[3.95, 4.8], [7.35, 8.2]]) gitter(vor(F, 0.2), umin + 0.2, umax - 0.2, v0, v1, 0.1, HZ2, 0.3, 0.05);
			F.poly('farbe', [[u - 0.95, 0.0], [u + 0.95, 0.0], [u + 0.95, 2.3], [u + 0.6, 2.9], [u, 3.15], [u - 0.6, 2.9], [u - 0.95, 2.3]], 0.14, 0x2f6a45); F.box('balken', u - 0.02, u + 0.02, 0, 2.6, 0.15, 0.19, 0x1d4a30); F.scheibe('glas', u, 2.75, 0.16, 0.38, 0.02, 0xffffff, 12);
			F.box('stein', u - 1.15, u - 0.95, 0, 2.4, 0, 0.3, 0x8a7e66); F.box('stein', u + 0.95, u + 1.15, 0, 2.4, 0, 0.3, 0x8a7e66); F.box('eisen', umin + 1.2, umin + 1.25, 2.6, 3.1, 0.05, 0.12); F.klotz('eisen', umin + 1.6, 2.9, 0.5, 0.5, 0.35, 0.05, 0x222222); }
		daecher(sam, h, 'ziegel', 0xffffff, { fern: o.fern }); daecherGauben(sam, h.d, { klein: o.klein, abst: 5.0, wand: 0xf3efe4, holz: HZ2, b: 0.9, h: 1.7, hoehe: 0.3 });
	},
	gothisch(sam, h, o) {
		const fach = { holz: 0x3a2c24, abst: 1.3, muster: 'leer', tw: 0.12 }, zon = geschosse([4.1, 'stein', 0xf0dccc], 3.75, 2, 'gefach', 0xe9dcb0, fach, null, 0.3);
		const ro = { rahmen: 0xe9e2d0, sprossen: [2, 3], bank: 0xcfc5a8 };
		const fi = waende(sam, h, o, { zonF: zon, fzF: FZ([{ v: 5.3, h: 1.5, b: 1.0 }, { v: 9.0, h: 1.5, b: 1.0 }], 1.3, ro, 0.6, 0.9), fzS: FZ([{ v: 1.4, h: 1.8, b: 0.95 }, { v: 5.3, h: 1.5, b: 1.0 }, { v: 9.0, h: 1.5, b: 1.0 }], 1.9, ro, 0.6, 0.9), kragen: [4.1, 7.85], holz: 0x3a2c24 });
		const R = wandFrame(sam, pts(h.w[fi]), h.f, h.g, o.klein); if (R) { const { F, umin, umax } = R, n = 3, bw = (umax - umin) / (n + 1.2);
			for (let i = 0; i < n; i++) { const u = umin + (i + 0.5) * bw + 0.4, hw = Math.min(0.95, bw * 0.28); F.poly('stein', [[u - hw - 0.35, 0.0], [u + hw + 0.35, 0.0], [u + hw + 0.35, 2.4], [u, 3.9], [u - hw - 0.35, 2.4]], 0.06, 0xe0b8a8);
				F.poly('glas', [[u - hw, 0.4], [u + hw, 0.4], [u + hw, 2.2], [u, 3.45], [u - hw, 2.2]], 0.12, 0xffffff); F.box('eisen', u - 0.02, u + 0.02, 0.4, 2.8, 0.13, 0.16); F.box('eisen', u - hw, u + hw, 1.1, 1.15, 0.13, 0.16); F.box('stein', u - hw - 0.3, u - hw, 0, 2.3, 0, 0.18, 0xd0a898); F.box('stein', u + hw, u + hw + 0.3, 0, 2.3, 0, 0.18, 0xd0a898); }
			for (let i = 0; i < 3; i++) { const u = umin + (umax - umin) * (0.62 + i * 0.12); F.poly('glas', [[u - 0.5, 0.7], [u + 0.5, 0.7], [u + 0.5, 2.6], [u - 0.5, 2.6]], 0.1, 0xffffff); }
			wandSchild(F, (umin + umax) / 2, 4.25, 12, 2.6, 0.45); ausleger(F, umin + 0.6, 4.7, 14, 0.7, 0.45, 0.9); }
		daecher(sam, h, 'schiefer', 0xffffff, { fern: o.fern }); daecherGauben(sam, h.d, { klein: o.klein, abst: 3.4, wand: 0xe9dcb0, dachMat: 'schiefer', b: 0.8, h: 1.5, hoehe: 0.3 });
	},
	// ---------- allgemeines Fachwerkhaus nach Eintrag (Sonderbau aus der Straßenliste) ----------
	generisch(sam, h, o) {
		const sp = h.spec, stock = sp.stock ?? 3.2, egH = sp.eg ?? 3.4, st = [egH, sp.egMat ?? 'gefach', sp.egFarbe ?? sp.gefach];
		const fach = { holz: sp.holz, abst: sp.abst ?? 1.4, muster: sp.muster ?? 'x', tw: 0.12, st: 0.13 };
		const zon = geschosse(sp.sockel ? [sp.sockel[0], sp.sockel[1], sp.sockel[2]] : [0.6, 'stein', 0xbfb59c], 0.0001, 0, 'putz', 0xffffff, null).slice(0, 1);
		const z2 = [{ h: 0.6, mat: 'stein', farbe: 0xbfb59c }, { h: egH, mat: sp.egMat === 'putz' ? 'putz' : sp.egMat === 'stein' ? 'stein' : 'gefach', farbe: sp.egFarbe ?? sp.gefach, fach: sp.egMat === 'putz' || sp.egMat === 'stein' ? null : fach, krag: 0 }];
		for (let k = 1; k <= (sp.n ?? 2); k++) z2.push({ h: egH + k * stock, mat: sp.mat ?? 'gefach', farbe: sp.gefach, fach, krag: k * (sp.krag ?? 0.22) });
		z2.push({ h: 99, mat: sp.mat ?? 'gefach', farbe: sp.gefach, fach: { ...fach, muster: 'leer' }, krag: ((sp.n ?? 2) + 1) * (sp.krag ?? 0.22) }); void zon; void st;
		const ro = { rahmen: sp.rahmen ?? 0xf0ece0, sprossen: [2, 2], bank: 0xc4baa0, voll: true }, rows = [], nU = sp.n ?? 2; for (let k = 1; k <= nU; k++) rows.push({ v: egH + (k - 1) * stock + 0.95, h: 1.3, b: 0.85, kasten: k === 1 && sp.blumen });
		const rowsS = [{ v: 1.3, h: 1.4, b: 0.9 }, ...rows];
		const fi = waende(sam, h, o, { zonF: z2, fzF: FZ(rows, sp.abstF ?? 1.7, ro, 0.5, 0.9), fzS: FZ(rowsS, 2.2, ro, 0.5, 0.9), kragen: Array.from({ length: nU + 1 }, (_, k) => egH + k * stock).slice(0, nU + 1), holz: sp.holz, flach: true, flachAlle: !!sp.leicht, tuer: { farbe: sp.tuer ?? 0x5a3a26 } });
		const R = wandFrame(sam, pts(h.w[fi]), h.f, h.g, o.klein || !!sp.leicht); if (R) { const { F, umin, umax } = R, m = (umin + umax) / 2, w = umax - umin;
			if (sp.laden === 'schaufenster') { const nF = Math.max(1, Math.floor((w - 1.8) / 1.7)); for (let i = 0; i < nF; i++) { const c = umin + 0.6 + (i + 0.5) * (w - 2.0) / nF, hw = Math.min(0.8, (w - 2.0) / nF * 0.42); F.poly('glas', [[c - hw, 0.8], [c + hw, 0.8], [c + hw, 2.5], [c - hw, 2.5]], 0.12, 0xffffff); F.box('balken', c - hw - 0.06, c + hw + 0.06, 2.5, 2.62, 0, 0.18, sp.holz); F.box('balken', c - hw - 0.06, c + hw + 0.06, 0.7, 0.8, 0, 0.18, sp.holz); }
				const dc = umax - 0.9; F.poly('balken', [[dc - 0.5, 0.1], [dc + 0.5, 0.1], [dc + 0.5, 2.3], [dc - 0.5, 2.3]], 0.12, sp.tuer ?? 0x5a3a26); F.poly('glas', [[dc - 0.35, 1.2], [dc + 0.35, 1.2], [dc + 0.35, 2.1], [dc - 0.35, 2.1]], 0.13, 0xffffff);
				if (sp.schild != null) ausleger(F, umin + 0.5, 3.6, sp.schild, 0.75, 0.5, 0.9); if (sp.markise) markise(F, umin + 0.4, Math.min(umax - 1.4, umin + 5.0), 3.0, 1.2, 0xe9e0c8, sp.markise, 0.35); }
			else if (sp.laden === 'tor') { const c = umax - 1.5; F.poly('farbe', [[c - 0.95, 0.0], [c + 0.95, 0.0], [c + 0.95, 2.3], [c + 0.6, 2.9], [c, 3.1], [c - 0.6, 2.9], [c - 0.95, 2.3]], 0.14, sp.tuer ?? 0x2f6a45); }
			else { const dc = umin + w * 0.7; F.poly('balken', [[dc - 0.5, 0.0], [dc + 0.5, 0.0], [dc + 0.5, 2.3], [dc - 0.5, 2.3]], 0.12, sp.tuer ?? 0x5a3a26); fenster(F, umin + w * 0.25, 1.2, 0.9, 1.4, { rahmen: sp.rahmen ?? 0xf0ece0, sprossen: [2, 2], bank: 0xc4baa0, lit: 0.4 }); }
			if (sp.gitter) for (let k = 1; k <= nU; k++) gitter(vor(F, 0.05), umin + 0.2, umax - 0.2, egH + (k - 1) * stock + 0.2, egH + (k - 1) * stock + 0.85, 0.1, sp.holz, 0.3, 0.05); }
		daecher(sam, h, sp.dach === 'schiefer' ? 'schiefer' : 'ziegel', 0xffffff, { fern: o.fern }); if (sp.gauben !== false) daecherGauben(sam, h.d, { klein: o.klein, abst: sp.gaubeAbst ?? 4.6, wand: sp.gefach, holz: sp.holz, dachMat: sp.dach === 'schiefer' ? 'schiefer' : 'ziegel', b: 0.8, h: 1.5, hoehe: 0.3 });
	},
};
const g0 = h => h.g;
// Kleinstes Haus: 2,95 m breit, 2,4 m tief (Grundfläche 7 m², 4,2 m hoch); der Rest des LoD2-Grundrisses (7,7 × 2,4 m) wird mit einem schlichten Nachbarhaus gefüllt, damit keine Lücke entsteht
function kleinstes(sam, h, o) {
	const f = h.f[0], P = []; for (let i = 0; i < f.length; i += 2) P.push([f[i], f[i + 1]]);
	// längste Kante, nach Süden (z größer) gewandt = Front
	let best = null, bl = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > bl) { bl = L; best = [a, b]; } }
	let [A, B] = best; if (A[0] > B[0]) [A, B] = [B, A]; const L = bl, dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L; let nx = dz, nz = -dx; if (nz < 0) { nx = -nx; nz = -nz; }
	const F0 = new Frame(sam, A[0], 0, A[1], nx, nz, o.klein); const ox = F0.ex * dx + F0.ez * dz >= 0 ? A : B; const rev = F0.ex * dx + F0.ez * dz < 0;
	const g = h.g, Fr = new Frame(sam, ox[0], g, ox[1], nx, nz, o.klein), T = 2.4, BW = 2.95, E = 3.3, FI = 4.2;
	const u0 = rev ? L - BW : 0, u1 = u0 + BW, uN0 = rev ? 0 : BW, uN1 = rev ? L - BW : L;       // Kleinstes Haus und Nachbar in u
	const back = new Frame(sam, ...(() => { const p = Fr.P(0, 0, -T); return [p[0], g, p[2]]; })(), -nx, -nz, o.klein);
	// --- Kleinstes Haus ---
	Fr.quad('stein', u0, u1, -1.2, 0.5, 0.01, 0xcfc3a3); fachwerk(Fr, u0, u1, 0.5, 2.4, { holz: 0x4a2f20, gefach: 0xe8a845, muster: 'x', abst: 1.5, tw: 0.1, st: 0.12 });
	fachwerk(vor(Fr, 0.2), u0, u1, 2.4, E, { holz: 0x4a2f20, gefach: 0xe29c3a, muster: 'leer', abst: 1.5, tw: 0.1, st: 0.12 }); Fr.box('balken', u0 - 0.05, u1 + 0.05, 2.28, 2.5, 0, 0.3, 0x4a2f20);
	const um = (u0 + u1) / 2; fenster(Fr, um - 0.6, 1.1, 0.55, 0.8, { rahmen: 0x2f7a6a, sprossen: [2, 2], lit: 0.7, kasten: 0xd8334a, bank: 0x8a7e66 }); fenster(vor(Fr, 0.2), um - 0.55, 2.55, 0.6, 0.55, { rahmen: 0x2f7a6a, sprossen: [2, 1], lit: 0.4, kasten: 0xe46a8a, bank: false });
	Fr.poly('farbe', [[um + 0.35, 0.5], [um + 1.2, 0.5], [um + 1.2, 1.95], [um + 0.78, 2.2], [um + 0.35, 1.95]], 0.12, 0x3a8a78); Fr.klotz('eisen', um + 1.1, 1.2, 0.14, 0.05, 0.05, 0.05, 0xffffff);
	Fr.poly('gefach', [[u0, E], [u1, E], [um, FI]], 0.0, 0xe29c3a); gaube(vor(Fr, 0.05), um, E - 0.3, 0.55, 0.9, { wand: 0xe29c3a, dach: 'ziegel', tiefe: 0.6 });
	// Seiten (West/Ost) und Rückwand
	for (const [uu, sg] of [[u0, -1], [u1, 1]]) { const Fs = new Frame(sam, ...(() => { const p = Fr.P(uu, 0, -T / 2); return [p[0], g, p[2]]; })(), Fr.ex * sg, Fr.ez * sg, o.klein); { Fs.quad('balken', -T / 2, T / 2, -1.2, E, 0.0, 0xc89850, [[-T / 2, -1.2], [T / 2, -1.2], [T / 2, E], [-T / 2, E]]); } }
	back.quad('gefach', -u1, -u0, -1.2, E, 0, 0xe29c3a); back.poly('gefach', [[-u1, E], [-u0, E], [-um, FI]], 0, 0xe29c3a);
	back.box('balken', -u1, -u0, E - 0.05, E + 0.02, 0, 0.12, 0x6a3a20);
	const hl = (a, b) => Fr.P(a, 0, 0.3), cc = (u, w, v) => Fr.P(u, v, w);
	const rd = (ua, ub, ve, vf) => { ebene(sam, 'ziegel', [cc(ua - 0.3, 0.35, ve), cc(um, 0.35, vf), cc(um, -T - 0.35, vf), cc(ua - 0.3, -T - 0.35, ve)].map(p => [p[0], g + p[1], p[2]])); };
	{ const a = cc(u0 - 0.3, 0.35, 0), b = cc(um, 0.35, 0), c = cc(um, -T - 0.35, 0), d2 = cc(u0 - 0.3, -T - 0.35, 0); const dn = (p, v) => [p[0], g + v, p[2]]; ebene(sam, 'ziegel', [dn(a, E - 0.15), dn(b, FI), dn(c, FI), dn(d2, E - 0.15)]); const a2 = cc(u1 + 0.3, 0.35, 0), d3 = cc(u1 + 0.3, -T - 0.35, 0); ebene(sam, 'ziegel', [dn(b, FI), dn(a2, E - 0.15), dn(d3, E - 0.15), dn(c, FI)]); } void hl; void rd;
	aufsteller(sam, ...Fr.P(u0 - 0.2, 0, 1.0), Math.atan2(nx, nz), true);
	// --- Nachbar (schlicht, zwei Geschosse, Satteldach), füllt den Rest des LoD2-Grundrisses ---
	if (uN1 - uN0 > 0.5) { const NE = 5.6, NF = 7.2, a = Math.min(uN0, uN1), b = Math.max(uN0, uN1), nm = (a + b) / 2;
		Fr.quad('stein', a, b, -1.2, 0.5, 0.01, 0xcfc3a3); Fr.quad('putz', a, b, 0.5, NE, 0.0, 0xe2c898); Fr.poly('putz', [[a, NE], [b, NE], [nm, NF]], 0.0, 0xe2c898); back.quad('putz', -b, -a, -1.2, NE, 0, 0xe2c898); back.poly('putz', [[-b, NE], [-a, NE], [-nm, NF]], 0, 0xe2c898);
		const nW = Math.max(1, Math.floor((b - a) / 1.8)); for (let i = 0; i < nW; i++) { const u = a + (i + 0.5) * (b - a) / nW; fenster(Fr, u, 1.2, 0.8, 1.3, { rahmen: 0xece6d6, sprossen: [2, 2], lit: LICHT(i + 40), bank: 0xbfb49a }); fenster(Fr, u, 3.9, 0.8, 1.2, { rahmen: 0xece6d6, sprossen: [2, 2], lit: LICHT(i + 50), bank: 0xbfb49a, kasten: i % 2 ? 0xd8334a : false }); }
		const dn = (p, v) => [p[0], g + v, p[2]]; ebene(sam, 'ziegel', [dn(cc(a - 0.2, 0.4, 0), NE - 0.1), dn(cc(nm, 0.4, 0), NF), dn(cc(nm, -T - 0.4, 0), NF), dn(cc(a - 0.2, -T - 0.4, 0), NE - 0.1)]); ebene(sam, 'ziegel', [dn(cc(nm, 0.4, 0), NF), dn(cc(b + 0.2, 0.4, 0), NE - 0.1), dn(cc(b + 0.2, -T - 0.4, 0), NE - 0.1), dn(cc(nm, -T - 0.4, 0), NF)]);
		const Fe = new Frame(sam, ...(() => { const p = Fr.P(rev ? a : b, 0, -T / 2); return [p[0], g, p[2]]; })(), Fr.ex * (rev ? -1 : 1), Fr.ez * (rev ? -1 : 1), o.klein); Fe.quad('putz', -T / 2, T / 2, -1.2, NE, 0, 0xe2c898); Fe.poly('putz', [[-T / 2, NE], [T / 2, NE], [0, NF - 0.9]], 0, 0xe2c898); }
}
// Fernsicht: nur Wände in einer Farbe und das Dach
const FERN = { krummel: ['balken', 0xb26a42, 'ziegel'], schief: ['gefach', 0xf2eee2, 'ziegel'], wien: ['gefach', 0xe0d0b0, 'ziegel'], gadenstedt: ['gefach', 0xedcf76, 'ziegel'], krell: ['gefach', 0xe8d8d0, 'ziegel'], gothisch: ['gefach', 0xd8c8a0, 'schiefer'] };
function fernHaus(fern, h) { const [m, f, d] = FERN[h.key] || ['gefach', h.spec?.gefach ?? 0xe0d4b8, h.spec?.dach === 'schiefer' ? 'schiefer' : 'ziegel']; for (const w of h.w) lodWand(fern, pts(w), h.f, { basis: h.g, zonen: [{ h: 99, mat: m, farbe: f }], klein: true }); daecher(fern, h, d); }
export function baueHaeuser(W, nah, fern, DAT, hy, o) {
	WAENDE.length = 0; W.altstadtWaende = WAENDE;
	for (const h of Object.values(DAT.haeuser)) {
		try {
			if (h.key === 'klein') { kleinstes(nah, h, o); kleinstes(fern, h, { ...o, klein: true }); }
			else { REGELN[h.key](nah, h, { ...o, fern: false }); fernHaus(fern, h); }
		} catch (e) { console.error('Altstadt-Haus', h.key, e); }
		for (const f of h.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: h.oben, top: h.oben });
	}
}
