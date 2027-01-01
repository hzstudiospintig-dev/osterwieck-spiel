// Wernigerode, Paket „bahn“ (31.12.2026): neue HSB-Dampflokwerkstatt am Westerntor (Bau 2020–22, Unter den Zindeln 12), ersetzt die geratene Glaskiste aus wernigerode_gewerbe.js.
// Quellen: Umriss OSM-Weg 994006865 (daten/wernigerode_bahn_lod.json), Höhen aus dem Oberflächenmodell (DOM, nach 2022): Halle 14,2 m mit Lichtband, Nordannex 8,2 m, Ostteil 9–12 m;
// Aussehen nach Commons „Dampflokwerkstatt HSB Wernigerode 2023“ (dunkler anthrazitfarbener Klinker, roter Rahmenbogen um die gebogene Glasfront am Westende der Südfront, Schriftzug,
// rot gerahmtes Fensterband, graue Trapezblech-Obergeschosse mit hellem Fensterstreifen, Edelstahlschornsteine, Kopfsteinpflaster, schwarze Zylinderleuchten) und
// Beschreibung auf bahndampf.de / hsb-wr.de (70 × 35 m, vier Gleise, Besuchergalerie im 2. OG mit zwei Plattformen, Atrium). Nordseite, Tore am Westende, Dachaufbauten: nach Luftbild/DOM, geschätzt.
import * as THREE from 'three';
import { ST, wand, wandLicht, zuWelt, kastenU, waendeRing, rahmen, ringUW, imPoly2, laterneStab, pfuetze, bank, ohneUeberlapp } from './wernigerode_bahn_bau.js';
import { schildQuad } from './wernigerode_bahn_stoffe.js';
import { baueDach } from './brocken_geo.js';
import { pflasterGeo } from './wernigerode_teile.js';
import { osmRing } from './wernigerode_bahn_lod.js';

const PI = Math.PI, ROT = 0xc6221c, DUNKEL = 0x2a2b2e;
export const DLW_OSM_ID = 994006865;

export function dampflokwerkstatt(W, c, M, D) {
	const ring0 = osmRing('dlw'); if (!ring0) return; const hy = ST.hy;
	// Rahmen: Ursprung = Südwestecke der Südfront, e = Längsrichtung nach OSO, q = nach innen (NNO)
	const P1 = ring0[0], P9 = ring0[ring0.length - 7] || ring0[8], ex = Math.hypot(P9[0] - P1[0], P9[1] - P1[1]);
	const e = [(P9[0] - P1[0]) / ex, (P9[1] - P1[1]) / ex], q = [e[1], -e[0]], F = rahmen(P1, e, q);
	const g = hy(...F.pt(30, 14)) - 0.05, Y = y => g + y;
	const UL = -2.8, UR = 68.4, WS = 0, WN = 34.8, UH = 58, WH = 26.2, YB = 8.3, YH = 14.5;   // Hallenkern, Annex, Ostteil (Maße aus dem DOM)
	const sperr = ring => W.sperren.vieleck(ring.flat(), { haus: true, oben: g + YH, top: g + YH });
	const klinker = { zonen: [[Infinity, 'klinkerDunkel', 0xffffff]], fuss: 1.2, basis: g };
	const wandOben = { zonen: [[Infinity, 'trapezGrau', 0xb4b8be]], fuss: 0.0 };
	// ---------- Sockelgeschoss (anthrazitfarbener Klinker, 0 … 8,3 m): Süd-, West-, Ost-, Nordwand ----------
	// Kanten von ringUW: 0 = Süd (w0), 1 = Ost, 2 = Nord, 3 = West
	waendeRing(M, D, ringUW(F, UL, UR, WS, WN), Y(0), Y(YB), (i, L, k) => {
		const o = { ...klinker, sockel: null, fertig: I => { if (i === 0 || i === 3) for (let u = I.umin + 4; u < I.umax - 2; u += 7.5) wandLicht(D, I.A, u, I.ymin + 2.6, 7, 5.2); }, gesims: { h: 0.35, stoff: 'farbe', farbe: 0x55585c, vor: 0.1 },
			oeff: J => {
				const out = [], U = u => J.umin + (u - UL);   // U(u): Wandmaß aus dem Gebäuderahmen (u ab Südwestecke)
				if (i === 0) { // Südfront
					// Fenster im roten Rahmenkasten (nach Foto): zwei dunkle Fenster links und rechts, dazwischen rote Paneele (siehe unten)
					out.push({ u0: U(33.9), y0: J.ymin + 1.25, w: 2.2, h: 2.0, rahmen: ROT, kreuz: 0, tiefe: 0.35, dunkel: 0.8, bank: false, glas: 'glasC' });
					out.push({ u0: U(44.6), y0: J.ymin + 1.25, w: 2.0, h: 2.0, rahmen: ROT, kreuz: 0, tiefe: 0.35, dunkel: 0.8, bank: false, glas: 'glasC' });
					// Türen am Ostende der Südfront (dunkel graublau, Stahl)
					out.push({ u0: U(52.0), y0: J.ymin + 0.004, w: 1.4, h: 2.3, art: 'tuer', tuer: 0x2f3946, tuerFuellung: 0x2f3946, schwelle: false, tiefe: 0.3, rahmen: 0x2f3946 });
					out.push({ u0: U(57.0), y0: J.ymin + 0.004, w: 3.6, h: 3.2, art: 'tor', stoff: 'trapezGrau', farbe: 0x3d4652, tiefe: 0.3 });
					// Glasfront: nur das Loch (die gebogene Scheibe baut der Block unten)
					out.push({ u0: U(3.9), y0: J.ymin + 0.004, w: 8.2, h: 6.0, art: 'durchgang', kein: 'boden', tiefe: 0.5 });
				} else if (i === 3) { // Westende: vier Werkstatttore (Sektionaltore, anthrazit)
					const n = 4, br = 4.7, ab = (J.L - 3 - n * br) / (n - 1) + br;
					for (let k = 0; k < n; k++) out.push({ u0: J.umin + 1.6 + k * ab, y0: J.ymin + 0.004, w: br, h: 5.5, art: 'tor', stoff: 'trapezGrau', farbe: 0x474b52, tiefe: 0.35 });
				} else if (i === 2) { // Nordfront (Annex): Fenster hoch, zwei Türen
					const nF = Math.floor((J.L - 8) / 5.5); for (let k = 0; k < nF; k++) out.push({ u0: J.umin + 4 + k * 5.5, y0: J.ymin + 3.4, w: 2.2, h: 1.3, rahmen: 0x55585c, kreuz: 0, tiefe: 0.3, dunkel: 0.45, bank: false });
					out.push({ u0: J.umin + 8, y0: J.ymin + 0.004, w: 1.5, h: 2.3, art: 'tuer', tuer: 0x2f3946, tuerFuellung: 0x2f3946, schwelle: false, tiefe: 0.3, rahmen: 0x2f3946 });
				} else if (i === 1) { // Ostende: Tür und Fenster
					out.push({ u0: J.umin + 6, y0: J.ymin + 0.004, w: 1.6, h: 2.3, art: 'tuer', tuer: 0x2f3946, tuerFuellung: 0x2f3946, schwelle: false, tiefe: 0.3, rahmen: 0x2f3946 });
					out.push({ u0: J.umin + 14, y0: J.ymin + 2.2, w: 3.4, h: 1.9, rahmen: 0x55585c, kreuz: 1, tiefe: 0.3, dunkel: 0.4, bank: false });
				}
				return ohneUeberlapp(out);
			} };
		return o;
	}, { dach: null });
	// Rotes Fensterband als Rahmenstücke vor die Südfront
	{ const nx = -q[0], nz = -q[1], rr = Math.atan2(nx, nz);
		const sk = (u0, u1, y0, y1, vor, farbe) => { const m = F.pt((u0 + u1) / 2, -vor / 2 - 0.02); M.box('farbe', m[0], Y((y0 + y1) / 2), m[1], u1 - u0, y1 - y0, vor, rr, farbe); };
		// rote Einfassung des Fensterbandes (Foto: rotes Rechteck mit zwei Fenstern und roten Zwischenfeldern), u 26,2 … 46
		sk(33.0, 47.4, 0.9, 1.25, 0.34, ROT); sk(33.0, 47.4, 3.25, 3.6, 0.34, ROT); sk(33.0, 33.35, 0.9, 3.6, 0.34, ROT); sk(47.05, 47.4, 0.9, 3.6, 0.34, ROT);
		sk(36.1, 44.6, 1.25, 3.25, 0.12, ROT); sk(33.35, 33.9, 1.25, 3.25, 0.16, ROT); sk(46.6, 47.05, 1.25, 3.25, 0.16, ROT);   // rote Paneele zwischen den Fenstern
		// Stehleuchten (weiße Rundleuchten) an der Wand
		for (const u of [14.5, 24, 50, 58]) { const m = F.pt(u, -0.12); D.cyl('farbe', m[0], Y(4.2), m[1], 0.16, 0.16, 0.08, 14, 0xdfe1e0, false, 0, PI / 2, 0); }
	}
	// ---------- gebogene Glasfront am Westende der Südfront, mit rotem Bogenrahmen (nach Foto) ----------
	{ const nx = -q[0], nz = -q[1], rr = Math.atan2(nx, nz);
		const prof = [[3.9, 0.15], [12.1, 0.15], [11.6, 1.9], [10.2, 3.5], [8.2, 4.9], [5.8, 5.7], [3.9, 5.95]];    // Umriss der Scheibe (u, y): links senkrecht, oben fällt der Rand nach rechts unten
		const Pw = (u, y, ab = 0) => { const m = F.pt(u, -ab); return [m[0], Y(y), m[1]]; };
		const uvp = p => [(p[0] - 3.9) / 8.2, (p[1] - 0.15) / 5.8];
		for (let i = 1; i < prof.length - 1; i++) D.tri('glasB', Pw(...prof[0], 0.3), Pw(...prof[i], 0.3), Pw(...prof[i + 1], 0.3), uvp(prof[0]), uvp(prof[i]), uvp(prof[i + 1]), 0xffffff);
		for (let i = 1; i < prof.length - 1; i++) D.tri('glasB', Pw(...prof[0], 0.3), Pw(...prof[i + 1], 0.3), Pw(...prof[i], 0.3), uvp(prof[0]), uvp(prof[i + 1]), uvp(prof[i]), 0xffffff);
		// roter Rahmen: Band entlang des Umrisses (vorn und seitlich), 0,6 m breit, 0,45 m tief
		const band = (a, b, dk, ab0, ab1) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nxu = -dy / L * dk / 2, nyu = dx / L * dk / 2;
			const o1 = [a[0] - nxu, a[1] - nyu], o2 = [b[0] - nxu, b[1] - nyu], o3 = [b[0] + nxu, b[1] + nyu], o4 = [a[0] + nxu, a[1] + nyu];
			D.vier('farbe', Pw(...o1, ab1), Pw(...o2, ab1), Pw(...o3, ab1), Pw(...o4, ab1), [0, 0], [1, 0], [1, 1], [0, 1], ROT);
			for (const [p1, p2] of [[o1, o2], [o3, o4]]) D.vier('farbe', Pw(...p1, ab0), Pw(...p2, ab0), Pw(...p2, ab1), Pw(...p1, ab1), [0, 0], [1, 0], [1, 1], [0, 1], ROT); };
		const outer = [[3.6, 0.0], [3.6, 6.3], [6.2, 6.15], [8.9, 5.2], [11.1, 3.6], [12.5, 1.6], [12.8, 0.0]];
		for (let i = 0; i < outer.length - 1; i++) band(outer[i], outer[i + 1], 0.6, 0.0, 0.42);
		// Pfosten und Riegel
		for (const u of [5.9, 8.2, 10.3]) { const m = F.pt(u, -0.33); D.box('farbe', m[0], Y(u < 9 ? 3.0 : 2.1), m[1], 0.07, u < 9 ? 5.6 : 3.8, 0.1, rr, 0x303236); }
		for (const y of [1.9, 3.9]) { const m = F.pt(7.9, -0.33); D.box('farbe', m[0], Y(y), m[1], 8.0, 0.06, 0.1, rr, 0x303236); }
		// Schriftzug über der Glasfront (nach Foto auf dem Klinker links über dem Rahmen)
		const mm = F.pt(7.4, -0.07); schildQuad(D, 'schildDLW', mm[0], Y(7.35), mm[1], rr, 12.2, 1.55);
		// Eingangsstufe aus Beton
		const sv = F.pt(8.2, -1.2); D.box('farbe', sv[0], Y(0.05), sv[1], 10.5, 0.1, 2.4, rr, 0x8c8f93);
		for (const u of [4.6, 11.8]) { const mp = F.pt(u, -2.0); D.cyl('farbe', mp[0], hy(mp[0], mp[1]), mp[1], 0.1, 0.1, 0.9, 8, 0xe8b81c); }
	}
	// ---------- Obergeschoss der Halle (Trapezblech, hellgrauer Fensterstreifen) ----------
	{ const hoch = (i, L, k) => ({ zonen: [[Infinity, 'putzGlatt', 0x9a9da3]], fuss: 0, basis: g, gesims: { h: 0.4, stoff: 'farbe', farbe: 0x474a50, vor: 0.12 },
			oeff: J => { const out = [];
				if (i === 0 || i === 2) { // Süd- und Nordseite: ein langes Lichtband (hellgrau, Polycarbonat)
					out.push({ u0: J.umin + 1.5, y0: J.ymin + 2.6, w: J.L - 3, h: 2.3, art: 'fenster', rahmen: 0x6f747a, kreuz: Math.floor(J.L / 4.6), tiefe: 0.22, glas: 'glasA', dunkel: 0.5, bank: false });
				} else out.push({ u0: J.umin + 4, y0: J.ymin + 2.6, w: J.L - 8, h: 2.2, rahmen: 0x6f747a, kreuz: Math.floor(J.L / 5), tiefe: 0.22, dunkel: 0.5, bank: false });
				return out; } });
		// Oberbau 8,3 … 14,5 m: Süd 1,0 m zurückversetzt (Absatz mit Blech abgedeckt)
		waendeRing(M, D, ringUW(F, UL + 1.0, UH - 0.5, 1.2, WH), Y(YB), Y(YH), hoch, { dach: 'kies', dachFarbe: 0x5e6064 });
		// Absatzdach auf dem Klinkersockel
		const sh = ringUW(F, UL, UH, WS, WH); baueDach(M, sh.map(p => [p[0], Y(YB + 0.02), p[1]]), 'trapezGrau', 0x4a4d53);
		sperr(ringUW(F, UL, UR, WS, WN));
	}
	// Annex (Nord) 8,2 m Flachdach; Ostteil 9,6 m mit Treppenhausturm 12 m
	baueDach(M, ringUW(F, UL, UH, WH, WN).map(p => [p[0], Y(YB + 0.0), p[1]]), 'kies', 0x55575a);
	baueDach(M, ringUW(F, UH, UR, WS, WN).map(p => [p[0], Y(YB + 1.3), p[1]]), 'kies', 0x5d5f62);
	{ const ring = ringUW(F, UH + 0.0, UR, 20, WN); waendeRing(M, D, ring, Y(YB + 1.3), Y(12.2), (i, L, k) => ({ zonen: [[Infinity, 'trapezGrau', 0xa4a8ae]], fuss: 0, basis: g, oeff: J => J.L > 6 ? [{ u0: J.umin + 1.5, y0: J.ymin + 1.4, w: J.L - 3, h: 1.4, rahmen: 0x6f747a, kreuz: 3, tiefe: 0.2, dunkel: 0.5, bank: false }] : [] }), { dach: 'kies', dachFarbe: 0x5e6064 }); }
	// ---------- Dachaufbauten (nach Luftbild): Lichtband in der Mitte, Lüfterkästen an der Nordseite, Edelstahlschornsteine ----------
	{ const lb = (u0, u1, w0, w1, y, h, st = 'wellTransl') => { const m = F.pt((u0 + u1) / 2, (w0 + w1) / 2); M.box(st, m[0], Y(y + h / 2), m[1], u1 - u0, h, w1 - w0, F.ang, st === 'wellTransl' ? 0xf0f4f6 : 0xffffff); };
		lb(7.5, 55, 8.5, 12.6, YH - 0.05, 0.55);                                     // Lichtband (hell, durchgehend)
		for (const u of [14, 23, 33, 43, 49]) lb(u - 1.8, u + 1.8, 19.5, 22.5, YH - 0.05, 1.1, 'trapezGrau');   // Lüfterhauben
		for (const u of [43, 48.5, 54]) lb(u - 1.5, u + 1.5, 28, 31.5, YB + 0.0, 1.0, 'trapezGrau');         // auf dem Annex
		for (const [u, w, h] of [[56.2, 2.6, 5.4], [57.3, 4.4, 3.0]]) { const m = F.pt(u, w); D.cyl('farbe', m[0], Y(YH - 0.1), m[1], 0.2, 0.2, h, 14, 0xc4c8cc); D.cyl('farbe', m[0], Y(YH - 0.1 + h), m[1], 0.3, 0.2, 0.25, 14, 0x9ea2a6); }
		for (const [u, w] of [[60.5, 24.5], [62.0, 26.0]]) { const m = F.pt(u, w); D.cyl('farbe', m[0], Y(12.2), m[1], 0.22, 0.22, 2.6, 12, 0xc4c8cc); }
		// Steigleiter und Absturzsicherung am Ostende
		const m = F.pt(57.4, 1.0); D.box('farbe', m[0], Y(YH + 0.55), m[1], 0.05, 1.1, 5.0, F.ang, 0x9ea2a6);
	}
	// ---------- Vorplatz: Kopfsteinpflaster (graue Natursteine), Borde, Leuchten, junge Bäume ----------
	{ const pl = [F.pt(-8, -0.4), F.pt(70, -0.4), F.pt(82, -9), F.pt(82, 38), F.pt(68.5, 38), F.pt(68.5, WN + 0.4), F.pt(UL - 0.4, WN + 0.4), F.pt(UL - 0.4, 0), F.pt(-8, 0)].flat(); void pl;
		const vorn = [F.pt(-9, -0.4), F.pt(66, -0.4), F.pt(66, -11.5), F.pt(-9, -11.5)].flat(), ost = [F.pt(68.6, -0.4), F.pt(84, -0.4), F.pt(84, 36), F.pt(68.6, 36)].flat();
		D.geo('kopf', pflasterGeo(vorn, null, hy, 0.13), null, 0xeeeeea); D.geo('kopf', pflasterGeo(ost, null, hy, 0.13), null, 0xeeeeea);
		// Bordstein-Einfassung als Granitstreifen und Querband aus Platten
		const bor = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; M.box('granit', m[0], hy(m[0], m[1]) + 0.1, m[1], L, 0.2, 0.22, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), 0xaeaeb0); };
		bor(F.pt(-9, -11.5), F.pt(66, -11.5));
		for (const u of [3, 15, 28, 41, 54]) { const [x, z] = F.pt(u, -4.2); laterneStab(D, x, hy(x, z), z, 6.2, 0x2a2b2e, 0, 0.0, false); const m = F.pt(u, -4.2); D.cyl('farbe', m[0], hy(m[0], m[1]) + 6.0, m[1], 0.22, 0.22, 0.34, 14, 0x2a2b2e); }
		for (const [u, w, hh] of [[16, -7, 3.2], [34, -8, 3.0], [48, -7.5, 3.4]]) { const m = F.pt(u, w), h0 = hy(m[0], m[1]); D.cyl('farbe', m[0], h0, m[1], 0.05, 0.05, 1.9, 6, 0x6a5a40); D.cyl('farbe', m[0], h0 + 1.2, m[1], 0.07, 0.04, hh - 1.0, 8, 0x5a4a38); for (let k = 0; k < 3; k++) D.kugel('farbe', m[0] + (k - 1) * 0.5, h0 + hh - 0.2 + k * 0.1, m[1] + (k % 2) * 0.4, 0.9, 8, 0x6e9a48, 1.1); }
		// Fahrradbügel und Bank vor der Front
		for (let k = 0; k < 6; k++) { const m = F.pt(17 + k * 0.9, -2.0), h0 = hy(m[0], m[1]); D.box('farbe', m[0], h0 + 0.45, m[1], 0.05, 0.9, 0.05, 0, 0x6a6e72); }
		const b0 = F.pt(46, -3.2); bank(D, b0[0], hy(b0[0], b0[1]), b0[1], Math.atan2(-q[0], -q[1]) + PI, 1.8, 0x6a4a30);
		// kleine Stele (Foto: schwarze Infosäule neben dem Eingang)
		const st = F.pt(15.4, -1.0); D.box('farbe', st[0], hy(st[0], st[1]) + 1.2, st[1], 0.5, 2.4, 0.22, Math.atan2(-q[0], -q[1]), 0x1c1d20);
		const so = F.pt(6.2, -4.6); pfuetze(D, so[0], so[1], 7, 0.1);
	}
}
