// Wernigerode (30.12.2026): Bauteile der Wahrzeichen – Wandbau aus LoD2-Wänden mit Zonen (Sockel/Fachwerk/Putz), Dächer, Zinnen, Torbogen, Brunnen,
// Außentische, Pflasterflächen, Gleise. Form und Maße stammen aus dem Gebäudemodell (daten/wernigerode.json), das Aussehen aus Street View (nur angesehen).
import * as THREE from 'three';
import { wandAchsen, fensterEin, newell, imVieleck2, baueDach } from './brocken_geo.js';

const flaeche2 = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const schneideY = (p, h, unten) => { const aus = [], ok = q => unten ? q[1] <= h : q[1] >= h; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], oa = ok(a), ob = ok(b); if (oa) aus.push(a); if (oa !== ob) { const t = (h - a[1]) / (b[1] - a[1]); aus.push([a[0] + (b[0] - a[0]) * t, h]); } } return aus; };
const dedup = p => p.filter((q, i) => { const r = p[(i + 1) % p.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-4; });
const zuWelt = (A, u, y, ab = 0) => [A.ox + A.ex * u + A.nx * ab, y, A.oz + A.ez * u + A.nz * ab];

// ---------- Darstellung je Stil ----------
// zonen: [Höhe über Wandfuß, Stoff, Eckfarbe] · fenster: Regel wie brocken_geo.fensterAuf · dach: Stoff · dachFarbe
export const SPEC = {
	rathaus: { zonen: [[4.2, 'putz', 0xe9dcb6], [Infinity, 'fach0', 0xe3917b]], fenster: { etage: 3.0, bruestung: 1.15, w: 0.95, h: 1.35, abstand: 2.0, rand: 0.8, obenFrei: 0.9, sprossen: 1 }, dach: 'schiefer' },
	rathaus_an: { zonen: [[3.6, 'putz', 0xe9dcb6], [Infinity, 'fach0', 0xe6d9bc]], fenster: { etage: 3.0, bruestung: 1.1, w: 0.95, h: 1.3, abstand: 2.1, rand: 0.8, obenFrei: 0.9, sprossen: 1 }, dach: 'schiefer' },
	westerntor: { zonen: [[Infinity, 'stein', 0xe6e0d4]], fenster: { etage: 6.5, bruestung: 8.0, w: 0.5, h: 1.2, abstand: 3.6, rand: 1.2, obenFrei: 1.5 }, dach: 'schiefer' },
	kirche: { zonen: [[Infinity, 'stein', 0xe0d8c6]], fenster: { etage: 99, bruestung: 4.2, w: 1.0, h: 3.0, abstand: 4.6, rand: 1.6, obenFrei: 2.2 }, dach: 'schiefer' },
	bahnhof: { zonen: [[1.0, 'stein', 0xd8d0c0], [Infinity, 'putz', 0xe4d8b4]], fenster: { etage: 3.6, bruestung: 1.3, w: 1.2, h: 1.9, abstand: 3.0, rand: 1.2, obenFrei: 0.8, sprossen: 1 }, dach: 'ziegel' },
	hsb_bahnhof: { zonen: [[1.0, 'stein', 0xd8d0c0], [Infinity, 'putz', 0xd4a868]], fenster: { etage: 3.4, bruestung: 1.2, w: 1.1, h: 1.6, abstand: 2.8, rand: 1.0, obenFrei: 0.7, sprossen: 1 }, dach: 'ziegel' },
	schuppen: { zonen: [[Infinity, 'putz', 0xa9583f]], fenster: { etage: 6, bruestung: 4.2, w: 1.0, h: 1.0, abstand: 3.0, rand: 1.2, obenFrei: 0.8 }, dach: 'schiefer' },
	schloss: { zonen: [[4.0, 'schlossStein', 0xffffff], [Infinity, 'putz', 0xe4d2a8]], fenster: { etage: 3.4, bruestung: 1.4, w: 1.1, h: 1.7, abstand: 3.2, rand: 1.4, obenFrei: 1.0, sprossen: 1 }, dach: 'ziegel' },
	schloss_turm: { zonen: [[3.0, 'schlossStein', 0xffffff], [Infinity, 'putz', 0xdfcc9f]], fenster: { etage: 4.0, bruestung: 3.0, w: 0.7, h: 1.4, abstand: 3.0, rand: 1.0, obenFrei: 1.2 }, dach: 'schiefer' },
	schloss_mauer: { zonen: [[Infinity, 'schlossStein', 0xffffff]], fenster: null, dach: 'schlossStein' },
};
const FLACH = 0x77736c;

// Wand mit Zonen und Eckfarben (wie brocken_geo.baueWand, aber Farbe je Zone)
function wand(sam, P, o, notch = null, fsam = sam) {
	const A = wandAchsen(P); if (!A) return null;
	let poly = P.map(p => [(p[0] - A.ox) * A.ex + (p[2] - A.oz) * A.ez, p[1]]); if (flaeche2(poly) < 0) poly.reverse();
	let ymin = 1e9, ymax = -1e9, umin = 1e9, umax = -1e9; for (const p of poly) { ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); umin = Math.min(umin, p[0]); umax = Math.max(umax, p[0]); }
	if (umax - umin < 0.25 || ymax - ymin < 0.25) return null;
	if (notch) { const um = (umin + umax) / 2, bb = notch.breite / 2, h = notch.hoehe, n = 10, bog = []; for (let i = 0; i <= n; i++) { const t = Math.PI * i / n; bog.push([um - Math.cos(t) * bb, ymin + h - bb + Math.sin(t) * bb]); } // Stichbogen von links nach rechts
		poly = [[umin, ymin], [um - bb, ymin], ...bog, [um + bb, ymin], [umax, ymin], [umax, ymax], [umin, ymax]]; }
	const zonen = o.zonen; let ydn = ymin; const basis = o.basis ?? ymin;
	const flachQ = (q, stoff, farbe) => { const V = q.map(p => new THREE.Vector2(p[0], p[1])); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(V, [])) { const pa = q[a], pb = q[b], pc = q[c]; sam.tri(stoff, zuWelt(A, pa[0], pa[1]), zuWelt(A, pb[0], pb[1]), zuWelt(A, pc[0], pc[1]), [pa[0], pa[1]], [pb[0], pb[1]], [pc[0], pc[1]], farbe); } };
	for (const [hoch, stoff, farbe] of zonen) {
		const yup = Math.min(ymax, basis + hoch); if (yup - ydn < 0.02) { if (yup >= ymax) break; continue; }
		let q = schneideY(poly, yup, true); q = dedup(schneideY(q, ydn, false)); ydn = yup;
		if (q.length >= 3) flachQ(q, stoff, farbe);
		if (yup >= ymax) break;
	}
	if (o.fuss) { // Fundamentstreifen bis unter das Gelände
		for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (a[1] < ymin + 0.05 && b[1] < ymin + 0.05 && Math.abs(a[0] - b[0]) > 0.05) { const s = a[0] < b[0] ? [a, b] : [b, a]; flachQ([[s[0][0], ymin - o.fuss], [s[1][0], ymin - o.fuss], [s[1][0], ymin], [s[0][0], ymin]], zonen[0][1], zonen[0][2]); } }
	}
	if (o.fenster) fensterRegel(fsam, A, poly, ymin, ymax, o.fenster);
	return { A, poly, ymin, ymax, umin, umax };
}
function fensterRegel(sam, A, poly, ymin, ymax, R) {
	const w = R.w, h = R.h, ab = R.abstand, rand = R.rand ?? 0.9, et = R.etage, e0 = R.bruestung;
	const umin = Math.min(...poly.map(p => p[0])), umax = Math.max(...poly.map(p => p[0]));
	const nU = Math.floor((umax - umin - 2 * rand + (ab - w)) / ab); if (nU < 1) return; const off = (umax - umin - ((nU - 1) * ab + w)) / 2;
	for (let k = 0; ; k++) {
		const y0 = ymin + e0 + k * et; if (y0 + h > ymax - (R.obenFrei ?? 0.7)) break;
		for (let i = 0; i < nU; i++) {
			const u0 = umin + off + i * ab, u1 = u0 + w;
			if ([[u0 - 0.1, y0 - 0.1], [u1 + 0.1, y0 - 0.1], [u1 + 0.1, y0 + h + 0.1], [u0 - 0.1, y0 + h + 0.1]].every(c => imVieleck2(c[0], c[1], poly))) fensterEin(sam, A, u0, y0, w, h, 'rahmen', 'glas', 0.06, R.sprossen || 0);
		}
	}
}
// spitzes Dreieck (Turmhelm, als Wand eingetragen)? Höhe mehr als das 2,5fache der Grundlinie
const istSpitze = P => Math.abs(newell(P)[1]) >= 0.045;  // geneigte „Wand“ (Turmhelm, steiles Dach, im Gebäudemodell als Wand geführt) → Dachstoff

// Ein Gebäude aus den LoD2-Flächen bauen
export function bauLod(sam, b, nahSam, ringe) {
	const spec = SPEC[b.stil] || SPEC.schloss;
	for (const w of b.w) {
		let P = []; for (let i = 0; i < w.length; i += 3) P.push([w[i], w[i + 1], w[i + 2]]);
		const n = newell(P); let cx = 0, cz = 0; for (const p of P) { cx += p[0]; cz += p[2]; } cx /= P.length; cz /= P.length;
		const hn = Math.hypot(n[0], n[2]);
		if (hn > 0.3 && ringe.some(r => imVieleck2(cx + n[0] / hn * 0.25, cz + n[2] / hn * 0.25, r))) P = P.slice().reverse(); // Normale nach innen → umdrehen
		if (b.stil === 'rathaus' && Math.min(...P.map(p => p[1])) > b.g + 13.0) { if (istSpitze(P)) { baueDach(sam, P, 'schiefer', 0xffffff); baueDach(sam, P.slice().reverse(), 'schiefer', 0xffffff); } else wand(sam, P, { zonen: [[Infinity, 'schiefer', 0xffffff]], basis: b.g }, null, nahSam); continue; }
		if (istSpitze(P)) { baueDach(sam, P, 'schiefer', 0xffffff); const q = P.slice().reverse(); baueDach(sam, q, 'schiefer', 0xffffff); continue; }
		const breit = Math.max(...P.map(p => Math.hypot(p[0] - P[0][0], p[2] - P[0][2]))), hoch = Math.max(...P.map(p => p[1])) - Math.min(...P.map(p => p[1])), tor = b.tor && breit > 7.5 && hoch > 15 ? b.tor : null;
		const R = wand(sam, P, { zonen: spec.zonen, fuss: 1.5, fenster: tor ? null : spec.fenster, basis: b.g }, tor, nahSam);
		if (b.stil === 'schloss_mauer' && R) zinnen(nahSam, P);
	}
	const pts = d => Array.from({ length: d.length / 3 }, (_, i) => [d[i * 3], d[i * 3 + 1], d[i * 3 + 2]]);
	const flachD = b.d.filter(d => Math.abs(newell(pts(d))[1]) > 0.96);
	if ((b.stil === 'schloss_turm' || b.stil === 'kirche') && flachD.length >= 8 && flachD.length === b.d.length) { // runder Turm: Kappe aus Dreiecksfächer → spitzer Schieferhelm (Form geschätzt)
		const q = flachD.flatMap(pts); let cx = 0, cz = 0; for (const p of q) { cx += p[0]; cz += p[2]; } cx /= q.length; cz /= q.length;
		const r = Math.max(...q.map(p => Math.hypot(p[0] - cx, p[2] - cz))), y = Math.max(...q.map(p => p[1])); sam.cyl('schiefer', cx, y, cz, r + 0.3, 0.0, Math.max(5, r * 3.4), 12, 0xffffff); return;
	}
	for (const d of b.d) {
		const P = pts(d);
		const n = newell(P);
		if (Math.abs(n[1]) > 0.96 && P.length >= 12 && (b.stil === 'schloss_turm' || b.stil === 'kirche')) { // runder Turm mit flacher Kappe im Gebäudemodell → spitzer Schieferhelm (Form geschätzt)
			let cx = 0, cz = 0; for (const p of P) { cx += p[0]; cz += p[2]; } cx /= P.length; cz /= P.length; const r = Math.max(...P.map(p => Math.hypot(p[0] - cx, p[2] - cz))), y = P[0][1];
			sam.cyl('schiefer', cx, y, cz, r + 0.3, 0.0, Math.max(4, r * 3.2), 12, 0xffffff); continue;
		}
		if (Math.abs(n[1]) > 0.96) baueDach(sam, P, spec.dach === 'schlossStein' ? 'schlossStein' : 'farbe2', spec.dach === 'schlossStein' ? 0xffffff : FLACH); // Flachdach: Kies/Platte
		else baueDach(sam, P, spec.dach, 0xffffff);
	}
}

// Zinnen auf der Oberkante einer Mauerwand (Foto: Schlossmauer mit Zinnenkranz)
function zinnen(sam, P) {
	const ymax = Math.max(...P.map(p => p[1])); const top = P.filter(p => p[1] > ymax - 0.15); if (top.length < 2) return;
	top.sort((a, b) => (a[0] - b[0]) || (a[2] - b[2])); const a = top[0], c = top[top.length - 1], L = Math.hypot(c[0] - a[0], c[2] - a[2]); if (L < 3) return;
	const dx = (c[0] - a[0]) / L, dz = (c[2] - a[2]) / L, ry = Math.atan2(-dz, dx); const n = Math.floor(L / 1.6);
	for (let i = 0; i < n; i++) { const u = (i + 0.5) * L / n; if (i % 2) continue; sam.box('schlossStein', a[0] + dx * u, ymax + 0.55, a[2] + dz * u, L / n * 0.9, 1.1, 0.7, ry, 0xffffff); }
}

// Torbogen des Westerntors: Durchgang durch die langen Seiten (Seitenwände, Gewölbedecke, Boden bleibt Gelände)
export function bauTorbogen(sam, R, y0, breite, hoehe) {
	// R: Rechteck des Turmgrundrisses {x,z,c,s,a,b}; a = lange Achse, Durchgang quer zur langen Achse (entlang b)
	const u = [R.c, R.s], v = [-R.s, R.c];
	const hb = breite / 2, ln = R.b + 0.1;
	const spr = hoehe - hb; // Kämpferhöhe des Rundbogens
	for (const s of [-1, 1]) sam.box('stein', R.x + u[0] * s * (hb - 0.12), y0 + spr / 2, R.z + u[1] * s * (hb - 0.12), 0.25, spr, ln, Math.atan2(-u[1], u[0]), 0xd8d0c0);
	sam.box('stein', R.x, y0 + hoehe - 0.55, R.z, breite * 0.75, 0.3, ln, Math.atan2(-u[1], u[0]), 0x8a8478);
}

// Wohltäterbrunnen: achteckiges Sandsteinbecken, Mittelsäule mit Schale und spitzem Aufsatz (geschätzt)
export function bauBrunnen(sam, x, y, z) {
	const seg = 8, rB = 2.7;
	sam.cyl('brunnenStein', x, y, z, rB + 0.25, rB + 0.25, 0.25, seg, 0xffffff);
	sam.cyl('brunnenStein', x, y + 0.25, z, rB, rB, 0.8, seg, 0xffffff, true);
	sam.cyl('brunnenStein', x, y + 0.2, z, rB - 0.25, rB - 0.25, 0.05, seg, 0xdddddd);
	sam.cyl('wasser', x, y + 0.82, z, rB - 0.22, rB - 0.22, 0.03, seg, 0xffffff);
	sam.cyl('brunnenStein', x, y + 0.2, z, 0.5, 0.4, 2.6, seg, 0xffffff);
	sam.cyl('brunnenStein', x, y + 2.8, z, 1.0, 0.45, 0.35, seg, 0xffffff);
	sam.cyl('wasser', x, y + 3.12, z, 0.9, 0.9, 0.03, seg, 0xffffff);
	sam.cyl('brunnenStein', x, y + 3.1, z, 0.34, 0.2, 1.7, seg, 0xffffff);
	sam.cyl('brunnenStein', x, y + 4.8, z, 0.22, 0.0, 1.5, seg, 0xffffff);
	sam.kugel('brunnenStein', x, y + 6.38, z, 0.12, 8, 0xe8d49a);
}

// Außengastronomie: Tisch mit vier Stühlen und Schirm (nur dort, wo OSM Außensitzplätze verzeichnet)
export function bauTisch(sam, x, y, z, ry, farbe) {
	sam.cyl('holz', x, y, z, 0.05, 0.05, 0.72, 6, 0xffffff); sam.cyl('holz', x, y + 0.72, z, 0.45, 0.45, 0.04, 12, 0xd9d2c0);
	for (let k = 0; k < 4; k++) { const a = ry + k * Math.PI / 2, sx = x + Math.cos(a) * 0.72, sz = z + Math.sin(a) * 0.72; sam.box('holz', sx, y + 0.45, sz, 0.42, 0.04, 0.42, a, 0xb8a37a); sam.box('holz', sx + Math.cos(a) * 0.2, y + 0.72, sz + Math.sin(a) * 0.2, 0.04, 0.5, 0.4, a, 0xb8a37a); for (const [dx, dz] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) sam.box('schwarz', sx + dx * 0.17, y + 0.22, sz + dz * 0.17, 0.03, 0.44, 0.03, 0, 0xffffff); }
	sam.cyl('stahl', x, y, z, 0.03, 0.03, 2.3, 6, 0xffffff); sam.cyl('farbe2', x, y + 2.1, z, 1.45, 0.05, 0.38, 8, farbe);
}

// Pflasterfläche (Vieleck mit Löchern) als Gitter, auf das Gelände gelegt (Dreiecke werden bis 3 m unterteilt)
export function pflasterGeo(p, loecher, hy, dy = 0.05) {
	const V = [], I = [], U = [], ring = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push(new THREE.Vector2(a[i], a[i + 1])); return r; };
	const au = ring(p), lo = (loecher || []).map(ring); let aussen = au; if (THREE.ShapeUtils.isClockWise(aussen)) aussen = aussen.slice().reverse();
	const L = lo.map(l => THREE.ShapeUtils.isClockWise(l) ? l : l.slice().reverse());
	const alle = aussen.concat(...L); const tris = THREE.ShapeUtils.triangulateShape(aussen, L);
	const mitte = (a, b) => new THREE.Vector2((a.x + b.x) / 2, (a.y + b.y) / 2);
	const rec = (a, b, c, t) => {
		const ab = a.distanceTo(b), bc = b.distanceTo(c), ca = c.distanceTo(a), m = Math.max(ab, bc, ca);
		if (m > 3.2 && t < 7) { if (m === ab) { const d = mitte(a, b); rec(a, d, c, t + 1); rec(d, b, c, t + 1); } else if (m === bc) { const d = mitte(b, c); rec(a, b, d, t + 1); rec(a, d, c, t + 1); } else { const d = mitte(c, a); rec(a, b, d, t + 1); rec(d, b, c, t + 1); } return; }
		for (const q of [a, b, c]) { V.push(q.x, hy(q.x, q.y) + dy, q.y); U.push(q.x, q.y); const n = V.length / 3 - 1; I.push(n); }
	};
	for (const [a, b, c] of tris) rec(alle[a], alle[b], alle[c], 0);
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
	const idx = []; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, k = (V[b] - V[a]) * (V[c + 2] - V[a + 2]) - (V[b + 2] - V[a + 2]) * (V[c] - V[a]); if (k > 0) idx.push(I[i], I[i + 2], I[i + 1]); else idx.push(I[i], I[i + 1], I[i + 2]); }
	g.setIndex(idx); g.computeVertexNormals(); return g;
}

// Gleis (31.12.2026 neu): Schotterbett, zwei Schienen, EINZELNE Schwellen alle 0,7 m, Höhe an jedem 2-m-Punkt (nicht nur an den Stützpunkten).
// Auf Straßen (strasse(x, z) liefert die sichtbare Straßenhöhe oder null) liegen die Schienen bündig im Belag (Rillenschiene, Oberkante 2 cm über der Straße), ohne Schotter und ohne Schwellen;
// an den Übergängen Straße/Schotter läuft das Bett über je zwei Punkte aus. pts = [[x, z], …]; spur in m; strasse ist optional (ohne: überall Schotterbett wie vorher).
export function bauGleis(sam, pts, spur, hy, strasse, deck) {
	const D = [];
	for (let i = 0; i + 1 < pts.length; i++) {
		const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 2));
		for (let k = 0; k < n; k++) { const t = k / n; D.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
	}
	D.push(pts[pts.length - 1]); const m = D.length; if (m < 2) return;
	const yg = new Float32Array(m), w = new Float32Array(m);
	for (let k = 0; k < m; k++) {
		const dy = deck ? deck(D[k][0], D[k][1]) : null;   // Brückendeck (Gebäudemodell): Schotter und Schienen liegen auf dem Deck, nicht im Gelände darunter
		if (dy !== null && dy !== undefined) { yg[k] = dy; w[k] = 1; continue; }
		const ys = strasse ? strasse(D[k][0], D[k][1]) : null; yg[k] = ys !== null && ys !== undefined ? ys : hy(D[k][0], D[k][1]) - 0.08; w[k] = ys !== null && ys !== undefined ? 0 : 1;
	}
	for (let p = 0; p < 2; p++) { const t = w.slice(); for (let k = 1; k < m - 1; k++) t[k] = 0.25 * w[k - 1] + 0.5 * w[k] + 0.25 * w[k + 1]; w.set(t); }
	const s = spur / 2;
	const Pb = D.map(([x, z], k) => [x, yg[k] + 0.10 * w[k] - 0.2 * (1 - w[k]), z]);           // Krone des Schotterbetts (auf Straßen tief unter der Fahrbahn)
	// Schotter: nur dort, wo (noch) Bett liegt
	let von = -1;
	for (let k = 0; k <= m; k++) {
		const an = k < m && w[k] > 0.05;
		if (an && von < 0) von = k;
		if (!an && von >= 0) { const a = Math.max(0, von - 1), b = Math.min(m - 1, k); if (b - a >= 1) sam.band('schotter', Pb.slice(a, b + 1), [[-s - 1.0, -0.12], [-s - 0.5, 0.0], [s + 0.5, 0.0], [s + 1.0, -0.12]], 0xffffff, false, 3); von = -1; }
	}
	// Schwellen: ein Gitter für alle (5 Flächen je Schwelle), nur auf Bett (w > 0,8)
	const pos = [], idx = []; let akku = 0.35;
	const box = (cx, cy, cz, tx, tz, hl, hw, hh) => {
		const sx = -tz, sz = tx, o = pos.length / 3; const V = [];
		for (const [a, b, yy] of [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]) V.push([cx + tx * hl * a + sx * hw * b, cy + hh * yy, cz + tz * hl * a + sz * hw * b]);
		for (const v of V) pos.push(v[0], v[1], v[2]);
		idx.push(o + 4, o + 5, o + 6, o + 4, o + 6, o + 7, o, o + 1, o + 5, o, o + 5, o + 4, o + 1, o + 2, o + 6, o + 1, o + 6, o + 5, o + 2, o + 3, o + 7, o + 2, o + 7, o + 6, o + 3, o, o + 4, o + 3, o + 4, o + 7);
	};
	for (let k = 0; k + 1 < m; k++) {
		const a = Pb[k], b = Pb[k + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, tx = (b[0] - a[0]) / l, tz = (b[2] - a[2]) / l; akku += l;
		while (akku >= 0.7) { akku -= 0.7; const f = 1 - akku / l, ww = w[k] + (w[k + 1] - w[k]) * f; if (ww > 0.8) box(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + 0.035, a[2] + (b[2] - a[2]) * f, tx, tz, s + 0.45, 0.13, 0.09); }
	}
	if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); sam.geo('schwelle', g, null, 0xffffff); }
	// Schienen: Oberkante 2 cm über der Straße; auf Bett 0,22 m über der Krone
	const Pr = D.map(([x, z], k) => [x, yg[k] + 0.02 + 0.22 * w[k] - 0.06, z]);
	for (const sg of [-1, 1]) sam.band('rail', Pr, [[sg * s - 0.04, 0.0], [sg * s - 0.035, 0.06], [sg * s + 0.035, 0.06], [sg * s + 0.04, 0.0]], 0xffffff, false, 1);
}


// ---------- Rathaus: Portal, Freitreppe, Uhr, Wappen, Balkone (nach Foto: Commons „Rathaus Wernigerode.jpg“) ----------
// Front = Nordseite zum Markt (Wand mit Normale −z). Höhe des Daches an (x, z) aus den LoD2-Dachflächen.
function dachY(b, x, z) {
	let best = -1e9;
	for (const d of b.d) {
		const P = []; for (let i = 0; i < d.length; i += 3) P.push([d[i], d[i + 1], d[i + 2]]);
		const n = newell(P); if (Math.abs(n[1]) < 0.2) continue;
		if (!imVieleck2(x, z, P.map(p => [p[0], p[2]]))) continue;
		const y = P[0][1] - (n[0] * (x - P[0][0]) + n[2] * (z - P[0][2])) / n[1]; if (y > best) best = y;
	}
	return best;
}
export function bauRathausDetails(sam, b, hy) {
	// Frontwand suchen: Normale −z, breiteste, unten bei b.g
	let front = null;
	for (const w of b.w) {
		const P = []; for (let i = 0; i < w.length; i += 3) P.push([w[i], w[i + 1], w[i + 2]]); const n = newell(P);
		const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
		if (n[2] < -0.9 && Math.min(...ys) < b.g + 0.5 && Math.max(...xs) - Math.min(...xs) > 8) front = { z: P[0][2], x0: Math.min(...xs), x1: Math.max(...xs), top: Math.max(...ys) };
	}
	if (!front) return;
	const xc = (front.x0 + front.x1) / 2 + 0.2, z0 = front.z, y0 = b.g, dz = -1;
	const gr = hy(xc, z0 + dz * 3.4);
	// Portal: Rundbogen-Tür dunkelbraun, Steinrahmen, Wappen darüber
	sam.box('stein', xc - 1.25, y0 + 1.7, z0 + dz * 0.16, 0.45, 3.4, 0.35, 0, 0xd8cfb8); sam.box('stein', xc + 1.25, y0 + 1.7, z0 + dz * 0.16, 0.45, 3.4, 0.35, 0, 0xd8cfb8);
	sam.box('holz', xc, y0 + 1.5, z0 + dz * 0.12, 2.0, 3.0, 0.2, 0, 0x6a4a34);
	sam.rohr('stein', xc, y0 + 3.0, z0 + dz * 0.2, 1.4, 1.4, 0.4, 'z', 20, 0xd8cfb8, false);
	sam.rohr('holz', xc, y0 + 3.0, z0 + dz * 0.12, 1.0, 1.0, 0.24, 'z', 20, 0x5a3a28, false);
	sam.rohr('farbe', xc, y0 + 4.6, z0 + dz * 0.12, 0.38, 0.38, 0.1, 'z', 16, 0xd9b24a, false); sam.rohr('farbe', xc, y0 + 4.6, z0 + dz * 0.2, 0.26, 0.26, 0.06, 'z', 16, 0xb3262e, false);
	// Freitreppe: sieben Stufen, Steinwangen, Eisengeländer, Steinpfosten
	const breit = 3.8, lauf = 0.42, hoch = Math.max(1.0, y0 + 1.25 - gr), n = 7;
	for (let i = 0; i < n; i++) { const top = y0 + 1.25 - i * (1.25 / n), zc = z0 + dz * (0.3 + lauf * (i + 0.5)); sam.box('stein', xc, (top + gr - 0.2) / 2, zc, breit, Math.max(0.1, top - gr + 0.2), lauf, 0, 0xcfc8b8); }
	for (const sd of [-1, 1]) {
		const x = xc + sd * (breit / 2 + 0.15); sam.box('stein', x, y0 + 0.6, z0 + dz * (0.3 + lauf * n / 2), 0.3, 1.7, lauf * n + 0.3, 0, 0xc9c2b0);
		for (const t of [0.02, 0.5, 0.98]) sam.box('stein', xc + sd * (breit / 2 + 0.15), y0 + 1.1 - t * 0.9 + 0.5, z0 + dz * (0.3 + lauf * n * t), 0.32, 0.7, 0.32, 0, 0xd2cbb9);
		sam.box('schwarz', xc + sd * (breit / 2 - 0.2), y0 + 1.6, z0 + dz * (0.3 + lauf * n / 2), 0.04, 0.05, lauf * n, 0, 0xffffff);
	}
	sam.box('schwarz', xc, y0 + 1.5, z0 + dz * (0.3 + lauf * n / 2), 0.05, 0.05, lauf * n, 0, 0xffffff); // Mittelgeländer
	// zwei Erkertürme (Achteck) auf Steinkonsolen, Fachwerk wie die Fassade, Fensterreihen weiß, oben Schiefer-Ansatz bis zum LoD2-Helm
	for (const sd of [-1, 1]) {
		const ex = xc + sd * 4.1, ez = z0 + dz * 0.9, r = 1.5;
		sam.cyl('stein', ex, y0 + 3.0, ez, 0.2, r + 0.1, 0.9, 8, 0xd8cfb8);
		sam.cyl('fach0', ex, y0 + 3.9, ez, r, r, 10.3, 8, 0xe3917b);
		for (const yy of [5.3, 8.3, 11.3]) sam.cyl('fach0', ex, y0 + yy - 0.15, ez, r + 0.12, r + 0.12, 0.3, 8, 0x4a3326);
		for (const yy of [5.0, 8.0, 11.0]) for (let k = 0; k < 4; k++) { const a = -Math.PI * 7 / 8 + k * Math.PI / 4, wx = ex + Math.cos(a) * (r * 0.93 + 0.03), wz = ez + Math.sin(a) * (r * 0.93 + 0.03), ry = Math.PI / 2 - a;
			sam.box('rahmen', wx, y0 + yy + 0.65, wz, 0.62, 1.1, 0.1, ry, 0xf4f0e6); sam.box('glas', wx + Math.cos(a) * 0.04, y0 + yy + 0.65, wz + Math.sin(a) * 0.04, 0.46, 0.9, 0.06, ry, 0xffffff); }
		sam.cyl('schiefer', ex, y0 + 14.2, ez, r + 0.2, r - 0.3, 0.8, 8, 0xffffff);
	}
	// Uhr (blaugrünes Zifferblatt, goldener Rand) auf dem Dach über dem Portal: Dachhöhe an (xc) suchen
	let zu = z0 + 1; for (let z = z0 + 0.5; z < z0 + 14; z += 0.25) { if (dachY(b, xc, z) > y0 + 17.2) { zu = z; break; } }
	const yu = y0 + 17.4; sam.rohr('farbe', xc, yu, zu + dz * 0.25, 1.15, 1.15, 0.16, 'z', 28, 0xd9b24a, false); sam.rohr('farbe', xc, yu, zu + dz * 0.34, 1.0, 1.0, 0.1, 'z', 28, 0x2d9ea8, false);
	sam.box('farbe', xc, yu + 0.28, zu + dz * 0.42, 0.07, 0.6, 0.03, 0, 0xd9b24a); sam.box('farbe', xc + 0.25, yu + 0.05, zu + dz * 0.42, 0.5, 0.07, 0.03, 0, 0xd9b24a);
}
