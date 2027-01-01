// Wernigerode Altstadt (31.12.2026): Wand-Baukasten für die Einzelbauten (Paket D2). Eine Wand = Vieleck aus Unter- und Oberkante (daten/wernigerode_altstadt.json → einzel[].w),
// gerechnet aus dem Grundriss und den Dachflächen (werkzeug/wernigerode_altstadt_erzeuge.py): Normale nach außen, Giebel/Traufe aus dem Dach, Wand zum Nachbarn entfällt.
// Wandmaß wie in wernigerode_altstadt_bau.js: u nach rechts (von außen gesehen), v hoch (über Bodenhöhe des Hauses), w nach außen.
// Geschoss-Beschreibung (stil.stock[i]): { h, mat: 'fach'|'putz'|'klinker'|'brett'|'stein', gefach, holz, muster, bruest, sturz, krag, fen: {…}, band: {h, farbe, mat} }
import * as THREE from 'three';
import { Frame, hash, vor, ebene } from './wernigerode_altstadt_bau.js';
import { imVieleck2, newell } from './brocken_geo.js';

const lerp = (P, u) => { if (u <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (u <= P[i][0]) { const a = P[i - 1], b = P[i], t = (u - a[0]) / ((b[0] - a[0]) || 1e-6); return a[1] + (b[1] - a[1]) * t; } return P[P.length - 1][1]; };
const clipY = (p, h, unten) => { const aus = [], ok = q => unten ? q[1] <= h : q[1] >= h; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], oa = ok(a), ob = ok(b); if (oa) aus.push(a); if (oa !== ob) { const t = (h - a[1]) / (b[1] - a[1]); aus.push([a[0] + (b[0] - a[0]) * t, h]); } } return aus; };
const ddp = p => p.filter((q, i) => { const r = p[(i + 1) % p.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-3; });
const WARM_N = 8;
// Balkenholz-Textur ist grau (≈ 0,7): Farbe aufhellen, damit der gewünschte Ton ankommt
const heller = c => { const r = Math.min(255, ((c >> 16) & 255) * 1.7), g = Math.min(255, ((c >> 8) & 255) * 1.7), b = Math.min(255, (c & 255) * 1.7); return (r << 16) | (g << 8) | b; };

export { heller };
export class Wand {
	constructor(sam, w, g, klein) {
		this.s = sam; this.w = w; this.g = g; this.L = w.L; this.klein = klein; this.F = new Frame(sam, w.a[0], g, w.a[1], w.n[0], w.n[1], klein);
		this.t = w.t; this.b = w.b; this.poly = [...w.b, ...w.t.slice().reverse()].filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 1e-3);
		this.tmin = Math.min(...w.t.map(p => p[1])); this.tmax = Math.max(...w.t.map(p => p[1])); this.bmax = Math.max(...w.b.map(p => p[1]));
		this.fenN = 0; this.tueN = 0;
	}
	top(u) { return lerp(this.t, u); }
	bot(u) { return lerp(this.b, u); }
	// Rechteck liegt ganz in der Wand?
	frei(u0, u1, v0, v1) { for (let u = u0; ; u += 0.25) { const uu = Math.min(u, u1); if (this.bot(uu) > v0 + 0.02 || this.top(uu) < v1 - 0.02) return false; if (uu >= u1) break; } return true; }
	// sichtbare Spanne in der Höhe v
	span(v) { const xs = []; const P = this.poly; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[1] > v) !== (b[1] > v)) xs.push(a[0] + (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1])); } return xs.length < 2 ? null : [Math.min(...xs), Math.max(...xs)]; }
	// Fläche zwischen v0 und v1 füllen (Gehrung: kr verschiebt die Ebene nach außen und reicht um kr über die Enden)
	fuell(mat, farbe, v0, v1, kr = 0, ext = 0, ua = null, ub = null) {
		let q = clipY(this.poly, v1, true); q = ddp(clipY(q, v0, false)); if (q.length < 3) return;
		if (ua != null || ub != null) { const sw2 = p => p.map(c => [c[1], c[0]]); if (ua != null) q = sw2(clipY(sw2(q), ua, false)); if (ub != null) q = sw2(clipY(sw2(q), ub, true)); q = ddp(q); if (q.length < 3) return; }
		const F = kr ? vor(this.F, kr) : this.F; if (kr || ext) q = q.map(p => [p[0] < 0.01 ? p[0] - ext : p[0] > this.L - 0.01 ? p[0] + ext : p[0], p[1]]);
		F.poly(mat, q, 0, farbe);
	}
	// Balken in Wandmaß: Vorderseite + zwei Schmalseiten (hinten/Rest ist nie zu sehen); im klein-Modus nur eine flache Leiste. art 'p' = Pfosten (links/rechts), 'r' = Riegel (oben/unten)
	bal(u0, u1, v0, v1, tief, farbe, w0 = 0, F = this.F) {
		if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return; const c = heller(farbe), w = w0 + tief;
		if (this.klein) { F.quad('balken', u0, u1, v0, v1, w0 + 0.02, c, [[v0, u0], [v0, u1], [v1, u1], [v1, u0]]); return; }
		const s = F.s, P = (u, v, ww) => F.P(u, v, ww);
		s.vier('balken', P(u0, v0, w), P(u1, v0, w), P(u1, v1, w), P(u0, v1, w), [u0, v0], [u1, v0], [u1, v1], [u0, v1], c);
		if (v1 - v0 >= u1 - u0) { s.vier('balken', P(u0, v0, w0), P(u0, v0, w), P(u0, v1, w), P(u0, v1, w0), [0, v0], [tief, v0], [tief, v1], [0, v1], c); s.vier('balken', P(u1, v0, w), P(u1, v0, w0), P(u1, v1, w0), P(u1, v1, w), [0, v0], [tief, v0], [tief, v1], [0, v1], c); }
		else { s.vier('balken', P(u0, v1, w), P(u1, v1, w), P(u1, v1, w0), P(u0, v1, w0), [u0, 0], [u1, 0], [u1, tief], [u0, tief], c); s.vier('balken', P(u0, v0, w0), P(u1, v0, w0), P(u1, v0, w), P(u0, v0, w), [u0, 0], [u1, 0], [u1, tief], [u0, tief], c); }
	}
	// schräger Balken von (u0,v0) nach (u1,v1)
	str(u0, v0, u1, v1, b, tief, farbe, F = this.F) {
		if (this.klein) { const L = Math.hypot(u1 - u0, v1 - v0), du = -(v1 - v0) / L * b / 2, dv = (u1 - u0) / L * b / 2; F.s.vier('balken', F.P(u0 - du, v0 - dv, 0.02), F.P(u1 - du, v1 - dv, 0.02), F.P(u1 + du, v1 + dv, 0.02), F.P(u0 + du, v0 + dv, 0.02), [0, 0], [1, 0], [1, 1], [0, 1], heller(farbe)); return; }
		{ const L = Math.hypot(u1 - u0, v1 - v0), du = -(v1 - v0) / L * b / 2, dv = (u1 - u0) / L * b / 2, w = tief * 0.9; F.s.vier('balken', F.P(u0 - du, v0 - dv, w), F.P(u1 - du, v1 - dv, w), F.P(u1 + du, v1 + dv, w), F.P(u0 + du, v0 + dv, w), [0, 0], [L, 0], [L, b], [0, b], heller(farbe)); }
	}
}

// ---------- Muster im Gefach (a…b, y0…y1 = freie Innenfläche zwischen Ständern und Riegeln) ----------
export function muster(W, F, m, a, b, y0, y1, hz, o = {}) {
	const cw = b - a, ch = y1 - y0; if (cw < 0.25 || ch < 0.25 || m === 'leer' || !m) return;
	if (W.klein && m !== 'x' && m !== 'k') return;   // niedrigste Stufe: nur Kreuz und K-Streben, keine Zierformen
	const sb = o.sb ?? 0.085, sd = o.tw ?? 0.09, ok = (u, v) => true; void ok;
	const S = (u0, v0, u1, v1) => W.str(u0, v0, u1, v1, sb, sd, hz, F);
	if (m === 'x') { S(a, y0, b, y1); S(a, y1, b, y0); }
	else if (m === 'strebe') { if (o.i % 2) S(a, y0, b, y1); else S(b, y0, a, y1); }
	else if (m === 'fuss') { const k = Math.min(cw * 0.45, ch * 0.5); S(a, y0, a + k, y0 + k * Math.min(1.2, ch / cw + 0.3)); S(b, y0, b - k, y0 + k * Math.min(1.2, ch / cw + 0.3)); }
	else if (m === 'mann') { const k = Math.min(cw * 0.5, ch * 0.55); S(a, y0, a + k, y0 + k * 1.1); S(b, y0, b - k, y0 + k * 1.1); S(a, y1, a + k, y1 - k * 0.9); S(b, y1, b - k, y1 - k * 0.9); }
	else if (m === 'k') { const s = (o.i || 0) % 2 ? 1 : -1; S(s > 0 ? a : b, y0, s > 0 ? b : a, y0 + ch * 0.62); S(s > 0 ? a : b, y1, s > 0 ? b : a, y1 - ch * 0.4); }
	else if (m === 'raute') { const mu = (a + b) / 2, mv = (y0 + y1) / 2; S(a, mv, mu, y1); S(mu, y1, b, mv); S(b, mv, mu, y0); S(mu, y0, a, mv); }
	else if (m === 'gitter') { const n = Math.max(2, Math.round(cw / 0.42)); for (let i = -n; i <= n; i++) { const x0 = a + (i / n) * cw; const aa = Math.max(a, x0), bb = Math.min(b, x0 + ch); if (bb - aa > 0.05) { S(aa, y0 + (aa - x0), bb, y0 + (bb - x0)); } const x1 = a + (i / n) * cw; const cc = Math.max(a, x1), dd = Math.min(b, x1 + ch); if (dd - cc > 0.05) S(cc, y1 - (cc - x1), dd, y1 - (dd - x1)); } }
	else if (m === 'faecher') { const mu = (a + b) / 2, n = 5; for (let i = 0; i < n; i++) { const u = a + cw * i / (n - 1); S(mu, y0, u, y1); } if (!W.klein) F.scheibe('balken', mu, y0 + ch * 0.12, 0.0, 0.09, 0.1, hz, 8); }
	else if (m === 'rosette') { if (!W.klein) F.scheibe('balken', (a + b) / 2, (y0 + y1) / 2, 0.0, Math.min(cw, ch) * 0.34, 0.09, hz, 14); }
}

// ---------- Fenster ----------
// o: { rahmen, spr: [spalten, zeilen], kaempfer (Anteil der Höhe), form: 'rect'|'bogen'|'spitz', laden (Farbe), kasten (Blütenfarbe), bank (Farbe | false), sturz (Farbe), lit (0…1), gardine, tief }
export function fen(W, u, v, b, h, o = {}) {
	const F = W.F, rah = o.rahmen ?? 0xf1eee6, lit = o.lit ?? 0, t = o.tief ?? 0.09, f = o.f ?? 0.06, form = o.form || 'rect';
	if (!W.frei(u - b / 2 - 0.1, u + b / 2 + 0.1, v - 0.12, v + h + (form === 'rect' ? 0.1 : b / 2 + 0.1))) return false;
	W.fenN++;
	const kh = form === 'rect' ? h : h - b / 2;   // Höhe bis Bogenansatz
	if (W.klein) { F.quad('farbe', u - b / 2 - 0.05, u + b / 2 + 0.05, v - 0.05, v + h + 0.05, 0.03, rah); F.glas(u - b / 2, u + b / 2, v, v + h, 0.045, lit); if (o.kasten) F.box('laub', u - b / 2, u + b / 2, v - 0.1, v + 0.12, 0.05, 0.3, o.kasten); return true; }
	// Laibung (dunkel) hinter dem Glas, Glas, Rahmen, Kämpfer, Sprossen
	const gl = (q, w, c) => { F.glasLit = lit; F.poly('glas', q, w, c); F.glasLit = undefined; };
	const kontur = form === 'rect' ? [[u - b / 2, v], [u + b / 2, v], [u + b / 2, v + h], [u - b / 2, v + h]] : bogenKontur(u, v, b, h, form);
	F.poly('farbe', kontur.map(p => [u + (p[0] - u) * 1.0, p[1]]), 0.012, 0x23272b);
	gl(kontur, t * 0.5, 0xffffff);
	if (o.gardine !== false && hash(Math.round(W.w.a[0] * 3 + u * 7), Math.round(v * 5), 4) < (o.gardine ?? 0.55)) { const gc = [0xf2eee4, 0xe8dcc8, 0xc9d6c4, 0xe6c9c0][Math.floor(hash(u * 9, v * 3, 8) * 4)]; F.quad('farbe', u - b / 2, u + b / 2, v + kh * (0.3 + 0.3 * hash(u, v, 1)), v + kh, t * 0.55, gc); }
	// Rahmen: flache Leisten in Wandtiefe t (Quads), Laibung seitlich/oben als Flächen, Kämpfer und Sprossen als dünne Leisten
	const Q = (a, b2, c, d, w) => F.quad('farbe', a, b2, c, d, w, rah);
	Q(u - b / 2 - f, u + b / 2 + f, v - f, v + 0.02, t); Q(u - b / 2 - f, u - b / 2 + 0.01, v, v + kh, t); Q(u + b / 2 - 0.01, u + b / 2 + f, v, v + kh, t);
	{ const d = 0x2c3034, P = (uu, vv, ww) => F.P(uu, vv, ww); F.s.vier('farbe', P(u - b / 2, v, 0), P(u - b / 2, v, t), P(u - b / 2, v + kh, t), P(u - b / 2, v + kh, 0), [0, 0], [1, 0], [1, 1], [0, 1], d); F.s.vier('farbe', P(u + b / 2, v, t), P(u + b / 2, v, 0), P(u + b / 2, v + kh, 0), P(u + b / 2, v + kh, t), [0, 0], [1, 0], [1, 1], [0, 1], d); }
	if (form === 'rect') Q(u - b / 2 - f, u + b / 2 + f, v + h - 0.02, v + h + f, t);
	else { const k = kontur.slice(2); for (let i = 0; i + 1 < k.length; i++) { const p = k[i], q = k[i + 1]; F.s.vier('farbe', F.P(p[0], p[1], t), F.P(q[0], q[1], t), F.P(q[0] + (u - q[0]) * (f / (b / 2)), q[1] + (v + kh - q[1]) * (f / (b / 2)), t), F.P(p[0] + (u - p[0]) * (f / (b / 2)), p[1] + (v + kh - p[1]) * (f / (b / 2)), t), [0, 0], [1, 0], [1, 1], [0, 1], rah); } }
	const sp = o.spr || [2, 2], zw = t * 0.9;
	const ky = o.kaempfer ?? (sp[1] > 1 ? 0.68 : 0); if (ky > 0) Q(u - b / 2, u + b / 2, v + kh * ky - 0.02, v + kh * ky + 0.02, zw);
	for (let k = 1; k < sp[0]; k++) { const x = u - b / 2 + b * k / sp[0], hw = k === Math.round(sp[0] / 2) && sp[0] % 2 === 0 ? 0.022 : 0.013; Q(x - hw, x + hw, v, v + (ky > 0 ? kh * ky : kh), zw); if (ky > 0 && sp[0] > 2) Q(x - 0.01, x + 0.01, v + kh * ky, v + h, zw * 0.9); }
	if (sp[1] > 2) for (let k = 1; k < sp[1] - 1; k++) { const y = v + kh * ky * k / (sp[1] - 1); Q(u - b / 2, u + b / 2, y - 0.01, y + 0.01, zw * 0.9); }
	if (o.bank !== false) { const bc = o.bank || 0xd9d2c0, bw = t + 0.12; F.quad('stein', u - b / 2 - 0.1, u + b / 2 + 0.1, v - f - 0.06, v - f, bw, bc); F.s.vier('stein', F.P(u - b / 2 - 0.1, v - f, 0), F.P(u + b / 2 + 0.1, v - f, 0), F.P(u + b / 2 + 0.1, v - f, bw), F.P(u - b / 2 - 0.1, v - f, bw), [0, 0], [1, 0], [1, 1], [0, 1], bc); }
	if (o.sturz) { F.quad('stein', u - b / 2 - 0.12, u + b / 2 + 0.12, v + h + f, v + h + f + 0.14, 0.14, o.sturz); F.s.vier('stein', F.P(u - b / 2 - 0.12, v + h + f + 0.14, 0.14), F.P(u + b / 2 + 0.12, v + h + f + 0.14, 0.14), F.P(u + b / 2 + 0.12, v + h + f + 0.14, 0), F.P(u - b / 2 - 0.12, v + h + f + 0.14, 0), [0, 0], [1, 0], [1, 1], [0, 1], o.sturz); }
	if (o.laden) for (const s of [-1, 1]) { const x0 = s < 0 ? u - b / 2 - f - b * 0.5 : u + b / 2 + f, x1 = x0 + b * 0.5; F.box('farbe', x0, x1, v - 0.02, v + kh + 0.04, 0, 0.045, o.laden); for (let k = 1; k < 7; k++) F.box('farbe', x0 + 0.03, x1 - 0.03, v + kh * k / 7 - 0.008, v + kh * k / 7 + 0.008, 0.04, 0.07, o.laden); }
	if (o.kasten) { F.box('farbe', u - b / 2 - 0.02, u + b / 2 + 0.02, v - 0.3, v - 0.08, 0.06, 0.26, 0x4a3326); const n = Math.max(3, Math.round(b / 0.12)); for (let k = 0; k < n; k++) F.klotz('laub', u - b / 2 + b * (k + 0.5) / n, v - 0.04 + hash(k, u * 10) * 0.1, 0.16, 0.14, 0.2, 0.14, o.kasten); }
	return true;
}
function bogenKontur(u, v, b, h, form) {
	const kh = h - (form === 'spitz' ? b * 0.75 : b / 2), q = [[u - b / 2, v], [u + b / 2, v]], n = 8;
	if (form === 'spitz') { for (let i = 0; i <= n; i++) { const t = i / n; const x = u + b / 2 * (1 - t) * 1 ; q.push([u + b / 2 - t * b / 2, v + kh + Math.sin(t * Math.PI / 2) * 0]); } q.length = 2; q.push([u + b / 2, v + kh]); for (let i = 1; i < n; i++) { const t = i / n; q.push([u + b / 2 * Math.cos(t * Math.PI / 2 * 0.9) , v + kh + (h - kh) * Math.sin(t * Math.PI / 2 * 0.9) ]); } q.push([u, v + h]); for (let i = n - 1; i > 0; i--) { const t = i / n; q.push([u - b / 2 * Math.cos(t * Math.PI / 2 * 0.9), v + kh + (h - kh) * Math.sin(t * Math.PI / 2 * 0.9)]); } q.push([u - b / 2, v + kh]); return q; }
	for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; q.push([u + Math.cos(a) * b / 2, v + kh + Math.sin(a) * b / 2]); }
	return q.slice(0, 2).concat(q.slice(2));
}

// Fensterreihe eines Geschosses: aus st.fen → Liste { u, v, b, h, … }
export function fensterListe(W, st, v0, v1) {
	const f = st.fen; if (!f) return [];
	const L = W.L, aus = [], b0 = f.b ?? 0.9, h0 = f.h ?? 1.4, v = v0 + (f.sill ?? 0.9);
	if (f.pos) for (const p of f.pos) { const b = p.b ?? b0; const u = p.ur != null ? L - p.ur : p.u; aus.push({ ...f, ...p, u, b, h: p.h ?? h0, v: v0 + (p.sill ?? f.sill ?? 0.9) }); }
	else { const rand = f.rand ?? 0.9, n = f.n ?? Math.max(1, Math.floor((L - 2 * rand) / (f.abst ?? 2.0)) + 1); const span = L - 2 * rand - b0; for (let i = 0; i < n; i++) aus.push({ ...f, u: n === 1 ? L / 2 : rand + b0 / 2 + span * i / (n - 1), b: b0, h: h0, v }); }
	const ohneU = typeof f.ohneU === 'function' ? f.ohneU(L) : (f.ohneU || []);
	return aus.filter(w => !(f.ohne && f.ohne.includes(aus.indexOf(w))) && !ohneU.some(x => Math.abs(x - w.u) < (w.b / 2 + 0.7)));
}

// ---------- ein Geschoss (Fachwerk/Putz/Klinker/Brett) ----------
export function geschoss(W, st, v0, v1, o = {}) {
	const F0 = W.F, kr = st.krag || 0, F = kr ? vor(F0, kr) : F0, mat = { fach: 'gefach', putz: 'putz', klinker: 'klinker', brett: 'brett', stein: 'stein' }[st.mat || 'fach'], hz = st.holz ?? 0x2b2522, gf = st.gefach ?? 0xe8dcc4;
	const sw = st.sw ?? 0.13, tw = st.tw ?? 0.1, pw = st.st ?? 0.11;
	if (st.gefachU) for (const [ua, ub, c] of st.gefachU) W.fuell(mat, c, v0, v1, kr, kr ? (st.ext ?? kr) : 0, ua < 0 ? W.L + ua : ua, ub < 0 ? W.L + ub : ub); else W.fuell(mat, gf, v0, v1, kr, kr ? (st.ext ?? kr) : 0);
	const wins = fensterListe(W, st, v0, v1).filter(w => W.frei(w.u - w.b / 2 - 0.1, w.u + w.b / 2 + 0.1, w.v - 0.1, w.v + w.h + 0.1));
	const fach = ((st.mat || 'fach') === 'fach' || st.fachwerk) && st.balken !== false;
	if (fach) {
		// Schwelle und Rähm über die sichtbare Breite
		const sp0 = W.span(v0 + 0.02), sp1 = W.span(v1 - 0.02);
		if (sp0 && !st.ohneSchwelle) { W.bal(sp0[0] - kr * 0, sp0[1], v0, v0 + sw, tw + 0.03, hz, 0, F); }
		if (sp1 && !st.ohneRaehm) W.bal(sp1[0], sp1[1], v1 - sw, v1, tw + 0.03, hz, 0, F);
		const ya = v0 + (st.ohneSchwelle ? 0 : sw), yb = v1 - (st.ohneRaehm ? 0 : sw);
		// Ständer: Enden, zwischen den Fenstern, zusätzliche (st.posts in m)
		let posts = [0, W.L]; const ws = wins.slice().sort((a, b) => a.u - b.u);
		for (let i = 0; i + 1 < ws.length; i++) posts.push((ws[i].u + ws[i].b / 2 + ws[i + 1].u - ws[i + 1].b / 2) / 2);
		if (ws.length === 0) { const n = Math.max(1, Math.round(W.L / (st.abst ?? 1.4))); for (let i = 1; i < n; i++) posts.push(W.L * i / n); }
		if (st.posts) for (const p of st.posts) posts.push(p < 0 ? W.L + p : p);
		if (st.ohnePosts) posts = posts.filter(p => !st.ohnePosts.some(q => Math.abs(p - (q < 0 ? W.L + q : q)) < 0.4));
		posts = [...new Set(posts.map(p => +p.toFixed(2)))].sort((a, b) => a - b);
		{ const mf = st.feld ?? 1.7, nr = []; for (let i = 0; i + 1 < posts.length; i++) { const a = posts[i], b = posts[i + 1], n = Math.max(1, Math.ceil((b - a) / mf)); if (!ws.some(w => w.u > a && w.u < b) || st.feldImmer) for (let k = 1; k < n; k++) nr.push(a + (b - a) * k / n); } posts = posts.concat(nr).sort((a, b) => a - b); }
		const kante = u => Math.min(W.L - pw / 2, Math.max(pw / 2, u));
		for (const u of posts) { const uu = kante(u), lo = Math.max(ya, W.bot(uu)), hi = Math.min(yb, W.top(uu) - 0.03); if (hi - lo > 0.3) W.bal(uu - pw / 2, uu + pw / 2, lo, hi, tw, hz, 0, F); }
		for (let i = 0; i + 1 < posts.length; i++) {
			const a = kante(posts[i]) + pw / 2, b = kante(posts[i + 1]) - pw / 2; if (b - a < 0.25) continue;
			const wi = ws.find(w => w.u > a && w.u < b);
			const lo = Math.max(ya, W.bot(a), W.bot(b)), hi = Math.min(yb, W.top(a) - 0.03, W.top(b) - 0.03); if (hi - lo < 0.25) continue;
			if (wi) {
				const sill = wi.v - 0.06, head = wi.v + wi.h + (wi.form && wi.form !== 'rect' ? wi.b / 2 : 0) + 0.06;
				W.bal(a - pw / 2, b + pw / 2, sill - 0.035, sill + 0.035, tw * 0.9, hz, 0, F); W.bal(a - pw / 2, b + pw / 2, head - 0.035, head + 0.035, tw * 0.9, hz, 0, F);
				muster(W, F, st.bruest ?? st.muster, a, b, lo, sill - 0.05, hz, { i, tw, sb: st.sb });
				if (st.sturz && hi - head > 0.3) muster(W, F, st.sturz, a, b, head + 0.05, hi, hz, { i, tw, sb: st.sb });
			} else muster(W, F, st.muster, a, b, lo, hi, hz, { i, tw, sb: st.sb });
		}
	}
	for (const w of wins) { const lit = st.licht === 0 ? 0 : (hash(Math.round(W.w.a[0] * 3 + w.u * 7), Math.round(w.v * 5), 3) < (st.licht ?? 0.5) ? 0.25 + hash(w.u, w.v, 9) * 0.75 : 0); fen(W, w.u, w.v, w.b, w.h, { ...w, lit, rahmen: w.rahmen ?? st.rahmen, laden: w.laden, kasten: w.kasten ? (hash(w.u, w.v) < 0.5 ? 0xc92a2a : 0xe46a8a) : false }); }
	// Vorkragung: Balkenlage unter dem Geschoss + Knaggen
	if (kr > 0) { const sp = W.span(v0 + 0.05); if (sp) { W.bal(sp[0] - kr, sp[1] + kr, v0 - 0.17, v0 + 0.02, kr + 0.04, hz, 0, F0); if (!W.klein) { const n = Math.floor((sp[1] - sp[0]) / 1.3); for (let i = 0; i < n; i++) { const x = sp[0] + (i + 0.5) * (sp[1] - sp[0]) / n; F0.box('balken', x - 0.06, x + 0.06, v0 - 0.62, v0 - 0.17, 0.0, kr * 0.7, hz); F0.box('balken', x - 0.05, x + 0.05, v0 - 0.4, v0 - 0.17, kr * 0.4, kr, hz); } } } }
	return wins;
}

// ---------- Erker / Eckturm ----------
// dreiseitiger Erker an Wand W bei u (Mitte), von v0 bis v1, Breite b (an der Wand), Tiefe t; o: { mat, gefach, holz, fen: { b, h, sill, form, spr, rahmen }, geschosse, haube, lit, kragen }
export function erker(W, u, v0, v1, b, t, o = {}) {
	const F = W.F, s = W.s, mat = { fach: 'gefach', putz: 'putz', klinker: 'klinker', brett: 'brett', stein: 'stein' }[o.mat || 'fach'], gf = o.gefach ?? 0xe8dcc4, hz = o.holz ?? 0x2b2522, sd = Math.min(t * 1.3, b * 0.3), G = o.geschosse ?? 1;
	const fl = [[u - b / 2, 0], [u - b / 2 + sd, t], [u + b / 2 - sd, t], [u + b / 2, 0]];   // Grundriss (u, w)
	const mid = F.P(u, 0, t * 0.4), welt = q => F.P(q[0], 0, q[1]);
	for (let i = 0; i < 3; i++) {
		let A = welt(fl[i]), B = welt(fl[i + 1]); const l = Math.hypot(B[0] - A[0], B[2] - A[2]); let tx = (B[0] - A[0]) / l, tz = (B[2] - A[2]) / l, nx = -tz, nz = tx;
		if ((nx * (A[0] + B[0]) / 2 - nx * mid[0]) + (nz * (A[2] + B[2]) / 2 - nz * mid[2]) < 0) { [A, B] = [B, A]; tx = -tx; tz = -tz; nx = -tz; nz = tx; }
		const Gf = new Frame(s, A[0], F.oy, A[2], nx, nz, W.klein), wg = { frei: () => true, w: W.w, klein: W.klein, F: Gf, fenN: 0, tueN: 0 };
		Gf.quad(mat, 0, l, v0, v1, 0, gf);
		if (!W.klein) { for (const x of [0, l - 0.11]) Gf.box('balken', x, x + 0.11, v0, v1, 0, 0.1, hz); Gf.box('balken', 0, l, v0, v0 + 0.13, 0, 0.12, hz); Gf.box('balken', 0, l, v1 - 0.13, v1, 0, 0.12, hz); Gf.box('balken', -0.05, l + 0.05, v1, v1 + 0.15, 0, 0.24, o.gesims ?? hz); Gf.box('balken', -0.04, l + 0.04, v0 - 0.12, v0, 0, 0.2, hz); }
		const hh = (v1 - v0) / G; for (let k = 0; k < G; k++) { const f = o.fen || {}, fh = f.h ?? hh - 1.2, fb = Math.min(f.b ?? 0.9, l * 0.62); fen(wg, l / 2, v0 + k * hh + (f.sill ?? 0.7), fb, fh, { rahmen: f.rahmen ?? 0xf1eee6, spr: f.spr || [2, 2], form: f.form, lit: o.lit ?? 0.5, bank: false, laden: f.laden, kasten: f.kasten }); if (k > 0 && !W.klein) Gf.box('balken', 0, l, v0 + k * hh - 0.08, v0 + k * hh + 0.08, 0, 0.13, hz); }
		// Untersicht: Kegel zur Wand (Konsole)
		s.tri('balken', welt(fl[i]).map((x, j) => j === 1 ? v0 : x), welt(fl[i + 1]).map((x, j) => j === 1 ? v0 : x), F.P(u, v0 - (o.kon ?? 0.9), 0), [0, 0], [1, 0], [0.5, 1], hz);
		s.tri('balken', welt(fl[i + 1]).map((x, j) => j === 1 ? v0 : x), welt(fl[i]).map((x, j) => j === 1 ? v0 : x), F.P(u, v0 - (o.kon ?? 0.9), 0), [0, 0], [1, 0], [0.5, 1], hz);
	}
	// Deckel (Fläche unter der Haube)
	const top = fl.map(q => welt(q)).map(p => [p[0], F.oy + v1 + 0.15, p[2]]); s.vier('balken', top[0], top[3], top[2], top[1], [0, 0], [1, 0], [1, 1], [0, 1], hz); s.vier('balken', top[0], top[1], top[2], top[3], [0, 0], [1, 0], [1, 1], [0, 1], hz);
	if (o.haube) { const c = F.P(u, v1 + 0.15, t * 0.45); haube(s, [c[0], F.oy + v1 + 0.15, c[2]], Math.max(b * 0.58, t * 1.1), o.haube); }
}
// Turm-/Erkerhaube: spitz (Pyramide), zwiebel (Schweifhaube), walm (flache Pyramide); Mitte (x, y, z) am Fuß, Radius r
export function haube(sam, c, r, o) {
	const mat = o.mat || 'schiefer', farbe = o.farbe ?? 0xffffff, h = o.h ?? r * 2.2, seg = o.seg ?? 8, rot = o.rot ?? Math.PI / seg;
	if (o.art === 'zwiebel') {
		const g = new THREE.LatheGeometry([[0.04, 0], [0.5, 0], [0.62, 0.12], [0.55, 0.3], [0.35, 0.5], [0.16, 0.72], [0.06, 0.9], [0.02, 1.0]].map(p => new THREE.Vector2(p[0] * r * 1.0, p[1] * h * 0.62)), seg);
		sam.geo(mat, g, sam.mx(c[0], c[1], c[2], rot), farbe); sam.cyl('eisen', c[0], c[1] + h * 0.6, c[2], 0.04, 0.02, h * 0.42, 5, 0xffffff); sam.kugel('gold', c[0], c[1] + h * 0.6 + h * 0.2, c[2], 0.09, 8, 0xffffff); return;
	}
	const g = new THREE.ConeGeometry(r * (seg === 4 ? 1.4142 : 1.04), h, seg, 1, false); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 4, uv.getY(i) * h);
	sam.geo(mat, g, sam.mx(c[0], c[1] + h / 2, c[2], seg === 4 ? o.ry ?? 0 : rot), farbe);
	if (o.spitze !== false) { sam.cyl('eisen', c[0], c[1] + h - 0.05, c[2], 0.04, 0.02, Math.min(1.4, h * 0.45), 5, 0xffffff); sam.kugel('gold', c[0], c[1] + h + 0.25, c[2], 0.08, 8, 0xffffff); }
}
