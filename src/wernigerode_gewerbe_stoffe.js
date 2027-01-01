// Wernigerode, Paket C (31.12.2026): eigene Oberflächen für Luftfahrtmuseum, Brauerei, Hotels, Park – alles im Code gemalt (CanvasTexture), keine Fotos.
// Sie ergänzen die Stoffe des Bahn-Pakets (bahnStoffe, gemeinsamer Atlas) um: Trapez-/Kassettenblech, Flugzeuglack/-alu, Schriftzüge (Atlas), Markierungen, Netz, Metallgitter.
// SamG = SamA, die Eckfarben pro Punkt behalten kann (farbe = -1), damit ein Rumpf zweifarbig lackiert werden kann.
import * as THREE from 'three';
import { SamA } from './wernigerode_bahn_stoffe.js';

const _c = new THREE.Color();
const MEIN = new Set(['lack', 'alu', 'trapezV', 'kassette', 'schildG', 'deko', 'gitter', 'netz', 'seil', 'gummi', 'blech', 'wellblech', 'glasVor', 'folie']);
export class SamG extends SamA {
	geo(mat, g, matrix = null, farbe = 0xffffff) {
		if (!MEIN.has(mat)) return super.geo(mat, g, matrix, farbe);
		g = g.index ? g.toNonIndexed() : g.clone(); if (matrix) g.applyMatrix4(matrix);
		const n = g.attributes.position.count; let col;
		if (farbe === -1 && g.attributes.color) col = g.attributes.color.array.slice(0, n * 3);
		else { _c.set(farbe); col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; } }
		g.setAttribute('color', new THREE.BufferAttribute(col, 3));
		if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
		for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
		this.liste(mat).push(g); this.z += n; return g;
	}
}

// ---- Schriftzüge: ein Bild, Felder per Name; Text auf durchsichtigem Grund (alphaTest) ----
export const SCHRIFT = {};   // name → [x, y, b, h] in Pixel (Atlas 1024 × 1024)
const SA = 1024;
function schriftAtlas(klein) {
	const k = document.createElement('canvas'); k.width = k.height = SA; const x = k.getContext('2d'); x.textBaseline = 'middle'; x.textAlign = 'left';
	let zeile = 0; const H = 120;
	const feld = (name, b, h = H) => { SCHRIFT[name] = [0, zeile, b, h]; const y0 = zeile; zeile += h + 4; return y0; };
	// Museum: Schriftzug abgewandelt (Vorbild: leichte + fette Buchstaben im Wechsel, Großbuchstaben, grau auf der Wand)
	{ const y0 = feld('museum', 1000, 110); let px = 10; for (const [t, w] of [['AVIA', 300], ['TIK', 700], [' MUSEUM', 300]]) { x.font = `${w} 92px "Segoe UI", system-ui, Arial, sans-serif`; x.fillStyle = '#a9b0b7'; x.fillText(t, px, y0 + 58); px += x.measureText(t).width + 4; } SCHRIFT.museumB = px / 1000; }
	{ const y0 = feld('museumHell', 1000, 110); let px = 10; for (const [t, w] of [['AVIA', 300], ['TIK', 700], [' MUSEUM', 300]]) { x.font = `${w} 92px "Segoe UI", system-ui, Arial, sans-serif`; x.fillStyle = '#4b5258'; x.fillText(t, px, y0 + 58); px += x.measureText(t).width + 4; } }
	for (const [n, t, f, c] of [['H1', 'H1', 'bold', '#3a3f45'], ['H2', 'H2', 'bold', '#3a3f45'], ['H3', 'H3', 'bold', '#3a3f45']]) { const y0 = feld(n, 150, 100); x.font = `${f} 90px Arial, sans-serif`; x.fillStyle = c; x.fillText(t, 8, y0 + 52); }
	// Brauerei (Marke abgewandelt: „Auerhahn“ statt Hasseröder; Vogel nur als Umriss-Zeichen)
	{ const y0 = feld('brau', 1000, 150); x.font = '800 100px Georgia, "Times New Roman", serif'; x.fillStyle = '#f3ede0'; x.fillText('AUERHAHN', 24, y0 + 62); x.font = '600 34px Georgia, serif'; x.fillStyle = '#e6d9b8'; x.fillText('PREMIUM  PILS  ·  HARZ', 28, y0 + 128); }
	{ const y0 = feld('brauKlein', 1000, 90); x.font = '800 62px Georgia, serif'; x.fillStyle = '#f3ede0'; x.fillText('AUERHAHN BRAUEREI', 20, y0 + 48); }
	// Hotels (abgewandelt)
	{ const y0 = feld('hotelBurg', 1000, 130); x.font = '700 78px Georgia, serif'; x.fillStyle = '#f2ead6'; x.fillText('HOTEL BURGBLICK', 14, y0 + 66); }
	{ const y0 = feld('hotelSport', 1000, 130); x.font = '700 76px "Segoe UI", Arial, sans-serif'; x.fillStyle = '#ffffff'; x.fillText('SPORTHOTEL HARZTOR', 10, y0 + 66); }
	{ const y0 = feld('hotelTagung', 1000, 130); x.font = '700 96px "Segoe UI", Arial, sans-serif'; x.fillStyle = '#ffffff'; x.fillText('HOTEL AM BAHNHOF', 10, y0 + 68); }
	// Park
	{ const y0 = feld('park', 1000, 120); x.font = '700 66px Georgia, serif'; x.fillStyle = '#f0e8d0'; x.fillText('Bürgerpark  ·  Kleiner Harz', 14, y0 + 60); }
	{ const y0 = feld('meisterei', 1000, 100); x.font = '700 62px Arial, sans-serif'; x.fillStyle = '#f4f4f4'; x.fillText('AUTOBAHNMEISTEREI', 14, y0 + 52); }
	{ const y0 = feld('salz', 600, 100); x.font = '800 78px Arial, sans-serif'; x.fillStyle = '#f0f0f0'; x.fillText('STREUSALZ', 14, y0 + 54); }
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = klein ? 2 : 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
	return t;
}
// Markierungen am Flugzeug: Balkenkreuz, hellgrüne Zahl, ungarisches Hoheitszeichen, rote Sterne, Rundel
export const DEKO = { kreuz: [0, 0, 128, 128], rundelHU: [128, 0, 128, 128], nr5101: [256, 0, 256, 64], nr586: [512, 0, 128, 64], sternRot: [640, 0, 128, 128], streifenHU: [768, 0, 128, 96], balkenFiat: [0, 128, 128, 128], gelbSt: [128, 128, 128, 64] };
function dekoAtlas() {
	const k = document.createElement('canvas'); k.width = 1024; k.height = 512; const x = k.getContext('2d');
	// Balkenkreuz (schwarz mit weißem Rand)
	const kreuz = (ox, oy, s) => { x.fillStyle = '#f2f2f2'; x.fillRect(ox + s * 0.12, oy + s * 0.34, s * 0.76, s * 0.32); x.fillRect(ox + s * 0.34, oy + s * 0.12, s * 0.32, s * 0.76); x.fillStyle = '#111'; x.fillRect(ox + s * 0.17, oy + s * 0.39, s * 0.66, s * 0.22); x.fillRect(ox + s * 0.39, oy + s * 0.17, s * 0.22, s * 0.66); };
	kreuz(0, 0, 128); kreuz(0, 128, 128);
	// ungarisches Rundel: grün–weiß–rot Ringe
	{ const cx = 192, cy = 64; for (const [r, c] of [[58, '#c8102e'], [40, '#f4f4f4'], [22, '#2a7a3a']]) { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); } }
	// Nummern
	x.font = '700 58px "Arial Narrow", Arial, sans-serif'; x.textBaseline = 'middle'; x.fillStyle = '#16181a'; x.fillText('51+01', 262, 34);
	x.fillStyle = '#b8202a'; x.font = '800 62px Arial, sans-serif'; x.fillText('586', 518, 34);
	// roter Stern mit weißem Rand
	{ const cx = 704, cy = 64; x.fillStyle = '#f2f2f2'; star(x, cx, cy, 58, 24); x.fillStyle = '#c8102e'; star(x, cx, cy, 46, 19); }
	// Fahnenstreifen (rot–weiß–grün, Seitenleitwerk)
	for (let i = 0; i < 3; i++) { x.fillStyle = ['#c8102e', '#f4f4f4', '#2a7a3a'][i]; x.fillRect(772, 4 + i * 30, 120, 30); }
	x.fillStyle = '#e8c21c'; x.fillRect(132, 140, 120, 40);
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function star(x, cx, cy, R, r) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fill(); }

// Trapezblech senkrecht: 4 Rippen je Meter (Rippenabstand 0,25 m), Schatten an den Flanken
function trapezBild(klein) {
	const k = document.createElement('canvas'); k.width = klein ? 64 : 128; k.height = 16; const x = k.getContext('2d'), w = k.width;
	for (let i = 0; i < w; i++) { const p = (i / w * 4) % 1, hell = p < 0.18 ? 0.80 : p < 0.5 ? 1.0 : p < 0.68 ? 0.86 : 0.70; x.fillStyle = `rgb(${255 * hell | 0},${255 * hell | 0},${255 * hell | 0})`; x.fillRect(i, 0, 1, 16); }
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
// Kassetten-/Sandwichpaneele: senkrechte Fuge alle 1,2 m, waagerechte alle 2,4 m, dünne dunkle Linien, leichte Tönung je Feld
function kassetteBild(klein) {
	const g = klein ? 128 : 256, k = document.createElement('canvas'); k.width = k.height = g; const x = k.getContext('2d'); x.fillStyle = '#f4f4f4'; x.fillRect(0, 0, g, g);
	for (let i = 0; i < 2; i++) for (let j = 0; j < 1; j++) { const s = 0.96 + ((i * 7 + 3) % 5) * 0.01; x.fillStyle = `rgb(${244 * s | 0},${244 * s | 0},${244 * s | 0})`; x.fillRect(i * g / 2, 0, g / 2, g); }
	x.fillStyle = 'rgba(40,44,50,0.55)'; x.fillRect(0, 0, 2, g); x.fillRect(g / 2, 0, 2, g); x.fillRect(0, g - 2, g, 2);
	x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(2, 0, 1, g); x.fillRect(g / 2 + 2, 0, 1, g);
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function wellBild() { // Wellblech waagerecht-wellig (Verladung, Schuppen)
	const k = document.createElement('canvas'); k.width = 16; k.height = 64; const x = k.getContext('2d'); for (let j = 0; j < 64; j++) { const h = 0.82 + 0.18 * Math.sin(j / 64 * Math.PI * 2 * 4); x.fillStyle = `rgb(${255 * h | 0},${255 * h | 0},${255 * h | 0})`; x.fillRect(0, j, 16, 1); }
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function gitterBild() { // Gitterrost / Maschendraht, durchbrochen
	const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'); x.strokeStyle = '#ffffff'; x.lineWidth = 3; for (let i = 0; i <= 64; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 64); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(64, i); x.stroke(); }
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function netzBild() { // Hängebrücke: Seilnetz (Rauten)
	const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'); x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.lineTo(64, 64); x.moveTo(64, 0); x.lineTo(0, 64); x.moveTo(-32, 32); x.lineTo(32, 96); x.moveTo(32, -32); x.lineTo(96, 32); x.moveTo(32, 96); x.lineTo(96, 32); x.moveTo(-32, 32); x.lineTo(32, -32); x.stroke();
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

export function gewerbeStoffe(S, klein) {
	if (S._gew) return S._gew;
	const G = Object.assign({}, S), st = (o, mass) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o }); m.userData.mass = mass; return m; };
	G.lack = st({ roughness: 0.42, metalness: 0.15 }, [1, 1]);
	G.alu = st({ roughness: 0.4, metalness: 0.12 }, [1, 1]);
	G.trapezV = st({ map: trapezBild(klein), roughness: 0.62, metalness: 0.1 }, [1, 1]);
	G.kassette = st({ map: kassetteBild(klein), roughness: 0.6, metalness: 0.05 }, [2.4, 2.4]);
	G.blech = st({ roughness: 0.5, metalness: 0.3 }, [1, 1]);
	G.wellblech = st({ map: wellBild(), roughness: 0.55, metalness: 0.25 }, [0.8, 0.8]);
	G.gummi = st({ roughness: 0.95, metalness: 0 }, [1, 1]);
	G.glasVor = st({ roughness: 0.12, metalness: 0.5, transparent: false }, [1, 1]);
	G.folie = st({ roughness: 0.4, metalness: 0 }, [1, 1]);
	const sa = schriftAtlas(klein); G.schildG = new THREE.MeshStandardMaterial({ map: sa, vertexColors: true, roughness: 0.5, alphaTest: 0.4, transparent: false, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: sa, emissiveIntensity: 0 }); G.schildG.userData.mass = [1, 1]; G.schildG.polygonOffset = true; G.schildG.polygonOffsetFactor = -2; G.schildG.polygonOffsetUnits = -2;
	G.deko = new THREE.MeshStandardMaterial({ map: dekoAtlas(), vertexColors: true, roughness: 0.45, metalness: 0.1, alphaTest: 0.2, side: THREE.DoubleSide }); G.deko.userData.mass = [1, 1]; G.deko.polygonOffset = true; G.deko.polygonOffsetFactor = -2; G.deko.polygonOffsetUnits = -2;
	G.gitter = new THREE.MeshStandardMaterial({ map: gitterBild(), vertexColors: true, roughness: 0.6, metalness: 0.4, alphaTest: 0.5, side: THREE.DoubleSide }); G.gitter.userData.mass = [0.4, 0.4];
	G.netz = new THREE.MeshStandardMaterial({ map: netzBild(), vertexColors: true, roughness: 0.9, alphaTest: 0.5, side: THREE.DoubleSide }); G.netz.userData.mass = [1.2, 1.2];
	G.seil = st({ roughness: 0.8, metalness: 0.1 }, [1, 1]);
	S._gew = G; return G;
}
// Schriftfeld als Viereck (Mitte x,y,z; Drehung ry um y; Breite w; Höhe aus Verhältnis) – Text steht nach +Normale (sin ry, cos ry)
export function schriftQuad(D, name, x, y, z, ry, w, farbe = 0xffffff, anteil = 1) {
	const R = SCHRIFT[name]; if (!R) return; const b = R[2] * anteil, h = R[3], hw = w * (b / R[2]), hh = hw * h / b, u0 = R[0] / SA, u1 = (R[0] + b) / SA, v1 = 1 - R[1] / SA, v0 = 1 - (R[1] + h) / SA, ex = [Math.cos(ry), -Math.sin(ry)], nz = [Math.sin(ry), Math.cos(ry)];
	const P = (a, c) => [x + ex[0] * a, y + c, z + ex[1] * a]; D.vier('schildG', P(-hw / 2, -hh / 2), P(hw / 2, -hh / 2), P(hw / 2, hh / 2), P(-hw / 2, hh / 2), [u0, v0], [u1, v0], [u1, v1], [u0, v1], farbe);
}
export function dekoQuad(D, name, x, y, z, ry, w, h, farbe = 0xffffff, nx = 0) {
	const R = DEKO[name]; if (!R) return; const u0 = R[0] / 1024, u1 = (R[0] + R[2]) / 1024, v1 = 1 - R[1] / 512, v0 = 1 - (R[1] + R[3]) / 512, ex = [Math.cos(ry), -Math.sin(ry)];
	const P = (a, c) => [x + ex[0] * a, y + c, z + ex[1] * a]; D.vier('deko', P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2), [u0, v0], [u1, v0], [u1, v1], [u0, v1], farbe);
}
