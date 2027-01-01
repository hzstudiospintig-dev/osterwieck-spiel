// Wernigerode (30.12.2026): gemalte Oberflächen der Wahrzeichen und Plätze – alles im Code (CanvasTexture), keine Fotos.
// Farben nach Street-View-Ansichten (nur angesehen): Fachwerk schwarzbraun/rotbraun mit hellem Gefach, Schiefer an Rathaus und Westerntor,
// Bruchstein grau-braun (Westerntor, Sockel), ocker-beiger Bruchstein am Schlossberg, graues Kopfsteinpflaster.
// Aufbau wie brocken_stoffe.js: ein Stoff je Oberfläche, Bildstellen in Weltmetern (userData.mass = Meter je Wiederholung), Eckfarben färben ein.
import * as THREE from 'three';
import { zufall } from './hoefe/bau.js';

function korn(x, b, h, st, r) { const d = x.getImageData(0, 0, b, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const k = (r() - 0.5) * st; p[i] += k; p[i + 1] += k; p[i + 2] += k; } x.putImageData(d, 0, 0); }
function flecken(x, b, h, n, farbe, r, r0 = 8, r1 = 30) {
	for (let i = 0; i < n; i++) { const px = r() * b, py = r() * h, rr = r0 + r() * (r1 - r0); for (const ox of [-b, 0, b]) for (const oy of [-h, 0, h]) { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rr); g.addColorStop(0, farbe); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px + ox - rr, py + oy - rr, rr * 2, rr * 2); } }
}
const hex = (c, k = 1) => { const n = parseInt(c.slice(1), 16); return `rgb(${Math.min(255, (n >> 16 & 255) * k) | 0},${Math.min(255, (n >> 8 & 255) * k) | 0},${Math.min(255, (n & 255) * k) | 0})`; };

// Fachwerkfeld 4 m × 3 m: Ständer alle Meter, Schwelle, Brüstungsriegel, Rähm, Streben in den Feldern; Gefach fast weiß (Eckfarbe tönt es), Holz dunkel
function fachwerk(holz, strebe = 1, ziegel = false) {
	return { g: 512, h: 384, mass: [4, 3], rau: 0.92, male(x, w, r, h) {
		const m = w / 4; x.fillStyle = '#f4f0e6'; x.fillRect(0, 0, w, h);
		if (ziegel) { x.fillStyle = '#b9805f'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { for (let u = (y / 8 % 2) * 12; u < w; u += 24) { x.fillStyle = `rgb(${150 + r() * 40 | 0},${84 + r() * 20 | 0},${62 + r() * 14 | 0})`; x.fillRect(u, y, 22, 7); } } }
		flecken(x, w, h, 18, 'rgba(110,98,78,0.12)', r, 14, 50);
		for (let i = 0; i < 700; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,250,0.35)' : 'rgba(80,68,50,0.14)'; x.fillRect(r() * w, r() * h, 1.4, 1.4); }
		const bal = (x0, y0, bw, bh) => { x.fillStyle = holz; x.fillRect(x0, y0, bw, bh); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(x0 + bw - 2, y0, 2, bh); x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(x0, y0, 2, bh); for (let k = 0; k < 4; k++) { x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(x0 + r() * bw, y0 + r() * bh, 1, 6 + r() * 14); } };
		const sw = 0.2 * m, st = 0.12 * m;
		for (let i = 0; i <= 4; i++) bal(i * m - st / 2 + (i === 4 ? -st / 2 : i === 0 ? st / 2 : 0), 0, st, h);
		bal(0, h - 0.2 * m, w, 0.2 * m);                 // Schwelle (unten)
		bal(0, 0, w, 0.18 * m);                            // Rähm (oben)
		bal(0, h * 0.43, w, 0.09 * m);                     // Brüstungsriegel
		if (strebe) for (let i = 0; i < 4; i++) {          // Streben in den Brüstungsfeldern (unten) und Kopfstreben
			x.strokeStyle = holz; x.lineWidth = 0.085 * m; x.lineCap = 'butt';
			x.beginPath(); x.moveTo(i * m + 0.1 * m, h - 0.26 * m); x.lineTo((i + 1) * m - 0.1 * m, h * 0.55); x.stroke();
			if (strebe > 1) { x.beginPath(); x.moveTo((i + 1) * m - 0.1 * m, h - 0.26 * m); x.lineTo(i * m + 0.1 * m, h * 0.55); x.stroke(); }
			x.beginPath(); x.moveTo(i * m + 0.12 * m, h * 0.42); x.lineTo(i * m + 0.4 * m, 0.24 * m); x.stroke();
		}
		korn(x, w, h, 10, r);
	} };
}
export const BILDER = {
	fach0: fachwerk('#33261d', 1), fach1: fachwerk('#5e362a', 1), fach3: fachwerk('#6b5a48', 2), fach2: fachwerk('#4a3626', 1, true),
	// Bruchstein grau-braun (Westerntor, Sockel, Kirchen)
	stein: { g: 256, mass: [3, 3], rau: 0.95, male(x, g, r) {
		x.fillStyle = '#a49e90'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g;) { const hh = 22 + r() * 22; for (let u = -r() * 40; u < g;) { const ww = 30 + r() * 54, c = 150 + r() * 40; x.fillStyle = `rgb(${c + 6 | 0},${c - 2 | 0},${c - 18 | 0})`; x.fillRect(u + 1, y + 1, ww - 2, hh - 2); u += ww; } y += hh; }
		x.strokeStyle = 'rgba(40,36,30,0.55)'; x.lineWidth = 1.6; for (let i = 0; i < 40; i++) { x.beginPath(); x.moveTo(r() * g, r() * g); x.lineTo(r() * g, r() * g); x.globalAlpha = 0.08; x.stroke(); x.globalAlpha = 1; }
		flecken(x, g, g, 16, 'rgba(70,86,50,0.22)', r, 6, 26); flecken(x, g, g, 10, 'rgba(40,36,30,0.25)', r, 8, 30); korn(x, g, g, 22, r);
	} },
	// Schloss: heller ocker-beiger Quader/Bruchstein
	schlossStein: { g: 256, mass: [4, 4], rau: 0.95, male(x, g, r) {
		x.fillStyle = '#b8a98a'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g;) { const hh = 20 + r() * 26; for (let u = -r() * 50; u < g;) { const ww = 34 + r() * 62, c = 168 + r() * 34; x.fillStyle = `rgb(${c | 0},${c - 14 | 0},${c - 46 | 0})`; x.fillRect(u + 1, y + 1, ww - 2, hh - 2); u += ww; } y += hh; }
		flecken(x, g, g, 14, 'rgba(70,86,50,0.2)', r, 6, 26); flecken(x, g, g, 10, 'rgba(90,70,50,0.18)', r, 8, 30); korn(x, g, g, 18, r);
	} },
	// Putz: nahezu weiß, die Eckfarbe tönt ihn ein
	putz: { g: 256, mass: [3, 3], rau: 0.95, male(x, g, r) { x.fillStyle = '#f2efe6'; x.fillRect(0, 0, g, g); flecken(x, g, g, 30, 'rgba(120,110,90,0.13)', r, 10, 44); korn(x, g, g, 16, r); } },
	// Schiefer (Rathaus, Westerntor, Türme): dunkelgrau, versetzte Reihen
	schiefer: { g: 256, mass: [2, 2], rau: 0.8, male(x, g, r) {
		x.fillStyle = '#4c5058'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 16) for (let u = (y / 16 % 2) * 12; u < g + 24; u += 24) { const c = 62 + r() * 30; x.fillStyle = `rgb(${c | 0},${c + 3 | 0},${c + 10 | 0})`; x.fillRect(u + 1, y + 1, 22, 15); x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(u, y + 14, 24, 2); }
		flecken(x, g, g, 10, 'rgba(120,130,110,0.15)', r, 10, 40); korn(x, g, g, 12, r);
	} },
	ziegel: { g: 256, mass: [2, 2], rau: 0.9, male(x, g, r) {
		x.fillStyle = '#8a4b36'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 18) for (let u = (y / 18 % 2) * 10; u < g + 20; u += 20) { const c = r(); x.fillStyle = `rgb(${128 + c * 46 | 0},${64 + c * 22 | 0},${46 + c * 14 | 0})`; x.fillRect(u + 1, y + 1, 18, 16); x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(u, y + 15, 20, 3); }
		flecken(x, g, g, 12, 'rgba(70,90,50,0.2)', r, 8, 30); korn(x, g, g, 14, r);
	} },
	// Kopfsteinpflaster, grau
	kopf: { g: 256, mass: [1.6, 1.6], rau: 0.95, boden: true, male(x, g, r) {
		x.fillStyle = '#5c5a56'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 12) for (let u = (y / 12 % 2) * 6 - r() * 3; u < g + 12; u += 11 + r() * 3) { const c = 100 + r() * 70; x.fillStyle = `rgb(${c + 4 | 0},${c | 0},${c - 8 | 0})`; x.beginPath(); x.ellipse(u + 6, y + 6 + (r() - 0.5) * 1.5, 5 + r() * 1.4, 4.6 + r() * 1.2, r() * 3, 0, 7); x.fill(); }
		flecken(x, g, g, 14, 'rgba(60,70,40,0.18)', r, 8, 30); korn(x, g, g, 16, r);
	} },
	platten: { g: 256, mass: [4, 4], rau: 0.92, boden: true, male(x, g, r) {
		x.fillStyle = '#7a7872'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 64) for (let u = 0; u < g; u += 64) { const c = 150 + r() * 26; x.fillStyle = `rgb(${c | 0},${c - 3 | 0},${c - 8 | 0})`; x.fillRect(u + 1.5, y + 1.5, 61, 61); }
		flecken(x, g, g, 12, 'rgba(60,60,50,0.15)', r, 10, 40); korn(x, g, g, 14, r);
	} },
	holz: { g: 128, mass: [1.2, 1.2], rau: 0.9, male(x, g, r) { x.fillStyle = '#6a4a30'; x.fillRect(0, 0, g, g); for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(${30 + r() * 30 | 0},20,10,0.35)`; x.fillRect(0, r() * g, g, 1.5); } korn(x, g, g, 14, r); } },
	brunnenStein: { g: 128, mass: [2, 2], rau: 0.9, male(x, g, r) { x.fillStyle = '#b4ab98'; x.fillRect(0, 0, g, g); flecken(x, g, g, 20, 'rgba(70,80,50,0.25)', r, 6, 24); korn(x, g, g, 18, r); } },
};
let CACHE = null;
export function wernigerodeStoffe(renderer, klein = false) {
	if (CACHE) return CACHE;
	const S = CACHE = {}, aniso = Math.min(klein ? 2 : 8, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
	for (const name in BILDER) {
		const B = BILDER[name], c = document.createElement('canvas'); c.width = B.g; c.height = B.h || B.g;
		B.male(c.getContext('2d'), c.width, zufall(name.length * 733 + name.charCodeAt(0) * 17 + name.charCodeAt(name.length - 1)), c.height);
		let bild = c; if (klein && B.g > 128) { bild = document.createElement('canvas'); bild.width = c.width / 2; bild.height = c.height / 2; bild.getContext('2d').drawImage(c, 0, 0, bild.width, bild.height); }
		const t = new THREE.CanvasTexture(bild); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
		S[name] = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: B.rau ?? 0.9, metalness: 0 }); S[name].userData.mass = B.mass;
		if (B.boden) { S[name].polygonOffset = true; S[name].polygonOffsetFactor = -2; S[name].polygonOffsetUnits = -2; }
	}
	for (const k of ['schiefer', 'ziegel']) S[k].side = THREE.DoubleSide;
	const std = (farbe, o = {}) => new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.6, metalness: 0, ...o });
	S.farbe = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.02 });
	S.farbe2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.02, side: THREE.DoubleSide });
	S.glas = new THREE.MeshStandardMaterial({ color: 0x33454f, roughness: 0.16, metalness: 0.5, emissive: 0xffd49a, emissiveIntensity: 0, side: THREE.DoubleSide });
	S.rahmen = std(0xe6e2d6, { roughness: 0.5 }); S.schwarz = std(0x1d1d1f, { roughness: 0.7 });
	S.wasser = new THREE.MeshStandardMaterial({ color: 0x4f7f88, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.82 });
	S.schotter = std(0x6e6a64, { roughness: 1 }); S.rail = std(0x6a5f55, { roughness: 0.42, metalness: 0.7, side: THREE.DoubleSide }); S.schwelle = std(0x3b3329, { roughness: 0.95 });
	S.stahl = std(0x6c7276, { roughness: 0.5, metalness: 0.55 }); S.lampe = new THREE.MeshStandardMaterial({ color: 0xfff1cf, roughness: 0.3, emissive: 0xffe2a8, emissiveIntensity: 0 });
	S.weiss = std(0xf2f1ec, { roughness: 0.55, side: THREE.DoubleSide });
	return S;
}
