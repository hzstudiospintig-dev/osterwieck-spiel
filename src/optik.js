// Optik (15.12.2026, Auftrag 17.3: Licht und Shader je Bildqualität). Fasst zusammen, was die Stufen sichtbar unterscheidet:
//   Dunst / Luftperspektive (alle Stufen außer Minimal/Niedrig): Fernes wird sanft bläulich-hell, zur Sonne hin warmer Lichtschleier.
//     Umgesetzt als Erweiterung des Nebel-Shaders (fog_vertex/fog_fragment) über `onBeforeCompile`, aufgesetzt auf schnee.js (gleiche Weiche).
//     Minimal/Niedrig: Stärke 0 → ein einziger Vergleich im Shader, Bild und Tempo wie vorher.
//   Schatten: Ultra = zwei kaskadierte Schattenkarten (three SunLight, Atlas 12288×6144: nah ca. 3 cm, fern bis 420 m ca. 7 cm Texel),
//     weichere Kanten (shadow.radius). Hoch: Radius 1,6. Darunter wie bisher. Die DirectionalLight der Welt (welt_amt.js) bleibt Quelle aller
//     Werte (Farbe, Stärke, Richtung, Schatten an/aus von tageszeit.js und wetter.js) und wird auf Ultra nur unsichtbar geschaltet.
//   Nachbild (nachbild.js): Hoch = HDR + Gradierung + Vignette; Ultra = zusätzlich AO, Bloom, Spiegelungen auf Wasser und nasser Straße, Nachschärfen.
// Einbau in main.js: `optik = new Optik({...})`, `optik.setzeStufe(name)`, vor dem Zeichnen `optik.update()`, statt renderer.render `optik.render(scene, camera)`.
import * as THREE from 'three';
import './schnee.js';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { Nachbild } from './nachbild.js';
import { NASS_LAGE } from './wetter.js';

const weich = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- Je Stufe: dunst = Dichte der Luftperspektive (je m), streu = Stärke Sonnenschleier, radius = Schattenweichheit, modus = Nachbild ----------
const PROFIL = {
	minimal: { dunst: 0, streu: 0, radius: 1, modus: 'aus', kaskade: false, takt: 3 }, // takt: Schatten nur jedes n-te Bild neu zeichnen
	niedrig: { dunst: 0, streu: 0, radius: 1, modus: 'aus', kaskade: false },
	mittel: { dunst: 0, streu: 0, radius: 1.4, modus: 'aus', kaskade: false },
	hoch: { dunst: 0.00008, streu: 0.75, radius: 1.7, modus: 'grad', kaskade: false },
	ultra: { dunst: 0.00009, streu: 0.85, radius: 1.6, modus: 'voll', kaskade: true },
};
// gemeinsame Uniform-Objekte für alle Shader
const U = {
	sonne: { value: new THREE.Vector3(0, 1, 0) }, farbe: { value: new THREE.Color(1, 0.85, 0.6) }, dunst: { value: new THREE.Vector4(0, 0, 0, 0) }, ansicht: { value: new THREE.Matrix3() },
};

const FRAG_PARS = `
#ifdef USE_FOG
	uniform vec3 uFogSun; uniform vec3 uFogSunCol; uniform vec4 uFogAp; uniform mat3 uFogVInv;
	varying vec3 vFogDir;
#endif`;
const FRAG_NEBEL = `
#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	vec3 fogRgb = fogColor;
	if (uFogAp.x + uFogAp.y > 0.0) {
		vec3 fd = normalize(uFogVInv * vFogDir);
		float ap = 1.0 - exp(-uFogAp.x * vFogDepth);
		fogFactor = 1.0 - (1.0 - fogFactor) * (1.0 - ap);
		float sd = max(dot(fd, uFogSun), 0.0);
		fogRgb += uFogSunCol * (pow(sd, 5.0) * 0.4 + pow(sd, 26.0) * 0.9) * uFogAp.y;
	}
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogRgb, fogFactor );
#endif`;
function dunstEinhaengen(s) {
	const f = s.fragmentShader, v = s.vertexShader;
	if (!f || !v || !f.includes('#include <fog_fragment>') || !f.includes('#include <fog_pars_fragment>') || !v.includes('#include <fog_vertex>') || !v.includes('#include <fog_pars_vertex>')) return;
	s.uniforms.uFogSun = U.sonne; s.uniforms.uFogSunCol = U.farbe; s.uniforms.uFogAp = U.dunst; s.uniforms.uFogVInv = U.ansicht;
	s.vertexShader = v.replace('#include <fog_pars_vertex>', '#include <fog_pars_vertex>\n#ifdef USE_FOG\nvarying vec3 vFogDir;\n#endif').replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_FOG\nvFogDir = mvPosition.xyz;\n#endif');
	s.fragmentShader = f.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>' + FRAG_PARS).replace('#include <fog_fragment>', FRAG_NEBEL);
}
{ // über die Weiche von schnee.js setzen (diese Datei wurde oben zuerst geladen)
	const proto = THREE.Material.prototype, d0 = Object.getOwnPropertyDescriptor(proto, 'onBeforeCompile'), huellen = new WeakMap();
	if (d0?.get && !proto.__dunst) {
		proto.__dunst = true;
		Object.defineProperty(proto, 'onBeforeCompile', {
			configurable: true,
			get() {
				const innen = d0.get.call(this); let h = huellen.get(this);
				if (!h || h.von !== innen) {
					const mat = this, fn = function (shader, renderer) { innen.call(mat, shader, renderer); dunstEinhaengen(shader); };
					fn.toString = () => innen.toString() + '/*dunst*/'; h = { von: innen, fn }; huellen.set(this, h);
				}
				return h.fn;
			},
			set(f) { d0.set.call(this, f); },
		});
	}
}

export class Optik {
	// sonne = DirectionalLight der Welt · stufe() = Name der Bildqualität
	constructor({ renderer, scene, camera, sonne, stufe }) {
		this.renderer = renderer; this.scene = scene; this.camera = camera; this.sonne = sonne; this.stufe = stufe;
		this.nachbild = new Nachbild(renderer); this.name = ''; this.tz = null; this.kaskade = null; this.v = new THREE.Vector3();
		const m = new URLSearchParams(location.search).get('optik'); this.fest = m || null; // ?optik=aus schaltet alles ab (Vergleich)
		this.setzeStufe(stufe());
	}
	verbinde({ tageszeit }) { this.tz = tageszeit; }
	setzeStufe(name) {
		if (this.fest === 'aus') name = 'niedrig';
		if (name === this.name) return;
		this.name = name; const P = PROFIL[name] || PROFIL.hoch;
		this.nachbild.modus = P.modus; NASS_LAGE.alpha.value = P.modus === 'voll' ? 1 : 0; // Ultra: Alphakanal trägt die Spiegelstärke
		this.nachbild.nass = () => NASS_LAGE.u.value;
		if (P.modus === 'aus') this.nachbild.frei();
		if (P.modus === 'grad') { const w = this.nachbild.endeMat.uniforms; w.uVig.value = 0.26; w.uSat.value = 1.06; w.uKontrast.value = 1.04; }
		if (P.modus === 'voll') { const w = this.nachbild.endeMat.uniforms; w.uVig.value = 0.36; w.uSat.value = 1.1; w.uKontrast.value = 1.07; }
		if (this.sonne?.shadow) this.sonne.shadow.radius = P.radius;
		if (this.kaskade) this.kaskade.shadow.radius = P.radius;
		if (!P.kaskade && this.kaskade) { this.kaskade.visible = false; this.kaskade.castShadow = false; if (this.sonne) this.sonne.visible = true; }
	}
	_kaskade() {
		const s = new SunLight(0xffffff, 1);
		const gross = this.renderer.capabilities.maxTextureSize >= 12288; // 29.12.2026: feinere Schatten bis 420 m statt 280 m
		s.castShadow = true; s.shadow.mapSize.setScalar(gross ? 6144 : 4096); s.shadow.camera.near = 1; s.shadow.camera.far = gross ? 420 : 280;
		s.shadow.bias = -0.00012; s.shadow.normalBias = 0.16; s.shadow.radius = PROFIL.ultra.radius;
		this.scene.add(s); this.kaskade = s;
	}
	// einmal pro Bild, nach welt.update() (Sonnenposition) und vor dem Zeichnen
	update() {
		const P = PROFIL[this.name] || PROFIL.hoch, L = this.sonne, cam = this.camera;
		if (L) {
			this.v.copy(L.position); if (L.target) this.v.sub(L.target.position); if (this.v.lengthSq() < 1e-6) this.v.set(0, 1, 0);
			this.v.normalize(); U.sonne.value.copy(this.v);
			U.farbe.value.copy(L.color).multiplyScalar(0.55);
		}
		const h = this.tz?.stand?.sonne ?? 30;
		U.dunst.value.set(P.dunst, P.streu * weich(-1, 10, h), 0, 0);
		cam.updateMatrixWorld(); U.ansicht.value.setFromMatrix4(cam.matrixWorld);
		// Kaskaden-Sonne (Ultra): übernimmt alles von der Welt-Sonne
		if (P.kaskade && L) {
			if (!this.kaskade) this._kaskade();
			const k = this.kaskade;
			k.visible = true; L.visible = false;
			k.color.copy(L.color); k.intensity = L.intensity; k.position.copy(this.v);
			k.castShadow = L.castShadow && L.intensity > 0.01; k.shadow.intensity = L.shadow ? L.shadow.intensity : 1;
			k.updateMatrixWorld();
		}
	}
	// Minimal: Die Schattenkarte wird nur jedes dritte Bild neu gezeichnet (spart zwei Drittel der Schattenkosten, bewegte Schatten hinken unmerklich nach)
	schattenTakt() {
		const n = (PROFIL[this.name] || PROFIL.hoch).takt || 1, S = this.renderer.shadowMap; S.autoUpdate = n < 2;
		if (n > 1 && (this.bildNr = (this.bildNr || 0) + 1) % n === 0) S.needsUpdate = true;
	}
	zielpuffer() { return this.nachbild.puffer(); }
	render(scene, camera) {
		this.schattenTakt();
		if (this.nachbild.modus === 'aus') { this.renderer.info.autoReset = true; this.renderer.render(scene, camera); return; }
		this.renderer.info.autoReset = false; this.renderer.info.reset();
		this.nachbild.render(scene, camera);
	}
}
