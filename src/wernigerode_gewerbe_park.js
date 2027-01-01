// Wernigerode, Paket C (31.12.2026): Bürgerpark mit Miniaturenpark „Kleiner Harz“ und Erlebnisturmanlage (Landesgartenschau 2006, Türme 2023).
// Nach Commons-Fotos (nur angesehen): „Parkrestaurant“ (Umgebindehaus: weißes Erdgeschoss mit Rundbogendurchgang, dunkelbraune Brettverschalung oben, orangerote Ziegeldächer mit Gauben und Solarfeld,
// Terrasse mit weißen und roten Schirmen), „Blick vom Aussichtsturm“ (rotbraune Hängebrücke zwischen weißgrauen Stahltürmen), Miniaturen 1:25 (Rathaus, Brocken mit Mast, Burg Falkenstein, Dom Halberstadt,
// Bahnhof Drei Annen Hohne mit Zug), dazu Presseangaben: drei Türme (größter 21 m, Glasboden, Rutsche in 16 m), zwei Hängebrücken über 40 m in 13–16 m Höhe. Turmlagen aus dem Luftbild
// (Schatten der Brücken): x 4884/z 13424, x 4907/z 13463, x 4940/z 13498. Modelle im Park: Lage nach Wegeplan im Luftbild geschätzt.
import * as THREE from 'three';
import { strebe } from './brocken_teile.js';
import { ST, komplex, fensterReihen, ohneUeberlapp, rechteck, zuWelt } from './wernigerode_bahn_bau.js';
import { schriftQuad } from './wernigerode_gewerbe_stoffe.js';
import { newell } from './brocken_geo.js';

const PI = Math.PI, hy = (x, z) => ST.hy(x, z);
const sperr = (W, b) => { for (const f of b.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben }); };
const seite = n => Math.abs(n[2]) > Math.abs(n[0]) ? (n[2] < 0 ? 'N' : 'S') : (n[0] < 0 ? 'W' : 'O');

// Solarfeld auf einer nach Süden geneigten Dachfläche (dunkelblau, leicht eingerückt)
function pv(GD, P, n, f = 0.82) {
	let cx = 0, cy = 0, cz = 0; for (const p of P) { cx += p[0]; cy += p[1]; cz += p[2]; } cx /= P.length; cy /= P.length; cz /= P.length;
	const Q = P.map(p => [cx + (p[0] - cx) * f + n[0] * 0.07, cy + (p[1] - cy) * f + n[1] * 0.07, cz + (p[2] - cz) * f + n[2] * 0.07]);
	const V = Q.map(p => new THREE.Vector2(p[0], p[2]));
	for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(V, [])) { let A = Q[a], B = Q[b], C = Q[c]; const k = (B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]); if (k > 0) [B, C] = [C, B]; GD.tri('farbe', A, B, C, [0, 0], [1, 0], [0, 1], 0x1d2b45); }
}

export function park(W, c, GM, GD, O) {
	const klein = ST.klein, Pk = O.minipark || [];
	// ---------- Parkrestaurant (PAR1) und Nebenhaus (PAR3) ----------
	for (const b of Pk) {
		const gross = b.area > 400;
		komplex(GM, GD, b, { dach: 'dachRot', dachFarbe: 0xffffff, flach: 'kies', flachFarbe: 0x777570, traufe: 0x5b3a2a, first: 0x6a3a28, hochAb: 99,
			wand: I => { if (I.L < 1 || I.H < 0.5) return null; const sd = seite(I.n);
				return { zonen: gross ? [[3.6, 'putzGlatt', 0xf3efe6], [Infinity, 'kassette', 0x7a5236]] : [[Infinity, 'putzGlatt', 0xeee8da]], fuss: 1.2, basis: I.g, sockel: I.boden ? { h: 0.4, stoff: 'bruchBraun', farbe: 0xb8b0a0, vor: 0.04 } : null,
					oeff: J => { const o = [];
						if (gross && J.L > 6) { o.push(...fensterReihen(J, { etage: 3.0, bruestung: 1.0, w: 0.95, h: 1.35, abstand: 2.2, rand: 1.2, obenFrei: 1.3, rahmen: 0xf2f0e8, kreuz: 1, tiefe: 0.22, bank: true, bankFarbe: 0xe8e4da, dunkel: 0.35 }));
							if (I.boden && J.L > 14) o.push({ u0: J.umin + 2.0, y0: J.ymin + 0.004, w: 3.0, h: 3.1, bogen: 'rund', art: 'tuer', tuer: 0x4d6b45, rahmen: 0xf0ece0, tiefe: 0.35 }); }
						else if (!gross && J.L > 3) o.push(...fensterReihen(J, { etage: 2.8, bruestung: 1.0, w: 0.9, h: 1.2, abstand: 2.0, rand: 0.8, obenFrei: 0.8, rahmen: 0xf2f0e8, kreuz: 1, tiefe: 0.2, dunkel: 0.4 }));
						return ohneUeberlapp(o); },
					fertig: gross && sd === 'S' && I.L > 10 ? (K => { const p = zuWelt(K.A, K.umin + K.L * 0.62, K.ymin + 2.2, 0.06); schriftQuad(GD, 'park', p[0], p[1], p[2], Math.atan2(K.A.nx, K.A.nz), 5.2, 0xffffff); }) : null };
			} });
		sperr(W, b);
		if (gross && !klein) for (const d of b.d) { const P = []; for (let i = 0; i < d.length; i += 3) P.push([d[i], d[i + 1], d[i + 2]]); const n = newell(P); if (n[1] > 0.3 && n[1] < 0.92 && n[2] > 0.5) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[2] - q[0] * p[2]; } if (Math.abs(a) / 2 > 30) pv(GD, P, n); } }
		if (gross) { // Terrasse: weiße und rote Schirme auf dem Sandplatz vor der Südwestseite
			const R = rechteck(b.f[0]);
			for (let i = 0; i < 7; i++) { const u = -R.a / 2 + 3 + i * (R.a - 6) / 6, v = -R.b / 2 - 4.5 - (i % 2) * 2.4, x = R.x + u * R.c - v * R.s, z = R.z + u * R.s + v * R.c; if (W.sperren.pruefe?.(x, z, 1)) continue;
				const y = hy(x, z), rotes = i % 3 === 1; GD.cyl('farbe', x, y, z, 0.03, 0.03, 2.3, 5, 0x9a9a9a); GD.cyl('farbe', x, y + 2.1, z, 1.6, 0.05, 0.45, klein ? 6 : 10, rotes ? 0xc8383c : 0xf2f1ec);
				if (!klein) for (const [dx, dz] of [[1, 0.4], [-0.9, -0.7], [0.1, 1.1]]) { GD.cyl('farbe', x + dx * 1.1, y, z + dz * 1.1, 0.35, 0.35, 0.72, 8, 0xe9e6dc); GD.cyl('farbe', x + dx * 1.1, y + 0.72, z + dz * 1.1, 0.4, 0.4, 0.04, 8, 0x6b4a30); } }
		}
	}
	// ---------- Erlebnisturmanlage: drei Stahltürme, zwei Hängebrücken, Glasboden, Rutsche ----------
	const T = [{ x: 4884, z: 13424, h: 16, art: 'rund' }, { x: 4907, z: 13463, h: 21, art: 'haupt' }, { x: 4940, z: 13498, h: 13, art: 'rund' }];
	for (const t of T) turm(W, GD, GM, t.x, t.z, t.h, t.art, klein);
	const tops = T.map(t => hy(t.x, t.z)), deck = (i, hh) => tops[i] + hh;
	bruecke(GD, [T[0].x, deck(0, 13.5), T[0].z], [T[1].x, deck(1, 15.0), T[1].z], klein); bruecke(GD, [T[1].x, deck(1, 15.0), T[1].z], [T[2].x, deck(2, 12.5), T[2].z], klein);
	rutsche(GD, T[1].x, T[1].z, hy(T[1].x, T[1].z), 16, klein);
	miniaturen(W, GD, GM, klein);
}

// Stahlturm: quadratischer Grundriss, vier Stützen, Querriegel je 3,5 m, Diagonalen, Podeste mit Geländer, Treppenläufe außen; Haupt: Glasboden, kleines Dach; sonst Rundplattform
function turm(W, GD, GM, x, z, h, art, klein) {
	const y0 = hy(x, z) - 0.2, s0 = art === 'haupt' ? 4.4 : 3.8, s1 = art === 'haupt' ? 3.6 : 3.2, hell = 0xd7dadc, dunkel = 0x8a9096, n = Math.max(3, Math.round(h / 3.6)), top = y0 + h;
	const w = k => s0 + (s1 - s0) * k / n, ys = k => y0 + h * k / n;
	for (let k = 0; k < n; k++) {
		const a = w(k) / 2, b = w(k + 1) / 2;
		for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) strebe(GM, 'farbe', [x + sx * a, ys(k), z + sz * a], [x + sx * b, ys(k + 1), z + sz * b], 0.12, 6, hell);
		if (!klein) for (const [sx, sz, tx, tz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { strebe(GD, 'farbe', [x + sx * a, ys(k), z + sz * a], [x + tx * b, ys(k + 1), z + tz * b], 0.045, 5, dunkel); GD.box('farbe', x + (sx + tx) * b / 2, ys(k + 1), z + (sz + tz) * b / 2, Math.abs(sx - tx) * b + 0.1, 0.09, Math.abs(sz - tz) * b + 0.1, 0, hell); }
		// Treppenlauf an der Seite k % 4: schräge Planke (rotbraun) zwischen den Ecken, abwechselnd über die Seiten
		{ const f = k % 4, E = [[-1, -1], [1, -1], [1, 1], [-1, 1]], A0 = E[f], B0 = E[(f + 1) % 4], i0 = a * 0.92 - 0.0, o = 0.28;
			const p0 = [x + A0[0] * a * 0.85 + (f % 2 ? 0 : 0), ys(k) + 0.1, z + A0[1] * a * 0.85], p1 = [x + B0[0] * b * 0.85, ys(k + 1) + 0.1, z + B0[1] * b * 0.85];
			if (!klein || k % 2 === 0) planke(GD, p0, p1, 0.9, 0x7a2f2a); }
	}
	// Plattform mit Geländer und Netz
	const a = w(n) / 2 + 0.3, hs = art === 'haupt' ? 1.0 : 0.8;
	if (art === 'haupt') { GM.box('blech', x, top - 0.1, z, a * 2, 0.2, a * 2, 0, 0xcfd3d6); GD.box('glasA', x, top + 0.02, z, a * 1.2, 0.04, a * 1.2, 0, 0xffffff); // Glasboden
		for (const [dx, dz, l, d] of [[0, 1, a * 2, 0.05], [0, -1, a * 2, 0.05], [1, 0, 0.05, a * 2], [-1, 0, 0.05, a * 2]]) { GD.box('gitter', x + dx * a, top + 0.65, z + dz * a, l, 1.2, d, 0, 0xb0b6bb); GD.box('farbe', x + dx * a, top + 1.25, z + dz * a, l, 0.05, d, 0, 0xd7dadc); }
		for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) GM.cyl('farbe', x + sx * a * 0.9, top, z + sz * a * 0.9, 0.07, 0.07, 3.0, 6, hell); GM.box('farbe', x, top + 3.1, z, a * 2.3, 0.14, a * 2.3, 0, 0xeeeeee); }
	else { const r = a * 1.25; GM.cyl('blech', x, top - 0.25, z, r, r, 0.3, klein ? 10 : 18, 0xcfd3d6); GD.cyl('gitter', x, top + 0.05, z, r, r, 1.15, klein ? 10 : 18, 0xb0b6bb, true); GD.cyl('farbe', x, top + 1.15, z, r + 0.02, r + 0.02, 0.06, klein ? 10 : 18, 0xd7dadc);
		GM.box('farbe', x, top + 1.0, z, 1.5, 1.8, 1.5, 0, 0xe4e6e8); }
	W.sperren.kreis(x, z, a + 0.4, { haus: true, oben: top + 1.5, top: top + 1.5 });
}
// Hängebrücke: Gehweg (rotbrauner Belag, Gitterrost), zwei Handlaufseile, Seilnetz, nach Durchhang gekrümmt
function bruecke(GD, A, B, klein) {
	const L = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.max(10, Math.round(L / 1.6)), sag = 1.2, ex = (B[0] - A[0]) / L, ez = (B[2] - A[2]) / L, nx = -ez, nz = ex, bw = 0.62, rot = 0x7a3a30;
	const P = t => { const y = A[1] + (B[1] - A[1]) * t - 4 * sag * t * (1 - t); return [A[0] + (B[0] - A[0]) * t, y, A[2] + (B[2] - A[2]) * t]; };
	for (let i = 0; i < n; i++) { const p0 = P(i / n), p1 = P((i + 1) / n), l = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]), ang = Math.atan2(p1[1] - p0[1], l);
		const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, mz = (p0[2] + p1[2]) / 2, ry = Math.atan2(ex, ez) - PI / 2;
		GD.box('farbe', mx, my, mz, Math.hypot(l, p1[1] - p0[1]) + 0.02, 0.06, bw * 2, -Math.atan2(ez, ex) - 0, rot, 0, ang * (ex >= 0 ? 1 : 1) * 0);
		if (!klein || i % 2 === 0) for (const sg of [-1, 1]) { const q0 = [p0[0] + nx * bw * sg, p0[1] + 1.1, p0[2] + nz * bw * sg], q1 = [p1[0] + nx * bw * sg, p1[1] + 1.1, p1[2] + nz * bw * sg]; strebe(GD, 'farbe', q0, q1, 0.03, 4, 0x6d737a);
			if (!klein) GD.vier('netz', [p0[0] + nx * bw * sg, p0[1], p0[2] + nz * bw * sg], [p1[0] + nx * bw * sg, p1[1], p1[2] + nz * bw * sg], q1, q0, [0, 0], [l / 1.2, 0], [l / 1.2, 1], [0, 1], 0x8a8e92); } }
}
// Wendelrutsche am Hauptturm (Edelstahl, ab 16 m)
function rutsche(GD, x, z, y0, hoehe, klein) {
	const N = 90, pts = [], r = 3.2, yT = y0 + hoehe, yB = y0 + 0.7;
	for (let i = 0; i <= N; i++) { const t = i / N, a = 0.6 + t * PI * 5.0, rr = r * (0.55 + 0.45 * Math.min(1, t * 3)); pts.push(new THREE.Vector3(x + Math.cos(a) * rr + 0.3, yT + (yB - yT) * Math.pow(t, 0.92), z + Math.sin(a) * rr)); }
	const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), klein ? 60 : 160, 0.42, klein ? 6 : 10, false); GD.geo('alu', tg, null, 0xc2c7cb);
}

function planke(GD, a, b, w, farbe) {
	const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); if (L < 0.05) return;
	const g = new THREE.BoxGeometry(L, 0.07, w); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); GD.geo('farbe', g, null, farbe);
}

// ============================================================ Miniaturenpark (Maßstab 1:25) ============================================================
// Modelle auf Sockelbeeten zwischen hellen Kieswegen; kleine, aber erkennbare Nachbauten der auffälligsten Stücke (Fotos: Commons „Miniaturenpark Kleiner Harz – …“).
function giebelHaus(GD, cx, y0, cz, w, d, h, rh, ry, wand, dach, fach = null) {
	const c = Math.cos(ry), s = Math.sin(ry), P = (a, b) => [cx + c * a + s * b, cz - s * a + c * b];
	GD.box('farbe', cx, y0 + h / 2, cz, w, h, d, ry, wand);
	const wink = Math.atan2(rh, d / 2), L = Math.hypot(d / 2, rh) + 0.04;
	for (const sg of [-1, 1]) { const q = P(0, sg * d / 4); GD.box('farbe', q[0], y0 + h + rh / 2, q[1], w + 0.06, 0.035, L, ry, dach, sg * wink, 0); }
	for (const sg of [-1, 1]) { const a = P(sg * w / 2 + 0 * 1, -d / 2), b = P(sg * w / 2, d / 2), t = P(sg * w / 2, 0); GD.tri('farbe', [a[0], y0 + h, a[1]], [b[0], y0 + h, b[1]], [t[0], y0 + h + rh, t[1]], [0, 0], [1, 0], [0.5, 1], wand); GD.tri('farbe', [b[0], y0 + h, b[1]], [a[0], y0 + h, a[1]], [t[0], y0 + h + rh, t[1]], [0, 0], [1, 0], [0.5, 1], wand); }
	if (fach) { for (let i = 1; i < 6; i++) { const u = -w / 2 + w * i / 6, q = P(u, d / 2 + 0.01), q2 = P(u, -d / 2 - 0.01); GD.box('farbe', q[0], y0 + h / 2, q[1], 0.025, h, 0.02, ry, fach); GD.box('farbe', q2[0], y0 + h / 2, q2[1], 0.025, h, 0.02, ry, fach); } }
}
function spitze(GD, x, y0, z, r, h, farbe, seg = 8) { GD.cyl('farbe', x, y0, z, r, 0.0, h, seg, farbe); }
function sockel(GD, x, z, w, d, ry = 0) { GD.box('bruchBraun', x, hy(x, z) + 0.12, z, w, 0.3, d, ry, 0xb8b0a0); return hy(x, z) + 0.27; }
function miniaturen(W, GD, GM, klein) {
	// Kieswege (Bänder) zwischen den Modellen: helles Beige, 1,6 m breit
	const weg = pts => GD.band('putzGlatt', pts.map(([x, z]) => [x, hy(x, z) + 0.04, z]), [[-0.8, 0], [0.8, 0]], 0xd7c7a2, false, 1.5);
	weg([[4986, 13452], [5004, 13466], [5026, 13478], [5050, 13484], [5074, 13490], [5094, 13506]]); weg([[5026, 13478], [5020, 13496], [5014, 13514]]); weg([[5050, 13484], [5044, 13500], [5046, 13522]]);
	// Rathaus (1:25, Fachwerk-Obergeschoss, zwei Erkertürme mit Spitzhelmen, Schieferdach)
	{ const x = 5030, z = 13468, y = sockel(GD, x, z, 3.0, 2.0, 0.2) , ry = 0.2; giebelHaus(GD, x, y, z, 1.7, 0.9, 0.6, 0.32, ry, 0xe9dfca, 0x4d5560, 0x5a3a28); giebelHaus(GD, x + 0.2, y, z - 0.1, 1.0, 0.6, 0.85, 0.34, ry + PI / 2, 0xe9dfca, 0x4d5560);
		for (const sg of [-1, 1]) { const px = x + Math.cos(ry) * sg * 0.55 + Math.sin(ry) * 0.5, pz = z - Math.sin(ry) * sg * 0.55 + Math.cos(ry) * 0.5; GD.box('farbe', px, y + 0.5, pz, 0.2, 1.0, 0.2, ry, 0xe9dfca); spitze(GD, px, y + 0.98, pz, 0.17, 0.75, 0x434a54, 6); }
		W.sperren.kreis(x, z, 1.2, { haus: true, oben: y + 1.8, top: y + 1.8 }); }
	// Brocken mit Fernsehmast (rot-weiß), Brockenhaus (dunkles Turmhaus) und weißer Radarkuppel
	{ const x = 5000, z = 13462, y = sockel(GD, x, z, 2.4, 2.4); GD.cyl('farbe', x, y, z, 1.1, 0.5, 0.35, 10, 0x6f7d58); GD.cyl('farbe', x - 0.15, y + 0.3, z, 0.17, 0.14, 1.0, 8, 0x4a4e52); GD.box('farbe', x - 0.15, y + 1.4, z, 0.4, 0.2, 0.4, 0, 0x4a4e52);
		for (let k = 0; k < 6; k++) GD.cyl('farbe', x + 0.3, y + 0.3 + k * 0.42, z + 0.1, 0.05, 0.04, 0.42, 6, k % 2 ? 0xf2f2f2 : 0xc8352e); GD.kugel?.('farbe', x + 0.8, y + 0.5, z - 0.2, 0.2, 10, 0xf2f2ee); W.sperren.kreis(x, z, 1.2, { haus: true, oben: y + 3, top: y + 3 }); }
	// Schloss Wernigerode: lange Front mit Rundturm und Erkertürmen, Schieferdächer (Silhouette)
	{ const x = 5062, z = 13462, y = sockel(GD, x, z, 3.2, 2.2, -0.15), ry = -0.15; giebelHaus(GD, x, y, z, 2.2, 0.8, 0.65, 0.4, ry, 0xdcd2bc, 0x4a5058); giebelHaus(GD, x - 0.3, y, z + 0.1, 0.9, 1.2, 0.9, 0.35, ry + PI / 2, 0xcdc2aa, 0x4a5058);
		for (const [dx, dz, hh, rr] of [[0.95, -0.35, 1.1, 0.22], [-0.9, 0.3, 0.9, 0.18], [0.1, -0.5, 1.5, 0.15]]) { GD.cyl('farbe', x + dx, y, z + dz, rr, rr, hh, 8, 0xd8cdb4); spitze(GD, x + dx, y + hh, z + dz, rr + 0.05, rr * 4, 0x3f454c, 8); }
		W.sperren.kreis(x, z, 1.4, { haus: true, oben: y + 2, top: y + 2 }); }
	// Burg Falkenstein: Ringmauer, Bergfried mit Spitzhelm, Wohnbauten mit orangen Dächern
	{ const x = 5012, z = 13502, y = sockel(GD, x, z, 3.0, 2.2); for (const [dx, dz, w, d] of [[0, 0.9, 2.4, 0.12], [0, -0.9, 2.4, 0.12], [1.2, 0, 0.12, 1.8], [-1.2, 0, 0.12, 1.8]]) GD.box('bruchBraun', x + dx, y + 0.25, z + dz, w, 0.5, d, 0, 0xc2b9a4);
		GD.cyl('farbe', x + 0.5, y, z - 0.1, 0.24, 0.24, 1.2, 8, 0xd3c8b0); spitze(GD, x + 0.5, y + 1.2, z - 0.1, 0.3, 0.7, 0x4a5058, 8); giebelHaus(GD, x - 0.5, y, z + 0.4, 0.9, 0.5, 0.35, 0.25, 0, 0xe8dfc8, 0xc4623a); giebelHaus(GD, x - 0.6, y, z - 0.4, 0.7, 0.4, 0.3, 0.22, 0, 0xe8dfc8, 0xc4623a);
		W.sperren.kreis(x, z, 1.4, { haus: true, oben: y + 2, top: y + 2 }); }
	// Dom Halberstadt: Langhaus, zwei Westtürme mit roten Spitzhelmen
	{ const x = 5040, z = 13506, y = sockel(GD, x, z, 3.2, 2.0), ry = 0.1; giebelHaus(GD, x + 0.1, y, z, 2.2, 0.8, 0.7, 0.4, ry, 0xcfc7b3, 0x4d5560);
		for (const sg of [-1, 1]) { const px = x - 1.2 + 0.0, pz = z + sg * 0.3; GD.box('farbe', px, y + 0.8, pz, 0.35, 1.6, 0.35, ry, 0xd7cfbb); spitze(GD, px, y + 1.6, pz, 0.28, 1.1, 0x8a3028, 4); }
		W.sperren.kreis(x, z, 1.4, { haus: true, oben: y + 3, top: y + 3 }); }
	// Bahnhof Drei Annen Hohne mit kleinem Zug auf dem Gleis
	{ const x = 5072, z = 13492, y = sockel(GD, x, z, 3.2, 1.6), ry = 0.35; giebelHaus(GD, x, y, z - 0.35, 1.5, 0.55, 0.45, 0.35, ry, 0x8a5a40, 0x4d5560, 0x2e2018);
		const gl = 3.0, ex = Math.cos(ry), ez = -Math.sin(ry); for (let i = 0; i < 2; i++) GD.box('farbe', x + (i ? 0.03 : -0.03) - ez * 0.35 * 0, y + 0.05, z + 0.35, gl, 0.03, 0.03, ry, 0x6b6e72);
		GD.box('farbe', x - 0.6, y + 0.15, z + 0.4, 0.55, 0.22, 0.2, ry, 0x1c1d1f); GD.cyl('farbe', x - 0.5, y + 0.25, z + 0.4, 0.07, 0.07, 0.18, 6, 0x1c1d1f); for (let k = 0; k < 3; k++) GD.box('farbe', x + 0.0 + k * 0.5, y + 0.15, z + 0.4, 0.45, 0.2, 0.18, ry, k % 2 ? 0xb8332e : 0x8a1f24);
		W.sperren.kreis(x, z, 1.4, { haus: true, oben: y + 1, top: y + 1 }); }
	// Café-Wien-Ensemble: drei Fachwerkhäuser in einer Zeile (Breite Straße)
	{ const x = 5090, z = 13470, y = sockel(GD, x, z, 1.6, 3.0, 0); for (let i = 0; i < 3; i++) giebelHaus(GD, x, y, z - 1.0 + i * 1.0, 1.1, 0.8, 0.55 + (i % 2) * 0.1, 0.38, PI / 2, [0xe8e0c8, 0xd9b77a, 0xcfd4b0][i], [0xbf5a38, 0x6a4a3a, 0xbf5a38][i], 0x3b2a1f);
		W.sperren.kreis(x, z, 1.8, { haus: true, oben: y + 1.2, top: y + 1.2 }); }
	// Blumenuhr: Rundbeet in Rot/Weiß/Gelb mit Zeigern
	{ const x = 5020, z = 13484; GD.cyl('farbe', x, hy(x, z), z, 0.9, 0.9, 0.12, klein ? 12 : 24, 0x4f7a3a); GD.cyl('farbe', x, hy(x, z) + 0.12, z, 0.6, 0.6, 0.02, klein ? 12 : 24, 0xd9c14a); GD.cyl('farbe', x, hy(x, z) + 0.13, z, 0.35, 0.35, 0.02, klein ? 12 : 24, 0xc23a3e); GD.box('farbe', x, hy(x, z) + 0.17, z + 0.25, 0.04, 0.02, 0.5, 0, 0xf2f2ee); GD.box('farbe', x + 0.15, hy(x, z) + 0.17, z, 0.3, 0.02, 0.04, 0, 0xf2f2ee); }
	// Heckenlabyrinth (Luftbild: etwa 24 × 17 m bei x 5054–5078, z 13492–13509) als niedrige Hecken mit Gasse
	if (!klein) for (const [x0, z0, x1, z1] of [[5054, 13492, 5078, 13492], [5054, 13509, 5078, 13509], [5054, 13492, 5054, 13509], [5078, 13492, 5078, 13509], [5060, 13497, 5072, 13497], [5060, 13503, 5072, 13503], [5066, 13497, 5066, 13503]]) { const l = Math.hypot(x1 - x0, z1 - z0); GD.box('gras', (x0 + x1) / 2, hy((x0 + x1) / 2, (z0 + z1) / 2) + 0.6, (z0 + z1) / 2, x1 === x0 ? 0.7 : l, 1.2, z1 === z0 ? 0.7 : l, 0, 0x3f6a34); }
}
