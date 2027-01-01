// Aral-Halle: eigene Oberflächen (alles im Code gemalt, keine Fotos, keine Logo-Dateien).
// Innenräume sind selbstleuchtend gemalt (MeshBasic + eingebackene Schatten): Das Hallenlicht sieht zu jeder Tageszeit gleich aus, kostet keine Lampen und läuft
// auch am Handy. Namen mit „i_“ = Innenraum, „strahl“ = Leuchten und Neon, „scheibe“ = durchsichtiges Glas, „tafel“ = Schilderbild.
import * as THREE from 'three';
import { stoffe, MASS, zufall } from '../hoefe/bau.js';
import { spiegelMaterial } from '../fahrzeuge/karosserie.js';

const bild = (g, h, male, aniso, wdh = true) => {
	const c = document.createElement('canvas'); c.width = g; c.height = h; male(c.getContext('2d'), g, h, zufall(g + h * 7));
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (wdh) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData.geteilt = true; return t;
};
const grau = (r, a, b) => Math.round(a + r() * (b - a));
const MALE = {
	// helle Feinsteinzeug-Fliesen 60 × 60 cm
	i_fliese: [256, 256, [1.2, 1.2], (x, g, h, r) => { x.fillStyle = '#a9aaa6'; x.fillRect(0, 0, g, g); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const c = grau(r, 214, 226); x.fillStyle = `rgb(${c},${c},${c - 4})`; x.fillRect(i * 128 + 1, j * 128 + 1, 126, 126); for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '120,118,112'},.12)`; x.fillRect(i * 128 + 2 + r() * 118, j * 128 + 2 + r() * 118, 2 + r() * 5, 1 + r() * 3); } } }],
	// Holzdielen
	i_holz: [512, 512, [2, 2], (x, g, h, r) => { for (let j = 0; j < 12; j++) { const y = j * g / 12, v = r() * g; for (let i = -1; i < 2; i++) { const t = r() * 26 - 13; x.fillStyle = `rgb(${166 + t | 0},${122 + t | 0},${80 + t * .8 | 0})`; x.fillRect(i * g / 1 + v, y, g, g / 12); for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(80,48,22,${.05 + r() * .12})`; x.fillRect(i * g + v + r() * g, y + r() * g / 12, 40 + r() * 160, 1); } x.fillStyle = 'rgba(40,22,10,.6)'; x.fillRect(i * g + v, y, 2, g / 12); } x.fillStyle = 'rgba(40,22,10,.55)'; x.fillRect(0, y, g, 1.5); } }],
	// geschliffener Hallenboden
	i_beton: [512, 512, [6, 6], (x, g, h, r) => { x.fillStyle = '#7f8387'; x.fillRect(0, 0, g, g); for (let k = 0; k < 260; k++) { const px = r() * g, py = r() * g, q = 20 + r() * 70, c = r() < .5 ? '255,255,255' : '30,34,40'; for (const ox of [-g, 0, g]) for (const oy of [-g, 0, g]) { const v = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, q); v.addColorStop(0, `rgba(${c},.05)`); v.addColorStop(1, `rgba(${c},0)`); x.fillStyle = v; x.fillRect(px + ox - q, py + oy - q, 2 * q, 2 * q); } } x.fillStyle = 'rgba(30,32,36,.55)'; x.fillRect(0, 0, g, 1.5); x.fillRect(0, 0, 1.5, g); }],
	// Schachbrett (Ausstellungsfläche), Kachel 40 cm
	i_schach: [128, 128, [.8, .8], (x, g) => { x.fillStyle = '#e8e9ea'; x.fillRect(0, 0, g, g); x.fillStyle = '#17191c'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); }],
	// Backstein (Café-Wand)
	i_ziegel: [256, 256, [1.6, 1.6], (x, g, h, r) => { x.fillStyle = '#8d857a'; x.fillRect(0, 0, g, g); for (let j = 0; j < 16; j++) for (let i = -1; i < 7; i++) { const t = r() * 40 - 20; x.fillStyle = `rgb(${150 + t | 0},${78 + t * .7 | 0},${58 + t * .6 | 0})`; x.fillRect(i * 42.7 + (j % 2) * 21 + 1, j * 16 + 1, 40.7, 14); } }],
	// Warenregal: ein Fach voll bunter Packungen (1 m breit, 0,36 m hoch)
	i_ware: [1024, 192, [2.4, .45], (x, g, h, r) => {
		x.fillStyle = '#b9bdc0'; x.fillRect(0, 0, g, h); x.fillStyle = 'rgba(40,44,50,.35)'; x.fillRect(0, 0, g, 60); let px = 0; const F = ['#c8412f', '#e0ad2e', '#2f6da8', '#4b8f4f', '#efe9dc', '#d9782f', '#8c4a86', '#a8c4cf', '#6b4a2f', '#e8c9a0', '#f4f4f2', '#b23a52'];
		while (px < g) { // je Sorte: Tüte, Dose, Schachtel oder Flasche, mit Etikett
			const art = Math.floor(r() * 4), f = F[Math.floor(r() * F.length)], f2 = F[Math.floor(r() * F.length)], b = [46, 26, 38, 24][art] + r() * 10, ho = [158, 104, 136, 164][art] + r() * 16, k = [2, 4, 2, 4][art] + Math.floor(r() * 2);
			for (let i = 0; i < k && px < g; i++) {
				const y = h - ho, v = x.createLinearGradient(px, 0, px + b, 0); v.addColorStop(0, 'rgba(0,0,0,.28)'); v.addColorStop(.3, 'rgba(255,255,255,.14)'); v.addColorStop(1, 'rgba(0,0,0,.34)');
				const form = () => { x.beginPath(); if (art === 3) { x.roundRect(px + 1, y + 40, b - 2, ho - 40, 4); x.rect(px + b * .34, y, b * .32, 44); } else x.roundRect(px + 1, y, b - 2, ho, art === 0 ? 7 : 2); x.fill(); };
				x.fillStyle = f; form(); x.fillStyle = f2; x.fillRect(px + 2, y + ho * (art === 3 ? .5 : .3), b - 4, ho * .32); x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.ellipse(px + b / 2, y + ho * (art === 3 ? .66 : .46), b * .3, ho * .09, 0, 0, 7); x.fill(); x.fillStyle = v; form(); px += b;
			}
			px += 3;
		}
	}],
	// Flaschen im Kühlregal
	i_flasche: [512, 192, [1.2, .45], (x, g, h, r) => { x.fillStyle = '#dfeaf0'; x.fillRect(0, 0, g, h); const F = ['#b5122b', '#e8731c', '#2f9a4a', '#1f6fc4', '#f2d21d', '#3b2416', '#8fd0e8']; for (let i = 0; i < 17; i++) { const f = F[Math.floor(i / 2.2) % F.length], px = i * 30 + 3; x.fillStyle = f; x.beginPath(); x.roundRect(px, 62, 24, 128, 5); x.fill(); x.fillRect(px + 8, 32, 8, 34); x.fillStyle = '#f4f4f0'; x.fillRect(px + 6, 24, 12, 9); x.fillRect(px + 1, 100, 22, 40); x.fillStyle = f; x.fillRect(px + 4, 112, 16, 12); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(px + 4, 68, 3, 116); } }],
	// weiße Fassadenbleche: feine senkrechte Sicken alle 20 cm
	fassade: [128, 32, [.8, 1], (x, g, h) => { x.fillStyle = '#f6f7f7'; x.fillRect(0, 0, g, h); for (let i = 0; i < 4; i++) { const v = x.createLinearGradient(i * 32, 0, i * 32 + 9, 0); v.addColorStop(0, '#c3c7ca'); v.addColorStop(.45, '#e4e7e8'); v.addColorStop(1, '#f6f7f7'); x.fillStyle = v; x.fillRect(i * 32, 0, 9, h); } }],
	// Lochwand mit Werkzeug
	i_werkzeug: [512, 256, [2.4, 1.2], (x, g, h, r) => { x.fillStyle = '#2b3036'; x.fillRect(0, 0, g, h); x.fillStyle = '#1c2024'; for (let j = 8; j < h; j += 14) for (let i = 8; i < g; i += 14) x.fillRect(i, j, 3, 3); for (let i = 0; i < 11; i++) { const px = 20 + i * 17, l = 60 + i * 6; x.fillStyle = '#c3c8cc'; x.fillRect(px, 30, 6, l); x.beginPath(); x.arc(px + 3, 30, 7, 0, 7); x.arc(px + 3, 30 + l, 7, 0, 7); x.fill(); } for (let i = 0; i < 7; i++) { const px = 230 + i * 20; x.fillStyle = ['#d8332a', '#f2b51d', '#1f6fc4'][i % 3]; x.fillRect(px, 24, 10, 40); x.fillStyle = '#c3c8cc'; x.fillRect(px + 3, 64, 4, 50); } x.fillStyle = '#8a5a34'; x.fillRect(396, 40, 8, 90); x.fillStyle = '#9aa0a5'; x.fillRect(380, 26, 40, 18); x.fillStyle = '#d8332a'; x.fillRect(440, 30, 50, 34); x.fillStyle = '#15171a'; x.fillRect(452, 64, 14, 44); for (let i = 0; i < 9; i++) { x.fillStyle = '#b9bec3'; x.fillRect(30 + i * 22, 190, 14, 26 + (i % 3) * 6); } x.fillStyle = '#d8332a'; x.fillRect(250, 178, 90, 50); x.fillStyle = '#f2f2f2'; x.fillRect(262, 196, 66, 8); }],
	// senkrechte Holzleisten (Akustikwand)
	i_leiste: [128, 64, [.6, 1], (x, g, h) => { x.fillStyle = '#1b1613'; x.fillRect(0, 0, g, h); for (let i = 0; i < 6; i++) { const v = x.createLinearGradient(i * 21.3 + 2, 0, i * 21.3 + 18, 0); v.addColorStop(0, '#8a5f3a'); v.addColorStop(.5, '#b5824f'); v.addColorStop(1, '#6d4929'); x.fillStyle = v; x.fillRect(i * 21.3 + 2, 0, 15, h); } }],
};

// ---------- Schilderbild: alle Tafeln auf einer Leinwand ----------
export const TAFEL = {};
const T_B = 1024, T_H = 1024;
const text = (x, t, px, py, g, f = '#fff', art = 'bold', fam = 'Arial, Helvetica, sans-serif') => { x.fillStyle = f; x.font = `${art} ${g}px ${fam}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, px, py); };
const TAFELN = [ // Name, Breite, Höhe, Maler
	['store', 420, 84, (x, b, h) => { x.fillStyle = '#1450b4'; x.fillRect(0, 0, b, h); x.fillStyle = '#f08a1c'; x.beginPath(); x.arc(46, h / 2, 30, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(46, h / 2, 17, 0, 7); x.fill(); text(x, 'Arel Store', b / 2 + 34, h / 2 + 2, 58); }],
	['chill', 512, 128, (x, b, h) => { x.fillStyle = '#0b0f1a'; x.fillRect(0, 0, b, h); x.shadowColor = '#35b6ff'; x.shadowBlur = 22; for (let i = 0; i < 3; i++) text(x, 'Arel Chill', b / 2, h / 2 + 4, 92, i < 2 ? '#35b6ff' : '#eafaff', 'italic bold', 'Georgia, serif'); x.shadowBlur = 0; }],
	['werk', 1000, 110, (x, b, h) => { x.fillStyle = '#0c0d10'; x.fillRect(0, 0, b, h); x.shadowColor = '#ff3b30'; x.shadowBlur = 18; for (let i = 0; i < 3; i++) text(x, 'TUNINGWERKSTATT OSTERWIECK', b / 2, h / 2 + 4, 58, i < 2 ? '#ff3b30' : '#fff1ee'); x.shadowBlur = 0; x.strokeStyle = '#35b6ff'; x.lineWidth = 5; x.strokeRect(8, 8, b - 16, h - 16); }],
	['dialog', 420, 70, (x, b, h) => { x.fillStyle = '#f4f5f5'; x.fillRect(0, 0, b, h); x.strokeStyle = '#8d9296'; x.lineWidth = 5; x.strokeRect(2, 2, b - 4, h - 4); text(x, 'Dialogannahme', b / 2, h / 2 + 2, 46, '#1d2226'); }],
	['autohaus', 560, 70, (x, b, h) => { x.fillStyle = '#c9d1d8'; x.fillRect(0, 0, b, h); x.fillStyle = '#1b57b8'; x.fillRect(0, h - 8, b, 8); text(x, 'Autohaus Osterwieck', b / 2, h / 2 - 2, 44, '#1d2226'); }],
	['textil', 300, 60, (x, b, h) => { x.fillStyle = '#d6dadd'; x.fillRect(0, 0, b, h); text(x, 'Textilwäsche', b / 2, h / 2 + 2, 38, '#1d2226'); }],
	['hoehe', 90, 60, (x, b, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, b, h); x.strokeStyle = '#c8202a'; x.lineWidth = 7; x.strokeRect(4, 4, b - 8, h - 8); text(x, '2,80 m', b / 2, h / 2 + 2, 22, '#111'); }],
	['karte1', 250, 170, (x, b, h) => { x.fillStyle = '#15181c'; x.fillRect(0, 0, b, h); text(x, 'KAFFEE', b / 2, 24, 26, '#ffb547'); ['Kaffee   2,20', 'Cappuccino   2,90', 'Latte   3,20', 'Kakao   2,80', 'Tee   2,00'].forEach((t, i) => text(x, t, b / 2, 56 + i * 23, 18, '#f1ece2', 'normal')); }],
	['karte2', 250, 170, (x, b, h) => { x.fillStyle = '#15181c'; x.fillRect(0, 0, b, h); text(x, 'HUNGER?', b / 2, 24, 26, '#ffb547'); ['Bockwurst   2,90', 'Brötchen   1,90', 'Croissant   1,80', 'Muffin   2,10', 'Kuchen   2,60'].forEach((t, i) => text(x, t, b / 2, 56 + i * 23, 18, '#f1ece2', 'normal')); }],
	['garage', 250, 70, (x, b, h) => { x.fillStyle = '#15181c'; x.fillRect(0, 0, b, h); text(x, 'Garage  ▶', b / 2, h / 2 + 2, 38, '#fff'); }],
	['tuning', 250, 70, (x, b, h) => { x.fillStyle = '#c3271f'; x.fillRect(0, 0, b, h); text(x, 'Tuning  ▶', b / 2, h / 2 + 2, 38, '#fff'); }],
	['cafe', 250, 70, (x, b, h) => { x.fillStyle = '#1450b4'; x.fillRect(0, 0, b, h); text(x, '◀  Café', b / 2, h / 2 + 2, 38, '#fff'); }],
	['tv', 320, 180, (x, b, h) => { const v = x.createLinearGradient(0, 0, 0, h); v.addColorStop(0, '#243a7a'); v.addColorStop(.55, '#f08a4a'); v.addColorStop(.56, '#23262c'); v.addColorStop(1, '#4a4e55'); x.fillStyle = v; x.fillRect(0, 0, b, h); x.fillStyle = '#e9e9e4'; for (let i = 0; i < 5; i++) { const y = 108 + i * i * 4.4; x.fillRect(b / 2 - 2 - i, y, 4 + i * 2, 5 + i * 2); } x.fillStyle = '#b3141c'; x.beginPath(); x.roundRect(96, 112, 62, 24, 8); x.fill(); x.fillRect(106, 100, 40, 16); x.fillStyle = '#ffd9a0'; x.fillRect(98, 118, 10, 6); x.fillRect(146, 118, 10, 6); x.fillStyle = '#d8332a'; x.fillRect(12, 12, 58, 22); text(x, 'LIVE', 41, 24, 16); text(x, 'Harz-Rallye · Runde 3', 210, 24, 15); }],
	['plakat1', 150, 210, (x, b, h) => { x.fillStyle = '#f0b21c'; x.fillRect(0, 0, b, h); x.fillStyle = '#15171a'; x.beginPath(); x.arc(75, 110, 52, 0, 7); x.fill(); x.fillStyle = '#c9cdd2'; for (let i = 0; i < 5; i++) { x.save(); x.translate(75, 110); x.rotate(i * 1.2566); x.fillRect(-6, -40, 12, 40); x.restore(); } text(x, 'FELGEN', 75, 28, 28, '#15171a'); text(x, '16–20 Zoll', 75, 186, 20, '#15171a'); }],
	['plakat2', 150, 210, (x, b, h) => { x.fillStyle = '#142a52'; x.fillRect(0, 0, b, h); text(x, 'HARZ', 75, 34, 36, '#f4efe2'); x.fillStyle = '#2f6b4a'; x.beginPath(); x.moveTo(0, 170); x.lineTo(50, 90); x.lineTo(84, 130); x.lineTo(110, 100); x.lineTo(150, 170); x.fill(); x.fillStyle = '#f4efe2'; x.beginPath(); x.arc(112, 74, 13, 0, 7); x.fill(); x.fillRect(0, 170, 150, 5); text(x, 'Kurven. Kaffee.', 75, 192, 17, '#f4efe2'); }],
	['musik', 160, 110, (x, b, h) => { x.fillStyle = '#0c1424'; x.fillRect(0, 0, b, h); const F = ['#35b6ff', '#7d5cff', '#ff4fa0', '#ffb547']; for (let i = 0; i < 14; i++) { const v = 14 + Math.abs(Math.sin(i * 1.7)) * 52; x.fillStyle = F[i % 4]; x.fillRect(10 + i * 10, 74 - v, 7, v); } text(x, 'MUSIK', b / 2, 93, 20); }],
	['pfeil', 128, 128, (x, b, h) => { x.fillStyle = '#e8c21a'; x.fillRect(0, 0, b, h); x.fillStyle = '#15171a'; x.beginPath(); x.moveTo(64, 14); x.lineTo(112, 68); x.lineTo(82, 68); x.lineTo(82, 114); x.lineTo(46, 114); x.lineTo(46, 68); x.lineTo(16, 68); x.fill(); }],
	['schatten', 128, 128, (x, b, h) => { const v = x.createRadialGradient(64, 64, 6, 64, 64, 63); v.addColorStop(0, 'rgba(0,0,0,.62)'); v.addColorStop(.55, 'rgba(0,0,0,.42)'); v.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = v; x.fillRect(0, 0, b, h); }],
	['glanz', 32, 128, (x, b, h) => { const v = x.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(.5, 'rgba(255,255,255,.5)'); v.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = v; x.fillRect(0, 0, b, h); }],
];

let ALLES = null;
export function aralStoffe(renderer, klein) {
	if (ALLES) return ALLES;
	const St = ALLES = { ...stoffe(renderer, klein) }, aniso = Math.min(klein ? 2 : 8, renderer?.capabilities.getMaxAnisotropy?.() || 1);
	const basis = o => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o }); m.userData.geteilt = true; return m; };
	for (const n in MALE) { const [b, h, mass, male] = MALE[n]; MASS[n] = mass; St[n] = basis({ map: bild(b, h, male, aniso) }); }
	St.fassade = new THREE.MeshStandardMaterial({ map: St.fassade.map, vertexColors: true, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: St.fassade.map, emissiveIntensity: 0 }); St.fassade.userData.geteilt = true;
	St.i_farbe = basis({}); St.strahl = basis({}); MASS.i_farbe = MASS.strahl = [1, 1];
	const c = document.createElement('canvas'); c.width = T_B; c.height = T_H; const x = c.getContext('2d'); let px = 0, py = 0, zeile = 0;
	for (const [n, b, h, male] of TAFELN) { if (px + b + 6 > T_B) { px = 0; py += zeile + 6; zeile = 0; } x.save(); x.beginPath(); x.rect(px, py, b, h); x.clip(); x.translate(px, py); male(x, b, h); x.restore(); TAFEL[n] = [(px + 1) / T_B, 1 - (py + h - 1) / T_H, (px + b - 1) / T_B, 1 - (py + 1) / T_H]; px += b + 6; zeile = Math.max(zeile, h); if (py + h > T_H) console.warn('Aral: Schilderbild voll', n); }
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.userData.geteilt = true;
	St.tafel = basis({ map: t });
	St.hauch = basis({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); // Schattenflecken und Glanz auf dem Boden
	St.scheibe = spiegelMaterial(new THREE.MeshStandardMaterial({ color: 0x9fc0cc, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.17, depthWrite: false, side: THREE.DoubleSide, vertexColors: true }), 0.55); St.scheibe.userData.geteilt = true;
	for (const k of ['tafel', 'hauch', 'scheibe']) MASS[k] = [1, 1];
	return St;
}
// Helligkeit der Innenräume an die Belichtung angleichen (abends öffnet tageszeit.js die Blende): hell = Belichtung des Renderers
export function stelleInnenlicht(St, belichtung) {
	const k = 1.12 / Math.max(0.4, belichtung);
	for (const n in St) if (n.startsWith('i_')) St[n].color.setScalar(k * 0.92);
	St.strahl.color.setScalar(k * 1.9); St.tafel.color.setScalar(k * 1.15); St.hauch.color.setScalar(k);
}
