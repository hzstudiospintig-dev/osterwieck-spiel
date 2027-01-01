// Aral Osterwieck: das große Gebäude neben den Zapfsäulen als begehbares Ganzes (28.12.2026, Wunsch). Drei Räume auf einer Ebene:
//   A Aral Chill (Shop-Streifen): Café mit Theke, Laden, Sofas und Barhocker vor einer riesigen Glaswand
//   B Tuning-Garage (große Halle dahinter): Hebebühnen, Drehbühnen mit Autos, Sesselecke, Musik
//   C Tuningwerkstatt Osterwieck (Autohaus): Einfahrt durch das Tor im Turm, Tuning-Stelle, Ausstellung hinter den Schaufenstern
// Echt nach Luftbild, LoD2 und Street View: Umrisse, Höhen, Fassaden, Tore. Innen alles erfunden (Wunsch). Vorplatz und Tankdach: werkzeug/aral_bau.py.
// Maße im Gebäuderahmen: u nach Osten längs der Front, v nach Süden ins Haus, y über dem Hallenboden.
// Hier: Hülle, Wände, Böden, Licht, Sperren. Einrichtung: innen.js · Spieleinbau, Netz, Musik: aral.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Hof, rahmen, imVieleck } from '../hoefe/hof.js';
import { MASS } from '../hoefe/bau.js';
import { aralStoffe, stelleInnenlicht, TAFEL } from './stoff.js';
import { richteEin } from './innen.js';

export const DREH = 6.93, F = rahmen(-863.07, -142.5, DREH), Y0 = 0.02;
const U = p => p.map(([u, v]) => F(u, v)), GR = Math.PI / 180;
export const RAUM = { // Innenumrisse, Decken und Dächer
	A: { p: [[-40.2, 5], [-5.8, 5], [-5.8, 13.9], [-40.2, 13.9]], decke: 3.4, dach: 3.9 },
	B: { p: [[-40, 13.9], [-10.2, 13.9], [-10.2, 31.6], [-40, 31.6]], decke: 5.1, dach: 5.6 },
	C: { p: [[-5.35, -0.15], [9.5, -0.15], [15, 4.85], [15, 20.4], [10.2, 20.4], [10.2, 24.2], [-10.2, 24.2], [-10.2, 13.9], [-5.8, 13.9], [-5.8, 5], [-5.35, 5]], decke: 3.9, dach: 4.6 },
};
const WASCH = U([[-55, 13.9], [-40, 13.9], [-40, 31.6], [-55, 31.6]]);
const GRUND = [[-55.2, 13.7], [-40.4, 13.7], [-40.4, 4.8], [-5.8, 4.8], [-5.5, -0.35], [9.6, -0.35], [15.2, 4.7], [15.2, 20.6], [10.4, 20.6], [10.4, 24.4], [-10, 24.4], [-10, 31.8], [-55.2, 31.8]];
const SPERRE = { haus: true, oben: 2 };
// Punktlichter für Figuren und Autos im Haus: u, v, y, Stärke, Farbe (die nächsten drei nimmt die Talwiese)
const LICHTER = [[-35, 9.5, 2.9, 16, 0xfff1dc], [-22, 9.6, 2.9, 15, 0xffdfb4], [-11, 9.4, 2.9, 15, 0xffdfb4], [-33, 20, 4.4, 26, 0xe8f1ff], [-20, 20.2, 4.4, 26, 0xe8f1ff], [-26, 27.5, 4.4, 26, 0xe8f1ff], [-13.5, 27, 4, 16, 0xffd0a0], [-2.8, 18.8, 3.5, 24, 0xeef4ff], [6, 16, 3.5, 20, 0xeef4ff], [7.6, 5, 3.5, 24, 0xffffff], [-2.6, 6, 3.5, 18, 0xeef4ff]]
	.map(([u, v, y, staerke, farbe]) => { const [x, z] = F(u, v); return { p: new THREE.Vector3(x, Y0 + y, z), staerke, basis: staerke, farbe, weit: 13 }; });

export class Halle extends Hof {
	constructor(H) {
		super(H, 'aral', F(-20, 15), 46, [U(GRUND)]);
		this.lampen = []; this.tueren = []; this.punkte = []; this.teller = []; this.arme = []; this.rampen = []; this.buehnen = [];
		this.raum = Object.keys(RAUM).map(name => ({ name, ...RAUM[name], w: U(RAUM[name].p) }));
		this.flaeche(U([[-4.3, 16.3], [-1.3, 16.3], [-1.3, 21.7], [-4.3, 21.7]]), 'stein', () => Y0 + 0.006); // blaue Tuning-Stelle (innen.js)
		for (const r of this.raum) this.flaeche(r.w, 'stein', () => Y0);
		// Schwellen: draußen liegt der Hof gut 30 cm tiefer
		this.rampe([-38.3, 3.4], [-35.8, 3.4], [-35.8, 5.2], [-38.3, 5.2]); this.rampe([-5.3, -2.6], [-0.3, -2.6], [-0.3, 0.05], [-5.3, 0.05]); this.rampe([12.6, 0.5], [14.4, 2.15], [13.2, 3.5], [11.4, 1.85]);
	}
	rampe(a, b, c, d) { // a-b außen, c-d innen (rundherum); steigt vom Hof auf den Hallenboden
		const P = U([a, b, c, d]), [ax, az] = P[0], qx = P[3][0] - ax, qz = P[3][1] - az, q = qx * qx + qz * qz;
		const y = (x, z) => { const t = Math.min(1, Math.max(0, ((x - ax) * qx + (z - az) * qz) / q)); const g = this.H.grund(x, z) + 0.004; return Math.max(g, g * (1 - t) + Y0 * t); }; // grund = Oberkante des Pflasters
		this.flaeche(P, 'stein', y); this.rampen.push([P, y]);
	}
	klein() { return ['minimal', 'niedrig'].includes(this.stufe()); }
	// Dachhöhe über (x, z) oder null: Hubschrauber und Fallschirm landen auf dem Dach statt durch die Decke zu fallen
	dachBei(x, z) { for (const r of this.raum) if (imVieleck(x, z, r.w)) return Y0 + r.dach; return imVieleck(x, z, WASCH) ? Y0 + 5.6 : null; }
	boden(x, z, y) {
		if (!this.aktiv || !this.inBox(x, z)) return null;
		if (y > 3) { const d = this.dachBei(x, z); if (d !== null && y > d - 0.7) return { y: d, b: 'stein' }; }
		return super.boden(x, z);
	}
	blockiert(x, z, r, y) {
		if (!this.aktiv || !this.inBox(x, z, 3)) return null;
		if (y > 3) { const d = this.dachBei(x, z); if (d !== null && y > d - 0.7) return null; }
		const s = this.B.sperren.pruefe(x, z, r); if (s) return s;
		for (const b of this.buehnen) if (b.h < 1.5) { const [u, v] = F.zurueck(x, z); if (Math.abs(u - b.u) < 0.95 + r && Math.abs(v - b.v) < 2.2 + r) return SPERRE; } // Auto auf der Hebebühne steht unten
		return null;
	}
	// In welchem Raum liegt der Punkt? 'A' | 'B' | 'C' | ''
	drinnen(p) { if (!this.inBox(p.x, p.z) || p.y < Y0 - 0.5) return ''; for (const r of this.raum) if (p.y < Y0 + r.decke && imVieleck(p.x, p.z, r.w)) return r.name; return ''; }

	// ---------- Bau in Schritten ----------
	plan() {
		this.St = aralStoffe(this.api.renderer, this.klein());
		return [() => { this.aussen(); this.lege('aussen'); }, () => this.raeume(), ...richteEin(this), () => this.schattiere(), () => {
			const g = this.innenGruppe = this.lege('innen', false);
			g.traverse(o => { o.receiveShadow = false; if (o.name.endsWith('hauch')) o.renderOrder = 1; if (o.name.endsWith('scheibe')) o.renderOrder = 4; });
		}, () => this.schiebetueren()];
	}
	fertig() { this.H.fertig(this); }
	k(mat, u, v, y, l, b, h, farbe, o = {}) { const [x, z] = F(u, v); return this.B.kasten(mat, x, z, Y0 + y, l, b, h, DREH + (o.d || 0), farbe, o); }
	p3(u, v, y) { const [x, z] = F(u, v); return [x, Y0 + y, z]; }
	richtung(u, v) { return [F.l[0] * u + F.q[0] * v, 0, F.l[1] * u + F.q[1] * v]; } // Richtung im Gebäuderahmen → Welt
	// Tafel aus dem Schilderbild: Mitte (u, v), Unterkante y, Breite b, Höhe h; d = Blickrichtung (0 = nach Süden, 180 = zur Straße)
	tafel(name, u, v, y, b, h, d = 0, farbe = '#ffffff') {
		const c = Math.cos(d * GR), s = Math.sin(d * GR), P = (e, yy) => this.p3(u + e * c, v - e * s, yy), [u0, v0, u1, v1] = TAFEL[name];
		this.B.s('tafel').vier(P(-b / 2, y), P(b / 2, y), P(b / 2, y + h), P(-b / 2, y + h), [u0, v0], [u1, v0], [u1, v1], [u0, v1], farbe, this.richtung(s, c));
	}
	// liegendes Bild auf dem Boden (Schattenfleck, Pfeil)
	fleck(name, u, v, l, b, d = 0, y = 0.012, farbe = '#ffffff') {
		const c = Math.cos(d * GR), s = Math.sin(d * GR), P = (e, f) => this.p3(u + e * c + f * s, v - e * s + f * c, y), [u0, v0, u1, v1] = TAFEL[name];
		this.B.s('hauch').vier(P(-l / 2, b / 2), P(l / 2, b / 2), P(l / 2, -b / 2), P(-l / 2, -b / 2), [u0, v0], [u1, v0], [u1, v1], [u0, v1], farbe, [0, 1, 0]);
	}
	// Wandfläche; gemalte Innenstoffe werden in 1,6-m-Felder geteilt, damit das eingebackene Licht weich verläuft
	recht(mat, p, q, y0, y1, farbe, n) {
		if (y1 - y0 < 0.01) return;
		const l = Math.hypot(q[0] - p[0], q[1] - p[1]), innen = mat.startsWith('i_'), i = innen ? Math.ceil(l / 1.6) : 1, j = innen ? Math.ceil((y1 - y0) / 1.3) : 1, m = MASS[mat] || [1, 1], S = this.B.s(mat), nach = this.richtung(n[0], n[1]);
		for (let a = 0; a < i; a++) for (let b = 0; b < j; b++) {
			const s0 = a / i, s1 = (a + 1) / i, h0 = y0 + (y1 - y0) * b / j, h1 = y0 + (y1 - y0) * (b + 1) / j, P = (s, h) => this.p3(p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s, h), T = (s, h) => [s * l / m[0], h / m[1]];
			S.vier(P(s0, h0), P(s1, h0), P(s1, h1), P(s0, h1), T(s0, h0), T(s1, h0), T(s1, h1), T(s0, h1), farbe, nach);
		}
	}
	// Wand von p nach q: n = Außenrichtung, felder = [[bis, 'zu' | 'glas' | 'tuer', y0, y1], …] (bis = Meter ab p); aus/innen = { mat, farbe, y0, y1 } oder null
	wand(p, q, n, felder, aus, innen, o = {}) {
		const l = Math.hypot(q[0] - p[0], q[1] - p[1]), e = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], D = 0.1, P = (s, ab) => [p[0] + e[0] * s + n[0] * ab, p[1] + e[1] * s + n[1] * ab], dreh = Math.atan2(-e[1], e[0]) / GR, rf = o.rahmen || '#3b4046';
		const stab = (s, y, lang, hoch, tief = 0.24) => { const [u, v] = P(s, 0); this.k(o.rahmenMat || 'farbe', u, v, y, lang, tief, hoch, rf, { d: dreh, unten: 1 }); };
		const oben = Y0 + (o.oben || aus?.y1 || innen?.y1 || 4) + 0.3; let s0 = 0;
		for (const [bis, art, a = 0, b = 0] of felder) {
			const s1 = Math.min(bis, l);
			for (const [S, ab] of [[aus, D], [innen, -D]]) {
				if (!S) continue; const m = ab > 0 ? n : [-n[0], -n[1]], y0 = S.y0 || 0, teil = (u, w) => this.recht(S.mat, P(s0, ab), P(s1, ab), u, w, S.farbe, m);
				if (art === 'zu') teil(y0, S.y1); else { teil(y0, Math.min(a, S.y1)); teil(Math.max(b, y0), S.y1); }
			}
			if (art !== 'zu') { stab(s0 + 0.04, a, 0.08, b - a); stab(s1 - 0.04, a, 0.08, b - a); stab((s0 + s1) / 2, b - 0.08, s1 - s0, 0.08); }
			if (art === 'glas') {
				stab((s0 + s1) / 2, a, s1 - s0, 0.07); const c = Math.max(1, Math.round((s1 - s0) / (o.feld || 2.4)));
				for (let i = 1; i < c; i++) stab(s0 + (s1 - s0) * i / c, a, 0.06, b - a, 0.12);
				this.recht('scheibe', P(s0, 0), P(s1, 0), a, b, '#ffffff', n);
			}
			if (art !== 'tuer') { const A = F(...P(s0, 0)), Z = F(...P(s1, 0)); this.B.sperren.strecke(A[0], A[1], Z[0], Z[1], 0.12, { haus: true, oben }); }
			s0 = s1;
		}
		if (o.attika) { const [u, v] = P(l / 2, 0); this.k('farbe', u, v, o.attika, l + 0.24, 0.28, 0.24, '#c9cdd0', { d: dreh, unten: 1 }); }
	}

	// ---------- Hülle ----------
	aussen() {
		const W = this, weiss = { mat: 'fassade', farbe: '#ffffff' }, i = (farbe, y1, mat = 'i_farbe') => ({ mat, farbe, y1 }), tief = -0.7, hell = '#e9e4da', grau = '#c8ccd0', dunkel = '#50565d';
		// A: Shopfront nach Street View (Glas über weißer Brüstung, cremefarbener Sturz, blaues Band)
		W.wand([-40.2, 5], [-5.8, 5], [0, -1], [[0.5, 'zu'], [2.0, 'glas', 0.06, 2.7], [4.3, 'tuer', 0, 2.5], [5.8, 'glas', 0.06, 2.7], [28.0, 'glas', 0.82, 2.7], [29.4, 'zu'], [33.2, 'glas', 0.06, 2.7], [40, 'zu']], { mat: 'farbe', farbe: '#f4f4f1', y0: tief, y1: 3.9 }, i(hell, 3.4), { rahmen: '#e8eaeb', feld: 2.2, attika: 3.86 });
		W.k('farbe', -23, 4.9, 2.7, 34.5, 0.14, 0.28, '#efe6cf', { unten: 1 }); W.k('farbe', -23, 4.86, 2.98, 34.6, 0.34, 0.86, '#17469f', { unten: 1 }); W.k('strahl', -23, 4.68, 2.96, 34.6, 0.02, 0.05, '#3f8fff');
		W.tafel('store', -31.2, 4.66, 3.08, 3.4, 0.66, 180); W.tafel('chill', -20.5, 4.66, 3.05, 2.9, 0.72, 180);
		W.wand([-40.2, 13.9], [-40.2, 5], [-1, 0], [[9, 'zu']], { ...weiss, y0: tief, y1: 3.9 }, i('#d8c6ae', 3.4, 'i_ziegel'), { attika: 3.86 });
		// B: große Halle, weiße Trapezbleche; der Westteil ist die geschlossene Waschhalle
		W.wand([-55, 13.9], [-40.2, 13.9], [0, -1], [[15, 'zu']], { ...weiss, y0: tief, y1: 5.6 }, null, { attika: 5.56 });
		W.recht('fassade', [-40.2, 13.8], [-10.2, 13.8], 3.8, 5.6, weiss.farbe, [0, -1]); W.k('farbe', -25.2, 13.9, 5.56, 30.2, 0.28, 0.24, '#c9cdd0');
		W.wand([-55, 31.6], [-55, 13.9], [-1, 0], [[18, 'zu']], { ...weiss, y0: tief, y1: 5.6 }, null, { attika: 5.56 });
		W.wand([-10.2, 31.6], [-55, 31.6], [0, 1], [[3, 'zu'], [27, 'glas', 3.3, 4.3], [29.8, 'zu']], { ...weiss, y0: tief, y1: 5.6 }, i(dunkel, 5.1), { feld: 3 });
		W.wand([-40, 31.6], [-55, 31.6], [0, 1], [[15, 'zu']], { ...weiss, y0: tief, y1: 5.6 }, null); W.k('farbe', -32.6, 31.6, 5.56, 45, 0.28, 0.24, '#c9cdd0');
		W.wand([-10.2, 24.2], [-10.2, 31.6], [1, 0], [[8, 'zu']], { ...weiss, y0: tief, y1: 5.6 }, i(dunkel, 5.1), { attika: 5.56 });
		W.recht('fassade', [-10.1, 13.9], [-10.1, 24.2], 4.5, 5.6, weiss.farbe, [1, 0]); W.k('farbe', -10.2, 19, 5.56, 0.28, 10.6, 0.24, '#c9cdd0');
		// Westwand: kleines Gitter, Sektionaltor mit vier Reihen Fenstern, Waschtor „Textilwäsche“
		const west = (v, b, h, farbe) => W.k('farbe', -55.12, v, 0, 0.08, b, h, farbe);
		west(29.3, 1.3, 0.9, '#8d9398'); west(25.2, 3.7, 3.9, '#e6e8e9'); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) W.k('glas', -55.17, 23.9 + c * 0.87, 0.9 + r * 0.76, 0.03, 0.66, 0.46, '#6f8796');
		west(17.4, 4.1, 3.9, '#23282c'); for (let c = 0; c < 9; c++) W.k('farbe', -55.17, 15.6 + c * 0.45, 0, 0.03, 0.36, 3.1, c % 2 ? '#2c62a8' : '#c9382c');
		W.tafel('textil', -55.2, 17.4, 4.05, 3.0, 0.6, -90); W.tafel('hoehe', -55.2, 14.7, 2.4, 0.75, 0.5, -90);
		// C: Autohaus
		const cw = { ...weiss, y0: tief, y1: 4.6 }, ci = i(grau, 3.9);
		W.wand([-5.35, -0.15], [9.5, -0.15], [0, -1], [[0.35, 'zu'], [4.85, 'tuer', 0, 3.3], [5.6, 'zu'], [14.5, 'glas', 0.22, 3.0], [15, 'zu']], cw, ci, { rahmen: '#8b9196', feld: 2.9, attika: 4.56 });
		W.wand([9.5, -0.15], [15, 4.85], [0.673, -0.74], [[0.3, 'zu'], [2.4, 'glas', 0.06, 3.0], [4.9, 'tuer', 0, 2.6], [7.1, 'glas', 0.06, 3.0], [8, 'zu']], cw, ci, { rahmen: '#8b9196', attika: 4.56 });
		W.wand([15, 4.85], [15, 20.4], [1, 0], [[0.4, 'zu'], [6.4, 'glas', 0.22, 3.0], [16, 'zu']], cw, ci, { rahmen: '#8b9196', feld: 3, attika: 4.56 });
		W.wand([15, 20.4], [10.2, 20.4], [0, 1], [[5, 'zu']], cw, ci, { attika: 4.56 }); W.wand([10.2, 20.4], [10.2, 24.2], [1, 0], [[4, 'zu']], cw, ci, { attika: 4.56 });
		W.wand([10.2, 24.2], [-10.2, 24.2], [0, 1], [[21, 'zu']], cw, i(dunkel, 3.9), { attika: 4.56 });
		W.wand([-5.35, 5], [-5.35, -0.15], [-1, 0], [[6, 'zu']], cw, ci); W.recht('fassade', [-5.9, 5], [-5.9, 13.9], 3.8, 4.6, weiss.farbe, [-1, 0]); W.recht('fassade', [-10.2, 13.8], [-5.8, 13.8], 3.8, 4.6, weiss.farbe, [0, -1]);
		// Turm „Dialogannahme“ über dem Tor und die Schilder
		W.k('fassade', -2.78, 3.9, 4.4, 5.4, 8.3, 1.3, '#f3f4f3', { matOben: 'farbe', oben: '#7b7f82' }); W.k('farbe', -2.78, 3.9, 5.66, 5.5, 8.4, 0.12, '#c9cdd0', { matOben: 'farbe', oben: '#7b7f82' });
		W.tafel('dialog', -2.78, -0.32, 4.72, 3.6, 0.6, 180); W.tafel('autohaus', 4.6, -0.27, 3.6, 5.2, 0.65, 180); W.tafel('werk', -2.78, -0.3, 3.62, 4.7, 0.52, 180);
		// Glas-Zeltdach vor der abgeschrägten Ecke auf grauen Stützen
		const E = [[9.6, -0.3], [15.2, -0.3], [15.2, 4.8]], sp = W.p3(13.4, 1.4, 5.0);
		for (const [u, v] of [[9.9, -0.6], [15.2, -0.6], [15.6, 4.6]]) { const [x, z] = F(u, v); W.B.zyl('farbe', x, z, Y0 - 0.5, 0.08, 0.08, 4.0, 10, '#8b9196', { sperre: 1 }); }
		for (let a = 0; a < 3; a++) { const p = W.p3(...E[a], 3.5), q = W.p3(...E[(a + 1) % 3], 3.5); W.B.s('scheibe').drei(p, q, sp, [0, 0], [1, 0], [0.5, 1], '#cfe4ea', [0, 1, 0]); W.B.balken('farbe', p, q, 0.12, 0.12, '#8b9196'); W.B.balken('farbe', p, sp, 0.08, 0.08, '#8b9196'); }
		// Dächer: grau, Solarfelder und Lichtkuppeln nach Luftbild
		const dach = (p, y) => W.B.boden('farbe', U(p), () => Y0 + y, '#74787b', { teil: 9, y: 0 });
		dach(RAUM.A.p, 3.9); dach([[-55, 13.9], [-10.2, 13.9], [-10.2, 31.6], [-55, 31.6]], 5.6); dach(RAUM.C.p, 4.6);
		const solar = (u0, u1, v0, v1, y) => { const nu = Math.round((u1 - u0) / 1.1), nv = Math.round((v1 - v0) / 1.75); for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) W.k('glas', u0 + (a + 0.5) * 1.1, v0 + (b + 0.5) * 1.75, y + 0.08, 1.02, 1.66, 0.05, '#1a2638'); };
		solar(-53.3, -49, 16, 22.6, 5.6); solar(-45, -38, 19.2, 22.4, 5.6); solar(-50, -36.5, 23.4, 29.8, 5.6); solar(-35, -31, 16, 22.6, 5.6); solar(-25.5, -16.5, 15.4, 22.2, 5.6); solar(-34.6, -12, 23.6, 30, 5.6); solar(5, 14, 6, 11, 4.6); solar(-3, 11, 12, 20, 4.6);
		for (const [u, v, y] of [[-37.7, 16.8, 5.6], [-28, 16.8, 5.6], [-13, 17, 5.6], [-23, 8, 3.9], [-13.5, 9, 3.9], [2.4, 2.6, 4.6]]) W.k('farbe', u, v, y, 2.4, 1.2, 0.32, '#e8ebec');
		for (const [P, y] of W.rampen) W.B.boden('farbe', P, y, '#8b8880', { teil: 0.8, y: 0.004 });
	}
	raeume() {
		const W = this, B = W.B, bod = (mat, p, farbe) => B.boden(mat, U(p), () => Y0, farbe, { teil: 1.5, y: 0, mdreh: DREH }), schwarz = { rahmen: '#15171a', rahmenMat: 'i_farbe' };
		// Böden: Laden gefliest, Café mit Dielen, Garage und Werkstatt geschliffener Beton, Ausstellung Schachbrett
		bod('i_fliese', [[-40.2, 5], [-26, 5], [-26, 13.9], [-40.2, 13.9]], '#e6e3da'); bod('i_holz', [[-26, 5], [-5.8, 5], [-5.8, 13.9], [-26, 13.9]], '#ffffff');
		bod('i_beton', RAUM.B.p, '#d3d8de'); bod('i_beton', [[-5.35, -0.15], [0, -0.15], [0, 9.6], [15, 9.6], [15, 20.4], [10.2, 20.4], [10.2, 24.2], [-10.2, 24.2], [-10.2, 13.9], [-5.8, 13.9], [-5.8, 5], [-5.35, 5]], '#d3d8de');
		bod('i_schach', [[0, -0.15], [9.5, -0.15], [15, 4.85], [15, 9.6], [0, 9.6]], '#f2f3f4');
		const decke = (r, farbe) => { const S = B.s('i_farbe'), n0 = S.z; B.boden('i_farbe', U(r.p), () => Y0 + r.decke, farbe, { teil: 2.6, y: 0 }); for (let i = n0; i < S.z; i++) S.n[i * 3 + 1] = -1; };
		decke(RAUM.A, '#ded9cf'); decke(RAUM.B, '#33373c'); decke(RAUM.C, '#3c4147');
		// Riesige Glaswand Café | Garage mit Tür
		W.wand([-40.2, 13.9], [-10.2, 13.9], [0, -1], [[0.7, 'zu'], [26.2, 'glas', 0.12, 3.25], [28.4, 'tuer', 0, 2.5], [29.5, 'glas', 0.12, 3.25], [31, 'zu']], { mat: 'i_farbe', farbe: '#2a2d31', y1: 3.4 }, { mat: 'i_farbe', farbe: '#50565d', y1: 5.1 }, { ...schwarz, feld: 3.2, oben: 5.1 });
		W.wand([-10.2, 13.9], [-5.8, 13.9], [0, -1], [[5, 'zu']], { mat: 'i_leiste', farbe: '#ffffff', y1: 3.4 }, { mat: 'i_farbe', farbe: '#c8ccd0', y1: 3.9 });
		// Café | Werkstatt, Garage | Werkstatt (Durchgang und Fenster), Garage | Waschhalle
		W.wand([-5.8, 5], [-5.8, 13.9], [-1, 0], [[3, 'zu'], [5.2, 'tuer', 0, 2.5], [9, 'zu']], { mat: 'i_ziegel', farbe: '#e8dccb', y1: 3.4 }, { mat: 'i_farbe', farbe: '#c8ccd0', y1: 3.9 }, schwarz);
		W.wand([-10.2, 13.9], [-10.2, 24.2], [-1, 0], [[2.2, 'zu'], [4.6, 'tuer', 0, 2.6], [9.4, 'glas', 0.9, 3.1], [11, 'zu']], { mat: 'i_farbe', farbe: '#50565d', y1: 5.1 }, { mat: 'i_farbe', farbe: '#50565d', y1: 3.9 }, { ...schwarz, feld: 2.4 });
		W.wand([-40, 13.9], [-40, 31.6], [-1, 0], [[18, 'zu']], null, { mat: 'i_farbe', farbe: '#50565d', y1: 5.1 }, { oben: 5.6 });
	}
	lampe(u, v, y, k = 0.5, r = 4) { this.lampen.push([u, v, y, k, r * r]); }
	// Eingebackenes Licht: jede Ecke der Innenflächen bekommt Helligkeit aus Lage, Richtung und den Leuchten
	schattiere() {
		const L = this.lampen;
		for (const mat in this.B.S) {
			if (!mat.startsWith('i_')) continue; const S = this.B.S[mat];
			for (let i = 0; i < S.z; i++) {
				const [u, v] = F.zurueck(S.p[i * 3], S.p[i * 3 + 2]), y = S.p[i * 3 + 1] - Y0, nx = S.n[i * 3], ny = S.n[i * 3 + 1], nz = S.n[i * 3 + 2], nu = nx * F.l[0] + nz * F.l[1], nv = nx * F.q[0] + nz * F.q[1];
				let h = 0.4 + 0.08 * ny + 0.03 * nu;
				for (const [lu, lv, ly, k, r2] of L) { const a = lu - u, b = lv - v, c = ly - y, d2 = a * a + b * b + c * c; if (d2 > r2 * 9) continue; const w = (a * nu + c * ny + b * nv) / (Math.sqrt(d2) + 0.01); h += k * Math.max(0, 0.3 + 0.7 * w) / (1 + d2 / r2 * 1.6); }
				if (Math.abs(ny) < 0.5) h *= 0.74 + 0.26 * Math.min(1, Math.max(0, y) / 0.7); // unten an Wänden und Möbeln dunkler
				h = Math.min(1.12, h); S.c[i * 3] *= h; S.c[i * 3 + 1] *= h; S.c[i * 3 + 2] *= h;
			}
		}
	}

	// ---------- Schiebetüren aus Glas (Straße, Garage, Autohaus-Ecke) ----------
	schiebetueren() {
		const farbig = (geo, w) => { geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(w), 3)); return geo; };
		for (const [u, v, b, h, d] of [[-37.05, 4.98, 2.3, 2.42, 0], [-12.9, 13.9, 2.2, 2.42, 0], [12.2, 2.31, 2.5, 2.52, -42.3]]) {
			const [x, z] = F(u, v), g = new THREE.Group(); g.position.set(x, Y0 + 0.01, z); g.rotation.y = (DREH + d) * GR; this.gruppe.add(g);
			const t = { x, z, b, offen: 0, fl: [] }, glas = farbig(new THREE.PlaneGeometry(b / 2, h), 1), rahmen = farbig(mergeGeometries([-1, 1].flatMap(e => [new THREE.BoxGeometry(0.05, h, 0.05).translate(e * (b / 4 - 0.025), h / 2, 0), new THREE.BoxGeometry(b / 2, 0.06, 0.05).translate(0, e < 0 ? 0.03 : h - 0.03, 0)])), 0.35); // Rahmen als ein Gitter (Handy: weniger Zeichenaufrufe)
			for (const s of [-1, 1]) {
				const f = new THREE.Group(), gl = new THREE.Mesh(glas, this.St.scheibe); gl.position.y = h / 2; gl.renderOrder = 4; f.add(gl);
				f.add(new THREE.Mesh(rahmen, this.St.farbe));
				f.userData.s = s; g.add(f); t.fl.push(f);
			}
			this.tueren.push(t);
		}
	}

	// ---------- jedes Bild ----------
	update(dt, leute, d) {
		if (!this.gebaut) return; const nah = d < 130, a = this.api, kam = a.camera.position;
		this.innenGruppe.visible = nah; if (!nah) return;
		const nacht = Math.min(1, (a.welt.S?.laterne?.emissiveIntensity || 0) / 1.5), bel = a.renderer.toneMappingExposure; if (Math.abs(bel - (this.bel || 0)) > 0.004) { this.bel = bel; stelleInnenlicht(this.St, bel); this.St.fassade.emissiveIntensity = 0.2 * (1 - nacht); }
		for (const t of this.tueren) {
			const soll = leute.some(p => p.y < 3 && Math.hypot(p.x - t.x, p.z - t.z) < 3.1) ? 1 : 0;
			t.offen += (soll - t.offen) * Math.min(1, dt * 5);
			for (const f of t.fl) f.position.set(f.userData.s * (t.b / 4 + t.offen * (t.b / 2 - 0.12)), 0, -0.07 * t.offen);
		}
		if (d < 60) for (const l of LICHTER) if (l.p.distanceToSquared(kam) < 900) { l.staerke = l.basis * (1 + 1.8 * nacht); this.H.T.licht.push(l); }
	}
}
