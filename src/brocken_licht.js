// Brockenkuppe: Lichter, Dampf, Raureif (30.12.2026).
//  · Flugsicherung am Sendemast (Hindernisfeuer rot, Spitze Blinkfeuer 1 Hz), Laternen an Hotel/Bahnhof – nur im Dunkeln (Uhr der Welt: welt.S.laterne wie am Flugplatz)
//  · Dampf der Lok (dezent, wenige Wölkchen)
//  · Winterzutat 0…1: Raureif auf Mast, Plattformen, Geländern, Tafeln; Eisfahnen nach Westen (Wind), Eiszapfen am Turmdach – Gitter im Stoff `eis`, Deckkraft = winter
import * as THREE from 'three';

function leuchtPunkt() {
	const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
	gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.22, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class Lichter {
	constructor(scene) {
		this.G = new THREE.Group(); this.G.name = 'brocken-lichter'; this.tex = leuchtPunkt();
		this.fest = this.punkte([], 0xff2a1a, 7); this.blink = this.punkte([], 0xff3022, 11); this.warm = this.punkte([], 0xffd9a0, 6);
	}
	punkte(liste, farbe, groesse) {
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(liste.flat(), 3));
		const m = new THREE.PointsMaterial({ map: this.tex, color: farbe, size: groesse, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, opacity: 0, blending: THREE.AdditiveBlending });
		const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 6; p.visible = false; this.G.add(p); return p;
	}
	setze(art, liste) { const p = this[art]; p.geometry.setAttribute('position', new THREE.Float32BufferAttribute(liste.flat(), 3)); p.geometry.computeBoundingSphere(); }
	update(an, jetzt, dist) {
		const fern = Math.max(0.35, Math.min(1, 1 - Math.max(0, dist - 1500) / 6000)); // in der Ferne ruhiger, aber der Mast bleibt sichtbar
		this.fest.visible = this.blink.visible = an > 0.02; this.warm.visible = an > 0.02 && dist < 900;
		this.fest.material.opacity = 0.85 * an * fern; this.warm.material.opacity = 0.8 * an;
		// Blinkfeuer: 1 s an / 1 s aus (Feuer W rot: 60 Blitze je Minute → kurz an)
		const ph = (jetzt / 1000) % 1; this.blink.material.opacity = (ph < 0.35 ? 1 : 0.05) * an;
	}
}

// ---------- Dampf ----------
export class Dampf {
	constructor(quellen) {
		this.q = quellen; this.n = quellen.length * 9; const P = new Float32Array(this.n * 3), A = new Float32Array(this.n), Sz = new Float32Array(this.n);
		this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(P, 3)); this.g.setAttribute('alpha', new THREE.BufferAttribute(A, 1)); this.g.setAttribute('size', new THREE.BufferAttribute(Sz, 1));
		const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.6, 'rgba(240,240,240,.35)'); gr.addColorStop(1, 'rgba(240,240,240,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
		const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace;
		this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: t }, skala: { value: 600 }, farbe: { value: new THREE.Color(0xe6e6e4) } },
			vertexShader: 'attribute float alpha; attribute float size; varying float vA; uniform float skala; void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * skala / -mv.z; gl_Position = projectionMatrix * mv; }',
			fragmentShader: 'uniform sampler2D map; uniform vec3 farbe; varying float vA; void main(){ vec4 c = texture2D(map, gl_PointCoord); gl_FragColor = vec4(farbe, c.a * vA); }' });
		this.m.userData.keinSchnee = true; this.p = new THREE.Points(this.g, this.m); this.p.frustumCulled = false; this.p.renderOrder = 7; this.t = 0;
	}
	update(dt, wind = [1, 0]) {
		this.t += dt; const P = this.g.attributes.position, A = this.g.attributes.alpha, S = this.g.attributes.size;
		for (let i = 0; i < this.n; i++) {
			const q = this.q[i % this.q.length], leben = ((this.t * q.rate + i * 0.113) % 1);
			const hoch = leben * q.hoch, drift = leben * leben * 3.2;
			P.setXYZ(i, q.x + wind[0] * drift + Math.sin(i * 12.9 + this.t * 0.7) * 0.25 * leben, q.y + hoch, q.z + wind[1] * drift + Math.cos(i * 7.7 + this.t * 0.6) * 0.25 * leben);
			A.setX(i, q.alpha * Math.sin(Math.min(1, leben * 1.1) * Math.PI) * (1 - leben * 0.3)); S.setX(i, q.gross * (0.35 + leben * 1.6));
		}
		P.needsUpdate = A.needsUpdate = S.needsUpdate = true;
	}
}

// ---------- Eis ----------
export function eisFahne(sam, x, y, z, laenge, hoehe = 0.07, tief = 0.2) { // nach Westen zeigende Eisfahne (Wind aus West)
	sam.box('eisFest', x - laenge / 2, y, z, laenge, hoehe, tief, 0, 0xffffff, 0, 0.12);
	sam.box('eisFest', x - laenge * 0.35, y - hoehe * 0.5, z, laenge * 0.7, hoehe * 0.7, tief * 0.6, 0, 0xffffff, 0, 0.3);
}
export function eisZapfen(sam, x, y, z, l) { // hängender Eiszapfen (Kegel mit Spitze nach unten)
	sam.cyl('eisFest', x, y - l, z, 0.0, 0.05 + l * 0.05, l, 6, 0xffffff);
}
