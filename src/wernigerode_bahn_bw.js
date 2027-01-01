// Wernigerode, Paket „bahn“ (31.12.2026): HSB-Lokeinsatzstelle (Bahnbetriebswerk) am Hauptbahnhof – neu nach Fotos, ersetzt betriebswerk() aus wernigerode_bahn_hsb.js.
// Fotos (Commons, nur angesehen): „Lokeinsatzstelle Wernigerode 2022-05-23 1–4“, „… mit Drehscheibe“, „… Bekohlung“, „Wernigerode Betriebshof“, „Wernigerode depot I–IV“, „depot loading coal“,
// „HSB Wernigerode shed (9316025404/-494)“, „HSB Lokeinsatzstelle Wernigerode“, „J27 254 Drehscheibe“, „WR HSB Drehscheibe“, „WR HSB Lokleitung“, „J39 841/J27 260 Est Wernigerode“,
// „Raupendrehkrane Bw Wernigerode 09.06.12“, „99 5906 Bw Wernigerode (bw2)“. Luftbild: Lage von Drehscheibe, Schuppen, Kohlenbansen. Lage der Teile nach OSM und LoD2 (0003PALC Lokschuppen, 0003PALD Hütte, 0003PAPp Stellwerk).
// Was ich NICHT nach Foto weiß: Innenleben des Schuppens, Maße der Schlackegrube (geschätzt), Lage der Abstellfahrzeuge (nach Luftbild, wechseln im Betrieb).
// WICHTIG: 0003Qflb / 0003Qfic / 0003Qfl9 / 0003Qflc (heißen in daten/wernigerode.json „HSB Lokschuppen“) sind im Luftbild gewöhnliche Wohn-/Geschäftshäuser südlich der Bahnhofstraße (rote Ziegeldächer)
// → hier als Häuser gebaut (hausBauen), nicht als Hallen.
import * as THREE from 'three';
import { strebe } from './brocken_teile.js';
import { SamA, schildQuad } from './wernigerode_bahn_stoffe.js';
import { BW_STELLWERK } from './wernigerode_bahn_daten.js';
import { ST, komplex, fensterReihen, ohneUeberlapp, waendeRing, rechteck, imPoly2, zuWelt, kastenU, wandLicht, pfuetze, laterneStab, bank, bahnsteig } from './wernigerode_bahn_bau.js';
import { gleisLinien, nahPunkt, stelleLok, stelleWagen } from './wernigerode_bahn_hsb.js';
import { lodHaus } from './wernigerode_bahn_lod.js';

const PI = Math.PI, G = 180 / PI;
export const BW_IDS = ['0003PALC', '0003PALD', '0003PAPp', '0003Qflb', '0003Qfic', '0003Qfl9', '0003Qflc'];
export const WT_IDS = ['0003Qfgj', '0003Qfgo', '0003Qfgn', '0003Qfgp', '00071UDy', '00071UDT', '0003Qfgl'];
export const DREH = { x: 5436.0, z: 14156.2, r: 6.45 };
let BRUECKE = null;

// gewöhnliche Haus-Hülle aus LoD2: Putz, rote Ziegel, Fensterreihen, Haustür (für Häuser, die fälschlich als Hallen galten)
function hausBauen(W, M, D, b, farbe) {
	komplex(M, D, b, { dach: 'dachRot', dachFarbe: 0xe8d4c8, flach: 'kies', flachFarbe: 0x77746d, traufe: 0x7c7f82, first: 0x6a3a2c,
		wand: I => ({ zonen: [[Infinity, 'putzGlatt', farbe]], fuss: 1.2, basis: I.g, sockel: I.boden ? { h: 0.5, stoff: 'sandstein', farbe: 0xb8b0a0, vor: 0.05 } : null, gesims: { h: 0.3, stoff: 'farbe', farbe: 0xcfc8b8, vor: 0.14 },
			oeff: J => { const o = []; if (I.boden && J.L > 7) { const um = (J.umin + J.umax) / 2; o.push({ u0: um - 0.55, y0: J.ymin + 0.004, w: 1.1, h: 2.15, art: 'tuer', tuer: 0x4a2f22, glasOben: true, tiefe: 0.3, rahmen: 0xe9e6dc, sturz: 0xcfc8b8 }); }
				return ohneUeberlapp(o.concat(fensterReihen(J, { etage: 3.1, bruestung: 1.0, w: 1.15, h: 1.5, abstand: 2.7, rand: 1.2, obenFrei: 0.7, rahmen: 0xe9e6dc, kreuz: 1, tiefe: 0.26, bankFarbe: 0xc9c1ae, dunkel: 0.45 }))); } }) });
	for (const f of b.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben });
}
const aussenNormale = (ring, i) => { const A = ring[i], B = ring[(i + 1) % ring.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = -(B[1] - A[1]) / L, nz = (B[0] - A[0]) / L, mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2, fl = ring.flat(); return imPoly2(mx + nx * 0.4, mz + nz * 0.4, fl) ? [-nx, -nz] : [nx, nz]; };

// ---------- Fahrzeugteile ----------
function dieselLok(D, x, z, dx, dz) {   // V 100 (199 861) nach „199 861-6 depot Wernigerode“: rot, cremefarbenes Band, Führerhaus an beiden Enden, schwarzer Rahmen
	const l = Math.hypot(dx, dz) || 1, ry = Math.atan2(dx / l, dz / l), c = Math.cos(ry), s = Math.sin(ry), h0 = ST.hy(x, z) + 0.34, P = (a, b) => [x + c * a + s * b, z - s * a + c * b];
	const bx = (a, y, b, w, h, d, f, st = 'farbe') => { const p = P(a, b); D.box(st, p[0], h0 + y, p[1], w, h, d, ry, f); };
	bx(0, 0.9, 0, 2.3, 0.5, 11.0, 0x1b1c1e); bx(0, 1.6, 0, 2.5, 1.0, 10.8, 0xa3231e); bx(0, 2.14, 0, 2.52, 0.14, 10.8, 0xd9d0a8); bx(0, 2.62, 0, 2.5, 0.9, 10.8, 0xa3231e);
	bx(0, 3.25, 0, 2.1, 0.2, 10.4, 0x6a6e72); for (const e of [-1, 1]) { bx(0, 2.3, e * 4.5, 2.5, 1.9, 1.5, 0xa3231e); bx(0, 2.6, e * 5.3, 2.0, 0.7, 0.05, 0x1f2a33, 'glasC'); bx(0, 1.0, e * 5.5, 2.0, 0.3, 0.12, 0x303236); }
	for (const sg of [-1, 1]) for (const b of [-3.4, 3.4]) { const p = P(sg * 0.8, b); D.cyl('farbe', p[0], h0 - 0.05, p[1], 0.38, 0.38, 0.3, 10, 0x1a1a1c, false, 0, 0, PI / 2); }
}
// Raupendrehkran (blau): nach „Raupendrehkrane Bw Wernigerode“ / „Lokeinsatzstelle … Bekohlung“
function kran(D, x, z, ry, ausleger, hebt) {
	const h0 = ST.hy(x, z), c = Math.cos(ry), s = Math.sin(ry), P = (a, y, b) => [x + c * a + s * b, h0 + y, z - s * a + c * b], BL = 0x2b6bb4, DK = 0x26272a;
	const bx = (a, y, b, w, h, d, f) => { const p = P(a, y, b); D.box('farbe', p[0], p[1], p[2], w, h, d, ry, f); };
	for (const sg of [-1, 1]) bx(sg * 1.05, 0.35, 0, 0.75, 0.7, 3.6, DK);                  // Raupen
	bx(0, 0.95, 0, 2.2, 0.5, 2.6, 0x1b1c1e); bx(0.1, 1.9, -0.2, 1.7, 1.5, 2.0, BL); bx(0.1, 2.8, 0.7, 1.5, 0.5, 0.8, BL); bx(-0.6, 2.2, -1.8, 1.1, 1.0, 0.9, DK);      // Oberwagen, Haube, Gegengewicht
	bx(0.1, 2.35, -1.15, 1.4, 1.1, 0.06, 0x1f2a33);                                       // Fenster
	const a0 = P(0.5, 2.9, 0.2), a1 = P(0.5, 2.9 + ausleger * 0.78, 0.2 + ausleger * 0.62), b0 = P(-0.1, 2.9, 0.2), b1 = P(-0.1, 2.9 + ausleger * 0.78, 0.2 + ausleger * 0.62);
	strebe(D, 'farbe', a0, a1, 0.07, 6, BL); strebe(D, 'farbe', b0, b1, 0.07, 6, BL); for (let k = 1; k < 6; k++) { const t = k / 6, u = [a0[0] + (a1[0] - a0[0]) * t, a0[1] + (a1[1] - a0[1]) * t, a0[2] + (a1[2] - a0[2]) * t], v = [b0[0] + (b1[0] - b0[0]) * t, b0[1] + (b1[1] - b0[1]) * t, b0[2] + (b1[2] - b0[2]) * t]; strebe(D, 'farbe', u, v, 0.03, 5, BL); }
	const kopf = [(a1[0] + b1[0]) / 2, a1[1], (a1[2] + b1[2]) / 2], greif = [kopf[0] + c * 0.1, kopf[1] - hebt, kopf[2] - s * 0.1 + 0.0]; strebe(D, 'farbe', kopf, greif, 0.012, 4, 0x1a1a1c); D.box('farbe', greif[0], greif[1] - 0.35, greif[2], 1.1, 0.7, 1.1, ry, 0x2a2b2e);
}
// Gitterturm mit Wasserbehälter (nach „Wernigerode depot I/IV“: schlanker Stahlgitterturm, Umlauf mit Geländer, kleiner Behälter/Haus oben)
function gitterTurm(D, x, z, h, behaelter) {
	const b = ST.hy(x, z), n = 4;
	for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) strebe(D, 'farbe', [x + a * 1.1, b, z + c * 1.1], [x + a * 0.8, b + h, z + c * 0.8], 0.07, 6, 0x303336);
	for (let k = 0; k < n; k++) { const y1 = b + k * h / n, y2 = b + (k + 1) * h / n, w1 = 1.1 - k * 0.075, w2 = 1.1 - (k + 1) * 0.075; for (const [p, q] of [[[-w1, -w1], [w2, -w2]], [[w1, -w1], [-w2, -w2]], [[-w1, w1], [w2, w2]], [[w1, w1], [-w2, w2]]]) strebe(D, 'farbe', [x + p[0], y1, z + p[1]], [x + q[0], y2, z + q[1]], 0.035, 5, 0x303336); }
	D.box('farbe', x, b + h + 0.05, z, 2.8, 0.12, 2.8, 0, 0x3a3d40); for (const [a, c, l, d] of [[0, 1, 2.8, 0.05], [0, -1, 2.8, 0.05], [1, 0, 0.05, 2.8], [-1, 0, 0.05, 2.8]]) { D.box('farbe', x + a * 1.4, b + h + 0.6, z + c * 1.4, l, 0.05, d, 0, 0xd0cfc6); D.box('farbe', x + a * 1.4, b + h + 0.25, z + c * 1.4, l, 0.04, d, 0, 0xd0cfc6); }
	if (behaelter) { D.cyl('farbe', x, b + h + 0.12, z, 1.1, 1.1, 1.8, 12, 0x6c7176); D.cyl('farbe', x, b + h + 1.92, z, 1.1, 0.2, 0.5, 12, 0x4a4d52); }
	else { D.box('farbe', x, b + h + 0.9, z, 1.6, 1.6, 1.6, 0.4, 0x6a5a4a); D.cyl('farbe', x, b + h + 1.7, z, 1.2, 0.0, 0.8, 8, 0x3a3d40); }
}
// Mast mit Flutlicht (Gittermast, dünn) wie auf den Fotos hinter dem Stellwerk
function lichtMast(D, x, z, h) {
	const b = ST.hy(x, z); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) strebe(D, 'farbe', [x + a * 0.5, b, z + c * 0.5], [x + a * 0.22, b + h, z + c * 0.22], 0.045, 5, 0x6a6e72);
	for (let k = 1; k < 9; k++) { const y = b + k * h / 9, w = 0.5 - 0.28 * k / 9; D.box('farbe', x, y, z, w * 2, 0.04, 0.04, 0, 0x6a6e72); D.box('farbe', x, y, z, 0.04, 0.04, w * 2, 0, 0x6a6e72); }
	for (const sg of [-1, 1]) { D.box('farbe', x + sg * 0.5, b + h + 0.1, z, 0.6, 0.35, 0.3, 0, 0x303336); D.box('lampeA', x + sg * 0.5, b + h - 0.1, z, 0.5, 0.04, 0.26, 0, 0xffffff); }
	pfuetze(D, x, z, 10, 0.2);
}

export function lokeinsatzstelle(W, c, M, D) {
	const S = ST.S, hy = ST.hy, gleise = gleisLinien(W), sperr = b => { for (const f of b.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben }); };
	const { x: cx, z: cz, r } = DREH, id = k => W.d.bauten.find(q => q.id === k) || lodHaus(k);
	// ---- (0) die vier Wohn-/Geschäftshäuser mit falschem Namen „HSB Lokschuppen“ ----
	for (const [k, f] of [['0003Qflb', 0xe6dccb], ['0003Qfic', 0xdcd2c0], ['0003Qfl9', 0xe4d9c2], ['0003Qflc', 0xd8cdb8]]) { const b = id(k); if (b) hausBauen(W, M, D, b, f); }
	// ---- (1) Lokschuppen 0003PALC: drei Hallentore zur Drehscheibe, Beton hell, Oberteil verrußt, Flachdach mit Schornsteinen ----
	const sh = id('0003PALC');
	if (sh) {
		const g = sh.g, ring = sh.f.filter(f => f.length >= 8).sort((a, b) => b.length - a.length)[0], pts = []; for (let i = 0; i < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]); if (Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.1) pts.pop();
		const hoehe = sh.oben - g, ymax = g + Math.min(hoehe, 7.0);
		let fa = 0, best = -9; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, n = aussenNormale(pts, i), dl = Math.hypot(cx - mx, cz - mz) || 1, d = (n[0] * (cx - mx) + n[1] * (cz - mz)) / dl * Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > best) { best = d; fa = i; } });
		waendeRing(M, D, pts, g, ymax, (i, L, k) => ({ zonen: [[5.2, 'betonHell', 0xffffff], [Infinity, 'betonHell', 0x6c6a66]], fuss: 1.2, basis: g, gesims: { h: 0.35, stoff: 'farbe', farbe: 0x2b2c2f, vor: 0.5 }, sockel: { h: 0.5, stoff: 'betonHell', farbe: 0x8a8880, vor: 0.05 },
			oeff: J => { const o = [];
				if (i === fa) { const n = Math.max(1, Math.floor((J.L - 1.6) / 7.0)), bw = 4.6, ab = n > 1 ? (J.L - 2.4 - bw) / (n - 1) : 0; for (let t = 0; t < n; t++) o.push({ u0: J.umin + (n > 1 ? 1.2 + t * ab : (J.L - bw) / 2), y0: J.ymin + 0.004, w: bw, h: 5.0, art: 'durchgang', kein: 'boden', tiefe: 0.6 }); }
				else if (J.L > 4) { const nb = Math.floor((J.L - 1.2) / 2.8); for (let q = 0; q < nb; q++) o.push({ u0: J.umin + (J.L - nb * 2.8) / 2 + q * 2.8 + 0.4, y0: J.ymax - 2.2, w: 2.0, h: 0.9, tiefe: 0.18, rahmen: 0x6b6e72, kreuz: 2, bank: false, dunkel: 0.6 }); }
				return ohneUeberlapp(o); } }), { dach: 'kies', dachFarbe: 0x77746d });
		// dunkler Innenraum hinter den Toren (Rückwand), Dachkante, Schornsteine
		const nf = aussenNormale(pts, fa), A = pts[fa], B = pts[(fa + 1) % pts.length], mx = (A[0] + B[0]) / 2 - nf[0] * 1.2, mz = (A[1] + B[1]) / 2 - nf[1] * 1.2, Lf = Math.hypot(B[0] - A[0], B[1] - A[1]);
		D.box('farbe', mx, g + 2.6, mz, Lf - 0.6, 5.0, 0.1, Math.atan2(nf[0], nf[1]), 0x0e0f10);
		let cxm = 0, czm = 0; for (const p of pts) { cxm += p[0]; czm += p[1]; } cxm /= pts.length; czm /= pts.length;
		for (const [dx, dz] of [[-2.2, 0.8], [2.8, -1.6]]) { M.cyl('farbe', cxm + dx, ymax, czm + dz, 0.38, 0.38, 2.4, 10, 0x5a5c60); M.cyl('farbe', cxm + dx, ymax + 2.4, czm + dz, 0.5, 0.4, 0.22, 10, 0x2a2b2e); }
		M.box('farbe', cxm, ymax + 0.35, czm, 4.2, 0.7, 6.0, Math.atan2(nf[0], nf[1]) + 0, 0x6a6c70);   // Oberlichtaufbau
		for (const f of sh.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: sh.oben, top: sh.oben });
	}
	// ---- (2) Hütte 0003PALD: cremeweißer Putz, niedriges Walmdach (nach „WR HSB Lokleitung“ / „Lokeinsatzstelle …“) ----
	const hu = id('0003PALD');
	if (hu) { komplex(M, D, hu, { dach: 'dachMatt', dachFarbe: 0xc8bcb0, flach: 'kies', flachFarbe: 0x6c6a66, traufe: 0x6a6d70,
		wand: I => ({ zonen: [[Infinity, 'putzGlatt', 0xe9e0c8]], fuss: 1.0, basis: I.g, sockel: { h: 0.4, stoff: 'betonHell', farbe: 0xaaa699, vor: 0.04 }, oeff: J => J.L > 3 ? ohneUeberlapp([{ u0: J.umin + 1.0, y0: J.ymin + 1.0, w: 1.0, h: 0.9, rahmen: 0xe9e6dc, kreuz: 1, tiefe: 0.2, dunkel: 0.5, bank: false }, { u0: J.umax - 2.2, y0: J.ymin + 1.0, w: 1.0, h: 0.9, rahmen: 0xe9e6dc, kreuz: 1, tiefe: 0.2, dunkel: 0.5, bank: false }, { u0: J.umin + J.L / 2 - 0.5, y0: J.ymin + 0.004, w: 1.0, h: 2.0, art: 'tuer', tuer: 0x6b4a34, tiefe: 0.25, rahmen: 0xe9e6dc }]) : [] }) }); sperr(hu); }
	// ---- (3) Stellwerk 0003PAPp (Backstein, Fensterband oben, Vordach, Uhr, HSB-Schild, Schriftzug WERNIGERODE) ----
	{ const b = BW_STELLWERK, R = rechteck(b.f[0]);
		komplex(M, D, b, { dach: 'zink', flach: 'kies', flachFarbe: 0x6c6a66,
			wand: I => { const turm = I.ymax - I.g > 8, zumDreh = (() => { let x = 0, z = 0; for (const p of I.P) { x += p[0]; z += p[2]; } x /= I.P.length; z /= I.P.length; return I.n[0] * (cx - x) + I.n[2] * (cz - z) > 0; })();
				return { zonen: [[Infinity, 'backstein', 0xffffff]], fuss: 1.2, basis: I.g, sockel: I.boden ? { h: 0.5, stoff: 'betonHell', farbe: 0xa09a8c, vor: 0.06 } : null, gesims: { h: 0.25, stoff: 'farbe', farbe: 0x6c6a66, vor: 0.12 },
					oeff: J => { const o = [], um = (J.umin + J.umax) / 2;
						if (turm && J.L > 5) {   // Fensterband oben (Foto: Brüstung mintgrau, Glas darüber), unten zwei Fensterachsen
							o.push({ u0: J.umin + 0.6, y0: J.ymax - 3.1, w: J.L - 1.2, h: 2.0, tiefe: 0.35, rahmen: 0x4a4d50, kreuz: Math.max(2, Math.round(J.L / 1.5)), bank: false, dunkel: 0.2, glas: 'glasA' });
							const nF = Math.floor((J.L - 1.5) / 2.1); for (let k = 0; k < Math.min(2, nF); k++) o.push({ u0: J.umin + 1.4 + k * 2.2, y0: J.ymin + 3.1, w: 1.0, h: 1.4, rahmen: 0xe0ddd2, kreuz: 1, tiefe: 0.28, dunkel: 0.4 });
							if (I.boden) o.push({ u0: um - 0.55, y0: J.ymin + 0.004, w: 1.1, h: 2.15, art: 'tuer', tuer: 0xb4693a, tiefe: 0.3, rahmen: 0x6b2a1e, sturz: 0x8a867c });
							if (zumDreh) { schildQuad(D, 'schildHSBw', ...zuWelt(J.A, J.umax - 1.9, J.ymax - 4.4, 0.08), Math.atan2(J.A.nx, J.A.nz), 2.6, 0.65); schildQuad(D, 'schildBw', ...zuWelt(J.A, J.umin + 3.6, J.ymax - 4.7, 0.08), Math.atan2(J.A.nx, J.A.nz), 2.8, 0.42);
								const m = zuWelt(J.A, J.umin + 1.8, J.ymax - 5.1, 0.08), ry = Math.atan2(J.A.nx, J.A.nz); void m; D.geo('uhr', new THREE.CircleGeometry(0.55, 28), new THREE.Matrix4().compose(new THREE.Vector3(...zuWelt(J.A, J.umin + 1.3, J.ymax - 6.6, 0.07)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1)), 0xffffff);
								if (I.boden) kastenU(D, J.A, 'farbe', um - 1.1, um + 1.1, J.ymin + 2.5, J.ymin + 2.62, 0, 1.2, 0x55585c); }
						} else if (J.L > 3) o.push(...fensterReihen(J, { etage: 3, bruestung: 1.2, w: 0.95, h: 1.3, abstand: 2.4, rand: 0.9, obenFrei: 0.5, rahmen: 0xe0ddd2, kreuz: 1, tiefe: 0.3, dunkel: 0.5 }));
						return ohneUeberlapp(o); } }; },
			extras: (M2, D2) => { const top = b.g + 9.2, dach = R.a + 0.9, dachB = R.b + 0.9; M2.box('farbe', R.x, top + 0.14, R.z, dach, 0.28, dachB, -R.ang, 0x4a4c50); M2.box('farbe', R.x, top + 0.32, R.z, dach - 0.2, 0.08, dachB - 0.2, -R.ang, 0x6a6b6c);
				for (const [a, bb, hh] of [[0.3, 0.2, 3.2], [-0.8, -0.5, 2.0]]) { const p = [R.x + R.c * a - R.s * bb, R.z + R.s * a + R.c * bb]; D2.cyl('farbe', p[0], top + 0.5, p[1], 0.03, 0.03, hh, 5, 0x9a9ea2); } } });
		sperr(b); }
	// ---- (4) Drehscheibe: Grube (dunkel), Betonrand, Rundgeländer um die Grube, drehende Brücke mit Geländer und Steuerhaus (aus Date.now) ----
	{ const y0 = hy(cx, cz) + 0.02;
		M.cyl('farbe2', cx, y0 + 0.02, cz, r, r, 0.04, 36, 0x17181a, false);                                   // dunkle Grube (Oberfläche auf Geländehöhe)
		M.cyl('farbe2', cx, y0 + 0.01, cz, r + 0.62, r + 0.62, 0.02, 36, 0x4a4743, true);                      // Schlacke-Umgebung
		const ring = []; for (let i = 0; i < 36; i++) { const a = i / 36 * PI * 2; ring.push([cx + Math.cos(a) * (r + 0.12), cz + Math.sin(a) * (r + 0.12)]); }
		for (let i = 0; i < 36; i++) { const A = ring[i], B = ring[(i + 1) % 36]; M.box('betonHell', (A[0] + B[0]) / 2, y0 + 0.14, (A[1] + B[1]) / 2, Math.hypot(B[0] - A[0], B[1] - A[1]) + 0.02, 0.3, 0.3, Math.atan2(-(B[1] - A[1]), B[0] - A[0]), 0xb0aea6); }
		// Geländer (Rohr, hellgrau) mit Lücken an den Gleiseinfahrten
		const eintritt = a => gleise.some(gl => { for (let k = 0; k < gl.length - 1; k++) { const px = gl[k][0], pz = gl[k][1]; if (Math.abs(Math.hypot(px - cx, pz - cz) - (r + 0.4)) < 1.2 && Math.abs(((Math.atan2(pz - cz, px - cx) - a + PI * 3) % (PI * 2)) - PI) < 0.16) return true; } return false; });
		for (let i = 0; i < 48; i++) { const a = i / 48 * PI * 2; if (eintritt(a)) continue; const x = cx + Math.cos(a) * (r + 0.5), z = cz + Math.sin(a) * (r + 0.5), h = hy(x, z); D.cyl('farbe', x, h, z, 0.03, 0.03, 1.0, 5, 0xc4c6c0); D.box('farbe', x, h + 0.98, z, 2 * PI * (r + 0.5) / 48 + 0.02, 0.04, 0.04, -a + PI / 2, 0xc4c6c0); D.box('farbe', x, h + 0.55, z, 2 * PI * (r + 0.5) / 48 + 0.02, 0.03, 0.03, -a + PI / 2, 0xc4c6c0); }
		// Brücke (eigene Gruppe, dreht sich: für alle Mitspieler gleich nach Date.now)
		const B = new SamA(S), L = 2 * r - 0.3, bx = (a, y, b, w, h, d, f, st = 'farbe') => B.box(st, a, y, b, w, h, d, 0, f);
		bx(0, 0.28, 0, L, 0.4, 1.9, 0x4a4d50); bx(0, 0.52, 0, L, 0.1, 1.5, 0x3a3c3f);
		for (const sg of [-1, 1]) { B.box('farbe', 0, 0.62 + 0.0, sg * 0.5, L - 0.2, 0.1, 0.07, 0, 0x6a5f55); }
		for (let k = -5; k <= 5; k++) B.box('farbe', k * 1.2, 0.46, 0, 0.18, 0.06, 1.5, 0, 0x5a4a3a);
		for (const sg of [-1, 1]) { B.box('farbe', 0, 1.1, sg * 0.95, L - 0.4, 0.04, 0.04, 0, 0xd0cfc6); B.box('farbe', 0, 0.82, sg * 0.95, L - 0.4, 0.04, 0.04, 0, 0xd0cfc6); for (let k = -5; k <= 5; k++) B.box('farbe', k * 1.2, 0.7, sg * 0.95, 0.04, 0.8, 0.04, 0, 0xd0cfc6); }
		bx(r * 0.5, 1.3, 1.35, 1.5, 1.5, 1.3, 0x7a7e82); bx(r * 0.5, 2.1, 1.35, 1.7, 0.1, 1.5, 0x2b2d30); bx(r * 0.5, 1.5, 0.69, 1.2, 0.7, 0.04, 0x1f2a33, 'glasC'); bx(r * 0.5 - 0.76, 1.5, 1.35, 0.04, 0.7, 1.0, 0x1f2a33, 'glasC');
		bx(r * 0.5, 0.3, 0.9, 0.9, 0.4, 0.5, 0x56595c);
		BRUECKE = B.gruppe('bahn-drehbruecke'); BRUECKE.position.set(cx, y0 + 0.1, cz); c.nah.add(BRUECKE);
		W.sperren.kreis(cx, cz, r + 0.8, { haus: true, oben: y0 + 1.2, top: y0 + 1.2 });
		// Schlackegrube (Rost an der Schuppenzufahrt): Betongrube zwischen den Schienen
		const gl = gleise.find(g => g.some(p => Math.hypot(p[0] - 5462, p[1] - 14135) < 4));
		if (gl) { const q = nahPunkt(gl, 5460, 14137), ex = q.dx, ez = q.dz, ry = Math.atan2(-ez, ex); M.box('schlackeT', q.x, hy(q.x, q.z) + 0.03, q.z, 12, 0.04, 0.8, ry, 0xffffff); for (const sg of [-1, 1]) M.box('betonHell', q.x - ez * sg * 0.45, hy(q.x, q.z) + 0.09, q.z + ex * sg * 0.45, 12, 0.14, 0.1, ry, 0x9a988f); }
		// gelbe „W“-Tafeln und Weichenlaternen (Fotos: gelbes Schild mit W an Eisenmast)
		for (const [x, z, a] of [[5429.5, 14165.5, 0.5], [5446.5, 14146.5, -2.6]]) { const h = hy(x, z); D.cyl('farbe', x, h, z, 0.04, 0.04, 1.9, 6, 0x303336); D.box('farbe', x, h + 2.05, z, 0.42, 0.42, 0.04, a, 0xe8c421); D.box('farbe', x, h + 2.05, z, 0.28, 0.28, 0.05, a, 0x16171a); D.box('farbe', x, h + 2.05, z, 0.06, 0.28, 0.06, a, 0xe8c421); }
	}
	// ---- (5) Bekohlung: Bansen aus Holzbohlen, Kohlehaufen, zwei blaue Raupendrehkrane, Betonplatte ----
	{ const bx0 = 5354.5, bz0 = 14222, th = 0.52, ex = [Math.cos(th), Math.sin(th)], q = [-Math.sin(th), Math.cos(th)], pt = (u, v) => [bx0 + ex[0] * u + q[0] * v, bz0 + ex[1] * u + q[1] * v];
		const slab = pt(0, 0); M.box('betonHell', slab[0], hy(slab[0], slab[1]) + 0.04, slab[1], 34, 0.08, 15, -th, 0x6e6c68);
		// Kohlenbansen: lange Kiste (Bohlenwand braun) mit Kohle, parallel zum Gleis
		for (const [u0, u1, v0] of [[-14, 14, 3.0]]) { const a = pt((u0 + u1) / 2, v0), L = u1 - u0, h = hy(a[0], a[1]);
			M.box('brett', a[0], h + 0.55, a[1], L, 1.1, 0.12, -th, 0xb09070); const bb = pt((u0 + u1) / 2, v0 - 3.6); M.box('brett', bb[0], h + 0.55, bb[1], L, 1.1, 0.12, -th, 0xb09070);
			for (const e of [u0, u1]) { const m = pt(e, v0 - 1.8); M.box('brett', m[0], h + 0.55, m[1], 0.12, 1.1, 3.6, -th, 0xb09070); }
			const kk = pt((u0 + u1) / 2, v0 - 1.8); M.box('kohleT', kk[0], h + 0.7, kk[1], L - 0.3, 1.0, 3.45, -th, 0xffffff); }
		for (const [u, v, rr] of [[-10, -1.5, 2.6], [-3, -2.5, 3.1], [5, -1.0, 2.2], [11, -2.8, 2.7]]) { const p = pt(u, v); D.kugel('kohleT', p[0], hy(p[0], p[1]) + 0.1, p[1], rr, 10, 0xffffff, 0.5); }
		const k1 = pt(-5, 8.2), k2 = pt(8, 7.4); kran(D, k1[0], k1[1], -th + PI / 2 * 0 + 0.3, 9.0, 4.4); kran(D, k2[0], k2[1], -th - 0.2, 8.0, 5.8);
		W.sperren.kreis(k1[0], k1[1], 2.0, { haus: true, oben: hy(k1[0], k1[1]) + 3, top: hy(k1[0], k1[1]) + 3 }); W.sperren.kreis(k2[0], k2[1], 2.0, { haus: true, oben: hy(k2[0], k2[1]) + 3, top: hy(k2[0], k2[1]) + 3 });
		// Wasserturm als Gitterturm mit Behälter (nach Fotos „depot I/IV“) und schlanker Lichtmast
		const gt = [5377.4, 14207.6]; /* Luftbild; vorher mitten auf dem Gleis nach Steinerne Renne */ gitterTurm(D, gt[0], gt[1], 9.5, true); W.sperren.kreis(gt[0], gt[1], 1.6, { haus: true, oben: hy(gt[0], gt[1]) + 9.5, top: hy(gt[0], gt[1]) + 9.5 });
		const lm = pt(-16, 5.5); lichtMast(D, lm[0], lm[1], 16.0); const lm2 = [5407, 14192]; lichtMast(D, lm2[0], lm2[1], 14.0);
	}
	// ---- (6) Wasserkran am Lokgleis (Standrohr mit Schwenkarm), schlicht nach Foto „Wernigerode depot II/III“ ----
	{ const poly = gleise.find(g => g.length > 8 && g.some(p => Math.hypot(p[0] - 5389, p[1] - 14217) < 6)) || gleise[0], q = nahPunkt(poly, 5379, 14228), sx = -q.dz, sz = q.dx, sg = ((5379 - q.x) * sx + (14228 - q.z) * sz) > 0 ? 1 : -1, x = q.x + sx * sg * 2.45, z = q.z + sz * sg * 2.45, y = hy(x, z);
		D.cyl('farbe', x, y, z, 0.2, 0.15, 4.2, 10, 0x2b2d30); D.cyl('farbe', x, y, z, 0.38, 0.38, 0.3, 10, 0x2b2d30); D.box('farbe', x - sx * sg * 1.1, y + 4.2, z - sz * sg * 1.1, 0.14, 0.14, 2.3, Math.atan2(-sx * sg, -sz * sg), 0x2b2d30); D.cyl('farbe', x - sx * sg * 2.2, y + 3.0, z - sz * sg * 2.2, 0.1, 0.1, 1.2, 8, 0x2b2d30); }
	// ---- (7) abgestellte Fahrzeuge (nach Luftbild und Fotos; stehen auf den Gleisen) ----
	const aufGleis = (x, z) => { let best = null, bd = 1e9; for (const g of gleise) { if (g.length < 2) continue; const q = nahPunkt(g, x, z); if (q && q.d < bd) { bd = q.d; best = q; } } return bd < 6 ? best : null; };
	const lokSpots = [[5459, 14131, 0], [5452, 14139, 0], [5404, 14196, 1], [5361, 14217, 2]], d = [];
	for (const [x, z, art] of lokSpots) { const q = aufGleis(x, z); if (!q) continue; const dir = q.dx * 0.7 + q.dz * -0.7 > 0 ? 1 : -1; if (art !== 1) { const t = stelleLok(D, q.x, q.z, q.dx * dir, q.dz * dir); if (t) d.push(t); } else dieselLok(D, q.x, q.z, q.dx, q.dz); }
	for (const t of d.slice(0, 3)) ST.dampf.push({ x: t.schlot[0], y: t.schlot[1], z: t.schlot[2], s: 0 });   // Heizdampf der abgestellten Loks (aus Date.now bewegt)
	for (const [x, z, n] of [[5380, 14205, 3], [5392, 14200, 2]]) { const q = aufGleis(x, z); if (q) stelleWagen(D, q.x, q.z, q.dx, q.dz, n); }
	// ---- (8) Beschilderung: „Lokeinsatzstelle“-Tafel am Zaun der Zufahrt, Bank und Lampen an der Hütte ----
	{ const hx = 5449, hz = 14153; bank(D, hx + 2.2, hy(hx + 2.2, hz + 0.6), hz + 0.6, 0.8, 1.8, 0x6a4a30); schildQuad(D, 'schildLES', 5422, hy(5422, 14226) + 1.9, 14226, 0.2, 2.2, 0.42); D.cyl('farbe', 5421, hy(5421, 14226), 14226, 0.04, 0.04, 1.9, 6, 0x3a3d40); D.cyl('farbe', 5423, hy(5423, 14226), 14226, 0.04, 0.04, 1.9, 6, 0x3a3d40); }
	return d;
}
// Drehbrücke: steht meist, dreht alle 4 Minuten um 180° (Lok wenden), 24 s Drehzeit – nur aus Date.now()
export function bwUpdate(jetzt) {
	if (!BRUECKE) return; const T = jetzt / 1000, z = 240, k = Math.floor(T / z), t = T - k * z, w = Math.min(1, Math.max(0, (t - 100) / 24)), e = w * w * (3 - 2 * w);
	BRUECKE.rotation.y = -0.6 + (k + e) * PI;
}

// ============================================================ Bw Westerntor ============================================================
// Quellen: Commons „Bw Wernigerode Westerntor 02.02.08 w“ (Lokschuppen: rotbrauner Backstein, zwei breite weiße Rolltore, Fensterreihe darüber, flaches Giebeldach), „BW Wernigerode Westerntor 1–3“ (zweigeschossige
// Werkstatt von 1926: Backstein, hohe Sprossenfenster, Efeu), „Bahnbetriebswerk Wernigerode Westerntor 08/10“ (helle Betonkästen mit Stahltüren, Kohlekästen, Gitterrost-Drehscheibe, Lichtmast), „199 861-6 depot Westerntor“
// (kleiner Schwenkkran, Betonrampe mit Treppe), Luftbild (graue Dächer, Drehscheibe mit orangem Häuschen bei 4978/14603). Innen: nur Fotos, nicht gebaut.
export function bwWesterntor(W, c, M, D) {
	const hy = ST.hy, gleise = gleisLinien(W), id = k => lodHaus(k), sperr = b => { for (const f of b.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben }); };
	const ostwaerts = I => I.n[0] > 0.55;
	// Fahrzeugwerkstatt 1926 (großer Komplex): Backstein, hohe Fenster, Rolltore zu den Gleisen (Ostseite), dunkles Zinkdach
	const wk = id('0003Qfgj');
	if (wk) { komplex(M, D, wk, { dach: 'zink', dachFarbe: 0x5c6064, flach: 'kies', flachFarbe: 0x55575a, traufe: 0x5a5e62, first: 0x3a3d40,
		wand: I => ({ zonen: [[Infinity, 'backstein', 0xf0e0d4]], fuss: 1.2, basis: I.g, sockel: I.boden ? { h: 0.7, stoff: 'betonHell', farbe: 0x8a867c, vor: 0.06 } : null, gesims: { h: 0.35, stoff: 'betonHell', farbe: 0xb8b4a8, vor: 0.16 }, ecken: I.L > 4 && I.H > 5 ? { b: 0.5, stoff: 'backstein', farbe: 0xd8c4b4, vor: 0.05 } : null,
			oeff: J => { const o = [];
				if (I.boden && ostwaerts(I) && J.L > 8) { const n = Math.max(1, Math.floor((J.L - 1.5) / 5.4)), bw = 3.9, ab = (J.L - 2 - bw) / Math.max(1, n - 1); for (let k = 0; k < n; k++) o.push({ u0: J.umin + (n > 1 ? 1.0 + k * ab : (J.L - bw) / 2), y0: J.ymin + 0.004, w: bw, h: Math.min(4.2, J.H - 3.5), art: 'tor', tiefe: 0.35, farbe: 0xf2eee2 }); }
				if (J.L > 3 && J.H > 5) o.push(...fensterReihen(J, { etage: 4.6, bruestung: 2.6, bruestungEG: ostwaerts(I) ? 5.2 : 2.4, hEG: ostwaerts(I) ? 1.9 : 2.8, w: 1.5, h: 2.8, abstand: 2.7, rand: 1.0, obenFrei: 1.0, maxEtagen: 2, rahmen: 0xe9e6dc, kreuz: 2, tiefe: 0.3, bankFarbe: 0x9a968a, dunkel: 0.55, bogen: undefined }));
				return ohneUeberlapp(o); } }) }); sperr(wk); }
	// Lokschuppen (schmal, lang): Backstein, zwei breite weiße Rolltore je Fassade zu den Gleisen, Fensterreihe darüber
	const ls = id('0003Qfgo');
	if (ls) { komplex(M, D, ls, { dach: 'zink', dachFarbe: 0x707478, flach: 'kies', flachFarbe: 0x66645f, traufe: 0x6a6e72,
		wand: I => ({ zonen: [[Infinity, 'backstein', 0xf0dccc]], fuss: 1.2, basis: I.g, sockel: I.boden ? { h: 0.7, stoff: 'betonHell', farbe: 0x8a867c, vor: 0.06 } : null, gesims: { h: 0.3, stoff: 'betonHell', farbe: 0xb0ac9f, vor: 0.14 },
			oeff: J => { const o = []; if (I.boden && I.L > 6) { const n = Math.min(2, Math.floor((J.L - 1) / 5)); for (let k = 0; k < n; k++) o.push({ u0: J.umin + (J.L - n * 4.4) / 2 + k * 4.4 + 0.2, y0: J.ymin + 0.004, w: 4.0, h: 4.6, art: 'tor', tiefe: 0.35, farbe: 0xf4f1e8 }); }
				if (J.L > 3 && J.H > 5) { const nb = Math.floor((J.L - 1) / 2.4); for (let q = 0; q < nb; q++) o.push({ u0: J.umin + (J.L - nb * 2.4) / 2 + q * 2.4 + 0.3, y0: J.ymax - 3.0, w: 1.8, h: 1.5, rahmen: 0xe9e6dc, kreuz: 2, tiefe: 0.25, dunkel: 0.5, bank: false }); }
				return ohneUeberlapp(o); } }) }); sperr(ls); }
	// helle Betonkästen mit Stahltür und Flachdach (Nebengebäude)
	for (const k of ['0003Qfgn', '0003Qfgp', '00071UDy', '00071UDT', '0003Qfgl']) { const b = id(k); if (!b) continue;
		komplex(M, D, b, { dach: 'kies', dachFarbe: 0x77746d, flach: 'kies', flachFarbe: 0x77746d,
			wand: I => ({ zonen: [[Infinity, 'betonHell', 0xf2eee0]], fuss: 1.0, basis: I.g, gesims: { h: 0.2, stoff: 'farbe', farbe: 0x5a5c60, vor: 0.1 },
				oeff: J => J.L > 3 ? ohneUeberlapp([{ u0: J.umin + (J.L > 6 ? 1.5 : 0.7), y0: J.ymin + 0.004, w: 1.3, h: 2.1, art: 'tuer', tuer: 0x8aa0b8, tuerFuellung: 0x8aa0b8, schwelle: false, tiefe: 0.25, rahmen: 0x6a7480 }, ...(J.L > 6 ? [{ u0: J.umax - 3.0, y0: J.ymin + 1.2, w: 1.2, h: 0.9, rahmen: 0x5a5c60, kreuz: 1, tiefe: 0.2, dunkel: 0.5, bank: false }] : [])]) : [] }) }); sperr(b); }
	// kleine Drehscheibe (Gitterrost) mit orangem Steuerhäuschen (Luftbild 4978/14603), Schwenkkran an der Rampe, Kohlekästen
	{ const x = 4978.5, z = 14603.5, rr = 4.4, y0 = hy(x, z); M.cyl('farbe2', x, y0 + 0.02, z, rr, rr, 0.04, 28, 0x232426); M.cyl('farbe2', x, y0 + 0.01, z, rr + 0.5, rr + 0.5, 0.02, 28, 0x4a4743, true);
		D.box('farbe', x, y0 + 0.22, z, 2 * rr - 0.2, 0.2, 1.5, 0.5, 0x56595c); D.box('farbe', x - 1.2, y0 + 0.8, z + 0.9, 1.1, 1.0, 1.0, 0.5, 0xd9701c); D.box('farbe', x - 1.2, y0 + 1.35, z + 0.9, 1.2, 0.1, 1.1, 0.5, 0x4a4d50);
		W.sperren.kreis(x, z, rr + 0.5, { haus: true, oben: y0 + 1.2, top: y0 + 1.2 });
		for (const [kx, kz] of [[4989, 14640], [4986, 14646]]) for (let i = 0; i < 2; i++) { D.box('farbe', kx + i * 1.4, hy(kx, kz) + 0.55, kz, 1.2, 1.0, 1.2, 0, [0x9a8a66, 0x55616e][i]); }
		const cr = [4969, 14618], h = hy(cr[0], cr[1]); D.box('farbe', cr[0], h + 0.5, cr[1], 1.6, 1.0, 1.6, 0, 0x8a8c8e); D.cyl('farbe', cr[0], h + 1.0, cr[1], 0.12, 0.12, 3.6, 8, 0x2b2d30); strebe(D, 'farbe', [cr[0], h + 4.4, cr[1]], [cr[0] + 3.4, h + 7.0, cr[1] - 1.2], 0.07, 6, 0xb83a1e); strebe(D, 'farbe', [cr[0], h + 4.4, cr[1]], [cr[0] - 1.6, h + 3.6, cr[1] + 0.4], 0.05, 5, 0x2b2d30); }
	// abgestellte Fahrzeuge: Dieselloks, Wagen, Kesselwagen auf den Abstellgleisen
	const aufGleis = (x, z) => { let best = null, bd = 1e9; for (const g of gleise) { if (g.length < 2) continue; const q = nahPunkt(g, x, z); if (q && q.d < bd) { bd = q.d; best = q; } } return bd < 5 ? best : null; };
	for (const [x, z] of [[4993, 14632]]) { const q = aufGleis(x, z); if (q) dieselLok(D, q.x, q.z, q.dx, q.dz); }
	for (const [x, z, n] of [[4992, 14660, 3], [4987, 14685, 3], [4999, 14575, 2]]) { const q = aufGleis(x, z); if (q) stelleWagen(D, q.x, q.z, q.dx, q.dz, n); }
	{ const q = aufGleis(4994, 14645); if (q) stelleLok(D, q.x, q.z, q.dx, q.dz); }
	// Lichtmast zwischen den Gleisen (Foto Bahnbetriebswerk 10: Rohrmast mit Leuchtenkopf)
	for (const [x, z] of [[4998, 14612], [4988, 14562]]) laterneStab(D, x, hy(x, z), z, 7.5, 0x56595c, 0, 0.6, true);
}

// ============================================================ HSB-Bahnsteig am Hauptbahnhof + Signale ============================================================
// Bahnsteig der Schmalspurseite (Luftbild: heller Streifen 5488/14146 → 5547/14094, ca. 3,6 m breit; OSM führt ihn nicht) – Lage nach Luftbild, Aussehen nach Fotos „HSB Bahnhof Werningerode“, „J39 839 Meterspurbahnsteiggleise“ (Plattenbelag, Granitkante, Lampen).
// Signale: Lichtsignale auf Mast (Fotos „J39 830/833 Ausfsig“, „Lokeinsatzstelle … 4“), Lagen geschätzt auf den Gleisen der Einfahrten.
export function hsbBahnsteigUndSignale(W, c, M, D) {
	const hy = ST.hy, gleise = gleisLinien(W), a = [5488, 14146], b = [5547, 14094], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ex = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], nq = [-ex[1], ex[0]], br = 1.8;
	const ring = [[a[0] + nq[0] * br, a[1] + nq[1] * br], [b[0] + nq[0] * br, b[1] + nq[1] * br], [b[0] - nq[0] * br, b[1] - nq[1] * br], [a[0] - nq[0] * br, a[1] - nq[1] * br]].flat();
	bahnsteig(M, D, ring, 0.3, gleise);
	for (let u = 8; u < L - 4; u += 17) { const x = a[0] + ex[0] * u, z = a[1] + ex[1] * u; laterneStab(D, x, hy(x, z) + 0.3, z, 4.6, 0x3a3d40, Math.atan2(nq[0], nq[1]), 0.5, true); const bx = x + ex[0] * 8, bz = z + ex[1] * 8; bank(D, bx, hy(bx, bz) + 0.3, bz, Math.atan2(nq[0], nq[1]), 1.8, 0x6a4a30); }
	const sg = (x, z, art) => { const q = (() => { let best = null, bd = 1e9; for (const g of gleise) { if (g.length < 2) continue; const t = nahPunkt(g, x, z); if (t && t.d < bd) { bd = t.d; best = t; } } return bd < 8 ? best : null; })(); if (!q) return;
		const nx = -q.dz, nz = q.dx, px = q.x + nx * 2.3, pz = q.z + nz * 2.3, y = hy(px, pz), ry = Math.atan2(q.dx, q.dz);   // rechts neben dem Gleis
		D.cyl('farbe', px, y, pz, 0.07, 0.07, art === 'zwerg' ? 1.4 : 4.2, 8, 0x6a6e72); const hh = art === 'zwerg' ? 1.5 : 4.4;
		D.box('farbe', px, y + hh, pz, 0.5, art === 'zwerg' ? 0.8 : 1.3, 0.32, ry, 0x1a1b1d); for (let k = 0; k < (art === 'zwerg' ? 2 : 3); k++) D.cyl('farbe', px + Math.sin(ry) * 0.17, y + hh + 0.35 - k * 0.38, pz + Math.cos(ry) * 0.17, 0.12, 0.12, 0.03, 10, [0x3a1818, 0x3a3a18, 0x163a24][k], false, 0, PI / 2 + ry * 0, 0);
		D.box('farbe', px, y + hh + 0.95, pz, 0.45, 0.45, 0.03, ry, 0xe8e6dc); };
	for (const [x, z, art] of [[5426, 14176, 'hoch'], [5446, 14118, 'hoch'], [5496, 14134, 'hoch'], [4994, 14571, 'hoch'], [4999, 14752, 'hoch'], [4991, 14694, 'zwerg'], [5003, 14647, 'zwerg']]) sg(x, z, art);
}
