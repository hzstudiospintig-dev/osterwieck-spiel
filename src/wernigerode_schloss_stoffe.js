// Schloss Wernigerode (31.12.2026): gemalte Oberflächen – alles im Code (CanvasTexture), keine Fotos.
// Farben und Muster nach angesehenen Fotos (siehe stand_wr_schloss.md); Farbwerte stehen oben in FARBEN, damit man sie an einer Stelle ändert.
// Ein Stoff je Oberfläche; Bildstellen in Weltmetern (userData.mass = Meter je Wiederholung), Eckfarben tönen ein (wie wernigerode_stoffe.js).
import * as THREE from 'three';
import { zufall } from './hoefe/bau.js';

export const FARBEN = {
	putzGrund: '#efe6d2',       // Putzwände (Vertexfarbe tönt dazu)
	bruchGrund: '#9a7a54',      // Bruchstein der Stützmauern
	schiefer: '#454b55',        // Schiefer der Türme und Hauptdächer
	ziegel: '#9a4d36',          // Ziegel der niedrigen Dächer
	pflaster: '#6d6a62',        // Hofpflaster
};

function korn(x, b, h, st, r) { const d = x.getImageData(0, 0, b, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const k = (r() - 0.5) * st; p[i] += k; p[i + 1] += k; p[i + 2] += k; } x.putImageData(d, 0, 0); }
function flecken(x, b, h, n, farbe, r, r0 = 8, r1 = 30) {
	for (let i = 0; i < n; i++) { const px = r() * b, py = r() * h, rr = r0 + r() * (r1 - r0); for (const ox of [-b, 0, b]) for (const oy of [-h, 0, h]) { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rr); g.addColorStop(0, farbe); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px + ox - rr, py + oy - rr, rr * 2, rr * 2); } }
}
// senkrechte Wasserstreifen (Regenspuren) für Putz und Stein
function streifen(x, b, h, n, farbe, r) { for (let i = 0; i < n; i++) { const px = r() * b, l = h * (0.2 + r() * 0.6), py = r() * h * 0.5, g = x.createLinearGradient(0, py, 0, py + l); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.3, farbe); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px, py, 2 + r() * 5, l); } }

export const BILDER = {
	// Putz: fast weiß mit Wolkigkeit, feinem Korn und Regenstreifen; die Eckfarbe der Wand tönt ihn
	sPutz: { g: 512, mass: [4, 4], rau: 0.95, male(x, g, r) {
		x.fillStyle = FARBEN.putzGrund; x.fillRect(0, 0, g, g);
		flecken(x, g, g, 46, 'rgba(120,104,80,0.12)', r, 20, 90); flecken(x, g, g, 30, 'rgba(255,255,250,0.18)', r, 20, 80); flecken(x, g, g, 16, 'rgba(70,86,50,0.10)', r, 14, 60);
		streifen(x, g, g, 26, 'rgba(70,60,48,0.13)', r);
		for (let i = 0; i < 1400; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,250,0.4)' : 'rgba(80,68,50,0.18)'; x.fillRect(r() * g, r() * g, 1.5, 1.5); }
		korn(x, g, g, 14, r);
	} },
	// Bruchstein der Substruktion und der Mauern: unregelmäßige Lagen, ocker bis rotbraun und grau, helle Fugen
	sBruch: { g: 512, mass: [3.6, 3.6], rau: 0.97, male(x, g, r) {
		// unregelmäßiges Schichtmauerwerk: Lagen verschieden hoch, Steine verschieden lang, Steinecken leicht verzogen, Farbe je Lage und je Stein wechselnd
		x.fillStyle = '#7b6a52'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g;) {
			const hh = 20 + r() * 38 + (r() < 0.12 ? 22 : 0), lage = (r() - 0.5) * 16; let u = -r() * 70;
			while (u < g) {
				const ww = 34 + r() * 110, t = r(), c = 160 + lage + (r() - 0.5) * 34, rot = t < 0.2 ? 14 : t < 0.32 ? 6 : 0, grau = t > 0.86 ? 14 : 0, gelb = t > 0.5 && t < 0.62 ? 8 : 0;
				x.fillStyle = `rgb(${c + 24 + rot - grau + gelb | 0},${c + 8 - rot / 3 - grau / 2 + gelb | 0},${c - 26 - rot / 2 + grau - gelb | 0})`;
				const j = () => (r() - 0.5) * 5, x0 = u + 2, y0 = y + 2, x1 = u + ww - 2, y1 = y + hh - 2;
				x.beginPath(); x.moveTo(x0 + j() + 2, y0 + j()); x.lineTo((x0 + x1) / 2 + j(), y0 + j() * 0.5); x.lineTo(x1 + j(), y0 + j() + 2); x.lineTo(x1 + j(), y1 + j()); x.lineTo((x0 + x1) / 2 + j(), y1 + j() * 0.5); x.lineTo(x0 + j() + 2, y1 + j()); x.closePath(); x.fill();
				x.fillStyle = 'rgba(255,248,230,0.1)'; x.fillRect(x0 + 4, y0 + 2, ww * 0.6, 2); x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(x0 + 6, y1 - 3, ww - 14, 2);
				if (r() < 0.25) { x.strokeStyle = 'rgba(40,30,20,0.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(x0 + r() * ww * 0.7, y0 + 3); x.lineTo(x0 + r() * ww * 0.7, y1 - 3); x.stroke(); }
				u += ww;
			}
			y += hh;
		}
		flecken(x, g, g, 16, 'rgba(60,78,44,0.13)', r, 20, 90); flecken(x, g, g, 14, 'rgba(255,240,210,0.12)', r, 30, 120); flecken(x, g, g, 14, 'rgba(30,24,18,0.13)', r, 30, 120); streifen(x, g, g, 22, 'rgba(30,26,20,0.16)', r); korn(x, g, g, 16, r);
	} },
	// Hausteinquader (Ecken, Gesimse, Portale, Zinnen): helleres Beige, regelmäßige Lagen
	sQuader: { g: 256, mass: [2.4, 2.4], rau: 0.9, male(x, g, r) {
		x.fillStyle = '#9d927c'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 42) for (let u = (y / 42 % 2) * 40 - 20; u < g; u += 80) { const c = 168 + r() * 34; x.fillStyle = `rgb(${c + 28 | 0},${c + 4 | 0},${c - 30 | 0})`; x.fillRect(u + 2, y + 2, 76, 38); x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(u + 2, y + 34, 76, 6); }
		flecken(x, g, g, 12, 'rgba(70,86,50,0.16)', r, 8, 30); korn(x, g, g, 16, r);
	} },
	// Schiefer: versetzte Reihen, bläulich dunkelgrau, Einzelplatten mit Kantenlicht
	sSchiefer: { g: 256, mass: [2, 2], rau: 0.85, male(x, g, r) {
		x.fillStyle = '#23272e'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 20) for (let u = (y / 20 % 2) * 11 - 11; u < g + 22; u += 22) {
			const c = 44 + r() * 28; x.fillStyle = `rgb(${c | 0},${c + 4 | 0},${c + 12 | 0})`; x.fillRect(u + 1, y + 1, 20, 18);
			x.fillStyle = 'rgba(255,255,255,0.07)'; x.fillRect(u + 1, y + 1, 20, 2); x.fillStyle = 'rgba(0,0,0,0.42)'; x.fillRect(u, y + 17, 22, 3);
		}
		flecken(x, g, g, 12, 'rgba(120,136,120,0.12)', r, 12, 50); korn(x, g, g, 10, r);
	} },
	// Biberschwanzziegel, rotbraun mit Moos- und Rußflecken
	sZiegel: { g: 256, mass: [2, 2], rau: 0.85, male(x, g, r) {
		x.fillStyle = '#7e3f2d'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 16) for (let u = (y / 16 % 2) * 8 - 8; u < g + 16; u += 16) { const c = r(); x.fillStyle = `rgb(${132 + c * 52 | 0},${62 + c * 28 | 0},${44 + c * 16 | 0})`; x.beginPath(); x.roundRect?.(u + 1, y, 14, 15, [0, 0, 6, 6]); if (!x.roundRect) x.rect(u + 1, y, 14, 15); x.fill(); x.fillStyle = 'rgba(0,0,0,0.32)'; x.fillRect(u + 1, y + 13, 14, 2); }
		flecken(x, g, g, 16, 'rgba(60,80,44,0.2)', r, 8, 36); flecken(x, g, g, 8, 'rgba(24,20,18,0.2)', r, 10, 40); korn(x, g, g, 14, r);
	} },
	// Kupfer, grün patiniert (Dachreiter, Turmspitzen, Regenrinnen)
	sKupfer: { g: 128, mass: [1.5, 1.5], rau: 0.5, male(x, g, r) { x.fillStyle = '#5f9d8a'; x.fillRect(0, 0, g, g); for (let u = 0; u < g; u += 16) { x.fillStyle = 'rgba(20,60,50,0.28)'; x.fillRect(u, 0, 2, g); } flecken(x, g, g, 12, 'rgba(160,200,170,0.28)', r, 10, 30); flecken(x, g, g, 8, 'rgba(60,70,40,0.3)', r, 10, 30); korn(x, g, g, 12, r); } },
	// Hofpflaster: große helle Sandsteinplatten in versetzten Reihen (Foto Schlosshof), feine dunkle Fugen
	sPflaster: { g: 512, mass: [4, 4], rau: 0.93, boden: true, male(x, g, r) {
		x.fillStyle = '#8f8368'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g;) { const hh = 56 + r() * 20; let u = -r() * 40; while (u < g) { const ww = 70 + r() * 50, c = 176 + r() * 30; x.fillStyle = `rgb(${c + 14 | 0},${c + 4 | 0},${c - 24 | 0})`; x.fillRect(u + 1.5, y + 1.5, ww - 3, hh - 3); x.fillStyle = 'rgba(255,255,255,0.07)'; x.fillRect(u + 3, y + 3, ww - 6, 3); u += ww; } y += hh; }
		flecken(x, g, g, 20, 'rgba(60,70,40,0.14)', r, 10, 40); flecken(x, g, g, 10, 'rgba(90,70,50,0.12)', r, 14, 50); korn(x, g, g, 16, r);
	} },
	// Kies der Terrasse: sandbraun, feines Korn, helle und dunkle Steinchen
	sKies: { g: 256, mass: [3, 3], rau: 1, boden: true, male(x, g, r) {
		x.fillStyle = '#b8a283'; x.fillRect(0, 0, g, g); flecken(x, g, g, 30, 'rgba(110,86,60,0.16)', r, 10, 50); flecken(x, g, g, 20, 'rgba(230,210,170,0.16)', r, 10, 50);
		for (let i = 0; i < 2400; i++) { const c = 120 + r() * 100; x.fillStyle = `rgba(${c | 0},${c - 14 | 0},${c - 40 | 0},0.55)`; x.fillRect(r() * g, r() * g, 1 + r() * 2, 1 + r() * 2); } korn(x, g, g, 14, r);
	} },
	// Fels der Steilhänge unter den Mauern (Böschung): graubrauner Bruchfels mit Schichtfugen, Moos und Laub, ohne den gestreckten Grün-Verlauf des Geländes
	sFels: { g: 512, mass: [6, 6], rau: 1, boden: true, male(x, g, r) {
		x.fillStyle = '#6b6457'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g;) { const hh = 26 + r() * 46; let u = -r() * 90; while (u < g) { const ww = 60 + r() * 110, c = 92 + r() * 52; x.fillStyle = `rgb(${c + 8 | 0},${c | 0},${c - 14 | 0})`; x.beginPath(); x.moveTo(u + r() * 8, y + r() * 5); x.lineTo(u + ww - r() * 8, y + r() * 5); x.lineTo(u + ww - r() * 8, y + hh - r() * 5); x.lineTo(u + r() * 8, y + hh - r() * 5); x.fill(); x.fillStyle = 'rgba(30,26,20,0.35)'; x.fillRect(u, y + hh - 3, ww, 3); u += ww; } y += hh; }
		flecken(x, g, g, 34, 'rgba(70,92,44,0.30)', r, 16, 70); flecken(x, g, g, 22, 'rgba(96,74,44,0.22)', r, 14, 60); flecken(x, g, g, 14, 'rgba(40,52,30,0.28)', r, 20, 80); korn(x, g, g, 16, r);
	} },
	// Treppenstein / Terrassenplatten: helle große Platten
	sPlatte: { g: 256, mass: [3, 3], rau: 0.9, boden: true, male(x, g, r) {
		x.fillStyle = '#756f64'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 85) for (let u = (y / 85 % 2) * 64; u < g + 128; u += 128) { const c = 150 + r() * 34; x.fillStyle = `rgb(${c + 4 | 0},${c | 0},${c - 12 | 0})`; x.fillRect(u + 1.5, y + 1.5, 125, 82); }
		flecken(x, g, g, 12, 'rgba(60,70,44,0.16)', r, 10, 40); korn(x, g, g, 14, r);
	} },
	// Fensterglas mit Sprossenkreuz und innerem Dunkelverlauf (Laibung/Raumtiefe); gemalt, damit auch auf kleinen Stufen Tiefe da ist
	sFenster: { g: 128, h: 192, mass: [1, 1.5], rau: 0.18, male(x, w, r, h) {
		const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6f8ea0'); g.addColorStop(0.5, '#34474f'); g.addColorStop(1, '#1b262b'); x.fillStyle = g; x.fillRect(0, 0, w, h);
		x.fillStyle = 'rgba(255,255,255,0.14)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w * 0.55, 0); x.lineTo(0, h * 0.5); x.fill();
		x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, 0, 6, h); x.fillRect(w - 6, 0, 6, h); x.fillRect(0, 0, w, 6);
		x.fillStyle = '#e8e4d6'; x.fillRect(w / 2 - 2.5, 0, 5, h); x.fillRect(0, h * 0.4 - 2.5, w, 5); x.fillRect(0, h - 5, w, 5); x.fillRect(0, 0, w, 4); x.fillRect(0, 0, 4, h); x.fillRect(w - 4, 0, 4, h);
	} },
};

// Nachtbild eines erleuchteten Fensters (warmer Raum, dunkle Sprossen) – nur als Leuchtbild (emissiveMap), tagsüber unsichtbar
// Efeu: Blattwerk mit Alpha-Ausschnitt (alphaTest), Lichtfleck (Laternenpfütze) und Wasserfahne unter Fensterbänken als weiche Verläufe
function leinwand(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function efeuTextur() {
	const r = zufall(4711);
	return leinwand(256, 256, (x, w, h) => {
		x.clearRect(0, 0, w, h);
		for (let i = 0; i < 260; i++) { const px = r() * w, py = r() * h, a = r() * 6.28, s = 9 + r() * 13, c = 40 + r() * 50; x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = `rgb(${c * 0.55 | 0},${c * 1.15 + 30 | 0},${c * 0.45 | 0})`; x.beginPath(); x.moveTo(0, -s); x.bezierCurveTo(s * 0.9, -s * 0.5, s * 0.8, s * 0.6, 0, s); x.bezierCurveTo(-s * 0.8, s * 0.6, -s * 0.9, -s * 0.5, 0, -s); x.fill(); x.restore(); }
	});
}
function nachtFenster() {
	const c = document.createElement('canvas'); c.width = 128; c.height = 192; const x = c.getContext('2d');
	const g = x.createLinearGradient(0, 0, 0, 192); g.addColorStop(0, '#ffe2a0'); g.addColorStop(1, '#ffb257'); x.fillStyle = g; x.fillRect(0, 0, 128, 192);
	x.fillStyle = 'rgba(80,40,10,0.5)'; x.fillRect(60, 0, 8, 192); x.fillRect(0, 74, 128, 8); x.fillRect(0, 0, 128, 6); x.fillRect(0, 186, 128, 6); x.fillRect(0, 0, 6, 192); x.fillRect(122, 0, 6, 192);
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let CACHE = null;
export function schlossStoffe(W, klein) {
	if (CACHE && CACHE._W === W.S) return CACHE;
	const renderer = W.opt?.renderer || W.T?.api?.renderer, aniso = Math.min(klein ? 2 : 8, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
	const S = { ...W.S }; S._W = W.S; CACHE = S;
	for (const name in BILDER) {
		const B = BILDER[name], c = document.createElement('canvas'); c.width = B.g; c.height = B.h || B.g;
		B.male(c.getContext('2d'), c.width, zufall(name.length * 977 + name.charCodeAt(1) * 31 + name.charCodeAt(name.length - 1)), c.height);
		let bild = c; if (klein && B.g > 128) { bild = document.createElement('canvas'); bild.width = c.width / 2; bild.height = c.height / 2; bild.getContext('2d').drawImage(c, 0, 0, bild.width, bild.height); }
		const t = new THREE.CanvasTexture(bild); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
		const m = S[name] = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: B.rau ?? 0.9, metalness: 0 }); m.userData.mass = B.mass;
		if (B.boden) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }
	}
	S.sSchiefer.side = S.sZiegel.side = S.sBruch.side = S.sQuader.side = THREE.DoubleSide;
	for (const k of ['fach1', 'holz', 'kopf']) { S[k] = S[k].clone(); S[k].side = THREE.DoubleSide; S[k].userData.mass = W.S[k].userData.mass; } S.sSchiefer.metalness = 0.0;
	S.sKupfer.metalness = 0.25;
	// Fenster in drei Zuständen (Nacht: ein Teil warm erleuchtet, ein Teil dunkel); Textur geteilt
	const fmap = S.sFenster.map, fenster = (emis, o = {}) => new THREE.MeshStandardMaterial({ map: fmap, vertexColors: true, roughness: 0.18, metalness: 0.2, emissive: emis, emissiveMap: fmap, emissiveIntensity: 0, side: THREE.DoubleSide, ...o });
	const lit = nachtFenster(); S.sFenster = fenster(0x000000); S.sFensterW = fenster(0xffffff, { emissiveMap: lit }); S.sFensterK = fenster(0xfff0d0, { emissiveMap: lit });
	for (const k of ['sFenster', 'sFensterW', 'sFensterK']) S[k].userData.mass = [1, 1.5];
	const std = (farbe, o = {}) => new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.6, metalness: 0, ...o });
	S.sEisen = std(0x1f2022, { roughness: 0.55, metalness: 0.6 }); S.sGold = std(0xcfa43e, { roughness: 0.35, metalness: 0.7 });
	S.sHolz = std(0x4f3624, { roughness: 0.85 }); S.sHolzHell = std(0x7a5a3a, { roughness: 0.85 }); S.sRahmen = std(0xe9e4d3, { roughness: 0.6, side: THREE.DoubleSide });
	S.sLaterne = new THREE.MeshStandardMaterial({ color: 0xfff1cf, roughness: 0.3, emissive: 0xffe2a8, emissiveIntensity: 0 });
	S.sGras = std(0x58703a, { roughness: 1 }); S.sBlatt = std(0x40602f, { roughness: 1, side: THREE.DoubleSide });
	// Efeu, Wasserfahnen, Lichtpfützen, Fahnen
	S.sEfeu = new THREE.MeshStandardMaterial({ map: efeuTextur(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, vertexColors: true }); S.sEfeu.userData.mass = [1, 1];
	S.sFleck = new THREE.MeshBasicMaterial({ map: leinwand(32, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(25,20,14,0.5)'); g.addColorStop(1, 'rgba(25,20,14,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); const e = x.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(0,0,0,1)'); e.addColorStop(0.25, 'rgba(0,0,0,0)'); e.addColorStop(0.75, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,1)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = e; x.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); S.sFleck.userData.mass = [1, 1];
	S.sLicht = new THREE.MeshBasicMaterial({ map: leinwand(128, 128, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,214,140,1)'); g.addColorStop(0.45, 'rgba(255,190,100,0.45)'); g.addColorStop(1, 'rgba(255,170,80,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, side: THREE.DoubleSide, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); S.sLicht.userData.mass = [1, 1];
	S.sFahne = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }); S.sFahne.userData.mass = [1, 1];
	// Anstrahlung bei Nacht: warmes Eigenleuchten, nach oben auslaufend (Höhe über dem Hangfuß), am Hauptturm zusätzlich kräftiger (Foto „nach Sonnenuntergang"); keine echten Lichter
	S._an = { y0: { value: 205 }, h: { value: 100 }, t: { value: new THREE.Vector3(6027, 0, 15064) } };
	for (const k of ['sBruch', 'sQuader', 'fach1', 'holz', 'sPlatte', 'kopf', 'sPflaster', 'sKies', 'sSchiefer', 'sKupfer']) {
		const m = S[k]; m.emissive = new THREE.Color(k === 'sSchiefer' ? 0xaab4d0 : 0xffc98a); m.emissiveMap = m.map; m.emissiveIntensity = 0;
		if (['sSchiefer', 'sKupfer', 'sPflaster', 'sKies', 'kopf'].includes(k)) continue;            // Dächer/Boden: flach, ohne Höhenverlauf
		m.onBeforeCompile = sh => {
			sh.uniforms.uY0 = S._an.y0; sh.uniforms.uH = S._an.h; sh.uniforms.uT = S._an.t;
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform float uY0;\nuniform float uH;\nuniform vec3 uT;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float kA = clamp(1.0 - (vWP.y - uY0) / uH, 0.0, 1.0); kA = 0.22 + 0.78 * kA * kA; kA += 0.9 * smoothstep(17.0, 7.0, length(vWP.xz - uT.xz)) * smoothstep(244.0, 258.0, vWP.y); totalEmissiveRadiance *= kA;');
		};
		m.customProgramCacheKey = () => 'schlossAn';
	}
	return S;
}
// Nacht-/Tageswert setzen (0…1)
export function schlossNacht(S, an) {
	const w = { sBruch: 0.62, sQuader: 0.7, fach1: 0.55, holz: 0.5, sPlatte: 0.2, sSchiefer: 0.05, sKupfer: 0.22, kopf: 0.05, sPflaster: 0.045, sKies: 0.05 };
	for (const k in w) S[k].emissiveIntensity = an * w[k];
	S.sFensterW.emissiveIntensity = an * 1.25; S.sFensterK.emissiveIntensity = an * 0.95; S.sLaterne.emissiveIntensity = an * 2.4; S.sLicht.opacity = an * 0.9;
}
