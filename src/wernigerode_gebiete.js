// Wernigerode (31.12.2026): gemeinsame Bausteine der Baugebiete – eigenes Höhenbild je Gebiet (exakt wie welt.hoehe auf geladener Kachel), Stufentabellen, Abstand zum Gebietskasten,
// Entsorgen von Gruppen, Zeitbudget für den Bau in Häppchen.
// Hintergrund: Der Bau hing früher an den geladenen Kacheln der Stadtmitte; wer an der Brauerei stand, sah nichts. Jetzt baut jedes Gebiet (daten/wernigerode_gebiete.json, erzeugt von
// werkzeug/wernigerode_hoehe.py) für sich, sobald man näher als seine Sichtweite (je Grafikstufe) kommt, und setzt seine Bauten auf das eigene Höhenbild.
import * as THREE from 'three';

export const K = 250, SCH = 2.5, NK = 101;
export const KLEIN = new Set(['minimal', 'niedrig']);
export const stufeName = welt => welt.letzteStufe?.name || 'mittel';
const nr = (i, j) => (i + 512) * 1024 + (j + 512);

// Höhenbild eines Gebiets: .bin = zlib(Kopf 5 × Int32 [nx, nz, ix0, iz0, 0] + Zweitdifferenzen als Int16 in zwei Bytestreifen); siehe werkzeug/wernigerode_hoehe.py
export const BILDER = [];   // alle Höhenbilder der Gebiete (geladene antworten)
export class HoeheBild {
	constructor(url) { this.url = url; this.zustand = 'leer'; this.h = null; BILDER.push(this); }
	async lade() {
		if (this.zustand !== 'leer') return; this.zustand = 'laedt';
		try {
			const a = await fetch(this.url); if (!a.ok) throw new Error(a.status);
			const roh = new Uint8Array(await new Response(a.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), kopf = new Int32Array(roh.buffer, roh.byteOffset, 5), nx = kopf[0], nz = kopf[1], n = nx * nz;
			const h = new Int32Array(n), lo = roh.subarray(20, 20 + n), hi = roh.subarray(20 + n, 20 + 2 * n);
			// zweimal aufsummieren: erst entlang z (Spalten), dann entlang x (Zeilen)
			for (let k = 0; k < n; k++) { let e = (hi[k] << 8) | lo[k]; if (e & 0x8000) e -= 0x10000; h[k] = e; }
			for (let r = 1; r < nz; r++) for (let c = 0, o = r * nx; c < nx; c++) h[o + c] += h[o - nx + c];
			for (let r = 0; r < nz; r++) for (let c = 1, o = r * nx; c < nx; c++) h[o + c] += h[o + c - 1];
			this.h = h; this.nx = nx; this.nz = nz; this.ix0 = kopf[2]; this.iz0 = kopf[3]; this.zustand = 'da';
		} catch (e) { this.zustand = 'fehlt'; console.warn('Höhenbild fehlt:', this.url, e.message); }
	}
	// null, wenn der Punkt außerhalb liegt (dann gilt welt.hoehe)
	hoehe(x, z) {
		if (this.zustand !== 'da') return null;
		const i = Math.floor(x / K), j = Math.floor(z / K), fx = Math.min((x - i * K) / SCH, NK - 1.001), fz = Math.min((z - j * K) / SCH, NK - 1.001);
		const a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, gx = i * 100 + a - this.ix0, gz = j * 100 + b - this.iz0, n = this.nx;
		if (gx < 0 || gz < 0 || gx + 1 >= n || gz + 1 >= this.nz) return null;
		const h = this.h, o = gz * n + gx;
		return ((h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + n] * (1 - u) + h[o + n + 1] * u) * v) / 100;
	}
	freigeben() { this.h = null; this.zustand = 'leer'; }
}
// Höhe wie die Welt sie kennt: geladene Kachel → welt.hoehe (aktuell, auch nach Glättungen im Spiel), sonst das Höhenbild, sonst das grobe Raster
export function hoeheVon(welt, bilder = BILDER) {
	return (x, z) => {
		const t = welt.kacheln?.get(nr(Math.floor(x / K), Math.floor(z / K)));
		if (t && t.zustand === 'da') return welt.hoehe(x, z);
		for (const b of bilder) { const y = b.hoehe(x, z); if (y !== null) return y; }
		return welt.hoehe(x, z);
	};
}
// Abstand eines Punktes zum Kasten [x0, z0, x1, z1] (0 innen)
export const abstandKasten = (x, z, b) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3]));
export const imKasten = (x, z, b, r = 0) => x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r;
// Gruppe samt Geometrien freigeben (Stoffe sind geteilt und bleiben)
export function entsorge(obj) {
	if (!obj) return; obj.removeFromParent?.();
	obj.traverse(o => { if (o.isMesh || o.isInstancedMesh) { o.geometry?.dispose?.(); if (o.dispose) o.dispose(); } });
}
// Zeitbudget je Bild für den Bau in Häppchen (Millisekunden); der Generator gibt nach jedem Teilschritt ab
export const BUDGET = { normal: 4, klein: 3 };
export function arbeite(gen, ms) {
	const t0 = performance.now(); let schritte = 0;
	for (;;) { const r = gen.next(); schritte++; if (r.done) return { fertig: true, ms: performance.now() - t0, schritte }; if (performance.now() - t0 > ms) return { fertig: false, ms: performance.now() - t0, schritte }; }
}
// Stufenwechsel melden: erste Anfrage mit neuem Namen erhöht den Zähler, jedes Gebiet prüft seinen eigenen Stand
let STUFE = null, ZAEHLER = 0;
export function stufenZaehler(welt) { const n = stufeName(welt); if (STUFE !== null && n !== STUFE) ZAEHLER++; STUFE = n; return ZAEHLER; }
// Nacht: 0..1 aus dem Laternenlicht der Welt
export const nachtWert = (welt, opt) => Math.min(1, Math.max(0, ((welt.S?.laterne?.emissiveIntensity ?? opt?.nachtWert ?? 0) - 0.4) / 1.2));
