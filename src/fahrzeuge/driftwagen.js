// Drei erfundene Driftwagen (12.12.2026, Ole: „3 verschiedene typische Driftautos mit coolen Vinyls und getunt“).
// Keine echten Marken, keine Logos: drei typische Bauformen der Drift-Szene, gebaut mit demselben Baukasten wie die Sportwagen
// (sportwagen.js → modell, karosserie.js): Frontmotor, Heckantrieb, lange Haube, Kabine hinten.
//   Kaze RS    – kompaktes 90er-Coupé, weiß mit roten und schwarzen Schrägstreifen, goldene Felgen
//   Ronin GT   – langes 90er-Coupé, schwarz mit neongrünen Flammenzungen, Bronze-Felgen, hoher Flügel
//   Oni Kaku   – kantiges 80er-Coupé, lila/orange zweifarbig, Radlauf-Verbreiterungen, weiße Felgen
// Folierung (vinyl): Farbflächen, die der Baukasten direkt auf die Hülle legt (fleck/strich, kein Bild nötig).
// „Getunt“: ab Werk tiefer, Sportauspuff, Neon, dunkle Scheiben, eigenes Kennzeichen (Tuning-Daten wie aus der Tuning-Halle, tuning.js),
// dazu ein Fahrwerk wie der 3er E90 (Heckantrieb), nur mit mehr Leistung und direkterer Lenkung (Ole 15.12.2026, siehe DRIFT_FAHR).
// Art-Nummern: DRIFT_ART0 … DRIFT_ART0 + 2, hinter dem schnellen Hubschrauber (Art 14). Hinten anfügen, nie umsortieren.
import { Auto, LICHT_AUS, kennzeichen } from '../autos.js';
import { baueKarosserie } from './karosserie.js';
import { modell } from './sportwagen.js';

// ---------- Folierungen ----------
const schraeg = (m, farbe, s0, breit, y0, y1, hub, dicke) => m.fleck('trim', farbe, [{ s: s0, y0, y1: y0 + dicke }, { s: s0 + breit, y0: y1 - dicke + hub, y1: y1 + hub }], { versatz: 0.006 });
function vinylKaze(m, P) { // weiß: drei rote Schrägstreifen über die Tür, schwarze Konterstreifen, schwarzer Schweller, Sponsorbalken hinten
	for (let i = 0; i < 3; i++) schraeg(m, 0xd11a1f, 1.95 + i * 0.3, 0.55, 0.32, 0.62, 0.06, 0.11);
	for (let i = 0; i < 2; i++) schraeg(m, 0x111214, 2.18 + i * 0.3, 0.5, 0.36, 0.6, 0.05, 0.035);
	m.fleck('trim', 0x111214, [{ s: 0.55, y0: 0.27, y1: 0.33 }, { s: P.L - 0.55, y0: 0.27, y1: 0.33 }], { versatz: 0.006 });
	m.fleck('trim', 0x111214, [{ s: P.L - 0.95, y0: 0.62, y1: 0.68 }, { s: P.L - 0.45, y0: 0.62, y1: 0.68 }], { versatz: 0.006 });
	m.fleck('trim', 0xd11a1f, [{ s: P.L - 0.95, y0: 0.55, y1: 0.59 }, { s: P.L - 0.6, y0: 0.55, y1: 0.59 }], { versatz: 0.006 });
	m.kreis('trim', 0xf4f4f4, { s: 1.32, y: 0.6, r: 0.13 }, { versatz: 0.007 }); m.kreis('trim', 0x111214, { s: 1.32, y: 0.6, r: 0.09 }, { versatz: 0.009 });
	m.strich('trim', 0xd11a1f, [[0.3, P.gurt[0] - 0.02], [P.dachA, P.gurt[2] - 0.02], [P.L - 0.3, P.gurt[3] - 0.03]], 0.02);
}
function vinylRonin(m, P) { // schwarz: neongrüne Flammenzungen vom Vorderrad nach hinten, grüner Zierstrich, oranger Kern
	const g = 0x7ed321, o = 0xff8a1a;
	const zungen = [[0.95, 0.36, 0.48, 1.4, 0.44], [0.95, 0.46, 0.58, 1.9, 0.53], [0.95, 0.56, 0.7, 1.55, 0.66], [1.3, 0.4, 0.52, 2.5, 0.47], [1.3, 0.52, 0.64, 2.9, 0.6]];
	for (const [s0, y0, y1, s1, ys] of zungen) m.fleck('trim', g, [{ s: s0, y0, y1 }, { s: (s0 + s1) / 2, y0: y0 + 0.02, y1: y1 - 0.02 }, { s: s1, y0: ys - 0.005, y1: ys + 0.005 }], { versatz: 0.006 });
	for (const [s0, y0, y1, s1, ys] of zungen.slice(3)) m.fleck('trim', o, [{ s: s0 + 0.08, y0: y0 + 0.035, y1: y1 - 0.035 }, { s: s0 + (s1 - s0) * 0.55, y0: ys - 0.004, y1: ys + 0.004 }], { versatz: 0.008 });
	m.fleck('trim', g, [{ s: 0.4, y0: 0.6, y1: 0.7 }, { s: 0.9, y0: 0.6, y1: 0.7 }], { versatz: 0.006 });
	m.strich('trim', g, [[1.5, P.gurt[1] + 0.01], [P.dachE, P.gurt[2] + 0.01], [P.L - 0.25, P.gurt[3]]], 0.018);
	m.fleck('trim', g, [{ s: P.L - 0.9, y0: 0.32, y1: 0.36 }, { s: P.L - 0.3, y0: 0.32, y1: 0.36 }], { versatz: 0.006 });
}
function vinylOni(m, P) { // lila oben, orange unten, gelbe Trennlinie, schwarze Radläufe, gelbe Startnummer-Fläche
	m.fleck('trim', 0xff7a12, [{ s: 0.15, y0: 0.26, y1: 0.5 }, { s: P.L - 0.15, y0: 0.26, y1: 0.5 }], { versatz: 0.006 });
	m.fleck('trim', 0xffd21a, [{ s: 0.2, y0: 0.5, y1: 0.545 }, { s: P.L - 0.2, y0: 0.5, y1: 0.545 }], { versatz: 0.007 });
	m.fleck('trim', 0xffd21a, [{ s: 1.75, y0: 0.58, y1: 0.76 }, { s: 2.2, y0: 0.58, y1: 0.76 }], { versatz: 0.007 });
	m.fleck('trim', 0x111214, [{ s: 1.82, y0: 0.62, y1: 0.72 }, { s: 1.87, y0: 0.62, y1: 0.72 }, { s: 2.0, y0: 0.62, y1: 0.72 }, { s: 2.05, y0: 0.62, y1: 0.72 }], { versatz: 0.009 });
	m.radlauf?.(0x111214, 0.09, 0.03);
}

// ---------- Formen (Maße wie in sportwagen.js: s = Abstand vom Bug, y = Höhe) ----------
export const DRIFT_MODELLE = {
	kaze: modell({ name: 'kaze', L: 4.30, W: 0.86, H: 1.29, radstand: 2.4, vorn: 0.85, radR: 0.32, reifen: 0.245, nase: 0.52, haube: [0.78, 0.82, 0.86], wsFuss: 1.75, dachA: 2.2, dachE: 2.75, hsEnde: 3.6, deck: 0.98,
		gurt: [0.78, 0.8, 0.82, 0.92], sitze: [2.45], sitzY: 0.22, fluegel: 0.12, fluegelB: 1.6, vinyl: vinylKaze,
		felge: { typ: 'v', n: 6, zoll: 17, farbe: 0xc9a13a, bett: 0x15161a } }),
	ronin: modell({ name: 'ronin', L: 4.55, W: 0.9, H: 1.27, radstand: 2.55, vorn: 0.92, radR: 0.33, reifen: 0.26, nase: 0.5, haube: [0.76, 0.8, 0.84], wsFuss: 1.85, dachA: 2.35, dachE: 2.95, hsEnde: 3.85, deck: 0.98,
		gurt: [0.76, 0.78, 0.8, 0.9], sitze: [2.6], sitzY: 0.2, fluegel: 0.24, fluegelB: 1.75, vinyl: vinylRonin,
		felge: { typ: 'doppel', n: 5, zoll: 18, farbe: 0x8a5a2c, bett: 0x15161a } }),
	oni: modell({ name: 'oni', L: 4.25, W: 0.9, H: 1.33, radstand: 2.4, vorn: 0.84, radR: 0.31, reifen: 0.255, nase: 0.6, haube: [0.82, 0.84, 0.86], wsFuss: 1.7, dachA: 2.1, dachE: 2.85, hsEnde: 3.55, deck: 1.02,
		gurt: [0.82, 0.84, 0.86, 0.95], sitze: [2.4], sitzY: 0.24, fluegel: 0.1, fluegelB: 1.55, vinyl: vinylOni,
		felge: { typ: 'v', n: 8, zoll: 17, farbe: 0xf0f1f2, bett: 0x15161a } }),
};

// Fahrwerk (15.12.2026, Ole: „viel zu schwammig … so wie Toms BMW, nur mit mehr PS, ein bisschen aufs Driften ausgelegt, nicht übertrieben“).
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
