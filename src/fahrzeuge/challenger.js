// Challenger Scat Pack Shaker mit Schiebedach (28.12.2026, Wunsch: „kannst du im spiel bitte einen dodge challenger scat pack shaker mit schiebedach
// einbauen … mit realistischem fahrverhalten“). Form und Farben nach Fotos, alles im Code gebaut (kein fremdes Modell).
// Schriftzüge stehen in neutraler Schrift da, das Bienen-Zeichen und das Markenzeichen sind nicht nachgebildet (öffentliches Spiel, siehe embleme.js).
// Datenblatt (Herstellerblatt 2020, Challenger R/T Scat Pack Widebody, Handschaltung): 5.017 × 1.990 mm, Radstand 2.946 mm, 1.954 kg,
// 6,4-l-V8, 485 hp (492 PS, 362 kW) bei 6.100/min, 475 lb-ft (644 Nm) bei 4.100/min, Begrenzer 6.400/min, Gänge 2,97 · 2,10 · 1,46 · 1,00 · 0,74 · 0,50,
// Achse 3,90 mit Sperre, Reifen 305/35 ZR 20 (731 Umdrehungen je Meile), cw 0,398 × 2,5 m².
// Übertragen: Höhe 1.461 mm (Blatt nennt sie nur beim Hellcat Widebody), 55 % vorn (Blatt nennt sie nur beim schmalen Scat Pack).
// Geschätzt: Höchsttempo (aus Leistung und Luftwiderstand gerechnet), Verlauf des Drehmoments, Haftwert der Reifen, vorderer Überhang.
// Art-Nummer 25 (main.js, CHALLENGER_ART): hinten angefügt.
import * as THREE from 'three';
import { FARBE as F, Sammler, baueKarosserie, spiegelMaterial } from './karosserie.js';
import { Auto, kennzeichen, LICHT_AUS } from '../autos.js';
import { COCKPIT } from './challenger_cockpit.js';

const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
const L = 5.017, B = 1.99, RADSTAND = 2.946, VORN = 0.95, HINTEN = VORN + RADSTAND;
const DACH = [2.5, 2.92];                       // Öffnung des Schiebedachs (s)
const HUTZE = { s0: 1.1, s1: 1.6, b: 0.235 };   // Shaker-Hutze: Vorderkante, Ende, halbe Breite

// ---------- Hilfen auf der Hülle ----------
// Höhe der Oberseite (Haube, Dach) an der Stelle x, s – aus dem Querschnitt
function hoehe(ring, x, s) {
	const r = ring(s); x = Math.abs(x);
	for (let j = 12; j > 6; j--) if (x >= r[j][0] - 1e-9 && x <= r[j - 1][0]) return r[j][1] + (r[j - 1][1] - r[j][1]) * (x - r[j][0]) / Math.max(1e-6, r[j - 1][0] - r[j][0]);
	return r[7][1];
}
// Halbe Breite der Flanke in Höhe y
function flanke(ring, y, s) {
	const r = ring(s);
	for (let j = 2; j < 8; j++) if (y >= r[j][1] && y <= r[j + 1][1]) return r[j][0] + (r[j + 1][0] - r[j][0]) * (y - r[j][1]) / Math.max(1e-6, r[j + 1][1] - r[j][1]);
	return y < r[2][1] ? r[4][0] : r[7][0];
}
// Fläche aus einem Punktgitter mit geglätteten Normalen; aussen(p) = grobe Richtung nach außen
function haut(S, G, aussen, spiegeln = false, hart = false) {
	const kreuz = (a, b, c, d) => { const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
	const norm = (n, r) => { const l = Math.hypot(...n) || 1, f = (n[0] * r[0] + n[1] * r[1] + n[2] * r[2] < 0 ? -1 : 1) / l; return [n[0] * f, n[1] * f, n[2] * f]; };
	const I = G.length, J = G[0].length, N = G.map((z, i) => z.map((p, j) => {
		const a = G[Math.max(0, i - 1)][j], c = G[Math.min(I - 1, i + 1)][j], b = z[Math.max(0, j - 1)], d = z[Math.min(J - 1, j + 1)];
		return norm(kreuz(a, b, c, d), aussen(p, j));
	}));
	for (let i = 0; i < I - 1; i++) for (let j = 0; j < J - 1; j++) {
		const p = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]];
		if (hart) S.platt(...p, aussen(p[0], j), spiegeln); else S.flaeche(...p, N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1], spiegeln);
	}
}
// Aufgesetzter Rahmen um ein abgerundetes Rechteck vorn oder hinten: Der dunkle Schacht darin wirkt dadurch zurückgesetzt
function rahmen(k, S, b, y0, y1, r, hinten, dick, hoch) {
	const P = [], v = hinten ? -1 : 1;
	const bogen = (cx, cy, w0) => { for (let i = 0; i <= 5; i++) { const w = w0 + i / 5 * Math.PI / 2; P.push([cx + r * Math.cos(w), cy + r * Math.sin(w), Math.cos(w), Math.sin(w)]); } };
	const gerade = (a, c, n) => { for (let i = 1; i < n; i++) P.push([a[0] + (c[0] - a[0]) * i / n, a[1] + (c[1] - a[1]) * i / n, a[2], a[3]]); };
	bogen(b - r, y1 - r, 0); gerade([b - r, y1, 0, 1], [-b + r, y1], 18); bogen(-b + r, y1 - r, Math.PI / 2); bogen(-b + r, y0 + r, Math.PI); gerade([-b + r, y0, 0, -1], [b - r, y0], 18); bogen(b - r, y0 + r, Math.PI * 1.5); P.push(P[0]);
	const G = P.map(([x, y, nx, ny]) => [[0, 0.001], [0.35, hoch], [0.8, hoch], [1, 0.002]].map(([t, raus]) => { const t0 = k.treffer(x - nx * dick * t, y - ny * dick * t, v * (L / 2 + 1), 0, -v, raus); return t0 ? t0.p : [x, y, v * L / 2]; }));
	haut(S, G, () => [0, 0, v]);
}
// Stück der Oberseite einfärben: Zeilen [[s, x0, x1], …], raus = Abstand über dem Blech
function decke(k, mat, farbe, zeilen, raus, n = 6, spiegeln = false) {
	haut(k.sam[mat].farbe(farbe), zeilen.map(([s, x0, x1]) => Array.from({ length: n + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / n; return [x, hoehe(k.ring, x, s) + raus, k.Z(s)]; })), () => [0, 1, 0], spiegeln);
}

// ---------- Verbreiterte Radläufe in Wagenfarbe ----------
function radlaeufe(k) {
	for (const a of k.achsen) {
		const Ra = k.Ra, Y = k.M.radR, G = [], unten = a < 2 ? 0.2 : 0.23;
		const spalte = (s, y, ns, ny) => G.push([[-0.012, 0.8], [-0.012, 0.985], [0.012, 0.995], [0.068, 0.995], [0.1, 0.978], [0.125, null]].map(([r, x]) => {
			const ss = s + ns * r, yy = y + ny * r; return [x ?? flanke(k.ring, yy, ss) + 0.001, yy, k.Z(ss)];
		}));
		spalte(a - Ra, unten, -1, 0); spalte(a - Ra, (unten + Y) / 2, -1, 0);
		for (let i = 0; i <= 18; i++) { const w = Math.PI * i / 18; spalte(a - Ra * Math.cos(w), Y + Ra * Math.sin(w), -Math.cos(w), Math.sin(w)); }
		spalte(a + Ra, (unten + Y) / 2, 1, 0); spalte(a + Ra, unten, 1, 0);
		haut(k.sam.lack, G.map(z => z.slice(1)), () => [1, 0.2, 0], true);
		haut(k.sam.trim.farbe(0x08090a), G.map(z => z.slice(0, 2)), p => { const y = k.M.radR - p[1], z = k.Z(a) - p[2]; return [0, y, z]; }, true); // Innenseite des Radlaufs, dunkel
	}
}
// Tiefe schwarze Frontlippe: folgt dem Bug, steht vor, die Ecken ziehen sich hoch
function lippe(k) {
	const G = [];
	for (const x of [0, 0.25, 0.5, 0.7, 0.8, 0.87]) {
		const t = k.treffer(x, 0.27, L / 2 + 1, 0, -1, 0); if (!t || t.p[2] < L / 2 - 0.34) continue; const z = t.p[2], h = 0.05 * Math.max(0, (x - 0.8) / 0.135) ** 2;
		G.push([[x, 0.215, z + 0.002], [x * 1.01, 0.182 + h, z + 0.035], [x * 1.02, 0.172 + h, z + 0.075], [x * 1.02, 0.15 + h, z + 0.075], [x, 0.14 + h * 0.4, z - 0.12]]);
	}
	for (const [s, h] of [[0.3, 0.05], [0.42, 0.07], [0.53, 0.05]]) { const x = flanke(k.ring, 0.24, s) + 0.002; G.push([[x, 0.3, k.Z(s)], [x + 0.03, 0.2 + h, k.Z(s)], [x + 0.045, 0.19 + h, k.Z(s)], [x + 0.045, 0.165 + h, k.Z(s)], [x - 0.1, 0.15, k.Z(s)]]); }
	haut(k.sam.trim.farbe(0x131416), G, (p, j) => j < 2 ? [0.1, 1, 0.4] : j < 3 ? [0.3, 0, 1] : [0, -1, 0], true, true);
}
// Schwarzer Heckspoiler (Bürzel) über die ganze Breite der Klappe
function buerzel(k) {
	const G = [];
	for (let i = 0; i <= 12; i++) {
		const x = 0.86 * i / 12, e = Math.max(0, (i - 9) / 3) ** 2, s0 = L - 0.33 + 0.05 * e, s1 = L - 0.035 - 0.06 * e, y0 = hoehe(k.ring, x, s0), y1 = Math.min(hoehe(k.ring, x, s1), y0), h = 0.055 * (1 - 0.75 * e);
		G.push([[x, y0 - 0.002, k.Z(s0)], [x, y0 + h * 0.55, k.Z(s0 + 0.15)], [x, y0 + h, k.Z(s1 - 0.01)], [x, y0 + h - 0.045 * (1 - 0.6 * e), k.Z(s1 + 0.023)], [x, y1 - 0.02, k.Z(s1 - 0.01)]]);
	}
	haut(k.sam.trim.farbe(0x0c0d0e), G, (p, j) => j < 2 ? [0, 1, 0.2] : [0, 0.1, -1], true, true);
	const z = G[12]; k.sam.trim.platt(z[0], z[1], z[2], z[4], [1, 0, 0], true);
}

// ---------- Hutze (Shaker): eigenes Netz, weil sie mit dem Motor wackelt ----------
// Ursprung = Kurbelwelle unter der Haube: Dort dreht sie sich beim Gasstoß
const DREHPUNKT = 0.62;
function hutzeGeo(ring) {
	const S = new Sammler(), Z = s => L / 2 - s, p = (x, y, s) => [x, y - DREHPUNKT, Z(s)];
	const schnitt = [[HUTZE.s0, 1, 0.078], [HUTZE.s0 + 0.06, 1.02, 0.088], [HUTZE.s0 + 0.2, 1, 0.082], [HUTZE.s0 + 0.36, 0.93, 0.055], [HUTZE.s1, 0.8, 0.018]];
	const G = schnitt.map(([s, w, h]) => { const b = HUTZE.b * w, y = hoehe(ring, 0, s); return [[b + 0.035, y - 0.03, s], [b, y + h * 0.45, s], [b - 0.03, y + h * 0.9, s], [b * 0.5, y + h, s], [0, y + h * 1.02, s]].map(q => p(...q)); });
	haut(S.farbe(0x101113), G, (q, j) => j < 2 ? [1, 0.6, 0] : [0, 1, 0], true);
	// Front: Rahmen, zwei Öffnungen mit Gitter, Steg in der Mitte
	const y = hoehe(ring, 0, HUTZE.s0), s = HUTZE.s0, v = -0.003;
	S.farbe(0x141517).platt(p(HUTZE.b + 0.035, y - 0.03, s), p(-HUTZE.b - 0.035, y - 0.03, s), p(-HUTZE.b + 0.03, y + 0.07, s), p(HUTZE.b - 0.03, y + 0.07, s), [0, 0, 1]);
	S.platt(p(HUTZE.b - 0.03, y + 0.07, s), p(-HUTZE.b + 0.03, y + 0.07, s), p(-HUTZE.b * 0.5, y + 0.079, s), p(HUTZE.b * 0.5, y + 0.079, s), [0, 0, 1]);
	S.farbe(0x020203).platt(p(0.012, y + 0.006, s + v), p(HUTZE.b - 0.008, y + 0.006, s + v), p(HUTZE.b - 0.04, y + 0.062, s + v), p(0.016, y + 0.066, s + v), [0, 0, 1], true);
	S.farbe(0x24262a);
	for (let i = 1; i < 4; i++) { const h = y + 0.006 + i * 0.0145, b = HUTZE.b - 0.008 - i * 0.008; S.platt(p(0.014, h, s - 0.005), p(b, h, s - 0.005), p(b, h + 0.003, s - 0.005), p(0.014, h + 0.003, s - 0.005), [0, 0, 1], true); }
	for (let i = 1; i < 7; i++) { const x = 0.014 + i * 0.03; S.platt(p(x, y + 0.008, s - 0.005), p(x + 0.003, y + 0.008, s - 0.005), p(x + 0.002, y + 0.062, s - 0.005), p(x - 0.001, y + 0.062, s - 0.005), [0, 0, 1], true); }
	return S;
}

// ---------- Karosserie ----------
function fuge(k, punkte, mitte = false) {
	const p = [punkte[0]];
	for (let i = 1; i < punkte.length; i++) { const a = punkte[i - 1], b = punkte[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.09)); for (let q = 1; q <= n; q++) p.push([a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n]); }
	k.strich('trim', 0x050506, p, 0.009, { versatz: 0.005, mitte });
}
let SCHRIFT = null; // Lage der Schriftzüge auf der Hülle, wird beim Bauen gefüllt
const MODELL = {
	name: 'challenger', tueren: 2, L, B, H: 1.461, radstand: RADSTAND, vorn: VORN, radR: 0.355, spur: 0.834, reifenBreite: 0.305, radluft: 0.05, einzug: 0.7, woelbung: 0.045,
	felge: { typ: 'doppel', n: 5, zoll: 20, farbe: 0x17181a, bett: 0x0b0c0d, tief: 0.045, rand: 0x1d1e20 },
	oben: [[0, .795], [.015, .822], [.05, .842], [.12, .856], [.4, .884], [.95, .93], [1.4, .962], [1.72, .985], [2.05, 1.18], [2.4, 1.372], [2.55, 1.418], [2.8, 1.452], [3.0, 1.461], [3.2, 1.452], [3.42, 1.415], [3.65, 1.33], [3.9, 1.205], [4.12, 1.1], [4.25, 1.085], [4.6, 1.08], [4.9, 1.072], [4.97, 1.066], [5.0, 1.052], [5.017, 1.03]],
	schulter: [[0, .765], [.015, .79], [.05, .812], [.12, .83], [.4, .856], [.95, .9], [1.4, .922], [1.75, .938], [2.4, .95], [3.0, .958], [3.25, .985], [3.5, 1.018], [3.9, 1.035], [4.4, 1.03], [4.8, 1.022], [4.95, 1.016], [5.0, 1.002], [5.017, .985]],
	unten: [[0, .25], [.03, .2], [.15, .17], [.5, .16], [1.4, .15], [3.4, .15], [4.3, .2], [4.7, .235], [4.95, .27], [5.0, .3], [5.017, .33]],
	breite: [[0, .855], [.015, .885], [.05, .908], [.12, .925], [.25, .936], [.5, .947], [.95, .955], [1.6, .952], [2.4, .944], [3.1, .95], [3.9, .96], [4.4, .952], [4.75, .935], [4.92, .92], [4.985, .9], [5.017, .87]],
	frontscheibe: [1.72, 2.4], heckscheibe: [3.42, 4.12], band: [1.74, 4.1], schiebedach: DACH, cockpit: COCKPIT,
	fenster: [
		{ u: [[1.86, .05], [2.98, .05]], o: [[1.86, .05], [2.36, .87], [2.98, .93]] },
		{ u: [[3.06, .05], [3.2, .1], [3.54, .52]], o: [[3.06, .93], [3.32, .9], [3.54, .52]] },
	],
	saeulen: [[2.98, 3.06]], fensterChrom: { rundum: true, farbe: 0x0a0b0c },
	spiegel: { s: 1.94, y: .985 }, sitzVorn: 2.72, sitzHinten: 3.42, sitzY: 0.42, lenkradTief: 0.03, innenEnde: 4.05, bremslicht: { s: 3.5, y: 1.375, b: .26 },
	details(k) {
		if (!k.grob) SCHRIFT = []; // der grobe Lauf (Fernmodell) kommt danach und darf die Liste nicht leeren
		// Front: breiter schwarzer Grillschacht in lackiertem Rahmen, vier runde Scheinwerfer, breiter unterer Einlass mit zwei Seiten
		const wand = x => ({ x, y0: .572, y1: .755 });
		k.fleck('trim', 0x060607, [{ x: -.865, y0: .61, y1: .72 }, wand(-.835), wand(.835), { x: .865, y0: .61, y1: .72 }], { mitte: true, teil: 14, reihen: 3 });
		rahmen(k, k.sam.lack, .885, .55, .778, .06, false, .034, .03);
		k.kreis('lichtV', 0xffffff, { x: .735, y: .664, r: .066 }, { versatz: .0165 }); k.kreis('trim', 0x0d0e10, { x: .735, y: .664, r: .058 }, { versatz: .0195 }); k.kreis('trim', 0x33363a, { x: .735, y: .664, r: .042 }, { versatz: .022 }); k.kreis('lichtV', 0xffffff, { x: .735, y: .664, r: .034 }, { versatz: .025 });
		k.kreis('lichtV', 0xffffff, { x: .555, y: .664, r: .07 }, { versatz: .0165 }); k.kreis('trim', 0x040405, { x: .555, y: .664, r: .056 }, { versatz: .021 }); // innen: heller Ring, offene Mitte (Luftführung)
		k.fleck('trim', 0x070708, [{ x: -.63, y0: .37, y1: .425 }, { x: -.55, y0: .24, y1: .43 }, { x: .55, y0: .24, y1: .43 }, { x: .63, y0: .37, y1: .425 }], { mitte: true, teil: 10, reihen: 3 });
		k.fleck('trim', 0x070708, [{ x: .65, y0: .3, y1: .33 }, { x: .69, y0: .25, y1: .42 }, { x: .81, y0: .27, y1: .425 }, { x: .845, y0: .33, y1: .41 }], { teil: 3, reihen: 3 });
		lippe(k); radlaeufe(k);
		k.kennzeichen(.485, .455);
		// Heck: schwarzes Band im Rahmen, zwei rote Leuchtenrahmen mit hellem Kern, Reflektoren, dunkle Schürze, Endrohre
		k.fleck('trim', 0x050506, [{ x: -.885, y0: .765, y1: .945 }, { x: -.85, y0: .74, y1: .97 }, { x: .85, y0: .74, y1: .97 }, { x: .885, y0: .765, y1: .945 }], { mitte: true, hinten: true, teil: 14, reihen: 3 });
		rahmen(k, k.sam.lack, .905, .72, .99, .055, true, .03, .024);
		k.fleck('lichtH', 0xffffff, [{ x: .2, y0: .83, y1: .89 }, { x: .222, y0: .803, y1: .917 }, { x: .83, y0: .803, y1: .917 }, { x: .855, y0: .83, y1: .89 }], { hinten: true, teil: 8, reihen: 2, versatz: .0125 });
		k.fleck('trim', 0x2a1214, [{ x: .226, y0: .829, y1: .893 }, { x: .826, y0: .829, y1: .893 }], { hinten: true, teil: 7, reihen: 1, versatz: .0165 });
		k.fleck('trim', 0xa9a4a5, [{ x: .234, y0: .857, y1: .888 }, { x: .818, y0: .857, y1: .888 }], { hinten: true, teil: 7, reihen: 1, versatz: .0195 });
		k.fleck('trim', 0x050506, [{ x: .528, y0: .8, y1: .92 }, { x: .536, y0: .8, y1: .92 }], { hinten: true, teil: 1, reihen: 1, versatz: .0225 }); // Fuge der Heckklappe
		k.fleck('trim', F.rotdunkel, [{ x: .5, y0: .345, y1: .378 }, { x: .76, y0: .345, y1: .378 }], { hinten: true, teil: 3 });
		k.fleck('trim', 0x111214, [{ x: -.82, y0: .335, y1: .4 }, { x: -.4, y0: .335, y1: .375 }, { x: .4, y0: .335, y1: .375 }, { x: .82, y0: .335, y1: .4 }], { mitte: true, hinten: true, teil: 6, reihen: 1, versatz: .006 });
		k.kasten('trim', 0x101113, [1.62, .13, .3], [0, .3, L - .162], { rx: .1 });
		k.kasten('chrom', 0x54575c, [.27, .07, .3], [.6, .272, L - .135]); k.kasten('trim', 0x020202, [.25, .05, .01], [.6, .272, L + .0165]); k.kasten('chrom', 0x54575c, [.01, .054, .012], [.6, .272, L + .018]);
		buerzel(k);
		// Haube: dunkle Aussparung um die Hutze
		decke(k, 'trim', 0x060607, [[.985, 0, .2], [1.03, 0, .285], [1.3, 0, .3], [1.55, 0, .285], [1.655, 0, .2]], .0045, 6, true);
		// Seite: Türfuge, schwarzer Griffeinsatz, runder Tankdeckel links, orange Marke vorn, rote hinten, Schweller
		fuge(k, [[1.56, .92], [1.545, .8], [1.55, .5], [1.6, .28], [1.68, .17]]); fuge(k, [[3.0, .955], [3.01, .6], [2.98, .35], [2.93, .16]]); fuge(k, [[4.74, 1.01], [4.72, .82], [4.64, .74], [4.42, .72]]);
		k.fleck('trim', 0x060607, [{ s: 2.72, y0: .845, y1: .885 }, { s: 2.9, y0: .85, y1: .89 }], { teil: 2, reihen: 1, versatz: .006 }); k.kasten('lack', 0xffffff, [.018, .02, .15], [k.ring(2.8)[5][0] + .006, .872, 2.81]);
		k.kreis('trim', 0x1b1c1e, { s: HINTEN - .04, y: .957, r: .07 }, { mitte: true, versatz: .012, n: 14 }); k.kreis('trim', 0x060607, { s: HINTEN - .04, y: .957, r: .05 }, { mitte: true, versatz: .017, n: 12 });
		k.fleck('trim', F.orange, [{ s: .27, y0: .475, y1: .508 }, { s: .42, y0: .47, y1: .503 }], { versatz: .008, teil: 2, reihen: 1 });
		k.fleck('trim', 0x9c1214, [{ s: HINTEN + .57, y0: .6, y1: .632 }, { s: HINTEN + .8, y0: .605, y1: .637 }], { versatz: .008, teil: 3, reihen: 1 });
		k.fleck('trim', 0x101113, [{ s: 1.5, y0: .155, y1: .215 }, { s: 3.35, y0: .155, y1: .215 }], { teil: 8, reihen: 1 });
		k.flosse(3.3);
		if (k.grob) return;
		// Lage der Schriftzüge: Mitte, nach rechts (vom Betrachter), Breite, Höhe, Feld im Schriftbild
		const vorn = k.treffer(-.27, .672, L / 2 + 1, 0, -1, .02), heck = k.treffer(0, .86, -L / 2 - 1, 0, 1, .014), marke = k.treffer(B / 2 + 1, .74, k.Z(1.5), -1, 0, .022);
		if (vorn) SCHRIFT.push({ p: vorn.p, r: [1, 0, 0], b: .27, h: .0675, feld: 0 });
		if (heck) SCHRIFT.push({ p: heck.p, r: [-1, 0, 0], b: .36, h: .045, feld: 1 });
		if (marke) SCHRIFT.push({ p: marke.p, r: [0, 0, -1], b: .1, h: .025, feld: 3 }, { p: [-marke.p[0], marke.p[1], marke.p[2]], r: [0, 0, 1], b: .1, h: .025, feld: 3 });
		SCHRIFT.push({ p: [-.6, hoehe(k.ring, .6, L - .33) + .034, k.Z(L - .0265)], r: [-1, 0, 0], b: .2, h: .025, feld: 2, hoch: [0, 1, 0.73] });
	},
	fein(k) {
		// Waben im Grill und im unteren Einlass, Reifen um die Scheinwerfer
		const gitter = (x0, x1, y0, y1, d, v) => {
			for (let j = 1; j * d < y1 - y0; j++) k.strich('trim', 0x1d1f22, Array.from({ length: 9 }, (_, i) => [x0 + (x1 - x0) * i / 8, y0 + j * d]), .0035, { typ: 'x', mitte: true, versatz: v });
			for (let i = 0; x0 + (i + .5) * d * 1.9 < x1; i++) { const x = x0 + (i + .5) * d * 1.9; k.strich('trim', 0x1d1f22, [[x, y0 + .004], [x, y1 - .004]], .0035, { typ: 'x', mitte: true, versatz: v }); }
		};
		gitter(-.45, .45, .59, .745, .026, .011); gitter(-.54, .54, .245, .42, .026, .011);
		for (const [x, r] of [[.735, .072], [.555, .078]]) { k.kreis('chrom', 0x4c5056, { x, y: .664, r }, { versatz: .0115, n: 14 }); k.kreis('trim', 0x0c0d0f, { x, y: .664, r: r - .008 }, { versatz: .0135, n: 14 }); }
		decke(k, 'trim', 0x36383c, [[.3, .55, .56], [.7, .5, .51], [1.3, .46, .469], [1.66, .45, .458]], .003, 1, true); // Kante der Haubensicke
		decke(k, 'trim', 0x050506, [[.052, 0, .84], [.06, 0, .84]], .003, 12, true); // Fuge vorn an der Haube
		k.strich('trim', 0x1c1d20, Array.from({ length: 12 }, (_, i) => [1.45 + i * .14, .795 + i * .001]), .006, { versatz: .003 }); // Lichtkante der Tür
	},
	fernTeile(k) { k.sam.trim.dazu(hutzeGeo(k.ring), 0x0f1012, (x, y, z) => [x, y + DREHPUNKT, z]); },
};

// ---------- Schriftzüge ----------
let schriftMat = null, schriftGeo = null;
function schriftBild() {
	const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
	const chrom = '#e4e7ea';
	x.fillStyle = chrom; x.font = 'italic 600 92px "Segoe Script", "Brush Script MT", "Snell Roundhand", cursive'; x.fillText('Challenger', 256, 66, 490); // Feld 0: 512 × 128
	x.font = '800 56px "Segoe UI", system-ui, sans-serif'; [...'DODGE'].forEach((b, i) => x.fillText(b, 40 + i * 108, 160));                                 // Feld 1: 512 × 64
	x.font = 'italic 800 42px "Segoe UI", system-ui, sans-serif'; x.fillStyle = '#b9bdc2'; x.fillText('SCAT PACK', 256, 224, 500);                          // Feld 2
	x.fillStyle = chrom; x.font = 'italic 800 50px "Segoe UI", system-ui, sans-serif'; x.fillText('392', 256, 288);                                          // Feld 3
	x.fillStyle = '#e01f26'; x.font = 'italic 900 58px "Segoe UI", system-ui, sans-serif'; x.fillText('392', 92, 352); x.fillStyle = chrom; x.fillText('SHAKER', 330, 352, 300); // Feld 4 (Hutze)
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const FELD = [[0, 128], [128, 192], [192, 256], [256, 320], [320, 384]];
function schilder(liste) {
	const p = [], n = [], uv = [], ix = []; let q = 0;
	for (const s of liste) {
		const r = new THREE.Vector3(...s.r), o = new THREE.Vector3(...(s.hoch || [0, 1, 0])).normalize(), nv = new THREE.Vector3().crossVectors(r, o), [y0, y1] = FELD[s.feld];
		for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
			p.push(s.p[0] + r.x * a * s.b / 2 + o.x * b * s.h / 2, s.p[1] + r.y * a * s.b / 2 + o.y * b * s.h / 2, s.p[2] + r.z * a * s.b / 2 + o.z * b * s.h / 2);
			n.push(nv.x, nv.y, nv.z); uv.push((a + 1) / 2, 1 - (b > 0 ? y0 : y1) / 512);
		}
		ix.push(q, q + 1, q + 2, q, q + 2, q + 3); q += 4;
	}
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
	return g;
}

// ---------- Schiebedach: Glas (gleitet nach hinten unter das Dach), Windabweiser, Rahmen ----------
let dachGeo = null, dachMat = null, geoHutze = null, geoHutzeSchrift = null;
function dachTeile(form) {
	const { ring, Z } = form, [a, b] = DACH, glas = new Sammler(), kante = new Sammler(), n = 5;
	const sM = (a + b) / 2, yM = ring(sM)[12][1];
	const reihe = (s, dy = 0, f = 1) => { const e = ring(s)[11], m = ring(s)[12]; return [-1, -.5, 0, .5, 1].map(u => [u * e[0] * f, m[1] + (e[1] - m[1]) * Math.abs(u) + dy, Z(s)]); };
	const G = []; for (let i = 0; i <= n; i++) G.push(reihe(a + .008 + (b - a - .016) * i / n, .0015, .985).map(p => [p[0], p[1] - yM, p[2] - Z(sM)]));
	haut(glas.farbe(0xffffff), G, () => [0, 1, 0]);
	// Rahmen: Wände vom Blech zum Himmel
	const tief = p => [p[0] * .985, p[1] - .034, p[2]], R = Array.from({ length: n + 1 }, (_, i) => reihe(a + (b - a) * i / n));
	kante.farbe(0x0b0c0d);
	for (const [r, ri] of [[R[0], [0, 0, -1]], [R[n], [0, 0, 1]]]) for (let i = 0; i < 4; i++) kante.platt(r[i], r[i + 1], tief(r[i + 1]), tief(r[i]), ri);
	for (let i = 0; i < n; i++) for (const j of [0, 4]) kante.platt(R[i][j], R[i + 1][j], tief(R[i + 1][j]), tief(R[i][j]), [j ? -1 : 1, 0, 0]);
	// Windabweiser: schmales Netz an der Vorderkante, klappt beim Öffnen hoch (Drehpunkt = Vorderkante)
	const W = new Sammler(), v = reihe(a + .012), dY = ring(a + .012)[12][1], dZ = Z(a + .012), um = z => z.map(p => [p[0], p[1] - dY, p[2] - dZ]);
	haut(W.farbe(0x0d0e0f), [v, v.map(p => [p[0] * .97, p[1] + .004, p[2] - .055])].map(um), () => [0, 1, 0]);
	haut(W, [v, v.map(p => [p[0] * .97, p[1] + .002, p[2] - .055])].map(um), () => [0, -1, 0]);
	const neig = s => Math.atan2(form.fO(s - .1) - form.fO(s + .1), .2), hinten = sM + (b - a) - .035;
	return { glas: glas.fertig(), rahmen: kante.fertig(), abweiser: W.fertig(), sM, yM, dY, dZ, neig0: neig(sM), hinten, neig1: neig(hinten) };
}

// Baut das 3D-Modell (gleiche Rückgabe wie baueAuto); dazu modell.zusatz = { gruppe, hutze, setzeDach(0…1) }
export function baueChallengerModell(spec, glanz = false) {
	const m = baueKarosserie(MODELL, { farbe: spec.farbe, metallic: true, kzMaterial: kennzeichen(spec.kz), glanz, lichtAus: LICHT_AUS }), I = m.intern, form = I.form;
	const nah = m.stufen.levels[0].object, trim = I.aufbau.trim.material, g = new THREE.Group(); g.name = 'challenger_zusatz';
	if (!dachGeo) {
		dachGeo = dachTeile(form); geoHutze = hutzeGeo(form.ring).fertig(); schriftGeo = schilder(SCHRIFT);
		const s = HUTZE.s0 + .13, y = hoehe(form.ring, 0, s) + .058 - DREHPUNKT, x = HUTZE.b - .008;
		geoHutzeSchrift = schilder([1, -1].map(v => ({ p: [v * x, y, L / 2 - s], r: [0, 0, -v], hoch: [-v * .42, 1, 0], b: .17, h: .0212, feld: 4 })));
		dachMat = spiegelMaterial(new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: .05, metalness: .6, transparent: true, opacity: .72, depthWrite: false, side: THREE.DoubleSide }), 1);
		schriftMat = spiegelMaterial(new THREE.MeshStandardMaterial({ map: schriftBild(), alphaTest: .4, roughness: .3, metalness: .35, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -30 }), .8);
	}
	const netz = (geo, mat, name, eltern = g) => { const n = new THREE.Mesh(geo, mat); n.name = name; n.userData.keinSchatten = true; eltern.add(n); return n; };
	const hutze = new THREE.Group(); hutze.position.y = DREHPUNKT; g.add(hutze);
	netz(geoHutze, trim, 'shaker', hutze); netz(geoHutzeSchrift, schriftMat, 'shaker_schrift', hutze); netz(schriftGeo, schriftMat, 'schriftzuege');
	const D = dachGeo, glas = netz(D.glas, dachMat, 'schiebedach'), ab = netz(D.abweiser, trim, 'windabweiser'); netz(D.rahmen, trim, 'dachrahmen');
	glas.renderOrder = 2; ab.position.set(0, D.dY, D.dZ);
	const setzeDach = t => { // 0 zu … 1 offen: erst senkt sich das Glas unter das Blech, dann gleitet es nach hinten
		const senk = Math.min(1, t / .2), weg = klemme((t - .15) / .85, 0, 1), f = weg * weg * (3 - 2 * weg), s = D.sM + (D.hinten - D.sM) * f;
		glas.position.set(0, (f ? form.fO(s) : D.yM) - .016 * senk, L / 2 - s); glas.rotation.x = -(D.neig1 - D.neig0) * f;
		ab.rotation.x = .62 * klemme(t * 2.5 - .3, 0, 1); ab.visible = t > .1;
	};
	setzeDach(0); nah.add(g);
	m.zusatz = { gruppe: g, hutze, glas, setzeDach };
	return m;
}

// ---------- Datenblatt ----------
const UEBER = [2.97, 2.10, 1.46, 1.00, .74, .50], ACHSE = 3.9, ROLLRADIUS = .3504, MAX = 6400, LEER = 660, NM = 644, WIRKUNG = .9;
const VMAX = 282;
const jeUmdrehung = g => UEBER[g] * ACHSE / ROLLRADIUS * 60 / (2 * Math.PI);          // Motordrehzahl je m/s im Gang g
const GAENGE = UEBER.map((_, g) => MAX / jeUmdrehung(g) / (VMAX / 3.6));                // Anteil am Höchsttempo je Gang (Ton und Anzeige bei Mitspielern)
COCKPIT.stufen = GAENGE;
const KURVE = [[600, .62], [1000, .74], [2000, .86], [3000, .94], [4100, 1], [5000, .97], [6100, .88], [6400, .84], [6600, 0]]; // Anteil vom größten Drehmoment
const moment = n => { for (let i = 1; i < KURVE.length; i++) if (n <= KURVE[i][0]) { const [a, u] = KURVE[i - 1], [b, v] = KURVE[i]; return u + (v - u) * klemme((n - a) / (b - a), 0, 1); } return 0; };
export const CHALLENGER = {
	modell: 'challenger', typ: 'coupe', farbe: 0x54565b, metallic: true, name: 'Challenger Scat Pack Shaker', kz: 'HZ O 1', antrieb: 'heck', plaetze: 4,
	// schwer = Schwerpunkt vor der Mitte zwischen Bug und Heck, so dass 55 % auf der Vorderachse liegen · viel Drehträgheit, ruhige Lenkung, der Aufbau nickt und wankt deutlich
	fahr: { zug: 6.3, griffV: 1, griffH: 1.07, rutschH: .7, driftHalt: .5, traege: 1.18, daempf: 1.3, gegenlenk: .65, fang: 1.05, driftlust: .85, lenkRate: 7.5, brems: .93, nickF: 1.55, wankF: 1.35, schwer: (L / 2 - VORN) - .45 * RADSTAND },
	technik: { motor: '6,4 l V8 HEMI, 362 kW (492 PS), Heckantrieb, 6-Gang', kw: 362, kg: 1954, vmax: VMAX, null100: 4.9, cwA: .995, gaenge: GAENGE },
	kurz: 'Heckantrieb · 492 PS · 4 Plätze · Schiebedach',
};

export class Challenger extends Auto {
	constructor(id, scene, opt = {}) {
		super(id, scene, { art: opt.art, spec: CHALLENGER, baue: baueChallengerModell, kz: opt.kz, glanz: !!opt.glanz });
		this.sitze = this.sitze.slice(0, 4); this.plaetze = this.plaetze.slice(0, 4);
		this.hatSchiebedach = true; this.dachOffen = false; this.dachT = 0;
		this.gang = 0; this.drehzahl = LEER; this.schaltT = 0; this.spin = 0;
		this.roll = 0; this.rollV = 0; this.phase = Math.random() * 9; this.vAlt = 0; this.gasG = 0; // Hutze
	}

	// ---------- Motor und Getriebe (nur das selbst gefahrene Auto) ----------
	get kurz() { return [1, 1.06, 1.12][this.tuning?.ge || 0]; } // Tuning „Getriebe“: kürzere Achse = mehr Kraft am Rad, früher am Begrenzer
	motorSchritt(dt, gas, u, hand) {
		const v = Math.max(0, u) * this.kurz, hoch = 2100 + 4150 * Math.pow(gas, 1.3); this.schaltT = Math.max(0, this.schaltT - dt);
		if (!this.schaltT) { // schaltet selbst wie die anderen Autos: unter Vollgas bei 6.250/min, sonst früh
			let g = this.gang;
			if (g < 5 && v * jeUmdrehung(g) > hoch) g++; else while (g > 0 && v * jeUmdrehung(g - 1) < hoch * .7) g--;
			if (g !== this.gang) { this.schaltT = g > this.gang ? .32 : .16; this.gang = g; }
		}
		const rad = v * jeUmdrehung(this.gang), last = this.schaltT > .1 ? 0 : gas;
		// Beim Anfahren schleift die Kupplung; drehen die Räder durch oder ist die Handbremse gezogen, dreht der Motor frei hoch
		const frei = hand ? LEER + gas * 5400 : Math.max(rad * (1 + .55 * this.spin), LEER + last * 2700 * klemme(1 - v / 9, 0, 1));
		const ziel = klemme(frei, LEER, MAX); this.drehzahl += (ziel - this.drehzahl) * (1 - Math.exp(-dt * (ziel > this.drehzahl ? 11 : 7)));
		if (gas < .05) this.spin = 0;
	}
	// Antriebskraft an den Hinterrädern je kg bei Vollgas (vor der Haftgrenze)
	motorKraft(u) {
		if (this.schaltT > .1) return 0;
		const mehr = this.fahr.leistung / this.fahrSerie.leistung, n = Math.max(2200, u * this.kurz * jeUmdrehung(this.gang));
		return NM * mehr * moment(n) * UEBER[this.gang] * ACHSE * this.kurz * WIRKUNG / ROLLRADIUS / this.fahr.masse;
	}
	// 0…1: Hinterräder drehen durch, sobald der Motor mehr drückt, als die Reifen halten
	durchdrehen(gas, u, zugF, kont) {
		const ueber = kont ? gas * this.motorKraft(Math.max(0, u)) / (this.fahr.zug * Math.max(.1, zugF)) - 1 : 0;
		this.spin += (klemme(ueber * 1.6, 0, 1) * (u > -1 ? 1 : 0) - this.spin) * .2;
		return this.spin > .03 ? Math.min(1, .42 + this.spin) : 0;
	}
	dreheRaeder(dt) {
		super.dreheRaeder(dt);
		const extra = this.handbremse ? 0 : klemme((this.schlupfH - .4) / .6, 0, 1) * klemme(1.3 - Math.abs(this.tempo) / 26, 0, 1); // durchdrehende Hinterräder (auch bei Mitspielern, aus dem gemeldeten Schlupf)
		if (extra > 0 && this.fahrer) for (const i of [2, 3]) this.modell.raeder[i].rotation.x += extra * 26 * dt;
	}

	// ---------- Schiebedach ----------
	schalteDach(an = !this.dachOffen) { this.dachOffen = !!an; return this.dachOffen; }
	packe(...a) { const l = super.packe(...a); if (this.dachOffen) l.sd = 1; return l; }
	setzeLage(l, sofort = false) { super.setzeLage(l, sofort); this.dachOffen = !!l.sd; if (sofort) { this.dachT = this.dachOffen ? 1 : 0; this.modell.zusatz.setzeDach(this.dachT); } }
	setzeTuning(roh) { const neu = super.setzeTuning(roh); if (neu && this.modell.zusatz) this.modell.zusatz.gruppe.position.y = this.modell.intern.aufbau.lack.position.y; return neu; }

	// Einmal je Bild für jedes Auto in der Welt (main.js): Dach fahren, Hutze mit dem Motor wackeln lassen
	belebe(dt) {
		const Z = this.modell.zusatz, soll = this.dachOffen ? 1 : 0;
		if (this.dachT !== soll) { this.dachT = soll > this.dachT ? Math.min(1, this.dachT + dt / 2.2) : Math.max(0, this.dachT - dt / 2.2); Z.setzeDach(this.dachT); }
		if (!this.fahrer) { if (this.roll || this.rollV) { this.roll = this.rollV = 0; Z.hutze.rotation.z = 0; Z.hutze.position.set(0, DREHPUNKT, 0); } return; }
		dt = Math.min(dt, .05); if (!(dt > 0)) return;
		const v = Math.abs(this.tempo), selbst = performance.now() - (this.fahrZeit || 0) < 300;
		let gas = selbst ? this.gasTon || 0 : klemme((v - this.vAlt) / dt / 4, 0, 1); this.vAlt = v; if (selbst && this.schaltT > .1) gas = 0;
		this.gasG += (gas - this.gasG) * Math.min(1, dt * (selbst ? 14 : 4)); this.phase += dt;
		// Das Drehmoment kippt den Motor in seinen Lagern, beim Gaswegnehmen schwingt er zurück (Feder mit Dämpfung, ca. 4 Hz)
		const n = 2, h = dt / n; for (let i = 0; i < n; i++) { this.rollV += ((this.gasG * .052 - this.roll) * 620 - this.rollV * 11) * h; this.roll += this.rollV * h; }
		const ruhe = 1 - klemme(((selbst ? this.drehzahl : LEER + v * 90) - LEER) / 1800, 0, .8), t = this.phase; // unrunder Leerlauf: Schütteln, das mit der Drehzahl feiner wird
		const w = ruhe * (.0065 * Math.sin(t * 34.6) + .0045 * Math.sin(t * 21.3 + 1) + .003 * Math.sin(t * 57 + 2));
		Z.hutze.rotation.z = this.roll + w; Z.hutze.position.set(0, DREHPUNKT + ruhe * .0012 * Math.sin(t * 41), 0);
	}
}
