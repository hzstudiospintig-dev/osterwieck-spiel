// Wernigerode, Paket „bahn“: die drei Stadtkirchen nach LoD2-Hülle und Commons-Fotos (nur angesehen):
//  · St. Sylvestri (0003Qy72): ocker Sandstein (Lisenen, Gesimse, Eckquader) und kleinteiliger brauner Bruchstein, hohe Spitzbogenfenster mit Maßwerk und Bleiverglasung,
//    Strebepfeiler mit bemoosten Kappen, Schieferdächer mit Gauben, Westturm mit Schallluken, Uhr und Spitzhelm
//  · Liebfrauen (0003Qy9U): dunkler Bruchstein, große rotbraune (gedämpfte) Ziegeldächer, romanische Rundbogenfenster, schlanker Turm mit Uhr, vier Ecktürmchen, Kreuz
//  · St. Johannis (0003QnGm): Hallenkirche mit blaugrauem Schieferdach und Gauben, weiß verputzter Westturm mit Uhr, Kirchhof mit Rasen und Wegschleife (Luftbild „KLG 0568“)
// Dazu Portale mit Stufen, Strebepfeiler, Turmuhren (Minute aus Date.now), Wetterhahn/Kreuz, Traufrinnen mit Fallrohren, First, Kirchhof mit Rasen, Weg, Mauer, Grabsteinen.
import * as THREE from 'three';
import { newell, baueDach } from './brocken_geo.js';
import { uhrGeo } from './wernigerode_bahn_stoffe.js';
import { pflasterGeo } from './wernigerode_teile.js';
import { ST, komplex, ohneUeberlapp, rechteck, imPoly2, kastenU, zuWelt } from './wernigerode_bahn_bau.js';

const PI = Math.PI;
const KIRCHEN = {
	'0003Qy72': { name: 'Sylvestri', stein: 'bruchBraun', tint: 0xece4d6, lisFarbe: 0xd2c8b4, dach: 'schieferHell', fenster: 'spitz', ab: 4.3, w: 1.15, uhr: 'uhrDunkel', portal: [-1, 0.2], rahmen: 0xd8c8a4, knauf: 'kreuz', pfeiler: true, gauben: 6.5, glas: [0xffffff, 0xa8c0e0, 0xe0b890], mauer: true },
	'0003Qy9U': { name: 'Liebfrauen', stein: 'bruchBraun', tint: 0xf2d6cc, lisFarbe: 0xdcc4b4, portalRund: true, dach: 'dachMatt', dachTint: 0xd9c9c0, fenster: 'rund', ab: 4.6, w: 1.2, uhr: 'uhrBlau', portal: [0.2, 1], rahmen: 0xa99d86, knauf: 'kreuz', pfeiler: false, gauben: 0, helm: 'schieferHell', hochAb: 11.9, glas: [0xffffff, 0xb0c4dc, 0xd8c098], mauer: true },
	'0003QnGm': { name: 'Johannis', stein: 'bruchBraun', tint: 0xe8e2d6, lisFarbe: 0xd8d0be, dach: 'schieferHell', fenster: 'rund', ab: 3.8, w: 1.1, uhr: 'uhrDunkel', portal: [0, 1], rahmen: 0xd2c6a6, knauf: 'hahn', pfeiler: true, turmPutz: 0xf6f1e4, gauben: 3.4, portalRund: true, glas: [0xffffff, 0xb4c8e4, 0xe4c49a], mauer: false },
};
const ids = Object.keys(KIRCHEN);

// Lücken der LoD2-Hülle schließen: jeder Teilgrundriss als um 0,7 m eingezogener Kern bis zur mittleren Traufhöhe der Wände in der Nähe
function fuellen(M, b, ringe, K) {
	const g = b.g, kopf = a => Array.from({ length: a.length / 3 }, (_, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]), wanden = [];
	for (const w of b.w) { const P = kopf(w), n = newell(P); if (Math.abs(n[1]) > 0.045) continue; let cx = 0, cz = 0; for (const p of P) { cx += p[0]; cz += p[2]; } wanden.push({ x: cx / P.length, z: cz / P.length, y: Math.max(...P.map(p => p[1])) }); }
	for (const r of ringe) {
		const pts = []; for (let i = 0; i < r.length; i += 2) if (!pts.length || Math.hypot(r[i] - pts[pts.length - 1][0], r[i + 1] - pts[pts.length - 1][1]) > 0.3) pts.push([r[i], r[i + 1]]);
		if (pts.length > 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.3) pts.pop(); if (pts.length < 3) continue;
		let cx = 0, cz = 0, rad = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length; for (const p of pts) rad = Math.max(rad, Math.hypot(p[0] - cx, p[1] - cz));
		let ar = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], c2 = pts[(i + 1) % pts.length]; ar += a[0] * c2[1] - c2[0] * a[1]; } if (Math.abs(ar / 2) < 8) continue;
		const nah = wanden.filter(q => Math.hypot(q.x - cx, q.z - cz) < rad + 1.5).map(q => q.y).sort((a, c2) => a - c2); if (nah.length < 3) continue;
		const top = nah[nah.length >> 1]; if (top < g + 3) continue;
		const ein = pts.map((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], c2 = pts[(i + 1) % pts.length]; let nx = 0, nz = 0; for (const [q, sg] of [[a, 1], [c2, 1]]) { const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; nx += dx / l; nz += dz / l; } const l = Math.hypot(nx, nz) || 1; let ix = p[0] + nx / l * 0.7, iz = p[1] + nz / l * 0.7; if (!imPoly2(ix, iz, r)) { ix = p[0] - nx / l * 0.7; iz = p[1] - nz / l * 0.7; } return [ix, iz]; });
		const y0 = g - 0.5, rev = ar < 0;
		for (let i = 0; i < ein.length; i++) { const A = ein[i], B = ein[(i + 1) % ein.length]; if (Math.hypot(B[0] - A[0], B[1] - A[1]) < 0.3) continue; const lq = Math.hypot(B[0] - A[0], B[1] - A[1]);
			const q = [[A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], top, B[1]], [A[0], top, A[1]]], n = newell(q), mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
			const P = imPoly2(mx + n[0] * 0.3, mz + n[2] * 0.3, ein) ? q.slice().reverse() : q; M.vier(K.stein, P[0], P[1], P[2], P[3], [0, 0], [lq, 0], [lq, top - y0], [0, top - y0], K.tint); }
		baueDach(M, ein.map(p => [p[0], top, p[1]]), 'schieferHell', 0xb0b0b4);
	}
}
function kirche(W, c, M, D, b, K) {
	const S = ST.S, hy = ST.hy, g = b.g, liste = ST.fenster[K.name] = [];
	const ringe = b.f.filter(f => f.length >= 6), kopf = a => Array.from({ length: a.length / 3 }, (_, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]);
	let top = 0, apex = null;
	for (const w of b.w.concat(b.d)) for (const p of kopf(w)) if (p[1] > (apex ? apex[1] : -1e9)) apex = p;
	for (const w of b.w) { const P = kopf(w), n = newell(P); if (Math.abs(n[1]) < 0.045) top = Math.max(top, Math.max(...P.map(p => p[1]))); }
	// Portale: beste Bodenwand zur gewünschten Richtung, dazu eine Seitentür
	const kand = [];
	b.w.forEach((w, i) => { const P = kopf(w), n = newell(P), hn = Math.hypot(n[0], n[2]); if (hn < 0.9) return; let cx = 0, cz = 0, y0 = 1e9, y1 = -1e9; for (const p of P) { cx += p[0]; cz += p[2]; y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } cx /= P.length; cz /= P.length;
		let L = 0; for (const p of P) for (const q of P) L = Math.max(L, Math.hypot(p[0] - q[0], p[2] - q[2])); if (y0 - g > 1.2 || L < 3.4 || y1 - y0 < 6) return;
		let nx = n[0] / hn, nz = n[2] / hn; if (ringe.some(r => imPoly2(cx + nx * 0.25, cz + nz * 0.25, r)) && !ringe.some(r => imPoly2(cx - nx * 0.25, cz - nz * 0.25, r))) { nx = -nx; nz = -nz; }
		kand.push({ i, L, nx, nz, score: L * (0.6 + Math.max(0, nx * K.portal[0] + nz * K.portal[1])) }); });
	kand.sort((a, c2) => c2.score - a.score); const haupt = kand[0]?.i, seite = kand.find(q => q !== kand[0] && Math.abs(q.nx * kand[0].nx + q.nz * kand[0].nz) < 0.7)?.i;
	const glasTon = i => K.glas[i % K.glas.length];
	komplex(M, D, b, {
		dach: K.dach, dachFarbe: K.dachTint ?? 0xffffff, flach: 'schieferHell', flachFarbe: 0xdcdcdc, helm: K.helm || 'schieferHell', hochAb: K.hochAb ?? 17, steilSchiefer: true,
		traufe: 0xa8adb0, first: K.dach === 'dachMatt' ? 0x6a3f33 : 0x4f545c, gauben: K.gauben ? { ab: K.gauben } : null,
		wand: I => {
			const turm = I.ymax - g > 14 && (I.L < 9.5 || !!K.turmPutz), putz = K.turmPutz && I.ymax - g > 15;
			const zonen = putz ? [[Infinity, 'putzD', K.turmPutz]] : [[Infinity, K.stein, K.tint]];
			const rec = { idx: I.idx, L: +I.L.toFixed(1), H: +(I.ymax - I.ymin).toFixed(1), z: +(I.ymin - g).toFixed(1), art: [] };
			return {
				zonen, fuss: 1.5, basis: g, ecken: I.L > 3.2 && I.H > 5 ? { b: 0.5, stoff: 'sandstein', farbe: K.lisFarbe, vor: 0.07 } : null, gesims: I.H > 4 ? { h: 0.4, stoff: 'sandstein', farbe: K.lisFarbe, vor: 0.2 } : null,
				sockel: I.boden && I.H > 4 ? { h: 0.55, stoff: 'sandstein', farbe: K.lisFarbe, vor: 0.06 } : null,
				baender: turm && I.H > 12 ? [[Math.max(4, I.H * 0.42), 0.28, 0.12], [I.H - 9.2, 0.28, 0.12]] : null, baenderFarbe: K.lisFarbe,
				fertig: R => { rec.n = R.oeff.length; rec.fenster = R.oeff.filter(q => q.art !== 'luke' && q.art !== 'tuer').length; rec.luken = R.oeff.filter(q => q.art === 'luke').length; rec.tueren = R.oeff.filter(q => q.art === 'tuer').length; if (rec.n) liste.push(rec); },
				oeff: J => {
					const o = [], um = (J.umin + J.umax) / 2, spitzGiebel = J.poly.filter(p => p[1] > J.ymax - 0.05).length === 1;
					if (I.idx === haupt || I.idx === seite) {
						const gross = I.idx === haupt, w = gross ? 2.3 : 1.5, h = gross ? 3.9 : 2.8;
						o.push({ u0: um - w / 2, y0: J.ymin + 0.004, w, h, art: 'tuer', bogen: K.portalRund ? 'rund' : 'spitz', tuer: K.portalRund ? 0x8a5a2e : 0x4a2f1f, tuerFuellung: K.portalRund ? 0x7a4c26 : undefined, tiefe: 0.55, rahmen: 0x3a2a20, laibFarbe: 0xe0d2b0, R: w * 0.95 });
						if (K.portalRund) for (const sg of [-1, 1]) for (const dd of [0.12, 0.34]) { const m = zuWelt(J.A, um + sg * (w / 2 + dd), J.ymin, 0.2); D.cyl('farbe', m[0], J.ymin, m[2], 0.07, 0.07, h * 0.62, 8, 0xd8c8aa); }
						kastenU(D, J.A, 'farbe', um - w / 2 - 0.5, um + w / 2 + 0.5, J.ymin - 0.2, J.ymin + 0.14, 0, 0.9, 0xb4ac9c); kastenU(D, J.A, 'farbe', um - w / 2 - 0.3, um + w / 2 + 0.3, J.ymin + 0.14, J.ymin + 0.28, 0, 0.55, 0xc0b8a8);
						kastenU(D, J.A, 'farbe', um - w / 2 - 0.35, um - w / 2 - 0.05, J.ymin, J.ymin + h * 0.62, 0, 0.18, K.lisFarbe); kastenU(D, J.A, 'farbe', um + w / 2 + 0.05, um + w / 2 + 0.35, J.ymin, J.ymin + h * 0.62, 0, 0.18, K.lisFarbe);
					}
					const bog = K.fenster, mk = (u0, y0, w, h, i) => ({ u0, y0, w, h, bogen: bog, tiefe: 0.55, glas: 'glasK', glasFarbe: glasTon(i), masswerk: bog === 'spitz' ? K.rahmen : false, rahmen: K.rahmen, kreuz: 0, bank: true, bankFarbe: K.lisFarbe, bankVor: 0.2 });
					if (J.L > 2.2) {
						if (turm) {
							const t0 = J.ymax - 6.6;
							if (J.L > 2.6) o.push({ u0: um - 0.5, y0: t0, w: 1.0, h: 2.9, bogen: bog === 'rund' ? 'rund' : 'spitz', tiefe: 0.8, art: 'luke', glas: 'glasC', dunkel2: 0x0e1012 });
							if (J.L > 4.8) { o.push({ u0: um - 1.7, y0: t0 + 0.2, w: 0.9, h: 2.6, bogen: 'spitz', tiefe: 0.8, art: 'luke', dunkel2: 0x0e1012 }); o.push({ u0: um + 0.8, y0: t0 + 0.2, w: 0.9, h: 2.6, bogen: 'spitz', tiefe: 0.8, art: 'luke', dunkel2: 0x0e1012 }); }
							if (J.H > 12 && J.L > 2.8) o.push(mk(um - 0.45, J.ymin + J.H * 0.34, 0.9, 2.6, 1));            // Turmfenster im Mittelgeschoss
							for (const f of [0.18, 0.58]) if (J.H > 14) o.push({ u0: um - 0.13, y0: J.ymin + J.H * f, w: 0.26, h: 1.1, tiefe: 0.6, art: 'luke' });
							if (J.H > 6 && J.L > 2.8 && I.ymax - g > top - g - 0.5) { const yc = J.ymax - 3.2 - (K.name === 'Sylvestri' ? 1.5 : 0), rr = Math.min(1.1, J.L * 0.3), m = zuWelt(J.A, um, yc, 0.1), ry = Math.atan2(J.A.nx, J.A.nz), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0));
								D.geo('uhr', uhrGeo(rr, K.uhr), new THREE.Matrix4().compose(new THREE.Vector3(...m), q, new THREE.Vector3(1, 1, 1)), 0xffffff); const m2 = zuWelt(J.A, um, yc, 0.06); D.geo('farbe', new THREE.CircleGeometry(rr + 0.12, 30), new THREE.Matrix4().compose(new THREE.Vector3(...m2), q, new THREE.Vector3(1, 1, 1)), 0xc9a23c); }
						} else if (J.H > 3.8 && !putz) {
							const ab = K.ab, n = J.L > K.w + 1.5 ? Math.max(1, Math.floor((J.L - 1.2) / ab)) : 0;
							if (n >= 1) {
								const off = (J.L - ((n - 1) * ab + K.w)) / 2, hh = Math.max(1.6, Math.min(5.6, J.H - 3.0)), y0 = J.ymin + Math.max(1.2, Math.min(3.4, (J.H - hh) * 0.5 + 0.6));
								for (let i = 0; i < n; i++) o.push(mk(J.umin + off + i * ab, y0, K.w, hh, i + I.idx));
								if (K.pfeiler && !ST.klein && I.boden && J.H > 6.5) for (let i = 1; i < n; i++) { const uc = J.umin + off + (i - 1) * ab + K.w + (ab - K.w) / 2, hp = J.ymax - 1.6 - J.ymin;
									kastenU(M, J.A, K.stein, uc - 0.38, uc + 0.38, J.ymin - 0.3, J.ymin + hp * 0.78, 0, 0.95, K.tint); kastenU(M, J.A, K.stein, uc - 0.3, uc + 0.3, J.ymin + hp * 0.78, J.ymin + hp * 0.93, 0, 0.62, K.tint); kastenU(D, J.A, 'farbe', uc - 0.4, uc + 0.4, J.ymin + hp * 0.78 - 0.04, J.ymin + hp * 0.78 + 0.1, 0, 1.0, 0x8d9a74); }
							}
							if (spitzGiebel && J.L > 5 && J.H > 7) { const wr = 1.3; o.push({ u0: um - wr / 2, y0: J.ymax - 3.6, w: wr, h: wr, bogen: 'rund', tiefe: 0.5, glas: 'glasK', glasFarbe: glasTon(2), rahmen: K.rahmen, kreuz: 0, bank: false }); }   // Giebelfenster
						}
					}
					const aussen = o.filter(q => { const m = zuWelt(J.A, q.u0 + q.w / 2, q.y0 + q.h / 2, 0.7); return !ringe.some(r => imPoly2(m[0], m[2], r)); });   // Öffnungen, die in ein Nachbarteil ragen, entfallen
					return ohneUeberlapp(aussen);
				},
			};
		},
	});
	fuellen(M, b, ringe, K);
	// Kegelhelme (Apsis-/Treppentürmchen): unten war die Haube hohl → Boden aus dem Fußring der Dreiecke schließen (Liebfrauen, 31.12.2026)
	{ const cl = new Map();
		for (const w of b.d) { const P = kopf(w), n = newell(P); if (n[1] < 0.2 || n[1] > 0.9) continue; const ap = P.reduce((a2, p) => p[1] > a2[1] ? p : a2); if (ap[1] - g < 8) continue; const key = ap.map(v => Math.round(v * 4)).join(','); let e = cl.get(key); if (!e) cl.set(key, e = { ap, pts: [] }); for (const p of P) if (p[1] < ap[1] - 0.3) e.pts.push(p); }
		for (const { pts } of cl.values()) { if (pts.length < 3) continue; const y = Math.min(...pts.map(p => p[1])), base = pts.filter(p => p[1] < y + 0.35), u = []; for (const p of base) if (!u.some(q => Math.hypot(q[0] - p[0], q[2] - p[2]) < 0.05)) u.push(p);
			if (u.length < 3) continue; let mx = 0, mz = 0; for (const p of u) { mx += p[0]; mz += p[2]; } mx /= u.length; mz /= u.length; u.sort((p, q) => Math.atan2(p[2] - mz, p[0] - mx) - Math.atan2(q[2] - mz, q[0] - mx));
			baueDach(M, u.map(p => [p[0], y + 0.02, p[2]]), 'schieferHell', 0x7a7e86); baueDach(M, u.map(p => [p[0], y + 0.02, p[2]]).reverse(), 'schieferHell', 0x7a7e86); } }
	for (const f of ringe) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben });
	if (apex) { const [x, y, z] = apex;
		D.kugel('farbe', x, y + 0.2, z, 0.3, 12, 0xd7b24a); D.cyl('farbe', x, y + 0.3, z, 0.04, 0.03, 2.0, 6, 0x3a3d40);
		if (K.knauf === 'kreuz') { D.box('farbe', x, y + 2.0, z, 0.08, 1.1, 0.08, 0, 0xd7b24a); D.box('farbe', x, y + 2.25, z, 0.55, 0.08, 0.08, 0.6, 0xd7b24a); }
		else { D.box('farbe', x + 0.3, y + 1.7, z, 0.7, 0.4, 0.03, 0.4, 0x1c1d1f); D.kugel('farbe', x, y + 2.2, z, 0.08, 6, 0xd7b24a); } }
	// Kirchhof: Rasen innerhalb des Weges, Kieswege (Schleife), niedrige Bruchsteinmauer (Sylvestri, Liebfrauen), Grabsteine
	const R = rechteck(b.f[0]), mx = b.m[0], mz = b.m[1], joh = K.name === 'Johannis', rx = R.a / 2 + (joh ? 14 : 6.5), rz = R.b / 2 + (joh ? 12 : 6.5), seg = 56, ell = (f, t) => { const u = Math.cos(t) * rx * f * (1 + 0.12 * Math.cos(t * 2)), v = Math.sin(t) * rz * f; return [R.x + u * R.c - v * R.s, R.z + u * R.s + v * R.c]; };
	{ const flat = []; for (let i = 0; i < seg; i++) flat.push(...ell(0.96, i / seg * PI * 2)); D.geo('gras', pflasterGeo(flat, null, hy, 0.06), null, 0xe8ecd8); }
	const pts = []; for (let i = 0; i <= seg; i++) { const [x, z] = ell(1, i / seg * PI * 2); pts.push([x, hy(x, z) + 0.09, z]); }
	let akt = []; const flush = () => { if (akt.length > 2) D.band('kies', akt, [[-1.1, 0], [1.1, 0]], 0xd0c9b8, false, 2); akt = []; };
	for (const p of pts) { if (W.sperren.pruefe(p[0], p[2], 1.4)) flush(); else akt.push(p); } flush();
	if (K.mauer) for (let i = 0; i < seg; i++) { const t0 = i / seg * PI * 2, t1 = (i + 1) / seg * PI * 2, a = ell(1.18, t0), bq = ell(1.18, t1), L = Math.hypot(bq[0] - a[0], bq[1] - a[1]), mxp = (a[0] + bq[0]) / 2, mzp = (a[1] + bq[1]) / 2;
		if (i % 14 === 0 || i % 14 === 1 || W.sperren.pruefe(mxp, mzp, 0.8)) continue; const h0 = hy(mxp, mzp), ry = Math.atan2(-(bq[1] - a[1]), bq[0] - a[0]);   // Lücken = Tore
		M.box('bruchBraun', mxp, h0 + 0.45, mzp, L + 0.05, 1.5, 0.5, ry, 0xd2c8b6); M.box('sandstein', mxp, h0 + 1.23, mzp, L + 0.05, 0.14, 0.62, ry, 0xd8c9a6); W.sperren.strecke(a[0], a[1], bq[0], bq[1], 0.3, { haus: true, oben: h0 + 1.3, top: h0 + 1.3 }); }
	let k = 0; const rng = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(Math.round(mx * 31 + mz * 17) % 2147483647 || 7);
	for (let t = 0; t < 60 && k < (joh || ST.klein ? 0 : 16); t++) { const a = rng() * PI * 2, d = 1.04 + rng() * 0.1, [x, z] = ell(d, a);
		if (W.sperren.pruefe(x, z, 1.2) || Math.hypot(x - mx, z - mz) < 3) continue; const h = hy(x, z), ry = a + PI / 2 + (rng() - 0.5) * 0.3;
		D.box('farbe', x, h + 0.45, z, 0.55, 0.9, 0.12, ry, 0x8f8c86); D.cyl('farbe', x, h + 0.88, z, 0.275, 0.275, 0.12, 8, 0x8f8c86, false, 0, PI / 2, ry); D.box('farbe', x, h + 0.04, z, 0.7, 0.08, 0.3, ry, 0x6e6c66); k++; }
}

export default {
	ids,
	baue(W, c, M, D) { for (const id of ids) { const b = W.d.bauten.find(q => q.id === id); if (b) try { kirche(W, c, M, D, b, KIRCHEN[id]); } catch (e) { console.error('Kirche', id, e); } } },
	update(W, dt, jetzt) {},
};
