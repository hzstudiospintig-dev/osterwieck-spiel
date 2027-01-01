// Brockenkuppe: Schmalspurbahn (30.12.2026). Gleise aus OpenStreetMap (HSB, Spurweite 1000 mm) auf dem Plateau, Bahnsteige, Weichen, Prellböcke,
// ein stehender Zug (Dampflok Baureihe 99.72–79 + weinrote Reisezugwagen). Vorbild: Fotos „Bahnhof Brocken“, „99 7236 at Station Brocken“, „99 7247-2 Brocken“ (Commons).
import * as THREE from 'three';
import { Sam } from './brocken_geo.js';
import { schildTextur } from './brocken_stoffe.js';
import { strebe } from './brocken_teile.js';
import { BB, naechster, pose as bbPose } from './brockenbahn_daten.js'; // Brockenbahn (31.12.2026): Höhenlinie und Hauptstrecke kommen von src/brockenbahn*.js, sobald geladen

const RAD = Math.PI / 180;
// Linienzug (flach [x, z, x, z …]) in gleichmäßige Punkte [x, z] im Abstand ds zerlegen; mit Bogenlänge. Ecken werden leicht abgerundet (Chaikin).
export function glatt(flach, ds = 0.8, runden = 2) {
	let P = []; for (let i = 0; i < flach.length; i += 2) P.push([flach[i], flach[i + 1]]);
	for (let k = 0; k < runden; k++) { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; Q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } Q.push(P[P.length - 1]); P = Q; }
	const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
	const gesamt = L[L.length - 1], n = Math.max(1, Math.round(gesamt / ds)), aus = []; let j = 0;
	for (let i = 0; i <= n; i++) { const s = gesamt * i / n; while (j < P.length - 2 && L[j + 1] < s) j++; const t = (s - L[j]) / ((L[j + 1] - L[j]) || 1); aus.push([P[j][0] + (P[j + 1][0] - P[j][0]) * t, P[j][1] + (P[j + 1][1] - P[j][1]) * t]); }
	aus.laenge = gesamt; return aus;
}
// Gleise bauen. hy(x, z) = Geländehöhe. Rückgabe: Gleislinien (für den Zug) und Weichen/Prellböcke
export function bauGleise(sam, d, hy, mitte, radius, ds = 0.9) {
	const aus = { gleise: [], weichen: [], prell: [] };
	const nah = (x, z) => Math.hypot(x - mitte[0], z - mitte[1]) < radius;
	const enden = [];
	const hauptstrecke = BB.bereit; // Brockenbahn geladen: Weg 282842367 (Spirale) zeichnet src/brockenbahn_strecke.js, die letzten 350 m bis zum Bahnhof hier mit der Höhenlinie der Bahn
	for (const gl of d.gleise) {
		if (hauptstrecke && gl.id === 282842367) continue;
		// Teilstücke innerhalb des Radius
		const L = glatt(gl.p, ds, 2), ys = L.map(p => hy(p[0], p[1]));
		// Höhenverlauf glätten (Tiefpass), damit das Gleis nicht jede Mulde mitmacht
		const y = ys.slice(); for (let it = 0; it < 6; it++) for (let i = 1; i < y.length - 1; i++) y[i] = (y[i - 1] + y[i] * 2 + y[i + 1]) / 4;
		if (hauptstrecke && (gl.id === 184922753 || gl.id === 184934651)) { for (let i = 0; i < y.length; i++) y[i] = bbPose(naechster(L[i][0], L[i][1], BB.laenge - 420).s).y; }  // Gleis und Zug auf derselben Höhe
		let teil = [];
		const flush = () => { if (teil.length > 2) schiene(sam, teil, ds); teil = []; };
		L.forEach((p, i) => { if (nah(p[0], p[1])) teil.push([p[0], y[i] + 0.13, p[1]]); else flush(); }); flush();
		aus.gleise.push({ id: gl.id, ref: gl.ref, L, y });
		enden.push({ gl, a: gl.p.slice(0, 2), b: gl.p.slice(-2) });
	}
	// Knoten: wo drei Gleise zusammentreffen, liegt eine Weiche; freie Enden im Bahnhof sind Prellböcke
	const alle = []; for (const e of enden) { alle.push({ p: e.a, gl: e.gl, ende: 'a' }, { p: e.b, gl: e.gl, ende: 'b' }); }
	for (const q of alle) {
		const gleich = alle.filter(r => Math.hypot(r.p[0] - q.p[0], r.p[1] - q.p[1]) < 0.8);
		if (gleich.length >= 3 && gleich[0] === q) { aus.weichen.push({ x: q.p[0], z: q.p[1], n: gleich.length, gl: gleich.map(g => g.gl) }); weicheTeile(sam, hy, q.p, gleich); }
		if (gleich.length === 1 && nah(q.p[0], q.p[1]) && Math.hypot(q.p[0] - mitte[0], q.p[1] - mitte[1]) < 140) aus.prell.push({ x: q.p[0], z: q.p[1], gl: q.gl, ende: q.ende });
	}
	return aus;
}
// Weiche (31.12.2026): aus den Richtungen der drei Gleise am Knoten – zwei Zungen (spitz zulaufend), Backenschienen, Herzstück mit Radlenkern, Spurstangen. Maße geschätzt (Schmalspur-Weiche, ca. 6 m bis zum Herz).
function weicheTeile(sam, hy, p, gleich) {
	const dirs = gleich.map(g => { const q = g.gl.p, n = q.length, a = g.ende === 'a' ? [q[0], q[1]] : [q[n - 2], q[n - 1]], b = g.ende === 'a' ? [q[2], q[3]] : [q[n - 4], q[n - 3]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
	// Stammgleis = das, dessen Richtung am weitesten von den beiden anderen liegt; die beiden anderen verzweigen
	let best = 0, st = 0; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, k = (i + 2) % 3; const sc = Math.min(-(dirs[i][0] * dirs[j][0] + dirs[i][1] * dirs[j][1]), -(dirs[i][0] * dirs[k][0] + dirs[i][1] * dirs[k][1])); if (sc > best || i === 0) { best = sc; st = i; } }
	const ab = [0, 1, 2].filter(i => i !== st).map(i => dirs[i]), y0 = hy(p[0], p[1]) + 0.13;
	for (const dv of ab) {
		const ry = Math.atan2(-dv[1], dv[0]), nx = -dv[1], nz = dv[0];
		for (const sg of [-1, 1]) { // Zungen (schlank) und Backenschienen an den Außenseiten
			const mx = p[0] + dv[0] * 1.3 + nx * sg * 0.5, mz = p[1] + dv[1] * 1.3 + nz * sg * 0.5;
			sam.box('stahlhell', mx, y0 + 0.06, mz, 2.4, 0.1, 0.045, ry + sg * 0.012, 0xffffff);
		}
		const hx = p[0] + dv[0] * 5.2, hz = p[1] + dv[1] * 5.2; sam.box('schwarz', hx, y0 + 0.07, hz, 0.9, 0.12, 0.2, ry, 0xffffff);          // Herzstück
		for (const sg of [-1, 1]) sam.box('stahl', hx + nx * sg * 0.42, y0 + 0.06, hz + nz * sg * 0.42, 1.3, 0.08, 0.04, ry, 0xffffff);          // Radlenker
		sam.box('schwarz', p[0] + dv[0] * 2.4, y0 + 0.03, p[1] + dv[1] * 2.4, 0.05, 0.05, 1.2, ry, 0xffffff);                                      // Spurstange
	}
}
// Schotterbett, Schwellen, zwei Schienen entlang pts [[x, y, z], …] (y = Schienenoberkante − 0,12)
function schiene(sam, pts, ds = 0.9) {
	sam.band('schotter', pts.map(p => [p[0], p[1] - 0.12, p[2]]), [[-2.15, -0.22], [-1.55, 0.0], [1.55, 0.0], [2.15, -0.22]], 0xffffff, false, 2);
	// Schwellen alle 0,66 m
	let akk = 0;
	for (let i = 1; i < pts.length; i++) {
		const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]); akk += l;
		const sa = ds > 1.2 ? 1.3 : 0.66; if (akk < sa) continue; akk -= sa;
		sam.box('schwelle', b[0], b[1] - 0.04, b[2], 0.2, 0.13, 1.9, Math.atan2(-(b[2] - a[2]), b[0] - a[0]) + Math.PI / 2 * 0 + Math.PI / 2 - Math.PI / 2);
	}
	for (const s of [-1, 1]) sam.band('rail', pts.map(p => [p[0], p[1] + 0.02, p[2]]), [[s * 0.535 - 0.04, 0], [s * 0.535 - 0.04, 0.13], [s * 0.535 + 0.04, 0.13], [s * 0.535 + 0.04, 0]], 0xffffff, false, 1);
}
// Pose auf der Gleislinie bei Bogenlänge s (von Ende b bzw. a her): { x, y, z, yaw } ; yaw = Blick entlang der Richtung dir (+1 = zum Ende b)
export function posAuf(g, s, hoch = 0.13) {
	const L = g.L, Y = g.y; let acc = 0;
	for (let i = 1; i < L.length; i++) {
		const l = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
		if (acc + l >= s || i === L.length - 1) { const t = Math.min(1, Math.max(0, (s - acc) / (l || 1))); return { x: L[i - 1][0] + (L[i][0] - L[i - 1][0]) * t, z: L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t, y: Y[i - 1] + (Y[i] - Y[i - 1]) * t + hoch, dx: (L[i][0] - L[i - 1][0]) / (l || 1), dz: (L[i][1] - L[i - 1][1]) / (l || 1) }; }
		acc += l;
	}
}
export function laenge(g) { let a = 0; for (let i = 1; i < g.L.length; i++) a += Math.hypot(g.L[i][0] - g.L[i - 1][0], g.L[i][1] - g.L[i - 1][1]); return a; }

// ---------- Prellbock: zwei Pfosten, Querbalken rot-weiß, Schotterhaufen ----------
export function bauPrellbock(sam, x, y, z, yaw) { // yaw = Richtung des Gleises zum Prellbock hin
	const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v) => [x + c * u - s * v, z - s * u + c * v];
	for (const v of [-0.7, 0.7]) { const [px, pz] = P(0, v); sam.kiste('schwarz', px, y - 0.35, pz, 0.25, 1.5, 0.25, yaw); }
	const [bx, bz] = P(0.05, 0); sam.box('weiss', bx, y + 0.95, bz, 0.3, 0.32, 2.0, yaw);
	for (let k = 0; k < 5; k++) { const [sx, sz] = P(0.21, -0.8 + k * 0.4); sam.box('mastrot', sx, y + 0.95, sz, 0.02, 0.3, 0.2, yaw); }
	const [hx, hz] = P(1.1, 0); sam.cyl('schotter', hx, y - 0.4, hz, 1.6, 0.6, 0.9, 7, 0xffffff);
	for (const v of [-0.55, 0.55]) { const [px, pz] = P(-0.15, v); sam.cyl('stahlhell', px, y + 0.52, pz, 0.14, 0.14, 0.34, 10, 0xffffff, false, 0, 0, Math.PI / 2); }
}
// Weichenlaterne (blau-weiß) und Stellhebel
export function bauWeiche(sam, x, y, z) {
	sam.kiste('schwarz', x + 1.6, y - 0.1, z + 0.5, 0.06, 1.3, 0.06); sam.kiste('lampe', x + 1.6, y + 1.2, z + 0.5, 0.24, 0.3, 0.24);
	sam.box('stahl', x, y + 0.04, z, 0.12, 0.04, 2.0, 0.5); sam.kiste('stahl', x + 0.3, y, z - 0.9, 0.5, 0.4, 0.34, 0.4, 0x8a8a80);
}

// ============================================================ Dampflok 99 72xx ============================================================
// Lokal: +x = Fahrtrichtung (Schlot vorn), y = Schienenoberkante 0, z = quer. Länge ~11,9 m, Breite 2,45 m, Höhe 3,45 m
export function bauLok(S, nummer = '99 7234-0') {
	const sam = new Sam(S), schw = 'lokSchwarz', rot = 'lokRot', W = 0xffffff;
	// Rahmen und Pufferbohlen
	sam.kiste(rot, 0, 0.55, 0, 10.8, 0.4, 1.7); sam.kiste(rot, 5.75, 0.45, 0, 0.35, 0.8, 2.42); sam.kiste(rot, -5.75, 0.45, 0, 0.35, 0.8, 2.42);
	for (const x of [5.95, -5.95]) for (const z of [-0.85, 0.85]) { sam.rohr('stahlhell', x, 0.72, z, 0.12, 0.12, 0.36, 'x', 10); sam.box('stahlhell', x + Math.sign(x) * 0.18, 0.72, z, 0.04, 0.34, 0.34); }
	// Räder: vier gekuppelte (Ø 1,0 m, rot, schwarze Reifen), Lauf- und Schleppachse Ø 0,6
	const rad = (x, r) => {
		for (const z of [-0.64, 0.64]) { sam.rohr(rot, x, r, z, r * 0.94, r * 0.94, 0.12, 'z', 20); sam.rohr(schw, x, r, z + Math.sign(z) * 0.03, r, r, 0.08, 'z', 20); sam.rohr('stahlhell', x, r, z + Math.sign(z) * 0.08, r * 0.28, r * 0.28, 0.05, 'z', 10); }
		sam.rohr(schw, x, r, 0, 0.07, 0.07, 1.4, 'z', 8);
	};
	for (const x of [-1.9, -0.65, 0.6, 1.85]) rad(x, 0.5); rad(3.9, 0.3); rad(-4.1, 0.3);
	// Kuppelstangen und Zylinder
	for (const z of [-0.78, 0.78]) { sam.box('stahlhell', 0.1, 0.55, z, 3.9, 0.07, 0.05); sam.box('stahlhell', 1.9, 0.88, z, 1.8, 0.09, 0.06); sam.rohr(rot, 2.9, 0.85, z * 1.12, 0.22, 0.22, 1.1, 'x', 12); }
	// Kessel (Ø 1,4 m) mit Rauchkammer; Wasserkästen links und rechts
	sam.rohr(schw, 0.5, 2.0, 0, 0.72, 0.72, 5.6, 'x', 24); sam.rohr(schw, 3.6, 2.0, 0, 0.78, 0.78, 1.6, 'x', 24);
	sam.rohr('stahl', 4.43, 2.0, 0, 0.7, 0.7, 0.07, 'x', 24); sam.rohr('stahlhell', 4.48, 2.0, 0, 0.12, 0.12, 0.08, 'x', 10);
	for (const s of [-1, 1]) { sam.kiste(schw, 0.9, 1.15, s * 1.0, 4.6, 1.2, 0.55); sam.kiste(schw, 0.9, 2.35, s * 1.0, 4.6, 0.06, 0.56); }
	// Schlot, Dome, Pfeife
	sam.rohr(schw, 3.7, 3.0, 0, 0.2, 0.2, 0.7, 'y', 12); sam.rohr(schw, 3.7, 3.45, 0, 0.36, 0.2, 0.3, 'y', 12);
	sam.rohr(schw, 1.1, 2.95, 0, 0.42, 0.42, 0.45, 'y', 14); sam.rohr(schw, 1.1, 3.25, 0, 0.18, 0.35, 0.18, 'y', 14); sam.rohr(schw, -0.6, 2.9, 0, 0.4, 0.4, 0.4, 'y', 14); sam.rohr('messing', -0.6, 3.2, 0, 0.14, 0.14, 0.2, 'y', 8);
	sam.rohr('stahl', 2.1, 2.9, 0, 0.12, 0.12, 0.4, 'y', 8);
	// Führerhaus mit Dach und Fenstern
	sam.kiste(schw, -3.6, 1.0, 0, 3.0, 1.55, 2.35); sam.kiste(schw, -3.6, 2.55, 0, 3.3, 0.14, 2.55); sam.kiste(schw, -3.6, 2.69, 0, 2.9, 0.16, 2.1);
	for (const s of [-1, 1]) sam.box('glas', -3.2, 1.95, s * 1.185, 1.0, 0.65, 0.02); for (const z of [-0.7, 0.7]) sam.box('glas', -2.095, 1.95, z, 0.02, 0.6, 0.5);
	sam.kiste(schw, -5.4, 1.0, 0, 0.9, 1.4, 2.0); // Kohlekasten
	// Lampen: zwei auf der Pufferbohle, eine oben auf der Rauchkammer
	for (const z of [-0.8, 0.8]) { sam.rohr('stahlhell', 5.95, 1.2, z, 0.16, 0.16, 0.2, 'x', 12); sam.rohr('lampe', 6.07, 1.2, z, 0.12, 0.12, 0.05, 'x', 12); }
	sam.rohr('stahlhell', 4.3, 3.0, 0, 0.17, 0.17, 0.2, 'x', 12); sam.rohr('lampe', 4.43, 3.0, 0, 0.12, 0.12, 0.05, 'x', 12);
	const g = sam.gruppe('lok');
	const mat = new THREE.MeshStandardMaterial({ map: schildTextur([[nummer, 72]], { grund: '#17181a', schrift: '#f2efe6', rand: null, breite: 256, hoehe: 96 }), roughness: 0.5 });
	const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.26), mat); sg.position.set(4.49, 2.5, 0); sg.rotation.y = Math.PI / 2; g.add(sg);
	const sg2 = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.26), mat); sg2.position.set(0.9, 2.15, 1.29); g.add(sg2); const sg3 = sg2.clone(); sg3.position.z = -1.29; sg3.rotation.y = Math.PI; g.add(sg3);
	return g;
}

// ============================================================ Reisezugwagen (HSB, weinrot) ============================================================
export function bauWagen(S, laenge = 10.8) {
	const sam = new Sam(S), L = laenge, B = 2.5;
	sam.kiste('schwarz', 0, 0.55, 0, L - 0.4, 0.3, 1.6);                              // Untergestell
	sam.kiste('wagenRot', 0, 0.82, 0, L, 1.55, B - 0.1);                              // Wagenkasten unten (bis Fensterunterkante)
	sam.kiste('wagenRot', 0, 2.37, 0, L, 0.35, B - 0.1);                              // über den Fenstern
	sam.kiste('wagenBeige', 0, 2.32, 0, L + 0.02, 0.07, B - 0.06);                    // Zierlinie
	// Dach: Mitte flach, Seiten abfallend (angenähertes Tonnendach)
	sam.box('wagenDach', 0, 2.93, 0, L + 0.3, 0.1, 1.5); for (const s of [-1, 1]) { sam.box('wagenDach', 0, 2.8, s * 0.97, L + 0.3, 0.1, 0.6, 0, 0xffffff, -s * 0.42); }
	// Fenster: Felder je Seite, Türen an den Enden
	const n = Math.floor((L - 2.4) / 1.25);
	for (const s of [-1, 1]) {
		for (let i = 0; i < n; i++) { const x = -((n - 1) * 1.25) / 2 + i * 1.25; sam.box('wagenBeige', x, 1.95, s * (B / 2 - 0.052), 1.04, 0.96, 0.012); sam.box('glas', x, 1.95, s * (B / 2 - 0.045), 0.94, 0.86, 0.02); }
		for (const x of [-(L / 2 - 0.8), L / 2 - 0.8]) { sam.box('rahmenDunkel', x, 1.65, s * (B / 2 - 0.04), 0.8, 1.9, 0.03); sam.box('glas', x, 2.0, s * (B / 2 - 0.058), 0.5, 0.7, 0.012); }
	}
	// Stirnseiten: Plattform mit Geländer, Puffer
	for (const e of [-1, 1]) { sam.kiste('schwarz', e * (L / 2 + 0.5), 0.88, 0, 1.0, 0.12, 2.1); for (const z of [-0.95, 0.95]) sam.kiste('stahl', e * (L / 2 + 0.95), 0.95, z, 0.05, 1.0, 0.05); sam.box('stahl', e * (L / 2 + 0.95), 1.95, 0, 0.05, 0.05, 1.9); for (const z of [-0.7, 0.7]) sam.rohr('stahlhell', e * (L / 2 + 0.2), 0.75, z, 0.1, 0.1, 0.32, 'x', 8); }
	// Drehgestelle
	for (const e of [-1, 1]) for (const dx of [-0.6, 0.6]) { const x = e * (L / 2 - 1.9) + dx; for (const z of [-0.6, 0.6]) sam.rohr('schwarz', x, 0.34, z, 0.34, 0.34, 0.1, 'z', 14); sam.rohr('schwarz', x, 0.34, 0, 0.05, 0.05, 1.3, 'z', 6); }
	return sam.gruppe('wagen');
}

// ============================================================ Bahnsteige ============================================================
// OSM liefert die Bahnsteigkante (Seite am Gleis). Fläche = 4,6 m breit, auf der vom Gleis abgewandten Seite, 40 cm über der Schiene.
export function bauBahnsteige(sam, d, gleisL, hy) {
	const info = [];
	const alle = []; for (const g of gleisL) for (let i = 0; i < g.L.length; i += 3) alle.push(g.L[i]);
	const minAbst = (x, z) => { let m = 1e9; for (const p of alle) { const q = Math.hypot(p[0] - x, p[1] - z); if (q < m) m = q; } return m; };
	for (const b of d.bahnsteige) {
		const L = glatt(b.p, 1.0, 1); if (L.length < 3) continue;
		const mid = L[L.length >> 1], nx = -(L[(L.length >> 1) + 1][1] - L[(L.length >> 1) - 1][1]), nz = L[(L.length >> 1) + 1][0] - L[(L.length >> 1) - 1][0], nl = Math.hypot(nx, nz) || 1;
		const sgn = minAbst(mid[0] + nx / nl * 3, mid[1] + nz / nl * 3) > minAbst(mid[0] - nx / nl * 3, mid[1] - nz / nl * 3) ? 1 : -1;
		const pts = L.map(p => [p[0], hy(p[0], p[1]) + 0.46, p[1]]);
		for (let it = 0; it < 4; it++) for (let i = 1; i < pts.length - 1; i++) pts[i][1] = (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4;
		// band(): Querschnitt wird mit s * (−dz, dx) abgetragen
		sam.band('beton', pts, [[0, -0.5], [0, 0], [sgn * 4.6, 0], [sgn * 4.6, -0.5]].map(([s, h]) => [-s, h]), 0xe0ded8, false, 3);
		// helle Kantenlinie
		sam.band('weiss', pts.map(p => [p[0], p[1] + 0.012, p[2]]), [[0.0, 0], [-sgn * 0.0 + (-sgn) * 0.0, 0]].concat([[0, 0]]).slice(0, 0).concat([[0.02, 0], [sgn * -0.22, 0]]), 0xffffff, false, 3);
		info.push({ id: b.id, ref: b.ref, pts, sgn });
	}
	return info;
}
// Zug: Lok am Gleis-Ende (Prellbock), dahinter n Wagen. g = Gleis-Datensatz (L, y); Ende b = Prellbockseite
export function stelleZug(S, g, nWagen = 4) {
	const G = new THREE.Group(); G.name = 'brocken-zug'; const Lt = laenge(g);
	if (BB.bereit) { const d = new THREE.Object3D(); d.userData.lok = true; d.position.set(0, -2000, 0); G.add(d); G.userData.laenge = 0; return G; } // fahrender Zug (src/brockenbahn*.js) übernimmt; Platzhalter für den Dampf in brocken.js
	const lok = bauLok(S), setze = (m, s, hoch) => { const p = posAuf(g, s, hoch); m.position.set(p.x, p.y, p.z); m.rotation.y = Math.atan2(-p.dz, p.dx); G.add(m); return m; };
	setze(lok, Lt - 9.5, 0.14).userData.lok = true;
	let s = Lt - 9.5 - 6.0 - 1.9 - 5.4;
	const wagen = bauWagen(S); for (let i = 0; i < nWagen; i++) { setze(i ? wagen.clone() : wagen, s, 0.14); s -= 10.8 + 1.9; }
	G.userData.laenge = 9.5 + 6 + nWagen * 12.7;
	return G;
}
