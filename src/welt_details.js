// Details der Welt: große, markante Dinge, die im amtlichen Gebäudemodell fehlen oder dort falsch sind (Fermenter mit Haube,
// Silos, Schuppen und Hallen, Solarfelder, Fahrsilos, Masten, Schornsteine, Windräder, Tore und Netze auf Sportplätzen,
// Spielgeräte). Erkannt aus Höhenmodell, Luftbild und OpenStreetMap von werkzeug/details_erzeuge.py → daten/details/.
// Je Kachel höchstens zwei zusammengeführte Gitter mit Vertexfarben (gross = von weitem sichtbar, klein = nur nah), ein
// gemeinsamer Stoff, keine Bilder. Entfernungsgrenzen je Qualitätsstufe in WEITE; Kosten im Bild: eine Abstandsprüfung
// je Kachel alle 0,4 s. Zusammenstöße laufen wie bei den Sonderbauten über welt.blockiert() (welt.zellen).
//
// Einhängen in src/welt_amt.js (siehe Bericht):
//   import { Details } from './welt_details.js';
//   Welt.init (neben this.sonder = …):   this.details = new Details(this); await this.details.lade();
//   Welt.update():                       this.details?.update(kam);
//   baueSchritt() case 0, vor baueBoden: this.details?.bereinige(t, d);          // ersetzte LoD2-Häuser ausblenden
//   baueSchritt() default, nach sonder:  this.details?.baueKachel(t);
import * as THREE from 'three';
import { Pools } from './welt_pools.js';
import { Sportplaetze } from './welt_sportplatz.js';
import { bauSchuppen } from './welt_schuppen.js'; // Schuppen, Garagen, Container, kleine Hallen mit Toren und Fenstern (31.12.2026)

const GRAD = Math.PI / 180;
// Kompakte Ortsdaten je Kachel für leben.js (Fußgänger, Mülltonnen, Blumenkästen …): Hauswände [ox, oz, rx, rz, nx, nz, Breite] und die Ortsstraßen.
// Nur Kacheln mit mindestens 10 Häusern und Ortsstraßen (io); die Rohdaten der Kachel gibt welt_amt.js nach dem Bauen frei.
export const ORTSDATEN = new Map();
function merkeOrtsdaten(t) {
	try {
		const d = t.daten; if (!d || !d.haeuser || d.haeuser.length < 10 || !(d.wege || []).some(w => w.io)) return;
		const waende = [];
		for (const h of d.haeuser) for (const w of h.w || []) {
			if (!w.p || w.p.length < 6 || !w.o) continue; let b = 0; for (let i = 0; i < w.p.length; i += 2) b = Math.max(b, w.p[i]);
			if (b >= 2.4) waende.push([w.o[0], w.o[1], w.r[0], w.r[1], w.n[0], w.n[1], b]);
		}
		ORTSDATEN.set(t.nr, { wege: d.wege.filter(w => w.io), waende });
	} catch (e) { /* ohne Ortsdaten gibt es dort nur kein Leben */ }
}
// Sichtweite in Metern je Stufe: gross (Fermenter, Masten, Windräder, Solarfelder …) / klein (Schuppen, Tore, Spielgeräte); nie über die Sichtweite der Stufe
const WEITE = {
	minimal: { gross: 320, klein: 90 },
	niedrig: { gross: 480, klein: 170 },
	mittel: { gross: 720, klein: 320 },
	hoch: { gross: 1150, klein: 700 },
	ultra: { gross: 2000, klein: 1100 },
};
const GROSS = new Set(['gas', 'silo', 'mast', 'wind', 'solar', 'miete', 'turm']);

// Sammelt Flächen mit Vertexfarbe: Ort, Richtung, Farbe je Ecke.
export class Sammler {
	constructor() { this.pos = []; this.norm = []; this.farbe = []; this.idx = []; this.n = 0; this.c = new THREE.Color(); }
	// Dreieck a-b-c; „nach“ = ungefähre Außenrichtung (dreht die Reihenfolge bei Bedarf um)
	dreieck(a, b, c, farbe, nach = null) {
		const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
		let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
		const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
		let e = [a, b, c];
		if (nach && nx * nach[0] + ny * nach[1] + nz * nach[2] < 0) { e = [a, c, b]; nx = -nx; ny = -ny; nz = -nz; }
		const f = this.c.set(farbe), o = this.n;
		for (const p of e) { this.pos.push(p[0], p[1], p[2]); this.norm.push(nx, ny, nz); this.farbe.push(f.r, f.g, f.b); }
		this.idx.push(o, o + 1, o + 2); this.n += 3;
	}
	viereck(a, b, c, d, farbe, nach = null) { this.dreieck(a, b, c, farbe, nach); this.dreieck(a, c, d, farbe, nach); }
	gitter(stoff) {
		if (!this.n) return null;
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
		g.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.farbe, 3));
		g.setIndex(this.idx); g.computeBoundingSphere();
		const m = new THREE.Mesh(g, stoff); m.castShadow = true; m.receiveShadow = true;
		return m;
	}
}

// Kasten: Mitte (x, z), Länge l längs Drehung dr (Grad, 0 = Ost-West, wie in den Sonderbauten), Breite b, von y0 bis y1.
// Gibt die vier Ecken zurück. Dach: hf > 0 = Satteldach (First über die Länge, Höhe hf über der Traufe y1), sonst flach.
export function kasten(S, x, z, y0, y1, l, b, dr, fWand, fDach, hf = 0, ueber = 0) {
	const a = dr * GRAD, ex = Math.cos(a), ez = -Math.sin(a), qx = Math.sin(a), qz = Math.cos(a), hl = l / 2, hb = b / 2;
	const P = (u, v, y) => [x + ex * u + qx * v, y, z + ez * u + qz * v];
	for (const s of [-1, 1]) {
		S.viereck(P(-hl, s * hb, y0), P(hl, s * hb, y0), P(hl, s * hb, y1), P(-hl, s * hb, y1), fWand, [qx * s, 0, qz * s]);
		S.viereck(P(s * hl, -hb, y0), P(s * hl, hb, y0), P(s * hl, hb, y1), P(s * hl, -hb, y1), fWand, [ex * s, 0, ez * s]);
	}
	if (hf > 0.2) {
		const fy = y1 + hf, ue = ueber;
		for (const s of [-1, 1]) {
			S.viereck(P(-hl - ue, s * (hb + ue), y1 - ue * hf / hb), P(hl + ue, s * (hb + ue), y1 - ue * hf / hb), P(hl + ue, 0, fy), P(-hl - ue, 0, fy), fDach, [qx * s * hf / hb, 1, qz * s * hf / hb]);
			S.dreieck(P(s * hl, -hb, y1), P(s * hl, hb, y1), P(s * hl, 0, fy), fWand, [ex * s, 0, ez * s]);
		}
	} else {
		S.viereck(P(-hl - ueber, -hb - ueber, y1), P(hl + ueber, -hb - ueber, y1), P(hl + ueber, hb + ueber, y1), P(-hl - ueber, hb + ueber, y1), fDach, [0, 1, 0]);
	}
	return [P(-hl, -hb, 0), P(hl, -hb, 0), P(hl, hb, 0), P(-hl, hb, 0)].flatMap(p => [p[0], p[2]]);
}

// stehender Kegelstumpf/Zylinder: Radius r0 unten, r1 oben, von y0 bis y1, n Seiten
export function walze(S, x, z, y0, y1, r0, r1, farbe, n = 16, deckel = null) {
	for (let k = 0; k < n; k++) {
		const w0 = k / n * Math.PI * 2, w1 = (k + 1) / n * Math.PI * 2, wm = (w0 + w1) / 2;
		S.viereck([x + Math.cos(w0) * r0, y0, z + Math.sin(w0) * r0], [x + Math.cos(w1) * r0, y0, z + Math.sin(w1) * r0], [x + Math.cos(w1) * r1, y1, z + Math.sin(w1) * r1], [x + Math.cos(w0) * r1, y1, z + Math.sin(w0) * r1], farbe, [Math.cos(wm), 0, Math.sin(wm)]);
		if (deckel) S.dreieck([x, y1, z], [x + Math.cos(w0) * r1, y1, z + Math.sin(w0) * r1], [x + Math.cos(w1) * r1, y1, z + Math.sin(w1) * r1], deckel, [0, 1, 0]);
	}
}

// Haube (Kugelkappe) auf einem Zylinder: Grundkreis r auf Höhe y, Kappenhöhe hk
function haube(S, x, z, y, r, hk, farbe, n = 20, m = 4) {
	const R = (r * r + hk * hk) / (2 * hk), tm = Math.asin(Math.min(1, r / R)) * (hk > R ? -1 : 1), pt = (k, j) => {
		const t = (j / m) * Math.abs(tm), rr = R * Math.sin(t), w = k / n * Math.PI * 2;
		return [x + Math.cos(w) * rr, y + R * Math.cos(t) - (R - hk), z + Math.sin(w) * rr];
	};
	for (let k = 0; k < n; k++) for (let j = 0; j < m; j++) {
		const a = pt(k, j), b = pt(k + 1, j), c = pt(k + 1, j + 1), d = pt(k, j + 1), mi = pt(k + 0.5, j + 0.5);
		const nach = [mi[0] - x, mi[1] - (y - (R - hk)), mi[2] - z];
		if (j === 0) S.dreieck(a, c, d, farbe, nach); else S.viereck(a, b, c, d, farbe, nach);
	}
}

// schlanker Pfosten (Kasten mit quadratischem Querschnitt), von y0 bis y1
function pfosten(S, x, z, y0, y1, d, farbe) { kasten(S, x, z, y0, y1, d, d, 0, farbe, farbe); }

// Gittermast: vier Beine, schmaler nach oben, Ringe und – bei Strommasten – zwei Querträger
function gittermast(S, x, z, h, r, farbe, arme, b0 = 0) {
	const stufen = 6, f = (t) => r * (1 - 0.72 * t), dd = Math.max(0.12, r * 0.12);
	for (let s = 0; s < stufen; s++) {
		const t0 = s / stufen, t1 = (s + 1) / stufen, y0 = b0 + t0 * h, y1 = b0 + t1 * h, a0 = f(t0), a1 = f(t1);
		for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
			const p0 = [x + sx * a0, y0, z + sz * a0], p1 = [x + sx * a1, y1, z + sz * a1], q = [sx, 0, sz];
			S.viereck([p0[0] - dd, y0, p0[2] - dd], [p0[0] + dd, y0, p0[2] + dd], [p1[0] + dd, y1, p1[2] + dd], [p1[0] - dd, y1, p1[2] - dd], farbe, q);
			S.viereck([p0[0] - dd, y0, p0[2] + dd], [p0[0] + dd, y0, p0[2] - dd], [p1[0] + dd, y1, p1[2] - dd], [p1[0] - dd, y1, p1[2] + dd], farbe, q);
		}
		// Ringstrebe auf Höhe y1 (als dünner Kasten je Seite)
		for (const k of [0, 1]) kasten(S, x, z, y1 - dd, y1 + dd, 2 * a1, 2 * a1, k * 90, farbe, farbe);
	}
	if (arme) for (const t of [0.72, 0.88]) {
		const y = b0 + h * t, br = h * (t > 0.8 ? 0.2 : 0.26);
		kasten(S, x, z, y - 0.2, y + 0.2, br * 2, 0.5, 0, farbe, farbe);
		for (const sx of [-1, 1]) pfosten(S, x + sx * br, z, y - 1.4, y, 0.25, '#b9bec2');   // Isolatoren
	}
}

export class Details {
	constructor(welt) { this.welt = welt; this.index = null; this.kacheln = new Set(); this.aus = new Set(); this.baumweg = []; this.liste = []; this.zeit = 0; this.stoff = null; this.an = true; }

	async lade() {
		this.pools = new Pools(this.welt); await this.pools.lade();     // Pools in Gärten (08.12.2026), eigene Daten daten/orte/
		try {
			const a = await fetch('daten/details/index.json');
			if (!a.ok) return;
			this.index = await a.json();
		} catch (e) { console.warn('Details', e); return; }
		try { this.sport = new Sportplaetze(this.welt, this.index.plaetze); } catch (e) { console.warn('Sportplätze', e); } // 17.12.2026: Rasen, Linien, Tore, Flutlicht (welt_sportplatz.js)
		for (const [i, j] of this.index.kacheln || []) this.kacheln.add(i + ',' + j);
		this.aus = new Set(this.index.aus || []); this.baumweg = this.index.baumweg || [];
		this.stoff = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide });
		this.stoff.userData.geteilt = true;
	}

	// Vor dem Bau einer Kachel: Gebäude, die hier durch ein Detail ersetzt werden (Fermenter: LoD2 kennt nur einen glatten Zylinder), entfernen.
	bereinige(t, d) {
		if (this.aus.size && d.haeuser) d.haeuser = d.haeuser.filter(h => !this.aus.has(h.id));
		// Bäume/Büsche, die in Wirklichkeit Masten, Windräder oder Tornetze sind (hohe schmale Spitze im Höhenmodell), weglassen
		if (this.baumweg.length) {
			const K = this.welt.K, x0 = t.i * K, z0 = t.j * K, nah = this.baumweg.filter(b => b[0] > x0 - 8 && b[0] < x0 + K + 8 && b[1] > z0 - 8 && b[1] < z0 + K + 8);
			const siebe = (liste, breite) => {
				if (!nah.length || !liste || !liste.length || typeof liste[0] !== 'number') return liste;
				const neu = [];
				for (let n = 0; n < liste.length; n += breite) { const x = x0 + liste[n] / 10, z = z0 + liste[n + 1] / 10; if (!nah.some(b => Math.hypot(b[0] - x, b[1] - z) < b[2])) for (let k = 0; k < breite; k++) neu.push(liste[n + k]); }
				return neu;
			};
			d.baeume = siebe(d.baeume, 5); d.buesche = siebe(d.buesche, 3);
		}
	}

	baueKachel(t) {
		merkeOrtsdaten(t); // Leben in den Orten (leben.js): Wände und Wege merken, bevor welt_amt.js die Kachelrohdaten wegwirft
		this.pools?.baueKachel(t);
		if (!this.index || !this.kacheln.has(t.i + ',' + t.j)) return;
		t.wegPunkte = (t.daten?.wege || []).filter(w => w.k !== 'footway' && w.k !== 'path' && w.k !== 'steps').map(w => w.p); // für die Vorderseite der Schuppen, nach dem Bau wieder weg
		fetch(`daten/details/d_${t.i}_${t.j}.json`).then(a => a.ok ? a.json() : null).then(d => {
			if (!d || t.weg || this.welt.kacheln.get(t.nr) !== t) return;
			this.baue(t, d.o); t.wegPunkte = null;
		}).catch(e => console.warn('Details', t.i, t.j, e));
	}

	baue(t, objekte) {
		const w = this.welt, gross = new Sammler(), klein = new Sammler(), K = w.K;
		const sperre = (ring, oben) => {
			const box = [Infinity, Infinity, -Infinity, -Infinity];
			for (let i = 0; i < ring.length; i += 2) { box[0] = Math.min(box[0], ring[i]); box[1] = Math.min(box[1], ring[i + 1]); box[2] = Math.max(box[2], ring[i]); box[3] = Math.max(box[3], ring[i + 1]); }
			const eintrag = { f: [ring], box, oben, kachel: t.nr, detail: true };
			for (let cx = Math.floor((box[0] - 2) / 20); cx <= Math.floor((box[2] + 2) / 20); cx++) for (let cz = Math.floor((box[1] - 2) / 20); cz <= Math.floor((box[3] + 2) / 20); cz++) {
				const k = cx + ',' + cz; if (!w.zellen.has(k)) w.zellen.set(k, []); w.zellen.get(k).push(eintrag); t.zellen.add(k);
			}
		};
		const kreis = (x, z, r) => { const p = []; for (let k = 0; k < 8; k++) p.push(x + Math.cos(k / 8 * Math.PI * 2) * r, z + Math.sin(k / 8 * Math.PI * 2) * r); return p; };
		for (const o of objekte) {
			if (this.sport && ((o.a === 'tor' && this.sport.aufFussball(o.x, o.z, 8)) || (o.a === 'mast' && o.k === 'licht' && this.sport.aufFussball(o.x, o.z, 30)))) continue; // Fußballplatz: Tore und Flutlicht baut welt_sportplatz.js
			if (o.a === 'mast' && this.welt.freileitung?.ersetzt?.has(o.x + ',' + o.z)) continue; // steht als Leitungsmast in welt_freileitung.js (31.12.2026)
			const S = GROSS.has(o.a) ? gross : klein;
			const fuss = w.hoehe(o.x, o.z);                       // Fuß auf dem gezeichneten Gelände
			const tief = fuss - 0.6;                              // etwas im Boden, damit am Hang nichts schwebt
			switch (o.a) {
				case 'gas': {                                      // Fermenter / Gasspeicher: Betonzylinder mit Haube
					walze(S, o.x, o.z, tief, fuss + o.hw, o.r, o.r, o.fw, 20);
					walze(S, o.x, o.z, fuss + o.hw - 0.35, fuss + o.hw + 0.05, o.r + 0.12, o.r + 0.12, '#6f7673', 20);   // Haltering der Folie
					haube(S, o.x, o.z, fuss + o.hw, o.r, o.hk, o.fk);
					sperre(kreis(o.x, o.z, o.r), fuss + o.hw + o.hk + 1);
					break;
				}
				case 'silo': {
					walze(S, o.x, o.z, tief, fuss + o.h, o.r, o.r, o.fw, 14, o.fd);
					sperre(kreis(o.x, o.z, o.r), fuss + o.h + 1);
					break;
				}
				case 'schuppen': {
					const ring = bauSchuppen(S, kasten, o, w, t.wegPunkte || [], !['minimal', 'niedrig'].includes(w.letzteStufe?.name));
					sperre(ring, fuss + o.hw + o.hf + 1);
					break;
				}
				case 'miete': case 'mauer': {
					const f = o.f, dunkel = new THREE.Color(f).multiplyScalar(0.72).getStyle();
					const ring = kasten(S, o.x, o.z, tief, fuss + o.h, o.l, o.b, o.dr, o.a === 'miete' ? dunkel : f, f);
					sperre(ring, fuss + o.h + 1);
					break;
				}
				case 'solar': {                                    // geneigte Tafel: tiefe Kante unten, hohe Kante oben
					const a = o.dr * GRAD, ex = Math.cos(a), ez = -Math.sin(a), ux = o.up[0], uz = o.up[1], hl = o.l / 2, hb = o.b / 2;
					const P = (u, v, y) => [o.x + ex * u + ux * v, fuss + y, o.z + ez * u + uz * v];
					const lo = o.lo, hi = o.h;
					S.viereck(P(-hl, -hb, lo), P(hl, -hb, lo), P(hl, hb, hi), P(-hl, hb, hi), '#2b3850', [ux * (hi - lo), o.b, uz * (hi - lo)]);
					S.viereck(P(-hl, -hb, lo - 0.05), P(hl, -hb, lo - 0.05), P(hl, hb, hi - 0.05), P(-hl, hb, hi - 0.05), '#5b6166', [-ux * (hi - lo), -o.b, -uz * (hi - lo)]);
					const n = Math.max(2, Math.round(o.l / 5));
					for (let k = 0; k <= n; k++) pfosten(S, o.x + ex * (-hl + o.l * k / n) - ux * hb * 0.8, o.z + ez * (-hl + o.l * k / n) - uz * hb * 0.8, fuss, fuss + lo + 0.1, 0.12, '#9a9fa3');
					sperre(P(-hl, -hb, 0).filter((_, i) => i !== 1).concat(P(hl, -hb, 0).filter((_, i) => i !== 1), P(hl, hb, 0).filter((_, i) => i !== 1), P(-hl, hb, 0).filter((_, i) => i !== 1)), fuss + hi + 0.5);
					break;
				}
				case 'mast': {
					const k = o.k;
					if (k === 'gitter') gittermast(S, o.x, o.z, o.h, Math.min(o.r, o.h * 0.06 + 0.4), o.f, o.h < 90 && o.r > 1, tief);
					else if (k === 'schlot') walze(S, o.x, o.z, tief, fuss + o.h, o.r, o.r * 0.7, '#a58a7a', 14, '#3d3d3d');
					else {                                          // Rohrmast / Flutlichtmast
						walze(S, o.x, o.z, tief, fuss + o.h, Math.max(0.2, o.r), Math.max(0.12, o.r * 0.6), o.f, 8);
						if (k === 'licht') kasten(S, o.x, o.z, fuss + o.h - 0.3, fuss + o.h + 0.4, 2.2, 0.5, 0, '#4a4d50', '#f2f2e8');
					}
					sperre(kreis(o.x, o.z, Math.max(0.5, o.r)), fuss + o.h);
					break;
				}
				case 'wind': {
					const hub = o.h - (o.rr ? 0 : 0), r0 = Math.max(1.4, hub * 0.03), turm = hub - 1.5;
					walze(S, o.x, o.z, tief, fuss + turm, r0, r0 * 0.55, '#e3e5e4', 12);
					const rr = o.rr || hub * 0.5, n = 3, w0 = (o.x * 7 + o.z * 3) % 6.28, sk = Math.min(1, Math.max(0.3, rr / 30));      // kleine Anlagen: kleinere Gondel
					kasten(S, o.x, o.z, fuss + turm - 0.2 * sk, fuss + turm + 2.4 * sk, 6.5 * sk, 2.4 * sk, 0, '#d8dad9', '#d8dad9');
					for (let b = 0; b < n; b++) {                  // Flügel in einer Ebene vor der Gondel (Blick nach Westen)
						const wa = w0 + b * 2 * Math.PI / n, ex = Math.cos(wa), ey = Math.sin(wa), cx = o.x - 3.4, cy = fuss + turm + 1.2;
						S.dreieck([cx, cy, o.z - 0.35], [cx, cy, o.z + 0.35], [cx - 0.2, cy + ey * rr, o.z + ex * rr], '#ebeceb', [-1, 0, 0]);
						S.dreieck([cx, cy, o.z - 0.35], [cx, cy, o.z + 0.35], [cx - 0.2, cy + ey * rr, o.z + ex * rr], '#ebeceb', [1, 0, 0]);
					}
					sperre(kreis(o.x, o.z, r0), fuss + turm);
					break;
				}
				case 'platz': this.platz(S, o, w); break;
				case 'tor': {                                      // Fußballtor nach Lage, Breite und Tiefe aus dem Luftbild
					const hoch = o.br >= 7 ? 2.44 : o.br >= 5 ? 2.0 : 1.5, tf = Math.max(1.0, o.tf), hb = o.br / 2, nx = o.nach[0], nz = o.nach[1], a = o.dr * GRAD, ex = Math.cos(a), ez = -Math.sin(a);
					const P = (u, v, y) => [o.x + ex * u + nx * v, y, o.z + ez * u + nz * v];       // u quer (Breite), v zur Platzmitte
					const [x1, , z1] = P(-hb, tf / 2, 0), [x2, , z2] = P(hb, tf / 2, 0), [b1x, , b1z] = P(-hb, -tf / 2, 0), [b2x, , b2z] = P(hb, -tf / 2, 0);
					const y1 = w.hoehe(x1, z1), y2 = w.hoehe(x2, z2), y = Math.max(y1, y2), W = '#f1f1ec', N = '#cfd3cc';
					kasten(S, x1, z1, y - 0.1, y + hoch, 0.12, 0.12, 0, W, W); kasten(S, x2, z2, y - 0.1, y + hoch, 0.12, 0.12, 0, W, W);
					kasten(S, (x1 + x2) / 2, (z1 + z2) / 2, y + hoch - 0.06, y + hoch + 0.06, o.br, 0.12, o.dr, W, W);
					S.viereck([b1x, y, b1z], [b2x, y, b2z], [b2x, y + hoch * 0.7, b2z], [b1x, y + hoch * 0.7, b1z], N);            // Rückwand
					S.viereck([x1, y + hoch, z1], [x2, y + hoch, z2], [b2x, y + hoch * 0.7, b2z], [b1x, y + hoch * 0.7, b1z], N);  // Dach
					S.viereck([x1, y, z1], [b1x, y, b1z], [b1x, y + hoch * 0.7, b1z], [x1, y + hoch, z1], N);                      // Seiten
					S.viereck([x2, y, z2], [b2x, y, b2z], [b2x, y + hoch * 0.7, b2z], [x2, y + hoch, z2], N);
					break;
				}
				case 'geraet': {
					const f = o.f, hh = o.h;
					for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pfosten(S, o.x + (sx * o.l / 2 * 0.85) * Math.cos(o.dr * GRAD) + (sz * o.b / 2 * 0.85) * Math.sin(o.dr * GRAD), o.z - (sx * o.l / 2 * 0.85) * Math.sin(o.dr * GRAD) + (sz * o.b / 2 * 0.85) * Math.cos(o.dr * GRAD), tief, fuss + hh, 0.14, '#7a6a55');
					kasten(S, o.x, o.z, fuss + hh * 0.72, fuss + hh * 0.8, o.l, o.b, o.dr, f, f);
					break;
				}
			}
		}
		for (const [S, art] of [[gross, 'gross'], [klein, 'klein']]) {
			const m = S.gitter(this.stoff); if (!m) continue;
			m.userData.detail = art; m.visible = false; t.gruppe.add(m);
			this.liste.push({ t, m, art });
		}
		this.zeit = 0;     // Sichtbarkeit sofort neu bestimmen
	}

	// Sportplätze: Tore (Fußball), Netz (Tennis), Körbe (Basketball). Linien liegen schon im Luftbild und werden nicht noch einmal gemalt.
	platz(S, o, w) {
		const a = o.dr * GRAD, ex = Math.cos(a), ez = -Math.sin(a), qx = Math.sin(a), qz = Math.cos(a);
		const P = (u, v) => { const x = o.x + ex * u + qx * v, z = o.z + ez * u + qz * v; return [x, z, w.hoehe(x, z)]; };
		if (o.k === 'soccer') {
			// Tore stehen als eigene Einträge (art 'tor'): sie sind im Luftbild zu sehen. Linien liegen schon im Luftbild.
		} else if (o.k === 'tennis') {
			const [x1, z1, y1] = P(0, -o.b / 2), [x2, z2, y2] = P(0, o.b / 2), y = Math.max(y1, y2);
			S.viereck([x1, y, z1], [x2, y, z2], [x2, y + 0.91, z2], [x1, y + 0.91, z1], '#35393a');
			S.viereck([x1, y + 0.86, z1], [x2, y + 0.86, z2], [x2, y + 0.93, z2], [x1, y + 0.93, z1], '#f4f4f0');
			kasten(S, x1, z1, y, y + 1.07, 0.1, 0.1, 0, '#555b5e', '#555b5e'); kasten(S, x2, z2, y, y + 1.07, 0.1, 0.1, 0, '#555b5e', '#555b5e');
		} else if (o.k === 'basketball') {
			for (const s of [-1, 1]) {
				const [x, z, y] = P(s * (o.l / 2 - 1.0), 0), [xp, zp] = P(s * (o.l / 2 + 0.2), 0);
				kasten(S, xp, zp, y, y + 3.2, 0.15, 0.15, 0, '#5d6366', '#5d6366');
				kasten(S, x + s * 0.0, z, y + 2.9, y + 3.95, 0.05, 1.8, o.dr + 90, '#f0f0f0', '#f0f0f0');
				kasten(S, x - s * 0.25, z, y + 3.03, y + 3.07, 0.45, 0.45, 0, '#d9541e', '#d9541e');
			}
		}
	}

	// Sichtbarkeit nach Abstand zur Kamera (Stufe: welt.letzteStufe.name), alle 0,4 s
	update(kam) {
		this.sport?.update(kam);
		if (!this.liste.length) return;
		const jetzt = performance.now();
		if (jetzt - this.zeit < 400) return;
		this.zeit = jetzt;
		const W = WEITE[this.welt.letzteStufe?.name] || WEITE.mittel, weit = this.welt.weit || 1000, K = this.welt.K;
		for (let n = this.liste.length - 1; n >= 0; n--) {
			const e = this.liste[n];
			if (e.t.weg) { this.liste.splice(n, 1); continue; }
			const x0 = e.t.i * K, z0 = e.t.j * K, dx = Math.max(x0 - kam.x, 0, kam.x - (x0 + K)), dz = Math.max(z0 - kam.z, 0, kam.z - (z0 + K));
			e.m.visible = this.an && Math.hypot(dx, dz) < Math.min(W[e.art], weit);
		}
	}
}
