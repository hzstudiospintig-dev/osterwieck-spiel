// Schneedecke (15.12.2026, Auftrag 17): Bei Schneefall legt sich leichtes Weiß auf alle nach oben zeigenden Flächen (Boden, Dächer, Mauerkronen,
// Baumkronen) – ohne die Kacheln neu zu bauen. Statt jedes Material einzeln anzufassen, ersetzt dieses Modul `onBeforeCompile` von three.js'
// Material durch eine Weiche, die in jeden Standard-/Lambert-Shader nach der Normalenberechnung einen kleinen Block einfügt:
//   Flächen, deren Normale (Weltraum) nach oben zeigt, werden zur Schneefarbe gemischt (Farbe, Rauheit, Metall), danach rechnet das normale Licht
//   (nachts bleibt Schnee dunkel, im Gegenlicht schimmert er). Stärke: Uniform uSchnee (wetter.js: SCHNEE_LAGE.u), 0 = nichts (ein einziger Vergleich).
// Ausnahmen: Wasser (Programmschlüssel 'wasser-tief'), Materialien mit userData.keinSchnee (Figuren, Fahrzeuge-Glas …) und Shader ohne
// Normalenblock (Himmel, Regen, Partikel). Muss vor dem ersten Rendern geladen werden (import in main.js ganz oben).
import * as THREE from 'three';
import { SCHNEE_LAGE, NASS_LAGE, WINTER, SCHNEE_HOEHE } from './wetter.js';
export { WINTER };

// Höhenschnee (30.12.2026): Schneelage nach Höhe ü. NHN mit Lücken (Rauschen aus drei Größen: ~90 m, ~22 m, ~5 m), Formel in JS (schneeLage) und GLSL gleich.
// Ganzzahl-Hash (PCG-artig), damit beide Seiten dieselben Werte liefern. Straßenmaterialien (userData.nass = 'strasse') behalten nur 45 % (Wege tauen zuerst).
const hashJS = (ix, iz) => { let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export function rauschen(x, z) { // Wertrauschen 0…1, glatt
	const ix = Math.floor(x), iz = Math.floor(z); let fx = x - ix, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
	const a = hashJS(ix, iz), b = hashJS(ix + 1, iz), c = hashJS(ix, iz + 1), d = hashJS(ix + 1, iz + 1);
	return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
}
export const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Höhenschnee 0…1 an (x, z) auf Höhe yN (m ü. NHN)
export function schneeHoehe(x, z, yN) {
	const hh = yN + (rauschen(x * 0.011, z * 0.011) - 0.5) * 160 + (rauschen(x * 0.045 + 17, z * 0.045 - 9) - 0.5) * 50 + (rauschen(x * 0.18, z * 0.18) - 0.5) * 18, v = SCHNEE_HOEHE.shift.value;
	return glatt(WINTER.unten + v, WINTER.oben + v, hh);
}
// Streckenfeld (30.12.2026): ganze Strecke als Textur (werkzeug/snowboard_strecke.py → daten/skistrecke_feld.png, 4 m je Punkt): R = Abstand zum Pistenrand (innen +, ±16 m),
// G = seitlicher Abstand zur Mittellinie (±32 m). Gelände, Wegränder und Straßen bekommen den Pistenschnee direkt im Shader, Laub/Steine werden dort verworfen.
const PISTE_AN = !new URLSearchParams(location.search).has('pisteaus'); // ?pisteaus=1: Pistenschnee im Shader aus (nur zum Messen der Kosten)
export const FELD = { tex: new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1), fo: new THREE.Vector4(1e9, 1e9, 1e-6, 1e-6), sommer: { value: WINTER.w < 0.5 ? 1 : 0 }, geladen: false };
FELD.tex.needsUpdate = true;
export function ladeFeld(meta) {
	if (!meta || FELD.geladen) return; FELD.geladen = true;
	new THREE.TextureLoader().load(meta.datei, t => {
		t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.premultiplyAlpha = false;
		FELD.tex = t; FELD.fo.set(meta.x0, meta.z0, 1 / (meta.w * meta.schritt), 1 / (meta.h * meta.schritt)); FELD.sommer.value = WINTER.w < 0.5 ? 1 : 0;
		for (const u of FELD.uniforms) u.value = t; // schon übersetzte Programme zeigen auf dieselbe Uniform
	}, undefined, () => { FELD.geladen = false; });
}
FELD.uniforms = [];
let bandFn = null;
export const schneeBandSetzen = f => { bandFn = f; };
// Schneelage 0…1 für Fahrphysik: Wetterschnee, Höhenschnee und Schneeband der Strecke (Spielkoordinaten, y = Spielhöhe, ü. Stadtmitte; null = Höhe nicht nötig → aus welt)
export function schneeLage(x, z, y, strasse = false) {
	const h = schneeHoehe(x, z, y + WINTER.h0) * (strasse ? 0.8 : 1);
	return Math.max(SCHNEE_LAGE.u.value, h, bandFn ? bandFn(x, z) : 0);
}
// GLSL (gleiche Formel); für Fremd-Shader (fernwelt.js) als Text zum Einfügen: Funktion schneeHoehe(vec2 xz, float yN) + Uniform uSchneeShift
export const SCHNEE_GLSL = `
uniform float uSchneeShift;
float sHash(ivec2 p) { uint h = uint(p.x) * 374761393u + uint(p.y) * 668265263u; h = (h ^ (h >> 13u)) * 1274126177u; h ^= h >> 16u; return float(h) / 4294967296.0; }
float sNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); ivec2 ii = ivec2(i); return mix(mix(sHash(ii), sHash(ii + ivec2(1, 0)), f.x), mix(sHash(ii + ivec2(0, 1)), sHash(ii + ivec2(1, 1)), f.x), f.y); }
uniform sampler2D uPsFeld; uniform vec4 uPsFO; uniform float uPsSommer;
vec3 pistePunkt(vec2 xz) { vec2 uv = (xz - uPsFO.xy) * uPsFO.zw; if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec3(-99.0, 0.0, 0.0); vec4 t = texture2D(uPsFeld, uv); return vec3((t.r * 2.0 - 1.0) * 16.0, (t.g * 2.0 - 1.0) * 32.0, 1.0); }
// Deckung 0…1 des Pistenschnees an (xz, Höhe yN): Rand locker (Rauschen in zwei Größen), Dicke nach Höhe, unten Flecken; Sommer = schmales Kunstschneeband
float pisteDeckung(vec3 pf, vec2 xz, float yN) {
	float d = pf.x - uPsSommer * 2.0, n1 = sNoise(xz * 0.35), n2 = sNoise(xz * 1.7 + 5.0);
	float cov = smoothstep(-0.5, 1.6, d + (n1 - 0.5) * 2.2 + (n2 - 0.5) * 0.9) * pf.z;
	float T = uPsSommer > 0.5 ? 0.9 : (0.38 + 0.62 * smoothstep(330.0, 580.0, yN)) * (yN > 286.0 ? 1.0 : smoothstep(268.0, 286.0, yN));
	float fl = uPsSommer > 0.5 ? 1.0 : 0.65 + 0.95 * sNoise(xz * 0.07 + vec2(7.0, 2.2));
	return cov * clamp(T * fl, 0.0, 1.0);
}
float schneeHoehe(vec2 xz, float yN) {
	float hh = yN + (sNoise(xz * 0.011) - 0.5) * 160.0 + (sNoise(xz * 0.045 + vec2(17.0, -9.0)) - 0.5) * 50.0 + (sNoise(xz * 0.18) - 0.5) * 18.0;
	return smoothstep(${WINTER.unten}.0 + uSchneeShift, ${WINTER.oben}.0 + uSchneeShift, hh);
}
// Winterwald: Laubbäume im Harz sind schon unterhalb der Schneegrenze kahl (Übergang 300 bis 460 m ü. NHN), Orte im Flachland bleiben grün
float winterwald(vec2 xz, float yN) { return max(schneeHoehe(xz, yN), 0.62 * smoothstep(300.0 + uSchneeShift, 460.0 + uSchneeShift, yN + (sNoise(xz * 0.02) - 0.5) * 70.0)); }`;

const EINSATZ = `
#ifdef SCHNEE_AN
{
	float sUp = dot(normalize(normal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
	#ifdef SCHNEE_POS
	vec3 sW = vSnowW;
	float sH = schneeHoehe(sW.xz, sW.y + ${WINTER.h0});
	#ifdef SCHNEE_STRASSE
	// Straßen und Wege über der Schneegrenze: festgefahrene Schneedecke (hellgrau, Spuren), der Rand reißt unregelmäßig auf, unten zuerst
	float rN = sNoise(sW.xz * 0.45), rF = sNoise(sW.xz * 2.3 + 11.0);
	sH = clamp(sH * 1.25 - 0.22 * (rN + 0.5 * rF) + 0.05, 0.0, 1.0) * smoothstep(0.08, 0.4, sH);
	#endif
	#else
	float sH = 0.0;
	#endif
	float sL = max(uSchnee, sH);
	float sOben = smoothstep(0.52, 0.93, sUp);
	float sM = sL * sOben * (0.72 + 0.23 * sH);
	float sR = sH * smoothstep(-0.2, 0.9, sUp) * 0.34 * (1.0 - sOben); // Raureif an Seiten und Kronen (Bäume, Wände) über der Schneegrenze
	float sTot = clamp(sM + sR, 0.0, 0.97);
	vec3 sFarbe = vec3(0.94, 0.955, 0.98);
	#ifdef SCHNEE_STRASSE
	sTot = min(sTot, 0.93); sFarbe = mix(vec3(0.78, 0.8, 0.84), vec3(0.93, 0.945, 0.97), clamp(sNoise(sW.xz * 1.3) * 1.3, 0.0, 1.0)); sFarbe *= 0.94 + 0.06 * sin(sW.x * 9.0 + sW.z * 2.0 + sNoise(sW.xz * 0.3) * 6.0); // Fahrspuren
	#endif
	#ifdef SCHNEE_LAUB
	// Laub, Nadeln, Gras: Schnee nur oben auf den Ästen (höchstens ~35 %), helle Pflanzen über der Schneegrenze trocken-strohfarben statt grün
	{ float capL = mix(0.34, 0.7, smoothstep(700.0, 1050.0, sW.y + 118.53)); // Obergrenze nach Höhe (nah und fern gleich): Oberseiten und Ränder, die Schattenseite bleibt dunkel
	float capK = capL * smoothstep(0.1, 0.9, sUp);
	#ifdef USE_MAP
	{ // Schnee nur auf Astoberkanten: Textur ein Stück darüber/darunter abtasten, Kante = dort durchsichtig (Atlaszellenrand 0,8 % bleibt frei), dazu Rauschen
		float dU = 0.007; vec4 u1 = texture2D(map, vMapUv + vec2(0.0, dU)), u2 = texture2D(map, vMapUv - vec2(0.0, dU));
		float kan = clamp(max((diffuseColor.a - u1.a), (diffuseColor.a - u2.a)) * 2.0, 0.0, 1.0);
		sTot = min(sTot, (0.05 + 0.7 * capK * kan * (0.55 + 0.9 * sNoise(sW.xz * 1.9 + sW.y * 0.7))) * smoothstep(0.0, 0.3, sH + uSchnee));
	}
	#else
	sTot = min(sTot, 0.1 * capK / max(capL, 0.01));
	#endif
	}

	{ float lum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.52, 0.34) * (0.7 + 0.5 * lum), sH * smoothstep(0.14, 0.26, lum) * 0.75); }
	#endif
	diffuseColor.rgb = mix(diffuseColor.rgb, sFarbe, sTot);
	#ifdef SCHNEE_PFREI
	{ vec3 pfd = pistePunkt(sW.xz); if (pfd.z > 0.5 && pfd.x > 0.3 - uPsSommer * 2.0) discard; } // auf der Piste wachsen keine Pflanzen, stehen keine Steine
	#endif
	#ifdef SCHNEE_PISTE
	{ // präparierte Piste: festgewalzter Schnee mit Rillen (G = Querabstand) und weichen Längswellen
		vec3 pf = pistePunkt(sW.xz);
		if (pf.z > 0.5) {
			float pc = pisteDeckung(pf, sW.xz, sW.y + 118.53) * smoothstep(0.35, 0.75, sUp);
			float ril = 0.5 + 0.5 * sin(pf.y * 4.4 + sNoise(sW.xz * 0.5) * 3.0), ril2 = 0.5 + 0.5 * sin(pf.y * 13.0 + sNoise(sW.xz * 0.9) * 5.0), wel = sNoise(sW.xz * vec2(0.9, 0.22));
			vec3 pcol = mix(vec3(0.965, 0.975, 1.0), vec3(0.78, 0.84, 0.93), clamp(0.28 * ril * ril + 0.14 * ril2 + 0.32 * (wel - 0.35), 0.0, 0.6));
			diffuseColor.rgb = mix(diffuseColor.rgb, pcol, pc * 0.97);
			#ifdef STANDARD
			roughnessFactor = mix(roughnessFactor, 0.85, pc);
			metalnessFactor = mix(metalnessFactor, 0.0, pc);
			#endif
		}
	}
	#endif
	#ifdef STANDARD
	roughnessFactor = mix(roughnessFactor, 0.88, sTot);
	metalnessFactor = mix(metalnessFactor, 0.0, sTot);
	#endif
}
#endif
`;

// Nasse Straßen (29.12.2026): Materialien mit userData.nass werden bei Regen dunkler und glatter, in flachen Mulden stehen Pfützen, die den Himmel spiegeln.
//   'strasse' = Fahrbahnen und Pflaster · 'boden' = Gelände, dort nur wo die Materialmaske Belag zeigt · 'weich' = durchsichtige Wegränder (nur dunkler).
//   Auf Ultra steht im Alphakanal, wie stark der Bildpunkt spiegelt (1 = gar nicht); nachbild.js spiegelt dort Häuser, Autos und Lichter.
const NASS_KOPF = `
uniform float uNass; uniform vec3 uNassHimmel; uniform float uNassAlpha; float nassM = 0.0;
float nassR(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float nassN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(nassR(i), nassR(i + vec2(1.0, 0.0)), f.x), mix(nassR(i + vec2(0.0, 1.0)), nassR(i + 1.0), f.x), f.y); }`;
const nassTeil = (art, standard) => `
if (uNass > 0.002) {
	float nAuf = abs(dot(normalize(normal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)));
	vec2 nP = cameraPosition.xz + (vec4(-vViewPosition, 0.0) * viewMatrix).xz;
	float nHart = ${art === 'boden' ? 'smoothstep(0.35, 0.8, texture2D(uMaske, (nP - uOrt) / 250.0).r)' : art === 'weich' ? '0.0' : '1.0'};
	float nW = uNass * smoothstep(0.7, 0.95, nAuf);
	float nPf = smoothstep(0.60, 0.70, nassN(nP * 0.21) * 0.7 + nassN(nP * 0.83 + 7.0) * 0.3 + uNass * 0.06) * smoothstep(0.96, 0.995, nAuf) * nHart; // Pfützen
	diffuseColor.rgb *= 1.0 - nW * mix(0.22, 0.42, nHart) * (1.0 + nPf * 0.35);
	${standard ? 'roughnessFactor = mix(roughnessFactor, mix(0.45, 0.16, nPf), nW * nHart);' : ''}
	nassM = nW * nHart * mix(0.42, 0.95, nPf);
}
`;
const NASS_ENDE = `#include <opaque_fragment>
{
	float nF = 0.03 + 0.97 * pow(1.0 - clamp(abs(normalize(vViewPosition).y * viewMatrix[1][1] + normalize(vViewPosition).x * viewMatrix[1][0] + normalize(vViewPosition).z * viewMatrix[1][2]), 0.0, 1.0), 5.0);
	gl_FragColor.rgb = mix(gl_FragColor.rgb, uNassHimmel, nassM * nF * 0.85);
	NASS_ALPHA
}`;
function nassEinhaengen(shader) {
	const art = this.userData?.nass, f = shader.fragmentShader;
	if (!art || !f.includes('#include <normal_fragment_maps>') || !f.includes('#include <opaque_fragment>')) return;
	shader.uniforms.uNass = NASS_LAGE.u; shader.uniforms.uNassHimmel = NASS_LAGE.himmel; shader.uniforms.uNassAlpha = NASS_LAGE.alpha;
	shader.fragmentShader = f.replace('#include <common>', '#include <common>' + NASS_KOPF).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + nassTeil(art, !!this.isMeshStandardMaterial))
		.replace('#include <opaque_fragment>', NASS_ENDE.replace('NASS_ALPHA', art === 'weich' ? '' : 'gl_FragColor.a = 1.0 - nassM * uNassAlpha;'));
}

const proto = THREE.Material.prototype, ursprung = Object.getOwnPropertyDescriptor(proto, 'onBeforeCompile');
const standard = ursprung?.value || function () {};
// Laub-artig: Alphatest-Blätter/Gras, ferne Bäume (userData.laub), gemeinsame Vertexfarben-Lambert-Materialien ohne Textur (Grasbüschel, Blumen, Büsche der Welt)
// Bodenpflanzen und Steine, die auf der Snowboard-Piste wegfallen. Baumkronen (mit Textur) bleiben: Sie hängen über der Piste und wären sonst senkrecht abgeschnitten
const istBodenpflanze = m => !!m.userData?.pistenfrei || (m.isMeshLambertMaterial && m.vertexColors && !m.map && !!m.userData?.geteilt);
const istLaub = m => m.alphaTest > 0 || !!m.userData?.laub || (m.isMeshLambertMaterial && m.vertexColors && !m.map && !!m.userData?.geteilt);
function einhaengen(shader) {
	const f = shader.fragmentShader;
	if (!f || !f.includes('#include <normal_fragment_maps>') || !f.includes('diffuseColor')) return;
	if (this.userData?.keinSchnee || this.customProgramCacheKey?.() === 'wasser-tief' || this.isShaderMaterial || this.isMeshBasicMaterial) return;
	shader.uniforms.uSchnee = SCHNEE_LAGE.u;
	const v = shader.vertexShader, pos = !!v && v.includes('#include <project_vertex>'); // Weltort als eigenes Varying (Lambert/Phong der kleinen Stufen haben kein vViewPosition); fehlt der Block, bleibt nur Wetterschnee
	if (pos) { const u = { value: FELD.tex }; FELD.uniforms.push(u); shader.uniforms.uPsFeld = u; shader.uniforms.uPsFO = { value: FELD.fo }; shader.uniforms.uPsSommer = FELD.sommer; }
	if (pos) { shader.uniforms.uSchneeShift = SCHNEE_HOEHE.shift; shader.vertexShader = v.replace('#include <common>', '#include <common>\nvarying vec3 vSnowW;').replace('#include <project_vertex>', '#include <project_vertex>\nvSnowW = cameraPosition + (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;'); }
	shader.fragmentShader = f.replace('#include <common>', '#include <common>\nuniform float uSchnee;\n#define SCHNEE_AN' + (pos ? '\n#define SCHNEE_POS\nvarying vec3 vSnowW;' + (this.userData?.nass === 'strasse' ? '\n#define SCHNEE_STRASSE' : '') + (istLaub(this) && this.userData?.nass !== 'strasse' ? '\n#define SCHNEE_LAUB' : '') + (PISTE_AN && istBodenpflanze(this) && this.userData?.nass !== 'strasse' ? '\n#define SCHNEE_PFREI' : '') + (PISTE_AN && ['boden', 'weich', 'strasse'].includes(this.userData?.nass) ? '\n#define SCHNEE_PISTE' : '') + SCHNEE_GLSL : '')).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + EINSATZ);
}
const huellen = new WeakMap();
Object.defineProperty(proto, 'onBeforeCompile', {
	configurable: true,
	get() {
		if (!this._obc) this._obc = standard;
		let h = huellen.get(this);
		if (!h || h.von !== this._obc) {
			const von = this._obc, mat = this;
			const fn = function (shader, renderer) { von.call(mat, shader, renderer); nassEinhaengen.call(mat, shader); einhaengen.call(mat, shader); };
			fn.toString = () => von.toString() + '/*schnee*/' + (mat.userData?.keinSchnee ? '/*kein*/' : '') + (istLaub(mat) ? '/*laub*/' : '') + (mat.userData?.pistenfrei ? '/*pfrei*/' : '') + (mat.userData?.nass ? '/*nass ' + mat.userData.nass + '*/' : ''); // three nimmt das als Teil des Programm-Schlüssels (Materialien ohne Schnee dürfen kein Programm mit Schnee erben)
			h = { von, fn }; huellen.set(this, h);
		}
		return h.fn;
	},
	set(f) { this._obc = typeof f === 'function' ? f : standard; },
});
