// Die drei Autos auf dem Hof Badersleben (Ole 14.12.2026): ein weißer Kompaktwagen, ein weißer Familien-Van und ein schwarzes
// kleines Sport-Cabrio – „stehen auf dem Hof einfach verteilt“. Erfundene Namen, keine Markenzeichen (neutrale Plaketten).
// Seit 15.12.2026 (Ole: „auf jeden Fall auch fahrbar machen … so wie die anderen Autos auch“) sind es richtige Autos (class Hofauto extends Auto):
// einsteigen, fahren, Mitfahrer, Licht, Hupe, Tuning, Mehrspieler wie bei allen anderen. Sie stehen beim Spielstart fest auf dem Hof
// (spec.ort, wie die Autos auf dem Hof Rimbeck) und lassen sich auch im Fahrzeug-Menü holen.
// Art-Nummern: HOF_ART0 … HOF_ART0 + 2 = 20, 21, 22, ganz hinten hinter den Kleinflugzeugen (18, 19). Der FUHRPARK in autos.js bleibt
// unverändert, damit Hubschrauber (8), Motorräder (9, 10), Sportwagen (11–13) und Driftwagen (15–17) ihre Nummern behalten (Netz,
// gespeicherte Rennergebnisse). Kennung der drei festen Wagen im Netz = ihre Art (20–22; geholte Fahrzeuge beginnen bei 100).
import { FARBE as F, baueKarosserie } from '../fahrzeuge/karosserie.js';
import { MODELLE } from '../fahrzeuge/modelle.js';
import { Auto, kennzeichen, LICHT_AUS } from '../autos.js';

const fein9 = punkte => { const p = [punkte[0]]; for (let i = 1; i < punkte.length; i++) { const a = punkte[i - 1], b = punkte[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.09)); for (let q = 1; q <= n; q++) p.push([a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n]); } return p; };
const fuge = (k, punkte) => k.strich('trim', 0x050506, fein9(punkte), 0.011, { versatz: 0.006 });
const griff = (k, s, y, mat = 'lack', farbe = 0xffffff) => k.kasten(mat, farbe, [0.022, 0.028, 0.17], [k.ring(s)[5][0] + 0.004, y, s], { spiegeln: true });
const plakette = (k, y, hinten = false, r = 0.05) => { k.kreis('chrom', F.chrom, { x: 0, y, r }, { mitte: true, hinten, versatz: 0.012 }); k.kreis('trim', F.plakette, { x: 0, y, r: r * 0.8 }, { mitte: true, hinten, versatz: 0.016 }); };

// ---------- Familien-Van (Vorbild: aktueller Kompakt-Van in Sportausstattung): 4,53 × 1,83 × 1,66 m, Radstand 2,79 m ----------
const VAN = {
	name: 'hofvan', L: 4.527, B: 1.829, H: 1.659, radstand: 2.786, vorn: 0.93, radR: 0.33, spur: 0.785, einzug: 0.38,
	felge: { typ: 'doppel', n: 5, zoll: 17, farbe: 0xd2d6da, bett: 0x1b1c1f },
	oben: [[0, .50], [.008, .63], [.025, .70], [.06, .75], [.15, .81], [.45, .90], [.75, .96], [1.02, 1.02], [1.12, 1.045], [1.3, 1.16], [1.6, 1.38], [1.85, 1.54], [2.05, 1.62], [2.4, 1.656], [3.1, 1.659], [3.8, 1.64], [4.1, 1.61], [4.2, 1.585], [4.27, 1.5], [4.36, 1.25], [4.42, 1.05], [4.46, .95], [4.495, .8], [4.515, .65], [4.527, .55]],
	schulter: [[0, .47], [.012, .60], [.03, .68], [.07, .73], [.16, .79], [.3, .84], [.7, .925], [1.1, .99], [1.4, 1.02], [2.6, 1.04], [3.8, 1.065], [4.2, 1.06], [4.33, 1.02], [4.43, .95], [4.49, .8], [4.527, .55]],
	unten: [[0, .33], [.02, .26], [.08, .21], [.3, .19], [.55, .17], [4.0, .17], [4.25, .22], [4.42, .28], [4.5, .33], [4.527, .38]],
	breite: [[0, .34], [.008, .42], [.025, .52], [.05, .61], [.09, .70], [.14, .77], [.2, .825], [.28, .868], [.38, .895], [.52, .908], [.93, .9145], [3.8, .9145], [4.1, .905], [4.25, .885], [4.35, .85], [4.42, .80], [4.47, .74], [4.5, .66], [4.515, .56], [4.527, .44]],
	frontscheibe: [1.12, 1.95], heckscheibe: [4.21, 4.42], band: [1.13, 4.41],
	fenster: [
		{ u: [[1.5, .05], [2.55, .05]], o: [[1.5, .05], [1.62, .86], [2.55, .92]] },
		{ u: [[2.65, .05], [3.55, .05]], o: [[2.65, .92], [3.55, .92]] },
		{ u: [[3.63, .06], [4.12, .10]], o: [[3.63, .92], [4.0, .88], [4.12, .10]] },
	],
	saeulen: [[2.55, 2.65], [3.55, 3.63]],
	spiegel: { s: 1.5, y: 1.07 }, sitzVorn: 2.35, sitzHinten: 3.25, heckwischer: 0.6, bremslicht: { s: 4.255, y: 1.53, b: 0.34 },
	fein(k) {
		for (const [u0, u1] of [[.50, .58], [.63, .73]]) k.fleck('lichtV', 0xffffff, [{ u: u0, y0: .722, y1: .758 }, { u: u1, y0: .726, y1: .764 }], { teil: 1, reihen: 1, versatz: .015 });
		for (let i = -7; i <= 7; i++) for (const v of [-1, 1]) k.strich('trim', 0x3d4046, [[i * .08 - v * .035, .27], [i * .08 + v * .035, .44]], .006, { typ: 'x', mitte: true, versatz: .012 });
	},
	details(k) {
		// Vorn: flache Scheinwerfer, schmaler Grillschlitz mit Lichtleiste, breiter Lufteinlass der Sportstoßstange
		k.fleck('trim', F.glanz, [{ x: -.40, y0: .69, y1: .755 }, { x: .40, y0: .69, y1: .755 }], { mitte: true, teil: 8 });
		k.fleck('chrom', F.chrom, [{ x: -.40, y0: .728, y1: .736 }, { x: .40, y0: .728, y1: .736 }], { mitte: true, teil: 8, versatz: .011 });
		plakette(k, .752, false, .055);
		k.fleck('trim', 0x23262a, [{ u: .40, y0: .692, y1: .752 }, { u: .55, y0: .69, y1: .766 }, { u: .70, y0: .694, y1: .78 }, { u: .82, y0: .71, y1: .795 }, { u: .885, y0: .75, y1: .805 }], { teil: 3, reihen: 2 });
		k.fleck('lichtV', 0xffffff, [{ u: .41, y0: .696, y1: .707 }, { u: .55, y0: .693, y1: .705 }, { u: .70, y0: .697, y1: .71 }, { u: .82, y0: .713, y1: .727 }], { teil: 2, versatz: .015 });
		k.strich('trim', 0x9a9da1, [[-.44, .78], [0, .787], [.44, .78]], .007, { typ: 'x', mitte: true });
		k.fleck('trim', F.plastik, [{ x: -.66, y0: .32, y1: .42 }, { x: -.58, y0: .26, y1: .45 }, { x: .58, y0: .26, y1: .45 }, { x: .66, y0: .32, y1: .42 }], { mitte: true, teil: 5 });
		k.fleck('trim', F.glanz, [{ x: -.62, y0: .215, y1: .245 }, { x: .62, y0: .215, y1: .245 }], { mitte: true, teil: 8, versatz: .01 });
		k.kennzeichen(.55, .78);
		// Heck: breite, liegende Rückleuchten, glänzender Diffusor, Dachkantenspoiler
		k.fleck('lichtH', 0xffffff, [{ u: .40, y0: 1.0, y1: 1.07 }, { u: .56, y0: .99, y1: 1.085 }, { u: .72, y0: .98, y1: 1.095 }, { u: .84, y0: .975, y1: 1.1 }, { u: .895, y0: .98, y1: 1.1 }, { s: 4.2, y0: 1.02, y1: 1.095 }], { hinten: true, teil: 3, reihen: 2 });
		k.fleck('trim', F.glanz, [{ x: -.68, y0: .31, y1: .42 }, { x: -.60, y0: .28, y1: .45 }, { x: .60, y0: .28, y1: .45 }, { x: .68, y0: .31, y1: .42 }], { mitte: true, hinten: true, teil: 5 });
		k.fleck('trim', F.rotdunkel, [{ u: .62, y0: .47, y1: .498 }, { u: .82, y0: .47, y1: .498 }], { hinten: true, teil: 3 });
		plakette(k, .93, true, .052);
		k.strich('trim', 0x9a9da1, [[.52, .60], [.52, .96]], .009, { typ: 'x', hinten: true });
		k.strich('trim', 0x9a9da1, [[-.52, .595], [0, .59], [.52, .595]], .008, { typ: 'x', hinten: true, mitte: true });
		k.spoiler(4.2, .12, .03);
		// Seite: zwei Türen je Seite, Griffe, glänzende Schwellerleiste
		fuge(k, [[1.33, .99], [1.32, .62], [1.34, .21]]); fuge(k, [[2.6, 1.035], [2.61, .57], [2.6, .21]]); fuge(k, [[3.6, 1.06], [3.58, .88], [3.46, .7], [3.36, .5], [3.35, .21]]);
		griff(k, 2.42, .94); griff(k, 3.4, .96);
		k.fleck('trim', F.glanz, [{ s: 1.33, y0: .18, y1: .22 }, { s: 3.35, y0: .18, y1: .22 }], { teil: 8, versatz: .008 });
	},
};

// ---------- kleines Sport-Cabrio (Vorbild: britischer Kleinwagen als Cabrio in der Sportversion), Stoffverdeck geschlossen: 3,87 × 1,73 × 1,415 m ----------
const CABRIO = {
	name: 'hofcabrio', L: 3.87, B: 1.727, H: 1.415, radstand: 2.495, vorn: 0.76, radR: 0.31, spur: 0.74, einzug: 0.36,
	felge: { typ: 'doppel', n: 5, zoll: 17, farbe: 0x2a2c30, bett: 0x0e0f11 },
	oben: [[0, .48], [.008, .6], [.025, .67], [.06, .72], [.15, .78], [.4, .85], [.7, .9], [.95, .935], [1.05, .95], [1.2, 1.1], [1.38, 1.28], [1.5, 1.37], [1.62, 1.405], [2.0, 1.415], [2.6, 1.40], [2.95, 1.36], [3.15, 1.28], [3.3, 1.14], [3.42, 1.0], [3.55, .96], [3.72, .93], [3.8, .88], [3.84, .74], [3.86, .62], [3.87, .52]],
	schulter: [[0, .46], [.012, .585], [.03, .655], [.07, .70], [.16, .75], [.3, .80], [.7, .87], [1.0, .915], [1.3, .94], [2.4, .955], [3.2, .965], [3.6, .94], [3.76, .89], [3.83, .72], [3.87, .5]],
	unten: [[0, .32], [.02, .25], [.08, .20], [.3, .18], [.5, .165], [3.4, .165], [3.62, .21], [3.78, .27], [3.85, .33], [3.87, .37]],
	breite: [[0, .33], [.008, .41], [.025, .51], [.05, .60], [.09, .68], [.14, .74], [.2, .79], [.28, .825], [.38, .848], [.5, .858], [.76, .8635], [3.2, .8635], [3.45, .855], [3.58, .835], [3.68, .80], [3.75, .75], [3.8, .69], [3.84, .6], [3.86, .5], [3.87, .42]],
	frontscheibe: [1.05, 1.56], heckscheibe: [3.02, 3.28], band: [1.06, 3.27],
	fenster: [
		{ u: [[1.3, .05], [2.3, .05]], o: [[1.3, .05], [1.4, .86], [2.3, .92]] },
		{ u: [[2.38, .06], [2.9, .12]], o: [[2.38, .92], [2.74, .84], [2.9, .12]] },
	],
	saeulen: [[2.3, 2.38]],
	spiegel: { s: 1.3, y: .99 }, sitzVorn: 1.95, sitzHinten: 2.75, innenEnde: 3.1,
	fein(k) {
		// runde Scheinwerfer mit Chromring, runde Zusatzleuchten
		for (const m of [{ u: .57, y: .72, r: .085 }]) { k.kreis('chrom', F.chrom, { ...m, r: m.r * 1.18 }, { versatz: .0125 }); k.kreis('trim', 0x0c0d0f, { ...m, r: m.r * 1.06 }, { versatz: .0135 }); }
	},
	details(k) {
		// Vorn: große runde Scheinwerfer, sechseckiger dunkler Grill mit rotem Zierstreifen, runde Zusatzleuchten, Lufteinlässe
		k.kreis('lichtV', 0xffffff, { u: .57, y: .72, r: .085 }, { versatz: .015 });
		k.fleck('trim', F.glanz, [{ x: -.34, y0: .52, y1: .66 }, { x: -.27, y0: .43, y1: .70 }, { x: .27, y0: .43, y1: .70 }, { x: .34, y0: .52, y1: .66 }], { mitte: true, teil: 4, reihen: 3 });
		k.fleck('trim', 0xc8202a, [{ x: -.27, y0: .585, y1: .6 }, { x: .27, y0: .585, y1: .6 }], { mitte: true, teil: 6, versatz: .012 });
		plakette(k, .765, false, .04);
		k.kreis('lichtV', 0xffffff, { u: .55, y: .40, r: .042 }, { versatz: .015 });
		k.fleck('trim', F.plastik, [{ x: -.40, y0: .29, y1: .40 }, { x: .40, y0: .29, y1: .40 }], { mitte: true, teil: 6 });
		k.strich('trim', 0x4a4d52, [[-.36, .775], [0, .785], [.36, .775]], .007, { typ: 'x', mitte: true });
		k.kennzeichen(.49, .62);
		// Heck: hochkant stehende Rückleuchten, mittiger Doppelauspuff, dunkler Diffusor
		k.fleck('lichtH', 0xffffff, [{ u: .55, y0: .70, y1: .9 }, { u: .64, y0: .68, y1: .92 }, { u: .73, y0: .69, y1: .915 }, { u: .78, y0: .72, y1: .89 }], { hinten: true, teil: 3, reihen: 3 });
		k.fleck('trim', F.plastik, [{ x: -.48, y0: .27, y1: .38 }, { x: .48, y0: .27, y1: .38 }], { mitte: true, hinten: true, teil: 6 });
		for (const x of [-.07, .07]) { k.kreis('chrom', F.chrom, { x, y: .3, r: .042 }, { hinten: true, versatz: .014 }); k.kreis('trim', 0x050505, { x, y: .3, r: .03 }, { hinten: true, versatz: .017 }); }
		plakette(k, .82, true, .04);
		k.strich('trim', 0x4a4d52, [[-.5, .68], [0, .675], [.5, .68]], .008, { typ: 'x', hinten: true, mitte: true });
		k.verdeck(1.57, 3.03); // Stoffdach (Ole 15.12.: als Stoffdach erkennbar)
		// Seite: eine Tür je Seite, Griff, Verdeck-Naht
		fuge(k, [[1.18, .93], [1.17, .6], [1.19, .2]]); fuge(k, [[2.34, .955], [2.35, .55], [2.34, .2]]);
		griff(k, 2.15, .9, 'chrom', F.chrom);
		k.fleck('trim', F.glanz, [{ s: 1.18, y0: .17, y1: .21 }, { s: 2.9, y0: .17, y1: .21 }], { teil: 8, versatz: .008 });
	},
};

// Die drei Wagen: form = Karosserie, Lack, Kennzeichen (echte, von Ole bestätigt 15.12.2026), Stellplatz in den Metern des Hofs (x, z) und Fahrtrichtung w (Bogenmaß, 0 = nach Süden).
// antrieb/fahr/technik wie im FUHRPARK (autos.js): Fahrwerte nach dem echten Vorbild, Datenblatt aus dem Gedächtnis (nicht nachgeschlagen).
// ort (Stellplatz in Spielmetern) trägt der Hof Badersleben beim Spielstart ein (Badersleben.autoOrt), weil nur er seine Lage kennt.
export const HOF_ART0 = 20;
export const HOFAUTOS = [
	// weißer Kompakter, längs vor dem Nordflügel. Vorbild: Kompaktwagen der 8. Generation in Sportausstattung, 1,5-l-Turbo-Mildhybrid mit Doppelkupplung
	{ modell: 'hofkompakt', typ: 'kompakt', name: 'Bode 8 Sport weiß', form: () => ({ ...MODELLE.golf8, name: 'hofkompakt', marke: null }), farbe: 0xf0f1f1, metallic: false, kz: 'HZ L 211', x: 18.06, z: -67.17, w: 1.218,
		antrieb: 'front', fahr: { traege: 0.95 }, plaetze: 5,
		technik: { motor: '1,5 l Turbo Mildhybrid, 110 kW (150 PS), Frontantrieb, 7-Gang DKG', kw: 110, kg: 1380, vmax: 224, null100: 8.5, cwA: 0.61 } },
	// weißer Van in der Remise, Nase zum Hof. Vorbild: neuester Kompakt-Van in Sportausstattung: schwerer, hoher Aufbau, träger, weniger Seitenhalt
	{ modell: 'hofvan', typ: 'van', name: 'Holtemme Family Sport weiß', form: () => VAN, farbe: 0xeeefee, metallic: false, kz: 'HZ LE 71', x: 18.9, z: -48.4, w: Math.PI,
		antrieb: 'front', fahr: { traege: 1.28, griffV: 0.96, griffH: 1.06, daempf: 1.3 }, plaetze: 5,
		technik: { motor: '1,5 l Turbo, 110 kW (150 PS), Frontantrieb, 7-Gang DKG', kw: 110, kg: 1535, vmax: 209, null100: 8.9, cwA: 0.74 } },
	// schwarzes Cabrio unter dem Vordach der Scheune. Vorbild: kleines britisches Sport-Cabrio in der schärfsten Version: Frontantrieb mit viel Biss
	// (mehr Halt und Zugkraft vorn, schiebt unter Gas weniger über die Vorderräder, dreht leicht ein), kurz und leicht, vier Plätze
	{ modell: 'hofcabrio', typ: 'cabrio', name: 'Ilse S Cabrio schwarz', form: () => CABRIO, farbe: 0x0c0d0f, metallic: true, kz: 'WR E 211', x: 23.06, z: -56.68, w: 2.796,
		antrieb: 'front', fahr: { zug: 7.6, griffV: 1.13, griffH: 1.13, rutschV: 0.2, traege: 0.86, daempf: 1.1, driftlust: 0.6, lenkRate: 10 }, plaetze: 4,
		technik: { motor: '2,0 l Turbo, 170 kW (231 PS), Frontantrieb, 8-Gang Sportautomatik', kw: 170, kg: 1395, vmax: 241, null100: 6.5, cwA: 0.72 } },
];
// Baut das 3D-Modell eines Hof-Autos (gleiche Rückgabe wie baueAuto in autos.js); glanz = Klarlack (nur starke Stufen)
export const baueHofModell = (spec, glanz = false) => baueKarosserie(spec.form(), { farbe: spec.farbe, metallic: spec.metallic, kzMaterial: kennzeichen(spec.kz), glanz, lichtAus: LICHT_AUS });

// Ein Hof-Auto ist ein Auto mit eigenem Datenblatt und eigener Karosserie; alles Übrige (Netz, Rammen, Licht, Hupe, Tuning) läuft wie bei den Autos.
export class Hofauto extends Auto {
	constructor(id, scene, opt = {}) {
		const art = opt.art ?? HOF_ART0, spec = HOFAUTOS[art - HOF_ART0];
		super(id, scene, { art, spec, baue: baueHofModell, kz: opt.kz, glanz: !!opt.glanz });
		this.istHofauto = true;
		this.sitze = this.sitze.slice(0, spec.plaetze); this.plaetze = this.plaetze.slice(0, spec.plaetze); // Cabrio: vier Plätze
	}
}
