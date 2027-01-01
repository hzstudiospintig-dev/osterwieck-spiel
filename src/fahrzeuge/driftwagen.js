// Drei erfundene Driftwagen (12.12.2026, Wunsch: „3 verschiedene typische Driftautos mit coolen Vinyls und getunt“).
// Keine echten Marken, keine Logos: drei typische Bauformen der Drift-Szene, gebaut mit demselben Baukasten wie die Sportwagen
// (sportwagen.js → modell, karosserie.js): Frontmotor, Heckantrieb, lange Haube, Kabine hinten.
//   Kaze RS    – kompaktes 90er-Coupé, weiß mit roten und schwarzen Schrägstreifen, goldene Felgen
//   Ronin GT   – langes 90er-Coupé, schwarz mit neongrünen Flammenzungen, Bronze-Felgen, hoher Flügel
//   Oni Kaku   – kantiges 80er-Coupé, lila/orange zweifarbig, Radlauf-Verbreiterungen, weiße Felgen
// Folierung (vinyl): Farbflächen, die der Baukasten direkt auf die Hülle legt (fleck/strich, kein Bild nötig).
// „Getunt“: ab Werk tiefer, Sportauspuff, Neon, dunkle Scheiben, eigenes Kennzeichen (Tuning-Daten wie aus der Tuning-Halle, tuning.js),
// dazu ein Fahrwerk wie der 3er E90 (Heckantrieb), nur mit mehr Leistung und direkterer Lenkung (Wunsch 15.12.2026, siehe DRIFT_FAHR).
// Art-Nummern: DRIFT_ART0 … DRIFT_ART0 + 2, hinter dem schnellen Hubschrauber (Art 14). Hinten anfügen, nie umsortieren.
import { Auto, LICHT_AUS, kennzeichen } from '../autos.js';
import { baueKarosserie } from './karosserie.js';
import { modell, feld, lamellen, endrohr, fluegelBlatt, splitter } from './sportwagen.js';

// ---------- Folierungen ----------
const schraeg = (m, farbe, s0, breit, y0, y1, hub, dicke) => m.fleck('trim', farbe, [{ s: s0, y0, y1: y0 + dicke }, { s: s0 + breit, y0: y1 - dicke + hub, y1: y1 + hub }], { versatz: 0.006 });
function vinylKaze(m, P) { // weiß: drei rote Schrägstreifen über die Tür, schwarze Konterstreifen, schwarzer Schweller, Sponsorbalken hinten
	for (let i = 0; i < 3; i++) schraeg(m, 0xd11a1f, 1.95 + i * 0.3, 0.55, 0.32, 0.62, 0.06, 0.11);
	for (let i = 0; i < 2; i++) schraeg(m, 0x111214, 2.18 + i * 0.3, 0.5, 0.36, 0.6, 0.05, 0.035);
	m.fleck('trim', 0x111214, [{ s: 0.55, y0: 0.27, y1: 0.33 }, { s: P.L - 0.55, y0: 0.27, y1: 0.33 }], { versatz: 0.006 });
	m.fleck('trim', 0x111214, [{ s: P.L - 0.95, y0: 0.62, y1: 0.68 }, { s: P.L - 0.45, y0: 0.62, y1: 0.68 }], { versatz: 0.006 });
	m.fleck('trim', 0xd11a1f, [{ s: P.L - 0.95, y0: 0.55, y1: 0.59 }, { s: P.L - 0.6, y0: 0.55, y1: 0.59 }], { versatz: 0.006 });
	m.kreis('trim', 0xf4f4f4, { s: 1.62, y: 0.49, r: 0.1 }, { versatz: 0.007 }); m.kreis('trim', 0x111214, { s: 1.62, y: 0.49, r: 0.09 }, { versatz: 0.009 });
	m.strich('trim', 0xd11a1f, [[0.3, P.gurt[0] - 0.02], [P.dachA, P.gurt[2] - 0.02], [P.L - 0.3, P.gurt[3] - 0.03]], 0.02);
}
function vinylRonin(m, P) { // schwarz: neongrüne Flammenzungen vom Vorderrad nach hinten, grüner Zierstrich, oranger Kern
	const g = 0x7ed321, o = 0xff8a1a;
	const zungen = [[1.36, 0.3, 0.4, 1.9, 0.35], [1.36, 0.36, 0.48, 2.2, 0.43], [1.36, 0.56, 0.68, 2.1, 0.64], [1.36, 0.42, 0.54, 2.7, 0.49], [1.36, 0.5, 0.62, 3.05, 0.58]];
	for (const [s0, y0, y1, s1, ys] of zungen) m.fleck('trim', g, [{ s: s0, y0, y1 }, { s: (s0 + s1) / 2, y0: y0 + 0.02, y1: y1 - 0.02 }, { s: s1, y0: ys - 0.005, y1: ys + 0.005 }], { versatz: 0.006 });
	for (const [s0, y0, y1, s1, ys] of zungen.slice(3)) m.fleck('trim', o, [{ s: s0 + 0.08, y0: y0 + 0.035, y1: y1 - 0.035 }, { s: s0 + (s1 - s0) * 0.55, y0: ys - 0.004, y1: ys + 0.004 }], { versatz: 0.008 });
	m.fleck('trim', g, [{ s: 0.24, y0: 0.42, y1: 0.46 }, { s: 0.48, y0: 0.4, y1: 0.5 }], { versatz: 0.006 });
	m.strich('trim', g, [[1.5, P.gurt[1] + 0.01], [P.dachE, P.gurt[2] + 0.01], [P.L - 0.25, P.gurt[3]]], 0.018);
	m.fleck('trim', g, [{ s: P.L - 0.9, y0: 0.32, y1: 0.36 }, { s: P.L - 0.3, y0: 0.32, y1: 0.36 }], { versatz: 0.006 });
}
function vinylOni(m, P) { // lila oben, orange unten, gelbe Trennlinie, schwarze Radläufe, gelbe Startnummer-Fläche
	m.fleck('trim', 0xff7a12, [{ s: 0.15, y0: 0.26, y1: 0.5 }, { s: P.L - 0.15, y0: 0.26, y1: 0.5 }], { versatz: 0.006 });
	m.fleck('trim', 0xffd21a, [{ s: 0.2, y0: 0.5, y1: 0.545 }, { s: P.L - 0.2, y0: 0.5, y1: 0.545 }], { versatz: 0.007 });
	m.fleck('trim', 0xffd21a, [{ s: 1.75, y0: 0.58, y1: 0.76 }, { s: 2.2, y0: 0.58, y1: 0.76 }], { versatz: 0.007 });
	m.fleck('trim', 0x111214, [{ s: 1.83, y0: 0.62, y1: 0.72 }, { s: 2.12, y0: 0.62, y1: 0.72 }], { versatz: 0.012 });
	m.radlauf?.(0x111214, 0.09, 0.03);
}

// ---------- Formen (Maße wie in sportwagen.js: s = Abstand vom Bug, y = Höhe) ----------
const SCHWARZ = 0x08090a;
// Gemeinsam: Splitter, Ladeluftkühler im Maul, Schwellerleiste, Diffusorfinnen, dickes Endrohr
function driftFein(m, P, { splitterY = 0.2, kuehler = [0.36, 0.27, 0.41], rohr = [0.5, 0.31, 0.06], finnen = [-0.3, -0.1, 0.1, 0.3] } = {}) {
	splitter(m, splitterY, 0.06);
	feld(m, 'trim', 0x7d838a, [[-kuehler[0], kuehler[1] + 0.012, kuehler[2] - 0.012], [kuehler[0], kuehler[1] + 0.012, kuehler[2] - 0.012]], { achse: 'x', mitte: true, teil: 8, versatz: 0.0105 }); // Ladeluftkühler
	lamellen(m, -kuehler[0], kuehler[0], kuehler[1], kuehler[2], 5, { achse: 'x', mitte: true, teil: 6, farbe: 0x3a3e44, versatz: 0.0125 });
	feld(m, 'trim', 0x0d0e10, [[P.vorn + P.radR + 0.1, 0.13, 0.2], [P.vorn + P.radstand - P.radR - 0.1, 0.13, 0.2]], { achse: 's', teil: 8, versatz: 0.022 });
	for (const x of finnen) m.kasten('trim', 0x141518, [0.012, 0.09, 0.2], [x, 0.285, P.L - 0.1], { spiegeln: false });
	endrohr(m, rohr[0], rohr[1], rohr[2]);
	m.kasten('trim', 0xd9261c, [0.02, 0.035, 0.09], [-0.42, 0.25, -0.01], { spiegeln: false }); // Abschleppöse vorn
}
const seitenfenster = (P, spitz = 0.42) => [{ u: [[P.wsFuss + 0.17, 0.05], [P.dachE - 0.1, 0.05]], o: [[P.wsFuss + 0.17, 0.05], [P.wsFuss + 0.28, 0.72], [P.dachA + 0.25, 0.92], [P.dachE - 0.1, 0.92]] }, { u: [[P.dachE, 0.06], [P.dachE + spitz, 0.08]], o: [[P.dachE, 0.9], [P.dachE + 0.12, 0.86], [P.dachE + spitz, 0.08]] }];
const drift = P => modell({ ...P, fenster: seitenfenster(P, P.spitz), saeulen: [[P.dachE - 0.1, P.dachE]], tuer: [P.wsFuss + 0.1, P.dachE - 0.04] });
export const DRIFT_MODELLE = {
	// Kompaktes 90er-Coupé: schmale geschlitzte Scheinwerfer, rundes Maul, zwei runde Rückleuchten je Seite, flacher Flügel
	kaze: drift({ name: 'kaze', L: 4.42, W: 0.845, H: 1.27, radstand: 2.525, vorn: 0.86, radR: 0.32, reifen: 0.255, spur: 0.725, nase: 0.46, haube: [0.76, 0.84, 0.9], wsFuss: 1.6, dachA: 2.2, dachE: 2.72, hsEnde: 3.55, deck: 0.98,
		gurt: [0.74, 0.86, 0.89, 0.96], sitze: [2.4], sitzY: 0.22, einzug: 0.6, kotfluegel: [[0.3, 0], [0.55, 0.02], [0.9, 0.025], [1.4, 0]], huefte: [[0.35, 0], [0.86, 0.035], [1.35, 0.005], [2.6, 0.005], [3.38, 0.045], [3.9, 0.015], [4.3, 0]],
		sicke: [[0.4, 0.66], [1.6, 0.7], [3.4, 0.76], [4.3, 0.78]], sickeTief: 0.018, kzV: 0.5, kzH: 0.66, vinyl: vinylKaze,
		details(m, P) {
			feld(m, 'trim', SCHWARZ, [[-0.42, 0.26, 0.42], [0.42, 0.26, 0.42]], { achse: 'x', mitte: true, teil: 8 }); feld(m, 'trim', SCHWARZ, [[0.52, 0.28, 0.38], [0.68, 0.27, 0.4], [0.76, 0.3, 0.4]]);
			feld(m, 'trim', 0x9aa1a9, [[0.4, 0.56, 0.6], [0.56, 0.57, 0.655], [0.7, 0.59, 0.7], [0.78, 0.63, 0.715]], { reihen: 3, neig: 0.5 }); feld(m, 'lichtV', 0xffffff, [[0.5, 0.585, 0.615], [0.6, 0.595, 0.64]], { teil: 2, versatz: 0.015, neig: 0.5 }); feld(m, 'trim', 0xd9730d, [[0.755, 0.63, 0.69], [0.79, 0.645, 0.7]], { versatz: 0.013, neig: 0.5, teil: 1 });
			feld(m, 'trim', 0x4a0a0c, [[0.34, 0.72, 0.87], [0.6, 0.72, 0.875], [0.76, 0.74, 0.875], [0.81, 0.76, 0.87]], { hinten: true, reihen: 2 });
			for (const x of [0.43, 0.6]) m.kreis('lichtH', 0xffffff, { x, y: 0.797, r: 0.057 }, { hinten: true, versatz: 0.013, n: 12 });
			feld(m, 'trim', SCHWARZ, [[-0.55, 0.24, 0.38], [0.55, 0.24, 0.38]], { achse: 'x', mitte: true, hinten: true, teil: 6 });
			fluegelBlatt(m, { b: 1.42, tiefe: 0.24, y: 1.16, s: P.L - 0.24, yDeck: 0.97, sx: 0.5, platte: 0.1 });
		},
		fein(m, P) {
			driftFein(m, P); m.kreis('chrom', 0xe3e6ea, { u: 0.655, y: 0.65, r: 0.03 }, { versatz: 0.0145, neig: 0.5 });
			for (const x of [0.43, 0.6]) m.kreis('trim', 0xffb0a0, { x, y: 0.797, r: 0.02 }, { hinten: true, versatz: 0.0155 });
			for (const i of [0, 1, 2]) m.kasten('trim', SCHWARZ, [0.22, 0.008, 0.035], [0.3, m.fO(0.85 + i * 0.07) + 0.001, 0.85 + i * 0.07], { rx: 0.13 }); // Haubenschlitze
		},
		felge: { typ: 'v', n: 6, zoll: 18, farbe: 0xc9a13a, bett: 0x15161a } }),
	// Langes 90er-Coupé: breite flache Doppelscheinwerfer, vier runde Rückleuchten, Lufthutze, hoher Flügel
	ronin: drift({ name: 'ronin', L: 4.6, W: 0.875, H: 1.31, radstand: 2.665, vorn: 0.9, radR: 0.332, reifen: 0.27, spur: 0.755, nase: 0.5, haube: [0.8, 0.88, 0.94], wsFuss: 1.68, dachA: 2.3, dachE: 2.85, hsEnde: 3.7, deck: 1.02,
		gurt: [0.78, 0.9, 0.93, 1.0], sitze: [2.52], sitzY: 0.24, einzug: 0.58, kotfluegel: [[0.3, 0], [0.55, 0.02], [0.95, 0.03], [1.45, 0]], huefte: [[0.35, 0], [0.9, 0.045], [1.4, 0.005], [2.8, 0.005], [3.55, 0.05], [4.05, 0.02], [4.5, 0]],
		sicke: [[0.4, 0.7], [1.7, 0.74], [3.5, 0.8], [4.5, 0.82]], sickeTief: 0.02, kzV: 0.52, kzH: 0.62, vinyl: vinylRonin,
		details(m, P) {
			feld(m, 'trim', SCHWARZ, [[-0.5, 0.25, 0.43], [0.5, 0.25, 0.43]], { achse: 'x', mitte: true, teil: 8 }); feld(m, 'trim', SCHWARZ, [[-0.3, 0.63, 0.69], [0.3, 0.63, 0.69]], { achse: 'x', mitte: true, teil: 6 });
			feld(m, 'trim', 0x14161a, [[0.36, 0.615, 0.7], [0.56, 0.615, 0.72], [0.72, 0.63, 0.735], [0.82, 0.66, 0.74]], { reihen: 3, neig: 0.25 });
			for (const u of [0.46, 0.62]) m.kreis('lichtV', 0xffffff, { u, y: 0.663, r: 0.034 }, { versatz: 0.015, neig: 0.25, n: 12 });
			feld(m, 'trim', 0xd9730d, [[0.775, 0.655, 0.72], [0.815, 0.668, 0.728]], { versatz: 0.013, neig: 0.25, teil: 1 });
			feld(m, 'trim', 0x17181b, [[-0.78, 0.76, 0.92], [0.78, 0.76, 0.92]], { achse: 'x', mitte: true, hinten: true, teil: 12 });
			for (const x of [0.4, 0.61]) m.kreis('lichtH', 0xffffff, { x, y: 0.84, r: 0.068 }, { hinten: true, versatz: 0.013, n: 14 });
			feld(m, 'trim', SCHWARZ, [[-0.6, 0.24, 0.4], [0.6, 0.24, 0.4]], { achse: 'x', mitte: true, hinten: true, teil: 6 });
			fluegelBlatt(m, { b: 1.6, tiefe: 0.3, y: 1.36, s: P.L - 0.28, yDeck: 1.01, sx: 0.44, platte: 0.17 });
			for (let i = 0; i < 1; i++) m.kasten('trim', SCHWARZ, [0.62, 0.02, 0.1], [0, m.fO(1.1) + 0.012, 1.1], { spiegeln: false, rx: 0.1 }); // Haubenauslass
		},
		fein(m, P) {
			driftFein(m, P, { kuehler: [0.44, 0.26, 0.42], rohr: [0.52, 0.32, 0.065], finnen: [-0.36, -0.18, 0, 0.18, 0.36] });
			for (const x of [0.4, 0.61]) { m.kreis('trim', 0x2a0506, { x, y: 0.84, r: 0.04 }, { hinten: true, versatz: 0.015, n: 12 }); m.kreis('trim', 0xff6a5a, { x, y: 0.84, r: 0.02 }, { hinten: true, versatz: 0.0165 }); }
			for (const u of [0.46, 0.62]) m.kreis('chrom', 0xe3e6ea, { u, y: 0.663, r: 0.046 }, { versatz: 0.0128, neig: 0.25, n: 12 });
		},
		felge: { typ: 'doppel', n: 5, zoll: 18, farbe: 0x8a5a2c, bett: 0x15161a } }),
	// Kantiges 80er-Coupé: Rechteckscheinwerfer im schwarzen Grill, Stoßstangen mit Leiste, angesetzte Radläufe, Jalousie auf der Heckscheibe
	oni: drift({ name: 'oni', L: 4.24, W: 0.835, H: 1.32, radstand: 2.4, vorn: 0.79, radR: 0.31, reifen: 0.255, spur: 0.745, nase: 0.56, haube: [0.86, 0.9, 0.94], wsFuss: 1.42, dachA: 2.0, dachE: 2.62, hsEnde: 3.42, deck: 1.0,
		gurt: [0.84, 0.9, 0.92, 0.97], sitze: [2.25], sitzY: 0.25, einzug: 0.5, spitz: 0.5, huefte: [[0.3, 0], [0.79, 0.04], [1.3, 0], [2.6, 0], [3.19, 0.045], [3.7, 0.005], [4.2, 0]],
		sicke: [[0.35, 0.72], [4.2, 0.77]], sickeTief: 0.016, haubenkante: 1, kzV: 0.42, kzH: 0.66, vinyl: vinylOni,
		details(m, P) {
			feld(m, 'trim', SCHWARZ, [[-0.68, 0.61, 0.75], [0.68, 0.61, 0.75]], { achse: 'x', mitte: true, teil: 12 });
			feld(m, 'trim', 0xaab0b7, [[0.42, 0.625, 0.735], [0.65, 0.625, 0.735]], { achse: 'x', teil: 4, versatz: 0.0105 }); feld(m, 'lichtV', 0xffffff, [[0.44, 0.645, 0.72], [0.56, 0.645, 0.72]], { achse: 'x', teil: 3, versatz: 0.015 });
			feld(m, 'trim', 0xd9730d, [[0.7, 0.62, 0.74], [0.775, 0.63, 0.74]], { teil: 3 });
			feld(m, 'trim', SCHWARZ, [[-0.45, 0.25, 0.38], [0.45, 0.25, 0.38]], { achse: 'x', mitte: true, teil: 8 });
			feld(m, 'trim', 0x17181b, [[-0.6, 0.52, 0.565], [0.6, 0.52, 0.565]], { achse: 'x', mitte: true, teil: 10 }); feld(m, 'trim', 0x17181b, [[-0.6, 0.55, 0.6], [0.6, 0.55, 0.6]], { achse: 'x', mitte: true, hinten: true, teil: 10 });
			feld(m, 'lichtH', 0xffffff, [[0.36, 0.72, 0.87], [0.66, 0.72, 0.87], [0.76, 0.73, 0.865]], { hinten: true, reihen: 2 }); feld(m, 'trim', 0xd9730d, [[0.68, 0.79, 0.86], [0.77, 0.79, 0.855]], { hinten: true, versatz: 0.013 }); feld(m, 'trim', 0xdedede, [[0.38, 0.73, 0.775], [0.5, 0.73, 0.775]], { hinten: true, versatz: 0.013, achse: 'x' });
			feld(m, 'trim', SCHWARZ, [[-0.5, 0.25, 0.38], [0.5, 0.25, 0.38]], { achse: 'x', mitte: true, hinten: true, teil: 6 });
			fluegelBlatt(m, { b: 1.36, tiefe: 0.2, y: 1.12, s: P.L - 0.18, yDeck: 0.99, sx: 0.55, platte: 0.08 });
		},
		fein(m, P) {
			driftFein(m, P, { splitterY: 0.215 }); lamellen(m, -0.4, 0.4, 0.61, 0.75, 4, { achse: 'x', mitte: true, teil: 6 }); lamellen(m, 0.37, 0.74, 0.72, 0.87, 2, { hinten: true, farbe: 0x4a0a0c, versatz: 0.0135 });
			for (let i = 0; i < 6; i++) { const s = 2.86 + i * 0.09; m.kasten('trim', 0x101113, [1.02, 0.01, 0.07], [0, m.fO(s) + 0.028, s], { spiegeln: false, rx: -0.12 }); } // Jalousie
		},
		felge: { typ: 'v', n: 8, zoll: 17, farbe: 0xf0f1f2, bett: 0x15161a } }),
};

// Fahrwerk (15.12.2026, Wunsch: „viel zu schwammig … so wie ein echter BMW, nur mit mehr PS, ein bisschen aufs Driften ausgelegt, nicht übertrieben“).
// Grundlage sind die Werte des 3er E90 (ANTRIEB.heck in autos.js): hinten mehr Halt als vorn, also ohne Gas neutral und ruhig (vorher war das
// Heck immer lose: griffH 0.98 < griffV 1.18, das Auto schwamm schon beim Geradeauslenken). Dazu etwas mehr Seitenhalt (Sportreifen), eine
// direktere Lenkung (lenkRate 11 statt 8) und mehr Dämpfung. Das Heck kommt nur mit Gas (rutschH) und pendelt sich bei vollem Einschlag und
// Vollgas bei ca. 30–40° ein, statt zum Dreher zu werden (driftHalt); Gas weg oder Gegenlenken fängt es in gut 1 s (fang).
// Gemessen mit werkzeug/pruefe_fahrwerk.js (Vergleich mit dem E90 steht in ANFORDERUNGEN.md, Abschnitt G2).
const DRIFT_FAHR = { zug: 8.5, griffV: 1.04, griffH: 1.08, rutschH: 0.8, driftHalt: 0.6, traege: 0.98, daempf: 1.12, gegenlenk: 0.7, fang: 1.3, driftlust: 0.8, lenkRate: 11 };
export const DRIFT_ART0 = 15;
export const DRIFTWAGEN = [
	{ modell: 'kaze', typ: 'coupe', farbe: 0xf0f1f2, metallic: false, name: 'Kaze RS weiß', kz: 'KAZE 7', antrieb: 'heck', fahr: { ...DRIFT_FAHR },
		tuning: { h: 3, ap: 2, n: 2, g: 2, k: 'KAZE 7' },
		technik: { motor: '2,0 l Vierzylinder Turbo, 250 kW (340 PS), Heckantrieb, 6-Gang', kw: 250, kg: 1240, vmax: 250, null100: 4.6, cwA: 0.66 }, kurz: 'Drift · kompakt · wendig' },
	{ modell: 'ronin', typ: 'coupe', farbe: 0x0d0e10, metallic: true, name: 'Ronin GT schwarz', kz: 'RONIN', antrieb: 'heck', fahr: { ...DRIFT_FAHR, zug: 9.5, traege: 1.05, rutschH: 0.88, driftHalt: 0.65 },
		tuning: { h: 3, ap: 2, n: 5, g: 3, k: 'RONIN' },
		technik: { motor: '3,0 l Reihensechser Biturbo, 330 kW (450 PS), Heckantrieb, 6-Gang', kw: 330, kg: 1420, vmax: 270, null100: 4.1, cwA: 0.68 }, kurz: 'Drift · viel Leistung · lang' },
	{ modell: 'oni', typ: 'coupe', farbe: 0x5b2a9e, metallic: true, name: 'Oni Kaku lila', kz: 'ONI 13', antrieb: 'heck', fahr: { ...DRIFT_FAHR, zug: 8, traege: 0.93, rutschH: 0.7, driftHalt: 0.7 },
		tuning: { h: 3, ap: 1, n: 8, g: 2, k: 'ONI 13' },
		technik: { motor: '1,6 l Vierzylinder Sauger, 180 kW (245 PS), Heckantrieb, 5-Gang', kw: 180, kg: 1010, vmax: 225, null100: 5.2, cwA: 0.7 }, kurz: 'Drift · leicht · verspielt' },
];
export const baueDriftModell = (spec, glanz = false) => baueKarosserie(DRIFT_MODELLE[spec.modell], { farbe: spec.farbe, metallic: spec.metallic, kzMaterial: kennzeichen(spec.kz), glanz, lichtAus: LICHT_AUS });

// Ein Driftwagen ist ein Auto mit anderem Datenblatt und ab Werk getunt (Tuning-Halle kann es weiter ändern)
export class Drift extends Auto {
	constructor(id, scene, opt = {}) {
		const art = opt.art ?? DRIFT_ART0, spec = DRIFTWAGEN[art - DRIFT_ART0];
		super(id, scene, { art, spec, baue: baueDriftModell, kz: opt.kz, glanz: !!opt.glanz });
		this.istDrift = true;
		this.sitze = this.sitze.slice(0, 2); this.plaetze = this.plaetze.slice(0, 2); // zwei Sitze
		this.werksTuning = { ...spec.tuning }; this.setzeTuning(this.werksTuning);
	}
}
