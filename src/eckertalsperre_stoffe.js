// Eckertalsperre: gemalte Oberflächen und Stoffe (31.12.2026). Alles entsteht im Code (CanvasTexture), keine Fotos, keine Dateien.
// Farben nach Fotos (Wikimedia Commons, nur angesehen): Beton der Luftseite dunkelgrau mit grünlichem Belag, Krone und Brüstungen graubraun mit
// Betonierfugen und hellen Ausblühungen, Wasserseite mit hellem Streifen im Absenkbereich, Schieberhaus weißer Putz mit dunklem Ziegeldach, Fahrbahn Asphalt.
// Alle Stoffe sind MeshStandardMaterial (schnee.js legt Schnee auf waagerechte Flächen).
import * as THREE from 'three';
import { zufall } from './hoefe/bau.js';

const flecken = (x, b, h, n, farbe, r, r0, r1, sy = 1) => { // weiche Flecken, über den Rand hinweg wiederholt (sy > 1: hochgezogene Schlieren)
	for (let i = 0; i < n; i++) {
		const px = r() * b, py = r() * h, rr = r0 + r() * (r1 - r0);
		for (const ox of [-b, 0, b]) for (const oy of [-h, 0, h]) {
			if (px + ox + rr < 0 || px + ox - rr > b || py + oy + rr * sy < 0 || py + oy - rr * sy > h) continue;
			x.save(); x.translate(px + ox, py + oy); x.scale(1, sy);
			const g = x.createRadialGradient(0, 0, 0, 0, 0, rr); g.addColorStop(0, farbe); g.addColorStop(1, farbe.replace(/[\d.]+\)$/, '0)'));
			x.fillStyle = g; x.fillRect(-rr, -rr, rr * 2, rr * 2); x.restore();
		}
	}
};
const korn = (x, b, h, st, r) => { const d = x.getImageData(0, 0, b, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const k = (r() - 0.5) * st; p[i] += k; p[i + 1] += k; p[i + 2] += k; } x.putImageData(d, 0, 0); };
// waagerechte Betonierfugen (Lagen) und senkrechte Blockfugen
const fugen = (x, g, lagen, spalten, farbe, r) => {
	x.fillStyle = farbe;
	for (let j = 0; j < lagen; j++) { const y = j * g / lagen + (r() - 0.5) * 1.5; x.fillRect(0, y, g, (1.5 + r() * 1.2) * g / 512); }
	for (let i = 0; i < spalten; i++) x.fillRect(i * g / spalten + (r() - 0.5) * 2, 0, 1.6 * g / 512, g);
};

const BILDER = {
	// Luftseite: dunkler, grünlich-grauer Beton, Fugen alle 1,5 m, senkrechte Wasserschlieren
	betonLuft: { g: 1024, mass: [12, 6], rau: 0.96, male(x, g, r) {
		x.fillStyle = '#5d5f58'; x.fillRect(0, 0, g, g);
		for (let j = 0; j < 4; j++) { const c = 88 + (r() - 0.5) * 12; x.fillStyle = `rgba(${c},${c + 2},${c - 6},0.35)`; x.fillRect(0, j * g / 4, g, g / 4); }
		flecken(x, g, g, 90, 'rgba(36,44,34,0.30)', r, 14, 60, 3.2); flecken(x, g, g, 60, 'rgba(20,24,18,0.22)', r, 4, 14, 4); flecken(x, g, g, 26, 'rgba(150,152,140,0.20)', r, 10, 34, 2.4);
		flecken(x, g, g, 16, 'rgba(86,110,60,0.20)', r, 12, 40, 1.4); flecken(x, g, g, 8, 'rgba(120,96,70,0.14)', r, 12, 30, 2);
		fugen(x, g, 4, 1, 'rgba(22,24,22,0.7)', r); korn(x, g, g, 20, r);
	} },
	// Krone, Brüstung, Kopfband: helleres Graubraun, Fugen je Meter, helle Ausblühungen und Moosnester
	betonKopf: { g: 1024, mass: [8, 4], rau: 0.93, male(x, g, r) {
		x.fillStyle = '#8f897c'; x.fillRect(0, 0, g, g);
		for (let j = 0; j < 4; j++) { const c = (r() - 0.5) * 14; x.fillStyle = `rgba(${130 + c},${122 + c},${108 + c},0.30)`; x.fillRect(0, j * g / 4, g, g / 4); }
		flecken(x, g, g, 90, 'rgba(70,62,52,0.26)', r, 10, 50, 1.8); flecken(x, g, g, 120, 'rgba(50,44,36,0.3)', r, 3, 9, 2.5); flecken(x, g, g, 30, 'rgba(206,204,194,0.30)', r, 8, 34, 1.6);
		flecken(x, g, g, 14, 'rgba(84,112,58,0.22)', r, 8, 22); fugen(x, g, 4, 2, 'rgba(22,20,16,0.85)', r);
		for (let i = 0; i < 700 * (g / 512) ** 2; i++) { x.fillStyle = `rgba(30,26,20,${0.35 + r() * 0.4})`; x.beginPath(); x.arc(r() * g, r() * g, 0.8 + r() * 2.2, 0, 6.3); x.fill(); } // Poren
		for (let i = 0; i < 900 * (g / 512) ** 2; i++) { x.fillStyle = `rgba(214,208,192,${0.25 + r() * 0.4})`; x.fillRect(r() * g, r() * g, 1 + r() * 3, 1 + r() * 2); } // Zuschlag (helle Körner)
		x.strokeStyle = 'rgba(30,28,24,0.55)'; x.lineWidth = 1.2; for (let i = 0; i < 9; i++) { let px = r() * g, py = r() * g; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 7; k++) { px += (r() - 0.5) * 30; py += 10 + r() * 24; x.lineTo(px, py); } x.stroke(); } // feine Risse
		korn(x, g, g, 44, r);
	} },
	// Wasserseite: graubraun, Fugen alle 1,5 m, Blockfugen alle 12 m, Flecken
	betonWasser: { g: 1024, mass: [12, 6], rau: 0.9, male(x, g, r) {
		x.fillStyle = '#7d786c'; x.fillRect(0, 0, g, g);
		flecken(x, g, g, 38, 'rgba(60,56,48,0.28)', r, 14, 46, 2.2); flecken(x, g, g, 24, 'rgba(184,180,166,0.22)', r, 10, 36, 1.8);
		fugen(x, g, 4, 1, 'rgba(30,28,24,0.6)', r); korn(x, g, g, 20, r);
	} },
	// Asphaltweg: dunkelgrau, grobes Korn, Risse, Flicken
	asphalt: { g: 256, mass: [3, 3], rau: 0.92, male(x, g, r) {
		x.fillStyle = '#58585a'; x.fillRect(0, 0, g, g);
		flecken(x, g, g, 24, 'rgba(36,36,38,0.34)', r, 14, 50); flecken(x, g, g, 16, 'rgba(120,120,118,0.20)', r, 10, 34);
		x.strokeStyle = 'rgba(28,28,30,0.7)'; x.lineWidth = 1.1; for (let i = 0; i < 5; i++) { let px = r() * g, py = r() * g; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 7; k++) { px += (r() - 0.4) * 24; py += (r() - 0.5) * 24; x.lineTo(px, py); } x.stroke(); }
		for (let i = 0; i < 900; i++) { const c = 70 + r() * 90 | 0; x.fillStyle = `rgba(${c},${c},${c},${0.25 + r() * 0.4})`; x.fillRect(r() * g, r() * g, 1 + r(), 1 + r()); }
		korn(x, g, g, 16, r);
	} },
	// Putz des Schieberhauses und des Kraftwerkhauses: gebrochenes Weiß, Schlieren
	putz: { g: 256, mass: [3, 3], rau: 0.9, male(x, g, r) {
		x.fillStyle = '#ecebe3'; x.fillRect(0, 0, g, g);
		flecken(x, g, g, 22, 'rgba(120,120,104,0.16)', r, 12, 44, 2.6); flecken(x, g, g, 10, 'rgba(90,110,70,0.12)', r, 10, 30, 1.6); korn(x, g, g, 10, r);
	} },
	// Dach: dunkle braungraue Biberschwänze, Moos
	ziegel: { g: 256, mass: [2.4, 2.4], rau: 0.84, male(x, g, r) {
		x.fillStyle = '#3d3532'; x.fillRect(0, 0, g, g);
		const n = 12, h = g / n;
		for (let j = 0; j < n; j++) for (let i = 0; i < 12; i++) { const c = 66 + (r() - 0.5) * 26; x.fillStyle = `rgb(${c + 10 | 0},${c - 4 | 0},${c - 10 | 0})`; x.fillRect(i * g / 12 + (j % 2) * g / 24 + 1, j * h + 1, g / 12 - 2, h - 1.5); }
		flecken(x, g, g, 16, 'rgba(70,96,56,0.22)', r, 10, 30); korn(x, g, g, 12, r);
	} },
	// freiliegender Uferrand im Absenkbereich: helle, trockene Steine und Kies, braune Erdstreifen
	kies: { g: 512, mass: [6, 6], rau: 1, male(x, g, r) {
		x.fillStyle = '#9c9484'; x.fillRect(0, 0, g, g);
		flecken(x, g, g, 40, 'rgba(120,98,70,0.28)', r, 20, 60); flecken(x, g, g, 34, 'rgba(206,200,184,0.30)', r, 12, 40); flecken(x, g, g, 20, 'rgba(60,52,42,0.20)', r, 10, 30);
		for (let i = 0; i < 1100; i++) { const c = 100 + r() * 110 | 0, w = 2 + r() * 8; x.fillStyle = `rgb(${c},${c - 6},${c - 18})`; x.beginPath(); x.ellipse(r() * g, r() * g, w, w * (0.5 + r() * 0.4), r() * 3, 0, 6.3); x.fill(); x.fillStyle = 'rgba(30,26,20,0.35)'; x.fillRect(0, 0, 0, 0); }
		korn(x, g, g, 22, r);
	} },
	// rot-weiß gestreift (Schranke, Absperrung): Streifen quer zur Länge
	rotweiss: { g: 128, mass: [1.2, 1.2], rau: 0.5, male(x, g) {
		const n = 6; for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? '#f1f0ea' : '#c8261c'; x.fillRect(i * g / n, 0, g / n, g); }
	} },
};

let CACHE = null;
export function talsperreStoffe(renderer, klein = false) {
	if (CACHE) return CACHE;
	const S = CACHE = {}, aniso = Math.min(klein ? 2 : 8, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
	const tex = name => {
		const B = BILDER[name], c = document.createElement('canvas'); c.width = c.height = B.g; B.male(c.getContext('2d'), B.g, zufall(name.length * 911 + name.charCodeAt(0) * 29 + name.charCodeAt(name.length - 1)));
		let bild = c;
		if (klein && B.g > 128) { bild = document.createElement('canvas'); bild.width = bild.height = c.width / 2; bild.getContext('2d').drawImage(c, 0, 0, bild.width, bild.height); }
		const t = new THREE.CanvasTexture(bild); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t;
	};
	for (const name in BILDER) { const B = BILDER[name]; S[name] = new THREE.MeshStandardMaterial({ map: tex(name), vertexColors: true, roughness: B.rau ?? 0.9, metalness: 0 }); S[name].userData.mass = B.mass; }
	for (const k of ['ziegel', 'betonKopf']) S[k].side = THREE.DoubleSide;
	S.kies.polygonOffset = true; S.kies.polygonOffsetFactor = -2; S.kies.polygonOffsetUnits = -2;
	S.asphalt.polygonOffset = true; S.asphalt.polygonOffsetFactor = -1; S.asphalt.polygonOffsetUnits = -1;
	const std = (farbe, o = {}) => new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.6, metalness: 0, vertexColors: true, ...o });
	S.stahl = std(0x6a7074, { roughness: 0.5, metalness: 0.55 }); S.schwarz = std(0x1f2022, { roughness: 0.7 });
	S.dunkel = std(0x151714, { roughness: 1 });                                // Schlitze, Öffnungen
	S.kupfer = std(0x5c9d8a, { roughness: 0.55, metalness: 0.35 });          // Patina-Blech am Kraftwerkhaus
	S.rahmen = std(0xe9e7df, { roughness: 0.5 });
	S.glas = std(0x35444e, { roughness: 0.16, metalness: 0.5, side: THREE.DoubleSide });
	S.felsen = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.97, metalness: 0 });
	S.schildBlau = std(0x2c5a95, { roughness: 0.5 }); S.schildWeiss = std(0xf2f1ec, { roughness: 0.55 });
	return S;
}
