// Zuckerfabrik Schladen: gemalte Oberflächen und Stoffe (30.12.2026). Alles entsteht im Code (CanvasTexture), keine Fotos, keine Dateien.
// Farben nach Fotos (Wikimedia Commons, nur angesehen: Panorama von Norden, Blaue-Stunde-Foto von Westen, Nachtfotos Haupttor/Waschhaus/Kalkofen/Kühlung):
// Zuckersilos weiß mit senkrechten Blechstößen und grauem Flachkegeldach, Schornstein rotbrauner Klinker, Prozessgebäude orangeroter Klinker mit
// cremefarbenen Betonpfeilern, Waschhaus beige-braune senkrechte Trapezbleche, Extraktionsturm/Kalkofen graues Metall, Dicksafttanks verwittertes Grau.
// Alle Stoffe sind MeshStandardMaterial (schnee.js legt Schnee auf waagerechte Flächen). Emblem: abgewandelt („Nordsüß“, eigener Strahlenkranz).
import * as THREE from 'three';
import { zufall } from './hoefe/bau.js';

const flecken = (x, b, h, n, farbe, r, r0, r1) => {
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
// Läufer (Streifen) senkrecht von oben nach unten: Regenspuren
const spuren = (x, g, n, farbe, r) => { for (let i = 0; i < n; i++) { const px = r() * g, l = 20 + r() * 120, py = r() * g; const gr = x.createLinearGradient(0, py, 0, py + l); gr.addColorStop(0, farbe); gr.addColorStop(1, farbe.replace(/[\d.]+\)$/, '0)')); x.fillStyle = gr; x.fillRect(px, py, 1.5 + r() * 3, l); } };


// Klinkerwand malen (Läuferverband mit echten Maßen: Stein 24 × 7 cm, Fuge 1 cm; Kachel b × h Meter). Farbton gedämpft (Runde 3): rotbraun mit Brennspielraum
// (dunkle, fast violette Hartbrandsteine, hellere sandige Steine), helle graubeige Fuge; Rußfahnen unter Gesimsen, Ausblühungen, Feuchte am Sockel.
// mitFenster = Fensterband mit Pfeilern (für niedrige Stufen: Fenster als Textur statt Geometrie)
function klinkerMalen(x, g, r, mitFenster, bm = 2.0, hm = 2.0) {
	const W = g, H = Math.round(g * hm / bm), nx = Math.round(bm / 0.25), ny = Math.round(hm / 0.08), ww = W / nx, hh = H / ny, fuge = Math.max(1.4, ww * 0.045);
	x.fillStyle = '#a8a396'; x.fillRect(0, 0, W, H);
	for (let j = 0; j < ny; j++) for (let i = -1; i < nx + 1; i++) {
		const o = (j % 2) * ww / 2, k = (r() - 0.5) * 26, t = r(), br = t < 0.07 ? -34 : t < 0.14 ? 20 : 0, w2 = (r() - 0.5) * 7;
		const R0 = 146 + k + br * 0.9 + w2, G0 = 85 + k * 0.7 + br * 0.75 - w2 * 0.4, B0 = 65 + k * 0.55 + br * (t < 0.07 ? 0.55 : 0.8);
		x.fillStyle = `rgb(${R0 | 0},${G0 | 0},${B0 | 0})`; x.fillRect(i * ww + o + fuge / 2, j * hh + fuge / 2, ww - fuge, hh - fuge);
		if (r() < 0.25) { x.fillStyle = `rgba(30,20,16,${0.10 + r() * 0.12})`; x.fillRect(i * ww + o + fuge / 2 + r() * ww * 0.4, j * hh + fuge / 2, ww * (0.2 + r() * 0.4), hh - fuge); }
	}
	flecken(x, W, H, 24, 'rgba(46,34,28,0.20)', r, 12, 50); flecken(x, W, H, 9, 'rgba(206,200,188,0.20)', r, 10, 34);
	const ru = x.createLinearGradient(0, 0, 0, H); ru.addColorStop(0, 'rgba(24,20,18,0.30)'); ru.addColorStop(0.22, 'rgba(24,20,18,0)'); ru.addColorStop(0.86, 'rgba(24,20,18,0)'); ru.addColorStop(1, 'rgba(24,20,18,0.26)'); x.fillStyle = ru; x.fillRect(0, 0, W, H);
	spuren(x, W, 14, 'rgba(26,20,18,0.28)', r);
	if (mitFenster) {
		const pw = W / 4.6, ph = H / 5.4;
		x.fillStyle = '#c3bba6'; x.fillRect(0.30 * pw, 0, 0.5 * pw, H); x.fillRect(3.8 * pw, 0, 0.5 * pw, H);
		const fx = 1.25 * pw, fw = 2.1 * pw, fy = (5.4 - 4.9) * ph, fh = 3.1 * ph;
		x.fillStyle = '#c9c2b0'; x.fillRect(0, fy - 0.45 * ph, W, 0.3 * ph); x.fillRect(0, fy + fh + 0.08 * ph, W, 0.16 * ph);   // Sturzband, Sohlbankband
		x.fillStyle = '#cfc9b8'; x.fillRect(fx - 4, fy - 5, fw + 8, fh + 10);
		const gl = x.createLinearGradient(0, fy, 0, fy + fh); gl.addColorStop(0, '#6a8091'); gl.addColorStop(1, '#2a363f'); x.fillStyle = gl; x.fillRect(fx, fy, fw, fh);
		x.fillStyle = '#cfc9b8'; x.fillRect(fx + fw / 2 - 2, fy, 4, fh); x.fillRect(fx, fy + fh * 0.35 - 2, fw, 4);
		x.fillStyle = 'rgba(255,255,255,0.16)'; x.fillRect(fx + 3, fy + 3, fw * 0.3, fh * 0.45);
	}
	korn(x, W, H, 12, r);
}
const fensterKachel = (x, g, mx, my, w, h, glas = '#5f7686') => {
	const gl = x.createLinearGradient(0, my, 0, my + h); gl.addColorStop(0, glas); gl.addColorStop(1, '#2b3640'); x.fillStyle = '#3a3d3f'; x.fillRect(mx - 3, my - 3, w + 6, h + 6); x.fillStyle = gl; x.fillRect(mx, my, w, h);
};

// g = Breite, h = Höhe (Standard g), mass = Meter je Wiederholung [längs, hoch]
const BILDER = {
	// Klinker im Läuferverband (Fotos Haupttor/Panorama/West: gedämpftes Orange-Rotbraun, grauhelle Fugen, Rußfahnen unter Gesimsen, Ausblühungen, dunklere Brennflecken)
	klinker: { g: 512, mass: [2.0, 2.0], rau: 0.92, male: (x, g, r) => klinkerMalen(x, g, r, false, 2.0, 2.0) },
	klinkerF: { g: 1024, h: 1202, mass: [4.6, 5.4], rau: 0.92, male: (x, g, r) => klinkerMalen(x, g, r, true, 4.6, 5.4) },
	// Schornstein: rotbrauner Klinker, kräftiger, mit Rußspuren und hellen Schichtfugen (Panorama: dunkles Rostbraun, oben etwas heller)
	schlot: { g: 256, mass: [4.5, 3.0], rau: 0.92, male(x, g, r) {
		x.fillStyle = '#8f7766'; x.fillRect(0, 0, g, g);
		const hh = g / 24, ww = g / 10;
		for (let j = 0; j < 24; j++) for (let i = -1; i < 11; i++) {
			const o = (j % 2) * ww / 2, k = (r() - 0.5) * 30;
			x.fillStyle = `rgb(${152 + k | 0},${80 + k * 0.5 | 0},${60 + k * 0.4 | 0})`; x.fillRect(i * ww + o + 1, j * hh + 1, ww - 2, hh - 1.6);
		}
		flecken(x, g, g, 18, 'rgba(40,26,20,0.28)', r, 14, 50); spuren(x, g, 18, 'rgba(30,22,18,0.3)', r); korn(x, g, g, 14, r);
	} },
	// Silo/Tank weiß: senkrechte Stahlblech-Bahnen mit feinen Stößen, waagerechte Schweißnähte alle ~2,4 m, leichte Regenspuren
	silo: { g: 256, mass: [6, 4.8], rau: 0.5, male(x, g, r) {
		x.fillStyle = '#f0f0ec'; x.fillRect(0, 0, g, g);
		for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(120,124,128,0.55)'; x.fillRect(i * g / 4, 0, 1.4, g); x.fillStyle = 'rgba(255,255,255,0.4)'; x.fillRect(i * g / 4 + 2, 0, 2, g); }
		for (let j = 0; j < 2; j++) { x.fillStyle = 'rgba(120,124,128,0.35)'; x.fillRect(0, j * g / 2, g, 1); }
		spuren(x, g, 22, 'rgba(110,112,104,0.22)', r); flecken(x, g, g, 12, 'rgba(150,154,140,0.1)', r, 20, 60); korn(x, g, g, 7, r);
	} },
	// Trapezblech senkrecht, beige-braun (Waschhaus-Foto: Fassade mit Glasstreifen)
	trapez: { g: 256, mass: [3.2, 3.2], rau: 0.6, male(x, g, r) {
		const n = 16, w = g / n;
		for (let i = 0; i < n; i++) { const c = 176 + (r() - 0.5) * 12; x.fillStyle = `rgb(${c + 8 | 0},${c - 6 | 0},${c - 40 | 0})`; x.fillRect(i * w, 0, w / 2, g); x.fillStyle = `rgb(${c - 22 | 0},${c - 34 | 0},${c - 66 | 0})`; x.fillRect(i * w + w / 2, 0, w / 2, g); x.fillStyle = 'rgba(255,255,255,0.15)'; x.fillRect(i * w, 0, 1.5, g); }
		spuren(x, g, 12, 'rgba(60,50,40,0.25)', r); flecken(x, g, g, 14, 'rgba(70,64,50,0.16)', r, 14, 50); korn(x, g, g, 10, r);
	} },
	// weiße Wellblech-Fassade (Kühlkristallisatoren, weiße Türme, Quader mit Emblem)
	weissblech: { g: 256, mass: [3, 3], rau: 0.55, male(x, g, r) {
		const n = 20, w = g / n;
		for (let i = 0; i < n; i++) { x.fillStyle = '#ecece8'; x.fillRect(i * w, 0, w * 0.55, g); x.fillStyle = '#cfd0cc'; x.fillRect(i * w + w * 0.55, 0, w * 0.45, g); }
		spuren(x, g, 14, 'rgba(100,100,92,0.2)', r); flecken(x, g, g, 10, 'rgba(130,134,120,0.12)', r, 16, 50); korn(x, g, g, 8, r);
	} },
	trapezF: { g: 256, mass: [5.4, 6.0], rau: 0.6, male(x, g, r) {
		const n = 20, w = g / n;
		for (let i = 0; i < n; i++) { const c = 176 + (r() - 0.5) * 12; x.fillStyle = `rgb(${c + 8 | 0},${c - 6 | 0},${c - 40 | 0})`; x.fillRect(i * w, 0, w / 2, g); x.fillStyle = `rgb(${c - 22 | 0},${c - 34 | 0},${c - 66 | 0})`; x.fillRect(i * w + w / 2, 0, w / 2, g); }
		spuren(x, g, 12, 'rgba(60,50,40,0.25)', r); flecken(x, g, g, 14, 'rgba(70,64,50,0.16)', r, 14, 50);
		const pw = g / 5.4, ph = g / 6.0; fensterKachel(x, g, 2.2 * pw, (6.0 - 5.6) * ph, 1.0 * pw, 3.6 * ph, '#7a93a3'); korn(x, g, g, 10, r);
	} },
	betonF: { g: 256, mass: [6, 4.2], rau: 0.95, male(x, g, r) {
		x.fillStyle = '#8f8d86'; x.fillRect(0, 0, g, g); flecken(x, g, g, 40, 'rgba(70,68,60,0.28)', r, 10, 44); flecken(x, g, g, 22, 'rgba(190,186,176,0.22)', r, 10, 40); spuren(x, g, 22, 'rgba(40,40,34,0.3)', r);
		const pw = g / 6, ph = g / 4.2; fensterKachel(x, g, 2.3 * pw, (4.2 - 3.6) * ph, 1.4 * pw, 1.0 * ph); korn(x, g, g, 16, r);
	} },
	// Betonplatten (Runde 3): gedämpftes Mittelgrau mit 5-m-Plattenfugen, Teerfugen, Risse, Ölflecken, Reifenabrieb, Ausbesserungen
	platten: { g: 512, mass: [5, 5], rau: 0.95, male(x, g, r) {
		x.fillStyle = '#8f8d86'; x.fillRect(0, 0, g, g); flecken(x, g, g, 36, 'rgba(96,92,82,0.30)', r, 16, 70); flecken(x, g, g, 22, 'rgba(172,168,156,0.26)', r, 14, 60);
		for (let k = 0; k < 14; k++) { const px = r() * g, py = r() * g, w = 20 + r() * 70, h = 16 + r() * 50; x.fillStyle = `rgba(${70 + r() * 30 | 0},${68 + r() * 28 | 0},${62 + r() * 26 | 0},0.30)`; x.fillRect(px, py, w, h); }   // Ausbesserungen / Flicken
		x.fillStyle = 'rgba(40,38,34,0.75)'; x.fillRect(0, 0, g, 3.2); x.fillRect(0, 0, 3.2, g); x.fillStyle = 'rgba(40,38,34,0.34)'; x.fillRect(0, g / 2 - 1, g, 1.6); x.fillRect(g / 2 - 1, 0, 1.6, g);
		x.strokeStyle = 'rgba(40,36,30,0.45)'; x.lineWidth = 1.2; for (let k = 0; k < 7; k++) { let px = r() * g, py = r() * g; x.beginPath(); x.moveTo(px, py); for (let q = 0; q < 8; q++) { px += (r() - 0.5) * 40; py += (r() - 0.3) * 30; x.lineTo(px, py); } x.stroke(); }
		flecken(x, g, g, 10, 'rgba(24,20,16,0.38)', r, 6, 20);
		for (const yy of [0.34, 0.68]) { x.fillStyle = 'rgba(30,28,24,0.16)'; x.fillRect(0, g * yy, g, 9); x.fillRect(0, g * yy + 22, g, 9); }   // Reifenspuren (Doppelspur)
		korn(x, g, g, 16, r);
	} },
	// Kies/Schotter (Gleisfeld, Lagerplätze): grobkörnig sandgrau mit dunklen Steinen
	kies: { g: 256, mass: [3, 3], rau: 1, male(x, g, r) {
		x.fillStyle = '#8c8575'; x.fillRect(0, 0, g, g);
		for (let i = 0; i < 2600; i++) { const c = 90 + r() * 110; x.fillStyle = `rgba(${c | 0},${c - 4 | 0},${c - 14 | 0},0.85)`; x.beginPath(); x.ellipse(r() * g, r() * g, 1 + r() * 2.8, 1 + r() * 2, r() * 3, 0, 7); x.fill(); }
		flecken(x, g, g, 14, 'rgba(70,60,44,0.22)', r, 14, 46); flecken(x, g, g, 10, 'rgba(190,180,160,0.2)', r, 12, 40); korn(x, g, g, 12, r);
	} },
	// Spur/Schmutzfahne (durchscheinend): zwei Reifenspuren mit weichem Rand, auf Plätze gelegt
	spur: { g: 128, mass: [1, 1], rau: 1, male(x, g, r) {
		x.clearRect(0, 0, g, g);
		for (const c of [0.28, 0.72]) { const l = x.createLinearGradient(0, g * (c - 0.1), 0, g * (c + 0.1)); l.addColorStop(0, 'rgba(24,22,18,0)'); l.addColorStop(0.5, 'rgba(24,22,18,0.5)'); l.addColorStop(1, 'rgba(24,22,18,0)'); x.fillStyle = l; x.fillRect(0, g * (c - 0.1), g, g * 0.2); }
		for (let i = 0; i < 220; i++) { x.fillStyle = `rgba(24,22,18,${r() * 0.3})`; x.fillRect(r() * g, g * (r() < 0.5 ? 0.18 + r() * 0.2 : 0.62 + r() * 0.2), 1 + r() * 5, 1 + r() * 2); }
	} },
	// Rostfahne (durchscheinend, senkrechte Läufer unter Stahlteilen und Gesimsen)
	rostfahne: { g: 64, mass: [1, 1], rau: 1, male(x, g, r) {
		x.clearRect(0, 0, g, g * 1); const h = g;
		const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(96,52,26,0.65)'); gr.addColorStop(0.6, 'rgba(80,46,26,0.3)'); gr.addColorStop(1, 'rgba(70,44,28,0)');
		x.fillStyle = gr; x.beginPath(); x.moveTo(g * 0.3, 0); x.lineTo(g * 0.7, 0); x.lineTo(g * 0.58, h); x.lineTo(g * 0.42, h); x.fill();
		for (let i = 0; i < 6; i++) { const px = g * (0.3 + r() * 0.4); x.fillStyle = `rgba(90,50,26,${0.12 + r() * 0.2})`; x.fillRect(px, 0, 1.5, h * (0.4 + r() * 0.6)); }
	} },
	gras: { g: 256, mass: [4, 4], rau: 1, male(x, g, r) {
		x.fillStyle = '#5d7a3a'; x.fillRect(0, 0, g, g); flecken(x, g, g, 40, 'rgba(110,140,60,0.35)', r, 10, 40); flecken(x, g, g, 30, 'rgba(60,80,34,0.4)', r, 10, 36); flecken(x, g, g, 12, 'rgba(150,140,80,0.3)', r, 8, 26);
		for (let i = 0; i < 1600; i++) { const c = 70 + r() * 70; x.fillStyle = `rgba(${c * 0.7 | 0},${c | 0},${c * 0.4 | 0},0.6)`; x.fillRect(r() * g, r() * g, 1, 2 + r() * 4); }
	} },
	erde: { g: 256, mass: [5, 5], rau: 0.55, male(x, g, r) {
		x.fillStyle = '#4b3c2c'; x.fillRect(0, 0, g, g); flecken(x, g, g, 30, 'rgba(90,70,50,0.4)', r, 12, 44); flecken(x, g, g, 20, 'rgba(30,22,16,0.5)', r, 10, 36);
		x.strokeStyle = 'rgba(25,18,12,0.5)'; x.lineWidth = 5; for (const o of [g * 0.3, g * 0.6]) { x.beginPath(); for (let i = 0; i <= 8; i++) { const px = i * g / 8, py = o + Math.sin(i * 0.9 + o) * 6; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
		for (let i = 0; i < 600; i++) { const c = 90 + r() * 60; x.fillStyle = `rgba(${c | 0},${c * 0.8 | 0},${c * 0.55 | 0},0.45)`; x.fillRect(r() * g, r() * g, 1.5 + r() * 2.5, 1.5 + r() * 2); }
	} },
	// Beton, verwittert grau (Dicksafttanks mit flachem Dach, Mauern, Sockel)
	beton: { g: 256, mass: [3, 3], rau: 0.95, male(x, g, r) {
		x.fillStyle = '#8f8d86'; x.fillRect(0, 0, g, g); for (let j = 0; j < 4; j++) { x.fillStyle = 'rgba(50,48,44,0.35)'; x.fillRect(0, j * g / 4, g, 1.6); }
		flecken(x, g, g, 40, 'rgba(70,68,60,0.28)', r, 10, 44); flecken(x, g, g, 22, 'rgba(190,186,176,0.22)', r, 10, 40); spuren(x, g, 22, 'rgba(40,40,34,0.3)', r); korn(x, g, g, 16, r);
	} },
	// Gleitbeton (Runde 4, Silos/Tanks): glatt, mittelgrau, kaum Fleckung; feine waagerechte Arbeitsfugen alle 1,2 m (Gleitschalung-Hübe), darunter leichter Wassernasen-Schatten;
	// von jeder Fuge laufen schmale, weiche Wasserfahnen nach unten (dunkler, nach unten auslaufend) – keine Flecken, keine Striche
	gleitbeton: { g: 512, mass: [4.8, 4.8], rau: 0.92, male(x, g, r) {
		x.fillStyle = '#9b988f'; x.fillRect(0, 0, g, g);
		flecken(x, g, g, 8, 'rgba(120,116,106,0.07)', r, 90, 200); flecken(x, g, g, 7, 'rgba(196,192,180,0.07)', r, 90, 200);
		for (let j = 0; j < 4; j++) {
			const y0 = j * g / 4;
			for (let i = 0; i < 18; i++) { const px = r() * g, w = 2 + r() * 7, l = g / 4 * (0.5 + r() * 0.5), gr = x.createLinearGradient(0, y0, 0, y0 + l); gr.addColorStop(0, `rgba(56,54,48,${0.10 + r() * 0.12})`); gr.addColorStop(1, 'rgba(56,54,48,0)'); x.fillStyle = gr; x.fillRect(px, y0, w, l); }
			x.fillStyle = 'rgba(58,56,50,0.42)'; x.fillRect(0, y0, g, 1.5); x.fillStyle = 'rgba(214,210,198,0.22)'; x.fillRect(0, y0 + 1.5, g, 1.3); x.fillStyle = 'rgba(40,38,34,0.10)'; x.fillRect(0, y0 + 2.8, g, 3);
		}
		korn(x, g, g, 9, r);
	} },
	// Putz/Beton hell (Pilaster der Klinkerbauten, Fensterbänder)
	putz: { g: 128, mass: [3, 3], rau: 0.9, male(x, g, r) { x.fillStyle = '#cdc6b4'; x.fillRect(0, 0, g, g); flecken(x, g, g, 20, 'rgba(120,112,96,0.2)', r, 8, 30); korn(x, g, g, 12, r); } },
	// Dach: Bitumenbahn dunkelgrau mit Nähten
	dach: { g: 256, mass: [3, 3], rau: 0.8, male(x, g, r) {
		x.fillStyle = '#585b5e'; x.fillRect(0, 0, g, g); const n = 6, w = g / n;
		for (let i = 0; i < n; i++) { const c = 84 + (r() - 0.5) * 14; x.fillStyle = `rgb(${c | 0},${c + 2 | 0},${c + 3 | 0})`; x.fillRect(i * w + 1, 0, w - 2, g); x.fillStyle = 'rgba(20,22,24,0.55)'; x.fillRect(i * w, 0, 1.6, g); }
		flecken(x, g, g, 24, 'rgba(40,44,40,0.25)', r, 10, 40); flecken(x, g, g, 10, 'rgba(140,146,120,0.14)', r, 10, 30); korn(x, g, g, 14, r);
	} },
	// Dach hell: Blech/Kies (Hallen)
	dachHell: { g: 256, mass: [3, 3], rau: 0.7, male(x, g, r) {
		x.fillStyle = '#9a9b97'; x.fillRect(0, 0, g, g); const n = 8, w = g / n;
		for (let i = 0; i < n; i++) { const c = 150 + (r() - 0.5) * 16; x.fillStyle = `rgb(${c | 0},${c | 0},${c - 4 | 0})`; x.fillRect(i * w + 1, 0, w - 2, g); x.fillStyle = 'rgba(40,40,38,0.4)'; x.fillRect(i * w, 0, 1.4, g); }
		flecken(x, g, g, 20, 'rgba(70,74,60,0.2)', r, 10, 36); korn(x, g, g, 12, r);
	} },
	// Platz: helle Schotter-/Betonfläche mit Reifenspuren (Luftbild: hellgrau-sandig)
	platz: { g: 256, mass: [6, 6], rau: 1, male(x, g, r) {
		x.fillStyle = '#8c887d'; x.fillRect(0, 0, g, g);
		for (let i = 0; i < 1500; i++) { const c = 104 + r() * 56; x.fillStyle = `rgba(${c | 0},${c - 3 | 0},${c - 10 | 0},0.6)`; x.fillRect(r() * g, r() * g, 1 + r() * 2.4, 1 + r() * 2); }
		flecken(x, g, g, 22, 'rgba(110,104,92,0.22)', r, 14, 50); flecken(x, g, g, 14, 'rgba(60,52,40,0.2)', r, 8, 30);
		x.strokeStyle = 'rgba(70,60,48,0.22)'; x.lineWidth = 3; for (let k = 0; k < 4; k++) { const y = r() * g; x.beginPath(); x.moveTo(0, y); x.lineTo(g, y + (r() - 0.5) * 30); x.stroke(); }
		korn(x, g, g, 14, r);
	} },
	asphalt: { g: 256, mass: [4, 4], rau: 0.95, male(x, g, r) {
		x.fillStyle = '#55575a'; x.fillRect(0, 0, g, g);
		for (let i = 0; i < 2000; i++) { const c = 60 + r() * 60; x.fillStyle = `rgba(${c | 0},${c | 0},${c + 2 | 0},0.6)`; x.fillRect(r() * g, r() * g, 1 + r() * 2, 1 + r() * 2); }
		flecken(x, g, g, 18, 'rgba(30,30,32,0.3)', r, 14, 50); flecken(x, g, g, 10, 'rgba(150,150,146,0.12)', r, 14, 40); korn(x, g, g, 10, r);
	} },
	// Kalk (Carbokalk/Schlammkalk): weißlich-beige, grobkrümelig
	kalk: { g: 256, mass: [5, 5], rau: 1, male(x, g, r) {
		x.fillStyle = '#d6d0bf'; x.fillRect(0, 0, g, g);
		for (let i = 0; i < 1800; i++) { const c = 190 + r() * 55; x.fillStyle = `rgba(${c | 0},${c - 4 | 0},${c - 16 | 0},0.7)`; x.beginPath(); x.arc(r() * g, r() * g, 1 + r() * 2.6, 0, 7); x.fill(); }
		flecken(x, g, g, 18, 'rgba(140,126,100,0.25)', r, 12, 46); korn(x, g, g, 10, r);
	} },
	// Wasser der Absetzteiche: dunkel braungrün, leicht schlierig
	teich: { g: 128, mass: [8, 8], rau: 0.12, male(x, g, r) {
		x.fillStyle = '#2b2d27'; x.fillRect(0, 0, g, g); flecken(x, g, g, 14, 'rgba(70,62,44,0.4)', r, 10, 40); flecken(x, g, g, 10, 'rgba(20,24,22,0.5)', r, 10, 40);
	} },
	// Rüben (Runde 3): dicht an dicht liegende, längliche Zuckerrüben (Kegel, Schulter oben, Spitze), schmutzig graubraun mit Erdkrusten; dunkle Fugen/Schatten zwischen den Körpern geben Tiefe
	rueben: { g: 512, mass: [2.4, 2.4], rau: 0.97, male(x, g, r) {
		x.fillStyle = '#3a2e22'; x.fillRect(0, 0, g, g);
		const px = g / 2.4;      // Pixel je Meter
		for (let lage = 0; lage < 3; lage++) for (let i = 0; i < 520; i++) {
			const cx = r() * g, cy = r() * g, a = r() * Math.PI * 2, L = (0.24 + r() * 0.14) * px, B = (0.09 + r() * 0.05) * px, t = r(), c = 124 + (r() - 0.5) * 36 + (lage - 1) * 14;
			for (const ox of [-g, 0, g]) for (const oy of [-g, 0, g]) {
				const qx = cx + ox, qy = cy + oy; if (qx < -L * 1.2 || qx > g + L * 1.2 || qy < -L * 1.2 || qy > g + L * 1.2) continue;
				x.save(); x.translate(qx, qy); x.rotate(a);
				const kontur = () => { x.beginPath(); x.moveTo(-L * 0.55, 0); x.quadraticCurveTo(-L * 0.35, -B, L * 0.15, -B); x.quadraticCurveTo(L * 0.5, -B * 0.95, L * 0.55, -B * 0.3); x.quadraticCurveTo(L * 0.6, 0, L * 0.55, B * 0.3); x.quadraticCurveTo(L * 0.5, B * 0.95, L * 0.15, B); x.quadraticCurveTo(-L * 0.35, B, -L * 0.55, 0); };
				x.save(); x.translate(B * 0.35, B * 0.5); kontur(); x.fillStyle = 'rgba(14,10,6,0.55)'; x.fill(); x.restore();   // Schlagschatten auf die darunterliegende Rübe
				const gr = x.createLinearGradient(0, -B, 0, B); gr.addColorStop(0, `rgb(${c + 36 | 0},${c + 24 | 0},${c - 2 | 0})`); gr.addColorStop(0.5, `rgb(${c | 0},${c - 12 | 0},${c - 34 | 0})`); gr.addColorStop(1, `rgb(${c - 44 | 0},${c - 54 | 0},${c - 72 | 0})`);
				kontur(); x.fillStyle = gr; x.fill();
				x.save(); kontur(); x.clip();
				x.fillStyle = `rgba(${86 + t * 30 | 0},${64 + t * 20 | 0},${42 + t * 14 | 0},${0.35 + t * 0.35})`; for (let k = 0; k < 4; k++) x.fillRect((r() - 0.6) * L, (r() - 0.5) * B * 1.6, L * (0.1 + r() * 0.3), B * (0.2 + r() * 0.5));   // Erdkrusten
				x.strokeStyle = 'rgba(70,52,34,0.4)'; x.lineWidth = 1; for (let k = 0; k < 3; k++) { const yy = (r() - 0.5) * B * 1.5; x.beginPath(); x.moveTo(-L * 0.5, yy); x.lineTo(L * 0.5, yy * 0.7); x.stroke(); }   // Wurzelrillen
				x.restore();
				x.restore();
			}
		}
		flecken(x, g, g, 22, 'rgba(50,38,26,0.35)', r, 14, 46); flecken(x, g, g, 10, 'rgba(150,134,108,0.14)', r, 10, 34); korn(x, g, g, 16, r);
	} },
	// Rost/Gitterrost, Laufstege
	rost: { g: 128, mass: [1.6, 1.6], rau: 0.55, male(x, g, r) { x.fillStyle = '#a8aaa8'; x.fillRect(0, 0, g, g); x.strokeStyle = 'rgba(60,64,66,0.8)'; x.lineWidth = 1.6; for (let i = 0; i < 16; i++) { x.beginPath(); x.moveTo(i * g / 16, 0); x.lineTo(i * g / 16, g); x.stroke(); x.beginPath(); x.moveTo(0, i * g / 8); x.lineTo(g, i * g / 8); x.stroke(); } korn(x, g, g, 10, r); } },
	// Stahlblech rostbraun (Rübenannahme-Gerüste, Kristallisatoren)
	rostbraun: { g: 128, mass: [2, 2], rau: 0.7, male(x, g, r) { x.fillStyle = '#7a4b34'; x.fillRect(0, 0, g, g); flecken(x, g, g, 20, 'rgba(50,30,20,0.35)', r, 8, 30); flecken(x, g, g, 14, 'rgba(160,100,60,0.3)', r, 6, 24); korn(x, g, g, 14, r); } },
};

let CACHE = null;
export function fabrikStoffe(renderer, klein = false) {
	if (CACHE) return CACHE;
	const S = CACHE = {}, aniso = Math.min(klein ? 2 : 8, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
	const tex = name => {
		const B = BILDER[name], c = document.createElement('canvas'); c.width = B.g; c.height = B.h || B.g;
		B.male(c.getContext('2d'), B.g, zufall(name.length * 911 + name.charCodeAt(0) * 29), B.h || B.g);
		let bild = c;
		if (klein && B.g > 128) { bild = document.createElement('canvas'); bild.width = c.width / 2; bild.height = c.height / 2; bild.getContext('2d').drawImage(c, 0, 0, bild.width, bild.height); }
		const t = new THREE.CanvasTexture(bild); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t;
	};
	for (const name in BILDER) { const B = BILDER[name]; S[name] = new THREE.MeshStandardMaterial({ map: tex(name), vertexColors: true, roughness: B.rau ?? 0.9, metalness: 0 }); S[name].userData.mass = B.mass; }
	for (const k of ['dach', 'dachHell', 'platz', 'asphalt', 'kalk', 'teich', 'rueben', 'platten', 'gras', 'erde', 'kies']) S[k].side = THREE.DoubleSide;
	for (const k of ['platz', 'asphalt', 'kalk', 'teich', 'platten', 'gras', 'erde', 'kies']) { S[k].polygonOffset = true; S[k].polygonOffsetFactor = -2; S[k].polygonOffsetUnits = -2; }
	// durchscheinende Auflagen: Reifenspuren, Rostfahnen (Alpha aus dem Bild, keine Tiefenschrift, über der Fläche)
	for (const k of ['spur', 'rostfahne']) { S[k].transparent = true; S[k].depthWrite = false; S[k].side = THREE.DoubleSide; S[k].polygonOffset = true; S[k].polygonOffsetFactor = k === 'spur' ? -5 : -3; S[k].polygonOffsetUnits = -5; S[k].userData.keinSchnee = true; }
	S.teich.metalness = 0.1; S.silo.metalness = 0.12; S.weissblech.metalness = 0.12; S.trapez.metalness = 0.15;
	const std = (farbe, o = {}) => new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.6, metalness: 0, ...o });
	S.farbe = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
	S.farbe2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05, side: THREE.DoubleSide });
	S.markWeiss = std(0xeeeeea, { roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }); S.markGelb = std(0xe2c21c, { roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide });
	S.bord = std(0xa9a69e, { roughness: 0.9 }); S.container = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 }); S.holzPalette = std(0x9a7a4c, { roughness: 0.9 }); S.sack = std(0xe9e6dc, { roughness: 0.8 }); S.gummi = std(0x1a1a1b, { roughness: 0.9 });
	S.lichtfleck = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, side: THREE.DoubleSide }); S.lichtfleck.userData.keinSchnee = true;
	S.stahl = std(0x8a9094, { roughness: 0.55, metalness: 0.3 }); S.stahlHell = std(0xc9cdcd, { roughness: 0.5, metalness: 0.2 });
	S.stahlDunkel = std(0x4a5054, { roughness: 0.55, metalness: 0.3 }); S.silber = std(0xc9cdce, { roughness: 0.5, metalness: 0.25 });
	S.weiss = std(0xf0efea, { roughness: 0.5, side: THREE.DoubleSide }); S.schwarz = std(0x1c1d1f, { roughness: 0.7 });
	S.gelb = std(0xe2c21c, { roughness: 0.5 }); S.rot = std(0xc02a1f, { roughness: 0.5 }); S.blau = std(0x2b62b8, { roughness: 0.5 }); S.gruen = std(0x4f8a3a, { roughness: 0.55 });
	S.rohr = std(0xd3d6d4, { roughness: 0.45, metalness: 0.25 }); S.rohrGrau = std(0x959a9d, { roughness: 0.5, metalness: 0.25 });
	S.rotWeiss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
	S.glas = new THREE.MeshStandardMaterial({ color: 0x5b7a8c, roughness: 0.12, metalness: 0.25, emissive: 0xffd49a, emissiveIntensity: 0, side: THREE.DoubleSide });
	S.glasHell = new THREE.MeshStandardMaterial({ color: 0xa6bfce, roughness: 0.15, metalness: 0.25, transparent: true, opacity: 0.9, emissive: 0xffe0b0, emissiveIntensity: 0, side: THREE.DoubleSide });
	S.rahmen = std(0xd9d6cf, { roughness: 0.5 }); S.rahmenDunkel = std(0x2b2e30, { roughness: 0.6 });
	S.lampe = new THREE.MeshStandardMaterial({ color: 0xfff1cf, roughness: 0.3, emissive: 0xffe2a8, emissiveIntensity: 0 });
	S.zaunBraun = std(0x5e3f2a, { roughness: 0.55, metalness: 0.45 }); S.zaun = std(0x6d7276, { roughness: 0.6, metalness: 0.5 }); S.maschen = new THREE.MeshStandardMaterial({ color: 0xc6ccd0, roughness: 0.5, metalness: 0.3, transparent: true, opacity: 0.42, side: THREE.DoubleSide, vertexColors: true, depthWrite: false });
	S.wasserBecken = new THREE.MeshStandardMaterial({ color: 0x4a4c42, roughness: 0.15, metalness: 0.2 }); S.schlamm = new THREE.MeshStandardMaterial({ color: 0x6e5f4c, roughness: 0.95 });
	S.rail = std(0x6a5f55, { roughness: 0.42, metalness: 0.7, side: THREE.DoubleSide }); S.schwelle = std(0x3b3329, { roughness: 0.95 }); S.schotter = std(0x77746d, { roughness: 1, side: THREE.DoubleSide });
	// Emblem: abgewandelt (Strahlenkranz aus grünen und blauen Strichen + Schriftzug „Nordsüß“), Foto: Nordseite der Silos
	{ const k = document.createElement('canvas'); k.width = 1024; k.height = 256; const x = k.getContext('2d'); x.clearRect(0, 0, 1024, 256);
		for (let i = 0; i < 9; i++) { const a = Math.PI * (0.55 + i * 0.11); x.strokeStyle = i < 4 ? '#3f9a45' : '#2b4f94'; x.lineWidth = 12 - i * 0.5; x.lineCap = 'round'; x.beginPath(); x.moveTo(110 + Math.cos(a) * 26, 150 + Math.sin(a) * 26 - 20); x.lineTo(110 + Math.cos(a) * 80, 150 + Math.sin(a) * 80 - 20); x.stroke(); }
		x.fillStyle = '#1f3a78'; x.font = '700 124px system-ui, Arial, sans-serif'; x.textBaseline = 'middle'; x.fillText('Nordsüß', 230, 128);
		const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
		S.emblem = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.05, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); }
	// Emblem-Tafel (weißer Quader mit grünem Strahlenkranz, Foto: Nordwest) – quadratisch
	{ const k = document.createElement('canvas'); k.width = k.height = 256; const x = k.getContext('2d'); x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 256, 256);
		for (let i = 0; i < 6; i++) { const a = Math.PI * (0.62 + i * 0.16); x.strokeStyle = i < 3 ? '#3f9a45' : '#2b4f94'; x.lineWidth = 22; x.lineCap = 'round'; x.beginPath(); x.moveTo(128 + Math.cos(a) * 30, 190 + Math.sin(a) * 30 - 40); x.lineTo(128 + Math.cos(a) * 100, 190 + Math.sin(a) * 100 - 40); x.stroke(); }
		const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; S.emblemQuadrat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); }
	// Pfützen: dunkles, spiegelndes Wasser auf den Plätzen
	S.pfuetze = new THREE.MeshStandardMaterial({ color: 0x3a3b38, roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.82, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, depthWrite: false, side: THREE.DoubleSide }); S.pfuetze.userData.keinSchnee = true;
	// Lichtkegel (Nacht): additiver, senkrechter Verlauf unter den Lampen
	{ S.lichtkegel = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { opacity: { value: 0 } },
		vertexShader: 'attribute vec3 color; varying vec3 vC; varying vec3 vN; varying vec3 vV; varying float vG; void main(){ vC = color; vG = uv.y; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
		fragmentShader: 'uniform float opacity; varying vec3 vC; varying vec3 vN; varying vec3 vV; varying float vG; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.7); gl_FragColor = vec4(vC * (0.15 + 0.85 * vG), f * opacity); }' });
		S.lichtkegel.userData.keinSchnee = true; Object.defineProperty(S.lichtkegel, 'opacity', { get() { return this.uniforms.opacity.value; }, set(v) { this.uniforms.opacity.value = v; } }); }
	S.eis = new THREE.MeshStandardMaterial({ color: 0xeaf2f8, emissive: 0x38444c, roughness: 0.78, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
	return S;
}
export const MASSE = k => BILDER[k]?.mass || [1, 1];

// ---------- Zeichenaufrufe sparen (Runde 3): einfarbige Stoffe (Stahl, Gummi, Lack, Rohr …) mit ihrer Farbe in die Eckfarben backen und in EINEN Sammelstoff legen ----------
// Wirkung: aus ~15 Stoffen je Sammler werden 2 (`metall`: leicht metallisch, `farbe`/`farbe2`: Lack/Gummi/Kunststoff). Sichtbar ändert sich nur die Glanzstufe minimal.
const ZU_METALL = ['stahl', 'stahlHell', 'stahlDunkel', 'silber', 'rohr', 'rohrGrau', 'zaun', 'zaunBraun'];
const ZU_FARBE = ['gummi', 'schwarz', 'gelb', 'rot', 'blau', 'gruen', 'sack', 'holzPalette', 'rahmen', 'rahmenDunkel', 'schlamm', 'bord', 'rotWeiss', 'wasserBecken', 'container'];
export function vereinfache(sam, S) {
	if (!S.metall) { S.metall = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3 }); }
	const bringe = (name, ziel) => {
		const liste = sam.t.get(name); if (!liste || !liste.length) return; const m = S[name], c = m.color || new THREE.Color(1, 1, 1);
		for (const g of liste) { const a = g.attributes.color; for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * c.r, a.getY(i) * c.g, a.getZ(i) * c.b); }
		const z = sam.liste(ziel); for (const g of liste) z.push(g); sam.t.delete(name);
	};
	for (const n of ZU_METALL) bringe(n, 'metall'); for (const n of ZU_FARBE) bringe(n, 'farbe'); bringe('weiss', 'farbe2');
}
