// Karosserien der drei Geländewagen (29.12.2026, Wunsch: „2-3 verschiedene geländewagen … richtig SUV, einen mit gelände rädern, und einen pickup“).
// Nach Fotos der Vorbilder gebaut wie die normalen Autos (Hülle: blech.js, Bausteine: blechteile.js); Namen erfunden, Embleme abgewandelt.
//   BROCKEN  großer SUV auf Straßenrädern (Vorbild BMW X5, G05): 4,922 × 2,004 × 1,745 m, Radstand 2,975 m
//   HUYWALD  kantiger Geländewagen mit Portalachs-Höhe und groben Reifen (Vorbild Mercedes G-Klasse als 4×4²)
//   WIDDER   großer Pickup mit Doppelkabine und langer Ladefläche (Vorbild Ram 1500): siehe gelaende_pickup.js
import * as THREE from 'three';
import { FARBE as F, rundKasten, baueRad } from './karosserie.js';
import { SCHWARZ, FUGE, RAD, umriss, sp, vp, hp, emblem, griff, sensoren, tankklappe, fuge, platte, rahmen, scheinwerfer, rueckleuchte, spoiler, reling, traeger, schweller, tuerVorn, tuerUnten, tuerMitte, tuerHinten } from './blechteile.js';

// ---------- Zusatzbausteine für aufgesetzte Teile. Orte als [x, y, s] ----------
// Rundstab von p nach q (Reling, Trittrohr, Achse, Bügel)
export function stab(k, S, farbe, p, q, r, o = {}) {
	const a = [p[0], p[1], k.L / 2 - p[2]], b = [q[0], q[1], k.L / 2 - q[2]], v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = v.length();
	const g = new THREE.CylinderGeometry(o.r2 ?? r, r, l, k.grob ? 4 : o.n ?? 8, 1, !!o.offen);
	g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
	S.farbe(farbe).geo(g, o.spiegeln ?? (p[0] !== 0 || q[0] !== 0));
}
// Kasten mit runden Kanten. rx/ry/rz = Drehung
export function block(k, S, farbe, mass, ort, r = .02, o = {}) {
	const g = k.grob ? new THREE.BoxGeometry(...mass) : rundKasten(...mass, Math.min(r, mass[0] / 2.1, mass[1] / 2.1, mass[2] / 2.1), o.form);
	if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz); g.translate(ort[0], ort[1], k.L / 2 - ort[2]);
	S.farbe(farbe).geo(g, o.spiegeln ?? ort[0] !== 0);
}
// Kennzeichen an einer festen Stelle (z = Abstand von der Wagenmitte), wenn die Tafel nicht auf der Hülle sitzt
export function tafel(k, y, z, hinten, neig = 0) {
	const v = hinten ? -1 : 1, q = (x, dy) => [x, y + dy, z + (dy > 0 ? neig : -neig)], e = [q(-.26 * v, -.055), q(.26 * v, -.055), q(.26 * v, .055), q(-.26 * v, .055)], n = [0, 0, v];
	k.sam.kz.quad(e[0], e[1], e[2], e[3], n, n, n, n); k.sam.kz.uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
}
export const rund = (w, y, r, n = 20) => Array.from({ length: n }, (_, i) => [w + r * Math.cos(i / n * Math.PI * 2), y + r * Math.sin(i / n * Math.PI * 2)]);
// Starrachse mit Ausgleichsgetriebe, Schraubenfedern und Dämpfern, dazu Leiterrahmen und Getriebe: von der Seite unter dem hohen Aufbau zu sehen
export function unterbau(k, o) {
	if (k.grob) return; const { M, sam } = k, T = sam.trim, d = 0x141517;
	for (const s of [M.vorn, M.vorn + M.radstand]) {
		stab(k, T, d, [0, M.radR, s], [M.spur - .12, M.radR, s], o.achse ?? .045); block(k, T, 0x1c1e20, [.24, .24, .26], [o.diff ?? .12, M.radR, s], .09, { spiegeln: false });
		for (const v of [-1, 1]) stab(k, T, 0x202226, [.40, M.radR - .02, s + v * .02], [.44, o.rahmen, s + v * .42], .024); // Längslenker
		if (o.feder) { const y0 = M.radR + .06, y1 = o.rahmen + .06, n = 6; for (let i = 0; i < n; i++) stab(k, T, o.feder, [o.fx, y0 + (y1 - y0) * i / n, s - .055], [o.fx, y0 + (y1 - y0) * (i + .5) / n, s + .055], .011, { n: 5 }), stab(k, T, o.feder, [o.fx, y0 + (y1 - y0) * (i + .5) / n, s + .055], [o.fx, y0 + (y1 - y0) * (i + 1) / n, s - .055], .011, { n: 5 }); stab(k, T, 0x2b2e33, [o.fx - .02, y0, s], [o.fx - .02, y1, s], .028); }
	}
	block(k, T, d, [.075, .12, k.L - .7], [.42, o.rahmen, k.L / 2], .01); block(k, T, 0x17181a, [.46, .2, 1.0], [0, o.rahmen + .02, M.vorn + .95], .05);
	stab(k, T, 0x26292c, [0, o.rahmen - .02, M.vorn + 1.4], [o.diff ?? .12, M.radR + .02, M.vorn + M.radstand - .12], .03, { spiegeln: false }); // Kardanwelle
}

// ---------- BROCKEN: großer SUV (Vorbild BMW X5, G05) ----------
export const BROCKEN = {
	name: 'brocken', innenAb: .06, marke: 'bmw', L: 4.922, B: 2.004, H: 1.745, radstand: 2.975, vorn: .872, radR: .377, spur: .845, radluft: .048, reifenBreite: .275, radlaufBreit: .055, radlippe: .022, radlaufFarbe: 0x1a1b1d,
	felge: { typ: 'y', n: 5, zoll: 21, farbe: 0x8f949a, rand: 0xc3c7cc, bett: 0x191a1d },
	spiegel: { s: 1.98, y: 1.205, gross: 1.42, kappe: 0x0a0b0c, aussen: 1.085 }, sitzVorn: 2.55, sitzHinten: 3.42, sitzY: .70, innenEnde: 4.45, heckwischer: .84, bremslicht: { s: 4.665, y: 1.615, b: .40 },
	blech: {
		umriss: umriss(4.922, 1.002, .92, .92, 1.09, 1.08), kanten: [8], grobReihen: [3, 5, 8, 10],
		spanten: [
			vp({ v: 0 }, .25, .66, 1.045, .05), vp({ v: .46 }, .25, .66, 1.045, .056), vp({ v: .72 }, .25, .65, 1.045, .085), vp({ v: .87 }, .245, .64, 1.045, .105),
			sp(.52, .245, .89, 1.062, { ...RAD, e: .092 }), sp(.872, .245, .955, 1.092, { ...RAD, e: .078 }), sp(1.4, .24, .98, 1.128, { t: .018, c: .014, e: .072 }), sp(1.9, .235, 1.0, 1.155, { t: .03, c: .02, e: .064 }), sp(2.8, .235, 1.02, 1.165, { t: .034, c: .021, e: .06 }),
			sp(3.4, .24, 1.04, 1.18, { t: .02, c: .016, e: .06 }), sp(3.847, .25, 1.055, 1.19, { ...RAD, c: .004, e: .06 }), sp(4.4, .275, 1.06, 1.195, { t: .003, c: .009, e: .064 }),
			hp({ h: .89 }, .31, .60, .77, .012, 1.20, .08), hp({ h: .70 }, .32, .61, .78, .036, 1.20, .10), hp({ h: .48 }, .32, .61, .78, .044, 1.20, .115), hp({ h: 0 }, .32, .61, .78, .046, 1.195, .12),
		],
		haube: { ecke: { v: .84 }, p: 3, mitte: [[.05, 1.045], [.15, 1.088], [.5, 1.135], [.9, 1.172], [1.36, 1.20]], kniffe: [{ u: [.34, .66], b: .11, h: .014 }, { u: [.88, .87], b: .06, h: .010 }] },
		zelle: { a: 1.68, fuss: [[0, 1.35, 1.20], [.3, 1.365, 1.198], [.6, 1.43, 1.188], [.85, 1.56, 1.168]], c: { h: .89 },
			oben: [[2.36, .668, 1.60], [2.6, .684, 1.632], [3.0, .69, 1.645], [3.5, .686, 1.638], [4.0, .672, 1.612], [4.35, .656, 1.58], [4.55, .645, 1.553]],
			dach: [[2.21, 1.645], [2.45, 1.687], [2.85, 1.716], [3.4, 1.718], [3.9, 1.70], [4.35, 1.664], [4.65, 1.628]], p: 3.2, vonS: 2.5, bisS: 4.12, bauch: .022, bauchV: .04, bauchH: .025 },
		scheiben: { chrom: { breit: .013, farbe: 0x0b0c0d },
			dlo: [[1.795, 1.17], [2.95, 1.182], [3.95, 1.207], [4.24, 1.218, .05], [4.44, 1.36, .10], [4.335, 1.505, .10], [4.0, 1.585, .10], [3.5, 1.612], [2.9, 1.619], [2.62, 1.606, .2], [2.372, 1.562, .05]],
			seite: [[[1.85, 1.186], [2.94, 1.198], [2.94, 1.60], [2.62, 1.588, .2], [2.385, 1.545, .05]], [[3.03, 1.20], [3.80, 1.22], [3.80, 1.578], [3.03, 1.60]], [[3.885, 1.222], [4.215, 1.232, .05], [4.40, 1.36, .10], [4.31, 1.487, .10], [3.99, 1.565, .1], [3.885, 1.573]]],
			vorn: { breit: .945, u: .02, o: .975, rahmen: .028 }, hinten: { breit: .95, breitO: .945, u: .05, o: .97, rahmen: .045 } },
	},
	formen(H, sam) {
		const v = H.vorn, s = H.seite, h = H.hinten;
		// Große Doppelniere mit breitem Chromrahmen, oben breiter als unten, senkrechte Stege
		const N = d => [[v(.022 + d), .695 + d, .03], [v(.215 - d * .5), .695 + d, .045], [v(.300 - d), .85, .06], [v(.285 - d), .985, .05], [v(.23), 1.015 - d, .04], [v(.04 + d), 1.015 - d, .04], [v(.012 + d), .92, .03], [v(.012 + d), .77, .03]];
		rahmen(H, sam, 0xc6cace, N(0), N(.014), -.012, sam.chrom); H.fach(sam, N(.014), .05, 0x0a0a0b, 0x030304);
		if (!H.grob) for (let i = 0; i < 6; i++) H.band(sam.chrom, 0x8b9096, [[v(.052 + i * .032), .715], [v(.045 + i * .042), .998]], .012, .004);
		// Scheinwerfer: flach und lang, innen angeschnitten, zwei sechseckige Lichtringe
		scheinwerfer(H, sam, [[v(.385), .895], [v(.60), .862, .04], [v(.82), .855, .06], [s(.34), .875, .06], [s(.58), .945, .04], [s(.64), .995], [s(.40), 1.0, .06], [v(.78), .988, .08], [v(.40), .962]], {
			boden: 0x3b4046, wand: 0x1f2226, linsen: [[v(.60), .918, .032], [v(.76), .925, .036]], ringe: [[v(.60), .918, .042], [v(.76), .925, .047]],
			led: [[[[v(.42), .951], [v(.72), .976], [s(.36), .987], [s(.56), .986]], .010]], kante: [[[v(.42), .902], [v(.82), .869], [s(.36), .886]]] });
		// Schürze: breiter unterer Einlass, seitlich große dunkle Taschen, dunkle Lippe
		H.fach(sam, [[-.05, .325], [v(.50), .325, .03], [v(.585), .39, .03], [v(.54), .47, .03], [-.05, .475]], .08, 0x0b0c0d, 0x050506);
		for (const y of [.36, .395, .43]) H.leiste(sam.trim, 0x17181a, [[0, y], [v(.55), y]], .007, .012, .02);
		H.fach(sam, [[v(.655), .345, .03], [s(.27), .375, .04], [s(.36), .60, .03], [s(.24), .645, .03], [v(.78), .55, .04]], .06, 0x0b0c0d, 0x070708);
		if (!H.grob) for (const y of [.41, .46, .51]) H.leiste(sam.trim, 0x1a1b1d, [[v(.73 + (y - .41) * .6), y], [s(.29), y + .012]], .009, .018, .02);
		H.leiste(sam.trim, 0x101113, [[0, .262], [v(.70), .262], [s(.24), .27], [s(.46), .285]], .034, -.016, .04);
		traeger(H, sam, .59);
		// Luftauslass hinter dem Vorderrad: senkrechte Finne
		H.fach(sam, [[s(1.385), .60, .02], [s(1.43), .585, .02], [s(1.485), .80, .02], [s(1.45), .835, .02]], .03, 0x0b0c0d, 0x060607); H.leiste(sam.chrom, 0xb9bdc2, [[s(1.455), .62], [s(1.455), .621]], .001, 0, .01, { offen: true }); H.band(sam.chrom, 0xb9bdc2, [[s(1.44), .59], [s(1.492), .81]], .012, -.004);
		// Rückleuchten: liegendes L, geteilt an der Klappe, innen schmal zulaufend
		rueckleuchte(H, sam, [[[h(.42), 1.055, .02], [h(.70), 1.0, .02], [h(.70), 1.165], [h(.40), 1.115, .03]], [[h(.713), .998], [s(4.735), 1.0, .03], [s(4.52), 1.085, .04], [s(4.44), 1.155, .02], [s(4.62), 1.175, .04], [h(.713), 1.167]]],
			{ licht: [[[[h(.44), 1.095], [h(.688), 1.142]], .017], [[[h(.44), 1.072], [h(.688), 1.024]], .015], [[[h(.725), 1.146], [h(.87), 1.152], [s(4.55), 1.15]], .018], [[[h(.725), 1.022], [h(.87), 1.022], [s(4.66), 1.05], [s(4.53), 1.11]], .016]], weiss: [[[[h(.52), 1.083], [h(.68), 1.083]], .026]] });
		// Heckschürze: dunkler Unterbau, rote Rückstrahler, trapezförmige Endrohre im Stoßfänger
		platte(H, sam, 0x111214, [[h(.90), .31], [H.W + .05, .31], [H.W + .05, .455], [h(.60), .45], [h(.66), .40]]);
		H.band(sam.lichtH, 0xffffff, [[s(4.72), .672], [h(.70), .662]], .034, -.002);
		for (const [a, b, f, t] of [[0, 0, 0xc3c7cc, -.022], [.02, .016, 0x040405, -.034]]) platte(H, sam, f, [[h(.835 - a), .352 + b, .02], [h(.60 + a), .352 + b, .02], [h(.625 + a * .6), .438 - b, .02], [h(.845 - a), .438 - b, .02]], t, f === 0x040405 ? sam.trim : sam.chrom);
	},
	details(k) {
		const { H, sam } = k; k.kennzeichen(.59, 1.005); emblem(k, 1.068, false, .95); emblem(k, 1.135, true, .95);
		k.flosse(4.25); spoiler(k, { s: 4.53, x: .64, lang: .17, faellt: .035, dick: .034 }); reling(k, 2.45, 4.45, .03, 0x101113, .019);
	},
	fein(k) {
		const { H, sam } = k, v = H.vorn, s = H.seite, h = H.hinten;
		H.naht(sam.trim, FUGE, H.haubeOrt, [[.945, 0], [.945, 1]]);
		fuge(H, sam, [[s(.58), .93], [s(.545), .74], [s(.50), .62]]);
		tuerVorn(H, sam, 1.52, 1.125, .30); tuerUnten(H, sam, 1.58, 3.32, .30); tuerMitte(H, sam, 2.985, 1.178, .30); tuerHinten(H, sam, 3.83, 1.198, .30, 3.847, .50, .39);
		fuge(H, sam, [[s(4.32), .76], [s(4.6), .775], [h(.88), .785], [h(.70), .79]]); fuge(H, sam, [[h(.706), .995], [h(.70), .82], [h(.66), .795], [H.W, .79]]); fuge(H, sam, [[h(.706), 1.17], [h(.74), 1.20]]);
		schweller(H, sam, 1.36, 3.36, .315, 0x1a1b1d, .13); H.leiste(sam.chrom, 0xaeb2b7, [[s(1.42), .392], [s(3.30), .392]], .014, -.012, .02);
		griff(H, sam, 2.74, 1.035, null, .22); griff(H, sam, 3.62, 1.055, null, .22); tankklappe(H, sam, 4.14, .965, .09, .6);
		sensoren(H, sam, .60, [v(.42), v(.70)]); sensoren(H, sam, .60, [h(.3), h(.62), s(4.66)]);
	},
};

// ---------- HUYWALD: kantiger Geländewagen (Vorbild G-Klasse als 4×4²). Maße mit hochgesetztem Aufbau, ohne Reserverad und Stoßstange ----------
const KUNST = 0x1b1c1e, HB = .885, GL = 4.36;
export const HUYWALD = {
	name: 'huywald', marke: 'kompass', innenAb: .045, L: GL, B: 1.80, H: 2.16, radstand: 2.85, vorn: .81, radR: .47, spur: .83, radluft: .09, reifenBreite: .325, radlaufFarbe: KUNST, radlaufBreit: .075, radlippe: .115, radhausU: .62, sitzX: .40, ohneAnbau: true, rohrY: .70, rohrVor: .06, neonY: .60,
	profil: { tief: .02, n: 18 },
	felge: { typ: 'einfach', n: 12, zoll: 18, farbe: 0x1c1d20, rand: 0x3a3c40, bett: 0x0d0e0f, breit: .04, tief: .02 },
	spiegel: { s: 1.74, y: 1.64, gross: 1.5, kappe: 0x0c0d0e, aussen: 1.05 }, sitzVorn: 2.30, sitzHinten: 3.12, sitzY: 1.07, innenEnde: 4.1, heckwischer: .5, bremslicht: { s: 4.27, y: 2.09, b: .3 },
	blech: {
		umriss: [[0, 0], [.4, .002], [.70, .006], [.79, .018], [.845, .055], [.868, .13], [.877, .3], [HB, .8], [HB, 2.2], [HB, 3.7], [.882, 4.1], [.872, 4.27], [.84, 4.332], [.78, 4.35], [.5, GL], [0, GL]],
		kanten: [8], grobReihen: [3, 5, 8, 10], schulter: 0,
		spanten: [
			vp({ v: 0 }, .84, 1.10, 1.43, .03), vp({ v: .5 }, .84, 1.10, 1.43, .03), vp({ v: .80 }, .82, 1.08, 1.425, .03),
			...[[.40, .74, 1.435], [.81, .68, 1.445], [1.30, .64, 1.465], [1.55, .64, 1.525], [2.2, .64, 1.53], [3.0, .64, 1.53], [3.66, .68, 1.53], [4.18, .76, 1.53]].map(([s, u, o]) => sp(s, u, 1.345, o, { t: .004, c: .003, e: .018, a: .001, kb: .02 })),
			hp({ h: .83 }, .80, 1.0, 1.10, .003, 1.53, .014), hp({ h: .5 }, .82, 1.0, 1.10, .003, 1.53, .014), hp({ h: 0 }, .82, 1.0, 1.10, .003, 1.53, .014),
		],
		haube: { ecke: { v: .82 }, p: 7, mitte: [[.03, 1.43], [.12, 1.462], [.5, 1.485], [.9, 1.50], [1.36, 1.525]], kniffe: [{ u: [.60, .64], b: .05, h: .022 }, { u: [.30, .34], b: .08, h: .012 }] },
		zelle: { a: 1.52, fuss: [[0, 1.37, 1.525], [.4, 1.375, 1.525], [.7, 1.40, 1.525], [.80, 1.43, 1.525]], c: { h: .84 },
			oben: [[1.90, .775, 2.05], [2.1, .785, 2.062], [3.0, .79, 2.07], [4.0, .785, 2.062], [4.24, .775, 2.05]],
			dach: [[1.85, 2.095], [2.05, 2.125], [3.0, 2.14], [3.95, 2.13], [4.27, 2.10]], p: 6, vonS: 2.0, bisS: 4.15, bauch: .004, bauchV: .012, bauchH: .004 },
		scheiben: { rahmen: .02,
			seite: [[[1.70, 1.585, .03], [2.40, 1.585, .04], [2.40, 1.985, .05], [1.965, 1.985, .05]], [[2.53, 1.585, .04], [3.20, 1.585, .04], [3.20, 1.985, .05], [2.53, 1.985, .05]], [[3.37, 1.585, .05], [4.14, 1.585, .05], [4.12, 1.985, .06], [3.37, 1.985, .06]]],
			vorn: { breit: .925, u: .09, o: .93, rahmen: .03 }, hinten: { p: [[-.3, .12], [.74, .12, .05], [.74, .86, .05], [-.3, .86]], rahmen: .035 } },
	},
	formen(H, sam) {
		const v = H.vorn, s = H.seite, h = H.hinten, C = sam.chrom;
		// Grill: liegendes Rechteck mit drei breiten Spangen
		const G = d => [[-.05, 1.10 + d], [v(.505 - d), 1.10 + d, .02], [v(.505 - d), 1.385 - d, .02], [-.05, 1.385 - d]];
		rahmen(H, sam, 0x8f959b, G(0), G(.016), -.014, C); H.fach(sam, G(.014), .05, SCHWARZ, 0x040405);
		for (const y of [1.155, 1.243, 1.331]) H.leiste(C, 0x7d8389, [[0, y], [v(.488), y]], .034, .002, .03);
		// Runde Scheinwerfer mit Lichtring in schwarzer Fassung, darunter Tagfahrlicht
		rahmen(H, sam, 0x0d0e0f, rund(v(.675), 1.245, .126, 28), rund(v(.675), 1.245, .107, 28), -.012); scheinwerfer(H, sam, rund(v(.675), 1.245, .107, 28), { boden: 0x8b9299, wand: 0x2a2d31, silber: true, linsen: [[v(.675), 1.245, .05]], ringe: [[v(.675), 1.245, .098]] });
		H.band(sam.lichtV, 0xffffff, [[v(.575), 1.095], [v(.765), 1.095]], .022, -.006);
		// Luftschlitz im Kotflügel
		H.fach(sam, [[s(1.12), 1.375], [s(1.40), 1.375], [s(1.40), 1.432], [s(1.12), 1.432]], .02, 0x0b0c0d, 0x060607);
		if (!H.grob) for (const y of [1.39, 1.404, 1.418]) H.leiste(sam.trim, 0x17181a, [[s(1.125), y], [s(1.395), y]], .006, .004, .01);
		// Schutzleiste rundum auf Griffhöhe
		H.leiste(sam.trim, 0x141517, [[s(1.44), 1.325], [s(4.26), 1.325]], .05, -.014, .02); H.leiste(sam.trim, 0x141517, [[s(.30), 1.325], [s(1.08), 1.325]], .05, -.014, .02);
		rueckleuchte(H, sam, [[[h(.835), .905], [h(.68), .905], [h(.68), 1.025], [h(.835), 1.025]]], { licht: [[[[h(.825), 1.0], [h(.69), 1.0]], .026], [[[h(.825), .93], [h(.76), .93]], .026]], weiss: [[[[h(.745), .93], [h(.69), .93]], .026]], tief: .02 });
	},
	details(k) {
		const { H, sam, L, grob } = k, T = sam.trim, C = sam.chrom, W = sam.lack;
		emblem(k, 1.243, false, 2.1, .02);
		// Stoßstange vorn: breiter Kasten in Wagenfarbe mit drei Einlässen, davor Rammbügel, darunter Unterfahrschutz
		block(k, W, 0xffffff, [1.86, .23, .30], [0, .955, .02], .035); block(k, T, 0x0b0c0d, [.40, .115, .03], [.62, .955, -.125], .012); block(k, T, 0x0b0c0d, [.60, .10, .03], [0, .945, -.125], .012);
		if (!grob) for (const y of [.925, .955, .985]) { block(k, T, 0x202224, [.38, .008, .012], [.62, y, -.142], .003); }
		block(k, C, 0x9da2a8, [1.10, .02, .36], [0, .815, .10], .008, { rx: -.42 });
		for (const x of [.30]) stab(k, T, 0x0d0e0f, [x, .87, -.175], [x, 1.40, -.10], .027); stab(k, T, 0x0d0e0f, [-.32, 1.40, -.10], [.32, 1.40, -.10], .027, { spiegeln: false }); stab(k, T, 0x0d0e0f, [-.62, 1.10, -.16], [.62, 1.10, -.16], .024, { spiegeln: false }); stab(k, T, 0x0d0e0f, [.62, 1.10, -.16], [.80, 1.05, -.06], .024);
		tafel(k, .945, L / 2 + .148, false);
		// Hintere Stoßstange, Kennzeichen, Reserverad auf der Hecktür
		block(k, W, 0xffffff, [1.80, .19, .22], [0, .86, L + .0], .03); block(k, T, 0x101113, [1.2, .03, .16], [0, .965, L + .02], .01); tafel(k, .862, -L / 2 - .116, true);
		const R = grob ? null : baueRad(k.M), z = -L / 2 - .235, yr = 1.42;
		if (R) for (let i = 0; i < R.p.length; i += 3) { T.p.push(R.p[i + 2], R.p[i + 1] + yr, z - R.p[i]); T.n.push(R.n[i + 2], R.n[i + 1], -R.n[i]); T.c.push(R.c[i], R.c[i + 1], R.c[i + 2]); }
		else { const g = new THREE.CylinderGeometry(.45, .45, .31, 10); g.rotateX(Math.PI / 2); g.translate(0, yr, z); T.farbe(0x141416).geo(g); }
		block(k, T, 0x17181a, [.26, .26, .10], [0, yr, L + .04], .03);
		// Blinker oben auf den Kotflügeln
		block(k, T, 0xd9791f, [.095, .045, .17], [.775, 1.462, .20], .018); block(k, T, 0xe9e6de, [.097, .018, .172], [.775, 1.443, .20], .006);
		// Trittrohre zwischen den Rädern
		stab(k, T, 0x111213, [.955, .665, 1.42], [.955, .665, 3.05], .036); for (const s of [1.55, 2.25, 2.92]) stab(k, T, 0x111213, [.955, .665, s], [.70, .72, s], .02);
		// Dachträger mit Lichtleiste, Kiste und Kanistern
		const y = 2.215; for (const x of [.70]) { stab(k, T, 0x121314, [x, y, 1.98], [x, y, 4.12], .018); stab(k, T, 0x121314, [x, y + .10, 2.05], [x, y + .10, 4.12], .014); if (!grob) for (const s of [2.05, 2.55, 3.05, 3.55, 4.05]) { stab(k, T, 0x121314, [x, y - .10, s], [x, y + .10, s], .014); } }
		for (let s = 2.05; s <= 4.13; s += grob ? .7 : .23) stab(k, T, 0x121314, [-.70, y, s], [.70, y, s], .013, { spiegeln: false }); stab(k, T, 0x121314, [-.70, y + .10, 4.12], [.70, y + .10, 4.12], .014, { spiegeln: false });
		block(k, T, 0x0c0d0e, [1.22, .085, .07], [0, y + .025, 1.93], .02); block(k, sam.lichtV, 0xffffff, [1.12, .045, .01], [0, y + .025, 1.892], .004);
		block(k, T, 0x26282b, [.62, .24, .92], [-.28, y + .14, 3.32], .05, { spiegeln: false }); if (!grob) for (const s of [3.0, 3.64]) block(k, T, 0x0f1011, [.64, .012, .05], [-.28, y + .262, s], .004, { spiegeln: false });
		for (const x of [.26, .47]) { block(k, T, 0x4d5535, [.165, .44, .34], [x, y + .17, 3.62], .035, { spiegeln: false, rx: 1.5 }); if (!grob) block(k, T, 0x0f1011, [.17, .03, .06], [x, y + .30, 3.55], .01, { spiegeln: false }); }
		// Ansaugschnorchel an der rechten A-Säule
		const X = -(HB + .035), P = [[X, 1.41, 1.16], [X, 1.47, 1.42], [X + .02, 1.60, 1.60], [X + .115, 2.10, 1.93]]; for (let i = 0; i < 3; i++) stab(k, T, 0x111213, P[i], P[i + 1], .036, { spiegeln: false }); block(k, T, 0x111213, [.10, .15, .09], [X + .115, 2.17, 1.91], .025, { spiegeln: false });
	},
	fein(k) {
		const { H, sam } = k, s = H.seite, h = H.hinten, T = sam.trim;
		unterbau(k, { rahmen: .70, feder: 0xa82018, fx: .56, achse: .055, diff: .14 });
		H.naht(T, FUGE, H.haubeOrt, [[.955, 0], [.955, 1]], .008);
		// Türfugen gerade, dazu außen liegende Scharniere
		for (const [a, b] of [[1.60, 2.46], [2.475, 3.27]]) { fuge(H, sam, [[s(a), 1.53], [s(a), .72], [s(b), .72], [s(b), 1.53]], .007); for (const y of [.92, 1.24]) H.leiste(sam.lack, 0xffffff, [[s(a - .055), y], [s(a + .03), y]], .045, -.022, .022); }
		griff(H, sam, 2.33, 1.40, 0x141517, .17); griff(H, sam, 3.15, 1.40, 0x141517, .17); tankklappe(H, sam, 3.62, 1.43, .062, .5);
		fuge(H, sam, [[h(.795), 1.53], [h(.795), 1.0], [H.W, 1.0]], .007); for (const y of [1.15, 1.42]) H.leiste(T, 0x141517, [[h(.83), y], [h(.74), y]], .05, -.02, .02);
		for (const x of [.44]) block(k, T, 0x0d0e0f, [.012, .16, .012], [x, 1.53, 1.36], .004); // Fanghaken an der Haube
		k.flosse(2.6, 0x0c0d0e);
	},
};
