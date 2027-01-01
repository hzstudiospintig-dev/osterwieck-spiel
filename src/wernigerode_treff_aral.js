// Wernigerode, Aral-Tankstelle Dornbergsweg 49 (31.12.2026): Hof, Tankdach mit blauer Keilblende und weißer Kuppel, Zapfsäulen, Preismast, Shop mit Glasfront und Innenraum, SB-Waschplätze, Staubsauger, Luft/Wasser, Kleinkram.
// Maße aus OSM/LoD2 (Dach 19,2 × 21,6 m, Shop, Waschdach); Gestalt nach Street View (nur angesehen, Notizen stand_wrg_e.md). Zeichen abgewandelt („arel“ statt Aral).
// Rahmen A: Ursprung Dachmitte (5608,65 / 12565,93), u längs der Fahrspuren nach NO, v quer nach OSO (zur Straße). Shop liegt bei v < 0 (Westen), Dornbergsweg bei v ≈ +28,5.
import { Ort, rahmen, hoeheMax, B_ASPHALT, B_PFLASTER } from './wernigerode_treff_bau.js';
import { huelle } from './wernigerode_treff_bau.js';
import { aralLeben } from './wernigerode_treff_leben_aral.js';

export const AX = 5608.65, AZ = 12565.93, ADREH = 57.139;
export const BLAU = 0x1469c8, BLAUH = 0x3a8ae0, BLAUD = 0x0c4a96, WEISS = 0xf3f4f5, HELLGRAU = 0xd5d9dc, GRAU = 0x9aa0a6, DUNKEL = 0x2a2d31, ROT = 0xd8232a, SCHWARZ = 0x15171a;
const U = 9.6, V = 10.8, Y0 = 4.65, FH = 0.95, LEAN = 0.5, Y1 = Y0 + FH;
// Zapfsäulen: Inseln längs u bei v = ±4,7, je zwei Gruppen zu drei Säulen
export const INSELN = [-4.7, 4.7], GRUPPEN = [-4.1, 4.1], ABSTAND = 1.3;

// Vorab (schon beim Laden, ohne Gelände): Flächen, die der Kachelbau räumen muss, und fest geparkte Autos (Lage in Weltmetern; Maße in cm, dreh in Grad, form 0 kompakt … 3 Lieferwagen)
export function vorabAral() {
	const F = rahmen(AX, AZ, ADREH), P = (u, v) => F(u, v), frei = [[-72, -36], [32, -36], [32, 21.5], [-72, 21.5]].map(([u, v]) => P(u, v));
	const auto = (u, v, d, farbe, form = 1) => { const [x, z] = P(u, v); return { x, z, dreh: d, l: form === 3 ? 540 : form === 2 ? 475 : form === 0 ? 420 : 470, b: form === 3 ? 200 : 180, form, f: farbe }; };
	return { frei: [frei], autos: [auto(-3.6, -0.3, 147.2, 0x1f3a6e, 2), auto(5.4, 7.6, -32.8, 0xd8d8d6, 0), auto(-11, 16.5, 56, 0xf2c400, 3), auto(2.0, -8.3, -32.8, 0x8d9095, 1), auto(-24.5, 2.2, 147, 0x2c2e31, 2)] };
}
export function baueAral(Z) {
	const g = Math.ceil(hoeheMax(Z.hy, AX, AZ, ADREH, -30, 30, -22, 26) * 100) / 100 + 0.03, A = new Ort(Z, 'aral', AX, AZ, ADREH, g);
	const info = { pumpen: [], stationen: [], saeulen: [], waschbox: [], A, g, saugerStellen: [] };
	hof(A, Z);
	dach(A, info);
	pumpen(A, Z, info);
	mast(A, Z);
	shop(A, Z, info);
	wasch(A, Z, info);
	umfeld(A, Z, info);
	return aralLeben(Z, A, info);
}

// ---------------------------------------------------------------- Hof, Rasenstreifen, Einfahrten
function hof(A, Z) {
	// Hof: graues Betonverbundpflaster; unter dem Dach dunkle Platten; Einfahrten (NO bei u ≈ 25, SW bei u ≈ −27) asphaltiert
	A.flaeche('pflaster', [[-24, -12], [28, -12], [28, 17.8], [-24, 17.8]], B_PFLASTER, 0.03, { rang: 0 });
	A.flaeche('platte', [[-10.4, -11.3], [10.4, -11.3], [10.4, 11.3], [-10.4, 11.3]], B_PFLASTER, 0.036, { rang: 2 });
	A.flaeche('asphalt', [[21.5, 14], [28.5, 14], [28.5, 21.5], [21.5, 21.5]], B_ASPHALT, 0.034, { rang: 3 });
	A.flaeche('asphalt', [[-30.5, 14], [-24, 14], [-24, 21.5], [-30.5, 21.5]], B_ASPHALT, 0.034, { rang: 3 });
	A.flaeche('asphalt', [[-30, -34], [-23.5, -34], [-23.5, 14], [-30, 14]], B_ASPHALT, 0.034, { rang: 3 });   // SW-Zufahrtsweg zum Waschplatz
	A.flaeche('asphalt', [[-62, -16], [-23.5, -16], [-23.5, -4], [-62, -4]], B_ASPHALT, 0.034, { rang: 3 });  // Fläche vor den SB-Boxen
	// Beet zur Straße (Luftbild: Hof endet bei v ≈ 17,8, dann Rasen mit Sträuchern bis v ≈ 21, danach Gehweg/Radweg = Luftbild-Boden des Spiels): Rasen und Gras, Büsche und Thuja kommen aus dem Kachelbau (wernigerode_treff_gruen.js)
	A.flaeche('gras', [[-23.5, 17.8], [21.5, 17.8], [21.5, 21.0], [-23.5, 21.0]], 7, 0.02, { rang: 0 });
	A.kasten('farbe', -1, 17.75, 0, 45, 0.18, 0.1, 0xb9b6ae);                                                          // Bord zum Hof
	A.Z.rnd = rnd(5);
	// Sitzplätze auf dem Bord zwischen Hof und Beet (Hinsetzen mit E / Y / Knopf, wie überall): Blick zum Hof
	for (const u of [-13.5, -12.3, -11.1, 9.5, 10.7]) { const [x, z] = A.xz(u, 17.95), [wx, wz] = A.r(0, -1); Z.sitze.push({ x, y: A.g + 0.34, z, richtung: Math.atan2(wx, wz), art: 'bank' }); }
}
const rnd = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

// ---------------------------------------------------------------- Tankdach
function dach(A, info) {
	const FARBE = 'lack';
	// Blende: Keilprofil (unten bündig, oben um LEAN nach außen gekippt), rundum blau; Rohrkante hell unten, weißer Rand oben
	const E = [[-U, -V], [U, -V], [U, V], [-U, V]], E2 = [[-U - LEAN, -V - LEAN], [U + LEAN, -V - LEAN], [U + LEAN, V + LEAN], [-U - LEAN, V + LEAN]];
	for (let i = 0; i < 4; i++) { const a = E[i], b = E[(i + 1) % 4], a2 = E2[i], b2 = E2[(i + 1) % 4]; A.quad(FARBE, [a[0], a[1], Y0], [b[0], b[1], Y0], [b2[0], b2[1], Y1], [a2[0], a2[1], Y1], BLAU); }
	for (let i = 0; i < 4; i++) { const a2 = E2[i], b2 = E2[(i + 1) % 4]; A.quad('farbe', [a2[0], a2[1], Y1], [b2[0], b2[1], Y1], [b2[0] * 0.995, b2[1] * 0.995, Y1 + 0.05], [a2[0] * 0.995, a2[1] * 0.995, Y1 + 0.05], WEISS); }
	for (const s of [-1, 1]) {
		A.rohr('metall', 0, s * V, Y0 - 0.02, 0.05, 2 * U, 'u', HELLGRAU, 8); A.rohr('metall', s * U, 0, Y0 - 0.02, 0.05, 2 * V, 'v', HELLGRAU, 8);
	}
	A.platte('dachunten', -U, U, -V, V, Y0 - 0.03, false, 0xffffff, 2);                                  // Untersicht (hell)
	A.kasten('farbe', 0, 0, Y1 - 0.06, 2 * U + 2 * LEAN, 2 * V + 2 * LEAN, 0.08, 0x8b9196);              // Dachfläche (Folie)
	// weiße Lichtkuppel in der Dachmitte (flache Kugelkappe)
	A.kugel('lack', 0, 0, Y1 - 0.1, 3.4, 0xf6f7f8, 18, 0.26);
	// Zeichen auf der Blende: lange Seiten: Raute links/rechts + Schriftzug; Stirnseiten: Raute
	const sl = (u, v, s, w, h, name) => A.schildP(name, [u - w / 2, s * (V + 0.04), Y0 + 0.06], [u + w / 2, s * (V + 0.04), Y0 + 0.06], [u + w / 2, s * (V + LEAN - 0.06), Y1 - 0.06], [u - w / 2, s * (V + LEAN - 0.06), Y1 - 0.06]);
	void sl;
	for (const s of [-1, 1]) {
		const f = (e, y) => s * (V + LEAN * (y - Y0) / FH + 0.03);
		const tafel = (name, u0, u1, y0, y1) => { const pts = s > 0 ? [[u0, f(0, y0), y0], [u1, f(0, y0), y0], [u1, f(0, y1), y1], [u0, f(0, y1), y1]] : [[u1, f(0, y0), y0], [u0, f(0, y0), y0], [u0, f(0, y1), y1], [u1, f(0, y1), y1]]; A.schildP(name, ...pts); };
		tafel('aralBand', -3.6, 3.6, Y0 + 0.13, Y0 + 0.82); tafel('aralRaute', -8.0, -6.5, Y0 + 0.05, Y0 + 0.9); tafel('aralRaute', 6.5, 8.0, Y0 + 0.05, Y0 + 0.9);
		const g = (name, v0, v1, y0, y1) => { const e = s > 0 ? U : -U, ex = e + s * LEAN * (y0 - Y0) / FH; void ex; };
		void g;
	}
	for (const s of [-1, 1]) { const e = s * (U + LEAN * 0.5 + 0.04); A.schildP('aralRaute', s > 0 ? [e, -0.7, Y0 + 0.1] : [e, 0.7, Y0 + 0.1], s > 0 ? [e, 0.7, Y0 + 0.1] : [e, -0.7, Y0 + 0.1], s > 0 ? [e, 0.7, Y0 + 0.9] : [e, -0.7, Y0 + 0.9], s > 0 ? [e, -0.7, Y0 + 0.9] : [e, 0.7, Y0 + 0.9]); }
	// Lichtbänder in der Untersicht (nachts hell)
	for (const v of [-8, -2.7, 2.7, 8]) A.kasten('leucht', 0, v, Y0 - 0.06, 2 * U - 1.6, 0.42, 0.03, 0xfff4e0);
	// weiße Stützen (quadratisch 0,5 m) an den Inseln: Enden der Inseln
	for (const v of INSELN) for (const u of [-6.8, 6.8]) {
		A.kasten('metall', u, v, 0, 0.5, 0.5, Y0, WEISS, 0, { sperre: true }); A.kasten('farbe', u, v, 0, 0.62, 0.62, 0.16, GRAU); A.kasten('farbe', u, v, 1.5, 0.56, 0.56, 0.06, HELLGRAU);
		A.kasten('lack', u, v + (v < 0 ? -0.27 : 0.27), 1.1, 0.34, 0.03, 0.55, BLAU);
		info.saeulen.push([u, v]);
	}
	// Banner (weißes Textband) an der Shopseite unter dem Dach
	A.schild('aralSuper', 0, -V + 0.72, 3.62, 8.4, 0.46, 1);
}

// ---------------------------------------------------------------- Zapfsäulen
function pumpen(A, Z, info) {
	for (const v of INSELN) {
		// Insel: Betonkörper, 0,16 m hoch (nur Bild, niedrig, überfahrbar), blauer Rand obenauf, Einkaufswagen/Eimer an den Enden
		A.kasten('beton', 0, v, 0, 13.2, 1.3, 0.16, 0xc3c1ba); A.kasten('farbe', 0, v, 0.15, 13.2, 1.36, 0.03, BLAU); A.kasten('platte', 0, v, 0.17, 13.0, 1.18, 0.01, 0xffffff);
		for (const gu of GRUPPEN) for (let k = -1; k <= 1; k++) pumpe(A, gu + k * ABSTAND, v, info);
		for (const e of [-1, 1]) { A.kasten('metall', e * 6.0, v + 0.35, 0.17, 0.5, 0.4, 0.82, 0x2f3338); A.kasten('farbe', e * 6.0, v + 0.35, 0.99, 0.54, 0.44, 0.04, BLAU); A.kasten('lack', e * 6.0, v - 0.35, 0.17, 0.34, 0.34, 0.55, 0x23527e); }
	}
}
function pumpe(A, u, v, info) {
	// Säule 0,52 × 0,46 m, 1,6 m hoch: hellblaues Gehäuse, grauer Kopf, auf beiden Seiten (±v) Anzeige und Nummer
	A.kasten('lack', u, v, 0.17, 0.52, 0.46, 1.5, BLAUH, 0, { sperre: 1.8 });
	A.kasten('farbe', u, v, 0.17, 0.56, 0.5, 0.08, GRAU); A.kasten('lack', u, v, 1.67, 0.54, 0.48, 0.34, 0xe9ecee); A.kasten('farbe', u, v, 2.0, 0.56, 0.5, 0.04, BLAUD);
	for (const s of [-1, 1]) {
		const fv = v + s * 0.236; A.kasten('farbe', u, fv, 1.7, 0.4, 0.02, 0.26, 0x15191c); A.schild('zapfNr', u, v + s * 0.239, 1.45, 0.16, 0.08, s);
		A.kasten('farbe', u - 0.0, v + s * 0.23, 0.95, 0.34, 0.03, 0.12, 0x2d3236);                                                       // Griffmulde
		for (const e of [-1, 1]) { if (e > 0 && s < 0) continue; A.kasten('farbe', u + e * 0.28, v + s * 0.12, 0.85, 0.06, 0.12, 0.2, SCHWARZ); A.kasten('farbe', u + e * 0.31, v + s * 0.12, 1.07, 0.07, 0.07, 0.2, e > 0 ? 0x2a8f3c : SCHWARZ); A.rohr('gummi', u + e * 0.27, v + s * 0.12, 0.6, 0.018, 0.5, 'u', 0x17181a, 6); }
		info.stationen.push({ u, v, s, x: A.xz(u, v + s * 0.25)[0], z: A.xz(u, v + s * 0.25)[1], y: A.g + 1.0, nu: 0, nv: s, i: info.stationen.length });
	}
}

// ---------------------------------------------------------------- Preismast und Zeichen an der Straße
function mast(A, Z) {
	const u = 19.0, v = 21.7;
	// weißer Rundmast ~8,3 m, oben die auf der Spitze stehende Raute (nach vorn gekippt), darunter die Preistafel
	A.zyl('metall', u, v, 0, 0.17, 0.13, 8.3, 0xeceff0, 14, { sperre: true }); A.zyl('farbe', u, v, 0, 0.24, 0.22, 0.4, GRAU, 12);
	for (const n of [1, -1]) {
		A.kastenR('lack', u, v, 7.2, 1.7, 0.14, 1.7, BLAU, 45); A.schildRot('aralRaute', u, v + 0.09 * n, 7.2, 2.3, 2.3, n, 0);
		A.kasten('lack', u + 0.68, v, 3.4, 1.2, 0.13, 3.3, BLAU); A.schild('preisMast', u + 0.68, v + 0.075 * n, 3.45, 1.15, 3.2, n);
	}
	for (const y of [3.4, 5.0, 6.6]) A.kasten('metall', u + 0.3, v, y, 0.5, 0.1, 0.14, 0xd5d9dc);
	// zweite Tafel am Gehweg (zwei Pfosten): Raute, Shop, LKW-Diesel, Autogas, Autowäsche
	for (const du of [-0.9, 0.9]) A.zyl('metall', -4.0 + du, 21.9, 0, 0.05, 0.05, 2.7, 0xdfe3e5, 8);
	for (const n of [1, -1]) { A.kasten('lack', -4.0, 21.9, 1.0, 2.2, 0.1, 1.75, BLAU); A.schild('dieselLkw', -3.45, 21.9 + 0.056 * n, 1.05, 0.95, 1.65, n); A.schild('waschen', -4.6, 21.9 + 0.056 * n, 1.2, 0.55, 1.35, n); }
	// drei blaue Fahnenbanner an hohen Masten
	for (const u2 of [3.0, 6.5, 10.0]) {
		A.zyl('metall', u2, 22.5, 0, 0.07, 0.04, 8.0, 0xdfe3e5, 8, { sperre: true });
		A.kasten('lack', u2 + 0.55, 22.5, 3.6, 1.0, 0.02, 4.0, BLAU); A.schild('aralRaute', u2 + 0.55, 22.5 + 0.013, 5.7, 0.8, 0.8, 1); A.schild('aralRaute', u2 + 0.55, 22.5 - 0.013, 5.7, 0.8, 0.8, -1);
		A.rohr('metall', u2 + 0.5, 22.5, 7.6, 0.02, 1.1, 'u', 0xdfe3e5, 6);
	}
}

// ---------------------------------------------------------------- Shop
function shop(A, Z, info) {
	const U0 = -7.5, U1 = 8.4, V0 = -20.5, V1 = -10.75, H = 4.4, T = 0.3;
	const WAND = 0xeceae4;
	A.kasten('fassade', (U0 + U1) / 2, V0 + T / 2, 0, U1 - U0, T, H, WAND, 0, { sperre: true });
	A.kasten('fassade', U0 + T / 2, (V0 + V1) / 2, 0, T, V1 - V0, H, WAND, 0, { sperre: true });
	A.kasten('fassade', U1 - T / 2, (V0 + V1) / 2, 0, T, V1 - V0, H, WAND, 0, { sperre: true });
	const dU0 = -1.3, dU1 = 1.3, fv = V1 - T / 2;
	for (const [a, b] of [[U0, dU0], [dU1, U1]]) {
		A.kasten('farbe', (a + b) / 2, fv, 0, b - a, T, 0.75, WEISS, 0, { sperre: 3 });
		A.wand('glasN', V1 + 0.01, a + 0.05, b - 0.05, 0.75, 2.95, 1, 0xffffff); A.wand('glasN', V1 - T + 0.01, a + 0.05, b - 0.05, 0.75, 2.95, -1, 0xffffff);
		const n = Math.max(2, Math.round((b - a) / 1.9)); for (let i = 0; i <= n; i++) A.kasten('farbe', a + (b - a) * i / n, V1 - T / 2, 0.75, 0.07, 0.12, 2.2, 0xdfe3e5);
		A.kasten('farbe', (a + b) / 2, V1 - T / 2, 2.9, b - a, 0.12, 0.08, 0xdfe3e5);
	}
	A.kasten('fassade', (U0 + U1) / 2, fv, 2.95, U1 - U0, T, H - 2.95, 0xf4f3ee);
	A.kasten('lack', (U0 + U1) / 2, V1 + 0.08, 3.05, U1 - U0 + 0.1, 0.2, 1.1, BLAU);                                                    // Frieze blau
	A.kasten('farbe', (U0 + U1) / 2, V1 + 0.1, 3.0, U1 - U0 + 0.2, 0.24, 0.05, HELLGRAU);
	A.schild('aralStore', 3.6, V1 + 0.19, 3.2, 4.4, 0.76, 1); A.schild('aralRaute', -5.3, V1 + 0.19, 3.1, 0.95, 0.95, 1);
	A.kasten('farbe', (U0 + U1) / 2, (V0 + V1) / 2, H, U1 - U0 + 0.5, V1 - V0 + 0.5, 0.22, 0xdcdedf);                                    // Attika
	A.kasten('farbe', (U0 + U1) / 2, (V0 + V1) / 2, H + 0.2, U1 - U0 + 0.4, V1 - V0 + 0.4, 0.04, 0x6d7378);
	A.kasten('fassade', -10.75, -15.2, 0, 6.5, 10.6, 3.2, 0xe4e1da, 0, { sperre: true }); A.kasten('farbe', -10.75, -15.2, 3.2, 6.8, 10.9, 0.18, 0xdcdedf);
	A.schild('kartei', -5.8, V1 + 0.01, 1.0, 0.8, 0.4, 1);
	rueckseite(A, Z);

	// Schiebetür (Rahmen), Türschwelle
	A.kasten('farbe', 0, fv, 2.5, dU1 - dU0 + 0.2, 0.14, 0.12, 0xdfe3e5);
	info.shop = { u0: U0, u1: U1, v0: V0, v1: V1, h: H, tuer: [dU0, dU1], fv };
	innen(A, Z, info, U0 + T, U1 - T, V0 + T, V1 - T);
}
// Rückseite des Shops und Anbau (Lager): Sockel, Stahltür, Fenster mit Gitter, Lüftung, Klimagerät, Fallrohr, Lampe, Mülltonnen, Gasflaschen-Käfig, Wasserpaletten (ohne Foto gebaut: geschätzt)
function rueckseite(A, Z) {
	const uw = -14.03;                                                                                                   // Außenfläche des Anbaus nach Südwesten (Richtung Waschplatz)
	A.kasten('farbe', uw - 0.0, -15.2, 0, 0.06, 10.6, 0.45, 0x8d8a84); A.kasten('lack', uw - 0.02, -15.2, 2.95, 0.06, 10.7, 0.22, BLAU);
	A.kasten('metall', uw - 0.05, -13.4, 0, 0.1, 1.1, 2.1, 0x6d7378); A.kasten('farbe', uw - 0.12, -13.4, 1.0, 0.04, 0.12, 0.1, 0xd5d9dc); A.kasten('farbe', uw - 0.1, -13.4, 2.1, 0.12, 1.4, 0.08, 0xdfe3e5);   // Stahltür mit Dach
	for (const v of [-17.6, -16.1]) { A.kasten('farbe', uw - 0.05, v, 1.55, 0.1, 1.0, 0.75, 0xcdd2d6); A.kasten('glas', uw - 0.08, v, 1.6, 0.02, 0.9, 0.65, 0xffffff); for (let k = 0; k <= 4; k++) A.kasten('farbe', uw - 0.1, v - 0.4 + k * 0.2, 1.6, 0.03, 0.02, 0.65, 0x3a3d41); }  // Fenster mit Gitter
	for (const v of [-19.3, -10.6]) { A.kasten('metall', uw - 0.06, v, 0.9, 0.1, 0.7, 0.5, 0xb4b9bd); for (let k = 0; k < 5; k++) A.kasten('farbe', uw - 0.12, v, 0.95 + k * 0.09, 0.02, 0.62, 0.03, 0x4a4e52); }  // Lüftungsgitter
	A.zyl('metall', uw - 0.12, -10.1, 0, 0.045, 0.045, 3.0, 0xaab0b5, 8);                                                  // Fallrohr
	A.kasten('farbe', uw - 0.2, -12.1, 2.55, 0.3, 0.2, 0.15, 0x3a3d41); A.kasten('leucht', uw - 0.3, -12.1, 2.58, 0.05, 0.16, 0.09, 0xfff0d0);   // Wandlampe über der Tür
	const [lx, lz] = A.xz(uw - 0.4, -12.1); Z.lichter.push({ x: lx, y: A.g + 2.5, z: lz, staerke: 6, farbe: 0xffe2b0, weit: 12 });
	A.kasten('metall', uw - 1.0, -18.6, 0, 0.9, 0.7, 0.8, 0xdfe3e5, 0, { sperre: 0.9 }); A.kasten('metall', uw - 1.45, -18.6, 0.1, 0.08, 0.55, 0.6, 0x8d9296);   // Klimagerät
	for (const [v, f] of [[-11.2, 0x2d6a3a], [-11.9, 0x2a2d31]]) { A.kasten('lack', uw - 0.6, v, 0, 0.55, 0.55, 1.05, f, 0, { sperre: 1.05 }); A.kasten('farbe', uw - 0.6, v, 1.05, 0.58, 0.58, 0.05, 0x1a1c1e); }   // Mülltonnen
	// Gasflaschen-Käfig (Gitter, graue Flaschen) und Paletten mit Wasserflaschen
	A.kasten('metall', uw - 1.1, -14.8, 0, 1.6, 1.2, 1.7, 0xffffff, 0, { sperre: 1.7 }); A.kasten('farbe', uw - 1.1, -14.8, 1.7, 1.7, 1.3, 0.05, 0x8d9296);
	for (let k = 0; k < 6; k++) A.zyl('lack', uw - 0.7 - (k % 3) * 0.4, -14.5 - Math.floor(k / 3) * 0.5, 0.05, 0.16, 0.16, 1.1, k % 2 ? 0xc8412f : 0x9aa0a6, 8);
	A.kasten('holz', uw - 1.2, -17.0, 0, 1.2, 0.8, 0.15, 0xa8794a); A.kasten('farbe', uw - 1.2, -17.0, 0.15, 1.1, 0.75, 0.9, 0x6aa8d8); A.kasten('farbe', uw - 1.2, -17.0, 1.05, 1.12, 0.77, 0.03, 0xf0f0f0);
	// Rückwand des Shops (nach Nordwesten, v = −20,5): Lüftung und Sockel
	A.kasten('farbe', 0, -20.55, 0, 15.9, 0.05, 0.4, 0x8d8a84); A.kasten('lack', 0, -20.55, 2.95, 15.9, 0.05, 0.2, BLAU);
	for (const u of [-4.5, 2.0, 6.5]) { A.kasten('metall', u, -20.58, 1.9, 0.9, 0.08, 0.6, 0xb4b9bd); for (let k = 0; k < 5; k++) A.kasten('farbe', u, -20.62, 1.95 + k * 0.11, 0.8, 0.02, 0.04, 0x4a4e52); }
	A.kasten('metall', 0.2, -20.6, 0, 1.1, 0.12, 2.1, 0x6d7378); A.kasten('farbe', 0.2, -20.7, 2.1, 1.4, 0.5, 0.08, 0xdfe3e5);       // Lieferanten-Tür
}

function innen(A, Z, info, u0, u1, v0, v1) {
	const H = 3.1;
	A.platte('innen', u0, u1, v0, v1, 0.12, true, 0xb9b9b5, 1.2); A.platte('gehweg', u0, u1, v0, v1, 0.125, true, 0xe9e9e4, 2.4);
	Z.flaechen.push({ p: [[u0, v0], [u1, v0], [u1, v1 + 0.4], [u0, v1 + 0.4]].map(([u, v]) => A.xz(u, v)), box: huelle([[u0, v0], [u1, v0], [u1, v1 + 0.4], [u0, v1 + 0.4]].map(([u, v]) => A.xz(u, v))), b: B_PFLASTER, y: () => A.g + 0.13, rang: 9 });
	A.platte('innen', u0, u1, v0, v1, H, false, 0xe8e4da, 1);
	A.wand('innen', v0 + 0.01, u0, u1, 0.02, H, 1, 0xdad8d0); A.stirn('innen', u0 + 0.01, v0, v1, 0.02, H, 1, 0xdad8d0); A.stirn('innen', u1 - 0.01, v0, v1, 0.02, H, -1, 0xdad8d0);
	A.kasten('lack', (u0 + u1) / 2, v0 + 0.45, 0.02, u1 - u0 - 0.8, 0.8, 2.1, 0xe2e8ec); A.kasten('leucht', (u0 + u1) / 2, v0 + 0.86, 0.5, u1 - u0 - 1.0, 0.03, 1.5, 0xcfe6ff);
	// ---- Einrichtung (31.12.2026): Regale mit gemalten Packungen, Kühlwand mit Glastüren, Backshop, Zigarettenwand (ohne Marken), Zeitschriften, Eistruhe, Autozubehör, Stehtische, Deckenraster
	const R = rnd(11), WA = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11], K = Z.klein;
	// Deckenraster (Profile) und Leuchtplatten
	for (let u = u0 + 0.6; u < u1; u += 1.2) A.kasten('farbe', u, (v0 + v1) / 2, H - 0.025, 0.04, v1 - v0, 0.025, 0xc4c4be);
	for (let v = v0 + 0.6; v < v1; v += 1.2) A.kasten('farbe', (u0 + u1) / 2, v, H - 0.025, u1 - u0, 0.04, 0.025, 0xc4c4be);
	for (let u = u0 + 1.8; u < u1 - 0.6; u += 2.4) for (const v of [-19.0, -16.0, -13.0]) A.kasten('leucht', u, v, H - 0.035, 1.1, 0.55, 0.02, 0xfff4e0);
	// Gondelregale: Seitenteile, Rückwand, vier Böden; Ware = gemalte Packungen (Schild-Bild) mit dünnem Körper dahinter
	for (const v of [-18.0, -15.6]) for (const [uc, len] of [[5.0, 4.6], [-5.1, 4.4]]) {
		A.kasten('metall', uc, v, 0.0, len, 0.46, 0.1, 0x8d9296); A.kasten('metall', uc, v, 0.1, len, 0.03, 1.5, 0xcdd2d6); A.sperre(uc, v, len, 0.5, 0, 1.6);
		for (const e of [-1, 1]) A.kasten('metall', uc + e * (len / 2 - 0.02), v, 0.1, 0.04, 0.46, 1.55, 0xcdd2d6);
		A.kasten('lack', uc, v, 1.65, len, 0.5, 0.12, BLAU); A.schild('angebot', uc, v + 0.261, 1.66, 1.2, 0.1, 1); A.schild('angebot', uc, v - 0.261, 1.66, 1.2, 0.1, -1);
		for (const y of [0.22, 0.62, 1.02, 1.4]) {
			A.kasten('metall', uc, v, y, len - 0.06, 0.46, 0.02, 0xdfe3e5);
			for (const sd of [-1, 1]) { let k = Math.floor(R() * 11); for (let x = -len / 2 + 0.2; x < len / 2 - 0.16; x += 0.165) { if (R() < 0.12) continue; if (R() < 0.3) k = Math.floor(R() * 11); if (K && R() < 0.5) continue; A.kasten('farbe', uc + x, v + sd * 0.1, y + 0.02, 0.13, 0.12, 0.19, 0xdadad4); A.schild('w' + WA[k], uc + x, v + sd * 0.162, y + 0.02, 0.135, 0.2, sd); } }
		}
	}
	// Kühlwand an der Rückseite: sechs Glastüren, dahinter beleuchtete Fächer mit Flaschen und Dosen
	for (let i = 0; i < 6; i++) { const uu = u0 + 1.6 + i * 2.1; A.schild('kuehl', uu, v0 + 0.89, 0.45, 2.0, 1.6, 1); A.kasten('farbe', uu - 1.05, v0 + 0.9, 0.1, 0.05, 0.08, 2.0, 0xcfd4d8); if (i === 5) A.kasten('farbe', uu + 1.05, v0 + 0.9, 0.1, 0.05, 0.08, 2.0, 0xcfd4d8); A.kasten('farbe', uu, v0 + 0.9, 0.78 + 1.6 - 0.35, 1.98, 0.08, 0.05, 0xcfd4d8); }
	A.kasten('farbe', (u0 + u1) / 2, v0 + 0.92, 2.17, u1 - u0 - 0.8, 0.06, 0.06, 0xdfe3e5);
	// Zigarettenwand hinter der Kasse (neutrale Packungen ohne Marken), Blende darüber
	A.kasten('lack', u1 - 0.07, -15.4, 0.9, 0.06, 3.0, 1.5, 0x2a2d31);
	for (let r = 0; r < 6; r++) for (let k = 0; k < 15; k++) A.schild('w' + [3, 4, 5, 9][(r + k) % 4], u1 - 0.1, -16.8 + k * 0.2, 1.0 + r * 0.23, 0.17, 0.2, -2);
	A.kasten('lack', u1 - 0.1, -15.4, 2.5, 0.12, 3.2, 0.25, BLAU);
	// Autozubehör an der Westwand (Öl, Kekse für die Fahrt, Scheibenreiniger)
	A.kasten('metall', u0 + 0.25, -16.2, 0.0, 0.4, 4.0, 1.8, 0xcdd2d6, 0, { sperre: 1.8 }); A.kasten('lack', u0 + 0.25, -16.2, 1.8, 0.42, 4.0, 0.12, 0x2a2d31);
	for (const y of [0.25, 0.7, 1.15, 1.55]) for (let v = -17.9; v < -14.5; v += 0.2) A.schild('w' + (10 + (Math.round(v * 5) % 2 ? 1 : 0)), u0 + 0.47, v, y, 0.14, 0.21, 2);
	// Zeitschriften: Ständer an der Ostwand neben dem Eingang
	A.kasten('metall', u1 - 0.3, -13.0, 0.0, 0.5, 1.4, 1.6, 0x8d9296, 0, { sperre: 1.6 });
	for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) A.schild('mag' + ((r + k) % 4), u1 - 0.58, -13.55 + k * 0.215, 0.35 + r * 0.33, 0.2, 0.28, -2);
	// Backshop-Vitrine mit Brötchen, Kaffeeautomat und Wurstgrill (links neben dem Eingang)
	A.kasten('lack', -5.0, -12.3, 0.02, 2.2, 0.7, 1.0, 0xe9ecee, 0, { sperre: 1.1 }); A.kasten('farbe', -5.0, -12.3, 1.02, 2.4, 0.78, 0.05, BLAUD);
	A.kasten('glas', -5.0, -12.3, 1.07, 2.1, 0.62, 0.38, 0xffffff); A.schild('brot', -5.0, -11.935, 0.12, 2.0, 0.78, 1); A.kasten('leucht', -5.0, -12.3, 1.45, 2.1, 0.6, 0.03, 0xfff0d8);
	A.kasten('lack', -3.4, -12.4, 0.02, 0.6, 0.6, 1.1, 0xd8d4c8, 0, { sperre: 1.1 }); A.kasten('farbe', -3.4, -12.4, 1.12, 0.62, 0.62, 0.05, 0x8d9296); for (let k = 0; k < 5; k++) A.zyl('lack', -3.55 + (k % 3) * 0.15, -12.35, 1.17, 0.025, 0.025, 0.2, 0xc8412f, 6);
	for (const uu of [-6.6, -5.95]) { A.kasten('lack', uu, -12.4, 0.02, 0.5, 0.5, 1.8, 0x2a2d31, 0, { sperre: 1.8 }); A.kasten('farbe', uu, -12.16, 1.2, 0.3, 0.02, 0.35, 0x9fc0cc); A.kasten('farbe', uu, -12.16, 0.7, 0.2, 0.05, 0.12, 0xefe9dc); A.kasten('leucht', uu, -12.15, 1.62, 0.26, 0.02, 0.06, 0xffe0a0); }
	// Kassentresen mit Kasse, Bonrolle, Süßwaren am Rand
	A.kasten('lack', 5.6, -12.6, 0.02, 2.6, 0.8, 1.0, 0x1a4a8a, 0, { sperre: 1.1 }); A.kasten('farbe', 5.6, -12.6, 1.02, 2.8, 0.9, 0.05, 0xdfe3e5);
	A.kasten('farbe', 5.2, -12.7, 1.07, 0.42, 0.34, 0.12, 0x15191c); A.kasten('farbe', 5.2, -12.6, 1.19, 0.4, 0.04, 0.22, 0x9fc0cc); A.kasten('farbe', 6.2, -12.7, 1.07, 0.3, 0.2, 0.05, 0x2a2d31);
	for (let k = 0; k < 6; k++) A.schild('w' + (3 + k % 3), 4.55 + k * 0.1, -12.18, 1.07, 0.09, 0.13, 1);
	// Eistruhe mit Glasdeckel, Fußmatte, zwei Stehtische am Fenster
	A.kasten('lack', -0.2, -18.5, 0.02, 1.9, 0.8, 0.85, 0xe9ecee, 0, { sperre: 0.9 }); A.kasten('glas', -0.2, -18.5, 0.87, 1.8, 0.7, 0.06, 0xffffff); A.schild('eistruhe', -0.2, -18.09, 0.35, 1.5, 0.375, 1);
	A.kasten('farbe', 0, -11.45, 0.125, 1.9, 0.9, 0.015, 0x2a2d31); A.kasten('farbe', 0, -11.45, 0.135, 1.8, 0.8, 0.005, 0x1b57b8);
	for (const uu of [3.0, -2.2]) { A.zyl('metall', uu, -11.55, 0.12, 0.04, 0.04, 1.0, 0x6d7378, 8); A.zyl('lack', uu, -11.55, 1.12, 0.32, 0.32, 0.04, 0xdfe3e5, 12); A.zyl('farbe', uu, -11.55, 0.12, 0.2, 0.2, 0.03, 0x2a2d31, 10); Z.sitze.push({ x: A.xz(uu - 0.6, -11.55)[0], y: A.g + 0.75, z: A.xz(uu - 0.6, -11.55)[1], richtung: Math.atan2(A.r(1, 0)[0], A.r(1, 0)[1]), art: 'bank' }); A.zyl('lack', uu - 0.6, -11.55, 0.12, 0.17, 0.17, 0.02, 0x2a2d31, 8); A.zyl('metall', uu - 0.6, -11.55, 0.12, 0.03, 0.03, 0.62, 0x6d7378, 6); }
	info.punkte = { kaffee: [-5.0, -12.9], kasse: [5.6, -13.2], wurst: [-3.4, -12.9], kuehl: [-1.5, -19.3] };
	A.schild('angebot', -5.0, v0 + 0.02, 1.4, 0.9, 0.9, 1);
}

// ---------------------------------------------------------------- SB-Waschplätze (Dach 17,7 × 7 m bei u −52…−35, v −14…−7), offen nach +v
function wasch(A, Z, info) {
	const u0 = -52.2, u1 = -34.8, v0 = -14.1, v1 = -7.0, H = 3.6, n = 3, w = (u1 - u0) / n;
	A.kasten('farbe', (u0 + u1) / 2, (v0 + v1) / 2, H, u1 - u0 + 0.3, v1 - v0 + 0.3, 0.28, 0xc9ced2); A.platte('innen', u0 - 0.15, u1 + 0.15, v0 - 0.15, v1 + 0.15, H - 0.01, false, 0xd8dcde, 1);
	A.platte('trapez', u0 - 0.15, u1 + 0.15, v0 - 0.15, v1 + 0.15, H + 0.29, true, 0xffffff, 0.8);
	A.kasten('lack', (u0 + u1) / 2, v1 + 0.2, H - 0.12, u1 - u0 + 0.4, 0.12, 0.6, BLAU); A.kasten('lack', (u0 + u1) / 2, v0 - 0.2, H - 0.12, u1 - u0 + 0.4, 0.12, 0.6, BLAU);
	for (let i = 0; i <= n; i++) { const u = u0 + i * w; A.kasten('beton', u, (v0 + v1) / 2 - 0.3, 0, 0.3, v1 - v0 - 0.6, 2.4, 0xb9b7b0, 0, { sperre: 2.4 }); A.kasten('metall', u, v1 - 0.12, 0, 0.3, 0.3, H, WEISS, 0, { sperre: true }); }
	for (let i = 0; i < n; i++) { const uc = u0 + (i + 0.5) * w; for (const dv of [-1.6, 1.6]) A.kasten('leucht', uc, (v0 + v1) / 2 + dv, H - 0.075, 0.14, 5.4, 0.04, 0xeaf4ff); A.kasten('leucht', uc, v1 + 0.19, 0.0, 0.0, 0.0, 0.0, 0xffffff); const [lx, lz] = A.xz(uc, (v0 + v1) / 2 + 0.6); Z.lichter.push({ x: lx, y: A.g + 3.3, z: lz, staerke: 30, farbe: 0xe8f2ff, weit: 11, box: true }); }
	for (let i = 0; i < n; i++) {
		const uc = u0 + (i + 0.5) * w; info.waschbox.push({ u: uc, v: (v0 + v1) / 2, w, i });
		A.flaeche('platte', [[uc - w / 2 + 0.2, v0 + 0.3], [uc + w / 2 - 0.2, v0 + 0.3], [uc + w / 2 - 0.2, v1 + 0.6], [uc - w / 2 + 0.2, v1 + 0.6]], B_PFLASTER, 0.045, { rang: 5 });   // folgt dem Boden (Räder und Bild gleich)
		A.kasten('lack', uc + w / 2 - 0.9, v0 + 0.45, 0, 0.5, 0.35, 1.55, BLAU, 0, { sperre: 1.6 }); A.schild('zapf', uc + w / 2 - 0.9, v0 + 0.64, 1.0, 0.32, 0.38, 1);
		A.schildRot('waschen', uc, v1 + 0.35, 2.3, 0.7, 1.0, 1, 0);
		A.rohr('gummi', uc + w / 2 - 0.9, v0 + 0.7, 1.9, 0.02, 1.4, 'v', 0x17181a, 6);
	}
	for (let k = 0; k < 3; k++) { const uu = u0 + 1.0 + k * 6.5; A.zyl('metall', uu, v1 + 3.6, 0, 0.04, 0.04, 6.0, 0xdfe3e5, 6); A.kasten('farbe', uu + 0.4, v1 + 3.6, 5.0, 0.8, 0.02, 0.5, k % 2 ? 0xd8232a : 0xf4f4f4); }   // rot-weiße Fahnen
	A.schildRot('aralRaute', u0 - 3.2, -2.5, 2.1, 1.4, 1.4, 1, 0);
}

// ---------------------------------------------------------------- Staubsauger, Luft/Wasser, Laternen
function umfeld(A, Z, info) {
	// Staubsauger-Plätze vor der Portalwaschhalle (Luftbild: Halle u −70…−57, v −18…−2; Anbau bis u −52): Reihe an der Nordostfront, Autos stehen davor
	for (let i = 0; i < 3; i++) { const u = -67.2 + i * 3.0, v = -1.2; A.kasten('lack', u, v, 0.0, 0.5, 0.4, 1.7, BLAU, 0, { sperre: 1.8 }); A.rohr('gummi', u, v + 0.28, 1.3, 0.04, 1.0, 'v', SCHWARZ, 6); info.saugerStellen.push({ u, v: v + 0.4 }); }
	A.zyl('metall', -62.2, -0.9, 0, 0.04, 0.04, 2.4, 0xdfe3e5, 6); A.schild('saugen', -62.2, -0.82, 1.4, 1.0, 1.0, 1);
	// befestigte Fläche mit Stellplätzen vor der Halle (Luftbild: Asphalt mit weißen Stellplatzlinien u −71…−50, v −1,8…9)
	A.flaeche('asphalt', [[-72, -1.8], [-50, -1.8], [-50, 9.5], [-72, 9.5]], B_ASPHALT, 0.034, { rang: 3 });
	for (let u = -71; u <= -50; u += 2.6) A.strich([[u, 2.2], [u, 7.6]], 0.1, 0xf4f4f0); A.strich([[-71, 7.6], [-50.2, 7.6]], 0.08, 0xf4f4f0);
	// Portalwaschhalle (Halle des Spiels): Torbeschriftung, Ampel am Tor, Preisschild
	A.kasten('lack', -63.5, -1.93, 3.1, 7.2, 0.1, 0.75, 0x0a5fb4); A.schild('portalTor', -63.5, -1.86, 3.15, 6.8, 0.65, 1);
	for (const u of [-68, -63.5, -59]) { A.kasten('farbe', u, -2.05, 3.0, 0.5, 0.18, 0.1, 0x3a3d41); A.kasten('leucht', u, -1.95, 3.0, 0.4, 0.04, 0.05, 0xfff0d8); const [lx, lz] = A.xz(u, 0.4); Z.lichter.push({ x: lx, y: A.g + 3.0, z: lz, staerke: 28, farbe: 0xfff0d8, weit: 10, box: true }); }
	A.zyl('metall', -56.2, 0.4, 0, 0.05, 0.05, 2.7, 0x6d7378, 6); A.kasten('farbe', -56.2, 0.4, 2.0, 0.28, 0.22, 0.8, 0x15171a);
	A.kugel('leucht', -56.2, 0.27, 2.62, 0.07, 0xff3020, 8); A.kugel('farbe', -56.2, 0.27, 2.4, 0.07, 0x3a3a20, 8); A.kugel('farbe', -56.2, 0.27, 2.18, 0.07, 0x1d3a22, 8);
	A.zyl('metall', -73.4, 0.2, 0, 0.05, 0.05, 2.2, 0xdfe3e5, 6); A.kasten('lack', -73.4, 0.2, 1.1, 1.3, 0.1, 1.7, 0x0a5fb4); A.schild('portal', -73.4, 0.26, 1.15, 1.2, 1.6, 1);
	A.kasten('lack', -16, -3.4, 0, 0.7, 0.45, 1.6, BLAU, 0, { sperre: 1.7 }); A.schild('luft', -16, -3.17, 1.15, 0.7, 0.7, 1);
	for (const [u, v] of [[-22, -12.5], [-22, 16], [32, 21.5], [26, -10]]) { A.zyl('metall', u, v, 0, 0.09, 0.07, 7.5, 0x8d9296, 8, { sperre: true }); A.kasten('farbe', u - 0.6, v, 7.45, 1.4, 0.18, 0.12, 0x6d7378); A.kasten('leucht', u - 1.1, v, 7.38, 0.6, 0.14, 0.04, 0xfff0d0); const [x, z] = A.xz(u - 1.1, v); Z.lichter.push({ x, y: A.g + 7.2, z, staerke: 12, farbe: 0xffe2b0, weit: 24 }); }
}
