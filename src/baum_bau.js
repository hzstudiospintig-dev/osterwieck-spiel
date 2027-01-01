// Bäume (26.12.2026, Etappe 1 „Osterwieck so gut wie möglich“): eigene, im Browser gerechnete Laub- und Nadelbäume statt der groben Fertigmodelle.
// Aufbau: Stamm und Äste als verjüngte Rohre, die Krone aus vielen Zweigbildern (Blattkarten) in lockeren Klumpen. Die Normalen zeigen von der Kronenmitte
// weg (weiches Licht wie bei echten Kronen), innen und unten sind die Blätter dunkler. Alles in Einheitshöhe 1, Maße kommen aus den Höhendaten.
// Zweigbilder werden gemalt; ihre Verkleinerungsstufen behalten die Deckung, damit Bäume in der Ferne nicht durchsichtig werden.
// fein: 1 = Hoch/Ultra, 0 = Mittel und darunter (weniger, größere Blattkarten). Die flachen Baumbilder der Ferne zeichnet welt_amt.js daraus.
import * as THREE from 'three';
import { SCHNEE_GLSL } from './schnee.js';       // nur lesen: Höhenschnee-Formel (Laubfall folgt der Schneelage)
import { SCHNEE_HOEHE, WINTER } from './wetter.js';

// Laubfall im Winter (31.12.2026): Wo Höhenschnee liegt (schneeHoehe 0…1 am Baumfuß), verlieren Laubbäume und Laubbüsche ihr Laub: erst bräunlich, dann Stück für Stück weg.
// Unter der Schneegrenze und außerhalb der Winterzeit (SCHNEE_HOEHE.shift schiebt die Grenze hoch) bleibt alles grün, Flachland unverändert. Äste und Stamm bleiben.
export const LAUBFALL_KOPF = SCHNEE_GLSL + '\nvarying float vLoss;\nvarying float vBraun;\nvarying vec3 vLP;\n';
// Vertex: nach begin_vertex. flag = GLSL-Ausdruck (float 0/1), ob diese Instanz Laub trägt
export const laubfallVS = flag => `{ vec3 lfo = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float sHh = winterwald(lfo.xz, lfo.y + ${WINTER.h0}) * (${flag}); vLoss = smoothstep(0.1, 0.6, sHh); vBraun = smoothstep(0.0, 0.22, sHh) * (1.0 - 0.4 * vLoss); vLP = position * 22.0 + lfo * 3.0; }`;
export const LAUBFALL_FS = `if (vLoss > 0.0) { float lfH = fract(sin(dot(floor(vLP), vec3(12.9898, 78.233, 37.719))) * 43758.5453); if (lfH < vLoss) discard; }
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.2, 0.08) * (0.6 + 1.4 * dot(diffuseColor.rgb, vec3(0.33))), vBraun * 0.75);`;
// Fertige Einhängung für Blatt-Material (Instanzen): Shader-Objekt ändern
export function laubfall(sh, flag = '1.0') {
	sh.uniforms.uSchneeShift = SCHNEE_HOEHE.shift;
	sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + LAUBFALL_KOPF).replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n' + laubfallVS(flag) + '\n#else\nvLoss = 0.0; vBraun = 0.0; vLP = vec3(0.0);\n#endif');
	sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLoss;\nvarying float vBraun;\nvarying vec3 vLP;').replace('#include <alphatest_fragment>', LAUBFALL_FS + '\n#include <alphatest_fragment>');
}


function zz(saat) { let s = saat >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const V = (x, y, z) => new THREE.Vector3(x, y, z), OBEN = V(0, 1, 0);

// ---------- Bilder ----------
// Leinwand → Textur mit eigenen Verkleinerungsstufen (Farbe unter durchsichtigen Stellen aufgefüllt, Deckung je Stufe gehalten)
function alphaTextur(c, grund) {
	const w = c.width, d = c.getContext('2d').getImageData(0, 0, w, w).data;
	let a = new Float32Array(w * w * 4);
	for (let i = 0; i < d.length; i += 4) { const al = d[i + 3] / 255; for (let k = 0; k < 3; k++) a[i + k] = al > 0.02 ? d[i + k] : grund[k]; a[i + 3] = al; }
	{ // Leinwand steht kopf (Zeile 0 oben): für die Textur wenden
		const b = new Float32Array(a.length), z = w * 4; for (let y = 0; y < w; y++) b.set(a.subarray(y * z, y * z + z), (w - 1 - y) * z); a = b;
	}
	const deckung = (f, m) => { let n = 0; for (let i = 3; i < f.length; i += 4) if (f[i] * m > 0.5) n++; return n / (f.length / 4); };
	const ziel = deckung(a, 1), stufen = []; let g = w, f = a;
	for (;;) {
		let m = 1; if (g < w) { let lo = 0.5, hi = 6; for (let k = 0; k < 9; k++) { m = (lo + hi) / 2; if (deckung(f, m) < ziel) lo = m; else hi = m; } }
		const u = new Uint8Array(f.length); for (let i = 0; i < f.length; i += 4) { u[i] = f[i]; u[i + 1] = f[i + 1]; u[i + 2] = f[i + 2]; u[i + 3] = Math.min(255, f[i + 3] * m * 255); }
		stufen.push({ data: u, width: g, height: g });
		if (g === 1) break;
		const h = g >> 1, n = new Float32Array(h * h * 4);
		for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) {
			const o = (y * h + x) * 4; let s = 0; const e = [0, 0, 0];
			for (const p of [(2 * y * g + 2 * x) * 4, (2 * y * g + 2 * x + 1) * 4, ((2 * y + 1) * g + 2 * x) * 4, ((2 * y + 1) * g + 2 * x + 1) * 4]) { const al = f[p + 3] + 0.001; s += al; for (let k = 0; k < 3; k++) e[k] += f[p + k] * al; }
			for (let k = 0; k < 3; k++) n[o + k] = e[k] / s; n[o + 3] = s / 4;
		}
		f = n; g = h;
	}
	const t = new THREE.DataTexture(stufen[0].data, w, w); t.mipmaps = stufen; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
	t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.geteilt = true; t.needsUpdate = true; return t;
}
const leinwand = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
// Zweig mit Blättern: grund = mittlere Farbe, form: breit/lang, zahl
function zweigBild(saat, grund, { zahl = 95, lang = 46, breit = 0.52, haengt = 0, spitz = 1 } = {}) {
	const W = 512, [c, x] = leinwand(W), r = zz(saat);
	const zweig = (ax, ay, w, l, st, tiefe) => {
		let px = ax, py = ay; const P = [[px, py, w]];
		for (let i = 0; i < 7; i++) { w += (r() - 0.5) * 0.34; px += Math.cos(w) * l / 7; py += Math.sin(w) * l / 7; P.push([px, py, w]); }
		x.strokeStyle = 'rgb(84,66,46)'; x.lineWidth = st; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke();
		if (tiefe < 2) for (let i = 1; i < 7; i++) for (const s of [-1, 1]) if (r() < 0.8) zweig(P[i][0], P[i][1], P[i][2] + s * (0.6 + r() * 0.5), l * (0.5 - i * 0.03), st * 0.55, tiefe + 1);
		return P;
	};
	x.lineCap = 'round'; zweig(W / 2, W - 6, -Math.PI / 2, W * 0.66, 5, 0);
	const blatt = (bx, by, w, l, hell) => {
		x.save(); x.translate(bx, by); x.rotate(w); const b = l * breit;
		const f = k => `rgb(${grund.map((g, i) => Math.max(0, Math.min(255, g * k + (i === 0 ? (hell - 1) * 26 : 0))) | 0)})`;
		const g = x.createLinearGradient(0, -b / 2, 0, b / 2); g.addColorStop(0, f(hell * 1.12)); g.addColorStop(0.48, f(hell)); g.addColorStop(0.52, f(hell * 0.86)); g.addColorStop(1, f(hell * 0.76));
		x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * 0.18, -b * 0.75, l * 0.62, -b * 0.62, l, 0); x.bezierCurveTo(l * (0.62 - 0.05 * spitz), b * 0.62, l * 0.18, b * 0.75, 0, 0); x.fill();
		x.strokeStyle = f(hell * 1.28); x.lineWidth = 1.3; x.beginPath(); x.moveTo(0, 0); x.lineTo(l * 0.92, 0); x.stroke(); x.restore();
	};
	for (let i = 0; i < zahl; i++) { // außen dichter; hintere Blätter zuerst (dunkler), vordere heller
		const v = i / zahl, a = r() * 6.283, d = Math.sqrt(r()) * W * 0.4, bx = W / 2 + Math.cos(a) * d * 0.98, by = W * 0.47 + Math.sin(a) * d;
		const w = haengt ? Math.PI / 2 + (r() - 0.5) * 1.1 : a + (r() - 0.5) * 1.5, l = lang * (0.75 + r() * 0.5);
		blatt(Math.max(l * 0.4, Math.min(W - l * 0.4, bx)) - Math.cos(w) * l * 0.4, by - Math.sin(w) * l * 0.4, w, l, 0.7 + v * 0.38 + r() * 0.12);
	}
	return alphaTextur(c, grund);
}
// Laub für die Büsche in der Nähe (welt_amt.js): fast farblos hell, die Busch-Farbe der Instanz tönt es
export const buschLaubBild = () => zweigBild(4711, [172, 186, 146], { zahl: 130, lang: 40, breit: 0.6 });
// Nadelzweig (Fichte): Ast läuft von unten nach oben, Seitenzweige mit Nadeln
function nadelBild(saat, grund, dicht = 1) {
	const W = 512, [c, x] = leinwand(W), r = zz(saat);
	const nadeln = (ax, ay, bx, by, l) => {
		const n = Math.hypot(bx - ax, by - ay) / 2.6 * dicht, w = Math.atan2(by - ay, bx - ax);
		for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
			const f = i / n, px = ax + (bx - ax) * f, py = ay + (by - ay) * f, a = w + s * (0.55 + r() * 0.5), k = 0.68 + r() * 0.55, L = l * (0.7 + r() * 0.5) * (1 - f * 0.35);
			x.strokeStyle = `rgb(${grund.map(g => Math.min(255, g * k) | 0)})`; x.lineWidth = 2.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke();
		}
	};
	x.lineCap = 'round'; x.strokeStyle = 'rgb(80,60,42)'; x.lineWidth = 7; x.beginPath(); x.moveTo(W / 2, W); x.lineTo(W / 2, 30); x.stroke();
	for (let i = 0; i < 15; i++) for (const s of [-1, 1]) {
		const y = W - 26 - i * 31 + r() * 12, L = (W * 0.46) * (1 - i / 18) * (0.8 + r() * 0.25), w = 0.62 + r() * 0.15, ex = W / 2 + s * Math.cos(w) * L, ey = y - Math.sin(w) * L;
		x.strokeStyle = 'rgb(86,66,46)'; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2, y); x.lineTo(ex, ey); x.stroke(); nadeln(W / 2, y, ex, ey, 21);
	}
	nadeln(W / 2, W - 20, W / 2, 10, 22);
	return alphaTextur(c, grund);
}
function rindenBild(saat, grund, birke) {
	const W = 128, H = 256, [c, x] = leinwand(W, H), r = zz(saat);
	x.fillStyle = `rgb(${grund})`; x.fillRect(0, 0, W, H);
	if (birke) for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(35,32,30,${0.3 + r() * 0.6})`; const b = 4 + r() * (r() < 0.15 ? 50 : 18), px = r() * W, py = r() * H; for (const d of [0, -W]) x.fillRect(px + d, py, b, 1 + r() * 3.5); }
	else for (let i = 0; i < 260; i++) {
		const px = r() * W, py = r() * H, l = 18 + r() * 60, k = r();
		x.strokeStyle = k < 0.55 ? `rgba(22,15,10,${0.2 + r() * 0.4})` : `rgba(210,190,160,${0.06 + r() * 0.16})`; x.lineWidth = 1 + r() * 3;
		for (const dx of [0, -W, W]) for (const dy of [0, -H]) { x.beginPath(); x.moveTo(px + dx, py + dy); x.quadraticCurveTo(px + dx + (r() - 0.5) * 8, py + dy + l / 2, px + dx + (r() - 0.5) * 6, py + dy + l); x.stroke(); }
	}
	const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.geteilt = true; return t;
}

// ---------- Formen ----------
class Netz {
	constructor() { this.p = []; this.n = []; this.u = []; this.f = []; this.i = []; }
	rohr(A, B, ra, rb, seiten, v0 = 0, hell = 1) { // verjüngtes Rohr von A nach B
		const R = B.clone().sub(A), l = R.length() || 1e-6; R.divideScalar(l);
		const S = V(1, 0, 0).cross(R); if (S.lengthSq() < 0.01) S.set(0, 0, 1).cross(R); S.normalize(); const T = R.clone().cross(S), b = this.p.length / 3;
		for (const [P, rad, v] of [[A, ra, v0], [B, rb, v0 + l * 5]]) for (let k = 0; k <= seiten; k++) {
			const w = k / seiten * 6.2832, N = S.clone().multiplyScalar(Math.cos(w)).addScaledVector(T, Math.sin(w));
			this.p.push(P.x + N.x * rad, P.y + N.y * rad, P.z + N.z * rad); this.n.push(N.x, N.y, N.z); this.u.push(k / seiten * 2, v); this.f.push(hell, hell, hell);
		}
		for (let k = 0; k < seiten; k++) { const a = b + k, c = a + seiten + 1; this.i.push(a, a + 1, c, a + 1, c + 1, c); }
		return v0 + l * 5;
	}
	// Durchgehendes Rohr über mehrere Stützpunkte: gemeinsame Ringe quer zur mittleren Richtung. Einzeln gestoßene Rohre klafften an den Knicken (helle Ringe am Stamm).
	schlauch(P, R, seiten, hell = 1) {
		const n = P.length, D = []; for (let i = 0; i < n - 1; i++) D.push(P[i + 1].clone().sub(P[i]).normalize());
		const S = V(1, 0, 0).cross(D[0]); if (S.lengthSq() < 0.01) S.set(0, 0, 1).cross(D[0]); S.normalize(); let v = 0; const b = this.p.length / 3;
		for (let i = 0; i < n; i++) {
			const t = i === 0 ? D[0].clone() : i === n - 1 ? D[n - 2].clone() : D[i - 1].clone().add(D[i]).normalize();
			S.addScaledVector(t, -S.dot(t)).normalize(); const T = t.clone().cross(S); if (i) v += P[i].distanceTo(P[i - 1]) * 5;
			for (let k = 0; k <= seiten; k++) { const w = k / seiten * 6.2832, c = Math.cos(w), s = Math.sin(w), x = S.x * c + T.x * s, y = S.y * c + T.y * s, z = S.z * c + T.z * s; this.p.push(P[i].x + x * R[i], P[i].y + y * R[i], P[i].z + z * R[i]); this.n.push(x, y, z); this.u.push(k / seiten * 2, v); this.f.push(hell, hell, hell); }
		}
		for (let i = 0; i < n - 1; i++) for (let k = 0; k < seiten; k++) { const a = b + i * (seiten + 1) + k, c = a + seiten + 1; this.i.push(a, a + 1, c, a + 1, c + 1, c); }
	}
	karte(P, U, R, b, h, N, hell) { // Blattkarte: P = Fuß (Mitte unten), U = Richtung hoch, R = Richtung seitlich
		const o = this.p.length / 3;
		for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { this.p.push(P.x + R.x * s * b / 2 + U.x * t * h, P.y + R.y * s * b / 2 + U.y * t * h, P.z + R.z * s * b / 2 + U.z * t * h); this.n.push(N.x, N.y, N.z); this.u.push((s + 1) / 2, t); this.f.push(hell, hell, hell); }
		this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
	}
	geo() {
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.f, 3)); g.setIndex(this.i); return g;
	}
}
// Ast als leicht gebogene Kette (Stützpunkte und Radien)
function astPunkte(A, B, ra, rb, r, teile, bogen = 0.12) {
	const P = [A.clone()], R = [ra], L = A.distanceTo(B);
	for (let k = 1; k <= teile; k++) {
		const f = k / teile, Q = A.clone().lerp(B, f); if (k < teile) { Q.x += (r() - 0.5) * L * bogen; Q.z += (r() - 0.5) * L * bogen; Q.y += Math.sin(f * Math.PI) * L * bogen * 0.8; }
		P.push(Q); R.push(ra + (rb - ra) * f);
	}
	return [P, R];
}
function ast(H, A, B, ra, rb, r, teile, seiten, bogen = 0.12) { H.schlauch(...astPunkte(A, B, ra, rb, r, teile, bogen), seiten); }
// Laubbaum. o: kahl = Stammanteil ohne Krone, rx = Kronenradius, klumpen, karten je Klumpen, kr = Klumpenradius, form(y 0..1) = Breite je Höhe, haengt
function laubbaum(o, fein) {
	const r = zz(o.saat), H = new Netz(), B = new Netz(), kh = 1 - o.kahl, mitte = V(0, o.kahl + kh * 0.45, 0), st = o.stamm;
	const spitze = V((r() - 0.5) * 0.05, o.kahl + kh * 0.62, (r() - 0.5) * 0.05), knie = V((r() - 0.5) * 0.03, o.kahl, (r() - 0.5) * 0.03);
	{ // Stamm in einem Stück: Wurzelanlauf, Schaft, Leitast in der Krone
		const [P1, R1] = astPunkte(V(0, 0.03, 0), knie, st * 1.08, st * 0.86, r, 4, 0.05), [P2, R2] = astPunkte(knie, spitze, st * 0.86, st * 0.2, r, 4, 0.1);
		H.schlauch([V(0, -0.02, 0), V(0, 0.006, 0), ...P1, ...P2.slice(1)], [st * 1.9, st * 1.34, ...R1, ...R2.slice(1)], 9);
	}
	const K = []; // Klumpen gleichmäßig über die Kronenhülle (goldener Winkel), dazu ein paar innen
	for (let i = 0; i < o.klumpen; i++) {
		const f = (i + 0.5) / o.klumpen, y = f, w = i * 2.39996 + r() * 0.7, innen = i % 5 === 4 ? 0.35 : 0.72 + r() * 0.2, b = o.rx * o.form(y) * innen, kr = o.kr * (0.8 + r() * 0.45) * (0.65 + 0.35 * o.form(y));
		K.push({ m: V(Math.cos(w) * b, o.kahl + kh * (0.07 + y * 0.86) - (o.haengt || 0) * innen * 0.05, Math.sin(w) * b), r: kr });
	}
	for (const k of K) { // Ast vom Stamm in den Klumpen
		const y0 = Math.min(o.kahl + kh * 0.6, Math.max(o.kahl * 0.92, k.m.y - Math.hypot(k.m.x, k.m.z) * 0.75 - 0.02)), f = Math.max(0, (y0 - o.kahl) / (kh * 0.62)), A = y0 < o.kahl ? knie.clone().setY(y0) : knie.clone().lerp(spitze, f);
		ast(H, A, k.m, st * (0.42 - 0.2 * f), st * 0.07, r, fein ? 3 : 2, fein ? 5 : 4);
		if (fein) for (let q = 0; q < 3; q++) { const w = r() * 6.283; ast(H, k.m.clone().lerp(A, 0.25 + r() * 0.2), k.m.clone().add(V(Math.cos(w), r() * 0.9 - 0.2, Math.sin(w)).multiplyScalar(k.r * 0.8)), st * 0.12, st * 0.03, r, 1, 3); }
	}
	const karten = Math.round(o.karten * (fein ? 1 : 0.42)), gr = o.karte * (fein ? 1 : 1.5);
	for (const k of K) for (let i = 0; i < karten; i++) {
		const y = 1 - 2 * (i + 0.5) / karten, w = i * 2.39996 + r() * 0.8, q = Math.sqrt(1 - y * y), D = V(Math.cos(w) * q, y, Math.sin(w) * q), rad = k.r * (0.42 + 0.58 * Math.sqrt(r()));
		const P = V(k.m.x + D.x * rad, k.m.y + D.y * rad * 0.82, k.m.z + D.z * rad);
		// Zweig wächst nach außen und oben (Birke, Weide: hängt)
		const U = V(D.x + (r() - 0.5) * 0.9, (o.haengt ? -0.9 : 0.35) + D.y * 0.6 + (r() - 0.5) * 0.7, D.z + (r() - 0.5) * 0.9).normalize(), R = V(r() - 0.5, r() - 0.5, r() - 0.5).cross(U).normalize(), g = gr * (0.75 + r() * 0.55);
		const N = P.clone().sub(mitte); N.x /= o.rx; N.z /= o.rx; N.y /= kh * 0.5; const aussen = Math.min(1, N.length()); N.normalize().multiplyScalar(0.75).addScaledVector(D, 0.45); N.y += 0.18; N.normalize();
		const unten = Math.min(1, Math.max(0, (P.y - o.kahl) / kh)), hell = (0.42 + 0.58 * Math.pow(aussen, 1.5)) * (0.78 + 0.3 * unten) * (0.62 + 0.38 * (rad / k.r)) * (0.9 + r() * 0.2) * (0.86 + 0.14 * D.y);
		P.addScaledVector(U, -g * 0.42); B.karte(P, U, R, g, g, N, hell);
	}
	return [H.geo(), B.geo()];
}
// Fichte/Tanne: Quirle aus Astkarten; Kiefer: siehe laubbaum mit Nadelbild
function fichte(o, fein) {
	const r = zz(o.saat), H = new Netz(), B = new Netz(), n = fein ? o.lagen : Math.round(o.lagen * 0.6);
	H.rohr(V(0, -0.02, 0), V(0, 0.5, 0), o.stamm, o.stamm * 0.55, 8); H.rohr(V(0, 0.5, 0), V(0, o.tot === 0 ? 0.93 : 0.97, 0), o.stamm * 0.55, o.tot === 0 ? o.stamm * 0.28 : 0.002, 6, 2.5);
	if (o.tot !== undefined) { // tot: waagerechte bis hängende Stummel statt Nadelzweigen
		for (let i = 0; i < n; i++) {
			const f = i / (n - 1), y = o.kahl + (0.92 - o.kahl) * f, zahl = 3 + Math.floor(r() * 3), ver = r() * 6.283;
			for (let k = 0; k < zahl; k++) {
				const w = ver + k / zahl * 6.283 + (r() - 0.5) * 0.7, l = (o.rx * (1 - f * 0.75) + 0.015) * (0.3 + r() * 0.8), P = V(0, y + (r() - 0.5) * 0.03, 0), U = V(Math.cos(w), -0.35 + f * 0.5 + (r() - 0.5) * 0.25, Math.sin(w)).normalize();
				H.rohr(P, P.clone().addScaledVector(U, l), 0.0032 * (1 - f * 0.5), 0.0008, 3);
				if (r() < o.tot) B.karte(P.clone().addScaledVector(U, l * 0.2), U, V(-Math.sin(w), 0.2, Math.cos(w)).normalize(), l * 0.7, l * 1.05, V(Math.cos(w), 0.55, Math.sin(w)).normalize(), 0.8 + r() * 0.3);
			}
		}
		if (!o.tot) B.karte(V(0, 0.5, 0), OBEN, V(1, 0, 0), 0.001, 0.001, V(0, 1, 0), 1); // ohne Reisig: ein unsichtbar kleines Blatt, damit jede Art zwei Teile hat
		return [H.geo(), B.geo()];
	}
	for (let i = 0; i < n; i++) {
		const f = i / (n - 1), y = o.kahl + (0.965 - o.kahl) * Math.pow(f, 0.9), L = o.rx * (1 - Math.pow(f, 1.15)) * (0.86 + r() * 0.22) + 0.02, zahl = Math.max(4, Math.round((fein ? 9 : 7) * (1 - f * 0.45))), ver = r() * 6.283;
		for (let k = 0; k < zahl; k++) {
			const w = ver + k / zahl * 6.283 + (r() - 0.5) * 0.3, l = L * (0.8 + r() * 0.32), fall = -0.32 + f * 0.75 + (r() - 0.5) * 0.18, U = V(Math.cos(w), fall, Math.sin(w)).normalize(), P = V(0, y + (r() - 0.5) * 0.02, 0);
			const quer = V(-Math.sin(w), 0, Math.cos(w)), N0 = V(Math.cos(w), 0.55, Math.sin(w)).normalize(), b = l * 0.8;
			for (const kipp of fein ? [0.35, -0.35] : [0.15]) { const R = quer.clone().multiplyScalar(Math.cos(kipp)).addScaledVector(OBEN, Math.sin(kipp)); B.karte(P, U, R.normalize(), b, l, N0, (0.6 + 0.4 * f) * (0.85 + r() * 0.25)); }
		}
	}
	for (let k = 0; k < 3; k++) { const w = k * 2.1; B.karte(V(0, 0.9, 0), OBEN, V(Math.cos(w), 0, Math.sin(w)), 0.05, 0.1, V(0, 1, 0), 1); }
	return [H.geo(), B.geo()];
}

const rund = y => Math.sqrt(Math.max(0, 1 - Math.pow((y - 0.42) / 0.62, 2)));
const ARTEN = [
	{ art: 'laub', saat: 11, kahl: 0.2, rx: 0.37, klumpen: 26, karten: 44, kr: 0.15, karte: 0.115, stamm: 0.026, form: rund },                                             // Linde
	{ art: 'laub', saat: 23, kahl: 0.24, rx: 0.42, klumpen: 24, karten: 46, kr: 0.17, karte: 0.125, stamm: 0.03, form: y => rund(y) * (1.05 - 0.2 * y) },                  // Ahorn
	{ art: 'laub', saat: 37, kahl: 0.22, rx: 0.52, klumpen: 30, karten: 42, kr: 0.17, karte: 0.12, stamm: 0.036, form: y => Math.min(1, rund(y) * 1.12) },                   // Eiche
	{ art: 'laub', saat: 41, kahl: 0.17, rx: 0.45, klumpen: 26, karten: 44, kr: 0.165, karte: 0.13, stamm: 0.032, form: y => rund(y) },                                      // Kastanie
	{ art: 'laub', saat: 59, kahl: 0.28, rx: 0.4, klumpen: 20, karten: 40, kr: 0.16, karte: 0.13, stamm: 0.028, form: y => rund(Math.min(1, y * 0.9 + 0.05)) },              // Esche, Obstbaum
	{ art: 'birke', saat: 67, kahl: 0.25, rx: 0.27, klumpen: 24, karten: 40, kr: 0.115, karte: 0.105, stamm: 0.016, form: y => Math.sqrt(Math.max(0, 1 - y)) * 0.75 + 0.3, haengt: 1 },
	{ art: 'nadel', saat: 71, kahl: 0.06, rx: 0.24, lagen: 25, stamm: 0.018 },
	{ art: 'nadel', saat: 83, kahl: 0.09, rx: 0.29, lagen: 22, stamm: 0.02 },
	{ art: 'tot', saat: 103, kahl: 0.1, rx: 0.13, lagen: 17, stamm: 0.017, tot: 0.45 },   // abgestorbene Fichten im Harz (Borkenkäfer), 30.12.2026: grau, Aststummel, Reste vom Reisig
	{ art: 'tot', saat: 109, kahl: 0.16, rx: 0.1, lagen: 14, stamm: 0.02, tot: 0 },       // älter: nur noch Stamm und Stummel, Spitze gebrochen
	{ art: 'nadel', saat: 97, kahl: 0.46, rx: 0.3, klumpen: 15, karten: 40, kr: 0.135, karte: 0.11, stamm: 0.021, form: y => rund(y) * 0.95 + 0.05, kiefer: true },
];
let bilder = null;
// → Liste wie aus dem alten Modell: [{ art, breite, teile: [{ geo, mat, blatt }] }]
export function baueBaumArten(fein, zeit) {
	const LAUB = [156, 192, 112], BIRKE = [150, 184, 112], NADEL = [123, 148, 89];
	bilder ||= { laub: [zweigBild(5, LAUB), zweigBild(8, LAUB, { zahl: 70, lang: 60, breit: 0.7 })], birke: zweigBild(9, BIRKE, { zahl: 130, lang: 30, breit: 0.62, haengt: 1 }), nadel: nadelBild(3, NADEL), kiefer: nadelBild(6, [128, 146, 98], 0.8), duerr: nadelBild(12, [134, 120, 108], 0.45), rinde: rindenBild(2, [104, 88, 70]), kiefernrinde: rindenBild(4, [142, 98, 66]), birkenrinde: rindenBild(7, [214, 210, 200], true), totrinde: rindenBild(14, [176, 166, 150]) };
	const M = (map, blatt, laub) => { const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: blatt ? 0.5 : 0, side: blatt ? THREE.DoubleSide : THREE.FrontSide }); m.userData.wind = blatt; m.userData.zeit = zeit; m.userData.laub = !!laub; return m; };
	return ARTEN.map((o, n) => {
		const [h, b] = o.lagen ? fichte(o, fein) : laubbaum(o, fein);
		const blattBild = o.tot !== undefined ? bilder.duerr : o.kiefer ? bilder.kiefer : o.lagen ? bilder.nadel : o.art === 'birke' ? bilder.birke : bilder.laub[n % 2], rinde = o.kiefer ? bilder.kiefernrinde : o.art === 'birke' ? bilder.birkenrinde : o.tot !== undefined ? bilder.totrinde : bilder.rinde; // tote Fichten: silbergrau, entrindet (Fotos Ilsetal)
		return { art: o.art, kiefer: !!o.kiefer, laub: o.art === 'laub' || o.art === 'birke', breite: o.rx + (o.kr || 0) * 0.35, teile: [{ geo: h, mat: M(rinde, false) }, { geo: b, blatt: true, mat: M(blattBild, true, o.art === 'laub' || o.art === 'birke') }] };
	});
}
// Blatt-Material: beide Seiten gleich beleuchten (Normale nicht umklappen), Gegenlicht scheint durch, Wind bewegt die Zweige
export function blattShader(sh, zeit) {
	sh.uniforms.uZeit = zeit;
	sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uZeit;')
		.replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n{ vec3 fo = instanceMatrix[3].xyz; float ph = fo.x * 0.35 + fo.z * 0.27, st = position.y * position.y; transformed.x += st * 0.006 * sin(uZeit * 0.9 + ph) + 0.0022 * sin(uZeit * 3.1 + position.y * 31.0 + position.z * 23.0 + ph); transformed.z += st * 0.005 * cos(uZeit * 0.7 + ph) + 0.0022 * cos(uZeit * 2.7 + position.x * 29.0 + ph); }\n#endif`);
	sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;')
		.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
	#if NUM_DIR_LIGHTS > 0
	{ vec3 ls = directionalLights[0].direction; float durch = pow(max(dot(normalize(vViewPosition), -ls), 0.0), 3.0) * 0.55 + max(-dot(normal, ls), 0.0) * 0.16; reflectedLight.directDiffuse += directionalLights[0].color * durch * diffuseColor.rgb * vec3(1.05, 1.1, 0.55) * 0.3183; }
	#endif`);
}
