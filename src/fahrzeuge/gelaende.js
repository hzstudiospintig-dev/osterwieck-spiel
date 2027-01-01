// Drei Geländewagen (29.12.2026): großer SUV, hoher Geländewagen mit groben Reifen, großer Pickup mit Ladefläche zum Mitfahren.
// Karosserien: gelaende_formen.js und gelaende_pickup.js. Alles Übrige (Netz, Rammen, Licht, Hupe, Tuning) läuft wie bei den Autos.
// Art-Nummern 26, 27, 28 hinter dem Challenger (25); nie ändern (Netz, gespeicherte Ergebnisse).
// fahr.gelaende 0…1 = wie wenig Wiese, Acker und Feldweg bremsen und rutschen · stufe = Höhe einer Kante in m, die der Wagen ohne Stoß überrollt ·
// feder = Härte der Federung (1,3 = normales Auto) · weg = Federweg in m. Fahrwerte nach Datenblättern der Vorbilder, gerundet.
import { baueKarosserie } from './karosserie.js';
import { BROCKEN, HUYWALD } from './gelaende_formen.js';
import { FALLSTEIN, LADE } from './gelaende_pickup.js';
import { Auto, kennzeichen, LICHT_AUS } from '../autos.js';

export const GELAENDE_ART0 = 26;
export const GELAENDEWAGEN = [
	{ modell: 'brocken', typ: 'suv', name: 'Brocken 30d', form: BROCKEN, farbe: 0x1d3a63, metallic: true, kz: 'HZ B 1141', antrieb: 'allrad', plaetze: 5, kurz: 'Allrad · 286 PS · 5 Plätze',
		fahr: { traege: 1.2, griffV: 1.0, griffH: 1.05, daempf: 1.25, nickF: 1.25, wankF: 1.25, gelaende: .45, stufe: .24, feder: 1.15, weg: .22 },
		technik: { motor: '3,0 l Reihensechszylinder Diesel, 210 kW (286 PS), Allrad, 8-Gang Automatik', kw: 210, kg: 2170, vmax: 230, null100: 6.5, cwA: .97 } },
	{ modell: 'huywald', typ: 'gelaende', name: 'Huywald V8 4×4 hoch', form: HUYWALD, farbe: 0x3d4a35, metallic: false, kz: 'HZ G 463', antrieb: 'allrad', plaetze: 5, kurz: 'Geländeräder · 45 cm Bodenfreiheit · 5 Plätze', bodenfrei: .45,
		fahr: { traege: 1.5, griffV: .84, griffH: .9, daempf: 1.4, nickF: 1.9, wankF: 1.9, lenkRate: 6, brems: .88, gelaende: 1, stufe: .5, feder: .8, weg: .36 },
		technik: { motor: '4,0 l V8 Biturbo, 310 kW (422 PS), Allrad, 7-Gang Automatik', kw: 310, kg: 3020, vmax: 210, null100: 7.4, cwA: 1.75, abgeregelt: true } },
	{ modell: 'fallstein', typ: 'pickup', name: 'Fallstein 1500 V8', form: FALLSTEIN, farbe: 0x7d1418, metallic: true, kz: 'HZ F 1500', antrieb: 'allrad', plaetze: 5, lade: 5, kurz: 'Ladefläche mit 5 Plätzen · V8 · 10 Plätze', bodenfrei: .3,
		fahr: { traege: 1.6, griffV: .88, griffH: .92, daempf: 1.35, nickF: 1.6, wankF: 1.5, lenkRate: 6, brems: .9, gelaende: .75, stufe: .36, feder: .95, weg: .28 },
		technik: { motor: '5,7 l V8 HEMI, 291 kW (396 PS), Allrad, 8-Gang Automatik', kw: 291, kg: 2540, vmax: 180, null100: 6.9, cwA: 1.32, abgeregelt: true } },
];
export const baueGelaendeModell = (spec, glanz = false) => baueKarosserie(spec.form, { farbe: spec.farbe, metallic: spec.metallic, kzMaterial: kennzeichen(spec.kz), glanz, lichtAus: LICHT_AUS });

export class Gelaendewagen extends Auto {
	constructor(id, scene, opt = {}) {
		const art = opt.art ?? GELAENDE_ART0, spec = GELAENDEWAGEN[art - GELAENDE_ART0];
		super(id, scene, { art, spec, baue: baueGelaendeModell, kz: opt.kz, glanz: !!opt.glanz });
		this.istGelaende = true; this.bodenfrei = spec.bodenfrei || 0;
		const L = this.modell.laenge, hoch = spec.modell === 'huywald', vor = hoch ? .17 : .08, zurueck = hoch ? .39 : .10; // Rammbügel, Reserverad, Stoßstangen ragen über die Hülle hinaus
		this.kasten = { hl: (L + vor + zurueck) / 2 - .03, hb: hoch ? .98 : this.modell.breite / 2, vz: (vor - zurueck) / 2 };
		this.halbL = L / 2 + (vor + zurueck) / 4;
		this.ausstieg = 1.85; this.kamAbstand = 9 + (L - 4.2) * .9; this.kamHoehe = 1.55; if (hoch) this.schildHoehe += .3;
		if (spec.lade) { // fünf Plätze auf den Holzbänken: links drei, rechts zwei, versetzt, damit die Knie aneinander vorbeigehen; Blick nach innen
			this.reichweite = 4.9; this.ladeAb = L / 2 - LADE.vorn + .15; // Grenze Kabine/Ladefläche (Meter vor der Wagenmitte)
			const lade = [[1, 4.52], [-1, 4.84], [1, 5.16], [-1, 5.48], [1, 5.76]].map(([v, s]) => ({ x: v * (LADE.bankX + .03), y: LADE.bank, z: L / 2 - s, dreh: -v * Math.PI / 2, lade: true }));
			this.sitze = [...this.sitze, ...lade]; this.plaetze = this.sitze.map(() => null);
		}
	}
}
