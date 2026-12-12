// Drei erfundene Sportwagen (Rennmodus): keine echten Marken, keine Logos (nur abgewandelte Embleme im GTA-Stil, embleme.js), nur der Baukasten
// aus karosserie.js mit bewusst wenigen Einzelteilen (Handy): Hülle + Scheiben + Leuchten (+ Flügel, Einlass), keine Feinheiten (kein `fein`).
// Seit 08.12.2026: Fornace 8 (roter Mittelmotor-Keil), Taurino Mantis (gelbgrüner Keil), Pfeiler RS (silberner Heckmotor-Wagen mit Flügel).
// Sitzhöhe: Die Sitze und die Figur liegen UNTER dem Dach. sitzY (Hüfthöhe der Sitzenden, Standard bei Alltagsautos 0,5) ist hier je Modell tief,
// die Gürtellinie (gurt) liegt höchstens 0,43 m unter dem Dach, denn die Sitzlehnen im Baukasten reichen 0,40 m über die Gürtellinie.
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

export function modell(P) { // auch für die Driftwagen (driftwagen.js)
	const { L, W } = P, k = koerper(P);
	return {
		name: P.name, tueren: 2, L, B: W * 2, H: P.H, radstand: P.radstand, vorn: P.vorn, radR: P.radR, spur: W - 0.15, einzug: 0.4, reifenBreite: P.reifen, felge: P.felge,
		...k,
		frontscheibe: [P.wsFuss, P.dachA + 0.25], heckscheibe: [P.dachE + 0.2, P.hsEnde], band: [P.wsFuss + 0.01, P.hsEnde - 0.01],
		fenster: [{ u: [[P.wsFuss + 0.17, 0.05], [P.dachE + 0.45, 0.05]], o: [[P.wsFuss + 0.17, 0.05], [P.wsFuss + 0.27, 0.8], [P.dachA + 0.35, 0.92], [P.dachE, 0.9], [P.dachE + 0.45, 0.05]] }],
		saeulen: [],
		spiegel: { s: P.wsFuss + 0.2, y: P.gurt[1] + 0.12, kappe: 0x0a0b0c }, sitzVorn: P.sitze[0], sitzHinten: P.sitze[0] + 0.02, sitzY: P.sitzY, // zwei Sitze: die hinteren Lehnen liegen deckungsgleich hinter den vorderen
		details(m) {
			// Vorn: dunkler Lufteinlass, schmale Scheinwerferbänder, Kennzeichen
			m.fleck('trim', F.plastik, [{ x: -0.55, y0: 0.33, y1: 0.44 }, { x: 0.55, y0: 0.33, y1: 0.44 }], { mitte: true, teil: 8 });
			m.fleck('trim', F.lampe, [{ u: 0.44, y0: P.nase + 0.01, y1: P.nase + 0.07 }, { u: 0.62, y0: P.nase + 0.04, y1: P.nase + 0.13 }, { u: 0.78, y0: P.nase + 0.09, y1: P.nase + 0.17 }], { teil: 3, reihen: 2 });
			m.fleck('lichtV', 0xffffff, [{ u: 0.5, y0: P.nase + 0.03, y1: P.nase + 0.05 }, { u: 0.74, y0: P.nase + 0.075, y1: P.nase + 0.1 }], { teil: 2, versatz: 0.015 });
			m.kennzeichen(0.5, P.deck - 0.2);
			if (P.marke) { m.emblem(P.marke, P.nase + 0.05); m.emblem(P.marke, P.deck - 0.05, true, 0.8); }
			if (P.rund) { // runde Scheinwerfer auf den Kotflügeln
				m.kreis('trim', F.lampe, { x: P.rund[0], y: P.rund[1], r: P.rund[2] }, { versatz: 0.012 });
				m.kreis('lichtV', 0xffffff, { x: P.rund[0], y: P.rund[1], r: P.rund[2] * 0.62 }, { versatz: 0.02 });
			}
			if (P.einlass) m.fleck('trim', F.plastik, P.einlass.map(([s0, y0, y1]) => ({ s: s0, y0, y1 })), { teil: 2, reihen: 2 }); // seitlicher Lufteinlass vor dem Hinterrad
			// Hinten: durchgehendes Leuchtenband, Diffusor
			m.fleck('lichtH', 0xffffff, [{ x: -0.62, y0: P.deck - 0.2, y1: P.deck - 0.14 }, { x: 0.62, y0: P.deck - 0.2, y1: P.deck - 0.14 }], { hinten: true, mitte: true, teil: 10, versatz: 0.012 });
			m.fleck('trim', F.plastik, [{ x: -0.6, y0: 0.3, y1: 0.4 }, { x: 0.6, y0: 0.3, y1: 0.4 }], { hinten: true, mitte: true, teil: 6 });
			if (P.fluegel) { // fester Heckflügel auf zwei Stützen
				const y = P.deck + P.fluegel, s = L - 0.4;
				m.kasten('trim', 0x0c0d0f, [W * (P.fluegelB ?? 1.5), 0.028, 0.3], [0, y, s], { spiegeln: false });
				m.kasten('trim', 0x0c0d0f, [0.03, y - P.deck + 0.02, 0.16], [(P.fluegelB ?? 1.5) * W * 0.28, (y + P.deck) / 2, s], { spiegeln: true });
			}
			if (P.vinyl) P.vinyl(m, P); // Folierung (Driftwagen)
		},
	};
}

export const SPORT_MODELLE = {
	// Mittelmotor-Coupé, niedrige Nase, steile Kabine nach vorn gerückt, lange Heckscheibe mit Stützen
	fornace: modell({ name: 'fornace', marke: 'fornace', L: 4.60, W: 0.98, H: 1.20, radstand: 2.65, vorn: 0.95, radR: 0.34, reifen: 0.29, nase: 0.40, haube: [0.72, 0.77, 0.82], wsFuss: 1.55, dachA: 2.0, dachE: 2.5, hsEnde: 3.4, deck: 0.95,
		gurt: [0.7, 0.72, 0.73, 0.9], sitze: [2.3], sitzY: 0.14, einlass: [[2.7, 0.52, 0.62], [2.95, 0.4, 0.68], [3.25, 0.5, 0.62]],
		felge: { typ: 'v', n: 5, zoll: 20, farbe: 0x2b2d31, bett: 0x15161a } }),
	// Keil: sehr flache Haube, Kabine weit vorn, kantiger Rücken, breite Schultern
	taurino: modell({ name: 'taurino', marke: 'taurino', L: 4.52, W: 0.99, H: 1.20, radstand: 2.62, vorn: 0.92, radR: 0.335, reifen: 0.295, nase: 0.33, haube: [0.62, 0.67, 0.72], wsFuss: 1.45, dachA: 2.0, dachE: 2.55, hsEnde: 3.4, deck: 0.92,
		gurt: [0.62, 0.72, 0.74, 0.88], sitze: [2.3], sitzY: 0.11, einlass: [[2.75, 0.5, 0.6], [3.0, 0.38, 0.66], [3.4, 0.48, 0.6]],
		felge: { typ: 'doppel', n: 5, zoll: 20, farbe: 0x1f2124, bett: 0x15161a } }),
	// Heckmotor-Coupé: runde Scheinwerfer, hohe Haube mit Kotflügeln, Kabine mittig, Dach fließt zum Heck, großer Heckflügel
	pfeiler: modell({ name: 'pfeiler', marke: 'pfeiler', L: 4.57, W: 0.955, H: 1.28, radstand: 2.46, vorn: 0.90, radR: 0.345, reifen: 0.3, nase: 0.5, haube: [0.8, 0.86, 0.9], wsFuss: 1.55, dachA: 2.0, dachE: 2.75, hsEnde: 3.75, deck: 1.0,
		gurt: [0.76, 0.8, 0.82, 0.92], sitze: [2.25], sitzY: 0.19, fluegel: 0.19, fluegelB: 1.75, rund: [0.6, 0.66, 0.085],
		felge: { typ: 'doppel', n: 5, zoll: 20, farbe: 0xb4b8be, bett: 0x15161a } }),
};

// Datenblatt (erfunden, in der Klasse echter Sportwagen). fahr: mehr Zugkraft (zug) und Seitenhalt (griffV/griffH) als die Serienautos
export const SPORT_ART0 = 11;
export const SPORTWAGEN = [
	{ modell: 'fornace', typ: 'coupe', farbe: 0xc4161c, metallic: true, name: 'Fornace 8 rot', kz: 'HZ OW 111', antrieb: 'heck', fahr: { zug: 11, griffV: 1.24, griffH: 1.3, rutschH: 0.34, traege: 0.95, driftlust: 0.65 },
		technik: { motor: 'V8 Biturbo, 530 kW (720 PS), Mittelmotor, 7-Gang DKG', kw: 530, kg: 1440, vmax: 330, null100: 2.9, cwA: 0.62 }, kurz: 'Mittelmotor · schnellster' },
	{ modell: 'taurino', typ: 'coupe', farbe: 0xa6d117, metallic: true, name: 'Taurino Mantis grün', kz: 'HZ OW 112', antrieb: 'allrad', fahr: { zug: 12, griffV: 1.28, griffH: 1.38, traege: 1.1 },
		technik: { motor: 'V10 Sauger, 470 kW (640 PS), Allrad, 7-Gang DKG', kw: 470, kg: 1420, vmax: 325, null100: 2.9, cwA: 0.6 }, kurz: 'Allrad · Keil' },
	{ modell: 'pfeiler', typ: 'coupe', farbe: 0xc3c7cc, metallic: true, name: 'Pfeiler RS silber', kz: 'HZ OW 113', antrieb: 'heck', fahr: { zug: 10, griffV: 1.3, griffH: 1.42, rutschH: 0.3, traege: 0.85, driftlust: 0.7 },
		technik: { motor: 'Boxer 4,0 l Sauger, 386 kW (525 PS), Heckmotor, 7-Gang DKG', kw: 386, kg: 1450, vmax: 295, null100: 3.2, cwA: 0.7 }, kurz: 'Heckmotor · Flügel · wendig' },
];
export const baueSportModell = (spec, glanz = false) => baueKarosserie(SPORT_MODELLE[spec.modell], { farbe: spec.farbe, metallic: spec.metallic, kzMaterial: kennzeichen(spec.kz), glanz, lichtAus: LICHT_AUS });

// Ein Sportwagen ist ein Auto mit anderem Datenblatt (class Sport extends Auto), alles Übrige (Netz, Rammen, Licht, Tuning) läuft wie bei den Autos.
export class Sport extends Auto {
	constructor(id, scene, opt = {}) {
		const art = opt.art ?? SPORT_ART0;
		super(id, scene, { art, spec: SPORTWAGEN[art - SPORT_ART0], baue: baueSportModell, kz: opt.kz, glanz: !!opt.glanz });
		this.istSport = true;
		this.sitze = this.sitze.slice(0, 2); this.plaetze = this.plaetze.slice(0, 2); // Sportwagen: zwei Sitze
	}
}
