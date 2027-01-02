// Formen des Körpers für die Spielfigur: Rumpf + Ärmel, Hose, nackte Haut, Kopf mit Haaren und Bart, Hals, Hände.
// Alles als weiche Flächen (figur_koerper.js) in der Grundgröße 1,80 m. Die Gelenkpunkte sind dieselben wie in figur.js:
// Schulter y 1,42 · Ellbogen 0,29 darunter · Hüfte y 0,92 · Knie 0,42 darunter · Fuß 0,50 darunter.
import * as THREE from 'three';
import { Z, kegel, ei, weg, frei, vereint, netz, leer, dazu, fest, form, formSchritte, weich, tab, rausch } from './figur_koerper.js';

const { min, max, abs, sqrt, sin, cos, atan2, exp, sign, PI } = Math;

// Rasterweiten je Stufe (0 grob, 1 mittel, 2 fein)
const H_LEIB = [0.056, 0.0348, 0.0226], H_KOPF = [0.027, 0.016, 0.0103], H_HAAR = [0.033, 0.0205, 0.0132], H_HAND = [0.021, 0.012, 0.007];
export const H_EGO_HAND = 0.0046;

// ---------- Rumpfmaße ----------
// Stoffdicke je Oberteil: Alles, was auf dem Rumpf liegt (Taschen, Kette, Gurte), rechnet mit denselben Formeln.
const DICKE = { tshirt: 0.004, trikot: 0.005, polo: 0.005, warnweste: 0.004, hawaii: 0.006, unterhemd: 0.002, hemd: 0.007, hemduni: 0.007, pullover: 0.009, hoodie: 0.012, jacke: 0.013, lederjacke: 0.012, trainingsjacke: 0.011, weste: 0.014, sakko: 0.012, bademantel: 0.016, kostuem: 0.007 };
const HALB = [[0.84, 0.13], [0.9, 0.153], [0.97, 0.16], [1.03, 0.15], [1.1, 0.142], [1.2, 0.156], [1.3, 0.174], [1.37, 0.18], [1.42, 0.17], [1.45, 0.135], [1.475, 0.082], [1.495, 0.056], [1.515, 0.028]];
const HINTEN = [[0.84, 0.08], [0.9, 0.108], [0.96, 0.112], [1.05, 0.094], [1.12, 0.09], [1.22, 0.104], [1.32, 0.115], [1.4, 0.108], [1.45, 0.088], [1.49, 0.062], [1.515, 0.03]];
const VORN = [[0.84, 0.07], [0.9, 0.092], [0.97, 0.097], [1.08, 0.094], [1.18, 0.102], [1.28, 0.118], [1.34, 0.12], [1.41, 0.102], [1.45, 0.072], [1.475, 0.054], [1.49, 0.048], [1.515, 0.024]];

export function rumpfMasse(st, art) {
	const off = DICKE[art] ?? 0.007;
	const wT = y => st.taille + (st.schulter - st.taille) * weich(1.03, 1.4, y);
	const hueft = y => 1 + (st.becken - 1) * weich(1.12, 0.96, y); // am Becken breiter (mollig)
	const halb = y => tab(HALB, y) * st.breit * wT(y) * hueft(y) + off;
	const hinten = y => tab(HINTEN, y) * st.tief * hueft(y) + off;
	const vorn = y => {
		let z = tab(VORN, y) * st.tief * hueft(y);
		if (st.bauch) { const q = 1 - ((y - 1.12) / 0.25) ** 2; if (q > 0) z = max(z, 0.05 + 0.148 * sqrt(q)); }
		return z + off;
	};
	const T = f => { const a = new Float32Array(401); for (let i = 0; i <= 400; i++) a[i] = f(0.8 + i * 0.002); return y => { const u = (y - 0.8) * 500, i = u <= 0 ? 0 : u >= 399 ? 399 : u | 0; return a[i] + (a[i + 1] - a[i]) * (u - i < 0 ? 0 : u - i > 1 ? 1 : u - i); }; };
	return { off, halb: T(halb), hinten: T(hinten), vorn: T(vorn) };
}
// Rumpf als Form: Querschnitt leicht eckige Ellipse mit den Maßen oben
function rumpfForm(halb, hinten, vorn, unten, oben, k) {
	return frei((x, y, z) => {
		const a = halb(y), b = z > 0 ? vorn(y) : hinten(y), u = abs(x / a), v = abs(z / b), r = sqrt(sqrt(u * u * u * u + v * v * v * v) * 0.5 + (u * u + v * v) * 0.5);
		return max((r - 1) * min(a, b), y - oben, unten - y);
	}, [-0.34, unten - 0.02, -0.25, 0.34, oben + 0.02, 0.3], k);
}

// ---------- Maße der Glieder ----------
export const A_ARM = 0.44, A_BEIN = 0.075; // Haltung beim Vernetzen (Arme und Beine abgespreizt, damit nichts zusammenklebt)
export function gelenkMasse(st) { return { sx: 0.16 * st.breit * st.schulter + 0.04 * st.dick, hx: 0.092 * st.huefte }; }
const achse = (x, y, seite, a) => { const dx = seite * sin(a), dy = -cos(a); return { p: s => [x + dx * s, y + dy * s, 0], lauf: (px, py) => (px - x) * dx + (py - y) * dy, quer: (px, py, pz) => { const s = (px - x) * dx + (py - y) * dy; return sqrt((px - x - dx * s) ** 2 + (py - y - dy * s) ** 2 + pz * pz); } }; };

const AERMEL_LANG = { bademantel: 1.2, jacke: 1.1, lederjacke: 1.09, sakko: 1.05, trainingsjacke: 1.06, hoodie: 1.08, pullover: 1.03 };
// Ärmel-Formen entlang der Armachse ab Schulter
function aermelFormen(A, st, art, laenge, off) {
	const d = st.dick, w = AERMEL_LANG[art] || 1, L = [];
	if (laenge === 'lang') {
		L.push(kegel(A.p(0.03), A.p(0.16), 0.045 * d * w + off * 0.4, 0.0455 * d * w + off * 0.4, 0.02));
		L.push(kegel(A.p(0.16), A.p(0.29), 0.0455 * d * w + off * 0.4, 0.041 * d * w + off * 0.3, 0.003));
		L.push(kegel(A.p(0.29), A.p(0.37), 0.041 * d * w + off * 0.3, 0.0405 * d * w + off * 0.3, 0.003));
		L.push(kegel(A.p(0.37), A.p(0.52), 0.0405 * d * w + off * 0.3, 0.032 * d * w + off * 0.2, 0.003));
	} else if (laenge === 'kurz') {
		L.push(kegel(A.p(0.03), A.p(0.17), 0.046 * d + off * 0.5, 0.05 * d + off * 0.6, 0.02));
	}
	return L;
}
// nackter Arm (ab Lauflänge ab)
function armHaut(A, st, ab, bis = 0.575) {
	const d = st.dick, L = [];
	const teil = (a, b, ra, rb, k) => { if (b > ab) L.push(kegel(A.p(max(a, ab)), A.p(b), ra, rb, k)); };
	teil(0.025, 0.14, 0.044 * d, 0.043 * d, 0.015); teil(0.14, 0.29, 0.043 * d, 0.033 * d, 0.003);
	teil(0.29, 0.36, 0.033 * d, 0.036 * d, 0.003); teil(0.36, 0.48, 0.036 * d, 0.0255 * d, 0.003);
	L.push(kegel(A.p(0.48), A.p(bis), 0.0235 * d, 0.018, 0.001, 1.22)); // Handgelenk: flach wie die Handwurzel
	return L;
}

// ---------- Hose ----------
const HOSE_LANG = { jeans: { w: 1, u: 0.06 }, chino: { w: 0.95, u: 0.05 }, cargo: { w: 1.07, u: 0.064 }, baggy: { w: 1.18, u: 0.08 }, schlag: { w: 0.93, u: 0.092 }, jogging: { w: 1.04, u: 0.044 }, kostuem: { w: 1.02, u: 0.052 } };
export const HOSE_KURZ = { shorts: 0.31, bermuda: 0.43, cargoshorts: 0.37, boxer: 0.2, radler: 0.34 };
function beinFormen(L, st, hoseArt, seite, mitte) {
	const B = achse(seite * mitte, 0.92, seite, A_BEIN), d = st.dick, kurz = HOSE_KURZ[hoseArt], f = HOSE_LANG[hoseArt] || HOSE_LANG.jeans, w = kurz ? (hoseArt === 'radler' ? 0.93 : 1.06) : f.w;
	L.push(kegel(B.p(-0.015), B.p(0.19), 0.084 * d * min(w, 1.08), 0.074 * d * w, 0.018));
	L.push(kegel(B.p(0.19), B.p(0.42), 0.074 * d * w, 0.058 * d * w, 0.003));
	if (!kurz) {
		const u = f.u * d;
		if (hoseArt === 'schlag') { L.push(kegel(B.p(0.42), B.p(0.6), 0.058 * d * w, 0.055 * d, 0.003)); L.push(kegel(B.p(0.6), B.p(0.83), 0.055 * d, u, 0.003)); }
		else { L.push(kegel(B.p(0.42), B.p(0.56), 0.058 * d * w, (0.058 * d * w + u) / 2 + 0.003, 0.003)); L.push(kegel(B.p(0.56), B.p(0.83), (0.058 * d * w + u) / 2 + 0.003, u, 0.003)); }
		if (hoseArt === 'baggy') L.push(ei(B.p(0.795), [u * 1.14, 0.032, u * 1.16], 0.012));
		if (hoseArt === 'jogging') L.push(kegel(B.p(0.795), B.p(0.83), u * 1.08, u * 1.04, 0.004));
	}
	return B;
}

// ---------- Körper (Oberteil, Hose, Haut) ----------
// Knochen: 0 innen (Becken), 1 ober, 2/3 Schulter/Ellbogen links (+X), 4/5 rechts, 6/7 Hüfte/Knie links, 8/9 rechts
function gewichte(st, AL, AR) {
	return (x, y, z) => {
		const A = x > 0 ? AL : AR, s = A.lauf(x, y), q = A.quer(x, y, z);
		const a = weich(-0.085, 0.17, s) * weich(0.165 * st.dick, 0.052 * st.dick, q - max(0, 0.08 - s) * 0.3);
		if (a > 0.001 && y > 0.8) {
			const e = weich(0.24, 0.34, s), k = x > 0 ? 2 : 4;
			if (e > 0) return [k, a * (1 - e), k + 1, a * e, 1, 1 - a];
			return [k, max(0, 2 * a - 1), x > 0 ? 10 : 11, 1 - abs(2 * a - 1), 1, max(0, 1 - 2 * a)];
		}
		let b = weich(0.985, 0.83, y);
		if (b > 0.001) {
			const ax = abs(x);
			if (y > 0.76) b *= 0.5 + 0.5 * weich(0.005, 0.07, ax);
			const knie = weich(0.365, 0.475, 0.92 - y);
			const links = y > 0.74 ? weich(-0.035, 0.035, x) : x > 0 ? 1 : 0;
			if (knie > 0) { const k = x > 0 ? 6 : 8; return [k, b * (1 - knie), k + 1, b * knie, 0, 1 - b]; }
			return [6, b * links, 8, b * (1 - links), 0, 1 - b];
		}
		const o = weich(0.945, 1.1, y);
		return [1, o, 0, 1 - o, 0, 0];
	};
}
const glocke = (x, mitte, breit) => exp(-(((x - mitte) / breit) ** 2));

// p: { art, aermel: 'lang'|'kurz'|'ohne', hoseArt } → geteilte Form mit Zonen Haut/Oberteil/Ärmel/Hose
const leibPlan = (st, stName, p, stufe) => { const { art, aermel, hoseArt } = p; return [['leib', stName, art, aermel, hoseArt, stufe].join('|'), function* () {
		const h = H_LEIB[stufe], M = rumpfMasse(st, art), G = gelenkMasse(st), s = leer();
		const AL = achse(G.sx, 1.42, 1, A_ARM), AR = achse(-G.sx, 1.42, -1, A_ARM), gew = gewichte(st, AL, AR);
		const xm = G.sx + 0.34, breitZ = [0.22, 0.27];

		// Oberteil mit Ärmeln
		const ende = aermel === 'lang' ? 0.53 : aermel === 'kurz' ? 0.15 : 0;
		const unten = art === 'bademantel' ? 0.9 : st.bauch ? 0.925 : art === 'kostuem' ? 0.94 : 0.958;
		const U = y => weich(1.06, 0.99, y), hueftW = G.hx + 0.084 * st.dick * min(1.1, (HOSE_LANG[hoseArt]?.w ?? 1.06)) + 0.005 + M.off * 0.4; // unten weit genug, sonst stößt die Hose durch
		const oben = [rumpfForm(y => max(M.halb(y), hueftW * U(y)), y => max(M.hinten(y), (0.119 * st.becken + M.off * 0.6) * U(y)), y => max(M.vorn(y), (0.084 * st.dick + M.off * 0.6 + 0.006) * U(y)), unten, 1.505, 0.03)];
		for (const [A, seite] of [[AL, 1], [AR, -1]]) {
			if (aermel !== 'ohne') {
				oben.push(ei([seite * (G.sx - 0.022), 1.395, -0.004], [0.043 * st.dick + M.off * 0.4, 0.04 + M.off * 0.3, 0.046 * st.dick + M.off * 0.5], 0.028));
				oben.push(...aermelFormen(A, st, art, aermel, M.off));
			}
			oben.push(kegel([seite * 0.025, 1.47, -0.014], [seite * (G.sx * 0.84), 1.418, -0.01], 0.027 + M.off * 0.4, 0.027 + M.off * 0.4, 0.03)); // Nackenmuskel/Schulterlinie
		}
		const saum = (x, y) => { const A = x > 0 ? AL : AR; if (ende && abs(x) > G.sx * 0.5) { const l = A.lauf(x, y); if (l > ende - 0.05 && A.quer(x, y, 0) < 0.13) return l - ende; } return -1; };
		const nOben = netz(vereint(oben, saum), [-xm, unten - 0.02, -breitZ[0], xm, 1.53, breitZ[1]], h);
		// Ärmelansatz als saubere Naht: Punkte nahe der Linie genau darauf ziehen (gemalte Stoffe stoßen dann gerade an die Ärmel)
		const naht = (x, y) => abs(x) - (G.sx - 0.03) + (y - 1.38) * 0.22;
		if (aermel !== 'ohne') for (let i = 0; i < nOben.pos.length; i += 3) {
			const x = nOben.pos[i], v = naht(x, nOben.pos[i + 1]);
			if (nOben.pos[i + 1] > 1.22 && abs(v) < h * 0.55) nOben.pos[i] = x - sign(x) * v;
		}
		for (let i = 0; i < nOben.pos.length; i += 3) {
			const x = nOben.pos[i], y = nOben.pos[i + 1];
			if (abs(y - unten) < h * 0.75 && abs(x) < G.sx) nOben.pos[i + 1] = unten; // Saum unten
			else if (ende && abs(x) > G.sx * 0.5) { const A = x > 0 ? AL : AR, v = A.lauf(x, y) - ende; if (abs(v) < h * 0.75 && A.quer(x, y, 0) < 0.13) { const d = A.p(1), o = A.p(0); nOben.pos[i] -= (d[0] - o[0]) * v; nOben.pos[i + 1] -= (d[1] - o[1]) * v; } } // Ärmelsaum
		}
		yield;
		dazu(s, nOben, (x, y, z) => {
			const A = x > 0 ? AL : AR, l = A.lauf(x, y), arm = aermel !== 'ohne' && naht(x, y) > -1e-5 && (y > 1.3 || A.quer(x, y, z) < 0.085 * st.dick);
			const stoff = art === 'lederjacke' ? 3 : 1;
			if (arm) {
				return [Z.aermel, 1, 0, l + z * 0.35, aermel === 'lang' ? glocke(l, 0.3, 0.05) * (z > 0 ? 1 : 0.55) + glocke(l, 0.49, 0.03) * 0.5 : 0, stoff];
			}
			const falte = glocke(y, 1.055, 0.05) * 0.55 + glocke(y, 1.33, 0.05) * glocke(abs(x), G.sx * 0.8, 0.04) * 0.6;
			return [Z.oben, 1, 0, y + abs(x) * 0.45, art === 'unterhemd' ? falte * 0.4 : falte, stoff];
		}, gew);
		const nOberEnde = s.idx.length;

		// Hose (bzw. bei Kostümen die gewählte/grüne Beinfarbe)
		const kurz = HOSE_KURZ[hoseArt];
		const H = rumpfMasse(st, 'unterhemd'); // Becken ohne Stoffzugabe
		const hose = [rumpfForm(y => H.halb(y) - 0.002, y => H.hinten(y) - 0.004, y => H.vorn(y) - 0.004, 0.865, 1.04, 0.03)];
		for (const seite of [1, -1]) {
			hose.push(ei([seite * 0.066 * st.huefte, 0.9, -0.048 * st.becken], [0.07 * st.becken, 0.082, 0.07 * st.becken], 0.035)); // Gesäß
			beinFormen(hose, st, hoseArt, seite, G.hx);
		}
		const beinEnde = kurz ? kurz - 0.02 : 0.825, BL = achse(G.hx, 0.92, 1, A_BEIN), BR = achse(-G.hx, 0.92, -1, A_BEIN);
		const hosenSaum = (x, y) => (y > 0.86 ? y - 1.04 : (x > 0 ? BL : BR).lauf(x, y) - beinEnde);
		const xh = G.hx + 0.2;
		const nHose = netz(vereint(hose, hosenSaum), [-xh, 0.92 - beinEnde - 0.03, -breitZ[0], xh, 1.06, breitZ[1]], h);
		for (let i = 0; i < nHose.pos.length; i += 3) {
			const x = nHose.pos[i], y = nHose.pos[i + 1]; if (y > 0.86) continue;
			const B = x > 0 ? BL : BR, v = B.lauf(x, y) - beinEnde;
			if (abs(v) < h * 0.75) { const d = B.p(1), o = B.p(0); nHose.pos[i] -= (d[0] - o[0]) * v; nHose.pos[i + 1] -= (d[1] - o[1]) * v; } // Beinsaum
		}
		yield;
		dazu(s, nHose, (x, y) => {
			const B = x > 0 ? BL : BR, l = B.lauf(x, y);
			const falte = glocke(l, 0.42, 0.06) * 0.55 + glocke(y, 0.9, 0.035) * glocke(abs(x), 0.05, 0.05) * 0.8 + (kurz ? 0 : weich(0.7, 0.8, l) * (hoseArt === 'baggy' || hoseArt === 'jogging' ? 1.3 : 0.75));
			const art2 = hoseArt === 'jeans' || hoseArt === 'baggy' || hoseArt === 'schlag' ? 4 : 1;
			let zone = Z.hose, ton = 1;
			if (y > 1.012) ton = 0.82; // Bund
			else if (hoseArt === 'jogging' && y < 0.86 && l > beinEnde - 0.045) ton = 0.65; // Bündchen
			return [zone, ton, 0, y > 0.86 ? y : l, falte, art2];
		}, gew);

		// nackte Haut: Arme und Beine
		const haut = [], xa = G.sx + 0.36;
		for (const [A, seite] of [[AL, 1], [AR, -1]]) {
			haut.push(...armHaut(A, st, aermel === 'lang' ? 0.49 : aermel === 'kurz' ? 0.13 : 0));
			if (aermel === 'ohne') haut.push(ei([seite * (G.sx - 0.022), 1.393, -0.004], [0.044 * st.dick, 0.041, 0.047 * st.dick], 0.025), kegel([seite * 0.025, 1.47, -0.012], [seite * G.sx * 0.84, 1.416, -0.008], 0.024, 0.026, 0.03));
		}
		if (kurz) for (const seite of [1, -1]) {
			const B = seite > 0 ? BL : BR, d = st.dick, a = beinEnde - 0.05;
			haut.push(kegel(B.p(a), B.p(0.42), (0.072 - (a - 0.19) * 0.1) * d * 0.93, 0.048 * d, 0.003), kegel(B.p(0.42), B.p(0.55), 0.048 * d, 0.049 * d, 0.003), kegel(B.p(0.55), B.p(0.86), 0.049 * d, 0.031, 0.003));
			const w = B.p(0.55); haut.push(ei([w[0], w[1] + 0.005, -0.008 * d], [0.043 * d, 0.1, 0.048 * d], 0.03), ei([B.p(0.43)[0], 0.49, 0.014 * d], [0.028, 0.032, 0.028], 0.015)); // Wade, Kniescheibe
		}
		const armAb = aermel === 'lang' ? 0.49 : aermel === 'kurz' ? 0.13 : -1;
		const hautSchnitt = (x, y) => { const A = x > 0 ? AL : AR; return armAb > 0 && y > 0.86 && abs(x) > G.sx * 0.5 ? armAb - A.lauf(x, y) : -1; };
		const nh = (x0, x1, y0, y1) => netz(vereint(haut, hautSchnitt), [x0, y0, -0.14, x1, y1, 0.14], stufe ? h * 0.86 : h);
		const hautEig = (x, y, z) => { const t = 1 + (rausch(x * 40, y * 40, z * 40) - 0.5) * 0.09, l = (x > 0 ? AL : AR).lauf(x, y); const rot = abs(x) > G.sx && y > 0.9 ? glocke(l, 0.29, 0.03) * 0.5 : glocke(y, 0.49, 0.03) * 0.5; return [Z.haut, t, rot, l, glocke(y, 0.5, 0.025) * 0.25, 0]; };
		// Arme links/rechts getrennt abtasten (der leere Raum dazwischen würde nur Zeit kosten)
		if (aermel === 'ohne') dazu(s, nh(-xa, xa, 0.9, 1.53), hautEig, gew);
		else for (const [A, seite] of [[AL, 1], [AR, -1]]) { const a = A.p(max(0, armAb))[0], b = A.p(0.575)[0]; dazu(s, nh(min(a, b) - 0.08, max(a, b) + 0.08, A.p(0.6)[1], A.p(max(0, armAb))[1] + 0.08), hautEig, gew); yield; }
		if (kurz) dazu(s, netz(vereint(haut.slice(-10), (x, y) => y - (0.92 - beinEnde + 0.05)), [-xh, 0.04, -0.12, xh, 0.92 - beinEnde + 0.07, 0.12], stufe ? h * 0.86 : h), hautEig, gew);

		const b = fest(s);
		// Dreiecke sortieren: [Oberteil-Rumpf | Rumpf-Rest | Arme | Beine] für Muster, Ego (nur Arme) und Fahrzeug (ohne Beine)
		const T = [[], [], [], []], si = b.skinIndex.array, idx = b.index;
		for (let i = 0; i < idx.length; i += 3) {
			const k = [si[idx[i] * 4], si[idx[i + 1] * 4], si[idx[i + 2] * 4]];
			const arm = k.some(v => v >= 2 && v <= 5), bein = k.every(v => v >= 6);
			T[arm ? 2 : bein ? 3 : i < nOberEnde ? 0 : 1].push(idx[i], idx[i + 1], idx[i + 2]);
		}
		b.teile = T;
		// Lage für gemalte Stoffmuster (rund um den Rumpf: u = 0 vorn Mitte, v wie bei der alten Kapsel)
		Object.assign(b, musterLage(b, AL, AR));
		return b;
	}]; };
export const koerper = (st, stName, p, stufe) => form(...leibPlan(st, stName, p, stufe));
export const koerperSchritte = (st, stName, p, stufe) => formSchritte(...leibPlan(st, stName, p, stufe));
const V_TAB = [[0.9, 0], [1.065, 0.33], [1.335, 0.67], [1.42, 0.79], [1.47, 0.89], [1.51, 1]];
function musterLage(b, AL, AR) {
	const p = b.position.array, uv = new Float32Array(b.n * 2), uvA = AL ? new Float32Array(b.n * 2) : null;
	for (let i = 0; i < b.n; i++) {
		const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
		uv[i * 2] = (atan2(x, z) / (2 * PI) + 1) % 1; uv[i * 2 + 1] = tab(V_TAB, y);
		if (uvA) { const A = x > 0 ? AL : AR, l = A.lauf(x, y), m = A.p(l); uvA[i * 2] = (atan2(x - m[0], z) / (2 * PI) + 1) % 1; uvA[i * 2 + 1] = 0.7 - l * 1.3; } // Ärmel: rund um den Arm, längs nach unten
	}
	return { uv, uvA };
}
// Eigenes Netz für gemalten Stoff: Punkte an der Naht (u springt von 1 auf 0) doppeln
export function musterGeometrie(b, dreiecke, U) {
	const neu = new Map(), pos = [], nor = [], uv = [], si = [], sw = [], falte = [], idx = [];
	const P = b.position.array, N = b.normal.array, I = b.skinIndex.array, W = b.skinWeight.array, F = b.falte.array;
	const punkt = (i, plus) => {
		const k = i * 2 + plus; let n = neu.get(k);
		if (n === undefined) { n = pos.length / 3; neu.set(k, n); pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); uv.push(U[i * 2] + plus, U[i * 2 + 1]); si.push(I[i * 4], I[i * 4 + 1], I[i * 4 + 2], 0); sw.push(W[i * 4], W[i * 4 + 1], W[i * 4 + 2], 0); falte.push(F[i * 3], F[i * 3 + 1], F[i * 3 + 2]); }
		return n;
	};
	for (let i = 0; i < dreiecke.length; i += 3) {
		const a = dreiecke[i], c = dreiecke[i + 1], d = dreiecke[i + 2], um = max(U[a * 2], U[c * 2], U[d * 2]) - min(U[a * 2], U[c * 2], U[d * 2]) > 0.5;
		for (const j of [a, c, d]) idx.push(punkt(j, um && U[j * 2] < 0.5 ? 1 : 0));
	}
	const g = new THREE.BufferGeometry(), A = (v, n, T = Float32Array) => new THREE.BufferAttribute(T.from(v), n);
	g.setAttribute('position', A(pos, 3)); g.setAttribute('normal', A(nor, 3)); g.setAttribute('uv', A(uv, 2)); g.setAttribute('falte', A(falte, 3));
	g.setAttribute('skinIndex', A(si, 4, Uint16Array)); g.setAttribute('skinWeight', A(sw, 4)); g.setIndex(idx);
	return g;
}

// Warnweste: zweite Lage über dem T-Shirt
const westePlan = (st, stName, stufe) => ['weste|' + stName + '|' + stufe, function* () {
		const M = rumpfMasse(st, 'warnweste'), G = gelenkMasse(st), s = leer(), o = 0.007;
		const f = vereint([rumpfForm(y => (y > 1.38 ? M.halb(y) + o : min(M.halb(y) + o, 0.21 * st.breit + 0.01)), y => M.hinten(y) + o, y => M.vorn(y) + o, 1.04, 1.47, 0)],
			(x, y) => max(y - 1.47, abs(x) - (G.sx - 0.055))); // Armausschnitt
		dazu(s, netz(f, [-0.3, 1.02, -0.22, 0.3, 1.5, 0.27], H_LEIB[stufe]), (x, y) => [Z.oben, 1, 0, y, 0.2, 1], (x, y) => { const w = weich(0.945, 1.1, y); return [1, w, 0, 1 - w, 0, 0]; });
		const b = fest(s); Object.assign(b, musterLage(b));
		return b;
	}];
export const weste = (st, stName, stufe) => form(...westePlan(st, stName, stufe));
export const westeSchritte = (st, stName, stufe) => formSchritte(...westePlan(st, stName, stufe));

// ---------- Beine für die Sicht ohne Rumpf (Motorrad): getrennt, ohne Becken, nach hinten aus dem Bild ----------
export function egoBeine(st, stName, hoseArt, stufe) {
	return form(['egobein', stName, hoseArt, stufe].join('|'), () => {
		const G = gelenkMasse(st), d = st.dick, s = leer(), h = H_LEIB[stufe], kurz = HOSE_KURZ[hoseArt], beinEnde = kurz ? kurz - 0.02 : 0.825;
		for (const seite of [1, -1]) {
			const formen = [], B = beinFormen(formen, st, hoseArt, seite, G.hx), k = seite > 0 ? 6 : 8;
			formen.splice(0, 1, kegel(B.p(-0.24), B.p(0.02), 0.035 * d, 0.07 * d, 0.01), kegel(B.p(0.02), B.p(0.19), 0.07 * d, 0.074 * d * (HOSE_LANG[hoseArt]?.w ?? 1), 0.01)); // statt Hüftansatz
			const gew = (x, y) => { const e = weich(0.365, 0.475, 0.92 - y); return [k, 1 - e, k + 1, e, 0, 0]; };
			const kasten = (a, b, r) => { const p = B.p(a), q = B.p(b); return [min(p[0], q[0]) - r, q[1] - 0.06, -r, max(p[0], q[0]) + r, p[1] + 0.07, r]; };
			dazu(s, netz(vereint(formen, (x, y) => B.lauf(x, y) - beinEnde), kasten(-0.24, beinEnde, 0.13), h), (x, y) => [Z.hose, 1, 0, B.lauf(x, y), glocke(B.lauf(x, y), 0.42, 0.06) * 0.55, hoseArt === 'jeans' || hoseArt === 'baggy' || hoseArt === 'schlag' ? 4 : 1], gew);
			if (kurz) {
				const a = beinEnde - 0.05, haut = [kegel(B.p(a), B.p(0.42), 0.066 * d, 0.048 * d, 0.003), kegel(B.p(0.42), B.p(0.55), 0.048 * d, 0.049 * d, 0.003), kegel(B.p(0.55), B.p(0.86), 0.049 * d, 0.031, 0.003)];
				dazu(s, netz(vereint(haut), kasten(a, 0.86, 0.1), h * 0.86), (x, y) => [Z.haut, 1, 0, B.lauf(x, y), 0, 0], gew);
			}
		}
		return fest(s);
	});
}

// ---------- Arm für die Ich-Ansicht (hängt gerade, Ursprung Schulter; Knochen 0 Schulter, 1 Ellbogen) ----------
export function egoArm(st, stName, art, aermel, stufe, stumpf = false) {
	return form(['egoarm', stName, art, aermel, stufe, stumpf].join('|'), () => {
		const A = achse(0, 0, 1, 0), M = rumpfMasse(st, art), s = leer(), h = stufe >= 2 ? 0.0085 : stufe ? 0.012 : 0.016;
		const gew = (x, y) => { const e = weich(0.245, 0.335, -y); return [0, 1 - e, 1, e, 0, 0]; };
		const ende = aermel === 'lang' ? 0.535 : 0.15;
		// stumpf: statt runder Schulter ein schmal beginnender Oberarm ab 14 cm unter dem Gelenk
		const auslauf = (formen, r) => stumpf ? [kegel(A.p(0.14), A.p(0.29), 0.012, r, 0.01), ...formen] : formen;
		const oben = aermelFormen(A, st, art, aermel, M.off), ww = st.dick * (AERMEL_LANG[art] || 1);
		const stoffArm = !stumpf ? oben : aermel === 'lang' ? auslauf(oben.slice(2), 0.041 * ww + M.off * 0.3) : [kegel(A.p(0.125), A.p(0.165), 0.036 * st.dick, 0.05 * st.dick + M.off * 0.6, 0.01)];
		if (aermel !== 'ohne') dazu(s, netz(vereint(stoffArm, (x, y) => -y - ende), [-0.1, -ende - 0.02, -0.1, 0.1, stumpf ? -0.08 : 0.08, 0.1], h),
			(x, y, z) => [Z.aermel, 1, 0, -y + z * 0.35, glocke(-y, 0.3, 0.05) + glocke(-y, 0.49, 0.035) * 0.7, art === 'lederjacke' ? 3 : 1], gew);
		const ab = aermel === 'lang' ? 0.49 : aermel === 'kurz' ? 0.09 : 0;
		const nackt = !stumpf || aermel === 'lang' ? armHaut(A, st, ab, 0.565) : aermel === 'kurz' ? armHaut(A, st, 0.13, 0.565) : auslauf(armHaut(A, st, 0.29, 0.565), 0.033 * st.dick);
		dazu(s, netz(vereint(nackt, (x, y) => ab + y), [-0.08, -0.62, -0.08, 0.08, -ab + 0.06, 0.08], h * 0.85),
			(x, y, z) => [Z.haut, 1 + (rausch(x * 70, y * 70, z * 70) - 0.5) * 0.1, glocke(-y, 0.29, 0.03) * 0.4, -y, 0, 0], gew);
		return fest(s);
	});
}

// ---------- Kopf (Ursprung Kopfmitte, Gesicht nach +Z, Schädel ≈ 0,108 m) ----------
function kopfFormen(sx) {
	const L = [
		ei([0, 0.014, -0.006], [0.105 * sx, 0.112, 0.108], 0.03),  // Hirnschädel
		ei([0, -0.012, 0.012], [0.09 * sx, 0.1, 0.09], 0.03),       // Gesicht
		ei([0, -0.085, 0.064], [0.03 * sx, 0.022, 0.024], 0.032),
		ei([0, -0.057, 0.066], [0.036 * sx, 0.032, 0.03], 0.03),   // Mundpartie  // Kinn
		kegel([-0.04 * sx, 0.038, 0.082], [0.04 * sx, 0.038, 0.082], 0.015, 0.015, 0.02), // Brauenbogen
	];
	for (const s of [1, -1]) L.push(
		kegel([s * 0.056 * sx, -0.043, 0.006], [s * 0.012, -0.086, 0.062], 0.019, 0.016, 0.038), // Unterkiefer
		ei([s * 0.041 * sx, -0.041, 0.052], [0.031, 0.033, 0.033], 0.036),                   // Wange
		ei([s * 0.05 * sx, -0.014, 0.056], [0.031, 0.026, 0.031], 0.03),                   // Wangenknochen
	);
	return L;
}
export const kopfFlaeche = sx => vereint(kopfFormen(sx)); // ohne Nase, Ohren: Grundlage für Haare und Bart
function gesichtFormen(sx) {
	const L = kopfFormen(sx);
	for (const s of [1, -1]) L.push(weg(ei([s * 0.036, 0.013, 0.109], [0.0228, 0.0158, 0.017]), 0.012)); // Augenhöhlen
	L.push(kegel([0, 0.02, 0.091], [0, -0.014, 0.108], 0.0068, 0.0085, 0.012), ei([0, -0.0165, 0.108], [0.0115, 0.0095, 0.0105], 0.007));
	for (const s of [1, -1]) L.push(ei([s * 0.011, -0.0195, 0.101], [0.0085, 0.007, 0.0085], 0.006)); // Nasenflügel
	// Lippen
	for (const s of [1, -1]) L.push(kegel([s * 0.023, -0.0488, 0.0915], [0, -0.0478, 0.099], 0.002, 0.0042, 0.007), kegel([s * 0.018, -0.0543, 0.0915], [0, -0.0575, 0.097], 0.0024, 0.0048, 0.007));
	for (const s of [1, -1]) L.push(weg(kegel([0, -0.0526, 0.103], [s * 0.024, -0.0494, 0.1], 0.0021), 0.003)); // Mundspalte, Winkel leicht nach oben
	return L;
}
function ohrFormen(s, sx) {
	const x = s * 0.105 * sx;
	return [
		ei([x - s * 0.003, -0.001, -0.007], [0.0055, 0.025, 0.015], 0.004),
		kegel([x, -0.004, 0.005], [x + s * 0.002, 0.022, 0.001], 0.0038, 0.0046, 0.004), kegel([x + s * 0.002, 0.022, 0.001], [x + s * 0.005, 0.024, -0.016], 0.0046, 0.0046, 0.004),
		kegel([x + s * 0.005, 0.024, -0.016], [x + s * 0.003, -0.004, -0.019], 0.0046, 0.004, 0.004), kegel([x + s * 0.003, -0.004, -0.019], [x, -0.023, -0.005], 0.004, 0.0055, 0.004),
		weg(ei([x + s * 0.006, -0.002, -0.003], [0.007, 0.01, 0.007]), 0.003),
	];
}
const abstandKurve = (pkt, x, y, z) => { let d = 9; for (let i = 1; i < pkt.length; i++) d = min(d, kegel(pkt[i - 1], pkt[i], 0).f(x, y, z)); return d; };
// Punkt auf der Gesichtsfläche bei (x, y), von vorn gesucht
const vorneZ = (f, x, y) => { let z = 0.15; while (z > 0.03 && f(x, y, z) > 0) z -= 0.001; return z; };

// Haaransatz: Höhe je Richtung (0 = vorn, π = hinten)
const ANSATZ = [[0, 0.078], [0.3, 0.08], [0.55, 0.087], [0.9, 0.062], [1.2, 0.03], [1.45, 0.036], [1.75, 0.03], [2.1, -0.032], [2.6, -0.06], [3.2, -0.068]];
const TOPF = [[0, 0.052], [0.9, 0.04], [1.6, 0.022], [2.4, -0.012], [3.2, -0.02]];
const ohneHinten = (pkt, sx) => pkt.map(p => [p[0] * sx, p[1], p[2]]);

// Frisur als Form: { t: Dicke über der Kopfhaut, extra: [Formen], stoppel, kraus, ansatz }
function frisurForm(art, sx, deckt) {
	const E = (c, r, k = 0.02) => ei([c[0] * sx, c[1], c[2]], [r[0] * sx, r[1], r[2]], k);
	const K = (a, b, ra, rb, k = 0.016, sz = 1) => kegel(...ohneHinten([a, b], sx), ra, rb, k, sz);
	const pony = () => K([-0.062, 0.078, 0.078], [0.055, 0.074, 0.084], 0.012, 0.016);
	const nacken = (lang, r = 0.082, unten = r * 0.85) => K([0, 0.0, -0.052], [0, -lang, -0.066], r, unten, 0.03, 0.55);
	const seiten = lang => [1, -1].map(s => K([s * 0.093, 0.03, -0.018], [s * 0.096, -lang, -0.022], 0.026, 0.019, 0.022, 1.5));
	const schwanz = () => [E([0, 0.068, -0.108], [0.032, 0.032, 0.03], 0.008), K([0, 0.062, -0.122], [0, 0.0, -0.152], 0.024, 0.032, 0.012), K([0, 0.0, -0.152], [0, -0.095, -0.138], 0.032, 0.006, 0.012)];
	const dreads = unten => Array.from({ length: 13 }, (_, i) => { const a = PI * (0.08 + (i / 12) * 0.84) + PI, lang = 0.13 + (i % 3) * 0.025, x = cos(a) * 0.106, z = sin(a) * 0.104; return K([x, unten, z - 0.004], [x * 1.14, unten - lang, z * 1.1 - 0.01], 0.012, 0.007, 0.004); });
	const F = { t: 0.01, extra: [], ansatz: ANSATZ, stoppel: false, kraus: 0 };
	if (art === 'glatze') return null;
	if (deckt) {
		F.t = 0.004; F.stoppel = art === 'undercut' || art === 'iro' || art === 'buzz'; F.deckel = 0.06;
		if (art === 'lang') F.extra = [nacken(0.15), ...seiten(0.11)];
		if (art === 'bob') F.extra = [nacken(0.065, 0.088), ...seiten(0.065)];
		if (art === 'vokuhila') F.extra = [nacken(0.165, 0.06, 0.035)];
		if (art === 'pferdeschwanz') F.extra = schwanz();
		if (art === 'dreads') F.extra = dreads(0.01);
		return F;
	}
	if (art === 'kurz') { F.t = 0.0065; F.extra = [E([0, 0.102, 0.008], [0.08, 0.032, 0.09])]; }
	else if (art === 'buzz') { F.t = 0.0025; F.stoppel = true; }
	else if (art === 'seitenscheitel') { F.t = 0.009; F.extra = [E([0.02, 0.104, 0.018], [0.086, 0.034, 0.095]), E([-0.066, 0.09, 0.0], [0.032, 0.03, 0.085], 0.006)]; F.scheitel = -0.042 * sx; }
	else if (art === 'tolle') { F.t = 0.007; F.extra = [E([0, 0.122, 0.052], [0.056, 0.036, 0.046], 0.025), E([0, 0.108, -0.008], [0.064, 0.032, 0.085], 0.025)]; }
	else if (art === 'stachel') {
		F.t = 0.006;
		for (const [t, n] of [[0.0, 1], [0.42, 6], [0.8, 10]]) for (let i = 0; i < n; i++) {
			const a = (i / n) * PI * 2 + t * 3, x = sin(t) * cos(a), z = sin(t) * sin(a) - 0.1, y = cos(t);
			if (!(t > 0.7 && z > 0.35)) F.extra.push(K([x * 0.09, 0.012 + y * 0.105, z * 0.095], [x * 0.15, 0.015 + y * 0.168, z * 0.145], 0.021, 0.002, 0.006));
		}
	} else if (art === 'lang') { F.t = 0.013; F.extra = [pony(), nacken(0.155), ...seiten(0.125)]; }
	else if (art === 'bob') { F.t = 0.016; F.extra = [pony(), nacken(0.06, 0.09), ...seiten(0.07)]; }
	else if (art === 'pferdeschwanz') { F.t = 0.0075; F.extra = schwanz(); }
	else if (art === 'dutt') { F.t = 0.0075; F.extra = [E([0, 0.118, -0.08], [0.044, 0.04, 0.044], 0.006)]; }
	else if (art === 'locken') { F.t = 0.018; F.kraus = 0.011; F.extra = [E([0, 0.1, 0.0], [0.09, 0.045, 0.095])]; }
	else if (art === 'afro') { F.t = 0.018; F.kraus = 0.009; F.extra = [E([0, 0.058, -0.022], [0.152, 0.13, 0.135])]; F.gesichtFrei = true; }
	else if (art === 'dreads') { F.t = 0.012; F.extra = [E([0, 0.098, -0.008], [0.098, 0.04, 0.11]), ...dreads(0.07)]; }
	else if (art === 'undercut') { F.t = 0.0025; F.stoppel = true; F.oben = [E([0, 0.095, 0.006], [0.078, 0.052, 0.098]), E([0, 0.08, -0.045], [0.072, 0.056, 0.064], 0.03)]; }
	else if (art === 'iro') { F.t = 0.0025; F.stoppel = true; }
	else if (art === 'vokuhila') { F.t = 0.012; F.extra = [pony(), nacken(0.17, 0.062, 0.035)]; }
	else if (art === 'halbglatze') { F.t = 0.0085; F.kranz = true; }
	else if (art === 'topf') { F.t = 0.016; F.ansatz = TOPF; }
	else { F.t = 0.0085; F.extra = [K([-0.03, 0.108, 0.045], [0.052, 0.098, 0.062], 0.016, 0.019, 0.022), E([0.012, 0.11, 0.002], [0.082, 0.034, 0.088], 0.028), E([-0.02, 0.085, -0.052], [0.08, 0.05, 0.062], 0.028)]; } // mittelkurz
	return F;
}

// Dreiecke, die ganz im Kopf stecken (Schnittflächen), wegwerfen
function aussen(n, kopf, tief = -0.003) {
	const drin = [], idx = [];
	for (let i = 0; i < n.pos.length; i += 3) drin.push(kopf(n.pos[i], n.pos[i + 1], n.pos[i + 2]) < tief);
	for (let i = 0; i < n.idx.length; i += 3) if (!(drin[n.idx[i]] && drin[n.idx[i + 1]] && drin[n.idx[i + 2]])) idx.push(n.idx[i], n.idx[i + 1], n.idx[i + 2]);
	const neu = new Int32Array(drin.length).fill(-1), pos = [], nor = [];
	const I = idx.map(j => { if (neu[j] < 0) { neu[j] = pos.length / 3; pos.push(n.pos[j * 3], n.pos[j * 3 + 1], n.pos[j * 3 + 2]); nor.push(n.nor[j * 3], n.nor[j * 3 + 1], n.nor[j * 3 + 2]); } return neu[j]; });
	return { pos, nor, idx: I };
}

// ungleiches Raster am Kopf: Gesichtsmitte und vorn fein, Seiten und Hinterkopf grob
const KOPF_WARP = [u => 1.45 * u - 0.02 * Math.tanh(u / 0.03), u => 1.4 * u - 0.025 * Math.tanh((u + 0.02) / 0.04), u => 1.12 * u - 0.015 * Math.log(Math.cosh((u - 0.045) / 0.04))];
// p: { frisur, deckt, bart, kostuem } → Kopfhaut (mit Gesicht, Ohren), Brauen, Haare, Bart als eine Form
const kopfPlan = (sx, p, stufe) => { const { frisur, deckt, bart } = p; return [['kopf', sx, frisur, deckt, bart, p.kostuem === 'dino', stufe].join('|'), function* () {
		const s = leer(), h = H_KOPF[stufe], flaeche = kopfFlaeche(sx), gesicht = vereint(gesichtFormen(sx));
		const bartFlaeche = (x, y, z) => { // > 0: hier wächst kein Bart
			const oberkante = -0.031 - 0.012 * weich(0.04, 0.012, abs(x)) + weich(0.055, 0.092, abs(x)) * 0.045;
			const mund = 1 - sqrt((x / 0.024) ** 2 + ((y + 0.052) / 0.0085) ** 2);
			return max(y - oberkante, -0.004 - z, mund * 0.012);
		};
		const lippen = [[-0.025, -0.051, 0.093], [0, -0.05, 0.103], [0.025, -0.051, 0.093]];
		const kopfEig = (x, y, z) => {
			const ton = 1 + (rausch(x * 90, y * 90, z * 90) - 0.5) * 0.045 + (rausch(x * 30, y * 30, z * 30) - 0.5) * 0.03;
			if (stufe > 1 && z > 0.075 && abs(x) < 0.026 && y < -0.041 && y > -0.064 && abstandKurve(lippen, x, y, z) < 0.0068) return [Z.lippe, y > -0.052 ? 0.92 : 1, 0, 0, 0, 0];
			if (bart === 'stoppel' && bartFlaeche(x, y, z) < 0) return [Z.stoppel, ton * (0.93 + 0.14 * rausch(x * 500, y * 500, z * 500)), 0, 0, 0, 0];
			let rot = exp(-(((abs(x) - 0.052) / 0.022) ** 2 + ((y + 0.022) / 0.022) ** 2)) * 0.17 * (z > 0.04 ? 1 : 0); // Wangen
			if (z > 0.095 && y < -0.004 && y > -0.028 && abs(x) < 0.018) rot += 0.22; // Nase
			if (abs(x) > 0.098 * sx) rot += 0.35; // Ohren
			return [Z.haut, ton, rot, 0, 0, 0];
		};
		// Gesicht feiner abtasten als den Hinterkopf
		const nk = netz(gesicht, [-0.13 * sx, -0.135, -0.13, 0.13 * sx, 0.14, 0.132], h, KOPF_WARP);
		dazu(s, nk, kopfEig);
		yield;
		for (const seite of [1, -1]) dazu(s, netz(vereint(ohrFormen(seite, sx)), [seite * 0.105 * sx - 0.016, -0.034, -0.028, seite * 0.105 * sx + 0.016, 0.034, 0.014], [0.0075, 0.0058, 0.0044][stufe]), kopfEig);
		// Augenbrauen und Mundlinie
		const braue = [], linie = [];
		for (const seite of [1, -1]) {
			const pkt = [[0.016, 0.0335], [0.033, 0.0368], [0.049, 0.0368], [0.061, 0.0328]].map(([x, y]) => [seite * x, y, vorneZ(gesicht, seite * x, y) + 0.0004]);
			braue.push(kegel(pkt[0], pkt[1], 0.0027, 0.0029, 0.003), kegel(pkt[1], pkt[2], 0.0029, 0.0024, 0.003), kegel(pkt[2], pkt[3], 0.0024, 0.0013, 0.003));
			const mz = x => vorneZ(gesicht, x, -0.0522) + 0.0006;
			linie.push(kegel([0, -0.0524, mz(0)], [seite * 0.012, -0.0514, mz(0.012)], 0.0011), kegel([seite * 0.012, -0.0514, mz(0.012)], [seite * 0.024, -0.0486, mz(0.024)], 0.0011, 0.0006));
		}
		if (stufe > 1) {
			for (const seite of [0, 3]) { const L = braue.slice(seite, seite + 3); dazu(s, netz(vereint(L), [seite ? -0.07 : 0.01, 0.025, 0.06, seite ? -0.01 : 0.07, 0.048, 0.12], 0.0032), () => [Z.braue, 1, 0, 0, 0, 2]); }
			dazu(s, netz(vereint(linie), [-0.03, -0.058, 0.08, 0.03, -0.046, 0.115], 0.0022), () => [Z.lippe, 0.5, 0, 0, 0, 0]);
		} else { // grobe Stufen (Mittel, Niedrig, Minimal): Nase als eigenes kleines Netz, Brauen und Mund als glatte Bänder auf der Haut; aus dem groben Raster kämen nur Flecken (01.01.2027)
			dazu(s, netz(vereint([kegel([0, 0.024, 0.09], [0, -0.014, 0.109], 0.007, 0.0092, 0.012), ei([0, -0.0165, 0.109], [0.0122, 0.0102, 0.0115], 0.007), ...[1, -1].map(q => ei([q * 0.0115, -0.0195, 0.101], [0.009, 0.0075, 0.009], 0.006))]), [-0.024, -0.032, 0.078, 0.024, 0.036, 0.126], stufe ? 0.0062 : 0.0098), kopfEig);
			const band = (pkt, vor, zone, ton, art) => {
				const pos = [], idx = []; for (const [x, y, halb] of pkt) for (const q of [1, -1]) { const yy = y + q * halb; pos.push(x, yy, vorneZ(gesicht, x, yy) + vor); }
				for (let i = 0; i < pkt.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
				dazu(s, { pos, nor: pos.map((_, i) => i % 3 === 2 ? 0.95 : i % 3 ? 0 : pos[i] * 4), idx }, () => [zone, ton, 0, 0, 0, art]);
			};
			band([[-0.061, 0.0325, 0.0008], [-0.049, 0.0368, 0.0021], [-0.033, 0.037, 0.0028], [-0.016, 0.0335, 0.0024]], 0.003, Z.braue, 1, 2);
			band([[0.016, 0.0335, 0.0024], [0.033, 0.037, 0.0028], [0.049, 0.0368, 0.0021], [0.061, 0.0325, 0.0008]], 0.003, Z.braue, 1, 2);
			band([[-0.0255, -0.0495, 0.0006], [-0.016, -0.0512, 0.0043], [-0.005, -0.0518, 0.0058], [0.005, -0.0518, 0.0058], [0.016, -0.0512, 0.0043], [0.0255, -0.0495, 0.0006]], 0.0028, Z.lippe, 1, 0);
			band([[-0.0245, -0.049, 0.0003], [-0.012, -0.0514, 0.0009], [0, -0.0522, 0.001], [0.012, -0.0514, 0.0009], [0.0245, -0.049, 0.0003]], 0.0036, Z.lippe, 0.5, 0);
		}
		yield;
		// Bart
		const haarEig = (x, y, z, zone) => { const w = atan2(x, z); return [zone, 0.7 + 0.42 * rausch(abs(w) * 17, y * 24, (abs(x) + abs(z)) * 30) + 0.2 * rausch(x * 60, y * 25, z * 60), 0, abs(w) * 0.1 + x * 0.5, 0, 2]; };
		if (bart !== 'keiner' && bart !== 'stoppel') {
			const L = [], voll = bart === 'vollbart' || bart === 'langbart';
			const schnauzer = () => { for (const q of [1, -1]) L.push(kegel([q * 0.002, -0.036, 0.109], [q * 0.022, -0.0405, 0.105], 0.0072, 0.0068, 0.004), kegel([q * 0.022, -0.0405, 0.105], [q * 0.04, -0.052, 0.089], 0.0068, 0.0025, 0.004)); };
			if (voll) {
				const schale = (x, y, z) => max(flaeche(x, y, z) - 0.0085, bartFlaeche(x, y, z));
				L.push(frei(schale, [-0.12, -0.14, -0.02, 0.12, 0.03, 0.125], 0.004), ei([0, -0.103, 0.06], [0.047 * sx, 0.036, 0.04], 0.018));
				if (bart === 'langbart') L.push(kegel([0, -0.11, 0.058], [0, -0.17, 0.07], 0.046, 0.034, 0.025, 0.7), kegel([0, -0.17, 0.07], [0, -0.24, 0.076], 0.034, 0.005, 0.02, 0.7));
			}
			if (bart === 'koteletten') L.push(frei((x, y, z) => max(flaeche(x, y, z) - 0.006, 0.074 * sx - abs(x), y - 0.018, -0.066 - y, -0.004 - z, z - 0.06), [-0.12, -0.08, -0.02, 0.12, 0.03, 0.07], 0));
			if (bart === 'kinnbart') L.push(ei([0, -0.098, 0.072], [0.027, 0.028, 0.022], 0.008), ei([0, -0.066, 0.094], [0.008, 0.008, 0.006], 0.004));
			if (bart !== 'koteletten') schnauzer();
			const bz = max(stufe ? 0.0062 : 0.0095, h * (voll ? 1.0 : 0.65));
			dazu(s, aussen(netz(vereint(L), [-0.12 * sx, -0.25, -0.02, 0.12 * sx, 0.03, 0.135], bz), flaeche), (x, y, z) => haarEig(x, y, z, Z.haar));
		}
		yield;
		// Haare
		const F = p.kostuem === 'dino' ? null : frisurForm(frisur, sx, deckt);
		if (F) {
			const ansatz = (x, y, z) => {
				const w = abs(atan2(x, z)), yl = tab(F.ansatz, w) + (rausch(w * 14, x * 40, 2) - 0.5) * 0.009 + (rausch(x * 150, z * 150, 5) - 0.5) * 0.005;
				let c = yl - y;
				if (F.kranz) c = max(c, y - 0.04 - (rausch(x * 120, z * 120, 7) - 0.5) * 0.016 + max(0, z) * 0.3, z - 0.035);
				return c;
			};
			const schale = (x, y, z) => { let d = flaeche(x, y, z) - F.t; if (F.deckel !== undefined) d = max(d, y - F.deckel); if (F.scheitel !== undefined && y > 0.08 && z > -0.04) d = max(d, 0.004 - abs(x - F.scheitel) + min(0, flaeche(x, y, z) - 0.0025)); return max(d, ansatz(x, y, z)); };
			const L = [frei(schale, [-0.15, -0.09, -0.15, 0.15, 0.16, 0.15], 0.006), ...F.extra];
			let f = vereint(L);
			if (F.gesichtFrei) { const g = f; f = (x, y, z) => max(g(x, y, z), min(z - 0.05, 0.085 - y - (abs(x) - 0.06) * 0.5)); }
			if (F.kraus) { const g = f; f = (x, y, z) => { const d = g(x, y, z); return d > 0.02 || d < -0.03 ? d : d - F.kraus * (rausch(x * 62, y * 62, z * 62) - 0.42); }; }
			const hh = F.kraus ? H_HAAR[stufe] * 0.95 : H_HAAR[stufe] * (F.extra.length > 8 ? 0.85 : 1);
			const weit = F.gesichtFrei ? 0.18 : 0.15, tief = frisur === 'lang' || frisur === 'vokuhila' || frisur === 'dreads' || frisur === 'pferdeschwanz' ? -0.22 : -0.13;
			dazu(s, aussen(netz(f, [-weit, tief, -0.19, weit, 0.2, 0.145], hh), flaeche, -0.002), (x, y, z) => haarEig(x, y, z, F.stoppel ? Z.stoppel : Z.haar));
			if (F.oben) dazu(s, aussen(netz(vereint(F.oben), [-0.09, 0.04, -0.13, 0.09, 0.16, 0.13], H_HAAR[stufe]), flaeche), (x, y, z) => haarEig(x, y, z, Z.haar));
		}
		return fest(s);
	}]; };
export const kopfForm = (sx, p, stufe) => form(...kopfPlan(sx, p, stufe));
export const kopfSchritte = (sx, p, stufe) => formSchritte(...kopfPlan(sx, p, stufe));

// Hals (Drehkörper, hängt am Hals-Gelenk am Oberkörper)
export function halsForm(stufe, dick) {
	return form('hals|' + stufe + '|' + dick, () => {
		const k = 0.94 + 0.06 * dick, pkt = [[0.071, 1.45], [0.056, 1.474], [0.049, 1.5], [0.046, 1.535], [0.047, 1.575], [0.044, 1.6], [0.025, 1.62]].map(([r, y]) => new THREE.Vector2(r * k, y));
		const g = new THREE.LatheGeometry(pkt, [10, 16, 24][stufe]).translate(0, 0, -0.008), s = leer();
		dazu(s, { pos: g.attributes.position.array, nor: g.attributes.normal.array, idx: g.index.array }, (x, y, z) => [Z.haut, (z > 0 && y > 1.53 ? 0.93 : 1) + (rausch(x * 60, y * 60, z * 60) - 0.5) * 0.07, 0, 0, 0, 0]);
		return fest(s);
	});
}

// ---------- Hände ----------
// Handraum: Ursprung Handgelenk, Finger nach −y, Daumen nach +z, Handfläche nach +x (rechte Hand; links wird gespiegelt).
// Vernetzt mit gespreizten, geraden Fingern (so verkleben sie nicht), danach in drei Haltungen gebogen: Ruhe, Griff, Zeigen.
const FINGER = [ // Grundgelenk [y, z], Glieder, Radius, Spreizung beim Vernetzen
	{ y: -0.088, z: 0.026, l: [0.033, 0.023, 0.019], r: 0.0103, a: 0.15 },
	{ y: -0.092, z: 0.0075, l: [0.037, 0.026, 0.02], r: 0.0105, a: 0.045 },
	{ y: -0.089, z: -0.0108, l: [0.034, 0.024, 0.02], r: 0.0099, a: -0.07 },
	{ y: -0.081, z: -0.0275, l: [0.028, 0.019, 0.018], r: 0.0088, a: -0.2 },
];
const DAUMEN = { p: [0.006, -0.02, 0.021], l: [0.042, 0.03, 0.025], r: [0.0165, 0.0122, 0.0108, 0.0088], d: [0.14, -0.7, 0.7] };
const KRUMM = { ruhe: i => [0.2 + i * 0.09, 0.38 + i * 0.08, 0.26 + i * 0.05], griff: i => [1.18 + i * 0.05, 1.5, 0.95], zeig: i => (i ? [1.25 + i * 0.05, 1.5, 0.95] : [0.04, 0.05, 0.03]),
	// Joint (02.01.2027): Spitzgriff aus Daumen, Zeige- und Mittelfinger · Joint zwischen Zeige- und Mittelfinger · Hand um eine Dose
	pinz: i => [[0.78, 1.02, 0.42], [0.86, 1.04, 0.42], [1.02, 1.06, 0.5], [1.12, 1.1, 0.5]][i],
	rauch: i => [[0.3, 0.34, 0.16], [0.36, 0.4, 0.2], [0.62, 0.86, 0.46], [0.74, 0.96, 0.5]][i],
	dose: i => [[0.38, 0.62, 0.46], [0.42, 0.66, 0.48], [0.44, 0.64, 0.46], [0.42, 0.58, 0.44]][i] };
const SPREIZ = { pinz: [-0.02, -0.02, -0.05, -0.1], rauch: [0.13, -0.09, -0.08, -0.12], dose: [0.12, 0.03, -0.06, -0.16] }; // seitliche Stellung der Finger (rad), ohne Eintrag wie bisher
const DAUMEN_POSE = {
	ruhe: [[0.24, -0.76, 0.6], [0.26, -0.87, 0.42], [0.28, -0.92, 0.26]],
	griff: [[0.52, -0.66, 0.54], [0.82, -0.52, 0.16], [0.52, -0.6, -0.6]],
	zeig: [[0.46, -0.68, 0.56], [0.62, -0.72, -0.3], [0.36, -0.5, -0.78]],
	pinz: [[0.42, -0.6, 0.68], [0.35, -0.8, -0.42], [0.6, -0.5, -0.7]],
	rauch: [[0.4, -0.78, 0.48], [0.5, -0.86, 0.06], [0.46, -0.88, -0.1]],
	dose: [[0.5, -0.35, 0.79], [0.85, -0.45, 0.25], [0.59, -0.08, -0.8]],
};
const V = (x, y, z) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), ZA = V(0, 0, 1);

function handKnochen() {
	const K = []; // { von, lang, richtung, radius, kette, glied }
	FINGER.forEach((F, i) => {
		const d = V(0, -cos(F.a), sin(F.a)); let p = V(0, F.y, F.z);
		F.l.forEach((l, j) => { K.push({ p, l, d, r: F.r * (1 - 0.085 * j), kette: i, j }); p = p.clone().addScaledVector(d, l); });
	});
	let p = V(...DAUMEN.p); const d = V(...DAUMEN.d).normalize();
	DAUMEN.l.forEach((l, j) => { K.push({ p, l, d, r: (DAUMEN.r[j] + DAUMEN.r[j + 1]) / 2, kette: 4, j }); p = p.clone().addScaledVector(d, l); });
	return K;
}
// Lage jedes Knochens in einer Haltung: [neuer Anfang, Drehung]
function haltungen(K, name) {
	const L = [];
	K.forEach((k, n) => {
		const q = new THREE.Quaternion();
		if (k.kette < 4) {
			const F = FINGER[k.kette], w = KRUMM[name](k.kette), t = w.slice(0, k.j + 1).reduce((a, b) => a + b, 0), a = SPREIZ[name]?.[k.kette] ?? (name === 'ruhe' ? F.a * 0.3 : F.a * 0.1);
			q.setFromAxisAngle(ZA, t).multiply(new THREE.Quaternion().setFromAxisAngle(X, -a)).multiply(new THREE.Quaternion().setFromAxisAngle(X, -F.a).invert());
		} else q.setFromUnitVectors(k.d, V(...DAUMEN_POSE[name][k.j]).normalize());
		const vor = n && K[n - 1].kette === k.kette ? L[n - 1] : null;
		const p = vor ? K[n - 1].d.clone().multiplyScalar(K[n - 1].l).applyQuaternion(vor[1]).add(vor[0]) : k.p.clone();
		L.push([p, q]);
	});
	return L;
}
// Finger als Röhre (Stufe 0/1): billiger und sauberer als ein grobes Netz
function roehre(n, teile, d, seiten, dicht) {
	const ringe = [], k0 = teile[0], daumen = k0.kette === 4, ende = teile[teile.length - 1];
	const rad = (j, t) => daumen ? (DAUMEN.r[j] * (1 - t) + DAUMEN.r[j + 1] * t) * d : teile[j].r * d * (t ? (j === 2 ? 0.86 : 0.92) : 1.03);
	ringe.push([k0.p.clone().addScaledVector(k0.d, daumen ? 0 : -0.016), rad(0, 0)]);
	teile.forEach((k, j) => { for (const t of j === 2 ? (dicht ? [0, 0.5, 0.82] : [0, 0.75]) : (dicht ? [0, 0.25, 0.75] : [0, 0.6])) ringe.push([k.p.clone().addScaledVector(k.d, k.l * t), rad(j, t)]); });
	const R = rad(2, 1);
	ringe.push([ende.p.clone().addScaledVector(ende.d, ende.l - R * 0.25), R * 0.92], [ende.p.clone().addScaledVector(ende.d, ende.l + R * 0.45), R * 0.62]);
	const a = V(1, 0, 0).addScaledVector(k0.d, -k0.d.x).normalize(), b = V().crossVectors(k0.d, a), ab = n.pos.length / 3, v = V(), N = ringe.length;
	for (const [p, r] of ringe) for (let i = 0; i < seiten; i++) { const w = i / seiten * PI * 2; v.copy(a).multiplyScalar(cos(w)).addScaledVector(b, sin(w)); n.nor.push(v.x, v.y, v.z); v.multiplyScalar(r).add(p); n.pos.push(v.x, v.y, v.z); }
	const spitze = ende.p.clone().addScaledVector(ende.d, ende.l + R * 0.8); n.pos.push(spitze.x, spitze.y, spitze.z); n.nor.push(ende.d.x, ende.d.y, ende.d.z);
	for (let i = 0; i < seiten; i++) {
		const j = (i + 1) % seiten;
		for (let r = 0; r < N - 1; r++) { const o = ab + r * seiten; n.idx.push(o + i, o + j, o + j + seiten, o + i, o + j + seiten, o + i + seiten); }
		n.idx.push(ab + (N - 1) * seiten + i, ab + (N - 1) * seiten + j, ab + N * seiten);
	}
	return N * seiten + 1;
}
function* handNetz(h, st) {
	const K = handKnochen(), d = 0.92 + 0.08 * st, L = [], rohrFinger = h >= 0.011;
	const E = (c, r, k) => ei(c, r, k);
	L.push(kegel([0, 0.016, 0], [0, -0.012, 0], 0.0178 * d, 0.019 * d, 0.012, 1.32)); // Handgelenk
	for (const F of FINGER) L.push(kegel([0, -0.012, F.z * 0.55], [0, F.y + 0.007, F.z], 0.0138 * d, 0.0106 * d, 0.012)); // Mittelhand
	L.push(E([0.007, -0.04, 0.022], [0.0135 * d, 0.028, 0.019], 0.012), E([0.006, -0.048, -0.025], [0.012, 0.03, 0.013], 0.012)); // Ballen
	L.push(E([0, -0.068, -0.002], [0.0112 * d, 0.019, 0.033], 0.012));
	L.push(E([-0.002, -0.045, -0.001], [0.0108 * d, 0.034, 0.027], 0.014)); // Handrücken glatt füllen
	const finger = [[], [], [], []];
	for (const k of K) {
		if (rohrFinger && (k.kette < 4 || k.j)) continue; // Röhren unten; nur das erste Daumenglied bleibt Teil der Handfläche
		const e = k.p.clone().addScaledVector(k.d, k.l), Z4 = k.kette < 4 ? finger[k.kette] : L;
		const ra = k.kette < 4 ? k.r * d * 1.03 : DAUMEN.r[k.j] * d, rb = k.kette < 4 ? k.r * d * (k.j === 2 ? 0.82 : 0.9) : DAUMEN.r[k.j + 1] * d;
		const von = k.kette < 4 && !k.j ? k.p.clone().addScaledVector(k.d, -0.015) : k.p;
		Z4.push(kegel(von.toArray(), e.toArray(), ra, rb, k.j ? 0.0026 : k.kette === 4 ? 0.012 : 0.004));
		if (k.j) Z4.push(E(k.p.toArray(), [ra * 1.09, ra * 1.0, ra * 1.07], 0.003)); // Gelenk verdickt
	}
	const n = netz(vereint(L), [-0.035, -0.18, -0.062, 0.05, 0.05, 0.1], h), kette = new Array(n.pos.length / 3).fill(-1);
	yield;
	if (rohrFinger) for (let i = 0; i < 5; i++) {
		const m = roehre(n, K.filter(k => k.kette === i), d, h > 0.015 ? 5 : 7, h <= 0.015);
		for (let v = 0; v < m; v++) kette.push(i);
	} else for (const [i, formen] of finger.entries()) {
		const box = [9, 9, 9, -9, -9, -9];
		for (const p of formen) for (let a = 0; a < 3; a++) { box[a] = Math.min(box[a], p.bb[a] - 0.004); box[a + 3] = Math.max(box[a + 3], p.bb[a + 3] + 0.004); }
		const m = netz(vereint(formen), box, h * 0.92), ab = n.pos.length / 3;
		for (const v of m.pos) n.pos.push(v);
		for (const v of m.nor) n.nor.push(v);
		for (const v of m.idx) n.idx.push(v + ab);
		for (let v = 0; v < m.pos.length / 3; v++) kette.push(i);
		yield;
	}
	const anz = n.pos.length / 3;
	const alle = rohrFinger ? null : vereint(L.concat(finger.map(f => f[0]).map(f => ({ ...f, k: 0.009 })))), e = 0.002;
	for (let i = 0; i < anz; i++) {
		const x = n.pos[i * 3], y = n.pos[i * 3 + 1], z = n.pos[i * 3 + 2];
		const nah = weich(-0.108, -0.096, y) * weich(-0.062, -0.075, y) * (z < 0.04 ? 1 : 0); // Band um die Fingergrundgelenke
		if (nah <= 0 || !alle) continue;
		const g = [alle(x + e, y, z) - alle(x - e, y, z), alle(x, y + e, z) - alle(x, y - e, z), alle(x, y, z + e) - alle(x, y, z - e)], l = Math.hypot(...g) || 1;
		let m = 0; for (let a = 0; a < 3; a++) { const v = n.nor[i * 3 + a] * (1 - nah) + g[a] / l * nah; n.nor[i * 3 + a] = v; m += v * v; }
		m = Math.sqrt(m) || 1; for (let a = 0; a < 3; a++) n.nor[i * 3 + a] /= m;
	}
	// Jeder Punkt gehört zum nächsten Knochen (oder zur Handfläche), an Gelenken weich gemischt
	const bind = [], eig = [];
	for (let i = 0; i < anz; i++) {
		const P = V(n.pos[i * 3], n.pos[i * 3 + 1], n.pos[i * 3 + 2]), N = V(n.nor[i * 3], n.nor[i * 3 + 1], n.nor[i * 3 + 2]);
		let best = -1, bd = 9, bt = 0;
		for (let b = 0; b < K.length; b++) {
			if (kette[i] >= 0 ? K[b].kette !== kette[i] : K[b].kette < 4 && K[b].j) continue;
			const k = K[b], t = P.clone().sub(k.p).dot(k.d), q = P.distanceTo(k.p.clone().addScaledVector(k.d, Math.min(k.l, Math.max(0, t)))) - k.r;
			if (q < bd) { bd = q; best = b; bt = t; }
		}
		const k = K[best], anteile = [];
		if ((kette[i] < 0 && (k.kette < 4 || bd > 0.006)) || (k.kette < 4 && k.j === 0 && bt < -0.006) || (k.kette === 4 && k.j === 0 && bt < 0.008)) anteile.push([-1, 1]);
		else {
			const w = k.r * 0.85;
			if (bt < w) { const m = weich(-w, w, bt); anteile.push([best, m], [k.j ? best - 1 : -1, 1 - m]); }
			else if (k.j < 2 && bt > k.l - w) { const m = weich(k.l - w, k.l + w, bt); anteile.push([best, 1 - m], [best + 1, m]); }
			else anteile.push([best, 1]);
		}
		bind.push(anteile);
		// Farbe: Fingerkuppen und Knöchel rötlicher, Handfläche heller, Nägel
		let ton = 1 + (rausch(P.x * 260, P.y * 260, P.z * 260) - 0.5) * 0.09, rot = 0, zone = Z.haut, falte = 0;
		if (bd < 0.006) {
			const gel = Math.min(Math.abs(bt), Math.abs(bt - k.l));
			if (k.j === 2) rot += weich(k.l * 0.5, k.l, bt) * 0.35;
			if (N.x < -0.3) rot += exp(-((gel / 0.006) ** 2)) * 0.3; // Handrücken: Gelenke
			falte = exp(-((gel / 0.005) ** 2)) * (k.j || bt > k.l * 0.5 ? 0.07 : 0.02);
			const dorsal = k.kette < 4 ? N.x < -0.55 : N.x < -0.15 && N.z > -0.2;
			if (k.j === 2 && dorsal && bt > k.l * 0.34 && bt < k.l * 0.96) { zone = Z.streif; ton = 1.04; rot = 0.12; falte = 0; }
		}
		if (N.x > 0.5) { ton *= 1.06; rot += 0.1; }
		eig.push([zone, ton, rot, bt + P.y, falte]);
	}
	return { n, K, bind, eig };
}
function biege(H, name) {
	const { n, K, bind } = H, L = haltungen(K, name), anz = n.pos.length / 3, pos = new Float32Array(anz * 3), nor = new Float32Array(anz * 3);
	const P = V(), N = V(), q = V(), s = V(), sn = V();
	for (let i = 0; i < anz; i++) {
		s.set(0, 0, 0); sn.set(0, 0, 0);
		for (const [b, w] of bind[i]) {
			P.set(n.pos[i * 3], n.pos[i * 3 + 1], n.pos[i * 3 + 2]); N.set(n.nor[i * 3], n.nor[i * 3 + 1], n.nor[i * 3 + 2]);
			if (b >= 0) { q.copy(P).sub(K[b].p).applyQuaternion(L[b][1]).add(L[b][0]); P.copy(q); N.applyQuaternion(L[b][1]); }
			s.addScaledVector(P, w); sn.addScaledVector(N, w);
		}
		sn.normalize(); s.toArray(pos, i * 3); sn.toArray(nor, i * 3);
	}
	return [pos, nor];
}
// Geteilte Hand-Form: Haltung Ruhe als Grundnetz, Griff und Zeigen als Morph-Ziele
const handPlan = (h, dick, seite) => [['hand', h, dick, seite].join('|'), function* () {
		const H = yield* formSchritte('handnetz|' + h + '|' + dick, () => handNetz(h, dick)), anz = H.n.pos.length / 3;
		yield;
		const sp = seite > 0 ? -1 : 1; // links: gespiegelt
		const attr = name => { const [p, n] = biege(H, name); if (sp < 0) for (let i = 0; i < anz; i++) { p[i * 3] *= -1; n[i * 3] *= -1; } return [new THREE.BufferAttribute(p, 3), new THREE.BufferAttribute(n, 3)]; };
		const ruhe = attr('ruhe'), griff = attr('griff'), zeig = attr('zeig');
		const index = (anz > 65535 ? Uint32Array : Uint16Array).from(H.n.idx);
		if (sp < 0) for (let i = 0; i < index.length; i += 3) { const t = index[i + 1]; index[i + 1] = index[i + 2]; index[i + 2] = t; }
		return {
			n: anz, position: ruhe[0], normal: ruhe[1], griff, zeig, index,
			falte: new THREE.BufferAttribute(Float32Array.from(H.eig.flatMap(e => [e[3], e[4], 0])), 3),
			zone: Uint8Array.from(H.eig, e => e[0]), ton: Float32Array.from(H.eig, e => e[1]), rot: Float32Array.from(H.eig, e => e[2]),
		};
	}];
export const handForm = (h, dick, seite) => form(...handPlan(h, dick, seite));
export const handSchritte = (h, dick, seite) => formSchritte(...handPlan(h, dick, seite));
// Weitere Haltungen, erst wenn sie jemand braucht (Joint bauen und rauchen): [Punkte, Normalen] je Name, passend zu handForm
export const handZusatz = (h, dick, seite, name) => form(['handplus', name, h, dick, seite].join('|'), () => {
	const [p, n] = biege(form('handnetz|' + h + '|' + dick, () => handNetz(h, dick)), name); if (seite > 0) for (let i = 0; i < p.length; i += 3) { p[i] *= -1; n[i] *= -1; }
	return [new THREE.BufferAttribute(p, 3), new THREE.BufferAttribute(n, 3)];
});
// Mitte zwischen den Fingerkuppen im Handraum (rechte Hand) – für Griffpunkte und zum Prüfen
export function kuppen(name) { const K = handKnochen(), L = haltungen(K, name), aus = []; K.forEach((k, i) => { if (k.j === 2) aus.push(k.d.clone().multiplyScalar(k.l).applyQuaternion(L[i][1]).add(L[i][0])); }); return aus; }
export const HAND_H = H_HAND;
