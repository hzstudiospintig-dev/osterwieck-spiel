// Wernigerode Altstadt (31.12.2026): Beschreibung der Einzelbauten nach Foto (Paket D2). Je Haus: stile (A = Hauptfront, B = zweite Straßenfront, C = kleine Straßenwand, D = Hof/Seite),
// Geschosse von unten (h = Gewicht, wird auf die Traufhöhe aus LoD2 gestreckt), Balkenbild, Fenster, Dach, Gauben, Erker. Quellen: Wikimedia-Commons-Fotos (nur angesehen), Notizen in q.
import { fen, erker, haube, muster } from './wernigerode_altstadt_wand.js';
import { tuer, schaufenster, gaubeBau, gaubenAnWand, dachAn, faecherFenster } from './wernigerode_altstadt_teile.js';
import { ausleger, wandSchild, markise } from './wernigerode_altstadt_dinge.js';
export const SPEC = {};

// ---------- Marktplatz 6-8 (Konditorei/Café am Markt): Ziegelgefach, dunkle Balken, Mansarddach mit Spitzgauben, zwei Eck-Erker ----------
// Foto: Commons „Wernigerode (2013-06-05), by Klugschnacker in Wikipedia (16)“: drei Geschosse + Mansarde, Gefach ocker-orange Klinker (Mitte rötlicher), schwarzbraune Balken, weiße Fenster,
// 1.OG Rundbogenfenster (Dreiergruppen), 2.OG Rechteck, Dachfenster mit Spitzhelmen, Mittelgiebel mit zwei Rundbogenfenstern, Erdgeschoss Arkade/Ladenfronten mit Markisen.
const DREI = (u, b = 0.5, g = 0.06, extra = {}) => [-1, 0, 1].map(k => ({ u: u + k * (b + g), b, form: 'bogen', spr: [1, 2], ...extra }));
const HZ68 = 0x2a2018, BR68 = 0xd9aa66;
SPEC.mp68 = {
	q: 'foto',
	zu: (w, i, n, H) => w.fr && w.L >= 10 ? 'A' : (w.fr && w.L >= 5 ? 'B' : 'D'),
	stile: {
		A: { sockel: 0.55, sockelFarbe: 0xc9bfa6, stock: [
			{ h: 4.6, mat: 'putz', gefach: 0xe9e1cd, eg: (W, v0, v1, ctx) => egMarkt68(W, v0, v1) },
			{ h: 4.5, mat: 'klinker', fachwerk: true, gefach: BR68, gefachU: [[0, 8.0, 0xd88a58], [8.0, 99, BR68]], holz: HZ68, muster: 'leer', sw: 0.14, tw: 0.11, rahmen: 0xf4f1ea, licht: 0.5, feld: 1.0,
				fen: { sill: 0.9, b: 0.95, h: 2.0, pos: [{ u: 1.65, form: 'bogen' }, ...DREI(3.4), { u: 5.4, form: 'bogen' }, ...DREI(7.7), { u: 10.2, form: 'bogen' }, ...DREI(12.4), { u: 14.8, form: 'bogen' }] } },
			{ h: 4.0, mat: 'klinker', fachwerk: true, gefach: BR68, gefachU: [[0, 8.0, 0xd88a58], [8.0, 99, BR68]], holz: HZ68, muster: 'leer', sw: 0.14, tw: 0.11, rahmen: 0xf4f1ea, licht: 0.5, feld: 1.0,
				fen: { sill: 0.9, b: 0.95, h: 1.8, pos: [{ u: 1.8 }, { u: 3.1 }, { u: 4.0 }, { u: 5.4 }, { u: 7.1 }, { u: 8.3 }, { u: 10.2 }, { u: 11.7 }, { u: 12.9 }, { u: 14.7 }] } },
		], nach: (W, vs, ctx) => nachMarkt68(W, vs, ctx) },
		B: { sockel: 0.55, sockelFarbe: 0xc9bfa6, stock: [{ h: 4.6, mat: 'putz', gefach: 0xe9e1cd, fen: { abst: 2.4, b: 0.95, h: 2.2, sill: 1.0 } }, { h: 4.5, mat: 'klinker', fachwerk: true, gefach: BR68, holz: HZ68, fen: { abst: 2.0, b: 0.95, h: 1.8, sill: 0.9 } }, { h: 4.0, mat: 'klinker', fachwerk: true, gefach: BR68, holz: HZ68, fen: { abst: 2.0, b: 0.95, h: 1.8, sill: 0.9 } }] },
		D: { sockel: 0.5, sockelFarbe: 0xc9bfa6, stock: [{ h: 1, mat: 'putz', gefach: 0xe2d6bc, fen: { abst: 2.4, b: 0.9, h: 1.6, sill: 1.0 } }], fern: ['putz', 0xe2d6bc] },
	},
	dach: { mat: 'schiefer', farbe: 0xffffff, kamine: [0.3, 0.7] },
};
function egMarkt68(W, v0, v1) {
	const F = W.F, L = W.L;
	// linker Laden (Parfümerie/Eis): Glasfront mit Pfeilern, Markise rot-weiß, Schild
	for (const [a, b] of [[1.0, 3.2], [3.4, 5.5]]) schaufenster(W, a, b, 0.6, 3.4, { holz: 0x3a2a20, feld: 1.1, oberlicht: 0.7 });
	wandSchild(F, 3.3, 3.75, 8, 4.4, 0.7); markise(F, 1.6, 5.9, 3.5, 1.6, 0xf1e9d6, 0xa83a3a, 0.34);
	// Mitte: zwei Rundbogenöffnungen (Arkade/Eingang) mit hellem Rahmen, Balkon darüber
	for (const [u, bw, h] of [[7.0, 1.3, 3.6], [8.7, 1.5, 3.8]]) { tuer(W, u, bw, h, { form: 'bogen', farbe: 0x2e2018, stein: 0xeee6d2, glas: true }); }
	if (!W.klein) { F.box('eisen', 6.1, 9.6, v1 - 0.05, v1 + 0.9, 0.0, 0.05, 0x1c1c1e); F.box('stein', 6.0, 9.7, v1 - 0.25, v1 - 0.02, 0, 0.75, 0xe9e1cd); for (let k = 0; k <= 22; k++) { const x = 6.1 + k * 3.5 / 22; F.box('eisen', x - 0.012, x + 0.012, v1, v1 + 0.9, 0.7, 0.724, 0x1c1c1e); } F.box('eisen', 6.0, 9.7, v1 + 0.88, v1 + 0.94, 0.7, 0.76, 0x1c1c1e); F.box('eisen', 6.0, 6.04, v1, v1 + 0.9, 0, 0.74, 0x1c1c1e); F.box('eisen', 9.66, 9.7, v1, v1 + 0.9, 0, 0.74, 0x1c1c1e); }
	// rechtes Café: breite Glasfront, große Markise, Schild
	for (const [a, b] of [[10.0, 12.2], [12.4, 14.6], [14.8, 16.6]]) schaufenster(W, a, b, 0.6, 3.6, { holz: 0x3a2a20, feld: 1.1, oberlicht: 0.7 });
	wandSchild(F, 13.3, 3.85, 1, 5.6, 0.7); markise(F, 10.2, 16.6, 3.7, 1.8, 0xf1e9d6, 0xa83a3a, 0.34);
}
function nachMarkt68(W, vs, ctx) {
	const s = W.s, L = W.L, eg = vs[0][1], tr = vs[vs.length - 1][1];
	const hs = { art: 'spitz', mat: 'schiefer', h: 3.0, seg: 6 };
	erker(W, 0.75, vs[1][0], tr, 1.4, 0.85, { mat: 'klinker', gefach: 0xc86a42, holz: HZ68, geschosse: 2, fen: { b: 0.55, h: 1.5, sill: 1.0, spr: [2, 2] }, haube: hs, kon: 0.9 });
	erker(W, L - 0.85, vs[1][0], tr, 1.5, 0.85, { mat: 'klinker', gefach: 0xc86a42, holz: HZ68, geschosse: 2, fen: { b: 0.6, h: 1.5, sill: 1.0, spr: [2, 2] }, haube: hs, kon: 0.9 });
	// Mittelgiebel (Zwerchhaus) über der Traufe mit zwei Rundbogenfenstern, Gefach rötlich
	gaubenAnWand(s, ctx.faces, W, [7.65], { art: 'sattel', b: 3.3, hF: 3.2, ds: 1.7, d: 0.06, wand: 0xc86a42, holz: HZ68, dach: 'schiefer', zeichne: (D, wg, hh, b) => { for (const k of [-1, 1]) fen(wg, k * 0.85, 0.7, 0.8, 2.0, { form: 'bogen', rahmen: 0xf4f1ea, lit: 0.5, bank: false, spr: [1, 2] }); } });
	gaubenAnWand(s, ctx.faces, W, [2.0, 3.3, 4.2, 5.6, 10.2, 11.7, 12.9, 14.6], { art: 'spitz', b: 1.05, h: 1.1, hF: 1.9, wand: 0x2e2824, holz: 0x2a2018, dach: 'schiefer', d: 1.3, hp: 1.3, lit: 0 });
}

// ---------- Nicolaiplatz 2 (heute Polizei): langer dreigeschossiger Bau, orangerotes Ziegelgefach, rotbraune Ständer/Riegel, weiße Fenster, Zwerchgiebel mit Fächerfenster ----------
// Foto: Commons „WR Nikolaiplatz“: Gefach orangerot (≈ #d5754f), Balken dunkelrotbraun, Fenster weiß mit hellgrauer Laibung, braunes Ziegeldach (Krüppelwalm-Enden), grüne Fallrohre/Traufleiste,
// zwei Zwerchgiebel mit Fächerfenster, zwei Satteldachgauben, Haupteingang unter dem rechten Giebel.
const NK = { holz: 0x7a3326, gefach: 0xe38d62 };
const nikFen = (extra = {}) => ({ abst: 2.25, rand: 1.4, b: 1.12, h: 1.6, sill: 0.95, spr: [2, 3], kaempfer: 0.72, bank: 0xe2ddcc, ...extra });
const nikZwerch = (W, vs, ctx) => {
	const L = W.L; if (L < 20) return; const f = ctx.faces;
	for (const u of [L / 2 - 8, L / 2 + 8]) gaubenAnWand(W.s, f, W, [u], { art: 'sattel', b: 4.4, hF: 1.5, ds: 1.5, d: 0.06, wand: 0xe8dfb0, holz: 0xf0ece0, dach: 'ziegel', dachFarbe: 0xa88a78, zeichne: (D, wg, hh) => faecherFenster(wg, 0, 0.45, 1.5, { rahmen: 0xf4f1ea, lit: 0.3 }) });
	gaubenAnWand(W.s, f, W, [L / 2 - 19, L / 2 + 17.5], { art: 'sattel', b: 1.3, h: 1.1, hF: 1.5, ds: 0.7, d: 1.3, wand: 0xe8dfb0, holz: 0x5a3a2a, dach: 'ziegel', dachFarbe: 0xa88a78 });
	tuer(W, L / 2 + 8, 1.5, 2.7, { farbe: 0x6a4a30, stein: 0xd8d0b8 }); wandSchild(W.F, L / 2 + 8, 3.0, 11, 1.6, 0.45);
};
SPEC.nikolai = {
	q: 'foto',
	zu: (w, i, n, H, tm) => tm < 6 ? 'C' : (w.fr && w.L >= 8 ? 'A' : (w.L >= 3 ? 'B' : 'D')),
	stile: {
		A: { sockel: 0.55, sockelFarbe: 0x8a6a52, stock: [
			{ h: 3.9, mat: 'klinker', fachwerk: true, ...NK, muster: 'leer', tw: 0.1, sw: 0.14, st: 0.17, rahmen: 0xf0ece0, licht: 0.4, feld: 2.4, fen: nikFen({ ohneU: L => [L / 2 + 8] }) },
			{ h: 3.7, mat: 'klinker', fachwerk: true, ...NK, muster: 'leer', tw: 0.1, sw: 0.14, st: 0.17, rahmen: 0xf0ece0, licht: 0.5, feld: 2.4, fen: nikFen() },
			{ h: 3.5, mat: 'klinker', fachwerk: true, ...NK, muster: 'leer', tw: 0.1, sw: 0.14, st: 0.17, rahmen: 0xf0ece0, licht: 0.5, feld: 2.4, fen: nikFen({ h: 1.5 }) }],
			nach: nikZwerch },
		B: { sockel: 0.55, sockelFarbe: 0x8a6a52, stock: [
			{ h: 3.9, mat: 'klinker', fachwerk: true, ...NK, fen: nikFen({ abst: 2.25, rand: 0.9 }), st: 0.17 }, { h: 3.7, mat: 'klinker', fachwerk: true, ...NK, fen: nikFen({ rand: 0.9 }), st: 0.17 }, { h: 3.5, mat: 'klinker', fachwerk: true, ...NK, fen: nikFen({ rand: 0.9, h: 1.5 }), st: 0.17 }] },
		C: { sockel: 0.4, sockelFarbe: 0x8a6a52, stock: [{ h: 1, mat: 'klinker', fachwerk: true, ...NK, fen: nikFen({ rand: 0.9 }) }] },
		D: { sockel: 0.4, sockelFarbe: 0x8a6a52, stock: [{ h: 1, mat: 'klinker', gefach: 0xd5754f, fen: nikFen({ rand: 0.9 }) }] },
	},
	dach: { mat: 'ziegel', farbe: 0xa88a78, rinne: 0x4a6a50, kamine: [0.3, 0.6, 0.85], kaminFarbe: 0xb06a4a },
};

// ---------- Hotel Weißer Hirsch (Marktplatz 5): vier Geschosse, weißes Gefach, dunkelrote Balken, braune Fensterrahmen, Läden im EG ----------
// Fotos: Commons „Marktplatz Wohltäterbrunnen“ / „Marktplatz with Hotel Weißer Hirsch, DDR 1988“: weiß mit K-Streben, Brüstungsriegel, Fenster braun gerahmt, Ziegeldach, Schaufenster mit Holzrahmen.
const HIR = { holz: 0x62262e, gefach: 0xf3efe4, sb: 0.12 }, hirFen = (e = {}) => ({ abst: 2.1, rand: 1.2, b: 0.95, h: 1.45, sill: 0.95, spr: [2, 3], kaempfer: 0.7, bank: false, ...e });
SPEC.hirsch = {
	q: 'foto',
	zu: (w, i, n, H, tm) => w.fr && w.L >= 8 ? 'A' : (w.L >= 2.5 && w.fr ? 'B' : 'D'),
	stile: {
		A: { sockel: 0.5, sockelFarbe: 0xbfb49a, stock: [
			{ h: 3.8, mat: 'putz', gefach: 0xf1ece0, licht: 0.4, eg: (W, v0, v1) => { const L = W.L, n = Math.max(2, Math.floor((L - 3) / 2.8)); for (let i = 0; i < n; i++) schaufenster(W, 1.0 + i * (L - 2.6) / n, 1.0 + (i + 1) * (L - 2.6) / n - 0.25, 0.6, 3.0, { holz: 0x62262e, feld: 1.2, oberlicht: 0.6 }); tuer(W, L - 1.0, 1.3, 2.6, { farbe: 0x5e2428, stein: 0xd8cbc0 }); if (L > 12) markise(W.F, 1.2, Math.min(7.5, L - 3), 3.4, 1.5, 0xece4d0, 0x9a2a2a, 0.34); } },
			{ h: 3.2, mat: 'fach', ...HIR, muster: 'k', rahmen: 0x702a32, sw: 0.16, licht: 0.5, fen: hirFen(), bruest: 'k' },
			{ h: 3.2, mat: 'fach', ...HIR, muster: 'k', rahmen: 0x702a32, sw: 0.16, licht: 0.5, fen: hirFen(), bruest: 'k' },
			{ h: 3.2, mat: 'fach', ...HIR, muster: 'k', rahmen: 0x702a32, sw: 0.16, licht: 0.5, fen: hirFen({ h: 1.35 }), bruest: 'k' }] },
		B: { sockel: 0.5, stock: [{ h: 3.8, mat: 'putz', gefach: 0xf1ece0 }, { h: 3.2, mat: 'fach', ...HIR, muster: 'k', fen: hirFen({ rand: 0.6 }) }, { h: 3.2, mat: 'fach', ...HIR, muster: 'k', fen: hirFen({ rand: 0.6 }) }, { h: 3.2, mat: 'fach', ...HIR, muster: 'k', fen: hirFen({ rand: 0.6 }) }] },
		D: { sockel: 0.5, stock: [{ h: 1, mat: 'putz', gefach: 0xe8e0d0, fen: { abst: 2.4, b: 0.9, h: 1.5, sill: 1.0 } }], fern: ['putz', 0xe8e0d0] },
	},
	dach: { mat: 'ziegel', farbe: 0xc89880, kamine: [0.25, 0.7] },
};

// ---------- Teichdamm 3 (Eckhaus mit Turmerker): weißes Zierfachwerk mit braunen Balken, Schieferdach, Spitzgauben, Holzbalkone ----------
// Fotos: Commons „Teichdamm 3 in Wernigerode (2)“ und „(1)“: Gefach weiß, Balken violettbraun (≈ #5a3a36), Fensterrahmen grün-grau, Turmerker mit Zwiebelhaube und Spitze, Dachgauben mit Spitzhelm, Balkon links.
const TD = { holz: 0x5a3a36, gefach: 0xf6f1e6, sb: 0.13, tw: 0.12, st: 0.14 };
SPEC.teich3 = {
	q: 'foto',
	zu: (w, i, n, H, tm) => w.L >= 7.5 && w.fr ? 'A' : (w.L > 1.2 && w.L < 3 ? 'T' : (w.fr && w.L >= 3.5 ? 'B' : 'D')),
	stile: {
		A: { sockel: 0.5, sockelFarbe: 0xa89c88, stock: [
			{ h: 3.5, mat: 'fach', ...TD, muster: 'x', rahmen: 0xdfe6dc, fen: { abst: 2.6, rand: 1.2, b: 0.95, h: 1.5, sill: 0.9, spr: [2, 2], bank: false } },
			{ h: 3.6, mat: 'fach', ...TD, muster: 'raute', bruest: 'x', rahmen: 0xdfe6dc, krag: 0.12, ext: 0, fen: { abst: 2.6, rand: 1.2, b: 0.95, h: 1.55, sill: 0.95, spr: [2, 2], bank: false } },
			{ h: 3.4, mat: 'fach', ...TD, muster: 'x', rahmen: 0xdfe6dc, krag: 0.12, ext: 0, fen: { abst: 2.6, rand: 1.2, b: 0.95, h: 1.5, sill: 0.9, spr: [2, 2], bank: false } }],
			nach: (W, vs, ctx) => { if (W.L > 10) { const v1 = vs[1][0]; if (!W.klein) { W.F.box('balken', 1.3, 4.4, v1 - 0.05, v1 + 0.05, 0.1, 1.4, 0x5a3a36); for (let k = 0; k <= 14; k++) { const x = 1.3 + k * 3.1 / 14; W.F.box('balken', x - 0.03, x + 0.03, v1, v1 + 1.0, 1.35, 1.4, 0x5a3a36); } W.F.box('balken', 1.3, 4.4, v1 + 0.97, v1 + 1.05, 1.32, 1.42, 0x5a3a36); } }
				gaubenAnWand(W.s, ctx.faces, W, W.L > 7.8 && W.L < 9 ? [1.5, 3.0, 4.5, 6.0] : [3, 6, 9], { art: 'spitz', b: 0.95, h: 1.0, hF: 1.7, wand: 0xe6d8c0, holz: 0x5a3a36, dach: 'schiefer', d: 1.0, hp: 1.2, lit: 0 }); } },
		B: { sockel: 0.5, stock: [{ h: 3.5, mat: 'fach', ...TD, muster: 'x', fen: { abst: 2.2, rand: 0.9, b: 0.9, h: 1.5, sill: 0.9 } }, { h: 3.6, mat: 'fach', ...TD, muster: 'k', fen: { abst: 2.2, rand: 0.9, b: 0.9, h: 1.5, sill: 0.9 } }, { h: 3.4, mat: 'fach', ...TD, muster: 'x', fen: { abst: 2.2, rand: 0.9, b: 0.9, h: 1.5, sill: 0.9 } }] },
		T: { sockel: 0.0, stock: [{ h: 3.5, mat: 'fach', ...TD, muster: 'leer', fen: { n: 1, b: 0.9, h: 1.5, sill: 0.9 }, eg: (W, v0, v1) => { schaufenster(W, 0.2, W.L - 0.2, 0.7, 2.6, { holz: 0x2f6a45, feld: 2 }); } }, { h: 7, mat: 'fach', ...TD, muster: 'leer', fen: null }],
			nach: (W, vs, ctx) => { erker(W, W.L / 2, vs[0][1], W.tmax + 2.2, 2.7, 1.0, { mat: 'fach', gefach: 0xf6f1e6, holz: 0x5a3a36, geschosse: 3, fen: { b: 0.7, h: 1.4, sill: 0.8, spr: [2, 3], form: 'rect', rahmen: 0xf1eee6 }, haube: { art: 'zwiebel', mat: 'schiefer', h: 3.3 }, kon: 1.0 }); } },
		D: { sockel: 0.4, stock: [{ h: 1, mat: 'fach', ...TD, muster: 'x', fen: { abst: 2.6, rand: 1.0, b: 0.9, h: 1.4, sill: 0.9 } }], fern: ['gefach', 0xf6f1e6] },
	},
	dach: { mat: 'schiefer', farbe: 0xffffff, kamine: [0.4] },
};

// gemaltes Zierband (Fries) an der Wand: Grundfarbe + Rundeln in zwei Farben (Westernstraße 35: gelbe Bänder mit grünen Ranken und roten Rosetten)
function zierband(W, u0, u1, v, h, grund, c1, c2, abst = 0.95) {
	const F = W.F; if (!W.frei(u0, u1, v, v + h)) return; if (W.klein) { F.quad('farbe', u0, u1, v, v + h, 0.04, grund); return; }
	F.box('farbe', u0, u1, v, v + h, 0, 0.05, grund); const n = Math.max(1, Math.floor((u1 - u0) / abst));
	for (let i = 0; i < n; i++) { const c = u0 + (i + 0.5) * (u1 - u0) / n; F.scheibe('farbe', c, v + h / 2, 0.05, h * 0.36, 0.03, c1, 8); F.scheibe('farbe', c, v + h / 2, 0.08, h * 0.16, 0.03, c2, 8); for (const s of [-1, 1]) F.box('farbe', c + s * (u1 - u0) / n * 0.22 - 0.1, c + s * (u1 - u0) / n * 0.22 + 0.1, v + h * 0.3, v + h * 0.7, 0.05, 0.08, c1); }
}

// ---------- Burgstraße 58 (Eckhotel): EG orangebraunes Gefach mit dunklen Balken, 1.OG Fachwerk mit X-Streben, 2.OG graugrüne Brettverkleidung mit Eckerker und Spitzhelm ----------
// Foto: Commons „Burgstraße 58 (Wernigerode) Hotel“: Gefach ≈ #d89a6a, Balken dunkelbraun, Sockel graugrün (#a9a894), Brettwand olivgrau (#a8a68e), Fenster dunkelbraun gerahmt, Schiefer-Spitzhaube auf dem Erker, Eingangsvordach mit Blumenkästen.
const BG = { holz: 0x2e2420, gefach: 0xd8996a }, bgFen = (e = {}) => ({ abst: 2.3, rand: 1.2, b: 0.95, h: 1.5, sill: 0.95, spr: [2, 2], bank: false, ...e });
SPEC.burg58 = {
	q: 'foto',
	zu: (w, i, n, H, tm) => tm < 6.5 ? 'C' : (w.L >= 6 ? 'A' : (w.L >= 3 ? 'B' : 'D')),
	stile: {
		A: { sockel: 0.65, sockelFarbe: 0xa9a894, stock: [
			{ h: 3.4, mat: 'fach', ...BG, muster: 'leer', rahmen: 0x4a2a24, licht: 0.5, fen: bgFen({ b: 1.2, h: 1.5, sill: 0.8 }) },
			{ h: 3.5, mat: 'fach', ...BG, muster: 'x', rahmen: 0x4a2a24, licht: 0.5, fen: bgFen({ abst: 2.0 }) },
			{ h: 3.6, mat: 'brett', gefach: 0xa8a68e, balken: false, rahmen: 0x4a2a24, licht: 0.5, fen: bgFen({ abst: 2.3, sill: 0.9 }) }] },
		B: { sockel: 0.65, sockelFarbe: 0xa9a894, stock: [{ h: 3.4, mat: 'fach', ...BG, muster: 'leer', rahmen: 0x4a2a24, fen: bgFen({ rand: 0.9 }) }, { h: 3.5, mat: 'fach', ...BG, muster: 'x', rahmen: 0x4a2a24, fen: bgFen({ rand: 0.9 }) }, { h: 3.6, mat: 'brett', gefach: 0xa8a68e, balken: false, rahmen: 0x4a2a24, fen: bgFen({ rand: 0.9 }) }],
			nach: (W, vs, ctx) => { if (W.L > 3.4 && W.L < 5 && W.tmax > 12) erker(W, W.L / 2, vs[1][0], W.tmax - 0.5, 3.0, 1.0, { mat: 'brett', gefach: 0xa8a68e, holz: 0x4a2a24, geschosse: 2, fen: { b: 0.8, h: 1.5, sill: 0.8, spr: [2, 2], rahmen: 0x4a2a24 }, haube: { art: 'spitz', mat: 'schiefer', h: 3.0, seg: 8 }, kon: 0.8 }); } },
		C: { sockel: 0.65, sockelFarbe: 0xa9a894, stock: [{ h: 1, mat: 'fach', ...BG, muster: 'leer', rahmen: 0x4a2a24, licht: 0.6, fen: bgFen({ abst: 2.4, rand: 1.0, b: 1.3, h: 1.4, sill: 0.9, kasten: true }) }] },
		D: { sockel: 0.5, sockelFarbe: 0xa9a894, stock: [{ h: 1, mat: 'putz', gefach: 0xdcc8a8, fen: { abst: 2.6, b: 0.9, h: 1.4, sill: 1.0 } }], fern: ['gefach', 0xd8996a] },
	},
	dach: { mat: 'schiefer', farbe: 0xffffff, kamine: [0.3, 0.7] },
};

// ---------- Westernstraße 35 (Baujahr 1877): gelbes Klinkergefach, braunviolette Balken mit Rautengitter, Zierbänder, Erker im 1.OG, zwei Giebelgauben ----------
// Foto: Commons „Westernstraße 35 (Wernigerode)“: Gefach gelber Klinker (#dcb46a), Balken dunkelbraun (#4a2630), Bänder gelb mit grünen Ranken und roten Rosetten, weiße Sprossenfenster,
// Erker mit grünem Dachrand, EG: Haustür links (grün-braun), schmales Fenster, großes Schaufenster, zwei Satteldachgauben mit braunen Zierbalken.
const WS = { holz: 0x4a2630, gefach: 0xdcb46a, sb: 0.15, tw: 0.12, st: 0.15 };
SPEC.west35 = {
	q: 'foto',
	zu: (w, i, n, H, tm) => w.fr && w.L >= 6 ? 'A' : (w.fr ? 'B' : 'D'),
	stile: {
		A: { sockel: 0.4, sockelFarbe: 0xa8a090, stock: [
			{ h: 3.4, mat: 'klinker', fachwerk: true, ...WS, muster: 'leer', sw: 0.16, licht: 0.4, rahmen: 0xf4f1ea, ohnePosts: [], fen: { pos: [{ u: 2.35, b: 0.95, h: 1.55, sill: 1.0, spr: [2, 3] }] },
				eg: (W, v0, v1) => { tuer(W, 0.95, 1.05, 2.45, { farbe: 0x3d5a3a, stein: 0x4a2630 }); schaufenster(W, 3.6, 6.4, 0.75, 2.75, { holz: 0xe9e4d6, f: 0.07, feld: 1.4 }); } },
			{ h: 3.3, mat: 'klinker', fachwerk: true, ...WS, muster: 'raute', bruest: 'raute', sw: 0.16, licht: 0.5, rahmen: 0xf4f1ea, feld: 2.0, fen: { pos: [{ u: 1.7, b: 0.95, h: 1.7, sill: 0.95, spr: [2, 3] }] }, krag: 0.1, ext: 0,
				eg: (W, v0, v1) => { erker(W, 4.9, v0 + 0.1, v1 - 0.45, 2.6, 0.75, { mat: 'klinker', gefach: 0xdcb46a, holz: 0x4a2630, geschosse: 1, fen: { b: 0.75, h: 1.7, sill: 0.5, spr: [2, 3], rahmen: 0xf4f1ea }, gesims: 0x5a8a5a, kon: 0.6 }); zierband(W, 0.3, W.L - 0.3, v0 - 0.62, 0.52, 0xe9d777, 0x4a8a50, 0xb23a3a); } },
			{ h: 3.0, mat: 'klinker', fachwerk: true, ...WS, muster: 'strebe', sw: 0.16, licht: 0.5, rahmen: 0xf4f1ea, krag: 0.1, ext: 0, fen: { pos: [{ u: 1.75, b: 0.95, h: 1.7, sill: 0.8, spr: [2, 3] }, { u: 4.5, b: 0.9, h: 1.6, sill: 0.8, spr: [2, 3] }, { u: 5.65, b: 0.9, h: 1.6, sill: 0.8, spr: [2, 3] }] },
				eg: (W, v0, v1) => { zierband(W, 0.3, W.L - 0.3, v0 - 0.62, 0.52, 0xe9d777, 0x4a8a50, 0xb23a3a); zierband(W, 0.3, W.L - 0.3, v1 - 0.55, 0.45, 0xe9d777, 0x4a8a50, 0xb23a3a); } }],
			nach: (W, vs, ctx) => { gaubenAnWand(W.s, ctx.faces, W, [1.9, W.L - 1.9], { art: 'sattel', b: 1.0, h: 1.2, hF: 1.55, ds: 0.75, wand: 0xe0c860, holz: 0x4a2630, dach: 'ziegel', dachFarbe: 0xa88070, d: 1.1 }); } },
		B: { sockel: 0.4, sockelFarbe: 0xa8a090, stock: [{ h: 3.4, mat: 'klinker', fachwerk: true, ...WS, muster: 'x', fen: { n: 1, b: 0.9, h: 1.5, sill: 0.9 } }, { h: 3.3, mat: 'klinker', fachwerk: true, ...WS, muster: 'x', fen: { n: 1, b: 0.9, h: 1.5, sill: 0.9 } }, { h: 3.0, mat: 'klinker', fachwerk: true, ...WS, muster: 'x', fen: { n: 1, b: 0.9, h: 1.5, sill: 0.9 } }] },
		D: { sockel: 0.4, sockelFarbe: 0xa8a090, stock: [{ h: 3.4, mat: 'klinker', fachwerk: true, ...WS, muster: 'x', fen: { abst: 2.6, rand: 0.9, b: 0.9, h: 1.5, sill: 0.9 } }, { h: 3.3, mat: 'klinker', fachwerk: true, ...WS, muster: 'strebe', fen: { abst: 2.6, rand: 0.9, b: 0.9, h: 1.5, sill: 0.9 } }, { h: 3.0, mat: 'klinker', fachwerk: true, ...WS, muster: 'x', fen: { abst: 2.6, rand: 0.9, b: 0.9, h: 1.5, sill: 0.9 } }], fern: ['klinker', 0xdcb46a] },
	},
	dach: { mat: 'ziegel', farbe: 0xb08878, kamine: [0.5] },
};

// ---------- Westernstraße 37 (Westerntor-Apotheke): Giebelhaus mit rotem Ziegel-/gelbem Klinkergefach und dunklen Balken, niedriger heller Ladenanbau mit hellblauer Einfassung ----------
// Foto: Commons „Westernstraße 37 (Wernigerode) Apotheke“: Giebel mit Zierwerk, Gefach rotes Ziegel (#b85a40) im EG, gelber Klinker (#dcc27a) oben, Balken schwarzbraun, weiße Fenster, Anbau weiß mit hellblauem Rahmen (#9fc0c8), Ziegeldach.
const W37 = { holz: 0x3a2418 };
SPEC.west37 = {
	q: 'foto',
	zu: (w, i, n, H, tm) => tm < 6.5 ? 'S' : (w.L >= 3.5 ? 'F' : 'D'),
	stile: {
		F: { sockel: 0.7, sockelFarbe: 0xa86a52, stock: [
			{ h: 3.2, mat: 'klinker', fachwerk: true, gefach: 0xc4623f, ...W37, muster: 'x', rahmen: 0xf4f1ea, licht: 0.5, fen: { abst: 2.1, rand: 0.9, b: 0.95, h: 1.55, sill: 0.95, spr: [2, 3], bank: false } },
			{ h: 3.0, mat: 'klinker', fachwerk: true, gefach: 0xdcc27a, ...W37, muster: 'x', rahmen: 0xf4f1ea, licht: 0.5, krag: 0.12, ext: 0, fen: { abst: 2.1, rand: 0.9, b: 0.95, h: 1.55, sill: 0.9, spr: [2, 3], bank: false } },
			{ h: 3.0, mat: 'klinker', fachwerk: true, gefach: 0xdcc27a, ...W37, muster: 'strebe', rahmen: 0xf4f1ea, licht: 0.5, fen: { abst: 2.1, rand: 0.9, b: 0.9, h: 1.5, sill: 0.9, spr: [2, 3], bank: false } }],
			nach: (W, vs, ctx) => { if (W.L > 4.5) gaubenAnWand(W.s, ctx.faces, W, [W.L / 2], { art: 'sattel', b: 1.0, h: 1.2, hF: 1.5, ds: 0.8, wand: 0xe0c880, holz: 0x3a2418, dach: 'ziegel', dachFarbe: 0xd8886a, d: 1.0 }); } },
		S: { sockel: 0.4, sockelFarbe: 0xbfb8a8, stock: [{ h: 1, mat: 'putz', gefach: 0xf2efe6, eg: (W, v0, v1) => { const L = W.L; if (L < 3.5) return; const n = Math.max(1, Math.floor((L - 3.2) / 2.4)); for (let i = 0; i < n; i++) schaufenster(W, 0.9 + i * (L - 3.6) / n, 0.9 + (i + 1) * (L - 3.6) / n - 0.2, 0.7, 2.7, { holz: 0x9fc0c8, f: 0.1, feld: 1.2, oberlicht: 0.6 }); tuer(W, L - 1.2, 1.1, 2.4, { farbe: 0xf2efe6, stein: 0x9fc0c8 }); F_SCHILD(W, L); } }] },
		D: { sockel: 0.5, sockelFarbe: 0xa86a52, stock: [{ h: 3.2, mat: 'klinker', fachwerk: true, gefach: 0xc4623f, ...W37, muster: 'x', fen: { abst: 2.4, rand: 0.9, b: 0.9, h: 1.5, sill: 0.9 } }, { h: 3.0, mat: 'klinker', fachwerk: true, gefach: 0xdcc27a, ...W37, muster: 'x', fen: { abst: 2.4, rand: 0.9, b: 0.9, h: 1.5, sill: 0.9 } }, { h: 3.0, mat: 'klinker', fachwerk: true, gefach: 0xdcc27a, ...W37, muster: 'strebe', fen: { abst: 2.4, rand: 0.9, b: 0.9, h: 1.5, sill: 0.9 } }], fern: ['klinker', 0xdcc27a] },
	},
	dach: { mat: 'ziegel', farbe: 0xd8886a, kamine: [0.3] },
};
function F_SCHILD(W, L) { if (L > 6) { W.F.box('farbe', 0.3, L - 0.3, 3.05, 3.75, 0, 0.14, 0xf2efe6); wandSchild(W.F, L / 2, 3.1, 9, Math.min(4.2, L - 1.0), 0.55, 0.15); } if (L > 3) ausleger(W.F, 0.6, 3.5, 3, 0.55, 0.45, 0.8); }

// ---------- Hinterstraße 48 (ältestes Haus): zwei niedrige Geschosse, schwarze Balken, weißes Gefach, braune Holztür und Holzfenster, großes Ziegeldach mit zwei Gauben ----------
// Foto: Commons „Hinterstraße 48 (Wernigerode)“: Ständer eng gesetzt, einfache Streben, Tür links (Rautenfüllung), zwei Fensterpaare, Dach rotbraun mit zwei Schleppgauben.
const H48 = { holz: 0x1f1b18, gefach: 0xf6f3ec, sb: 0.13, st: 0.15, feld: 1.0 };
SPEC.hinter48 = {
	q: 'foto',
	zu: (w, i, n, H, tm) => w.L >= 6 && w.fr ? (w.t.length && Math.max(...w.t.map(p => p[1])) > 7 ? 'B' : 'A') : (w.L >= 5 ? 'D' : 'E'),
	stile: {
		A: { sockel: 0.3, sockelFarbe: 0x9c9482, stock: [
			{ h: 2.9, mat: 'fach', ...H48, muster: 'strebe', sw: 0.2, tw: 0.13, rahmen: 0xb98a50, licht: 0.4, fen: { pos: [{ u: 5.5, b: 2.0, h: 1.25, sill: 0.95, spr: [4, 2], bank: 0xb98a50, rahmen: 0xb98a50 }] },
				eg: (W, v0, v1) => { tuer(W, 1.55, 1.05, 2.2, { farbe: 0xb0702e, stein: 0xb0702e, glas: false }); } },
			{ h: 2.2, mat: 'fach', ...H48, muster: 'strebe', sw: 0.18, rahmen: 0xb98a50, licht: 0.4, fen: { pos: [{ u: 2.4, b: 1.0, h: 1.0, sill: 0.45, spr: [2, 2], bank: 0xb98a50, rahmen: 0xb98a50 }, { u: 5.9, b: 1.05, h: 1.0, sill: 0.45, spr: [2, 2], bank: 0xb98a50, rahmen: 0xb98a50 }] } }],
			nach: (W, vs, ctx) => { gaubenAnWand(W.s, ctx.faces, W, [1.9, 5.6], { art: 'schlepp', b: 1.15, h: 0.95, hF: 1.3, wand: 0xb98a50, holz: 0xb98a50, dach: 'ziegel', dachFarbe: 0xc88a70, d: 1.1, rahmen: 0xb98a50 }); } },
		B: { sockel: 0.3, sockelFarbe: 0x9c9482, stock: [{ h: 2.9, mat: 'fach', ...H48, muster: 'strebe', fen: { n: 1, b: 1.0, h: 1.2, sill: 1.0 } }, { h: 2.2, mat: 'fach', ...H48, muster: 'strebe', fen: { n: 1, b: 0.9, h: 1.0, sill: 0.5 } }] },
		D: { sockel: 0.3, stock: [{ h: 2.9, mat: 'fach', ...H48, muster: 'x', fen: { n: 1, b: 1.0, h: 1.2, sill: 0.95 } }, { h: 2.2, mat: 'fach', ...H48, muster: 'x', fen: { n: 1, b: 0.9, h: 1.0, sill: 0.5 } }], fern: ['gefach', 0xf6f3ec] },
		E: { sockel: 0.3, stock: [{ h: 1, mat: 'fach', ...H48, muster: 'leer', fen: null }], fern: ['gefach', 0xf6f3ec] },
	},
	dach: { mat: 'ziegel', farbe: 0xe4a090, kamine: [0.5] },
};

// Balkon: Platte + Geländer (Staketen, Brett-Ausschnitt oder Eisen) über u0…u1 in Höhe v, Tiefe t
function balkon(W, u0, u1, v, t, farbe, art = 'staket', o = {}) {
	const F = W.F; if (W.klein) { F.box('farbe', u0, u1, v - 0.15, v + 1.0, 0, t, farbe); return; }
	F.box('balken', u0, u1, v - 0.16, v + 0.02, 0, t, o.platte ?? 0x5a3a2a);
	if (art === 'brett') F.box('farbe', u0, u1, v + 0.05, v + 0.95, t - 0.04, t, farbe);
	for (let x = u0 + 0.05; x < u1; x += art === 'brett' ? 0.24 : 0.14) F.quad('farbe', x - 0.025, x + 0.025, v + 0.02, v + 0.96, t - 0.02, farbe);
	F.box('farbe', u0, u1, v + 0.92, v + 1.0, t - 0.08, t, farbe); F.box('farbe', u0, u0 + 0.05, v + 0.02, v + 0.96, 0, t, farbe); F.box('farbe', u1 - 0.05, u1, v + 0.02, v + 0.96, 0, t, farbe);
	if (o.kragsteine !== false) for (let x = u0 + 0.6; x < u1 - 0.3; x += 1.4) F.box('balken', x - 0.05, x + 0.05, v - 0.5, v - 0.16, 0, t * 0.7, o.platte ?? 0x5a3a2a);
}
// Zinnenkranz (Backstein) oben auf einer Wand
function zinnen(W, v, farbe, h = 0.55) { const F = W.F; if (W.klein) return; const sp = W.span(v - 0.05); if (!sp) return; F.box('stein', sp[0] - 0.05, sp[1] + 0.05, v - 0.1, v + 0.12, 0, 0.35, farbe); for (let x = sp[0]; x < sp[1] - 0.3; x += 0.9) F.box('stein', x, x + 0.45, v + 0.12, v + 0.12 + h, 0.03, 0.29, farbe); }

// ---------- Nöschenröder Straße 43 (Hotel, Zierfachwerk): weißes Gefach, rotbraune Balken mit Rauten, grüne Holzbalkone, Wintergarten im EG, Zwerchhaus mit bunten Halbrund-Feldern ----------
// Foto: Commons „Nöschenröder Straße42 43 wernigerode märz2017 (27)“: Gefach weiß, Balken ≈ #5a2a24, Balkone grün (#3a6a48) mit Staketen, Dach rote Ziegel mit Zwerchhaus, Glasfront im EG mit rotbraunen Rahmen.
const NO = { holz: 0x5a2a24, gefach: 0xfaf8f0, sb: 0.12 };
SPEC.noesch43 = {
	q: 'foto',
	zu: (w, i, n, H, tm) => tm < 6 ? 'W' : (w.L >= 8 ? 'A' : 'B'),
	stile: {
		A: { sockel: 0.5, sockelFarbe: 0xa49a84, stock: [
			{ h: 3.4, mat: 'fach', ...NO, muster: 'x', rahmen: 0xfaf8f0, licht: 0.5, fen: { abst: 2.3, rand: 1.0, b: 0.9, h: 1.55, sill: 0.95, spr: [2, 3], bank: false } },
			{ h: 3.3, mat: 'fach', ...NO, muster: 'raute', bruest: 'x', rahmen: 0xfaf8f0, licht: 0.5, fen: { abst: 2.3, rand: 1.0, b: 0.9, h: 1.55, sill: 0.95, spr: [2, 3], bank: false }, eg: (W, v0, v1) => balkon(W, 1.0, W.L - 1.0, v0, 1.2, 0x3a6a48) },
			{ h: 3.2, mat: 'fach', ...NO, muster: 'raute', rahmen: 0xfaf8f0, licht: 0.5, fen: { abst: 2.3, rand: 1.0, b: 0.9, h: 1.5, sill: 0.9, spr: [2, 3], bank: false }, eg: (W, v0, v1) => balkon(W, W.L * 0.35, W.L * 0.65, v0, 1.0, 0x3a6a48) }],
			nach: (W, vs, ctx) => { gaubenAnWand(W.s, ctx.faces, W, [W.L / 2], { art: 'sattel', b: 3.0, hF: 2.4, ds: 1.4, d: 0.06, wand: 0xfaf8f0, holz: 0x5a2a24, dach: 'ziegel', dachFarbe: 0xe09a80, zeichne: (D, wg) => { for (const k of [-1, 1]) fen(wg, k * 0.75, 0.55, 0.8, 1.6, { rahmen: 0xfaf8f0, lit: 0.4, bank: false }); } }); } },
		B: { sockel: 0.5, sockelFarbe: 0xa49a84, stock: [{ h: 3.4, mat: 'fach', ...NO, muster: 'x', fen: { abst: 2.4, rand: 0.9, b: 0.9, h: 1.5, sill: 0.95 } }, { h: 3.3, mat: 'fach', ...NO, muster: 'raute', fen: { abst: 2.4, rand: 0.9, b: 0.9, h: 1.5, sill: 0.95 } }, { h: 3.2, mat: 'fach', ...NO, muster: 'x', fen: { abst: 2.4, rand: 0.9, b: 0.9, h: 1.5, sill: 0.9 } }], fern: ['gefach', 0xfaf8f0] },
		W: { sockel: 0.5, sockelFarbe: 0xa49a84, stock: [{ h: 1, mat: 'putz', gefach: 0xf2eee0, eg: (W, v0, v1) => { const n = Math.max(1, Math.floor((W.L - 0.6) / 1.6)); for (let i = 0; i < n; i++) schaufenster(W, 0.3 + i * (W.L - 0.6) / n, 0.3 + (i + 1) * (W.L - 0.6) / n - 0.05, 0.6, v1 - 0.45, { holz: 0x8a3a30, f: 0.08, feld: 3, oberlicht: 0.8, auslage: false }); } }] },
	},
	dach: { mat: 'ziegel', farbe: 0xe09a80, kamine: [0.3, 0.7] },
};

// ---------- Salzbergstraße 13 (Pension, Schweizerstil): Gneis-Sockel, braune Brettwand, zwei weiße Balkone mit Ausschnitt-Brettern, grüne Fensterrahmen, flaches Satteldach mit Zierbrettern ----------
// Foto: Commons „Salzbergstraße 13 (Wernigerode) Pension“: Holz ≈ #6a3e26, Balustrade cremeweiß mit Herz-/Rautenausschnitten, Fensterrahmen grün, Dach grau (Blech/Schiefer), Stein EG.
const SB = { gefach: 0x7a4a30 };
SPEC.salz13 = {
	q: 'foto',
	zu: (w, i, n, H, tm) => w.L >= 7 ? 'A' : 'D',
	stile: {
		A: { sockel: 0.3, sockelFarbe: 0x8a7a68, stock: [
			{ h: 2.9, mat: 'stein', gefach: 0x9a8a74, rahmen: 0x3f6a3f, licht: 0.4, fen: { abst: 3.0, rand: 1.5, b: 0.9, h: 1.3, sill: 0.8, spr: [2, 2], bank: false } },
			{ h: 3.0, mat: 'brett', ...SB, balken: false, rahmen: 0x3f6a3f, licht: 0.5, fen: { abst: 2.5, rand: 1.2, b: 0.85, h: 1.45, sill: 0.8, spr: [2, 2], bank: false }, eg: (W, v0, v1) => balkon(W, 0.4, W.L - 0.4, v0, 1.5, 0xf4efe0, 'brett') },
			{ h: 3.0, mat: 'brett', ...SB, balken: false, rahmen: 0x3f6a3f, licht: 0.5, fen: { abst: 2.5, rand: 1.2, b: 0.85, h: 1.45, sill: 0.8, spr: [2, 2], bank: false }, eg: (W, v0, v1) => balkon(W, 0.4, W.L - 0.4, v0, 1.5, 0xf4efe0, 'brett') }] },
		D: { sockel: 0.3, sockelFarbe: 0x8a7a68, stock: [{ h: 2.9, mat: 'stein', gefach: 0x9a8a74, fen: { abst: 3, rand: 1, b: 0.9, h: 1.3, sill: 0.8 } }, { h: 3.0, mat: 'brett', ...SB, balken: false, fen: { abst: 2.6, rand: 1.0, b: 0.85, h: 1.4, sill: 0.8 } }, { h: 3.0, mat: 'brett', ...SB, balken: false, fen: { abst: 2.6, rand: 1.0, b: 0.85, h: 1.4, sill: 0.8 } }], fern: ['brett', 0x7a4a30] },
	},
	dach: { mat: 'schiefer', farbe: 0xd8d8d8, kamine: [0.4] },
};

// ---------- Salzbergstraße 2 (Hotel): graugrünes Fachwerk mit dunklen Balken (Rauten/X), Schiefer-Turmhelm, rotes Ziegeldach, weiße Fenster ----------
// Foto: Commons „Salzbergstraße 2 (Wernigerode)“: Gefach ≈ #cdd8c4, Balken ≈ #353b37, Turm mit Brettern und Schieferhelm, Giebel mit Zierwerk, Erker, Ziegel rot.
const S2 = { holz: 0x353b37, gefach: 0xd5dfcc, sb: 0.12 };
SPEC.salz2 = {
	q: 'foto',
	zu: (w, i, n, H, tm) => tm < 5 ? 'D' : (w.L >= 4 ? 'A' : 'D'),
	stile: {
		A: { sockel: 0.8, sockelFarbe: 0x9a9484, stock: [
			{ h: 3.6, mat: 'fach', ...S2, muster: 'x', rahmen: 0xf4f1ea, licht: 0.5, fen: { abst: 2.3, rand: 0.9, b: 1.0, h: 1.6, sill: 0.9, spr: [2, 3], bank: false } },
			{ h: 3.3, mat: 'fach', ...S2, muster: 'raute', bruest: 'x', rahmen: 0xf4f1ea, licht: 0.5, krag: 0.1, ext: 0, fen: { abst: 2.3, rand: 0.9, b: 1.0, h: 1.55, sill: 0.9, spr: [2, 3], bank: false } },
			{ h: 3.2, mat: 'fach', ...S2, muster: 'x', rahmen: 0xf4f1ea, licht: 0.5, krag: 0.1, ext: 0, fen: { abst: 2.3, rand: 0.9, b: 0.95, h: 1.5, sill: 0.9, spr: [2, 3], bank: false } }] },
		D: { sockel: 0.6, sockelFarbe: 0x9a9484, stock: [{ h: 3.6, mat: 'fach', ...S2, muster: 'x', fen: { abst: 2.6, rand: 0.9, b: 0.95, h: 1.5, sill: 0.9 } }, { h: 3.3, mat: 'fach', ...S2, muster: 'x', fen: { abst: 2.6, rand: 0.9, b: 0.95, h: 1.5, sill: 0.9 } }, { h: 3.2, mat: 'fach', ...S2, muster: 'x', fen: { abst: 2.6, rand: 0.9, b: 0.95, h: 1.5, sill: 0.9 } }], fern: ['gefach', 0xd5dfcc] },
	},
	dach: { mat: 'ziegel', farbe: 0xd88a70, kamine: [0.3, 0.6] },
	nach: (sam, H, ctx) => { const hw = ctx.wands.filter(w => w.tmax > 15 && w.tmin > 6 || w.tmax > 17); if (!hw.length) return; let cx = 0, cz = 0; for (const w of hw) { cx += w.F.ox; cz += w.F.oz; } cx /= hw.length; cz /= hw.length; const top = Math.min(...hw.map(w => w.tmax)); let r = 0; for (const w of hw) r = Math.max(r, Math.hypot(w.F.ox - cx, w.F.oz - cz)); haube(sam, [cx, H.g + top - 0.2, cz], Math.max(1.3, Math.min(2.2, r * 1.05)), { art: 'spitz', mat: 'schiefer', h: 4.2, seg: 8 }); },
};

// ---------- Wilhelm-Raabe-Straße 18 (Holzvilla): cremeweiße Bretterwand, grüne Fensterfaschen, braune Schnitzbretter am Giebel, Balkon, Turm mit braunem Spitzhelm ----------
// Foto: Commons „Wilhelm-Raabe-Straße 18 (Wernigerode) 02“: Wand ≈ #efe8d4, Einfassungen grün (#6a8a48), Balken/Schnitzwerk braun (#5a3a2a), Dach dunkelbraunes Ziegel/Schindel, Turm links mit Fenstergruppe.
SPEC.raabe18 = {
	q: 'foto',
	zu: (w, i, n, H, tm) => w.L >= 4 ? 'A' : 'D',
	stile: {
		A: { sockel: 0.8, sockelFarbe: 0x8a8070, stock: [
			{ h: 3.4, mat: 'brett', gefach: 0xefe8d4, balken: false, rahmen: 0xf4f1ea, licht: 0.5, fen: { abst: 2.5, rand: 1.1, b: 0.95, h: 1.5, sill: 0.9, spr: [2, 3], bank: false, sturz: 0x6a8a48 } },
			{ h: 3.2, mat: 'brett', gefach: 0xefe8d4, balken: false, rahmen: 0xf4f1ea, licht: 0.5, fen: { abst: 2.5, rand: 1.1, b: 0.95, h: 1.5, sill: 0.9, spr: [2, 3], bank: false, sturz: 0x6a8a48 }, eg: (W, v0, v1) => { if (W.L > 8) balkon(W, W.L * 0.32, W.L * 0.68, v0, 1.3, 0xf4efe0, 'brett', { platte: 0x5a3a2a }); } }] },
		D: { sockel: 0.8, sockelFarbe: 0x8a8070, stock: [{ h: 3.4, mat: 'brett', gefach: 0xefe8d4, balken: false, fen: { abst: 2.6, rand: 0.9, b: 0.9, h: 1.4, sill: 0.9, sturz: 0x6a8a48 } }, { h: 3.2, mat: 'brett', gefach: 0xefe8d4, balken: false, fen: { abst: 2.6, rand: 0.9, b: 0.9, h: 1.4, sill: 0.9, sturz: 0x6a8a48 } }], fern: ['brett', 0xefe8d4] },
	},
	dach: { mat: 'ziegel', farbe: 0x8a6a58, kamine: [0.3, 0.7] },
};

// ---------- Wilhelm-Raabe-Straße 11 (neugotische Villa): weißer Putz, Backstein-Zierstreifen/Zinnen, Rundbogenfenster mit roten Backsteineinfassungen, Eisengeländer-Balkon ----------
// Foto: Commons „Wilhelm-Raabe-Straße 11 (Wernigerode)“: Putz weiß, Backstein ≈ #b0553a (Zinnenkranz, Ecklisenen, Fensterbögen), Fenster weiß, Balkon mit grauem Metallgeländer.
SPEC.raabe11 = {
	q: 'foto',
	zu: (w, i, n, H, tm) => w.L >= 3 ? (tm > 9.5 ? 'T' : 'A') : (tm > 9.5 ? 'T' : 'D'),
	stile: {
		A: { sockel: 0.6, sockelFarbe: 0xc4baa4, stock: [
			{ h: 3.6, mat: 'putz', gefach: 0xf6f3ec, rahmen: 0xf4f1ea, licht: 0.5, fen: { abst: 2.6, rand: 1.1, b: 0.95, h: 1.7, sill: 0.9, spr: [2, 2], form: 'bogen', bank: false, sturz: 0xa85a42 } },
			{ h: 3.5, mat: 'putz', gefach: 0xf6f3ec, rahmen: 0xf4f1ea, licht: 0.5, fen: { abst: 2.6, rand: 1.1, b: 0.95, h: 1.8, sill: 0.8, spr: [2, 2], form: 'bogen', bank: false, sturz: 0xa85a42 } },
			{ h: 0.3, mat: 'putz', gefach: 0xf6f3ec, eg: (W, v0, v1) => { zinnen(W, v1, 0xa85a42); if (!W.klein) { W.F.box('stein', 0, 0.45, 0, v1, 0, 0.1, 0xa85a42); W.F.box('stein', W.L - 0.45, W.L, 0, v1, 0, 0.1, 0xa85a42); } } }] },
		T: { sockel: 0.6, sockelFarbe: 0xc4baa4, stock: [{ h: 3.6, mat: 'putz', gefach: 0xf6f3ec, rahmen: 0xf4f1ea, licht: 0.5, fen: { abst: 2.6, rand: 1.0, b: 0.95, h: 1.7, sill: 0.9, spr: [2, 2], form: 'bogen', bank: false, sturz: 0xa85a42 } }, { h: 3.5, mat: 'putz', gefach: 0xf6f3ec, rahmen: 0xf4f1ea, licht: 0.5, fen: { abst: 2.6, rand: 1.0, b: 0.95, h: 1.8, sill: 0.8, spr: [2, 2], form: 'bogen', bank: false, sturz: 0xa85a42 } }, { h: 3.4, mat: 'putz', gefach: 0xf6f3ec, rahmen: 0xf4f1ea, licht: 0.5, fen: { abst: 2.6, rand: 1.0, b: 0.9, h: 1.7, sill: 0.8, spr: [2, 2], form: 'bogen', bank: false, sturz: 0xa85a42 } }, { h: 3.2, mat: 'putz', gefach: 0xf6f3ec, rahmen: 0xf4f1ea, licht: 0.5, fen: { abst: 2.6, rand: 1.0, b: 0.9, h: 1.5, sill: 0.8, form: 'bogen', bank: false, sturz: 0xa85a42 } }, { h: 0.3, mat: 'putz', gefach: 0xf6f3ec, eg: (W, v0, v1) => { zinnen(W, v1, 0xa85a42); } }] },
		D: { sockel: 0.6, sockelFarbe: 0xc4baa4, stock: [{ h: 3.6, mat: 'putz', gefach: 0xf6f3ec, fen: { abst: 2.6, rand: 1.0, b: 0.9, h: 1.6, sill: 0.9, form: 'bogen', sturz: 0xa85a42 } }, { h: 3.5, mat: 'putz', gefach: 0xf6f3ec, fen: { abst: 2.6, rand: 1.0, b: 0.9, h: 1.7, sill: 0.8, form: 'bogen', sturz: 0xa85a42 } }], fern: ['putz', 0xf6f3ec] },
	},
	dach: { mat: 'schiefer', farbe: 0xb8b8b8, kamine: [0.5] },
};

// ---------- Marktstraße 14 (früheres Postamt mit Uhrturm): ockerfarbener Rauputz, Granitsockel, Spitzbogenportal (grüne Türen), Uhrturm mit Walmdach, Schiefer, Giebel ----------
// Fotos: Commons „Marktstrasse 14 in Wernigerode (1)“, „Postamt Wernigerode“: Putz ≈ #d4aa6a, Sockel Granit grau, Fenster weiß mit grünlicher Einfassung, Uhr mit schwarzen Ziffern, Dach Schiefer.
function uhr(W, u, v, r) { const F = W.F; if (W.klein) { F.scheibe('putz', u, v, 0.05, r, 0.05, 0xeee6cc, 8); return; } F.box('eisen', u - r - 0.12, u + r + 0.12, v - r - 0.12, v + r + 0.12, 0, 0.07, 0x1c1c1e); F.scheibe('putz', u, v, 0.07, r, 0.06, 0xf2ead2, 24);
	for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; F.box('eisen', u + Math.sin(a) * r * 0.82 - 0.04, u + Math.sin(a) * r * 0.82 + 0.04, v + Math.cos(a) * r * 0.82 - 0.09, v + Math.cos(a) * r * 0.82 + 0.09, 0.12, 0.16, 0x1c1c1e); }
	F.strebe('eisen', u, v, u + r * 0.4, v + r * 0.5, 0.06, 0.04, 0.12, 0xffffff); F.strebe('eisen', u, v, u - r * 0.1, v + r * 0.7, 0.05, 0.04, 0.14, 0xffffff); }
const PO = { gefach: 0xd4aa6a };
SPEC.post14 = {
	q: 'foto',
	zu: (w, i, n, H, tm) => tm > 13 && w.L >= 3.5 ? 'T' : (tm < 6.5 ? 'C' : (w.L >= 8 ? 'A' : (w.L >= 3 ? 'B' : 'D'))),
	stile: {
		A: { sockel: 1.1, sockelFarbe: 0x8f8d86, stock: [
			{ h: 3.4, mat: 'putz', ...PO, rahmen: 0xf4f1ea, licht: 0.5, fen: { abst: 2.2, rand: 1.4, b: 1.1, h: 1.7, sill: 0.8, spr: [2, 3], bank: 0xbfb8a8, sturz: 0xbfb8a8 } },
			{ h: 3.4, mat: 'putz', ...PO, rahmen: 0xf4f1ea, licht: 0.5, fen: { abst: 2.2, rand: 1.4, b: 1.1, h: 1.7, sill: 0.8, spr: [2, 3], bank: 0xbfb8a8 } },
			{ h: 3.0, mat: 'putz', ...PO, rahmen: 0xf4f1ea, licht: 0.4, fen: { abst: 2.2, rand: 1.4, b: 0.9, h: 1.3, sill: 0.8, spr: [2, 2], bank: 0xbfb8a8 } }] },
		B: { sockel: 1.1, sockelFarbe: 0x8f8d86, stock: [{ h: 3.4, mat: 'putz', ...PO, fen: { abst: 2.4, rand: 0.9, b: 1.0, h: 1.6, sill: 0.8, bank: 0xbfb8a8 } }, { h: 3.4, mat: 'putz', ...PO, fen: { abst: 2.4, rand: 0.9, b: 1.0, h: 1.6, sill: 0.8, bank: 0xbfb8a8 } }, { h: 3.0, mat: 'putz', ...PO, fen: { abst: 2.4, rand: 0.9, b: 0.9, h: 1.3, sill: 0.8 } }] },
		C: { sockel: 1.1, sockelFarbe: 0x8f8d86, stock: [{ h: 1, mat: 'putz', ...PO, fen: { abst: 2.2, rand: 1.2, b: 1.1, h: 1.6, sill: 0.9, spr: [2, 3], bank: 0xbfb8a8 } }] },
		T: { sockel: 1.3, sockelFarbe: 0x8f8d86, stock: [{ h: 1, mat: 'putz', ...PO, rahmen: 0xf4f1ea, fen: { pos: [{ ur: 0.8, b: 0.55, h: 0.9, sill: 3.4 }, { ur: 0.8, b: 0.55, h: 0.9, sill: 7.0 }], bank: 0xbfb8a8 }, eg: (W, v0, v1) => { if (W.L > 4) { tuer(W, W.L / 2 - 0.7, 1.7, 3.2, { form: 'spitz', farbe: 0x2f6a45, stein: 0xa09c90 }); } uhr(W, W.L / 2, v1 - 2.6, 1.35); } }] },
		D: { sockel: 1.1, sockelFarbe: 0x8f8d86, stock: [{ h: 1, mat: 'putz', ...PO, fen: { abst: 2.6, rand: 0.9, b: 1.0, h: 1.6, sill: 1.0 } }], fern: ['putz', 0xd4aa6a] },
	},
	dach: { mat: 'schiefer', farbe: 0xffffff, kamine: [0.3, 0.7] },
};

// Eckquader (Sandstein) an beiden Wandenden
function eckquader(W, farbe, bis) { const F = W.F; if (W.klein) return; const h = bis ?? W.tmin; for (const u0 of [-0.0, W.L - 0.5]) for (let v = 0.4; v < h - 0.4; v += 0.7) F.box('stein', u0, u0 + 0.5, v, v + 0.34 + (Math.floor(v / 0.7) % 2) * 0.0, 0, 0.1 + (Math.floor(v / 0.7) % 2) * 0.04, farbe); }

// ---------- Lindenallee 27 (Erbprinzenpalais): gelber Putz, rotbraune Sandsteinbänder/-fenstereinfassungen, Granitsockel, Schieferdach, Giebel mit Schweifwerk ----------
// Foto: Commons „Lindenallee 27 (Wernigerode)“: Putz ≈ #e8d8a0, Sandstein ≈ #8a4a44, Schiefer, Rund- und Segmentbogenfenster, Erkertürmchen.
SPEC.lind27 = {
	q: 'foto', zu: (w, i, n, H, tm) => w.L >= 4 ? 'A' : 'D',
	stile: {
		A: { sockel: 1.4, sockelFarbe: 0x8d867a, stock: [
			{ h: 3.9, mat: 'putz', gefach: 0xe8d8a0, rahmen: 0xf0ece0, licht: 0.5, fen: { abst: 2.5, rand: 1.1, b: 1.0, h: 1.9, sill: 0.8, spr: [2, 3], form: 'bogen', bank: false, sturz: 0x8a4a44 }, eg: (W) => eckquader(W, 0x8a4a44) },
			{ h: 3.4, mat: 'putz', gefach: 0xe8d8a0, rahmen: 0xf0ece0, licht: 0.5, fen: { abst: 2.5, rand: 1.1, b: 0.95, h: 1.6, sill: 0.9, spr: [2, 3], bank: 0x8a4a44, sturz: 0x8a4a44 } },
			{ h: 3.2, mat: 'putz', gefach: 0xe8d8a0, rahmen: 0xf0ece0, licht: 0.4, fen: { abst: 2.5, rand: 1.1, b: 0.9, h: 1.4, sill: 0.8, spr: [2, 2], bank: 0x8a4a44, sturz: 0x8a4a44 } }] },
		D: { sockel: 1.4, sockelFarbe: 0x8d867a, stock: [{ h: 1, mat: 'putz', gefach: 0xe8d8a0, fen: { abst: 2.8, rand: 1.0, b: 0.95, h: 1.6, sill: 0.9, bank: 0x8a4a44 } }], fern: ['putz', 0xe8d8a0] },
	},
	dach: { mat: 'schiefer', farbe: 0xffffff, kamine: [0.3, 0.7] },
};

// ---------- Burgstraße 37 (Palais, Barock): hellgrauer Putz, gelbe Sandstein-Ecklisenen und Fenstereinfassungen, hohes Schiefer-Mansarddach mit Segmentgiebel-Gauben, Freitreppe ----------
// Foto: Commons „Burgstraße 37 (Wernigerode)“: Putz ≈ #ebe6d8, Sandstein ≈ #d8c4a0, Fenster braun, Sockel Sandstein, Balkon über dem Portal.
SPEC.burg37 = {
	q: 'foto', zu: (w, i, n, H, tm) => w.L >= 4 ? 'A' : 'D',
	stile: {
		A: { sockel: 1.6, sockelFarbe: 0xcdbf9c, stock: [
			{ h: 4.8, mat: 'putz', gefach: 0xebe6d8, rahmen: 0xa8703a, licht: 0.5, fen: { abst: 2.5, rand: 1.3, b: 1.0, h: 2.1, sill: 0.9, spr: [2, 3], bank: 0xd8c4a0, sturz: 0xd8c4a0 }, eg: (W) => eckquader(W, 0xd8c4a0) },
			{ h: 4.3, mat: 'putz', gefach: 0xebe6d8, rahmen: 0xa8703a, licht: 0.5, fen: { abst: 2.5, rand: 1.3, b: 1.0, h: 1.9, sill: 0.8, spr: [2, 3], bank: 0xd8c4a0, sturz: 0xd8c4a0 } }],
			nach: (W, vs, ctx) => { gaubenAnWand(W.s, ctx.faces, W, W.L > 12 ? [2.0, 4.5, 7.0, 9.5, 12, 14.5, 17].filter(u => u < W.L - 1.5) : [2.0, W.L / 2, W.L - 2.0], { art: 'sattel', b: 1.0, h: 1.3, hF: 1.8, ds: 0.4, wand: 0x5a6670, holz: 0x5a6670, dach: 'schiefer', d: 1.2, rahmen: 0xa8703a }); } },
		D: { sockel: 1.6, sockelFarbe: 0xcdbf9c, stock: [{ h: 4.8, mat: 'putz', gefach: 0xebe6d8, fen: { abst: 2.8, rand: 1.0, b: 1.0, h: 1.9, sill: 0.9, bank: 0xd8c4a0 } }, { h: 4.3, mat: 'putz', gefach: 0xebe6d8, fen: { abst: 2.8, rand: 1.0, b: 1.0, h: 1.8, sill: 0.8, bank: 0xd8c4a0 } }], fern: ['putz', 0xebe6d8] },
	},
	dach: { mat: 'schiefer', farbe: 0xffffff, kamine: [0.3, 0.7] },
};

// ---------- Albert-Bartels-Straße 9 (Eckhaus): cremefarbener EG-Putz, Obergeschosse dunkelbraunes Fachwerk mit cremefarbenem Gefach, Erker, braunes Ziegel-Walmdach ----------
// Foto: Commons „Albert-Bartels-Straße 9 (Wernigerode)“: Putz ≈ #eee4c0, Balken ≈ #4a3028, Ziegel braun, Eckerker mit Fenstergruppe.
const AB = { holz: 0x4a3028, gefach: 0xeee6d0 };
SPEC.abs9 = {
	q: 'foto', zu: (w, i, n, H, tm) => w.L >= 4 ? 'A' : 'D',
	stile: {
		A: { sockel: 0.9, sockelFarbe: 0xa8907c, stock: [
			{ h: 3.6, mat: 'putz', gefach: 0xeee4c0, rahmen: 0x7a4a34, licht: 0.5, fen: { abst: 2.2, rand: 1.0, b: 0.9, h: 1.9, sill: 0.8, spr: [2, 3], bank: 0xc8b898 } },
			{ h: 3.3, mat: 'fach', ...AB, muster: 'x', sb: 0.11, rahmen: 0x7a4a34, licht: 0.5, fen: { abst: 2.2, rand: 1.0, b: 0.9, h: 1.6, sill: 0.9, spr: [2, 3], bank: false } },
			{ h: 3.0, mat: 'fach', ...AB, muster: 'k', sb: 0.11, rahmen: 0x7a4a34, licht: 0.4, fen: { abst: 2.2, rand: 1.0, b: 0.9, h: 1.5, sill: 0.8, spr: [2, 3], bank: false } }] },
		D: { sockel: 0.9, sockelFarbe: 0xa8907c, stock: [{ h: 3.6, mat: 'putz', gefach: 0xeee4c0, fen: { abst: 2.6, rand: 0.9, b: 0.9, h: 1.6, sill: 0.9 } }, { h: 3.3, mat: 'fach', ...AB, muster: 'x', fen: { abst: 2.6, rand: 0.9, b: 0.9, h: 1.5, sill: 0.9 } }, { h: 3.0, mat: 'fach', ...AB, muster: 'k', fen: { abst: 2.6, rand: 0.9, b: 0.9, h: 1.5, sill: 0.8 } }], fern: ['putz', 0xeee6d0] },
	},
	dach: { mat: 'ziegel', farbe: 0x9a7a68, kamine: [0.5] },
};
