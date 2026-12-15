// Schneedecke (15.12.2026, Auftrag 17): Bei Schneefall legt sich leichtes Weiß auf alle nach oben zeigenden Flächen (Boden, Dächer, Mauerkronen,
// Baumkronen) – ohne die Kacheln neu zu bauen. Statt jedes Material einzeln anzufassen, ersetzt dieses Modul `onBeforeCompile` von three.js'
// Material durch eine Weiche, die in jeden Standard-/Lambert-Shader nach der Normalenberechnung einen kleinen Block einfügt:
//   Flächen, deren Normale (Weltraum) nach oben zeigt, werden zur Schneefarbe gemischt (Farbe, Rauheit, Metall), danach rechnet das normale Licht
//   (nachts bleibt Schnee dunkel, im Gegenlicht schimmert er). Stärke: Uniform uSchnee (wetter.js: SCHNEE_LAGE.u), 0 = nichts (ein einziger Vergleich).
// Ausnahmen: Wasser (Programmschlüssel 'wasser-tief'), Materialien mit userData.keinSchnee (Figuren, Fahrzeuge-Glas …) und Shader ohne
// Normalenblock (Himmel, Regen, Partikel). Muss vor dem ersten Rendern geladen werden (import in main.js ganz oben).
import * as THREE from 'three';
import { SCHNEE_LAGE } from './wetter.js';

const EINSATZ = `
#ifdef SCHNEE_AN
{
	float sUp = dot(normalize(normal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
	float sM = uSchnee * smoothstep(0.52, 0.93, sUp) * 0.72;
	diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.955, 0.98), sM);
	#ifdef STANDARD
	roughnessFactor = mix(roughnessFactor, 0.88, sM);
	metalnessFactor = mix(metalnessFactor, 0.0, sM);
	#endif
}
#endif
`;

const proto = THREE.Material.prototype, ursprung = Object.getOwnPropertyDescriptor(proto, 'onBeforeCompile');
const standard = ursprung?.value || function () {};
function einhaengen(shader) {
	const f = shader.fragmentShader;
	if (!f || !f.includes('#include <normal_fragment_maps>') || !f.includes('diffuseColor')) return;
	if (this.userData?.keinSchnee || this.customProgramCacheKey?.() === 'wasser-tief' || this.isShaderMaterial || this.isMeshBasicMaterial) return;
	shader.uniforms.uSchnee = SCHNEE_LAGE.u;
	shader.fragmentShader = f.replace('#include <common>', '#include <common>\nuniform float uSchnee;\n#define SCHNEE_AN').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + EINSATZ);
}
const huellen = new WeakMap();
Object.defineProperty(proto, 'onBeforeCompile', {
	configurable: true,
	get() {
		if (!this._obc) this._obc = standard;
		let h = huellen.get(this);
		if (!h || h.von !== this._obc) {
			const von = this._obc, mat = this;
			const fn = function (shader, renderer) { von.call(mat, shader, renderer); einhaengen.call(mat, shader); };
			fn.toString = () => von.toString() + '/*schnee*/'; // three nimmt das als Teil des Programm-Schlüssels
			h = { von, fn }; huellen.set(this, h);
		}
		return h.fn;
	},
	set(f) { this._obc = typeof f === 'function' ? f : standard; },
});
