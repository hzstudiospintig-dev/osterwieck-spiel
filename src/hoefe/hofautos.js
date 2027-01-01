// Die drei Autos auf dem Hof Ost (Wunsch 14.12.2026): ein weißer Kompaktwagen, ein weißer Familien-Van und ein schwarzes
// kleines Sport-Cabrio – „stehen auf dem Hof einfach verteilt“. Erfundene Namen, keine Markenzeichen (neutrale Plaketten).
// Seit 15.12.2026 (Wunsch: „auf jeden Fall auch fahrbar machen … so wie die anderen Autos auch“) sind es richtige Autos (class Hofauto extends Auto):
// einsteigen, fahren, Mitfahrer, Licht, Hupe, Tuning, Mehrspieler wie bei allen anderen. Sie stehen beim Spielstart fest auf dem Hof
// (spec.ort, wie die Autos auf dem Hof West) und lassen sich auch im Fahrzeug-Menü holen.
// Art-Nummern: HOF_ART0 … HOF_ART0 + 2 = 20, 21, 22, ganz hinten hinter den Kleinflugzeugen (18, 19). Der FUHRPARK in autos.js bleibt
// unverändert, damit Hubschrauber (8), Motorräder (9, 10), Sportwagen (11–13) und Driftwagen (15–17) ihre Nummern behalten (Netz,
// gespeicherte Rennergebnisse). Kennung der drei festen Wagen im Netz = ihre Art (20–22; geholte Fahrzeuge beginnen bei 100).
import { baueKarosserie } from '../fahrzeuge/karosserie.js';
import { MODELLE } from '../fahrzeuge/modelle.js';
import { VAN, CABRIO } from '../fahrzeuge/alltag3.js';
import { Auto, kennzeichen, LICHT_AUS } from '../autos.js';

// Karosserien von Van und Cabrio: src/fahrzeuge/alltag3.js (seit 29.12.2026 nach Fotos der Vorbilder neu gebaut)

// Die drei Wagen: form = Karosserie, Lack, Kennzeichen (15.12.2026), Stellplatz in den Metern des Hofs (x, z) und Fahrtrichtung w (Bogenmaß, 0 = nach Süden).
// antrieb/fahr/technik wie im FUHRPARK (autos.js): Fahrwerte nach dem echten Vorbild, Datenblatt aus dem Gedächtnis (nicht nachgeschlagen).
// ort (Stellplatz in Spielmetern) trägt der Hof Ost beim Spielstart ein (Badersleben.autoOrt), weil nur er seine Lage kennt.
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
