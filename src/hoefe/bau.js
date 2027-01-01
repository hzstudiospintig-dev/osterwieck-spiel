// Höfe (14.12.2026, Wunsch): Baukasten für die zwei Höfe (Rimbeck, Badersleben). Alles entsteht im Code – gemalte, kachelbare
// Oberflächen (Kopfstein mit Moos, Fischgrät-Pflaster, Schindeln, Fliesen, Fachwerk mit Backstein, Naturstein …), keine Fotos.
// Je Oberfläche sammelt ein Sammler alle Flächen eines Hofs zu EINEM Gitter (ein Zeichenaufruf je Oberfläche).
// Dazu: Wände mit Öffnungen (Tore, Rundbögen), Fenster und Türen als aufgesetzte Flächen, Satteldach-Häuser, Bodenflächen,
// die sich dem Gelände anschmiegen, und ein Raster für Sperren (Wände, Mauern, Stämme), das welt.blockiert() befragt.
import { entzerreGruppen } from '../welt_entzerren.js'; // Z-Fighting (Auftrag 11)
import * as THREE from 'three';
import { FAHRBAHN } from '../welt_fahrbahn.js'; // Kästen auf Fahrbahnen zählen dort nicht (31.12.2026)

export const GRAD = Math.PI / 180;
// fester Zufall (immer dieselbe Folge je Startwert, damit alle Mitspieler dasselbe sehen)
export function zufall(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// weiches Rauschen 0..1 über die Fläche (für Flecken in Rasen und Pflaster, bricht die Wiederholung der Kacheln)
const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
export function rausch(x, z) {
	const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
	return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}

// ---------- gemalte Oberflächen ----------
// g = Kantenlänge des Bilds (b × h, wenn nicht quadratisch), mass = Meter je Wiederholung [längs, hoch], boden = liegt knapp über dem Gelände
const grau = (r, a, b) => { const v = Math.round(a + r() * (b - a)); return v; };
function korn(x, b, h, staerke, r) { // feines Rauschen über das ganze Bild
	const d = x.getImageData(0, 0, b, h), p = d.data;
	for (let i = 0; i < p.length; i += 4) { const k = (r() - 0.5) * staerke; p[i] += k; p[i + 1] += k; p[i + 2] += k; }
	x.putImageData(d, 0, 0);
}
function flecken(x, b, h, n, farbe, r, r0 = 6, r1 = 26) { // weiche Flecken, über den Bildrand hinweg wiederholt
	for (let i = 0; i < n; i++) {
		const px = r() * b, py = r() * h, rr = r0 + r() * (r1 - r0);
		for (const ox of [-b, 0, b]) for (const oy of [-h, 0, h]) {
			if (px + ox + rr < 0 || px + ox - rr > b || py + oy + rr < 0 || py + oy - rr > h) continue;
			const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rr); g.addColorStop(0, farbe); g.addColorStop(1, farbe.replace(/[\d.]+\)$/, '0)'));
			x.fillStyle = g; x.fillRect(px + ox - rr, py + oy - rr, rr * 2, rr * 2);
		}
	}
}
function ziegelReihen(x, b, h, r, { lagen, steine, fuge, farben, streu = 14 }) { // Mauerwerk im Läuferverband
	x.fillStyle = fuge; x.fillRect(0, 0, b, h);
	const lh = h / lagen, sb = b / steine;
	for (let j = 0; j < lagen; j++) for (let i = -1; i < steine; i++) {
		const f = farben[Math.floor(r() * farben.length)], k = (r() - 0.5) * streu;
		x.fillStyle = `rgb(${f[0] + k | 0},${f[1] + k | 0},${f[2] + k | 0})`;
		const px = i * sb + (j % 2) * sb / 2 + 1, py = j * lh + 1;
		x.fillRect(px, py, sb - 2, lh - 2);
		if (px + sb > b) x.fillRect(px - b, py, sb - 2, lh - 2);
	}
}
const BILDER = {
	// Rimbeck: graues Kopfsteinpflaster in Reihen, Moos in den Fugen und als grüner Hauch auf den Steinen
	kopf: { g: 256, mass: [2, 2], boden: 1, rau: 0.95, male(x, g, r) {
		x.fillStyle = '#565a48'; x.fillRect(0, 0, g, g);
		flecken(x, g, g, 40, 'rgba(98,128,54,0.95)', r, 8, 30);
		for (let j = 0; j < 16; j++) { const v = r() * 16; for (let i = -1; i < 17; i++) { const c = grau(r, 128, 186), w = 13 + r() * 2; x.fillStyle = `rgb(${c},${c + 1},${c + 4})`; x.beginPath(); x.roundRect(i * 16 + v + 1.5, j * 16 + 1.5, w, 13, 3.5); x.fill(); if (i * 16 + v + 16 > g) { x.beginPath(); x.roundRect(i * 16 + v + 1.5 - g, j * 16 + 1.5, w, 13, 3.5); x.fill(); } } }
		flecken(x, g, g, 44, 'rgba(104,138,58,0.5)', r, 6, 24); flecken(x, g, g, 10, 'rgba(60,60,52,0.25)', r, 10, 30); korn(x, g, g, 22, r);
	} },
	// Badersleben: helles, grobes Bruchsteinpflaster, unregelmäßige Reihen, Erde und Gras in den Fugen
	bruch: { g: 512, mass: [3.2, 3.2], boden: 1, rau: 0.96, male(x, g, r) {
		x.fillStyle = '#5f5a46'; x.fillRect(0, 0, g, g);
		flecken(x, g, g, 70, 'rgba(96,122,56,0.95)', r, 6, 26); flecken(x, g, g, 30, 'rgba(70,62,48,0.8)', r, 8, 30);
		let y = 0; const hoehen = []; while (y < g) { const h = Math.min(g - y, 13 + r() * 12); hoehen.push(h < 9 ? h + 9 : h); y += h; }
		y = 0;
		for (const h of hoehen) {
			let px = -r() * 30; const schief = (r() - 0.5) * 3;
			while (px < g) {
				const w = 15 + r() * 34, t = r(), c = t < 0.55 ? [206, 200, 184] : t < 0.8 ? [186, 182, 170] : t < 0.93 ? [222, 216, 202] : [168, 160, 146], k = (r() - 0.5) * 22;
				x.fillStyle = `rgb(${c[0] + k | 0},${c[1] + k | 0},${c[2] + k | 0})`;
				for (const o of [0, -g]) { if (px + o + w < 0) continue; x.beginPath(); x.roundRect(px + o + 1.5, y + 1.5 + schief * (px / g), w - 3 - r() * 2, h - 3 - r() * 2, 2 + r() * 3.5); x.fill(); }
				px += w;
			}
			y += h;
		}
		// Grasbüschel in den Fugen (kurze Striche) und Schmutz
		x.lineWidth = 1.3;
		for (let i = 0; i < 900; i++) { const px = r() * g, py = r() * g; x.strokeStyle = `rgba(${70 + r() * 50 | 0},${115 + r() * 50 | 0},${45 + r() * 30 | 0},${0.5 + r() * 0.4})`; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 5, py - 2 - r() * 4); x.stroke(); }
		flecken(x, g, g, 40, 'rgba(98,126,60,0.34)', r, 10, 34); korn(x, g, g, 20, r);
	} },
	// Fischgrät-Pflaster aus grauen Rechtecksteinen 20 × 10 cm
	fisch: { g: 256, mass: [1.6, 1.6], boden: 1, rau: 0.93, male(x, g, r) {
		x.fillStyle = '#4b4c4d'; x.fillRect(0, 0, g, g);
		const e = 16, stein = (px, py, w, h) => { const c = grau(r, 104, 146); x.fillStyle = `rgb(${c},${c + 2},${c + 7})`; x.fillRect(px + 1, py + 1, w - 2, h - 2); };
		for (let j = -1; j < 16; j++) for (let i = -1; i < 16; i++) { const d = ((i - j) % 4 + 4) % 4; if (d === 0) stein(i * e, j * e, e * 2, e); else if (d === 3) stein(i * e, j * e, e, e * 2); }
		flecken(x, g, g, 10, 'rgba(84,104,58,0.25)', r, 6, 20); korn(x, g, g, 18, r);
	} },
	// Betonplatten 2 × 1 m im Verband, Fugen mit Gras/Moos, fleckig, ein paar Risse
	beton: { g: 256, mass: [4, 4], boden: 1, rau: 0.94, male(x, g, r) {
		x.fillStyle = '#5c6348'; x.fillRect(0, 0, g, g);
		for (let j = 0; j < 4; j++) for (let i = -1; i < 2; i++) {
			const c = grau(r, 168, 198), px = i * 128 + (j % 2) * 64 + 2, py = j * 64 + 2;
			x.fillStyle = `rgb(${c},${c - 3},${c - 12})`;
			for (const o of [0, -g]) x.fillRect(px + o, py, 124, 60);
		}
		flecken(x, g, g, 26, 'rgba(120,110,92,0.3)', r, 10, 40); flecken(x, g, g, 12, 'rgba(80,100,60,0.22)', r, 8, 24);
		x.strokeStyle = 'rgba(70,66,58,0.6)'; x.lineWidth = 1;
		for (let i = 0; i < 5; i++) { let px = r() * g, py = r() * g; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (r() - 0.5) * 30; py += 6 + r() * 12; x.lineTo(px, py); } x.stroke(); }
		korn(x, g, g, 16, r);
	} },
	// Verbundpflaster rötlich-grau (Terrasse Rimbeck)
	verbund: { g: 256, mass: [1.6, 1.6], boden: 1, rau: 0.93, male(x, g, r) {
		x.fillStyle = '#6b6259'; x.fillRect(0, 0, g, g);
		for (let j = 0; j < 16; j++) for (let i = -1; i < 9; i++) { const t = r(), c = t < 0.5 ? [176, 160, 132] : t < 0.8 ? [150, 108, 92] : [190, 176, 150], k = (r() - 0.5) * 16; x.fillStyle = `rgb(${c[0] + k | 0},${c[1] + k | 0},${c[2] + k | 0})`; const px = i * 32 + (j % 2) * 16 + 1; x.fillRect(px, j * 16 + 1, 30, 14); if (px + 32 > g) x.fillRect(px - g, j * 16 + 1, 30, 14); }
		korn(x, g, g, 14, r);
	} },
	rasen: { g: 256, mass: [4, 4], boden: 1, rau: 1, male(x, g, r) {
		x.fillStyle = '#5c8a3a'; x.fillRect(0, 0, g, g);
		flecken(x, g, g, 60, 'rgba(126,164,70,0.5)', r, 8, 34); flecken(x, g, g, 50, 'rgba(58,104,40,0.5)', r, 8, 30); flecken(x, g, g, 14, 'rgba(150,150,84,0.35)', r, 8, 26);
		x.lineWidth = 1;
		for (let i = 0; i < 2600; i++) { const px = r() * g, py = r() * g; x.strokeStyle = `rgba(${60 + r() * 80 | 0},${110 + r() * 80 | 0},${36 + r() * 40 | 0},0.5)`; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 3, py - 2 - r() * 3); x.stroke(); }
		korn(x, g, g, 14, r);
	} },
	erde: { g: 256, mass: [2, 2], boden: 1, rau: 1, male(x, g, r) {
		x.fillStyle = '#5b4634'; x.fillRect(0, 0, g, g);
		flecken(x, g, g, 70, 'rgba(84,64,46,0.7)', r, 4, 16); flecken(x, g, g, 60, 'rgba(50,38,28,0.6)', r, 3, 12); flecken(x, g, g, 30, 'rgba(110,90,66,0.5)', r, 2, 8);
		korn(x, g, g, 26, r);
	} },
	kies: { g: 128, mass: [1, 1], boden: 1, rau: 1, male(x, g, r) {
		x.fillStyle = '#9a968c'; x.fillRect(0, 0, g, g);
		for (let i = 0; i < 900; i++) { const c = grau(r, 150, 235); x.fillStyle = `rgb(${c},${c - 2},${c - 8})`; x.beginPath(); x.arc(r() * g, r() * g, 1.5 + r() * 2.5, 0, 7); x.fill(); }
	} },
	// weiße Fassadenschindeln (quadratisch, versetzte Reihen)
	schindel: { g: 256, mass: [2, 2], rau: 0.8, male(x, g, r) {
		x.fillStyle = '#b2b6b3'; x.fillRect(0, 0, g, g);
		for (let j = 0; j < 8; j++) for (let i = -1; i < 8; i++) {
			const c = grau(r, 226, 242), px = i * 32 + (j % 2) * 16 + 1, py = j * 32 + 1;
			for (const o of [0, g]) { x.fillStyle = `rgb(${c},${c + 1},${c})`; x.beginPath(); x.roundRect(px + o * (px < 0 ? 1 : 0), py, 30, 30, [1, 1, 5, 5]); x.fill(); x.fillStyle = 'rgba(120,126,126,0.25)'; x.fillRect(px + o * (px < 0 ? 1 : 0), py + 26, 30, 4); if (px >= 0) break; }
		}
		korn(x, g, g, 8, r);
	} },
	// glasierte braune Sockelfliesen
	fliese: { g: 256, mass: [1.6, 1.6], rau: 0.35, male(x, g, r) {
		x.fillStyle = '#5a3a2e'; x.fillRect(0, 0, g, g);
		const F = [[136, 66, 46], [146, 74, 50], [126, 60, 44], [152, 84, 52], [120, 56, 42], [140, 70, 52]];
		for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const f = F[Math.floor(r() * F.length)], k = (r() - 0.5) * 18; const gr = x.createLinearGradient(i * 32, j * 32, i * 32 + 32, j * 32 + 32); gr.addColorStop(0, `rgb(${f[0] + k + 16 | 0},${f[1] + k + 10 | 0},${f[2] + k + 8 | 0})`); gr.addColorStop(1, `rgb(${f[0] + k - 10 | 0},${f[1] + k - 8 | 0},${f[2] + k - 6 | 0})`); x.fillStyle = gr; x.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); }
	} },
	putz: { g: 256, mass: [3, 3], rau: 0.9, male(x, g, r) {
		x.fillStyle = '#f1f0ec'; x.fillRect(0, 0, g, g);
		flecken(x, g, g, 22, 'rgba(222,218,208,0.3)', r, 20, 60); flecken(x, g, g, 16, 'rgba(255,255,255,0.5)', r, 14, 40); korn(x, g, g, 9, r);
	} },
	schiefer: { g: 256, mass: [2, 2], rau: 0.6, male(x, g, r) {
		x.fillStyle = '#34373d'; x.fillRect(0, 0, g, g);
		for (let j = 0; j < 10; j++) for (let i = -1; i < 9; i++) { const c = grau(r, 78, 112), px = i * 32 + (j % 2) * 16, py = g - (j + 1) * 25.6; x.fillStyle = `rgb(${c},${c + 3},${c + 9})`; for (const o of [0, g]) { x.beginPath(); x.roundRect(px + 1 + (px < 0 ? o : 0), py + 1, 30, 27, [2, 2, 14, 14]); x.fill(); if (px >= 0) break; } }
		korn(x, g, g, 10, r);
	} },
	// rote Dachziegel (Hohlpfannen): Reihen quer zur Dachneigung, Welle je Ziegel
	ziegel: { g: 256, mass: [2, 2], rau: 0.85, male(x, g, r) {
		x.fillStyle = '#7e3a26'; x.fillRect(0, 0, g, g);
		for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
			const t = r(), f = t < 0.6 ? [196, 96, 60] : t < 0.85 ? [178, 82, 52] : t < 0.95 ? [212, 116, 72] : [150, 78, 56], k = (r() - 0.5) * 18, px = i * 32, py = j * 32;
			const gr = x.createLinearGradient(px, 0, px + 32, 0);
			gr.addColorStop(0, `rgb(${f[0] * 0.62 + k | 0},${f[1] * 0.62 + k | 0},${f[2] * 0.62 + k | 0})`); gr.addColorStop(0.3, `rgb(${f[0] + k + 12 | 0},${f[1] + k + 8 | 0},${f[2] + k + 6 | 0})`); gr.addColorStop(0.75, `rgb(${f[0] + k | 0},${f[1] + k | 0},${f[2] + k | 0})`); gr.addColorStop(1, `rgb(${f[0] * 0.7 + k | 0},${f[1] * 0.7 + k | 0},${f[2] * 0.7 + k | 0})`);
			x.fillStyle = gr; x.fillRect(px, py, 32, 32);
			x.fillStyle = 'rgba(40,16,10,0.55)'; x.fillRect(px, py + 28, 32, 4); x.fillStyle = 'rgba(255,220,190,0.18)'; x.fillRect(px + 6, py, 14, 3);
		}
		flecken(x, g, g, 14, 'rgba(70,84,50,0.2)', r, 8, 26); korn(x, g, g, 12, r);
	} },
	backstein: { g: 256, mass: [1.5, 1.5], rau: 0.9, male(x, g, r) { ziegelReihen(x, g, g, r, { lagen: 16, steine: 6, fuge: '#b3ab9c', farben: [[172, 80, 56], [158, 70, 50], [186, 94, 64], [142, 64, 50], [196, 108, 72]] }); korn(x, g, g, 16, r); } },
	gelbklinker: { g: 256, mass: [1.5, 1.5], rau: 0.88, male(x, g, r) { ziegelReihen(x, g, g, r, { lagen: 16, steine: 6, fuge: '#a9a391', farben: [[214, 200, 150], [206, 190, 140], [222, 210, 164], [196, 180, 132]] }); flecken(x, g, g, 10, 'rgba(150,140,110,0.25)', r, 10, 40); korn(x, g, g, 12, r); } },
	// Fachwerk: dunkle Balken (Schwelle, Rähm, Riegel, Ständer alle 1,2 m, Streben außen), Gefache aus Backstein
	fachwerk: { g: 512, h: 256, mass: [4.8, 2.8], rau: 0.9, male(x, g, r, h) { ziegelReihen(x, g, h, r, { lagen: 32, steine: 20, fuge: '#b9ae9c', farben: [[176, 84, 58], [162, 72, 52], [190, 98, 66], [148, 68, 52]] }); korn(x, g, h, 14, r); balken(x, g, h, r); } },
	fachwerkW: { g: 512, h: 256, mass: [4.8, 2.8], rau: 0.9, male(x, g, r, h) { x.fillStyle = '#ece6d6'; x.fillRect(0, 0, g, h); flecken(x, g, h, 24, 'rgba(200,192,172,0.4)', r, 10, 40); korn(x, g, h, 10, r); balken(x, g, h, r); } },
	// gelblicher Kalk-Naturstein (Bruchstein) in unregelmäßigen Lagen, helle Mörtelfugen
	stein: { g: 512, mass: [3.2, 3.2], rau: 0.95, male(x, g, r) {
		x.fillStyle = '#a89a7c'; x.fillRect(0, 0, g, g);
		let y = 0; const F = [[226, 208, 170], [214, 194, 154], [234, 222, 194], [202, 182, 144], [220, 206, 182], [194, 176, 148], [236, 214, 168]];
		while (y < g) {
			const h = Math.min(g - y, 14 + r() * 26), hh = g - y - h < 12 ? g - y : h; let px = -r() * 80;
			while (px < g) { const w = 26 + r() * 96, f = F[Math.floor(r() * F.length)], k = (r() - 0.5) * 24; x.fillStyle = `rgb(${f[0] + k | 0},${f[1] + k | 0},${f[2] + k | 0})`; for (const o of [0, -g]) { if (px + o + w < 0) continue; x.beginPath(); x.roundRect(px + o + 1.5, y + 1.5 + (r() - 0.5) * 1.5, w - 3, hh - 3, 2 + r() * 3); x.fill(); } px += w; }
			y += hh;
		}
		flecken(x, g, g, 44, 'rgba(160,140,100,0.25)', r, 10, 40); flecken(x, g, g, 20, 'rgba(250,240,214,0.25)', r, 10, 40); korn(x, g, g, 20, r);
	} },
	// senkrechte Bretter (hell gemalt, die Farbe kommt über die Eckfarbe)
	holz: { g: 256, mass: [2, 2], rau: 0.88, male(x, g, r) {
		for (let i = 0; i < 12; i++) { const c = grau(r, 176, 226), w = g / 12; x.fillStyle = `rgb(${c},${c - 6},${c - 16})`; x.fillRect(i * w, 0, w, g); x.fillStyle = 'rgba(30,20,12,0.75)'; x.fillRect(i * w, 0, 1.6, g); for (let k = 0; k < 9; k++) { x.fillStyle = `rgba(60,40,24,${0.06 + r() * 0.12})`; x.fillRect(i * w + 2 + r() * (w - 4), r() * g, 1 + r(), 20 + r() * 90); } }
		korn(x, g, g, 14, r);
	} },
	blech: { g: 128, mass: [0.8, 0.8], rau: 0.5, male(x, g) { for (let i = 0; i < 4; i++) { const gr = x.createLinearGradient(i * 32, 0, i * 32 + 32, 0); gr.addColorStop(0, '#9a9a9a'); gr.addColorStop(0.2, '#f4f4f4'); gr.addColorStop(0.5, '#e0e0e0'); gr.addColorStop(0.62, '#b4b4b4'); gr.addColorStop(0.8, '#d2d2d2'); gr.addColorStop(1, '#9a9a9a'); x.fillStyle = gr; x.fillRect(i * 32, 0, 32, g); } } },
	// Brennholzstapel: Stirnseiten der Scheite (helle Kreise und Dreiecke mit Jahresringen) dicht an dicht
	scheite: { g: 256, mass: [1.6, 1.6], rau: 0.95, male(x, g, r) {
		x.fillStyle = '#2e2218'; x.fillRect(0, 0, g, g);
		for (let j = 0; j < 9; j++) for (let i = -1; i < 10; i++) { const px = i * 28 + (j % 2) * 14 + (r() - 0.5) * 6, py = j * 29 + 14 + (r() - 0.5) * 5, rr = 11 + r() * 4, c = grau(r, 150, 215); for (const o of [0, g]) { x.fillStyle = `rgb(${c},${c * 0.8 | 0},${c * 0.55 | 0})`; x.beginPath(); x.ellipse(px + o, py, rr, rr * (0.8 + r() * 0.2), r() * 3, 0, 7); x.fill(); x.strokeStyle = 'rgba(90,60,30,0.45)'; x.lineWidth = 1; x.beginPath(); x.arc(px + o, py, rr * 0.55, 0, 7); x.stroke(); x.beginPath(); x.arc(px + o, py, rr * 0.25, 0, 7); x.stroke(); if (px >= 0) break; } }
		korn(x, g, g, 16, r);
	} },
	hecke: { g: 256, mass: [2, 2], rau: 1, male(x, g, r) {
		x.fillStyle = '#3d6634'; x.fillRect(0, 0, g, g);
		for (let i = 0; i < 5200; i++) { const px = r() * g, py = r() * g, t = r(); x.fillStyle = `rgba(${52 + t * 80 | 0},${96 + t * 84 | 0},${40 + t * 44 | 0},0.7)`; x.fillRect(px, py, 1.5 + r() * 2, 3 + r() * 4); }
		flecken(x, g, g, 30, 'rgba(22,44,20,0.4)', r, 6, 20);
	} },
};
// Balkenwerk des Fachwerks auf ein Gefache-Bild malen
function balken(x, g, h, r) {
	const dunkel = '#2b221b', bw = 20, st = g / 4;
	x.fillStyle = dunkel;
	x.fillRect(0, 0, g, 17); x.fillRect(0, h - 19, g, 19); x.fillRect(0, h * 0.5 - 8, g, 15);
	for (let i = 0; i < 4; i++) x.fillRect(i * st - bw / 2, 0, bw, h); x.fillRect(g - bw / 2, 0, bw, h);
	x.strokeStyle = dunkel; x.lineWidth = 15; x.lineCap = 'butt';
	x.beginPath(); x.moveTo(bw / 2, h - 19); x.lineTo(st - bw / 2, 17); x.stroke();
	x.beginPath(); x.moveTo(g - bw / 2, h - 19); x.lineTo(g - st + bw / 2, 17); x.stroke();
	x.fillStyle = 'rgba(255,240,220,0.06)'; for (let i = 0; i < 60; i++) x.fillRect(r() * g, r() * h, 1, 10 + r() * 30); // Maserung
}

export const MASS = {}; for (const k in BILDER) MASS[k] = BILDER[k].mass;
MASS.farbe = [1, 1]; MASS.glas = [1, 1]; MASS.licht = [1, 1]; MASS.laub = [1, 1];

let STOFFE = null;
// Alle Oberflächen einmal anlegen (klein = Handy-Stufen: halbe Bildgröße). Gemeinsam für beide Höfe.
export function stoffe(renderer, klein = false) {
	if (STOFFE) return STOFFE;
	const S = STOFFE = {}, aniso = Math.min(klein ? 2 : 8, renderer?.capabilities.getMaxAnisotropy?.() || 1);
	for (const name in BILDER) {
		const B = BILDER[name], c = document.createElement('canvas'); c.width = B.g; c.height = B.h || B.g;
		B.male(c.getContext('2d'), B.g, zufall(name.length * 977 + name.charCodeAt(0) * 31), B.h || B.g);
		let bild = c;
		if (klein && B.g > 128) { bild = document.createElement('canvas'); bild.width = c.width / 2; bild.height = c.height / 2; bild.getContext('2d').drawImage(c, 0, 0, bild.width, bild.height); }
		const t = new THREE.CanvasTexture(bild); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.userData.geteilt = true;
		S[name] = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: B.rau ?? 0.9, metalness: 0, side: THREE.DoubleSide });
		if (B.boden) { S[name].polygonOffset = true; S[name].polygonOffsetFactor = -2; S[name].polygonOffsetUnits = -2; }
	}
	S.blech.metalness = 0.35;
	S.farbe = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
	S.laub = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
	S.tanne = new THREE.MeshLambertMaterial({ vertexColors: true });   // viele Tannen: einfaches Licht, nur Vorderseiten (halbe Füllarbeit im dichten Bestand)
	S.glas = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0, side: THREE.DoubleSide });
	S.licht = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0, emissive: 0xffc980, emissiveIntensity: 0, side: THREE.DoubleSide }); // Fenster, hinter denen abends Licht brennt
	for (const k in S) S[k].userData.geteilt = true;
	return S;
}

// ---------- Sammler: Flächen einer Oberfläche ----------
const _c = new THREE.Color();
export class Sammler {
	constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.z = 0; this.fl = []; }  // fl: Flächen (Anfangsecke, 3, Normale) für entzerreFlaechen() (Z-Fighting, Auftrag 11)
	// Dreieck a-b-c mit Bildstellen; nach = Richtung, in die die Fläche zeigen soll (dreht bei Bedarf die Reihenfolge)
	drei(a, b, c, ua, ub, uc, farbe, nach = null) {
		const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
		let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
		if (nach && nx * nach[0] + ny * nach[1] + nz * nach[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; nx = -nx; ny = -ny; nz = -nz; }
		const f = farbe.isColor ? farbe : _c.set(farbe), o = this.z;
		this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
		this.u.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]); this.c.push(f.r, f.g, f.b, f.r, f.g, f.b, f.r, f.g, f.b);
		this.i.push(o, o + 1, o + 2); this.z += 3; this.fl.push({ o, k: 3, n: [nx, ny, nz] });
	}
	vier(a, b, c, d, ua, ub, uc, ud, farbe, nach = null) { this.drei(a, b, c, ua, ub, uc, farbe, nach); this.drei(a, c, d, ua, uc, ud, farbe, nach); }
	// Ecke mit eigener Farbe und Richtung (für Bodenflächen und Pflanzen)
	ecke(p, n, u, f) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u[0], u[1]); this.c.push(f.r, f.g, f.b); return this.z++; }
	geo() {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
		g.setIndex(this.i); g.computeBoundingSphere(); return g;
	}
}

// ---------- Sperren: Raster aus Kreisen, gedrehten Kästen und Vielecken ----------
export class Sperren {
	constructor(zelle = 4) { this.Z = zelle; this.raster = new Map(); this.zahl = 0; }
	trage(e, x0, z0, x1, z1) {
		const Z = this.Z; this.zahl++;
		for (let i = Math.floor((x0 - 1.1) / Z); i <= Math.floor((x1 + 1.1) / Z); i++) for (let j = Math.floor((z0 - 1.1) / Z); j <= Math.floor((z1 + 1.1) / Z); j++) { const k = i + ',' + j; let l = this.raster.get(k); if (!l) this.raster.set(k, l = []); l.push(e); }
	}
	kreis(x, z, r, obj) { this.trage({ a: 0, x, z, r, obj }, x - r, z - r, x + r, z + r); }
	// Kasten: Mitte (x, z), halbe Länge hl längs der Drehrichtung (Grad, wie bei den Sonderbauten), halbe Breite hb quer
	kasten(x, z, hl, hb, dreh, obj) { const a = dreh * GRAD, c = Math.cos(a), s = Math.sin(a), w = Math.abs(c) * hl + Math.abs(s) * hb, t = Math.abs(s) * hl + Math.abs(c) * hb; this.trage({ a: 1, x, z, c, s, hl, hb, obj }, x - w, z - t, x + w, z + t); }
	// Strecke von a nach b mit halber Dicke d (Mauer, Zaun, Wandstück)
	strecke(ax, az, bx, bz, d, obj) { const l = Math.hypot(bx - ax, bz - az) || 0.01; this.kasten((ax + bx) / 2, (az + bz) / 2, l / 2, d, Math.atan2(-(bz - az), bx - ax) / GRAD, obj); }
	vieleck(ring, obj) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < ring.length; i += 2) { x0 = Math.min(x0, ring[i]); x1 = Math.max(x1, ring[i]); z0 = Math.min(z0, ring[i + 1]); z1 = Math.max(z1, ring[i + 1]); } this.trage({ a: 2, ring, obj }, x0, z0, x1, z1); }
	// Was steht an (x, z) im Weg? r = Abstand, den man halten muss. Rückgabe: das Hindernis-Objekt oder null
	pruefe(x, z, r) {
		const Z = this.Z, weit = r > 1.05 ? 1 : 0, ci = Math.floor(x / Z), cj = Math.floor(z / Z);
		for (let i = ci - weit; i <= ci + weit; i++) for (let j = cj - weit; j <= cj + weit; j++) {
			const l = this.raster.get(i + ',' + j); if (!l) continue;
			for (const e of l) {
				if (e.a === 0) { const dx = x - e.x, dz = z - e.z, q = e.r + r; if (dx * dx + dz * dz < q * q) { if (!(e.obj?.haus && FAHRBAHN.offen(x, z))) return e.obj; }; }
				else if (e.a === 1) { const dx = x - e.x, dz = z - e.z, u = dx * e.c - dz * e.s, v = dx * e.s + dz * e.c; if (Math.abs(u) < e.hl + r && Math.abs(v) < e.hb + r) { const eu = Math.abs(u) - e.hl, ev = Math.abs(v) - e.hb; if (eu <= 0 || ev <= 0 || eu * eu + ev * ev < r * r) { if (!(e.obj?.haus && FAHRBAHN.offen(x, z))) return e.obj; }; } }
				else { const g = e.ring; let drin = false; for (let a = 0, b = g.length - 2; a < g.length; b = a, a += 2) { const ax = g[a], az = g[a + 1], bx = g[b], bz = g[b + 1]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) drin = !drin; const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r) { if (!(e.obj?.haus && FAHRBAHN.offen(x, z))) return e.obj; }; } if (drin) { if (!(e.obj?.haus && FAHRBAHN.offen(x, z))) return e.obj; }; }
			}
		}
		return null;
	}
}

// Punkte eines Bogens in Wandmaß von (u1, y) über den Scheitel nach (u0, y); pfeil = Stich (halbe Breite = Rundbogen)
export function bogen(u0, u1, y, pfeil, n = 10) {
	const b = (u1 - u0) / 2, m = (u0 + u1) / 2, aus = [];
	if (pfeil >= b - 1e-6) { for (let i = 0; i <= n; i++) { const w = Math.PI * i / n; aus.push([m + Math.cos(w) * b, y + Math.sin(w) * b]); } return aus; }
	const R = (b * b + pfeil * pfeil) / (2 * pfeil), w0 = Math.asin(b / R);
	for (let i = 0; i <= n; i++) { const w = w0 - 2 * w0 * i / n; aus.push([m + Math.sin(w) * R, y + pfeil - R + Math.cos(w) * R]); }
	return aus;
}

// ---------- Wand: Achsenkreuz einer Wandfläche (u längs von links nach rechts von außen gesehen, y hoch, ab = Abstand nach außen) ----------
export class Wand {
	constructor(bau, ax, az, bx, bz, y0, nach) {
		this.B = bau; this.ax = ax; this.az = az; this.y0 = y0; this.l = Math.hypot(bx - ax, bz - az) || 0.001;
		this.ex = (bx - ax) / this.l; this.ez = (bz - az) / this.l;
		let nx = this.ez, nz = -this.ex; if (nach && nx * nach[0] + nz * nach[1] < 0) { nx = -nx; nz = -nz; }
		this.nx = nx; this.nz = nz; this.N = [nx, 0, nz];
		// wie viele Wände liegen schon in derselben Ebene (z. B. Windfang- und Hauswand)? → basis() schiebt diese Wand entsprechend nach vorn
		const eb = this.B.ebenen || (this.B.ebenen = new Map()), key = Math.round(Math.atan2(nz, nx) * 200) + '|' + Math.round((nx * ax + nz * az) * 50);
		this.k0 = eb.get(key) || 0; eb.set(key, this.k0 + 1);
	}
	P(u, y, ab = 0) { return [this.ax + this.ex * u + this.nx * ab, this.y0 + y, this.az + this.ez * u + this.nz * ab]; }
	uv(mat, u, y) { const m = MASS[mat] || MASS.farbe; return [u / m[0], y / m[1]]; }
	// Z-Fighting-Schutz (15.12.2026): Flächen in der Wandebene (ab = 0), die sich überlappen (Steinsockel über der Backsteinwand, Giebel über Wand …), lagen genau
	// in derselben Ebene und flackerten. Jede weitere Fläche auf der Wandebene rückt um 4 mm weiter nach außen (bis 12 mm, bleibt unter den Aufbauten mit ab ≥ 0,02: Reihenfolge Wand → Sockel → Fenster bleibt); die Reihenfolge des Aufrufs = Reihenfolge von hinten nach vorn.
	basis(ab) { if (ab !== 0) return ab; const k = this.nBasis = (this.nBasis || 0) + 1; return Math.min(k - 1 + (this.k0 || 0), 3) * 0.004; }
	// Rechteck in Wandmaß
	recht(mat, u0, u1, y0, y1, farbe, ab = 0) { ab = this.basis(ab); this.B.s(mat).vier(this.P(u0, y0, ab), this.P(u1, y0, ab), this.P(u1, y1, ab), this.P(u0, y1, ab), this.uv(mat, u0, y0), this.uv(mat, u1, y0), this.uv(mat, u1, y1), this.uv(mat, u0, y1), farbe, this.N); }
	// beliebige Form (Umriss [[u, y], …]) mit Löchern (Tore, Bögen), in Dreiecke geteilt
	form(mat, umriss, loecher, farbe, ab = 0) {
		ab = this.basis(ab);
		const V = p => new THREE.Vector2(p[0], p[1]), k = umriss.map(V), L = (loecher || []).map(l => l.map(V));
		if (THREE.ShapeUtils.isClockWise(k)) k.reverse(); for (const l of L) if (!THREE.ShapeUtils.isClockWise(l)) l.reverse();
		const alle = k.concat(...L), S = this.B.s(mat);
		for (const d of THREE.ShapeUtils.triangulateShape(k, L)) { const [a, b, c] = d.map(i => alle[i]); S.drei(this.P(a.x, a.y, ab), this.P(b.x, b.y, ab), this.P(c.x, c.y, ab), this.uv(mat, a.x, a.y), this.uv(mat, b.x, b.y), this.uv(mat, c.x, c.y), farbe, this.N); }
	}
	// Leibung einer Öffnung (Dicke der Wand sichtbar): Umriss der Öffnung nach innen gezogen
	leibung(mat, punkte, tief, farbe) {
		const S = this.B.s(mat), m = MASS[mat] || MASS.farbe;
		for (let i = 0; i < punkte.length - 1; i++) { const a = punkte[i], b = punkte[i + 1], mu = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; let cu = 0, cy = 0; for (const p of punkte) { cu += p[0] / punkte.length; cy += p[1] / punkte.length; } const pa = this.P(a[0], a[1], 0), pb = this.P(b[0], b[1], 0), pc = this.P(b[0], b[1], -tief), pd = this.P(a[0], a[1], -tief), zi = this.P(cu, cy, 0), mi = this.P(mu, my, 0); S.vier(pa, pb, pc, pd, [0, a[1] / m[1]], [0, b[1] / m[1]], [tief / m[0], b[1] / m[1]], [tief / m[0], a[1] / m[1]], farbe, [zi[0] - mi[0], zi[1] - mi[1], zi[2] - mi[2]]); }
	}
	// Fenster: Rahmen, Glas, Sprossen; o = { rahmen, glas, licht, spr: [senkrecht, waagerecht], bogen: Stich, laeden, fasche: { mat, farbe, b }, bank, kasten }
	fenster(u, y, b, h, o = {}) {
		const R = o.rahmen ?? '#f1efe8', rb = o.rb ?? 0.07, u0 = u - b / 2, u1 = u + b / 2, pf = o.bogen ? Math.min(o.bogen, b / 2) : 0, hk = h - pf; // hk = Höhe bis zum Kämpfer
		const umriss = (e, yo = 0) => pf ? [[u0 - e, y - e + yo], [u1 + e, y - e + yo], ...bogen(u0 - e, u1 + e, y + hk, pf + e * (pf >= b / 2 - 1e-6 ? 1 : 0.6)).map(p => [p[0], p[1]])] : [[u0 - e, y - e + yo], [u1 + e, y - e + yo], [u1 + e, y + h + e], [u0 - e, y + h + e]];
		if (o.fasche) this.form(o.fasche.mat || 'backstein', umriss(o.fasche.b ?? 0.16, o.fasche.unten ? 0 : (o.fasche.b ?? 0.16)), null, o.fasche.farbe || '#ffffff', 0.025);
		this.form('farbe', umriss(rb), null, R, 0.04);
		this.form(o.licht ? 'licht' : 'glas', umriss(0), null, o.glas ?? '#7e96a8', 0.055);
		const [sn, sw] = o.spr || [1, 0], sd = 0.022;
		for (let i = 1; i <= sn; i++) { const su = u0 + b * i / (sn + 1); this.recht('farbe', su - sd, su + sd, y, y + hk + (pf ? pf * 0.9 : 0), R, 0.065); }
		for (let i = 1; i <= sw; i++) { const sy = y + hk * i / (sw + 1); this.recht('farbe', u0, u1, sy - sd, sy + sd, R, 0.065); }
		if (pf && sw) this.recht('farbe', u0, u1, y + hk - sd, y + hk + sd, R, 0.065);
		if (o.bank !== 0) this.B.kasten('farbe', ...this.xz(u, 0.07), this.y0 + y - rb - 0.05, b + 0.3, 0.16, 0.05, this.dreh(), o.bank || '#d8d4ca');
		if (o.kasten) this.recht('farbe', u0 - 0.12, u1 + 0.12, y + h + 0.06, y + h + 0.28, o.kasten, 0.07);
		if (o.laeden) for (const s of [-1, 1]) { const a = s < 0 ? u0 - rb - b / 2 - 0.02 : u1 + rb + 0.02; this.recht('farbe', a, a + b / 2, y - 0.02, y + hk + pf * 0.5, o.laeden, 0.05); for (let k = 1; k < 7; k++) this.recht('farbe', a + 0.04, a + b / 2 - 0.04, y + (hk + pf * 0.5) * k / 7 - 0.012, y + (hk + pf * 0.5) * k / 7 + 0.012, '#1d3a24', 0.06); }
	}
	// Tür: Zarge, Blatt (Holz oder Farbe), optional Rundbogen, Glasfelder oben, Griff, Stufe
	tuer(u, b, h, o = {}) {
		const u0 = u - b / 2, u1 = u + b / 2, pf = o.bogen ? Math.min(o.bogen, b / 2) : 0, hk = h - pf, y = o.y || 0;
		const umriss = e => pf ? [[u0 - e, y], [u1 + e, y], ...bogen(u0 - e, u1 + e, y + hk, pf + e)] : [[u0 - e, y], [u1 + e, y], [u1 + e, y + h + e], [u0 - e, y + h + e]];
		if (o.fasche) this.form(o.fasche.mat || 'backstein', umriss(o.fasche.b ?? 0.2), null, o.fasche.farbe || '#ffffff', 0.025);
		this.form('farbe', umriss(0.07), null, o.rahmen ?? '#e9e6dc', 0.04);
		this.form(o.mat || 'farbe', umriss(0), null, o.farbe ?? '#5a3a26', 0.055);
		if (o.glas) { const g0 = y + hk * (1 - o.glas), n = o.felder || 2; for (let i = 0; i < n; i++) { const a = u0 + 0.12 + (b - 0.24) * i / n + 0.03, e = u0 + 0.12 + (b - 0.24) * (i + 1) / n - 0.03; this.form(o.licht ? 'licht' : 'glas', pf ? [[a, g0], [e, g0], ...bogen(u0 + 0.12, u1 - 0.12, y + hk, pf - 0.12).filter(p => p[0] >= a - 0.001 && p[0] <= e + 0.001)] : [[a, g0], [e, g0], [e, y + h - 0.14], [a, y + h - 0.14]], null, '#7e96a8', 0.065); } }
		if (o.fuellung) for (const [f0, f1] of o.fuellung) this.recht('farbe', u0 + 0.14, u1 - 0.14, y + hk * f0, y + hk * f1, o.fuellFarbe || '#3a2618', 0.062);
		this.B.kasten('farbe', ...this.xz(u + b / 2 - 0.12, 0.09), this.y0 + y + 1.0, 0.04, 0.05, 0.14, this.dreh(), o.griff || '#c9c5b8');
		if (o.kranz) { const m = this.P(u, y + hk * 0.72, 0.09); this.B.ring('farbe', m, this.N, 0.19, 0.07, '#7a3b33'); }
	}
	// Brettertor: Fläche aus Brettern mit Rahmen und Querriegeln
	tor(u0, u1, y0, y1, o = {}) {
		this.recht('holz', u0, u1, y0, y1, o.farbe || '#6d5b49', 0.05);
		const f = o.rahmen || '#3d3027';
		for (const yy of [y0 + 0.25, (y0 + y1) / 2, y1 - 0.25]) this.recht('farbe', u0, u1, yy - 0.06, yy + 0.06, f, 0.07);
		const n = o.fluegel || 2; for (let i = 0; i <= n; i++) { const su = u0 + (u1 - u0) * i / n; this.recht('farbe', su - 0.05, su + 0.05, y0, y1, f, 0.075); }
	}
	xz(u, ab = 0) { return [this.ax + this.ex * u + this.nx * ab, this.az + this.ez * u + this.nz * ab]; }
	dreh() { return Math.atan2(-this.ez, this.ex) / GRAD; }
}

// ---------- Bau: ein Hof (alle Sammler, Sperren, Helfer) ----------
export class Bau {
	constructor() { this.S = {}; this.sperren = new Sperren(); this.dazu = []; }
	s(mat) { return this.S[mat] || (this.S[mat] = new Sammler()); }
	// senkrechte Wandfläche zwischen zwei Punkten (Weltmaß), nach = [nx, nz] Außenseite
	wand(mat, ax, az, bx, bz, y0, y1, farbe, nach) { const w = new Wand(this, ax, az, bx, bz, y0, nach); w.recht(mat, 0, w.l, 0, y1 - y0, farbe); return w; }
	// Kasten: Mitte (x, z), Unterkante y0, Länge l längs der Drehrichtung, Breite b, Höhe h
	kasten(mat, x, z, y0, l, b, h, dreh, farbe, o = {}) {
		// Z-Fighting-Schutz (15.12.2026): Quader, die Seitenflächen oder Oberkanten teilen (Treppenstufen, Pfeiler an Mauern), bekommen je einen eigenen Einzug von 0 bis 4,2 mm,
		// damit ihre Flächen nie exakt in einer Ebene liegen (die Unterkante bleibt, die Kollision rechnet mit dem Original).
		const kk = this.nKasten = (this.nKasten || 0) + 1, ins = ((kk * 5) % 7) * 0.0007, ls = l, bs = b; l -= ins * 2; b -= ins * 2; h -= ins;
		const a = dreh * GRAD, lx = Math.cos(a) * l / 2, lz = -Math.sin(a) * l / 2, qx = Math.sin(a) * b / 2, qz = Math.cos(a) * b / 2, m = MASS[mat] || MASS.farbe, S = this.s(mat);
		const e = [[x - lx - qx, z - lz - qz], [x + lx - qx, z + lz - qz], [x + lx + qx, z + lz + qz], [x - lx + qx, z - lz + qz]], len = [l, b, l, b];
		for (let i = 0; i < 4; i++) { const p = e[i], q = e[(i + 1) % 4]; S.vier([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y0 + h, q[1]], [p[0], y0 + h, p[1]], [0, y0 / m[1]], [len[i] / m[0], y0 / m[1]], [len[i] / m[0], (y0 + h) / m[1]], [0, (y0 + h) / m[1]], farbe, [(p[0] + q[0]) / 2 - x, 0, (p[1] + q[1]) / 2 - z]); }
		const fo = o.oben || farbe, mo = o.matOben ? this.s(o.matOben) : S, mm = MASS[o.matOben || mat] || MASS.farbe;
		if (o.deckel !== 0) mo.vier([e[0][0], y0 + h, e[0][1]], [e[1][0], y0 + h, e[1][1]], [e[2][0], y0 + h, e[2][1]], [e[3][0], y0 + h, e[3][1]], [0, 0], [l / mm[0], 0], [l / mm[0], b / mm[1]], [0, b / mm[1]], fo, [0, 1, 0]);
		if (o.unten) S.vier([e[0][0], y0, e[0][1]], [e[1][0], y0, e[1][1]], [e[2][0], y0, e[2][1]], [e[3][0], y0, e[3][1]], [0, 0], [l / m[0], 0], [l / m[0], b / m[1]], [0, b / m[1]], o.unten === 1 ? farbe : o.unten, [0, -1, 0]);
		if (o.sperre) this.sperren.kasten(x, z, ls / 2, bs / 2, dreh, o.sperre === 1 ? { haus: true, oben: y0 + h + 0.3 } : o.sperre);
		return e;
	}
	// Balken zwischen zwei Raumpunkten (Strebe, Geländer, Sparren): Querschnitt b × h
	balken(mat, a, b, br, ho, farbe) {
		const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 0.001; d.multiplyScalar(1 / l);
		const q = new THREE.Vector3(-d.z, 0, d.x); if (q.lengthSq() < 1e-6) q.set(1, 0, 0); q.normalize(); const o = new THREE.Vector3().crossVectors(d, q).normalize();
		const S = this.s(mat), m = MASS[mat] || MASS.farbe, P = (t, s1, s2) => [a[0] + d.x * t + q.x * s1 * br / 2 + o.x * s2 * ho / 2, a[1] + d.y * t + q.y * s1 * br / 2 + o.y * s2 * ho / 2, a[2] + d.z * t + q.z * s1 * br / 2 + o.z * s2 * ho / 2];
		for (const [s1, s2, n] of [[1, 0, q], [-1, 0, q.clone().negate()], [0, 1, o], [0, -1, o.clone().negate()]]) {
			const c = s1 ? [[s1, -1], [s1, 1]] : [[-1, s2], [1, s2]];
			S.vier(P(0, ...c[0]), P(l, ...c[0]), P(l, ...c[1]), P(0, ...c[1]), [0, 0], [l / m[0], 0], [l / m[0], 0.15], [0, 0.15], farbe, [n.x, n.y, n.z]);
		}
	}
	// Säule/Kegel/Topf: Mitte (x, z), Unterkante y0, Radius unten r0, oben r1
	zyl(mat, x, z, y0, r0, r1, h, n, farbe, o = {}) {
		const S = this.s(mat), m = MASS[mat] || MASS.farbe;
		for (let k = 0; k < n; k++) {
			const w0 = k / n * Math.PI * 2, w1 = (k + 1) / n * Math.PI * 2, c0 = Math.cos(w0), s0 = Math.sin(w0), c1 = Math.cos(w1), s1 = Math.sin(w1), u0 = w0 * r0 / m[0], u1 = w1 * r0 / m[0];
			S.vier([x + c0 * r0, y0, z + s0 * r0], [x + c1 * r0, y0, z + s1 * r0], [x + c1 * r1, y0 + h, z + s1 * r1], [x + c0 * r1, y0 + h, z + s0 * r1], [u0, y0 / m[1]], [u1, y0 / m[1]], [u1, (y0 + h) / m[1]], [u0, (y0 + h) / m[1]], farbe, [c0 + c1, 0.001, s0 + s1]);
			if (o.deckel !== 0 && r1 > 0.001) (o.matOben ? this.s(o.matOben) : S).drei([x, y0 + h, z], [x + c0 * r1, y0 + h, z + s0 * r1], [x + c1 * r1, y0 + h, z + s1 * r1], [0.5, 0.5], [0.5 + c0 * 0.5, 0.5 + s0 * 0.5], [0.5 + c1 * 0.5, 0.5 + s1 * 0.5], o.oben || farbe, [0, 1, 0]);
		}
		if (o.sperre) this.sperren.kreis(x, z, Math.max(r0, r1), o.sperre === 1 ? { haus: true, oben: y0 + h + 0.3 } : o.sperre);
	}
	// flacher Ring (Kranz) um den Punkt m in der Ebene mit Richtung n
	ring(mat, m, n, r, dick, farbe) {
		const S = this.s(mat), N = new THREE.Vector3(n[0], n[1], n[2]).normalize(), a = new THREE.Vector3(0, 1, 0), b = new THREE.Vector3().crossVectors(N, a).normalize();
		const P = (w, rr) => [m[0] + (a.x * Math.sin(w) + b.x * Math.cos(w)) * rr, m[1] + (a.y * Math.sin(w) + b.y * Math.cos(w)) * rr, m[2] + (a.z * Math.sin(w) + b.z * Math.cos(w)) * rr];
		for (let k = 0; k < 12; k++) { const w0 = k / 12 * 6.2832, w1 = (k + 1) / 12 * 6.2832; S.vier(P(w0, r - dick / 2), P(w1, r - dick / 2), P(w1, r + dick / 2), P(w0, r + dick / 2), [0, 0], [1, 0], [1, 1], [0, 1], farbe, n); }
	}
	// freie Fläche aus vier Raumpunkten; Bildstellen längs a→b und a→d in Metern
	flaeche(mat, a, b, c, d, farbe, nach = null) {
		const m = MASS[mat] || MASS.farbe, lu = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), lv = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
		this.s(mat).vier(a, b, c, d, [0, 0], [lu / m[0], 0], [lu / m[0], lv / m[1]], [0, lv / m[1]], farbe, nach);
	}
	// Bodenfläche: Vieleck [[x, z], …], dem Boden angeschmiegt (hoehe(x, z)), in Dreiecke ≤ teil Meter geteilt.
	// o = { mdreh: Muster drehen (Grad), fleck: zweite Farbe für weiche Flecken, fleckMass, loecher }
	boden(mat, vieleck, hoehe, farbe, o = {}) {
		const V = p => new THREE.Vector2(p[0], p[1]), k = vieleck.map(V), L = (o.loecher || []).map(l => l.map(V));
		if (THREE.ShapeUtils.isClockWise(k)) k.reverse(); for (const l of L) if (!THREE.ShapeUtils.isClockWise(l)) l.reverse();
		const alle = k.concat(...L); let D = THREE.ShapeUtils.triangulateShape(k, L).map(d => d.map(i => [alle[i].x, alle[i].y]));
		const teil = o.teil || 3;
		for (let runde = 0; runde < 14; runde++) {
			const neu = []; let geteilt = false;
			for (const d of D) {
				let lang = 0, wo = 0; for (let i = 0; i < 3; i++) { const l = Math.hypot(d[i][0] - d[(i + 1) % 3][0], d[i][1] - d[(i + 1) % 3][1]); if (l > lang) { lang = l; wo = i; } }
				if (lang <= teil) { neu.push(d); continue; }
				const p = d[wo], q = d[(wo + 1) % 3], r = d[(wo + 2) % 3], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; neu.push([p, m, r], [m, q, r]); geteilt = true;
			}
			D = neu; if (!geteilt) break;
		}
		const S = this.s(mat), m = MASS[mat] || MASS.farbe, w = (o.mdreh || 0) * GRAD, mc = Math.cos(w), ms = Math.sin(w), f1 = new THREE.Color(farbe), f2 = o.fleck ? new THREE.Color(o.fleck) : null, fm = o.fleckMass || 4, f = new THREE.Color(), yo = o.y ?? 0.02;
		const merk = new Map(), ecke = p => {
			const key = Math.round(p[0] * 100) + ',' + Math.round(p[1] * 100); let i = merk.get(key); if (i !== undefined) return i;
			if (f2) { const t = rausch(p[0] / fm, p[1] / fm) * 0.6 + rausch(p[0] / fm * 2.7 + 9, p[1] / fm * 2.7) * 0.4; f.copy(f1).lerp(f2, Math.min(1, Math.max(0, (t - 0.3) * 1.9))); } else f.copy(f1);
			i = S.ecke([p[0], hoehe(p[0], p[1]) + yo, p[1]], [0, 1, 0], [(p[0] * mc - p[1] * ms) / m[0], (p[0] * ms + p[1] * mc) / m[1]], f); merk.set(key, i); return i;
		};
		for (const d of D) { const a = ecke(d[0]), b = ecke(d[1]), c = ecke(d[2]), A = S.p, ux = A[b * 3] - A[a * 3], uz = A[b * 3 + 2] - A[a * 3 + 2], vx = A[c * 3] - A[a * 3], vz = A[c * 3 + 2] - A[a * 3 + 2]; if (uz * vx - ux * vz > 0) S.i.push(a, b, c); else S.i.push(a, c, b); }
	}
	// fertige Gitter (eins je Oberfläche) in eine Gruppe; schatten = werfen Häuser/Mauern Schatten?
	gruppe(stoffe, name, schatten = true) {
		const g = new THREE.Group(); g.name = name;
		entzerreGruppen(Object.values(this.S).map(S => ({ fl: S.fl, pos: S.p }))); // Z-Fighting (Auftrag 11): Flächen aller Oberflächen, die in einer Ebene liegen, um 1,8 cm staffeln
		for (const mat in this.S) { const S = this.S[mat]; if (!S.z) continue; const m = new THREE.Mesh(S.geo(), stoffe[mat] || stoffe.farbe); m.name = name + '-' + mat; m.receiveShadow = true; m.castShadow = schatten && !BILDER[mat]?.boden && mat !== 'glas' && mat !== 'licht'; g.add(m); }
		for (const o of this.dazu) g.add(o);
		this.S = {}; this.dazu = [];
		return g;
	}
}

// ---------- Haus mit Satteldach ----------
// o = { x, z (Mitte), l (längs des Firsts), b, dreh (Grad), y (Fuß), tr (Traufe), fi (First), mat, farbe (je Seite möglich: { s0, s1, v0, v1 }),
//       giebel: { mat, farbe } (Giebeldreiecke), dach: { mat, farbe, ue, ug, unter }, sockel: { mat, farbe, h }, loecher: { s0: [[[u, y], …]], … },
//       ohne: 's0v1' (Wände weglassen), sperre: 0 | 1 | [[u0, u1, v0, v1], …] (Hausmaß: u längs ab Mitte, v quer ab Mitte) }
// Seiten: s0 = Längswand bei −b/2, s1 = bei +b/2, v0 = Giebel bei −l/2, v1 = bei +l/2. Rückgabe: { W: { s0, s1, v0, v1 }, P, dach(seite, u, s, hoch) }
export function haus(B, o) {
	const a = (o.dreh || 0) * GRAD, L = [Math.cos(a), -Math.sin(a)], Q = [Math.sin(a), Math.cos(a)], hl = o.l / 2, hb = o.b / 2, y = o.y, tr = o.tr, fi = o.fi;
	const P = (u, v, h = 0) => [o.x + L[0] * u + Q[0] * v, y + h, o.z + L[1] * u + Q[1] * v], xz = (u, v) => { const p = P(u, v); return [p[0], p[2]]; };
	const von = (k, was, std) => was && typeof was === 'object' && !was.isColor && (was.s0 !== undefined || was.s1 !== undefined || was.v0 !== undefined || was.v1 !== undefined || was.alle !== undefined) ? (was[k] ?? was.alle ?? std) : (was ?? std);
	const ecken = { s1: [xz(-hl, hb), xz(hl, hb), Q], s0: [xz(hl, -hb), xz(-hl, -hb), [-Q[0], -Q[1]]], v1: [xz(hl, hb), xz(hl, -hb), L], v0: [xz(-hl, -hb), xz(-hl, hb), [-L[0], -L[1]]] };
	const W = {}, tief = o.tief ?? 0.4;
	for (const k in ecken) {
		const [p, q, n] = ecken[k], w = W[k] = new Wand(B, p[0], p[1], q[0], q[1], y, n);
		if ((o.ohne || '').includes(k)) continue;
		const mat = von(k, o.mat, 'putz'), farbe = von(k, o.farbe, '#ffffff'), giebel = k[0] === 'v', lo = o.loecher?.[k];
		const umriss = giebel ? [[0, -tief], [w.l, -tief], [w.l, tr], [w.l / 2, fi], [0, tr]] : [[0, -tief], [w.l, -tief], [w.l, tr], [0, tr]];
		const gi = giebel && o.giebel ? (o.giebel[k] || (o.giebel.mat || o.giebel.farbe ? o.giebel : null)) : null; // Giebeldreieck anders verkleidet (für beide oder je Giebel)
		if (gi) { w.form(mat, [[0, -tief], [w.l, -tief], [w.l, tr], [0, tr]], lo, farbe); w.form(gi.mat || mat, [[0, tr], [w.l, tr], [w.l / 2, fi]], gi.loecher || null, gi.farbe || farbe); }
		else w.form(mat, umriss, lo, farbe);
		if (o.sockel) w.recht(o.sockel.mat || 'putz', 0, w.l, -tief, o.sockel.h, o.sockel.farbe || '#8a8478', 0.02);
	}
	// Dach: zwei Flächen mit Überstand, Unterseite, Traufbrett und Ortgang
	const D = o.dach || {}, ue = D.ue ?? 0.4, ug = D.ug ?? 0.3, st = (fi - tr) / hb, dm = D.mat || 'ziegel', df = D.farbe || '#ffffff', mm = MASS[dm], lang = Math.hypot(hb + ue, (hb + ue) * st), dick = 0.14;
	if (!o.ohneDach) for (const s of [-1, 1]) {
		const ty = tr - ue * st, tv = s * (hb + ue), nach = [Q[0] * s * st, 1, Q[1] * s * st], S = B.s(dm);
		S.vier(P(-hl - ug, tv, ty + 0.03), P(hl + ug, tv, ty + 0.03), P(hl + ug, 0, fi - tr + tr + 0.03), P(-hl - ug, 0, fi + 0.03), [0, 0], [(o.l + 2 * ug) / mm[0], 0], [(o.l + 2 * ug) / mm[0], lang / mm[1]], [0, lang / mm[1]], df, nach);
		B.s('farbe').vier(P(-hl - ug, tv, ty - dick), P(hl + ug, tv, ty - dick), P(hl + ug, 0, fi - dick), P(-hl - ug, 0, fi - dick), [0, 0], [1, 0], [1, 1], [0, 1], D.unter || '#6b5646', [-nach[0], -1, -nach[2]]);
		B.s('farbe').vier(P(-hl - ug, tv, ty - dick), P(hl + ug, tv, ty - dick), P(hl + ug, tv, ty + 0.03), P(-hl - ug, tv, ty + 0.03), [0, 0], [1, 0], [1, 1], [0, 1], D.kante || '#4a4039', [Q[0] * s, 0, Q[1] * s]);
		for (const e of [-1, 1]) B.s('farbe').vier(P(e * (hl + ug), tv, ty - dick), P(e * (hl + ug), 0, fi - dick), P(e * (hl + ug), 0, fi + 0.03), P(e * (hl + ug), tv, ty + 0.03), [0, 0], [1, 0], [1, 1], [0, 1], D.kante || '#4a4039', [L[0] * e, 0, L[1] * e]);
		if (D.rinne !== 0) B.balken('farbe', P(-hl - ug, tv + s * 0.06, ty - 0.02), P(hl + ug, tv + s * 0.06, ty - 0.02), 0.12, 0.1, D.rinne || '#8a8e90');
	}
	if (!o.ohneDach && D.first !== 0) B.balken(dm, P(-hl - ug, 0, fi + 0.05), P(hl + ug, 0, fi + 0.05), 0.3, 0.12, D.firstFarbe || df);
	// Sperre: ganzer Grundriss oder einzelne Felder (für Durchfahrten)
	const obj = { haus: true, oben: y + fi + 1.5 };
	if (o.sperre === undefined || o.sperre === 1) B.sperren.vieleck([...xz(-hl, -hb), ...xz(hl, -hb), ...xz(hl, hb), ...xz(-hl, hb)], obj);
	else if (Array.isArray(o.sperre)) for (const [u0, u1, v0, v1] of o.sperre) { const m = xz((u0 + u1) / 2, (v0 + v1) / 2); B.sperren.kasten(m[0], m[1], (u1 - u0) / 2, (v1 - v0) / 2, o.dreh || 0, obj); }
	return { W, P, xz, L, Q, o, obj,
		// Punkt auf der Dachfläche: seite ±1 (= ±Q), u längs ab Mitte, s = waagerechter Abstand vom First, hoch = Abstand über der Dachhaut
		dach: (seite, u, s, hoch = 0.05) => P(u, seite * s, fi - s * st + hoch), neigung: st };
}
// Dachfenster oder Solarfeld auf einer Dachfläche eines Hauses H: u0..u1 längs, s0..s1 Abstand vom First
export function dachfeld(B, H, seite, u0, u1, s0, s1, mat, farbe, hoch = 0.07) {
	B.s(mat).vier(H.dach(seite, u0, s1, hoch), H.dach(seite, u1, s1, hoch), H.dach(seite, u1, s0, hoch), H.dach(seite, u0, s0, hoch), [0, 0], [1, 0], [1, 1], [0, 1], farbe, [H.Q[0] * seite * H.neigung, 1, H.Q[1] * seite * H.neigung]);
}
// Schleppgaube: sitzt bei u (längs) auf der Dachseite, Front im Abstand s vom First; Wangen und Front aus mat, kleines Flachdach
export function gaube(B, H, seite, u, breite, s, hoehe, o = {}) {
	const st = H.neigung, fi = H.o.fi, y0 = fi - s * st, yt = y0 + hoehe, s1 = Math.max(0.1, s - hoehe / st), mat = o.mat || 'schiefer', f = o.farbe || '#ffffff', u0 = u - breite / 2, u1 = u + breite / 2;
	const P = (uu, ss, yy) => H.P(uu, seite * ss, yy), nQ = [H.Q[0] * seite, 0, H.Q[1] * seite];
	B.flaeche(mat, P(u0, s, y0), P(u1, s, y0), P(u1, s, yt), P(u0, s, yt), f, nQ);
	for (const [uu, e] of [[u0, -1], [u1, 1]]) B.s(mat).drei(P(uu, s, y0), P(uu, s, yt), P(uu, s1, yt), [0, 0], [0, 0.5], [0.6, 0.5], f, [H.L[0] * e, 0, H.L[1] * e]);
	const dm = o.dach || 'ziegel', ue = 0.25;
	B.flaeche(dm, P(u0 - 0.15, s + ue, yt + 0.02), P(u1 + 0.15, s + ue, yt + 0.02), P(u1 + 0.15, s1 - 0.3, yt + 0.2), P(u0 - 0.15, s1 - 0.3, yt + 0.2), o.dachFarbe || '#ffffff', [nQ[0] * 0.2, 1, nQ[2] * 0.2]);
	B.flaeche('farbe', P(u0 - 0.15, s + ue, yt - 0.06), P(u1 + 0.15, s + ue, yt - 0.06), P(u1 + 0.15, s + ue, yt + 0.02), P(u0 - 0.15, s + ue, yt + 0.02), '#4a4039', nQ);
	// Fenster in der Front
	const w = new Wand(B, ...(seite > 0 ? [P(u0, s, 0)[0], P(u0, s, 0)[2], P(u1, s, 0)[0], P(u1, s, 0)[2]] : [P(u1, s, 0)[0], P(u1, s, 0)[2], P(u0, s, 0)[0], P(u0, s, 0)[2]]), H.o.y + y0, [nQ[0], nQ[2]]);
	w.fenster(breite / 2, 0.22, breite - 0.5, hoehe - 0.42, { rahmen: o.rahmen || '#f1efe8', spr: o.spr || [1, 0], bank: 0, licht: o.licht });
}

// Zaun entlang einer Linie [[x, z], …], dem Boden folgend. o = { h, art: 'latten' | 'stab' | 'bretter' | 'draht', farbe, pfosten, feld, mat, sperre: 0 }
export function zaun(B, hoehe, punkte, o = {}) {
	const h = o.h || 1.1, f = o.farbe || '#8d8575', fp = o.pfosten || f, feld = o.feld || 2.2, art = o.art || 'latten', mat = o.mat || (art === 'stab' || art === 'draht' ? 'farbe' : 'holz');
	for (let k = 0; k < punkte.length - 1; k++) {
		const [ax, az] = punkte[k], [bx, bz] = punkte[k + 1], l = Math.hypot(bx - ax, bz - az) || 0.01, n = Math.max(1, Math.round(l / feld)), dreh = Math.atan2(-(bz - az), bx - ax) / GRAD;
		for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; B.kasten(art === 'stab' || art === 'draht' ? 'farbe' : 'holz', x, z, hoehe(x, z) - 0.1, 0.09, 0.09, h + 0.18, dreh, fp); }
		for (let i = 0; i < n; i++) {
			const x0 = ax + (bx - ax) * i / n, z0 = az + (bz - az) * i / n, x1 = ax + (bx - ax) * (i + 1) / n, z1 = az + (bz - az) * (i + 1) / n, y0 = hoehe(x0, z0), y1 = hoehe(x1, z1), ll = l / n;
			const P = (t, y) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + y, z0 + (z1 - z0) * t], S = B.s(mat), nach = [bz - az, 0, -(bx - ax)];
			const streifen = (t0, t1, ya, yb, farbe = f) => S.vier(P(t0, ya), P(t1, ya), P(t1, yb), P(t0, yb), [t0 * ll / 2, ya / 2], [t1 * ll / 2, ya / 2], [t1 * ll / 2, yb / 2], [t0 * ll / 2, yb / 2], farbe, nach);
			if (art === 'bretter') streifen(0, 1, 0.05, h);
			else { for (const yy of art === 'draht' ? [h - 0.04] : [0.22, h - 0.2]) streifen(0, 1, yy - 0.035, yy + 0.035, art === 'latten' ? fp : f); }
			if (art === 'latten') { const m = Math.max(2, Math.round(ll / 0.13)); for (let j = 0; j < m; j++) streifen((j + 0.18) / m, (j + 0.82) / m, 0.06, h - (j % 2) * 0.015); }
			if (art === 'stab') { const m = Math.max(2, Math.round(ll / 0.11)); for (let j = 1; j < m; j++) streifen(j / m - 0.008 / ll, j / m + 0.008 / ll, 0.1, h - 0.03); }
			if (art === 'draht') { const m = Math.max(2, Math.round(ll / 0.3)); for (let j = 1; j < m; j++) streifen(j / m - 0.006 / ll, j / m + 0.006 / ll, 0.03, h); for (let q = 1; q < 5; q++) streifen(0, 1, h * q / 5 - 0.006, h * q / 5 + 0.006); }
		}
		if (o.sperre !== 0) B.sperren.strecke(ax, az, bx, bz, 0.07, { zaun: true, top: Math.max(hoehe(ax, az), hoehe(bx, bz)) + h, oben: Math.max(hoehe(ax, az), hoehe(bx, bz)) + h });
	}
}
