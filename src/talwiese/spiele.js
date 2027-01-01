// Talwiese / HZ Untergrund: was man in der Halle machen kann.
// - Schießstand (5 Bahnen): an der Theke E → Waffe, Ego-Sicht mit Fadenkreuz, Linksklick/RT schießt auf Ringscheiben (10 Ringe),
//   Stahlplatten (klingeln, kippen) und eine fahrende Scheibe. Serie à 10 Schuss, Bestwert bleibt.
// - Paintball-Arena: am Gestell E → Markierer. Normal laufen, Linksklick/RT schießt Farbkugeln (Flugbahn mit Schwerkraft),
//   Kleckse auf Hindernissen, Boden, Netz und Mitspielern. Treffer zählen; Mehrspieler über tw.pb (Schüsse) und tw.ht (Treffer).
// - Zwei Hoverbikes in der Hallenmitte: E aufsitzen, W/S Schub/Bremse, A/D lenken, Shift Boost, Leertaste hüpfen. tw.hb für die anderen.
import * as THREE from 'three';
import * as P from './pose.js';
import { dreheY, winkelDiff, zumWinkel } from './talwiese.js';
import { nachAbstand } from './ton.js';
import { Fuhrpark } from './fahrzeuge_unten.js'; // Karts, Golfkarts, E-Roller
import { TEAMS } from '../waffen.js';

const V3 = THREE.Vector3;
const BAHNEN = [-30, -27, -24, -21, -18];
const FARBEN = [0xff3b6b, 0x2ee6ff, 0xffd23a, 0x7dff5a, 0xb46bff, 0xff8a2a];
// Haltung auf dem Hoverbike (15.12.2026): Füße auf den seitlichen Trittbrettern (x = Abstand von der Mitte), Hände am Lenker
const HOVER_POSE = { fuss: { x: 0.37, z: 0.02, y: -0.5 }, griff: { z: 0.52, y: 0.12 }, vor: 0.5 };
const farbeVon = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return FARBEN[h % FARBEN.length]; };

function scheibenTextur() {
	const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
	x.fillStyle = '#f3efe4'; x.fillRect(0, 0, 256, 256);
	for (let r = 10; r >= 1; r--) { x.beginPath(); x.arc(128, 128, r * 12.4, 0, 7); x.fillStyle = r <= 4 ? '#111' : '#f3efe4'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = r <= 4 ? '#eee' : '#222'; x.stroke(); }
	x.fillStyle = '#ff4a2a'; x.beginPath(); x.arc(128, 128, 6, 0, 7); x.fill();
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glutTextur() {
	const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
	const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
	x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
const GLUT = glutTextur();
function klecksTextur() {
	const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
	x.fillStyle = '#fff';
	x.beginPath(); x.arc(64, 64, 26, 0, 7); x.fill();
	for (let i = 0; i < 16; i++) { const w = Math.random() * 6.28, d = 20 + Math.random() * 30, r = 3 + Math.random() * 9; x.beginPath(); x.arc(64 + Math.cos(w) * d, 64 + Math.sin(w) * d, r, 0, 7); x.fill(); }
	return new THREE.CanvasTexture(c);
}

export class Spiele {
	constructor(T) {
		this.T = T; const U = this.U = T.unterwelt;
		const g = this.gruppe = new THREE.Group(); g.name = 'hallen-spiele'; U.halle.gruppe.add(g); // lokale Hallen-Koordinaten
		this.baueSchiessstand();
		this.baueWaffe();
		this.baueHoverbikes();
		this.fuhrpark = new Fuhrpark(T, this); // Karts, Golfkarts, E-Roller (fahrzeuge_unten.js)
		// Paintball
		this.klecksGeo = new THREE.PlaneGeometry(1, 1);
		this.kleckse = new THREE.InstancedMesh(this.klecksGeo, new THREE.MeshStandardMaterial({ map: klecksTextur(), transparent: true, alphaTest: 0.3, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, depthWrite: false }), 220);
		this.kleckse.count = 0; this.kleckse.frustumCulled = false; U.gruppe.add(this.kleckse); this.klecksNr = 0;
		this.kugeln = []; this.kugelGeo = new THREE.SphereGeometry(0.035, 8, 6);
		this.pbNr = 0; this.meinePb = []; this.meineHt = []; this.gesehenPb = new Map(); this.gesehenHt = new Map();
		this.treffer = 0; this.getroffen = 0;
		this.hand = null; // 'paint' = Markierer in der Hand (man läuft normal)
		this.ray = new THREE.Raycaster();
		this.rot = document.createElement('div'); this.rot.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:29;opacity:0;background:radial-gradient(ellipse at center, rgba(255,0,80,0) 40%, rgba(255,0,80,.55) 100%)'; document.body.appendChild(this.rot);
		this.rotT = 0;
		this.feuernT = 0; this.tasteFeuer = false;
		// Markierer-Gestell (aus halle.js bei 12, -9) – lokal
		this.gestell = new V3(12, 0, -9);
		const c = T.api.renderer.domElement;
		document.addEventListener('mousedown', e => { if (this.hand && !T.modus && T.api.zustand() === 'spiel' && (document.pointerLockElement === c || e.target === c) && e.button === 0) this.tasteFeuer = true; });
		document.addEventListener('mouseup', e => { if (e.button === 0) this.tasteFeuer = false; });
	}
	welt(lx, ly, lz) { return this.U.inWelt(lx, ly, lz); }
	weltR(lr) { return this.U.theta + lr; } // lokale Drehung → Welt
	lokalP(p) { const [x, z] = this.U.lokal(p.x, p.z); return new V3(x, p.y - this.U.halle.gruppe.position.y, z); }

	// ---------- Schießstand ----------
	baueSchiessstand() {
		const g = this.gruppe, tex = scheibenTextur();
		const stahl = new THREE.MeshStandardMaterial({ color: 0xd8dde3, metalness: 0.8, roughness: 0.3 });
		const gelb = new THREE.MeshStandardMaterial({ color: 0xffc400, metalness: 0.3, roughness: 0.4, emissive: 0x332200 });
		this.ziele = [];
		BAHNEN.forEach((z, b) => {
			// Ringscheibe auf 30 m, Stahlplatten auf 40 m, fahrende Scheibe auf 52 m
			const scheibe = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
			scheibe.position.set(30, 1.45, z); scheibe.rotation.y = -Math.PI / 2; g.add(scheibe);
			const halter = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 1.2), stahl); halter.position.set(30.05, 0.45, z); g.add(halter);
			this.ziele.push({ art: 'ring', m: scheibe, b, kipp: 0 });
			for (const [dz, y] of [[-0.6, 1.1], [0, 1.55], [0.6, 1.1]]) {
				const platte = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 20), dz ? stahl : gelb); platte.rotation.z = Math.PI / 2; platte.position.set(40, y, z + dz); g.add(platte);
				const stiel = new THREE.Mesh(new THREE.BoxGeometry(0.03, y, 0.04), stahl); stiel.position.set(40.03, y / 2, z + dz); g.add(stiel);
				this.ziele.push({ art: 'platte', m: platte, b, kipp: 0, basisY: y });
			}
			const fahr = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: 0x220000 })); fahr.rotation.y = -Math.PI / 2; fahr.position.set(52, 1.6, z); g.add(fahr);
			this.ziele.push({ art: 'fahr', m: fahr, b, z0: z, ph: b * 1.3, kipp: 0 });
		});
		this.punkte = 0; this.schuesse = 0; this.best = +(localStorage.getItem('tw-schiessstand') || 0);
		this.tracer = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 4), new THREE.MeshBasicMaterial({ color: 0xfff2a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
		this.tracer.visible = false; this.U.gruppe.add(this.tracer);
		this.flamme = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLUT, color: 0xffd28a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.flamme.scale.setScalar(0.25); this.flamme.visible = false;
	}
	baueWaffe() {
		const w = this.waffe = new THREE.Group();
		const schwarz = new THREE.MeshStandardMaterial({ color: 0x15171c, metalness: 0.6, roughness: 0.35 }), neon = new THREE.MeshStandardMaterial({ color: 0x2a2826, emissive: 0xfff4e4, emissiveIntensity: 1.6 });
		const k = (x, y, z, sx, sy, sz, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); w.add(b); return b; };
		k(0, 0, 0.09, 0.045, 0.06, 0.24, schwarz); k(0, -0.07, 0.02, 0.04, 0.12, 0.05, schwarz); k(0, 0.032, 0.1, 0.012, 0.006, 0.2, neon); k(0, 0, 0.215, 0.03, 0.03, 0.03, neon);
		this.flamme.position.set(0, 0, 0.26); w.add(this.flamme);
		w.visible = false;
		// Markierer (Paintball): dicker, mit Kugelbehälter
		const pm = this.markierer = new THREE.Group();
		const blau = new THREE.MeshStandardMaterial({ color: 0x2244aa, metalness: 0.4, roughness: 0.4 });
		const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.34, 10), schwarz); b1.rotation.x = Math.PI / 2; b1.position.z = 0.17; pm.add(b1);
		const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.16), blau); b2.position.set(0, -0.01, 0.03); pm.add(b2);
		const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, roughness: 0.1 })); b3.position.set(0, 0.08, 0.02); pm.add(b3);
		pm.visible = false;
	}
	schiessAngebot(lp) {
		for (let b = 0; b < BAHNEN.length; b++) { const d = Math.hypot(lp.x - 11.6, lp.z - BAHNEN[b]); if (d < 1.4 && lp.y < 2) return { abstand: d, b }; }
		return null;
	}
	nimmWaffe(b) {
		const T = this.T;
		T.setzeModus({ art: 'waffe', von: this, b, egoVorher: T.api.kam.ego });
		T.api.kam.ego = true; T.api.kam.gier = this.weltR(Math.PI / 2); T.api.kam.neig = 0.3;
		this.punkte = 0; this.schuesse = 0;
		for (const z of this.ziele) { z.kipp = 0; }
		P.rechteHand(T.api.ich.figur).add(this.waffe); this.waffe.position.set(0, -0.31, 0.02); this.waffe.rotation.set(Math.PI / 2, 0, 0); this.waffe.visible = true;
		T.zeigeKreuz(true);
	}
	schiesse() {
		const T = this.T, kam = T.api.camera;
		if (this.schuesse >= 10) { this.punkte = 0; this.schuesse = 0; for (const z of this.ziele) z.kipp = 0; }
		this.schuesse++;
		const W = T.wettkampf; if (W && this.schuesse === 1 && !['vor', 'laeuft'].includes(W.phase('ss'))) W.starte('ss', 75, 0); // 14.12.: die Serie ist eine Wettkampf-Runde (wer gleichzeitig schießt, ist dabei)
		T.ton.schuss(0.9); this.flamme.visible = true; this.flammeT = 0.05;
		T.api.kam.neig = Math.max(-0.12, T.api.kam.neig - 0.03); // Rückstoß
		this.ray.setFromCamera(new THREE.Vector2(0, 0), kam);
		const treffer = this.ray.intersectObjects(this.ziele.map(z => z.m), false)[0];
		const ende = treffer ? treffer.point : this.ray.ray.at(60, new V3());
		// Leuchtspur von der Waffe zum Ziel
		const start = this.flamme.getWorldPosition(new V3()), mitte = start.clone().add(ende).multiplyScalar(0.5);
		this.tracer.position.copy(mitte); this.tracer.scale.set(1, start.distanceTo(ende), 1); this.tracer.lookAt(ende); this.tracer.rotateX(Math.PI / 2); this.tracer.visible = true; this.tracer.material.opacity = 0.9;
		if (!treffer) { W?.melde('ss', this.punkte, this.schuesse >= 10 ? 1 : 0, this.punkte); if (this.schuesse >= 10) { W?.beste('ss', this.punkte); T.api.kurzTipp('Serie: ' + this.punkte + ' Punkte', 2500); } return; }
		const z = this.ziele.find(q => q.m === treffer.object);
		if (z.art === 'ring' || z.art === 'fahr') {
			const uv = treffer.uv, r = Math.hypot(uv.x - 0.5, uv.y - 0.5) * 2; // 0 Mitte … 1 Rand
			const ringe = Math.max(0, 10 - Math.floor(r * 10.3)) * (z.art === 'fahr' ? 2 : 1);
			this.punkte += ringe; T.api.kurzTipp(ringe ? (ringe >= 10 ? 'Zehn!' : ringe + ' Ringe') + (z.art === 'fahr' ? ' (doppelt)' : '') : 'Rand', 900);
			this.loch(treffer);
		} else if (z.art === 'platte' && z.kipp < 0.5) { z.kipp = 1; this.punkte += 5; T.ton.ping(1); T.api.kurzTipp('Pling! +5', 800); }
		W?.melde('ss', this.punkte, this.schuesse >= 10 ? 1 : 0, this.punkte);
		if (this.schuesse >= 10) {
			W?.beste('ss', this.punkte);
			if (this.punkte > this.best) { this.best = this.punkte; localStorage.setItem('tw-schiessstand', String(this.best)); T.api.kurzTipp('Neuer Bestwert: ' + this.punkte, 3000); }
			else T.api.kurzTipp('Serie: ' + this.punkte + ' Punkte', 2500);
		}
	}
	loch(treffer) {
		const l = new THREE.Mesh(new THREE.CircleGeometry(0.018, 8), new THREE.MeshBasicMaterial({ color: 0x111111 }));
		l.position.copy(treffer.object.worldToLocal(treffer.point.clone())); l.position.z += 0.002; treffer.object.add(l);
		if (treffer.object.children.length > 40) treffer.object.remove(treffer.object.children[0]);
	}

	// ---------- Hoverbikes ----------
	baueHoverbikes() {
		this.bikes = [];
		const koerperM = new THREE.MeshStandardMaterial({ color: 0x0d0f14, metalness: 0.7, roughness: 0.25 });
		const neonM = [new THREE.MeshStandardMaterial({ color: 0x2a2826, emissive: 0xfff4e4, emissiveIntensity: 2 }), new THREE.MeshStandardMaterial({ color: 0x2a2420, emissive: 0xffd2a0, emissiveIntensity: 2 })]; // weißes bzw. warmweißes Licht (Halle ohne Neon)
		const glasM = new THREE.MeshStandardMaterial({ color: 0x1a2a3a, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.55 });
		for (let i = 0; i < 2; i++) {
			const g = new THREE.Group(), n = neonM[i];
			const rumpf = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.5, 6, 14), koerperM); rumpf.rotation.x = Math.PI / 2; rumpf.scale.set(1, 1, 0.7); rumpf.position.y = 0.05; g.add(rumpf);
			const sattel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.6), new THREE.MeshStandardMaterial({ color: 0x222226, roughness: 0.8 })); sattel.position.set(0, 0.27, -0.25); g.add(sattel);
			const kanzel = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), glasM); kanzel.scale.set(0.9, 0.8, 1.4); kanzel.position.set(0, 0.22, 0.55); kanzel.rotation.x = -0.35; g.add(kanzel);
			for (const s of [-1, 1]) {
				const duese = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 10, 22), koerperM); duese.rotation.x = Math.PI / 2; duese.position.set(s * 0.52, -0.08, s * 0 + 0.5 * (s > 0 ? 1 : 1) - 0.0); duese.position.z = 0.55; g.add(duese);
				const duese2 = duese.clone(); duese2.position.z = -0.6; g.add(duese2);
				for (const z of [0.55, -0.6]) { const glut = new THREE.Mesh(new THREE.CircleGeometry(0.22, 18), n); glut.rotation.x = Math.PI / 2; glut.position.set(s * 0.52, -0.1, z); g.add(glut); }
				const arm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.08), koerperM); arm.position.set(s * 0.32, -0.04, 0.55); g.add(arm); const arm2 = arm.clone(); arm2.position.z = -0.6; g.add(arm2);
				const streif = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 1.3), n); streif.position.set(s * 0.2, 0.12, 0); g.add(streif);
			}
			for (const s of [-1, 1]) { // Trittbretter mit Strebe und Leuchtkante: hier stehen die Füße des Fahrers
				const brett = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.56), koerperM); brett.position.set(s * 0.38, -0.125, 0.04); g.add(brett);
				const strebe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.12), koerperM); strebe.position.set(s * 0.27, -0.13, 0.04); g.add(strebe);
				const kante = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.56), n); kante.position.set(s * 0.455, -0.115, 0.04); g.add(kante);
			}
			const lenker = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 8), koerperM); lenker.rotation.z = Math.PI / 2; lenker.position.set(0, 0.42, 0.32); g.add(lenker);
			const schein = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLUT, color: i ? 0xffd2a0 : 0xfff4e4, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })); schein.scale.set(2.2, 0.5, 1); schein.position.y = -0.45; g.add(schein);
			const heim = { x: -20, z: i ? 3.5 : -3.5, r: Math.PI / 2 };
			g.position.set(heim.x, 0.75, heim.z); g.rotation.y = heim.r;
			this.gruppe.add(g);
			this.bikes.push({ i, g, heim, x: heim.x, z: heim.z, y: 0.75, r: heim.r, vx: 0, vz: 0, vy: 0, hoch: 0, neig: 0, fremd: null, schein, g0: 0, steig: 0, nick: 0 }); // g0 = Bodenhöhe unter dem Bike (Rampen, Gruben)
		}
	}
	bikeAngebot(lp) {
		let best = null;
		for (const b of this.bikes) { if (b.fremd) continue; const d = Math.hypot(lp.x - b.x, lp.z - b.z); if (d < 2 && Math.abs(lp.y - (b.g0 || 0)) < 1.2 && (!best || d < best.abstand)) best = { abstand: d, b }; }
		return best;
	}
	steigeAuf(b) {
		const T = this.T;
		T.setzeModus({ art: 'hover', von: this, b, egoVorher: T.api.kam.ego });
		T.api.kam.ego = false; T.api.kam.gier = this.weltR(b.r);
		T.ton.zisch(0.5, 0.8);
	}
	fahreBike(dt) {
		const T = this.T, m = T.modus, b = m.b, st = T.api.steuer(), U = this.U;
		const vor = new V3(Math.sin(b.r), 0, Math.cos(b.r));
		const schub = st.gas - st.brems * 0.7 + (st.vor < 0 && st.gas < 0.1 ? st.vor * 0.4 : 0), boost = st.rennen ? 1.8 : 1;
		const v = new V3(b.vx, 0, b.vz), laengs = v.dot(vor);
		b.vx += vor.x * schub * 11 * boost * dt; b.vz += vor.z * schub * 11 * boost * dt;
		const quer = new V3(vor.z, 0, -vor.x), q = v.dot(quer);
		b.vx -= quer.x * q * Math.min(1, dt * 3.5); b.vz -= quer.z * q * Math.min(1, dt * 3.5); // Seitenführung (leichtes Driften)
		const reib = Math.min(1, dt * 0.55); b.vx -= b.vx * reib; b.vz -= b.vz * reib;
		const tempo = Math.hypot(b.vx, b.vz), maxT = 16 * boost;
		if (tempo > maxT) { b.vx *= maxT / tempo; b.vz *= maxT / tempo; }
		const lenk = st.quer * (1.9 - Math.min(1.1, tempo * 0.05));
		b.r += lenk * dt * (laengs >= -0.5 ? 1 : -1);
		b.neig += (-st.quer * Math.min(1, tempo / 8) * 0.45 - b.neig) * Math.min(1, dt * 5);
		// Bewegen mit Kollision (Kreis 0,9 m) gegen Wände und Einbauten; Höhe zählt (über niedrige Kanten schwebt es hinweg)
		const H = U.halle, hy = H.gruppe.position.y, ich = T.api.ich, absH = b.g0 + b.hoch;
		const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt, w = U.inWelt(nx, 0, nz);
		ich.pos.set(w.x, hy + absH + 0.25, w.z);
		const gNeu = H.bodenLokal(nx, nz, absH + 0.35); // Boden am neuen Ort (Rampe bis 1 m über dem Bike-Boden zählt mit)
		const hindernis = T.api.grund.blockiert(w.x, w.z, 0.85) || H.fahrverbot.some(f => nx > f[0] && nx < f[2] && nz > f[1] && nz < f[3]) || gNeu === null || gNeu > absH + 0.9 || (U.imBecken(w.x, w.z, -1.2) && absH < 0.5);
		if (hindernis) { if (tempo > 4) { T.ton.klonk(Math.min(1, tempo / 14) * 0.7); } b.vx *= -0.35; b.vz *= -0.35; }
		else { b.x = nx; b.z = nz; }
		// Höhe (12.12.): dem Boden folgen wie die Fuhrpark-Fahrzeuge – Rampen hinauf, an Kanten mit Schwung abheben, in Gruben hinab
		const g = H.bodenLokal(b.x, b.z, absH + 0.35) ?? b.g0;
		if (this.huepf && b.hoch <= 0.01) { b.vy = 6.2; b.hoch = 0.01; T.ton.zisch(0.6, 0.4); }
		this.huepf = false;
		if (b.hoch > 0.005 || b.vy > 0) { // in der Luft
			b.vy -= 16 * dt; const neu = absH + b.vy * dt;
			b.g0 = g; b.hoch = neu - g;
			if (b.hoch <= 0) { if (b.vy < -7) T.ton.klonk(Math.min(1, -b.vy / 16) * 0.6); b.hoch = 0; b.vy = 0; b.steig = 0; }
			b.nick += (THREE.MathUtils.clamp(-b.vy * 0.03, -0.4, 0.4) - b.nick) * Math.min(1, dt * 3);
		} else {
			const dy = g - b.g0;
			if (dy < -0.12 - tempo * dt * 1.6) { b.hoch = -dy; b.g0 = g; b.vy = Math.max(0, Math.min(9, b.steig)); } // Kante: abheben
			else { b.steig += (dy / Math.max(dt, 0.001) - b.steig) * 0.5; b.g0 = g; b.hoch = 0; }
			const h1 = H.bodenLokal(b.x + vor.x * 0.8, b.z + vor.z * 0.8, b.g0 + 0.6);
			const st = h1 === null ? 0 : THREE.MathUtils.clamp((h1 - b.g0) / 0.8, -2, 2);
			b.nick += (Math.atan(st) - b.nick) * Math.min(1, dt * 8);
		}
		T.ton.schweben(true, tempo);
		if (tempo > 2 && performance.now() - T.api.kam.mausZeit > 1500) T.api.kam.gier = zumWinkel(T.api.kam.gier, this.weltR(b.r), Math.min(1, dt * 3)); // Kamera dreht mit (wichtig am Handy)
		this.setzeBike(b);
		// Figur auf den Sattel
		const f = ich.figur, sattel = this.welt(b.x - Math.sin(b.r) * 0.25, b.y + b.g0 + b.hoch + 0.32, b.z - Math.cos(b.r) * 0.25);
		const k = f.groesse / 1.8;
		ich.pos.set(sattel.x, sattel.y - 1.07, sattel.z);
		f.gruppe.position.set(sattel.x, sattel.y - 0.84 * k, sattel.z); f.gruppe.rotation.order = 'YXZ'; f.gruppe.rotation.y = this.weltR(b.r); f.gruppe.rotation.x = -b.nick * 0.8; f.gruppe.rotation.z = b.neig * 0.7;
		f.sitzeMoto(true, HOVER_POSE);
		ich.blick = f.gruppe.rotation.y; ich.tempo = 0; ich.vy = 0; ich.amBoden = true;
		m.tempo = tempo;
	}
	setzeBike(b) {
		const t = this.T.zeit;
		b.y = 0.75 + Math.sin(t * 2.3 + b.i) * 0.05;
		b.g.position.set(b.x, b.y + (b.g0 || 0) + b.hoch, b.z); b.g.rotation.order = 'YXZ'; b.g.rotation.y = b.r; b.g.rotation.z = b.neig; b.g.rotation.x = -Math.hypot(b.vx, b.vz) * 0.006 - (b.nick || 0);
		b.schein.material.opacity = 0.35 + 0.15 * Math.sin(t * 9 + b.i);
	}

	// ---------- Angebote, Modus ----------
	angebot(p) {
		const U = this.U; if (p.y > -15 || !U.inHalle(p)) return null;
		const lp = this.lokalP(p);
		let best = null;
		const s = this.schiessAngebot(lp); if (s) best = { abstand: s.abstand, text: 'Schießstand Bahn ' + (s.b + 1), tue: () => this.nimmWaffe(s.b) };
		const b = this.bikeAngebot(lp); if (b && (!best || b.abstand < best.abstand)) best = { abstand: b.abstand, text: 'Hoverbike fahren', tue: () => this.steigeAuf(b.b) };
		const fz = this.fuhrpark.angebot(lp); if (fz && (!best || fz.abstand < best.abstand)) best = fz; // Kart, Golfkart, E-Roller
		const dg = Math.hypot(lp.x - this.gestell.x, lp.z - this.gestell.z);
		if (dg < 2.2 && (!best || dg < best.abstand)) { // vier Markierer in Teamfarben (Rot, Blau, Grün, Gelb): E am Gestell nimmt den, vor dem man steht
			const i = Math.max(0, Math.min(3, Math.round((lp.x - 11.55) / 0.3))), Wf = this.T.api.waffen, halten = !!(this.hand || Wf?.art === 2), gleich = halten && (Wf ? Wf.team === i + 1 : false);
			best = { abstand: dg, text: gleich ? 'Markierer zurückhängen' : 'Markierer Team ' + TEAMS[i + 1].name + (halten ? ' (Team wechseln)' : ' nehmen'),
				tue: () => { if (Wf) { if (gleich) Wf.waehle(0); else { Wf.setzeTeam(i + 1, true); if (Wf.art !== 2) Wf.waehle(2); this.T.api.kurzTipp('Team ' + TEAMS[i + 1].name + ' · Linksklick/RT schießt · K wechselt das Team', 2600); } } else this.schalteMarkierer(); } };
		}
		return best;
	}
	schalteMarkierer() {
		const T = this.T, ich = T.api.ich;
		const W = T.api.waffen; if (W) { W.waehle(W.art === 2 ? 0 : 2); return; } // 12.12.: globales Waffensystem (src/waffen.js)
		if (this.hand) { this.hand = null; this.markierer.visible = false; T.zeigeKreuz(false); T.zeigeTafel(''); T.zeigeKnoepfe(null); return; }
		this.hand = 'paint'; this.treffer = 0; this.getroffen = 0;
		P.rechteHand(ich.figur).add(this.markierer); this.markierer.position.set(0, -0.31, 0.02); this.markierer.rotation.set(Math.PI / 2, 0, 0); this.markierer.visible = true;
		T.zeigeKreuz(true);
		T.api.kurzTipp('Paintball: Linksklick/RT schießt. Ab in die Arena!', 3200);
	}
	steuere(dt) {
		const T = this.T, m = T.modus;
		if (m.art === 'hover') { this.fahreBike(dt); return; }
		if (m.art === 'waffe') {
			const ich = T.api.ich, U = this.U, p = this.welt(11.8, 0, BAHNEN[m.b]);
			ich.pos.set(p.x, p.y, p.z); ich.blick = T.api.kam.gier; ich.tempo = 0; ich.vy = 0; ich.amBoden = true;
			const f = ich.figur; f.gruppe.position.copy(ich.pos); f.gruppe.rotation.y = ich.blick; f.bewege(dt, 0); P.waffe(f, 1, "ein");
			const pad = T.api.pad;
			const feuer = this.tasteFeuer || (pad.aktiv && pad.rt > 0.6);
			if (feuer && !this.warFeuer) this.schiesse();
			this.warFeuer = feuer;
			T.zeigeTafel(`<div style="opacity:.7;font-size:12px">SCHIESSSTAND · BAHN ${m.b + 1}</div><div style="font-size:22px">${this.punkte} Punkte</div><div>Schuss ${this.schuesse} / 10 · Bestwert ${this.best}</div>`);
			T.zeigeKnoepfe([{ text: 'Feuer', an: () => { this.tasteFeuer = true; }, aus: () => { this.tasteFeuer = false; } }]);
		}
	}
	maus(m, knopf, an) { if (knopf === 0) this.tasteFeuer = an; }
	taste(m, code, an) { if (an && code === 'KeyG' && m.art === 'hover') this.T.neu?.startTaste({ art: 'hover', x: m.b.x, z: m.b.z }); } // G: Hoverball anpfeifen (wie in den Fuhrpark-Fahrzeugen)
	springe(m) { if (m.art === 'hover') this.huepf = true; }
	einAus(m) { this.T.modus = null; this.verlassen(m); }
	verlassen(m) {
		const T = this.T, ich = T.api.ich;
		T.zeigeKreuz(!!this.hand); T.zeigeTafel(''); T.zeigeKnoepfe(null);
		if (m.art === 'waffe') { this.waffe.visible = false; T.api.kam.ego = m.egoVorher; const p = this.welt(10.6, 0, BAHNEN[m.b]); ich.pos.copy(p); }
		if (m.art === 'hover') {
			const b = m.b; T.ton.schweben(false);
			// neben das Bike, auf den Boden dort (Rampe, Grube); bei Wand die andere Seite
			const H = this.U.halle; let lx = b.x, lz = b.z;
			for (const d of [1.3, -1.3, 0]) { const ax = b.x + Math.cos(b.r) * d, az = b.z - Math.sin(b.r) * d, w = this.welt(ax, 0, az); if (d === 0 || (H.bodenLokal(ax, az, b.g0 + 0.5) !== null && !this.T.api.grund.blockiert(w.x, w.z, 0.35))) { lx = ax; lz = az; break; } }
			const gy = H.bodenLokal(lx, lz, b.g0 + 0.5) ?? b.g0, seite = this.welt(lx, gy, lz);
			ich.pos.set(seite.x, seite.y, seite.z); ich.figur.sitzeMoto(false); ich.figur.sitze(false); P.aufrichten(ich.figur);
			b.vx = b.vz = 0; b.vy = 0; b.hoch = 0; b.neig = 0; b.nick = 0; b.g0 = H.bodenLokal(b.x, b.z, b.g0 + 0.5) ?? b.g0; this.setzeBike(b);
			T.api.kam.ego = m.egoVorher;
		}
		ich.vy = 0; ich.amBoden = true;
	}
	tipp(m, geraet) {
		const raus = geraet === 'pad' ? 'Y' : 'E';
		if (m.art === 'waffe') return geraet === 'handy' ? '' : (geraet === 'pad' ? 'RT' : 'Linksklick') + ': schießen · ' + raus + ': Waffe ablegen';
		if (m.art === 'hover') return geraet === 'handy' ? '' : geraet === 'pad' ? 'RT/LT: Schub/Bremse · A: hüpfen · Y: absteigen' : 'W/S: Schub/Bremse · A/D: lenken · Shift: Boost · Leertaste: hüpfen' + (this.T.neu?.startText({ art: 'hover', x: m.b.x, z: m.b.z }) ? ' · G: Anpfiff' : '') + ' · E: absteigen';
		return '';
	}
	kamZiel(m) {
		if (m.art !== 'hover') return null;
		const b = m.b, p = this.welt(b.x, b.y + b.g0 + b.hoch + 0.9, b.z);
		return { ziel: p, abstand: 4.6 };
	}
	ego(m, auge) {
		const f = this.T.api.ich.figur;
		if (m.art === 'hover') { f.kopfAus(true); f.gruppe.visible = true; f.gruppe.updateWorldMatrix(true, false); f.augeLokal(auge, 0.12, 0); f.gruppe.localToWorld(auge); return true; }
		if (m.art === 'waffe') { const ich = this.T.api.ich; auge.set(ich.pos.x, ich.pos.y + f.groesse * 0.93, ich.pos.z); f.gruppe.visible = false; return true; }
		return false;
	}

	// ---------- Paintball ----------
	schiessePaint() {
		const T = this.T, kam = T.api.camera, ich = T.api.ich;
		this.ray.setFromCamera(new THREE.Vector2(0, 0), kam);
		const ziel = this.ray.ray.at(40, new V3());
		const treff = this.ray.intersectObjects(this.U.halle.paintball || [], false)[0]; if (treff && treff.distance < 40) ziel.copy(treff.point);
		const start = this.markierer.getWorldPosition(new V3()).add(new V3(0, 0.02, 0));
		const dir = ziel.clone().sub(start).normalize(), v = 42;
		const vel = dir.multiplyScalar(v); vel.y += 0.5 * 9.81 * (start.distanceTo(ziel) / v); // Bogen ausgleichen
		const nr = ++this.pbNr, farbe = farbeVon(ich.id);
		this.meinePb.push([nr, r2(start.x), r2(start.y), r2(start.z), r2(vel.x), r2(vel.y), r2(vel.z)]); if (this.meinePb.length > 5) this.meinePb.shift();
		this.kugel(start, vel, farbe, ich.id, true);
		T.ton.plopp(0.9);
	}
	kugel(start, vel, farbe, von, meins) {
		const m = new THREE.Mesh(this.kugelGeo, new THREE.MeshStandardMaterial({ color: farbe, emissive: farbe, emissiveIntensity: 0.4, roughness: 0.3 }));
		m.position.copy(start); this.U.gruppe.add(m);
		this.kugeln.push({ m, v: vel.clone(), farbe, von, meins, t: 0 });
	}
	bewegeKugeln(dt) {
		const T = this.T, ziele = this.U.halle.ziele || this.U.halle.paintball || [], neu = [];
		for (const k of this.kugeln) {
			k.t += dt; const a = k.m.position.clone();
			k.v.y -= 9.81 * dt; const b = a.clone().addScaledVector(k.v, dt), l = a.distanceTo(b);
			let hit = null;
			// Mitspieler (und ich selbst, wenn fremde Kugeln)
			const leute = [];
			if (!k.meins) leute.push({ id: T.api.ich.id, p: T.api.ich.pos, ich: true });
			for (const s of T.api.andere.values()) if (s.da && s.id !== k.von) leute.push({ id: s.id, p: s.pos });
			for (const L of leute) {
				const c = L.p.clone(); c.y += 1.05;
				const ab = b.clone().sub(a), t = THREE.MathUtils.clamp(c.clone().sub(a).dot(ab) / (l * l || 1), 0, 1), q = a.clone().addScaledVector(ab, t);
				if (Math.abs(q.y - c.y) < 0.85 && Math.hypot(q.x - c.x, q.z - c.z) < 0.36) { hit = { punkt: q, mensch: L }; break; }
			}
			if (!hit && l > 0) { this.ray.set(a, b.clone().sub(a).normalize()); this.ray.far = l; const r = this.ray.intersectObjects(ziele, false)[0]; this.ray.far = Infinity; if (r) hit = { punkt: r.point, n: r.face ? r.face.normal.clone().transformDirection(r.object.matrixWorld) : new V3(0, 1, 0) }; }
			// Boden und Hallenwände
			if (!hit) { const lp = this.lokalP(b); if (lp.y <= 0.01) hit = { punkt: b.setY(this.U.halle.gruppe.position.y + 0.01), n: new V3(0, 1, 0) }; else if (Math.abs(lp.x) > 59.6 || Math.abs(lp.z) > 31.6 || lp.y > 15.8) hit = { punkt: a, n: k.v.clone().negate().normalize() }; }
			if (hit) {
				T.ton.klatsch(nachAbstand(T.api.camera.position.distanceTo(hit.punkt), 30));
				if (hit.mensch) {
					if (k.meins) { this.treffer++; this.meineHt.push([this.pbNr * 100 + this.treffer, hit.mensch.id]); if (this.meineHt.length > 5) this.meineHt.shift(); T.api.kurzTipp('Treffer!', 900); T.ton.fang(true); }
					this.klecks(hit.punkt, k.v.clone().negate().normalize(), k.farbe, 0.35);
				} else this.klecks(hit.punkt, hit.n, k.farbe, 0.5);
				this.U.gruppe.remove(k.m); k.m.material.dispose(); continue;
			}
			k.m.position.copy(b);
			if (k.t > 4) { this.U.gruppe.remove(k.m); k.m.material.dispose(); continue; }
			neu.push(k);
		}
		this.kugeln = neu;
	}
	klecks(p, n, farbe, groesse) {
		const i = this.klecksNr++ % 220, m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), n.clone().normalize());
		q.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), Math.random() * 6.28));
		m.compose(p.clone().addScaledVector(n, 0.012), q, new V3(1, 1, 1).multiplyScalar(groesse * (0.7 + Math.random() * 0.6)));
		this.kleckse.setMatrixAt(i, m); this.kleckse.setColorAt(i, new THREE.Color(farbe));
		this.kleckse.count = Math.min(220, Math.max(this.kleckse.count, i + 1)); this.kleckse.instanceMatrix.needsUpdate = true; if (this.kleckse.instanceColor) this.kleckse.instanceColor.needsUpdate = true;
	}

	// ---------- jedes Bild ----------
	update(dt) {
		const T = this.T, U = this.U, ich = T.api.ich, kam = T.api.camera.position, t = T.zeit;
		const inHalle = U.inHalle(kam) || U.inHalle(ich.pos);
		if (U.gruppe.visible) this.fuhrpark.update(dt); // Karts, Golfkarts, E-Roller: Mitspieler, Ausrollen, Sichtbarkeit
		// Schießstand: kippende Platten, fahrende Scheiben, Leuchtspur
		if (inHalle) for (const z of this.ziele) {
			if (z.art === 'platte') { z.m.rotation.x = z.kipp * 1.4; z.kipp = Math.max(0, z.kipp - dt * 0.12); }
			if (z.art === 'fahr') z.m.position.z = z.z0 + Math.sin(t * 0.9 + z.ph) * 1.1;
		}
		if (this.tracer.visible) { this.tracer.material.opacity -= dt * 9; if (this.tracer.material.opacity <= 0) this.tracer.visible = false; }
		if (this.flamme.visible && (this.flammeT -= dt) <= 0) this.flamme.visible = false;
		// Markierer in der Hand: schießen beim Laufen
		if (this.hand) {
			if (!U.inHalle(ich.pos) || ich.imAuto >= 0) { this.schalteMarkierer(); }
			else {
				const pad = T.api.pad, feuer = this.tasteFeuer || (pad.aktiv && pad.rt > 0.6);
				this.feuernT -= dt;
				if (feuer && this.feuernT <= 0 && !T.modus) { this.feuernT = 0.17; this.schiessePaint(); }
				P.waffe(ich.figur, 1);
				T.zeigeTafel(`<div style="opacity:.7;font-size:12px">PAINTBALL</div><div style="font-size:18px">Treffer ${this.treffer} · Getroffen ${this.getroffen}</div>`);
				T.zeigeKnoepfe([{ text: 'Feuer', an: () => { this.tasteFeuer = true; }, aus: () => { this.tasteFeuer = false; } }]);
			}
		}
		// Schüsse und Treffer der Mitspieler
		for (const s of T.api.andere.values()) {
			const tw = T.twVon(s) || {};
			if (!this.gesehenPb.has(s.id)) { this.gesehenPb.set(s.id, Array.isArray(tw.pb) ? Math.max(0, ...tw.pb.map(e => e?.[0] ?? 0)) : 0); this.gesehenHt.set(s.id, Array.isArray(tw.ht) ? Math.max(0, ...tw.ht.map(e => e?.[0] ?? 0)) : 0); }
			if (Array.isArray(tw.pb)) {
				const alt = this.gesehenPb.get(s.id) ?? -1;
				for (const e of tw.pb) if (Array.isArray(e) && e.length === 7 && e.every(Number.isFinite) && e[0] > alt) { if (alt >= 0) this.kugel(new V3(e[1], e[2], e[3]), new V3(e[4], e[5], e[6]), farbeVon(s.id), s.id, false); }
				this.gesehenPb.set(s.id, Math.max(alt, ...tw.pb.map(e => e?.[0] ?? -1)));
				if (alt >= 0 && tw.pb.some(e => e?.[0] > alt)) T.ton.plopp(nachAbstand(kam.distanceTo(s.pos), 40));
			}
			if (Array.isArray(tw.ht)) {
				const alt = this.gesehenHt.get(s.id) ?? -1;
				for (const e of tw.ht) if (Array.isArray(e) && e[0] > alt && alt >= 0 && e[1] === ich.id) { this.getroffen++; this.rotT = 0.6; T.api.kurzTipp('Getroffen von ' + s.name + '!', 1500); }
				this.gesehenHt.set(s.id, Math.max(alt, ...tw.ht.map(e => e?.[0] ?? -1)));
			}
			// Hoverbike eines Mitspielers
			if (Array.isArray(tw.hb) && tw.hb.length === 6 && tw.hb.every(Number.isFinite) && this.bikes[tw.hb[0]]) {
				const b = this.bikes[tw.hb[0]], a = Math.min(1, dt * 10);
				b.fremd = s.id; b.x += (tw.hb[1] - b.x) * a; b.z += (tw.hb[3] - b.z) * a; b.g0 = 0; b.nick = 0; b.hoch = tw.hb[2]; b.r = zumWinkel(b.r, tw.hb[4], a); b.neig = tw.hb[5];
				this.setzeBike(b);
				const f = s.figur, sattel = this.welt(b.x - Math.sin(b.r) * 0.25, b.y + b.g0 + b.hoch + 0.32, b.z - Math.cos(b.r) * 0.25), k = f.groesse / 1.8;
				f.gruppe.position.set(sattel.x, sattel.y - 0.84 * k, sattel.z); f.gruppe.rotation.y = this.weltR(b.r); f.sitzeMoto(true, HOVER_POSE);
			}
			if (tw.wf || tw.pm) P.waffe(s.figur, 1, tw.wf ? "ein" : "zwei");
		}
		for (const b of this.bikes) { if (b.fremd && ![...T.api.andere.values()].some(s => s.id === b.fremd && Array.isArray(T.twVon(s)?.hb) && T.twVon(s).hb[0] === b.i)) { b.fremd = null; b.g0 = this.U.halle.bodenLokal(b.x, b.z, b.g0 + b.hoch + 0.3) ?? 0; b.hoch = 0; b.vy = 0; } if (!b.fremd && T.modus?.b !== b) { b.vx *= 0.9; b.vz *= 0.9; this.setzeBike(b); } }
		if (this.kugeln.length) this.bewegeKugeln(dt);
		if (this.rotT > 0) { this.rotT -= dt; this.rot.style.opacity = String(Math.max(0, this.rotT / 0.6)); } else if (this.rot.style.opacity !== '0') this.rot.style.opacity = '0';
		if (!T.modus && !this.hand && T.modus?.art !== 'matte') { /* Tafel gehört dem Wald, wenn dort */ }
	}
	stand(s) {
		const m = this.T.modus;
		this.fuhrpark.stand(s); // tw.fu
		if (m?.von === this && m.art === 'hover') { const b = m.b; s.hb = [b.i, r2(b.x), r2(b.g0 + b.hoch), r2(b.z), r2(b.r), r2(b.neig)]; } // hb[2] = Höhe über Hallenboden 0
		if (m?.von === this && m.art === 'waffe') s.wf = 1;
		if (this.hand) s.pm = 1;
		if (this.meinePb.length) s.pb = this.meinePb;
		if (this.meineHt.length) s.ht = this.meineHt;
	}
}
const r2 = v => Math.round(v * 100) / 100;
