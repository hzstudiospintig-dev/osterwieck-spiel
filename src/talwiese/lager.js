// HZ Untergrund: bewegliche Dinge im Lager und in den Hallenecken (15.12.2026, Aufträge Ole 10 + 15.2): Europaletten (1200 × 800 × 144 mm) und Kisten
// mit eigener Physik (physik.js). Gabelstapler, andere Fahrzeuge und Figuren schieben, heben, stapeln und werfen sie um.
// Plan (Lage jedes Dings): lagerbau.js · Zeichnen: je Art ein InstancedMesh · Netz: Feld „lo“ im Stand, nur der Rechner mit der Physik sendet.
// Rechnen tut ein Gerät pro Halle (Führer = wer im Lager ist, sonst kleinste Kennung in der Halle); die anderen übernehmen Lage und Schlafzustand
// und zeigen sie weich. Jede Nachricht trägt höchstens 7 Dinge (alle wachen zuerst, dazu reihum ein ruhendes zum Aufholen für Neue).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Starr, europalette, PAL } from './physik.js';
import { PLAN, KISTEN, LAGER } from './lagerbau.js';

const V3 = THREE.Vector3, PI = Math.PI, r3 = v => Math.round(v * 1000) / 1000;

// ---------- Aussehen ----------
export function palettenGitter() {
	const teile = [], y0 = -0.072, farbe = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
	const box = (cx, cy, cz, sx, sy, sz, hex) => teile.push(farbe(new THREE.BoxGeometry(sx, sy, sz).translate(cx, cy, cz), hex));
	const holz = i => [0xcfab74, 0xc19c64, 0xd3b27c, 0xbb965e][i % 4];
	for (let i = 0; i < 5; i++) box(0, y0 + 0.133, -0.33 + i * 0.165, 1.2, 0.022, 0.145, holz(i)); // Deckbretter
	for (const z of [-0.3275, 0, 0.3275]) box(0, y0 + 0.089, z, 1.2, 0.022, 0.145, 0xb08850); // Querlage über den Klötzen
	for (const x of [-0.5275, 0, 0.5275]) for (const z of [-0.3275, 0, 0.3275]) box(x, y0 + 0.055, z, 0.145, 0.078, 0.145, 0xa58049); // Klötze
	for (const z of [-0.3275, 0, 0.3275]) box(0, y0 + 0.011, z, 1.2, 0.022, 0.145, 0xb8935a); // Bodenbretter
	return mergeGeometries(teile, false);
}
export function kistenBild(art) {
	const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
	if (art === 'karton') {
		g.fillStyle = '#b98f5a'; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 30; i++) g.fillRect(Math.random() * 128, Math.random() * 128, 20, 1);
		g.fillStyle = '#d8c79a'; g.fillRect(0, 54, 128, 20); g.fillStyle = '#3a3a3a'; g.font = 'bold 12px Arial'; g.fillText('HZ', 8, 100); g.fillRect(70, 90, 46, 4); g.fillRect(70, 98, 30, 3);
	} else if (art === 'holz') {
		g.fillStyle = '#a8793f'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#5a3d1c'; g.lineWidth = 4;
		for (let y = 0; y < 128; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
		g.strokeStyle = '#6a4a22'; g.lineWidth = 8; g.strokeRect(4, 4, 120, 120); g.beginPath(); g.moveTo(8, 8); g.lineTo(120, 120); g.stroke();
	} else {
		g.fillStyle = '#7d6c4c'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#3d3320'; g.lineWidth = 6; g.strokeRect(5, 5, 118, 118); g.beginPath(); g.moveTo(8, 8); g.lineTo(120, 120); g.moveTo(120, 8); g.lineTo(8, 120); g.stroke();
		g.fillStyle = '#e0b020'; g.fillRect(40, 52, 48, 24); g.fillStyle = '#222'; g.font = 'bold 16px Arial'; g.fillText('HZ', 52, 70);
	}
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- kinematische Gestalten der Fahrzeuge (Fahrzeug-Koordinaten: z = vorn, x = links, y = hoch) ----------
const FZ_KASTEN = { kart: [1.0, 0.45, 1.6], golf: [1.15, 0.9, 2.3], roller: [0.5, 1.0, 1.0], super: [1.9, 0.5, 4.2], koloss: [2.4, 1.5, 5.2], board: [0.4, 0.2, 1.05], buggy: [1.8, 0.7, 1.8], stapler: null };
export const STAPLER = {
	rumpf: [{ h: [0.5, 0.25, 0.75], c: [0, 0.5, -0.1] }, { h: [0.48, 0.15, 0.25], c: [0, 0.86, -0.62] }, { h: [0.1, 0.24, 0.24], c: [0.5, 0.24, 0.52] }, { h: [0.1, 0.24, 0.24], c: [-0.5, 0.24, 0.52] }, { h: [0.13, 0.2, 0.2], c: [0.52, 0.2, -0.6] }, { h: [0.13, 0.2, 0.2], c: [-0.52, 0.2, -0.6] },
		{ h: [0.035, 1.05, 0.035], c: [0.3, 1.1, 0.78] }, { h: [0.035, 1.05, 0.035], c: [-0.3, 1.1, 0.78] }],
	// Zinken (Nachbesserung 15.12.2026): schmaler (7 cm) mit abgeflachter, schmalerer Spitze (Fase) – die Taschen der Europalette haben 38 cm Luft, die Zinken liegen im
	// Abstand 52 cm; so bleibt ±18 cm (Spitze ±21 cm) Spiel, und die Palette wird beim schrägen Anfahren nicht mehr weggeschoben, sondern die Zinken gleiten hinein.
	gabel: [{ h: [0.4, 0.25, 0.03], c: [0, 0.27, -0.02] }, { h: [0.035, 0.025, 0.44], c: [0.26, 0.03, 0.44] }, { h: [0.035, 0.025, 0.44], c: [-0.26, 0.03, 0.44] },
		{ h: [0.026, 0.0155, 0.07], c: [0.26, 0.027, 0.95] }, { h: [0.026, 0.0155, 0.07], c: [-0.26, 0.027, 0.95] }]
};
export const GABEL = { pivot: 0.9, max: 3.1, min: 0.03, tempo: 0.55, neigMax: 0.07 };
// Neigung der Gabel: unten waagerecht (zum Einfahren), angehoben leicht nach hinten gekippt (die Last lehnt am Mast)
export const gabelNeigung = h => -GABEL.neigMax * Math.min(1, Math.max(0, (h - 0.08) / 0.3));

export class Lager {
	constructor(T) {
		this.T = T; this.S = T.spiele; this.U = T.unterwelt; this.H = this.U.halle;
		const H = this.H, W = this;
		this.welt = new Starr({
			grund: (x, z, y) => { const g = H.bodenLokal(x, z, y + 0.6); return g === null ? -50 : g; },
			wand: (x, z) => W.wand(x, z)
		});
		this.gruppe = new THREE.Group(); this.gruppe.name = 'lager-objekte'; H.gruppe.add(this.gruppe);
		const pal = europalette(), kdef = {};
		for (const [k, v] of Object.entries(KISTEN)) kdef[k] = { shapes: [{ h: v.b.map(a => a / 2), c: [0, 0, 0] }], m: v.m, box: v.b, mu: 0.5, art: k };
		for (const f of PLAN.fest) this.welt.neuFest({ shapes: [{ h: f.h, c: [0, 0, 0] }] }, f.c[0], f.c[1], f.c[2]);
		this.koerper = [];
		for (const p of PLAN.palette) { const b = this.welt.neuKoerper(pal, p.x, p.y, p.z, p.yaw, true); b.art = 'pal'; this.koerper.push(b); }
		for (const k of PLAN.kisten) { const b = this.welt.neuKoerper(kdef[k.art], k.x, k.y, k.z, k.yaw, true); b.art = k.art; b.maß = KISTEN[k.art].b; this.koerper.push(b); }
		// Zeichnen
		const mats = { pal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 }) }, geos = { pal: palettenGitter() };
		this.meshes = {}; this.index = new Map(); // Körper → [Art, Platz]
		const zahl = {}; for (const b of this.koerper) zahl[b.art] = (zahl[b.art] || 0) + 1;
		for (const art of Object.keys(zahl)) {
			if (art !== 'pal') { geos[art] = new THREE.BoxGeometry(1, 1, 1); mats[art] = new THREE.MeshStandardMaterial({ map: kistenBild(art), roughness: 0.9, metalness: 0 }); }
			const m = new THREE.InstancedMesh(geos[art], mats[art], zahl[art]); m.frustumCulled = false; m.name = 'lager_' + art; m.count = zahl[art]; this.gruppe.add(m); this.meshes[art] = { m, n: 0 };
		}
		for (const b of this.koerper) { const e = this.meshes[b.art]; this.index.set(b, e.n++); b.neu = true; }
		this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.sc = new THREE.Vector3(1, 1, 1);
		this.zeichne(true);
		// kinematische Körper: Fahrzeuge (nach Fuhrpark-Nummer), Figuren (nach Kennung)
		this.kinFz = new Map(); this.kinM = new Map();
		this.fuehrer = null; this.ichFuehre = false; this.seq = 0; this.gesehen = new Map(); this.reihum = 0; this.sendT = 0; this.klang = 0;
		this.zonen = PLAN.zonen;
	}
	// Wände der Hallen: liegt der Punkt außerhalb aller Räume, schiebt die nächste Raumkante ihn zurück
	wand(x, z) {
		const H = this.H; if (H.imRaum(x, z)) return null;
		let best = null, bd = 1e9;
		for (const r of H.raeume) {
			const cx = Math.min(r[2], Math.max(r[0], x)), cz = Math.min(r[3], Math.max(r[1], z)), d = Math.hypot(x - cx, z - cz);
			if (d < bd) { bd = d; best = [cx, cz]; }
		}
		if (!best || bd > 3) return null;
		return { nx: (best[0] - x) / (bd || 1), nz: (best[1] - z) / (bd || 1), tiefe: bd };
	}
	nahe(x, z, rand = 4) { for (const q of this.zonen) if (x > q[0] - rand && x < q[2] + rand && z > q[1] - rand && z < q[3] + rand) return true; return false; }

	// ---------- Zeichnen ----------
	zeichne(alle = false) {
		const dirty = {};
		for (const b of this.koerper) {
			if (!alle && b.schlaf && !b.neu) continue;
			const e = this.meshes[b.art], i = this.index.get(b); b.neu = false;
			this.q.set(b.qx, b.qy, b.qz, b.qw); this.p.set(b.x, b.y, b.z);
			if (b.maß) this.sc.set(b.maß[0], b.maß[1], b.maß[2]); else this.sc.set(1, 1, 1);
			e.m.setMatrixAt(i, this.m4.compose(this.p, this.q, this.sc)); dirty[b.art] = 1;
		}
		for (const k in dirty) this.meshes[k].m.instanceMatrix.needsUpdate = true;
	}

	// ---------- Führung und Netz ----------
	bestimmeFuehrer() {
		const T = this.T, ich = T.api.ich, U = this.U, ids = [];
		const imLager = p => { const [x, z] = U.lokal(p.x, p.z); return x > LAGER.x0 - 3 && x < LAGER.x1 + 3 && z > LAGER.z0 - 3 && z < LAGER.z1 + 3; };
		const drin = [];
		if (ich.pos.y < -15 && U.inHalle(ich.pos)) drin.push({ id: String(ich.id), lager: imLager(ich.pos) });
		for (const s of T.api.andere.values()) if (s.da && s.pos && s.pos.y < -15 && U.inHalle(s.pos)) drin.push({ id: String(s.id), lager: imLager(s.pos) });
		drin.sort((a, b) => (b.lager - a.lager) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
		this.fuehrer = drin.length ? drin[0].id : null; this.ichFuehre = this.fuehrer === String(ich.id);
	}
	stand(s) {
		if (!this.ichFuehre || !this.T.api.andere.size) return;
		const aus = [], jetzt = performance.now();
		if (jetzt - this.sendT < 55) return; this.sendT = jetzt;
		for (const b of this.koerper) { if (aus.length >= 6) break; if (!b.schlaf || b.neuGelegt) { if (b.neuGelegt) b.neuGelegt = false; aus.push(b); } }
		if (aus.length < 7) { for (let k = 0; k < this.koerper.length && aus.length < 7; k++) { const b = this.koerper[this.reihum = (this.reihum + 1) % this.koerper.length]; if (!aus.includes(b)) { aus.push(b); break; } } }
		if (!aus.length) return;
		const f = [++this.seq]; for (const b of aus) f.push(b.id, r3(b.x), r3(b.y), r3(b.z), r3(b.qx), r3(b.qy), r3(b.qz), r3(b.qw), b.schlaf ? 1 : 0);
		s.lo = f;
	}
	empfange() {
		const T = this.T;
		for (const s of T.api.andere.values()) {
			const tw = T.twVon(s), lo = tw?.lo; if (!Array.isArray(lo) || lo.length < 10 || (lo.length - 1) % 9 || String(s.id) !== this.fuehrer || this.gesehen.get(s.id) === lo[0]) continue;
			this.gesehen.set(s.id, lo[0]);
			for (let i = 1; i < lo.length; i += 9) {
				const b = this.welt.dyn[lo[i]]; if (!b || !(lo.slice(i, i + 9).every(Number.isFinite))) continue;
				b.ziel = [lo[i + 1], lo[i + 2], lo[i + 3], lo[i + 4], lo[i + 5], lo[i + 6], lo[i + 7]]; b.zielSchlaf = !!lo[i + 8]; b.zielZeit = performance.now();
				if (Math.hypot(b.ziel[0] - b.x, b.ziel[1] - b.y, b.ziel[2] - b.z) > 2.5 || b.schlaf) { this.welt.setzeZustand(b, b.ziel, b.zielSchlaf); b.neu = true; }
			}
		}
		for (const b of this.koerper) { // weich nachziehen
			if (!b.ziel) continue;
			const a = 0.35, z = b.ziel; b.x += (z[0] - b.x) * a; b.y += (z[1] - b.y) * a; b.z += (z[2] - b.z) * a;
			b.qx += (z[3] - b.qx) * a; b.qy += (z[4] - b.qy) * a; b.qz += (z[5] - b.qz) * a; b.qw += (z[6] - b.qw) * a; const l = Math.hypot(b.qx, b.qy, b.qz, b.qw) || 1; b.qx /= l; b.qy /= l; b.qz /= l; b.qw /= l;
			b.schlaf = true; b.neu = true; // bei den anderen wird nicht gerechnet
			if (Math.hypot(z[0] - b.x, z[1] - b.y, z[2] - b.z) < 0.002 && b.zielSchlaf) { this.welt._matrix(b); this.welt._welt(b); b.ziel = null; }
			else { this.welt._matrix(b); this.welt._welt(b); }
		}
	}

	// ---------- Fahrzeuge und Figuren als kinematische Körper ----------
	kinFuerFahrzeug(v) {
		let k = this.kinFz.get(v); if (k) return k;
		const W = this.welt;
		if (v.art === 'stapler') k = { rumpf: W.neuKin({ shapes: STAPLER.rumpf }), gabel: W.neuKin({ shapes: STAPLER.gabel }) };
		else { const [b, h, l] = FZ_KASTEN[v.art] || [1.4, 0.8, 2.4]; k = { rumpf: W.neuKin({ shapes: [{ h: [b / 2, h / 2, l / 2], c: [0, h / 2 + 0.05, 0] }] }) }; }
		this.kinFz.set(v, k); return k;
	}
	setzeKinFahrzeug(v, an) {
		const k = this.kinFuerFahrzeug(v), W = this.welt;
		if (!an) { for (const b of Object.values(k)) W.loeschKin(b); return; }
		W.setzeKin(k.rumpf, v.x, v.y, v.z, v.r, 0, true);
		if (k.gabel) { // Gabel: Drehpunkt 0,9 m vor der Fahrzeugmitte, auf Höhe des Gabelträgers
			const h = v.gabelH ?? 0.03, c = Math.cos(v.r), s = Math.sin(v.r);
			W.setzeKin(k.gabel, v.x + s * GABEL.pivot, v.y + h, v.z + c * GABEL.pivot, v.r, gabelNeigung(h) * 1, true);
		}
	}
	kinMensch(id) { let k = this.kinM.get(id); if (!k) { k = this.welt.neuKin({ shapes: [{ h: [0.28, 0.9, 0.28], c: [0, 0.9, 0] }] }); this.kinM.set(id, k); } return k; }

	update(dt) {
		if (!this.U.gruppe.visible) { this.gruppe.visible = false; return; }
		const T = this.T, ich = T.api.ich, H = this.H, U = this.U, kam = T.api.camera.position;
		const [kx, kz] = U.lokal(kam.x, kam.z); let nah = false; for (const q of this.zonen) if (kx > q[0] - 80 && kx < q[2] + 80 && kz > q[1] - 80 && kz < q[3] + 80) { nah = true; break; }
		this.gruppe.visible = nah; if (!nah) return;
		this.bestimmeFuehrer();
		if (!this.ichFuehre) { this.empfange(); this.zeichne(); return; }
		// Ich rechne: kinematische Körper setzen
		const F = this.S.fuhrpark, mein = T.modus?.von === F ? T.modus.v : null;
		for (const v of F.liste) this.setzeKinFahrzeug(v, this.nahe(v.x, v.z, 5) && (v === mein || !!v.fremd || v.art === 'stapler' || Math.hypot(v.vx, v.vz) > 0.05));
		// Figuren: ich (zu Fuß) und Mitspieler
		const figur = (id, pos, aktiv) => { const k = this.kinMensch(id), [x, z] = U.lokal(pos.x, pos.z), y = pos.y - H.gruppe.position.y; if (aktiv && this.nahe(x, z, 3)) this.welt.setzeKin(k, x, y, z, 0, 0, true); else this.welt.loeschKin(k); };
		figur('ich', ich.pos, ich.imAuto < 0 && !T.modus && ich.pos.y < -15);
		for (const s of T.api.andere.values()) if (s.da && s.pos) figur(String(s.id), s.pos, s.pos.y < -15 && !(s.imAuto >= 0)); else if (this.kinM.has(String(s.id))) this.welt.loeschKin(this.kinM.get(String(s.id)));
		this.welt.schritt(Math.min(dt, 1 / 20));
		for (const b of this.koerper) if (!b.schlaf) b.neu = true;
		this.zeichne();
		// Ton: Paletten und Kisten schlagen auf
		const jetzt = performance.now();
		if (this.welt.schlaege.length && jetzt - this.klang > 90) { const s = this.welt.schlaege.reduce((a, b) => b.v > a.v ? b : a), p = U.inWelt(s.x, s.y, s.z), d = Math.hypot(p.x - kam.x, p.z - kam.z); if (d < 40) { this.klang = jetzt; T.ton.klonk?.(Math.min(0.8, s.v / 7) * (1 - d / 45)); } }
	}
}
