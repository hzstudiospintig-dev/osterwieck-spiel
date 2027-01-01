// Drei erfundene Sportwagen (Rennmodus): keine echten Marken, keine Logos (nur abgewandelte Embleme im GTA-Stil, embleme.js), nur der Baukasten
// aus karosserie.js. Seit 28.12.2026 ausgearbeitet: details() = auch von weitem sichtbar, fein() = nur aus der Nähe (Fugen, Lamellen, Endrohre).
// Seit 08.12.2026: Fornace 8 (roter Mittelmotor-Keil), Taurino Mantis (gelbgrüner Keil), Pfeiler RS (silberner Heckmotor-Wagen mit Flügel).
// Sitzhöhe: Die Sitze und die Figur liegen UNTER dem Dach. sitzY (Hüfthöhe der Sitzenden, Standard bei Alltagsautos 0,5) ist hier je Modell tief,
// die Gürtellinie (gurt) liegt höchstens 0,43 m unter dem Dach, denn die Sitzlehnen im Baukasten reichen 0,40 m über die Gürtellinie.
// Art-Nummern im Netz und im Fahrzeug-Menü: SPORT_ART0 … SPORT_ART0 + 2, direkt hinter den Motorrädern (Hinten anfügen, nie umsortieren).
// Maße s/y/x wie in modelle.js (s = Abstand vom Bug, y = Höhe, Fahrtrichtung +Z). Fahrphysik: Datenblatt `technik` wie bei den
// Serienautos (stimmeAb in autos.js), dazu `fahr` mit mehr Zugkraft und mehr Seitenhalt als die Alltagsautos.
import { Auto, LICHT_AUS, kennzeichen } from '../autos.js';
import { baueKarosserie, FARBE as F } from './karosserie.js';

// Die Hülle aus Eckwerten: L, W (halbe Breite), nase/heck = Höhe der Seitenlinie an den Enden, wsFuss/dachA/dachE/hsEnde = s-Werte der Kabine
function koerper(P) {
	const { L, W, H } = P;
	const oben = [[0, P.nase - 0.02], [0.008, P.nase + 0.1], [0.025, P.nase + 0.2], [0.07, P.nase + 0.27], [0.25, P.haube[0]], [P.wsFuss * 0.5, P.haube[1]], [P.wsFuss, P.haube[2]],
		[P.dachA - 0.3, H - 0.17], [P.dachA, H - 0.075], [P.dachA + 0.35, H - 0.01], [(P.dachA + P.dachE) / 2, H], [P.dachE, H - 0.02], [P.hsEnde - 0.3, P.deck + 0.1], [P.hsEnde, P.deck + 0.025],
		[L - 0.18, P.deck], [L - 0.06, P.deck - 0.13], [L - 0.012, P.deck - 0.33], [L, P.deck - 0.43]];
	const schulter = [[0, P.nase - 0.05], [0.012, P.nase + 0.07], [0.04, P.nase + 0.17], [0.1, P.nase + 0.23], [0.4, P.gurt[0]], [P.wsFuss, P.gurt[1]], [P.dachA, P.gurt[2]], [P.hsEnde - 0.3, P.gurt[3]],
		[L - 0.2, P.gurt[3] - 0.02], [L - 0.07, P.gurt[3] - 0.12], [L, P.gurt[3] - 0.42]];
	const unten = [[0, 0.31], [0.02, 0.24], [0.08, 0.18], [0.3, 0.14], [0.55, 0.125], [L - 0.7, 0.125], [L - 0.35, 0.17], [L - 0.12, 0.25], [L - 0.03, 0.31], [L, 0.35]];
	const breite = [[0, W * 0.34], [0.008, W * 0.44], [0.03, W * 0.6], [0.07, W * 0.73], [0.14, W * 0.83], [0.3, W * 0.915], [0.55, W * 0.97], [1.0, W], [L - 1.0, W], [L - 0.5, W * 0.985],
		[L - 0.25, W * 0.94], [L - 0.12, W * 0.87], [L - 0.04, W * 0.75], [L, W * 0.54]];
	return { oben, schulter, unten, breite };
}

const SCHWARZ = 0x08090a, FUGE = 0x050506;
// Bausteine für Sport- und Driftwagen: u = Abstand von der Wagenmitte (läuft um die runde Ecke), s = Seite, x = gerade von vorn/hinten
export const feld = (m, mat, farbe, spalten, o = {}) => m.fleck(mat, farbe, spalten.map(([u, y0, y1]) => ({ [o.achse || 'u']: u, y0, y1 })), { teil: 3, ...o });
// Lamellen in einem dunklen Feld: n waagerechte Streben zwischen y0 und y1
export const lamellen = (m, u0, u1, y0, y1, n, o = {}) => { for (let i = 1; i <= n; i++) { const y = y0 + (y1 - y0) * i / (n + 1); feld(m, 'trim', o.farbe ?? 0x2b2d31, [[u0, y - 0.004, y + 0.004], [u1, y - 0.004, y + 0.004]], { versatz: 0.012, reihen: 1, ...o }); } };
// Endrohr: Ring mit Tiefe, ragt etwas heraus
export function endrohr(m, x, y, r = 0.045, s = null, farbe = 0xb9bdc2) {
	if (s === null) { s = m.L - 0.01; while (m.fB(s) < x + r * 0.6) s -= 0.01; } // sitzt dort, wo die Stoßstange an dieser Stelle endet
	for (const v of [1, -1]) {
		const R = (ra, ri, z0, z1, hex) => { const N = 14, S = m.sam.chrom.farbe(hex); for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2, p = (q, w, z) => [v * x + Math.cos(w) * q, y + Math.sin(w) * q, m.Z(z)], n = Math.sign(ra - ri) || 1, na = [Math.cos(a) * n, Math.sin(a) * n, ra === ri ? 0 : -1], nb = [Math.cos(b) * n, Math.sin(b) * n, na[2]]; S.flaeche(p(ra, a, z0), p(ra, b, z0), p(ri, b, z1), p(ri, a, z1), na, nb, nb, na); } };
		R(r, r, s - 0.16, s + 0.02, farbe); R(r, r * 0.82, s + 0.02, s + 0.021, farbe); R(r * 0.82, 0.001, s + 0.005, s - 0.02, 0x060607);
		if (x === 0) break;
	}
}
// Flügelprofil: gewölbtes Blatt mit Endplatten; form = 'schwan' (Stützen greifen von oben) oder 'stuetze'
export function fluegelBlatt(m, o) {
	const { b, tiefe = 0.3, y, s, yDeck, hex = 0x0c0d0f, sx = b * 0.28, schwan = false, platte = 0.13 } = o, S = m.sam.trim, n = 5, kante = [];
	for (let i = 0; i <= n; i++) { const t = i / n; kante.push([s - tiefe / 2 + tiefe * t, y - 0.03 * Math.sin(Math.PI * t) + 0.05 * t * t, 0.022 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.08)) + 0.004]); }
	for (let i = 0; i < n; i++) { const [s0, y0, d0] = kante[i], [s1, y1, d1] = kante[i + 1], h = b / 2; S.farbe(hex).platt([h, y0 + d0, m.Z(s0)], [h, y1 + d1, m.Z(s1)], [-h, y1 + d1, m.Z(s1)], [-h, y0 + d0, m.Z(s0)], [0, 1, 0]); S.platt([h, y0 - d0 * 0.4, m.Z(s0)], [h, y1 - d1 * 0.4, m.Z(s1)], [-h, y1 - d1 * 0.4, m.Z(s1)], [-h, y0 - d0 * 0.4, m.Z(s0)], [0, -1, 0]); }
	m.kasten('trim', hex, [0.012, platte, tiefe * 1.12], [b / 2, y + 0.01, s + 0.01]);
	if (schwan) { m.kasten('trim', hex, [0.014, y - yDeck + 0.06, 0.1], [sx, (y + yDeck) / 2 + 0.03, s - tiefe / 2 - 0.05], { rx: 0.25 }); m.kasten('trim', hex, [0.014, 0.03, tiefe * 0.62], [sx, y + 0.045, s - tiefe * 0.28]); } else m.kasten('trim', hex, [0.018, y - yDeck + 0.02, tiefe * 0.5], [sx, (y + yDeck) / 2 - 0.01, s], { rx: 0.2 });
}
// Frontlippe/Splitter: flache Platte entlang der Draufsicht, ragt „raus“ Meter vor die Stoßstange
export function splitter(m, y, raus = 0.05, bisS = 0.42, hex = 0x0b0c0d) {
	const S = m.sam.trim, n = 12, pk = []; for (let i = 0; i <= n; i++) { const s = bisS * (i / n) ** 2; pk.push([m.fB(s), s]); }
	const aus = ([x, s], v) => [x + raus * v * Math.min(1, x / 0.6) * 0.5, y, m.Z(s) + raus * v * (1 - s / bisS * 0.7)];
	S.farbe(hex); const c = [0, y, m.Z(-raus)]; let vor = null;
	for (const q of pk) { const a = aus(q, 1), i = [Math.max(0, q[0] - 0.12), y, m.Z(q[1] + 0.12)]; if (vor) { S.platt(vor[0], a, i, vor[1], [0, 1, 0], true); S.platt([vor[0][0], y - 0.014, vor[0][2]], [a[0], y - 0.014, a[2]], a, vor[0], [a[0], 0, a[2] - m.Z(1)], true); } else S.platt(c, a, i, [0, y, m.Z(0.12)], [0, 1, 0], true), S.platt([0, y - 0.014, c[2]], [a[0], y - 0.014, a[2]], a, c, [0, 0, 1], true); vor = [a, i]; }
}

export function modell(P) { // auch für die Driftwagen (driftwagen.js)
	const { L, W } = P, k = koerper(P), tuerV = P.tuer?.[0] ?? P.wsFuss + 0.12, tuerH = P.tuer?.[1] ?? P.dachE + 0.02;
	return {
		name: P.name, tueren: 2, L, B: W * 2, H: P.H, radstand: P.radstand, vorn: P.vorn, radR: P.radR, spur: P.spur ?? W - 0.15, einzug: P.einzug ?? 0.4, reifenBreite: P.reifen, felge: P.felge,
		...k, ...(P.unten ? { unten: P.unten } : {}), kotfluegel: P.kotfluegel, huefte: P.huefte, sicke: P.sicke, sickeTief: P.sickeTief ?? 0.02, radlippe: P.radlippe ?? 0.014,
		frontscheibe: [P.wsFuss, P.dachA + 0.25], heckscheibe: P.heckscheibe ?? [P.dachE + 0.2, P.hsEnde], band: [P.wsFuss + 0.01, P.hsEnde - 0.01],
		fenster: P.fenster ?? [{ u: [[P.wsFuss + 0.17, 0.05], [P.dachE + 0.45, 0.05]], o: [[P.wsFuss + 0.17, 0.05], [P.wsFuss + 0.27, 0.8], [P.dachA + 0.35, 0.92], [P.dachE, 0.9], [P.dachE + 0.45, 0.05]] }],
		saeulen: P.saeulen ?? [], innenEnde: P.innenEnde, sitzFarbe: P.sitzFarbe,
		spiegel: { s: P.wsFuss + 0.2, y: P.gurt[1] + 0.12, kappe: P.spiegel ?? 0x0a0b0c }, sitzVorn: P.sitze[0], sitzHinten: P.sitze[0] + 0.02, sitzY: P.sitzY, // zwei Sitze: die hinteren Lehnen liegen deckungsgleich hinter den vorderen
		details(m) {
			P.details?.(m, P);
			m.kennzeichen(P.kzV ?? 0.5, P.kzH ?? P.deck - 0.2);
			if (P.marke) { m.emblem(P.marke, P.emblem?.[0] ?? P.nase + 0.05); m.emblem(P.marke, P.emblem?.[1] ?? P.deck - 0.05, true, 0.8); }
			if (P.vinyl) P.vinyl(m, P); // Folierung (Driftwagen)
		},
		fein(m) { // nur aus der Nähe: Fugen von Türen, Haube und Stoßstangen, Griffe, Schweller
			const g = s => m.ring(s)[7][1], y0 = P.schwellerY ?? 0.2;
			m.strich('trim', FUGE, [[tuerV, g(tuerV) - 0.03], [tuerV - 0.02, 0.5], [tuerV + 0.05, y0 + 0.03]], 0.007);
			m.strich('trim', FUGE, [[tuerH, g(tuerH) - 0.02], [tuerH + 0.03, 0.55], [tuerH - 0.1, y0 + 0.03]], 0.007);
			m.strich('trim', FUGE, [[tuerV + 0.05, y0 + 0.03], [tuerH - 0.1, y0 + 0.03]], 0.006);
			const gr = tuerH - 0.16; m.fleck('trim', SCHWARZ, [{ s: gr - 0.09, y0: g(gr) - 0.115, y1: g(gr) - 0.08 }, { s: gr + 0.07, y0: g(gr) - 0.11, y1: g(gr) - 0.07 }], { teil: 2, reihen: 1, versatz: 0.004 });
			m.strich('trim', FUGE, [[P.vorn - P.radR - 0.05, P.radR + 0.16], [P.vorn - P.radR - 0.2, P.nase + 0.09]], 0.006);
			m.strich('trim', FUGE, [[P.vorn + P.radstand + P.radR + 0.05, P.radR + 0.16], [L - 0.26, P.deck - 0.22]], 0.006);
			P.fein?.(m, P);
		},
	};
}

export const SPORT_MODELLE = {
	// Mittelmotor-Coupé: hohe Kotflügel über tiefer Haube, Kabine weit vorn, großer Einlass vor dem Hinterrad, breite Hüften, Motor unter Glas
	fornace: modell({ name: 'fornace', marke: 'fornace', L: 4.60, W: 0.965, H: 1.20, radstand: 2.65, vorn: 0.98, radR: 0.34, reifen: 0.29, spur: 0.825, nase: 0.38, haube: [0.66, 0.72, 0.8], wsFuss: 1.5, dachA: 2.05, dachE: 2.5, hsEnde: 3.55, deck: 0.93,
		gurt: [0.66, 0.74, 0.76, 0.9], sitze: [2.3], sitzY: 0.14, einzug: 0.55, kotfluegel: [[0.35, 0], [0.62, 0.035], [0.98, 0.055], [1.3, 0.03], [1.55, 0]], huefte: [[0.4, 0], [0.98, 0.025], [1.5, 0], [2.6, 0], [3.2, 0.03], [3.65, 0.045], [4.1, 0.02], [4.5, 0]],
		sicke: [[0.4, 0.56], [1.2, 0.58], [2.4, 0.62], [3.1, 0.72], [4.4, 0.74]], sickeTief: 0.035, kzV: 0.34, kzH: 0.62, emblem: [0.5, 0.8], tuer: [1.55, 2.72], schwellerY: 0.2,
		details(m, P) {
			// Bug: breites dunkles Maul mit Lackzunge in der Mitte, außen senkrechte Einlässe; schmale L-Scheinwerfer auf dem Kotflügel
			feld(m, 'trim', SCHWARZ, [[-0.36, 0.27, 0.4], [0.36, 0.27, 0.4]], { achse: 'x', mitte: true, teil: 8 });
			feld(m, 'trim', SCHWARZ, [[0.44, 0.27, 0.41], [0.62, 0.27, 0.45], [0.78, 0.28, 0.47], [0.86, 0.31, 0.44]]);
			feld(m, 'trim', 0x101216, [[0.5, 0.53, 0.575], [0.64, 0.545, 0.63], [0.78, 0.57, 0.68], [0.86, 0.6, 0.705], [0.905, 0.66, 0.715]], { reihen: 3, neig: 0.9 });
			feld(m, 'lichtV', 0xffffff, [[0.56, 0.558, 0.578], [0.68, 0.578, 0.605], [0.8, 0.61, 0.64]], { teil: 2, versatz: 0.015, neig: 0.9 });
			feld(m, 'trim', SCHWARZ, [[2.82, 0.5, 0.56], [2.98, 0.42, 0.7], [3.1, 0.42, 0.72], [3.2, 0.52, 0.7]], { achse: 's', reihen: 3 }); // seitlicher Einlass
			// Heck: zwei runde Leuchten je Seite, dunkles Gitterband, hoher Diffusor
			feld(m, 'trim', SCHWARZ, [[-0.8, 0.68, 0.84], [0.8, 0.68, 0.84]], { achse: 'x', mitte: true, hinten: true, teil: 12 });
			for (const x of [0.42, 0.62]) { m.kreis('lichtH', 0xffffff, { x, y: 0.765, r: 0.066 }, { hinten: true, versatz: 0.013, n: 12 }); }
			feld(m, 'trim', SCHWARZ, [[-0.7, 0.24, 0.46], [0.7, 0.24, 0.46]], { achse: 'x', mitte: true, hinten: true, teil: 8 });
		},
		fein(m, P) {
			splitter(m, 0.215, 0.045); lamellen(m, -0.34, 0.34, 0.27, 0.4, 3, { achse: 'x', mitte: true, teil: 6 }); lamellen(m, 0.46, 0.82, 0.29, 0.43, 2);
			for (const u of [0.66, 0.78]) m.kreis('chrom', 0xe3e6ea, { u, y: 0.6 + (u - 0.66) * 0.35, r: 0.022 }, { versatz: 0.0145, neig: 0.9 });
			for (const x of [0.42, 0.62]) { m.kreis('trim', 0x2a0506, { x, y: 0.765, r: 0.036 }, { hinten: true, versatz: 0.015, n: 10 }); m.kreis('trim', 0xe9e4df, { x, y: 0.765, r: 0.018 }, { hinten: true, versatz: 0.0165 }); }
			lamellen(m, -0.4, 0.4, 0.68, 0.84, 4, { achse: 'x', mitte: true, hinten: true, teil: 6 });
			for (const x of [-0.45, -0.27, -0.09, 0.09, 0.27, 0.45]) m.kasten('trim', 0x141518, [0.014, 0.1, 0.2], [x, 0.285, P.L - 0.1], { spiegeln: false });
			for (const x of [0.5, 0.62]) endrohr(m, x, 0.44, 0.045);
			// Motorabdeckung: Lamellen über dem Heckfenster, Haubenauslass vorn
			for (let i = 0; i < 6; i++) { const s = 2.95 + i * 0.1; m.kasten('trim', 0x0d0e10, [0.98 - i * 0.05, 0.012, 0.05], [0, m.fO(s) + 0.012, s], { spiegeln: false, rx: 0.1 }); }
			for (const x of [0.2]) m.kasten('trim', SCHWARZ, [0.26, 0.006, 0.12], [x, m.fO(0.78) + 0.001, 0.78], { rx: 0.09 });
			feld(m, 'trim', 0x0d0e10, [[1.45, 0.14, 0.2], [2.98, 0.14, 0.2]], { achse: 's', teil: 8, versatz: 0.02 }); // Schwellerleiste
		},
		felge: { typ: 'v', n: 5, zoll: 20, farbe: 0x2b2d31, bett: 0x15161a } }),
	// Keil aus einem Strich vom Bug bis zum Dach, kantige Flächen, sechseckige Einlässe, Y-Leuchten, Lamellen über dem Motor
	taurino: modell({ name: 'taurino', marke: 'taurino', L: 4.52, W: 0.965, H: 1.17, radstand: 2.62, vorn: 0.94, radR: 0.345, reifen: 0.3, spur: 0.82, nase: 0.32, haube: [0.6, 0.69, 0.78], wsFuss: 1.35, dachA: 2.1, dachE: 2.5, hsEnde: 3.7, deck: 0.92,
		gurt: [0.6, 0.72, 0.76, 0.9], sitze: [2.3], sitzY: 0.11, einzug: 0.62, kotfluegel: [[0.35, 0], [0.6, 0.03], [0.94, 0.045], [1.25, 0.02], [1.45, 0]], huefte: [[0.4, 0], [0.94, 0.02], [1.4, 0], [2.7, 0], [3.3, 0.04], [3.75, 0.05], [4.2, 0.02], [4.5, 0]],
		sicke: [[0.4, 0.5], [1.2, 0.53], [2.5, 0.6], [3.2, 0.74], [4.4, 0.78]], sickeTief: 0.04, kzV: 0.31, kzH: 0.5, emblem: [0.47, 0.84], tuer: [1.5, 2.66],
		fenster: [{ u: [[1.55, 0.05], [2.62, 0.05]], o: [[1.55, 0.05], [1.68, 0.7], [2.3, 0.92], [2.5, 0.85], [2.62, 0.05]] }, { u: [[2.72, 0.12], [3.05, 0.4]], o: [[2.72, 0.7], [2.8, 0.72], [3.05, 0.4]] }], saeulen: [[2.62, 2.72]],
		details(m, P) {
			feld(m, 'trim', SCHWARZ, [[0.3, 0.3, 0.33], [0.42, 0.24, 0.4], [0.7, 0.24, 0.44], [0.84, 0.3, 0.42]]); // sechseckige Einlässe außen
			feld(m, 'trim', SCHWARZ, [[-0.28, 0.24, 0.27], [0.28, 0.24, 0.27]], { achse: 'x', mitte: true, teil: 6 });
			feld(m, 'trim', 0x0e1013, [[0.44, 0.45, 0.49], [0.6, 0.465, 0.56], [0.78, 0.5, 0.63], [0.9, 0.57, 0.655]], { reihen: 3, neig: 0.9 });
			feld(m, 'lichtV', 0xffffff, [[0.5, 0.475, 0.49], [0.68, 0.505, 0.522], [0.86, 0.6, 0.612]], { teil: 2, versatz: 0.015, neig: 0.9 }); feld(m, 'lichtV', 0xffffff, [[0.66, 0.507, 0.522], [0.78, 0.515, 0.527]], { teil: 2, versatz: 0.015, neig: 0.9 }); // Y
			feld(m, 'trim', SCHWARZ, [[2.8, 0.44, 0.46], [2.95, 0.34, 0.6], [3.12, 0.36, 0.7], [3.2, 0.5, 0.7]], { achse: 's', reihen: 3 });
			feld(m, 'trim', SCHWARZ, [[-0.86, 0.62, 0.8], [-0.5, 0.56, 0.8], [0.5, 0.56, 0.8], [0.86, 0.62, 0.8]], { achse: 'x', mitte: true, hinten: true, teil: 5 });
			feld(m, 'lichtH', 0xffffff, [[0.46, 0.7, 0.722], [0.66, 0.705, 0.727], [0.82, 0.76, 0.785]], { hinten: true, versatz: 0.013 }); feld(m, 'lichtH', 0xffffff, [[0.64, 0.7, 0.722], [0.82, 0.665, 0.69]], { hinten: true, versatz: 0.013 });
			feld(m, 'trim', SCHWARZ, [[-0.66, 0.24, 0.42], [0.66, 0.24, 0.42]], { achse: 'x', mitte: true, hinten: true, teil: 8 });
		},
		fein(m, P) {
			splitter(m, 0.205, 0.055); lamellen(m, 0.42, 0.78, 0.25, 0.41, 3);
			for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) m.kasten('trim', 0x141518, [0.014, 0.1, 0.22], [x, 0.28, P.L - 0.11], { spiegeln: false });
			for (let i = -6; i <= 6; i++) m.strich('trim', 0x33353a, [[i * 0.07 - 0.03, 0.59], [i * 0.07 + 0.03, 0.69]], 0.006, { typ: 'x', hinten: true, mitte: true, versatz: 0.012 }); // Gitter
			endrohr(m, 0.24, 0.62, 0.05); endrohr(m, 0.35, 0.62, 0.04);
			for (let i = 0; i < 5; i++) { const s = 2.78 + i * 0.17; m.kasten('trim', 0x0d0e10, [0.94 - i * 0.04, 0.014, 0.12], [0, m.fO(s) + 0.022, s], { spiegeln: false, rx: 0.02 }); }
			for (const v of [0.32]) m.strich('trim', FUGE, [[0.25, m.fO(0.25)], [0.3, m.fO(0.3)]], 0.005);
			feld(m, 'trim', 0x0d0e10, [[1.42, 0.13, 0.19], [2.95, 0.13, 0.22]], { achse: 's', teil: 8, versatz: 0.02 });
			m.kasten('trim', 0x0c0d0f, [1.5, 0.016, 0.13], [0, P.deck + 0.015, P.L - 0.17], { spiegeln: false, rx: 0.14 }); // Abrisskante
		},
		felge: { typ: 'doppel', n: 5, zoll: 20, farbe: 0x1f2124, bett: 0x15161a } }),
	// Heckmotor-Coupé: runde Scheinwerfer auf hohen Kotflügeln, tiefere Haube, Dach fließt bis zum Heck, sehr breite Hüften, Schwanenhals-Flügel
	pfeiler: modell({ name: 'pfeiler', marke: 'pfeiler', L: 4.57, W: 0.93, H: 1.28, radstand: 2.46, vorn: 1.02, radR: 0.345, reifen: 0.3, spur: 0.78, nase: 0.46, haube: [0.74, 0.8, 0.88], wsFuss: 1.5, dachA: 2.05, dachE: 2.6, hsEnde: 3.75, deck: 0.94,
		gurt: [0.74, 0.84, 0.88, 0.93], sitze: [2.25], sitzY: 0.19, einzug: 0.62, kotfluegel: [[0.2, 0.02], [0.45, 0.075], [0.8, 0.085], [1.2, 0.05], [1.5, 0]], huefte: [[0.5, 0], [1.02, 0.02], [1.5, 0], [2.5, 0], [3.1, 0.035], [3.48, 0.055], [4.0, 0.035], [4.5, 0]],
		sicke: [[0.4, 0.62], [1.5, 0.66], [3.0, 0.7], [4.4, 0.72]], sickeTief: 0.02, kzV: 0.42, kzH: 0.5, emblem: [0.62, 0.83], tuer: [1.62, 2.72], spiegel: 0x111214,
		details(m, P) {
			m.kreis('trim', 0x14161a, { u: 0.69, y: 0.69, r: 0.115 }, { neig: 0.6, versatz: 0.006, n: 14, reihen: 3 }); m.kreis('chrom', 0xc9ced4, { u: 0.69, y: 0.69, r: 0.103 }, { neig: 0.6, versatz: 0.0105, n: 14, reihen: 3 }); m.kreis('trim', 0x1b1e23, { u: 0.69, y: 0.69, r: 0.093 }, { neig: 0.6, versatz: 0.0125, n: 14, reihen: 3 });
			for (const [a, b] of [[-0.035, 0.035], [0.035, 0.035], [-0.035, -0.035], [0.035, -0.035]]) m.kreis('lichtV', 0xffffff, { u: 0.69 + a, y: 0.69 + b, r: 0.022 }, { neig: 0.6, versatz: 0.015 });
			feld(m, 'trim', SCHWARZ, [[-0.42, 0.25, 0.36], [0.42, 0.25, 0.36]], { achse: 'x', mitte: true, teil: 8 }); feld(m, 'trim', SCHWARZ, [[0.5, 0.26, 0.4], [0.68, 0.27, 0.43], [0.84, 0.3, 0.42]]);
			feld(m, 'lichtV', 0xffffff, [[0.52, 0.445, 0.458], [0.76, 0.46, 0.473]], { teil: 2, versatz: 0.014 });
			feld(m, 'trim', 0x2a0506, [[-0.48, 0.7, 0.745], [0.48, 0.7, 0.745]], { achse: 'x', mitte: true, hinten: true, teil: 8 }); feld(m, 'lichtH', 0xffffff, [[-0.48, 0.713, 0.732], [0.48, 0.713, 0.732]], { achse: 'x', mitte: true, hinten: true, teil: 8, versatz: 0.013 }); feld(m, 'trim', 0x2a0506, [[0.5, 0.7, 0.745], [0.84, 0.69, 0.76]], { hinten: true, teil: 5 }); feld(m, 'lichtH', 0xffffff, [[0.5, 0.713, 0.732], [0.82, 0.71, 0.742]], { hinten: true, teil: 5, versatz: 0.013 }); // durchgehendes Lichtband
			feld(m, 'trim', SCHWARZ, [[-0.62, 0.24, 0.4], [0.62, 0.24, 0.4]], { achse: 'x', mitte: true, hinten: true, teil: 8 }); feld(m, 'trim', SCHWARZ, [[0.7, 0.36, 0.56], [0.78, 0.36, 0.56]], { hinten: true });
			fluegelBlatt(m, { b: 1.72, tiefe: 0.32, y: 1.26, s: P.L - 0.3, yDeck: 0.92, schwan: true, sx: 0.42, platte: 0.2 });
		},
		fein(m, P) {
			splitter(m, 0.215, 0.06); lamellen(m, -0.4, 0.4, 0.25, 0.36, 2, { achse: 'x', mitte: true, teil: 6 }); lamellen(m, 0.52, 0.8, 0.28, 0.41, 2);
			for (const x of [0.2]) for (let i = 0; i < 2; i++) m.kasten('trim', SCHWARZ, [0.3, 0.006, 0.05], [x, m.fO(0.62 + i * 0.09) + 0.002, 0.62 + i * 0.09], { rx: 0.08 }); // Haubennüstern
			for (let i = 0; i < 6; i++) m.kasten('trim', SCHWARZ, [0.13, 0.006, 0.022], [0.72, m.ring(0.86 + i * 0.05)[7][1] + 0.1, 0.86 + i * 0.05], { rz: -0.12 }); // Radhaus-Entlüftung auf dem Kotflügel
			for (let i = 0; i < 7; i++) { const s = 3.62 + i * 0.075; m.kasten('trim', 0x0d0e10, [0.95, 0.008, 0.03], [0, m.fO(s) + 0.006, s], { spiegeln: false, rx: 0.2 }); } // Lüftungsgitter am Heck
			endrohr(m, 0.075, 0.33, 0.055);
			for (const x of [0.3, 0.45]) m.kasten('trim', 0x141518, [0.014, 0.1, 0.2], [x, 0.285, P.L - 0.1]);
			feld(m, 'trim', 0x0d0e10, [[1.5, 0.14, 0.2], [2.95, 0.14, 0.2]], { achse: 's', teil: 8, versatz: 0.02 });
			feld(m, 'trim', SCHWARZ, [[3.02, 0.55, 0.66], [3.09, 0.53, 0.7]], { achse: 's' }); // Einlass in der Hüfte
		},
		felge: { typ: 'doppel', n: 5, zoll: 20, farbe: 0xb4b8be, bett: 0x15161a } }),
};

// Datenblatt (erfunden, in der Klasse echter Sportwagen). fahr: mehr Zugkraft (zug) und Seitenhalt (griffV/griffH) als die Serienautos
export const SPORT_ART0 = 11;
export const SPORTWAGEN = [
	{ modell: 'fornace', typ: 'coupe', farbe: 0xc4161c, metallic: true, name: 'Fornace 8 rot', kz: 'HZ OW 111', antrieb: 'heck', fahr: { zug: 11, griffV: 1.24, griffH: 1.3, rutschH: 0.34, traege: 0.95, driftlust: 0.65 },
		technik: { motor: 'V8 Biturbo, 530 kW (720 PS), Mittelmotor, 7-Gang DKG', kw: 530, kg: 1440, vmax: 330, null100: 2.9, cwA: 0.62 }, kurz: 'Mittelmotor · schnellster' },
	{ modell: 'taurino', typ: 'coupe', farbe: 0xa6d117, metallic: true, name: 'Taurino Mantis grün', kz: 'HZ OW 112', antrieb: 'allrad', fahr: { zug: 12, griffV: 1.28, griffH: 1.38, traege: 1.1 },
		technik: { motor: 'V10 Sauger, 470 kW (640 PS), Allrad, 7-Gang DKG', kw: 470, kg: 1420, vmax: 325, null100: 2.9, cwA: 0.6 }, kurz: 'Allrad · Keil' },
	{ modell: 'pfeiler', typ: 'coupe', farbe: 0xc3c7cc, metallic: true, name: 'Pfeiler RS silber', kz: 'HZ OW 113', antrieb: 'heck', fahr: { zug: 10, griffV: 1.3, griffH: 1.42, rutschH: 0.3, traege: 0.85, driftlust: 0.7 },
		technik: { motor: 'Boxer 4,0 l Sauger, 386 kW (525 PS), Heckmotor, 7-Gang DKG', kw: 386, kg: 1450, vmax: 295, null100: 3.2, cwA: 0.7 }, kurz: 'Heckmotor · Flügel · wendig' },
];
export const baueSportModell = (spec, glanz = false) => baueKarosserie(SPORT_MODELLE[spec.modell], { farbe: spec.farbe, metallic: spec.metallic, kzMaterial: kennzeichen(spec.kz), glanz, lichtAus: LICHT_AUS });

// Ein Sportwagen ist ein Auto mit anderem Datenblatt (class Sport extends Auto), alles Übrige (Netz, Rammen, Licht, Tuning) läuft wie bei den Autos.
export class Sport extends Auto {
	constructor(id, scene, opt = {}) {
		const art = opt.art ?? SPORT_ART0;
		super(id, scene, { art, spec: SPORTWAGEN[art - SPORT_ART0], baue: baueSportModell, kz: opt.kz, glanz: !!opt.glanz });
		this.istSport = true;
		this.sitze = this.sitze.slice(0, 2); this.plaetze = this.plaetze.slice(0, 2); // Sportwagen: zwei Sitze
	}
}
