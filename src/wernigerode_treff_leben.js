// Wernigerode, Treffpunkt: gemeinsame Bausteine fürs Mitmachen (31.12.2026): Essen/Trinken in der Hand (für alle sichtbar), Zeitstempel im Netzfeld „tw.wt“, Anzeigen (Zapfsäulen), Wasser-/Schaumstrahl,
// Dauertöne (Wasser, Pumpe, Sauger), Suche nach dem Auto an einer Stelle, Hilfen fürs Hinsetzen. Nichts davon kennt Geld: Anzeigen sind nur Zierde.
// Netz (Talwiese-Feld „tw“ jedes Spielers): wt = { z: [[Säule, Start]], w: [[Box, Start, Stufe]], s: [[Sauger, Start]], d: [[Drive-Nr, Start]] } (Start = Date.now() in ms, nur die letzten 150 s), wk = [Ware, am Mund 0/1].
import * as THREE from 'three';
import { baueGegenstand, halteGegenstand, handFrei } from './aral/ware.js';
import { TON, ausgang } from './ton.js';
import { rauschQuelle, filter, pegel } from './ton_basis.js';

// ---------- Waren: 0–3 wie in der Aral-Halle (Kaffee, Bockwurst, Limo, Muffin), 4… neu. Reihenfolge ist die Kennung im Netz: nur hinten anfügen.
export const WAREN = [
	{ holen: 'Kaffee holen', dank: 'Bitte schön, ein Kaffee.', leer: 'Kaffee ausgetrunken.', schluck: 8 },
	{ holen: 'Bockwurst holen', dank: 'Guten Appetit!', leer: 'Aufgegessen.', schluck: 6 },
	{ holen: 'Limo nehmen', dank: 'Kalte Limo.', leer: 'Dose leer.', schluck: 7 },
	{ holen: 'Muffin holen', dank: 'Guten Appetit!', leer: 'Aufgegessen.', schluck: 4 },
	{ holen: 'Burger holen', dank: 'Guten Appetit!', leer: 'Burger aufgegessen.', schluck: 6 },
	{ holen: 'Pommes holen', dank: 'Frisch und heiß.', leer: 'Pommes alle.', schluck: 6 },
	{ holen: 'Cola holen', dank: 'Eiskalt.', leer: 'Becher leer.', schluck: 7 },
	{ holen: 'Eis holen', dank: 'Schön kalt.', leer: 'Eis aufgegessen.', schluck: 5 },
	{ holen: 'Salat holen', dank: 'Guten Appetit!', leer: 'Salat gegessen.', schluck: 5 },
	{ holen: 'Latte holen', dank: 'Ein Latte, bitte sehr.', leer: 'Latte ausgetrunken.', schluck: 8 },
];
export const W = { KAFFEE: 0, WURST: 1, LIMO: 2, MUFFIN: 3, BURGER: 4, POMMES: 5, COLA: 6, EIS: 7, SALAT: 8, LATTE: 9 };
const M = {}, G = {};
const mat = f => M[f] || (M[f] = new THREE.MeshStandardMaterial({ color: f, roughness: 0.6 }));
const zyl = (r0, r1, h, n = 14) => { const k = [r0, r1, h, n].join(); return G[k] || (G[k] = new THREE.CylinderGeometry(r1, r0, h, n)); };
const box = (x, y, z) => { const k = [x, y, z].join(); return G['b' + k] || (G['b' + k] = new THREE.BoxGeometry(x, y, z)); };
// aufrecht, Griffpunkt = 0, Blick der Figur = +Z
export function baueWare(typ) {
	if (typ < 4) return baueGegenstand(typ);
	const g = new THREE.Group(), t = (geo, f, y = 0, z = 0, x = 0) => { const m = new THREE.Mesh(geo, mat(f)); m.position.set(x, y, z); m.userData.keinSchatten = true; g.add(m); return m; };
	if (typ === W.BURGER) { t(zyl(0.046, 0.05, 0.03, 14), 0xd9a55c, -0.03); t(zyl(0.05, 0.05, 0.012, 14), 0x5a3320, -0.005); t(zyl(0.05, 0.05, 0.008, 14), 0xe2c02a, 0.007); t(zyl(0.05, 0.05, 0.008, 14), 0x4b8f4f, 0.016); t(zyl(0.05, 0.043, 0.032, 14), 0xd9a55c, 0.036); }
	else if (typ === W.POMMES) { t(box(0.07, 0.085, 0.032), 0xc8102e, -0.01); for (let i = 0; i < 9; i++) t(box(0.008, 0.06, 0.008), 0xe8bf3a, 0.065 + (i % 3) * 0.004, ((i % 3) - 1) * 0.008, (Math.floor(i / 3) - 1) * 0.014); }
	else if (typ === W.COLA) { t(zyl(0.036, 0.045, 0.13), 0xc8102e, 0.02); t(zyl(0.047, 0.047, 0.012), 0xf4f2ec, 0.092); t(zyl(0.004, 0.004, 0.09, 6), 0xf4f2ec, 0.14, 0, 0.01); }
	else if (typ === W.EIS) { t(zyl(0.032, 0.04, 0.06), 0xf4f2ec, -0.02); t(new THREE.SphereGeometry(0.042, 12, 9), 0xf0e8d8, 0.035).scale.y = 0.8; t(new THREE.SphereGeometry(0.025, 10, 8), 0xf0e8d8, 0.07); t(box(0.006, 0.05, 0.006), 0x6a4a34, 0.07, 0, 0.012); }
	else if (typ === W.SALAT) { t(zyl(0.05, 0.07, 0.05, 16), 0xf4f2ec, -0.01); t(new THREE.SphereGeometry(0.058, 12, 8), 0x4b8f4f, 0.025).scale.y = 0.5; t(new THREE.SphereGeometry(0.012, 6, 5), 0xc8412f, 0.05, 0.02, 0.02); }
	else if (typ === W.LATTE) { t(zyl(0.033, 0.04, 0.115), 0xf4f2ec, 0.02); t(zyl(0.0345, 0.0395, 0.05), 0x6a4a34, 0.022); t(zyl(0.043, 0.041, 0.012), 0x3a2418, 0.083); }
	g.scale.setScalar(1.15); return g;
}

// ---------- Ware in der Hand (eigene und die der Mitspieler) ----------
const PAUSE = 5.5;
export class Essen {
	constructor(T) { this.T = T; this.ware = null; this.fremd = new Map(); }
	nimm(typ) { this.ware?.g.removeFromParent(); this.ware = { typ, g: baueWare(typ), t: 0, z: 0 }; this.T.api.kurzTipp(WAREN[typ].dank, 1800); this.T.ton?.fang?.(true); }
	hat() { return this.ware !== null; }
	stand(s) { if (this.ware) s.wk = [this.ware.typ, this.ware.z > 0.4 ? 1 : 0]; }
	update(dt) {
		const a = this.T.api, w = this.ware, ich = a.ich;
		if (w) {
			if (!(ich.imAuto >= 0)) w.t += dt; const p = w.t % PAUSE, mund = p > 3.6 && p < 4.9; w.z += ((mund ? 1 : 0) - w.z) * Math.min(1, dt * 5);
			if (w.t / PAUSE >= WAREN[w.typ].schluck) { w.g.removeFromParent(); this.ware = null; a.kurzTipp(WAREN[w.typ].leer, 1600); handFrei(ich.figur); }
			else if (ich.figur) halteGegenstand(w.g, ich.figur, w.z, ich.imAuto >= 0 || !!this.T.modus);
		}
		const da = new Set();
		for (const s of a.andere.values()) {
			const kf = this.T.twVon(s)?.wk; if (!Array.isArray(kf) || !WAREN[kf[0]] || !s.figur) continue; da.add(s.id);
			let e = this.fremd.get(s.id); if (!e || e.typ !== kf[0]) { e?.g.removeFromParent(); this.fremd.set(s.id, e = { typ: kf[0], g: baueWare(kf[0]), z: 0 }); }
			e.f = s.figur; e.z += ((kf[1] ? 1 : 0) - e.z) * Math.min(1, dt * 5); halteGegenstand(e.g, s.figur, e.z, s.imAuto >= 0);
		}
		for (const [id, e] of this.fremd) if (!da.has(id)) { e.g.removeFromParent(); handFrei(e.f); this.fremd.delete(id); }
	}
}

// ---------- Zeitstempel teilen ----------
export const FRIST = 150000;
export function andereWt(T) { const aus = []; for (const s of T.api.andere.values()) { const w = T.twVon(s)?.wt; if (w && typeof w === 'object') aus.push(w); } return aus; }
// jüngster Start je Schlüssel (Zahl) aus eigener Liste und denen der Mitspieler: liefert Map Nr → [Start, Stufe]
export function jungeStarts(T, eigene, feld) {
	const m = new Map(), jetzt = Date.now(), nimm = l => { if (!Array.isArray(l)) return; for (const e of l) { if (!Array.isArray(e) || !Number.isFinite(e[0]) || !Number.isFinite(e[1])) continue; if (jetzt - e[1] > FRIST) continue; const a = m.get(e[0]); if (!a || e[1] > a[0]) m.set(e[0], [Math.min(e[1], jetzt + 2000), Number.isFinite(e[2]) ? e[2] : 0]); } };
	nimm(eigene); for (const w of andereWt(T)) nimm(w[feld]);
	return m;
}

// ---------- Fahrzeuge in der Nähe ----------
export function autoBei(api, x, z, r, ohneFlug = true) {
	let best = null, nah = r;
	for (const a of api.autos || []) {
		if (!a?.pos || a.istHeli || a.istFlugzeug || a.istFlug || (a.gruppe && !a.gruppe.visible)) continue;
		const d = Math.hypot(a.pos.x - x, a.pos.z - z); if (d < nah) { nah = d; best = a; }
	}
	void ohneFlug; return best;
}
// Auto-Koordinaten: x,z in der Karosserie (lokal) → Welt; Blick = +z, links = +x
export function autoWelt(a, lx, lz) { const s = Math.sin(a.richtung), c = Math.cos(a.richtung); return [a.pos.x + lx * c + lz * s, a.pos.z - lx * s + lz * c]; }
export function autoLokal(a, x, z) { const s = Math.sin(a.richtung), c = Math.cos(a.richtung), dx = x - a.pos.x, dz = z - a.pos.z; return [dx * c - dz * s, dx * s + dz * c]; }
export const tempoVon = a => Math.abs(a.fahrt ?? a.tempo ?? 0);

// ---------- Anzeigen: Zapfsäulen-Displays auf einem Bild (ein Zeichenaufruf) ----------
export class Anzeigen {
	constructor(liste) { // liste = [{ x, y, z, nx, nz, b, h }] je Anzeige (Mitte, Blickrichtung in der Ebene, Größe)
		this.n = liste.length; this.spalten = 6; this.zeilen = Math.ceil(this.n / this.spalten); this.zw = 192; this.zh = 112;
		this.canvas = document.createElement('canvas'); this.canvas.width = this.spalten * this.zw; this.canvas.height = this.zeilen * this.zh; this.x = this.canvas.getContext('2d');
		this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.text = new Array(this.n).fill('');
		const P = [], U = [], I = [];
		liste.forEach((e, i) => {
			const rx = e.nz, rz = -e.nx, c = i % this.spalten, r = Math.floor(i / this.spalten), u0 = c / this.spalten, u1 = (c + 1) / this.spalten, v1 = 1 - r / this.zeilen, v0 = 1 - (r + 1) / this.zeilen, o = P.length / 3;
			for (const [a, b, uu, vv] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) { P.push(e.x + rx * a * e.b / 2 + e.nx * 0.004, e.y + b * e.h / 2, e.z + rz * a * e.b / 2 + e.nz * 0.004); U.push(uu, vv); }
			I.push(o, o + 1, o + 2, o, o + 2, o + 3);
		});
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeBoundingSphere();
		this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.tex, side: THREE.DoubleSide, toneMapped: false })); this.mesh.name = 'treff-anzeigen';
		for (let i = 0; i < this.n; i++) this.setze(i, 0, 0, true);
	}
	// euro, liter als Zahlen; an = false: dunkel
	setze(i, euro, liter, aus = false) {
		const t = aus ? 'x' : euro.toFixed(2) + '|' + liter.toFixed(1); if (this.text[i] === t) return; this.text[i] = t;
		const c = i % this.spalten, r = Math.floor(i / this.spalten), x = this.x, X = c * this.zw, Y = r * this.zh;
		x.fillStyle = '#10161a'; x.fillRect(X, Y, this.zw, this.zh); x.fillStyle = '#c4dba6'; x.fillRect(X + 8, Y + 8, this.zw - 16, 44); x.fillRect(X + 8, Y + 58, this.zw - 16, 44);
		x.fillStyle = '#1b2a14'; x.font = 'bold 34px "Courier New", monospace'; x.textAlign = 'right'; x.textBaseline = 'middle';
		x.fillText(euro.toFixed(2).replace('.', ','), X + this.zw - 38, Y + 31); x.fillText(liter.toFixed(2).replace('.', ','), X + this.zw - 38, Y + 81);
		x.font = 'bold 18px Arial'; x.textAlign = 'left'; x.fillText('€', X + this.zw - 30, Y + 31); x.fillText('L', X + this.zw - 30, Y + 81);
		this.tex.needsUpdate = true;
	}
}

// ---------- Strahl, Schaum, Funken: ein Punktgitter für alles (Teilchen laufen auf der CPU) ----------
export class Spray {
	constructor(max = 900) {
		this.max = max; this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.farbe = new Float32Array(max * 3); this.leben = new Float32Array(max); this.dauer = new Float32Array(max); this.groesse = new Float32Array(max); this.n = 0; this.kopf = 0; this.bodenY = -1e9; this.letzt = false;
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.farbe, 3)); g.setAttribute('size', new THREE.BufferAttribute(this.groesse, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
		const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
		const tex = new THREE.CanvasTexture(c);
		this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, skala: { value: 600 } }, transparent: true, depthWrite: false, vertexColors: true,
			vertexShader: 'attribute float size; varying vec3 vc; uniform float skala; void main(){ vc = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * skala / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }',
			fragmentShader: 'uniform sampler2D map; varying vec3 vc; void main(){ vec4 t = texture2D(map, gl_PointCoord); if (t.a < 0.04) discard; gl_FragColor = vec4(vc, t.a * 0.85); }' });
		this.punkte = new THREE.Points(g, this.mat); this.punkte.frustumCulled = false; this.punkte.name = 'treff-spray'; this.g = g;
		for (let i = 0; i < max; i++) this.groesse[i] = 0;
	}
	emit(x, y, z, vx, vy, vz, dauer, r, gr, b, groesse = 0.08) {
		const i = this.kopf; this.kopf = (this.kopf + 1) % this.max; const k = i * 3;
		this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z; this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz; this.farbe[k] = r; this.farbe[k + 1] = gr; this.farbe[k + 2] = b; this.leben[i] = dauer; this.dauer[i] = dauer; this.groesse[i] = groesse;
	}
	update(dt, schwer = 9.0) {
		let an = 0;
		for (let i = 0; i < this.max; i++) {
			if (this.leben[i] <= 0) continue; an++; this.leben[i] -= dt; const k = i * 3;
			if (this.leben[i] <= 0) { this.groesse[i] = 0; continue; }
			this.vel[k + 1] -= schwer * dt; this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
			if (this.pos[k + 1] < this.bodenY) { this.pos[k + 1] = this.bodenY; this.vel[k] *= 0.3; this.vel[k + 1] = 0; this.vel[k + 2] *= 0.3; }
		}
		this.g.attributes.position.needsUpdate = an > 0 || this.letzt; this.g.attributes.size.needsUpdate = an > 0 || this.letzt; this.g.attributes.color.needsUpdate = an > 0 || this.letzt; this.letzt = an > 0; return an;
	}
}

// ---------- Dauerton: gefiltertes Rauschen, Lautstärke nach Nähe ----------
export class Dauerton {
	constructor(art = 'weiss', typ = 'bandpass', f = 2500, q = 0.7, maxLaut = 0.25) { this.art = art; this.typ = typ; this.f = f; this.q = q; this.max = maxLaut; this.k = null; }
	update(laut, f2) {
		const c = TON.ctx; if (!c || c.state !== 'running' || TON.aus) { return; }
		if (!this.k) { if (laut < 0.01) return; const ziel = ausgang('umwelt'); if (!ziel) return; const q = rauschQuelle(c, this.art), fl = filter(c, this.typ, this.f, this.q), g = pegel(c, 0); q.connect(fl); fl.connect(g); g.connect(ziel); this.k = { q, fl, g }; }
		this.k.g.gain.setTargetAtTime(laut * this.max, c.currentTime, 0.12); if (f2) this.k.fl.frequency.setTargetAtTime(f2, c.currentTime, 0.2);
	}
}
// Abstand → 0…1 (weich)
export const naeheZu = (p, x, z, weit) => { const d = Math.hypot(p.x - x, p.z - z); return Math.max(0, 1 - d / weit) ** 1.6; };
// Spieler-Orte (eigener und Mitspieler) für Türen, Treff
export function leutePos(api) { const aus = [api.ich.pos]; for (const s of api.andere.values()) if (s.da && s.pos) aus.push(s.pos); return aus.filter(Boolean); }

// kurze Beschriftung des Handy-Knopfes zu einem Angebot
export const kurzVon = t => /^Tanken/.test(t) ? 'Tanken' : /Zapfpistole/.test(t) ? 'Einhängen' : /Wäsche|Programm|Waschprogramm/.test(t) ? 'Waschen' : /Staubsauger an/.test(t) ? 'Saugen' : /Staubsauger aus/.test(t) ? 'Aus' : /bestellen/i.test(t) ? 'Bestellen' : /holen|nehmen/i.test(t) ? 'Holen' : undefined;
