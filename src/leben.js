// Leben in den Orten (15.12.2026, Auftrag 16/17: „alles, was Leben und Realismus in die Orte bringt“).
// Neu (vorher gab es nur Parkautos, Tauben am Markt und Wild draußen):
//   Fußgänger   gehen auf den Gehwegen der Ortsstraßen (aus den Wegdaten der Kacheln, `io`-Straßen) hin und her; dazu Grüppchen, die an
//               Markt, Läden, Bäckern, Banken, Bahnhof und Rathäusern stehen. Nachts weniger. Instanziert: 6 Zeichenaufrufe für alle zusammen.
//   Details     an Hauswänden zur Straße hin: Mülltonnen, Blumenkästen; gelbe Briefkästen nur an den echten Standorten (daten/details/briefkaesten.json);
//               im Dezember/Januar Lichterketten an den Fassaden (nachts leuchtend, auf Ultra mit Bloom). Je Kachel ein einziges Gitter.
//   Schornsteine im Winter (Okt–März): Rauchfahnen aus den Schornsteinen der Häuser in der Nähe (gebaeude_detail.js merkt sich die Lage).
// Positionen kommen nur aus vorhandenen Daten (Wege, Hauswände der Kacheln); alles, was in einem Gebäude oder einer Sperrfläche stünde, fällt weg (welt.blockiert).
// Je Qualitätsstufe (LEBEN): minimal und niedrig wenig · mittel · hoch · ultra am meisten und weiter. Einstellung „Leben in den Orten“ (aus = nichts).
// Einhängen (main.js): leben = new Leben({ scene, camera, renderer, welt, ich, stufe, wetter, tageszeit }); leben.update(dt, jetzt); leben.setzeAn(bool).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KAMINE } from './gebaeude_detail.js';
import { ORTSDATEN } from './welt_details.js';

const nr = (i, j) => (i + 512) * 1024 + (j + 512);
const LEBEN = {
	minimal: { geher: 4, steher: 4, requisit: 6, radius: 60, rauch: 3, kamin: 80 },
	niedrig: { geher: 7, steher: 6, requisit: 10, radius: 80, rauch: 5, kamin: 100 },
	mittel: { geher: 14, steher: 10, requisit: 14, radius: 120, rauch: 8, kamin: 110 },
	hoch: { geher: 26, steher: 20, requisit: 26, radius: 170, rauch: 16, kamin: 160 },
	ultra: { geher: 44, steher: 34, requisit: 48, radius: 270, rauch: 30, kamin: 240 },
};
const STRASSEN = new Set(['residential', 'living_street', 'tertiary', 'secondary', 'primary', 'unclassified', 'service', 'pedestrian', 'footway', 'path']);
const LEER = { waende: [], wege: [] };
const NURFUSS = new Set(['footway', 'path', 'steps', 'cycleway', 'bridleway', 'track', 'pedestrian']);
// Treffpunkte: Name, x, z, Anzahl Personen, Ring innen/außen (m) – Orte, wo Menschen stehen (Läden, Bäcker, Banken, Kirchen, Rathäuser, Bahnhof)
const TREFF = [
	['Markt Osterwieck', -250, -318, 5, 5, 12], ['Rathaus Osterwieck', -262, -301, 2, 6, 10], ['Stephani-Kirche', -280, -420, 2, 8, 14],
	['Edeka', 610, -127, 2, 10, 18], ['Aldi', 472, -158, 2, 10, 18], ['Netto', -199, -806, 2, 10, 18], ['Bahnhof', 262, -235, 2, 8, 14], ['Aral', -898, -141, 1, 8, 14],
	['Penny Badersleben', 11934, -2418, 3, 9, 16], ['Bäcker Hartung', 11931, -2435, 2, 5, 10], ['Volksbank Badersleben', 11960, -2447, 1, 5, 10], ['Sixti Badersleben', 12349, -2246, 2, 8, 14], ['Peter und Paul', 11811, -2004, 1, 8, 14],
	// Wernigerode Altstadt (31.12.2026): Markt, Rathaus, Ecken der Fußgängerzone (Lage nach Markt/Straßenmitte; Anzahl geschätzt)
	['Markt Wernigerode', 5296, 14772, 7, 5, 15], ['Rathaus Wernigerode', 5279, 14800, 3, 6, 11], ['Breite Straße Wernigerode', 5352, 14711, 3, 2, 6], ['Westernstraße Wernigerode', 5195, 14775, 3, 2, 6], ['Kohlmarkt Wernigerode', 5404, 14712, 2, 2, 5], ['Nicolaiplatz Wernigerode', 5405, 14664, 3, 3, 8], ['Burgstraße Wernigerode', 5555, 14610, 2, 2, 5], ['Marktstraße Wernigerode', 5322, 14835, 2, 2, 5],
	['Rathaus Dardesheim', 8338, -1263, 3, 6, 12], ['Sparkasse Dardesheim', 8300, -1387, 2, 6, 12], ['HEM Dardesheim', 9117, -763, 1, 8, 14], ['Stephanus Dardesheim', 8278, -1366, 2, 8, 14],
];
const SHIRT = [0x3f5f8a, 0x8a3f3f, 0x4d7a52, 0x6b5b3e, 0x2f2f35, 0x9a8f7c, 0x5c4a6e, 0xb08a3a, 0x3d6b6b, 0x7a7a7a, 0xa05a2c, 0x2b4a7a];
const HOSE = [0x23304a, 0x2a2a2e, 0x4b4036, 0x3a4256, 0x55524a, 0x1c1c20];
const HAUT = [0xf0c8a0, 0xe2b48a, 0xc98f63, 0xa8704a, 0x7a4e32, 0xf5d2b4];
const BLUMEN = [0xd94a5e, 0xf0e8f0, 0xe58cc0, 0x9a4fd0, 0xf2b630, 0xe85a2a];

function zufall(a, b, c = 0) { // fester Zufall aus drei Zahlen (0..1)
	let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c | 0) + 7, 2147483647);
	h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
}
const M = new THREE.Matrix4(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4(), V = new THREE.Vector3(), FARBE = new THREE.Color();

// ---------- einfache Körper, die zu einem Gitter verschmolzen werden ----------
class Teile {
	constructor() { this.liste = []; }
	// geo: Grundkörper · (x, y, z) Mitte · ry Drehung um die Hochachse · farbe
	dazu(geo, x, y, z, ry, farbe) {
		const g = geo.clone(); g.applyMatrix4(M.makeRotationY(ry).setPosition(x, y, z));
		const n = g.attributes.position.count, c = new Float32Array(n * 3); FARBE.set(farbe);
		for (let i = 0; i < n; i++) c.set([FARBE.r, FARBE.g, FARBE.b], i * 3);
		g.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.liste.push(g);
	}
	gitter(stoff) {
		if (!this.liste.length) return null;
		const g = mergeGeometries(this.liste, false); this.liste.forEach(q => q.dispose());
		if (!g) return null;
		const m = new THREE.Mesh(g, stoff); m.castShadow = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = true;
		g.computeBoundingSphere(); return m;
	}
}
const G = {
	tonne: new THREE.CylinderGeometry(0.3, 0.26, 1.0, 10), deckel: new THREE.CylinderGeometry(0.32, 0.32, 0.07, 10),
	kasten: new THREE.BoxGeometry(1, 0.2, 0.22), blume: new THREE.BoxGeometry(0.96, 0.1, 0.16),
	brief: new THREE.BoxGeometry(0.44, 0.56, 0.3), schlitz: new THREE.BoxGeometry(0.3, 0.05, 0.02), zettel: new THREE.BoxGeometry(0.2, 0.16, 0.012), pfosten: new THREE.BoxGeometry(0.08, 0.8, 0.08),
	tafel: new THREE.BoxGeometry(0.62, 0.9, 0.04), bein: new THREE.BoxGeometry(0.04, 0.9, 0.04), lampe: new THREE.BoxGeometry(0.09, 0.09, 0.09),
};

// Belebung nicht in Sonderbauten stellen (Carports, Läden, Höfe haben Teile ohne Kollision; 16.12.: Mülltonne steckte in der Carport-Leiste Schulzentor)
function nahSonderbau(welt, x, z) {
	const K = welt.K || 250, key = Math.floor(x / K) + ',' + Math.floor(z / K);
	for (const S of [welt.sonder, welt.sonder2, welt.sonder3, welt.sonderB?.sonder]) for (const b of S?.jeKachel?.get(key) || []) if (Math.hypot(x - b.x, z - b.z) < (b.r || 14)) return true;
	return false;
}
export class Leben {
	constructor({ scene, camera, renderer, welt, ich, stufe, wetter, tageszeit }) {
		this.scene = scene; this.camera = camera; this.renderer = renderer; this.welt = welt; this.ich = ich; this.stufe = stufe; this.wetter = wetter; this.tz = tageszeit;
		this.an = true; this.name = ''; this.P = LEBEN.hoch; this.kacheln = new Map(); this.geher = []; this.letzteSuche = 0; this.letzteKamine = 0; this.letzteTreff = 0; this.treffGebaut = new Map();
		this.stoffFest = new THREE.MeshLambertMaterial({ vertexColors: true }); this.stoffLicht = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true }); this.stoffLicht.userData.keinSchnee = true;
		this.stoffFest.userData.keinSchnee = false;
		const d = new Date(), mon = d.getMonth(); this.weihnacht = mon === 11 || (mon === 0 && d.getDate() <= 8) || new URLSearchParams(location.search).has('weihnacht');
		this.winter = mon >= 9 || mon <= 2 || new URLSearchParams(location.search).has('winter');
		this.brief = null; fetch('daten/details/briefkaesten.json').then(r => r.json()).then(d => { this.brief = d.k; this.entferneKacheln(true); }).catch(() => { this.brief = []; }); // echte Standorte [x, z, Drehung, geschätzt]
		this.bauMenschen();
		this.bauRauch();
		this.setzeStufe(stufe());
	}
	setzeAn(an) { this.an = !!an; if (!this.an) this.leere(); this.setzeStufe(this.stufe(), true); }
	setzeStufe(name, erzwingen = false) {
		if (name === this.name && !erzwingen) return;
		this.name = name; this.P = LEBEN[name] || LEBEN.hoch;
		const aus = !this.an || this.P.geher === 0;
		this.koerper.visible = !aus; this.rauchPunkte.visible = this.an && this.P.rauch > 0;
		for (const m of this.teileMesh) m.castShadow = name === 'hoch' || name === 'ultra';
		if (aus || this.geher.length > this.P.geher + this.P.steher) this.leere();
		if (!this.an || this.P.requisit === 0) this.entferneKacheln(true);
	}
	leere() { this.geher.length = 0; this.treffGebaut.clear(); for (const m of this.teileMesh) m.count = 0; }

	// ---------- Menschen: ein Körper aus sechs instanzierten Teilen ----------
	bauMenschen() {
		const MAX = LEBEN.ultra.geher + LEBEN.ultra.steher + 4;
		const geo = (g, x, y, z) => { g.translate(x, y, z); return g; };
		const teile = {
			rumpf: new THREE.BoxGeometry(0.42, 0.6, 0.23), kopf: new THREE.SphereGeometry(0.12, 10, 8),
			beinL: new THREE.BoxGeometry(0.16, 0.86, 0.18), beinR: new THREE.BoxGeometry(0.16, 0.86, 0.18), armL: new THREE.BoxGeometry(0.095, 0.58, 0.105), armR: new THREE.BoxGeometry(0.095, 0.58, 0.105),
		};
		const stoff = new THREE.MeshLambertMaterial({ color: 0xffffff }); stoff.userData.keinSchnee = true;
		this.koerper = new THREE.Group(); this.koerper.visible = false; this.teileMesh = []; this.teil = {};
		for (const [n, g] of Object.entries(teile)) {
			const m = new THREE.InstancedMesh(g, stoff, MAX); m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true;
			m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, FARBE.set(0xffffff)); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
			this.koerper.add(m); this.teileMesh.push(m); this.teil[n] = m;
		}
		this.scene.add(this.koerper);
	}
	neuerMensch(x, z, yaw, o = {}) {
		const s = (Math.random() * 1e9) | 0;
		const hemd = SHIRT[s % SHIRT.length], hose = HOSE[(s >> 4) % HOSE.length], haut = HAUT[(s >> 8) % HAUT.length];
		const dunkel = this.winter ? 0.8 : 1;
		return { x, z, yaw, hemd: FARBE.set(hemd).multiplyScalar(dunkel).getHex(), hose, haut, phase: Math.random() * 6.28, tempo: 1.15 + Math.random() * 0.45, groesse: 0.9 + Math.random() * 0.2, ...o };
	}
	setzeInstanz(i, p, y) {
		const T = this.teil, gr = p.groesse, yaw = p.yaw;
		const gehen = p.steht ? 0 : 1, sw = Math.sin(p.phase) * 0.55 * gehen, wipp = p.steht ? Math.sin(p.phase * 0.35) * 0.04 : Math.abs(Math.sin(p.phase)) * 0.025;
		M1.makeRotationY(yaw).setPosition(p.x, y + wipp * gr, p.z);
		const teil = (mesh, jx, jy, jz, pitch, ox, oy, oz, farbe) => {
			M2.makeRotationX(pitch).setPosition(jx * gr, jy * gr, jz * gr); M3.makeScale(gr, gr, gr).setPosition(ox * gr, oy * gr, oz * gr);
			M.copy(M1).multiply(M2).multiply(M3); mesh.setMatrixAt(i, M); mesh.setColorAt(i, FARBE.set(farbe));
		};
		const kopfNick = p.steht ? Math.sin(p.phase * 0.2) * 0.1 : 0;
		teil(T.rumpf, 0, 0.88, 0, 0, 0, 0.3, 0, p.hemd);
		teil(T.kopf, 0, 1.52, 0, kopfNick, 0, 0.14, 0, p.haut);
		teil(T.beinL, -0.1, 0.88, 0, sw, 0, -0.43, 0, p.hose); teil(T.beinR, 0.1, 0.88, 0, -sw, 0, -0.43, 0, p.hose);
		const arm = p.steht ? (p.gestik ? -0.6 + Math.sin(p.phase * 0.9) * 0.5 : 0.05) : -sw * 0.8;
		teil(T.armL, -0.27, 1.42, 0, arm, 0, -0.29, 0, p.hemd); teil(T.armR, 0.27, 1.42, 0, p.steht && p.gestik ? 0.05 : -arm, 0, -0.29, 0, p.hemd);
	}

	// ---------- Wege der Ortsstraßen ----------
	kachelnUm(x, z, r) {
		const K = this.welt.K, aus = [];
		for (let i = Math.floor((x - r) / K); i <= Math.floor((x + r) / K); i++) for (let j = Math.floor((z - r) / K); j <= Math.floor((z + r) / K); j++) {
			const t = this.welt.kacheln.get(nr(i, j)); if (t && t.zustand === 'da' && !t.unfertig && ORTSDATEN.has(t.nr)) aus.push(t);
		}
		return aus;
	}
	// Linie entlang einer Straße, seitlich auf den Gehweg verschoben (links/rechts)
	gehweg(w, seite) {
		const p = w.p, n = p.length / 2, aus = [], ab = (w.b || 5.5) / 2 + 1.35;
		for (let i = 0; i < n; i++) {
			const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
			let dx = p[b * 2] - p[a * 2], dz = p[b * 2 + 1] - p[a * 2 + 1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
			aus.push([p[i * 2] - dz * ab * seite, p[i * 2 + 1] + dx * ab * seite]);
		}
		return aus;
	}
	suche(jetzt) {
		const P = this.P, px = this.ich.pos.x, pz = this.ich.pos.z, nachts = this.tz?.dunkel, ziel = Math.round(P.geher * (nachts ? 0.2 : 1));
		const aktuell = this.geher.filter(g => !g.steht).length;
		// weit weg oder zu viele: raus
		for (let i = this.geher.length - 1; i >= 0; i--) {
			const g = this.geher[i], d = Math.hypot(g.x - px, g.z - pz);
			if (d > P.radius + 40 || (!g.steht && aktuell > ziel + 2 && i % 3 === 0 && d > 60)) { this.geher.splice(i, 1); }
		}
		if (aktuell >= ziel) return;
		const ts = this.kachelnUm(px, pz, P.radius);
		for (let versuch = 0; versuch < 6; versuch++) {
			const t = ts[(Math.random() * ts.length) | 0]; if (!t) return;
			const wege = ORTSDATEN.get(t.nr).wege.filter(w => STRASSEN.has(w.k) && w.p.length >= 6).flatMap(w => w.k === 'pedestrian' ? [w, w, w] : [w]); if (!wege.length) continue;   // Fußgängerzonen: dreifaches Gewicht (viel Betrieb)
			const w = wege[(Math.random() * wege.length) | 0], seite = Math.random() < 0.5 ? 1 : -1, pfad = this.gehweg(w, seite), idx = (Math.random() * pfad.length) | 0, q = pfad[idx];
			const d = Math.hypot(q[0] - px, q[1] - pz); if (d < 35 || d > P.radius) continue;
			if (this.welt.blockiert(q[0], q[1], 0.3)) continue;
			const g = this.neuerMensch(q[0], q[1], 0, { pfad, idx, ri: Math.random() < 0.5 ? 1 : -1, t: Math.random() });
			this.geher.push(g); return;
		}
	}
	// Grüppchen an den Treffpunkten in der Nähe
	treffpunkte() {
		const P = this.P, px = this.ich.pos.x, pz = this.ich.pos.z, nachts = this.tz?.dunkel;
		for (const [name, x, z, n, r0, r1] of TREFF) {
			const d = Math.hypot(x - px, z - pz), da = this.treffGebaut.get(name);
			if (d > P.radius + 20) { if (da) { this.geher = this.geher.filter(g => g.treff !== name); this.treffGebaut.delete(name); } continue; }
			if (da || d > P.radius * 0.9) continue;
			if (!this.kachelnUm(x, z, 5).length) continue; // Kachel noch nicht da: später
			if (this.geher.filter(g => g.steht).length + n > P.steher) continue;
			const anzahl = nachts ? Math.max(0, n - 3) : n; this.treffGebaut.set(name, true);
			let plaetze = 0;
			for (let k = 0; k < 40 && plaetze < anzahl; k++) {
				const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0), qx = x + Math.cos(a) * r, qz = z + Math.sin(a) * r;
				if (this.welt.blockiert(qx, qz, 0.7)) continue;
				const h0 = this.welt.hoehe(qx, qz), h1 = this.welt.hoehe(qx + 1, qz), h2 = this.welt.hoehe(qx, qz + 1); if (Math.abs(h1 - h0) > 0.25 || Math.abs(h2 - h0) > 0.25) continue; // nicht am Hang
				const mitte = plaetze > 0 && Math.random() < 0.6 ? this.geher.filter(g => g.treff === name).slice(-1)[0] : null; // oft zu zweit im Gespräch
				if (mitte) { const aa = Math.random() * 6.283; const g = this.neuerMensch(mitte.x + Math.cos(aa) * 0.9, mitte.z + Math.sin(aa) * 0.9, Math.atan2(mitte.x - (mitte.x + Math.cos(aa) * 0.9), mitte.z - (mitte.z + Math.sin(aa) * 0.9)), { steht: true, treff: name, gestik: Math.random() < 0.5 }); if (!this.welt.blockiert(g.x, g.z, 0.5)) { mitte.yaw = Math.atan2(g.x - mitte.x, g.z - mitte.z); this.geher.push(g); plaetze++; } continue; }
				this.geher.push(this.neuerMensch(qx, qz, Math.atan2(x - qx, z - qz) + (Math.random() - 0.5) * 1.5, { steht: true, treff: name, gestik: Math.random() < 0.3 })); plaetze++;
			}
		}
	}
	laufe(g, dt) {
		if (g.steht) { g.phase += dt * 1.2; return; }
		const pf = g.pfad, ziel = pf[Math.max(0, Math.min(pf.length - 1, g.idx + g.ri))];
		if (!ziel || (g.idx + g.ri < 0) || (g.idx + g.ri > pf.length - 1)) { g.ri = -g.ri; return; }
		const dx = ziel[0] - g.x, dz = ziel[1] - g.z, l = Math.hypot(dx, dz);
		const schritt = g.tempo * dt;
		if (l < schritt + 0.05) { g.idx += g.ri; if (g.idx < 0 || g.idx > pf.length - 1) { g.idx = Math.max(0, Math.min(pf.length - 1, g.idx)); g.ri = -g.ri; } return; }
		const nx = g.x + dx / l * schritt, nz = g.z + dz / l * schritt;
		if (this.welt.blockiert(nx, nz, 0.25)) { g.ri = -g.ri; g.phase += dt * 6; return; }
		g.x = nx; g.z = nz; const yz = Math.atan2(dx, dz); let dy = yz - g.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); g.yaw += dy * Math.min(1, dt * 6);
		g.phase += dt * g.tempo * 5.2;
	}

	// ---------- Rauch aus Schornsteinen (Winter) ----------
	bauRauch() {
		const MAXE = LEBEN.ultra.rauch, PRO = 14;
		this.rauchN = MAXE * PRO; this.rauchPro = PRO; this.emitter = [];
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.rauchN * 3), 3)); g.setAttribute('alter', new THREE.BufferAttribute(new Float32Array(this.rauchN), 1));
		g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
		const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), v = x.createRadialGradient(32, 32, 0, 32, 32, 32);
		v.addColorStop(0, 'rgba(255,255,255,0.9)'); v.addColorStop(0.5, 'rgba(255,255,255,0.35)'); v.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = v; x.fillRect(0, 0, 64, 64);
		const bild = new THREE.CanvasTexture(c);
		this.rauchStoff = new THREE.ShaderMaterial({
			uniforms: { tBild: { value: bild }, uPx: { value: 600 }, uFarbe: { value: new THREE.Color(0x9a9a9a) } }, transparent: true, depthWrite: false,
			vertexShader: 'attribute float alter; varying float vA; uniform float uPx; void main() { vA = alter; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((0.7 + alter * 3.2) * uPx / max(-mv.z, 1.0), 1.0, 90.0); }',
			fragmentShader: 'uniform sampler2D tBild; uniform vec3 uFarbe; varying float vA; void main() { vec4 t = texture2D(tBild, gl_PointCoord); float a = t.a * (1.0 - vA) * smoothstep(0.0, 0.08, vA) * 0.5; if (a < 0.01) discard; gl_FragColor = vec4(uFarbe, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
		});
		this.rauchPunkte = new THREE.Points(g, this.rauchStoff); this.rauchPunkte.frustumCulled = false; this.rauchPunkte.renderOrder = 6; this.rauchPunkte.visible = false;
		this.rauchZeit = new Float32Array(this.rauchN); for (let i = 0; i < this.rauchN; i++) this.rauchZeit[i] = (i % PRO) / PRO;
		this.scene.add(this.rauchPunkte);
	}
	pflegeKamine() {
		const P = this.P, px = this.ich.pos.x, pz = this.ich.pos.z, wen = [];
		if (this.winter && this.an && P.rauch > 0 && !(this.wetter?.()?.istRegen?.())) {
			for (const k of KAMINE.values()) { const d = Math.hypot(k[0] - px, k[2] - pz); if (d < P.kamin) wen.push({ k, d, s: zufall(Math.round(k[0]), Math.round(k[2])) }); }
			wen.sort((a, b) => a.d - b.d);
			// ein Teil der Schornsteine raucht nie (nicht jeder heizt mit Holz)
			this.emitter = wen.filter(w => w.s < 0.7).slice(0, P.rauch).map(w => w.k);
		} else this.emitter = [];
	}
	rauchUpdate(dt, jetzt) {
		const pos = this.rauchPunkte.geometry.attributes.position, alt = this.rauchPunkte.geometry.attributes.alter, h0 = this.welt.h0 || 0, PRO = this.rauchPro;
		const wind = this.windVektor();
		this.rauchStoff.uniforms.uPx.value = this.renderer.domElement.height * 0.5 / Math.tan(this.camera.fov * Math.PI / 360);
		const E = this.emitter; let n = 0;
		for (let e = 0; e < E.length; e++) {
			const k = E[e];
			for (let p = 0; p < PRO; p++) {
				const i = e * PRO + p; let a = this.rauchZeit[i] + dt / 7.5; if (a > 1) a -= 1; this.rauchZeit[i] = a;
				const t = a * 7.5, ps = 3 * (p + e * 0.37);
				pos.setXYZ(i, k[0] + wind[0] * t * t * 0.18 + Math.sin(t * 0.9 + ps) * 0.25 * a, k[1] + h0 + t * 0.85 + 0.2, k[2] + wind[1] * t * t * 0.18 + Math.cos(t * 0.8 + ps) * 0.25 * a);
				alt.setX(i, a);
			}
			n += PRO;
		}
		this.rauchPunkte.geometry.setDrawRange(0, n); pos.needsUpdate = true; alt.needsUpdate = true;
		this.rauchPunkte.visible = this.an && n > 0;
		const hell = this.tz?.dunkel ? 0.22 : 0.62; this.rauchStoff.uniforms.uFarbe.value.setScalar(hell);
	}
	windVektor() { const w = this.wetter?.(); const v = w?.windVektor?.(); return v ? [v.x, v.z] : [0.9, 0.35]; }

	// ---------- Details an Hauswänden: je Kachel ein Gitter ----------
	strasseNah(t, x, z) { // Abstand zum Rand der nächsten Ortsstraße dieser Kachel (-1 = keine)
		let best = 1e9;
		for (const w of ORTSDATEN.get(t.nr).wege) {
			const p = w.p, hb = (w.b || 5.5) / 2;
			for (let i = 0; i < p.length - 2; i += 2) {
				const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
				let u = ((x - ax) * dx + (z - az) * dz) / l2; u = Math.max(0, Math.min(1, u));
				const d = Math.hypot(x - (ax + dx * u), z - (az + dz * u)) - hb; if (d < best) best = d;
			}
		}
		return best;
	}
	aufFahrbahn(x, z, r) { // steht etwas mit Radius r auf einer Fahrbahn? (auch Straßen der Nachbarkacheln)
		const K = this.welt.K, i = Math.floor(x / K), j = Math.floor(z / K);
		for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const w of ORTSDATEN.get(nr(i + a, j + b))?.wege || []) {
			if (NURFUSS.has(w.k)) continue; const p = w.p, weit = (w.b || 5.5) / 2 + r;
			for (let n = 0; n < p.length - 2; n += 2) { const dx = p[n + 2] - p[n], dz = p[n + 3] - p[n + 1], u = Math.max(0, Math.min(1, ((x - p[n]) * dx + (z - p[n + 1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - p[n] - dx * u, z - p[n + 1] - dz * u) < weit) return true; }
		}
		return false;
	}
	baueKachel(t) {
		const P = this.P, d = ORTSDATEN.get(t.nr) || LEER, S = new Teile(), L = new Teile(), orte = []; let n = 0; // orte: [Art, x, z] für werkzeug/teste_briefkaesten.py
		const grenze = P.requisit, welt = this.welt;
		const rz = (a, b, c = 0) => zufall(t.i * 1000 + a, t.j * 1000 + b, c);
		for (let wi = 0; wi < d.waende.length && n < grenze; wi++) {
			const [ox, oz, rx, rr, nx, nz, breite] = d.waende[wi], hi = wi >> 2;
			{
				const mx = ox + rx * breite / 2, mz = oz + rr * breite / 2;
				let s = 0; // Außenseite: dort frei, innen belegt
				const aus1 = !welt.blockiert(mx + nx * 0.6, mz + nz * 0.6, 0.15), aus2 = !welt.blockiert(mx - nx * 0.6, mz - nz * 0.6, 0.15);
				if (aus1 && !aus2) s = 1; else if (aus2 && !aus1) s = -1; else continue;
				const abst = this.strasseNah(t, mx + nx * s * 0.6, mz + nz * s * 0.6); if (abst < 0.8 || abst > 8) continue; // nur zur Straße hin, nicht auf der Fahrbahn
				const yaw = Math.atan2(nx * s, nz * s), gy = welt.hoehe(mx, mz), z0 = rz(wi, 3);
				const frei = (u, aus) => { const qx = ox + rx * u + nx * s * aus, qz = oz + rr * u + nz * s * aus; return welt.blockiert(qx, qz, 0.25) || nahSonderbau(welt, qx, qz) ? null : [qx, qz]; };
				if (z0 < 0.22) { // Mülltonne(n) an der Hausecke
					const u = rz(wi, 1) < 0.5 ? 0.6 : breite - 0.6, q = frei(u, 0.55);
					if (q && !this.aufFahrbahn(q[0], q[1], 0.3)) { orte.push(['tonne', q[0], q[1]]); const y = welt.hoehe(q[0], q[1]); const art = (rz(wi, 2) * 4) | 0, farbe = [0x34523c, 0x3a3a3e, 0x3a3a3e, 0x2f4f7a][art]; /* gelbe Tonne = dunkler Korpus, nur Deckel gelb (28.12.: ganz gelb sah aus wie ein Briefkasten) */ S.dazu(G.tonne, q[0], y + 0.5, q[1], yaw, farbe); S.dazu(G.deckel, q[0], y + 1.03, q[1], yaw, art === 2 ? 0xc0b020 : 0x25252a); n++;
						const q2 = rz(wi, 8) < 0.5 ? frei(u + (u < 1 ? 0.75 : -0.75), 0.55) : null; if (q2 && !this.aufFahrbahn(q2[0], q2[1], 0.3)) { orte.push(['tonne', q2[0], q2[1]]); const y2 = welt.hoehe(q2[0], q2[1]); S.dazu(G.tonne, q2[0], y2 + 0.5, q2[1], yaw, 0x3a3a3e); S.dazu(G.deckel, q2[0], y2 + 1.03, q2[1], yaw, 0xc0b020); n++; } }
				} else if (z0 < 0.5 && breite > 4.2) { // Blumenkasten unter einem Fenster (grob mittig)
					const u = breite * (0.3 + rz(wi, 4) * 0.4), q = frei(u, 0.13);
					if (q) { orte.push(['blumen', q[0], q[1]]); const y = gy + 1.0, wy = Math.atan2(-rr, rx); S.dazu(G.kasten, q[0], y, q[1], wy, 0x5b3d26); S.dazu(G.blume, q[0], y + 0.12, q[1], wy, BLUMEN[(rz(wi, 5) * BLUMEN.length) | 0]); n++; }
				}
				if (this.weihnacht && z0 > 0.5 && z0 < 0.62 && breite > 5) { // Lichterkette entlang der Fassade, leicht durchhängend
					const q0 = frei(0.5, 0.12), q1 = frei(breite - 0.5, 0.12); if (q0 && q1) {
						orte.push(['kette', (q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2]);
						const N = Math.min(18, Math.round(breite / 0.45)), h1 = gy + 2.9 + rz(wi, 6) * 0.5, farbe = [0xffd890, 0xfff0c8, 0xff8a50, 0x9ad0ff][(rz(wi, 7) * 4) | 0];
						for (let b = 0; b <= N; b++) { const u = b / N, sag = Math.sin(u * Math.PI) * 0.32; L.dazu(G.lampe, q0[0] + (q1[0] - q0[0]) * u, h1 - sag, q0[1] + (q1[1] - q0[1]) * u, yaw, farbe); } n++;
					}
				}
			}
		}
		// Briefkästen: nur echte Standorte (werkzeug/briefkaesten_erzeuge.py), Einwurf zur Straße
		for (const [x, z, r] of this.brief || []) {
			if (Math.floor(x / welt.K) !== t.i || Math.floor(z / welt.K) !== t.j) continue;
			const y = welt.hoehe(x, z), vx = Math.sin(r), vz = Math.cos(r); orte.push(['brief', x, z]);
			S.dazu(G.pfosten, x, y + 0.4, z, r, 0x55585c); S.dazu(G.brief, x, y + 1.08, z, r, 0xffcc00); S.dazu(G.schlitz, x + vx * 0.151, y + 1.24, z + vz * 0.151, r, 0x15161a); S.dazu(G.zettel, x + vx * 0.151, y + 1.03, z + vz * 0.151, r, 0xf4f4f0);
		}
		return { stoff: S.gitter(this.stoffFest), licht: L.gitter(this.stoffLicht), orte };
	}
	briefKacheln() { // Kacheln mit Briefkasten, aber ohne Ortsdaten (weniger als 10 Häuser)
		const aus = []; for (const [x, z] of this.brief || []) { const t = this.welt.kacheln.get(nr(Math.floor(x / this.welt.K), Math.floor(z / this.welt.K))); if (t && t.zustand === 'da' && !t.unfertig && !ORTSDATEN.has(t.nr)) aus.push(t); } return aus;
	}
	pflegeKacheln(jetzt) {
		const P = this.P, px = this.ich.pos.x, pz = this.ich.pos.z; if (P.requisit === 0 || !this.an) return;
		for (const [k, e] of this.kacheln) { // weg: Kachel verschwunden oder zu weit
			const t = e.t, K = this.welt.K, cx = (t.i + 0.5) * K, cz = (t.j + 0.5) * K;
			if (this.welt.kacheln.get(nr(t.i, t.j)) !== t || Math.hypot(cx - px, cz - pz) > P.radius + K) this.entferne(k, e);
		}
		let gebaut = 0;
		for (const t of [...this.kachelnUm(px, pz, P.radius), ...this.briefKacheln()]) { // je Bild höchstens eine neue Kachel
			const k = nr(t.i, t.j); if (this.kacheln.has(k) || gebaut) continue;
			const K = this.welt.K; if (Math.hypot((t.i + 0.5) * K - px, (t.j + 0.5) * K - pz) > P.radius + K * 0.4) continue;
			const g = this.baueKachel(t), gr = new THREE.Group(); if (g.stoff) gr.add(g.stoff); if (g.licht) gr.add(g.licht); this.scene.add(gr); this.kacheln.set(k, { t, gr, ...g }); gebaut++;
		}
		// Lichterketten: nachts hell (HDR, damit der Bloom sie aufgreift), tags matt
		const nacht = this.tz?.dunkel ? 1 : 0; this.stoffLicht.color.setScalar(nacht ? 3.2 : 0.55);
	}
	entferne(k, e) { this.scene.remove(e.gr); e.stoff?.geometry.dispose(); e.licht?.geometry.dispose(); this.kacheln.delete(k); }
	entferneKacheln() { for (const [k, e] of [...this.kacheln]) this.entferne(k, e); }

	// ---------- jedes Bild ----------
	update(dt, jetzt) {
		this.setzeStufe(this.stufe());
		if (!this.an || !this.welt?.kacheln || this.P.radius === 0) return;
		if (jetzt - this.letzteSuche > 900) { this.letzteSuche = jetzt; this.suche(jetzt); }
		if (jetzt - this.letzteTreff > 2500) { this.letzteTreff = jetzt; this.treffpunkte(); }
		if (jetzt - this.letzteKamine > 3000) { this.letzteKamine = jetzt; this.pflegeKamine(); }
		this.pflegeKacheln(jetzt);
		let n = 0; const T = this.teil, ich = this.ich.pos;
		for (const g of this.geher) {
			this.laufe(g, dt);
			if (n >= T.rumpf.instanceMatrix.count) break;
			this.setzeInstanz(n, g, this.welt.hoehe(g.x, g.z)); n++;
		}
		for (const m of this.teileMesh) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
		this.rauchUpdate(dt, jetzt);
	}
}
