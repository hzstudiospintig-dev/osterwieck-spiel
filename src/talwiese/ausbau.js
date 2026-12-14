// HZ Untergrund – Ausbau 14.12.2026 (Großauftrag Ole, Paket A): neue Bereiche rund um die Zentrale. Alles in Hallen-Koordinaten
// (Boden y = 0) und mit den Bausteinen aus halle.js (raum, tor, paneel …); baueHalle() ruft baueAusbau(H, bereich).
// - Hangar (Nordwest, x −106…−62, z 9…53, Decke 14 m) mit Schacht zur Bodenluke an der Talwiese (luke.js), zwei Stellplätze
// - Labor (Südwest, x −100…−62, z −37…−9): Wissenschaftler und Roboter (bewohner.js); nur zu Fuß (Poller, Fahrverbot)
// - Schleuse B (x −70…−56, z −52…−40): Vorraum mit Tor „SEKTOR B“ = Anschluss für das Spiel aus Paket B (src/talwiese/anschluss_b.txt)
// - Spielhalle Nord (x −10…58, z 34…54): Lichtjagd und Lava-Parcours (spiele_neu.js); nur zu Fuß
// - Ball-Arena (x −16…30, z −54…−34): Hoverball mit Fahrzeugen (spiele_neu.js), Tor zur Stunthalle
// Hier stehen nur Bau und feste Maße; was man dort tun kann, steht in luke.js, bewohner.js, wettkampf.js, spiele_neu.js.
import { raum, tor, paneel, sims, pflanze, sessel, L, rgb, T, NEON, FUGE, VOUTE, SCHWARZ, STAHL_D, GLAS, DUNKEL, STAHL,
	NACH_Z, NACH_MZ, NACH_X, NACH_MX, schirmFeld } from './halle.js';

const PI = Math.PI;
// ---------- feste Maße (auch für luke.js, bewohner.js, spiele_neu.js, fahrzeuge_unten.js) ----------
export const HANGAR = { x0: -106, z0: 9, x1: -62, z1: 53, h: 14,
	plaetze: [{ x: -96, z: 41, r: PI, name: 'HUBSCHRAUBER' }, { x: -72, z: 41, r: PI, name: 'FALKE FX' }], // Stellplätze (Richtung: Nase zum Schacht)
	pult: { x: -63.6, z: 30 } };                                                                             // Lukensteuerung an der Ostwand
export const LUKE = { x: -82, z: 18.5, halb: 9 };           // Schacht unter der Bodenluke: Quadrat 18 × 18 m
export const LABOR = { x0: -100, z0: -37, x1: -62, z1: -9, h: 7,
	feld: [-92, -30, -68, -16],                              // Roboter-Testfeld (nur hier laufen die Roboter)
	rundweg: [-96, -33.5, -66, -12.6],                       // Gang der Wissenschaftler rund um das Testfeld (Rechteck)
	// Arbeitsplätze der Wissenschaftler: Standpunkt, Blickrichtung (0 = nach +z), Tätigkeit
	stationen: [
		{ x: -90, z: -10.75, r: 0, art: 'loeten', name: 'Werkbank' }, { x: -76, z: -10.75, r: 0, art: 'tippen', name: 'Rechner' },
		{ x: -65.6, z: -20, r: PI / 2, art: 'tablet', name: 'Reaktor' }, { x: -99.0, z: -23, r: -PI / 2, art: 'schreiben', name: 'Tafel' },
		{ x: -63.7, z: -30.5, r: PI / 2, art: 'schrauben', name: 'Ladestation' }, { x: -80, z: -35.5, r: PI, art: 'mikroskop', name: 'Mikroskop' }],
	treff: { x: -94.5, z: -33.5 } };                         // Kaffee-Ecke: dort treffen sich die beiden
export const SCHLEUSE_B = { x0: -70, z0: -52, x1: -56, z1: -40, h: 6, tor: { x: -70, z: -46 }, vor: { x: -68.4, z: -46 } };
export const SPIEL_NORD = { x0: -10, z0: 34, x1: 58, z1: 54, h: 9 };
export const LICHTJAGD = { x0: -6.5, z0: 39.5, n: 6, raster: 1.5, feld: 1.38, pult: { x: 4.3, z: 44 } };
// Lava-Parcours: Plattformen [x0, z0, x1, z1, Höhe, Art] in Laufrichtung; art: 's' Start, 'c' Checkpoint, 'z' Ziel, 'b' Balken
export const PARCOURS = { lava: [22, 35, 57, 53], pult: { x: 20.6, z: 39.6 }, platten: [
	[22, 41, 26, 47, 0.3, 's'], [28, 43, 30, 45, 0.6], [32, 46, 33.4, 47.4, 0.9], [35.5, 43, 37, 44.5, 1.2], [37, 43.5, 43, 44, 1.2, 'b'],
	[43, 42.8, 45, 44.8, 1.2, 'c'], [47.2, 40, 48.6, 41.4, 1.5], [50.5, 37, 52, 38.5, 1.8], [54, 36, 56.5, 40, 2.0, 'c'], [54, 42.6, 55.4, 44, 2.3],
	[53.5, 46.6, 55, 48.1, 2.6], [50, 49, 51.5, 50.5, 2.9], [44, 49, 46.8, 51.5, 2.6, 'c'], [40, 49.5, 41.5, 51, 2.9], [33, 48.5, 37.8, 52.5, 3.2, 'z']] };
export const BALL = { x0: -16, z0: -54, x1: 30, z1: -34, h: 9, feld: [-14, -52.5, 28, -35.5], tor: [-47, -41], torHoch: 2.6, pult: { x: 0.6, z: -53 } };
export const PULTE = { kart: { x: -4.5, z: 58.6 }, paint: { x: 12.4, z: -6.9 }, kino: { x: -36.5, z: 40.2 }, tresor: { x: -37.6, z: -47.8 } }; // Start-Pulte der Wettkämpfe in den alten Bereichen

// Schrift auf dem Boden (wie bodenschrift in halle.js, aber aus dem zweiten Schrift-Atlas): blick 'n' = man schaut nach +z, 's', 'o', 'w'
function bschrift(H, text, x, z, hoehe, blick = 'n', farbe = 0xd9d8d2) {
	const r = { n: [[-1, 0, 0], [0, 0, 1]], s: [[1, 0, 0], [0, 0, -1]], o: [[0, 0, 1], [1, 0, 0]], w: [[0, 0, -1], [-1, 0, 0]] }[blick];
	H.s.tafel('schild2', H.atlas2.feld(text, 48), rgb(farbe), [x, 0.022, z], ...r, hoehe);
}
// Bedienpult: schwarze Säule mit schrägem Leuchtfeld (E startet dort etwas)
function pult(H, x, z, farbe = 0xfff4e4) {
	const { s, sperre } = H;
	s.box('metall', SCHWARZ, x, 0.5, z, 0.34, 1.0, 0.34); s.box('metall', STAHL_D, x, 1.04, z, 0.46, 0.08, 0.46, 0.25, 0, 0);
	s.box('leucht', L(farbe, 2.2), x, 1.09, z, 0.34, 0.012, 0.3, 0.25, 0, 0); s.box('leucht', L(farbe, 1.6), x, 0.04, z, 0.4, 0.03, 0.4);
	sperre(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 1.1);
}
// Kiste / Fass / Werkzeugwagen (mit Sperrfläche)
function kiste(H, x, z, b = 1, h = 1, f = 0x1c1d20) { H.s.box('matt', f, x, h / 2, z, b, h, b); H.s.box('metall', STAHL_D, x, h + 0.02, z, b + 0.04, 0.04, b + 0.04); H.sperre(x - b / 2, z - b / 2, x + b / 2, z + b / 2, h + 0.05); }
function fass(H, x, z, f = 0x2a2c2f) { H.s.zyl('metall', f, x, 0.48, z, 0.32, 0.32, 0.96, 16); for (const y of [0.25, 0.7]) H.s.torus('metall', STAHL_D, x, y, z, 0.325, 0.016, PI / 2, 0, 0, 16, 4); H.sperre(x - 0.33, z - 0.33, x + 0.33, z + 0.33, 1.0); }

// Laibung eines Durchgangs durch eine dicke Wand (Boden, Seiten, Sturz): achse 'z' = Wand quer zu z, Öffnung x a…b von z = von bis z = bis
function laibung(H, achse, a, b, von, bis, hh) {
	const { s } = H, W = 0x9a9da1;
	if (achse === 'z') { s.flach('boden', 0xffffff, 0, a, von, b, bis); s.flach('matt', 0x121314, hh, a, von, b, bis, -1); s.wandX('wand', W, a, von, bis, 0, hh, 1); s.wandX('wand', W, b, von, bis, 0, hh, -1); }
	else { s.flach('boden', 0xffffff, 0, von, a, bis, b); s.flach('matt', 0x121314, hh, von, a, bis, b, -1); s.wandZ('wand', W, a, von, bis, 0, hh, 1); s.wandZ('wand', W, b, von, bis, 0, hh, -1); }
}

// ---------- Hangar ----------
function hangar(H) {
	const { s, sperre, atlas2: atlas } = H, A = HANGAR, K = LUKE, h = A.h;
	raum(H, A.x0, A.z0, A.x1, A.z1, h, { ohneDecke: true, oeffnungen: { o: [[38, 50, 5.2]] } });
	// Decke mit Ausschnitt für den Schacht
	const [lx0, lz0, lx1, lz1] = [K.x - K.halb, K.z - K.halb, K.x + K.halb, K.z + K.halb], D = 0x121314;
	s.flach('matt', D, h, A.x0, A.z0, lx0, A.z1, -1); s.flach('matt', D, h, lx1, A.z0, A.x1, A.z1, -1); s.flach('matt', D, h, lx0, lz1, lx1, A.z1, -1); s.flach('matt', D, h, lx0, A.z0, lx1, lz0, -1);
	// Rahmen des Schachts an der Decke: schwarzer Stahl, Lichtlinie, Warnband
	for (const [x0, z0, x1, z1] of [[lx0 - 0.5, lz0 - 0.5, lx1 + 0.5, lz0], [lx0 - 0.5, lz1, lx1 + 0.5, lz1 + 0.5], [lx0 - 0.5, lz0, lx0, lz1], [lx1, lz0, lx1 + 0.5, lz1]]) s.q('metall', SCHWARZ, x0, h - 0.5, z0, x1, h + 0.02, z1);
	s.box('leucht', L(0xfff6ea, 2.4), K.x, h - 0.52, lz0 - 0.25, 18.6, 0.02, 0.12); s.box('leucht', L(0xfff6ea, 2.4), K.x, h - 0.52, lz1 + 0.25, 18.6, 0.02, 0.12);
	s.box('leucht', L(0xfff6ea, 2.4), lx0 - 0.25, h - 0.52, K.z, 0.12, 0.02, 18); s.box('leucht', L(0xfff6ea, 2.4), lx1 + 0.25, h - 0.52, K.z, 0.12, 0.02, 18);
	for (const [x, z] of [[lx0, lz0], [lx1, lz0], [lx0, lz1], [lx1, lz1]]) s.box('blinkA', L(NEON.orange, 3), x, h - 0.62, z, 0.3, 0.2, 0.3);
	// Startfläche unter dem Schacht: gelber Ring mit H, Warnband um die Schachtkante, Leitlinien
	s.flach('farbe', 0x0d0d0e, 0.012, lx0, lz0, lx1, lz1);
	s.ring('farbe', 0xe0b020, K.x, 0.02, K.z, 6.5, 6.95, 56); s.ring('leucht', L(0xffe2a0, 1.4), K.x, 0.03, K.z, 7.3, 7.36, 56);
	for (const d of [-1.5, 1.5]) s.flach('farbe', 0xe4e2dc, 0.022, K.x + d - 0.3, K.z - 2.6, K.x + d + 0.3, K.z + 2.6); s.flach('farbe', 0xe4e2dc, 0.022, K.x - 1.5, K.z - 0.3, K.x + 1.5, K.z + 0.3);
	s.band('warn', 0xffffff, [lx0, 0.02, lz1], [lx1, 0.02, lz1], [0, 0, 0.5], 0.9, [0, 1, 0]); s.band('warn', 0xffffff, [lx0 - 0.5, 0.02, lz0], [lx0 - 0.5, 0.02, lz1 + 0.5], [0.5, 0, 0], 0.9, [0, 1, 0]); s.band('warn', 0xffffff, [lx1, 0.02, lz0], [lx1, 0.02, lz1 + 0.5], [0.5, 0, 0], 0.9, [0, 1, 0]);
	bschrift(H, 'START · LUKE 01', K.x, lz1 + 1.6, 0.7, 's');
	// Stellplätze: Ring, Nummer, Name; Lichtfeld darüber
	A.plaetze.forEach((p, i) => {
		s.flach('farbe', 0x0b0b0c, 0.012, p.x - 6, p.z - 7.5, p.x + 6, p.z + 4.5);
		s.ring('farbe', 0xd9d8d2, p.x, 0.02, p.z - 1.5, 5.1, 5.3, 48); s.ring('leucht', VOUTE, p.x, 0.03, p.z - 1.5, 5.6, 5.65, 48);
		s.tafel('schild2', atlas.feld('0' + (i + 1), 80), rgb(0xd9d8d2), [p.x, 0.022, p.z - 1.5], [1, 0, 0], [0, 0, -1], 2.2);
		bschrift(H, p.name, p.x, p.z - 8.2, 0.5, 'n');
		s.box('metall', SCHWARZ, p.x, 10.4, p.z - 1.5, 7, 0.12, 9); s.box('leucht', L(0xfff6ea, 2.4), p.x, 10.33, p.z - 1.5, 6.4, 0.02, 8.4);
		for (const [a, c] of [[-3.3, -4.3], [3.3, -4.3], [3.3, 4.3], [-3.3, 4.3]]) s.rohr('metall', SCHWARZ, [p.x + a, 10.45, p.z - 1.5 + c], [p.x + a, h, p.z - 1.5 + c], 0.014, 5);
	});
	// Wände: Holz im Norden, Voute rundum, Schriftzug, Lichtfugen
	paneel(H, 'z', A.z1, A.x0 + 1.5, A.x1 - 1.5, 0.3, 6, -1);
	sims(H, 'z', A.z1, A.x0, A.x1, 8.2, -1); sims(H, 'x', A.x0, A.z0, A.z1, 8.2, 1); sims(H, 'x', A.x1, A.z0, 37, 8.2, -1); sims(H, 'z', A.z0, A.x0, A.x1, 8.2, 1);
	s.tafel('schild2', atlas.feld('HANGAR', 80), L(0xffffff, 1.6), [A.x0 + 0.1, 10.6, 31], ...NACH_X, 1.6);
	s.tafel('schild2', atlas.feld('SENKRECHTSTARTER · LUKE ZUR TALWIESE', 56), L(0xffffff, 1.3), [A.x0 + 0.1, 9.3, 31], ...NACH_X, 0.5);
	for (const z of [14, 23, 40, 48]) { s.box('matt', 0x111213, A.x0 + 0.28, 7, z, 0.56, 14, 1.2); s.box('leucht', VOUTE, A.x0 + 0.58, 7.2, z, 0.04, 12, 0.08); }
	// Lukensteuerung an der Ostwand: Pult mit Bildschirm
	const P = A.pult;
	s.q('metall', SCHWARZ, A.x1 - 0.5, 0, P.z - 1.4, A.x1 - 0.02, 2.3, P.z + 1.4); s.box('leucht', VOUTE, A.x1 - 0.52, 2.32, P.z, 0.04, 0.03, 2.8);
	s.tafel('bild', schirmFeld(2), [1.2, 1.2, 1.2], [A.x1 - 0.53, 1.55, P.z - 0.6], ...NACH_MX, 0.9, 1.0); s.tafel('bild', schirmFeld(3), [1.2, 1.2, 1.2], [A.x1 - 0.53, 1.55, P.z + 0.6], ...NACH_MX, 0.9, 1.0);
	s.tafel('schild2', atlas.feld('LUKENSTEUERUNG', 56), L(NEON.orange, 2.4), [A.x1 - 0.53, 2.6, P.z], ...NACH_MX, 0.3);
	sperre(A.x1 - 0.5, P.z - 1.4, A.x1, P.z + 1.4, 2.3); pult(H, P.x, P.z, NEON.orange);
	// Tanklager und Werkzeug in der Südwest-Ecke, Kistenstapel im Nordwesten
	for (const z of [11.2, 13.2]) { s.zyl('metall', 0xc8cacc, -103.6, 1.5, z, 0.8, 0.8, 2.6, 22); s.kugel('metall', 0xc8cacc, -103.6, 2.8, z, 0.8, 1, 0.5, 1, 16); s.zyl('metall', SCHWARZ, -103.6, 0.12, z, 0.9, 0.9, 0.24, 22); s.box('leucht', L(NEON.orange, 2), -102.78, 1.6, z, 0.02, 0.5, 0.3); }
	sperre(-104.5, 10.3, -102.7, 14.1, 3.2); s.rohr('metall', 0x8d949d, [-103.6, 3.2, 11.2], [-103.6, 3.2, 13.2], 0.05, 8);
	kiste(H, -103.6, 17, 1.2, 1.0); kiste(H, -103.6, 18.4, 1.0, 0.8, 0x2a2622); kiste(H, -104, 50.6, 1.4, 1.2); kiste(H, -102.4, 51, 1.2, 1.0, 0x2a2622); kiste(H, -103.9, 49, 1.0, 0.9);
	for (const [x, z] of [[-100.6, 51.6], [-99.8, 51.6], [-100.2, 50.9]]) fass(H, x, z);
	// Werkzeugwagen neben Platz 2, Feuerlöscher an den Wänden
	s.box('metall', 0x7a1a14, -66, 0.55, 51.4, 1.3, 0.8, 0.6); s.box('metall', STAHL_D, -66, 0.98, 51.4, 1.4, 0.06, 0.7); for (const d of [-0.5, 0.5]) s.zyl('matt', 0x09090a, -66 + d, 0.08, 51.4, 0.08, 0.08, 0.5, 10, PI / 2); sperre(-66.7, 51, -65.3, 51.8, 1.05);
	for (const [x, z, n] of [[A.x1 - 0.14, 35.6, -1], [A.x0 + 0.14, 30, 1], [A.x0 + 0.14, 44, 1]]) { s.zyl('metall', 0xb5221a, x, 1.2, z, 0.1, 0.1, 0.5, 10); s.box('leucht', L(0xff6050, 1.2), x + n * 0.02, 1.75, z, 0.02, 0.2, 0.2); }
	s.tafel('schild2', atlas.feld('HANGAR', 56), L(0xffffff, 1.6), [-55.98, 5.6, 44], ...NACH_X, 0.5); // im Nordgang über dem Tor (wie KINO gegenüber)
	H.lichter.push([-84, 11, 34, 0xfff4e6, 340, 52], [-96, 8, 41, 0xfff4e6, 260, 40], [-72, 8, 41, 0xfff4e6, 260, 40], [-82, 9, 18.5, 0xfff0dc, 300, 44]);
	// Verbindung zum Nordgang
	raum(H, -62, 38, -56, 50, 6, { wandStoff: 'holz', wand: 0xffffff, m: 4, ohneVoute: true, oeffnungen: { o: [[38, 50, 5.2]], w: [[38, 50, 5.2]] } });
	tor(H, 'x', -62, 38, 50, 5.2, 2.0); tor(H, 'x', -56, 38, 50, 5.2, 2.0); // Überlappung 2 m: sonst bleibt man an der Schwelle hängen (Wandabstand 0,75 m je Seite)
	s.box('leucht', L(0xfff6ea, 2.2), -59, 5.96, 44, 5, 0.02, 0.4); bschrift(H, 'HANGAR', -59, 44, 0.6, 'w');
}

// ---------- Schleuse B (Vorraum mit Tor zum Spiel aus Paket B) und Zugang zum Labor ----------
function schleuseB(H) {
	const { s, sperre, atlas2: atlas } = H, B = SCHLEUSE_B, tz = B.tor.z;
	raum(H, B.x0, B.z0, B.x1, B.z1, B.h, { wandStoff: 'holz', wand: 0xffffff, m: 4, ohneVoute: true, oeffnungen: { o: [[-50, -42, 4.5]], n: [[-67.6, -64.4, 2.6]] } });
	tor(H, 'x', -56, -50, -42, 4.5, 2.0);
	s.box('leucht', L(0xfff6ea, 2.2), -63, B.h - 0.04, tz, 12, 0.02, 0.4);
	// Tor SEKTOR B in der Westwand: schwarzer Rahmen, Leuchtring, geschlossenes Rolltor (das Spiel aus Paket B meldet sich hier an)
	const x = B.x0 + 0.06;
	s.q('metall', SCHWARZ, B.x0, 0, tz - 3.1, B.x0 + 0.5, 4.6, tz - 2.5); s.q('metall', SCHWARZ, B.x0, 0, tz + 2.5, B.x0 + 0.5, 4.6, tz + 3.1); s.q('metall', SCHWARZ, B.x0, 4.0, tz - 3.1, B.x0 + 0.5, 4.6, tz + 3.1);
	for (let i = 0; i < 14; i++) s.box('metall', i % 2 ? 0x24262a : 0x1b1c1f, x + 0.1, 0.15 + i * 0.28, tz, 0.08, 0.27, 5.0);
	s.box('lauf', L(NEON.cyan, 3), x + 0.5, 2.0, tz - 2.46, 0.03, 4.0, 0.08); s.box('lauf', L(NEON.cyan, 3), x + 0.5, 2.0, tz + 2.46, 0.03, 4.0, 0.08); s.box('lauf', L(NEON.cyan, 3), x + 0.5, 3.98, tz, 0.03, 0.08, 4.9);
	s.box('blinkB', L(0x9fe8ff, 2.2), x + 0.52, 4.3, tz, 0.03, 0.18, 2.2);
	s.tafel('schild2', atlas.feld('SEKTOR B', 80), L(0xffffff, 1.8), [x + 0.55, 5.2, tz], ...NACH_X, 0.8);
	bschrift(H, 'SEKTOR B', -64, tz, 0.7, 'w'); s.band('warn', 0xffffff, [-69, 0.02, tz - 2.5], [-69, 0.02, tz + 2.5], [0.5, 0, 0], 0.8, [0, 1, 0]);
	sperre(B.x0, tz - 3.1, B.x0 + 0.5, tz + 3.1, 4.6);
	s.tafel('schild2', atlas.feld('SEKTOR B · LABOR', 56), L(0xffffff, 1.6), [-55.98, 5.25, -46], ...NACH_X, 0.5);
	for (const [px, pz] of [[-69.3, -51.3], [-56.7, -51.3]]) { pflanze(s, px, 0, pz, 1.9); sperre(px - 0.3, pz - 0.3, px + 0.3, pz + 0.3, 2.2); }
	H.lichter.push([-63, 4.4, tz, 0xfff0dc, 150, 26]);
	// Durchgang zum Labor (nur zu Fuß: zwei Poller, Fahrverbot)
	tor(H, 'z', -38.5, -67.6, -64.4, 2.6, 3.3); laibung(H, 'z', -67.6, -64.4, -40, -37, 2.6);
	for (const px of [-66.75, -65.25]) { s.zyl('metall', 0xe0b020, px, 0.5, -38.5, 0.1, 0.1, 1.0, 12); s.zyl('leucht', L(0xffe2a0, 1.6), px, 1.01, -38.5, 0.1, 0.1, 0.03, 12); sperre(px - 0.12, -38.62, px + 0.12, -38.38, 1.05); }
	s.tafel('schild2', atlas.feld('LABOR · NUR ZU FUSS', 56), L(0xffffff, 1.5), [-66, 3.3, -40.02], ...NACH_MZ, 0.34);
	H.fahrverbot.push([-68.5, -41.4, -63.5, -36.5]);
}

// ---------- Labor ----------
function labor(H) {
	const { s, sperre, atlas2: atlas } = H, A = LABOR, W = 0xe6e8ea, F = A.feld;
	raum(H, A.x0, A.z0, A.x1, A.z1, A.h, { wand: 0xffffff, boden: 0xffffff, decke: 0x1a1b1d, oeffnungen: { s: [[-67.6, -64.4, 2.6]] } });
	H.fahrverbot.push([A.x0, A.z0, A.x1, A.z1]);
	// helle Deckenfelder
	for (let x = -94; x <= -68; x += 8.6) for (const z of [-30, -23, -16]) { s.box('metall', SCHWARZ, x, A.h - 0.12, z, 5.2, 0.1, 2.2); s.box('leucht', L(0xffffff, 2.2), x, A.h - 0.18, z, 4.8, 0.02, 1.8); }
	// Roboter-Testfeld: heller Boden, gelb-schwarzer Rand, Raster, Mittellinie
	s.flach('farbe', 0x9a9da1, 0.012, F[0], F[1], F[2], F[3]);
	for (const [a, b, w] of [[[F[0], 0.02, F[1]], [F[2], 0.02, F[1]], [0, 0, -0.35]], [[F[0], 0.02, F[3]], [F[2], 0.02, F[3]], [0, 0, 0.35]], [[F[0], 0.02, F[1]], [F[0], 0.02, F[3]], [-0.35, 0, 0]], [[F[2], 0.02, F[1]], [F[2], 0.02, F[3]], [0.35, 0, 0]]]) s.band('warn', 0xffffff, a, b, w, 0.7, [0, 1, 0]);
	for (let x = F[0] + 4; x < F[2]; x += 4) s.flach('farbe', 0x7c8085, 0.018, x - 0.02, F[1], x + 0.02, F[3]); for (let z = F[1] + 3.5; z < F[3]; z += 3.5) s.flach('farbe', 0x7c8085, 0.018, F[0], z - 0.02, F[2], z + 0.02);
	bschrift(H, 'ROBOTER-TESTFELD', -80, F[1] - 1.1, 0.5, 'n', 0x3a3c40);
	// Hindernisse im Testfeld, an denen die Roboter üben (und anecken): Pylonen und eine Kiste
	for (const [x, z] of [[-86, -27], [-74, -19], [-80, -23]]) { s.kegel('matt', 0xe07a1f, x, 0.26, z, 0.16, 0.52, 10); s.box('matt', 0x101112, x, 0.02, z, 0.36, 0.04, 0.36); }
	// Nordwand: Werkbank-Zeile mit Geräten, Bildschirmen, Lötstation
	s.q('matt', 0x0e0e0f, -97, 0, A.z1 - 1.0, -70, 0.92, A.z1 - 0.1); s.q('holz', 0xffffff, -97.1, 0.92, A.z1 - 1.1, -69.9, 0.98, A.z1 - 0.05); s.box('leucht', FUGE, -83.5, 0.08, A.z1 - 1.01, 27, 0.05, 0.02); sperre(-97.1, A.z1 - 1.1, -69.9, A.z1, 1.0);
	for (const [k, x] of [-94, -86, -78, -73].entries()) { s.box('metall', 0x050506, x, 1.55, A.z1 - 0.3, 1.2, 0.72, 0.05); s.tafel('bild', schirmFeld(k % 4), [1.15, 1.15, 1.15], [x, 1.55, A.z1 - 0.34], ...NACH_MZ, 0.64, 1.1); s.box('metall', SCHWARZ, x, 1.1, A.z1 - 0.3, 0.1, 0.24, 0.08); }
	s.box('metall', 0x2a2c2f, -90, 1.06, A.z1 - 0.62, 0.5, 0.16, 0.34); s.rohr('metall', 0x8d949d, [-90.5, 1.0, A.z1 - 0.6], [-90.6, 1.24, A.z1 - 0.72], 0.012, 5); s.box('blinkB', L(0xffb060, 2.6), -90.62, 1.26, A.z1 - 0.73, 0.03, 0.03, 0.03); // Lötkolben glimmt
	for (const x of [-82, -81.4, -80.8]) s.zyl('glas', GLAS, x, 1.12, A.z1 - 0.55, 0.07, 0.09, 0.28, 10); s.zyl('leucht', L(0x7dffa0, 1.8), -81.4, 1.06, A.z1 - 0.55, 0.06, 0.08, 0.14, 10);
	s.tafel('schild2', atlas.feld('LABOR', 80), L(0x101214, 1), [-83.5, 5.2, A.z1 - 0.03], ...NACH_MZ, 1.2);
	// Westwand: Tafel mit Formeln, Regal mit Bauteilen
	s.q('matt', 0x0b1512, A.x0 + 0.04, 1.0, -27, A.x0 + 0.1, 3.2, -19); s.q('metall', 0x8d949d, A.x0 + 0.02, 0.94, -27.06, A.x0 + 0.12, 1.0, -18.94); s.q('metall', 0x8d949d, A.x0 + 0.02, 3.2, -27.06, A.x0 + 0.12, 3.26, -18.94);
	[['E = m · c²', -25, 2.7, 0.34], ['F = m · a', -21.6, 2.75, 0.3], ['Luke = Loch + Deckel', -23.5, 2.1, 0.26], ['Kaffee → Ideen', -24.6, 1.5, 0.26], ['Roboter ≠ Fußball?', -21.3, 1.45, 0.22]].forEach(([t, z, y, g]) => s.tafel('schild2', atlas.feld(t, 48), rgb(0xe8efe9), [A.x0 + 0.12, y, z], ...NACH_X, g));
	for (const z of [-15.5, -13]) { for (const y of [0.1, 0.8, 1.5, 2.2]) s.box('metall', SCHWARZ, A.x0 + 0.35, y, z, 0.6, 0.05, 2.0); for (const d of [-1, 1]) s.box('metall', SCHWARZ, A.x0 + 0.35, 1.15, z + d * 1.0, 0.6, 2.3, 0.05); for (let i = 0; i < 9; i++) s.box('matt', [0x2a2c2f, 0x6f7a68, 0x7a1a14, 0xdcdad4][i % 4], A.x0 + 0.35, 0.3 + (i % 3) * 0.7, z - 0.7 + Math.floor(i / 3) * 0.7, 0.4, 0.3, 0.5); sperre(A.x0, z - 1.05, A.x0 + 0.66, z + 1.05, 2.3); }
	// Ostwand: Versuchsreaktor hinter Glas (pulsierender Kern) und zwei Roboter-Ladestationen
	s.zyl('metall', SCHWARZ, -63.6, 0.2, -20, 1.2, 1.3, 0.4, 28); s.zyl('glas', GLAS, -63.6, 1.9, -20, 1.05, 1.05, 3.0, 28, 0, 0, 0, true); s.zyl('metall', SCHWARZ, -63.6, 3.55, -20, 1.2, 1.2, 0.3, 28);
	s.kugel('blinkB', L(0x9fe8ff, 2.4), -63.6, 1.9, -20, 0.42, 1, 1.2, 1, 16); for (const y of [1.2, 2.6]) s.torus('metall', 0x8d949d, -63.6, y, -20, 0.62, 0.035, PI / 2, 0, 0, 24, 6);
	s.rohr('metall', 0x55585c, [-63.6, 3.7, -20], [-63.6, A.h, -20], 0.12, 10); sperre(-64.9, -21.3, -62.3, -18.7, 3.7);
	s.tafel('schild2', atlas.feld('VERSUCH 7', 56), L(0x101214, 1), [A.x1 - 0.03, 4.4, -20], ...NACH_MX, 0.36);
	for (const z of [-29.5, -31.5]) { s.q('metall', SCHWARZ, A.x1 - 0.5, 0, z - 0.45, A.x1 - 0.02, 1.3, z + 0.45); s.box('leucht', L(0x7dffa0, 2), A.x1 - 0.52, 1.0, z, 0.02, 0.1, 0.5); s.flach('farbe', 0x3a3c40, 0.016, A.x1 - 1.5, z - 0.5, A.x1 - 0.5, z + 0.5); sperre(A.x1 - 0.5, z - 0.45, A.x1, z + 0.45, 1.3); }
	// Südwand: Mikroskop-Tisch
	s.q('matt', 0x0e0e0f, -83, 0, A.z0 + 0.1, -77, 0.92, A.z0 + 1.0); s.q('holz', 0xffffff, -83.1, 0.92, A.z0 + 0.05, -76.9, 0.98, A.z0 + 1.1); sperre(-83.1, A.z0, -76.9, A.z0 + 1.1, 1.0);
	s.box('metall', 0xdcdad4, -80, 1.03, A.z0 + 0.6, 0.3, 0.08, 0.36); s.rohr('metall', 0xdcdad4, [-80, 1.05, A.z0 + 0.45], [-80, 1.5, A.z0 + 0.5], 0.03, 8); s.zyl('metall', 0x1a1b1d, -80, 1.42, A.z0 + 0.62, 0.035, 0.03, 0.34, 10, -0.5); s.box('leucht', L(0xffffff, 2), -80, 1.09, A.z0 + 0.62, 0.1, 0.01, 0.1);
	for (const x of [-82.2, -78]) { s.box('metall', 0x050506, x, 1.4, A.z0 + 0.3, 0.9, 0.56, 0.05); s.tafel('bild', schirmFeld(x < -80 ? 0 : 2), [1.15, 1.15, 1.15], [x, 1.4, A.z0 + 0.34], ...NACH_Z, 0.5, 0.82); }
	// Kaffee-Ecke (Südwest): zwei Sessel, Tisch, Kaffeemaschine, Pflanze
	sessel(s, -97.6, 0, -34.3, PI / 2); sessel(s, -95.2, 0, -35.9, 0); sperre(-98.1, -34.8, -97.1, -33.8, 0.9); sperre(-95.7, -36.4, -94.7, -35.4, 0.9);
	s.zyl('holz', 0xffffff, -96.6, 0.44, -35.6, 0.5, 0.5, 0.05, 20); s.zyl('metall', SCHWARZ, -96.6, 0.22, -35.6, 0.06, 0.22, 0.44, 10); sperre(-97.1, -36.1, -96.1, -35.1, 0.5);
	s.q('matt', 0x0e0e0f, A.x0 + 0.1, 0, -32.2, A.x0 + 0.8, 0.95, -30.4); s.box('metall', 0x7a1a14, A.x0 + 0.45, 1.2, -31.3, 0.4, 0.5, 0.5); s.box('blinkC', L(0xff5040, 2), A.x0 + 0.66, 1.3, -31.3, 0.02, 0.04, 0.04); sperre(A.x0, -32.3, A.x0 + 0.85, -30.3, 1.5);
	pflanze(s, A.x0 + 0.6, 0, A.z0 + 0.6, 2.0); sperre(A.x0 + 0.3, A.z0 + 0.3, A.x0 + 0.9, A.z0 + 0.9, 2.2);
	bschrift(H, 'KAFFEE', -95.5, -31.8, 0.3, 'w', 0x3a3c40);
	H.lichter.push([-80, 5.4, -23, 0xffffff, 300, 40], [-94, 4.5, -31, 0xffe2c0, 140, 22], [-66, 4.5, -22, 0xcfe8ff, 160, 22]);
}

// ---------- Spielhalle Nord: Lichtjagd (West), Vorraum, Lava-Parcours (Ost) ----------
function spielNord(H) {
	const { s, sperre, atlas2: atlas, boeden } = H, A = SPIEL_NORD, LJ = LICHTJAGD, PC = PARCOURS;
	raum(H, A.x0, A.z0, A.x1, A.z1, A.h, { oeffnungen: { s: [[11.2, 13.8, 3.2]], n: [[15.2, 18.8, 3.2]] } });
	tor(H, 'z', 33, 11.2, 13.8, 3.2, 3.0); tor(H, 'z', 55, 15.2, 18.8, 3.2, 3.0); // 2 m dicke Wand: Überlappung 3 m laibung(H, 'z', 11.2, 13.8, 32, 34, 3.2); laibung(H, 'z', 15.2, 18.8, 54, 56, 3.2);
	H.fahrverbot.push([A.x0, 31.2, A.x1, 56.8]);
	s.tafel('schild2', atlas.feld('SPIELHALLE', 56), L(0xffffff, 1.6), [12.5, 4.0, 31.96], ...NACH_MZ, 0.5); s.tafel('schild2', atlas.feld('SPIELHALLE', 56), L(0xffffff, 1.6), [17, 4.0, 56.06], ...NACH_Z, 0.5);
	for (let x = 0; x <= 50; x += 12.5) { s.box('matt', 0x070708, x, A.h - 0.35, 44, 0.6, 0.7, 20); s.box('leucht', L(0xfff6ea, 2.2), x + 3, A.h - 0.04, 44, 0.3, 0.02, 14); }
	bschrift(H, 'LICHTJAGD', 5.2, 37, 0.5, 'w'); bschrift(H, 'LAVA-PARCOURS', 20.4, 51, 0.5, 'o');
	// Lichtjagd: dunkles Feld mit Rahmen (die 36 Leuchtfelder baut spiele_neu.js)
	const f0 = LJ.x0 - 0.3, f1 = LJ.x0 + LJ.n * LJ.raster + 0.18, g0 = LJ.z0 - 0.3, g1 = LJ.z0 + LJ.n * LJ.raster + 0.18;
	s.flach('farbe', 0x050506, 0.012, f0, g0, f1, g1); for (const [a, b, c, d] of [[f0, g0, f1, g0 + 0.08], [f0, g1 - 0.08, f1, g1], [f0, g0, f0 + 0.08, g1], [f1 - 0.08, g0, f1, g1]]) s.flach('leucht', VOUTE, 0.03, a, b, c, d);
	s.tafel('schild2', atlas.feld('LICHTJAGD', 80), L(0xffffff, 1.7), [A.x0 + 0.05, 5.4, 44], ...NACH_X, 1.1);
	s.tafel('schild2', atlas.feld('GRÜN +1 · GOLD +3 · ROT −2', 48), L(0xffffff, 1.3), [A.x0 + 0.05, 4.3, 44], ...NACH_X, 0.4);
	pult(H, LJ.pult.x, LJ.pult.z, 0x7dffa0);
	// Lava-Parcours: glühender Boden, Plattformen auf Säulen (begehbar oben, gesperrt an den Seiten)
	const [lx0, lz0, lx1, lz1] = PC.lava;
	s.flach('leucht', [0.5, 0.12, 0.03], 0.02, lx0, lz0, lx1, lz1);
	for (let i = 0; i < 46; i++) { const x = lx0 + 1 + ((i * 7919) % 330) / 10, z = lz0 + 0.6 + ((i * 3571) % 168) / 10, r = 0.5 + (i % 5) * 0.22; s.scheibe('leucht', i % 3 ? [1.5, 0.5, 0.08] : [2.2, 1.1, 0.2], x, 0.024 + (i % 4) * 0.0006, z, r, -PI / 2, 0, 0, 14); }
	s.q('metall', SCHWARZ, lx0 - 0.3, 0, lz0, lx0, 0.28, 41); s.q('metall', SCHWARZ, lx0 - 0.3, 0, 47, lx0, 0.28, lz1); s.box('leucht', L(0xff7040, 2), lx0 - 0.15, 0.29, 44, 0.06, 0.02, 18);
	sperre(lx0 - 0.3, lz0, lx0, 41, 0.6); sperre(lx0 - 0.3, 47, lx0, lz1, 0.6);
	PC.platten.forEach(([x0, z0, x1, z1, h, art], i) => {
		const f = art === 's' ? 0x1f3a2a : art === 'z' ? 0x5a4a16 : art === 'c' ? 0x1c2c40 : 0x17181a, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
		s.q('metall', f, x0, h - 0.16, z0, x1, h, z1); s.q('leucht', art === 'z' ? L(0xffd23a, 2) : art === 'c' ? L(0x9fe8ff, 2) : art === 's' ? L(0x7dffa0, 2) : VOUTE, x0 - 0.02, h - 0.2, z0 - 0.02, x1 + 0.02, h - 0.16, z1 + 0.02);
		if (art === 'b') { for (const x of [x0 + 1, x1 - 1]) s.box('metall', SCHWARZ, x, (h - 0.2) / 2, mz, 0.2, h - 0.2, 0.2); }
		else s.box('metall', SCHWARZ, mx, (h - 0.2) / 2, mz, Math.min(0.9, x1 - x0 - 0.4), Math.max(0.02, h - 0.2), Math.min(0.9, z1 - z0 - 0.4));
		boeden.push({ x0, z0, x1, z1, y0: h, y1: h, achse: 'x' }); sperre(x0, z0, x1, z1, h, 0);
		if (art === 'c' || art === 'z') s.tafel('schild2', atlas.feld(art === 'z' ? 'ZIEL' : 'CHECKPOINT', 56), art === 'z' ? L(0xffd23a, 2) : L(0x9fe8ff, 1.8), [mx, h + 0.012, mz], [-1, 0, 0], [0, 0, 1], art === 'z' ? 0.7 : 0.26);
		if (art === 's') s.tafel('schild2', atlas.feld('START', 56), L(0x7dffa0, 1.8), [mx, h + 0.012, mz], [0, 0, 1], [1, 0, 0], 0.6);
	});
	s.tafel('schild2', atlas.feld('LAVA-PARCOURS', 80), L(0xff9a60, 2.2), [A.x1 - 0.05, 6.4, 44], ...NACH_MX, 1.1);
	s.tafel('schild2', atlas.feld('RENNEN FÜR SPRINTER · BODEN = LAVA', 48), L(0xffffff, 1.3), [A.x1 - 0.05, 5.3, 44], ...NACH_MX, 0.4);
	pult(H, PC.pult.x, PC.pult.z, 0xff9a60);
	// Vorraum: Bank-Podest und Pflanzen
	for (const [x, z] of [[6.6, 34.6], [19.4, 53.4]]) { pflanze(s, x, 0, z, 2.0); sperre(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 2.2); }
	H.lichter.push([13, 6, 44, 0xfff4e6, 260, 40], [-2, 6, 44, 0xeaf4ff, 240, 34], [40, 7, 44, 0xffc8a0, 300, 46]);
}

// ---------- Ball-Arena (Hoverball): Feld mit Banden, zwei Tore, Tor zur Stunthalle ----------
function ballArena(H) {
	const { s, sperre, atlas2: atlas } = H, A = BALL, [fx0, fz0, fx1, fz1] = A.feld, [t0, t1] = A.tor, mx = (fx0 + fx1) / 2, mz = (fz0 + fz1) / 2;
	raum(H, A.x0, A.z0, A.x1, A.z1, A.h, { oeffnungen: { s: [[2, 12, 4.5]] } });
	tor(H, 'z', -55, 2, 12, 4.5, 3.0); laibung(H, 'z', 2, 12, -56, -54, 4.5);
	s.tafel('schild2', atlas.feld('BALL-ARENA', 56), L(0xffffff, 1.6), [7, 5.3, -56.06], ...NACH_MZ, 0.6);
	// Spielfeld: dunkler Glanzboden, Linien, Mittelkreis, Torräume in Teamfarbe (West = orange, Ost = blau)
	s.flach('farbe', 0x0b0c0e, 0.012, fx0, fz0, fx1, fz1);
	for (const [a, b, c, d] of [[fx0, fz0, fx1, fz0 + 0.1], [fx0, fz1 - 0.1, fx1, fz1], [fx0, fz0, fx0 + 0.1, fz1], [fx1 - 0.1, fz0, fx1, fz1], [mx - 0.05, fz0, mx + 0.05, fz1]]) s.flach('farbe', 0xd9d8d2, 0.02, a, b, c, d);
	s.ring('farbe', 0xd9d8d2, mx, 0.02, mz, 3.9, 4.0, 56); s.ring('leucht', VOUTE, mx, 0.03, mz, 0.4, 0.46, 24);
	const ORANGE = 0xff8a2a, BLAU = 0x2ea6ff;
	for (const [x, f, n] of [[fx0, ORANGE, 1], [fx1, BLAU, -1]]) {
		s.flach('farbe', f === ORANGE ? 0x3a2010 : 0x10243a, 0.016, Math.min(x, x + n * 5), t0 - 2, Math.max(x, x + n * 5), t1 + 2);
		// Tor: Rahmen in Teamfarbe, dunkles Netz dahinter (im Wandstreifen)
		for (const z of [t0, t1]) s.box('leucht', L(f, 2.4), x - n * 0.1, A.torHoch / 2, z, 0.16, A.torHoch, 0.16); s.box('leucht', L(f, 2.4), x - n * 0.1, A.torHoch, (t0 + t1) / 2, 0.16, 0.16, t1 - t0 + 0.16);
		s.q('matt', 0x050506, x - n * 0.2, 0, t0, x - n * 1.9, A.torHoch, t1); s.wandX('netz', [0.8, 0.8, 0.8], x - n * 0.22, t0, t1, 0, A.torHoch, n, 0.4);
		s.tafel('schild2', atlas.feld(f === ORANGE ? 'ORANGE' : 'BLAU', 56), L(f, 2.2), [x + n * 2.6, 0.022, (t0 + t1) / 2], [0, 0, -n], [-n, 0, 0], 0.9); // vom Feld aus lesbar
	}
	// Banden rund ums Feld (1 m, Glasaufsatz), offen an den Toren und am Tor zur Stunthalle
	const bande = (x0, z0, x1, z1) => { s.q('metall', 0x1a1b1d, x0, 0, z0, x1, 1.0, z1); s.q('glas', GLAS, x0, 1.0, z0, x1, 2.2, z1); sperre(x0, z0, x1, z1, 2.2); };
	bande(fx0 - 0.2, fz1, fx1 + 0.2, fz1 + 0.16); bande(fx0 - 0.2, fz0 - 0.16, 2, fz0); bande(12, fz0 - 0.16, fx1 + 0.2, fz0);
	for (const [x, n] of [[fx0, -1], [fx1, 1]]) { bande(Math.min(x, x + n * 0.16), fz0, Math.max(x, x + n * 0.16), t0); bande(Math.min(x, x + n * 0.16), t1, Math.max(x, x + n * 0.16), fz1); sperre(Math.min(x + n * 1.9, x + n * 2), t0, Math.max(x + n * 1.9, x + n * 2), t1, A.torHoch + 0.4); }
	s.band('warn', 0xffffff, [2, 0.02, fz0 - 0.5], [12, 0.02, fz0 - 0.5], [0, 0, 0.5], 0.8, [0, 1, 0]);
	s.tafel('schild2', atlas.feld('HOVERBALL', 80), L(0xffffff, 1.7), [mx, 6.6, A.z1 - 0.05], ...NACH_MZ, 1.2);
	s.tafel('schild2', atlas.feld('BALL INS GEGNERISCHE TOR · ALLE FAHRZEUGE ERLAUBT', 48), L(0xffffff, 1.3), [mx, 5.5, A.z1 - 0.05], ...NACH_MZ, 0.4);
	for (let x = fx0 + 4; x < fx1; x += 8.5) { s.box('matt', 0x070708, x, A.h - 0.3, mz, 0.5, 0.6, A.z1 - A.z0); s.box('leucht', L(0xfff6ea, 2.4), x + 2.2, A.h - 0.04, mz, 0.3, 0.02, 15); }
	pult(H, A.pult.x, A.pult.z, 0xffd23a);
	bschrift(H, 'BALL-ARENA · BUGGYS', 14, -60.6, 0.5, 's');
	H.lichter.push([mx - 11, 7, mz, 0xfff4e6, 320, 44], [mx + 11, 7, mz, 0xfff4e6, 320, 44]);
}

// Pulte der Wettkämpfe in den alten Bereichen (Kartbahn, Paintball)
function altePulte(H, name) {
	if (name === 'kart') { pult(H, PULTE.kart.x, PULTE.kart.z, 0xffd23a); bschrift(H, 'RENNEN', PULTE.kart.x, PULTE.kart.z + 1.2, 0.3, 's'); }
	if (name === 'paint') { pult(H, PULTE.paint.x, PULTE.paint.z, 0xff3b6b); }
	if (name === 'kino') { pult(H, PULTE.kino.x, PULTE.kino.z, 0xffd23a); bschrift(H, 'QUIZ', PULTE.kino.x + 1.2, PULTE.kino.z, 0.3, 'o'); H.s.flach('leucht', L(0xffffff, 0.9), 0.03, -20.1, 38.3, -20.04, 51.7); bschrift(H, 'KINO-QUIZ · 1, 2 ODER 3', -20.6, 45, 0.34, 'o'); }
	if (name === 'tresor') { pult(H, PULTE.tresor.x, PULTE.tresor.z, 0xffd23a); bschrift(H, 'CODE KNACKEN', PULTE.tresor.x + 1.6, PULTE.tresor.z, 0.26, 'o'); }
	// Schaustücke ohne Funktion deutlich kennzeichnen; Wertungen der Stunthalle anschreiben (Nachbesserung 14.12.)
	if (name === 'schilder') {
		bschrift(H, 'SCHAUSTÜCK · LAGEBILD', 0, -6.6, 0.22, 'n'); bschrift(H, 'AUSSTELLUNG · NICHT ANFASSEN', 9.3, -24.5, 0.2, 'w'); bschrift(H, 'PRÜFLAUF AUTOMATISCH · SCHAUSTÜCK', 37.5, -66.6, 0.26, 's');
		bschrift(H, 'DRIFT-WERTUNG: QUER FAHREN = PUNKTE', 0, -78.6, 0.34, 's'); bschrift(H, 'SPRUNGHÖHE WIRD GEMESSEN', -44, -84.6, 0.3, 's'); bschrift(H, 'WEITSPRUNG WIRD GEMESSEN', -17.5, -64.8, 0.3, 's'); bschrift(H, 'TURMSPRUNG: WEITE WIRD GEMESSEN', 35, -104.6, 0.3, 's');
	}
}

// bereich(name, rahmen, weit, bau) kommt aus baueHalle(); Rückgabe: Maße für die anderen Dateien
export function baueAusbau(H, bereich) {
	// Sichtweite der Bereiche (Leistungsregel): geschlossene Räume sieht man nur durch ihre Tür, sie werden erst aus der Nähe gezeichnet
	bereich('hangar', [HANGAR.x0, HANGAR.z0, -56, HANGAR.z1], 110, () => hangar(H));
	bereich('labor', [LABOR.x0, SCHLEUSE_B.z0, -56, LABOR.z1], 75, () => { schleuseB(H); labor(H); altePulte(H, 'tresor'); });
	bereich('spielnord', [SPIEL_NORD.x0, SPIEL_NORD.z0, SPIEL_NORD.x1, SPIEL_NORD.z1], 75, () => { spielNord(H); altePulte(H, 'kart'); altePulte(H, 'kino'); });
	bereich('ball', [BALL.x0, BALL.z0, BALL.x1, BALL.z1], 75, () => { ballArena(H); altePulte(H, 'paint'); altePulte(H, 'schilder'); });
	return { HANGAR, LUKE, LABOR, SCHLEUSE_B, SPIEL_NORD, LICHTJAGD, PARCOURS, BALL, PULTE };
}
