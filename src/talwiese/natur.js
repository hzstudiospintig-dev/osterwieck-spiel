// Talwiese: der Teich und die Natur drumherum – glänzendes Wasser mit Wellen und Ringen (Enten, Boot), Schilfgürtel, Seerosen,
// Ufergras, Farn, Blumen, Stockenten, nachts Glühwürmchen und Nebelschwaden über dem Wasser, Frösche und Entengeschnatter.
import * as THREE from 'three';
import * as M from './modelle.js';
import { nachAbstand } from './ton.js';
import { SPERRE, sperrt } from './sperre.js';
import { wegBei, DICHTE } from '../welt_unterholz.js';

const V3 = THREE.Vector3;
const RINGE = 8;

// Wellenbild (Höhe aus Sinuswellen mit ganzzahligen Frequenzen → nahtlos kachelbar), daraus Normalen
function wellenTextur() {
	const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
	const x = c.getContext('2d'), bild = x.createImageData(N, N), h = new Float32Array(N * N);
	const wellen = []; let s = 7;
	const zf = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
	for (let i = 0; i < 22; i++) wellen.push([Math.floor(zf() * 9) - 4 || 1, Math.floor(zf() * 9) - 4 || 2, zf() * 6.28, 1 / (1 + i * 0.35)]);
	for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let v = 0; for (const [a, b, p, w] of wellen) v += Math.sin((a * i + b * j) / N * 6.2832 * 2 + p) * w; h[j * N + i] = v; }
	for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
		const dx = h[j * N + (i + 1) % N] - h[j * N + (i + N - 1) % N], dz = h[((j + 1) % N) * N + i] - h[((j + N - 1) % N) * N + i];
		const n = new V3(-dx * 1.2, 2, -dz * 1.2).normalize(), o = (j * N + i) * 4;
		bild.data[o] = (n.x * 0.5 + 0.5) * 255; bild.data[o + 1] = (n.z * 0.5 + 0.5) * 255; bild.data[o + 2] = n.y * 255; bild.data[o + 3] = 255;
	}
	x.putImageData(bild, 0, 0);
	const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
	return t;
}
function leuchtPunkt(farbe = '255,240,140') {
	const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
	const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${farbe},1)`); g.addColorStop(0.25, `rgba(${farbe},.55)`); g.addColorStop(1, `rgba(${farbe},0)`);
	x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}
function nebelTextur() {
	const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
	for (let i = 0; i < 40; i++) { const px = N * (0.2 + Math.random() * 0.6), py = N * (0.3 + Math.random() * 0.4), r = 10 + Math.random() * 22, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, N, N); }
	// weicher Rand: nach außen auf 0 ausblenden, damit keine Kanten zu sehen sind
	x.globalCompositeOperation = 'destination-in';
	const m = x.createRadialGradient(N / 2, N / 2, N * 0.12, N / 2, N / 2, N / 2); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
	x.fillStyle = m; x.fillRect(0, 0, N, N);
	const t = new THREE.CanvasTexture(c); return t;
}

export class Natur {
	constructor(T) {
		this.T = T; const d = T.d;
		const g = this.gruppe = new THREE.Group(); g.name = 'teich-natur'; T.gruppe.add(g);
		this.baueWasser();
		this.schilf = M.baueSchilf(d.schilf.map(([x, y, z, dichte]) => ({ x, y, z, dichte }))); g.add(this.schilf.gruppe);
		this.seerosen = M.baueSeerosen(d.seerosen.map(([x, y, z, r]) => ({ x, y, z, r }))); g.add(this.seerosen.gruppe);
		this.gras = M.baueGras(d.gras.map(([x, y, z, art]) => ({ x, y, z, art }))); g.add(this.gras.gruppe);
		this.baueEnten();
		this.baueGluehwuermchen();
		this.baueNebel();
		this.froschT = 3; this.quakT = 5;
	}

	// ---------- Wasser ----------
	baueWasser() {
		const T = this.T, P = T.poly;
		const form = P.map(([x, z]) => new THREE.Vector2(x, z));
		const drei = THREE.ShapeUtils.triangulateShape(form, []);
		const pos = [], idx = [];
		for (const [x, z] of P) pos.push(x, T.W + 0.02, z);
		for (const [a, b, c] of drei) idx.push(a, c, b);
		const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
		geo.computeVertexNormals(); if (geo.attributes.normal.getY(0) < 0) { idx.reverse(); geo.setIndex(idx); geo.computeVertexNormals(); }
		const U = this.U = { uZeit: { value: 0 }, uWellen: { value: wellenTextur() }, uRinge: { value: Array.from({ length: RINGE }, () => new THREE.Vector4(0, 0, -100, 0)) }, uUfer: { value: 0 } };
		const mat = new THREE.MeshStandardMaterial({ color: 0x0b2a2b, roughness: 0.05, metalness: 0.0, envMap: T.api.welt.umgebung || null, envMapIntensity: 1.1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
		mat.onBeforeCompile = sh => {
			Object.assign(sh.uniforms, U);
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTwWelt;').replace('#include <project_vertex>', '#include <project_vertex>\nvTwWelt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vTwWelt; uniform float uZeit; uniform sampler2D uWellen; uniform vec4 uRinge[${RINGE}];`)
				.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
	vec2 p = vTwWelt.xz;
	vec3 n1 = texture2D(uWellen, p * 0.071 + uZeit * vec2(0.011, 0.006)).xyz * 2.0 - 1.0;
	vec3 n2 = texture2D(uWellen, p * 0.19 - uZeit * vec2(0.009, -0.014)).xyz * 2.0 - 1.0;
	vec3 n3 = texture2D(uWellen, p * 0.6 + uZeit * vec2(0.03, 0.021)).xyz * 2.0 - 1.0;
	vec2 sch = n1.xy * 0.09 + n2.xy * 0.065 + n3.xy * 0.035;
	for (int i = 0; i < ${RINGE}; i++) { // Ringe (Enten, Boot, Wurf): Welle läuft nach außen und klingt ab
		vec4 r = uRinge[i]; float alt = uZeit - r.z; if (alt < 0.0 || alt > 4.0) continue;
		vec2 v = p - r.xy; float d = length(v) + 1e-4; float front = alt * 0.9;
		float w = sin((d - front) * 9.0) * exp(-abs(d - front) * 3.0) * exp(-alt * 0.9) * r.w;
		sch += v / d * w * 0.35;
	}
	vec3 nW = normalize(vec3(-sch.x, 1.0, -sch.y));
	normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
}`)
				.replace('#include <color_fragment>', `#include <color_fragment>
	diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.11, 0.09), 0.35 * (0.5 + 0.5 * sin(vTwWelt.x * 0.05 + vTwWelt.z * 0.03)));`);
		};
		mat.customProgramCacheKey = () => 'tw-teich';
		this.wasser = new THREE.Mesh(geo, mat); this.wasser.receiveShadow = true; this.wasser.renderOrder = 2; // nach der Wassermaske des Bootes (modelle.js)
		this.gruppe.add(this.wasser);
		this.ringNr = 0;
	}
	welle(x, z, staerke = 1) {
		const r = this.U.uRinge.value[this.ringNr++ % RINGE]; r.set(x, z, this.U.uZeit.value, staerke);
	}

	// ---------- Enten ----------
	baueEnten() {
		const T = this.T; this.enten = [];
		const zufall = (() => { let s = 42; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
		for (let i = 0; i < 7; i++) {
			const e = M.baueEnte(i % 3 !== 2); this.gruppe.add(e.gruppe);
			let x, z, n = 0; do { x = -4484 + zufall() * 82; z = -1025 + zufall() * 78; } while (!T.imTeich(x, z, 3) && ++n < 200);
			this.enten.push({ e, pos: new V3(x, T.W, z), r: zufall() * 6.28, v: 0, ziel: null, warte: zufall() * 4, wellenT: 0, gruppe: i < 4 ? 0 : 1 });
		}
		// zwei Kanadagänse als Paar (Fotos von Ole, 12.12.)
		for (let i = 0; i < 2; i++) {
			const e = M.baueEnte(true, true); this.gruppe.add(e.gruppe);
			let x, z, n = 0; do { x = -4470 + zufall() * 40; z = -1000 + zufall() * 40; } while (!T.imTeich(x, z, 5) && ++n < 200);
			this.enten.push({ e, pos: new V3(x + i * 0.9, T.W, z), r: zufall() * 6.28, v: 0, ziel: null, warte: zufall() * 4, wellenT: 0, gruppe: 2, gans: true });
		}
	}
	neuesZiel(en) {
		const T = this.T;
		// Gruppen bleiben grob beieinander: Ziel in der Nähe der ersten Ente der Gruppe
		const fuehrer = this.enten.find(e => e.gruppe === en.gruppe);
		for (let n = 0; n < 40; n++) {
			const basis = fuehrer !== en && Math.random() < 0.7 ? fuehrer.pos : en.pos, w = Math.random() * 6.28, r = 3 + Math.random() * 14;
			const x = basis.x + Math.cos(w) * r, z = basis.z + Math.sin(w) * r;
			if (T.imTeich(x, z, 1.5)) { en.ziel = new V3(x, T.W, z); return; }
		}
		en.ziel = null;
	}
	bewegeEnten(dt, kam) {
		const T = this.T, gefahr = [];
		for (const boot of T.boote) if (boot.ort === 'teich' && (boot.v || boot.besetzt())) gefahr.push([boot.pos, 6]);
		gefahr.push([T.api.ich.pos, 3.2]);
		for (const s of T.api.andere.values()) if (s.da) gefahr.push([s.pos, 3.2]);
		for (const en of this.enten) {
			let fliehen = null;
			for (const [p, r] of gefahr) { const d = Math.hypot(en.pos.x - p.x, en.pos.z - p.z); if (d < r && Math.abs(p.y - T.W) < 3) fliehen = p; }
			let soll = 0;
			if (fliehen) { // weg vom Boot / von Menschen am Ufer
				const w = Math.atan2(en.pos.x - fliehen.x, en.pos.z - fliehen.z); en.r += Math.atan2(Math.sin(w - en.r), Math.cos(w - en.r)) * Math.min(1, dt * 4); soll = 0.9; en.ziel = null;
				if (Math.random() < dt * 0.6) T.ton.ente(nachAbstand(kam.distanceTo(en.pos), 45));
			} else if (en.ziel) {
				const dx = en.ziel.x - en.pos.x, dz = en.ziel.z - en.pos.z, d = Math.hypot(dx, dz);
				if (d < 0.6) { en.ziel = null; en.warte = 2 + Math.random() * 8; }
				else { const w = Math.atan2(dx, dz); en.r += Math.atan2(Math.sin(w - en.r), Math.cos(w - en.r)) * Math.min(1, dt * 1.6); soll = 0.32; }
			} else if ((en.warte -= dt) <= 0) this.neuesZiel(en);
			en.v += (soll - en.v) * Math.min(1, dt * 2);
			const nx = en.pos.x + Math.sin(en.r) * en.v * dt, nz = en.pos.z + Math.cos(en.r) * en.v * dt;
			if (T.imTeich(nx, nz, 0.9)) { en.pos.x = nx; en.pos.z = nz; } else { en.r += 2.2; en.ziel = null; }
			// nicht ineinander
			for (const o of this.enten) if (o !== en) { const dx = en.pos.x - o.pos.x, dz = en.pos.z - o.pos.z, d = Math.hypot(dx, dz), ab = en.gans || o.gans ? 1.3 : 0.7; if (d < ab && d > 1e-3) { en.pos.x += dx / d * (ab - d) * 0.5; en.pos.z += dz / d * (ab - d) * 0.5; } }
			en.e.gruppe.position.set(en.pos.x, T.W + 0.02, en.pos.z); en.e.gruppe.rotation.y = en.r;
			en.e.update(T.zeit, dt, en.v);
			en.wellenT -= dt;
			if (en.v > 0.15 && en.wellenT <= 0) { en.wellenT = 1.4 + Math.random(); this.welle(en.pos.x, en.pos.z, 0.35); }
		}
	}

	// ---------- Glühwürmchen und Nebel (nachts) ----------
	baueGluehwuermchen() {
		const T = this.T, n = 90, pos = new Float32Array(n * 3);
		this.wuermchen = [];
		const orte = [[T.d.feuer.x, T.d.feuer.z, 14], [T.d.wald.mitte[0], T.d.wald.mitte[1], 14], [-4450, -990, 22]];
		for (let i = 0; i < n; i++) {
			const [cx, cz, r] = orte[i % orte.length], w = Math.random() * 6.28, a = Math.sqrt(Math.random()) * r;
			this.wuermchen.push({ b: new V3(cx + Math.cos(w) * a, 0, cz + Math.sin(w) * a), ph: Math.random() * 100, h: 0.4 + Math.random() * 1.8 });
		}
		const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
		const blink = new Float32Array(n); geo.setAttribute('aHell', new THREE.BufferAttribute(blink, 1));
		const mat = new THREE.PointsMaterial({ size: 0.22, map: leuchtPunkt('220,255,120'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xdfff9a });
		mat.onBeforeCompile = sh => {
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aHell;\nvarying float vHell;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHell = aHell;');
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHell;').replace('#include <premultiplied_alpha_fragment>', '#include <premultiplied_alpha_fragment>\ngl_FragColor.rgb *= vHell; gl_FragColor.a *= vHell;');
		};
		this.wPunkte = new THREE.Points(geo, mat); this.wPunkte.frustumCulled = false; this.gruppe.add(this.wPunkte);
	}
	baueNebel() {
		const T = this.T, tex = nebelTextur();
		this.nebel = [];
		for (let i = 0; i < 9; i++) {
			const m = new THREE.Mesh(new THREE.PlaneGeometry(18, 7), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, color: 0xbfd0d8, fog: true }));
			let x, z, n = 0; do { x = -4480 + Math.random() * 74; z = -1022 + Math.random() * 72; } while (!T.imTeich(x, z, 4) && ++n < 100);
			m.position.set(x, T.W + 0.9 + Math.random() * 0.6, z); m.rotation.y = Math.random() * 3; m.userData.p = Math.random() * 10;
			this.gruppe.add(m); this.nebel.push(m);
		}
	}

	// ---------- Mehr Pflanzen (14.12.2026, Wunsch Ole: „wirkt kahl und flach“) ----------
	// Zusätzliche Gräser, Farne und Wildblumen rund um den Teich, rein dekorativ (keine Kollision, nichts in den Blockern). Sie entstehen einmal,
	// sobald die vier Kacheln der Talwiese stehen (damit die Höhe stimmt), und sind in zufälliger Reihenfolge angelegt: die Stufe (FEINHEIT.unter)
	// und die Entfernung bestimmen nur, wie viele vom Anfang der Reihe gezeichnet werden (Dosis; nach außen dünnt es sanft aus statt aufzupoppen).
	// Frei bleiben: Teich samt Ufersaum, Sperrkreise (Sitzecke, Wäldchen, Schleuse, Pumpenhaus, Boot), Blocker, Wege der Welt, Bootsplätze.
	extraBaue() {
		const T = this.T, w = T.api.welt, K = w.K, d = T.d, P = T.poly, boot = d.boot;
		const tile = (x, z) => { const t = w.kacheln.get((Math.floor(x / K) + 512) * 1024 + Math.floor(z / K) + 512); return t && t.zustand === 'da' && !t.unfertig ? t : null; };
		const x0 = -4525, x1 = -4335, z0 = -1075, z1 = -920;
		for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) if (!tile(x, z)) return false; // noch nicht gebaut: später wieder versuchen
		const imTeich = (x, z) => { let drin = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) drin = !drin; } return drin; };
		const kantenAbstand = (x, z) => { let m = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); m = Math.min(m, Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u)); } return m; };
		const rnd = (a, b, n) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(n + 1, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
		const punkte = [];
		for (let ia = 0; ia < (x1 - x0) / 1.2; ia++) for (let ib = 0; ib < (z1 - z0) / 1.2; ib++) {
			const x = x0 + (ia + rnd(ia, ib, 1)) * 1.2, z = z0 + (ib + rnd(ia, ib, 2)) * 1.2;
			const fleck = rnd(Math.floor(x / 14), Math.floor(z / 14), 3), dicht = 0.35 + 0.65 * fleck;
			if (rnd(ia, ib, 4) > dicht) continue;
			if (Math.hypot(x - boot.x, z - boot.z) < 10) continue; // Bootsplätze (mehrere Boote am Ufer)
			if (imTeich(x, z) || kantenAbstand(x, z) < 1.1) continue;
			let frei = true; for (const s of SPERRE) if ((x - s[0]) ** 2 + (z - s[1]) ** 2 < (s[2] + 1.5) ** 2) { frei = false; break; }
			if (!frei || sperrt(x, z)) continue;
			for (const k of T.blocker) if (Math.hypot(k.x - x, k.z - z) < (k.hx !== undefined ? Math.hypot(k.hx, k.hz) : k.r) + 0.8) { frei = false; break; }
			if (!frei) continue;
			const t = tile(x, z); if (!t || wegBei(t, K, x, z) || wegBei(t, K, x + 1.5, z) || wegBei(t, K, x - 1.5, z) || wegBei(t, K, x, z + 1.5) || wegBei(t, K, x, z - 1.5)) continue;
			const nahUfer = kantenAbstand(x, z) < 7, r = rnd(ia, ib, 5), blumen = rnd(Math.floor(x / 9), Math.floor(z / 9), 6) > 0.8;
			const art = blumen && r < 0.3 ? 'blume' : fleck > 0.5 && r < (nahUfer ? 0.1 : 0.28) ? 'farn' : 'gras';
			if (art === 'gras' && rnd(ia, ib, 9) > 0.25) continue; // Gras ist mit 128 Dreiecken je Büschel der Kostenpunkt: nur ein Teil der Plätze
			punkte.push({ x, y: w.hoehe(x, z) + 0.01, z, art, o: rnd(ia, ib, 7) });
		}
		punkte.sort((a, b) => a.o - b.o); // zufällige Reihenfolge: jede Teilmenge vom Anfang ist gleichmäßig verteilt
		const g = this.extra = M.baueGras(punkte); g.gruppe.name = 'extra-pflanzen'; this.gruppe.add(g.gruppe);
		this.extraGesamt = g.gruppe.children.map(m => m.count);
		g.gruppe.children.forEach(m => { m.frustumCulled = false; m.castShadow = false; });
		this.extraAnzahl = punkte.length;
		return true;
	}
	extraUpdate(kam, dNah) {
		if (DICHTE.aus) return;
		const Q = this.T.api.welt.Q, dosis = Math.pow(Math.min(1, (Q?.unter || 0) / 1.7), 1.6); // hoch ≈ 0,43 · mittel ≈ 0,14 · niedrig ≈ 0,02 · ultra 1
		if (dosis <= 0) { if (this.extra) this.extra.gruppe.visible = false; return; }
		if (!this.extra) { if ((this.extraT = (this.extraT || 0) + 1) % 30 !== 1 || dNah > 500 || !this.extraBaue()) return; }
		const g = this.extra, ab = Math.max(0, Math.min(1, (200 - dNah) / 90)); // 110–200 m: dünnt nach außen sanft aus
		g.gruppe.visible = ab > 0 && kam.y > -3; if (!g.gruppe.visible) return;
		g.gruppe.children.forEach((m, i) => { m.count = Math.floor(this.extraGesamt[i] * dosis * ab); });
		g.update(this.T.zeit);
	}

	update(dt, jetzt, nah) {
		if (!nah) return;
		const T = this.T, t = T.zeit, kam = T.api.camera.position;
		this.U.uZeit.value = t;
		if (!this.wasser.material.envMap && T.api.welt.umgebung) { this.wasser.material.envMap = T.api.welt.umgebung; this.wasser.material.needsUpdate = true; }
		const dNah = Math.hypot(kam.x - T.mitte.x, kam.z - T.mitte.z), sichtbar = dNah < 260 && kam.y > -3;
		this.schilf.gruppe.visible = this.gras.gruppe.visible = this.seerosen.gruppe.visible = sichtbar;
		this.schilf.update(t); this.gras.update(t);
		this.extraUpdate(kam, dNah);
		if (dNah < 400) this.bewegeEnten(dt, kam);
		const nacht = T.dunkel();
		// Glühwürmchen
		this.wPunkte.visible = nacht && sichtbar;
		if (this.wPunkte.visible) {
			const pos = this.wPunkte.geometry.attributes.position, hell = this.wPunkte.geometry.attributes.aHell;
			this.wuermchen.forEach((w, i) => {
				const p = w.ph + t * 0.25;
				const x = w.b.x + Math.sin(p * 1.3) * 1.6 + Math.sin(p * 0.37) * 2.5, z = w.b.z + Math.cos(p * 1.1) * 1.6 + Math.cos(p * 0.29) * 2.5;
				pos.setXYZ(i, x, T.hoehe(x, z) + w.h + Math.sin(p * 2.1) * 0.3, z);
				hell.setX(i, Math.max(0, Math.sin(t * 1.7 + w.ph * 3)) ** 6);
			});
			pos.needsUpdate = hell.needsUpdate = true;
		}
		// Nebel nachts über dem Wasser
		for (const m of this.nebel) {
			const ziel = nacht ? 0.22 : 0.0;
			m.material.opacity += (ziel - m.material.opacity) * Math.min(1, dt * 0.3);
			m.visible = m.material.opacity > 0.01;
			if (m.visible) { m.lookAt(kam.x, m.position.y, kam.z); m.position.x += Math.sin(t * 0.05 + m.userData.p) * dt * 0.15; }
		}
		// Frösche (nachts) und Enten (tags)
		const dTeich = Math.max(0, T.uferAbstand(kam.x, kam.z) - (T.imTeich(kam.x, kam.z) ? 0 : 0));
		if ((this.froschT -= dt) <= 0) { this.froschT = 1.5 + Math.random() * 5; if (nacht) T.ton.frosch(nachAbstand(dTeich, 60) * 0.8); }
		if ((this.quakT -= dt) <= 0) { this.quakT = 6 + Math.random() * 14; const e = this.enten[Math.floor(Math.random() * this.enten.length)]; if (!nacht || Math.random() < 0.3) T.ton.ente(nachAbstand(kam.distanceTo(e.pos), 50) * 0.7); }
	}
}
