// Balkone und Loggien an Plattenbauten und Mietshäusern (31.12.2026, nach Street-View-Ansicht Wernigerode: Ernst-Pörner-, Minslebener, Heinrich-Heine-Straße).
// Reine Geometrie im Kachelgitter `det` (gleicher Sammler wie Fensterrahmen und Läden in gebaeude_detail.js), kein eigener Zeichenaufruf; sichtbar nur in der Nähe (Q.hausNah).
// Einhängen: src/welt_amt.js in der Wandschleife (Suche nach balkonK). Balkone und Treppenhausstreifen sitzen genau auf den Spalten des Fensterrasters, hinter jedem Balkon eine Balkontür.
// Kosten: je Balkon 3 Quader (HS ≥ 2: 5) = 15 bis 25 Vierecke ≈ 30–50 Dreiecke im vorhandenen Kachelgitter; ein 5-Geschoss-Block mit 2 Längsseiten ≈ 60 Balkone ≈ 2.400 Dreiecke, nur bei Kameranähe.
// Farbfelder (Feld h.feld = [["treppe","d98a3a"],["giebel","…"]], nach Street View): farbige Treppenhausstreifen auf den Längswänden, farbige Giebelfelder auf den kurzen Wänden. Einhängen in dieselbe Wandschleife:
//   if (detN && h.feld && bodenWand) farbfelder(detN, { feld: h.feld, id: h.id + wi, ox, oz, rx, rz, nx, nz, breit, y0: w.u - this.h0, hoch });   (import … farbfelder)
// Kosten: je Streifen 1 Quader (5 Vierecke), je Giebelfeld 1 Quader; alle Stufen gleich.
// Stufen: HS 0/1 (minimal, niedrig): Platte + Brüstung vorn (2 Quader), ab HS 2 zusätzlich Seitenwangen und Handlauf; es fehlt nie ein Balkon, nur Feinteile.
import * as THREE from 'three';
import { quader } from './gebaeude_detail.js';

const streu = (s, n) => { let h = 2166136261 ^ n; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; };
const farbe = hex => new THREE.Color(parseInt(hex, 16)); // linear wie alle Eckenfarben
// Brüstungsfarben nach den angesehenen Blöcken: meist Betongrau, dazu rotbraune Gitter, orange/gelbe/blaue Platten
const BRUEST = [['bdb9b0', 0.5], ['8a4a3a', 0.2], ['c9803a', 0.13], ['d8c04a', 0.1], ['6f8fa8', 0.04], ['a9c4a4', 0.08]];
const PLATTE = farbe('c9c6bd'), HANDLAUF = farbe('8d8a84');

/** Hat das Haus Balkone? Nur wenn im Kachelhaus das Feld bal steht (Hex der Brüstungsfarbe oder 1): die Listen daten/orte/*_haeuser.json setzen es nach Street-View-Ansicht, werkzeug/haeuser_in_kacheln.py trägt es in die Kacheln ein.
 *  Nie nach Regel verteilen: Balkone nur, wo sie gesehen wurden (Auftrag 31.12.). Putz/Klinker, ab 3 Geschossen. */
export function balkonHaus(h, art) {
	return !!h.bal && !h.ohne && !h.ub && (art === 'p' || art === 'k') && h.h >= 7;
}
/** Bekommt diese Wand Balkone? Nur lange Wände (≥ 9 m) mit mindestens 3 Geschossen; je Haus hängen sie an einer oder an beiden Längsseiten (fest aus der Kennung). */
export function balkonWand(h, wi, breit, stock) {
	if (stock < 3 || breit < 9) return false;
	const u = streu(h.id, 7);
	return u < 0.34 ? wi % 2 === 0 : u < 0.68 ? wi % 2 === 1 : streu(h.id + wi, 8) < 0.8;
}
/** Spalten des Fensterrasters mit Treppenhaus (etwa alle 16 m eine), gemeinsam für Balkone und Farbstreifen */
export function treppenSpalten(breit, plaetze) {
	const r = new Set(), z = Math.max(1, Math.round(breit / 16));
	for (let k = 0; k < z; k++) r.add(Math.min(plaetze - 1, Math.floor((k + 0.5) * plaetze / z)));
	return r;
}
/** Spalten mit Balkon: jede zweite, nicht an den Ecken und nicht vor dem Treppenhaus */
export function balkonSpalten(h, wi, breit, plaetze) {
	const tr = treppenSpalten(breit, plaetze), r = new Set(), a = streu(h.id + wi, 2) < 0.5 ? 0 : 1;
	for (let k = a; k < plaetze; k += 2) if (!tr.has(k) && (plaetze < 4 || (k > 0 && k < plaetze - 1))) r.add(k);
	return r;
}
/** Zeichnet die Balkone einer Wand. o: id, ox/oz = Wandanfang, rx/rz = Richtung entlang der Wand, nx/nz = Richtung nach außen, platzB = Spaltenbreite, spalten = Set, y0 = Fußhöhe der Wand (Weltpunkt ohne h0), stock, stockH, HS */
export function balkone(det, o) {
	const { ox, oz, rx, rz, nx, nz, platzB, spalten, y0, stock, stockH, HS } = o;
	let hex = typeof o.bal === 'string' && o.bal.length === 6 ? o.bal : null;   // Brüstungsfarbe aus dem Feld bal (nach Ansicht), sonst fest aus der Kennung gestreut
	if (!hex) { let c = 0; const u0 = streu(o.id.slice(0, 8), 1); hex = BRUEST[0][0]; for (const [h2, p] of BRUEST) { c += p; if (u0 <= c) { hex = h2; break; } } }
	const bruest = farbe(hex), bw = Math.min(3.2, platzB * 1.25), tiefe = 1.1 + streu(o.id, 3) * 0.2;
	for (const k of spalten) {
		const u = (k + 0.5) * platzB;                               // Mitte des Balkons entlang der Wand
		for (let s = 1; s < stock; s++) {
			const y = y0 + s * stockH;
			const P = [ox + rx * u, y - 0.14, oz + rz * u], U = [rx, rz], N = [nx, nz];
			quader(det, P, U, N, bw, 0.14, tiefe, PLATTE, { unten: true });                               // Bodenplatte
			quader(det, [P[0] + nx * (tiefe - 0.08), y, P[2] + nz * (tiefe - 0.08)], U, N, bw, 0.95, 0.07, bruest, { unten: true, hinten: true });   // Brüstung vorn
			for (const v of [-1, 1]) quader(det, [P[0] + rx * v * (bw / 2 - 0.035), y, P[2] + rz * v * (bw / 2 - 0.035)], U, N, 0.07, 0.95, tiefe - 0.08, bruest);   // Seitenwangen
			if (HS >= 2) quader(det, [P[0] + nx * (tiefe - 0.09), y + 0.95, P[2] + nz * (tiefe - 0.09)], U, N, bw, 0.05, 0.1, HANDLAUF);   // Handlauf
		}
	}
}
/** Farbfelder der Plattenbauten (nur nach Ansicht, Listenfeld feld): "treppe" = Streifen über die ganze Höhe an jeder Treppenhausspalte, "giebel" = Feld auf der kurzen Wand. Liegt hinter den Fenstern (dünner als vor). */
export function farbfelder(det, o) {
	for (const [art, hex] of o.feld || []) {
		const f = farbe(hex), U = [o.rx, o.rz], N = [o.nx, o.nz], d = Math.max(0.006, o.vor * 0.5), platzB = o.breit / o.plaetze;
		const streifen = (u, b) => quader(det, [o.ox + o.rx * u, o.y0 + 0.5, o.oz + o.rz * u], U, N, b, o.hoch - 0.7, d, f);
		if (art === 'treppe' && o.breit >= 9) for (const k of treppenSpalten(o.breit, o.plaetze)) streifen((k + 0.5) * platzB, platzB * 0.92);
		else if (art === 'giebel' && o.breit < 12 && o.hoch > 6) streifen(o.breit / 2, o.breit * 0.7);
	}
}
