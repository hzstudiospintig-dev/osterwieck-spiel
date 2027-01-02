// Rauch (02.01.2027, Wunsch: „rauch animation verbessern“): Ausatmen aus dem Mund, das sich ausbreitet und verweht, und der feine Faden an der Glut.
// Beides rechnet jeder Rechner selbst aus dem, was ohnehin übers Netz kommt (wer hält, wer zieht) – sichtbar also auch bei Mitspielern.
// Ballen = weiche, zur Kamera gedrehte Flecken in EINEM Zeichenaufruf, deren Rand und Löcher aus einer Rauschkarte kommen (mit dem Alter zerfasern sie).
// Im Fahrzeug leben die Teilchen in dessen Raum (raum), sonst bliebe der Rauch beim Fahren hinter dem Auto zurück.
import * as THREE from 'three';
import { stufeStandard } from './figur.js';

const klemme = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, weich = (a, b, v) => { const t = klemme((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, oV = new THREE.Vector3(), dV = new THREE.Vector3(), sV = new THREE.Vector3(), tV = new THREE.Vector3(), kV = new THREE.Vector3(), mI = new THREE.Matrix4();

// gemeinsames Licht aller Schwaden (bauset.js setzt es jedes Bild aus Himmel und Sonne: nachts grau, nicht leuchtend)
export const rauchLicht = { value: new THREE.Color(0.77, 0.78, 0.785) };
export function setzeRauchLicht(himmel, sonne) {
	const c = rauchLicht.value.setRGB(0, 0, 0), h = himmel.intensity * 0.2, s = sonne.visible === false ? 0 : sonne.intensity * 0.11;
	c.r = himmel.color.r * h + sonne.color.r * s; c.g = himmel.color.g * h + sonne.color.g * s; c.b = himmel.color.b * h + sonne.color.b * s;
	const l = Math.max(c.r, c.g, c.b); if (l > 0.76) c.multiplyScalar(0.76 / l); else if (l < 0.09) c.setRGB(0.085, 0.088, 0.095);
}

// Rauschkarte 128², kachelbar: R und G = zwei verschiedene, mehrstufige Rauschen
let KARTE = null;
function rauschKarte() {
	if (KARTE) return KARTE;
	const N = 128, d = new Uint8Array(N * N * 4); let saat = 4711; const r = () => { saat = (saat * 16807) % 2147483647; return saat / 2147483647; };
	for (const kanal of [0, 1]) {
		const f = new Float32Array(N * N); let sum = 0;
		for (const [n, w] of [[4, 1], [8, 0.55], [16, 0.3], [32, 0.16]]) {
			const g = Float32Array.from({ length: n * n }, r); sum += w;
			for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
				const u = x / N * n, v = y / N * n, i = Math.floor(u), j = Math.floor(v), a = weich(0, 1, u - i), b = weich(0, 1, v - j), q = (p, o) => g[(o % n) * n + p % n];
				f[y * N + x] += w * lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b);
			}
		}
		for (let i = 0; i < N * N; i++) d[i * 4 + kanal] = 255 * klemme((f[i] / sum - 0.5) * 1.7 + 0.5);
	}
	for (let i = 0; i < N * N; i++) d[i * 4 + 3] = 255;
	KARTE = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); KARTE.wrapS = KARTE.wrapT = THREE.RepeatWrapping; KARTE.magFilter = THREE.LinearFilter; KARTE.minFilter = THREE.LinearMipmapLinearFilter; KARTE.generateMipmaps = true; KARTE.needsUpdate = true;
	return KARTE;
}

const nebel = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
function ballenStoff() {
	return new THREE.ShaderMaterial({
		defines: stufeStandard() > 0 ? { FEIN: 1 } : {}, uniforms: { ...nebel(), uRausch: { value: rauschKarte() }, uLicht: rauchLicht, uFarbe: { value: new THREE.Color(1, 1, 1) } },
		vertexShader: `attribute vec3 aOrt; attribute vec4 aDaten; attribute float aSaat; varying vec2 vUv; varying vec4 vD;
			#include <fog_pars_vertex>
			void main() {
				float c = cos(aDaten.z), s = sin(aDaten.z); vUv = position.xy * 2.0;
				vec4 mvPosition = modelViewMatrix * vec4(aOrt, 1.0);
				vec2 ecke = vec2(position.x * c - position.y * s, position.x * s + position.y * c);
				float nah = smoothstep(0.14, 0.75, -mvPosition.z); // dicht vor dem Auge ausblenden, sonst füllt ein Ballen das Bild
				vD = vec4(aDaten.y * nah, aDaten.w, aSaat, ecke.y);
				mvPosition.xy += ecke * (vD.x > 0.002 ? aDaten.x : 0.0);
				gl_Position = projectionMatrix * mvPosition;
				#include <fog_vertex>
			}`,
		fragmentShader: `uniform sampler2D uRausch; uniform vec3 uLicht, uFarbe; varying vec2 vUv; varying vec4 vD;
			#include <fog_pars_fragment>
			void main() {
				float n = texture2D(uRausch, vUv * 0.19 + vec2(vD.z * 7.13, vD.z * 3.71 - vD.y * 0.12)).r;
				#ifdef FEIN
				n = n * 0.55 + 0.45 * texture2D(uRausch, vUv * 0.42 + n * 0.3 + vD.z * 5.3).g;
				#endif
				float rand = 1.0 - length(vUv) + (n - 0.5) * 1.15;                 // ausgefranster Umriss
				float a = smoothstep(0.02, 0.95, rand); a *= 1.0 - smoothstep(0.82, 1.0, length(vUv));
				a *= smoothstep(vD.y * 0.55 - 0.02, vD.y * 0.55 + 0.4, n) * 1.35;         // mit dem Alter reißen Löcher auf
				gl_FragColor = vec4(uFarbe * uLicht * (0.92 + 0.3 * vD.w + 0.3 * (n - 0.5)), a * vD.x);
				#include <tonemapping_fragment>
				#include <colorspace_fragment>
				#include <fog_fragment>
			}`,
		transparent: true, depthWrite: false, fog: true,
	});
}

// Rauchballen. stoss(ort, richtung, menge, staerke) = kurzer Stoß an einem festen Ort (wie bisher) · ausatmen(quelle, …) = Atemzug über dauer s, quelle(ort, richtung)
// liefert jedes Bild Mund und Blick · update(dt) bewegt alles. Ort im Raum der Gruppe (Welt oder Insel); raum = Fahrzeug, in dem der Rauch bleibt.
export function baueRauch(max = 60) {
	const st = stufeStandard(); max = Math.round(max * [0.8, 1.2, 1.7][st]);
	const g = new THREE.InstancedBufferGeometry(), gruppe = new THREE.Group();
	g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
	const ort = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage), daten = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage), saaten = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
	g.setAttribute('aOrt', ort); g.setAttribute('aDaten', daten); g.setAttribute('aSaat', saaten); g.instanceCount = 0;
	const stoff = ballenStoff(), netz = new THREE.Mesh(g, stoff); netz.frustumCulled = false; netz.renderOrder = 3; netz.visible = false; gruppe.add(netz);
	const T = Array.from({ length: max }, () => ({ alter: 1, leben: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g0: 0, g1: 0, deck: 0, dreh: 0, dv: 0, saat: 0, raum: null, y0: 0 })), quellen = [];
	let naechster = 0, zeit = 0, leer = true;
	const wind = new THREE.Vector3(0.12, 0, 0.05);
	function neu(o, d, tempo, staerke, warte, raum, deck = 1) {
		const p = T[naechster]; naechster = (naechster + 1) % max; leer = false;
		const streu = 0.13 * tempo, kegel = () => (Math.random() + Math.random() - 1) * streu;
		p.alter = -warte; p.leben = (raum ? 3.2 : 2.3) + Math.random() * 1.7 + staerke * 0.5; p.raum = raum || null; p.saat = Math.random();
		p.x = o.x; p.y = o.y; p.z = o.z; p.y0 = o.y;
		p.vx = d.x * tempo + kegel(); p.vy = d.y * tempo + kegel(); p.vz = d.z * tempo + kegel();
		p.g0 = 0.03 + Math.random() * 0.018; p.g1 = (0.3 + Math.random() * 0.34) * (0.62 + 0.38 * staerke) * (raum ? 0.5 : 1); p.deck = (0.25 + Math.random() * 0.15) * Math.min(1.25, 0.62 + 0.38 * staerke) * deck;
		p.dreh = Math.random() * TAU; p.dv = (Math.random() - 0.5) * 0.7;
	}
	function stoss(o, richtung, menge = 6, staerke = 1, raum = null) {
		dV.copy(richtung); if (dV.lengthSq() > 1e-8) dV.normalize();
		const n = Math.round(menge * [1.1, 1.6, 2.2][st]); for (let i = 0; i < n; i++) { const u = i / n; neu(o, dV, (1.5 - 0.8 * u) * (0.55 + 0.45 * staerke) * (0.8 + Math.random() * 0.4), staerke, u * 0.55, raum); }
	}
	function ausatmen(quelle, { dauer = 1, staerke = 1, raum = null, warte = 0, deck = 1 } = {}) { quellen.push({ quelle, t: -warte, dauer, staerke, raum, deck, rest: 0 }); leer = false; }
	function update(dt) {
		zeit += dt; if (leer) { netz.visible = false; return; }
		for (let i = quellen.length - 1; i >= 0; i--) {
			const q = quellen[i], u = q.t / q.dauer; q.t += dt; if (u < 0) continue; if (u >= 1 || q.quelle(oV, dV) === false) { quellen.splice(i, 1); continue; }
			if (q.raum) { q.raum.updateWorldMatrix(true, false); mI.copy(q.raum.matrixWorld).invert(); oV.applyMatrix4(mI); dV.transformDirection(mI); } else dV.normalize();
			const druck = weich(0, 0.12, u) * (1 - 0.75 * u); q.rest += dt * [24, 40, 62][st] * (0.35 + 0.65 * druck) * (0.6 + 0.4 * q.staerke);
			while (q.rest >= 1) { q.rest--; neu(oV, dV, (0.35 + 1.5 * druck) * (0.6 + 0.4 * q.staerke) * (0.8 + Math.random() * 0.4), q.staerke * (0.55 + 0.45 * druck), Math.random() * dt, q.raum, q.deck); }
		}
		let n = 0, raum = null; const ruhig = Math.sin(zeit * 0.23) * 0.5 + 0.9;
		for (const p of T) {
			if (p.alter >= p.leben) continue;
			p.alter += dt; leer = false; if (p.alter < 0) { n += 0; continue; }
			const a = p.alter, k = a / p.leben, frei = weich(0.25, 1.4, a), drinnen = !!p.raum;
			// Strahl bremst schnell ab, danach trägt die Luft: etwas Auftrieb, Wirbel, draußen ein Hauch Wind
			const br = Math.exp(-lerp(4.2, 1.1, weich(0, 0.7, a)) * dt), wx = drinnen ? 0 : wind.x * ruhig * frei, wz = drinnen ? 0 : wind.z * ruhig * frei, s = p.saat * 9;
			p.vx = (p.vx - wx) * br + wx; p.vz = (p.vz - wz) * br + wz; p.vy = p.vy * br + (drinnen ? 0.035 : 0.17) * (1 - 0.6 * k) * dt;
			const W = (drinnen ? 0.16 : 0.34) * frei * dt; p.vx += Math.sin(p.y * 7.3 + zeit * 0.9 + s) * W; p.vz += Math.cos(p.y * 6.1 - zeit * 0.8 + s * 1.3) * W; p.vy += Math.sin((p.x + p.z) * 6.7 + zeit * 0.7 + s) * W * 0.5;
			if (drinnen && p.y > p.y0 + 0.03 && p.vy > 0) p.vy *= Math.exp(-9 * dt); // unter dem Dach breitet er sich aus
			p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.dreh += p.dv * dt * (1 - 0.6 * k);
			let x = p.x, y = p.y, z = p.z; if (p.raum) { if (raum !== p.raum) { raum = p.raum; raum.updateWorldMatrix(true, false); } sV.set(x, y, z).applyMatrix4(raum.matrixWorld); x = sV.x; y = sV.y; z = sV.z; }
			const gr = lerp(p.g0, p.g1, 1 - Math.pow(1 - k, 2.3));
			ort.setXYZ(n, x, y, z); daten.setXYZW(n, gr, p.deck * weich(0, 0.05, a) * Math.pow(1 - k, 1.5), p.dreh, k); saaten.setX(n, p.saat); n++;
		}
		leer = !quellen.length && !T.some(p => p.alter < p.leben);
		g.instanceCount = n; netz.visible = n > 0; if (n) for (const at of [ort, daten, saaten]) { at.clearUpdateRanges(); at.addUpdateRange(0, n * at.itemSize); at.needsUpdate = true; }
	}
	return { gruppe, stoss, ausatmen, update, wind, netz, farbe: stoff.uniforms.uFarbe.value, get lebt() { return !leer; } };
}

// Feiner Faden an der Glut: eine Kette von Punkten steigt auf, erst glatt, dann kräuselt sie sich. Ein Band, ein Zeichenaufruf.
let fadenStoff = null;
export function baueFaden() {
	const N = [14, 20, 28][stufeStandard()], LEBEN = 1.9, TAKT = LEBEN / (N - 1), FEIN = [2, 3, 4][stufeStandard()], M = (N - 1) * FEIN + 1; // N bewegte Punkte, M gezeichnete auf der glatten Kurve hindurch
	const ort = new THREE.BufferAttribute(new Float32Array(M * 6), 3).setUsage(THREE.DynamicDrawUsage), dat = new THREE.BufferAttribute(new Float32Array(M * 6), 3).setUsage(THREE.DynamicDrawUsage), idx = [];
	for (let i = 0; i < M - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', ort); g.setAttribute('aDat', dat); g.setIndex(idx);
	fadenStoff ||= new THREE.ShaderMaterial({
		uniforms: { ...nebel(), uRausch: { value: rauschKarte() }, uLicht: rauchLicht },
		vertexShader: `attribute vec3 aDat; varying vec3 vD;
			#include <fog_pars_vertex>
			void main() { vD = aDat; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
				#include <fog_vertex>
			}`,
		fragmentShader: `uniform sampler2D uRausch; uniform vec3 uLicht; varying vec3 vD; // quer −1…1, Lauf entlang des Fadens, Deckkraft
			#include <fog_pars_fragment>
			void main() {
				float q = 1.0 - vD.x * vD.x, n = texture2D(uRausch, vec2(vD.x * 0.11 + 0.3, vD.y * 0.33)).r;
				float a = q * q * mix(1.0, smoothstep(0.25, 0.8, n), 0.65);
				gl_FragColor = vec4(uLicht * 1.08, a * vD.z);
				#include <tonemapping_fragment>
				#include <colorspace_fragment>
				#include <fog_fragment>
			}`,
		transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
	});
	const netz = new THREE.Mesh(g, fadenStoff); netz.frustumCulled = false; netz.renderOrder = 4; netz.visible = false; netz.name = 'rauchfaden';
	const P = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 9 })); // P[0] sitzt immer an der Glut
	let rest = 0, zeit = Math.random() * 50, lauf = 0, an = false, raumAlt = null;
	// glut = Ort in Welt (oder null = aus) · raum = Fahrzeug oder null · staerke 0…1 (beim Ziehen zieht der Rauch nach innen: wenig)
	function update(dt, glut, kamera, raum = null, staerke = 1) {
		zeit += dt; if (!glut) { an = false; netz.visible = false; return; }
		tV.copy(glut); if (raum) { raum.updateWorldMatrix(true, false); tV.applyMatrix4(mI.copy(raum.matrixWorld).invert()); }
		if (!an || raum !== raumAlt || Math.hypot(tV.x - P[0].x, tV.y - P[0].y, tV.z - P[0].z) > 0.8) for (const p of P) { p.x = tV.x; p.y = tV.y; p.z = tV.z; p.vx = p.vy = p.vz = 0; p.a = 9; p.s = 0; }
		an = true; raumAlt = raum; rest += dt; lauf += dt * 0.55;
		while (rest >= TAKT) { rest -= TAKT; const l = P.pop(); Object.assign(l, P[0], { vx: 0, vy: 0.2, vz: 0, a: 0, s: staerke, l: lauf }); P.splice(1, 0, l); }
		Object.assign(P[0], { x: tV.x, y: tV.y, z: tV.z, a: 0, s: staerke, l: lauf });
		for (let i = 1; i < N; i++) {
			const p = P[i]; if (p.a > LEBEN + TAKT) continue; p.a += dt;
			const w = weich(0.35, 1.5, p.a), h = p.y - tV.y, zx = (raum ? 0 : 0.07 * w) + w * 0.13 * (Math.sin(h * 17 - zeit * 2.3) + 0.5 * Math.sin(h * 37 + zeit * 3.1)), zz = (raum ? 0 : 0.03 * w) + w * 0.11 * (Math.cos(h * 15 - zeit * 1.9) + 0.5 * Math.sin(h * 31 - zeit * 2.7));
			const f = 1 - Math.exp(-5 * dt); p.vx += (zx - p.vx) * f; p.vz += (zz - p.vz) * f; p.vy += ((raum ? 0.17 : 0.24) - p.vy) * f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
		}
		kV.copy(kamera.position); if (raum) kV.applyMatrix4(mI);
		for (let m = 0; m < M; m++) { // Catmull-Rom durch die Punkte, Ableitung = Richtung des Bands
			const i = Math.min(N - 2, Math.floor(m / FEIN)), u = m / FEIN - i, b = P[i], c = P[i + 1], a = P[Math.max(0, i - 1)], d = P[Math.min(N - 1, i + 2)];
			const e = c.a > LEBEN + TAKT ? b : c, f = d.a > LEBEN + TAKT ? e : d, kr = (A, B, C, D) => B + 0.5 * u * (C - A + u * (2 * A - 5 * B + 4 * C - D + u * (3 * (B - C) + D - A))), ab = (A, B, C, D) => 0.5 * (C - A) + u * (2 * A - 5 * B + 4 * C - D) + 1.5 * u * u * (3 * (B - C) + D - A);
			const x = kr(a.x, b.x, e.x, f.x), y = kr(a.y, b.y, e.y, f.y), z = kr(a.z, b.z, e.z, f.z), alter = lerp(b.a, e.a, u), k = klemme(alter / LEBEN);
			sV.set(ab(a.x, b.x, e.x, f.x), ab(a.y, b.y, e.y, f.y), ab(a.z, b.z, e.z, f.z)); const dehn = sV.length() / (TAKT * 0.25);
			dV.set(x - kV.x, y - kV.y, z - kV.z); sV.cross(dV); const l = sV.length(); if (l > 1e-7) sV.multiplyScalar((0.0016 + 0.019 * Math.pow(k, 1.35)) / l);
			const deck = b.a > LEBEN ? 0 : lerp(b.s || 0, e.s || 0, u) * 0.62 * weich(-0.02, 0.05, k) * Math.pow(1 - k, 1.25) / Math.max(1, dehn * 0.7); // schnell bewegt: dünner
			for (const q of [-1, 1]) { oV.set(x + sV.x * q, y + sV.y * q, z + sV.z * q); if (raum) oV.applyMatrix4(raum.matrixWorld); const j = m * 2 + (q > 0 ? 1 : 0); ort.setXYZ(j, oV.x, oV.y, oV.z); dat.setXYZ(j, q, lerp(b.l || 0, e.l || 0, u), deck); }
		}
		ort.needsUpdate = dat.needsUpdate = true; netz.visible = true;
	}
	return { netz, update, weg() { netz.removeFromParent(); g.dispose(); } };
}
