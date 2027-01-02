// Baukasten für die feinen Automodelle. Alles entsteht im Code (keine fremden Modelldateien, keine echten Markenlogos – nur abgewandelte Embleme im GTA-Stil, siehe embleme.js).
// Ein Modell (modelle.js) beschreibt das Auto in echten Maßen: Seitenlinie oben/unten, Schulterlinie, Breite von oben
// gesehen, Fenster, dazu die Einzelteile (Leuchten, Grill, Fugen …). Maß „s“ = Abstand von der vorderen Stoßstange
// nach hinten in Metern, „y“ = Höhe über der Straße, „x“ = Abstand von der Wagenmitte (links positiv).
// Die Karosserie ist eine Hülle aus vielen Querschnitten (wie Spanten beim Bootsbau). Einzelteile werden als dünne
// Flächen auf die Hülle gelegt: Ein Strahl von außen sucht die Stelle auf der Oberfläche.
import * as THREE from 'three';
import { baueSchatten } from '../figur.js';
import { zeichneEmblem, EMBLEM_VERSATZ } from './embleme.js';
import { baueAnbau, baueStreifen, baueSattel } from './anbauteile.js';
import { baueBlech, blechMasse } from './blech.js';

export const FARBE = {
	plastik: 0x17181a, glanz: 0x070809, dunkelgrau: 0x2c2f33, grau: 0x5a5e63, silber: 0xaeb3b9, chrom: 0xe3e6ea,
	gehaeuse: 0x8f969e, lampe: 0x9da4ac, orange: 0xd9730d, rotdunkel: 0x6a0a0a, reifen: 0x0d0d0f, innen: 0x0e0f11, plakette: 0x3a3d42,
};

// Glatte Kurve durch Stützpunkte [[s, y], …], ohne Überschwingen (monotone Hermite-Kurve)
export function kurve(pkt) {
	const n = pkt.length, x = pkt.map(p => p[0]), y = pkt.map(p => p[1]), d = [], m = [];
	for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
	m[0] = d[0]; m[n - 1] = d[n - 2];
	for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
	return s => {
		if (s <= x[0]) return y[0]; if (s >= x[n - 1]) return y[n - 1];
		let i = 0; while (s > x[i + 1]) i++;
		const h = x[i + 1] - x[i], t = (s - x[i]) / h, t2 = t * t, t3 = t2 * t;
		return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * h * m[i + 1];
	};
}
// Gerade Stücke zwischen Stützpunkten
export function linie(pkt) {
	return s => {
		if (s <= pkt[0][0]) return pkt[0][1]; const n = pkt.length; if (s >= pkt[n - 1][0]) return pkt[n - 1][1];
		let i = 0; while (s > pkt[i + 1][0]) i++;
		return pkt[i][1] + (pkt[i + 1][1] - pkt[i][1]) * (s - pkt[i][0]) / (pkt[i + 1][0] - pkt[i][0]);
	};
}

const sp = p => [-p[0], p[1], p[2]]; // an der Wagenmitte spiegeln

// Sammelt Dreiecke (Ort, Normale, Farbe, auf Wunsch Bildkoordinaten) für ein Gitter = einen Zeichenaufruf.
const HOCH = [0, 1, 0];
export class Sammler {
	constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.f = new THREE.Color(1, 1, 1); }
	farbe(hex) { this.f.set(hex); return this; }
	ecke(p, n) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(this.f.r, this.f.g, this.f.b); }
	quad(a, b, c, d, na, nb, nc, nd) {
		this.dreieck(a, b, c, na, nb, nc); this.dreieck(a, c, d, na, nc, nd);
	}
	// Ein Dreieck. Zwei Fälle machten weiße Flackerpunkte (02.01.2027): Fallen die Ecken auf eine Linie (Anfang und Ende der Hülle, Unterkante der
	// Schürzen), hat die Fläche keine Normale, trifft aber je nach Blickwinkel doch einzelne Bildpunkte, und Licht ohne Normale ergibt ungültige Werte.
	// Solche Dreiecke schrumpfen auf einen Punkt (Anzahl bleibt, damit Bildkoordinaten passen); fehlt nur eine Normale, gilt die der Fläche.
	dreieck(a, b, c, na, nb, nc) {
		const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], wx = vx - ux, wy = vy - uy, wz = vz - uz;
		const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, f = Math.hypot(x, y, z), lang = Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, wx * wx + wy * wy + wz * wz));
		if (!(f > lang * 2e-6)) { this.ecke(a, HOCH); this.ecke(a, HOCH); this.ecke(a, HOCH); return; } // flacher als 2 Tausendstel Millimeter
		const heil = n => n[0] * n[0] + n[1] * n[1] + n[2] * n[2] > 1e-6 ? n : [x / f, y / f, z / f];
		this.ecke(a, heil(na)); this.ecke(b, heil(nb)); this.ecke(c, heil(nc));
	}
	// Viereck mit Normalen je Ecke; der Drehsinn wird so gewählt, dass die Fläche in Richtung der Normalen zeigt.
	flaeche(a, b, c, d, na, nb, nc, nd, spiegeln = false) {
		const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
		const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
		if (fx * (na[0] + nc[0]) + fy * (na[1] + nc[1]) + fz * (na[2] + nc[2]) < 0) { let t = b; b = d; d = t; t = nb; nb = nd; nd = t; }
		this.quad(a, b, c, d, na, nb, nc, nd);
		if (spiegeln) this.quad(sp(a), sp(d), sp(c), sp(b), sp(na), sp(nd), sp(nc), sp(nb));
	}
	// Ebenes Viereck; richtung = grobe Blickrichtung der Fläche nach außen
	platt(a, b, c, d, richtung, spiegeln = false) {
		const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
		let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
		const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
		if (n[0] * richtung[0] + n[1] * richtung[1] + n[2] * richtung[2] < 0) n = [-n[0], -n[1], -n[2]];
		this.flaeche(a, b, c, d, n, n, n, n, spiegeln);
	}
	// Fertigen Körper (z. B. Kasten, Kugel) übernehmen
	geo(g, spiegeln = false) {
		const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position, N = q.attributes.normal;
		for (let i = 0; i < P.count; i++) this.ecke([P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)]);
		if (spiegeln) for (let i = 0; i < P.count; i += 3) for (const k of [0, 2, 1]) this.ecke([-P.getX(i + k), P.getY(i + k), P.getZ(i + k)], [-N.getX(i + k), N.getY(i + k), N.getZ(i + k)]);
	}
	// Alle Dreiecke eines anderen Sammlers anhängen. hex = alle in dieser einen Farbe · f(ort) → [x, y, z] verschiebt/dreht
	// (dreh = die Abbildung enthält eine Drehung um die Hochachse um 180°, dann drehen auch die Normalen mit)
	dazu(q, hex = null, f = null, dreh = false) {
		if (hex !== null) this.f.set(hex);
		for (let i = 0; i < q.p.length; i += 3) {
			const o = f ? f(q.p[i], q.p[i + 1], q.p[i + 2]) : null;
			if (o) this.p.push(o[0], o[1], o[2]); else this.p.push(q.p[i], q.p[i + 1], q.p[i + 2]);
			this.n.push(dreh ? -q.n[i] : q.n[i], q.n[i + 1], dreh ? -q.n[i + 2] : q.n[i + 2]);
			if (hex !== null) this.c.push(this.f.r, this.f.g, this.f.b); else this.c.push(q.c[i], q.c[i + 1], q.c[i + 2]);
		}
		if (q.uv.length) for (const v of q.uv) this.uv.push(v);
		return this;
	}
	get dreiecke() { return this.p.length / 9; }
	fertig() {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
		g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
		if (this.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
		g.computeBoundingSphere();
		return g;
	}
}

// Kasten mit runden Kanten (r) aus 108 Dreiecken, Normalen weich; form(x, y, z) → [x, y, z] verzieht ihn (Sitzlehnen, Spiegelgehäuse)
export function rundKasten(b, h, t, r, form = null) {
	const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), P = g.attributes.position, N = g.attributes.normal, halb = [b / 2, h / 2, t / 2];
	for (let i = 0; i < P.count; i++) {
		const u = [P.getX(i), P.getY(i), P.getZ(i)], a = u.map(v => Math.abs(v) > 0.4 ? Math.sign(v) : 0), l = Math.hypot(...a) || 1;
		const p = u.map((v, k) => Math.sign(v) * (halb[k] - r) + a[k] / l * r), q = form ? form(...p) : p;
		P.setXYZ(i, ...q); N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
	}
	return g;
}

// ---------- Rad: Reifen und Felge in einem Gitter (Achse = x, Außenseite = +x) ----------
// fein = Nahmodell: runder, Reifenflanke mit Ring, polierter Felgenrand, schräge Speichenflanken, Radschrauben.
// Sonst das sparsame Rad fürs Fernmodell (wenige Ecken, Speichen nur als Fläche).
export function baueRad(M, fein = true, felge = M.felge, ecken = 10) {
	const S = new Sammler(), R = M.radR, b = M.reifenBreite ?? 0.225, F = felge; // felge: Standard = Serienfelge des Modells, fürs Tuning eine abgewandelte
	const rf = F.zoll * 0.0127 + 0.006, N = fein ? 36 : ecken;
	const pkt = (r, x, a) => [x, r * Math.cos(a), r * Math.sin(a)];
	// Drehkörper aus einem Profil [[Radius, x], …]
	const dreh = (profil, hex, innen = false) => {
		S.farbe(hex);
		for (let j = 0; j < profil.length - 1; j++) {
			const [r0, x0] = profil[j], [r1, x1] = profil[j + 1];
			let nr = x1 - x0, nx = -(r1 - r0); const l = Math.hypot(nr, nx) || 1; nr /= l; nx /= l;
			if (innen) { nr = -nr; nx = -nx; }
			for (let k = 0; k < N; k++) {
				const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2;
				const n0 = [nx, nr * Math.cos(a0), nr * Math.sin(a0)], n1 = [nx, nr * Math.cos(a1), nr * Math.sin(a1)];
				S.flaeche(pkt(r0, x0, a0), pkt(r0, x0, a1), pkt(r1, x1, a1), pkt(r1, x1, a0), n0, n1, n1, n0);
			}
		}
	};
	// Reifen (von der Innenflanke über die Lauffläche zur Außenflanke); Normalen zeigen nach außen
	const xa = b / 2 - 0.01; // Außenkante der Felge
	const hell = F.rand ?? new THREE.Color(F.farbe).lerp(new THREE.Color(0xffffff), 0.35).getHex();
	if (fein) {
		// Außenflanke in drei Ringen (der mittlere etwas heller: wirkt wie die Beschriftung des Reifens)
		const RL = R - (M.profil?.tief ?? 0); // Lauffläche zwischen den Stollen
		const fh = RL - 0.028 - rf, f1 = rf + fh * 0.38, f2 = rf + fh * 0.72, xF = r => b / 2 - 0.012 + 0.012 * (r - rf) / fh;
		dreh([[rf, xF(rf)], [f1, xF(f1) + 0.003]], FARBE.reifen, true); dreh([[f1, xF(f1) + 0.003], [f2, xF(f2) + 0.003]], 0x1b1b1e, true); dreh([[f2, xF(f2) + 0.003], [RL - 0.028, b / 2]], FARBE.reifen, true);
		dreh([[RL - 0.028, b / 2], [RL - 0.012, b / 2 - 0.006], [RL - 0.003, b / 2 - 0.018], [RL, b / 2 - 0.035]], 0x111113, true); // runde Reifenschulter
		const q0 = b / 2 - 0.035, rille = 0.006; // Lauffläche mit drei Längsrillen
		dreh([[RL, q0], [RL, q0 * 0.56]], 0x141416, true); dreh([[RL - rille, q0 * 0.56], [RL - rille, q0 * 0.46]], 0x040405, true); dreh([[RL, q0 * 0.46], [RL, q0 * 0.05]], 0x141416, true); dreh([[RL - rille, q0 * 0.05], [RL - rille, -q0 * 0.05]], 0x040405, true);
		dreh([[RL, -q0 * 0.05], [RL, -q0 * 0.46]], 0x141416, true); dreh([[RL - rille, -q0 * 0.46], [RL - rille, -q0 * 0.56]], 0x040405, true); dreh([[RL, -q0 * 0.56], [RL, -q0], [RL - 0.028, -b / 2], [rf, -b / 2 + 0.012]], FARBE.reifen, true);
		if (M.radR > 0.4) dreh([[rf + 0.02, -b / 2 + 0.014], [0.05, -b / 2 + 0.05]], 0x0b0b0c, true); // große Räder: von innen (unter dem hohen Wagen hindurch zu sehen) geschlossen
		if (M.profil) dreh([[RL - rille - 0.001, q0], [RL - rille - 0.001, -q0]], 0x0a0a0b, true);
		if (M.profil) { // grobes Geländeprofil: versetzte Stollen, die äußeren greifen über die Schulter (Geländewagen, 29.12.2026)
			const n = M.profil.n, q = Math.PI * 2 / n, stolle = (w, x0, x1, breit, schulter, schief) => {
				const p = (r, x, a) => [x, r * Math.cos(a), r * Math.sin(a)], a0 = w - breit / 2, a1 = w + breit / 2, d = schief || 0, ru = RL - 0.004, o = [p(R, x0, a0), p(R, x1, a0 + d), p(R, x1, a1 + d), p(R, x0, a1)], u = [p(ru, x0, a0), p(ru, x1, a0 + d), p(ru, x1, a1 + d), p(ru, x0, a1)], m = [0, Math.cos(w), Math.sin(w)], t = [0, -Math.sin(w), Math.cos(w)];
				S.farbe(0x1a1a1c).platt(...o, m); S.farbe(0x0c0c0d); S.platt(o[0], o[1], u[1], u[0], t.map(v => -v)); S.platt(o[3], o[2], u[2], u[3], t); S.platt(o[0], o[3], u[3], u[0], [x0 - x1, 0, 0]);
				if (schulter) { const v = Math.sign(x1), e = [p(R - 0.05, v * (b / 2 + 0.006), a0 + d), p(R - 0.05, v * (b / 2 + 0.006), a1 + d)]; S.farbe(0x171719).platt(o[1], o[2], e[1], e[0], [v, m[1] * 0.4, m[2] * 0.4]); S.farbe(0x0c0c0d); S.platt(o[1], e[0], p(R - 0.05, v * (b / 2 - 0.01), a0 + d), u[1], t.map(z => -z)); S.platt(o[2], e[1], p(R - 0.05, v * (b / 2 - 0.01), a1 + d), u[2], t); } else S.platt(o[1], o[2], u[2], u[1], [x1 - x0, 0, 0]);
			};
			for (let i = 0; i < n; i++) for (const v of [1, -1]) { const w = i * q + (v > 0 ? 0 : q / 2); stolle(w, v * b * 0.27, v * (b / 2 - 0.004), q * (i % 2 ? 0.62 : 0.5), true, 0); stolle(w + q * 0.45, v * b * 0.035, v * b * 0.225, q * 0.52, false, v * q * 0.22); }
		}
		dreh([[rf + 0.005, xa], [rf - 0.004, xa + 0.006]], hell);                    // polierter Felgenrand
		dreh([[rf - 0.004, xa + 0.006], [rf - 0.016, xa + 0.003]], F.farbe);
		dreh([[rf - 0.016, xa + 0.003], [rf - 0.03, xa - 0.075]], F.bett ?? 0x6f747a, false); // Felgenbett (zeigt zur Achse)
		dreh([[rf - 0.03, xa - 0.075], [0.03, xa - 0.075]], 0x1a1b1d);              // dunkler Grund
		dreh([[0.125, xa - 0.058], [0.118, xa - 0.058]], 0x2a2c30); dreh([[0.118, xa - 0.058], [0.07, xa - 0.058]], 0x5a5e64); dreh([[0.07, xa - 0.055], [0.05, xa - 0.055]], 0x34363a); // Bremsscheibe mit Topf
	} else {
		dreh([[rf, b / 2 - 0.012], [R - 0.028, b / 2], [R, b / 2 - 0.035], [R, -b / 2 + 0.035], [R - 0.028, -b / 2]], FARBE.reifen, true);
		dreh([[rf + 0.004, xa], [rf - 0.016, xa + 0.004]], F.farbe);
		dreh([[rf - 0.016, xa + 0.004], [0.03, xa - 0.06]], F.bett ? new THREE.Color(F.bett).lerp(new THREE.Color(0x1a1b1d), 0.5).getHex() : 0x2c2e31);
	}
	// Speichen
	const xNabe = xa - (F.tief ?? 0.03), xRand = xa - 0.004, r0 = 0.045, r1 = rf - 0.02, dick = 0.03;
	const dunkel = new THREE.Color(F.farbe).multiplyScalar(0.45).getHex();
	const speiche = (ra, pa, wa, rb, pb, wb) => {
		const q = (r, p, v, x) => { const c = Math.cos(p), s = Math.sin(p); return [x, r * c - v * s, r * s + v * c]; };
		const xA = xNabe + (xRand - xNabe) * (ra - r0) / (r1 - r0), xB = xNabe + (xRand - xNabe) * (rb - r0) / (r1 - r0);
		const a = q(ra, pa, -wa / 2, xA), bb = q(ra, pa, wa / 2, xA), c = q(rb, pb, wb / 2, xB), d = q(rb, pb, -wb / 2, xB);
		if (!fein) { S.farbe(F.farbe).platt(a, bb, c, d, [1, 0, 0]); return; }
		{ // Speiche mit gefasten Kanten: schmale Oberseite, seitlich 6 mm tiefer auslaufend (fängt das Licht wie gegossenes Aluminium)
			const f = 0.62, v = 0.006, a2 = q(ra, pa, -wa / 2 * f, xA + v), b2 = q(ra, pa, wa / 2 * f, xA + v), c2 = q(rb, pb, wb / 2 * f, xB + v), d2 = q(rb, pb, -wb / 2 * f, xB + v), m = (pa + pb) / 2, q1 = [0.7, -Math.sin(m), Math.cos(m)];
			S.farbe(F.farbe).platt(a2, b2, c2, d2, [1, 0, 0]); S.platt(b2, bb, c, c2, q1); S.platt(a, a2, d2, d, [0.7, -q1[1], -q1[2]]);
		}
		// Flanken: fallen schräg nach hinten ab (unten breiter), das gibt der Speiche Körper
		const pm = (pa + pb) / 2, seit = [0, -Math.sin(pm), Math.cos(pm)], t = (p, v) => [p[0] - dick, p[1] + seit[1] * 0.008 * v, p[2] + seit[2] * 0.008 * v];
		S.farbe(dunkel).platt(bb, c, t(c, 1), t(bb, 1), [0.5, seit[1], seit[2]]); S.platt(a, d, t(d, -1), t(a, -1), [0.5, -seit[1], -seit[2]]);
	};
	for (let i = 0; i < F.n; i++) {
		const p = i / F.n * Math.PI * 2 + 0.3;
		if (F.typ === 'doppel') for (const v of [-1, 1]) speiche(r0, p + v * Math.asin(0.03 / r0), 0.026, r1, p + v * Math.asin(0.03 / r1), 0.022);
		else if (F.typ === 'v') for (const v of [-1, 1]) speiche(r0, p + v * 0.12, 0.03, r1, p + v * Math.PI / F.n * 0.62, 0.024);
		else if (F.typ === 'y') { speiche(r0, p, 0.05, r1 * 0.55, p, 0.04); for (const v of [-1, 1]) speiche(r1 * 0.55, p + v * 0.06, 0.03, r1, p + v * Math.PI / F.n * 0.55, 0.026); }
		else if (F.typ === 'kreuz') { const d = Math.PI / F.n; for (const v of [-1, 1]) speiche(r0, p - v * d, 0.013, r1, p + v * d, 0.015); } // Kreuzspeichen (feines Netz)
		else if (F.typ === 'turbine') { const rm = (r0 + r1) / 2; speiche(r0, p, 0.022, rm, p + 0.16, 0.026); speiche(rm, p + 0.16, 0.026, r1, p + 0.42, 0.032); } // geschwungene Flügel
		else if (F.typ === 'muscle') { speiche(r0, p, 0.05, r1, p, 0.092); speiche(r1 * 0.5, p, 0.02, r1 * 0.96, p, 0.05); } // außen breite Speichen wie bei Muscle-Cars
		else if (F.typ === 'stern') speiche(r0, p, 0.075, r1, p, 0.04);                // kräftige Sternspeichen, außen schmaler
		else if (F.typ === 'kappe') { const halb = Math.PI / F.n * 0.8; speiche(r0, p, 2 * r0 * Math.sin(halb), r1, p, 2 * r1 * Math.sin(halb)); } // Radkappe: breite Felder, dazwischen schmale dunkle Schlitze
		else speiche(r0, p, F.breit ?? 0.03, r1, p, (F.breit ?? 0.03) * 0.8);
	}
	dreh([[0.062, xNabe + 0.004], [0.0, xNabe + 0.008]], F.farbe);                // Nabe
	dreh([[0.062, xNabe - 0.02], [0.062, xNabe + 0.004]], dunkel);
	dreh([[0.028, xNabe + 0.009], [0.0, xNabe + 0.011]], FARBE.plakette);         // neutrale Nabenkappe
	if (fein) for (let i = 0; i < 5; i++) { // Radschrauben
		const w = i / 5 * Math.PI * 2 + 0.1, c = Math.cos(w), sn = Math.sin(w), r = 0.046, e = 0.007, x = xNabe + 0.0075;
		S.farbe(0x26282b).platt([x, (r - e) * c + e * sn, (r - e) * sn - e * c], [x, (r + e) * c + e * sn, (r + e) * sn - e * c], [x, (r + e) * c - e * sn, (r + e) * sn + e * c], [x, (r - e) * c - e * sn, (r - e) * sn + e * c], [1, 0, 0]);
	}
	return S;
}

// ---------- Geometrie eines Modells berechnen (einmal je Modell, wird für gleiche Autos wiederverwendet) ----------
// grob = sparsame Fassung für die geparkten Autos (welt_parkautos.js): gleiche Form, aber weniger Schnitte, gröbere Aufsätze,
// keine Feinheiten – rund 2000 bis 2500 statt 7000 Dreiecke.
function berechne(M, grob = false) {
	if (M.blech && !M.oben) blechMasse(M); // neue Hülle (blech.js): Maßkurven daraus ableiten
	const L = M.L, B = M.B, H = M.blech ? baueBlech(M, grob) : null;
	const fO = kurve(M.oben), fU = kurve(M.unten), fS = kurve(M.schulter), fB = kurve(M.breite);
	const Ra = M.radR + (M.radluft ?? 0.045), achsen = [M.vorn, M.vorn + M.radstand];
	const Z = s => L / 2 - s;
	const yUnten = s => {
		let y = fU(s);
		for (const a of achsen) { const d = s - a; if (Math.abs(d) <= Ra) y = Math.max(y, M.radR + Math.sqrt(Ra * Ra - d * d)); }
		return y;
	};
	// Ein Querschnitt (rechte Hälfte, von der Mitte unten außen herum bis zur Mitte oben): 13 Punkte [x, y]
	const ring = H ? H.ring(yUnten, fB, fO) : s => {
		const w = fB(s), yb = yUnten(s), yt = fO(s), ys = Math.min(fS(s), yt - 0.012), hs = ys - yb;
		const c = Math.min(M.woelbung ?? 0.035, 0.6 * (yt - ys)), h = yt - c - ys, tin = h * (M.einzug ?? 0.5);
		const xg = w - 0.04, xr = Math.max(0.05, xg - tin - 0.10);
		// Die Flanke richtet sich nach dem Schweller, nicht nach dem Radausschnitt: So bleibt sie über dem Rad glatt.
		const y0 = Math.min(fU(s), yb), h0 = ys - y0, y3 = yb + Math.min(0.05, hs * 0.2);
		const y4 = Math.max(y3 + hs * 0.12, y0 + h0 * 0.42), y5 = Math.max(y4 + hs * 0.12, y0 + h0 * 0.75), y6 = Math.max(y5 + hs * 0.1, ys - Math.min(0.03, h0 * 0.1));
		return [[0, yb], [w * 0.55, yb], [w - 0.07, yb], [w - 0.02, y3], [w, y4], [w - 0.006, y5], [w - 0.02, Math.min(y6, ys - 0.004)], [xg, ys], [xg - tin, ys + h],
			[xg - tin - 0.035, ys + h + c * 0.45], [xr, ys + h + c * 0.78], [xr * 0.82, yt - c * 0.2], [0, yt]];
	};
	// Feiner Querschnitt für die sichtbare Hülle (28.12.2026): dieselben Eckpunkte, die Flanke aber mit Sicke, Türkante unten und
	// ausgestelltem Radlauf. PL Punkte mehr als „ring“; Platz 0–2 und ab 7 + PL sind dieselben. sicke = [[s, y], …] Höhe der Kante, sickeTief = Kehle darunter
	const PL = grob ? 0 : 5, K = 13 + PL, weich = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
	const fSicke = M.sicke ? kurve(M.sicke) : null, SI = M.sickeTief ?? 0.013;
	// kotfluegel = [[s, m], …]: so viel höher als die Haube stehen die Kotflügel · huefte = [[s, m], …]: so viel breiter wird die Flanke dort
	const fKot = M.kotfluegel ? kurve(M.kotfluegel) : null, fHuefte = M.huefte ? kurve(M.huefte) : null;
	const staerke = s => weich(0.3, 0.85, s) * weich(0.12, 0.5, L - s), haubeK = s => (M.haubenkante ?? 1) * weich(0.14, 0.45, s) * weich(0.03, 0.14, M.frontscheibe[0] - s);
	const ringF = grob ? ring : s => {
		const r = ring(s), hf = fHuefte ? fHuefte(s) : 0, w = fB(s), yb = yUnten(s), kf = fKot ? fKot(s) : 0, ys = r[7][1] + kf, y0 = Math.min(fU(s), yb), f = staerke(s), t = SI * f, yl = y0 + 0.17, yc = Math.min(fSicke ? fSicke(s) : ys - 0.135, ys - 0.03);
		const xVon = linie([[y0, w - 0.03], [y0 + 0.05, w - 0.012], [yl, w - 0.003], [(yl + yc) / 2, w - 0.003 - t * 1.1], [yc - 0.016, w - 0.003 - t], [yc, w], [(yc + ys) / 2, w - 0.009], [ys - 0.012, w - 0.022], [ys, w - 0.04]]), hx = y => hf * weich(y0 + 0.05, yc - 0.05, y);
		const bogenAus = y => { let e = 0; for (const a of achsen) { const d = Math.hypot(s - a, y - M.radR); if (y > M.radR - 0.12 || Math.abs(s - a) > Ra) e = Math.max(e, 1 - weich(Ra + 0.022, Ra + 0.075, y > M.radR ? d : Math.abs(s - a))); } return e * (M.radlippe ?? 0.011); };
		const H = [yb, yb + 0.022, yb + 0.07, yl, (yl + yc) / 2, yc - 0.016, yc, (yc + ys) / 2, ys - 0.012];
		for (let i = 1; i < H.length; i++) H[i] = Math.max(H[i], H[i - 1] + 0.003);
		for (let i = H.length - 1; i >= 0; i--) H[i] = Math.min(H[i], ys - 0.003 * (H.length - i));
		const c = Math.min(M.woelbung ?? 0.035, 0.6 * (fO(s) - ys)), hk = haubeK(s), xr = r[10][0];
		return [r[0], r[1], r[2], ...H.map((y, i) => [xVon(y) + bogenAus(y) + hx(y) - (i ? 0 : 0.006), y]), [r[7][0] + hf * 0.8, ys], [r[8][0] + hf * 0.4, r[8][1] + kf], [r[9][0], r[9][1] + kf * 0.9],
			[xr, r[10][1] - c * 0.45 * hk + kf * 0.2], [xr * (0.82 + 0.05 * hk), r[11][1] + c * 0.14 * hk], r[12]];
	};
	// Harte Kanten (getrennte Normalen): Radlauf/Schweller, Türkante, Sicke, Fensterbrüstung, Kante der Motorhaube
	const hart = (s, j) => !grob && (j === 3 || (j === 6 && staerke(s) > 0.5) || (j === 9 && staerke(s) > 0.2) || (j === 7 + PL && s > M.band[0] && s < M.band[1]) || (j === 11 + PL && haubeK(s) > 0.3));

	// Schnitte: alle Stützstellen, die Radkästen fein, sonst höchstens 10 cm Abstand an Bug und Heck. In der fast
	// geraden Wagenmitte reichen 19 cm (spart je Auto einige hundert Dreiecke, ohne dass man es sieht).
	let wichtig = [];
	for (const k of [M.oben, M.unten, M.schulter, M.breite]) for (const p of k) wichtig.push(p[0]);
	const bogen = grob ? 6 : 18;
	for (const a of achsen) { for (let i = 0; i <= bogen; i++) wichtig.push(a - Ra * Math.cos(Math.PI * i / bogen)); wichtig.push(a - Ra - 0.004, a + Ra + 0.004); if (!grob) wichtig.push(a - Ra - 0.03, a - Ra - 0.075, a + Ra + 0.03, a + Ra + 0.075); }
	wichtig.push(...M.frontscheibe, ...M.heckscheibe, ...(M.band || []));
	for (const f of M.fenster || []) for (const p of [...f.u, ...f.o]) wichtig.push(p[0]);
	for (const p of M.saeulen || []) wichtig.push(p[0], p[1]);
	if (M.schiebedach) wichtig.push(...M.schiebedach); // Öffnung im Dach [von, bis]: Die Hülle bleibt dort offen, das Glas baut das Modell selbst (challenger.js)
	wichtig = wichtig.filter(s => s >= 0 && s <= L).sort((a, b) => a - b);
	const S = [];
	for (const s of wichtig) {
		if (S.length) {
			const a = S[S.length - 1], g = s - a; if (g < 0.0025) continue;
			if (grob && g < 0.11 && s < L - 1e-6 && !achsen.some(q => Math.abs(Math.abs(s - q) - Ra) < 0.005)) continue; // grob: dichte Stützstellen auslassen (Kanten der Radausschnitte bleiben)
			const mitte = a > 1.25 && s < L - 0.95;
			const n = Math.ceil(g / (grob ? (mitte ? 0.55 : 0.24) : mitte ? 0.19 : 0.1) - 1e-6); for (let k = 1; k < n; k++) S.push(a + g * k / n);
		}
		S.push(s);
	}
	// Drei Sätze von Sammlern: gem = steckt im Nah- und im Fernmodell (Hülle, Leuchten, Grill …) · nurFern = nur fern
	// (einfache Spiegel) · nurNah = Feinheiten, die man nur aus der Nähe sieht (Innenraum, Spiegel, Wischer, Fugen …).
	// „sam“ zeigt auf den Satz, in den gerade gebaut wird.
	const TEILE = ['lack', 'glas', 'trim', 'chrom', 'lichtV', 'lichtH', 'kz', 'stoff', 'klar']; // stoff: mattes Gewebe (Cabrio-Verdeck), eigenes Material ohne Spiegelung
	const satz = () => Object.fromEntries(TEILE.map(t => [t, new Sammler()]));
	const gem = satz(), nurFern = satz(), nurNah = satz();
	let sam = gem;

	const innenS = new Sammler();
	if (H) H.zusammen(M, gem, nurNah, innenS);
	const alt = () => { // Hülle aus Querschnitten (Sport-, Driftwagen, Challenger)
	// Gitterpunkte und geglättete Normalen
	const P = S.map(s => ringF(s).map(q => [q[0], q[1], Z(s)]));
	const leer = () => S.map(() => Array.from({ length: K }, () => [0, 0, 0])), Nn = leer(), Nu = leer(); // Nn = Normale für die Fläche über dem Punkt, Nu = für die darunter
	for (let i = 0; i < S.length - 1; i++) for (let j = 2; j < K - 1; j++) {
		if (S[i + 1] - S[i] < 0.0045) continue; // Kante des Radausschnitts nicht mitglätten
		const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1];
		const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
		const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
		for (const q of [Nn[i][j], Nn[i + 1][j], Nu[i + 1][j + 1], Nu[i][j + 1]]) { q[0] += n[0]; q[1] += n[1]; q[2] += n[2]; }
	}
	S.forEach((s, i) => { for (let j = 0; j < K; j++) if (!hart(s, j) || !Nn[i][j].some(v => v) || !Nu[i][j].some(v => v)) { const a = Nn[i][j], b = Nu[i][j]; for (let q = 0; q < 3; q++) a[q] = b[q] = a[q] + b[q]; } });
	for (const reihe of [...Nn, ...Nu]) reihe.forEach((n, j) => {
		if (j === 0 || j === K - 1) n[0] = 0;
		if (!n[0] && !n[1] && !n[2]) n[1] = j < 6 + PL ? -1 : 1;
		const l = Math.hypot(n[0], n[1], n[2]) || 1; n[0] /= l; n[1] /= l; n[2] /= l;
	});
	// Himmel und Säulenverkleidung: dieselbe Hülle 12 mm nach innen in dunklem Grau, sonst wäre der Innenraum in Wagenfarbe
	const innenHaut = (a, b, c, d, n) => { const v = Math.abs(n[0]) > 0.6 ? p => [p[0] - Math.sign(n[0]) * 0.014, p[1], p[2]] : p => [p[0] - n[0] * 0.012, p[1] - n[1] * 0.012, p[2] - n[2] * 0.012]; innenS.farbe(M.himmel ?? 0x33353a).platt(v(a), v(b), v(c), v(d), [-n[0], -n[1], -n[2]], true); };
	for (let i = 0; i < S.length - 1; i++) {
		const sm = (S[i] + S[i + 1]) / 2;
		for (let j = 0; j < K - 1; j++) {
			let ziel = sam.lack;
			if (j < 2) { // Unterboden dunkel; an Bug und Heck ist die Unterseite der Stoßstange lackiert
				const ende = sm < 0.4 ? 1 : sm > L - 0.4 ? -1 : 0, j1 = grob ? 2 : j + 1; if (grob && j) continue; // grob: Unterboden in einem Stück
				(ende ? sam.lack : sam.trim.farbe(FARBE.plastik)).platt(P[i][j], P[i + 1][j], P[i + 1][j1], P[i][j1], [0, -1, ende * 0.5], true); continue;
			}
			else if (j === 7 + PL && zwischen(sm, M.band)) continue;                    // Seitenfenster-Band kommt unten extra
			else if (j === 11 + PL && M.schiebedach && !grob && zwischen(sm, M.schiebedach)) { nurFern.trim.farbe(FARBE.glanz).flaeche(P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1], Nn[i][j], Nn[i + 1][j], Nu[i + 1][j + 1], Nu[i][j + 1], true); continue; } // Schiebedach: nah offen, fern dunkles Glas
			else if ((j >= 10 + PL && zwischen(sm, M.frontscheibe)) || (j >= 11 + PL && zwischen(sm, M.heckscheibe))) ziel = sam.glas;
			if (!grob && j === 2 && achsen.some(a => Math.abs(sm - a) < Ra + 0.003)) { // Kante des Radausschnitts: schwarze Radhausschale, zeigt zum Rad
				const a = achsen.find(q => Math.abs(sm - q) < Ra + 0.003), y = (P[i][3][1] + P[i + 1][3][1]) / 2; sam.trim.farbe(0x101012).platt(P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1], [0, M.radR - y - 0.001, sm - a], true); continue;
			}
			ziel.flaeche(P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1], Nn[i][j], Nn[i + 1][j], Nu[i + 1][j + 1], Nu[i][j + 1], true);
			if (!grob && ziel === sam.lack && j >= 3 && sm > M.frontscheibe[0] - 0.6 && sm < M.heckscheibe[1]) innenHaut(P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1], Nn[i][j]);
		}
	}
	// Abschluss vorn und hinten
	for (const [i, nz] of [[0, 1], [S.length - 1, -1]]) for (let j = 0; j < K - 1; j++) sam.lack.platt(P[i][j], P[i][j + 1], sp(P[i][j + 1]), sp(P[i][j]), [0, 0, nz]);

	return innenHaut; };
	const zwischen = (s, b) => s > b[0] && s < b[1], innenHaut = H ? null : alt();

	// Seiten der Fahrgastzelle: Fenster (Glas), Säulen und Rahmen. t = 0 Fensterbrüstung … 1 Dachkante
	const seite = (s, t) => {
		const r = ring(s), a = r[7], b = r[8], h = b[1] - a[1];
		return [a[0] + (b[0] - a[0]) * t + 0.016 * Math.sin(Math.PI * t) * Math.min(1, h / 0.3), a[1] + h * t, Z(s)];
	};
	const seiteN = (s, t) => {
		const e = 0.01, a = seite(s - e, t), b = seite(s + e, t), c = seite(s, Math.max(0, t - e)), d = seite(s, Math.min(1, t + e));
		const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
		const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
		return [n[0] / l, n[1] / l, n[2] / l];
	};
	const fenster = (M.fenster || []).map(f => ({ u: linie(f.u), o: linie(f.o), s0: f.u[0][0], s1: f.u[f.u.length - 1][0] }));
	// Leiste an der Fensterbrüstung (rundum = auch an der Oberkante) für ein Stück sa…sb des Fensters f
	const leiste = (zielS, f, sa, sb, rundum, raus = 0.004) => {
		const dick = s => 0.018 / Math.max(0.05, ring(s)[8][1] - ring(s)[7][1]), da = dick(sa), db = dick(sb);
		const ua = f.u(sa), ub = f.u(sb), oa = Math.max(ua, f.o(sa)), ob = Math.max(ub, f.o(sb));
		feld(zielS, sa, sb, ua - da, ua, ub - db, ub, 1, raus);
		if (rundum) feld(zielS, sa, sb, oa, Math.min(1, oa + da * 0.8), ob, Math.min(1, ob + db * 0.8), 1, raus);
	};
	const fensterStuecke = (tu) => { // alle Hüllen-Abschnitte, in denen ein Seitenfenster liegt
		if (!H) for (let i = 0; i < S.length - 1; i++) {
			const sa = S[i], sb = S[i + 1], sm = (sa + sb) / 2;
			if (!zwischen(sm, M.band)) continue;
			const f = fenster.find(q => sm > q.s0 && sm < q.s1);
			if (f && !(f.o(sa) - f.u(sa) < 0.01 && f.o(sb) - f.u(sb) < 0.01)) tu(f, sa, sb);
		}
	};
	const feld = (ziel, sa, sb, ta0, ta1, tb0, tb1, reihen, raus = 0) => {
		for (let r = 0; r < reihen; r++) {
			const k0 = r / reihen, k1 = (r + 1) / reihen;
			const ecken = [[sa, ta0 + (ta1 - ta0) * k0], [sb, tb0 + (tb1 - tb0) * k0], [sb, tb0 + (tb1 - tb0) * k1], [sa, ta0 + (ta1 - ta0) * k1]];
			const n = ecken.map(e => seiteN(e[0], e[1])), p = ecken.map((e, q) => { const o = seite(e[0], e[1]); return [o[0] + n[q][0] * raus, o[1] + n[q][1] * raus, o[2] + n[q][2] * raus]; });
			ziel.flaeche(p[0], p[1], p[2], p[3], n[0], n[1], n[2], n[3], true);
		}
	};
	if (!H) for (let i = 0; i < S.length - 1; i++) {
		const sa = S[i], sb = S[i + 1], sm = (sa + sb) / 2;
		if (!zwischen(sm, M.band)) continue;
		const f = fenster.find(q => sm > q.s0 && sm < q.s1);
		const schwarz = (M.saeulen || []).some(q => zwischen(sm, q));
		const rahmen = () => schwarz ? sam.trim.farbe(FARBE.glanz) : sam.lack;
		if (!grob) { const u0 = f ? f.u(sa) : 1, u1 = f ? f.u(sb) : 1, o0 = f ? Math.max(u0, f.o(sa)) : 1, o1 = f ? Math.max(u1, f.o(sb)) : 1, e = (s, t) => seite(s, t), n = seiteN(sm, 0.5); for (const [a, b, c, d] of [[0, 0, u1, u0], [o0, o1, 1, 1]]) if (c - b > 0.01 || d - a > 0.01) innenHaut(e(sa, a), e(sb, b), e(sb, c), e(sa, d), n); }
		if (!f || (f.o(sa) - f.u(sa) < 0.01 && f.o(sb) - f.u(sb) < 0.01)) { if (schwarz && !grob) { feld(rahmen(), sa, sb, 0, 0.9, 0, 0.9, 2); feld(sam.lack, sa, sb, 0.9, 1, 0.9, 1, 1); } else feld(rahmen(), sa, sb, 0, 1, 0, 1, grob ? 1 : 2); continue; }
		const ua = f.u(sa), ub = f.u(sb), oa = Math.max(ua, f.o(sa)), ob = Math.max(ub, f.o(sb));
		feld(rahmen(), sa, sb, 0, ua, 0, ub, 1); feld(sam.glas, sa, sb, ua, oa, ub, ob, grob ? 1 : 2); feld(rahmen(), sa, sb, oa, 1, ob, 1, 1);
		if (M.fensterChrom) leiste(sam.chrom.farbe(M.fensterChrom.farbe ?? FARBE.chrom), f, sa, sb, M.fensterChrom.rundum); // Zierleiste
	}

	// Zielkörper für die Strahlen: die Hülle, wie sie bis hier steht
	const zP = new Float32Array([...sam.lack.p, ...sam.glas.p, ...sam.trim.p]), zN = new Float32Array([...sam.lack.n, ...sam.glas.n, ...sam.trim.n]), zAnz = zP.length / 9;
	const zU = new Float32Array(zAnz), zO = new Float32Array(zAnz); // unterste und oberste Höhe je Dreieck: waagerechte Strahlen prüfen nur die passenden (28.12.2026, rund zehnmal schneller als der THREE.Raycaster)
	for (let i = 0; i < zAnz; i++) { const q = i * 9; zU[i] = Math.min(zP[q + 1], zP[q + 4], zP[q + 7]); zO[i] = Math.max(zP[q + 1], zP[q + 4], zP[q + 7]); }
	// Trifft ein Strahl von (ox, y, oz) in Richtung (dx, 0, dz) die Hülle? → Ort (um versatz nach außen gerückt) und Normale
	// neig > 0: Der Strahl fällt schräg von oben ein (1 = 45°), so legen sich Scheinwerfer auf die Oberseite der Kotflügel
	const treffer = (ox, y, oz, dx, dz, versatz, neig = 0) => {
		const l = Math.hypot(dx, neig, dz), rx = dx / l, ry = -neig / l, rz = dz / l, oy = y + 1.2 * neig;
		let nah = Infinity, wo = -1, bu = 0, bv = 0;
		for (let i = 0; i < zAnz; i++) {
			if (zU[i] > oy || (neig === 0 && zO[i] < oy)) continue;
			const q = i * 9, ax = zP[q], ay = zP[q + 1], az = zP[q + 2], ex = zP[q + 3] - ax, ey = zP[q + 4] - ay, ez = zP[q + 5] - az, fx = zP[q + 6] - ax, fy = zP[q + 7] - ay, fz = zP[q + 8] - az;
			const px = ry * fz - rz * fy, py = rz * fx - rx * fz, pz = rx * fy - ry * fx, det = ex * px + ey * py + ez * pz; if (det > -1e-12 && det < 1e-12) continue;
			const tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue;
			const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (rx * qx + ry * qy + rz * qz) / det; if (v < 0 || u + v > 1) continue;
			const w = (fx * qx + fy * qy + fz * qz) / det; if (w > 0 && w < nah) { nah = w; wo = i * 9; bu = u; bv = v; }
		}
		if (wo < 0) return null;
		const c = 1 - bu - bv, n = [0, 1, 2].map(k => zN[wo + k] * c + zN[wo + 3 + k] * bu + zN[wo + 6 + k] * bv), nl = Math.hypot(...n) || 1, sg = n[0] * rx + n[1] * ry + n[2] * rz > 0 ? -1 / nl : 1 / nl;
		n[0] *= sg; n[1] *= sg; n[2] *= sg;
		return { p: [ox + rx * nah + n[0] * versatz, oy + ry * nah + n[1] * versatz, oz + rz * nah + n[2] * versatz], n };
	};
	// Wo erreicht die Draufsicht (halbe Breite) den Wert u? → s, vom Bug bzw. vom Heck her gesucht (Halbierung)
	const sBeiBreite = (u, hinten) => {
		const ende = hinten ? L : 0, sinn = hinten ? -1 : 1;
		if (fB(ende) >= u) return ende;
		let a = 0, b2 = 1.2; // Abstand vom Wagenende: bei a ist es schmaler als u, bei b2 breiter
		if (fB(ende + sinn * b2) < u) return ende + sinn * b2;
		for (let i = 0; i < 22; i++) { const m = (a + b2) / 2; if (fB(ende + sinn * m) < u) a = m; else b2 = m; }
		return ende + sinn * b2;
	};
	// Spalte {x, y0, y1} = von vorn (bzw. hinten) gesehen · {s, y0, y1} = von der Seite gesehen ·
	// {u, y0, y1} = um die runde Ecke herum: u = Abstand von der Wagenmitte, der Strahl kommt senkrecht zur Draufsicht
	// (für Leuchten und Lufteinlässe, die von der Front in die Seite laufen)
	const strahlVon = (c, hinten) => {
		if (c.s !== undefined) return { ox: B / 2 + 1, oz: Z(c.s), dx: -1, dz: 0, y0: c.y0, y1: c.y1 };
		if (c.u !== undefined) {
			const v = Math.sign(c.u) || 1, u = Math.abs(c.u), s = sBeiBreite(u, hinten), e = 0.012;
			let nx = 2 * e, nz = fB(s + e) - fB(s - e);
			if (s <= 0 || s >= L) { nx = 0; nz = hinten ? -1 : 1; }
			const l = Math.hypot(nx, nz); nx /= l; nz /= l;
			return { ox: v * (u + nx * 1.2), oz: Z(s) + nz * 1.2, dx: -v * nx, dz: -nz, y0: c.y0, y1: c.y1 };
		}
		return { ox: c.x, oz: hinten ? -L / 2 - 1 : L / 2 + 1, dx: 0, dz: hinten ? 1 : -1, y0: c.y0, y1: c.y1 };
	};

	const k = {
		M, L, B, H, ring, Z, FARBE, fO, fB, treffer, achsen, Ra, grob, get sam() { return sam; },
		// Fläche aus Spalten auf die Hülle legen. teil = Zwischenschritte je Spaltenpaar, reihen = Schritte in der Höhe
		fleck(mat, farbe, spalten, o = {}) {
			const flanke = !grob && spalten.every(c => c.s !== undefined) && spalten[spalten.length - 1].s - spalten[0].s > 0.25; // lange Flächen auf der Flanke feiner unterteilen, sonst schneidet die Sicke hindurch
			const { hinten = false, mitte = false } = o, roh0 = (o.versatz ?? 0.008) + (flanke ? 0.002 : 0), versatz = roh0 > 0.008 ? 0.008 + (roh0 - 0.008) * 2 : roh0; // Abstand der Schichten gestreckt (28.12.2026), damit gewölbte Flächen nicht durcheinander stechen
			const reihen = grob ? Math.max(1, Math.ceil(Math.max(...spalten.map(c => c.y1 - c.y0)) / 0.16)) : flanke ? Math.max(1, Math.ceil(Math.max(...spalten.map(c => c.y1 - c.y0)) / 0.025)) : o.reihen ?? Math.max(1, Math.ceil(Math.max(...spalten.map(c => c.y1 - c.y0)) / 0.045));
			const roh = spalten.map(c => strahlVon(c, hinten)), sp2 = [];
			roh.forEach((a, i) => {
				sp2.push(a); const b = roh[i + 1]; if (!b) return;
				const teil = grob ? (a.dx !== b.dx ? 3 : Math.max(1, Math.ceil(Math.hypot(a.ox - b.ox, a.oz - b.oz) / 0.22))) : flanke ? Math.max(1, Math.ceil(Math.abs(a.oz - b.oz) / 0.045)) : o.teil ?? (a.dx !== b.dx ? 5 : Math.max(1, Math.ceil(Math.hypot(a.ox - b.ox, a.oz - b.oz) / 0.09)));
				for (let q = 1; q < teil; q++) { const t = q / teil, m = {}; for (const key in a) m[key] = a[key] + (b[key] - a[key]) * t; sp2.push(m); }
			});
			const gitter = sp2.map(c => { const r = []; for (let j = 0; j <= reihen; j++) r.push(treffer(c.ox, c.y0 + (c.y1 - c.y0) * j / reihen, c.oz, c.dx, c.dz, versatz, o.neig)); return r; });
			const zielS = sam[mat].farbe(farbe);
			for (let i = 0; i < gitter.length - 1; i++) for (let j = 0; j < reihen; j++) {
				const a = gitter[i][j], b = gitter[i + 1][j], c = gitter[i + 1][j + 1], d = gitter[i][j + 1];
				if (a && b && c && d) zielS.flaeche(a.p, b.p, c.p, d.p, a.n, b.n, c.n, d.n, !mitte);
			}
		},
		// Abgewandeltes Markenemblem (embleme.js) mittig auf Grill bzw. Heck, nur im Nahmodell (Sammler nurNah, kein eigener Zeichenaufruf).
		// Gibt false zurück, wenn es die Marke nicht gibt oder die Hülle an der Stelle nicht getroffen wird.
		emblem(marke, y, hinten = false, mass = 1, vor = 0) { // vor = Abstand zusätzlich nach vorn, dann blickt es fast gerade nach vorn
			const c = strahlVon({ x: 0, y0: y, y1: y }, hinten), t = treffer(c.ox, y, c.oz, c.dx, c.dz, EMBLEM_VERSATZ);
			if (t && vor) { const r = hinten ? -1 : 1; t.p = [t.p[0], t.p[1], t.p[2] + r * vor]; t.n = [0, 0.17, 0.985 * r]; }
			return !!t && zeichneEmblem(marke, t.p, t.n, nurNah, mass);
		},
		// Runde Fläche (Nebelleuchte, Auspuff, Plakette): m = {x | s, y, r}
		kreis(mat, farbe, m, o = {}) {
			const n = grob ? 4 : o.n ?? 8, sp2 = [];
			for (let i = 0; i <= n; i++) {
				const w = Math.PI * i / n, v = -m.r * Math.cos(w), hh = m.r * Math.sin(w);
				sp2.push(m.s !== undefined ? { s: m.s + v, y0: m.y - hh, y1: m.y + hh } : m.u !== undefined ? { u: m.u + v, y0: m.y - hh, y1: m.y + hh } : { x: m.x + v, y0: m.y - hh, y1: m.y + hh });
			}
			if (grob && m.r < 0.02) return; // winzige Punkte (Parksensoren) entfallen
			k.fleck(mat, farbe, sp2, { ...o, reihen: o.reihen ?? 2, teil: 1 });
		},
		// Schmaler Streifen entlang einer Linie. punkte = [[s, y], …] (Seite) oder mit o.typ 'x' [[x, y], …] (vorn/hinten)
		strich(mat, farbe, punkte, breit = 0.012, o = {}) {
			// o.rechts = nur auf der rechten Wagenseite (z. B. Tankklappe); sonst links und – ohne o.mitte – gespiegelt
			const { typ = 's', hinten = false, mitte = false, versatz = 0.004, rechts = false } = o, zielS = sam[mat].farbe(farbe), paare = [];
			if (grob) { if (breit < 0.009) return; breit = Math.max(breit, 0.014); if (punkte.length > 4) punkte = punkte.filter((p, i) => i % 3 === 0 || i === punkte.length - 1); } // grob: Fugen breiter und mit weniger Stücken
			else if (!mitte) { // fein: lange Stücke unterteilen, damit die Fuge der gewölbten Flanke folgt und an der Sicke nicht verschwindet
				const f2 = [punkte[0]]; for (let i = 1; i < punkte.length; i++) { const a = punkte[i - 1], b = punkte[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.035)); for (let q = 1; q <= n; q++) f2.push([a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n]); } punkte = f2;
			}
			punkte.forEach((p, i) => {
				const a = punkte[Math.max(0, i - 1)], b = punkte[Math.min(punkte.length - 1, i + 1)];
				let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
				const paar = [-1, 1].map(v => {
					const u = p[0] - ty * breit / 2 * v, y = p[1] + tx * breit / 2 * v, c = strahlVon(typ === 's' ? { s: u } : { x: u }, hinten);
					return treffer(c.ox, y, c.oz, c.dx, c.dz, versatz);
				});
				paare.push(paar);
			});
			for (let i = 0; i < paare.length - 1; i++) {
				const [a, d] = paare[i], [b, c] = paare[i + 1];
				if (!(a && b && c && d)) continue;
				if (rechts) zielS.flaeche(sp(a.p), sp(b.p), sp(c.p), sp(d.p), sp(a.n), sp(b.n), sp(c.n), sp(d.n));
				else zielS.flaeche(a.p, b.p, c.p, d.p, a.n, b.n, c.n, d.n, !mitte);
			}
		},
		// Kasten: groesse [x, y, z], ort [x, y, s]
		kasten(mat, farbe, g, ort, o = {}) {
			const geo = new THREE.BoxGeometry(g[0], g[1], g[2]);
			if (o.rx) geo.rotateX(o.rx); if (o.rz) geo.rotateZ(o.rz); if (o.ry) geo.rotateY(o.ry);
			geo.translate(ort[0], ort[1], Z(ort[2]));
			sam[mat].farbe(farbe).geo(geo, o.spiegeln ?? ort[0] !== 0);
		},
		// Radlauf-Verbreiterung (Kunststoff) um beide Radkästen, steht etwas vor
		radlauf(farbe, breit = 0.07, raus = 0.012) {
			for (const a of achsen) {
				const sp2 = [], n = grob ? 7 : 14;
				for (let i = 0; i <= n; i++) {
					const w = Math.PI * i / n, c = -Math.cos(w), sn = Math.sin(w);
					sp2.push([[a + (Ra - 0.004) * c, M.radR + (Ra - 0.004) * sn], [a + (Ra + breit) * c, M.radR + (Ra + breit) * sn], [a + (Ra + 0.035) * c, M.radR + (Ra + 0.035) * sn]]);
				}
				const yU = fU(a) + 0.045;
				sp2.unshift([[a - Ra + 0.004, yU], [a - Ra - breit, yU], [a - Ra - 0.035, yU]]); sp2.push([[a + Ra - 0.004, yU], [a + Ra + breit, yU], [a + Ra + 0.035, yU]]);
				// Die innere Kante liegt genau am Radausschnitt; ihren Abstand von der Wagenmitte nimmt sie von einem Punkt etwas weiter außen
				const tr = sp2.map(q => {
					const i2 = treffer(B / 2 + 1, q[2][1], Z(q[2][0]), -1, 0, raus), au = treffer(B / 2 + 1, q[1][1], Z(q[1][0]), -1, 0, raus);
					return [i2 && { p: [i2.p[0], q[0][1], Z(q[0][0])], n: i2.n }, au];
				});
				const zielS = sam.trim.farbe(farbe);
				for (let i = 0; i < tr.length - 1; i++) {
					const [p0, p1] = tr[i], [q0, q1] = tr[i + 1];
					if (p0 && p1 && q0 && q1) {
						zielS.flaeche(p0.p, q0.p, q1.p, p1.p, p0.n, q0.n, q1.n, p1.n, true);
						// Kante nach innen zum Radkasten, damit die Verbreiterung nicht schwebt
						const e = p => [p[0] - 0.03, p[1], p[2]];
						zielS.flaeche(p0.p, q0.p, e(q0.p), e(p0.p), p0.n, q0.n, q0.n, p0.n, true);
					}
				}
			}
		},
		// Dachreling von s0 bis s1; hoch = Abstand über dem Dach (0 = aufliegend)
		reling(mat, farbe, s0, s1, hoch = 0.012) {
			const zielS = sam[mat].farbe(farbe), n = Math.max(4, Math.round((s1 - s0) / 0.18)), ringe = [];
			for (let i = 0; i <= n; i++) {
				const s = s0 + (s1 - s0) * i / n, r = ring(s)[9], t = Math.sin(Math.PI * i / n), heb = hoch * Math.min(1, t * 5);
				const x = r[0] - 0.012, y = r[1] + 0.004 + heb, z = Z(s), b = 0.016, h = 0.026;
				ringe.push([[x - b, y, z], [x + b, y, z], [x + b, y + h, z], [x - b, y + h, z], [x - b, r[1] - 0.004, z], [x + b, r[1] - 0.004, z]]);
			}
			for (let i = 0; i < n; i++) {
				const a = ringe[i], b = ringe[i + 1];
				zielS.platt(a[3], a[2], b[2], b[3], [0, 1, 0], true); zielS.platt(a[1], a[2], b[2], b[1], [1, 0, 0], true); zielS.platt(a[0], a[3], b[3], b[0], [-1, 0, 0], true);
				if (hoch > 0.02) zielS.platt(a[0], a[1], b[1], b[0], [0, -1, 0], true);
				// Füße: vorn, hinten und in der Mitte reicht die Reling bis aufs Dach
				if (hoch > 0.02 && (i === 0 || i === n - 1 || i === Math.floor(n / 2))) { zielS.platt(a[5], a[1], b[1], b[5], [1, 0, 0], true); zielS.platt(a[4], a[0], b[0], b[4], [-1, 0, 0], true); }
			}
			zielS.platt(ringe[0][4], ringe[0][5], ringe[0][2], ringe[0][3], [0, 0, 1], true); zielS.platt(ringe[n][4], ringe[n][5], ringe[n][2], ringe[n][3], [0, 0, -1], true);
		},
		// Haifischflossen-Antenne auf dem Dach
		flosse(s, farbe = null) {
			const y = fO(s) - 0.004, zielS = farbe === null ? sam.lack : sam.trim.farbe(farbe);
			const a = [0.028, y, Z(s - 0.09)], b = [0.028, fO(s + 0.07) - 0.004, Z(s + 0.07)], sp1 = [0.004, y + 0.062, Z(s + 0.05)], sp0 = [0.004, y + 0.05, Z(s + 0.005)];
			zielS.platt(a, b, sp1, sp0, [1, 0.3, 0], true); zielS.platt(sp0, sp1, sp(sp1), sp(sp0), [0, 1, 0]);
			zielS.platt(a, sp0, sp(sp0), sp(a), [0, 0.5, 1]); zielS.platt(b, sp1, sp(sp1), sp(b), [0, 0.2, -1]);
		},
		// Stoffverdeck (Cabrio, 15.12.2026): matter anthrazitfarbener Stoff über dem Dach von s0 bis s1, zwischen den Spriegeln leicht
		// durchhängend (Falten quer), dunkler Keder an der Dachkante, Quernähte über den Spriegeln
		verdeck(s0, s1, farbe = 0x57595e) {
			const mal = hex => sam.stoff.farbe(hex), stoffF = farbe, nahtF = 0x0c0d0e, n = Math.max(8, Math.round((s1 - s0) / 0.05)), BUEGEL = (s1 - s0) / 4, P = [];
			const hebe = s => { const q = ((s - s0) % BUEGEL) / BUEGEL; return 0.016 - 0.012 * Math.sin(Math.PI * q); };
			const quer = s => ring(s).slice(8).map(([x, y], j) => [x + (j === 0 ? 0.004 : 0), y + hebe(s) * (j === 0 ? 0.5 : 1), Z(s)]);
			for (let i = 0; i <= n; i++) P.push(quer(s0 + (s1 - s0) * i / n));
			for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) mal(j === 0 ? nahtF : stoffF).platt(P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1], [0, 1, 0], true); // Farbe je Fläche setzen (ein Sammler: sonst gewinnt die letzte)
			for (let b = 1; b < 4; b++) { const s = s0 + b * BUEGEL, a = quer(s), c = quer(s + 0.014); for (let j = 1; j < 4; j++) { const up = p => [p[0], p[1] + 0.003, p[2]]; mal(nahtF).platt(up(a[j]), up(c[j]), up(c[j + 1]), up(a[j + 1]), [0, 1, 0], true); } }
		},
		// Dachkantenspoiler: verlängert das Dach ab s0 um laenge nach hinten
		spoiler(s0, laenge, senkung = 0.02, farbeUnten = FARBE.glanz) {
			const r = ring(s0), z0 = Z(s0), z1 = Z(s0 + laenge);
			for (let j = 8; j < 12; j++) {
				const a = [r[j][0], r[j][1], z0], b = [r[j + 1][0], r[j + 1][1], z0];
				const f = j === 8 ? 0.55 : 1, c = [b[0], b[1] - senkung, z1], d = [a[0], a[1] - senkung - (j === 8 ? 0.01 : 0), z0 + (z1 - z0) * f];
				sam.lack.platt(a, b, c, d, [0, 1, 0], true);
				const u = p => [p[0], p[1] - 0.028, p[2]];
				sam.trim.farbe(farbeUnten).platt(d, c, u(c), u(d), [0, 0, -1], true);
				sam.trim.platt(u(d), u(c), [b[0], b[1] - 0.06, z0], [a[0], a[1] - 0.06, z0], [0, -1, 0], true);
			}
		},
		// Kennzeichen vorn und hinten (Bild kommt je Auto als Material). y = Mitte der Tafel
		kennzeichen(yVorn, yHinten) {
			for (const [y, hinten] of [[yVorn, false], [yHinten, true]]) {
				const v = hinten ? -1 : 1; let zMax = -Infinity, zU = null, zO = null;
				for (const x of [-0.24, 0, 0.24]) for (const dy of [-0.05, 0.05]) {
					const t = treffer(x, y + dy, v * (L / 2 + 1), 0, -v, 0); if (!t) continue;
					zMax = Math.max(zMax, t.p[2] * v); if (x === 0) { if (dy < 0) zU = t.p[2]; else zO = t.p[2]; }
				}
				if (zMax === -Infinity) continue;
				const neig = zU !== null && zO !== null ? THREE.MathUtils.clamp((zO - zU) / 2, -0.03, 0.03) : 0; // Tafel folgt der Neigung der Fläche
				const z = v * (zMax + 0.024), q = (x, dy) => [x, y + dy, z + (dy > 0 ? neig : -neig)];
				const e = [q(-0.26 * v, -0.055), q(0.26 * v, -0.055), q(0.26 * v, 0.055), q(-0.26 * v, 0.055)], n = [0, 0, v];
				sam.kz.quad(e[0], e[1], e[2], e[3], n, n, n, n); sam.kz.uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
			}
		},
	};
	M.details?.(k);

	// Außenspiegel fürs Fernmodell: ein einfacher Körper
	sam = nurFern;
	if (M.spiegel) {
		const s = M.spiegel.s, y = M.spiegel.y, x = M.spiegel.aussen ? M.spiegel.aussen - 0.24 : fB(s) - 0.04;
		const kopf = new THREE.SphereGeometry(1, 6, 4); kopf.scale(0.095, 0.062, 0.05); kopf.translate(x + 0.115, y + 0.02, Z(s) - 0.01);
		sam.lack.geo(kopf.toNonIndexed(), true);
	}
	M.fernTeile?.(k); // Teile, die es im Nahmodell als eigene bewegliche Netze gibt (Lufthutze), hier fest
	// Tiefenschatten: Lack wird zum Schweller hin, in den Radläufen und unter Bug und Heck dunkler (Farbe je Eckpunkt)
	const tiefenschatten = q => {
		for (let i = 0; i < q.p.length; i += 3) {
			const y = q.p[i + 1], s = L / 2 - q.p[i + 2]; let v = 0.66 + 0.34 * weich(fU(s) - 0.02, fU(s) + 0.24, y);
			for (const a of achsen) v = Math.min(v, 0.6 + 0.4 * weich(Ra - 0.02, Ra + 0.09, Math.hypot(s - a, y - M.radR)));
			if (q.n[i + 1] < -0.3) v *= M.blech ? 0.72 : 0.8;
			q.c[i] *= v; q.c[i + 1] *= v; q.c[i + 2] *= v;
		}
		return q;
	};
	// Radhäuser: dunkler Kasten zwischen den Rädern, damit man nicht durchs Auto sieht
	sam = gem;
	for (const a of achsen) k.kasten('trim', 0x0b0b0c, [(M.spur - 0.16) * 2, Math.min(Ra + M.radR - 0.02, fO(a) - 0.09) - (M.radhausU ?? 0.12), Ra * 2 - 0.04], [0, (Math.min(Ra + M.radR - 0.02, fO(a) - 0.09) + (M.radhausU ?? 0.12)) / 2, a]);
	if (grob) { // geparkte Autos: nur die gemeinsamen Teile, Räder einfach; Scheiben und Leuchten getrennt (bekommen eigene Farbe und eigenen Glanz)
		const rest = new Sammler().dazu(gem.trim).dazu(nurFern.trim).dazu(gem.chrom).dazu(nurFern.chrom).dazu(gem.kz, 0xdcdcd6), radGrob = baueRad(M, false, M.felge, 8);
		for (const a of achsen) for (const seite of [1, -1]) rest.dazu(radGrob, null, (x, y, z) => [seite * (x + M.spur), y + M.radR, Z(a) + seite * z], seite < 0);
		return { tiefenschatten, stoff: gem.stoff, lack: new Sammler().dazu(gem.lack).dazu(nurFern.lack), glas: gem.glas, rest, lichtV: gem.lichtV, lichtH: gem.lichtH };
	}

	// ---------- Ab hier nur noch das Nahmodell ----------
	// Einfacher Innenraum (von außen durch die Scheiben zu sehen): eigener Sammler-Satz, er kommt ganz ans Ende des Gitters „trim“.
	// So lässt er sich fürs eigene Auto in der Ego-Sicht ausblenden (dort steht der feine Innenraum aus innenraum.js), ohne zusätzlichen Zeichenaufruf.
	const einfachInnen = satz();
	sam = einfachInnen;
	// Innenraum: dunkle Platte auf Höhe der Fensterbrüstung, Armaturenbrett, Lenkrad, Lehnen mit Kopfstützen
	const sI0 = M.frontscheibe[0] + 0.05, sI1 = M.innenEnde ?? M.heckscheibe[1] - 0.05, yI = Math.min(fS(sI0 + 0.3), fS((sI0 + sI1) / 2)) - 0.03;
	const nB = M.blech ? 0.26 : 0; // neue Hülle: Der Scheibenfuß läuft außen weit nach hinten, deshalb alles schmaler und weiter hinten
	k.kasten('trim', FARBE.innen, [fB((sI0 + sI1) / 2) * 2 - 0.2 - nB * 0.3, 0.02, sI1 - sI0 - nB], [0, yI, (sI0 + sI1 + nB) / 2]);
	const teil = (hex, g, x, y, s, rx = 0) => { if (rx) g.rotateX(rx); g.translate(x, y, Z(s)); sam.trim.farbe(hex).geo(g); };
	nurNah.trim.dazu(innenS); // bleibt auch in der Ego-Sicht (dort ersetzt innenraum.js nur die einfachen Sitze)
	const bI = fB(sI0) * 2 - 0.5 - nB * 0.5;
	teil(0x17181b, rundKasten(bI, 0.12, 0.44 - nB * 0.5, 0.04), 0, yI + 0.02 - nB * 0.08, sI0 + 0.3 + nB * 0.6); teil(0x0e0f11, rundKasten(0.36, 0.07, 0.2, 0.03), M.sitzX ?? 0.37, yI + 0.1 - nB * 0.15, sI0 + 0.4 + nB * 0.4); // Armaturenbrett mit Hutze über den Instrumenten
	teil(0x07090c, rundKasten(0.24, 0.13, 0.022, 0.01), 0, yI + 0.11, sI0 + 0.5 + nB * 0.5, -0.15); teil(0x2c3d52, rundKasten(0.21, 0.105, 0.006, 0.002), 0, yI + 0.112, sI0 + 0.513 + nB * 0.5, -0.15); // Bildschirm in der Mitte
	teil(0x0c0d0f, rundKasten(0.2, 0.055, 0.03, 0.014), 0, fO(M.frontscheibe[1] - 0.12) - 0.075, M.frontscheibe[1] - 0.08); // Innenspiegel
	const zV = Z(M.sitzVorn), zH = Z(M.sitzHinten);
	const sX = M.sitzX ?? 0.37, sitze = [{ x: sX, z: zV }, { x: -sX, z: zV }, { x: 0.4, z: zH }, { x: -0.4, z: zH }, { x: 0, z: zH }];
	for (const o of sitze.slice(0, 4)) {
		const s = L / 2 - o.z + 0.19;
		// Lehne: oben schmaler, Seitenwangen nach vorn gezogen; Kopfstütze auf zwei Stangen
		const farbeS = M.sitzFarbe ?? 0x1d1e22, hS = Math.min(1, (fO(s + 0.05) - 0.07 - yI) / 0.47); // unter flachen Dächern kürzer
		teil(farbeS, rundKasten(0.48, 0.36, 0.1, 0.035, (x, y, z) => [x * (0.92 - y * 0.5), y, z + 0.055 * Math.min(1, (x / 0.22) ** 2) * (z > 0 ? 1 : 0.55)]), o.x, yI + 0.13 - 0.12 * (1 - hS), s, -0.13);
		teil(farbeS, rundKasten(0.25, 0.15, 0.09, 0.035, (x, y, z) => [x * (1 - y), y, z]), o.x, yI + 0.385 - 0.47 * (1 - hS), s + 0.035, -0.1);
		for (const v of [-0.06, 0.06]) teil(0x8b9096, new THREE.BoxGeometry(0.011, 0.07, 0.011), o.x + v, yI + 0.31 - 0.4 * (1 - hS), s + 0.03);
	}
	// Lenkrad (Fahrer sitzt links): Lage wie im feinen Innenraum (innenraum.js), damit die Hände der Figur in beiden Ansichten passen.
	// s/y = Mitte des Kranzes, neig = Neigung der Lenkradebene (rad, oben vom Fahrer weg), r = Radius bis Kranzmitte
	const sitzHuefte = M.sitzY ?? 0.5, yHaube = fO(M.frontscheibe[0]);
	const lenkrad = { x: sX, s: M.sitzVorn - 0.4, y: THREE.MathUtils.clamp(sitzHuefte + 0.4, yHaube - 0.17, yHaube - 0.13) - (sitzHuefte < 0.3 ? 0.05 : 0) - (M.lenkradTief || 0), neig: 0.4, r: 0.18 }; // 16.12.: 2 cm tiefer (Sport-/Driftwagen mit tiefem Sitz 7 cm), sonst verdeckte der Kranz die Uhren
	// Augenhöhe für die Ego-Sicht: so hoch über dem Fuß der Frontscheibe, dass man über Lenkrad und Armaturenbrett die Motorhaube sieht, aber mit Kopffreiheit unter dem Dach
	const augeY = Math.min(M.H - 0.15, Math.max(yHaube + 0.2, sitzHuefte + 0.6));
	{
		const rad = new THREE.TorusGeometry(lenkrad.r, 0.016, 4, 12); rad.rotateX(lenkrad.neig); rad.translate(lenkrad.x, lenkrad.y, Z(lenkrad.s));
		sam.trim.farbe(0x0c0d0f).geo(rad);
		k.kasten('trim', 0x0c0d0f, [0.3, 0.04, 0.03], [lenkrad.x, lenkrad.y, lenkrad.s], { spiegeln: false, rx: lenkrad.neig });
	}
	sam = nurNah;
	// Außenspiegel: Gehäuse mit flacher Rückseite, Spiegelglas, Fuß an der Tür. spiegel.kappe = Farbe der Kappe (sonst Wagenfarbe)
	if (M.spiegel) {
		const s = M.spiegel.s, y = M.spiegel.y, x = M.spiegel.aussen ? M.spiegel.aussen - 0.2 : fB(s) - 0.04, mx = M.spiegel.aussen ? M.spiegel.aussen - 0.108 : x + 0.125, my = y + 0.022, mz = Z(s) - 0.012;
		const kopf = new THREE.SphereGeometry(1, 14, 10), P = kopf.attributes.position, eckig = v => Math.sign(v) * Math.abs(v) ** 0.72; // etwas kantiger als eine Kugel
		for (let i = 0; i < P.count; i++) { // hinten flach abschneiden, unten etwas flacher, innen (zur Tür) schmaler
			let px = eckig(P.getX(i)), py = eckig(P.getY(i)), pz = eckig(P.getZ(i));
			if (pz < -0.25) pz = -0.25; if (py < -0.8) py = -0.8;
			const eng = 1 - 0.22 * Math.max(0, -px);
			P.setXYZ(i, px * 0.106, py * 0.062 * eng, pz * 0.072 * eng);
		}
		if (M.spiegel.gross) { const g = M.spiegel.gross; kopf.scale(1 + (g - 1) * 0.5, g, g); } // größeres Gehäuse (Alltagsautos)
		kopf.computeVertexNormals(); kopf.translate(mx, my, mz);
		if (M.spiegel.kappe !== undefined) sam.chrom.farbe(M.spiegel.kappe).geo(kopf, true); else sam.lack.geo(kopf, true);
		// Spiegelglas (zeigt nach hinten) mit dunklem Rand
		const zg = mz - 0.25 * 0.072 * (M.spiegel.gross ?? 1) - 0.002, oval = (rx, ry, z, ziel) => { for (let i = 0; i < 10; i++) { const w0 = i / 10 * Math.PI * 2, w1 = (i + 1) / 10 * Math.PI * 2, n = [0, 0, -1]; for (const v of [1, -1]) { const e = [[v * mx, my, z], [v * (mx + rx * Math.cos(w0)), my + ry * Math.sin(w0), z], [v * (mx + rx * Math.cos(w1)), my + ry * Math.sin(w1), z]]; if (v > 0) e.reverse(); e.forEach(q => ziel.ecke(q, n)); } } };
		teil(0xd98a2b, rundKasten(0.1, 0.009, 0.012, 0.004), mx + 0.035, my - 0.01, L / 2 - (mz + 0.064)); teil(0xd98a2b, rundKasten(0.1, 0.009, 0.012, 0.004), -mx - 0.035, my - 0.01, L / 2 - (mz + 0.064)); // Blinker im Spiegel
		oval(0.098, 0.057, zg, sam.trim.farbe(0x08090a)); oval(0.088, 0.048, zg - 0.002, sam.chrom.farbe(0x9fb0bd));
		k.kasten('trim', FARBE.glanz, [0.075, 0.03, 0.055], [x + 0.03, y - 0.012, s], { spiegeln: true });
		k.kasten('trim', FARBE.glanz, [0.035, 0.05, 0.04], [x + 0.055, y + 0.005, s], { spiegeln: true });
	}
	// Scheibenwischer: zwei vorn am Fuß der Frontscheibe, bei Schrägheck und Kombi einer an der Heckscheibe
	{
		const s0 = M.frontscheibe[0], n0 = Math.atan2(fO(s0 + 0.2) - fO(s0 + 0.04), 0.16); // Neigung der Scheibe
		for (const [x, lang, dreh] of [[0.3, 0.56, 0.05], [-0.27, 0.5, 0.05]]) {
			const s = s0 + 0.06;
			// Blatt liegt auf der Scheibe, der Arm läuft vom Drehpunkt am Scheibenfuß zur Mitte des Blatts
			const wB = (u, h) => { const xq = x + u * lang, sq = s + 0.02 + (u + 0.5) * 0.05; return [xq, fO(sq) - 0.02 * (xq / 0.6) ** 2 + h, Z(sq)]; };
			const stab = (p, q, b, h, hex) => { const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...v), g = new THREE.BoxGeometry(l, h, b); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(v[0] / l, v[1] / l, v[2] / l))); g.translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); sam.trim.farbe(hex).geo(g); };
			stab(wB(-0.5, 0.008), wB(0, 0.008), 0.012, 0.01, 0x09090a); stab(wB(0, 0.008), wB(0.5, 0.008), 0.012, 0.01, 0x09090a);
			stab([x - lang * 0.46, fO(s0 - 0.01) + 0.012, Z(s0 - 0.01)], wB(0, 0.016), 0.016, 0.01, 0x141517);
		}
		if (M.heckwischer) {
			const s = M.heckscheibe[0] + (M.heckscheibe[1] - M.heckscheibe[0]) * M.heckwischer, y = fO(s), n1 = Math.atan2(fO(s - 0.05) - fO(s + 0.05), 0.1);
			k.kasten('trim', 0x09090a, [0.32, 0.012, 0.028], [-0.06, y + 0.014 * Math.cos(n1), s + 0.014 * Math.sin(n1)], { spiegeln: false, rx: -n1 });
			k.kasten('trim', 0x09090a, [0.05, 0.03, 0.05], [0.1, y + 0.012 * Math.cos(n1), s + 0.012 * Math.sin(n1)], { spiegeln: false, rx: -n1 });
		}
	}
	// Schwarze Dichtleiste an der Fensterbrüstung (Autos ohne Chromleiste)
	if (!M.fensterChrom) fensterStuecke((f, sa, sb) => leiste(sam.trim.farbe(0x08090a), f, sa, sb, true, 0.003));
	// Dritte Bremsleuchte: bremslicht = { s, y, b: Breite }
	if (M.bremslicht) k.kasten('lichtH', 0xffffff, [M.bremslicht.b ?? 0.3, 0.014, 0.014], [0, M.bremslicht.y, M.bremslicht.s], { spiegeln: false });
	if (M.stossfuge) { // Fuge zwischen Kotflügel und Stoßstange, vom Radlauf zur Leuchte
		const [v, h] = achsen, fuge = (a, b) => k.strich('trim', 0x050506, [a, b], 0.006);
		fuge([v - Ra * 0.8, M.radR + Ra * 0.64], [Math.min(0.47, v - Ra * 0.8 - 0.05), fS(Math.min(0.47, v - Ra * 0.8 - 0.05)) - 0.115]); fuge([h + Ra * 0.8, M.radR + Ra * 0.64], [L - 0.3, fS(L - 0.3) - 0.14]);
	}
	M.fein?.(k);
	sam = gem;

	// Geometrien. Nah: je Material ein Gitter (gem + nurNah), dazu das feine Rad. Fern: Lack (eigene Farbe je Auto),
	// die Leuchten (glühen nachts) und EIN Gitter für alles andere – Anbauteile, Chrom, Scheiben (dunkel, undurchsichtig),
	// Kennzeichen (helle Tafel) und alle vier Räder (stehen still, das sieht man aus der Ferne nicht).
	tiefenschatten(gem.lack); tiefenschatten(nurNah.lack);
	const rad = baueRad(M), geo = {}, fern = {}; let dreiecke = rad.dreiecke * 4;
	for (const key of TEILE) {
		const q = new Sammler().dazu(gem[key]).dazu(nurNah[key]), ohne = q.dreiecke;
		q.dazu(einfachInnen[key]);
		if (q.dreiecke) { geo[key] = q.fertig(); dreiecke += q.dreiecke; }
		if (key === 'trim') geo.trim.userData.ohneInnen = ohne * 3; // so viele Ecken ohne den einfachen Innenraum (Ego-Sicht)
	}
	// Maße und Formfunktionen für den feinen Innenraum (innenraum.js baut ihn erst, wenn jemand in der Ego-Sicht im Auto sitzt)
	const form = { ring, fO, fS, fB, fU, Z, schnitte: S, lenkrad, augeY, sI0, sI1 };
	// Fernmodell (ab DETAIL_WEITE): die sparsame Fassung wie bei den geparkten Autos, nur mit etwas runderen Rädern
	const g = berechne(M, true), rest = new Sammler().dazu(g.rest).dazu(g.stoff).dazu(g.glas, 0x0b1015);
	g.tiefenschatten(g.lack); rest.uv.length = 0; fern.lack = g.lack.fertig(); fern.rest = rest.fertig();
	let dreieckeFern = g.lack.dreiecke + rest.dreiecke;
	for (const key of ['lichtV', 'lichtH']) if (g[key].dreiecke) { fern[key] = g[key].fertig(); dreieckeFern += g[key].dreiecke; }
	// Die Maßfunktionen in form leben mit dem Modell weiter und hielten sonst alle Bau-Dreiecke im Speicher (Handy: ~50 MB)
	for (const q of [innenS, ...[gem, nurNah, nurFern, einfachInnen].flatMap(s => Object.values(s))]) { q.p = []; q.n = []; q.c = []; q.uv = []; }
	return { geo, fern, rad: rad.fertig(), sitze, dreiecke, dreieckeFern, zVorn: Z(achsen[0]), zHinten: Z(achsen[1]), fO, fU, form };
}

// ---------- Materialien ----------
// Kleines Umgebungsbild (Himmel, heller Horizont, dunkler Boden): Darin spiegelt sich der Lack, sonst wirkt er stumpf.
let umgebung = null;
function umgebungsbild() {
	if (umgebung) return umgebung;
	const c = document.createElement('canvas'); c.width = 256; c.height = 128;
	const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128);
	g.addColorStop(0, '#4f7fbd'); g.addColorStop(0.3, '#8fb4dc'); g.addColorStop(0.47, '#e9eef2'); g.addColorStop(0.5, '#f4f2ea');
	g.addColorStop(0.515, '#8a8983'); g.addColorStop(0.62, '#6a6a65'); g.addColorStop(1, '#3a3a38');
	x.fillStyle = g; x.fillRect(0, 0, 256, 128);
	// Ein paar helle und dunkle Flecken am Horizont (Häuser, Wolken), damit die Spiegelung nicht tot wirkt
	for (let i = 0; i < 14; i++) { x.fillStyle = i % 2 ? 'rgba(60,62,60,0.55)' : 'rgba(255,255,255,0.5)'; x.fillRect((i * 53) % 256, i % 2 ? 54 - (i * 7) % 9 : 20 + (i * 11) % 22, 14 + (i * 5) % 22, i % 2 ? 10 + (i * 7) % 9 : 5); }
	umgebung = new THREE.CanvasTexture(c); umgebung.mapping = THREE.EquirectangularReflectionMapping; umgebung.colorSpace = THREE.SRGBColorSpace;
	return umgebung;
}
const SPIEGELUNG = 0.75;
// Glanzspitzen zähmen (02.01.2027): Glatter Klarlack wirft das Bild einer Punktlampe auf einer Kante mit über 20 000-facher Helligkeit zurück, auf einer
// Fläche kleiner als ein Bildpunkt. Davon bleibt auch nach der Kantenglättung ein greller Punkt, der mit dem Blickwinkel springt. Deckel = der Wert, ab dem
// das Bild ohnehin reinweiß ist (das Leuchten im Nachbild deckelt auch bei 14): Glanz über ganze Bildpunkte sieht aus wie vorher.
export function zaehmeGlanz(m) {
	m.onBeforeCompile = function (sh) { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n\tgl_FragColor.rgb *= min(1.0, 14.0 / max(14.0, max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b))));'); };
	return m;
}
const gemeinsam = {};
const alleMaterialien = new Set(); // für die Helligkeit der Spiegelung bei Nacht
function teile() {
	if (gemeinsam.glas) return gemeinsam;
	const env = umgebungsbild(), versatz = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -10 };
	// Leicht getöntes Glas (grünlich-grau wie Wärmeschutzglas), durchsichtig genug, dass man Innenraum und Insassen sieht
	gemeinsam.glas = new THREE.MeshStandardMaterial({ color: 0x18242a, roughness: 0.06, metalness: 0.7, transparent: true, opacity: 0.5, depthWrite: false, envMap: env });
	gemeinsam.trim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15, envMap: env, ...versatz });
	gemeinsam.chrom = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 1, envMap: env, ...versatz, polygonOffsetUnits: -8 }); // Schichten (28.12.2026): alle Aufsätze haben denselben Neigungsfaktor, die Reihenfolge kommt aus dem echten Abstand (versatz in fleck()). Vorher lag Chrom (-2) und Rücklicht (-4) optisch bis 4 cm weiter vorn als das dunkle Innere der Endrohre und das Rückfahrlicht (-1) darauf: hinten blinkten weiße Punkte
	// Abdeckung der Leuchten: klares Glas, rot eingefärbt über den Rückleuchten (Farbe je Ecke)
	gemeinsam.klar = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.13, depthWrite: false, envMap: env });
	gemeinsam.rad = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.45, envMap: env });
	// Stoffverdeck: völlig matt, kein Glanz und keine Spiegelung (sonst sieht Stoff wie Lack aus), leichte Rauheit der Gewebes über die Normale
	gemeinsam.stoff = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0 });
	// feines Webmuster (Kreuzköper) aus der Objektposition, nur in der Nähe (bis ~9 m), sonst Moiré; keine Textur nötig
	gemeinsam.stoff.onBeforeCompile = sh => {
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
		sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <color_fragment>', '#include <color_fragment>\n\tfloat wv = 0.5 + 0.5 * sin(vOP.x * 1100.0 + vOP.z * 300.0) * sin(vOP.z * 1100.0 - vOP.x * 300.0 + vOP.y * 400.0);\n\tdiffuseColor.rgb *= 1.0 - 0.3 * wv * clamp(1.0 - length(vViewPosition) / 9.0, 0.0, 1.0);');
	};
	gemeinsam.stoff.customProgramCacheKey = () => 'karo-stoff';
	for (const key of ['glas', 'trim', 'chrom', 'klar', 'rad']) zaehmeGlanz(gemeinsam[key]);
	for (const key in gemeinsam) { gemeinsam[key].userData.spiegel = key === 'chrom' ? 1.2 : key === 'glas' || key === 'klar' ? 1 : key === 'stoff' ? 0 : 0.6; alleMaterialien.add(gemeinsam[key]); }
	return gemeinsam;
}
// Spiegelung an die Helligkeit der Szene anpassen (nachts spiegelt sich kein heller Himmel). hell = 0 … 1
let hellAlt = -1;
export function setzeSpiegelung(hell) {
	if (Math.abs(hell - hellAlt) < 0.02) return; hellAlt = hell;
	for (const m of alleMaterialien) m.envMapIntensity = SPIEGELUNG * m.userData.spiegel * hell;
}

// Sparsames Gitter eines Modells für die geparkten Autos (welt_parkautos.js): ein Gitter, ein Zeichenaufruf. Auf die Länge laenge und
// die Breite breite gestreckt. Attribut aLack: 1 = Lack (nimmt die Farbe des einzelnen Autos an), -1 = Scheibe, 0 = alles andere.
export function parkGitter(M, laenge = M.L, breite = M.B) {
	const G = berechne(M, true), p = [], n = [], c = [], l = [], f = new THREE.Color();
	const dazu = (q, lack, hex = null) => {
		if (hex !== null) f.set(hex);
		for (let i = 0; i < q.p.length; i += 3) {
			p.push(q.p[i] * breite / M.B, q.p[i + 1], q.p[i + 2] * laenge / M.L); n.push(q.n[i], q.n[i + 1], q.n[i + 2]); l.push(lack);
			if (hex !== null) c.push(f.r, f.g, f.b); else c.push(q.c[i], q.c[i + 1], q.c[i + 2]);
		}
	};
	dazu(G.lack, 1, 0xffffff); dazu(G.rest, 0); dazu(G.glas, -1, 0x10161b); dazu(G.lichtV, 0, 0xe4e6e2); dazu(G.lichtH, 0, 0x8e1512);
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
	g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aLack', new THREE.Float32BufferAttribute(l, 1));
	g.computeBoundingSphere();
	return g;
}
// Umgebungsbild und Nacht-Abdunklung auch für fremde Materialien (geparkte Autos): staerke wie userData.spiegel der Auto-Materialien
export function spiegelMaterial(m, staerke = 0.8) {
	m.envMap = umgebungsbild(); m.userData.spiegel = staerke; alleMaterialien.add(m);
	m.envMapIntensity = SPIEGELUNG * staerke * (hellAlt < 0 ? 1 : hellAlt);
	return m;
}

// Helligkeit der Szene 0 … 1 (wie für die Spiegelung, siehe setzeSpiegelung); vor dem ersten Aufruf 1
export const szeneHell = () => hellAlt < 0 ? 1 : hellAlt;

const lager = new Map();
export const MODELL_INFO = new Map(); // Name → Dreiecke (für Prüfungen)

// Detailstufen: Näher als DETAIL_WEITE (Meter bis zur Kamera) steht das feine Modell da (Innenraum, feine Räder, Spiegel,
// Wischer, Fugen …), weiter weg das Fernmodell mit 4 statt 11 Zeichenaufrufen. Das Umschalten macht THREE.LOD beim
// Zeichnen von selbst – für jede Kamera, also auch fürs Vorschaubild im Fahrzeug-Menü. Am Handy früher (kleines Bild).
export const DETAIL_WEITE = matchMedia?.('(pointer: coarse)').matches ? 45 : 60;

// Baut ein Auto. o = { farbe, metallic, kzMaterial, glanz, lichtAus: { vorn, hinten } }
export function baueKarosserie(M, o) {
	if (!lager.has(M.name)) { lager.set(M.name, berechne(M)); MODELL_INFO.set(M.name, lager.get(M.name).dreiecke); }
	const G = lager.get(M.name), T = teile(), gruppe = new THREE.Group();
	const lackWerte = { color: o.farbe, envMap: umgebungsbild(), side: THREE.DoubleSide, vertexColors: true }; // Ecken-Farbe = Tiefenschatten
	// Stufe „hoch“: Lack mit Klarlack-Schicht. Handy-Stufen: einfacheres Material mit gleichem Farbton.
	const lack = o.glanz
		? new THREE.MeshPhysicalMaterial({ ...lackWerte, roughness: 0.42, metalness: o.metallic ? 0.45 : 0.1, clearcoat: 1, clearcoatRoughness: 0.05 })
		: new THREE.MeshStandardMaterial({ ...lackWerte, roughness: o.metallic ? 0.26 : 0.2, metalness: o.metallic ? 0.45 : 0.15 });
	lack.userData.spiegel = o.metallic ? 1 : 0.8; alleMaterialien.add(zaehmeGlanz(lack));
	lack.userData.serie = { farbe: o.farbe, rau: lack.roughness, metall: lack.metalness, spiegel: lack.userData.spiegel }; // Werte ab Werk (fürs Tuning)
	lack.envMapIntensity = SPIEGELUNG * lack.userData.spiegel * (hellAlt < 0 ? 1 : hellAlt);
	const weiss = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3cc, emissiveIntensity: o.lichtAus.vorn, roughness: 0.2, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -32 });
	const rot = new THREE.MeshStandardMaterial({ color: 0xa30d0d, emissive: 0xd01010, emissiveIntensity: o.lichtAus.hinten, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); // liegt unter Rückfahrlicht und Zierteilen
	const mats = { lack, glas: T.glas, trim: T.trim, chrom: T.chrom, lichtV: weiss, lichtH: rot, kz: o.kzMaterial, stoff: T.stoff, klar: T.klar };
	if (o.kzMaterial && !o.kzMaterial.polygonOffset) { o.kzMaterial.polygonOffset = true; o.kzMaterial.polygonOffsetFactor = -1; o.kzMaterial.polygonOffsetUnits = -24; }
	const stufen = new THREE.LOD(), nah = new THREE.Group(), fern = new THREE.Group();
	const aufbau = {}, radNetze = []; // Teile des Aufbaus und die vier Rad-Gitter (fürs Tuning)
	for (const key of ['lack', 'trim', 'chrom', 'lichtV', 'lichtH', 'kz', 'glas', 'stoff', 'klar']) {
		if (!G.geo[key]) continue;
		const m = new THREE.Mesh(G.geo[key], mats[key]);
		if (key !== 'lack' && key !== 'glas') m.userData.keinSchatten = true; // die Hülle wirft den Schatten, Aufsätze nicht nötig
		if (key === 'glas') m.renderOrder = 2; if (key === 'klar') m.renderOrder = 3;
		m.name = 'aufbau_' + key; // benannte Teile erleichtern das Tuning (Lack, Glas, Zierteile, Leuchten, Kennzeichen)
		nah.add(m); aufbau[key] = m;
	}
	// Räder. Vorderräder sitzen in einer Lenkgruppe. Sie werfen keinen eigenen Schatten (der Aufbau deckt sie ab).
	const raeder = [], vorderraeder = [];
	for (const [z, vorn] of [[G.zVorn, true], [G.zHinten, false]]) for (const seite of [1, -1]) {
		const lenk = new THREE.Group(); lenk.position.set(seite * M.spur, M.radR, z);
		const rad = new THREE.Group(), netz = new THREE.Mesh(G.rad, T.rad);
		const pos = (vorn ? 'v' : 'h') + (seite > 0 ? 'l' : 'r'); // Rad vorn/hinten links/rechts
		lenk.name = 'radlenkung_' + pos; rad.name = 'rad_' + pos; netz.name = 'felge_reifen_' + pos; // Felge und Reifen sind ein Gitter (Felgenfarbe = Materialfarbe, siehe tuneKarosserie)
		if (seite < 0) netz.rotation.y = Math.PI;
		netz.userData.keinSchatten = true;
		rad.add(netz); radNetze.push(netz); lenk.add(rad); nah.add(lenk); raeder.push(rad); if (vorn) vorderraeder.push(lenk);
	}
	// Fernmodell: Lack, alles andere in einem Gitter, die Leuchten
	for (const [key, mat] of [['lack', lack], ['rest', T.trim], ['lichtV', weiss], ['lichtH', rot]]) {
		if (!G.fern[key]) continue;
		const m = new THREE.Mesh(G.fern[key], mat);
		if (key !== 'lack') m.userData.keinSchatten = true;
		m.name = 'fern_' + key; fern.add(m); aufbau['fern_' + key] = m;
	}
	nah.name = 'stufe_nah'; fern.name = 'stufe_fern'; stufen.name = 'detailstufen'; gruppe.name = 'auto_' + M.name;
	stufen.addLevel(nah, 0); stufen.addLevel(fern, DETAIL_WEITE, 0.08);
	gruppe.add(stufen);
	const v = M.L / 2;
	const licht = { vorn: [weiss], hinten: [rot], ort: new THREE.Vector3(0, 0.7, v + 0.15), ziel: new THREE.Vector3(0, -0.6, v + 22) };
	gruppe.add(baueSchatten(M.B + 1.0, M.L + 1.0));
	return { gruppe, raeder, vorderraeder, radstand: M.radstand, laenge: M.L, breite: M.B, zVorn: G.zVorn, zHinten: G.zHinten, sitze: G.sitze.map(s => ({ ...s })),
		sitzY: M.sitzY ?? 0.5, egoAugeY: G.form.augeY, spur: M.spur, radR: M.radR, licht, dreiecke: G.dreiecke, dreieckeFern: G.dreieckeFern, hoehe: M.H, dreituerer: M.tueren === 3, stufen,
		intern: { M, fO: G.fO, fU: G.fU, form: G.form, innen: null, lack, kz: o.kzMaterial, aufbau, radNetze, radSerie: G.rad, radSchluessel: '', radGeo: null, glasMat: null, fluegel: null, fluegelForm: 0, auspuff: null, auspuffForm: 0, neon: null } };
}

// ---------- Tuning: ein gebautes Auto umbauen ----------
// w = { lack: Farbe oder null (Serie), art: 0 Glanz · 1 Matt · 2 Metallic · 3 Perleffekt,
//       felge: { farbe: Farbe oder null (Serie), wagen: Felge in Wagenfarbe, design: 0 Serie … 4, zoll: 0 Serie oder 16 … 20 },
//       glas: 0 hell … 3 schwarz (1 = Serie), tief: Meter, spoiler: 0 aus · 1 Flügel · 2 Lippe · 3 GT-Flügel, auspuff: 0 Serie · 1 Doppel · 2 Sport,
//       neon: Farbe oder 0, lippe/schweller: 0 aus · 1 schwarz · 2 Wagenfarbe · 3 Edelstahl, diffusor: 0 aus · 1 schwarz · 2 Edelstahl,
//       streifen: { form: 0 … 3, farbe }, sattel: { farbe oder 0, gross } } – die Werte kommen aus tuning.js (tuningWerte).
// Lack hat jedes Auto ohnehin eigen; Scheiben bekommen nur dann ein eigenes Material, wenn sie von der Serie abweichen.
// Anders als früher wird die Felge nicht mehr per Materialfarbe umgefärbt: Weicht sie von der Serie ab (Design, Größe oder Farbe),
// baut baueRad für das Auto ein eigenes Rad-Gitter (ein Gitter für alle vier Räder, einige Millisekunden). Heckflügel, Auspuff und Neon
// entstehen beim ersten Einschalten.
const GLAS_STUFEN = [{ deck: 0.36, farbe: 0x121a22 }, null, { deck: 0.85, farbe: 0x070a0e }, { deck: 0.96, farbe: 0x030405 }];
const frisch = m => { m.envMapIntensity = SPIEGELUNG * m.userData.spiegel * (hellAlt < 0 ? 1 : hellAlt); };
// Felgen-Designs fürs Tuning (Platz 0 = Serie des Modells); tief = wie weit die Speichen im Bett sitzen
const FELGEN_FORMEN = [null,
	{ typ: 'stern', n: 5 },
	{ typ: 'einfach', n: 15, breit: 0.02 },
	{ typ: 'doppel', n: 6 },
	{ typ: 'v', n: 5, tief: 0.068, bett: 0xc9cdd2 },
	// ab hier neu (28.12.2026); nur hinten anfügen, die Nummern stehen in Speicherständen
	{ typ: 'y', n: 5 },
	{ typ: 'kreuz', n: 10, tief: 0.045, bett: 0x8d9298 },
	{ typ: 'turbine', n: 12 },
	{ typ: 'kappe', n: 6, tief: 0.012 },
	{ typ: 'muscle', n: 5, tief: 0.055, bett: 0xb9bdc2 },
	{ typ: 'muscle', n: 6, tief: 0.02, bett: 0x15161a },
];
// Größte Felge, die zum Reifen des Modells noch passt (mindestens 5 cm Flanke): Golf 20 Zoll, Citigo 18 Zoll
export const maxZoll = M => Math.floor((M.radR - 0.058) / 0.0127);
const perlFarbe = new THREE.Color();
export function tuneKarosserie(modell, w) {
	const I = modell.intern, M = I.M, T = teile(), lack = I.lack, S = lack.userData.serie, art = w.art || 0;
	// Lack: Farbe und Art
	const lackFarbe = w.lack ?? S.farbe;
	lack.color.setHex(lackFarbe);
	const matt = art === 1, metall = art === 2, perl = art === 3;
	lack.roughness = matt ? 0.8 : metall ? 0.26 : perl ? 0.2 : S.rau; lack.metalness = matt ? 0.05 : metall ? 0.8 : perl ? 0.55 : S.metall;
	if (lack.isMeshPhysicalMaterial) {
		const klar = matt ? 0 : 1; if (lack.clearcoat !== klar) { lack.clearcoat = klar; lack.needsUpdate = true; }
		const irid = perl ? 0.9 : 0; if ((lack.iridescence > 0) !== (irid > 0)) lack.needsUpdate = true;
		lack.iridescence = irid; lack.iridescenceIOR = 1.7; lack.iridescenceThicknessMinimum = 180; lack.iridescenceThicknessMaximum = 480;
	}
	// Perleffekt auch ohne Klarlack (Handy): ein leiser Farbstich im Leuchten, der zur Seite hin wandert
	if (perl) { perlFarbe.setHex(lackFarbe).offsetHSL(0.16, 0.2, 0.06); lack.emissive.copy(perlFarbe).multiplyScalar(0.2); } else lack.emissive.setHex(0);
	lack.userData.spiegel = matt ? 0.1 : metall ? 1.15 : perl ? 1.05 : S.spiegel; frisch(lack);
	// Felgen: Design, Größe, Farbe
	const fe = w.felge || {}, zoll = fe.zoll ? Math.min(fe.zoll, maxZoll(M)) : M.felge.zoll;
	const farbe = fe.wagen ? lackFarbe : fe.farbe ?? M.felge.farbe, form = FELGEN_FORMEN[fe.design || 0];
	const schluessel = form || zoll !== M.felge.zoll || farbe !== M.felge.farbe ? [fe.design || 0, zoll, farbe].join() : '';
	if (schluessel !== I.radSchluessel) {
		I.radSchluessel = schluessel;
		const alt = I.radGeo; I.radGeo = schluessel ? baueRad(M, true, { ...M.felge, ...form, zoll, farbe }).fertig() : null;
		for (const n of I.radNetze) n.geometry = I.radGeo || I.radSerie;
		alt?.dispose();
	}
	// Scheiben
	const g = GLAS_STUFEN[w.glas] || null;
	if (!g) { if (I.glasMat) { alleMaterialien.delete(I.glasMat); I.glasMat.dispose(); I.glasMat = null; } }
	else {
		if (!I.glasMat) { I.glasMat = T.glas.clone(); alleMaterialien.add(I.glasMat); frisch(I.glasMat); }
		I.glasMat.opacity = g.deck; I.glasMat.color.setHex(g.farbe);
	}
	if (I.aufbau.glas) I.aufbau.glas.material = I.glasMat || T.glas;
	// Heckflügel (Form 1 Flügel, 2 Lippe, 3 GT-Flügel), Auspuff und Neon
	if (M.ohneAnbau) w = { ...w, spoiler: 0, lippe: 0, schweller: 0, diffusor: 0 }; // Pickup, hoher Geländewagen: dort sitzen Ladefläche, Bügel und Trittrohre
	if ((w.spoiler || 0) !== I.fluegelForm) {
		if (I.fluegel) { I.fluegel.removeFromParent(); entsorge(I.fluegel, I.lack); I.fluegel = null; }
		I.fluegelForm = w.spoiler || 0;
		if (I.fluegelForm) { I.fluegel = baueFluegel(M, I.fO, lack, I.fluegelForm); I.fluegel.traverse(o => { if (o.isMesh) o.castShadow = I.aufbau.lack.castShadow; }); modell.gruppe.add(I.fluegel); }
	}
	if ((w.auspuff || 0) !== I.auspuffForm) {
		if (I.auspuff) { I.auspuff.removeFromParent(); entsorge(I.auspuff, I.lack); I.auspuff = null; }
		I.auspuffForm = w.auspuff || 0;
		if (I.auspuffForm) { I.auspuff = baueAuspuff(M, I.fU, I.auspuffForm); modell.gruppe.add(I.auspuff); }
	}
	if (w.neon && !I.neon) { I.neon = baueNeon(M); modell.gruppe.add(I.neon); }
	if (I.neon) { I.neon.visible = !!w.neon; if (w.neon) for (const o of I.neon.children) o.material.color.setHex(w.neon); }
	// Lippe, Schweller, Diffusor · Streifen · Bremssättel (anbauteile.js)
	const neu = (name, text, baue) => { // baut ein Teil nur neu, wenn sich seine Beschreibung ändert
		const T0 = (I.teile ||= {})[name]; if ((T0?.text || '') === text) return;
		if (T0) { T0.gruppe.removeFromParent(); entsorge(T0.gruppe, lack); }
		if (!text) { delete I.teile[name]; return; }
		const g = new THREE.Group(); g.name = 'tuning_' + name; baue(g); g.traverse(o => { o.userData.keinSchatten = true; }); I.teile[name] = { text, gruppe: g }; modell.gruppe.add(g);
	};
	neu('anbau', w.lippe || w.schweller || w.diffusor ? [w.lippe, w.schweller, w.diffusor].join() : '', g => { const q = baueAnbau(M, I.fU, w); if (q.trim) g.add(new THREE.Mesh(q.trim, T.trim)); if (q.lack) g.add(new THREE.Mesh(q.lack, lack)); });
	neu('streifen', w.streifen?.form ? [w.streifen.form, w.streifen.farbe].join() : '', g => { const q = baueStreifen(M, I.aufbau.lack.geometry, I.fO, w.streifen.form, w.streifen.farbe, !!I.aufbau.stoff); if (q) g.add(new THREE.Mesh(q, T.trim)); });
	const sattel = w.sattel?.farbe ? [w.sattel.farbe, w.sattel.gross].join() : '';
	if (sattel !== (I.sattelText || '')) {
		I.sattelText = sattel; for (const n of I.sattel || []) n.removeFromParent(); I.sattel?.[0]?.geometry.dispose(); I.sattel = null;
		if (sattel) {
			const geo = baueSattel(M, w.sattel.farbe, w.sattel.gross);
			I.sattel = I.radNetze.map(n => { const s = new THREE.Mesh(geo, T.trim); s.name = 'tuning_sattel'; s.rotation.y = n.rotation.y; s.userData.keinSchatten = true; n.parent.parent.add(s); return s; }); // an der Lenkgruppe: dreht nicht mit dem Rad
		}
	}
	// Tieferlegung: Der Aufbau sinkt, die Räder bleiben auf der Straße
	for (const key in I.teile) I.teile[key].gruppe.position.y = -w.tief;
	for (const key in I.aufbau) I.aufbau[key].position.y = -w.tief;
	if (I.fluegel) I.fluegel.position.y = -w.tief;
	if (I.auspuff) I.auspuff.position.y = -w.tief;
	if (I.neon) I.neon.children[1].position.y = I.neon.children[2].position.y = (M.neonY ?? 0.17) - w.tief;
}
// Geometrien (und eigene Materialien) einer Tuning-Gruppe freigeben; der Lack und die gemeinsamen Materialien bleiben
function entsorge(g, lack) { g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material !== lack && o.material !== stuetzMat && o.material !== gemeinsam.trim && !o.material.userData.gemeinsam) o.material.dispose(); } }); }
// Eigene Tuning-Teile eines Autos freigeben (wenn ein geholtes Auto verschwindet)
export function raeumeTuning(modell) {
	const I = modell.intern;
	for (const m of [I.glasMat, I.lack]) if (m) { alleMaterialien.delete(m); m.dispose(); }
	I.radGeo?.dispose();
	for (const g of [I.fluegel, I.auspuff, I.neon, ...Object.values(I.teile || {}).map(t => t.gruppe)]) if (g) entsorge(g, I.lack);
	I.sattel?.[0]?.geometry.dispose();
}

// Heckflügel. Form 1: Blatt auf Stützen (Limousine auf dem Kofferraumdeckel, Kombi und Kompakte an der Dachkante).
// Form 2: flache Abrisskante („Entenbürzel“). Form 3: großer GT-Flügel auf zwei Streben mit hohen Seitenplatten. Alles in Wagenfarbe.
let stuetzMat = null;
const weissGeo = g => { g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }; // Lack nimmt die Farbe je Ecke (Tiefenschatten), ohne sie wäre das Teil schwarz
function baueFluegel(M, fO, lack, form = 1) {
	const g = new THREE.Group(), limo = M.L - M.heckscheibe[1] > 0.4;
	const s = limo ? M.L - 0.24 : M.heckscheibe[0] + 0.07, y0 = fO(s), z = M.L / 2 - s;
	stuetzMat ||= new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.5, metalness: 0.3 });
	if (form === 2) {
		const breit = M.B * (limo ? 0.8 : 0.68);
		const lippe = new THREE.Mesh(weissGeo(new THREE.BoxGeometry(breit, 0.035, 0.15)), lack); lippe.position.set(0, y0 + 0.02, z + 0.02); lippe.rotation.x = 0.28; g.add(lippe);
		for (const v of [-1, 1]) { const kappe = new THREE.Mesh(weissGeo(new THREE.BoxGeometry(0.02, 0.07, 0.15)), lack); kappe.position.set(v * breit / 2, y0 + 0.035, z + 0.02); kappe.rotation.x = 0.28; g.add(kappe); }
	} else if (form === 4 && limo) { // Entenbürzel: hochgezogene Kante über die ganze Deckelbreite, als Keil
		const b = M.B * 0.4, z1 = -M.L / 2 + 0.05, z0 = z1 + 0.3, yv = fO(M.L / 2 - z0), yh = fO(M.L / 2 - z1 - 0.06), o = yh + 0.095, S = new Sammler();
		const P = (x, y, zz) => [x, y, zz], r = x => 1 - 0.35 * (x / b) ** 4, N = 8; // zu den Seiten hin flacher
		for (let i = 0; i < N; i++) {
			const x0 = b * i / N, x1 = b * (i + 1) / N, h0 = yv + (o - yv) * r(x0), h1 = yv + (o - yv) * r(x1);
			S.platt(P(x0, yv - 0.012, z0), P(x1, yv - 0.012, z0), P(x1, h1, z1), P(x0, h0, z1), [0, 1, 0.3], true);
			S.platt(P(x0, h0, z1), P(x1, h1, z1), P(x1, yh - 0.05, z1 + 0.035), P(x0, yh - 0.05, z1 + 0.035), [0, 0, -1], true);
		}
		S.platt(P(b, yv - 0.012, z0), P(b, yv + (o - yv) * r(b), z1), P(b, yh - 0.05, z1 + 0.035), P(b, yv - 0.05, z0), [1, 0, 0], true);
		g.add(new THREE.Mesh(S.fertig(), lack));
	} else if (form === 4) { // Dachspoiler: verlängert das Dach über die Heckscheibe, mit schwarzer Unterseite
		const b = M.B * 0.36, sA = M.heckscheibe[0] - 0.1, zA = M.L / 2 - sA, zE = zA - 0.34, yA = fO(sA) + 0.008, yE = yA - 0.045, S = new Sammler(), U = new Sammler(), N = 6, w = x => 0.02 * (x / b) ** 2;
		for (let i = 0; i < N; i++) {
			const x0 = b * i / N, x1 = b * (i + 1) / N, q = (x, y, zz) => [x, y - w(x), zz];
			S.platt(q(x0, yA, zA), q(x1, yA, zA), q(x1, yE, zE), q(x0, yE, zE), [0, 1, 0], true);
			S.platt(q(x0, yE, zE), q(x1, yE, zE), q(x1, yE - 0.026, zE + 0.012), q(x0, yE - 0.026, zE + 0.012), [0, 0, -1], true);
			U.platt(q(x0, yE - 0.026, zE + 0.012), q(x1, yE - 0.026, zE + 0.012), q(x1, yA - 0.09, zA - 0.05), q(x0, yA - 0.09, zA - 0.05), [0, -1, 0], true);
		}
		S.platt([b, yA - w(b), zA], [b, yE - w(b), zE], [b, yE - w(b) - 0.026, zE + 0.012], [b, yA - w(b) - 0.09, zA - 0.05], [1, 0, 0], true);
		g.add(new THREE.Mesh(S.fertig(), lack)); g.add(new THREE.Mesh(U.fertig(), stuetzMat));
	} else if (form === 3) {
		const hoch = limo ? 0.4 : 0.33, breit = M.B * 0.96, zz = z - 0.05;
		const blatt = new THREE.Mesh(weissGeo(new THREE.BoxGeometry(breit, 0.032, 0.36)), lack); blatt.position.set(0, y0 + hoch, zz); blatt.rotation.x = 0.2; g.add(blatt);
		const klappe = new THREE.Mesh(new THREE.BoxGeometry(breit, 0.02, 0.1), stuetzMat); klappe.position.set(0, y0 + hoch + 0.05, zz - 0.17); klappe.rotation.x = 0.55; g.add(klappe);
		for (const v of [-1, 1]) {
			const platte = new THREE.Mesh(weissGeo(new THREE.BoxGeometry(0.022, 0.2, 0.4)), lack); platte.position.set(v * breit / 2, y0 + hoch + 0.02, zz); platte.rotation.x = 0.2; g.add(platte);
			const strebe = new THREE.Mesh(new THREE.BoxGeometry(0.04, hoch + 0.04, 0.09), stuetzMat); strebe.position.set(v * breit * 0.3, y0 + hoch / 2 - 0.01, zz + 0.04); g.add(strebe);
		}
	} else {
		const hoch = limo ? 0.25 : 0.15, breit = M.B * (limo ? 0.84 : 0.7);
		const blatt = new THREE.Mesh(weissGeo(new THREE.BoxGeometry(breit, 0.026, 0.25)), lack); blatt.position.set(0, y0 + hoch, z); blatt.rotation.x = 0.17; g.add(blatt);
		for (const v of [-1, 1]) {
			const platte = new THREE.Mesh(weissGeo(new THREE.BoxGeometry(0.02, 0.12, 0.29)), lack); platte.position.set(v * breit / 2, y0 + hoch + 0.01, z); platte.rotation.x = 0.17; g.add(platte);
			const fuss = new THREE.Mesh(new THREE.BoxGeometry(0.035, hoch + 0.06, 0.1), stuetzMat); fuss.position.set(v * breit * 0.3, y0 + hoch / 2 - 0.03, z + 0.02); g.add(fuss);
		}
	}
	g.name = 'tuning_heckfluegel';
	return g;
}
// Auspuff-Endrohre am Heck. Form 1: Doppelrohr (zwei schlanke Chromrohre je Seite), Form 2: Sport (je Seite ein dickes Rohr mit
// schwarzem Innenleben und Chromring). Sie sitzen über den Serienrohren; Höhe nach der Unterkante des Hecks.
let auspuffMat = null, auspuffDunkel = null;
function baueAuspuff(M, fU, form) {
	const g = new THREE.Group();
	auspuffMat ||= Object.assign(new THREE.MeshStandardMaterial({ color: 0xd2d6da, metalness: 1, roughness: 0.16, envMap: umgebungsbild(), side: THREE.DoubleSide }), { userData: { spiegel: 1.2, gemeinsam: true } });
	auspuffDunkel ||= Object.assign(new THREE.MeshBasicMaterial({ color: 0x050506 }), { userData: { gemeinsam: true } });
	if (!alleMaterialien.has(auspuffMat)) alleMaterialien.add(zaehmeGlanz(auspuffMat));
	const y = M.rohrY ?? Math.max(0.17, fU(M.L - 0.1) + 0.085), zHeck = -M.L / 2 - (M.rohrVor ?? 0);
	// Rohr: offenes Ende ragt vor Meter hinter das Heck hinaus, der Rest steckt unter dem Stoßfänger (laenge in Fahrtrichtung nach vorn)
	const rohr = (x, r, laenge, vor) => {
		const ende = zHeck - vor + (M.blech ? 0.05 * Math.min(1, Math.abs(x) / 0.45) : 0); // neue Hülle: Stoßfänger ist seitlich gerundet
		const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.94, laenge, 18, 1, true), auspuffMat); t.rotation.x = Math.PI / 2; t.position.set(x, y, ende + laenge / 2); g.add(t);
		const d = new THREE.Mesh(new THREE.CircleGeometry(r * 0.92, 18), auspuffDunkel); d.rotation.y = Math.PI; d.position.set(x, y, ende + 0.03); g.add(d); // dunkles Innenleben (sieht nach hinten)
		const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.13, 8, 18), auspuffMat); ring.position.set(x, y, ende); g.add(ring);
	};
	if (form === 1) for (const v of [-1, 1]) for (const k of [-1, 1]) rohr(v * M.B * 0.29 + k * 0.058, 0.035, 0.26, 0.03);
	else if (form === 3) for (const v of [-1, 1]) for (const k of [-1, 1]) rohr(v * M.B * 0.29 + k * 0.062, 0.05, 0.3, 0.04); // vier Endrohre
	else if (form === 4) for (const k of [-1, 1]) rohr(k * 0.062, 0.05, 0.3, 0.04);          // zwei in der Mitte
	else if (form === 5) for (const k of [-1, 1]) rohr(M.B * 0.28 + k * 0.05, 0.04, 0.3, 0.035); // Doppelrohr nur links
	else for (const v of [-1, 1]) rohr(v * M.B * 0.29, 0.058, 0.3, 0.04);
	g.traverse(o => { o.userData.keinSchatten = true; });
	g.name = 'tuning_auspuff';
	return g;
}
// Neon-Unterbodenlicht: Lichtschein auf der Straße (hellt nur auf) und zwei Leuchtröhren unter den Schwellern
let scheinBild = null;
function baueNeon(M) {
	if (!scheinBild) {
		const c = document.createElement('canvas'); c.width = 64; c.height = 128;
		const x = c.getContext('2d'); x.scale(1, 2);
		const v = x.createRadialGradient(32, 32, 0, 32, 32, 32);
		v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(0.45, 'rgba(255,255,255,0.8)'); v.addColorStop(0.75, 'rgba(255,255,255,0.28)'); v.addColorStop(1, 'rgba(255,255,255,0)');
		x.fillStyle = v; x.fillRect(0, 0, 64, 64);
		scheinBild = new THREE.CanvasTexture(c); scheinBild.colorSpace = THREE.SRGBColorSpace;
	}
	const g = new THREE.Group();
	const geo = new THREE.PlaneGeometry(M.B + 1.7, M.L + 1.5); geo.rotateX(-Math.PI / 2);
	const schein = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: scheinBild, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
	schein.position.y = 0.06; schein.renderOrder = 1; g.add(schein);
	for (const v of [-1, 1]) {
		const rohr = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, M.radstand * 0.78), new THREE.MeshBasicMaterial({ toneMapped: false }));
		rohr.position.set(v * (M.B / 2 - 0.14), M.neonY ?? 0.17, M.L / 2 - M.vorn - M.radstand / 2); g.add(rohr);
	}
	g.traverse(o => { o.userData.keinSchatten = true; });
	g.name = 'tuning_neon';
	return g;
}
