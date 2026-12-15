// HZ Untergrund: das Lager (15.12.2026, Auftrag Ole 10 + 15.2) im ehemaligen Ball-Arena-Raum (x −16…30, z −54…−34, Decke 9 m).
// Hier steht nur der feste Bau (Hülle, Regale, Markierungen, Lampen) und der PLAN der beweglichen Dinge (Paletten, Kisten, Stapel in den
// Ecken, Stapler-Plätze). Die Physik und das Zeichnen der beweglichen Dinge macht lager.js nach diesem Plan.
// Lokale Hallen-Koordinaten, Boden y = 0. Regale: Fachböden auf 1,5 m und 3,0 m, zwei Paletten je Feld (2,8 m), Palette quer zur Gasse.
import { raum, tor, sims, L, rgb, VOUTE, SCHWARZ, STAHL_D, NACH_MZ, NACH_Z, NACH_X, NACH_MX } from './halle.js';

export const LAGER = { x0: -16, z0: -54, x1: 30, z1: -34, h: 9, tuerS: [2, 12], tuerO: [-48, -40] }; // Tür nach Süden (Stunthalle) und nach Osten (Gang zur Ball-Arena)
const FELD = 2.8, TIEFE = 0.9, EBENEN = [0, 1.5, 3.0], PFOSTEN_H = 4.6;
// Regalreihen: achse = Richtung der Reihe, fest = Mittellinie quer dazu, von = Anfang, n = Felder
const REIHEN = [
	{ id: 'N1', achse: 'x', fest: -34.7, von: -14, n: 15 },
	{ id: 'W', achse: 'z', fest: -15.2, von: -52.6, n: 5 },
	{ id: 'I1', achse: 'z', fest: -7.55, von: -50.6, n: 4 },
	{ id: 'I2', achse: 'z', fest: -6.55, von: -50.6, n: 4 }
];
const zufall = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// Kistenarten: Maße (x, y, z), Masse
export const KISTEN = {
	karton: { b: [0.6, 0.4, 0.4], m: 7, farbe: 0xb98f5a },
	holz: { b: [0.58, 0.58, 0.58], m: 16, farbe: 0xa8793f },
	gross: { b: [1.1, 0.7, 0.8], m: 32, farbe: 0x8d7a58 }
};

// Der Plan: deterministisch (alle Geräte bauen dasselbe), Reihenfolge = Kennung im Netz
export function lagerPlan() {
	const r = zufall(20261215), out = { palette: [], kisten: [], fest: [], sperren: [], stapler: [], zonen: [] };
	const pal = (x, y, z, yaw) => { out.palette.push({ x, y, z, yaw }); return out.palette.length - 1; };
	const kiste = (art, x, y, z, yaw) => out.kisten.push({ art, x, y, z, yaw });
	const fest = (cx, cy, cz, hx, hy, hz) => out.fest.push({ c: [cx, cy, cz], h: [hx, hy, hz] });
	const lade = (x, y, z, yaw) => { // was liegt auf der Palette (Deck oben bei y + 0,072)
		const a = r(), top = y + 0.074;
		if (a < 0.5) return;
		const cs = Math.cos(yaw), sn = Math.sin(yaw), put = (art, lx, ly, lz, dy = 0) => { const b = KISTEN[art].b; kiste(art, x + lx * cs + lz * sn, top + ly + b[1] / 2 + 0.002, z - lx * sn + lz * cs, yaw + dy); };
		if (a < 0.68) put('gross', 0, 0, 0);
		else if (a < 0.84) { put('holz', -0.3, 0, 0); put('holz', 0.3, 0, 0); }
		else { for (const lx of [-0.3, 0.3]) for (const lz of [-0.2, 0.2]) put('karton', lx, 0, lz); if (r() < 0.6) for (const lx of [-0.3, 0.3]) put('karton', lx, 0.4, 0); }
	};
	for (const R of REIHEN) {
		const l = R.n * FELD, x = R.achse === 'x', yaw = x ? 0 : Math.PI / 2;
		// Sperrfläche (Fahrzeuge und Figuren)
		out.sperren.push(x ? [R.von - 0.05, R.fest - TIEFE / 2 - 0.02, R.von + l + 0.05, R.fest + TIEFE / 2 + 0.02, PFOSTEN_H] : [R.fest - TIEFE / 2 - 0.02, R.von - 0.05, R.fest + TIEFE / 2 + 0.02, R.von + l + 0.05, PFOSTEN_H]);
		for (let k = 0; k <= R.n; k++) for (const s of [-1, 1]) { // Pfosten
			const a = R.von + k * FELD, q = R.fest + s * (TIEFE / 2 - 0.04); fest(x ? a : q, PFOSTEN_H / 2, x ? q : a, 0.04, PFOSTEN_H / 2, 0.04);
		}
		for (let k = 0; k < R.n; k++) {
			const c = R.von + (k + 0.5) * FELD;
			EBENEN.forEach((hy, e) => {
				if (hy > 0) fest(x ? c : R.fest, hy - 0.02, x ? R.fest : c, x ? FELD / 2 : TIEFE / 2 - 0.05, 0.02, x ? TIEFE / 2 - 0.05 : FELD / 2); // Fachboden (Oberkante hy)
				for (const s of [-1, 1]) {
					if (r() > [0.78, 0.6, 0.45][e]) continue;
					const a = c + s * 0.68, px = x ? a : R.fest, pz = x ? R.fest : a, py = hy + 0.073;
					const yawP = yaw + (r() - 0.5) * 0.03, dz = (r() - 0.5) * 0.04;
					const i = pal(px + (x ? 0 : dz), py, pz + (x ? dz : 0), yawP); lade(out.palette[i].x, py, out.palette[i].z, yawP);
				}
			});
		}
	}
	// Stapel in den Ecken (5 Paletten übereinander, leicht versetzt)
	const stapel = (x, z, yaw, n = 5) => { for (let i = 0; i < n; i++) pal(x + (r() - 0.5) * 0.03, 0.073 + i * 0.146, z + (r() - 0.5) * 0.03, yaw + (r() - 0.5) * 0.05); };
	stapel(-15.15, -53.4, 0, 6); stapel(28.4, -53.4, 0, 5); stapel(29.45, -36.6, Math.PI / 2, 4); stapel(-15.15, -35.3 - 1.4, 0, 3);
	out.zonen.push([LAGER.x0, LAGER.z0, LAGER.x1, LAGER.z1]);
	// Stapel auch in den Ecken anderer Hallen (Hangar, Ball-Arena): eigene kleine Zonen für die Stapler-Prüfung
	for (const [x, z, n] of [[-62.55, 9.8, 5], [-62.55, 52.2, 4], [62.55, -65.3, 6], [62.55, -22.7, 4], [161.45, -65.3, 5], [161.45, -22.7, 6]]) { stapel(x, z, Math.PI / 2, n); out.zonen.push([x - 6, z - 6, x + 6, z + 6]); }
	// lose Paletten und Kisten in der Mitte: zum Umwerfen, Schieben, Stapeln
	for (const [x, z, yaw] of [[8, -41.2, 0.2], [12.5, -40.6, 1.4], [16, -44.5, 0.1], [21, -42, 0.5], [24, -46.5, 1.6]]) { const i = pal(x, 0.073, z, yaw); lade(x, 0.073, z, yaw); }
	for (const [x, z] of [[18, -37.2], [18.65, -37.2], [19.3, -37.2], [18.325, -37.2]]) kiste('holz', x, 0.292 + (x === 18.325 ? 0.58 : 0), z, 0);
	for (let k = 0; k < 6; k++) { const row = k < 3 ? 0 : k < 5 ? 1 : 2, n = row === 0 ? 3 : row === 1 ? 2 : 1; const i = row === 0 ? k : row === 1 ? k - 3 : 0; kiste('holz', 4 + (i - (n - 1) / 2) * 0.62, 0.292 + row * 0.58, -49 , 0.0); } // Pyramide zum Umwerfen
	// Stapler-Plätze (gehören dem Fuhrpark, fahrzeuge_unten.js): [x, z, Richtung]
	out.stapler = [[20.5, -51.6, 0], [23.5, -51.6, 0], [26.5, -51.6, 0]];
	return out;
}
export const PLAN = lagerPlan();

// Schrift auf dem Boden (aus dem zweiten Schrift-Atlas)
function bschrift(H, text, x, z, hoehe, blick = 'n', farbe = 0xd9d8d2) {
	const r = { n: [[-1, 0, 0], [0, 0, 1]], s: [[1, 0, 0], [0, 0, -1]], o: [[0, 0, 1], [1, 0, 0]], w: [[0, 0, -1], [-1, 0, 0]] }[blick];
	H.s.tafel('schild2', H.atlas2.feld(text, 48), rgb(farbe), [x, 0.022, z], ...r, hoehe);
}

export function baueLagerHalle(H) {
	const { s, sperre } = H, A = LAGER, BLAU = 0x1d4f9c, ORANGE = 0xe0701a, GRAU = 0x6c7076, GELB = 0xe0b020;
	raum(H, A.x0, A.z0, A.x1, A.z1, A.h, { oeffnungen: { s: [[A.tuerS[0], A.tuerS[1], 4.5]], o: [[A.tuerO[0], A.tuerO[1], 4.5]] } });
	tor(H, 'z', -55, A.tuerS[0], A.tuerS[1], 4.5, 3.0);
	tor(H, 'x', 30.2, A.tuerO[0], A.tuerO[1], 4.5, 3.0);
	// Fahrmarkierung: gelbe Linien an den Gassen, Pfeile
	const band = (x0, z0, x1, z1) => s.flach('farbe', GELB, 0.02, x0, z0, x1, z1);
	for (const z of [-52.6, -38.2]) { band(-5.3, z - 0.07, 29, z + 0.07); }
	band(-5.3, -52.7, -5.16, -38.1);
	// Stapler-Parkfelder
	for (const [x, z] of PLAN.stapler) { s.flach('farbe', 0x24262a, 0.012, x - 1.3, z - 2.0, x + 1.3, z + 2.0); for (const [a, b, c, d] of [[x - 1.3, z - 2.0, x + 1.3, z - 1.94], [x - 1.3, z + 1.94, x + 1.3, z + 2.0], [x - 1.3, z - 2.0, x - 1.24, z + 2.0], [x + 1.24, z - 2.0, x + 1.3, z + 2.0]]) s.flach('farbe', GELB, 0.02, a, b, c, d); }
	bschrift(H, 'STAPLER', 23.5, -48.6, 0.5, 'n'); bschrift(H, 'LAGER · PLATZ ZUM SCHIEBEN', 15, -44.3, 0.45, 'n', 0xcfcdc4);
	// Schubs-Feld in der Mitte: heller Boden mit Linie, ohne Wände
	s.flach('farbe', 0x35383c, 0.011, 8, -48, 26, -39.6);
	for (const [a, b, c, d] of [[8, -48, 26, -47.92], [8, -39.68, 26, -39.6], [8, -48, 8.08, -39.6], [25.92, -48, 26, -39.6]]) s.flach('farbe', 0xd9d8d2, 0.02, a, b, c, d);
	// Rampe/Warnband an den Türen
	s.band('warn', 0xffffff, [A.tuerS[0], 0.02, -53.4], [A.tuerS[1], 0.02, -53.4], [0, 0, 0.5], 0.8, [0, 1, 0]); s.band('warn', 0xffffff, [29.4, 0.02, A.tuerO[0]], [29.4, 0.02, A.tuerO[1]], [-0.5, 0, 0], 0.8, [0, 1, 0]);
	// Regale: Pfosten, Querstreben, Fachböden, Träger; Sperrflächen aus dem Plan
	for (const q of PLAN.sperren) sperre(q[0], q[1], q[2], q[3], q[4]);
	for (const R of REIHEN) {
		const x = R.achse === 'x', l = R.n * FELD;
		for (let k = 0; k <= R.n; k++) {
			const a = R.von + k * FELD;
			for (const sg of [-1, 1]) { const q = R.fest + sg * (TIEFE / 2 - 0.04); s.box('metall', BLAU, x ? a : q, PFOSTEN_H / 2, x ? q : a, 0.08, PFOSTEN_H, 0.08); }
			// Querstreben (Leiterrahmen) in der Tiefe
			for (let y = 0.4; y < PFOSTEN_H - 0.2; y += 0.75) s.box('metall', BLAU, x ? a : R.fest, y, x ? R.fest : a, x ? 0.04 : TIEFE - 0.1, 0.04, x ? TIEFE - 0.1 : 0.04);
		}
		for (const hy of EBENEN) {
			if (hy === 0) continue;
			for (const sg of [-1, 1]) { const q = R.fest + sg * (TIEFE / 2 - 0.1); s.box('metall', ORANGE, x ? R.von + l / 2 : q, hy - 0.07, x ? q : R.von + l / 2, x ? l : 0.06, 0.14, x ? 0.06 : l); } // Träger
			s.box('metall', GRAU, x ? R.von + l / 2 : R.fest, hy - 0.025, x ? R.fest : R.von + l / 2, x ? l : TIEFE - 0.2, 0.03, x ? TIEFE - 0.2 : l); // Fachboden (Gitterrost)
		}
		// Schild am Regal
		const n = R.id[0];
	}
	// Feldnummern an den Regalen (Wandseite)
	['A', 'B', 'C', 'D'].forEach((b, i) => s.tafel('schild2', H.atlas2.feld('REGAL ' + b, 48), L(0xffffff, 1.2), [-10 + i * 6.5, 4.4, -34.2], ...NACH_MZ, 0.34));
	// Decke: Leuchtbänder und Träger
	for (let x = -12; x <= 28; x += 8) { s.box('matt', 0x070708, x, A.h - 0.3, -44, 0.5, 0.6, 20); s.box('leucht', L(0xfff6ea, 2.2), x + 2, A.h - 0.04, -44, 0.3, 0.02, 15); }
	for (let z = -51; z <= -37; z += 7) s.box('metall', SCHWARZ, 7, A.h - 0.7, z, 46, 0.3, 0.3);
	// Beschriftungen an den Türen
	s.tafel('schild2', H.atlas2.feld('LAGER', 80), L(0xffffff, 1.7), [7, 5.6, -53.98], ...NACH_Z, 1.1);
	s.tafel('schild2', H.atlas2.feld('LAGER', 80), L(0xffffff, 1.7), [18, 5.6, -33.95], ...NACH_MZ, 1.1);
	s.tafel('schild2', H.atlas2.feld('BALL-ARENA →', 56), L(0xffffff, 1.5), [29.98, 5.4, -44], ...NACH_MX, 0.7);
	s.tafel('schild2', H.atlas2.feld('PALETTEN AUFGABELN · R/F HEBEN · SENKEN', 40), L(0xffffff, 1.2), [3, 7.4, -33.95], ...NACH_MZ, 0.32);
	s.tafel('schild2', H.atlas2.feld('LAGER', 56), L(0xffffff, 1.5), [-16 + 0.02, 5.6, -44], ...NACH_X, 0.7);
	H.lichter.push([-8, 7, -44, 0xfff4e6, 300, 40], [12, 7, -44, 0xfff4e6, 340, 46], [26, 7, -44, 0xfff4e6, 280, 40]);
}
