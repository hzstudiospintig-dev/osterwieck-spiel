// Wernigerode, Paket C (31.12.2026): Burghotel (Hasserode, Stufenbau mit Hochhausflügel 37 m, Flachdächer, Innenhof) und Sporthotel (großes Walmdach, Tennisplätze nördlich), Namen abgewandelt.
// Burghotel: Street View aus ca. 120 m (helle Putzfassaden, Fensterraster, abgestufte Flügel, Eingangsvordach) + Luftbild (Flachdächer beige mit Technikaufbauten, zwei rotbraune Anbaudächer im Westen).
// Sporthotel: Luftbild (zwei rotbraune Pfannen-Dachflächen, Firstkante, Anbau mit Flachdach im Osten); Wandaufbau geschätzt (Street View lieferte nur Innenansichten).
import { ST, komplex, fensterReihen, ohneUeberlapp, rechteck, zuWelt } from './wernigerode_bahn_bau.js';
import { schriftQuad } from './wernigerode_gewerbe_stoffe.js';

const PI = Math.PI, hy = (x, z) => ST.hy(x, z);
const sperr = (W, b) => { for (const f of b.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben }); };
const seite = n => Math.abs(n[2]) > Math.abs(n[0]) ? (n[2] < 0 ? 'N' : 'S') : (n[0] < 0 ? 'W' : 'O');

export function hotels(W, c, GM, GD, O) {
	const klein = ST.klein;
	// ---------- Burghotel ----------
	for (const b of O.hotel_b || []) {
		const haupt = b.area > 1000;
		komplex(GM, GD, b, { dach: 'dachMatt', dachFarbe: 0x9a4a3a, flach: 'putzGlatt', flachFarbe: 0xd2cdbf, traufe: 0x9a9ea0,
			wand: I => { if (I.L < 1.2 || I.H < 0.6) return null; const sd = seite(I.n), hoch = I.ymax - I.ymin > 20;
				return { zonen: [[Infinity, 'putzGlatt', hoch ? 0xe9e5d9 : 0xe1dacb]], fuss: 1.4, basis: I.g, sockel: I.boden ? { h: 0.7, stoff: 'bruchBraun', farbe: 0xb9b2a2, vor: 0.07 } : null, gesims: { h: 0.55, stoff: 'blech', farbe: 0x9ea3a6, vor: 0.18 },
					oeff: J => { const o = [];
						if (haupt && J.L > 5) { o.push(...fensterReihen(J, { etage: 3.2, bruestung: 1.0, w: 1.7, h: 1.55, abstand: 2.5, rand: 1.0, obenFrei: 0.9, rahmen: 0xf0eee6, kreuz: 1, tiefe: 0.24, bank: true, bankFarbe: 0xcfc9b8, dunkel: 0.4 }));
							if (I.boden && sd === 'S' && J.L > 12) o.push({ u0: (J.umin + J.umax) / 2 - 2.2, y0: J.ymin + 0.004, w: 4.4, h: 3.4, art: 'fenster', kreuz: 3, rahmen: 0x2f353a, tiefe: 0.4, bank: false, dunkel: 0.15 }); }
						else if (J.L > 3) o.push(...fensterReihen(J, { etage: 3, bruestung: 1.0, w: 1.3, h: 1.4, abstand: 2.4, rand: 0.9, obenFrei: 0.8, rahmen: 0xf0eee6, kreuz: 1, tiefe: 0.22, dunkel: 0.4 }));
						return ohneUeberlapp(o); },
					fertig: haupt && hoch && sd === 'S' && I.L > 8 ? (K => { const p = zuWelt(K.A, K.umin + K.L * 0.5, K.ymax - 2.0, 0.07); schriftQuad(GD, 'hotelBurg', p[0], p[1], p[2], Math.atan2(K.A.nx, K.A.nz), Math.min(K.L - 1, 9.5), 0x3d4a58); }) : null };
			} });
		sperr(W, b);
		if (haupt) { // Dachaufbauten (Lüftung, Aufzugsmaschinenhaus) auf den Flachdächern
			const R = rechteck(b.f[0]); for (const [u, v, w, d, h] of [[-0.15, -0.1, 5.5, 4.0, 2.6], [0.28, 0.22, 3.0, 2.5, 1.8], [-0.3, 0.25, 2.2, 2.2, 1.4]]) { const px = R.x + u * R.a * R.c - v * R.b * R.s, pz = R.z + u * R.a * R.s + v * R.b * R.c; GM.box('putzGlatt', px, b.oben + h / 2, pz, w, h, d, -R.ang, 0xd8d3c6); GD.box('farbe', px, b.oben + h + 0.05, pz, w + 0.3, 0.1, d + 0.3, -R.ang, 0x8a8e92); }
		}
	}
	// ---------- Sporthotel ----------
	for (const [cx, cz] of [[7368, 16520], [7385, 16520]]) tennis(GD, cx, cz, klein);
	for (const b of O.hotel_a || []) {
		const haupt = b.area > 1000;
		komplex(GM, GD, b, { dach: 'dachRot', dachFarbe: 0xc9a58f, flach: 'kies', flachFarbe: 0x8a8984, traufe: 0x5b3a2a, first: 0x6a3a28,
			wand: I => { if (I.L < 1.2 || I.H < 0.6) return null; const sd = seite(I.n);
				return { zonen: [[Infinity, 'putzGlatt', 0xf1e8d6]], fuss: 1.4, basis: I.g, sockel: I.boden ? { h: 0.6, stoff: 'bruchBraun', farbe: 0xb9b2a2, vor: 0.07 } : null, gesims: { h: 0.3, stoff: 'farbe', farbe: 0xd7cfbd, vor: 0.12 },
					oeff: J => { const o = [];
						if (haupt && J.L > 6) { o.push(...fensterReihen(J, { etage: 3.1, bruestung: 1.0, w: 1.25, h: 1.5, abstand: 2.7, rand: 1.2, obenFrei: 1.2, rahmen: 0xfafaf6, kreuz: 1, tiefe: 0.24, bank: true, bankFarbe: 0xe8e2d2, dunkel: 0.4 }));
							if (I.boden && sd === 'S' && J.L > 14) { o.push({ u0: (J.umin + J.umax) / 2 - 1.5, y0: J.ymin + 0.004, w: 3.0, h: 2.7, art: 'tuer', glasOben: true, tuer: 0x39424a, rahmen: 0x39424a, tiefe: 0.35, sturz: 0xdcd4c2 }); } }
						else if (J.L > 3) o.push(...fensterReihen(J, { etage: 3, bruestung: 1.0, w: 1.2, h: 1.4, abstand: 2.4, rand: 0.9, obenFrei: 0.8, rahmen: 0xfafaf6, kreuz: 1, tiefe: 0.22, dunkel: 0.4 }));
						return ohneUeberlapp(o); },
					fertig: haupt && sd === 'S' && I.L > 14 ? (K => { const p = zuWelt(K.A, K.umin + K.L * 0.5, Math.min(K.ymax - 1.3, K.ymin + 6.2), 0.07); schriftQuad(GD, 'hotelSport', p[0], p[1], p[2], Math.atan2(K.A.nx, K.A.nz), Math.min(K.L - 2, 8.5), 0x1d3f7a); }) : null };
			} });
		sperr(W, b);
	}
}

// Tennisplatz (Sand, rotbraun) 10,9 × 23,8 m mit Linien, Netz und Zaun – Lage und Größe aus dem Luftbild (zwei Plätze nördlich des Sporthotels)
function tennis(GD, cx, cz, klein) {
	const w = 7.5, l = 12.5, y = (x, z) => hy(x, z) + 0.06, P = (a, b) => [cx + a, y(cx + a, cz + b), cz + b];
	GD.vier('putzGlatt', P(-w, -l), P(w, -l), P(w, l), P(-w, l), [0, 0], [4, 0], [4, 4], [0, 4], 0xb9573a);
	for (const [a, b, c, d] of [[-4.1, -11.9, 4.1, -11.9], [-4.1, 11.9, 4.1, 11.9], [-4.1, -11.9, -4.1, 11.9], [4.1, -11.9, 4.1, 11.9], [0, -6.4, 0, 6.4], [-4.1, -6.4, 4.1, -6.4], [-4.1, 6.4, 4.1, 6.4]]) { const lx = (a + c) / 2, lz = (b + d) / 2; GD.box('farbe', cx + lx, y(cx + lx, cz + lz) + 0.01, cz + lz, Math.abs(c - a) < 0.1 ? 0.07 : Math.abs(c - a), 0.01, Math.abs(d - b) < 0.1 ? 0.07 : Math.abs(d - b), 0, 0xf2f0e8); }
	GD.box('gitter', cx, y(cx, cz) + 0.5, cz, 0.04, 1.0, 10.8, 0, 0xe8e8e8);
	if (!klein) { const h = 3.6; for (const [a, b, c, d] of [[-w, -l, w, -l], [-w, l, w, l], [-w, -l, -w, l], [w, -l, w, l]]) { const lx = (a + c) / 2, lz = (b + d) / 2, ll = Math.hypot(c - a, d - b); GD.box('gitter', cx + lx, y(cx + lx, cz + lz) + h / 2, cz + lz, c === a ? 0.03 : ll, h, d === b ? 0.03 : ll, 0, 0x4a5a46); } }
}
