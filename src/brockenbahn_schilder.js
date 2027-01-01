// Brockenbahn: Tafeln und Waldtor (31.12.2026).
//  · Pfeiftafeln (Foto Wikipedia „Pfeiftafel“: weiße Tafel, schwarzer Rand, schwarzes P; vor Wegübergängen zwei Tafeln übereinander) 250 m vor jedem Bahnübergang, für beide Fahrtrichtungen
//  · Andreaskreuz (weiß mit rotem Rand) auf beiden Seiten jedes Übergangs, Kilometertafeln (Betriebskilometer ab Drei Annen Hohne, Brocken = km 18,96) und Hektometertafeln: Form geschätzt, kein Foto
//  · Waldtor am Kartenrand: dichter Fichtenbestand quer über dem Gleis, hinter dem der Zug verschwindet
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BB, pose } from './brockenbahn_daten.js';
import { Sam } from './brocken_geo.js';

let ATLAS = null;
function atlas() {
	if (ATLAS) return ATLAS;
	const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
	const zelle = (i, text, gr) => { const cx = (i % 8) * 128, cy = Math.floor(i / 8) * 128; x.fillStyle = '#f1efe8'; x.fillRect(cx, cy, 128, 128); x.strokeStyle = '#17181a'; x.lineWidth = 8; x.strokeRect(cx + 5, cy + 5, 118, 118); x.fillStyle = '#17181a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${gr}px Arial, sans-serif`; x.fillText(text, cx + 64, cy + 68, 108); };
	for (let d = 1; d <= 9; d++) zelle(d - 1, String(d), 96);
	zelle(9, 'P', 100);
	for (let k = 0; k < 6; k++) zelle(10 + k, String(14 + k), 70);   // Kilometertafeln 14 … 19
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	ATLAS = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide }); return ATLAS;
}
// Tafel (Quadrat b × h) in Weltlage; n = Blickrichtung der Vorderseite (nx, nz); zelle = Feld im Atlas
function tafel(liste, x, y, z, b, h, nx, nz, zelle) {
	const g = new THREE.PlaneGeometry(b, h), u = (zelle % 8) / 8, v = 1 - (Math.floor(zelle / 8) + 1) / 4, uv = g.attributes.uv;
	for (let i = 0; i < 4; i++) uv.setXY(i, u + uv.getX(i) / 8, v + uv.getY(i) / 4);
	g.rotateY(Math.atan2(nx, nz)); g.translate(x, y, z); liste.push(g);
}
export function schilderGlobal(S, hy) {
	const G = new THREE.Group(); G.name = 'brockenbahn-schilder'; const sam = new Sam(S), T = [], M = 'farbe2';
	const pfosten = (x, z, hoch, r = 0.03, farbe = 0x5a5d60) => sam.rohr(M, x, hy(x, z) + hoch / 2, z, r, r, hoch, 'y', 6, farbe);
	const seite = (s, q) => { const p = pose(s); return { p, x: p.x - p.tz * q, z: p.z + p.tx * q }; };    // q > 0 = rechts in Bergrichtung
	// ---- Kilometer und Hektometer ----
	const km0 = BB.d.km0, KM = BB.d.kmBrocken;
	for (let k = Math.ceil(km0 * 10) / 10; k < KM - 0.02; k += 0.1) {
		const s = (k - km0) * 1000; if (s < 40 || s > BB.laenge - 60) continue; const ganz = Math.abs(k - Math.round(k)) < 0.001, a = seite(s, 2.6), n = [-a.p.tx, -a.p.tz];
		const q = Math.round((k * 10) % 10);
		if (ganz) { pfosten(a.x, a.z, 1.2, 0.035); tafel(T, a.x, hy(a.x, a.z) + 1.2, a.z, 0.42, 0.42, n[0], n[1], 10 + (Math.round(k) - 14)); }
		else { pfosten(a.x, a.z, 0.7, 0.025); tafel(T, a.x, hy(a.x, a.z) + 0.72, a.z, 0.2, 0.2, n[0], n[1], q - 1); }
		tafelRueck(sam, a.x, hy(a.x, a.z) + (ganz ? 1.2 : 0.72), a.z, ganz ? 0.42 : 0.2, n);
	}
	// ---- Bahnübergänge: Andreaskreuz auf beiden Seiten, Pfeiftafeln 250 m davor (aufwärts) und dahinter (abwärts) ----
	for (const u of BB.d.uebergaenge) {
		const p = pose(u.s), ta = Math.atan2(p.tz, p.tx), wa = ta + (u.winkel || 90) * Math.PI / 180, rx = Math.cos(wa), rz = Math.sin(wa);
		for (const sg of [-1, 1]) {
			// Kreuz neben dem Gleis, Vorderseite zu den Wegbenutzern (von der Bahn weg)
			const off = 3.4, qx = p.x - p.tz * 1.9 * sg * 0 + rx * off * sg, qz = p.z + rz * off * sg, hh = hy(qx, qz);
			pfosten(qx, qz, 2.3, 0.04, 0xc9c9c5);
			kreuz(sam, qx, hh + 2.25, qz, rx * sg, rz * sg);
		}
		for (const [ds, richt] of [[-250, -1], [250, 1]]) {
			const s2 = u.s + ds; if (s2 < 40 || s2 > BB.laenge - 80) continue; const a = seite(s2, ds < 0 ? 2.3 : -2.3), n = [-richt * a.p.tx, -richt * a.p.tz];     // Vorderseite zeigt zum ankommenden Zug
			pfosten(a.x, a.z, 2.3, 0.035); const yy = hy(a.x, a.z) + 1.7;
			for (const dy of [0, 0.62]) { tafel(T, a.x, yy + dy, a.z, 0.5, 0.5, n[0], n[1], 9); sam.box(M, a.x - n[0] * 0.02, yy + dy, a.z - n[1] * 0.02, 0.52, 0.52, 0.02, Math.atan2(n[0], n[1]), 0x17181a); }
		}
	}
	if (sam.z) G.add(sam.gruppe('bb-tafel-fest', true, true));
	if (T.length) { const m = new THREE.Mesh(mergeGeometries(T), atlas()); m.name = 'bb-tafeln'; m.castShadow = true; G.add(m); }
	return G;
}
function tafelRueck(sam, x, y, z, b, n) { sam.box('farbe2', x - n[0] * 0.012, y, z - n[1] * 0.012, b, b, 0.012, Math.atan2(n[0], n[1]), 0x8a8d90); }
// Andreaskreuz: zwei Balken (±35°), weiß mit rotem Rand; (nx, nz) = Blickrichtung der Vorderseite
function kreuz(sam, x, y, z, nx, nz) {
	const ry = Math.atan2(nx, nz);
	for (const w of [0.61, -0.61]) { sam.box('farbe2', x, y, z, 1.3, 0.2, 0.03, ry, 0xb02a24, 0, w); sam.box('farbe2', x + nx * 0.02, y, z + nz * 0.02, 1.26, 0.12, 0.03, ry, 0xf3f2ee, 0, w); }
	sam.box('farbe2', x - nx * 0.03, y, z - nz * 0.03, 0.18, 0.18, 0.04, ry, 0x6b6e70);
}

// ---------- Waldtor ----------
function fichte() {
	const teile = [], farbe = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
	teile.push(farbe(new THREE.CylinderGeometry(0.16, 0.32, 5, 6).translate(0, 2.5, 0), 0x3c2f25));
	// elf Etagen (Fichte: weit ausladend unten, spitz oben), je Etage ein flacher, leicht hängender Kegel
	for (let i = 0; i < 11; i++) { const f = i / 10, r = 2.9 * (1 - f) + 0.35, h = 1.9 - f * 0.5, y = 3.2 + f * 10.8; teile.push(farbe(new THREE.ConeGeometry(r, h, 11, 1).translate(0, y, 0).rotateY(i * 0.7), [0x15301b, 0x1b3a22, 0x12281a, 0x1e4026][i % 4])); }
	teile.push(farbe(new THREE.ConeGeometry(0.2, 1.6, 6).translate(0, 14.8, 0), 0x1b3a22));
	return mergeGeometries(teile.map(t => { const q = t.index ? t.toNonIndexed() : t; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); return q; }));
}
export function waldTor(S, hy, klein = false) {
	const G = new THREE.Group(); G.name = 'brockenbahn-waldtor'; const s0 = 12, s1 = 40, pos = [];
	let k = 0; const r = () => { k++; const v = Math.sin(k * 91.7) * 43758.5453; return v - Math.floor(v); };
	for (let s = s0; s <= s1; s += klein ? 4.5 : 3.2) for (const q of [-8, -5.5, -3, -1, 1, 3, 5.5, 8]) {
		if (Math.abs(q) < 3.2 && s > s1 - 2) continue; const a = pose(s + (r() - 0.5) * 2), qq = q + (r() - 0.5) * 1.6; pos.push([a.x - a.tz * qq, a.z + a.tx * qq, 0.75 + r() * 0.55, r() * 6.28]);
	}
	// zwei Reihen weiter außen, höher, damit die Wand von der Seite dicht wirkt
	for (let s = s0 - 6; s <= s1 + 14; s += 4) for (const q of [-12, -10, 10, 12]) { const a = pose(s), qq = q + (r() - 0.5) * 2; pos.push([a.x - a.tz * qq, a.z + a.tx * qq, 0.9 + r() * 0.5, r() * 6.28]); }
	const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }); m.userData.keinSchnee = true; const im = new THREE.InstancedMesh(fichte(), m, pos.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
	pos.forEach((p, i) => { e.set(0, p[3], 0); q.setFromEuler(e); M4.compose(new THREE.Vector3(p[0], hy(p[0], p[1]) - 0.3, p[1]), q, new THREE.Vector3(p[2], p[2] * (1 + (r() - 0.5) * 0.3), p[2])); im.setMatrixAt(i, M4); });
	im.castShadow = true; im.receiveShadow = true; G.add(im); const c = pose(s1 - 8); G.userData = { x: c.x, z: c.z, n: pos.length }; return G;
}
