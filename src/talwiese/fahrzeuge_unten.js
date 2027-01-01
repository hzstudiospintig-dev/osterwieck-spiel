// HZ Untergrund: Fahrzeuge für unter Tage – Karts (Kartbahn mit Rundenzeit), Golfkarts und E-Roller (schnell von A nach B).
// E einsteigen/aussteigen, W/S Gas/Bremse (steht es, fährt S rückwärts), A/D lenken. Kart: Leertaste = Handbremse (Drift).
// Golfkart/Roller: Shift = schneller, Roller: Leertaste = hüpfen. Am Handy: Steuerknüppel, dazu Knopf „Drift“ bzw. „Hüpfen“.
// Die Fahrzeuge fahren in Hallen-Koordinaten (wie die Hoverbikes in spiele.js), folgen Rampen, springen über Kanten, rollen in der
// Halfpipe zurück und prallen an Wänden, Einbauten und den Banden der Kartbahn ab. Mehrspieler: Wer fährt, meldet sein Fahrzeug
// im Feld tw.fu = [Nummer, x, y, z, Richtung, Lenkung]; die anderen sehen Fahrzeug und Fahrer. Golfkart: 3 Mitfahrer (vorn rechts,
// hinten zwei rückwärts), Mitfahrer melden tw.fm = [Nummer, Platz]; das Angebot nimmt den freien Platz, an dem man steht.
// Eingebaut über spiele.js (Angebot, jedes Bild, Stand); als Modus steuert diese Klasse selbst (modus.von = Fuhrpark).
// 14.12.2026 (Großauftrag): Die Wagen in der Garage sind jetzt fahrbar (fünf Sportwagen, Koloss 6×6), dazu neue Flurförderfahrzeuge:
// Stapler-Racer (Hecklenkung, driftet, Shift = Turbo), Hoverboard (schwebt, springt hoch, stehend) und Ball-Buggys für die Ball-Arena.
// Fahrverbot-Zonen der Halle (Labor, Spielhalle Nord) gelten für alle. Wettkämpfe (Kartrennen, Weitsprung, Hoverball) hängen über
// T.neu (spiele_neu.js) an: fahrzeugBild() jedes Bild, Taste G = Runde starten.
import * as THREE from 'three';
import * as P from './pose.js';
import { zumWinkel } from './talwiese.js';
import { Sammler, L, fzSuper, fzKoloss } from './halle.js';
import { bandeTrifft, Rundenuhr, zeitText } from './kartbahn.js';
import { GABEL, gabelNeigung } from './lager.js';
import { PLAN as LAGERPLAN } from './lagerbau.js';
import { BALL } from './ausbau.js';

const PI = Math.PI, V3 = THREE.Vector3;
const r2 = v => Math.round(v * 100) / 100;
// Fahrwerte je Art: Höchsttempo (m/s), Schub, Bremse, Rückwärts, Seitenhalt (normal / Handbremse), Lenkung, Radius für die Kollision,
// Sitzpunkt (Hüfte, im Fahrzeug: x = links, y = hoch, z = vorn), Haltung (wie figur.sitzeMoto), Kamera
const ARTEN = {
	kart: { name: 'Kart', masse: 130, drift: true, turbo: 1, vmax: 21, schub: 10.5, brems: 17, rueck: 5, halt: 9, rutsch: 1.5, lenk: 2.7, r: 0.7, sattel: [0, 0.3, -0.26], pose: { fuss: { z: 0.78, y: -0.1 }, griff: { z: 0.42, y: 0.22 }, vor: -0.12 }, rad: [0, 0.53, 0.19, 0.13], kam: 4.4, kamH: 0.95 },
	golf: { name: 'Golfkart', masse: 480, vmax: 11.5, schub: 5.5, brems: 11, rueck: 4, halt: 7, rutsch: 7, lenk: 1.9, r: 1.0, sattel: [0.3, 0.86, -0.25], rad: [0.3, 1.12, 0.35, 0.16], pose: { fuss: { z: 0.42, y: -0.46 }, griff: { z: 0.5, y: 0.2 }, vor: 0.05 }, kam: 5.6, kamH: 1.5,
		// Mitfahrer (12.12.): [x, y, z, rückwärts?, Haltung]; Platz 0 ist der Fahrer (sattel)
		mit: [[-0.3, 0.86, -0.25, false, { fuss: { z: 0.42, y: -0.46 }, griff: { z: 0.22, y: -0.12 }, vor: 0.02 }],
			[0.27, 0.88, -0.86, true, { fuss: { z: 0.4, y: -0.62 }, griff: { z: 0.2, y: -0.14 }, vor: 0.04 }],
			[-0.27, 0.88, -0.86, true, { fuss: { z: 0.4, y: -0.62 }, griff: { z: 0.2, y: -0.14 }, vor: 0.04 }]] },
	roller: { name: 'E-Roller', masse: 75, huepf: 4.6, neigt: true, vmax: 9, schub: 6.5, brems: 10, rueck: 0, halt: 8, rutsch: 8, lenk: 2.5, r: 0.45, sattel: [0, 1.03, -0.1], pose: { fuss: { z: 0.03, y: -0.86 }, griff: { z: 0.42, y: 0.1 }, vor: 0.2 }, kam: 3.9, kamH: 1.35 },
	// 14.12.: zu = geschlossene Kabine (Fahrer nicht zu sehen) · drift = Handbremse lässt das Heck rutschen · turbo = Faktor mit Shift ·
	// huepf = Sprungtempo (Leertaste) · steht = Fahrer steht · schwebt = Höhe über dem Boden · neigt = legt sich in die Kurve
	super: { name: 'Sportwagen', masse: 1500, zu: true, drift: true, turbo: 1, vmax: 34, schub: 13, brems: 22, rueck: 6, halt: 9, rutsch: 2.2, lenk: 2.1, r: 1.15, sattel: [0.36, 0.5, -0.1], pose: { fuss: { z: 0.7, y: -0.2 }, griff: { z: 0.4, y: 0.2 }, vor: -0.1 }, kam: 6.6, kamH: 1.25 },
	koloss: { name: 'Koloss 6×6', masse: 6500, zu: true, turbo: 1.2, vmax: 14, schub: 6, brems: 12, rueck: 5, halt: 8, rutsch: 8, lenk: 1.25, r: 1.7, sattel: [0.5, 1.7, 0.4], pose: { fuss: { z: 0.42, y: -0.46 }, griff: { z: 0.5, y: 0.2 }, vor: 0.05 }, kam: 10.5, kamH: 3.1 },
	stapler: { name: 'Gabelstapler', masse: 1100, gabel: true, drift: true, turbo: 1.2, vmax: 11, schub: 8, brems: 10, rueck: 7, halt: 6.5, rutsch: 1.5, lenk: 3.3, r: 0.95, sattel: [0, 0.78, -0.42], rad: [0, 1.16, 0.11, 0.14], pose: { fuss: { z: 0.5, y: -0.5 }, griff: { z: 0.4, y: 0.16 }, vor: 0.02 }, kam: 5.4, kamH: 1.7 },
	board: { name: 'Hoverboard', masse: 90, steht: true, schwebt: 0.2, neigt: true, huepf: 6.6, turbo: 1.3, vmax: 12.5, schub: 9, brems: 9, rueck: 3, halt: 4.5, rutsch: 4.5, lenk: 3.1, r: 0.42, sattel: [0, 0.3, 0], pose: null, kam: 4.3, kamH: 1.35 },
	buggy: { name: 'Ball-Buggy', masse: 320, boost: true, drift: true, huepf: 4.3, turbo: 1.0, vmax: 19, schub: 12.5, brems: 16, rueck: 9, halt: 8, rutsch: 2.2, lenk: 2.9, r: 0.95, sattel: [0, 0.42, -0.2], rad: [0, 0.86, 0.23, 0.13], pose: { fuss: { z: 0.6, y: -0.2 }, griff: { z: 0.4, y: 0.24 }, vor: -0.08 }, kam: 5.6, kamH: 1.35 }
};
// Stellplätze (Hallen-Koordinaten, Richtung: 0 = nach +z, π/2 = nach +x)
const PLATZ = [
	['roller', -57.8, 11.5, PI / 2], ['roller', -57.8, 13.5, PI / 2], ['roller', -57.8, 15.5, PI / 2], ['roller', -57.8, 17.5, PI / 2], ['golf', -56.6, 21.5, PI / 2], ['golf', -56.6, 25.5, PI / 2], // Fuhrpark Zentrale
	['roller', -57.8, -12.5, PI / 2], ['roller', -57.8, -10.5, PI / 2], ['golf', -56.6, -27.5, PI / 2],                                                                                              // Empfang Zentrale
	['kart', -22, 62.3, 0], ['kart', -18, 62.3, 0], ['kart', -14, 62.3, 0], ['kart', -10, 62.3, 0], ['golf', -34, 59.6, PI / 2],                                                                  // Kartbahn
	['golf', -35, -59.6, PI / 2], ['roller', -30.5, -59.2, PI], ['roller', -29, -59.2, PI],                                                                                                       // Stunthalle
	// 14.12.2026 – hinten angefügt (die Nummern der alten Fahrzeuge bleiben für das Netz gleich)
	['super', -29.5, 25.2, PI, { lack: 0x0b0b0c, name: 'Noctis V12' }], ['super', -22.5, 25.2, PI, { lack: 0x9a9da1, felge: 0x101112, name: 'Argent GT' }], ['koloss', -15.5, 25.2, PI],         // Garage (Podeste)
	['super', -8.5, 25.2, PI, { lack: 0x3a0d10, name: 'Rosso R' }], ['super', -1.5, 25.2, PI, { lack: 0xdcdad4, felge: 0x101112, name: 'Bianco S' }], ['super', 5.5, 25.2, PI, { lack: 0x1d3a2a, felge: 0x8d949d, name: 'Verde X' }],
	['stapler', -65, 12.5, -PI / 2], ['stapler', -65, 15.5, -PI / 2], ['stapler', -26, -59.2, PI],                                                                                                // Stapler-Racer: Hangar, Stunthalle
	['board', -26.5, -3.5, PI / 2], ['board', -26.5, 3.5, PI / 2], ['board', -30, 62.3, 0],                                                                                                       // Hoverboards: Zentrale, Kartbahn
	['buggy', 96, -63.6, PI / 2], ['buggy', 100, -63.6, PI / 2], ['buggy', 96, -24.4, PI / 2], ['buggy', 100, -24.4, PI / 2],                                                                       // Ball-Buggys in den Gängen der neuen Ball-Arena (15.12.)
	// 15.12.2026 – Gabelstapler im Lager (lagerbau.js), die Nummern der alten bleiben
	...LAGERPLAN.stapler.map(([x, z, r]) => ['stapler', x, z, r])
];

// ---------- Modelle (gebaut mit x = vorn, am Ende nach z = vorn gedreht) ----------
function rad(v, x, z, r, b) { v.zyl('metall', 0x060607, x, r, z, r, r, b, 14, PI / 2); v.zyl('metall', 0x3a3c40, x, r, z, r * 0.55, r * 0.55, b + 0.02, 10, PI / 2); }
function bauKart(v) {
	const K = 0x0c0c0d, G = 0x2c2e31, W = 0xdcdad4;
	v.box('metall', K, 0, 0.09, 0, 1.55, 0.05, 0.62);
	v.box('metall', W, 0.88, 0.15, 0, 0.3, 0.09, 0.92, 0, 0, 0.12); v.box('metall', K, 0.62, 0.22, 0, 0.52, 0.15, 0.34, 0, 0, 0.32); v.box('metall', W, 0.7, 0.3, 0, 0.2, 0.012, 0.22, 0, 0, 0.32);
	for (const sz of [-1, 1]) {
		v.box('metall', K, 0, 0.17, sz * 0.5, 0.86, 0.17, 0.2); v.box('leucht', L(0xffffff, 1.6), 0, 0.262, sz * 0.5, 0.8, 0.012, 0.03);
		rad(v, 0.58, sz * 0.5, 0.13, 0.14); rad(v, -0.58, sz * 0.57, 0.15, 0.2);
		v.box('leucht', L(0xff3020, 1.6), -0.84, 0.2, sz * 0.3, 0.02, 0.05, 0.14);
	}
	v.box('metall', G, -0.24, 0.15, 0, 0.42, 0.06, 0.4); v.box('metall', G, -0.46, 0.38, 0, 0.06, 0.46, 0.4, 0, 0, 0.22); for (const sz of [-1, 1]) v.box('metall', G, -0.3, 0.26, sz * 0.2, 0.36, 0.2, 0.03);
	v.rohr('metall', G, [0.52, 0.2, 0], [0.2, 0.52, 0], 0.02, 6); v.torus('metall', 0x060607, 0.19, 0.53, 0, 0.13, 0.018, 0, PI / 2, PI / 4, 16, 6);
	v.box('metall', G, -0.56, 0.27, -0.2, 0.3, 0.26, 0.26); v.zyl('metall', 0x8d949d, -0.76, 0.3, 0.14, 0.035, 0.035, 0.4, 8, 0, 0, PI / 2);
	v.rohr('metall', G, [-0.84, 0.2, -0.56], [-0.84, 0.2, 0.56], 0.022, 6); v.rohr('metall', G, [0.86, 0.1, -0.44], [0.86, 0.1, 0.44], 0.02, 6);
}
function bauGolf(v) {
	const K = 0x0e0e0f, G = 0x2c2e31, HO = 0x5a3d26, LE = 0x2a1c14;
	v.box('metall', K, 0, 0.42, 0, 2.3, 0.3, 1.12); v.box('metall', K, 0.86, 0.72, 0, 0.6, 0.34, 1.08); v.box('metall', K, 1.1, 0.6, 0, 0.2, 0.3, 1.0, 0, 0, -0.4);
	v.box('metall', HO, 0.54, 0.94, 0, 0.08, 0.1, 1.04); v.box('metall', G, 0.2, 0.58, 0, 0.9, 0.03, 1.0);
	v.box('metall', LE, -0.28, 0.76, 0, 0.5, 0.12, 1.02); v.box('metall', LE, -0.54, 1.08, 0, 0.1, 0.5, 1.02, 0, 0, 0.1);
	v.box('metall', K, -0.92, 0.68, 0, 0.56, 0.24, 1.08); v.box('metall', HO, -0.92, 0.81, 0, 0.5, 0.02, 1.0);
	v.box('metall', LE, -0.88, 0.86, 0, 0.42, 0.09, 1.0); v.box('metall', LE, -0.62, 1.1, 0, 0.08, 0.42, 1.0, 0, 0, -0.1); // Rückbank nach hinten (2 Mitfahrer)
	v.box('metall', G, -1.32, 0.36, 0, 0.3, 0.03, 0.96); for (const sz of [-1, 1]) v.rohr('metall', G, [-1.12, 0.62, sz * 0.46], [-1.32, 0.36, sz * 0.46], 0.018, 6); // Fußbrett hinten
	v.box('metall', K, -0.05, 1.93, 0, 1.95, 0.06, 1.2); v.box('leucht', L(0xfff6ea, 1.4), -0.05, 1.895, 0, 1.5, 0.01, 0.06);
	for (const sz of [-1, 1]) {
		v.rohr('metall', G, [0.78, 0.88, sz * 0.52], [0.62, 1.9, sz * 0.56], 0.022, 6); v.rohr('metall', G, [-0.66, 0.6, sz * 0.54], [-0.72, 1.9, sz * 0.56], 0.022, 6);
		rad(v, 0.8, sz * 0.52, 0.22, 0.18); rad(v, -0.8, sz * 0.52, 0.22, 0.18);
		v.box('leucht', L(0xffffff, 2.2), 1.17, 0.74, sz * 0.36, 0.02, 0.07, 0.2); v.box('leucht', L(0xff3020, 1.6), -1.16, 0.6, sz * 0.4, 0.02, 0.06, 0.16);
		v.box('leucht', L(0xffffff, 1.2), 0, 0.5, sz * 0.565, 2.0, 0.012, 0.01);
	}
	v.rohr('metall', G, [0.6, 0.8, -0.3], [0.36, 1.1, -0.3], 0.02, 6); v.torus('metall', 0x060607, 0.35, 1.12, -0.3, 0.16, 0.018, 0, PI / 2, PI / 4, 16, 6); // Lenkrad links
}
function bauRoller(v) {
	const K = 0x0e0e0f, G = 0x2c2e31;
	v.box('metall', K, 0, 0.15, 0, 0.64, 0.05, 0.17); v.box('leucht', L(0xffffff, 1.4), 0, 0.118, 0, 0.5, 0.01, 0.19);
	v.zyl('metall', 0x060607, 0.47, 0.11, 0, 0.11, 0.11, 0.05, 14, PI / 2); v.zyl('metall', 0x060607, -0.43, 0.11, 0, 0.11, 0.11, 0.05, 14, PI / 2);
	v.box('metall', K, -0.42, 0.24, 0, 0.26, 0.02, 0.08, 0, 0, -0.25); v.box('leucht', L(0xff3020, 1.6), -0.55, 0.22, 0, 0.02, 0.03, 0.06);
	v.rohr('metall', G, [0.45, 0.14, 0], [0.36, 1.07, 0], 0.024, 8); v.rohr('metall', G, [0.36, 1.07, -0.25], [0.36, 1.07, 0.25], 0.016, 6);
	for (const sz of [-1, 1]) v.rohr('metall', 0x060607, [0.36, 1.07, sz * 0.15], [0.36, 1.07, sz * 0.26], 0.022, 6);
	v.box('metall', K, 0.4, 0.92, 0, 0.06, 0.1, 0.07); v.box('leucht', L(0xffffff, 2.2), 0.435, 0.92, 0, 0.01, 0.05, 0.05);
}

// Stapler-Racer: kurzer Gabelstapler mit Überrollbügel, breiten Hinterrädern, Rennstreifen (die Gabel ist ein eigenes Teil und hebt sich)
function bauStapler(v) {
	const K = 0x101113, G = 0x2c2e31, GE = 0xe0b020;
	v.box('metall', GE, -0.1, 0.5, 0, 1.5, 0.5, 1.0); v.box('metall', K, -0.62, 0.86, 0, 0.5, 0.3, 0.96); v.box('metall', K, 0.5, 0.78, 0, 0.36, 0.12, 0.94); // Rumpf, Gegengewicht, Haube
	v.box('leucht', L(0xffffff, 1.4), -0.1, 0.5, 0.505, 1.3, 0.06, 0.01); v.box('leucht', L(0xffffff, 1.4), -0.1, 0.5, -0.505, 1.3, 0.06, 0.01);
	for (const sz of [-1, 1]) { rad(v, 0.52, sz * 0.5, 0.24, 0.2); rad(v, -0.6, sz * 0.52, 0.2, 0.26); v.rohr('metall', G, [0.34, 0.75, sz * 0.46], [0.24, 1.92, sz * 0.46], 0.03, 6); v.rohr('metall', G, [-0.78, 0.98, sz * 0.46], [-0.6, 1.92, sz * 0.46], 0.03, 6); v.rohr('metall', G, [0.24, 1.92, sz * 0.46], [-0.6, 1.92, sz * 0.46], 0.03, 6); v.box('leucht', L(0xff3020, 1.6), -0.88, 0.8, sz * 0.36, 0.02, 0.06, 0.14); v.box('leucht', L(0xffffff, 2.2), 0.69, 0.8, sz * 0.36, 0.02, 0.07, 0.16); }
	v.box('metall', K, -0.18, 1.94, 0, 0.9, 0.04, 0.98); v.box('metall', 0x2a1c14, -0.42, 0.74, 0, 0.42, 0.1, 0.5); v.box('metall', 0x2a1c14, -0.62, 1.06, 0, 0.1, 0.5, 0.5, 0, 0, 0.12); // Dach, Sitz
	v.rohr('metall', G, [0.36, 0.84, 0], [0.12, 1.14, 0], 0.02, 6); v.torus('metall', 0x060607, 0.11, 1.16, 0, 0.14, 0.018, 0, PI / 2, PI / 4, 16, 6); // Lenkrad
	for (const sz of [-1, 1]) v.box('metall', G, 0.78, 1.2, sz * 0.3, 0.07, 2.2, 0.07); v.box('metall', G, 0.78, 2.3, 0, 0.07, 0.07, 0.67); v.box('metall', G, 0.78, 0.3, 0, 0.07, 0.07, 0.67); // Hubmast (außen, fest)
	v.box('blinkA', L(0xffb060, 3), -0.18, 2.02, 0, 0.12, 0.1, 0.12);
}
// Innenmast (fährt aus) und Gabelträger mit Zinken; Gabel in Koordinaten um den Drehpunkt (x vor, y über Zinkenoberseite)
function bauMast2(v) { const G = 0x2c2e31; for (const sz of [-1, 1]) v.box('metall', G, 0.82, 1.3, sz * 0.27, 0.06, 2.2, 0.06); v.box('metall', G, 0.82, 2.38, 0, 0.06, 0.06, 0.6); v.box('metall', G, 0.82, 0.22, 0, 0.06, 0.06, 0.6); }
function bauGabel(v) {
	const G = 0x1a1b1d, S = 0x8d949d;
	v.box('metall', G, -0.02, 0.27, 0, 0.06, 0.5, 0.8); v.box('metall', G, -0.04, 0.55, 0, 0.04, 0.05, 0.84); for (const z of [-0.3, -0.1, 0.1, 0.3]) v.box('metall', G, -0.05, 0.8, z, 0.03, 0.5, 0.03); // Gabelträger mit Lastschutzgitter
	for (const sz of [-1, 1]) { v.box('metall', S, 0.5, 0.03, sz * 0.26, 1.0, 0.05, 0.09); v.box('metall', S, 0.02, 0.16, sz * 0.26, 0.05, 0.3, 0.09); }
}
// Hoverboard: schmales Brett mit zwei Schwebefeldern
function bauBoard(v) {
	v.box('metall', 0x0e0e0f, 0, 0.03, 0, 1.05, 0.05, 0.3); v.box('metall', 0x0e0e0f, 0.56, 0.05, 0, 0.14, 0.04, 0.26, 0, 0, 0.35); v.box('metall', 0x0e0e0f, -0.56, 0.05, 0, 0.14, 0.04, 0.26, 0, 0, -0.35);
	v.box('leucht', L(0xffffff, 1.4), 0, 0.058, 0, 0.9, 0.006, 0.05);
	for (const x of [-0.32, 0.32]) { v.zyl('metall', 0x2c2e31, x, -0.01, 0, 0.13, 0.11, 0.05, 16); v.zyl('leucht', L(0x9fe8ff, 2.6), x, -0.04, 0, 0.1, 0.1, 0.01, 16); }
}
// Ball-Buggy: runder Autoscooter mit dickem Gummiring (zum Schieben des Balls), Bügel und Leuchtantenne
function bauBuggy(v) {
	const K = 0x141517, G = 0x2c2e31;
	v.zyl('metall', K, 0, 0.3, 0, 0.82, 0.9, 0.3, 20); v.torus('matt', 0x09090a, 0, 0.3, 0, 0.92, 0.12, PI / 2, 0, 0, 24, 8); v.torus('leucht', L(0xffd23a, 1.8), 0, 0.46, 0, 0.8, 0.02, PI / 2, 0, 0, 24, 5);
	v.box('metall', G, 0.2, 0.5, 0, 0.7, 0.12, 0.8); v.box('metall', 0x2a1c14, -0.3, 0.5, 0, 0.36, 0.1, 0.5); v.box('metall', 0x2a1c14, -0.5, 0.78, 0, 0.08, 0.5, 0.5, 0, 0, 0.14);
	for (const sz of [-1, 1]) { rad(v, 0.45, sz * 0.62, 0.16, 0.14); rad(v, -0.45, sz * 0.62, 0.16, 0.14); v.rohr('metall', G, [-0.56, 0.5, sz * 0.4], [-0.5, 1.32, sz * 0.36], 0.025, 6); v.box('leucht', L(0xffffff, 2.2), 0.86, 0.36, sz * 0.3, 0.02, 0.06, 0.14); v.box('leucht', L(0xff3020, 1.6), -0.9, 0.36, sz * 0.3, 0.02, 0.06, 0.12); }
	v.rohr('metall', G, [-0.5, 1.32, -0.36], [-0.5, 1.32, 0.36], 0.025, 6); v.rohr('metall', G, [0.5, 0.56, 0], [0.24, 0.84, 0], 0.02, 6); v.torus('metall', 0x060607, 0.23, 0.86, 0, 0.13, 0.018, 0, PI / 2, PI / 4, 16, 6);
	v.rohr('metall', 0x8d949d, [-0.7, 0.4, 0.5], [-0.76, 1.7, 0.5], 0.008, 4); v.kugel('blinkB', L(0xffd23a, 2.4), -0.76, 1.72, 0.5, 0.05, 1, 1, 1, 8);
}

// Gabelstapler als Gruppe für die Welt draußen (gewerbe.js): Rumpf, Gabel (Drehpunkt 0,9 m vor der Mitte), Innenmast. stoffe = Stoffe wie im Fuhrpark.
export function staplerGruppe(stoffe) {
	const g = new THREE.Group(), bau = fn => { const gr = new THREE.Group(), s = new Sammler(); s.versetzt(0, 0, 0, -PI / 2, () => fn(s)); s.baue(gr, stoffe); return gr; };
	const kopier = (q, z) => { for (const m of q.children) z.add(new THREE.Mesh(m.geometry, m.material)); return z; };
	kopier(bau(bauStapler), g); const gabel = kopier(bau(bauGabel), new THREE.Group()), mast2 = kopier(bau(bauMast2), new THREE.Group()); g.add(gabel, mast2);
	return { g, gabel, mast2, setzeGabel(h) { gabel.position.set(0, h, GABEL.pivot); gabel.rotation.x = gabelNeigung(h); mast2.position.y = Math.max(0, h - 1.15); } };
}
export const STAPLER_ART = () => ARTEN.stapler;

export class Fuhrpark {
	constructor(T, spiele) {
		this.T = T; this.S = spiele; this.U = T.unterwelt;
		const stoffe = { metall: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.25 }), leucht: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
			matt: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02 }), glas: new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.35, depthWrite: false }),
			blinkA: this.U.halle.stoffe.blinkA, blinkB: this.U.halle.stoffe.blinkB };
		// je Art (bei den Sportwagen je Lack) ein Vorbild; die Fahrzeuge teilen sich dessen Gitter
		const bauer = { kart: bauKart, golf: bauGolf, roller: bauRoller, koloss: fzKoloss, stapler: bauStapler, board: bauBoard, buggy: bauBuggy }, vorbild = {};
		const hole = (art, opt) => {
			const k = art + (opt?.lack ?? ''); if (vorbild[k]) return vorbild[k];
			const g = new THREE.Group(), s = new Sammler(); s.versetzt(0, 0, 0, -PI / 2, () => art === 'super' ? fzSuper(s, opt.lack, opt.felge) : bauer[art](s)); s.baue(g, stoffe); return vorbild[k] = g;
		};
		const gabelG = new THREE.Group(); { const s = new Sammler(); s.versetzt(0, 0, 0, -PI / 2, () => bauGabel(s)); s.baue(gabelG, stoffe); }
		const mastG = new THREE.Group(); { const s = new Sammler(); s.versetzt(0, 0, 0, -PI / 2, () => bauMast2(s)); s.baue(mastG, stoffe); }
		const H0 = this.U.halle;
		this.liste = PLATZ.map(([art, x, z, r, opt], i) => {
			const g = new THREE.Group(); g.name = 'fahrzeug_' + art + '_' + i; g.rotation.order = 'YXZ';
			for (const m of hole(art, opt).children) g.add(new THREE.Mesh(m.geometry, m.material));
			spiele.gruppe.add(g);
			const y = H0.bodenLokal(x, z, 1) ?? 0; // Garage: auf dem Podest
			const v = { i, art, A: ARTEN[art], name: opt?.name || ARTEN[art].name, g, heim: { x, z, r }, x, z, y, r, vx: 0, vz: 0, vy: 0, luft: 0, steig: 0, lenk: 0, nick: 0, fremd: null, gabelH: GABEL.min, boost: 1, rvx: 0, rvz: 0 };
			if (art === 'stapler') { v.gabel = new THREE.Group(); for (const m of gabelG.children) v.gabel.add(new THREE.Mesh(m.geometry, m.material)); g.add(v.gabel); v.mast2 = new THREE.Group(); for (const m of mastG.children) v.mast2.add(new THREE.Mesh(m.geometry, m.material)); g.add(v.mast2); }
			this.setze(v); return v;
		});
		this.klein = new Set(); // Figuren, die gerade in einer geschlossenen Kabine sitzen (unsichtbar klein gemacht)
		this.uhr = new Rundenuhr(); this.best = +(localStorage.getItem('tw-kart-best') || 0);
		this.drift = false; this.huepf = false;
	}
	setze(v) {
		const tempo = Math.hypot(v.vx, v.vz), A = v.A, t = this.T.zeit;
		v.g.position.set(v.x, v.y + (A.schwebt ? A.schwebt + Math.sin(t * 2.6 + v.i) * 0.03 : 0), v.z); v.g.rotation.y = v.r; v.g.rotation.x = -v.nick;
		v.g.rotation.z = A.neigt ? v.lenk * Math.min(1, tempo / 6) * 0.3 : 0;
		if (v.gabel) { v.gabel.position.set(0, v.gabelH, GABEL.pivot); v.gabel.rotation.x = gabelNeigung(v.gabelH); v.mast2.position.y = Math.max(0, v.gabelH - 1.15); } // Stapler: Gabel und Innenmast (15.12.: Gabel eigene Steuerung, nicht mehr am Gas)
	}
	// Sitzpunkt (Hüfte) in Weltkoordinaten
	sitzpunkt(v, sitz = 0) {
		const [sx, sy, sz] = sitz ? v.A.mit[sitz - 1] : v.A.sattel, c = Math.cos(v.r), s = Math.sin(v.r);
		return this.S.welt(v.x + sx * c + sz * s, v.y + sy, v.z - sx * s + sz * c);
	}
	setzeFigur(f, v, sitz = 0) {
		const p = this.sitzpunkt(v, sitz), k = f.groesse / 1.8, platz = sitz ? v.A.mit[sitz - 1] : null, A = v.A;
		f.gruppe.rotation.order = 'YXZ'; f.gruppe.rotation.y = this.S.weltR(v.r + (platz?.[3] ? PI : 0)); f.gruppe.rotation.x = 0; f.gruppe.rotation.z = v.g.rotation.z * 0.8;
		if (A.steht) { // Hoverboard (15.12.2026, Wunsch: „man steht merkwürdig drauf“): Surf-Stand quer zum Brett, linker Fuß vorn, Knie gebeugt (tiefer bei Tempo), Oberkörper zur Fahrtrichtung gedreht, Arme zum Ausbalancieren
			const tempo = Math.hypot(v.vx, v.vz), duck = Math.min(1, tempo / 10), lenk = v.lenk || 0, hoehe = -(0.71 - 0.07 * duck - Math.max(0, -(v.nick || 0)) * 0.1);
			f.gruppe.rotation.order = 'YXZ'; f.gruppe.rotation.y = this.S.weltR(v.r) - PI / 2; f.gruppe.rotation.x = v.g.rotation.z * 0.8; f.gruppe.rotation.z = (v.nick || 0) * 0.6;
			f.gruppe.position.set(p.x, v.g.position.y + this.U.halle.gruppe.position.y + 0.062 - (0.92 + hoehe) * k, p.z);
			f.stehePose({ fuss0: { z: 0.06, y: hoehe }, fuss1: { z: 0.06, y: hoehe }, spreiz: 0.27, vor: 0.22 + 0.12 * duck, dreh: 0.5 - lenk * 0.25,
				arm0: { x: -0.45 - 0.35 * duck - lenk * 0.35, z: 0.55 + lenk * 0.25, e: -0.9 }, arm1: { x: 0.25 + 0.3 * duck + lenk * 0.3, z: 0.95 - lenk * 0.3, e: -0.35 } });
			return;
		}
		f.gruppe.position.set(p.x, p.y - 0.84 * k, p.z);
		f.sitzeMoto(true, platz ? platz[4] : A.pose);
		if (!platz && A.rad) P.lenkrad(f, A.rad[0] - A.sattel[0], A.rad[1] - A.sattel[1], A.rad[2] - A.sattel[2], A.rad[3], (v.lenk || 0) * 0.5);
		if (A.zu) { f.gruppe.scale.setScalar(0.0001); this.klein.add(f); } // geschlossene Kabine: Fahrer nicht zu sehen
	}
	// Wer sitzt wo? Platz 0 = Fahrer; Mitfahrer melden tw.fm = [Nummer, Platz]
	belegt(v, sitz) {
		const T = this.T, m = T.modus;
		if (m?.von === this && m.v === v && (m.sitz || 0) === sitz) return true;
		if (sitz === 0) return !!v.fremd;
		for (const s of T.api.andere.values()) { const fm = T.twVon(s)?.fm; if (Array.isArray(fm) && fm[0] === v.i && fm[1] === sitz) return true; }
		return false;
	}

	// ---------- Angebot, Ein- und Aussteigen ----------
	angebot(lp) { // lp = Lage der Figur in Hallen-Koordinaten
		let best = null;
		for (const v of this.liste) {
			const d = Math.hypot(lp.x - v.x, lp.z - v.z); if (d > v.A.r + 1.7 || Math.abs(lp.y - v.y) > 1.5) continue;
			const plaetze = 1 + (v.A.mit?.length || 0);
			for (let sitz = 0; sitz < plaetze; sitz++) { // beim Golfkart: der Platz, an dem man steht
				if (this.belegt(v, sitz)) continue;
				const p = sitz ? v.A.mit[sitz - 1] : v.A.sattel, c = Math.cos(v.r), s = Math.sin(v.r);
				const ds = Math.hypot(lp.x - (v.x + p[0] * c + p[2] * s), lp.z - (v.z - p[0] * s + p[2] * c)) - (sitz ? 0 : 0.15);
				if (ds < Math.max(2, v.A.r + 1.3) && (!best || ds < best.abstand)) best = { abstand: ds, v, sitz };
			}
		}
		if (!best) return null;
		const { v, sitz } = best;
		return { abstand: best.abstand, text: sitz ? v.name + ' – mitfahren' + (v.A.mit[sitz - 1][3] ? ' (hinten)' : '') : v.name + ' fahren', tue: () => sitz ? this.steigeMit(v, sitz) : this.steigeEin(v) };
	}
	steigeEin(v) {
		const T = this.T;
		T.setzeModus({ art: 'fahr', von: this, v, egoVorher: T.api.kam.ego });
		T.api.kam.ego = false; T.api.kam.gier = this.S.weltR(v.r);
		this.uhr.zuruecksetzen(); this.drift = false; this.huepf = false;
		T.ton.zisch(0.3, 0.4);
		if (v.art === 'kart') T.api.kurzTipp('Durch die Boxengasse auf die Bahn – die Uhr läuft ab der Start-Ziel-Linie. G: Rennen starten.', 4200);
		if (v.art === 'buggy') T.api.kurzTipp('Ab in die Ball-Arena: den Ball ins Tor schieben. G: Spiel starten.', 4200);
		if (v.art === 'board') T.api.kurzTipp('Hoverboard: Leertaste springt hoch – probier die Halfpipe.', 3600);
	}
	steigeMit(v, sitz) {
		const T = this.T;
		T.setzeModus({ art: 'mit', von: this, v, sitz, egoVorher: T.api.kam.ego });
		T.api.kam.ego = false; T.api.kam.gier = this.S.weltR(v.r);
		T.api.kurzTipp(v.fremd ? 'Du fährst mit.' : 'Du sitzt drin – wer jetzt einsteigt, fährt dich herum.', 2600);
	}
	// Mitfahrer: nur sitzen, umsehen; das Fahrzeug bewegt der Fahrer (über tw.fu)
	mitfahren(dt) {
		const T = this.T, m = T.modus, v = m.v, ich = T.api.ich;
		this.setzeMich(m);
		const tempo = Math.hypot(v.vx, v.vz), kam = T.api.kam;
		if (tempo > 1.5 && performance.now() - kam.mausZeit > 1500) kam.gier = zumWinkel(kam.gier, this.S.weltR(v.r), Math.min(1, dt * 2.5));
		m.tempo = tempo;
		T.zeigeTafel(`<div style="opacity:.7;font-size:12px">${v.A.name.toUpperCase()} · MITFAHRER</div><div style="font-size:22px">${Math.round(tempo * 3.6)} km/h</div>`);
		T.zeigeKnoepfe(null);
	}
	setzeMich(m) {
		const ich = this.T.api.ich, f = ich.figur, w = this.sitzpunkt(m.v, m.sitz);
		ich.pos.set(w.x, w.y - 0.86, w.z); this.setzeFigur(f, m.v, m.sitz);
		ich.blick = f.gruppe.rotation.y; ich.tempo = 0; ich.vy = 0; ich.amBoden = true;
	}
	einAus(m) { this.T.modus = null; this.verlassen(m); }
	taste(m, code, an) { if (an && m.art === 'fahr') { if (code === 'KeyG') this.T.neu?.startTaste(m.v); else if (code === 'KeyN') this.T.neu?.resetTaste(m.v); } } // G: Wettkampf starten (Kartrennen, Hoverball)
	verlassen(m) {
		const T = this.T, ich = T.api.ich, v = m.v, H = this.U.halle, c = Math.cos(v.r), s = Math.sin(v.r), hy = H.gruppe.position.y;
		T.ton.schweben(false); T.zeigeTafel(''); T.zeigeKnoepfe(null);
		// links neben das Fahrzeug, sonst rechts, sonst an Ort und Stelle
		let ziel = null;
		const platz = m.sitz ? v.A.mit[m.sitz - 1] : v.A.sattel, links = platz[0] >= 0 ? 1 : -1, hinten = m.sitz && platz[3] ? platz[2] - 0.9 : 0;
		for (const d of [links * (v.A.r + 0.6), -links * (v.A.r + 0.6), 0]) {
			const lx = v.x + d * c + hinten * s, lz = v.z - d * s + hinten * c, w = this.S.welt(lx, 0, lz);
			ich.pos.set(w.x, hy + v.y, w.z);
			if (d === 0 || (!T.api.grund.blockiert(w.x, w.z, 0.35) && H.bodenLokal(lx, lz, v.y) !== null)) { ziel = w; ziel.y = hy + (H.bodenLokal(lx, lz, v.y) ?? v.y); break; }
		}
		ich.pos.copy(ziel); ich.vy = 0; ich.amBoden = true; ich.tempo = 0;
		const f = ich.figur; f.sitzeMoto(false); f.sitze(false); P.aufrichten(f); f.gruppe.position.copy(ich.pos); f.gruppe.scale.setScalar(1); this.klein.delete(f);
		if (m.art !== 'mit') v.lenk = 0; T.api.kam.ego = m.egoVorher;
	}
	springe(m) { if (m.v.A.huepf) this.huepf = true; }
	// Steuerkreuz und X gehören im Stapler (Gabel) und im Ball-Buggy (Anpfiff, Punkte, Boost) dem Fahrzeug, nicht dem Fahrzeug-Menü
	kreuzFrei() { const m = this.T.modus; return m?.von === this && m.art === 'fahr' && !!(m.v.A.gabel || m.v.A.boost); }
	xFrei() { const m = this.T.modus; return m?.von === this && m.art === 'fahr' && !!m.v.A.boost; }
	// Rammen (Nachbesserung 15.12.2026): Fahrzeuge stoßen sich ab (Impuls nach Masse) – nicht nur von anderen Fahrern gelenkte, sondern auch gegen
	// geparkte/herrenlose: Das geparkte Fahrzeug wird geschoben (rollt aus, stoppt an Wänden/Banden/anderen Fahrzeugen), der Fahrer prallt ab.
	// Jeder rechnet sein eigenes Fahrzeug; ein von einem anderen Fahrer gelenktes (fremd) rechnet der andere selbst.
	rammen(v, dt, vl) {
		const T = this.T;
		for (const w of this.liste) {
			if (w === v || Math.abs(v.y - w.y) > 1.4) continue;
			const fremd = !!w.fremd, dx = v.x - w.x, dz = v.z - w.z, d = Math.hypot(dx, dz), rr = (v.A.r + w.A.r) * (fremd ? 1 : 0.97); if (d >= rr || d < 1e-3) continue;
			const nx = dx / d, nz = dz / d, mv = v.A.masse + 70, mw = w.A.masse + (fremd ? 70 : 0);
			const rest = rr - d, sv = fremd ? rest * (mw / (mv + mw)) : rest * (mw / (mv + mw));
			v.x += nx * sv; v.z += nz * sv; // Überlappung anteilig auflösen
			let frei = true;
			if (!fremd) { frei = this.verschiebe(w, -nx * (rest - sv), -nz * (rest - sv)); if (!frei) { v.x += nx * (rest - sv); v.z += nz * (rest - sv); } } // geparktes steht an der Wand: der Fahrer nimmt alles
			const wvx = fremd ? (w.rvx || 0) : w.vx, wvz = fremd ? (w.rvz || 0) : w.vz;
			const vn = (v.vx - wvx) * nx + (v.vz - wvz) * nz;
			if (vn < 0) {
				const e = fremd ? 0.7 : 0.35, mwEff = frei ? mw : 1e6; // an der Wand wird nicht weggeschoben: fester Körper
				const j = -(1 + e) * vn / (1 / mv + 1 / mwEff); v.vx += j / mv * nx; v.vz += j / mv * nz;
				if (!fremd && frei) { w.vx -= j / mw * nx; w.vz -= j / mw * nz; w.angestossen = performance.now(); }
				const jetzt = performance.now(); if (jetzt - (this.rammTon || 0) > 160) { this.rammTon = jetzt; T.ton.klonk(Math.min(1, -vn / 9) * 0.8); }
			}
		}
	}
	// Ein herrenloses Fahrzeug um (dx, dz) schieben, wenn dort frei ist (Wände, Einbauten, Banden); false = es steht an
	verschiebe(w, dx, dz) {
		const T = this.T, H = this.U.halle, hy = H.gruppe.position.y, A = w.A;
		const frei = (lx, lz) => { if (bandeTrifft(lx, lz, A.r)) return false; const p = this.U.inWelt(lx, 0, lz); return !T.api.grund.blockiert(p.x, p.z, A.r, hy + w.y); };
		if (frei(w.x + dx, w.z + dz)) { w.x += dx; w.z += dz; return true; }
		let ok = false;
		if (frei(w.x + dx, w.z)) { w.x += dx; ok = true; } else w.vx *= -0.2;
		if (frei(w.x, w.z + dz)) { w.z += dz; ok = true; } else w.vz *= -0.2;
		return false;
	}
	// Hindernis für Figuren (zu Fuß) und geholte Welt-Fahrzeuge: abgestellte Fahrzeuge (Hallen-Koordinaten lx, lz; fy = Höhe der Hallen-Lage)
	blockiert(lx, lz, r, fy) {
		const T = this.T, ich = T.api.ich;
		const [ex, ez] = this.U.lokal(ich.pos.x, ich.pos.z);
		for (const v of this.liste) {
			const R = v.A.r * 0.85 + r, dx = lx - v.x, dz = lz - v.z;
			if (dx * dx + dz * dz >= R * R || Math.abs(fy - v.y) > 1.4) continue;
			if ((ex - v.x) ** 2 + (ez - v.z) ** 2 < (R + 0.05) ** 2) continue; // steckt schon drin (z. B. frisch ausgestiegen): wegbewegen bleibt möglich
			return v;
		}
		return null;
	}
	// herrenlose Fahrzeuge: geschobene rollen aus, prallen an Wänden, Banden und aneinander ab
	rolleAus(v, dt, mein) {
		const T = this.T, H = this.U.halle, hy = H.gruppe.position.y, A = v.A;
		if (Math.abs(v.vx) + Math.abs(v.vz) < 0.02) return;
		const nx = v.vx * dt, nz = v.vz * dt, ox = v.x, oz = v.z;
		if (!this.verschiebe(v, nx, nz)) { const k = Math.hypot(v.x - ox - nx, v.z - oz - nz); if (k > 0.001 && Math.hypot(v.vx, v.vz) > 3) T.ton.klonk(Math.min(1, Math.hypot(v.vx, v.vz) / 12) * 0.5); }
		for (const w of this.liste) { // gegen andere herrenlose (und das eigene gesteuerte) Fahrzeuge
			if (w === v || Math.abs(v.y - w.y) > 1.4) continue;
			const dx = v.x - w.x, dz = v.z - w.z, d = Math.hypot(dx, dz), rr = (A.r + w.A.r) * 0.97; if (d >= rr || d < 1e-3) continue;
			const px = dx / d, pz = dz / d, mv = A.masse, mw = w.A.masse + (w === mein ? 70 : 0), rest = rr - d;
			const wBewegt = w !== mein && !w.fremd;
			if (wBewegt) { const sw = rest * (mv / (mv + mw)); if (this.verschiebe(w, -px * sw, -pz * sw)) this.verschiebe(v, px * (rest - sw), pz * (rest - sw)); else this.verschiebe(v, px * rest, pz * rest); }
			else this.verschiebe(v, px * rest, pz * rest);
			const vn = (v.vx - (wBewegt ? w.vx : 0)) * px + (v.vz - (wBewegt ? w.vz : 0)) * pz;
			if (vn < 0) { const j = -(1.3) * vn / (1 / mv + 1 / (wBewegt ? mw : 1e6)); v.vx += j / mv * px; v.vz += j / mv * pz; if (wBewegt) { w.vx -= j / mw * px; w.vz -= j / mw * pz; } }
		}
		// Figur zu Fuß im Weg: nicht über sie hinwegrollen
		if (!T.modus) { const ich = T.api.ich, [ex, ez] = this.U.lokal(ich.pos.x, ich.pos.z), dx = v.x - ex, dz = v.z - ez, d = Math.hypot(dx, dz), R = A.r * 0.85 + 0.35; if (d < R && d > 1e-3) { v.x = ex + dx / d * R; v.z = ez + dz / d * R; const vn = (v.vx * dx + v.vz * dz) / d; if (vn < 0) { v.vx -= vn * dx / d; v.vz -= vn * dz / d; } } }
	}

	// ---------- Fahren (jedes Bild, solange ich am Steuer bin) ----------
	steuere(dt) {
		if (this.T.modus.art === 'mit') { this.mitfahren(dt); return; }
		const T = this.T, m = T.modus, v = m.v, A = v.A, U = this.U, H = U.halle, ich = T.api.ich, hy = H.gruppe.position.y, tasten = T.api.tasten, pad = T.api.pad;
		const gefroren = performance.now() < (v.frostBis || 0); // Anstoß: Countdown, die Fahrzeuge stehen auf ihren Startpunkten
		const st = gefroren ? { gas: 0, brems: 0, quer: 0, vor: 0, handbremse: false, rennen: false, stopp: true } : T.api.steuer();
		const padOk = !!pad?.verbunden, padK = k => !!(padOk && pad.haelt(k));
		// Gabel heben und senken (R / F, Bild hoch / runter, Steuerkreuz hoch / runter, Touch-Knöpfe), nicht mehr an Gas und Bremse gekoppelt
		if (A.gabel) {
			const d = Math.max(-1, Math.min(1, (tasten.has('KeyR') || tasten.has('PageUp') ? 1 : 0) - (tasten.has('KeyF') || tasten.has('PageDown') ? 1 : 0) + (padK(12) ? 1 : 0) - (padK(13) ? 1 : 0) + (this.hubT || 0))), alt = v.gabelH;
			v.gabelH = THREE.MathUtils.clamp(v.gabelH + d * GABEL.tempo * dt, GABEL.min, GABEL.max); v.hubV = (v.gabelH - alt) / Math.max(dt, 0.001);
		}
		// Boost (X am Controller, X oder Shift an der Tastatur, Knopf am Handy): begrenzt, lädt sich wieder auf
		const boostAn = !!A.boost && !gefroren && v.boost > 0.02 && !!(tasten.has('KeyX') || tasten.has('ShiftLeft') || tasten.has('ShiftRight') || padK(2) || this.boostT);
		if (A.boost) v.boost = THREE.MathUtils.clamp(v.boost + (boostAn ? -dt / 2.6 : dt / 8), 0, 1);
		if (gefroren) { v.vx = v.vz = 0; }
		const fx = Math.sin(v.r), fz = Math.cos(v.r);
		let vl = v.vx * fx + v.vz * fz, vq = v.vx * fz - v.vz * fx; // längs und quer zur Fahrzeugrichtung
		const amBoden = v.luft <= 0, hand = amBoden && ((st.handbremse && A.drift && !A.huepf) || this.drift);
		if (amBoden) {
			const vmax = A.vmax * (boostAn ? 1.42 : st.rennen && !A.boost ? (A.turbo ?? 1.3) : 1), brems = Math.max(st.brems, st.stopp ? 1 : 0);
			if (st.gas > 0.02 && vl < vmax) vl += A.schub * st.gas * (1 - Math.max(0, vl) / vmax * 0.55) * dt;
				if (boostAn && vl < vmax) vl += 16 * dt; // Schub unabhängig vom Gas (wie beim bekannten Auto-Fußball)
			if (brems > 0.02) { if (vl > 0.4) vl = Math.max(0, vl - A.brems * brems * dt); else if (!st.stopp && A.rueck) vl = Math.max(-A.rueck, vl - A.schub * 0.6 * brems * dt); else vl *= 1 - Math.min(1, dt * 6); }
			vl -= vl * Math.min(1, dt * (st.gas > 0.02 ? 0.12 : 0.6));
			if (vl > vmax) vl -= (vl - vmax) * Math.min(1, dt * 2);
			// Hangabtrieb: bergauf wird es langsamer, in der Halfpipe rollt man zurück
			const h0 = H.bodenLokal(v.x, v.z, v.y + 0.2), h1 = H.bodenLokal(v.x + fx * 0.6, v.z + fz * 0.6, v.y + 0.5);
			let steig = 0; if (h0 !== null && h1 !== null) { steig = THREE.MathUtils.clamp((h1 - h0) / 0.6, -3, 3); vl -= 9.81 * steig / Math.hypot(1, steig) * dt; }
			v.nick += (Math.atan(steig) - v.nick) * Math.min(1, dt * 10);
			// Seitenhalt: mit Handbremse rutscht das Heck (Drift); ohne geht das Quertempo in Fahrt über
			const alt = vq; vq -= vq * Math.min(1, (hand ? A.rutsch : A.halt) * dt);
			if (hand) vl -= vl * Math.min(1, dt * 0.5); else vl = Math.sign(vl || 1) * Math.sqrt(vl * vl + (alt * alt - vq * vq) * 0.6);
			const lenk = st.quer * (A.lenk - Math.min(A.lenk * 0.55, Math.abs(vl) * 0.075));
			v.r += lenk * dt * THREE.MathUtils.clamp(vl / 3, -1, 1) * (hand ? 1.4 : 1);
			v.lenk += (st.quer - v.lenk) * Math.min(1, dt * 8);
			if (this.huepf && A.huepf) { v.vy = A.huepf; v.luft = 0.001; T.ton.zisch(0.3, 0.25); }
		} else v.nick += (THREE.MathUtils.clamp(-v.vy * 0.04, -0.5, 0.5) - v.nick) * Math.min(1, dt * 3);
		this.huepf = false;
		v.vx = fx * vl + fz * vq; v.vz = fz * vl - fx * vq;
		// Bewegen: Banden der Kartbahn (abgleiten), dann Wände und Einbauten (erst ganz, dann je Achse)
		let nx = v.x + v.vx * dt, nz = v.z + v.vz * dt;
		const b = bandeTrifft(nx, nz, A.r);
		if (b) {
			nx += b.nx * b.tiefe; nz += b.nz * b.tiefe;
			const vn = v.vx * b.nx + v.vz * b.nz;
			if (vn < 0) { v.vx -= b.nx * vn * 1.25; v.vz -= b.nz * vn * 1.25; v.vx *= 0.97; v.vz *= 0.97; if (vn < -4) T.ton.klonk(Math.min(1, -vn / 14) * 0.6); }
		}
		const frei = (lx, lz) => { if (H.fahrverbot.some(f => lx > f[0] && lx < f[2] && lz > f[1] && lz < f[3])) return false; const w = U.inWelt(lx, 0, lz); ich.pos.set(w.x, hy + v.y, w.z); return !T.api.grund.blockiert(w.x, w.z, A.r); }; // Fahrverbot: Labor, Spielhalle Nord
		if (!frei(nx, nz)) {
			const tempo = Math.hypot(v.vx, v.vz); if (tempo > 5) T.ton.klonk(Math.min(1, tempo / 14) * 0.6);
			if (frei(nx, v.z)) { nz = v.z; v.vz *= -0.2; v.vx *= 0.9; } else if (frei(v.x, nz)) { nx = v.x; v.vx *= -0.2; v.vz *= 0.9; } else { nx = v.x; nz = v.z; v.vx *= -0.3; v.vz *= -0.3; }
		}
		v.x = nx; v.z = nz;
		this.rammen(v, dt, vl);
		// Höhe: dem Boden folgen, über Kanten fliegen, landen
		const boden = H.bodenLokal(v.x, v.z, v.y) ?? v.y, tempo = Math.hypot(v.vx, v.vz);
		if (v.luft > 0) {
			v.vy -= 18 * dt; v.y += v.vy * dt; v.luft += dt;
			if (v.y <= boden) { if (v.vy < -6) T.ton.klonk(Math.min(1, -v.vy / 14) * 0.7); v.y = boden; v.vy = 0; v.luft = 0; v.steig = 0; }
		} else {
			const dy = boden - v.y;
			if (dy < -0.15 - tempo * dt * 1.6) { v.luft = 0.001; v.vy = Math.max(0, Math.min(9, v.steig)); } // Kante: mit dem Schwung der Rampe abheben
			else { v.steig += (dy / Math.max(dt, 0.001) - v.steig) * 0.5; v.y = boden; }
		}
		this.setze(v);
		// Figur, Kamera, Ton
		const w = this.S.welt(v.x, v.y, v.z); ich.pos.set(w.x, w.y, w.z);
		const f = ich.figur; if (A.steht) f.bewege(dt, 0); this.setzeFigur(f, v);
		ich.blick = this.S.weltR(v.r); ich.tempo = 0; ich.vy = 0; ich.amBoden = true;
		const kam = T.api.kam;
		if (tempo > 1.5 && performance.now() - kam.mausZeit > 1500) kam.gier = zumWinkel(kam.gier, this.S.weltR(v.r) + (vl < -0.5 ? PI : 0), Math.min(1, dt * (kam.ego ? 6 : 3.2)));
		T.ton.schweben(true, tempo * 0.8);
		m.tempo = tempo;
		// Anzeige: Tempo, im Kart Rundenzeit
		let zeile = '';
		if (v.art === 'kart') {
			const e = this.uhr.schritt(v.x, v.z, dt);
			if (e?.start) T.api.kurzTipp('Runde läuft!', 1200);
			if (e?.runde) {
				if (!this.best || e.runde < this.best) { this.best = e.runde; localStorage.setItem('tw-kart-best', String(r2(e.runde))); T.api.kurzTipp('Neue Bestzeit: ' + zeitText(e.runde), 3200); T.ton.ding(); }
				else T.api.kurzTipp('Runde: ' + zeitText(e.runde), 2400);
			}
			zeile = `<div>Runde ${this.uhr.laeuft ? zeitText(this.uhr.zeit) : '–'}</div><div style="opacity:.8">Letzte ${this.uhr.letzte ? zeitText(this.uhr.letzte) : '–'} · Beste ${this.best ? zeitText(this.best) : '–'}</div>`;
		}
		zeile += T.neu?.fahrzeugBild(v, dt, vl) || ''; // Wettkämpfe: Kartrennen, Weitsprung, Hoverball (spiele_neu.js)
		if (A.gabel) zeile += `<div style="opacity:.85">Gabel ${v.gabelH.toFixed(2)} m</div>`;
		if (A.boost) zeile += `<div style="margin-top:3px;font-size:11px;opacity:.8">BOOST</div><div style="width:130px;height:9px;border:1px solid #fff9;border-radius:5px;overflow:hidden"><div style="width:${Math.round(v.boost * 100)}%;height:100%;background:${v.boost > 0.25 ? '#5ad0ff' : '#ff9a3a'}"></div></div>`;
		if (A.boost && padOk) { if (pad.gedrueckt(12)) T.neu?.startTaste(v); else if (pad.gedrueckt(13)) T.neu?.resetTaste(v); } // Steuerkreuz hoch: Anpfiff · runter: Punkte auf null
		T.zeigeTafel(`<div style="opacity:.7;font-size:12px">${v.name.toUpperCase()}</div><div style="font-size:22px">${Math.round(tempo * 3.6)} km/h</div>${zeile}`);
		const kn = []; if (A.huepf) kn.push({ text: 'Hüpfen', an: () => { this.huepf = true; } }); else if (A.drift) kn.push({ text: 'Drift', an: () => { this.drift = true; }, aus: () => { this.drift = false; } });
		if (A.gabel) kn.push({ text: 'Heben', an: () => { this.hubT = 1; }, aus: () => { this.hubT = 0; } }, { text: 'Senken', an: () => { this.hubT = -1; }, aus: () => { this.hubT = 0; } });
		if (A.boost) kn.push({ text: 'Boost', an: () => { this.boostT = true; }, aus: () => { this.boostT = false; } });
		const start = T.neu?.startText(v); if (start) kn.push({ text: start, an: () => T.neu.startTaste(v) });
		if (A.boost && T.neu?.inArena(v)) kn.push({ text: 'Punkte 0', an: () => T.neu.resetTaste(v) });
		T.zeigeKnoepfe(kn.length ? kn : null);
	}
	tipp(m, geraet) {
		if (geraet === 'handy') return '';
		if (m.art === 'mit') return (geraet === 'pad' ? 'Y' : 'E') + ': aussteigen · Maus/Stick: umsehen';
		const A = m.v.A, g = this.T.neu?.startText(m.v) ? ' · G: Start' : '';
		if (geraet === 'pad') return 'RT/LT: Gas/Bremse' + (A.gabel ? ' · Steuerkreuz hoch/runter: Gabel' : A.boost ? ' · X: Boost · A: hüpfen · Kreuz hoch: Anpfiff, runter: Punkte 0' : A.huepf ? ' · A: hüpfen' : A.drift ? ' · A: Handbremse' : '') + ' · Y: aussteigen';
		return 'W/S: Gas/Bremse · A/D: lenken' + (A.gabel ? ' · R/F: Gabel heben/senken' : A.boost ? ' · X/Shift: Boost · Leertaste: hüpfen · N: Punkte 0' : A.huepf ? ' · Leertaste: hüpfen' : A.drift ? ' · Leertaste: Handbremse (Drift)' : '') + (!A.boost && !A.gabel && (A.turbo ?? 1.3) > 1 ? ' · Shift: schneller' : '') + g + ' · E: aussteigen';
	}
	kamZiel(m) { const v = m.v; return { ziel: this.S.welt(v.x, v.y + v.A.kamH, v.z), abstand: v.A.kam }; }
	ego(m, auge) {
		const f = this.T.api.ich.figur;
		if (m.v.A.zu) { const p = this.sitzpunkt(m.v, m.sitz || 0); auge.set(p.x, p.y + 0.5, p.z); return true; } // geschlossene Kabine: Auge am Sitz
		f.kopfAus(true); f.gruppe.visible = true; f.gruppe.updateWorldMatrix(true, false); f.augeLokal(auge, 0.16, 0); f.gruppe.localToWorld(auge); return true;
	}

	// ---------- jedes Bild: Mitspieler, herrenlose Fahrzeuge, Sichtbarkeit ----------
	update(dt) {
		const T = this.T, H = this.U.halle, mein = T.modus?.von === this && T.modus.art !== 'mit' ? T.modus.v : null; // als Mitfahrer bewegt der Fahrer das Fahrzeug
		const [kx, kz] = this.U.lokal(T.api.camera.position.x, T.api.camera.position.z);
		const stufe = T.api.welt.letzteStufe?.name, weit = stufe === 'minimal' ? 60 : stufe === 'niedrig' ? 85 : 180; // Handy: Fahrzeuge nur aus der Nähe zeichnen (Leistungsregel)
		const fahrer = new Map(), warKlein = new Set(this.klein); this.klein.clear();
		if (T.modus?.von === this && T.modus.v.A.zu) this.klein.add(T.api.ich.figur);
		for (const s of T.api.andere.values()) {
			const fu = T.twVon(s)?.fu;
			if (!Array.isArray(fu) || fu.length !== 6 || !fu.every(Number.isFinite) || !this.liste[fu[0]] || this.liste[fu[0]] === mein) continue;
			const v = this.liste[fu[0]], a = Math.min(1, dt * 10);
			if (Math.hypot(fu[1] - v.x, fu[3] - v.z) > 12) { v.x = fu[1]; v.z = fu[3]; v.y = fu[2]; }
			v.vx = (fu[1] - v.x) * 10; v.vz = (fu[3] - v.z) * 10; // nur für Schräglage und Ton
				const alt = [v.x, v.z];
				{ const gh = T.twVon(s)?.gh; if (Array.isArray(gh) && gh[0] === v.i && Number.isFinite(gh[1])) { if (v.A.gabel) v.gabelH += (gh[1] - v.gabelH) * Math.min(1, dt * 10); else if (v.A.boost) v.boost = gh[1]; } }
			v.x += (fu[1] - v.x) * a; v.z += (fu[3] - v.z) * a; v.y += (fu[2] - v.y) * a; v.r = zumWinkel(v.r, fu[4], a); v.lenk = fu[5]; v.nick = 0;
				{ const e = 1 / Math.max(dt, 0.001), k = Math.min(1, dt * 8); v.rvx += ((v.x - alt[0]) * e - v.rvx) * k; v.rvz += ((v.z - alt[1]) * e - v.rvz) * k; } // Tempo des fremden Fahrzeugs (fürs Rammen)
			v.fremd = s.id; fahrer.set(v, s);
			this.setze(v); this.setzeFigur(s.figur, v);
		}
		for (const s of T.api.andere.values()) { // Mitfahrer der anderen
			const fm = T.twVon(s)?.fm, v = Array.isArray(fm) && fm.length === 2 ? this.liste[fm[0]] : null;
			if (v && v.A.mit?.[fm[1] - 1]) this.setzeFigur(s.figur, v, fm[1]);
		}
		if (T.modus?.von === this && T.modus.art === 'mit') this.setzeMich(T.modus);
		for (const v of this.liste) {
			if (v.fremd && !fahrer.has(v)) { v.fremd = null; v.vx = v.vz = 0; }
			if (!v.fremd && v !== mein) { // herrenlos: ausrollen (geschoben), auf den Boden sinken
				if (Math.abs(v.vx) + Math.abs(v.vz) > 0.02 || v.luft > 0 || v.nick) {
					this.rolleAus(v, dt, mein);
					v.vx *= Math.max(0, 1 - dt * 3); v.vz *= Math.max(0, 1 - dt * 3); v.lenk = 0; v.nick *= Math.max(0, 1 - dt * 4); if (Math.abs(v.nick) < 0.01) v.nick = 0;
					const boden = H.bodenLokal(v.x, v.z, v.y) ?? v.y;
					if (v.y > boden + 0.01) { v.vy -= 18 * dt; v.y = Math.max(boden, v.y + v.vy * dt); } else { v.y = boden; v.vy = 0; v.luft = 0; }
					this.setze(v);
				}
			}
			v.g.visible = (v.x - kx) ** 2 + (v.z - kz) ** 2 < weit * weit;
		}
		for (const f of this.klein) f.gruppe.scale.setScalar(0.0001);
		for (const f of warKlein) if (!this.klein.has(f)) f.gruppe.scale.setScalar(1); // ausgestiegen: wieder sichtbar
	}
	stand(s) {
		const m = this.T.modus;
		if (m?.von === this && m.art === 'mit') s.fm = [m.v.i, m.sitz];
		else if (m?.von === this) { const v = m.v; s.fu = [v.i, r2(v.x), r2(v.y), r2(v.z), r2(v.r), r2(v.lenk)]; if (v.A.gabel) s.gh = [v.i, r2(v.gabelH)]; else if (v.A.boost) s.gh = [v.i, r2(v.boost)]; }
	}
}
