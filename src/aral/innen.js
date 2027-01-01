// Einrichtung der Aral-Halle (alles erfunden, Wunsch 28.12.2026): Café mit Laden und Sofas, Tuning-Garage, Tuningwerkstatt.
// W = Halle (halle.js): W.k(Stoff, u, v, y, Länge, Breite, Höhe, Farbe, { d: Drehung, sperre: 1 }). Drehung d eines Möbels: 0 = Blick nach Süden (in die Garage), 180 = zur Straße.
// Jede Funktion in richteEin() ist ein Bauschritt (ein Schritt je Bild).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FUHRPARK, baueAuto } from '../autos.js';
import { SPORTWAGEN, baueSportModell } from '../fahrzeuge/sportwagen.js';
import { DRIFTWAGEN, baueDriftModell } from '../fahrzeuge/driftwagen.js';
import { CHALLENGER, baueChallengerModell } from '../fahrzeuge/challenger.js';
import { tuneKarosserie } from '../fahrzeuge/karosserie.js';
import { tuningWerte } from '../fahrzeuge/tuning.js';

const GR = Math.PI / 180;
// Hebebühnen: Mitte und Stand am Anfang (auf = 1: oben)
export const BUEHNEN = [{ u: -35, v: 26.4, auf: 1 }, { u: -28, v: 26.4, auf: 0 }, { u: -21, v: 26.4, auf: 1 }];
// Ausstellungsautos (Reihenfolge = Rang: am Handy nur die ersten vier). teller = steht auf einer Drehbühne, buehne = auf der Hebebühne
const getunt = (baue, spec, kz, t) => () => { const m = baue({ ...spec, kz }); tuneKarosserie(m, tuningWerte(t)); return m; };
export const AUTOS = [
	{ u: -33.4, v: 18, y: 0.14, teller: 1, baue: getunt(baueSportModell, SPORTWAGEN[0], 'AREL 1', { c: 0x0b62d6, m: 2, fd: 5, f: 4, h: 2, s: 3, ap: 4, n: 7, lp: 1, sw: 1, df: 1, bf: 2 }) },
	{ u: -21.4, v: 18, y: 0.14, teller: 1, baue: getunt(baueDriftModell, DRIFTWAGEN[1], 'CHILL', { c: 0x7a1fd0, m: 1, fd: 4, f: 5, h: 3, ap: 2, n: 8, lp: 1, sw: 1, df: 1, bf: 1 }) },
	{ u: -35, v: 26.4, d: 180, buehne: 0, baue: getunt(baueAuto, FUHRPARK[0], 'TUNE 1', { c: 0xd9650f, fd: 7, f: 0, fz: 3, h: 2, s: 4, ap: 1, lp: 1, sw: 1, df: 1, bf: 1 }) },
	{ u: 10.6, v: 6.2, d: 205, baue: getunt(baueChallengerModell, CHALLENGER, 'V8 392', { c: 0xa81c17, h: 1, fd: 9, f: 0, st: 1, sf: 0, lp: 1, s: 4, bf: 1 }) },
	{ u: -28, v: 26.4, d: 180, buehne: 1, baue: getunt(baueDriftModell, DRIFTWAGEN[0], 'TUNE 2', { c: 0xe2b70f, fd: 6, f: 0, h: 3, s: 2, ap: 1, lp: 1, sw: 1, bf: 1 }) },
	{ u: -21, v: 26.4, d: 180, buehne: 2, baue: getunt(baueAuto, FUHRPARK[2], 'TUNE 3', { c: 0x13a3a0, m: 2, fd: 6, f: 9, fz: 3, h: 2, s: 4, ap: 2, lp: 1, sw: 1, df: 1, bf: 3 }) },
	{ u: 4.3, v: 4.6, d: 160, baue: getunt(baueSportModell, SPORTWAGEN[2], 'HARZ 7', { c: 0x1d7a3a, m: 2, fd: 3, f: 4, h: 1, st: 1, sf: 5, lp: 1, sw: 1, bf: 2 }) },
];

export function richteEin(W) {
	// ---------- Helfer ----------
	const klein = W.klein();
	// Möbel mit eigenem Achsenkreuz: a = nach rechts, b = nach vorn (Blickrichtung)
	const M = (u, v, d = 0) => {
		const c = Math.cos(d * GR), s = Math.sin(d * GR), P = (a, b) => [u + a * c + b * s, v - a * s + b * c];
		return { P, k: (mat, a, b, y, l, t, h, f, o = {}) => W.k(mat, ...P(a, b), y, l, t, h, f, { ...o, d: d + (o.d || 0) }),
			zyl: (mat, a, b, y, r0, r1, h, n, f, o = {}) => { const p = W.p3(...P(a, b), y); W.B.zyl(mat, p[0], p[2], p[1], r0, r1, h, n, f, o); },
			sitz: (a, b, y) => { const p = W.p3(...P(a, b), y), r = W.richtung(s, c); W.H.T.sitzecke.sitze.push({ x: p[0], y: p[1], z: p[2], richtung: Math.atan2(r[0], r[2]), art: 'bank' }); } };
	};
	const punkt = (art, u, v, weit, o = {}) => { const p = W.p3(u, v, 0); W.punkte.push({ art, x: p[0], z: p[2], weit, ...o }); };
	const sofa = (u, v, d, l, f, dunkel) => {
		const m = M(u, v, d), n = Math.max(1, Math.round(l / 0.72)); W.fleck('schatten', u, v, l + 0.6, 1.4, d);
		m.k('i_farbe', 0, 0, 0.1, l, 0.86, 0.2, dunkel, { sperre: 1 }); m.k('i_farbe', 0, -0.36, 0.3, l, 0.2, 0.52, f);
		for (const s of [-1, 1]) m.k('i_farbe', s * (l / 2 - 0.08), 0.02, 0.3, 0.17, 0.84, 0.3, f);
		const b = (l - 0.36) / n; for (let i = 0; i < n; i++) { const a = -l / 2 + 0.18 + b * (i + 0.5); m.k('i_farbe', a, 0.08, 0.3, b - 0.03, 0.68, 0.15, f); m.k('i_farbe', a, -0.22, 0.45, b - 0.05, 0.14, 0.38, f); m.sitz(a, 0.02, 0.46); }
		for (const s of [-1, 1]) m.k('i_farbe', s * (l / 2 - 0.12), 0, 0, 0.06, 0.6, 0.1, '#15171a');
	};
	const tisch = (u, v, l, b, h, f, d = 0) => { const m = M(u, v, d); W.fleck('schatten', u, v, l + 0.4, b + 0.4, d); m.k('i_holz', 0, 0, h - 0.05, l, b, 0.05, f, { sperre: 1, unten: 1 }); for (const x of [-1, 1]) for (const y of [-1, 1]) m.k('i_farbe', x * (l / 2 - 0.06), y * (b / 2 - 0.06), 0, 0.05, 0.05, h - 0.05, '#1b1d20'); };
	const stuhl = (u, v, d, f) => { const m = M(u, v, d); m.k('i_farbe', 0, 0, 0.42, 0.44, 0.44, 0.05, f, { unten: 1 }); m.k('i_farbe', 0, -0.2, 0.47, 0.42, 0.04, 0.4, f); for (const x of [-1, 1]) for (const y of [-1, 1]) m.k('i_farbe', x * 0.19, y * 0.19, 0, 0.035, 0.035, 0.42, '#1b1d20'); m.sitz(0, 0.02, 0.47); };
	const hocker = (u, v, d, f) => { const m = M(u, v, d); m.zyl('i_farbe', 0, 0, 0, 0.21, 0.2, 0.03, 14, '#8b9196'); m.zyl('i_farbe', 0, 0, 0.03, 0.03, 0.03, 0.66, 8, '#8b9196', { deckel: 0 }); m.zyl('i_farbe', 0, 0, 0.69, 0.17, 0.19, 0.07, 14, f); m.sitz(0, 0, 0.76); };
	const pflanze = (u, v, h) => { const m = M(u, v); W.fleck('schatten', u, v, 0.9, 0.9); m.zyl('i_farbe', 0, 0, 0, 0.17, 0.23, 0.42, 12, '#d8d4ca', { sperre: 1, oben: '#3a2a1c' }); for (let i = 0; i < (klein ? 10 : 24); i++) { const w = i * 2.4, r = 0.25 + (i % 5) * 0.07, a = W.p3(u, v, 0.4), b = W.p3(u + Math.cos(w) * r * 0.55, v + Math.sin(w) * r * 0.55, h * (0.62 + (i % 4) * 0.13)), c = W.p3(u + Math.cos(w) * r * 1.5, v + Math.sin(w) * r * 1.5, h * (0.42 + (i % 4) * 0.13)), q = [Math.sin(w) * 0.042, 0, -Math.cos(w) * 0.042], f = ['#3f8a45', '#2f7038', '#57a04c'][i % 3], S = W.B.s('i_farbe'), P = (p, s) => [p[0] + q[0] * s, p[1], p[2] + q[2] * s]; S.vier(P(a, -0.3), P(a, 0.3), P(b, 1), P(b, -1), [0, 0], [1, 0], [1, 1], [0, 1], f, [0, 1, 0]); S.drei(P(b, -1), P(b, 1), c, [0, 0], [1, 0], [0.5, 1], f, [0, 1, 0]); } };
	const reifen = (m, a, b, y, r = 0.33, br = 0.22, felge = '#9aa0a5') => { m.zyl('i_farbe', a, b, y, r, r, br, klein ? 10 : 16, '#1a1b1d', { oben: '#232528' }); m.zyl('i_farbe', a, b, y + br, r * 0.62, r * 0.6, 0.012, klein ? 8 : 12, felge); };
	const leucht = (u, v, y, l, b, f, d = 0) => W.k('strahl', u, v, y, l, b, 0.05, f, { d, unten: 1 });
	const lautsprecher = (u, v, d, h = 1.5) => { const m = M(u, v, d); W.fleck('schatten', u, v, 1, 0.9, d); m.k('i_farbe', 0, 0, 0, 0.55, 0.45, h, '#17191c', { sperre: 1 }); for (const [y, r] of [[h * 0.28, 0.21], [h * 0.62, 0.17], [h * 0.87, 0.07]]) { const p = W.p3(...m.P(0, 0.232), y), n = W.richtung(Math.sin(d * GR), Math.cos(d * GR)); W.B.ring('i_farbe', p, n, r * 0.55, r * 0.9, '#4a4f55'); W.B.ring('strahl', p, n, r + 0.015, 0.014, '#35b6ff'); } };
	const werkbank = (u, v, d, l) => { const m = M(u, v, d); m.k('i_farbe', 0, 0, 0, l, 0.6, 0.86, '#a3241d', { sperre: 1 }); m.k('i_holz', 0, 0.01, 0.86, l + 0.04, 0.66, 0.06, '#c8a478'); const n = Math.round(l / 0.8); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = -l / 2 + (i + 0.5) * l / n; m.k('i_farbe', a, 0.305, 0.08 + j * 0.19, l / n - 0.06, 0.02, 0.16, '#c3271f'); m.k('i_farbe', a, 0.325, 0.19 + j * 0.19, l / n * 0.5, 0.02, 0.02, '#c9cdd2'); } };
	const lochwand = (p, q, n, y0, y1) => W.recht('i_werkzeug', p, q, y0, y1, '#ffffff', n);

	return [
		// ---------- A: Laden ----------
		() => {
			for (const u of [-38, -33.4, -28.8, -24.2, -19.6, -15, -10.4, -7]) for (const v of [7, 11.4]) { W.lampe(u, v, 3.1, 0.52, 3.2); leucht(u, v, 3.36, 0.42, 0.42, '#fff3df'); }
			// Kühlregal an der Westwand, beleuchtet
			const m = M(-39.72, 9.5, 90); m.k('i_farbe', 0, 0, 0, 6.6, 0.74, 0.16, '#22262a', { sperre: 1 }); m.k('i_farbe', 0, -0.3, 0.16, 6.6, 0.1, 1.9, '#eef4f6'); m.k('i_farbe', 0, 0, 2.06, 6.6, 0.74, 0.3, '#17469f'); m.k('strahl', 0, 0.2, 2.03, 6.4, 0.06, 0.03, '#eaf6ff');
			for (const s of [-1, 1]) m.k('i_farbe', s * 3.28, 0, 0.16, 0.06, 0.74, 1.9, '#dfe6ea');
			for (let j = 0; j < 4; j++) { const y = 0.18 + j * 0.47, p = m.P(-3.24, 0.16 - j * 0.03), q = m.P(3.24, 0.16 - j * 0.03); W.recht('i_flasche', p, q, y, y + 0.42, '#ffffff', [1, 0]); m.k('i_farbe', 0, 0.02 - j * 0.02, y - 0.03, 6.5, 0.6, 0.03, '#f2f4f5'); }
			W.recht('scheibe', m.P(-3.25, 0.36), m.P(3.25, 0.36), 0.18, 2.04, '#ffffff', [1, 0]); for (let i = 0; i <= 6; i++) m.k('i_farbe', -3.25 + i * 6.5 / 6, 0.36, 0.18, 0.04, 0.03, 1.86, '#8b9196');
			W.lampe(-38.6, 8, 1.4, 0.3, 1.6); W.lampe(-38.6, 11, 1.4, 0.3, 1.6); punkt('ware', -38.9, 9.5, 1.3, { typ: 2 });
			// Zwei Warenregale, beidseitig
			for (const v of [8.3, 10.7]) {
				const g = M(-31.6, v); W.fleck('schatten', -31.6, v, 7.4, 1.5); g.k('i_farbe', 0, 0, 0, 6.6, 0.86, 0.12, '#17469f', { sperre: 1 }); g.k('i_farbe', 0, 0, 0.12, 6.6, 0.06, 1.38, '#dfe2e4'); g.k('i_farbe', 0, 0, 1.5, 6.6, 0.3, 0.05, '#17469f');
				for (let j = 0; j < 3; j++) for (const s of [-1, 1]) { const y = 0.14 + j * 0.46, t = 0.36 - j * 0.06; W.recht('i_ware', g.P(-3.24, s * t), g.P(3.24, s * t), y, y + 0.36, '#ffffff', [0, s]); g.k('i_farbe', 0, s * (t / 2 + 0.03), y - 0.03, 6.5, t + 0.08, 0.03, '#f2f4f5'); }
				for (const s of [-1, 1]) W.recht('i_ware', g.P(s * 3.31, -0.36), g.P(s * 3.31, 0.36), 0.2, 1.4, '#ffffff', [s, 0]);
			}
			// Zeitschriften unter dem Fenster, Körbe
			const z = M(-31, 5.5); z.k('i_farbe', 0, 0, 0, 4.6, 0.5, 0.5, '#dfe2e4', { sperre: 1 }); W.recht('i_ware', z.P(-2.3, 0.26), z.P(2.3, 0.26), 0.05, 0.5, '#ffffff', [0, 1]); W.recht('i_ware', z.P(-2.3, 0.1), z.P(2.3, 0.1), 0.5, 0.8, '#ffffff', [0, 1]);
			for (let i = 0; i < 4; i++) z.k('i_farbe', 3.0, 0.1, i * 0.09, 0.42, 0.3, 0.08, '#1450b4');
		},
		// ---------- A: Café ----------
		() => {
			const t = M(-21, 7.7); W.fleck('schatten', -21, 7.8, 9, 1.8);
			t.k('i_leiste', 0, 0, 0.08, 8, 0.72, 0.96, '#ffffff', { sperre: 1 }); t.k('i_farbe', 0, 0, 0, 7.9, 0.62, 0.08, '#15171a'); t.k('i_farbe', 0, 0.02, 1.04, 8.14, 0.86, 0.05, '#23262a', { oben: '#4a4e54' }); t.k('strahl', 0, 0.42, 1.0, 8, 0.03, 0.025, '#ffb866');
			const h = M(-21, 5.52); h.k('i_farbe', 0, 0, 0, 8, 0.6, 0.84, '#33383e', { sperre: 1 }); h.k('i_farbe', 0, 0, 0.84, 8.05, 0.64, 0.05, '#d8d4ca'); W.k('i_leiste', -25.1, 6.6, 0, 0.12, 2.2, 1.04, '#ffffff', { sperre: 1 });
			// Kaffeemaschinen, Mühle, Becher, Kasse
			for (const a of [-2.2, -0.9]) { h.k('i_farbe', a, 0, 0.89, 0.95, 0.5, 0.5, '#b9bec3'); h.k('i_farbe', a, 0.02, 1.39, 0.99, 0.52, 0.06, '#22262a'); h.k('i_farbe', a, 0.26, 0.98, 0.8, 0.03, 0.22, '#17191c'); for (const e of [-0.22, 0.22]) h.k('i_farbe', a + e, 0.32, 1.13, 0.07, 0.14, 0.05, '#22262a'); h.k('strahl', a + 0.32, 0.262, 1.28, 0.1, 0.01, 0.05, '#66ff99'); }
			for (let i = 0; i < 14; i++) h.zyl('i_farbe', 0.1 + i % 7 * 0.11, i > 6 ? 0.12 : -0.02, 0.89, 0.035, 0.043, 0.2, 8, '#f4f2ec'); h.zyl('i_farbe', 1.3, 0, 0.89, 0.1, 0.12, 0.42, 10, '#5a3320'); h.k('i_farbe', 2.4, 0, 0.89, 0.8, 0.48, 0.34, '#c9cdd2'); h.k('strahl', 2.4, 0.245, 0.98, 0.6, 0.01, 0.16, '#ff9d42');
			t.k('i_farbe', -2.9, -0.05, 1.09, 0.4, 0.34, 0.08, '#22262a'); t.k('i_farbe', -2.9, -0.05, 1.17, 0.42, 0.04, 0.28, '#17191c'); t.k('strahl', -2.9, -0.075, 1.2, 0.36, 0.01, 0.22, '#bfe0ff');
			// Kuchenvitrine und Würstchenwärmer
			t.k('i_farbe', 2.3, 0.02, 1.09, 1.7, 0.6, 0.05, '#c9cdd2'); W.recht('scheibe', t.P(1.45, 0.32), t.P(3.15, 0.32), 1.14, 1.6, '#ffffff', [0, 1]); t.k('i_farbe', 2.3, 0.02, 1.6, 1.74, 0.64, 0.03, '#22262a', { unten: 1 }); t.k('strahl', 2.3, 0.2, 1.58, 1.6, 0.04, 0.02, '#ffdca8');
			for (let i = 0; i < 9; i++) { const a = 1.6 + i * 0.175; if (i % 3) { t.zyl('i_farbe', a, 0.12, 1.14, 0.035, 0.05, 0.07, 9, '#e8d9bd'); t.zyl('i_farbe', a, 0.12, 1.21, 0.056, 0.02, 0.05, 9, i % 2 ? '#5a3320' : '#c98a4a'); } else t.zyl('i_farbe', a, 0.1, 1.14, 0.08, 0.08, 0.1, 12, '#b5122b', { oben: '#f4e9e0' }); }
			t.k('i_farbe', 0, 0.02, 1.09, 0.8, 0.44, 0.1, '#b9bec3'); for (let i = 0; i < 7; i++) { const [a, b] = [W.p3(...t.P(-0.32, -0.12 + i * 0.045), 1.21), W.p3(...t.P(0.32, -0.12 + i * 0.045), 1.21)]; W.B.balken('i_farbe', a, b, 0.032, 0.032, '#b0522e'); }
			punkt('ware', -23.6, 8.6, 1.25, { typ: 0 }); punkt('ware', -21, 8.6, 1.1, { typ: 1 }); punkt('ware', -18.7, 8.6, 1.2, { typ: 3 });
			// Angebotstafeln und Pendelleuchten
			for (const [n, u] of [['karte1', -23.4], ['karte2', -18.8]]) { W.k('i_farbe', u, 7.28, 2.28, 1.7, 0.05, 0.98, '#15171a'); W.tafel(n, u, 7.315, 2.31, 1.62, 0.92, 0); W.tafel(n, u, 7.245, 2.31, 1.62, 0.92, 180); for (const s of [-0.7, 0.7]) W.k('i_farbe', u + s, 7.28, 3.26, 0.02, 0.02, 0.14, '#8b9196'); }
			for (let i = 0; i < 5; i++) { const p = M(-24.2 + i * 1.6, 8.0); p.zyl('i_farbe', 0, 0, 2.18, 0.17, 0.05, 0.2, 14, '#b5763a', { deckel: 0 }); p.zyl('strahl', 0, 0, 2.17, 0.12, 0.12, 0.015, 10, '#ffd9a0'); W.k('i_farbe', -24.2 + i * 1.6, 8.0, 2.38, 0.012, 0.012, 1.02, '#15171a'); W.lampe(-24.2 + i * 1.6, 8.2, 2.1, 0.22, 1.6); }
			// Sofas mit Blick in die Garage, Barplätze an der Scheibe
			sofa(-23.4, 11.4, 0, 2.3, '#a9552d', '#7a3c1f'); sofa(-19.6, 11.4, 0, 2.3, '#a9552d', '#7a3c1f'); sofa(-16.2, 11.6, 0, 1.05, '#2f5d62', '#1f4246'); tisch(-23.4, 12.85, 1.2, 0.5, 0.4, '#c8a478'); tisch(-19.6, 12.85, 1.2, 0.5, 0.4, '#c8a478');
			W.k('i_holz', -30.2, 13.5, 1.03, 6.4, 0.42, 0.05, '#b98d60', { sperre: 1, unten: 1 }); for (const u of [-33.2, -30.2, -27.2]) W.k('i_farbe', u, 13.6, 0, 0.06, 0.06, 1.03, '#1b1d20'); for (let i = 0; i < 6; i++) hocker(-32.7 + i, 12.95, 0, i % 2 ? '#a9552d' : '#23262a');
			// Tische am Fenster, Fernseherecke
			for (const [i, u] of [-14.6, -11.4, -8.2].entries()) { tisch(u, 6.5, 0.8, 0.8, 0.74, '#c8a478'); stuhl(u - 0.78, 6.5, 90, ['#a9552d', '#2f5d62', '#23262a'][i]); stuhl(u + 0.78, 6.5, -90, ['#a9552d', '#2f5d62', '#23262a'][i]); const s = M(u, 6.5); s.zyl('i_farbe', 0.1, 0.1, 0.74, 0.05, 0.06, 0.1, 10, '#e9e6dc'); W.lampe(u, 6.5, 2.2, 0.2, 1.6); s.zyl('i_farbe', 0, 0, 2.2, 0.17, 0.05, 0.2, 14, '#23262a', { deckel: 0 }); s.zyl('strahl', 0, 0, 2.19, 0.12, 0.12, 0.015, 10, '#ffd9a0'); W.k('i_farbe', u, 6.5, 2.4, 0.012, 0.012, 1.0, '#15171a'); }
			W.k('i_farbe', -8, 13.72, 1.32, 2.3, 0.08, 1.32, '#0c0d0f'); W.tafel('tv', -8, 13.67, 1.36, 2.2, 1.24, 180); sofa(-8.9, 11.0, 0, 1.0, '#2f5d62', '#1f4246'); sofa(-7.3, 11.0, 0, 1.0, '#2f5d62', '#1f4246'); W.k('i_farbe', -8, 13.55, 0, 2.6, 0.36, 0.42, '#23262a', { sperre: 1 });
			for (const [u, v, h] of [[-25.6, 13.3, 1.5], [-14.4, 13.3, 1.7], [-6.4, 5.6, 1.6], [-39.6, 5.7, 1.3]]) pflanze(u, v, h);
			W.tafel('plakat1', -5.94, 6.4, 1.2, 0.85, 1.19, -90); W.tafel('plakat2', -5.94, 12.6, 1.2, 0.85, 1.19, -90);
			W.tafel('garage', -12.9, 13.76, 2.72, 1.5, 0.42, 180); W.tafel('tuning', -5.94, 9.1, 2.72, 1.5, 0.42, -90); W.tafel('cafe', -12.9, 14.04, 2.72, 1.5, 0.42, 0); W.tafel('cafe', -5.66, 9.1, 2.72, 1.5, 0.42, 90);
			W.k('i_farbe', -5.95, 10.9, 1.2, 0.06, 0.62, 0.46, '#15171a'); W.tafel('musik', -5.99, 10.9, 1.23, 0.56, 0.385, -90); punkt('musik', -6.5, 10.9, 1.0);
		},
		// ---------- B: Tuning-Garage ----------
		() => {
			for (const u of [-37.4, -32.4, -27.4, -22.4, -17.4, -12.6]) for (const v of [16.4, 21.4, 26.4, 30]) W.lampe(u, v, 4.6, 0.5, 4.2);
			// Wabenlicht über den Drehbühnen
			const R = 1.35, H = Math.sqrt(3) * R, gesehen = new Set();
			for (let i = 0; i < 11; i++) for (let j = 0; j < 3; j++) { const u = -37 + i * 1.5 * R, v = 15.9 + (j + (i % 2) / 2) * H; for (let k = 0; k < 6; k++) { const w0 = k * 60 * GR, w1 = (k + 1) * 60 * GR, a = [u + Math.cos(w0) * R, v + Math.sin(w0) * R], b = [u + Math.cos(w1) * R, v + Math.sin(w1) * R], key = Math.round((a[0] + b[0]) * 3) + '|' + Math.round((a[1] + b[1]) * 3); if (gesehen.has(key)) continue; gesehen.add(key); W.B.balken('strahl', W.p3(...a, 4.75), W.p3(...b, 4.75), 0.07, 0.05, '#f2f7ff'); } }
			for (const b of BUEHNEN) for (const s of [-2.6, 2.6]) leucht(b.u + s, b.v, 4.9, 0.12, 5, '#eef4ff');
			// Drehbühnen
			for (const u of [-33.4, -21.4]) {
				const p = W.p3(u, 18, 0); W.B.sperren.kreis(p[0], p[2], 2.55, { haus: true, oben: 1.6 }); W.fleck('schatten', u, 18, 7.2, 7.2); for (let i = 0; i < 40; i++) { const w = i * 9 * GR; W.k('strahl', u + Math.cos(w) * 2.78, 18 + Math.sin(w) * 2.78, 0.005, 0.06, 0.45, 0.02, '#35b6ff', { d: -i * 9 }); }
				const g = new THREE.CylinderGeometry(2.65, 2.65, 0.13, 40), f = g.attributes.position.count, c = new Float32Array(f * 3).fill(0.55); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const uv = g.attributes.uv; for (let i = 0; i < f; i++) uv.setXY(i, uv.getX(i) * 6.6, uv.getY(i) * 6.6);
				const t = new THREE.Mesh(g, [W.St.i_farbe, W.St.i_schach, W.St.i_farbe]); t.position.set(p[0], p[1] + 0.075, p[2]); t.name = 'aral-drehbuehne'; W.gruppe.add(t); W.teller.push(t);
			}
			// Hebebühnen: Säulen fest, Arme fahren mit (aral.js)
			for (const [i, b] of BUEHNEN.entries()) {
				const m = M(b.u, b.v); W.fleck('schatten', b.u, b.v, 3.4, 6.4);
				for (const s of [-1, 1]) { m.k('i_farbe', s * 1.62, 0, 0, 0.5, 0.7, 0.03, '#23262a'); m.k('i_farbe', s * 1.62, 0, 0.03, 0.26, 0.34, 3.5, '#1b57b8', { sperre: 1 }); m.k('i_farbe', s * 1.48, 0, 0.03, 0.03, 0.16, 3.4, '#15171a'); }
				m.k('i_farbe', 0, 0, 3.53, 3.5, 0.24, 0.14, '#1b57b8', { unten: 1 }); m.k('i_farbe', 1.62, -0.24, 1.15, 0.2, 0.14, 0.34, '#dfe2e4'); m.k('strahl', 1.62, -0.315, 1.36, 0.06, 0.01, 0.06, '#5dff7a'); m.k('strahl', 1.62, -0.315, 1.24, 0.06, 0.01, 0.06, '#ff4a3a');
				const g = new THREE.Group(), stahl = W.St.arm || (W.St.arm = new THREE.MeshStandardMaterial({ color: 0xd9a21c, roughness: 0.6, metalness: 0.2 })), p = W.p3(b.u, b.v, 0); g.position.set(p[0], p[1], p[2]); g.rotation.y = 6.93 * GR; g.name = 'aral-hebebuehne';
				const l = 1.45, w = Math.atan2(1.15, 0.86); g.add(new THREE.Mesh(mergeGeometries([[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([s, e]) => new THREE.BoxGeometry(l, 0.09, 0.12).rotateY(s * e * w).translate(s * (1.45 - Math.cos(w) * l / 2), 0.06, e * Math.sin(w) * l / 2))), stahl));
				W.gruppe.add(g); W.arme[i] = g; punkt('buehne', b.u + 1.62, b.v - 0.75, 1.3, { i });
			}
			// Werkbänke mit Lochwand, Reifen, Werkzeugwagen
			werkbank(-34.5, 31.12, 180, 4.6); werkbank(-27.6, 31.12, 180, 4.6); werkbank(-20.6, 31.12, 180, 4.6); for (const u of [-34.5, -27.6, -20.6]) { lochwand([u + 2.3, 31.44], [u - 2.3, 31.44], [0, -1], 1.15, 2.6); W.k('strahl', u, 31.3, 2.68, 4.4, 0.06, 0.04, '#eef4ff'); W.lampe(u, 30.6, 2.5, 0.3, 1.6); }
			for (let i = 0; i < 6; i++) { const m = M(-39.4, 16.2 + i * 0.86); for (let j = 0; j < 4; j++) reifen(m, 0, 0, j * 0.235, 0.33, 0.225, ['#c9cdd2', '#4a4e54', '#c9a13a'][(i + j) % 3]); const p = W.p3(-39.4, 16.2 + i * 0.86, 0); W.B.sperren.kreis(p[0], p[2], 0.34, { haus: true, oben: 1 }); }
			for (const [u, v] of [[-31.5, 24.4], [-24.5, 24.4], [-31.5, 28.8]]) { const m = M(u, v, 90); W.fleck('schatten', u, v, 1.2, 0.9, 90); m.k('i_farbe', 0, 0, 0.1, 0.8, 0.5, 0.8, '#c3271f', { sperre: 1 }); for (let j = 0; j < 5; j++) m.k('i_farbe', 0, 0.255, 0.2 + j * 0.14, 0.66, 0.02, 0.02, '#e6e8ea'); m.k('i_farbe', 0, 0, 0.9, 0.84, 0.54, 0.04, '#22262a'); }
			// Leuchtlinien rundherum, große Schriftzüge
			for (const [u, v, l, d] of [[-25, 14.12, 29.6, 0], [-25, 31.38, 29.6, 0], [-39.8, 22.7, 17.4, 90], [-10.4, 22.7, 17.4, 90]]) W.k('strahl', u, v, 4.55, l, 0.04, 0.05, '#35b6ff', { d });
			W.tafel('werk', -39.86, 22.8, 3.0, 11, 1.21, 90); W.tafel('werk', -10.34, 25.6, 3.45, 8, 0.88, -90); W.tafel('plakat1', -39.87, 29.6, 1.0, 1.1, 1.54, 90); W.tafel('plakat2', -39.87, 28.0, 1.0, 1.1, 1.54, 90);
			// Sesselecke mit Musik
			W.k('i_farbe', -13.7, 28.2, -0.008, 4.4, 4.0, 0.012, '#7a2430'); W.k('i_farbe', -13.7, 28.2, -0.004, 4.0, 3.6, 0.012, '#a83a44');
			sofa(-11.3, 28.1, -90, 2.4, '#2b2f35', '#1c1f23'); sofa(-13.8, 30.8, 180, 2.4, '#2b2f35', '#1c1f23'); sofa(-16.2, 28.9, 90, 1.05, '#c3271f', '#8c1a15'); sofa(-16.2, 27.3, 90, 1.05, '#c3271f', '#8c1a15'); tisch(-13.7, 28.2, 1.1, 0.7, 0.42, '#8a6a48');
			lautsprecher(-10.9, 25.6, -90); lautsprecher(-10.9, 31.0, 215); pflanze(-16.6, 31.0, 1.7); W.lampe(-13.7, 28.2, 2.4, 0.35, 2.4);
			W.k('i_farbe', -10.38, 14.95, 1.2, 0.06, 0.62, 0.46, '#15171a'); W.tafel('musik', -10.42, 14.95, 1.23, 0.56, 0.385, -90); punkt('musik', -11, 14.95, 1.0);
			for (const [u, v] of [[-39.4, 24.8], [-39.4, 25.9]]) { const m = M(u, v, 90); m.k('i_farbe', 0, 0, 0, 0.9, 0.6, 1.9, '#33383e', { sperre: 1 }); m.k('i_farbe', 0, 0.305, 0.1, 0.02, 0.02, 1.7, '#8b9196'); }
		},
		// ---------- C: Tuningwerkstatt ----------
		() => {
			for (const [u, v] of [[-2.8, 2.5], [-2.8, 8], [-2.8, 13.5], [-7.5, 17], [-7.5, 21.5], [-2.8, 18], [-2.8, 22], [2, 14], [2, 19], [2, 22.5], [7, 12.5], [7, 17], [7, 22], [12.4, 13], [12.4, 18], [2.6, 2.6], [2.6, 7], [7, 3], [7, 7.4], [11.4, 6.2]]) W.lampe(u, v, 3.6, 0.42, 3.4);
			// Tuning-Stelle: blaue Fläche mit gelb-schwarzem Rand, Lichtrahmen darüber, Fahrspur mit Pfeilen
			const m = M(-2.8, 19); m.k('i_farbe', 0, 0, -0.006, 3.0, 5.4, 0.012, '#2368c8'); for (const s of [-1, 1]) { for (let i = 0; i < 14; i++) m.k('i_farbe', s * 1.58, -2.6 + i * 0.4, -0.008, 0.16, 0.4, 0.018, i % 2 ? '#15171a' : '#f0c21a'); for (let i = 0; i < 8; i++) m.k('i_farbe', -1.4 + i * 0.4, s * 2.78, -0.008, 0.4, 0.16, 0.018, i % 2 ? '#15171a' : '#f0c21a'); }
			for (const s of [-1, 1]) { leucht(-2.8 + s * 2.1, 19, 3.8, 0.1, 6.2, '#f2f7ff'); leucht(-2.8, 19 + s * 3.05, 3.8, 4.3, 0.1, '#f2f7ff'); W.k('i_farbe', -2.8 + s * 2.25, 7.9, -0.002, 0.1, 15.6, 0.008, '#e8c21a'); }
			for (const v of [2.4, 7, 11.6]) W.fleck('pfeil', -2.8, v, 0.9, 1.1, 180); for (const v of [3, 8.4, 13.4]) for (const s of [-1.6, 1.6]) leucht(-2.8 + s, v, 3.82, 0.1, 3.2, '#eef4ff');
			// Südwand: Werkbänke, Lochwände, Leuchtband
			for (const u of [-7.4, 4.6]) { werkbank(u, 23.78, 180, 4.6); lochwand([u + 2.3, 24.06], [u - 2.3, 24.06], [0, -1], 1.15, 2.5); W.k('strahl', u, 23.95, 2.58, 4.4, 0.06, 0.04, '#eef4ff'); }
			W.tafel('werk', -1.4, 24.07, 2.75, 7.2, 0.79, 180); W.k('strahl', 0, 24.06, 3.66, 20, 0.04, 0.05, '#ff3b30'); W.k('strahl', 14.86, 15.6, 3.66, 9.4, 0.04, 0.05, '#ff3b30', { d: 90 });
			// Reifenregal an der Ostwand, Felgenwand
			const r = M(14.45, 16.4, -90); for (let j = 0; j < 3; j++) { r.k('i_farbe', 0, 0, 0.12 + j * 0.88, 7, 0.62, 0.05, '#c9611a', { unten: 1 }); for (let i = 0; i < 26; i++) { const p = W.p3(...r.P(-3.35 + i * 0.268, 0), 0.5 + j * 0.88), n = W.richtung(0, 1); W.B.ring('i_farbe', p, n, 0.255, 0.15, i % 2 ? '#202225' : '#2a2d31'); W.B.ring('i_farbe', p, n, 0.1, 0.17, ['#c9cdd2', '#6a6f75', '#c9a13a'][i % 3]); } } for (const a of [-3.5, 0, 3.5]) r.k('i_farbe', a, 0, 0, 0.07, 0.6, 2.8, '#2c4a8c'); { const p = r.P(0, 0), q = W.p3(...p, 0); W.B.sperren.kasten(q[0], q[2], 0.31, 3.5, 6.93, { haus: true, oben: 3 }); }
			// Beratung: Tresen mit Bildschirm, zwei Sessel, Kisten
			const t = M(9.6, 11.6, 180); W.fleck('schatten', 9.6, 11.6, 3, 1.4); t.k('i_farbe', 0, 0, 0, 2.4, 0.7, 1.02, '#23262a', { sperre: 1 }); t.k('i_holz', 0, 0, 1.02, 2.5, 0.8, 0.05, '#c8a478'); t.k('strahl', 0, 0.36, 0.1, 2.3, 0.02, 0.04, '#ff3b30'); t.k('i_farbe', 0.5, 0, 1.07, 0.62, 0.05, 0.4, '#17191c'); t.k('strahl', 0.5, -0.03, 1.1, 0.56, 0.01, 0.34, '#bfe0ff');
			sofa(12.6, 20.0 - 0.45, 180, 2.3, '#c3271f', '#8c1a15'); tisch(12.6, 18.0, 1.0, 0.5, 0.42, '#8a6a48'); pflanze(10.6, 20.0, 1.6); pflanze(14.4, 10.6, 1.6);
			for (const [u, v, f] of [[8.4, 23.4, '#c3271f'], [9.3, 23.4, '#33383e']]) { const w = M(u, v, 180); w.k('i_farbe', 0, 0, 0.08, 0.8, 0.6, 0.95, f, { sperre: 1 }); for (let j = 0; j < 5; j++) w.k('i_farbe', 0, 0.305, 0.2 + j * 0.16, 0.66, 0.02, 0.025, '#e6e8ea'); }
			// Ausstellung: Lichtlinien an der Decke, niedrige Sperren unter den Autos
			for (const [u, v, d] of [[4.3, 4.6, 160], [10.6, 6.2, 205]]) { leucht(u, v, 3.82, 0.12, 4.4, '#ffffff', d); for (const s of [-1.2, 1.2]) { const q = M(u, v, d).P(s, 0); leucht(q[0], q[1], 3.82, 0.12, 4.4, '#ffffff', d); } const p = W.p3(u, v, 0); if (!klein || u > 9) W.B.sperren.kasten(p[0], p[2], 1.0, 2.35, 6.93 + d, { haus: true, oben: 1.6 }); W.k('i_farbe', u + (u > 9 ? -2 : 2.1), v + 1.4, 0, 0.3, 0.24, 1.0, '#23262a', { sperre: 1 }); W.k('strahl', u + (u > 9 ? -2 : 2.1), v + 1.4, 1.0, 0.28, 0.22, 0.02, '#bfe0ff'); }
			W.tafel('plakat1', -5.22, 3.4, 1.1, 1.0, 1.4, 90); W.tafel('plakat2', -5.22, 1.6, 1.1, 1.0, 1.4, 90);
		},
	];
}
