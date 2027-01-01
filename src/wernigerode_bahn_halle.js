// Wernigerode, Paket „bahn“ (31.12.2026): Gleishalle der HSB im Westen des Hauptbahnhofs (LoD2 0003Pkxt, 4722 m², 8,3 m hoch, OSM „engine_shed“ HSB 70792005; ersetzt den geratenen „Lokschuppen“ aus wernigerode_gewerbe.js).
// Nach Luftbild (hellgraues Flachdach mit langem hellem Lichtband, mehrere Gleise laufen am Ostende in die Halle, kleiner Flachbau 70792003 daneben). Innenleben und Wandfarbe NICHT nach Foto (geschätzt: hellgraue Trapezblechwand, Betonsockel).
import * as THREE from 'three';
import { ST, komplex, fensterReihen, ohneUeberlapp, rechteck, wandLicht } from './wernigerode_bahn_bau.js';
import { lodHaus, osmRing } from './wernigerode_bahn_lod.js';
import { baueDach } from './brocken_geo.js';

export const HALLE_IDS = ['0003Pkxt'];
export function gleishalle(W, c, M, D) {
	const b = lodHaus('0003Pkxt'); if (!b) return; const hy = ST.hy;
	komplex(M, D, b, { dach: 'zink', dachFarbe: 0xc2c6ca, flach: 'zink', flachFarbe: 0xc8ccd0, traufe: 0x8c9094,
		wand: I => ({ zonen: [[Infinity, 'trapezGrau', 0xd8dce0]], fuss: 1.2, basis: I.g, sockel: I.boden ? { h: 1.0, stoff: 'betonHell', farbe: 0xb0aea6, vor: 0.06 } : null, gesims: { h: 0.35, stoff: 'farbe', farbe: 0x6d7176, vor: 0.14 }, ecken: I.L > 4 && I.H > 5 ? { b: 0.35, stoff: 'farbe', farbe: 0x7d8288, vor: 0.06 } : null,
			oeff: J => { const o = [];
				if (I.boden && I.n[0] > 0.7 && J.L > 8) { const n = Math.max(1, Math.min(4, Math.floor((J.L - 1.5) / 6))), bw = 4.4, ab = n > 1 ? (J.L - 2.0 - bw) / (n - 1) : 0; for (let k = 0; k < n; k++) o.push({ u0: J.umin + (n > 1 ? 1.0 + k * ab : (J.L - bw) / 2), y0: J.ymin + 0.004, w: bw, h: Math.min(5.0, J.H - 1.6), art: 'tor', stoff: 'trapezGrau', farbe: 0x8a9096, tiefe: 0.35 }); }
				else if (J.L > 8 && J.H > 5) o.push({ u0: J.umin + 2, y0: J.ymax - 2.8, w: J.L - 4, h: 1.3, art: 'fenster', rahmen: 0x6d7176, kreuz: Math.floor(J.L / 4), tiefe: 0.2, glas: 'glasC', dunkel: 0.5, bank: false });
				return o; } }) });
	for (const f of b.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben });
	// Dachlücken schließen (LoD2-Dachflächen decken nicht alles ab): flache Haut knapp unter der Traufe
	for (const f of b.f.filter(f => f.length >= 8)) { const P = []; for (let i = 0; i < f.length; i += 2) P.push([f[i], b.oben - 0.45, f[i + 1]]); baueDach(M, P, 'zink', 0x9ea2a6); }
	// Lichtband (Luftbild: heller Streifen, Nordhälfte, über die ganze Länge) und Dachaufbauten
	const R = rechteck(b.f.filter(f => f.length >= 8).sort((p, q) => q.length - p.length)[0]), yt = b.oben;
	const loc = (u, v) => [R.x + u * R.c - v * R.s, R.z + u * R.s + v * R.c];
	const m = loc(0, -R.b * 0.18); M.box('wellTransl', m[0], yt + 0.15, m[1], R.a - 6, 0.3, 1.8, -R.ang, 0xf2f6f8);
	for (const u of [-0.35, -0.1, 0.15, 0.4]) { const p = loc(R.a * u, R.b * 0.2); M.box('trapezGrau', p[0], yt + 0.4, p[1], 3.2, 0.8, 2.0, -R.ang, 0xb4b8bc); }
}
