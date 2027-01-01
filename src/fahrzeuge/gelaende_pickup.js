// FALLSTEIN: großer Pickup mit Doppelkabine und langer Ladefläche (29.12.2026, Wunsch: „wie einen dodge ram mit großer ladefläche wo sich auch menschen draufsetzen können“).
// Vorbild Ram 1500 (DT) mit 6'4"-Ladefläche: 6,10 × 2,08 × 1,97 m, Radstand 3,89 m. Eigener Name, eigenes Emblem (gipfel), kein Schriftzug.
// Die Hülle (blech.js) baut wie bei einer Limousine einen Kofferdeckel; der wird herausgenommen und dafür die Ladefläche mit Bordwänden, Bänken und Bügel gebaut.
import { SCHWARZ, RAD, umriss, sp, vp, hp, emblem, griff, endrohr, tankklappe, fuge, rahmen, scheinwerfer, rueckleuchte, tuerVorn, tuerUnten, tuerMitte, tuerHinten } from './blechteile.js';
import { stab, block, tafel, unterbau } from './gelaende_formen.js';

const L = 6.10, CHROM = 0xc9ced3;
// Maße der Ladefläche: Boden, Bank, Anfang und Ende (Abstand von vorn), halbe Innenbreite
export const LADE = { boden: .885, bank: 1.225, vorn: 4.13, hinten: 6.02, x: .865, bankX: .69 };

export const FALLSTEIN = {
	name: 'fallstein', marke: 'gipfel', innenAb: .06, L, B: 2.06, H: 1.965, radstand: 3.89, vorn: .985, radR: .412, spur: .865, radluft: .068, reifenBreite: .285, radlaufBreit: .06, radlippe: .032, radhausU: .30, sitzX: .43, ohneAnbau: true, rohrY: .50, rohrVor: .07, neonY: .38,
	felge: { typ: 'doppel', n: 6, zoll: 20, farbe: 0xc4c9ce, rand: 0xd9dde1, bett: 0x24262a, breit: .03 },
	spiegel: { s: 2.10, y: 1.42, gross: 1.75, kappe: CHROM, aussen: 1.17 }, sitzVorn: 2.72, sitzHinten: 3.52, sitzY: .90, innenEnde: 3.88, bremslicht: { s: 3.925, y: 1.905, b: .20 },
	blech: {
		ladeflaeche: true, umriss: umriss(L, 1.02, .82, .30, 1.2, 1.5), kanten: [8], grobReihen: [3, 5, 8, 10],
		spanten: [
			vp({ v: 0 }, .42, .84, 1.135, .035), vp({ v: .5 }, .42, .84, 1.135, .04), vp({ v: .78 }, .42, .84, 1.135, .06), vp({ v: .92 }, .42, .82, 1.13, .09),
			sp(.55, .42, 1.02, 1.165, { ...RAD, e: .075 }), sp(.985, .43, 1.09, 1.215, { ...RAD, e: .07 }), sp(1.55, .44, 1.12, 1.265, { t: .02, c: .014, e: .062 }), sp(2.05, .44, 1.135, 1.30, { t: .034, c: .02, e: .056 }), sp(3.0, .44, 1.14, 1.315, { t: .038, c: .022, e: .054 }),
			sp(3.85, .44, 1.145, 1.325, { t: .032, c: .02, e: .05 }), sp(4.04, .45, 1.15, 1.352, { t: .02, c: .014, e: .02 }), sp(4.875, .47, 1.165, 1.365, { ...RAD, e: .014 }), sp(5.55, .50, 1.165, 1.372, { t: .006, c: .008, e: .014 }), sp(5.9, .52, 1.165, 1.375, { t: .004, c: .004, e: .014 }),
			hp({ h: .94 }, .56, .76, .86, .004, 1.375, .012), hp({ h: .78 }, .56, .76, .86, .006, 1.375, .012), hp({ h: 0 }, .56, .76, .86, .008, 1.375, .012),
		],
		haube: { ecke: { v: .88 }, p: 4, mitte: [[.035, 1.135], [.12, 1.185], [.5, 1.245], [1.0, 1.285], [1.55, 1.33]], kniffe: [{ u: [.42, .50], b: .10, h: .024 }, { u: [.80, .82], b: .06, h: .012 }] },
		deckel: { ecke: { h: .95 }, p: 6, mitte: [[4.0, 1.35], [5.0, 1.365], [6.08, 1.375]], kniffe: [] },
		zelle: { a: 1.90, fuss: [[0, 1.55, 1.335], [.4, 1.57, 1.333], [.7, 1.65, 1.325], [.86, 1.78, 1.312]], c: { s: 3.985 }, hinten: [[0, 4.0, 1.345], [.4, 4.0, 1.345], [.86, 3.995, 1.343]],
			oben: [[2.44, .725, 1.832], [2.7, .745, 1.866], [3.2, .75, 1.875], [3.65, .742, 1.86], [3.86, .73, 1.84]],
			dach: [[2.29, 1.892], [2.5, 1.932], [3.0, 1.955], [3.55, 1.947], [3.88, 1.908]], p: 4, vonS: 2.58, bisS: 3.72, bauch: .016, bauchV: .035, bauchH: .012 },
		scheiben: { chrom: { breit: .012, farbe: 0xb9bec4 },
			dlo: [[2.02, 1.322], [3.0, 1.333], [3.80, 1.342, .03], [3.735, 1.815, .07], [3.2, 1.838], [2.75, 1.832, .1], [2.50, 1.79, .05]],
			seite: [[[2.09, 1.34], [2.96, 1.349], [2.96, 1.822], [2.75, 1.816, .1], [2.515, 1.776, .05]], [[3.05, 1.35], [3.765, 1.357, .03], [3.71, 1.80, .06], [3.2, 1.822], [3.05, 1.823]]],
			vorn: { breit: .95, u: .02, o: .97, rahmen: .03 }, hinten: { p: [[-.3, .12], [.90, .12, .05], [.90, .86, .05], [-.3, .86]], rahmen: .03 } },
	},
	formen(H, sam, nah) {
		H.F.deckel = []; // keine Kofferklappe: hier liegt die Ladefläche (details)
		const v = H.vorn, s = H.seite, h = H.hinten, C = sam.chrom;
		// Großer Grill: Chromrahmen, waagerechte Stege, Querspange mit Emblem
		const G = d => [[-.05, .745 + d], [v(.40), .745 + d], [v(.555 - d), .80 + d * .6, .03], [v(.655 - d), .93, .03], [v(.625 - d), 1.055 - d, .04], [v(.50), 1.09 - d], [-.05, 1.09 - d]];
		rahmen(H, sam, CHROM, G(0), G(.028), -.016, C); H.fach(sam, G(.028), .06, SCHWARZ, 0x030304);
		for (const y of [.80, .845, .985, 1.03]) H.leiste(sam.trim, 0x26282b, [[0, y], [v(y < .82 ? .50 : .585), y]], .014, .008, .025);
		H.leiste(C, CHROM, [[v(.10), .945], [v(.62), .945]], .026, -.012, .03); H.leiste(C, CHROM, [[v(.10), .895], [v(.60), .895]], .026, -.012, .03); H.leiste(C, 0x9298a0, [[0, .92], [v(.115), .92]], .10, -.010, .03);
		// Scheinwerfer: eckig, LED-Klammer rundum, zwei Projektoren
		scheinwerfer(H, sam, [[v(.70), .905, .02], [v(.90), .895], [s(.27), .905, .05], [s(.46), .955, .03], [s(.47), 1.045, .03], [s(.30), 1.075, .04], [v(.90), 1.075], [v(.675), 1.06, .03]], { boden: 0x33383d, wand: 0x1a1d20,
			linsen: [[v(.79), .975, .036], [v(.905), .975, .036]], led: [[[[v(.70), 1.045], [v(.90), 1.06], [s(.30), 1.06], [s(.44), 1.035]], .013], [[[v(.72), .918], [v(.90), .908], [s(.28), .918], [s(.42), .955]], .010]], blinker: [[[[s(.38), .985], [s(.45), .995]], .03]] });
		// Rückleuchten: hoch, um die Ecke, mit rotem Bügel und Rückfahrlicht in der Mitte
		rueckleuchte(H, sam, [[[h(.825), .97, .02], [h(.955), .97], [s(5.985), .98, .02], [s(5.90), 1.02, .03], [s(5.905), 1.32, .03], [h(.955), 1.335], [h(.825), 1.335, .02]]],
			{ licht: [[[[h(.838), 1.315], [h(.955), 1.315], [s(5.925), 1.30], [s(5.92), 1.05], [s(5.985), 1.0], [h(.838), .99]], .022], [[[h(.838), 1.20], [h(.95), 1.20]], .05]], weiss: [[[[h(.838), 1.09], [h(.95), 1.09]], .075]] });
	},
	details(k) {
		const { H, sam, grob } = k, T = sam.trim, C = sam.chrom, W = sam.lack, v = H.vorn, s = H.seite, h = H.hinten, Z = q => L / 2 - q, B = LADE;
		// ---- Stoßfänger vorn: verchromt, Einlass, Nebelleuchten, Abschlepphaken, Unterfahrschutz
		H.leiste(C, CHROM, [[0, .668], [v(.80), .668], [s(.30), .668], [s(.50), .66]], .11, -.060, .07); H.leiste(C, CHROM, [[0, .545], [v(.80), .545], [s(.30), .545], [s(.48), .545]], .15, -.042, .06); H.leiste(T, 0x141517, [[0, .445], [v(.80), .445], [s(.40), .455]], .09, -.03, .05);
		H.leiste(T, 0x0b0c0d, [[0, .668], [v(.60), .668]], .05, -.063, .03); H.leiste(T, 0x0b0c0d, [[v(.70), .555], [v(.90), .555], [s(.20), .555]], .085, -.048, .03); H.leiste(sam.lichtV, 0xffffff, [[v(.74), .555], [v(.86), .555]], .03, -.054, .01);
		for (const x of [.42]) { block(k, T, 0x9c1c14, [.05, .07, .09], [x, .475, -.03], .02); } tafel(k, .56, L / 2 + .068, false); emblem(k, .92, false, .92, .062);
		// ---- Stoßfänger hinten mit Trittstufe, Doppelrohr
		H.leiste(C, CHROM, [[s(5.72), .665], [s(6.0), .665], [h(.92), .665], [H.W, .665]], .20, -.085, .09); block(k, T, 0x17181a, [1.72, .02, .13], [0, .768, L + .03], .008); block(k, T, 0x101113, [.62, .15, .02], [0, .655, L + .082], .01); tafel(k, .655, -L / 2 - .096, true);
		for (const x of [.74]) { const g = [x, .53, L + .05]; stab(k, C, CHROM, [x, .53, L - .35], g, .042, { offen: true, n: 14 }); stab(k, T, 0x030303, [x, .53, L - .33], [x, .53, L - .05], .037, { n: 12 }); }
		if (!grob) block(k, T, 0x0d0e0f, [.09, .07, .18], [0, .50, L + .0], .012); // Anhängerkupplung
		// ---- Trittrohre unter den Türen
		stab(k, C, 0xb5babf, [1.03, .425, 1.62], [1.03, .425, 4.20], .042, { n: 10 }); for (const q of [1.8, 2.9, 4.0]) stab(k, T, 0x111213, [1.03, .425, q], [.80, .47, q], .02);
		// ---- Ladefläche: Kantenschutz auf der Bordwand, Innenwände, Boden mit Sicken, Stirnwand
		const n = grob ? 6 : 44, rim = []; for (let i = 0; i <= n; i++) { const p = H.rand(H.wC + (H.W - H.wC) * (grob ? [0, .02, .45, .62, .68, .72, 1][i] ?? 1 : i / n)); if (p[2] > 4.045) rim.push(p); }
		{ const a = H.rand(H.seite(4.045)); rim.unshift(a); }
		const q = p => [Math.min(p[0], B.x), p[1], Math.min(p[2], B.hinten)], o = (p, y = p[1]) => [p[0], y, Z(p[2])];
		for (let i = 0; i < rim.length - 1; i++) {
			const a = rim[i], b = rim[i + 1], c = q(a), d = q(b), hin = Math.abs(d[2] - c[2]) > Math.abs(d[0] - c[0]);
			T.farbe(0x17181b).platt(o(a, a[1] + .003), o(b, b[1] + .003), o(d, d[1] + .003), o(c, c[1] + .003), [0, 1, 0], true);
			if (Math.hypot(d[0] - c[0], d[2] - c[2]) > 1e-4) W.farbe(0xffffff).platt(o(c), o(d), o(d, B.boden), o(c, B.boden), hin ? [1, .1, 0] : [0, .1, -1], true); // Rückseite der Innenwand in Wagenfarbe, damit keine Haarrisse durchscheinen
			if (Math.hypot(d[0] - c[0], d[2] - c[2]) > 1e-4) T.farbe(hin ? 0x1f2124 : 0x232528).platt(o(c, c[1] + .003), o(d, d[1] + .003), o(d, B.boden), o(c, B.boden), hin ? [-1, .1, 0] : [0, .1, 1], true);
		}
		const y1 = rim[0][1], X = rim[0][0], bo = (x0, x1, y0, y2, st, nz, S, f) => S.farbe(f).platt([x0, y0, Z(st)], [x1, y0, Z(st)], [x1, y2, Z(st)], [x0, y2, Z(st)], [0, 0, nz], true);
		bo(0, X, .60, y1, 4.045, 1, W, 0xffffff); bo(0, B.x, B.boden, y1, B.vorn, -1, T, 0x232528); T.farbe(0x17181b).platt([0, y1 + .003, Z(4.045)], [X, y1 + .003, Z(4.045)], [B.x, y1 + .003, Z(B.vorn)], [0, y1 + .003, Z(B.vorn)], [0, 1, 0], true);
		bo(0, .97, .60, 1.345, 4.0, -1, W, 0xffffff); T.farbe(0x070708).platt([0, 1.0, Z(3.99)], [.98, 1.0, Z(3.99)], [.98, 1.0, Z(4.05)], [0, 1.0, Z(4.05)], [0, 1, 0], true); // Rückwand der Kabine, dunkler Spalt
		T.farbe(0x1a1c1e).platt([0, B.boden, Z(B.vorn)], [B.x, B.boden, Z(B.vorn)], [B.x, B.boden, Z(B.hinten)], [0, B.boden, Z(B.hinten)], [0, 1, 0], true);
		T.farbe(0x0f1011).platt([0, B.boden - .03, Z(4.05)], [.95, B.boden - .03, Z(4.05)], [.95, B.boden - .03, Z(6.05)], [0, B.boden - .03, Z(6.05)], [0, -1, 0], true);
		if (!grob) for (let x = .045; x < .8; x += .11) block(k, T, 0x26282b, [.055, .014, B.hinten - B.vorn - .10], [x, B.boden + .007, (B.vorn + B.hinten) / 2], .004);
		// ---- Sitzbänke aus Holz links und rechts, Haltebügel hinter der Kabine
		const mitte = (B.vorn + B.hinten) / 2, lang = B.hinten - B.vorn - .12; for (const x of [.60, .70, .80]) block(k, T, x === .70 ? 0x8a6238 : 0x94693d, [.088, .032, lang], [x, B.bank - .016, mitte], .006);
		for (const st of grob ? [] : [B.vorn + .14, mitte, B.hinten - .14]) { block(k, T, 0x17181a, [.28, .025, .05], [.70, B.bank - .045, st], .004); for (const x of [.585, .82]) block(k, T, 0x17181a, [.035, B.bank - B.boden - .05, .05], [x, (B.bank + B.boden) / 2 - .025, st], .004); }
		const by = 1.985, bx = .80; stab(k, T, 0x101113, [.94, 1.37, 4.09], [bx, by - .06, 4.10], .034, { n: 10 }); stab(k, T, 0x101113, [bx, by - .06, 4.10], [bx - .07, by, 4.10], .034, { n: 10 }); stab(k, T, 0x101113, [-(bx - .07), by, 4.10], [bx - .07, by, 4.10], .034, { spiegeln: false, n: 10 });
		stab(k, T, 0x101113, [.93, 1.38, 4.62], [bx + .015, by - .10, 4.11], .026, { n: 8 }); stab(k, T, 0x101113, [-.80, 1.74, 4.10], [.80, 1.74, 4.10], .02, { spiegeln: false });
		if (!grob) for (const st of [4.5, 5.65]) { stab(k, C, 0x9ba0a6, [B.x - .005, 1.30, st - .03], [B.x - .03, 1.30, st], .007, { n: 5 }); stab(k, C, 0x9ba0a6, [B.x - .03, 1.30, st], [B.x - .005, 1.30, st + .03], .007, { n: 5 }); } // Zurrösen
	},
	fein(k) {
		const { H, sam } = k, v = H.vorn, s = H.seite, h = H.hinten, T = sam.trim;
		unterbau(k, { rahmen: .56, achse: .05, diff: .10 });
		H.naht(T, 0x050506, H.haubeOrt, [[.965, 0], [.965, 1]], .007);
		tuerVorn(H, sam, 1.76, 1.285, .50); tuerUnten(H, sam, 1.82, 3.90, .50); tuerMitte(H, sam, 3.0, 1.33, .50); fuge(H, sam, [[s(3.86), 1.34], [s(3.90), 1.05], [s(3.90), .50]]);
		H.band(T, 0x060607, [[s(4.02), .45], [s(4.02), 1.34]], .026, -.0015); // Spalt zwischen Kabine und Ladefläche
		griff(H, sam, 2.80, 1.15, CHROM, .23); griff(H, sam, 3.70, 1.155, CHROM, .23); tankklappe(H, sam, 4.24, 1.10, .085, .55);
		fuge(H, sam, [[h(.81), 1.375], [h(.81), .79], [H.W, .79]], .008); H.leiste(T, 0x0d0e0f, [[h(.13), 1.295], [H.W, 1.295]], .055, -.012, .02); emblem(k, 1.12, true, 1.0);
		H.leiste(sam.chrom, CHROM, [[s(1.40), .62], [s(1.72), .62]], .02, -.006, .01);
		H.leiste(T, 0x101113, [[s(1.50), .50], [s(1.585), .50]], .10, -.02, .02); // Schmutzfänger
		k.flosse(3.55);
	},
};

