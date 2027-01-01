// Zuckerfabrik Schladen: Boden- und Nahdetails (Runde 2, 30.12.2026). Alles aus Luftbild-Auswertung (daten/zuckerfabrik.json) und Fotos, sonst als „geschätzt“ gekennzeichnet:
//  · Betriebsstraßen (Asphalt, Bordstein, Randlinien, Mittelstreifen, Gullys), Betonplatten am Gebäude, Rasenflächen, Schlammspuren in der Kampagne
//  · Hydranten, Container, Paletten, Rohrstapel, Fahrradständer, Pförtnerhaus, Radlader/Kehrmaschine
//  · Rübenmieten mit einzelnen Rüben und angeschnittener Seite
//  · Lichtflecken (Flutlicht) als additive Bodenflecken
import * as THREE from 'three';
import { Sam } from './brocken_geo.js';
import { balken, ring, strebe } from './zuckerfabrik_teile.js';
import { radladerBauen, kehrmaschineBauen, ruebeGeometrie } from './zuckerfabrik_fahrzeuge.js';

const TAU = Math.PI * 2;
const stufeKlein = { k: false };   // wird über setzeKlein gesetzt
export const setzeKlein = k => { stufeKlein.k = k; };
const imVieleck = (x, z, p) => { let d = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) d = !d; return d; };

// Straßen im Werk: aus OSM („Zur Zuckerfabrik“ und zwei Betriebswege). Rückgabe: verdichtete Linien [[x, z], …] (für Gullys, Schlamm, Hydranten)
export function strassenBauen(bo, d, hy, gates) {
	const W = d.werk.flat(), ok = ['Zur Zuckerfabrik'], erlaubt = new Set([372461257, 1097906036]), linien = [];
	for (const s of d.strassen) {
		if (!(ok.includes(s.name) || erlaubt.has(s.id))) continue;
		const dicht = []; for (let i = 0; i + 1 < s.p.length; i++) { const a = s.p[i], b = s.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 3)); for (let k = 0; k < n; k++) dicht.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
		dicht.push(s.p[s.p.length - 1]);
		const pts = dicht.filter(p => p[0] > d.werk.reduce((m, q) => Math.min(m, q[0]), 1e9) - 30 && p[0] < d.werk.reduce((m, q) => Math.max(m, q[0]), -1e9) + 30 && p[1] > d.werk.reduce((m, q) => Math.min(m, q[1]), 1e9) - 40 && p[1] < d.werk.reduce((m, q) => Math.max(m, q[1]), -1e9) + 10);
		if (pts.length < 2) continue; linien.push(pts);
		const P = pts.map(p => [p[0], hy(p[0], p[1]) + 0.085, p[1]]), br = s.name ? 3.1 : 2.6;
		bo.band('asphalt', P, [[-br - 0.1, -0.02], [-br, 0.02], [br, 0.02], [br + 0.1, -0.02]], 0xffffff, false, 1);
		for (const sd of [-1, 1]) { bo.band('bord', P.map(p => [p[0], p[1] + 0.0, p[2]]), [[sd * (br + 0.15), 0.0], [sd * (br + 0.15), 0.17], [sd * (br + 0.42), 0.17], [sd * (br + 0.42), 0.0]], 0xffffff, false, 2); bo.band('markWeiss', P, [[sd * (br - 0.3), 0.025], [sd * (br - 0.42), 0.025]], 0xffffff); }
		// gestrichelte Mittellinie (3 m Strich, 6 m Lücke)
		let lauf = 0; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]); lauf += l; if (Math.floor(lauf / 6) !== Math.floor((lauf - l) / 6) && br > 2.8) bo.box('markWeiss', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.03, (a[2] + b[2]) / 2, 3, 0.01, 0.13, Math.atan2(-(b[2] - a[2]), b[0] - a[0])); }
	}
	// Haltelinien an den Toren
	for (const g of gates) bo.box('markWeiss', g[0], hy(g[0], g[1]) + 0.1, g[1] - 5.5, 0.4, 0.01, 5.2, 0);
	return linien;
}

// Betonplatten rings um die Gebäude (Randzone 6 m, nur größere Häuser), Hydranten und Gullys entlang der Straßen, Fahrradständer
export function hofdetails(bo, nah, d, hy, rect, linien, rnd, frei) {
	// (Betonplatten am Gebäude: jetzt Teil des Boden-Rasters)
	let n = 0;
	for (const L of linien) for (let i = 4; i < L.length - 1; i += 4) {
		const a = L[i], b = L[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
		for (const sd of [-1, 1]) { const x = a[0] + nx * sd * 2.7, z = a[1] + nz * sd * 2.7, y = hy(x, z) + 0.1; nah.box('stahlDunkel', x, y, z, 0.5, 0.015, 0.5, 0); for (let k = -2; k <= 2; k++) nah.box('schwarz', x + k * 0.09, y + 0.01, z, 0.03, 0.01, 0.44, 0); }
		if (i % 12 === 0 && n < 16) { n++; const x = a[0] + nx * 3.9, z = a[1] + nz * 3.9, y = hy(x, z); nah.cyl('rot', x, y, z, 0.1, 0.1, 0.9, 10); nah.cyl('rot', x, y + 0.9, z, 0.12, 0.05, 0.12, 10); nah.box('rot', x + 0.1, y + 0.55, z, 0.16, 0.1, 0.1, 0); nah.box('rot', x - 0.1, y + 0.55, z, 0.16, 0.1, 0.1, 0); }
	}
}

// Fahrradständer (Bügel) – Gruppen von 6
export function fahrradstaender(nah, x, z, hy, ang = 0) {
	const y = hy(x, z);
	for (let i = 0; i < 6; i++) { const px = x + Math.cos(ang) * i * 0.6, pz = z - Math.sin(ang) * i * 0.6; nah.kiste('stahlHell', px, y, pz, 0.04, 0.8, 0.04); nah.box('stahlHell', px, y + 0.8, pz, 0.04, 0.04, 0.5, ang); nah.kiste('stahlHell', px + Math.sin(ang) * 0.5, y, pz + Math.cos(ang) * 0.5, 0.04, 0.8, 0.04); }
	if (hy) { nah.box('stahlHell', x + Math.cos(ang) * 1.5, y + 0.05, z - Math.sin(ang) * 1.5, 3.2, 0.04, 0.04, ang); }
}

// Container (Bürocontainer/Seecontainer), Paletten mit Säcken, Rohrstapel
export function container(nah, x, z, hy, ang, farbe) {
	const y = hy(x, z); nah.kiste('container', x, y + 0.2, z, 6.05, 2.5, 2.44, ang, farbe);
	for (let i = -3; i <= 3; i++) nah.box('container', x + Math.cos(ang) * i * 0.85, y + 1.45, z - Math.sin(ang) * i * 0.85, 0.05, 2.4, 2.5, ang, 0x00000000 === 0 ? farbe - 0x101010 : farbe);
	nah.kiste('stahlDunkel', x, y, z, 6.0, 0.2, 2.4, ang);
}
export function paletten(nah, x, z, hy, ang, rnd) {
	const y = hy(x, z), c = Math.cos(ang), s = Math.sin(ang);
	for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
		const px = x + c * i * 1.4 - s * j * 1.1, pz = z - s * i * 1.4 - c * j * 1.1, h = 2 + Math.floor(rnd() * (stufeKlein.k ? 1 : 3));
		for (let k = 0; k < h; k++) { nah.kiste('holzPalette', px, y + k * 0.62, pz, 1.2, 0.14, 0.8, ang); nah.kiste('sack', px, y + k * 0.62 + 0.14, pz, 1.1, 0.46, 0.75, ang); }
	}
}
export function rohrstapel(nah, x, z, hy, ang) {
	const y = hy(x, z), c = Math.cos(ang), s = Math.sin(ang);
	for (let row = 0; row < 4; row++) for (let k = 0; k < 6 - row; k++) { const u = (k - (5 - row) / 2) * 0.62, py = y + 0.3 + row * 0.52; nah.cyl('rohrGrau', x + c * 0 - s * u * 0, py, z, 0.29, 0.29, 6.0, 12, 0xffffff, false, ang, 0, Math.PI / 2); }
}
// Radlader und Kehrmaschine: Bau in zuckerfabrik_fahrzeuge.js (Runde 3)
export function radlader(sam, x, z, hy, ang, schaufel = 0.2, klein = false) { radladerBauen(sam, x, z, hy(x, z), ang, schaufel, klein); }
export function kehrmaschine(sam, x, z, hy, ang, klein = false) { kehrmaschineBauen(sam, x, z, hy(x, z), ang, klein); }
// Pförtnerhaus (Klinker, Flachdach, Fensterband) am Haupttor
export function pfoertner(nah, x, z, hy, ang) {
	const y = hy(x, z); nah.kiste('klinker', x, y, z, 4.6, 2.9, 3.4, ang); nah.kiste('dach', x, y + 2.9, z, 5.2, 0.25, 4.0, ang);
	const c = Math.cos(ang), s = Math.sin(ang); nah.box('glasHell', x + s * 1.72, y + 1.7, z + c * 1.72, 3.2, 1.1, 0.05, ang); nah.box('rahmenDunkel', x - c * 2.32, y + 1.1, z + s * 2.32, 0.06, 2.1, 1.0, ang);
}

// ---------- Rübenmiete (Runde 3): Höhenfeld mit unregelmäßiger Krone und welligem Fuß, Westende abgeböscht, Ostende senkrecht angeschnitten.
// Der Hang trägt die dichte Rübentextur (Tiefe durch Schatten zwischen den Körpern) + Einzelkörper gleicher Farbe (Instanzen), Farbe nach Höhe (unten dunkler, Erdreste) ----------
const wellen = (x, z) => Math.sin(x * 0.83 + z * 1.31) * 0.45 + Math.sin(x * 2.07 - z * 1.73 + 1.3) * 0.3 + Math.sin(x * 4.4 + z * 3.3 + 0.4) * 0.25;
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
export function ruebenmiete(sam, inst, cx, cz, l, br, h, hy, rnd, anzahl) {
	const hl = l / 2, hb = br / 2, ht = br * 0.16, e = hl - 1.5, nu = Math.max(8, Math.round((e + hl) / (anzahl < 300 ? 2.6 : 1.3))), nv = anzahl < 300 ? 8 : 14;
	const vEff = (u, v) => v * (1 + 0.07 * wellen(cx + u * 0.6, cz + v * 0.4 + 9));   // welliger Fuß
	const hoehe = (u, v) => {
		const d = klemme((hb - Math.abs(v)) / (hb - ht), 0, 1), tw = klemme((u + hl) / 7, 0, 1), n = wellen(cx + u, cz + v);
		let hh = h * (1 - Math.pow(1 - d, 1.7)) * Math.pow(tw, 0.85);
		hh *= 1 + 0.12 * n * Math.min(1, d * 2.2); hh += 0.2 * n * Math.min(1, d * 3) * tw;   // Krone/Hang unregelmäßig
		return Math.max(0, hh);
	};
	const pt = (u, vv) => { const v = vEff(u, vv), x = cx + u, z = cz + v, hh = hoehe(u, vv); return { p: [x, hy(x, z) + hh - 0.05, z], hh, v }; };
	const grid = []; for (let i = 0; i <= nu; i++) { const u = -hl + (e + hl) * i / nu; grid.push([]); for (let j = 0; j <= nv; j++) { const v = -hb + 2 * hb * j / nv; grid[i].push({ ...pt(u, v), u, vv: v }); } }
	const farbe = q => { const k = 0.52 + 0.5 * klemme(q.hh / h, 0, 1) + wellen(q.p[0] * 1.7, q.p[2] * 1.7) * 0.07, c = klemme(k, 0.35, 1.0) * 255 | 0; return (c << 16) | (c << 8) | c; };
	const uv = q => [q.u * 0.95, Math.sign(q.vv || 1) * ((hb - Math.abs(q.v)) + q.hh * 0.95)];
	for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
		const a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1];
		sam.tri('rueben', a.p, d.p, c.p, uv(a), uv(d), uv(c), farbe(a)); sam.tri('rueben', a.p, c.p, b.p, uv(a), uv(c), uv(b), farbe(a));
	}
	// Westböschung ist durch tw (Höhe 0 am Westende) schon im Höhenfeld; Ostende: senkrechter Anschnitt (Rübenquerschnitt als dichte Textur)
	const E = grid[nu];
	for (let j = 0; j < nv; j++) { const a = E[j], b = E[j + 1], a0 = [a.p[0], hy(a.p[0], a.p[2]) - 0.05, a.p[2]], b0 = [b.p[0], hy(b.p[0], b.p[2]) - 0.05, b.p[2]]; sam.vier('rueben', a0, b0, b.p, a.p, [a.p[2] * 0.9, 0], [b.p[2] * 0.9, 0], [b.p[2] * 0.9, b.hh * 0.9 + 0.1], [a.p[2] * 0.9, a.hh * 0.9 + 0.1], 0xc2b69e); sam.vier('rueben', a.p, b.p, b0, a0, [a.p[2] * 0.9, a.hh * 0.9 + 0.1], [b.p[2] * 0.9, b.hh * 0.9 + 0.1], [b.p[2] * 0.9, 0], [a.p[2] * 0.9, 0], 0xc2b69e); }
	// Einzelrüben: auf Hang und Krone (dichter in Hangmitte), im Fuß verstreute, vom Hang gerollte
	for (let i = 0; i < anzahl; i++) {
		const t = rnd(), u = -hl + 3 + t * (e + hl - 3.5), fuss = rnd() < 0.16, sg = rnd() < 0.5 ? -1 : 1, vv = fuss ? sg * (hb + 0.1 + rnd() * 1.6) : sg * (hb - (hb - ht * 0.6) * (0.05 + rnd() * 0.93)), q = fuss ? null : pt(u, vv);
		const x = cx + u, z = cz + (fuss ? vv : q.v), y = fuss ? hy(x, z) + 0.12 : q.p[1] + 0.07 + 0.05; if (!fuss && q.hh < 0.2) continue;
		inst.push([x, y, z, rnd() * TAU, 0.85 + rnd() * 0.5, rnd(), (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9]);
	}
	return { hoehe: (u, v) => hoehe(u, v), hl, hb, e };
}
// InstancedMesh aus Rübenpositionen: längliche Kegelkörper (Rübenform), schmutzig graubraun, jede Rübe leicht anders (Farbe, Größe, Lage)
export function ruebenInstanzen(inst, S) {
	const g = ruebeGeometrie(5), m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, vertexColors: false });
	const mesh = new THREE.InstancedMesh(g, m, inst.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), v3 = new THREE.Vector3(), sc = new THREE.Vector3();
	inst.forEach((p, i) => {
		e.set(Math.PI / 2 + p[6], p[3], p[7], 'YXZ'); q.setFromEuler(e); const L = 0.30 * p[4]; sc.set(L * 0.78, L, L * 0.78);
		M.compose(v3.set(p[0], p[1], p[2]), q, sc); mesh.setMatrixAt(i, M);
		const t = p[5], k = 0.30 + t * 0.24, lehm = t > 0.78 ? 0.78 : 1; c.setRGB(k * 1.0 * lehm, k * 0.86 * lehm, k * 0.66 * lehm); mesh.setColorAt(i, c);
	});
	mesh.castShadow = false; mesh.frustumCulled = true; mesh.computeBoundingSphere(); S.ruebeInst = m; return mesh;
}

// Lichtflecken (additive Bodenflecken): Flutlicht auf Hof, Silos und Gerüsten; nur nachts sichtbar, ein einziges Gitter
export function lichtflecken(S, orte, hy) {
	const pos = [], uv = [], col = [], idx = []; let n = 0;
	for (const [x, z, r, f, warm] of orte) {
		const y = hy(x, z) + 0.12, c = warm ? [1.0, 0.72, 0.38] : [0.85, 0.92, 1.0];
		pos.push(x - r, y, z - r, x + r, y, z - r, x + r, y, z + r, x - r, y, z + r); uv.push(0, 0, 1, 0, 1, 1, 0, 1);
		for (let k = 0; k < 4; k++) col.push(c[0] * f, c[1] * f, c[2] * f); idx.push(n, n + 2, n + 1, n, n + 3, n + 2); n += 4;
	}
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
	const k = document.createElement('canvas'); k.width = k.height = 128; const x = k.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; const m = S.lichtfleck.clone(); m.map = t; m.userData.keinSchnee = true;
	const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 5; mesh.frustumCulled = false; return mesh;
}

// ============================================================ Werksboden (Runde 3) ============================================================
// Belag je 2-m-Zelle aus dem Luftbild (daten/zuckerfabrik.json → boden_raster, Läufe [Klasse, Länge, …] je Zeile): 1 Betonplatten, 3 Kies/Schotter, 4 Rasen/Bewuchs.
// Jede Zelle wird in kleine Vierecke geteilt, deren Ecken die Weltoberfläche abtasten (kein großes Dreieck kann mehr durchs Gelände schneiden); Farbton schwankt großflächig.
const MAT_BODEN = { 1: 'platten', 3: 'kies', 4: 'gras' };
export function bodenRaster(bo, R, hy, klein) {
	if (!R) return null; const z = R.zelle, sx = klein ? 8 : 4, zs = klein ? 2 : 1, cls = new Uint8Array(R.b * R.h);
	R.z.forEach((run, j) => { let i = 0; for (let k = 0; k < run.length; k += 2) { for (let q = 0; q < run[k + 1]; q++) cls[j * R.b + i++] = run[k]; } });
	const ton = (x, zz, k) => { const n = wellen(x * 0.045, zz * 0.045) * 0.5 + wellen(x * 0.2 + 3, zz * 0.2) * 0.25 + wellen(x * 0.9, zz * 0.9 + 7) * 0.12; return klemme((k === 1 ? 0.82 : k === 4 ? 0.6 : 0.92) + n * (k === 1 ? 0.16 : 0.12), 0.45, 1.1); };
	const farbeAn = (x, zz, k) => { const c = ton(x, zz, k) * 255 | 0; return k === 4 ? (c * 0.92 << 16) | (c << 8) | (c * 0.78 | 0) : (c << 16) | (c << 8) | (c * 0.97 | 0); };
	const Y = (x, zz) => hy(x, zz) + 0.07;
	for (let j = 0; j < R.h; j += zs) {
		const z0 = R.z0 + j * z, z1 = z0 + z * zs; let i = 0;
		while (i < R.b) {
			const k = cls[j * R.b + i]; let e = i; while (e < R.b && cls[j * R.b + e] === k) e++;
			if (k && MAT_BODEN[k]) {
				const xa = R.x0 + i * z, xb = R.x0 + e * z, n = Math.max(1, Math.ceil((xb - xa) / sx)), m = MAT_BODEN[k];
				for (let q = 0; q < n; q++) {
					const xl = xa + (xb - xa) * q / n, xr = xa + (xb - xa) * (q + 1) / n, A = [xl, Y(xl, z0), z0], B = [xr, Y(xr, z0), z0], C = [xr, Y(xr, z1), z1], D = [xl, Y(xl, z1), z1];
					bo.tri(m, A, C, B, [xl, z0], [xr, z1], [xr, z0], farbeAn(xl, z0, k)); bo.tri(m, A, D, C, [xl, z0], [xl, z1], [xr, z1], farbeAn(xr, z1, k));
				}
			}
			i = e;
		}
	}
	return { klasse: (x, zz) => { const i = Math.floor((x - R.x0) / z), j = Math.floor((zz - R.z0) / z); return i < 0 || j < 0 || i >= R.b || j >= R.h ? 0 : cls[j * R.b + i]; } };
}
// Reifenspuren: weich auslaufende Doppelspuren (Alpha-Textur) – glatte Kurven zwischen Zielpunkten auf freiem Betonboden
export function reifenspuren(bo, hy, klasse, rnd, n, box) {
	for (let t = 0, ok = 0; t < 400 && ok < n; t++) {
		let x = box[0] + rnd() * (box[2] - box[0]), z = box[1] + rnd() * (box[3] - box[1]); if (klasse(x, z) !== 1) continue;
		let a = rnd() * TAU; const P = [], len = 40 + rnd() * 90, turn = (rnd() - 0.5) * 0.02;
		for (let s = 0; s < len; s += 3) { if (klasse(x, z) !== 1) break; P.push([x, hy(x, z) + 0.09, z]); a += turn + (rnd() - 0.5) * 0.02; x += Math.cos(a) * 3; z += Math.sin(a) * 3; }
		if (P.length < 6) continue; ok++; bo.band('spur', P, [[-1.5, 0], [1.5, 0]], 0xffffff, false, 5);
	}
}
// Pfützenmulden (unregelmäßige, dunkle, spiegelnde Flecken) und Flicken (Asphaltausbesserungen)
export function pfuetzenFlicken(bo, hy, klasse, rnd, nPf, nFl, box) {
	let ok = 0;
	for (let t = 0; t < 1500 && ok < nPf; t++) {
		const x = box[0] + rnd() * (box[2] - box[0]), z = box[1] + rnd() * (box[3] - box[1]); if (klasse(x, z) !== 1) continue; ok++;
		const rx = 0.9 + rnd() * 2.6, rz = rx * (0.5 + rnd() * 0.6), a = rnd() * 3, N = 14, ring0 = []; for (let i = 0; i < N; i++) { const w = i / N * TAU, r = 1 + 0.22 * Math.sin(w * 3 + x) + 0.12 * Math.sin(w * 5 + z); ring0.push([x + (Math.cos(w) * rx * Math.cos(a) - Math.sin(w) * rz * Math.sin(a)) * r, z + (Math.cos(w) * rx * Math.sin(a) + Math.sin(w) * rz * Math.cos(a)) * r]); }
		const yy = hy(x, z) + 0.095, c = [x, yy, z]; for (let i = 0; i < N; i++) { const p = ring0[i], q = ring0[(i + 1) % N]; bo.tri('pfuetze', c, [q[0], yy, q[1]], [p[0], yy, p[1]], [0, 0], [1, 0], [0, 1]); }
	}
	ok = 0;
	for (let t = 0; t < 1500 && ok < nFl; t++) {
		const x = box[0] + rnd() * (box[2] - box[0]), z = box[1] + rnd() * (box[3] - box[1]); if (klasse(x, z) !== 1) continue; ok++;
		const w = 1.6 + rnd() * 3.4, d = 1.2 + rnd() * 2.2, a = rnd() * 3, c = Math.cos(a), s = Math.sin(a), pts = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => { const X = x + c * u / 2 - s * v / 2, Z = z + s * u / 2 + c * v / 2; return [X, hy(X, Z) + 0.088, Z]; });
		bo.vier('asphalt', pts[0], pts[3], pts[2], pts[1], [pts[0][0], pts[0][2]], [pts[3][0], pts[3][2]], [pts[2][0], pts[2][2]], [pts[1][0], pts[1][2]], rnd() < 0.5 ? 0x9a9a9a : 0xcfcfcf);
	}
}

// ============================================================ Nachtlicht (Runde 3) ============================================================
// Lichtkegel unter Masten (additiv, Alpha = Verlauf), Lichtwäsche an Silowänden; Deckkraft = Nachtwert des Moduls (Stoff lichtkegel)
export function lichtkegel(S, masten, silos, hy) {
	const pos = [], uv = [], col = [], idx = []; let n = 0; const warm = [1.0, 0.86, 0.6], kalt = [0.86, 0.93, 1.0];
	for (const [x, z, hoch, r, c] of masten) {
		const y = hy(x, z), N = 12, ap = n; pos.push(x, y + hoch - 0.3, z); uv.push(0.5, 1); col.push(c[0] * 0.5, c[1] * 0.5, c[2] * 0.5); n++;
		for (let i = 0; i < N; i++) { const a = i / N * TAU; pos.push(x + Math.cos(a) * r, hy(x + Math.cos(a) * r, z + Math.sin(a) * r) + 0.1, z + Math.sin(a) * r); uv.push(0.5, 0); col.push(0, 0, 0); n++; }
		for (let i = 0; i < N; i++) idx.push(ap, ap + 1 + i, ap + 1 + (i + 1) % N);
	}
	for (const b of silos) {   // angestrahlte Siloflanke: Wandabschnitt (±40°) mit Verlauf nach oben
		for (const a0 of b.winkel) { const N = 10, hh = Math.min(b.wand * 0.85, 34), r = b.r + 0.12, y0 = b.g + 0.5, base = n; for (let i = 0; i <= N; i++) { const a = a0 + (i / N - 0.5) * 1.1, fx = Math.cos(a), fz = Math.sin(a); for (const [yy, v] of [[y0, 1], [y0 + hh, 0]]) { pos.push(b.x + fx * r, yy, b.z + fz * r); uv.push(i / N, v); const k = Math.sin(i / N * Math.PI) * 0.8; col.push(warm[0] * k, warm[1] * k, warm[2] * k); n++; } } for (let i = 0; i < N; i++) { const q = base + i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
	}
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
	const mesh = new THREE.Mesh(g, S.lichtkegel); mesh.renderOrder = 5; mesh.frustumCulled = false; return mesh;
}

// Eingangsüberdachung am Haupttor (Foto Street View Bahnhofstr. 13, Blick Nord): Stahlstützen, Glas-Tonnendach, Fahrradständer darunter; Achse x (ang = 0), Mitte (x, z)
export function eingangsdach(nah, x, z, hy, ang = 0, breite = 12, tiefe = 4.5) {
	const c = Math.cos(ang), s = Math.sin(ang), y = hy(x, z), P = (u, v) => [x + c * u - s * v, z + s * u + c * v], nS = Math.round(breite / 3) + 1;
	for (let i = 0; i < nS; i++) for (const v of [-tiefe / 2, tiefe / 2]) { const q = P(-breite / 2 + i * breite / (nS - 1), v); nah.kiste('stahlDunkel', q[0], y, q[1], 0.14, 3.0, 0.14); }
	for (const v of [-tiefe / 2, tiefe / 2]) { const a = P(-breite / 2, v), b = P(breite / 2, v); balken(nah, 'stahlDunkel', [a[0], y + 3.05, a[1]], [b[0], y + 3.05, b[1]], 0.12, 0.16); }
	const nB = Math.round(breite / 1.5);   // Tonnendach: Sparren-Bögen aus fünf Gläsern je Bogen (Treppenform ≈ Bogen)
	for (let i = 0; i <= nB; i++) { const u = -breite / 2 + i * breite / nB; for (let k = 0; k < 5; k++) { const t = (k / 4 - 0.5) * 2, v = t * tiefe / 2, h = 3.05 + 0.9 * (1 - t * t); const q = P(u, v); nah.box('stahlHell', q[0], y + h, q[1], 0.05, 0.05, 0.9, -ang); } }
	for (let i = 0; i < nB; i++) { const u = -breite / 2 + (i + 0.5) * breite / nB; for (let k = 0; k < 5; k++) { const t = (k / 4 - 0.5) * 2, v = t * tiefe / 2, h = 3.05 + 0.9 * (1 - t * t), q = P(u, v); nah.box('glasHell', q[0], y + h + 0.03, q[1], breite / nB - 0.08, 0.03, 0.88, -ang, 0xffffff, 0, -t * 0.55); } }
	for (let i = 0; i < 4; i++) { const q = P(-3 + i * 2, 0.2); fahrradstaender(nah, q[0], q[1], hy, ang); }
}
