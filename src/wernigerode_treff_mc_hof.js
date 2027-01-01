// Wernigerode, „Mc Donaldo’s“: alles draußen (Neubau 01.01.2027, Wunsch) – Hof, Drive-in rund ums Haus, Terrasse mit Spielgerät an der Südost-Stirn, drei Parkreihen, Zäune, Schilder, Masten.
// Lage aus dem amtlichen Luftbild (auf den Rahmen M gedreht, ± 0,5 m), Gestalt nach Street View 2022 (nur angesehen). Zeichen und Namen abgewandelt.
// Rahmen M: u nach Südosten (längs der Halle), v nach Südwesten. Fahrtrichtung im Drive-in: Zufahrt (v −2,5…−10) → Höhenbalken (−29 | 0) → Bestellpunkt (−26 | 3) → Fenster SW-Seite (u −7,8 und 2,5, Spur v ≈ 9)
// → Terrassenspitze (29 | 6) → Spur an der Nordostseite (v ≈ −13) → zurück zum Dornbergsweg.
import * as THREE from 'three';
import { B_ASPHALT, B_PFLASTER } from './wernigerode_treff_bau.js';

export const GOLD = 0xffc72c, GELB = 0xe9c43c, DGRUEN = 0x27342d, GRAU = 0x6d7378, STAHL = 0x8d9296, DUNKEL = 0x2b2d2f, TERRA = 0x7a4634;
// Grundstück (Vieleck u, v): der Zaun zur Chaussee läuft schräg
export const SITE = [[-73.5, -15.4], [-30, -16.0], [24.0, -16.6], [53.8, 10.9], [-28.4, 11.7], [-32.8, 6.0], [-36, 3.5], [-59.6, 3.4], [-60.2, 2.6], [-69.2, 2.8], [-69.4, -2.3], [-73.2, -2.3]];
// Trichter der Einfahrt zwischen Dornbergsweg (Fahrbahnkante im Spiel u ≈ −80) und Hof
export const EINFAHRT = [[-72.9, -10.1], [-76.4, -10.9], [-79.6, -12.6], [-82.3, -13.3], [-78.9, 1.2], [-76.6, -0.9], [-73.2, -2.3], [-71.0, -2.3], [-71.0, -10.1]];
// Reihe an der Chaussee: Punkt bei s m entlang des Zauns (ab der Nordecke) und t m nach innen
const ZA = [24.0, -16.6], ZE = [53.8, 10.9], ZL = Math.hypot(ZE[0] - ZA[0], ZE[1] - ZA[1]), EZ = [(ZE[0] - ZA[0]) / ZL, (ZE[1] - ZA[1]) / ZL], NZ = [-EZ[1], EZ[0]], ZPHI = Math.atan2(EZ[1], EZ[0]) * 180 / Math.PI;
export const amZaun = (s, t) => [ZA[0] + EZ[0] * s + NZ[0] * t, ZA[1] + EZ[1] * s + NZ[1] * t];
// Stellplätze: [u, v, Winkel der Längsachse im Rahmen]; erst Nordost-Reihe (17), dann Südwest-Reihe (8), dann Chaussee (9)
export const PLAETZE = (() => { const l = []; for (let i = 0; i < 17; i++) l.push([-68.75 + 2.5 * i, -12.6, -90]); for (let i = 0; i < 8; i++) l.push([-58.3 + 2.5 * i, 0.3, 90]); for (let i = 0; i < 9; i++) l.push([...amZaun(5.6 + 2.6 * i, 2.75), ZPHI - 90]); return l; })();
// belegt am Tag (Nummer in PLAETZE): wie im Luftbild verteilt, am Abend bleiben Plätze für den Treff frei
export const BELEGT = [2, 8, 9, 10, 12, 13, 15, 22, 28, 31, 33];

// Gedrehte Gruppe im Rahmen: Ursprung (u0, v0), phi = Winkel der örtlichen a-Achse (Grad, von +u nach +v)
export function gruppe(M, u0, v0, phi) {
	const c = Math.cos(phi * Math.PI / 180), s = Math.sin(phi * Math.PI / 180), p = (a, b) => [u0 + a * c - b * s, v0 + a * s + b * c];
	return { p,
		kasten: (mat, a, b, y0, l, br, h, f = 0xffffff, o) => M.kasten(mat, ...p(a, b), y0, l, br, h, f, -phi, o),
		zyl: (mat, a, b, y0, r0, r1, h, f, seg, o) => M.zyl(mat, ...p(a, b), y0, r0, r1, h, f, seg, o),
		schild: (name, a, b, y, br, h, n = 1) => { const P = (x, yy) => [...p(a + x * n, b), yy]; M.schildP(name, P(-br / 2, y), P(br / 2, y), P(br / 2, y + h), P(-br / 2, y + h)); } };
}
// Balken zwischen zwei Punkten [u, v, y] mit Halbachsen A und B (Querschnitt)
export function balken(M, mat, P, Q, A, B, f) {
	const e = (X, a, b) => [0, 1, 2].map(i => X[i] + A[i] * a + B[i] * b), R = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
	for (let k = 0; k < 4; k++) { const [a, b] = R[k], [c, d] = R[(k + 1) % 4]; M.quad(mat, e(P, a, b), e(Q, a, b), e(Q, c, d), e(P, c, d), f); }
	M.quad(mat, ...R.map(r => e(P, ...r)), f); M.quad(mat, ...R.map(r => e(Q, ...r)), f);
}
// Goldener Doppelbogen als Körper: Mitte (u, v), Fuß y, Breite b, Höhe h, Tiefe t, phi = Richtung der Breite
const BG = {};
export function bogen(M, u, v, y, b, h, t, phi = 0, f = GOLD) {
	const k = b + '|' + h + '|' + t, g = BG[k] || (BG[k] = (() => {
		const w = b * 0.135, n = 12, teile = [-1, 1].map(s => { const cx = s * (b / 4 - w * 0.22), a = b / 4 + w * 0.22, sh = new THREE.Shape(), q = (r, hh, th) => [cx + r * Math.cos(th), hh * Math.pow(Math.max(0, Math.sin(th)), 0.82)];
			for (let i = 0; i <= n; i++) { const [x, yy] = q(a, h, Math.PI * (1 - i / n)); i ? sh.lineTo(x, yy) : sh.moveTo(x, yy); } for (let i = 0; i <= n; i++) sh.lineTo(...q(a - w, h - w * 1.05, Math.PI * i / n)); sh.closePath(); return sh; });
		const e = new THREE.ExtrudeGeometry(teile, { depth: t, bevelEnabled: false, curveSegments: 1 }); e.translate(0, 0, -t / 2); return e;
	})());
	const [x, z] = M.xz(u, v); M.M.geo('bogen', g, M.M.mx(x, M.g + y, z, M.ry - phi * Math.PI / 180), f);
}

export function baueHof(M, Z, info) {
	const H = (u, v) => Z.hy(...M.xz(u, v)) - M.g + 0.05, KL = Z.klein;      // Bodenhöhe an der Stelle (Gelände fällt bis 25 cm): alles steht auf dem Boden, nichts schwebt
	info.H = H;
	boeden(M, Z); markierung(M); terrasse(M, Z, info, H, KL); spielgeraet(M, Z, info, H, KL); driveIn(M, Z, info, H); parken(M, Z, info, H); schilder(M, Z, info, H); zaeune(M, H); lampen(M, Z, H);
}

// ---------------------------------------------------------------- Beläge und Bordsteine
// Gehweg rund ums Haus (Nordostseite, Nordwest-Nase am Bestellpunkt) und Terrasse
const GEHWEG = [[-13, -5], [-20.4, -5.4], [-20.4, 6.3], [-13, 6.3], [-13, 7.1], [-19.0, 7.1], [-21.2, 5.9], [-22.8, 3.9], [-23.9, 1.6], [-24.1, -0.6], [-23.4, -3.4], [-22.2, -6.2], [-20.6, -8.4], [-18.4, -9.5], [14.2, -9.7], [15.9, -9.1], [26.9, 1.1], [28.2, 3.0], [28.5, 5.0], [27.9, 6.8], [26.3, 8.1], [24.4, 8.5], [19.9, 7.0], [17.6, 5.9], [17.4, 5.3], [17.4, -2.8], [11.5, -2.8], [11.5, -7.5], [-13, -7.5]];
const RAND = [[11.0, 7.3], [-19.0, 7.1], [-21.2, 5.9], [-22.8, 3.9], [-23.9, 1.6], [-24.1, -0.6], [-23.4, -3.4], [-22.2, -6.2], [-20.6, -8.4], [-18.4, -9.5], [14.2, -9.7], [15.9, -9.1], [26.9, 1.1], [28.2, 3.0], [28.5, 5.0], [27.9, 6.8], [26.3, 8.1], [24.4, 8.5], [19.9, 7.0], [17.6, 5.9]];
function boeden(M, Z) {
	M.flaeche('asphalt', SITE, B_ASPHALT, 0.03, { rang: 0 });
	M.flaeche('asphalt', EINFAHRT, B_ASPHALT, 0.035, { rang: 1 });
	M.flaeche('gras', [[-78.6, -15.3], [-71.25, -15.3], [-71.25, -10.2], [-72.9, -10.2], [-76.4, -11.0], [-79.6, -12.7]], 7, 0.06, { rang: 3 }); M.bord([[-71.3, -10.15], [-72.9, -10.15], [-76.4, -10.95], [-79.6, -12.65]], 0.14, 0.06, 0xc4c1b9, 0.04);
	M.flaeche('pflaster', GEHWEG, B_PFLASTER, 0.06, { rang: 3, farbe: 0xd8d2ca }); M.bord(RAND, 0.14, 0.05, 0xc4c1b9, 0.04);
	M.flaeche('pflaster', [[-13, 5.6], [11.3, 5.6], [11.3, 7.2], [-13, 7.2]], B_PFLASTER, 0.06, { rang: 3, farbe: 0xbdb8b0 });                                    // schmaler Streifen unter den Fenstern
	M.flaeche('pflaster', [[11.3, 5.4], [17.5, 5.4], [17.6, 5.9], [19.9, 7.0], [23.8, 8.4], [11.3, 8.4]], B_PFLASTER, 0.05, { rang: 2, farbe: 0xc08a76 });                                   // Wartebucht (rot gepflastert)
	M.flaeche('pflaster', [[24.2, 8.6], [28.3, 8.2], [28.3, 11.3], [24.2, 11.3]], B_PFLASTER, 0.05, { rang: 2, farbe: 0xc08a76 });                                 // Überwege, rot gepflastert
	M.flaeche('pflaster', [[-3.3, -15.3], [0.8, -15.3], [0.8, -9.7], [-3.3, -9.7]], B_PFLASTER, 0.05, { rang: 2, farbe: 0xc08a76 });
	// Kies an der Terrassenspitze, am Werbeschild und vor dem Trafohaus; Pflanzstreifen am Südwestzaun
	M.flaeche('kies', [[24.6, -0.9], [26.8, 1.2], [28.1, 3.1], [28.35, 5.0], [27.8, 6.7], [26.2, 7.95], [24.4, 8.3], [24.3, 7.7], [26.3, 6.0], [26.9, 4.4], [26.6, 2.7]], B_PFLASTER, 0.075, { rang: 4 });
	M.flaeche('kies', [[20.0, -16.3], [23.9, -16.4], amZaun(3.2, 0.2), amZaun(1.6, 2.4)], 4, 0.06, { rang: 3 });
	M.flaeche('gras', [[-28.0, 11.5], [-30.2, 8.8], [-28.6, 6.2], [-26.2, 8.4], [-23.4, 10.1], [-20, 10.7], [4.6, 10.7], [7.4, 11.4]], 7, 0.06, { rang: 3 }); M.bord([[-28.3, 6.3], [-26.2, 8.4], [-23.4, 10.1], [-20, 10.7], [4.6, 10.7], [7.4, 11.3]], 0.14, 0.06, 0xc4c1b9, 0.04);
	M.flaeche('gras', [[-40.3, -2.1], [-35.8, -2.1], [-33.6, 0.6], [-36.1, 3.3], [-40.3, 3.3]], 7, 0.06, { rang: 3 }); M.bord([[-40.3, 3.3], [-40.3, -2.2], [-35.8, -2.2], [-33.5, 0.6], [-32.6, 2.6]], 0.14, 0.06, 0xc4c1b9, 0.04);   // Beet mit Blutpflaume
	M.flaeche('gras', [[-29.3, -15.9], [-27.2, -11.2], [-24.6, -13.2], [-22.0, -15.9]], 7, 0.06, { rang: 3 }); M.bord([[-27.4, -15.8], [-27.2, -11.1], [-24.5, -13.2], [-21.9, -15.8]], 0.14, 0.06, 0xc4c1b9, 0.04);
	// Parkreihen: graues Pflaster
	M.flaeche('gehweg', [[-71.2, -15.2], [-27.5, -15.7], [-27.5, -10.1], [-71.2, -10.1]], B_PFLASTER, 0.05, { rang: 2, farbe: 0xd2d0ca }); M.bord([[-71.2, -15.3], [-27.5, -15.8]], 0.14, 0.06, 0xb9b6ae, 0.04);
	M.flaeche('gehweg', [[-59.6, -2.3], [-40.4, -2.3], [-40.4, 3.3], [-59.6, 3.3]], B_PFLASTER, 0.05, { rang: 2, farbe: 0xd2d0ca });
	M.flaeche('gehweg', [amZaun(1.8, 0.25), amZaun(39.8, 0.25), [39.6, 10.9], [39.6, 4.6], amZaun(1.8, 5.5)], B_PFLASTER, 0.05, { rang: 2, farbe: 0xd2d0ca });
	M.flaeche('kies', [[-69.1, -2.2], [-60.3, -2.2], [-60.3, 2.5], [-69.1, 2.7]], 4, 0.05, { rang: 2 }); M.bord([[-73.1, -2.3], [-60.0, -2.3], [-60.0, 2.6]], 0.14, 0.07, 0xb9b6ae, 0.04);
}

// ---------------------------------------------------------------- Fahrbahnmarkierung
function markierung(M) {
	const W = 0xf1f1ec;
	// Zufahrt: gelbe Schrift und Zeichen auf der Einfahrtspur, weiße Pfeile zur Ausfahrt, kurze Mittelstriche
	M.boden('bodMcDrive', -66.9, -4.3, 3.0, 2.6, 90); for (const u of [-64.3, -52.2, -40.2]) M.boden('bodRing', u, -4.2, 1.3, 1.5, 90);
	M.boden('bodPfeil', -70.6, -4.3, 0.9, 3.0, 90); for (const v of [-6.6, -9.0]) M.boden('bodPfeil', -70.9, v, 0.8, 3.2, -90);
	M.strichStrich([-50.5, -5.3], [-36.5, -5.3], 0.12, 1.0, 1.9, W);
	// gelbe Trennlinie zur Drive-in-Einfahrt mit Sperrfläche
	M.strich([[-36.4, -4.4], [-31.4, -2.5]], 0.2, GELB); M.strich([[-31.4, -2.5], [-32.7, 0.2], [-33.4, -0.6], [-32.6, -2.3], [-31.4, -2.5]], 0.14, GELB); for (const k of [0, 1, 2]) M.strich([[-32.9 + k * 0.42, -1.9 - k * 0.12], [-32.9 + k * 0.28 + 0.2, -0.3 - k * 0.45]], 0.12, GELB);
	// Spur an den Fenstern: gelbe Haltefelder, Richtungspfeile, Strichlinie zwischen Wartebucht und Fahrspur
	for (const u of [-7.8, 2.5]) { M.strich([[u - 0.8, 9.0], [u + 0.8, 9.0]], 2.0, GELB); M.strich([[u - 0.5, 9.0], [u + 0.5, 9.0]], 1.3, 0x5b5d5f, 0.05); M.strich([[u - 0.32, 9.0], [u + 0.32, 9.0]], 0.9, GELB, 0.055); }
	for (const u of [11.9, 13.5]) M.strich([[u - 0.45, 9.95], [u + 0.45, 9.95]], 2.0, GELB); M.strich([[18.1, 7.55], [19.7, 7.55]], 1.1, GELB);
	M.strichStrich([6.6, 8.55], [23.6, 8.55], 0.16, 1.5, 1.5, W);
	for (const u of [-14.5, 7.8, 21.6]) M.boden('bodPfeil', u, u > 7 ? 10.0 : 9.1, 0.8, 2.6, 90);
	for (const [u, v, d] of [[31.5, 1.2, -128], [12, -13.1, 180], [-12, -13.1, 180]]) M.boden('bodPfeil', u, v, 0.8, 2.6, d + 90);
	M.strich([amZaun(1.8, 5.5), amZaun(26.2, 5.5)], 0.1, W); M.strich([[39.6, 4.9], [39.6, 10.8]], 0.1, W);
}

// ---------------------------------------------------------------- Tisch mit vier Stühlen; draußen auf dem Gelände (y = Bodenhöhe). ohne = Seiten ohne Stuhl (Nummern 0…3)
export function tisch(M, Z, u, v, aussen = false, y = 0, ohne = [], phi = 0) {
	const ft = aussen ? 0x5a4030 : 0xd8c8a8, fs = aussen ? 0x4a3a30 : 0x8a2a24, G = gruppe(M, u, v, phi), yS = M.g + y + (aussen ? 0.46 : 0.48);
	G.kasten('farbe', 0, 0, y + 0.74, 0.95, 0.95, 0.05, ft, { sperre: y + 0.8 }); G.zyl('metall', 0, 0, y + 0.03, 0.05, 0.05, 0.72, 0x2a2d31, 6); G.kasten('farbe', 0, 0, y + 0.02, 0.5, 0.5, 0.03, 0x2a2d31);
	[[0, 0.78], [0, -0.78], [0.78, 0], [-0.78, 0]].forEach(([a, b], i) => {
		if (ohne.includes(i)) return;
		G.kasten('farbe', a, b, y + 0.42, 0.42, 0.42, 0.05, fs); for (const [ea, eb] of [[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]]) G.kasten('farbe', a + ea, b + eb, y + 0.03, 0.035, 0.035, 0.4, 0x2a2d31);
		const la = a ? Math.sign(a) * 0.2 : 0, lb = b ? Math.sign(b) * 0.2 : 0; G.kasten('farbe', a + la, b + lb, y + 0.5, a ? 0.04 : 0.42, b ? 0.04 : 0.42, 0.42, fs);      // Lehne
		const [x, z] = M.xz(...G.p(a, b)), [tx, tz] = M.xz(u, v); Z.sitze.push({ x, y: yS, z, richtung: Math.atan2(tx - x, tz - z), art: 'bank' });
	});
}

// ---------------------------------------------------------------- Terrasse an der Südost-Stirn: Schirme, Tische, niedriger Zaun, Windschutz
const SCHIRME = [[17.4, -5.6, 0xa57f62], [20.0, -3.2, 0xa57f62], [22.6, -0.7, 0xb08a6c], [20.2, 1.4, 0xc8ab88], [19.9, 4.5, 0xc8ab88], [22.7, 5.9, 0xc8ab88]];
function terrasse(M, Z, info, H, KL) {
	SCHIRME.forEach(([u, v, f], i) => {
		const y = H(u, v), phi = i < 3 ? 43 : i === 5 ? 20 : 0, G = gruppe(M, u, v, phi); tisch(M, Z, u, v, true, y, [], phi);
		M.zyl('farbe', u, v, y + 0.75, 0.03, 0.03, 2.1, 0xd9d4ca, 8);
		for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const r = 1.55, q = (x, yy, h) => [...G.p(x, yy), y + h], e1 = a ? [a * r, -r] : [-r, b * r], e2 = a ? [a * r, r] : [r, b * r]; M.quad('farbe', q(...e1, 2.3), q(...e2, 2.3), q(0, 0, 2.95), q(0, 0, 2.95), f); M.quad('farbe', q(...e1, 2.14), q(...e2, 2.14), q(...e2, 2.3), q(...e1, 2.3), f); }
		M.zyl('leucht', u, v, y + 2.18, 0.16, 0.16, 0.05, 0xffd9a0, 8);
	});
	// Zaun: dunkle Pfosten, graues Lochblechband mit goldenen Zeichen; offen am Gehweg (Nordecke) und am Spielgerät
	const band = (a, b, hoch = 1.0, glas = false) => {
		const L = Math.hypot(b[0] - a[0], b[1] - a[1]), phi = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, G = gruppe(M, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, phi), y = (H(...a) + H(...b)) / 2, n = Math.max(1, Math.round(L / 1.9));
		for (let i = 0; i <= n; i++) G.kasten('farbe', -L / 2 + L * i / n, 0, y - 0.1, 0.06, 0.06, hoch + 0.15, DUNKEL);
		if (glas) { G.kasten('farbe', 0, 0, y + 0.1, L, 0.025, hoch - 0.15, 0x22262a); for (let i = 0; i < n; i++) for (const s of [1, -1]) G.schild('mcBogen', -L / 2 + L * (i + 0.5) / n, 0.03 * s, y + 0.75, 0.55, 0.55, s); }
		else { G.kasten('farbe', 0, 0, y + 0.92, L, 0.05, 0.05, DUNKEL); G.kasten('farbe', 0, 0, y + 0.18, L, 0.03, 0.34, 0x9a9ea1); for (let i = 0; i < n; i++) for (const s of [1, -1]) G.schild('mcBogen', -L / 2 + L * (i + 0.5) / n, 0.03 * s, y + 0.24, 0.22, 0.22, s); }
		M.sperrStrecke(a[0], a[1], b[0], b[1], 0.06, 1.2);
	};
	band([15.8, -8.3], [20.2, -4.2 + -0.2]); band([20.2, -4.4], [24.9, 0.1]); band([17.7, 5.7], [19.9, 6.7]); band([19.9, 6.7], [24.3, 8.2], 1.65, true);
	// Pflanzkübel, Mülleimer, Bank am Gehweg, Fahrradbügel an der Hauswand
	for (const [u, v] of [[18.3, -1.9], [18.3, 3.2], [15.0, -3.6]]) { const y = H(u, v); M.kasten('farbe', u, v, y, 0.6, 0.6, 0.5, 0x6a4a34, 0, { sperre: 0.6 }); M.zyl('hecke', u, v, y + 0.5, 0.05, 0.05, 0.3, 0x4a6a32, 6); M.kugel('hecke', u, v, y + 0.95, 0.34, 0x5f9a48, KL ? 7 : 12); }
	for (const [u, v] of [[13.2, -8.7], [3.0, -8.0]]) { const y = H(u, v); M.kasten('lack', u, v, y, 0.5, 0.5, 1.0, 0x3a3d41, 0, { sperre: 1.1 }); M.kasten('farbe', u, v, y + 1.0, 0.54, 0.54, 0.06, 0x6a4a34); M.kasten('farbe', u, v - 0.26, y + 0.62, 0.3, 0.02, 0.16, 0x111315); }
	{ const y = H(-3.6, -8.1); M.kasten('farbe', -3.6, -8.1, y + 0.4, 2.0, 0.45, 0.06, 0x8a5a3a, 0, { sperre: 0.5 }); for (const du of [-0.8, 0.8]) M.kasten('farbe', -3.6 + du, -8.1, y, 0.08, 0.4, 0.4, DUNKEL); for (const du of [-0.5, 0.5]) { const [x, z] = M.xz(-3.6 + du, -8.25), [wx, wz] = M.r(0, -1); Z.sitze.push({ x, y: M.g + y + 0.44, z, richtung: Math.atan2(wx, wz), art: 'bank' }); } }
	for (let i = 0; i < 5; i++) { const u = -9.8 + i * 0.8, y = H(u, -8.3); for (const dv of [-0.3, 0.3]) M.zyl('metall', u, -8.3 + dv, y, 0.022, 0.022, 0.75, STAHL, 6); M.rohr('metall', u, -8.3, y + 0.75, 0.022, 0.64, 'v', STAHL, 6); }
	// Leuchte am Terrasseneingang (dunkler Mast mit flachem Kopf wie im Bild)
	{ const u = 14.6, v = -8.6, y = H(u, v); M.kasten('farbe', u, v, y, 0.1, 0.1, 3.0, DUNKEL, 0, { sperre: true }); M.kasten('farbe', u, v, y + 3.0, 0.75, 0.3, 0.07, DUNKEL); M.kasten('leucht', u, v, y + 2.97, 0.6, 0.2, 0.03, 0xfff0d0); const [x, z] = M.xz(u, v); Z.lichter.push({ x, y: M.g + y + 2.9, z, staerke: 9, farbe: 0xffe2b0, weit: 11 }); }
	for (const [u, v] of [[20, -3], [21, 3.5]]) { const [x, z] = M.xz(u, v); Z.lichter.push({ x, y: M.g + 2.6, z, staerke: 8, farbe: 0xffd9a0, weit: 10 }); }
	// Geländer und Müllcontainer an der Nordwestecke
	{ const a = [-20.2, -8.3], b = [-12.5, -9.3], L = Math.hypot(b[0] - a[0], b[1] - a[1]), phi = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, G = gruppe(M, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, phi), y = H(-16, -8.8); for (const h of [0.15, 0.95]) G.kasten('metall', 0, 0, y + h, L, 0.05, 0.05, GRAU); for (let i = 0; i <= (KL ? 20 : 44); i++) G.kasten('metall', -L / 2 + L * i / (KL ? 20 : 44), 0, y, i % 11 ? 0.018 : 0.05, i % 11 ? 0.018 : 0.05, 1.0, GRAU); M.sperrStrecke(...a, ...b, 0.05, 1.1); }
	for (const [u, f] of [[-18.9, 0x2a2d31], [-17.2, 0x2a2d31]]) { const y = H(u, -6.7); M.kasten('lack', u, -6.6, y + 0.18, 1.35, 1.0, 1.0, f, 0, { sperre: 1.4 }); M.kasten('lack', u, -6.6, y + 1.18, 1.42, 1.06, 0.12, 0x1c1e21); for (const [a, b] of [[-0.5, -0.35], [0.5, -0.35], [0.5, 0.35], [-0.5, 0.35]]) M.zyl('farbe', u + a, -6.6 + b, y, 0.09, 0.09, 0.18, 0x111315, 8); }
	// Buchskübel vor der Plakatwand
	for (const [v, f] of [[1.6, 0x8a4a2e], [2.5, 0x33402f]]) { const u = -21.1, y = H(u, v); M.kasten('farbe', u, v, y, 0.62, 0.62, 0.6, f, 0, { sperre: 0.7 }); M.zyl('hecke', u, v, y + 0.6, 0.04, 0.04, 0.3, 0x4a3a2a, 6); for (const [h, r] of [[1.05, 0.3], [1.5, 0.22]]) M.kugel('hecke', u, v, y + h, r, 0x4f8a3c, KL ? 7 : 12); }
}

// ---------------------------------------------------------------- Spielgerät an der Terrassenspitze: Gerüst aus grauen Pfosten, bunte Tafeln mit Ringen, Tonnendach, dunkelgrüne Röhrenrutsche
function spielgeraet(M, Z, info, H, KL) {
	const u0 = 25.0, v0 = 3.4, G = gruppe(M, u0, v0, 43), y = H(u0, v0), W = 2.9, h1 = 1.75, h2 = 3.5, w = W / 2;
	M.flaeche('fallschutz', [[-2.1, -1.9], [2.0, -1.9], [2.0, 2.2], [-2.1, 2.2]].map(([a, b]) => G.p(a, b)), B_PFLASTER, 0.08, { rang: 5 });
	for (const a of [-w, 0, w]) for (const b of [-w, w]) G.zyl('metall', a, b, y, 0.05, 0.05, h2, 0xb9bdc0, 8);
	for (const b of [-w, w]) for (const h of [0.12, h1, h2 - 0.05]) { G.kasten('metall', 0, b, y + h, W, 0.06, 0.06, 0xb9bdc0); G.kasten('metall', b, 0, y + h, 0.06, W, 0.06, 0xb9bdc0); }
	G.kasten('farbe', 0, 0, y + h1 - 0.02, W, W, 0.06, 0x8a6a46);
	// Tafeln außen (Nordostseite = zur Chaussee): unten weiß und holzbraun, oben klar und rot; Stirn zur Terrasse rot
	const tafel = (bild, a, b, h, n) => { G.schild(bild, a, b, y + h, W / 2 - 0.12, h1 - 0.2, n); G.schild(bild, a, b - 0.02 * n, y + h, W / 2 - 0.12, h1 - 0.2, -n); };
	tafel('spielWeiss', -w / 2, -w, 0.2, -1); tafel('spielBraun', w / 2, -w, 0.2, -1); tafel('spielKlar', -w / 2, -w, h1 + 0.08, -1); tafel('spielRot', w / 2, -w, h1 + 0.08, -1);
	tafel('spielRot', -w / 2, w, 0.2, 1); tafel('spielWeiss', w / 2, w, h1 + 0.08, 1);
	G.kasten('lack', -w - 0.03, 0, y + 0.15, 0.05, W - 0.1, h2 - 0.3, 0xc81f26); G.kasten('farbe', w + 0.02, 0.75, y + h1 + 0.1, 0.03, 1.3, 0.9, 0xc81f26);
	// Tonnendach
	const n = KL ? 5 : 9, R = (k, e) => { const t = -1 + 2 * k / n; return [...G.p(t * (w + 0.45), e * (w + 0.35)), y + h2 + 0.02 + 0.55 * Math.cos(t * 1.25) - 0.17]; }; for (let k = 0; k < n; k++) M.quad('farbe', R(k, -1), R(k + 1, -1), R(k + 1, 1), R(k, 1), 0x9ea4a8);
	for (const e of [-1, 1]) for (let k = 0; k < n; k++) { const a = R(k, e), b = R(k + 1, e); M.quad('farbe', [a[0], a[1], a[2] - 0.1], [b[0], b[1], b[2] - 0.1], b, a, 0x7b8185); }
	// Röhrenrutsche an der Südostseite, schwingt nach Südwesten herunter
	const P = [[w - 0.2, -0.55, h1 + 0.5], [w + 0.5, -0.5, h1 + 0.42], [w + 1.15, 0.0, h1 - 0.05], [w + 1.3, 0.8, 1.05], [w + 0.95, 1.55, 0.62], [w + 0.35, 2.0, 0.5]].map(([a, b, h]) => { const [x, z] = M.xz(...G.p(a, b)); return new THREE.Vector3(x, M.g + y + h, z); });
	M.M.geo('lack', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), KL ? 10 : 22, 0.4, KL ? 7 : 12), null, 0x1f5a3c);
	{ const [a, b] = G.p(0, 0); M.sperre(a, b, W, W, -43, y + 3.5); const [c, d] = G.p(w + 0.9, 0.7); M.sperre(c, d, 1.0, 2.4, -43, y + 2); }
	// Findlinge im Kies, Holzbank für Eltern
	for (const [u, v, r] of [[28.0, 4.7, 0.34], [27.6, 6.0, 0.48], [26.6, 7.2, 0.3], [27.2, 2.5, 0.28]]) M.kugel('farbe', u, v, H(u, v) + r * 0.45, r, 0xb9a890, KL ? 6 : 9, 0.75);
	{ const b = [22.9, 3.0], yb = H(...b), B = gruppe(M, ...b, -47); B.kasten('farbe', 0, 0, yb + 0.42, 1.5, 0.45, 0.06, 0x8a5a3a, { sperre: 0.5 }); for (const a of [-0.6, 0.6]) B.kasten('farbe', a, 0, yb, 0.07, 0.4, 0.42, DUNKEL); const [x, z] = M.xz(...b), [tx, tz] = M.xz(u0, v0); Z.sitze.push({ x, y: M.g + yb + 0.46, z, richtung: Math.atan2(tx - x, tz - z), art: 'bank' }); }
	info.spiel = { u: u0, v: v0 };
}

// ---------------------------------------------------------------- Drive-in: Höhenbalken, Menütafeln, Bestellpunkt mit Vordach, Hinweise an den Fenstern
function driveIn(M, Z, info, H) {
	// Höhenbalken quer zur Spur (Mitte −29 | 0,2), Durchfahrt 2,6 m; nur Bild, nichts bleibt hängen
	{ const G = gruppe(M, -29.0, 0.2, 134), y = H(-29, 0.2); for (const a of [-2.2, 2.2]) G.zyl('metall', a, 0, y, 0.07, 0.07, 2.95, 0xd9dcde, 10, { sperre: true }); G.kasten('farbe', 0, 0, y + 2.7, 4.4, 0.12, 0.18, 0xf4f4f4); for (let i = 0; i < 6; i++) G.kasten('farbe', -1.9 + i * 0.76, 0, y + 2.695, 0.38, 0.13, 0.19, GELB); for (const n of [1, -1]) G.schild('hoeheMc', 0, 0.08 * n, y + 2.92, 1.0, 0.5, n); G.kasten('farbe', 0, 0, y + 2.92, 1.0, 0.1, 0.5, 0xe9c43c); }
	// zwei Menütafeln auf der Nase vor dem Bestellpunkt (Blick zu den ankommenden Autos)
	for (const [u, v] of [[-24.0, -2.9], [-24.4, -0.9]]) { const y = H(u, v), G = gruppe(M, u, v, 120); G.kasten('farbe', 0, 0, y, 1.5, 0.22, 2.15, DUNKEL, { sperre: 2.2 }); G.schild('menue', 0, 0.125, y + 0.95, 1.36, 1.0, 1); G.kasten('farbe', 0, 0.12, y + 0.35, 1.36, 0.02, 0.4, 0x7a4634); G.schild('mcCafe', 0, 0.14, y + 0.38, 1.1, 0.34, 1); G.kasten('leucht', 0, 0.1, y + 2.08, 1.4, 0.06, 0.05, 0xfff0d0); }
	// Bestellpunkt: Säule auf der Fahrerseite (Haus), weißes Vordach über der Spur
	const pS = [-24.5, 1.9], phi = 129, G = gruppe(M, ...pS, phi), y = H(-24.2, 1.8);
	G.kasten('lack', 0, -0.1, y, 0.62, 0.34, 1.75, 0x3a3d41, { sperre: 1.8 }); G.schild('bestell', 0, -0.1 + 0.18, y + 0.75, 0.5, 0.75, 1);
	G.schild('bestell', 0, -0.1 - 0.18, y + 0.75, 0.5, 0.75, -1);
	G.kasten('metall', -0.55, -0.1, y, 0.16, 0.16, 2.8, 0xd9dcde, { sperre: true }); G.kasten('farbe', 1.75, 0, y + 2.75, 4.9, 2.0, 0.16, 0xf3f4f2); G.kasten('farbe', 1.75, 0, y + 2.72, 4.96, 2.06, 0.05, GELB); G.kasten('leucht', 1.9, 0, y + 2.69, 3.2, 0.3, 0.03, 0xfff6e0);
	{ const [x, z] = M.xz(...G.p(1.8, 0)); Z.lichter.push({ x, y: M.g + y + 2.5, z, staerke: 10, farbe: 0xfff0d8, weit: 10 }); }
	// Haltepunkt des Autos (Mitte der Spur) neben der Säule
	{ const hp = [-26.2, 3.3], [x, z] = M.xz(...hp); info.saeule = { u: pS[0], v: pS[1], x, z, punktU: hp[0], punktV: hp[1] }; }
	// gelbe Poller an den Fenstern und an der Ecke
	for (const u of [-10.2, -5.4, 0.2, 4.8]) M.zyl('farbe', u, 7.0, H(u, 7.0), 0.07, 0.07, 0.9, GELB, 8, { sperre: true });
	// Nebengebäude (Müll/Lager) an der Spur: weiß, Flachdach, graue Tür
	{ const u = -30.0, v = 8.9, yb = H(-29.2, 8), B = gruppe(M, u, v, 0); B.kasten('farbe', 0, 0, yb - 0.3, 3.4, 5.0, 3.0, 0xe9e8e2, { sperre: true }); B.kasten('farbe', 0, 0, yb + 2.7, 3.7, 5.3, 0.16, 0xf4f4f1); B.kasten('farbe', 1.72, -1.0, yb, 0.05, 1.1, 2.05, 0x7b8185); B.kasten('farbe', 0.3, -2.52, yb, 1.1, 0.05, 2.05, 0x7b8185); B.kasten('farbe', 0.68, -2.56, yb + 1.0, 0.14, 0.05, 0.04, 0xd9dcde); B.kasten('farbe', -1.72, 0.2, yb + 1.5, 0.05, 1.6, 0.7, 0x5b6468); B.kasten('farbe', 0, 0, yb - 0.3, 3.46, 5.06, 0.5, 0x9a9c9a); B.kasten('farbe', 1.72, 1.1, yb, 0.05, 2.0, 2.2, 0x9aa0a4); for (let k = 1; k < 8; k++) B.kasten('farbe', 1.75, 1.1, yb + k * 0.27, 0.02, 2.0, 0.02, 0x6d7378); }
}

// ---------------------------------------------------------------- Parkreihen: Linien, Rollstuhlplatz, Motorradplatz, Trafohaus
function parken(M, Z, info, H) {
	const W = 0xe6e4dc;
	for (let i = 0; i <= 17; i++) { const u = -70 + 2.5 * i; M.strich([[u, -15.1], [u, -10.1]], 0.09, W, 0.065); } for (let i = 0; i <= 7; i++) { const u = -59.55 + 2.5 * i; M.strich([[u, -2.3], [u, 3.2]], 0.09, W, 0.065); }
	for (let k = 0; k <= 9; k++) M.strich([amZaun(4.3 + 2.6 * k, 0.3), amZaun(4.3 + 2.6 * k, 5.5)], 0.09, W, 0.065); for (const v of [7.7]) M.strich([[39.7, v], [45.0, v]], 0.09, W, 0.065);
	PLAETZE.forEach(([u, v, d], i) => info.parkplaetze.push({ u, v, d, frei: !BELEGT.includes(i) }));
	M.boden('bodRoll', -28.8, -12.4, 1.3, 1.3, 90, 0xffffff, 0.07); { const y = H(-28.8, -15.5); M.zyl('metall', -28.8, -15.5, y, 0.03, 0.03, 2.3, STAHL, 6); M.schild('p', -28.8, -15.46, y + 1.75, 0.5, 0.5, 1); M.schild('p', -28.8, -15.5, y + 1.75, 0.5, 0.5, -1); }
	{ const [u, v] = amZaun(3.0, 0.5), y = H(u, v), G = gruppe(M, u, v, ZPHI); G.zyl('metall', 0, 0, y, 0.03, 0.03, 2.2, STAHL, 6); G.schild('motorrad', 0, 0.04, y + 1.6, 0.5, 0.55, 1); G.schild('motorrad', 0, -0.04, y + 1.6, 0.5, 0.55, -1); }
	// Trafohaus (Bild: sandfarben, dunkler Sockel, zwei helle Türen zur Straße)
	{ const u = -65.9, v = 0.8, y = H(u, v) - 0.05; M.kasten('farbe', u, v, y, 3.4, 3.1, 0.3, 0x5a4a40, 0, { sperre: 2 }); M.kasten('farbe', u, v, y + 0.3, 3.36, 3.06, 1.6, 0xcdb894); M.kasten('farbe', u, v, y + 1.9, 3.6, 3.3, 0.16, 0x8a7a66); for (const dv of [-0.55, 0.55]) M.kasten('farbe', u - 1.7, v + dv, y + 0.35, 0.05, 1.05, 1.42, 0xdadbd8); M.kasten('farbe', u - 1.74, v + 0.02, y + 1.0, 0.03, 0.06, 0.24, 0x111315); for (let k = 0; k < 7; k++) M.kasten('farbe', u - 0.6, v - 1.56, y + 0.5 + k * 0.16, 0.7, 0.03, 0.1, 0x9a8a6a); }
	// Mülleimer an der Zufahrt
	{ const u = -72.0, v = -10.9, y = H(u, v); M.kasten('lack', u, v, y, 0.6, 0.55, 1.05, 0x3a5a46, 0, { sperre: 1.1 }); M.kasten('farbe', u, v, y + 1.05, 0.64, 0.6, 0.08, 0x2b2d2f); }
}

// ---------------------------------------------------------------- Schilder und Masten
function schilder(M, Z, info, H) {
	const pfahl = (u, v, h, r = 0.035, f = STAHL) => { const y = H(u, v); M.zyl('metall', u, v, y - 0.1, r, r, h + 0.1, f, 8); return y; };
	// Zufahrt: 10 km/h, Bodenwelle, StVO (Blick zum Dornbergsweg)
	{ const u = -69.0, v = -1.75, y = pfahl(u, v, 3.1); M.schild('zehn', u - 0.05, v, y + 2.5, 0.6, 0.6, -2); M.schild('welle', u - 0.05, v, y + 1.9, 0.62, 0.56, -2); M.schild('stvo', u - 0.05, v, y + 1.5, 0.6, 0.35, -2); M.kasten('farbe', u - 0.02, v, y + 1.5, 0.02, 0.58, 0.34, 0x9aa0a4); }
	// „Einfahrt“ mit goldenem Bogen beidseits der Zufahrt
	for (const [u, v] of [[-73.6, -11.0], [-72.6, -1.2]]) { const y = pfahl(u, v, 1.1, 0.05, 0xc9b98a); const G = gruppe(M, u, v, 105); G.kasten('farbe', 0, 0, y + 1.0, 0.95, 0.12, 0.42, DGRUEN, { sperre: 1.4 }); for (const n of [1, -1]) G.schild('einfahrtM', 0, 0.066 * n, y + 1.01, 0.9, 0.4, n); bogen(M, u, v, y + 1.42, 0.95, 0.95, 0.14, 105); }
	// Vorfahrt gewähren an der Ausfahrt (Blick zum Hof)
	{ const u = -72.9, v = -10.2, y = pfahl(u, v, 2.6); M.schild('vorfahrt', u + 0.05, v, y + 1.9, 0.8, 0.72, 2); M.kasten('farbe', u, v, y + 2.1, 0.02, 0.4, 0.4, 0x9aa0a4); }
	// Einfahrt verboten an der Drive-in-Ausfahrt (Blick zur Nordostspur)
	for (const [u, v] of [[27.9, 6.9], [29.4, 11.2]]) { const y = pfahl(u, v, 2.5); M.schild('verboten', u + 0.05, v, y + 1.85, 0.62, 0.62, 2); M.zyl('farbe', u, v, y + 2.0, 0.05, 0.05, 0.3, 0x9aa0a4, 6); }
	// niedriges Werbeschild an der Chaussee: Bogen, dunkles Namensband, brauner Café-Streifen, Drive-Tafel; Rückseite der Drive-Tafel „200 m links“ für Autos aus Südosten
	{ const s = 1.0, [u, v] = amZaun(s, 1.3), y = H(u, v), G = gruppe(M, u, v, ZPHI + 90); for (const a of [-1.05, 1.05]) G.kasten('metall', a, 0, y - 0.1, 0.12, 0.12, 2.9, 0x4b4f52, { sperre: true });
		G.kasten('farbe', 0, 0, y + 2.55, 2.55, 0.3, 0.95, DGRUEN); G.kasten('farbe', 0, 0, y + 1.72, 2.35, 0.2, 0.72, TERRA); G.kasten('farbe', 0, 0, y + 0.95, 2.35, 0.2, 0.7, 0x2b3330);
		for (const n of [1, -1]) { G.schild('mcWeiss', 0, 0.16 * n, y + 2.72, 2.35, 0.5, n); G.schild('mcCafeW', 0, 0.11 * n, y + 1.76, 1.7, 0.62, n); G.schild(n > 0 ? 'mcAuto' : 'links200', 0, 0.11 * n, y + 1.0, n > 0 ? 1.9 : 2.25, 0.6, n); }
		const [bu, bv] = G.p(0, 0); bogen(M, bu, bv, y + 3.5, 2.3, 2.1, 0.34, ZPHI + 90); }
	// Werbebanner am Zaun zur Chaussee
	for (const [s, b, n] of [[30.4, 5.2, 'banner1'], [36.0, 3.6, 'banner2']]) { const [u, v] = amZaun(s, -0.06), y = H(u, v), G = gruppe(M, u, v, ZPHI); G.schild(n, 0, 0, y + 0.3, b, 1.15, -1); G.schild('weiss', 0, 0.03, y + 0.3, b, 1.15, 1); }
	// hoher Mast am Dornbergsweg (rund 19 m): brauner Schaft, Café-Tafel, dunkles Namensband, goldener Bogen; Fahnen an der Zufahrt
	{ const u = -67.5, v = 8.0, y = H(u, v), G = gruppe(M, u, v, -33); G.zyl('farbe', 0, 0, y - 0.3, 0.5, 0.42, 10.6, 0x6a5f58, 18, { sperre: true }); G.zyl('farbe', 0, 0, y + 10.3, 0.55, 0.55, 0.25, 0x6a5f58, 18); G.zyl('farbe', 0, 0, y + 10.5, 0.18, 0.18, 3.2, 0x5a524c, 12); G.kasten('farbe', 0, 0, y - 0.2, 2.2, 2.2, 0.35, 0xb4b3ad);
		G.kasten('farbe', 0, 0, y + 11.3, 3.5, 0.4, 1.25, TERRA); G.kasten('farbe', 0, 0, y + 13.1, 5.6, 0.5, 1.75, DGRUEN); for (const n of [1, -1]) { G.schild('mcCafeW', 0, 0.21 * n, y + 11.4, 2.9, 1.05, n); G.schild('mcWeiss', 0, 0.26 * n, y + 13.5, 5.2, 0.95, n); } bogen(M, u, v, y + 14.85, 4.6, 3.9, 0.55, -33); info.mast = { u, v }; }
	for (const [u, v] of [[-73.4, -12.9], [-71.9, -14.6], [-72.9, -15.9]]) { const y = pfahl(u, v, 8.2, 0.055, 0xe4e7e8); const G = gruppe(M, u, v, 20); G.kasten('farbe', 0.56, 0, y + 4.2, 1.05, 0.03, 3.7, 0x1f4a33); for (const n of [1, -1]) G.schild('mcBogen', 0.56, 0.025 * n, y + 6.4, 0.8, 0.8, n); G.kasten('metall', 0.52, 0, y + 7.95, 1.1, 0.03, 0.03, 0xdfe3e5); }
}

// ---------------------------------------------------------------- Zäune: Gittermatten mit grauem Sichtschutz zur Chaussee, Maschendraht an den Seiten
function zaeune(M, H) {
	const seg = (a, b, sicht) => {
		const L0 = Math.hypot(b[0] - a[0], b[1] - a[1]), teile = Math.max(1, Math.round(L0 / 10)); M.sperrStrecke(...a, ...b, 0.05, 1.6);
		for (let t = 0; t < teile; t++) {
			const A = [a[0] + (b[0] - a[0]) * t / teile, a[1] + (b[1] - a[1]) * t / teile], B = [a[0] + (b[0] - a[0]) * (t + 1) / teile, a[1] + (b[1] - a[1]) * (t + 1) / teile], ya = H(...A) - 0.05, yb = H(...B) - 0.05, L = L0 / teile, n = Math.round(L / 2.5), q = (k, h) => { const s = k / n; return [A[0] + (B[0] - A[0]) * s, A[1] + (B[1] - A[1]) * s, ya + (yb - ya) * s + h]; };
			for (let k = t ? 1 : 0; k <= n; k++) { const p = q(k, 0); M.kasten('metall', p[0], p[1], p[2] - 0.1, 0.06, 0.06, 1.6, GRAU); }
			const bahn = (mat, h0, h1) => { const u0 = t * L, u1 = u0 + L; M.vier(mat, q(0, h0), q(n, h0), q(n, h1), q(0, h1), [u0, h0], [u1, h0], [u1, h1], [u0, h1]); };
			if (sicht) { bahn('zaunSicht', 0.04, 0.96); bahn('zaunMasch', 0.96, 1.45); } else bahn('zaunMasch', 0.04, 1.45);
			for (const h of sicht ? [0.97, 1.45] : [1.45]) { const p = q(n / 2, h); gruppe(M, p[0], p[1], Math.atan2(B[1] - A[1], B[0] - A[0]) * 180 / Math.PI).kasten('metall', 0, 0, p[2] - 0.015, L, 0.03, 0.03, GRAU); }
		}
	};
	seg(amZaun(3.4, 0), ZE, true); seg(ZE, [-28.4, 11.7], false); seg([-22, -16.1], [22.4, -16.55], false); seg([-31.8, 11.7], [-28.4, 11.7], false);
}

// ---------------------------------------------------------------- Laternen am Rand (4,8 m), Kopf zum Hof
function lampen(M, Z, H) {
	for (const [u, v, d] of [[-62, -15.5, 90], [-45, -15.6, 90], [-10, -16.0, 90], [12, -16.2, 90], [...amZaun(17, 0.3), ZPHI + 90], [46, 10.5, -90], [16, 11.2, -90], [-12, 11.3, -90], [-41.0, 3.1, -90]]) {
		const y = H(u, v), G = gruppe(M, u, v, d); G.zyl('metall', 0, 0, y, 0.08, 0.055, 4.8, GRAU, 8, { sperre: true }); G.kasten('farbe', 0.45, 0, y + 4.78, 0.95, 0.24, 0.1, 0x5d6368); G.kasten('leucht', 0.55, 0, y + 4.75, 0.55, 0.17, 0.03, 0xfff0d0);
		const [x, z] = M.xz(...G.p(0.8, 0)); Z.lichter.push({ x, y: M.g + y + 5.25, z, staerke: 12, farbe: 0xffe2b0, weit: 20 });
	}
}
