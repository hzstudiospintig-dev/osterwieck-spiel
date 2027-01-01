// Brockenkuppe: Bauwerke (30.12.2026). Maße, Lage und Höhen aus LoD2/DOM1 (daten/brocken.json), Aussehen nach Fotos von Wikimedia Commons (nur angesehen):
//  · Sendemast: weiße Stahlrohr-Beine (vier Füße), vier Plattformen mit Rost und Geländer, oben große Scheibe, dann das rot-weiß gebänderte Rohr (GFK-Zylinder), dünner Mast, rote Spitze
//  · Brockenhotel: Granitsockel, graue Flügel mit Bretterverkleidung, alter Fernsehturm mit grauer Lamellenhaut, Glasband, überstehendes Dach, weiße Radarkuppel
//  · Brockenhaus (frühere „Stasi-Moschee“): anthrazitgrauer Kasten mit weißer Kuppel und schräger Glasfront
//  · Wetterwarte: Granitfuß mit Schürzendach, dunkelbrauner Holzturm, Plattform mit grüner Haube und Antennenmast
//  · Bahnhof Brocken: Granit-Erdgeschoss, dunkles Holz darüber, Bahnsteigdach
import * as THREE from 'three';
import { schildTextur } from './brocken_stoffe.js';
import { eisFahne, eisZapfen } from './brocken_licht.js';
import { baueWand, baueDach, fensterEin, wandAchsen, newell, imVieleck2 } from './brocken_geo.js';

const RAD = Math.PI / 180, FLIP = false;
const richt = (a, b) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return d; };

// Rohr von a nach b
export function strebe(sam, mat, a, b, r, seg = 8, farbe = 0xffffff) {
	const d = richt(a, b), L = d.length(); if (L < 1e-3) return;
	const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
	const g = new THREE.CylinderGeometry(r, r, L, seg, 1, false), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * L);
	sam.geo(mat, g, new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, new THREE.Vector3(1, 1, 1)), farbe);
}
// flache Ringscheibe, Oberseite oben; uv = Weltmeter
export function scheibe(sam, mat, cx, y, cz, rIn, rOut, seg = 40, farbe = 0xffffff, dicke = 0) {
	const g = rIn > 0 ? new THREE.RingGeometry(rIn, rOut, seg, 1) : new THREE.CircleGeometry(rOut, seg);
	g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
	sam.geo(mat, g, new THREE.Matrix4().makeTranslation(cx, y, cz), farbe);
	if (dicke > 0) { const g2 = g.clone(); g2.rotateX(Math.PI); sam.geo(mat, g2, new THREE.Matrix4().makeTranslation(cx, y - dicke, cz), farbe); }
}
function ring(sam, mat, cx, y, cz, R, r, seg = 40, farbe = 0xffffff) { // dünner Reifen (Handlauf)
	const g = new THREE.TorusGeometry(R, r, 5, seg); g.rotateX(Math.PI / 2); sam.geo(mat, g, new THREE.Matrix4().makeTranslation(cx, y, cz), farbe);
}

// ============================================================ Sendemast ============================================================
// m = { x, z, g (Bodenhöhe y), h (120 m) }; Rückgabe: Liste der Lichter { y, art } und Eisflächen im Mast (ei)
export function bauMast(sam, m, eis = null) {
	const { x, z } = m, y0 = m.g, H = m.h, lichter = [];
	// Fundament: Betonsockel, vier Füße (weiße Stahlrohre) laufen schräg zur Mittelsäule
	sam.kiste('beton', x, y0 - 2.5, z, 7.6, 3.4, 7.6);
	const fuss = 3.2, zentrum = 1.2, yTreff = 32;
	for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
		strebe(sam, 'mastweiss', [x + sx * fuss, y0 + 0.8, z + sz * fuss], [x + sx * zentrum, y0 + yTreff, z + sz * zentrum], 0.34, 10);
		sam.kiste('stahl', x + sx * fuss, y0 + 0.9, z + sz * fuss, 0.95, 0.5, 0.95);
	}
	// Querstreben (Stahlgitter zwischen den Füßen) auf drei Höhen
	for (const t of [0.28, 0.55, 0.8]) {
		const yy = y0 + 0.8 + (yTreff - 0.8) * t, ra = fuss + (zentrum - fuss) * t;
		const P = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [x + a * ra, yy, z + b * ra]);
		for (let i = 0; i < 4; i++) strebe(sam, 'stahl', P[i], P[(i + 1) % 4], 0.09, 6);
	}
	// Mittelsäule
	sam.cyl('mastweiss', x, y0 - 1, z, 0.95, 0.95, 57, 16);
	// Leiter-/Aufstiegsschacht an der Südseite (Stahlgerüst)
	for (const [dx, dz] of [[0.9, 1.2], [-0.9, 1.2]]) sam.kiste('stahl', x + dx, y0, z + 1.5 + dz * 0.0, 0.1, 54, 0.1);
	// Plattformen (Rost, Geländer, Stützstreben, Parabolantennen)
	const PL = [[22, 6.4], [31, 7.0], [41, 7.8], [51, 8.8]];
	for (const [h, R] of PL) {
		scheibe(sam, 'rost', x, y0 + h, z, 1.0, R, 44, 0xffffff, 0.35);
		ring(sam, 'stahl', x, y0 + h + 1.1, z, R - 0.05, 0.045, 44);
		for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; sam.kiste('stahl', x + Math.cos(a) * (R - 0.05), y0 + h, z + Math.sin(a) * (R - 0.05), 0.07, 1.1, 0.07); }
		for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + 0.3; strebe(sam, 'stahl', [x + Math.cos(a) * R * 0.9, y0 + h - 0.3, z + Math.sin(a) * R * 0.9], [x + Math.cos(a) * 1.0, y0 + h - 2.6, z + Math.sin(a) * 1.0], 0.07, 5); }
		lichter.push({ y: y0 + h + 1.1, art: 'fest', x, z, r: R - 0.05 });
	}
	// Oberste Scheibe (große Decksfläche mit Radialrippen), Rand höher
	const RT = 10.0, yT = y0 + 56;
	scheibe(sam, 'rost', x, yT, z, 0, RT, 56, 0xffffff, 0.55); ring(sam, 'stahlhell', x, yT + 0.1, z, RT, 0.2, 56); ring(sam, 'stahlhell', x, yT - 0.45, z, RT, 0.12, 56);
	for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; strebe(sam, 'stahl', [x + Math.cos(a) * RT * 0.97, yT - 0.5, z + Math.sin(a) * RT * 0.97], [x + Math.cos(a) * 1.9, yT - 3.2, z + Math.sin(a) * 1.9], 0.06, 5); }
	// Parabolspiegel an den Ringen (weiß)
	const spiegel = (h, R, a, r) => { const px = x + Math.cos(a) * (R - 0.3), pz = z + Math.sin(a) * (R - 0.3); sam.cyl('mastweiss', px + Math.cos(a) * 0.2, y0 + h + 1.3, pz + Math.sin(a) * 0.2, r, r * 0.92, 0.18, 14, 0xffffff, false, -a, 0, Math.PI / 2); strebe(sam, 'stahl', [px, y0 + h, pz], [px, y0 + h + 1.3, pz], 0.05, 5); };
	[[31, 7.0, 0.6, 0.85], [31, 7.0, 3.1, 0.7], [41, 7.8, 1.8, 1.0], [41, 7.8, 4.3, 0.8], [41, 7.8, 5.4, 0.7], [22, 6.4, 2.4, 0.75], [51, 8.8, 0.2, 0.9], [51, 8.8, 3.6, 0.9]].forEach(a => spiegel(...a));
	// Schaft: Profil von unten nach oben (Höhe, Radius, Stoff)
	const prof = [[56.5, 66, 1.95, 'mastrot'], [66, 77, 1.95, 'mastweiss'], [77, 87, 1.95, 'mastrot'], [87, 96, 1.95, 'mastweiss'], [96, 101, 1.55, 'mastrot'], [101, 107, 1.55, 'mastweiss']];
	for (const [a, b, r, st] of prof) sam.cyl(st, x, y0 + a, z, r, r, b - a, 20);
	// Schulter (Übergang dicker → dünner Zylinder)
	sam.cyl('mastweiss', x, y0 + 95.6, z, 1.95, 1.55, 0.6, 20);
	// Ring und Geländer am Absatz oben (107 m)
	scheibe(sam, 'rost', x, y0 + 107, z, 0.0, 2.3, 24, 0xffffff, 0.2); ring(sam, 'stahl', x, y0 + 108, z, 2.25, 0.04, 24);
	// dünner Mast: weißes Rohr, rote Spitze
	sam.cyl('mastweiss', x, y0 + 107, z, 0.5, 0.45, 6, 12); sam.cyl('mastrot', x, y0 + 113, z, 0.55, 0.5, 6.5, 12); sam.cyl('mastrot', x, y0 + 119.5, z, 0.4, 0.05, 0.9, 10);
	lichter.push({ y: y0 + 120.4, art: 'blink', x, z, r: 0 }, { y: y0 + 107.5, art: 'fest', x, z, r: 2.2 });
	if (eis) { // Winter: Raureif-Mantel um Rohre, Scheiben und Geländer, Eisfahnen nach Westen
		for (const [a, b, r] of prof) eis.cyl('eis', x, y0 + a, z, r + 0.08, r + 0.08, b - a, 20);
		eis.cyl('eis', x, y0 + 107, z, 0.58, 0.58, 12, 12); eis.cyl('eis', x, y0 - 1, z, 1.03, 1.03, 57, 16);
		for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) strebe(eis, 'eis', [x + sx * fuss, y0 + 0.8, z + sz * fuss], [x + sx * zentrum, y0 + yTreff, z + sz * zentrum], 0.41, 8);
		for (const [h, R] of PL) { scheibe(eis, 'eis', x, y0 + h + 0.04, z, 1.0, R, 44); ring(eis, 'eis', x, y0 + h + 1.1, z, R - 0.05, 0.1, 44); ring(eis, 'eis', x, y0 + h + 0.6, z, R - 0.05, 0.05, 44); eisFahne(eis, x - R, y0 + h + 1.1, z, 1.3); eisFahne(eis, x - R * 0.7, y0 + h + 1.1, z + R * 0.7, 0.9); eisFahne(eis, x - R * 0.7, y0 + h + 1.1, z - R * 0.7, 0.9); }
		scheibe(eis, 'eis', x, yT + 0.06, z, 0, RT, 56); ring(eis, 'eis', x, yT + 0.1, z, RT, 0.32, 56); eisFahne(eis, x - RT, yT + 0.2, z, 1.8); eisFahne(eis, x - RT * 0.7, yT + 0.2, z + RT * 0.7, 1.2); eisFahne(eis, x - RT * 0.7, yT + 0.2, z - RT * 0.7, 1.2);
		for (let h = 58; h < 118; h += 3.4) { const r = h < 96 ? 1.95 : h < 107 ? 1.55 : 0.5; eisFahne(eis, x - r, y0 + h, z + Math.sin(h) * 0.5, 0.5 + r * 0.45, 0.08, 0.5); }
		for (let h = 108; h < 120; h += 2) eisFahne(eis, x - 0.5, y0 + h, z, 0.6, 0.05, 0.12);
	}
	return { lichter, hoeheTop: y0 + 120, platten: PL.map(p => y0 + p[0]).concat([yT]) };
}

// ============================================================ Radarkuppel ============================================================
export function bauKuppel(sam, k, ry = 0) {
	// Kugel mit Dreieckplatten; Mittelpunkt so, dass die Spitze auf k.top liegt
	const cy = k.top - k.r;
	sam.kugel('kuppel', k.x, cy, k.z, k.r, 32, 0xffffff);
	// Sockelring (dunkelgrauer Kragen)
	sam.cyl('stahl', k.x, k.y0 - 0.2, k.z, k.r * 0.86, k.r * 0.86, 1.0, 36, 0xcfd2d2);
}

// ============================================================ Gebäude nach LoD2 ============================================================
const SPEC = {
	hotel: { zonen: [[3.2, 'granit'], [Infinity, 'bretter']], fuss: 3.5, fenster: { etage: 3.3, bruestung: 1.0, w: 1.55, h: 1.5, abstand: 2.75, rand: 1.3, sprossen: 1, obenFrei: 0.9 }, dach: 'dach' },
	haus: { zonen: [[Infinity, 'anthrazit']], fuss: 3.5, fenster: { etage: 4.3, bruestung: 1.9, w: 1.4, h: 1.0, abstand: 3.4, rand: 2.2, obenFrei: 1.8 }, dach: 'dach' },
	warte: { zonen: [[4.4, 'granit'], [Infinity, 'holzdunkel']], fuss: 3.5, fenster: { etage: 3.2, bruestung: 6.2, w: 0.7, h: 1.1, abstand: 1.9, rand: 1.2, obenFrei: 2.4 }, dach: 'dach' },
	bahnhof: { zonen: [[2.5, 'granit'], [Infinity, 'holzdunkel']], fuss: 2.5, fenster: { etage: 3.0, bruestung: 1.0, w: 1.3, h: 1.4, abstand: 2.6, rand: 1.6, sprossen: 1, obenFrei: 0.7 }, dach: 'dach' },
	gast: { zonen: [[1.2, 'granit'], [Infinity, 'bretter']], fuss: 2.5, fenster: { etage: 3.0, bruestung: 1.1, w: 1.4, h: 1.3, abstand: 2.8, rand: 1.2, obenFrei: 0.6 }, dach: 'dach' },
	klein: { zonen: [[1.2, 'granit'], [Infinity, 'bretter']], fuss: 2.0, fenster: { etage: 3.0, bruestung: 1.1, w: 1.0, h: 1.1, abstand: 2.4, rand: 0.9, obenFrei: 0.5 }, dach: 'dach' },
	wolke: { zonen: [[Infinity, 'granit']], fuss: 2.0, dach: 'schindel' },
};
export function bauLod(sam, b) {
	const sp = SPEC[b.art]; if (!sp) return;
	const turmY = b.turm ? b.turm.y1 - 4 : 1e9;
	const ringe = (b.f || []).map(f => { const r = []; for (let i = 0; i < f.length; i += 2) r.push([f[i], f[i + 1]]); return r; });
	for (const w of b.w) {
		let P = []; for (let i = 0; i < w.length; i += 3) P.push([w[i], w[i + 1], w[i + 2]]);
		// Umlaufsinn prüfen (die Landesdaten sind nicht überall nach außen gerichtet): Punkt 25 cm vor der Wand liegt im Grundriss → Normale zeigt nach innen
		const n = newell(P); let cx = 0, cz = 0; for (const p of P) { cx += p[0]; cz += p[2]; } cx /= P.length; cz /= P.length;
		const hn = Math.hypot(n[0], n[2]); if (FLIP && hn > 0.3 && ringe.some(r => imVieleck2(cx + n[0] / hn * 0.25, cz + n[2] / hn * 0.25, r))) P = P.slice().reverse();
		let zonen = sp.zonen, fenster = sp.fenster;
		if (b.art === 'haus') { // schräg zur Hauptrichtung = Glasfront am Eingang (Foto: dreieckiger Glasvorbau)
			const nn = newell(P), psi = Math.atan2(nn[2], nn[0]); if (Math.abs(Math.sin(2 * (psi - (b.achse ?? 0)))) > 0.35 && Math.max(...P.map(p => p[1])) - Math.min(...P.map(p => p[1])) > 3) { zonen = [[Infinity, 'glasFront']]; fenster = null; }
		}
		baueWand(sam, P, { zonen, fuss: sp.fuss, fenster, farbe: 0xffffff, basis: b.g });
	}
	for (const d of b.d) {
		const P = []; for (let i = 0; i < d.length; i += 3) P.push([d[i], d[i + 1], d[i + 2]]);
		if (Math.min(...P.map(p => p[1])) > turmY) continue;
		baueDach(sam, P, sp.dach, 0xffffff);
	}
}

// ============================================================ Brockenhotel-Turm ============================================================
export function bauTurm(sam, t, kuppel, eis = null) {
	const { x, z, l, b, y0, y1 } = t, ry = t.dreh * RAD, c = Math.cos(ry), s = Math.sin(ry);
	// Maße nach Foto: Schaft schmaler als Dach; Sockel Granit ca. 7,6 m; oben Glasband (leicht ausladend) und Dachplatte mit Überstand
	const dl = 1.5, dach = 1.9, glas = 4.6, platte = 0.8;
	const yFlareU = y1 - glas - platte, yG = y1 - platte;
	const sl = l - 2 * dl, sb = b - 2 * dl;
	const lok = (u, v) => [x + c * u + s * v, z - s * u + c * v];
	const ecke = (hu, hb) => [[hu, hb], [hu, -hb], [-hu, -hb], [-hu, hb]].map(([u, v]) => lok(u, v));
	const E = ecke(sl / 2, sb / 2);
	// vier Schaftwände mit Zonen und Fenstern
	for (let i = 0; i < 4; i++) {
		const a = E[i], bq = E[(i + 1) % 4], m = [(a[0] + bq[0]) / 2, (a[1] + bq[1]) / 2], dx = bq[0] - a[0], dz = bq[1] - a[1];
		let n = [-dz, dx]; if ((m[0] - x) * n[0] + (m[1] - z) * n[1] < 0) { n = [dz, -dx]; }
		// Reihenfolge so, dass newell nach außen zeigt: Kante a→b mit (−dz, dx) = Normale (siehe Wandbau)
		const [p, q] = (-dz * (m[0] - x) + dx * (m[1] - z)) > 0 ? [a, bq] : [bq, a];
		const P = [[p[0], y0 - 3.5, p[1]], [q[0], y0 - 3.5, q[1]], [q[0], yFlareU, q[1]], [p[0], yFlareU, p[1]]];
		baueWand(sam, P, { zonen: [[3.5 + 7.6, 'granit'], [Infinity, 'kladd']], farbe: 0xffffff, fenster: null });
		const A = wandAchsen(P);
		// Fenster: Doppelreihe aus kleinen Fenstern (zwei je Feld), pro Etage; Breitfenster in der Mitte an den Längsseiten
		const L = Math.hypot(dx, dz);
		for (let k = 0; ; k++) {
			const yy = y0 + 11.3 + k * 3.35; if (yy + 1.5 > yFlareU - 0.9) break;
			const nn = Math.floor((L - 2.4) / 1.6);
			for (let j = 0; j < nn; j++) {
				const u0 = 1.2 + j * 1.6 + 0.2, mitte = Math.abs(j - (nn - 1) / 2) < 1.2 && (i % 2 === 0);
				if (mitte && j % 2) continue;
				fensterEin(sam, A, u0, yy, mitte ? 2.4 : 0.7, mitte ? 1.3 : 1.1, 'rahmen', 'glas', 0.06, mitte ? 2 : 0);
			}
		}
		// Sockelgeschoss: kleine Fenster im Granit
		for (let k = 0; k < 2; k++) { const yy = y0 + 1.4 + k * 3.4; for (let j = 0; j < Math.floor((L - 2.4) / 3.0); j++) fensterEin(sam, A, 1.3 + j * 3.0, yy, 0.9, 1.1, 'rahmen', 'glas', 0.06, 0); }
	}
	// Glasband: leicht nach außen kippende Glasflächen zwischen Schaft und Dachplatte
	const E2 = ecke(l / 2 + 0.15, b / 2 + 0.15), Es = ecke(sl / 2 + 0.45, sb / 2 + 0.45);
	for (let i = 0; i < 4; i++) {
		const a0 = Es[i], b0 = Es[(i + 1) % 4], a1 = E2[i], b1 = E2[(i + 1) % 4];
		const m = [(a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2], dx = b0[0] - a0[0], dz = b0[1] - a0[1];
		const ok = (-dz * (m[0] - x) + dx * (m[1] - z)) > 0;
		const [A0, B0, A1, B1] = ok ? [a0, b0, a1, b1] : [b0, a0, b1, a1];
		sam.vier('glasHell', [A0[0], yFlareU, A0[1]], [B0[0], yFlareU, B0[1]], [B1[0], yG, B1[1]], [A1[0], yG, A1[1]], [0, 0], [1, 0], [1, 1], [0, 1]);
		// Pfosten
		const nP = Math.floor(Math.hypot(dx, dz) / 1.8);
		for (let j = 0; j <= nP; j++) { const f = j / nP; strebe(sam, 'rahmenDunkel', [A0[0] + (B0[0] - A0[0]) * f, yFlareU, A0[1] + (B0[1] - A0[1]) * f], [A1[0] + (B1[0] - A1[0]) * f, yG, A1[1] + (B1[1] - A1[1]) * f], 0.05, 4); }
		// waagerechter Pfosten auf halber Glashöhe
		strebe(sam, 'rahmenDunkel', [(A0[0] + A1[0]) / 2, (yFlareU + yG) / 2, (A0[1] + A1[1]) / 2], [(B0[0] + B1[0]) / 2, (yFlareU + yG) / 2, (B0[1] + B1[1]) / 2], 0.04, 4);
	}
	// Decke unter dem Glasband (Schaftabschluss) und Dachplatte mit Überstand
	sam.box('farbe', x, yG - 0.12, z, l - 1, 0.24, b - 1, ry, 0x6a6e70);
	sam.box('farbe', x, y1 - platte / 2, z, l + 2 * dach * 0.55, platte, b + 2 * dach * 0.55, ry, 0x4e5256);
	sam.box('dach', x, y1 + 0.1, z, l + 2 * dach * 0.55, 0.22, b + 2 * dach * 0.55, ry, 0xffffff);
	// leicht geneigte Dachhaut (flache Pyramide) um die Kuppel
	const PR = ecke((l + 2 * dach * 0.55) / 2, (b + 2 * dach * 0.55) / 2);
	for (let i = 0; i < 4; i++) { const a = PR[i], bq = PR[(i + 1) % 4], top = [x, y1 + 0.9, z]; const m = [(a[0] + bq[0]) / 2 - x, (a[1] + bq[1]) / 2 - z]; const dx = bq[0] - a[0], dz = bq[1] - a[1]; const s0 = (-dz * m[0] + dx * m[1]) > 0; const [p, q] = s0 ? [a, bq] : [bq, a]; sam.tri('dach', [p[0], y1 + 0.21, p[1]], [q[0], y1 + 0.21, q[1]], top, [p[0], p[1]], [q[0], q[1]], [x, z]); }
	if (kuppel) bauKuppel(sam, { ...kuppel, y0: y1 + 0.2 });
	if (eis) { // Eiszapfen unter der Dachplatte, Raureif auf der Platte, Fahnen nach Westen
		const pl = ecke((l + 2 * dach * 0.55) / 2, (b + 2 * dach * 0.55) / 2);
		for (let i = 0; i < 4; i++) { const a = pl[i], c2 = pl[(i + 1) % 4], n = Math.floor(Math.hypot(c2[0] - a[0], c2[1] - a[1]) / 0.9); for (let k = 0; k < n; k++) { const f = (k + 0.5) / n; eisZapfen(eis, a[0] + (c2[0] - a[0]) * f, y1 - platte, a[1] + (c2[1] - a[1]) * f, 0.3 + ((k * 37 + i * 11) % 7) * 0.12); } }
		eis.box('eis', x, y1 + 0.34, z, l + 2 * dach * 0.55 - 0.1, 0.16, b + 2 * dach * 0.55 - 0.1, ry); eisFahne(eis, x - (l + 2 * dach * 0.55) / 2, y1 + 0.3, z, 1.4, 0.1, 0.8);
	}
	return { x, z, ry, y1, yG, glas };
}

// ============================================================ Wetterwarte: Plattform, grüne Haube, Antennen ============================================================
export function bauWarteDach(sam, b, tafeln) {
	// höchste flache Dachfläche = Turmkopf
	let best = null; for (const d of b.d) { const ys = []; for (let i = 1; i < d.length; i += 3) ys.push(d[i]); const y = Math.max(...ys); if (!best || y > best.y) best = { d, y }; }
	const P = []; for (let i = 0; i < best.d.length; i += 3) P.push([best.d[i], best.d[i + 2]]);
	const x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), z0 = Math.min(...P.map(p => p[1])), z1 = Math.max(...P.map(p => p[1])), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, t = z1 - z0, y = best.y;
	// Messbalkon: umlaufender Kranz (Foto: grüne Blechverkleidung unter dem Geländer), Geländer, Haube
	sam.kiste('farbe', cx, y - 1.3, cz, w + 1.2, 1.3, t + 1.2, 0, 0x2f5a4b);
	sam.kiste('farbe', cx, y, cz, w + 1.2, 0.18, t + 1.2, 0, 0x4a4e4a);
	for (const [a, b2, l, d] of [[0, 1, w + 1.2, 0.04], [0, -1, w + 1.2, 0.04], [1, 0, 0.04, t + 1.2], [-1, 0, 0.04, t + 1.2]]) {
		const px = cx + a * (w + 1.2) / 2, pz = cz + b2 * (t + 1.2) / 2; for (const hh of [0.5, 1.0]) sam.box('stahl', px, y + 0.18 + hh, pz, l, 0.04, d);
	}
	for (let i = 0; i <= 8; i++) { const u = -0.5 + i / 8; for (const [px, pz] of [[cx + u * (w + 1.2), cz - (t + 1.2) / 2], [cx + u * (w + 1.2), cz + (t + 1.2) / 2], [cx - (w + 1.2) / 2, cz + u * (t + 1.2)], [cx + (w + 1.2) / 2, cz + u * (t + 1.2)]]) sam.kiste('stahl', px, y + 0.18, pz, 0.05, 1.0, 0.05); }
	sam.kiste('farbe', cx, y + 0.18, cz, w * 0.55, 1.8, t * 0.55, 0, 0x2f6a56); sam.box('farbe', cx, y + 2.05, cz, w * 0.6, 0.12, t * 0.6, 0, 0x244d40);
	sam.kiste('glas', cx, y + 0.9, cz + t * 0.275 + 0.02, w * 0.4, 0.7, 0.02);
	// Antennenmast mit Windgeber und kleiner Gitterstütze
	strebe(sam, 'stahl', [cx + 1.0, y + 2.1, cz - 0.8], [cx + 1.0, y + 8.5, cz - 0.8], 0.05, 6); strebe(sam, 'stahlhell', [cx - 1.2, y + 2.1, cz + 0.3], [cx - 1.2, y + 5.0, cz + 0.3], 0.04, 5); sam.box('stahl', cx - 1.2, y + 5.0, cz + 0.3, 1.6, 0.04, 0.04);
	sam.kiste('stahlhell', cx + 0.2, y + 2.17, cz + 0.4, 0.5, 0.5, 0.5, 0.3, 0xdddddd); sam.box('lampe', cx + 1.0, y + 8.7, cz - 0.8, 0.1, 0.1, 0.1);
	tafeln.push({ x: cx, y: y - 2.5, z: cz + t / 2 + 0.07, ry: 0, w: 4.0, h: 0.6, tex: schildTextur([['WETTERWARTE BROCKEN', 44], ['Deutscher Wetterdienst', 30]], { grund: '#f4f1e6', schrift: '#2a2f33', rand: '#2a2f33', breite: 512, hoehe: 160 }) });
}
// kleines Haus mit Satteldach (Brockengarten-Schuppen, Hütten)
export function kleinhaus(sam, x, y, z, w, d, h, ry, wand, dach, farbeWand = 0xffffff, farbeDach = 0xffffff) {
	sam.box(wand, x, y + h / 2, z, w, h, d, ry, farbeWand);
	const c = Math.cos(ry), s = Math.sin(ry), roofH = d * 0.22, len = Math.hypot(d / 2 + 0.25, roofH), ang = Math.atan2(roofH, d / 2 + 0.25);
	for (const k of [-1, 1]) sam.box(dach, x - s * k * (d / 4 + 0.12), y + h + roofH / 2 + 0.04, z - c * k * (d / 4 + 0.12), w + 0.5, 0.08, len, ry, farbeDach, k * ang);
	sam.kiste(wand, x, y + h, z, w - 0.05, roofH, 0.06, ry + Math.PI / 2 * 0, farbeWand);
}
