// Fallstein: ehemaliger DDR-Grenzturm (Auftrag 16.5, Wunsch 15.12.2026): Führungsstelle in Betonbauweise (Typ BT-9/BT-11): unten ein flacher Kasten (Technik-/Mannschaftsraum
// mit Stahltür), daraus wächst ein quadratischer Betonschaft, darauf die Kanzel mit zwei Etagen (rundum Fensterband, die obere Etage schmaler), Flachdach mit Antennenmast und
// Scheinwerfer. Gesamt rund 10 m. Nur zum Ansehen: Reingehen nicht nötig, der Turm sperrt (Kollision als Rechteck). Nachgebaut nach den Maßen und Bildern freier Quellen
// (Wikimedia Commons, Typ Führungsstelle mit Beobachtungsturm), nichts davon kopiert; alles wird hier gemalt und aus Quadern gebaut.
// Eigenes Maß: Mittelpunkt des Schafts bei (0, 0), y = 0 = Boden; +z = Seite mit der Tür am Kasten.
import * as THREE from 'three';
import { bild, kiste, stoff, zufall, schatten } from './werkzeug.js';

export const TURM = { x: -5329, z: -4727, dreh: 0.55, kasten: [7.0, 4.6, 3.0], schaft: 3.0, kanzel: 4.7, hoehe: 9.9 };

// Beton: Schalungstafeln, Fugen, Flecken, unten feucht und grün, oben Regenstreifen. hoehe = Höhe der Fläche in m (bestimmt die Streckung)
function beton(hoehe, seed, tint = 0xffffff) {
	const px = 256, py = Math.max(128, Math.min(512, Math.round(256 * hoehe / 3))), r = zufall(seed);
	const t = bild(px, py, (x, b, h) => {
		x.fillStyle = '#8c8e8a'; x.fillRect(0, 0, b, h);
		for (let i = 0; i < 900; i++) { const g = 118 + r() * 46 | 0; x.fillStyle = `rgba(${g},${g + 2},${g - 2},${0.15 + r() * 0.2})`; x.fillRect(r() * b, r() * h, 1 + r() * 4, 1 + r() * 4); }
		// Schalungsfugen waagerecht alle ~1 m, senkrecht alle ~2 m, mit Ankerlöchern
		const dy = h / Math.max(1, Math.round(hoehe / 1.0));
		for (let y = 0; y < h; y += dy) { x.fillStyle = 'rgba(40,42,40,.55)'; x.fillRect(0, y, b, 2); }
		for (let xx = 0; xx < b; xx += b / 2) { x.fillStyle = 'rgba(40,42,40,.35)'; x.fillRect(xx, 0, 1.5, h); }
		for (let y = dy / 2; y < h; y += dy) for (let xx = b / 4; xx < b; xx += b / 2) { x.fillStyle = 'rgba(30,30,28,.6)'; x.beginPath(); x.arc(xx, y, 3, 0, 7); x.fill(); }
		// Regenstreifen von oben, Rost an Stellen, Moos unten
		for (let i = 0; i < 22; i++) { const xx = r() * b, l = h * (0.15 + r() * 0.5); const gr = x.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, 'rgba(40,40,36,.4)'); gr.addColorStop(1, 'rgba(40,40,36,0)'); x.fillStyle = gr; x.fillRect(xx, 0, 3 + r() * 9, l); }
		for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(140,80,40,${0.1 + r() * 0.15})`; x.fillRect(r() * b, r() * h * 0.8, 2 + r() * 5, 10 + r() * 40); }
		const g = x.createLinearGradient(0, h, 0, h * (1 - Math.min(0.5, 1.4 / hoehe)));
		g.addColorStop(0, 'rgba(46,62,30,.85)'); g.addColorStop(0.5, 'rgba(60,76,40,.35)'); g.addColorStop(1, 'rgba(60,76,40,0)'); x.fillStyle = g; x.fillRect(0, 0, b, h);
		for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${60 + r() * 30 | 0},${80 + r() * 30 | 0},${36},${0.2 + r() * 0.3})`; x.fillRect(r() * b, h - r() * h * 0.2, 4 + r() * 14, 2 + r() * 6); }
	});
	return new THREE.MeshStandardMaterial({ map: t, roughness: 0.97, color: tint });
}

export function baueGrenzturm() {
	const g = new THREE.Group(); g.name = 'grenzturm';
	const [KB, KT, KH] = TURM.kasten, S = TURM.schaft, C = TURM.kanzel, C2 = C - 0.7;
	const kx = -KB / 2 + 1.6;       // Kastenmitte
	const sx = kx + KB / 2 - 0.5;   // Schaft: sitzt am rechten Ende des Kastens und ragt 1 m über dessen Schmalseite hinaus
	const matK = beton(KH, 11), matS = beton(6.4, 12), matC = beton(1.7, 13, 0xeeeeee), matC2 = beton(1.6, 14, 0xf3f3f3), matD = beton(0.4, 15, 0xdddddd);
	const glas = new THREE.MeshStandardMaterial({ color: 0x1b2328, roughness: 0.12, metalness: 0.55, transparent: true, opacity: 0.82 });
	const rahmen = stoff(0x4a5048, 0.7), stahl = stoff(0x3d4a3f, 0.6, { metalness: 0.4 }), dunkel = stoff(0x1a1c1a, 0.9), rost = stoff(0x6e4a32, 0.9);
	const kasten = (b, h, t, mat, x, y, z) => { const m = kiste(b, h, t, mat, x, y + h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
	// --- Kasten unten (mit Fundament bis 1,6 m unter Boden, damit er am Hang nicht schwebt)
	kasten(KB, KH + 1.6, KT, matK, kx, -1.6, 0);
	kasten(KB + 0.36, 0.26, KT + 0.36, matD, kx, KH, 0);                        // Dachplatte mit Überstand
	kasten(KB + 0.36, 0.12, 0.1, matD, kx, KH + 0.26, KT / 2 + 0.13);           // niedriger Rand vorn
	kasten(KB + 0.36, 0.12, 0.1, matD, kx, KH + 0.26, -KT / 2 - 0.13);          // und hinten
	// Tür (Stahl, grüngrau) mit Stufe, kleines vergittertes Fenster, Lüftungsschlitze
	kasten(1.05, 2.05, 0.09, stahl, kx - 1.9, 0.0, KT / 2 + 0.045);
	kasten(0.95, 0.07, 0.1, rahmen, kx - 1.9, 1.0, KT / 2 + 0.1);
	kasten(0.1, 0.18, 0.06, stoff(0x808480, 0.4, { metalness: 0.7 }), kx - 1.55, 1.05, KT / 2 + 0.12);
	kasten(1.5, 0.18, 0.9, matD, kx - 1.9, 0, KT / 2 + 0.45);                    // Stufe
	kasten(0.9, 0.5, 0.05, dunkel, kx + 0.4, 1.55, KT / 2 + 0.025);              // Fensteröffnung
	for (let i = 0; i < 4; i++) kasten(0.03, 0.5, 0.06, rahmen, kx + 0.1 + i * 0.2, 1.55, KT / 2 + 0.06); // Gitterstäbe
	for (let i = 0; i < 5; i++) kasten(0.6, 0.04, 0.04, dunkel, kx + 2.0, 2.4 + i * 0.1, KT / 2 + 0.02);   // Lüftungsschlitze
	kasten(0.09, 2.0, 1.0, stahl, kx - KB / 2 - 0.045, 0.0, -0.4);              // zweite Tür an der linken Schmalseite
	kasten(0.9, 0.5, 0.05, dunkel, kx, 1.55, -KT / 2 - 0.025);
	// --- Schaft (3 m im Quadrat) bis zur Kanzel; zwei schmale Sichtschlitze
	const schaftH = 6.4;
	kasten(S, schaftH + 1.6, S, matS, sx, -1.6, 0);
	for (const [y, z] of [[3.8, 1], [5.0, -1]]) kasten(0.22, 0.9, 0.05, dunkel, sx, y, z * (S / 2 + 0.025));
	kasten(0.05, 0.9, 0.22, dunkel, sx + S / 2 + 0.025, 4.4, 0.4);
	// Steigleiter an der Rückseite des Schafts mit Rückenschutz-Rost
	for (const s of [-1, 1]) kasten(0.05, 4.0, 0.05, rost, sx + s * 0.22, 0.4, -S / 2 - 0.12);
	for (let y = 0.6; y < 4.3; y += 0.3) kasten(0.5, 0.03, 0.03, rost, sx, y, -S / 2 - 0.12);
	// --- Kanzel: untere Etage (breit) und obere Etage (schmaler), je Betonkörper mit umlaufendem Fensterband und Eckpfosten
	const kanzel = (b, h0, hh, matW, sill = 0.42, band = 0.82) => {
		kasten(b, hh, b, matW, sx, h0, 0);
		const gl = kiste(b + 0.05, band, b + 0.05, glas, sx, h0 + sill + band / 2, 0); g.add(gl);
		for (const [a, c] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(kiste(0.3, band, 0.3, matC, sx + a * (b / 2 - 0.05), h0 + sill + band / 2, c * (b / 2 - 0.05))); // Eckpfosten, ragen 3 cm vor
		g.add(kiste(b + 0.09, 0.035, b + 0.09, rahmen, sx, h0 + sill + band / 2, 0)); // Querstrebe in halber Höhe
		for (const k of [-b / 6, b / 6]) { g.add(kiste(0.05, band, b + 0.09, rahmen, sx + k, h0 + sill + band / 2, 0)); g.add(kiste(b + 0.09, band, 0.05, rahmen, sx, h0 + sill + band / 2, k)); } // Sprossen
	};
	kanzel(C, schaftH, 1.7, matC);
	kasten(C + 0.3, 0.14, C + 0.3, matD, sx, schaftH + 1.7, 0);                  // Zwischenplatte mit Überstand
	kanzel(C2, schaftH + 1.84, 1.6, matC2, 0.38, 0.78);
	const dachY = schaftH + 1.84 + 1.6;
	kasten(C + 0.2, 0.22, C + 0.2, matD, sx, dachY, 0);                          // Dachplatte
	// Aufbauten: Antennenmast, Scheinwerfer, Blitzableiter
	g.add(kiste(0.07, 1.8, 0.07, stahl, sx + 1.3, dachY + 0.22 + 0.9, 1.2));
	g.add(kiste(0.05, 1.1, 0.05, stahl, sx - 1.2, dachY + 0.22 + 0.55, -1.1));
	kasten(0.5, 0.42, 0.42, stahl, sx - 0.2, dachY + 0.22, 0.9); kasten(0.34, 0.3, 0.1, glas, sx - 0.2, dachY + 0.28, 1.14);
	g.add(kiste(0.5, 0.05, 0.5, rahmen, sx, dachY + 0.24, -0.9)); // Luke
	// kleine Details: Rostfahne unter dem Kastendach, Bruch am Eck (dunkle Platte)
	kasten(0.5, 0.9, 0.02, stoff(0x4e3a2a, 1), kx + 2.9, KH - 0.9, KT / 2 + 0.015);
	schatten(g, true, true);
	// Sperren im Maß des Turms: [x, z, halbe Breite, halbe Tiefe]
	g.children.forEach(c => { c.position.x -= sx; }); // Schaftmitte = Ursprung
	const sperren = [[kx - sx, 0, KB / 2, KT / 2], [0, 0, S / 2, S / 2]];
	return { gruppe: g, sperren, hoehe: dachY + 0.22, fuss: { x: 0, z: 0 } };
}
