// Bäche und Gräben der Kacheln (31.12.2026): dunkles, klares Wasser mit weichem, feuchtem Ufer statt hellblauer Plastikbahn.
// Das Wasser der Kachelbau-Daten (Feld „wasser“ in daten/stadt/k_*.json, gezeichnet in welt_amt.js baueWege) läuft hier durch ein Band aus neun Punkten je Querschnitt:
// innen Wasser (Breite und Mitte wandern unregelmäßig), außen ein feuchter Uferstreifen, der in der Fläche ausläuft (Alpha). Der Stoff rechnet alles aus der
// Weltposition (Rauschen, kein Bild, keine Kachelung, an Kachelnähten kein Sprung): flach gesehen spiegelt es Himmel und Ufer, steil gesehen sieht man den braunen
// Grund mit Kies, die Kräuselung läuft bachab (Uhrzeit statt Zufall: alle Mitspieler sehen dasselbe), weißes Wasser nur an Stufen (Gefälle aus den Daten).
// Unter Baumkronen und am Ufer spiegelt das Wasser dunkel (Himmelssicht je Querschnitt aus den Bäumen der Kachel). Schilf und Gras am Rand: ein Gitter je Kachel.
// Einbau in welt_amt.js: siehe Bericht (BachSammler je Kachel, bachStoffe einmal). Auf Stufe minimal/niedrig einfacherer Stoff, gleiche Farbe.
import * as THREE from 'three';
import { NASS_LAGE } from './wetter.js';

const K = 250;
const klemme = (v, a, b) => Math.min(b, Math.max(a, v));
const glatt = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rr = (x, z, f) => 0.5 + 0.25 * Math.sin(x * f + z * f * 0.63) + 0.25 * Math.sin(x * f * 0.41 - z * f * 1.37 + 2.1); // sanftes Rauschen 0..1 aus der Lage
const streu = (x, z, k) => { const s = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); }; // fester Zufall aus der Lage (kein Math.random)
const ZEIT = { value: 0 }, VOLL = { value: 1 };

// ---------- Geometrie ----------
// Spalten eines Querschnitts: außen links, Ufer, Wasserrand, Wasser, Mitte, … (Abstände je Querschnitt, e = Abstand / halbe Wasserbreite)
const SP = 9;
export class BachSammler {
	constructor(welt, d, t) {
		this.w = welt; this.t = t; this.pos = []; this.nor = []; this.fl = []; this.ab = []; this.idx = []; this.n = 0; this.tuff = [];
		const B = d?.baeume || [], x0 = t.i * K, z0 = t.j * K; this.kronen = [];
		if (B.length && typeof B[0] === 'number') for (let n = 0; n < B.length; n += 5) this.kronen.push([x0 + B[n] / 10, z0 + B[n + 1] / 10, Math.max(1.2, B[n + 3] / 10), B[n + 2] / 10]);
	}
	// Anteil freier Himmel über (x, z): Baumkronen (Radius R, Höhe H) schlucken Licht, hohe mehr als niedrige
	himmel(x, z, kand) {
		let s = 1;
		for (const [kx, kz, R, H] of kand) { const dx = kx - x, dz = kz - z; if (dx * dx + dz * dz > (R + 5) * (R + 5)) continue; const c = glatt(R + 3.5, R * 0.45, Math.hypot(dx, dz)) * klemme(H / 6, 0.35, 1); s *= 1 - 0.88 * c; }
		return s;
	}
	// pkt = welt.linie(g.p, 3, g.y) nach den Höhenkorrekturen des Kachelbaus, g = Lauf aus den Daten (p, y, b)
	band(pkt, g) {
		const n = pkt.length; if (n < 2) return;
		const w = this.w, b = g.b, ab = pkt[0].y >= pkt[n - 1].y ? 1 : -1;
		// Gefälle aus den Rohhöhen der Daten (ohne die Anhebungen des Kachelbaus): m Höhenverlust je m Weg bachab, über ±5 m geglättet
		const P = g.p, Y = g.y, np = P.length / 2, LA = [0]; for (let k = 1; k < np; k++) LA.push(LA[k - 1] + Math.hypot(P[2 * k] - P[2 * k - 2], P[2 * k + 1] - P[2 * k - 1]));
		let kk = 0; const yAt = s => { s = klemme(s, 0, LA[np - 1]); while (kk > 0 && LA[kk] > s) kk--; while (kk < np - 2 && LA[kk + 1] < s) kk++; const l = (LA[kk + 1] - LA[kk]) || 1, f = klemme((s - LA[kk]) / l, 0, 1); return Y[kk] + (Y[kk + 1] - Y[kk]) * f; };
		const L = LA[np - 1], steig = pkt.map(q => { const a = Math.max(0, q.weg - 5), c = Math.min(L, q.weg + 5); return c - a > 1 ? Math.max(0, (yAt(a) - yAt(c)) * ab / (c - a)) : 0; });
		let x1 = 1e9, x2 = -1e9, z1 = 1e9, z2 = -1e9; for (const q of pkt) { x1 = Math.min(x1, q.x); x2 = Math.max(x2, q.x); z1 = Math.min(z1, q.z); z2 = Math.max(z2, q.z); }
		const kand = this.kronen.filter(k => k[0] > x1 - 16 && k[0] < x2 + 16 && k[1] > z1 - 16 && k[1] < z2 + 16);
		let vorher = -1;
		for (let i = 0; i < n; i++) {
			const q = pkt[i], px = -q.dz, pz = q.dx, hw = Math.max(0.3, b / 2 * (0.74 + 0.52 * rr(q.x, q.z, 0.55)) * (1 - 0.62 * klemme((steig[i] - 0.16) / 0.26, 0, 1))) /* steile Rinnsale am Hang sind schmal */, m = (rr(q.x + 31, q.z, 0.3) - 0.5) * b * 0.3;
			const bk = klemme(0.3 + 0.2 * b, 0.35, 1.1) * (0.7 + 0.6 * rr(q.x - 17, q.z + 9, 0.8)), st = steig[i], sky = this.himmel(q.x, q.z, kand);
			const O = [-(hw + bk), -(hw + bk * 0.45), -hw, -hw * 0.5, 0, hw * 0.5, hw, hw + bk * 0.45, hw + bk], eo = 1 + bk / hw;
			const E = [eo, 1 + bk * 0.45 / hw, 1, 0.5, 0, 0.5, 1, 1 + bk * 0.45 / hw, eo];
			const fx = ab * q.dx, fz = ab * q.dz, nx = st * fx, nz = st * fz, nl = Math.hypot(nx, 1, nz);
			const erste = this.n;
			for (let c = 0; c < SP; c++) {
				const o = m + O[c], x = q.x + px * o, z = q.z + pz * o, ufer = c < 2 || c > 6, wr = c === 2 || c === 6, gel = (ufer || wr) ? w.hoehe(x, z) : 0;
				const y = ufer ? gel + 0.02 : wr ? Math.min(q.y, gel + 0.03) : q.y; // Rand folgt dem Gelände (kein schwebendes Brett), Mitte bleibt auf der Wasserhöhe
				this.pos.push(x, y, z); if (ufer) this.nor.push(0, 1, 0); else this.nor.push(nx / nl, 1 / nl, nz / nl);
				this.fl.push(fx, fz); this.ab.push(E[c], st, sky, eo);
				this.n++;
			}
			if (vorher >= 0) for (let c = 0; c < SP - 1; c++) { const a = vorher + c, d = erste + c; this.idx.push(a, d, a + 1, a + 1, d, d + 1); }
			vorher = erste;
			// Schilf und Gras am Rand: Gräben und kleine Bäche, nicht die großen Flüsse (die hat gewaesser_harz.js)
			if (b < 4.5 && i % 1 === 0) for (const sg of [-1, 1]) {
				const sz = this.w.Q?.hz >= 0.5 ? 1 : 2.2; if (streu(q.x, q.z, 3 + sg) * sz > 0.55 * rr(q.x * 0.4, q.z * 0.4, 0.9) + 0.1 || rr(q.x + sg * 9, q.z, 0.35) < 0.4) continue;
				const o = m + sg * (hw + bk * (0.35 + 0.5 * streu(q.x, q.z, 7 + sg))), x = q.x + px * o + (streu(q.x, q.z, 11) - 0.5) * 1.2, z = q.z + pz * o + (streu(q.x, q.z, 12) - 0.5) * 1.2;
				this.tuff.push(x, w.hoehe(x, z) - 0.05, z, streu(q.x, q.z, 13), q.y > 120 ? 0.8 + 0.2 * streu(q.x, q.z, 14) : streu(q.x, q.z, 14), sky); // ab ca. 240 m ü. NHN (Harz im Winter): trockenes Stroh
			}
		}
	}
	// → Liste von Gittern (Wasserband, Schilf), leer wenn nichts gebaut wurde
	gitter(S) {
		const aus = [];
		if (this.idx.length) {
			const g = new THREE.BufferGeometry();
			g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
			g.setAttribute('uv', new THREE.Float32BufferAttribute(this.fl, 2)); g.setAttribute('aB', new THREE.Float32BufferAttribute(this.ab, 4)); g.setIndex(this.idx);
			const mat = S.bach, E = this.w, m = new THREE.Mesh(g, mat); m.name = 'bach'; m.receiveShadow = true; m.renderOrder = 2;
			m.onBeforeRender = (r, sz, k, geo, ma) => { // Uhrzeit (alle Mitspieler gleich), Alpha als Spiegelstärke nur auf Ultra (wie ilse.js), Himmelsbild nachführen
				ZEIT.value = (Date.now() % 600000) / 1000; VOLL.value = E.Q?.hz >= 0.5 ? 1 : 0; ma.blending = NASS_LAGE.alpha.value ? THREE.CustomBlending : THREE.NormalBlending;
				if (ma.envMap !== E.umgebung) { ma.envMap = E.umgebung; ma.needsUpdate = true; }
			};
			aus.push(m);
		}
		if (this.tuff.length) aus.push(schilfGitter(this.tuff, S.schilf));
		return aus;
	}
}

// ---------- Schilf und Ufergras: gekreuzte Flächen, ein Gitter je Kachel ----------
function schilfGitter(T, mat) {
	const N = T.length / 6, pos = new Float32Array(N * 8 * 3), uv = new Float32Array(N * 8 * 2), col = new Float32Array(N * 8 * 3), idx = new Uint32Array(N * 12), nor = new Float32Array(N * 8 * 3);
	for (let n = 0; n < N; n++) {
		const x = T[n * 6], y = T[n * 6 + 1], z = T[n * 6 + 2], r1 = T[n * 6 + 3], r2 = T[n * 6 + 4], sky = T[n * 6 + 5];
		const h = 0.5 + 0.7 * r1, br = 0.4 + 0.3 * r2, dr = r2 * 3.14159, ton = 0.78 + 0.35 * r1, stroh = r2 > 0.62 ? 1 : 0;
		const c = [(0.5 + 0.4 * stroh) * ton * (0.6 + 0.4 * sky), (0.52 + 0.2 * stroh) * ton * (0.6 + 0.4 * sky), (0.22 + 0.12 * stroh) * ton * (0.6 + 0.4 * sky)];
		for (let q = 0; q < 2; q++) {
			const a = dr + q * 1.5708, dx = Math.cos(a) * br, dz = Math.sin(a) * br, o = (n * 2 + q) * 4;
			const V = [[-dx, 0, -dz, 0, 0], [dx, 0, dz, 1, 0], [dx * 0.7, h, dz * 0.7, 1, 1], [-dx * 0.7, h, -dz * 0.7, 0, 1]];
			V.forEach((v, k) => { const e = o + k; pos.set([x + v[0], y + v[1], z + v[2]], e * 3); uv.set([v[3], v[4]], e * 2); col.set(c, e * 3); nor.set([0, 1, 0], e * 3); });
			idx.set([o, o + 1, o + 2, o, o + 2, o + 3], (n * 2 + q) * 6);
		}
	}
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
	const m = new THREE.Mesh(g, mat); m.name = 'bach-schilf'; m.receiveShadow = false; return m;
}
function schilfBild() { // Halme: gemalt, dünn und leicht gebogen, Alpha
	const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
	for (let i = 0; i < 80; i++) {
		const s = Math.sin(i * 91.7) * 43758.5453, r = s - Math.floor(s), px = 4 + (i * 37 % 120), h = 60 + r * 60, kr = (r - 0.5) * 30, g = 120 + Math.floor(r * 70);
		x.strokeStyle = `rgb(${g * 0.55 | 0},${g * 0.9 | 0},${g * 0.35 | 0})`; x.lineWidth = 0.9 + r * 1.1; x.lineCap = 'round'; x.beginPath(); x.moveTo(px, 128); x.quadraticCurveTo(px + kr * 0.3, 128 - h * 0.55, px + kr, 128 - h); x.stroke();
	}
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- Stoffe ----------
const NOISE = `
float bHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 bNz(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
	float a = bHash(i), b = bHash(i + vec2(1.0, 0.0)), c = bHash(i + vec2(0.0, 1.0)), d = bHash(i + vec2(1.0, 1.0));
	return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx)); }
vec3 bFeld(vec2 p) { vec3 a = bNz(p * 1.3), b = bNz(p * 3.1 + vec2(7.1, 3.3)), c = bNz(p * 7.3 + vec2(1.7, 9.2)); return vec3(a.x * 0.5 + b.x * 0.3 + c.x * 0.2, a.yz * 0.65 + b.yz * 0.93 + c.yz * 1.46); }`;

export function bachStoffe(welt) {
	const wasser = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, envMap: welt.umgebung || null, envMapIntensity: 0.6,
		polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, blending: THREE.NormalBlending,
		blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquationAlpha: THREE.ReverseSubtractEquation, blendSrcAlpha: THREE.ConstantAlphaFactor, blendDstAlpha: THREE.OneFactor, blendAlpha: 0.52 });
	// Ultra: der Alphakanal des Bildes trägt die Spiegelstärke (nachbild.js): 1 − 0,52 · Deckkraft; die Farbe wird mit der Deckkraft gemischt (weicher Rand)
	wasser.forceSinglePass = true; wasser.userData.geteilt = true; wasser.userData.keinSchnee = true; wasser.name = 'bach';
	wasser.onBeforeCompile = sh => {
		sh.uniforms.uT = ZEIT; sh.uniforms.uVoll = VOLL;
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aB; varying vec3 vWb; varying vec2 vFl; varying vec4 vBb;')
			.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWb = (modelMatrix * vec4(transformed, 1.0)).xyz; vFl = uv; vBb = aB;');
		sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWb; varying vec2 vFl; varying vec4 vBb; uniform float uT; uniform float uVoll; float bSpek = 1.0;' + NOISE)
			.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
			{
				vec2 pos = vWb.xz; vec2 fl = vFl; float fln = length(fl); fl = fln > 0.01 ? fl / fln : vec2(0.0, 1.0);
				float e = vBb.x, stg = vBb.y, sky = vBb.z, eo = vBb.w;
				float dist = length(vViewPosition), ferne = 1.0 - smoothstep(45.0, 150.0, dist);
				float sp = clamp(0.25 + 2.6 * sqrt(stg), 0.25, 3.0);
				// weicher, unregelmäßiger Rand (Rauschen aus der Weltlage: kein Streifenmuster)
				float rw = (bNz(pos * 0.9 + vec2(3.1, 1.7)).x - 0.5) * 0.34 + (bNz(pos * 2.9).x - 0.5) * 0.16;
				float eR = e + rw, wm = 1.0 - smoothstep(0.78, 1.0, eR), uf = (1.0 - smoothstep(0.92, eo + 0.05, eR)) * 0.9;
				float cov = max(wm, uf);
				// Kräuselung: zwei zeitversetzte Lagen laufen bachab, in Fließrichtung gezogen (Mittel aus Proben entlang der Strömung)
				float ph0 = fract(uT * 0.2), ph1 = fract(uT * 0.2 + 0.5), w0 = 1.0 - abs(2.0 * ph0 - 1.0), w1 = 1.0 - abs(2.0 * ph1 - 1.0);
				vec2 p0 = pos - fl * sp * 5.0 * ph0, p1 = pos - fl * sp * 5.0 * ph1 + vec2(17.3, 5.9);
				vec3 R = vec3(0.0);
				if (wm > 0.01) {
					if (uVoll > 0.5) {
						for (int k = -1; k <= 1; k++) { vec2 d = fl * float(k) * 0.42; R += (bFeld(p0 + d) * w0 + bFeld(p1 + d) * w1) * 0.3333; }
					} else R = bFeld(p0 * 1.1) * w0 + bFeld(p1 * 1.1) * w1;
				}
				float amp = (0.045 + 0.3 * clamp(stg * 6.0, 0.0, 1.0)) * ferne * (uVoll > 0.5 ? 1.0 : 0.6);
				vec3 wn = normalize(inverseTransformDirection(normal, viewMatrix));
				wn = normalize(wn + vec3(-R.y, 0.0, -R.z) * amp);
				normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
				float steil = clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
				// Grund: Kies und braune Erde, in der Mitte tiefer und dunkler, flach gesehen kaum zu sehen
				float k1 = bNz(pos * 2.3).x, k2 = bNz(pos * 6.5 + 4.0).x, kies = smoothstep(0.38, 0.72, k1 * 0.6 + k2 * 0.4);
				vec3 grund = mix(vec3(0.062, 0.050, 0.032), vec3(0.17, 0.148, 0.108), kies);
				float tiefe = smoothstep(1.0, 0.05, e) * (0.7 + 0.3 * bNz(pos * 0.35).x);
				vec3 tief = mix(vec3(0.012, 0.024, 0.02), vec3(0.02, 0.03, 0.018), bNz(pos * 0.5 + 9.0).x);
				vec3 wf = mix(grund, tief, clamp(tiefe * (1.15 - 0.6 * steil), 0.0, 1.0));
				// weißes Wasser nur an Stufen (Gefälle aus den Daten), in Fließrichtung gezogene Fäden
				float fo = smoothstep(0.05, 0.15, stg) * smoothstep(0.34, 0.72, R.x * 1.25 + (bNz(p0 * vec2(2.0) + 3.0).x - 0.5) * 0.4) * (0.55 + 0.45 * smoothstep(0.2, 1.0, eR));
				fo *= 1.0 - 0.7 * smoothstep(0.18, 0.42, stg); // steiles Rinnsal im Wald: dunkles Wasser mit einzelnen Schaumfäden, kein weißes Band (31.12.2026)
				wf = mix(wf, vec3(0.52, 0.55, 0.54), fo * 0.85);
				// feuchtes Ufer: dunkle Erde, Kiesel, nass am Wasser
				float s1 = bNz(pos * 3.7).x, s2 = bNz(pos * 9.5 + 5.0).x, stein = smoothstep(0.64, 0.74, s1 * 0.5 + s2 * 0.5);
				vec3 erde = mix(vec3(0.075, 0.058, 0.036), vec3(0.14, 0.11, 0.075), bNz(pos * 1.7).x);
				vec3 ufer = mix(erde, vec3(0.2, 0.185, 0.16) * (0.65 + 0.35 * s2), stein) * mix(0.5, 1.0, smoothstep(1.0, eo, eR));
				diffuseColor.rgb = mix(ufer, wf, wm); diffuseColor.a = cov;
				roughnessFactor = mix(0.55, mix(0.11, 0.5, fo), wm);
				// Spiegelung: unter Baumkronen und am Ufer dunkel, in der Ferne etwas gedämpft
				bSpek = (0.15 + 0.85 * wm * mix(0.12, 1.0, sky) * (1.0 - 0.55 * smoothstep(0.3, 1.0, eR)) * (1.0 - fo) * mix(0.6, 1.0, ferne)) * mix(0.35, 0.38, wm) * (1.0 - 0.75 * smoothstep(0.18, 0.42, stg));
			}`)
			.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= bSpek; reflectedLight.directSpecular *= mix(0.5, 1.0, bSpek);');
	};
	wasser.customProgramCacheKey = () => 'bach-1';
	const schilf = new THREE.MeshLambertMaterial({ map: schilfBild(), vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }); schilf.userData.geteilt = true; schilf.name = 'bachSchilf';
	return { wasser, schilf };
}

// ---------- Seen und Teiche: gemeinsamer Stoff S.wasser der Welt (seen_gross.js, Kachel-Teiche, Talsperre, Pools) ----------
// Steil von oben sieht man das dunkle Wasser (grünbraun, flecken-weise), erst flach spiegelt es (Fresnel des Standardstoffs: bei senkrechtem Blick 2 bis 4 %); die Spiegelstärke
// auf Ultra (Alphakanal, nachbild.js) und das Himmelsbild sind gedämpft, damit die Fläche flach gesehen nicht weiß ausbrennt. Kräuselung aus Rauschen in der Weltlage (keine Kachelung),
// vom Wind getrieben (Uhrzeit, für alle Mitspieler gleich). Gleiche Farbe auf minimal, nur eine Lage Kräuselung.
export function seeStoff(m) {
	m.normalMap = null; m.envMapIntensity = 0.5; m.roughness = 0.1;
	m.onBeforeCompile = sh => {
		sh.uniforms.uNassAlpha = NASS_LAGE.alpha; sh.uniforms.uT = ZEIT; sh.uniforms.uVoll = VOLL;
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWb;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWb = (modelMatrix * vec4(transformed, 1.0)).xyz;');
		sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWb; uniform float uNassAlpha; uniform float uT; uniform float uVoll; float sSpek = 1.0; float sAlpha = 1.0;' + NOISE)
			.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = 1.0 - 0.6 * uNassAlpha * sAlpha;')
			.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
			{
				vec2 pos = vWb.xz; float dist = length(vViewPosition), ferne = 1.0 - smoothstep(50.0, 240.0, dist);
				vec2 wd = vec2(0.8, 0.6); float ph0 = fract(uT * 0.1667), ph1 = fract(uT * 0.1667 + 0.5), w0 = 1.0 - abs(2.0 * ph0 - 1.0), w1 = 1.0 - abs(2.0 * ph1 - 1.0);
				vec3 R = bFeld(pos * 0.5 - wd * 0.3 * 6.0 * ph0) * w0 + bFeld(pos * 0.5 - wd * 0.3 * 6.0 * ph1 + vec2(13.1, 4.7)) * w1;
				if (uVoll > 0.5) R += bFeld(pos * 1.7 + wd * uT * 0.0) * 0.35;
				vec3 wn = normalize(inverseTransformDirection(normal, viewMatrix));
				wn = normalize(wn + vec3(-R.y, 0.0, -R.z) * 0.05 * ferne);
				normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
				// Grundton: dunkles Grün, stellenweise braun (Algen, Tiefe) in großen weichen Flecken
				float f1 = bNz(pos * 0.011 + 3.0).x, f2 = bNz(pos * 0.0043 + 17.0).x;
				vec3 ton = mix(vec3(0.02, 0.046, 0.036), vec3(0.03, 0.046, 0.02), smoothstep(0.35, 0.7, f1));
				diffuseColor.rgb = mix(ton, vec3(0.036, 0.03, 0.018), smoothstep(0.55, 0.8, f2) * 0.7);
				roughnessFactor = 0.1;
				float flach = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.0); // 0 = senkrecht von oben
				sSpek = 0.55 * mix(0.04, 1.0, flach); sAlpha = mix(0.05, 1.0, flach);
			}`)
			.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= sSpek * vec3(0.9, 0.96, 0.92); reflectedLight.directSpecular *= 0.7;');
	};
	m.customProgramCacheKey = () => 'wasser-tief'; // schnee.js kennt diesen Schlüssel: Wasser bekommt keinen Schnee
}
