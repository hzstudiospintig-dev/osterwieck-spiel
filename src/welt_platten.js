// Plattenbauten und große Mietsblöcke (31.12.2026): erkennbar als solche, Block für Block anders.
// Daten: daten/platten.json (werkzeug/platten_merkmale.py: Erkennung aus Funktion, Höhe, Länge, Tiefe, Flachdach, Reihung; Eingangs- und Balkonseite aus Wegen und Luftbild)
//        daten/platten_hand.json (von Hand nach Street View: Sanierung "t" u/s, Streifen, Balken …; hat Vorrang)
// Einhängen in src/welt_amt.js (Suche `PL.` / `platten`): lade(), stoffe(), wandMass(), wand() in der Wandschleife der Häuser (ersetzt dort das Zufallsraster), Stufen über boden().
// Was gezeichnet wird:
//  · unsanierte Blöcke: Plattenfugen (Raster Geschosshöhe × Achsmaß 3,0/3,6 m, Fensterachsen genau in der Plattenmitte) statt Wolkenputz;
//    sanierte: glatter Putz/Wärmedämmung in hellen Tönen, farbige Treppenhausstreifen, dunkle Sockelzone
//  · je Treppenhausachse (alle 12–18 m): Haustür mit Vordach, Klingeltableau, Briefkästen, Stufen/Rampe (begehbar), Hausnummer, Außenleuchte; Treppenhausfenster versetzt
//  · Balkon-/Loggienseite: vorgestellte Balkone oder Loggien, Brüstung je Block anders (Blech, Welle, Glas, Gitter, Beton), sparsam Sonnenschirm, Blumenkasten, Satellitenschüssel
//  · Dach: Entlüfter, Treppenhausaustritte, Antennen, Aufzugshaus; Hof: Spielplatz und Container-Platz nur dort, wo OSM sie zeigt
// Fenster werden nie von Fuge, Balkon oder Streifen zerschnitten: Fugen liegen zwischen den Fensterachsen und auf den Geschosslinien, Streifen hinter den Fenstern.
// Kosten: 1 Balkon = 5–9 Quader; ein Block mit 60 Balkonen ≈ 300–500 Vierecke im vorhandenen Kachelgitter; nur eine feste Zahl zusätzlicher Zeichenaufrufe (Fugenstoff, Dämmstoff je Kachel).
import * as THREE from 'three';
import { quader } from './gebaeude_detail.js';
import { richteWandSchmutz } from './gebaeude_material.js';

const streu = (s, n) => { let h = 2166136261 ^ n; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; };
const farbe = hex => new THREE.Color(typeof hex === 'string' ? parseInt(hex, 16) : hex);
const wahl = (u, liste) => liste[Math.min(liste.length - 1, Math.floor(u * liste.length))];
const gewichtet = (u, liste) => { let c = 0; for (const [w, p] of liste) { c += p; if (u <= c) return w; } return liste[liste.length - 1][0]; };

// Töne nach den angesehenen Blöcken (Wernigerode: Ernst-Pörner-, Minslebener, Karl-Marx-, Kopernikusstraße, Feldstraße)
const SAN_TON = ['e8e4d8', 'ddd8c8', 'e6dfc9', 'd8dcd6', 'e9e2d2', 'dfe3dd', 'efe6cf', 'ddd2bd', 'e3ddd0'];
const UNSAN_TON = ['cfcac0', 'c8c4ba', 'd2cdc0', 'bfbbb2', 'c9c2b0', 'd6d2c8'];
const STREIFEN = ['d98a3a', '2f9a58', 'b5503c', '4f7fa8', 'd8b84a', '8a4a6a', '5a8f7a', 'c8723a'];
const BRUEST = [['blech', 0.3], ['beton', 0.2], ['welle', 0.18], ['glas', 0.14], ['gitter', 0.18]];
const BR_TON = ['bdb9b0', '8a4a3a', 'c9803a', 'd8c04a', '6f8fa8', 'a9c4a4', 'd0a058', 'b5503c', '8a6a48', '7c8c96'];
const PLATTE = farbe('c9c6bd'), HANDLAUF = farbe('8d8a84'), BETON = farbe('b4b1a9'), DUNKEL = farbe('3d3c3a'), TUER = farbe('5a4a3a');

/** Ziffern in Sieben-Segment-Form: Bits a (oben) b c d e f g (Mitte), a=1 */
const SEG = [0b0111111, 0b0000110, 0b1011011, 0b1001111, 0b1100110, 0b1101101, 0b1111101, 0b0000111, 0b1111111, 0b1101111];

export class Platten {
	constructor() { this.d = null; this.hand = null; this.stufen = new Map(); this.nr = new Map(); this.zaehl = { bloecke: 0, balkone: 0, eingaenge: 0 }; }
	async lade() {
		if (/[?&]platten=aus/.test(location.search)) return; // Testschalter ?platten=aus: Plattenbauten wie vorher (Kostenvergleich)
		for (const [pf, feld] of [['daten/platten.json', 'd'], ['daten/platten_hand.json', 'hand']]) {
			try { const r = await fetch(pf); if (r.ok) this[feld] = await r.json(); } catch (e) { /* ohne Datei: keine Plattenbauten, Spiel läuft wie bisher */ }
		}
		if (this.d && this.hand) for (const k in this.hand) if (this.d[k] && !k.startsWith('_')) Object.assign(this.d[k], this.hand[k]);
	}
	/** Eintrag des Hauses (mit Reihenstil) oder null */
	hole(id) {
		const e = this.d?.[id]; if (!e || !e.v) return null;
		if (!e._s) { // Stil je Reihe, fest aus der Kennung der Reihe
			const r = e.r || id;
			const u = n => streu(r, n);
			e._s = {
				san: e.t ? e.t === 's' : u(1) < 0.86,
				bTyp: e.bt || (u(2) < 0.4 ? 'B' : u(2) < 0.75 ? 'L' : 'M'),
				bruest: e.br || gewichtet(u(3), BRUEST),
				ton: e.ton || null,
				streifen: e.st === 0 ? null : e.st || (u(4) < 0.6 ? wahl(u(5), STREIFEN) : null), streifen2: wahl(u(8), STREIFEN),
				tiefe: wahl(u(6), [1.2, 1.2, 1.4]),
			};
		}
		return e;
	}
	/** Wandfarbe (Hex) ohne Street-View-Farbe: ruhig, nach Sanierungsstand */
	ton(e, h) { const s = e._s; return s.ton || wahl(streu(e.r || h.id, 7), s.san ? SAN_TON : UNSAN_TON); }
	/** Texturmaß einer Wand: ganze Plattenreihe 4 Achsen breit, 2 Geschosse hoch */
	wandMass(e, breit, stockH) { const n = Math.max(1, Math.round(breit / e.a)); return { mass: 4 * breit / n, massY: 2 * stockH }; }
	achsen(e, breit) { return Math.max(1, Math.round(breit / e.a)); }

	// ---------- Oberflächen ----------
	stoffe(S, R, hoch) {
		const sk = hoch >= 2 ? 2 : 1, mal = (zeichne, normalH) => {
			const c = document.createElement('canvas'); c.width = 512 * sk; c.height = 256 * sk; const x = c.getContext('2d'); x.scale(sk, sk); zeichne(x, 512, 256, false);
			const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = R.capabilities.getMaxAnisotropy(); t.userData.geteilt = true;
			return t;
		};
		const grau = g => { g = Math.max(0, Math.min(255, g | 0)); return `rgb(${g},${g},${g})`; };
		const korn = (x, w, h, st, z) => { for (let i = 0; i < w * h / 6; i++) { const g = z() > 0.5 ? 255 : 60; x.fillStyle = `rgba(${g},${g},${g},${0.02 + z() * st})`; x.fillRect(z() * w, z() * h, 1.4, 1.4); } };
		const zuf = n => { let h = 1779033703 ^ n; return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
		// Betonplatten 4 × 2 mit dunklen Fugen und Regenspuren darunter
		const fugenbild = (x, w, h, H) => {
			const z = zuf(11), pw = w / 4, ph = h / 2;
			x.fillStyle = H ? grau(150) : '#f0eee7'; x.fillRect(0, 0, w, h);
			for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) { // jede Platte einen Hauch anders
				const t = (z() - 0.5) * 0.07; x.fillStyle = H ? grau(150 + t * 200) : (t > 0 ? `rgba(255,255,250,${t * 2})` : `rgba(80,74,64,${-t * 1.6})`); x.fillRect(k * pw, r * ph, pw, ph);
			}
			for (let k = 0; k < 14; k++) { // Wasserspuren unter den Fugen
				const px = (Math.floor(z() * 4)) * pw + (z() < 0.5 ? 2 : -2), py = Math.floor(z() * 2) * ph + 3, l = 20 + z() * 70, g = x.createLinearGradient(0, py, 0, py + l);
				if (!H) { g.addColorStop(0, 'rgba(70,64,52,0.20)'); g.addColorStop(1, 'rgba(70,64,52,0)'); x.fillStyle = g; x.fillRect(px - 2.5 - z() * 3, py, 5 + z() * 6, l); }
			}
			x.fillStyle = H ? grau(40) : 'rgba(104,100,92,0.95)'; // Fugen: waagerecht auf der Geschosslinie, senkrecht zwischen den Achsen; 3 Bildpunkte = rund 6 cm
			for (let r = 0; r < 2; r++) x.fillRect(0, r * ph - 1.5, w, 3);
			for (let k = 0; k < 4; k++) x.fillRect(k * pw - 1.5, 0, 3, h);
			x.fillStyle = H ? grau(210) : 'rgba(255,255,252,0.35)'; for (let r = 0; r < 2; r++) x.fillRect(0, r * ph + 1.5, w, 1); // Lichtkante unter der Fuge
			if (!H) korn(x, w, h, 0.08, z);
		};
		const glattbild = (x, w, h, H) => {
			const z = zuf(12); x.fillStyle = H ? grau(140) : '#f6f5f0'; x.fillRect(0, 0, w, h);
			if (!H) { for (let i = 0; i < 9; i++) { const g = x.createRadialGradient(z() * w, z() * h, 0, z() * w, z() * h, 60 + z() * 80); g.addColorStop(0, `rgba(120,112,96,${0.02 + z() * 0.03})`); g.addColorStop(1, 'rgba(120,112,96,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); } korn(x, w, h, 0.07, z); }
			else for (let i = 0; i < 2200; i++) { x.fillStyle = grau(110 + z() * 60); x.fillRect(z() * w, z() * h, 1.6, 1.6); }
		};
		const wand = (tex, extra = {}) => { const m = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.93, ...extra }); m.userData.geteilt = true; return m; };
		S.platte = wand(mal(fugenbild)); S.wdvs = wand(mal(glattbild), { roughness: 0.88 });
		richteWandSchmutz(S.platte); richteWandSchmutz(S.wdvs);
		S.platte.name = 'platte'; S.wdvs.name = 'wdvs';
		this.hoch = hoch;
		// Normalenbild der Fugen (ab Stufe mittel)
		const hc = document.createElement('canvas'); hc.width = 512; hc.height = 256; const hx = hc.getContext('2d'); fugenbild(hx, 512, 256, true);
		this.fugenH = hc;
		this.normal(S, hoch);
	}
	normal(S, HS) {
		if (!S.platte) return;
		const an = HS >= 1;
		if (an && !this.fugenN) {
			const w = 512, h = 256, src = this.fugenH.getContext('2d').getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
			for (let i = 0; i < w * h; i++) g[i] = src[i * 4] / 255;
			const c = document.createElement('canvas'); c.width = w; c.height = h; const x2 = c.getContext('2d'), bild = x2.createImageData(w, h), d = bild.data;
			for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
				const xl = (x + w - 1) % w, xr = (x + 1) % w, yo = ((y + h - 1) % h) * w, yu = ((y + 1) % h) * w, y0 = y * w;
				const dx = (g[y0 + xr] - g[y0 + xl]) * 1.8, dy = (g[yu + x] - g[yo + x]) * 1.8, l = 1 / Math.hypot(dx, dy, 1), o = (y0 + x) * 4;
				d[o] = (-dx * l * 0.5 + 0.5) * 255; d[o + 1] = (dy * l * 0.5 + 0.5) * 255; d[o + 2] = (l * 0.5 + 0.5) * 255; d[o + 3] = 255;
			}
			x2.putImageData(bild, 0, 0);
			const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData.geteilt = true; this.fugenN = t;
		}
		if ((S.platte.normalMap !== null) !== an) { S.platte.normalMap = an ? this.fugenN : null; S.platte.normalScale.set(1, 1); S.platte.needsUpdate = true; }
	}

	// ---------- begehbare Eingangsstufen ----------
	/** Stufenhöhe an (x, z) oder null: g = Boden der Welt { y, b } */
	stufeBei(x, z, g) {
		const l = this.stufen.get(Math.floor(x / 8) + ',' + Math.floor(z / 8)); if (!l) return null;
		for (const s of l) {
			const dx = x - s.x, dz = z - s.z, a = dx * s.ux + dz * s.uz, d = dx * s.nx + dz * s.nz;
			if (Math.abs(a) > s.b / 2 || d < 0 || d > 1.8) continue;
			const hoch = d < 1.2 ? 0.45 : d < 1.5 ? 0.30 : 0.15, y = s.y0 + hoch;
			if (g.y < y - 0.01) return { y, b: g.b };
		}
		return null;
	}
	merke(nr, s) {
		for (const k of [Math.floor(s.x / 8) + ',' + Math.floor(s.z / 8), Math.floor((s.x + s.nx * 2) / 8) + ',' + Math.floor((s.z + s.nz * 2) / 8)]) { if (!this.stufen.has(k)) this.stufen.set(k, []); const l = this.stufen.get(k); if (!l.includes(s)) l.push(s); }
		if (!this.nr.has(nr)) this.nr.set(nr, []); this.nr.get(nr).push(s);
	}
	vergiss(nr) {
		const l = this.nr.get(nr); if (!l) return; this.nr.delete(nr); const weg = new Set(l);
		for (const [k, v] of this.stufen) { const rest = v.filter(s => !weg.has(s)); if (rest.length) this.stufen.set(k, rest); else this.stufen.delete(k); }
	}

	// ---------- Wände ----------
	/** Zeichnet Fenster, Eingänge, Balkone, Streifen einer Wand des Plattenbaus. Liefert true, wenn die Wand fertig ist (Aufrufer: continue). c: siehe welt_amt.js */
	wand(c) {
		const { h, e, ox, oz, rx, rz, nx, nz, breit, hoch, stock, stockH, y0, HS, feld, det, aufWand, wi, putz } = c;
		const s = e._s, art = nx * e.b[0] + nz * e.b[1] > 0.8 ? 'B' : nx * e.v[0] + nz * e.v[1] > 0.8 ? 'V' : 'G';
		const plaetze = this.achsen(e, breit), platzB = breit / plaetze, id = e.r || h.id;
		const bodenHoch = c.bodenWand;
		if (!bodenHoch && art !== 'G') return false;
		const Pt = (u, y, dn = 0) => [ox + rx * u + nx * dn, y0 + y, oz + rz * u + nz * dn];
		const U = [rx, rz], N = [nx, nz];
		// Sockelzone: dunkler Streifen über die ganze Wand, bei unsanierten schmaler
		if (bodenHoch && HS >= 1 && breit > 2) quader(det, Pt(breit / 2, 0.02, 0), U, N, breit, s.san ? 0.95 : 0.75, 0.035, s.san ? farbe('8c8780') : farbe('7a756c'), { unten: false, oben: true, links: false, rechts: false });
		const tr = new Set(), nt = Math.max(1, Math.round(breit / 15));
		if (art !== 'G' && breit >= 9) for (let k = 0; k < nt; k++) tr.add(Math.min(plaetze - 1, Math.floor((k + 0.5) * plaetze / nt)));
		// Farbstreifen (saniert): über die ganze Höhe an jeder Treppenhausachse, im selben Gitter wie die Wand (gleiche Textur, Fugen laufen durch), 2 cm vor der Wand, hinter den Fenstern
		const sf = h.feld ? h.feld : s.streifen ? [['treppe', streu(h.id, 51) < 0.22 ? s.streifen2 : s.streifen]] : null; // einzelne Teile einer Reihe mit zweiter Farbe
		const streifen = (u0, u1, hex) => {
			const f = farbe(hex), q = (u, y) => c.ziel.ecke(ox + rx * u + nx * 0.03, y0 + y, oz + rz * u + nz * 0.03, nx, 0, nz, u / c.mass, y / c.massY, f, y), yo = hoch - 0.35;
			c.ziel.viereck(q(u1, 0.9), q(u0, 0.9), q(u0, yo), q(u1, yo));
		};
		if (sf && bodenHoch) for (const [a, hex] of sf) {
			if (a === 'treppe' && art !== 'G') for (const k of tr) streifen((k + 0.5) * platzB - platzB * 0.46, (k + 0.5) * platzB + platzB * 0.46, hex);
			else if (a === 'giebel' && art === 'G' && breit < 16 && hoch > 6) streifen(breit * 0.15, breit * 0.85, hex);
		}
		if (art === 'G') return true; // Giebel: geschlossene Platten, nur Streifen
		// Fensterreihen: Achsmaß e.a; Fensterbreite 1,2 (Achse 3,0) bzw. 1,5 (3,6), Brüstung 0,9
		const fb = Math.min(platzB * 0.5, e.a > 3.3 ? 1.5 : 1.2), fh = Math.min(1.35, stockH - 1.3), bal = art === 'B' ? this.balkonSpalten(e, h, platzB, plaetze, tr) : null;
		const bW = Math.min(platzB * (s.bTyp === 'L' ? 0.98 : 1.12), 3.4);
		for (let st = 0; st < stock; st++) for (let k = 0; k < plaetze; k++) {
			const m = (k + 0.5) * platzB, y = st * stockH;
			if (tr.has(k)) {
				if (art === 'V' && st === 0) continue;                                      // Haustür (unten)
				const v = (st % 2 ? 0.28 : -0.28);                                        // Treppenhausfenster: je Geschoss seitlich und in der Höhe versetzt
				feld(m + v, y + (st % 2 ? 1.25 : 0.95), 0.9, 1.25, 0, 0);
				continue;
			}
			if (bal && st > 0 && bal.has(k)) { feld(m, y + 0.06, Math.min(1.5, platzB - 0.5), Math.min(2.1, stockH - 0.35), 0, 0); continue; }   // Balkontür
			feld(m, y + 0.95, fb, fh, 0, 0);
		}
		if (art === 'V') for (const k of tr) this.eingang(c, e, s, (k + 0.5) * platzB, platzB, id, k);
		if (bal) this.balkone(c, e, s, bal, platzB, bW, id);
		if (art === 'V') this.dach(c, e, s, tr, platzB, plaetze);
		return true;
	}
	balkonSpalten(e, h, platzB, plaetze, tr) {
		const r = new Set(), frei = []; for (let k = 0; k < plaetze; k++) if (!tr.has(k)) frei.push(k);
		const a = streu(h.id, 2) < 0.5 ? 0 : 1; // Muster je Haus: jede zweite freie Achse, mindestens zwei Balkone je Geschoss
		frei.forEach((k, i) => { if ((i + a) % 2 === 0) r.add(k); });
		if (r.size < 2 && frei.length >= 2) { r.add(frei[0]); r.add(frei[frei.length - 1]); }
		return r;
	}
	/** Haustür mit Vordach, Klingeltableau, Briefkästen, Stufen, Hausnummer, Leuchte */
	eingang(c, e, s, u, platzB, id, k) {
		const { ox, oz, rx, rz, nx, nz, y0, HS, feld, det, oeff, h0 } = c;
		const Pt = (uu, y, dn = 0) => [ox + rx * uu + nx * dn, y0 + y, oz + rz * uu + nz * dn], U = [rx, rz], N = [nx, nz];
		this.zaehl.eingaenge++;
		// Fußhöhe des Eingangs: Gelände vor der Tür (Hang), nicht der tiefste Punkt der Wand; Türschwelle 45 cm darüber, drei Stufen von je 15 cm
		const gx = ox + rx * u + nx * 1.0, gz = oz + rz * u + nz * 1.0, yb = c.hoehe ? Math.max(-0.3, Math.min(2.5, c.hoehe(gx, gz) - y0)) : 0, yT = yb + 0.45;
		feld(u, yT, Math.min(1.25, platzB - 0.9), 2.05, 0, 1);
		// Podest und zwei Stufen (Kollision: stufeBei), Rampenkante seitlich
		const sb = Math.min(2.6, platzB - 0.3);
		quader(det, Pt(u, yb - 0.6, 0), U, N, sb, 1.05, 1.2, BETON, { unten: false, hinten: false });
		quader(det, Pt(u, yb - 0.6, 1.2), U, N, sb, 0.9, 0.3, BETON, { unten: false, hinten: false });
		quader(det, Pt(u, yb - 0.6, 1.5), U, N, sb, 0.75, 0.3, BETON, { unten: false, hinten: false });
		this.merke(c.knr, { x: ox + rx * u, z: oz + rz * u, ux: rx, uz: rz, nx, nz, b: sb, y0: y0 + yb });
		// Vordach (Betonplatte, auskragend) und Außenleuchte darunter
		quader(det, Pt(u, yT + 2.3, 0), U, N, sb - 0.1, 0.13, 1.5, farbe('b9b6ae'), { unten: true });
		if (HS >= 1) {
			quader(det, Pt(u - (sb - 0.1) / 2 + 0.04, yT + 2.25, 0.05), U, N, 0.05, 0.06, 1.4, HANDLAUF, { unten: false });                    // Dachrinne an der Stirn (dünn)
			// Klingeltableau neben der Tür (links), Briefkastenreihe (rechts)
			const tb = Math.min(1.25, platzB - 0.9) / 2 + 0.3;
			quader(det, Pt(u - tb - 0.12, yT + 1.0, 0.0), U, N, 0.3, 0.62, 0.06, DUNKEL, { unten: false });
			for (let q = 0; q < 6; q++) quader(det, Pt(u - tb - 0.12 + (q % 2 ? 0.06 : -0.06), yT + 1.1 + Math.floor(q / 2) * 0.17, 0.06), U, N, 0.1, 0.08, 0.012, farbe('d8d4c8'), { oben: false, unten: false, links: false, rechts: false });
			quader(det, Pt(u + tb + 0.45, yT + 0.95, 0.0), U, N, 0.8, 0.45, 0.14, farbe(wahl(streu(id, 12), ['9aa0a6', 'c9a43a', '6f7378'])), { unten: false });
			for (let q = 0; q < 4; q++) quader(det, Pt(u + tb + 0.45 + (q - 1.5) * 0.19, yT + 1.0, 0.14), U, N, 0.015, 0.34, 0.01, DUNKEL, { oben: false, unten: false, links: false, rechts: false });
			// Hausnummer über der Tür (Sieben-Segment-Ziffern auf weißem Schild)
			const nr = 1 + Math.floor(streu(id, 13) * 40) * 2 + (k % 2), txt = String(nr), zw = 0.16;
			const sw = txt.length * zw + 0.1;
			const nu = u + tb + 0.45, ny = yT + 1.55;
			quader(det, Pt(nu, ny, 0.0), U, N, sw, 0.3, 0.025, farbe('e8e6e0'), { unten: false });
			for (let i = 0; i < txt.length; i++) {
				const m = SEG[+txt[i]], cx = nu + (i - (txt.length - 1) / 2) * zw, hs = 0.11, bs = 0.025;
				const bar = (dx, y, w, hh) => quader(det, Pt(cx + dx, ny + y, 0.025), U, N, w, hh, 0.006, DUNKEL, { oben: false, unten: false, links: false, rechts: false });
				if (m & 1) bar(0, 0.255, hs * 0.85, bs); if (m & 2) bar(hs * 0.5, 0.18, bs, hs * 0.9); if (m & 4) bar(hs * 0.5, 0.075, bs, hs * 0.9); if (m & 8) bar(0, 0.03, hs * 0.85, bs);
				if (m & 16) bar(-hs * 0.5, 0.075, bs, hs * 0.9); if (m & 32) bar(-hs * 0.5, 0.18, bs, hs * 0.9); if (m & 64) bar(0, 0.142, hs * 0.85, bs);
			}
		}
		// Außenleuchte: kleines Leuchtfenster (Nachtlicht der Öffnungen) unter dem Vordach, Gehäuse davor
		const lam = Pt(u, yT + 2.12, 0.07);
		quader(det, [lam[0], lam[1] - 0.02, lam[2]], U, N, 0.2, 0.2, 0.05, HANDLAUF, { unten: false });
		const q = (uu, y, tu, tv) => oeff.ecke(ox + rx * uu + nx * 0.125, y0 + y, oz + rz * uu + nz * 0.125, nx, 0, nz, tu, tv, { r: 1, g: 1, b: 1 });
		oeff.viereck(q(u + 0.07, yT + 2.1, 2.002, 0.504), q(u - 0.07, yT + 2.1, 2.248, 0.504), q(u - 0.07, yT + 2.26, 2.248, 0.996), q(u + 0.07, yT + 2.26, 2.002, 0.996));
	}
	/** Balkone/Loggien dieser Wand; Brüstung je Block, Zubehör sparsam */
	balkone(c, e, s, spalten, platzB, bW, id) {
		const { ox, oz, rx, rz, nx, nz, y0, stock, stockH, HS, det, h } = c;
		const U = [rx, rz], N = [nx, nz], tiefe = s.tiefe, loggia = k => s.bTyp === 'L' || (s.bTyp === 'M' && streu(id + k, 21) < 0.5);
		let hex = typeof h.bal === 'string' && h.bal.length === 6 ? h.bal : wahl(streu(id, 22), BR_TON);
		const br = farbe(hex), glas = farbe('a9bdbb');
		for (const k of spalten) {
			const L = loggia(k), u = (k + 0.5) * platzB;
			for (let st = 1; st < stock; st++) {
				const y = st * stockH, P = [ox + rx * u, y0 + y, oz + rz * u];
				this.zaehl.balkone++;
				quader(det, [P[0], P[1] - 0.16, P[2]], U, N, bW, 0.16, tiefe, PLATTE, { unten: true });                             // Bodenplatte (liegt auf der Wand: keine Lücke)
				const front = [P[0] + nx * (tiefe - 0.05), P[1], P[2] + nz * (tiefe - 0.05)], seite = v => [P[0] + rx * v * (bW / 2 - 0.05), P[1], P[2] + rz * v * (bW / 2 - 0.05)];
				const hoeheS = L ? stockH - 0.2 : 0.95;
				for (const v of [-1, 1]) quader(det, seite(v), U, N, 0.1, hoeheS, tiefe - 0.05, L ? farbe('d8d4c8') : br);                // Seitenwangen (Loggia: bis zur Decke)
				if (L) {
					quader(det, [P[0] + nx * 0.015, P[1], P[2] + nz * 0.015], U, N, bW - 0.2, hoeheS, 0.012, farbe('55524d'), { unten: false, oben: false, links: false, rechts: false }); // dunkle Rückwand
					if (st === stock - 1) quader(det, [P[0], P[1] + hoeheS, P[2]], U, N, bW, 0.12, tiefe, PLATTE, { unten: true });          // Decke der obersten Loggia
				}
				const bt = s.bruest, b = bW - 0.2;
				if (bt === 'blech' || bt === 'beton' || HS < 2 && bt !== 'glas') quader(det, front, U, N, b + 0.1, 0.95, bt === 'beton' ? 0.1 : 0.05, bt === 'beton' ? BETON : br, { unten: true, hinten: true });
				else if (bt === 'welle') { const n = 6; for (let q = 0; q < n; q++) quader(det, [front[0] + rx * (q - (n - 1) / 2) * (b / n), front[1], front[2] + rz * (q - (n - 1) / 2) * (b / n)], U, N, b / n, 0.95, q % 2 ? 0.05 : 0.1, br, { unten: false, hinten: false }); }
				else if (bt === 'glas') { quader(det, front, U, N, b, 0.9, 0.03, glas, { unten: false, hinten: false }); quader(det, [front[0], front[1] + 0.9, front[2]], U, N, b + 0.1, 0.06, 0.07, HANDLAUF, { unten: false }); }
				else { // Gitter: Handlauf, Fußleiste, senkrechte Stäbe
					quader(det, [front[0], front[1] + 0.92, front[2]], U, N, b + 0.1, 0.05, 0.06, br, { unten: false }); quader(det, front, U, N, b + 0.1, 0.12, 0.05, br, { unten: false });
					for (let q = 0; q < 7; q++) quader(det, [front[0] + rx * (q - 3) * (b / 6), front[1], front[2] + rz * (q - 3) * (b / 6)], U, N, 0.03, 0.92, 0.03, br, { oben: false, unten: false });
				}
				if (HS >= 2 && bt !== 'gitter') quader(det, [front[0], front[1] + 0.95, front[2]], U, N, b + 0.12, 0.04, 0.09, HANDLAUF, { unten: false });   // Handlauf
				if (HS >= 2) { // Zubehör, selten: je Balkon höchstens eines
					const r = streu(id + k + ':' + st, 31), pf = (xx, yy, zz) => [xx, yy, zz];
					if (r < 0.07) { // Sonnenschirm
						const m = [P[0] + nx * tiefe * 0.55, P[1], P[2] + nz * tiefe * 0.55], uc = farbe(wahl(streu(id + k + st, 32), ['c9402a', 'd8c04a', '3f6a9a', 'e8e4d8']));
						quader(det, m, U, N, 0.04, 1.9, 0.04, HANDLAUF, { oben: false, unten: false }); quader(det, [m[0], m[1] + 1.88, m[2]], U, N, 1.5, 0.07, 1.5, uc, { unten: true });
					} else if (r < 0.2 && bt !== 'glas') { // Blumenkasten
						quader(det, [front[0] + nx * 0.07, front[1] + 0.62, front[2] + nz * 0.07], U, N, b * 0.8, 0.2, 0.2, farbe('6a4a33'), { unten: false }); quader(det, [front[0] + nx * 0.07, front[1] + 0.82, front[2] + nz * 0.07], U, N, b * 0.78, 0.16, 0.17, farbe(wahl(streu(id + k + st, 33), ['4f7a3a', '6a8f3a', '7a3a4a'])), { unten: false });
					} else if (r < 0.3) { // Satellitenschüssel
						quader(det, [front[0] + nx * 0.1, front[1] + 0.5, front[2] + nz * 0.1], U, N, 0.6, 0.6, 0.12, farbe('b9bcbd'), { unten: false });
					}
				}
			}
		}
	}
	/** Dachaufbauten (nur Flachdach): Entlüfter, Treppenhausaustritte, Antenne, Aufzugshaus; wird von der Eingangswand aus gezeichnet */
	dach(c, e, s, tr, platzB, plaetze) {
		const { ox, oz, rx, rz, nx, nz, breit, y0, HS, det, h, h0 } = c;
		if (HS < 1 && streu(h.id, 41) < 0.5) return;
		let yR = null; for (const fl of h.d) if (fl.n[1] > 0.985 && !fl.bk) { yR = fl.p[1] - h0; break; }
		if (yR === null) return;
		let tief = 0; for (const ring of h.f) for (let i = 0; i < ring.length; i += 2) tief = Math.max(tief, -((ring[i] - ox) * nx + (ring[i + 1] - oz) * nz));
		if (tief < 5) return;
		const U = [rx, rz], N = [nx, nz], P = (u, d) => [ox + rx * u - nx * d, yR + 0.02, oz + rz * u - nz * d], id = e.r || h.id, grau = farbe('8d9094'), dunkel = farbe('55585b');
		const kast = (p, dy, w, hh, d, f, o) => quader(det, [p[0] - nx * d / 2, p[1] + dy, p[2] - nz * d / 2], U, N, w, hh, d, f, o);
		const ne = Math.max(2, Math.round(breit / 4.5));
		for (let k = 0; k < ne; k++) { // Entlüfter in der Mittellinie
			const u = (k + 0.5) * breit / ne + (streu(h.id + k, 42) - 0.5) * 0.8, d = tief * (0.45 + streu(h.id + k, 43) * 0.15);
			kast(P(u, d), 0, 0.38, 0.75, 0.38, grau, { unten: false }); kast(P(u, d), 0.75, 0.55, 0.07, 0.55, dunkel, { unten: true });
		}
		for (const k of tr) { // Treppenhausaustritt
			const u = (k + 0.5) * platzB; kast(P(u, tief * 0.5), 0, 1.7, 1.0, 1.7, farbe('a9a69e'), { unten: false }); kast(P(u, tief * 0.5), 1.0, 1.9, 0.08, 1.9, dunkel, { unten: true });
		}
		if (HS >= 2 && streu(h.id, 44) < 0.7) { // Antenne an einer Ecke der Mittellinie
			const u = breit * (0.2 + streu(h.id, 45) * 0.6), p = P(u, tief * 0.3);
			kast(p, 0, 0.05, 3.2, 0.05, HANDLAUF, { unten: false });
			for (let q = 0; q < 3; q++) quader(det, [p[0] - nz * 0.0, p[1] + 1.8 + q * 0.5, p[2]], [nx, nz], [nz, -nx], 0.03, 0.03, 1.3 - q * 0.3, HANDLAUF, { unten: false }); // Querstäbe der Antenne
		}
		if (h.h >= 22) kast(P(breit * 0.5, tief * 0.5), 0, 3.4, 2.6, 3.4, farbe('b4b1a9'), { unten: false }); // Aufzugsmaschinenhaus (hohe Blöcke)
	}
	/** Hof des Blocks: Spielplatz und Container-Platz nach OSM (Listen e.sp, e.mu), nur am ersten Teil der Reihe */
	hof(c, e) {
		const { det, hoehe, h0 } = c; const S = e.sp, M = e.mu; if (!S && !M) return;
		const holz = farbe('8a6a48'), rot = farbe('b5503c'), grau = farbe('8d9094'), sand = farbe('d9c79a'), gruen = farbe('4f7a3a');
		const bx = (x, z, y, w, hh, d, f, ang = 0) => { const N = [Math.sin(ang), -Math.cos(ang)]; quader(det, [x - N[0] * d / 2, hoehe(x, z) + y, z - N[1] * d / 2], [Math.cos(ang), Math.sin(ang)], N, w, hh, d, f, { unten: false }); };
		for (const [x, z, r] of S || []) {
			bx(x, z, 0.0, Math.min(3, r * 0.5), 0.25, Math.min(3, r * 0.5), sand);                                   // Sandkasten
			const sx = x + r * 0.45; bx(sx, z, 0, 0.1, 2.3, 0.1, grau); bx(sx + 2.2, z, 0, 0.1, 2.3, 0.1, grau); bx(sx + 1.1, z, 2.25, 2.4, 0.1, 0.1, grau); // Schaukelgestell
			bx(sx + 0.6, z, 0.5, 0.35, 0.05, 0.3, holz); bx(sx + 1.6, z, 0.5, 0.35, 0.05, 0.3, holz);
			bx(x - r * 0.4, z + r * 0.35, 0, 0.9, 1.8, 0.9, rot); bx(x - r * 0.4 + 0.9, z + r * 0.35, 0.5, 1.2, 0.08, 0.7, farbe('b9bcbd')); // Rutsche (Turm + Bahn, vereinfacht)
			bx(x - r * 0.5, z - r * 0.5, 0, 1.5, 0.45, 0.4, holz);                                                // Bank
		}
		for (const [x, z] of M || []) {
			const a = Math.atan2(e.v[1], e.v[0]);
			bx(x, z, 0, 3.4, 1.5, 0.1, farbe('b4b1a9'), a); bx(x - Math.sin(a) * 1.0, z + Math.cos(a) * 1.0, 0, 0.1, 1.5, 2.0, farbe('b4b1a9'), a);       // Einhausung: Rückwand + Seite
			bx(x + Math.cos(a) * 0.9, z + Math.sin(a) * 0.9, 0, 1.1, 1.2, 0.8, gruen, a); bx(x - Math.cos(a) * 0.5, z - Math.sin(a) * 0.5, 0, 1.1, 1.2, 0.8, farbe('3f6a9a'), a);   // Tonnen
		}
	}
}
