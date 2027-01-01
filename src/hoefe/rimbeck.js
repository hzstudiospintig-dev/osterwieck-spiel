// Hof West, 14.12.2026 komplett neu nach Vorlagen und Luftbild (nur als Vorlage).
// Lage und Grundrisse wie bisher aus LoD2/Luftbild (werkzeug/sonderbauten_erzeuge.py): H = großes Haus (Wohnteil mit Solardach + alte Scheune;
// u nach Norden entlang der Hofwand, v nach Osten in den Hof), W = Wohnhaus am Weg (weiße Schindeln, Fliesensockel, Holzbalkon),
// C = Unterstand/Carport und Anbau zwischen beiden an der Feldmauer, CP = Carport an der Einfahrt (Blumenampeln).
// Neu: gemalte Oberflächen (Kopfstein mit Moos, Fischgrät, Betonplatten, Spurweg mit Grasmitte), Taubenschlag, Garten mit Thuja-Hecke,
// Pool, Gartenhaus, Terrasse mit Palettensofas und Grill, Säulen-Eibe, Obstbäume – und die Weihnachtsbaumplantage (rot markierte Fläche
// im Luftbild): Nordmanntannen in Reihen, verschieden groß, dicht an dicht; jeder Baum sperrt, man kommt gerade so durch.
// Haustür (Wunsch): unter dem Carport hinten in der Ecke (am Wohnteil von H, direkt an der Feldmauer).
import * as THREE from 'three';
import { B as BEL } from '../fahrzeuge/untergrund.js';
import { GRAD, zufall, rausch, haus, dachfeld, gaube, zaun, Wand } from './bau.js';
import { klumpen, baum, saeule, hecke, tannenForm, tannen, staude, topf, reihe } from './pflanzen.js';
import { Hof, rahmen, imVieleck, huelle } from './hof.js';

const H = rahmen(-5910.4, -3131.16, 67.4), W = rahmen(-5899.84, -3126.86, 59.4), C = rahmen(-5910.4, -3131.16, -22.2), CP = rahmen(-5883.9, -3151.6, 67.4);
const SL = 32, SB = 11.1, WL = 13.6, WB = 8.8;
// Zufahrt: vom Tor am Weg (EIN) zum Hof (ZIEL); Z(s, q) = s Meter längs in den Hof, q quer nach Süden
const EIN = [-5878.6, -3144.9], ZIEL = [-5891.2, -3141.6], DL = Math.hypot(ZIEL[0] - EIN[0], ZIEL[1] - EIN[1]), EX = (ZIEL[0] - EIN[0]) / DL, EZ = (ZIEL[1] - EIN[1]) / DL;
const Z = (s, q) => [EIN[0] + EX * s + EZ * q, EIN[1] + EZ * s - EX * q], ZDREH = Math.atan2(-EZ, EX) / GRAD;
// Weihnachtsbaumplantage: Umriss aus dem Luftbild (Baumreihen zwischen Straße und Acker, bis hinter Garten und Taubenschlag)
export const PLANTAGE = [[-6045.2, -3195.4], [-6017, -3203.9], [-5997.1, -3209.7], [-5981.8, -3213.7], [-5960, -3203], [-5930, -3187.5], [-5905, -3175], [-5890, -3166.5], [-5882, -3161],
	[-5884.5, -3158.6], [-5899.5, -3164.6], [-5913.5, -3170.2], [-5921.5, -3176.5], [-5937.5, -3178.2], [-5946.5, -3160.5], [-5950, -3148.6], [-5975, -3160.2], [-6000, -3171.3], [-6030, -3184.3], [-6050, -3193.2]]; // 24.12.2026: Nordkante an den Straßenrand gelegt, vorher standen Bäume auf 75 m mitten in der Dorfstraße
const REIHE = [0.912, 0.410]; // Richtung der Baumreihen (längs der Ackerkante)
// Hofgelände (Gebäude, Hof, Gärten, Zufahrt): Welt-Häuser, -Bäume und -Zäune darauf fallen weg
const GRUND = [H(-2.2, -39.8), H(36.5, -39.8), H(36.5, 0.5), H(33.6, 16.8), [-5879.0, -3153.8], [-5872.4, -3150.9], [-5890.0, -3120.9], W(-2.0, WB + 2.2), W(-2.0, -0.5), H(-2.2, 0.5)];

export class Rimbeck extends Hof {
	constructor(Hoefe) {
		super(Hoefe, 'rimbeck', [-5952, -3166], 122, [GRUND, PLANTAGE]);
		this.sperrkreise = [[...H(16, -16), 30], [...H(26, 3), 20], [...H(8, 10), 16], [-5884, -3147, 10]];
		for (let s = 0; s <= 7; s++) this.sperrkreise.push([-6048 + s * 23.5, -3197 + s * 5.2, 27]);
		this.raeumeAlt();
	}
	// Vom alten Hof (Sonderbau) bleiben nur die Teile abseits des Grundstücks (Hühnergarten am Weg, Zaun und Platten am Feldweg)
	raeumeAlt() {
		const S = this.welt.sonder, alt = (S?.daten?.bauten || []).find(b => b.name === 'hof_rimbeck'); if (!alt) return;
		const ort = t => t.x !== undefined ? [t.x, t.z] : t.p ? [t.p[0], t.p[1]] : t.e ? [t.e[0][0], t.e[0][2]] : null;
		const rest = { ...alt, name: 'hof_rimbeck_rest', frei: alt.frei.slice(1), baeume: [], teile: alt.teile.filter(t => { const p = ort(t); return p && !this.aufGrund(p[0], p[1]) && !(Math.hypot(p[0] - EIN[0], p[1] - EIN[1]) < 9); }) };
		const k = Math.floor(alt.x / this.welt.K) + ',' + Math.floor(alt.z / this.welt.K);
		if (!S.jeKachel.has(k)) S.jeKachel.set(k, []); S.jeKachel.get(k).push(rest);
	}
	rasenBei(x, z) { for (const p of this.rasen || []) if (imVieleck(x, z, p)) return true; return imVieleck(x, z, PLANTAGE); }

	plan(stufe) {
		this.rasen = [];
		// Alle Flächen sammeln sich über die Schritte und werden am Ende zu EINEM Gitter je Oberfläche (wenige Zeichenaufrufe)
		return [() => this.baueBoden(), () => this.baueHaupthaus(), () => this.baueWohnhaus(), () => this.baueNebenbauten(), () => this.baueGarten(stufe), () => this.lege('hof'), () => this.bauePlantage(stufe)];
	}

	// ---------- Böden: Kopfstein mit Moos, Fischgrät, Betonplatten, Spurweg, Rasen ----------
	baueBoden() {
		const B = this.B, hh = (x, z) => this.hoehe(x, z), lauf = (p, b) => this.flaeche(p, b);
		const boden = (mat, p, farbe, o) => B.boden(mat, p, hh, farbe, o);
		const rasen = (p, o = {}) => { boden('rasen', p, o.farbe || '#ffffff', { fleck: o.fleck || '#c9d08a', fleckMass: 5, ...o }); this.rasen.push(p); lauf(p, BEL.WIESE); };
		// Hof: Fischgrät vor Wohnteil und Scheunentoren, große Betonplatten quer durch, sonst Kopfstein mit Moos
		const fisch = [H(9, 0), H(27, 0), H(27, 5.2), H(9, 5.2)], platten = [H(13.5, 5.2), H(21, 5.2), H(21, 10.6), H(17.9, 14.1), H(13.5, 13.3)];
		const kopf1 = [H(4.72, 0), H(9, 0), H(9, 5.2), H(13.5, 5.2), H(13.5, 13.3), H(5.3, 12.1)], kopf2 = [H(21, 5.2), H(27, 5.2), H(27, 0), H(29, 0), H(29, 9), H(21, 10.6)];
		boden('fisch', fisch, '#ffffff', { mdreh: 45 + H.dreh, fleck: '#b9c4a4', fleckMass: 3 }); lauf(fisch, BEL.PFLASTER);
		boden('beton', platten, '#ffffff', { mdreh: H.dreh, fleck: '#d9d2c0' }); lauf(platten, BEL.PFLASTER);
		for (const k of [kopf1, kopf2]) { boden('kopf', k, '#ffffff', { mdreh: H.dreh, fleck: '#8fae62', fleckMass: 3.2 }); lauf(k, BEL.KOPF); }
		// Unterstand: glatter Beton
		const cBoden = [C(0, 0), C(11.4, 0), W(0, 0), H(0.1, 11.4), H(5.3, 12.1), H(4.72, 0)]; boden('beton', [C(0.05, -0.05), C(11.35, -0.05), H(5.25, 12.0), H(4.7, 0.05)], '#c9c7c0', { mdreh: C.dreh }); lauf(cBoden, BEL.ASPHALT);
		// Zufahrt: zwei Betonspuren mit Grasmitte, Fächer vor dem Tor, Pflasterweg vor dem Giebel des Wohnhauses
		for (const q of [-0.95, 0.95]) { const p = [Z(-6, q - 0.62), Z(DL + 0.4, q - 0.62), Z(DL + 0.4, q + 0.62), Z(-6, q + 0.62)]; boden('beton', p, '#e6e2d6', { mdreh: ZDREH, y: 0.03, teil: 2.5 }); }
		const zuf = [Z(-6, -1.6), Z(DL + 0.4, -1.6), Z(DL + 0.4, 1.6), Z(-6, 1.6)]; lauf(zuf, BEL.PLATTENWEG);
		boden('rasen', [Z(-3.5, -0.33), Z(DL + 0.4, -0.33), Z(DL + 0.4, 0.33), Z(-3.5, 0.33)], '#ffffff', { fleck: '#b4c07a', y: 0.03, teil: 2.5 });
		const giebelweg = [H(13.5, 13.3), H(17.9, 14.1), Z(DL - 3.2, 1.6), Z(DL - 4.6, 5.2), W(WL + 2.4, WB + 0.2), W(WL + 0.05, WB + 0.2), W(WL + 0.05, 0)];
		boden('kopf', giebelweg, '#f2f2ee', { mdreh: W.dreh, fleck: '#9fb872', fleckMass: 2.6 }); lauf(giebelweg, BEL.KOPF);
		// Rasen: Vorgarten nördlich der Zufahrt (Eibe, Beet), Dreieck südlich der Zufahrt am Wohnhaus
		rasen([Z(0.6, -1.6), Z(DL + 0.4, -1.6), H(21, 10.6), H(29, 9), H(29, 13.6), CP(-3.3, -2.9), CP(-3.3, 2.9), [-5880.6, -3147.6]]);
		rasen([Z(0.6, 1.6), Z(DL - 3.2, 1.6), Z(DL - 4.6, 5.2), W(WL + 2.4, WB + 0.2), W(WL + 2.4, WB + 1.8), [-5880.3, -3138.2]]);
		// Carport an der Einfahrt: Verbundpflaster
		const cp = [CP(-3.3, -2.9), CP(3.3, -2.9), CP(3.3, 2.9), CP(-3.3, 2.9)]; boden('verbund', cp, '#c4c6c8', { mdreh: CP.dreh }); lauf(cp, BEL.PFLASTER);
		// Garten westlich des Hauses: Terrasse (Verbundpflaster), Rasen bis zu den Hecken
		const terr = [H(0.45, -SB - 6.6), H(7.5, -SB - 6.6), H(7.5, -SB - 4.7), H(16.4, -SB - 4.7), H(16.4, -SB), H(0.45, -SB)]; boden('verbund', terr, '#ffffff', { mdreh: H.dreh }); lauf(terr, BEL.PFLASTER);
		rasen([H(1.4, -36.6), H(14.1, -36.6), H(14.1, -SB - 4.7), H(7.5, -SB - 4.7), H(7.5, -SB - 6.6), H(1.4, -SB - 6.6)], { farbe: '#f4ffe8' });
		// Nutzgarten nördlich der Hecke (Beet, Wege, Rasen) bis zur Plantage und der Streifen hinter dem Taubenschlag
		rasen([H(15.1, -39.2), H(35.5, -39.2), H(35.5, -SB), H(15.1, -SB)], { fleck: '#9aa860' });
		rasen([H(32.4, 0.3), H(35.8, 0.3), H(33.4, 16.2), H(32.4, 14)], { fleck: '#9aa860' });
		// Plantage: hohes, etwas wildes Gras zwischen den Tannen
		boden('rasen', PLANTAGE, '#b9c79a', { fleck: '#8e9a5c', fleckMass: 7, teil: 6, y: 0.03 }); lauf(PLANTAGE, BEL.WIESE);
	}

	// ---------- H: Wohnteil (weiß, Solardach, Garagentor, Haustür unter dem Carport) + alte Scheune (gelber Backstein, Holztore) ----------
	baueHaupthaus() {
		const B = this.B, g = this.g = this.hoehe(...H(14, 3)) + 0.03, [x, z] = H(SL / 2, -SB / 2);
		const Hh = this.Hh = haus(B, { x, z, l: SL, b: SB, dreh: 67.4, y: g, tr: 5.6, fi: 10.3, tief: 1, mat: { alle: 'putz', v0: 'backstein', v1: 'gelbklinker' }, farbe: { alle: '#f6f5f0', v0: '#f1c9b4', v1: '#ffffff' },
			dach: { farbe: '#ffffff', ue: 0.45, ug: 0.3, unter: '#d8d2c4', kante: '#7b3a2a' } });
		const ost = Hh.W.s1, west = Hh.W.s0, sued = Hh.W.v0, nord = Hh.W.v1, uw = u => SL - u, WT = 14.5, DUNKEL = '#3d2f26', HOLZ = '#6b5847';
		// Hofseite Wohnteil: dunkelroter Sockel, Haustür unter dem Carport in der Ecke, Garagentor, Fenster, zweite Tür, Bank
		ost.recht('putz', 0, WT, -1, 0.45, '#7a4640', 0.02);
		ost.tuer(1.15, 1.02, 2.12, { farbe: '#eceae2', rahmen: '#b9b6ac', glas: 0.72, felder: 2, licht: true, griff: '#8e9296' });   // Haustür (Wunsch 14.12.): weiß mit Glas, unter dem Carport hinten in der Ecke
		B.kasten('farbe', ...ost.xz(1.15, 0.55), g - 0.02, 1.5, 1.0, 0.14, H.dreh, '#b9b6ac'); B.kasten('farbe', ...ost.xz(1.15, 0.45), g + 0.12, 0.9, 0.55, 0.02, H.dreh, '#4a3b2e');   // Stufe, Fußmatte
		B.kasten('licht', ...ost.xz(1.95, 0.08), g + 1.95, 0.16, 0.12, 0.26, H.dreh, '#fff1cf'); B.kasten('farbe', ...ost.xz(0.42, 0.05), g + 1.3, 0.1, 0.04, 0.16, H.dreh, '#c7c9c8');   // Lampe, Klingel
		B.kasten('farbe', ...ost.xz(2.25, 0.04), g + 1.55, 0.22, 0.02, 0.22, H.dreh, '#2f4a7a');   // Hausnummer (ohne Zahl)
		ost.recht('farbe', 5.45, 8.55, 0, 2.5, '#8a8478', 0.03); ost.recht('farbe', 5.6, 8.4, 0, 2.38, '#2b2f33', 0.05);
		for (let k = 1; k < 5; k++) ost.recht('farbe', 5.6, 8.4, k * 0.476 - 0.012, k * 0.476 + 0.012, '#191b1e', 0.06);
		ost.fenster(10.0, 1.05, 0.9, 0.95, { rahmen: '#f2f2ee', spr: [1, 0], licht: true });
		ost.tuer(12.8, 1.0, 2.1, { farbe: '#3b2a22', rahmen: '#f1f0ea', glas: 0.45, felder: 2 });
		for (const u of [6.2, 9.4, 12.8]) ost.fenster(u, 3.35, 1.0, 1.05, { rahmen: '#f2f2ee', spr: [1, 0], kasten: '#d9d9d4', licht: u === 9.4 });
		B.kasten('holz', ...H(11.2, 0.32), g, 1.5, 0.42, 0.45, 67.4, '#7a3a32', { sperre: { zaun: true, top: g + 0.45, oben: g + 0.45 } }); B.kasten('holz', ...H(11.2, 0.13), g + 0.45, 1.5, 0.06, 0.42, 67.4, '#7a3a32');
		B.balken('farbe', [...H(-0.1, 0.12).slice(0, 1), g, H(-0.1, 0.12)[1]], [H(-0.1, 0.12)[0], g + 5.6, H(-0.1, 0.12)[1]], 0.1, 0.1, '#8d9194');
		// Scheunenteil zum Hof: gelber Backstein mit Putzresten, Balken, graues Brettertor mit Luke darüber, Glasbausteine, rotes Schiebetor, Klimagerät
		ost.recht('gelbklinker', WT, SL, -1, 5.6, '#ffffff', 0.015);
		ost.recht('putz', 19.7, 23.3, 2.9, 5.25, '#cdbb94', 0.022); ost.recht('putz', 27.7, 31.8, 3.0, 5.25, '#c9b78f', 0.022); ost.recht('putz', 23.5, 27.5, 4.4, 5.25, '#d2c29c', 0.022);
		for (const y of [2.75, 5.3]) ost.recht('farbe', WT, SL, y, y + 0.22, DUNKEL, 0.04);
		for (const u of [WT + 0.1, 19.6, 23.4, 27.6, SL - 0.12]) ost.recht('farbe', u - 0.1, u + 0.1, 0, 5.6, DUNKEL, 0.045);
		ost.tor(15.7, 19.1, 0, 2.7, { farbe: '#8d7a66', rahmen: '#4a3b30', fluegel: 3 }); ost.recht('farbe', 17.0, 17.9, 1.2, 1.9, '#9aa0a2', 0.085);
		ost.recht('holz', 16.5, 18.1, 3.2, 4.95, '#5d3a30', 0.05); ost.recht('farbe', 17.28, 17.32, 3.2, 4.95, '#2a1b16', 0.06);
		ost.tuer(21.15, 1.0, 2.05, { mat: 'holz', farbe: '#7a6654', rahmen: '#4a3b30', griff: '#2b2b2b' });
		for (const [u0, u1, y0, y1] of [[22.3, 23.1, 1.1, 1.9], [24.6, 25.4, 3.4, 4.5], [29.0, 29.8, 3.4, 4.5], [28.6, 29.5, 0.9, 1.6]]) { ost.recht('farbe', u0 - 0.06, u1 + 0.06, y0 - 0.06, y1 + 0.06, '#8c8676', 0.04); ost.recht('glas', u0, u1, y0, y1, '#a9c2bd', 0.05); for (let k = 1; k < 4; k++) { ost.recht('farbe', u0 + (u1 - u0) * k / 4 - 0.012, u0 + (u1 - u0) * k / 4 + 0.012, y0, y1, '#8c9c98', 0.056); } }
		ost.tor(24.9, 28.3, 0, 2.85, { farbe: '#a34a40', rahmen: '#5c2622', fluegel: 2 }); ost.recht('farbe', 24.4, 28.8, 2.9, 2.98, '#3a3d40', 0.09);
		B.kasten('farbe', ...ost.xz(30.9, 0.2), g + 3.3, 0.8, 0.3, 0.55, 67.4, '#d9dbdb');
		// Südgiebel zur Feldseite: rotbraune Verkleidung, grau gerahmte Fenster
		for (const [s, y] of [[1.9, 0.95], [3.55, 0.95], [8.2, 0.95], [1.9, 3.5], [4.7, 3.5], [8.2, 3.5]]) sued.fenster(s, y, 0.85, 1.05, { rahmen: '#9c9e9c', rb: 0.12, spr: [1, 0], licht: s === 4.7 && y > 3 });
		// Gartenseite: weiß (Wohnteil) und Backstein (Scheune), Fenster, Terrassentür
		west.recht('gelbklinker', 0, uw(17), -1, 5.6, '#f2ead2', 0.015); west.recht('putz', uw(17), uw(7), -1, 0.4, '#7a4640', 0.02);
		for (const [u, y, b, h] of [[9.0, 3.4, 1.0, 1.1], [12.6, 3.4, 1.3, 1.3], [15.3, 3.6, 0.9, 0.6], [14.3, 1.1, 1.2, 0.9], [5.6, 3.4, 1.0, 1.1], [3.0, 1.0, 1.4, 1.2]]) west.fenster(uw(u), y, b, h, { rahmen: '#f2f2ee', spr: [1, 0], licht: u === 12.6 });
		west.tuer(uw(11.0), 1.1, 2.1, { farbe: '#f2f2ee', rahmen: '#e4e3dc', glas: 0.8, felder: 1, licht: true });
		// Dach: Solarfelder und Dachfenster auf beiden Seiten, Schornstein
		const feld = (seite, u0, u1, s0, s1, mat, f, hoch) => dachfeld(B, Hh, seite, u0 - SL / 2, u1 - SL / 2, s0, s1, mat, f, hoch);
		const solar = (u0, s0, spalten, reihen, bu, bs, seite, aus = []) => { for (let i = 0; i < spalten; i++) for (let j = 0; j < reihen; j++) { if (aus.some(a => a[0] === i && a[1] === j)) continue; const a = u0 + i * (bu + 0.04), s = s0 + j * (bs + 0.04); feld(seite, a - 0.02, a + bu + 0.02, s - 0.02, s + bs + 0.02, 'farbe', '#9aa0a4', 0.08); feld(seite, a, a + bu, s, s + bs, 'glas', (i + j) % 2 ? '#141c2a' : '#18222f', 0.1); } };
		const dachfenster = (u, s, seite, b = 0.8, t = 1.0) => { feld(seite, u - b / 2 - 0.07, u + b / 2 + 0.07, s - 0.07, s + t + 0.07, 'farbe', '#55595c', 0.1); feld(seite, u - b / 2, u + b / 2, s, s + t, 'glas', '#8fa6b8', 0.12); };
		solar(3.6, 0.55, 7, 2, 1.08, 1.5, 1, [[0, 1], [1, 1], [5, 1], [6, 1]]); for (const u of [2.4, 4.6, 10.0]) dachfenster(u, 2.4, 1); dachfenster(13.0, 3.3, 1, 0.7, 0.9);
		solar(1.2, 0.5, 5, 4, 1.72, 0.98, -1); dachfenster(12.2, 2.3, -1); dachfenster(15.0, 1.4, -1, 0.7, 0.9);
		B.kasten('backstein', ...H(1.3, -SB / 2 + 0.5), g + 9.4, 0.5, 0.5, 1.5, 67.4, '#ffffff');
		// alte Dachhälfte über der Scheune etwas dunkler (verwitterte Ziegel)
		for (const s of [-1, 1]) B.s('ziegel').vier(Hh.dach(s, WT - SL / 2 + 0.2, 5.9, 0.06), Hh.dach(s, SL / 2 + 0.25, 5.9, 0.06), Hh.dach(s, SL / 2 + 0.25, 0.05, 0.06), Hh.dach(s, WT - SL / 2 + 0.2, 0.05, 0.06), [0, 0], [8.8, 0], [8.8, 3.6], [0, 3.6], '#d9c2b4', [Hh.Q[0] * s * 0.8, 1, Hh.Q[1] * s * 0.8]);
		// Terrasse an der Südwestecke: Wand zum Feld, Holzdach auf Pfosten mit sichtbaren Balken, Palettensofas, Tisch, Gasgrill, Lampions
		const TU0 = 0.3, TU1 = 7.1, TV0 = -SB - 6.2, yT = g - 0.05;
		B.kasten('backstein', ...H(TU0 + 0.12, (TV0 - SB) / 2), yT - 0.4, 6.2, 0.24, 3.0, 67.4 - 90, '#f1c9b4', { sperre: 1 });
		const tw = new Wand(B, ...H(TU0 + 0.24, TV0), ...H(TU0 + 0.24, -SB), yT, H.l); for (const s of [1.7, 4.2]) tw.fenster(s, 1.05, 0.7, 0.75, { rahmen: '#9c9e9c', rb: 0.1, bank: 0 });
		const dachY = yT + 2.55;
		B.kasten('holz', ...H((TU0 + TU1) / 2, (TV0 - SB) / 2 - 0.15), dachY + 0.16, TU1 - TU0 + 0.7, 6.7, 0.07, 67.4, '#e6b877', { oben: '#5c5d5a', unten: '#f0c588' });
		for (const u of [0.9, 2.2, 3.5, 4.8, 6.1, 7.2]) B.balken('holz', [...H(u, TV0 - 0.4).slice(0, 1), dachY + 0.06, H(u, TV0 - 0.4)[1]], [H(u, -SB)[0], dachY + 0.06, H(u, -SB)[1]], 0.1, 0.2, '#c8915a');
		B.balken('holz', [H(0.4, TV0 - 0.1)[0], dachY - 0.12, H(0.4, TV0 - 0.1)[1]], [H(TU1 + 0.2, TV0 - 0.1)[0], dachY - 0.12, H(TU1 + 0.2, TV0 - 0.1)[1]], 0.14, 0.2, '#b5804c');
		for (const [u, v] of [[3.6, TV0 - 0.1], [TU1 + 0.1, TV0 - 0.1], [TU1 + 0.1, -SB - 3.1]]) { B.kasten('holz', ...H(u, v), yT - 0.2, 0.15, 0.15, 2.8, 67.4, '#8a6038', { sperre: 1 }); B.balken('holz', [H(u, v)[0], dachY - 0.75, H(u, v)[1]], [H(u - 0.7, v)[0], dachY - 0.1, H(u - 0.7, v)[1]], 0.09, 0.09, '#8a6038'); }
		const farben = ['#b48ad6', '#f2e2a0', '#f08a3c', '#f06a9a', '#8ad0c0', '#e85a5a', '#f2e2a0', '#b48ad6'];   // Lampions an der Dachkante
		farben.forEach((f, i) => { const [lx, lz] = H(0.8 + i * 0.85, TV0 - 0.12); klumpen(B, lx, dachY - 0.42 - (i % 2) * 0.06, lz, 0.11, 0.11, 0.11, f, f, i, 0, 0.02); });
		const palette = (u, v, l, b, dreh, rueck) => {   // Palettensofa: zwei Lagen Paletten, dunkle Polster, Rückenkissen an der Seite „rueck“ (±1 quer)
			B.kasten('holz', ...H(u, v), yT, l, b, 0.14, dreh, '#d2a56c'); B.kasten('farbe', ...H(u, v), yT + 0.14, l - 0.06, b - 0.06, 0.03, dreh, '#4a3828'); B.kasten('holz', ...H(u, v), yT + 0.17, l, b, 0.14, dreh, '#d2a56c', { sperre: { zaun: true, top: yT + 0.5, oben: yT + 0.5, sitz: 'bank' } });
			B.kasten('farbe', ...H(u, v), yT + 0.31, l - 0.08, b - 0.08, 0.15, dreh, '#45474e');
			const a = dreh * GRAD, qx = Math.sin(a) * (b / 2 - 0.12) * rueck, qz = Math.cos(a) * (b / 2 - 0.12) * rueck, [x0, z0] = H(u, v); B.kasten('farbe', x0 + qx, z0 + qz, yT + 0.44, l - 0.1, 0.2, 0.42, dreh, '#4c4e56');
		};
		palette(1.15, -SB - 3.7, 3.7, 0.95, 67.4 - 90, -1); palette(3.6, -SB - 0.75, 2.6, 0.95, 67.4, 1);
		B.kasten('holz', ...H(3.4, -SB - 3.5), yT, 1.25, 0.85, 0.3, 67.4, '#b98a52', { sperre: { zaun: true, top: yT + 0.42, oben: yT + 0.42 } }); B.kasten('holz', ...H(3.4, -SB - 3.5), yT + 0.3, 1.3, 0.9, 0.12, 67.4, '#c9985c');
		// Gasgrill am Rand zum Rasen, Hantelbank und Wäschespinne auf dem Pflaster
		{ const [gx, gz] = H(6.4, -SB - 5.9); B.kasten('farbe', gx, gz, yT + 0.1, 1.5, 0.6, 0.72, 67.4, '#2a2b2d', { sperre: { zaun: true, top: yT + 1.2, oben: yT + 1.2 } }); B.kasten('farbe', gx, gz, yT + 0.82, 0.95, 0.56, 0.3, 67.4, '#8d9296'); B.kasten('farbe', gx, gz, yT + 0.8, 1.75, 0.52, 0.04, 67.4, '#b9bcbe'); for (const s of [-0.6, 0.6]) B.kasten('farbe', ...H(6.4 + s, -SB - 5.9), yT, 0.06, 0.5, 0.12, 67.4, '#1b1b1c'); }
		{ const [bx, bz] = H(13.2, -SB - 2.4); B.kasten('farbe', bx, bz, yT + 0.4, 1.3, 0.3, 0.08, 67.4 - 90, '#1e1f22', { sperre: { zaun: true, top: yT + 0.5, oben: yT + 0.5 } }); for (const s of [-0.5, 0.5]) B.kasten('farbe', ...H(13.2, -SB - 2.4 + s), yT, 0.5, 0.05, 0.4, 67.4, '#3a3c40'); for (const s of [-0.45, 0.45]) B.kasten('farbe', ...H(13.2 + s, -SB - 1.85), yT, 0.05, 0.05, 1.05, 67.4, '#3a3c40'); B.balken('farbe', [H(12.5, -SB - 1.85)[0], yT + 1.02, H(12.5, -SB - 1.85)[1]], [H(13.9, -SB - 1.85)[0], yT + 1.02, H(13.9, -SB - 1.85)[1]], 0.03, 0.03, '#b9bcbe'); for (const s of [-0.66, 0.66]) B.zyl('farbe', ...H(13.2 + s, -SB - 1.85), yT + 0.86, 0.16, 0.16, 0.32, 8, '#1b1b1c'); }
		{ const [sx, sz] = H(11.2, -SB - 3.6), y0 = yT; B.zyl('farbe', sx, sz, y0, 0.025, 0.025, 1.9, 6, '#c9cccd', { sperre: { zaun: true, top: 1e9 } }); for (let k = 0; k < 4; k++) { const w = k * Math.PI / 2 + 0.5; B.balken('farbe', [sx, y0 + 1.5, sz], [sx + Math.cos(w) * 1.15, y0 + 1.86, sz + Math.sin(w) * 1.15], 0.02, 0.02, '#c9cccd'); } for (const rr of [0.5, 0.8, 1.1]) for (let k = 0; k < 4; k++) { const w0 = k * Math.PI / 2 + 0.5, w1 = w0 + Math.PI / 2, y = y0 + 1.5 + 0.36 * rr / 1.15; B.balken('farbe', [sx + Math.cos(w0) * rr, y, sz + Math.sin(w0) * rr], [sx + Math.cos(w1) * rr, y, sz + Math.sin(w1) * rr], 0.008, 0.008, '#e8e8e4'); } }
	}

	// ---------- W: Wohnhaus am Weg (Schindeln, blaugraue Bänder, Fliesensockel, Schiefergiebel, Holzbalkon, Eingang mit Treppe) ----------
	baueWohnhaus() {
		const B = this.B, g = this.gW = this.hoehe(...W(WL + 1, 2)) + 0.03, [x, z] = W(WL / 2, WB / 2), hl = WL / 2, hb = WB / 2, TR = 3.7, FI = 9.4, BLAU = '#46535f', BRAUN = '#4a3226';
		const tuerLoch = [[0.5, 1.2], [2.9, 1.2], [2.9, 3.45], [0.5, 3.45]];
		const Wh = haus(B, { x, z, l: WL, b: WB, dreh: 59.4, y: g, tr: TR, fi: FI, tief: 1, mat: { s0: 'schindel', s1: 'putz', v0: 'schindel', v1: 'putz' }, farbe: { s0: '#ffffff', s1: '#f3f2ec', v0: '#ffffff', v1: '#f2dfb4' },
			giebel: { v1: { mat: 'holz', farbe: '#7d5b46' } }, loecher: { v1: [tuerLoch] }, dach: { farbe: '#f6e6dc', ue: 0.5, ug: 0.35, unter: '#3b2f29', kante: '#2f3238' },
			sperre: [[-hl, hl - 1.35, -hb, hb], [hl - 1.35, hl, -hb, hb - 2.9], [hl - 1.35, hl, hb - 0.5, hb]] });
		const west = Wh.W.s0, ost = Wh.W.s1, sued = Wh.W.v0, nord = Wh.W.v1;
		// Hofseite (West) und Südgiebel: brauner Fliesensockel, blaugraue Bänder und Eckleisten, weiße Schindeln, braune Fenster mit Rollladenkasten
		for (const w of [west, sued]) {
			w.recht('fliese', 0, w.l, -1, 1.3, w === sued ? '#ffd9b0' : '#ffffff', 0.02); w.recht('farbe', 0, w.l, 1.3, 1.52, BLAU, 0.03); w.recht('farbe', 0, w.l, TR - 0.26, TR, BLAU, 0.03);
			for (const u of [0, w.l - 0.2]) w.recht('farbe', u, u + 0.2, 1.3, TR, BLAU, 0.035);
		}
		for (const [u, b] of [[5.3, 1.25], [9.9, 1.0]]) west.fenster(u, 2.05, b, 1.2, { rahmen: BRAUN, glas: '#3a4750', rb: 0.09, spr: [1, 0], kasten: BRAUN, licht: u < 6 });
		west.fenster(2.2, 2.25, 0.7, 0.9, { rahmen: BRAUN, rb: 0.08, spr: [0, 0], kasten: BRAUN });
		for (const u of [3.6, 11.6]) west.fenster(u, 0.3, 0.7, 0.4, { rahmen: '#8f9396', rb: 0.05, spr: [2, 0], bank: 0 });
		B.balken('farbe', west.P(7.4, 0, 0.1), west.P(7.4, TR - 0.2, 0.1), 0.09, 0.09, '#8d9194');
		// Giebelbänder am Südgiebel (Schieferkante am Ortgang) und Fenster
		sued.form('farbe', [[0, TR], [0.34, TR], [sued.l / 2, FI - 0.42], [sued.l / 2, FI]], null, BLAU, 0.03); sued.form('farbe', [[sued.l, TR], [sued.l - 0.34, TR], [sued.l / 2, FI - 0.42], [sued.l / 2, FI]], null, BLAU, 0.03);
		sued.fenster(5.3, 2.1, 1.25, 1.3, { rahmen: BRAUN, rb: 0.09, spr: [1, 0], kasten: BRAUN, licht: true });
		for (const [u, y, b, h] of [[2.9, 4.5, 0.8, 1.0], [4.9, 4.55, 0.9, 1.1], [4.4, 6.7, 0.4, 0.55]]) sued.fenster(u, y, b, h, { rahmen: BRAUN, rb: 0.08, spr: [b > 0.5 ? 1 : 0, 0], kasten: b > 0.5 ? BRAUN : null });
		for (const u of [1.5, 4.6]) sued.fenster(u, 0.3, 0.7, 0.4, { rahmen: '#8f9396', rb: 0.05, spr: [2, 0], bank: 0 });
		{ const p = sued.P(sued.l - 0.75, 2.9, 0.45); B.ring('farbe', p, sued.N, 0.2, 0.42, '#f0f0ee'); B.balken('farbe', sued.P(sued.l - 0.75, 2.9, 0), p, 0.05, 0.05, '#6e7276'); }   // Satellitenschüssel
		// Wegseite (Ost): weißer Rauputz, roter Klinkersockel, zwei Fenster, Schleppgaube
		ost.recht('backstein', 0, ost.l, -1, 1.3, '#ffffff', 0.02);
		for (const [u, b, licht] of [[2.0, 0.85, false], [6.2, 1.3, true], [10.9, 1.0, false]]) ost.fenster(u, 2.1, b, 1.25, { rahmen: BRAUN, rb: 0.09, spr: [1, 0], kasten: BRAUN, licht });
		gaube(B, Wh, 1, -2.9, 1.5, 3.2, 1.3, { mat: 'schiefer', farbe: '#d0d0d0', dach: 'schiefer', rahmen: '#f1efe8' });
		gaube(B, Wh, -1, -0.4, 1.7, 3.2, 1.35, { mat: 'schiefer', farbe: '#d0d0d0', dach: 'schiefer', rahmen: '#f1efe8', licht: true });
		for (const s of [-0.22, 0.22]) B.balken('farbe', Wh.dach(-1, 2.2 + s, 4.3, 0.08), Wh.dach(-1, 2.2 + s, 0.3, 0.08), 0.04, 0.04, '#b9b3a6'); for (let k = 0; k < 12; k++) B.balken('farbe', Wh.dach(-1, 1.98, 0.5 + k * 0.33, 0.1), Wh.dach(-1, 2.42, 0.5 + k * 0.33, 0.1), 0.03, 0.03, '#b9b3a6');   // Dachleiter
		B.kasten('backstein', ...W(8.2, WB / 2 + 0.3), g + FI - 0.9, 0.55, 0.55, 1.4, 59.4, '#c9c0b4');
		// Nordgiebel (Eingang): cremefarbener Putz über Fliesensockel, Eingangsnische mit Tür und Treppe, braunes Fenster, Holzbalkon, Schiefergiebel mit Balkontür
		nord.recht('fliese', 0, nord.l, -1, 1.3, '#ffffff', 0.02); nord.recht('farbe', 0, nord.l, TR - 0.16, TR + 0.04, '#33261f', 0.03);
		nord.fenster(5.9, 2.0, 1.9, 1.3, { rahmen: BRAUN, glas: '#3a4750', rb: 0.11, spr: [1, 0], licht: true });
		const N = nord, nische = 1.25, P = (u, y, ab) => N.P(u, y, ab);
		B.flaeche('putz', P(0.5, 1.2, -nische), P(2.9, 1.2, -nische), P(2.9, 3.45, -nische), P(0.5, 3.45, -nische), '#f2dfb4', N.N);
		B.flaeche('putz', P(0.5, 1.2, 0), P(0.5, 1.2, -nische), P(0.5, 3.45, -nische), P(0.5, 3.45, 0), '#ead6a8', [N.ex, 0, N.ez]); B.flaeche('putz', P(2.9, 1.2, 0), P(2.9, 1.2, -nische), P(2.9, 3.45, -nische), P(2.9, 3.45, 0), '#ead6a8', [-N.ex, 0, -N.ez]);
		B.flaeche('fliese', P(0.5, 1.2, 0.02), P(2.9, 1.2, 0.02), P(2.9, 1.2, -nische), P(0.5, 1.2, -nische), '#ffffff', [0, 1, 0]); B.flaeche('holz', P(0.5, 3.45, 0), P(2.9, 3.45, 0), P(2.9, 3.45, -nische), P(0.5, 3.45, -nische), '#5a4030', [0, -1, 0]);
		{ const t = new Wand(B, ...N.xz(0.5, -nische), ...N.xz(2.9, -nische), g + 1.2, [N.nx, N.nz]); t.tuer(1.2, 1.0, 2.05, { farbe: '#5a3526', rahmen: '#e9dcc0', glas: 0.5, felder: 2, licht: true }); }
		// Treppe: fünf Stufen mit Fliesenwangen und Geländer; Lauffläche als Rampe
		for (let i = 0; i < 5; i++) B.kasten('fliese', ...N.xz(1.7, (4.5 - i) * 0.28), g - 0.3, 1.5, 0.28, 0.3 + 0.24 * (i + 1), N.dreh(), '#f0d8c4', { matOben: 'farbe', oben: '#9c9488' });
		for (const u of [0.86, 2.54]) { B.balken('farbe', P(u, 0.24 + 0.9, 1.3), P(u, 1.2 + 0.9, 0.05), 0.04, 0.04, '#c4c7c9'); for (const ab of [1.3, 0.7, 0.08]) B.balken('farbe', P(u, 1.2 * (1.4 - ab) / 1.4, ab), P(u, 1.2 * (1.4 - ab) / 1.4 + 0.92, ab), 0.035, 0.035, '#c4c7c9'); B.sperren.strecke(...N.xz(u + (u < 1.7 ? -0.12 : 0.12), 0), ...N.xz(u + (u < 1.7 ? -0.12 : 0.12), 1.4), 0.05, { zaun: true, top: 1e9 }); }
		const yTreppe = (xx, zz) => { const ab = (xx - N.ax) * N.nx + (zz - N.az) * N.nz; return g + Math.min(1.2, Math.max(0, (1.4 - ab) / 1.4 * 1.2 + 0.1)); };
		this.flaechen.unshift({ p: [N.xz(0.95, -nische + 0.05), N.xz(2.45, -nische + 0.05), N.xz(2.45, 1.5), N.xz(0.95, 1.5)], box: huelle([N.xz(0.95, -nische), N.xz(2.45, -nische), N.xz(2.45, 1.5), N.xz(0.95, 1.5)]), b: BEL.PFLASTER, y: yTreppe });
		// Balkon aus dunklem Holz über die ganze Giebelbreite, Blumenkästen mit roten Geranien
		const yB = TR + 0.05, mB = N.xz(N.l / 2, 0.6), dB = N.dreh();
		B.kasten('holz', mB[0], mB[1], g + yB, N.l + 0.3, 1.25, 0.14, dB, '#7a5a44', { unten: '#6a4c38' });
		{ const v = N.xz(N.l / 2, 1.2); B.kasten('holz', v[0], v[1], g + yB + 0.14, N.l + 0.3, 0.06, 0.95, dB, '#74543e'); B.kasten('holz', v[0], v[1], g + yB + 1.05, N.l + 0.36, 0.14, 0.07, dB, '#5f4332'); }
		for (const u of [-0.12, N.l + 0.12]) { const v = N.xz(u, 0.6); B.kasten('holz', v[0], v[1], g + yB + 0.14, 0.06, 1.25, 0.95, dB, '#74543e'); }
		for (let k = 0; k < 4; k++) { const v = N.xz(1.1 + k * 2.2, 1.33); B.kasten('farbe', v[0], v[1], g + yB + 0.86, 1.6, 0.2, 0.18, dB, '#5a3d2a'); for (let q = 0; q < 5; q++) { const c = N.xz(0.5 + k * 2.2 + q * 0.3, 1.33); klumpen(B, c[0], g + yB + 1.12, c[1], 0.17, 0.13, 0.15, q % 2 ? '#c4202c' : '#3f7a34', q % 2 ? '#f0484a' : '#6fa04a', k * 5 + q, 0, 0.2); } }
		{ const gi = new Wand(B, N.ax, N.az, N.ax + N.ex * N.l, N.az + N.ez * N.l, g + TR, [N.nx, N.nz]); gi.tuer(3.6, 0.9, 2.0, { y: 0.2, farbe: '#33261f', rahmen: '#4a3226', glas: 0.85, felder: 1, licht: true }); gi.fenster(5.3, 0.75, 1.2, 1.3, { rahmen: BRAUN, rb: 0.09, spr: [1, 0], bank: 0 }); gi.fenster(N.l / 2, 3.9, 0.5, 0.6, { rahmen: BRAUN, rb: 0.07, spr: [0, 0], bank: 0 }); }
		// Pflanztrog aus einem Baumstamm vor dem Giebel, Kübelpflanzen, gelbe Tonnen und Schlauchtrommel an der Hofwand (Fotos 13, Video)
		{ const [tx, tz] = N.xz(7.6, 0.9); B.kasten('holz', tx, tz, g + 0.1, 1.9, 0.45, 0.36, N.dreh(), '#8a6644', { sperre: { zaun: true, top: g + 0.5, oben: g + 0.5 } }); for (const s of [-0.6, 0, 0.6]) { const c = N.xz(7.6 + s, 0.9); staude(B, c[0], c[1], g + 0.42, 0.28, 0.4, '#3a6a30', '#6fa04a', s ? '#e8e2d0' : '#d05a8a', 7 + s * 3); } }
		const wy = (u, ab) => { const p = west.xz(u, ab); return [p[0], p[1], this.hoehe(p[0], p[1])]; };
		for (const [u, f] of [[0.7, '#3f7a34'], [1.5, '#4c8a3c'], [2.3, '#3a6a30']]) { const [tx, tz, ty] = wy(u, 0.55); topf(B, tx, tz, ty, 0.24, 0.36, f, null, u > 2 ? '#d9cfc0' : '#b5673f'); B.sperren.kreis(tx, tz, 0.22, { zaun: true, top: ty + 0.8, oben: ty + 0.8 }); }
		for (const u of [3.4, 4.1]) { const [tx, tz, ty] = wy(u, 0.5); B.kasten('farbe', tx, tz, ty, 0.58, 0.72, 0.98, west.dreh(), '#e4c81e', { oben: '#f0d629', sperre: { zaun: true, top: ty + 1.08, oben: ty + 1.08 } }); B.kasten('farbe', tx, tz, ty + 0.98, 0.62, 0.76, 0.08, west.dreh(), '#f0d629'); }
		{ const [tx, tz, ty] = wy(5.0, 0.45); B.zyl('farbe', tx, tz, ty, 0.05, 0.05, 0.9, 6, '#b9bcbe'); B.ring('farbe', [tx, ty + 0.95, tz], west.N, 0.2, 0.14, '#c9c38a'); }
	}

	// ---------- Unterstand mit Anbau, Taubenschlag, Carport an der Einfahrt, Holzstapel, Tor, Zäune ----------
	baueNebenbauten() {
		const B = this.B, g = this.g, hh = (x, z) => this.hoehe(x, z);
		// Feldmauer (beige), darauf das flache, bemooste Dach; Anbau (weiß, Holztür, Fenster, Schornstein) am Wohnhaus, offener Carport am großen Haus
		B.kasten('putz', ...C(5.7, 0.16), g - 0.8, 11.4, 0.32, 3.7, C.dreh, '#dccfa8', { sperre: 1 });
		const RING = [C(-0.1, 0.4), C(11.5, 0.4), W(0.2, 0.4), H(0.3, 11.6), H(5.6, 12.4), H(5.0, -0.1)].map(p => new THREE.Vector2(p[0], p[1]));
		{ const S = B.s('beton'), Sf = B.s('farbe'), yo = g + 2.78, yu = g + 2.6, f = new THREE.Color('#8a9070'); for (const d of THREE.ShapeUtils.triangulateShape(RING, [])) { const e = d.map(k => RING[k]); S.drei([e[0].x, yo, e[0].y], [e[1].x, yo, e[1].y], [e[2].x, yo, e[2].y], [e[0].x / 4, e[0].y / 4], [e[1].x / 4, e[1].y / 4], [e[2].x / 4, e[2].y / 4], f, [0, 1, 0]); Sf.drei([e[0].x, yu, e[0].y], [e[1].x, yu, e[1].y], [e[2].x, yu, e[2].y], [0, 0], [1, 0], [1, 1], '#a98660', [0, -1, 0]); }
			for (let i = 0; i < RING.length; i++) { const a = RING[i], b = RING[(i + 1) % RING.length]; Sf.vier([a.x, yu, a.y], [b.x, yu, b.y], [b.x, yo + 0.04, b.y], [a.x, yo + 0.04, a.y], [0, 0], [1, 0], [1, 1], [0, 1], '#5b5d5a', null); } }
		// Dachbalken unter dem Carport-Dach
		for (const u of [0.6, 2.0, 3.4, 4.8, 6.2]) B.balken('holz', [C(u, 0)[0], g + 2.52, C(u, 0)[1]], [C(u, -5.2)[0], g + 2.52, C(u, -5.2)[1]], 0.09, 0.16, '#8a6a48');
		// Anbau: u 7,2 … 11,3 an der Feldmauer, 3,3 m tief
		const [ax, az] = C(9.25, -1.65); B.kasten('putz', ax, az, g - 0.5, 4.1, 3.3, 3.12, C.dreh, '#f4f3ee', { sperre: 1, deckel: 0 });
		const an = new Wand(B, ...C(7.2, -3.3), ...C(11.3, -3.3), g, [-C.q[0], -C.q[1]]);
		an.recht('fliese', 0, an.l, -0.5, 0.5, '#ffffff', 0.02); an.tuer(1.0, 0.95, 2.0, { mat: 'holz', farbe: '#7a4a34', rahmen: '#5a3526', griff: '#2b2b2b' }); an.fenster(2.9, 1.0, 0.9, 1.0, { rahmen: '#f2f2ee', glas: '#c9d2d4', spr: [1, 0] });
		B.kasten('backstein', ...C(8.0, -1.0), g + 2.6, 0.4, 0.4, 1.3, C.dreh, '#d9d0c4'); B.kasten('farbe', ...C(8.0, -1.0), g + 3.9, 0.5, 0.5, 0.06, C.dreh, '#b9b3a6');
		// Carport-Pfosten vorn, Holzlager und Regal an der Rückwand, Drahttür zwischen Carport und Anbau
		for (const u of [3.5, 7.05]) B.kasten('holz', ...C(u, -5.1), g - 0.2, 0.14, 0.14, 2.82, C.dreh, '#7a5a3c', { sperre: 1 });
		B.kasten('scheite', ...C(6.2, -0.75), g, 1.6, 0.9, 1.5, C.dreh, '#f2e8d8', { sperre: 1 });
		B.kasten('farbe', ...C(3.2, -0.4), g, 1.8, 0.45, 1.1, C.dreh, '#8e9396', { sperre: 1 }); B.kasten('farbe', ...C(3.2, -0.4), g + 1.1, 1.9, 0.5, 0.04, C.dreh, '#5a4030');
		zaun(B, () => g, [C(7.1, -3.3), C(7.1, -5.1)], { h: 1.9, art: 'draht', farbe: '#6e7376', pfosten: '#5a4030', feld: 1.8 });

		// Taubenschlag: langes, niedriges Stallgebäude (beiger Klinker, weißer Blechsockel, Ziegeldach mit Glasziegeln), Einflugkästen, Voliere, Metalltreppe
		const TL = 13, TB = 4.2, [tx, tz] = H(30.1, 6.9), gt = hh(tx, tz) + 0.03;
		const T = haus(B, { x: tx, z: tz, l: TL, b: TB, dreh: 67.4 - 90, y: gt, tr: 3.3, fi: 4.35, tief: 0.8, mat: 'gelbklinker', farbe: '#ffffff', dach: { farbe: '#ffe9dc', ue: 0.3, ug: 0.15, unter: '#c9bfa8', kante: '#5a4a40' } });
		const hof = T.W.s1, garten = T.W.s0;   // Hofseite (Süden): u läuft von der Scheune weg nach Osten
		for (const w of [hof, garten]) w.recht('blech', 0, w.l, -0.8, 1.0, '#e6e8e8', 0.03);
		const tu = u => u;
		for (let k = 0; k < 6; k++) dachfeld(B, T, 1, -5.6 + k * 2.1, -4.6 + k * 2.1, 0.5, 0.95, 'glas', '#b9cccd', 0.06);
		for (const [u, b] of [[3.3, 1.0], [6.9, 1.3], [11.2, 1.3]]) { const m = hof.xz(tu(u), 0.22); B.kasten('farbe', m[0], m[1], gt + 1.75, b, 0.42, 0.5, hof.dreh(), '#d2d4d2'); B.kasten('farbe', m[0], m[1] , gt + 1.6, b + 0.1, 0.55, 0.04, hof.dreh(), '#b9bcbb'); for (let q = 0; q < 3; q++) hof.recht('farbe', tu(u) - b / 2 + 0.12 + q * (b - 0.24) / 3, tu(u) - b / 2 + 0.12 + (q + 0.7) * (b - 0.24) / 3, 1.86, 2.14, '#2a2c2e', 0.44); }
		hof.tuer(tu(9.05), 0.9, 1.95, { y: 1.0, farbe: '#ddd6ba', rahmen: '#3d3027', glas: 0.28, felder: 1 }); B.kasten('licht', ...hof.xz(tu(8.2), 0.1), gt + 2.4, 0.16, 0.16, 0.16, hof.dreh(), '#fff1cf');
		// Metalltreppe zur Tür (vier Stufen)
		for (let i = 0; i < 4; i++) { const m = hof.xz(tu(9.05), 0.2 + (3 - i) * 0.27); B.kasten('farbe', m[0], m[1], gt + 0.22 * (i + 1) - 0.03, 0.85, 0.26, 0.03, hof.dreh(), '#8e9396'); }
		for (const s of [-0.45, 0.45]) B.balken('farbe', hof.P(tu(9.05) + s, 0.05, 1.25), hof.P(tu(9.05) + s, 0.98, 0.12), 0.04, 0.1, '#6e7376');
		B.sperren.kasten(...hof.xz(tu(9.05), 0.65), 0.45, 0.6, hof.dreh(), { zaun: true, top: gt + 1.0, oben: gt + 1.0 });
		// Voliere auf Stelzen an der Scheunenecke und Käfig am Ostende
		const voliere = (u0, u1, tief) => { const m = hof.xz((u0 + u1) / 2, tief / 2 + 0.05), dreh = hof.dreh(); B.kasten('holz', m[0], m[1], gt + 1.0, u1 - u0, tief, 0.06, dreh, '#8a7a66'); B.kasten('farbe', m[0], m[1], gt + 2.25, u1 - u0 + 0.2, tief + 0.2, 0.05, dreh, '#4a4d4f'); zaun(B, () => gt + 1.06, [hof.xz(u0, 0.05), hof.xz(u0, tief + 0.05), hof.xz(u1, tief + 0.05), hof.xz(u1, 0.05)], { h: 1.2, art: 'draht', farbe: '#9aa0a2', pfosten: '#6b5a48', feld: 1.5, sperre: 0 }); for (const [u, t] of [[u0, tief], [u1, tief], [(u0 + u1) / 2, tief]]) { const p = hof.xz(u, t); B.kasten('holz', p[0], p[1], gt - 0.2, 0.08, 0.08, 1.25, dreh, '#6b5a48'); } B.sperren.kasten(m[0], m[1], (u1 - u0) / 2, tief / 2, dreh, { haus: true, oben: gt + 2.3 }); };
		voliere(0.4, 4.9, 1.3); voliere(11.5, 13.0, 1.5);
		// Holzstapel unter Wellblech (frei im Hof, 3 m vor dem Taubenschlag): gestapelte Scheite, Bleche mit Steinen beschwert
		{ const [sx, sz] = H(23.6, 5.4), ys = hh(sx, sz); B.kasten('scheite', sx, sz, ys, 5.0, 1.5, 1.55, 67.4, '#ffffff', { sperre: 1 }); B.kasten('scheite', ...H(23.6, 7.0), ys, 4.6, 1.3, 1.25, 67.4, '#e6dccb', { sperre: 1 });
						const bleche = ['#a8483a', '#d9d6c8', '#7e8386', '#a8483a']; bleche.forEach((f, i) => { const m = H(21.6 + i * 1.3, 6.0); B.kasten('blech', m[0], m[1], ys + 1.56 + i * 0.012, 1.4, 3.4, 0.03, 67.4, f); }); for (const [u, v] of [[21.5, 5], [23.2, 6.6], [24.8, 5.2], [25.6, 7.1]]) klumpen(B, ...[H(u, v)[0], ys + 1.68, H(u, v)[1]], 0.16, 0.08, 0.13, '#8a8983', '#a9a79f', u, 0, 0.2); }
		// Carport an der Einfahrt: Holzpfosten, flaches Dach mit Balken, Blumenampeln, Anhänger
		{ const yc = hh(...CP(0, 0)) + 0.02, [cx, cz] = CP(0, 0); B.kasten('holz', cx, cz, yc + 2.42, 6.4, 5.4, 0.1, 67.4, '#8a6a48', { oben: '#3d4145', unten: '#a98660' });
			for (const du of [-2.8, 0, 2.8]) B.balken('holz', [CP(du, -2.6)[0], yc + 2.34, CP(du, -2.6)[1]], [CP(du, 2.6)[0], yc + 2.34, CP(du, 2.6)[1]], 0.12, 0.18, '#6b4f36');
			for (const du of [-2.8, 2.8]) for (const dv of [-2.4, 2.4]) { const p = CP(du, dv); B.kasten('holz', p[0], p[1], yc - 0.2, 0.17, 0.17, 2.6, 67.4, '#6b4f36', { sperre: 1 }); B.balken('holz', [p[0], yc + 1.75, p[1]], [CP(du * 0.72, dv)[0], yc + 2.3, CP(du * 0.72, dv)[1]], 0.09, 0.09, '#6b4f36'); }
			const blumen = ['#d05ab0', '#8a5ad0', '#e87aa8', '#d05ab0', '#b04ad0']; blumen.forEach((f, i) => { const p = CP(-2.4 + i * 1.2, 2.55); B.balken('farbe', [p[0], yc + 2.3, p[1]], [p[0], yc + 1.95, p[1]], 0.012, 0.012, '#2b2b2b'); B.zyl('farbe', p[0], p[1], yc + 1.72, 0.1, 0.17, 0.22, 8, '#3a3d3a', { oben: '#2c2318' }); staude(B, p[0], p[1], yc + 1.88, 0.3, 0.34, '#2f5a2a', '#4c8a3c', f, i * 3 + 1, 9); });
			// Anhänger unter dem Dach
			const [hx, hz] = CP(-0.9, -0.9); B.kasten('farbe', hx, hz, yc + 0.45, 2.5, 1.35, 0.42, 67.4, '#8f9498', { deckel: 0, sperre: { haus: true, oben: yc + 1.2 } }); B.kasten('holz', hx, hz, yc + 0.45, 2.44, 1.29, 0.04, 67.4, '#7a6a55'); for (const du of [-0.2]) for (const dv of [-0.78, 0.78]) { const p = CP(-0.9 + du, -0.9 + dv); B.ring('farbe', [p[0], yc + 0.3, p[1]], [CP.q[0], 0, CP.q[1]], 0.16, 0.26, '#1b1b1c'); } B.balken('farbe', [CP(0.3, -0.9)[0], yc + 0.48, CP(0.3, -0.9)[1]], [CP(1.6, -0.9)[0], yc + 0.42, CP(1.6, -0.9)[1]], 0.06, 0.06, '#6e7376'); }
		// Hoftor an der Einfahrt: schwarz, zwei Flügel offen nach innen geschwenkt
		for (const sg of [-1, 1]) { const p = Z(0, sg * 2.15), f = Z(2.0, sg * 2.15), yy = hh(p[0], p[1]); B.kasten('farbe', p[0], p[1], yy - 0.1, 0.16, 0.16, 1.9, ZDREH, '#1b1c1d', { sperre: 1 }); zaun(B, hh, [p, f], { h: 1.7, art: 'stab', farbe: '#1b1c1d', feld: 2 }); const m = Z(1.0, sg * 2.15); B.kasten('farbe', m[0], m[1], hh(m[0], m[1]) + 0.2, 1.9, 0.03, 0.8, ZDREH, '#1b1c1d'); }
		// Staketenzaun vor dem Wohnhaus am Weg, Gartentor zwischen Granitpfosten, weiter bis zur Zufahrt; Holzzaun am Vorgarten
		const FV = WB + 1.9;
		zaun(B, hh, [W(0, WB + 0.05), W(0, FV), W(14.2, FV)], { h: 1.15, art: 'latten', farbe: '#9a917f', pfosten: '#6a6254', feld: 2.4 });
		zaun(B, hh, [W(15.3, FV), Z(0, 2.3)], { h: 1.15, art: 'latten', farbe: '#9a917f', pfosten: '#6a6254', feld: 2.4 });
		for (const u of [14.2, 15.3]) { const p = W(u, FV); B.kasten('stein', p[0], p[1], hh(p[0], p[1]) - 0.1, 0.3, 0.3, 1.6, 59.4, '#b9b6ac', { sperre: 1 }); }
		zaun(B, hh, [W(14.35, FV), W(15.15, FV)], { h: 1.0, art: 'stab', farbe: '#1b1c1d', feld: 1, sperre: 0 });
		zaun(B, hh, [Z(0, -2.3), [-5880.3, -3149.6], CP(3.4, 3.2)], { h: 1.2, art: 'bretter', farbe: '#7a6a58', pfosten: '#5a4a3c', feld: 2 });
		// Mülltonnen und blaue Fässer am Zaun neben der Einfahrt (Foto 02)
		{ const tonnen = [['#2f5fa8', 0], ['#3a3d40', 0.75], ['#e4c81e', 1.5]]; for (const [f, s] of tonnen) { const p = Z(1.2 + s, -3.4), yy = hh(p[0], p[1]); B.kasten('farbe', p[0], p[1], yy, 0.58, 0.7, 1.0, ZDREH, f, { sperre: { zaun: true, top: yy + 1.1, oben: yy + 1.1 } }); B.kasten('farbe', p[0], p[1], yy + 1.0, 0.62, 0.74, 0.07, ZDREH, f); } for (const [f, s] of [['#8a4a30', 3.4], ['#2c58b0', 4.2], ['#2c58b0', 5.0]]) { const p = Z(s, -3.5), yy = hh(p[0], p[1]); B.zyl('farbe', p[0], p[1], yy + 0.1, 0.29, 0.29, 0.9, 10, f, { sperre: { zaun: true, top: yy + 1.0, oben: yy + 1.0 } }); } }
		// Aufsitzmäher (orange) neben dem Anbau
		{ const [mx, mz] = C(9.0, -5.6), y = g, d = C.dreh + 20; B.kasten('farbe', mx, mz, y + 0.28, 1.5, 0.75, 0.3, d, '#e8641e', { sperre: { zaun: true, top: y + 1.0, oben: y + 1.0 } }); B.kasten('farbe', mx, mz, y + 0.58, 0.5, 0.5, 0.35, d, '#1e1f21'); const a = d * GRAD, lx = Math.cos(a), lz = -Math.sin(a), qx = Math.sin(a), qz = Math.cos(a); B.kasten('farbe', mx + lx * 0.55, mz + lz * 0.55, y + 0.3, 0.6, 0.95, 0.14, d, '#3a3c40'); B.kasten('farbe', mx + lx * 0.3, mz + lz * 0.3, y + 0.58, 0.06, 0.06, 0.4, d, '#1e1f21'); for (const [dl, dq, r] of [[0.55, 0.42, 0.17], [0.55, -0.42, 0.17], [-0.45, 0.42, 0.23], [-0.45, -0.42, 0.23]]) B.ring('farbe', [mx + lx * dl + qx * dq, y + r, mz + lz * dl + qz * dq], [qx, 0, qz], r / 2, r, '#141415'); }
	}

	// ---------- Garten: Thuja-Hecken, Pool, Gartenhaus, Zierbaum im Steinkreis, Obstbäume, Eibe, Beete ----------
	baueGarten(stufe) {
		const B = this.B, hh = (x, z) => this.hoehe(x, z), fein = ['hoch', 'ultra'].includes(stufe) ? 2 : stufe === 'mittel' ? 1 : 0, f1 = Math.min(1, fein);
		const P3 = (p, y = 0) => [p[0], hh(p[0], p[1]) + y, p[1]];
		// Thuja-Hecke an drei Seiten des Gartens (Feldseite, hinten, zum Nutzgarten), Lücke als Durchgang hinten rechts
		hecke(B, [H(0.9, -SB - 6.6), H(0.9, -37.2), H(14.6, -37.2), H(14.6, -24.5)], hh, 2.3, 1.0, { saat: 5 });
		hecke(B, [H(14.6, -22.9), H(14.6, -SB - 5.0)], hh, 2.3, 1.0, { saat: 9 });
		// Aufstellpool: weiße Wand, schwarze Plane, Ring aus Polygonalplatten
		{ const [px, pz] = H(5.0, -30.6), y = hh(px, pz); const ring = [], loch = []; for (let k = 0; k < 20; k++) { const w = k / 20 * 6.2832, r = 3.3 + rausch(k * 0.9, 3) * 0.5; ring.push([px + Math.cos(w) * r, pz + Math.sin(w) * r]); loch.push([px + Math.cos(w) * 2.2, pz + Math.sin(w) * 2.2]); }
			B.boden('stein', ring, hh, '#b4aea0', { loecher: [loch], y: 0.05, teil: 2 });
			B.zyl('farbe', px, pz, y - 0.1, 2.3, 2.3, 1.25, 20, '#e9ebe8', { deckel: 0, sperre: { haus: true, oben: y + 1.3 } }); B.zyl('farbe', px, pz, y + 1.12, 2.36, 2.36, 0.06, 20, '#17181a', { oben: '#17181a' });
			for (let k = 0; k < 20; k++) { const w0 = k / 20 * 6.2832, w1 = (k + 1) / 20 * 6.2832; B.s('farbe').drei([px, y + 0.96, pz], [px + Math.cos(w0) * 2.3, y + 1.16, pz + Math.sin(w0) * 2.3], [px + Math.cos(w1) * 2.3, y + 1.16, pz + Math.sin(w1) * 2.3], [0, 0], [1, 0], [1, 1], k % 2 ? '#1d1f22' : '#24272b', [0, 1, 0]); }
			this.rasen.push(ring); }
		// Gartenhaus aus dunklem Holz hinter dem Pool in der Heckenecke
		{ const [gx, gz] = H(2.9, -35.2), y = hh(gx, gz); const G = haus(B, { x: gx, z: gz, l: 3.2, b: 2.6, dreh: 67.4 - 90, y, tr: 2.05, fi: 2.45, tief: 0.3, mat: 'holz', farbe: '#4a372b', dach: { mat: 'farbe', farbe: '#3a3d40', ue: 0.2, ug: 0.2, unter: '#4a372b', first: 0, rinne: 0 } }); for (let k = 1; k < 10; k++) G.W.v1.recht('farbe', 0, G.W.v1.l, k * 0.2 - 0.008, k * 0.2 + 0.008, '#2a1d16', 0.012); G.W.v1.tuer(1.3, 0.85, 1.85, { mat: 'holz', farbe: '#3f2e24', rahmen: '#2a1d16', griff: '#8e9396' }); }
		// junger Zierbaum mit rotem Laub im Steinkreis mit weißem Kies (Foto 01)
		{ const [zx, zz] = H(8.6, -26.6), y = hh(zx, zz); const kreis = []; for (let k = 0; k < 10; k++) kreis.push([zx + Math.cos(k / 10 * 6.2832) * 0.62, zz + Math.sin(k / 10 * 6.2832) * 0.62]); B.boden('kies', kreis, hh, '#f2f0ea', { y: 0.06, teil: 2 });
			for (let k = 0; k < 9; k++) { const w = k / 9 * 6.2832 + 0.2; klumpen(B, zx + Math.cos(w) * 0.72, y + 0.09, zz + Math.sin(w) * 0.72, 0.2 + (k % 3) * 0.03, 0.12, 0.16, '#a89878', '#cdbf9e', k * 3, 0, 0.25); }
			B.zyl('farbe', zx, zz, y, 0.03, 0.022, 1.9, 5, '#5a4038'); for (let k = 0; k < 16; k++) { const w = k * 2.4, r = 0.1 + (k % 4) * 0.07; klumpen(B, zx + Math.cos(w) * r, y + 1.55 + k * 0.11, zz + Math.sin(w) * r, 0.13, 0.2, 0.13, '#5a1f2a', '#a8443f', k, 0, 0.3); B.balken('farbe', [zx, y + 1.3 + k * 0.1, zz], [zx + Math.cos(w) * r, y + 1.5 + k * 0.11, zz + Math.sin(w) * r], 0.012, 0.012, '#5a4038'); }
			B.sperren.kreis(zx, zz, 0.5, { zaun: true, top: y + 0.2, oben: y + 0.2 }); }
		// Obstbäume (blühend), kahler Strauch am Pool
		for (const [u, v, h, r, blau] of [[11.0, -19.5, 4.8, 2.4, 1], [4.6, -23.6, 4.4, 2.1, 1], [10.9, -32.2, 5.2, 2.6, 0], [4.2, -18.6, 3.4, 1.6, 0]]) { const [bx, bz] = H(u, v); baum(B, bx, bz, hh(bx, bz), { h, r, f1: blau ? '#6f8f52' : '#3f6b2e', f2: blau ? '#dfe8cc' : '#86aa50', bluete: blau ? '#f4f1ea' : null, fein: f1, saat: u * 7 + 3, klumpen: fein ? 5 : 3, blueten: fein ? 30 : 10 }); }
		{ const [bx, bz] = H(8.4, -33.6), y = hh(bx, bz); for (let k = 0; k < 9; k++) { const w = k * 0.7; B.balken('farbe', [bx, y, bz], [bx + Math.cos(w) * 0.7, y + 1.5 + (k % 3) * 0.2, bz + Math.sin(w) * 0.7], 0.02, 0.02, '#8a7a66'); } }
		// Nutzgarten nördlich der Hecke: Beet mit Reihen, Wege, kleiner Schuppen, Kompost
		{ const beet = [H(24.2, -38.6), H(33.6, -38.6), H(33.6, -27.6), H(24.2, -27.6)]; B.boden('erde', beet, hh, '#ffffff', { y: 0.05, fleck: '#c9b89a' });
			for (let k = 0; k < 6; k++) { const a = H(25 + k * 1.5, -38), b = H(25 + k * 1.5, -28.2); reihe(B, a[0], a[1], b[0], b[1], hh, 0.5, 0.2, 0.3, k % 2 ? '#3a6a30' : '#4a7a2e', k % 2 ? '#7fae4a' : '#9ac060', k * 11 + 2); }
			const [sx, sz] = H(27, -25.4); haus(B, { x: sx, z: sz, l: 3.0, b: 2.2, dreh: 67.4, y: hh(sx, sz), tr: 1.9, fi: 2.4, tief: 0.3, mat: 'holz', farbe: '#7a6654', dach: { mat: 'blech', farbe: '#7e8386', ue: 0.2, ug: 0.15, first: 0, rinne: 0 } });
			const weg = [H(15.2, -22.6), H(22, -22.6), H(22, -34), H(23.4, -34), H(23.4, -21.6), H(15.2, -21.6)]; B.boden('beton', weg, hh, '#d9d6cc', { y: 0.04, teil: 2 }); this.flaeche(weg, BEL.PLATTENWEG); }
		// Vorgarten: Säulen-Eibe im Steinkreis, Bäumchen, Sträucher, Beet mit Steinkante zwischen Holzstapel und Rasen
		{ const [ex, ez] = Z(8.0, -3.6), y = hh(ex, ez); saeule(B, ex, ez, y, 6.6, 1.15, '#18301c', '#31583a', 3, f1); for (let k = 0; k < 11; k++) { const w = k / 11 * 6.2832; klumpen(B, ex + Math.cos(w) * 1.25, y + 0.08, ez + Math.sin(w) * 1.25, 0.2, 0.11, 0.15, k % 3 ? '#b9b3a0' : '#c9805a', '#e0dccc', k, 0, 0.2); } }
		{ const beet = [H(24.8, 9.6), H(29, 9.2), H(29, 13.4), H(27.2, 15.6), H(24.8, 13.4)]; B.boden('erde', beet, hh, '#ffffff', { y: 0.05 }); const r = zufall(31);
			for (let k = 0; k < 14; k++) { const t = k / 14, p = t < 0.5 ? [beet[4][0] + (beet[3][0] - beet[4][0]) * t * 2, beet[4][1] + (beet[3][1] - beet[4][1]) * t * 2] : [beet[3][0] + (beet[2][0] - beet[3][0]) * (t - 0.5) * 2, beet[3][1] + (beet[2][1] - beet[3][1]) * (t - 0.5) * 2]; klumpen(B, p[0], hh(p[0], p[1]) + 0.1, p[1], 0.2, 0.14, 0.16, '#7d7c76', '#a3a199', k * 5, 0, 0.25); }
			for (const [u, v, rr, bl] of [[25.6, 11, 0.5, '#e8d44a'], [26.8, 12.4, 0.6, null], [27.9, 10.6, 0.45, '#d05a8a'], [26.2, 13.6, 0.4, '#f2f0ea'], [28.2, 12.6, 0.5, null]]) { const p = H(u, v); staude(B, p[0], p[1], hh(p[0], p[1]), rr, 0.55 + r() * 0.4, '#3a5f32', '#7a9c52', bl, u * 3); } }
		for (const [x, z, h, r] of [[-5884.4, -3148.4, 3.4, 1.5], [-5889.2, -3149.8, 2.6, 1.1], [-5887.4, -3144.7, 2.2, 1.0]]) baum(B, x, z, hh(x, z), { h, r, f1: '#3d6b2c', f2: '#86aa50', fein: f1, stammH: h * 0.3, klumpen: 3, saat: x });
		for (const [x, z, r] of [[-5886.6, -3152.2, 1.0], [-5881.9, -3146.7, 0.8], [-5892.3, -3152.6, 0.9], [-5883.0, -3140.3, 1.1]]) { klumpen(B, x, hh(x, z) + r * 0.7, z, r, r * 0.8, r, '#2f5a2a', '#6f9c4a', x, f1, 0.28); B.sperren.kreis(x, z, r * 0.6, { zaun: true, top: 1e9, hecke: true }); }
		{ const [tx, tz] = [-5888.6, -3147.2], y = hh(tx, tz); topf(B, tx, tz, y, 0.3, 0.4, '#4c8a3c', null, '#2b2c2e'); B.sperren.kreis(tx, tz, 0.3, { zaun: true, top: y + 0.9, oben: y + 0.9 }); }
		// große Fichte links der Einfahrt (eine einzelne Tanne aus der Plantagen-Form)
		this.fichten = [{ x: -5881.4, z: -3140.2, h: 11.5, r: 3.0 }];
		for (const t of this.fichten) B.sperren.kreis(t.x, t.z, 0.4, { zaun: true, top: 1e9, baum: true });
	}

	// ---------- Weihnachtsbaumplantage ----------
	// Reihen längs der Ackerkante (1,6 m Reihenabstand, 1,5 m in der Reihe), verschieden alte Blöcke, dazwischen Lücken und Nachpflanzungen.
	// Jeder Baum sperrt mit einem Kreis; zwischen zwei Bäumen bleibt für die Figur (Radius 0,35 m) nur ein schmaler Spalt.
	bauePlantage(stufe) {
		const B = this.B, r = zufall(2412), liste = [], box = huelle(PLANTAGE), q = [-REIHE[1], REIHE[0]];
		const o = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2], weit = 110, REIHEN = 1.6, IN = 1.5;
		for (let j = -Math.ceil(40 / REIHEN); j <= Math.ceil(40 / REIHEN); j++) {
			const versatz = r() * IN;
			for (let i = -Math.ceil(weit / IN); i <= Math.ceil(weit / IN); i++) {
				const s = i * IN + versatz, x = o[0] + REIHE[0] * s + q[0] * j * REIHEN + (r() - 0.5) * 0.22, z = o[1] + REIHE[1] * s + q[1] * j * REIHEN + (r() - 0.5) * 0.22, zufallH = r(), luecke = r(), ton = r(), hell = r(), dreh = r() * 6.28;
				if (!imVieleck(x, z, PLANTAGE) || luecke < 0.045) continue;
				// Altersblöcke: grobes Rauschen bestimmt, ob hier große, mittlere oder junge Bäume stehen; dazu einzelne Ausreißer
				const block = rausch(x / 26 + 3.1, z / 26 + 7.7), h = Math.min(3.7, Math.max(0.45, 0.6 + block * 3.4 + (zufallH - 0.5) * 1.5 + (zufallH > 0.93 ? -1.2 : 0)));
				liste.push({ x, z, y: this.hoehe(x, z) - 0.03, h, r: 0.2 + h * 0.27, dreh, ton, hell });
			}
		}
		this.tannenListe = liste;
		for (const t of liste) B.sperren.kreis(t.x, t.z, 0.23 + t.h * 0.04, { zaun: true, top: 1e9, baum: true, tanne: true });
		// Zeichnen: in Feldern zu 45 m (damit nur gezeichnet wird, was im Bild ist); Form je Stufe feiner
		const form = stufe === 'minimal' ? tannenForm(2, 3, 0) : stufe === 'niedrig' ? tannenForm(3, 3, 0) : stufe === 'mittel' ? tannenForm(4, 4, 1) : tannenForm(6, 5, 1), felder = new Map();   // Dreiecke je Baum: 24 · 30 · 54 · 96
		for (const t of liste) { const k = Math.floor(t.x / 45) + ',' + Math.floor(t.z / 45); if (!felder.has(k)) felder.set(k, []); felder.get(k).push(t); }
		const schatten = stufe === 'ultra', g = new THREE.Group(); g.name = 'rimbeck-plantage';   // Schattenwurf der vielen Bäume nur auf Ultra
		// je Feld ein Gitter; auf den Handy-Stufen werden nur die Felder im Umkreis gezeichnet (die Sperren gelten überall)
		this.felder = []; this.feldWeit = stufe === 'minimal' ? 260 : stufe === 'niedrig' ? 420 : stufe === 'mittel' ? 700 : 1e9; // bis zur Sichtgrenze der Stufe (29.12.2026: nichts taucht plötzlich auf)
		for (const l of felder.values()) { const m = tannen(form, this.St.tanne, l, schatten); g.add(m); this.felder.push({ m, x: l.reduce((q, t) => q + t.x, 0) / l.length, z: l.reduce((q, t) => q + t.z, 0) / l.length }); }
		g.add(tannen(tannenForm(8, 6), this.St.tanne, this.fichten.map(t => ({ ...t, y: this.hoehe(t.x, t.z) - 0.1, ton: 0.3, hell: 0.3 })), stufe === 'hoch' || stufe === 'ultra'));
		this.gruppe.add(g);
	}

	// Nie stecken bleiben: Wer (etwa nach dem Aussteigen) mitten in einer Tanne steht, wird an die nächste freie Stelle geschoben
	update(dt) {
		if (!this.gebaut) return; const ich = this.api.ich, kam = this.api.camera.position;
		if (this.feldWeit < 1e8) for (const f of this.felder) f.m.visible = Math.hypot(f.x - kam.x, f.z - kam.z) < this.feldWeit; if (ich.imAuto >= 0 || !imVieleck(ich.pos.x, ich.pos.z, PLANTAGE)) { this.fest = 0; return; }
		const o = this.B.sperren.pruefe(ich.pos.x, ich.pos.z, 0.05);
		this.fest = o?.tanne ? (this.fest || 0) + dt : 0;
		if (this.fest > 0.5) { this.fest = 0; for (let d = 0.3; d < 2.5; d += 0.15) for (let w = 0; w < 6.28; w += 0.5) { const x = ich.pos.x + Math.cos(w) * d, z = ich.pos.z + Math.sin(w) * d; if (!this.B.sperren.pruefe(x, z, 0.36)) { ich.pos.x = x; ich.pos.z = z; return; } } }
	}
}
