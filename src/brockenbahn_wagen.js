// Brockenbahn: Reisezugwagen der HSB (31.12.2026). Nach Fotos (Commons „Brockenbahn 2007“, „0340 Brockenbahn“ Schierke): zweiachsige Drehgestelle, Tonnendach dunkelgrau, Kasten unten weinrot,
// Fensterband cremeweiß, einzelne Fenster mit dunklem Rahmen, offene Einstiegsplattformen mit Geländer, Trittstufen und Pufferbohle, Türen an den Enden. Maße geschätzt nach Foto
// (Länge über Plattformen 12,3 m, Breite 2,5 m, Dachhöhe 3,3 m). Alle Wagen sind Instanzen EINES Modells (Kasten, Glas, Drehgestelle = 3 Zeichenaufrufe); Innenlicht nachts über das Glas.
import * as THREE from 'three';
import { Sam } from './brocken_geo.js';

export const WAGEN = { laenge: 12.3, zapfen: 3.6, achsstand: 1.5, breite: 2.5 };
const ROT = 0x7a1e2e, CREME = 0xdcd0ad, DACH = 0x46494c, DUNKEL = 0x26282a, STAHL = 0x8a8e91, BRAUN = 0x4b2a22, SCHW = 0x1b1c1e;

function kasten(sam) {
	const M = 'farbe2', B = 2.5 / 2, LK = 5.3;                          // Kasten x ± 5,3
	// Untergestell und Anbauten
	sam.kiste(M, 0, 0.55, 0, 11.6, 0.32, 1.9, 0, SCHW);
	sam.kiste(M, 1.2, 0.30, 0, 1.6, 0.26, 0.8, 0, DUNKEL); sam.kiste(M, -1.4, 0.34, 0, 1.0, 0.24, 0.7, 0, DUNKEL); sam.rohr(M, -2.6, 0.5, 0.45, 0.13, 0.13, 1.4, 'x', 10, DUNKEL);
	// Wagenkasten: unten rot, Fensterband creme (durchgehend), darüber schmaler cremefarbener Rand; Seitenwände als Kästen, Fenster als Glasflächen davor
	// Seitenwände hohl (damit man im Wagen mitfahren und hinaussehen kann): außen rotes Sockelband + Fensterband mit Fensteröffnungen, innen Einrichtung im selbstleuchtenden Stoff 'innenW'
	const X0 = i => i === 0 ? -5.3 : -3.3 + (i - 1) * 1.32 + 0.51, X1 = i => i === 6 ? 5.3 : -3.3 + i * 1.32 - 0.51;   // Pfeiler zwischen den Fenstern
	for (const sd of [-1, 1]) {
		const z = sd * (B - 0.03), zi = sd * (B - 0.085);
		sam.box(M, 0, 1.17, z, 10.6, 0.6, 0.06, 0, ROT);                  // Sockel y 0,87 … 1,47
		sam.box(M, 0, 1.61, z, 10.6, 0.28, 0.06, 0, CREME); sam.box(M, 0, 2.81, z, 10.6, 0.32, 0.06, 0, CREME);   // unter / über den Fenstern
		for (let i = 0; i <= 6; i++) if (X1(i) - X0(i) > 0.01) sam.box(M, (X0(i) + X1(i)) / 2, 2.2, z, X1(i) - X0(i), 0.9, 0.06, 0, CREME);
		// innen: Holzvertäfelung unter den Fenstern mit Leiste, heller Putz über den Fenstern und zwischen ihnen
		sam.box('innenW', 0, 1.3, zi, 10.5, 0.86, 0.02, 0, 0x9a6a3c); sam.box('innenW', 0, 1.74, zi, 10.5, 0.05, 0.04, 0, 0x6b4426);
		sam.box('innenW', 0, 2.8, zi, 10.5, 0.32, 0.02, 0, 0xf1e8cf);
		for (let i = 0; i <= 6; i++) if (X1(i) - X0(i) > 0.01) sam.box('innenW', (X0(i) + X1(i)) / 2, 2.2, zi, X1(i) - X0(i), 0.9, 0.02, 0, 0xf1e8cf);
		// Gepäckablage über den Fenstern: Holzbrett mit Haltern und Netzstreben (Draht), über Kopf
		sam.box('innenW', 0, 2.68, sd * 1.0, 10.0, 0.03, 0.34, 0, 0xb8864f);
		sam.box('innenW', 0, 2.8, sd * 0.84, 10.0, 0.02, 0.02, 0, 0xcfd2d4);
		for (let i = 0; i < 17; i++) { const x = -4.8 + i * 0.6; sam.box('innenW', x, 2.74, sd * 0.84, 0.02, 0.14, 0.02, 0, 0xcfd2d4); sam.box('innenW', x, 2.77, sd * 1.0, 0.02, 0.02, 0.34, 0, 0xcfd2d4); }
	}
	sam.kiste('innenW', 0, 0.84, 0, 10.6, 0.05, 2.4, 0, 0xb08455);         // Fußboden Holz
	sam.box('innenW', 0, 0.87, 0, 10.4, 0.02, 0.5, 0, 0x7a5430);           // Läufer im Mittelgang
	sam.box('innenW', 0, 2.955, 0, 10.6, 0.04, 2.4, 0, 0xf6eed8);          // Decke hell
	// Sitzbänke 2+2: je Reihe zwei Doppelbänke (Holz hell), Rückenlehnen, Gang in der Mitte
	for (let i = 0; i < 7; i++) {
		const x = -3.9 + i * 1.3;
		for (const sd of [-1, 1]) {
			sam.box('innenW', x, 1.2, sd * 0.78, 0.5, 0.05, 0.84, 0, 0xd9b27c);                                      // Sitzfläche
			sam.box('innenW', x - 0.22, 1.55, sd * 0.78, 0.05, 0.7, 0.84, 0, 0xd9b27c);                              // Lehne
			sam.box('innenW', x, 0.98, sd * 0.78, 0.4, 0.4, 0.8, 0, 0x8a5f36);                                       // Sockel/Unterbau
			sam.box('innenW', x - 0.22, 1.92, sd * 0.78, 0.07, 0.04, 0.84, 0, 0x6b4426);                              // Kopfleiste
		}
	}
	for (let i = 0; i < 3; i++) sam.box('lampe', -3.2 + i * 3.2, 2.93, 0, 0.5, 0.04, 0.25);                   // Deckenlampen (nachts hell)
	// Stirnwände (ganz rot, mit Tür und kleinem Fenster)
	for (const e of [-1, 1]) {   // Innenseite der Stirnwand: heller Putz mit Holztür und Fenster
		sam.box('innenW', e * 5.265, 1.9, 0, 0.02, 2.0, 2.4, 0, 0xf1e8cf);
		sam.box('innenW', e * 5.25, 1.78, -0.45, 0.02, 1.8, 0.85, 0, 0x7a4a2a); sam.box('innenW', e * 5.24, 2.2, -0.45, 0.02, 0.5, 0.5, 0, 0xa9c4d8);   // Tür mit Fenster
		sam.box('innenW', e * 5.25, 2.1, 0.55, 0.02, 0.55, 0.6, 0, 0xa9c4d8); sam.box('innenW', e * 5.255, 2.1, 0.55, 0.02, 0.65, 0.7, 0, 0x6b4426);   // Fenster daneben
	}
	for (const e of [-1, 1]) {
		sam.kiste(M, e * 5.33, 0.87, 0, 0.1, 2.1, 2.46, 0, ROT); sam.box(M, e * 5.39, 1.9, 0, 0.02, 1.7, 0.9, 0, BRAUN);                 // Tür im Zugang
		sam.box('glas', e * 5.405, 2.3, 0, 0.012, 0.6, 0.55);
		for (const z of [-0.95, 0.95]) sam.box(M, e * 5.4, 1.5, z, 0.03, 1.9, 0.05, 0, STAHL);                                          // Haltestangen
	}
	// Fenster je Seite: 6 Fenster zwischen den Türen (0,92 × 0,8), Rahmen dunkel, Glas dunkel/innen warmes Licht
	for (const s of [-1, 1]) {
		for (let i = 0; i < 6; i++) {
			const x = -3.3 + i * 1.32, z = s * (B + 0.005);
			for (const [fx, fy, fw, fh] of [[x, 1.77, 1.02, 0.07], [x, 2.63, 1.02, 0.07], [x - 0.48, 2.2, 0.06, 0.9], [x + 0.48, 2.2, 0.06, 0.9]]) sam.box(M, fx, fy, z, fw, fh, 0.014, 0, DUNKEL);   // Fensterrahmen (offen: man sieht hinaus)
			sam.box('glas', x, 2.2, z + s * 0.004, 0.9, 0.78, 0.014);
			sam.box(M, x, 2.2, z + s * 0.008, 0.03, 0.78, 0.016, 0, DUNKEL); sam.box(M, x, 2.62, z + s * 0.01, 0.9, 0.03, 0.016, 0, DUNKEL); // Sprosse und Kippflügel
		}
		for (const e of [-1, 1]) { // Einstiegstür seitlich am Wagenende (Schiebetür rot-braun mit Fenster)
			const x = e * 4.55;
			sam.box(M, x, 1.95, s * (B + 0.008), 0.95, 1.9, 0.016, 0, BRAUN); sam.box('glas', x, 2.35, s * (B + 0.016), 0.5, 0.5, 0.012);
			sam.box(M, x + e * 0.4, 1.8, s * (B + 0.03), 0.03, 0.5, 0.03, 0, STAHL);   // Griff
		}
	}
	// Plattformen mit Geländer und Tritten
	for (const e of [-1, 1]) {
		const px = e * 5.75;
		sam.kiste(M, px, 0.82, 0, 1.05, 0.08, 2.46, 0, DUNKEL);                                                   // Plattformboden
		for (const z of [-1.18, 1.18]) { sam.box(M, px, 1.6, z, 1.0, 0.05, 0.04, 0, DUNKEL); sam.box(M, px, 1.95, z, 1.0, 0.05, 0.04, 0, DUNKEL); sam.box(M, px + e * 0.48, 1.45, z, 0.05, 1.3, 0.05, 0, DUNKEL); sam.box(M, px - e * 0.48, 1.45, z, 0.05, 1.3, 0.05, 0, DUNKEL); }
		sam.box(M, e * 6.2, 1.5, 0, 0.04, 0.05, 2.1, 0, DUNKEL); sam.box(M, e * 6.2, 1.1, 0, 0.04, 0.05, 2.1, 0, DUNKEL);      // Endgitter
		for (const z of [-1.08, 1.08]) { sam.kiste(M, e * 5.55, 0.42, z, 0.5, 0.04, 0.18, 0, STAHL); sam.kiste(M, e * 5.55, 0.62, z, 0.5, 0.04, 0.18, 0, STAHL); }  // Trittstufen
		for (const z of [-0.75, 0.75]) { sam.rohr(M, e * 6.2, 0.82, z, 0.09, 0.09, 0.3, 'x', 10, STAHL); sam.box(M, e * 6.37, 0.82, z, 0.03, 0.32, 0.32, 0, STAHL); } // Puffer
		for (const z of [-0.8, 0.8]) sam.box(M, e * 6.04, 1.1, z, 0.05, 0.12, 0.2, 0, e > 0 ? 0xd8d4c8 : 0xb22a20);          // Schlusslicht-Feld rot hinten, weiß vorn (angedeutet)
	}
	// Dach: Tonne aus flacher Mitte und zwei geneigten Seiten, dunkelgrau, mit Lüftern
	sam.box(M, 0, 3.27, 0, 11.0, 0.08, 1.4, 0, DACH);
	for (const s of [-1, 1]) { sam.box(M, 0, 3.16, s * 0.98, 11.0, 0.08, 0.7, 0, DACH, -s * 0.34); sam.box(M, 0, 2.99, s * 1.3, 11.0, 0.06, 0.18, 0, DACH, -s * 0.8); }
	sam.box(M, 0, 3.0, 0, 6.0, 0.03, 0.04, 0, DUNKEL);
	for (let i = 0; i < 4; i++) sam.rohr(M, -3.4 + i * 2.3, 3.36, 0, 0.12, 0.12, 0.12, 'y', 8, STAHL);               // Dachlüfter
	sam.kiste(M, 2.5, 3.31, 0.35, 0.5, 0.1, 0.35, 0, DUNKEL);
}
function drehgestell(sam) {
	const M = 'farbe2';
	sam.kiste(M, 0, 0.3, 0, 2.0, 0.12, 1.5, 0, SCHW);                                                                  // Rahmen
	for (const s of [-1, 1]) { sam.box(M, 0, 0.52, s * 0.72, 1.6, 0.06, 0.08, 0, SCHW); sam.box(M, 0, 0.42, s * 0.7, 1.3, 0.05, 0.06, 0, STAHL); }
	for (const x of [-0.75, 0.75]) {
		sam.rohr(M, x, 0.34, 0, 0.05, 0.05, 1.3, 'z', 8, SCHW);
		for (const s of [-1, 1]) { sam.rohr(M, x, 0.34, s * 0.54, 0.34, 0.34, 0.07, 'z', 18, SCHW); sam.rohr(M, x, 0.34, s * 0.5, 0.29, 0.29, 0.05, 'z', 18, 0x3d3f42); sam.rohr(M, x, 0.34, s * 0.58, 0.09, 0.09, 0.03, 'z', 8, STAHL); sam.rohr(M, x, 0.34, s * 0.5, 0.36, 0.36, 0.02, 'z', 18, SCHW); }
	}
	sam.rohr(M, 0, 0.5, 0, 0.1, 0.1, 0.2, 'y', 10, DUNKEL);
}
export function wagenBauen(S, n, opt = {}) {
	if (!S.innenW) { S.innenW = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xb8b8b8 }); S.innenW.userData.keinSchnee = true; }   // Innenteile: nachts warm selbstleuchtend
	const G = new THREE.Group(); G.name = 'bb-wagen'; const mk = (sam, nm) => sam.gruppe(nm, true, true);
	const a = new Sam(S); kasten(a); const ga = mk(a, 'bb-wk');
	const b = new Sam(S); drehgestell(b); const gb = mk(b, 'bb-dg');
	const mesh = (gr, mat) => gr.children.find(m => m.material === mat);
	const glasMat = S.glas.clone(); glasMat.emissive = new THREE.Color(0xffd9a0); glasMat.emissiveIntensity = 0; glasMat.transparent = true; glasMat.opacity = 0.2; glasMat.depthWrite = false; glasMat.userData.keinSchnee = true;
	const k = mesh(ga, S.farbe2), g = mesh(ga, S.glas), d = mesh(gb, S.farbe2), l = mesh(ga, S.lampe), iw = mesh(ga, S.innenW);
	const I = (m, N, mat) => { const im = new THREE.InstancedMesh(m.geometry, mat || m.material, N); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; G.add(im); return im; };
	const R = { G, kasten: I(k, n), glas: I(g, n, glasMat), dreh: I(d, n * 2), glasMat };
	if (iw) { R.innen = I(iw, n); R.innen.castShadow = false; }
	if (l) { R.lampe = I(l, n); R.lampe.castShadow = false; }   // Deckenlampen innen
	R.glas.castShadow = false; return R;
}
