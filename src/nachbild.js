// Nachbild (15.12.2026, Auftrag 17: „Licht und Shader verbessern, auf Ultra rausholen, was der Browser hergibt“).
// Eigene kleine Nachbearbeitungskette, ersetzt `renderer.render(scene, camera)` nur auf den Stufen Hoch und Ultra:
//   1. Die Welt wird in einen HDR-Puffer (16 Bit Halbfloat, 4-fache Kantenglättung, mit Tiefentextur) gezeichnet.
//   2. Ultra: Umgebungsverdeckung (AO) aus der Tiefe – Ecken, Hausfüße, Dachkanten, Büsche am Boden werden weich dunkler.
//      Ultra: Bloom – nur sehr helle Dinge (Lampen, Fenster, Sonnenglanz, Glanzlichter) leuchten leicht aus.
//   3. Hoch und Ultra: Endschritt = Belichtung + Tonwertkurve des Renderers (ACES) + Farbgradierung (Sättigung, Kontrast, warme Lichter,
//      kühle Schatten) + sanfte Vignette + feines Dithering gegen Farbstufen.
// Minimal/Niedrig/Mittel laufen unverändert über den normalen Weg (keine Nachbearbeitung, nichts wird langsamer).
// Aufruf: `nachbild.render(scene, camera)`; `nachbild.modus = 'aus' | 'grad' | 'voll'` (setzt optik.js je Stufe).
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const NOISE = 'float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }';

// Schutz gegen einzelne Ausreißer (02.01.2027, „weiße Flackerpunkte“): hole() liest einen Bildpunkt des HDR-Bilds.
//   · ungültiger Wert (NaN/unendlich) → Mittel der gültigen Nachbarn
//   · sehr heller Punkt näher als 30 m, den höchstens EIN Nachbar an Helligkeit begleitet → auf das 1,5-fache des zweithellsten Nachbarn
// Lampen, Chrom und Sonnenglanz sind dort größer als zwei Punkte und bleiben unverändert; ferne Laternen und Sterne (ab 30 m) auch.
const HOLE = `
uniform sampler2D tDepth; uniform float uNear; uniform float uFar; uniform float uSchutz;
bool kaputt(vec3 c) { return any(equal(floatBitsToUint(c) & uvec3(0x7f800000u), uvec3(0x7f800000u))); } // NaN/unendlich an den Bits erkennen: isnan() kürzt der Übersetzer von Direct3D unter Umständen weg
float hellste(vec3 c) { return max(c.r, max(c.g, c.b)); }
vec3 hole(vec2 uv) {
	vec3 c = texture2D(tColor, uv).rgb; bool k = kaputt(c); float h = k ? 0.0 : hellste(c);
	if (!k && (h < 2.4 || uSchutz < 0.5)) return c;
	if (!k) { float d = texture2D(tDepth, uv).x; if ((uNear * uFar) / (uFar - d * (uFar - uNear)) > 30.0) return c; }
	float m1 = 0.0, m2 = 0.0, n = 0.0; vec3 s = vec3(0.0); vec2 t = 1.0 / vec2(textureSize(tColor, 0));
	for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
		if (i == 0 && j == 0) continue;
		vec3 q = texture2D(tColor, uv + t * vec2(float(i), float(j))).rgb; if (kaputt(q)) continue;
		float b = hellste(q); if (b > m1) { m2 = m1; m1 = b; } else if (b > m2) m2 = b;
		s += q; n += 1.0;
	}
	if (k) return n > 0.0 ? min(s / n, vec3(max(m2, 0.0))) : vec3(0.0);
	return c * min(1.0, max(m2 * 1.5, 1.2) / h);
}`;

// Umgebungsverdeckung: 14 Proben in der Halbkugel um die Flächennormale (aus der Tiefe rekonstruiert), je Pixel gedreht (Rauschen), danach geglättet
const TIEF_FRAG = `
uniform sampler2D tDepth; uniform float uNear; uniform float uFar;
varying vec2 vUv;
void main() { float d = texture2D(tDepth, vUv).x; gl_FragColor = vec4((uNear * uFar) / (uFar - d * (uFar - uNear)), 0.0, 0.0, 1.0); }`; // Tiefenpuffer → Abstand vor der Kamera in m (Float, halbe Auflösung; Tiefentexturen sind im Browser langsam abzutasten)
const AO_FRAG = `
uniform sampler2D tLin; uniform vec2 uProjXY; uniform vec2 uTexel; uniform float uRadius; uniform float uStaerke;
varying vec2 vUv;
${NOISE}
float lin(vec2 uv) { return texture2D(tLin, uv).r; }
vec3 vpos(vec2 uv) { float z = lin(uv); return vec3((uv * 2.0 - 1.0) * z / uProjXY, -z); }
void main() {
	float ld = lin(vUv);
	if (ld > 170.0) { gl_FragColor = vec4(1.0); return; }
	vec3 P = vec3((vUv * 2.0 - 1.0) * ld / uProjXY, -ld);
	vec3 pr = vpos(vUv + vec2(uTexel.x, 0.0)), pl = vpos(vUv - vec2(uTexel.x, 0.0)), pu = vpos(vUv + vec2(0.0, uTexel.y)), pd = vpos(vUv - vec2(0.0, uTexel.y));
	vec3 dx = abs(pr.z - P.z) < abs(P.z - pl.z) ? pr - P : P - pl;
	vec3 dy = abs(pu.z - P.z) < abs(P.z - pd.z) ? pu - P : P - pd;
	vec3 N = normalize(cross(dx, dy));
	if (dot(N, -P) < 0.0) N = -N;
	vec3 T = normalize(cross(abs(N.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), N)), B = cross(N, T);
	float rot = ign(gl_FragCoord.xy) * 6.2831853, jit = ign(gl_FragCoord.yx + 17.0);
	float occ = 0.0;
	float R = uRadius * (1.0 + ld * 0.012);
	float gr = 0.0; // 16 Proben: 10 nah (Ecken, Reifen, Fensterlaibung), 6 weit (unter Autos, Hausfüße, Gassen)
	for (int i = 0; i < 16; i++) {
		bool weit = i >= 10; float fi = weit ? (float(i) - 9.5) / 6.0 : (float(i) + 0.5) / 10.0, RR = weit ? R * 3.6 : R;
		float a = rot + float(i) * 2.39996;
		float zz = mix(0.18, 1.0, fract(fi * 5.37 + jit));
		float rr = sqrt(1.0 - zz * zz);
		vec3 dir = T * (cos(a) * rr) + B * (sin(a) * rr) + N * zz;
		vec3 S = P + dir * (RR * mix(0.2, 1.0, fi * fi));
		float probe = -S.z;
		vec2 uv = S.xy * uProjXY / max(probe, 0.05) * 0.5 + 0.5;
		float szene = lin(uv);
		float nah = smoothstep(0.0, 1.0, RR / max(abs(ld - szene), 1e-3));
		float v = (szene < probe - 0.04 - ld * 0.0015 ? 1.0 : 0.0) * nah;
		if (weit) gr += v; else occ += v;
	}
	float ao = (1.0 - uStaerke * occ / 10.0) * (1.0 - uStaerke * 0.55 * gr / 6.0);
	ao = mix(ao, 1.0, smoothstep(80.0, 170.0, ld)); // in der Ferne ausblenden
	gl_FragColor = vec4(ao, ao, ao, 1.0);
}`;
// Weichzeichner, der Kanten (Tiefensprünge) respektiert; Richtung per uRicht
const BLUR_FRAG = `
uniform sampler2D tAO; uniform sampler2D tLin; uniform vec2 uRicht;
varying vec2 vUv;
void main() {
	float zc = texture2D(tLin, vUv).r;
	float s = 0.0, w = 0.0;
	for (int i = -3; i <= 3; i++) {
		vec2 uv = vUv + uRicht * float(i);
		float z = texture2D(tLin, uv).r;
		float g = exp(-abs(z - zc) * 3.0 / (0.4 + zc * 0.03)) * exp(-float(i * i) * 0.08);
		s += texture2D(tAO, uv).r * g; w += g;
	}
	float a = s / max(w, 1e-4);
	gl_FragColor = vec4(a, a, a, 1.0);
}`;
// Spiegelungen (29.12.2026, nur Ultra): Wo der Alphakanal der Welt < 1 ist (nasse Straße, Pfützen, Wasser; alles waagrecht), wird der gespiegelte Blickstrahl Schritt für Schritt durch das Tiefenbild
// verfolgt. Trifft er etwas, kommt dessen Farbe ins Bild; läuft er in den Himmel, die Himmelsfarbe an der Stelle. Was nicht im Bild ist, bleibt beim einfachen Himmelsschein des Materials.
const SPIEGEL_FRAG = `
uniform sampler2D tColor; uniform sampler2D tLin; uniform vec2 uProjXY; uniform mat4 uAnsicht; uniform mat4 uWelt; uniform float uZeit; uniform float uRegen;
varying vec2 vUv;
${NOISE}
float lin(vec2 uv) { return textureLod(tLin, uv, 0.0).r; }
vec2 zuUv(vec3 p) { return p.xy * uProjXY / max(-p.z, 0.02) * 0.5 + 0.5; }
void main() {
	gl_FragColor = vec4(0.0);
	float M = 1.0 - textureLod(tColor, vUv, 0.0).a; if (M < 0.03) return;
	float ld = lin(vUv); if (ld > 600.0) return;
	vec3 P = vec3((vUv * 2.0 - 1.0) * ld / uProjXY, -ld), V = normalize(P);
	vec3 W = (uWelt * vec4(P, 1.0)).xyz;
	// Fläche waagrecht mit feinen Wellen, in der Ferne ruhiger
	float ruhig = 1.0 / (1.0 + ld * 0.22), k = 0.004 + 0.011 * uRegen;
	vec2 wl = vec2(sin(W.x * 3.1 + uZeit * 1.3 + sin(W.z * 1.7) * 1.4) + sin(W.x * 7.3 - W.z * 5.1 + uZeit * 2.1) * 0.6, sin(W.z * 3.7 - uZeit * 1.1 + sin(W.x * 2.3) * 1.3) + sin(W.z * 8.1 + W.x * 4.3 + uZeit * 1.7) * 0.6) * k * ruhig;
	vec3 N = normalize((uAnsicht * vec4(normalize(vec3(wl.x, 1.0, wl.y)), 0.0)).xyz);
	float cosw = clamp(-dot(V, N), 0.0, 1.0); if (cosw <= 0.0) return;
	float F = 0.04 + 0.96 * pow(1.0 - cosw, 4.0);
	float st = M * F; if (st < 0.012) return;
	vec3 R = reflect(V, N);
	float jit = ign(gl_FragCoord.xy), s = 0.12 + ld * 0.004, sAlt = 0.0; vec3 farbe = vec3(0.0); float treffer = 0.0;
	s *= 0.6 + 0.8 * jit;
	for (int i = 0; i < 56; i++) {
		vec3 q = P + R * s; if (q.z > -0.1) break;
		vec2 uv = zuUv(q); if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
		float d = -q.z - lin(uv);
		if (d > 0.02 + ld * 0.0006) {
			float a = sAlt, b = s; // Halbieren: genaue Trefferstelle
			for (int j = 0; j < 6; j++) { float m = (a + b) * 0.5; vec3 qm = P + R * m; if (-qm.z - lin(zuUv(qm)) > 0.0) b = m; else a = m; }
			vec3 qb = P + R * b; vec2 ub = zuUv(qb); float rest = -qb.z - lin(ub);
			if (rest < 0.25 + (b - a) * 2.0 + b * 0.03) { farbe = textureLod(tColor, ub, 0.0).rgb; vec2 e = smoothstep(vec2(0.0), vec2(0.08), ub) * (1.0 - smoothstep(vec2(0.92), vec2(1.0), ub)); treffer = e.x * e.y; break; }
			if (d > 6.0 + s * 0.4) { sAlt = s; s *= 1.13; continue; } // hinter einem schmalen Ding vorbei: weiterlaufen
		}
		sAlt = s; s = s * 1.13 + 0.03; if (s > 420.0) break;
	}
	if (treffer == 0.0 && R.z < -0.02) { // nichts getroffen: Himmel an der Stelle, auf die der Strahl zeigt
		vec2 uv = zuUv(R * 1000.0); if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 && lin(uv) > 1500.0) { vec2 e = smoothstep(vec2(0.0), vec2(0.1), uv) * (1.0 - smoothstep(vec2(0.88), vec2(1.0), uv)); farbe = textureLod(tColor, uv, 0.0).rgb; treffer = e.x * e.y; }
	}
	gl_FragColor = vec4(min(farbe, vec3(10.0)), treffer * st);
}`;
// Bloom: Helligkeitsfilter mit weichem Knie + Verkleinern (4 Proben), Vergrößern mit Zeltfilter, addiert auf die nächstgrößere Stufe
const BLOOM_HOCH = `
uniform sampler2D tColor; uniform vec2 uTexel; uniform float uSchwelle; uniform float uKnie;
varying vec2 vUv;
${HOLE}
void main() {
	vec3 c = hole(vUv + uTexel * vec2(-0.5, -0.5)) + hole(vUv + uTexel * vec2(0.5, -0.5)) + hole(vUv + uTexel * vec2(-0.5, 0.5)) + hole(vUv + uTexel * vec2(0.5, 0.5));
	c *= 0.25;
	float br = max(c.r, max(c.g, c.b));
	float soft = clamp(br - uSchwelle + uKnie, 0.0, 2.0 * uKnie); soft = soft * soft / (4.0 * uKnie + 1e-4);
	float k = max(soft, br - uSchwelle) / max(br, 1e-4);
	gl_FragColor = vec4(min(c * k, vec3(14.0)), 1.0);
}`;
const BLOOM_RUNTER = `
uniform sampler2D tColor; uniform vec2 uTexel;
varying vec2 vUv;
void main() {
	vec3 c = texture2D(tColor, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tColor, vUv + uTexel * vec2(1.0, -1.0)).rgb + texture2D(tColor, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tColor, vUv + uTexel * vec2(1.0, 1.0)).rgb;
	gl_FragColor = vec4(c * 0.25, 1.0);
}`;
const BLOOM_HINAUF = `
uniform sampler2D tColor; uniform sampler2D tNeben; uniform vec2 uTexel; uniform float uMisch;
varying vec2 vUv;
void main() {
	vec3 s = texture2D(tColor, vUv).rgb * 4.0;
	s += texture2D(tColor, vUv + uTexel * vec2(-1.0, 0.0)).rgb * 2.0 + texture2D(tColor, vUv + uTexel * vec2(1.0, 0.0)).rgb * 2.0 + texture2D(tColor, vUv + uTexel * vec2(0.0, -1.0)).rgb * 2.0 + texture2D(tColor, vUv + uTexel * vec2(0.0, 1.0)).rgb * 2.0;
	s += texture2D(tColor, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tColor, vUv + uTexel * vec2(1.0, -1.0)).rgb + texture2D(tColor, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tColor, vUv + uTexel * vec2(1.0, 1.0)).rgb;
	gl_FragColor = vec4(s / 16.0 * uMisch + texture2D(tNeben, vUv).rgb, 1.0);
}`;
// Endschritt: AO und Bloom einmischen, Belichtung + Tonwertkurve (aus dem Renderer), Farbgradierung, Vignette, Dithering
const ENDE_FRAG = `
uniform sampler2D tColor; uniform sampler2D tAO; uniform sampler2D tBloom; uniform sampler2D tSpiegel; uniform float uSpiegel; uniform float uScharf; uniform vec2 uTexel;
uniform float uAO; uniform float uBloom; uniform float uVig; uniform float uSat; uniform float uKontrast; uniform vec3 uLicht; uniform vec3 uSchatten; uniform float uGrad;
varying vec2 vUv;
${NOISE}
${HOLE}
vec3 heil(vec2 uv, vec3 c) { vec3 q = texture2D(tColor, uv).rgb; return kaputt(q) ? c : q; }
void main() {
	vec3 c = hole(vUv);
	if (uScharf > 0.0) { // Nachschärfen, begrenzt auf die Werte der Nachbarn (keine hellen Säume)
		vec3 a = heil(vUv + vec2(uTexel.x, 0.0), c), b = heil(vUv - vec2(uTexel.x, 0.0), c), d = heil(vUv + vec2(0.0, uTexel.y), c), e = heil(vUv - vec2(0.0, uTexel.y), c);
		vec3 mn = min(c, min(min(a, b), min(d, e))), mx = max(c, max(max(a, b), max(d, e)));
		c = clamp(c + (c - (a + b + d + e) * 0.25) * uScharf, mn, mx);
	}
	if (uAO > 0.0) c *= mix(1.0, texture2D(tAO, vUv).r, uAO);
	if (uSpiegel > 0.0) { vec4 sp = texture2D(tSpiegel, vUv); c = mix(c, sp.rgb, sp.a); }
	if (uBloom > 0.0) c += texture2D(tBloom, vUv).rgb * uBloom;
	gl_FragColor = vec4(c, 1.0);
	#include <tonemapping_fragment>
	vec3 g = gl_FragColor.rgb;
	float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
	vec3 gr = mix(vec3(l), g, uSat);
	gr = mix(vec3(0.18), gr, 1.0) ; // Platzhalter: Mittelgrau bleibt
	gr = pow(max(gr, vec3(0.0)), vec3(1.0 / uKontrast)); // > 1 = mehr Kontrast um den hellen Bereich, leicht dunklere Mitten
	gr *= mix(uSchatten, uLicht, smoothstep(0.015, 0.45, l));
	g = mix(g, gr, uGrad);
	vec2 q = vUv - 0.5;
	g *= 1.0 - uVig * dot(q, q) * 1.55;
	gl_FragColor = vec4(g, 1.0);
	#include <colorspace_fragment>
	gl_FragColor.rgb += (ign(gl_FragCoord.xy) - 0.5) / 255.0;
}`;

export class Nachbild {
	constructor(renderer) {
		this.renderer = renderer; this.modus = 'aus';
		this.w = 0; this.h = 0;
		this.kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
		this.quad = new THREE.Mesh(new THREE.BufferGeometry(), null); this.quad.frustumCulled = false;
		this.quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
		this.quad.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
		this.buehne = new THREE.Scene(); this.buehne.add(this.quad);
		const mat = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
		const V2 = () => ({ value: new THREE.Vector2() });
		this.tiefMat = mat(TIEF_FRAG, { tDepth: { value: null }, uNear: { value: 0.4 }, uFar: { value: 30000 } });
		this.aoMat = mat(AO_FRAG, { tLin: { value: null }, uProjXY: V2(), uTexel: V2(), uRadius: { value: 0.9 }, uStaerke: { value: 1.0 } });
		this.blurMat = mat(BLUR_FRAG, { tAO: { value: null }, tLin: { value: null }, uRicht: V2() });
		this.spiegelMat = mat(SPIEGEL_FRAG, { tColor: { value: null }, tLin: { value: null }, uProjXY: V2(), uAnsicht: { value: new THREE.Matrix4() }, uWelt: { value: new THREE.Matrix4() }, uZeit: { value: 0 }, uRegen: { value: 0 } });
		const tiefe = { tDepth: { value: null }, uNear: { value: 0.4 }, uFar: { value: 30000 }, uSchutz: { value: 1 } }; this.tiefe = tiefe; // gemeinsam für beide Leser des HDR-Bilds
		this.hochMat = mat(BLOOM_HOCH, { ...tiefe, tColor: { value: null }, uTexel: V2(), uSchwelle: { value: 3.6 }, uKnie: { value: 0.9 } });
		this.runterMat = mat(BLOOM_RUNTER, { tColor: { value: null }, uTexel: V2() });
		this.hinaufMat = mat(BLOOM_HINAUF, { tColor: { value: null }, tNeben: { value: null }, uTexel: V2(), uMisch: { value: 1 } });
		this.endeMat = mat(ENDE_FRAG, { ...tiefe,
			tColor: { value: null }, tAO: { value: null }, tBloom: { value: null }, tSpiegel: { value: null }, uSpiegel: { value: 0 }, uScharf: { value: 0 }, uTexel: V2(),
			uAO: { value: 0 }, uBloom: { value: 0 }, uVig: { value: 0.35 }, uSat: { value: 1.08 }, uKontrast: { value: 1.06 },
			uLicht: { value: new THREE.Color(1.03, 1.0, 0.95) }, uSchatten: { value: new THREE.Color(0.97, 1.0, 1.05) }, uGrad: { value: 1 },
		}, { toneMapped: true });
		// Einstellungen der Kette (optik.js setzt sie je Stufe)
		this.einst = { ao: 0.85, aoRadius: 0.9, bloom: 0.16, schwelle: 3.6, spiegel: 1, scharf: 0.55, schutz: 1 }; this.nass = null; // nass() = Nässe der Straßen (optik.js)
	}
	_ziel(w, h, opt = {}) { return new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, ...opt }); }
	_baue(w, h) {
		this._frei();
		this.w = w; this.h = h;
		const voll = this.modus === 'voll', samples = w * h > (voll ? 9e6 : 2600000) ? 2 : 4; this.gebautFuer = this.modus;
		this.szene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h), magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
		const halb = w * h > 5e6 ? 1 : 0, aw = Math.max(2, w >> halb), ah = Math.max(2, h >> halb); this.aoW = aw; this.aoH = ah; // AO und Spiegelungen in voller Auflösung, nur bei 4K in halber
		this.ao = [this._ziel(aw, ah, { type: THREE.UnsignedByteType }), this._ziel(aw, ah, { type: THREE.UnsignedByteType })];
		this.lin = this._ziel(aw, ah, { type: THREE.FloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
		if (!voll) { this.ao = this.bloomR = this.bloomH = null; this.lin = null; this.spiegel = null; return; } // Hoch braucht nur den HDR-Puffer
		this.spiegel = this._ziel(aw, ah, { type: THREE.HalfFloatType });
		this.bloomR = []; // 1/2, 1/4, 1/8, 1/16 (runter) und 1/4, 1/8, 1/16 → hinauf
		let bw = w, bh = h;
		for (let i = 0; i < 4; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); this.bloomR.push(this._ziel(bw, bh, { type: THREE.HalfFloatType })); }
		this.bloomH = [0, 1, 2].map(i => this._ziel(this.bloomR[i].width, this.bloomR[i].height, { type: THREE.HalfFloatType }));
	}
	_frei() {
		for (const t of [this.szene, this.lin, this.spiegel, ...(this.ao || []), ...(this.bloomR || []), ...(this.bloomH || [])]) t?.dispose?.();
		this.szene?.depthTexture?.dispose?.();
		this.szene = null; this.lin = this.spiegel = null; this.ao = null; this.bloomR = null; this.bloomH = null; this.w = 0;
	}
	// Alles freigeben (Modus „aus“ braucht keinen Grafikspeicher)
	frei() { this._frei(); }
	_zeichne(material, ziel) {
		this.quad.material = material;
		this.renderer.setRenderTarget(ziel);
		this.renderer.render(this.buehne, this.kam);
	}
	// Puffer, in den die Welt gezeichnet wird (null = direkt auf den Bildschirm); legt ihn bei Bedarf an. Für vorwaermen.js
	puffer() {
		if (this.modus === 'aus') return null;
		const g = this.renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(2, g.x | 0), h = Math.max(2, g.y | 0);
		if (!this.szene || this.w !== w || this.h !== h || this.gebautFuer !== this.modus) this._baue(w, h);
		return this.szene;
	}
	render(scene, camera) {
		const r = this.renderer, modus = this.modus;
		if (modus === 'aus') { r.render(scene, camera); return; }
		const g = r.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(2, g.x | 0), h = Math.max(2, g.y | 0);
		if (!this.szene || this.w !== w || this.h !== h || this.gebautFuer !== this.modus) this._baue(w, h);
		const voll = modus === 'voll', E = this.einst;
		// 1. Welt in den HDR-Puffer
		r.setRenderTarget(this.szene); r.render(scene, camera);
		const dt = this.szene.depthTexture, T = this.tiefe; T.tDepth.value = dt; T.uNear.value = camera.near; T.uFar.value = camera.far; T.uSchutz.value = E.schutz;
		// 2. AO
		if (voll && E.ao > 0) {
			const t = this.tiefMat.uniforms; t.tDepth.value = dt; t.uNear.value = camera.near; t.uFar.value = camera.far; this._zeichne(this.tiefMat, this.lin);
			const a = this.aoMat.uniforms; a.tLin.value = this.lin.texture; a.uProjXY.value.set(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5]);
			a.uTexel.value.set(1 / this.aoW, 1 / this.aoH); a.uRadius.value = E.aoRadius;
			this._zeichne(this.aoMat, this.ao[0]);
			const b = this.blurMat.uniforms; b.tLin.value = this.lin.texture;
			b.tAO.value = this.ao[0].texture; b.uRicht.value.set(1.4 / this.aoW, 0); this._zeichne(this.blurMat, this.ao[1]);
			b.tAO.value = this.ao[1].texture; b.uRicht.value.set(0, 1.4 / this.aoH); this._zeichne(this.blurMat, this.ao[0]);
		}
		// 2b. Spiegelungen (nur wo etwas nass ist oder Wasser liegt; sonst kehrt der Shader sofort zurück)
		if (voll && E.spiegel > 0) {
			const s = this.spiegelMat.uniforms; s.tColor.value = this.szene.texture; s.tLin.value = this.lin.texture; s.uProjXY.value.set(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5]);
			s.uAnsicht.value.copy(camera.matrixWorldInverse); s.uWelt.value.copy(camera.matrixWorld); s.uZeit.value = performance.now() / 1000 % 3600; s.uRegen.value = this.nass?.() || 0; this._zeichne(this.spiegelMat, this.spiegel);
		}
		// 3. Bloom
		let bloomTex = null;
		if (voll && E.bloom > 0) {
			const R = this.bloomR;
			let u = this.hochMat.uniforms; u.tColor.value = this.szene.texture; u.uTexel.value.set(1 / w, 1 / h); u.uSchwelle.value = E.schwelle; this._zeichne(this.hochMat, R[0]);
			for (let i = 1; i < 4; i++) { u = this.runterMat.uniforms; u.tColor.value = R[i - 1].texture; u.uTexel.value.set(1 / R[i - 1].width, 1 / R[i - 1].height); this._zeichne(this.runterMat, R[i]); }
			let oben = R[3];
			for (let i = 2; i >= 0; i--) {
				u = this.hinaufMat.uniforms; u.tColor.value = oben.texture; u.tNeben.value = R[i].texture; u.uTexel.value.set(1 / oben.width, 1 / oben.height); u.uMisch.value = 0.9;
				this._zeichne(this.hinaufMat, this.bloomH[i]); oben = this.bloomH[i];
			}
			bloomTex = oben.texture;
		}
		// 4. Endschritt auf den Bildschirm
		const e = this.endeMat.uniforms;
		e.tColor.value = this.szene.texture; e.tAO.value = voll ? this.ao[0].texture : null; e.tBloom.value = bloomTex;
		e.uAO.value = voll && E.ao > 0 ? 1 : 0; e.uBloom.value = bloomTex ? E.bloom : 0;
		e.tSpiegel.value = voll ? this.spiegel.texture : null; e.uSpiegel.value = voll ? E.spiegel : 0; e.uScharf.value = voll ? E.scharf : 0; e.uTexel.value.set(1 / w, 1 / h);
		this._zeichne(this.endeMat, null);
	}
}
