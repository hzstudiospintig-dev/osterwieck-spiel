// Wernigerode Altstadt (31.12.2026): gemalte Oberflächen für Rathaus, Markt und die bekannten Fachwerkhäuser – alles im Code (CanvasTexture), keine Fotos.
// Farben nach Commons-Fotos (nur angesehen): Rathaus EG warmes Creme/Ocker, Gefach lachs-orange, Balken fast schwarzbraun, Schiefer dunkelblaugrau,
// Wohltäterbrunnen dunkelgrau mit roten Zierleisten, Gold, türkisgrüner Fuß; Krummelsches Haus ganz in braunem Schnitzwerk.
// Bildstellen in Weltmetern (userData.mass), Eckfarben färben ein (wie wernigerode_stoffe.js). Nacht: Texturen glimmen warm (angestrahlt), Fenster einzeln (uv.x = Helligkeit 0…1).
import * as THREE from 'three';
import { zufall } from './hoefe/bau.js';

function korn(x, b, h, st, r) { const d = x.getImageData(0, 0, b, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const k = (r() - 0.5) * st; p[i] += k; p[i + 1] += k; p[i + 2] += k; } x.putImageData(d, 0, 0); }
function flecken(x, b, h, n, farbe, r, r0 = 8, r1 = 30) {
	for (let i = 0; i < n; i++) { const px = r() * b, py = r() * h, rr = r0 + r() * (r1 - r0); for (const ox of [-b, 0, b]) for (const oy of [-h, 0, h]) { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rr); g.addColorStop(0, farbe); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px + ox - rr, py + oy - rr, rr * 2, rr * 2); } }
}
export const BILDER = {
	// Putz: fast weiß, Eckfarbe tönt ein; feine Unebenheit, Regenfahnen
	putz: { g: 256, mass: [3, 3], rau: 0.95, male(x, g, r) {
		x.fillStyle = '#f3f0e8'; x.fillRect(0, 0, g, g); flecken(x, g, g, 30, 'rgba(120,108,86,0.07)', r, 8, 40);
		korn(x, g, g, 14, r);
	} },
	// Gefach: glatter Putz, Eckfarbe = Lachs/Creme/Ocker
	gefach: { g: 256, mass: [2, 2], rau: 0.92, male(x, g, r) {
		x.fillStyle = '#f7f3ea'; x.fillRect(0, 0, g, g); flecken(x, g, g, 16, 'rgba(120,104,80,0.06)', r, 12, 50);
		for (let i = 0; i < 500; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,250,0.3)' : 'rgba(80,68,50,0.13)'; x.fillRect(r() * g, r() * g, 1.5, 1.5); } korn(x, g, g, 12, r);
	} },
	// Balkenholz: dunkel, Maserung längs (Maserung läuft in v), Eckfarbe tönt (Rathaus fast schwarz, Krummel braun)
	balken: { g: 128, mass: [1, 1], rau: 0.85, male(x, g, r) {
		x.fillStyle = '#b9b2a8'; x.fillRect(0, 0, g, g);
		for (let i = 0; i < 70; i++) { const px = r() * g, c = r() < 0.5 ? 'rgba(0,0,0,0.20)' : 'rgba(255,255,255,0.10)'; x.fillStyle = c; x.fillRect(px, 0, 1 + r() * 1.5, g); }
		for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(r() * g, r() * g, 2 + r() * 3, 6 + r() * 9, 0, 0, 7); x.fill(); } korn(x, g, g, 22, r);
	} },
	// Sandstein/Quader (Portal, Brunnensockel, Sockel): warm hellgrau-ocker
	stein: { g: 256, mass: [2, 2], rau: 0.93, male(x, g, r) {
		x.fillStyle = '#9d968a'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g;) { const hh = 28 + r() * 16; for (let u = -r() * 50; u < g;) { const ww = 40 + r() * 50, c = 188 + r() * 30; x.fillStyle = `rgb(${c + 6 | 0},${c - 2 | 0},${c - 16 | 0})`; x.fillRect(u + 1.5, y + 1.5, ww - 3, hh - 3); u += ww; } y += hh; }
		flecken(x, g, g, 14, 'rgba(70,86,50,0.16)', r, 6, 26); flecken(x, g, g, 10, 'rgba(50,44,36,0.18)', r, 8, 30); korn(x, g, g, 20, r);
	} },
	// Schiefer: regelmäßige Reihen, leichte Farbunterschiede blau/braun
	schiefer: { g: 256, mass: [2, 2], rau: 0.78, male(x, g, r) {
		x.fillStyle = '#4a5060'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 16) for (let u = (y / 16 % 2) * 11; u < g + 22; u += 22) { const c = 72 + r() * 32, w = r() < 0.2 ? 6 : 0; x.fillStyle = `rgb(${c + w | 0},${c + 3 | 0},${c + 11 - w | 0})`; x.fillRect(u + 1, y + 1, 20, 14); x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(u, y + 14, 22, 2); x.fillStyle = 'rgba(255,255,255,0.05)'; x.fillRect(u + 1, y + 1, 20, 1); }
		flecken(x, g, g, 10, 'rgba(120,130,110,0.10)', r, 10, 40); korn(x, g, g, 10, r);
	} },
	// Dachziegel (Biberschwanz): rotbraun, gerundete Unterkanten
	ziegel: { g: 256, mass: [2, 2], rau: 0.88, male(x, g, r) {
		x.fillStyle = '#6e3a2a'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 14) for (let u = (y / 14 % 2) * 8; u < g + 16; u += 16) { const c = r(); x.fillStyle = `rgb(${150 + c * 50 | 0},${72 + c * 26 | 0},${52 + c * 18 | 0})`; x.beginPath(); x.moveTo(u + 0.5, y); x.lineTo(u + 15.5, y); x.lineTo(u + 15.5, y + 9); x.quadraticCurveTo(u + 8, y + 18, u + 0.5, y + 9); x.fill(); }
		flecken(x, g, g, 14, 'rgba(70,90,50,0.2)', r, 8, 30); flecken(x, g, g, 10, 'rgba(40,30,25,0.18)', r, 8, 30); korn(x, g, g, 12, r);
	} },
	// Kopfsteinpflaster Granit, hellgrau bis mittelgrau, unregelmäßig; Bogenreihen werden im Bau über Eckfarben angedeutet
	kopf: { g: 512, mass: [4, 4], rau: 0.95, boden: true, male(x, g, r) {
		x.fillStyle = '#4a4946'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g;) { const hh = 15 + r() * 6; for (let u = -r() * 12; u < g;) { const ww = 13 + r() * 9, c = 108 + r() * 70, w = r(); x.fillStyle = `rgb(${c + (w < 0.2 ? 14 : 4) | 0},${c | 0},${c - (w < 0.2 ? 4 : 10) | 0})`; x.beginPath(); x.ellipse(u + ww / 2 + 1, y + hh / 2 + (r() - 0.5), ww / 2 - 0.4, hh / 2 - 0.4, (r() - 0.5) * 0.3, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,0.06)'; x.fillRect(u + 2, y + 1, ww - 5, 2); u += ww; } y += hh; }
		flecken(x, g, g, 18, 'rgba(55,64,40,0.16)', r, 10, 40); flecken(x, g, g, 14, 'rgba(30,30,28,0.2)', r, 10, 40); korn(x, g, g, 18, r);
	} },
	// Klinker-/Ziegelgefach (Wand, kein Dach): helle Steine im Läuferverband mit dunklerer Fuge; Eckfarbe färbt den Stein (gelb, orange, rot) – Fachwerk-Ausfachung nach Fotos (Westernstraße 35, Nicolaiplatz 2, Marktplatz 6-8)
	klinker: { g: 256, mass: [2, 2], rau: 0.9, male(x, g, r) {
		x.fillStyle = '#8d8a80'; x.fillRect(0, 0, g, g);
		for (let y = 0; y < g; y += 10) for (let u = (y / 10 % 2) * 14 - 14; u < g + 28; u += 28) { const c = 218 + r() * 30, w = r(); x.fillStyle = `rgb(${c + (w < 0.2 ? 6 : 0) | 0},${c - 4 | 0},${c - 14 - (w < 0.2 ? 6 : 0) | 0})`; x.fillRect(u + 1, y + 1, 26, 8); if (r() < 0.12) { x.fillStyle = 'rgba(70,50,30,0.12)'; x.fillRect(u + 1, y + 1, 26, 8); } }
		flecken(x, g, g, 12, 'rgba(60,50,40,0.10)', r, 10, 40); korn(x, g, g, 10, r);
	} },
	// Brettverkleidung (senkrechte Deckelschalung): Streifen mit Deckleisten, hell; Eckfarbe tönt (Burgstraße 58: graugrün)
	brett: { g: 256, mass: [2, 2], rau: 0.85, male(x, g, r) {
		x.fillStyle = '#eceae2'; x.fillRect(0, 0, g, g);
		for (let u = 0; u < g; u += 15) { const c = 226 + r() * 22; x.fillStyle = `rgb(${c | 0},${c - 3 | 0},${c - 12 | 0})`; x.fillRect(u + 1, 0, 13, g); x.fillStyle = 'rgba(40,36,30,0.30)'; x.fillRect(u, 0, 1.5, g); x.fillStyle = 'rgba(255,255,250,0.35)'; x.fillRect(u + 7, 0, 1, g); if (r() < 0.5) { x.fillStyle = 'rgba(60,46,30,0.10)'; x.fillRect(u + 3 + r() * 7, r() * g, 1.5, 20 + r() * 50); } }
		flecken(x, g, g, 10, 'rgba(70,64,50,0.08)', r, 10, 40); korn(x, g, g, 12, r);
	} },
	// Rinnen/Fugenband: dunkler, feiner
	rinne: { g: 128, mass: [2, 2], rau: 0.9, boden: true, male(x, g, r) {
		x.fillStyle = '#35342f'; x.fillRect(0, 0, g, g); for (let i = 0; i < 260; i++) { const c = 70 + r() * 60; x.fillStyle = `rgb(${c},${c - 2},${c - 8})`; x.beginPath(); x.ellipse(r() * g, r() * g, 3 + r() * 3, 3 + r() * 2, r() * 3, 0, 7); x.fill(); } korn(x, g, g, 16, r);
	} },
};
let CACHE = null;
// Nachtleuchten (Strahler auf Wahrzeichen): Emissive × Eckfarbe; Fenster: uv.x = Helligkeit
function nachtPatch(m, fenster) {
	m.onBeforeCompile = sh => {
		if (fenster) {
			sh.vertexShader = 'varying float vLit;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLit = uv.x;');
			sh.fragmentShader = 'varying float vLit;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vLit;\n #ifdef USE_COLOR\n totalEmissiveRadiance *= vColor.rgb;\n #endif');
		} else sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n #ifdef USE_COLOR\n totalEmissiveRadiance *= vColor.rgb;\n #endif');
	};
}
export function altstadtStoffe(renderer, klein = false) {
	if (CACHE) return CACHE;
	const S = CACHE = {}, aniso = Math.min(klein ? 2 : 8, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
	for (const name in BILDER) {
		const B = BILDER[name], c = document.createElement('canvas'); c.width = B.g; c.height = B.h || B.g;
		B.male(c.getContext('2d'), c.width, zufall(name.length * 977 + name.charCodeAt(0) * 31 + name.charCodeAt(name.length - 1) * 7), c.height);
		let bild = c; if (klein && B.g > 128) { bild = document.createElement('canvas'); bild.width = c.width / 2; bild.height = c.height / 2; bild.getContext('2d').drawImage(c, 0, 0, bild.width, bild.height); }
		const t = new THREE.CanvasTexture(bild); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
		S[name] = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: B.rau ?? 0.9, metalness: 0, emissive: 0xffc98a, emissiveMap: t, emissiveIntensity: 0 }); S[name].userData.mass = B.mass;
		nachtPatch(S[name], false);
		if (B.boden) { S[name].polygonOffset = true; S[name].polygonOffsetFactor = -2; S[name].polygonOffsetUnits = -2; }
	}
	for (const k of ['schiefer', 'ziegel']) S[k].side = THREE.DoubleSide;
	const std = (farbe, o = {}) => new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.6, metalness: 0, ...o });
	S.farbe = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.02 });
	S.farbe2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide });
	S.stoff = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
	S.laub = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
	S.glas = new THREE.MeshStandardMaterial({ color: 0x8fa3b0, roughness: 0.1, metalness: 0.15, emissive: 0xffd08a, emissiveIntensity: 0, side: THREE.DoubleSide }); S.glas.userData.mass = [1, 1]; nachtPatch(S.glas, true);
	// Fachwerk-Atlas (Minimal-Stufe): gemalte Felder mit Ständern, Riegeln und Streben; Zellen werden bei Bedarf gemalt
	{ const c = document.createElement('canvas'); c.width = c.height = 2048; const cx = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
		const A = S.fachAtlas = { map: new Map(), n: 0, zelle(key, malen) { let r = A.map.get(key); if (r) return r; const k = A.n < 255 ? A.n++ : 255, px = (k % 16) * 128, py = Math.floor(k / 16) * 128; cx.save(); cx.beginPath(); cx.rect(px, py, 128, 128); cx.clip(); cx.translate(px, py); malen(cx, 128); cx.restore(); t.needsUpdate = true; r = [(px + 1.5) / 2048, 1 - (py + 126.5) / 2048, (px + 126.5) / 2048, 1 - (py + 1.5) / 2048]; A.map.set(key, r); return r; } };
		S.fachK = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.92, metalness: 0, emissive: 0xffc98a, emissiveMap: t, emissiveIntensity: 0 }); S.fachK.userData.mass = [1, 1]; nachtPatch(S.fachK, false); }
	// Schnitzwerk (Krummelsches Haus): Albedo + aus der Höhe berechnete Normalen
	S.schnitz = schnitzStoff(aniso);
	S.gold = std(0xd9a93a, { roughness: 0.32, metalness: 0.75, emissive: 0xd9a93a, emissiveIntensity: 0 });
	S.kupfer = std(0x5b9c86, { roughness: 0.55, metalness: 0.35 });
	S.eisen = std(0x1c1c1e, { roughness: 0.55, metalness: 0.5 });
	S.wasser = new THREE.MeshStandardMaterial({ color: 0x5b8d96, roughness: 0.06, metalness: 0.25, transparent: true, opacity: 0.8 });
	S.lampe = new THREE.MeshStandardMaterial({ color: 0xfff1cf, roughness: 0.3, emissive: 0xffd48a, emissiveIntensity: 0 });
	return S;
}
// Nacht 0…1 setzen (Stoffe glimmen warm: angestrahlte Fassaden, glühende Fenster, Laternen)
export function altstadtNacht(S, n) {
	for (const k of ['putz', 'gefach', 'balken', 'stein', 'schiefer', 'ziegel', 'klinker', 'brett']) S[k].emissiveIntensity = n * 0.2;
	S.kopf.emissiveIntensity = n * 0.26; S.rinne.emissiveIntensity = n * 0.2; S.fachK.emissiveIntensity = n * 0.2; S.schnitz.emissiveIntensity = n * 0.2;
	S.glas.emissiveIntensity = n * 1.1; S.lampe.emissiveIntensity = n * 2.4; S.gold.emissiveIntensity = n * 0.25;
}

// ---------- Schnitztafeln (Barockfassade, 1674): Atlas 1024², 4 × 4 Felder à 256: Albedo und Höhe → Normalenbild ----------
// Felder: 0 Reliefband mit Figuren, 1 Reliefband mit Ranken, 2 Pilaster (hochkant), 3 Fensterrahmen-Füllung, 4 Konsolenband, 5 Tafel glatt mit Rosette, 6 Bogenfeld
function schnitzStoff(aniso) {
	const N = 1024, a = document.createElement('canvas'), h = document.createElement('canvas'); a.width = a.height = h.width = h.height = N; const xa = a.getContext('2d'), xh = h.getContext('2d'), r = zufall(4711);
	xa.fillStyle = '#e8b684'; xa.fillRect(0, 0, N, N); xh.fillStyle = '#404040'; xh.fillRect(0, 0, N, N);
	const hug = (x, y, rx, ry, g, rot = 0) => { xh.save(); xh.translate(x, y); xh.rotate(rot); const gr = xh.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry)); gr.addColorStop(0, `rgba(${g},${g},${g},1)`); gr.addColorStop(1, 'rgba(64,64,64,0)'); xh.fillStyle = gr; xh.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry)); xh.beginPath(); xh.arc(0, 0, Math.max(rx, ry), 0, 7); xh.fill(); xh.restore(); };
	const rahmen = (x0, y0, w, hh) => { xh.strokeStyle = '#d0d0d0'; xh.lineWidth = 7; xh.strokeRect(x0 + 8, y0 + 8, w - 16, hh - 16); xh.strokeStyle = '#909090'; xh.lineWidth = 4; xh.strokeRect(x0 + 20, y0 + 20, w - 40, hh - 40); xa.strokeStyle = 'rgba(60,30,12,0.5)'; xa.lineWidth = 2; xa.strokeRect(x0 + 8, y0 + 8, w - 16, hh - 16); };
	const ranke = (x0, y0, w, hh, n) => { for (let i = 0; i < n; i++) { const cx = x0 + (i + 0.5) * w / n, cy = y0 + hh / 2; for (const s of [-1, 1]) for (let k = 0; k < 5; k++) hug(cx + s * (8 + k * 9), cy + Math.sin(k * 1.3 + i) * 18 * s, 9, 6, 215, k * 0.8 * s); hug(cx, cy, 15, 15, 255); } };
	const figur = (cx, cy, s) => { hug(cx, cy - 34 * s, 11 * s, 12 * s, 255); hug(cx, cy - 6 * s, 15 * s, 26 * s, 235); hug(cx - 16 * s, cy - 6 * s, 6 * s, 22 * s, 220, 0.2); hug(cx + 16 * s, cy - 6 * s, 6 * s, 22 * s, 220, -0.2); hug(cx - 7 * s, cy + 34 * s, 7 * s, 18 * s, 225); hug(cx + 7 * s, cy + 34 * s, 7 * s, 18 * s, 225); };
	// 0 Figurenband
	rahmen(0, 0, 256, 256); for (let i = 0; i < 3; i++) figur(48 + i * 80, 128, 1.0); for (let i = 0; i < 4; i++) hug(8 + i * 80, 40, 10, 10, 200);
	// 1 Rankenband
	rahmen(256, 0, 256, 256); ranke(256 + 20, 40, 216, 180, 3);
	// 2 Pilaster: Säule mit Rautenfeldern und Blattkapitell
	hug(640, 128, 50, 128, 175); for (let k = 0; k < 6; k++) { hug(640, 34 + k * 38, 26, 14, 225); hug(640, 34 + k * 38, 12, 8, 250); } xh.fillStyle = '#e0e0e0'; xh.fillRect(580, 0, 120, 14); xh.fillRect(580, 242, 120, 14);
	// 3 Fensterfüllung (Beschlagwerk)
	rahmen(768, 0, 256, 256); for (let i = 0; i < 8; i++) { hug(790 + i * 30, 70, 12, 22, 215, 0.4); hug(790 + i * 30, 190, 12, 22, 215, -0.4); }
	// 4 Konsolenband
	for (let i = 0; i < 8; i++) { hug(16 + i * 32, 330, 12, 30, 245); hug(16 + i * 32, 388, 9, 12, 255); } xh.fillStyle = '#cccccc'; xh.fillRect(0, 262, 256, 14); xh.fillRect(0, 440, 256, 10);
	// 5 glatte Tafel mit Rosette
	rahmen(256, 256, 256, 256); hug(384, 384, 52, 52, 255); for (let k = 0; k < 12; k++) { const ang = k * Math.PI / 6; hug(384 + Math.cos(ang) * 40, 384 + Math.sin(ang) * 40, 14, 8, 235, ang); }
	// 6 Bogenfeld mit Muschel
	rahmen(512, 256, 256, 256); for (let k = 0; k < 9; k++) { const ang = Math.PI + k * Math.PI / 8; hug(640 + Math.cos(ang) * 40, 450 + Math.sin(ang) * 40, 22, 9, 235, ang + 1.57); }
	// Albedo aus Höhe: helle Kanten, dunkle Tiefen
	const hd = xh.getImageData(0, 0, N, N), ad = xa.getImageData(0, 0, N, N); for (let i = 0; i < N * N; i++) { const g = hd.data[i * 4] / 255, v = 0.62 + g * 0.55; ad.data[i * 4] *= v; ad.data[i * 4 + 1] *= v; ad.data[i * 4 + 2] *= v; } xa.putImageData(ad, 0, 0);
	const nd = xh.createImageData(N, N), H = (x, y) => hd.data[(Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))) * 4] / 255;
	for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * 3.2, dy = (H(x, y + 1) - H(x, y - 1)) * 3.2, l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4; nd.data[i] = (-dx / l * 0.5 + 0.5) * 255; nd.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; nd.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; nd.data[i + 3] = 255; }
	const cn = document.createElement('canvas'); cn.width = cn.height = N; cn.getContext('2d').putImageData(nd, 0, 0);
	const ta = new THREE.CanvasTexture(a), tn = new THREE.CanvasTexture(cn); ta.colorSpace = THREE.SRGBColorSpace; for (const t of [ta, tn]) { t.anisotropy = aniso; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
	const m = new THREE.MeshStandardMaterial({ map: ta, normalMap: tn, normalScale: new THREE.Vector2(1.3, 1.3), vertexColors: true, roughness: 0.8, metalness: 0, emissive: 0xffc98a, emissiveMap: ta, emissiveIntensity: 0 }); m.userData.mass = [1, 1]; nachtPatch(m, false); return m;
}
export const SCHNITZ = { figuren: [0, 0.75, 0.25, 1], ranken: [0.25, 0.75, 0.5, 1], pilaster: [0.5, 0.75, 0.75, 1], fenster: [0.75, 0.75, 1, 1], konsolen: [0, 0.5, 0.25, 0.75], rosette: [0.25, 0.5, 0.5, 0.75], bogen: [0.5, 0.5, 0.75, 0.75] };
