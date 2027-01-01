// Wernigerode Altstadt (31.12.2026): Rathaus von Hand – Haupthaus (LoD2 0003Qy79) mit zwei achteckigen Erkertürmen, Freitreppe, Portal, Uhr, Dachreiter;
// Anbau West/Süd (0003Qyg4) und Anbau Ost (0003QyfJ) aus den LoD2-Wänden/Dächern mit eigener Bekleidung.
// Nach Commons-Fotos (nur angesehen): „Rathaus Wernigerode 20210916 HOF06388“, „WR-Rathaus Wernigerode Sommer 2026“, „Platz vor Rathaus Wernigerode …HOF06401“, „Außenansicht (1)“ (Seitenflügel):
// EG warmes Creme mit Steinsockel/Ecksteinen, Gurt mit Schnitzkonsolen und goldenen Rosetten, Obergeschosse Fachwerk mit lachsfarbenem Gefach und fast schwarzen Balken, Brüstungen mit Andreaskreuzen,
// zwei Erker (je Achteck, Geschosse mit Blumenkästen), darüber Schieferkasten, Weißstein-Gesims, Zwischenhelm mit Ecktürmchen, schlanke Spitze mit goldener Kugel; steiles Schieferdach, Uhr in einer Gaube,
// Dachreiter mit offener Laterne und grüner Kupferhaube, zweiläufige Freitreppe zum spitzbogigen Portal, darunter Kellertür, Steinpfosten mit Kugeln, Eisengeländer.
// Höhen (über Gelände): Gurt 8,9 · Traufe 15,8 · First 21,95 (LoD2) · Dachreiter-Haube 27,1 (LoD2) · Türme 32 (Foto-Schätzung). Mit detail=false (Fernsicht) nur Körper, Dächer und Türme.
import { Frame, fenster, fachwerk, gitter, gaube, lodWand, hash, spanAt, ebene, vor, newell } from './wernigerode_altstadt_bau.js';
import { laterne, kuebel, ausleger, wandSchild, markise } from './wernigerode_altstadt_dinge.js';

export const HZ = 0x3d3531, HZ2 = 0x4a3a30, LACHS = 0xf08d68, CREME = 0xf3e4b6, GOLD = 0xffffff;
const FIG = [0xa8352a, 0x2f5f9a, 0x3f7a45, 0xc49a30, 0x7a3a8a, 0x2f6f78];
const PI = Math.PI;
// Haupthaus – Maße aus dem LoD2: Front z = 14782.65, Breite x 5273.7…5287.8, Tiefe bis 14808
export const RH = { x0: 5273.7, x1: 5287.8, zf: 14782.65, zb: 14808.0, xc: 5280.75 };
const V = { belt: 8.9, traufe: 15.8, first: 21.95, portalSohle: 3.3 };

// Treppenhöhe über y0 an Weltpunkt (x, z) oder null (zum Begehen; Podest + zwei Läufe parallel zur Fassade)
export function treppeHoehe(x, z) {
	const u = RH.xc - x, w = RH.zf - z; if (w < 0.1 || w > 2.4) return null; const au = Math.abs(u);
	if (au <= 1.5) return V.portalSohle;
	if (au > 1.5 && au <= 6.5) { const d = au - 1.5, k = Math.min(16, Math.ceil(d / 0.3)); return V.portalSohle - k * (V.portalSohle / 16); }
	return null;
}

function schieferHelm(sam, cx, y, cz, rU, rO, h, ry, seg = 8) { sam.cyl('schiefer', cx, y, cz, rU, rO, h, seg, 0xffffff, false, ry); }

// ---------- Erkerturm ----------
function erker(sam, F, cu, y0, D, klein, S) {
	const a = 1.63, s = 2 * a * Math.tan(PI / 8), cw = -0.12, R = a / Math.cos(PI / 8), c0 = F.P(cu, 0, cw), psi = Math.atan2(F.nx, F.nz), ry = psi + PI / 8;
	const aF = Math.atan2(F.nx, F.nz);
	// Konsole (Stein, kegelförmig) unter dem Erker
	sam.cyl('stein', c0[0], y0 + 2.7, c0[2], 0.55, R + 0.08, 0.8, 8, 0xd0c2a2, false, ry);
	for (const phi of [-PI / 2, -PI / 4, 0, PI / 4, PI / 2]) {
		const sx = Math.sin(phi), cz2 = Math.cos(phi), dx = F.ex * sx + F.nx * cz2, dz = F.ez * sx + F.nz * cz2;
		const Fk = new Frame(sam, c0[0] + dx * a, y0, c0[2] + dz * a, dx, dz, klein);
		const lage = (v0, v1, o) => fachwerk(Fk, -s / 2, s / 2, v0, v1, { holz: HZ, gefach: LACHS, abst: 2, ...o });
		const fen = (v, h, lit, kasten) => fenster(Fk, 0, v, 0.78, h, { lit, sprossen: [2, 3], kasten, bank: 0xd8d0bc });
		const kast = phi === 0 || Math.abs(phi) === PI / 4 ? 0xcf2a30 : false;
		if (D) {
			lage(3.5, 5.6, { muster: 'x', tw: 0.1 }); Fk.box('balken', -s / 2, s / 2, 5.6, 5.85, 0, 0.18, HZ);
			lage(5.85, 8.9, { muster: 'leer', tw: 0.1 }); fen(6.5, 1.75, hash(cu, phi, 1) < 0.5 ? 0.8 : 0, kast);
			lage(9.3, 11.4, { muster: 'x', tw: 0.1 }); Fk.box('balken', -s / 2, s / 2, 11.4, 11.65, 0, 0.18, HZ);
			lage(11.65, 14.0, { muster: 'leer', tw: 0.1 }); fen(12.15, 1.7, hash(cu, phi, 2) < 0.5 ? 0.9 : 0, kast); Fk.box('balken', -s / 2, s / 2, 14.0, 14.3, 0, 0.2, HZ);
			Fk.box('balken', -s / 2, s / 2, 8.9, 9.3, 0, 0.2, HZ);                                                       // Erker-Gurt in Höhe des Hausgurts
			// kleine Schnitzfelder in den Brüstungen: goldene Rosetten
			for (const v of [4.55, 10.35]) Fk.scheibe('gold', 0, v, 0.1, 0.13, 0.04, GOLD, 10);
		} else { Fk.quad('gefach', -s / 2, s / 2, 3.5, 14.3, 0, LACHS); Fk.box('balken', -s / 2, s / 2, 8.9, 9.3, 0, 0.2, HZ); }
		// Schieferkasten mit weißem Fensterchen
		const Fs = new Frame(sam, c0[0] + dx * (a - 0.1), y0, c0[2] + dz * (a - 0.1), dx, dz, klein);
		Fs.quad('schiefer', -s / 2 + 0.05, s / 2 - 0.05, 14.3, 18.2, 0, 0xffffff, [[0, 14.3], [s, 14.3], [s, 18.2], [0, 18.2]]);
		if (D && phi !== 0 ? Math.abs(phi) === PI / 4 : D) fenster(Fs, 0, 16.6, 0.5, 0.9, { lit: hash(cu, phi, 3) < 0.4 ? 0.7 : 0, sprossen: [2, 2], bank: 0xe8e2d2, rahmen: 0xf4f0e6, tiefe: 0.07 });
	}
	// Schiefer-Kasten, Gesims, Helm
	sam.cyl('schiefer', c0[0], y0 + 14.3, c0[2], R - 0.05, R - 0.05, 3.9, 8, 0xffffff, false, ry);
	sam.cyl('stein', c0[0], y0 + 18.2, c0[2], R + 0.13, R + 0.13, 0.28, 8, 0xe2dccb, false, ry);                         // weißes Steingesims
	sam.cyl('stein', c0[0], y0 + 18.2, c0[2], R + 0.05, R - 0.02, 0.4, 8, 0xe2dccb, false, ry);
	schieferHelm(sam, c0[0], y0 + 18.5, c0[2], R - 0.05, 0.85, 3.8, ry);                                                  // Zwischenhelm
	schieferHelm(sam, c0[0], y0 + 22.3, c0[2], 0.85, 0.62, 3.0, ry); schieferHelm(sam, c0[0], y0 + 25.3, c0[2], 0.62, 0.0, 7.2, ry);   // schlanke Spitze
	sam.kugel('gold', c0[0], y0 + 32.6, c0[2], 0.2, 10, 0xffffff); sam.cyl('gold', c0[0], y0 + 32.7, c0[2], 0.04, 0.0, 1.1, 6, 0xffffff);
	if (D) {
		sam.cyl('gold', c0[0], y0 + 25.3, c0[2], 0.66, 0.66, 0.06, 8, 0xffffff, false, ry);                              // Zierring
		for (let k = 0; k < 4; k++) { const ang = aF + PI / 4 + k * PI / 2 + PI / 4, px = c0[0] + Math.sin(ang) * (R - 0.15), pz = c0[2] + Math.cos(ang) * (R - 0.15);         // vier Ecktürmchen
			sam.cyl('schiefer', px, y0 + 18.5, pz, 0.2, 0.2, 1.2, 6, 0xffffff); sam.cyl('schiefer', px, y0 + 19.7, pz, 0.24, 0.0, 1.5, 6, 0xffffff); sam.kugel('gold', px, y0 + 21.25, pz, 0.06, 6, 0xffffff); }
		// kleine Zwerchgiebel mit Fensterchen im Zwischenhelm (vorn)
		const Fg = new Frame(sam, c0[0] + F.nx * (R - 0.35), y0 + 0, c0[2] + F.nz * (R - 0.35), F.nx, F.nz, klein); gaube(Fg, 0, 19.4, 0.55, 1.0, { wand: 0x3d414b, holz: 0x2b2522, tiefe: 0.5, lit: hash(cu, 7) < 0.5 ? 0.8 : 0 });
	}
}

// ---------- Freitreppe, Portal, Kellertür ----------
function treppe(sam, F, y0, hy, D, klein) {
	const ST = 'stein', n = 16, rh = V.portalSohle / n, tr = 0.3, wT = 2.1;
	for (const sd of [-1, 1]) {
		for (let k = 0; k < n; k++) { const u0 = 1.5 + k * tr, hH = V.portalSohle - (k + 1) * rh; F.box(ST, sd > 0 ? u0 : -u0 - tr, sd > 0 ? u0 + tr : -u0, -1.0, hH, 0.12, wT, 0xcdc2a6); F.box(ST, sd > 0 ? u0 : -u0 - tr, sd > 0 ? u0 + tr : -u0, hH - 0.02, hH + 0.03, 0.12, wT + 0.05, 0xded6c0); } // Block + Trittkante
		// Wangen (Brüstungsmauer außen) und Geländer
		const uA = 1.5, uB = 1.5 + n * tr;
		for (let k = 0; k <= 8; k++) { const t = k / 8, u = uA + (uB - uA) * t, hv = V.portalSohle - t * V.portalSohle; F.box(ST, sd * u - 0.06, sd * u + 0.06, hv, hv + 1.0, wT + 0.1, wT + 0.22, 0x2a2724); }
		if (D) { F.strebe('eisen', sd * uA, V.portalSohle + 1.0, sd * uB, 1.0, 0.04, 0.04, wT + 0.14); F.strebe('eisen', sd * uA, V.portalSohle + 0.55, sd * uB, 0.55, 0.03, 0.03, wT + 0.14); }
		// Steinpfosten mit Kugel am unteren Ende und neben dem Podest
		for (const [u, hv] of [[uB + 0.15, 0.0], [uA - 0.05, V.portalSohle]]) { F.box(ST, sd * u - 0.2, sd * u + 0.2, hv - 0.5, hv + 1.35, wT - 0.05, wT + 0.35, 0xd6ccb0); F.box(ST, sd * u - 0.25, sd * u + 0.25, hv + 1.35, hv + 1.5, wT - 0.1, wT + 0.4, 0xded6c0); const p = F.P(sd * u, hv + 1.72, wT + 0.15); sam.kugel(ST, p[0], p[1], p[2], 0.2, 12, 0xdad2bc); }
	}
	// Podest vor dem Portal mit Steinbrüstung
	F.box(ST, -1.5, 1.5, -1.0, V.portalSohle, 0.0, wT + 0.12, 0xd2c8ac); F.box(ST, -1.5, 1.5, V.portalSohle - 0.03, V.portalSohle + 0.02, 0.0, wT + 0.17, 0xded6c0);
	F.box(ST, -1.5, 1.5, V.portalSohle + 0.0, V.portalSohle + 0.95, wT + 0.0, wT + 0.2, 0xcfc4a8);
	// Kellertür unter dem Podest (Spitzbogen, Stein), Mitte
	F.box(ST, -1.1, 1.1, 0.0, 2.7, wT + 0.12, wT + 0.2, 0xd2c8ac);
	F.poly('balken', [[-0.75, 0.0], [0.75, 0.0], [0.75, 2.0], [0.0, 2.9], [-0.75, 2.0]], wT + 0.22, 0x3a2a20);
	if (D) { F.poly('glas', [[-0.62, 0.35], [0.62, 0.35], [0.62, 1.9], [0.0, 2.65], [-0.62, 1.9]], wT + 0.225, 0xffffff); for (const u of [-0.31, 0.31]) F.box('eisen', u - 0.02, u + 0.02, 0.35, 2.2, wT + 0.23, wT + 0.26); F.box('eisen', -0.62, 0.62, 1.2, 1.24, wT + 0.23, wT + 0.26); }
	// Portal im Hauptwand: Steinrahmen mit Spitzbogen, Wappen, dunkle Tür
	const w0 = 0.04, pw = 1.0;
	F.box(ST, -pw - 0.55, -pw + 0.0, V.portalSohle, V.portalSohle + 3.7, 0, 0.32, 0xcab58a); F.box(ST, pw, pw + 0.55, V.portalSohle, V.portalSohle + 3.7, 0, 0.32, 0xcab58a);
	F.poly('stein', [[-pw - 0.55, V.portalSohle + 3.7], [pw + 0.55, V.portalSohle + 3.7], [0.0, V.portalSohle + 5.3]], 0.03, 0xcab58a);
	F.poly('balken', [[-pw, V.portalSohle], [pw, V.portalSohle], [pw, V.portalSohle + 3.2], [0.0, V.portalSohle + 4.55], [-pw, V.portalSohle + 3.2]], 0.1, 0x8a6240);
	if (D) {
		for (const s of [-1, 1]) { F.poly('stein', [[s * pw, V.portalSohle + 3.2], [s * (pw + 0.18), V.portalSohle + 3.2], [0.0, V.portalSohle + 4.78], [0.0, V.portalSohle + 4.55]].map(p => p), 0.2, 0xdcd2b8); }
		for (const u of [-0.5, 0.5]) F.box('balken', u - 0.025, u + 0.025, V.portalSohle, V.portalSohle + 3.0, 0.1, 0.16, 0x2f241c); F.box('eisen', -0.95, 0.95, V.portalSohle + 1.0, V.portalSohle + 1.06, 0.1, 0.17); F.box('eisen', -0.95, 0.95, V.portalSohle + 2.3, V.portalSohle + 2.36, 0.1, 0.17);
		F.scheibe('gold', 0.0, V.portalSohle + 5.55, 0.04, 0.34, 0.07, 0xffffff, 12); F.scheibe('farbe', 0.0, V.portalSohle + 5.55, 0.1, 0.26, 0.05, 0xb3262e, 12); // Wappen (rot im Gold)
		F.klotz('stein', 0.0, V.portalSohle + 4.1, 0.15, 0.08, 0.1, 0.4, 0xded6c0);
		for (const s of [-1, 1]) laterne(sam, ...F.P(s * 1.9, V.portalSohle, wT + 0.0).map((c, i) => i === 1 ? c : c), 2.6, 1); // Pilzlaternen auf dem Podest
	}
}

// ---------- Hauptfront ----------
function hauptFront(sam, F, y0, D, klein) {
	const U = 7.05;
	// Sockel, Putz, Eckquader
	F.quad('stein', -U, U, -1.6, 1.0, 0.02, 0xcfc3a3, [[-U, -1.6], [U, -1.6], [U, 1.0], [-U, 1.0]]); F.quad('putz', -U, U, 1.0, V.belt, 0.0, CREME);
	if (D) { for (const s of [-1, 1]) for (let v = 1.0; v < V.belt - 0.3; v += 0.62) { const L = (Math.floor(v / 0.62) % 2) ? 0.55 : 0.85; F.box('stein', s > 0 ? U - L : -U, s > 0 ? U : -U + L, v, v + 0.56, 0.0, 0.1, 0xd3c8a8); } }
	// EG-Fenster (Spitzbogen) links/rechts außen unter den Läufen und Mitte-Fenster
	if (D) for (const s of [-1, 1]) { fenster(F, s * 6.2, 4.4, 0.8, 1.5, { rahmen: 0xece6d6, sprossen: [2, 3], lit: hash(s, 5) < 0.5 ? 0.7 : 0, bank: 0xcfc5a8 }); F.poly('stein', [[s * 6.2 - 0.55, 5.95], [s * 6.2 + 0.55, 5.95], [s * 6.2, 6.7]], 0.02, 0xcfc3a3); }
	// Gurt (Schnitzbalken) mit Konsolen, Figuren und goldenen Rosetten
	F.box('balken', -U - 0.1, U + 0.1, V.belt, V.belt + 0.4, 0, 0.55, HZ);
	if (D) { const n = 15, d = 2 * U / n; for (let i = 0; i < n; i++) { const u = -U + (i + 0.5) * d; F.box('balken', u - 0.11, u + 0.11, V.belt - 0.7, V.belt, 0.0, 0.34, HZ2); F.strebe('balken', u, V.belt - 0.7, u, V.belt - 0.15, 0.2, 0.2, 0.0, HZ2); F.klotz('farbe', u, V.belt - 0.38, 0.35, 0.12, 0.34, 0.1, FIG[(i * 5 + 1) % FIG.length]); F.klotz('farbe', u, V.belt - 0.12, 0.35, 0.1, 0.1, 0.1, 0xd9b88a); F.scheibe('gold', u + d / 2, V.belt + 0.2, 0.55, 0.1, 0.03, 0xffffff, 8); } }
	// Obergeschoss 1 (Überstand 0,55)
	const F1 = vor(F, 0.5);
	const aus = (a, b, ya, yb) => Math.abs((a + b) / 2) < 2.6 && false;
	fachwerk(F1, -U, U, V.belt + 0.4, 10.7, { holz: HZ, gefach: LACHS, muster: D ? 'x' : 'leer', abst: 1.2, tw: 0.14 });
	fachwerk(F1, -U, U, 10.7, 12.9, { holz: HZ, gefach: LACHS, muster: 'leer', abst: 1.4, tw: 0.14 });
	if (D) { for (const u of [-1.4, 0, 1.4]) fenster(F1, u, 11.0, 0.9, 1.5, { sprossen: [2, 3], lit: hash(u, 2) < 0.7 ? 0.85 : 0, bank: 0xd8d0bc, tiefe: 0.1 }); for (const s of [-1, 1]) { fenster(F1, s * 6.3, 11.0, 0.7, 1.4, { sprossen: [2, 3], lit: hash(s, 4) < 0.5 ? 0.6 : 0, tiefe: 0.1 }); } }
	F1.box('balken', -U - 0.1, U + 0.1, 12.9, 13.25, 0, 0.5, HZ);
	// Obergeschoss 2 (Überstand 0,9) – mit Zierfeldern aus Rautengitter unter dem Dach
	const F2 = vor(F, 0.9);
	fachwerk(F2, -U, U, 13.25, 14.4, { holz: HZ, gefach: LACHS, muster: D ? 'x' : 'leer', abst: 1.2, tw: 0.14 });
	fachwerk(F2, -U, U, 14.4, V.traufe, { holz: HZ, gefach: LACHS, muster: 'leer', abst: 1.4, tw: 0.14 });
	if (D) { for (const u of [-1.4, 0, 1.4]) fenster(F2, u, 14.65, 0.8, 0.9, { sprossen: [2, 2], lit: hash(u, 6) < 0.5 ? 0.8 : 0, bank: false, tiefe: 0.08 }); for (const s of [-1, 1]) fenster(F2, s * 6.3, 14.6, 0.6, 0.95, { sprossen: [2, 2], lit: hash(s, 8) < 0.4 ? 0.7 : 0, bank: false, tiefe: 0.08 });
		for (let k = 0; k < 7; k++) { const u = -6.3 + k * 2.1; F2.scheibe('gold', u, 13.45, 0.16, 0.08, 0.03, 0xffffff, 8); } }
	F2.box('balken', -U - 0.15, U + 0.15, V.traufe - 0.3, V.traufe + 0.05, 0, 0.6, HZ);
	// Zierfüllungen (Rauten) im Gurtfeld, nur nah
	if (D) gitter(F2, -2.0, 2.0, 15.0, 15.7, 0.14, HZ, 0.32, 0.04);
}

// ---------- Dach (Walm, vorn steiler) ----------
function dach(sam, y0, D) {
	const { x0, x1, zf, zb } = RH, ov = 0.95, e = V.traufe + y0 - 0.1, f = V.first + y0, xm = (x0 + x1) / 2, rs = zf + 4.6, re = zb - 6.2;
	const xa = x0 - ov, xb = x1 + ov, za = zf - ov, zc = zb + ov;
	// vier Flächen: vorn (Dreieck), hinten (Dreieck), links/rechts (Vierecke)
	ebene(sam, 'schiefer', [[xa, e, za], [xb, e, za], [xm, f, rs]]);
	ebene(sam, 'schiefer', [[xb, e, zc], [xa, e, zc], [xm, f, re]]);
	ebene(sam, 'schiefer', [[xa, e, zc], [xa, e, za], [xm, f, rs], [xm, f, re]]);
	ebene(sam, 'schiefer', [[xb, e, za], [xb, e, zc], [xm, f, re], [xm, f, rs]]);
	// Unterseite (Dachboden), damit man von unten nicht hindurchsieht
	sam.box('balken', xm, f + 0.06, (rs + re) / 2, 0.26, 0.22, re - rs + 0.3, 0, HZ);                                // Firstbalken
	if (D) {
		for (const [ax, az, bx, bz] of [[xm, rs, xa, za], [xm, rs, xb, za], [xm, re, xa, zc], [xm, re, xb, zc]]) { const L = Math.hypot(bx - ax, bz - az), dy = f - e; sam.box('balken', (ax + bx) / 2, (e + f) / 2 + 0.04, (az + bz) / 2, 0.2, 0.2, Math.hypot(L, dy) + 0.2, Math.atan2(bx - ax, bz - az), HZ, Math.atan2(dy, L)); }
		// Traufbohle rundum
		sam.box('balken', xm, e + 0.05, za, xb - xa, 0.22, 0.2, 0, HZ); sam.box('balken', xm, e + 0.05, zc, xb - xa, 0.22, 0.2, 0, HZ);
		sam.box('balken', xa, e + 0.05, (za + zc) / 2, 0.2, 0.22, zc - za, 0, HZ); sam.box('balken', xb, e + 0.05, (za + zc) / 2, 0.2, 0.22, zc - za, 0, HZ);
		// Fahnenstangen an den Vorderecken (Foto: waagerechte Hölzer mit Zierende)
		for (const s of [-1, 1]) { const px = xm + s * (xb - xm - 0.1); sam.box('balken', px + s * 0.8, e - 0.2, za - 0.35, 2.0, 0.14, 0.14, 0.0, HZ, 0, s * 0.0); sam.kugel('gold', px + s * 1.85, e - 0.2, za - 0.35, 0.14, 6, 0xffffff); }
	}
}
function gauben(sam, y0, klein, D) {
	const { x0, x1, zf } = RH, xm = (x0 + x1) / 2, e = V.traufe + y0, f = V.first + y0, rs = zf + 4.6;
	// Gaube vorn (Mitte, kleines Fenster)
	const yd = e + 1.7 * (f - e) / (rs - zf + 0.95);
	gaube(new Frame(sam, xm, yd - 0.6, zf - 0.95 + 1.7, 0, -1, klein), 0, 0, 1.0, 1.9, { wand: 0x3d414b, tiefe: 1.2, lit: 0.6 });
	// Seitengauben, je 3 pro Seite (30 % der Dachhöhe über der Traufe)
	for (const s of [-1, 1]) for (const zz of [zf + 8.2, zf + 12.5, zf + 16.8]) { const xE = s < 0 ? x0 - 0.95 : x1 + 0.95, fr = 0.3, yy = e + fr * (f - e), xx = xE + (xm - xE) * fr; gaube(new Frame(sam, xx, yy - 0.6, zz, s, 0, klein), 0, 0, 0.9, 1.7, { wand: 0xe0d2ac, tiefe: 1.2, lit: hash(zz, s) < 0.5 ? 0.7 : 0 }); }
}
// Zifferblatt-Gaube + Dachreiter
function uhrUndReiter(sam, y0, klein, D) {
	const { zf, xc } = RH, xm = (RH.x0 + RH.x1) / 2, e = V.traufe + y0, f = V.first + y0, rs = zf + 4.6;
	const wz = zf - 0.95 + 3.0, yb = e + (3.0) * (f - e) / (rs - zf + 0.95);                // Stirnwand der Uhrgaube
	const Fu = new Frame(sam, xm, yb - 0.5, wz, 0, -1, klein);
	Fu.box('schiefer', -1.15, 1.15, 0, 3.0, -1.4, 0.0, 0x77797f); Fu.quad('schiefer', -1.15, 1.15, 0, 3.0, 0.02, 0xffffff, [[0, 0], [2.3, 0], [2.3, 3], [0, 3]]);
	Fu.box('balken', -1.2, -1.1, 0, 3.0, 0.0, 0.1, HZ); Fu.box('balken', 1.1, 1.2, 0, 3.0, 0.0, 0.1, HZ); Fu.box('balken', -1.2, 1.2, 2.9, 3.05, 0.0, 0.12, HZ);
	Fu.scheibe('gold', 0, 1.55, 0.03, 0.98, 0.07, 0xffffff, 28); Fu.scheibe('farbe', 0, 1.55, 0.09, 0.86, 0.04, 0x2a8f96, 28); Fu.scheibe('farbe', 0, 1.55, 0.12, 0.8, 0.02, 0xefeadb, 28);
	if (D) { for (let h = 0; h < 12; h++) { const a = h * PI / 6, r1 = 0.7, r2 = 0.76; Fu.strebe('eisen', Math.sin(a) * r1, 1.55 + Math.cos(a) * r1, Math.sin(a) * r2, 1.55 + Math.cos(a) * r2, h % 3 ? 0.03 : 0.06, 0.03, 0.14); }
		// Uhrzeit aus der Spielzeit der Maschine (für alle gleich): Zeiger zeigen die echte Ortszeit
		Fu.userHand = true; const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, hh = (d.getHours() % 12) + m / 60;
		Fu.strebe('eisen', 0, 1.55, Math.sin(hh * PI / 6) * 0.42, 1.55 + Math.cos(hh * PI / 6) * 0.42, 0.07, 0.03, 0.15); Fu.strebe('eisen', 0, 1.55, Math.sin(m * PI / 30) * 0.66, 1.55 + Math.cos(m * PI / 30) * 0.66, 0.045, 0.03, 0.17);
		Fu.scheibe('gold', 0, 1.55, 0.18, 0.06, 0.04, 0xffffff, 8); }
	// Satteldach über der Uhr
	const hw = 1.4; for (const s of [-1, 1]) { const c = Fu.P(s * hw / 2, 3.0 + 0.5, -0.5); sam.box('schiefer', c[0], c[1], c[2], Math.hypot(hw, 1.0), 0.1, 2.2, Fu.ry, 0xffffff, 0, -s * Math.atan2(1.0, hw)); }
	Fu.poly('schiefer', [[-1.2, 3.0], [1.2, 3.0], [0, 3.9]], 0.04, 0xffffff);
	// Dachreiter (LoD2 bei x 5280.9, z 14787.9)
	const cx = 5280.9, cz = 14787.9, y = y0 + V.first - 1.5, ry = PI / 8;
	sam.cyl('schiefer', cx, y, cz, 1.15, 0.95, 3.2, 8, 0xffffff, false, ry); sam.cyl('stein', cx, y + 3.2, cz, 1.12, 1.12, 0.14, 8, 0xe2dccb, false, ry);
	sam.cyl('eisen', cx, y + 3.34, cz, 0.8, 0.8, 1.25, 8, 0xffffff, false, ry);                                              // dunkle Öffnungen
	for (let k = 0; k < 8; k++) { const a = k * PI / 4 + ry, px = cx + Math.sin(a) * 0.84, pz = cz + Math.cos(a) * 0.84; sam.box('putz', px, y + 3.34 + 0.65, pz, 0.14, 1.3, 0.14, a, 0xefe6cc); }
	sam.cyl('stein', cx, y + 4.58, cz, 1.0, 1.0, 0.14, 8, 0xe2dccb, false, ry);
	sam.cyl('kupfer', cx, y + 4.72, cz, 1.05, 1.15, 0.28, 8, 0xffffff, false, ry); sam.cyl('kupfer', cx, y + 5.0, cz, 1.15, 0.7, 0.9, 8, 0xffffff, false, ry); sam.cyl('kupfer', cx, y + 5.9, cz, 0.7, 0.16, 0.85, 8, 0xffffff, false, ry);
	sam.kugel('gold', cx, y + 6.9, cz, 0.2, 10, 0xffffff); sam.cyl('gold', cx, y + 7.0, cz, 0.035, 0.0, 1.2, 6, 0xffffff);
}

// ---------- Seiten und Rückwand des Haupthauses ----------
function seite(sam, F, L, y0, D, klein, name) {
	F.quad('stein', 0, L, -1.6, 1.0, 0.02, 0xcfc3a3, [[0, -1.6], [L, -1.6], [L, 1.0], [0, 1.0]]); F.quad('putz', 0, L, 1.0, V.belt, 0, CREME);
	if (D) { const n = Math.floor(L / 3.0); for (let i = 0; i < n; i++) { const u = (i + 0.5) * L / n; for (const v of [2.0, 5.2]) fenster(F, u, v, 0.95, 1.55, { rahmen: 0xece6d6, sprossen: [2, 3], lit: hash(name === 'w' ? 1 : 2, i, v) < 0.5 ? 0.8 : 0, bank: 0xcfc5a8 }); } }
	F.box('balken', -0.1, L + 0.1, V.belt, V.belt + 0.4, 0, 0.55, HZ);
	if (D) { const n = Math.floor(L / 1.1); for (let i = 0; i < n; i++) { const u = (i + 0.5) * L / n; F.box('balken', u - 0.1, u + 0.1, V.belt - 0.6, V.belt, 0, 0.3, HZ2); F.klotz('farbe', u, V.belt - 0.32, 0.3, 0.11, 0.3, 0.09, FIG[(i * 3) % FIG.length]); } }
	const F1 = vor(F, 0.5), F2 = vor(F, 0.9);
	fachwerk(F1, 0, L, V.belt + 0.4, 12.9, { holz: HZ, gefach: LACHS, muster: 'leer', abst: 1.5, tw: 0.14 });
	fachwerk(F2, 0, L, 12.9, V.traufe, { holz: HZ, gefach: LACHS, muster: 'leer', abst: 1.5, tw: 0.14 });
	if (D) { const n = Math.floor(L / 2.5); for (let i = 0; i < n; i++) { const u = (i + 0.5) * L / n; fenster(F1, u, 10.9, 0.9, 1.5, { sprossen: [2, 3], lit: hash(i, 11, name.length) < 0.5 ? 0.8 : 0, tiefe: 0.1, kasten: i % 2 ? 0xcf2a30 : false }); fenster(F2, u, 13.6, 0.8, 1.3, { sprossen: [2, 2], lit: hash(i, 12, name.length) < 0.4 ? 0.8 : 0, tiefe: 0.08, bank: false }); } }
	F1.box('balken', -0.1, L + 0.1, 12.55, 12.9, 0, 0.45, HZ);
}

// ---------- Rathaus als Ganzes ----------
export function baueRathaus(sam, y0, o = {}) {
	const D = o.detail !== false, klein = !!o.klein, { x0, x1, zf, zb, xc } = RH;
	const F = new Frame(sam, xc, y0, zf, 0, -1, klein);
	hauptFront(sam, F, y0, D, klein);
	if (D) treppe(sam, F, y0, o.hy, D, klein);
	erker(sam, F, -3.9, y0, D, klein); erker(sam, F, 3.9, y0, D, klein);
	seite(sam, new Frame(sam, x0, y0, zf, -1, 0, klein), zb - zf, y0, D, klein, 'w');
	seite(sam, new Frame(sam, x1, y0, zb, 1, 0, klein), zb - zf, y0, D, klein, 'o');
	seite(sam, new Frame(sam, x0, y0, zb, 0, 1, klein), x1 - x0, y0, D, klein, 'h');
	dach(sam, y0, D); if (D) gauben(sam, y0, klein, D); uhrUndReiter(sam, y0, klein, D);
	if (D) { for (const s of [-1, 1]) laterne(sam, xc - s * 7.9, y0, zf - 2.0, 3.6, 0); }
}

// ---------- Anbauten (West/Süd, Ost) aus LoD2 ----------
function lodDaecher(sam, b, y0, D, klein) {
	for (const d of b.d) {
		const P = []; for (let i = 0; i < d.length; i += 3) P.push([d[i], d[i + 1], d[i + 2]]); if (P.length < 3) continue;
		const n = newell(P); if (Math.abs(n[1]) < 0.15) continue; ebene(sam, 'schiefer', P);
	}
}
export function baueAnbau(sam, b, hy, o = {}) {
	const D = o.detail !== false, klein = !!o.klein, g = b.g;
	const zon = [{ h: 0.9, mat: 'stein', farbe: 0xcfc3a3 }, { h: 5.4, mat: 'putz', farbe: 0xe8dcae }, { h: 99, mat: 'gefach', farbe: 0xe6d7ae, schwelle: true, fach: { holz: HZ, abst: 1.5, muster: D ? 'k' : 'leer' } }];
	const fenst = D ? { reihen: [{ v: 2.2, h: 1.55, b: 0.95 }, { v: 6.5, h: 1.4, b: 0.9, kasten: true }], abst: 2.6, rand: 1.2, o: { sprossen: [2, 3], bank: 0xcfc5a8 }, licht: 0.5 } : null;
	for (const w of b.w) { const P = []; for (let i = 0; i < w.length; i += 3) P.push([w[i], w[i + 1], w[i + 2]]); lodWand(sam, P, b.f, { basis: g, zonen: zon, kragen: D ? [5.4] : null, fenster: fenst, holz: HZ, klein }); }
	lodDaecher(sam, b, g, D, klein);
}
