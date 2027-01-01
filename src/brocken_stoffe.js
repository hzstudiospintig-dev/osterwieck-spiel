// Brockenkuppe: gemalte Oberflächen und Stoffe (30.12.2026). Alles entsteht im Code (CanvasTexture), keine Fotos, keine Dateien.
// Farben nach echten Fotos (Commons: Brockenhotel, Brockenhaus, Bahnhof Brocken, Sendemast, Wetterwarte): Granit warmgrau, graue Stehfalz-/Lamellenverkleidung,
// dunkelbraunes Holz an der Wetterwarte, weiße Radome, rot-weiß gebänderter Mast, Schmalspur-Dampflok schwarz mit roten Rädern, Wagen weinrot.
// Alle Stoffe sind MeshStandardMaterial (schnee.js legt Schnee auf waagerechte Flächen). Eigenes Ding: `eis` (Raureif) für die Winterzutat.
import * as THREE from 'three';
import { zufall } from './hoefe/bau.js';

const flecken = (x, b, h, n, farbe, r, r0, r1) => { // weiche Flecken, über den Rand hinweg wiederholt
	for (let i = 0; i < n; i++) {
		const px = r() * b, py = r() * h, rr = r0 + r() * (r1 - r0);
		for (const ox of [-b, 0, b]) for (const oy of [-h, 0, h]) {
			if (px + ox + rr < 0 || px + ox - rr > b || py + oy + rr < 0 || py + oy - rr > h) continue;
			const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rr); g.addColorStop(0, farbe); g.addColorStop(1, farbe.replace(/[\d.]+\)$/, '0)'));
			x.fillStyle = g; x.fillRect(px + ox - rr, py + oy - rr, rr * 2, rr * 2);
		}
	}
};
const korn = (x, b, h, st, r) => { const d = x.getImageData(0, 0, b, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const k = (r() - 0.5) * st; p[i] += k; p[i + 1] += k; p[i + 2] += k; } x.putImageData(d, 0, 0); };
const mix = (a, b, t) => a + (b - a) * t;

// Bildvorlagen: g = Breite, h = Höhe (Standard g), mass = Meter je Wiederholung [längs, hoch]
const BILDER = {
	// Natursteinmauerwerk aus Granit: unregelmäßige Quader, warmgrau bis braungrau, dunkle Fugen (Sockel von Hotel, Bahnhof, Wetterwarte)
	granit: { g: 512, mass: [4, 4], rau: 0.95, male(x, g, r) {
		x.fillStyle = '#3f3a33'; x.fillRect(0, 0, g, g);
		const F = [[142, 132, 118], [128, 120, 108], [156, 146, 130], [118, 110, 100], [136, 124, 108], [150, 140, 124], [110, 106, 100]];
		let y = 0;
		while (y < g) {
			const h = Math.min(g - y, 30 + r() * 34), hh = g - y - h < 22 ? g - y : h; let px = -r() * 90;
			while (px < g) {
				const w = 46 + r() * 92, f = F[Math.floor(r() * F.length)], k = (r() - 0.5) * 22;
				const gr = x.createLinearGradient(px, y, px + w, y + hh); gr.addColorStop(0, `rgb(${f[0] + k + 8 | 0},${f[1] + k + 6 | 0},${f[2] + k + 4 | 0})`); gr.addColorStop(1, `rgb(${f[0] + k - 10 | 0},${f[1] + k - 10 | 0},${f[2] + k - 10 | 0})`);
				x.fillStyle = gr;
				for (const o of [0, -g]) { if (px + o + w < 0) continue; x.beginPath(); x.roundRect(px + o + 2, y + 2, w - 4, hh - 4, 4 + r() * 5); x.fill(); }
				px += w;
			}
			y += hh;
		}
		flecken(x, g, g, 40, 'rgba(70,64,56,0.28)', r, 12, 48); flecken(x, g, g, 14, 'rgba(120,130,80,0.16)', r, 10, 30); korn(x, g, g, 18, r);
	} },
	// graue senkrechte Lamellenverkleidung (Fernsehturm Brockenhotel): helle Bahnen, feine dunkle Fugen
	kladd: { g: 256, mass: [3.2, 3.2], rau: 0.7, male(x, g, r) {
		const n = 8, w = g / n;
		for (let i = 0; i < n; i++) { const c = 168 + (r() - 0.5) * 18; x.fillStyle = `rgb(${c | 0},${c | 0},${c - 4 | 0})`; x.fillRect(i * w, 0, w, g); x.fillStyle = 'rgba(40,42,44,0.8)'; x.fillRect(i * w, 0, 2.2, g); x.fillStyle = 'rgba(255,255,255,0.16)'; x.fillRect(i * w + 3, 0, 3, g); }
		for (let k = 0; k < 4; k++) { x.fillStyle = 'rgba(40,42,44,0.28)'; x.fillRect(0, k * (g / 4), g, 1.4); } // Stöße
		flecken(x, g, g, 22, 'rgba(90,96,86,0.20)', r, 10, 40); korn(x, g, g, 12, r);
	} },
	// waagerechte Bretter, dunkel anthrazit-braun (lange Flügel von Hotel/Herberge/Bahnhof)
	bretter: { g: 256, mass: [3, 2.4], rau: 0.85, male(x, g, r) {
		const n = 12, h = g / n;
		for (let j = 0; j < n; j++) { const c = 112 + (r() - 0.5) * 20; x.fillStyle = `rgb(${c + 6 | 0},${c + 3 | 0},${c - 4 | 0})`; x.fillRect(0, j * h, g, h); x.fillStyle = 'rgba(14,12,10,0.7)'; x.fillRect(0, j * h, g, 1.8); for (let k = 0; k < 7; k++) { x.fillStyle = 'rgba(20,16,12,0.25)'; x.fillRect(r() * g, j * h + 3 + r() * (h - 5), 8 + r() * 36, 1); } }
		flecken(x, g, g, 20, 'rgba(60,64,52,0.22)', r, 10, 40); korn(x, g, g, 14, r);
	} },
	// senkrechte dunkelbraune Bohlen (Wetterwarte)
	holzdunkel: { g: 256, mass: [2.4, 2.4], rau: 0.9, male(x, g, r) {
		const n = 10, w = g / n;
		for (let i = 0; i < n; i++) { const c = 88 + (r() - 0.5) * 22; x.fillStyle = `rgb(${c + 12 | 0},${c | 0},${c - 14 | 0})`; x.fillRect(i * w, 0, w, g); x.fillStyle = 'rgba(14,10,8,0.8)'; x.fillRect(i * w, 0, 2, g); for (let k = 0; k < 10; k++) { x.fillStyle = 'rgba(20,12,8,0.35)'; x.fillRect(i * w + r() * w, r() * g, 1, 14 + r() * 50); } }
		flecken(x, g, g, 14, 'rgba(90,100,84,0.18)', r, 10, 40); korn(x, g, g, 12, r);
	} },
	// anthrazit-grauer Putz/Beton (Brockenhaus, ehemals Stasi-Moschee)
	anthrazit: { g: 256, mass: [4, 4], rau: 0.9, male(x, g, r) {
		x.fillStyle = '#676c70'; x.fillRect(0, 0, g, g);
		flecken(x, g, g, 30, 'rgba(120,124,126,0.22)', r, 12, 50); flecken(x, g, g, 24, 'rgba(24,26,28,0.3)', r, 10, 46);
		x.fillStyle = 'rgba(20,22,24,0.55)'; for (let i = 0; i < 4; i++) { x.fillRect(0, i * g / 4, g, 1.6); x.fillRect(i * g / 4, 0, 1.6, g); }
		korn(x, g, g, 16, r);
	} },
	// Dach: graue Bahnen/Pappe/Blech
	dach: { g: 256, mass: [3, 3], rau: 0.75, male(x, g, r) {
		x.fillStyle = '#6a6d70'; x.fillRect(0, 0, g, g);
		const n = 8, w = g / n; for (let i = 0; i < n; i++) { const c = 104 + (r() - 0.5) * 16; x.fillStyle = `rgb(${c | 0},${c + 2 | 0},${c + 3 | 0})`; x.fillRect(i * w + 1, 0, w - 2, g); x.fillStyle = 'rgba(20,22,24,0.55)'; x.fillRect(i * w, 0, 1.6, g); }
		flecken(x, g, g, 20, 'rgba(60,70,50,0.2)', r, 10, 36); korn(x, g, g, 14, r);
	} },
	// graue Holzschindeln (Wolkenhäuschen)
	schindel: { g: 256, mass: [2, 2], rau: 0.95, male(x, g, r) {
		x.fillStyle = '#4b463e'; x.fillRect(0, 0, g, g);
		for (let j = 0; j < 14; j++) for (let i = -1; i < 12; i++) { const c = 112 + (r() - 0.5) * 36, px = i * 24 + (j % 2) * 12 + (r() - 0.5) * 3, py = j * 18.3; x.fillStyle = `rgb(${c + 8 | 0},${c | 0},${c - 12 | 0})`; for (const o of [0, g]) x.fillRect(px + (px < 0 ? o : 0) + 1, py, 22, 17); x.fillStyle = 'rgba(30,24,18,0.5)'; x.fillRect(px + 1, py + 14, 22, 3); }
		flecken(x, g, g, 24, 'rgba(120,130,96,0.2)', r, 8, 30); korn(x, g, g, 14, r);
	} },
	beton: { g: 256, mass: [3, 3], rau: 0.95, male(x, g, r) { x.fillStyle = '#9c9a94'; x.fillRect(0, 0, g, g); flecken(x, g, g, 40, 'rgba(110,108,100,0.25)', r, 10, 40); flecken(x, g, g, 20, 'rgba(210,208,200,0.2)', r, 10, 36); korn(x, g, g, 16, r); } },
	// Radom: weiße Dreieckplatten (geodätisch), feine graue Fugen
	kuppel: { g: 512, h: 256, mass: [1, 1], rau: 0.5, male(x, g, r, h) {
		x.fillStyle = '#f0f0ec'; x.fillRect(0, 0, g, h);
		x.strokeStyle = 'rgba(120,124,128,0.65)'; x.lineWidth = 1.6;
		const n = 16, w = g / n, m = 8, hh = h / m;
		for (let j = 0; j <= m; j++) { x.beginPath(); x.moveTo(0, j * hh); x.lineTo(g, j * hh); x.stroke(); }
		for (let j = 0; j < m; j++) for (let i = 0; i <= n; i++) { const o = (j % 2) * w / 2; x.beginPath(); x.moveTo(i * w + o, j * hh); x.lineTo(i * w + o + w / 2, (j + 1) * hh); x.moveTo(i * w + o, j * hh); x.lineTo(i * w + o - w / 2, (j + 1) * hh); x.stroke(); }
		for (let j = 0; j < 90; j++) { x.fillStyle = `rgba(${200 + r() * 30 | 0},${204 + r() * 24 | 0},${204 + r() * 24 | 0},0.25)`; x.fillRect(r() * g, r() * h, 6 + r() * 20, 6 + r() * 14); }
		flecken(x, g, h, 10, 'rgba(110,120,100,0.13)', r, 20, 60);
	} },
	// Schotter im Gleis
	schotter: { g: 256, mass: [2, 2], rau: 1, male(x, g, r) {
		x.fillStyle = '#6c6a66'; x.fillRect(0, 0, g, g);
		for (let i = 0; i < 1800; i++) { const c = 70 + r() * 110; x.fillStyle = `rgb(${c | 0},${c - 2 | 0},${c - 6 | 0})`; x.beginPath(); const px = r() * g, py = r() * g, rr = 1.2 + r() * 3; x.ellipse(px, py, rr, rr * 0.7, r() * 3, 0, 7); x.fill(); }
		flecken(x, g, g, 14, 'rgba(40,40,36,0.25)', r, 10, 40);
	} },
	// Granitfels: hellgrau mit Flechten (gelbgrün) und dunklen Rissen
	fels: { g: 256, mass: [2.2, 2.2], rau: 0.96, male(x, g, r) {
		x.fillStyle = '#8b8c86'; x.fillRect(0, 0, g, g);
		flecken(x, g, g, 50, 'rgba(150,150,142,0.4)', r, 8, 36); flecken(x, g, g, 40, 'rgba(70,72,70,0.3)', r, 6, 28);
		flecken(x, g, g, 24, 'rgba(146,156,96,0.34)', r, 4, 16); flecken(x, g, g, 12, 'rgba(190,176,104,0.26)', r, 3, 10);
		x.strokeStyle = 'rgba(40,42,42,0.45)'; x.lineWidth = 1.2; for (let i = 0; i < 18; i++) { let px = r() * g, py = r() * g; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (r() - 0.3) * 26; py += (r() - 0.5) * 12; x.lineTo(px, py); } x.stroke(); }
		korn(x, g, g, 26, r);
	} },
	holz: { g: 256, mass: [1.6, 1.6], rau: 0.92, male(x, g, r) {
		for (let i = 0; i < 6; i++) { const c = 96 + (r() - 0.5) * 30; x.fillStyle = `rgb(${c + 12 | 0},${c | 0},${c - 20 | 0})`; x.fillRect(i * g / 6, 0, g / 6, g); x.fillStyle = 'rgba(30,20,10,0.7)'; x.fillRect(i * g / 6, 0, 2, g); for (let k = 0; k < 12; k++) { x.fillStyle = 'rgba(40,26,14,0.3)'; x.fillRect(i * g / 6 + r() * g / 6, r() * g, 1, 10 + r() * 40); } }
		flecken(x, g, g, 14, 'rgba(130,140,110,0.22)', r, 8, 28); korn(x, g, g, 14, r);
	} },
	// Wagen: Weinrot mit feinem Rauschen und Blechstößen
	wagen: { g: 128, mass: [2, 2], rau: 0.55, male(x, g, r) {
		x.fillStyle = '#ffffff'; x.fillRect(0, 0, g, g); x.fillStyle = 'rgba(60,20,24,0.25)'; for (let i = 0; i < 6; i++) x.fillRect(i * g / 6, 0, 1.4, g); korn(x, g, g, 10, r);
	} },
	// Gitterrost der Mastplattformen (Oberseite): helles Stahlblech mit Strahlenrippen
	rost: { g: 256, mass: [2, 2], rau: 0.55, male(x, g, r) {
		x.fillStyle = '#b9bcbc'; x.fillRect(0, 0, g, g); x.strokeStyle = 'rgba(70,74,76,0.75)'; x.lineWidth = 2;
		for (let i = 0; i < 16; i++) { x.beginPath(); x.moveTo(i * g / 16, 0); x.lineTo(i * g / 16, g); x.stroke(); x.beginPath(); x.moveTo(0, i * g / 16); x.lineTo(g, i * g / 16); x.stroke(); }
		flecken(x, g, g, 20, 'rgba(120,124,120,0.3)', r, 8, 30); korn(x, g, g, 10, r);
	} },
};

let CACHE = null;
export function brockenStoffe(renderer, klein = false) {
	if (CACHE) return CACHE;
	const S = CACHE = {}, aniso = Math.min(klein ? 2 : 8, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
	const tex = name => {
		const B = BILDER[name], c = document.createElement('canvas'); c.width = B.g; c.height = B.h || B.g;
		B.male(c.getContext('2d'), B.g, zufall(name.length * 733 + name.charCodeAt(0) * 17), B.h || B.g);
		let bild = c;
		if (klein && B.g > 128) { bild = document.createElement('canvas'); bild.width = c.width / 2; bild.height = c.height / 2; bild.getContext('2d').drawImage(c, 0, 0, bild.width, bild.height); }
		const t = new THREE.CanvasTexture(bild); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t;
	};
	for (const name in BILDER) { const B = BILDER[name]; S[name] = new THREE.MeshStandardMaterial({ map: tex(name), vertexColors: true, roughness: B.rau ?? 0.9, metalness: 0 }); S[name].userData.mass = B.mass; }
	for (const k of ['dach', 'schindel', 'schotter', 'beton']) S[k].side = THREE.DoubleSide;
	S.kuppel.vertexColors = false; S.kuppel.userData.mass = [1, 1];
	S.wagen.metalness = 0.15;
	const std = (farbe, o = {}) => new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.6, metalness: 0, ...o });
	S.farbe = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 });          // einfarbig über Eckfarben
	S.farbe2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide });
	S.mastweiss = std(0xeceae4, { roughness: 0.42, emissive: 0x20201e }); S.mastrot = std(0xd8482b, { roughness: 0.45, emissive: 0x3a0f06 }); S.stahl = std(0x7c8286, { roughness: 0.5, metalness: 0.55 });
	S.stahlhell = std(0xc4c8c8, { roughness: 0.5, metalness: 0.4 });
	// Glas: dunkel-bläulich spiegelnd, nachts leuchten die Fenster warm (emissiveIntensity setzt update())
	S.glas = new THREE.MeshStandardMaterial({ color: 0x3a4d5a, roughness: 0.16, metalness: 0.5, emissive: 0xffd49a, emissiveIntensity: 0, side: THREE.DoubleSide });
	S.glasHell = new THREE.MeshStandardMaterial({ color: 0x8ea8ba, roughness: 0.2, metalness: 0.45, transparent: true, opacity: 0.9, emissive: 0xffe0b0, emissiveIntensity: 0, side: THREE.DoubleSide });
	// Glasfront (Brockenhaus-Eingang): blaugraue Scheiben mit dunklen Pfosten, nachts hell
	{ const k = document.createElement('canvas'); k.width = k.height = 256; const x = k.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#b3cddc'); gr.addColorStop(1, '#5f8196'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
		x.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = 0; i < 6; i++) x.fillRect(i * 50, 0, 18, 256); x.fillStyle = '#23272a'; for (let i = 0; i <= 4; i++) x.fillRect(i * 64 - 3, 0, 6, 256); for (let j = 0; j <= 2; j++) x.fillRect(0, j * 128 - 3, 256, 6);
		const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
		S.glasFront = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.16, metalness: 0.4, emissive: 0xffe2b0, emissiveMap: t, emissiveIntensity: 0, side: THREE.DoubleSide }); S.glasFront.userData.mass = [2.6, 2.6]; }
	S.rahmen = std(0xd9d6cf, { roughness: 0.5 }); S.rahmenDunkel = std(0x2b2e30, { roughness: 0.6 });
	S.lampe = new THREE.MeshStandardMaterial({ color: 0xfff1cf, roughness: 0.3, emissive: 0xffe2a8, emissiveIntensity: 0 });
	S.lokSchwarz = std(0x17181a, { roughness: 0.62, metalness: 0.25 }); S.lokRot = std(0xb4201b, { roughness: 0.55, metalness: 0.15 }); S.messing = std(0xb28a3a, { roughness: 0.35, metalness: 0.85 });
	S.wagenRot = std(0x7a1e2e, { roughness: 0.5, metalness: 0.1 }); S.wagenDach = std(0x4a4c4e, { roughness: 0.7 }); S.wagenBeige = std(0xd7c7a1, { roughness: 0.6 });
	S.rail = std(0x6a5f55, { roughness: 0.42, metalness: 0.7, side: THREE.DoubleSide }); S.schwelle = std(0x3b3329, { roughness: 0.95 });
	S.weiss = std(0xf2f1ec, { roughness: 0.55, side: THREE.DoubleSide }); S.schwarz = std(0x1d1d1f, { roughness: 0.7 });
	S.gelbBlech = std(0xe8b81c, { roughness: 0.5 }); S.braunBlech = std(0x5a3a22, { roughness: 0.8 });
	// Raureif/Eis: weißlich, leicht durchscheinend, rau. opacity steuert die Winterzutat
	S.eis = new THREE.MeshStandardMaterial({ color: 0xeaf2f8, emissive: 0x38444c, roughness: 0.78, metalness: 0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
	S.eis.userData.keinSchnee = true; S.eis.userData.winter = true;
	S.eisFest = S.eis.clone(); S.eisFest.userData.keinSchnee = true; // Fahnen und Zapfen: kräftiger als der Reifmantel
	return S;
}
export const MASSE = k => BILDER[k]?.mass || [1, 1];

// Schild aus Text: Platte mit Beschriftung (Rand, mehrere Zeilen)
export function schildTextur(zeilen, { grund = '#2b4f7e', schrift = '#f4f1e8', rand = '#f4f1e8', breite = 512, hoehe = 256, serif = false } = {}) {
	const k = document.createElement('canvas'); k.width = breite; k.height = hoehe; const x = k.getContext('2d');
	x.fillStyle = grund; x.fillRect(0, 0, breite, hoehe);
	if (rand) { x.strokeStyle = rand; x.lineWidth = Math.max(4, hoehe / 36); x.strokeRect(x.lineWidth * 1.4, x.lineWidth * 1.4, breite - x.lineWidth * 2.8, hoehe - x.lineWidth * 2.8); }
	x.fillStyle = schrift; x.textAlign = 'center'; x.textBaseline = 'middle';
	zeilen.forEach(([t, g], i) => { x.font = `${serif ? '' : '700 '}${g}px ${serif ? 'Georgia, "Times New Roman", serif' : 'system-ui, Arial, sans-serif'}`; x.fillText(t, breite / 2, hoehe * (i + 0.5) / zeilen.length, breite * 0.9); });
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
