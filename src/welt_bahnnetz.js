// Bahnnetz (31.12.2026): alle Gleise der Karte außerhalb von Wernigerode-Kern, Brocken und Zuckerfabrik, dazu Bahnübergänge mit Schranken, Züge nach Fahrplan, Bahnsteige.
// Daten: daten/strasse/bahnnetz.json (werkzeug/bahnnetz_erzeuge.py: OSM-Gleislage, DGM1-Höhen geglättet, Übergänge aus Kachelwegen). Fahrplan nur aus Date.now() → alle Mitspieler sehen dieselben Züge.
// Aufbau: Streckenstücke zu je 80 Punkten (≈ 400 m), erst in Reichweite gebaut (Generator in Häppchen, höchstens ~4 ms je Bild), je Stück 3 Gitter (Schotter / Beton + Schwellen / Stahl: Schienen, Signale, Tafeln);
// in der Ferne ein einfaches Band je Stück (kein Gleis fehlt in irgendeiner Stufe). Übergänge: feste Teile im Stück, Schranken und Blinklicht als kleine Gruppe, solange man nah ist.
// Einhängen (welt_amt.js, nach den Tunneln): import { Bahnnetz } from './welt_bahnnetz.js'; … this.bahnnetz = new Bahnnetz(this); await this.bahnnetz.lade(); … in update(kam): this.bahnnetz?.update(kam, dt);
// Kollision: hängt welt.blockiert (Zug, Schranke) und welt.boden (Bahnsteig) ein; bahnnetz.schiebe(x, z, r, y) gibt für main.js einen sanften Seitenschub wie bei der Brockenbahn.
import * as THREE from 'three';
import { Netz, hex, rnd, schienen, schwelle, signal, kmTafel, kabelschacht } from './welt_bahnnetz_form.js';
import { uebInfo, uebFest, uebBeweglich } from './welt_bahnnetz_ue.js';
import { Weg, profil, stand } from './welt_bahnnetz_fahrt.js';
import { triebwagen, lok, bramme, zugStoffe, scheinStoffe, sitzListe } from './welt_bahnnetz_zug.js';
import { zusatzLichter } from './tageszeit.js';
import { bauBahnsteig, bahnsteigForm, schildTextur } from './welt_bahnnetz_bhf.js';
import { BahnnetzTon } from './welt_bahnnetz_ton.js';
import { Zug as DampfZug } from './brockenbahn_zug.js';     // Dampfzug der HSB (Modell der Brockenbahn) auf der Harzquerbahn
import { LOK } from './brockenbahn_lok.js';
import { WAGEN } from './brockenbahn_wagen.js';
import { brockenStoffe } from './brocken_stoffe.js';
import { B as BEL } from './fahrzeuge/untergrund.js';

const STUECK = 80;                                    // Punkte je Streckenstück (5 m → ≈ 400 m)
const STUFE = {
	minimal: { bau: 1.4, detail: 420, fern: 2400, zug: 1800, sw: 1.2, bhf: 380 },
	niedrig: { bau: 1.4, detail: 560, fern: 3400, zug: 2400, sw: 0.9, bhf: 480 },
	mittel: { bau: 3.5, detail: 720, fern: 5000, zug: 3200, sw: 0.66, bhf: 620 },
	hoch: { bau: 4.2, detail: 880, fern: 6500, zug: 4000, sw: 0.6, bhf: 760 },
	ultra: { bau: 4.2, detail: 1100, fern: 8500, zug: 5200, sw: 0.6, bhf: 950 },
};
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;
const weich = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Gleis in der Straße (Asphalt, Kopfstein, Pflaster; bei Schmalspur auch Platten): Schienen bündig im Belag (Rillenschiene), ohne Schotter und Schwellen
const STRASSE_B = new Set(), STRASSE_BS = new Set([1, 2, 3, 6]);   // nur Schmalspur liegt in Straßen (Wernigerode); Normalspur: Asphalt am Bahnsteig/Bahnübergang ist kein Straßengleis
const bettY = (Y, gr, bett = BETT) => { const d = gr + bett - Y; return d <= 0 ? Y : Y + Math.min(d, 0.35) * Math.min(1, Math.max(0, (1.0 - (gr - Y)) / 0.4)); };   // Anhebung höchstens 35 cm: Geländekanten (Straßendamm) ziehen das Gleis nicht mehr hoch   // Krone mindestens 6 cm über dem Boden; liegt das Gelände mehr als ~1 m über den Gleisdaten (Unterführung unter Straßenbrücke, tiefer Einschnitt), gilt die Gleishöhe – stetig übergeblendet (kein Sprung)
const BETT = 0.06;                                    // Schotterkrone mindestens so hoch über dem Gelände
const SCHIENE_OK = 0.212;                             // Schienenoberkante über der Schotterkrone

// Schotter nach Foto-Beschreibung der Brockenbahn-Strecke (helles Grau, eckige Steine); hier leicht dunkler/brauner für Hauptbahn
function schotterBild() {
	const k = document.createElement('canvas'); k.width = k.height = 256; const x = k.getContext('2d'); x.fillStyle = '#76736d'; x.fillRect(0, 0, 256, 256);
	let a = 4242; const r = () => { a = (a * 1664525 + 1013904223) | 0; return ((a >>> 8) & 0xffff) / 65536; };
	for (let i = 0; i < 3000; i++) { const c = 88 + r() * 100 | 0, px = r() * 256, py = r() * 256, rr = 1.3 + r() * 3.0; x.fillStyle = `rgb(${c},${c - 2},${c - 7})`; x.beginPath(); x.ellipse(px, py, rr, rr * (0.55 + r() * 0.3), r() * 3, 0, 7); x.fill(); if (px < 6) { x.beginPath(); x.ellipse(px + 256, py, rr, rr * 0.7, 0, 0, 7); x.fill(); } if (py < 6) { x.beginPath(); x.ellipse(px, py + 256, rr, rr * 0.7, 0, 0, 7); x.fill(); } }
	for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(35,33,30,${0.2 + r() * 0.3})`; x.beginPath(); x.ellipse(r() * 256, r() * 256, 1 + r() * 2, 1 + r(), r() * 3, 0, 7); x.fill(); }
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

export class Bahnnetz {
	constructor(welt) {
		this.welt = welt; this.bereit = false; this.versatz = 0; this.G = []; this.stuecke = []; this.U = []; this.zuege = []; this.kasten = []; this.platten = []; this.ton = new BahnnetzTon();
		this.nahU = []; this.externe = []; this.mitfahrt = false; this.fertig = new Set(); this.queue = []; this.job = null; this.bauMs = 0; this.dreiecke = 0; this.zeitGrenze = 0; this.stufe = 'mittel'; this.nacht = 0; this.blinkPhase = 0;
	}
	verbinde(T) { this.T = T; T?.teile?.push({ update: dt => { const k = this.welt.camera?.position || T.api?.camera?.position; if (k) this.update(k, dt); } }); }
	async lade(url = 'daten/strasse/bahnnetz.json') {
		const d = this.d = await (await fetch(url)).json();
		this.bodenOrig = this.welt.boden.bind(this.welt); this.hy = (x, z) => this.bodenOrig(x, z).y;   // sichtbarer Boden (Gelände 8 cm unter den Höhenwerten, Straßen mit Versatz), nicht welt.hoehe
		this.G = d.gleise.map(g => {
			const n = g.x.length, o = { n, spur: g.spur, kl: g.kl, sw: g.sw, v: g.v, name: g.name, k0: g.k0, k1: g.k1, br: g.br, dk: g.dk, tu: g.tu, fr: g.fr, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), cum: new Float32Array(n), fl: new Uint8Array(n) };
			for (let i = 0; i < n; i++) { o.x[i] = g.x[i] / 10; o.z[i] = g.z[i] / 10; o.y[i] = g.y[i] / 100; if (i) o.cum[i] = o.cum[i - 1] + Math.hypot(o.x[i] - o.x[i - 1], o.z[i] - o.z[i - 1]); }
			for (const [a, b] of g.br) for (let i = a; i <= b; i++) o.fl[i] |= 1; for (const [a, b] of g.tu) for (let i = a; i <= b; i++) o.fl[i] |= 2; for (const [a, b] of (g.dk || [])) for (let i = a; i <= b; i++) o.fl[i] |= 8; for (const [a, b] of g.fr) for (let i = a; i <= b; i++) o.fl[i] |= 4;
			return o;
		});
		// Raster der Gleispunkte (40 m) für Nächste-Gleis-Abfragen
		this.raster = new Map(); const RK = 40;
		this.G.forEach((g, gi) => { for (let i = 0; i < g.n; i += 2) { const k = Math.floor(g.x[i] / RK) * 100003 + Math.floor(g.z[i] / RK); let l = this.raster.get(k); if (!l) this.raster.set(k, l = []); l.push(gi * 100000 + i); } });
		this.RK = RK;
		// Übergänge
		// Übergänge, die das Stadtmodul Wernigerode (wernigerode_bahn_quer.js) schon baut: hier nicht doppelt (Andreaskreuze), Umkreis 30 m
		let fremdU = []; try { fremdU = (await (await fetch('daten/wernigerode_bahn_quer.json')).json()).quer.map(q => [q.x, q.z]); } catch (e) { /* ohne */ }
		d.uebergaenge = d.uebergaenge.filter(u => !fremdU.some(([a, b]) => Math.hypot(u.x - a, u.z - b) < 30));
		this.U = d.uebergaenge.map(u => ({ u, I: uebInfo(u, this.G), dyn: null, lichter: false, baum: 0, zuege: [] }));
		this.uebProGleis = new Map(); this.U.forEach((q, qi) => { for (const e of q.I.gl) { let l = this.uebProGleis.get(e.gi); if (!l) this.uebProGleis.set(e.gi, l = []); l.push({ qi, q, e }); } });
		// Stücke
		this.G.forEach((g, gi) => {
			for (let i0 = 0; i0 < g.n - 1; i0 += STUECK) {
				const i1 = Math.min(g.n - 1, i0 + STUECK); let fremd = true; for (let i = i0; i < i1; i++) if (!((g.fl[i] & 4) && (g.fl[i + 1] & 4))) fremd = false; if (fremd) continue;
				const mi = (i0 + i1) >> 1; this.stuecke.push({ gi, i0, i1, cx: g.x[mi], cz: g.z[mi], halb: (g.cum[i1] - g.cum[i0]) / 2 + 30, gruppe: null, fern: null, wartet: false });
			}
		});
		// Prellböcke: Gleisenden ohne Anschluss (nur Nebengleise, keine Kartenränder: dort ist der Knoten leer)
		const zaehl = new Map(); for (const g of this.G) { if (g.k0 != null) zaehl.set(g.k0, (zaehl.get(g.k0) || 0) + 1); if (g.k1 != null) zaehl.set(g.k1, (zaehl.get(g.k1) || 0) + 1); }
		this.prell = []; this.G.forEach((g, gi) => { if (g.kl === 'haupt' && g.spur > 1200) return; for (const e of [0, 1]) { const k = e ? g.k1 : g.k0; if (k != null && zaehl.get(k) === 1 && !(g.fl[e ? g.n - 1 : 0] & 7)) this.prell.push({ gi, e }); } });
		// Brückendecks (LoD2-Bauwerke unter Gleisen): Gleis liegt auf der Deckoberkante; deckY(x, z) auch für das Stadtmodul Wernigerode (bauGleis)
		this.decks = (d.decks || []).map(q => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const r of q.ringe) for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); } return { id: q.id, ringe: q.ringe, y: q.y, bb: [x0, z0, x1, z1] }; });
		this.signale = d.signale; this.stationen = d.stationen; this.bahnsteige = d.bahnsteige.slice();
		// Ersatzbahnsteig (GESCHÄTZT): Station ohne Bahnsteig-Umriss in den Daten → 70 m × 3 m rechts neben dem Gleis
		for (const st of this.stationen) {
			const g = this.G[st.gleis]; if (!g || g.spur < 1200 || (g.fl[st.i] & 4)) continue;
			if (this.bahnsteige.some(b => Math.hypot(b.p[0] - st.x, b.p[1] - st.z) < 150)) continue;
			const a = Math.max(0, st.i - 7), b = Math.min(g.n - 1, st.i + 7), P = [];
			const seite = (i, q) => { const j0 = Math.max(0, i - 1), j1 = Math.min(g.n - 1, i + 1), dx = g.x[j1] - g.x[j0], dz = g.z[j1] - g.z[j0], l = Math.hypot(dx, dz) || 1; return [g.x[i] - dz / l * q, g.z[i] + dx / l * q]; };
			for (let i = a; i <= b; i += 2) P.push(...seite(i, 1.65)); for (let i = b; i >= a; i -= 2) P.push(...seite(i, 4.65));
			this.bahnsteige.push({ id: 'e' + st.id, p: P.map(v => Math.round(v * 10) / 10), ref: '', dach: false, bank: true, licht: true, korb: true, belag: 'paving_stones', gleis: st.gleis, ersatz: true });
		}
		this.baueStoffe(); this.baueFahrplan();
		// Gleisbett frei von Bäumen, Büschen, Gras: Räumen macht werkzeug/bahnnetz_raeumen.py in den Kacheln; hier nichts zu tun
		this.G0 = new THREE.Group(); this.G0.name = 'bahnnetz'; this.welt.scene.add(this.G0); this.GFern = new THREE.Group(); this.G0.add(this.GFern);
		this.baueFern();
		const block = this.welt.blockiert.bind(this.welt), boden = this.bodenOrig;
		this.welt.blockiert = (x, z, r = 0.35, y) => (this.mitfahrt && Math.hypot(x - this.fgPos.x, z - this.fgPos.z) < 1.5 + r) ? null : this.blockiert(x, z, r, y) || block(x, z, r, y);   // Fahrgast: Zugwände (auch die der Brockenbahn) sperren nicht
		this.welt.boden = (x, z, y, weit) => this.bodenBahn(x, z, y) || boden(x, z, y, weit);
		this.stufe = STUFE[this.welt.letzteStufe?.name] ? this.welt.letzteStufe.name : 'mittel';
		for (const z of this.zuege) if (z.fz.hsb) z.modell = this.baueZug(z);   // Dampfzug-Modell kostet ~100 ms (Bilder, Gestänge): schon beim Laden bauen, nicht beim ersten Anblick
		this.bereit = true; return this;
	}
	baueStoffe() {
		const S = this.S = { zug: zugStoffe() }; Object.assign(S, { haloBlink: S.zug.haloBlink, haloLampe: S.zug.haloLampe, halo: S.zug.halo });
		S.fleck = new THREE.MeshBasicMaterial({ map: S.halo, color: 0xffd9a0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 });
		const mk = (o, keinSchnee = true) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide, ...o }); m.userData.keinSchnee = keinSchnee; return m; };
		S.schotter = mk({ map: schotterBild(), vertexColors: true, roughness: 1 }); S.schotter.userData.mass = [2.4, 2.4];
		const bias = f => ({ polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });   // gewinnt gegen die Straßenbänder der Welt (Faktor −2 / Striche −4): Schiene und Platte liegen nur 1–2 cm über dem Boden
		S.beton = mk({ vertexColors: true, roughness: 0.95, ...bias(-6) }); S.stahl = mk({ vertexColors: true, roughness: 0.55, metalness: 0.25, ...bias(-6) });
		S.licht = new THREE.MeshStandardMaterial({ color: 0xfff4d6, emissive: 0xffd896, emissiveIntensity: 0.0, roughness: 0.4 });
		S.an = new THREE.MeshStandardMaterial({ color: 0xff3030, emissive: 0xff2010, emissiveIntensity: 3.2, roughness: 0.4 }); S.aus = new THREE.MeshStandardMaterial({ color: 0x4a1212, roughness: 0.5 });
		S.blinkA = S.aus; S.blinkB = S.aus;
		S.fern = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); S.fern.userData.keinSchnee = true;
		S.schild = new Map();
	}
	// ---------- Fahrplan ----------
	baueFahrplan() {
		const d = this.d, G = this.G; this.wege = []; this.zuege = [];
		for (const f of d.fahrten) {
			// Takt, Halte mit Haltezeit, Abfahrten und Züge rechnet werkzeug/zug_takt.mjs (Begegnungen nur in Ausweichbahnhöfen, auf Zusammenstöße geprüft); hier nur abspielen
			const gz = f.typ === 'gz', hsb = f.typ === 'hsb', opt = gz ? { vmax: 80 / 3.6, aAn: 0.35, aBr: 0.5, halt: 40 } : hsb ? { vmax: 30 / 3.6, aAn: 0.3, aBr: 0.5, halt: 50 } : { vmax: 120 / 3.6, aAn: 0.9, aBr: 1.0, halt: 40 };
			const legs = {};
			['hin', 'rueck'].forEach((k, q) => { const weg = new Weg(G, f[k]), halte = f['halte_' + k]; legs[k] = { weg, pr: profil(weg, halte, opt), halte, ueb: [], t0: (q ? f.tr : f.th) + f.von[q], von: f.von[q], bis: f.bis[q] }; });
			const fz = { f, gz, hsb, legs, zyklus: f.zyklus, art: gz ? 'gz' : hsb ? 'hsb' : 'tw', laenge: gz ? 14.7 + 6 * 15.8 : hsb ? LOK.laenge + 3 * (WAGEN.laenge + 0.35) : 41.8, name: f.name };
			for (const off of f.zuege) this.zuege.push({ idx: this.zuege.length, fz, off, modell: null, s: -1e4, v: 0, leg: null, sichtbar: false, a: 0, halt: '', tHalt: 0, bis: 0, vAlt: 0 });
			// Übergänge auf den Zugwegen
			for (const k of ['hin', 'rueck']) { const L = legs[k]; this.U.forEach((q, qi) => { let sx = -1; for (const e of q.I.gl) { const s0 = L.weg.sVon(e.gi, e.s); if (s0 >= 0) { sx = s0; break; } } if (sx >= 0) L.ueb.push({ qi, sx }); }); }
		}
		for (const z of this.zuege) for (const k of ['hin', 'rueck']) for (const e of z.fz.legs[k].ueb) this.U[e.qi].zuege.push({ z, leg: k, sx: e.sx });
		this.jetzt = Date.now() / 1000;
	}
	// Zustand eines Zuges zur Zeit t (Sekunden)
	zugZustand(z, t) {
		const fz = z.fz, P = fz.zyklus;
		for (const leg of ['hin', 'rueck']) {
			const L = fz.legs[leg], lt = L.von + (((t - z.off - L.t0) % P) + P) % P; if (lt >= L.bis) continue;
			const st = stand(L.pr, lt), sichtbar = st.s - fz.laenge > -3 && st.s < L.weg.laenge + 3;
			return { leg, s: st.s, v: st.v, sichtbar, halt: st.halt, tHalt: st.tHalt, bis: st.bis ?? 0 };
		}
		return { leg: null, s: -1e4, v: 0, sichtbar: false, halt: '', tHalt: 0, bis: 0 };
	}
	// ---------- Ferne ----------
	baueFern() {
		for (const c of this.stuecke) {
			const g = this.G[c.gi], P = [];
			for (let i = c.i0; i <= c.i1; i += 3) P.push(i); if (P[P.length - 1] !== c.i1) P.push(c.i1);
			const pos = [], col = [], idx = [];
			const band = (halb, h, cr) => {
				const b0 = pos.length / 3;
				for (const i of P) { const a = Math.max(c.i0, i - 1), b = Math.min(c.i1, i + 1); let dx = g.x[b] - g.x[a], dz = g.z[b] - g.z[a]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
					for (const s of [-1, 1]) { pos.push(g.x[i] - dz * halb * s, g.y[i] + h, g.z[i] + dx * halb * s); col.push(cr[0], cr[1], cr[2]); } }
				for (let k = 0; k < P.length - 1; k++) { const a = b0 + k * 2; if ((g.fl[P[k]] & 4) && (g.fl[P[k + 1]] & 4)) continue; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
			};
			const schmal = g.spur < 1200; band(schmal ? 1.5 : 2.0, 0.12, [0.43, 0.41, 0.38]); const r = schmal ? 0.5 : 0.75; band(r + 0.05, 0.2, [0.12, 0.11, 0.1]); band(r - 0.05, 0.201, [0.43, 0.41, 0.38]);
			// zwei Schienenlinien: Mittelband dunkel (Schwellenbild), davor die Schienen blank: grob als drei Bänder
			const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals(); geo.computeBoundingSphere();
			const m = new THREE.Mesh(geo, this.S.fern); m.visible = false; m.frustumCulled = true; m.name = 'bn-fern'; c.fern = m; this.GFern.add(m);
		}
	}
	strasseW(x, z, schmal) { const q = this.bodenOrig(x, z); return (schmal ? STRASSE_BS : STRASSE_B).has(q.b) ? 1 : 0; }
	// Kachel fertig gebaut (Höhen und Straßenversatz stehen)? Vorher liefert welt.boden() nur das grobe 50-m-Raster
	kachelFertig(x, z) { const K = this.welt.K || 250, t = this.welt.kacheln.get((Math.floor(x / K) + 512) * 1024 + Math.floor(z / K) + 512); return !!t && t.zustand === 'da' && !t.unfertig; }
	// mindestens der Teil des Stücks, der der Kamera am nächsten ist, steht (kleine Stufen laden weniger Kacheln als ein 400-m-Stück lang ist)
	stueckTeil(c, kam) { const g = this.G[c.gi]; let best = 1e9, bi = c.i0; for (let i = c.i0; i <= c.i1; i += 4) { const d = Math.hypot(g.x[i] - kam.x, g.z[i] - kam.z); if (d < best) { best = d; bi = i; } } return this.kachelFertig(g.x[bi], g.z[bi]); }
	stueckFertig(c) { const g = this.G[c.gi]; for (let i = c.i0; i <= c.i1; i += 6) if (!this.kachelFertig(g.x[i], g.z[i])) return false; return this.kachelFertig(g.x[c.i1], g.z[c.i1]); }
	// ---------- Stück bauen (Generator) ----------
	*baueStueck(c) {
		const g = this.G[c.gi], hy = this.hy, n = g.n, M = 3, a = Math.max(0, c.i0 - M), b = Math.min(n - 1, c.i1 + M), m = b - a + 1, St = STUFE[this.stufe] || STUFE.mittel;
		const nz = new Netz(), P = [], gnd = new Float32Array(m), yb = new Float32Array(m), fw = new Float32Array(m);
		const ueb = this.uebProGleis.get(c.gi) || [];
		for (let k = 0; k < m; k++) { const i = a + k; gnd[k] = this.kachelFertig(g.x[i], g.z[i]) ? hy(g.x[i], g.z[i]) : g.y[i] - BETT; }   // fehlende Kachel: Gleishöhe der Daten (Stück wird später neu gebaut)
		// Gleis, das mehr als 2,5 m über dem Weltboden schwebt (Damm über einer Straßenunterführung: im Gelände fehlt der Damm): als Brücke bauen (Trog, Pfeiler), Gleishöhe der Daten gilt
		const hoch = new Uint8Array(m), dyn = [];
		for (let k = 0; k < m; k++) { const i = a + k; if (!(g.fl[i] & 11) && g.y[i] - gnd[k] > 2.5) hoch[k] = 1; }
		for (let k = 0; k < m;) { if (!hoch[k]) { k++; continue; } let e = k; while (e < m && hoch[e]) e++; if (e - k < 2) for (let q = k; q < e; q++) hoch[q] = 0; else dyn.push([a + k, a + e - 1]); k = e; }
		const tief = new Uint8Array(m), dynTu = [];   // (Unterführungen unter Straßenbrücken sind echte Brücken im Weltboden – kein Tunnel nötig)
		const cond = new Uint8Array(m);
		const rw = new Float32Array(m), schmalG = g.spur < 1200;
		for (let k = 0; k < m; k++) { const i = a + k; rw[k] = (g.fl[i] & 11) ? 0 : this.strasseW(g.x[i], g.z[i], schmalG); }
		for (let k = 0; k < m;) { if (rw[k]) { k++; continue; } let e = k; while (e < m && !rw[e]) e++; if (k > 0 && e < m && e - k <= 4) for (let q = k; q < e; q++) rw[q] = 1; k = e; }   // Lücken bis 20 m zwischen Straßenstücken schließen
		for (let k = 0; k < m;) { if (!rw[k]) { k++; continue; } let e = k; while (e < m && rw[e]) e++; if (e - k < 3) for (let q = k; q < e; q++) rw[q] = 0; k = e; }   // Straßengleis erst ab 15 m Länge
		for (let p = 0; p < 2; p++) { const t = rw.slice(); for (let k = 1; k < m - 1; k++) t[k] = 0.25 * rw[k - 1] + 0.5 * rw[k] + 0.25 * rw[k + 1]; rw.set(t); }
		for (let k = 0; k < m; k++) {
			const i = a + k, brt = (g.fl[i] & 11) || hoch[k] || tief[k]; let w = 0;
			for (const q of ueb) w = Math.max(w, 1 - weich(5.5, 15, Math.abs(g.cum[i] - q.e.s)));
			fw[k] = brt ? 0 : Math.max(w, rw[k]); yb[k] = brt ? g.y[i] : bettY(g.y[i], gnd[k]);
			if (!brt) { const d = gnd[k] - g.y[i]; cond[k] = d > 0.25 && d < 1.9 ? 1 : 0; }
		}
		// Gleis liegt über längere Strecke (≥ ~25 m) 0,25–1,9 m unter dem Weltboden (Rampe, Aufschüttung, die in den Höhendaten fehlt): zum Gelände heben, sonst läuft der Zug im Boden. Kurze Kanten (Straßendamm, Unterführung) bleiben unberührt
		for (let k = 0; k < m; k++) { if (!cond[k] && !(g.fl[a + k] & 11) && !hoch[k]) continue; }
		for (let k = 0; k < m; k++) { if (!cond[k]) continue; let n = 0, c = 0; for (let q = Math.max(0, k - 6); q <= Math.min(m - 1, k + 6); q++) { n++; c += cond[q]; } const fr = n >= 9 ? c / n : 0; if (fr > 0.4) yb[k] += (gnd[k] + BETT - yb[k]) * Math.min(1, (fr - 0.4) * 2.5); }
		for (let p = 0; p < 2; p++) { const t = yb.slice(); for (let k = 1; k < m - 1; k++) t[k] = 0.25 * yb[k - 1] + 0.5 * yb[k] + 0.25 * yb[k + 1]; yb.set(t); }
		for (let k = 0; k < m; k++) { const i = a + k; if (!(g.fl[i] & 11) && !hoch[k]) yb[k] = bettY(yb[k], gnd[k], BETT * 0.8); yb[k] = yb[k] * (1 - fw[k]) + (gnd[k] + 0.02 - SCHIENE_OK) * fw[k]; P.push([g.x[i], yb[k], g.z[i]]); }
		yield;
		const von = c.i0 - a, bis = c.i1 - a, schmal = g.spur < 1200, halb = g.spur / 2000 + 0.036, ausL = new Array(m).fill(false);
		const fremdSeg = k => (g.fl[a + k] & 4) && (g.fl[a + k + 1] & 4);
		// Schotterbett: Krone, Böschung nach unten; im Übergang (bündig) weggelassen
		const kr = schmal ? 1.35 : 1.75, tiefe = k => { const i = a + k; return k; };
		const rand = [], randL = [];
		for (let k = von; k <= bis; k++) {
			const i = a + k, x = P[k][0], z = P[k][2], q = P[Math.min(m - 1, k + 1)], p0 = P[Math.max(0, k - 1)]; let dx = q[0] - p0[0], dz = q[2] - p0[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
			const sx = x + (-dz) * (kr + 0.9), sz = z + dx * (kr + 0.9), tx = x - (-dz) * (kr + 0.9), tz = z - dx * (kr + 0.9);
			const dr = klemme(P[k][1] - hy(sx, sz) + 0.12, 0.45, 3.5), dl = klemme(P[k][1] - hy(tx, tz) + 0.12, 0.45, 3.5);
			rand.push(dr); randL.push(dl);
		}
		const vf = k => { const i = a + k; return rnd(Math.floor(g.x[i] / 4), Math.floor(g.z[i] / 4), 2) * 0.08; };
		for (let k = von; k < bis; k++) {
			if (fremdSeg(k) || (fw[k] > 0.97 && fw[k + 1] > 0.97)) { ausL[k] = true; continue; }
			const br = ((g.fl[a + k] & 9) || hoch[k]) && ((g.fl[a + k + 1] & 9) || hoch[k + 1]);
			const dl = br ? 0.45 : randL[k - von], dl2 = br ? 0.45 : randL[k + 1 - von], dr = br ? 0.45 : rand[k - von], dr2 = br ? 0.45 : rand[k + 1 - von];
			const uo = d => br ? 0.4 : 0.7 + (d - 0.45) * 0.8, cc = [0.78 + vf(k), 0.78 + vf(k), 0.76 + vf(k)];
			const sub = [P[k], P[k + 1]]; const pr0 = [[-(kr + uo(dl)), -dl], [-kr, 0], [kr, 0], [kr + uo(dr), -dr]], pr1 = [[-(kr + uo(dl2)), -dl2], [-kr, 0], [kr, 0], [kr + uo(dr2), -dr2]];
			// Teilstück k → k+1 mit je Ende eigenem Profil
			const fr = (p, p2) => { let dx = p2[0] - p[0], dz = p2[2] - p[2]; const l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
			const ta = fr(P[Math.max(0, k - 1)], P[k + 1]), tb = fr(P[k], P[Math.min(m - 1, k + 2)]);
			const A = pr0.map(([s, h]) => [P[k][0] - ta[1] * s, P[k][1] + h, P[k][2] + ta[0] * s]), B = pr1.map(([s, h]) => [P[k + 1][0] - tb[1] * s, P[k + 1][1] + h, P[k + 1][2] + tb[0] * s]);
			const l0 = g.cum[a + k] / 2.4, l1 = g.cum[a + k + 1] / 2.4;
			for (let q = 0; q < 3; q++) nz.quad('schotter', A[q], B[q], B[q + 1], A[q + 1], cc, [[pr0[q][0] / 2.4, l0], [pr1[q][0] / 2.4, l1], [pr1[q + 1][0] / 2.4, l1], [pr0[q + 1][0] / 2.4, l0]]);
		}
		yield;
		// Schienen
		schienen(nz, P, halb, von, bis, P.map((_, k) => k < m - 1 && fremdSeg(k))); yield;
		// Schwellen
		const beton = g.sw === 'b', sw = Math.max(St.sw, beton ? 0.6 : 0.66); let akku = 0.3, kk = 0;
		for (let k = von; k < bis; k++) {
			const p = P[k], q = P[k + 1], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1; akku += l;
			if (fremdSeg(k) || (fw[k] > 0.97 && fw[k + 1] > 0.97)) { akku = akku % sw; continue; }
			const tx = (q[0] - p[0]) / l, tz = (q[2] - p[2]) / l;
			while (akku >= sw) { akku -= sw; kk++; const f = 1 - akku / l, x = p[0] + (q[0] - p[0]) * f, z = p[2] + (q[2] - p[2]) * f, y = p[1] + (q[1] - p[1]) * f; schwelle(nz, x, y, z, tx, tz, g.spur, beton, c.gi * 1000 + kk); }
			if ((k & 15) === 0) yield;
		}
		yield;
		// Ausstattung: Kabelschächte, Kilometertafeln, Signale
		for (let k = von; k < bis; k++) {
			const i = a + k; if (g.fl[i] & 15) continue; const p = P[k], q = P[k + 1], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, tx = (q[0] - p[0]) / l, tz = (q[2] - p[2]) / l;
			if (g.kl === 'haupt' && !schmal && i % 14 === 3 && fw[k] < 0.05) kabelschacht(nz, p[0] + tz * 3.1, p[1] - 0.05, p[2] - tx * 3.1, tx, tz);
			if (g.kl === 'haupt' && !schmal && Math.floor(g.cum[i] / 1000) !== Math.floor(g.cum[Math.max(0, i - 1)] / 1000) && i > 0 && fw[k] < 0.05) kmTafel(nz, p[0] - tz * 3.6, p[1] - 0.1, p[2] + tx * 3.6, tz, -tx);
		}
		for (const s of this.signale) if (s.gi === c.gi) { const i = Math.round(s.s / 5), k = i - a; if (i >= c.i0 && i < c.i1 && k > 0 && k < m - 1) { const p = P[k], q = P[k + 1], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, tx = (q[0] - p[0]) / l * s.r, tz = (q[2] - p[2]) / l * s.r; signal(nz, p[0] - tz * 3.2, p[1] - 0.1, p[2] + tx * 3.2, -tx, -tz, 'rot'); } }
		// Prellbock am Ende eines Nebengleises (Bauform nach Gleisabschluss: Querbalken auf zwei Stützen mit Puffertellern, Fuß aus Schwellen)
		for (const q of this.prell) if (q.gi === c.gi) {
			const ie = q.e ? g.n - 1 : 0, k = ie - a; if (ie < c.i0 || ie > c.i1 || k < 0 || k >= m) continue;
			const p0 = P[k], p1 = P[q.e ? k - 1 : k + 1], l = Math.hypot(p0[0] - p1[0], p0[2] - p1[2]) || 1, tx = (p0[0] - p1[0]) / l, tz = (p0[2] - p1[2]) / l, x = p0[0] + tx * 0.35, z = p0[2] + tz * 0.35, y = p0[1], hw = g.spur / 2000 + 0.05, rot = hex(0xa5271f), stahl2 = hex(0x4a4d51);
			nz.box('stahl', x, y + 0.95, z, 0.14, hw + 0.45, 0.14, tx, tz, rot);
			for (const sg of [-1, 1]) { const px = x - tz * sg * (hw + 0.25), pz = z + tx * sg * (hw + 0.25); nz.box('stahl', px, y + 0.5, pz, 0.1, 0.08, 0.5, tx, tz, stahl2); nz.box('stahl', x + (-tz * sg * (hw - 0.55)) - tx * 0.17, y + 0.96, z + tx * sg * (hw - 0.55) - tz * 0.17, 0.05, 0.14, 0.14, tx, tz, hex(0x2e3033)); }
			nz.box('beton', x, y + 0.04, z, 0.35, hw + 0.45, 0.06, tx, tz, hex(0x6d6a64));
		}
		yield;
		this.bruecken(nz, c, g, a, m, P, gnd, dyn, dynTu); yield;
		// Bahnübergänge im Stück: feste Teile (Platten, Kreuze, Wartelinien)
		const fertigU = new Set();
		for (const q of ueb) { if (fertigU.has(q.qi)) continue; if (q.e.s >= g.cum[c.i0] - 1 && q.e.s < g.cum[c.i1] + 0.01) { fertigU.add(q.qi); uebFest(nz, q.q.u, q.q.I, hy); } }
		yield;
		const geo = nz.geometrien(), G = new THREE.Group(); G.name = 'bn-' + c.gi + '-' + c.i0;
		for (const [mat, ge] of Object.entries(geo)) { const mm = new THREE.Mesh(ge, this.S[mat]); mm.castShadow = mat !== 'schotter'; mm.receiveShadow = true; mm.name = mat; G.add(mm); this.dreiecke += ge.attributes.position.count / 3; }
		c.gruppe = G; c.teil = !this.stueckFertig(c); this.G0.add(G);
	}
	// Brücken (Stahltrog mit Geländer, Pfeiler) und Tunnelportale im Stück
	bruecken(nz, c, g, a, m, P, gnd, dyn = [], dynTu = []) {
		const hy = this.hy, stahl = hex(0x6d7479), beton = hex(0x9b988f), dunkel = hex(0x1d1e20);
		for (const [i0, i1] of g.br.concat(dyn)) {
			if (i1 < c.i0 || i0 > c.i1) continue;
			for (let i = Math.max(i0, c.i0); i < Math.min(i1, c.i1); i++) {
				if (g.fl[i] & 8) continue;   // Brückendeck aus dem Gebäudemodell trägt das Gleis schon (kein eigener Trog)
				const k = i - a, p = P[k], q = P[k + 1], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, tx = (q[0] - p[0]) / l, tz = (q[2] - p[2]) / l, sx = -tz, sz = tx, hb = 2.5;
				const E = (s, h, pp) => [pp[0] + sx * s, pp[1] + h, pp[2] + sz * s];
				for (const sg of [-1, 1]) {
					nz.quad('stahl', E(sg * hb, -0.7, p), E(sg * hb, -0.7, q), E(sg * hb, 0.45, q), E(sg * hb, 0.45, p), stahl);                // Außenwand Trog
					nz.quad('stahl', E(sg * (hb + 0.06), 0.45, p), E(sg * (hb + 0.06), 0.45, q), E(sg * (hb - 0.3), 0.45, q), E(sg * (hb - 0.3), 0.45, p), hex(0x555c61));
					if (i % 2 === 0) nz.box('stahl', p[0] + sx * sg * (hb + 0.35), p[1] + 0.95, p[2] + sz * sg * (hb + 0.35), 0.03, 0.03, 0.5, 1, 0, stahl);               // Geländerpfosten
					nz.quad('stahl', E(sg * (hb + 0.35), 1.38, p), E(sg * (hb + 0.35), 1.38, q), E(sg * (hb + 0.35), 1.44, q), E(sg * (hb + 0.35), 1.44, p), stahl);          // Handlauf
					nz.quad('stahl', E(sg * (hb + 0.35), 0.9, p), E(sg * (hb + 0.35), 0.9, q), E(sg * (hb + 0.35), 0.95, q), E(sg * (hb + 0.35), 0.95, p), stahl);
				}
				nz.quad('beton', E(-hb, -0.7, p), E(-hb, -0.7, q), E(hb, -0.7, q), E(hb, -0.7, p), hex(0x57595c));   // Unterseite
				const h = p[1] - 0.7 - gnd[k];
				if (i % 5 === 2 && h > 2.2) nz.box('beton', p[0], (p[1] - 0.7 + gnd[k]) / 2, p[2], 0.7, 2.0, (h + 0.5) / 2, tx, tz, beton, false);   // Pfeiler alle 25 m (nur über 2 m Höhe)
			}
			for (const [ie, sg] of [[i0, -1], [i1, 1]]) {     // Widerlager an den Enden
				if (ie < c.i0 || ie > c.i1) continue; const k = ie - a, p = P[k], q = P[Math.min(m - 1, k + 1)], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, tx = (q[0] - p[0]) / l, tz = (q[2] - p[2]) / l; const gh = p[1] - 0.7 - gnd[k];
				if (gh > 0.4) nz.box('beton', p[0] + tx * 0.6 * sg, p[1] - 0.7 - gh / 2, p[2] + tz * 0.6 * sg, 0.6, 3.2, gh / 2 + 0.3, tx, tz, beton, false);
			}
		}
		for (const [i0, i1] of g.tu.concat(dynTu)) for (const [ie, sg] of [[i0, -1], [i1, 1]]) {
			if (ie < c.i0 || ie > c.i1) continue; const k = ie - a, p = P[k], q = P[Math.min(m - 1, k + 1)], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, tx = (q[0] - p[0]) / l * -sg, tz = (q[2] - p[2]) / l * -sg, sx = -tz, sz = tx;
			// Portal: zwei Wangen und Sturz, Öffnung 5,2 m breit, 6,3 m hoch; dahinter ein dunkler Stopfen
			for (const s of [-1, 1]) nz.box('beton', p[0] + sx * s * 3.2, p[1] + 3.6, p[2] + sz * s * 3.2, 0.5, 1.0, 3.6, tx, tz, beton, true);
			nz.box('beton', p[0], p[1] + 6.7, p[2], 0.5, 4.4, 0.8, tx, tz, beton, true);
			nz.box('stahl', p[0] - tx * 4, p[1] + 3.1, p[2] - tz * 4, 0.3, 2.6, 3.1, tx, tz, dunkel, true);
		}
	}
	// ---------- Bahnsteig ----------
	baueBahnsteige(b) {
		const nz = new Netz(), ln = new Netz(), St = this.stufe;
		const P = bahnsteigForm(b.p, null, this.hy); if (!P) return;
		const nae = (x, z) => this.naechstesGleis(x, z, 12);
		const st = this.stationen.find(s => s.gleis === b.gleis || Math.hypot(s.x - P[0][0], s.z - P[0][1]) < 400);
		const r = bauBahnsteig(nz, ln, P, { belag: b.belag, dach: b.dach, bank: b.bank, licht: b.licht, korb: b.korb, name: st?.name, hy: this.hy, naechst: nae });
		const G = new THREE.Group(); G.name = 'bahnsteig-' + b.id; const geo = nz.geometrien();
		for (const [mat, ge] of Object.entries(geo)) { const mm = new THREE.Mesh(ge, this.S[mat]); mm.receiveShadow = true; mm.castShadow = true; G.add(mm); }
		const gl = ln.geometrien().l; if (gl) { const mm = new THREE.Mesh(gl, this.S.licht); G.add(mm); }
		for (const s of r.schilder) {
			let mat = this.S.schild.get(s.name); if (!mat) this.S.schild.set(s.name, mat = new THREE.MeshStandardMaterial({ map: schildTextur(s.name), roughness: 0.6, side: THREE.DoubleSide }));
			const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.48), mat); m.position.set(s.x, s.y, s.z); m.rotation.y = Math.atan2(s.fx, s.fz); G.add(m); const m2 = m.clone(); m2.rotation.y += Math.PI; m2.position.x -= s.fx * 0.02; m2.position.z -= s.fz * 0.02; m.position.x += s.fx * 0.02; m.position.z += s.fz * 0.02; mat.side = THREE.FrontSide; G.add(m2);
		}
		if (r.lampen.length) {   // Nachtlicht: Leuchtschein am Kopf, Lichtfleck auf dem Bahnsteig, Eintrag im gemeinsamen Lampen-Vorrat (tageszeit.js, keine eigenen PointLights)
			const ph = new THREE.BufferGeometry(); ph.setAttribute('position', new THREE.Float32BufferAttribute(r.lampen.flat(), 3)); const pt = new THREE.Points(ph, this.S.haloLampe); pt.frustumCulled = false; pt.renderOrder = 3; G.add(pt);
			const fn = new Netz(); for (const [x, y, z] of r.lampen) fn.quad('f', [x - 3.5, r.top + 0.04, z - 3.5], [x + 3.5, r.top + 0.04, z - 3.5], [x + 3.5, r.top + 0.04, z + 3.5], [x - 3.5, r.top + 0.04, z + 3.5], [1, 1, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
			const fm = new THREE.Mesh(fn.geometrien().f, this.S.fleck); fm.renderOrder = 2; fm.frustumCulled = false; G.add(fm);
			for (const [x, y, z] of r.lampen) zusatzLichter.push({ x, z, kopf: y, farbe: 0xffd9a0, staerke: 20, quelle: 'bahnnetz' });
		}
		this.G0.add(G); b.gruppe = G; b.top = r.top; b.poly = r.poly; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of r.poly) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } b.bb = [x0, z0, x1, z1]; this.platten.push(b);
	}
	naechstesGleis(x, z, r = 20) {
		let best = null, bd = r * r; const RK = this.RK, cx = Math.floor(x / RK), cz = Math.floor(z / RK);
		for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const l = this.raster.get((cx + a) * 100003 + cz + c); if (!l) continue; for (const e of l) { const gi = Math.floor(e / 100000), i = e % 100000, g = this.G[gi], d = (g.x[i] - x) ** 2 + (g.z[i] - z) ** 2; if (d < bd) { bd = d; best = { x: g.x[i], z: g.z[i], gi, i, d: Math.sqrt(d) }; } } }
		if (best) { const g = this.G[best.gi], i = best.i, a = Math.max(0, i - 1), b = Math.min(g.n - 1, i + 1), dx = g.x[b] - g.x[a], dz = g.z[b] - g.z[a], l = Math.hypot(dx, dz) || 1; best.tx = dx / l; best.tz = dz / l; }
		return best;
	}
	// ---------- Kollision ----------
	blockiert(x, z, r, y) {
		const fp = this.mitfahrt ? this.fgPos : null;
		for (const k of this.kasten) {
			if (fp && Math.hypot(x - fp.x, z - fp.z) < 1.2 + r) continue;   // wer im Zug steht, stößt nicht an dessen Wände
			const dx = x - k.x, dz = z - k.z; if (dx * dx + dz * dz > (k.l / 2 + 3 + r) ** 2) continue;
			const u = dx * k.cx + dz * k.cz, v = -dx * k.cz + dz * k.cx;
			if (Math.abs(u) < k.l / 2 + r && Math.abs(v) < k.b / 2 + r) { if (y !== undefined && y > k.y + k.h + 0.3) continue; return { haus: true, zug: true, oben: k.y + k.h, top: k.y + k.h }; }
		}
		for (const q of this.nahU) {
			if (!q.dyn || q.baum < 0.88) continue;
			for (const bm of q.dyn.booms) {
				const dx = x - bm.p[0], dz = z - bm.p[1], u = dx * bm.links[0] + dz * bm.links[1], v = -dx * bm.links[1] + dz * bm.links[0];
				// Baum quer über die rechte Fahrspur: Schranke versperrt nur Wege, die von außen kommen; wer schon unter dem Baum steht (|v| klein und u innen), wird nicht gesperrt (nichts einklemmen)
				if (u > -r && u < bm.len + r && Math.abs(v) < 0.2 + r) { if (u > 0.4 && u < bm.len - 0.2 && Math.abs(v) < 0.2 + 0.05) continue; return { haus: true, schranke: true, oben: bm.hoch + 0.2, top: bm.hoch + 0.2 }; }
			}
		}
		return null;
	}
	schiebe(x, z, r = 0.35, y) {
		if (this.mitfahrt) return null;
		for (const k of this.kasten) {
			const dx = x - k.x, dz = z - k.z; if (dx * dx + dz * dz > (k.l / 2 + 3) ** 2) continue;
			const u = dx * k.cx + dz * k.cz, v = -dx * k.cz + dz * k.cx;
			if (Math.abs(u) < k.l / 2 + r && Math.abs(v) < k.b / 2 + r && !(y !== undefined && y > k.y + k.h + 0.3)) { const sg = v >= 0 ? 1 : -1; return { nx: -k.cz * sg, nz: k.cx * sg, tiefe: k.b / 2 + r - Math.abs(v), an: 0, vx: 0, vz: 0, art: 'zug' }; }
		}
		return null;
	}
	// ---------- Mitfahren (31.12.2026) ----------
	// Wer am Halt neben einem Wagen steht (E / Touch-Knopf / Controller Y wie bei Fahrzeugen), steigt ein und steht im Wagen; die Figur folgt dem Wagen (Lage = Wagenmitte + Wagenmaß).
	// Netz: nichts Neues – die Figurlage (ich.pos) wird ohnehin an alle gesendet, die anderen sehen die Figur also im fahrenden Zug stehen. Aussteigen nur am Halt.
	alleKasten() { if (!this.externe.length) return this.kasten; const a = this.kasten.slice(); for (const f of this.externe) a.push(...f()); return a; }
	findeKasten(id) { for (const k of this.alleKasten()) if (k.id === id) return k; return null; }
	// Wagen des Fahrgasts. Wendet der Zug im Kopfbahnhof, tauschen Spitze und Schluss: derselbe Platz liegt dann im gespiegelten Wagen (01.01.2027)
	meinWagen(ich) {
		const zg = ich.zug, k = this.findeKasten(zg.id); if (k && !k.halt) zg.gefahren = true;   // ab dem nächsten Halt heißt die Taste „aussteigen“ statt „hinsetzen“
		this.mitZug = k?.leg ? +zg.id.split(':')[0] : this.mitZug; if (!k || !k.leg) return k;
		if (!zg.leg) zg.leg = k.leg; if (zg.leg === k.leg) return k;
		const [a, b] = k.wagen, [n, ti] = zg.id.split(':'); zg.leg = k.leg; zg.id = n + ':' + (a + b - ti); zg.lu = -zg.lu; zg.lv = -zg.lv; const zs = ich.bank?.ort?.zugSitz; if (zs) { zs.id = zg.id; zs.u = -zs.u; zs.v = -zs.v; }
		return this.findeKasten(zg.id) || k;
	}
	// Der Zug hat die Karte verlassen (oder ist weg): Fahrgast steht am Bahnsteig der letzten Haltestelle
	endstation(ich) {
		const zg = ich.zug, z = zg && this.zuege[+String(zg.id).split(':')[0]], L = z && zg.leg && z.fz.legs[zg.leg]; if (z && this.zugZustand(z, this.jetzt).sichtbar) { this.mitZug = z.idx; return; }   // fährt noch: nächstes Bild ist der Wagen wieder da
		ich.zug = null; this.mitfahrt = false; this.mitZug = -1; if (ich.bank?.ort?.zugSitz) { ich.bank = null; ich.haltung = 0; }
		if (!L || !L.halte.length) return; const h = L.halte[L.halte.length - 1], p = { ...L.weg.pose(h[1] - z.fz.laenge / 2) }; let best = null;
		for (const sg of [1, -1]) for (const o of [3.2, 2.7, 4]) { const x = p.x - p.tz * sg * o, zz = p.z + p.tx * sg * o, b = this.bodenBahn(x, zz, 1e9); if (b && !best) best = { x, z: zz, y: b.y };  }
		if (!best) { const x = p.x - p.tz * 3.2, zz = p.z + p.tx * 3.2; best = { x, z: zz, y: this.bodenOrig(x, zz).y }; }
		ich.pos.set(best.x, best.y, best.z); ich.vy = 0; ich.amBoden = true; this._tipp?.('Endstation · ausgestiegen in ' + h[0], 5000);
	}
	kandidat(ich) {
		let best = null, bd = 3.4;
		for (const k of this.alleKasten()) {
			if (k.boden == null || !k.halt) continue;
			const dx = ich.pos.x - k.x, dz = ich.pos.z - k.z, u = dx * k.cx + dz * k.cz, v = -dx * k.cz + dz * k.cx;
			const d = Math.hypot(Math.max(0, Math.abs(u) - k.l / 2), Math.max(0, Math.abs(v) - k.b / 2));
			if (d < bd && Math.abs(ich.pos.y - k.y) < 3) { bd = d; best = k; }
		}
		return best;
	}
	imWagen(ich, k, lu, lv) { ich.pos.set(k.x + k.cx * lu - k.cz * lv, k.boden, k.z + k.cz * lu + k.cx * lv); ich.vy = 0; ich.amBoden = true; }
	// true = die Taste wurde hier verbraucht. frei = zu Fuß und kein Auto in Reichweite
	einAus(ich, tipp, frei) {
		this._tipp = tipp;
		if (ich.zug) {
			const k = this.findeKasten(ich.zug.id); if (!k) { this.endstation(ich); return true; }
			const sz = this.sitzNah(ich, k); if (sz && !(k.halt && ich.zug.gefahren)) return { ort: { x: 0, z: 0, y: 0, richtung: 0, art: 'bank', zugSitz: { id: k.id, u: sz[0], v: sz[1] } } };   // Hinsetzen im Zug (Haltung wie auf der Bank, main.js setzeHin)
			if (!k.halt) { tipp('Erst am Halt aussteigen.'); return true; }
			const sg = ich.zug.lv >= 0 ? 1 : -1, off = k.b / 2 + 1.4, x = k.x - k.cz * sg * off, z = k.z + k.cx * sg * off;
			ich.pos.set(x, this.bodenOrig(x, z).y, z); const bd = this.bodenBahn(x, z, ich.pos.y + 1); if (bd) ich.pos.y = bd.y; ich.vy = 0; ich.zug = null; this.mitfahrt = false; return true;
		}
		if (!frei) return false;
		const k = this.kandidat(ich); if (!k) return false;
		const dx = ich.pos.x - k.x, dz = ich.pos.z - k.z, u = dx * k.cx + dz * k.cz, v = -dx * k.cz + dz * k.cx;
		const lu = klemme(u, -(k.l / 2 - 1.3), k.l / 2 - 1.3), lv = klemme(v, -(k.b / 2 - 0.65), k.b / 2 - 0.65);
		ich.zug = { id: k.id, lu, lv }; this.mitfahrt = true; this.mitZug = k.leg ? +k.id.split(':')[0] : -1; this.fgPos = ich.pos; this.imWagen(ich, k, lu, lv); tipp('Eingestiegen · Aussteigen am Halt: E / Y');
		return { blick: Math.atan2(k.cx, k.cz) + (lu > 0 ? Math.PI : 0), neig: 0.3 };   // Blick beim Einsteigen: längs durch den Wagen (Sitzreihen und Fenster), leicht nach unten
	}
	sitzNah(ich, k) { if (!k.sitze || !ich.zug) return null; let best = null, bd = 1.15; for (const q of k.sitze) { const d = Math.hypot(q[0] - ich.zug.lu, q[1] - ich.zug.lv); if (d < bd) { bd = d; best = q; } } return best; }
	// sitzende Figur im Zug: Sitzlage, Blick und „Aufstehen“-Stelle (Gang) mit dem Wagen mitführen (läuft statt mitfahrtVor, solange ich.bank gesetzt ist)
	mitfahrtSitz(ich) {
		const b = ich.bank, zs = b?.ort?.zugSitz; if (!zs) return; if (ich.zug) this.meinWagen(ich);
		const k = this.findeKasten(zs.id); if (!k) { if (ich.zug) this.endstation(ich); return; } this.mitfahrt = true; this.fgPos = ich.pos;
		const o = b.ort, wx = (u, v) => k.x + k.cx * u - k.cz * v, wz = (u, v) => k.z + k.cz * u + k.cx * v;
		o.x = wx(zs.u, zs.v); o.z = wz(zs.u, zs.v); o.y = k.boden + 0.58; o.richtung = Math.atan2(k.cx, k.cz);
		const f = ich.figur.groesse / 1.8; b.s = Math.sin(o.richtung); b.c = Math.cos(o.richtung); b.hx = o.x - b.s * 0.1; b.hz = o.z - b.c * 0.1; b.y = o.y - 0.835 * f;
		b.von = { x: wx(zs.u, 0), y: k.boden, z: wz(zs.u, 0), blick: o.richtung }; ich.zug.lu = zs.u; ich.zug.lv = 0;
	}
	tipp(ich, pad, nurText) {
		if (ich.zug) { const k = this.findeKasten(ich.zug.id); if (!k) return ''; if (this.sitzNah(ich, k) && !(k.halt && ich.zug.gefahren)) return nurText ? 'Sitzplatz' : (pad ? 'Y' : 'E') + ': hinsetzen'; return k.halt ? (nurText ? 'Zug hält' : (pad ? 'Y' : 'E') + ': aussteigen') : 'Im Zug – aussteigen am nächsten Halt'; }
		const k = this.kandidat(ich); return k ? (nurText ? k.name || 'Zug' : (pad ? 'Y' : 'E') + ': einsteigen (' + (k.name || 'Zug') + ')') : '';
	}
	// am Bahnsteig ohne Zug: „Nächster Zug in 4 min · Richtung Bad Harzburg“ (Fahrplan aus der Uhr, einmal je Sekunde gerechnet)
	naechsterZug(ich) {
		const jetzt = this.jetzt, M = this._nz ||= { t: -9, x: 0, z: 0, text: '' }; if (Math.abs(jetzt - M.t) < 1 && Math.hypot(ich.pos.x - M.x, ich.pos.z - M.z) < 3) return M.text;
		M.t = jetzt; M.x = ich.pos.x; M.z = ich.pos.z; M.text = '';
		if (!this.haltOrte) { this.haltOrte = []; for (const fz of new Set(this.zuege.map(z => z.fz))) if (!fz.gz) for (const leg of ['hin', 'rueck']) { const L = fz.legs[leg]; L.halte.forEach((h, n) => { const p = L.weg.pose(h[1] - fz.laenge / 2), i = L.pr.halteIdx[n] * 10, a = L.pr.S.indexOf(i); this.haltOrte.push({ fz, L, leg, x: p.x, z: p.z, tx: p.tx, tz: p.tz, ab: L.pr.T[a + 1], ziel: fz.f.ziel[leg === 'hin' ? 0 : 1] }); }); } }
		let best = null, bt = 1e9;
		for (const h of this.haltOrte) {
			const dx = ich.pos.x - h.x, dz = ich.pos.z - h.z; if (Math.abs(dx * h.tx + dz * h.tz) > 90 || Math.abs(-dx * h.tz + dz * h.tx) > 9) continue;
			if (h.ab >= h.L.bis - 0.5) continue;   // endet hier (fährt als Gegenzug wieder ab, der steht selbst in der Liste)
			for (const z of this.zuege) if (z.fz === h.fz) { const P = z.fz.zyklus, w = (((z.off + h.L.t0 + h.ab - h.L.von - jetzt) % P) + P) % P; if (w < bt) { bt = w; best = h; } }
		}
		if (best) M.text = 'Nächster Zug ' + (bt < 50 ? 'kommt gleich' : 'in ' + Math.round(bt / 60 + 0.2) + ' min') + (best.ziel ? ' · Richtung ' + best.ziel : '');
		return M.text;
	}
	// vor dem Laufen: Figur auf den Platz im Wagen setzen (der Wagen ist seit dem letzten Bild weitergefahren)
	mitfahrtVor(ich) {
		if (!ich.zug) { this.mitfahrt = false; this.mitZug = -1; return; }
		const k = this.meinWagen(ich); if (!k) { this.endstation(ich); return; }
		this.mitfahrt = true; this.fgPos = ich.pos; this.imWagen(ich, k, ich.zug.lu, ich.zug.lv);
	}
	// nach dem Laufen: neue Stelle im Wagenmaß, in den Wagen geklemmt
	mitfahrtNach(ich) {
		if (!ich.zug) return; const k = this.findeKasten(ich.zug.id); if (!k) { this.endstation(ich); return; }
		const dx = ich.pos.x - k.x, dz = ich.pos.z - k.z, u = dx * k.cx + dz * k.cz, v = -dx * k.cz + dz * k.cx;
		ich.zug.lu = klemme(u, -(k.l / 2 - 1.0), k.l / 2 - 1.0); ich.zug.lv = klemme(v, -(k.b / 2 - 0.55), k.b / 2 - 0.55); this.imWagen(ich, k, ich.zug.lu, ich.zug.lv);
	}
	bodenBahn(x, z, y) {
		for (const p of this.platten) {
			const b = p.bb; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
			let d = false; const Q = p.poly; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const A = Q[i], B = Q[j]; if ((A[1] > z) !== (B[1] > z) && x < (B[0] - A[0]) * (z - A[1]) / (B[1] - A[1]) + A[0]) d = !d; }
			if (d && !(y < p.top - 1.3)) return { y: p.top, b: BEL.PLATTENWEG };
		}
		return null;
	}
	// ---------- Takt ----------
	update(kam, dt = 0.016) {
		if (!this.bereit) return;
		const t0 = performance.now(), Sname = this.welt.letzteStufe?.name || 'mittel'; this.stufe = STUFE[Sname] ? Sname : 'mittel'; const St = STUFE[this.stufe];
		this.jetzt = this.frier ?? Date.now() / 1000 + this.versatz;   // frier: nur für Tests (Zeit anhalten)
		const an = klemme(((this.welt.S?.laterne?.emissiveIntensity ?? 0) - 0.4) / 1.2, 0, 1); this.nacht = an;
		// Stücke: bauen / zeigen / Ferne
		const cand = [];
		for (const c of this.stuecke) {
			const d = Math.hypot(kam.x - c.cx, kam.z - c.cz) - c.halb, nah = d < St.detail;
			if (nah && !c.gruppe && !c.wartet && (this.stueckFertig(c) || this.stueckTeil(c, kam))) cand.push([d, c]);
			if (c.gruppe && c.teil && !c.wartet && this.stueckFertig(c)) { this.G0.remove(c.gruppe); c.gruppe.traverse(o => o.geometry?.dispose()); c.gruppe = null; c.teil = false; }
			if (c.gruppe) c.gruppe.visible = d < St.detail * 1.15 + 40;
			c.fern.visible = d < St.fern && !(c.gruppe && c.gruppe.visible);
		}
		if (cand.length) { cand.sort((p, q) => p[0] - q[0]); for (const [, c] of cand.slice(0, 6)) if (!this.queue.includes(c)) this.queue.push(c); }
		this.queue.sort((p, q) => Math.hypot(kam.x - p.cx, kam.z - p.cz) - Math.hypot(kam.x - q.cx, kam.z - q.cz));
		const frist = t0 + St.bau;   // Bauzeit je Bild: minimal/niedrig 1,4 ms, mittel 3,5, hoch/ultra 4,2
		while (performance.now() < frist) {
			if (!this.job) { const c = this.queue.shift(); if (!c) break; this.jobC = c; c.wartet = true; this.job = this.baueStueck(c); }
			const ts = performance.now(), r = this.job.next(); this.schrittMax = Math.max(this.schrittMax || 0, performance.now() - ts); if (r.done) { this.job = null; this.jobC.wartet = false; this.jobC = null; }
		}
		// Bahnsteige
		for (const b of this.bahnsteige) { if (b.gruppe === undefined) { const q = b.p; const d = Math.hypot(kam.x - q[0], kam.z - q[1]); if (d < St.bhf && performance.now() < frist && this.kachelFertig(q[0], q[1])) { b.gruppe = null; this.baueBahnsteige(b); } } else if (b.gruppe) b.gruppe.visible = Math.hypot(kam.x - b.p[0], kam.z - b.p[1]) < St.bhf * 1.4; }
		this.updateZuege(kam, dt, an, St);
		this.updateUeb(kam, dt, St);
		this.bauMs = performance.now() - t0;
	}
	// ---------- Züge ----------
	updateZuege(kam, dt, an, St) {
		this.dtZug = dt;
		const S = this.S.zug; S.lampeW.emissiveIntensity = 0.15 + 3.2 * an; S.lampeR.emissiveIntensity = 0.1 + 2.6 * an;
		S.haloW.opacity = an; S.haloR.opacity = an; S.kegel.opacity = an * 0.55; S.glas.emissiveIntensity = an * 1.3; S.glas.opacity = 0.3 + 0.35 * an; S.innen.visible = an > 0.04; S.innen.color.setRGB(0.95 * an, 0.88 * an, 0.66 * an);
		this.S.licht.emissiveIntensity = 3.5 * an; this.S.haloLampe.opacity = an; this.S.fleck.opacity = an * 0.85; this.S.haloBlink.opacity = 0.3 + 0.7 * an;
		this.kasten.length = 0; let naechst = null, nd = 1e9;
		for (const z of this.zuege) {
			const zs = this.zugZustand(z, this.jetzt); z.a = (zs.v - z.vAlt) / Math.max(dt, 0.001); z.a = z.aGl = (z.aGl ?? 0) * 0.9 + z.a * 0.1; z.vAlt = zs.v; z.leg = zs.leg; z.s = zs.s; z.v = zs.v; z.sichtbar = zs.sichtbar; z.halt = zs.halt; z.tHalt = zs.tHalt; z.bis = zs.bis;
			if (!zs.sichtbar) { if (z.modell) z.modell.g.visible = false; continue; }
			const L = z.fz.legs[zs.leg], k = L.weg.pose(zs.s), d = Math.hypot(kam.x - k.x, kam.z - k.z);
			z.d = d; z.x = k.x; z.zz = k.z;
			if (d < nd) { nd = d; naechst = z; }
			const mit = z.idx === this.mitZug;   // der Zug, in dem ich sitze, bleibt immer da (auch wenn die Seite kurz im Hintergrund war und er inzwischen weit weg ist)
			if (d > St.zug && !mit) { if (z.modell) z.modell.g.visible = false; continue; }
			if (!z.modell) z.modell = this.baueZug(z);
			z.modell.g.visible = true; this.setzeZug(z, L, zs, d < 160 || mit);
		}
		// Ton
		let bue = null, bd = 1e9; for (const q of this.nahU) if (q.lichter) { const d = Math.hypot(kam.x - q.u.x, kam.z - q.u.z); if (d < bd) { bd = d; bue = { d, x: q.u.x, z: q.u.z, laeutet: true }; } }
		let zug = null; if (naechst) { const pf = this.pfiffNah(naechst); zug = { d: nd, x: naechst.x, z: naechst.zz, v: naechst.v, a: naechst.a, diesel: naechst.a > 0.1 ? 1 : naechst.v > 3 ? 0.3 : 0, pfiff: pf }; }
		this.ton.update(dt, zug, bue, kam);
	}
	pfiffNah(z) { const L = z.fz.legs[z.leg]; if (!L) return false; for (const e of L.ueb) { const dist = e.sx - z.s; if (dist > 160 && dist < 190 && z.v > 8) return true; } return false; }
	baueZug(z) {
		const fz = z.fz, G = new THREE.Group(); G.name = 'zug-' + fz.name; const teile = []; let m;
		if (fz.hsb) {
			const klein = ['minimal', 'niedrig'].includes(this.stufe), S = brockenStoffe(this.welt.renderer, klein), zug = new DampfZug(S, { klein, wagen: 3, pose: (sm, o) => this.hsbPose(z, sm, o) });
			G.add(zug.G); m = { g: G, teile: [], hsb: zug };
		} else if (fz.gz) {
			const l = lok(); G.add(l.g); teile.push({ obj: l, off: 7.35, halb: 4.7, rev: false });
			for (let k = 0; k < 6; k++) { const w = bramme(); G.add(w.g); teile.push({ obj: w, off: 14.7 + 0.8 + 7.5 + k * 15.8, halb: 5.1 }); }
			m = { g: G, teile };
		} else {
			const t = triebwagen(); for (const w of t.wagen) G.add(w.g);
			teile.push({ obj: t.wagen[0], off: 10.45, halb: 8.25, tw: 0 }, { obj: t.wagen[1], off: 31.35, halb: 8.25, tw: 1 }); m = { g: G, teile, tw: t };
		}
		G.visible = false; this.G0.add(G); return m;
	}
	// Pose der Teile aus den Drehzapfenlagen auf dem Weg; nah = Kasten für Kollision und Türen
	setzeZug(z, L, zs, nah) {
		const M = z.modell, weg = L.weg, a = {}, b = {};
		if (M.hsb) { z.hsbL = L; M.hsb.setze(zs.s, zs.s, 1, -1e4, this.dtZug, zs.v > 0.5 ? (z.a > 0.05 ? 0.9 : 0.35) : 0.15, zs.v, [0.92, -0.38]); if (this.nacht !== M.nachtAlt) { M.nachtAlt = this.nacht; M.hsb.nacht(this.nacht); } if (nah) { M.hsb.kasten(zs.s, -1e4, this._ka = []); this._ka.forEach((k, i) => { k.id = z.idx + ':' + i; k.leg = zs.leg; k.wagen = [1, this._ka.length - 1]; k.boden = i > 0 ? k.y + 0.135 + 1.0 : null; k.halt = zs.halt !== '' && zs.v < 0.5; k.name = 'Harzquerbahn'; }); this.kasten.push(...this._ka); } return; }
		const gy = (p, s) => this.zugY(L, s, p);
		for (const [ti, t] of M.teile.entries()) {
			const sm = zs.s - t.off, p = weg.pose(sm + t.halb, a), q = weg.pose(sm - t.halb, b);
			const yA = gy(p, sm + t.halb), yB = gy(q, sm - t.halb);
			const  dx = p.x - q.x, dz = p.z - q.z, hl = Math.hypot(dx, dz) || 1;
			const g = t.obj.g; g.position.set((p.x + q.x) / 2, (yA + yB) / 2, (p.z + q.z) / 2); g.rotation.set(0, 0, 0); g.rotation.order = 'YZX'; g.rotation.y = Math.atan2(-dz, dx); g.rotation.z = Math.atan2(yA - yB, hl);
			if (nah) { const lx = t.obj.laenge || 20.9, cx = dx / hl, cz = dz / hl; this.kasten.push({ x: g.position.x, z: g.position.z, cx, cz, l: lx, b: 2.9, y: (yA + yB) / 2, h: 3.9, id: z.idx + ':' + ti, leg: zs.leg, wagen: [0, M.teile.length - 1], boden: M.tw ? (yA + yB) / 2 + 0.8 : null, sitze: M.tw ? sitzListe(ti) : null, halt: zs.halt !== '' && zs.v < 0.5, name: 'Regionalzug' }); }
		}
		if (M.tw && M.tw.anzeige && M.legTxt !== zs.leg) { M.legTxt = zs.leg; M.tw.anzeige(z.fz.f.ziel[zs.leg === 'hin' ? 0 : 1] || 'Regionalzug'); }   // Zielanzeige an der Front
		if (M.tw) {   // Türen: stehen am Bahnsteig auf, 2 s nach Halt bis 4 s vor Abfahrt
			const open = zs.halt ? klemme(Math.min(zs.tHalt - 1.5, zs.bis - 3) / 2, 0, 1) : 0;
			for (const w of M.tw.wagen) for (const m of w.tuer) m.position.x = m.userData.rich * 0.62 * open;
		}
	}
	// Pose für das Dampfzug-Modell auf dem Weg des Zuges z: Höhe = Schotterkrone + 7,7 cm (Modell setzt 13,5 cm Schienenhöhe darauf, hier 21,2 cm)
	hsbPose(z, sm, o) {
		const L = z.hsbL, p = L.weg.pose(sm, o); o.y = this.zugY(L, sm, p, 8) - 0.135; o.kr = 0; return o;   // Dampfzug: ±16 m glätten (langsam, kurze Wagen)
	}
	// Straßenanteil entlang des Weges (±12 m gemittelt): glatter Übergang Schotter ↔ Straßengleis, ohne Zucken
	strasseMittel(L, s) {
		if ((L.schmal ??= this.G[L.weg.segs[0].gi].spur < 1200) === false) return 0;
		const o = this._sm || (this._sm = {}); let sum = 0;
		let wsum = 0;
		for (let k = -8; k <= 8; k++) { const w = 9 - Math.abs(k), q = L.weg.pose(s + k * 3, o); sum += w * this.strasseW(q.x, q.z, true); wsum += w; }   // ±24 m, dreieckig gewichtet: kein Zucken beim Wechsel Schotter ↔ Straße
		return sum / wsum;
	}
	// Höhe der Schienenoberkante für den Zug bei Wegmeter s: wie im Streckenstück (Krone ≥ Boden + 6 cm, bündig im Übergang), aber über ±8 m geglättet (Gewichte 1-2-3-2-1 im 4-m-Abstand), damit der Zug auf dem unruhigen Boden nicht zittert
	// 01.01.2027: Werte im Meterraster gemerkt (3 s gültig, danach kann eine Kachel genauere Höhen liefern) und dazwischen linear: vorher rund 14 volle Berechnungen je Zug und Bild
	zugY(L, s, p, schritt = 4) {
		const M = ((L.yMerk ??= {})[schritt] ??= new Map()), a = Math.floor(s), f = s - a, t = performance.now(); if (M.size > 1200) M.clear();
		const hol = k => { let e = M.get(k); if (!e || t - e[1] > 3000) { e = [this.zugYGenau(L, k, L.weg.pose(k, this._zk || (this._zk = {})), schritt), t + (k % 7) * 150]; M.set(k, e); } return e[0]; };
		const y = hol(a); return f ? y + (hol(a + 1) - y) * f : y;
	}
	zugYGenau(L, s, p, schritt) {
		// auf Brückendeck oder hoch über dem Boden: Gleishöhe der Daten, keine Straßen-Einbettung
		let sum = 0, ws = 0; const o = this._zy || (this._zy = {});
		for (let k = -2; k <= 2; k++) { const w = 3 - Math.abs(k), ss = s + k * schritt, q = k ? L.weg.pose(ss, o) : p, gr = this.hy(q.x, q.z), auf = Math.max(this.deckAnteil(L, ss), Math.min(1, Math.max(0, (q.y - gr - 0.3) / 0.9))), y0 = q.y * auf + (bettY(q.y, gr) + this.hebeZug(L, ss, q.y, gr)) * (1 - auf), f = (1 - auf) * Math.max(this.flushAn(L, ss), this.strasseMittel(L, ss)); sum += w * (y0 * (1 - f) + (gr + 0.02 - SCHIENE_OK) * f); ws += w; }
		return sum / ws + SCHIENE_OK;
	}
	// wie im Streckenbau: liegt das Gleis über ±24 m fast durchgehend 0,25–1,9 m unter dem Weltboden, hebt sich der Zug zum Gelände
	hebeZug(L, s, y, gr) {
		const d0 = gr - y; if (d0 <= 0.25 || d0 >= 1.9) return 0;
		const o = this._hz || (this._hz = {}); let c = 0;
		for (let k = -6; k <= 6; k++) { const q = L.weg.pose(s + k * 5, o), d = this.hy(q.x, q.z) - q.y; if (d > 0.25 && d < 1.9) c++; }
		const fr = c / 13; return fr > 0.4 ? (gr + BETT - y) * Math.min(1, (fr - 0.4) * 2.5) : 0;
	}
	// Anteil Brückendeck entlang des Weges (±6 m gemittelt): weicher Übergang statt Sprung an der Deckkante
	deckAnteil(L, s) {
		if (!this.decks.length) return 0; const o = this._da || (this._da = {}); let n = 0;
		for (let k = -3; k <= 3; k++) { const q = L.weg.pose(s + k * 2, o); if (this.deckY(q.x, q.z) !== null) n++; }
		return n / 7;
	}
	deckY(x, z) {
		for (const q of this.decks) {
			const b = q.bb; if (x < b[0] - 0.3 || x > b[2] + 0.3 || z < b[1] - 0.3 || z > b[3] + 0.3) continue;
			for (const r of q.ringe) { let d = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) d = !d; if (d) return q.y; }
		}
		return null;
	}
	flushAn(L, s) { let w = 0; for (const e of L.ueb) { const d = Math.abs(s - e.sx); if (d < 15) w = Math.max(w, 1 - weich(5.5, 15, d)); } return w; }
	// ---------- Übergänge ----------
	updateUeb(kam, dt, St) {
		const nah = []; this.nahU = this.nahU || [];
		for (const q of this.U) {
			const d = Math.hypot(kam.x - q.u.x, kam.z - q.u.z);
			if (d < 420) {
				if (!q.dyn && this.stuecke.some(c => c.gruppe && Math.hypot(c.cx - q.u.x, c.cz - q.u.z) < c.halb + 20)) { q.dyn = uebBeweglich(q.u, q.I, this.hy, this.S); this.G0.add(q.dyn.g); }
				if (q.dyn) { q.dyn.g.visible = true; nah.push(q); }
				// Ziel: Lichter ab 27 s vor dem Zug, Schranke ab 18 s, bis der Zug 6 m hinter dem Übergang ist
				let li = false, ba = false;
				for (const e of q.zuege) { const z = e.z; if (!z.sichtbar || z.leg !== e.leg) continue; const dist = e.sx - z.s, tail = z.s - z.fz.laenge; if (dist > 0) { const tta = dist / Math.max(z.v, 2); if ((z.v > 1 || dist < 40) && tta < 27) li = true; if ((z.v > 1 || dist < 40) && tta < 18) ba = true; } else if (tail < e.sx + 6) { li = true; ba = true; } }
				q.lichter = li; q.baumZiel = ba ? 1 : 0;
				q.baum += klemme(q.baumZiel - q.baum, -dt / 6, dt / 6);
				// Baumstellung: 0 = offen (80° hoch), 1 = zu (waagerecht)
				if (q.dyn) {
					for (const bm of q.dyn.booms) bm.pivot.rotation.z = (1 - q.baum) * 1.39;
					if (q.dyn.hatBlink) { const ph = Math.floor(this.jetzt * 1.8) & 1; if (q.dyn.haloA) { q.dyn.haloA.visible = li && ph === 0; q.dyn.haloB.visible = li && ph === 1; } const ms = q.dyn.g.children.filter(o => o.isMesh && (o.material === this.S.an || o.material === this.S.aus)); if (ms.length >= 2) { ms[ms.length - 2].material = li && ph === 0 ? this.S.an : this.S.aus; ms[ms.length - 1].material = li && ph === 1 ? this.S.an : this.S.aus; } }
				}
			} else if (q.dyn) q.dyn.g.visible = false;
		}
		this.nahU = nah;
	}
}
