// Brockenbahn: Zug (31.12.2026) = Lok + Reisezugwagen. Alles liegt auf der Strecke (brockenbahn_daten.js); jedes Fahrzeug folgt der Gleislinie:
//  · Lok: starrer Rahmen, Lage aus Mitte und Sehne ± 4 m (Gleisbogen), Neigung nach Steigung
//  · Wagen: Kasten zwischen den beiden Drehzapfen (± 3,6 m), je Drehgestell eigene Lage auf dem Gleis (Bogenlauf), alle Wagen und Drehgestelle als InstancedMesh (3 Zeichenaufrufe)
//  · Rauch und Dampf: kleines Teilchen-System in Weltkoordinaten (Wind, Auftrieb), 90 Teilchen; sparsam, nur wenn die Lok qualmt
// Anordnung auf der Strecke: Lok am oberen Ende (Schornstein bergwärts), Wagen darunter. Talwärts schiebt die Lok (Vereinfachung, kein Umsetzen).
import * as THREE from 'three';
import { pose } from './brockenbahn_daten.js';
import { Lok, LOK } from './brockenbahn_lok.js';
import { wagenBauen, WAGEN } from './brockenbahn_wagen.js';

const V = THREE.Vector3, UP = new V(0, 1, 0);
export const KOPF_ZU_MITTE = LOK.laenge / 2;            // Lokspitze (Pufferbohle vorn) → Lokmitte
const SPIEL = 0.35;                                     // Abstand der Puffer zwischen Fahrzeugen
const SCHIENE = 0.135;                                  // Schienenoberkante über Schotteroberkante

export class Zug {
	constructor(S, opt = {}) {
		this.S = S; this.pose = opt.pose || pose; this.G = new THREE.Group(); this.G.name = 'bb-zug';   // opt.pose: andere Gleislinie (Bahnnetz: Harzquerbahn)
		 this.n = opt.wagen ?? 5;
		this.lok = new Lok(S, opt); this.G.add(this.lok.G);
		this.wagen = wagenBauen(S, this.n, opt); this.G.add(this.wagen.G);
		// Mitte der Fahrzeuge relativ zur Lokspitze (Bogenlänge, negativ = unterhalb)
		this.mitten = [-KOPF_ZU_MITTE]; let a = -LOK.laenge - SPIEL;
		for (let i = 0; i < this.n; i++) { this.mitten.push(a - WAGEN.laenge / 2); a -= WAGEN.laenge + SPIEL; }
		this.laenge = LOK.laenge + this.n * (WAGEN.laenge + SPIEL); this.weg = 0; this.sicht = [];
		this._a = {}; this._b = {}; this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new V(); this._s = new V(1, 1, 1); this._d = new V(); this._r = new THREE.Matrix4();
		this.rauch = new Rauch(opt.klein); this.G.add(this.rauch.p);
	}
	// Nachtlicht: Fenster der Wagen innen warm, Laternen der Lok
	nacht(an) { if (this.S.innenW) { const h = 0.72 + 0.28 * an; this.S.innenW.color.setRGB(h, h, h * 0.97); }   // Innenraum selbstleuchtend, nachts voll hell; Glas ohne Eigenleuchten (von außen sieht man den hellen Innenraum durch)
		this.wagen.glasMat.emissiveIntensity = 0; this.S.glas.emissiveIntensity = Math.max(this.S.glas.emissiveIntensity, an * 0.55); this.S.lampe.emissiveIntensity = Math.max(this.S.lampe.emissiveIntensity, an); }
	// Rahmenlage (Mitte sm, Sehne ± halb): Position, Drehung (YXZ: Gier um y, dann Steigung um z lokal) und Matrix in m
	lage(sm, halb, o, hoch = SCHIENE) {
		const a = this.pose(sm - halb, this._a), b = this.pose(sm + halb, this._b), c = this.pose(sm, o);
		const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, l = Math.hypot(dx, dz) || 1;
		o.gier = Math.atan2(-dz, dx); o.nick = Math.atan2(dy, l); o.px = c.x; o.py = c.y + hoch; o.pz = c.z; o.steig = c.steig;
		return o;
	}
	matrix(m, o, dx = 0, dy = 0, dz = 0) { // Matrix aus Lage (Euler 'YXZ' = Gier, dann Nick um die lokale z-Achse)
		const q = this._q.setFromEuler(new THREE.Euler(0, o.gier, o.nick, 'YXZ')); this._p.set(o.px, o.py, o.pz); m.compose(this._p, q, this._s.set(1, 1, 1)); return m;
	}
	// sKopf = Bogenlänge der Lokspitze, weg = gefahrener Weg für die Räder, richtung = +1 bergauf/−1 bergab, sHide = ab dieser Bogenlänge verschwindet ein Fahrzeug im Wald
	setze(sKopf, weg, richtung, sHide, dt, dampf, v, wind) {
		this.weg = weg; const o = this._o || (this._o = {});
		let sichtbar = false;
		// Lok
		const sl = sKopf + this.mitten[0]; const lok = this.lok.G;
		lok.visible = sl > sHide;
		if (lok.visible) {
			sichtbar = true; this.lage(sl, 4.0, o); lok.position.set(o.px, o.py, o.pz); lok.rotation.set(0, o.gier, o.nick, 'YXZ'); lok.updateMatrixWorld(true);
			this.lok.anim(weg, richtung < 0 ? 1 : 0);
		}
		// Wagen: Kasten + zwei Drehgestelle
		const W = this.wagen; let k = 0, kb = 0; const P = WAGEN.zapfen, A = WAGEN.achsstand / 2;
		for (let i = 0; i < this.n; i++) {
			const sc = sKopf + this.mitten[i + 1]; if (sc <= sHide) continue; sichtbar = true;
			this.lage(sc, P, o); this.matrix(this._m, o); W.kasten.setMatrixAt(k, this._m); W.glas.setMatrixAt(k, this._m); W.lampe?.setMatrixAt(k, this._m); W.innen?.setMatrixAt(k, this._m); k++;
			for (const e of [-1, 1]) { const ob = {}; this.lage(sc + e * P, A, ob); this.matrix(this._m, ob); W.dreh.setMatrixAt(kb++, this._m); }
		}
		for (const m of [W.kasten, W.glas, W.lampe, W.innen]) { if (!m) continue; m.count = k; m.instanceMatrix.needsUpdate = true; } W.dreh.count = kb; W.dreh.instanceMatrix.needsUpdate = true;
		W.G.visible = k > 0;
		// Rauch
		const kamin = this.lok.schlot(this._d);
		this.rauch.update(dt, kamin, lok.visible ? dampf : 0, v, wind, this.lok.G, richtung);
		this.sichtbar = sichtbar; return sichtbar;
	}
	// Rechtecke (Mitte, Richtung, Länge, Breite) der Fahrzeuge für die Kollision: [{x, z, cx, cz, l, b, y}]
	kasten(sKopf, sHide, aus = []) {
		aus.length = 0; const o = this._o || (this._o = {});
		for (let i = 0; i <= this.n; i++) {
			const sc = sKopf + this.mitten[i]; if (sc <= sHide) continue; const l = i === 0 ? LOK.laenge : WAGEN.laenge + 0.6; this.lage(sc, 3.0, o);
			aus.push({ x: o.px, z: o.pz, cx: Math.cos(o.gier), cz: -Math.sin(o.gier), l, b: 2.5, y: o.py - SCHIENE, h: i === 0 ? 3.9 : 3.5 });
		}
		return aus;
	}
}

// ---------- Rauch und Dampf ----------
class Rauch {
	constructor(klein) {
		this.n = klein ? 56 : 96; const n = this.n; this.P = new Float32Array(n * 3); this.A = new Float32Array(n); this.Sz = new Float32Array(n); this.C = new Float32Array(n * 3);
		this.vx = new Float32Array(n); this.vy = new Float32Array(n); this.vz = new Float32Array(n); this.alter = new Float32Array(n).fill(99); this.dauer = new Float32Array(n).fill(1); this.art = new Uint8Array(n); this.i = 0; this.akku = 0; this.zyl = 0;
		const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('alpha', new THREE.BufferAttribute(this.A, 1)); g.setAttribute('size', new THREE.BufferAttribute(this.Sz, 1)); g.setAttribute('farbe', new THREE.BufferAttribute(this.C, 3));
		const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
		gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.45, 'rgba(240,240,240,.5)'); gr.addColorStop(1, 'rgba(240,240,240,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
		const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace;
		this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: t }, skala: { value: 700 } },
			vertexShader: 'attribute float alpha; attribute float size; attribute vec3 farbe; varying float vA; varying vec3 vF; uniform float skala; void main(){ vA = alpha; vF = farbe; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * skala / -mv.z; gl_Position = projectionMatrix * mv; }',
			fragmentShader: 'uniform sampler2D map; varying float vA; varying vec3 vF; void main(){ vec4 c = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vF, c.a * vA); }' });
		this.m.userData.keinSchnee = true; this.p = new THREE.Points(g, this.m); this.p.frustumCulled = false; this.p.renderOrder = 7; this.p.matrixAutoUpdate = false;
	}
	neu(x, y, z, vx, vy, vz, art, dauer) { const i = this.i = (this.i + 1) % this.n; this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.alter[i] = 0; this.dauer[i] = dauer; this.art[i] = art; }
	// kamin = Schlot (Welt), lok = Lok-Gruppe (für Zylinder), leistung 0…1 (Qualm), v Geschwindigkeit
	update(dt, kamin, leistung, v, wind, lokG, richtung) {
		const n = this.n, w = wind || [0.9, -0.4];
		// Ausstoß: Schläge ~ 4 je Radumdrehung → 1 Wölkchen je 2 Schläge; langsam = größer, schneller = Fahne
		const rate = leistung > 0.03 ? Math.min(7, 1.2 + v * 0.8) * (0.4 + leistung) : 0; this.akku += dt * rate;
		while (this.akku >= 1) { this.akku -= 1; const dunkel = leistung > 0.5 && Math.random() < 0.55; this.neu(kamin.x + (Math.random() - 0.5) * 0.2, kamin.y, kamin.z + (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.4, 2.6 + leistung * 1.5, (Math.random() - 0.5) * 0.4, dunkel ? 1 : 0, 3.2 + Math.random() * 1.8); }
		// Zylinderdampf beim Anfahren (v < 1,6 m/s und Leistung): zwei seitliche Strahlen
		if (leistung > 0.4 && v < 1.6 && lokG.visible) { this.zyl += dt * 11; while (this.zyl >= 1) { this.zyl -= 1; for (const sg of [-1, 1]) { const q = new V(3.3, 0.35, sg * 1.1).applyMatrix4(lokG.matrixWorld); this.neu(q.x, q.y, q.z, 0 + (Math.random() - 0.5) * 0.4, 0.5, sg * 1.4, 2, 1.1); } } }
		for (let i = 0; i < n; i++) {
			const a = this.alter[i] += dt, f = a / this.dauer[i];
			if (f >= 1) { this.A[i] = 0; continue; }
			const art = this.art[i];
			this.vx[i] += (w[0] * 2.2 - this.vx[i]) * dt * 0.7; this.vz[i] += (w[1] * 2.2 - this.vz[i]) * dt * 0.7; this.vy[i] += (art === 1 ? 0.35 : art === 2 ? -0.1 : 0.55) * dt - this.vy[i] * dt * 0.35;
			this.P[i * 3] += this.vx[i] * dt; this.P[i * 3 + 1] += this.vy[i] * dt; this.P[i * 3 + 2] += this.vz[i] * dt;
			const farbe = art === 1 ? 0.28 : 0.93, dichte = art === 1 ? 0.5 : art === 2 ? 0.5 : 0.42;
			this.C[i * 3] = this.C[i * 3 + 1] = farbe; this.C[i * 3 + 2] = farbe + (art === 1 ? 0 : 0.01);
			this.A[i] = dichte * Math.sin(Math.min(1, f * 1.25) * Math.PI * 0.9) * (1 - f * 0.4); this.Sz[i] = (art === 2 ? 0.35 : 0.55) + f * (art === 2 ? 1.2 : 2.3);
		}
		this.g.attributes.position.needsUpdate = this.g.attributes.alpha.needsUpdate = this.g.attributes.size.needsUpdate = this.g.attributes.farbe.needsUpdate = true;
	}
}
