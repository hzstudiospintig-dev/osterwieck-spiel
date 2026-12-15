// Geheime Untergrundhalle „HZ Untergrund“ unter der Talwiese (Umbau 12.12.2026, Wunsch Ole): schlicht, modern, dunkel –
// dunkles Holz, Schwarz, dunkler Sichtbeton, Glas, indirektes weißes Licht (Lichtfugen, Vouten, Leuchtstreifen). Fünf Bereiche:
// Zentrale (Bootsdock mit Tunnelportal, Glas-Aufzug, Schießstand, Paintball-Arena, Garage, Galerie mit Bar/Konferenz/Leitstand,
// Serverraum), Nordgang mit Kino, Kartbahn-Halle, Südgang mit Tresor, Stunthalle (Schanze, Halfpipe, Driftfläche, Schaumgrube
// mit Sprungturm, Triebwerk-Prüfstand). Alles aus Grundkörpern und selbst gemalten Canvas-Bildern (keine Fremddateien).
// Lokale Koordinaten: Boden y = 0, Zentrale x −60…60, z −32…32 (Decke 16); Tunnelportal bei x = −60 (dort nichts anbauen).
// Gleiche Stoffe werden je Bereich zu einem Gitter zusammengeführt; Bereiche fern der Kamera werden nicht gezeichnet.
// Leuchtflächen sind unbeleuchtete Flächen mit Farbwerten über 1; echte Lichter setzt der Aufrufer (Vorschläge in „lichter“).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KARTHALLE, STRECKE, HALB } from './kartbahn.js';
import { baueAusbau } from './ausbau.js'; // 14.12.2026: Hangar, Labor, Spielhalle Nord, Ball-Arena, Schleuse B

const PI = Math.PI, C = new THREE.Color();
// Lichtfarben: fast nur Weiß (warm bis neutral); die alten Namen bleiben, damit die Bauteile sie weiter benutzen können
export const NEON = { cyan: 0xfff4e4, magenta: 0xf4f2ee, orange: 0xffd9b0, gruen: 0xeef4ea, violett: 0xf2f0f6, weiss: 0xffffff, rot: 0xff3020, blau: 0xe6ecf6, gelb: 0xffeccc, warm: 0xffcf9a };
// Farbe als [r, g, b] (linear), k verstärkt; L = Leuchtfarbe (über 1 = strahlt)
export function rgb(hex, k = 1) { C.set(hex); return [C.r * k, C.g * k, C.b * k]; }
export const L = (hex, k = 2.6) => rgb(hex, k * 0.8);
// Lage-Matrix: Ort, Drehung (x, y, z), Streckung
export function T(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
	return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}
// fester Zufall (jeder Aufbau sieht gleich aus)
let saat = 7;
function zuf() { saat = (saat * 16807) % 2147483647; return saat / 2147483647; }

// Sammelt Grundkörper je Stoff und führt sie am Ende zu einem Gitter je Stoff zusammen.
export class Sammler {
	constructor() { this.t = {}; this.basis = new THREE.Matrix4(); }
	add(stoff, geo, farbe, m) {
		if (m) geo.applyMatrix4(m);
		geo.applyMatrix4(this.basis);
		if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]); // z. B. Extrusionen: sonst lassen sie sich nicht zusammenführen
		const n = geo.attributes.position.count, f = typeof farbe === 'number' ? rgb(farbe) : farbe, a = new Float32Array(n * 3);
		for (let i = 0; i < n; i++) { a[i * 3] = f[0]; a[i * 3 + 1] = f[1]; a[i * 3 + 2] = f[2]; }
		geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
		(this.t[stoff] || (this.t[stoff] = [])).push(geo);
		return geo;
	}
	// Quader: Mitte + Maße (+ Drehung) bzw. q = über Eckwerte
	box(stoff, farbe, x, y, z, bx, by, bz, rx = 0, ry = 0, rz = 0) { return this.add(stoff, new THREE.BoxGeometry(bx, by, bz), farbe, T(x, y, z, rx, ry, rz)); }
	q(stoff, farbe, x0, y0, z0, x1, y1, z1) { return this.box(stoff, farbe, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)); }
	zyl(stoff, farbe, x, y, z, rOben, rUnten, h, seg = 14, rx = 0, ry = 0, rz = 0, offen = false) { return this.add(stoff, new THREE.CylinderGeometry(rOben, rUnten, h, seg, 1, offen), farbe, T(x, y, z, rx, ry, rz)); }
	kegel(stoff, farbe, x, y, z, r, h, seg = 14, rx = 0, ry = 0, rz = 0) { return this.add(stoff, new THREE.ConeGeometry(r, h, seg), farbe, T(x, y, z, rx, ry, rz)); }
	kugel(stoff, farbe, x, y, z, r, sx = 1, sy = 1, sz = 1, seg = 14, rx = 0, ry = 0, rz = 0) { return this.add(stoff, new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), farbe, T(x, y, z, rx, ry, rz, sx, sy, sz)); }
	torus(stoff, farbe, x, y, z, R, r, rx = 0, ry = 0, rz = 0, seg = 28, rs = 8, sx = 1, sy = 1, sz = 1) { return this.add(stoff, new THREE.TorusGeometry(R, r, rs, seg), farbe, T(x, y, z, rx, ry, rz, sx, sy, sz)); }
	// flacher Ring / Scheibe auf dem Boden (zeigt nach oben)
	ring(stoff, farbe, x, y, z, ri, ra, seg = 40, start = 0, bogen = PI * 2) { return this.add(stoff, new THREE.RingGeometry(ri, ra, seg, 1, start, bogen), farbe, T(x, y, z, -PI / 2)); }
	scheibe(stoff, farbe, x, y, z, r, rx = -PI / 2, ry = 0, rz = 0, seg = 24) { return this.add(stoff, new THREE.CircleGeometry(r, seg), farbe, T(x, y, z, rx, ry, rz)); }
	// Rohr von Punkt a nach Punkt b
	rohr(stoff, farbe, a, b, r = 0.03, seg = 8) {
		const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
		const m = new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
		return this.add(stoff, new THREE.CylinderGeometry(r, r, l, seg), farbe, m);
	}
	// Viereck a-b-c-d; „nach“ dreht die Blickrichtung bei Bedarf um
	quad(stoff, farbe, a, b, c, d, uv = null, nach = null) {
		const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
		let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
		let e = [a, b, c, d], t = uv || [[0, 0], [1, 0], [1, 1], [0, 1]];
		if (nach && nx * nach[0] + ny * nach[1] + nz * nach[2] < 0) { e = [b, a, d, c]; t = [t[1], t[0], t[3], t[2]]; nx = -nx; ny = -ny; nz = -nz; }
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(e.flat(), 3));
		g.setAttribute('normal', new THREE.Float32BufferAttribute([nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz], 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(t.flat(), 2));
		g.setIndex([0, 1, 2, 0, 2, 3]);
		return this.add(stoff, g, farbe);
	}
	// Wandflächen mit Bildmaß in Metern (m = Meter je Bildwiederholung)
	wandX(stoff, farbe, x, z0, z1, y0, y1, n, m = 8) { return this.quad(stoff, farbe, [x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], [[z0 / m, y0 / m], [z1 / m, y0 / m], [z1 / m, y1 / m], [z0 / m, y1 / m]], [n, 0, 0]); }
	wandZ(stoff, farbe, z, x0, x1, y0, y1, n, m = 8) { return this.quad(stoff, farbe, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [[x0 / m, y0 / m], [x1 / m, y0 / m], [x1 / m, y1 / m], [x0 / m, y1 / m]], [0, 0, n]); }
	flach(stoff, farbe, y, x0, z0, x1, z1, n = 1, m = 8) { return this.quad(stoff, farbe, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [[x0 / m, z0 / m], [x1 / m, z0 / m], [x1 / m, z1 / m], [x0 / m, z1 / m]], [0, n, 0]); }
	// Band von a nach b, Breite als Vektor w; Bild läuft entlang der Länge (m Meter je Wiederholung)
	band(stoff, farbe, a, b, w, m = 1, nach = null) {
		const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / m;
		return this.quad(stoff, farbe, a, b, [b[0] + w[0], b[1] + w[1], b[2] + w[2]], [a[0] + w[0], a[1] + w[1], a[2] + w[2]], [[0, 0], [l, 0], [l, 1], [0, 1]], nach);
	}
	// Bildausschnitt f (aus Schrift- oder Bildatlas) als Tafel: Mitte m, Richtung rechts r, Richtung hoch h, Höhe (Breite aus dem Seitenverhältnis oder fest)
	tafel(stoff, f, farbe, m, r, h, hoehe, breite = 0) {
		const w = (breite || hoehe * f.verh) / 2, k = hoehe / 2;
		const p = (a, b) => [m[0] + r[0] * a * w + h[0] * b * k, m[1] + r[1] * a * w + h[1] * b * k, m[2] + r[2] * a * w + h[2] * b * k];
		return this.quad(stoff, farbe, p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), [[f.u0, f.v0], [f.u1, f.v0], [f.u1, f.v1], [f.u0, f.v1]]);
	}
	// alles, was fn baut, um (x, y, z) versetzt und um ry gedreht
	versetzt(x, y, z, ry, fn, gr = 1) { const alt = this.basis.clone(); this.basis.multiply(T(x, y, z, 0, ry, 0, gr, gr, gr)); fn(); this.basis.copy(alt); }
	// zusammenführen: ein Gitter je Stoff
	baue(gruppe, stoffe) {
		const aus = {};
		for (const k in this.t) {
			const g = mergeGeometries(this.t[k], false);
			if (!g) throw new Error('Halle: Stoff „' + k + '“ lässt sich nicht zusammenführen');
			for (const e of this.t[k]) e.dispose();
			const n = new THREE.Mesh(g, stoffe[k]); n.name = 'halle_' + k; gruppe.add(n); aus[k] = n;
		}
		this.t = {};
		return aus;
	}
}

// ---------- selbst gemalte Bilder ----------
function leinwand(b, h) { const c = document.createElement('canvas'); c.width = b; c.height = h; return [c, c.getContext('2d')]; }
function textur(c, wdh = false) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (wdh) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }

function bildBeton(hell, fugen) {
	const [c, g] = leinwand(512, 512);
	g.fillStyle = hell; g.fillRect(0, 0, 512, 512);
	for (let i = 0; i < 90; i++) { const r = 30 + zuf() * 90, x = zuf() * 512, y = zuf() * 512, v = zuf() < 0.5 ? 255 : 0; const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(${v},${v},${v},0.045)`); f.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = f; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { g.setTransform(1, 0, 0, 1, dx, dy); g.fillRect(x - r, y - r, r * 2, r * 2); } }
	g.setTransform(1, 0, 0, 1, 0, 0);
	for (let i = 0; i < 5000; i++) { const v = zuf() < 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${0.03 + zuf() * 0.06})`; g.fillRect(zuf() * 512, zuf() * 512, 1 + zuf() * 2, 1 + zuf() * 2); }
	g.fillStyle = 'rgba(0,0,0,0.42)';
	for (const p of [0, 256]) { g.fillRect(p - 1, 0, 3, 512); g.fillRect(0, p - 1, 512, 3); }
	if (fugen) { g.fillStyle = 'rgba(0,0,0,0.5)'; for (const x of [48, 208, 304, 464]) for (const y of [64, 192, 320, 448]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } }
	return textur(c, true);
}
function bildWarn() {
	const [c, g] = leinwand(64, 64); g.fillStyle = '#0c0c0d'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#b9b8b2';
	for (let i = -64; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 16, 64); g.lineTo(i + 80, 0); g.lineTo(i + 64, 0); g.fill(); }
	return textur(c, true);
}
function bildLauf() { // früher Lauflicht, jetzt ruhige weiße Linie
	const [c, g] = leinwand(8, 8); g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 8);
	return textur(c, true);
}
function bildNetz() {
	const [c, g] = leinwand(64, 64); g.fillStyle = 'rgba(200,200,200,0.06)'; g.fillRect(0, 0, 64, 64);
	g.strokeStyle = 'rgba(215,215,210,0.8)'; g.lineWidth = 3;
	for (const p of [0, 32, 64]) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 64); g.moveTo(0, p); g.lineTo(64, p); g.stroke(); }
	return textur(c, true);
}
function bildLuefter() {
	const [c, g] = leinwand(128, 128); g.translate(64, 64);
	for (let i = 0; i < 7; i++) { g.rotate(PI * 2 / 7); g.fillStyle = '#2b3037'; g.beginPath(); g.moveTo(6, -4); g.quadraticCurveTo(40, -30, 60, -8); g.lineTo(58, 10); g.quadraticCurveTo(36, 2, 8, 8); g.fill(); g.strokeStyle = '#59616b'; g.lineWidth = 2; g.stroke(); }
	g.fillStyle = '#14161a'; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); g.fillStyle = '#e8e4da'; g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill();
	const t = textur(c); t.center.set(0.5, 0.5); return t;
}
// Vier kleine Bildschirm-Bilder (Kurven, Listen, Radar, Balken) in einem Bild
function bildSchirme() {
	const [c, g] = leinwand(512, 512);
	for (let k = 0; k < 4; k++) {
		const ox = (k % 2) * 256, oy = (k >> 1) * 256; g.save(); g.translate(ox, oy); g.beginPath(); g.rect(0, 0, 256, 256); g.clip();
		g.fillStyle = '#0a0a0b'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(200,200,190,0.14)'; g.lineWidth = 1;
		for (let i = 0; i <= 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
		g.fillStyle = '#e8e4da'; g.fillRect(0, 0, 256, 18); g.fillStyle = '#0a0a0b'; g.font = 'bold 13px Arial'; g.fillText(['SYSTEM', 'PROTOKOLL', 'ORTUNG', 'ENERGIE'][k], 8, 13);
		if (k === 0) for (const [fa, a] of [['#e8e4da', 30], ['#8f8d88', 55], ['#d8d2c4', 18]]) { g.strokeStyle = fa; g.lineWidth = 3; g.beginPath(); for (let x = 8; x < 250; x += 8) { const y = 140 + Math.sin(x / a * 3 + a) * 40 + (zuf() - 0.5) * 30; x === 8 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
		if (k === 1) for (let i = 0; i < 13; i++) { g.fillStyle = i % 4 === 2 ? '#ffb060' : '#d8d2c4'; g.fillRect(10, 30 + i * 17, 20 + zuf() * 200, 7); }
		if (k === 2) { g.strokeStyle = '#d8d2c4'; g.lineWidth = 2; for (const r of [30, 60, 90]) { g.beginPath(); g.arc(128, 140, r, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(128, 140); g.lineTo(200, 86); g.stroke(); g.fillStyle = '#ff5a48'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(60 + zuf() * 140, 70 + zuf() * 140, 5, 0, 7); g.fill(); } }
		if (k === 3) for (let i = 0; i < 9; i++) { const h = 30 + zuf() * 170; g.fillStyle = h > 150 ? '#ffb060' : '#e8e4da'; g.fillRect(14 + i * 26, 244 - h, 18, h); }
		g.restore();
	}
	return textur(c);
}
export const schirmFeld = k => ({ u0: (k % 2) * 0.5 + 0.004, u1: (k % 2) * 0.5 + 0.496, v1: 1 - (k >> 1) * 0.5 - 0.004, v0: 0.5 - (k >> 1) * 0.5 + 0.004, verh: 1 });
// Schrift-Atlas: jedes Wort einmal malen, als Tafel beliebig oft verwenden
function schriftAtlas(HOCH = 2048) { // HOCH: Höhe des Bildes (der zweite Atlas für den Ausbau ist nur 1024 hoch)
	const [c, g] = leinwand(2048, HOCH); let x = 4, y = 4, zh = 0;
	return {
		tex: textur(c),
		feld(text, px = 64) {
			g.font = `bold ${px}px Arial, Helvetica, sans-serif`; const b = Math.ceil(g.measureText(text).width) + 16, h = Math.ceil(px * 1.25);
			if (x + b > 2044) { x = 4; y += zh + 4; zh = 0; }
			if (y + h > HOCH - 4) console.warn('Halle: Schrift-Atlas voll bei „' + text + '“');
			g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(text, x + 8, y + h / 2 + px * 0.05);
			const f = { u0: x / 2048, u1: (x + b) / 2048, v0: 1 - (y + h) / HOCH, v1: 1 - y / HOCH, verh: b / h };
			x += b + 4; zh = Math.max(zh, h); return f;
		}
	};
}
// Wasser: Wellenbild als Normalenkarte
function bildWellen() {
	const [c, g] = leinwand(128, 128), d = g.createImageData(128, 128), h = (x, y) => Math.sin(x * PI / 16) * 0.5 + Math.sin((x + y) * PI / 32) + Math.sin(y * PI / 8 + Math.sin(x * PI / 32) * 2) * 0.6;
	for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
		const dx = h(x + 1, y) - h(x - 1, y), dy = h(x, y + 1) - h(x, y - 1), i = (y * 128 + x) * 4;
		d.data[i] = 128 + dx * 90; d.data[i + 1] = 128 + dy * 90; d.data[i + 2] = 255; d.data[i + 3] = 255;
	}
	g.putImageData(d, 0, 0);
	const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 2); return t;
}
// dunkles Holz: senkrechte Lamellen mit Maserung und schwarzer Fuge (acht Lamellen je Bild)
function bildHolz() {
	const [c, g] = leinwand(512, 512);
	for (let i = 0; i < 8; i++) {
		const x = i * 64, h = 20 + zuf() * 8, sa = 34 + zuf() * 10, l = 17 + zuf() * 7;
		g.fillStyle = `hsl(${h},${sa}%,${l}%)`; g.fillRect(x, 0, 64, 512);
		for (let k = 0; k < 46; k++) { const px = x + 3 + zuf() * 56, w = 0.6 + zuf() * 1.6, d = zuf() < 0.6; g.strokeStyle = d ? `rgba(0,0,0,${0.08 + zuf() * 0.2})` : `rgba(255,220,170,${0.03 + zuf() * 0.07})`; g.lineWidth = w; g.beginPath(); g.moveTo(px, 0); const a = (zuf() - 0.5) * 7; g.bezierCurveTo(px + a, 170, px - a, 340, px, 512); g.stroke(); }
		const f = g.createLinearGradient(x, 0, x + 64, 0); f.addColorStop(0, 'rgba(0,0,0,0.5)'); f.addColorStop(0.1, 'rgba(0,0,0,0)'); f.addColorStop(0.86, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,0.6)'); g.fillStyle = f; g.fillRect(x, 0, 64, 512);
		g.fillStyle = '#050403'; g.fillRect(x + 59, 0, 5, 512);
	}
	return textur(c, true);
}
// Lichtschleier: unten hell, nach oben schwarz (wird addiert)
function bildSchein() {
	const [c, g] = leinwand(8, 128), f = g.createLinearGradient(0, 128, 0, 0);
	f.addColorStop(0, '#ffffff'); f.addColorStop(0.25, '#8a8a8a'); f.addColorStop(0.6, '#2a2a2a'); f.addColorStop(1, '#000000'); g.fillStyle = f; g.fillRect(0, 0, 8, 128);
	const t = textur(c); t.wrapS = THREE.RepeatWrapping; return t;
}

function baueStoffe() {
	const S = THREE.MeshStandardMaterial, B = THREE.MeshBasicMaterial, atlas = schriftAtlas(), atlas2 = schriftAtlas(2048); // atlas2: Schrift der Ausbau-Bereiche (14.12.)
	const versatz = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
	return {
		atlas, atlas2,
		matt: new S({ vertexColors: true, roughness: 0.85, metalness: 0.02 }),
		metall: new S({ vertexColors: true, roughness: 0.34, metalness: 0.3 }),
		pb: new S({ vertexColors: true, roughness: 0.6, metalness: 0.0 }),
		leucht: new B({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), // Prüfer 15.12.: Leuchtstreifen lagen exakt in der Wandebene (halle_metall/matt): Versatz nach vorn
		blinkA: new B({ vertexColors: true, side: THREE.DoubleSide }), blinkB: new B({ vertexColors: true, side: THREE.DoubleSide }), blinkC: new B({ vertexColors: true, side: THREE.DoubleSide }),
		glas: new S({ vertexColors: true, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.35, depthWrite: false, side: THREE.DoubleSide }),
		boden: new S({ vertexColors: true, map: bildBeton('#4b4d51', false), roughness: 0.32, metalness: 0.18 }),
		wand: new S({ vertexColors: true, map: bildBeton('#66686c', true), roughness: 0.92, metalness: 0 }),
		holz: new S({ vertexColors: true, map: bildHolz(), roughness: 0.62, metalness: 0.02 }),
		farbe: new S({ vertexColors: true, roughness: 0.5, metalness: 0.05, ...versatz }),
		warn: new S({ vertexColors: true, map: bildWarn(), roughness: 0.7, side: THREE.DoubleSide, ...versatz }),
		lauf: new B({ vertexColors: true, map: bildLauf(), side: THREE.DoubleSide, ...versatz }),
		schild: new B({ vertexColors: true, map: atlas.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...versatz }),
		schild2: new B({ vertexColors: true, map: atlas2.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...versatz }),
		schein: new B({ vertexColors: true, map: bildSchein(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
		bild: new B({ vertexColors: true, map: bildSchirme(), side: THREE.DoubleSide }),
		netz: new B({ vertexColors: true, map: bildNetz(), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
		luefter: new B({ map: bildLuefter(), transparent: true, side: THREE.DoubleSide, vertexColors: true }),
		wasser: new S({ color: 0x0b0e10, roughness: 0.05, metalness: 0.6, normalMap: bildWellen(), normalScale: new THREE.Vector2(0.5, 0.5), transparent: true, opacity: 0.88, emissive: 0x0b0d0f, emissiveIntensity: 0.5 })
	};
}

// Blickrichtungen für Tafeln: [rechts, hoch]
export const AM_BODEN = [[1, 0, 0], [0, 0, -1]], AM_BODEN_N = [[-1, 0, 0], [0, 0, 1]], AM_BODEN_X = [[0, 0, 1], [1, 0, 0]], NACH_Z = [[1, 0, 0], [0, 1, 0]], NACH_MZ = [[-1, 0, 0], [0, 1, 0]], NACH_X = [[0, 0, -1], [0, 1, 0]], NACH_MX = [[0, 0, 1], [0, 1, 0]];
export const GLAS = rgb(0xd5dadf), DUNKEL = 0x121315, STAHL = 0x2c2e31;

// ---------- Kanal / Dock ----------
function dock(H) {
	const { s, sperre, atlas } = H, BW = 0x8a8d92;
	s.wandZ('wand', BW, -5, -60, -34, -2.5, 0, 1); s.wandZ('wand', BW, 5, -60, -34, -2.5, 0, -1); s.wandX('wand', BW, -34, -5, 5, -2.5, 0, -1);
	s.wandX('wand', BW, -60, -5, -4.5, -2.5, 0, 1); s.wandX('wand', BW, -60, 4.5, 5, -2.5, 0, 1);
	s.flach('wand', 0x4a5057, -2.5, -60, -5, -34, 5);
	// Wasser (eigenes Gitter, Wellen wandern)
	const w = new THREE.Mesh(new THREE.PlaneGeometry(26, 10), H.stoffe.wasser); w.rotation.x = -PI / 2; w.position.set(-47, -1, 0); w.name = 'halle_wasser'; H.gruppe.add(w);
	H.anim.push(t => { H.stoffe.wasser.normalMap.offset.set(t * 0.03, t * 0.017); });
	// Tunnelportal mit Lichtrahmen (12.12. abends: Öffnung z −6…6 bis y = 5, so breit wie der Tunnel mit seinen Fahrwegen)
	for (const sz of [-1, 1]) {
		s.q('metall', DUNKEL, -60, -2.5, sz * 6, -59.2, 6, sz * 6.9);
		s.band('lauf', L(NEON.cyan, 3), [-59.18, 0, sz * 6.22], [-59.18, 5.2, sz * 6.22], [0, 0, sz * 0.26], 1.2);
		s.band('lauf', L(NEON.cyan, 3), [-59.9, 0, sz * 5.99], [-59.9, 5, sz * 5.99], [0.6, 0, 0], 1.2);
		s.band('warn', 0xffffff, [-59.17, 0, sz * 6.56], [-59.17, 1.6, sz * 6.56], [0, 0, sz * 0.3], 0.5, [1, 0, 0]);
		s.box('blinkA', L(NEON.orange, 3), -59.1, 6.25, sz * 6.5, 0.24, 0.24, 0.24);
		// Steg vom Tunnel-Fahrweg zum Kai: Boden auf Hallenhöhe über dem vorderen Becken (z 2,5…5), Seiten zum Wasser
		s.flach('boden', 0xffffff, 0, -60, Math.min(sz * 2.5, sz * 5), -50, Math.max(sz * 2.5, sz * 5));
		s.wandZ('wand', BW, sz * 2.5, -60, -50, -2.5, 0, -sz); s.wandX('wand', BW, -50, Math.min(sz * 2.5, sz * 4.9), Math.max(sz * 2.5, sz * 4.9), -2.5, 0, 1);
		s.q('metall', STAHL, -60, -0.3, sz * 2.38, -50, 0.012, sz * 2.56); s.q('metall', STAHL, -50.18, -0.3, sz * 2.5, -50, 0.012, sz * 4.9);
		s.band('warn', 0xffffff, [-60, 0.02, sz * 2.75], [-50, 0.02, sz * 2.75], [0, 0, sz * 0.4], 0.9, [0, 1, 0]);
		s.band('lauf', L(NEON.cyan, 2.6), [-60, -0.24, sz * 2.43], [-50, -0.24, sz * 2.43], [0, 0.13, 0], 1.5);
	}
	s.q('metall', DUNKEL, -60, 5, -6.9, -59.2, 6, 6.9);
	s.band('lauf', L(NEON.cyan, 3), [-59.18, 5.2, -6.48], [-59.18, 5.2, 6.48], [0, 0.26, 0], 1.2);
	s.band('lauf', L(NEON.cyan, 3), [-59.9, 4.99, -6], [-59.9, 4.99, 6], [0.6, 0, 0], 1.2);
	s.tafel('schild', atlas.feld('DOCK 01', 96), L(NEON.cyan, 2.4), [-59.9, 7.0, 0], ...NACH_X, 1.1);
	// Kaikanten: Stahlkante, Warnband, Lauflicht zum Wasser, Leitlinie
	for (const sz of [-1, 1]) {
		s.q('metall', STAHL, -50, -0.3, sz * 4.88, -34, 0.012, sz * 5.06);
		s.band('warn', 0xffffff, [-50, 0.02, sz * 5.06], [-34, 0.02, sz * 5.06], [0, 0, sz * 0.45], 0.9, [0, 1, 0]);
		s.band('lauf', L(NEON.cyan, 2.6), [-50, -0.24, sz * 4.87], [-34, -0.24, sz * 4.87], [0, 0.13, 0], 1.5);
		s.flach('farbe', 0x474c54, 0.012, -59.2, sz * 5.51, -34, sz * 8);
		s.flach('leucht', L(NEON.cyan, 1.8), 0.03, -59.2, sz * 7.95, -34, sz * 8.05);
		for (const x of [-41, -36]) { // Poller (vorne frei: Weg vom Tunnel auf den Kai)
			s.zyl('metall', 0x101113, x, 0.28, sz * 5.75, 0.15, 0.2, 0.56, 12); s.zyl('metall', 0x101113, x, 0.59, sz * 5.75, 0.25, 0.25, 0.09, 12); s.zyl('leucht', L(NEON.cyan, 2.5), x, 0.44, sz * 5.75, 0.185, 0.185, 0.05, 12);
			sperre(x - 0.25, sz * 5.75 - 0.25, x + 0.25, sz * 5.75 + 0.25, 0.65);
		}
		// Leiter ins Wasser
		for (const dx of [-0.25, 0.25]) { s.rohr('metall', 0x2a2c2f, [-46 + dx, -2.3, sz * 4.84], [-46 + dx, 1.0, sz * 4.84], 0.03); s.rohr('metall', 0x2a2c2f, [-46 + dx, 1.0, sz * 4.84], [-46 + dx, 1.0, sz * 5.4], 0.03); s.rohr('metall', 0x2a2c2f, [-46 + dx, 1.0, sz * 5.4], [-46 + dx, 0, sz * 5.4], 0.03); }
		for (let y = -2.2; y < 0; y += 0.3) s.rohr('metall', 0x2a2c2f, [-46.25, y, sz * 4.84], [-45.75, y, sz * 4.84], 0.02, 6);
		// Fender und Unterwasserleuchten
		for (let x = -44; x <= -36; x += 2) s.zyl('matt', 0x0b0b0c, x, -0.8, sz * 4.8, 0.17, 0.17, 1.3, 10);
		for (let x = -48; x <= -36; x += 4) s.wandZ('leucht', L(NEON.cyan, 3.2), sz * 4.97, x - 0.5, x + 0.5, -1.75, -1.6, -sz);
		// Lichtmast am Ende des Stegs
		s.zyl('metall', DUNKEL, -34.6, 2.6, sz * 8.7, 0.07, 0.1, 5.2, 10); s.box('metall', DUNKEL, -34.6, 5.15, sz * 8.0, 0.1, 0.1, 1.5); s.box('leucht', L(NEON.weiss, 2.6), -34.6, 5.06, sz * 7.5, 0.3, 0.06, 0.5);
		sperre(-34.75, sz * 8.7 - 0.15, -34.45, sz * 8.7 + 0.15, 5.2);
	}
	// Kopfseite des Beckens
	s.q('metall', STAHL, -34.12, -0.3, -5.06, -33.94, 0.012, 5.06);
	s.band('warn', 0xffffff, [-33.94, 0.02, -5.5], [-33.94, 0.02, 5.5], [0.45, 0, 0], 0.9, [0, 1, 0]);
	s.band('lauf', L(NEON.cyan, 2.6), [-34.13, -0.24, -4.87], [-34.13, -0.24, 4.87], [0, 0.13, 0], 1.5);
	for (const z of [-2.5, 2.5]) { s.zyl('metall', 0x101113, -33.2, 0.28, z, 0.15, 0.2, 0.56, 12); s.zyl('metall', 0x101113, -33.2, 0.59, z, 0.25, 0.25, 0.09, 12); s.zyl('leucht', L(NEON.cyan, 2.5), -33.2, 0.44, z, 0.185, 0.185, 0.05, 12); sperre(-33.45, z - 0.25, -32.95, z + 0.25, 0.65); }
	// Dock-Pult mit Schirm
	s.box('metall', DUNKEL, -38, 0.55, 9.2, 0.9, 1.1, 0.45); s.box('metall', STAHL, -38, 1.18, 9.12, 1.0, 0.06, 0.7, 0.5);
	s.tafel('bild', schirmFeld(2), [1.3, 1.3, 1.3], [-38, 1.22, 9.1], [-1, 0, 0], [0, 0.48, 0.88], 0.5, 0.8);
	sperre(-38.5, 8.9, -37.5, 9.5, 1.3);
	s.tafel('schild', atlas.feld('DOCK', 96), rgb(0xd9d8d2), [-47, 0.02, 9.6], ...AM_BODEN, 1.3);
	H.lichter.push([-47, 4.5, 0, 0xfff0dc, 240, 38]);
}

// ---------- Gläserner Aufzug bei (−30, −27), Tür nach +z ----------
function aufzug(H) {
	const { s, sperre, atlas } = H, x = -30, z = -27;
	for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
		s.box('metall', DUNKEL, x + a * 1.55, 8, z + b * 1.55, 0.18, 16, 0.18);
		s.box('leucht', L(NEON.cyan, 2.6), x + a * 1.66, 8, z + b * 1.66, 0.05, 16, 0.05); // Leuchtband bis zur Decke
	}
	for (const y of [2.72, 5, 7.5, 10, 12.5, 15]) for (const d of [-1, 1]) { s.box('metall', DUNKEL, x, y, z + d * 1.55, 3.1, 0.12, 0.12); s.box('metall', DUNKEL, x + d * 1.55, y, z, 0.12, 0.12, 3.1); }
	s.box('glas', GLAS, x, 8, z - 1.55, 2.95, 16, 0.03); s.box('glas', GLAS, x - 1.55, 8, z, 0.03, 16, 2.95); s.box('glas', GLAS, x + 1.55, 8, z, 0.03, 16, 2.95);
	s.box('glas', GLAS, x, 9.39, z + 1.55, 2.95, 13.22, 0.03);
	// Kabine
	s.box('metall', STAHL, x, 0.06, z, 2.9, 0.12, 2.9); s.box('metall', DUNKEL, x, 2.58, z, 2.9, 0.16, 2.9);
	s.box('leucht', L(NEON.warm, 2.2), x, 2.49, z, 2.2, 0.02, 2.2);
	s.box('leucht', L(NEON.cyan, 1.6), x, 0.13, z, 2.6, 0.02, 0.06); s.box('leucht', L(NEON.cyan, 1.6), x, 0.13, z, 0.06, 0.02, 2.6);
	s.rohr('metall', 0x9aa1aa, [x - 1.35, 1.0, z - 1.42], [x + 1.35, 1.0, z - 1.42], 0.025);
	for (const d of [-0.4, 0.4]) s.rohr('metall', 0x0c0c0d, [x + d, 2.66, z - 0.4], [x + d, 15.9, z - 0.4], 0.02, 6);
	// Tür: zwei Glasflügel mit Stahlkante, Kopfband mit Schrift
	for (const d of [-1, 1]) { s.box('glas', rgb(0xdfe4e8), x + d * 0.62, 1.38, z + 1.5, 1.2, 2.5, 0.04); s.box('metall', 0x9aa1aa, x + d * 0.03, 1.38, z + 1.5, 0.03, 2.5, 0.05); s.box('metall', DUNKEL, x + d * 1.32, 1.38, z + 1.55, 0.2, 2.6, 0.14); }
	s.box('metall', DUNKEL, x, 2.95, z + 1.58, 3.1, 0.5, 0.14);
	s.tafel('schild', atlas.feld('AUFZUG', 72), L(NEON.cyan, 2.4), [x, 2.95, z + 1.66], ...NACH_Z, 0.34);
	// Rufsäule rechts der Tür
	s.box('metall', DUNKEL, x + 2.0, 0.6, z + 1.62, 0.16, 1.2, 0.12); s.box('leucht', L(NEON.gruen, 2.6), x + 2.0, 1.08, z + 1.69, 0.08, 0.08, 0.02); s.box('blinkB', L(NEON.cyan, 2), x + 2.0, 0.92, z + 1.69, 0.08, 0.03, 0.02);
	sperre(x - 1.65, z - 1.65, x + 1.65, z + 1.65, 16);
	// Bodenmarke vor der Tür
	for (const d of [-1, 1]) s.flach('leucht', L(NEON.cyan, 1.6), 0.03, x + d * 1.3 - 0.04, z + 1.9, x + d * 1.3 + 0.04, z + 4.2);
	s.flach('leucht', L(NEON.cyan, 1.6), 0.03, x - 1.3, z + 4.16, x + 1.3, z + 4.24);
	s.tafel('schild', atlas.feld('AUFZUG', 72), rgb(0xdfe6ee), [x, 0.02, z + 4.8], ...AM_BODEN, 0.55);
}

// Ledersessel (Sitzrichtung lokal +z)
export function sessel(s, x, y, z, ry, leder = 0x3a3534) {
	s.versetzt(x, y, z, ry, () => {
		s.box('matt', leder, 0, 0.48, 0, 0.6, 0.13, 0.58); s.box('matt', leder, 0, 0.95, -0.28, 0.58, 0.82, 0.12, -0.13); s.box('matt', leder, 0, 1.42, -0.34, 0.36, 0.2, 0.1, -0.13);
		for (const d of [-1, 1]) { s.box('metall', 0x8d949d, d * 0.33, 0.68, 0.02, 0.06, 0.05, 0.46); s.box('metall', 0x8d949d, d * 0.33, 0.58, -0.12, 0.05, 0.2, 0.05); }
		s.zyl('metall', 0x8d949d, 0, 0.24, 0, 0.04, 0.04, 0.4, 8); s.box('metall', 0x8d949d, 0, 0.04, 0, 0.62, 0.04, 0.07); s.box('metall', 0x8d949d, 0, 0.04, 0, 0.07, 0.04, 0.62);
	});
}
// Topfpflanze
export function pflanze(s, x, y, z, h = 1.6) {
	s.zyl('matt', 0x1b1c1f, x, y + 0.28, z, 0.3, 0.22, 0.56, 12); s.zyl('matt', 0x2b1d14, x, y + 0.56, z, 0.27, 0.27, 0.02, 12);
	s.zyl('matt', 0x3b2a1c, x, y + 0.56 + h * 0.25, z, 0.03, 0.05, h * 0.5, 6);
	for (let i = 0; i < 9; i++) { const a = i * 2.4, n = 0.5 + (i % 3) * 0.22, r = 0.28 + (i % 3) * 0.1;
		s.add('matt', new THREE.SphereGeometry(0.5, 8, 6), i % 2 ? 0x2f7d3a : 0x1f5c2c, new THREE.Matrix4().multiplyMatrices(T(x + Math.cos(a) * r, y + 0.56 + h * (0.45 + i * 0.055), z - Math.sin(a) * r, 0, a, n), T(0, 0, 0, 0, 0, 0, 0.16, h * 0.42, 0.42))); }
}

// ---------- Galerie (y = 5) mit Kommandozentrale, Bar, Lounge; Treppe an der Kante z = −12 ----------
function galerie(H) {
	const { s, sperre, boeden, atlas } = H;
	const oben = (x0, z0, x1, z1, h) => sperre(x0, z0, x1, z1, 5 + h, 5);
	s.q('matt', 0x0c0c0d, -32, 4.6, -32, 8, 4.985, -12);
	s.flach('holz', 0xffffff, 5.0, -32, -32, 8, -12, 1, 4);
	s.flach('matt', 0x0c0c0d, 4.59, -32, -32, 8, -12, -1);
	boeden.push({ x0: -32, z0: -32, x1: 8, z1: -12, y0: 5, y1: 5, achse: 'x' });
	// Lichtkante + Deckenlichtleisten an der Unterseite
	s.band('lauf', L(NEON.cyan, 2.4), [-32, 4.7, -11.96], [8, 4.7, -11.96], [0, 0.16, 0], 2); s.band('lauf', L(NEON.cyan, 2.4), [8.04, 4.7, -12], [8.04, 4.7, -32], [0, 0.16, 0], 2); s.band('lauf', L(NEON.cyan, 2.4), [-32.04, 4.7, -32], [-32.04, 4.7, -12], [0, 0.16, 0], 2);
	for (const z of [-14, -18, -22, -26, -30]) for (let x = -28; x <= 4; x += 8) s.box('leucht', L(NEON.weiss, 2.2), x, 4.57, z, 6, 0.03, 0.2);
	// Stützen
	for (const x of [-31.7, -23.8, -15.9, -8, -0.1, 7.7]) for (const z of [-12.3, -22]) {
		s.box('matt', 0x161718, x, 2.3, z, 0.5, 4.6, 0.5); s.box('leucht', L(NEON.cyan, 1.8), x, 4.42, z, 0.54, 0.06, 0.54); s.box('metall', DUNKEL, x, 0.15, z, 0.6, 0.3, 0.6);
		sperre(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 4.6);
	}
	// Glasgeländer (a → b), y0 = Fußhöhe; unten = 5 → sperrt nur auf der Galerie
	const gelaender = (ax, az, bx, bz, y0 = 5, unten = 5) => {
		const lx = bx - ax, lz = bz - az, l = Math.hypot(lx, lz), mx = (ax + bx) / 2, mz = (az + bz) / 2, ry = Math.atan2(-lz, lx);
		s.box('glas', GLAS, mx, y0 + 0.57, mz, l, 1.0, 0.03, 0, ry); s.box('metall', 0xa7aeb7, mx, y0 + 1.1, mz, l, 0.05, 0.07, 0, ry); s.box('metall', DUNKEL, mx, y0 + 0.05, mz, l, 0.1, 0.08, 0, ry);
		s.box('leucht', L(NEON.cyan, 1.5), mx, y0 + 0.115, mz, l, 0.02, 0.05, 0, ry);
		for (let i = 0, n = Math.round(l / 2); i <= n; i++) s.box('metall', 0xa7aeb7, ax + lx * i / n, y0 + 0.55, az + lz * i / n, 0.05, 1.1, 0.05);
		sperre(ax - 0.06, az - 0.06, bx + 0.06, bz + 0.06, y0 + 1.1, unten);
	};
	gelaender(-32, -12, -22, -12); gelaender(-20, -12, 8, -12); gelaender(8, -12, 8, -32); gelaender(-32, -32, -32, -12);
	// Treppe: Podest x −22…−20, Lauf x −20…−12 (5 m Höhe auf 8 m, 32°), neben der Galeriekante
	const N = 28, tr = 8 / N, st = 5 / N, w = -Math.atan2(5, 8);
	for (let i = 0; i < N; i++) { const x = -20 + (i + 0.5) * tr, y = 5 - (i + 0.5) * st; s.box('metall', STAHL, x, y - 0.03, -10.75, tr + 0.02, 0.06, 2.3); s.box('leucht', L(NEON.cyan, 1.5), x + tr / 2, y - 0.075, -10.75, 0.03, 0.03, 2.2); }
	for (const z of [-11.93, -9.57]) {
		s.box('metall', DUNKEL, -16, 2.26, z, 9.5, 0.34, 0.08, 0, 0, w); s.box('glas', GLAS, -16.15, 3.2, z, 8.7, 0.95, 0.03, 0, 0, w);
		s.rohr('metall', 0xa7aeb7, [-20, 6.1, z], [-12, 1.1, z], 0.035); s.rohr('leucht', L(NEON.cyan, 1.6), [-20, 6.04, z], [-12, 1.04, z], 0.012, 5);
		for (let i = 0; i <= 4; i++) s.box('metall', 0xa7aeb7, -20 + i * 2, 5 - i * 1.25 + 0.5, z, 0.05, 1.2, 0.05);
	}
	s.q('matt', 0x0c0c0d, -22, 4.6, -12, -20, 4.985, -9.5); s.flach('holz', 0xffffff, 5.0, -22, -12, -20, -9.5, 1, 4);
	for (const x of [-21.8, -20.2]) s.box('matt', 0x161718, x, 2.3, -9.72, 0.3, 4.6, 0.3);
	gelaender(-22, -9.5, -20, -9.5, 5, undefined); gelaender(-22, -12, -22, -9.5, 5, undefined);
	sperre(-22, -9.62, -12, -9.5, 6.1); sperre(-20, -12.06, -12, -11.94, 6.1);
	s.band('warn', 0xffffff, [-11.95, 0.02, -11.9], [-11.95, 0.02, -9.6], [0.4, 0, 0], 0.8, [0, 1, 0]);
	boeden.push({ x0: -22, z0: -12, x1: -20, z1: -9.5, y0: 5, y1: 5, achse: 'x' }, { x0: -20, z0: -12, x1: -12, z1: -9.5, y0: 5, y1: 0, achse: 'x' });

	// Videowand an der Rückwand (Bild malt videowand())
	s.q('metall', 0x0d0e10, -24.3, 6.1, -31.95, 2.3, 13.7, -31.72);
	for (const x of [-24.5, 2.5]) s.box('leucht', L(NEON.magenta, 2.4), x, 9.9, -31.7, 0.1, 7.6, 0.06);
	s.q('matt', 0x1b1d21, -22, 5, -31.9, 0, 5.7, -31.3); s.box('leucht', L(NEON.cyan, 1.8), -11, 5.06, -31.28, 22, 0.04, 0.03); oben(-22, -31.9, 0, -31.3, 0.7);
	// Kommandopult mit drei Monitoren
	s.q('metall', 0x1a1c20, -11.4, 5.72, -28.7, -6.6, 5.78, -27.5); s.box('leucht', L(NEON.cyan, 2), -9, 5.7, -27.49, 4.7, 0.025, 0.02);
	for (const x of [-11.1, -6.9]) s.q('metall', 0x1a1c20, x - 0.05, 5, -28.6, x + 0.05, 5.72, -27.6);
	s.q('metall', 0x1a1c20, -11, 5.2, -28.62, -7, 5.72, -28.56);
	for (const [k, dx, a] of [[0, -1.38, 0.38], [2, 0, 0], [3, 1.38, -0.38]]) {
		const mx = -9 + dx, mz = -28.42 + Math.abs(dx) * 0.2, r = [Math.cos(a), 0, -Math.sin(a)];
		s.box('metall', 0x0b0c0e, mx - Math.sin(a) * 0.03, 6.5, mz - Math.cos(a) * 0.03, 1.36, 0.8, 0.04, 0, a); s.rohr('metall', 0x8d949d, [mx, 5.78, mz - 0.1], [mx, 6.3, mz - 0.06], 0.03);
		s.tafel('bild', schirmFeld(k), [1.25, 1.25, 1.25], [mx, 6.5, mz], r, [0, 1, 0], 0.72, 1.28);
	}
	s.box('metall', 0x0b0c0e, -9, 5.8, -27.85, 0.9, 0.03, 0.3); s.box('leucht', L(NEON.cyan, 1.2), -9, 5.82, -27.85, 0.8, 0.005, 0.2);
	sessel(s, -9, 5, -26.7, PI); oben(-11.4, -28.7, -6.6, -27.5, 1.9); oben(-9.4, -27.1, -8.6, -26.3, 1.5);
	// Konferenztisch aus Glas mit zwölf Sesseln
	s.box('glas', rgb(0xdfe4e8), -18, 5.76, -19.5, 7, 0.05, 2.2); s.box('leucht', L(NEON.cyan, 1.4), -18, 5.725, -19.5, 6.4, 0.02, 0.05);
	for (const x of [-20.3, -15.7]) { s.box('metall', 0x1a1c20, x, 5.37, -19.5, 0.5, 0.7, 1.3); s.box('metall', 0x8d949d, x, 5.03, -19.5, 0.9, 0.06, 1.7); }
	for (const x of [-20.8, -19.4, -18, -16.6, -15.2]) { sessel(s, x, 5, -17.95, PI); sessel(s, x, 5, -21.05, 0); }
	sessel(s, -22.0, 5, -19.5, PI / 2); sessel(s, -14.0, 5, -19.5, -PI / 2);
	s.zyl('metall', 0x0b0c0e, -18, 5.82, -19.5, 0.16, 0.2, 0.08, 16); s.kegel('leucht', L(NEON.cyan, 1.3), -18, 6.0, -19.5, 0.1, 0.28, 4);
	oben(-22.5, -21.6, -13.5, -17.4, 1.0);
	// Bar: beleuchtetes Regal, Tresen, Hocker
	s.q('metall', 0x141518, 6.9, 5, -30.5, 7.08, 7.95, -23.5); s.wandX('leucht', L(NEON.warm, 1.5), 6.89, -30.4, -23.6, 5.5, 7.9, -1);
	s.q('metall', 0x141518, 6.4, 7.9, -30.5, 7.08, 8.0, -23.5); s.q('metall', 0x141518, 6.4, 5, -30.5, 6.9, 5.5, -23.5);
	const FL = [0x1d5a3a, 0x6a3a12, 0x1a2f5a, 0x7a1020, 0xcfd6dd, 0x23272d];
	for (let i = 0; i < 4; i++) { const y = 5.5 + i * 0.6; s.box('metall', 0x0b0c0e, 6.65, y, -27, 0.46, 0.035, 6.9);
		if (i < 4) for (let z = -30.2; z < -23.7; z += 0.3) { if (zuf() < 0.15) continue; const f = FL[Math.floor(zuf() * 6)], h = 0.22 + zuf() * 0.1; s.zyl('matt', f, 6.66, y + 0.02 + h / 2, z, 0.045, 0.045, h, 7); s.zyl('matt', f, 6.66, y + 0.07 + h, z, 0.016, 0.03, 0.1, 6); } }
	s.q('metall', 0x191b1f, 4.1, 5, -30.5, 4.75, 6.02, -23.5); s.q('metall', 0x0c0d0f, 3.92, 6.02, -30.6, 4.92, 6.1, -23.4);
	s.box('leucht', L(NEON.magenta, 2.4), 4.08, 5.14, -27, 0.02, 0.06, 6.9); s.box('leucht', L(NEON.magenta, 2.4), 3.95, 6.0, -27, 0.02, 0.025, 7.1);
	for (let z = -29.6; z <= -24.3; z += 1.3) { s.zyl('matt', 0x2b1a12, 3.42, 5.78, z, 0.2, 0.2, 0.08, 14); s.zyl('metall', 0x8d949d, 3.42, 5.4, z, 0.03, 0.03, 0.72, 8); s.zyl('metall', 0x8d949d, 3.42, 5.02, z, 0.22, 0.22, 0.03, 14); s.torus('metall', 0x8d949d, 3.42, 5.3, z, 0.15, 0.012, PI / 2, 0, 0, 14, 5); }
	oben(3.15, -30.6, 4.92, -23.4, 1.1); oben(6.4, -30.5, 7.1, -23.5, 3.0);
	// Sofaecke: zwei Sofas über Eck, Glastisch, Teppich, Stehlampe
	const SF = 0x4a4d55, SK = 0x60646d;
	s.flach('farbe', 0x221d1a, 5.012, -30.3, -18.6, -24.4, -14.3); s.flach('farbe', 0x8a6a3a, 5.014, -30.1, -18.4, -24.6, -18.32); s.flach('farbe', 0x8a6a3a, 5.014, -30.1, -14.58, -24.6, -14.5);
	s.q('matt', SF, -30, 5.08, -14.3, -25, 5.42, -13.3); s.q('matt', SF, -30, 5.42, -13.55, -25, 5.98, -13.3);
	for (let i = 0; i < 3; i++) s.q('matt', SK, -29.75 + i * 1.52, 5.42, -14.26, -28.3 + i * 1.52, 5.56, -13.58);
	for (const x of [-30.1, -24.9]) s.q('matt', SF, x - 0.12, 5.08, -14.3, x + 0.12, 5.72, -13.3);
	s.q('matt', SF, -31.4, 5.08, -18.3, -30.4, 5.42, -14.6); s.q('matt', SF, -31.4, 5.42, -18.3, -31.15, 5.98, -14.6);
	for (let i = 0; i < 2; i++) s.q('matt', SK, -31.12, 5.42, -18.1 + i * 1.75, -30.44, 5.56, -16.45 + i * 1.75);
	s.box('glas', rgb(0xdfe4e8), -27.6, 5.42, -16.4, 1.8, 0.04, 1.0); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.box('metall', 0x8d949d, -27.6 + a * 0.82, 5.2, -16.4 + b * 0.42, 0.04, 0.4, 0.04);
	s.rohr('metall', 0x8d949d, [-24.6, 5, -13.5], [-24.6, 6.7, -13.5], 0.02); s.kugel('leucht', L(NEON.warm, 2.2), -24.6, 6.8, -13.5, 0.16); s.zyl('metall', 0x8d949d, -24.6, 5.02, -13.5, 0.18, 0.18, 0.03, 12);
	oben(-30.2, -14.3, -24.8, -13.3, 1.0); oben(-31.4, -18.3, -30.4, -14.6, 1.0); oben(-28.5, -16.9, -26.7, -15.9, 0.45);
	for (const [x, z] of [[-31.2, -12.9], [-23.6, -13.1], [7.2, -12.9], [7.2, -22.6], [3.0, -31.2], [-25.3, -31.2], [-31.2, -24.3]]) { pflanze(s, x, 5, z, 1.5 + zuf() * 0.5); oben(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 1.6); }
	H.lichter.push([-12, 9.5, -22, 0xffe2c0, 300, 36], [-12, 3.6, -22, 0xfff4e6, 150, 26]);
}

// eigene bewegliche Gruppe mit eigenem Sammler
function teil(H, eltern, x, y, z, bau) { const g = new THREE.Group(); g.position.set(x, y, z); eltern.add(g); const t = new Sammler(); bau(t); t.baue(g, H.stoffe); return g; }

// ---------- unter der Galerie: Serverschränke, Werkbank, Robotarm ----------
function unterGalerie(H) {
	const { s, sperre, atlas } = H;
	const rack = (x, z, n) => { // n = +1: Front zeigt nach +z
		s.box('metall', 0x0f1114, x, 1.1, z, 0.78, 2.2, 1.0); const zv = z + n * 0.505;
		s.quad('matt', rgb(0x050608), [x - 0.33, 0.2, zv], [x + 0.33, 0.2, zv], [x + 0.33, 2.1, zv], [x - 0.33, 2.1, zv], null, [0, 0, n]);
		for (let r = 0; r < 9; r++) for (let c = 0; c < 4; c++) {
			if (zuf() < 0.3) continue;
			const st = ['blinkA', 'blinkB', 'blinkC', 'leucht'][Math.floor(zuf() * 4)], fa = zuf() < 0.65 ? NEON.gruen : zuf() < 0.5 ? NEON.orange : NEON.cyan, lx = x - 0.26 + c * 0.1, ly = 0.34 + r * 0.2, zl = zv + n * 0.004;
			s.quad(st, L(fa, 2.6), [lx, ly, zl], [lx + 0.06, ly, zl], [lx + 0.06, ly + 0.035, zl], [lx, ly + 0.035, zl], null, [0, 0, n]);
		}
		s.box('leucht', L(NEON.cyan, 1.6), x + 0.3, 1.15, zv, 0.025, 1.9, 0.012);
	};
	for (let i = 0; i < 20; i++) rack(-24.6 + i * 0.8, -31.2, 1);
	for (let i = 0; i < 17; i++) { rack(-24.6 + i * 0.8, -27.3, -1); rack(-24.6 + i * 0.8, -27.3, 1); }
	sperre(-25, -31.7, -8.99, -30.7, 2.2); sperre(-25, -27.8, -11.4, -26.8, 2.2);
	s.q('metall', STAHL, -25, 2.6, -29.5, -9, 2.68, -28.9); s.box('leucht', L(NEON.blau, 2.4), -17, 2.59, -29.2, 15.6, 0.02, 0.1); // Kabeltrasse mit Licht
	for (let x = -24; x <= -10; x += 3.5) s.rohr('metall', STAHL, [x, 2.68, -29.2], [x, 4.6, -29.2], 0.025, 6);
	s.flach('leucht', L(NEON.blau, 1.5), 0.03, -25, -29.25, -9, -29.15);
	s.tafel('schild', atlas.feld('SERVER', 72), rgb(0x8fb4d8), [-17, 0.02, -25.6], ...AM_BODEN, 0.7);
	// Werkbank mit Werkzeugwand
	s.q('holz', 0xffffff, -5, 0.9, -31.7, 6, 0.98, -30.5); for (const x of [-4.8, -1.2, 2.4, 5.8]) s.q('metall', STAHL, x - 0.06, 0, -31.6, x + 0.06, 0.9, -30.6);
	s.q('metall', 0x1a1c20, -5, 0.15, -31.6, 6, 0.2, -30.6); s.q('metall', 0x25282d, -4.9, 1.25, -31.95, 5.9, 2.5, -31.9); s.box('leucht', L(NEON.weiss, 2.2), 0.5, 2.62, -31.6, 10.4, 0.04, 0.12);
	for (let i = 0; i < 22; i++) { const x = -4.5 + i * 0.47, h = 0.2 + zuf() * 0.4; s.box('metall', [0xb5bcc5, 0x2a2c2f, 0x55585c, 0x6b6e73][i % 4], x, 2.2 - h / 2 - (i % 3) * 0.25, -31.87, 0.05 + (i % 2) * 0.07, h, 0.03); }
	s.q('metall', 0x18191b, 4.2, 0.98, -31.5, 5.4, 1.4, -30.9); s.q('metall', 0x1a1c20, 4.15, 1.4, -31.52, 5.45, 1.44, -30.88); // Werkzeugkiste
	s.box('metall', STAHL, -3.8, 1.1, -30.8, 0.3, 0.24, 0.2); s.box('metall', 0x8d949d, -3.8, 1.25, -30.8, 0.12, 0.1, 0.36); // Schraubstock
	s.box('metall', 0x0b0c0e, 1.2, 1.5, -31.5, 1.1, 0.7, 0.05); s.tafel('bild', schirmFeld(1), [1.2, 1.2, 1.2], [1.2, 1.5, -31.47], ...NACH_Z, 0.62, 1.0);
	// Drohne in Arbeit auf der Bank
	s.kugel('metall', 0x2a2d33, -1.5, 1.2, -31.1, 0.24, 1.3, 0.8, 1); s.kugel('blinkC', L(NEON.rot, 2.6), -1.5, 1.22, -30.87, 0.05);
	for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { s.rohr('metall', 0x8d949d, [-1.5, 1.2, -31.1], [-1.5 + a * 0.5, 1.26, -31.1 + b * 0.3], 0.02); s.torus('metall', 0x0b0c0e, -1.5 + a * 0.5, 1.28, -31.1 + b * 0.3, 0.14, 0.015, PI / 2, 0, 0, 14, 5); }
	sperre(-5, -31.7, 6, -30.5, 1.5);
	s.tafel('schild', atlas.feld('WERKSTATT', 72), rgb(0xd9d8d2), [0.5, 0.02, -27.6], ...AM_BODEN, 0.7);
	// Robotarm in einer Zelle mit Warnrahmen
	const OR = 0xd6d8da, DK = 0x1a1c20;
	s.zyl('metall', DK, -2, 0.25, -23, 0.6, 0.7, 0.5, 20); s.torus('leucht', L(NEON.orange, 2), -2, 0.5, -23, 0.62, 0.02, PI / 2, 0, 0, 30, 5);
	const fuss = new THREE.Group(); fuss.position.set(-2, 0.5, -23); H.gruppe.add(fuss);
	const dreh = teil(H, fuss, 0, 0, 0, t => { t.zyl('metall', OR, 0, 0.2, 0, 0.42, 0.5, 0.4, 18); t.box('metall', OR, 0, 0.72, 0, 0.5, 0.75, 0.62); t.zyl('metall', DK, 0, 0.9, 0, 0.27, 0.27, 0.78, 14, PI / 2); });
	const ober = teil(H, dreh, 0, 0.9, 0, t => { t.box('metall', OR, 0, 0.9, 0, 0.3, 1.9, 0.34); t.zyl('metall', DK, 0, 1.8, 0, 0.22, 0.22, 0.5, 14, PI / 2); t.rohr('matt', 0x0b0b0c, [0.2, 0.2, 0.2], [0.2, 1.6, 0.2], 0.03, 6); });
	const unter = teil(H, ober, 0, 1.8, 0, t => { t.box('metall', OR, 0, 0.7, 0, 0.24, 1.5, 0.26); t.zyl('metall', DK, 0, 1.4, 0, 0.17, 0.17, 0.4, 12, PI / 2); t.box('leucht', L(NEON.orange, 2), 0, 0.7, 0.135, 0.06, 1.0, 0.01); });
	const hand = teil(H, unter, 0, 1.4, 0, t => { t.box('metall', DK, 0, 0.2, 0, 0.18, 0.4, 0.2); t.zyl('metall', 0x8d949d, 0, 0.5, 0, 0.03, 0.07, 0.24, 10); for (const d of [-1, 1]) t.box('metall', 0x8d949d, d * 0.09, 0.45, 0, 0.03, 0.22, 0.06, 0, 0, -d * 0.25); t.kugel('blinkB', L(0xbfe0ff, 5), 0, 0.66, 0, 0.05); });
	H.anim.push(t => { dreh.rotation.y = Math.sin(t * 0.35) * 0.9; ober.rotation.z = -0.45 + Math.sin(t * 0.6) * 0.22; unter.rotation.z = -1.25 + Math.sin(t * 0.8 + 1) * 0.3; hand.rotation.z = -0.7 + Math.sin(t * 1.3) * 0.35; });
	// Arbeitstisch mit Schwebe-Triebwerk
	s.q('metall', STAHL, -0.5, 0.78, -23.8, 1.1, 0.86, -22.2); for (const [a, b] of [[-0.4, -23.7], [1.0, -23.7], [1.0, -22.3], [-0.4, -22.3]]) s.box('metall', STAHL, a, 0.39, b, 0.07, 0.78, 0.07);
	s.torus('metall', 0x3a3f46, 0.3, 1.02, -23, 0.42, 0.11, PI / 2, 0, 0, 24, 8); s.zyl('metall', DK, 0.3, 1.0, -23, 0.2, 0.26, 0.26, 14); s.zyl('leucht', L(NEON.cyan, 2.4), 0.3, 1.14, -23, 0.14, 0.14, 0.02, 14);
	for (const [a, b, c, d] of [[-3.4, -24.6, 1.8, -24.6], [1.8, -24.6, 1.8, -21.4], [1.8, -21.4, -3.4, -21.4], [-3.4, -21.4, -3.4, -24.6]]) s.band('warn', 0xffffff, [a, 0.02, b], [c, 0.02, d], a === c ? [0.25, 0, 0] : [0, 0, 0.25], 0.6, [0, 1, 0]);
	sperre(-3.2, -24.4, 1.6, -21.6, 3.8);
}

// ---------- Hologrammtisch bei (0, −9) ----------
function hologramm(H) {
	const { s, sperre } = H;
	s.zyl('metall', DUNKEL, 0, 0.45, -9, 0.7, 0.95, 0.9, 24); s.zyl('metall', STAHL, 0, 0.93, -9, 1.0, 1.0, 0.08, 32); s.torus('leucht', L(NEON.cyan, 2.8), 0, 0.93, -9, 1.0, 0.025, PI / 2, 0, 0, 40, 5);
	s.zyl('leucht', L(NEON.cyan, 1.2), 0, 0.975, -9, 0.82, 0.82, 0.01, 32); s.ring('leucht', L(NEON.cyan, 2), 0, 0.03, -9, 1.3, 1.36, 48);
	for (let i = 0; i < 6; i++) { const a = i * PI / 3; s.box('leucht', L(NEON.cyan, 2), Math.cos(a) * 0.86, 0.45, -9 + Math.sin(a) * 0.86, 0.03, 0.6, 0.03, 0, -a, 0); }
	sperre(-1.05, -10.05, 1.05, -7.95, 1.0);
	const g = new THREE.Group(); g.position.set(0, 1.0, -9); g.name = 'halle_hologramm'; H.gruppe.add(g);
	const lin = (f, op) => new THREE.LineBasicMaterial({ color: new THREE.Color(...L(f, 2)), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
	const m1 = lin(NEON.cyan, 0.9), m2 = lin(0xffffff, 0.4);
	const kugel = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(0.62, 2)), m1); kugel.position.y = 1.55; g.add(kugel);
	const pg = new THREE.PlaneGeometry(1.7, 1.7, 22, 22); pg.rotateX(-PI / 2); const pp = pg.attributes.position;
	for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i), r = Math.hypot(x, z); pp.setY(i, r > 0.85 ? 0 : (Math.sin(x * 7) * Math.cos(z * 6) * 0.14 + Math.sin(x * 3 + z * 4) * 0.12 + 0.2) * (1 - r / 0.85)); }
	const land = new THREE.LineSegments(new THREE.WireframeGeometry(pg), m2); land.position.y = 0.25; g.add(land);
	const ringe = [];
	for (const [r, k] of [[0.85, 0.5], [0.98, -0.8]]) { const p = []; for (let i = 0; i <= 64; i++) p.push(new THREE.Vector3(Math.cos(i / 32 * PI) * r, 0, Math.sin(i / 32 * PI) * r)); const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), m1); l.position.y = 1.55; l.rotation.z = k; g.add(l); ringe.push(l); }
	const kegel = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.3, 2.5, 28, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(...L(NEON.cyan, 1)), transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); kegel.position.y = 1.25; g.add(kegel);
	H.anim.push(t => { kugel.rotation.y = t * 0.5; land.rotation.y = -t * 0.18; ringe[0].rotation.y = t * 0.9; ringe[1].rotation.y = -t * 0.6; m1.opacity = 0.75 + Math.sin(t * 9) * 0.1; kugel.position.y = 1.55 + Math.sin(t * 1.2) * 0.05; });
}

// Futuristische Deko-Waffe an der Wand (liegt entlang z)
function waffe(s, x, y, z, typ) {
	const l = [1.1, 0.75, 0.42][typ], f = [NEON.cyan, NEON.orange, NEON.gruen][typ];
	s.box('metall', 0x1c1e22, x, y, z, 0.05, typ === 2 ? 0.1 : 0.13, l); s.rohr('metall', 0x8d949d, [x, y + 0.02, z + l / 2], [x, y + 0.02, z + l / 2 + l * 0.38], 0.018, 6);
	s.box('metall', 0x0b0c0e, x, y - 0.14, z - l * 0.18, 0.04, 0.2, 0.07, 0.3); s.box('leucht', L(f, 2.4), x + 0.03, y, z + l * 0.1, 0.01, 0.035, l * 0.42);
	if (typ < 2) { s.box('metall', 0x0b0c0e, x, y - 0.03, z - l / 2 - 0.14, 0.04, 0.11, 0.3); s.zyl('metall', 0x0b0c0e, x, y + 0.11, z, 0.026, 0.026, 0.26, 8, PI / 2); s.box('metall', 0x2b2f35, x, y - 0.12, z + l * 0.15, 0.045, 0.14, 0.09, -0.15); }
	if (typ === 0) s.zyl('metall', 0x2b2f35, x, y + 0.02, z + l * 0.82, 0.03, 0.03, 0.16, 8, PI / 2);
}

// ---------- Schießstand: fünf Bahnen, Theke bei x = 14, Kugelfang bei x = 58 ----------
function schiessstand(H) {
	const { s, sperre, atlas } = H, Z = [-30, -27, -24, -21, -18];
	s.flach('farbe', 0x474c54, 0.012, 14.4, -31.9, 55.9, -16.15);
	for (let i = 0; i <= 5; i++) { const z = -31.5 + i * 3; s.flach('leucht', L(NEON.orange, 1.3), 0.03, 20, z - 0.03, 55.9, z + 0.03); }
	for (const [x, t] of [[30, '16 m'], [40, '26 m'], [52, '38 m']]) { const f = atlas.feld(t, 48); s.flach('farbe', 0xcfd3d8, 0.02, x - 0.04, -31.5, x + 0.04, -16.5); for (const z of Z) s.tafel('schild', f, rgb(0xcfd3d8), [x - 0.5, 0.02, z + 1.1], ...AM_BODEN_X, 0.32); }
	// Theke
	s.q('metall', 0x2b2f35, 13.7, 0, -31.6, 14.3, 1.04, -16.4); s.q('metall', 0x6b727b, 13.6, 1.04, -31.6, 14.4, 1.1, -16.4); s.box('leucht', L(NEON.orange, 2.2), 13.62, 1.0, -24, 0.02, 0.03, 15); s.box('leucht', L(NEON.orange, 1.6), 13.69, 0.12, -24, 0.02, 0.04, 15);
	sperre(13.6, -31.6, 14.4, -16.4, 1.1);
	// Kopfbalken mit leuchtenden Bahnnummern, Bodennummern, Bahnpult
	s.q('metall', DUNKEL, 13.8, 2.7, -31.9, 14.2, 3.3, -16.15); s.box('leucht', L(NEON.weiss, 2.2), 13.4, 2.69, -24, 0.12, 0.02, 15); s.q('metall', DUNKEL, 13.2, 2.7, -31.9, 13.8, 2.78, -16.15);
	Z.forEach((z, i) => { const f = atlas.feld(String(i + 1), 110);
		s.tafel('schild', f, L(NEON.orange, 2.8), [13.78, 3.0, z], ...NACH_MX, 0.5); s.tafel('schild', f, rgb(0xd9d8d2), [12.3, 0.02, z], ...AM_BODEN_X, 0.9);
		s.box('metall', 0x0b0c0e, 14.1, 1.24, z + 1.0, 0.05, 0.3, 0.42, 0, 0, -0.3); s.tafel('bild', schirmFeld(i % 4), [1.2, 1.2, 1.2], [14.06, 1.245, z + 1.0], [0, 0, 1], [0.3, 0.95, 0], 0.26, 0.38);
		s.box('blinkA', L(NEON.gruen, 2.6), 13.9, 1.115, z - 1.0, 0.06, 0.02, 0.06);
		s.q('metall', 0x3a3f46, 14.2, 3.24, z - 0.04, 56.4, 3.32, z + 0.04); // Deckenschiene
		for (let x = 20; x <= 56; x += 6) s.box('metall', 0x3a3f46, x, 3.68, z, 0.04, 0.74, 0.04);
		s.box('metall', DUNKEL, 16.2, 3.17, z, 0.26, 0.14, 0.16); s.box('blinkC', L(NEON.rot, 2.6), 16.2, 3.09, z, 0.05, 0.03, 0.05);
	});
	// Trennwände x 14…20
	for (const z of [-28.5, -25.5, -22.5, -19.5]) { s.q('metall', 0x3a4048, 14.4, 0, z - 0.06, 20, 1.1, z + 0.06); s.q('glas', GLAS, 14.4, 1.1, z - 0.02, 17, 2.5, z + 0.02); s.q('metall', 0x3a4048, 17, 1.1, z - 0.06, 20, 2.5, z + 0.06); s.q('metall', 0x3a3f46, 14.4, 2.5, z - 0.07, 20, 2.56, z + 0.07); sperre(14, z - 0.06, 20, z + 0.06, 2.5); }
	// Querträger mit Licht, schräge Blenden
	for (let x = 20; x <= 56; x += 6) { s.q('metall', DUNKEL, x - 0.12, 4.05, -31.95, x + 0.12, 4.4, -16); s.box('leucht', L(NEON.weiss, 1.8), x, 4.03, -24, 0.1, 0.02, 14.6); }
	for (const x of [23, 35, 47]) s.box('metall', 0x25282d, x, 3.72, -24, 0.06, 0.8, 15.6, 0, 0, 0.5);
	// Kugelfang: drei Reihen schräger Stahlplatten vor dunkler Rückwand
	for (let k = 0; k < 3; k++) s.box('metall', 0x474d55, 56.7 + k * 0.72, 0.95 + k * 1.4, -24, 0.08, 2.2, 15.7, 0, 0, 0.7);
	s.wandX('matt', 0x0e0f11, 58.95, -32, -16, 0, 4.6, -1); s.q('matt', 0x2a2420, 55.9, 0, -31.95, 58.95, 0.3, -16.15); s.band('warn', 0xffffff, [55.88, 0, -31.9], [55.88, 0, -16.2], [0, 0.3, 0], 0.6, [-1, 0, 0]);
	s.q('metall', DUNKEL, 55.9, 4.4, -31.95, 60, 4.6, -16);
	sperre(55.9, -32, 60, -16, 4.6);
	// Wand zur Arena-Seite (z = −16) mit Sichtfenster
	s.q('metall', 0x23262b, 14, 0, -16.15, 60, 1.2, -15.85); s.q('glas', GLAS, 14.3, 1.2, -16.03, 26, 3.0, -15.97); s.q('metall', 0x23262b, 14, 3.0, -16.15, 26, 4.5, -15.85); s.q('metall', 0x23262b, 26, 1.2, -16.15, 60, 4.5, -15.85);
	s.q('matt', 0x161718, 13.75, 0, -16.3, 14.25, 4.5, -15.7); s.wandZ('leucht', L(NEON.orange, 2), -15.84, 14.3, 60, 4.2, 4.28, 1);
	for (let x = 16.9; x < 26; x += 2.9) s.q('metall', 0x23262b, x - 0.04, 1.2, -16.06, x + 0.04, 3.0, -15.94);
	s.tafel('schild', atlas.feld('SCHIESSSTAND', 96), L(NEON.orange, 2.6), [40, 3.3, -15.83], ...NACH_Z, 0.8);
	s.tafel('schild', atlas.feld('SCHIESSSTAND', 72), rgb(0xd9d8d2), [12, 0.02, -14.2], ...AM_BODEN, 0.55);
	sperre(14, -16.15, 60, -15.85, 4.5);
	// Schließfächer im Gang zwischen Stand und Arena
	for (let i = 0; i < 6; i++) { const x = 30.4 + i * 0.9; s.q('metall', i % 2 ? 0x2b3138 : 0x343b44, x - 0.42, 0, -15.85, x + 0.42, 2.0, -15.3); s.box('leucht', L(NEON.gruen, 2), x + 0.3, 1.2, -15.29, 0.04, 0.04, 0.01); }
	sperre(29.9, -15.85, 35.4, -15.3, 2.0);
	// Waffenwand hinter den Schützen
	s.q('metall', 0x1a1b1d, 10, 0.25, -30.6, 10.22, 2.65, -18.4); s.q('metall', DUNKEL, 10, 0, -30.6, 10.3, 0.25, -18.4);
	s.box('leucht', L(NEON.orange, 2.2), 10.23, 2.66, -24.5, 0.04, 0.04, 12.2); s.box('leucht', L(NEON.orange, 2.2), 10.23, 0.3, -24.5, 0.04, 0.04, 12.2);
	for (let r = 0; r < 3; r++) for (let z = -29.6; z < -19; z += [1.75, 1.3, 0.95][r]) { waffe(s, 10.27, 2.15 - r * 0.6, z, r); for (const d of [-0.2, 0.2]) s.box('metall', 0x8d949d, 10.26, 2.07 - r * 0.6, z + d, 0.08, 0.02, 0.03); }
	sperre(10, -30.6, 10.4, -18.4, 2.65);
	H.lichter.push([18, 3.4, -24, 0xffd9a8, 220, 28], [42, 3.5, -24, 0xffd9a8, 200, 34]);
}

// ---------- Paintball-Arena x 14…58, z −12…30 ----------
function arena(H) {
	const { s, pb, sperre, atlas } = H, NF = [0xdcdad4, 0x18191b, 0x5a3d26, 0x7a7d82, 0x34363a, 0xb08a5a];
	// Kunstrasen, Linien, Startzonen
	s.flach('farbe', 0x17181a, 0.012, 14, -12, 58, 30);
	s.flach('farbe', 0x3a1a1a, 0.016, 14.6, -11.4, 19.5, 29.4); s.flach('farbe', 0x1a2438, 0.016, 52.5, -11.4, 57.4, 29.4);
	s.flach('leucht', L(NEON.rot, 2), 0.03, 19.45, -11.4, 19.55, 29.4); s.flach('leucht', L(NEON.blau, 2.4), 0.03, 52.45, -11.4, 52.55, 29.4);
	s.flach('farbe', 0xdfe6ee, 0.018, 35.94, -12, 36.06, 30); s.ring('farbe', 0xdfe6ee, 36, 0.018, 9, 4.4, 4.52, 48);
	s.tafel('schild', atlas.feld('TEAM ROT', 96), L(NEON.rot, 1.6), [17, 0.02, 9], ...AM_BODEN_X, 1.4); s.tafel('schild', atlas.feld('TEAM BLAU', 96), L(NEON.blau, 2), [55, 0.02, 9], [0, 0, -1], [-1, 0, 0], 1.4);
	// Netz 5 m hoch mit zwei Eingängen in der Seite x = 14
	const N = [0.75, 0.85, 0.95];
	for (const [a, b] of [[-12, -6], [-3, 22], [25, 30]]) { s.wandX('netz', N, 14, a, b, 0, 5, -1, 0.5); sperre(13.9, a, 14.1, b, 5); }
	for (const [a, b] of [[-6, -3], [22, 25]]) s.wandX('netz', N, 14, a, b, 2.5, 5, -1, 0.5);
	s.wandX('netz', N, 58, -12, 30, 0, 5, -1, 0.5); s.wandZ('netz', N, -12, 14, 58, 0, 5, 1, 0.5); s.wandZ('netz', N, 30, 14, 58, 0, 5, 1, 0.5);
	sperre(57.9, -12, 58.1, 30, 5); sperre(14, -12.1, 58, -11.9, 5); sperre(14, 29.9, 58, 30.1, 5);
	const pfahl = (x, z, f) => { s.zyl('metall', DUNKEL, x, 2.55, z, 0.07, 0.07, 5.1, 8); if (f) s.box('leucht', L(f, 2.2), x, 2.6, z, 0.17, 4.6, 0.03); };
	for (const z of [-12, -6, -3, 3.3, 9.5, 15.8, 22, 25, 30]) pfahl(14, z, NEON.rot);
	for (const z of [-12, -5, 2, 9, 16, 23, 30]) pfahl(58, z, NEON.blau);
	for (const x of [21.3, 28.7, 36, 43.3, 50.7]) { pfahl(x, -12, 0); pfahl(x, 30, 0); }
	s.q('metall', DUNKEL, 13.96, 5.0, -12, 14.04, 5.08, 30); s.q('metall', DUNKEL, 57.96, 5.0, -12, 58.04, 5.08, 30); s.q('metall', DUNKEL, 14, 5.0, -12.04, 58, 5.08, -11.96); s.q('metall', DUNKEL, 14, 5.0, 29.96, 58, 5.08, 30.04);
	[[-6, -3, 'EINGANG A'], [22, 25, 'EINGANG B']].forEach(([a, b, t]) => {
		s.q('metall', DUNKEL, 13.9, 2.5, a, 14.1, 2.75, b); s.box('leucht', L(NEON.gruen, 2.4), 13.88, 2.48, (a + b) / 2, 0.03, 0.04, 3); for (const z of [a, b]) s.box('leucht', L(NEON.gruen, 2.4), 13.9, 1.25, z, 0.03, 2.5, 0.17);
		s.tafel('schild', atlas.feld(t, 72), L(NEON.gruen, 2.4), [13.88, 3.1, (a + b) / 2], ...NACH_MX, 0.42);
		s.band('warn', 0xffffff, [13.6, 0.02, a], [13.6, 0.02, b], [0.4, 0, 0], 0.8, [0, 1, 0]);
	});
	s.tafel('schild', atlas.feld('PAINTBALL ARENA', 110), L(NEON.magenta, 2.6), [13.8, 4.3, 9.5], ...NACH_MX, 1.0);
	// Hindernisse (aufblasbare Bunker in Neonfarben) – alle im Stoff „pb“, je mit Sperrfläche
	const P = 'pb', naht = 0x101114;
	const dose = (x, z, r, h, f) => { pb.zyl(P, f, x, h / 2, z, r, r, h, 18); pb.kugel(P, f, x, h, z, r, 1, 0.35, 1, 16); pb.torus(P, naht, x, h * 0.5, z, r + 0.01, 0.03, PI / 2, 0, 0, 20, 5); sperre(x - r, z - r, x + r, z + r, h + r * 0.35); };
	const kegel = (x, z, r, h, f) => { pb.kegel(P, f, x, h / 2, z, r, h, 18); pb.torus(P, f, x, 0.14, z, r - 0.1, 0.16, PI / 2, 0, 0, 20, 6); pb.kugel(P, naht, x, h, z, 0.09); sperre(x - r * 0.8, z - r * 0.8, x + r * 0.8, z + r * 0.8, h); };
	const pyramide = (x, z, b, h, f) => { pb.kegel(P, f, x, h / 2, z, b * 0.707, h, 4, 0, PI / 4); pb.box(P, naht, x, 0.06, z, b + 0.1, 0.12, b + 0.1); sperre(x - b / 2, z - b / 2, x + b / 2, z + b / 2, h); };
	const ziegel = (x, z, bx, bz, h, f) => { pb.box(P, f, x, h / 2, z, bx, h, bz); pb.box(P, naht, x, h * 0.5, z, bx + 0.03, 0.06, bz + 0.03); pb.box(P, f, x, h + 0.05, z, bx * 0.9, 0.14, bz * 0.9); sperre(x - bx / 2, z - bz / 2, x + bx / 2, z + bz / 2, h + 0.1); };
	const liegend = (x, z, l, r, lx, f) => { pb.zyl(P, f, x, r, z, r, r, l, 16, lx ? 0 : PI / 2, 0, lx ? PI / 2 : 0); for (const d of [-1, 1]) pb.kugel(P, f, x + (lx ? d * l / 2 : 0), r, z + (lx ? 0 : d * l / 2), r, lx ? 0.4 : 1, 1, lx ? 1 : 0.4, 14); sperre(x - (lx ? l / 2 + 0.2 : r), z - (lx ? r : l / 2 + 0.2), x + (lx ? l / 2 + 0.2 : r), z + (lx ? r : l / 2 + 0.2), r * 2); };
	const snake = (x, z, n, lx, f1, f2) => { // Wall aus liegenden Rollen mit stehenden Knoten
		for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.7; pb.zyl(P, i % 2 ? f2 : f1, x + (lx ? o : 0), 0.45, z + (lx ? 0 : o), 0.45, 0.45, 1.5, 14, lx ? 0 : PI / 2, 0, lx ? PI / 2 : 0); }
		for (let i = 0; i <= n; i++) { const o = (i - n / 2) * 1.7; pb.zyl(P, naht, x + (lx ? o : 0), 0.62, z + (lx ? 0 : o), 0.3, 0.34, 1.24, 12); pb.kugel(P, i % 2 ? f1 : f2, x + (lx ? o : 0), 1.24, z + (lx ? 0 : o), 0.3, 1, 0.6, 1, 12); }
		const l = n * 0.85 + 0.35; sperre(x - (lx ? l : 0.47), z - (lx ? 0.47 : l), x + (lx ? l : 0.47), z + (lx ? 0.47 : l), 1.4);
	};
	const turm = (x, z, f1, f2) => { // Paletten mit Fässern
		for (const y of [0.07, 1.09]) { pb.box(P, 0x8a6a42, x, y + 0.045, z, 1.25, 0.05, 1.05); for (const d of [-0.5, 0, 0.5]) pb.box(P, 0x6e5232, x + d, y - 0.02, z, 0.12, 0.09, 1.05); }
		for (const [a, b] of [[-0.31, -0.26], [0.31, -0.26], [-0.31, 0.26], [0.31, 0.26]]) { pb.zyl(P, f1, x + a, 0.58, z + b, 0.27, 0.27, 0.88, 14); for (const y of [0.4, 0.76]) pb.torus(P, naht, x + a, y, z + b, 0.275, 0.014, PI / 2, 0, 0, 14, 4); }
		for (const a of [-0.31, 0.31]) { pb.zyl(P, f2, x + a, 1.6, z, 0.27, 0.27, 0.88, 14); pb.torus(P, naht, x + a, 1.6, z, 0.275, 0.014, PI / 2, 0, 0, 14, 4); }
		sperre(x - 0.65, z - 0.55, x + 0.65, z + 0.55, 2.05);
	};
	pyramide(36, 9, 3.2, 2.7, NF[4]);
	snake(36, -2.5, 5, true, NF[0], NF[1]); snake(36, 20.5, 5, true, NF[1], NF[0]);
	dose(27, 3, 1.0, 1.9, NF[1]); dose(45, 15, 1.0, 1.9, NF[0]);
	kegel(27, 15, 1.25, 2.4, NF[3]); kegel(45, 3, 1.25, 2.4, NF[2]);
	ziegel(22.5, 9, 1.0, 3.2, 1.6, NF[0]); ziegel(49.5, 9, 1.0, 3.2, 1.6, NF[1]);
	turm(30.5, -7.5, NF[3], NF[2]); turm(41.5, 25.5, NF[2], NF[3]);
	liegend(30.5, 25, 2.8, 0.8, true, NF[5]); liegend(41.5, -7, 2.8, 0.8, true, NF[5]);
	kegel(21, -5.5, 1.1, 2.1, NF[2]); kegel(51, 23.5, 1.1, 2.1, NF[3]);
	dose(21, 23.5, 0.9, 1.7, NF[4]); dose(51, -5.5, 0.9, 1.7, NF[4]);
	liegend(31, 9, 2.4, 0.7, false, NF[2]); liegend(41, 9, 2.4, 0.7, false, NF[3]);
	// Gestell mit Markierern und Masken bei (12, −9)
	s.q('metall', DUNKEL, 11.3, 0, -9.35, 12.7, 0.12, -8.65); for (const x of [11.34, 12.66]) s.q('metall', DUNKEL, x - 0.04, 0, -9.05, x + 0.04, 1.95, -8.95);
	s.q('metall', DUNKEL, 11.3, 1.9, -9.06, 12.7, 1.98, -8.94); s.q('metall', STAHL, 11.3, 0.95, -9.3, 12.7, 0.99, -8.7); s.box('leucht', L(NEON.magenta, 2.2), 12, 1.89, -8.93, 1.3, 0.02, 0.02);
	for (let i = 0; i < 4; i++) { const x = 11.55 + i * 0.3, f = [0xff3030, 0x2f7bff, 0x35d65a, 0xffd21a][i]; // 15.12.: Teamfarben Rot, Blau, Grün, Gelb (Farbwahl beim Ausrüsten, siehe spiele.js)
		s.box('metall', 0x15171a, x, 1.55, -9, 0.06, 0.12, 0.5, 0.25); s.rohr('metall', 0x8d949d, [x, 1.52, -8.76], [x, 1.42, -8.48], 0.014, 6); s.kugel('matt', f, x, 1.72, -8.98, 0.1, 0.8, 1, 1.2, 10); s.zyl('metall', 0x8d949d, x, 1.42, -9.24, 0.045, 0.045, 0.24, 8, 1.2); s.box('metall', 0x15171a, x, 1.42, -9.02, 0.05, 0.16, 0.06, 0.3);
		s.kugel('matt', 0x15171a, x, 1.12, -9, 0.13, 1, 1.15, 1.1, 10); s.box('metall', f, x, 1.14, -8.87, 0.2, 0.09, 0.04); }
	sperre(11.3, -9.35, 12.7, -8.65, 2.0);
	H.lichter.push([36, 8, 9, 0xffffff, 320, 42], [22, 6, 20, 0xfff4e6, 120, 30]);
}

// ---------- Fahrzeuge (lokal: x = vorn, y = oben, Aufstandsfläche y = 0) ----------
export function rad(v, x, y, z, r, b, felge = 0x3a3f46, glut = 0) {
	v.zyl('matt', 0x09090a, x, y, z, r, r, b, 20, PI / 2); v.zyl('metall', felge, x, y, z, r * 0.56, r * 0.56, b + 0.03, 12, PI / 2); v.zyl('matt', 0x09090a, x, y, z, r * 0.2, r * 0.2, b + 0.06, 8, PI / 2);
	if (glut) v.torus('leucht', L(glut, 2), x, y, z + Math.sign(z) * (b / 2 + 0.02), r * 0.6, 0.015, 0, 0, 0, 20, 4);
}
// 1) Sechsrädriger Panzer-Geländewagen in Mattschwarz mit Lichtbalken
export function fzKoloss(v0) {
	// 15.12.2026 (Z-Fighting): Die Kästen des Koloss teilten sich Flächen in derselben Ebene (Radkasten-Schrägen, Rahmen, Lichtbalken). Jedes Maß ab 10 cm bekommt je Kasten eine eigene kleine Übergröße (0…±3,2 cm, Abstufung 8 mm), damit keine Seitenflächen mehr deckungsgleich liegen.
	let nr = 0; const v = new Proxy(v0, { get(t, k) {
		if (k === 'box') return (m, c, x, y, z, a, b, d, ...r) => { const n = nr++; const e = ((n * 5) % 9 - 4) * 0.008, g = q => q >= 0.1 ? q + e : q; return t.box(m, c, x, y, z, g(a), g(b), g(d), ...r); }; // nur Maße ab 10 cm wachsen, dünne Platten behalten ihre Dicke
		const f = t[k]; return typeof f === 'function' ? f.bind(t) : f; } });
	const K = 0x1f2227, K2 = 0x363a41;
	for (const sz of [-1, 1]) {
		for (const x of [-2.05, -0.55, 2.0]) { rad(v, x, 0.62, sz * 1.22, 0.62, 0.5, 0x2c3036, NEON.orange); v.box('matt', K2, x, 1.34, sz * 1.22, 1.5, 0.08, 0.6); for (const d of [-1, 1]) v.box('matt', K2, x + d * 0.84, 1.2, sz * 1.22, 0.36, 0.08, 0.6, 0, 0, -d * 0.9); }
		v.box('matt', K, 0, 1.05, sz * 0.95, 5.9, 0.6, 0.08); v.box('leucht', L(NEON.orange, 2.4), 0, 1.38, sz * 1.0, 5.2, 0.035, 0.02);
		v.box('metall', K2, 0.7, 0.5, sz * 1.02, 1.3, 0.06, 0.34); // Trittbrett
		v.box('glas', rgb(0x30363c), 0.3, 2.02, sz * 0.92, 1.9, 0.42, 0.03); v.box('matt', K, 0.3, 2.02, sz * 0.9, 0.08, 0.46, 0.06);
		v.box('leucht', L(NEON.weiss, 3), 3.27, 1.15, sz * 0.62, 0.02, 0.09, 0.5); v.box('leucht', L(NEON.orange, 2.4), 3.27, 0.98, sz * 0.62, 0.02, 0.03, 0.5); v.box('leucht', L(NEON.rot, 2.6), -3.03, 1.2, sz * 0.7, 0.02, 0.3, 0.08);
		v.rohr('metall', K2, [-1.0, 1.7, sz * 0.84], [-1.0, 2.5, sz * 0.84], 0.045); v.rohr('metall', K2, [-2.85, 1.7, sz * 0.84], [-2.85, 2.5, sz * 0.84], 0.045); v.rohr('metall', K2, [-2.85, 2.5, sz * 0.84], [-1.0, 2.5, sz * 0.84], 0.045);
		v.rohr('metall', K2, [3.4, 0.7, sz * 0.5], [3.4, 1.45, sz * 0.5], 0.045); v.rohr('metall', K2, [3.4, 1.45, sz * 0.5], [3.15, 1.5, sz * 0.5], 0.045);
		v.box('metall', K2, 1.25, 2.02, sz * 1.06, 0.1, 0.2, 0.2); // Spiegel
	}
	v.box('matt', K, 0, 1.05, 0, 6.0, 0.7, 1.84); v.box('matt', K, 3.1, 0.95, 0, 0.3, 0.55, 1.9); v.box('matt', K, 2.5, 1.5, 0, 1.4, 0.3, 1.8, 0, 0, -0.1);
	v.box('matt', K, 0.25, 1.86, 0, 2.3, 0.92, 1.8); v.box('glas', rgb(0x30363c), 1.62, 1.92, 0, 0.05, 0.8, 1.62, 0, 0, 0.5); v.box('matt', K, 1.45, 2.3, 0, 0.3, 0.06, 1.8);
	v.box('matt', K2, -1.95, 1.52, 0, 2.1, 0.3, 1.8); v.box('matt', K, -3.0, 1.3, 0, 0.1, 0.8, 1.8);
	for (let i = -3; i <= 3; i++) v.box('metall', K2, 3.26, 1.14, i * 0.07, 0.03, 0.26, 0.03); // Grill
	v.rohr('metall', K2, [3.4, 0.7, -0.5], [3.4, 0.7, 0.5], 0.045); v.rohr('metall', K2, [3.4, 1.45, -0.5], [3.4, 1.45, 0.5], 0.045); v.zyl('metall', 0x8d949d, 3.3, 0.62, 0, 0.1, 0.1, 0.5, 10, PI / 2);
	v.rohr('metall', K2, [-1.0, 2.5, -0.84], [-1.0, 2.5, 0.84], 0.045); v.rohr('metall', K2, [-2.85, 2.5, -0.84], [-2.85, 2.5, 0.84], 0.045);
	v.box('metall', K2, 1.05, 2.42, 0, 0.26, 0.16, 1.7); for (let i = 0; i < 6; i++) v.box('leucht', L(NEON.weiss, 3.2), 1.19, 2.42, -0.7 + i * 0.28, 0.02, 0.1, 0.22); // Lichtbalken
	v.zyl('metall', K2, -0.3, 2.42, 0, 0.3, 0.36, 0.2, 14); v.kugel('leucht', L(NEON.cyan, 1.8), -0.3, 2.52, 0, 0.2, 1, 0.7, 1, 12); v.rohr('metall', 0x8d949d, [-0.8, 2.3, 0.7], [-0.95, 3.6, 0.7], 0.012, 5);
	v.zyl('matt', 0x09090a, -3.2, 1.45, 0, 0.55, 0.55, 0.3, 18, 0, 0, PI / 2); v.zyl('metall', 0x2c3036, -3.36, 1.45, 0, 0.3, 0.3, 0.04, 12, 0, 0, PI / 2);
	v.rohr('metall', K2, [1.55, 1.6, -0.98], [1.5, 2.6, -0.98], 0.06); v.box('matt', K2, -1.9, 1.75, 0.3, 0.9, 0.3, 0.6); v.box('metall', 0x3b4a2c, -2.3, 1.78, -0.45, 0.5, 0.36, 0.4);
}

// 3) Kleiner Senkrechtstarter-Jet mit Schwenkdüsen an den Flügelspitzen
function fzFalke(v) {
	const W = 0x2b2e33, D = 0x1c1f24, A = 0x101113, y = 1.25;
	v.zyl('metall', W, -0.1, y, 0, 0.52, 0.52, 3.6, 18, 0, 0, PI / 2); v.kegel('metall', W, 2.45, y, 0, 0.52, 1.5, 18, 0, 0, -PI / 2); v.kegel('metall', W, -2.7, y + 0.06, 0, 0.5, 1.6, 18, 0, 0, PI / 2);
	v.kugel('glas', rgb(0x9aa4ad), 1.15, y + 0.36, 0, 0.42, 2.1, 0.75, 0.85, 14); v.box('matt', D, 1.1, y + 0.3, 0, 0.5, 0.3, 0.4); v.rohr('metall', D, [3.2, y, 0], [3.75, y, 0], 0.015, 5);
	for (const sz of [-1, 1]) {
		v.box('metall', W, -0.35, y + 0.05, sz * 1.7, 1.5, 0.09, 2.5, 0, sz * 0.22, 0); v.box('metall', A, -0.72, y + 0.1, sz * 1.7, 0.3, 0.02, 2.4, 0, sz * 0.22, 0);
		v.zyl('metall', D, -0.72, y + 0.05, sz * 3.0, 0.36, 0.3, 0.9, 16); v.torus('metall', 0x8d949d, -0.72, y + 0.5, sz * 3.0, 0.36, 0.05, PI / 2, 0, 0, 20, 6); v.zyl('leucht', L(NEON.orange, 3), -0.72, y - 0.41, sz * 3.0, 0.25, 0.25, 0.02, 16); v.zyl('matt', 0x0b0b0c, -0.72, y + 0.49, sz * 3.0, 0.3, 0.3, 0.02, 16);
		v.box('leucht', L(sz > 0 ? NEON.gruen : NEON.rot, 3), -0.3, y + 0.06, sz * 3.38, 0.2, 0.05, 0.03);
		v.box('metall', W, -2.75, y + 0.55, sz * 0.5, 0.9, 1.0, 0.06, sz * 0.5, 0, 0.45); v.box('metall', A, -3.0, y + 0.9, sz * 0.68, 0.5, 0.25, 0.065, sz * 0.5, 0, 0.45);
		v.box('matt', D, 0.5, y - 0.1, sz * 0.56, 0.9, 0.36, 0.18); v.box('leucht', L(NEON.cyan, 1.6), 0.96, y - 0.1, sz * 0.56, 0.01, 0.26, 0.12); // Lufteinlass
		v.rohr('metall', 0x8d949d, [-0.6, y - 0.4, sz * 0.75], [-0.6, 0.28, sz * 0.95], 0.035); rad(v, -0.6, 0.22, sz * 0.98, 0.22, 0.14);
		v.box('metall', W, -1.9, y - 0.1, sz * 0.95, 0.8, 0.05, 1.1, 0, sz * 0.3, 0);
	}
	v.rohr('metall', 0x8d949d, [1.9, y - 0.4, 0], [1.9, 0.26, 0], 0.035); rad(v, 1.9, 0.2, 0, 0.2, 0.12);
	v.torus('metall', D, 0.1, y - 0.5, 0, 0.36, 0.06, PI / 2, 0, 0, 20, 6); v.zyl('leucht', L(NEON.cyan, 2.6), 0.1, y - 0.52, 0, 0.3, 0.3, 0.02, 16); // Hubgebläse
	v.zyl('metall', D, -3.3, y + 0.06, 0, 0.22, 0.3, 0.5, 14, 0, 0, PI / 2); v.zyl('leucht', L(NEON.orange, 3), -3.56, y + 0.06, 0, 0.19, 0.19, 0.02, 14, 0, 0, PI / 2);
	v.box('metall', A, 0.3, y + 0.525, 0, 2.2, 0.01, 0.2); v.box('blinkA', L(NEON.rot, 3), -1.0, y + 0.56, 0, 0.08, 0.06, 0.08);
}

// ---------- Decke: Unterzüge, Lichtfelder, Lüftungsrohre, Kranbahn mit fahrendem Brückenkran ----------
function decke(H) {
	const { s, gruppe, atlas } = H, GE = 0x141516;
	for (let x = -54; x <= 54; x += 12) s.box('matt', 0x0a0a0b, x, 15.4, 0, 0.9, 1.2, 64);
	for (let x = -48; x <= 48; x += 12) for (const z of [-24, -8, 8, 24]) { s.box('metall', DUNKEL, x, 15.42, z, 0.7, 0.14, 5.4); s.box('leucht', L(NEON.weiss, 2.6), x, 15.34, z, 0.5, 0.02, 5.2); for (const d of [-2.2, 2.2]) s.rohr('metall', DUNKEL, [x, 15.5, z + d], [x, 16, z + d], 0.015, 5); }
	for (const z of [-20, 20]) {
		s.zyl('metall', 0x1c1d1f, 0, 15.1, z, 0.5, 0.5, 118, 16, 0, 0, PI / 2);
		for (let x = -57; x <= 57; x += 6) s.torus('metall', 0x6b727b, x, 15.1, z, 0.52, 0.035, 0, PI / 2, 0, 18, 5);
		for (let x = -48; x <= 48; x += 12) { s.zyl('metall', 0x1c1d1f, x + 3, 14.5, z, 0.34, 0.3, 0.5, 14); s.zyl('matt', 0x0b0c0e, x + 3, 14.24, z, 0.3, 0.3, 0.02, 14); s.torus('leucht', L(NEON.cyan, 1.6), x + 3, 14.25, z, 0.36, 0.02, PI / 2, 0, 0, 20, 4); }
	}
	// Kranbahn über der Hallenmitte (z = ±9)
	for (const z of [-9, 9]) { s.q('metall', STAHL, -56, 12.9, z - 0.18, 56, 13.3, z + 0.18); s.q('metall', GE, -56, 13.3, z - 0.08, 56, 13.36, z + 0.08); for (let x = -54; x <= 54; x += 12) s.box('metall', STAHL, x, 14.1, z, 0.28, 1.5, 0.28); }
	const kran = teil(H, gruppe, 0, 0, 0, v => {
		for (const d of [-0.9, 0.9]) { v.box('metall', GE, d, 13.85, 0, 0.42, 0.7, 19.2); v.box('leucht', L(NEON.orange, 2.2), d, 13.49, 0, 0.06, 0.02, 18); v.band('warn', 0xffffff, [d * 1.24, 13.55, -8], [d * 1.24, 13.55, 8], [0, 0.5, 0], 0.8); v.q('metall', STAHL, d - 0.1, 14.2, -9, d + 0.1, 14.26, 9); }
		for (const z of [-9, 9]) { v.box('metall', DUNKEL, 0, 13.62, z, 3.0, 0.5, 0.7); for (const d of [-1.2, 1.2]) v.zyl('metall', 0x8d949d, d, 13.44, z, 0.14, 0.14, 0.3, 12, PI / 2); v.box('blinkA', L(NEON.orange, 3.2), 1.56, 13.62, z, 0.08, 0.2, 0.2); v.box('blinkA', L(NEON.orange, 3.2), -1.56, 13.62, z, 0.08, 0.2, 0.2); }
		v.tafel('schild', atlas.feld('HZ · 20 t', 72), L(NEON.weiss, 1.4), [1.125, 13.9, 0], ...NACH_X, 0.42); v.tafel('schild', atlas.feld('HZ · 20 t', 72), L(NEON.weiss, 1.4), [-1.125, 13.9, 0], ...NACH_MX, 0.42);
	});
	kran.name = 'halle_kran';
	const katze = teil(H, kran, 0, 0, 0, v => {
		v.box('metall', DUNKEL, 0, 14.5, 0, 2.3, 0.4, 1.6); v.zyl('metall', 0x8d949d, 0, 14.2, 0, 0.3, 0.3, 1.2, 14, PI / 2); v.box('metall', GE, 0, 14.8, 0.3, 0.9, 0.5, 0.7);
		for (const d of [-0.12, 0.12]) v.rohr('metall', 0x0b0b0c, [d, 14.1, 0], [d, 10.6, 0], 0.018, 5);
		v.box('metall', GE, 0, 10.45, 0, 0.5, 0.5, 0.3); v.zyl('metall', 0x8d949d, 0, 10.45, 0, 0.16, 0.16, 0.34, 12, PI / 2); v.torus('metall', 0x2b2f35, 0, 9.95, 0, 0.2, 0.05, 0, 0, 0, 16, 6); v.box('leucht', L(NEON.orange, 2.4), 0, 14.29, 0.81, 1.6, 0.06, 0.02);
	});
	H.anim.push(t => { kran.position.x = Math.sin(t * 0.05) * 46; katze.position.z = Math.sin(t * 0.083 + 1) * 6; });
}

// ---------- Neon-Schriftzug „HZ“ an der Wand x = 60 ----------
function hzZeichen(H) {
	const { s, atlas } = H, x = 59.72, f = L(NEON.cyan, 3), b = (y0, z0, y1, z1) => s.q('leucht', f, x - 0.1, y0, z0, x + 0.06, y1, z1);
	s.q('metall', 0x101114, 59.8, 8.3, -19.6, 59.98, 14.5, -8.4);
	for (const [y, h] of [[8.34, 0.06], [14.4, 0.06]]) s.q('leucht', L(NEON.magenta, 2.6), 59.76, y, -19.6, 59.8, y + h, -8.4);
	for (const z of [-19.6, -8.46]) s.q('leucht', L(NEON.magenta, 2.6), 59.76, 8.34, z, 59.8, 14.46, z + 0.06);
	b(9.9, -18.3, 13.9, -17.6); b(9.9, -15.6, 13.9, -14.9); b(11.55, -17.6, 12.25, -15.6); // H
	b(13.2, -13.2, 13.9, -9.8); b(9.9, -13.2, 10.6, -9.8); // Z: oben, unten
	s.box('leucht', f, x - 0.02, 11.9, -11.5, 0.16, 0.7, 3.75, -Math.atan2(2.6, 2.7), 0, 0);
	s.tafel('schild', atlas.feld('U N T E R G R U N D', 96), L(NEON.weiss, 2.4), [59.74, 9.1, -14], ...NACH_MX, 0.62);
	
}

// ---------- Videowand der Kommandozentrale (Bild wird fünfmal je Sekunde neu gemalt) ----------
function videowand(H) {
	const B = 1024, HH = 276, [basis, b] = leinwand(B, HH), [c, g] = leinwand(B, HH);
	const hg = b.createLinearGradient(0, 0, 0, HH); hg.addColorStop(0, '#0b0b0c'); hg.addColorStop(1, '#050505'); b.fillStyle = hg; b.fillRect(0, 0, B, HH);
	b.strokeStyle = 'rgba(210,205,195,0.1)'; b.lineWidth = 1; for (let x = 170; x <= 850; x += 34) { b.beginPath(); b.moveTo(x, 34); b.lineTo(x, 262); b.stroke(); } for (let y = 34; y <= 262; y += 28.5) { b.beginPath(); b.moveTo(170, y); b.lineTo(850, y); b.stroke(); }
	// Punktkarte (erfundene Landmassen)
	const orte = [];
	for (let gy = 0; gy < 38; gy++) for (let gx = 0; gx < 112; gx++) {
		const v = Math.sin(gx * 0.21 + 1) * Math.cos(gy * 0.33) + Math.sin(gx * 0.07 + gy * 0.11) * 1.2 + Math.sin(gy * 0.5 + gx * 0.13) * 0.5 + Math.sin(gx * 0.9) * Math.sin(gy * 0.8) * 0.25;
		if (v > 0.62) { const x = 176 + gx * 6, y = 40 + gy * 5.8; b.fillStyle = v > 1.5 ? 'rgba(240,236,226,0.95)' : 'rgba(150,146,138,0.8)'; b.fillRect(x, y, 3, 3); if (zuf() < 0.02 && orte.length < 16) orte.push([x, y, zuf() * 6]); }
	}
	b.fillStyle = '#e8e4da'; b.font = 'bold 17px Arial'; b.fillText('HZ UNTERGRUND · LAGEZENTRUM', 14, 22); b.fillRect(0, 28, B, 2);
	b.strokeStyle = 'rgba(230,226,216,0.45)'; b.strokeRect(8, 38, 152, 228); b.strokeRect(862, 38, 154, 104); b.strokeRect(862, 150, 154, 116);
	b.font = 'bold 11px Arial'; b.fillStyle = '#a8a49a'; ['DOCK', 'AUFZUG', 'ARENA', 'STAND', 'SERVER', 'PLASMA', 'KRAN', 'LUFT', 'STROM', 'NETZ'].forEach((t, i) => b.fillText(t, 16, 58 + i * 21));
	b.fillText('ENERGIE', 868, 52); b.fillText('AUSLASTUNG', 868, 164);
	const tex = textur(c); tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
	const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 7), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.1, 1.08, 1.02) })); m.position.set(-11, 9.85, -31.69); m.name = 'halle_videowand'; H.gruppe.add(m);
	let naechst = -1;
	const male = t => {
		g.drawImage(basis, 0, 0);
		g.lineWidth = 1.5; orte.forEach(([x, y, p], i) => { const r = ((t * 0.8 + p) % 2) * 9, o = orte[(i + 5) % orte.length];
			g.strokeStyle = `rgba(255,255,255,${1 - r / 18})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fillStyle = i % 3 ? '#8f8d88' : '#ffffff'; g.fillRect(x - 2, y - 2, 5, 5);
			if (i % 2 === 0) { g.strokeStyle = 'rgba(255,255,255,0.3)'; g.setLineDash([6, 6]); g.lineDashOffset = -t * 14; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + o[0]) / 2, Math.min(y, o[1]) - 30, o[0], o[1]); g.stroke(); g.setLineDash([]); } });
		const sx = 170 + (t * 60) % 680; const sg = g.createLinearGradient(sx - 40, 0, sx, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(255,255,255,0.16)'); g.fillStyle = sg; g.fillRect(sx - 40, 34, 40, 228);
		g.font = 'bold 11px Arial'; for (let i = 0; i < 10; i++) { const v = Math.floor(Math.sin(t * 0.7 + i * 1.7) * 480 + 500); g.fillStyle = v > 900 ? '#ffb060' : '#d8d2c4'; g.fillText(String(v).padStart(4, '0'), 86, 58 + i * 21); g.fillRect(122, 50 + i * 21, v / 32, 6); }
		g.strokeStyle = '#d8d2c4'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 36; i++) { const y = 100 + Math.sin(t * 1.4 + i * 0.5) * 18 + Math.sin(t * 0.6 + i * 1.3) * 10; i ? g.lineTo(868 + i * 4, y) : g.moveTo(868, y); } g.stroke();
		for (let i = 0; i < 9; i++) { const h = 20 + (Math.sin(t * 0.9 + i * 2.1) * 0.5 + 0.5) * 68; g.fillStyle = h > 70 ? '#8f8d88' : '#e8e4da'; g.fillRect(870 + i * 16, 260 - h, 11, h); }
		g.fillStyle = '#dfeeff'; g.font = 'bold 15px Arial'; const sek = Math.floor(t); g.fillText('T+ ' + String(Math.floor(sek / 60) % 100).padStart(2, '0') + ':' + String(sek % 60).padStart(2, '0'), 930, 22);
		tex.needsUpdate = true;
	};
	male(0);
	H.anim.push(t => { if (t >= naechst || t < naechst - 1) { naechst = t + 0.2; male(t); } });
}

// ---------- Bausteine für alle Räume ----------
export const FUGE = L(0xfff3e2, 1.6), VOUTE = L(0xfff6ea, 2.1), SCHWARZ = 0x0c0c0d, STAHL_D = 0x1a1b1d;
// Raum: Boden, Decke, vier Wände mit Öffnungen und Lichtfuge am Wandfuß. opt.oeffnungen = { n, s, o, w } mit je [[von, bis, Höhe]]
// (n = Wand bei z1, s = bei z0, o = bei x1, w = bei x0). Trägt das Rechteck als begehbaren Raum ein.
export function raum(H, x0, z0, x1, z1, h, opt = {}) {
	const { s } = H, W = opt.wand ?? 0xd6d8da, oe = opt.oeffnungen || {}, st = opt.wandStoff || 'wand', m = opt.m || 8;
	H.raeume.push([x0, z0, x1, z1, h]);
	if (!opt.ohneBoden) s.flach(opt.bodenStoff || 'boden', opt.boden ?? 0xffffff, 0, x0, z0, x1, z1, 1, opt.bodenM || 8);
	if (!opt.ohneDecke) s.flach('matt', opt.decke ?? 0x121314, h, x0, z0, x1, z1, -1); // ohneDecke: Hangar (Schacht zur Luke, ausbau.js)
	const seite = (fest, a0, a1, n, entlangX, liste = []) => {
		const stueck = (a, b, y0, y1) => { if (b - a < 0.01 || y1 - y0 < 0.01) return; if (entlangX) s.wandZ(st, W, fest, a, b, y0, y1, n, m); else s.wandX(st, W, fest, a, b, y0, y1, n, m); };
		const linie = (a, b, y0, y1, f) => { if (b - a < 0.01) return; const v = fest + n * 0.03; if (entlangX) s.wandZ('leucht', f, v, a, b, y0, y1, n); else s.wandX('leucht', f, v, a, b, y0, y1, n); };
		let p = a0;
		for (const [a, b, hh] of [...liste].sort((u, v) => u[0] - v[0])) { stueck(p, a, 0, h); stueck(a, b, hh, h); if (!opt.ohneFuge) linie(p, a, 0.05, 0.1, FUGE); p = b; }
		stueck(p, a1, 0, h); if (!opt.ohneFuge) linie(p, a1, 0.05, 0.1, FUGE);
		if (!opt.ohneVoute) { linie(a0, a1, h - 0.45, h - 0.38, VOUTE); wasch(H, entlangX ? 'z' : 'x', fest + n * 0.04, a0, a1, h - 0.45, h - 0.45 - Math.min(3, h * 0.4), n, 0.3); }
	};
	seite(z1, x0, x1, -1, true, oe.n); seite(z0, x0, x1, 1, true, oe.s); seite(x1, z0, z1, -1, false, oe.o); seite(x0, z0, z1, 1, false, oe.w);
}
// Durchgang in einer Wand: Rahmen aus schwarzem Stahl mit Lichtfuge. achse 'z': Wand bei z = fest, Öffnung x a…b (sonst x und z getauscht).
// Trägt ein Rechteck ein, das beide Räume überlappt (sonst bliebe man an der Schwelle hängen).
export function tor(H, achse, fest, a, b, hh, ueber = 2.6) {
	const { s } = H, mi = (a + b) / 2, l = b - a;
	if (achse === 'z') {
		H.raeume.push([a, fest - ueber, b, fest + ueber, hh]);
		for (const d of [-1, 1]) { s.box('metall', SCHWARZ, mi + d * (l / 2 + 0.05), hh / 2, fest, 0.4, hh, 0.7); s.box('leucht', VOUTE, mi + d * (l / 2 - 0.16), hh / 2, fest, 0.03, hh - 0.3, 0.08); }
		s.box('metall', SCHWARZ, mi, hh + 0.2, fest, l + 0.5, 0.4, 0.7); s.box('leucht', VOUTE, mi, hh - 0.015, fest, l - 0.4, 0.03, 0.08);
	} else {
		H.raeume.push([fest - ueber, a, fest + ueber, b, hh]);
		for (const d of [-1, 1]) { s.box('metall', SCHWARZ, fest, hh / 2, mi + d * (l / 2 + 0.05), 0.7, hh, 0.4); s.box('leucht', VOUTE, fest, hh / 2, mi + d * (l / 2 - 0.16), 0.08, hh - 0.3, 0.03); }
		s.box('metall', SCHWARZ, fest, hh + 0.2, mi, 0.7, 0.4, l + 0.5); s.box('leucht', VOUTE, fest, hh - 0.015, mi, 0.08, 0.03, l - 0.4);
	}
}
// Lichtschleier auf einer Wand (täuscht indirektes Licht vor): hell bei yHell, läuft bis yDunkel aus
export function wasch(H, achse, fest, a, b, yHell, yDunkel, n, k = 0.4) {
	const f = [k, k * 0.95, k * 0.86], uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
	if (achse === 'z') H.s.quad('schein', f, [a, yHell, fest], [b, yHell, fest], [b, yDunkel, fest], [a, yDunkel, fest], uv);
	else H.s.quad('schein', f, [fest, yHell, a], [fest, yHell, b], [fest, yDunkel, b], [fest, yDunkel, a], uv);
}
// Lichtschleier auf dem Boden: hell an der Kante a→b, läuft über „tiefe“ (Vektor x, z) aus
export function schimmer(H, a, b, tiefe, y = 0.035, k = 0.35) {
	H.s.quad('schein', [k, k * 0.95, k * 0.86], [a[0], y, a[1]], [b[0], y, b[1]], [b[0] + tiefe[0], y, b[1] + tiefe[1]], [a[0] + tiefe[0], y, a[1] + tiefe[1]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
}
// Holzpaneel aus senkrechten Lamellen vor einer Wand, schwarze Kante, Lichtfuge darüber
export function paneel(H, achse, fest, a, b, y0, y1, n, licht = true) {
	const { s } = H, v = fest + n * 0.07, mi = (a + b) / 2, l = b - a;
	if (achse === 'z') { s.wandZ('holz', 0xffffff, v, a, b, y0, y1, n, 4); s.box('matt', SCHWARZ, mi, y1 + 0.05, fest + n * 0.06, l, 0.1, 0.14); s.box('matt', SCHWARZ, mi, y0 - 0.04, fest + n * 0.06, l, 0.08, 0.14); }
	else { s.wandX('holz', 0xffffff, v, a, b, y0, y1, n, 4); s.box('matt', SCHWARZ, fest + n * 0.06, y1 + 0.05, mi, 0.14, 0.1, l); s.box('matt', SCHWARZ, fest + n * 0.06, y0 - 0.04, mi, 0.14, 0.08, l); }
	if (!licht) return;
	if (achse === 'z') s.wandZ('leucht', VOUTE, fest + n * 0.02, a, b, y1 + 0.1, y1 + 0.17, n); else s.wandX('leucht', VOUTE, fest + n * 0.02, a, b, y1 + 0.1, y1 + 0.17, n);
	wasch(H, achse, fest + n * 0.03, a, b, y1 + 0.17, y1 + 3, n, 0.36); wasch(H, achse, fest + n * 0.09, a, b, y1, y1 - 2.2, n, 0.16);
}
// Sims mit Lichtlinie darunter und Lichtschleier nach oben und unten (Voute)
export function sims(H, achse, fest, a, b, y, n) {
	const { s } = H, mi = (a + b) / 2, l = b - a;
	if (achse === 'z') { s.box('matt', SCHWARZ, mi, y + 0.08, fest + n * 0.14, l, 0.16, 0.28); s.wandZ('leucht', VOUTE, fest + n * 0.03, a, b, y - 0.08, y, n); s.box('leucht', VOUTE, mi, y + 0.165, fest + n * 0.1, l, 0.01, 0.08); }
	else { s.box('matt', SCHWARZ, fest + n * 0.14, y + 0.08, mi, 0.28, 0.16, l); s.wandX('leucht', VOUTE, fest + n * 0.03, a, b, y - 0.08, y, n); s.box('leucht', VOUTE, fest + n * 0.1, y + 0.165, mi, 0.08, 0.01, l); }
	wasch(H, achse, fest + n * 0.04, a, b, y - 0.08, y - 3.4, n, 0.34); wasch(H, achse, fest + n * 0.04, a, b, y + 0.17, y + 4.5, n, 0.4);
}
// Schrift auf dem Boden, lesbar aus Richtung „blick“ ('n' = man schaut nach +z, 's' = nach −z, 'o' = nach +x, 'w' = nach −x)
export function bodenschrift(H, text, x, z, hoehe, blick = 'n', farbe = 0xd9d8d2) {
	const r = { n: [[-1, 0, 0], [0, 0, 1]], s: [[1, 0, 0], [0, 0, -1]], o: [[0, 0, 1], [1, 0, 0]], w: [[0, 0, -1], [-1, 0, 0]] }[blick];
	H.s.tafel('schild', H.atlas.feld(text, 96), typeof farbe === 'number' ? rgb(farbe) : farbe, [x, 0.022, z], ...r, hoehe);
}

// ---------- Zentrale: Hülle der Haupthalle (x −60…60, z −32…32, Decke 16) ----------
function zentrale(H) {
	const { s, sperre, atlas } = H;
	raum(H, -60, -32, 60, 32, 16, { ohneBoden: true, ohneVoute: true, oeffnungen: { n: [[-56, -40, 5.2], [9, 17, 4.5]], s: [[-56, -40, 5.2]], w: [[-6, 6, 5]] } }); // 12.12. abends: Portal 12 m breit (Kanal + zwei Fahrwege des Tunnels) · 14.12.: Tür zur Spielhalle Nord (ausbau.js)
	s.flach('boden', 0xffffff, 0, -60, -32, -34, -5); s.flach('boden', 0xffffff, 0, -60, 5, -34, 32); s.flach('boden', 0xffffff, 0, -34, -32, 60, 32);
	tor(H, 'z', 32, -56, -40, 5.2); tor(H, 'z', -32, -56, -40, 5.2);
	sperre(-60, -2.5, -50, 2.5, 1.2, -3).becken = true; sperre(-50, -5, -33.6, 5, 1.2, -3).becken = true; // Hafenbecken: nicht hineinlaufen (vorne schmal, Stege zum Tunnel)
	// umlaufende Voute auf 7,2 m, feine Lichtlinie unter der Decke
	sims(H, 'z', 32, -60, 60, 7.2, -1); sims(H, 'z', -32, -60, -25, 7.2, 1); sims(H, 'z', -32, 3, 60, 7.2, 1); sims(H, 'x', 60, -32, 32, 7.2, -1); sims(H, 'x', -60, -32, -5.6, 7.2, 1); sims(H, 'x', -60, 5.6, 32, 7.2, 1);
	s.wandZ('leucht', L(0xffffff, 1.3), 31.95, -60, 60, 14.2, 14.26, -1); s.wandZ('leucht', L(0xffffff, 1.3), -31.95, -60, 60, 14.2, 14.26, 1);
	// schwarze Wandscheiben mit senkrechter Lichtfuge
	for (let x = -48; x <= 48; x += 12) for (const sz of [-1, 1]) {
		if (x === -48 || (sz < 0 && x > -34 && x < 10) || (sz > 0 && x > -36 && x < 13)) continue; // Tore, Galerie, Garage, Tür Spielhalle Nord
		s.box('matt', 0x111213, x, 8, sz * 31.72, 1.2, 16, 0.56); s.box('leucht', VOUTE, x, 8.2, sz * 31.42, 0.08, 13.6, 0.04);
	}
	for (const z of [-28, -2, 11, 24]) { s.box('matt', 0x111213, 59.72, 8, z, 0.56, 16, 1.2); s.box('leucht', VOUTE, 59.42, z < -20 ? 4.5 : 8.2, z, 0.04, z < -20 ? 6 : 13.6, 0.08); }
	for (const z of [-26, -16, 16, 26]) { s.box('matt', 0x111213, -59.72, 11.6, z, 0.56, 8.4, 1.2); s.box('leucht', VOUTE, -59.42, 11.6, z, 0.04, 7.6, 0.08); }
	// Lüfter in den Stirnwänden (Flügel drehen über das Bild)
	for (const [x, z, n] of [[-59.9, -13, 1], [-59.9, 13, 1], [59.9, 6, -1], [59.9, 19, -1]]) {
		s.torus('metall', STAHL_D, x, 11.4, z, 1.75, 0.2, 0, PI / 2, 0, 28, 8);
		s.scheibe('matt', 0x050506, x - n * 0.06, 11.4, z, 1.7, 0, n * PI / 2);
		s.scheibe('luefter', [1, 1, 1], x + n * 0.05, 11.4, z, 1.62, 0, n * PI / 2);
		for (const a of [0, PI / 2]) s.box('metall', STAHL_D, x + n * 0.14, 11.4, z, 0.06, 0.08, 3.5, a, 0, 0);
		s.torus('leucht', L(0xffffff, 1.6), x + n * 0.1, 11.4, z, 1.98, 0.03, 0, PI / 2, 0, 40, 6);
	}
	H.anim.push(t => { H.stoffe.luefter.map.rotation = t * 1.2; });
	// Holzwände an der Stirnseite links und rechts vom Hafen
	paneel(H, 'x', -60, 9, 31.4, 0.3, 6.4, 1); paneel(H, 'x', -60, -31.4, -9, 0.3, 6.4, 1);
	// Hallenmitte: zwei Lichtlinien im Boden, Landeflächen der Hoverbikes
	for (const z of [-8.6, 8.6]) { s.flach('leucht', L(0xfff6ea, 1.5), 0.03, -32, z - 0.04, 12.6, z + 0.04); schimmer(H, [-32, z], [12.6, z], [0, Math.sign(z) * -1.6], 0.034, 0.12); }
	for (const z of [-3.5, 3.5]) { s.zyl('metall', 0x0a0a0b, -20, 0.03, z, 1.7, 1.75, 0.06, 40); s.ring('leucht', VOUTE, -20, 0.065, z, 1.52, 1.58, 48); s.ring('leucht', L(0xffffff, 1.2), -20, 0.065, z, 0.5, 0.53, 32); }
	bodenschrift(H, 'HOVERBIKES', -20, 0, 0.42, 'o');
	// Fuhrpark (Nordwest): Ladeplätze für Roller und Golfkarts an der Holzwand
	s.flach('farbe', 0x0f1011, 0.012, -59.4, 10, -53.2, 28.4);
	for (const z of [11.5, 13.5, 15.5, 17.5]) { s.box('metall', SCHWARZ, -59.2, 0.55, z, 0.24, 1.1, 0.3); s.box('leucht', VOUTE, -59.07, 0.85, z, 0.02, 0.3, 0.05); s.flach('leucht', L(0xffffff, 1.1), 0.03, -59, z - 0.72, -56.6, z - 0.69); }
	for (const z of [21.5, 25.5]) { s.box('metall', SCHWARZ, -59.2, 0.7, z, 0.24, 1.4, 0.5); s.box('leucht', VOUTE, -59.07, 1.05, z, 0.02, 0.4, 0.08); for (const d of [-1.05, 1.05]) s.flach('leucht', L(0xffffff, 1.1), 0.03, -59, z + d - 0.015, -54.4, z + d + 0.015); }
	bodenschrift(H, 'FUHRPARK', -52.4, 19, 0.7, 'w');
	bodenschrift(H, 'KARTBAHN · KINO', -48, 29.2, 0.6, 'n'); bodenschrift(H, 'STUNTHALLE · TRESOR', -48, -29.2, 0.6, 's');
	// Empfang (Südwest): Holzwand mit hinterleuchtetem „HZ“, schwarzes Sideboard, Ladeplätze
	const b = (y0, z0, y1, z1) => { s.q('matt', 0x08080a, -59.9, y0, z0, -59.72, y1, z1); s.q('leucht', L(0xffffff, 1.5), -59.93, y0 - 0.07, z0 - 0.07, -59.9, y1 + 0.07, z1 + 0.07); };
	b(2.2, -16.6, 5.2, -16); b(2.2, -18.8, 5.2, -18.2); b(3.45, -18.2, 3.95, -16.6); // H (von innen gelesen: links = größeres z)
	b(4.7, -22.4, 5.2, -20); b(2.2, -22.4, 2.7, -20); s.box('matt', 0x08080a, -59.81, 3.7, -21.2, 0.18, 0.5, 3.1, Math.atan2(2.0, 2.4), 0, 0); // Z
	s.q('matt', 0x0a0a0b, -59.6, 0, -24, -58.9, 0.8, -15); s.q('holz', 0xffffff, -59.62, 0.8, -24.05, -58.86, 0.86, -14.95); s.box('leucht', FUGE, -58.89, 0.08, -19.5, 0.02, 0.05, 9); sperre(-59.6, -24, -58.9, -15, 0.9);
	for (const z of [-12.5, -10.5]) { s.box('metall', SCHWARZ, -59.2, 0.55, z, 0.24, 1.1, 0.3); s.box('leucht', VOUTE, -59.07, 0.85, z, 0.02, 0.3, 0.05); }
	s.box('metall', SCHWARZ, -59.2, 0.7, -27.5, 0.24, 1.4, 0.5); s.box('leucht', VOUTE, -59.07, 1.05, -27.5, 0.02, 0.4, 0.08);
	for (const [x, z] of [[-58.6, 30.4], [-58.6, -30.4], [-35.4, 30.6], [-35.4, -30.6]]) { pflanze(s, x, 0, z, 2.1); sperre(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 2.4); }
	// Wegweiser im Boden
	s.flach('leucht', L(0xffffff, 1.2), 0.03, -48.03, 9.5, -47.97, 27.6); s.flach('leucht', L(0xffffff, 1.2), 0.03, -48.03, -27.6, -47.97, -9.5);
	s.flach('leucht', L(0xffffff, 1.2), 0.03, 8.4, -4.53, 13.5, -4.47); s.flach('leucht', L(0xffffff, 1.2), 0.03, 10.97, 9, 11.03, 23.5); s.flach('leucht', L(0xffffff, 1.2), 0.03, 11, 23.47, 13.5, 23.53);
	s.flach('leucht', L(0xffffff, 1.2), 0.03, 9.23, -15.6, 9.29, -8.5); s.flach('leucht', L(0xffffff, 1.2), 0.03, -30.03, -22.9, -29.97, -8.5);
	bodenschrift(H, 'ARENA', 11.2, -3.2, 0.5, 'o');
	H.lichter.push([-12, 9.5, 0, 0xfff4e6, 300, 42], [-47, 7, 20, 0xfff0dc, 220, 34], [-47, 7, -20, 0xfff0dc, 220, 34]);
}

// ---------- Supersportwagen (lokal: x = vorn, Aufstandsfläche y = 0) ----------
export function fzSuper(v, lack, felge = 0x26282b) {
	const prof = (pts, breite, stoff, farbe, kante = 0.07) => {
		const f = new THREE.Shape(); pts.forEach(([x, y], i) => i ? f.lineTo(x, y) : f.moveTo(x, y));
		const g = new THREE.ExtrudeGeometry(f, { depth: breite - kante * 2, bevelEnabled: true, bevelThickness: kante, bevelSize: kante, bevelSegments: 2, steps: 1, curveSegments: 4 });
		g.translate(0, 0, -(breite - kante * 2) / 2); v.add(stoff, g, farbe);
	};
	prof([[2.22, 0.32], [2.14, 0.5], [1.45, 0.64], [0.78, 0.72], [-0.02, 1.07], [-0.78, 1.07], [-1.72, 0.84], [-2.16, 0.82], [-2.2, 0.5], [-2.05, 0.26], [2.05, 0.24]], 1.9, 'metall', lack);
	prof([[0.8, 0.76], [0.04, 1.125], [-0.74, 1.125], [-1.5, 0.92], [-0.4, 0.86]], 1.56, 'metall', 0x050506, 0.04); // Kanzel aus dunklem Glas (15.12.2026 Z-Fighting: Oberkante 1,125 + Fase 0,04 = 1,165 statt 1,14 – lag vorher genau in der Dachebene der Karosserie: 1,07 + Fase 0,07)
	for (const sz of [-1, 1]) {
		rad(v, 1.42, 0.34, sz * 0.9, 0.34, 0.27, felge); rad(v, -1.36, 0.36, sz * 0.9, 0.36, 0.3, felge);
		v.box('matt', 0x050506, -0.72, 0.58, sz * 0.96, 0.7, 0.2, 0.04); // Lufteinlass
		v.box('leucht', L(0xffffff, 3), 2.19, 0.5, sz * 0.62, 0.04, 0.045, 0.46); v.box('metall', 0x050506, 0.62, 0.9, sz * 0.99, 0.14, 0.08, 0.16); // Tagfahrlicht, Spiegel
		v.box('metall', 0x050506, -1.98, 0.96, sz * 0.7, 0.06, 0.2, 0.05);
	}
	v.box('leucht', L(0xff3020, 1.9), -2.24, 0.66, 0, 0.04, 0.035, 1.62); // Heckleuchte als Band
	v.box('metall', 0x050506, -2.02, 1.07, 0, 0.44, 0.035, 1.84); // Flügel
	v.box('matt', 0x050506, 2.12, 0.2, 0, 0.36, 0.05, 1.8); v.box('matt', 0x050506, -2.1, 0.3, 0, 0.3, 0.2, 1.5);
	for (const z of [-0.36, 0.36]) v.zyl('metall', 0x3a3c40, -2.26, 0.36, z, 0.07, 0.07, 0.1, 10, 0, 0, PI / 2);
}

// ---------- Garage: Sportwagen auf Lichtpodesten vor der Holzwand (Zentrale, z 10…32) ----------
function garage(H) {
	const { s, sperre, atlas } = H;
	s.flach('farbe', 0x0b0b0c, 0.012, -33, 12.4, 9.6, 31.9);
	s.flach('leucht', VOUTE, 0.03, -33, 12.36, 9.6, 12.42); schimmer(H, [-33, 12.4], [9.6, 12.4], [0, 2.4], 0.034, 0.16);
	paneel(H, 'z', 32, -34.5, 11, 0.3, 7, -1);
	const liste = [[-29.5, v => fzSuper(v, 0x0b0b0c), 'NOCTIS V12', 1.1, 2.5, 1.3], [-22.5, v => fzSuper(v, 0x9a9da1, 0x101112), 'ARGENT GT', 1.1, 2.5, 1.3], [-15.5, fzKoloss, 'KOLOSS 6×6', 1.35, 3.4, 2.8],
		[-8.5, v => fzSuper(v, 0x3a0d10), 'ROSSO R', 1.1, 2.5, 1.3], [-1.5, v => fzSuper(v, 0xdcdad4, 0x101112), 'BIANCO S', 1.1, 2.5, 1.3], [5.5, v => fzSuper(v, 0x1d3a2a, 0x8d949d), 'VERDE X', 1.1, 2.5, 1.3]]; // 14.12.: statt des VTOL-Schaustücks (echte Senkrechtstarter stehen im Hangar)
	for (const [x, bau, name, hb, hl, hoch] of liste) {
		s.box('metall', 0x070708, x, 0.06, 25, 5.6, 0.12, 9); s.box('leucht', VOUTE, x, 0.025, 25, 5.72, 0.03, 9.12); // Podest mit Lichtkante
		H.boeden.push({ x0: x - 2.8, z0: 20.5, x1: x + 2.8, z1: 29.5, y0: 0.12, y1: 0.12, achse: 'x' }); // 14.12.: Podest begehbar/befahrbar – die Wagen sind jetzt echte Fahrzeuge (fahrzeuge_unten.js, GARAGE_PLATZ)
		bodenschrift(H, name, x, 19.4, 0.3, 'n');
		// Lichtfeld über dem Stellplatz, hängt an feinen Seilen
		s.box('metall', SCHWARZ, x, 7.9, 25, 4.4, 0.1, 7.4); s.box('leucht', L(0xfff6ea, 2.4), x, 7.84, 25, 3.9, 0.02, 6.9);
		for (const [a, c] of [[-2, -3.5], [2, -3.5], [2, 3.5], [-2, 3.5]]) s.rohr('metall', SCHWARZ, [x + a, 7.95, 25 + c], [x + a, 16, 25 + c], 0.012, 5);
	}
	for (let k = 0; k <= 6; k++) { const x = -33 + k * 7; s.box('leucht', VOUTE, x, 3.65, 31.88, 0.06, 6.7, 0.04); }
	s.tafel('schild', atlas.feld('GARAGE', 110), L(0xffffff, 1.6), [-12, 9.6, 31.9], ...NACH_MZ, 1.5);
	H.lichter.push([-12, 6.5, 22, 0xfff4e6, 300, 40]);
}

// ---------- Glaswände: Konferenzraum auf der Galerie, Serverraum darunter ----------
function glasraeume(H) {
	const { s, sperre } = H, R = 0x0b0b0c;
	const wand = (x0, z0, x1, z1, y, h) => { s.q('glas', GLAS, x0, y + 0.06, z0, x1, y + h, z1); s.q('metall', R, x0 - 0.02, y, z0 - 0.02, x1 + 0.02, y + 0.06, z1 + 0.02); s.q('metall', R, x0 - 0.02, y + h, z0 - 0.02, x1 + 0.02, y + h + 0.07, z1 + 0.02); sperre(x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05, y + h, y); };
	// Konferenzraum x −24…−12,4, z −23,4…−15,7; Tür vorn rechts
	wand(-24, -23.42, -12.4, -23.38, 5, 2.7); wand(-24.02, -23.4, -23.98, -15.7, 5, 2.7); wand(-12.42, -23.4, -12.38, -15.7, 5, 2.7); wand(-24, -15.72, -15.6, -15.68, 5, 2.7);
	for (const [x, z] of [[-24, -23.4], [-12.4, -23.4], [-24, -15.7], [-12.4, -15.7], [-15.6, -15.7], [-13.9, -15.7]]) s.box('metall', R, x, 6.38, z, 0.07, 2.76, 0.07);
	s.q('metall', R, -15.6, 7.7, -15.74, -12.4, 7.77, -15.66); s.box('leucht', VOUTE, -18.2, 7.68, -19.55, 6.2, 0.02, 0.1);
	// Serverraum: Glasfront vor den Schränken
	s.q('glas', GLAS, -25, 0.08, -26.32, -11.4, 3.3, -26.28); s.q('metall', R, -25, 0, -26.34, -11.4, 0.08, -26.26); s.q('metall', R, -25, 3.3, -26.34, -11.4, 3.38, -26.26);
	for (let x = -25; x <= -11.3; x += 3.4) s.box('metall', R, x, 1.7, -26.3, 0.06, 3.4, 0.07);
	sperre(-25, -26.36, -11.4, -26.24, 3.3);
}

// ---------- Gänge, Kino, Tresor ----------
function gang(H, z0, z1, tuer, ziel, west = null) { // west = [von, bis, Höhe]: Tor in der Westwand (14.12.: Hangar, Schleuse B)
	const { s } = H, n = z0 > 0 ? 1 : -1;
	raum(H, -56, z0, -40, z1, 6, { wandStoff: 'holz', wand: 0xffffff, m: 4, ohneVoute: true, oeffnungen: { n: [[-56, -40, 5.2]], s: [[-56, -40, 5.2]], o: [[tuer[0], tuer[1], 3.4]], w: west ? [west] : [] } });
	const zm = (z0 + z1) / 2, l = z1 - z0;
	s.box('matt', 0x050506, -48, 5.9, zm, 1.6, 0.2, l); s.box('leucht', L(0xfff6ea, 2.3), -48, 5.79, zm, 0.5, 0.02, l - 1); // Lichtschlitz in der Decke
	for (const x of [-55.6, -40.4]) { s.box('leucht', VOUTE, x, 5.6, zm, 0.06, 0.06, l); if (!(west && x < -48)) wasch(H, 'x', x + (x < -48 ? 0.37 : -0.37), z0, z1, 5.57, 2.6, 1, 0.3); }
	for (const x of [-52.5, -43.5]) s.flach('leucht', L(0xffffff, 1.1), 0.03, x - 0.025, z0 + 0.5, x + 0.025, z1 - 0.5);
	bodenschrift(H, ziel, -48, zm + n * (l / 2 - 5), 0.55, n > 0 ? 'n' : 's');
	H.lichter.push([-48, 4.6, zm, 0xfff0dc, 130, 24]);
}
function kinoBild() {
	const B = 1024, HH = 400, [c, g] = leinwand(B, HH);
	const hg = g.createLinearGradient(0, 0, 0, HH); hg.addColorStop(0, '#05060a'); hg.addColorStop(0.55, '#1b1d26'); hg.addColorStop(0.8, '#6a5a4c'); hg.addColorStop(1, '#c9a678'); g.fillStyle = hg; g.fillRect(0, 0, B, HH);
	for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + zuf() * 0.7})`; g.fillRect(zuf() * B, zuf() * HH * 0.5, 1.5, 1.5); }
	g.fillStyle = '#f4efe4'; g.beginPath(); g.arc(760, 110, 34, 0, 7); g.fill();
	for (const [y, a, f] of [[250, 46, '#23232b'], [290, 34, '#15151a'], [330, 24, '#0a0a0c']]) { // Bergketten (Kante wiederholt sich nahtlos)
		g.fillStyle = f; g.beginPath(); g.moveTo(0, HH);
		for (let x = 0; x <= B; x += 8) g.lineTo(x, y - Math.sin(x / B * PI * 6 + a) * a - Math.sin(x / B * PI * 14 + a * 2) * a * 0.4 - Math.abs(Math.sin(x / B * PI * 4 + a)) * a * 0.8);
		g.lineTo(B, HH); g.fill();
	}
	const t = textur(c, true); t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function kino(H) {
	const { s, sperre, atlas } = H;
	raum(H, -39.6, 36, -14, 54, 6, { wandStoff: 'holz', wand: 0xd8d8d8, m: 4, bodenStoff: 'matt', boden: 0x141012, ohneVoute: true, oeffnungen: { w: [[41, 49, 4.5]] } });
	tor(H, 'x', -39.8, 41, 49, 4.5);
	// Leinwand (eigenes Gitter, Bild wandert langsam)
	const tex = kinoBild(), bild = new THREE.Mesh(new THREE.PlaneGeometry(15, 5.4), new THREE.MeshBasicMaterial({ map: tex })); bild.rotation.y = -PI / 2; bild.position.set(-14.36, 3.25, 45); bild.name = 'halle_leinwand'; H.gruppe.add(bild);
	H.anim.push(t => { tex.offset.x = t * 0.004; bild.material.color.setScalar(1.25 + Math.sin(t * 11) * 0.03 + Math.sin(t * 0.7) * 0.12); });
	s.q('matt', 0x030303, -14.3, 0.3, 37, -14.05, 5.95, 53); s.box('leucht', L(0xffffff, 0.8), -14.32, 0.34, 45, 0.02, 0.03, 15.2);
	for (const z of [36.5, 53.5]) s.q('matt', 0x1a0a0c, -15, 0, z - 0.35, -14.05, 6, z + 0.35); // Vorhänge
	// Reihen mit Ledersesseln, Lichtlinie an jeder Stufe
	for (const [k, x] of [-21.5, -25, -28.5, -32].entries()) {
		for (let z = 39; z <= 51.01; z += 1.5) sessel(s, x, 0, z, PI / 2, k % 2 ? 0x2a2422 : 0x1c1a1a);
		s.flach('leucht', L(0xfff0dc, 0.9), 0.03, x + 0.75, 38.2, x + 0.79, 51.8); sperre(x - 0.45, 38.4, x + 0.4, 51.6, 1.0);
	}
	for (const z of [36.02, 53.98]) for (let x = -37; x <= -18; x += 3.8) s.box('leucht', L(0xfff0dc, 1.1), x, 2.6, z, 0.05, 3.2, 0.03);
	// Beamer an der Decke, kleine Bar an der Rückwand
	s.box('metall', SCHWARZ, -33.5, 5.5, 45, 0.9, 0.4, 0.8); s.zyl('leucht', L(0xffffff, 2), -33.02, 5.45, 45, 0.09, 0.09, 0.04, 12, 0, 0, PI / 2); s.rohr('metall', SCHWARZ, [-33.5, 5.7, 45], [-33.5, 6, 45], 0.04);
	s.q('matt', 0x0a0a0b, -39.3, 0, 49, -38.5, 1.05, 53.4); s.q('holz', 0xffffff, -39.34, 1.05, 48.95, -38.44, 1.11, 53.45); s.box('leucht', FUGE, -38.49, 0.1, 51.2, 0.02, 0.05, 4.3); sperre(-39.4, 48.9, -38.4, 53.5, 1.15);
	s.tafel('schild', atlas.feld('KINO', 96), L(0xffffff, 1.6), [-40.02, 4.3, 45], ...NACH_MX, 0.6);
	H.lichter.push([-22, 4, 45, 0xdfe4ff, 110, 26]);
}
function tresor(H) {
	const { s, sperre, atlas } = H, GOLD = rgb(0xe0a51e, 1.7);
	raum(H, -39.6, -54, -18, -36, 5, { wand: 0x8f9296, ohneBoden: true, ohneVoute: true, oeffnungen: { w: [[-50, -42.5, 4.5]] } });
	tor(H, 'x', -39.8, -50, -42.5, 4.5);
	s.flach('boden', 0x909090, 0, -39.6, -54, -18, -36);
	// runde Tresortür, offen an die Gangwand geschwenkt
	s.zyl('metall', 0x2c2e31, -40.45, 2.2, -40.4, 2.2, 2.2, 0.5, 44, 0, 0, PI / 2); s.torus('metall', 0x55585c, -40.72, 2.2, -40.4, 2.05, 0.09, 0, PI / 2, 0, 44, 8); s.zyl('metall', 0x1a1b1d, -40.75, 2.2, -40.4, 1.5, 1.5, 0.12, 40, 0, 0, PI / 2);
	for (let i = 0; i < 12; i++) { const a = i * PI / 6; s.zyl('metall', 0x8d949d, -40.2, 2.2 + Math.sin(a) * 1.95, -40.4 + Math.cos(a) * 1.95, 0.09, 0.09, 0.34, 10, 0, 0, PI / 2); }
	s.torus('metall', 0x8d949d, -40.95, 2.2, -40.4, 0.55, 0.045, 0, PI / 2, 0, 24, 6); for (let i = 0; i < 4; i++) s.box('metall', 0x8d949d, -40.95, 2.2, -40.4, 0.05, 1.1, 0.05, i * PI / 4, 0, 0); s.zyl('metall', 0x8d949d, -40.86, 2.2, -40.4, 0.12, 0.12, 0.3, 12, 0, 0, PI / 2);
	for (const y of [1.2, 3.2]) s.box('metall', 0x1a1b1d, -40.3, y, -42.75, 0.4, 0.5, 0.5); // Scharniere
	sperre(-41.1, -42.7, -40, -38.1, 4.5);
	s.tafel('schild', atlas.feld('TRESOR', 96), L(0xffffff, 1.6), [-40.02, 4.3, -45], ...NACH_MX, 0.6);
	// Goldbarren auf schwarzen Podesten
	const stapel = (x, z, lagen) => {
		s.box('matt', 0x070708, x, 0.12, z, 1.5, 0.24, 1.1); s.box('leucht', FUGE, x, 0.02, z, 1.56, 0.03, 1.16);
		for (let l = 0; l < lagen; l++) { const quer = l % 2 === 1, nn = 5 - Math.floor(l / 2);
			for (let i = 0; i < nn; i++) for (let k = 0; k < (quer ? 2 : 3); k++) {
				const a = (i - (nn - 1) / 2) * 0.27, c = (k - (quer ? 0.5 : 1)) * (quer ? 0.52 : 0.31);
				s.box('metall', GOLD, x + (quer ? c : a), 0.29 + l * 0.095, z + (quer ? a * 0.72 : c), quer ? 0.48 : 0.25, 0.09, quer ? 0.18 : 0.29);
			} }
		sperre(x - 0.8, z - 0.6, x + 0.8, z + 0.6, 0.3 + lagen * 0.1);
	};
	stapel(-33, -50.5, 8); stapel(-30, -50.5, 7); stapel(-27, -50.5, 8); stapel(-24, -50.5, 5); stapel(-21, -50.5, 7); stapel(-21, -46, 6);
	// Schließfachwand an der Nordseite, Lichtfuge darüber
	s.q('metall', 0x17181a, -38.6, 0.25, -36.5, -19, 3.4, -36.05);
	for (let c = 0; c < 28; c++) for (let r = 0; r < 6; r++) { const x = -38.2 + c * 0.69, y = 0.55 + r * 0.5; s.box('metall', (c + r) % 5 ? 0x4b4e53 : 0x5d6065, x, y, -36.52, 0.63, 0.44, 0.04); if ((c * 7 + r * 3) % 4 === 0) s.box('metall', 0xb9bcc0, x + 0.2, y, -36.55, 0.05, 0.05, 0.03); }
	s.box('leucht', VOUTE, -28.8, 3.47, -36.3, 19.4, 0.04, 0.3); wasch(H, 'z', -36.56, -38.6, -19, 3.4, 0.4, 1, 0.2); sperre(-38.6, -36.6, -19, -36, 3.4);
	// Vitrine mit Stein, Tisch mit Barren, Bündel
	s.box('matt', 0x070708, -29, 0.5, -44.5, 0.9, 1.0, 0.9); s.box('glas', GLAS, -29, 1.45, -44.5, 0.86, 0.9, 0.86); s.box('leucht', L(0xffffff, 2), -29, 1.012, -44.5, 0.7, 0.02, 0.7);
	s.add('leucht', new THREE.OctahedronGeometry(0.2), L(0xffffff, 1.4), T(-29, 1.42, -44.5, 0, 0.6, 0, 1, 1.3, 1)); sperre(-29.5, -45, -28.5, -44, 1.9);
	s.box('matt', 0x070708, -35.5, 0.42, -40, 2.2, 0.84, 1.0); s.q('holz', 0xffffff, -36.65, 0.84, -40.55, -34.35, 0.9, -39.45); for (let i = 0; i < 5; i++) s.box('metall', GOLD, -36.2 + i * 0.34, 0.945, -40 + (i % 2) * 0.1, 0.25, 0.09, 0.29, 0, i * 0.2, 0);
	sperre(-36.7, -40.6, -34.3, -39.4, 1.0);
	for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) for (let l = 0; l < 4; l++) s.box('matt', l % 2 ? 0x6f7a68 : 0x7d8774, -37.6 + i * 0.36, 0.3 + l * 0.12, -52.9 + k * 0.42, 0.33, 0.11, 0.38);
	s.box('matt', 0x070708, -37.06, 0.12, -52.48, 1.5, 0.24, 1.4); sperre(-37.9, -53.3, -36.2, -51.7, 0.8);
	// drei rote Lichtschranken vor dem Gold
	for (const y of [0.5, 1.1, 1.7]) s.box('blinkB', L(0xff2a20, 1.6), -27, y, -48.8, 14.4, 0.012, 0.012);
	for (const x of [-34.3, -19.7]) { s.box('metall', SCHWARZ, x, 1.1, -48.8, 0.12, 2.2, 0.12); sperre(x - 0.1, -48.9, x + 0.1, -48.7, 2.2); }
	s.box('leucht', L(0xfff6ea, 2.2), -28.8, 4.97, -45, 14, 0.02, 0.4);
	H.lichter.push([-29, 3.8, -46, 0xfff0d8, 170, 22]);
}

// ---------- Kartbahn-Halle (Norden): Bahn aus kartbahn.js, Fahrerlager an der Südseite ----------
function karthalle(H) {
	const { s, sperre, atlas } = H, K = KARTHALLE, S = STRECKE, N = S.N, m = S.mitte, q = S.quer;
	raum(H, K.x0, K.z0, K.x1, K.z1, K.decke, { oeffnungen: { s: [[-56, -40, 5.2], [12, 20, 4.5]] } }); // 14.12.: Tür zur Spielhalle Nord (15.12.: 8 m breit)
	tor(H, 'z', K.z0, -56, -40, 5.2);
	const ab = (k, d, y) => [m[k][0] + q[k][0] * d, y, m[k][1] + q[k][1] * d], oben = [0, 1, 0];
	for (let i = 0; i < N; i++) {
		const j = (i + 1) % N, kr = S.kruemmung[i];
		s.quad('farbe', 0x1d1e20, ab(i, -HALB, 0.012), ab(i, HALB, 0.012), ab(j, HALB, 0.012), ab(j, -HALB, 0.012), null, oben);
		for (const d of [-1, 1]) s.quad('farbe', 0xd9d8d2, ab(i, d * (HALB - 0.3), 0.02), ab(i, d * (HALB - 0.15), 0.02), ab(j, d * (HALB - 0.15), 0.02), ab(j, d * (HALB - 0.3), 0.02), null, oben);
		// hängendes Lichtband über der Bahnmitte
		s.quad('leucht', L(0xfff6ea, 2.2), ab(i, -0.2, 10.1), ab(i, 0.2, 10.1), ab(j, 0.2, 10.1), ab(j, -0.2, 10.1));
		if (i % 6 === 0) s.rohr('metall', SCHWARZ, [m[i][0], 10.1, m[i][1]], [m[i][0], 11, m[i][1]], 0.012, 5);
		// Randsteine innen und Reifenstapel außen in den Kurven
		if (Math.abs(kr) > 0.045) { const d = Math.sign(kr); s.quad('farbe', i % 2 ? 0xe4e2dc : 0x050506, ab(i, d * (HALB - 0.12), 0.024), ab(i, d * (HALB + 0.3), 0.024), ab(j, d * (HALB + 0.3), 0.024), ab(j, d * (HALB - 0.12), 0.024), null, oben); }
		if (Math.abs(kr) > 0.07 && i % 2 === 0) { const p = ab(i, -Math.sign(kr) * (HALB + 0.95), 0); for (let k = 0; k < 3; k++) s.zyl('matt', k === 2 ? 0xdcdad4 : 0x08080a, p[0], 0.11 + k * 0.22, p[2], 0.3, 0.3, 0.2, 12); }
	}
	S.banden.forEach((b, i) => { // Banden: schwarz-weiße Kunststoffblöcke
		const dx = b[2] - b[0], dz = b[3] - b[1], l = Math.hypot(dx, dz);
		s.box('matt', Math.floor(i / 3) % 2 ? 0xdcdad4 : 0x0b0b0c, (b[0] + b[2]) / 2, 0.24, (b[1] + b[3]) / 2, l + 0.05, 0.48, 0.3, 0, Math.atan2(-dz, dx), 0);
	});
	// Start und Ziel: Schachbrett, Startplätze, Brücke mit Lichtern
	const [sx, sz] = m[S.start];
	for (let a = 0; a < 2; a++) for (let c = 0; c < 12; c++) s.flach('farbe', (a + c) % 2 ? 0x050506 : 0xe4e2dc, 0.026, sx + a * 0.55, sz - 3.3 + c * 0.55, sx + a * 0.55 + 0.55, sz - 2.75 + c * 0.55);
	for (let k = 0; k < 4; k++) { const x = sx - 3 - k * 3.2, z = sz + (k % 2 ? 1.6 : -1.6); s.flach('farbe', 0xd9d8d2, 0.026, x, z - 0.8, x + 0.08, z + 0.8); s.flach('farbe', 0xd9d8d2, 0.026, x - 1.2, z - 0.8, x, z - 0.72); s.flach('farbe', 0xd9d8d2, 0.026, x - 1.2, z + 0.72, x, z + 0.8); }
	for (const d of [-4.6, 4.6]) { s.box('metall', SCHWARZ, sx, 2.7, sz + d, 0.3, 5.4, 0.3); sperre(sx - 0.2, sz + d - 0.2, sx + 0.2, sz + d + 0.2, 5.4); }
	s.box('metall', SCHWARZ, sx, 5.1, sz, 0.5, 0.7, 9.5); s.box('leucht', VOUTE, sx, 4.73, sz, 0.3, 0.02, 8.6);
	s.tafel('schild', atlas.feld('START · ZIEL', 96), L(0xffffff, 1.7), [sx - 0.26, 5.1, sz], ...NACH_MX, 0.42);
	for (let k = 0; k < 5; k++) { s.box('metall', 0x050506, sx - 0.3, 4.35, sz - 1.6 + k * 0.8, 0.12, 0.5, 0.5); s.zyl('blinkC', L(0xff2a20, 2.2), sx - 0.37, 4.35, sz - 1.6 + k * 0.8, 0.16, 0.16, 0.02, 14, 0, 0, PI / 2); }
	// Fahrerlager: Holzwand, Stellplätze der Karts, Theke der Rennleitung, Reifenregal
	paneel(H, 'z', K.z0, -38, 14.8, 0.3, 5, 1); paneel(H, 'z', K.z0, 19.2, 58, 0.3, 5, 1);
	s.flach('farbe', 0x0b0b0c, 0.012, -26, 58.4, -6, 66.4);
	for (let k = 0; k <= 4; k++) s.flach('leucht', L(0xffffff, 1.1), 0.03, -24.015 + k * 4, 59, -23.985 + k * 4, 65.6);
	bodenschrift(H, 'FAHRERLAGER', -16, 67.2, 0.5, 's'); bodenschrift(H, 'BOXENGASSE', -32, 67.4, 0.4, 's');
	s.q('matt', 0x0a0a0b, 2, 0, 56.6, 14, 1.05, 57.6); s.q('holz', 0xffffff, 1.9, 1.05, 56.5, 14.1, 1.12, 57.75); s.box('leucht', FUGE, 8, 0.1, 57.62, 11.8, 0.05, 0.02); sperre(1.9, 56.4, 14.1, 57.75, 1.15);
	for (const [k, x] of [4, 8, 12].entries()) { s.box('metall', 0x050506, x, 1.5, 57.0, 1.1, 0.66, 0.05); s.tafel('bild', schirmFeld(k), [1.1, 1.1, 1.1], [x, 1.5, 57.03], ...NACH_Z, 0.6, 1.04); }
	for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) s.zyl('matt', 0x08080a, 20 + c * 0.62, 0.42 + r * 0.66, 57.0, 0.28, 0.28, 0.22, 12, PI / 2);
	for (const y of [0.1, 0.76, 1.42, 2.08]) s.box('metall', SCHWARZ, 22.5, y, 57, 5.8, 0.05, 0.5); for (const x of [19.65, 25.35]) s.box('metall', SCHWARZ, x, 1.05, 57, 0.06, 2.1, 0.5); sperre(19.6, 56.6, 25.4, 57.35, 2.1);
	s.tafel('schild', atlas.feld('KARTBAHN', 110), L(0xffffff, 1.6), [10, 7.6, K.z0 + 0.1], ...NACH_Z, 1.5);
	// schwarze Unterzüge
	for (let z = 62; z <= 134; z += 12) { s.box('matt', 0x070708, 0, 10.65, z, 120, 0.7, 0.5); for (let x = -48; x <= 48; x += 24) s.box('leucht', L(0xfff6ea, 2.2), x, 10.29, z, 9, 0.02, 0.3); }
	H.lichter.push([-18, 6, 66, 0xfff4e6, 280, 44], [36, 7, 80, 0xfff4e6, 240, 46], [6, 7, 100, 0xfff4e6, 240, 46], [40, 7, 124, 0xfff4e6, 240, 46], [-20, 7, 126, 0xfff4e6, 240, 46], [-48, 7, 100, 0xfff4e6, 240, 46]);
}

// ---------- Stunthalle (Süden): Sprungschanze, Halfpipe, Driftfläche, Schaumgrube mit Sprungturm, Triebwerk-Prüfstand ----------
function flammenBild() {
	const [c, g] = leinwand(256, 32), f = g.createLinearGradient(0, 0, 256, 0);
	f.addColorStop(0, '#ffffff'); f.addColorStop(0.25, '#9ec4ff'); f.addColorStop(1, '#000000'); g.fillStyle = f; g.fillRect(0, 0, 256, 32);
	for (let i = 0; i < 5; i++) { const x = 26 + i * 40, r = g.createRadialGradient(x, 16, 0, x, 16, 18); r.addColorStop(0, 'rgba(255,255,255,0.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(x - 18, 0, 36, 32); }
	return textur(c);
}
function stunthalle(H) {
	const { s, sperre, boeden, atlas } = H, X0 = -60, X1 = 50, Z0 = -126, Z1 = -56;
	raum(H, X0, Z0, X1, Z1, 15, { ohneBoden: true, oeffnungen: { n: [[-56, -40, 5.2], [2, 12, 4.5]] } }); // 14.12.: Tor zur Ball-Arena
	tor(H, 'z', Z1, -56, -40, 5.2);
	// Boden mit Ausschnitt für Grube (x 26…44, z −122…−106) und Ausfahrt-Rampe (x 20…26, z −118…−110)
	s.flach('boden', 0xffffff, 0, X0, Z0, 20, Z1); s.flach('boden', 0xffffff, 0, 20, Z0, 26, -118); s.flach('boden', 0xffffff, 0, 20, -110, 26, Z1);
	s.flach('boden', 0xffffff, 0, 26, Z0, 44, -122); s.flach('boden', 0xffffff, 0, 26, -106, 44, Z1); s.flach('boden', 0xffffff, 0, 44, Z0, X1, Z1);
	paneel(H, 'z', Z1, -38, 1.5, 0.3, 5, -1); paneel(H, 'z', Z1, 12.5, 48, 0.3, 5, -1);
	for (let z = -120; z <= -62; z += 14.5) s.box('matt', 0x070708, -5, 14.6, z, 110, 0.8, 0.6);
	for (let z = -112.75; z <= -62; z += 14.5) for (const x of [-40, -10, 20]) { s.box('metall', SCHWARZ, x, 14.9, z, 16, 0.1, 0.5); s.box('leucht', L(0xfff6ea, 2.4), x, 14.84, z, 15.6, 0.02, 0.3); }
	bodenschrift(H, 'STUNTHALLE', -48, -62, 0.7, 's');

	// --- Schaumgrube: 1,5 m tief unter den Würfeln, Ausfahrt über die Rampe an der Westseite ---
	const GT = -1.5, GW = 0x0d0d0e;
	H.gruben.push([26, -122, 44, -106, GT], [20, -118, 26, -110, GT]);
	boeden.push({ x0: 20, z0: -118, x1: 26, z1: -110, y0: 0, y1: GT, achse: 'x' });
	s.flach('matt', 0x050506, GT - 0.4, 26, -122, 44, -106);
	s.wandZ('matt', GW, -122, 26, 44, GT - 0.4, 0, 1); s.wandZ('matt', GW, -106, 26, 44, GT - 0.4, 0, -1); s.wandX('matt', GW, 44, -122, -106, GT - 0.4, 0, -1); s.wandX('matt', GW, 26, -122, -118, GT - 0.4, 0, 1); s.wandX('matt', GW, 26, -110, -106, GT - 0.4, 0, 1);
	s.quad('boden', [1, 1, 1], [20, 0, -118], [26, GT, -118], [26, GT, -110], [20, 0, -110], [[0, 0], [0.8, 0], [0.8, 1], [0, 1]], [0, 1, 0]);
	for (const z of [-118, -110]) s.quad('matt', rgb(GW), [20, 0, z], [26, 0, z], [26, GT, z], [23, GT / 2, z], null, [0, 0, z < -114 ? 1 : -1]);
	sperre(25.7, -122, 26, -118, 0, -4); sperre(25.7, -110, 26, -106, 0, -4); sperre(26, -122.3, 44, -122, 0, -4); sperre(26, -106, 44, -105.7, 0, -4); sperre(44, -122, 44.3, -106, 0, -4);
	sperre(20, -118.3, 26, -118, 0, -4); sperre(20, -110, 26, -109.7, 0, -4);
	for (let x = 26.5; x < 44; x += 0.95) for (let z = -121.5; z < -106; z += 0.95) { // Schaumwürfel
		const g = 0.78 + zuf() * 0.2, f = [0x1b1c1e, 0xdcdad4, 0x4a4c50, 0x2a2622, 0x8a8d92][Math.floor(zuf() * 5)];
		s.box('matt', f, x + zuf() * 0.2, GT + 0.55 + zuf() * 0.5, z + zuf() * 0.2, g, g, g, zuf() * 0.6, zuf() * 3, zuf() * 0.6);
	}
	for (const [a, b, c, d] of [[25.4, -122.6, 44.6, -122.6], [25.4, -105.4, 44.6, -105.4]]) s.flach('leucht', VOUTE, 0.03, a, b - 0.03, c, d + 0.03);
	s.flach('leucht', VOUTE, 0.03, 44.57, -122.6, 44.63, -105.4); s.flach('leucht', VOUTE, 0.03, 25.37, -122.6, 25.43, -118.6); s.flach('leucht', VOUTE, 0.03, 25.37, -109.4, 25.43, -105.4);
	bodenschrift(H, 'SCHAUMGRUBE', 35, -103.6, 0.6, 's');
	// Anlauf-Rampe in die Grube (von Norden)
	boeden.push({ x0: 31, z0: -106, x1: 39, z1: -98, y0: 1.6, y1: 0, achse: 'z' });
	keil(H, 31, -106, 39, -98, 1.6, 'z', -1);
	// Sprungturm an der Ostwand: Treppe z −90 → −110, Plattform auf 7 m, Brett über der Grube
	const PH = 7;
	boeden.push({ x0: 46.5, z0: -110, x1: 50, z1: -90, y0: PH, y1: 0, achse: 'z' }, { x0: 44, z0: -118, x1: 50, z1: -110, y0: PH, y1: PH, achse: 'x' }, { x0: 40.5, z0: -115, x1: 44, z1: -113, y0: PH, y1: PH, achse: 'x' });
	for (let i = 0; i < 40; i++) { const z = -90 - (i + 0.5) * 0.5, y = (i + 1) * PH / 40; s.box('metall', STAHL_D, 48.25, y - 0.04, z, 3.5, 0.08, 0.52); if (i % 4 === 0) s.box('leucht', VOUTE, 48.25, y - 0.09, z + 0.25, 3.3, 0.02, 0.03); }
	s.box('metall', SCHWARZ, 46.5, PH / 2 + 0.05, -100, 0.1, 0.4, 21.3, Math.atan2(PH, 20), 0, 0); s.box('glas', GLAS, 46.5, PH / 2 + 0.75, -100, 0.03, 1.0, 21.2, Math.atan2(PH, 20), 0, 0);
	s.q('metall', SCHWARZ, 44, PH - 0.3, -118, 50, PH, -110); s.q('holz', 0xffffff, 40.5, PH - 0.12, -115, 44, PH, -113); s.box('leucht', VOUTE, 47, PH - 0.31, -114, 5.6, 0.02, 7.6);
	for (const [x, z] of [[44.3, -117.7], [44.3, -110.3], [49.6, -117.7]]) s.box('metall', SCHWARZ, x, PH / 2 - 0.15, z, 0.35, PH - 0.3, 0.35);
	s.q('glas', GLAS, 44, PH + 0.05, -118.02, 50, PH + 1.1, -117.98); s.q('glas', GLAS, 44, PH + 0.05, -110.02, 46.5, PH + 1.1, -109.98); s.q('glas', GLAS, 43.98, PH + 0.05, -118, 44.02, PH + 1.1, -115); s.q('glas', GLAS, 43.98, PH + 0.05, -113, 44.02, PH + 1.1, -110);
	sperre(44, -118, 50, -110, PH - 0.2); sperre(46.4, -110, 46.5, -92, PH + 1.2); sperre(44, -118.1, 50, -118, PH + 1.1, PH); sperre(44, -110, 46.5, -109.9, PH + 1.1, PH); sperre(43.9, -118, 44, -115, PH + 1.1, PH); sperre(43.9, -113, 44, -110, PH + 1.1, PH);
	s.tafel('schild', atlas.feld('7 m', 96), L(0xffffff, 1.5), [43.96, PH - 0.16, -116.5], ...NACH_MX, 0.24);

	// --- Sprungschanze mit Landehügel (Fahrt nach +x) ---
	boeden.push({ x0: -22, z0: -74, x1: -13, z1: -66, y0: 0, y1: 2.4, achse: 'x' }, { x0: -1, z0: -74, x1: 10, z1: -66, y0: 2.2, y1: 0, achse: 'x' });
	keil(H, -22, -74, -13, -66, 2.4, 'x', 1); keil(H, -1, -74, 10, -66, 2.2, 'x', -1);
	for (let x = -11; x < -2; x += 2.4) s.flach('farbe', 0xd9d8d2, 0.02, x, -70.06, x + 1.2, -69.94);
	bodenschrift(H, 'SCHANZE', -27, -70, 0.6, 'o');

	// --- Driftfläche: schwarzer Glanzboden mit Kreisen, Reifenspuren und Hütchen ---
	s.flach('farbe', 0x090909, 0.012, -22, -102, 22, -80);
	s.ring('farbe', 0xd9d8d2, 0, 0.02, -91, 9.9, 10.02, 72); s.ring('farbe', 0xd9d8d2, 0, 0.02, -91, 4.94, 5.06, 56); s.ring('leucht', VOUTE, 0, 0.03, -91, 0.5, 0.56, 28);
	for (let i = 0; i < 16; i++) { const r = 3 + zuf() * 7.5, a = zuf() * 6.28; s.ring('farbe', 0x020202, (zuf() - 0.5) * 16, 0.016 + i * 0.0002, -91 + (zuf() - 0.5) * 6, r, r + 0.22, 40, a, 1.2 + zuf() * 2.6); }
	for (let i = 0; i < 12; i++) { const a = i * PI / 6, x = Math.cos(a) * 5, z = -91 + Math.sin(a) * 5; s.kegel('matt', i % 2 ? 0xdcdad4 : 0x101112, x, 0.24, z, 0.14, 0.48, 10); s.box('matt', 0x050506, x, 0.02, z, 0.34, 0.04, 0.34); }
	bodenschrift(H, 'DRIFT', 0, -104, 0.9, 's');

	// --- Halfpipe aus dunklem Holz (Achse z, an der Südwand), Podeste auf 3,2 m, Aufgänge an der Nordseite ---
	const R = 4.2, HP = 3.2, SEG = 14, wMax = Math.acos(1 - HP / R), Zp = -86;
	const bogen = (innen, d) => { // innen = x am Fuß des Bogens, d = Richtung nach außen
		for (let i = 0; i < SEG; i++) {
			const w0 = wMax * i / SEG, w1 = wMax * (i + 1) / SEG, xa = innen + d * R * Math.sin(w0), xb = innen + d * R * Math.sin(w1), ya = R * (1 - Math.cos(w0)), yb = R * (1 - Math.cos(w1));
			s.quad('holz', [1, 1, 1], [xa, ya, Z0], [xb, yb, Z0], [xb, yb, Zp], [xa, ya, Zp], [[R * w0 / 4, Z0 / 4], [R * w1 / 4, Z0 / 4], [R * w1 / 4, Zp / 4], [R * w0 / 4, Zp / 4]], [-d * Math.sin((w0 + w1) / 2), Math.cos((w0 + w1) / 2), 0]);
			s.quad('matt', rgb(0x070708), [xa, 0, Zp], [xb, 0, Zp], [xb, yb, Zp], [xa, ya, Zp], null, [0, 0, 1]);
		}
		for (let i = 0; i < 4; i++) { // begehbar und befahrbar: vier schräge Stücke je Seite
			const w0 = wMax * i / 4, w1 = wMax * (i + 1) / 4, xa = innen + d * R * Math.sin(w0), xb = innen + d * R * Math.sin(w1), ya = R * (1 - Math.cos(w0)), yb = R * (1 - Math.cos(w1));
			boeden.push(d > 0 ? { x0: xa, z0: Z0, x1: xb, z1: Zp, y0: ya, y1: yb, achse: 'x' } : { x0: xb, z0: Z0, x1: xa, z1: Zp, y0: yb, y1: ya, achse: 'x' });
		}
		return innen + d * R * Math.sin(wMax);
	};
	const flachW = -50.4, flachO = -37.6, kW = bogen(flachW, -1), kO = bogen(flachO, 1), aO = -29.5;
	s.flach('holz', 0xffffff, 0.014, flachW, Z0, flachO, Zp, 1, 4);
	s.q('matt', 0x070708, X0, 0, Z0, kW, HP, Zp); s.q('matt', 0x070708, kO, 0, Z0, aO, HP, Zp); s.flach('farbe', 0x101112, HP + 0.012, X0, Z0, kW, Zp); s.flach('farbe', 0x101112, HP + 0.012, kO, Z0, aO, Zp);
	for (const x of [kW, kO]) { s.rohr('metall', 0xb9bcc0, [x, HP + 0.02, Z0], [x, HP + 0.02, Zp], 0.05, 8); s.box('leucht', VOUTE, x + (x < -45 ? -0.3 : 0.3), HP + 0.02, (Z0 + Zp) / 2, 0.05, 0.02, Zp - Z0); }
	boeden.push({ x0: X0, z0: Z0, x1: kW, z1: Zp, y0: HP, y1: HP, achse: 'x' }, { x0: kO, z0: Z0, x1: aO, z1: Zp, y0: HP, y1: HP, achse: 'x' });
	boeden.push({ x0: X0, z0: Zp, x1: -56.5, z1: Zp + 6.4, y0: HP, y1: 0, achse: 'z' }, { x0: kO, z0: Zp, x1: aO, z1: Zp + 6.4, y0: HP, y1: 0, achse: 'z' });
	for (const [xa, xb] of [[X0, -56.5], [kO, aO]]) for (let i = 0; i < 16; i++) s.box('metall', STAHL_D, (xa + xb) / 2, HP - (i + 0.5) * 0.2 - 0.04, Zp + (i + 0.5) * 0.4, xb - xa, 0.08, 0.42);
	sperre(-56.5, Zp - 0.1, -52.4, Zp, HP); sperre(-35.6, Zp - 0.1, kO, Zp, HP); sperre(-56.5, Zp, -56.4, Zp + 5.2, HP + 1.1); sperre(kO - 0.1, Zp, kO, Zp + 5.2, HP + 1.1); sperre(aO, Z0, aO + 0.1, Zp + 5.2, HP + 1.1);
	s.q('glas', GLAS, aO - 0.02, HP + 0.05, Z0, aO + 0.02, HP + 1.1, Zp); s.q('metall', SCHWARZ, aO - 0.04, 0, Z0, aO + 0.06, HP + 0.05, Zp + 6.4);
	bodenschrift(H, 'HALFPIPE', -44, -82.5, 0.7, 's');

	// --- Triebwerk-Prüfstand (Nordost-Ecke): Triebwerk auf Stahlgestell, Abgasschacht in der Ostwand, Leitstand hinter Glas ---
	const ty = 2.2, tz = -64;
	s.zyl('metall', 0x2a2c2f, 37.6, ty, tz, 0.78, 0.78, 3.6, 28, 0, 0, PI / 2); s.zyl('metall', 0x3a3c40, 35.5, ty, tz, 0.78, 0.9, 0.7, 28, 0, 0, PI / 2); s.kegel('metall', 0x8d949d, 35.3, ty, tz, 0.34, 0.9, 20, 0, 0, PI / 2);
	s.zyl('metall', 0x1a1b1d, 40, ty, tz, 0.78, 0.5, 1.3, 28, 0, 0, PI / 2); s.zyl('leucht', L(0xffc890, 1.6), 40.66, ty, tz, 0.44, 0.44, 0.02, 24, 0, 0, PI / 2);
	for (const x of [36.4, 37.6, 38.8]) s.torus('metall', 0x55585c, x, ty, tz, 0.8, 0.045, 0, PI / 2, 0, 28, 6);
	for (const x of [36.2, 39.2]) for (const d of [-1, 1]) { s.box('metall', SCHWARZ, x, ty / 2 - 0.2, tz + d * 1.15, 0.2, ty - 0.4, 0.2, d * 0.22, 0, 0); s.rohr('metall', 0x55585c, [x, ty, tz + d * 0.78], [x, ty - 0.5, tz + d * 1.05], 0.05); }
	s.q('metall', SCHWARZ, 35.6, 0, tz - 1.6, 39.8, 0.16, tz + 1.6); for (const d of [-1, 1]) s.rohr('metall', 0x8d949d, [36, ty + 0.7, tz + d * 0.3], [33.2, 3.4, tz + d * 0.3 + 4.2], 0.035, 6);
	for (const z of [-58.6, -60.2]) { s.zyl('metall', 0xc8cacc, 33.2, 1.8, z, 0.62, 0.62, 3.2, 20); s.kugel('metall', 0xc8cacc, 33.2, 3.4, z, 0.62, 1, 0.5, 1, 16); s.zyl('metall', SCHWARZ, 33.2, 0.12, z, 0.7, 0.7, 0.24, 20); }
	sperre(35.2, tz - 1.6, 40.7, tz + 1.6, 3.2); sperre(32.5, -60.9, 33.9, -57.9, 3.8);
	s.q('metall', 0x050506, 46.2, 0.3, tz - 2.6, 50, 4.6, tz + 2.6); s.q('matt', 0x000000, 46.15, 0.8, tz - 2.0, 46.22, 4.0, tz + 2.0); s.box('leucht', VOUTE, 46.14, 4.25, tz, 0.02, 0.05, 4.6); sperre(46.2, tz - 2.6, 50, tz + 2.6, 4.6);
	s.band('warn', 0xffffff, [40.9, 0.02, tz - 2.4], [46.1, 0.02, tz - 2.4], [0, 0, 0.3], 0.7, [0, 1, 0]); s.band('warn', 0xffffff, [40.9, 0.02, tz + 2.1], [46.1, 0.02, tz + 2.1], [0, 0, 0.3], 0.7, [0, 1, 0]);
	// Leitstand
	s.q('glas', GLAS, 31.48, 0.9, -69.5, 31.52, 3.0, -59.5); s.q('metall', SCHWARZ, 31.4, 0, -69.5, 31.6, 0.9, -59.5); s.q('metall', SCHWARZ, 31.4, 3.0, -69.5, 31.6, 3.1, -59.5); sperre(31.4, -69.5, 31.6, -59.5, 3.0);
	s.q('matt', 0x0a0a0b, 29.2, 0, -66.5, 30.2, 0.95, -61.5); s.q('holz', 0xffffff, 29.1, 0.95, -66.6, 30.4, 1.01, -61.4); sperre(29.1, -66.6, 30.4, -61.4, 1.1);
	for (const [k, z] of [-65.4, -64, -62.6].entries()) { s.box('metall', 0x050506, 30.25, 1.5, z, 0.05, 0.7, 1.2, 0, 0, -0.12); s.tafel('bild', schirmFeld(k + 1), [1.1, 1.1, 1.1], [30.2, 1.5, z], [0, 0, 1], [0.12, 0.99, 0], 0.62, 1.1); }
	s.tafel('schild', atlas.feld('PRÜFSTAND', 96), L(0xffffff, 1.5), [38, 6.4, Z1 - 0.1], ...NACH_MZ, 0.9);
	// Flamme: zwei Kegel, die mit dem Schub wachsen (eigenes Gitter)
	const ft = flammenBild(), fm = (r0, r1, f) => { const g = new THREE.CylinderGeometry(r0, r1, 1, 20, 1, true); g.translate(0, 0.5, 0); g.rotateZ(-PI / 2); const me = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: ft, color: new THREE.Color(...f), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); me.position.set(40.66, ty, tz); H.gruppe.add(me); return me; };
	ft.wrapS = THREE.RepeatWrapping; ft.center.set(0.5, 0.5); ft.rotation = PI / 2;
	const f1 = fm(0.14, 0.42, [0.9, 1.2, 2.2]), f2 = fm(0.05, 0.2, [2.4, 2.4, 2.6]); f1.name = 'halle_flamme';
	H.anim.push(t => {
		const p = (t % 22) / 22, schub = p < 0.5 ? Math.min(1, p * 8) : Math.max(0, 1 - (p - 0.5) * 10), fl = 0.9 + Math.sin(t * 47) * 0.06 + Math.sin(t * 19) * 0.05;
		f1.visible = f2.visible = schub > 0.01; f1.scale.set(0.3 + schub * 5.0 * fl, 0.5 + schub * 0.5, 0.5 + schub * 0.5); f2.scale.set(0.2 + schub * 3.4 * fl, 1, 1); f1.material.opacity = 0.75 * schub; f2.material.opacity = schub;
	});
	H.lichter.push([-10, 9, -70, 0xfff4e6, 280, 46], [4, 9, -92, 0xfff4e6, 280, 46], [35, 9, -108, 0xfff4e6, 260, 44], [-44, 9, -104, 0xfff4e6, 260, 44], [-46, 5, -62, 0xfff0dc, 160, 30], [42, 3, -63, 0xcfe0ff, 150, 26]);
}
// Rampenkeil aus Holz mit schwarzen Wangen: Grundfläche x0…x1, z0…z1, steigt entlang der Achse auf h (richtung +1 = zum größeren Wert hin)
export function keil(H, x0, z0, x1, z1, h, achse, richtung) {
	const { s, sperre } = H, F = rgb(0x070708);
	if (achse === 'x') {
		const xa = richtung > 0 ? x0 : x1, xb = richtung > 0 ? x1 : x0; // xa = Fuß, xb = Kante
		s.quad('holz', [1, 1, 1], [xa, 0.01, z0], [xb, h, z0], [xb, h, z1], [xa, 0.01, z1], [[0, z0 / 4], [(x1 - x0) / 4, z0 / 4], [(x1 - x0) / 4, z1 / 4], [0, z1 / 4]], [0, 1, 0]);
		s.quad('matt', F, [xb, 0, z0], [xb, 0, z1], [xb, h, z1], [xb, h, z0], null, [richtung, 0, 0]);
		for (const z of [z0, z1]) s.quad('matt', F, [xa, 0, z], [xb, 0, z], [xb, h, z], [(xa + xb) / 2, h / 2, z], null, [0, 0, z === z0 ? -1 : 1]);
		s.box('leucht', VOUTE, xb, h + 0.01, (z0 + z1) / 2, 0.06, 0.02, z1 - z0);
		const xs = xa + (xb - xa) * 0.3; sperre(xb - 0.05, z0, xb + 0.05, z1, h - 0.3); sperre(Math.min(xs, xb), z0 - 0.05, Math.max(xs, xb), z0 + 0.05, h); sperre(Math.min(xs, xb), z1 - 0.05, Math.max(xs, xb), z1 + 0.05, h);
	} else {
		const za = richtung > 0 ? z0 : z1, zb = richtung > 0 ? z1 : z0;
		s.quad('holz', [1, 1, 1], [x0, 0.01, za], [x0, h, zb], [x1, h, zb], [x1, 0.01, za], [[x0 / 4, 0], [x0 / 4, (z1 - z0) / 4], [x1 / 4, (z1 - z0) / 4], [x1 / 4, 0]], [0, 1, 0]);
		s.quad('matt', F, [x0, 0, zb], [x1, 0, zb], [x1, h, zb], [x0, h, zb], null, [0, 0, richtung]);
		for (const x of [x0, x1]) s.quad('matt', F, [x, 0, za], [x, 0, zb], [x, h, zb], [x, h / 2, (za + zb) / 2], null, [x === x0 ? -1 : 1, 0, 0]);
		s.box('leucht', VOUTE, (x0 + x1) / 2, h + 0.01, zb, x1 - x0, 0.02, 0.06);
		const zs = za + (zb - za) * 0.3; sperre(x0, zb - 0.05, x1, zb + 0.05, h - 0.3); sperre(x0 - 0.05, Math.min(zs, zb), x0 + 0.05, Math.max(zs, zb), h); sperre(x1 - 0.05, Math.min(zs, zb), x1 + 0.05, Math.max(zs, zb), h);
	}
}

// ---------- Extras nur auf Stufe Ultra: Staub im Licht der Zentrale, zusätzliche Lichtschleier ----------
function ultraExtras(H) {
	const g = new THREE.Group(); g.name = 'halle_ultra'; g.visible = false;
	const n = 900, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = -58 + zuf() * 116; p[i * 3 + 1] = 0.5 + zuf() * 13; p[i * 3 + 2] = -30 + zuf() * 60; }
	const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
	const staub = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff2dc, size: 0.05, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(staub);
	const alt = H.s, u = H.s = new Sammler();
	for (let x = -48; x <= 48; x += 12) for (const z of [-24, -8, 8, 24]) schimmer(H, [x - 2.6, z - 2.7], [x - 2.6, z + 2.7], [2.6, 0], 0.036, 0.1), schimmer(H, [x + 2.6, z - 2.7], [x + 2.6, z + 2.7], [-2.6, 0], 0.036, 0.1); // Lichtflecken unter den Deckenfeldern
	schimmer(H, [41, -66.2], [41, -61.8], [5.2, 0], 0.04, 0.3); // Widerschein der Flamme
	for (const x of [-29.5, -22.5, -15.5, -8.5, -1.5, 5.5]) { schimmer(H, [x - 2.8, 20.5], [x + 2.8, 20.5], [0, -2.2], 0.036, 0.16); }
	u.baue(g, H.stoffe); H.s = alt;
	H.anim0.push(t => { if (g.visible) { staub.rotation.y = Math.sin(t * 0.02) * 0.05; staub.position.y = Math.sin(t * 0.11) * 0.3; } });
	return g;
}

// ---------- Zusammenbau ----------
export function baueHalle() {
	saat = 7;
	const gruppe = new THREE.Group(); gruppe.name = 'halle';
	const stoffe = baueStoffe(), kollision = [], boeden = [], lichter = [], raeume = [], gruben = [], anim0 = [], bereiche = [], fahrverbot = [];
	// Sperrfläche [x0, z0, x1, z1, oben] bzw. mit Unterkante als 6. Wert [x0, z0, x1, z1, oben, unten] (Möbel auf der Galerie, Grubenränder)
	const sperre = (x0, z0, x1, z1, oben, unten) => { const e = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), oben]; if (unten !== undefined) e.push(unten); kollision.push(e); return e; };
	const H = { gruppe, stoffe, s: null, pb: new Sammler(), sperre, boeden, lichter, raeume, gruben, anim: anim0, anim0, atlas: stoffe.atlas, atlas2: stoffe.atlas2, fahrverbot };
	// Bereiche: je eine Gruppe mit eigenen Gittern; gezeichnet wird nur, was nah genug an der Kamera liegt (weit = Abstand zum Rahmen in m)
	const bereich = (name, rahmen, weit, bau) => {
		const g = new THREE.Group(); g.name = 'halle_' + name; gruppe.add(g);
		const b = { name, g, rahmen, weit, anim: [], netze: null }; H.gruppe = g; H.s = new Sammler(); H.anim = b.anim;
		bau(); b.netze = H.s.baue(g, stoffe); bereiche.push(b); H.gruppe = gruppe; H.anim = anim0; return b;
	};
	let pbNetz;
	const Z = bereich('zentrale', [-60, -32, 60, 32], 80, () => {
		zentrale(H); dock(H); aufzug(H); galerie(H); glasraeume(H); unterGalerie(H); hologramm(H); schiessstand(H); arena(H); garage(H); decke(H); hzZeichen(H); videowand(H);
		pbNetz = H.pb.baue(H.gruppe, stoffe).pb; pbNetz.name = 'halle_paintball';
	});
	bereich('nord', [-56, 32, -14, 56], 170, () => { gang(H, 32, 56, [41, 49], 'KARTBAHN', [38, 50, 5.2]); kino(H); });
	bereich('kart', [KARTHALLE.x0, KARTHALLE.z0, KARTHALLE.x1, KARTHALLE.z1], 170, () => karthalle(H));
	bereich('sued', [-56, -56, -18, -32], 170, () => { gang(H, -56, -32, [-50, -42.5], 'STUNTHALLE', [-50, -42, 4.5]); tresor(H); });
	bereich('stunt', [-60, -126, 50, -56], 170, () => stunthalle(H));
	const ausbau = baueAusbau(H, bereich); // 14.12.2026: neue Bereiche (ausbau.js)
	const ultra = ultraExtras(H); gruppe.add(ultra);
	for (const b of bereiche) for (const k of ['schild', 'schild2', 'glas', 'netz', 'schein']) if (b.netze[k]) b.netze[k].renderOrder = { schild: 2, schild2: 2, glas: 3, netz: 4, schein: 1 }[k];
	// Blinken
	anim0.push(t => { stoffe.blinkA.color.setScalar(Math.sin(t * 6.3) > 0 ? 1 : 0.08); stoffe.blinkB.color.setScalar(0.35 + 0.65 * Math.abs(Math.sin(t * 2.1 + Math.sin(t * 13) * 0.6))); stoffe.blinkC.color.setScalar((t * 1.7) % 1 < 0.35 ? 1 : 0.12); });
	gruppe.traverse(o => { if (o.isMesh || o.isLine || o.isPoints) { o.castShadow = false; o.receiveShadow = false; } });

	// liegt (lx, lz) in einem Raum? rand > 0 weitet die Räume, rand < 0 hält Abstand zur Wand
	const imRaum = (lx, lz, rand = 0) => { for (const r of raeume) if (lx >= r[0] - rand && lx <= r[2] + rand && lz >= r[1] - rand && lz <= r[3] + rand) return true; return false; };
	// Bodenhöhe (lokal) an der Stelle, für jemanden auf Höhe fy; null = außerhalb aller Räume
	const bodenLokal = (lx, lz, fy) => {
		if (!imRaum(lx, lz)) return null;
		let best = 0;
		if (lx < -34 && lx >= -60 && Math.abs(lz) < (lx < -50 ? 2.5 : 5)) best = -1.05; // Hafenbecken (Wasser), vorne zwischen den Stegen schmal
		else for (const g of gruben) if (lx > g[0] && lx < g[2] && lz > g[1] && lz < g[3]) { best = g[4]; break; }
		for (const b of boeden) {
			if (lx < b.x0 || lx > b.x1 || lz < b.z0 || lz > b.z1) continue;
			const f = b.y0 === b.y1 ? 0 : b.achse === 'x' ? (lx - b.x0) / (b.x1 - b.x0) : (lz - b.z0) / (b.z1 - b.z0), h = b.y0 + (b.y1 - b.y0) * f;
			if (h <= fy + 0.65 && h > best) best = h;
		}
		return best;
	};
	// Kamera-Punkt frei (im Raum, unter der Decke, über dem Boden)?
	const sichtFrei = (lx, ly, lz) => {
		let unten = -0.9; for (const g of gruben) if (lx > g[0] && lx < g[2] && lz > g[1] && lz < g[3]) unten = g[4] - 0.3;
		if (ly < unten) return false;
		for (const r of raeume) if (lx > r[0] + 0.5 && lx < r[2] - 0.5 && lz > r[1] + 0.5 && lz < r[3] - 0.5 && ly < r[4] - 0.4) return true;
		return false;
	};
	return {
		gruppe, kollision, boeden, lichter, raeume, gruben, bereiche, fahrverbot, ausbau, stoffe,
		imRaum, bodenLokal, sichtFrei,
		aufzug: { x: -30, z: -24.5 },
		paintball: [pbNetz],
		ziele: [Z.netze.boden, Z.netze.wand, Z.netze.matt, Z.netze.metall, Z.netze.farbe, Z.netze.holz, pbNetz].filter(Boolean),
		// kx, kz = Kamera in Hallen-Koordinaten (fehlen sie, wird alles gezeichnet); ultra = Qualitätsstufe Ultra
		update(t, dt, kx, kz, ultraAn = false) {
			for (const b of bereiche) {
				const r = b.rahmen, dx = kx === undefined ? 0 : Math.max(r[0] - kx, 0, kx - r[2]), dz = kx === undefined ? 0 : Math.max(r[1] - kz, 0, kz - r[3]);
				b.g.visible = dx * dx + dz * dz < b.weit * b.weit; // 12.12.: Weite 170 m = in der ganzen Anlage sichtbar (kein Aufploppen mehr); aus dem Tunnel weit draußen bleibt es aus
				if (b.g.visible) for (const f of b.anim) f(t, dt);
			}
			ultra.visible = !!ultraAn;
			for (const f of anim0) f(t, dt);
		}
	};
}
