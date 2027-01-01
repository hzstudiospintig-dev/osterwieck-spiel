// Radauwasserfall bei Bad Harzburg (Neubau Felswand 31.12.2026): Sonderbau an der Radau (x ≈ −10532, z ≈ 11952, Fall nach Norden).
// Aussehen nach Fotos (Wikimedia Commons, nur angesehen: Radauwasserfall panoramio, Radau Wasserfall msu-3802/3761/3826, Bad Harzburg asv2022-06 img27–30, Infotafel, Pilzkiosk): ~14 m breite, ~15 m hohe, schalenförmige Wand aus dunklem,
// nassem Granit mit großen schrägen Platten und Absätzen, oben hellgrauer trockener Fels, Moos in Fugen/auf Absätzen, Rostspuren, Laubhang seitlich; fünf bis sieben Stränge, ein breiter Hauptstrang, zerfasern und landen am Fuß.
// Die Wand ist EINE verformte Fläche (src/radauwasserfall_wand.js: Absätze, Kluftblöcke, Rinnen, Farbe aus Nässe/Neigung/Fugen, Granitstoff im Shader); die Wasserstränge laufen auf ihr (fallen hinter Kanten frei, prallen auf und fächern auf).
// Maße: Lage und Gelände aus daten/radauwasserfall.json (werkzeug/radauwasserfall_erzeuge.py, DGM1: Fuß 336,0 → Kopf 350,8 m ü. NHN; Literatur: 23 m hoch, 1859 angelegt). Das DGM kennt die Wand nicht (Hang 15°): Die Wand (15 m) ist daraus geschätzt,
// steht vor dem Hang, ist seitlich in den Hang angeböscht und hat oben eine Hochfläche mit Zulauf. Alles aus festen Saaten (kein Math.random): für alle Spieler gleich.
// Bewegtes (Wasserstränge, Gischt, Schaum) wird nur aus der Uhrzeit (Date.now) berechnet, alle Mitspieler sehen dasselbe. Keine Stufe lässt etwas weg: gleiche Wand, Blöcke und Stränge, kleine Stufen nur gröberes Gitter, weniger Laub/Kiesel/Farn/Gischt.
// Einhängen: const f = new Radauwasserfall(welt, scene); await f.lade('daten/radauwasserfall.json'); f.verbinde(T) (oder update(dt) selbst rufen). Karte: { name: 'Radauwasserfall', x: -10532, z: 11925 }.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { zufall, Sperren } from './hoefe/bau.js';
import { fuegeSperreHinzu } from './talwiese/sperre.js';
import { kachelnDa } from './gewaesser_harz.js';
import { WandFeld, baueBloecke, wandShader } from './radauwasserfall_wand.js';

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, kl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
function rausch(x, z) { const i = Math.floor(x), j = Math.floor(z); let fx = x - i, fz = z - j; fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz); return (hash(i, j) * (1 - fx) + hash(i + 1, j) * fx) * (1 - fz) + (hash(i, j + 1) * (1 - fx) + hash(i + 1, j + 1) * fx) * fz; }
const c3 = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; }, mx = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const canvasTex = (b, h, male, rep = true) => { const k = document.createElement('canvas'); k.width = b; k.height = h; male(k.getContext('2d'), b, h); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
// Farben (sRGB-Hex, werden in Arbeitsfarbraum gewandelt): nasser Fels fast anthrazit, trockener warmgrauer Fels, hellgelbgrauer Verwitterungsfels, Moos, Laub, Flechte
const F = { nass: c3('#1c1d1f'), nass2: c3('#2a2927'), trocken: c3('#554f47'), blass: c3('#7a7364'), moos1: c3('#2e4618'), moos2: c3('#4a6b25'), laub: c3('#6d391d'), laub2: c3('#8d5226'), flechte: c3('#9c9b84'), erde: c3('#4a3b2a'), kies: c3('#5a554d') };
const YSCHRITT = 0.1, SL = 0.3;   // SL = Neigung der Nennfläche (Tiefe je m Höhe, ~73°)       // Raster der Wandhülle

export class Radauwasserfall {
	constructor(welt, scene, opt = {}) { this.welt = welt; this.scene = scene; this.opt = opt; this.T = null; this.D = null; this.bereit = false; this.gruppe = null; this.kamera = opt.kamera || null; this.sperren = new Sperren(); }
	verbinde(T) { this.T = T; T?.teile?.push(this); }
	async lade(url = 'daten/radauwasserfall.json') {
		this.D = await (await fetch(url)).json(); const f = this.D.fall; this.cx = f.x; this.zf = f.z - 18;       // zf = Fuß der Wand (Süd→Nord: Wand liegt südlich, Blick nach Norden)
		this.mitte = { x: f.x, z: f.z - 8 };
		const welt = this.welt, bl = welt.blockiert.bind(welt);
		welt.blockiert = (x, z, r = 0.35, y) => this.blockiert(x, z, r, y) || bl(x, z, r, y);
		this.sperrenBauen(); this.bereit = true;
	}
	// Gelände (game y) aus dem Ausschnitt, bilinear
	th(x, z) { if (this.live) return this.welt.hoehe(x, z); const p = this.D.patch; let fx = (x - p.x0) / p.s, fz = (z - p.z0) / p.s; fx = Math.min(Math.max(fx, 0), p.nx - 1.001); fz = Math.min(Math.max(fz, 0), p.nz - 1.001); const a = fx | 0, b = fz | 0, u = fx - a, v = fz - b, H = p.h; return ((H[b][a] * (1 - u) + H[b][a + 1] * u) * (1 - v) + (H[b + 1][a] * (1 - u) + H[b + 1][a + 1] * u) * v) / 10; }
	sperrenBauen() { const S = this.sperren, cx = this.cx, zf = this.zf;
		S.vieleck([cx - 12.5, zf - 1.2, cx - 6, zf - 3.4, cx + 6, zf - 3.4, cx + 13, zf - 0.6, cx + 14, zf + 18, cx - 12.5, zf + 18], { mauer: true, oben: 1e4, top: 1e4 }); S.kreis(cx + 13, zf - 12, 2.5, { haus: true, oben: this.th(cx + 13, zf - 12) + 3.6, top: this.th(cx + 13, zf - 12) + 3.6 });
		for (const sx of [-1, 1]) S.strecke(cx + sx * 4.5, zf - 8.8, cx + sx * 26, zf - 8.8, 0.1, { mauer: true, oben: this.th(cx, zf - 9) + 1.1, top: this.th(cx, zf - 9) + 1.1 });
		fuegeSperreHinzu(cx, zf - 6, 17); fuegeSperreHinzu(cx + 13, zf - 12, 5);
		for (const [a, b, c] of [[-2, -24, 13], [-4, -34, 11], [8, -26, 9], [-14, -18, 9], [2, 14, 14], [10, 26, 14], [-8, 22, 12], [14, 10, 8], [-10, 6, 9]]) fuegeSperreHinzu(cx + a, zf + b, c); }   // freier Blick vom Vorplatz, kein Wald im Fels und auf der Hochfläche
	blockiert(x, z, r, y) { if (!this.bereit || Math.abs(x - this.cx) > 40 || Math.abs(z - this.zf) > 30) return null; return this.sperren.pruefe(x, z, r); }

	// Vorsprünge der neuen Wand am Fuß (bis 2,4 m Höhe) zusätzlich sperren, damit niemand in den Fels läuft
	sperrenWand() { const S = this.sperren, cx = this.cx, zf = this.zf, W = this.wand; let prev = null; for (let ex = -11; ex <= 14.01; ex += 1.5) { const f = W.frontMin(ex) - 0.2; if (prev && (prev[1] < -3.4 || f < -3.4)) S.vieleck([cx + prev[0], zf + Math.min(prev[1], -3.4), cx + ex, zf + Math.min(f, -3.4), cx + ex, zf - 3.3, cx + prev[0], zf - 3.3], { mauer: true, oben: 1e4, top: 1e4 }); prev = [ex, f]; } }

	update(dt) {
		if (!this.bereit) return; const kam = this.kamera || this.T?.api?.camera?.position; if (!kam) return;
		const d = Math.hypot(kam.x - this.mitte.x, kam.z - this.mitte.z);
		if (!this.gruppe) { if (d > 2000 || (this.T && this.T.api.zustand() !== 'spiel') || !this.kachelDa()) return; this.baue(); }
		this.gruppe.visible = d < 2000; if (!this.gruppe.visible) return;
		const z = Date.now() / 1000;            // Uhrzeit: für alle gleich
		for (const s of this.wasserTex) s.tex.offset.y = -((z * s.v) % 1);
		if (d < 400) this.gischtAktu(z);
	}
	kachelDa() { return kachelnDa(this.welt, this.cx - 45, this.zf - 35, this.cx + 45, this.zf + 35); }

	// ---------------- Wandform ----------------
	dzb(ex) { return -3.6 + 0.018 * ex * ex; }                                              // Lage des Wandfußes (Nische: seitlich zurück)
	ybx(ex) { return this.th(this.cx + ex, this.zf + this.dzb(ex)) - 0.3; }               // Fußhöhe
	yTop(ex) { return this.kopfY - 15.0 * (1 - sm(-11.5, -4.5, ex)) - 15.3 * sm(6.5, 12.5, ex) + (Math.sin(ex * 0.83 + 1.3) * 0.55 + Math.sin(ex * 2.1 + 0.4) * 0.35 + Math.sin(ex * 0.31) * 0.5) * 0.95 * sm(-10, -5, ex) * (1 - sm(8, 11, ex)); }  // Kammhöhe: links niedrig, rechts hoch, ganz rechts im Hang
	nomDz(ex, y) { return this.dzb(ex) + SL * (y - this.ybx(ex)); }                      // mittlere Wandfront (steil, ~67°)
	kernB(ex, dz) {                                                                          // Grundform des Kerns (Wandrückseite, Hochfläche, flache Rückböschung)
		const yb = this.ybx(ex), yT = this.yTop(ex), dzW = this.dzb(ex) + 0.95, hw = (dz - dzW) / SL; if (hw <= 0) return -1e9;
		const dzT = dzW + SL * Math.max(0, yT - yb); if (dz <= dzT) return yb + Math.min(hw, yT - yb); if (dz <= dzT + 7) return yT + 0.05 * (dz - dzT); return yT + 0.35 - (dz - dzT - 7) * 0.27;
	}
	kernY(x, z) { const ex = x - this.cx, dz = z - this.zf; let y = -1e9; for (const d of [0, -1.5, 1.5, -3, 3, -4.5, 4.5, -6.5, 6.5, -9, 9]) y = Math.max(y, this.kernB(ex + d, dz) - (d < 0 ? 2.6 : 1.5) * Math.abs(d)); return Math.max(this.th(x, z), y); }   // seitlich: links 27°, rechts 69° angeböscht (dort steigt der echte Hang selbst steil an)
	envDz(ex, y) { return this.wand.dzAt(ex, y, false); }                                              // Tiefe der neuen Wandfläche (radauwasserfall_wand.js)
	envMin(ex, y) { return this.wand.dzMin(ex, y); }
	// Wasserstrang: Zulauf über die Hochfläche, dann an der Wandhülle hinab (folgt Vor- und Rücksprüngen, fächert nach jedem Aufprall auf, bündelt sich wieder), am Fuß zum Becken
	bahn(s) {
		const cx = this.cx, zf = this.zf, W = this.wand, P = [], imp = [], mea = s.mea ?? 0.3; let y = s.yStart ?? W.yT(s.x0 - cx) - 0.05, fan = 0, zw = null, frei = false, yFrei = 0; const yTopS = y;
		if (s.yStart === undefined) for (let k = 9; k >= 1; k--) { const ex = s.x0 - cx + 0.3 * Math.sin(k * 0.9 + s.seed), dz = W.dzKopf(ex) + 0.3 + k * 0.9; P.push({ x: cx + ex, y: this.kernY(cx + ex, zf + dz) + 0.1, dz, w: s.w0 * 0.8, a: k === 9 ? 0 : 1, flach: 1 }); }
		else y = this.ledgeSuche(s.x0 - cx, s.yStart);
		// an der Wand hinab: bleibt am Fels, solange die Fläche vorn liegt; hinter einer Kante fällt der Strang frei (gleiche Tiefe) bis die Wand wieder vortritt, dort Aufprall mit Auffächerung
		for (let n = 0; n < 400; n++, y -= YSCHRITT) { const ex = s.x0 - cx + mea * Math.sin(y * 0.5 + s.seed) + mea * 0.5 * Math.sin(y * 1.7 + s.seed * 2.3), wd = W.dzAt(ex, y, false) - 0.08, dz = zw === null ? wd : Math.min(wd, zw);
			if (y <= this.th(cx + ex, zf + dz) + 0.25 || y <= s.yEnde) break;
			const luft = wd - dz; if (luft > 0.14) { if (!frei) { frei = true; yFrei = y; } } else if (frei) { frei = false; const fall = yFrei - y; imp.push([cx + ex, y, zf + dz, kl(fall * 0.5, 0.3, 1.4)]); fan = Math.min(1.1, fan + kl(fall * 0.35, 0.2, 0.8)); } else fan *= 0.96;
			zw = dz; P.push({ x: cx + ex, y, dz, w: s.w0 * (0.55 + 0.75 * sm(0, 1, (yTopS - y) / 14) + fan * 0.7 + 0.08 * Math.sin(y * 1.9 + s.seed)), a: 1, flach: 0, frei }); }
		for (let pass = 0; pass < 3; pass++) for (let i = 3; i < P.length - 3; i++) if (!P[i].flach && !P[i - 3].flach && !P[i + 3].flach) P[i].dz = (P[i - 3].dz + P[i - 2].dz + P[i - 1].dz + P[i].dz * 2 + P[i + 1].dz + P[i + 2].dz + P[i + 3].dz) / 9;   // weiche Fallkurve; an der Fläche hält pro Punkt die Wand dagegen
		// Fuß: dem Gelände folgend bis zum Becken
		let L = P[P.length - 1], x = L.x, z = zf + L.dz; for (let k = 0; k < 26; k++) { const e = 0.4, gx = this.th(x + e, z) - this.th(x - e, z), gz = this.th(x, z + e) - this.th(x, z - e), gl = Math.hypot(gx, gz) + 1e-3; x -= gx / gl * 0.42 + 0.06; z -= gz / gl * 0.42; if (this.th(x, z) <= this.py + 0.02) { P.push({ x, y: 0, dz: z - zf, w: L.w * 1.4, a: 0, flach: 2 }); break; } P.push({ x, y: 0, dz: z - zf, w: Math.min(3.2, L.w * (1.1 + k * 0.04)), a: k > 22 ? 0.4 : 1, flach: 2 }); }
		return { P, imp };
	}
	ledgeSuche(ex, y0) { let best = y0; for (let y = y0; y > y0 - 3; y -= YSCHRITT) { if (this.envDz(ex, y + 0.15) - this.envDz(ex, y - 0.15) > 0.35) { best = y; break; } } return best; }

	baue() {
		const w = this.welt; this.live = typeof w.hoehe === 'function'; const cx = this.cx, zf = this.zf, G = this.gruppe = new THREE.Group(); G.name = 'radauwasserfall'; const stufe = w.letzteStufe?.name || 'mittel', klein = ['minimal', 'niedrig'].includes(stufe), seg = klein ? 1 : 2, r = zufall(2024), rg = zufall(77);
		this.wasserTex = []; this.nebel = [];
		// ---- Becken: tiefste Stelle vor der Wand ----
		let bx = cx - 2, bz = zf - 6.5, by = 1e9; for (let z = zf - 8.5; z < zf - 4.6; z += 0.5) for (let x = cx - 6; x < cx + 3; x += 0.5) { const h = this.th(x, z); if (h < by) { by = h; bx = x; bz = z; } }
		const py = this.py = by + 0.32; this.kopfY = py + 15.3;
		this.yLo = this.kopfY - 19; this.wand = new WandFeld(this, { klein, stufe });
		// ---- Wasserstränge (vor der Wand, weil Nässe der Wand von ihnen abhängt) ----
		const ST = [
			{ x0: cx - 1.5, w0: 2.1, seed: 0.3, al: 1, mea: 0.35 }, { x0: cx - 0.2, w0: 0.7, seed: 4.1, al: 0.85, mea: 0.2, yStart: this.kopfY - 0.6 }, { x0: cx + 3.4, w0: 0.9, seed: 1.9, al: 0.95, mea: 0.18 }, { x0: cx + 6.1, w0: 0.45, seed: 2.7, yEnde: this.kopfY - 8, mea: 0.12 }, { x0: cx - 5.0, w0: 0.5, seed: 5.2, yEnde: this.kopfY - 9.5, mea: 0.15 },
			{ x0: cx - 2.7, w0: 0.7, seed: 3.3, yStart: this.kopfY - 7.2 }, { x0: cx + 4.5, w0: 0.5, seed: 6.4, yStart: this.kopfY - 8.6 }, { x0: cx - 0.9, w0: 0.6, seed: 7.7, yStart: this.kopfY - 4.5 }, { x0: cx + 2.3, w0: 0.32, seed: 8.8, yStart: this.kopfY - 5.8 }];
		this.straenge = ST.map(s => { const b = this.bahn(s); return { s, ...b }; });
		// Nässekarte der Wand aus den Strängen (Bin je 0,1 m Höhe)
		const NB = Math.round(22 / YSCHRITT), nassB = this.nassB = ST.map(() => new Float32Array(NB * 2).fill(-1e3));
		this.straenge.forEach((st, i) => { for (const p of st.P) if (!p.flach) { const k = Math.round((p.y - this.yLo) / YSCHRITT); if (k >= 0 && k < NB) { nassB[i][k * 2] = p.x; nassB[i][k * 2 + 1] = p.w; } } });
		const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3(1, 1, 1);
		// ---- Wand: eine durchgehende, verformte Fläche (radauwasserfall_wand.js); Nässe aus den Strängen ----
		const nassStr = (x, y) => { let s = 0; const k = Math.round((y - this.yLo) / YSCHRITT); if (k >= 0 && k < NB) for (const nb of nassB) { const dx = Math.abs(x - nb[k * 2]); if (dx < 8) s = Math.max(s, Math.exp(-Math.pow(dx / (nb[k * 2 + 1] * 0.7 + 0.5), 2)) * 0.98); } return s; };
		const WD = this.wand; WD.baue(G, nassStr, stufe); this.sperrenWand();
		// ---- runde Granitblöcke (blockForm + Granitstoff wie im Harz): Geröll am Fuß, auf Absätzen, oben im Hang, im Becken und am Ufer ----
		const BL = [], fels = (x, y, z, w, h, d, hell, moos) => BL.push([x, y, z, w, h, d, r() * 6.283, hell, moos]), dunkel = () => 0.4 + 0.22 * r(), hellG = () => 0.82 + 0.3 * r();
		for (let i = 0; i < 72; i++) { const ex = -11 + r() * 24, dzz = Math.min(this.dzb(ex), WD.frontMin(ex)) - 0.55 - r() * r() * 3.6, x = cx + ex, z = zf + dzz, s = 0.3 + r() * r() * r() * 2.0; if (this.th(x, z) < py + 0.1) continue; const pale = r() < 0.4; fels(x, this.th(x, z) + s * 0.14, z, s * (1 + r() * 0.7), s * (0.55 + r() * 0.5), s * (0.8 + r() * 0.6), pale ? hellG() : dunkel(), pale ? 0.15 + 0.4 * r() : 0.3 + 0.5 * r()); }
		{ const ab = WD.absaetze; for (let i = 0; i < Math.min(16, ab.length); i++) { const a = ab[(i * 37 + 11) % ab.length], s = 0.25 + r() * r() * 0.5; fels(a[0], a[1] + s * 0.1, a[2] - s * 0.15, s * (1 + r() * 0.7), s * 0.7, s, dunkel(), 0.4 + 0.5 * r()); } }
		for (let i = 0; i < 60; i++) { const ex = -9 + r() * 25, dzz = this.dzb(ex) + 5 + r() * 14, x = cx + ex, z = zf + dzz, yk = this.kernY(x, z), s = 0.4 + r() * r() * r() * 2.6; if (yk < this.th(x, z) + 1.2) continue; const pale = ex > 1 && r() < 0.7; fels(x, yk + s * 0.1, z, s * (1 + r() * 0.9), s * (0.5 + r() * 0.5), s * (0.8 + r() * 0.7), pale ? 0.95 + 0.25 * r() : dunkel() + 0.2, 0.1 + 0.4 * r()); }
		for (let i = 0; i < 48; i++) { const ex = -15 + r() * 9, dzz = this.dzb(ex) + r() * 14, x = cx + ex, z = zf + dzz, yk = this.kernY(x, z), s2 = 0.45 + r() * r() * r() * 2.4; if (yk < this.th(x, z) + 0.5) continue; fels(x, yk + s2 * 0.12, z, s2 * (1 + r() * 0.9), s2 * (0.5 + r() * 0.5), s2 * (0.8 + r() * 0.7), dunkel() + 0.15, 0.3 + 0.5 * r()); }
		// Steine im Becken: halb eingetaucht, dunkel und bemoost, wenige helle Granitrunde

		this.ring = []; const N = 28, ring = this.ring; for (let k = 0; k < N; k++) { const an = k / N * Math.PI * 2; let rad = 0.4; for (let s = 0.5; s <= 4.8; s += 0.25) { const x = bx + Math.cos(an) * s * 1.25, z = bz + Math.sin(an) * s; if (this.th(x, z) > py + 0.03 || z > zf - 4.4) break; rad = s; } ring.push(rad); }
		this.becken = { x: bx, z: bz, y: py, rx: Math.max(...ring) * 1.25, rz: Math.max(...ring), ring };
		{ const steine = [], N2 = ring.length; for (let i = 0; i < 34; i++) { const an = r() * 6.283, k = (an / 6.283 * N2 | 0) % N2, rad = (0.2 + r() * 0.95) * ring[k], x = bx + Math.cos(an) * rad * 1.25, z = bz + Math.sin(an) * rad, s = 0.35 + r() * r() * 1.1, pale = r() < 0.22; fels(x, py - s * 0.1 + (r() - 0.5) * 0.1, z, s * (1.1 + r() * 0.5), s * (0.6 + r() * 0.4), s * (0.9 + r() * 0.4), pale ? hellG() : dunkel() * 0.9, pale ? 0.1 + 0.2 * r() : 0.5 + 0.4 * r()); }
			for (let i = 0; i < 40; i++) { const an = r() * 6.283, k = (an / 6.283 * N2 | 0) % N2, rad = (1.0 + r() * 0.7) * ring[k] + 0.3, x = bx + Math.cos(an) * rad * 1.25, z = bz + Math.sin(an) * rad; if (z > zf - 4.3) continue; const s = 0.25 + r() * r() * 0.9, pale = r() < 0.3; fels(x, this.th(x, z) + s * 0.12, z, s * (1.1 + r() * 0.5), s * (0.6 + r() * 0.4), s, pale ? hellG() : dunkel(), pale ? 0.1 + 0.3 * r() : 0.3 + 0.4 * r()); } }
		baueBloecke(G, BL, klein, stufe);
		// ---- Kern: Rückseite, Hochfläche mit Laub, Böschung (Rand fließt in den Hang) ----
		{ const st = klein ? 1.0 : 0.5, x0 = cx - 26, x1 = cx + 28, z0 = zf - 5, z1 = zf + 50, nx = Math.round((x1 - x0) / st) + 1, nz = Math.round((z1 - z0) / st) + 1, Y = new Float32Array(nx * nz), keep = new Uint8Array(nx * nz);
			for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const x = x0 + i * st, z = z0 + k * st, t = this.th(x, z), y = this.kernY(x, z); Y[k * nx + i] = y > t + 0.02 ? y + ((rausch(x * 0.6, z * 0.6) - 0.5) * 0.25 + (rausch(x * 1.7 + 4, z * 1.7) - 0.5) * 0.55) * sm(0.3, 2.5, y - t) : t; if (y > t + 0.12) keep[k * nx + i] = 1; }
			const P = [], C = [], U = [], I = [], idx = new Int32Array(nx * nz).fill(-1), vi = o => { if (idx[o] < 0) { const i = o % nx, k = (o / nx) | 0, x = x0 + i * st, z = z0 + k * st; idx[o] = P.length / 3; P.push(x, Y[o] + 0.01, z); U.push(x / 3, z / 3); } return idx[o]; };
			for (let k = 0; k < nz - 1; k++) for (let i = 0; i < nx - 1; i++) { const o = k * nx + i; if (!(keep[o] || keep[o + 1] || keep[o + nx] || keep[o + nx + 1])) continue; const A = vi(o), B2 = vi(o + 1), Cc = vi(o + nx), D = vi(o + nx + 1); I.push(A, Cc, B2, B2, Cc, D); }
			const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const NR = g.attributes.normal.array;
			for (let i = 0; i < P.length / 3; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], ny = NR[i * 3 + 1], steil = 1 - sm(0.5, 0.85, ny), n1 = rausch(x * 0.8, z * 0.8), n2 = rausch(x * 2.4 + 5, z * 2.4), hoch = sm(0.3, 2.5, y - this.th(x, z)); const n3 = rausch(x * 7 + 2, z * 7), n4 = rausch(x * 0.25 + 9, z * 0.25); let col = mx(mx(F.erde, F.laub, 0.1 + 0.4 * n1 * n4), F.laub2, 0.22 * n2 * n3); col = mx(col, mx(F.moos1, F.moos2, n2), 0.4 * sm(0.55, 0.8, n1) * (1 - steil)); col = mx(col, mx(mx(F.nass2, F.trocken, 0.35 + 0.5 * n3), F.blass, 0.25 * n4), steil * 0.8); col = mx(col, mx(F.moos1, F.moos2, n2), 0.25 * sm(0.5, 0.75, n2) * (1 - steil)); const kk = (0.7 + 0.4 * n2) * (0.85 + 0.3 * n3) * (0.8 + 0.4 * n4); C.push(col[0] * kk, col[1] * kk, col[2] * kk); }
				g.setAttribute('aNass', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3), 1));
			g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); wandShader(km, false, true); const me = new THREE.Mesh(g, km); me.receiveShadow = true; me.castShadow = true; me.name = 'fall-kern'; G.add(me); }
		// ---- Wasser der Stränge: zwei übereinanderliegende, gegeneinander laufende Fadentexturen, Vertex-Alpha für weiche Ränder ----
		const faden = (seed, dichte) => canvasTex(128, 512, (x, bb, h) => { x.clearRect(0, 0, bb, h); const q2 = zufall(seed);
			const sg = x.createLinearGradient(0, 0, bb, 0); sg.addColorStop(0, 'rgba(210,225,235,0)'); sg.addColorStop(0.25, 'rgba(210,225,235,0.1)'); sg.addColorStop(0.75, 'rgba(210,225,235,0.1)'); sg.addColorStop(1, 'rgba(210,225,235,0)'); x.fillStyle = sg; x.fillRect(0, 0, bb, h);
			for (let i = 0; i < dichte; i++) { const px = 4 + q2() * (bb - 8), w2 = 0.8 + q2() * q2() * 5, y0 = q2() * h, ln = 40 + q2() * 260, al = 0.3 + q2() * 0.65, g = x.createLinearGradient(0, y0, 0, y0 + ln); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.25, `rgba(247,251,255,${al})`); g.addColorStop(0.7, `rgba(247,251,255,${al * 0.8})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; for (const dy of [0, -h, h]) x.fillRect(px - w2 / 2, y0 + dy, w2, ln); }
			for (let i = 0; i < 16; i++) { const px = 10 + q2() * (bb - 20), py2 = q2() * h, rr = 8 + q2() * 22; for (const dy of [0, -h, h]) { const g = x.createRadialGradient(px, py2 + dy, 0, px, py2 + dy, rr); g.addColorStop(0, `rgba(255,255,255,${0.35 + q2() * 0.3})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px - rr, py2 + dy - rr, rr * 2, rr * 2); } } });
		{ const tex1 = faden(17, 70), tex2 = faden(53, 55); tex2.repeat.set(1, 0.72); this.wasserTex.push({ tex: tex1, v: 1.15 }, { tex: tex2, v: 1.45 });
			const PV = [], PU = [], PC = [], PI = []; let vo = 0; const K = klein ? 3 : 5, rq = zufall(808);
			for (const st of this.straenge) { const Pp = st.P; if (Pp.length < 3) continue; const v0 = rq() * 4; let arc = 0, vorher = null, rows = 0;
				for (let i = 0; i < Pp.length; i++) { if (klein && i % 2 && i < Pp.length - 1) continue; const p = Pp[i]; let px = p.x, py2 = p.y, pz = zf + p.dz; if (p.flach === 2) { py2 = this.th(px, pz) + 0.1; } const wp = vorher ? Math.hypot(px - vorher[0], py2 - vorher[1], pz - vorher[2]) : 0; arc += wp; vorher = [px, py2, pz];
					const wEnd = i < 2 ? i / 2 : 1, aEnde = i > Pp.length - 3 ? (Pp.length - 1 - i) / 2 : 1, wob = 1 + 0.12 * Math.sin(arc * 2.1 + st.s.seed);
					for (let k = 0; k <= K; k++) { const u = k / K, xx = px + (u - 0.5) * p.w * wob * (p.frei ? 0.82 : 1); let yy = py2, zz = pz; if (p.flach === 0) { zz = Math.min(zf + p.dz, zf + this.wand.dzAt(xx - cx, p.y, false) - 0.08); } else if (p.flach === 2) { zz = pz; yy = this.th(xx, zz) + 0.1; } else { yy = this.kernY(xx, zz) + 0.1; }
						PV.push(xx, yy, zz); PU.push(u, v0 + arc / 3.0); const al = Math.pow(Math.sin(Math.PI * kl(u * 0.96 + 0.02, 0, 1)), 0.8) * p.a * (st.s.al ?? 0.7) * wEnd * kl(aEnde, 0, 1) * (p.flach === 2 ? 0.8 : 1) * (p.frei ? 0.75 : 1); PC.push(1, 1, 1, al); }
					if (rows++ > 0) { const b0 = vo + (rows - 2) * (K + 1); for (let k = 0; k < K; k++) { const A = b0 + k, B2 = A + 1, Cc = A + K + 1, D = Cc + 1; PI.push(A, Cc, B2, B2, Cc, D); } } }
				vo += rows * (K + 1); }
			const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(PV, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(PU, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(PC, 4)); g.setIndex(PI); g.computeVertexNormals();
			[[tex1, 0.8, -3, 3], [tex2, 0.5, -4, 4]].forEach(([tx, op, po, ro], i) => { const m = new THREE.MeshLambertMaterial({ map: tx, vertexColors: true, color: 0xf2f7fa, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: po, polygonOffsetUnits: po, emissive: 0x2b3238 }); m.userData.keinSchnee = true; const me = new THREE.Mesh(g, m); me.name = 'fall-wasser' + i; me.frustumCulled = false; me.renderOrder = ro; G.add(me); }); }
		// ---- Becken: dunkles klares Wasser über Kiesboden; Schaum unter dem Fall ----
		{ const PI = [], plv = [bx, py, bz]; for (let k = 0; k < N; k++) plv.push(bx + Math.cos(k / N * 6.2832) * ring[k] * 1.25, py, bz + Math.sin(k / N * 6.2832) * ring[k]); for (let k = 0; k < N; k++) PI.push(0, 1 + k, 1 + (k + 1) % N);
			const pg = new THREE.BufferGeometry(), n3 = plv.length / 3, nn = new Float32Array(n3 * 3), uu = new Float32Array(n3 * 2); for (let i = 0; i < n3; i++) { nn[i * 3 + 1] = 1; uu[i * 2] = plv[i * 3] / 5; uu[i * 2 + 1] = plv[i * 3 + 2] / 5; } pg.setAttribute('position', new THREE.Float32BufferAttribute(plv, 3)); pg.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); pg.setAttribute('uv', new THREE.BufferAttribute(uu, 2)); pg.setIndex(PI);
			const pm = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: 0x1d2e2a, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.8, envMap: w.umgebung || null, envMapIntensity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); pm.name = 'fall-becken'; pm.frustumCulled = false; pm.renderOrder = 2; G.add(pm);
			// Boden: Kieselbett in den Ringen (folgt dem Gelände, etwas tiefer), dazu einzelne Kiesel
			const RN = 4, BP = [bx, this.th(bx, bz) + 0.02, bz], BC = [0.16, 0.14, 0.12], BI = [], BU = [0.5, 0.5]; for (let k = 0; k < RN; k++) for (let s = 0; s < N; s++) { const an = s / N * 6.2832, f = (k + 1) / RN * 1.12, x = bx + Math.cos(an) * ring[s] * 1.25 * f, z = bz + Math.sin(an) * ring[s] * f; BP.push(x, this.th(x, z) + 0.015, z); const sh = 0.7 + 0.6 * rausch(x * 2, z * 2); BC.push(0.16 * sh, 0.145 * sh, 0.125 * sh); BU.push(x / 2, z / 2); }
			for (let s = 0; s < N; s++) BI.push(0, 1 + s, 1 + (s + 1) % N); for (let k = 1; k < RN; k++) for (let s = 0; s < N; s++) { const A = 1 + (k - 1) * N + s, B2 = 1 + (k - 1) * N + (s + 1) % N, Cc = A + N, D = B2 + N; BI.push(A, Cc, B2, B2, Cc, D); }
			const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(BP, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(BC, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(BU, 2)); bg.setIndex(BI); bg.computeVertexNormals(); const bm = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); bm.receiveShadow = true; G.add(bm);
			const nk = klein ? 160 : 420, kg = new THREE.IcosahedronGeometry(0.5, 0), ki = new THREE.InstancedMesh(kg, new THREE.MeshStandardMaterial({ roughness: 0.6, flatShading: true }), nk), cc = new THREE.Color(); let kc = 0;
			for (let t = 0; t < nk * 6 && kc < nk; t++) { const an = r() * 6.283, k = (an / 6.283 * N | 0) % N, rad = (0.1 + 1.02 * Math.sqrt(r())) * ring[k], x = bx + Math.cos(an) * rad * 1.25, z = bz + Math.sin(an) * rad, s = 0.05 + r() * r() * 0.2; eu.set(r() * 3, r() * 6, r() * 3); q.setFromEuler(eu); pv.set(x, this.th(x, z) + s * 0.15, z); sv.set(s * 1.3, s * 0.6, s); m4.compose(pv, q, sv); ki.setMatrixAt(kc, m4); const tt = 0.22 + r() * 0.35; cc.setRGB(tt * (0.95 + r() * 0.15), tt * 0.92, tt * (0.8 + r() * 0.1)); ki.setColorAt(kc++, cc); } ki.count = kc; ki.receiveShadow = true; ki.computeBoundingSphere(); G.add(ki);
			// Schaum: weiche blasige Scheiben am Aufprall (laufen nach der Uhrzeit)
			const sch = canvasTex(256, 256, (x, bb, h) => { x.clearRect(0, 0, bb, h); const q2 = zufall(5); for (let i = 0; i < 520; i++) { const px = q2() * bb, py2 = q2() * h, rr = 1.5 + q2() * q2() * 9; x.fillStyle = `rgba(245,250,252,${0.08 + q2() * 0.3})`; x.beginPath(); x.arc(px, py2, rr, 0, 6.3); x.fill(); x.strokeStyle = 'rgba(255,255,255,0.18)'; x.lineWidth = 0.8; x.stroke(); }
				x.globalCompositeOperation = 'destination-in'; const m = x.createRadialGradient(128, 128, 10, 128, 128, 126); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.5, 'rgba(0,0,0,0.85)'); m.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = m; x.fillRect(0, 0, bb, h); }, false);
			this.schaum = []; const lande = this.straenge.map(st => st.P[st.P.length - 1]).filter(p => p && p.flach === 2), fl = [[cx + 1.4, zf - 3.6, 3.0], [cx - 1.5, zf - 4.6, 2.6], ...lande.slice(0, 5).map(p => [p.x, zf + p.dz, 2.2])];
			fl.forEach(([x, z, s], i) => { const m = new THREE.MeshBasicMaterial({ map: sch, transparent: true, opacity: 0.55, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); m.userData.keinSchnee = true; const pl = new THREE.Mesh(new THREE.PlaneGeometry(s * 2.2, s * 1.7), m); pl.rotation.x = -Math.PI / 2; pl.position.set(x, Math.max(py, this.th(x, z)) + 0.05, z); pl.rotation.z = i * 1.3; pl.renderOrder = 5; G.add(pl); this.schaum.push([pl, m, i * 1.7]); }); }
		// ---- Gischt: weiche runde Nebelflecken (Sprites), steigen und lösen sich auf; ohne Kanten und Bänder ----
		{ const tex = canvasTex(64, 64, (x, bb, h) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(238,244,248,${Math.pow(1 - i / 10, 2.2) * 0.6})`); x.fillStyle = g; x.fillRect(0, 0, bb, h); }, false);
			const quellen = []; for (const st of this.straenge) { const L2 = st.P.find(p => p.flach === 2); if (L2 && L2.w > 0) quellen.push([L2.x, this.th(L2.x, zf + L2.dz) + 0.5, zf + L2.dz, 3.2 + L2.w * 0.8]); }   // Gischt nur am Fuß: ein flacher, weicher Schleier aus großen, sehr blassen Flecken
			const rs = zufall(31); const n = klein ? 7 : 16; for (let i = 0; i < n && quellen.length; i++) { const qd = quellen[i % quellen.length], m = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.06, depthWrite: false, fog: true }), sp = new THREE.Sprite(m); sp.renderOrder = 6; G.add(sp); this.nebel.push({ sp, m, x: qd[0] + (rs() - 0.5) * 3.2, y: qd[1] + rs() * 0.4, z: qd[2] - 0.3 - rs() * 0.9, s: qd[3] * (0.9 + rs() * 0.5), ph: rs(), o: 0.07 + rs() * 0.05, v: 0.05 + rs() * 0.05, rise: 0.7 }); } }
		this.buescheln = [];
		// ---- Laub in den Absätzen und am Boden, Farne auf Simsen und am Rand ----
		{ const lt = canvasTex(32, 32, (x, bb, h) => { x.clearRect(0, 0, bb, h); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(16, 16, 13, 8, 0.3, 0, 6.3); x.fill(); x.strokeStyle = 'rgba(80,60,40,0.7)'; x.lineWidth = 1; x.beginPath(); x.moveTo(4, 20); x.lineTo(28, 12); x.stroke(); }, false), pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
			const nl = klein ? 800 : 2300, li = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ map: lt, alphaTest: 0.5, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), nl), cc = new THREE.Color(), lc = [0x7a3b1c, 0x9a5a24, 0x5c2d17, 0xb27a30, 0x6a4a1f]; let n = 0;
				const innen = () => false;
			const setze = (x, y, z, s) => { eu.set((rg() - 0.5) * 0.3, rg() * 6.28, (rg() - 0.5) * 0.3); q.setFromEuler(eu); pv.set(x, y, z); sv.set(s, 1, s * 0.7); m4.compose(pv, q, sv); li.setMatrixAt(n, m4); cc.setHex(lc[rg() * lc.length | 0]); cc.multiplyScalar(0.8 + rg() * 0.5); li.setColorAt(n++, cc); };
				for (const a of this.wand.absaetze) { if (n >= nl * 0.55) break; for (let i = 0; i < 7; i++) setze(a[0] + (rg() - 0.5) * 0.5, a[1] + 0.02, a[2] + (rg() - 0.5) * 0.25 - 0.05, 0.1 + rg() * 0.12); }
			for (let t = 0; n < nl && t < nl * 6; t++) { const x = cx - 24 + rg() * 54, z = zf - 9 + rg() * 30, h = this.th(x, z); if (h < py + 0.08 && z < zf - 3.5) continue; if (rg() < 0.6 && z > zf - 3) { const y = this.kernY(x, z); setze(x, y + 0.04, z, 0.12 + rg() * 0.14); } else setze(x, h + 0.04, z, 0.12 + rg() * 0.14); }
			li.count = n; li.receiveShadow = true; li.computeBoundingSphere(); G.add(li);
			// Farne
			const k = canvasTex(128, 128, (x, bb, h) => { x.clearRect(0, 0, bb, h); const q2 = zufall(61); for (let f = 0; f < 9; f++) { const an = -2.1 + f * 0.5 + (q2() - 0.5) * 0.2, L = 46 + q2() * 22; x.strokeStyle = `rgb(${50 + q2() * 30 | 0},${100 + q2() * 50 | 0},${40 + q2() * 20 | 0})`; x.lineWidth = 2; x.beginPath(); x.moveTo(64, 120); x.quadraticCurveTo(64 + Math.cos(an) * L * 0.6, 120 + Math.sin(an) * L * 0.9, 64 + Math.cos(an) * L, 120 + Math.sin(an) * L * 1.3); x.stroke(); for (let t = 0.2; t < 1; t += 0.1) { const px = 64 + Math.cos(an) * L * t, py2 = 120 + Math.sin(an) * L * t * 1.25; x.lineWidth = 1.4; x.beginPath(); x.moveTo(px, py2); x.lineTo(px + 7 * (1 - t) + 2, py2 - 3); x.moveTo(px, py2); x.lineTo(px - 7 * (1 - t) - 2, py2 - 3); x.stroke(); } } });
			const g1 = new THREE.PlaneGeometry(1, 1); g1.translate(0, 0.5, 0); const gm = mergeGeometries([g1, g1.clone().rotateY(Math.PI / 2)]), nf = klein ? 90 : 220, fi = new THREE.InstancedMesh(gm, new THREE.MeshStandardMaterial({ map: k, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }), nf); let c2 = 0;
				for (const a of this.wand.absaetze) { if (c2 >= nf * 0.5) break; if (a[1] - py < 1 || rg() > 0.16) continue; eu.set(0, rg() * 3.14, 0); q.setFromEuler(eu); pv.set(a[0], a[1], a[2] - 0.05); const sz = 0.3 + rg() * 0.4; sv.set(sz, sz * 0.9, sz); m4.compose(pv, q, sv); fi.setMatrixAt(c2++, m4); }
			for (let t = 0; c2 < nf && t < 3000; t++) { const x = cx - 24 + rg() * 54, z = zf - 8 + rg() * 30, h = this.kernY(x, z), tt = this.th(x, z); if (h < py + 0.3 || (h - tt < 0.1 && z < zf - 4 && Math.abs(x - cx) < 8)) continue; if (z > zf - 2 && h - tt < 0.2 && Math.abs(x - cx) < 9) continue; eu.set(0, rg() * 3.14, 0); q.setFromEuler(eu); pv.set(x, h - 0.03, z); const sz = 0.5 + rg() * 0.9; sv.set(sz, sz * 0.9, sz); m4.compose(pv, q, sv); fi.setMatrixAt(c2++, m4); }
			fi.count = c2; fi.computeBoundingSphere(); G.add(fi); }
		// ---- Kiesweg: dichtes Raster auf dem Gelände (5 cm darüber), Ränder laufen weich aus; Furt am Bach; Zaun und Kiosk-Platz hängen daran ----
		{ const zp = zf - 12, wb = 3.0, gx = cx - 6.5, KC = 6, LP = [], LI = [], LU = [], LC = [], bahn = (xa, xb) => { let k = 0; for (let x = xa; x <= xb + 1e-6; x += 0.5) { const zc = zp + 0.6 * Math.sin(x * 0.08), ende = Math.min(1, Math.min(x - xa, xb - x) / 1.5);
					for (let j = 0; j <= KC; j++) { const zz = zc + (j / KC - 0.5) * wb, rand = j === 0 || j === KC; LP.push(x, this.th(x, zz) + (rand ? 0.01 : 0.055), zz); LU.push(x / 2.5, j / KC * 1.2); LC.push(1, 1, 1, rand ? 0 : kl(ende * 1.3, 0, 1)); }
					if (k) { const a2 = LP.length / 3 - 2 * (KC + 1); for (let j = 0; j < KC; j++) { const A = a2 + j, B2 = A + 1, Cc = A + KC + 1, D = Cc + 1; LI.push(A, Cc, B2, B2, Cc, D); } } k = 1; } };
			bahn(cx - 28, gx - 3.2); bahn(gx + 3.2, cx + 28);
			const kx = cx + 13, kz = zf - 12, RN = 3, SN = 28, off = LP.length / 3; LP.push(kx, this.th(kx, kz) + 0.055, kz); LU.push(0.5, 0.5); LC.push(1, 1, 1, 1);   // Platz um den Kiosk
			for (let ri = 1; ri <= RN; ri++) for (let sN = 0; sN < SN; sN++) { const an = sN / SN * 6.2832, rr = ri / RN * 3.1, x = kx + Math.cos(an) * rr, z = kz + Math.sin(an) * rr; LP.push(x, this.th(x, z) + (ri === RN ? 0.01 : 0.055), z); LU.push(x / 2.5, z / 2.5); LC.push(1, 1, 1, ri === RN ? 0 : 1); }
			for (let sN = 0; sN < SN; sN++) LI.push(off, off + 1 + sN, off + 1 + (sN + 1) % SN); for (let ri = 1; ri < RN; ri++) for (let sN = 0; sN < SN; sN++) { const A = off + 1 + (ri - 1) * SN + sN, B2 = off + 1 + (ri - 1) * SN + (sN + 1) % SN, Cc = A + SN, D = B2 + SN; LI.push(A, Cc, B2, B2, Cc, D); }
			const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(LP, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(LU, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(LC, 4)); g.setIndex(LI); g.computeVertexNormals();
			const tx = canvasTex(128, 128, (x, bb, h) => { x.fillStyle = '#8d8c88'; x.fillRect(0, 0, bb, h); const q2 = zufall(5); for (let i = 0; i < 900; i++) { const cc = 100 + q2() * 110 | 0; x.fillStyle = `rgba(${cc},${cc},${cc - 4},0.6)`; x.fillRect(q2() * bb, q2() * h, 1 + q2() * 3, 1 + q2() * 2); } });
			const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tx, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.receiveShadow = true; m.renderOrder = 1; G.add(m);
			const posts = [], rails = []; for (let x = cx - 26; x < cx + 26; x += 2.4) { if (x > gx - 3.5 && x < gx + 3.5) continue; const z = zf - 8.8, y = this.th(x, z); posts.push([x, y, z]); if (x + 2.4 < cx + 26 && !(x + 2.4 > gx - 3.5 && x + 2.4 < gx + 3.5)) { const y2 = this.th(x + 2.4, z); rails.push([x + 1.2, (y + y2) / 2, z, Math.atan2(y2 - y, 2.4)]); } }
			const holz = new THREE.MeshStandardMaterial({ color: 0x6a5238, roughness: 0.9 }), pi = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 1.15, 0.13), holz, posts.length), ri = new THREE.InstancedMesh(new THREE.BoxGeometry(2.42, 0.09, 0.07), holz, rails.length * 2), s1 = new THREE.Vector3(1, 1, 1);
			posts.forEach((p, i) => { q.identity(); pv.set(p[0], p[1] + 0.5, p[2]); m4.compose(pv, q, s1); pi.setMatrixAt(i, m4); }); rails.forEach((p, i) => { eu.set(0, 0, p[3]); q.setFromEuler(eu); for (let j = 0; j < 2; j++) { pv.set(p[0], p[1] + 0.45 + j * 0.42, p[2]); m4.compose(pv, q, s1); ri.setMatrixAt(i * 2 + j, m4); } });
			pi.castShadow = ri.castShadow = true; pi.computeBoundingSphere(); ri.computeBoundingSphere(); G.add(pi, ri); }
		// ---- Pilzkiosk (Foto: Commons „Pilzkiosk Radauwasserfall“): bauchiger, runder Holzkörper aus waagerechten cremefarbenen Brettern, Fensterband mit weißen Gardinen, Tresenöffnung zur Wegseite,
		//      flacher, weich gerundeter Hut in verblasstem Weinrot mit runden cremeweißen Tupfen und rotem Randwulst, Unterseite helles Holz mit Rippen ----
		{ const kx = cx + 13, kz = zf - 12, ky = this.th(kx, kz), HW = 2.3, K = G.add(new THREE.Group()) && G.children[G.children.length - 1]; K.position.set(kx, ky, kz); K.name = 'fall-kiosk';
			const koerper = canvasTex(1024, 256, (x, bb, h) => { x.fillStyle = '#e2d3a8'; x.fillRect(0, 0, bb, h); const q2 = zufall(12), PW = bb / 8;
				for (let y2 = 0; y2 < h; y2 += 11) { x.fillStyle = `rgba(110,85,50,${0.28 + q2() * 0.12})`; x.fillRect(0, y2, bb, 1.2); x.fillStyle = `rgba(255,248,225,${0.1 + q2() * 0.1})`; x.fillRect(0, y2 + 2, bb, 3); }
				for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(120,95,60,${q2() * 0.12})`; x.fillRect(q2() * bb, q2() * h, 6 + q2() * 40, 1); }
				for (let pn = 0; pn < 8; pn++) { const x0 = pn * PW; x.fillStyle = 'rgba(95,70,40,0.55)'; x.fillRect(x0 - 3, 0, 6, h); x.fillStyle = 'rgba(245,236,205,0.9)'; x.fillRect(x0 + 3, 0, 4, h);   // Pfosten
					if (pn === 7) { x.fillStyle = '#2a2420'; x.fillRect(x0 + 14, 82, PW - 28, 66); x.fillStyle = '#5b4630'; x.fillRect(x0 + 16, 118, PW - 32, 30); x.fillStyle = '#d6c8a0'; x.fillRect(x0 + 10, 76, PW - 20, 7); x.fillRect(x0 + 10, 148, PW - 20, 7); x.fillRect(x0 + 10, 76, 6, 80); x.fillRect(x0 + PW - 16, 76, 6, 80); }   // Tresenöffnung
					else { x.fillStyle = '#d9cc9f'; x.fillRect(x0 + 12, 74, PW - 24, 78); x.fillStyle = '#566069'; x.fillRect(x0 + 18, 80, PW - 36, 66); const gr = x.createLinearGradient(0, 80, 0, 146); gr.addColorStop(0, 'rgba(180,200,215,0.5)'); gr.addColorStop(1, 'rgba(50,60,70,0.3)'); x.fillStyle = gr; x.fillRect(x0 + 18, 80, PW - 36, 66);
						x.fillStyle = 'rgba(250,250,248,0.95)'; for (let gi = 0; gi < 7; gi++) { x.beginPath(); x.moveTo(x0 + 18 + gi * (PW - 36) / 7, 80); x.lineTo(x0 + 18 + (gi + 1) * (PW - 36) / 7, 80); x.lineTo(x0 + 18 + (gi + 0.5) * (PW - 36) / 7, 80 + 38 + (gi % 2) * 8); x.fill(); }
						x.fillStyle = 'rgba(250,250,248,0.9)'; x.fillRect(x0 + 18, 80, PW - 36, 32); x.fillStyle = '#d6c8a0'; x.fillRect(x0 + 8, 150, PW - 16, 8); x.fillRect(x0 + PW / 2 - 2, 74, 4, 78); } } });
			koerper.wrapS = THREE.RepeatWrapping; const prof = []; for (let i = 0; i <= 14; i++) { const t = i / 14, yy = t * 2.3; prof.push(new THREE.Vector2(1.52 + 0.2 * Math.sin(Math.PI * Math.pow(t, 0.85)) * (1 - 0.15 * t), yy)); }
			const lg = new THREE.LatheGeometry(prof, 32); lg.rotateY(Math.PI / 8 + Math.PI); const kb = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ map: koerper, roughness: 0.75, side: THREE.DoubleSide })); kb.castShadow = true; kb.receiveShadow = true; K.add(kb);
			{ const sg = new THREE.CylinderGeometry(1.62, 1.7, 1.5, 32); sg.translate(0, -0.55, 0); const sk = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0x8a8780, roughness: 0.95 })); sk.receiveShadow = true; K.add(sk); }   // Betonsockel, auch am Hang
			{ const cg = new THREE.BoxGeometry(1.15, 0.07, 0.4); cg.translate(0, 1.0, -1.88); const ct = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0xcdbd8f, roughness: 0.8 })); ct.castShadow = true; K.add(ct); }    // Tresenbrett
			const hutTex = canvasTex(512, 512, (x, bb, h) => { const g = x.createRadialGradient(256, 256, 20, 256, 256, 256); g.addColorStop(0, '#a4404e'); g.addColorStop(0.8, '#8f3443'); g.addColorStop(0.9, '#7c2635'); g.addColorStop(1, '#5e1a28'); x.fillStyle = g; x.fillRect(0, 0, bb, h); const q2 = zufall(77); for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(255,255,255,${q2() * 0.04})`; x.fillRect(q2() * bb, q2() * h, 2, 1); }
				const ds = []; for (let t = 0; t < 400 && ds.length < 26; t++) { const px = 40 + q2() * 432, py2 = 40 + q2() * 432, rr = 13 + q2() * 22; if (Math.hypot(px - 256, py2 - 256) > 232 - rr) continue; if (ds.some(d => Math.hypot(d[0] - px, d[1] - py2) < d[2] + rr + 8)) continue; ds.push([px, py2, rr]); }
				for (const [px, py2, rr] of ds) { x.fillStyle = 'rgba(236,224,196,0.93)'; x.beginPath(); x.arc(px, py2, rr, 0, 6.2832); x.fill(); x.fillStyle = 'rgba(200,185,155,0.35)'; x.beginPath(); x.arc(px + rr * 0.15, py2 + rr * 0.2, rr * 0.8, 0, 6.2832); x.fill(); } });
			const hp = []; for (let i = 0; i <= 18; i++) { const t = i / 18, rr = (HW - 0.12) * t; hp.push(new THREE.Vector2(rr, 0.62 * (1 - Math.pow(t, 2.3)))); } for (const [rr, yy] of [[HW - 0.08, -0.02], [HW, -0.09], [HW + 0.02, -0.17], [HW - 0.04, -0.24], [HW - 0.14, -0.22]]) hp.push(new THREE.Vector2(rr, yy));
			const hg = new THREE.LatheGeometry(hp.reverse(), 40), hpos = hg.attributes.position, huv = hg.attributes.uv; for (let i = 0; i < hpos.count; i++) huv.setXY(i, hpos.getX(i) / (2 * HW) + 0.5, hpos.getZ(i) / (2 * HW) + 0.5);
			const hut = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ map: hutTex, roughness: 0.55, metalness: 0.03, side: THREE.DoubleSide })); hut.position.y = 2.42; hut.castShadow = true; K.add(hut);
			const ut = canvasTex(256, 256, (x, bb, h) => { x.fillStyle = '#d8c694'; x.fillRect(0, 0, bb, h); x.strokeStyle = 'rgba(110,85,50,0.55)'; x.lineWidth = 2; for (let i = 0; i < 24; i++) { const an = i / 24 * 6.2832; x.beginPath(); x.moveTo(128 + Math.cos(an) * 14, 128 + Math.sin(an) * 14); x.lineTo(128 + Math.cos(an) * 128, 128 + Math.sin(an) * 128); x.stroke(); } x.strokeStyle = 'rgba(80,55,30,0.7)'; x.lineWidth = 4; for (let i = 0; i < 8; i++) { const an = i / 8 * 6.2832; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(an) * 128, 128 + Math.sin(an) * 128); x.stroke(); } }, false);
			const ug = new THREE.CircleGeometry(HW - 0.1, 40); ug.rotateX(Math.PI / 2); const unt = new THREE.Mesh(ug, new THREE.MeshStandardMaterial({ map: ut, roughness: 0.85, side: THREE.DoubleSide })); unt.position.y = 2.4; K.add(unt); }
		this.scene.add(G);
	}
	gischtAktu(z) {
		for (const n of this.nebel) { const u = (z * n.v + n.ph) % 1; n.sp.position.set(n.x + Math.sin(z * 0.3 + n.ph * 9) * 0.3, n.y + u * n.rise, n.z - u * n.rise * 0.6); const s = n.s * (0.9 + u * 0.3); n.sp.scale.set(s, s, 1); n.m.opacity = n.o * Math.sin(Math.PI * u); }
		for (const b of this.buescheln || []) { const k = 0.85 + 0.2 * Math.sin(z * 2.3 + b.ph); b.sp.scale.set(b.s * k, b.s * 0.8 * (2 - k), 1); b.sp.position.y = b.y + 0.08 * Math.sin(z * 1.7 + b.ph); b.m.opacity = 0.5 + 0.15 * Math.sin(z * 3.1 + b.ph * 2); }
		for (const [pl, m, ph] of this.schaum) { pl.rotation.z = ph + z * 0.05; m.opacity = 0.45 + 0.12 * Math.sin(z * 0.9 + ph); }
	}
}
