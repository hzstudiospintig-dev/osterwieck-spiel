// Bahnnetz (31.12.2026): Bahnsteige und Halte. Form und Ausstattung aus OSM (daten/strasse/bahnnetz.json "bahnsteige": Umriss, Belag, Dach, Bank, Licht, Mülleimer, Anzeige);
// Höhe 0,55 m über Gleisniveau (GESCHÄTZT: Regelhöhe der Strecken, im Datensatz keine Höhenangabe), Bahnsteigkante mit weißer Sicherheitslinie und Leitstreifen,
// Schild (weiße Schrift auf blauem Grund), Wetterschutz aus Glas, Lampen, Bänke. Fehlt ein Umriss (Haltepunkt ohne Bahnsteig in den Daten), wird ein 70-m-Bahnsteig neben dem Gleis gesetzt (geschätzt).
import * as THREE from 'three';
import { Netz, hex, rnd } from './welt_bahnnetz_form.js';

const BELAG = { paving_stones: 0x5c5955, concrete: 0x666460, asphalt: 0x38383a, compacted: 0x6a6251, paved: 0x5a5753, gravel: 0x6a6251 };
const HOEHE = 0.55;

const _tex = new Map();
export function schildTextur(name) {
	if (_tex.has(name)) return _tex.get(name);
	const k = document.createElement('canvas'); k.width = 512; k.height = 128; const x = k.getContext('2d');
	x.fillStyle = '#1b3f78'; x.fillRect(0, 0, 512, 128); x.strokeStyle = '#f4f4f0'; x.lineWidth = 4; x.strokeRect(6, 6, 500, 116);
	let fs = 62; x.font = `bold ${fs}px Arial, sans-serif`; while (x.measureText(name).width > 470 && fs > 20) { fs -= 3; x.font = `bold ${fs}px Arial, sans-serif`; }
	x.fillStyle = '#f4f4f0'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 256, 66);
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; _tex.set(name, t); return t;
}

const flaeche = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

// Umriss p = [x, z, x, z, …]; naechst(x, z) liefert { x, z, tx, tz, d } des nächsten Gleispunkts. Rückgabe { poly, top, n } oder null
export function bahnsteigForm(p, naechst, hy) {
	let P = []; for (let i = 0; i < p.length; i += 2) P.push([p[i], p[i + 1]]);
	if (P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 0.05) P.pop();
	if (P.length === 2 || P.length > 2 && !p.flaeche && false) return null;
	return P.length >= 3 ? P : null;
}

// Eine Bahnsteig-Gruppe als Gitter-Satz bauen (nicht als Generator: wenige hundert Dreiecke). o = { belag, dach, bank, licht, korb, name, anzeige, naechst, hy, breit }
export function bauBahnsteig(netz, lichtNetz, P, o) {
	const { hy, naechst } = o;
	if (flaeche(P) < 0) P = P.slice().reverse();
	const n = P.length, gr = P.map(q => hy(q[0], q[1]));
	const top = gr.reduce((a, b) => a + b, 0) / n + HOEHE, gmin = Math.min(...gr);
	const col = hex(BELAG[o.belag] || 0x5c5955), wand = hex(0x77746d);
	// Oberfläche
	const V = P.map(q => new THREE.Vector2(q[0], q[1]));
	for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(V, [])) netz.tri('beton', [P[a][0], top, P[a][1]], [P[c][0], top, P[c][1]], [P[b][0], top, P[b][1]], col);
	// Wände bis unter das Gelände; Kante: Seite am Gleis
	const kanten = [];
	for (let i = 0; i < n; i++) {
		const a = P[i], b = P[(i + 1) % n], ya = gr[i] - 0.25, yb = gr[(i + 1) % n] - 0.25;
		netz.quad('beton', [a[0], top, a[1]], [a[0], ya, a[1]], [b[0], yb, b[1]], [b[0], top, b[1]], wand);
		const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, q = naechst(mx, mz), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
		if (q && q.d < 3.6 && l > 2) kanten.push([a, b, l]);
	}
	// Kante: Kantenstein, weiße Linie 0,8 m hinter der Kante, Leitstreifen (nach innen: CCW-Umlauf → innen = links der Kante)
	for (const [a, b, l] of kanten) {
		const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, nx = -dz, nz = dx;      // nach innen (Umriss gegen den Uhrzeigersinn in x/z: Normale links)
		const streifen = (u0, u1, y, c, w = 1) => netz.quad('beton', [a[0] + nx * u0, y, a[1] + nz * u0], [b[0] + nx * u0, y, b[1] + nz * u0], [b[0] + nx * u1, y, b[1] + nz * u1], [a[0] + nx * u1, y, a[1] + nz * u1], c);
		const sgn = o.innenSeite ?? 1;
		streifen(0, 0.28 * sgn, top + 0.004, hex(0x6d6a64));
		streifen(0.3 * sgn, 0.42 * sgn, top + 0.005, hex(0xf0efe9));
		streifen(0.5 * sgn, 1.1 * sgn, top + 0.004, hex(0xb7b2a5));
	}
	// Ausstattung entlang der längsten Kante
	let L = 0, ia = 0; for (let i = 0; i < n; i++) { const l = Math.hypot(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1]); if (l > L) { L = l; ia = i; } }
	const a = P[ia], b = P[(ia + 1) % n]; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ix = -uz, iz = ux;
	// Breite quer: mittlerer Abstand der gegenüberliegenden Ecken
	let br = 0; for (const q of P) br = Math.max(br, Math.abs((q[0] - a[0]) * ix + (q[1] - a[1]) * iz)); br = Math.max(br, 1.5);
	const nahTrack = naechst(a[0] + ix * br * 0.5 + ux * L * 0.5, a[1] + iz * br * 0.5 + uz * L * 0.5);
	// Seite zum Gleis: Vorzeichen der Querachse, das zum Gleis zeigt
	const m0x = (P.reduce((s, q) => s + q[0], 0)) / n, m0z = (P.reduce((s, q) => s + q[1], 0)) / n, gq = naechst(m0x, m0z);
	let zug = 1; if (gq) zug = ((gq.x - m0x) * ix + (gq.z - m0z) * iz) >= 0 ? 1 : -1;     // +1: Gleis liegt auf der +i-Seite
	const am = (t, q) => [a[0] + ux * t + ix * q, a[1] + uz * t + iz * q];
	const hinten = -zug * Math.max(0.5, br / 2 - 0.9), mitte = 0;                          // Querlage der Ausstattung: zur Rückseite hin
	const lampen = [];
	if (o.licht) for (let t = 6; t < L - 3; t += 24) { const [x, z] = am(t, hinten); lampen.push([x + ix * 0.5 * zug, top + 4.6, z + iz * 0.5 * zug]); netz.box('stahl', x, top + 2.4, z, 0.04, 0.04, 2.4, 1, 0, hex(0x6c7075)); netz.box('stahl', x + ix * 0.3 * zug, top + 4.7, z + iz * 0.3 * zug, 0.4, 0.04, 0.03, ix, iz, hex(0x6c7075)); lichtNetz.box('l', x + ix * 0.5 * zug, top + 4.6, z + iz * 0.5 * zug, 0.18, 0.08, 0.04, ix, iz, [1, 1, 1]); }
	if (o.bank) for (let t = 10; t < L - 4; t += 22) { const [x, z] = am(t, hinten + zug * 0.2); netz.box('stahl', x, top + 0.46, z, 0.9, 0.22, 0.03, ux, uz, hex(0x7a5233)); netz.box('stahl', x - ix * 0.2 * zug, top + 0.8, z - iz * 0.2 * zug, 0.9, 0.03, 0.2, ux, uz, hex(0x7a5233)); for (const sg of [-1, 1]) netz.box('stahl', x + ux * sg * 0.8, top + 0.22, z + uz * sg * 0.8, 0.03, 0.2, 0.22, ux, uz, hex(0x3a3c3f)); }
	if (o.korb) { const [x, z] = am(L * 0.3, hinten + zug * 0.3); netz.box('stahl', x, top + 0.45, z, 0.22, 0.22, 0.45, 1, 0, hex(0x3d6b4a)); }
	if (o.dach && L > 8) {
		const [x, z] = am(L * 0.5, hinten), len = Math.min(8, L * 0.5), tief = 2.4, hh = 2.5, uA = ux, uB = uz;
		const klar = hex(0xa8c4cc);
		netz.box('stahl', x, top + hh + 0.1, z, len / 2 + 0.2, tief / 2 + 0.15, 0.06, uA, uB, hex(0x4f5459));           // Dach
		for (const sg of [-1, 1]) netz.box('stahl', x + uA * sg * len / 2, top + hh / 2, z + uB * sg * len / 2, 0.04, 0.04, hh / 2, 1, 0, hex(0x4f5459));
		netz.box('stahl', x - ix * zug * (tief / 2), top + hh / 2 - 0.2, z - iz * zug * (tief / 2), len / 2, 0.02, 1.0, uA, uB, klar);   // Rückwand Glas
		for (const sg of [-1, 1]) netz.box('stahl', x + uA * sg * len / 2, top + hh / 2 - 0.2, z + uB * sg * len / 2, 0.02, tief / 2, 1.0, uA, uB, klar);
		netz.box('stahl', x - ix * zug * (tief / 2 - 0.1), top + 0.5, z - iz * zug * (tief / 2 - 0.1), 1.2, 0.2, 0.03, uA, uB, hex(0x7a5233));    // Bank im Wetterschutz
	}
	// Schilder (zwei je Bahnsteig, an den Vierteln)
	const sch = [];
	if (o.name) for (const t of [L * 0.2, L * 0.8]) { const [x, z] = am(t, hinten + zug * 0.4); netz.box('stahl', x, top + 1.3, z, 0.04, 0.04, 1.3, 1, 0, hex(0x70757a)); sch.push({ x, y: top + 2.7, z, fx: -ix * zug, fz: -iz * zug, ux, uz, name: o.name }); }
	return { top, schilder: sch, poly: P, gmin, lampen };
}
