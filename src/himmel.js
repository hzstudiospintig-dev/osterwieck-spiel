// Himmel und Leben (seit 08.12.2026): Wolken ziehen lassen, Wetter wechselt langsam, weicher Sonnenglanz, Vögel (voegel.js).
// Die Wolken selbst zeichnet schon der Himmel-Shader von three.js (Sky, in welt_amt.js); er rechnet sie ohne Mehrkosten mit.
// Vorher stand seine Zeit still und die Wolken waren kaum sichtbar. Hier läuft die Zeit, Deckung und Dichte wechseln mit der
// Uhrzeit (jeder Tag anders). Testschalter: ?wolken=0.6 legt die Deckung fest (0 = klar, 0.7 = dicht).
import * as THREE from 'three';
import { Voegel } from './voegel.js';

// Wolken mit Struktur (26.12.2026): ausgefranste, quellige Ränder und Licht von der Sonnenseite; weniger rosa bei tiefer Sonne. uFein 0 (minimal/niedrig) = Wolken wie von three.js
export function wolkenFein(sky) {
	const m = sky.material; m.uniforms.uFein = { value: 0 };
	let f = m.fragmentShader; const t = (a, b) => { if (f.includes(a)) f = f.replace(a, b); else console.warn('Wolken: Stelle fehlt', a.slice(0, 40)); };
	t('uniform float cloudScale;', 'uniform float cloudScale; uniform float uFein;');
	t('float cloudNoise = clamp( fbm( cloudUV * 1000.0, evolve ) * 0.7 + 0.5, 0.0, 1.0 );', `float cloudNoise = clamp( fbm( cloudUV * 1000.0, evolve ) * 0.7 + 0.5, 0.0, 1.0 ); float sonnig = 0.5;
				if ( uFein > 0.5 ) {
					vec2 q = cloudUV * 1000.0; float nah = smoothstep( 0.02, 0.2, direction.y );
					float quell = ( 1.0 - abs( noise( q * 6.0 + evolve ) ) ) * 0.55 + ( 1.0 - abs( noise( q * 13.0 - evolve ) ) ) * 0.3 + ( 1.0 - abs( noise( q * 27.0 ) ) ) * 0.15;
					cloudNoise = clamp( cloudNoise + ( quell - 0.72 ) * 0.34 * nah, 0.0, 1.0 );
					vec2 zurSonne = normalize( vSunDirection.xz + 0.0001 ) * 0.16;
					sonnig = clamp( 0.5 + ( cloudNoise - clamp( fbm( q + zurSonne, evolve ) * 0.7 + 0.5, 0.0, 1.0 ) ) * 2.6, 0.0, 1.0 );
				}`);
	t('cloudColor *= max( dayFactor, 0.03 );', `cloudColor *= max( dayFactor, 0.03 );
				if ( uFein > 0.5 ) { float lw = dot( cloudColor, vec3( 0.3, 0.55, 0.15 ) ); cloudColor = mix( cloudColor, vec3( lw ) * vec3( 1.02, 1.0, 0.98 ), 0.55 * dayFactor ) * mix( 0.78, 1.22, sonnig ); }`);
	m.fragmentShader = f; m.needsUpdate = true;
}

const weich = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Himmel {
	// tageszeit = Tageszeit (Sonnenstand, Licht) · welt = Welt (boden) · stufe() = Name der Bildqualität · an = Option „Vögel und Wolken“
	constructor({ scene, camera, tageszeit, welt, param, stufe = () => 'hoch', an = true }) {
		this.scene = scene; this.camera = camera; this.tz = tageszeit; this.stufe = stufe; this.an = an;
		this.sky = tageszeit.L.himmel; this.t0 = performance.now(); this.letzte = -1e9; this.letztesBild = performance.now();
		const f = parseFloat(param?.get('wolken')); this.festeDeckung = Number.isFinite(f) ? Math.min(0.75, Math.max(0, f)) : null;
		this.farbe = new THREE.Color();
		// Sonnenglanz: weicher Schein um die Sonne (Zusatz zur Sonnenscheibe des Himmels), nur bei Tag
		const c = document.createElement('canvas'); c.width = c.height = 128;
		const x = c.getContext('2d'), v = x.createRadialGradient(64, 64, 0, 64, 64, 64);
		v.addColorStop(0, 'rgba(255,255,255,0.9)'); v.addColorStop(0.08, 'rgba(255,255,255,0.55)'); v.addColorStop(0.3, 'rgba(255,255,255,0.16)'); v.addColorStop(0.65, 'rgba(255,255,255,0.04)'); v.addColorStop(1, 'rgba(255,255,255,0)');
		x.fillStyle = v; x.fillRect(0, 0, 128, 128);
		const bild = new THREE.CanvasTexture(c); bild.colorSpace = THREE.SRGBColorSpace;
		this.glanz = new THREE.Sprite(new THREE.SpriteMaterial({ map: bild, color: 0xffd9a0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 }));
		this.glanz.renderOrder = -7; this.glanz.visible = false; this.glanz.frustumCulled = false; scene.add(this.glanz);
		this.voegel = new Voegel({ scene, welt, stufe });
		this.voegel.setzeAn(an);
		this.rechne(performance.now());
	}
	setzeAn(an) {
		this.an = !!an; this.voegel.setzeAn(this.an);
		if (!this.an) this.sky.material.uniforms.cloudCoverage.value = 0; else this.letzte = -1e9; // ohne Wolken spart der Himmel-Shader seine Rechenarbeit
	}
	// Wetter aus der Spielzeit: ruhige Überlagerung mehrerer Wellen, je Tag andere Phase (immer dasselbe Wetter zur selben Zeit)
	wetter(ms) {
		const h = ms / 3600000, tag = Math.floor(h / 24), p = (Math.sin(tag * 12.9898) * 43758.5453) % 1 * 6.283;
		const w = 0.5 + 0.28 * Math.sin(h * 0.31 + p) + 0.22 * Math.sin(h * 0.113 + p * 2.1); // 0 .. 1
		return Math.min(1, Math.max(0, w));
	}
	rechne(jetzt) {
		this.letzte = jetzt;
		const u = this.sky.material.uniforms, w = this.wetter(this.tz.jetzt());
		const deckung = this.festeDeckung ?? (0.3 + 0.3 * w);
		if (this.an) { u.cloudCoverage.value = deckung; u.cloudDensity.value = 0.45 + 0.35 * w; u.cloudElevation.value = 0.55; }
		// Sonnenglanz: Größe und Farbe folgen der Sonnenhöhe, hinter dichten Wolken schwächer
		const h = this.tz.stand.sonne;
		this.glanzStaerke = weich(-1.5, 4, h) * (0.5 - 0.22 * weich(10, 40, h)) * (1 - 0.6 * weich(0.45, 0.7, deckung));
		this.glanz.material.color.copy(h < 6 ? this.farbe.set(0xffa860).lerp(this.tmp = this.tmp || new THREE.Color(0xffdcae), weich(-1, 6, h)) : this.farbe.set(0xffe9c8));
		this.glanzGroesse = 2600 + 2200 * (1 - weich(0, 25, h));
	}
	// einmal pro Bild (nach tageszeit.update); ort = Standort des Spielers
	update(jetzt, ort) {
		const dt = Math.min(0.1, Math.max(0, (jetzt - this.letztesBild) / 1000)); this.letztesBild = jetzt;
		if (jetzt - this.letzte > 2000 || this.tz.raffer > 1) this.rechne(jetzt);
		this.sky.material.uniforms.time.value = ((jetzt - this.t0) / 1000) % 20000;
		const sichtbar = this.an && this.glanzStaerke > 0.01;
		this.glanz.visible = sichtbar;
		if (sichtbar) {
			this.glanz.position.copy(this.camera.position).addScaledVector(this.tz.sRicht, 8200);
			this.glanz.scale.setScalar(this.glanzGroesse); this.glanz.material.opacity = this.glanzStaerke;
		}
		this.voegel.update(jetzt, dt, this.camera, ort, this.tz.stand.sonne);
	}
}
