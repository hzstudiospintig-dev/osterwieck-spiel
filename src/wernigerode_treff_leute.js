// Wernigerode, Treffpunkt: Leute für den Abend-Treff (31.12.2026). Einfache, aber saubere Figuren (Kapseln, Kugeln, Quader) in festen Posen, alle zu EINEM Gitter verschmolzen
// (ein Zeichenaufruf für alle). Posen: stehen, reden, lehnen, Hände in den Taschen, Handy, trinken, sitzen. Kleidung und Haare aus festen Paletten (bei allen Mitspielern gleich).
// Keine echten Personen: Gestalten sind erfunden. Aufruf: leute(M, liste) mit M = Sam('farbe'), liste = [{ x, y, z, ry, pose, k }] (k = Zufallszahl für Kleidung).
import * as THREE from 'three';
import { zufall } from './wernigerode_treff_bau.js';

const OBEN = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const SHIRT = [0x2b2d33, 0x3f5f8a, 0x8a3f3f, 0x4d7a52, 0xd8d4c8, 0x1f1f23, 0x6b5b3e, 0x5c4a6e, 0xc9a23c, 0x9a9da3, 0xa05a2c, 0x2f6b78, 0xe8e8e4, 0x1a2a4a];
const HOSE = [0x23304a, 0x1c1c20, 0x3a4256, 0x4b4036, 0x55524a, 0x2a2a2e, 0x6a7080];
const HAUT = [0xf0c8a0, 0xe2b48a, 0xc98f63, 0xa8704a, 0x7a4e32, 0xf5d2b4];
const HAAR = [0x1b1612, 0x3a2a1c, 0x6b4a2a, 0x8a6a3a, 0xc9b27a, 0x2a2a2e, 0x7a2a1c, 0x9a9a98];
const SCHUH = [0xf1f1ec, 0x1c1c1e, 0x3a3a3e, 0x8a2a24, 0xe8e0c8];

const G = {};
const geo = (k, f) => G[k] || (G[k] = f());
let SG = 1;   // Feinheit: 1 normal, 0,55 auf den niedrigen Stufen (weniger Dreiecke, gleiche Gestalt)
const zylG = (r0, r1, l, n = 8) => { n = Math.max(5, Math.round(n * SG)); return geo('z' + r0 + '|' + r1 + '|' + l + '|' + n, () => new THREE.CylinderGeometry(r1, r0, l, n, 1)); };
const kuG = (r, n = 10) => { n = Math.max(6, Math.round(n * SG)); return geo('k' + r + n, () => new THREE.SphereGeometry(r, n, Math.max(4, n * 0.7 | 0))); };
const kaG = (x, y, z) => geo('b' + x + '|' + y + '|' + z, () => new THREE.BoxGeometry(x, y, z));

// Person: Fußpunkt (x, y, z), Blickrichtung ry (Bogenmaß, 0 = nach +z), Pose, k = 0…1 Auswahl
export function person(M, x, y, z, ry, pose, k, o = {}) {
	SG = o.klein ? 0.55 : 1;
	const r = zufall(Math.floor(k * 1e6) + 7), pick = a => a[Math.floor(r() * a.length)];
	const haut = pick(HAUT), shirt = o.shirt ?? pick(SHIRT), hose = o.hose ?? pick(HOSE), haar = pick(HAAR), schuh = pick(SCHUH), kapuze = r() < 0.35, muetze = r() < 0.25, gross = 0.93 + r() * 0.14, frau = r() < 0.38;
	const base = new THREE.Matrix4().compose(_v.set(x, y, z), _q.setFromAxisAngle(OBEN, ry), _s.set(gross, gross, gross));
	const P = (g, px, py, pz, rx, rz, f, ryy = 0, sx = 1, sy = 1, sz = 1) => { _e.set(rx, ryy, rz, 'YXZ'); _q.setFromEuler(_e); _m.compose(_v.set(px, py, pz), _q, _s.set(sx, sy, sz)); M.geo('farbe', g, new THREE.Matrix4().multiplyMatrices(base, _m), f); };
	// Pose: Winkel (Bogenmaß). h = Hüfthöhe, lehn = Oberkörper nach vorn, Beine/Arme je [Hüfte/Schulter nach vorn, Knie/Ellbogen Beugung]
	const T = {
		steh: { h: 0.93, lehn: 0.03, bl: [0.05, 0.05], br: [-0.05, 0.05], al: [0.05, 0.15], ar: [0.05, 0.15] },
		rede: { h: 0.93, lehn: 0.0, bl: [0.14, 0.12], br: [-0.1, 0.06], al: [0.2, 0.3], ar: [-0.9, 1.9], dreh: 0.2 },
		lehn: { h: 0.93, lehn: -0.14, bl: [0.35, 0.05], br: [-0.12, 0.05], al: [0.4, 1.7], ar: [0.4, 1.7], kopfZur: 0.0 },
		tasche: { h: 0.93, lehn: 0.04, bl: [0.06, 0.06], br: [-0.06, 0.06], al: [0.35, 0.3], ar: [0.35, 0.3] },
		handy: { h: 0.93, lehn: 0.1, bl: [0.04, 0.04], br: [-0.08, 0.08], al: [0.1, 0.2], ar: [-0.85, 1.7], kopfZur: 0.3, gegen: 'handy' },
		trink: { h: 0.93, lehn: 0.0, bl: [0.1, 0.1], br: [-0.1, 0.06], al: [0.15, 0.25], ar: [-1.2, 2.0], gegen: 'becher' },
		sitz: { h: 0.5, lehn: 0.02, bl: [-1.5, 1.45], br: [-1.5, 1.45], al: [-0.5, 1.2], ar: [-0.45, 1.2] },
		sitzLehn: { h: 0.5, lehn: -0.12, bl: [-1.3, 0.9], br: [-1.5, 1.4], al: [-0.3, 0.9], ar: [-0.4, 1.1] },
	}[pose] || { h: 0.93, lehn: 0, bl: [0, 0.05], br: [0, 0.05], al: [0.05, 0.1], ar: [0.05, 0.1] };
	const hh = T.h, W = frau ? 0.34 : 0.4, tor = frau ? 0.5 : 0.56;
	// Beine: Oberschenkel 0.43 m, Unterschenkel 0.43 m. Winkel nach vorn (z+)
	for (const [s, w] of [[-1, T.bl], [1, T.br]]) {
		const hx = s * 0.09, hip = [hx, hh, 0], a = w[0], b = w[1];
		const kn = [hx, hh - Math.cos(a) * 0.43, Math.sin(a) * 0.43], ang2 = a - b, fu = [hx, kn[1] - Math.cos(ang2) * 0.43, kn[2] + Math.sin(ang2) * 0.43];
		P(zylG(0.062, 0.082, 0.43), hx, hh - Math.cos(a) * 0.215, Math.sin(a) * 0.215, a, 0, hose); P(kuG(0.07, 8), hx, kn[1], kn[2], 0, 0, hose);
		P(zylG(0.046, 0.062, 0.43), hx, (kn[1] + fu[1]) / 2, (kn[2] + fu[2]) / 2, ang2, 0, hose);
		P(kaG(0.1, 0.08, 0.27), hx, fu[1] - 0.02, fu[2] + 0.06, 0, 0, schuh); P(kaG(0.095, 0.03, 0.27), hx, fu[1] - 0.06, fu[2] + 0.06, 0, 0, 0x2b2b2e);
		void hip;
	}
	// Becken, Rumpf (nach vorn gelehnt), Hals, Kopf
	P(kaG(W * 0.95, 0.18, 0.23), 0, hh + 0.02, 0, T.lehn * 0.4, 0, hose);
	const cy = hh + 0.1 + tor / 2 * Math.cos(T.lehn), cz = Math.sin(T.lehn) * tor / 2;
	P(zylG(W * 0.5, W * 0.62, tor, 10), 0, cy, cz, T.lehn, 0, shirt, 0, 1, 1, 0.62);
	if (kapuze) P(kuG(0.13, 8), 0, cy + tor / 2 - 0.02, cz - 0.1, 0, 0, shirt, 0, 1.3, 0.55, 0.9);
	const sy = hh + 0.1 + tor * Math.cos(T.lehn) - 0.03, sz = Math.sin(T.lehn) * tor;
	P(zylG(0.05, 0.055, 0.1), 0, sy + 0.05, sz, T.lehn, 0, haut);
	const kz = sz + (T.kopfZur || 0) * 0.04, ky = sy + 0.19;
	P(kuG(0.105, 12), 0, ky, kz + 0.02, T.kopfZur || 0, 0, haut, 0, 0.92, 1.12, 1.0);
	P(kuG(0.01, 4), 0, ky, kz, 0, 0, haut);
	// Haare / Mütze
	if (muetze) { P(kuG(0.112, 10), 0, ky + 0.035, kz + 0.0, 0, 0, pick(SHIRT), 0, 0.95, 0.7, 1.05); P(kaG(0.15, 0.015, 0.1), 0, ky + 0.02, kz + 0.12, 0.1, 0, pick(SHIRT)); }
	else if (frau) { P(kuG(0.112, 10), 0, ky + 0.02, kz - 0.015, 0, 0, haar, 0, 0.96, 1.1, 1.08); P(zylG(0.085, 0.07, 0.3), 0, ky - 0.14, kz - 0.08, -0.1, 0, haar); }
	else P(kuG(0.11, 10), 0, ky + 0.03, kz - 0.01, 0, 0, haar, 0, 0.95, 0.82, 1.05);
	// Arme: Schulter bei ±(W/2 + 0.04), Oberarm 0.3, Unterarm 0.28
	for (const [s, w] of [[-1, T.al], [1, T.ar]]) {
		const sx = s * (W / 2 + 0.035), a = w[0], b = w[1], roll = s * 0.06 + (T.dreh && s > 0 ? -0.2 : 0);
		const ell = [sx + Math.sin(roll) * 0.3, sy - 0.04 - Math.cos(a) * 0.3, sz + Math.sin(a) * 0.3], ang2 = a - b;
		const hand = [ell[0], ell[1] - Math.cos(ang2) * 0.27, ell[2] + Math.sin(ang2) * 0.27];
		P(zylG(0.04, 0.052, 0.3), (sx + ell[0]) / 2, (sy - 0.04 + ell[1]) / 2, (sz + ell[2]) / 2, a, roll, shirt); P(kuG(0.047, 8), sx, sy - 0.04, sz, 0, 0, shirt);
		P(zylG(0.033, 0.042, 0.27), ell[0], (ell[1] + hand[1]) / 2, (ell[2] + hand[2]) / 2, ang2, 0, kapuze || r() < 0.5 ? shirt : haut); P(kuG(0.036, 8), hand[0], hand[1] - 0.02, hand[2], 0, 0, haut);
		if (T.gegen === 'handy' && s > 0) P(kaG(0.07, 0.01, 0.14), hand[0], hand[1] + 0.01, hand[2] + 0.04, 0.3, 0, 0x1a1a1e);
		if (T.gegen === 'becher' && s > 0) P(zylG(0.032, 0.04, 0.11), hand[0], hand[1] + 0.02, hand[2] + 0.02, 0, 0, o.becher ?? 0xf4f2ec);
	}
}

// Sammelaufruf: je Eintrag eine Person
export function leute(M, liste, o = {}) { for (const e of liste) person(M, e.x, e.y, e.z, e.ry, e.pose, e.k ?? Math.random(), { ...e, ...o }); }
