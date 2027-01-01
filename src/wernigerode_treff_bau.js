// Wernigerode, Treffpunkt Dornbergsweg: Baukasten (31.12.2026). Alles im örtlichen Rahmen F eines Betriebs: u längs, v quer, Höhen y über dem Hofboden g (Hofboden ist eben).
// Ein Kontext Z trägt: S (Stoffe), M (Sammler für alles Feste), hy(x, z) (Gelände), sperren (Kollision), flaechen (Lauf-/Fahrflächen), lichter (Punktlichter für Figuren/Autos),
// pois (Stellen zum Mitmachen), dyn (bewegte Teile). Die Betriebe schreiben nur hierher, Zusammenfügen und Einhängen macht wernigerode_treff.js.
import * as THREE from 'three';
import { Sam } from './brocken_geo.js';
import { Sperren } from './hoefe/bau.js';
import { rahmen, imVieleck } from './hoefe/hof.js';
import { pflasterGeo } from './wernigerode_teile.js';
import { SCHILD } from './wernigerode_treff_stoffe.js';

export { rahmen, imVieleck };
export const GR = Math.PI / 180;
export const B_ASPHALT = 1, B_KOPF = 2, B_PFLASTER = 3, B_SCHOTTER = 4, B_WIESE = 7;

// Sammler, der seltene Oberflächen auf wenige zurückführt (weniger Zeichenaufrufe): glänzende/metallische Teile, Beton, Holz usw. werden einfarbige „farbe“-Flächen
const ERS = { metall: ['farbe', null], lack: ['farbe', null], gummi: ['farbe', null], beton: ['farbe', 0xb4b3ad], trapez: ['farbe', 0xc4c8cb], putzbraun: ['farbe', 0xa8603a], holz: ['farbe', 0x9c6e48], fallschutz: ['farbe', 0x4f6f4f], fliese: ['farbe', 0xd0d1cc], platte: ['pflaster', null, 0.62] };
const _c = new THREE.Color();
export class SamE extends Sam {
	geo(mat, g, matrix = null, farbe = 0xffffff) {
		const r = ERS[mat]; if (r) { mat = r[0]; if (farbe === 0xffffff && r[1] != null) farbe = r[1]; else if (r[2]) { _c.set(farbe).multiplyScalar(r[2]); farbe = _c.getHex(); } }
		return super.geo(mat, g, matrix, farbe);
	}
}
export class Kontext {
	constructor(S, hy, welt) {
		this.S = S; this.hy = hy; this.welt = welt; this.M = new SamE(S); this.sperren = new Sperren(); this.flaechen = []; this.lichter = []; this.pois = []; this.dyn = []; this.sitze = []; this.autos = [];
		this.baeume = []; this.entfernen = []; this.n = { dreieck: 0 };
	}
}

// Rahmen mit Hilfsfunktionen. mitte = [x, z], dreh in Grad (wie hoefe/hof.js rahmen), g = Hofboden (Höhe ü. Modell)
export class Ort {
	constructor(Z, name, x0, z0, dreh, g) {
		this.Z = Z; this.name = name; this.F = rahmen(x0, z0, dreh); this.dreh = dreh; this.ry = dreh * GR; this.g = g; this.M = Z.M; this.S = Z.S;
	}
	p(u, v, y = 0) { const [x, z] = this.F(u, v); return [x, this.g + y, z]; }
	xz(u, v) { return this.F(u, v); }
	zurueck(x, z) { return this.F.zurueck(x, z); }
	// Richtung (u, v) → Welt (x, z)
	r(u, v) { return [this.F.l[0] * u + this.F.q[0] * v, this.F.l[1] * u + this.F.q[1] * v]; }
	// ---------- Körper ----------
	// Kasten: Mitte (u, v), Unterkante y0, Länge l (längs u), Breite b (längs v), Höhe h, Drehung d (Grad im Rahmen)
	kasten(mat, u, v, y0, l, b, h, farbe = 0xffffff, d = 0, o = {}) {
		const [x, z] = this.F(u, v); this.M.box(mat, x, this.g + y0 + h / 2, z, l, h, b, (this.dreh + d) * GR, farbe);
		if (o.sperre) this.sperre(u, v, l, b, d, o.sperre === true ? y0 + h : o.sperre);
	}
	// Zylinder stehend; Achse waagerecht mit achse 'u' | 'v'
	zyl(mat, u, v, y0, r0, r1, h, farbe = 0xffffff, seg = 12, o = {}) { const [x, z] = this.F(u, v); this.M.cyl(mat, x, this.g + y0, z, r0, r1, h, seg, farbe, false, this.ry); if (o.sperre) this.Z.sperren.kreis(x, z, Math.max(r0, r1), { haus: true, oben: this.g + y0 + h }); }
	// waagerechtes Rohr (Achse längs u oder v), Mitte (u, v, y), Radius r, Länge l; r1 = Radius am anderen Ende (Kegel)
	rohr(mat, u, v, y, r, l, achse = 'u', farbe = 0xffffff, seg = 10, r1 = r) {
		const [x, z] = this.F(u, v), g = new THREE.CylinderGeometry(r1, r, l, seg, 1, false); g.rotateZ(Math.PI / 2);
		this.M.geo(mat, g, this.M.mx(x, this.g + y, z, this.ry + (achse === 'v' ? Math.PI / 2 : 0)), farbe);
	}
	kugel(mat, u, v, y, r, farbe = 0xffffff, seg = 12, sy = 1) { const [x, z] = this.F(u, v); this.M.kugel(mat, x, this.g + y, z, r, seg, farbe, sy); }
	// Viereck aus vier Punkten (u, v, y); Reihenfolge gegen den Uhrzeigersinn von der Blickseite; uv in Bildkoordinaten
	vier(mat, a, b, c, d, ua = [0, 0], ub = [1, 0], uc = [1, 1], ud = [0, 1], farbe = 0xffffff) { this.M.vier(mat, this.p(...a), this.p(...b), this.p(...c), this.p(...d), ua, ub, uc, ud, farbe); }
	// Wand-/Schildfläche: senkrechte Fläche längs u (nach Blick: n = +1 schaut nach +v, -1 nach -v) von u0 bis u1, y0 bis y1 bei v
	wand(mat, v, u0, u1, y0, y1, n = 1, farbe = 0xffffff, mass = 1) { const L = Math.abs(u1 - u0), Hh = y1 - y0;
		if (n > 0) this.vier(mat, [u1, v, y0], [u0, v, y0], [u0, v, y1], [u1, v, y1], [L / mass, 0], [0, 0], [0, Hh / mass], [L / mass, Hh / mass], farbe);
		else this.vier(mat, [u0, v, y0], [u1, v, y0], [u1, v, y1], [u0, v, y1], [0, 0], [L / mass, 0], [L / mass, Hh / mass], [0, Hh / mass], farbe); }
	// Wand längs v (Stirnwand) bei u; n = +1 schaut nach +u
	stirn(mat, u, v0, v1, y0, y1, n = 1, farbe = 0xffffff, mass = 1) { const L = Math.abs(v1 - v0), Hh = y1 - y0;
		if (n > 0) this.vier(mat, [u, v0, y0], [u, v1, y0], [u, v1, y1], [u, v0, y1], [0, 0], [L / mass, 0], [L / mass, Hh / mass], [0, Hh / mass], farbe);
		else this.vier(mat, [u, v1, y0], [u, v0, y0], [u, v0, y1], [u, v1, y1], [0, 0], [L / mass, 0], [L / mass, Hh / mass], [0, Hh / mass], farbe); }
	// Boden-/Deckenfläche (waagerecht) als Rechteck; oben = Blick von oben
	platte(mat, u0, u1, v0, v1, y, oben = true, farbe = 0xffffff, mass = 1) { const A = [u0, v0, y], Bq = [u1, v0, y], C = [u1, v1, y], Dp = [u0, v1, y], L = (u1 - u0) / mass, W = (v1 - v0) / mass;
		if (oben) this.vier(mat, A, Dp, C, Bq, [0, 0], [0, W], [L, W], [L, 0], farbe); else this.vier(mat, A, Bq, C, Dp, [0, 0], [L, 0], [L, W], [0, W], farbe); }
	// ---------- Schilder (Schilderbild) ----------
	// Tafel: Mitte (u, v), Unterkante y, Breite b, Höhe h, Blick n (+1 nach +v, −1 nach −v, ±2 nach ±u)
	schild(name, u, v, y, b, h, n = 1, farbe = 0xffffff, drehAus = 0) {
		if (!SCHILD[name]) { console.warn('Schild fehlt', name); return; } const [u0, v0, u1, v1] = SCHILD[name];
		const pts = n === 1 ? [[u - b / 2, v, y], [u + b / 2, v, y], [u + b / 2, v, y + h], [u - b / 2, v, y + h]] : n === -1 ? [[u + b / 2, v, y], [u - b / 2, v, y], [u - b / 2, v, y + h], [u + b / 2, v, y + h]]
			: n === 2 ? [[u, v + b / 2, y], [u, v - b / 2, y], [u, v - b / 2, y + h], [u, v + b / 2, y + h]] : [[u, v - b / 2, y], [u, v + b / 2, y], [u, v + b / 2, y + h], [u, v - b / 2, y + h]];
		this.M.vier('schild', ...pts.map(q => this.p(...q)), [u0, v0], [u1, v0], [u1, v1], [u0, v1], farbe);
	}
	// Dreieck aus drei Punkten (u, v, y); Bild in Metern (ua, ub, uc)
	tri(mat, a, b, c, ua, ub, uc, farbe = 0xffffff) { this.M.tri(mat, this.p(...a), this.p(...b), this.p(...c), ua, ub, uc, farbe); }
	// Walmdach über einem Rechteck: Traufe yT, First yF, Überstand o; 45°-Grate. Bild: Meter längs der Traufe und längs der Schräge
	walmdach(mat, u0, u1, v0, v1, yT, yF, o = 0.5, farbe = 0xffffff) {
		const hw = (v1 - v0) / 2 + o, vm = (v0 + v1) / 2, pitch = (yF - yT) / (hw - o), ye = yT - o * pitch, sl = Math.hypot(hw, yF - ye), a = u0 - o, b = u1 + o;
		this.vier(mat, [a, v0 - o, ye], [b, v0 - o, ye], [b - hw, vm, yF], [a + hw, vm, yF], [0, 0], [b - a, 0], [b - a - hw, sl], [hw, sl], farbe);
		this.vier(mat, [b, v1 + o, ye], [a, v1 + o, ye], [a + hw, vm, yF], [b - hw, vm, yF], [0, 0], [b - a, 0], [b - a - hw, sl], [hw, sl], farbe);
		const sh = Math.hypot(hw, yF - ye);
		this.tri(mat, [a, v1 + o, ye], [a, v0 - o, ye], [a + hw, vm, yF], [0, 0], [2 * hw, 0], [hw, sh], farbe);
		this.tri(mat, [b, v0 - o, ye], [b, v1 + o, ye], [b - hw, vm, yF], [0, 0], [2 * hw, 0], [hw, sh], farbe);
		return { ye, hw };
	}
	// Satteldach mit Giebel an den u-Enden: First längs u
	satteldach(mat, u0, u1, v0, v1, yT, yF, o = 0.4, farbe = 0xffffff) {
		const hw = (v1 - v0) / 2 + o, vm = (v0 + v1) / 2, pitch = (yF - yT) / (hw - o), ye = yT - o * pitch, sl = Math.hypot(hw, yF - ye), a = u0 - o, b = u1 + o;
		this.vier(mat, [a, v0 - o, ye], [b, v0 - o, ye], [b, vm, yF], [a, vm, yF], [0, 0], [b - a, 0], [b - a, sl], [0, sl], farbe);
		this.vier(mat, [b, v1 + o, ye], [a, v1 + o, ye], [a, vm, yF], [b, vm, yF], [0, 0], [b - a, 0], [b - a, sl], [0, sl], farbe);
		return { ye };
	}
	// Kasten mit Verdrehung: rz = um die Blickachse (v) in Grad (Raute: 45), rx = um die Längsachse (u)
	kastenR(mat, u, v, y0, l, b, h, farbe = 0xffffff, rz = 0, rx = 0) { const [x, z] = this.F(u, v); this.M.box(mat, x, this.g + y0 + h / 2, z, l, h, b, this.ry, farbe, rx * GR, rz * GR); }
	// freies Viereck aus vier Punkten (u, v, y) ohne Bild
	quad(mat, a, b, c, d, farbe = 0xffffff) { this.vier(mat, a, b, c, d, [0, 0], [1, 0], [1, 1], [0, 1], farbe); }
	// Schild auf vier freien Punkten (links unten, rechts unten, rechts oben, links oben)
	schildP(name, a, b, c, d, farbe = 0xffffff) { const t = SCHILD[name]; if (!t) { console.warn('Schild fehlt', name); return; } const [u0, v0, u1, v1] = t; this.M.vier('schild', this.p(...a), this.p(...b), this.p(...c), this.p(...d), [u0, v0], [u1, v0], [u1, v1], [u0, v1], farbe); }
	// Schild um seine Mitte gedreht (Winkel in Grad, in der Tafelebene), Blick n = ±1 (nach ±v) oder ±2 (nach ±u)
	schildRot(name, u, v, y, b, h, n, ang, farbe = 0xffffff) {
		const c = Math.cos(ang * GR), s = Math.sin(ang * GR), P = (e, f) => { const a = e * c - f * s, w = e * s + f * c; return Math.abs(n) === 1 ? [u + a * Math.sign(n), v, y + h / 2 + w] : [u, v + a * Math.sign(n) * -1, y + h / 2 + w]; };
		this.schildP(name, P(-b / 2, -h / 2), P(b / 2, -h / 2), P(b / 2, h / 2), P(-b / 2, h / 2), farbe);
	}
	// beidseitiges Schild (frei stehend): zwei Tafeln Rücken an Rücken
	schild2(name, u, v, y, b, h, n = 1, farbe = 0xffffff, name2 = name) { this.schild(name, u, v, y, b, h, n, farbe); this.schild(name2, u + (Math.abs(n) === 2 ? 0 : 0) + (Math.abs(n) === 2 ? 0.02 * -Math.sign(n) : 0), v + (Math.abs(n) === 1 ? 0.02 * -n : 0), y, b, h, -n, farbe); }
	// Boden-Zeichen (Pfeil, Zahl) liegend: Mitte (u, v), Länge l (längs d), Breite b; d = Richtung in Grad im Rahmen
	boden(name, u, v, l, b, d = 0, farbe = 0xffffff, dy = 0.012) {
		const [u0, v0, u1, v1] = SCHILD[name] || [0, 0, 1, 1], c = Math.cos(d * GR), s = Math.sin(d * GR), P = (e, f) => this.p(u + e * c - f * s, v + e * s + f * c, dy);
		this.M.vier('bodenBild', P(-l / 2, -b / 2), P(l / 2, -b / 2), P(l / 2, b / 2), P(-l / 2, b / 2), [u0, v1], [u1, v1], [u1, v0], [u0, v0], farbe);
	}
	// ---------- Kollision ----------
	// Kasten um (u, v) mit Länge l, Breite b; oben = Höhe (ü. Modell g)
	sperre(u, v, l, b, d = 0, oben = 3) { const [x, z] = this.F(u, v); this.Z.sperren.kasten(x, z, l / 2, b / 2, this.dreh + d, { haus: true, oben: this.g + oben, top: this.g + oben }); }
	sperrStrecke(u0, v0, u1, v1, dick = 0.1, oben = 1.2) { const a = this.F(u0, v0), b = this.F(u1, v1); this.Z.sperren.strecke(a[0], a[1], b[0], b[1], dick, { haus: true, oben: this.g + oben, top: this.g + oben }); }
	// ---------- Böden ----------
	// Fläche (Vieleck [[u, v], …]) mit Belag: liegt über dem Gelände (dy), ist begehbar und befahrbar (belag = Code aus fahrzeuge/untergrund.js)
	flaeche(mat, poly, belag = B_PFLASTER, dy = 0.03, o = {}) {
		const P = poly.map(([u, v]) => this.F(u, v)), flach = P.flat(), geo = pflasterGeo(flach, null, o.eben ? () => this.g : (x, z) => this.Z.hy(x, z), dy);
		this.M.geo(mat, geo, null, o.farbe ?? 0xffffff);
		if (!o.nurBild) this.Z.flaechen.push({ p: P, box: huelle(P), b: belag, y: (x, z) => (o.eben ? this.g : this.Z.hy(x, z)) + dy, rang: o.rang || 0 });
	}
	// Streifen aus Punkten [[u, v], …] mit Breite (Markierung, Bordstein-Oberkante), flach auf dem Boden
	strich(poly, breite, farbe = 0xffffff, dy = 0.045, mat = 'strich') {
		const P = poly.map(([u, v]) => { const [x, z] = this.F(u, v); return [x, this.Z.hy(x, z) + dy, z]; });
		this.M.band(mat, P, [[-breite / 2, 0], [breite / 2, 0]], farbe, false, 1);
	}
	// gestrichelte Linie
	strichStrich(a, b, breite, strichL, luecke, farbe = 0xffffff, dy = 0.045) {
		const L = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
		for (let s = 0; s < L - 0.1; s += strichL + luecke) { const t = Math.min(strichL, L - s); this.strich([[a[0] + e[0] * s, a[1] + e[1] * s], [a[0] + e[0] * (s + t), a[1] + e[1] * (s + t)]], breite, farbe, dy); }
	}
	// Parkbucht: Stellplatz-Linien (U-Form), Mitte (u, v), Länge l, Breite b, offen zu d (Grad), Autos stehen längs d
	stellplatz(u, v, l, b, d = 0, farbe = 0xf4f4f0) {
		const c = Math.cos(d * GR), s = Math.sin(d * GR), P = (e, f) => [u + e * c - f * s, v + e * s + f * c];
		this.strich([P(-l / 2, -b / 2), P(l / 2, -b / 2)], 0.1, farbe); this.strich([P(-l / 2, b / 2), P(l / 2, b / 2)], 0.1, farbe); this.strich([P(-l / 2, -b / 2), P(-l / 2, b / 2)], 0.1, farbe);
	}
	// Bordstein-Streifen (flache, abgeschrägte Kante, 7 cm; nur Bild, keine Sperre: nichts ruckelt)
	bord(poly, breite = 0.16, hoch = 0.07, farbe = 0xb9b6ae, dy = 0.02) {
		const P = poly.map(([u, v]) => { const [x, z] = this.F(u, v); return [x, this.Z.hy(x, z) + dy, z]; }), h = hoch, b = breite / 2;
		this.M.band('farbe', P, [[-b - 0.05, 0], [-b, h], [b, h], [b + 0.0, 0]], farbe, false, 1);
	}
}

// höchster Geländewert über ein Raster im Rahmen (u0…u1, v0…v1): der Hofboden liegt darüber, damit kein Belag den Innenboden überdeckt
export function hoeheMax(hy, x0, z0, dreh, u0, u1, v0, v1, n = 5) { const F = rahmen(x0, z0, dreh); let m = -1e9; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const [x, z] = F(u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * j / n); m = Math.max(m, hy(x, z)); } return m; }
export const huelle = P => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return [x0, z0, x1, z1]; };
// Farbe aus "#rrggbb"
export const hex = s => parseInt(s.replace('#', ''), 16);
// fester Zufall (bei allen Mitspielern gleich)
export function zufall(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
