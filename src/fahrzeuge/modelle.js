// Die Automodelle im Spiel in echten Maßen (Meter). Keine echten Markenlogos – nur abgewandelte Embleme im GTA-Stil (embleme.js, Feld `marke`), sonst neutrale Plaketten.
// s = Abstand von der vorderen Stoßstange nach hinten, y = Höhe über der Straße, x = Abstand von der Wagenmitte.
// oben = Seitenlinie über Haube, Dach und Heck · unten = Unterkante · schulter = Kante Haube/Fensterbrüstung an der
// Seite · breite = halbe Breite von oben gesehen · fenster: t = 0 Fensterbrüstung … 1 Dachkante (u = Unterkante,
// o = Oberkante der Scheibe) · details(k) legt Leuchten, Grill, Fugen usw. auf die Hülle (Baukasten: karosserie.js).
// fein(k) = Feinheiten nur fürs Nahmodell (Innenleben der Leuchten, Griffmulden, Tankklappe, Parksensoren …) ·
// heckwischer = Lage an der Heckscheibe (0 oben … 1 unten) · bremslicht = dritte Bremsleuchte { s, y, b } ·
// spiegel.kappe = Farbe der Spiegelkappen, wenn nicht in Wagenfarbe.
import { FARBE as F } from './karosserie.js';
import { ALLTAG } from './alltag.js';

// Türfuge (dunkle Linie) von der Brüstung zum Schweller. Die Linie wird in kurze Stücke geteilt (höchstens 9 cm),
// damit sie der gewölbten Tür folgt und nicht darunter verschwindet.
const fein9 = punkte => { const p = [punkte[0]]; for (let i = 1; i < punkte.length; i++) { const a = punkte[i - 1], b = punkte[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.09)); for (let q = 1; q <= n; q++) p.push([a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n]); } return p; };
const fuge = (k, punkte) => k.strich('trim', 0x050506, fein9(punkte), 0.011, { versatz: 0.006 });
const griff = (k, s, y, mat = 'lack', farbe = 0xffffff) => k.kasten(mat, farbe, [0.022, 0.028, 0.17], [k.ring(s)[5][0] + 0.009, y, s], { spiegeln: true });
// Scheinwerfer: silbernes Gehäuse, darin die leuchtenden Teile
const plakette = (k, y, hinten = false, r = 0.058) => {
	// Hat das Modell eine `marke`, kommt das abgewandelte Emblem (nur Nahmodell); Maßstab aus dem Plakettenradius
	if (k.M.marke) { k.emblem(k.M.marke, y, hinten, hinten ? 0.8 : 1); return; }
	k.kreis('chrom', F.chrom, { x: 0, y, r }, { mitte: true, hinten, versatz: 0.012 });
	k.kreis('trim', F.plakette, { x: 0, y, r: r * 0.8 }, { mitte: true, hinten, versatz: 0.016 });
};
// Feinheiten fürs Nahmodell: dunkle Griffmulde hinter dem Türgriff · Tankklappe (rechte Seite, Fuge rundum) ·
// Parksensoren (kleine dunkle Punkte in der Stoßstange) · Chromring unter einer runden Leuchte
const mulde = (k, s, y) => k.fleck('trim', 0x0d0e10, [{ s: s - 0.11, y0: y - 0.008, y1: y + 0.006 }, { s: s - 0.085, y0: y - 0.026, y1: y + 0.021 }, { s: s + 0.085, y0: y - 0.026, y1: y + 0.021 }, { s: s + 0.11, y0: y - 0.008, y1: y + 0.006 }], { teil: 1, reihen: 1, versatz: 0.003 });
const tankklappe = (k, s, y, r = 0.075, farbe = 0x050506) => {
	const p = [];
	for (let i = 0; i <= 12; i++) { const w = i / 12 * Math.PI * 2, c = Math.cos(w), sn = Math.sin(w); p.push([s + r * Math.sign(c) * Math.abs(c) ** 0.55, y + r * Math.sign(sn) * Math.abs(sn) ** 0.55]); }
	k.strich('trim', farbe, p, 0.007, { rechts: true, versatz: 0.004 });
};
const sensoren = (k, y, us, hinten = false) => { for (const u of us) k.kreis('trim', 0x1b1c1f, { u, y, r: 0.012 }, { n: 4, reihen: 1, hinten, versatz: 0.004 }); };
const linse = (k, m, o = {}) => { k.kreis('chrom', F.chrom, { ...m, r: m.r * 1.32 }, { ...o, versatz: 0.0125 }); k.kreis('trim', 0x0c0d0f, { ...m, r: m.r * 1.12 }, { ...o, versatz: 0.0135 }); };
const rueckstrahler = (k, x0, x1, y) => k.fleck('trim', F.rotdunkel, [{ u: x0, y0: y, y1: y + 0.028 }, { u: x1, y0: y, y1: y + 0.028 }], { hinten: true, teil: 3 });

// ---------- VW Golf 7 R-Line, Dreitürer (2012–2017): 4,255 × 1,799 × 1,45 m, Radstand 2,637 m ----------
const GOLF = {
	sicke: [[.4, .80], [1.2, .852], [2.7, .872], [4.1, .90]], stossfuge: true,
	name: 'golf7', marke: 'vw', tueren: 3, L: 4.255, B: 1.799, H: 1.45, radstand: 2.637, vorn: 0.841, radR: 0.317, spur: 0.772, einzug: 0.36,
	felge: { typ: 'doppel', n: 5, zoll: 17, farbe: 0x3a3d42, bett: 0x1f2124 }, // dunkle Felgen (Foto: anthrazit, Rand glanzgedreht)
	oben: [[0, .5], [.008, .64], [.025, .74], [.06, .79], [.15, .845], [.45, .92], [.7, .962], [1.02, 1.008], [1.13, 1.025], [1.3, 1.115], [1.6, 1.29], [1.82, 1.4], [1.98, 1.435], [2.4, 1.45], [3.0, 1.44], [3.45, 1.405], [3.7, 1.37], [3.76, 1.33], [3.9, 1.14], [4.0, 1.0], [4.1, .93], [4.17, .86], [4.215, .7], [4.24, .6], [4.255, .52]],
	schulter: [[0, .47], [.012, .62], [.03, .715], [.07, .77], [.16, .815], [.3, .85], [.7, .915], [1.1, .975], [1.4, .995], [2.4, 1.005], [3.4, 1.03], [3.8, 1.02], [3.97, .975], [4.08, .915], [4.16, .85], [4.215, .69], [4.255, .5]],
	unten: [[0, .33], [.02, .26], [.08, .21], [.3, .19], [.55, .17], [3.75, .17], [4.0, .22], [4.17, .28], [4.235, .33], [4.255, .37]],
	// Draufsicht: Bug und Heck sind deutlich gerundet (Ecken ca. 20 cm hinter der Mitte), nicht kastenförmig
	breite: [[0, .30], [.008, .38], [.025, .49], [.05, .585], [.09, .675], [.14, .75], [.2, .81], [.28, .855], [.38, .882], [.52, .894], [.84, .8995], [3.5, .8995], [3.8, .892], [3.95, .87], [4.05, .84], [4.12, .80], [4.17, .75], [4.21, .68], [4.24, .58], [4.255, .42]],
	frontscheibe: [1.13, 1.84], heckscheibe: [3.77, 4.0], band: [1.14, 3.99],
	// Lange Tür, dahinter das Seitenfenster mit der schrägen, breiten hinteren Säule (typisch Golf)
	fenster: [
		{ u: [[1.40, .05], [2.70, .05]], o: [[1.40, .05], [1.47, .86], [2.70, .90]] },
		{ u: [[2.80, .05], [3.36, .05]], o: [[2.80, .90], [3.13, .88], [3.36, .05]] },
	],
	saeulen: [[2.70, 2.80]],
	spiegel: { s: 1.40, y: 1.03 }, sitzVorn: 2.25, sitzHinten: 3.05, heckwischer: 0.62, bremslicht: { s: 3.884, y: 1.287, b: 0.32 },
	fein(k) {
		// Scheinwerfer: dunkles Innenleben, Linsen mit Chromring · Rückleuchten: dunkler unterer Streifen, helle Lichtleiter
		k.fleck('trim', 0x1a1c20, [{ u: .45, y0: .682, y1: .742 }, { u: .58, y0: .678, y1: .764 }, { u: .72, y0: .684, y1: .786 }, { u: .82, y0: .705, y1: .80 }], { teil: 2, reihen: 1, versatz: .0105 });
		linse(k, { u: .66, y: .728, r: .045 }); linse(k, { u: .52, y: .714, r: .03 });
		k.fleck('trim', F.rotdunkel, [{ u: .42, y0: .877, y1: .90 }, { u: .60, y0: .862, y1: .888 }, { u: .80, y0: .853, y1: .88 }], { hinten: true, teil: 2, reihen: 1, versatz: .0125 });
		k.fleck('trim', 0xe2513f, [{ u: .58, y0: .93, y1: .94 }, { u: .70, y0: .938, y1: .949 }, { u: .84, y0: .945, y1: .957 }], { hinten: true, teil: 2, reihen: 1, versatz: .0125 });
		// Wabengitter im großen Lufteinlass angedeutet (schräge Stege), Parksensoren, Griffmulde, Tankklappe
		for (let i = -5; i <= 5; i++) k.strich('trim', 0x3d4046, [[i * .08 - .03, .258], [i * .08 + .03, .398]], .007, { typ: 'x', mitte: true, versatz: .012 });
		sensoren(k, .52, [.34, .70]); sensoren(k, .50, [.30, .68], true);
		mulde(k, 2.56, .90); tankklappe(k, 3.56, .80);
	},
	details(k) {
		// Vorn (nach Fotos des Dreitürers): flacher Grillschlitz zwischen den Scheinwerfern mit zwei Chromlinien,
		// große Scheinwerfer, die um die Ecke in den Kotflügel laufen, darunter der lackierte Steg mit dem Kennzeichen
		k.fleck('trim', F.glanz, [{ x: -.41, y0: .666, y1: .746 }, { x: .41, y0: .666, y1: .746 }], { mitte: true, teil: 8 });
		for (const y of [.677, .722]) k.fleck('chrom', F.chrom, [{ x: -.41, y0: y, y1: y + .009 }, { x: .41, y0: y, y1: y + .009 }], { mitte: true, teil: 8, versatz: .011 });
		plakette(k, .705, false, .062);
		k.fleck('trim', F.lampe, [{ u: .42, y0: .662, y1: .752 }, { u: .56, y0: .656, y1: .775 }, { u: .70, y0: .66, y1: .797 }, { u: .82, y0: .685, y1: .815 }, { u: .875, y0: .74, y1: .826 }, { s: .52, y0: .80, y1: .826 }], { teil: 3, reihen: 2 });
		k.kreis('lichtV', 0xffffff, { u: .66, y: .728, r: .045 }, { versatz: .015 });
		k.kreis('lichtV', 0xffffff, { u: .52, y: .714, r: .03 }, { versatz: .015 });
		k.fleck('lichtV', 0xffffff, [{ u: .43, y0: .666, y1: .677 }, { u: .56, y0: .660, y1: .672 }, { u: .70, y0: .664, y1: .677 }, { u: .81, y0: .687, y1: .701 }], { teil: 2, versatz: .015 }); // Tagfahrlicht unten
		k.strich('trim', 0x050506, [[-.42, .758], [0, .764], [.42, .758]], .008, { typ: 'x', mitte: true }); // Fuge der Motorhaube
		// R-Line-Stoßstange: großer mittlerer Lufteinlass mit Lamellen, seitlich glänzend schwarze Einsätze mit Lichtleiste
		k.fleck('trim', F.plastik, [{ x: -.46, y0: .25, y1: .405 }, { x: .46, y0: .25, y1: .405 }], { mitte: true, teil: 8 });
		for (const y of [.29, .33, .37]) k.fleck('trim', 0x2c2e32, [{ x: -.44, y0: y, y1: y + .011 }, { x: .44, y0: y, y1: y + .011 }], { mitte: true, teil: 6, versatz: .011 });
		k.fleck('trim', F.glanz, [{ u: .53, y0: .31, y1: .40 }, { u: .63, y0: .27, y1: .44 }, { u: .78, y0: .28, y1: .455 }, { u: .85, y0: .32, y1: .45 }], { teil: 3 });
		k.fleck('lichtV', 0xffffff, [{ u: .62, y0: .405, y1: .42 }, { u: .78, y0: .417, y1: .432 }], { teil: 2, versatz: .015 });
		k.kennzeichen(.52, .68);
		// R-Line-Frontlippe: silberne Leiste an der Unterkante der Stoßstange, läuft um die Ecke (Foto)
		k.fleck('chrom', F.silber, [{ x: -.5, y0: .235, y1: .252 }, { x: .5, y0: .235, y1: .252 }], { mitte: true, teil: 8, versatz: .012 });
		k.fleck('chrom', F.silber, [{ u: .50, y0: .235, y1: .252 }, { u: .64, y0: .236, y1: .254 }, { u: .78, y0: .24, y1: .26 }, { u: .86, y0: .25, y1: .27 }], { teil: 3, versatz: .012 });
		// Heck: breite Rückleuchten direkt unter der Scheibe, außen um die Ecke gezogen, innen auf der Klappe schmaler
		k.fleck('lichtH', 0xffffff, [{ u: .40, y0: .875, y1: .955 }, { u: .52, y0: .865, y1: .967 }, { u: .66, y0: .855, y1: .978 }, { u: .78, y0: .85, y1: .985 }, { u: .86, y0: .86, y1: .985 }, { s: 3.92, y0: .91, y1: .98 }], { hinten: true, teil: 3, reihen: 2 });
		k.fleck('trim', 0xd8d8d8, [{ u: .43, y0: .882, y1: .902 }, { u: .54, y0: .874, y1: .894 }], { hinten: true, versatz: .015 }); // Rückfahrlicht
		k.fleck('trim', F.glanz, [{ x: -.60, y0: .29, y1: .42 }, { x: .60, y0: .29, y1: .42 }], { mitte: true, hinten: true, teil: 8 });
		// Doppelendrohr: je ein Endrohr links und rechts im Diffusor (Foto), dazwischen schwarze Diffusorlamellen
		for (const x of [.40]) { k.kreis('chrom', F.chrom, { x, y: .345, r: .052 }, { hinten: true, versatz: .015, n: 10 }); k.kreis('trim', 0x050505, { x, y: .345, r: .04 }, { hinten: true, versatz: .017, n: 10 }); }
		for (let i = -2; i <= 2; i++) k.fleck('trim', 0x2a2c30, [{ x: i * .1 - .006, y0: .29, y1: .40 }, { x: i * .1 + .006, y0: .29, y1: .40 }], { mitte: true, hinten: true, reihen: 1, versatz: .012 });
		rueckstrahler(k, .58, .80, .46);
		plakette(k, .835, true, .055);
		k.strich('trim', 0x050506, [[.47, .58], [.47, .86]], .01, { typ: 'x', hinten: true }); // Fuge der Heckklappe
		k.strich('trim', 0x050506, [[-.47, .575], [0, .57], [.47, .575]], .008, { typ: 'x', hinten: true, mitte: true });
		k.spoiler(3.77, .11, .03);
		k.flosse(3.45, F.glanz);
		// Seite: eine Tür je Seite, Griff, Schwellerleiste
		fuge(k, [[1.26, .955], [1.25, .60], [1.27, .20]]); fuge(k, [[2.76, 1.0], [2.77, .55], [2.74, .20]]);
		griff(k, 2.56, .90);
		k.fleck('trim', F.glanz, [{ s: 1.25, y0: .175, y1: .215 }, { s: 3.08, y0: .175, y1: .215 }], { teil: 8, versatz: .008 });
	},
};

// ---------- Seat Leon ST (Kombi, 5F nach Facelift 2017–2020): 4,549 × 1,816 × 1,454 m, Radstand 2,636 m ----------
const LEON = {
	sicke: [[.4, .765], [1.3, .865], [2.5, .885], [3.5, .905], [4.4, .90]], sickeTief: .017, stossfuge: true,
	name: 'leonst', marke: 'seat', L: 4.549, B: 1.816, H: 1.454, radstand: 2.636, vorn: 0.873, radR: 0.317, spur: 0.772, einzug: 0.42,
	felge: { typ: 'v', n: 5, zoll: 17, farbe: 0xb9bdc2, bett: 0x33363a },
	oben: [[0, .49], [.008, .63], [.025, .73], [.06, .775], [.15, .825], [.4, .875], [.75, .935], [1.05, .982], [1.16, 1.0], [1.35, 1.11], [1.65, 1.29], [1.88, 1.395], [2.05, 1.428], [2.45, 1.446], [3.1, 1.436], [3.6, 1.405], [3.95, 1.36], [4.03, 1.325], [4.19, 1.13], [4.31, .99], [4.4, .93], [4.47, .84], [4.515, .68], [4.535, .58], [4.549, .5]],
	schulter: [[0, .46], [.012, .61], [.03, .705], [.07, .755], [.16, .795], [.3, .825], [.7, .89], [1.1, .952], [1.45, .98], [2.5, 1.005], [3.6, 1.045], [4.1, 1.04], [4.27, .97], [4.38, .91], [4.46, .83], [4.51, .67], [4.549, .48]],
	unten: [[0, .32], [.02, .25], [.08, .2], [.3, .18], [.55, .165], [4.0, .165], [4.28, .22], [4.46, .28], [4.53, .33], [4.549, .36]],
	// Draufsicht: spitzer zulaufender Bug als beim Golf (typisch Leon), Heck gerundet
	breite: [[0, .26], [.008, .34], [.025, .45], [.05, .55], [.09, .645], [.14, .72], [.2, .785], [.28, .84], [.38, .876], [.52, .898], [.87, .908], [3.7, .908], [4.05, .90], [4.22, .88], [4.33, .85], [4.41, .805], [4.47, .75], [4.51, .68], [4.535, .58], [4.549, .42]],
	frontscheibe: [1.16, 1.90], heckscheibe: [4.04, 4.31], band: [1.17, 4.30],
	// Hinteres Seitenfenster läuft spitz nach hinten aus (ansteigende Brüstung)
	fenster: [
		{ u: [[1.44, .05], [2.47, .05]], o: [[1.44, .05], [1.52, .86], [2.47, .90]] },
		{ u: [[2.57, .05], [3.40, .05]], o: [[2.57, .90], [3.40, .89]] },
		{ u: [[3.49, .05], [3.80, .10], [4.12, .52]], o: [[3.49, .89], [3.90, .86], [4.12, .52]] },
	],
	saeulen: [[2.47, 2.57], [3.40, 3.49]], fensterChrom: { rundum: true, farbe: 0x0b0c0e }, // schwarze Fensterlinie rundum, Säulen dunkel (Foto)
	spiegel: { s: 1.45, y: 1.02, kappe: 0x08090a }, sitzVorn: 2.28, sitzHinten: 3.08, innenEnde: 4.15, heckwischer: 0.62, bremslicht: { s: 4.144, y: 1.283, b: 0.34 },
	fein(k) {
		// Voll-LED-Scheinwerfer: dunkles Innenleben, zwei kantige Lichtmodule · Rückleuchten: dunkler Kern, heller Lichtleiter am Rand
		k.fleck('trim', 0x1a1c20, [{ u: .50, y0: .70, y1: .742 }, { u: .62, y0: .695, y1: .766 }, { u: .76, y0: .70, y1: .79 }, { u: .85, y0: .722, y1: .80 }], { teil: 2, reihen: 1, versatz: .0105 });
		linse(k, { u: .68, y: .73, r: .036 });
		k.fleck('lichtV', 0xffffff, [{ u: .545, y0: .712, y1: .742 }, { u: .60, y0: .712, y1: .748 }], { teil: 1, reihen: 1, versatz: .015 });
		k.fleck('trim', F.rotdunkel, [{ u: .52, y0: .94, y1: .962 }, { u: .70, y0: .925, y1: .972 }, { u: .84, y0: .922, y1: .975 }], { hinten: true, teil: 2, reihen: 1, versatz: .0125 });
		k.fleck('trim', 0xe2513f, [{ u: .50, y0: .972, y1: .981 }, { u: .70, y0: .984, y1: .994 }, { u: .85, y0: .99, y1: 1.0 }], { hinten: true, teil: 2, reihen: 1, versatz: .0125 });
		for (let i = -4; i <= 4; i++) k.strich('trim', 0x2c2e32, [[i * .075 - .02, .252], [i * .075 + .02, .392]], .006, { typ: 'x', mitte: true, versatz: .012 });
		sensoren(k, .50, [.30, .70]); sensoren(k, .52, [.30, .70], true);
		mulde(k, 2.36, .915); mulde(k, 3.27, .935); tankklappe(k, 3.96, .86, .075, 0x4a4c50);
		// zwei Endrohre links unter der Stoßstange sind schon da; dazu ein dunkler Diffusor-Einsatz mit Stegen
		for (const x of [-.2, 0, .2]) k.fleck('trim', 0x2c2e32, [{ x: x - .006, y0: .295, y1: .395 }, { x: x + .006, y0: .295, y1: .395 }], { mitte: true, hinten: true, reihen: 1, versatz: .012 });
	},
	details(k) {
		// Vorn (nach Fotos): Trapezgrill, oben breiter, mit schmalem Chromrahmen · scharf geschnittene, dreieckige
		// Scheinwerfer: innen spitz, außen hoch und weit in den Kotflügel gezogen
		k.fleck('chrom', F.chrom, [{ x: -.40, y0: .715, y1: .742 }, { x: -.30, y0: .585, y1: .742 }, { x: .30, y0: .585, y1: .742 }, { x: .40, y0: .715, y1: .742 }], { mitte: true, teil: 4, reihen: 3 });
		k.fleck('trim', F.glanz, [{ x: -.378, y0: .714, y1: .73 }, { x: -.288, y0: .597, y1: .73 }, { x: .288, y0: .597, y1: .73 }, { x: .378, y0: .714, y1: .73 }], { mitte: true, teil: 4, reihen: 3, versatz: .01 });
		for (const y of [.63, .665, .70]) k.fleck('trim', 0x2c2e32, [{ x: -.30, y0: y, y1: y + .008 }, { x: .30, y0: y, y1: y + .008 }], { mitte: true, teil: 5, versatz: .013 });
		plakette(k, .665, false, .05);
		k.fleck('trim', F.lampe, [{ u: .43, y0: .70, y1: .73 }, { u: .58, y0: .682, y1: .762 }, { u: .73, y0: .676, y1: .79 }, { u: .84, y0: .70, y1: .806 }, { u: .885, y0: .75, y1: .816 }, { s: .50, y0: .79, y1: .82 }, { s: .66, y0: .815, y1: .825 }], { teil: 3, reihen: 2 });
		k.kreis('lichtV', 0xffffff, { u: .68, y: .73, r: .036 }, { versatz: .015 });
		// Tagfahrlicht: Winkel entlang der Unterkante und außen hoch
		k.fleck('lichtV', 0xffffff, [{ u: .44, y0: .70, y1: .71 }, { u: .58, y0: .686, y1: .697 }, { u: .73, y0: .681, y1: .693 }, { u: .84, y0: .701, y1: .714 }, { u: .885, y0: .75, y1: .79 }], { teil: 2, versatz: .015 });
		k.strich('trim', 0x9a9da1, [[-.41, .752], [0, .756], [.41, .752]], .007, { typ: 'x', mitte: true }); // Fuge der Motorhaube
		// Unterer Lufteinlass: Trapez, unten breiter; seitlich schwarze Einsätze mit Nebelleuchte
		k.fleck('trim', F.plastik, [{ x: -.52, y0: .245, y1: .275 }, { x: -.38, y0: .245, y1: .40 }, { x: .38, y0: .245, y1: .40 }, { x: .52, y0: .245, y1: .275 }], { mitte: true, teil: 4 });
		for (const y of [.30, .345]) k.fleck('trim', 0x2c2e32, [{ x: -.38, y0: y, y1: y + .01 }, { x: .38, y0: y, y1: y + .01 }], { mitte: true, teil: 6, versatz: .011 });
		k.fleck('trim', F.glanz, [{ u: .58, y0: .34, y1: .37 }, { u: .68, y0: .30, y1: .42 }, { u: .80, y0: .31, y1: .44 }, { u: .86, y0: .34, y1: .44 }], { teil: 3 });
		k.kreis('lichtV', 0xffffff, { u: .73, y: .365, r: .028 }, { versatz: .015 });
		k.kennzeichen(.49, .70);
		// Heck: schmale, keilförmige Rückleuchten – innen spitz auf der Klappe, außen hoch und um die Ecke gezogen
		k.fleck('lichtH', 0xffffff, [{ u: .34, y0: .945, y1: .965 }, { u: .54, y0: .925, y1: .985 }, { u: .72, y0: .905, y1: 1.0 }, { u: .86, y0: .90, y1: 1.006 }, { s: 4.30, y0: .935, y1: 1.006 }, { s: 4.19, y0: .985, y1: 1.004 }], { hinten: true, teil: 3, reihen: 2 });
		k.fleck('trim', 0xd8d8d8, [{ u: .42, y0: .94, y1: .952 }, { u: .56, y0: .928, y1: .944 }], { hinten: true, versatz: .015 });
		k.fleck('trim', F.plastik, [{ x: -.58, y0: .29, y1: .40 }, { x: .58, y0: .29, y1: .40 }], { mitte: true, hinten: true, teil: 8 });
		for (const x of [.42, .52]) { k.kreis('chrom', F.chrom, { x, y: .345, r: .038 }, { mitte: true, hinten: true, versatz: .015 }); k.kreis('trim', 0x050505, { x, y: .345, r: .028 }, { mitte: true, hinten: true, versatz: .015 }); }
		rueckstrahler(k, .60, .82, .44);
		plakette(k, .87, true, .05);
		k.strich('trim', 0x050506, [[.60, .58], [.60, .90]], .01, { typ: 'x', hinten: true });
		k.strich('trim', 0x9a9da1, [[-.60, .80], [0, .795], [.60, .80]], .007, { typ: 'x', hinten: true, mitte: true }); // Kante quer über die Klappe
		k.spoiler(4.04, .10, .03);
		k.reling('chrom', F.silber, 2.05, 3.95, .012); // Reling wie auf dem Foto silbern (flach)
		k.flosse(3.75, F.glanz);
		fuge(k, [[1.30, .95], [1.29, .60], [1.31, .19]]); fuge(k, [[2.52, 1.0], [2.53, .55], [2.52, .19]]);
		fuge(k, [[3.46, 1.035], [3.42, .80], [3.20, .62], [3.10, .45], [3.09, .19]]);
		griff(k, 2.36, .915); griff(k, 3.27, .935);
		// Scharfe Sicke in der Flanke (typisch Leon)
		k.strich('trim', 0xb9bcbf, [[1.35, .80], [2.5, .835], [3.3, .875]], .008, { versatz: .003 });
	},
};

// ---------- BMW 3er Limousine E90 (2005–2011): 4,531 × 1,817 × 1,421 m, Radstand 2,760 m ----------
const E90 = {
	sicke: [[.4, .72], [1.3, .83], [2.6, .846], [4.4, .86]], stossfuge: true,
	name: 'e90', marke: 'bmw', L: 4.531, B: 1.817, H: 1.421, radstand: 2.760, vorn: 0.776, radR: 0.317, spur: 0.755, einzug: 0.55,
	felge: { typ: 'v', n: 7, zoll: 18, farbe: 0x41454a, bett: 0x1e2023 }, // dunkle Mehrspeichenfelgen (Foto, M-Paket)
	oben: [[0, .51], [.008, .64], [.025, .72], [.06, .755], [.15, .785], [.35, .805], [.75, .875], [1.15, .935], [1.36, .965], [1.55, 1.085], [1.85, 1.27], [2.1, 1.375], [2.28, 1.41], [2.6, 1.421], [3.0, 1.41], [3.35, 1.37], [3.5, 1.335], [3.8, 1.14], [3.98, 1.025], [4.25, 1.01], [4.42, .99], [4.48, .94], [4.505, .8], [4.52, .62], [4.531, .52]],
	schulter: [[0, .48], [.012, .62], [.03, .7], [.07, .74], [.16, .765], [.3, .78], [.75, .84], [1.2, .905], [1.5, .935], [2.6, .96], [3.6, .98], [4.0, .99], [4.3, .98], [4.42, .955], [4.48, .9], [4.505, .78], [4.531, .5]],
	unten: [[0, .33], [.02, .25], [.08, .2], [.3, .18], [.55, .165], [3.95, .165], [4.25, .22], [4.44, .28], [4.51, .33], [4.531, .37]],
	breite: [[0, .7385], [.012, .8085], [.035, .8485], [.08, .8735], [.18, .8935], [.4, .9045], [.6, .905], [.8, .9085], [3.7, .9085], [4.15, .89], [4.35, .84], [4.46, .77], [4.51, .68], [4.531, .58]],
	frontscheibe: [1.36, 2.12], heckscheibe: [3.50, 3.98], band: [1.37, 3.97],
	// Hintere Scheibe mit dem Gegenschwung am Fuß der Säule (Knick nach vorn)
	fenster: [
		{ u: [[1.66, .05], [2.58, .05]], o: [[1.66, .05], [1.76, .85], [2.58, .90]] },
		{ u: [[2.68, .05], [3.40, .05], [3.50, .40]], o: [[2.68, .90], [3.22, .88], [3.50, .40]] },
	],
	saeulen: [[2.58, 2.68]], fensterChrom: { rundum: true, farbe: 0x0b0c0e }, // Shadow Line: schwarze Fensterrahmen (M-Paket)
	spiegel: { s: 1.68, y: .985 }, sitzVorn: 2.42, sitzHinten: 3.18, sitzY: 0.47, bremslicht: { s: 3.60, y: 1.245, b: 0.42 },
	fein(k) {
		// Scheinwerfer: dunkles Innenleben, darin die Lichtringe mit Chromtuben; oben die helle „Augenbraue“
		k.fleck('trim', 0x16181b, [{ x: .37, y0: .665, y1: .712 }, { x: .47, y0: .652, y1: .728 }, { x: .62, y0: .648, y1: .738 }, { x: .75, y0: .658, y1: .742 }], { teil: 2, reihen: 1, versatz: .0105 });
		linse(k, { x: .47, y: .692, r: .04 }); linse(k, { x: .62, y: .692, r: .046 });
		k.fleck('trim', 0xd9dde2, [{ x: .38, y0: .716, y1: .724 }, { x: .50, y0: .731, y1: .739 }, { x: .66, y0: .742, y1: .75 }, { x: .77, y0: .748, y1: .755 }], { teil: 2, reihen: 1, versatz: .0125 });
		// Blinker im Kotflügel, Haubenfuge um die Nieren, Zierleiste in der Stoßstange
		k.fleck('trim', 0xe6e6e0, [{ s: 1.02, y0: .70, y1: .722 }, { s: 1.11, y0: .703, y1: .725 }], { reihen: 1, versatz: .005 });
		k.strich('trim', 0x050506, [[-.78, .752], [-.34, .742], [-.31, .748], [0, .752], [.31, .748], [.34, .742], [.78, .752]], .007, { typ: 'x', mitte: true });
		k.fleck('trim', 0x1b1c1f, [{ x: -.62, y0: .478, y1: .494 }, { x: .62, y0: .478, y1: .494 }], { mitte: true, teil: 8, reihen: 1, versatz: .006 });
		k.fleck('trim', 0x1b1c1f, [{ x: -.62, y0: .52, y1: .536 }, { x: .62, y0: .52, y1: .536 }], { mitte: true, hinten: true, teil: 8, reihen: 1, versatz: .006 });
		for (let i = -4; i <= 4; i++) k.fleck('trim', 0x2c2e32, [{ x: i * .085 - .005, y0: .272, y1: .368 }, { x: i * .085 + .005, y0: .272, y1: .368 }], { mitte: true, reihen: 1, versatz: .012 });
		// Rückleuchten: helle Lichtstäbe (waagerecht), dunklerer unterer Teil
		for (const y of [.875, .905]) k.fleck('trim', 0xe2513f, [{ x: .60, y0: y, y1: y + .011 }, { x: .73, y0: y, y1: y + .011 }, { s: 4.43, y0: y, y1: y + .011 }], { hinten: true, teil: 2, reihen: 1, versatz: .0125 });
		k.fleck('trim', F.rotdunkel, [{ x: .60, y0: .805, y1: .845 }, { x: .73, y0: .805, y1: .845 }, { s: 4.43, y0: .81, y1: .845 }], { hinten: true, teil: 2, reihen: 1, versatz: .0125 });
		sensoren(k, .50, [.30, .72], true);
		mulde(k, 2.47, .875); mulde(k, 3.32, .89); tankklappe(k, 3.92, .82);
	},
	details(k) {
		// Vorn: zwei Nieren mit Chromrahmen und senkrechten Stäben
		for (const v of [-1, 1]) {
			k.fleck('chrom', F.chrom, [{ x: v * .025, y0: .617, y1: .725 }, { x: v * .06, y0: .604, y1: .732 }, { x: v * .25, y0: .604, y1: .732 }, { x: v * .30, y0: .627, y1: .722 }], { mitte: true, reihen: 2 });
			k.fleck('trim', 0x050506, [{ x: v * .045, y0: .624, y1: .718 }, { x: v * .07, y0: .617, y1: .72 }, { x: v * .24, y0: .617, y1: .72 }, { x: v * .28, y0: .634, y1: .712 }], { mitte: true, reihen: 2, versatz: .01 });
			for (let i = 0; i < 5; i++) { const x = v * (.075 + i * .042); k.fleck('chrom', F.silber, [{ x: x - .005, y0: .62, y1: .718 }, { x: x + .005, y0: .62, y1: .718 }], { mitte: true, versatz: .013 }); }
		}
		plakette(k, .762, false, .04);
		// Scheinwerfer: langgezogen, oben mit „Augenbraue“, darin je zwei Lichtringe
		k.fleck('trim', F.lampe, [{ x: .34, y0: .66, y1: .715 }, { x: .46, y0: .645, y1: .73 }, { x: .62, y0: .642, y1: .742 }, { x: .77, y0: .652, y1: .748 }, { s: .13, y0: .665, y1: .735 }, { s: .27, y0: .71, y1: .755 }, { s: .38, y0: .745, y1: .76 }], { teil: 3, reihen: 2 });
		for (const [x, r] of [[.47, .04], [.62, .046]]) {
			k.kreis('lichtV', 0xffffff, { x, y: .692, r }, { versatz: .014 });
			k.kreis('trim', 0x2a2d31, { x, y: .692, r: r * .72 }, { versatz: .018 });
			k.kreis('lichtV', 0xffffff, { x, y: .692, r: r * .34 }, { versatz: .022 });
		}
		k.fleck('trim', F.plastik, [{ x: -.40, y0: .265, y1: .375 }, { x: .40, y0: .265, y1: .375 }], { mitte: true, teil: 8 });
		k.fleck('trim', F.plastik, [{ x: .52, y0: .28, y1: .37 }, { x: .78, y0: .30, y1: .39 }, { s: .14, y0: .32, y1: .39 }], { teil: 2 });
		k.kreis('lichtV', 0xffffff, { x: .66, y: .335, r: .036 }, { versatz: .015 });
		k.kennzeichen(.47, .745);
		// M-Frontschürze: tiefe schwarze Lippe unten, große seitliche Lufteinlässe
		k.kasten('trim', F.glanz, [1.22, 0.022, 0.1], [0, .215, .035], { spiegeln: false });
		k.fleck('trim', F.glanz, [{ x: -.76, y0: .27, y1: .385 }, { x: -.5, y0: .24, y1: .385 }, { x: .5, y0: .24, y1: .385 }, { x: .76, y0: .27, y1: .385 }], { mitte: true, teil: 6, versatz: .008 });
		// Heck: zweiteilige Rückleuchten in L-Form (außen hoch am Kotflügel, innen schmaler im Kofferraumdeckel)
		k.fleck('lichtH', 0xffffff, [{ x: .30, y0: .85, y1: .915 }, { x: .57, y0: .845, y1: .925 }, { x: .58, y0: .80, y1: .945 }, { x: .73, y0: .80, y1: .95 }, { s: 4.43, y0: .805, y1: .95 }, { s: 4.34, y0: .86, y1: .95 }, { s: 4.27, y0: .92, y1: .95 }], { hinten: true, teil: 3, reihen: 2 });
		k.fleck('trim', 0xd8d8d8, [{ x: .32, y0: .862, y1: .885 }, { x: .55, y0: .858, y1: .882 }], { hinten: true, versatz: .015 });
		k.strich('trim', 0x050506, [[.575, .62], [.575, .97]], .01, { typ: 'x', hinten: true }); // Fuge Kofferraumdeckel
		k.fleck('trim', F.plastik, [{ x: -.50, y0: .29, y1: .37 }, { x: .50, y0: .29, y1: .37 }], { mitte: true, hinten: true, teil: 8 });
		for (const x of [.50, .60]) { k.kreis('chrom', F.chrom, { x, y: .33, r: .04 }, { mitte: true, hinten: true, versatz: .015 }); k.kreis('trim', 0x050505, { x, y: .33, r: .03 }, { mitte: true, hinten: true, versatz: .015 }); }
		rueckstrahler(k, .50, .74, .44);
		plakette(k, .90, true, .04);
		k.flosse(3.25);
		fuge(k, [[1.36, .915], [1.35, .60], [1.37, .19]]); fuge(k, [[2.63, .955], [2.64, .55], [2.63, .19]]);
		fuge(k, [[3.50, .975], [3.47, .78], [3.26, .62], [3.125, .45], [3.115, .19]]);
		griff(k, 2.47, .875); griff(k, 3.32, .89);
	},
};

// ---------- VW Passat Variant B7 (2010–2014): 4,771 × 1,820 × 1,47 m (mit Reling 1,52), Radstand 2,712 m ----------
const PASSAT = {
	sicke: [[.4, .77], [1.4, .872], [2.7, .886], [4.6, .90]], stossfuge: true,
	name: 'passatb7', marke: 'vw', L: 4.771, B: 1.820, H: 1.52, radstand: 2.712, vorn: 0.948, radR: 0.322, spur: 0.772, einzug: 0.40,
	felge: { typ: 'einfach', n: 10, zoll: 17, farbe: 0xc9cdd2, breit: 0.042 }, // 10 breite, nach außen spitz zulaufende Speichen (Foto)
	oben: [[0, .52], [.008, .66], [.025, .75], [.06, .79], [.15, .825], [.35, .845], [.8, .92], [1.15, .975], [1.3, 1.0], [1.48, 1.11], [1.78, 1.3], [2.0, 1.4], [2.18, 1.445], [2.6, 1.47], [3.4, 1.467], [4.0, 1.445], [4.28, 1.415], [4.37, 1.385], [4.51, 1.2], [4.61, 1.05], [4.67, .98], [4.71, .9], [4.74, .72], [4.76, .6], [4.771, .52]],
	schulter: [[0, .49], [.012, .64], [.03, .73], [.07, .775], [.16, .805], [.3, .82], [.8, .875], [1.25, .95], [1.6, .985], [2.7, 1.005], [3.9, 1.03], [4.4, 1.03], [4.57, 1.0], [4.65, .95], [4.7, .88], [4.74, .7], [4.771, .5]],
	unten: [[0, .34], [.02, .26], [.08, .21], [.3, .19], [.6, .17], [4.15, .17], [4.45, .23], [4.66, .29], [4.75, .34], [4.771, .38]],
	// Draufsicht: breite, eher flache Front mit runden Ecken; Heck gerundet
	breite: [[0, .36], [.008, .44], [.025, .54], [.05, .625], [.09, .70], [.14, .765], [.2, .82], [.28, .862], [.38, .89], [.52, .904], [.95, .91], [4.0, .91], [4.3, .90], [4.46, .88], [4.56, .85], [4.64, .80], [4.69, .745], [4.73, .67], [4.755, .57], [4.771, .44]],
	frontscheibe: [1.30, 2.02], heckscheibe: [4.38, 4.61], band: [1.31, 4.60],
	fenster: [
		{ u: [[1.58, .05], [2.60, .05]], o: [[1.58, .05], [1.67, .86], [2.60, .90]] },
		{ u: [[2.70, .05], [3.56, .05]], o: [[2.70, .90], [3.56, .90]] },
		{ u: [[3.65, .05], [4.30, .06]], o: [[3.65, .90], [4.12, .88], [4.30, .06]] },
	],
	saeulen: [[2.60, 2.70], [3.56, 3.65]], fensterChrom: { rundum: true },
	spiegel: { s: 1.59, y: 1.03 }, sitzVorn: 2.40, sitzHinten: 3.22, innenEnde: 4.45, heckwischer: 0.62, bremslicht: { s: 4.462, y: 1.35, b: 0.36 },
	fein(k) {
		// Scheinwerfer: dunkles Innenleben mit zwei Linsen · Rückleuchten: helle Streifen, dunkler unterer Rand
		k.fleck('trim', 0x1a1c20, [{ u: .51, y0: .68, y1: .76 }, { u: .63, y0: .677, y1: .768 }, { u: .76, y0: .68, y1: .776 }, { u: .85, y0: .695, y1: .784 }], { teil: 2, reihen: 1, versatz: .0105 });
		linse(k, { u: .68, y: .72, r: .04 }); linse(k, { u: .56, y: .715, r: .028 });
		k.fleck('trim', 0xd9d6cc, [{ u: .79, y0: .70, y1: .76 }, { u: .85, y0: .71, y1: .77 }], { reihen: 1, versatz: .0125 }); // Blinker außen (klar, nicht orange)
		for (const y of [.935, .97]) k.fleck('trim', 0xe2513f, [{ u: .62, y0: y, y1: y + .011 }, { u: .76, y0: y, y1: y + .011 }, { u: .87, y0: y, y1: y + .011 }], { hinten: true, teil: 2, reihen: 1, versatz: .0125 });
		k.fleck('trim', F.rotdunkel, [{ u: .36, y0: .905, y1: .915 }, { u: .60, y0: .90, y1: .912 }, { u: .87, y0: .895, y1: .91 }], { hinten: true, teil: 3, reihen: 1, versatz: .0125 });
		for (let i = -5; i <= 5; i++) k.fleck('trim', 0x2c2e32, [{ x: i * .095 - .005, y0: .275, y1: .318 }, { x: i * .095 + .005, y0: .275, y1: .318 }], { mitte: true, reihen: 1, versatz: .012 });
		sensoren(k, .50, [.32, .72]); sensoren(k, .56, [.30, .70], true);
		mulde(k, 2.50, .915); mulde(k, 3.44, .93); tankklappe(k, 4.18, .85);
		k.fleck('chrom', F.chrom, [{ x: .34, y0: .30, y1: .345 }, { x: .50, y0: .30, y1: .345 }], { hinten: true, reihen: 1, versatz: .014 }); // Endrohrblende links und rechts
	},
	details(k) {
		// Vorn: breiter Grill mit vier Chromstäben, daneben eckige Scheinwerfer in einer Linie
		k.fleck('trim', 0x050506, [{ x: -.47, y0: .65, y1: .768 }, { x: .47, y0: .65, y1: .768 }], { mitte: true, teil: 8, reihen: 2 });
		for (let i = 0; i < 4; i++) k.fleck('chrom', F.chrom, [{ x: -.465, y0: .657 + i * .028, y1: .673 + i * .028 }, { x: .465, y0: .657 + i * .028, y1: .673 + i * .028 }], { mitte: true, teil: 8, versatz: .015 });
		// Chromrahmen oben und unten am Grill, Chromlinie unter dem Scheinwerfer (Foto)
		for (const [y0, y1] of [[.642, .652], [.768, .778]]) k.fleck('chrom', F.chrom, [{ x: -.47, y0, y1 }, { x: .47, y0, y1 }], { mitte: true, teil: 8, versatz: .014 });
		k.fleck('chrom', F.chrom, [{ u: .50, y0: .652, y1: .662 }, { u: .63, y0: .649, y1: .659 }, { u: .76, y0: .652, y1: .662 }, { u: .85, y0: .668, y1: .678 }, { u: .89, y0: .72, y1: .73 }], { teil: 3, versatz: .016 });
		plakette(k, .71, false, .062);
		k.fleck('trim', F.lampe, [{ u: .49, y0: .66, y1: .767 }, { u: .63, y0: .657, y1: .774 }, { u: .76, y0: .66, y1: .782 }, { u: .85, y0: .675, y1: .79 }, { u: .89, y0: .73, y1: .80 }, { s: .50, y0: .78, y1: .806 }], { teil: 3, reihen: 2 });
		k.kreis('lichtV', 0xffffff, { u: .68, y: .72, r: .04 }, { versatz: .015 });
		k.kreis('lichtV', 0xffffff, { u: .56, y: .715, r: .028 }, { versatz: .015 });
		k.fleck('lichtV', 0xffffff, [{ u: .50, y0: .662, y1: .672 }, { u: .63, y0: .659, y1: .669 }, { u: .76, y0: .662, y1: .673 }], { teil: 2, versatz: .015 }); // Tagfahrlicht-Leiste unten
		k.strich('trim', 0x050506, [[-.48, .782], [0, .79], [.48, .782]], .008, { typ: 'x', mitte: true }); // Fuge der Motorhaube
		k.fleck('trim', F.plastik, [{ x: -.56, y0: .27, y1: .385 }, { x: .56, y0: .27, y1: .385 }], { mitte: true, teil: 8 });
		k.fleck('chrom', F.chrom, [{ x: -.55, y0: .322, y1: .334 }, { x: .55, y0: .322, y1: .334 }], { mitte: true, teil: 8, versatz: .015 });
		k.fleck('trim', F.plastik, [{ u: .62, y0: .30, y1: .38 }, { u: .76, y0: .30, y1: .39 }, { u: .86, y0: .32, y1: .39 }], { teil: 3 });
		k.fleck('lichtV', 0xffffff, [{ u: .66, y0: .325, y1: .36 }, { u: .78, y0: .33, y1: .365 }], { teil: 2, versatz: .015 });
		k.fleck('chrom', F.chrom, [{ u: .55, y0: .322, y1: .334 }, { u: .72, y0: .322, y1: .334 }, { u: .86, y0: .33, y1: .342 }], { teil: 3, versatz: .015 }); // Chromlinie läuft bis um die Ecke
		k.kennzeichen(.50, .725);
		// Heck: breite, liegende Rückleuchten, innen in der Klappe weitergeführt
		k.fleck('lichtH', 0xffffff, [{ u: .34, y0: .905, y1: .985 }, { u: .60, y0: .90, y1: 1.0 }, { u: .76, y0: .895, y1: 1.012 }, { u: .87, y0: .895, y1: 1.015 }, { s: 4.47, y0: .93, y1: 1.015 }, { s: 4.37, y0: .985, y1: 1.013 }], { hinten: true, teil: 3, reihen: 2 });
		k.fleck('trim', 0xd8d8d8, [{ u: .36, y0: .915, y1: .94 }, { u: .58, y0: .912, y1: .94 }], { hinten: true, teil: 2, versatz: .015 });
		k.strich('trim', 0x050506, [[.635, .60], [.635, 1.02]], .01, { typ: 'x', hinten: true });
		k.fleck('chrom', F.chrom, [{ x: -.30, y0: .80, y1: .815 }, { x: .30, y0: .80, y1: .815 }], { mitte: true, hinten: true, teil: 6, versatz: .01 }); // Chromleiste über dem Kennzeichen
		k.fleck('trim', F.plastik, [{ x: -.55, y0: .30, y1: .39 }, { x: .55, y0: .30, y1: .39 }], { mitte: true, hinten: true, teil: 8 });
		k.fleck('chrom', F.chrom, [{ x: -.60, y0: .43, y1: .442 }, { x: .60, y0: .43, y1: .442 }], { mitte: true, hinten: true, teil: 8, versatz: .01 });
		rueckstrahler(k, .58, .78, .47);
		plakette(k, .885, true, .055);
		k.spoiler(4.38, .08, .025);
		k.reling('chrom', F.silber, 2.15, 4.28, .014);
		k.flosse(4.05);
		fuge(k, [[1.45, .965], [1.44, .60], [1.46, .195]]); fuge(k, [[2.65, 1.0], [2.66, .55], [2.65, .195]]);
		fuge(k, [[3.62, 1.025], [3.58, .80], [3.38, .64], [3.245, .46], [3.235, .195]]);
		griff(k, 2.50, .915, 'chrom', F.chrom); griff(k, 3.44, .93, 'chrom', F.chrom);
		k.fleck('chrom', F.chrom, [{ s: 1.46, y0: .30, y1: .315 }, { s: 3.28, y0: .30, y1: .315 }], { teil: 8, versatz: .006 }); // Chromleiste unten an den Türen
	},
};

// ---------- Audi A4 allroad B9 nach Facelift (ab 2019): 4,762 × 1,847 × 1,493 m, Radstand 2,818 m, höhergelegt ----------
const ALLROAD = {
	sicke: [[.4, .80], [1.4, .905], [2.8, .915], [4.5, .935]], sickeTief: .017, stossfuge: true,
	name: 'a4allroad', marke: 'audi', L: 4.762, B: 1.847, H: 1.493, radstand: 2.818, vorn: 0.886, radR: 0.339, spur: 0.782, einzug: 0.52, radluft: 0.065, reifenBreite: 0.245,
	felge: { typ: 'y', n: 5, zoll: 18, farbe: 0xaeb2b7, bett: 0x3a3d41 },
	oben: [[0, .54], [.008, .68], [.025, .77], [.06, .81], [.15, .845], [.35, .865], [.8, .945], [1.2, 1.01], [1.38, 1.035], [1.56, 1.145], [1.86, 1.325], [2.1, 1.425], [2.28, 1.46], [2.7, 1.472], [3.4, 1.46], [3.95, 1.425], [4.22, 1.39], [4.31, 1.36], [4.47, 1.18], [4.59, 1.05], [4.65, .99], [4.7, .92], [4.735, .76], [4.752, .64], [4.762, .56]],
	schulter: [[0, .51], [.012, .66], [.03, .75], [.07, .795], [.16, .825], [.3, .84], [.8, .905], [1.3, .985], [1.65, 1.02], [2.8, 1.04], [3.9, 1.065], [4.38, 1.065], [4.55, 1.02], [4.64, .965], [4.69, .9], [4.73, .74], [4.762, .54]],
	unten: [[0, .37], [.02, .3], [.08, .25], [.3, .235], [.6, .215], [4.15, .215], [4.45, .27], [4.65, .32], [4.74, .37], [4.762, .41]],
	breite: [[0, .7535], [.012, .8235], [.035, .8635], [.08, .8885], [.18, .9085], [.4, .9195], [.6, .92], [.89, .9235], [4.0, .9235], [4.4, .905], [4.58, .86], [4.69, .79], [4.74, .71], [4.762, .62]],
	frontscheibe: [1.38, 2.12], heckscheibe: [4.32, 4.59], band: [1.39, 4.58],
	// Stark geneigte hintere Säule
	fenster: [
		{ u: [[1.66, .05], [2.68, .05]], o: [[1.66, .05], [1.75, .86], [2.68, .90]] },
		{ u: [[2.78, .05], [3.62, .05]], o: [[2.78, .90], [3.62, .90]] },
		{ u: [[3.71, .05], [4.33, .07]], o: [[3.71, .90], [4.08, .87], [4.33, .07]] },
	],
	saeulen: [[2.68, 2.78], [3.62, 3.71]], fensterChrom: { rundum: true, farbe: F.silber },
	spiegel: { s: 1.67, y: 1.065, kappe: F.silber }, sitzVorn: 2.46, sitzHinten: 3.28, sitzY: 0.54, innenEnde: 4.42, heckwischer: 0.6, bremslicht: { s: 4.424, y: 1.322, b: 0.4 },
	fein(k) {
		// Scheinwerfer: dunkles Innenleben, Linse, kantige Lichtmodule · Rahmen des Grills doppelt · Leuchtenband hinten
		k.fleck('trim', 0x16181b, [{ x: .52, y0: .708, y1: .744 }, { x: .62, y0: .70, y1: .746 }, { x: .77, y0: .703, y1: .752 }], { teil: 2, reihen: 1, versatz: .0105 });
		linse(k, { x: .65, y: .728, r: .024 });
		k.fleck('lichtV', 0xffffff, [{ x: .545, y0: .714, y1: .738 }, { x: .585, y0: .714, y1: .738 }], { reihen: 1, versatz: .015 });
		for (const y of [.50, .56, .62, .68]) k.fleck('trim', 0x1d1f22, [{ x: -.38, y0: y, y1: y + .008 }, { x: .38, y0: y, y1: y + .008 }], { mitte: true, teil: 4, reihen: 1, versatz: .0125 }); // Querstege im Grill
		for (const y of [.968, 1.0]) k.fleck('trim', 0xe2513f, [{ x: .34, y0: y, y1: y + .009 }, { x: .58, y0: y + .003, y1: y + .012 }, { x: .76, y0: y + .006, y1: y + .015 }], { hinten: true, teil: 2, reihen: 1, versatz: .0125 });
		k.fleck('trim', 0xe6e6e0, [{ s: 1.12, y0: .80, y1: .815 }, { s: 1.22, y0: .803, y1: .818 }], { reihen: 1, versatz: .005 }); // Blinker im Kotflügel
		sensoren(k, .60, [.36, .74]); sensoren(k, .62, [.30, .72], true);
		mulde(k, 2.58, .945); mulde(k, 3.51, .96); tankklappe(k, 4.16, .88);
	},
	details(k) {
		const kunst = F.dunkelgrau; // unlackierte Beplankung
		// Vorn: großer sechseckiger Grill, flach und breit, mit senkrechten Chromstäben (allroad)
		const sechs = (d) => [{ x: -.46 + d, y0: .66, y1: .68 }, { x: -.40 + d * .6, y0: .54, y1: .765 - d }, { x: -.33 + d * .5, y0: .43 + d, y1: .765 - d }, { x: .33 - d * .5, y0: .43 + d, y1: .765 - d }, { x: .40 - d * .6, y0: .54, y1: .765 - d }, { x: .46 - d, y0: .66, y1: .68 }];
		k.fleck('chrom', F.silber, sechs(0), { mitte: true, teil: 3, reihen: 3 });
		k.fleck('trim', 0x060607, sechs(.02), { mitte: true, teil: 3, reihen: 3, versatz: .01 });
		for (let i = -6; i <= 6; i++) { const x = i * .056, u = Math.abs(i) > 5 ? .50 : .455; k.fleck('chrom', F.silber, [{ x: x - .006, y0: u, y1: .742 }, { x: x + .006, y0: u, y1: .742 }], { mitte: true, reihen: 3, versatz: .014 }); }
		plakette(k, .715, false, .045);
		// Scheinwerfer: schmal, Unterkante gestuft, Tagfahrlicht als Striche oben
		k.fleck('trim', F.lampe, [{ x: .50, y0: .705, y1: .765 }, { x: .62, y0: .695, y1: .775 }, { x: .78, y0: .698, y1: .79 }, { s: .13, y0: .71, y1: .785 }, { s: .26, y0: .755, y1: .815 }, { s: .38, y0: .805, y1: .825 }], { teil: 3, reihen: 2 });
		k.kreis('lichtV', 0xffffff, { x: .65, y: .728, r: .028 }, { versatz: .015 });
		for (let i = 0; i < 4; i++) k.fleck('lichtV', 0xffffff, [{ x: .51 + i * .06, y0: .748 + i * .004, y1: .76 + i * .004 }, { x: .555 + i * .06, y0: .75 + i * .004, y1: .762 + i * .004 }], { versatz: .015 });
		// Seitliche Lufteinlässe, untere Beplankung mit silbernem Unterfahrschutz
		k.fleck('trim', F.plastik, [{ x: .56, y0: .46, y1: .52 }, { x: .64, y0: .43, y1: .56 }, { x: .78, y0: .45, y1: .57 }, { s: .13, y0: .47, y1: .57 }], { teil: 2 });
		k.fleck('trim', kunst, [{ x: -.78, y0: .31, y1: .385 }, { x: -.5, y0: .285, y1: .385 }, { x: .5, y0: .285, y1: .385 }, { x: .78, y0: .31, y1: .385 }], { mitte: true, teil: 4 });
		k.fleck('trim', kunst, [{ x: .78, y0: .31, y1: .385 }, { s: .14, y0: .30, y1: .40 }, { s: .47, y0: .255, y1: .40 }], { teil: 3, versatz: .01 });
		k.fleck('chrom', F.silber, [{ x: -.42, y0: .30, y1: .345 }, { x: .42, y0: .30, y1: .345 }], { mitte: true, teil: 6, versatz: .012 });
		k.kennzeichen(.52, .775);
		// Heck: schmale Rückleuchten, dazwischen Chromspange (Facelift)
		k.fleck('lichtH', 0xffffff, [{ x: .30, y0: .955, y1: 1.01 }, { x: .58, y0: .945, y1: 1.03 }, { x: .76, y0: .935, y1: 1.04 }, { s: 4.675, y0: .935, y1: 1.04 }, { s: 4.59, y0: .965, y1: 1.045 }, { s: 4.50, y0: 1.02, y1: 1.045 }], { hinten: true, teil: 3, reihen: 2 });
		k.fleck('chrom', F.chrom, [{ x: -.30, y0: .975, y1: .99 }, { x: .30, y0: .975, y1: .99 }], { mitte: true, hinten: true, teil: 6, versatz: .01 });
		k.strich('trim', 0x050506, [[.60, .64], [.60, 1.05]], .01, { typ: 'x', hinten: true });
		k.fleck('trim', kunst, [{ x: -.78, y0: .36, y1: .50 }, { x: -.5, y0: .33, y1: .50 }, { x: .5, y0: .33, y1: .50 }, { x: .78, y0: .36, y1: .50 }], { mitte: true, hinten: true, teil: 4 });
		k.fleck('trim', kunst, [{ x: .78, y0: .36, y1: .50 }, { s: 4.63, y0: .33, y1: .50 }, { s: 4.28, y0: .25, y1: .45 }], { hinten: true, teil: 3, versatz: .01 });
		k.fleck('chrom', F.silber, [{ x: -.44, y0: .345, y1: .40 }, { x: .44, y0: .345, y1: .40 }], { mitte: true, hinten: true, teil: 6, versatz: .012 });
		k.fleck('chrom', F.chrom, [{ x: .50, y0: .365, y1: .435 }, { x: .68, y0: .375, y1: .435 }], { hinten: true, versatz: .014 }); // Endrohrblenden
		k.fleck('trim', 0x050505, [{ x: .515, y0: .377, y1: .424 }, { x: .665, y0: .385, y1: .424 }], { hinten: true, versatz: .017 });
		rueckstrahler(k, .54, .76, .53);
		plakette(k, .90, true, .045);
		k.spoiler(4.32, .11, .03);
		k.reling('chrom', F.silber, 2.2, 4.2, .045);
		k.flosse(4.0);
		// Seite: Radläufe und Schweller aus Kunststoff, silberne Einlage im Schweller
		k.radlauf(kunst, .075, .014);
		k.fleck('trim', kunst, [{ s: 1.29, y0: .225, y1: .345 }, { s: 3.30, y0: .225, y1: .345 }], { teil: 10, versatz: .012 });
		k.fleck('chrom', F.silber, [{ s: 1.50, y0: .27, y1: .30 }, { s: 3.10, y0: .27, y1: .30 }], { teil: 8, versatz: .016 });
		fuge(k, [[1.45, .995], [1.44, .65], [1.45, .35]]); fuge(k, [[2.73, 1.035], [2.74, .60], [2.73, .35]]);
		fuge(k, [[3.69, 1.06], [3.65, .85], [3.44, .72], [3.25, .56], [3.24, .35]]);
		griff(k, 2.58, .945); griff(k, 3.51, .96);
	},
};

// ---------- VW Golf 8 R-Line, Fünftürer (ab 2020): 4,284 × 1,789 × 1,456 m, Radstand 2,636 m ----------
const GOLF8 = {
	sicke: [[.4, .76], [1.3, .866], [2.6, .876], [4.1, .90]], sickeTief: .015, stossfuge: true,
	name: 'golf8', marke: 'vw', L: 4.284, B: 1.789, H: 1.456, radstand: 2.636, vorn: 0.855, radR: 0.317, spur: 0.770, einzug: 0.38,
	felge: { typ: 'doppel', n: 5, zoll: 17, farbe: 0xd2d6da, bett: 0x1b1c1f },
	// flachere, tiefer heruntergezogene Nase als beim Golf 7
	oben: [[0, .47], [.008, .60], [.025, .675], [.06, .722], [.15, .79], [.45, .885], [.7, .94], [1.03, .995], [1.14, 1.015], [1.31, 1.11], [1.61, 1.29], [1.83, 1.40], [2.0, 1.44], [2.42, 1.456], [3.02, 1.446], [3.47, 1.41], [3.72, 1.375], [3.785, 1.335], [3.925, 1.145], [4.03, 1.0], [4.13, .93], [4.2, .86], [4.245, .7], [4.27, .6], [4.284, .52]],
	schulter: [[0, .45], [.012, .585], [.03, .66], [.07, .705], [.16, .765], [.3, .815], [.7, .90], [1.1, .965], [1.4, .99], [2.4, 1.005], [3.4, 1.03], [3.82, 1.02], [3.99, .975], [4.1, .915], [4.19, .85], [4.245, .69], [4.284, .5]],
	unten: [[0, .32], [.02, .25], [.08, .20], [.3, .18], [.55, .165], [3.78, .165], [4.03, .215], [4.2, .275], [4.265, .33], [4.284, .37]],
	breite: [[0, .33], [.008, .41], [.025, .51], [.05, .60], [.09, .685], [.14, .755], [.2, .81], [.28, .852], [.38, .878], [.52, .889], [.855, .8945], [3.52, .8945], [3.82, .887], [3.97, .865], [4.07, .835], [4.14, .795], [4.19, .745], [4.235, .675], [4.265, .575], [4.284, .42]],
	frontscheibe: [1.14, 1.85], heckscheibe: [3.795, 4.03], band: [1.15, 4.02],
	// Vier Türen: Fenster der Vordertür, der Hintertür und das kleine Dreieck in der hinteren Säule
	fenster: [
		{ u: [[1.42, .05], [2.44, .05]], o: [[1.42, .05], [1.50, .86], [2.44, .90]] },
		{ u: [[2.54, .05], [3.28, .05]], o: [[2.54, .90], [3.28, .88]] },
		{ u: [[3.36, .06], [3.66, .10]], o: [[3.36, .86], [3.52, .80], [3.66, .10]] },
	],
	saeulen: [[2.44, 2.54], [3.28, 3.36]],
	spiegel: { s: 1.42, y: 1.035 }, sitzVorn: 2.27, sitzHinten: 3.07, heckwischer: 0.62, bremslicht: { s: 3.909, y: 1.292, b: 0.32 },
	fein(k) {
		// LED-Scheinwerfer: je zwei kantige Lichtmodule im dunklen Gehäuse · Rückleuchten: heller Lichtleiter oben, dunkler Streifen unten
		for (const [u0, u1] of [[.47, .545], [.60, .69]]) k.fleck('lichtV', 0xffffff, [{ u: u0, y0: .672, y1: .704 }, { u: u1, y0: .674, y1: .71 }], { teil: 1, reihen: 1, versatz: .015 });
		k.fleck('chrom', F.chrom, [{ u: .455, y0: .666, y1: .71 }, { u: .56, y0: .668, y1: .716 }, { u: .585, y0: .668, y1: .716 }, { u: .705, y0: .67, y1: .722 }], { teil: 1, reihen: 1, versatz: .0125 });
		k.fleck('trim', 0xe2513f, [{ u: .38, y0: .938, y1: .947 }, { u: .56, y0: .95, y1: .96 }, { u: .74, y0: .96, y1: .97 }, { u: .86, y0: .964, y1: .974 }], { hinten: true, teil: 2, reihen: 1, versatz: .0125 });
		k.fleck('trim', F.rotdunkel, [{ u: .38, y0: .897, y1: .91 }, { u: .60, y0: .884, y1: .90 }, { u: .86, y0: .877, y1: .895 }], { hinten: true, teil: 3, reihen: 1, versatz: .0125 });
		// Wabengitter im Lufteinlass (gekreuzte schräge Stege), Parksensoren, Griffmulden, Tankklappe
		for (let i = -7; i <= 7; i++) for (const v of [-1, 1]) k.strich('trim', 0x3d4046, [[i * .08 - v * .035, .25], [i * .08 + v * .035, .42]], .006, { typ: 'x', mitte: true, versatz: .012 });
		sensoren(k, .52, [.34, .72]); sensoren(k, .52, [.30, .70], true);
		mulde(k, 2.33, .905); mulde(k, 3.13, .925); tankklappe(k, 3.60, .82);
	},
	details(k) {
		// Vorn: sehr flache Scheinwerfer, dazwischen ein schmaler schwarzer Schlitz mit durchgehender Lichtleiste
		k.fleck('trim', F.glanz, [{ x: -.38, y0: .642, y1: .70 }, { x: .38, y0: .642, y1: .70 }], { mitte: true, teil: 8 });
		k.fleck('chrom', F.chrom, [{ x: -.38, y0: .676, y1: .684 }, { x: .38, y0: .676, y1: .684 }], { mitte: true, teil: 8, versatz: .011 });
		k.fleck('lichtV', 0xffffff, [{ x: -.38, y0: .648, y1: .658 }, { x: .38, y0: .648, y1: .658 }], { mitte: true, teil: 8, versatz: .015 });
		plakette(k, .70, false, .058);
		k.fleck('trim', 0x23262a, [{ u: .37, y0: .644, y1: .70 }, { u: .52, y0: .64, y1: .714 }, { u: .68, y0: .643, y1: .728 }, { u: .80, y0: .658, y1: .742 }, { u: .865, y0: .70, y1: .754 }, { s: .50, y0: .736, y1: .762 }], { teil: 3, reihen: 2 });
		k.fleck('lichtV', 0xffffff, [{ u: .38, y0: .647, y1: .657 }, { u: .52, y0: .643, y1: .654 }, { u: .68, y0: .646, y1: .658 }, { u: .80, y0: .661, y1: .674 }, { u: .86, y0: .70, y1: .716 }], { teil: 2, versatz: .015 }); // Tagfahrlicht, läuft in die Lichtleiste
		k.strich('trim', 0x9a9da1, [[-.42, .726], [0, .733], [.42, .726]], .007, { typ: 'x', mitte: true }); // Fuge der Motorhaube
		// R-Line-Stoßstange: breiter schwarzer Lufteinlass über fast die ganze Breite, seitlich glänzende Luftleitflügel
		k.fleck('trim', F.plastik, [{ x: -.64, y0: .30, y1: .40 }, { x: -.56, y0: .24, y1: .43 }, { x: .56, y0: .24, y1: .43 }, { x: .64, y0: .30, y1: .40 }], { mitte: true, teil: 5 });
		k.fleck('trim', F.glanz, [{ u: .66, y0: .25, y1: .30 }, { u: .74, y0: .245, y1: .46 }, { u: .82, y0: .27, y1: .47 }, { u: .865, y0: .33, y1: .46 }], { teil: 2 });
		k.fleck('trim', F.glanz, [{ x: -.60, y0: .205, y1: .235 }, { x: .60, y0: .205, y1: .235 }], { mitte: true, teil: 8, versatz: .01 }); // Frontlippe
		k.kennzeichen(.53, .70);
		// Heck: schmale, liegende Rückleuchten, außen um die Ecke gezogen
		k.fleck('lichtH', 0xffffff, [{ u: .36, y0: .895, y1: .95 }, { u: .52, y0: .885, y1: .962 }, { u: .68, y0: .877, y1: .972 }, { u: .80, y0: .872, y1: .978 }, { u: .87, y0: .875, y1: .978 }, { s: 3.955, y0: .92, y1: .976 }], { hinten: true, teil: 3, reihen: 2 });
		k.fleck('trim', 0xd8d8d8, [{ u: .40, y0: .912, y1: .928 }, { u: .52, y0: .905, y1: .922 }], { hinten: true, versatz: .015 });
		// Diffusor glänzend schwarz, darin links und rechts eine Chromblende
		k.fleck('trim', F.glanz, [{ x: -.66, y0: .30, y1: .40 }, { x: -.58, y0: .27, y1: .43 }, { x: .58, y0: .27, y1: .43 }, { x: .66, y0: .30, y1: .40 }], { mitte: true, hinten: true, teil: 5 });
		k.fleck('chrom', F.chrom, [{ x: .36, y0: .315, y1: .385 }, { x: .40, y0: .305, y1: .39 }, { x: .56, y0: .31, y1: .39 }, { x: .60, y0: .325, y1: .38 }], { hinten: true, reihen: 1, versatz: .014 });
		k.fleck('trim', 0x050505, [{ x: .385, y0: .325, y1: .375 }, { x: .41, y0: .32, y1: .378 }, { x: .55, y0: .322, y1: .378 }, { x: .58, y0: .335, y1: .37 }], { hinten: true, reihen: 1, versatz: .017 });
		rueckstrahler(k, .60, .80, .46);
		plakette(k, .84, true, .055);
		k.strich('trim', 0x9a9da1, [[.50, .58], [.50, .87]], .009, { typ: 'x', hinten: true }); // Fuge der Heckklappe
		k.strich('trim', 0x9a9da1, [[-.50, .575], [0, .57], [.50, .575]], .008, { typ: 'x', hinten: true, mitte: true });
		k.spoiler(3.795, .115, .03);
		k.flosse(3.47, F.glanz);
		// Seite: zwei Türen je Seite, Griffe, glänzende Schwellerleiste
		fuge(k, [[1.27, .955], [1.26, .60], [1.28, .20]]); fuge(k, [[2.49, 1.0], [2.50, .55], [2.49, .20]]);
		fuge(k, [[3.33, 1.025], [3.31, .86], [3.20, .70], [3.09, .50], [3.08, .20]]);
		griff(k, 2.33, .905); griff(k, 3.13, .925);
		k.fleck('trim', F.glanz, [{ s: 1.26, y0: .17, y1: .21 }, { s: 3.08, y0: .17, y1: .21 }], { teil: 8, versatz: .008 });
	},
};

// ---------- Škoda Citigo, Fünftürer (2012–2019): 3,563 × 1,641 × 1,478 m, Radstand 2,420 m ----------
const CITIGO = {
	sicke: [[.4, .76], [1, .838], [2, .852], [3.4, .87]], sickeTief: .009, stossfuge: true,
	name: 'citigo', marke: 'skoda', L: 3.563, B: 1.641, H: 1.478, radstand: 2.420, vorn: 0.588, radR: 0.293, spur: 0.712, einzug: 0.36, reifenBreite: 0.175,
	felge: { typ: 'kappe', n: 7, zoll: 14, farbe: 0xb9bdc2, bett: 0x8e9398 },
	// kurze, steile Haube, fast senkrechtes Heck
	oben: [[0, .50], [.008, .62], [.025, .70], [.06, .75], [.15, .80], [.35, .862], [.60, .93], [.80, .98], [.84, .995], [1.0, 1.11], [1.3, 1.30], [1.5, 1.40], [1.66, 1.447], [2.0, 1.474], [2.6, 1.478], [3.05, 1.456], [3.22, 1.43], [3.285, 1.40], [3.37, 1.20], [3.455, .99], [3.50, .91], [3.535, .76], [3.553, .6], [3.563, .5]],
	schulter: [[0, .47], [.012, .60], [.03, .68], [.07, .73], [.16, .775], [.3, .82], [.6, .892], [.85, .94], [1.2, .955], [2.2, .965], [3.0, .985], [3.3, .985], [3.42, .95], [3.49, .88], [3.535, .72], [3.563, .48]],
	unten: [[0, .34], [.02, .27], [.08, .22], [.3, .20], [.45, .18], [3.15, .18], [3.35, .23], [3.48, .29], [3.545, .34], [3.563, .38]],
	breite: [[0, .30], [.008, .38], [.025, .47], [.05, .55], [.09, .63], [.14, .69], [.2, .74], [.28, .78], [.38, .805], [.5, .817], [.6, .8205], [3.0, .8205], [3.2, .812], [3.32, .79], [3.4, .76], [3.46, .71], [3.505, .65], [3.535, .57], [3.563, .44]],
	frontscheibe: [.84, 1.52], heckscheibe: [3.29, 3.455], band: [.85, 3.445],
	// Hintertür: Die Fensterbrüstung steigt nach hinten an
	fenster: [
		{ u: [[1.04, .05], [1.92, .05]], o: [[1.04, .05], [1.13, .86], [1.92, .90]] },
		{ u: [[2.02, .05], [2.44, .05], [2.76, .34]], o: [[2.02, .90], [2.76, .88]] },
	],
	saeulen: [[1.92, 2.02]],
	spiegel: { s: 1.05, y: .995 }, sitzVorn: 1.62, sitzHinten: 2.42, innenEnde: 3.22, heckwischer: 0.6, bremslicht: { s: 3.372, y: 1.375, b: 0.26 },
	fein(k) {
		// Scheinwerfer: dunkles Innenleben, große Linse, Blinker außen · Rückleuchten: heller Bogen (C-Form), dunkler Kern
		k.fleck('trim', 0x1a1c20, [{ u: .37, y0: .662, y1: .708 }, { u: .47, y0: .652, y1: .738 }, { u: .60, y0: .658, y1: .762 }, { u: .70, y0: .678, y1: .778 }], { teil: 2, reihen: 1, versatz: .0105 });
		linse(k, { u: .56, y: .705, r: .043 }); linse(k, { u: .43, y: .695, r: .026 });
		k.fleck('trim', 0xe6a23a, [{ u: .66, y0: .70, y1: .765 }, { u: .72, y0: .715, y1: .775 }], { reihen: 1, versatz: .0125 });
		k.fleck('trim', F.rotdunkel, [{ u: .60, y0: .84, y1: .94 }, { u: .70, y0: .83, y1: .95 }], { hinten: true, reihen: 1, versatz: .0125 });
		k.fleck('trim', 0xe2513f, [{ u: .57, y0: .955, y1: .968 }, { u: .66, y0: .965, y1: .978 }, { u: .74, y0: .97, y1: .983 }], { hinten: true, reihen: 1, versatz: .0125 });
		for (let i = -4; i <= 4; i++) k.fleck('trim', 0x2c2e32, [{ x: i * .085 - .005, y0: .305, y1: .415 }, { x: i * .085 + .005, y0: .305, y1: .415 }], { mitte: true, reihen: 1, versatz: .012 });
		sensoren(k, .46, [.28, .58], true);
		mulde(k, 1.78, .885); mulde(k, 2.60, .905); tankklappe(k, 3.20, .80, .07, 0x4a4c50);
	},
	details(k) {
		// Vorn: schmaler Grill mit Chromrahmen und senkrechten Stäben, große kantige Scheinwerfer, die in die Haube laufen
		k.fleck('chrom', F.chrom, [{ x: -.31, y0: .655, y1: .70 }, { x: -.25, y0: .598, y1: .706 }, { x: .25, y0: .598, y1: .706 }, { x: .31, y0: .655, y1: .70 }], { mitte: true, teil: 3, reihen: 2 });
		k.fleck('trim', 0x050506, [{ x: -.292, y0: .656, y1: .69 }, { x: -.24, y0: .61, y1: .694 }, { x: .24, y0: .61, y1: .694 }, { x: .292, y0: .656, y1: .69 }], { mitte: true, teil: 3, reihen: 2, versatz: .01 });
		for (let i = -5; i <= 5; i++) k.fleck('chrom', F.silber, [{ x: i * .045 - .004, y0: .614, y1: .69 }, { x: i * .045 + .004, y0: .614, y1: .69 }], { mitte: true, reihen: 1, versatz: .013 });
		plakette(k, .745, false, .04);
		k.fleck('trim', F.lampe, [{ u: .34, y0: .65, y1: .70 }, { u: .46, y0: .638, y1: .74 }, { u: .60, y0: .642, y1: .768 }, { u: .70, y0: .662, y1: .786 }, { u: .75, y0: .70, y1: .792 }, { s: .36, y0: .768, y1: .80 }], { teil: 3, reihen: 2 });
		k.kreis('lichtV', 0xffffff, { u: .56, y: .705, r: .043 }, { versatz: .015 });
		k.kreis('lichtV', 0xffffff, { u: .43, y: .695, r: .026 }, { versatz: .015 });
		k.strich('trim', 0x9a9da1, [[-.33, .722], [0, .728], [.33, .722]], .007, { typ: 'x', mitte: true }); // Fuge der Motorhaube
		// Unterer Lufteinlass: breites schwarzes Trapez, außen Nebelleuchten in schwarzen Einsätzen
		k.fleck('trim', F.plastik, [{ x: -.44, y0: .34, y1: .40 }, { x: -.38, y0: .295, y1: .425 }, { x: .38, y0: .295, y1: .425 }, { x: .44, y0: .34, y1: .40 }], { mitte: true, teil: 4 });
		k.fleck('trim', F.plastik, [{ u: .50, y0: .32, y1: .40 }, { u: .58, y0: .305, y1: .42 }, { u: .68, y0: .32, y1: .42 }], { teil: 2 });
		k.kreis('lichtV', 0xffffff, { u: .59, y: .362, r: .034 }, { versatz: .015 });
		k.kennzeichen(.52, .70);
		// Heck: hohe Rückleuchten an den Ecken, schwarzer Einsatz unten in der Stoßstange
		k.fleck('lichtH', 0xffffff, [{ u: .55, y0: .81, y1: .965 }, { u: .64, y0: .79, y1: .985 }, { u: .73, y0: .785, y1: .99 }, { s: 3.455, y0: .80, y1: .99 }, { s: 3.39, y0: .87, y1: .985 }], { hinten: true, teil: 3, reihen: 3 });
		k.fleck('trim', 0xd8d8d8, [{ u: .565, y0: .80, y1: .83 }, { u: .64, y0: .793, y1: .825 }], { hinten: true, reihen: 1, versatz: .015 });
		k.fleck('trim', F.plastik, [{ x: -.50, y0: .30, y1: .40 }, { x: .50, y0: .30, y1: .40 }], { mitte: true, hinten: true, teil: 8 });
		rueckstrahler(k, .46, .64, .44);
		plakette(k, .86, true, .042);
		k.strich('trim', 0x9a9da1, [[.52, .56], [.52, .98]], .009, { typ: 'x', hinten: true }); // Fuge der Heckklappe
		k.strich('trim', 0x9a9da1, [[-.52, .555], [0, .55], [.52, .555]], .008, { typ: 'x', hinten: true, mitte: true });
		k.spoiler(3.29, .085, .02);
		// Seite: zwei Türen je Seite, Griffe in Wagenfarbe
		fuge(k, [[1.0, .935], [.985, .62], [.99, .21]]); fuge(k, [[1.97, .96], [1.98, .55], [1.97, .21]]);
		fuge(k, [[2.81, .975], [2.79, .80], [2.68, .66], [2.61, .47], [2.60, .21]]);
		griff(k, 1.78, .885); griff(k, 2.60, .905);
	},
};

export const MODELLE = { golf7: GOLF, leonst: LEON, e90: E90, passatb7: PASSAT, a4allroad: ALLROAD, golf8: GOLF8, citigo: CITIGO, ...ALLTAG };
