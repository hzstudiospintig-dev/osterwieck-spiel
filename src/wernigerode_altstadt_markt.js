// Wernigerode Altstadt (31.12.2026): Marktplatz – Pflaster (unregelmäßiges Kopfstein-Granit mit Bogenreihen, Rinnen, weicher Auslauf in die Straßen), Wohltäterbrunnen, Laternen, Bänke,
// Pflanzkübel, Außengastronomie mit Schirmen. Übernimmt Brunnen und Platzpflaster aller vier Plätze (Marktplatz, Nicolaiplatz, Bahnhofsvorplatz, Schlosshof) – die Plätze kommen aus daten/wernigerode.json.
// Nach Commons-Fotos (nur angesehen): „Wernigerode Wohltäterbrunnen and Weißer Hirsch“, „Marktplatz – Wohltäterbrunnen 01/02“, „Platz vor Rathaus Wernigerode …HOF06401“:
// achteckiger Granitsockel (2 Stufen), Becken mit türkisgrünem Fuß, dunkelgrauen Feldern mit roter gotischer Zierleiste und vergoldeten Wappenschilden, kupferbrauner Rand; Mittelsäule mit zwei Schalen
// (goldenes Gitterwerk darunter, Wappenschilde), darüber offene Laterne, vergoldete Krone und schlanke Spitze mit Krabben und Kugel; Sonnengesichter als Wasserspeier (vergoldet).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Frame, hash } from './wernigerode_altstadt_bau.js';
import { laterne, bank, kuebel, sitzgruppe, trogReihe, schirm, schirmPaar, tisch, stuhl } from './wernigerode_altstadt_dinge.js';
import { pflasterGeo } from './wernigerode_teile.js';
import { altstadtLeuchte } from './wernigerode_altstadt_zone.js';

const PI = Math.PI;
const imV = (x, z, p) => { let d = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) d = !d; return d; };
const wert = (x, z) => 0.5 + 0.5 * Math.sin(x * 0.21 + Math.sin(z * 0.17) * 2) * Math.cos(z * 0.23 + Math.sin(x * 0.13) * 2);

// ---------- Pflaster ----------
function pflaster(W, S, hy, klein) {
	const G = new THREE.Group(); G.name = 'altstadt-plaetze'; const teile = [];
	for (const p of W.d.plaetze) {
		const g = pflasterGeo(p.p, p.l, hy, 0.022), n = g.attributes.position.count, pos = g.attributes.position, col = new Float32Array(n * 4), uv = g.attributes.uv, m = S.kopf.userData.mass;
		const bx = p.m[0], bz = p.m[1], markt = p.name === 'Marktplatz', fx = 5286.5, fz = 14759.5;
		for (let i = 0; i < n; i++) {
			const x = pos.getX(i), z = pos.getZ(i); let v = 0.74 + 0.26 * wert(x, z);
			if (markt) { const r = Math.hypot(x - fx, z - fz); v *= 0.94 + 0.06 * Math.cos(r * PI * 2 / 1.5); if (r < 4.8 && r > 3.3) v *= 1.1; }  // Bogenreihen, hellerer Ring um den Brunnen
			col[i * 4] = v; col[i * 4 + 1] = v; col[i * 4 + 2] = v * 0.97; col[i * 4 + 3] = 1;
			uv.setXY(i, uv.getX(i) / m[0], uv.getY(i) / m[1]);
		}
		g.setAttribute('color', new THREE.BufferAttribute(col, 4));
		teile.push(g);
		// weicher Auslauf: Randband nach außen (Alpha 1 → 0), nur Außenring
		const R = []; for (let i = 0; i < p.p.length; i += 2) R.push([p.p[i], p.p[i + 1]]); let A = 0; for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; A += a[0] * b[1] - b[0] * a[1]; }
		const sg = A > 0 ? 1 : -1, br = 2.6, V = [], C = [], U = [], I = [];
		const Nrm = R.map((q, i) => { const a = R[(i + R.length - 1) % R.length], b = R[(i + 1) % R.length]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; return [sg * tz / l, -sg * tx / l]; });
		R.forEach((q, i) => { for (const k of [0, 1]) { const x = q[0] + Nrm[i][0] * br * k, z = q[1] + Nrm[i][1] * br * k; V.push(x, hy(x, z) + 0.02, z); U.push(x / m[0], z / m[1]); const v = (0.7 + 0.2 * wert(x, z)) * (k ? 0.85 : 1); C.push(v, v, v * 0.97, k ? 0 : 1); } });
		for (let i = 0; i < R.length; i++) { const j = (i + 1) % R.length, a = i * 2, b = a + 1, c = j * 2 + 1, d2 = j * 2; I.push(a, d2, c, a, c, b); }
		const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g2.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g2.setIndex(I); g2.computeVertexNormals();
		// Normale nach oben erzwingen (Umlaufsinn des Rings kann beides sein)
		const nn = g2.attributes.normal; if (nn.getY(0) < 0) { const ix = g2.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g2.computeVertexNormals(); }
		teile.push(g2);
	}
	const gm = mergeGeometries(teile.map(g => g.index ? g.toNonIndexed() : g), false); if (gm) { gm.computeBoundingSphere(); const mesh = new THREE.Mesh(gm, S.kopfA); mesh.receiveShadow = true; mesh.name = 'altstadt-plaetze-netz'; mesh.renderOrder = -2; G.add(mesh); }
	return G;
}

// ---------- Rinnen (dunkle, leicht vertiefte Streifen) ----------
function rinne(sam, pts, hy, breit = 0.2) { const P = pts.map(([x, z]) => [x, hy(x, z), z]); sam.band('rinne', P, [[-breit, 0.075], [-breit * 0.6, 0.052], [breit * 0.6, 0.052], [breit, 0.075]], 0xffffff, false, 2); }
function bogenPunkte(cx, cz, r, a0, a1, n = 24) { const P = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; P.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } return P; }

// ---------- Wohltäterbrunnen ----------
export function bauBrunnenFoto(sam, x, y, z) {
	const oct = (mat, a, y0, h, farbe, offen = false, rot = 0) => sam.cyl(mat, x, y0 + y, z, a / Math.cos(PI / 8), a / Math.cos(PI / 8), h, 8, farbe, offen, PI / 8 + rot);
	const kon = (mat, a0, a1, y0, h, farbe) => sam.cyl(mat, x, y0 + y, z, a0 / Math.cos(PI / 8), a1 / Math.cos(PI / 8), h, 8, farbe, false, PI / 8);
	// Sockel: zwei Granitstufen
	oct('stein', 2.55, 0, 0.17, 0xcfc9bc); oct('stein', 2.3, 0.17, 0.17, 0xd7d1c4);
	// Becken: türkisgrüner Fuß, dunkle Felder (oben offen, innen sichtbar), kupferbrauner Rand aus acht Leisten, Wasserfläche
	oct('farbe', 1.82, 0.34, 0.16, 0x3aa391); oct('farbe2', 1.78, 0.5, 0.52, 0x3f4046, true); oct('farbe', 1.74, 0.5, 0.03, 0x2a2b2e); sam.cyl('wasser', x, y + 0.93, z, 1.62 / Math.cos(PI / 8), 1.62 / Math.cos(PI / 8), 0.02, 8, 0xffffff, false, PI / 8);
	for (let k = 0; k < 8; k++) { const a = k * PI / 4, dx = Math.sin(a), dz = Math.cos(a), s2 = 2 * 1.78 * Math.tan(PI / 8) + 0.14; sam.box('farbe', x + dx * 1.77, y + 1.05, z + dz * 1.77, s2, 0.1, 0.34, a, 0xb06a34); }
	// Felder je Facette: rote Zierleiste (gotisches Maßwerk, vereinfacht als Rahmen mit Andreaskreuz) + vergoldetes Schild
	for (let k = 0; k < 8; k++) {
		const a = k * PI / 4, dx = Math.sin(a), dz = Math.cos(a), F = new Frame(sam, x + dx * 1.79, y, z + dz * 1.79, dx, dz), s = 2 * 1.79 * Math.tan(PI / 8) - 0.12;
		const R = 0xb8333c; F.box('farbe', -s / 2, s / 2, 0.52, 0.58, 0, 0.05, R); F.box('farbe', -s / 2, s / 2, 0.92, 0.98, 0, 0.05, R); F.box('farbe', -s / 2, -s / 2 + 0.06, 0.52, 0.98, 0, 0.05, R); F.box('farbe', s / 2 - 0.06, s / 2, 0.52, 0.98, 0, 0.05, R);
		F.strebe('farbe', -s / 2 + 0.05, 0.55, s / 2 - 0.05, 0.95, 0.05, 0.05, 0, R); F.strebe('farbe', -s / 2 + 0.05, 0.95, s / 2 - 0.05, 0.55, 0.05, 0.05, 0, R);
		F.scheibe('gold', 0, 0.75, 0.0, 0.13, 0.07, 0xffffff, 10); if (k % 2) F.scheibe('farbe', 0, 0.75, 0.06, 0.07, 0.03, 0xb8333c, 8);
	}
	// Mittelsäule + untere Schale
	oct('farbe', 0.33, 0.4, 2.1, 0x5a5c63, false); for (const h of [0.55, 1.5, 2.35]) oct('farbe', 0.37, h, 0.07, 0xb8333c);
	oct('gold', 0.2, 0.9, 0.02, 0xffffff);
	kon('farbe', 0.55, 0.95, 2.45, 0.5, 0x4a4b52); oct('farbe', 0.98, 2.95, 0.07, 0xa5612f); sam.cyl('wasser', x, y + 2.93, z, 0.8, 0.8, 0.02, 8, 0xffffff, false, PI / 8);
	for (let k = 0; k < 8; k++) { const a = k * PI / 4, dx = Math.sin(a), dz = Math.cos(a); sam.box('gold', x + dx * 0.78, y + 2.7, z + dz * 0.78, 0.26, 0.2, 0.03, a, 0xffffff); sam.box('gold', x + dx * 0.72, y + 2.38, z + dz * 0.72, 0.36, 0.1, 0.03, a, 0xffffff); } // Schilde + goldenes Gitterband
	// obere Säule und Schale
	oct('farbe', 0.26, 2.95, 1.0, 0x5a5c63); for (const h of [3.2, 3.8]) oct('farbe', 0.3, h, 0.06, 0xb8333c);
	kon('farbe', 0.32, 0.62, 3.85, 0.4, 0x4a4b52); oct('farbe', 0.66, 4.25, 0.06, 0xa5612f);
	for (let k = 0; k < 8; k++) { const a = k * PI / 4, dx = Math.sin(a), dz = Math.cos(a); sam.box('gold', x + dx * 0.52, y + 4.05, z + dz * 0.52, 0.17, 0.15, 0.03, a, 0xffffff); }
	// Laterne: acht schmale Pfosten, Krone, Spitze
	oct('farbe', 0.24, 4.31, 0.5, 0x5a5c63); oct('farbe', 0.33, 4.8, 0.08, 0xd9a93a);
	kon('gold', 0.34, 0.2, 4.88, 0.28, 0xffffff);
	for (let k = 0; k < 8; k++) { const a = k * PI / 4, px = x + Math.sin(a) * 0.3, pz = z + Math.cos(a) * 0.3; sam.cyl('gold', px, y + 5.16, pz, 0.025, 0.0, 0.2, 4, 0xffffff); }
	sam.cyl('farbe', x, y + 5.16, z, 0.2 / Math.cos(PI / 8), 0.02, 1.7, 8, 0x5a5c63, false, PI / 8);
	for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) { const a = k * PI / 2 + PI / 4, hh = 5.3 + j * 0.38, r = 0.17 - j * 0.04; sam.box('gold', x + Math.sin(a) * r, y + hh, z + Math.cos(a) * r, 0.07, 0.1, 0.07, a, 0xffffff); }
	sam.kugel('gold', x, y + 6.95, z, 0.1, 8, 0xffffff);
	// Sonnengesichter (Wasserspeier) an vier Seiten des Beckens und Strahlen
	for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 8 * 0, dx = Math.sin(a), dz = Math.cos(a); sam.cyl('gold', x + dx * 0.26, y + 1.3, z + dz * 0.26, 0.1, 0.1, 0.06, 10, 0xffffff, false, 0, PI / 2 * 0 + 0.0, 0); sam.box('wasser', x + dx * 0.5, y + 1.15, z + dz * 0.5, 0.025, 0.25, 0.025, 0, 0xffffff); }
}

// ---------- Möbel auf dem Marktplatz ----------
function moebel(W, S, nah, hy, klein) {
	const d = W.d, mp = d.plaetze[0], P = mp.p;
	const frei = (x, z, r = 1.0) => imV(x, z, P) && imV(x + r, z, P) && imV(x - r, z, P) && imV(x, z + r, P) && imV(x, z - r, P) && !W.welt.blockiert?.(x, z, r * 0.8);
	const nahAussen = (x, z) => (d.aussen || []).some(a => Math.hypot(a.x - x, a.z - z) < 5);
	// historische Laternen: am Platzrand verteilt
	const L = [[5271, 14752], [5271, 14776], [5303, 14744], [5294, 14739], [5296, 14773], [5309, 14786], [5282, 14742], [5271, 14764]];
	for (const [x, z] of L) if (frei(x, z, 0.5)) { altstadtLeuchte(nah, x, hy(x, z), z, Math.atan2(x - 5286.5, z - 14759.5) + PI / 2, 4.1); W.sperren.kreis(x, z, 0.2, { mauer: true, oben: 1e4, top: 1e4 }); }
	// Bänke: zwei Paare am Rand
	for (const [x, z, ry] of [[5296.5, 14752, PI / 2], [5274.5, 14767, -PI / 2], [5306, 14762, PI / 2]]) if (frei(x, z, 1.2)) { bank(nah, x, hy(x, z), z, ry); W.sperren.kasten(x, z, 0.85, 0.3, ry * 180 / PI, { mauer: true, oben: hy(x, z) + 0.9, top: hy(x, z) + 0.9 }); }
	// Pflanzkübel (Holz) vor dem Westanbau und an der Treppe
	for (const [x, z] of [[5262, 14784.5], [5259.2, 14786], [5265, 14783], [5296.5, 14783.4], [5299, 14784.4]]) { kuebel(nah, x, hy(x, z), z, 0.42, [0xd8334a, 0xe9a32e, 0xd84a8a][Math.floor(hash(x, z) * 3)]); W.sperren.kreis(x, z, 0.44, { mauer: true, oben: 1e4, top: 1e4 }); }
	// Außengastronomie mit großen cremefarbenen Schirmen (Foto: vor dem Westanbau und an der Nordseite)
	const G = [[5256, 14781, 1.9], [5252, 14776, 1.9], [5309, 14795, 1.9], [5301.5, 14742.5, 1.9], [5291, 14741.8, 1.9], [5280, 14741.5, 1.9], [5307.5, 14748, 1.9]];
	for (const [x, z, r] of G) if (frei(x, z, 1.3) && !nahAussen(x, z)) { schirmPaar(W, nah, x, hy(x, z), z, r, 0xece4cc); W.sperren.kreis(x, z, 0.12, { mauer: true, oben: 1e4, top: 1e4 }); for (let k = 0; k < 2; k++) { const tx = x + (k ? 1.1 : -1.0), tz = z + (k ? 0.6 : -0.4); tisch(nah, tx, hy(tx, tz), tz); for (let q = 0; q < (klein ? 1 : 3); q++) { const a = q * 2.1 + k * 1.3 + hash(x, z) * 4; stuhl(nah, tx + Math.sin(a) * 0.6, hy(tx, tz), tz + Math.cos(a) * 0.6, a + PI); } } }
	// Lichterketten der Außengastronomie: zwischen benachbarten Schirmen und zur nächsten Laterne, abends warm leuchtend (Stoff 'lampe'); geschätzt (Foto: Schirme am Markt)
	const SP = G.filter(([x, z]) => frei(x, z, 1.3) && !nahAussen(x, z)), kette = (ax, az, bx, bz, h0 = 2.55) => {
		const L = Math.hypot(bx - ax, bz - az), n = Math.max(4, Math.round(L / 0.7)); let px = ax, py = hy(ax, az) + h0, pz = az;
		for (let k = 1; k <= n; k++) { const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = hy(x, z) + h0 - 0.55 * Math.sin(Math.PI * t); nah.box('eisen', (px + x) / 2, (py + y) / 2, (pz + z) / 2, 0.012, 0.012, Math.hypot(x - px, z - pz, y - py), Math.atan2(x - px, z - pz), 0xffffff, -Math.asin((y - py) / (Math.hypot(x - px, z - pz, y - py) || 1)), 0); if (k < n && !klein) nah.kugel('lampe', x, y - 0.06, z, 0.05, 5, 0xffffff); px = x; py = y; pz = z; }
	};
	for (let i = 0; i < SP.length; i++) for (let j = i + 1; j < SP.length; j++) if (Math.hypot(SP[i][0] - SP[j][0], SP[i][1] - SP[j][1]) < 12 && !klein) kette(SP[i][0], SP[i][1], SP[j][0], SP[j][1], 2.7);
	for (const [x, z] of SP) { let best = null; for (const [lx, lz] of L) { const d = Math.hypot(lx - x, lz - z); if (d < 14 && (!best || d < best[0])) best = [d, lx, lz]; } if (best && !klein) kette(x, z, best[1], best[2], 2.7); }
}

// ---------- Aufruf aus dem Paket ----------
export function baueMarkt(W, nah, hy, o) {
	const S = nah.S, klein = o.klein;
	if (!S.kopfA) { S.kopfA = S.kopf.clone(); S.kopfA.transparent = true; S.kopfA.depthWrite = true; S.kopfA.alphaTest = 0.02; S.kopfA.userData = { mass: S.kopf.userData.mass }; S.kopfA.polygonOffset = true; S.kopfA.polygonOffsetFactor = -4; S.kopfA.polygonOffsetUnits = -4; }
	const hyP = (x, z) => hy(x, z) - 0.03;   // hy = gezeichneter Belag (Straßenraum-Fläche): Plattenbild +2 cm, Rinnen +2…4,5 cm darüber (Fahrphysik = Belag, Abweichung höchstens 4,5 cm nur in den schmalen Rinnen)
	const G = pflaster(W, S, hy, klein); W.nah.add(G);
	const fx = 5286.5, fz = 14759.5;
	bauBrunnenFoto(nah, fx, hy(fx, fz), fz); W.sperren.kreis(fx, fz, 2.5, { mauer: true, oben: hy(fx, fz) + 1.1, top: hy(fx, fz) + 1.1 });
	// Rinnen: quer vor dem Rathaus, Bogen um den Brunnen, drei Diagonalen
	rinne(nah, [[5262, 14778.2], [5272, 14778.4], [5290, 14778.3], [5306, 14777.8], [5316, 14776]], hyP, 0.18);
	rinne(nah, bogenPunkte(fx, fz, 6.2, -0.4, 2 * PI - 0.6, 40), hyP, 0.14);
	rinne(nah, [[5276.5, 14742.5], [5280, 14749], [fx - 5.5, fz - 4]], hyP, 0.13); rinne(nah, [[5298.5, 14742.5], [fx + 5, fz - 3.5]], hyP, 0.13);
	rinne(nah, [[fx + 6, fz + 1], [5305, 14768], [5309, 14778]], hyP, 0.13);
	moebel(W, S, nah, hy, klein);
}
