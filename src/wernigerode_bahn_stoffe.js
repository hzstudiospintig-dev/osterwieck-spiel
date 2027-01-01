// Wernigerode, Paket „bahn“ (31.12.2026): gemalte Oberflächen für Westerntor, HSB-Bahnhöfe, Bahnhof, Kirchen – alles im Code (CanvasTexture), keine Fotos.
// Farben nach Commons-Fotos (nur angesehen): Westerntor Bruchstein rotbraun-grau, Sylvestri Sandstein ocker + Bruchstein braun, Liebfrauen dunkler Bruchstein,
// Backstein HSB-Stellwerk orangerot gedeckt, Dächer Biberschwanz orangerot, Schiefer dunkelgrau, Holzverschalung dunkelbraun.
// Ein Stoff je Oberfläche, Bildstellen in Weltmetern (userData.mass = Meter je Wiederholung), Eckfarben färben ein (wie wernigerode_stoffe.js).
import * as THREE from 'three';
import { zufall } from './hoefe/bau.js';
import { Sam } from './brocken_geo.js';
import { schildTextur } from './brocken_stoffe.js';

function korn(x, b, h, st, r) { const d = x.getImageData(0, 0, b, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const k = (r() - 0.5) * st; p[i] += k; p[i + 1] += k; p[i + 2] += k; } x.putImageData(d, 0, 0); }
function flecken(x, b, h, n, farbe, r, r0 = 8, r1 = 30) {
	for (let i = 0; i < n; i++) { const px = r() * b, py = r() * h, rr = r0 + r() * (r1 - r0); for (const ox of [-b, 0, b]) for (const oy of [-h, 0, h]) { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rr); g.addColorStop(0, farbe); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px + ox - rr, py + oy - rr, rr * 2, rr * 2); } }
}
const rgb = (c, k = 1) => `rgb(${Math.min(255, c[0] * k) | 0},${Math.min(255, c[1] * k) | 0},${Math.min(255, c[2] * k) | 0})`;
// Mauerwerk aus unregelmäßigen Steinen in Lagen (Ecken leicht verzogen, Farbe je Lage und Stein, Regenstreifen); farben = Liste [r, g, b]
function mauer(x, g, r, farben, fuge, hMin, hMax, bMin, bMax, o = {}) {
	x.fillStyle = fuge; x.fillRect(0, 0, g, g);
	for (let y = 0; y < g;) {
		let hh = hMin + r() * (hMax - hMin); if (y + hh > g - hMin * 0.6) hh = g - y;
		let u = -r() * bMax; const reihe = [], lage = 0.94 + r() * 0.12;
		while (u < g) { const ww = bMin + r() * (bMax - bMin); reihe.push([u, ww]); u += ww; }
		for (const [u0, ww] of reihe) {
			const f = farben[r() * farben.length | 0], k = lage * (0.93 + r() * 0.14) * (r() < 0.05 ? 0.82 : 1), j = () => (r() - 0.5) * 2.2, h2 = hh - 1.6;
			for (const ox of [-g, 0, g]) {
				const X0 = u0 + 0.8 + ox, X1 = u0 + ww - 0.8 + ox, Y0 = y + 0.8, Y1 = y + h2;
				x.fillStyle = rgb(f, k); x.beginPath(); x.moveTo(X0 + j(), Y0 + j()); x.lineTo(X1 + j(), Y0 + j()); x.lineTo(X1 + j(), Y1 + j()); x.lineTo(X0 + j(), Y1 + j()); x.closePath(); x.fill();
				x.fillStyle = 'rgba(255,255,240,0.10)'; x.fillRect(X0 + 1, Y0, X1 - X0 - 2, 1.2); x.fillStyle = 'rgba(0,0,0,0.20)'; x.fillRect(X0 + 1, Y1 - 1, X1 - X0 - 2, 1.4);
				if (o.moos && r() < 0.06) { x.fillStyle = 'rgba(80,100,52,0.12)'; x.fillRect(X0, Y1 - 4, X1 - X0, 4); }
			}
		}
		y += hh;
	}
	// Regenstreifen und Verwitterung
	for (let i = 0; i < (o.streifen ?? 14); i++) { const px = r() * g, len = 30 + r() * 120, py = r() * g; for (const oy of [-g, 0]) { const gr = x.createLinearGradient(0, py + oy, 0, py + oy + len); gr.addColorStop(0, 'rgba(30,26,20,0.16)'); gr.addColorStop(1, 'rgba(30,26,20,0)'); x.fillStyle = gr; x.fillRect(px, py + oy, 2 + r() * 5, len); } }
}

export const BILDER = {
	// Westerntorturm: rotbrauner bis grauer Bruchstein, grobe Lagen
	bruchRot: { g: 256, mass: [2.6, 2.6], rau: 0.96, male(x, g, r) {
		mauer(x, g, r, [[182, 152, 130], [172, 150, 134], [188, 158, 132], [162, 146, 134], [180, 152, 124], [176, 142, 120]], '#6d5f53', 16, 32, 24, 70, { streifen: 8 });
		flecken(x, g, g, 6, 'rgba(90,100,70,0.05)', r, 30, 70); flecken(x, g, g, 5, 'rgba(40,34,28,0.06)', r, 30, 80); korn(x, g, g, 16, r);
	} },
	// Schiefer (Turmhelme, Kirchdächer): gedecktes Blaugrau mit hellen Kanten, versetzte Reihen
	schieferHell: { g: 256, mass: [2, 2], rau: 0.62, male(x, g, r) {
		x.fillStyle = '#4b5058'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 16) for (let u = (y / 16 % 2) * 12; u < g + 24; u += 24) { const c = 86 + r() * 36; x.fillStyle = `rgb(${c | 0},${c + 4 | 0},${c + 14 | 0})`; x.fillRect(u + 1, y + 1, 22, 15); x.fillStyle = 'rgba(255,255,255,0.1)'; x.fillRect(u + 1, y + 1, 22, 1.5); x.fillStyle = 'rgba(0,0,0,0.33)'; x.fillRect(u, y + 14, 24, 2); }
		flecken(x, g, g, 10, 'rgba(130,140,120,0.14)', r, 10, 40); korn(x, g, g, 14, r);
	} },
	// Kirchen-Bruchstein grau-braun (Liebfrauen, Sockel, Mauern)
	bruchBraun: { g: 256, mass: [2.6, 2.6], rau: 0.96, male(x, g, r) {
		mauer(x, g, r, [[172, 162, 146], [158, 148, 134], [180, 168, 148], [150, 144, 134], [166, 156, 140], [188, 176, 152]], '#7a7062', 12, 26, 16, 54, { streifen: 10, moos: false });
		flecken(x, g, g, 6, 'rgba(90,100,70,0.05)', r, 30, 70); flecken(x, g, g, 5, 'rgba(40,34,28,0.06)', r, 30, 80); korn(x, g, g, 16, r);
	} },
	// Sandsteinquader (Sylvestri, Gesimse, Lisenen): ocker-beige
	sandstein: { g: 256, mass: [2.4, 2.4], rau: 0.9, male(x, g, r) {
		mauer(x, g, r, [[210, 192, 154], [202, 182, 144], [216, 198, 160], [194, 174, 138]], '#9a8a6e', 14, 20, 40, 84, { streifen: 10 });
		flecken(x, g, g, 5, 'rgba(90,100,60,0.05)', r, 30, 70); korn(x, g, g, 12, r);
	} },
	// Backstein (Stellwerk HSB, Anbau): gedeckt orangerot, Läuferverband mit hellen Fugen
	backstein: { g: 256, mass: [2.4, 2.4], rau: 0.92, male(x, g, r) {
		x.fillStyle = '#b4a690'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < 256; y += 8) { let u = (y / 8 % 2) * 12 - 14; while (u < g) { const ww = 24 + r() * 3, c = r(), k = 0.9 + c * 0.2; for (const ox of [-g, 0, g]) { x.fillStyle = `rgb(${(150 + c * 34) * k | 0},${(70 + c * 22) * k | 0},${(48 + c * 14) * k | 0})`; x.fillRect(u + 1 + ox, y + 1, ww - 2, 6); } u += ww; } }
		flecken(x, g, g, 14, 'rgba(40,34,28,0.16)', r, 8, 36); flecken(x, g, g, 8, 'rgba(120,130,100,0.1)', r, 8, 30); korn(x, g, g, 18, r);
	} },
	// Klinker ocker-gelb (Bahnhofsplatz 3, Seitenflügel Bahnhof)
	klinkerGelb: { g: 256, mass: [2.4, 2.4], rau: 0.92, male(x, g, r) {
		x.fillStyle = '#b9ad94'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < 256; y += 8) { let u = (y / 8 % 2) * 12 - 14; while (u < g) { const ww = 24 + r() * 3, c = r(), k = 0.92 + c * 0.16; for (const ox of [-g, 0, g]) { x.fillStyle = `rgb(${(198 + c * 20) * k | 0},${(166 + c * 18) * k | 0},${(108 + c * 16) * k | 0})`; x.fillRect(u + 1 + ox, y + 1, ww - 2, 6); } u += ww; } }
		flecken(x, g, g, 14, 'rgba(60,50,30,0.14)', r, 8, 36); korn(x, g, g, 16, r);
	} },
	// Dachziegel (Biberschwanz): orangerot, Reihen versetzt, gerundete Schwanzenden
	dachRot: { g: 256, mass: [2.2, 2.2], rau: 0.86, male(x, g, r) {
		x.fillStyle = '#6a2c1c'; x.fillRect(0, 0, g, g);
		const hh = 16, bb = 14;
		for (let y = -hh; y < g; y += hh) for (let u = (Math.round(y / hh) % 2) * bb / 2 - bb; u < g + bb; u += bb) {
			const c = r(), k = 0.88 + c * 0.24;
			for (const ox of [-g, 0, g]) for (const oy of [-g, 0]) {
				const px = u + ox, py = y + oy; x.fillStyle = `rgb(${(188 + c * 22) * k | 0},${(84 + c * 20) * k | 0},${(52 + c * 12) * k | 0})`;
				x.beginPath(); x.moveTo(px + 0.5, py - 2); x.lineTo(px + bb - 0.5, py - 2); x.lineTo(px + bb - 0.5, py + hh - bb / 2); x.arc(px + bb / 2, py + hh - bb / 2, bb / 2 - 0.5, 0, Math.PI); x.lineTo(px + 0.5, py - 2); x.fill();
				x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(px + 0.5, py + hh - 3, bb - 1, 1.4);
			}
		}
		flecken(x, g, g, 16, 'rgba(70,84,44,0.16)', r, 8, 30); flecken(x, g, g, 14, 'rgba(30,20,16,0.18)', r, 10, 40); korn(x, g, g, 14, r);
	} },
	// Brettverschalung senkrecht, dunkelbraun mit Deckleisten
	brett: { g: 256, mass: [2.4, 2.4], rau: 0.9, male(x, g, r) {
		x.fillStyle = '#2c1f17'; x.fillRect(0, 0, g, g);
		for (let u = 0; u < g; u += 16) { const k = 0.8 + r() * 0.5; x.fillStyle = `rgb(${62 * k | 0},${42 * k | 0},${30 * k | 0})`; x.fillRect(u + 1, 0, 14, g); for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(20,12,8,0.35)'; x.fillRect(u + 2 + r() * 11, r() * g, 1, 10 + r() * 50); } x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(u + 15, 0, 1, g); }
		for (let u = 8; u < g; u += 48) { x.fillStyle = 'rgba(82,58,40,0.9)'; x.fillRect(u - 2, 0, 4, g); x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(u + 2, 0, 1, g); }
		flecken(x, g, g, 12, 'rgba(0,0,0,0.2)', r, 10, 40); korn(x, g, g, 14, r);
	} },
	// Hallenwand Lokschuppen: graue Trapezprofil-Paneele
	paneel: { g: 256, mass: [2.4, 2.4], rau: 0.7, male(x, g, r) {
		x.fillStyle = '#a7a499'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 16) { x.fillStyle = 'rgba(255,255,250,0.22)'; x.fillRect(0, y, g, 3); x.fillStyle = 'rgba(0,0,0,0.24)'; x.fillRect(0, y + 8, g, 4); }
		flecken(x, g, g, 8, 'rgba(60,56,46,0.07)', r, 20, 60); korn(x, g, g, 10, r);
	} },
	rolltor: { g: 256, mass: [2.4, 2.4], rau: 0.55, male(x, g, r) {
		x.fillStyle = '#d4c7a6'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 12) { x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(0, y, g, 2); x.fillStyle = 'rgba(255,255,240,0.2)'; x.fillRect(0, y + 2, g, 2); }
		flecken(x, g, g, 5, 'rgba(60,50,30,0.05)', r, 30, 70); korn(x, g, g, 8, r);
	} },
	asphalt: { g: 256, mass: [4, 4], rau: 0.96, boden: true, male(x, g, r) { x.fillStyle = '#4b4b4d'; x.fillRect(0, 0, g, g); flecken(x, g, g, 30, 'rgba(110,108,104,0.22)', r, 6, 30); flecken(x, g, g, 18, 'rgba(20,20,22,0.3)', r, 10, 40); for (let i = 0; i < 1400; i++) { const c = 70 + r() * 70; x.fillStyle = `rgb(${c | 0},${c | 0},${c + 2 | 0})`; x.fillRect(r() * g, r() * g, 1.5, 1.5); } korn(x, g, g, 18, r); } },
	// Bahnsteigbelag: Betonverbundsteine grau-rötlich im Läuferverband
	verbund: { g: 256, mass: [2.4, 2.4], rau: 0.95, boden: true, male(x, g, r) {
		x.fillStyle = '#6d6a64'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 16) for (let u = (y / 16 % 2) * 16; u < g + 32; u += 32) { const c = 128 + r() * 30; x.fillStyle = `rgb(${c + 6 | 0},${c - 4 | 0},${c - 8 | 0})`; x.fillRect(u + 1, y + 1, 30, 14); }
		flecken(x, g, g, 14, 'rgba(50,50,40,0.18)', r, 10, 40); korn(x, g, g, 14, r);
	} },
	// Granitkante / Bordstein
	granit: { g: 128, mass: [1.2, 1.2], rau: 0.8, male(x, g, r) { x.fillStyle = '#8c8c8e'; x.fillRect(0, 0, g, g); for (let i = 0; i < 700; i++) { const c = 90 + r() * 120; x.fillStyle = `rgb(${c | 0},${c | 0},${c + 4 | 0})`; x.fillRect(r() * g, r() * g, 2, 2); } } },
	// glatter Putz: fast einfarbig, feines Korn, leichte senkrechte Wasserspuren – keine Wolkenflecken
	putzGlatt: { g: 256, mass: [3, 3], rau: 0.93, male(x, g, r) {
		x.fillStyle = '#f4f2ea'; x.fillRect(0, 0, g, g);
		for (let i = 0; i < 26; i++) { const px = r() * g, len = 40 + r() * 140, py = r() * g; for (const oy of [-g, 0]) { const gr = x.createLinearGradient(0, py + oy, 0, py + oy + len); gr.addColorStop(0, 'rgba(90,84,70,0.05)'); gr.addColorStop(1, 'rgba(90,84,70,0)'); x.fillStyle = gr; x.fillRect(px, py + oy, 1 + r() * 3, len); } }
		korn(x, g, g, 9, r);
	} },
	// gedämpfter Dachziegel (Liebfrauen, Bahnhof): rotbraun, matt, ungleichmäßig
	dachMatt: { g: 256, mass: [2.2, 2.2], rau: 0.9, male(x, g, r) {
		x.fillStyle = '#5a3228'; x.fillRect(0, 0, g, g);
		const hh = 16, bb = 14;
		for (let y = -hh; y < g; y += hh) for (let u = (Math.round(y / hh) % 2) * bb / 2 - bb; u < g + bb; u += bb) {
			const c = r(), k = 0.92 + c * 0.3;
			for (const ox of [-g, 0, g]) for (const oy of [-g, 0]) { const px = u + ox, py = y + oy; x.fillStyle = `rgb(${(166 + c * 24) * k | 0},${(104 + c * 18) * k | 0},${(84 + c * 12) * k | 0})`;
				x.beginPath(); x.moveTo(px + 0.5, py - 2); x.lineTo(px + bb - 0.5, py - 2); x.lineTo(px + bb - 0.5, py + hh - bb / 2); x.arc(px + bb / 2, py + hh - bb / 2, bb / 2 - 0.5, 0, Math.PI); x.lineTo(px + 0.5, py - 2); x.fill(); x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(px + 0.5, py + hh - 3, bb - 1, 1.4); }
		}
		flecken(x, g, g, 22, 'rgba(70,84,44,0.16)', r, 8, 30); flecken(x, g, g, 18, 'rgba(24,16,12,0.2)', r, 10, 40); korn(x, g, g, 16, r);
	} },
	zinkT: { g: 128, mass: [2, 2], rau: 0.55, male(x, g, r) { x.fillStyle = '#9a9ea2'; x.fillRect(0, 0, g, g); for (let u = 0; u < g; u += 32) { x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(u, 0, 2, g); x.fillStyle = 'rgba(255,255,255,0.15)'; x.fillRect(u + 2, 0, 2, g); } korn(x, g, g, 10, r); } },
	grasT: { g: 128, mass: [2, 2], rau: 1, male(x, g, r) { x.fillStyle = '#7e9a4a'; x.fillRect(0, 0, g, g); flecken(x, g, g, 24, 'rgba(150,176,80,0.3)', r, 6, 24); flecken(x, g, g, 20, 'rgba(40,70,24,0.3)', r, 6, 24); korn(x, g, g, 30, r); } },
	kiesT: { g: 128, mass: [1.5, 1.5], rau: 1, male(x, g, r) { x.fillStyle = '#9a9488'; x.fillRect(0, 0, g, g); for (let i = 0; i < 900; i++) { const c = 110 + r() * 100; x.fillStyle = `rgb(${c | 0},${c - 4 | 0},${c - 12 | 0})`; x.fillRect(r() * g, r() * g, 2, 2); } } },
	weiss: { g: 32, mass: [1, 1], rau: 0.8, male(x, g) { x.fillStyle = '#ffffff'; x.fillRect(0, 0, g, g); } },
	// Eckquader (Lisenen, Ecken): große Sandsteinblöcke, abwechselnd lang und kurz
	eckstein: { g: 256, mass: [1.6, 1.6], rau: 0.88, male(x, g, r) { x.fillStyle = '#8f7f64'; x.fillRect(0, 0, g, g); for (let y = 0; y < g; y += 36) { const lang = (y / 36) % 2; const w = lang ? 150 : 76; for (let u = lang ? -20 : 0; u < g; u += w) { const c = 200 + r() * 24; x.fillStyle = `rgb(${c - 22 | 0},${c - 32 | 0},${c - 52 | 0})`; x.fillRect(u + 1.5, y + 1.5, w - 3, 33); } } flecken(x, g, g, 8, 'rgba(90,70,50,0.16)', r, 8, 28); korn(x, g, g, 14, r); } },
	// ---- Paket „bahn“ Runde 4 (31.12.2026): Dampflokwerkstatt, Busbahnhof, Lokeinsatzstelle ----
	// dunkler Klinker (Dampflokwerkstatt, nach Commons „Dampflokwerkstatt HSB Wernigerode 2023“): anthrazit, Riemchen im Läuferverband, dunkle Fuge
	klinkerDunkel: { g: 256, mass: [2.4, 2.4], rau: 0.78, male(x, g, r) {
		x.fillStyle = '#3b3c40'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < 256; y += 7) { let u = (y / 7 % 2) * 13 - 14; while (u < g) { const ww = 25 + r() * 2, c = r(), k = 0.86 + c * 0.3; for (const ox of [-g, 0, g]) { x.fillStyle = `rgb(${(56 + c * 20) * k | 0},${(57 + c * 19) * k | 0},${(61 + c * 18) * k | 0})`; x.fillRect(u + 1 + ox, y + 0.6, ww - 2, 5.4); } u += ww; } }
		flecken(x, g, g, 8, 'rgba(0,0,0,0.12)', r, 10, 40); korn(x, g, g, 10, r);
	} },
	// Sichtbeton / helle Betonfertigteile (Lokschuppen Hbf): hellgrau, waagerechte Plattenfugen, Rußschleier
	betonHell: { g: 256, mass: [2.4, 2.4], rau: 0.9, male(x, g, r) {
		x.fillStyle = '#c9c7c0'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 64) { x.fillStyle = 'rgba(60,58,52,0.35)'; x.fillRect(0, y, g, 2); x.fillStyle = 'rgba(255,255,250,0.16)'; x.fillRect(0, y + 2, g, 2); }
		for (let u = 0; u < g; u += 128) { x.fillStyle = 'rgba(60,58,52,0.22)'; x.fillRect(u, 0, 1.5, g); }
		flecken(x, g, g, 16, 'rgba(60,56,48,0.1)', r, 14, 50); flecken(x, g, g, 6, 'rgba(30,28,24,0.16)', r, 20, 60); korn(x, g, g, 14, r);
	} },
	// lichtdurchlässige Wellplatte (Busdächer, Oberlichter): milchig weißgrau, Wellenschatten, Wellen in Längsrichtung (v)
	wellTransl: { g: 128, mass: [1.6, 1.6], rau: 0.4, male(x, g, r) {
		x.fillStyle = '#c9d2d6'; x.fillRect(0, 0, g, g);
		for (let u = 0; u < g; u += 16) { const gr = x.createLinearGradient(u, 0, u + 16, 0); gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(0.5, 'rgba(120,135,145,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0.35)'); x.fillStyle = gr; x.fillRect(u, 0, 16, g); }
		flecken(x, g, g, 8, 'rgba(80,92,64,0.08)', r, 10, 30); korn(x, g, g, 8, r);
	} },
	// anthrazit-graue Trapezblech-Verkleidung (obere Aufbauten der Werkstatt, Hallen): senkrechte Rippen
	trapezGrau: { g: 128, mass: [1.2, 1.2], rau: 0.5, male(x, g, r) {
		x.fillStyle = '#767a80'; x.fillRect(0, 0, g, g);
		for (let u = 0; u < g; u += 16) { const gr = x.createLinearGradient(u, 0, u + 16, 0); gr.addColorStop(0, 'rgba(255,255,255,0.26)'); gr.addColorStop(0.35, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.26)'); gr.addColorStop(1, 'rgba(0,0,0,0.04)'); x.fillStyle = gr; x.fillRect(u, 0, 16, g); }
		korn(x, g, g, 9, r);
	} },
	// Kohle: schwarz, grobkörnig mit Glanzpunkten
	kohleT: { g: 128, mass: [1.2, 1.2], rau: 0.5, male(x, g, r) {
		x.fillStyle = '#1b1b1d'; x.fillRect(0, 0, g, g);
		for (let i = 0; i < 700; i++) { const c = 20 + r() * 70, s = 1 + r() * 4; x.fillStyle = `rgb(${c | 0},${c | 0},${c + 4 | 0})`; x.fillRect(r() * g, r() * g, s, s * (0.6 + r() * 0.7)); }
		korn(x, g, g, 16, r);
	} },
	// Schlacke / Ruß-Schotter im Lokbereich: dunkelbraungrau
	schlackeT: { g: 128, mass: [1.6, 1.6], rau: 0.95, male(x, g, r) {
		x.fillStyle = '#34312f'; x.fillRect(0, 0, g, g);
		for (let i = 0; i < 600; i++) { const c = 40 + r() * 60; x.fillStyle = `rgb(${c | 0},${c - 3 | 0},${c - 6 | 0})`; x.fillRect(r() * g, r() * g, 2 + r() * 2, 2); }
		flecken(x, g, g, 10, 'rgba(10,8,6,0.3)', r, 10, 30); korn(x, g, g, 12, r);
	} },
	// Lamellenwand (Rückwände Busdächer): waagerechte Lamellen, grau
	lamelleT: { g: 128, mass: [1.0, 1.0], rau: 0.5, male(x, g, r) {
		x.fillStyle = '#7d8286'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 8) { x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(0, y, g, 2); x.fillStyle = 'rgba(0,0,0,0.38)'; x.fillRect(0, y + 4, g, 3); }
		korn(x, g, g, 8, r);
	} },
	lack: { g: 64, mass: [1, 1], rau: 0.5, male(x, g, r) { x.fillStyle = '#fff'; x.fillRect(0, 0, g, g); } },
};
// Efeu: ein organischer Blattfleck mit Alpha (nicht kachelnd; dichter in der Mitte, Rand franst aus) – als Quad vor die Wand gesetzt
function efeuBild() {
	const k = document.createElement('canvas'); k.width = k.height = 256; const x = k.getContext('2d'), r = zufall(4711);
	const cols = ['#4a7a36', '#5a8c40', '#3c6a2e', '#6c9846', '#82a24c'];
	for (let i = 0; i < 2600; i++) {
		const a0 = r() * 6.28, rr = Math.pow(r(), 0.55) * 118 * (0.8 + 0.25 * Math.sin(a0 * 3 + 1) + 0.12 * Math.sin(a0 * 7)), px = 128 + Math.cos(a0) * rr * 1.0, py = 128 + Math.sin(a0) * rr * 1.0, s = 5 + r() * 6, a = r() * 6.28;
		x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = r() < 0.05 ? '#7a3a2a' : cols[r() * 5 | 0]; x.beginPath(); x.moveTo(0, -s); x.lineTo(s * 0.8, 0); x.lineTo(s * 0.25, s * 0.35); x.lineTo(0, s * 0.8); x.lineTo(-s * 0.25, s * 0.35); x.lineTo(-s * 0.8, 0); x.closePath(); x.fill(); x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(-0.5, -s * 0.8, 1, s * 1.5); x.restore();
	}
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Zifferblatt-Textur mit Zeigern der aktuellen Minute: ein Bild für alle Uhren (für alle Mitspieler gleich, aus Date.now())
function uhrBild(stil) {
	const k = document.createElement('canvas'); k.width = k.height = 256; const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	const male = (jetzt) => {
		const x = k.getContext('2d'), z = berlin(jetzt), h = z.h % 12, m = z.m, c = 128;
		const grund = stil === 'weiss' ? '#f1efe6' : stil === 'blau' ? '#1f3f6a' : '#15181c', ziffer = stil === 'weiss' ? '#17181a' : '#d9b64a', rand = stil === 'weiss' ? '#2a2c2e' : '#c9a23c';
		x.clearRect(0, 0, 256, 256); x.fillStyle = rand; x.beginPath(); x.arc(c, c, 126, 0, 7); x.fill(); x.fillStyle = grund; x.beginPath(); x.arc(c, c, 116, 0, 7); x.fill();
		x.strokeStyle = ziffer; x.fillStyle = ziffer;
		for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, l = i % 5 ? 6 : 16; x.lineWidth = i % 5 ? 2 : 5; x.beginPath(); x.moveTo(c + Math.sin(a) * 112, c - Math.cos(a) * 112); x.lineTo(c + Math.sin(a) * (112 - l), c - Math.cos(a) * (112 - l)); x.stroke(); }
		if (stil !== 'weiss') { x.font = '700 22px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const rom = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.fillText(rom[i], c + Math.sin(a) * 86, c - Math.cos(a) * 86); } }
		const zeiger = (a, l, b) => { x.lineWidth = b; x.lineCap = 'round'; x.beginPath(); x.moveTo(c - Math.sin(a) * l * 0.12, c + Math.cos(a) * l * 0.12); x.lineTo(c + Math.sin(a) * l, c - Math.cos(a) * l); x.stroke(); };
		zeiger((h + m / 60) * Math.PI / 6, 62, 9); zeiger(m * Math.PI / 30, 96, 6); x.beginPath(); x.arc(c, c, 7, 0, 7); x.fill();
		t.needsUpdate = true;
	};
	return { t, male };
}

// Uhrzeit in Deutschland (für alle Mitspieler gleich, unabhängig von der Zeitzone des Rechners)
const FMT = typeof Intl !== 'undefined' ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }) : null;
function berlin(jetzt) { if (!FMT) { const d = new Date(jetzt); return { h: d.getUTCHours() + 1, m: d.getUTCMinutes() }; } const t = FMT.formatToParts(new Date(jetzt)); return { h: +t.find(p => p.type === 'hour').value, m: +t.find(p => p.type === 'minute').value }; }
let CACHE = null;
// ---------- Textur-Atlas: alle gemalten Kacheln in EINEM Bild, ein Stoff für alle Wände, Dächer, Beläge (ein Zeichenaufruf) ----------
// Wiederholung im Fragment-Shader über fract() in der Kachel (aTile = Lage im Atlas); uv in Weltmetern / Kachelmaß, Eckfarben färben ein.
export const TILES = {};
const ALIAS = { farbe: 'weiss', farbe2: 'weiss', kies: 'kiesT', zink: 'zinkT', putz: 'putzGlatt', putzD: 'putzGlatt', bruchBraunD: 'bruchBraun', sandsteinD: 'sandstein', schiefer: 'schieferHell', kopf: 'kopfT', gras: 'grasT', eck: 'eckstein' };
const _c = new THREE.Color();
export class SamA extends Sam {
	geo(mat, g, matrix = null, farbe = 0xffffff) {
		const T = TILES[ALIAS[mat] || mat]; if (!T) return super.geo(mat, g, matrix, farbe);
		g = g.index ? g.toNonIndexed() : g.clone(); if (matrix) g.applyMatrix4(matrix);
		const n = g.attributes.position.count; const keep = farbe === -1 && g.attributes.color; _c.set(keep ? 0xffffff : farbe); const col = keep ? g.attributes.color.array.slice(0, n * 3) : new Float32Array(n * 3), til = new Float32Array(n * 4);
		for (let i = 0; i < n; i++) { if (!keep) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; } til[i * 4] = T.x; til[i * 4 + 1] = T.y; til[i * 4 + 2] = T.w; til[i * 4 + 3] = T.h; }
		g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aTile', new THREE.BufferAttribute(til, 4));
		if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); else { const uv = g.attributes.uv; for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) / T.mass[0], uv.getY(i) / T.mass[1]); }
		for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'aTile'].includes(k)) g.deleteAttribute(k);
		this.liste('atlas').push(g); this.z += n; return g;
	}
}
// Zifferblätter: ein Bild mit drei Scheiben (weiß / blau / dunkel-gold), Zeiger der Minute aus Date.now()
export const uhrGeo = (r, art, seg = 36) => { const g = new THREE.CircleGeometry(r, seg), i = art === 'uhrWeiss' ? 0 : art === 'uhrBlau' ? 1 : 2, uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) + i) / 3, uv.getY(k)); return g; };
const SCHILD = { schildWT: [0, 0, 512, 256], schildDB: [512, 0, 512, 128], schildBus: [512, 128, 192, 192], schildBf: [512, 320, 512, 64], schildBw: [512, 384, 512, 96], schildTaxi: [0, 256, 192, 192], schildWeg: [704, 128, 320, 192],
	schildDLW: [0, 512, 768, 96], schildHSBw: [0, 608, 512, 128], schildH: [512, 608, 128, 128], schildP: [640, 608, 128, 128], schildPR: [768, 608, 256, 128], schildLES: [0, 800, 512, 96] };
for (let k = 1; k <= 9; k++) SCHILD['schildN' + k] = [(k - 1) * 64, 736, 64, 64];
const SH = 1024;
export function schildQuad(D, name, x, y, z, ry, w, h) {
	const R = SCHILD[name], u0 = R[0] / 1024, u1 = (R[0] + R[2]) / 1024, v1 = 1 - R[1] / SH, v0 = 1 - (R[1] + R[3]) / SH, ex = [Math.cos(ry), -Math.sin(ry)], nz = [Math.sin(ry), Math.cos(ry)];
	const P = (a, b, d) => [x + ex[0] * a + nz[0] * d, y + b, z + ex[1] * a + nz[1] * d];
	D.vier('schild', P(-w / 2, -h / 2, 0.02), P(w / 2, -h / 2, 0.02), P(w / 2, h / 2, 0.02), P(-w / 2, h / 2, 0.02), [u0, v0], [u1, v0], [u1, v1], [u0, v1], 0xffffff);
	D.vier('schild', P(w / 2, -h / 2, -0.02), P(-w / 2, -h / 2, -0.02), P(-w / 2, h / 2, -0.02), P(w / 2, h / 2, -0.02), [u0, v0], [u1, v0], [u1, v1], [u0, v1], 0xffffff);
}
// Zifferblätter: drei Scheiben in einem Bild
function uhrAtlas() {
	const k = document.createElement('canvas'); k.width = 768; k.height = 256; const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const stile = ['weiss', 'blau', 'dunkel'];
	const male = jetzt => {
		const x = k.getContext('2d'), z = berlin(jetzt), h = z.h % 12, m = z.m; x.clearRect(0, 0, 768, 256);
		stile.forEach((stil, i) => { const c = 128, ox = i * 256; x.save(); x.translate(ox, 0);
			const grund = stil === 'weiss' ? '#f1efe6' : stil === 'blau' ? '#1f3f6a' : '#15181c', ziffer = stil === 'weiss' ? '#17181a' : '#d9b64a', rand = stil === 'weiss' ? '#2a2c2e' : '#c9a23c';
			x.fillStyle = rand; x.beginPath(); x.arc(c, c, 126, 0, 7); x.fill(); x.fillStyle = grund; x.beginPath(); x.arc(c, c, 116, 0, 7); x.fill(); x.strokeStyle = ziffer; x.fillStyle = ziffer;
			for (let q = 0; q < 60; q++) { const a = q * Math.PI / 30, l = q % 5 ? 6 : 16; x.lineWidth = q % 5 ? 2 : 5; x.beginPath(); x.moveTo(c + Math.sin(a) * 112, c - Math.cos(a) * 112); x.lineTo(c + Math.sin(a) * (112 - l), c - Math.cos(a) * (112 - l)); x.stroke(); }
			if (stil !== 'weiss') { x.font = '700 22px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const rom = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']; for (let q = 0; q < 12; q++) { const a = q * Math.PI / 6; x.fillText(rom[q], c + Math.sin(a) * 86, c - Math.cos(a) * 86); } }
			const zeiger = (a, l, b) => { x.lineWidth = b; x.lineCap = 'round'; x.beginPath(); x.moveTo(c - Math.sin(a) * l * 0.12, c + Math.cos(a) * l * 0.12); x.lineTo(c + Math.sin(a) * l, c - Math.cos(a) * l); x.stroke(); };
			zeiger((h + m / 60) * Math.PI / 6, 62, 9); zeiger(m * Math.PI / 30, 96, 6); x.beginPath(); x.arc(c, c, 7, 0, 7); x.fill(); x.restore(); });
		t.needsUpdate = true;
	};
	male(Date.now()); return { t, male };
}
function glasBild(blei = false) { // Himmelsspiegelung: oben hell, unten dunkel, schräger Lichtstreif
	const k = document.createElement('canvas'); k.width = 64; k.height = 128; const x = k.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 128);
	gr.addColorStop(0, '#c4dcec'); gr.addColorStop(0.45, '#7f9fb4'); gr.addColorStop(1, '#2f414d'); x.fillStyle = gr; x.fillRect(0, 0, 64, 128);
	x.fillStyle = 'rgba(255,255,255,0.18)'; x.beginPath(); x.moveTo(0, 20); x.lineTo(26, 0); x.lineTo(44, 0); x.lineTo(0, 54); x.fill(); x.beginPath(); x.moveTo(20, 128); x.lineTo(64, 70); x.lineTo(64, 100); x.lineTo(44, 128); x.fill();
	if (blei) { x.strokeStyle = 'rgba(30,32,36,0.55)'; x.lineWidth = 1.6; for (let i = -128; i < 128; i += 12) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.stroke(); x.beginPath(); x.moveTo(i + 128, 0); x.lineTo(i, 128); x.stroke(); } }
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function bahnStoffe(renderer, klein, basis) {
	if (CACHE) return CACHE;
	const S = CACHE = Object.assign({}, basis), aniso = Math.min(klein ? 2 : 8, renderer?.capabilities?.getMaxAnisotropy?.() || 1), sc = klein ? 0.5 : 1, CELL = 256 * sc, N = 6, SIZE = CELL * N;
	const atlas = document.createElement('canvas'); atlas.width = atlas.height = SIZE; const ax = atlas.getContext('2d'); S._tex = {};
	const namen = Object.keys(BILDER).filter(k => k !== 'lack'); namen.push('kopfT'); let slot = 0;
	for (const name of namen) {
		let c, mass;
		if (name === 'kopfT') { c = basis.kopf?.map?.image; mass = basis.kopf?.userData?.mass || [1.6, 1.6]; if (!c) continue; }
		else { const B = BILDER[name]; c = document.createElement('canvas'); c.width = B.g; c.height = B.h || B.g; B.male(c.getContext('2d'), c.width, zufall(name.length * 977 + name.charCodeAt(0) * 31 + name.charCodeAt(name.length - 1) * 7), c.height); mass = B.mass; }
		const cx = slot % N, cy = slot / N | 0; slot++; ax.drawImage(c, cx * CELL, cy * CELL, CELL, CELL); S._tex[name] = c;
		TILES[name] = { x: cx / N, y: 1 - (cy + 1) / N, w: 1 / N, h: 1 / N, mass };
	}
	const at = new THREE.CanvasTexture(atlas); at.colorSpace = THREE.SRGBColorSpace; at.anisotropy = aniso; at.generateMipmaps = true; at.minFilter = THREE.LinearMipmapLinearFilter;
	S.atlas = new THREE.MeshStandardMaterial({ map: at, vertexColors: true, roughness: 0.88, metalness: 0, side: THREE.DoubleSide }); S.atlas.userData.mass = [1, 1];
	S.atlas.onBeforeCompile = sh => {
		sh.uniforms.uTexel = { value: 1 / SIZE };
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTile;\nvarying vec4 vTile;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTile = aTile;');
		sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTile;\nuniform float uTexel;').replace('#include <map_fragment>', `#ifdef USE_MAP
	vec2 tuv = vTile.xy + vec2(uTexel * 2.5) + fract(vMapUv) * (vTile.zw - vec2(uTexel * 5.0));
	vec4 sampledDiffuseColor = textureGrad(map, tuv, dFdx(vMapUv) * vTile.zw, dFdy(vMapUv) * vTile.zw);
	diffuseColor *= sampledDiffuseColor;
#endif`);
	};
	S.atlas.customProgramCacheKey = () => 'bahn-atlas';
	// einzelne Kacheln als eigene Stoffe nur für die nachts angestrahlten Türme
	const tex = name => { const t = new THREE.CanvasTexture(S._tex[name]); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };
	S.leuchten = [];
	S.anstrahl = (name, y0, y1) => {
		const m = new THREE.MeshStandardMaterial({ map: tex(name), vertexColors: true, roughness: BILDER[name].rau ?? 0.9, metalness: 0, side: THREE.DoubleSide }); m.userData.mass = BILDER[name].mass;
		m.emissive = new THREE.Color(0xffc690); m.emissiveMap = m.map; m.emissiveIntensity = 0;
		m.onBeforeCompile = sh => { sh.uniforms.uY0 = { value: y0 }; sh.uniforms.uY1 = { value: y1 };
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY; uniform float uY0; uniform float uY1;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - smoothstep(uY0, uY1, vWY);'); };
		m.customProgramCacheKey = () => 'bahn-anstrahl-' + name; S.leuchten.push(m); return m;
	};
	// Efeu (Alpha)
	S.efeu = new THREE.MeshStandardMaterial({ map: efeuBild(), vertexColors: true, roughness: 0.9, alphaTest: 0.5, side: THREE.DoubleSide }); S.efeu.userData.mass = [1, 1];
	// Fenster mit Himmelsspiegelung; nachts je Fenster warm / kühl / dunkel (drei Stoffe)
	const gt = glasBild(), gk = glasBild(true), glas = (emi, farbe, tx = gt) => { const m = new THREE.MeshStandardMaterial({ map: tx, vertexColors: true, color: farbe, roughness: 0.18, metalness: 0.2, emissive: emi, emissiveIntensity: 0, side: THREE.DoubleSide }); m.userData.mass = [1, 1]; return m; };
	S.glasA = glas(0xffc77a, 0xffffff); S.glasB = glas(0xffe8c4, 0xf2f6fa); S.glasC = glas(0x000000, 0xb8c4cc); S.glasK = glas(0xffb860, 0xffffff, gk);
	const std = (farbe, o = {}) => new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.6, metalness: 0, ...o });
	S.lampeA = new THREE.MeshStandardMaterial({ color: 0xfff1cf, roughness: 0.3, emissive: 0xffe2a8, emissiveIntensity: 0 });
	{ const k = document.createElement('canvas'); k.width = k.height = 128; const x = k.getContext('2d'), gr = x.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,214,150,0.95)'); gr.addColorStop(0.35, 'rgba(255,196,120,0.45)'); gr.addColorStop(1, 'rgba(255,180,100,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
		const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; S.pfuetze = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: true }); S.pfuetze.userData.mass = [1, 1]; S.pfuetze.userData.keinSchnee = true; S.pfuetze.polygonOffset = true; S.pfuetze.polygonOffsetFactor = -4; S.pfuetze.polygonOffsetUnits = -4; }
	const ua = uhrAtlas(); S.uhrA = ua; S.uhr = new THREE.MeshStandardMaterial({ map: ua.t, roughness: 0.35, metalness: 0.1, emissive: 0xffffff, emissiveMap: ua.t, emissiveIntensity: 0 }); S.uhr.userData.mass = [1, 1];
	// Schilder in einem Bild
	{ const k = document.createElement('canvas'); k.width = 1024; k.height = SH; const x = k.getContext('2d'), put = (n, zeilen, o) => { const t = schildTextur(zeilen, o), R = SCHILD[n]; x.drawImage(t.image, R[0], R[1], R[2], R[3]); };
		put('schildWT', [['Wernigerode', 62], ['Westerntor', 62]], { grund: '#1d4f8f', schrift: '#f4f1e8', rand: '#f4f1e8', breite: 512, hoehe: 256 });
		put('schildDB', [['Wernigerode', 70]], { grund: '#e9e7de', schrift: '#1b1c1e', rand: '#1b1c1e', breite: 512, hoehe: 128 });
		put('schildBf', [['WESTERNTOR', 46]], { grund: '#2a1d16', schrift: '#f0e6d0', rand: null, breite: 512, hoehe: 64 });
		put('schildBw', [['WERNIGERODE', 56]], { grund: '#6e3a28', schrift: '#d9d2c4', rand: null, breite: 512, hoehe: 96 });
		put('schildTaxi', [['TAXI', 80]], { grund: '#e8b81c', schrift: '#17181a', rand: '#17181a', breite: 192, hoehe: 192 });
		put('schildWeg', [['Altstadt', 46], ['Rathaus', 46], ['Schloss', 46]], { grund: '#3b3f44', schrift: '#f2efe6', rand: '#f2efe6', breite: 320, hoehe: 192 });
		put('schildBus', [['H', 150]], { grund: '#1b7a3a', schrift: '#f4f1e8', rand: '#f4f1e8', breite: 192, hoehe: 192 });
		put('schildDLW', [['DAMPFLOKWERKSTATT', 74]], { grund: '#3a3b3f', schrift: '#efede8', rand: null, breite: 768, hoehe: 96 });
		put('schildHSBw', [['HSB', 62], ['Harzer Schmalspurbahnen', 30]], { grund: '#55585d', schrift: '#e8ece6', rand: '#c9cec6', breite: 512, hoehe: 128 });
		put('schildLES', [['Lokeinsatzstelle Wernigerode', 40]], { grund: '#e4e1d6', schrift: '#1b1c1e', rand: '#1b1c1e', breite: 512, hoehe: 96 });
		{ const sc = (px, py, w, h, f) => { x.save(); x.translate(px, py); f(w, h); x.restore(); };
			sc(512, 608, 128, 128, (w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#e9c61b'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.lineWidth = 4; x.strokeStyle = '#245c2e'; x.beginPath(); x.arc(64, 64, 52, 0, 7); x.stroke(); x.fillStyle = '#1d5a2c'; x.font = '700 80px system-ui, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('H', 64, 68); });
			sc(640, 608, 128, 128, (w, h) => { x.fillStyle = '#1d4f9a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#f4f1e8'; x.lineWidth = 6; x.strokeRect(5, 5, w - 10, h - 10); x.fillStyle = '#f4f1e8'; x.font = '700 92px system-ui, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('P', 64, 68); });
			sc(768, 608, 256, 128, (w, h) => { x.fillStyle = '#1d4f9a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#f4f1e8'; x.lineWidth = 6; x.strokeRect(5, 5, w - 10, h - 10); x.fillStyle = '#f4f1e8'; x.font = '700 60px system-ui, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('P+R', 128, 50); x.font = '700 28px system-ui, Arial, sans-serif'; x.fillText('Park & Ride', 128, 98); });
			for (let n = 1; n <= 9; n++) sc((n - 1) * 64, 736, 64, 64, (w, h) => { x.fillStyle = '#f4f1e8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1b1c1e'; x.lineWidth = 3; x.strokeRect(2, 2, w - 4, h - 4); x.fillStyle = '#1b1c1e'; x.font = '700 50px system-ui, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 32, 35); }); }
		const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; S.schild = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, alphaTest: 0.5, side: THREE.DoubleSide }); S.schild.userData.mass = [1, 1]; }
	return S;
}
export function uhrenAktualisieren(S, jetzt) { const m = Math.floor(jetzt / 60000); if (S._uhrMin === m) return; S._uhrMin = m; S.uhrA.male(jetzt); }
