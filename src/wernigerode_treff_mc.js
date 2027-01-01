// Wernigerode, „Mc Donaldo’s“ am Dornbergsweg 38a (31.12.2026, Neubau 01.01.2027): das Gebäude. Alles draußen (Drive-in, Terrasse, Parkplatz, Schilder) steht in wernigerode_treff_mc_hof.js.
// Maße aus LoD2 (0003PAWd, 0003PAZ6) und dem amtlichen Luftbild, Gestalt nach Street View 2022 (nur angesehen): flache Mitte mit Technik, rundum schräger Ziegelrand, heller Sockel, Holztafeln, weißer
// schräger Rahmen mit goldenem Bogen über dem Eingang, brauner Café-Würfel an der Südost-Stirn (davor die Terrasse), dunkler Lagerbau mit Plakaten im Nordwesten, zwei Fenster der Autospur im Südwesten.
// Zeichen abgewandelt (anderer Name, Bogen selbst gezeichnet). Rahmen M: Ursprung (5672,35 / 12668,28), u längs der Halle nach SO, v quer nach SW (zur Fensterspur); Eingang an der NO-Seite (v < 0).
import { Ort, rahmen, hoeheMax, B_PFLASTER } from './wernigerode_treff_bau.js';
import { mcLeben } from './wernigerode_treff_leben_mc.js';
import { baueHof, balken, bogen, tisch, SITE, EINFAHRT, PLAETZE, BELEGT, TERRA } from './wernigerode_treff_mc_hof.js';

export const MX = 5672.35, MZ = 12668.28, MDREH = -46.2;
const ROT = 0xc8102e, RAHMEN = 0x3a2a20, HOLZ = 0x7d5038, SOCKEL = 0xd3d4d1, BRAUN = 0x68503f;
// Halle (Außenmaß der Wände), Café-Würfel, Lagerbau
const U0 = -12.9, U1 = 11.6, V0 = -7.6, V1 = 5.7, T = 0.3, WAND = 3.3, EU = 5.6;
const CAFE = { u0: 11.6, u1: 17.5, v0: -2.9, v1: 5.5, h: 4.75, tv: 0.6 }, LAGER = { u0: -20, u1: -12.9, v0: -5.7, v1: 6.0, h: 2.85 };
const PLATZ = [['saeule', -7.8, 1.15, 'zahlen'], ['fenster', 2.5, 0.85, 'ausgabe']];

// Lage in Grad für ein Auto, das im Rahmen in Richtung d (Grad von +u nach +v) steht
const autoDreh = d => { const a = d * Math.PI / 180, r = -MDREH * Math.PI / 180, x = Math.cos(a) * Math.cos(r) - Math.sin(a) * Math.sin(r), z = Math.cos(a) * Math.sin(r) + Math.sin(a) * Math.cos(r); return Math.atan2(x, z) * 180 / Math.PI; };
export function vorabMc() {
	const F = rahmen(MX, MZ, MDREH), farben = [0x2c2e31, 0x3a3d41, 0x1f3a6e, 0xe8e9ea, 0xd8d8d6, 0xeceded, 0x8d9095, 0xa81c17, 0xe8e9ea, 0x5a6f55, 0xd8d8d6];
	const autos = BELEGT.map((n, k) => { const [u, v, d] = PLAETZE[n], [x, z] = F(u, v), art = k % 3; return { x, z, dreh: autoDreh(d + (k % 2 ? 1.5 : -1.5)), l: art === 0 ? 475 : 440, b: 180, form: art === 0 ? 2 : art === 1 ? 0 : 1, f: farben[k % farben.length] }; });
	const frei = SITE.map(([u, v]) => { const m = [0, -3], dx = u - m[0], dz = v - m[1], L = Math.hypot(dx, dz); return F(u + dx / L * 0.5, v + dz / L * 0.5); });
	return { frei: [frei, EINFAHRT.map(([u, v]) => F(u, v))], autos, zaun: [SITE.map(([u, v]) => { const L = Math.hypot(u, v + 3); return F(u + u / L * 3.5, v + (v + 3) / L * 3.5); })] };
}
// Bau in vier Schritten (je Bild einer), damit beim Ankommen nichts ruckt
export function baueMc(Z) {
	const g = Math.round((hoeheMax(Z.hy, MX, MZ, MDREH, LAGER.u0, CAFE.u1, V0, V1, 8) - 0.05) * 100) / 100, M = new Ort(Z, 'mc', MX, MZ, MDREH, g), info = { M, g, parkplaetze: [], theke: [], kioske: [], fenster: [], tueren: [], saeule: null };
	Z.mc = info; return [() => baueHof(M, Z, info), () => { haus(M, Z, info); dach(M, Z, info); }, () => { innen(M, Z, info); cafe(M, Z, info); }, () => mcLeben(Z, M, info)];
}

// ---------------------------------------------------------------- Wandfelder
// längs u (achse 'u', fest = v der Außenseite, n = Blick nach außen ±v) oder längs v (achse 'v', fest = u)
function wand(M, achse, fest, n, a, b, art, o = {}) {
	const mitte = fest - n * T / 2, L = b - a, m = (a + b) / 2, ob = o.oben ?? WAND;
	const k = (mat, s, quer, y0, laenge, dick, h, f, e) => achse === 'u' ? M.kasten(mat, s, quer, y0, laenge, dick, h, f, 0, e) : M.kasten(mat, quer, s, y0, dick, laenge, h, f, 0, e);
	const glas = (y0, y1) => { for (const q of [0.06, -0.06]) achse === 'u' ? M.wand('glasN', mitte + q * n, a + 0.06, b - 0.06, y0, y1, q > 0 ? n : -n) : M.stirn('glasN', mitte + q * n, a + 0.06, b - 0.06, y0, y1, q > 0 ? n : -n); };
	const sims = y => k('farbe', m, fest + n * 0.01, y, L, 0.05, 0.05, 0xb7b9b6);
	if (art === 'putz') { k('farbe', m, mitte, 0, L, T, ob, o.farbe ?? BRAUN, { sperre: true }); return; }
	if (art === 'holz') {
		k('farbe', m, mitte, 0, L, T, 0.9, SOCKEL, { sperre: 3 }); k('farbe', m, mitte, 0.9, L, T, ob - 0.9, HOLZ); sims(0.9);
		for (let y = 1.42; y < ob - 0.1; y += 0.52) k('farbe', m, fest + n * 0.005, y, L, 0.02, 0.025, 0x4a2818); for (let y = 0.3; y < 0.9; y += 0.3) k('farbe', m, fest + n * 0.004, y, L, 0.02, 0.012, 0xa9aba8); return;
	}
	const y0 = o.y0 ?? 0.9, y1 = o.y1 ?? 2.75, t = o.teilung ?? 1.3, c = Math.max(1, Math.round(L / t));
	if (y0 > 0) { k('farbe', m, mitte, 0, L, T, y0, o.sockel ?? SOCKEL, { sperre: 3 }); sims(y0 - 0.02); } else M.sperrStrecke(...(achse === 'u' ? [a, mitte, b, mitte] : [mitte, a, mitte, b]), 0.08, 3);
	k('farbe', m, mitte, y1, L, T, ob - y1, o.farbe ?? HOLZ); glas(y0, y1);
	for (let i = 0; i <= c; i++) k('farbe', a + 0.04 + (L - 0.08) * i / c, mitte, y0, 0.08, 0.14, y1 - y0, RAHMEN); k('farbe', m, mitte, y1 - 0.08, L, 0.14, 0.08, RAHMEN); k('farbe', m, mitte, y0, L, 0.14, 0.07, RAHMEN);
}

// ---------------------------------------------------------------- Gebäude
function haus(M, Z, info) {
	// Sockelplatten bis unter das Gelände
	for (const [a, b, c, d] of [[U0, U1, V0, V1], [CAFE.u0, CAFE.u1, CAFE.v0, CAFE.v1], [LAGER.u0, LAGER.u1, LAGER.v0, LAGER.v1]]) M.kasten('farbe', (a + b) / 2, (c + d) / 2, -0.55, b - a, d - c, 0.6, 0x8b8d8b);
	// ---- Nordostseite von der Café-Ecke nach Nordwesten: Eckfenster, Holz, Eingang, Holz mit Schaukasten, Fenster
	for (const [a, b, art] of [[7.9, U1, 'glas'], [EU + 0.95, 7.9, 'holz'], [-1.2, EU - 0.95, 'holz'], [-5.6, -1.2, 'glas'], [-6.9, -5.6, 'holz'], [-10.9, -6.9, 'glas'], [U0, -10.9, 'holz']]) wand(M, 'u', V0, -1, a, b, art);
	M.kasten('farbe', EU, V0 + T / 2, 2.55, 1.9, T, WAND - 2.55, HOLZ); for (const s of [-1, 1]) M.kasten('farbe', EU + s * 0.93, V0 + T / 2, 0, 0.09, 0.34, 2.55, RAHMEN); M.kasten('farbe', EU, V0 + T / 2, 2.48, 1.9, 0.34, 0.1, RAHMEN);
	info.tueren.push({ achse: 'u', u: EU, v: V0 + T + 0.06 }); info.tuer = { u: EU, v: V0 - 0.3 };
	// Schaukasten, Plakat, Öffnungszeiten neben dem Eingang
	M.kasten('farbe', 3.7, V0 - 0.05, 0.75, 1.0, 0.1, 1.6, 0x1c1e21); M.schild('menue', 3.7, V0 - 0.11, 1.45, 0.88, 0.8, -1); M.schild('mcOeffnung', 3.7, V0 - 0.11, 0.85, 0.88, 0.5, -1);
	M.kasten('farbe', 1.4, V0 - 0.03, 1.0, 1.3, 0.06, 1.22, 0x1c1e21); M.schild('plakat2', 1.4, V0 - 0.07, 1.04, 1.21, 1.13, -1);
	// ---- Südostseite: Eckfenster bis zum Café, Durchgang ins Café
	wand(M, 'v', U1, 1, V0 + T, CAFE.v0 - 0.3, 'glas'); wand(M, 'v', U1, 1, CAFE.v0 - 0.3, -1.8, 'putz'); wand(M, 'v', U1, 1, 2.2, V1, 'putz'); M.kasten('farbe', U1 - T / 2, 0.2, 2.6, T, 4.0, WAND - 2.6, BRAUN);
	// ---- Südwestseite (Autospur): zwei Erker mit Schiebefenstern, dazwischen Holz und Küchenfenster
	for (const [a, b, art] of [[U0, -9.2, 'holz'], [-6.4, -3.4, 'holz'], [-3.4, -1.0, 'glas'], [-1.0, 1.1, 'holz'], [3.9, 7.2, 'holz'], [7.2, 9.4, 'glas'], [9.4, U1, 'holz']]) wand(M, 'u', V1, 1, a, b, art, art === 'glas' ? { y0: 1.5, y1: 2.6 } : {});
	for (const [, u, tief, name] of PLATZ) {
		const v = V1 + tief, mv = V1 - T / 2 + (tief + T / 2) / 2, tt = tief + T / 2;
		M.kasten('farbe', u, v - 0.1, 0, 2.8, 0.2, 1.0, SOCKEL, 0, { sperre: 3 }); M.kasten('farbe', u, v - 0.1, 2.25, 2.8, 0.2, 0.65, RAHMEN); for (const s of [-1, 1]) { M.kasten('farbe', u + s * 1.3, mv, 0, 0.2, tt, 2.9, HOLZ, 0, { sperre: 3 }); M.kasten('farbe', u + s * 1.0, v - 0.1, 1.0, 0.45, 0.2, 1.25, HOLZ); }
		M.wand('glasN', v - 0.06, u - 0.8, u + 0.1, 1.0, 2.25, 1); M.kasten('farbe', u + 0.1, v - 0.07, 1.0, 0.06, 0.1, 1.25, RAHMEN); M.kasten('farbe', u - 0.79, v - 0.07, 1.0, 0.06, 0.1, 1.25, RAHMEN); M.kasten('farbe', u + 0.79, v - 0.07, 1.0, 0.06, 0.1, 1.25, RAHMEN);      // rechte Hälfte offen: Ausgabe
		M.kasten('farbe', u, V1 - T / 2, 2.7, 2.9, T, WAND - 2.7, HOLZ); M.kasten('farbe', u, v + 0.1, 0.97, 1.7, 0.4, 0.05, 0xb4b9bd); M.platte('innen', u - 1.3, u + 1.3, V1 - T, v, 2.7, false, 0xe8e4dc, 1); M.platte('innen', u - 1.3, u + 1.3, V1 - T, v, 0.12, true, 0xbdbdb8, 1);
		M.kasten('leucht', u, v + 0.02, 2.36, 2.3, 0.04, 0.42, 0xf7f1e2); M.schild(name, u, v + 0.05, 2.37, 2.2, 0.4, 1);
		const [x, z] = M.xz(u + 0.3, 9.0); info.fenster.push({ name, u: u + 0.3, v: 9.0, x, z });
		if (name === 'ausgabe') { M.kasten('farbe', u, V1 + 0.95, 2.9, 2.9, 2.2, 0.16, 0xf3f4f2); } else M.kasten('farbe', u, V1 + tief / 2 + 0.1, 2.9, 2.9, tief + 0.3, 0.12, 0x5a5e62);
	}
	M.kasten('farbe', U0 + T / 2, (V0 + V1) / 2, 0, T, V1 - V0, WAND, 0x55585b, 0, { sperre: true });
	// ---- Lagerbau im Nordwesten: dunkles Stehfalzblech, heller Blechrand, drei große Plakate und Leuchttafel zur Zufahrt
	const L = LAGER, lu = (L.u0 + L.u1) / 2, lv = (L.v0 + L.v1) / 2; M.kasten('farbe', lu, lv, 0, L.u1 - L.u0, L.v1 - L.v0, L.h, 0x4b4f52, 0, { sperre: true }); M.kasten('farbe', lu - 0.35, lv, L.h, L.u1 - L.u0 + 0.0, L.v1 - L.v0 + 0.5, 0.24, 0xdfe1e0);
	for (let v = L.v0 + 0.25; v < L.v1; v += 0.5) { M.kasten('farbe', L.u0 - 0.015, v, 0.1, 0.04, 0.06, L.h - 0.1, 0x3b3f42); M.kasten('farbe', L.u0 - 0.37, v, L.h + 0.01, 0.03, 0.2, 0.22, 0xc6c9c8); } for (let u = L.u0 + 0.25; u < L.u1 - 0.2; u += 0.5) for (const v of [L.v0 - 0.015, L.v1 + 0.015]) M.kasten('farbe', u, v, 0.1, 0.06, 0.04, L.h - 0.1, 0x3b3f42);
	M.kasten('farbe', L.u0 - 0.05, -2.1, 0.55, 0.08, 6.5, 2.0, 0xf1efe8); [-4.15, -2.1, -0.05].forEach((v, i) => M.schild('plakat' + (i + 1), L.u0 - 0.1, v, 0.62, 2.0, 1.86, -2));
	M.kasten('farbe', L.u0 - 0.06, 4.4, 0.45, 0.12, 1.9, 1.9, 0x1c1e21); M.kasten('leucht', L.u0 - 0.13, 4.4, 0.52, 0.02, 1.78, 1.76, 0xf4f1e8); M.schild('menue', L.u0 - 0.15, 4.4, 0.95, 1.7, 1.2, -2);
	M.kasten('farbe', (L.u0 + L.u1) / 2, L.v0 - 0.02, 0.05, 1.1, 0.06, 2.1, 0x7b8185); M.kasten('farbe', (L.u0 + L.u1) / 2 + 0.4, L.v0 - 0.07, 1.05, 0.04, 0.06, 0.16, 0xd9dcde);
	info.wing = L;
}

// ---------------------------------------------------------------- Dach: Ziegelrand rundum, flache Mitte mit Technik, weißer Rahmen über dem Eingang, Schriftzüge
function dach(M, Z, info) {
	const R = (o, y) => [U0 - o, U1 + o, V0 - o, V1 + o, y], ringe = [R(0.75, 2.95), R(0.05, 3.42), R(-1.2, 5.05)];
	for (let i = 0; i < 2; i++) {
		const [a, b, c, d, y] = ringe[i], [A, B, C, D, Y] = ringe[i + 1], q = Math.hypot(A - a, Y - y), s0 = i * 0.84, s1 = s0 + q, t = 'dachziegel';
		M.vier(t, [a, c, y], [b, c, y], [B, C, Y], [A, C, Y], [a, s0], [b, s0], [B, s1], [A, s1]); M.vier(t, [b, d, y], [a, d, y], [A, D, Y], [B, D, Y], [-b, s0], [-a, s0], [-A, s1], [-B, s1]);
		M.vier(t, [a, d, y], [a, c, y], [A, C, Y], [A, D, Y], [-d, s0], [-c, s0], [-C, s1], [-D, s1]); M.vier(t, [b, c, y], [b, d, y], [B, D, Y], [B, C, Y], [c, s0], [d, s0], [D, s1], [C, s1]);
	}
	for (const [i, j] of [[0, 2], [1, 2], [1, 3], [0, 3]]) M.M.band('farbe', ringe.map(r => M.p(r[i], r[j], r[4])), [[-0.14, -0.03], [-0.07, 0.07], [0.07, 0.07], [0.14, -0.03]], 0x2e3236, false, 1);   // Gratziegel
	const [a, b, c, d, y] = ringe[0]; for (const [u, v, l, br] of [[(a + b) / 2, c, b - a, 0.08], [(a + b) / 2, d, b - a, 0.08], [a, (c + d) / 2, 0.08, d - c], [b, (c + d) / 2, 0.08, d - c]]) M.kasten('farbe', u, v, y - 0.17, l, br, 0.17, 0x33363a);      // Traufe mit Rinne
	M.platte('innen', a, b, c, V0 + 0.01, y - 0.14, false, 0x8a8c8a, 1); M.platte('innen', a, b, V1 - 0.01, d, y - 0.14, false, 0x8a8c8a, 1); M.platte('innen', a, U0 + 0.01, c, d, y - 0.14, false, 0x8a8c8a, 1); M.platte('innen', U1 - 0.01, b, c, CAFE.v0, y - 0.14, false, 0x8a8c8a, 1);   // Unterseite des Überstands
	// Attika aus hellem Blech und flache Mitte
	const [e, f, g, h, Y] = ringe[2], w = 0.32, yb = 4.55; for (const [u, v, l, br] of [[(e + f) / 2, g + w / 2, f - e, w], [(e + f) / 2, h - w / 2, f - e, w], [e + w / 2, (g + h) / 2, w, h - g], [f - w / 2, (g + h) / 2, w, h - g]]) M.kasten('farbe', u, v, yb - 0.1, l, br, Y - yb + 0.13, 0xb3b8ba);
	M.platte('gehweg', e + w, f - w, g + w, h - w, yb, true, 0x6b7074, 2);
	// Technik: helle Lüftungsgeräte, Dachlicht über dem Gastraum, Abluftrohre, Leitungen
	for (const [u, v, l, br, hh, far] of [[0.9, 1.0, 1.9, 2.6, 1.0, 0xeceeed], [6.1, -2.8, 2.1, 2.6, 0.55, 0xf1f3f2], [-2.6, 3.4, 4.1, 1.2, 0.75, 0xe4e6e5], [-9.5, 3.8, 1.2, 1.0, 0.7, 0xe4e6e5], [-8.0, 3.8, 1.0, 1.0, 0.7, 0xe4e6e5], [-9.0, 0.6, 1.8, 0.8, 0.4, 0xaeb3b5], [-4.0, -1.0, 1.0, 1.0, 0.9, 0xaeb3b5]]) { M.kasten('farbe', u, v, yb, l, br, hh, far); M.kasten('farbe', u, v, yb + hh, l + 0.08, br + 0.08, 0.05, 0xc6cacb); if (hh > 0.6) for (let k = 0; k < 4; k++) M.kasten('farbe', u, v - br / 2 - 0.01, yb + 0.15 + k * 0.13, l * 0.8, 0.03, 0.05, 0x8d9296); }
	M.zyl('metall', 3.0, -1.6, yb, 0.11, 0.11, 2.3, 0x9aa0a4, 10); M.zyl('metall', 3.0, -1.6, yb + 2.3, 0.17, 0.17, 0.1, 0x8d9296, 10); for (const [u, v] of [[-3.5, -3.2], [-6.8, 2.0], [8.4, 2.6]]) { M.zyl('farbe', u, v, yb, 0.16, 0.16, 0.5, 0x9aa0a4, 8); M.zyl('farbe', u, v, yb + 0.5, 0.24, 0.1, 0.16, 0x7b8185, 8); }
	M.rohr('farbe', -4.6, 2.3, yb + 0.15, 0.06, 7.0, 'u', 0xc6cacb, 6);
	// Café: brauner Würfel mit Blechrand und dunklem Rippendach; greift über den Ziegelrand bis an die flache Mitte
	const C = CAFE, cu = (10.5 + C.u1) / 2, cv = (C.v0 + C.v1) / 2; M.kasten('farbe', (10.5 + C.u0) / 2, cv, WAND, C.u0 - 10.5, C.v1 - C.v0, C.h - WAND, BRAUN); M.kasten('farbe', cu, cv, C.h, C.u1 - 10.5 + 0.1, C.v1 - C.v0 + 0.1, 0.1, 0x4a4540);
	M.kasten('farbe', cu, cv, C.h + 0.06, C.u1 - 10.5 - 0.3, C.v1 - C.v0 - 0.3, 0.07, 0x5b6468); for (let v = C.v0 + 0.5; v < C.v1 - 0.3; v += 0.55) M.kasten('farbe', cu, v, C.h + 0.1, C.u1 - 10.5 - 0.4, 0.06, 0.06, 0x495156); M.kasten('metall', 11.2, 3.8, C.h + 0.1, 0.5, 1.0, 0.7, 0xdfe2e3);
	// weißer, nach hinten geneigter Rahmen über dem Eingang, darin der goldene Bogen
	{ const u = EU + 0.25, W = 1.3, un = [V0 - 1.15, 2.85], ob = [V0 + 1.1, 5.75], dv = ob[0] - un[0], dy = ob[1] - un[1], Lg = Math.hypot(dv, dy), N = [0, dy / Lg * 0.16, -dv / Lg * 0.16], S = [0, dv / Lg * 0.17, dy / Lg * 0.17], wf = 0xf2f4f3;
		for (const s of [-1, 1]) balken(M, 'farbe', [u + s * W, un[0], un[1]], [u + s * W, ob[0], ob[1]], [0.17, 0, 0], N, wf); for (const [v, yy] of [un, ob]) balken(M, 'farbe', [u - W - 0.17, v, yy], [u + W + 0.17, v, yy], S, N, wf);
		for (const s of [-1, 1]) balken(M, 'leucht', [u + s * (W - 0.19), un[0] + 0.1, un[1] + 0.2], [u + s * (W - 0.19), ob[0] - 0.1, ob[1] - 0.2], [0.012, 0, 0], N.map(q => q * 0.5), 0xfff4dc);
		bogen(M, u, V0 - 0.55, 3.5, 1.45, 1.15, 0.2); M.kasten('farbe', u, V0 - 0.5, 3.42, 1.9, 0.12, 0.08, 0x33363a); }
	// Schriftzüge: weiß auf dem Ziegelrand (NO rechts neben dem Rahmen, NW zur Zufahrt)
	M.kasten('farbe', 0.9, V0 - 0.28, 3.42, 5.6, 0.08, 0.06, 0x33363a); M.schild('mcWeiss', 0.9, V0 - 0.36, 3.46, 5.4, 0.8, -1); for (const u of [-1.5, 0.9, 3.3]) M.kasten('farbe', u, V0 - 0.1, 3.5, 0.05, 0.4, 0.05, 0x33363a);
	M.kasten('farbe', U0 - 0.28, -1.0, 3.86, 0.08, 5.6, 0.06, 0x33363a); M.schild('mcWeiss', U0 - 0.36, -1.0, 3.9, 5.4, 0.8, -2); for (const v of [-3.4, -1.0, 1.4]) M.kasten('farbe', U0 + 0.15, v, 3.88, 0.9, 0.05, 0.05, 0x33363a);
	// Café-Zeichen: Schriftzug auf der NO-Wand, goldener Bogen an der Stirn
	M.schild('mcCafeW', 14.7, C.v0 - 0.03, 3.05, 2.9, 1.15, -1); bogen(M, C.u1 + 0.1, C.v0 + 0.95, 3.0, 1.05, 1.05, 0.16, 90); for (const u of [13.2, 16.3]) { M.kasten('farbe', u, C.v0 - 0.14, 2.72, 0.12, 0.28, 0.07, 0x2b2d2f); M.kasten('leucht', u, C.v0 - 0.2, 2.79, 0.08, 0.1, 0.02, 0xfff0d0); }
	// Leuchten unter der Traufe (nachts)
	for (let u = -11.5; u <= 11; u += 2.5) { if (Math.abs(u - EU) < 1.2) continue; M.kasten('leucht', u, V0 - 0.45, 2.77, 0.5, 0.12, 0.04, 0xffd9a0); } for (const u of [-10.5, -5, 0, 5.5, 9.5]) M.kasten('leucht', u, V1 + 0.45, 2.77, 0.5, 0.12, 0.04, 0xfff0d8);
	for (const [u, v, s] of [[EU, V0 - 1.2, 11], [-6, V0 - 1.0, 8], [-7.8, 8.2, 9], [2.5, 8.2, 11]]) { const [x, z] = M.xz(u, v); Z.lichter.push({ x, y: M.g + 2.9, z, staerke: s, farbe: 0xffe2b8, weit: 11 }); }
}

// ---------------------------------------------------------------- Gastraum und Küche
function innen(M, Z, info) {
	const u0 = U0 + T, u1 = U1 - T, v0 = V0 + T, v1 = V1 - T, KL = Z.klein, XZ = (u, v) => M.xz(u, v), decke = 3.15;
	M.platte('innen', u0 - 0.1, u1 + 0.4, v0 - 0.1, v1 + 0.1, decke, false, 0xe8e4dc, 1); M.platte('innen', u0, u1, v0, v1, 0.12, true, 0xc4c5c0, 1.6);
	M.platte('gehweg', u0, u1, v0, v1, 0.128, true, 0xe2ddd2, 2.0); M.platte('gehweg', u0 + 3.8, 3.4, v0, v0 + 3.0, 0.131, true, 0xa87848, 1.6);                       // Fliesen, am Fenster Holzdielen
	M.wand('innen', v1 - 0.01, u0, -9.1, 0.02, decke, -1, 0xb9bcb8, 1.5); M.wand('innen', v1 - 0.01, -6.5, 1.2, 0.02, 1.5, -1, 0xb9bcb8, 1.5); M.wand('innen', v1 - 0.01, 3.8, u1, 0.02, 1.5, -1, 0xb9bcb8, 1.5); M.stirn('innen', u0 + 0.01, v0, v1, 0.02, decke, 1, 0xd9cdb8, 1.5);
	// Theke: Tresen, Kassen, Menütafeln darüber; dahinter Küchenzeile und der Gang zu den beiden Autofenstern
	M.kasten('lack', 3.0, 1.9, 0.03, 12.0, 0.9, 1.0, 0x7a2a22, 0, { sperre: 1.1 }); M.kasten('farbe', 3.0, 1.9, 1.03, 12.2, 1.05, 0.06, 0xdedbd4); for (const u of [-1.5, 1.8, 5.0]) { M.kasten('farbe', u, 1.9, 1.09, 0.45, 0.35, 0.35, 0x1a1c1e); M.kasten('leucht', u, 2.09, 1.17, 0.36, 0.02, 0.22, 0xcfe0f0); }
	M.kasten('metall', 2.0, 3.9, 0.03, 10.0, 0.9, 1.0, 0xc9ced2, 0, { sperre: 1.2 }); M.kasten('metall', 2.0, 4.2, 1.03, 9.0, 0.3, 1.0, 0xb4b9bd);
	M.kasten('farbe', 2.9, 3.36, 1.98, 12.2, 0.08, 1.14, 0x1a1512); for (const u of [-1.7, 1.35, 4.4, 7.45]) M.schild('menue', u, 3.31, 2.02, 2.1, 1.05, -1); M.kasten('leucht', 3, 3.0, 3.08, 11, 0.4, 0.05, 0xfff2d6);
	M.kasten('leucht', 3.0, 3.8, 1.65, 4.2, 0.4, 0.04, 0xff9a30); M.kasten('metall', 3.0, 3.8, 1.1, 4.4, 0.55, 0.06, 0xb4b9bd);                                  // Wärmeregal
	for (const u of [7.5, 8.5, 9.5]) { M.kasten('metall', u, 3.9, 0.03, 0.9, 0.7, 0.95, 0xaab0b5, 0, { sperre: 1 }); M.kasten('farbe', u, 3.9, 0.98, 0.7, 0.5, 0.05, 0x2a2d31); }   // Fritteusen
	// Zwischenwand zur Küche links der Theke, mit Türen „WC“ und Küche
	M.kasten('farbe', (u0 - 3.1) / 2, 1.5, 0, -3.1 - u0, 0.14, decke, 0xc9b594, 0, { sperre: true }); for (const u of [-11.3, -9.9]) { M.kasten('farbe', u, 1.42, 0.12, 0.95, 0.04, 2.1, 0x6a4030); M.kasten('metall', u + 0.35, 1.38, 1.1, 0.12, 0.05, 0.04, 0xc9ced2); M.schild('wc', u, 1.39, 1.6, 0.3, 0.3, -1); }
	M.kasten('farbe', -5.7, 1.41, 0.95, 3.6, 0.03, 1.5, 0x7a4634); M.schild('mcCafeW', -5.7, 1.38, 1.2, 2.6, 0.95, -1);
	// Kioske rechts des Wegs vom Eingang zur Theke
	for (const u of [8.0, 9.6]) { M.kasten('lack', u, -1.5, 0.03, 0.8, 0.45, 1.75, ROT, 0, { sperre: 1.8 }); M.kasten('farbe', u, -1.74, 1.02, 0.66, 0.04, 0.84, 0x15191c); M.schild('kiosk', u, -1.77, 1.05, 0.58, 0.77, -1); info.kioske.push({ u, v: -2.1 }); }
	// Sitzbänke am Fenster mit Tischen davor, zweite Tischreihe, Hochtische im Eckfenster
	const [bx, bz] = M.r(0, 1), blick = Math.atan2(bx, bz);
	for (const u of [-7.7, -4.3, -0.9, 2.4]) { M.kasten('lack', u, v0 + 0.36, 0.03, 2.4, 0.55, 0.45, 0x7a2a22); M.kasten('lack', u, v0 + 0.12, 0.03, 2.4, 0.16, 0.95, 0x7a2a22); for (const du of [-0.5, 0.5]) { const [x, z] = XZ(u + du, v0 + 0.4); Z.sitze.push({ x, y: M.g + 0.48, z, richtung: blick, art: 'bank' }); } tisch(M, Z, u, v0 + 1.25, false, 0.1, [1]); }
	for (const [u, v] of [[-6.5, -2.8], [-3.2, -2.8], [0.2, -2.8], [-6.0, -0.2], [3.3, -2.8]]) tisch(M, Z, u, v, false, 0.1);
	for (const [u, v] of [[8.3, -6.3], [10.2, -6.3], [10.3, -4.2]]) { M.zyl('metall', u, v, 0.12, 0.04, 0.04, 1.0, 0x2a2d31, 8); M.zyl('lack', u, v, 1.12, 0.35, 0.35, 0.04, 0x7a2a22, 14); M.zyl('farbe', u, v, 0.12, 0.22, 0.22, 0.03, 0x2a2d31, 10); for (const [du, dv] of [[0.55, 0.4], [-0.55, -0.4]]) { M.zyl('metall', u + du, v + dv, 0.12, 0.03, 0.03, 0.62, 0x2a2d31, 6); M.zyl('lack', u + du, v + dv, 0.74, 0.17, 0.17, 0.04, ROT, 8); } }
	// Kinderecke an der Nordwestwand: Spielwand, weicher Boden, Bausteine
	M.stirn('farbe', u0 + 0.03, v0 + 0.3, v0 + 4.4, 0.13, 2.8, 1, 0x1b6b3a); M.schild('spielwand', u0 + 0.06, v0 + 2.35, 0.6, 3.8, 1.9, 2); M.platte('fallschutz', u0, u0 + 3.5, v0, v0 + 4.8, 0.135, true, 0x8a9a8a, 2); M.kasten('lack', u0 + 3.5, v0 + 1.6, 0.12, 0.08, 3.2, 0.3, ROT);
	for (let i = 0; i < 9; i++) M.kugel('farbe', u0 + 0.14, v0 + 0.8 + (i % 3) * 1.2, 0.7 + Math.floor(i / 3) * 0.6, 0.12, [0xffc72c, ROT, 0x3a8f4a, 0x4a6fb0][i % 4], 6);
	for (let i = 0; i < 6; i++) M.kasten('lack', u0 + 1.0 + (i % 3) * 0.55, v0 + 0.6 + Math.floor(i / 3) * 0.7, 0.135, 0.5, 0.5, 0.35, [0xffc72c, ROT, 0x3a8f4a, 0x4a6fb0][i % 4]);
	// Mülltrennung, Getränkeautomat, Pflanzen
	M.kasten('lack', 10.95, -2.4, 0.03, 0.4, 0.9, 1.5, 0x2a2d31, 0, { sperre: 1.5 }); M.schild('muell', 10.74, -2.4, 0.35, 0.8, 1.2, -2); M.kasten('lack', -8.3, 1.1, 0.03, 0.8, 0.6, 1.1, 0x4a3626, 0, { sperre: 1.2 }); M.kasten('farbe', -8.3, 1.1, 1.13, 0.8, 0.6, 0.04, 0x1a1c1e);
	M.kasten('lack', -3.5, 1.1, 0.03, 0.8, 0.6, 1.9, 0xb81a28, 0, { sperre: 1.9 }); M.schild('getraenkeAuto', -3.5, 0.79, 0.2, 0.7, 1.6, -1);
	for (const [u, v] of [[4.2, v0 + 0.5], [u0 + 0.5, 0.8]]) { M.zyl('lack', u, v, 0.12, 0.2, 0.17, 0.4, 0x8a5a3a, 8); M.zyl('hecke', u, v, 0.5, 0.03, 0.03, 0.7, 0x4a6a32, 5); if (!KL) for (let k = 0; k < 6; k++) M.kugel('hecke', u + Math.cos(k * 1.05) * 0.22, v + Math.sin(k * 1.05) * 0.22, 1.0 + (k % 3) * 0.2, 0.2, 0x4f8a3c, 8); else M.kugel('hecke', u, v, 1.3, 0.38, 0x4f8a3c, 6); }
	// Decke: Raster, Einbauleuchten
	for (let u = u0 + 0.6; u < u1; u += 1.2) M.kasten('innen', u, (v0 + v1) / 2, decke - 0.02, 0.03, v1 - v0, 0.015, 0xc9c4b9); for (let v = v0 + 0.6; v < v1; v += 1.2) M.kasten('innen', (u0 + u1) / 2, v, decke - 0.02, u1 - u0, 0.03, 0.015, 0xc9c4b9);
	for (let u = u0 + 1.2; u < u1 - 0.5; u += 2.4) for (const v of [-6.0, -3.6, -1.2, 1.0, 4.8]) M.kasten('innen', u, v, decke - 0.04, 0.56, 0.56, 0.03, 0xfffdf4);
	Z.lichter.push(...[[-8, -3.5], [0, -3.5], [7, -3.5], [2, 3]].map(([u, v]) => { const [x, z] = XZ(u, v); return { x, y: M.g + 2.9, z, staerke: 14, farbe: 0xffe6bc, weit: 12 }; }));
	info.theke = [{ typ: 'burger', u: -2.2, v: 0.85 }, { typ: 'pommes', u: 0.0, v: 0.85 }, { typ: 'getraenk', u: 2.2, v: 0.85 }, { typ: 'eis', u: 4.4, v: 0.85 }, { typ: 'salat', u: 6.6, v: 0.85 }, { typ: 'kaffee', u: 13.9, v: 2.5 }].map(t => ({ ...t, x: XZ(t.u, t.v)[0], z: XZ(t.u, t.v)[1] }));
	info.innenBox = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
	boden(M, Z, u0, u1, v0, v1); boden(M, Z, EU - 0.95, EU + 0.95, V0 - 0.05, v0 + 0.1); boden(M, Z, u1 - 0.1, CAFE.u0 + 0.2, -1.8, 2.2);
	M.platte('innen', EU - 0.95, EU + 0.95, V0 - 0.05, v0, 0.125, true, 0x3a3d41, 1); M.platte('innen', u1 - 0.05, CAFE.u0 + 0.3, -1.8, 2.2, 0.126, true, 0x6a4a34, 1); M.kasten('farbe', EU, V0 - 0.7, info.H(EU, V0 - 0.7), 1.9, 1.1, 0.025, 0x2b2d2f);      // Schwelle, Fußmatte
}
function boden(M, Z, a, b, c, d) { const p = [[a, c], [b, c], [b, d], [a, d]].map(([u, v]) => M.xz(u, v)), xs = p.map(q => q[0]), zs = p.map(q => q[1]); Z.flaechen.push({ p, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], b: B_PFLASTER, y: () => M.g + 0.13, rang: 6 }); }

// ---------------------------------------------------------------- Café-Würfel: Wände, Terrassentür, Tresen mit Vitrine, Sofas
function cafe(M, Z, info) {
	const C = CAFE, a = C.u0, b = C.u1 - T, c = C.v0 + T, d = C.v1 - T, h = C.h;
	wand(M, 'u', C.v0, -1, a, C.u1, 'putz', { oben: h }); wand(M, 'u', C.v1, 1, a, C.u1, 'putz', { oben: h });
	wand(M, 'v', C.u1, 1, c, -1.5, 'putz', { oben: h }); wand(M, 'v', C.u1, 1, 4.6, d, 'putz', { oben: h }); for (const [p, q] of [[-1.5, C.tv - 0.95], [C.tv + 0.95, 4.6]]) wand(M, 'v', C.u1, 1, p, q, 'glas', { y0: 0.12, y1: 2.6, oben: h, farbe: BRAUN, sockel: BRAUN, teilung: 1.1 });
	M.kasten('farbe', C.u1 - T / 2, C.tv, 2.6, T, 1.9, h - 2.6, BRAUN); M.kasten('farbe', C.u1 - T / 2, C.tv, 2.5, 0.34, 1.9, 0.1, RAHMEN); info.tueren.push({ achse: 'v', u: C.u1 - T - 0.06, v: C.tv });
	M.platte('innen', a - 0.1, b + 0.1, c - 0.1, d + 0.1, 3.2, false, 0xe8dcc8, 1); M.platte('gehweg', a, b, c, d, 0.128, true, 0xa87848, 1.6); M.platte('innen', b - 0.05, C.u1 + 0.05, C.tv - 0.95, C.tv + 0.95, 0.127, true, 0x3a3d41, 1);
	M.kasten('innen', a + 0.44, (c + d) / 2, 2.6, 0.9, d - c, 0.62, 0xcdb593);                                  // Unterzug: verdeckt den Dachrand der Halle
	M.wand('innen', c + 0.01, a, b, 0.12, 3.2, 1, 0xd9c4a4, 2); M.wand('innen', d - 0.01, a, b, 0.12, 3.2, -1, 0x8a5a40, 2);
	boden(M, Z, a, b, c, d); boden(M, Z, b - 0.1, C.u1 + 0.1, C.tv - 0.95, C.tv + 0.95);
	M.kasten('lack', 13.9, 3.6, 0.03, 4.0, 0.8, 1.05, 0x3a2418, 0, { sperre: 1.1 }); M.kasten('leucht', 13.9, 3.6, 1.1, 3.6, 0.6, 0.4, 0xcfe0f0); M.kasten('farbe', 13.9, 3.6, 1.5, 3.7, 0.7, 0.04, 0xdedbd4); M.kasten('metall', 13.9, 4.85, 0.03, 3.6, 0.6, 1.3, 0xaab0b5, 0, { sperre: 1.4 }); M.schild('mcCafe', 13.9, d - 0.04, 1.9, 2.6, 0.8, -1);
	for (const u of [12.7, 13.7]) M.zyl('metall', u, 4.8, 1.33, 0.16, 0.16, 0.45, 0xc9ced2, 10);                                                                            // Kaffeemaschinen
	const [bx, bz] = M.r(0, 1), blick = Math.atan2(bx, bz); M.kasten('lack', 13.1, c + 0.5, 0.12, 2.2, 0.85, 0.36, 0x6a4030, 0, { sperre: 0.8 }); M.kasten('lack', 13.1, c + 0.14, 0.12, 2.2, 0.24, 0.85, 0x6a4030); for (const du of [-0.5, 0.5]) { const [x, z] = M.xz(13.1 + du, c + 0.55); Z.sitze.push({ x, y: M.g + 0.48, z, richtung: blick, art: 'bank' }); }
	M.kasten('farbe', 13.1, c + 1.35, 0.45, 1.1, 0.55, 0.05, 0x3a2a20); for (const du of [-0.45, 0.45]) M.kasten('farbe', 13.1 + du, c + 1.35, 0.12, 0.05, 0.4, 0.33, 0x2a2d31); tisch(M, Z, 15.9, c + 1.0, false, 0.1); tisch(M, Z, 16.2, 2.6, false, 0.1, [1]);
	for (const [u, v] of [[13, -0.8], [15.5, -0.8], [13, 2.4], [15.5, 2.4]]) { M.zyl('farbe', u, v, 2.55, 0.02, 0.02, 0.65, 0x2a2d31, 5); M.zyl('leucht', u, v, 2.38, 0.2, 0.08, 0.2, 0xffe6c2, 10); }
	{ const [x, z] = M.xz(14.5, 1); Z.lichter.push({ x, y: M.g + 2.7, z, staerke: 12, farbe: 0xffdcae, weit: 9 }); }
}
