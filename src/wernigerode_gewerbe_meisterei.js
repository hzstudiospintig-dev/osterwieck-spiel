// Wernigerode, Paket C (31.12.2026): Autobahnmeisterei an der B 6n/A 36 (x 7411, z 12795): Fahrzeughalle mit Rolltorreihe, zwei Garagenhallen, Werkstatt/Verwaltung, Salzhalle, Soletanks, Schranke mit Pförtnerhaus.
// Nach Luftbild (sechs Hallen um den Hof, Soletanks an der Nordwestecke) und LoD2-Maßen; Street View war an dieser Stelle nicht verfügbar → Wandfarben und Tore geschätzt (kennzeichnend: orangefarbene Rolltore der Straßenmeistereien).
import { ST, komplex, fensterReihen, ohneUeberlapp, rechteck, zuWelt } from './wernigerode_bahn_bau.js';
import { schriftQuad } from './wernigerode_gewerbe_stoffe.js';

const PI = Math.PI, hy = (x, z) => ST.hy(x, z);
const sperr = (W, b) => { for (const f of b.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben }); };
const seite = n => Math.abs(n[2]) > Math.abs(n[0]) ? (n[2] < 0 ? 'N' : 'S') : (n[0] < 0 ? 'W' : 'O');

export function meisterei(W, c, GM, GD, O) {
	const klein = ST.klein, B = O.autobahn || [];
	for (const b of B) {
		if (b.area < 20) continue;     // Funkmast (00000GfK, 46 m) – Gitter, Rest vom Kachelbau
		const fz = b.id === '0003PZq6', salz = b.id === '0003PZq4', werk = b.id === '0003PZq5';
		komplex(GM, GD, b, { dach: 'zink', dachFarbe: salz ? 0x6e5a48 : 0x9a9fa3, flach: 'kies', flachFarbe: 0x8a8984, traufe: 0x7c7f82, hochAb: 3,
			wand: I => { if (I.L < 1.2 || I.H < 0.6) return null; const sd = seite(I.n);
				return { zonen: salz ? [[3.6, 'putzGlatt', 0xa9a59d], [Infinity, 'brett', 0xa67a52]] : [[1.1, 'putzGlatt', 0xb9b5ac], [Infinity, 'trapezV', fz ? 0xdedbd2 : 0xd0cdc4]], fuss: 1.2, basis: I.g,
					gesims: { h: 0.35, stoff: 'blech', farbe: 0x7e8589, vor: 0.1 },
					oeff: J => { const o = [];
						if (I.boden && J.L > 8 && !werk) { const nTor = Math.max(1, Math.floor((J.L - 2) / (salz ? 8 : 5.2))), tw = salz ? 6.0 : 4.2, th = salz ? 5.6 : 4.4; if (sd === 'N' || sd === 'W' || sd === 'O' || sd === 'S') for (let k = 0; k < nTor; k++) o.push({ u0: J.umin + (J.L - nTor * (tw + 1.0)) / 2 + k * (tw + 1.0) + 0.5, y0: J.ymin + 0.004, w: tw, h: th, art: salz ? 'luke' : 'tor', tiefe: 0.35, dunkel2: 0x151618 }); }
						if (werk || fz) o.push(...fensterReihen(J, { etage: 3.4, bruestung: werk ? 1.1 : 5.6, w: 1.5, h: 1.3, abstand: 3.4, rand: 1.4, obenFrei: 0.8, rahmen: 0x4b5258, kreuz: 1, tiefe: 0.22, bank: false, dunkel: 0.5, maxEtagen: werk ? 2 : 1 }));
						return ohneUeberlapp(o); },
					fertig: fz && I.L > 30 && (sd === 'N' || sd === 'O') ? (K => { const p = zuWelt(K.A, K.umin + K.L * 0.5, K.ymax - 1.3, 0.07); schriftQuad(GD, 'meisterei', p[0], p[1], p[2], Math.atan2(K.A.nx, K.A.nz), Math.min(11, K.L - 2), 0x2a2d30); }) : null };
			} });
		sperr(W, b);
	}
	// Soletanks (zwei weiße Rundtanks) an der Nordwestecke, Streugutsilo
	for (const [x, z, r, h] of [[7363, 12786, 1.9, 7.5], [7369, 12790, 1.9, 7.5], [7378, 12775, 1.4, 5.0]]) { const y = hy(x, z); GM.cyl('blech', x, y, z, r, r, h, klein ? 8 : 16, 0xeef0f0); GM.cyl('blech', x, y + h, z, r, 0.1, 0.7, klein ? 8 : 16, 0xeef0f0); if (!klein) { GD.cyl('farbe', x, y, z, r + 0.15, r + 0.15, 0.3, 12, 0x8e9498); for (const k of [2, 4]) GD.cyl('farbe', x, y + k, z, r + 0.04, r + 0.04, 0.1, 16, 0xaab0b4); } W.sperren.kreis(x, z, r + 0.2, { haus: true, oben: y + h, top: y + h }); }
	// Einfahrt: Schranke (rot-weiß) mit Pfosten und Pförtnerhaus, Hofbeleuchtung (Masten)
	{ const sx = 7447, sz = 12846, y = hy(sx, sz), ry = -0.8, ex = Math.cos(ry), ez = -Math.sin(ry);
		GD.box('farbe', sx - ex * 3.6, y + 0.55, sz - ez * 3.6, 0.5, 1.1, 0.4, ry, 0x6a6e72); for (let k = 0; k < 6; k++) GD.box('farbe', sx - ex * 3.6 + ex * (0.7 + k * 0.6) + ex * 0.4, y + 1.1, sz - ez * 3.6 + ez * (0.7 + k * 0.6) + ez * 0.4, 0.6, 0.1, 0.1, ry, k % 2 ? 0xf2f2f0 : 0xc8352e);
		GD.box('putzGlatt', sx + ex * 5, y + 1.3, sz + ez * 5 - 2.2, 3.0, 2.6, 2.4, ry, 0xcfc9bb); GD.box('farbe', sx + ex * 5, y + 2.65, sz + ez * 5 - 2.2, 3.4, 0.14, 2.8, ry, 0x6a6e72); GD.box('glasA', sx + ex * 5 + 1.52 * Math.sin(ry + PI / 2) * 0, y + 1.5, sz + ez * 5 - 0.99, 1.8, 1.0, 0.04, ry, 0xffffff); W.sperren.kasten?.(sx + ex * 5, sz + ez * 5 - 2.2, 1.5, 1.2, ry * -57.3, { haus: true, oben: y + 3, top: y + 3 }); }
	for (const [x, z] of [[7400, 12815], [7432, 12800], [7405, 12835], [7448, 12826]]) { const y = hy(x, z); GD.cyl('farbe', x, y, z, 0.12, 0.08, 9.0, 8, 0x7b8085); GD.box('farbe', x + 0.4, y + 9.0, z, 1.2, 0.1, 0.4, 0, 0x55595d); GD.box('lampeA', x + 0.4, y + 8.92, z, 1.0, 0.04, 0.3, 0, 0xffffff); }
}
