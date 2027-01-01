// Türme, Masten, Schornsteine, Silos (31.12.2026): schmale, hohe Bauwerke aus den amtlichen 3D-Gebäudedaten, die vorher als verputzte Haus-Klötze („Betonsäulen“) standen.
// Daten: daten/strasse/tuerme.json (werkzeug/tuerme_erzeuge.py): t = [x, z, y_fuss, art, höhe_dm, d_fuß_dm, d_kopf_dm, gier_mrad, farbe, quelle, gruppe, kennung], weg = Kennungen der Klötze,
// ersetzt = Objekte der Detail-Kacheln (welt_details.js: einfache Masten/Schlote/Gasspeicher), die hier besser gebaut werden.
// Arten: 0 Funkmast Schleuderbeton · 1 Funkmast Stahlgitter · 2 abgespannter Mast · 3 Sendeturm · 4 Schornstein gemauert · 5 Schornstein Stahl · 6 Rundsilo Wellblech · 7 Betonsilo ·
//        8 Behälter/Futtersilo · 9 Wasserturm · 10 Aussichtsturm · 11 Gittermast einzeln (Leitungsmast ohne Leitung in freileitung.json).
// Aufbau: Nah (Stufenabhängig, 200–1100 m) je Bauwerk ein zusammengefasstes Netz (ein Zeichenaufruf, wird gebaut, wenn man näher kommt, und wieder abgebaut);
// Fern (bis zum Horizont, bis 10 km auf Ultra): je Gruppe ein InstancedMesh mit der schlanken Silhouette, Mindestbreite ≈ 1,3 Bildpunkte, damit auch Masten in 5–8 km stehen.
// Nachts blinken rote Hindernisfeuer (Bauwerke ≥ 90 m, Sendetürme ≥ 60 m) als Leuchtpunkte. Kollision: runder Schaft/Fuß genau wie das Bauteil (+ Technikschrank, Zaun).
// Alles deterministisch (Farben/Varianten aus der Kennung). Auf jeder Stufe sind alle Bauteile da, nur einfacher gezeichnet (weniger Seiten, weniger Streben).
// Einhängen (welt_amt.js): import { Tuerme } …; `this.tuerme = new Tuerme(this); await this.tuerme.lade();` nach Freileitung/Details; `this.tuerme?.update(kam)` in update();
// `this.tuerme?.bereinige(t, d)` in bauAblauf neben freileitung.bereinige.
import * as THREE from 'three';

const N = 'daten/strasse/tuerme.json';
const UP = new THREE.Vector3(0, 1, 0);
// nah = Abstand für das Detailnetz, fern = Sichtweite der Silhouetten, rs = Seiten rund, br = Streben/Detailgrad (0 knapp … 3 voll), sch = Schatten bis (m)
const STUFE = {
	minimal: { nah: 230, fern: 3600, rs: 6, br: 0, sch: 0 },
	niedrig: { nah: 330, fern: 4800, rs: 8, br: 1, sch: 0 },
	mittel: { nah: 480, fern: 6500, rs: 12, br: 2, sch: 160 },
	hoch: { nah: 700, fern: 8200, rs: 16, br: 3, sch: 260 },
	ultra: { nah: 1050, fern: 10500, rs: 22, br: 3, sch: 360 },
};
const C3 = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mul = (c, f) => [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hash = s => { let v = 2166136261; for (let i = 0; i < s.length; i++) v = Math.imul(v ^ s.charCodeAt(i), 16777619); return (v >>> 0) / 4294967296; };
const BETON = C3('#b3b0a8'), BETON_HELL = C3('#c4c1b9'), STAHL = C3('#9aa0a3'), STAHL_DUNKEL = C3('#4a4f53'), ZINK = C3('#bfc4c6'), WEISS = C3('#e8eae6'), ANTENNE = C3('#d6d9d6'), DUNKEL = C3('#34383b');
const ZIEGEL = [C3('#86493a'), C3('#7c4334'), C3('#8f523f'), C3('#6e3f32'), C3('#96594a')], ROT = C3('#c0301f'), GRAS = C3('#566b3c');

// ---------- Geometrie-Sammler (wie welt_freileitung.js) ----------
class Netz {
	constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; this.n = 0; }
	ecke(p, n, c) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.col.push(c[0], c[1], c[2]); return this.n++; }
	vier(a, b, c, d, n, col) { const i = [a, b, c, d].map(p => this.ecke(p, n, col)); this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]); }
	// flaches Band von p0 nach p1, Breite w, Fläche quer zu n
	band(p0, p1, w, n, col) {
		const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
		let px = n[1] * dz - n[2] * dy, py = n[2] * dx - n[0] * dz, pz = n[0] * dy - n[1] * dx; const l = Math.hypot(px, py, pz); if (l < 1e-6) return;
		const k = w * 0.5 / l; px *= k; py *= k; pz *= k;
		this.vier([p0[0] - px, p0[1] - py, p0[2] - pz], [p0[0] + px, p0[1] + py, p0[2] + pz], [p1[0] + px, p1[1] + py, p1[2] + pz], [p1[0] - px, p1[1] - py, p1[2] - pz], n, col);
	}
	// Kreisprisma/Kegelstumpf a→b (r0 am Anfang, r1 am Ende), s Seiten, glatte Normalen; Deckel optional (0 keine, 1 beide, 2 nur oben, 3 nur unten)
	rohr(a, b, r0, r1, s, col, deckel = 0, ph = 0) {
		const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1, ax = dx / l, ay = dy / l, az = dz / l;
		let ux = ay * 1 - az * 0, uy = az * 0 - ax * 1, uz = 0; // a × (0,0,1)
		let ul = Math.hypot(ux, uy, uz); if (ul < 1e-4) { ux = 1; uy = 0; uz = 0; ul = 1; } ux /= ul; uy /= ul; uz /= ul;
		const vx = ay * uz - az * uy, vy = az * ux - ax * uz, vz = ax * uy - ay * ux;
		const i0 = this.n, rise = (r0 - r1) / l; // Normalenneigung bei Kegel
		for (let e = 0; e < 2; e++) {
			const p = e ? b : a, r = e ? r1 : r0;
			for (let k = 0; k < s; k++) {
				const w = (k + ph) / s * Math.PI * 2, c = Math.cos(w), si = Math.sin(w), nx = ux * c + vx * si, ny = uy * c + vy * si, nz = uz * c + vz * si;
				const q = Math.hypot(1, rise); this.ecke([p[0] + nx * r, p[1] + ny * r, p[2] + nz * r], [(nx + ax * rise) / q, (ny + ay * rise) / q, (nz + az * rise) / q], col);
			}
		}
		for (let k = 0; k < s; k++) { const k2 = (k + 1) % s; this.idx.push(i0 + k, i0 + k2, i0 + s + k2, i0 + k, i0 + s + k2, i0 + s + k); }
		for (const [p, r, sg, ok] of [[a, r0, -1, deckel === 1 || deckel === 3], [b, r1, 1, deckel === 1 || deckel === 2]]) {
			if (!ok || r <= 0) continue;
			const m = this.ecke(p, [ax * sg, ay * sg, az * sg], col);
			for (let k = 0; k < s; k++) { const w = (k + ph) / s * Math.PI * 2, c = Math.cos(w), si = Math.sin(w); this.ecke([p[0] + (ux * c + vx * si) * r, p[1] + (uy * c + vy * si) * r, p[2] + (uz * c + vz * si) * r], [ax * sg, ay * sg, az * sg], col); }
			for (let k = 0; k < s; k++) { const k2 = 1 + (k + 1) % s; if (sg > 0) this.idx.push(m, m + 1 + k, m + k2); else this.idx.push(m, m + k2, m + 1 + k); }
		}
	}
	// senkrechter Zylinder/Kegelstumpf von y0 bis y1 um (x, z)
	säule(x, y0, z, y1, r0, r1, s, col, deckel = 0, ph = 0) { this.rohr([x, y0, z], [x, y1, z], r0, r1, s, col, deckel, ph); }
	// Quader (Mitte, Halbmaße), gedreht um Y mit Winkel th
	kasten(cx, cy, cz, hx, hy, hz, th, col) {
		const c = Math.cos(th), s = Math.sin(th), P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c];
		const F = [[[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]], [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]], [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]], [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]], [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]];
		for (const [n, q] of F) this.vier(...q.map(([a, b, d]) => P(a * hx, b * hy, d * hz)), [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c], col);
	}
	geo() {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setIndex(this.idx); g.userData.geteilt = false; g.computeBoundingSphere();
		return g;
	}
}
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- Bauteile ----------
// Antennenträger: Bühne (Scheibe, Geländer), Sektorantennen, Richtfunkschüsseln, Auslegerrohre. y = Höhe der Bühne, rp = Radius, k = Zahl Sektorantennen je Bühne (3), rs = Seiten rund
function bühne(n, y, rp, kennung, S, stock = 0, dish = 0) {
	const r = hash(kennung + stock), a0 = r * 6.283, rs = Math.max(6, S.rs), L = [1.4, 2.0, 2.6][Math.floor(r * 3)];
	n.säule(0, y - 0.06, 0, y + 0.06, rp, rp, rs, STAHL_DUNKEL, 1);                         // Gitterrost-Bühne
	for (let k = 0; k < Math.max(8, rs); k++) {                                              // Geländer: Pfosten + Handlauf
		const w0 = k / Math.max(8, rs) * 6.283, w1 = (k + 1) / Math.max(8, rs) * 6.283, p0 = [Math.cos(w0) * rp, y + 1.0, Math.sin(w0) * rp], p1 = [Math.cos(w1) * rp, y + 1.0, Math.sin(w1) * rp];
		n.rohr([p0[0], y, p0[2]], p0, 0.025, 0.025, 3, STAHL); n.band(p0, p1, 0.05, [0, 1, 0], STAHL);
	}
	for (let k = 0; k < 3; k++) {                                                            // Sektorantennen im 120°-Raster, Ausleger zum Schaft
		const w = a0 + k * 2.0944, c = Math.cos(w), s = Math.sin(w), rr = rp + 0.3;
		n.rohr([c * 0.2, y + 0.6, s * 0.2], [c * rr, y + 0.6, s * rr], 0.03, 0.03, 4, STAHL);
		n.kasten(c * rr, y + 0.6 + L / 2 - 0.2, s * rr, 0.07, L / 2, 0.14, -w, ANTENNE);
		n.kasten(c * rr, y + 0.6 + L - 0.18, s * rr, 0.075, 0.04, 0.145, -w, WEISS);       // Abdeckkappe
	}
	for (let k = 0; k < dish; k++) {                                                         // Richtfunkschüsseln (Teller + Halter + Feed)
		const w = a0 + 0.9 + k * 2.4 + stock, c = Math.cos(w), s = Math.sin(w), rr = rp + 0.45, dr = 0.35 + hash(kennung + 'd' + k + stock) * 0.55, yy = y + 0.5 + k * 0.5;
		n.rohr([c * (rr - 0.2), yy, s * (rr - 0.2)], [c * rr, yy, s * rr], 0.04, 0.04, 4, STAHL);
		n.rohr([c * rr, yy, s * rr], [c * (rr + 0.28), yy, s * (rr + 0.28)], 0.05, dr, Math.max(8, rs), WEISS, 2);
		n.rohr([c * (rr + 0.28), yy, s * (rr + 0.28)], [c * (rr + 0.5), yy, s * (rr + 0.5)], 0.02, 0.02, 3, STAHL_DUNKEL);
	}
}
// Technikschrank + Zaun am Fuß (Zaunmaß 7 × 7 m, Tor Richtung gier-frei +z), Rückgabe: Sperren
function technik(n, kennung, S, rf = 4.2, ohne = false) {
	const r = hash(kennung + 'z'), w = r * 6.283, c = Math.cos(w), s = Math.sin(w), sp = [];
	n.kasten(c * 1.9, 0.9, s * 1.9, 0.35, 0.9, 0.9, -w, C3('#a9adaa'));                      // Outdoor-Schrank
	n.kasten(c * 1.9, 1.85, s * 1.9, 0.38, 0.05, 0.95, -w, C3('#7e8381'));
	sp.push([c * 1.9 - s * 0.9, s * 1.9 + c * 0.9, c * 1.9 + s * 0.9, s * 1.9 - c * 0.9, 0.35, 1.9]);
	if (ohne) return sp;                                                                      // Straße im Zaunbereich: nur Schrank, kein Zaun
	const E = [[-rf, -rf], [rf, -rf], [rf, rf], [-rf, rf]], pf = (i, t) => { const a = E[i], b = E[(i + 1) % 4]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; };
	const np = S.br >= 1 ? 6 : 3;
	for (let i = 0; i < 4; i++) {
		for (let k = 0; k <= np; k++) { const p = pf(i, k / np); n.rohr([p[0], 0, p[1]], [p[0], 2.0, p[1]], 0.04, 0.04, 4, STAHL); }
		const a = pf(i, 0), b = pf(i, 1);
		n.band([a[0], 1.97, a[1]], [b[0], 1.97, b[1]], 0.05, [0, 1, 0], STAHL); n.band([a[0], 0.1, a[1]], [b[0], 0.1, b[1]], 0.05, [0, 1, 0], STAHL);
		if (S.br >= 1) for (const y of [0.55, 1.0, 1.45]) n.band([a[0], y, a[1]], [b[0], y, b[1]], 0.025, [0, 1, 0], mul(STAHL, 0.9));   // Spanndrähte des Maschenzauns
		sp.push([a[0], a[1], b[0], b[1], 0.05, 2.0]);
	}
	n.kasten(0, 0.02, 0, rf + 0.4, 0.02, rf + 0.4, 0, C3('#8f9088'));                         // Schotter-Fläche im Zaun
	return sp;
}

// Stahlgitter: vier Eckstiele, Querriegel, Kreuzstreben; Breite d0 → d1 (m), Höhe h
function gitter(n, h, d0, d1, S, y0 = 0, col = STAHL, dreibein = false) {
	const ab = d0 / Math.max(h, 1), sek = Math.max(S.br >= 2 ? 6 : 4, Math.min(S.br >= 2 ? 20 : 9, Math.round(h / Math.max(2.2, d0 * 1.05)))), rl = Math.max(0.04, d0 * 0.03), rs = S.br >= 3 ? 5 : 4;
	const halb = y => lerp(d0, d1, (y - y0) / (h - y0)) / 2, ecken = y => { const a = halb(y); return dreibein ? [[a * 1.15, 0], [-a * 0.575, a], [-a * 0.575, -a]] : [[-a, -a], [a, -a], [a, a], [-a, a]]; };
	const m = dreibein ? 3 : 4;
	for (let i = 0; i < sek; i++) {
		const ya = y0 + (h - y0) * i / sek, yb = y0 + (h - y0) * (i + 1) / sek, ea = ecken(ya), eb = ecken(yb);
		for (let k = 0; k < m; k++) {
			const A = [ea[k][0], ya, ea[k][1]], B = [eb[k][0], yb, eb[k][1]], A2 = [ea[(k + 1) % m][0], ya, ea[(k + 1) % m][1]], B2 = [eb[(k + 1) % m][0], yb, eb[(k + 1) % m][1]];
			n.rohr(A, B, rl, rl * (1 - 0.15 * ab), rs, col);                            // Eckstiel
			if (S.br >= 1 || i % 2 === 0) n.rohr(B, B2, rl * 0.6, rl * 0.6, 3, col);                                     // Querriegel
			if (S.br >= 1) { if (i % 2 === 0 || S.br >= 2) n.rohr(A, B2, rl * 0.5, rl * 0.5, 3, col); if (S.br >= 3) n.rohr(A2, B, rl * 0.5, rl * 0.5, 3, col); }
		}
	}
	return ecken;
}

// ---------- die Arten ----------
// Rückgabe: { sperren: [[ax, az, bx, bz, r, top]], licht: höhe | 0 }
const BAU = {
	// 0 Schleuderbetonmast: konischer Schaft aus Segmenten mit Stoßfugen, Bühne(n) oben mit Sektorantennen und Schüsseln, Kabelleiter, Technikschrank + Zaun
	0(n, e, S) {
		const { h, d0, d1, id } = e, rs = Math.max(8, S.rs), ysp = h * 0.94, seg = Math.max(3, Math.round(h / 3.6)), r0 = d0 / 2, r1 = d1 / 2, rr = y => lerp(r0, r1, y / h);
		const tint = BETON.map(v => v * (0.97 + hash(id) * 0.08)), fuge = mul(BETON, 0.8);
		for (let i = 0; i < seg; i++) {
			const ya = ysp * i / seg, yb = ysp * (i + 1) / seg, t = 0.95 + 0.07 * hash(id + i); n.säule(0, ya, 0, yb, rr(ya), rr(yb), rs, mul(tint, t), i === seg - 1 ? 2 : 0);
			if (i && S.br >= 1) n.säule(0, ya - 0.04, 0, ya + 0.04, rr(ya) + 0.015, rr(ya) + 0.015, rs, fuge);
		}
		n.säule(0, 0, 0, 0.55, r0 * 1.12, r0 * 1.08, rs, mul(BETON, 0.78));              // Fundamentkopf
		n.säule(0, ysp, 0, h, rr(ysp) * 0.45, 0.07, Math.max(6, rs / 2), STAHL, 2);        // Antennenträgerrohr an der Spitze
		bühne(n, ysp - 0.1, Math.max(1.0, rr(ysp) + 0.55), id, S, 0, S.br >= 1 ? 2 : 1);
		if (h > 26) bühne(n, h * 0.82, Math.max(0.9, rr(h * 0.82) + 0.5), id, S, 1, 3);
		const ang = hash(id + 'k') * 6.283, c = Math.cos(ang), s = Math.sin(ang);          // Kabelleiter am Schaft
		n.band([c * (r0 + 0.1), 0.3, s * (r0 + 0.1)], [c * (r1 + 0.1 + (r0 - r1) * 0.03), ysp, s * (r1 + 0.1 + (r0 - r1) * 0.03)], 0.3, [-s, 0, c], DUNKEL);
		n.rohr([0, h + 3.0, 0], [0, h + 3.1, 0], 0.012, 0.012, 3, ROT);
		const sp = technik(n, id, S, 4.2, e.ohneZaun); sp.unshift([0, 0, 0, 0, r0 * 1.12, 6]);
		return { sperren: sp, licht: h >= 90 ? h + 1 : 0 };
	},
	// 1 Stahlgittermast (Funk): Fachwerk mit 4 Eckstielen, oben Bühne mit Antennen; Fuß breit, nach oben schlanker, Technikschrank + Zaun
	1(n, e, S) {
		const { h, d0, d1, id } = e, hg = h * 0.97, dr = (hash(id + 'dr') < 0.12);
		gitter(n, hg, d0, d1, S, 0, mul(STAHL, 0.93 + 0.1 * hash(id)), dr);
		n.säule(0, hg, 0, h + 0.5, 0.12, 0.05, 6, STAHL, 2);
		bühne(n, hg - 0.3, Math.max(0.9, d1 / 2 + 0.7), id, S, 0, S.br >= 1 ? 2 : 1);
		if (h > 24) bühne(n, h * 0.8, Math.max(0.9, lerp(d0, d1, 0.8) / 2 + 0.6), id, S, 1, 2);
		const a = d0 / 2; for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) n.kasten(sx * a, 0.25, sz * a, 0.35, 0.25, 0.35, 0, mul(BETON, 0.8));   // Fundamentköpfe
		const sp = technik(n, id, S, Math.max(4.2, a + 2.2), e.ohneZaun);
		sp.unshift([-a, -a, a, a, 0.3, 4], [-a, a, a, -a, 0.3, 4]);
		return { sperren: sp, licht: h >= 90 ? h + 1 : 0 };
	},
	// 2 abgespannter Mast: dünnes Rohr oder Dreikant-Gitter, drei Abspann-Ebenen mit je drei Seilen zu Erdankern; schlanke Antenne oben
	2(n, e, S) {
		const { h, d0, id } = e, rs = Math.max(6, S.rs / 2), r = Math.max(0.15, d0 / 2), sp = [];
		const lat = d0 >= 0.55 && hash(id) < 0.6;
		if (lat) gitter(n, h, Math.max(0.5, d0), Math.max(0.5, d0), S, 0, STAHL, true); else n.säule(0, 0, 0, h, r, r * 0.8, rs, STAHL, 2);
		const ebenen = h > 45 ? [0.35, 0.62, 0.88] : [0.45, 0.8], a0 = hash(id + 'g') * 6.283;
		for (const f of ebenen) for (let k = 0; k < 3; k++) {
			const w = a0 + k * 2.0944, R = h * 0.62, c = Math.cos(w), s = Math.sin(w);
			n.band([0, h * f, 0], [c * R, 0.2, s * R], 0.04, [0, 1, 0], mul(STAHL, 0.8));   // Spannseil
			n.band([0, h * f, 0], [c * R, 0.2, s * R], 0.04, [-s, 0, c], mul(STAHL, 0.8));
			n.kasten(c * R, 0.2, s * R, 0.3, 0.2, 0.3, 0, BETON);                            // Betonanker
			if (f === ebenen[0]) sp.push([c * R, s * R, c * R, s * R, 0.35, 0.4]);
		}
		bühne(n, h * 0.9, 0.7, id, S, 0, 1);
		n.säule(0, h, 0, h + 3.5, 0.03, 0.015, 4, STAHL, 2);
		sp.push([0, 0, 0, 0, Math.max(0.3, r), 8]);
		const t = technik(n, id, S, 3.4, e.ohneZaun); return { sperren: sp.concat(t), licht: h >= 90 ? h + 3 : 0 };
	},
	// 3 Sendeturm (Beton): Schaft mit Fensterbändern, Korb mit Plattformen und Technikgeschoss, darüber Stahlantennenmast; rot-weiße Ringe oben
	3(n, e, S) {
		const { h, d0, d1, id } = e, rs = Math.max(10, S.rs), r0 = d0 / 2, r1 = d1 / 2, hs = h * 0.74, rr = y => lerp(r0, r1, y / hs), seg = Math.max(4, Math.round(hs / 6));
		for (let i = 0; i < seg; i++) { const ya = hs * i / seg, yb = hs * (i + 1) / seg; n.säule(0, ya, 0, yb, rr(ya), rr(yb), rs, mul(BETON_HELL, 0.94 + 0.08 * hash(id + i)), 0); }
		const ya = hs * 0.78; if (S.br >= 1) for (let k = 0; k < 4; k++) n.säule(0, hs * (0.25 + k * 0.17), 0, hs * (0.25 + k * 0.17) + 0.8, rr(hs * 0.3) + 0.02, rr(hs * 0.3) + 0.02, rs, DUNKEL);   // Fensterbänder
		const rk = Math.max(r1 * 2.6, 2.6), yk = hs;                                       // Korb: Kegel nach außen, Technikgeschoss, Kegel nach oben
		n.säule(0, yk - 3.2, 0, yk - 0.1, r1, rk, rs, BETON_HELL, 0);
		n.säule(0, yk - 0.1, 0, yk + 3.2, rk, rk, rs, mul(BETON_HELL, 0.97), 0);
		n.säule(0, yk + 1.0, 0, yk + 2.0, rk + 0.02, rk + 0.02, rs, DUNKEL);                // Fensterband Korb
		n.säule(0, yk + 3.2, 0, yk + 4.6, rk, r1 * 0.8, rs, BETON_HELL, 2);
		bühne(n, yk + 4.6, r1 * 0.8 + 0.6, id, S, 0, 3);
		const hm = h - (yk + 4.6), mh = hm; n.säule(0, yk + 4.6, 0, h, 0.9, 0.18, 8, STAHL, 2);
		if (S.br >= 1) for (let k = 0; k < 5; k++) { const y0 = yk + 4.6 + mh * (0.2 + k * 0.16), ye = Math.min(h, y0 + mh * 0.08); n.säule(0, y0, 0, ye, lerp(0.9, 0.18, (y0 - yk - 4.6) / mh) + 0.01, lerp(0.9, 0.18, (ye - yk - 4.6) / mh) + 0.01, 8, k % 2 ? WEISS : ROT); }
		bühne(n, yk + 4.6 + mh * 0.55, 1.0, id, S, 1, 2);
		n.säule(0, 0, 0, 0.9, r0 * 1.08, r0 * 1.05, rs, mul(BETON, 0.8));
		n.kasten(r0 + 0.9, 1.1, 0, 0.9, 1.1, 1.4, 0, C3('#8d8f89'));                         // Eingangsbau
		const sp = technik(n, id, S, Math.max(5, r0 + 3), e.ohneZaun); sp.unshift([0, 0, 0, 0, r0 * 1.08, 8], [r0 + 0.9, 0, r0 + 0.9, 0, 1.3, 2.4]);
		return { sperren: sp, licht: h >= 60 ? h + 0.2 : 0 };
	},
	// 4 Schornstein gemauert: Kegelstumpf aus Ziegelsegmenten, helle Ringbänder oben, Kopflippe, Steigeisen, Blitzableiter, Sockel
	4(n, e, S) {
		const { h, d0, d1, id } = e, rs = Math.max(10, S.rs + 2), r0 = d0 / 2, r1 = d1 / 2, rr = y => lerp(r0, r1, y / h), hk = hash(id), seg = Math.max(4, Math.round(h / 2.2));
		const farbe = e.farbe ? C3('#' + e.farbe) : ZIEGEL[Math.floor(hk * ZIEGEL.length)];
		const sock = Math.min(3.2, h * 0.08);
		n.säule(0, 0, 0, sock, r0 * 1.22, r0 * 1.1, rs, mul(farbe, 0.82), 2);
		for (let i = 0; i < seg; i++) {
			const ya = h * 0.985 * i / seg, yb = h * 0.985 * (i + 1) / seg, t = 0.9 + 0.2 * hash(id + 's' + i), rußig = i > seg - 3 ? 0.78 : 1;
			n.säule(0, Math.max(ya, sock * 0.9), 0, yb, rr(Math.max(ya, sock * 0.9)), rr(yb), rs, mul(farbe, t * rußig));
		}
		const ring = (y0, y1) => n.säule(0, y0, 0, y1, rr(y0) + 0.05, rr(y1) + 0.05, rs, mul(farbe, 1.35));
		if (h >= 90) { for (let k = 0; k < 5; k++) { const y0 = h * (0.72 + k * 0.056), y1 = Math.min(h * 0.985, y0 + h * 0.056); n.säule(0, y0, 0, y1, rr(y0) + 0.04, rr(y1) + 0.04, rs, k % 2 ? WEISS : ROT); } }   // Tageskennzeichnung: rot-weiße Ringe (Luftfahrthindernis)
		else { const nr = h > 40 ? 3 : h > 25 ? 2 : 1; for (let k = 0; k < nr; k++) ring(h * (0.76 + k * 0.05), h * (0.76 + k * 0.05) + Math.max(0.35, h * 0.012)); }
		n.säule(0, h * 0.985, 0, h, rr(h) + 0.26, rr(h) + 0.18, rs, mul(farbe, 1.12), 1);   // Kopflippe
		n.säule(0, h * 0.985, 0, h + 0.01, rr(h) - 0.02, rr(h) - 0.02, rs, DUNKEL, 2);       // Öffnung (dunkel)
		n.rohr([0, h, 0], [0, h + Math.min(4, h * 0.1), 0], 0.015, 0.01, 3, STAHL);            // Blitzableiter
		const w = hk * 6.283, c = Math.cos(w), s = Math.sin(w);                                // Steigeisen: Holme + Sprossen
		for (const q of [-0.18, 0.18]) n.band([c * (r0 + 0.04) - s * q, 2, s * (r0 + 0.04) + c * q], [c * (rr(h * 0.96) + 0.04) - s * q, h * 0.96, s * (rr(h * 0.96) + 0.04) + c * q], 0.03, [c, 0, s], DUNKEL);
		const nst = S.br >= 1 ? Math.floor(h / 0.9) : Math.floor(h / 3); for (let i = 0; i < nst; i++) { const y = 2 + (h * 0.95 - 2) * i / nst, r = rr(y) + 0.05; n.band([c * r - s * 0.18, y, s * r + c * 0.18], [c * r + s * 0.18, y, s * r - c * 0.18], 0.025, [c, 0, s], DUNKEL); }
		return { sperren: [[0, 0, 0, 0, r0 * 1.15, h]], licht: h >= 90 ? h + 1 : 0 };
	},
	// 5 Schornstein Stahl: Rohr mit Rohrbund (Flanschringe), Steigleiter mit Rückenschutz, Haube, leichte Abspannung bei dünnen Rohren
	5(n, e, S) {
		const { h, d0, id } = e, rs = Math.max(8, S.rs), r = Math.max(0.25, d0 / 2), hk = hash(id), farbe = e.farbe ? C3('#' + e.farbe) : mul(C3('#a2a8ab'), 0.9 + 0.15 * hk), seg = Math.max(2, Math.round(h / 5));
		for (let i = 0; i < seg; i++) {
			const ya = h * i / seg, yb = h * (i + 1) / seg; n.säule(0, ya, 0, yb, r, r, rs, mul(farbe, 0.95 + 0.1 * hash(id + i)));
			if (i) n.säule(0, ya - 0.1, 0, ya + 0.1, r + 0.06, r + 0.06, rs, mul(farbe, 0.8));
		}
		n.säule(0, h - 0.3, 0, h, r * 1.05, r * 1.18, rs, mul(farbe, 0.7), 1);                    // Haube / Rußkante
		n.säule(0, 0, 0, 0.5, r * 1.5, r * 1.3, rs, mul(BETON, 0.85), 2);                        // Betonfuß
		const w = hk * 6.283, c = Math.cos(w), s = Math.sin(w), rl = r + 0.28;
		for (const q of [-0.2, 0.2]) n.band([c * rl - s * q, 1.8, s * rl + c * q], [c * rl - s * q, h - 0.5, s * rl + c * q], 0.04, [c, 0, s], DUNKEL);
		const nst = S.br >= 1 ? Math.floor(h / 0.8) : Math.floor(h / 3); for (let i = 0; i < nst; i++) { const y = 2 + (h - 2.8) * i / nst; n.band([c * rl - s * 0.2, y, s * rl + c * 0.2], [c * rl + s * 0.2, y, s * rl - c * 0.2], 0.03, [c, 0, s], DUNKEL); }
		for (let k = 0; k < Math.floor(h / 6); k++) { const y = 4 + k * 6; n.band([c * (r + 0.01), y, s * (r + 0.01)], [c * rl, y, s * rl], 0.04, [-s, 0, c], DUNKEL); }   // Konsolen der Leiter
		if (r < 0.5 && h > 12) for (let k = 0; k < 3; k++) { const a = hash(id + 'a') * 6.283 + k * 2.0944, R = h * 0.4; n.band([0, h * 0.7, 0], [Math.cos(a) * R, 0.1, Math.sin(a) * R], 0.03, [0, 1, 0], DUNKEL); }
		return { sperren: [[0, 0, 0, 0, r * 1.2, h]], licht: h >= 90 ? h + 0.5 : 0 };
	},
	// 6 Rundsilo (Stahl-Wellblech): Wellblechmantel (Rippen), Ringsicken, Kegeldach mit Lüfter, Steigleiter mit Rückenschutz, Füllrohr, Betonring
	6(n, e, S, ctx) {
		const { h, d0, id } = e, rs = Math.max(S.rs + 4, 10), r = d0 / 2, hk = hash(id), tint = 0.95 + 0.1 * hk, mantel = mul(ZINK, tint), hd = r * 0.42, hz = h - hd, fuß = 0.7;
		n.säule(0, 0, 0, fuß, r + 0.15, r + 0.12, rs, mul(BETON, 0.85));
		const gz = Math.max(3, Math.round(hz / 1.2));
		for (let i = 0; i < gz; i++) {
			const ya = fuß + (hz - fuß) * i / gz, yb = fuß + (hz - fuß) * (i + 1) / gz;
			n.säule(0, ya, 0, yb, r, r, rs, mul(mantel, i % 2 ? 0.97 : 1));
			if (i) n.säule(0, ya - 0.04, 0, ya + 0.04, r + 0.05, r + 0.05, rs, mul(mantel, 0.82));       // Ringsicke
		}
		if (S.br >= 2) for (let k = 0; k < Math.max(18, rs * 2); k++) {                                     // Wellen: senkrechte Rippen
			const w = k / Math.max(18, rs * 2) * 6.283, c = Math.cos(w), s = Math.sin(w); n.band([c * (r + 0.03), fuß, s * (r + 0.03)], [c * (r + 0.03), hz, s * (r + 0.03)], 0.06, [c, 0, s], mul(mantel, 0.88));
		}
		n.säule(0, hz, 0, h, r + 0.12, r * 0.12, rs, mul(C3('#b7bcbe'), tint), 3);                          // Kegeldach (Traufe leicht überstehend)
		n.säule(0, hz, 0, hz + 0.12, r + 0.14, r + 0.14, rs, mul(mantel, 0.8));
		n.säule(0, h - 0.1, 0, h + 0.55, r * 0.14, r * 0.1, 8, STAHL); n.säule(0, h + 0.55, 0, h + 0.8, r * 0.2, 0.01, 8, STAHL, 3);   // Lüfterhaube
		const w = hk * 6.283 + 1, c = Math.cos(w), s = Math.sin(w);
		for (const q of [-0.2, 0.2]) n.band([c * (r + 0.1) - s * q, fuß, s * (r + 0.1) + c * q], [c * (r + 0.1) - s * q, hz + 0.1, s * (r + 0.1) + c * q], 0.04, [c, 0, s], DUNKEL);
		const nst = S.br >= 1 ? Math.floor(hz / 0.7) : Math.floor(hz / 2.5); for (let i = 0; i < nst; i++) { const y = 0.8 + (hz - 1) * i / nst; n.band([c * (r + 0.1) - s * 0.2, y, s * (r + 0.1) + c * 0.2], [c * (r + 0.1) + s * 0.2, y, s * (r + 0.1) - c * 0.2], 0.025, [c, 0, s], DUNKEL); }
		const w2 = w + 2.2, c2 = Math.cos(w2), s2 = Math.sin(w2);                                           // Füllrohr (Steigleitung) mit Krümmer
		n.rohr([c2 * (r + 0.28), 0.2, s2 * (r + 0.28)], [c2 * (r + 0.28), hz + 0.6, s2 * (r + 0.28)], 0.1, 0.1, 6, mul(STAHL, 0.85));
		n.rohr([c2 * (r + 0.28), hz + 0.6, s2 * (r + 0.28)], [c2 * (r * 0.3), h - 0.8, s2 * (r * 0.3)], 0.1, 0.1, 6, mul(STAHL, 0.85));
		n.kasten(-c2 * (r + 0.55), 0.55, -s2 * (r + 0.55), 0.4, 0.55, 0.4, -w2, C3('#8b9093'));            // Auslauf/Schieber unten
		if (ctx?.gruppe) gruppeBau(n, e, ctx, S);
		return { sperren: [[0, 0, 0, 0, r + 0.15, h]], licht: 0 };
	},
	// 7 Betonsilo: glatter Betonzylinder mit senkrechten Schalungsfugen, Kopfhaus mit Fenstern, flaches Kegeldach, Förderband zum Nachbarn
	7(n, e, S, ctx) {
		const { h, d0, id } = e, rs = Math.max(S.rs + 4, 10), r = d0 / 2, hk = hash(id), tint = 0.93 + 0.12 * hk, farbe = mul(e.farbe ? C3('#' + e.farbe) : C3('#b5b1a7'), tint);
		const hz = h - Math.min(4.5, h * 0.2), seg = Math.max(3, Math.round(hz / 2.4));
		n.säule(0, 0, 0, 0.8, r + 0.12, r + 0.1, rs, mul(farbe, 0.8));
		for (let i = 0; i < seg; i++) { const ya = 0.8 + (hz - 0.8) * i / seg, yb = 0.8 + (hz - 0.8) * (i + 1) / seg; n.säule(0, ya, 0, yb, r, r, rs, mul(farbe, 0.95 + 0.1 * hash(id + i))); if (i && S.br >= 1) n.säule(0, ya - 0.03, 0, ya + 0.03, r + 0.03, r + 0.03, rs, mul(farbe, 0.8)); }
		if (S.br >= 2) for (let k = 0; k < 12; k++) { const w = k / 12 * 6.283, c = Math.cos(w), s = Math.sin(w); n.band([c * (r + 0.02), 0.8, s * (r + 0.02)], [c * (r + 0.02), hz, s * (r + 0.02)], 0.04, [c, 0, s], mul(farbe, 0.82)); }
		n.säule(0, hz, 0, h - 0.3, r * 0.99, r * 0.9, rs, mul(farbe, 1.05));
		n.säule(0, h - 0.3, 0, h, r * 0.92, r * 0.55, rs, mul(C3('#8d8f8b'), tint), 2);
		const ka = r * 0.55;                                                                                  // Kopfhaus
		n.kasten(0, h + 1.4, 0, ka, 1.4, ka, 0, mul(farbe, 0.98)); n.kasten(0, h + 2.9, 0, ka + 0.15, 0.1, ka + 0.15, 0, mul(C3('#7d807c'), 1));
		if (S.br >= 1) for (const sg of [-1, 1]) n.kasten(sg * (ka + 0.02), h + 1.5, 0, 0.03, 0.4, ka * 0.5, 0, DUNKEL);
		const w = hk * 6.283, c = Math.cos(w), s = Math.sin(w);
		for (const q of [-0.2, 0.2]) n.band([c * (r + 0.08) - s * q, 0.8, s * (r + 0.08) + c * q], [c * (r + 0.08) - s * q, h - 0.4, s * (r + 0.08) + c * q], 0.04, [c, 0, s], DUNKEL);
		const nst = Math.floor(h / (S.br >= 1 ? 0.8 : 3)); for (let i = 0; i < nst; i++) { const y = 1 + (h - 1.5) * i / nst; n.band([c * (r + 0.08) - s * 0.2, y, s * (r + 0.08) + c * 0.2], [c * (r + 0.08) + s * 0.2, y, s * (r + 0.08) - c * 0.2], 0.025, [c, 0, s], DUNKEL); }
		if (ctx?.gruppe) gruppeBau(n, e, ctx, S);
		return { sperren: [[0, 0, 0, 0, r + 0.12, h]], licht: 0 };
	},
	// 8 Behälter / Futtersilo: kleiner Betonring-Hochsilo (Ringfugen, Steigleiter, Haube) oder Tank mit gewölbtem Dach, Wendeltreppe und Rohrleitung
	8(n, e, S) {
		const { h, d0, id } = e, rs = Math.max(S.rs + 2, 10), r = d0 / 2, hk = hash(id), tank = d0 >= 4.6;
		const farbe = mul(e.farbe ? C3('#' + e.farbe) : tank ? C3('#c3c7c4') : C3('#b4b0a5'), 0.94 + 0.12 * hk), dh = tank ? Math.min(r * 0.35, 2.2) : r * 0.5, hz = h - dh;
		n.säule(0, 0, 0, 0.5, r + 0.1, r + 0.08, rs, mul(BETON, 0.8));
		const ring = tank ? 1.5 : 1.0, gz = Math.max(3, Math.round(hz / ring));
		for (let i = 0; i < gz; i++) { const ya = 0.5 + (hz - 0.5) * i / gz, yb = 0.5 + (hz - 0.5) * (i + 1) / gz; n.säule(0, ya, 0, yb, r, r, rs, mul(farbe, 0.96 + 0.08 * hash(id + i))); if (i && S.br >= 1) n.säule(0, ya - 0.02, 0, ya + 0.02, r + 0.025, r + 0.025, rs, mul(farbe, 0.78)); }
		if (tank) { n.säule(0, hz, 0, hz + 0.25, r + 0.08, r + 0.08, rs, mul(farbe, 0.85)); n.säule(0, hz + 0.25, 0, h, r + 0.04, r * 0.12, rs, mul(C3('#9fa4a1'), 0.9 + 0.2 * hk), 3); }
		else n.säule(0, hz, 0, h, r + 0.04, r * 0.15, rs, mul(C3('#8f9490'), 1), 3);
		n.säule(0, h - 0.05, 0, h + 0.35, r * 0.13, r * 0.1, 6, STAHL, 2);
		const w = hk * 6.283, c = Math.cos(w), s = Math.sin(w);
		if (!tank) {
			for (const q of [-0.2, 0.2]) n.band([c * (r + 0.08) - s * q, 0.5, s * (r + 0.08) + c * q], [c * (r + 0.08) - s * q, hz, s * (r + 0.08) + c * q], 0.04, [c, 0, s], DUNKEL);
			const nst = Math.floor(hz / (S.br >= 1 ? 0.7 : 2.5)); for (let i = 0; i < nst; i++) { const y = 0.7 + (hz - 0.9) * i / nst; n.band([c * (r + 0.08) - s * 0.2, y, s * (r + 0.08) + c * 0.2], [c * (r + 0.08) + s * 0.2, y, s * (r + 0.08) - c * 0.2], 0.025, [c, 0, s], DUNKEL); }
			n.kasten(-c * (r + 0.7), 0.8, -s * (r + 0.7), 0.55, 0.8, 0.45, -w, C3('#6f7371'));                  // Entnahmefräse unten (Schieber)
		} else {
			const umg = Math.max(8, Math.round(hz / 0.7)); let pa = [c * (r + 0.55), 0.5, s * (r + 0.55)];         // Wendeltreppe: Wangen als Bänder, Stufen angedeutet
			for (let i = 1; i <= umg; i++) {
				const t = i / umg, ang = w + t * Math.PI * 1.2, pb = [Math.cos(ang) * (r + 0.55), 0.5 + (hz - 0.2) * t, Math.sin(ang) * (r + 0.55)];
				n.band(pa, pb, 0.85, [0, 1, 0], mul(STAHL_DUNKEL, 1.2)); n.band([pa[0], pa[1] + 1, pa[2]], [pb[0], pb[1] + 1, pb[2]], 0.04, [0, 1, 0], STAHL); pa = pb;
			}
			n.rohr([-c * (r + 0.3), 0.3, -s * (r + 0.3)], [-c * (r + 0.3), hz * 0.9, -s * (r + 0.3)], 0.12, 0.12, 6, mul(STAHL, 0.8));                 // Fallrohr
			n.kasten(-c * (r + 1.0), 0.5, -s * (r + 1.0), 0.8, 0.5, 0.6, -w, C3('#80858a'));                      // Pumpenhaus
		}
		return { sperren: [[0, 0, 0, 0, r + 0.1, h]], licht: 0 };
	},
	// 9 Wasserturm: Schaft (Beton/Ziegel), Kegel zum Behälter, zylindrischer Behälter mit Umgang, Haubendach, Eingang und Fenster
	9(n, e, S) {
		const { h, d0, id } = e, rs = Math.max(S.rs + 2, 10), r = d0 / 2, hk = hash(id), farbe = e.farbe ? C3('#' + e.farbe) : mul(C3('#bdb3a2'), 0.95 + 0.1 * hk), bh = h * 0.28, hs = h - bh - h * 0.1, rb = r * 1.7;
		const seg = Math.max(3, Math.round(hs / 4)); for (let i = 0; i < seg; i++) n.säule(0, hs * i / seg, 0, hs * (i + 1) / seg, r, r, rs, mul(farbe, 0.95 + 0.08 * hash(id + i)));
		for (let k = 0; k < 4; k++) n.kasten(Math.cos(k * 1.57) * r, hs * (0.3 + 0.16 * k), Math.sin(k * 1.57) * r, 0.25, 0.7, 0.25, -k * 1.57, DUNKEL);   // Fensterschlitze
		n.säule(0, hs, 0, hs + h * 0.07, r, rb, rs, mul(farbe, 0.9));
		n.säule(0, hs + h * 0.07, 0, hs + h * 0.07 + bh * 0.7, rb, rb, rs, mul(farbe, 1.02));
		n.säule(0, hs + h * 0.07 + bh * 0.7, 0, hs + h * 0.07 + bh * 0.76, rb + 0.5, rb + 0.5, rs, mul(farbe, 0.75), 1);   // Umgang
		n.säule(0, hs + h * 0.07 + bh * 0.76, 0, h, rb * 0.95, 0.15, rs, mul(C3('#7a4a3c'), 0.9 + 0.15 * hk), 3);
		n.kasten(r + 0.6, 1.4, 0, 0.7, 1.4, 1.2, 0, mul(farbe, 0.9));
		return { sperren: [[0, 0, 0, 0, r * 1.05, hs], [r + 0.6, 0, r + 0.6, 0, 1.3, 3]], licht: 0 };
	},
	// 10 Aussichtsturm / Warte (Steinbau): Lagenmauerwerk mit Fugen und Schießscharten-Fenstern, Sockel, Tür; Abschluss je nach Turm (Harlyturm: Holzgeschosse + Schieferhaube,
	// Bismarckturm: Plattform mit Zinnen und Feuerschale, Heiketalwarte: Glaspavillon, sonst Zinnenkranz). Nach Beschreibungen (Wikipedia/Betreiber), Farben geschätzt.
	10(n, e, S) {
		const { h, d0, d1, id } = e, nm = (e.name || '').toLowerCase(), rund = !!e.rund, hk = hash(id), rs = Math.max(S.rs, 10);
		const stil = nm.includes('harly') ? 'harly' : nm.includes('bismarck') ? 'bismarck' : nm.includes('heiketal') ? 'warte' : 'zinnen';
		const basis = stil === 'harly' ? C3('#a8977c') : stil === 'bismarck' ? C3('#a9a69f') : stil === 'warte' ? C3('#b9ae96') : C3('#ab9f8a');
		const hs = stil === 'harly' ? h * 0.46 : stil === 'warte' ? h * 0.82 : h * 0.88, w0 = Math.max(d0, 3.2), w1 = Math.max(Math.min(d1, w0), 2.8), W = y => lerp(w0, w1, y / hs);
		const lagen = Math.max(6, Math.round(hs / 0.75)), sp = [];
		const block = (y0, y1, w, col) => rund ? n.säule(0, y0, 0, y1, w / 2, W(y1) / 2 * (w / W(y0)), rs, col) : n.kasten(0, (y0 + y1) / 2, 0, w / 2, (y1 - y0) / 2, w / 2, 0, col);
		block(0, 0.8, w0 + 0.3, mul(basis, 0.78));                                                         // Sockel
		for (let i = 0; i < lagen; i++) {
			const y0 = 0.8 + (hs - 0.8) * i / lagen, y1 = 0.8 + (hs - 0.8) * (i + 1) / lagen, t = 0.9 + 0.2 * hash(id + 'l' + i);
			block(y0, y1, W(y0), mul(basis, t));
			if (S.br >= 1 && i) block(y0 - 0.02, y0 + 0.02, W(y0) + 0.03, mul(basis, 0.7));                // Lagenfuge
		}
		for (let k = 0; k < (rund ? 6 : 4); k++) {                                                          // Fensterschlitze auf drei Höhen, Tür vorn
			const w = rund ? k / 6 * 6.283 : k * 1.5708, c = Math.cos(w), s = Math.sin(w);
			for (const f of [0.3, 0.55, 0.78]) { const y = 0.8 + (hs - 0.8) * f, r = (rund ? W(y) / 2 : W(y) / 2) + 0.02; if (rund) n.kasten(c * r, y, s * r, 0.05, 0.45, 0.2, -w + 1.5708, DUNKEL); else n.kasten(c * r, y, s * r, k % 2 ? 0.05 : 0.2, 0.45, k % 2 ? 0.2 : 0.05, 0, DUNKEL); }
		}
		n.kasten(0, 1.3, w0 / 2 + 0.03, 0.55, 1.0, 0.04, 0, mul(C3('#4a3a2c'), 1));                         // Tür (Holz)
		const topW = W(hs), Y = hs;
		const plattform = (w, hh) => { if (rund) n.säule(0, Y - 0.1, 0, Y + hh, w / 2 + 0.3, w / 2 + 0.3, rs, mul(basis, 0.85), 1); else n.kasten(0, Y + (hh - 0.1) / 2, 0, w / 2 + 0.3, (hh + 0.1) / 2, w / 2 + 0.3, 0, mul(basis, 0.85)); };
		const zinnen = (w, hh) => { const nz = Math.max(8, Math.round(Math.PI * w / 1.1)); for (let k = 0; k < nz; k++) { if (k % 2) continue; const t = k / nz * 6.283, c = Math.cos(t), s = Math.sin(t), r = w / 2 + 0.15; if (rund) n.kasten(c * r, Y + hh + 0.35, s * r, 0.3, 0.35, 0.3, -t, mul(basis, 0.92)); else { const u = (k / nz * 4) % 1, side = Math.floor(k / nz * 4), q = (u - 0.5) * (w + 0.5); const px = side === 0 ? q : side === 1 ? w / 2 + 0.15 : side === 2 ? -q : -w / 2 - 0.15, pz = side === 0 ? -w / 2 - 0.15 : side === 1 ? q : side === 2 ? w / 2 + 0.15 : -q; n.kasten(px, Y + hh + 0.35, pz, 0.3, 0.35, 0.3, 0, mul(basis, 0.92)); } } };
		if (stil === 'harly') {                                                                              // Holzgeschosse (Oberharzer Verschalung) + Schieferhaube
			const hh = h - hs, wo = topW * 0.94, holz = mul(C3('#6d4c35'), 0.95 + 0.1 * hk);
			plattform(topW, 0.2);
			const bh = hh * 0.62; for (const [y0, y1, f] of [[Y + 0.1, Y + 0.1 + bh / 2, 1], [Y + 0.1 + bh / 2, Y + 0.1 + bh, 0.96]]) { if (rund) n.säule(0, y0, 0, y1, wo / 2 * f, wo / 2 * f, rs, mul(holz, f)); else n.kasten(0, (y0 + y1) / 2, 0, wo / 2 * f, (y1 - y0) / 2, wo / 2 * f, 0, mul(holz, f)); }
			for (let k = 0; k < 4; k++) { const w = k * 1.5708, c = Math.cos(w), s = Math.sin(w); n.kasten(c * (wo / 2 + 0.02), Y + 0.1 + bh * 0.5, s * (wo / 2 + 0.02), k % 2 ? 0.03 : 0.5, 0.45, k % 2 ? 0.5 : 0.03, 0, C3('#33414a')); }
			n.säule(0, Y + 0.1 + bh, 0, h, wo / 2 * 1.12, 0.12, rund ? rs : 4, mul(C3('#4a4f56'), 1), 3, 0.5);
			n.rohr([0, h, 0], [0, h + 1.5, 0], 0.03, 0.02, 4, STAHL);
		} else if (stil === 'warte') {                                                                       // Glaspavillon
			plattform(topW, 0.25); const gh = 2.5, gw = topW * 0.9;
			n.kasten(0, Y + 0.25 + gh / 2, 0, gw / 2, gh / 2, gw / 2, 0, C3('#506a7a')); for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) n.kasten(dx * gw / 2, Y + 0.25 + gh / 2, dz * gw / 2, 0.08, gh / 2 + 0.02, 0.08, 0, mul(STAHL, 0.7));
			n.säule(0, Y + 0.25 + gh, 0, Y + 0.25 + gh + 2.0, gw * 0.78, 0.1, 4, mul(C3('#555a60'), 1), 3, 0.5);
		} else {                                                                                             // Plattform mit Zinnen (Bismarckturm: Feuerschale)
			plattform(topW, 0.3); zinnen(topW, 0.3);
			if (stil === 'bismarck') { n.säule(0, Y + 0.3, 0, Y + 1.0, 0.35, 0.3, 10, mul(basis, 0.7)); n.säule(0, Y + 1.0, 0, Y + 1.6, 0.35, 0.95, 12, DUNKEL, 3); n.säule(0, Y + 1.58, 0, Y + 1.6, 0.8, 0.8, 12, C3('#c4582c'), 2); }
			else { n.säule(0, Y + 0.3, 0, Y + 2.8, topW * 0.28, 0.1, rund ? rs : 4, mul(C3('#6b4b3a'), 1), 3, 0.5); }
		}
		if (rund) sp.push([0, 0, 0, 0, w0 / 2 + 0.05, 6]); else { const a = w0 / 2 + 0.05; sp.push([-a, -a, a, -a, 0.1, 6], [a, -a, a, a, 0.1, 6], [a, a, -a, a, 0.1, 6], [-a, a, -a, -a, 0.1, 6]); }
		return { sperren: sp, licht: 0 };
	},
	// 11 Gittermast einzeln (110/20 kV ohne Leitung in freileitung.json): Eckstiele, Querträger mit Isolatorketten
	11(n, e, S) {
		const { h, d0, id } = e, hg = h * 0.95, col = mul(C3('#8a9093'), 0.95 + 0.12 * hash(id));
		gitter(n, hg, Math.max(1.2, d0 * 0.8), Math.max(0.6, d0 * 0.25), S, 0, col);
		const arm = Math.max(2.4, h * 0.14);
		for (const f of [0.84, 0.94]) { const y = h * f, w = arm * (f > 0.9 ? 0.8 : 1);
			n.rohr([-w, y, 0], [w, y, 0], 0.06, 0.04, 4, col); n.band([-w, y, 0], [0, y + 0.8, 0], 0.05, [0, 0, 1], col); n.band([w, y, 0], [0, y + 0.8, 0], 0.05, [0, 0, 1], col);
			for (const sx of [-1, 1]) { n.rohr([sx * w, y, 0], [sx * w, y - 1.2, 0], 0.045, 0.04, 5, C3('#7da89c')); n.kasten(sx * w, y - 1.3, 0, 0.1, 0.08, 0.1, 0, DUNKEL); } }
		n.säule(0, hg, 0, h, 0.1, 0.03, 4, col, 2);
		return { sperren: [[-d0 / 2, -d0 / 2, d0 / 2, d0 / 2, 0.15, 4], [-d0 / 2, d0 / 2, d0 / 2, -d0 / 2, 0.15, 4]], licht: 0 };
	},
};

// Silo-Reihe: Laufsteg (Brücke mit Geländer) zum nächsten Nachbarn, am ersten Silo Elevatorturm (Steigturm mit Kopfhaus)
function gruppeBau(n, e, ctx, S) {
	const { nachbar, erster } = ctx.gruppe, top = e.h - 1.0, r = e.d0 / 2;
	if (nachbar && Math.hypot(nachbar.x, nachbar.z) > 1) {
		const dx = nachbar.x, dz = nachbar.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, y1 = top, y2 = nachbar.h - 1.0, a = [ux * (r * 0.9), y1, uz * (r * 0.9)], b = [dx - ux * nachbar.d0 / 2 * 0.9, y2, dz - uz * nachbar.d0 / 2 * 0.9];
		n.band(a, b, 0.9, [0, 1, 0], mul(STAHL, 0.85));
		for (const q of [-0.45, 0.45]) { const o = [-uz * q, 0, ux * q]; n.band([a[0] + o[0], a[1] + 1, a[2] + o[2]], [b[0] + o[0], b[1] + 1, b[2] + o[2]], 0.05, [0, 0, 1], STAHL); n.band([a[0] + o[0], a[1] + 0.5, a[2] + o[2]], [b[0] + o[0], b[1] + 0.5, b[2] + o[2]], 0.04, [0, 0, 1], STAHL);
			for (let k = 0; k <= Math.ceil(L / 2.5); k++) { const t = k / Math.ceil(L / 2.5); n.rohr([lerp(a[0], b[0], t) + o[0], lerp(a[1], b[1], t), lerp(a[2], b[2], t) + o[2]], [lerp(a[0], b[0], t) + o[0], lerp(a[1], b[1], t) + 1.05, lerp(a[2], b[2], t) + o[2]], 0.025, 0.025, 3, STAHL); } }
		n.kasten(a[0], a[1] + 0.05, a[2], 0.7, 0.05, 0.7, 0, STAHL);
	}
	if (erster) {                                                                                             // Elevatorturm: Gitter-/Blechschacht neben dem ersten Silo, bis über das Dach
		const ex = ctx.gruppe.ex, ez = ctx.gruppe.ez, hh = e.h + 3.5;
		n.kasten(ex, hh / 2, ez, 0.7, hh / 2, 0.7, 0, mul(C3('#a6aaa9'), 1)); n.kasten(ex, hh + 0.9, ez, 1.1, 0.9, 1.1, 0, mul(C3('#8f9593'), 1)); n.kasten(ex, hh + 1.85, ez, 1.2, 0.05, 1.2, 0, STAHL);
		if (S.br >= 1) for (let k = 0; k < Math.floor(hh / 1.2); k++) n.kasten(ex, 1.0 + k * 1.2, ez + 0.71, 0.5, 0.02, 0.01, 0, mul(DUNKEL, 1));
		n.kasten(ex, 1.0, ez, 1.0, 1.0, 1.0, 0, C3('#868b89'));                                              // Schüttgosse unten
	}
}

// ---------- Silhouetten (Fern): schlanke Formen, eine Instanz-Gruppe je Form ----------
function fernForm(g) {
	const n = new Netz();
	if (g === 0) { n.rohr([0, 0, 0], [0, 1, 0], 0.5, 0.24, 6, [1, 1, 1], 2); }                       // Mast: Kegelstumpf
	else if (g === 1) { n.rohr([0, 0, 0], [0, 1, 0], 0.5, 0.36, 10, [1, 1, 1], 2); }                 // Schornstein
	else if (g === 2) { n.rohr([0, 0, 0], [0, 0.84, 0], 0.5, 0.5, 10, [1, 1, 1], 0); n.rohr([0, 0.84, 0], [0, 1, 0], 0.5, 0.04, 10, [0.85, 0.85, 0.85], 0); }       // Silo
	else { n.rohr([0, 0, 0], [0, 0.72, 0], 0.5, 0.36, 8, [1, 1, 1], 0); n.rohr([0, 0.72, 0], [0, 0.9, 0], 0.5, 0.82, 8, [1, 1, 1], 0); n.rohr([0, 0.9, 0], [0, 1, 0], 0.82, 0.05, 8, [0.8, 0.8, 0.8], 2); }       // Turm mit Kopf
	return n.geo();
}
const FORM = [0, 0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 0];       // Art → Silhouettenform
const FERNFARBE = [BETON, STAHL, STAHL, BETON_HELL, ZIEGEL[0], C3('#a2a8ab'), ZINK, C3('#b5b1a7'), C3('#b4b0a5'), C3('#bdb3a2'), C3('#7e8b87'), STAHL];

export class Tuerme {
	constructor(welt) {
		this.welt = welt; this.bereit = false; this.t = []; this.weg = new Set(); this.ersetzt = new Set(); this.gruppe = null; this.stufe = ''; this.ort = new THREE.Vector3(1e9, 0, 1e9);
		this.sperrZ = new Map(); this.zeit = 0; this.nacht = false; this.fern = []; this.mat = null; this.bild = 0;
	}

	async lade() {
		let d;
		try { const a = await fetch(N); if (!a.ok) return; d = await a.json(); } catch (e) { console.warn('Tuerme', e); return; }
		this.weg = new Set(d.weg || []); this.ersetzt = new Set((d.ersetzt || []).map(([x, z]) => x + ',' + z));
		this.t = d.t.map(([x, z, y, art, h, d0, d1, gier, farbe, q, gr, id, name, rund, ohneZaun], i) => ({ i, x, z, y, art, h: h / 10, d0: d0 / 10, d1: d1 / 10, name, rund, ohneZaun, th: (art >= 4 && art <= 8) ? 0 : gier / 1000, farbe, q, gr, id, mesh: null, dist: 1e9, y0: y }));
		// Silo-Reihen: Mitglieder entlang der Hauptrichtung ordnen, jedes baut den Laufsteg zum Nachfolger, das erste den Elevator
		const gl = new Map(); for (const e of this.t) if (e.gr) { if (!gl.has(e.gr)) gl.set(e.gr, []); gl.get(e.gr).push(e); }
		for (const L of gl.values()) {
			const mx = L.reduce((s, e) => s + e.x, 0) / L.length, mz = L.reduce((s, e) => s + e.z, 0) / L.length;
			let sxx = 0, sxz = 0, szz = 0; for (const e of L) { sxx += (e.x - mx) ** 2; sxz += (e.x - mx) * (e.z - mz); szz += (e.z - mz) ** 2; }
			const w = 0.5 * Math.atan2(2 * sxz, sxx - szz), ax = Math.cos(w), az = Math.sin(w);
			L.sort((a, b) => ((a.x - mx) * ax + (a.z - mz) * az) - ((b.x - mx) * ax + (b.z - mz) * az));
			L.forEach((e, k) => { e.nachbar = L[k + 1] || null; e.erster = k === 0; e.ax = ax; e.az = az; });
		}
		this.baueSperren();
		const alt = this.welt.blockiert.bind(this.welt);
		this.welt.blockiert = (x, z, r = 0.35, y) => this.blockiert(x, z, r, y) || alt(x, z, r, y);
		// Details, die hier besser gebaut sind, nicht mehr zeichnen (ohne welt_details.js anzufassen)
		const det = this.welt.details;
		if (det && this.ersetzt.size && !det._ohneTuerme) { const baue = det.baue.bind(det); det._ohneTuerme = true; det.baue = (t, o) => baue(t, o.filter(q => !((q.a === 'mast' || q.a === 'gas') && this.ersetzt.has(q.x + ',' + q.z)))); }
		this.gruppe = new THREE.Group(); this.gruppe.name = 'tuerme'; this.welt.scene.add(this.gruppe);
		this.bereit = true;
	}

	// Kachel vor dem Bau: Haus-Klötze dieser Bauwerke weg (auch der Fernwelt-Backer überspringt sie: werkzeug/fern_erzeugen.py)
	bereinige(t, d) { if (this.weg.size && d.haeuser) d.haeuser = d.haeuser.filter(h => !this.weg.has(h.id)); }

	// ---------- Kollision: Schaft rund, Technikschrank, Zaun ----------
	baueSperren() {
		const ZELL = 16, zk = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096); this.zk = zk;
		const trage = s => { for (let cx = Math.floor((Math.min(s.ax, s.bx) - s.r - 1) / ZELL); cx <= Math.floor((Math.max(s.ax, s.bx) + s.r + 1) / ZELL); cx++) for (let cz = Math.floor((Math.min(s.az, s.bz) - s.r - 1) / ZELL); cz <= Math.floor((Math.max(s.az, s.bz) + s.r + 1) / ZELL); cz++) { const k = zk(cx, cz); let l = this.sperrZ.get(k); if (!l) this.sperrZ.set(k, l = []); l.push(s); } };
		for (const e of this.t) {
			const c = Math.cos(e.th), s = Math.sin(e.th); e.c = c; e.s = s;
			const r = BAU[e.art](new Netz(), { h: e.h, d0: e.d0, d1: e.d1, id: e.id, farbe: e.farbe, art: e.art, name: e.name, rund: e.rund, ohneZaun: e.ohneZaun }, { rs: 6, br: 0 }, e.gr ? { gruppe: { nachbar: null, erster: false, ex: 0, ez: 0 } } : null);
			e.sp = r.sperren; e.licht = r.licht;
			for (const [ax, az, bx, bz, rr, top] of e.sp) trage({ ax: e.x + ax * c + az * s, az: e.z - ax * s + az * c, bx: e.x + bx * c + bz * s, bz: e.z - bx * s + bz * c, r: rr, top, e });
		}
		// Elevator-Lage je Silo-Reihe (neben dem ersten Silo, quer zur Reihe)
		for (const e of this.t) if (e.gr && e.erster) e.ex = -e.ax * 0 + (-e.az) * (e.d0 / 2 + 1.6), e.ez = e.ax * (e.d0 / 2 + 1.6);
	}
	blockiert(x, z, r, y) {
		const l = this.sperrZ.get(this.zk(Math.floor(x / 16), Math.floor(z / 16))); if (!l) return null;
		const g = this.welt.hoehe(x, z);
		if (y !== undefined && y !== null && Math.abs(y - g) > 3.5) return null;
		for (const s of l) {
			const dx = s.bx - s.ax, dz = s.bz - s.az, f = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
			if (Math.hypot(x - s.ax - dx * f, z - s.az - dz * f) - s.r < r) { const top = g + Math.min(s.top, 12); return { zaun: true, top, oben: top, art: 'l', seg: { um: false }, umfahrbar: false }; }
		}
		return null;
	}

	// ---------- Stoffe ----------
	stoffe() {
		if (this.mat) return;
		const mk = (Mat, o) => { const m = new Mat(o); m.userData.geteilt = true; return m; };
		this.mat = mk(THREE.MeshLambertMaterial, { vertexColors: true, side: THREE.DoubleSide });
		this.fernMat = mk(THREE.MeshLambertMaterial, { color: 0xffffff, side: THREE.DoubleSide });
		this.fernGeo = [0, 1, 2, 3].map(fernForm); for (const g of this.fernGeo) g.userData.geteilt = true;
		// Leuchtpunkte für die rote Nachtbefeuerung
		const lp = this.t.filter(e => e.licht); this.lichtT = lp;
		const pos = new Float32Array(Math.max(1, lp.length) * 3); lp.forEach((e, k) => { pos[k * 3] = e.x; pos[k * 3 + 1] = e.y + e.licht; pos[k * 3 + 2] = e.z; });
		const bild = document.createElement('canvas'); bild.width = bild.height = 32; const c = bild.getContext('2d'), gr = c.createRadialGradient(16, 16, 0, 16, 16, 16);
		gr.addColorStop(0, 'rgba(205,58,42,1)'); gr.addColorStop(0.3, 'rgba(165,24,14,0.8)'); gr.addColorStop(1, 'rgba(140,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, 32, 32);
		const tex = new THREE.CanvasTexture(bild); tex.userData.geteilt = true;
		const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
		this.licht = new THREE.Points(geo, new THREE.PointsMaterial({ map: tex, color: 0xffffff, size: 6, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false })); this.licht.frustumCulled = false; this.licht.visible = false; this.licht.renderOrder = 5;
		this.gruppe.add(this.licht);
		// Silhouetten: eine Instanzgruppe je Form
		this.inst = this.fernGeo.map(g => { const im = new THREE.InstancedMesh(g, this.fernMat, Math.max(1, this.t.length)); im.count = 0; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.setColorAt(0, new THREE.Color(1, 1, 1)); im.instanceColor.setUsage(THREE.DynamicDrawUsage); im.castShadow = false; im.receiveShadow = false; this.gruppe.add(im); return im; });
	}

	// ---------- Detailnetz eines Bauwerks ----------
	baue(e, S) {
		const n = new Netz(), c = e.gr ? { gruppe: { nachbar: e.nachbar ? { x: e.nachbar.x - e.x, z: e.nachbar.z - e.z, h: e.nachbar.h, d0: e.nachbar.d0 } : null, erster: e.erster, ex: e.ex || 0, ez: e.ez || 0 } } : null;
		if (c?.gruppe.nachbar) { const q = c.gruppe.nachbar, ca = Math.cos(e.th), sa = Math.sin(e.th), x = q.x, z = q.z; q.x = x * ca - z * sa; q.z = x * sa + z * ca; }
		BAU[e.art](n, { h: e.h, d0: e.d0, d1: e.d1, id: e.id, farbe: e.farbe, art: e.art, name: e.name, rund: e.rund, ohneZaun: e.ohneZaun }, S, c);
		if (n.pos.some(v => !Number.isFinite(v))) { console.warn('Tuerme: NaN in', e.id, 'Art', e.art); for (let k = 0; k < n.pos.length; k++) if (!Number.isFinite(n.pos[k])) n.pos[k] = 0; }
		const m = new THREE.Mesh(n.geo(), this.mat); m.rotation.y = e.th; m.userData.ls = 1; m.matrixAutoUpdate = true; m.frustumCulled = true;
		m.castShadow = S.sch > 0; m.receiveShadow = false; return m;
	}
	grund(e) { const y = this.welt.hoehe(e.x, e.z); return Number.isFinite(y) ? y : e.y; }

	update(kam) {
		if (!this.bereit || !kam) return;
		const name = this.welt.letzteStufe?.name || 'hoch', S = STUFE[name] || STUFE.hoch;
		if (name !== this.stufe) this.neueStufe(name);
		this.stoffe();
		const w = this.welt, an = (w.S?.laterne?.emissiveIntensity || 0) > 1.0;
		if (an !== this.nacht) { this.nacht = an; this.licht.visible = an && this.lichtT.length > 0; }
		if (an) { const s = 0.5 + 0.5 * Math.sin(performance.now() / 1000 * Math.PI); this.licht.material.opacity = 0.7 * Math.min(1, Math.max(0, (s - 0.3) / 0.35)); }
		const jetzt = performance.now();
		if (jetzt - this.zeit < 120 && this.ort.distanceToSquared(kam) < 4) return;
		this.zeit = jetzt; this.ort.copy(kam);
		const cam = w.camera, pf = cam ? cam.projectionMatrix.elements[5] : 1.7, bh = w.renderer ? w.renderer.getDrawingBufferSize(this._v ||= new THREE.Vector2()).y : 1080;
		const px = 2 / (pf * bh) * 1.35;                                   // Meter Breite je Meter Abstand für ≈ 1,35 Bildpunkte
		const q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color(), cnt = [0, 0, 0, 0], sch = (w.letzteStufe?.schatten || 0) > 0;
		let gebaut = 0;
		for (const e of this.t) {
			const dx = e.x - kam.x, dz = e.z - kam.z, d = Math.hypot(dx, dz); e.dist = d;
			const nah = d < S.nah + e.h * 0.5;
			if (nah) {
				if (!e.mesh && gebaut < 1) { const y = this.grund(e); e.y = y; e.mesh = this.baue(e, S); e.mesh.position.set(e.x, y - 0.35, e.z); this.gruppe.add(e.mesh); gebaut++; }
				if (e.mesh) { e.mesh.visible = true; e.mesh.castShadow = sch && d < S.sch; }
				if (e.mesh) continue;
			} else if (e.mesh && d > (S.nah + e.h * 0.5) * 1.25) { this.gruppe.remove(e.mesh); e.mesh.geometry.dispose(); e.mesh = null; }
			if (e.mesh) continue;
			if (d > S.fern) continue;
			const f = FORM[e.art], br = Math.max(e.d0, px * d), hh = e.h + (e.art >= 6 && e.art !== 11 ? 0 : 0);
			q.setFromAxisAngle(UP, 0); m4.compose(p3.set(e.x, e.y - 0.3, e.z), q, s3.set(br, hh, br));
			const im = this.inst[f], k = cnt[f]++; im.setMatrixAt(k, m4);
			const fc = e.farbe ? new THREE.Color('#' + e.farbe) : col.setRGB(...FERNFARBE[e.art]); im.setColorAt(k, fc.isColor ? fc : col);
		}
		for (let f = 0; f < 4; f++) { const im = this.inst[f]; im.count = cnt[f]; im.visible = cnt[f] > 0; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
	}
	neueStufe(name) {
		this.stufe = name;
		for (const e of this.t) if (e.mesh) { this.gruppe.remove(e.mesh); e.mesh.geometry.dispose(); e.mesh = null; }
		this.ort.set(1e9, 0, 1e9);
	}
}
