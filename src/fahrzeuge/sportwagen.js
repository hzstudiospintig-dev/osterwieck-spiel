// Drei erfundene Sportwagen (Rennmodus, 07.12.2026): keine echten Marken, keine Logos, nur der Baukasten aus karosserie.js mit
// bewusst wenigen Einzelteilen (Handy): Hülle + Scheiben + Leuchten + Heckflügel, keine Feinheiten (kein `fein`).
// Art-Nummern im Netz und im Fahrzeug-Menü: SPORT_ART0 … SPORT_ART0 + 2, direkt hinter den Motorrädern (Hinten anfügen, nie umsortieren).
// Maße s/y/x wie in modelle.js (s = Abstand vom Bug, y = Höhe, Fahrtrichtung +Z). Fahrphysik: Datenblatt `technik` wie bei den
// Serienautos (stimmeAb in autos.js), dazu `fahr` mit mehr Zugkraft und mehr Seitenhalt als die Alltagsautos.
import { Auto, LICHT_AUS, kennzeichen } from '../autos.js';
import { baueKarosserie, FARBE as F } from './karosserie.js';

// Die Hülle aus Eckwerten: L, W (halbe Breite), nase/heck = Höhe der Seitenlinie an den Enden, wsFuss/dachA/dachE/hsEnde = s-Werte der Kabine
function koerper(P) {
	const { L, W, H } = P;
	const oben = [[0, P.nase - 0.02], [0.008, P.nase + 0.1], [0.025, P.nase + 0.2], [0.07, P.nase + 0.27], [0.25, P.haube[0]], [P.wsFuss * 0.5, P.haube[1]], [P.wsFuss, P.haube[2]],
		[P.dachA - 0.3, H - 0.17], [P.dachA, H - 0.075], [P.dachA + 0.35, H - 0.01], [(P.dachA + P.dachE) / 2, H], [P.dachE, H - 0.02], [P.hsEnde - 0.3, P.deck + 0.1], [P.hsEnde, P.deck + 0.025],
		[L - 0.18, P.deck], [L - 0.06, P.deck - 0.13], [L - 0.012, P.deck - 0.33], [L, P.deck - 0.43]];
	const schulter = [[0, P.nase - 0.05], [0.012, P.nase + 0.07], [0.04, P.nase + 0.17], [0.1, P.nase + 0.23], [0.4, P.gurt[0]], [P.wsFuss, P.gurt[1]], [P.dachA, P.gurt[2]], [P.hsEnde - 0.3, P.gurt[3]],
		[L - 0.2, P.gurt[3] - 0.02], [L - 0.07, P.gurt[3] - 0.12], [L, P.gurt[3] - 0.42]];
	const unten = [[0, 0.31], [0.02, 0.24], [0.08, 0.18], [0.3, 0.14], [0.55, 0.125], [L - 0.7, 0.125], [L - 0.35, 0.17], [L - 0.12, 0.25], [L - 0.03, 0.31], [L, 0.35]];
	const breite = [[0, W * 0.34], [0.008, W * 0.44], [0.03, W * 0.6], [0.07, W * 0.73], [0.14, W * 0.83], [0.3, W * 0.915], [0.55, W * 0.97], [1.0, W], [L - 1.0, W], [L - 0.5, W * 0.985],
		[L - 0.25, W * 0.94], [L - 0.12, W * 0.87], [L - 0.04, W * 0.75], [L, W * 0.54]];
	return { oben, schulter, unten, breite };
}

function modell(P) {
	const { L, W } = P, k = koerper(P);
	return {
		name: P.name, tueren: 2, L, B: W * 2, H: P.H, radstand: P.radstand, vorn: P.vorn, radR: P.radR, spur: W - 0.15, einzug: 0.4, reifenBreite: P.reifen, felge: P.felge,
		...k,
		frontscheibe: [P.wsFuss, P.dachA + 0.25], heckscheibe: [P.dachE + 0.2, P.hsEnde], band: [P.wsFuss + 0.01, P.hsEnde - 0.01],
		fenster: [{ u: [[P.wsFuss + 0.17, 0.05], [P.dachE + 0.45, 0.05]], o: [[P.wsFuss + 0.17, 0.05], [P.wsFuss + 0.27, 0.8], [P.dachA + 0.35, 0.92], [P.dachE, 0.9], [P.dachE + 0.45, 0.05]] }],
		saeulen: [],
		spiegel: { s: P.wsFuss + 0.2, y: P.gurt[1] + 0.12, kappe: 0x0a0b0c }, sitzVorn: P.sitze[0], sitzHinten: P.sitze[1],
		details(m) {
			// Vorn: dunkler Lufteinlass, schmale Scheinwerferbänder, Kennzeichen
			m.fleck('trim', F.plastik, [{ x: -0.55, y0: 0.33, y1: 0.44 }, { x: 0.55, y0: 0.33, y1: 0.44 }], { mitte: true, teil: 8 });
			m.fleck('trim', F.lampe, [{ u: 0.44, y0: P.nase + 0.01, y1: P.nase + 0.07 }, { u: 0.62, y0: P.nase + 0.04, y1: P.nase + 0.13 }, { u: 0.78, y0: P.nase + 0.09, y1: P.nase + 0.17 }], { teil: 3, reihen: 2 });
			m.fleck('lichtV', 0xffffff, [{ u: 0.5, y0: P.nase + 0.03, y1: P.nase + 0.05 }, { u: 0.74, y0: P.nase + 0.075, y1: P.nase + 0.1 }], { teil: 2, versatz: 0.015 });
			m.kennzeichen(0.5, P.deck - 0.2);
			// Hinten: durchgehendes Leuchtenband, Diffusor
			m.fleck('lichtH', 0xffffff, [{ x: -0.62, y0: P.deck - 0.2, y1: P.deck - 0.14 }, { x: 0.62, y0: P.deck - 0.2, y1: P.deck - 0.14 }], { hinten: true, mitte: true, teil: 10, versatz: 0.012 });
			m.fleck('trim', F.plastik, [{ x: -0.6, y0: 0.3, y1: 0.4 }, { x: 0.6, y0: 0.3, y1: 0.4 }], { hinten: true, mitte: true, teil: 6 });
			if (P.fluegel) { // fester Heckflügel auf zwei Stützen
				const y = P.deck + P.fluegel, s = L - 0.4;
				m.kasten('trim', 0x0c0d0f, [W * 1.5, 0.028, 0.3], [0, y, s], { spiegeln: false });
				m.kasten('trim', 0x0c0d0f, [0.03, y - P.deck + 0.02, 0.16], [0.42, (y + P.deck) / 2, s], { spiegeln: true });
			}
		},
	};
}

export const SPORT_MODELLE = {
	vektor: modell({ name: 'vektor', L: 4.52, W: 0.95, H: 1.29, radstand: 2.70, vorn: 0.92, radR: 0.335, reifen: 0.27, nase: 0.46, haube: [0.76, 0.84, 0.92], wsFuss: 1.78, dachA: 2.35, dachE: 3.2, hsEnde: 4.0, deck: 0.98,
		gurt: [0.74, 0.86, 0.94, 0.96], sitze: [2.55, 3.35], felge: { typ: 'doppel', n: 5, zoll: 19, farbe: 0x2a2c30, bett: 0x15161a } }),
	zephyr: modell({ name: 'zephyr', L: 4.28, W: 0.97, H: 1.15, radstand: 2.56, vorn: 0.88, radR: 0.33, reifen: 0.285, nase: 0.42, haube: [0.70, 0.78, 0.86], wsFuss: 1.5, dachA: 2.05, dachE: 2.85, hsEnde: 3.55, deck: 0.97,
		gurt: [0.7, 0.8, 0.9, 0.93], sitze: [2.15, 3.0], fluegel: 0.14, felge: { typ: 'v', n: 5, zoll: 19, farbe: 0xc4c8cd, bett: 0x1d1e21 } }),
	orca: modell({ name: 'orca', L: 4.62, W: 0.96, H: 1.36, radstand: 2.80, vorn: 0.90, radR: 0.345, reifen: 0.275, nase: 0.5, haube: [0.82, 0.9, 0.97], wsFuss: 1.75, dachA: 2.45, dachE: 3.3, hsEnde: 4.05, deck: 1.02,
		gurt: [0.79, 0.91, 1.0, 1.0], sitze: [2.55, 3.4], fluegel: 0.1, felge: { typ: 'y', n: 5, zoll: 20, farbe: 0x8a8f96, bett: 0x1d1e21 } }),
};

// Datenblatt (erfunden, in der Klasse echter Sportwagen). fahr: mehr Zugkraft (zug) und Seitenhalt (griffV/griffH) als die Serienautos
export const SPORT_ART0 = 11;
export const SPORTWAGEN = [
	{ modell: 'vektor', typ: 'coupe', farbe: 0xc4161c, metallic: true, name: 'Vektor GT rot', kz: 'HZ OW 111', antrieb: 'heck', fahr: { zug: 10, griffV: 1.2, griffH: 1.28, rutschH: 0.3, traege: 1.0, driftlust: 0.7 },
		technik: { motor: 'V8 Biturbo, 331 kW (450 PS), Heckantrieb, 8-Gang', kw: 331, kg: 1520, vmax: 295, null100: 4.0, cwA: 0.62 }, kurz: 'Heckantrieb · Coupé' },
	{ modell: 'zephyr', typ: 'coupe', farbe: 0xe9b80c, metallic: true, name: 'Zephyr S gelb', kz: 'HZ OW 112', antrieb: 'heck', fahr: { zug: 11, griffV: 1.24, griffH: 1.34, rutschH: 0.38, traege: 0.9, driftlust: 0.6 },
		technik: { motor: 'V6 Biturbo, 368 kW (500 PS), Mittelmotor, 7-Gang DKG', kw: 368, kg: 1380, vmax: 305, null100: 3.7, cwA: 0.58 }, kurz: 'Mittelmotor · Flügel' },
	{ modell: 'orca', typ: 'limousine', farbe: 0x1f4fd0, metallic: true, name: 'Orca RS blau', kz: 'HZ OW 113', antrieb: 'allrad', fahr: { zug: 12, griffV: 1.26, griffH: 1.36, traege: 1.1 },
		technik: { motor: 'V8 Biturbo, 420 kW (571 PS), Allrad, 8-Gang', kw: 420, kg: 1700, vmax: 300, null100: 3.8, cwA: 0.66 }, kurz: 'Allrad · Fließheck' },
];
export const baueSportModell = (spec, glanz = false) => baueKarosserie(SPORT_MODELLE[spec.modell], { farbe: spec.farbe, metallic: spec.metallic, kzMaterial: kennzeichen(spec.kz), glanz, lichtAus: LICHT_AUS });

// Ein Sportwagen ist ein Auto mit anderem Datenblatt (class Sport extends Auto), alles Übrige (Netz, Rammen, Licht, Tuning) läuft wie bei den Autos.
export class Sport extends Auto {
	constructor(id, scene, opt = {}) {
		const art = opt.art ?? SPORT_ART0;
		super(id, scene, { art, spec: SPORTWAGEN[art - SPORT_ART0], baue: baueSportModell, kz: opt.kz, glanz: !!opt.glanz });
		this.istSport = true;
	}
}
