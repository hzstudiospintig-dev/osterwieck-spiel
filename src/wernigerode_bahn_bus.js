// Wernigerode, Paket „bahn“ (31.12.2026): Busbahnhof am Hauptbahnhof (Harzer Verkehrsbetriebe), Busparkplatz, Park&Ride-Platz, Bürohaus des Busbahnhofs.
// Quellen: OSM-Umrisse (Dach „round“, 9 Haltestellen als gestaffelte Reihe, daten/wernigerode_bahn_lod.json), Luftbild (Staffelung, Lage der Busse, Parkreihen), Commons-Fotos
// „Busbahnhof (Wernigerode)“, „Busbahnhof Wernigerode 2019-06-30 -1/-2/-3“, „Bahnhof Wernigerode, 2014 (03)“: je Haltestelle ein tonnenförmig gewölbtes, milchig durchscheinendes Wellplatten-
// dach auf Brettschichtholz-Bögen (honigbraun), schlanke graue Stahlstützen, an der Rückseite graue Lamellenwand mit Aushangkästen, Haltestellenmast mit gelb-grüner „H“-Scheibe und Nummer.
// Das Gebäude „Büro“ (OSM 294673255, Flachdach) und die Maße der Dächer (Höhe 2,6 m hinten / 4,6 m vorn) sind geschätzt. Busse: rot, nach den Fotos (HVB), stehend.
import * as THREE from 'three';
import { ST, wand, waendeRing, bahnsteig, laterneStab, pfuetze, bank, ohneUeberlapp, kastenU } from './wernigerode_bahn_bau.js';
import { schildQuad } from './wernigerode_bahn_stoffe.js';
import { pflasterGeo } from './wernigerode_teile.js';
import { osmRing } from './wernigerode_bahn_lod.js';

const PI = Math.PI, HOLZ = 0xa87038, STAHL = 0x8e949a;
// Dach k: Westkante xL, Breite 6,25 m, z von zN bis zS (nach OSM-Staffelung)
const dach = k => { const xL = 5646.55 + 6.25 * k; return { xL, xR: xL + 6.25, zN: 13976.45 - 5.78 * k, zS: 13992.5 - 5.8 * k }; };

// stehender Linienbus (12 m, rot mit hellem Band), Längsachse in z, Front nach −z
function bus(D, x, z, ry, farbe = 0xb4231f) {
	const h0 = ST.hy(x, z), c = Math.cos(ry), s = Math.sin(ry), P = (a, b) => [x + c * a + s * b, z - s * a + c * b];   // a = quer, b = längs
	const bx = (a, y, b, w, h, d, f, st = 'farbe') => { const p = P(a, b); D.box(st, p[0], h0 + y, p[1], w, h, d, ry, f); };
	bx(0, 0.95, 0, 2.5, 1.0, 12.0, farbe); bx(0, 1.65, 0, 2.52, 0.8, 12.0, 0xd8d6d0);                         // Kasten: Unterteil rot, helles Fensterband
	bx(0, 1.9, 0, 2.54, 0.7, 11.2, 0x1f2a33, 'glasC'); bx(0, 2.62, 0, 2.5, 0.6, 12.0, farbe); bx(0, 2.95, 0, 2.2, 0.12, 11.6, 0xc9c9c6);   // Fenster, Dach, Klimahaube
	bx(0, 1.7, -6.02, 2.3, 1.2, 0.05, 0x1f2a33, 'glasC'); bx(0, 0.5, -6.04, 2.2, 0.35, 0.1, 0x303236);        // Frontscheibe, Stoßfänger
	bx(0, 3.15, -5.0, 0.5, 0.18, 0.5, 0xe8e6e0); for (const sg of [-1, 1]) for (const b of [-4.0, 3.6]) { const p = P(sg * 1.2, b); D.cyl('farbe', p[0], h0, p[1], 0.5, 0.5, 0.35, 12, 0x1a1a1c, false, 0, 0, PI / 2 + ry * 0); }
}
// geparktes Auto (Kasten mit Kabine), Längsachse in z
const AUTOFARBEN = [0xc9cbcf, 0x1d2430, 0x7e2a2a, 0xe8e6e0, 0x3b5a7a, 0x4a4d50, 0xb8a888, 0x2d4a36];
function auto(D, x, z, ry, k) {
	const h0 = ST.hy(x, z), f = AUTOFARBEN[k % AUTOFARBEN.length], gross = k % 5 === 0;
	D.box('farbe', x, h0 + 0.62, z, 1.78, 0.7, gross ? 4.9 : 4.1, ry, f);
	D.box('glasC', x + Math.sin(ry) * (gross ? -0.2 : -0.1), h0 + 1.2, z + Math.cos(ry) * (gross ? -0.2 : -0.1), 1.66, 0.55, gross ? 3.0 : 2.3, ry, 0x232c34);
	for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const px = x + Math.cos(ry) * sx * 0.82 + Math.sin(ry) * sz * 1.3, pz = z - Math.sin(ry) * sx * 0.82 + Math.cos(ry) * sz * 1.3; D.cyl('farbe', px, h0, pz, 0.3, 0.3, 0.2, 8, 0x1a1a1c, false, 0, 0, PI / 2); }
}

export function busbahnhof(W, c, M, D) {
	const S = ST.S, hy = ST.hy;
	// ---------- 9 Wartedächer ----------
	for (let k = 0; k < 9; k++) {
		const d = dach(k), zm = (d.zN + d.zS) / 2, L = d.zS - d.zN, N = ST.klein ? 4 : 8;
		const yB = 2.5, yF = 4.9, prof = []; for (let i = 0; i <= N; i++) { const t = i / N; prof.push([d.xR - t * (d.xR - d.xL + 0.6), yB + (yF - yB) * (1 - (1 - t) * (1 - t)) + (t > 0.97 ? 0.0 : 0)]); }   // Hinten Ost (tief), vorn West (hoch, auskragend)
		const h0 = hy(d.xL + 3, zm);
		// gewölbte Haut (milchig-weiß), von oben und unten sichtbar
		for (let i = 0; i < N; i++) { const a = prof[i], b = prof[i + 1], ua = i / N * 7, ub = (i + 1) / N * 7;
			M.vier('wellTransl', [a[0], h0 + a[1], d.zN], [b[0], h0 + b[1], d.zN], [b[0], h0 + b[1], d.zS], [a[0], h0 + a[1], d.zS], [ua, 0], [ub, 0], [ub, L], [ua, L], 0xf2f6f8); }
		// Brettschichtholz-Bögen (5 je Dach, unter der Haut) und Pfetten
		const nR = ST.klein ? 3 : 5;
		for (let r = 0; r < nR; r++) { const z = d.zN + 0.5 + (L - 1.0) * r / (nR - 1);
			for (let i = 0; i < N; i++) { const a = prof[i], b = prof[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
				D.box('farbe', (a[0] + b[0]) / 2, h0 + (a[1] + b[1]) / 2 - 0.2, z, len + 0.06, 0.34, 0.2, 0, HOLZ, 0, ang); } }
		// Stützen (schlank, grau) an der Westkante (vorn) und Ostkante (hinten), je drei
		for (let r = 0; r < 3; r++) { const z = d.zN + 0.8 + (L - 1.6) * r / 2; D.cyl('farbe', d.xL - 0.3, hy(d.xL, z), z, 0.07, 0.07, yF - 0.25, 8, STAHL); D.cyl('farbe', d.xR - 0.15, hy(d.xR, z), z, 0.06, 0.06, yB - 0.2, 8, STAHL); }
		// Lamellenwand hinten (Ost) in Feldern mit Aushängen
		const nF = Math.floor((L - 1) / 3.0);
		for (let f = 0; f < nF; f++) { const z = d.zN + 0.8 + f * 3.0 + 1.4, y = hy(d.xR, z);
			M.box('lamelleT', d.xR - 0.1, y + 1.2, z, 0.1, 2.3, 2.8, 0, 0xffffff); D.box('farbe', d.xR - 0.18, y + 1.45, z + (f % 2 ? 0.3 : -0.3), 0.02, 1.0, 0.7, 0, [0xe8d44a, 0xd9dde0, 0xc44a5a, 0x5a8ac4][(k + f) % 4]); }
		M.box('farbe', d.xR - 0.1, hy(d.xR, zm) + 2.43, zm, 0.2, 0.1, L - 0.4, 0, 0x6a6e73);
		// Haltestellenmast: gelb-grüne Scheibe und Nummer, zum Gleis/zur Fahrbahn gerichtet (nach Westen)
		const mx = d.xL - 0.9, mz = d.zN + 1.2, my = hy(mx, mz);
		D.cyl('farbe', mx, my, mz, 0.07, 0.07, 3.0, 8, 0x7c8186); schildQuad(D, 'schildH', mx, my + 2.65, mz, -PI / 2, 0.62, 0.62); schildQuad(D, 'schildN' + (k + 1), mx, my + 2.2, mz, -PI / 2, 0.3, 0.3);
		// Dachlampe (nachts) unter der Haut und Fahrgastbank
		D.box('lampeA', (d.xL + d.xR) / 2 - 0.4, h0 + 3.25, zm, 0.2, 0.05, L * 0.7, 0, 0xffffff);
		if (k % 2 === 0) bank(D, d.xR - 1.0, hy(d.xR - 1, zm) + 0.17, zm, PI / 2, 2.0, 0x6a4a30);
		// Bahnsteigbelag (Betonverbundstein, 17 cm hoch) auf der Ost-Hälfte des Daches, Granitkante zur Fahrbahn
		const ring = [d.xL + 2.4, d.zN, d.xR + 0.1, d.zN, d.xR + 0.1, d.zS, d.xL + 2.4, d.zS]; bahnsteig(M, D, ring, 0.17, []);
		pfuetze(D, (d.xL + d.xR) / 2, zm, 6, 0.3);
	}
	// ---------- Bürohaus (OSM 294673255, Flachdach, 1 Geschoss) ----------
	const bu = osmRing('bus_buero');
	if (bu) { const g = hy(bu[0][0], bu[0][1]) - 0.05; waendeRing(M, D, bu.slice(0, -1), g, g + 3.4, (i, L) => ({ zonen: [[Infinity, 'putzGlatt', 0xd8d6cf]], fuss: 1.0, basis: g, sockel: { h: 0.4, stoff: 'betonHell', farbe: 0x9a9890, vor: 0.04 },
			oeff: J => J.L > 3 ? ohneUeberlapp([{ u0: J.umin + 0.8, y0: J.ymin + 0.9, w: Math.max(1.0, J.L - 1.6), h: 1.7, rahmen: 0x4a4d52, kreuz: Math.floor(J.L / 2.5), tiefe: 0.2, glas: 'glasA', bank: false }]) : [] }), { dach: 'kies', dachFarbe: 0x5a5b5c });
		W.sperren.vieleck(bu.slice(0, -1).flat(), { haus: true, oben: g + 3.4, top: g + 3.4 }); }
	// ---------- Busse (stehend, rot) in sieben Haltebuchten, Fahrgäste weglassen ----------
	for (const k of [0, 2, 3, 5, 7]) { const d = dach(k); bus(D, d.xL + 1.7, (d.zN + d.zS) / 2 + 0.2, 0, k % 2 ? 0xb4231f : 0xa81e1b); }
	// ---------- Busparkplatz (OSM 183984998) und Park&Ride (OSM 35214911) ----------
	const flaeche = (name, dy = 0.07) => { const r = osmRing(name); if (!r) return null; const f = r.slice(0, -1).flat(); D.geo('asphalt', pflasterGeo(f, null, hy, dy), null, 0xe6e6e6); return r.slice(0, -1); };
	const bp = flaeche('bus_park');
	if (bp) for (const [x, z, ry] of [[5668, 13946, 0.75], [5676, 13937, 0.75], [5684, 13929, 0.75]]) bus(D, x, z, ry, 0xb4231f);
	const pr = flaeche('pr_platz', 0.06);
	if (pr) {
		// Stellplatzreihen: Längsachse der Fläche ca. 38° (NO), zwei Reihen mit Mittelfahrgasse
		const a = Math.atan2(13794 - 13935, 5752 - 5575), ex = [Math.cos(a), Math.sin(a)], q = [-ex[1], ex[0]], o = [5600, 13915];
		let k = 0; const mk = (u, v) => [o[0] + ex[0] * u + q[0] * v, o[1] + ex[1] * u + q[1] * v], im = (x, z) => { let d = false; for (let i = 0, j = pr.length - 1; i < pr.length; j = i++) if ((pr[i][1] > z) !== (pr[j][1] > z) && x < (pr[j][0] - pr[i][0]) * (z - pr[i][1]) / (pr[j][1] - pr[i][1]) + pr[i][0]) d = !d; return d; };
		for (let u = 0; u < 215; u += 2.5) for (const v of [-6.4, 6.4 - 4.0]) { const [x, z] = mk(u, v), [x2, z2] = mk(u, v + 4.0), [x3, z3] = mk(u + 1.2, v + 2.0); if (!(im(x, z) && im(x2, z2))) continue;
			D.box('farbe', x3, hy(x3, z3) + 0.075, z3, 0.1, 0.02, 4.4, -a + PI / 2 * 0 + 0, 0xf0efe8);       // Stellplatzlinie
			if ((u * 7 + v) % 11 < 6.5) auto(D, x3 - ex[0] * 1.25, z3 - ex[1] * 1.25, -a, k++); }
		const [sx, sz] = mk(8, -9), sy = hy(sx, sz); D.cyl('farbe', sx, sy, sz, 0.05, 0.05, 2.6, 8, 0x3a3d40); schildQuad(D, 'schildPR', sx, sy + 2.5, sz, -a + PI, 1.1, 0.55);
		for (let u = 10; u < 200; u += 24) { const [lx, lz] = mk(u, 0); laterneStab(D, lx, hy(lx, lz), lz, 6.4, 0x4a4d52, 0, 0, false); }
	}
	// Kollision: Pfeiler/Wände der Dächer nur als Stützen
	for (let k = 0; k < 9; k++) { const d = dach(k); W.sperren.strecke(d.xR - 0.05, d.zN + 0.3, d.xR - 0.05, d.zS - 0.3, 0.2, { haus: true, oben: hy(d.xR, d.zN) + 2.5, top: hy(d.xR, d.zN) + 2.5 }); }
}
