// Brockenbahn: unbewegter Körper der Neubaulok (Baureihe 99.23–24) – Maße aus der Schnittzeichnung (12 610 mm, Höhe 3650, Wasserkasten-Oberkante 2500, Pufferhöhe 750),
// Aussehen nach Fotos (99 7236 Wernigerode, 99 7237 von vorn oben): schwarzer Kessel mit drei Aufbauten, kurzer breiter Schlot, lange schwarze Wasserkästen bis auf Kesselmitte,
// rote Rahmen, Räder und Pufferbohlen, roter Bahnräumer, Führerhaus mit Dachaufbau, Kohlekasten, runde Rauchkammertür mit Lampe darüber. Keine Logos, keine echte Betriebsnummer.
// Alles in Eckfarben auf dem Stoff `farbe2`; Messing, Glas, Lampen eigene Stoffe. Lokal: +x vorn, y ab Schienenoberkante, z rechts.
const SCHW = 0x1b1c1e, SCHW2 = 0x26282b, ROT = 0xb4201b, STAHL = 0x8d9195, DUNKEL = 0x3a3c3f, KOHLE = 0x2a2724, WEISS = 0xe8e6de;

// Stahl-, Messing- und Schwarzteile gehen in dasselbe Gitter wie der Körper (Eckfarbe statt eigener Stoff): weniger Zeichenaufrufe
const FARB = { bbStahl: 0xc4c8c8, messing: 0xb28a3a, schwarz: 0x1d1d1f }, POS = { rohr: 9, box: 8, kiste: 8, kugel: 6, cyl: 8 };
function sammler(sam) { return new Proxy(sam, { get(t, k) { const f = t[k]; if (typeof f !== 'function') return f; if (!(k in POS)) return f.bind(t); return (...a) => { if (FARB[a[0]]) { const c = FARB[a[0]]; a[0] = 'bbLok'; if (a[POS[k]] === undefined) a[POS[k]] = c; } return f.apply(t, a); }; } }); }
export function lokKoerper(sam0, L, opt = {}) {
	const sam = sammler(sam0);
	const M = 'bbLok', A = L.achsen, ZB = 1.2;                         // halbe Breite 1,2 m (Wasserkästen außen)
	// ---- Rahmen, Pufferbohlen, Bahnräumer ----
	sam.kiste(M, 0, 0.62, 0, 11.4, 0.36, 0.86, 0, ROT);                  // Rahmenbleche (zwischen den Rädern)
	sam.kiste(M, 0, 0.30, 0, 11.0, 0.32, 0.7, 0, SCHW2);                 // Aschkasten/Unterbau (damit man nicht durchsieht)
	for (const e of [1, -1]) {
		const x = e * 6.06;
		sam.kiste(M, x, 0.42, 0, 0.26, 0.72, 2.44, 0, ROT);              // Pufferbohle
		for (const z of [-0.8, 0.8]) { sam.rohr('bbStahl', e * 6.22, 0.75, z, 0.1, 0.1, 0.32, 'x', 12); sam.box('bbStahl', e * 6.37, 0.75, z, 0.04, 0.36, 0.36); }
		sam.kiste('schwarz', e * 6.2, 0.55, 0, 0.18, 0.12, 0.3);        // Kupplungshaken
	}
	// Bahnräumer vorn (roter Keil unter der Pufferbohle), zwei Schrägplatten
	for (const s of [-1, 1]) sam.box(M, 6.12, 0.2, s * 0.55, 0.07, 0.62, 0.9, s * 0.22, ROT, 0, -0.32);
	// ---- Kessel und Rauchkammer ----
	const KY = 2.55, KR = 0.74;
	sam.rohr(M, 1.55, KY, 0, KR, KR, 4.6, 'x', 28, SCHW);                // Kessel x −0,75 … 3,85
	sam.rohr(M, 4.55, KY, 0, KR + 0.05, KR + 0.05, 1.4, 'x', 28, SCHW);  // Rauchkammer x 3,85 … 5,25
	sam.rohr(M, 5.27, KY, 0, KR + 0.05, KR + 0.05, 0.05, 'x', 28, SCHW2); // Tür
	sam.rohr(M, 5.3, KY, 0, 0.62, 0.62, 0.03, 'x', 24, DUNKEL); sam.rohr(M, 5.33, KY, 0, 0.11, 0.11, 0.05, 'x', 12, STAHL);   // Türring, Griff
	for (const x of [0.3, 1.6, 2.9, 4.0]) sam.rohr(M, x, KY, 0, KR + 0.012, KR + 0.012, 0.06, 'x', 28, DUNKEL);                    // Kesselbänder
	sam.box(M, 5.33, KY + 0.28, 0, 0.02, 0.2, 0.52, 0, 0x2a2b2e);       // Platte statt Betriebsnummer (leer)
	// ---- Wasserkästen links/rechts: x −1,65 … 3,9, y 1,28 … 2,5 ----
	for (const s of [-1, 1]) {
		sam.kiste(M, 1.125, 1.28, s * 0.9, 5.55, 1.22, 0.6, 0, SCHW);
		sam.kiste(M, 1.125, 2.5, s * 0.9, 5.55, 0.04, 0.62, 0, SCHW2);   // Deckkante
		sam.box(M, 3.93, 1.9, s * 0.9, 0.06, 1.2, 0.6, 0, SCHW2);        // Stirnseite etwas abgesetzt
		for (const x of [-0.8, 0.8, 2.4]) sam.box(M, x, 2.52, s * 0.9, 0.5, 0.06, 0.4, 0, DUNKEL);   // Einfülldeckel
		sam.box(M, 1.0, 1.9, s * 1.205, 0.28, 0.1, 0.01, 0, WEISS);       // Feld/Schild (leer)
		sam.rohr(M, 1.125, 2.0, s * 1.215, 0.015, 0.015, 5.3, 'x', 6, STAHL);                                 // Griffstange
	}
	// ---- Aufbauten auf dem Kessel: drei Dome (Sand, Dampf, Speise) mit Deckeln, Rohrleitungen, Pfeife ----
	for (const [x, h] of [[0.45, 0.32], [1.45, 0.38], [2.3, 0.34]]) {
		sam.cyl(M, x, KY + KR - 0.08, 0, 0.38, 0.36, h + 0.1, 20, SCHW); sam.kugel(M, x, KY + KR + h, 0, 0.36, 18, SCHW, 0.42);
	}
	sam.rohr('messing', 1.45, KY + KR + 0.58, 0, 0.035, 0.035, 0.34, 'y', 8); sam.kugel('messing', 1.45, KY + KR + 0.78, 0, 0.07, 10);     // Pfeife auf dem Dampfdom
	sam.rohr(M, 3.0, KY + KR + 0.05, 0.0, 0.06, 0.06, 1.6, 'x', 8, STAHL); sam.rohr(M, 1.0, KY + KR - 0.02, 0.0, 0.05, 0.05, 1.5, 'x', 8, STAHL);
	for (const s of [-1, 1]) { sam.rohr(M, 1.7, KY + 0.52, s * 0.58, 0.02, 0.02, 4.8, 'x', 6, STAHL); }  // Handlauf Kessel
	sam.kiste(M, 4.32, KY + KR - 0.06, 0, 0.9, 0.5, 0.95, 0, SCHW); sam.kiste(M, 4.32, KY + KR + 0.44, 0, 0.74, 0.06, 0.8, 0, SCHW2);            // Mischvorwärmer (Kasten)
	// Schlot: kurz, breit, Kopf geweitet
	sam.cyl(M, 5.0, KY + KR - 0.04, 0, 0.27, 0.23, 0.5, 20, SCHW); sam.cyl(M, 5.0, KY + KR + 0.44, 0, 0.23, 0.35, 0.2, 20, SCHW);
	// ---- Zylinder (außen, vor dem Rahmen) ----
	for (const s of [-1, 1]) {
		const z = s * 0.86;
		sam.rohr(M, 3.45, 0.62, z, 0.27, 0.27, 0.95, 'x', 18, SCHW); sam.rohr(M, 3.93, 0.62, z, 0.29, 0.29, 0.05, 'x', 18, STAHL); sam.rohr(M, 2.97, 0.62, z, 0.29, 0.29, 0.05, 'x', 18, STAHL);
		sam.rohr(M, 3.45, 1.05, z, 0.14, 0.14, 0.95, 'x', 14, SCHW); sam.rohr(M, 3.97, 1.05, z, 0.15, 0.15, 0.05, 'x', 14, STAHL);                // Schieberkasten
		sam.kiste(M, 3.4, 0.35, z, 1.0, 0.2, 0.3, 0, ROT);                                                                                        // Konsole
		for (const dy of [-0.09, 0.09]) sam.box(M, 2.4, 0.62 + dy * 1.3, z + s * 0.05, 1.1, 0.025, 0.07, 0, STAHL);                                // Gleitbahn
		sam.rohr(M, 3.7, 1.55, s * 0.55, 0.05, 0.05, 1.45, 'y', 6, STAHL);                                                                         // Dampfeinströmrohr
	}
	// ---- Achsen, Federn ----
	for (const x of A) sam.rohr(M, x, L.R, 0, 0.07, 0.07, 1.25, 'z', 8, SCHW2);
	for (const x of L.pony) sam.rohr(M, x, L.Rp, 0, 0.05, 0.05, 1.25, 'z', 8, SCHW2);
	for (const s of [-1, 1]) for (const x of [-1.8, -0.6, 0.6, 1.8]) sam.box(M, x, 0.93, s * 0.64, 0.9, 0.05, 0.05, 0, STAHL);                       // Tragfedern
	// ---- Führerhaus ----
	const CX = -2.65;
	sam.kiste(M, CX, 1.28, 0, 2.0, 2.12, 2.4, 0, SCHW);                                                       // Kasten x −3,65 … −1,65, y 1,28 … 3,4
	sam.box(M, CX, 3.46, 0, 2.5, 0.12, 2.58, 0, SCHW2); sam.box(M, CX, 3.58, 0, 1.7, 0.11, 1.5, 0, SCHW2);   // Dach mit Aufbau
	sam.box(M, CX, 3.66, 0, 1.2, 0.06, 0.4, 0, DUNKEL);                                                        // Lüfter
	for (const s of [-1, 1]) {
		sam.box('glas', CX + 0.1, 2.55, s * 1.205, 0.78, 0.62, 0.02); sam.box('glas', CX - 0.7, 2.6, s * 1.205, 0.46, 0.5, 0.02);                        // Seitenfenster
		sam.box(M, CX + 0.1, 2.55, s * 1.2, 0.86, 0.7, 0.012, 0, DUNKEL); sam.box(M, CX - 0.7, 2.6, s * 1.2, 0.54, 0.58, 0.012, 0, DUNKEL);
		sam.box('glas', -1.655, 2.7, s * 0.98, 0.02, 0.55, 0.36);                                              // Stirnfenster
		sam.box(M, -2.55, 1.85, s * 1.205, 0.9, 0.04, 0.01, 0, STAHL);                                       // Trittleiste
	}
	// Tritte und Handläufe am Einstieg
	for (const s of [-1, 1]) { sam.kiste(M, -2.65, 0.55, s * 1.12, 1.2, 0.05, 0.3, 0, STAHL); sam.kiste(M, -2.65, 0.95, s * 1.14, 0.8, 0.05, 0.22, 0, STAHL); sam.kiste(M, -1.8, 1.0, s * 1.2, 0.03, 1.4, 0.03, 0, STAHL); }
	// ---- Kohlekasten hinten: x −5,65 … −3,65 ----
	sam.kiste(M, -4.65, 1.3, 0, 2.0, 1.3, 2.4, 0, SCHW); sam.box(M, -5.0, 2.7, 0, 1.4, 0.08, 2.3, 0, SCHW2, 0, 0.16);
	sam.kiste(M, -4.5, 2.58, 0, 1.7, 0.06, 2.3, 0, KOHLE);                                                    // Kohlehaufen
	sam.kiste(M, -5.66, 0.9, 0, 0.05, 1.6, 2.2, 0, SCHW2);                                                    // Rückwand
	// ---- Laternen: zwei an der Pufferbohle, eine oben über der Rauchkammertür; hinten zwei am Kohlekasten ----
	for (const s of [-1, 1]) {
		sam.rohr('bbStahl', 6.0, 1.15, s * 0.8, 0.15, 0.15, 0.24, 'x', 14); sam.rohr('lampe', 6.14, 1.15, s * 0.8, 0.115, 0.115, 0.05, 'x', 14);
		sam.rohr('bbStahl', -5.69, 2.2, s * 0.8, 0.12, 0.12, 0.16, 'x', 12); sam.rohr('lampe', -5.78, 2.2, s * 0.8, 0.09, 0.09, 0.04, 'x', 12);
	}
	sam.rohr('bbStahl', 5.25, KY + KR + 0.12, 0, 0.17, 0.17, 0.2, 'x', 14); sam.rohr('lampe', 5.36, KY + KR + 0.12, 0, 0.125, 0.125, 0.05, 'x', 14);
	// Handlauf an der Rauchkammer, Griffe an der Tür
	for (const s of [-1, 1]) sam.rohr(M, 5.28, KY - 0.4, s * 0.8, 0.012, 0.012, 0.9, 'y', 6, STAHL);
	// Bremsleitung/Schläuche vorn (zwei Schläuche an der Pufferbohle)
	for (const s of [-1, 1]) sam.rohr(M, 6.17, 0.4, s * 0.35, 0.03, 0.03, 0.2, 'y', 6, SCHW2);
	// Luftbehälter und Pumpe seitlich am Rahmen
	sam.rohr(M, -1.2, 1.0, 0.0, 0.22, 0.22, 1.6, 'z', 14, SCHW); sam.kiste(M, 1.8, 0.95, 0.5, 0.5, 0.32, 0.3, 0, SCHW2);
}
