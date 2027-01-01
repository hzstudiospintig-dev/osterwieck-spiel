// Wernigerode Altstadt (31.12.2026): Teile der Einzelbauten (Paket D2) – Dach (Deckung, Brettkanten, Rinnen, Fallrohre, Schornsteine), Gauben, Türen, Schaufenster.
import * as THREE from 'three';
import { Frame, hash, ebene } from './wernigerode_altstadt_bau.js';
import { fen } from './wernigerode_altstadt_wand.js';
import { ausleger, wandSchild, markise } from './wernigerode_altstadt_dinge.js';

export const pts = d => { const P = []; for (let i = 0; i < d.length; i += 3) P.push([d[i], d[i + 1], d[i + 2]]); return P; };
export const nrm = P => { let nx = 0, ny = 0, nz = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); } const l = Math.hypot(nx, ny, nz) || 1; return ny < 0 ? [-nx / l, -ny / l, -nz / l] : [nx / l, ny / l, nz / l]; };
const inP = (x, z, P) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[2] > z) !== (b[2] > z) && x < (b[0] - a[0]) * (z - a[2]) / (b[2] - a[2]) + a[0]) d = !d; } return d; };
// Dachhöhe und Neigung (tan) an (x, z); nur Flächen, die den Punkt überdecken
export function dachAn(faces, x, z) { let best = null; for (const f of faces) { if (!inP(x, z, f.P)) continue; const y = f.y0 - (f.n[0] * (x - f.P[0][0]) + f.n[2] * (z - f.P[0][2])) / f.n[1]; if (!best || y > best.y) best = { y, tan: Math.hypot(f.n[0], f.n[2]) / f.n[1], n: f.n }; } return best; }

// ---------- Dach ----------
export function dachBau(sam, faces, o) {
	const mat = o.mat || 'ziegel', farbe = o.farbe ?? 0xffffff;
	for (const f of faces) ebene(sam, mat, f.P, farbe);
	if (sam.klein && o.fern) return;
	const steil = faces.filter(f => f.n[1] < 0.95 && f.n[1] > 0.3);
	if (!sam.klein) {
		// Brettkanten an Traufe, Ortgang, Grat und First
		for (const f of faces) for (let i = 0; i < f.P.length; i++) { const A = f.P[i], B = f.P[(i + 1) % f.P.length], dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], Lh = Math.hypot(dx, dz), L = Math.hypot(Lh, dy); if (L < 0.8) continue; sam.vier('farbe2', [A[0], A[1] + 0.06, A[2]], [B[0], B[1] + 0.06, B[2]], [B[0], B[1] - 0.1, B[2]], [A[0], A[1] - 0.1, A[2]], [0, 0], [L, 0], [L, 0.16], [0, 0.16], o.kante ?? 0x4a3a30); }
		// Rinnen an den Traufen (tiefste Kante jeder Fläche, waagerecht), Fallrohre
		let rohre = 0;
		const nahWand = (x, z) => !o.waende || o.waende.some(w => { const ex = w.n[1], ez = -w.n[0], t = (x - w.a[0]) * ex + (z - w.a[1]) * ez, d = Math.abs((x - w.a[0]) * w.n[0] + (z - w.a[1]) * w.n[1]); return t > -0.5 && t < w.L + 0.5 && d < 1.6; });   // Rinne/Rohr nur über gebauten Wänden
		for (const f of steil.slice().sort((a, b) => b.P.length - a.P.length)) { const s = f.P.slice().sort((a, b) => a[1] - b[1]), A = s[0], B = s[1], L = Math.hypot(B[0] - A[0], B[2] - A[2]); if (L < 2.5 || Math.abs(A[1] - B[1]) > 0.4 || !nahWand((A[0] + B[0]) / 2, (A[2] + B[2]) / 2)) continue;
			const hn = Math.hypot(f.n[0], f.n[2]) || 1, dx = f.n[0] / hn, dz = f.n[2] / hn, ry = Math.atan2(-(B[2] - A[2]), B[0] - A[0]);
			sam.box('farbe', (A[0] + B[0]) / 2 + dx * 0.13, (A[1] + B[1]) / 2 - 0.07, (A[2] + B[2]) / 2 + dz * 0.13, L, 0.1, 0.13, ry, o.rinne ?? 0x8d9296);
			if (rohre < (o.rohre ?? 3)) { const E = hash(A[0], A[2]) < 0.5 ? A : B; sam.cyl('farbe', E[0] + dx * 0.2, o.g, E[2] + dz * 0.2, 0.05, 0.05, E[1] - o.g - 0.1, 8, o.rinne ?? 0x80858a); sam.box('farbe', E[0] + dx * 0.2, E[1] - 0.15, E[2] + dz * 0.2, 0.14, 0.12, 0.14, 0, o.rinne ?? 0x80858a); rohre++; } }
	}
	// Schornsteine (o.kamine: [t] Stellen am First der größten Fläche, oder [x, z] absolut)
	const big = faces.filter(f => f.n[1] < 0.97).sort((a, b) => b.P.length * b.area - a.P.length * a.area)[0] || faces[0];
	if (big && o.kamine !== false) for (const t of o.kamine || [0.35]) { const top = big.P.slice().sort((a, b) => b[1] - a[1]), A = top[0], B = top[1]; if (Math.hypot(B[0] - A[0], B[2] - A[2]) < 1.2) continue; const x = A[0] + (B[0] - A[0]) * t, z = A[2] + (B[2] - A[2]) * t, y = A[1] + (B[1] - A[1]) * t, ry = Math.atan2(-(B[2] - A[2]), B[0] - A[0]);
		sam.box(o.kaminMat || 'ziegel', x, y + 0.45, z, 0.75, 2.0, 0.75, ry, o.kaminFarbe ?? 0xc87a5a); sam.box('stein', x, y + 1.5, z, 0.95, 0.14, 0.95, ry, 0xb8b2a4); sam.box('farbe', x, y + 1.62, z, 0.55, 0.1, 0.55, ry, 0x2a2a2c); }
}

// ---------- Gauben ----------
// o: { art: 'sattel'|'spitz'|'schlepp'|'bogen', b, h (Fensterhöhe), wand, holz, dach, dachFarbe, rahmen, lit, fenster:{…} }
export function gaubeBau(sam, faces, x, z, nx, nz, o) {
	const hn = Math.hypot(nx, nz), dx = nx / hn, dz = nz / hn, r = dachAn(faces, x, z); if (!r) return false;
	const b = o.b ?? 1.1, hF = o.hF ?? (o.h ?? 1.2) + 0.7, ds = o.ds ?? b * 0.42; let tief = Math.min(9, Math.max(1.4, (hF + ds + 0.3) / Math.max(0.3, r.tan))); if ((o.art || 'sattel') === 'spitz') tief = Math.min(tief, b * 1.1 + 0.3);
	{ const r2 = dachAn(faces, x - dx * tief * 0.85, z - dz * tief * 0.85); if (!r2 || r2.y < r.y - 0.3) return false; }   // dahinter muss das Dach höher liegen, sonst schwebt die Gaube
	const D = new Frame(sam, x, r.y - 0.35, z, dx, dz, sam.klein), wand = o.wand ?? 0xe8dcc4, holz = o.holz ?? 0x3a2c24, art = o.art || 'sattel', hh = hF + 0.35;
	const F = D, P = (u, v, w) => F.P(u, v, w);
	// Front
	F.quad('gefach', -b / 2, b / 2, 0, hh, 0, wand);
	if (art === 'sattel') F.poly('gefach', [[-b / 2, hh], [b / 2, hh], [0, hh + ds]], 0, wand);
	if (!sam.klein) { F.box('balken', -b / 2 - 0.0, -b / 2 + 0.1, 0.35, hh, 0, 0.13, holz); F.box('balken', b / 2 - 0.1, b / 2, 0.35, hh, 0, 0.13, holz); F.box('balken', -b / 2, b / 2, hh - 0.12, hh, 0, 0.13, holz); if (art === 'sattel') { F.strebe('balken', -b / 2, hh, 0, hh + ds, 0.09, 0.12, 0, holz); F.strebe('balken', b / 2, hh, 0, hh + ds, 0.09, 0.12, 0, holz); } }
	const wg = { frei: () => true, w: { a: [x, z] }, klein: sam.klein, F, fenN: 0 };
	if (o.zeichne) o.zeichne(D, wg, hh, b); else fen(wg, 0, 0.55, b * 0.62, hh - 0.55 - 0.3, { rahmen: o.rahmen ?? 0xf1eee6, lit: o.lit ?? 0, spr: [2, 2], bank: false, ...(o.fenster || {}) });
	// Wangen (beidseitig sichtbar), Dach
	const s = sam, tn = r.tan;
	const tc = Math.min(tief, hh / Math.max(0.25, tn));   // Wange endet dort, wo das Hauptdach ihre Oberkante erreicht
	for (const sd of [-1, 1]) { const u = sd * b / 2, wk = 'farbe2'; s.vier(wk, P(u, 0, 0), P(u, tc * tn, -tc), P(u, hh, -tc), P(u, hh, 0), [0, 0], [1, 0], [1, 1], [0, 1], wand); }
	const dm = o.dach || 'schiefer', dc = o.dachFarbe ?? 0xffffff, ov = 0.22, ovf = 0.2;
	if (art === 'sattel') { for (const sd of [-1, 1]) { const A = P(sd * (b / 2 + ov), hh - 0.05, ovf), B = P(0, hh + ds + 0.02, ovf * 0.4), C = P(0, hh + ds + 0.02, -tief), Dd = P(sd * (b / 2 + ov), hh - 0.05, -tief); if (sd > 0) s.vier(dm, A, B, C, Dd, [0, 0], [1, 0], [1, 2], [0, 2], dc); else s.vier(dm, Dd, C, B, A, [0, 2], [1, 2], [1, 0], [0, 0], dc); } }
	else if (art === 'spitz') { const hp = o.hp ?? b * 1.0; const g = new THREE.ConeGeometry(1, hp, 4, 1, false); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 1.2); const c = P(0, hh + hp / 2 - 0.02, -tief * 0.5 + 0.05); s.geo(dm, g, s.mx(c[0], c[1], c[2], Math.atan2(F.nx, F.nz) + Math.PI / 4 + Math.PI / 2 * 0, 0, 0, (b + 0.5) * 0.7071, 1, (tief + 0.3) * 0.7071), dc); if (!sam.klein) { const t = P(0, hh + hp - 0.05, -tief * 0.5 + 0.05); s.cyl('eisen', t[0], t[1], t[2], 0.03, 0.015, 0.55, 5, 0xffffff); s.kugel('gold', t[0], t[1] + 0.6, t[2], 0.06, 6, 0xffffff); } }
	else if (art === 'schlepp') { const A = P(-b / 2 - ov, hh + 0.02, ovf), B = P(b / 2 + ov, hh + 0.02, ovf), C = P(b / 2 + ov, hh + 0.02 + tief * tn * 0.55, -tief), Dd = P(-b / 2 - ov, hh + 0.02 + tief * tn * 0.55, -tief); s.vier(dm, A, B, C, Dd, [0, 0], [1, 0], [1, 2], [0, 2], dc); }
	return true;
}
// Gaubenreihe auf der Dachfläche vor einer Wand: u-Liste in Wandmaß, Abstand d in das Dach hinein
export function gaubenAnWand(sam, faces, wd, us, o) { let n = 0; for (const u of us) { const uu = u < 0 ? wd.w.L + u : u, F = wd.F, p = F.P(uu, 0, -(o.d ?? 0.9)), q = null; if (gaubeBau(sam, faces, p[0], p[2], F.nx, F.nz, { ...o, lit: hash(uu, wd.w.a[0], 2) < 0.5 ? 0.7 : 0 })) n++; void q; } return n; }

// ---------- Hilfen für Erdgeschosse ----------
export function tuer(W, u, b, h, o = {}) {
	const F = W.F, c = o.farbe ?? 0x5a3a26, st = o.stein ?? 0xcfc3a3, hw = b / 2;
	if (!W.frei(u - hw - 0.2, u + hw + 0.2, 0, h + 0.2)) return false;
	W.tueN++;
	let kh0 = 0; const bogen = o.form === 'bogen', spitzF = o.form === 'spitz', kh = bogen ? h - hw : (spitzF ? h * 0.62 : h);
	if (!W.klein) { F.box('stein', u - hw - 0.14, u - hw, 0, kh, 0, 0.16, st); F.box('stein', u + hw, u + hw + 0.14, 0, kh, 0, 0.16, st); if (!bogen && !spitzF) F.box('stein', u - hw - 0.14, u + hw + 0.14, h, h + 0.14, 0, 0.18, st); F.box('stein', u - hw - 0.22, u + hw + 0.22, -0.05, 0.1, 0, 0.42, 0xbdb299); }
	const spitz = o.form === 'spitz', pg = spitz ? [[u - hw, 0.1], [u + hw, 0.1], [u + hw, kh0 = h * 0.62], [u + hw * 0.88, h * 0.78], [u + hw * 0.55, h * 0.92], [u, h], [u - hw * 0.55, h * 0.92], [u - hw * 0.88, h * 0.78], [u - hw, h * 0.62]] : bogen ? [[u - hw, 0.1], [u + hw, 0.1], [u + hw, kh], ...Array.from({ length: 7 }, (_, i) => [u + Math.cos(Math.PI * (i + 1) / 8) * hw, kh + Math.sin(Math.PI * (i + 1) / 8) * hw]), [u - hw, kh]] : [[u - hw, 0.1], [u + hw, 0.1], [u + hw, h], [u - hw, h]];
	F.poly('balken', pg, 0.1, c);
	if (!W.klein) { if (o.glas !== false) F.quad('glas', u - hw * 0.7, u + hw * 0.7, h * 0.52, h * 0.88, 0.115, 0xffffff, [[0.3, 0], [0.3, 0], [0.3, 0], [0.3, 0]]); F.box('balken', u - 0.02, u + 0.02, 0.15, h - 0.2, 0.1, 0.13, o.leiste ?? c); F.box('eisen', u + hw - 0.2, u + hw - 0.14, 1.0, 1.1, 0.12, 0.2); for (const vy of [0.5, 1.3]) F.box('balken', u - hw + 0.1, u + hw - 0.1, vy, vy + 0.025, 0.1, 0.14, 0x2a1a10); }
	return true;
}
// Schaufenster: Glasfeld mit Rahmen, Sockel (Brüstung) und Sturz; Auslage dahinter (bunte Kästen) bei auslage
export function schaufenster(W, u0, u1, v0, v1, o = {}) {
	if (u1 - u0 < 0.5 || !W.frei(u0, u1, v0, v1)) return false; const F = W.F, ho = o.holz ?? 0x3a2418, f = o.f ?? 0.09;
	W.fenN++;
	F.s.vier('farbe', F.P(u0, v0, 0.1), F.P(u1, v0, 0.1), F.P(u1, v1, 0.1), F.P(u0, v1, 0.1), [0, 0], [1, 0], [1, 1], [0, 1], 0x23272b);
	F.glasLit = o.lit ?? 1.0; F.poly('glas', [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], 0.12, 0xffffff); F.glasLit = undefined;
	if (!W.klein) {
		F.box('balken', u0 - f, u1 + f, v0 - f, v0 + 0.02, 0, 0.18, ho); F.box('balken', u0 - f, u1 + f, v1 - 0.02, v1 + f, 0, 0.18, ho); F.box('balken', u0 - f, u0 + 0.02, v0, v1, 0, 0.18, ho); F.box('balken', u1 - 0.02, u1 + f, v0, v1, 0, 0.18, ho);
		const n = Math.max(1, Math.round((u1 - u0) / (o.feld ?? 1.4))); for (let i = 1; i < n; i++) { const x = u0 + (u1 - u0) * i / n; F.box('balken', x - 0.03, x + 0.03, v0, v1, 0.02, 0.14, ho); }
		if (o.oberlicht) F.box('balken', u0, u1, v1 - o.oberlicht - 0.02, v1 - o.oberlicht + 0.02, 0.02, 0.14, ho);
		if (o.auslage !== false) for (let i = 0; i < Math.floor((u1 - u0) / 0.45); i++) { const x = u0 + 0.25 + i * 0.45 + hash(i, u0) * 0.1, hq = 0.25 + hash(i, u1) * 0.45; F.box('farbe', x - 0.14, x + 0.14, v0 + 0.02, v0 + 0.02 + hq, 0.16, 0.34, [0xc92a2a, 0x2f5f9a, 0xe9c46a, 0x3f7a45, 0xe8e0d0, 0x7a3a8a, 0xb98a68][Math.floor(hash(i, u0, 7) * 7)]); }
	}
	return true;
}



// Halbrundes Fächerfenster (Giebelfeld): Glas als Halbscheibe, Sprossen strahlenförmig, Rahmenbogen
export function faecherFenster(wg, u, v, b, o = {}) {
	const F = wg.F, r = b / 2, n = 10, rah = o.rahmen ?? 0xf4f1ea, lit = o.lit ?? 0, q = [[u - r, v]]; for (let i = 0; i <= n; i++) { const a = Math.PI * (1 - i / n); q.push([u + Math.cos(a) * r, v + Math.sin(a) * r]); }
	F.glasLit = lit; F.poly('glas', q, 0.05, 0xffffff); F.glasLit = undefined;
	if (!wg.klein) { for (let i = 0; i < n; i++) { const a0 = Math.PI * (1 - i / n), a1 = Math.PI * (1 - (i + 1) / n); F.s.vier('farbe', F.P(u + Math.cos(a0) * r, v + Math.sin(a0) * r, 0.07), F.P(u + Math.cos(a1) * r, v + Math.sin(a1) * r, 0.07), F.P(u + Math.cos(a1) * (r + 0.07), v + Math.sin(a1) * (r + 0.07), 0.07), F.P(u + Math.cos(a0) * (r + 0.07), v + Math.sin(a0) * (r + 0.07), 0.07), [0, 0], [1, 0], [1, 1], [0, 1], rah); }
		F.box('farbe', u - r - 0.07, u + r + 0.07, v - 0.06, v + 0.01, 0, 0.1, rah); for (let k = 1; k < 5; k++) { const a = Math.PI * k / 5; F.strebe('farbe', u, v, u + Math.cos(a) * r, v + Math.sin(a) * r, 0.025, 0.05, 0.03, rah); } }
}
