// Wernigerode Altstadt (31.12.2026): gemalte Schaufenster-Auslagen (Atlas, alles per Code gezeichnet, keine Fotos). 8 × 8 Zellen à 256 px:
//   0–37 Rückseite (Innenraum) je Ladenart (19) × 2 Varianten · 38–56 Vordergrund (Auslage, mit Transparenz) je Ladenart · 57–59 Türblätter · 60 Öffnungszeiten · 61 Haustür · 62–63 frei
// Ladenarten: 0 Mode · 1 Bäcker/Konditor · 2 Buch · 3 Andenken · 4 Apotheke · 5 Café/Gastro · 6 Eis · 7 Optik/Foto · 8 Schmuck/Uhren · 9 Schuhe · 10 Friseur/Kosmetik · 11 Büro/Reise/Bank ·
// 12 Hotel/Pension · 13 Fleisch/Feinkost/Wein · 14 Spielzeug · 15 Blumen/Kunst · 16 Leerstand (beklebt) · 17 Handy/Technik · 18 Haushalt/Fachgeschäft
// Vorbilder (Street View, nur angesehen): hohe Schaufenster mit dunklem Rahmen, warm beleuchtete Auslage, Puppen/Kleiderständer bei Mode, Tische bei Cafés. Namen erfunden/abgewandelt, keine Personennamen.
import * as THREE from 'three';
import { zufall } from './hoefe/bau.js';

export const NAMEN = [   // je Ladenart: [Text, Schema 0–7]
	[['Harzer Modehaus', 0], ['Mode am Markt', 1], ['Boutique Lindenhof', 2], ['Kleiderkammer', 3], ['Stil & Faden', 4], ['Modestube Brocken', 5]],
	[['Bäckerei am Markt', 6], ['Konditorei Lindenblüte', 2], ['Brotladen Holtemme', 6], ['Café & Backstube', 3]],
	[['Bücherstube Anker', 0], ['Buch & Papier', 4], ['Lesezeichen', 3], ['Brockenbuch', 1]],
	[['Harzer Andenken', 5], ['Hexenstübchen', 4], ['Souvenirs & Geschenke', 2], ['Wernigeröder Allerlei', 1], ['Kleine Geschenke', 6]],
	[['Rathaus-Apotheke', 7], ['Linden-Apotheke', 7], ['Drogerie Markt', 0]],
	[['Café Wiener Eck', 3], ['Ratsstübchen', 5], ['Gasthaus Zum Löwen', 1], ['Bistro Altstadt', 4], ['Zum Harzer Kauz', 5], ['Wirtshaus Westerntor', 1], ['Pizzeria Roma', 2], ['Kaffeehaus', 6]],
	[['Eiscafé Dolomiti', 6], ['Holtemme-Eis', 2]],
	[['Optik am Markt', 0], ['Brillen Blick', 4], ['Foto Harzlicht', 1]],
	[['Goldschmiede Brocken', 4], ['Juwelier Westernstraße', 0], ['Uhren & Schmuck', 1]],
	[['Schuhhaus Altstadt', 1], ['Schuh & Mehr', 4]],
	[['Friseursalon Schnitt', 0], ['Haarstudio Lindenallee', 4], ['Beauty Oase', 3]],
	[['Reisebüro Harzblick', 7], ['Immobilien Altstadt', 0], ['Versicherungsbüro', 4], ['Praxis am Markt', 7], ['Stadtinformation', 1]],
	[['Hotel Weißer Schwan', 1], ['Pension Westerntor', 5], ['Gästehaus Markt', 2]],
	[['Fleischerei Harzgold', 5], ['Weinstube Gerdt', 1], ['Feinkost am Markt', 4], ['Käse & Honig', 6]],
	[['Spielzeug & Mehr', 6], ['Spielwaren Kunterbunt', 2]],
	[['Blumenhaus Linde', 3], ['Kunst & Rahmen', 4], ['Galerie Westernstraße', 0]],
	[['Zu vermieten', 7]],
	[['Handy-Punkt', 4], ['Technik Harz', 0]],
	[['Haushalt & Eisen', 5], ['Ofen & Heim', 1], ['Wohnkultur', 2]],
];
export const SCHEMA = [['#1f3a2c', '#e8c46a'], ['#efe4c8', '#5a2a1e'], ['#6a1f24', '#f0d9a0'], ['#17283f', '#e8c46a'], ['#2b2420', '#e6b34a'], ['#f4efe2', '#8a1f2a'], ['#214a5a', '#f6efd8'], ['#ffffff', '#2d7a3a']];
export const NAMEN_FLACH = NAMEN.flatMap((l, art) => l.map(([t, s], i) => ({ art, t, s, i })));   // Index = Zelle im Namensatlas

const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const mixc = (c, k) => { const o = new THREE.Color(c); o.offsetHSL(0, 0, k); return '#' + o.getHexString(); };
const rr = (x, px, py, w, h, c, rad = 0) => { x.fillStyle = c; if (!rad) { x.fillRect(px, py, w, h); return; } x.beginPath(); x.roundRect(px, py, w, h, rad); x.fill(); };
const ell = (x, px, py, rx, ry, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(px, py, rx, ry, 0, 0, 7); x.fill(); };
const lin = (x, a, b, c, d, col, w = 1) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
const pick = (r, l) => l[Math.floor(r() * l.length) % l.length];
const FARBEN = ['#b8333c', '#2f5f9a', '#e9c46a', '#3f7a45', '#7a3a8a', '#e8e0d0', '#c9783a', '#3a3a4a', '#d98a9a', '#6a8aa0'];
const GEDAMPFT = ['#8a4a4a', '#4a5f7a', '#b89a5a', '#4a6a50', '#6a4a70', '#c8c0b0', '#9a6a40', '#3a3a44', '#b07a88', '#5a7a8a'];

// ---------- Innenraum (Rückseite) ----------
function innen(x, r, wand, boden, deckeCol = '#3a3028', bodenH = 40) {
	const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, mixc(wand, -0.12)); g.addColorStop(0.45, wand); g.addColorStop(1, mixc(wand, -0.06)); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
	rr(x, 0, 0, 256, 16, deckeCol);
	for (let i = 0; i < 4; i++) { const px = 32 + i * 64; const gg = x.createRadialGradient(px, 18, 0, px, 18, 48); gg.addColorStop(0, 'rgba(255,240,200,0.65)'); gg.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = gg; x.fillRect(px - 48, 0, 96, 70); ell(x, px, 14, 9, 2.5, '#fff6d8'); }
	const b = x.createLinearGradient(0, 256 - bodenH, 0, 256); b.addColorStop(0, mixc(boden, 0.05)); b.addColorStop(1, mixc(boden, -0.12)); x.fillStyle = b; x.fillRect(0, 256 - bodenH, 256, bodenH);
	for (let i = 0; i < 9; i++) lin(x, 128 + (i - 4) * 12, 256 - bodenH, 128 + (i - 4) * 40, 256, 'rgba(0,0,0,0.12)', 1);
	lin(x, 0, 256 - bodenH, 256, 256 - bodenH, 'rgba(0,0,0,0.3)', 2);
	// Tiefe: dunklere Seitenwände, Deckenkante, Lichtkegel auf dem Boden
	const vl = x.createLinearGradient(0, 0, 256, 0); vl.addColorStop(0, 'rgba(0,0,0,0.38)'); vl.addColorStop(0.2, 'rgba(0,0,0,0)'); vl.addColorStop(0.8, 'rgba(0,0,0,0)'); vl.addColorStop(1, 'rgba(0,0,0,0.38)'); x.fillStyle = vl; x.fillRect(0, 0, 256, 256);
	const vt = x.createLinearGradient(0, 0, 0, 90); vt.addColorStop(0, 'rgba(0,0,0,0.35)'); vt.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = vt; x.fillRect(0, 0, 256, 90);
	x.fillStyle = 'rgba(40,30,20,0.55)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(30, 18); x.lineTo(30, 256 - bodenH - 6); x.lineTo(0, 256 - bodenH + 14); x.fill(); x.beginPath(); x.moveTo(256, 0); x.lineTo(226, 18); x.lineTo(226, 256 - bodenH - 6); x.lineTo(256, 256 - bodenH + 14); x.fill();   // Seitenwände in Perspektive
	for (let i = 0; i < 3; i++) { const g2 = x.createRadialGradient(48 + i * 80, 256 - bodenH + 14, 0, 48 + i * 80, 256 - bodenH + 14, 46); g2.addColorStop(0, 'rgba(255,235,190,0.28)'); g2.addColorStop(1, 'rgba(255,235,190,0)'); x.fillStyle = g2; x.fillRect(2 + i * 80, 256 - bodenH - 30, 92, 70); }
}
function regal(x, px, py, w, h, bretter, holz = '#6a4a30') { rr(x, px, py, w, h, 'rgba(20,14,10,0.5)'); for (let i = 0; i <= bretter; i++) rr(x, px, py + (h - 4) * i / bretter, w, 4, holz); rr(x, px, py, 4, h, holz); rr(x, px + w - 4, py, 4, h, holz); }
const innenArt = [
	(x, r, v) => { innen(x, r, v ? '#5a6672' : '#d8cdbc', '#8a6a48'); for (const y of [78, 150]) { lin(x, 14, y, 130, y, '#2a2a2e', 3); for (let i = 0; i < 10; i++) { const c = pick(r, GEDAMPFT); rr(x, 16 + i * 11, y, 9, 34 + r() * 12, c, 2); } }
		rr(x, 150, 40, 86, 120, v ? '#3c4650' : '#bfb2a0'); for (let i = 0; i < 3; i++) { rr(x, 158, 50 + i * 36, 70, 28, mixc(pick(r, GEDAMPFT), 0.1), 3); } },
	(x, r, v) => { innen(x, r, '#efe6d2', '#a87a50'); for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) rr(x, i * 22, 20 + j * 18, 21, 17, (i + j) % 2 ? '#f6efe0' : '#e6dcc6'); regal(x, 12, 40, 110, 100, 3, '#6a3a22'); for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) ell(x, 26 + i * 17, 70 + k * 32, 8, 5, pick(r, ['#c98a4a', '#e0b070', '#a86a30', '#d9a860']));
		rr(x, 0, 190, 256, 30, '#7a4a2a'); rr(x, 0, 186, 256, 6, '#d8d0c0'); for (let i = 0; i < 5; i++) { ell(x, 34 + i * 46, 178, 14, 7, pick(r, ['#e08a9a', '#f4ece0', '#c98a4a', '#7a4a2a'])); } },
	(x, r, v) => { innen(x, r, '#5a3e2a', '#6a4a30'); for (let s = 0; s < 3; s++) { const px = 8 + s * 82; regal(x, px, 24, 76, 192, 5, '#3a2618'); for (let k = 0; k < 5; k++) { let ux = px + 5; while (ux < px + 70) { const w = 3 + r() * 5, h = 22 + r() * 14; rr(x, ux, 24 + (192 - 4) * (k + 1) / 5 - h - 3, w, h, pick(r, ['#8a2a2a', '#2f5f9a', '#2f5a3a', '#c9a43a', '#6a3a22', '#e8e0d0', '#3a3a5a'])); ux += w + 0.5; } } } },
	(x, r, v) => { innen(x, r, v ? '#6a5a48' : '#c8b898', '#7a5a38'); for (let s = 0; s < 2; s++) regal(x, 10 + s * 124, 28, 112, 178, 4, '#5a3a22'); for (let k = 0; k < 4; k++) for (let i = 0; i < 8; i++) { const px = 18 + i * 28 + (i > 3 ? 12 : 0), py = 28 + 178 * (k + 1) / 4 - 4, t = Math.floor(r() * 4); if (t === 0) rr(x, px, py - 16, 11, 14, pick(r, FARBEN), 2); else if (t === 1) { ell(x, px + 6, py - 9, 7, 9, '#a87a50'); ell(x, px + 6, py - 18, 5, 5, '#a87a50'); } else if (t === 2) { rr(x, px, py - 22, 10, 22, pick(r, ['#2f3a5a', '#3a2a4a'])); ell(x, px + 5, py - 26, 7, 6, '#2f3a5a'); } else rr(x, px, py - 12, 14, 12, pick(r, FARBEN), 3); } },
	(x, r, v) => { innen(x, r, '#eef2ee', '#c8c8c0'); for (let j = 0; j < 7; j++) for (let i = 0; i < 12; i++) { rr(x, 10 + i * 20, 30 + j * 20, 18, 17, '#f8faf6'); rr(x, 16 + i * 20, 36 + j * 20, 6, 3, '#3a7a4a'); } x.fillStyle = 'rgba(40,160,80,0.9)'; x.fillRect(108, 70, 40, 12); x.fillRect(122, 56, 12, 40); const g = x.createRadialGradient(128, 76, 0, 128, 76, 60); g.addColorStop(0, 'rgba(80,255,140,0.35)'); g.addColorStop(1, 'rgba(80,255,140,0)'); x.fillStyle = g; x.fillRect(60, 20, 140, 120);
		rr(x, 0, 168, 256, 18, '#d8d8d0'); rr(x, 0, 186, 256, 34, '#f4f4f0'); },
	(x, r, v) => { innen(x, r, '#7a5a3a', '#5a3a22'); for (let i = 0; i < 6; i++) { const px = 12 + i * 40; rr(x, px, 36, 30, 62, '#3a2616'); rr(x, px + 4, 40, 22, 54, mixc('#e8a850', -0.1 * (i % 2))); } rr(x, 0, 150, 256, 30, '#3a2616'); for (let i = 0; i < 9; i++) rr(x, 8 + i * 28, 118, 8, 30, pick(r, ['#2f6a3a', '#7a3a22', '#3a5a2a', '#d8d0b8'])); for (let i = 0; i < 3; i++) { const px = 40 + i * 90; lin(x, px, 0, px, 18, '#222', 2); ell(x, px, 24, 12, 9, '#ffe2a0'); } },
	(x, r, v) => { innen(x, r, v ? '#f6d6d8' : '#cfe8dc', '#e8e0d0'); rr(x, 14, 130, 228, 70, '#f4f4f0', 6); const cs = ['#f08a9a', '#f4e8a0', '#8ad0a8', '#c89060', '#f4a050', '#a06a4a', '#f0f0f0']; for (let i = 0; i < 7; i++) { ell(x, 36 + i * 30, 150, 11, 9, cs[i]); ell(x, 36 + i * 30, 146, 8, 5, mixc(cs[i], 0.12)); } rr(x, 30, 40, 196, 48, 'rgba(255,255,255,0.5)', 4); for (let i = 0; i < 5; i++) { x.fillStyle = pick(r, ['#f08a9a', '#f4c050', '#7ac098']); x.beginPath(); x.moveTo(44 + i * 40, 90); x.lineTo(56 + i * 40, 90); x.lineTo(50 + i * 40, 56); x.fill(); } },
	(x, r, v) => { innen(x, r, '#dcdcd8', '#6a5a48'); for (let k = 0; k < 4; k++) { rr(x, 16, 36 + k * 36, 224, 4, '#8a8a88'); for (let i = 0; i < 9; i++) { const px = 24 + i * 24, py = 36 + k * 36 - 9; ell(x, px, py, 6, 5, 'rgba(30,30,34,0.9)'); ell(x, px + 12, py, 6, 5, 'rgba(30,30,34,0.9)'); lin(x, px + 6, py, px + 6, py, '#222'); } } rr(x, 96, 150, 64, 46, '#9ab0c0'); rr(x, 100, 154, 56, 38, '#d8e8f0'); },
	(x, r, v) => { innen(x, r, '#16213a', '#2a2418'); for (let i = 0; i < 3; i++) { const px = 20 + i * 76; rr(x, px, 70, 64, 100, 'rgba(255,240,200,0.12)'); rr(x, px, 70, 64, 100, 'rgba(255,255,255,0)'); const g = x.createRadialGradient(px + 32, 60, 0, px + 32, 120, 70); g.addColorStop(0, 'rgba(255,230,160,0.45)'); g.addColorStop(1, 'rgba(255,230,160,0)'); x.fillStyle = g; x.fillRect(px - 10, 40, 84, 140); for (let k = 0; k < 6; k++) ell(x, px + 12 + (k % 3) * 20, 100 + Math.floor(k / 3) * 34, 4, 4, pick(r, ['#f4d878', '#e8e8f0', '#e8b858'])); } },
	(x, r, v) => { innen(x, r, '#d8d0c0', '#6a5a48'); for (let k = 0; k < 3; k++) { rr(x, 14, 52 + k * 52, 228, 5, '#6a4a30'); for (let i = 0; i < 8; i++) { const px = 22 + i * 28, py = 52 + k * 52, c = pick(r, ['#3a3a3a', '#6a3a22', '#c9984a', '#9a2a2a', '#e8e0d0', '#2f4a6a']); rr(x, px, py - 14, 22, 8, c, 4); rr(x, px + 2, py - 8, 18, 8, c, 3); } } rr(x, 10, 190, 236, 14, '#8a5a38'); },
	(x, r, v) => { innen(x, r, v ? '#e4d4dc' : '#d8e4e8', '#3a3a3c'); for (let i = 0; i < 3; i++) { const px = 14 + i * 78; const g = x.createLinearGradient(px, 30, px + 60, 150); g.addColorStop(0, '#e8f2f8'); g.addColorStop(0.5, '#a8c0d0'); g.addColorStop(1, '#dceaf2'); rr(x, px, 30, 64, 130, '#3a3a3e'); x.fillStyle = g; x.fillRect(px + 4, 34, 56, 122); lin(x, px + 10, 150, px + 40, 40, 'rgba(255,255,255,0.7)', 6); rr(x, px + 18, 170, 28, 24, '#16161a', 5); } },
	(x, r, v) => { innen(x, r, v ? '#dfe6ec' : '#efe8dc', '#9a8a70'); for (let i = 0; i < 4; i++) { const px = 12 + i * 60; rr(x, px, 36, 50, 54, '#f8f0d8'); const g = x.createLinearGradient(px, 36, px + 50, 90); g.addColorStop(0, pick(r, ['#6a9ac8', '#e8a850', '#8ac080'])); g.addColorStop(1, '#e8f0f8'); x.fillStyle = g; x.fillRect(px + 4, 40, 42, 36); ell(x, px + 36, 50, 5, 5, '#fff4b0'); } for (let i = 0; i < 2; i++) { rr(x, 20 + i * 120, 140, 84, 28, '#7a6a58'); rr(x, 40 + i * 120, 108, 44, 30, '#16202a'); rr(x, 43 + i * 120, 111, 38, 24, '#4a80c0'); } },
	(x, r, v) => { innen(x, r, '#e8dcc4', '#8a6a48'); x.fillStyle = 'rgba(255,255,255,0.6)'; for (let i = 0; i < 5; i++) { const px = 8 + i * 50; x.beginPath(); x.moveTo(px, 20); x.quadraticCurveTo(px + 12, 120, px + 4, 214); x.lineTo(px + 44, 214); x.quadraticCurveTo(px + 36, 120, px + 46, 20); x.fill(); lin(x, px + 22, 20, px + 24, 214, 'rgba(160,140,110,0.4)', 2); } ell(x, 128, 190, 16, 10, '#c9984a'); rr(x, 120, 130, 16, 60, '#8a5a38'); ell(x, 128, 124, 30, 18, '#ffd890'); },
	(x, r, v) => { innen(x, r, '#e6e0d4', '#6a6a68'); for (let j = 0; j < 6; j++) for (let i = 0; i < 12; i++) rr(x, i * 22, 20 + j * 24, 21, 23, '#f2efe8'); rr(x, 0, 150, 256, 28, '#8a8a88'); rr(x, 0, 178, 256, 42, '#c8c8c4'); for (let i = 0; i < 14; i++) rr(x, 10 + i * 17, 100 + (i % 2) * 6, 9, 46, pick(r, ['#2f5a3a', '#6a3a22', '#2a4a3a', '#7a2a2a', '#d8c070'])); for (let i = 0; i < 4; i++) { lin(x, 40 + i * 52, 0, 40 + i * 52, 44, '#4a3a2a', 2); rr(x, 32 + i * 52, 44, 16, 50, '#a85a44', 7); } },
	(x, r, v) => { innen(x, r, '#e8e0f0', '#8a7a68'); for (let k = 0; k < 3; k++) { rr(x, 12, 50 + k * 50, 232, 5, '#c89a50'); for (let i = 0; i < 9; i++) { const px = 22 + i * 25, py = 50 + k * 50, t = Math.floor(r() * 3), c = pick(r, FARBEN); if (t === 0) { ell(x, px, py - 14, 9, 10, '#a86a3a'); ell(x, px, py - 28, 6, 6, '#a86a3a'); } else if (t === 1) rr(x, px - 8, py - 18, 16, 18, c, 2); else { ell(x, px, py - 16, 9, 14, c); } } } for (let i = 0; i < 4; i++) { ell(x, 30 + i * 60, 24, 11, 14, pick(r, FARBEN)); lin(x, 30 + i * 60, 38, 36 + i * 60, 60, '#888'); } },
	(x, r, v) => { innen(x, r, '#e0e8d8', '#7a6a58'); for (let i = 0; i < 3; i++) { const px = 14 + i * 80; rr(x, px, 24, 64, 80, '#3a2c20'); rr(x, px + 4, 28, 56, 72, pick(r, ['#8ab0d0', '#e8c080', '#9ac090'])); } for (let i = 0; i < 7; i++) { const px = 20 + i * 32; rr(x, px, 140, 20, 42, pick(r, ['#c8a070', '#8a6a48', '#d8c8a0']), 4); for (let k = 0; k < 4; k++) ell(x, px + 10 + (k - 1.5) * 5, 134 - k % 2 * 6, 6, 9, pick(r, ['#2f6a3a', '#3f7a35', '#e06a8a', '#e8c040'])); } },
	(x, r, v) => { innen(x, r, '#b8b4aa', '#8a8780'); for (let j = 0; j < 3; j++) { x.fillStyle = 'rgba(0,0,0,0.06)'; x.fillRect(0, 30 + j * 70, 256, 1); } x.fillStyle = 'rgba(0,0,0,0.1)'; x.fillRect(40, 100, 14, 110); x.fillRect(190, 120, 20, 90); rr(x, 100, 190, 60, 8, '#6a6a68'); },
	(x, r, v) => { innen(x, r, '#16202a', '#2a2a2e'); for (let i = 0; i < 3; i++) { const px = 14 + i * 78; rr(x, px, 36, 66, 52, '#0a0e14'); const g = x.createLinearGradient(px, 36, px + 66, 88); g.addColorStop(0, '#2a6ac0'); g.addColorStop(1, '#8ad0f0'); rr(x, px + 3, 39, 60, 46, '#0a0e14'); x.fillStyle = g; x.fillRect(px + 3, 39, 60, 46); } for (let i = 0; i < 12; i++) rr(x, 14 + i * 20, 110 + (i % 3) * 20, 11, 20, '#202428'); rr(x, 0, 190, 256, 20, '#3a3a40'); },
	(x, r, v) => { innen(x, r, '#e6dcc8', '#7a5a38'); for (let s = 0; s < 2; s++) regal(x, 12 + s * 122, 30, 110, 170, 4, '#8a6a48'); for (let k = 0; k < 4; k++) for (let i = 0; i < 6; i++) { const px = 20 + i * 18 + (i > 2 ? 10 : 0), py = 30 + 170 * (k + 1) / 4 - 4; const t = (k + i) % 3; if (t === 0) { ell(x, px + 8, py - 10, 8, 8, pick(r, ['#8a8a90', '#b86a3a', '#2f5f9a'])); } else if (t === 1) rr(x, px, py - 18, 14, 16, pick(r, FARBEN), 2); else { rr(x, px, py - 8, 18, 8, '#d8d8d0', 2); rr(x, px + 5, py - 14, 8, 6, '#a86a3a'); } } },
];
// ---------- Vordergrund (Auslage, Teile mit Transparenz) ----------
function schatten(x, px, py, w) { const g = x.createRadialGradient(px, py, 0, px, py, w); g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.translate(px, py); x.scale(1, 0.25); x.translate(-px, -py); x.fillStyle = g; x.fillRect(px - w, py - w, w * 2, w * 2); x.restore(); }
function puppe(x, px, py, h, c, hell = '#e8e4dc', form = 0) {
	// Schaufensterpuppe: Ständerfuß, Stab, Körper mit Schultern/Taille/Hüfte, Arme, Hals, Kopf; Kleid mit Verlauf, Falten und Schatten
	const T = (f, g) => [px + f * h, py - g * h], dunk = mixc(c, -0.16), hel = mixc(c, 0.14), haut = hell;
	schatten(x, px, py, h * 0.32); ell(x, px, py - 2, h * 0.16, h * 0.022, '#25252a'); rr(x, px - 1.6, py - h * 0.2, 3.2, h * 0.19, '#3a3a40', 1);
	x.save();
	// Arme (hinter dem Körper): leicht abgewinkelt
	const arm = (s) => { x.strokeStyle = haut; x.lineCap = 'round'; x.lineWidth = h * 0.034; x.beginPath(); x.moveTo(...T(s * 0.105, 0.74)); x.quadraticCurveTo(...T(s * 0.15, 0.62), ...T(s * 0.13, 0.5)); x.stroke(); };
	arm(-1); arm(1);
	// Körper
	x.beginPath(); const P = form ? [[-0.105, 0.77], [-0.11, 0.7], [-0.085, 0.6], [-0.1, 0.47], [-0.115, 0.2], [-0.015, 0.2], [0.0, 0.34], [0.015, 0.2], [0.115, 0.2], [0.1, 0.47], [0.085, 0.6], [0.11, 0.7], [0.105, 0.77]] : [[-0.105, 0.77], [-0.115, 0.69], [-0.082, 0.585], [-0.105, 0.47], [-0.2, 0.2], [0.2, 0.2], [0.105, 0.47], [0.082, 0.585], [0.115, 0.69], [0.105, 0.77]];
	P.forEach(([f, g], i) => { const [qx, qy] = T(f, g); if (i) x.lineTo(qx, qy); else x.moveTo(qx, qy); }); x.closePath(); x.fillStyle = c; x.fill();
	x.clip();
	const gr = x.createLinearGradient(px - h * 0.2, 0, px + h * 0.2, 0); gr.addColorStop(0, hel); gr.addColorStop(0.45, c); gr.addColorStop(1, dunk); x.fillStyle = gr; x.fillRect(px - h * 0.3, py - h, h * 0.6, h);
	// Falten und Taillenschatten
	x.strokeStyle = 'rgba(0,0,0,0.22)'; x.lineWidth = 1.2; for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(...T(i * 0.012, 0.52)); x.quadraticCurveTo(...T(i * 0.028 + 0.005, 0.36), ...T(i * 0.05, 0.2)); x.stroke(); }
	x.strokeStyle = 'rgba(255,255,255,0.22)'; x.lineWidth = 1.5; for (const i of [-2, 1]) { x.beginPath(); x.moveTo(...T(i * 0.014 + 0.006, 0.5)); x.quadraticCurveTo(...T(i * 0.03, 0.36), ...T(i * 0.055 + 0.01, 0.22)); x.stroke(); }
	const tl = x.createLinearGradient(0, py - h * 0.62, 0, py - h * 0.5); tl.addColorStop(0, 'rgba(0,0,0,0.3)'); tl.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = tl; x.fillRect(px - h * 0.3, py - h * 0.62, h * 0.6, h * 0.12);
	rr(x, px - h * 0.12, py - h * 0.6, h * 0.24, h * 0.022, mixc(c, -0.28));   // Gürtel/Naht
	x.restore();
	// Hals, Kopf
	rr(x, px - h * 0.018, py - h * 0.81, h * 0.036, h * 0.05, haut, 2); ell(x, px, py - h * 0.865, h * 0.047, h * 0.062, haut); ell(x, px + h * 0.012, py - h * 0.865, h * 0.03, h * 0.055, 'rgba(0,0,0,0.1)'); ell(x, px - h * 0.015, py - h * 0.885, h * 0.012, h * 0.02, 'rgba(255,255,255,0.35)');
}
const vorne = [
	(x, r) => { puppe(x, 54, 236, 175, pick(r, FARBEN), '#e8e4dc', 1); puppe(x, 128, 240, 190, pick(r, FARBEN), '#d8c8b0', 0); puppe(x, 202, 236, 175, pick(r, FARBEN), '#e8e4dc', 1); },
	(x, r) => { rr(x, 20, 176, 216, 10, '#6a3a22', 3); for (let i = 0; i < 4; i++) { const px = 46 + i * 54; ell(x, px, 168, 20, 8, '#f4ece0'); ell(x, px, 162, 15, 9, pick(r, ['#e08a9a', '#f0d9a0', '#c98a4a', '#7a4a2a'])); ell(x, px - 4, 156, 4, 4, '#a82a3a'); } for (let i = 0; i < 3; i++) { rr(x, 40 + i * 70, 214, 50, 20, '#a87a48', 4); for (let k = 0; k < 4; k++) ell(x, 52 + i * 70 + k * 10, 212, 7, 5, '#d8a060'); } },
	(x, r) => { for (let i = 0; i < 4; i++) { const px = 30 + i * 52; for (let k = 0; k < 5; k++) rr(x, px, 228 - k * 7, 36 - (k % 2) * 4, 6, pick(r, ['#8a2a2a', '#2f5f9a', '#2f5a3a', '#c9a43a', '#6a3a22', '#e8e0d0']), 1); } rr(x, 190, 150, 6, 84, '#4a3a2a'); rr(x, 168, 150, 50, 8, '#4a3a2a'); rr(x, 172, 124, 40, 28, pick(r, ['#8a2a2a', '#2f5f9a']), 2); },
	(x, r) => { rr(x, 10, 190, 236, 8, '#6a4a30'); for (let i = 0; i < 9; i++) { const px = 22 + i * 25; const t = i % 3; if (t === 0) { rr(x, px, 170, 14, 20, pick(r, FARBEN), 2); } else if (t === 1) { ell(x, px + 6, 178, 9, 10, '#a86a3a'); ell(x, px + 6, 164, 6, 6, '#a86a3a'); } else { rr(x, px, 160, 10, 30, '#2f3a5a', 2); ell(x, px + 5, 156, 8, 7, '#2f3a5a'); } } rr(x, 14, 218, 40, 16, '#e8d8a0'); },
	(x, r) => { for (let k = 0; k < 4; k++) for (let i = 0; i < 4 - k; i++) rr(x, 48 + k * 14 + i * 28, 222 - k * 26, 26, 24, pick(r, ['#f4f4f0', '#3a7a4a', '#8ab0c8', '#e8e0d0']), 2); x.fillStyle = '#3aa05a'; x.fillRect(190, 60, 14, 36); x.fillRect(179, 71, 36, 14); },
	(x, r) => { for (let i = 0; i < 2; i++) { const px = 64 + i * 128; ell(x, px, 226, 28, 6, 'rgba(0,0,0,0.25)'); rr(x, px - 3, 190, 6, 36, '#2a2a2c'); ell(x, px, 188, 32, 6, '#e8e0d0'); ell(x, px, 187, 30, 4, '#c8402a'); rr(x, px - 2, 170, 4, 14, '#f4ece0'); ell(x, px, 168, 3, 5, '#ffe090'); for (let k = 0; k < 2; k++) { const sx = px - 46 + k * 92; rr(x, sx - 12, 196, 24, 5, '#5a3a22'); rr(x, sx - 11, 170, 4, 28, '#5a3a22'); rr(x, sx + 7, 170, 4, 28, '#5a3a22'); } } },
	(x, r) => { rr(x, 14, 226, 228, 22, '#d8d8d4', 4); rr(x, 14, 226, 228, 5, '#f4f4f0', 2); for (let i = 0; i < 5; i++) { const px = 38 + i * 45, c = pick(r, ['#f08a9a', '#f4e8a0', '#8ad0a8', '#a06a4a', '#f4f4f0', '#c8402a']); rr(x, px - 18, 206, 36, 22, '#c8c8c4', 3); for (let k = 0; k < 3; k++) { ell(x, px - 9 + k * 9, 204 - (k % 2) * 3, 10, 8, c); ell(x, px - 12 + k * 9, 200 - (k % 2) * 3, 3.5, 2.5, 'rgba(255,255,255,0.5)'); } }
		for (let i = 0; i < 3; i++) { const px = 60 + i * 66; x.fillStyle = '#e0b468'; x.beginPath(); x.moveTo(px - 12, 150); x.lineTo(px + 12, 150); x.lineTo(px, 196); x.fill(); x.strokeStyle = 'rgba(140,90,40,0.5)'; x.lineWidth = 1; for (let k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(px + k * 5, 150); x.lineTo(px + k * 1.5, 192); x.stroke(); } ell(x, px, 148, 14, 11, pick(r, ['#f08a9a', '#f4e8a0', '#8ad0a8', '#a06a4a'])); ell(x, px - 4, 143, 4, 3, 'rgba(255,255,255,0.5)'); ell(x, px, 136, 10, 9, pick(r, ['#f4a050', '#f4f4f0', '#c8402a'])); } },
	(x, r) => { rr(x, 10, 226, 236, 16, '#3a3a3e', 3); for (let k = 0; k < 6; k++) { const px = 36 + k * 36, py = 210 - (k % 2) * 30, c = pick(r, ['#2a2a2e', '#7a4a2a', '#2f6f78', '#8a2a3a', '#c9a43a']); rr(x, px - 1.5, py + 8, 3, 226 - py - 8, '#4a4a4e', 1);
		x.strokeStyle = c; x.lineWidth = 2.6; x.fillStyle = 'rgba(190,220,240,0.35)'; for (const s2 of [-1, 1]) { x.beginPath(); x.ellipse(px + s2 * 10, py, 9, 6.5, 0, 0, 7); x.fill(); x.stroke(); ell(x, px + s2 * 10 - 3, py - 2, 3, 1.5, 'rgba(255,255,255,0.65)'); } lin(x, px - 1, py - 1, px + 1, py - 1, c, 2.4); lin(x, px - 19, py - 1, px - 25, py + 1, c, 2); lin(x, px + 19, py - 1, px + 25, py + 1, c, 2); } },
	(x, r) => { for (let i = 0; i < 3; i++) { const px = 50 + i * 78; ell(x, px, 232, 26, 5, 'rgba(0,0,0,0.3)'); x.fillStyle = '#16213a'; x.beginPath(); x.moveTo(px - 18, 232); x.lineTo(px - 14, 190); x.quadraticCurveTo(px, 170, px + 14, 190); x.lineTo(px + 18, 232); x.fill(); for (let k = 0; k < 7; k++) ell(x, px - 10 + k * 3.4, 196 + Math.sin(k / 6 * 3.1) * 12, 2.6, 2.6, k % 2 ? '#f4d878' : '#e8e8f0'); } },
	(x, r) => { for (let k = 0; k < 3; k++) { rr(x, 20 + k * 6, 236 - k * 18, 216 - k * 12, 16, '#5a3a22', 2); } for (let i = 0; i < 6; i++) { const px = 54 + i * 30, py = 200 - (i % 2) * 18; const c = pick(r, ['#8a4a2a', '#2a2a2e', '#b8333c', '#e8e0d0', '#c9984a']); rr(x, px - 12, py - 6, 26, 10, c, 5); rr(x, px - 4, py - 14, 14, 10, c, 4); } },
	(x, r) => { for (let i = 0; i < 3; i++) { const px = 50 + i * 78; rr(x, px - 10, 190, 20, 44, pick(r, ['#e8d8e8', '#d8e8d8', '#f0d8c8']), 4); rr(x, px - 6, 180, 12, 12, '#3a3a3c', 2); } ell(x, 214, 200, 18, 30, '#2f6a3a'); ell(x, 202, 214, 12, 20, '#3f7a35'); rr(x, 206, 226, 16, 12, '#a86a3a', 2); },
	(x, r) => { rr(x, 18, 150, 54, 80, '#4a4a50', 3); for (let k = 0; k < 4; k++) rr(x, 24, 156 + k * 18, 42, 14, pick(r, ['#e8e0c0', '#8ab0d0', '#e8a850', '#8ac080']), 2); ell(x, 200, 200, 30, 36, '#2f6a3a'); ell(x, 224, 214, 20, 26, '#3f7a35'); ell(x, 180, 218, 16, 20, '#4a8a3a'); rr(x, 188, 226, 28, 18, '#a86a3a', 3); },
	(x, r) => { lin(x, 20, 90, 236, 90, '#c8b8a0', 3); x.fillStyle = 'rgba(255,255,255,0.4)'; x.fillRect(0, 0, 0, 0); ell(x, 60, 200, 26, 34, '#2f6a3a'); ell(x, 78, 214, 16, 24, '#3f7a35'); rr(x, 46, 230, 34, 12, '#a86a3a', 3); rr(x, 160, 200, 60, 30, '#6a4a30', 3); for (let k = 0; k < 3; k++) ell(x, 175 + k * 15, 196, 6, 8, '#d8e8f0'); },
	(x, r) => { for (let i = 0; i < 3; i++) { const px = 46 + i * 82, bl = [pick(r, ['#e06a8a', '#e8c040', '#c8402a', '#f4f4f0', '#8a5ac0']), pick(r, ['#e06a8a', '#e8c040', '#c8402a', '#f4f4f0', '#8a5ac0'])]; for (let k = 0; k < 12; k++) { const a = -1.0 + k * 0.18, L = 40 + (k % 3) * 8, ex = px + Math.sin(a) * L, ey = 200 - Math.cos(a) * L; lin(x, px + Math.sin(a) * 4, 206, ex, ey, '#3f7a35', 1.8); ell(x, ex - 3, ey + 10, 7, 3, '#4a8a3a'); ell(x, ex, ey, 6.5, 6.5, bl[k % 2]); ell(x, ex - 1.5, ey - 1.5, 2.6, 2.6, 'rgba(255,255,255,0.4)'); ell(x, ex, ey, 1.8, 1.8, '#e8c040'); }
		rr(x, px - 15, 202, 30, 34, '#8a8a8e', 3); rr(x, px - 15, 202, 30, 5, '#a4a4a8', 2); rr(x, px - 15, 222, 30, 3, 'rgba(0,0,0,0.25)'); } },
	(x, r) => { for (let k = 0; k < 4; k++) { const px = 30 + k * 56, c = pick(r, ['#a86a3a', '#c9984a', '#8a5a38', '#d8b078']); ell(x, px, 214, 22, 20, c); ell(x, px, 186, 15, 16, c); ell(x, px - 11, 174, 6, 6, c); ell(x, px + 11, 174, 6, 6, c); ell(x, px, 192, 9, 8, mixc(c, 0.15)); ell(x, px - 5, 184, 2, 2, '#111'); ell(x, px + 5, 184, 2, 2, '#111'); ell(x, px, 188, 3, 2, '#3a2a22'); } for (let i = 0; i < 3; i++) rr(x, 20 + i * 80, 232, 18, 18, pick(r, FARBEN), 2); },
	(x, r) => { for (let i = 0; i < 4; i++) { const px = 36 + i * 56; rr(x, px - 12, 196, 24, 38, '#5a5a5e', 3); for (let k = 0; k < 7; k++) { const a = -0.9 + k * 0.3; lin(x, px, 196, px + Math.sin(a) * 38, 196 - Math.cos(a) * 44, '#3f7a35', 2); ell(x, px + Math.sin(a) * 38, 196 - Math.cos(a) * 44, 5, 6, pick(r, ['#e06a8a', '#e8c040', '#c8402a', '#f4f4f0', '#8a5ac0'])); } } },
	(x, r) => { for (let k = 0; k < 4; k++) { const c = '#f6f4ee', px = 14 + (k % 2) * 118 + r() * 10, py = 14 + Math.floor(k / 2) * 110 + r() * 8; x.save(); x.translate(px + 50, py + 50); x.rotate((r() - 0.5) * 0.08); x.fillStyle = c; x.fillRect(-52, -50, 108, 104); x.fillStyle = '#d8d4c8'; x.fillRect(-52, -50, 108, 3); x.fillStyle = 'rgba(200,190,150,0.8)'; x.fillRect(-14, -54, 28, 9); x.fillRect(-14, 48, 28, 9); x.restore(); } x.fillStyle = '#b8333c'; x.font = 'bold 18px sans-serif'; x.textAlign = 'center'; x.fillText('ZU VERMIETEN', 128, 126); },
	(x, r) => { for (let i = 0; i < 3; i++) { const px = 50 + i * 78; rr(x, px - 3, 170, 6, 64, '#3a3a3c'); rr(x, px - 18, 234, 36, 5, '#3a3a3c'); rr(x, px - 12, 160, 24, 44, '#16161a', 4); rr(x, px - 10, 164, 20, 34, '#2a6ac0', 2); } rr(x, 12, 210, 50, 26, '#e8e0d0', 2); rr(x, 16, 214, 42, 14, '#c8402a', 2); },
	(x, r) => { for (let k = 0; k < 4; k++) { const px = 30 + k * 56, c = pick(r, ['#8a8a90', '#b86a3a', '#2f5f9a', '#b8333c']); ell(x, px, 218, 22, 16, c); rr(x, px - 12, 196, 24, 10, c, 3); lin(x, px - 24, 206, px - 30, 212, '#333', 3); } rr(x, 20, 236, 216, 6, 'rgba(0,0,0,0.25)'); },
];
function tuer(x, art, r) {
	if (art === 0) { rr(x, 0, 0, 256, 256, '#3a2a20'); rr(x, 14, 14, 228, 228, '#4a3426'); rr(x, 40, 28, 176, 130, 'rgba(120,150,170,0.85)'); const g = x.createLinearGradient(40, 28, 216, 158); g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(40, 28, 176, 130); lin(x, 128, 28, 128, 158, '#2a1e16', 4); lin(x, 40, 93, 216, 93, '#2a1e16', 4); rr(x, 40, 176, 176, 56, '#3a2a20'); rr(x, 50, 186, 156, 36, '#4a3426'); rr(x, 28, 120, 8, 46, '#d8b050', 3); }
	else if (art === 1) { rr(x, 0, 0, 256, 256, '#2a2c30'); rr(x, 16, 16, 224, 224, '#34373c'); const g = x.createLinearGradient(30, 30, 226, 226); g.addColorStop(0, 'rgba(150,180,200,0.9)'); g.addColorStop(0.5, 'rgba(110,140,160,0.9)'); g.addColorStop(1, 'rgba(160,190,205,0.9)'); x.fillStyle = g; x.fillRect(32, 28, 192, 200); lin(x, 32, 140, 224, 140, '#1a1c20', 5); rr(x, 24, 100, 6, 76, '#c8c8cc', 3); }
	else if (art === 2) { rr(x, 0, 0, 256, 256, '#2f4a38'); rr(x, 14, 14, 228, 228, '#3a5a44'); rr(x, 38, 26, 180, 110, 'rgba(120,150,150,0.85)'); lin(x, 128, 26, 128, 136, '#1a2a20', 4); rr(x, 38, 152, 180, 76, '#2f4a38'); rr(x, 52, 164, 152, 52, '#3a5a44'); rr(x, 28, 120, 8, 46, '#d8b050', 3); }
	else if (art === 3) { rr(x, 0, 0, 256, 256, 'rgba(40,30,26,1)'); rr(x, 0, 0, 256, 256, '#2a1e18'); rr(x, 20, 20, 216, 216, '#4a3426'); rr(x, 36, 34, 184, 82, '#5a4030'); for (let i = 0; i < 4; i++) rr(x, 44 + i * 44, 130 + (i % 2) * 8, 36, 90, '#3a281e'); rr(x, 28, 120, 8, 46, '#d8b050', 3); }
	else { rr(x, 0, 0, 256, 256, '#e8e0d0'); rr(x, 0, 0, 256, 256, '#d0c8b8'); x.fillStyle = '#f6f0e0'; x.font = '16px sans-serif'; x.textAlign = 'center'; x.fillStyle = '#6a5a48'; x.fillText('Öffnungszeiten', 128, 40); x.font = '14px sans-serif'; x.fillText('Mo – Fr   9 – 18 Uhr', 128, 88); x.fillText('Sa   9 – 14 Uhr', 128, 120); x.fillText('So   geschlossen', 128, 152); lin(x, 40, 56, 216, 56, '#8a7a68', 2); }
}
function haustuer(x, r, c) { rr(x, 0, 0, 256, 256, mixc(c, -0.1)); rr(x, 24, 24, 208, 208, c); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { rr(x, 40 + i * 94, 40 + j * 94, 82, 82, mixc(c, -0.14)); rr(x, 46 + i * 94, 46 + j * 94, 70, 70, mixc(c, 0.05)); } rr(x, 48, 40, 160, 38, 'rgba(130,160,180,0.8)'); rr(x, 20, 118, 8, 40, '#d8b050', 3); }
// Zelle k im Atlas
const KOORD = k => [(k % 8) * 256, Math.floor(k / 8) * 256];
export const ZELLEN = { rueck: (a, v) => a * 2 + v, vorn: a => 38 + a, tuer: i => 57 + i, zeiten: 60, haus: 61 };
export function zelleUV(k, spiegel = false) { const c = k % 8, row = Math.floor(k / 8), e = 0.0015; let u0 = c / 8 + e, u1 = (c + 1) / 8 - e; const v0 = 1 - (row + 1) / 8 + e, v1 = 1 - row / 8 - e; if (spiegel) [u0, u1] = [u1, u0]; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; }
export function malAtlas(aniso = 4, klein = false, gross = false) {
	const GR = gross ? 4096 : 2048, c = document.createElement('canvas'); c.width = c.height = GR; const x = c.getContext('2d', { willReadFrequently: false }); x.scale(GR / 2048, GR / 2048);   // Ultra: 4096² (Zelle 512 px), sonst 2048²
	const r = zufall(31415);
	for (let k = 0; k < 64; k++) {
		const [ox, oy] = KOORD(k); x.save(); x.beginPath(); x.rect(ox, oy, 256, 256); x.clip(); x.translate(ox, oy);
		if (k < 38) innenArt[k >> 1](x, zufall(k * 977 + 13), k & 1); else if (k < 57) vorne[k - 38](x, zufall(k * 733 + 5)); else if (k < 60) tuer(x, k - 57, r); else if (k === 60) tuer(x, 4, r); else if (k === 61) haustuer(x, r, '#5a3a26');
		x.restore();
	}
	let bild = c; if (klein) { bild = document.createElement('canvas'); bild.width = bild.height = 1024; bild.getContext('2d').drawImage(c, 0, 0, 1024, 1024); }
	const t = new THREE.CanvasTexture(bild); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
// Namensatlas: 4 Spalten × 16 Zeilen, je Streifen 256 × 64
export function malNamen(aniso = 4) {
	const n = NAMEN_FLACH.length, zeilen = Math.ceil(n / 4), c = document.createElement('canvas'); c.width = 1024; c.height = Math.max(64, zeilen * 64); const x = c.getContext('2d');
	NAMEN_FLACH.forEach((e, i) => {
		const px = (i % 4) * 256, py = Math.floor(i / 4) * 64, [bg, fg] = SCHEMA[e.s % SCHEMA.length];
		x.fillStyle = bg; x.fillRect(px, py, 256, 64); x.strokeStyle = fg; x.lineWidth = 2; x.strokeRect(px + 4, py + 4, 248, 56);
		x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = 30; const fam = i % 3 === 0 ? 'Georgia, serif' : i % 3 === 1 ? '"Trebuchet MS", sans-serif' : '"Palatino Linotype", serif'; x.font = `bold ${fs}px ${fam}`; while (x.measureText(e.t).width > 226 && fs > 12) { fs -= 1; x.font = `bold ${fs}px ${fam}`; } x.fillText(e.t, px + 128, py + 33);
	});
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return { t, zeilen: Math.max(1, zeilen), von: art => NAMEN_FLACH.map((e, i) => e.art === art ? i : -1).filter(i => i >= 0) };
}
export function namenUV(i, zeilen) { const c = i % 4, row = Math.floor(i / 4), e = 0.002; return [[c / 4 + e, 1 - (row + 1) / zeilen + e / 4], [(c + 1) / 4 - e, 1 - (row + 1) / zeilen + e / 4], [(c + 1) / 4 - e, 1 - row / zeilen - e / 4], [c / 4 + e, 1 - row / zeilen - e / 4]]; }
