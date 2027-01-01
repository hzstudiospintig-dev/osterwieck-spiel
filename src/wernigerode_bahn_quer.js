// Wernigerode, Paket „bahn“ (31.12.2026): Bahnübergänge (Straße × Gleis). Lage aus daten/wernigerode_bahn_quer.json (werkzeug/wr_bahn_quer.py: OSM-Straßen × HSB-/DB-Gleise).
// Nach Fotos „J27 341/342 WÜ Westerntor“, „Wernigerode road crossing“, „99 7232 crossing the road junction at Westerntor“ (Gleis im Straßenpflaster der Kreuzung Salzberg-/Westernstraße, Ampel und Andreaskreuz
// am Mast, kein Schrankenbaum) und „Bahnhof Wernigerode Westerntor 01“ (Bahnübergang am Bahnhof: Halbschranke rot-weiß, Andreaskreuz, dunkler Staketenzaun).
// Geschätzt: Maße, Zahl der Lichter. Alles ruht (Ampeln aus, Schranke offen) – kein Verkehr der Mitspieler hängt daran.
import * as THREE from 'three';
import { ST, pfuetze } from './wernigerode_bahn_bau.js';
import { QUER } from './wernigerode_bahn_lod.js';

const PI = Math.PI;
function andreaskreuz(D, x, z, ry, h = 2.3) {
	const y = ST.hy(x, z); D.cyl('farbe', x, y, z, 0.05, 0.05, h, 6, 0x8a8e92);
	for (const a of [PI / 4, -PI / 4]) { D.box('farbe', x, y + h + 0.15, z, 1.25, 0.15, 0.04, ry, 0xc8201c, 0, a); D.box('farbe', x, y + h + 0.15, z + 0.0, 1.17, 0.095, 0.052, ry, 0xf3f1ea, 0, a); }
}
function ampel(D, x, z, ry) {   // Dreifach-Lichtsignal auf Mast (nach Foto WÜ Westerntor: gelbgrauer Kasten, schwarze Blenden)
	const y = ST.hy(x, z); D.cyl('farbe', x, y, z, 0.07, 0.07, 3.3, 8, 0x8a8e92); D.box('farbe', x, y + 3.2, z, 0.34, 1.0, 0.3, ry, 0xc9c4a4);
	for (const [k, f] of [[0, 0x6a1816], [1, 0x6a5a16], [2, 0x16502a]]) D.box('farbe', x + Math.sin(ry) * 0.17, y + 3.52 - k * 0.3, z + Math.cos(ry) * 0.17, 0.2, 0.2, 0.04, ry, f);
}
export function bahnuebergaenge(W, c, M, D) {
	if (!QUER) return; const hy = ST.hy;
	for (const q of QUER.quer) {
		if (q.hw === 'footway' || q.hw === 'cycleway') continue;
		const ar = q.ar, rx = Math.cos(ar), rz = Math.sin(ar), tx = Math.cos(q.at), tz = Math.sin(q.at), hw = q.breite / 2, haupt = q.hw === 'primary';
		// Fahrbahn: die Straße läuft durch, das Gleis liegt als Rillenschiene bündig darin (bauGleis in wernigerode_teile.js)
		// Andreaskreuze je Seite (rechts der Fahrtrichtung, 1,0 m neben der Fahrbahn, 4,2 m neben der Gleismitte)
		for (const s of [-1, 1]) { const px = q.x + rx * s * (hw + 1.1) + tx * 4.2 * (haupt ? -s : s), pz = q.z + rz * s * (hw + 1.1) + tz * 4.2 * (haupt ? -s : s); andreaskreuz(D, px, pz, Math.atan2(rx * s, rz * s)); }
		if (haupt) for (const s of [-1, 1]) ampel(D, q.x + rx * s * (hw + 1.0) + tx * 5.4, q.z + rz * s * (hw + 1.0) + tz * 5.4, Math.atan2(rx * s, rz * s) + PI * 0.5);
		else if (q.hw === 'service' && q.x > 4990 && q.x < 5010) { // Halbschranke am Westerntor-Bahnhof: Baum rot-weiß, hochgestellt, dunkler Staketenzaun am Gleis
			for (const s of [-1, 1]) { const bx = q.x + rx * s * (hw + 0.7) + tx * 3.6, bz = q.z + rz * s * (hw + 0.7) + tz * 3.6, y = hy(bx, bz); D.box('farbe', bx, y + 0.6, bz, 0.35, 1.2, 0.35, 0, 0x6a6d70); for (let k = 0; k < 5; k++) D.box('farbe', bx + rx * -s * (0.2 + k * 0.5) * 0.35, y + 1.2 + k * 0.52, bz + rz * -s * (0.2 + k * 0.5) * 0.35, 0.1, 0.5, 0.1, 0, k % 2 ? 0xf3f1ea : 0xc8201c); D.cyl('farbe', bx, y + 1.25, bz, 0.12, 0.12, 0.25, 8, 0xc8201c); }
			for (let k = -1; k <= 1; k += 2) for (let m = 0; m < 6; m++) { const fx = q.x + tx * 3.0 * k + rx * (hw + 1.6 + m * 0.4), fz = q.z + tz * 3.0 * k + rz * (hw + 1.6 + m * 0.4); D.box('farbe', fx, hy(fx, fz) + 0.55, fz, 0.07, 1.1, 0.07, 0, 0x25201c); }
		}
	}
}
