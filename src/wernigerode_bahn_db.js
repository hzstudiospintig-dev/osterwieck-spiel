// Wernigerode, Paket „bahn“: Bahnhof Wernigerode – Empfangsgebäude (LoD2-Hülle 0003PAZo eingebettet), Kreismusikschule (0003PAQd, ehem. Nebengebäude, Klinker ocker),
// Bahnsteige mit Dach, Vorplatz mit Lampen, Fahrradständern, Automaten, Busbahnsteig mit Haltestellenschildern und Wartedächern.
// Nach Commons-Foto „Bahnhof Wernigerode 2019-06-30“: cremegelber Putzfassade, ocker Sandstein-Lisenen und -Gesimse, orangerotes Ziegeldach, grüne Fensterrahmen, Vordächer.
import * as THREE from 'three';
import { uhrGeo, schildQuad } from './wernigerode_bahn_stoffe.js';
import { HBF } from './wernigerode_bahn_daten.js';
import { ST, pfuetze, wandLicht, zuWelt, komplex, fensterReihen, ohneUeberlapp, bahnsteig, rechteck, imPoly2, laterneStab, bank, schornstein, kastenU } from './wernigerode_bahn_bau.js';
import { pflasterGeo } from './wernigerode_teile.js';
import { gleisLinien } from './wernigerode_bahn_hsb.js';

const PI = Math.PI;
const GRUEN = 0x2c4b36;
// Linienzug seitlich versetzen (d > 0 nach links der Laufrichtung in x/z-Sicht)
const versatz = (P, d) => P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [p[0] - dz / l * d, p[1] + dx / l * d]; });
const mindist = (P, x, z) => { let m = 1e9; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; };
const BUS = [[5647, 13991], [5654, 13985], [5660, 13979], [5666, 13973], [5673, 13968], [5679, 13962], [5685, 13957], [5692, 13950], [5698, 13944]];
const EDGE2 = [[5529.8, 14031], [5545.7, 14016.2], [5582.6, 13981.9], [5593.6, 13971.7], [5618, 13949]];
const EDGE1 = [[5681.8, 13905.2], [5647.2, 13937.1], [5589.8, 13989.9], [5534.1, 14041.2], [5474.4, 14098.1]];

// Laubkrone eines Kübelbäumchens: dunkler Kern, darum viele kleine gekippte Blätter in drei Grüntönen (statt glatter Kugel, 01.01.2027)
function krone(D, x, y, z, r) {
	const w = (i, k) => { const s = Math.sin(i * 12.9898 + k * 78.233 + x) * 43758.5453; return s - Math.floor(s); };
	D.kugel('farbe', x, y, z, r * 0.8, 10, 0x24381c, 1.1);
	const n = ST.klein ? 110 : 320, toene = [0x3d5f2b, 0x4c7233, 0x33502a];
	for (let t = 0; t < 3; t++) {
		const pos = [], norm = [];
		for (let i = t; i < n; i += 3) {
			const v = 1 - 2 * (i + 0.5) / n, a = i * 2.39996, q = Math.sqrt(1 - v * v), N = [Math.cos(a) * q, v, Math.sin(a) * q], R = r * (0.82 + 0.3 * w(i, 1)) * (1 + 0.1 * Math.sin(a * 3 + v * 5)), g = (ST.klein ? 0.17 : 0.105) * (0.8 + 0.5 * w(i, 2));
			const M = [x + N[0] * R, y + N[1] * R * 1.1, z + N[2] * R], k = w(i, 3) * 6.283, A = [Math.cos(k), (w(i, 4) - 0.5) * 1.1, Math.sin(k)], al = Math.hypot(...A), U = A.map(c => c / al);
			let V = [U[1] * N[2] - U[2] * N[1], U[2] * N[0] - U[0] * N[2], U[0] * N[1] - U[1] * N[0]]; const vl = Math.hypot(...V) || 1; V = V.map(c => c / vl);
			const P = (f, e) => M.map((c, d) => c + U[d] * f * g + V[d] * e * g * 0.55), b = [P(-1, 0), P(0, 1), P(1, 0), P(0, -1)];
			for (const e of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) { pos.push(...b[e]); norm.push(...N); } // beide Seiten
		}
		const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3)); D.geo('farbe', geo, null, toene[t]);
	}
}
export function dbBahnhof(W, c, M, D) {
	const S = ST.S, hy = ST.hy, gleise = gleisLinien(W), sperr = (b) => { for (const f of b.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben }); };
	let front = null, rueck = null;
	// ---------- Empfangsgebäude ----------
	komplex(M, D, HBF, {
		dach: 'dachMatt', dachFarbe: 0xf6efe8, flach: 'kies', flachFarbe: 0x7d7a73, traufe: 0x9a9ea0, first: 0x6a4034,
		wand: I => {
			const se = I.n[0] > 0.5 && I.n[2] > 0.5, nw = I.n[0] < -0.5 && I.n[2] < -0.5, hoch = I.ymax - I.g > 9;
			return {
				zonen: [[Infinity, 'putz', 0xfff1c2]], sockel: I.boden ? { h: 0.9, stoff: 'sandstein', farbe: 0xf2e6c4, vor: 0.08 } : null, fuss: 1.4, basis: I.g, ecken: I.L > 3.5 ? { b: 0.55, stoff: 'sandstein', farbe: 0xf4e8c6, vor: 0.08 } : null, gesims: { h: 0.45, stoff: 'sandstein', farbe: 0xe6d8b2, vor: 0.22 },
				baender: I.ymax - I.ymin > 6 && I.L > 5 ? [[4.55, 0.3, 0.1]] : null,
				oeff: J => {
					const o = [];
					if (I.boden && (se || nw) && J.L > 6.5) {
						const nd = Math.max(1, Math.floor(J.L / 11)); for (let k = 0; k < nd; k++) { const um = J.umin + J.L * (k + 0.5) / nd, u0 = um - 0.75;
							o.push({ u0, y0: J.ymin + 0.004, w: 1.5, h: 2.7, art: 'tuer', tuer: GRUEN, glasOben: true, tiefe: 0.34, rahmen: 0x2a4a35, sturz: 0xe6d8b2, bogen: 'stich' });
							kastenU(D, J.A, 'farbe', u0 - 0.7, u0 + 2.2, J.ymin + 3.35, J.ymin + 3.5, 0, 1.6, 0x3b3f44); kastenU(D, J.A, 'lampeA', um - 0.3, um + 0.3, J.ymin + 3.3, J.ymin + 3.35, 0.4, 1.1, 0xffffff); { const w3 = zuWelt(J.A, um, J.ymin, 2.4); pfuetze(D, w3[0], w3[2], 4.6); } for (const du of [-0.55, 2.05]) kastenU(D, J.A, 'farbe', u0 + du - 0.04, u0 + du + 0.04, J.ymin + 2.7, J.ymin + 3.35, 0, 0.9, 0x3b3f44); }
					}
					const R = { etage: 4.6, bruestung: 1.2, bruestungEG: 0.95, hEG: 2.45, w: 1.15, h: 1.7, abstand: 2.55, rand: 1.2, obenFrei: 1.2, rahmen: GRUEN, kreuz: 2, tiefe: 0.3, sturz: 0xe6d8b2, bankFarbe: 0xdacc9e, dunkel: 0.12, maxEtagen: 2, ueberspringe: (k, i, n, JJ) => o.some(q => { const u = JJ.umin + (JJ.L - ((n - 1) * 2.55 + 1.15)) / 2 + i * 2.55; return k === 0 && q.art === 'tuer' && Math.abs(u + 0.575 - (q.u0 + 0.75)) < 1.9; }) };
					if (J.L > 3.2) o.push(...fensterReihen(J, R));
					if (I.boden && nw && J.L > 12 && !rueck) rueck = { A: J.A, J };
					if (I.boden && se && J.L > 15 && hoch && !front) { front = { A: J.A, J }; const um = (J.umin + J.umax) / 2, yc = J.ymin + 8.0, m = [J.A.ox + J.A.ex * um + J.A.nx * 0.07, yc, J.A.oz + J.A.ez * um + J.A.nz * 0.07];
						const ry = Math.atan2(J.A.nx, J.A.nz), mt = new THREE.Matrix4().compose(new THREE.Vector3(...m), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
						D.geo('uhr', uhrGeo(0.95, 'uhrWeiss'), mt, 0xffffff) }
					return ohneUeberlapp(o);
				},
			};
		},
	});
	sperr(HBF);
	for (const [x, z, y0, y1] of [[5571.0, 14029.0, 11.2, 15.6], [5594.0, 14003.5, 10.4, 14.6]]) schornstein(M, x, HBF.g + y0, z, HBF.g + y1, 0.8, 0.8, 0xa9704c, -0.74);
	// ---------- Kreismusikschule (0003PAQd) ----------
	const mu = W.d.bauten.find(q => q.id === '0003PAQd');
	if (mu) {
		komplex(M, D, mu, {
			dach: 'dachMatt', dachFarbe: 0xece0d8, flach: 'kies', flachFarbe: 0x7d7a73, traufe: 0x9a9ea0, first: 0x6a4034,
			wand: I => ({
				zonen: [[Infinity, 'klinkerGelb', 0xffffff]], sockel: I.boden ? { h: 0.7, stoff: 'sandstein', farbe: 0xcfc2a2, vor: 0.07 } : null, fuss: 1.4, basis: I.g, ecken: I.L > 3.5 ? { b: 0.4, stoff: 'sandstein', farbe: 0xe0d2ae, vor: 0.07 } : null, gesims: { h: 0.35, stoff: 'sandstein', farbe: 0xdccfaa, vor: 0.18 },
				oeff: J => { const o = []; if (I.boden && J.L > 12 && I.n[2] > 0.3) { const um = (J.umin + J.umax) / 2; o.push({ u0: um - 0.8, y0: J.ymin + 0.004, w: 1.6, h: 2.5, art: 'tuer', tuer: GRUEN, glasOben: true, tiefe: 0.3, rahmen: 0x2a4a35, sturz: 0xe0d2ae }); }
					return ohneUeberlapp(o.concat(fensterReihen(J, { etage: 3.5, bruestung: 1.2, w: 1.1, h: 1.9, abstand: 2.8, rand: 1.2, obenFrei: 1.0, rahmen: GRUEN, kreuz: 1, bogen: 'stich', tiefe: 0.3, sturz: null, bankFarbe: 0xdacc9e, dunkel: 0.5 }))); },
			}),
		});
		sperr(mu);
	}
	// ---------- Bahnsteige (OSM-Bahnsteigkanten, Fläche 4,6 m auf der gleisabgewandten Seite), Dach, Automaten ----------
	for (const [edge, nm] of [[EDGE2, 'g1'], [EDGE1, 'g2']]) {
		const pl = edge.filter(p => p[0] > 5545 && p[0] < 5665), rest = versatz(pl, 1), so = gleise.map(g => mindist(g, ...pl[Math.floor(pl.length / 2)])), nearT = gleise[so.indexOf(Math.min(...so))];
		const p1 = versatz(pl, 4.6), p2 = versatz(pl, -4.6), dA = mindist(nearT, p1[Math.floor(p1.length / 2)][0], p1[Math.floor(p1.length / 2)][1]), dB = mindist(nearT, p2[Math.floor(p2.length / 2)][0], p2[Math.floor(p2.length / 2)][1]), far = dA > dB ? p1 : p2;
		const ring = []; for (const p of pl) ring.push(p[0], p[1]); for (let i = far.length - 1; i >= 0; i--) ring.push(far[i][0], far[i][1]);
		// nicht in das Gebäude hineinbauen
		if ([...far, ...pl].some(p => HBF.f.some(r => imPoly2(p[0], p[1], r)))) { const klein = far.map(p => p), tmp = klein; }
		bahnsteig(M, D, ring, 0.38, gleise);
		// Dach: Stützen alle 7 m, Plattenstreifen mittig auf der Fläche, nur nahe dem Empfangsgebäude
		for (let i = 0; i < pl.length - 1; i++) {
			const a = pl[i], b = pl[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 3.5), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, sg = far === p1 ? 1 : -1;
			for (let k = 0; k < n; k++) {
				const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t + nx * sg * 2.7, z = a[1] + (b[1] - a[1]) * t + nz * sg * 2.7, ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
				if (HBF.f.some(r => imPoly2(x, z, r))) continue; const h = hy(x, z);
				if (x > 5560 && x < 5640) M.box('farbe', x, h + 4.15, z, L / n + 0.03, 0.22, 5.8, ry, 0xdfe0dc);
				if (x > 5560 && x < 5640 && k % 2 === 0) D.cyl('farbe', x + nx * sg * 2.2, h + 0.38, z + nz * sg * 2.2, 0.12, 0.12, 3.8, 8, 0x4c5156);
			}
		}
		const a0 = pl[0], b0 = pl[Math.min(2, pl.length - 1)], ry = Math.atan2(-(b0[1] - a0[1]), b0[0] - a0[0]), sgn = far === p1 ? 1 : -1, lnn = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]);
		for (const t of [0.25, 0.7]) { const x = a0[0] + (b0[0] - a0[0]) * t - (b0[1] - a0[1]) / lnn * sgn * 2.2, z = a0[1] + (b0[1] - a0[1]) * t + (b0[0] - a0[0]) / lnn * sgn * 2.2, h = hy(x, z) + 0.38; if (HBF.f.some(r => imPoly2(x, z, r))) continue; schildQuad(D, 'schildDB', x, h + 2.3, z, ry + PI / 2, 2.2, 0.55); D.cyl('farbe', x - Math.cos(ry) * 1.0, h, z + Math.sin(ry) * 1.0, 0.04, 0.04, 2.3, 6, 0x3a3d40); D.cyl('farbe', x + Math.cos(ry) * 1.0, h, z - Math.sin(ry) * 1.0, 0.04, 0.04, 2.3, 6, 0x3a3d40); }
	}
	// ---------- Vorplatz: Lampen (zweiarmig), Fahrradständer, Automaten, Poller, Bänke ----------
	if (front) {
		const A = front.A, J = front.J, pt = (u, ab) => [A.ox + A.ex * u + A.nx * ab, A.oz + A.ez * u + A.nz * ab], ry = Math.atan2(A.nx, A.nz);
		for (const u of [J.umin + 3, (J.umin + J.umax) / 2, J.umax - 3]) { const [x, z] = pt(u, 6.5); laterneStab(D, x, hy(x, z), z, 5.2, 0x4a4d52, ry, 0.0, false); pfuetze(D, x, z, 9); const q = laterneStab; D.box('farbe', x, hy(x, z) + 5.15, z, 1.2, 0.06, 0.06, ry + PI / 2, 0x4a4d52); for (const s of [-0.6, 0.6]) { D.box('farbe', x + Math.cos(ry) * s, hy(x, z) + 5.28, z - Math.sin(ry) * s, 0.3, 0.1, 0.3, ry, 0x4a4d52); D.box('lampeA', x + Math.cos(ry) * s, hy(x, z) + 5.22, z - Math.sin(ry) * s, 0.24, 0.03, 0.24, ry, 0xffffff); } }
		// Fahrradständer (Anlehnbügel) in zwei Reihen
		for (let k = 0; k < (ST.klein ? 4 : 14); k++) { const [x, z] = pt(J.umin + 4 + k * 0.8, 3.4 + (k % 2) * 0.0); const h = hy(x, z); for (const [dx, dh] of [[0, 0.5]]) { D.box('farbe', x, h + 0.45, z, 0.04, 0.9, 0.04, ry, 0x6a6e72); D.box('farbe', x + Math.cos(ry) * 0.0, h + 0.9, z, 0.04, 0.04, 0.7, ry, 0x6a6e72); D.box('farbe', x + Math.sin(ry) * 0.33, h + 0.45, z + Math.cos(ry) * 0.33, 0.04, 0.9, 0.04, ry, 0x6a6e72); } }
		// Fahrkartenautomaten an der Wand neben dem Eingang
		for (const u of [J.umin + 2.0, J.umax - 2.0]) { const [x, z] = pt(u, 0.35); D.box('farbe', x, hy(x, z) + 0.95, z, 0.75, 1.9, 0.4, ry, 0x34495e); D.box('lampeA', x + A.nx * 0.205, hy(x, z) + 1.4, z + A.nz * 0.205, 0.5, 0.3, 0.02, ry, 0xffffff); D.box('farbe', x + A.nx * 0.205, hy(x, z) + 1.0, z + A.nz * 0.205, 0.4, 0.2, 0.03, ry, 0xd7d9dd); }
		// gelbe Poller entlang der Gebäudefront (Foto)
		for (let k = 0; k < 10; k++) { const [x, z] = pt(J.umin + 1 + k * (J.L - 2) / 9, 2.2); D.cyl('farbe', x, hy(x, z), z, 0.1, 0.1, 0.9, 8, 0xe8b81c); }
		for (const u of [J.umin + 7, J.umax - 7]) { const [x, z] = pt(u, 1.6); bank(D, x, hy(x, z), z, ry, 1.8, 0x6a4a30); }
	}
	// ---------- Vorplatz nach Foto: kleinteiliges graues Betonsteinpflaster, Pflanzkübel, Beete, Wegweiser, Taxistand, Wandwäsche nachts ----------
	{
		const vp = W.d.plaetze.find(p => /Bahnhof/i.test(p.name));
		if (vp) D.geo('verbund', pflasterGeo(vp.p, vp.l, hy, 0.14), null, 0xd8d6d0);
		if (front) {
			const A = front.A, J = front.J, pt = (u, ab) => [A.ox + A.ex * u + A.nx * ab, A.oz + A.ez * u + A.nz * ab], ry = Math.atan2(A.nx, A.nz);
			for (const u of [J.umin + 6.5, (J.umin + J.umax) / 2 - 5, (J.umin + J.umax) / 2 + 5, J.umax - 6.5]) { const [x, z] = pt(u, 4.4), h = hy(x, z) + 0.075;
				D.cyl('farbe', x, h, z, 0.5, 0.42, 0.7, 12, 0x6f5b49); D.cyl('farbe', x, h + 0.7, z, 0.44, 0.44, 0.05, 12, 0x3b2d22); D.cyl('farbe', x, h + 0.72, z, 0.06, 0.05, 1.3, 6, 0x5a4330); krone(D, x, h + 2.25, z, 0.72); }
			for (const u of [J.umin + 1.5, J.umax - 1.5]) { const [x, z] = pt(u, 9.5), h = hy(x, z); D.box('farbe', x, h + 0.14, z, 4.2, 0.28, 1.6, ry, 0x9a948a); D.box('gras', x, h + 0.29, z, 3.9, 0.03, 1.3, ry, 0x9ab55c); for (const dx of [-1.2, 0, 1.2]) D.kugel('farbe', x + A.ex * dx, h + 0.45, z + A.ez * dx, 0.3, 6, [0xc94c5a, 0xe8c24a, 0xb857a8][(dx + 1.2) / 1.2 | 0]); }
			{ const [x, z] = pt(J.umax + 3, 6.5), h = hy(x, z); D.cyl('farbe', x, h, z, 0.05, 0.05, 3.1, 6, 0x3a3d40); schildQuad(D, 'schildWeg', x, h + 2.6, z, ry, 1.3, 0.8); }
			{ const [x, z] = pt(J.umin - 5, 8.5), h = hy(x, z); D.cyl('farbe', x, h, z, 0.05, 0.05, 2.6, 6, 0x3a3d40); schildQuad(D, 'schildTaxi', x, h + 2.4, z, ry, 0.6, 0.6); for (let k = 0; k < 3; k++) { const [bx, bz] = pt(J.umin - 8.5 + k * 3.2, 8.5); D.box('farbe', bx, hy(bx, bz) + 0.09, bz, 0.12, 0.02, 5.0, ry, 0xf0efe6); } }
			for (const u of [J.umin + 3, J.umin + 9, (J.umin + J.umax) / 2, J.umax - 9, J.umax - 3]) { wandLicht(D, A, u, J.ymin + 2.6, 8.0, 5.2); wandLicht(D, A, u, J.ymin + 7.4, 8.0, 5.4); }
		}
		if (rueck) { const A = rueck.A, J = rueck.J; for (let u = J.umin + 3; u < J.umax - 2; u += 5.5) { wandLicht(D, A, u, J.ymin + 2.6, 7.5, 5.2); wandLicht(D, A, u, J.ymin + 7.4, 7.5, 5.4); } }
	}
	// Busbahnsteig und Wartedächer: jetzt in wernigerode_bahn_bus.js (nach Fotos)
}
