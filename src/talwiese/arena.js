// HZ Untergrund: die neue Ball-Arena (15.12.2026, Auftrag Ole 14): Spielfeld doppelt so groß (84 × 34 m statt 42 × 17 m), Tore mit sichtbarem
// Netz (keine schwarze Wand mehr), Gang rundum ≥ 4,8 m, zwei Einfahrten (Energie-Gatter) in den Längsbanden, Gang vom Lager her.
// Eigenes Aussehen, nur das Spielprinzip „Auto-Fußball“ ist bekannt. Lokale Hallen-Koordinaten (Maße: BALL in ausbau.js).
import { raum, tor, sims, L, rgb, VOUTE, SCHWARZ, STAHL_D, GLAS, NACH_Z, NACH_MZ, NACH_X, NACH_MX } from './halle.js';
import { BALL, pult, bschrift, laibung } from './ausbau.js';

const PI = Math.PI;
export function baueArena(H) {
	const { s, sperre, atlas2: atlas } = H, A = BALL, [fx0, fz0, fx1, fz1] = A.feld, [t0, t1] = A.tor, mx = (fx0 + fx1) / 2, mz = (fz0 + fz1) / 2, tiefe = A.tief;
	const ORANGE = 0xff8a2a, BLAU = 0x2ea6ff;
	// ----- Gang vom Lager (x 30 … 62) und die Halle -----
	raum(H, 30, -49, 62, -39, 5.4, { wandStoff: 'holz', wand: 0xffffff, m: 4, ohneVoute: true, oeffnungen: { w: [[-48, -40, 4.5]], o: [[A.tuer[0], A.tuer[1], 4.5]] } });
	s.box('leucht', L(0xfff6ea, 2.2), 46, 5.36, -44, 24, 0.02, 0.4); bschrift(H, 'BALL-ARENA', 46, -44, 0.7, 'o');
	for (const x of [38, 54]) s.band('warn', 0xffffff, [x, 0.02, -49], [x, 0.02, -39], [0.5, 0, 0], 0.8, [0, 1, 0]);
	H.lichter.push([46, 4.6, -44, 0xfff0dc, 150, 26]);
	raum(H, A.x0, A.z0, A.x1, A.z1, A.h, { oeffnungen: { w: [[A.tuer[0], A.tuer[1], 4.5]] } });
	tor(H, 'x', A.x0, A.tuer[0], A.tuer[1], 4.5, 3.0);
	s.tafel('schild2', atlas.feld('BALL-ARENA', 56), L(0xffffff, 1.6), [A.x0 + 0.04, 5.8, -44], ...NACH_X, 0.7);
	// ----- Spielfeld: dunkler Glanzboden, Linien, Mittelkreis, Torräume in Teamfarbe (West = orange, Ost = blau) -----
	s.flach('farbe', 0x15171b, 0.012, fx0, fz0, fx1, fz1);
	const strich = 0.16;
	for (const [a, b, c, d] of [[fx0, fz0, fx1, fz0 + strich], [fx0, fz1 - strich, fx1, fz1], [fx0, fz0, fx0 + strich, fz1], [fx1 - strich, fz0, fx1, fz1], [mx - strich / 2, fz0, mx + strich / 2, fz1]]) s.flach('farbe', 0xd9d8d2, 0.02, a, b, c, d);
	s.ring('farbe', 0xd9d8d2, mx, 0.02, mz, 7.7, 7.86, 72); s.ring('leucht', VOUTE, mx, 0.03, mz, 0.7, 0.8, 32);
	for (const [x, f, n] of [[fx0, ORANGE, 1], [fx1, BLAU, -1]]) {
		s.flach('farbe', f === ORANGE ? 0x3a2010 : 0x10243a, 0.016, Math.min(x, x + n * 9), t0 - 3, Math.max(x, x + n * 9), t1 + 3); // Torraum
		s.flach('farbe', f === ORANGE ? 0x2a170a : 0x0a1a2c, 0.016, Math.min(x, x - n * tiefe), t0, Math.max(x, x - n * tiefe), t1); // Boden im Tornetz
		// Tor: Pfosten und Latte in Teamfarbe, Netz von allen Seiten sichtbar (hinten, beide Seiten, oben)
		for (const z of [t0, t1]) s.box('leucht', L(f, 2.4), x, A.torHoch / 2, z, 0.24, A.torHoch, 0.24);
		s.box('leucht', L(f, 2.4), x, A.torHoch, (t0 + t1) / 2, 0.24, 0.24, t1 - t0 + 0.24);
		const xb = x - n * tiefe, N = [0.85, 0.85, 0.85];
		s.wandX('netz', N, xb, t0, t1, 0, A.torHoch, 1, 0.45); s.wandZ('netz', N, t0, Math.min(x, xb), Math.max(x, xb), 0, A.torHoch, 1, 0.45); s.wandZ('netz', N, t1, Math.min(x, xb), Math.max(x, xb), 0, A.torHoch, 1, 0.45);
		s.flach('netz', N, A.torHoch, Math.min(x, xb), t0, Math.max(x, xb), t1, 1, 0.45);
		s.box('metall', STAHL_D, xb, A.torHoch / 2, t0, 0.1, A.torHoch, 0.1); s.box('metall', STAHL_D, xb, A.torHoch / 2, t1, 0.1, A.torHoch, 0.1); s.box('metall', STAHL_D, xb, A.torHoch, (t0 + t1) / 2, 0.1, 0.1, t1 - t0);
		// Sperren: Rückwand und Seiten des Tornetzes (nur das Feld ist offen)
		sperre(Math.min(xb, xb) - 0.1, t0, xb + 0.1, t1, A.torHoch); sperre(Math.min(x, xb), t0 - 0.1, Math.max(x, xb), t0 + 0.1, A.torHoch); sperre(Math.min(x, xb), t1 - 0.1, Math.max(x, xb), t1 + 0.1, A.torHoch);
		s.tafel('schild2', atlas.feld(f === ORANGE ? 'ORANGE' : 'BLAU', 56), L(f, 2.2), [x + n * 4.5, 0.022, mz], [0, 0, -n], [-n, 0, 0], 1.3);
	}
	// ----- Banden: 1 m Stahl, darüber Glas; offen am Tor und an den zwei Einfahrten (Energie-Gatter) -----
	const bande = (x0, z0, x1, z1) => { s.q('metall', 0x1a1b1d, x0, 0, z0, x1, 1.0, z1); s.q('glas', GLAS, x0, 1.0, z0, x1, 2.2, z1); s.q('leucht', L(0xfff6ea, 1.2), x0 - 0.012, 1.0, z0 - 0.012, x1 + 0.012, 1.03, z1 + 0.012); sperre(x0, z0, x1, z1, 2.2); };
	const [g0, g1] = A.gatter;
	for (const z of [fz0, fz1]) { const a = z === fz0 ? z - 0.16 : z, b = z === fz0 ? z : z + 0.16; bande(fx0 - 0.2, a, g0, b); bande(g1, a, fx1 + 0.2, b); }
	for (const [x, n] of [[fx0, -1], [fx1, 1]]) { const a = Math.min(x, x + n * 0.16), b = Math.max(x, x + n * 0.16); bande(a, fz0, b, t0); bande(a, t1, b, fz1); }
	// Gatter: zwei Leuchtpfosten und ein flimmerndes Energiefeld (hält den Ball, lässt Fahrzeuge und Figuren durch)
	for (const z of [fz0, fz1]) {
		for (const x of [g0, g1]) { s.box('metall', 0x1a1b1d, x, 1.3, z, 0.3, 2.6, 0.3); s.box('leucht', L(0x7fe0ff, 2.6), x, 1.3, z + (z === fz0 ? 0.16 : -0.16), 0.08, 2.4, 0.04); }
		s.box('leucht', L(0x7fe0ff, 2.2), (g0 + g1) / 2, 2.6, z, g1 - g0, 0.1, 0.12);
		s.wandZ('netz', [0.3, 0.75, 1.0], z, g0, g1, 0, 2.5, 1, 0.8); s.wandZ('schein', [0.35, 0.8, 1.0], z + 0.02, g0, g1, 0, 2.5, 1, 4);
		s.tafel('schild2', atlas.feld('EINFAHRT', 56), L(0x7fe0ff, 2.0), [(g0 + g1) / 2, 2.95, z], ...(z === fz0 ? NACH_Z : NACH_MZ), 0.55);
		bschrift(H, 'EINFAHRT', (g0 + g1) / 2, z + (z === fz0 ? -1.6 : 1.6), 0.5, z === fz0 ? 'n' : 's');
	}
	// Startpunkte (nur Markierung): bis vier Spieler, Orange links, Blau rechts
	for (const team of [0, 1]) for (const n of [1, 2]) for (let k = 0; k < n; k++) {
		const [x, z] = A.start(team, k, n); s.ring('farbe', team ? BLAU : ORANGE, x, 0.022, z, 0.9, 1.0, 28); s.ring('leucht', L(team ? BLAU : ORANGE, 1.4), x, 0.03, z, 0.15, 0.2, 14);
	}
	// Decke: Träger und Leuchtbänder; Lichter; Schilder
	for (let x = A.x0 + 8; x < A.x1; x += 9) { s.box('matt', 0x070708, x, A.h - 0.3, mz, 0.5, 0.6, A.z1 - A.z0); s.box('leucht', L(0xfff6ea, 2.4), x + 2.2, A.h - 0.04, mz, 0.3, 0.02, 38); }
	for (const z of [fz0 + 6, mz, fz1 - 6]) s.box('metall', SCHWARZ, mx, A.h - 0.7, z, A.x1 - A.x0 - 1, 0.3, 0.3);
	s.tafel('schild2', atlas.feld('HOVERBALL', 80), L(0xffffff, 1.7), [mx, 9.4, A.z1 - 0.05], ...NACH_MZ, 1.8);
	s.tafel('schild2', atlas.feld('HOVERBALL', 80), L(0xffffff, 1.7), [mx, 9.4, A.z0 + 0.05], ...NACH_Z, 1.8);
	s.tafel('schild2', atlas.feld('BALL INS GEGNERISCHE TOR · ALLE FAHRZEUGE ERLAUBT', 48), L(0xffffff, 1.3), [mx, 7.8, A.z1 - 0.05], ...NACH_MZ, 0.5);
	pult(H, A.pult.x, A.pult.z, 0xffd23a); bschrift(H, 'ANPFIFF', A.pult.x + 1.9, A.pult.z, 0.4, 'o');
	pult(H, A.reset.x, A.reset.z, 0xff6a4a); bschrift(H, 'PUNKTE NULL', A.reset.x + 2.0, A.reset.z, 0.4, 'o');
	for (const x of [mx - 30, mx - 10, mx + 10, mx + 30]) H.lichter.push([x, 10, mz, 0xfff4e6, 340, 46]);
	H.lichter.push([A.x0 + 3, 6, mz, 0xfff0dc, 200, 24], [A.x1 - 3, 6, mz, 0xfff0dc, 200, 24]);
	// Spielstandtafeln über den Toren (Bild wird in spiele_neu.js laufend gemalt): hier nur die Rahmen
	for (const [x, n] of [[fx0 + 0.5, 1], [fx1 - 0.5, -1]]) s.box('metall', SCHWARZ, x, 7.6, mz, 0.3, 2.9, 7.2);
}
