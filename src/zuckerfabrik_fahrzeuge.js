// Zuckerfabrik Schladen: Fahrzeuge (Runde 3, 30.12.2026): Rübenzug (Zugmaschine + Kippauflieger), Radlader, Kehrmaschine.
// Form nach dem allgemeinen Aussehen schwerer Rübenzüge (Fahrerhaus mit Windschutzscheibe und Säulen, Türen, Spiegel, Scheinwerfer, Kühlergrill, Stoßfänger, Radkästen,
// Auflieger mit Bordwänden und Rippen); keine Markennamen, keine Logos, Kennzeichenfläche leer. Reifen/Felgen sind eigene Rundkörper (die Räder der Autos in src/fahrzeuge/
// sind Auto-Räder mit Radlager und fürs Schwerlastfahren nicht geeignet; ein Traktor-Baustein existiert im Projekt nicht).
// Alle Teile gehen in Sam-Sammler (ein Gitter je Stoff); der Rübenzug wird als InstancedMesh gezeichnet (6 Züge = wenige Zeichenaufrufe).
import * as THREE from 'three';
import { Sam } from './brocken_geo.js';
import { zufall } from './hoefe/bau.js';
import { strebe } from './zuckerfabrik_teile.js';
import { vereinfache } from './zuckerfabrik_stoffe.js';

const PI = Math.PI;
// Rad: Reifen (Lauffläche mit Profilringen, Schulter), Felge mit Bett, Nabe, Radmuttern; Achse = z, Mitte (cx, cy, cz)
export function rad(sam, cx, cy, cz, R, B, seg = 24, o = {}) {
	const felge = o.felge || 'stahlHell', rf = R * (o.felgeAnteil ?? 0.62), ss = cz >= 0 ? 1 : -1, zf = cz + ss * (B / 2);
	sam.cyl('gummi', cx, cy - B / 2, cz, R, R, B, seg, 0xffffff, false, 0, PI / 2, 0);                                   // Reifen
	if (!o.nurReifen) sam.cyl('stahlDunkel', cx, cy - B * 0.06, cz, R * 1.003, R * 1.003, B * 0.12, seg, 0xffffff, false, 0, PI / 2, 0);        // Profilring Mitte (dunkler)
	if (o.nurReifen) return;
	sam.cyl(felge, cx, cy - 0.03, zf + ss * 0.015, rf, rf, 0.06, seg, 0xffffff, false, 0, PI / 2, 0);                      // Felgenscheibe
	sam.cyl('stahlDunkel', cx, cy - 0.03, zf + ss * 0.04, rf * 0.36, rf * 0.36, 0.1, 12, 0xffffff, false, 0, PI / 2, 0);   // Nabenkappe
	const n = o.muttern ?? (cx < 0 && seg < 10 ? 0 : 6); for (let i = 0; i < n; i++) { const a = i / n * PI * 2; sam.cyl('stahlDunkel', cx + Math.cos(a) * rf * 0.6, cy + Math.sin(a) * rf * 0.6 - 0.025, zf + ss * 0.06, 0.022, 0.022, 0.05, 5, 0xffffff, false, 0, PI / 2, 0); }
}
// halber Zylinder (Kotflügel): Achse z, Bogen oben, Radius R, Breite b
function kotfluegel(sam, mat, cx, cy, cz, R, b, farbe = 0xffffff, seg = 14) {
	const g = new THREE.CylinderGeometry(R, R, b, seg, 1, true, PI * 0.4, PI * 1.2);   // Bogen oben (nach rotateX liegt θ = π oben)
	sam.geo(mat, g, new THREE.Matrix4().makeTranslation(cx, cy, cz).multiply(new THREE.Matrix4().makeRotationX(PI / 2)), farbe);
}
// ---------- eine Rübe (Körper für Ladung und Mieten): Kegel mit Schulter und Spitze, Achse y, Länge 1 ----------
export function ruebeGeometrie(seg = 5) {
	const P = [[0.0, 0.5], [0.2, 0.4], [0.2, 0.0], [0.08, -0.36], [0.0, -0.5]].map(([r, y]) => new THREE.Vector2(r, y));
	const g = new THREE.LatheGeometry(P, seg); g.computeVertexNormals(); return g;
}

// ============================================================ Rübenzug ============================================================
const HALT = 0xffffff;
// Zugmaschine (Ursprung zwischen den Achsen, +x = vorn) und Auflieger-Fahrgestell (hinter dem Sattel) → Sam „zug“; Kippmulde mit Ladung (Drehpunkt hinten) → Sam „kipp“
export function lkwBauen(S, klein, ladungSeed = 1) {
	const z = new Sam(S), k = new Sam(S), la = new Sam(S), rnd = zufall(ladungSeed), seg = klein ? 8 : 18, W = HALT;
	// --- Fahrgestell Zugmaschine ---
	for (const sd of [-0.46, 0.46]) z.kiste('stahlDunkel', -0.4, 0.78, sd * 1.0 * 1.0, 7.2, 0.3, 0.14);            // Längsträger
	for (const x of [-2.6, -1.4, 0.2, 1.8, 3.4]) z.kiste('stahlDunkel', x, 0.8, 0, 0.14, 0.24, 1.15);                      // Quertraversen
	z.kiste('farbe', 1.9, 0.62, 0, 1.0, 0.2, 1.6, 0, 0x2b2d2f);                                                             // Motorölwanne / Getriebe
	// Räder: Vorderachse (3.3), Tandem-Hinterachse (-0.2, -1.5), Felgen silbern, Radkästen mit Kotflügeln
	const RR = 0.52, BR = 0.31;
	for (const sd of [-1, 1]) {
		rad(z, 3.3, RR, sd * 1.05, RR, BR, seg, { felge: 'stahlHell' });
		for (const x of [-0.2, -1.5]) { rad(z, x, RR, sd * 1.12, RR, BR + 0.03, seg, { felge: 'stahlHell' }); rad(z, x, RR, sd * 0.74, RR, BR, seg, { nurReifen: true }); }
		kotfluegel(z, 'farbe2', 3.3, RR + 0.03, sd * 1.05, RR + 0.12, 0.45, 0x2b2d2f, 16); kotfluegel(z, 'farbe2', -0.85, RR + 0.03, sd * 1.05, RR + 0.78, 0.52, 0x2b2d2f, 16);
		z.kiste('farbe', -2.35, 0.2, sd * 1.05, 0.04, 0.5, 0.45, 0, 0x151617);                                                // Schmutzfänger
		z.kiste('stahlHell', 1.0, 0.86, sd * 1.1, 1.15, 0.7, 0.35, 0, 0xffffff); z.kiste('stahlDunkel', 1.0, 0.86, sd * 1.1 + sd * 0.18, 1.15, 0.05, 0.04);   // Kraftstofftank
		z.box('stahlHell', 3.52, 0.28, sd * 1.5, 0.45, 0.04, 0.3); z.box('stahlHell', 3.52, 0.62, sd * 1.5, 0.45, 0.04, 0.3);      // Trittstufen
	}
	// --- Fahrerhaus (vorn x 2.0 … 4.35, Breite 2.5, Dachhöhe 3.5) ---
	const cab = 0xffffff;
	z.kiste('farbe', 3.2, 1.02, 0, 2.3, 0.95, 2.5, 0, cab);                                                                // Unterbau (Front/Seiten unter der Scheibe)
	z.kiste('farbe', 2.95, 1.9, 0, 1.8, 1.55, 2.5, 0, cab);                                                                // Oberkabine (Seiten, Dach)
	z.box('farbe', 3.84, 2.12, 0, 0.5, 1.12, 2.5, 0, cab, 0, 0.0);                                                         // Front oberhalb des Unterbaus (Vorbau der Scheibe)
	z.kiste('farbe', 2.35, 2.95, 0, 0.9, 0.6, 2.4, 0, cab);                                                                // Schlafkabinen-Aufwölbung hinten
	z.box('glasHell', 4.09, 2.82, 0, 0.05, 1.12, 2.28, 0, 0xffffff, 0, 0.16);                                             // Windschutzscheibe (nach hinten geneigt)
	for (const sd of [-1, 1]) {
		z.box('farbe', 4.07, 2.82, sd * 1.19, 0.12, 1.2, 0.1, 0, 0x1a1b1c, 0, 0.16);                                          // A-Säule
		z.box('glasHell', 3.1, 2.78, sd * 1.26, 1.3, 0.95, 0.04);                                                              // Seitenscheibe
		z.box('farbe', 3.1, 2.78, sd * 1.265, 0.06, 0.95, 0.045, 0, 0x1a1b1c);                                                  // B-Säule
		z.box('farbe', 2.45, 2.78, sd * 1.265, 0.1, 0.95, 0.045, 0, 0x1a1b1c);                                                  // C-Säule
		z.box('farbe', 3.1, 2.28, sd * 1.265, 1.3, 0.04, 0.045, 0, 0x1a1b1c);                                                   // Fensterbrüstung
		z.box('schwarz', 3.4, 1.7, sd * 1.255, 0.025, 1.45, 0.02);                                                              // Türspalt vorn
		z.box('schwarz', 2.38, 1.7, sd * 1.255, 0.025, 1.45, 0.02);                                                             // Türspalt hinten
		z.box('schwarz', 2.9, 0.98, sd * 1.255, 1.1, 0.025, 0.02);                                                              // Türspalt unten
		z.box('stahlHell', 2.65, 1.75, sd * 1.275, 0.18, 0.04, 0.04);                                                           // Türgriff
		z.box('stahlHell', 3.52, 0.5, sd * 1.26, 0.5, 0.04, 0.12);                                                              // Einstiegsstufe
		// Außenspiegel (Arm, Gehäuse, Spiegelglas) und Weitwinkelspiegel
		z.box('schwarz', 3.95, 2.65, sd * 1.4, 0.04, 0.04, 0.35); z.kiste('schwarz', 3.9, 2.2, sd * 1.7, 0.1, 0.65, 0.22); z.box('stahlHell', 3.97, 2.52, sd * 1.7, 0.01, 0.55, 0.19, 0, 0x9aa6ae);
		z.kiste('schwarz', 3.95, 2.0, sd * 1.55, 0.18, 0.22, 0.12);
		// Scheinwerfer: dunkle Fassung + Leuchtkörper + Blinker, Nebelscheinwerfer im Stoßfänger
		z.box('schwarz', 4.37, 1.42, sd * 0.88, 0.05, 0.3, 0.62); z.box('lampe', 4.4, 1.45, sd * 0.88, 0.03, 0.14, 0.4); z.box('gelb', 4.4, 1.34, sd * 0.88, 0.03, 0.06, 0.5);
		z.box('lampe', 4.4, 0.78, sd * 0.95, 0.03, 0.12, 0.16);
		z.kiste('farbe', 4.0, 0.6, sd * 0.35 * 2.6, 0.5, 0.16, 0.3, 0, 0x2b2d2f);                                                // Aufstiegsmulde
	}
	// Kühlergrill (schwarz mit senkrechten/waagerechten Lamellen), Frontklappe, Stoßfänger, Zusatzscheinwerfer auf dem Dach
	z.box('schwarz', 4.37, 1.3, 0, 0.05, 0.62, 1.1); for (let i = 0; i < 6; i++) z.box('stahlHell', 4.4, 1.05 + i * 0.1, 0, 0.02, 0.025, 1.0); z.box('stahlHell', 4.4, 1.3, 0, 0.022, 0.6, 0.04);
	z.box('farbe', 4.36, 1.86, 0, 0.04, 0.3, 1.7, 0, cab);
	z.kiste('farbe', 4.35, 0.5, 0, 0.35, 0.34, 2.45, 0, 0x4a4e52); z.kiste('farbe', 4.42, 0.55, 0, 0.12, 0.2, 1.5, 0, 0x2b2d2f);   // Stoßfänger
	z.box('farbe', 4.37, 0.98, 0, 0.02, 0.04, 2.45, 0, 0x2b2d2f);                                                             // Fuge Unterbau/Front
	for (let i = -2; i <= 2; i++) z.box('lampe', 3.75, 3.58, i * 0.32, 0.12, 0.1, 0.16);                                      // Dachlampen
	z.kiste('farbe', 3.82, 3.45, 0, 0.5, 0.06, 2.1, 0, 0x2b2d2f);                                                             // Sonnenblende
	z.kiste('farbe', 2.1, 3.5, 0, 1.4, 0.55, 2.3, 0, cab); z.box('farbe', 1.75, 4.0, 0, 0.12, 0.5, 2.2, 0, cab, 0, 0.4);         // Dachspoiler
	// Auspuff, Luftfilter, Antennen
	z.cyl('stahlHell', 1.85, 1.1, 1.06, 0.1, 0.1, 2.7, 10); z.cyl('stahlDunkel', 1.85, 3.78, 1.06, 0.12, 0.12, 0.09, 10); z.cyl('stahlDunkel', 1.88, 1.3, -1.06, 0.12, 0.12, 2.0, 10); z.cyl('stahlDunkel', 1.88, 3.3, -1.06, 0.14, 0.12, 0.12, 10);
	z.cyl('stahlDunkel', 1.4, 1.1, 1.18, 0.2, 0.2, 0.9, 10);                                                                // Hilfsbehälter
	z.cyl('stahlDunkel', 2.1, 3.9, 0.0, 0.03, 0.02, 0.9, 5);
	// Sattelplatte, Druckluftleitungen, Rücklicht der Zugmaschine
	z.kiste('stahlDunkel', -0.7, 1.0, 0, 1.0, 0.16, 1.5); z.cyl('stahl', -0.4, 1.16, 0, 0.55, 0.55, 0.04, 18); z.kiste('stahlDunkel', -1.9, 1.0, 0, 0.5, 0.5, 1.7, 0, 0x2b2d2f);
	strebe(z, 'schwarz', [-1.0, 1.4, -0.4], [-2.5, 1.2, -0.8], 0.04, 5); strebe(z, 'rot', [-1.0, 1.4, 0.4], [-2.5, 1.2, 0.8], 0.04, 5);
	// --- Auflieger-Fahrgestell (kingpin bei x = -0.4, Drehpunkt hinten bei x = -10.4, Rahmenoberkante y = 1.25) ---
	for (const sd of [-0.5, 0.5]) { z.kiste('stahlDunkel', -5.4, 0.95, sd, 10.0, 0.36, 0.16); z.kiste('stahlDunkel', -5.4, 0.9, sd * 1.9, 10.0, 0.1, 0.1, 0, 0x2b2d2f); }
	for (const x of [-0.8, -2.4, -4.0, -5.6, -7.2, -8.8, -10.2]) z.kiste('stahlDunkel', x, 0.92, 0, 0.14, 0.3, 2.1);
	z.kiste('stahlHell', -0.9, 0.8, 0, 0.7, 0.28, 0.7); z.kiste('stahlDunkel', -1.15, 0.2, 0.55, 0.1, 0.7, 0.1); z.kiste('stahlDunkel', -1.15, 0.2, -0.55, 0.1, 0.7, 0.1);   // Stützwinde (hochgekurbelt)
	for (const sd of [-1, 1]) for (const x of [-7.2, -8.5, -9.8]) { rad(z, x, RR, sd * 1.1, RR, BR, seg, { felge: 'stahlHell' }); rad(z, x, RR, sd * 0.74, RR, BR, seg, { nurReifen: true }); }
	for (const x of [-7.2, -8.5, -9.8]) z.kiste('stahlDunkel', x, 0.44, 0, 0.1, 0.1, 2.2);                                    // Achsen
	for (const sd of [-1, 1]) { kotfluegel(z, 'farbe2', -8.5, RR + 0.02, sd * 1.06, RR + 0.78 + 0.5, 0.5, 0x2b2d2f, 14); z.kiste('farbe', -10.9, 0.25, sd * 1.06, 0.04, 0.55, 0.45, 0, 0x151617); z.kiste('stahlDunkel', -10.5, 0.55, sd * 1.1, 0.5, 0.18, 0.3); }
	// Heck: Unterfahrschutz, Rücklichter, Kennzeichenfläche (leer, hell), Reflexstreifen
	z.kiste('rot', -10.85, 0.62, 0, 0.12, 0.16, 2.5); z.kiste('weiss', -10.85, 0.78, 0, 0.12, 0.08, 2.5);
	for (let i = 0; i < 6; i++) z.box(i % 2 ? 'weiss' : 'rot', -10.82, 0.7, -1.05 + i * 0.42, 0.04, 0.12, 0.42);
	for (const sd of [-1, 1]) { z.box('rot', -10.78, 1.25, sd * 1.12, 0.06, 0.34, 0.2); z.box('gelb', -10.78, 1.5, sd * 1.12, 0.06, 0.12, 0.2); z.box('weiss', -10.78, 1.02, sd * 1.12, 0.06, 0.12, 0.2); z.box('lampe', -10.8, 1.25, sd * 1.12, 0.02, 0.08, 0.12); }
	z.box('weiss', -10.8, 0.96, 0, 0.03, 0.2, 0.52); z.box('schwarz', -10.79, 0.96, 0, 0.012, 0.22, 0.54);   // Kennzeichenschild (leer)
	// --- Kippmulde (Ursprung = hinterer Drehpunkt, +x nach vorn, y = Rahmenoberkante) ---
	const Lg = 10.0, bw = 2.5, wh = 1.55, mulde = 0xffffff, rand = 0x6e7479;
	k.kiste('farbe', Lg / 2, 0.0, 0, Lg, 0.2, bw, 0, 0x4f5459);                                                             // Boden
	k.kiste('farbe', Lg / 2, 0.2, 0, Lg - 0.1, 0.12, bw - 0.2, 0, 0x2b2d2f);
	for (const sd of [-1, 1]) {
		k.box('farbe', Lg / 2, 0.2 + wh / 2, sd * (bw / 2 - 0.02), Lg, wh, 0.06, 0, 0x90979c);                                  // Seitenbordwand (Aluminium)
		for (let i = 0; i <= 12; i++) k.box('farbe', 0.1 + i * (Lg - 0.2) / 12, 0.2 + wh / 2, sd * (bw / 2 + 0.03), 0.07, wh, 0.05, 0, 0x6a7176);   // senkrechte Rippen
		k.box('farbe', Lg / 2, 0.2 + wh * 0.5, sd * (bw / 2 + 0.03), Lg, 0.07, 0.05, 0, 0x6a7176);                              // Querrippe Mitte
		k.box('farbe', Lg / 2, 0.2 + wh + 0.03, sd * (bw / 2 - 0.02), Lg, 0.08, 0.14, 0, 0x565c60);                              // Oberkante
		k.box('stahlHell', Lg / 2, 0.2 + wh * 0.92, sd * (bw / 2 + 0.06), Lg * 0.8, 0.05, 0.04);                                // Seitenschutz-Stange
	}
	k.box('farbe', Lg - 0.03, 0.2 + 1.2, 0, 0.06, 2.4, bw, 0, 0x90979c); for (let i = 0; i < 5; i++) k.box('farbe', Lg + 0.04, 1.0 + 0.0, -1.0 + i * 0.5, 0.05, 2.1, 0.06, 0, 0x6a7176);   // Stirnwand (hoch) mit Rippen
	k.kiste('stahlDunkel', Lg - 0.1, 2.5, 0, 0.1, 0.12, bw);                                                                // Kopfstück
	k.box('farbe', 0.02, 0.2 + wh / 2, 0, 0.07, wh, bw - 0.05, 0, 0x7d848a);                                                  // Heckklappe
	for (const sd of [-0.8, 0, 0.8]) k.box('stahlDunkel', -0.04, 0.2 + wh * 0.55, sd, 0.05, wh * 0.9, 0.08);                  // Klappenrippen
	for (const sd of [-1, 1]) { k.cyl('stahlHell', 0.0, 0.1, sd * (bw / 2 + 0.05), 0.07, 0.07, 0.35, 8); k.kiste('stahlDunkel', 0.0, 0.2 + wh * 0.75, sd * (bw / 2 + 0.07), 0.12, 0.2, 0.1); }   // Scharniere / Verschluss
	// Kipphydraulik (Teleskopzylinder vorn unter der Mulde)
	k.cyl('stahlHell', Lg - 2.4, -0.55, 0, 0.17, 0.17, 0.9, 10); k.cyl('silber', Lg - 2.4, 0.3, 0, 0.12, 0.12, 0.8, 10);
	// Ladung: Rübenhaufen (Höhe über der Oberkante, gewölbt) + einzelne Rüben auf der Oberfläche
	const Lh = Lg - 0.3, Bh = bw - 0.2, nu = 14, nv = 5, gp = [];
	for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, hh = 0.2 + wh + 0.05 + 0.55 * Math.sin(Math.min(1, u * 1.25) * PI * 0.95) * (1 - Math.pow(Math.abs(v - 0.5) * 2, 2.4)) * (0.8 + rnd() * 0.35); gp.push([0.15 + u * Lh, hh, -Bh / 2 + v * Bh]); }
	for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = gp[i * (nv + 1) + j], b = gp[(i + 1) * (nv + 1) + j], c = gp[(i + 1) * (nv + 1) + j + 1], d = gp[i * (nv + 1) + j + 1]; la.vier('rueben', a, d, c, b, [a[0], a[2]], [d[0], d[2]], [c[0], c[2]], [b[0], b[2]], 0xb8aa90); }
	const rg = ruebeGeometrie(5), bn = klein ? 16 : 60;
	for (let i = 0; i < bn; i++) {
		const u = rnd(), v = rnd(), hh = 0.2 + wh + 0.05 + 0.55 * Math.sin(Math.min(1, u * 1.25) * PI * 0.95) * (1 - Math.pow(Math.abs(v - 0.5) * 2, 2.4)), L = 0.28 + rnd() * 0.12, c = 0.52 + rnd() * 0.22;
		la.geo('farbe', rg, la.mx(0.15 + u * Lh, hh + 0.04, -Bh / 2 + v * Bh, rnd() * PI * 2, PI / 2 + (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.8, L * 0.72, L, L * 0.72), ((c * 255 | 0) << 16) | ((c * 0.86 * 255 | 0) << 8) | (c * 0.66 * 255 | 0));
	}
	vereinfache(z, S); vereinfache(k, S);
	return { zug: z, kipp: k, last: la, dreh: [-10.4, 1.25, 0] };
}

// Sam → Liste von (Geometrie, Stoff) für InstancedMesh
export function samTeile(sam, name) {
	const g = sam.gruppe(name, false, true), teile = []; for (const m of g.children) teile.push({ geo: m.geometry, mat: m.material, name: m.name }); return teile;
}

// ============================================================ Radlader ============================================================
// Knicklenker (gelb), Kabine mit Scheibe rundum + Wischer + Rundumleuchte, Hubarme mit Hydraulikzylindern, Schaufel mit Zähnen, Stollenreifen, Gegengewicht, Auspuff
export function radladerBauen(sam, x, z, y, ang, schaufel = 0.2, klein = false) {
	const c = Math.cos(ang), s = Math.sin(ang), seg = klein ? 14 : 26, GELB = 0xe0b01c;
	const P = (u, v, h) => [x + c * u - s * v, y + h, z + s * u + c * v], K = (mat, u, v, h, w, hh, d, farbe = 0xffffff) => { const p = P(u, v, h); sam.box(mat, p[0], p[1], p[2], w, hh, d, -ang + PI / 2 * 0, farbe); };
	const B = (mat, u, v, h, w, hh, d, farbe = 0xffffff) => { const p = P(u, v, h); sam.box(mat, p[0], p[1], p[2], w, hh, d, -ang, farbe); };
	// (Sam.box dreht um y mit ry; unsere u-Achse zeigt nach (c, s) in (x, z) → ry = -ang)
	B('farbe', -2.0, 0, 1.55, 3.0, 1.1, 2.7, GELB); B('farbe', -2.9, 0, 1.9, 1.3, 1.7, 2.5, 0x2b2d2f);                          // Hinterwagen, Gegengewicht (dunkel) – ragt hinten
	B('farbe', -3.55, 0, 1.55, 0.2, 0.7, 2.2, 0x1a1b1c);
	B('farbe', 1.0, 0, 1.35, 2.5, 0.9, 2.4, GELB);                                                                         // Vorderwagen
	B('stahlDunkel', -0.1, 0, 1.2, 0.5, 0.7, 1.0);                                                                          // Knickgelenk
	B('farbe', -1.4, 0, 2.5, 1.9, 1.7, 2.3, GELB);                                                                          // Kabine Unterteil
	B('glasHell', -1.4, 0, 3.05, 1.95, 1.5, 2.2);                                                                           // Scheibenrundum
	for (const [u, v] of [[-0.45, -1.1], [-0.45, 1.1], [-2.35, -1.1], [-2.35, 1.1]]) B('farbe', u, v, 3.05, 0.1, 1.6, 0.1, 0x2b2d2f);   // Kabinensäulen
	B('farbe', -1.4, 0, 3.9, 2.3, 0.14, 2.6, 0x2b2d2f); B('farbe', -1.4, 0, 3.78, 2.0, 0.1, 2.3, GELB);                       // Dach
	B('stahlHell', -0.55, 0.5, 3.25, 0.03, 0.03, 0.9); B('stahlHell', -0.55, -0.5, 3.25, 0.03, 0.03, 0.9);                         // Scheibenwischer
	B('gelb', -1.6, 0.6, 4.08, 0.3, 0.14, 0.3, 0xe2a010); B('lampe', -1.6, 0.6, 4.18, 0.22, 0.06, 0.22);                         // Rundumleuchte
	B('stahlDunkel', -2.9, 0.85, 2.9, 0.16, 1.7, 0.16); B('stahlDunkel', -2.9, 0.85, 3.8, 0.22, 0.1, 0.22);                       // Auspuff
	for (const sd of [-1, 1]) { B('lampe', 2.3, sd * 0.95, 1.55, 0.1, 0.2, 0.34); B('lampe', -3.58, sd * 0.9, 1.9, 0.08, 0.2, 0.3); B('rot', -3.62, sd * 0.9, 1.4, 0.06, 0.16, 0.3); }
	for (let i = 0; i < 3; i++) B('stahlHell', -0.2, 1.35, 1.0 + i * 0.28, 0.4, 0.04, 0.3);                                       // Aufstieg
	// Räder: vier große Stollenreifen mit Kotflügeln
	for (const u of [-2.0, 1.8]) for (const v of [-1.5, 1.5]) { const p = P(u, v, 0.0); radLader(sam, p[0], y + 0.85, p[2], ang, 0.85, 0.72, seg); const f = P(u, v, 1.9); B('farbe', u, v, 1.78, 1.5, 0.07, 0.8, 0x2b2d2f); }
	for (const u of [-2.0, 1.8]) B('stahlDunkel', u, 0, 0.85, 0.2, 0.2, 3.0);                                                // Achsen
	// Hubarme (Z-Kinematik vereinfacht), Zylinder, Schaufel
	const lift = schaufel * 2.2;
	for (const sd of [-1, 1]) { const a = P(1.2, sd * 1.05, 1.9), b = P(4.3, sd * 1.15, 1.2 + lift); strebe(sam, 'farbe', a, b, 0.1, 6, GELB); const z0 = P(0.6, sd * 0.6, 1.0), z1 = P(2.0, sd * 1.0, 1.9 + lift * 0.3); strebe(sam, 'silber', z0, z1, 0.065, 8); strebe(sam, 'stahlHell', P(2.0, sd * 1.0, 1.9 + lift * 0.3), P(2.8, sd * 1.1, 2.05 + lift * 0.45), 0.045, 6); }
	const sc = [4.6, 0, 0.55 + lift];
	B('farbe', sc[0], 0, sc[2], 0.14, 1.25, 3.3, 0x5a5f63); B('farbe', sc[0] + 0.55, 0, sc[2] - 0.55, 1.2, 0.12, 3.3, 0x44484c); B('farbe', sc[0] - 0.1, 0, sc[2] + 0.6, 0.3, 0.1, 3.3, 0x5a5f63);
	for (const sd of [-1, 1]) B('farbe', sc[0] + 0.4, sd * 1.65, sc[2] - 0.1, 1.2, 1.1, 0.1, 0x555a5e);
	B('stahlHell', sc[0] + 1.15, 0, sc[2] - 0.58, 0.12, 0.05, 3.3);                                                          // Schneidkante
	for (let i = 0; i < 6; i++) B('stahlDunkel', sc[0] + 1.25, -1.45 + i * 0.58, sc[2] - 0.6, 0.24, 0.1, 0.12);                     // Zähne
	B('silber', 3.0, 0.0, 1.3 + lift * 0.3, 0.1, 0.1, 0.9); strebe(sam, 'silber', P(3.4, 0, 2.0 + lift * 0.8), P(4.5, 0, 1.15 + lift), 0.06, 6);   // Kippzylinder
}
// Radlader-Rad (Reifen mit Stollen), Achse quer zur Fahrtrichtung
function radLader(sam, cx, cy, cz, ang, R, B, seg) {
	const c = Math.cos(ang), s = Math.sin(ang), ry = -ang;
	sam.cyl('gummi', cx, cy - B / 2, cz, R, R, B, seg, 0xffffff, false, ry, PI / 2, 0); sam.cyl('gelb', cx, cy - B / 2 - 0.02, cz, R * 0.52, R * 0.52, B + 0.06, 14, 0xe0b01c, false, ry, PI / 2, 0);
	sam.cyl('stahlDunkel', cx, cy - B / 2 - 0.03, cz, R * 0.16, R * 0.16, B + 0.12, 8, 0xffffff, false, ry, PI / 2, 0);
	const n = 20; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, lu = Math.cos(a) * (R - 0.02), lh = Math.sin(a) * (R - 0.02); for (const sd of [-0.24, 0.24]) { const q = sd * B; sam.box('schwarz', cx + c * lu - s * q, cy + lh, cz + s * lu + c * q, 0.2, 0.12, B * 0.42, ry, 0xffffff, 0, a); } }   // Stollen
}

// ============================================================ Kehrmaschine ============================================================
// Straßenkehrmaschine (orange): Fahrerhaus mit Scheibe, Kehrichtbehälter hinten, Saugschlauch, Tellerbesen vorn rechts und links (Borsten), Rundumleuchte
export function kehrmaschineBauen(sam, x, z, y, ang, klein = false) {
	const c = Math.cos(ang), s = Math.sin(ang), seg = klein ? 14 : 24, OR = 0xe0620f;
	const P = (u, v, h) => [x + c * u - s * v, y + h, z + s * u + c * v], B = (mat, u, v, h, w, hh, d, farbe = 0xffffff) => { const p = P(u, v, h); sam.box(mat, p[0], p[1], p[2], w, hh, d, -ang, farbe); };
	B('stahlDunkel', 0, 0, 0.62, 4.6, 0.2, 1.0); B('farbe', 0.9, 0, 1.15, 2.0, 1.0, 1.8, OR);                                  // Fahrgestell, Motorhaube/Vorbau
	B('farbe', 1.0, 0, 2.1, 1.5, 1.0, 1.7, OR); B('glasHell', 1.5, 0, 2.2, 0.06, 0.8, 1.55); for (const sd of [-1, 1]) B('glasHell', 1.0, sd * 0.86, 2.2, 1.2, 0.8, 0.05);   // Kabine mit Scheiben
	B('farbe', 1.0, 0, 2.66, 1.7, 0.08, 1.9, 0x2b2d2f);
	for (const sd of [-1, 1]) { B('lampe', 1.92, sd * 0.7, 1.35, 0.06, 0.2, 0.3); B('schwarz', 1.95, sd * 0.7, 1.15, 0.03, 0.28, 0.4); B('farbe', 0.8, sd * 0.93, 2.7, 0.14, 0.04, 0.5, 0x1a1b1c); }
	B('farbe', 1.97, 0, 0.85, 0.2, 0.3, 1.8, 0x3a3d40);                                                                     // Stoßfänger
	B('farbe', -1.35, 0, 1.75, 2.0, 1.7, 1.75, OR); B('farbe', -1.35, 0, 2.65, 2.1, 0.12, 1.9, 0xd8d8d4);                    // Kehrichtbehälter
	B('stahlDunkel', -2.35, 0, 1.6, 0.1, 1.3, 1.5); for (let i = 0; i < 3; i++) B('stahlHell', -2.4, -0.5 + i * 0.5, 1.7, 0.04, 1.0, 0.05);   // Heckklappe + Rippen
	B('stahlHell', -0.2, 0.9, 1.9, 1.2, 0.16, 0.16, 0x8f9498);                                                               // Saugrohr
	strebe(sam, 'schwarz', P(-0.3, 0.9, 1.95), P(0.9, 1.2, 1.2), 0.1, 8);
	B('stahlDunkel', 0.4, 0.9, 1.0, 0.3, 0.5, 0.3);
	B('gelb', 0.8, -0.6, 2.9, 0.26, 0.12, 0.26, 0xe2a010); B('lampe', 0.8, -0.6, 3.0, 0.2, 0.06, 0.2);                       // Rundumleuchte
	// Räder: vorn 2, hinten 2 (Doppelbereifung hinten nicht), Kotflügel
	for (const [u, r] of [[-1.5, 0.5], [1.5, 0.5]]) for (const sd of [-1, 1]) { const p = P(u, sd * 0.97, 0.0); sam.cyl('gummi', p[0], y + r - 0.16, p[2], r, r, 0.32, seg, 0xffffff, false, -ang, PI / 2, 0); sam.cyl('stahlHell', p[0], y + r - 0.17, p[2] + 0, r * 0.62, r * 0.62, 0.34, 12, 0xffffff, false, -ang, PI / 2, 0); sam.cyl('stahlDunkel', p[0], y + r - 0.18, p[2], r * 0.2, r * 0.2, 0.37, 8, 0xffffff, false, -ang, PI / 2, 0); B('farbe', u, sd * 0.97, 1.08, 1.1, 0.06, 0.5, 0x2b2d2f); }
	// Tellerbesen vorn (links/rechts) auf Armen: Scheibe + Borstenkranz
	for (const sd of [-1, 1]) {
		const a = P(1.7, sd * 0.7, 0.85), b = P(2.2, sd * 1.35, 0.35); strebe(sam, 'stahlDunkel', a, b, 0.05, 5);
		const q = P(2.2, sd * 1.45, 0.18); sam.cyl('stahlDunkel', q[0], q[1], q[2], 0.4, 0.4, 0.06, 14); sam.cyl('schwarz', q[0], q[1] - 0.14, q[2], 0.52, 0.5, 0.16, 20);
	}
	// Besen unter dem Fahrzeug (Walze)
	const w = P(0.6, 0, 0.4); sam.cyl('schwarz', w[0], w[1] - 0.12, w[2], 0.28, 0.28, 1.7, 14, 0xffffff, false, -ang, 0, PI / 2 * 0);
}
