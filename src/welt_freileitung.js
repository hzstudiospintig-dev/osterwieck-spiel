// Freileitungen (31.12.2026): 110-kV-Leitungen (Donau- und Einebenen-Gittermasten, Abspannmasten mit waagerechten Ketten) und Mittelspannung (Beton-/Holzmasten mit Traverse
// und drei Stützisolatoren) samt Seilen mit Durchhang. Daten: daten/strasse/freileitung.json (werkzeug/freileitung_erzeuge.py): Masten [x, z, y_fuss, gier_mrad, art, höhe_dm, stoff],
// Spannfelder [a, b, v]. Die Aufhängepunkte rechnet ansatz() aus Art, Höhe und Gier – gleiche Formeln wie im Python-Werkzeug (das damit den Bodenabstand ≥ 6 m / 5,5 m geprüft hat).
const N = 'daten/strasse/freileitung.json';
// Aufbau: Masten sind InstancedMesh (Schaft [y gedehnt] + Kopf mit Traversen, je Mastart und Detailstufe 0–2; die Stufe richtet sich nach dem Abstand, die Formen gehen ineinander über,
// weit weg bleibt nur der Umriss). Seile und Isolatoren liegen je 1500-m-Zelle in zwei Meshes (Seilband-Shader: Mindestbreite in Bildpunkten, Durchsichtigkeit nach echter Dicke,
// deshalb kein Flimmern; Gegenlicht dunkel) und werden nur im Umkreis aufgebaut und weit weg wieder abgebaut. Gittermasten kosten bis ≈ 900 Dreiecke (nah), sonst 150 / 40.
// Stufen (welt.letzteStufe.name): Sichtweite, Detailabstände, Seilsegmente, Isolatorscheiben. Auf jeder Stufe sind alle Masten und Seile da, nur einfacher gezeichnet.
// Kollision: Fußflächen der Masten hängen sich wie bei Landstraßen in welt.blockiert ein. Alles deterministisch (nur aus den Daten, nichts zufällig).
// Einbau (welt_amt.js): import, `this.freileitung = new Freileitung(this); await this.freileitung.lade();` nach den Landstraßen, `this.freileitung?.update(kam)` in update(),
// `this.freileitung?.bereinige(t, d)` in bauAblauf neben details.bereinige. welt_details.js überspringt Masten aus freileitung.ersetzt (siehe Bericht).
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const ZELLE = 1500;
// ----- Maße (Gegenstück: freileitung_erzeuge.py) -----
const D_ARM_OBEN = 4.6, D_ARM_UNTEN = 9.0, D_U = [3.5, 2.4, 5.4], E_ARM = 3.8, E_U = [-5.0, 0.0, 5.0], M_ARM = 0.45, M_U = [-1.05, 0.0, 1.05];
const KETTE = 1.25, ABSPANN = [1.7, 0.7], DURCHHANG = [11000, 6000];
const FUSS_F = [0.078, 0.098, 0.07, 0.09], FUSS_LO = [1.6, 2.0, 1.5, 1.9], FUSS_HI = [3.2, 3.8, 2.8, 3.3];
const KOPF_H = [10.0, 10.0, 5.2, 5.2];                    // Höhe des starren Kopfes unter der Spitze (Donau, Einebene)
const FUSS_NOM = [2.2, 2.7, 2.0, 2.5];                    // Nennfußbreite der Schaft-Vorlagen (Skalierung quer = Fußbreite / Nennbreite)
const SCHAFT_TOP = [0.95, 1.2, 0.9, 1.15];                // halbe Breite des Schaftes am Kopfansatz

// ----- Stufen -----
const STUFE = {
	minimal: { hv: 1900, ms: 520, l0: 0, l1: 380, m0: 0, seg: [26, 6, 9], iso: 0, scheiben: 0, wolke: false },
	niedrig: { hv: 2500, ms: 800, l0: 60, l1: 520, m0: 50, seg: [24, 6, 8], iso: 1, scheiben: 0 },
	mittel: { hv: 3400, ms: 1200, l0: 170, l1: 720, m0: 110, seg: [20, 7, 6], iso: 2, scheiben: 3 },
	hoch: { hv: 5000, ms: 1700, l0: 280, l1: 950, m0: 170, seg: [17, 8, 5], iso: 3, scheiben: 5 },
	ultra: { hv: 7500, ms: 2400, l0: 400, l1: 1250, m0: 240, seg: [14, 10, 4], iso: 4, scheiben: 7 },
};
// seg = [Segmentlänge 110 kV (m), Mindestsegmente je Feld, Mindestsegmente Mittelspannung] (Segmentzahl = max(Mindest, Länge / Segmentlänge))

const C3 = h => new THREE.Color(h);
const STAHL = [0.50, 0.52, 0.53], STAHL_DUNKEL = [0.33, 0.35, 0.36], BETON = [0.50, 0.49, 0.46], HOLZ = [0.36, 0.27, 0.19], ISO_GLAS = [0.62, 0.72, 0.70], ISO_BRAUN = [0.43, 0.27, 0.20], KLEMME = [0.28, 0.30, 0.32];

// ---------- Geometrie-Sammler ----------
class Netz {
	constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; this.n = 0; }
	ecke(p, n, c) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.col.push(c[0], c[1], c[2]); return this.n++; }
	vier(a, b, c, d, n, col) { const i = [a, b, c, d].map(p => this.ecke(p, n, col)); this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]); }
	// flaches Band von p0 nach p1, Breite w, Fläche quer zu n (doppelseitig gezeichnet)
	band(p0, p1, w, n, col) {
		const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
		let px = n[1] * dz - n[2] * dy, py = n[2] * dx - n[0] * dz, pz = n[0] * dy - n[1] * dx; const l = Math.hypot(px, py, pz); if (l < 1e-6) return;
		const k = w * 0.5 / l; px *= k; py *= k; pz *= k;
		this.vier([p0[0] - px, p0[1] - py, p0[2] - pz], [p0[0] + px, p0[1] + py, p0[2] + pz], [p1[0] + px, p1[1] + py, p1[2] + pz], [p1[0] - px, p1[1] - py, p1[2] - pz], n, col);
	}
	// Kreisprisma/Kegelstumpf entlang a→b (r0 am Anfang, r1 am Ende), Seiten s, glatte Normalen
	rohr(a, b, r0, r1, s, col, deckel = false) {
		const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1, ax = dx / l, ay = dy / l, az = dz / l;
		let ux = ay * 0 - az * 1, uy = az * 0 - ax * 0, uz = ax * 1 - ay * 0; // a × (0,0,1) … Hilfsvektor quer zur Achse
		let ul = Math.hypot(ux, uy, uz); if (ul < 1e-4) { ux = 1; uy = 0; uz = 0; ul = 1; } ux /= ul; uy /= ul; uz /= ul;
		const vx = ay * uz - az * uy, vy = az * ux - ax * uz, vz = ax * uy - ay * ux;
		const i0 = this.n;
		for (let e = 0; e < 2; e++) { const p = e ? b : a, r = e ? r1 : r0;
			for (let k = 0; k < s; k++) { const w = k / s * Math.PI * 2, c = Math.cos(w), si = Math.sin(w), nx = ux * c + vx * si, ny = uy * c + vy * si, nz = uz * c + vz * si;
				this.ecke([p[0] + nx * r, p[1] + ny * r, p[2] + nz * r], [nx, ny, nz], col); } }
		for (let k = 0; k < s; k++) { const k2 = (k + 1) % s; this.idx.push(i0 + k, i0 + k2, i0 + s + k2, i0 + k, i0 + s + k2, i0 + s + k); }
		if (deckel) for (const [p, r, sg, base] of [[a, r0, -1, i0], [b, r1, 1, i0 + s]]) {
			const m = this.ecke(p, [ax * sg, ay * sg, az * sg], col);
			for (let k = 0; k < s; k++) { const w = k / s * Math.PI * 2, c = Math.cos(w), si = Math.sin(w); this.ecke([p[0] + (ux * c + vx * si) * r, p[1] + (uy * c + vy * si) * r, p[2] + (uz * c + vz * si) * r], [ax * sg, ay * sg, az * sg], col); }
			for (let k = 0; k < s; k++) this.idx.push(m, m + 1 + k, m + 1 + (k + 1) % s);
		}
	}
	// Quader (Mitte, Halbmaße) ohne Drehung um die senkrechte Achse; gedreht um Y mit Winkel th
	kasten(cx, cy, cz, hx, hy, hz, th, col) {
		const c = Math.cos(th), s = Math.sin(th), P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c];
		const F = [[[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]], [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]], [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]], [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]], [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]];
		for (const [n, q] of F) this.vier(...q.map(([a, b, d]) => P(a * hx, b * hy, d * hz)), [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c], col);
	}
	geo() {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setIndex(this.idx); g.userData.geteilt = false;
		return g;
	}
}
const mul = (c, f) => [c[0] * f, c[1] * f, c[2] * f];

// ---------- Aufhängepunkte (Gegenstück: ansatz() im Python-Werkzeug) ----------
// Mastkoordinaten: u quer (lokales x), y hoch, v längs (lokales z). Draht 0–5 Leiter, 6 Erdseil.
function ansatz(art, h, du, dv, draht) {
	const ab = art === 1 || art === 3 || art === 5;
	if (art < 4) {
		if (draht === 6) return [0, h - 0.3, 0];
		let u, y;
		if (art < 2) { const k = draht % 3; u = (draht < 3 ? -1 : 1) * D_U[k]; y = h - (k === 0 ? D_ARM_OBEN : D_ARM_UNTEN); } else { u = E_U[draht]; y = h - E_ARM; }
		return ab ? [u + du * ABSPANN[0], y - 0.5, dv * ABSPANN[0]] : [u, y - KETTE, 0];
	}
	const u = M_U[draht], y = h - M_ARM;
	return ab ? [u + du * ABSPANN[1], y - 0.1, dv * ABSPANN[1]] : [u, y + 0.38, 0];
}
// Aufhängung der Isolatoren am Mast (oberes Ende der Kette): Mastkoordinate (u, y, v)
function haengung(art, h, draht) {
	const ab = art === 1 || art === 3 || art === 5;
	if (art < 4) {
		let u, y;
		if (art < 2) { const k = draht % 3; u = (draht < 3 ? -1 : 1) * D_U[k]; y = h - (k === 0 ? D_ARM_OBEN : D_ARM_UNTEN); } else { u = E_U[draht]; y = h - E_ARM; }
		return [u, ab ? y - 0.5 : y - 0.05, 0];
	}
	return [M_U[draht], h - M_ARM - 0.1, 0];
}
const fussbreite = (art, h) => Math.max(FUSS_LO[art], Math.min(FUSS_HI[art], FUSS_F[art] * h));

// ---------- Mast-Vorlagen: Gitterschaft (Einheitsbreite, y gedehnt) und starrer Kopf ----------
// Ein Gittermast besteht aus vier Winkelstahl-Beinen (je zwei sich kreuzende Bänder), Querriegeln und Kreuzstreben in den vier Seitenflächen (flache Bänder, doppelseitig).
function gitterSchaft(art, panels, Y0, lod) {
	const G = new Netz(), nom = FUSS_NOM[art], wt = SCHAFT_TOP[art], stark = art === 1 || art === 3 ? 1.35 : 1.0;
	const bays = lod === 0 ? panels : lod === 1 ? Math.max(2, Math.round(panels / 2)) : 2;
	const hw = y => nom + (wt - nom) * (y / Y0), ys = [], farbe = y => mul(STAHL, 0.88 + 0.12 * y / Y0);
	for (let k = 0; k <= bays; k++) ys.push(Y0 * k / bays);
	const wb = (lod === 0 ? 0.17 : lod === 1 ? 0.26 : 0.46) * stark, wr = (lod === 0 ? 0.10 : lod === 1 ? 0.2 : 0.3) * stark, wd = (lod === 0 ? 0.07 : 0.14) * stark;
	const flaechen = [[1, 0], [0, 1], [-1, 0], [0, -1]];
	for (let k = 0; k < bays; k++) {
		const y0 = ys[k], y1 = ys[k + 1], w0 = hw(y0), w1 = hw(y1), c0 = farbe(y0), c1 = farbe(y1);
		for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { // Beine: zwei Bänder im Winkel
			G.band([sx * w0, y0, sz * w0], [sx * w1, y1, sz * w1], wb, [sx, 0, 0], c0);
			G.band([sx * w0, y0, sz * w0], [sx * w1, y1, sz * w1], wb, [0, 0, sz], c0);
		}
		for (const [nx, nz] of flaechen) { // vier Seiten: Riegel oben und Streben
			const tx = -nz, tz = nx; // Richtung entlang der Fläche
			const P = (s, w, y) => [nx * w + tx * s * w, y, nz * w + tz * s * w];
			G.band(P(-1, w1, y1), P(1, w1, y1), wr, [nx, 0, nz], c1);
			if (lod === 0 || k % 2 === 0) { G.band(P(-1, w0, y0), P(1, w1, y1), wd, [nx, 0, nz], c0); if (lod === 0) G.band(P(1, w0, y0), P(-1, w1, y1), wd, [nx, 0, nz], c0); }
		}
	}
	if (lod === 0) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) G.kasten(sx * nom, 0.15, sz * nom, 0.34, 0.3, 0.34, 0, BETON); // Betonfundament-Köpfe am Fuß
	return G.geo();
}

// Kopf: Mastspitze mit Traversen (Donau: zwei, Einebene: eine). y = 0 am Kopfansatz (Höhe h − KOPF_H).
function gitterKopf(art, lod) {
	const G = new Netz(), stark = art === 1 || art === 3 ? 1.35 : 1.0, top = KOPF_H[art], wt = SCHAFT_TOP[art];
	const wb = (lod === 0 ? 0.15 : lod === 1 ? 0.24 : 0.4) * stark, wr = (lod === 0 ? 0.09 : 0.18) * stark, wd = (lod === 0 ? 0.065 : 0.13) * stark, c = STAHL, cd = STAHL_DUNKEL;
	const flaechen = [[1, 0], [0, 1], [-1, 0], [0, -1]];
	// Säule: (y, halbe Breite)
	const D = art < 2;
	const prof = D ? [[0, wt], [1.5, 0.82], [3.0, 0.7], [4.5, 0.6], [5.4, 0.56], [7.0, 0.4], [8.6, 0.27], [10.0, 0.14]] : [[0, wt], [1.4, 0.8], [3.0, 0.62], [4.1, 0.38], [5.2, 0.14]];
	const pr = lod === 2 ? [prof[0], prof[Math.floor(prof.length / 2)], prof[prof.length - 1]] : lod === 1 ? prof.filter((_, i) => i % 2 === 0 || i === prof.length - 1) : prof;
	for (let k = 0; k + 1 < pr.length; k++) {
		const [y0, w0] = pr[k], [y1, w1] = pr[k + 1];
		for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { G.band([sx * w0, y0, sz * w0], [sx * w1, y1, sz * w1], wb, [sx, 0, 0], c); G.band([sx * w0, y0, sz * w0], [sx * w1, y1, sz * w1], wb, [0, 0, sz], c); }
		for (const [nx, nz] of flaechen) {
			const tx = -nz, tz = nx, P = (s, w, y) => [nx * w + tx * s * w, y, nz * w + tz * s * w];
			G.band(P(-1, w1, y1), P(1, w1, y1), wr, [nx, 0, nz], c);
			if (lod < 2) { G.band(P(-1, w0, y0), P(1, w1, y1), wd, [nx, 0, nz], c); if (lod === 0) G.band(P(1, w0, y0), P(-1, w1, y1), wd, [nx, 0, nz], c); }
		}
	}
	// Traversen: Untergurt waagerecht auf Höhe yArm (daran hängen die Isolatoren), Obergurt fällt zur Spitze
	const arm = (yArm, u0, u1, hRoot, hTip, vHalf, beide) => {
		for (const s of beide ? [-1, 1] : [1]) for (const v of [-vHalf, vHalf]) {
			const A = (u, y) => [s * u, y, v], N = [0, 0, 1];
			G.band(A(u0, yArm), A(u1, yArm), wb * 0.6, N, c);                        // Untergurt
			G.band(A(u0, yArm + hRoot), A(u1, yArm + hTip), wb * 0.55, N, c);       // Obergurt
			G.band(A(u1, yArm), A(u1, yArm + hTip), wr, N, c);                        // Endstab
			if (lod < 2) {
				const nF = lod === 0 ? Math.max(3, Math.round((u1 - u0) / 1.2)) : 2;
				for (let k = 0; k < nF; k++) {
					const ua = u0 + (u1 - u0) * k / nF, ub = u0 + (u1 - u0) * (k + 1) / nF, ya = yArm + hRoot + (hTip - hRoot) * k / nF, yb = yArm + hRoot + (hTip - hRoot) * (k + 1) / nF;
					if (lod === 0) G.band(A(ua, yArm), A(ua, ya), wd, N, c);
					G.band(k % 2 ? A(ua, ya) : A(ua, yArm), k % 2 ? A(ub, yArm) : A(ub, yb), wd, N, c);
				}
			}
		}
		if (lod < 2) for (const s of beide ? [-1, 1] : [1]) for (const u of [u0, (u0 + u1) / 2, u1]) { G.band([s * u, yArm, -vHalf], [s * u, yArm, vHalf], wr, [0, 1, 0], c); } // Querstreben
	};
	const v0 = art === 1 || art === 3 ? 1.25 : 1.0;
	if (D) {
		arm(1.0, 0.72, 5.65, 1.4 * v0, 0.42, 0.5, true);                  // untere Traverse (Spitze: Außenleiter bei 5,4 m)
		arm(5.4, 0.55, 3.85, 1.1 * v0, 0.35, 0.36, true);                  // obere Traverse
	} else arm(1.4, 0.55, 5.5, 1.5 * v0, 0.4, 0.42, true);
	// Erdseilspitze: kleines Joch und Klemme
	G.kasten(0, top - 0.12, 0, 0.14, 0.12, 0.14, 0, cd);
	if (lod < 2) G.band([0, top - 0.4, 0], [0, top + 0.25, 0], 0.1, [1, 0, 0], c);
	return G.geo();
}

// Mittelspannungsmast: Schaft (Beton: Kegelstumpf grau, Holz: braun), Einheitshöhe 1 (y gedehnt); Kopf mit Traverse (U-Profil), Streben, bei M drei Stützisolatoren
function mastSchaft(holz, lod) {
	const G = new Netz(), c = holz ? HOLZ : BETON, s = lod === 0 ? 8 : 4;
	G.rohr([0, -0.3, 0], [0, 1, 0], holz ? 0.15 : 0.19, holz ? 0.1 : 0.12, s, c, false);
	return G.geo();
}
function mastKopf(holz, abspann, lod) {
	const G = new Netz(), c = holz ? HOLZ : BETON, st = KLEMME;
	// y = 0 am Kopfansatz (h − 1,0); Mastkopf reicht bis +1,0; Traverse bei +0,55 (h − 0,45)
	G.rohr([0, 0, 0], [0, 1.0, 0], holz ? 0.1 : 0.12, holz ? 0.085 : 0.1, lod === 0 ? 8 : 4, c, true);
	G.kasten(0, 0.55, 0, 1.2, 0.045, 0.05, 0, st);                                        // Traverse (quer)
	if (lod === 0) for (const sd of [-1, 1]) G.band([0, 0.2, 0], [sd * 0.75, 0.55, 0], 0.045, [0, 0, 1], st);   // Streben
	if (!abspann) for (const u of M_U) {
		if (lod === 0) { G.rohr([u, 0.6, 0], [u, 0.93, 0], 0.035, 0.03, 6, ISO_BRAUN); for (const y of [0.7, 0.8]) G.rohr([u, y, 0], [u, y + 0.04, 0], 0.07, 0.07, 6, ISO_BRAUN); }
		else G.kasten(u, 0.77, 0, 0.04, 0.17, 0.04, 0, ISO_BRAUN);
	}
	return G.geo();
}

// ---------- Seilband (Shader) ----------
function seilStoff() {
	const m = new THREE.ShaderMaterial({
		uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uPix: { value: 1.7 }, uBild: { value: 1080 }, uSonne: { value: new THREE.Vector3(0, 1, 0) }, uSonneF: { value: new THREE.Vector3(1, 1, 1) }, uHimmel: { value: new THREE.Vector3(0.5, 0.5, 0.5) }, uMinA: { value: 0.42 } }]),
		vertexShader: `
			attribute vec3 aDir; attribute float aSeite; attribute float aDick;
			uniform float uPix, uBild, uMinA; uniform vec3 uSonne, uSonneF, uHimmel;
			varying float vA; varying float vS; varying vec3 vFarbe;
			#include <fog_pars_vertex>
			void main() {
				vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
				vec3 dv = normalize(mat3(viewMatrix) * aDir);
				vec3 zk = normalize(-mvPosition.xyz);
				vec3 q = cross(dv, zk); float ql = length(q); q = ql > 1e-4 ? q / ql : vec3(1.0, 0.0, 0.0);
				float tiefe = max(-mvPosition.z, 0.2);
				float pixW = tiefe * 2.0 / (projectionMatrix[1][1] * uBild);
				float w = max(aDick, uPix * pixW);
				mvPosition.xyz += q * aSeite * w * 0.5;
				vA = clamp(aDick / w, uMinA, 1.0); vS = aSeite;
				// Licht: Alu-Seil als Zylinder – Mittelwert des Lambert-Anteils hängt vom Winkel zur Sonne ab; gegen die Sonne gesehen dunkel (Gegenlicht)
				vec3 V = normalize(position - cameraPosition);
				float sl = sqrt(max(0.0, 1.0 - pow(dot(aDir, uSonne), 2.0)));
				float gegen = smoothstep(0.15, 0.95, dot(V, uSonne));
				float diff = (0.28 + 0.55 * sl) * mix(1.0, 0.22, gegen);
				vFarbe = vec3(0.64, 0.66, 0.68) * 0.3183 * (uSonneF * diff + uHimmel * 0.8);
				gl_Position = projectionMatrix * mvPosition;
				#include <fog_vertex>
			}`,
		fragmentShader: `
			varying float vA; varying float vS; varying vec3 vFarbe;
			#include <common>
			#include <fog_pars_fragment>
			void main() {
				float rand = 1.0 - smoothstep(0.45, 1.0, abs(vS));
				gl_FragColor = vec4(vFarbe * (0.82 + 0.18 * (1.0 - abs(vS))), vA * rand);
				#include <tonemapping_fragment>
				#include <colorspace_fragment>
				#include <fog_fragment>
			}`,
		transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
	});
	m.userData.geteilt = true; return m;
}

export class Freileitung {
	constructor(welt) {
		this.welt = welt; this.bereit = false; this.m = []; this.s = []; this.nb = []; this.zellen = new Map(); this.stufe = ''; this.zeit = 0; this.ort = new THREE.Vector3(1e9, 0, 1e9);
		this.ersetzt = new Set(); this.hausWeg = new Set(); this.meshes = new Map(); this.gruppe = null; this.sperrZ = new Map();
	}

	async lade() {
		let d;
		try { const a = await fetch(N); if (!a.ok) return; d = await a.json(); } catch (e) { console.warn('Freileitung', e); return; }
		this.ersetzt = new Set((d.ersetzt || []).map(([x, z]) => x + ',' + z)); this.hausWeg = new Set(d.hausWeg || []);
		this.m = d.m.map(([x, z, y, th, art, h, w], i) => { const t = th / 1000, hh = h / 10; return { i, x, z, y, th: t, c: Math.cos(t), s: Math.sin(t), art, h: hh, w, v: art >= 4 ? 1 : 0 }; });
		this.s = d.s.map(([a, b, v]) => ({ a, b, v }));
		this.nb = this.m.map(() => []);
		for (const f of this.s) { this.nb[f.a].push(f.b); this.nb[f.b].push(f.a); }
		// Zellen: Felder nach Zelle des ersten Mastes, Masten nach ihrer
		for (const f of this.s) { const A = this.m[f.a], B = this.m[f.b], k = this.zellKey(A.x, A.z); let c = this.zellen.get(k); if (!c) this.zellen.set(k, c = this.neueZelle(k)); c.felder.push(f); c.mx0 = Math.min(c.mx0, A.x, B.x); c.mx1 = Math.max(c.mx1, A.x, B.x); c.mz0 = Math.min(c.mz0, A.z, B.z); c.mz1 = Math.max(c.mz1, A.z, B.z); }
		for (const m of this.m) { const k = this.zellKey(m.x, m.z); let c = this.zellen.get(k); if (!c) this.zellen.set(k, c = this.neueZelle(k)); c.masten.push(m.i); }
		this.baueSperren();
		const alt = this.welt.blockiert.bind(this.welt);
		this.welt.blockiert = (x, z, r = 0.35, y) => this.blockiert(x, z, r, y) || alt(x, z, r, y);
		this.gruppe = new THREE.Group(); this.gruppe.name = 'freileitung'; this.welt.scene.add(this.gruppe);
		this.bereit = true;
	}
	zellKey(x, z) { return Math.floor(x / ZELLE) + ',' + Math.floor(z / ZELLE); }
	neueZelle(k) { return { k, felder: [], masten: [], mx0: 1e9, mx1: -1e9, mz0: 1e9, mz1: -1e9, mesh: null, iso: null, aufbau: 0 }; }

	// ---------- Kachel-Bereinigung: Hauskästen (LoD2-Masten) und Bäume unter den Masten weg ----------
	bereinige(t, d) {
		if (!this.bereit) return;
		if (this.hausWeg.size && d.haeuser) d.haeuser = d.haeuser.filter(h => !this.hausWeg.has(h.id));
		const K = this.welt.K, x0 = t.i * K, z0 = t.j * K, nah = this.m.filter(m => m.x > x0 - 8 && m.x < x0 + K + 8 && m.z > z0 - 8 && m.z < z0 + K + 8);
		if (!nah.length) return;
		const siebe = (liste, breite) => {
			if (!liste || !liste.length || typeof liste[0] !== 'number') return liste;
			const neu = [];
			for (let n = 0; n < liste.length; n += breite) { const x = x0 + liste[n] / 10, z = z0 + liste[n + 1] / 10; if (!nah.some(m => Math.hypot(m.x - x, m.z - z) < (m.v ? 1.6 : 3.8))) for (let k = 0; k < breite; k++) neu.push(liste[n + k]); }
			return neu;
		};
		d.baeume = siebe(d.baeume, 5); d.buesche = siebe(d.buesche, 3);
	}

	// ---------- Kollision: Mastfüße ----------
	baueSperren() {
		const ZELL = 16, zk = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096); this.zk = zk;
		const trage = s => { for (let cx = Math.floor((Math.min(s.ax, s.bx) - 2) / ZELL); cx <= Math.floor((Math.max(s.ax, s.bx) + 2) / ZELL); cx++) for (let cz = Math.floor((Math.min(s.az, s.bz) - 2) / ZELL); cz <= Math.floor((Math.max(s.az, s.bz) + 2) / ZELL); cz++) { const k = zk(cx, cz); let l = this.sperrZ.get(k); if (!l) this.sperrZ.set(k, l = []); l.push(s); } };
		for (const m of this.m) {
			if (m.art >= 4) { trage({ ax: m.x, az: m.z, bx: m.x, bz: m.z, r: m.art === 5 ? 0.2 : 0.17, top: 3.5 }); continue; }
			const b = fussbreite(m.art, m.h) + 0.15, E = (u, v) => [m.x + u * m.c + v * m.s, m.z - u * m.s + v * m.c];
			const ecken = [E(-b, -b), E(b, -b), E(b, b), E(-b, b)];
			for (let k = 0; k < 4; k++) { const p = ecken[k], q = ecken[(k + 1) % 4]; trage({ ax: p[0], az: p[1], bx: q[0], bz: q[1], r: 0.12, top: 6 }); }
		}
	}
	blockiert(x, z, r, y) {
		const l = this.sperrZ?.get(this.zk(Math.floor(x / 16), Math.floor(z / 16))); if (!l) return null;
		const g = this.welt.hoehe(x, z);
		if (y !== undefined && y !== null && Math.abs(y - g) > 3.2) return null;
		for (const s of l) {
			const dx = s.bx - s.ax, dz = s.bz - s.az, f = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
			if (Math.hypot(x - s.ax - dx * f, z - s.az - dz * f) - s.r < r) { const top = g + s.top; return { zaun: true, top, oben: top, art: 'l', seg: { um: false }, umfahrbar: false }; }
		}
		return null;
	}

	// ---------- Stoffe und Mast-Netze ----------
	stoffe() {
		if (this.M) return;
		const mk = (Mat, o) => { const m = new Mat(o); m.userData.geteilt = true; return m; };
		this.M = { gitter: mk(THREE.MeshLambertMaterial, { vertexColors: true, side: THREE.DoubleSide }), teil: mk(THREE.MeshLambertMaterial, { vertexColors: true, side: THREE.DoubleSide }), seil: seilStoff() };
		this.vorlagen = new Map();
	}
	vorlage(key, bau) { let g = this.vorlagen.get(key); if (!g) { g = bau(); g.userData.geteilt = true; this.vorlagen.set(key, g); } return g; }
	// Instanz-Mesh je (Art, Teil, Klasse, Detailstufe); Kapazität = Zahl der Masten dieser Art
	meshFuer(key, geo, stoff, kap, schatten) {
		let im = this.meshes.get(key);
		if (!im) {
			im = new THREE.InstancedMesh(geo, stoff, Math.max(1, kap)); im.count = 0; im.frustumCulled = false; im.castShadow = schatten; im.receiveShadow = false; im.visible = false;
			im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.setColorAt(0, C3(0xffffff)); im.instanceColor.setUsage(THREE.DynamicDrawUsage); im.userData.ls = 1; this.gruppe.add(im); this.meshes.set(key, im);
		}
		return im;
	}

	// ---------- Pro Bild: Sichtweite, Detailstufe, Zellen, Licht ----------
	update(kam) {
		if (!this.bereit || !kam) return;
		const name = this.welt.letzteStufe?.name || 'hoch', S = STUFE[name] || STUFE.hoch;
		if (name !== this.stufe) this.neueStufe(name);
		this.lichter(S);
		const jetzt = performance.now();
		if (jetzt - this.zeit < 220 && this.ort.distanceToSquared(kam) < 64) return;
		this.zeit = jetzt; this.ort.copy(kam);
		this.stoffe();
		this.setzeMasten(kam, S);
		this.zellenPflege(kam, S);
	}
	neueStufe(name) {
		this.stufe = name;
		for (const c of this.zellen.values()) this.reiseZelle(c);
		for (const im of this.meshes.values()) { this.gruppe.remove(im); im.dispose(); } this.meshes.clear();
		this.ort.set(1e9, 0, 1e9);
	}
	lichter(S) {
		if (!this.M) return;
		const w = this.welt, u = this.M.seil.uniforms, sonne = w.sonne, hl = w.himmelLicht;
		if (w.sonnenRichtung) u.uSonne.value.copy(w.sonnenRichtung).normalize();
		if (sonne) u.uSonneF.value.set(sonne.color.r, sonne.color.g, sonne.color.b).multiplyScalar(sonne.visible === false ? 0 : sonne.intensity);
		if (hl) { const k = hl.intensity; u.uHimmel.value.set((hl.color.r + hl.groundColor.r) * 0.5 * k, (hl.color.g + hl.groundColor.g) * 0.5 * k, (hl.color.b + hl.groundColor.b) * 0.5 * k); }
		const r = w.renderer; if (r) u.uBild.value = r.getDrawingBufferSize(this._v2 ||= new THREE.Vector2()).y;
	}

	// Masten in die Instanz-Meshes setzen: je Mast Detailstufe nach Abstand, außerhalb der Sichtweite gar nicht
	setzeMasten(kam, S) {
		const sch = (this.welt.letzteStufe?.schatten || 0) > 0;
		for (const im of this.meshes.values()) im.count = 0;
		const q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), farbe = new THREE.Color();
		const cnt = this.zaehle ||= (() => { const z = {}; for (const m of this.m) { const k = m.art; z[k] = (z[k] || 0) + 1; } return z; })();
		for (const m of this.m) {
			const dx = m.x - kam.x, dz = m.z - kam.z, dy = m.y - kam.y, d = Math.hypot(dx, dz, Math.min(0, dy + m.h * 0.5));
			if (d > (m.v ? S.ms : S.hv)) continue;
			const lod = m.v ? (d < S.m0 ? 0 : 1) : (d < S.l0 ? 0 : d < S.l1 ? 1 : 2);
			q.setFromAxisAngle(UP, m.th);
			const hv = (m.art + '_' + lod);
			if (m.art < 4) {
				const top = KOPF_H[m.art], ys = m.h - top, b = fussbreite(m.art, m.h), kl = ys < 15 ? 0 : ys < 24 ? 1 : 2, Y0 = [12, 19, 29][kl], pn = [5, 7, 9][kl], nom = FUSS_NOM[m.art], xz = b / nom;
				const gs = this.vorlage('s' + m.art + '_' + kl + '_' + lod, () => gitterSchaft(m.art, pn, Y0, lod)), gk = this.vorlage('k' + m.art + '_' + lod, () => gitterKopf(m.art, lod));
				const is = this.meshFuer('s' + m.art + '_' + kl + '_' + lod, gs, this.M.gitter, cnt[m.art], lod === 0 && sch), ik = this.meshFuer('k' + m.art + '_' + lod, gk, this.M.gitter, cnt[m.art], lod === 0 && sch);
				const tint = 0.93 + 0.12 * ((m.i * 0.6180339) % 1);   // leichte Farbunterschiede je Mast (deterministisch)
				farbe.setRGB(tint, tint * (m.i % 5 === 0 ? 1.02 : 1.0), tint * (m.i % 5 === 0 ? 0.96 : 1.0));
				m4.compose(p3.set(m.x, m.y, m.z), q, s3.set(xz, ys / Y0, xz)); is.setMatrixAt(is.count, m4); is.setColorAt(is.count, farbe); is.count++;
				m4.compose(p3.set(m.x, m.y + ys, m.z), q, s3.set(1, 1, 1)); ik.setMatrixAt(ik.count, m4); ik.setColorAt(ik.count, farbe); ik.count++;
			} else {
				const holz = m.w === 1, ab = m.art === 5, top = m.h - 1.0;
				const gs = this.vorlage('ps' + m.w + '_' + lod, () => mastSchaft(holz, lod)), gk = this.vorlage('pk' + m.w + ab + '_' + lod, () => mastKopf(holz, ab, lod));
				const is = this.meshFuer('ps' + m.w + '_' + lod, gs, this.M.gitter, this.zaehle[4] + (this.zaehle[5] || 0), lod === 0 && sch), ik = this.meshFuer('pk' + m.w + ab + '_' + lod, gk, this.M.gitter, this.zaehle[4] + (this.zaehle[5] || 0), lod === 0 && sch);
				farbe.setRGB(1, 1, 1);
				const tint = 0.9 + 0.2 * ((m.i * 0.754877) % 1); farbe.setRGB(tint, tint, tint);
				m4.compose(p3.set(m.x, m.y, m.z), q, s3.set(1, top, 1)); is.setMatrixAt(is.count, m4); is.setColorAt(is.count, farbe); is.count++;
				m4.compose(p3.set(m.x, m.y + top, m.z), q, s3.set(1, 1, 1)); ik.setMatrixAt(ik.count, m4); ik.setColorAt(ik.count, farbe); ik.count++;
			}
		}
		for (const im of this.meshes.values()) { im.visible = im.count > 0; if (im.visible) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; } }
	}

	// ---------- Zellen: Seile + Isolatoren aufbauen / abbauen ----------
	zellenPflege(kam, S) {
		let gebaut = 0;
		for (const c of this.zellen.values()) {
			const dx = Math.max(c.mx0 - kam.x, 0, kam.x - c.mx1), dz = Math.max(c.mz0 - kam.z, 0, kam.z - c.mz1), d = Math.hypot(dx, dz), hat = c.felder.length > 0;
			const sicht = (c.felder.some(f => f.v === 1) && !c.felder.some(f => f.v !== 1)) ? S.ms : S.hv;
			if (!hat) continue;
			if (d < sicht * 1.02 + 20) { if (!c.mesh && gebaut < 2) { this.baueZelle(c, S); gebaut++; } if (c.mesh) { c.mesh.visible = true; if (c.iso) c.iso.visible = true; } }
			else if (d > sicht + 700) this.reiseZelle(c);
			else if (c.mesh) { c.mesh.visible = false; if (c.iso) c.iso.visible = false; }
		}
	}
	reiseZelle(c) { for (const k of ['mesh', 'iso']) { const o = c[k]; if (o) { this.gruppe.remove(o); o.geometry.dispose(); c[k] = null; } } }

	// Parabel-Seil (Durchhang f = L²/c) zwischen zwei Punkten
	seilPunkte(A, B, v, erd, n) {
		const L = Math.hypot(B[0] - A[0], B[2] - A[2]), f = L * L / DURCHHANG[v] * (erd ? 0.8 : 1), P = [];
		for (let k = 0; k <= n; k++) { const t = k / n; P.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - 4 * f * t * (1 - t), A[2] + (B[2] - A[2]) * t]); }
		return P;
	}
	welt3(m, p) { return [m.x + p[0] * m.c + p[2] * m.s, m.y + p[1], m.z - p[0] * m.s + p[2] * m.c]; }
	lokalDir(m, dx, dz) { const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; return [dx * m.c - dz * m.s, dx * m.s + dz * m.c]; }
	punkt(m, n, draht) { const B = this.m[n], d = this.lokalDir(m, B.x - m.x, B.z - m.z); return this.welt3(m, ansatz(m.art, m.h, d[0], d[1], draht)); }

	baueZelle(c, S) {
		const pos = [], dir = [], seite = [], dick = [], idx = []; let nv = 0;
		const iso = new Netz(), ISO = S.iso, W = [0, 0.0226, 0.0125, 0.0125];
		const strang = (P, dicke) => { // Linienzug als Band aus Vierecken (je Segment vier Ecken: Anfang ± , Ende ±)
			for (let k = 0; k + 1 < P.length; k++) {
				let dx = P[k + 1][0] - P[k][0], dy = P[k + 1][1] - P[k][1], dz = P[k + 1][2] - P[k][2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
				for (const p of [P[k], P[k + 1]]) for (const s of [-1, 1]) { pos.push(p[0], p[1], p[2]); dir.push(dx, dy, dz); seite.push(s); dick.push(dicke); }
				idx.push(nv, nv + 1, nv + 3, nv, nv + 3, nv + 2); nv += 4;
			}
		};
		const isolator = (a, b, art, ab) => { // Kette von a (Mast) nach b (Seil)
			if (!ISO) { iso.rohr(a, b, 0.05, 0.05, 4, ISO_GLAS); return; }
			if (art >= 4) { iso.rohr(a, b, 0.03, 0.025, 5, ISO_BRAUN); return; }
			const n = S.scheiben, dxx = b[0] - a[0], dyy = b[1] - a[1], dzz = b[2] - a[2];
			iso.rohr(a, b, 0.045, 0.045, 5, ISO_GLAS);                                   // Kern
			for (let k = 0; k < n; k++) { const t0 = (k + 0.3) / n, t1 = (k + 0.7) / n; iso.rohr([a[0] + dxx * t0, a[1] + dyy * t0, a[2] + dzz * t0], [a[0] + dxx * t1, a[1] + dyy * t1, a[2] + dzz * t1], 0.17, 0.13, 7, ISO_GLAS); }
			iso.kasten(b[0], b[1] - 0.05, b[2], 0.1, 0.09, 0.1, 0, KLEMME);             // Klemme am Seil
			iso.kasten(a[0], a[1] + 0.03, a[2], 0.09, 0.09, 0.09, 0, KLEMME);           // Anschlag an der Traverse
		};
		const segN = (L, v) => v === 1 ? Math.max(S.seg[2], Math.ceil(L / 22)) : Math.max(S.seg[1], Math.ceil(L / S.seg[0]));
		for (const f of c.felder) {
			const A = this.m[f.a], B = this.m[f.b], L = Math.hypot(B.x - A.x, B.z - A.z), v = f.v === 1 ? 1 : 0, n = segN(L, f.v);
			const dr = f.v === 1 ? [0, 1, 2] : f.v === 0 ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 6];
			for (const d of dr) {
				const Pa = this.punkt(A, f.b, d), Pb = this.punkt(B, f.a, d);
				strang(this.seilPunkte(Pa, Pb, v, d === 6, n), d === 6 ? W[2] : v ? W[2] : W[1]);
			}
		}
		// Isolatoren und Schlaufen an den Masten dieser Zelle
		for (const i of c.masten) {
			const m = this.m[i], nbs = this.nb[i], ab = m.art === 1 || m.art === 3 || m.art === 5;
			const dr = m.art < 2 ? [0, 1, 2, 3, 4, 5] : [0, 1, 2];
			if (m.art === 4) continue;                                    // Stützisolatoren sitzen im Mastkopf-Netz
			if (!ab) { for (const d of dr) { const t = haengung(m.art, m.h, d), b = ansatz(m.art, m.h, 0, 0, d); isolator(this.welt3(m, t), this.welt3(m, b), m.art, false); } continue; }
			for (const d of dr) {
				const pts = [];
				for (const n of nbs) { const B = this.m[n], dd = this.lokalDir(m, B.x - m.x, B.z - m.z), b = ansatz(m.art, m.h, dd[0], dd[1], d); pts.push(this.welt3(m, b)); isolator(this.welt3(m, haengung(m.art, m.h, d)), this.welt3(m, b), m.art, true); }
				for (let k = 1; k < pts.length; k++) strang(this.seilPunkte(pts[0], pts[k], m.art >= 4 ? 1 : 0, false, 5).map(p => [p[0], p[1], p[2]]).map((p, j, arr) => { const t = j / (arr.length - 1); return [p[0], p[1] - (m.art >= 4 ? 0.25 : 0.9) * 4 * t * (1 - t) * 1.0 + 0.0, p[2]]; }), m.art >= 4 ? W[2] : W[1]); // kurze Schlaufe
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3));
		g.setAttribute('aSeite', new THREE.Float32BufferAttribute(seite, 1)); g.setAttribute('aDick', new THREE.Float32BufferAttribute(dick, 1)); g.setIndex(idx); g.computeBoundingSphere();
		g.boundingSphere.radius += 6;
		c.mesh = new THREE.Mesh(g, this.M.seil); c.mesh.frustumCulled = true; c.mesh.renderOrder = 3; c.mesh.userData.ls = 1; this.gruppe.add(c.mesh);
		if (iso.n) { c.iso = new THREE.Mesh(iso.geo(), this.M.teil); c.iso.frustumCulled = true; c.iso.userData.ls = 1; this.gruppe.add(c.iso); c.iso.geometry.computeBoundingSphere(); }
	}
}
