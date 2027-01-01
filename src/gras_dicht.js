// Dichter Rasen (26.12.2026, Etappe 1): echte Halme rund um die Kamera auf Hoch und Ultra.
// Ein festes Raster aus 1-m-Feldern wandert mit (Ringspeicher): Beim Laufen werden nur die neu dazukommenden Felder gerechnet, der Rest bleibt liegen.
// Wo Gras steht, sagt das Gras-Raster der Kachel (Luftbild + Höhendaten); Beläge, Felder und Sportplätze bleiben frei. Mitspieler sehen dasselbe (Ort → Zufall fest).
import * as THREE from 'three';
import { GRUEN, natur } from './boden_detail.js';
import { LOCH_GLSL, lochAn } from './fahrzeugloch.js';

const WIESE = 7, VIERTEL = [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]]; // WIESE wie BEL.WIESE in welt_amt.js
const streu = (a, b, k) => { let h = (a * 374761393 + b * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// ein Feld: viele Halme, je 5 Punkte (unten breit, Spitze), leicht gebogen
function feldForm(zahl) {
	const p = [], n = [], f = [], idx = [];
	for (let i = 0; i < zahl; i++) {
		const x = streu(i, 1, 1) * 1.16 - 0.58, z = streu(i, 2, 2) * 1.16 - 0.58, w = streu(i, 3, 3) * 6.283, h = 0.55 + streu(i, 4, 4) * 0.55, b = 0.008 + streu(i, 5, 5) * 0.007, bieg = 0.05 + streu(i, 6, 6) * 0.12, c = Math.cos(w), s = Math.sin(w), o = p.length / 3, hell = 0.8 + streu(i, 7, 7) * 0.4;
		const punkt = (q, y, vor, l) => { p.push(x + c * q - s * vor, y, z + s * q + c * vor); n.push(-s * 0.35, 1, c * 0.35); f.push(l * hell, l * hell, l * hell * (0.9 + 0.1 * l)); };
		punkt(-b, 0, 0, 0.42); punkt(b, 0, 0, 0.42); punkt(-b * 0.8, h * 0.55, bieg * 0.35, 0.85); punkt(b * 0.8, h * 0.55, bieg * 0.35, 0.85); punkt(0, h, bieg, 1.2);
		idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
	}
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(f, 3)); g.setIndex(idx); return g;
}

export class DichtGras {
	constructor(welt, frei) { this.w = welt; this.frei = frei; this.R = 0; this.netz = null; this.warte = new Set(); this.takt = 0; }
	_baue(R, halme) {
		if (this.netz) { this.w.scene.remove(this.netz); this.netz.geometry.dispose(); this.netz.material.dispose(); this.netz.dispose(); this.netz = null; }
		this.R = R; this.halme = halme; if (!R) return;
		const N = this.N = R * 2 + 2, U = this.U = { uKam: this.w.U.kam, uZeit: this.w.U.zeit, uR: { value: R } };
		const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
		mat.onBeforeCompile = sh => {
			Object.assign(sh.uniforms, U); lochAn(sh);
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uKam; uniform float uZeit, uR;' + LOCH_GLSL)
				.replace('#include <begin_vertex>', `#include <begin_vertex>
				{ vec3 fo = instanceMatrix[3].xyz; float d = distance(fo.xz + position.xz, uKam.xz), k = 1.0 - smoothstep(uR * 0.62, uR * 0.98, d); transformed.y *= k;
				float s = position.y * position.y * k, ph = fo.x * 0.6 + fo.z * 0.43 + position.x * 2.0; transformed.x += s * (0.05 * sin(uZeit * 1.5 + ph) + 0.02 * sin(uZeit * 4.3 + ph * 3.1)); transformed.z += s * 0.04 * cos(uZeit * 1.2 + ph * 1.3);
				if (k <= 0.0) transformed.y = -9.0; { vec4 lw = instanceMatrix * vec4(transformed, 1.0); float lb = lochBoden(lw.xz, 0.15); if (lw.y > lb) transformed.y -= (lw.y - lb) / max(instanceMatrix[1][1], 0.001); } }`)
				.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal;').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalize((viewMatrix * vec4(normalize(objectNormal), 0.0)).xyz);');
			sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;');
		};
		mat.customProgramCacheKey = () => 'gras-dicht'; mat.userData.geteilt = true;
		const m = this.netz = new THREE.InstancedMesh(feldForm(halme), mat, N * N); m.name = 'gras-dicht'; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false;
		m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.instanceMatrix.array.fill(0);
		this.w.scene.add(m); this.stand = new Int32Array(N * N * 2).fill(1e9); this.warte.clear();
	}
	// ein Feld (a, b) füllen; false = Kachel noch nicht da
	_feld(a, b, o) {
		const w = this.w, K = w.K, M = this.netz.instanceMatrix.array, F = this.netz.instanceColor.array, x = a + 0.5, z = b + 0.5, i16 = o * 16; M.fill(0, i16, i16 + 16);
		const t = w.kachelBei(x, z); if (!t || t.zustand !== 'da' || t.unfertig) return false; if (!t.gras) return true; // unfertig: Wege der Kachel fehlen noch, sonst wächst Gras auf der Fahrbahn (31.12.2026)
		const sp = Math.floor((x - t.i * K - t.grasV[0]) / 2), ze = Math.floor((z - t.j * K - t.grasV[1]) / 2); if (sp < 0 || ze < 0 || sp >= 125 || ze >= 125) return true;
		const wert = t.gras[ze * 125 + sp]; if (!wert || !this.frei(t, x, z)) return true;
		// Halme reichen 0,58 m um die Mitte: liegt ein Viertel des Feldes auf Fahrbahn oder Pflaster, steht nur ein kleines Büschel im freien Teil
		let ox = 0, oz = 0, zahl = 0; for (const q of VIERTEL) if (w.boden(x + q[0], z + q[1]).b === WIESE) { ox += q[0]; oz += q[1]; zahl++; }
		if (!zahl) return true; const mass = zahl === 4 ? 1 : 0.5; if (zahl < 4) { ox /= zahl; oz /= zahl; } else ox = oz = 0;
		const h = w.hoehe(x, z), gx = w.hoehe(x + 0.5, z) - h, gz = w.hoehe(x, z + 0.5) - h; if (Math.abs(gx) > 0.7 || Math.abs(gz) > 0.7) return true;
		const fleck = streu(a >> 3, b >> 3, 9) * 0.5 + streu(a >> 1, b >> 1, 8) * 0.3 + streu(a, b, 7) * 0.2, hoch = 0.075 + 0.13 * fleck * fleck + (streu(a, b, 6) < 0.04 ? 0.12 : 0), sx = streu(a, b, 1) < 0.5 ? -1 : 1, sz = streu(a, b, 2) < 0.5 ? -1 : 1;
		if (streu(a, b, 3) < 0.5) { M[i16] = sx; M[i16 + 1] = gx * 2 * sx; M[i16 + 10] = sz; M[i16 + 9] = gz * 2 * sz; } else { M[i16 + 2] = sx; M[i16 + 1] = gz * 2 * sx; M[i16 + 8] = sz; M[i16 + 9] = gx * 2 * sz; }
		if (mass < 1) for (const k of [0, 1, 2, 8, 9, 10]) M[i16 + k] *= mass;
		M[i16 + 5] = hoch * 1.6; M[i16 + 12] = x + ox; M[i16 + 13] = h - 0.09 + gx * 2 * ox + gz * 2 * oz; M[i16 + 14] = z + oz; M[i16 + 15] = 1;
		const [r, g, bl] = natur(((wert >> 5) + 0.5) / 8, (((wert >> 2) & 7) + 0.5) / 8, ((wert & 3) + 0.5) / 4), l = Math.min(0.5, Math.max(0.26, r * 0.3 + g * 0.55 + bl * 0.15)), v = 0.85 + 0.3 * fleck, wi = 1 - GRUEN;
		const c = this.c ||= new THREE.Color(); c.setRGB(Math.min(1, (l * (0.86 + 0.16 * wi) * 0.65 + r * 0.35) * v * 1.42), Math.min(1, (l * 1.14 * 0.65 + g * 0.35) * v * 1.42), Math.min(1, (l * 0.44 * 0.8 + bl * 0.2) * v * 1.3), THREE.SRGBColorSpace);
		F[o * 3] = c.r; F[o * 3 + 1] = c.g; F[o * 3 + 2] = c.b; return true;
	}
	update(kam) {
		const Q = this.w.Q, R = Q.rasen || 0; if (R !== this.R || (R && this.halme !== Q.halme)) this._baue(R, Q.halme);
		if (!R) return; const m = this.netz, hoch = kam.y - this.w.hoehe(kam.x, kam.z); if (!(hoch < 30)) { m.visible = false; return; } m.visible = true;
		const N = this.N, a0 = Math.floor(kam.x) - R - 1, b0 = Math.floor(kam.z) - R - 1, St = this.stand; let zahl = 0, neu = false;
		if (++this.takt % 45 === 0 && this.warte.size) { for (const o of this.warte) St[o * 2] = 1e9; this.warte.clear(); this.voll = false; }
		// Nachprüfung reihum: Pflaster und Höfe der Sonderbauten kommen oft erst nach dem Gras dazu
		if (this.voll) { let anders = false; const Mx = m.instanceMatrix.array; for (let k = 0; k < 24; k++) { const o = this.reihe = ((this.reihe || 0) + 1) % (N * N), a = St[o * 2], b = St[o * 2 + 1]; if (a === 1e9 || this.warte.has(o)) continue; const vor = Mx[o * 16 + 15], vx = Mx[o * 16 + 12]; this._feld(a, b, o); if (Mx[o * 16 + 15] !== vor || Mx[o * 16 + 12] !== vx) anders = true; } if (anders) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
		if (a0 === this.a0 && b0 === this.b0 && this.voll) return;
		this.a0 = a0; this.b0 = b0; this.voll = true;
		for (let b = b0; b < b0 + N; b++) for (let a = a0; a < a0 + N; a++) {
			const o = (((b % N) + N) % N) * N + (((a % N) + N) % N); if (St[o * 2] === a && St[o * 2 + 1] === b) continue;
			if (++zahl > 500) { this.voll = false; b = 1e9; break; }
			St[o * 2] = a; St[o * 2 + 1] = b; if (this._feld(a, b, o)) this.warte.delete(o); else this.warte.add(o); neu = true;
		}
		if (neu) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
	}
	neu() { if (this.stand) { this.stand.fill(1e9); this.voll = false; } }
}
