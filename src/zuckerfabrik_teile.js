// Zuckerfabrik Schladen: Bauteile (30.12.2026). Maße/Lagen aus LoD2 + DOM1 (daten/zuckerfabrik.json), Aussehen nach Fotos (Wikimedia Commons, nur angesehen):
//  · Zuckersilos: weiße Zylinder, senkrechte Blechstöße, flaches graues Kegeldach mit Geländer, Antennen; Emblem auf der Nordseite des Ostsilos; weißer Aufzugturm mit Maschinenraum
//  · Schornstein: rotbrauner Klinker, verjüngt, Galerie bei etwa 60 %, Eisenbänder, Steigleiter, rote Hindernisfeuer
//  · Extraktionsturm (2026 neu: 39 m hoch, 12 m Durchmesser laut Werksmitteilung), Schrägband zum Turmkopf, Kalkofen (schlanker Stahlturm mit Bühnen)
//  · Dicksafttanks (verwittertes Grau, flaches Dach mit Rand), weiße Wellblechtürme, Stahlgestelle (Rübenannahme), Bänder, Rohrbrücken
import * as THREE from 'three';
import { baueWand, baueDach, fensterEin, wandAchsen, newell, imVieleck2 } from './brocken_geo.js';

const TAU = Math.PI * 2;
export const stufe = { klein: false };   // wird von zuckerfabrik.js gesetzt: kleine Stufen bekommen gröbere Rundungen und weniger Kleinteile
// Reifen (Handlauf) und flache Scheibe (Podest), wie am Brocken-Mast
export function ring(sam, mat, cx, y, cz, R, r, seg = 40, farbe = 0xffffff) {
	const g = new THREE.TorusGeometry(R, r, stufe.klein ? 3 : 4, Math.max(10, Math.round(seg * (stufe.klein ? 0.45 : 0.7)))); g.rotateX(Math.PI / 2); sam.geo(mat, g, new THREE.Matrix4().makeTranslation(cx, y, cz), farbe);
}
export function scheibe(sam, mat, cx, y, cz, rIn, rOut, seg = 40, farbe = 0xffffff, dicke = 0) {
	const g = rIn > 0 ? new THREE.RingGeometry(rIn, rOut, seg, 1) : new THREE.CircleGeometry(rOut, seg);
	g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
	sam.geo(mat, g, new THREE.Matrix4().makeTranslation(cx, y, cz), farbe);
	if (dicke > 0) { const g2 = g.clone(); g2.rotateX(Math.PI); sam.geo(mat, g2, new THREE.Matrix4().makeTranslation(cx, y - dicke, cz), farbe); }
}
// Rohr/Strebe von a nach b (Kreisquerschnitt)
export function strebe(sam, mat, a, b, r, seg = 6, farbe = 0xffffff) {
	const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); if (L < 1e-3) return;
	const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
	const g = new THREE.CylinderGeometry(r, r, L, seg, 1, false), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * L);
	sam.geo(mat, g, new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, new THREE.Vector3(1, 1, 1)), farbe);
}
// Kasten längs der Strecke a→b (w quer, h hoch), auch schräg
export function balken(sam, mat, a, b, w, h, farbe = 0xffffff) {
	const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], hl = Math.hypot(dx, dz), L = Math.hypot(hl, dy);
	sam.box(mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, L, h, w, Math.atan2(-dz, dx), farbe, 0, Math.atan2(dy, hl || 1e-6));
}
// Geländer um einen Kreis: Pfosten + zwei Holme
function gelaender(sam, x, y, z, R, mat = 'stahl', n = 0, hoch = 1.1) {
	const k = Math.max(8, Math.round((n || Math.max(10, Math.round(R * 2.2))) * (stufe.klein ? 0.5 : 0.75)));
	for (let i = 0; i < k; i++) { const a = i / k * TAU; sam.kiste(mat, x + Math.cos(a) * R, y, z + Math.sin(a) * R, 0.06, hoch, 0.06); }
	ring(sam, mat, x, y + hoch, z, R, 0.04, Math.max(24, k * 2)); ring(sam, mat, x, y + hoch * 0.5, z, R, 0.03, Math.max(24, k * 2));
}
// Geländer längs einer Strecke (zwei Holme + Pfosten alle 3 m), seitlich versetzt um ±s
export function gelaenderStrecke(sam, a, b, s, mat = 'stahl', hoch = 1.1) {
	const dx = b[0] - a[0], dz = b[2] - a[2], hl = Math.hypot(dx, dz) || 1, nx = -dz / hl, nz = dx / hl, L = Math.hypot(hl, b[1] - a[1]);
	for (const sd of [-s, s]) {
		const A = [a[0] + nx * sd, a[1], a[2] + nz * sd], B = [b[0] + nx * sd, b[1], b[2] + nz * sd];
		balken(sam, mat, [A[0], A[1] + hoch, A[2]], [B[0], B[1] + hoch, B[2]], 0.05, 0.05); balken(sam, mat, [A[0], A[1] + hoch * 0.5, A[2]], [B[0], B[1] + hoch * 0.5, B[2]], 0.04, 0.04);
		const n = Math.max(1, Math.round(L / (stufe.klein ? 5 : 3))); for (let i = 0; i <= n; i++) { const t = i / n; sam.kiste(mat, A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t, 0.05, hoch, 0.05); }
	}
}
// Steigleiter mit Rückenschutz an einer senkrechten Fläche (Position, Höhe von y0 bis y1, Richtung nach außen ry)
export function leiter(sam, x, y0, y1, z, ry = 0, mat = 'stahlDunkel') {
	const c = Math.cos(ry), s = Math.sin(ry);
	for (const u of [-0.22, 0.22]) sam.kiste(mat, x + c * u, y0, z - s * u, 0.05, y1 - y0, 0.05);
	for (let y = y0 + 0.5; y < y1; y += 0.4) sam.box(mat, x, y, z, 0.5, 0.03, 0.03, ry);
	for (let y = y0 + 2.2; y < y1; y += 0.9) ring(sam, mat, x + s * 0.0, y, z, 0.42, 0.02, 10);
}

// ============================================================ Silos ============================================================
// b: { x, z, r, wand, g, oben }; emblem: Zeichen auf der Nordseite (Foto: nur am Ostsilo)
export function bauSilo(sam, b, S, emblem = false) {
	const { x, z, r } = b, y0 = b.g, H = b.wand, spitze = b.oben - b.g;
	sam.cyl('beton', x, y0 - 0.5, z, r + 0.45, r + 0.45, 1.6, 48, 0xffffff);                 // Sockelring
	sam.cyl('silo', x, y0, z, r, r, H, 56);                                                  // Wand
	for (const dh of [0.6, H * 0.5]) ring(sam, 'weiss', x, y0 + dh, z, r + 0.02, 0.05, 56);  // Blechstöße (leichte Wülste)
	// Dach: flacher Kegel (grau), kleine Lüfter, Antennen, Geländerkranz am Rand
	const rise = Math.max(2.5, spitze - H - 2.2);
	sam.cyl('stahl', x, y0 + H, z, r + 0.05, 1.6, rise, 56);
	sam.cyl('stahlHell', x, y0 + H + rise, z, 1.6, 1.3, 0.6, 16);
	gelaender(sam, x, y0 + H, z, r - 0.1, 'stahlHell', 70, 1.1);
	for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4, rr = r * 0.55; sam.cyl('rohr', x + Math.cos(a) * rr, y0 + H + rise * 0.45, z + Math.sin(a) * rr, 0.5, 0.45, 1.4, 12); sam.cyl('stahlDunkel', x + Math.cos(a) * rr, y0 + H + rise * 0.45 + 1.4, z + Math.sin(a) * rr, 0.62, 0.62, 0.15, 12); }
	for (const [ax, az, hh] of [[1.2, 0.8, 5.6], [-1.4, -0.6, 4.2], [0.3, -1.6, 3.4]]) { sam.kiste('stahlDunkel', x + ax, y0 + H + rise, z + az, 0.07, hh, 0.07); sam.kiste('stahlDunkel', x + ax - 0.5, y0 + H + rise + hh - 0.9, z + az, 1.0, 0.05, 0.05); }
	// Eingänge unten (Türen) und umlaufender Rohrkranz in 5 m Höhe
	for (const a of [0.9, 3.6]) { const px = x + Math.sin(a) * (r + 0.02), pz = z + Math.cos(a) * (r + 0.02); sam.box('schwarz', px, y0 + 1.5, pz, 2.2, 3.0, 0.2, a); }
	if (emblem) { // Emblem: Kreisbogenstück auf der Nordseite (θ = π zeigt nach −z), 15 m breit, 3,75 m hoch, auf 62 % der Wandhöhe
		const len = 15 / r, g = new THREE.CylinderGeometry(r + 0.06, r + 0.06, 3.75, 24, 1, true, Math.PI - len / 2, len);
		sam.geo('emblem', g, new THREE.Matrix4().makeTranslation(x, y0 + H * 0.62, z), 0xffffff);
	}
}
// Aufzugturm neben den Silos: weißer Quader (aus LoD2-Grundriss), schmale Fensterschlitze, Maschinenraum mit dunklem Glasband und Flachdach
export function bauAufzugturm(sam, b) {
	const x = b.x, z = b.z, y0 = b.g, H = b.h, w = Math.max(5.5, b.w_), d = Math.max(5.5, b.d_);
	sam.kiste('beton', x, y0 - 0.4, z, w + 0.6, 1.2, d + 0.6);
	const hMasch = 4.2, hSchaft = H - hMasch;
	sam.kiste('silo', x, y0, z, w, hSchaft, d);
	for (let k = 0; k < 8; k++) { const yy = y0 + 5 + k * 5.6; for (const sz of [-1, 1]) sam.box('rahmenDunkel', x, yy, z + sz * (d / 2 + 0.02), 0.45, 2.4, 0.06); sam.box('rahmenDunkel', x + w / 2 + 0.02, yy, z, 0.06, 2.4, 0.45); }
	sam.kiste('weissblech', x, y0 + hSchaft, z, w + 1.0, hMasch, d + 1.0);                                   // Maschinenhaus leicht auskragend
	for (const sz of [-1, 1]) sam.box('glasHell', x, y0 + hSchaft + hMasch * 0.5, z + sz * ((d + 1.0) / 2 + 0.03), w * 0.8, 1.7, 0.05);
	sam.box('glasHell', x + (w + 1.0) / 2 + 0.03, y0 + hSchaft + hMasch * 0.5, z, 0.05, 1.7, d * 0.8);
	sam.kiste('stahlDunkel', x, y0 + H, z, w + 1.3, 0.35, d + 1.3);
	for (const [ax, az] of [[-1.2, -1.0], [1.4, 1.2]]) { sam.kiste('stahlDunkel', x + ax, y0 + H + 0.35, z + az, 0.07, 4.2, 0.07); }
}

// ============================================================ Schornstein ============================================================
// b: { x, z, g, h } – h aus DOM1; Fuß Ø≈7 m (LoD2), oben Ø≈3,8 m
export function bauSchlot(sam, b, h) {
	const { x, z, g: y0 } = b, R0 = 3.5, R1 = 1.95, n = 10; let y = y0 - 0.5;
	sam.cyl('beton', x, y0 - 0.5, z, R0 + 1.0, R0 + 0.8, 3.2, 20);                                            // Sockel
	for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, r0 = R0 + (R1 - R0) * t0, r1 = R0 + (R1 - R0) * t1, y1 = y0 + 2.7 + (h - 2.7 - 1.4) * t1, yb = i ? y : y0 + 2.7; sam.cyl('schlot', x, yb, z, i ? r0 : R0, r1, y1 - yb, 24); y = y1; }
	// Eisenbänder, Galerie bei 62 %, Kopfring
	for (let k = 1; k < 9; k++) { const t = k / 9, yy = y0 + 2.7 + (h - 4.1) * t, rr = R0 + (R1 - R0) * t; ring(sam, 'stahlDunkel', x, yy, z, rr + 0.06, 0.09, 24); }
	const tg = 0.62, yg = y0 + 2.7 + (h - 4.1) * tg, rg = R0 + (R1 - R0) * tg;
	scheibe(sam, 'rost', x, yg, z, rg, rg + 1.3, 28, 0xffffff, 0.28); gelaender(sam, x, yg, z, rg + 1.25, 'stahl', 22, 1.1);
	for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; strebe(sam, 'stahl', [x + Math.cos(a) * rg, yg - 1.6, z + Math.sin(a) * rg], [x + Math.cos(a) * (rg + 1.2), yg - 0.2, z + Math.sin(a) * (rg + 1.2)], 0.05, 5); }
	const yt = y0 + h - 1.4; sam.cyl('beton', x, yt, z, R1 + 0.35, R1 + 0.2, 1.4, 24); ring(sam, 'stahlDunkel', x, yt + 1.4, z, R1 + 0.2, 0.1, 24);
	sam.cyl('schwarz', x, yt + 1.38, z, R1 - 0.2, R1 - 0.2, 0.05, 20);
	// Steigleiter an der Südseite (Außenwand), Blitzableiter
	const rl = (yy) => R0 + (R1 - R0) * Math.min(1, (yy - y0 - 2.7) / (h - 4.1));
	for (let yy = y0 + 3; yy < yt; yy += 3) { const rr = rl(yy); sam.kiste('stahlDunkel', x, yy, z + rr + 0.28, 0.06, 3.0, 0.06); }
	for (const u of [-0.2, 0.2]) for (let yy = y0 + 3; yy < yt; yy += 3) { const rr = rl(yy); sam.kiste('stahlDunkel', x + u, yy, z + rr + 0.12, 0.04, 3.0, 0.04); }
	sam.kiste('stahlDunkel', x - R1 + 0.2, yt + 1.4, z, 0.04, 3.2, 0.04);
	return { gipfel: yt + 1.4, galerie: yg, rGalerie: rg + 1.25 };
}

// ============================================================ Extraktionsturm ============================================================
// Neubau (Einweihung 14.08.2026): 39 m hoch, 12 m Durchmesser. Aussehen nach dem Vorgänger auf Fotos: grau-metallischer schlanker Zylinder mit Flanschringen,
// Kopfbühne mit Haube, Schrägband. Lage: am Platz des Vorgängers (LoD2 b6Eg).
export function bauExtraktion(sam, b, hy) {
	const x = b.x, z = b.z, y0 = b.g, H = 39, R = 6;
	sam.cyl('beton', x, y0 - 0.6, z, R + 1.2, R + 1.0, 2.0, 36);
	sam.cyl('silber', x, y0 + 1.4, z, R, R, H - 1.4, 48);
	for (let yy = y0 + 4.5; yy < y0 + H - 2; yy += 4.8) ring(sam, 'stahlDunkel', x, yy, z, R + 0.08, 0.14, 48);
	for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; sam.kiste('stahlHell', x + Math.cos(a) * (R + 0.05), y0 + 1.4, z + Math.sin(a) * (R + 0.05), 0.12, H - 1.4, 0.12); }
	// Kopfbühne mit Geländer, Maschinenhaube, Lüfterrohre
	scheibe(sam, 'rost', x, y0 + H, z, 0, R + 1.4, 40, 0xffffff, 0.4); gelaender(sam, x, y0 + H, z, R + 1.35, 'stahlHell', 40, 1.1);
	sam.kiste('weissblech', x, y0 + H, z, 7.0, 4.4, 7.0, 0.25); sam.kiste('stahlDunkel', x, y0 + H + 4.4, z, 7.4, 0.3, 7.4, 0.25);
	for (const sx of [-1, 1]) sam.box('glasHell', x + sx * 1.6, y0 + H + 2.6, z + 3.55, 2.2, 1.3, 0.05);
	for (const [ax, az] of [[-3.2, 2.4], [3.4, -2.6], [0.4, 4.2]]) { sam.cyl('rohr', x + ax * 1.2, y0 + H, z + az * 1.0, 0.55, 0.5, 4.0, 14); }
	leiter(sam, x + R + 0.15, y0 + 1.4, y0 + H, z, Math.PI / 2, 'stahlDunkel');
	// Rührwerk-/Antriebskasten seitlich am Turm
	sam.kiste('stahl', x - R - 1.2, y0 + 2, z, 2.4, 3.0, 4.0);
	return { gipfel: y0 + H + 4.7, kopf: [x, y0 + H, z], R };
}
// Schrägband (offene Gurtbrücke, weiß, Geländer, Stützen) von a (unten) nach b (oben): a, b = [x, y, z]
export function bauSchraegband(sam, a, b, hy, breite = 2.4, haube = false) {
	const dx = b[0] - a[0], dz = b[2] - a[2], hl = Math.hypot(dx, dz), L = Math.hypot(hl, b[1] - a[1]); if (L < 1) return;
	balken(sam, 'weiss', a, b, breite, 0.5);
	balken(sam, 'stahlDunkel', [a[0], a[1] + 0.3, a[2]], [b[0], b[1] + 0.3, b[2]], 1.0, 0.12);                      // Gurt
	for (const s of [-1, 1]) { const nx = -dz / hl * breite / 2 * s, nz = dx / hl * breite / 2 * s; balken(sam, 'weiss', [a[0] + nx, a[1] + 0.25, a[2] + nz], [b[0] + nx, b[1] + 0.25, b[2] + nz], 0.1, 1.0); }
	gelaenderStrecke(sam, [a[0], a[1] + 0.5, a[2]], [b[0], b[1] + 0.5, b[2]], breite / 2 + 0.05, 'stahlHell', 1.0);
	if (haube) balken(sam, 'weissblech', [a[0], a[1] + 1.7, a[2]], [b[0], b[1] + 1.7, b[2]], breite + 0.3, 0.15);
	if (haube) for (let t = 6; t < L - 2; t += 9) { const u = t / L; for (const sd of [-1, 1]) sam.box('lampe', a[0] + dx * u - dz / hl * (breite / 2 + 0.2) * sd, a[1] + (b[1] - a[1]) * u + 1.55, a[2] + dz * u + dx / hl * (breite / 2 + 0.2) * sd, 0.3, 0.12, 0.2, Math.atan2(-dz, dx)); }   // Lampen der Bandbrücke
	const n = Math.max(2, Math.round(L / 8));
	for (let i = 1; i < n; i++) { const t = i / n, px = a[0] + dx * t, pz = a[2] + dz * t, py = a[1] + (b[1] - a[1]) * t, gy = hy(px, pz); if (py - gy > 1.5) { sam.kiste('beton', px, gy - 0.3, pz, 0.8, py - gy - 0.5, 0.8); balken(sam, 'beton', [px - dz / hl * 1.6, py - 0.45, pz + dx / hl * 1.6], [px + dz / hl * 1.6, py - 0.45, pz - dx / hl * 1.6], 0.7, 0.5); } }
}
// Kalkofen: schlanker Stahlturm (Schacht Ø≈3,6 m) mit vier Eckstützen, Bühnen alle 6 m, Parallelrohr, Kopf mit Lampen
export function bauKalkofen(sam, b) {
	const x = b.x, z = b.z, y0 = b.g, H = b.h, R = 1.9;
	sam.cyl('beton', x, y0 - 0.5, z, 3.6, 3.4, 1.4, 20);
	sam.cyl('stahlHell', x, y0, z, R, R, H - 2, 24);
	sam.cyl('stahl', x, y0 + H - 2, z, R, 1.3, 2, 24);
	for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) sam.kiste('stahlDunkel', x + sx * 2.7, y0, z + sz * 2.7, 0.36, H - 1, 0.36);
	for (let yy = y0 + 6; yy < y0 + H - 1; yy += 6) { scheibe(sam, 'rost', x, yy, z, R, 3.3, 20, 0xffffff, 0.15); gelaender(sam, x, yy, z, 3.25, 'stahl', 18, 1.0); for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) strebe(sam, 'stahl', [x + sx * 2.7, yy - 6, z + sz * 2.7 * 0.0 + sz * 2.7], [x + sx * 2.7 * -1, yy, z + sz * 2.7], 0.04, 4); }
	sam.cyl('rohrGrau', x + 4.2, y0 + 1, z + 0.5, 0.95, 0.9, H - 5, 14);
	sam.cyl('rohrGrau', x + 4.2, y0 + H - 4, z + 0.5, 0.9, 0.9, 3.0, 14);
	scheibe(sam, 'rost', x, y0 + H, z, 0, 4.1, 24, 0xffffff, 0.3); gelaender(sam, x, y0 + H, z, 4.05, 'stahlHell', 22, 1.1);
	sam.kiste('stahlDunkel', x + 1.0, y0 + H, z - 0.5, 2.4, 2.2, 2.4);
	leiter(sam, x - R - 0.1, y0 + 0.5, y0 + H, z, -Math.PI / 2);
	return { kopf: [x, y0 + H + 2, z] };
}

// ============================================================ runde Behälter ============================================================
// b: { x, z, r, wand, h, g, farbe } – Dicksafttanks (grau, großer Durchmesser), weiße Türme (Wellblech), kleine Tanks
export function bauTank(sam, b, S, fein = true) {
	const { x, z, r } = b, y0 = b.g, H = b.wand, rise = Math.max(0, b.h - b.wand), lum = ((b.farbe >> 16 & 255) + (b.farbe >> 8 & 255) + (b.farbe & 255)) / 3;
	const gross = r > 9, weiss = !gross && lum > 190;
	const mat = gross ? 'gleitbeton' : (weiss ? 'weissblech' : (lum > 150 ? 'silo' : 'beton'));
	sam.cyl('beton', x, y0 - 0.5, z, r + 0.3, r + 0.3, 1.0, Math.max(14, Math.min(48, Math.round(r * 5))));
	sam.cyl(mat, x, y0, z, r, r, H, Math.max(14, Math.min(56, Math.round(r * 6))));
	if (rise > 0.4) sam.cyl(gross ? 'dach' : 'stahl', x, y0 + H, z, r, Math.max(0.4, r * 0.12), rise, Math.max(14, Math.min(56, Math.round(r * 6))));
	else { scheibe(sam, 'dach', x, y0 + H, z, 0, r, Math.max(14, Math.min(48, Math.round(r * 5))), 0xffffff, 0.2); }
	if (r > 2.2) {
		ring(sam, 'stahlHell', x, y0 + H, z, r + 0.02, 0.08, Math.max(18, Math.round(r * 6)));
		gelaender(sam, x, y0 + H + (rise > 0.4 ? rise * 0.04 : 0), z, r - 0.08, 'stahlHell', Math.max(14, Math.round(r * 3)), 1.1);
	}
	if (H > 6 && r < 9) for (let yy = y0 + 4; yy < y0 + H - 1; yy += 4.5) ring(sam, 'stahlDunkel', x, yy, z, r + 0.05, 0.07, 28);
	if (r > 4) { // Wendeltreppe außen (Runde 4): Gitterstufen auf zwei Wangen (Stahlprofile), Wandkonsolen, Geländer mit Pfosten und zwei Holmen, Fußpodest mit Tor, Kopfpodest; Stufenhöhe ≈ 0,2 m, vom Boden bis zum Dach
		const n = Math.max(16, Math.round((H - 0.2) / (fein ? 0.24 : 0.36))), a0 = 0.6, turns = Math.max(0.6, H / (r * 7)), rc = r + 1.2, bw = 1.1, P = i => { const t = i / n, a = a0 + t * turns * TAU; return { a, y: y0 + 0.2 + t * (H - 0.2), c: Math.cos(a), s: Math.sin(a) }; };
		const W = (q, rad, dy = 0) => [x + q.c * rad, q.y + dy, z + q.s * rad];
		for (let i = 0; i <= n; i++) { const q = P(i), p = W(q, rc); sam.box('rost', p[0], p[1], p[2], 0.5, 0.06, bw, -q.a + Math.PI / 2); }                      // Gitterstufe (Tiefe 0,5 radial … quer zur Laufrichtung)
		const k = fein ? 3 : 6;
		for (let i = 0; i + k <= n; i += k) {
			const A = P(i), B = P(i + k);
			for (const dr of [-bw / 2, bw / 2]) { strebe(sam, 'stahlDunkel', W(A, rc + dr, -0.12), W(B, rc + dr, -0.12), 0.05, 4); }                        // Wangen innen und außen
			const out = W(A, rc + bw / 2 + 0.05); sam.kiste('stahlDunkel', out[0], A.y, out[2], 0.05, 1.05, 0.05);                                       // Geländerpfosten außen
			strebe(sam, 'stahlHell', W(A, rc + bw / 2 + 0.05, 1.05), W(B, rc + bw / 2 + 0.05, 1.05), 0.03, 4); strebe(sam, 'stahlHell', W(A, rc + bw / 2 + 0.05, 0.55), W(B, rc + bw / 2 + 0.05, 0.55), 0.025, 4);
			const w0 = W(A, r + 0.05, -0.1), w1 = W(A, rc - bw / 2, -0.1); strebe(sam, 'stahl', w0, w1, 0.04, 4);                                            // Wandkonsole (Wand → innere Wange)
			strebe(sam, 'stahl', W(A, r + 0.05, -1.0), W(A, rc - bw / 2, -0.12), 0.03, 4);
		}
		const q0 = P(0), q1 = P(n), f0 = W(q0, rc, 0.02), f1 = W(q1, rc, 0.02);
		sam.box('rost', f0[0] + q0.s * 0.9, f0[1] - 0.03, f0[2] - q0.c * 0.9, 1.7, 0.07, bw + 0.2, -q0.a + Math.PI / 2);                    // Fußpodest vor der ersten Stufe
		sam.box('rost', f1[0], f1[1] - 0.03, f1[2], 1.4, 0.07, bw + 0.3, -q1.a + Math.PI / 2);                                                         // Kopfpodest am Dach
		{ const g = W({ ...q0, c: Math.cos(q0.a - 0.25), s: Math.sin(q0.a - 0.25) }, rc, 0), ga = -(q0.a - 0.25) + Math.PI / 2;                          // Tor am Fuß (Gitterstäbe), verschlossen
			sam.kiste('stahlDunkel', g[0], y0, g[2], 0.08, 2.0, bw + 0.3, ga); sam.box('stahlDunkel', g[0], y0 + 2.0, g[2], 0.1, 0.08, bw + 0.4, ga); sam.box('stahlDunkel', g[0], y0 + 0.5, g[2], 0.06, 0.06, bw + 0.2, ga); sam.box('stahlDunkel', g[0], y0 + 1.3, g[2], 0.06, 0.06, bw + 0.2, ga);
			for (let q = 0; q <= 6; q++) { const o = (q / 6 - 0.5) * bw, qa = q0.a - 0.25; sam.kiste('stahlDunkel', g[0] + Math.cos(qa) * o, y0 + 0.1, g[2] + Math.sin(qa) * o, 0.03, 1.8, 0.03); }
			sam.box('gelb', g[0], y0 + 1.5, g[2], 0.02, 0.3, 0.5, ga, 0xe2c21c); }                                                                         // Schild am Tor
		for (let k = 0; k < 3; k++) { const a = 3.0 + k * 0.5; sam.rohr('rohr', x + Math.cos(a) * (r + 0.4), y0 + 2.2 + k * 0.5, z + Math.sin(a) * (r + 0.4), 0.22, 0.22, 3.0, 'y', 10); }
	}
}

// ============================================================ Stahlgestell (offene Rübenannahme/Prozessgerüste) ============================================================
// Achsparalleles Gestell über dem Rechteck-Hüllquader des Grundrisses: Stützen im Raster, Rostböden alle 6 m, Diagonalen, einzelne Behälter/Kästen darin
export function bauGestell(sam, ring0, y0, top, rnd, licht = null) {
	let mx = 0, mz = 0; const n = ring0.length / 2; for (let i = 0; i < ring0.length; i += 2) { mx += ring0[i]; mz += ring0[i + 1]; } mx /= n; mz /= n;
	let sxx = 0, sxz = 0, szz = 0; for (let i = 0; i < ring0.length; i += 2) { const dx = ring0[i] - mx, dz = ring0[i + 1] - mz; sxx += dx * dx; sxz += dx * dz; szz += dz * dz; }
	const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz), c = Math.cos(ang), s = Math.sin(ang); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
	for (let i = 0; i < ring0.length; i += 2) { const dx = ring0[i] - mx, dz = ring0[i + 1] - mz, u = dx * c + dz * s, v = -dx * s + dz * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
	const L = u1 - u0, B = v1 - v0, nu = Math.max(2, Math.round(L / (stufe.klein ? 8.5 : 5.5))), nv = Math.max(2, Math.round(B / (stufe.klein ? 8.5 : 5.5))), H = top - y0, nf = Math.max(2, Math.round(H / 6));
	const W = (u, v) => [mx + c * u - s * v, mx * 0 + mz + s * u + c * v];
	const pt = (u, v, y) => { const [x, z] = W(u, v); return [x, y, z]; };
	for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = u0 + L * i / nu, v = v0 + B * j / nv, [x, z] = W(u, v); sam.kiste('stahl', x, y0, z, 0.38, H, 0.38, -ang); }
	for (let f = 1; f <= nf; f++) {
		const y = y0 + H * f / nf;
		if (f % 2 === 1) for (const [fu, fv] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const q = pt(u0 + L * fu, v0 + B * fv, y + 1.6); sam.box('lampe', q[0], q[1], q[2], 0.35, 0.14, 0.25, -ang); if (licht) licht.push(q); }
		for (let i = 0; i <= nu; i++) balken(sam, 'stahl', pt(u0 + L * i / nu, v0, y), pt(u0 + L * i / nu, v1, y), 0.3, 0.4);
		for (let j = 0; j <= nv; j++) balken(sam, 'stahl', pt(u0, v0 + B * j / nv, y), pt(u1, v0 + B * j / nv, y), 0.3, 0.4);
		// Rostboden in einzelnen Feldern (nicht überall – offene Gerüste)
		for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) if (rnd() < (stufe.klein ? 0.45 : 0.7)) { const [x, z] = W(u0 + L * (i + 0.5) / nu, v0 + B * (j + 0.5) / nv); sam.box('rost', x, y + 0.05, z, L / nu - 0.4, 0.08, B / nv - 0.4, -ang); }
		if (f < nf) for (let i = 0; i < nu; i += 1) for (const v of [v0, v1]) if (rnd() < (stufe.klein ? 0.45 : 0.8)) { const a = pt(u0 + L * i / nu, v, y), b = pt(u0 + L * (i + 1) / nu, v, y + H / nf); if (rnd() < 0.5) strebe(sam, 'stahl', a, b, 0.07, 4); else strebe(sam, 'stahl', pt(u0 + L * (i + 1) / nu, v, y), pt(u0 + L * i / nu, v, y + H / nf), 0.07, 4); }
	}
	// Einbauten: Behälter (weiß/grau/rostbraun), Kästen
	const mats = ['weissblech', 'beton', 'rostbraun', 'silber'];
	const k = Math.max(3, Math.round(nu * nv * 0.5));
	for (let q = 0; q < k; q++) {
		const i = Math.floor(rnd() * nu), j = Math.floor(rnd() * nv), f = Math.floor(rnd() * nf), [x, z] = W(u0 + L * (i + 0.5) / nu, v0 + B * (j + 0.5) / nv), y = y0 + H * f / nf + 0.1, hh = Math.min(5, H / nf - 0.6);
		if (rnd() < 0.55) sam.cyl(mats[Math.floor(rnd() * 4)], x, y, z, 1 + rnd(), 1 + rnd(), hh, 14); else sam.kiste('stahlHell', x, y, z, 2.4, hh * 0.6, 2.0, -ang);
	}
	sam.kiste('dachHell', mx, top, mz, 0.01, 0.01, 0.01); // Marker (unsichtbar klein)
	return { mx, mz, ang, L, B };
}

// ============================================================ Rohrbrücke ============================================================
// pts = [[x, z], …] Mittellinie, y = Höhe der unteren Rohrlage, rohre = Anzahl der Leitungen. Mehrere Lagen, Dämmblech (silber) auf warmen Leitungen, Flansche, Handräder-Ventile,
// Rohrbögen (Kugelgelenke) an den Knicken, Kabelbühne (Gitterrost mit Seitenwänden) obenauf, Stützen mit Konsolen und Streben alle ~10 m
export function bauRohrbruecke(sam, pts, y, rohre, hy, mats = ['rohr', 'rohrGrau', 'stahlHell'], licht = null, fein = true) {
	if (!fein) rohre = Math.min(rohre, 3);
	const off = k => (k % 4 - 1.5) * 0.62, hoeh = k => y + Math.floor(k / 4) * 0.95 + (k % 2) * 0.12, rad = k => 0.13 + ((k * 7) % 5) * 0.045, breit = Math.min(4, rohre) * 0.62;
	const pend = [];
	for (let i = 0; i + 1 < pts.length; i++) {
		const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, nx = -uz, nz = ux;
		for (let k = 0; k < rohre; k++) {
			const o = off(k), yy = hoeh(k), r = rad(k), mat = k % 3 === 0 ? 'silber' : mats[k % mats.length], A = [a[0] + nx * o, yy, a[1] + nz * o], B = [b[0] + nx * o, yy, b[1] + nz * o];
			strebe(sam, mat, A, B, r, fein ? 8 : 6);
			const winkel = Math.atan2(-uz, ux), isoliert = mat === 'silber', medien = ['rot', 'gruen', 'blau', 'gelb'], med = medien[(k + i) % 4];
			const ringQ = (t, mt, rr, len) => { const q = [A[0] + ux * t, yy, A[2] + uz * t]; sam.cyl(mt, q[0], yy - len / 2, q[2], rr, rr, len, 8, 0xffffff, false, winkel, 0, Math.PI / 2); };
			if (fein) for (let t = 4; t < l; t += 8) { ringQ(t + 0.05, 'stahlDunkel', r * 1.34, 0.2); for (let bolt = 0; bolt < 3; bolt++) { const a = bolt / 3 * Math.PI * 2 + 0.4, q = [A[0] + ux * (t + 0.05) - nx * Math.sin(a) * r * 1.36, yy + Math.cos(a) * r * 1.36, A[2] + uz * (t + 0.05) - nz * Math.sin(a) * r * 1.36]; sam.box('stahlHell', q[0], q[1], q[2], 0.2, 0.05, 0.05, winkel); } }   // Flanschpaar mit Schrauben
			if (fein && isoliert) for (let t = 1.5; t < l; t += 6) ringQ(t, 'stahlHell', r * 1.07, 0.1);   // Blechstöße der Dämmung (Aluminiummantel)
			for (let t = 9; t < l - 1; t += fein ? 14 : 28) { ringQ(t, med, r * 1.06, 0.22); const q = [A[0] + ux * (t + 0.55), yy + r * 1.07, A[2] + uz * (t + 0.55)]; sam.box('weiss', q[0], q[1], q[2], 0.34, 0.012, 0.09, winkel); sam.box('weiss', q[0] + ux * 0.2, q[1], q[2] + uz * 0.2, 0.12, 0.012, 0.16, winkel); }   // Medienband + Fließrichtungspfeil
			if (k % 4 === 1 && l > 12) { const t = l * 0.5, q = [A[0] + ux * t, yy + r, A[2] + uz * t]; sam.cyl('stahlDunkel', q[0], q[1], q[2], 0.07, 0.07, 0.55, 6); ring(sam, 'rot', q[0], q[1] + 0.58, q[2], 0.2, 0.03, 10); sam.kiste('stahlDunkel', q[0] - 0.12, yy - 0.1, q[2] - 0.12, 0.24, r * 2 + 0.2, 0.24); }  // Ventil mit Handrad
			if (i > 0) pend.push([A, r, mat]);
		}
		const n = Math.max(1, Math.round(l / 10));
		for (let j = 0; j <= n; j++) {
			const t = j / n, px = a[0] + dx * t, pz = a[1] + dz * t, gy = hy(px, pz), top = y + Math.floor((rohre - 1) / 4) * 0.95 + 0.7;
			for (const sd of [-1, 1]) sam.kiste('stahl', px + nx * sd * (breit / 2 + 0.15), gy - 0.2, pz + nz * sd * (breit / 2 + 0.15), 0.3, y - gy + 0.0 + (top - y) - 0.4, 0.3);
			for (const sd of [-1, 1]) { const fx = px + nx * sd * (breit / 2 + 0.15), fz = pz + nz * sd * (breit / 2 + 0.15); sam.kiste('stahlDunkel', fx, gy - 0.15, fz, 0.62, 0.1, 0.62); sam.kiste('beton', fx, gy - 0.5, fz, 0.8, 0.4, 0.8); }   // Fußplatte mit Ankerschrauben auf Betonsockel
			balken(sam, 'stahl', [px + nx * (breit / 2 + 0.2), y - 0.2, pz + nz * (breit / 2 + 0.2)], [px - nx * (breit / 2 + 0.2), y - 0.2, pz - nz * (breit / 2 + 0.2)], 0.22, 0.24);
			if (j < n) strebe(sam, 'stahl', [px + nx * (breit / 2 + 0.15), gy + 0.4, pz + nz * (breit / 2 + 0.15)], [px + ux * l / n * 0.5 + nx * (breit / 2 + 0.15), y - 0.3, pz + uz * l / n * 0.5 + nz * (breit / 2 + 0.15)], 0.05, 4);
		}
		// Kabelbühne obenauf: Gitterrost mit Seitenwänden
		const top = y + Math.floor((rohre - 1) / 4) * 0.95 + 0.75, A = [a[0], top, a[1]], B = [b[0], top, b[1]];
		balken(sam, 'rost', A, B, breit * 0.85, 0.06); for (const sd of [-1, 1]) balken(sam, 'stahlHell', [A[0] + nx * sd * breit * 0.43, top + 0.12, A[2] + nz * sd * breit * 0.43], [B[0] + nx * sd * breit * 0.43, top + 0.12, B[2] + nz * sd * breit * 0.43], 0.04, 0.24);
		if (licht) for (let t = 6; t < l; t += 24) licht.push([a[0] + ux * t, top + 1.2, a[1] + uz * t]);
	}
	for (const [A, r, mat] of pend) sam.kugel(mat, A[0], A[1], A[2], r * 1.12, 10);   // Rohrbögen an den Knicken
	const p0 = pts[0], p1 = pts[pts.length - 1];
	for (const pp of [p0, p1]) for (let k = 0; k < Math.min(3, rohre); k++) { const gy = hy(pp[0], pp[1]); strebe(sam, 'rohrGrau', [pp[0], hoeh(k), pp[1]], [pp[0] + 0.3 * k, gy + 0.4, pp[1] + 0.2 * k], rad(k), 8); sam.kugel('rohrGrau', pp[0], hoeh(k), pp[1], rad(k) * 1.12, 10); }   // Steigleitungen
}

// ============================================================ Fassadenzutaten ============================================================
// Wand aus LoD2 (P = [[x, y, z], …]): Fallrohre, Türen mit Vordach, Lüftergitter, Stahl-Fluchttreppe (zickzack, Geländer) – nur wo die Wand groß genug ist
export function fassade(sam, P, rnd, hoch14, licht = null, tor = false) {
	const A = wandAchsen(P); if (!A) return;
	let umin = 1e9, umax = -1e9, ymin = 1e9, ymax = -1e9;
	for (const p of P) { const u = (p[0] - A.ox) * A.ex + (p[2] - A.oz) * A.ez; umin = Math.min(umin, u); umax = Math.max(umax, u); ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); }
	const B = umax - umin, H = ymax - ymin; if (B < 7 || H < 5) return;
	const W = (u, y, ab) => [A.ox + A.ex * u + A.nx * ab, y, A.oz + A.ez * u + A.nz * ab], ry = Math.atan2(A.nx, A.nz);
	const imWand = (u, y) => imVieleck2(u, y, P.map(p => [(p[0] - A.ox) * A.ex + (p[2] - A.oz) * A.ez, p[1]]));
	if (tor && B > 9) { const u = umin + B * 0.5, y = ymin; if (imWand(u - 2.2, y + 0.3) && imWand(u + 2.2, y + 4)) { const w = W(u, y, 0.07); sam.box('stahlHell', w[0], y + 2.0, w[2], 4.2, 4.0, 0.1, ry); for (let k = 0; k < (stufe.klein ? 3 : 10); k++) { const v = W(u, y + 0.2 + k * (stufe.klein ? 1.2 : 0.4), 0.14); sam.box('stahlDunkel', v[0], v[1], v[2], 4.1, 0.03, 0.03, ry); } const l = W(u, y + 4.6, 0.5); sam.box('lampe', l[0], l[1], l[2], 0.5, 0.15, 0.3, ry); if (licht) licht.push([l[0], l[1], l[2]]); } }
	if (rnd() < 0.7) for (let k = 0; k < 1 + (B > 20 ? 1 : 0); k++) { const u = umin + 0.4 + rnd() * (B - 0.8); if (!imWand(u, ymin + 0.3) || !imWand(u, ymax - 0.6)) continue; const w = W(u, ymin, 0.13); sam.cyl('rohrGrau', w[0], ymin, w[2], 0.07, 0.07, H - 0.6, 8); }
	if (rnd() < 0.55) { const u = umin + 1.5 + rnd() * (B - 3.0), y = ymin + 1.2; if (imWand(u - 0.8, y) && imWand(u + 0.8, y + 2)) { const w = W(u, y, 0.06); sam.box('rahmenDunkel', w[0], y, w[2], 1.5, 2.3, 0.1, ry); const v = W(u, y + 1.3, 0.55); sam.box('stahlHell', v[0], y + 1.2, v[2], 2.4, 0.1, 1.2, ry); } }
	if (rnd() < 0.45 && H > 7) { const u = umin + 1.5 + rnd() * (B - 3.0), y = ymin + H * (0.4 + rnd() * 0.3); if (imWand(u - 1.6, y - 0.7) && imWand(u + 1.6, y + 0.7)) { const w = W(u, y, 0.08); sam.box('stahlHell', w[0], y, w[2], 3.2, 1.3, 0.14, ry); for (let s = -0.45; s <= 0.45; s += stufe.klein ? 0.45 : 0.18) sam.box('stahlDunkel', w[0] + A.nx * 0.05, y + s, w[2] + A.nz * 0.05, 2.9, 0.05, 0.05, ry); } }
	if (hoch14 && H > 11 && B > 12 && rnd() < 0.6) { // Fluchttreppe: Läufe zickzack an der Wand, Podeste, Geländer
		const u0 = umin + 1.8 + rnd() * (B - 7), lauf = 3.6, hh = 2.4, n = Math.min(6, Math.floor((H - 2) / hh));
		for (let f = 0; f < n; f++) {
			const dir = f % 2 ? -1 : 1, ua = f % 2 ? u0 + lauf : u0, ub = f % 2 ? u0 : u0 + lauf, y = ymin + f * hh, a = W(ua, y, 1.3), b = W(ub, y + hh, 1.3);
			balken(sam, 'stahlDunkel', [a[0] + A.nx * 0.4, a[1], a[2] + A.nz * 0.4], [b[0] + A.nx * 0.4, b[1], b[2] + A.nz * 0.4], 0.12, 0.28); balken(sam, 'stahlDunkel', [a[0] - A.nx * 0.4, a[1], a[2] - A.nz * 0.4], [b[0] - A.nx * 0.4, b[1], b[2] - A.nz * 0.4], 0.12, 0.28);
			for (let s = 0, NS = stufe.klein ? 4 : 8; s < NS; s++) { const t = (s + 0.5) / NS, p = W(ua + (ub - ua) * t, y + hh * t, 1.3); sam.box('rost', p[0], p[1], p[2], 0.9, 0.05, 0.3, Math.atan2(-A.ez * dir, A.ex * dir) + Math.PI / 2 * 0); }
			gelaenderStrecke(sam, [a[0], a[1], a[2]], [b[0], b[1], b[2]], 0.42, 'stahlHell', 1.0);
			const L = W(ub, y + hh, 1.3); sam.box('rost', L[0], L[1] - 0.03, L[2], 1.6, 0.06, 1.5, ry); if (licht) { sam.box('lampe', L[0], L[1] + 1.9, L[2], 0.3, 0.12, 0.2, ry); licht.push([L[0], L[1] + 1.8, L[2]]); }
		}
		const t = W(u0 + (n % 2 ? lauf : 0), ymin + n * hh, 1.3); strebe(sam, 'stahlDunkel', [t[0], ymin, t[2]], [t[0], ymin + n * hh, t[2]], 0.07, 5);
	}
}
// Absetz-/Klärbecken (rund): Betonwand, Schlammfläche, Räumerbrücke (Fachwerkträger mit Laufsteg) mit Mittelsäule
export function bauBeckenRund(sam, x, z, r, y0) {
	sam.cyl('beton', x, y0 - 0.4, z, r + 0.35, r + 0.35, 2.2, Math.max(24, Math.round(r * 3)));
	scheibe(sam, 'schlamm', x, y0 + 1.25, z, 0, r - 0.3, Math.max(24, Math.round(r * 3)), 0xffffff);
	scheibe(sam, 'wasserBecken', x, y0 + 1.27, z, r - 2.6, r - 0.3, Math.max(24, Math.round(r * 3)), 0xffffff);
	scheibe(sam, 'beton', x, y0 + 1.8, z, r - 0.3, r + 0.35, Math.max(24, Math.round(r * 3)), 0xffffff);
	const a = 0.35, c = Math.cos(a), s = Math.sin(a), hh = 2.6;
	for (const side of [-0.6, 0.6]) { balken(sam, 'stahlHell', [x - c * r + s * side, y0 + 2.2, z - s * r - c * side], [x + c * r + s * side, y0 + 2.2, z + s * r - c * side], 0.12, 0.12); balken(sam, 'stahlHell', [x - c * r + s * side, y0 + 2.2 + hh * 0.5, z - s * r - c * side], [x + c * r + s * side, y0 + 2.2 + hh * 0.5, z + s * r - c * side], 0.1, 0.1); }
	sam.box('rost', x, y0 + 2.2, z, 2 * r, 0.06, 1.2, -a);
	for (let i = -Math.floor(r / 3); i <= Math.floor(r / 3); i++) { const u = i * 3; strebe(sam, 'stahl', [x + c * u + s * 0.6, y0 + 2.2, z + s * u - c * 0.6], [x + c * (u + 1.5) + s * 0.6, y0 + 2.2 + hh * 0.5, z + s * (u + 1.5) - c * 0.6], 0.04, 4); }
	sam.cyl('stahl', x, y0 + 1.2, z, 1.3, 1.1, 2.6, 14); sam.kiste('stahlDunkel', x, y0 + 3.8, z, 1.6, 1.0, 1.6, -a);
}
export function bauBeckenRechteck(sam, b, y0) {
	const w = b.x1 - b.x0, d = b.z1 - b.z0, n = b.zellen || 3, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
	for (const [px, pz, l, q] of [[cx, b.z0, w, 0.4], [cx, b.z1, w, 0.4]]) sam.kiste('beton', px, y0 - 0.3, pz, l, 2.0, q);
	for (const px of [b.x0, b.x1]) sam.kiste('beton', px, y0 - 0.3, cz, 0.4, 2.0, d);
	for (let i = 1; i < n; i++) sam.kiste('beton', b.x0 + w * i / n, y0 - 0.3, cz, 0.35, 1.7, d);
	for (let i = 0; i < n; i++) sam.box('wasserBecken', b.x0 + w * (i + 0.5) / n, y0 + 1.05, cz, w / n - 0.5, 0.04, d - 0.5);
	for (let i = 0; i <= n; i++) { const px = b.x0 + w * i / n; sam.box('rost', px, y0 + 1.75, cz, 0.9, 0.05, d, 0); }
}

// ============================================================ Klinkergliederung (Runde 3) ============================================================
// Pilaster zwischen den Fensterachsen, durchlaufende Sohlbank- und Sturzbänder, Traufgesims mit Abdeckung, Rostfahnen unter den Bänken (nur an rechteckigen Wänden).
// R = Fensterregel (wie baueWand) oder null (kleine Stufe: Pilaster/Bänder stehen dann schon auf der Textur, nur das Gesims bleibt als Körper)
export function klinkerGliederung(sam, P, R, rnd) {
	const A = wandAchsen(P); if (!A) return;
	let umin = 1e9, umax = -1e9, ymin = 1e9, ymax = -1e9; const poly = P.map(p => [(p[0] - A.ox) * A.ex + (p[2] - A.oz) * A.ez, p[1]]);
	for (const p of poly) { umin = Math.min(umin, p[0]); umax = Math.max(umax, p[0]); ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); }
	const B = umax - umin, H = ymax - ymin; if (B < 6 || H < 4) return;
	let fl = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; fl += a[0] * b[1] - b[0] * a[1]; } if (Math.abs(fl) / 2 < B * H * 0.94) return;   // nur Rechteckwände
	const W = (u, y, ab) => [A.ox + A.ex * u + A.nx * ab, y, A.oz + A.ez * u + A.nz * ab], ry = Math.atan2(A.nx, A.nz), mid = (umin + umax) / 2;
	let m = W(mid, ymax - 0.32, 0.14); sam.box('putz', m[0], m[1], m[2], B + 0.3, 0.56, 0.3, ry);                  // Traufgesims
	m = W(mid, ymax - 0.66, 0.1); sam.box('putz', m[0], m[1], m[2], B + 0.1, 0.12, 0.2, ry); m = W(mid, ymax + 0.04, 0.2); sam.box('beton', m[0], m[1], m[2], B + 0.5, 0.1, 0.5, ry);
	for (let i = 0; i < (stufe.klein ? 0 : Math.floor(B / 2.6)); i++) { const u = umin + 0.9 + i * 2.6; m = W(u, ymax - 0.74, 0.2); sam.box('putz', m[0], m[1], m[2], 0.5, 0.18, 0.16, ry); }   // Konsolen unter dem Gesims
	if (!R) return;
	const w = R.w, h = R.h, ab = R.abstand, rand = R.rand ?? 0.9, et = R.etage, e0 = R.fuss0 ?? R.bruestung, nU = Math.floor((B - 2 * rand + (ab - w)) / ab); if (nU < 1) return;
	const off = (B - ((nU - 1) * ab + w)) / 2;
	for (let i = 0; i <= nU; i++) { const u = umin + off + i * ab - (ab - w) / 2; if (u < umin + 0.3 || u > umax - 0.3) continue; const hp = H - 1.4; m = W(u, ymin + 1.1 + hp / 2, 0.1); sam.box('putz', m[0], m[1], m[2], 0.55, hp, 0.2, ry); }   // Pilaster
	for (let k = 0; ; k++) {
		const y0 = ymin + e0 + k * et; if (y0 + h > ymax - (R.obenFrei ?? 0.7)) break;
		m = W(mid, y0 - 0.17, 0.09); sam.box('putz', m[0], m[1], m[2], B - 0.1, 0.16, 0.17, ry);                          // Sohlbankband
		m = W(mid, y0 + h + 0.25, 0.09); sam.box('putz', m[0], m[1], m[2], B - 0.1, 0.34, 0.17, ry);                       // Sturzband (Rollschicht)
		for (let i = 0; i < nU; i++) if (rnd() < 0.55) { const u = umin + off + i * ab + w * (0.15 + rnd() * 0.7), lang = 1.6 + rnd() * 2.2, q = W(u, y0 - 0.25, 0.2), bw = 0.5; sam.vier('rostfahne', [q[0] - A.ex * bw / 2, y0 - 0.25 - lang, q[2] - A.ez * bw / 2], [q[0] + A.ex * bw / 2, y0 - 0.25 - lang, q[2] + A.ez * bw / 2], [q[0] + A.ex * bw / 2, y0 - 0.25, q[2] + A.ez * bw / 2], [q[0] - A.ex * bw / 2, y0 - 0.25, q[2] - A.ez * bw / 2], [0, 0], [1, 0], [1, 1], [0, 1]); }   // Rostfahne
	}
}
