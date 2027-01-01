// Wernigerode, Paket C (31.12.2026): Brauerei am Auerhahnring (Marke abgewandelt: „Auerhahn“). Nach Commons „HasseroederBrauerei“ (nur angesehen: Verwaltung/Besucherbau mit rotbraunen Holzpaneelen,
// weinroten Markisen, weißem Sockel; Glas-Sudhaus in Blaugrün; große weiße Silos mit Stahlgerüst; Tankreihen auf den Dächern; kleiner weißer Schornstein) und dem amtlichen Luftbild (zwei große Hallen
// mit cremeweißem Flachdach und Lichtstreifen, Tankfeld im Westen mit rund 60 Tankköpfen, Rundtanks am Südrand, LKW-Hof). Maße aus LoD2 (orte.brauerei, 51 Bauten).
// Zylindrische LoD2-Körper (Tanks, Silos) werden als echte Zylinder gebaut, die übrigen Hüllen mit Paneelen, Toren, Fensterbändern.
import * as THREE from 'three';
import { strebe } from './brocken_teile.js';
import { ST, komplex, fensterReihen, ohneUeberlapp, rechteck, zuWelt, schornstein } from './wernigerode_bahn_bau.js';
import { schriftQuad } from './wernigerode_gewerbe_stoffe.js';

const PI = Math.PI, hy = (x, z) => ST.hy(x, z);
const sperr = (W, b) => { for (const f of b.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben }); };
const seite = n => Math.abs(n[2]) > Math.abs(n[0]) ? (n[2] < 0 ? 'N' : 'S') : (n[0] < 0 ? 'W' : 'O');
const lauf = (b) => { const f = b.f[0], xs = f.filter((_, i) => i % 2 === 0), zs = f.filter((_, i) => i % 2); return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...zs) - Math.min(...zs), x: b.m[0], z: b.m[1] }; };

// Holzbau mit roten Pultdächern an der L 85 (Street View 31.12.2026: rötliche Lärchenbretter, Fensterbänder, helle Holzstützen vor den Wänden): Stützenreihe unter der Traufe
function stuetzen(GM, GD, K, I) {
	if (!I.boden) return;
	if (K.L > 4.6 && K.L < 6.5) { // Giebelende: Dach läuft 3 m über, zwei Holzstützen, Außentreppe
		const u = p => (p[0] - K.A.ox) * K.A.ex + (p[2] - K.A.oz) * K.A.ez, L = I.P.filter(p => Math.abs(u(p) - K.umin) < 0.3), R = I.P.filter(p => Math.abs(u(p) - K.umax) < 0.3); if (!L.length || !R.length) return;
		const yl = Math.max(...L.map(p => p[1])) + 0.06, yr = Math.max(...R.map(p => p[1])) + 0.06, a = K.umin - 0.2, e = K.umax + 0.2, P = (uu, y, t) => zuWelt(K.A, uu, y, t), T = 3.1, uv = [[0, 0], [K.L, 0], [K.L, T], [0, T]];
		GM.vier('dachRot', P(a, yl, T), P(e, yr, T), P(e, yr, 0), P(a, yl, 0), ...uv, 0xffffff); GM.vier('farbe', P(a, yl - 0.16, 0), P(e, yr - 0.16, 0), P(e, yr - 0.16, T), P(a, yl - 0.16, T), ...uv, 0x7a5236); GM.vier('farbe', P(a, yl - 0.16, T), P(e, yr - 0.16, T), P(e, yr, T), P(a, yl, T), ...uv, 0x5a6066);
		for (const [uu, yo] of [[K.umin + 0.2, yl], [K.umax - 0.2, yr]]) { const p = P(uu, 0, T - 0.3), y = hy(p[0], p[2]) - 0.1; GM.box('farbe', p[0], (y + yo - 0.1) / 2, p[2], 0.26, yo - 0.1 - y, 0.26, Math.atan2(K.A.nx, K.A.nz), 0xb99a72); }
		if (!ST.klein) { const o = P(K.umin + 0.6, K.ymin + 3.5, 1.2), q = P(K.umax - 0.8, K.ymin + 0.2, 1.2); for (const d of [-0.5, 0.5]) strebe(GD, 'alu', [o[0] + K.A.nx * d, o[1], o[2] + K.A.nz * d], [q[0] + K.A.nx * d, q[1], q[2] + K.A.nz * d], 0.06, 4, 0x8a9096); }
		return;
	}
	if (ST.klein || K.L < 12) return;
	const n = Math.floor(K.L / 5.4), ry = Math.atan2(K.A.nx, K.A.nz);
	for (let k = 0; k <= n; k++) { const p = zuWelt(K.A, K.umin + 0.3 + k * (K.L - 0.6) / n, K.ymin, 1.15), y = hy(p[0], p[2]) - 0.1, h = Math.min(K.ymax - 0.25 - y, 8.6); GM.box('farbe', p[0], y + h / 2, p[2], 0.22, h, 0.22, ry, 0xb99a72); }
	const m = zuWelt(K.A, K.umin + K.L / 2, K.ymax - 0.2, 0.62); GM.box('farbe', m[0], m[1], m[2], K.L + 0.5, 0.12, 1.35, ry, 0xa04a34);
}
// Rundpavillon am Teich (Luftbild: graues Blechdach Ø 23 m mit kleiner Laterne; Wände von der Straße nicht zu sehen, deshalb geschätzt: Glas zwischen Holzstützen)
function pavillon(W, GM, GD, b) {
	const [x, z] = b.m, y = b.g - 0.2, r = Math.sqrt(b.area / PI), R = 11.6, klein = ST.klein, n = klein ? 14 : 28, H = b.oben - b.g, t = H * 0.56;
	GM.cyl('putzGlatt', x, y - 0.6, z, R - 0.3, R - 0.3, 0.75, n, 0xb9b4a8); GM.cyl('trapezV', x, y, z, r, r, 1.0, n, 0x96603f); GM.cyl('glasVor', x, y + 1.0, z, r - 0.1, r - 0.1, t - 1.4, n, 0x50626c); GM.cyl('trapezV', x, y + t - 0.5, z, r, r, 0.6, n, 0x96603f);
	GM.cyl('farbe', x, y + t, z, R, R, 0.22, n, 0x6f777d); GM.cyl('blech', x, y + t + 0.22, z, R, 2.7, H * 0.26, n, 0xaab4bb); GM.cyl('glasVor', x, y + t + 0.2 + H * 0.26, z, 2.4, 2.4, 0.7, n, 0x50626c); GM.cyl('blech', x, y + t + 0.9 + H * 0.26, z, 2.9, 0.05, 0.8, n, 0xaab4bb);
	for (let k = 0; k < 14; k++) { const a = (k + 0.5) / 14 * PI * 2; GM.box('farbe', x + Math.cos(a) * (R - 0.9), y + t / 2, z + Math.sin(a) * (R - 0.9), 0.24, t, 0.24, -a, 0xb99a72); if (!klein) GD.box('farbe', x + Math.cos(a) * r, y + t / 2, z + Math.sin(a) * r, 0.16, t, 0.16, -a, 0x4a3226); }
	W.sperren.kreis(x, z, r + 0.1, { haus: true, oben: b.oben, top: b.oben });
}

export function* brauerei(W, c, GM, GD, O) {
	const B = O.brauerei || [], klein = ST.klein, rot = 0x9a4a36;
	let nBau = 0;
	for (const b of B) {
		if (nBau++ % 5 === 4) yield;
		if (b.id === '0003Pdsl') { pavillon(W, GM, GD, b); continue; }
		const bb = lauf(b), H = b.oben - b.g, rund = (b.w.length >= 40 && b.area < 320) || (b.f[0].length >= 60);
		if (rund) { // Tank / Silo / Rundbehälter: echter Zylinder mit Kuppel, Schweißnähten, Leiter
			const r = Math.sqrt(b.area / PI) * (b.f[0].length >= 60 ? 1.0 : 1.0), x = b.m[0], z = b.m[1], y0 = b.g - 0.3, silo = H > 14, farbe = silo ? 0xeceeef : 0xd8dcde, thin = b.area < 3;
			if (thin) { schornstein(GM, x, y0, z, b.oben, 0.5, 0.5, 0xe8e8e6); GM.box('farbe', x, b.oben - 2.5, z, 0.62, 1.0, 0.62, 0, 0xc0392b); sperr(W, b); continue; }
			GM.cyl('blech', x, y0, z, r, r, H * 0.92, klein ? 10 : 20, farbe); GM.cyl('blech', x, y0 + H * 0.92, z, r, 0.0, Math.min(r * 0.45, H * 0.12), klein ? 10 : 20, farbe);
			if (!klein) { for (let k = 1; k < 5; k++) GD.cyl('farbe', x, y0 + H * k / 5, z, r + 0.05, r + 0.05, 0.12, 20, 0xb9bec2); if (H > 8) strebe(GD, 'farbe', [x + r, y0, z], [x + r, y0 + H * 0.9, z], 0.04, 4, 0x6e747a); GD.cyl('farbe', x, y0 - 0.1, z, r + 0.25, r + 0.25, 0.5, 14, 0x9a9890); }
			W.sperren.kreis(x, z, r + 0.2, { haus: true, oben: b.oben, top: b.oben }); continue;
		}
		const gross = b.area > 8000, halle = b.area > 400, id = b.id.slice(-4);
		const ostBau = b.id === '0003Pdtn' || b.id === '0003Pdto' || b.id === '0003Pdra';
		const holzBau = b.id === '0003Pdt1' || b.id === '0003Pdqi', sudhaus = b.id === '0003PdsD', tankhalle = b.id === '0003PdsE';
		const wandF = ostBau ? 0xe3a07c : gross ? 0xe7e4da : sudhaus ? 0x7fa0b4 : tankhalle ? 0xa14b38 : halle ? 0xdedbd0 : 0xcfcbc0;
		komplex(GM, GD, b, { dach: holzBau ? 'dachRot' : 'zink', dachFarbe: holzBau ? 0xffffff : tankhalle ? 0xa4503a : ostBau ? 0x8a8f94 : 0xdcd9cf, flach: 'putzGlatt', flachFarbe: holzBau ? 0xa8553f : gross ? 0xe6e2d4 : sudhaus ? 0xe8eaea : tankhalle ? 0x9a4a38 : ostBau ? 0xcfccc2 : 0xd6d3c8, traufe: 0x8c9094, hochAb: 4,
			wand: I => { if (I.L < 1.5 || I.H < 0.5) return null; const sd = seite(I.n);
				if (holzBau) return { zonen: [[Infinity, 'trapezV', 0x96603f]], fuss: 1.4, basis: I.g, sockel: I.boden ? { h: 0.4, stoff: 'putzGlatt', farbe: 0xb9b4a8, vor: 0.05 } : null, gesims: { h: 0.35, stoff: 'blech', farbe: 0x8a3f30, vor: 0.12 },
					oeff: J => J.L > 4 ? ohneUeberlapp(fensterReihen(J, { etage: 3.5, bruestung: 0.95, w: 2.0, h: 1.75, abstand: 2.7, rand: 0.9, obenFrei: 0.45, rahmen: 0x4a3226, kreuz: 1, tiefe: 0.22, bank: false, dunkel: 0.35 })) : [], fertig: K => stuetzen(GM, GD, K, I) };
				return { zonen: ostBau ? [[1.0, 'putzGlatt', 0xf2f0ea], [Infinity, 'kassette', 0xa8573d]] : [[Infinity, sudhaus ? 'putzGlatt' : 'kassette', wandF]], fuss: 1.4, basis: I.g, sockel: I.boden && !sudhaus ? { h: 0.8, stoff: 'putzGlatt', farbe: 0xe9e6dc, vor: 0.05 } : null,
					gesims: { h: 0.5, stoff: 'blech', farbe: gross ? 0x8f9ba6 : ostBau ? 0x7a2f33 : 0x9a9ea2, vor: 0.1 },
					oeff: J => { const o = [];
						if (sudhaus) o.push(...fensterReihen(J, { etage: J.H, bruestung: 0.8, w: 2.2, h: J.H - 1.8, abstand: 2.6, rand: 0.8, obenFrei: 0.5, rahmen: 0x35444d, kreuz: 0, tiefe: 0.3, bank: false, dunkel: 0.15, glasFarbe: 0xc2dbea }));
						else if (ostBau && J.L > 8) { o.push(...fensterReihen(J, { etage: 3.4, bruestung: 1.1, w: 3.2, h: 1.8, abstand: 4.4, rand: 1.2, obenFrei: 0.7, rahmen: 0x2d3033, kreuz: 1, tiefe: 0.3, bank: false, dunkel: 0.3 })); if (I.boden && J.L > 12) o.push({ u0: (J.umin + J.umax) / 2 - 1.6, y0: J.ymin + 0.004, w: 3.2, h: 2.7, art: 'fenster', kreuz: 2, rahmen: 0x2d3033, tiefe: 0.3, bank: false, dunkel: 0.2 }); }
						else if (gross && sd === 'W' && I.boden && J.L > 30) { const n = Math.floor(J.L / 12); for (let k = 0; k < n; k++) o.push({ u0: J.umin + (J.L - n * 12) / 2 + k * 12 + 4, y0: J.ymin + 1.1, w: 3.6, h: 4.0, art: 'tor', tiefe: 0.4 }); }
						else if (gross && J.L > 30 && J.H > 8) { const nb = Math.floor((J.L - 4) / 6); for (let k = 0; k < nb; k++) o.push({ u0: J.umin + (J.L - nb * 6) / 2 + k * 6 + 1, y0: J.ymax - 2.8, w: 4.0, h: 1.2, art: 'fenster', kreuz: 2, rahmen: 0x6b727a, tiefe: 0.2, bank: false, dunkel: 0.5 }); }
						else if (halle && !tankhalle && J.L > 10 && I.boden) { const n = Math.floor(J.L / 14); for (let k = 0; k < n; k++) o.push({ u0: J.umin + (J.L - n * 14) / 2 + k * 14 + 4.5, y0: J.ymin + 0.004, w: 4.5, h: Math.min(4.6, J.H - 1.5), art: 'tor', tiefe: 0.35 }); o.push(...fensterReihen(J, { etage: 4, bruestung: 4.5, w: 2.2, h: 1.1, abstand: 4.0, rand: 1.5, obenFrei: 0.8, rahmen: 0x555b61, kreuz: 1, tiefe: 0.2, bank: false, dunkel: 0.5, maxEtagen: 1 })); }
						return ohneUeberlapp(o); },
					fertig: ostBau && b.id === '0003Pdtn' ? (K => { if (sd === 'W' && K.L > 20 || sd === 'S' && K.L > 20) { const p = zuWelt(K.A, K.umin + K.L * 0.5, K.ymax - 1.6, 0.05); schriftQuad(GD, 'brau', p[0], p[1], p[2], Math.atan2(K.A.nx, K.A.nz), Math.min(11, K.L - 2)); }
						if (!klein && (sd === 'W' || sd === 'S') && K.L > 12) { // weinrote Markisen über den Fenstern der Front
							const n = Math.floor((K.L - 3) / 6); for (let k = 0; k < n; k++) { const u = K.umin + (K.L - n * 6) / 2 + k * 6 + 3, p = zuWelt(K.A, u, K.ymin + 3.3, 0.55), ry = Math.atan2(K.A.nx, K.A.nz); GD.box('farbe', p[0], p[1], p[2], 4.4, 0.08, 1.2, ry, 0x7a1f2b, -0.35, 0); } } }) : null };
			} });
		sperr(W, b);
		// Tankfeld: weiße Tankköpfe in Reihen auf der Tankhalle und den Gärkellerdächern (Luftbild: ≈ 6 × 5 Köpfe je Block)
		if (tankhalle) { const R = rechteck(b.f[0]); const nx = 6, nz = 5, dx = (R.a - 6) / (nx - 1), dz = (R.b - 6) / (nz - 1); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const u = -R.a / 2 + 3 + i * dx, v = -R.b / 2 + 3 + j * dz, x = R.x + u * R.c - v * R.s, z = R.z + u * R.s + v * R.c; GM.cyl('blech', x, b.oben - 0.05, z, 2.0, 2.0, 0.7, klein ? 8 : 14, 0xeef0f1); GM.cyl('blech', x, b.oben + 0.65, z, 2.0, 0.5, 0.5, klein ? 8 : 14, 0xeef0f1); } }
		// Dachaufbauten der großen Hallen: Lüfter, Lichtbänder
		if (gross && !klein) { const R = rechteck(b.f[0]); let s = 7; for (let i = 0; i < 40; i++) { s = (s * 16807) % 2147483647; const u = ((s % 1000) / 1000 - 0.5) * (R.a - 10); s = (s * 16807) % 2147483647; const v = ((s % 1000) / 1000 - 0.5) * (R.b - 10), x = R.x + u * R.c - v * R.s, z = R.z + u * R.s + v * R.c; if (W.sperren.pruefe?.(x, z, 0) && false) continue; GD.box('blech', x, b.oben + 0.45, z, 1.6, 0.8, 1.6, -R.ang, 0xc8cccf); GD.box('farbe', x, b.oben + 0.9, z, 1.8, 0.08, 1.8, -R.ang, 0x8e9499); } }
	}
	// LKW-Hof im Nordosten (Luftbild: Reihen dunkler Auflieger) und Rohrbrücke zwischen Silos und Halle
	{ let q = 11; const rnd = () => { q = (q * 16807) % 2147483647; return (q % 1000) / 1000; };
		for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) { if (rnd() < 0.18) continue; const x = 3299 + i * 7.6, z = 13352 + j * 21.5 + rnd() * 2, y = hy(x, z); GD.box('farbe', x, y + 2.1, z, 2.55, 3.4, 13.4, 0.0, rnd() < 0.85 ? 0x2b3038 : 0xe8e8e4); GD.box('farbe', x, y + 0.4, z, 2.3, 0.5, 12.8, 0, 0x1c1d1f); }
		W.sperren.kasten?.(3337, 13415, 38, 66, 0, { haus: true, oben: hy(3337, 13415) + 4, top: hy(3337, 13415) + 4 });
		const A = [3078, 13430], Bp = [3128, 13476], n = 7; for (let k = 0; k <= n; k++) { const px = A[0] + (Bp[0] - A[0]) * k / n, pz = A[1] + (Bp[1] - A[1]) * k / n, y = hy(px, pz); GD.cyl('farbe', px, y, pz, 0.18, 0.18, 9.0 + k * 0.1, 6, 0x8a9096); }
		for (let r = 0; r < 3; r++) strebe(GD, 'alu', [A[0] + r * 0.5, hy(A[0], A[1]) + 9.1, A[1] - r * 0.4], [Bp[0] + r * 0.5, hy(Bp[0], Bp[1]) + 9.7, Bp[1] - r * 0.4], 0.22, 8, 0xc9cdd0); }
}
