// Wernigerode, Treffpunkt: Umfeld im Umkreis von rund 150 m (31.12.2026): Vorplätze der Autohäuser an der Westseite des Dornbergswegs (Fahnenreihen, Preis-/Markenmaste, Ausstellungsautos auf Betonsockeln im Rasen),
// Verkehrszeichen an den Ausfahrten von Aral und McDonald’s, Hinweisschilder. Die Gebäude der Autohäuser selbst baut das Hallen-System (Vorschlag: S\treff\hallen_vorschlag.json); Straßen, Gehwege, Laternen und Bäume der Kachelbau.
// Rahmen U: Ursprung (5607 / 12622) am Dornbergsweg, u längs der Straße nach SW, v quer nach WNW (Westseite mit Audi und VW); Vorplätze beginnen bei v ≈ 12 (hinter Radweg und Gehweg).
import { Ort, rahmen, hoeheMax } from './wernigerode_treff_bau.js';
import { AX, AZ, ADREH } from './wernigerode_treff_aral.js';

export const UX = 5607, UZ = 12622, UDREH = -122.7;
const SBLAU = 0x1b57b8, GRAU = 0x9aa0a6, DUNKEL = 0x2a2d31;

export function vorabUmfeld() {
	const F = rahmen(UX, UZ, UDREH), auto = (u, v, d, farbe, form = 2) => { const [x, z] = F(u, v); return { x, z, dreh: d, l: form === 2 ? 480 : 450, b: 184, form, f: farbe }; };
	// Ausstellungsautos auf den Sockeln vor dem Audi-Haus (nach Street View: Autos mit der Nase zur Straße, leicht schräg)
	return { frei: [], autos: [auto(14, 17.5, 57 + 7, 0x15161a), auto(26, 17.5, 57 - 5, 0x1d2f63), auto(37, 17.5, 57 + 4, 0xe9ecee, 1)] };
}

export function baueUmfeld(Z) {
	const g = Math.round(Z.hy(UX, UZ) * 100) / 100, U = new Ort(Z, 'umfeld', UX, UZ, UDREH, g);
	const hgt = (u, v) => Z.hy(...U.xz(u, v));
	// Ort mit eigenem Hofboden je Mast (Gelände fällt/steigt entlang der Straße): Masten stehen auf dem Gelände vor Ort
	const mast = (u, v, h, r0, r1, farbe) => { const [x, z] = U.xz(u, v), y = hgt(u, v) - U.g; U.zyl('metall', u, v, y, r0, r1, h, farbe, 8, { sperre: true }); void x; void z; };
	// ---- Audi-Vorplatz: Fahnen (weiß), dunkler Pylon, Sockel mit Ausstellungsautos, Willkommenstafel
	for (let k = 0; k < 6; k++) { const u = 6 + k * 6.4; mast(u, 14.5, 8.0, 0.07, 0.04, 0xdfe3e5); fahne(U, u, 14.5, hgt(u, 14.5) - U.g, 0xf3f4f5, 'fahne'); }
	{ const y = hgt(8.5, 19) - U.g; U.kasten('lack', 8.5, 19, y, 1.1, 0.45, 6.6, 0x4a4e52, 0, { sperre: true }); U.kasten('farbe', 8.5, 19, y + 6.6, 1.1, 0.45, 0.06, 0xbdc3c8); U.kugel('farbe', 8.5, 18.74, y + 5.7, 0.12, 0xe8ecee, 8); }
	for (const [u, d] of [[14, 0], [26, 0], [37, 0]]) { const y = hgt(u, 17.5) - U.g; U.kasten('beton', u, 17.5, y, 5.4, 2.6, 0.2, 0xb4b3ad, d); U.kasten('farbe', u, 17.5, y + 0.19, 5.4, 2.62, 0.03, 0x4a8ad0, d); }
	U.kasten('farbe', 2.5, 15.5, hgt(2.5, 15.5) - U.g + 0.65, 1.5, 0.06, 0.6, 0xc9ced2); U.kasten('farbe', 2.5, 15.5, hgt(2.5, 15.5) - U.g, 0.08, 0.08, 0.7, 0x6d7378);
	// ---- VW-Vorplatz: bunte Fahnen, weißer Pylon mit blauem Kopf, Rasengitterstreifen am Gehweg
	const farbenF = [0x1b57b8, 0xc8202a, 0xe8c21a, 0x2f8a46, 0x1b57b8, 0xf3f4f5, 0xc8202a, 0x1b57b8, 0xe8c21a];
	for (let k = 0; k < 9; k++) { const u = 56 + k * 7.0; mast(u, 14.0, 8.0, 0.07, 0.04, 0xdfe3e5); fahne(U, u, 14.0, hgt(u, 14.0) - U.g, farbenF[k], 'fahneGelb'); }
	{ const y = hgt(72, 17) - U.g; U.kasten('lack', 72, 17, y, 0.9, 0.5, 6.0, 0xeceff1, 0, { sperre: true }); U.kasten('lack', 72, 17, y + 6.0, 1.3, 0.55, 1.3, SBLAU); }
	// ---- Verkehrszeichen: „Vorfahrt gewähren“ an den Ausfahrten (rechts neben der Spur, Blick zur Straße)
	const zeichen = (O, u, v, n, h = 2.3) => { O.zyl('metall', u, v, 0, 0.035, 0.035, h, 0x8d9296, 6); O.schild('vorfahrt', u, v + 0.05 * n, h - 0.5, 0.75, 0.75, n); O.schild('vorfahrt', u, v - 0.05 * n, h - 0.5, 0.75, 0.75, -n); };
	{ const A = new Ort(Z, 'aral', AX, AZ, ADREH, Math.ceil(hoeheMax(Z.hy, AX, AZ, ADREH, -30, 30, -22, 26) * 100) / 100 + 0.03); zeichen(A, 29.8, 21.4, 1); zeichen(A, -31.4, 21.4, 1); A.zyl('metall', -9.6, 22.2, 0, 0.04, 0.04, 2.5, 0x8d9296, 6); A.schild('tankSchild', -9.6, 22.15, 1.2, 0.9, 1.2, 1); A.schild('tankSchild', -9.6, 22.25, 1.2, 0.9, 1.2, -1); }
	return { name: 'umfeld' };
}

// Fahne an einem Mast (Fahnentuch 1,1 × 3,0 m, am Mast festgemacht), mit Bild
function fahne(U, u, v, y, farbe, bild) {
	for (const n of [1, -1]) { U.kasten('farbe', u + 0.58, v, y + 4.8, 1.1, 0.02, 3.0, farbe); U.schild(bild, u + 0.58, v + 0.013 * n, y + 5.0, 1.05, 2.6, n); }
	U.rohr('metall', u + 0.5, v, y + 7.7, 0.015, 1.1, 'u', 0xdfe3e5, 6);
}
