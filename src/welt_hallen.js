// Hallen-System (31.12.2026, Paket A): aus der Hausart h (bisher Blechfläche mit einem Tor) werden echte Hallen nach Nutzung, mit Fronten, Feldraster und maßstäblichen Stoffen.
// Arten: Werkhalle alt (Klinker, Pfeilervorlagen, Stahlsprossenfenster), Werkhalle neu (Trapezblech/Sandwichpaneel, Sockel, Fensterband, Torfelder), Lager (Rampentore mit Dichtung und Nummern),
// Markt (Glasfront, Eingang, Vordach, Schild, Wagenhaus, Anlieferung), Autohaus, Sporthalle (Lichtband), Landwirtschaft (Betonsockel, Holz/Blech, Schiebetore, Lüftungsband),
// Feuerwehr/Bauhof (Torreihe), Gewächshaus, Büro (Fensterraster).
// Ablauf: merkmal(h) wählt Art, Wandaufbau und Dach; planeFronten() fasst in einer Linie liegende Wandstücke zu Fronten zusammen, legt ein Feldraster (Binder 4–6 m) darüber und belegt jedes Feld;
// wand() zeichnet je Stück Sockel, Farbwechsel, Eckprofile, Fallrohre und die Felder. Daten: daten/hallen.json (werkzeug/hallen_merkmale.py) + Handliste daten/hallen_hand.json (hat Vorrang), Format: HALLEN_FORMAT.md.
// Flächen im Hallenstoff (welt_hallen_stoff.js, ein Zeichenaufruf je Kachel), Feinteile im Detailgitter (nur nah). Mitspieler: rein statische Daten, alle sehen dasselbe.
import * as THREE from 'three';
import { quader } from './gebaeude_detail.js';
import { baueHallenStoffe, HSammler, hallenMaterial, L, PER } from './welt_hallen_stoff.js';
import { zubehoer, pvDach } from './welt_hallen_extra.js';
import { F, Q, Pt, felderZeichnen, pfeiler, plakette, kasten, platte, seite, leuchte, WEISS, STAHL, DUNKEL, BETON, wahl } from './welt_hallen_wand.js';

const zufall = s => { let a = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 3432918353); a = a << 13 | a >>> 19; } return () => { a = Math.imul(a ^ a >>> 16, 2246822507); a = Math.imul(a ^ a >>> 13, 3266489909); return ((a ^= a >>> 16) >>> 0) / 4294967296; }; };
const klemme = (x, a, b) => Math.max(a, Math.min(b, x));
const zufallS = zufall;

// ---------- Schilderatlas: Text auf Farbfeld, eine Zelle je Schild (jetzt 8 × 32) ----------
const SZ = { sp: 8, ze: 32, w: 256, h: 64 };
class SchildAtlas {
	constructor() { this.c = document.createElement('canvas'); this.c.width = SZ.sp * SZ.w; this.c.height = SZ.ze * SZ.h; this.g = this.c.getContext('2d'); this.zellen = new Map(); this.n = 0; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.tex.userData.geteilt = true; }
	zelle(text, farbe) {
		const k = text + '|' + farbe; let z = this.zellen.get(k); if (z) return z;
		const i = this.n++ % (SZ.sp * SZ.ze), sp = i % SZ.sp, ze = Math.floor(i / SZ.sp), g = this.g, x = sp * SZ.w, y = ze * SZ.h, hell = farbe === 'f2f2ee';
		g.fillStyle = '#' + farbe; g.fillRect(x, y, SZ.w, SZ.h);
		g.strokeStyle = hell ? 'rgba(40,40,40,0.7)' : 'rgba(255,255,255,0.85)'; g.lineWidth = 3; g.strokeRect(x + 3, y + 3, SZ.w - 6, SZ.h - 6);
		g.fillStyle = hell ? '#20242a' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
		let px = 40; g.font = `bold ${px}px Arial, sans-serif`; while (g.measureText(text).width > SZ.w - 24 && px > 12) { px -= 2; g.font = `bold ${px}px Arial, sans-serif`; }
		g.fillText(text, x + SZ.w / 2, y + SZ.h / 2 + 2);
		this.tex.needsUpdate = true;
		z = { u0: sp / SZ.sp, u1: (sp + 1) / SZ.sp, v0: 1 - (ze + 1) / SZ.ze, v1: 1 - ze / SZ.ze }; this.zellen.set(k, z); return z;
	}
}

// ---------- Art nach Größe, wenn kein Eintrag vorliegt ----------
export function hallenArt(h) {
	const z = zufall(h.id + 'hallenart')();
	if (h.a > 2200 && h.h < 13) return z < 0.45 ? 'lager' : 'werk_neu';
	if (h.a < 900 && z < 0.28) return 'werk_alt';
	if (h.a < 400 && h.h < 6) return z < 0.5 ? 'land' : 'werk_neu';
	return z < 0.15 && h.a < 2500 ? 'werk_alt' : 'werk_neu';
}

// ---------- Farben und Aufbauten ----------
const PAL = {
	werk_neu: [[0x8e9aa3, 0xd6d6d0], [0x5d6b7a, 0xc7c9c8], [0x6f7f5e, 0xd9dad3], [0x7d8790, 0xe4e4de], [0x9a3c32, 0xcfcfca], [0x2f4f74, 0xd0d3d4], [0x9aa0a4, 0xb9c0c4], [0xb8b3a4, 0xd8d4c6]],
	lager: [[0xb8bcbf, 0xe0e1dd], [0x8e9aa3, 0xd9dad6], [0x6d7b88, 0xcfd2d2], [0xa9aeb0, 0xe8e8e4]],
	land: [[0x9a9a94, 0x7a5a3c], [0x9a9a94, 0x6b5138], [0xa7a8a3, 0xb9bdc0], [0xa7a8a3, 0x6f7f5e], [0xa7a8a3, 0x8a6a48], [0xa7a8a3, 0x9aa1a3]],
	sport: [[0xc9c9c2, 0xd9d9d3], [0xb7b3a7, 0xe2dfd2], [0xaab4bb, 0xe6e8e8], [0x9a5a44, 0xd9d6cc]],
	feuer: [[0xb04a3a, 0xc9c4b8], [0xd6d2c6, 0xd6d2c6], [0xb04a3a, 0xb04a3a], [0x8b4a3a, 0xd6d2c6]],
	auto: [[0xe6e6e2, 0xf0f0ec], [0xcfd3d6, 0xe9eaea], [0xd9d6cc, 0xe8e6df], [0xe6e6e2, 0xd7dde2]],
	markt: [[0xd9d6cc, 0xe8e6df], [0xcfcac0, 0xe0ddd2], [0xe3e0d6, 0xf0eee6], [0xb7b1a2, 0xe6e2d6]],
	buero: [[0xd6d3ca, 0xe4e1d8], [0xc9ccce, 0xe2e4e4], [0xb7a99a, 0xe0d9ce], [0xcfc7b6, 0xe6e0d2]],
	gewaechs: [[0xc8d6d8, 0xd9e6e8]],
	werk_alt: [[0x8b4a3a, 0x8b4a3a], [0x9a5a44, 0x9a5a44], [0x7a4036, 0x7a4036], [0xa9654a, 0xa9654a], [0xb08a52, 0xb08a52], [0x6f6a64, 0x6f6a64]],
};
const AKZENT = [0x2f4f74, 0x9a3c32, 0x3d5f43, 0xc9742b, 0x5d6b7a, 0x1f6f8b, 0xb8942e];
// Wandaufbau: oben = Stoff über der Zone, unten = Stoff bis zur Höhe h (Farbwechsel/Plattensockel)
function aufbau(art, z, k, h) {
	const r = z(), a = { oben: { l: L.trapez }, unten: null };
	switch (art) {
		case 'werk_neu': if (r < 0.28) { a.oben.l = L.trapez; a.unten = { l: L.trapez, h: Math.max(2.4, Math.min(4.6, h.h - 2.4)) }; } else if (r < 0.52) { a.oben.l = L.sandwich; } else if (r < 0.80) { a.oben.l = L.trapez; a.unten = { l: L.platten, h: z() < 0.5 ? 2.4 : 3.0 }; } else { a.oben.l = L.sandwich; a.unten = { l: L.trapez, h: 2.5 }; } break;
		case 'lager': a.oben.l = r < 0.6 ? L.sandwich : L.trapez; if (z() < 0.3) a.unten = { l: L.platten, h: 2.4 }; break;
		case 'markt': a.oben.l = r < 0.5 ? L.putz : r < 0.82 ? L.sandwich : L.klinker; break;
		case 'auto': a.oben.l = r < 0.5 ? L.sandwich : L.putz; break;
		case 'sport': a.oben.l = r < 0.5 ? L.sandwich : L.putz; a.unten = { l: r < 0.25 ? L.klinker : r < 0.5 ? L.platten : L.putz, h: 3.0 }; break;
		case 'land': a.oben.l = r < 0.4 ? L.holz : r < 0.85 ? L.trapez : L.platten; break;
		case 'feuer': a.oben.l = r < 0.45 ? L.klinker : L.putz; break;
		case 'buero': a.oben.l = r < 0.5 ? L.putz : r < 0.7 ? L.klinker : r < 0.85 ? L.platten : L.sandwich; break;
		case 'gewaechs': a.oben.l = L.profilglas; break;
		case 'werk_alt': a.oben.l = r < 0.85 ? L.klinker : L.putz; break;
	}
	if (a.unten && a.unten.l === a.oben.l && art !== 'werk_neu' && art !== 'sport') a.unten = null;
	return a;
}

// ---------- Standardmerkmale je Art ----------
function standard(art, h, z, hr) {
	const hoch = h.h, Lg = hr.maxB, k = {}, p = wahl(z, PAL[art] || PAL.werk_neu);
	k.art = art; k.wand = [p[0], p[1]]; k.sockel = BETON; k.sockelh = 1.0; k.dach = []; k.akz = wahl(z, AKZENT);
	k.aufbau = aufbau(art, z, k, h); k.alt = z() < 0.3;
	switch (art) {
		case 'werk_alt': k.wand = [p[0], p[0]]; k.sockelh = 1.4; k.sockel = 0x7a746c; k.pfeiler = true; k.dach = ['kuppeln', 'schlot']; break;
		case 'werk_neu': k.zone = k.aufbau.unten ? k.aufbau.unten.h : 0; k.dach = ['lichtband', 'luefter', 'klima']; k.tuer = true; k.streifen = z() < 0.4; k.eckakz = z() < 0.35; k.torakz = z() < 0.3; break;
		case 'lager': k.zone = k.aufbau.unten ? k.aufbau.unten.h : 0; k.vordach = { s: 'H', tiefe: 2.4, h: 4.7, farbe: 0x8e9aa3 }; k.dach = ['luefter', 'kuppeln', 'klima']; k.tuer = true; k.rampe = true; k.streifen = z() < 0.3; break;
		case 'markt': k.vordach = { s: 'V', tiefe: 3.6, h: Math.min(3.9, hoch - 0.6), farbe: 0x8e9aa3 }; k.wagen = true; k.streifen = true; k.dach = ['klima', 'luefter']; k.tuer = true; k.sockelh = 0.4; break;
		case 'auto': k.vordach = { s: 'V', tiefe: 2.4, h: Math.min(3.8, hoch - 0.5), farbe: 0x8e9aa3 }; k.streifen = true; k.dach = ['klima']; k.sockelh = 0.4; break;
		case 'sport': k.sockelh = 1.0; k.zone = 3.0; k.tuer = true; k.dach = ['lichtband', 'klima']; k.vordach = { s: 'V', tiefe: 2.6, h: 3.2, farbe: 0x8e9aa3 }; break;
		case 'land': k.sockelh = 1.3; k.dach = ['luefter']; break;
		case 'feuer': k.sockelh = 0.8; k.dach = ['klima', 'schlot']; k.tuer = true; break;
		case 'gewaechs': k.sockelh = 0.5; k.sockel = BETON; break;
		case 'buero': k.vordach = { s: 'V', tiefe: 2.2, h: 3.0, farbe: 0x8e9aa3 }; k.tuer = true; k.dach = ['klima']; k.sockelh = 0.6; break;
	}
	return k;
}

// ---------- Fronten: in einer Linie liegende, zusammenhängende Wandstücke eines Hauses ----------
// Geländehöhe (NHN) vor einer Wand, ohne Geländeauskunft (h._boden) die Grundhöhe des Hauses
function grundUnter(h, w) {
	if (!h._boden) return h.g;
	let g = -Infinity; for (const t of [0.2, 0.5, 0.8]) g = Math.max(g, h._boden(w.o[0] + w.r[0] * w.b * t + w.n[0] * 0.9, w.o[1] + w.r[1] * w.b * t + w.n[1] * 0.9));
	return isFinite(g) ? Math.max(h.g, g) : h.g;
}
// Hanglage und aufgeschütteter Hof (31.12.2026): Tor, Tür, Glasfront und Bürofenster rücken auf die Höhe des Hofs davor (o.hof = Meter über der Wandunterkante, gezeichnet in
// welt_hallen_wand.js, felderZeichnen); vorher fielen sie weg, sobald der Hof mehr als 45 cm höher lag, und viele Hallen waren blanke Blechwände. Geschlossen bleibt ein Feld nur,
// wenn über dem Hof zu wenig Wand übrig ist oder davor eine Böschung liegt. Fenster rücken über den Boden.
const AM_HOF = { tor: 2.65, tuer: 2.75, eingang: 2.8, glas: 2.75, raster: 2.4 }; // nötige Wandhöhe über dem Hof
const REIHE = { glas: 1, eingang: 1, raster: 1 }; // nebeneinander auf einer Höhe
function hang(fr, h) {
	if (!h._boden) return;
	const dyBei = (fd, u, d = 0.9) => { const w = fd.g.w; return h._boden(w.o[0] + w.r[0] * u + w.n[0] * d, w.o[1] + w.r[1] * u + w.n[1] * d) - w.u; }; // Boden d Meter vor der Wand
	const steil = fd => Math.abs(dyBei(fd, (fd.a + fd.b) / 2, 4) - fd.dy) > 1.0; // Böschung direkt vor der Wand: da fährt und geht niemand hinein
	const oben = fd => { const um = (fd.a + fd.b) / 2, b = Math.min(fd.o?.b || 2, fd.b - fd.a) / 2; return Math.min(fd.dy + 0.4, Math.max(fd.dy, dyBei(fd, um - b), dyBei(fd, um + b))); }; // höchste Stelle vor der Öffnung
	for (const f of fr.fronten) {
		const Fd = f.felder; for (const fd of Fd) { const dy = dyBei(fd, (fd.a + fd.b) / 2); fd.dy = isFinite(dy) ? dy : 0; }
		for (let i = 0; i < Fd.length;) { // Glasfront und Fensterreihen: gemeinsame Höhe, solange der Hof davor fast eben ist
			if (!REIHE[Fd[i].k]) { i++; continue; } let j = i; while (j < Fd.length && REIHE[Fd[j].k]) j++;
			const y = Fd.slice(i, j).map(oben), hi = Math.max(...y); if (hi - Math.min(...y) <= 0.7) for (let k = i; k < j; k++) Fd[k].hof = hi; i = j;
		}
		for (const fd of Fd) {
			const k = fd.k; if (!k || k === 'zu') continue;
			if (AM_HOF[k]) {
				const y = fd.hof ?? oben(fd), frei = fd.g.hoch - y; if (Math.abs(y) < 0.06 && (k === 'raster' || !steil(fd))) continue;
				if (k === 'raster') { if (y > 0.3) { if (frei >= AM_HOF.raster) (fd.o ||= {}).hof = y; else { fd.k = 'zu'; fd.o = null; } } continue; }
				if (y < -1.4 || frei < AM_HOF[k] || steil(fd)) { fd.k = 'zu'; fd.o = null; continue; }
				const o = fd.o ||= {}; o.hof = y; if (o.art === 'rampe' && frei < AM_HOF.tor + 1.15) o.art = 'sektional'; // für die Rampe ist die Wand zu niedrig: Tor zu ebener Erde
			} else if (fd.o && fd.o.y0 != null && fd.o.y0 < fd.dy + 0.7) { if (fd.o.y1 - fd.dy - 0.7 >= 0.9) fd.o.y0 = fd.dy + 0.7; else { fd.k = 'zu'; fd.o = null; } }
		}
	}
}
function bauFronten(h) {
	const stuecke = [];
	h.w.forEach((w, wi) => {
		if (w.ni || w._oben || w.b < 0.6 || w.u - grundUnter(h, w) > 1.2) return; // Wände über einem niedrigeren Anbau bleiben schlicht; am Hang zählt das Gelände vor der Wand, nicht der tiefste Punkt des Hauses
		let top = Infinity; for (let i = 1; i < w.p.length; i += 2) if (w.p[i] > w.u + 0.4) top = Math.min(top, w.p[i]);
		const hoch = (isFinite(top) ? top : w.e) - w.u; if (hoch < 2.4) return;
		stuecke.push({ wi, w, hoch });
	});
	const fronten = [], map = new Map(), rest = stuecke.slice();
	while (rest.length) {
		const a = rest.shift(), n = a.w.n, r = a.w.r, o0 = a.w.o, grp = [a];
		for (let i = rest.length - 1; i >= 0; i--) { const q = rest[i].w; if (q.n[0] * n[0] + q.n[1] * n[1] > 0.994 && q.r[0] * r[0] + q.r[1] * r[1] > 0.994 && Math.abs((q.o[0] - o0[0]) * n[0] + (q.o[1] - o0[1]) * n[1]) < 0.45) { grp.push(rest[i]); rest.splice(i, 1); } }
		for (const g of grp) g.s = (g.w.o[0] - o0[0]) * r[0] + (g.w.o[1] - o0[1]) * r[1];
		grp.sort((x, y) => x.s - y.s);
		let kette = [grp[0]]; const ketten = [kette];
		for (let i = 1; i < grp.length; i++) { const vor = kette[kette.length - 1]; if (grp[i].s - (vor.s + vor.w.b) > 1.3) { kette = [grp[i]]; ketten.push(kette); } else kette.push(grp[i]); }
		for (const k of ketten) {
			const s0 = k[0].s, Lg = k[k.length - 1].s + k[k.length - 1].w.b - s0, hs = k.map(g => g.hoch).sort((x, y) => x - y);
			const f = { n, r, stuecke: k, s0, L: Lg, hoch: hs[Math.floor(hs.length / 2)], rolle: 'Q' }; fronten.push(f);
			k.forEach((g, i) => { g.f = f; g.sf = g.s - s0; g.erste = i === 0; g.letzte = i === k.length - 1; map.set(g.wi, g); });
		}
	}
	return { fronten, map };
}
// Felder: je Stück Raster mit etwa `bind` m, durchnummeriert über die ganze Front
function raster(f, bind) {
	let i = 0; f.felder = [];
	for (const g of f.stuecke) {
		const b = g.w.b, n = b < 1.8 ? 1 : Math.max(1, Math.round(b / bind)), fw = b / n; g.felder = [];
		for (let k = 0; k < n; k++) { const fd = { g, a: k * fw, b: (k + 1) * fw, i: i++, sf: g.sf + k * fw, k: 'zu', o: null, schmal: b < 1.8 }; g.felder.push(fd); f.felder.push(fd); }
	}
}
const TORFARBE = [0xd0d3d4, 0x8e9aa3, 0xb04a3a, 0x3d5f43, 0x2f4f74, 0xe9e7e0, 0xc9742b];

// Belegung eines Feldes: nur Freies
function belege(f, m, h, zf) {
	const Fd = f.felder.filter(fd => !fd.schmal), n = Fd.length, Lg = f.L, H = f.hoch, rolle = f.rolle, art = m.art;
	if (!n) return; // nur schmale Reststücke: bleibt geschlossen
	const setze = (fd, k, o) => { if (fd && fd.k === 'zu' && !fd.schmal) { fd.k = k; fd.o = o || {}; return true; } return false; };
	const innen = () => Fd.slice(n > 2 ? 1 : 0, n > 2 ? n - 1 : n).filter(fd => fd.k === 'zu');
	const verteile = (anz, liste = innen()) => { const r = []; for (let j = 0; j < anz && liste.length; j++) r.push(liste[Math.min(liste.length - 1, Math.floor((j + 0.5) * liste.length / anz))]); return r; };
	const nach = fd => Fd[Fd.indexOf(fd) + 1], vor = fd => Fd[Fd.indexOf(fd) - 1];
	const tf = m.torfarbe, band = m.band, lang = rolle === 'V' || rolle === 'H' || rolle === 'Q';
	let nr = 0;
	const torSet = (anz, o) => { for (const fd of verteile(anz)) { setze(fd, 'tor', { ...o, nr: o.nr ? ++nr : 0, farbe: o.farbe ?? tf }); } };
	const bandFelder = (modus) => { // 0 keins · 1 alle freien · 2 jedes zweite
		if (!band || !modus) return; let j = 0;
		for (const fd of innen()) { if (modus === 2 && j++ % 2) continue; setze(fd, 'band', { rand: 0.05, y0: band.h0, y1: Math.min(band.h1, H - 0.35), layer: L.alufenster, unit: 2.5, k: undefined }); }
	};
	const augen = (jede) => { let j = 0; for (const fd of innen()) { if (j++ % jede) continue; const w = fd.b - fd.a; setze(fd, 'fenster', { rand: Math.max(0.6, (w - 1.9) / 2), y0: 1.9, y1: Math.min(3.2, H - 0.8), layer: L.alufenster, unit: 1.9 }); } };
	switch (art) {
		case 'werk_neu': {
			if (rolle === 'K') { torSet(1, { b: Math.min(5.4, Lg - 3), h: Math.min(4.8, H - 1.0), art: z2(zf) ? 'roll' : 'sektional', glas: zf() < 0.3, nr: true }); const t = Fd.find(fd => fd.k === 'tor'); if (t) setze(nach(t) || vor(t), 'tuer', {}); if (H > 6) for (const fd of innen()) if (fd.b - fd.a > 3.5) setze(fd, 'fenster', { rand: 1, y0: Math.min(H - 2.2, 4.6), y1: H - 0.7, layer: L.alufenster, unit: 2.0 }); break; }
			const nT = rolle === 'V' ? klemme(Math.round(Lg / 34), 1, 5) : klemme(Math.round(Lg / 48), 0, 3);
			torSet(nT, { b: 4.2, h: Math.min(4.6, H - 1.0), art: zf() < 0.25 ? 'roll' : 'sektional', glas: zf() < 0.35, nr: rolle === 'V' });
			const tore = Fd.filter(fd => fd.k === 'tor'); tore.forEach((t, j) => { if (j === 0 || zf() < 0.4) setze(zf() < 0.5 ? nach(t) : vor(t), 'tuer', { dach: true }) || setze(nach(t) || vor(t), 'tuer', {}); });
			if (H >= 5.5 && band) bandFelder(rolle === 'V' || H >= 8 ? (m.bandModus ?? 1) : (m.bandModus === 1 ? 2 : 0)); // hohe Hallen: Fensterband auf allen Längsseiten, sonst bleibt eine leere Blechwand
			augen(rolle === 'V' ? 3 : 4);
			if (H >= 5.8) for (const fd of verteile(rolle === 'V' ? 1 : 2)) setze(fd, 'gitter', {});
			break;
		}
		case 'lager': {
			if (rolle === 'H') { for (const fd of innen()) if (fd.b - fd.a >= 3.6) setze(fd, 'tor', { b: 2.9, h: 3.1, art: 'rampe', farbe: tf, nr: true }); setze(Fd[0], 'tuer', {}); if (H > 7) for (const fd of verteile(2)) setze(fd, 'gitter', {}); }
			else if (rolle === 'K') { torSet(1, { b: 4.6, h: Math.min(4.6, H - 1.0), art: 'sektional', nr: false }); setze(Fd[0], 'tuer', {}); }
			else { const nb = klemme(Math.round(Lg / 14), 1, 3); for (let j = 0; j < nb; j++) setze(Fd[j], 'raster', {}); const e = Fd[Math.min(1, n - 1)]; if (e) { e.k = 'eingang'; e.o = {}; } torSet(klemme(Math.round(Lg / 45), 1, 3), { b: 4.2, h: Math.min(4.6, H - 1.0), art: 'sektional', nr: rolle === 'V' }); if (H >= 6) bandFelder(2); }
			break;
		}
		case 'markt': {
			if (rolle === 'V') {
				const nG = klemme(Math.round(Math.min(Lg * 0.75, 40) / (Lg / n)), 2, n - 1), start = m.eingangLinks ? 0 : n - nG; // Glasfront an einem Ende
				for (let j = 0; j < nG; j++) { const fd = Fd[klemme(start + j, 0, n - 1)]; fd.k = 'glas'; fd.o = { h1: Math.min(3.6, H - 0.7), rahmen: 0x4a4f54 }; }
				const eg = Fd[m.eingangLinks ? 0 : n - 1]; if (eg && n >= 3) { eg.k = 'eingang'; eg.o = {}; }
				const ra = Fd.filter(fd => fd.k === 'zu'); for (const fd of ra) if (zf() < 0.4 && H >= 5) setze(fd, 'gitter', {});
			} else if (rolle === 'H' || rolle === 'Q') { torSet(1, { b: 3.2, h: 3.4, art: 'rampe', farbe: 0xd0d3d4, nr: true }); const t = Fd.find(fd => fd.k === 'tor'); if (t) setze(nach(t) || vor(t), 'tuer', {}); for (const fd of verteile(1)) setze(fd, 'gitter', {}); }
			else setze(Fd[Math.floor(n / 2)], 'tuer', {});
			break;
		}
		case 'auto': {
			if (rolle === 'V') { const ng = klemme(n - 2, 1, n), s0 = Math.floor((n - ng) / 2); for (let j = 0; j < ng; j++) { const fd = Fd[s0 + j]; fd.k = 'glas'; fd.o = { h1: Math.min(3.4, H - 0.7), rahmen: 0x30353a }; } const mid = Fd[Math.floor(n / 2)]; if (mid && ng >= 2) { mid.k = 'eingang'; mid.o = {}; } }
			else { torSet(klemme(Math.round(Lg / 6.5), 1, 4), { b: 3.6, h: Math.min(3.6, H - 0.7), art: zf() < 0.4 ? 'roll' : 'sektional', glas: true }); setze(Fd[0], 'tuer', {}); }
			break;
		}
		case 'sport': {
			if (rolle === 'V' || rolle === 'H' || rolle === 'Q') {
				const y0 = Math.max(3.2, H - 2.6);
				for (const fd of innen()) setze(fd, 'band', { rand: 0.05, y0, y1: Math.min(y0 + 1.8, H - 0.35), layer: L.profilglas, unit: 1.04, vunits: 2, k: 3 });
				if (rolle === 'V') { const e = Fd[Math.min(n - 1, Math.max(0, Math.round(n / 3)))]; if (e) { e.k = 'eingang'; e.o = {}; } }
				for (const fd of Fd) if (fd.k === 'zu' && zf() < 0.5) fd.k = 'tuer', fd.o = { farbe: 0x3d5f43, dach: false };
			} else { torSet(1, { b: 4.5, h: 3.8, art: 'sektional', nr: false }); for (const fd of innen()) setze(fd, 'band', { rand: 0.2, y0: Math.max(3.2, H - 2.6), y1: H - 0.5, layer: L.profilglas, unit: 1.04, vunits: 2, k: 3 }); }
			break;
		}
		case 'land': {
			if (rolle === 'K') { torSet(1, { b: Math.min(5.4, Math.max(3.4, Lg - 3)), h: Math.min(4.4, H - 0.8), art: 'schieb', holz: m.aufbau.oben.l === L.holz, farbe: m.wand[1] }); }
			else { torSet(klemme(Math.round(Lg / 24), 1, 3), { b: 4.4, h: Math.min(4.2, H - 0.8), art: 'schieb', holz: m.aufbau.oben.l === L.holz, farbe: m.wand[1] }); setze(Fd.find(fd => fd.k === 'zu'), 'tuer', {}); if (m.luftband) for (const fd of innen()) setze(fd, 'gitter', { y: H - 1.4 }); }
			break;
		}
		case 'feuer': {
			if (rolle === 'V') { for (const fd of Fd) if (fd.b - fd.a >= 4.3) setze(fd, 'tor', { b: Math.min(3.9, fd.b - fd.a - 0.7), h: 3.8, art: 'sektional', glas: true, farbe: 0xe9e7e0 }); setze(Fd[Fd.length - 1], 'tuer', {}); }
			else { for (const fd of innen()) { if (zf() < 0.45) setze(fd, 'fenster', { rand: 0.8, y0: 1.6, y1: 3.0, layer: L.alufenster, unit: 1.6 }); } }
			break;
		}
		case 'gewaechs': for (const fd of Fd) { fd.k = 'glas'; fd.o = { h1: Math.max(2.4, H - 0.5), rahmen: 0xc4c7c8 }; } break;
		case 'buero': {
			for (const fd of Fd) fd.k = 'raster'; if (rolle === 'V') { const e = Fd[Math.floor(n / 2)]; if (e) { e.k = 'eingang'; e.o = {}; } }
			break;
		}
		case 'werk_alt': {
			if (rolle === 'K') { torSet(1, { b: Math.min(4.4, Lg - 3), h: Math.min(4.2, H - 1.0), art: 'schieb', farbe: 0x5b4a3a }); for (const fd of innen()) if (fd.b - fd.a > 3.2) { fd.k = 'pfeilerfeld'; fd.o = {}; } }
			else { const nT = rolle === 'V' ? klemme(Math.round(Lg / 40), 1, 3) : 0; torSet(nT, { b: 3.8, h: Math.min(4.0, H - 1.0), art: 'schieb', farbe: 0x5b4a3a }); for (const fd of innen()) { fd.k = 'pfeilerfeld'; fd.o = {}; } }
			for (const fd of Fd) if (fd.k === 'zu' && n > 2) { /* Eckfelder bleiben geschlossen, Klinkerpfeiler */ }
			break;
		}
	}
}
const z2 = zf => zf() < 0.3;
const hofVon = fd => fd.o?.hof || 0; // Höhe des Hofs vor einer Öffnung über der Wandunterkante

export class Hallen {
	constructor() { this.daten = new Map(); this.hand = new Map(); this.atlas = null; this.stoffS = null; this.st = null; this.mat = null; this.proxy = null; this.ohneSchild = new Set(); this.eigen = new Map(); }
	async lade() {
		for (const [pf, ziel] of [['daten/hallen.json', this.daten], ['daten/hallen_hand.json', this.hand]]) {
			try { const a = await fetch(pf); if (!a.ok) continue; const d = await a.json(); for (const [k, v] of Object.entries(d.h || {})) ziel.set(k, v); for (const k of d.ohne_schild || []) this.ohneSchild.add(k); } catch (e) { /* ohne Datei gibt es nur die Standardhallen */ }
		}
		try { // Wände, die ein Sonderbau schon selbst gestaltet (werkzeug/hallen_eigen.py, 01.01.2027): dort keine Tore, Pfeiler und Fenster des Hallen-Systems
			const a = await fetch('daten/orte/hallen_eigen.json'); if (a.ok) for (const [k, l] of Object.entries((await a.json()).h)) this.eigen.set(k, new Set(l));
		} catch (e) { /* ohne Datei bekommen alle Hallen die volle Ausstattung */ }
		try { // Geländehöhen jenseits der eigenen Kachel
			const a = await fetch('daten/orte/hallen_rand.json'); if (a.ok) {
				const d = await a.json(), k = new Map(); for (const [nr, l] of Object.entries(d.k)) { const m = new Map(); for (let i = 0, o = 0, h = 0; i < l.length; i += 2) m.set(o += l[i], h += l[i + 1]); k.set(nr, m); }
				this.rand = { schritt: d.schritt, n: d.n, k };
			}
		} catch (e) { /* ohne Datei gilt dort das grobe Raster */ }
	}
	// Geländehöhe vor einer Hallenwand, unabhängig davon, welche Kacheln schon da sind (31.12.2026): eigene bzw. geladene Kachel, sonst die Rasterpunkte aus daten/orte/hallen_rand.json
	// (werkzeug/hallen_rand.py), zuletzt das grobe Raster. Vorher galt für noch nicht gebaute Nachbarkacheln das 50-m-Raster: dieselbe Halle hatte mal Tore, mal keine.
	boden(welt, x, z) {
		const K = welt.K, i = Math.floor(x / K), j = Math.floor(z / K), t = welt.kacheln.get((i + 512) * 1024 + j + 512); if (t?.h) return welt.hoeheT(t, x, z);
		const r = this.rand?.k.get(i + ',' + j); if (r) {
			const s = this.rand.schritt, n = this.rand.n, fx = Math.min((x - i * K) / s, n - 1.001), fz = Math.min((z - j * K) / s, n - 1.001), a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, o = b * n + a;
			const p = r.get(o), q = r.get(o + 1), c = r.get(o + n), d = r.get(o + n + 1); if (p !== undefined && q !== undefined && c !== undefined && d !== undefined) return ((p * (1 - u) + q * u) * (1 - v) + (c * (1 - u) + d * u) * v) / 100;
		}
		return welt.hoehe(x, z);
	}
	eintrag(id) { return this.hand.get(id) || this.daten.get(id); }
	hat(id) { const e = this.eintrag(id); return !!e && e.art !== 'garage' && e.art !== 'scheune'; }
	// Klasse laut Datei: 'h' Halle · 'g' Garage · 's' Scheune (kleine Bauten, die der Kachelbau fälschlich als Halle führt) · null
	klasse(id) { const e = this.eintrag(id); return !e ? null : e.art === 'garage' ? 'g' : e.art === 'scheune' ? 's' : 'h'; }
	// Hallenstoff: Texturfeld (einmal), Material (geteilt); nacht = Uniform der Fensterlicht-Stärke aus welt_amt.js
	stoffe(Q, renderer, umgebung, nacht) {
		if (!this.st) { this.st = baueHallenStoffe(Q, renderer); this.mat = hallenMaterial(this.st, Q, umgebung, nacht); }
		return this.mat;
	}
	setzeStufe(haus) { /* Normalenbild an/aus: erst beim nächsten Kachelbau neu kompiliert */ if (this.mat) { this.mat.userData.normal = haus >= 1; } }
	neuerSammler() { return new HSammler(this.st); }
	// Material der Schilder (geteilt, ein Zeichenaufruf je Kachel mit Schildern)
	schildStoff() {
		if (!this.stoffS) { this.atlas = new SchildAtlas(); this.stoffS = new THREE.MeshStandardMaterial({ map: this.atlas.tex, vertexColors: true, roughness: 0.55, emissive: 0xffffff, emissiveMap: this.atlas.tex, emissiveIntensity: 0.28, side: THREE.DoubleSide }); this.stoffS.userData.geteilt = true; }
		return this.stoffS;
	}
	// Sicherungen: ein Fehler in einer Halle darf nie den Hausbau der Kachel abbrechen (dann zeichnet der Kachelbau die alte Blechwand)
	fehler(e, h, wo) { (this._f ||= new Set()); if (!this._f.has(h.id)) { this._f.add(h.id); console.warn('Halle ' + h.id + ' (' + wo + '):', e); } }
	merkmalSicher(h) { try { return this.merkmal(h); } catch (e) { this.fehler(e, h, 'merkmal'); h._hm = null; return null; } }
	wandS(C, h, w, m, wi) { try { this.wand(C, h, w, m, wi); } catch (e) { this.fehler(e, h, 'wand'); } }
	dachS(C, h, m) { try { this.dach(C, h, m); } catch (e) { this.fehler(e, h, 'dach'); } }
	dachFlS(C, h, fl, m, zh) { try { return this.dachFl(C, h, fl, m, zh); } catch (e) { this.fehler(e, h, 'dachfläche'); return false; } }
	zielWandS(C, h, w, wi, m) { try { return this.zielWand(C, h, w, wi, m); } catch (e) { this.fehler(e, h, 'zielwand'); return null; } }
	// Merkmale des Hauses (Handliste > hallen.json > Standard nach Art), einmal je Haus
	merkmal(h) {
		if (h._hm) return h._hm;
		const z = zufall(h.id + 'halle');
		let maxB = 0, minB = 1e9; for (const w of h.w) if (!w.ni) { maxB = Math.max(maxB, w.b); if (w.b > 2) minB = Math.min(minB, w.b); }
		const test = typeof window !== 'undefined' && window.__hallenTest?.[h.id] || {}; // Prüfhilfe: Testeinträge je Kennung (nur in Testläufen)
		const hand = { ...(this.hand.get(h.id) || {}), ...test }, e = { ...(this.daten.get(h.id) || {}), ...hand }; // Handliste ersetzt Feld für Feld
		const art = e.art && PAL[e.art] ? e.art : hallenArt(h);
		const hr = { maxB, minB: Math.min(minB, maxB), vn: [0, 1], vorn: hand.vorn || ((art === 'markt' || art === 'auto') && /^[NOSW]$/.test(e.schild?.seite) ? e.schild.seite : null) || e.vorn || null }, m = standard(art, h, z, hr);
		for (const k of Object.keys(e)) if (k !== 'art') m[k] = e[k];
		if (e.wand) m.wand = e.wand.map(f => typeof f === 'string' ? parseInt(f, 16) : f);
		if (typeof e.sockel === 'string') m.sockel = parseInt(e.sockel, 16);
		if (e.ziel) m.aufbau = this.aufbauVonZiel(e, m, h, z);
		if (hand.tore) m.handTore = hand.tore;
		m.hr = hr; m.art = art; m.z = zufall(h.id + 'halle2');
		if (this.ohneSchild.has(h.id)) m.schild = null; // Sonderbau in der Nähe trägt schon ein Schild
		m.torfarbe = (hand.tore && hand.tore[0]?.farbe != null) ? parseInt(String(hand.tore[0].farbe), 16) : wahl(zufall(h.id + 'tf'), TORFARBE);
		const zb = zufall(h.id + 'band');
		if (e.band && typeof e.band === 'object') m.band = { h0: e.band.h0, h1: e.band.h1, seiten: e.band.seiten || ['*'] };
		else if (['werk_neu', 'lager'].includes(art) && h.h >= 5.5) { const h1 = Math.min(h.h - 1.0, 7.4), h0 = Math.max(2.8, h1 - (zb() < 0.5 ? 1.3 : 2.0)); m.band = { h0, h1, seiten: ['*'] }; }
		m.bandModus = zb() < 0.55 ? 1 : 2; m.eingangLinks = zb() < 0.5; m.luftband = zb() < 0.65;
		this.dachWahl(h, m);
		this.plane(h, m);
		const eig = this.eigen.get(h.id); if (eig) { m.eigen = true; for (const [wi, g] of m._fr.map) if (eig.has(wi)) g.f.eigen = true; } // gilt für die ganze Front
		if (typeof window !== 'undefined' && window.__hdebug) (window.__hm ||= new Map()).set(h.id, m); // Prüfhilfe (Testläufe)
		return (h._hm = m);
	}
	aufbauVonZiel(e, m, h, z) { // Handliste: ziel "bretter" Trapezblech | "klinker" | "putz"
		const l = e.ziel === 'klinker' ? L.klinker : e.ziel === 'putz' ? L.putz : L.trapez, zone = e.zone || 0;
		return { oben: { l }, unten: zone > 0 && m.wand[0] !== m.wand[1] ? { l, h: zone } : null };
	}
	// Farbe der Wandfläche (obere Farbe) für das Haus
	wandFarbe(m) { return F(m.wand[1]); }
	// ---------- Dachdeckung ----------
	dachWahl(h, m) {
		const z = zufall(h.id + 'dach'), c = h.c, art = m.art, gross = h.a > 1500;
		const rot = c && c[0] > c[1] * 1.22 && c[0] > c[2] * 1.3;
		let flach = 0, steil = 0, tot = 0; for (const fl of h.d) { tot++; if (fl.n[1] > 0.985) flach++; }
		// Sheddach: mindestens drei steile Flächen mit gleicher Richtung
		const dirs = new Map(); for (const fl of h.d) if (fl.n[1] < 0.78 && fl.n[1] > 0.1) { const k = Math.round(Math.atan2(fl.n[0], fl.n[2]) * 2); dirs.set(k, (dirs.get(k) || 0) + 1); }
		m.shed = m.shed === false ? null : ([...dirs.values()].some(n => n >= 3) || m.shed === true) && dirs.size ? [...dirs.entries()].sort((a, b) => b[1] - a[1])[0][0] : null;
		let d = 'trapez';
		if (art === 'gewaechs') d = 'glas';
		else if (rot && !gross && ['land', 'werk_alt', 'feuer', 'buero', 'sport'].includes(art)) d = 'ziegel';
		else if (art === 'werk_alt') d = z() < 0.6 ? 'well' : z() < 0.5 ? 'bitumen' : 'trapez';
		else if (art === 'land') d = z() < 0.55 ? 'well' : 'trapez';
		else if (['markt', 'lager', 'werk_neu', 'auto', 'buero', 'sport'].includes(art)) d = z() < 0.62 ? 'trapez' : 'kies';
		if (m.deckung) d = m.deckung === 'folie' ? 'bitumen' : m.deckung;
		if (m.shed === true && m.shedAuto == null) m.shedAuto = m.shed; // Handliste erzwingt die Glasseite
		if (m.shed === false) m.shedKein = true;
		m.dachWahlName = d;
		m.dachFarbe = m.dachfarbe != null ? (v => ({ r: v >> 16 & 255, g: v >> 8 & 255, b: v & 255 }))(typeof m.dachfarbe === 'string' ? parseInt(m.dachfarbe, 16) : m.dachfarbe) : c ? { r: c[0], g: c[1], b: c[2] } : null;
	}
	// Roland: wird für jede Dachfläche aufgerufen; true = fertig (Ziegel: false, dann zeichnet der Kachelbau)
	dachFl(C, h, fl, m, zh) {
		const d = m.dachWahlName; if (d === 'ziegel') return false;
		const H = C.hw, eben = fl.n[1] > 0.985 || !!fl.bk, ny = fl.n[1], wl = Math.hypot(fl.n[0], fl.n[2]) || 1;
		let l, farbe, tx = 1, ty = 1;
		const shedFl = m.shed !== null && ny < 0.78 && ny > 0.1 && Math.round(Math.atan2(fl.n[0], fl.n[2]) * 2) === m.shed;
		const zufall2 = 0.97 + zh() * 0.06;
		const aus = (hex, k = 1) => F(hex).multiplyScalar(k * zufall2);
		const luft = m.dachFarbe ? new THREE.Color().setRGB(m.dachFarbe.r / 255, m.dachFarbe.g / 255, m.dachFarbe.b / 255, THREE.SRGBColorSpace) : null;
		if (shedFl) { l = m.shed_glas === 'stahl' || m.shed_glas !== 'profil' && (m.alt || m.art === 'werk_alt') ? L.stahlfenster : L.profilglas; farbe = H.tint(l, l === L.stahlfenster ? WEISS : aus(0xdfe6e6)); H.setze(l, 0, 1.5, 2.0); }
		else if (d === 'glas') { l = L.profilglas; farbe = H.tint(l, aus(0xd9e6e8)); }
		else if (eben) {
			l = d === 'kies' ? L.kies : d === 'bitumen' || d === 'trapez' || d === 'well' ? L.bitumen : L.kies;
			if (fl.bk) l = L.kies;
			const ziel = luft ? luft.clone().multiplyScalar(0.55) : F(l === L.kies ? 0x6d6a65 : 0x3a3a3c); farbe = H.tint(l, ziel.multiplyScalar(zufall2));
		} else {
			l = d === 'well' ? L.well : L.trapez;
			const ziel = luft ? luft.clone().multiplyScalar(d === 'well' ? 1.0 : 0.88) : F(d === 'well' ? 0x8a8a86 : 0x8d949a); farbe = H.tint(l, ziel.multiplyScalar(zufall2));
		}
		const mehr = shedFl ? [1.5, 2.0] : null;
		// Richtung der Rippen: bei geneigten Dächern fließen die Rippen mit dem Gefälle (uv der Dachfläche), bei flachen mit der langen Hausachse
		const basis = H.n; H.setze(l, 0, mehr ? mehr[0] : PER[l][0], mehr ? mehr[1] : PER[l][1]);
		const ax = m.hr.achse || (m.hr.achse = (() => { let b = null; for (const w of h.w) if (!w.ni && (!b || w.b > b.b)) b = w; return b ? [b.r[0], b.r[1]] : [1, 0]; })());
		for (let i = 0, j = 0; i < fl.p.length; i += 3, j += 2) {
			const x = fl.p[i], y = fl.p[i + 1] - C.h0, zz = fl.p[i + 2];
			let um, vm; if (eben) { um = x * ax[0] + zz * ax[1]; vm = -x * ax[1] + zz * ax[0]; } else { um = fl.uv[j]; vm = fl.uv[j + 1]; }
			H.ecke(x, y, zz, fl.n[0], fl.n[1], fl.n[2], um, vm, farbe, 99);
		}
		for (let i = 0; i < fl.t.length; i += 3) H.dreieck(basis + fl.t[i], basis + fl.t[i + 1], basis + fl.t[i + 2]);
		return true;
	}

	// ---------- Planung der Fronten ----------
	plane(h, m) {
		const fr = bauFronten(h); m._fr = fr;
		const gew = f => f.L * Math.max(3, Math.min(f.hoch, 12)), maxL = Math.max(1, ...fr.fronten.map(f => f.L)), maxG = Math.max(1, ...fr.fronten.map(gew));
		let vn = null; const v = m.hr.vorn; if (v) vn = v === 'N' ? [0, -1] : v === 'S' ? [0, 1] : v === 'O' ? [1, 0] : [-1, 0];
		if (!vn) { const lf = fr.fronten.reduce((a, f) => !a || gew(f) > gew(a) ? f : a, null); vn = lf ? [lf.n[0], lf.n[1]] : [0, 1]; }
		m.hr.vn = vn; m.hr.maxB = maxL;
		for (const f of fr.fronten) {
			const dot = f.n[0] * vn[0] + f.n[1] * vn[1], ratio = Math.max(gew(f) / maxG, f.L / maxL * 0.9);
			f.rolle = ratio >= 0.5 ? (dot > 0.6 ? 'V' : dot < -0.6 ? 'H' : 'Q') : 'K'; f.vorn = dot;
		}
		if ((m.art === 'markt' || m.art === 'auto') && !fr.fronten.some(f => f.rolle === 'V')) { // Laden mit Eingang an der kurzen Seite: sie ist trotzdem die Schauseite (Glas, Vordach, Schild)
			const klar = fr.fronten.filter(f => f.L >= 6 && f.vorn > 0.7), e = (klar.length ? klar : fr.fronten).reduce((a, f) => !a || f.L * f.vorn > a.L * a.vorn ? f : a, null); if (e) e.rolle = 'V';
		}
		for (const f of fr.fronten) {
			const art = m.art, bind = art === 'lager' && f.rolle === 'H' ? 4.2 : art === 'feuer' && f.rolle === 'V' ? 5.2 : art === 'buero' ? 4.2 : art === 'werk_alt' ? 4.8 : art === 'gewaechs' ? 3.0 : 5.5;
			raster(f, bind);
		}
		// Belegung je Front, stabil je Haus
		fr.fronten.forEach((f, fi) => belege(f, m, h, zufall(h.id + 'front' + fi)));
		if (m.handTore) this.handUeberschreiben(fr, m, h);
		if (m.glas && !m.glasHandFertig) this.handGlas(fr, m);
		if (m.abschnitte) this.handAbschnitte(fr, m);
		hang(fr, h);
		m._sc = this.schildPlatz(fr, m);
	}
	// Wandstück für das Markenschild: Seite laut Handliste (V/H/K/L oder N/O/S/W), verglaste Stücke zuerst, dann das längste
	schildPlatz(fr, m) {
		if (!m.schild) return -1; const s = m.schild.seite || 'V', komp = f => Math.abs(f.n[0]) >= Math.abs(f.n[1]) ? (f.n[0] > 0 ? 'O' : 'W') : (f.n[1] > 0 ? 'S' : 'N');
		let platz = -1, best = 0;
		for (const [wi, g] of fr.map) {
			const da = s === '*' || s === g.f.rolle || s === komp(g.f) || (s === 'L' && g.f.rolle !== 'K'); if (!da && g.f.rolle !== 'V' || g.w.b < 4 && best) continue;
			const p = g.w.b + (g.felder.some(fd => fd.k === 'eingang' || fd.k === 'glas') ? 1000 : 0) + (da && g.w.b >= 4 ? 5000 : 0); if (p > best) { best = p; platz = wi; }
		}
		return platz;
	}
	// Handliste: Abschnitte einer Front mit eigener Fassade (Bürokopfbau, Anbau); u0/u1 von links (von außen gesehen)
	handAbschnitte(fr, m) {
		const komp = f => Math.abs(f.n[0]) >= Math.abs(f.n[1]) ? (f.n[0] > 0 ? 'O' : 'W') : (f.n[1] > 0 ? 'S' : 'N');
		for (const a of m.abschnitte) for (const f of fr.fronten) {
			if (!(a.s === '*' ? f.rolle !== 'K' : a.s === 'L' ? f.rolle !== 'K' : a.s === 'K' ? f.rolle === 'K' : a.s === f.rolle || a.s === komp(f))) continue;
			const w0 = f.stuecke[0].w, sg = w0.r[0] * w0.n[1] - w0.r[1] * w0.n[0] >= 0 ? 1 : -1, s0 = sg > 0 ? a.u0 : f.L - a.u1, s1 = sg > 0 ? a.u1 : f.L - a.u0; // r zeigt bei sg > 0 nach rechts (von außen gesehen), sonst nach links
			for (const fd of f.felder) {
				const c = fd.sf + (fd.b - fd.a) / 2; if (c < s0 || c > s1 || fd.schmal) continue;
				if (a.raster) { fd.k = 'raster'; fd.o = {}; } else if (a.glas) { fd.k = 'glas'; fd.o = { h1: a.glas.h1 || 3.4, rahmen: 0x4a4f54 }; }
			}
			for (const g of f.stuecke) { const ua = Math.max(0, s0 - g.sf), ub = Math.min(g.w.b, s1 - g.sf); if (ub - ua > 0.5) (g.abschn ||= []).push({ a, ua, ub }); }
		}
	}
	// Handliste: Tore je Seite (V/H/K/L/N/O/S/W) ersetzen die automatischen
	handUeberschreiben(fr, m, h) {
		const komp = f => Math.abs(f.n[0]) >= Math.abs(f.n[1]) ? (f.n[0] > 0 ? 'O' : 'W') : (f.n[1] > 0 ? 'S' : 'N');
		const trifft = (f, s) => s === '*' ? f.rolle !== 'K' : s === 'L' ? f.rolle !== 'K' : s === 'K' ? f.rolle === 'K' : s === f.rolle || s === komp(f);
		const gesaeubert = new Set();
		for (const t of m.handTore) for (const f of fr.fronten) {
			if (!trifft(f, t.s)) continue;
			if (!gesaeubert.has(f)) { gesaeubert.add(f); for (const fd of f.felder) if (fd.k === 'tor' || fd.k === 'tuer') { fd.k = 'zu'; fd.o = null; } }
			const frei = f.felder.filter(fd => fd.k === 'zu' && !fd.schmal && fd.b - fd.a >= Math.min(t.b + 0.5, 3.2)), n = Math.min(t.n || 1, frei.length);
			for (let j = 0; j < n; j++) { const fd = frei[Math.min(frei.length - 1, Math.floor((j + 0.5) * frei.length / n))]; if (fd.k !== 'zu') continue; fd.k = 'tor'; fd.o = { b: t.b, h: t.h, art: t.art === 'roll' ? 'roll' : t.art || 'sektional', farbe: t.farbe != null ? (typeof t.farbe === 'string' ? parseInt(t.farbe, 16) : t.farbe) : m.torfarbe, nr: t.nr ? j + 1 : 0, glas: false }; }
		}
	}
	handGlas(fr, m) {
		const g = m.glas, komp = f => Math.abs(f.n[0]) >= Math.abs(f.n[1]) ? (f.n[0] > 0 ? 'O' : 'W') : (f.n[1] > 0 ? 'S' : 'N');
		for (const f of fr.fronten) {
			if (!(g.s === '*' ? f.rolle !== 'K' : g.s === 'L' ? f.rolle !== 'K' : g.s === 'K' ? f.rolle === 'K' : g.s === f.rolle || g.s === komp(f))) continue;
			const Fd = f.felder.filter(fd => !fd.schmal), n = Fd.length, ng = Math.max(1, Math.round(n * (g.anteil || 0.7))), s0 = Math.floor((n - ng) / 2);
			for (const fd of f.felder) if (fd.k === 'glas' || fd.k === 'eingang' || fd.k === 'band') { fd.k = 'zu'; fd.o = null; }
			for (let j = 0; j < ng; j++) { const fd = Fd[s0 + j]; if (fd && fd.k === 'zu') { fd.k = 'glas'; fd.o = { h1: g.h1 || 3.5, rahmen: 0x4a4f54 }; } }
		}
	}
	// Wand des Hauses für den Kachelbau: Stoffziel mit Frontversatz (damit das Muster über Wandstücke hinweg weiterläuft)
	zielWand(C, h, w, wi, m) {
		const p = this.proxy ||= new WandZiel(); const g = m._fr.map.get(wi);
		p.H = C.hw; p.l = m.aufbau.oben.l; p.off = g ? g.sf : 0; p.hoch = g ? g.hoch : w.e - w.u; return p;
	}

	// ---------- eine Wand ----------
	// C = { putz, fein, hw, h0, schilder, atlas, HS, hausHell, zl, once:Set }
	wand(C, h, w, m, wi) {
		const g = m._fr.map.get(wi); if (!g) return;
		if (g.f.eigen) return; // Fassade des Sonderbaus
		const f = g.f, rolle = f.rolle, b = w.b, hoch = g.hoch, rx = w.r[0], rz = w.r[1], nx = w.n[0], nz = w.n[1];
		const c = { H: C.hw, fein: C.fein, putz: C.putz, C, ox: w.o[0], oz: w.o[1], rx, rz, nx, nz, y0: w.u - C.h0, b, hoch, sg: rx * nz - rz * nx >= 0 ? 1 : -1, sf: g.sf, HS: C.HS, z: m.z, lk: () => C.zl() < C.hausHell ? 1 + Math.floor(C.zl() * 4) : 0, m };
		const A = m.aufbau, H = C.hw, sh = Math.min(m.sockelh || 0, hoch * 0.4), tz = (l, hex) => H.tint(l, F(hex));
		const akz = m.akz, lo = A.oben.l;
		// 1) Sockel und Farbwechsel
		if (m.sockel != null && sh > 0.1) Q(c, L.beton, 0, b, -1.5, sh, 0.03, tz(L.beton, m.sockel), { v0: 0 });
		const zone = A.unten ? Math.min(A.unten.h, hoch - 0.6) : (m.wand[0] !== m.wand[1] ? Math.min(m.zone > 0 ? m.zone : sh + 0.9, hoch - 0.6) : 0);
		if (zone > sh + 0.3) Q(c, A.unten ? A.unten.l : lo, 0, b, sh, zone, 0.02, tz(A.unten ? A.unten.l : lo, m.wand[0]));
		
		// 2) Farbwechsel als Gestaltung: Streifen oben, abgesetzte Ecke, Torfeld
		if (m.streifen && rolle === 'V') Q(c, lo === L.klinker ? L.sandwich : lo, 0, b, hoch - 1.45, hoch - 0.3, 0.035, tz(lo === L.klinker ? L.sandwich : lo, m.schild ? parseInt(m.schild.farbe, 16) : akz));
		if (m.eckakz && rolle !== 'K') for (const fd of g.felder) if ((g.erste && fd === g.felder[0]) || (g.letzte && fd === g.felder[g.felder.length - 1])) Q(c, lo, fd.a, fd.b, sh, hoch - 0.5, 0.04, tz(lo, akz));
		if (m.torakz) for (const fd of g.felder) if (fd.k === 'tor') Q(c, lo, fd.a, fd.b, 0, hoch - 0.5, 0.04, tz(lo, akz)); // farbiges Torfeld hinter dem Tor
		// 2b) Abschnitte mit eigener Fassade aus der Handliste
		for (const { a, ua, ub } of g.abschn || []) { const l2 = a.ziel === 'klinker' ? L.klinker : a.ziel === 'putz' ? L.putz : a.ziel === 'bretter' ? L.trapez : lo, wf = a.wand || m.wand, ph = parseInt(String(wf[1]), 16); Q(c, l2, ua, ub, sh, hoch - 0.3, 0.04, tz(l2, Number.isNaN(ph) ? wf[1] : ph)); }
		// 3) Pfeilervorlagen (Werkhalle alt): an jedem Feldrand
		if (m.pfeiler && rolle !== 'Q') {
			const pl = lo === L.putz || lo === L.klinker ? lo : L.beton, pf = tz(pl, new THREE.Color(F(m.wand[0])).multiplyScalar(1.1).getHex());
			const us = new Set(); for (const fd of g.felder) { us.add(+fd.a.toFixed(2)); us.add(+fd.b.toFixed(2)); }
			for (const u of us) { if (u < 0.2 && !g.erste || u > b - 0.2 && !g.letzte) continue; const uu = klemme(u, 0.3, b - 0.3); pfeiler(c, uu, 0.55, hoch - 0.3, 0.2, pf, pl); }
			Q(c, L.beton, 0, b, hoch - 0.35, hoch, 0.26, tz(L.beton, 0x8a847a)); // Gesims
		} else {
			// Traufband (Attika/Blechkante) oben
			if (hoch > 4 && m.art !== 'gewaechs') { const ta = m.attika; Q(c, L.sandwich, 0, b, hoch - (ta?.h || 0.5), hoch, 0.07, tz(L.sandwich, ta?.farbe != null ? (typeof ta.farbe === 'string' ? parseInt(ta.farbe, 16) : ta.farbe) : m.eckakz || m.streifen ? akz : 0xa9aeb0)); } // Attika/Blende (Handliste: attika {farbe, h})
		}
		// 3b) Paneelstöße: senkrechte Fugen an den Binderfeldern, bei hohen Wänden ein waagerechter Stoß (Blech/Sandwich)
		if ((lo === L.trapez || lo === L.sandwich) && m.art !== 'gewaechs') {
			const fg = tz(L.sandwich, 0x80868a);
			for (const fd of g.felder) if (fd.a > 0.4 && fd.a < b - 0.4 && !g.felder.some(q => (q.k === 'tor' || q.k === 'glas' || q.k === 'eingang') && fd.a > q.a - 0.05 && fd.a < q.b + 0.05)) Q(c, L.sandwich, fd.a - 0.02, fd.a + 0.02, sh + 0.05, hoch - 0.55, 0.045, fg);
			if (hoch >= 7.5) { const ys = Math.round(hoch * 0.55 * 2) / 2; Q(c, L.sandwich, 0, b, ys, ys + 0.07, 0.045, fg); }
		}
		// 3c) Hallennummer am Kopf der Vorderfront
		if (rolle === 'V' && !m.eigen && ['werk_neu', 'werk_alt', 'lager'].includes(m.art) && !C.once.has(h.id + 'hn') && b > 8 && C.atlas) {
			const zr = zufallS(h.id + 'hnr'); if (zr() < 0.75) {
				C.once.add(h.id + 'hn'); const num = 1 + Math.floor(zr() * 14), tf = g.felder.find(q => q.k === 'tor') || g.felder[Math.min(1, g.felder.length - 1)], um = (tf.a + tf.b) / 2, yy = klemme((tf.k === 'tor' && tf.o?.h ? tf.o.h : 3.2) + 0.9 + hofVon(tf), 2.6, hoch - 0.9);
				const torOben = tf.k === 'tor' ? hofVon(tf) + Math.min(tf.o?.h || 4, hoch - hofVon(tf) - 0.45) + 0.2 : 0; // niedrige Halle: kein Platz über dem Tor, dann ohne Nummer
				if (yy > torOben) plakette(c, 'HALLE ' + num, m.art === 'werk_alt' ? '3d3a36' : 'f2f2ee', um, yy, 1.9, 0.55, 0.1);
			}
		}
		// 3d) Handliste: farbige Stützen an der Fassade und Schilder entlang der Front (Ladenzeilen)
		const komp = Math.abs(nx) >= Math.abs(nz) ? (nx > 0 ? 'O' : 'W') : (nz > 0 ? 'S' : 'N'), seiteOk = s2 => !s2 || s2 === '*' || s2 === rolle || s2 === komp || (s2 === 'L' && rolle !== 'K'), nachR = c.sg > 0; // Frontkoordinate läuft nach rechts (sonst nach links)
		const frontU = pos => (nachR ? pos : 1 - pos) * f.L - g.sf; // Position 0…1 (von links, von außen gesehen) → u im Stück
		if (m.stuetzen && seiteOk(m.stuetzen.s)) { const n = m.stuetzen.n || Math.round(f.L / 6), sb = m.stuetzen.b || 0.9, sf2 = F(typeof m.stuetzen.farbe === 'string' ? parseInt(m.stuetzen.farbe, 16) : m.stuetzen.farbe ?? 0xc0201f); for (let k = 0; k < n; k++) { const u = frontU((k + 0.5) / n); if (u > sb && u < b - sb && !g.felder.some(q => (q.k === 'tor' || q.k === 'eingang') && u > q.a - 0.3 && u < q.b + 0.3)) kasten(c, u, 0, sb, hoch - 0.3, 0.3, sf2); } }
		const yWand = Math.max(0, ...g.felder.map(hofVon)); // Hof vor diesem Wandstück
		if (m.schilder && C.schilder && C.atlas) for (const sc2 of m.schilder) {
			if (!seiteOk(sc2.seite || 'V')) continue; const u = frontU(sc2.pos ?? 0.5); if (u < 0.8 || u > b - 0.8) continue;
			const key = h.id + 'sl' + sc2.text + (sc2.pos ?? 0.5); if (C.once.has(key)) continue; C.once.add(key);
			const zl = C.atlas.zelle(String(sc2.text).toUpperCase().slice(0, 14), String(sc2.farbe ?? '444444').replace('0x', '')), sw2 = Math.min(b - 0.4, 1.2 + sc2.text.length * 0.5), sh2 = Math.min(1.1, sw2 * 0.28), ys = klemme((sc2.h ?? 3) + yWand, 2.2, hoch - sh2 - 0.2), a2 = C.schilder.n, sgn2 = c.sg > 0 ? -1 : 1;
			for (const [uu, yy, tu, tv] of [[u + sgn2 * sw2 / 2, ys, zl.u0, zl.v0], [u - sgn2 * sw2 / 2, ys, zl.u1, zl.v0], [u - sgn2 * sw2 / 2, ys + sh2, zl.u1, zl.v1], [u + sgn2 * sw2 / 2, ys + sh2, zl.u0, zl.v1]]) { const P = Pt(c, uu, yy, 0.2); C.schilder.ecke(P[0], P[1], P[2], nx, 0, nz, tu, tv, WEISS); }
			C.schilder.viereck(a2, a2 + 1, a2 + 2, a2 + 3); kasten(c, u, ys - 0.05, sw2 + 0.12, sh2 + 0.1, 0.2, F(DUNKEL), { vorn: false });
		}
		// 4) Eckprofile an den Enden der Front
		if (C.HS >= 1 && m.art !== 'gewaechs') { const ef = F(0x8d9193); if (g.erste) kasten(c, 0.07, 0, 0.14, hoch - 0.1, 0.07, ef); if (g.letzte) kasten(c, b - 0.07, 0, 0.14, hoch - 0.1, 0.07, ef); }
		// 5) Fallrohre im Raster (jeder zweite Binder)
		if (C.HS >= 1 && rolle !== 'K' && m.art !== 'gewaechs' && hoch > 3.5) { const fr0 = F(0x8d9193); for (const fd of g.felder) if (fd.i % 2 === 0 && fd.a > 0.4 && fd.a < b - 0.4 && g.felder.every(q => !(q.k === 'tor' || q.k === 'glas' || q.k === 'eingang') || fd.a < q.a - 0.1 || fd.a > q.b + 0.1)) kasten(c, fd.a, 0, 0.1, hoch - 0.45, 0.1, fr0); }
		// 6) Felder
		felderZeichnen(c, g, m);
		// 7) Vordach über Glas/Eingang bzw. Rampentoren (einmal je Stück)
		let vorY = null; // Höhe des Vordachs auf diesem Stück (das Markenschild weicht aus)
		if (m.vordach) {
			const v = m.vordach, arten = m.art === 'lager' ? ['tor'] : ['glas', 'eingang'];
			const komp = Math.abs(nx) >= Math.abs(nz) ? (nx > 0 ? 'O' : 'W') : (nz > 0 ? 'S' : 'N'), fs = g.felder.filter(fd => arten.includes(fd.k) && (v.s === '*' || v.s === rolle || v.s === komp));
			if (fs.length) {
				const ua = Math.min(...fs.map(q => q.a)) - 0.3, ub = Math.max(...fs.map(q => q.b)) + 0.3, vb = ub - ua, um = (ua + ub) / 2, yHof = Math.max(...fs.map(hofVon)), yFuss = Math.min(0, ...fs.map(hofVon)) - 0.1, yy = Math.min(v.h + yHof, hoch - 0.35), fcol = F(v.farbe), nst = Math.max(2, Math.round(vb / 6));
				quader(C.putz, Pt(c, um, yy, 0), [rx, rz], [nx, nz], vb, 0.25, v.tiefe, fcol, {}); vorY = yy;
				for (let i = 0; i <= nst; i++) { const u = ua + 0.25 + i * (vb - 0.5) / nst; quader(c.fein, Pt(c, u, yFuss, v.tiefe - 0.25), [rx, rz], [nx, nz], 0.16, yy - yFuss, 0.16, F(STAHL), { unten: false }); }
			}
		}
		// 8) Markenschild, Wagenhaus, Steigleiter
		const sc = m.schild, egs = g.felder.filter(fd => fd.k === 'eingang' || fd.k === 'glas');
		if (sc && C.schilder && !C.once.has(h.id + 'sc') && wi === m._sc) {
			C.once.add(h.id + 'sc'); const zl = C.atlas.zelle(sc.text, sc.farbe || '444444'); let sw = Math.min(b * 0.7, 1.4 + sc.text.length * 0.55), shh = Math.min(1.2, sw * 0.28), dv = 0.2;
			const um = egs.length ? klemme((egs[0].a + egs[egs.length - 1].b) / 2, sw / 2 + 0.3, b - sw / 2 - 0.3) : Math.min(b - sw / 2 - 0.3, Math.max(sw / 2 + 0.3, b * 0.3)); let ys = Math.min(sc.h ? sc.h + Math.max(0, ...egs.map(hofVon)) : hoch - 1.5, hoch - shh - 0.3);
			if (vorY != null && ys + shh > vorY - 0.05) { // Vordach vor dem Schild: so hoch, dass man es aus 12 m Abstand über die Vordachkante sieht, sonst vorn auf die Kante
				const frueh = vorY + 0.3 + Math.max(0, vorY - 1.45 - Math.max(0, ...egs.map(hofVon))) * m.vordach.tiefe / 12, frei = hoch - 0.1 - frueh;
				if (ys < frueh) { if (frei >= 0.6) { shh = Math.min(shh, frei); sw = Math.min(sw, shh * 5.5); ys = frueh; } else { dv = m.vordach.tiefe + 0.12; ys = vorY + 0.125 - shh * 0.35; } }
			}
			const a = C.schilder.n; const sgn = c.sg > 0 ? -1 : 1; for (const [u, y, tu, tv] of [[um + sgn * sw / 2, ys, zl.u0, zl.v0], [um - sgn * sw / 2, ys, zl.u1, zl.v0], [um - sgn * sw / 2, ys + shh, zl.u1, zl.v1], [um + sgn * sw / 2, ys + shh, zl.u0, zl.v1]]) { const P = Pt(c, u, y, dv); C.schilder.ecke(P[0], P[1], P[2], nx, 0, nz, tu, tv, WEISS); }
			C.schilder.viereck(a, a + 1, a + 2, a + 3); if (dv < 0.3) kasten(c, um, ys - 0.05, sw + 0.12, shh + 0.1, 0.2, F(DUNKEL), { vorn: false }); else quader(c.fein, Pt(c, um, ys - 0.05, m.vordach.tiefe), [rx, rz], [nx, nz], sw + 0.12, shh + 0.1, 0.11, F(DUNKEL), { vorn: false });
		}
		if (m.wagen && rolle === 'V' && !C.once.has(h.id + 'wg')) {
			const e = g.felder.find(fd => fd.k === 'eingang'); if (e) {
				C.once.add(h.id + 'wg'); const yh = hofVon(e), u = klemme(m.eingangLinks ? e.b + 2.5 : e.a - 2.5, 1.6, b - 1.6), f2 = F(STAHL);
				for (const [du, dd] of [[-1.3, 0.3], [1.3, 0.3], [-1.3, 2.4], [1.3, 2.4]]) kasten(c, u + du, yh, 0.07, 1.9, 0.07, f2);
				quader(C.putz, Pt(c, u, yh + 1.9, 0.1), [rx, rz], [nx, nz], 3.0, 0.1, 2.5, F(0x7f8a91), {});
				for (const dd of [0.3, 2.4]) quader(c.fein, Pt(c, u, yh + 0.4, dd), [rx, rz], [nx, nz], 2.6, 0.9, 0.04, F(0xb9c0c4), { unten: false, oben: false });
			}
		}
		if (rolle === 'H' && hoch > 5 && C.HS >= 1 && (m.art === 'lager' || m.art === 'werk_neu') && !C.once.has(h.id + 'leiter') && b > 8) { // Steigleiter mit Rückenschutz aufs Dach
			C.once.add(h.id + 'leiter'); const u = b - 1.4; kasten(c, u, 0.0, 0.5, hoch + 0.9, 0.08, F(0x6d747a), {}); for (let y = 0.3; y < hoch + 0.8; y += 0.3) kasten(c, u, y, 0.4, 0.03, 0.14, F(0x8d9193), {});
		}
		// Hof: ein Palettenstapel an einer geschlossenen Stelle der Rückseite (nur wo sich nichts davor befindet)
		if (C.HS >= 1 && (rolle === 'H' || rolle === 'K') && ['lager', 'werk_neu', 'markt', 'land'].includes(m.art) && !C.once.has(h.id + 'pal' + wi) && b > 10) {
			const zz = zufallStueck(h.id + 'pal' + wi); if (zz() < 0.45) {
				C.once.add(h.id + 'pal' + wi); const fd = g.felder.find(q => q.k === 'zu' && q.b - q.a > 4.2 && !g.felder.some(r => r.k === 'tor' && Math.abs((r.a + r.b) / 2 - (q.a + q.b) / 2) < 7));
				if (fd) { const um = (fd.a + fd.b) / 2, n = 2 + Math.floor(zz() * 3); for (let i = 0; i < n; i++) { const u = um - n * 0.65 + i * 1.3, hh = 0.9 + Math.floor(zz() * 3) * 0.55; quader(c.fein, Pt(c, u, fd.dy || 0, 0.5), [rx, rz], [nx, nz], 1.2, hh, 0.8, F(wahl(zz, [0xb08a52, 0xa07a46, 0x7a8087, 0xd0d0cc])), { unten: false }); } }
			}
		}
	}

	// ---------- Dachaufbauten auf dem größten Flachdach ----------
	dach(C, h, m) {
		zubehoer(C, h, m);
		const roofs = h.d.filter(fl => !fl.bk && fl.n[1] > 0.5).map(fl => { let a = 0; const p = fl.p, n = p.length / 3; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a += p[i * 3] * p[j * 3 + 2] - p[j * 3] * p[i * 3 + 2]; } return [Math.abs(a) / 2, fl]; }).sort((x, y) => y[0] - x[0]).map(x => x[1]);
		const pvSpec = m.pv || (m.dach?.includes('pv') ? { anteil: 0.5, anordnung: 'block' } : null);
		if (pvSpec && roofs.length) pvDach(C, h, m, pvSpec, pvSpec.pitched ? roofs : roofs.filter(fl => fl.n[1] > 0.985 || fl.n[2] > -0.3));
		if (!m.dach?.length) return;
		let best = null, ba = 0;
		for (const fl of h.d) {
			if (fl.n[1] < 0.985) continue; let a = 0; const p = fl.p, n = p.length / 3;
			for (let i = 0; i < n; i++) { const j = (i + 1) % n; a += p[i * 3] * p[j * 3 + 2] - p[j * 3] * p[i * 3 + 2]; }
			a = Math.abs(a) / 2; if (a > ba) { ba = a; best = fl; }
		}
		if (!best || ba < 60) return;
		const p = best.p, n = p.length / 3, y = p[1] - C.h0, z = m.z, ring = []; for (let i = 0; i < n; i++) ring.push([p[i * 3], p[i * 3 + 2]]);
		const drin = (x, zz, rand) => { let in_ = false; for (let i = 0, j = n - 1; i < n; j = i++) { const [ax, az] = ring[i], [bx, bz] = ring[j]; if ((az > zz) !== (bz > zz) && x < (bx - ax) * (zz - az) / (bz - az) + ax) in_ = !in_; const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (zz - az) * dz) / l2)); if (Math.hypot(x - ax - dx * t, zz - az - dz * t) < rand) return false; } return in_; };
		let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, zz] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, zz); z1 = Math.max(z1, zz); }
		const punkt = (rand) => { for (let k = 0; k < 40; k++) { const x = x0 + z() * (x1 - x0), zz = z0 + z() * (z1 - z0); if (drin(x, zz, rand)) return [x, zz]; } return null; };
		const mass = Math.min(1, ba / 600) * (C.HS >= 1 ? 1 : 0.5), S = C.putz, grau = F(0xa5a8a8), U = [1, 0], N = [0, 1];
		const kasten2 = (x, zz, bw, hh, dd, f) => quader(S, [x, y, zz - dd / 2], U, N, bw, hh, dd, f, { unten: false });
		if (m.schlote) { const sl = m.schlote, fz = F(typeof sl.farbe === 'string' ? parseInt(sl.farbe, 16) : sl.farbe ?? 0xa0603f); for (let i = 0; i < (sl.n || 1); i++) { const q = punkt(3); if (q) { kasten2(q[0], q[1], 1.4, (sl.h || 20) * 0.9, 1.4, fz); kasten2(q[0], q[1], 1.1, sl.h || 20, 1.1, fz); kasten2(q[0], q[1], 1.6, 0.3, 1.6, F(0x4a4c4e)); } } }
		for (const art of m.dach) {
			if (art === 'lichtband') for (let i = 0, k = Math.round(2 + 3 * mass); i < k; i++) { const q = punkt(2.5); if (q) { const l = 5 + z() * 9; kasten2(q[0], q[1], l, 0.4, 1.3, F(0xa9c3cf)); kasten2(q[0], q[1], l + 0.2, 0.08, 1.5, F(0xdadcdc)); } }
			else if (art === 'luefter') for (let i = 0, k = Math.round(2 + 6 * mass); i < k; i++) { const q = punkt(1.5); if (q) { kasten2(q[0], q[1], 0.7, 0.9, 0.7, grau); kasten2(q[0], q[1], 1.0, 0.1, 1.0, F(0x7a8084)); } }
			else if (art === 'klima') for (let i = 0, k = Math.round(1 + 3 * mass); i < k; i++) { const q = punkt(2); if (q) kasten2(q[0], q[1], 2.4, 1.2, 1.3, F(wahl(z, [0xcfd2d3, 0xb7bcbf, 0x9aa0a4]))); }
			else if (art === 'kuppeln') for (let i = 0, k = Math.round(3 + 7 * mass); i < k; i++) { const q = punkt(2); if (q) { kasten2(q[0], q[1], 1.8, 0.2, 1.8, F(0xe0e2e2)); kasten2(q[0], q[1], 1.5, 0.45, 1.5, F(0x9fb6c2)); } }
			else if (art === 'schlot') { const q = punkt(2); if (q) { kasten2(q[0], q[1], 0.6, 5.5, 0.6, F(0x8d8a84)); kasten2(q[0], q[1], 0.85, 0.15, 0.85, F(0x4a4c4e)); } }
		}
	}
}
const zufallStueck = zufall;

// Ziel für die Grundfläche der Wand im Kachelbau: gibt dem Hallenstoff Koordinaten im Wandmaß mit Frontversatz (welt_amt.js nimmt dafür 2,5 m je uv-Einheit an)
class WandZiel {
	get n() { return this.H.n; }
	ecke(x, y, z, nx, ny, nz, tu, tv, f, hh = 99) { const H = this.H; H.setze(this.l, 0, PER[this.l][0], PER[this.l][1]); return H.ecke(x, y, z, nx, ny, nz, tu * 2.5 + this.off, tv * 2.5, H.tint(this.l, f), hh); }
	dreieck(a, b, c) { this.H.dreieck(a, b, c); }
	viereck(a, b, c, d) { this.H.viereck(a, b, c, d); }
}
