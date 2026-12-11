// Geheime Untergrundhalle „HZ Untergrund“ unter der Talwiese: Bootsdock mit Tunnelportal, gläserner Aufzug, Schießstand,
// Paintball-Arena, Showroom mit Drehtellern, Testparcours, Galerie mit Kommandozentrale, Serverraum, Lager, Plasma-Säule.
// Alles aus Grundkörpern und selbst gemalten Canvas-Bildern (keine Fremddateien). Lokale Koordinaten: Boden y = 0,
// Halle x −60…60, z −32…32, Decke y = 16. Gleiche Stoffe werden zu je einem Gitter zusammengeführt (wenige Zeichenaufrufe).
// Leuchtflächen sind unbeleuchtete Flächen mit Farbwerten über 1 (wirken wie emissive, kosten aber kein Licht);
// echte Lichter setzt der Aufrufer (Vorschläge in „lichter“).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI, C = new THREE.Color();
const NEON = { cyan: 0x1fe0ff, magenta: 0xff2bd6, orange: 0xff7a1a, gruen: 0x4dff7a, violett: 0x9a5cff, weiss: 0xdfeeff, rot: 0xff2a2a, blau: 0x2a6bff, gelb: 0xffd21a, warm: 0xffc27a };
// Farbe als [r, g, b] (linear), k verstärkt; L = Leuchtfarbe (über 1 = strahlt)
function rgb(hex, k = 1) { C.set(hex); return [C.r * k, C.g * k, C.b * k]; }
const L = (hex, k = 2.6) => rgb(hex, k);
// Lage-Matrix: Ort, Drehung (x, y, z), Streckung
function T(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
	return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}
// fester Zufall (jeder Aufbau sieht gleich aus)
let saat = 7;
function zuf() { saat = (saat * 16807) % 2147483647; return saat / 2147483647; }

// Sammelt Grundkörper je Stoff und führt sie am Ende zu einem Gitter je Stoff zusammen.
class Sammler {
	constructor() { this.t = {}; this.basis = new THREE.Matrix4(); }
	add(stoff, geo, farbe, m) {
		if (m) geo.applyMatrix4(m);
		geo.applyMatrix4(this.basis);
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
	const [c, g] = leinwand(64, 64); g.fillStyle = '#15161a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#f2c417';
	for (let i = -64; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 16, 64); g.lineTo(i + 80, 0); g.lineTo(i + 64, 0); g.fill(); }
	return textur(c, true);
}
function bildLauf() {
	const [c, g] = leinwand(64, 8); g.fillStyle = '#10151a'; g.fillRect(0, 0, 64, 8);
	const f = g.createLinearGradient(0, 0, 40, 0); f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(0.8, '#fff'); f.addColorStop(1, '#fff'); g.fillStyle = f; g.fillRect(0, 0, 40, 8);
	return textur(c, true);
}
function bildNetz() {
	const [c, g] = leinwand(64, 64); g.fillStyle = 'rgba(150,185,215,0.10)'; g.fillRect(0, 0, 64, 64);
	g.strokeStyle = 'rgba(200,225,245,0.95)'; g.lineWidth = 3;
	for (const p of [0, 32, 64]) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 64); g.moveTo(0, p); g.lineTo(64, p); g.stroke(); }
	return textur(c, true);
}
function bildLuefter() {
	const [c, g] = leinwand(128, 128); g.translate(64, 64);
	for (let i = 0; i < 7; i++) { g.rotate(PI * 2 / 7); g.fillStyle = '#2b3037'; g.beginPath(); g.moveTo(6, -4); g.quadraticCurveTo(40, -30, 60, -8); g.lineTo(58, 10); g.quadraticCurveTo(36, 2, 8, 8); g.fill(); g.strokeStyle = '#59616b'; g.lineWidth = 2; g.stroke(); }
	g.fillStyle = '#14161a'; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); g.fillStyle = '#1fe0ff'; g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill();
	const t = textur(c); t.center.set(0.5, 0.5); return t;
}
function bildPlasma() {
	const [c, g] = leinwand(128, 256); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 256); g.lineCap = 'round';
	for (let i = 0; i < 9; i++) {
		const x0 = 10 + zuf() * 108; let x = x0; g.beginPath(); g.moveTo(x, 0);
		for (let y = 16; y < 256; y += 16) { x = Math.max(4, Math.min(124, x + (zuf() - 0.5) * 34)); g.lineTo(x, y); }
		g.lineTo(x0, 256);
		g.shadowColor = '#a060ff'; g.shadowBlur = 10; g.strokeStyle = i % 3 ? 'rgba(170,110,255,0.9)' : 'rgba(235,225,255,1)'; g.lineWidth = 1 + zuf() * 2; g.stroke();
	}
	return textur(c, true);
}
// Vier kleine Bildschirm-Bilder (Kurven, Listen, Radar, Balken) in einem Bild
function bildSchirme() {
	const [c, g] = leinwand(512, 512);
	for (let k = 0; k < 4; k++) {
		const ox = (k % 2) * 256, oy = (k >> 1) * 256; g.save(); g.translate(ox, oy); g.beginPath(); g.rect(0, 0, 256, 256); g.clip();
		g.fillStyle = '#04111a'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(40,160,200,0.25)'; g.lineWidth = 1;
		for (let i = 0; i <= 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
		g.fillStyle = '#1fe0ff'; g.fillRect(0, 0, 256, 18); g.fillStyle = '#04111a'; g.font = 'bold 13px Arial'; g.fillText(['SYSTEM', 'PROTOKOLL', 'ORTUNG', 'ENERGIE'][k], 8, 13);
		if (k === 0) for (const [fa, a] of [['#1fe0ff', 30], ['#ff2bd6', 55], ['#4dff7a', 18]]) { g.strokeStyle = fa; g.lineWidth = 3; g.beginPath(); for (let x = 8; x < 250; x += 8) { const y = 140 + Math.sin(x / a * 3 + a) * 40 + (zuf() - 0.5) * 30; x === 8 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
		if (k === 1) for (let i = 0; i < 13; i++) { g.fillStyle = i % 4 === 2 ? '#ff7a1a' : '#4dff7a'; g.fillRect(10, 30 + i * 17, 20 + zuf() * 200, 7); }
		if (k === 2) { g.strokeStyle = '#4dff7a'; g.lineWidth = 2; for (const r of [30, 60, 90]) { g.beginPath(); g.arc(128, 140, r, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(128, 140); g.lineTo(200, 86); g.stroke(); g.fillStyle = '#ff2a2a'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(60 + zuf() * 140, 70 + zuf() * 140, 5, 0, 7); g.fill(); } }
		if (k === 3) for (let i = 0; i < 9; i++) { const h = 30 + zuf() * 170; g.fillStyle = h > 150 ? '#ff7a1a' : '#1fe0ff'; g.fillRect(14 + i * 26, 244 - h, 18, h); }
		g.restore();
	}
	return textur(c);
}
const schirmFeld = k => ({ u0: (k % 2) * 0.5 + 0.004, u1: (k % 2) * 0.5 + 0.496, v1: 1 - (k >> 1) * 0.5 - 0.004, v0: 0.5 - (k >> 1) * 0.5 + 0.004, verh: 1 });
// Schrift-Atlas: jedes Wort einmal malen, als Tafel beliebig oft verwenden
function schriftAtlas() {
	const [c, g] = leinwand(2048, 2048); let x = 4, y = 4, zh = 0;
	return {
		tex: textur(c),
		feld(text, px = 64) {
			g.font = `bold ${px}px Arial, Helvetica, sans-serif`; const b = Math.ceil(g.measureText(text).width) + 16, h = Math.ceil(px * 1.25);
			if (x + b > 2044) { x = 4; y += zh + 4; zh = 0; }
			if (y + h > 2044) console.warn('Halle: Schrift-Atlas voll bei „' + text + '“');
			g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(text, x + 8, y + h / 2 + px * 0.05);
			const f = { u0: x / 2048, u1: (x + b) / 2048, v0: 1 - (y + h) / 2048, v1: 1 - y / 2048, verh: b / h };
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

function baueStoffe() {
	const S = THREE.MeshStandardMaterial, B = THREE.MeshBasicMaterial, atlas = schriftAtlas();
	const versatz = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
	return {
		atlas,
		matt: new S({ vertexColors: true, roughness: 0.82, metalness: 0.04 }),
		metall: new S({ vertexColors: true, roughness: 0.38, metalness: 0.28 }),
		pb: new S({ vertexColors: true, roughness: 0.5, metalness: 0.0 }),
		leucht: new B({ vertexColors: true, side: THREE.DoubleSide }),
		blinkA: new B({ vertexColors: true, side: THREE.DoubleSide }), blinkB: new B({ vertexColors: true, side: THREE.DoubleSide }), blinkC: new B({ vertexColors: true, side: THREE.DoubleSide }),
		glas: new S({ vertexColors: true, transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0.3, depthWrite: false, side: THREE.DoubleSide }),
		boden: new S({ vertexColors: true, map: bildBeton('#6f747b', false), roughness: 0.42, metalness: 0.12 }),
		wand: new S({ vertexColors: true, map: bildBeton('#a9adb3', true), roughness: 0.9, metalness: 0 }),
		farbe: new S({ vertexColors: true, roughness: 0.7, metalness: 0, ...versatz }),
		warn: new S({ vertexColors: true, map: bildWarn(), roughness: 0.7, side: THREE.DoubleSide, ...versatz }),
		lauf: new B({ vertexColors: true, map: bildLauf(), side: THREE.DoubleSide, ...versatz }),
		schild: new B({ vertexColors: true, map: atlas.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...versatz }),
		bild: new B({ vertexColors: true, map: bildSchirme(), side: THREE.DoubleSide }),
		netz: new B({ vertexColors: true, map: bildNetz(), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
		luefter: new B({ map: bildLuefter(), transparent: true, side: THREE.DoubleSide, vertexColors: true }),
		wasser: new S({ color: 0x0a2530, roughness: 0.06, metalness: 0.55, normalMap: bildWellen(), normalScale: new THREE.Vector2(0.5, 0.5), transparent: true, opacity: 0.86, emissive: 0x04303a, emissiveIntensity: 0.5 })
	};
}

// Blickrichtungen für Tafeln: [rechts, hoch]
const AM_BODEN = [[1, 0, 0], [0, 0, -1]], AM_BODEN_N = [[-1, 0, 0], [0, 0, 1]], AM_BODEN_X = [[0, 0, 1], [1, 0, 0]], NACH_Z = [[1, 0, 0], [0, 1, 0]], NACH_MZ = [[-1, 0, 0], [0, 1, 0]], NACH_X = [[0, 0, -1], [0, 1, 0]], NACH_MX = [[0, 0, 1], [0, 1, 0]];
const GLAS = rgb(0x9fd8ff), DUNKEL = 0x25282e, STAHL = 0x3e434b;

// ---------- Hülle: Boden, Decke, Wände, Pilaster, LED-Bänder ----------
function huelle(H) {
	const { s, sperre } = H, B = 0xdfe2e6, D = 0x7c8088;
	s.flach('boden', 0xffffff, 0, -60, -32, -34, -5); s.flach('boden', 0xffffff, 0, -60, 5, -34, 32); s.flach('boden', 0xffffff, 0, -34, -32, 60, 32);
	s.flach('wand', D, 16, -60, -32, 60, 32, -1);
	s.wandZ('wand', B, -32, -60, 60, 0, 16, 1); s.wandZ('wand', B, 32, -60, 60, 0, 16, -1); s.wandX('wand', B, 60, -32, 32, 0, 16, -1);
	s.wandX('wand', B, -60, -32, -4.5, 0, 16, 1); s.wandX('wand', B, -60, 4.5, 32, 0, 16, 1); s.wandX('wand', B, -60, -4.5, 4.5, 5, 16, 1);
	sperre(-61, -33, 61, -32, 16); sperre(-61, 32, 61, 33, 16); sperre(60, -33, 61, 33, 16); sperre(-61, -33, -60, -4.5, 16); sperre(-61, 4.5, -60, 33, 16);
	// dunkler Sockel ringsum
	const SO = 0x24272c;
	s.wandZ('matt', SO, -31.97, -60, 60, 0, 0.5, 1); s.wandZ('matt', SO, 31.97, -60, 60, 0, 0.5, -1); s.wandX('matt', SO, 59.97, -32, 32, 0, 0.5, -1);
	s.wandX('matt', SO, -59.97, -32, -5.3, 0, 0.5, 1); s.wandX('matt', SO, -59.97, 5.3, 32, 0, 0.5, 1);
	// Pilaster mit senkrechtem Lichtstreifen
	for (let x = -48; x <= 48; x += 12) for (const sz of [-1, 1]) {
		if (sz < 0 && x > -34 && x < 10) continue; // dort Galerie und Videowand
		s.box('matt', 0x8d9299, x, 8, sz * 31.72, 1.2, 16, 0.56);
		s.box('leucht', L(x % 24 ? NEON.cyan : NEON.violett, 2.2), x, 8.2, sz * 31.42, 0.14, 13.6, 0.04);
	}
	for (const z of [-28, -2, 11, 24]) { s.box('matt', 0x8d9299, 59.72, 8, z, 0.56, 16, 1.2); s.box('leucht', L(NEON.cyan, 2.2), 59.42, z < -20 ? 4.5 : 8.2, z, 0.04, z < -20 ? 6 : 13.6, 0.14); }
	for (const z of [-26, -16, 16, 26]) { s.box('matt', 0x8d9299, -59.72, 8, z, 0.56, 16, 1.2); s.box('leucht', L(NEON.cyan, 2.2), -59.42, 8.2, z, 0.04, 13.6, 0.14); }
	// umlaufende LED-Bänder: Lauflicht + feine Linie
	s.band('lauf', L(NEON.cyan, 2.4), [-60, 7.5, 31.95], [60, 7.5, 31.95], [0, 0.32, 0], 3);
	s.band('lauf', L(NEON.cyan, 2.4), [59.95, 7.5, 32], [59.95, 7.5, -32], [0, 0.32, 0], 3);
	s.band('lauf', L(NEON.cyan, 2.4), [60, 7.5, -31.95], [8.6, 7.5, -31.95], [0, 0.32, 0], 3);
	s.band('lauf', L(NEON.cyan, 2.4), [-32.6, 7.5, -31.95], [-60, 7.5, -31.95], [0, 0.32, 0], 3);
	s.band('lauf', L(NEON.cyan, 2.4), [-59.95, 7.5, -32], [-59.95, 7.5, -5.6], [0, 0.32, 0], 3);
	s.band('lauf', L(NEON.cyan, 2.4), [-59.95, 7.5, 5.6], [-59.95, 7.5, 32], [0, 0.32, 0], 3);
	s.wandZ('leucht', L(NEON.magenta, 1.8), 31.95, -60, 60, 7.1, 7.18, -1); s.wandX('leucht', L(NEON.magenta, 1.8), 59.95, -32, 32, 7.1, 7.18, -1);
	s.wandZ('leucht', L(NEON.magenta, 1.8), -31.95, 8.6, 60, 7.1, 7.18, 1); s.wandZ('leucht', L(NEON.magenta, 1.8), -31.95, -60, -32.6, 7.1, 7.18, 1);
	// oberes Band knapp unter der Decke
	s.wandZ('leucht', L(NEON.weiss, 1.5), 31.95, -60, 60, 13.9, 14.0, -1); s.wandZ('leucht', L(NEON.weiss, 1.5), -31.95, -60, 60, 13.9, 14.0, 1);
	// Lüfter in den Stirnwänden (Flügel drehen über das Bild)
	for (const [x, z, n] of [[-59.9, -13, 1], [-59.9, 13, 1], [59.9, 6, -1], [59.9, 19, -1]]) {
		s.torus('metall', STAHL, x, 11, z, 1.75, 0.2, 0, PI / 2, 0, 28, 8);
		s.scheibe('matt', 0x0a0b0d, x - n * 0.06, 11, z, 1.7, 0, n * PI / 2);
		s.scheibe('luefter', [1, 1, 1], x + n * 0.05, 11, z, 1.62, 0, n * PI / 2);
		for (const a of [0, PI / 2]) s.box('metall', STAHL, x + n * 0.14, 11, z, 0.06, 0.08, 3.5, a, 0, 0);
		s.torus('leucht', L(NEON.cyan, 2), x + n * 0.1, 11, z, 1.98, 0.04, 0, PI / 2, 0, 40, 6);
	}
	H.anim.push(t => { H.stoffe.luefter.map.rotation = t * 2.2; });
}

// ---------- Kanal / Dock ----------
function dock(H) {
	const { s, sperre, atlas } = H, BW = 0x9aa2ab;
	s.wandZ('wand', BW, -5, -60, -34, -2.5, 0, 1); s.wandZ('wand', BW, 5, -60, -34, -2.5, 0, -1); s.wandX('wand', BW, -34, -5, 5, -2.5, 0, -1);
	s.wandX('wand', BW, -60, -5, -4.5, -2.5, 0, 1); s.wandX('wand', BW, -60, 4.5, 5, -2.5, 0, 1);
	s.flach('wand', 0x4a5057, -2.5, -60, -5, -34, 5);
	// Wasser (eigenes Gitter, Wellen wandern)
	const w = new THREE.Mesh(new THREE.PlaneGeometry(26, 10), H.stoffe.wasser); w.rotation.x = -PI / 2; w.position.set(-47, -1, 0); w.name = 'halle_wasser'; H.gruppe.add(w);
	H.anim.push(t => { H.stoffe.wasser.normalMap.offset.set(t * 0.03, t * 0.017); });
	// Tunnelportal mit Lichtrahmen (Öffnung z −4,5…4,5 bis y = 5 bleibt frei)
	for (const sz of [-1, 1]) {
		s.q('metall', DUNKEL, -60, -2.5, sz * 4.5, -59.2, 6, sz * 5.4);
		s.band('lauf', L(NEON.cyan, 3), [-59.18, -0.9, sz * 4.72], [-59.18, 5.2, sz * 4.72], [0, 0, sz * 0.26], 1.2);
		s.band('lauf', L(NEON.cyan, 3), [-59.9, -0.9, sz * 4.49], [-59.9, 5, sz * 4.49], [0.6, 0, 0], 1.2);
		s.band('warn', 0xffffff, [-59.17, 0, sz * 5.06], [-59.17, 1.6, sz * 5.06], [0, 0, sz * 0.3], 0.5, [1, 0, 0]);
		s.box('blinkA', L(NEON.orange, 3), -59.1, 6.25, sz * 5.0, 0.24, 0.24, 0.24);
	}
	s.q('metall', DUNKEL, -60, 5, -5.4, -59.2, 6, 5.4);
	s.band('lauf', L(NEON.cyan, 3), [-59.18, 5.2, -4.98], [-59.18, 5.2, 4.98], [0, 0.26, 0], 1.2);
	s.band('lauf', L(NEON.cyan, 3), [-59.9, 4.99, -4.5], [-59.9, 4.99, 4.5], [0.6, 0, 0], 1.2);
	s.tafel('schild', atlas.feld('DOCK 01', 96), L(NEON.cyan, 2.4), [-59.9, 7.0, 0], ...NACH_X, 1.1);
	// Kaikanten: Stahlkante, Warnband, Lauflicht zum Wasser, Leitlinie
	for (const sz of [-1, 1]) {
		s.q('metall', STAHL, -60, -0.3, sz * 4.88, -34, 0.012, sz * 5.06);
		s.band('warn', 0xffffff, [-59.2, 0.02, sz * 5.06], [-34, 0.02, sz * 5.06], [0, 0, sz * 0.45], 0.9, [0, 1, 0]);
		s.band('lauf', L(NEON.cyan, 2.6), [-60, -0.24, sz * 4.87], [-34, -0.24, sz * 4.87], [0, 0.13, 0], 1.5);
		s.flach('farbe', 0x474c54, 0.012, -59.2, sz * 5.51, -34, sz * 8);
		s.flach('leucht', L(NEON.cyan, 1.8), 0.03, -59.2, sz * 7.95, -34, sz * 8.05);
		for (const x of [-57, -50.5, -41, -36]) { // Poller
			s.zyl('metall', 0x101113, x, 0.28, sz * 5.75, 0.15, 0.2, 0.56, 12); s.zyl('metall', 0x101113, x, 0.59, sz * 5.75, 0.25, 0.25, 0.09, 12); s.zyl('leucht', L(NEON.cyan, 2.5), x, 0.44, sz * 5.75, 0.185, 0.185, 0.05, 12);
			sperre(x - 0.25, sz * 5.75 - 0.25, x + 0.25, sz * 5.75 + 0.25, 0.65);
		}
		// Leiter ins Wasser
		for (const dx of [-0.25, 0.25]) { s.rohr('metall', 0xd8a312, [-46 + dx, -2.3, sz * 4.84], [-46 + dx, 1.0, sz * 4.84], 0.03); s.rohr('metall', 0xd8a312, [-46 + dx, 1.0, sz * 4.84], [-46 + dx, 1.0, sz * 5.4], 0.03); s.rohr('metall', 0xd8a312, [-46 + dx, 1.0, sz * 5.4], [-46 + dx, 0, sz * 5.4], 0.03); }
		for (let y = -2.2; y < 0; y += 0.3) s.rohr('metall', 0xd8a312, [-46.25, y, sz * 4.84], [-45.75, y, sz * 4.84], 0.02, 6);
		// Fender und Unterwasserleuchten
		for (let x = -44; x <= -36; x += 2) s.zyl('matt', 0x0b0b0c, x, -0.8, sz * 4.8, 0.17, 0.17, 1.3, 10);
		for (let x = -58; x <= -36; x += 4) s.wandZ('leucht', L(NEON.cyan, 3.2), sz * 4.97, x - 0.5, x + 0.5, -1.75, -1.6, -sz);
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
	s.tafel('schild', atlas.feld('DOCK', 96), rgb(0xe8c21a), [-47, 0.02, 9.6], ...AM_BODEN, 1.3);
	H.lichter.push([-47, 4.5, 0, NEON.cyan, 260, 38]);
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
	for (const d of [-1, 1]) { s.box('glas', rgb(0xbfe8ff), x + d * 0.62, 1.38, z + 1.5, 1.2, 2.5, 0.04); s.box('metall', 0x9aa1aa, x + d * 0.03, 1.38, z + 1.5, 0.03, 2.5, 0.05); s.box('metall', DUNKEL, x + d * 1.32, 1.38, z + 1.55, 0.2, 2.6, 0.14); }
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
function sessel(s, x, y, z, ry, leder = 0x3a3534) {
	s.versetzt(x, y, z, ry, () => {
		s.box('matt', leder, 0, 0.48, 0, 0.6, 0.13, 0.58); s.box('matt', leder, 0, 0.95, -0.28, 0.58, 0.82, 0.12, -0.13); s.box('matt', leder, 0, 1.42, -0.34, 0.36, 0.2, 0.1, -0.13);
		for (const d of [-1, 1]) { s.box('metall', 0x8d949d, d * 0.33, 0.68, 0.02, 0.06, 0.05, 0.46); s.box('metall', 0x8d949d, d * 0.33, 0.58, -0.12, 0.05, 0.2, 0.05); }
		s.zyl('metall', 0x8d949d, 0, 0.24, 0, 0.04, 0.04, 0.4, 8); s.box('metall', 0x8d949d, 0, 0.04, 0, 0.62, 0.04, 0.07); s.box('metall', 0x8d949d, 0, 0.04, 0, 0.07, 0.04, 0.62);
	});
}
// Topfpflanze
function pflanze(s, x, y, z, h = 1.6) {
	s.zyl('matt', 0x1b1c1f, x, y + 0.28, z, 0.3, 0.22, 0.56, 12); s.zyl('matt', 0x2b1d14, x, y + 0.56, z, 0.27, 0.27, 0.02, 12);
	s.zyl('matt', 0x3b2a1c, x, y + 0.56 + h * 0.25, z, 0.03, 0.05, h * 0.5, 6);
	for (let i = 0; i < 9; i++) { const a = i * 2.4, n = 0.5 + (i % 3) * 0.22, r = 0.28 + (i % 3) * 0.1;
		s.add('matt', new THREE.SphereGeometry(0.5, 8, 6), i % 2 ? 0x2f7d3a : 0x1f5c2c, new THREE.Matrix4().multiplyMatrices(T(x + Math.cos(a) * r, y + 0.56 + h * (0.45 + i * 0.055), z - Math.sin(a) * r, 0, a, n), T(0, 0, 0, 0, 0, 0, 0.16, h * 0.42, 0.42))); }
}

// ---------- Galerie (y = 5) mit Kommandozentrale, Bar, Lounge; Treppe an der Kante z = −12 ----------
function galerie(H) {
	const { s, sperre, boeden, atlas } = H;
	const oben = (x0, z0, x1, z1, h) => sperre(x0, z0, x1, z1, 5 + h, 5);
	s.q('matt', 0x2a2d32, -32, 4.6, -32, 8, 4.985, -12);
	s.flach('boden', rgb(0xd9b08a, 2.4), 5.0, -32, -32, 8, -12, 1, 4);
	s.flach('wand', 0x565b63, 4.59, -32, -32, 8, -12, -1);
	boeden.push({ x0: -32, z0: -32, x1: 8, z1: -12, y0: 5, y1: 5, achse: 'x' });
	// Lichtkante + Deckenlichtleisten an der Unterseite
	s.band('lauf', L(NEON.cyan, 2.4), [-32, 4.7, -11.96], [8, 4.7, -11.96], [0, 0.16, 0], 2); s.band('lauf', L(NEON.cyan, 2.4), [8.04, 4.7, -12], [8.04, 4.7, -32], [0, 0.16, 0], 2); s.band('lauf', L(NEON.cyan, 2.4), [-32.04, 4.7, -32], [-32.04, 4.7, -12], [0, 0.16, 0], 2);
	for (const z of [-14, -18, -22, -26, -30]) for (let x = -28; x <= 4; x += 8) s.box('leucht', L(NEON.weiss, 2.2), x, 4.57, z, 6, 0.03, 0.2);
	// Stützen
	for (const x of [-31.7, -23.8, -15.9, -8, -0.1, 7.7]) for (const z of [-12.3, -22]) {
		s.box('matt', 0x8d9299, x, 2.3, z, 0.5, 4.6, 0.5); s.box('leucht', L(NEON.cyan, 1.8), x, 4.42, z, 0.54, 0.06, 0.54); s.box('metall', DUNKEL, x, 0.15, z, 0.6, 0.3, 0.6);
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
	s.q('matt', 0x2a2d32, -22, 4.6, -12, -20, 4.985, -9.5); s.flach('boden', rgb(0xd9b08a, 2.4), 5.0, -22, -12, -20, -9.5, 1, 4);
	for (const x of [-21.8, -20.2]) s.box('matt', 0x8d9299, x, 2.3, -9.72, 0.3, 4.6, 0.3);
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
	s.box('glas', rgb(0xbfe8ff), -18, 5.76, -19.5, 7, 0.05, 2.2); s.box('leucht', L(NEON.cyan, 1.4), -18, 5.725, -19.5, 6.4, 0.02, 0.05);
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
	s.flach('farbe', 0x3a4150, 5.012, -30.3, -18.6, -24.4, -14.3); s.flach('farbe', 0x8a6a3a, 5.014, -30.1, -18.4, -24.6, -18.32); s.flach('farbe', 0x8a6a3a, 5.014, -30.1, -14.58, -24.6, -14.5);
	s.q('matt', SF, -30, 5.08, -14.3, -25, 5.42, -13.3); s.q('matt', SF, -30, 5.42, -13.55, -25, 5.98, -13.3);
	for (let i = 0; i < 3; i++) s.q('matt', SK, -29.75 + i * 1.52, 5.42, -14.26, -28.3 + i * 1.52, 5.56, -13.58);
	for (const x of [-30.1, -24.9]) s.q('matt', SF, x - 0.12, 5.08, -14.3, x + 0.12, 5.72, -13.3);
	s.q('matt', SF, -31.4, 5.08, -18.3, -30.4, 5.42, -14.6); s.q('matt', SF, -31.4, 5.42, -18.3, -31.15, 5.98, -14.6);
	for (let i = 0; i < 2; i++) s.q('matt', SK, -31.12, 5.42, -18.1 + i * 1.75, -30.44, 5.56, -16.45 + i * 1.75);
	s.box('glas', rgb(0xbfe8ff), -27.6, 5.42, -16.4, 1.8, 0.04, 1.0); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.box('metall', 0x8d949d, -27.6 + a * 0.82, 5.2, -16.4 + b * 0.42, 0.04, 0.4, 0.04);
	s.rohr('metall', 0x8d949d, [-24.6, 5, -13.5], [-24.6, 6.7, -13.5], 0.02); s.kugel('leucht', L(NEON.warm, 2.2), -24.6, 6.8, -13.5, 0.16); s.zyl('metall', 0x8d949d, -24.6, 5.02, -13.5, 0.18, 0.18, 0.03, 12);
	oben(-30.2, -14.3, -24.8, -13.3, 1.0); oben(-31.4, -18.3, -30.4, -14.6, 1.0); oben(-28.5, -16.9, -26.7, -15.9, 0.45);
	for (const [x, z] of [[-31.2, -12.9], [-23.6, -13.1], [7.2, -12.9], [7.2, -22.6], [3.0, -31.2], [-25.3, -31.2], [-31.2, -24.3]]) { pflanze(s, x, 5, z, 1.5 + zuf() * 0.5); oben(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 1.6); }
	H.lichter.push([-12, 9.5, -22, 0xffe2c0, 300, 36], [-12, 3.6, -22, 0x7fc8ff, 160, 26]);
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
	s.q('matt', 0x6b4a2c, -5, 0.9, -31.7, 6, 0.98, -30.5); for (const x of [-4.8, -1.2, 2.4, 5.8]) s.q('metall', STAHL, x - 0.06, 0, -31.6, x + 0.06, 0.9, -30.6);
	s.q('metall', 0x1a1c20, -5, 0.15, -31.6, 6, 0.2, -30.6); s.q('metall', 0x25282d, -4.9, 1.25, -31.95, 5.9, 2.5, -31.9); s.box('leucht', L(NEON.weiss, 2.2), 0.5, 2.62, -31.6, 10.4, 0.04, 0.12);
	for (let i = 0; i < 22; i++) { const x = -4.5 + i * 0.47, h = 0.2 + zuf() * 0.4; s.box('metall', [0xb5bcc5, 0xc23a1c, 0xd8a312, 0x2b62c9][i % 4], x, 2.2 - h / 2 - (i % 3) * 0.25, -31.87, 0.05 + (i % 2) * 0.07, h, 0.03); }
	s.q('metall', 0xa01818, 4.2, 0.98, -31.5, 5.4, 1.4, -30.9); s.q('metall', 0x1a1c20, 4.15, 1.4, -31.52, 5.45, 1.44, -30.88); // Werkzeugkiste
	s.box('metall', STAHL, -3.8, 1.1, -30.8, 0.3, 0.24, 0.2); s.box('metall', 0x8d949d, -3.8, 1.25, -30.8, 0.12, 0.1, 0.36); // Schraubstock
	s.box('metall', 0x0b0c0e, 1.2, 1.5, -31.5, 1.1, 0.7, 0.05); s.tafel('bild', schirmFeld(1), [1.2, 1.2, 1.2], [1.2, 1.5, -31.47], ...NACH_Z, 0.62, 1.0);
	// Drohne in Arbeit auf der Bank
	s.kugel('metall', 0x2a2d33, -1.5, 1.2, -31.1, 0.24, 1.3, 0.8, 1); s.kugel('blinkC', L(NEON.rot, 2.6), -1.5, 1.22, -30.87, 0.05);
	for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { s.rohr('metall', 0x8d949d, [-1.5, 1.2, -31.1], [-1.5 + a * 0.5, 1.26, -31.1 + b * 0.3], 0.02); s.torus('metall', 0x0b0c0e, -1.5 + a * 0.5, 1.28, -31.1 + b * 0.3, 0.14, 0.015, PI / 2, 0, 0, 14, 5); }
	sperre(-5, -31.7, 6, -30.5, 1.5);
	s.tafel('schild', atlas.feld('WERKSTATT', 72), rgb(0xe8c21a), [0.5, 0.02, -27.6], ...AM_BODEN, 0.7);
	// Robotarm in einer Zelle mit Warnrahmen
	const OR = 0xe2651a, DK = 0x1a1c20;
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
	const m1 = lin(NEON.cyan, 0.9), m2 = lin(0x4dffd0, 0.55);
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
		s.tafel('schild', f, L(NEON.orange, 2.8), [13.78, 3.0, z], ...NACH_MX, 0.5); s.tafel('schild', f, rgb(0xe8c21a), [12.3, 0.02, z], ...AM_BODEN_X, 0.9);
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
	s.q('matt', 0x8d9299, 13.75, 0, -16.3, 14.25, 4.5, -15.7); s.wandZ('leucht', L(NEON.orange, 2), -15.84, 14.3, 60, 4.2, 4.28, 1);
	for (let x = 16.9; x < 26; x += 2.9) s.q('metall', 0x23262b, x - 0.04, 1.2, -16.06, x + 0.04, 3.0, -15.94);
	s.tafel('schild', atlas.feld('SCHIESSSTAND', 96), L(NEON.orange, 2.6), [40, 3.3, -15.83], ...NACH_Z, 0.8);
	s.tafel('schild', atlas.feld('SCHIESSSTAND', 72), rgb(0xe8c21a), [12, 0.02, -14.2], ...AM_BODEN, 0.55);
	sperre(14, -16.15, 60, -15.85, 4.5);
	// Schließfächer im Gang zwischen Stand und Arena
	for (let i = 0; i < 6; i++) { const x = 30.4 + i * 0.9; s.q('metall', i % 2 ? 0x2b3138 : 0x343b44, x - 0.42, 0, -15.85, x + 0.42, 2.0, -15.3); s.box('leucht', L(NEON.gruen, 2), x + 0.3, 1.2, -15.29, 0.04, 0.04, 0.01); }
	sperre(29.9, -15.85, 35.4, -15.3, 2.0);
	// Waffenwand hinter den Schützen
	s.q('metall', 0x59606a, 10, 0.25, -30.6, 10.22, 2.65, -18.4); s.q('metall', DUNKEL, 10, 0, -30.6, 10.3, 0.25, -18.4);
	s.box('leucht', L(NEON.orange, 2.2), 10.23, 2.66, -24.5, 0.04, 0.04, 12.2); s.box('leucht', L(NEON.orange, 2.2), 10.23, 0.3, -24.5, 0.04, 0.04, 12.2);
	for (let r = 0; r < 3; r++) for (let z = -29.6; z < -19; z += [1.75, 1.3, 0.95][r]) { waffe(s, 10.27, 2.15 - r * 0.6, z, r); for (const d of [-0.2, 0.2]) s.box('metall', 0x8d949d, 10.26, 2.07 - r * 0.6, z + d, 0.08, 0.02, 0.03); }
	sperre(10, -30.6, 10.4, -18.4, 2.65);
	H.lichter.push([18, 3.4, -24, 0xffd9a8, 220, 28], [42, 3.5, -24, 0xffd9a8, 200, 34]);
}

// ---------- Paintball-Arena x 14…58, z −12…30 ----------
function arena(H) {
	const { s, pb, sperre, atlas } = H, NF = [0xff2bd6, 0x1fe0ff, 0xb6ff1a, 0xff7a1a, 0xffe81a, 0x9a5cff];
	// Kunstrasen, Linien, Startzonen
	s.flach('farbe', 0x2c5a40, 0.012, 14, -12, 58, 30);
	s.flach('farbe', 0x7a2626, 0.016, 14.6, -11.4, 19.5, 29.4); s.flach('farbe', 0x26468a, 0.016, 52.5, -11.4, 57.4, 29.4);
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
	for (let i = 0; i < 4; i++) { const x = 11.55 + i * 0.3, f = NF[i];
		s.box('metall', 0x15171a, x, 1.55, -9, 0.06, 0.12, 0.5, 0.25); s.rohr('metall', 0x8d949d, [x, 1.52, -8.76], [x, 1.42, -8.48], 0.014, 6); s.kugel('matt', f, x, 1.72, -8.98, 0.1, 0.8, 1, 1.2, 10); s.zyl('metall', 0x8d949d, x, 1.42, -9.24, 0.045, 0.045, 0.24, 8, 1.2); s.box('metall', 0x15171a, x, 1.42, -9.02, 0.05, 0.16, 0.06, 0.3);
		s.kugel('matt', 0x15171a, x, 1.12, -9, 0.13, 1, 1.15, 1.1, 10); s.box('metall', f, x, 1.14, -8.87, 0.2, 0.09, 0.04); }
	sperre(11.3, -9.35, 12.7, -8.65, 2.0);
	H.lichter.push([36, 8, 9, 0xffffff, 320, 42], [22, 6, 20, NEON.magenta, 120, 30]);
}

// ---------- Fahrzeuge (lokal: x = vorn, y = oben, Aufstandsfläche y = 0) ----------
function rad(v, x, y, z, r, b, felge = 0x3a3f46, glut = 0) {
	v.zyl('matt', 0x09090a, x, y, z, r, r, b, 20, PI / 2); v.zyl('metall', felge, x, y, z, r * 0.56, r * 0.56, b + 0.03, 12, PI / 2); v.zyl('matt', 0x09090a, x, y, z, r * 0.2, r * 0.2, b + 0.06, 8, PI / 2);
	if (glut) v.torus('leucht', L(glut, 2), x, y, z + Math.sign(z) * (b / 2 + 0.02), r * 0.6, 0.015, 0, 0, 0, 20, 4);
}
// 1) Sechsrädriger Panzer-Geländewagen in Mattschwarz mit Lichtbalken
function fzKoloss(v) {
	const K = 0x1f2227, K2 = 0x363a41;
	for (const sz of [-1, 1]) {
		for (const x of [-2.05, -0.55, 2.0]) { rad(v, x, 0.62, sz * 1.22, 0.62, 0.5, 0x2c3036, NEON.orange); v.box('matt', K2, x, 1.34, sz * 1.22, 1.5, 0.08, 0.6); for (const d of [-1, 1]) v.box('matt', K2, x + d * 0.84, 1.2, sz * 1.22, 0.36, 0.08, 0.6, 0, 0, -d * 0.9); }
		v.box('matt', K, 0, 1.05, sz * 0.95, 5.9, 0.6, 0.08); v.box('leucht', L(NEON.orange, 2.4), 0, 1.38, sz * 1.0, 5.2, 0.035, 0.02);
		v.box('metall', K2, 0.7, 0.5, sz * 1.02, 1.3, 0.06, 0.34); // Trittbrett
		v.box('glas', rgb(0x4a6a80), 0.3, 2.02, sz * 0.92, 1.9, 0.42, 0.03); v.box('matt', K, 0.3, 2.02, sz * 0.9, 0.08, 0.46, 0.06);
		v.box('leucht', L(NEON.weiss, 3), 3.27, 1.15, sz * 0.62, 0.02, 0.09, 0.5); v.box('leucht', L(NEON.orange, 2.4), 3.27, 0.98, sz * 0.62, 0.02, 0.03, 0.5); v.box('leucht', L(NEON.rot, 2.6), -3.03, 1.2, sz * 0.7, 0.02, 0.3, 0.08);
		v.rohr('metall', K2, [-1.0, 1.7, sz * 0.84], [-1.0, 2.5, sz * 0.84], 0.045); v.rohr('metall', K2, [-2.85, 1.7, sz * 0.84], [-2.85, 2.5, sz * 0.84], 0.045); v.rohr('metall', K2, [-2.85, 2.5, sz * 0.84], [-1.0, 2.5, sz * 0.84], 0.045);
		v.rohr('metall', K2, [3.4, 0.7, sz * 0.5], [3.4, 1.45, sz * 0.5], 0.045); v.rohr('metall', K2, [3.4, 1.45, sz * 0.5], [3.15, 1.5, sz * 0.5], 0.045);
		v.box('metall', K2, 1.25, 2.02, sz * 1.06, 0.1, 0.2, 0.2); // Spiegel
	}
	v.box('matt', K, 0, 1.05, 0, 6.0, 0.7, 1.84); v.box('matt', K, 3.1, 0.95, 0, 0.3, 0.55, 1.9); v.box('matt', K, 2.5, 1.5, 0, 1.4, 0.3, 1.8, 0, 0, -0.1);
	v.box('matt', K, 0.25, 1.86, 0, 2.3, 0.92, 1.8); v.box('glas', rgb(0x4a6a80), 1.62, 1.92, 0, 0.05, 0.8, 1.62, 0, 0, 0.5); v.box('matt', K, 1.45, 2.3, 0, 0.3, 0.06, 1.8);
	v.box('matt', K2, -1.95, 1.52, 0, 2.1, 0.3, 1.8); v.box('matt', K, -3.0, 1.3, 0, 0.1, 0.8, 1.8);
	for (let i = -3; i <= 3; i++) v.box('metall', K2, 3.26, 1.14, i * 0.07, 0.03, 0.26, 0.03); // Grill
	v.rohr('metall', K2, [3.4, 0.7, -0.5], [3.4, 0.7, 0.5], 0.045); v.rohr('metall', K2, [3.4, 1.45, -0.5], [3.4, 1.45, 0.5], 0.045); v.zyl('metall', 0x8d949d, 3.3, 0.62, 0, 0.1, 0.1, 0.5, 10, PI / 2);
	v.rohr('metall', K2, [-1.0, 2.5, -0.84], [-1.0, 2.5, 0.84], 0.045); v.rohr('metall', K2, [-2.85, 2.5, -0.84], [-2.85, 2.5, 0.84], 0.045);
	v.box('metall', K2, 1.05, 2.42, 0, 0.26, 0.16, 1.7); for (let i = 0; i < 6; i++) v.box('leucht', L(NEON.weiss, 3.2), 1.19, 2.42, -0.7 + i * 0.28, 0.02, 0.1, 0.22); // Lichtbalken
	v.zyl('metall', K2, -0.3, 2.42, 0, 0.3, 0.36, 0.2, 14); v.kugel('leucht', L(NEON.cyan, 1.8), -0.3, 2.52, 0, 0.2, 1, 0.7, 1, 12); v.rohr('metall', 0x8d949d, [-0.8, 2.3, 0.7], [-0.95, 3.6, 0.7], 0.012, 5);
	v.zyl('matt', 0x09090a, -3.2, 1.45, 0, 0.55, 0.55, 0.3, 18, 0, 0, PI / 2); v.zyl('metall', 0x2c3036, -3.36, 1.45, 0, 0.3, 0.3, 0.04, 12, 0, 0, PI / 2);
	v.rohr('metall', K2, [1.55, 1.6, -0.98], [1.5, 2.6, -0.98], 0.06); v.box('matt', K2, -1.9, 1.75, 0.3, 0.9, 0.3, 0.6); v.box('metall', 0x3b4a2c, -2.3, 1.78, -0.45, 0.5, 0.36, 0.4);
}
// 2) Schwebemotorrad mit vier Leuchtdüsen
function fzSchweber(v) {
	const R = 0xa8121f, D = 0x15161a;
	v.zyl('glas', GLAS, 0, 0.42, 0, 0.1, 0.34, 0.84, 14); v.zyl('metall', D, 0, 0.03, 0, 0.5, 0.55, 0.06, 20);
	v.kugel('metall', R, 0, 1.12, 0, 0.5, 2.9, 0.52, 0.72, 18); v.kegel('metall', R, 1.75, 1.1, 0, 0.26, 0.9, 4, PI / 4, 0, -PI / 2); v.kugel('metall', D, -0.2, 0.92, 0, 0.42, 2.6, 0.4, 0.6, 14);
	v.box('matt', 0x1a1210, -0.4, 1.4, 0, 0.95, 0.1, 0.36); v.kugel('matt', 0x1a1210, -0.95, 1.46, 0, 0.2, 1, 0.8, 0.9, 10); v.box('glas', rgb(0xffb070), 0.72, 1.6, 0, 0.03, 0.5, 0.56, 0, 0, 0.75);
	v.rohr('metall', 0x8d949d, [0.5, 1.32, 0], [0.52, 1.6, 0], 0.025); v.rohr('metall', 0x8d949d, [0.52, 1.6, -0.42], [0.52, 1.6, 0.42], 0.022); for (const d of [-1, 1]) v.rohr('matt', 0x0b0b0c, [0.52, 1.6, d * 0.3], [0.52, 1.6, d * 0.45], 0.032);
	for (const x of [1.15, -1.3]) for (const sz of [-1, 1]) {
		v.torus('metall', D, x, 0.98, sz * 0.68, 0.42, 0.1, PI / 2, 0, 0, 24, 8); v.zyl('leucht', L(NEON.cyan, 3), x, 0.93, sz * 0.68, 0.33, 0.33, 0.03, 20); v.zyl('metall', 0x8d949d, x, 1.02, sz * 0.68, 0.08, 0.08, 0.14, 10);
		v.box('metall', R, x * 0.82, 1.05, sz * 0.36, 0.3, 0.1, 0.4); v.torus('leucht', L(NEON.cyan, 2.2), x, 1.09, sz * 0.68, 0.43, 0.012, PI / 2, 0, 0, 24, 4);
	}
	for (const sz of [-1, 1]) { v.zyl('metall', D, -1.72, 1.2, sz * 0.2, 0.15, 0.19, 0.6, 12, 0, 0, PI / 2); v.zyl('leucht', L(NEON.orange, 3), -2.03, 1.2, sz * 0.2, 0.12, 0.12, 0.02, 12, 0, 0, PI / 2); v.box('leucht', L(NEON.cyan, 2), 0.3, 1.16, sz * 0.365, 1.5, 0.03, 0.01); v.rohr('metall', 0x8d949d, [-0.1, 0.95, sz * 0.25], [-0.1, 0.88, sz * 0.48], 0.02); }
	v.box('metall', R, -1.55, 1.52, 0, 0.6, 0.34, 0.04, 0, 0, 0.5); v.kugel('leucht', L(NEON.weiss, 3), 2.12, 1.1, 0, 0.06);
}
// 3) Kleiner Senkrechtstarter-Jet mit Schwenkdüsen an den Flügelspitzen
function fzFalke(v) {
	const W = 0x8f98a3, D = 0x1c1f24, A = 0x1a4a9a, y = 1.25;
	v.zyl('metall', W, -0.1, y, 0, 0.52, 0.52, 3.6, 18, 0, 0, PI / 2); v.kegel('metall', W, 2.45, y, 0, 0.52, 1.5, 18, 0, 0, -PI / 2); v.kegel('metall', W, -2.7, y + 0.06, 0, 0.5, 1.6, 18, 0, 0, PI / 2);
	v.kugel('glas', rgb(0x8fd0ff), 1.15, y + 0.36, 0, 0.42, 2.1, 0.75, 0.85, 14); v.box('matt', D, 1.1, y + 0.3, 0, 0.5, 0.3, 0.4); v.rohr('metall', D, [3.2, y, 0], [3.75, y, 0], 0.015, 5);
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
// 4) Zweibeiniger Laufroboter zum Einsteigen
function fzTitan(v) {
	const G = 0xd29a12, D = 0x1b1d21, M = 0x565d66;
	for (const sz of [-1, 1]) {
		const z = sz * 0.85;
		v.box('metall', D, 0.25, 0.14, z, 1.5, 0.28, 0.8); v.box('metall', G, 0.75, 0.3, z, 0.6, 0.2, 0.7, 0, 0, -0.25); for (const d of [-0.25, 0.25]) v.box('metall', M, 1.1, 0.1, z + d, 0.4, 0.2, 0.22); v.box('metall', M, -0.6, 0.12, z, 0.4, 0.22, 0.4);
		v.zyl('metall', M, 0, 0.42, z, 0.24, 0.24, 0.84, 14, PI / 2); // Knöchel
		v.box('metall', G, -0.36, 1.1, z, 0.42, 1.6, 0.52, 0, 0, -0.5); v.box('metall', D, -0.3, 1.1, z, 0.2, 1.3, 0.58, 0, 0, -0.5); // Unterschenkel (nach hinten)
		v.zyl('metall', M, -0.76, 1.8, z, 0.32, 0.32, 0.76, 16, PI / 2); v.zyl('leucht', L(NEON.orange, 2.2), -0.76, 1.8, z + sz * 0.39, 0.16, 0.16, 0.02, 14, PI / 2); // Knie
		v.box('metall', G, -0.18, 2.42, z, 0.56, 1.7, 0.6, 0, 0, 0.75); v.rohr('metall', 0x8d949d, [-0.7, 2.05, z + sz * 0.2], [0.2, 2.75, z + sz * 0.2], 0.04); // Oberschenkel + Kolben
		v.zyl('metall', M, 0.42, 3.02, z, 0.36, 0.36, 0.5, 16, PI / 2);
		for (let i = 0; i < 4; i++) v.box('metall', 0x8d949d, 0.05 + i * 0.02, 0.6 + i * 0.36, z + sz * 0.3, 0.04, 0.04, 0.3); // Trittstufen
		// Arme
		v.zyl('metall', M, 0.5, 4.0, sz * 1.25, 0.28, 0.28, 0.4, 14, PI / 2); v.box('metall', G, 0.75, 3.55, sz * 1.42, 0.34, 1.0, 0.34, 0, 0, 0.5); v.box('metall', D, 1.35, 3.1, sz * 1.42, 0.9, 0.3, 0.3, 0, 0, -0.2);
		if (sz > 0) { for (const d of [-1, 1]) v.box('metall', M, 1.95, 3.0 + d * 0.12, 1.42, 0.5, 0.08, 0.2, 0, 0, d * 0.3); } else { v.zyl('metall', M, 2.0, 3.0, -1.42, 0.12, 0.16, 0.7, 12, 0, 0, PI / 2); v.zyl('leucht', L(NEON.cyan, 2.6), 2.36, 3.0, -1.42, 0.09, 0.09, 0.02, 12, 0, 0, PI / 2); }
		v.box('leucht', L(NEON.weiss, 3), 1.16, 4.52, sz * 0.7, 0.03, 0.12, 0.3); v.box('metall', D, 1.08, 4.52, sz * 0.7, 0.14, 0.2, 0.38);
		v.zyl('metall', M, -1.15, 3.9, sz * 0.5, 0.26, 0.26, 1.2, 12); v.zyl('leucht', L(NEON.orange, 2.4), -1.15, 4.52, sz * 0.5, 0.2, 0.2, 0.03, 12); // Reaktorrohre
	}
	v.box('metall', D, 0.3, 3.05, 0, 0.9, 0.6, 1.3); v.zyl('metall', M, 0.3, 3.4, 0, 0.6, 0.7, 0.2, 18);
	v.box('metall', G, 0.1, 4.05, 0, 2.0, 1.15, 2.1); v.box('metall', D, -0.85, 4.05, 0, 0.5, 1.3, 1.7); v.box('metall', G, 0.9, 3.75, 0, 0.9, 0.5, 1.7, 0, 0, 0.35);
	v.box('glas', rgb(0x8fd0ff), 1.02, 4.3, 0, 0.05, 0.75, 1.5, 0, 0, -0.45); v.box('metall', D, 0.5, 4.66, 0, 1.2, 0.08, 1.9);
	v.box('metall', G, 0.25, 4.3, 1.45, 1.0, 0.06, 0.9, 0.9); v.box('glas', rgb(0x8fd0ff), 0.25, 4.3, 1.42, 0.7, 0.03, 0.6, 0.9); // offene Einstiegsluke
	v.box('matt', 0x1a1210, 0.2, 3.9, 0, 0.5, 0.6, 0.5); v.band('warn', 0xffffff, [-0.6, 3.55, 1.06], [0.8, 3.55, 1.06], [0, 0.2, 0], 0.4); v.band('warn', 0xffffff, [-0.6, 3.55, -1.06], [0.8, 3.55, -1.06], [0, 0.2, 0], 0.4);
	v.rohr('metall', 0x8d949d, [-0.6, 4.7, 0.8], [-0.75, 5.5, 0.8], 0.012, 5); v.kugel('blinkB', L(NEON.rot, 3), -0.75, 5.52, 0.8, 0.04); v.box('leucht', L(NEON.cyan, 2), 1.11, 3.62, 0, 0.02, 0.05, 1.2);
}
// 5) Amphibien-Speedboot auf Trailer
function fzHecht(v) {
	const W = 0xdfe4ea, D = 0x16181c, TR = 0x30353c, y = 1.05;
	// Trailer
	for (const sz of [-1, 1]) { v.box('metall', TR, -0.4, 0.5, sz * 0.75, 4.6, 0.12, 0.1); for (const x of [-1.6, -0.75]) rad(v, x, 0.36, sz * 1.08, 0.36, 0.24, 0x8d949d); v.box('metall', TR, -1.18, 0.74, sz * 1.08, 1.9, 0.05, 0.34); v.box('leucht', L(NEON.rot, 2.6), -2.72, 0.5, sz * 0.75, 0.02, 0.1, 0.2);
		for (const x of [-1.9, 0.3, 1.5]) v.zyl('matt', 0x0b0b0c, x, 0.68, sz * 0.5, 0.08, 0.08, 0.3, 8, PI / 2 - sz * 0.5); }
	for (const x of [-2.6, -1.18, 0.4, 1.8]) v.box('metall', TR, x, 0.5, 0, 0.1, 0.1, 1.6);
	v.box('metall', TR, 2.6, 0.5, 0, 1.7, 0.1, 0.12); v.box('metall', TR, 2.2, 0.5, 0.36, 1.2, 0.08, 0.08, 0, 0.55, 0); v.box('metall', TR, 2.2, 0.5, -0.36, 1.2, 0.08, 0.08, 0, -0.55, 0);
	v.zyl('metall', 0x8d949d, 3.45, 0.5, 0, 0.07, 0.07, 0.14, 10); v.rohr('metall', 0x8d949d, [2.9, 0.5, 0], [2.9, 0.16, 0], 0.03); v.zyl('matt', 0x09090a, 2.9, 0.12, 0, 0.12, 0.12, 0.08, 12, PI / 2); v.rohr('metall', TR, [2.4, 0.55, 0], [2.4, 1.2, 0], 0.04); v.box('metall', 0x8d949d, 2.4, 1.2, 0, 0.2, 0.16, 0.16);
	// Rumpf: untere Halbschale + Deck + Kiel
	v.add('metall', new THREE.SphereGeometry(1, 20, 10, 0, PI * 2, PI / 2, PI / 2), W, T(-0.1, y + 0.25, 0, 0, 0, 0, 2.9, 0.62, 0.95));
	v.add('metall', new THREE.CylinderGeometry(1, 1, 0.05, 28), W, T(-0.1, y + 0.27, 0, 0, 0, 0, 2.9, 1, 0.95));
	v.box('metall', D, -0.1, y - 0.22, 0, 3.6, 0.3, 0.08);
	v.torus('leucht', L(NEON.gruen, 2.4), -0.1, y + 0.3, 0, 1, 0.02, PI / 2, 0, 0, 40, 5, 2.9, 0.95, 1);
	v.box('matt', D, -0.4, y + 0.36, 0, 2.0, 0.14, 1.2); for (const sz of [-1, 1]) { v.box('matt', 0x7a1a1a, 0.0, y + 0.55, sz * 0.32, 0.5, 0.3, 0.44); v.box('matt', 0x7a1a1a, -0.26, y + 0.82, sz * 0.32, 0.12, 0.5, 0.44, 0, 0, 0.15);
		v.box('glas', rgb(0x7fe0c0), 0.75, y + 0.72, sz * 0.38, 0.04, 0.5, 0.78, 0, sz * 0.35, 0.6);
		v.zyl('metall', D, -2.55, y + 0.42, sz * 0.36, 0.22, 0.26, 0.9, 14, 0, 0, PI / 2); v.zyl('leucht', L(NEON.cyan, 3), -3.01, y + 0.42, sz * 0.36, 0.18, 0.18, 0.02, 14, 0, 0, PI / 2); v.torus('metall', 0x8d949d, -3.0, y + 0.42, sz * 0.36, 0.22, 0.03, 0, PI / 2, 0, 16, 5);
		// eingeklappte Räder (Amphibie)
		for (const x of [1.1, -1.5]) { v.rohr('metall', 0x8d949d, [x, y + 0.1, sz * 0.8], [x, y + 0.42, sz * 1.02], 0.04); v.zyl('matt', 0x09090a, x, y + 0.5, sz * 1.04, 0.26, 0.26, 0.16, 16, 0, 0, sz * 0.25); v.zyl('metall', 0x8d949d, x, y + 0.59, sz * 1.06, 0.13, 0.13, 0.02, 10, 0, 0, sz * 0.25); }
		v.rohr('metall', 0x8d949d, [-1.5, y + 0.36, sz * 0.62], [-1.7, y + 1.15, sz * 0.5], 0.03); v.box('leucht', L(NEON.gruen, 2), 1.4, y + 0.14, sz * 0.72, 1.2, 0.03, 0.01, 0, -sz * 0.3, 0);
	}
	v.rohr('metall', 0x8d949d, [-1.7, y + 1.15, -0.5], [-1.7, y + 1.15, 0.5], 0.03); v.box('leucht', L(NEON.weiss, 2.6), -1.7, y + 1.2, 0, 0.06, 0.04, 0.5); v.zyl('metall', D, -1.7, y + 1.3, 0, 0.12, 0.12, 0.05, 12);
	v.box('metall', D, 0.55, y + 0.5, 0, 0.3, 0.26, 1.0); v.tafel('bild', schirmFeld(0), [1.2, 1.2, 1.2], [0.39, y + 0.52, 0], [0, 0, -1], [0, 1, 0], 0.18, 0.5); v.torus('metall', D, 0.36, y + 0.62, 0.32, 0.11, 0.015, 0, PI / 2, 0, 14, 5);
	v.kugel('leucht', L(NEON.weiss, 3), 2.72, y + 0.24, 0, 0.05);
}

// ---------- Showroom: fünf Drehteller mit Fahrzeugen ----------
function showroom(H) {
	const { s, sperre, atlas, gruppe } = H;
	s.flach('farbe', 0x4c5159, 0.012, -32, 10, 8, 31.9);
	s.flach('leucht', L(NEON.cyan, 1.5), 0.03, -32, 9.95, 8, 10.05);
	const liste = [[-26, 26.5, fzKoloss, 'KOLOSS 6×6', NEON.orange, 3.4, 0.92], [-12, 26.5, fzFalke, 'FALKE VTOL', NEON.cyan, 2.6, 0.9], [2, 26.5, fzTitan, 'TITAN LÄUFER', NEON.gelb, 5.9, 1], [-19, 16, fzSchweber, 'SCHWEBER S1', NEON.magenta, 2.6, 1.3], [-5, 16, fzHecht, 'HECHT AMPHIB', NEON.gruen, 2.7, 0.95]];
	liste.forEach(([x, z, bau, name, f, h, gr], i) => {
		const g = teil(H, gruppe, x, 0, z, v => {
			v.zyl('metall', DUNKEL, 0, 0.15, 0, 3.75, 3.85, 0.3, 48); v.zyl('metall', 0x666d77, 0, 0.305, 0, 3.45, 3.45, 0.02, 48);
			v.torus('leucht', L(f, 2.8), 0, 0.3, 0, 3.6, 0.05, PI / 2, 0, 0, 64, 5);
			for (let k = 0; k < 24; k++) { const a = k * PI / 12; v.box('leucht', L(f, 1.5), Math.cos(a) * 3.2, 0.32, Math.sin(a) * 3.2, 0.3, 0.012, 0.05, 0, -a, 0); }
			v.versetzt(0, 0.315, 0, 0, () => bau(v), gr);
		});
		g.name = 'halle_teller_' + i;
		H.anim.push(t => { g.rotation.y = i * 1.3 + t * 0.13 * (i % 2 ? -1 : 1); });
		s.ring('leucht', L(f, 1.8), x, 0.03, z, 3.95, 4.06, 64);
		sperre(x - 3.75, z - 3.75, x + 3.75, z + 3.75, h + 0.3);
		// Info-Stele
		const sx = x + 3.4, sz = z - 3.8, fe = atlas.feld(name, 64);
		s.box('metall', DUNKEL, sx, 0.9, sz, 0.95, 1.8, 0.12); s.box('leucht', L(f, 2.4), sx, 1.82, sz, 0.95, 0.03, 0.13);
		s.tafel('schild', fe, L(f, 2.4), [sx, 1.58, sz - 0.065], ...NACH_MZ, Math.min(0.22, 0.84 / fe.verh)); s.tafel('bild', schirmFeld(i % 4), [1.2, 1.2, 1.2], [sx, 1.0, sz - 0.065], ...NACH_MZ, 0.8, 0.8);
		sperre(sx - 0.5, sz - 0.1, sx + 0.5, sz + 0.1, 1.8);
		// Lichtring über dem Teller
		s.torus('metall', DUNKEL, x, 8.6, z, 2.6, 0.09, PI / 2, 0, 0, 40, 6); s.torus('leucht', L(f, 2), x, 8.5, z, 2.6, 0.025, PI / 2, 0, 0, 40, 4);
		for (let k = 0; k < 8; k++) { const a = k * PI / 4, px = x + Math.cos(a) * 2.6, pz = z + Math.sin(a) * 2.6; s.zyl('metall', DUNKEL, px, 8.42, pz, 0.14, 0.1, 0.24, 10); s.zyl('leucht', L(NEON.weiss, 3), px, 8.29, pz, 0.11, 0.11, 0.02, 10); if (k % 2 === 0) s.rohr('metall', DUNKEL, [px, 8.6, pz], [px, 16, pz], 0.02, 5); }
	});
	for (const x of [-29.5, -22.5, -15.5, -8.5, -1.5, 5.5]) s.wandZ('leucht', L(NEON.weiss, 1.3), 31.9, x - 0.18, x + 0.18, 1, 6.4, -1);
	s.tafel('schild', atlas.feld('SHOWROOM', 110), L(NEON.cyan, 2.6), [-12, 11.6, 31.9], ...NACH_MZ, 1.7);
	s.tafel('schild', atlas.feld('SHOWROOM', 72), rgb(0xdfe6ee), [-12, 0.02, 10.9], ...AM_BODEN_N, 0.6);
	H.lichter.push([-12, 8, 21, 0xffffff, 320, 40]);
}

// ---------- Testparcours in der Hallenmitte (bleibt frei befahrbar) ----------
function parcours(H) {
	const { s, atlas } = H, Y = 0xe8c21a, W = 0xdfe6ee;
	for (const z of [-8, 8]) s.flach('farbe', Y, 0.016, -32, z - 0.08, 8, z + 0.08);
	for (const x of [-32, 8]) s.flach('farbe', Y, 0.016, x - 0.08, -8, x + 0.08, 8);
	for (const z of [-4.6, 4.6]) s.flach('farbe', W, 0.016, -24, z - 0.07, 0, z + 0.07);
	s.ring('farbe', W, 0, 0.016, 0, 4.53, 4.67, 32, -PI / 2, PI); s.ring('farbe', W, -24, 0.016, 0, 4.53, 4.67, 32, PI / 2, PI);
	s.ring('farbe', 0x2a2e34, 0, 0.014, 0, 2.2, 2.3, 32, -PI / 2, PI); s.ring('farbe', 0x2a2e34, -24, 0.014, 0, 2.2, 2.3, 32, PI / 2, PI);
	for (let x = -23.5; x < 0; x += 2) s.flach('leucht', L(NEON.cyan, 1.3), 0.03, x, -0.05, x + 1, 0.05);
	for (const [z, r] of [[-6.3, 1], [6.3, -1]]) for (const x of [-21, -15, -9, -3]) for (const d of [-1, 1]) s.box('farbe', Y, x - r * 0.25, 0.018, z + d * 0.25, 0.8, 0.004, 0.16, 0, r * d * PI / 4, 0);
	for (let i = 0; i < 2; i++) for (let k = 0; k < 8; k++) s.flach('farbe', (i + k) % 2 ? 0x0c0d0f : W, 0.017, -12 + i * 0.35, -7.4 + k * 0.35, -11.65 + i * 0.35, -7.05 + k * 0.35);
	s.tafel('schild', atlas.feld('TESTPARCOURS', 96), rgb(Y), [-12, 0.02, 7.0], ...AM_BODEN, 0.8);
	// Leucht-Pylonen nur am Rand
	const pylon = (x, z) => { s.box('matt', 0x0c0d0f, x, 0.03, z, 0.4, 0.06, 0.4); s.kegel('leucht', L(NEON.orange, 1.7), x, 0.43, z, 0.15, 0.74, 10); s.zyl('leucht', L(NEON.weiss, 2.6), x, 0.5, z, 0.085, 0.105, 0.1, 10); s.kugel('blinkA', L(NEON.orange, 3.2), x, 0.83, z, 0.05, 1, 1, 1, 8); };
	for (let x = -30; x <= 6; x += 6) { pylon(x, -7.6); pylon(x, 7.6); }
	for (const z of [-4, 0, 4]) { pylon(-31.6, z); pylon(7.6, z); }
	// Leitlinien am Boden zu den Zonen
	s.flach('leucht', L(NEON.gruen, 1.5), 0.03, 8.4, -4.56, 13.5, -4.44); s.flach('leucht', L(NEON.gruen, 1.5), 0.03, 10.94, 9, 11.06, 23.5); s.flach('leucht', L(NEON.gruen, 1.5), 0.03, 11, 23.44, 13.5, 23.56);
	s.flach('leucht', L(NEON.orange, 1.5), 0.03, 9.2, -15.6, 9.32, -8.5); s.flach('leucht', L(NEON.weiss, 1.4), 0.03, -30.06, -22.9, -29.94, -8.5);
	s.tafel('schild', atlas.feld('ARENA', 72), L(NEON.gruen, 1.5), [11.2, 0.02, -3.2], ...AM_BODEN_X, 0.5);
	H.lichter.push([-12, 9.5, 0, 0xffffff, 300, 40]);
}

// ---------- Lager (Südwest-Ecke): Container, Kisten, Tanks, Aggregat, Transportroboter ----------
function lager(H) {
	const { s, sperre, atlas } = H;
	const cont = (x, y, z, f) => { s.box('metall', f, x, y + 1.3, z, 6, 2.6, 2.44); for (let i = -2.8; i <= 2.81; i += 0.35) s.box('metall', f, x + i, y + 1.3, z + 1.23, 0.1, 2.3, 0.05);
		for (const d of [-1, 1]) s.box('metall', 0x15171a, x + d * 2.96, y + 1.3, z + 1.2, 0.12, 2.6, 0.12); s.box('metall', 0x15171a, x, y + 2.56, z + 1.2, 6, 0.1, 0.12); s.box('metall', 0x15171a, x, y + 0.05, z + 1.2, 6, 0.1, 0.12); };
	cont(-55, 0, -30.4, 0x1f4a52); cont(-55, 2.6, -30.4, 0x8a3a14); cont(-48.6, 0, -30.4, 0x30353c); cont(-42.2, 0, -30.4, 0x1f4a52);
	s.tafel('schild', atlas.feld('HZ-07', 72), rgb(0xdfe6ee), [-55, 4.2, -29.12], ...NACH_Z, 0.6); s.tafel('schild', atlas.feld('HZ-12', 72), rgb(0xdfe6ee), [-48.6, 1.6, -29.12], ...NACH_Z, 0.6);
	sperre(-58, -31.62, -52, -29.1, 5.2); sperre(-51.6, -31.62, -39.2, -29.1, 2.6);
	const kiste = (x, y, z, g, f) => { s.box('matt', f, x, y + g / 2, z, g, g, g); for (const d of [-1, 1]) { s.box('metall', 0x15171a, x, y + g / 2 + d * (g / 2 - 0.04), z + g / 2, g + 0.02, 0.08, 0.03); s.box('metall', 0x15171a, x + d * (g / 2 - 0.04), y + g / 2, z + g / 2, 0.08, g, 0.03); } s.box('leucht', L(NEON.orange, 1.6), x, y + g / 2, z + g / 2 + 0.01, g * 0.3, g * 0.12, 0.01); };
	kiste(-57.8, 0, -26.4, 1.4, 0x3c4148); kiste(-57.8, 1.4, -26.4, 1.2, 0x52482e); kiste(-56.2, 0, -26.5, 1.2, 0x52482e); kiste(-54.8, 0, -26.3, 1.4, 0x3c4148); kiste(-54.8, 1.4, -26.3, 1.0, 0x3c4148); kiste(-53.2, 0, -26.6, 1.0, 0x52482e);
	sperre(-58.6, -27.2, -52.6, -25.6, 2.6);
	// liegender Tank mit Leitungen und stehender Tank
	s.zyl('metall', 0xaeb5be, -57.4, 1.75, -19, 1.25, 1.25, 5, 22, PI / 2); for (const d of [-1, 1]) { s.kugel('metall', 0xaeb5be, -57.4, 1.75, -19 + d * 2.5, 1.25, 1, 1, 0.4, 18); s.box('metall', DUNKEL, -57.4, 0.4, -19 + d * 1.6, 2.2, 0.8, 0.4); s.torus('metall', 0x6b727b, -57.4, 1.75, -19 + d * 1.2, 1.26, 0.04, 0, 0, 0, 28, 5); }
	s.band('warn', 0xffffff, [-56.14, 1.5, -20.5], [-56.14, 1.5, -17.5], [0, 0.5, 0], 0.6); s.rohr('metall', 0x8d949d, [-57.4, 3.0, -19], [-57.4, 4.4, -19], 0.09); s.rohr('metall', 0x8d949d, [-57.4, 4.4, -19], [-59.7, 4.4, -19], 0.09); s.rohr('metall', 0x8d949d, [-59.7, 4.4, -19], [-59.7, 15, -19], 0.09);
	s.torus('metall', 0xb01818, -57.4, 3.6, -18.8, 0.18, 0.025, 0, 0, 0, 14, 5); s.box('leucht', L(NEON.gruen, 2.4), -56.13, 2.3, -19, 0.02, 0.12, 0.4);
	s.zyl('metall', 0xaeb5be, -57.6, 2.6, -11.4, 1.2, 1.2, 4.4, 22); s.kugel('metall', 0xaeb5be, -57.6, 4.8, -11.4, 1.2, 1, 0.45, 1, 18); s.zyl('metall', DUNKEL, -57.6, 0.2, -11.4, 1.3, 1.3, 0.4, 22); for (const y of [1.4, 3.6]) s.torus('metall', 0x6b727b, -57.6, y, -11.4, 1.21, 0.04, PI / 2, 0, 0, 28, 5);
	s.rohr('metall', 0x8d949d, [-57.6, 5.3, -11.4], [-57.6, 6.2, -11.4], 0.09); s.rohr('metall', 0x8d949d, [-57.6, 6.2, -11.4], [-59.7, 6.2, -11.4], 0.09); s.box('blinkC', L(NEON.cyan, 2.6), -56.38, 2.2, -11.4, 0.02, 0.6, 0.1);
	sperre(-58.7, -21.9, -56.1, -16.1, 3.0); sperre(-58.9, -12.7, -56.3, -10.1, 5.3);
	// Aggregat
	s.q('metall', 0x2c4a3c, -59.6, 0, -15.6, -57.6, 2.0, -13.4); s.q('metall', DUNKEL, -59.6, 2.0, -15.6, -57.6, 2.12, -13.4); for (let i = 0; i < 7; i++) s.box('matt', 0x0b0c0e, -57.59, 0.5 + i * 0.16, -14.9, 0.02, 0.07, 1.0);
	for (let i = 0; i < 5; i++) s.box(['blinkA', 'blinkB', 'blinkC', 'leucht', 'blinkB'][i], L(i % 2 ? NEON.gruen : NEON.orange, 2.6), -57.58, 1.75, -14.05 + i * 0.12, 0.02, 0.05, 0.05);
	sperre(-59.6, -15.6, -57.6, -13.4, 2.12);
	// Transportroboter
	const agv = (x, z, ry, last) => { s.versetzt(x, 0, z, ry, () => { s.box('metall', 0x2b2f35, 0, 0.2, 0, 1.5, 0.26, 0.95); s.box('leucht', L(NEON.cyan, 2.4), 0, 0.14, 0.48, 1.3, 0.04, 0.01); s.box('leucht', L(NEON.cyan, 2.4), 0, 0.14, -0.48, 1.3, 0.04, 0.01); s.zyl('metall', DUNKEL, 0.55, 0.4, 0, 0.1, 0.12, 0.14, 10); s.box('blinkA', L(NEON.orange, 3), 0.55, 0.49, 0, 0.06, 0.04, 0.06);
		for (const a of [-0.5, 0.5]) for (const b of [-0.4, 0.4]) s.zyl('matt', 0x09090a, a, 0.09, b, 0.09, 0.09, 0.08, 10, PI / 2); if (last) kiste(-0.1, 0.33, -0.45, 0.9, 0x52482e); }); sperre(x - 0.8, z - 0.8, x + 0.8, z + 0.8, last ? 1.3 : 0.5); };
	agv(-45, -15, 0.4, true); agv(-39.5, -23, -1.2, false);
	for (const [x, z] of [[-45, -15], [-39.5, -23]]) s.ring('farbe', 0xe8c21a, x, 0.016, z, 1.25, 1.33, 32);
	s.tafel('schild', atlas.feld('LAGER', 96), rgb(0xe8c21a), [-47, 0.02, -9.6], ...AM_BODEN, 1.3);
	H.lichter.push([-48, 6, -20, 0xffb060, 180, 34]);
}

// ---------- Plasma-Säule und Vitrinen (Nordwest-Ecke) ----------
function plasma(H) {
	const { s, sperre, atlas, gruppe } = H, x = -47, z = 21, CU = 0xb8692a;
	s.zyl('metall', DUNKEL, x, 0.08, z, 3.1, 3.2, 0.16, 40); s.torus('leucht', L(NEON.violett, 2.6), x, 0.16, z, 3.0, 0.03, PI / 2, 0, 0, 56, 5);
	s.zyl('metall', STAHL, x, 0.85, z, 1.25, 1.5, 1.4, 24); for (let i = 0; i < 5; i++) s.torus('metall', CU, x, 0.4 + i * 0.24, z, 1.48 - i * 0.045, 0.07, PI / 2, 0, 0, 32, 6);
	s.zyl('metall', DUNKEL, x, 1.6, z, 1.0, 1.25, 0.14, 24); s.zyl('glas', rgb(0xc8b0ff), x, 5.65, z, 0.9, 0.9, 8, 28, 0, 0, 0, true);
	s.zyl('metall', DUNKEL, x, 9.75, z, 1.1, 1.0, 0.3, 24); s.torus('metall', 0xb9c0c9, x, 10.25, z, 1.5, 0.42, PI / 2, 0, 0, 36, 12); s.zyl('metall', STAHL, x, 10.2, z, 1.1, 1.1, 0.5, 24); s.kugel('metall', 0xb9c0c9, x, 10.75, z, 0.5, 1, 0.6, 1, 14);
	for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, px = x + Math.cos(a) * 2.5, pz = z + Math.sin(a) * 2.5;
		s.zyl('metall', STAHL, px, 1.6, pz, 0.12, 0.18, 3.2, 12); for (const y of [1.2, 2.0, 2.8]) s.torus('leucht', L(NEON.violett, 2.4), px, y, pz, 0.24, 0.025, PI / 2, 0, 0, 18, 5); s.kugel('metall', 0xb9c0c9, px, 3.35, pz, 0.22);
		s.rohr('matt', 0x0b0b0c, [px, 0.2, pz], [x + Math.cos(a) * 1.4, 0.2, z + Math.sin(a) * 1.4], 0.05, 6); }
	sperre(x - 3.2, z - 3.2, x + 3.2, z + 3.2, 11);
	const pt = bildPlasma(), mk = (tex, f) => new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(...f), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
	const t2 = pt.clone(); t2.needsUpdate = true; pt.repeat.set(2, 2); t2.repeat.set(1, 1.5);
	const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 8, 24, 1, true), mk(pt, [1.5, 1.2, 2.6])), p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 8, 20, 1, true), mk(t2, [2.2, 1.8, 3]));
	const kern = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
	for (const m of [p1, p2, kern]) { m.position.set(x, 5.65, z); gruppe.add(m); }
	H.anim.push(t => { pt.offset.set(t * 0.21, -t * 0.9); t2.offset.set(-t * 0.33, t * 1.4); const k = 2.4 + Math.sin(t * 23) * 0.5 + Math.sin(t * 7.3) * 0.6; kern.material.color.setRGB(k * 0.8, k * 0.6, k); });
	s.tafel('schild', atlas.feld('PLASMA-LABOR', 96), rgb(0xb89cff), [x, 0.02, z - 4.6], ...AM_BODEN_N, 0.9);
	// Glas-Vitrinen an der Wand z = 32
	[-57.2, -54.2, -51.2, -45, -42, -39].forEach((vx, i) => {
		s.q('metall', DUNKEL, vx - 1.1, 0, 30.3, vx + 1.1, 0.5, 31.6); s.q('glas', GLAS, vx - 1.05, 0.5, 30.35, vx + 1.05, 2.9, 31.55); s.q('metall', DUNKEL, vx - 1.1, 2.9, 30.3, vx + 1.1, 3.05, 31.6);
		s.box('leucht', L(NEON.warm, 2.2), vx, 2.89, 30.95, 1.8, 0.02, 0.9); s.box('leucht', L(NEON.cyan, 2), vx, 0.5, 30.29, 2.2, 0.03, 0.02); s.zyl('metall', STAHL, vx, 0.6, 30.95, 0.4, 0.45, 0.2, 16);
		if (i % 3 === 0) { // Rüstung
			s.rohr('metall', 0x8d949d, [vx, 0.7, 30.95], [vx, 1.4, 30.95], 0.03); s.box('metall', 0x2b3038, vx, 1.75, 30.95, 0.56, 0.7, 0.32); s.box('metall', 0x3d4450, vx, 1.9, 30.78, 0.4, 0.3, 0.06); s.box('leucht', L(NEON.cyan, 2.4), vx, 1.9, 30.74, 0.1, 0.1, 0.02);
			for (const d of [-1, 1]) { s.kugel('metall', 0x3d4450, vx + d * 0.36, 2.02, 30.95, 0.17); s.box('metall', 0x2b3038, vx + d * 0.4, 1.6, 30.95, 0.14, 0.6, 0.16); }
			s.kugel('metall', 0x2b3038, vx, 2.38, 30.95, 0.2, 1, 1.15, 1.05); s.box('leucht', L(NEON.cyan, 2.6), vx, 2.4, 30.75, 0.26, 0.05, 0.02);
		} else if (i % 3 === 1) { // schwebender Kristall
			s.kegel('leucht', L(NEON.gruen, 1.5), vx, 1.9, 30.95, 0.26, 0.6, 5); s.kegel('leucht', L(NEON.gruen, 1.2), vx, 1.3, 30.95, 0.26, 0.6, 5, PI); s.torus('metall', 0x8d949d, vx, 1.6, 30.95, 0.42, 0.015, PI / 2, 0, 0, 24, 4); s.torus('metall', 0x8d949d, vx, 1.6, 30.95, 0.5, 0.015, 0.5, 0, 0, 24, 4);
		} else { // Aufklärungsdrohne
			s.rohr('metall', 0x8d949d, [vx, 0.7, 30.95], [vx, 1.5, 30.95], 0.02); s.kugel('metall', 0x1c1f24, vx, 1.7, 30.95, 0.26, 1.2, 0.7, 1.2); s.kugel('blinkC', L(NEON.rot, 2.8), vx, 1.68, 30.66, 0.06);
			for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { s.rohr('metall', 0x8d949d, [vx, 1.72, 30.95], [vx + a * 0.55, 1.8, 30.95 + b * 0.36], 0.02); s.torus('metall', 0x1c1f24, vx + a * 0.55, 1.82, 30.95 + b * 0.36, 0.17, 0.018, PI / 2, 0, 0, 16, 5); }
		}
		sperre(vx - 1.15, 30.25, vx + 1.15, 31.75, 3.05);
	});
	H.lichter.push([-47, 6, 21, NEON.violett, 260, 36]);
}

// ---------- Decke: Unterzüge, Lichtfelder, Lüftungsrohre, Kranbahn mit fahrendem Brückenkran ----------
function decke(H) {
	const { s, gruppe, atlas } = H, GE = 0xd29a12;
	for (let x = -54; x <= 54; x += 12) s.box('matt', 0x7d828a, x, 15.4, 0, 0.9, 1.2, 64);
	for (let x = -48; x <= 48; x += 12) for (const z of [-24, -8, 8, 24]) { s.box('metall', DUNKEL, x, 15.42, z, 0.7, 0.14, 5.4); s.box('leucht', L(NEON.weiss, 2.6), x, 15.34, z, 0.5, 0.02, 5.2); for (const d of [-2.2, 2.2]) s.rohr('metall', DUNKEL, [x, 15.5, z + d], [x, 16, z + d], 0.015, 5); }
	for (const z of [-20, 20]) {
		s.zyl('metall', 0x9ba2ab, 0, 15.1, z, 0.5, 0.5, 118, 16, 0, 0, PI / 2);
		for (let x = -57; x <= 57; x += 6) s.torus('metall', 0x6b727b, x, 15.1, z, 0.52, 0.035, 0, PI / 2, 0, 18, 5);
		for (let x = -48; x <= 48; x += 12) { s.zyl('metall', 0x9ba2ab, x + 3, 14.5, z, 0.34, 0.3, 0.5, 14); s.zyl('matt', 0x0b0c0e, x + 3, 14.24, z, 0.3, 0.3, 0.02, 14); s.torus('leucht', L(NEON.cyan, 1.6), x + 3, 14.25, z, 0.36, 0.02, PI / 2, 0, 0, 20, 4); }
	}
	// Kranbahn über der Hallenmitte (z = ±9)
	for (const z of [-9, 9]) { s.q('metall', STAHL, -56, 12.9, z - 0.18, 56, 13.3, z + 0.18); s.q('metall', GE, -56, 13.3, z - 0.08, 56, 13.36, z + 0.08); for (let x = -54; x <= 54; x += 12) s.box('metall', STAHL, x, 14.1, z, 0.28, 1.5, 0.28); }
	const kran = teil(H, gruppe, 0, 0, 0, v => {
		for (const d of [-0.9, 0.9]) { v.box('metall', GE, d, 13.85, 0, 0.42, 0.7, 19.2); v.box('leucht', L(NEON.orange, 2.2), d, 13.49, 0, 0.06, 0.02, 18); v.band('warn', 0xffffff, [d * 1.24, 13.55, -8], [d * 1.24, 13.55, 8], [0, 0.5, 0], 0.8); v.q('metall', STAHL, d - 0.1, 14.2, -9, d + 0.1, 14.26, 9); }
		for (const z of [-9, 9]) { v.box('metall', DUNKEL, 0, 13.62, z, 3.0, 0.5, 0.7); for (const d of [-1.2, 1.2]) v.zyl('metall', 0x8d949d, d, 13.44, z, 0.14, 0.14, 0.3, 12, PI / 2); v.box('blinkA', L(NEON.orange, 3.2), 1.56, 13.62, z, 0.08, 0.2, 0.2); v.box('blinkA', L(NEON.orange, 3.2), -1.56, 13.62, z, 0.08, 0.2, 0.2); }
		v.tafel('schild', atlas.feld('HZ · 20 t', 72), rgb(0x15171a), [1.125, 13.9, 0], ...NACH_X, 0.42); v.tafel('schild', atlas.feld('HZ · 20 t', 72), rgb(0x15171a), [-1.125, 13.9, 0], ...NACH_MX, 0.42);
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
	H.lichter.push([52, 10, -14, NEON.cyan, 160, 30]);
}

// ---------- Videowand der Kommandozentrale (Bild wird fünfmal je Sekunde neu gemalt) ----------
function videowand(H) {
	const B = 1024, HH = 276, [basis, b] = leinwand(B, HH), [c, g] = leinwand(B, HH);
	const hg = b.createLinearGradient(0, 0, 0, HH); hg.addColorStop(0, '#03101a'); hg.addColorStop(1, '#010509'); b.fillStyle = hg; b.fillRect(0, 0, B, HH);
	b.strokeStyle = 'rgba(40,150,190,0.16)'; b.lineWidth = 1; for (let x = 170; x <= 850; x += 34) { b.beginPath(); b.moveTo(x, 34); b.lineTo(x, 262); b.stroke(); } for (let y = 34; y <= 262; y += 28.5) { b.beginPath(); b.moveTo(170, y); b.lineTo(850, y); b.stroke(); }
	// Punktkarte (erfundene Landmassen)
	const orte = [];
	for (let gy = 0; gy < 38; gy++) for (let gx = 0; gx < 112; gx++) {
		const v = Math.sin(gx * 0.21 + 1) * Math.cos(gy * 0.33) + Math.sin(gx * 0.07 + gy * 0.11) * 1.2 + Math.sin(gy * 0.5 + gx * 0.13) * 0.5 + Math.sin(gx * 0.9) * Math.sin(gy * 0.8) * 0.25;
		if (v > 0.62) { const x = 176 + gx * 6, y = 40 + gy * 5.8; b.fillStyle = v > 1.5 ? 'rgba(90,230,255,0.95)' : 'rgba(40,150,190,0.8)'; b.fillRect(x, y, 3, 3); if (zuf() < 0.02 && orte.length < 16) orte.push([x, y, zuf() * 6]); }
	}
	b.fillStyle = '#1fe0ff'; b.font = 'bold 17px Arial'; b.fillText('HZ UNTERGRUND · LAGEZENTRUM', 14, 22); b.fillRect(0, 28, B, 2);
	b.strokeStyle = 'rgba(31,224,255,0.6)'; b.strokeRect(8, 38, 152, 228); b.strokeRect(862, 38, 154, 104); b.strokeRect(862, 150, 154, 116);
	b.font = 'bold 11px Arial'; b.fillStyle = '#7fbfd8'; ['DOCK', 'AUFZUG', 'ARENA', 'STAND', 'SERVER', 'PLASMA', 'KRAN', 'LUFT', 'STROM', 'NETZ'].forEach((t, i) => b.fillText(t, 16, 58 + i * 21));
	b.fillText('ENERGIE', 868, 52); b.fillText('AUSLASTUNG', 868, 164);
	const tex = textur(c); tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
	const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 7), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.5, 1.5, 1.5) })); m.position.set(-11, 9.85, -31.69); m.name = 'halle_videowand'; H.gruppe.add(m);
	let naechst = -1;
	const male = t => {
		g.drawImage(basis, 0, 0);
		g.lineWidth = 1.5; orte.forEach(([x, y, p], i) => { const r = ((t * 0.8 + p) % 2) * 9, o = orte[(i + 5) % orte.length];
			g.strokeStyle = `rgba(255,60,200,${1 - r / 18})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fillStyle = i % 3 ? '#ff2bd6' : '#ffd21a'; g.fillRect(x - 2, y - 2, 5, 5);
			if (i % 2 === 0) { g.strokeStyle = 'rgba(255,210,26,0.5)'; g.setLineDash([6, 6]); g.lineDashOffset = -t * 14; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + o[0]) / 2, Math.min(y, o[1]) - 30, o[0], o[1]); g.stroke(); g.setLineDash([]); } });
		const sx = 170 + (t * 60) % 680; const sg = g.createLinearGradient(sx - 40, 0, sx, 0); sg.addColorStop(0, 'rgba(31,224,255,0)'); sg.addColorStop(1, 'rgba(31,224,255,0.28)'); g.fillStyle = sg; g.fillRect(sx - 40, 34, 40, 228);
		g.font = 'bold 11px Arial'; for (let i = 0; i < 10; i++) { const v = Math.floor(Math.sin(t * 0.7 + i * 1.7) * 480 + 500); g.fillStyle = v > 900 ? '#ff7a1a' : '#4dff7a'; g.fillText(String(v).padStart(4, '0'), 86, 58 + i * 21); g.fillRect(122, 50 + i * 21, v / 32, 6); }
		g.strokeStyle = '#4dff7a'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 36; i++) { const y = 100 + Math.sin(t * 1.4 + i * 0.5) * 18 + Math.sin(t * 0.6 + i * 1.3) * 10; i ? g.lineTo(868 + i * 4, y) : g.moveTo(868, y); } g.stroke();
		for (let i = 0; i < 9; i++) { const h = 20 + (Math.sin(t * 0.9 + i * 2.1) * 0.5 + 0.5) * 68; g.fillStyle = h > 70 ? '#ff2bd6' : '#1fe0ff'; g.fillRect(870 + i * 16, 260 - h, 11, h); }
		g.fillStyle = '#dfeeff'; g.font = 'bold 15px Arial'; const sek = Math.floor(t); g.fillText('T+ ' + String(Math.floor(sek / 60) % 100).padStart(2, '0') + ':' + String(sek % 60).padStart(2, '0'), 930, 22);
		tex.needsUpdate = true;
	};
	male(0);
	H.anim.push(t => { if (t >= naechst || t < naechst - 1) { naechst = t + 0.2; male(t); } });
}

// ---------- Zusammenbau ----------
export function baueHalle() {
	saat = 7;
	const gruppe = new THREE.Group(); gruppe.name = 'halle';
	const stoffe = baueStoffe(), s = new Sammler(), pb = new Sammler(), kollision = [], boeden = [], lichter = [], anim = [];
	// Sperrfläche [x0, z0, x1, z1, oben] bzw. mit Unterkante als 6. Wert [x0, z0, x1, z1, oben, unten] (Möbel auf der Galerie)
	const sperre = (x0, z0, x1, z1, oben, unten) => { const e = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), oben]; if (unten !== undefined) e.push(unten); kollision.push(e); };
	const H = { gruppe, stoffe, s, pb, sperre, boeden, lichter, anim, atlas: stoffe.atlas };
	huelle(H); dock(H); aufzug(H); galerie(H); unterGalerie(H); hologramm(H); schiessstand(H); arena(H); showroom(H); parcours(H); lager(H); plasma(H); decke(H); hzZeichen(H); videowand(H);
	const n = s.baue(gruppe, stoffe), pbNetz = pb.baue(gruppe, stoffe).pb; pbNetz.name = 'halle_paintball';
	n.schild.renderOrder = 2; n.glas.renderOrder = 3; n.netz.renderOrder = 4;
	// Blinken und Lauflichter
	anim.push(t => {
		stoffe.blinkA.color.setScalar(Math.sin(t * 6.3) > 0 ? 1 : 0.08); stoffe.blinkB.color.setScalar(0.35 + 0.65 * Math.abs(Math.sin(t * 2.1 + Math.sin(t * 13) * 0.6))); stoffe.blinkC.color.setScalar((t * 1.7) % 1 < 0.35 ? 1 : 0.12);
		stoffe.lauf.map.offset.x = -t * 0.7;
	});
	gruppe.traverse(o => { if (o.isMesh || o.isLine) { o.castShadow = false; o.receiveShadow = false; } });
	return {
		gruppe, kollision, boeden, lichter,
		paintball: [pbNetz],
		ziele: [n.boden, n.wand, n.matt, n.metall, n.farbe, pbNetz],
		update(t, dt) { for (const f of anim) f(t, dt); }
	};
}
