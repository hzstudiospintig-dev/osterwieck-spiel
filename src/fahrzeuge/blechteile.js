// Bausteine für die normalen Autos (alltag.js, alltag2.js): Umriss und Profile aus wenigen Maßen, dazu Leuchten, Griffe, Fugen, Reling, Endrohre.
// Alles legt sich auf die Hülle aus blech.js (H). Wege w: H.vorn(x) vorn, H.seite(s) Seite, H.hinten(x) hinten.
import { FARBE as F } from './karosserie.js';

export const SCHWARZ = 0x070809, FUGE = 0x050506;
export const RAD = { t: 0, c: .001, kb: .07, a: .001 }; // Profil über dem Radausschnitt: glatt
const lin = (a, b, t) => a + (b - a) * t;

// ---------- Form ----------
// Umriss von oben: hb = halbe Breite, kv / kh = wie stark Bug und Heck nach hinten bzw. vorn weggezogen sind (1 = Golf 7), ev / eh = wie eckig (größer = eckiger)
export const umriss = (L, hb, kv = 1, kh = 1, ev = 1, eh = 1) => [
	...[[0, 0], [.278, .006], [.5, .022], [.645, .046], [.756, .082], [.845, .14], [.906, .22], [.947, .33], [.976, .48], [.992, .68], [.999, .92]].map(([x, s]) => [hb * x ** (1 / ev), s * kv]), [hb, 1.5],
	...[[1, .955], [.998, .635], [.992, .435], [.975, .275], [.943, .175], [.878, .099], [.767, .052], [.578, .021], [.334, .005], [0, 0]].map(([x, s]) => [hb * x ** (1 / eh), L - s * kh])];
// Profil an der Seite: s, u = Unterkante, k = Höhe der Kante, o = Oberrand; t = Tiefe der Türfläche unter der Kante, c = Absatz der Kante, e = Einzug oben, a = Einzug an der Kante
export const sp = (s, u, k, o, { t = .02, c = .018, e = .066, a = .003, kb = .029 } = {}) => { const d = o - k; return { s, p: [[.12, u], [.036, u - .008], [.016, u + .01], [.005, u + .055], [t * .7, u + .15], [t, lin(u + .15, k - kb, .3)], [t * 1.02, lin(u + .15, k - kb, .65)], [a + c, k - kb], [a, k], [a + (e - a) * .08, k + d * .286], [a + (e - a) * .27, k + d * .643], [a + (e - a) * .53, k + d * .857], [e, o]] }; };
// Profil am Bug: key { v } oder { s }, u = Unterkante, n = Höhe des vordersten Punkts, o = Oberrand, e = Rücklage oben
export const vp = (key, u, n, o, e = .12) => { const d = o - n; return { ...key, p: [[.12, u], [.046, u - .01], [.025, u + .005], [.021, u + .055], [.008, u + .135], [0, n - .04], [0, n + .04], [e * .04, n + d * .36], [e * .15, n + d * .54], [e * .30, n + d * .70], [e * .49, n + d * .85], [e * .67, n + d * .93], [e, o]] }; };
// Profil am Heck: sh = Höhe der Stoßfängerkante, st = Absatz darüber, o = Oberrand (Unterkante Heckscheibe), e = Rücklage oben
export const hp = (key, u, n, sh, st, o, e = .12) => { const d = o - sh, m = st + (st > .03 ? -.008 : .004), q = f => m + (e - m) * f; return { ...key, p: [[.16, u], [.075, u - .01], [.042, u + .005], [.023, u + .04], [.006, u + .12], [0, n], [.005, sh], [st, sh + .028], [m, sh + d * .52], [q(.11), sh + d * .70], [q(.40), sh + d * .855], [q(.67), sh + d * .944], [e, o]] }; };

// ---------- Teile ----------
export const emblem = (k, y, hinten = false, mass = 1, vor = 0) => { if (k.M.marke) k.emblem(k.M.marke, y, hinten, mass, vor); else { k.kreis('chrom', F.chrom, { x: 0, y, r: .05 * mass }, { mitte: true, hinten, versatz: 0.006 }); k.kreis('trim', F.plakette, { x: 0, y, r: .041 * mass }, { mitte: true, hinten, versatz: 0.009 }); } };
export const griff = (H, sam, s, y, farbe = null, lang = 0.19) => {
	const w = H.seite(s), S = farbe === null ? sam.lack : sam.chrom, h = lang / 2;
	H.band(sam.trim, 0x0b0b0c, [[w - h * 0.8, y - 0.02], [w + h * 0.8, y - 0.02]], 0.012, -0.001); // Schattenfuge der Griffmulde
	H.leiste(S, farbe ?? 0xffffff, [[w - h, y], [w + h, y]], 0.032, -0.030, 0.014, { schritt: 0.05 });
	for (const v of [-1, 1]) H.leiste(S, farbe ?? 0xffffff, [[w + v * h - (v > 0 ? 0.03 : 0), y], [w + v * h + (v > 0 ? 0 : 0.03), y]], 0.030, -0.028, 0.032, { schritt: 0.05 });
};
export const endrohr = (H, sam, x, y, r, vor = 0.02, farbe = F.chrom) => { const w = H.hinten(x); H.scheibe(sam.chrom, farbe, w, y, r, -vor, r * 0.86, { gerade: true, rohr: 0.12, n: 18 }); H.scheibe(sam.trim, 0x030303, w, y, r * 0.88, -vor + 0.04, 0, { gerade: true, n: 18 }); };
export const sensoren = (H, sam, y, ws) => { for (const w of ws) H.scheibe(sam.trim, 0x24262a, w, y, 0.011, -0.0015, 0, { n: 8 }); };
export const tankklappe = (H, sam, s, y, r = 0.08, eck = 0.6) => { const p = [], w0 = H.seite(s); for (let i = 0; i < 20; i++) { const w = i / 20 * Math.PI * 2, c = Math.cos(w), n = Math.sin(w); p.push([w0 + r * Math.sign(c) * Math.abs(c) ** eck, y + r * Math.sign(n) * Math.abs(n) ** eck]); } H.band(sam.trim, FUGE, p, 0.0045, -0.001, { zu: true, rechts: true }); };
export const fuge = (H, sam, linie, breit = .0055) => H.band(sam.trim, FUGE, linie, breit, -.001);
// Fläche der Hülle in anderer Farbe (Diffusor, Beplankung, glänzend schwarze Einsätze), nicht vertieft
export const platte = (H, sam, farbe, poly, t = -.002, S = null) => H.gib((S || sam.trim).farbe(farbe), H.schneide('unten', H.runde(poly)), t);
// Rahmen (Chrom, schwarz) zwischen zwei Vielecken; das Innere bleibt Blech und wird danach meist ausgeschnitten
export const rahmen = (H, sam, farbe, aussen, innen, t = -.004, S = null) => { const st = H.schneide('unten', H.runde(aussen)), blech = H.F.unten; H.F.unten = st; const kern = H.schneide('unten', H.runde(innen)); H.gib((S || sam.trim).farbe(farbe), H.F.unten, t); H.F.unten = blech.concat(kern); };
// Scheinwerfer: Ausschnitt, dunkles Innenleben, Linsen [[w, y, r], …], Lichtleiter [[Linie, Breite], …], Chromkante, klare Abdeckung
export function scheinwerfer(H, sam, poly, o = {}) {
	const g = H.fach(sam, poly, o.tief ?? .055, o.wand ?? 0x0b0c0d, o.boden ?? 0x050607, { fernF: o.fernF ?? 0x25282c, boden: o.silber ? sam.chrom : null });
	if (H.grob) { for (const [w, y, r] of o.linsen || []) H.scheibe(sam.lichtV, 0xffffff, w, y, r * .9, -.002); for (const [l, b] of o.led || []) H.band(sam.lichtV, 0xffffff, l, b * 1.5, -.003, { schritt: .3 }); return; }
	H.gib(sam.klar.farbe(0xffffff), g, .001);
	for (const [w, y, r] of o.linsen || []) {
		H.scheibe(sam.chrom, o.ring ?? 0xc9ced4, w, y, r * 1.28, .024, r * .98, { kegel: .012 }); H.scheibe(sam.trim, 0x050506, w, y, r, .036); H.linse(sam.chrom, 0x7d8fa3, w, y, r * .92, .034, .45); H.scheibe(sam.lichtV, 0xffffff, w, y, r * .4, .012);
	}
	for (const [w, y, r, d] of o.ringe || []) H.scheibe(sam.lichtV, 0xffffff, w, y, r, d ?? .008, r * .84, { n: 24 });
	for (const [l, b, t] of o.led || []) H.band(sam.lichtV, 0xffffff, l, b, t ?? .012, { schritt: .03 });
	for (const l of o.kante || []) H.leiste(sam.chrom, 0x8d949c, l, .006, .02, .02);
	for (const [l, b] of o.blinker || []) H.band(sam.trim, 0xc8651a, l, b, .02);
}
// Rückleuchte: ein oder mehrere Teile (Klappe / Kotflügel), rot verglast, dahinter Leuchtstreifen [[Linie, Breite], …], Rückfahrlicht weiss [[Linie, Breite]]
export function rueckleuchte(H, sam, teile, o = {}) {
	for (const p of teile) {
		if (H.grob) { H.fach(sam, p, 0, 0, 0, { fernF: o.fernF ?? 0x9c1210 }); continue; }
		const q = H.fach(sam, p, o.tief ?? .04, o.dunkel ? 0x3a0808 : 0x6a0c0a, o.dunkel ? 0x480a0a : 0x8c1310); H.gib(sam.klar.farbe(o.glas ?? 0xff3a30), q, .001);
	}
	if (H.grob) { for (const [l, b] of (o.licht || []).slice(0, 1)) H.band(sam.lichtH, 0xffffff, l, b, -.002, { schritt: .3 }); return; }
	for (const [l, b] of o.licht || []) H.band(sam.lichtH, 0xffffff, l, b, .02, { schritt: .035 });
	for (const [l, b] of o.weiss || []) H.band(sam.trim, 0xe6e4e0, l, b, .018);
}
// Dachspoiler: Fortsetzung des Dachs über die Heckscheibe. s = Beginn, x = halbe Breite, lang, faellt = Höhenverlust, dick, farbe (sonst Lack)
export function spoiler(k, o) {
	// Beginnt genau auf der hinteren Dachkante und läuft über die Heckscheibe hinaus
	const { sam, L, H } = k, n = k.grob ? 3 : 8, S = o.farbe === undefined ? sam.lack.farbe(0xffffff) : sam.trim.farbe(o.farbe);
	const P = (u, t) => { const e = H.kanteH(u); return [e[0] * (1 - .015 * t), e[1] + .004 - o.faellt * t, L / 2 - lin(e[2] - .02, o.s + o.lang - .05 * u * u, t)]; }, d = p => [p[0], p[1] - o.dick, p[2] + 0.02];
	for (let i = 0; i < n; i++) {
		const a = i / n, b = (i + 1) / n;
		S.platt(P(a, 0), P(b, 0), P(b, 1), P(a, 1), [0, 1, 0], true); S.platt(P(a, 1), P(b, 1), d(P(b, 1)), d(P(a, 1)), [0, 0, -1], true);
	}
	const T = sam.trim.farbe(0x0b0c0d); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; T.platt(d(P(a, 1)), d(P(b, 1)), [P(b, 0)[0], P(b, 0)[1] - 0.05, P(b, 0)[2]], [P(a, 0)[0], P(a, 0)[1] - 0.05, P(a, 0)[2]], [0, -1, 0], true); }
	const e = H.raum(H.kanteH(1)), f = P(1, 1), g = H.raum(H.heckOrt(1, 0.42)); for (const v of [1, -1]) T.platt(e, f, d(f), g, [v, 0, 0], true); // Seitenfinne
}
// Dachreling: Rohr über der Dachkante. s0, s1 = Anfang und Ende, hoch = Abstand zum Dach (0 = aufliegend)
export function reling(k, s0, s1, hoch = .035, farbe = F.silber, dick = .017) {
	const { H, sam, L } = k, n = k.grob ? 4 : 18, S = sam.chrom.farbe(farbe), P = [];
	for (let i = 0; i <= n; i++) { const t = i / n, s = lin(s0, s1, t), o = H.kanteO(s), h = hoch * Math.min(1, Math.min(t, 1 - t) / .1) ** .6; P.push([o[0] - .035, o[1] + .022 + h, L / 2 - s]); }
	const K = k.grob ? [[-1, -1], [-1, 1], [1, 1], [1, -1]] : [[-1, -.7], [-1, .5], [-.5, 1], [.5, 1], [1, .5], [1, -.7]];
	for (let i = 0; i < n; i++) for (let j = 0; j < K.length; j++) { const a = K[j], b = K[(j + 1) % K.length], e = (p, q) => [p[0] + q[0] * dick, p[1] + q[1] * dick, p[2]]; S.platt(e(P[i], a), e(P[i], b), e(P[i + 1], b), e(P[i + 1], a), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], true); }
	if (hoch > .01) for (const i of [0, Math.floor(n / 2), n - 1]) { const p = P[i], q = P[i + 1], u = z => [z[0], z[1] - hoch - .03, z[2]]; for (const v of [-1, 1]) { const e = z => [z[0] + v * dick * .8, z[1], z[2]]; S.platt(e(p), e(q), e(u(q)), e(u(p)), [v, 0, 0], true); } }
}
// Kennzeichenträger, glatte Chromspange, Schwellerleiste
export const traeger = (H, sam, y, hinten = false, hb = .27) => { const w = hinten ? H.hinten(hb) : H.vorn(hb); H.leiste(sam.trim, 0x0b0b0c, hinten ? [[w, y], [H.W, y]] : [[0, y], [w, y]], .125, -.006, .02); };
export const schweller = (H, sam, s0, s1, y = .2, farbe = 0x141517, hoch = .03, S = null) => H.leiste(S || sam.trim, farbe, [[H.seite(s0), y], [H.seite(s1), y]], hoch, -.006, .02);
// Türfuge vorn: von der Brüstung am Spiegel hinunter; hinten: folgt dem Radausschnitt (sa = Achse, ra = Abstand davon)
export const tuerVorn = (H, sam, s, yo, yu) => { const w = H.seite; fuge(H, sam, [[w(s + .10), yo], [w(s + .02), yo - .09], [w(s), yo - .24], [w(s + .01), yu + .12], [w(s + .06), yu + .06]]); };
export const tuerUnten = (H, sam, a, b, yu) => fuge(H, sam, [[H.seite(a), yu], [H.seite(b), yu]]);
export const tuerMitte = (H, sam, s, yo, yu) => fuge(H, sam, [[H.seite(s), yo], [H.seite(s + .012), yo - .25], [H.seite(s + .008), yu]]);
export const tuerHinten = (H, sam, s, yo, yu, sa, ra, yr) => { const w = H.seite, p = [[w(s), yo], [w(s - .01), yo - .1]]; const f0 = Math.min(1.25, Math.acos(Math.min(1, Math.max(.2, (sa - s + .06) / ra)))); for (let i = 0; i <= 6; i++) { const q = f0 * (1 - i / 6); p.push([w(sa - ra * Math.cos(q)), yr + ra * Math.sin(q)]); } p.push([w(sa - ra + .0), yu]); fuge(H, sam, p); };
