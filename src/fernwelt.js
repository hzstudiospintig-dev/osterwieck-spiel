// Fernwelt (26.12.2026, Etappe 1): hinter den geladenen Kacheln steht die Landschaft weiter bis zum Horizont.
// Vorgebackene Blöcke von 2 × 2 km (werkzeug/fern_erzeugen.py): Gelände mit Luftbild, alle Häuser in echter Form (ohne Fenster), Bäume als Bild zur Kamera.
// Wo eine genaue Kachel fertig steht, blendet eine kleine Karte (uDa, ein Bildpunkt je Kachel) die Fernwelt aus. Reichweite je Stufe: STUFEN.fern in main.js.
import * as THREE from 'three';
import { SHADER_HEBE } from './boden_detail.js';
import { Weitblick } from './weitblick.js';
import { LAUBFALL_KOPF, LAUBFALL_FS } from './baum_bau.js';
import { WINTER, SCHNEE_HOEHE } from './wetter.js';

const M = 256, H = 128; // Karte der fertigen Kacheln: Spalte i + 128, Zeile j + 128 (bis 32 km um Osterwieck)
export class Fernwelt {
	constructor(welt) {
		this.w = welt; this.R = 0; this.duenn = 1; this.bildG = 0; this.bloecke = new Map(); this.laedt = 0; this.naechste = 0; this.index = null;
		this.da = new THREE.DataTexture(new Uint8Array(M * M), M, M, THREE.RedFormat); this.da.needsUpdate = true;
		this.U = { uDa: { value: this.da } };
	}
	async start() {
		if (this.index || this.gestartet) return; this.gestartet = true;
		try { const a = await fetch('daten/fern/index.json'); if (a.ok) { this.index = await a.json(); this.w.fernDa?.(); } } catch { /* ohne Fernwelt geht es weiter wie bisher */ }
		if (!this.index) return;
		const maske = (sh, rand, ab = 0.5) => { // uDa: 255 = genaue Kachel steht, 100 = nur der Block der Fernwelt (zählt nur für den Weitblick, ab 0,2)
			sh.uniforms.uDa = this.U.uDa;
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFernW;').replace('#include <project_vertex>', '#include <project_vertex>\nvFernW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFernW; uniform sampler2D uDa;\nfloat fertig(vec2 p) { return texelFetch(uDa, ivec2(floor(p / 250.0)) + ' + H + ', 0).r; }')
				.replace('void main() {', rand ? 'void main() {\nif (fertig(vFernW.xz + vec2(5.0, 5.0)) * fertig(vFernW.xz + vec2(-5.0, 5.0)) * fertig(vFernW.xz + vec2(5.0, -5.0)) * fertig(vFernW.xz - 5.0) > 0.5) discard;' : 'void main() {\nif (fertig(vFernW.xz) > ' + ab.toFixed(1) + ') discard;');
		};
		this.maske = maske; this.weitblick = new Weitblick(this.w, this); this.weitblick.start(this.R < 5000);
		this.hausMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }); this.hausMat.userData.geteilt = true;
		this.hausMat.onBeforeCompile = sh => { maske(sh, false); sh.uniforms.uFernLicht = this.w.S?.oeff?.userData?.licht || { value: new THREE.Vector2(0, 9) };
			// nachts leuchten in den Dörfern der Ferne einzelne Fenster (Raster auf den Wänden, warmes Licht)
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uFernLicht;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
			if (uFernLicht.x > 0.01) { vec3 nf = normalize(cross(dFdx(vFernW), dFdy(vFernW))); if (abs(nf.y) < 0.3) { vec2 g = vec2(abs(nf.x) > abs(nf.z) ? vFernW.z : vFernW.x, vFernW.y) / vec2(2.6, 2.8), z = floor(g), r = abs(fract(g) - 0.5); float h = fract(sin(dot(z + floor(vFernW.xz / 40.0), vec2(12.9898, 78.233))) * 43758.5453); if (h > 0.86 && r.x < 0.26 && r.y < 0.27) totalEmissiveRadiance += vec3(1.0, 0.66, 0.3) * 1.3 * min(1.0, uFernLicht.x); } }`); sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = pow(vColor.rgb, vec3(2.2));'); }; this.hausMat.customProgramCacheKey = () => 'fern-haus';
	}
	bodenMat(bild) {
		const m = new THREE.MeshLambertMaterial({ map: bild }); m.onBeforeCompile = sh => {
			this.maske(sh, true); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + SHADER_HEBE).replace('#include <map_fragment>', '#include <map_fragment>\nvec3 rohB = diffuseColor.rgb; diffuseColor.rgb = ackerFarbe(hebeSchatten(rohB), rohB);');
		}; m.customProgramCacheKey = () => 'fern-boden'; return m;
	}
	baumMat() {
		if (this._baum) return this._baum; const w = this.w, [SP, ZE] = w.baumRaster;
		const m = this._baum = new THREE.MeshLambertMaterial({ map: w.baumBild.texture, alphaTest: 0.35, side: THREE.DoubleSide }); m.userData.geteilt = true;
		const zahl = l => l.length ? l : [0], laub = zahl(w.laubArten), nadel = zahl(w.nadelArten), tot = zahl(w.totArten || w.nadelArten), fichte = zahl(w.fichtenArten || w.nadelArten), hw = w.baumArten.map(a => a.hw);
		m.onBeforeCompile = sh => {
			sh.uniforms.uDa = this.U.uDa; sh.uniforms.uHw = { value: hw }; sh.uniforms.uSchneeShift = SCHNEE_HOEHE.shift; // Winter über der Schneegrenze: Laubbäume auch in der Ferne kahl
			sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
${LAUBFALL_KOPF}
				attribute vec4 aBaum; uniform sampler2D uDa; uniform float uHw[${hw.length}]; varying vec3 vBaumFarbe, vBaumN;
				const int LAUB[${laub.length}] = int[](${laub.join(',')}); const int NADEL[${nadel.length}] = int[](${nadel.join(',')}); const int TOT[${tot.length}] = int[](${tot.join(',')}); const int FICHTE[${fichte.length}] = int[](${fichte.join(',')});`)
				.replace('#include <uv_vertex>', `float bz = fract(sin(dot(aBaum.xz, vec2(12.9898, 78.233))) * 43758.5453), totR = step(511.5, aBaum.w), nad = step(255.5, aBaum.w) * (1.0 - totR), tt = totR * step(fract(bz * 3.7), smoothstep(141.0, 221.0, aBaum.y / 16.0)); /* tote Fichten nur im Harz: unter ca. 260 m ü. NHN (141 m über Stadtmitte) Laubbaum, weich bis 340 m, wie welt_amt.js */ int art = tt > 0.5 ? TOT[int(bz * ${tot.length}.0)] : nad > 0.5 ? (aBaum.y / 16.0 > 250.0 + 80.0 * fract(bz * 7.31) ? FICHTE[int(bz * ${fichte.length}.0)] : NADEL[int(bz * ${nadel.length}.0)]) : LAUB[int(bz * ${laub.length}.0)];
					float hoch = mod(aBaum.w, 256.0) * 0.2, breit = uHw[art] * hoch * (nad > 0.5 ? 0.9 : 0.95);
					vMapUv = vec2((uv.x * 0.984 + 0.008 + float(art % ${SP})) / ${SP}.0, (uv.y * 0.984 + 0.008 + float(art / ${SP})) / ${ZE}.0);
					float bh = fract(bz * 17.3), bt = fract(bz * 71.7); vBaumFarbe = tt > 0.5 ? vec3(0.66, 0.63, 0.6) * (0.85 + 0.3 * bh) : nad > 0.5 ? vec3(0.29 + 0.05 * bh, 0.36 + 0.06 * bt, 0.32) : vec3(0.36 + 0.1 * bh, 0.42 + 0.09 * bt, 0.42) * (bt < 0.2 ? 0.85 : 1.0);`)
				.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0); vec3 fuss = vec3(aBaum.x / 32.0, aBaum.y / 16.0, aBaum.z / 32.0); vec3 fw = (modelMatrix * vec4(fuss, 1.0)).xyz; vec2 zu = normalize(cameraPosition.xz - fw.xz);')
				.replace('#include <begin_vertex>', `vec3 transformed = fuss + vec3(zu.y, 0.0, -zu.x) * position.x * breit * 2.0 + vec3(0.0, position.y * hoch, 0.0);
					if (texelFetch(uDa, ivec2(floor(fw.xz / 250.0)) + ${H}, 0).r > 0.5) transformed = vec3(0.0, -1e5, 0.0);
					{ float sHh = nad > 0.5 ? 0.0 : winterwald(fw.xz, fw.y + ${WINTER.h0}); vLoss = 0.62 * smoothstep(0.1, 0.6, sHh); vBraun = smoothstep(0.0, 0.22, sHh); vLP = vec3(position.xy * 90.0, 0.0) + fuss * 3.0; }`)
				.replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalize((viewMatrix * vec4(zu.x * 0.75, 0.62, zu.y * 0.75, 0.0)).xyz); vBaumN = transformedNormal;');
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBaumFarbe, vBaumN;\nvarying float vLoss;\nvarying float vBraun;\nvarying vec3 vLP;').replace('#include <alphatest_fragment>', LAUBFALL_FS + '\n#include <alphatest_fragment>').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vBaumFarbe;')
				.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize( vBaumN );\nvec3 nonPerturbedNormal = normal;');
		}; m.customProgramCacheKey = () => 'fern-baum'; return m;
	}
	// Luftbild eines Blocks; auf kleinen Stufen gleich beim Entpacken verkleinert (spart Grafikspeicher auf Handy und iPad)
	async ladeBild(url) {
		const g = this.bildG;
		if (g && typeof createImageBitmap === 'function') {
			try {
				const a = await fetch(url); if (!a.ok) throw new Error('fern');
				const b = await createImageBitmap(await a.blob(), { resizeWidth: g, resizeHeight: g, resizeQuality: 'medium' });
				if (b.width === g) { const c = document.createElement('canvas'); c.width = c.height = g; c.getContext('2d').drawImage(b, 0, 0); b.close(); return new THREE.CanvasTexture(c); }
				b.close();
			} catch { /* ältere Browser: normal laden */ }
		}
		return new THREE.TextureLoader().loadAsync(url);
	}
	async lade(bi, bj) {
		const k = bi + ',' + bj, e = { bi, bj, gruppe: null, weg: false }; this.bloecke.set(k, e); this.laedt++;
		try {
			const [roh, bild] = await Promise.all([fetch(`daten/fern/${bi}_${bj}.bin`).then(a => { if (!a.ok) throw new Error('fern'); return a.arrayBuffer(); }), this.ladeBild(`daten/fern/${bi}_${bj}.jpg`)]);
			if (e.weg) { bild.dispose(); return; }
			const B = this.index.block, N = this.index.raster, [nV, nI, nT] = new Uint32Array(roh, 0, 3); let o = 12;
			const hoehe = new Int16Array(roh, o, N * N); o += N * N * 2; o += (4 - (N * N * 2) % 4) % 4;
			let tief = 1e9, hochst = -1e9; for (const h of hoehe) if (h > -20000) { if (h < tief) tief = h; if (h > hochst) hochst = h; } const mitteY = (tief + hochst) / 20, kugel = new THREE.Sphere(new THREE.Vector3(0, mitteY, 0), Math.hypot(B * 0.72, (hochst - tief) / 20 + 40)); // im Harz liegen Blöcke bis 1000 m hoch
			const g = e.gruppe = new THREE.Group(); g.position.set((bi + 0.5) * B, 0, (bj + 0.5) * B);
			{ // Gelände
				const p = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2), idx = [], s = B / (N - 1);
				for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const n = b * N + a; p[n * 3] = a * s - B / 2; p[n * 3 + 1] = hoehe[n] / 10 - 0.9; p[n * 3 + 2] = b * s - B / 2; uv[n * 2] = a / (N - 1); uv[n * 2 + 1] = 1 - b / (N - 1); }
				for (let b = 0; b < N - 1; b++) for (let a = 0; a < N - 1; a++) { const n = b * N + a; if (Math.min(hoehe[n], hoehe[n + 1], hoehe[n + N], hoehe[n + N + 1]) < -20000) continue; idx.push(n, n + N, n + 1, n + 1, n + N, n + N + 1); }
				const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
				geo.boundingSphere = kugel;
				bild.colorSpace = THREE.SRGBColorSpace; bild.anisotropy = 8; g.add(new THREE.Mesh(geo, this.bodenMat(bild)));
			}
			
			if (nI) {
				const geo = new THREE.BufferGeometry(), p16 = new Int16Array(roh, o, nV * 4), p = new Float32Array(nV * 3); for (let n = 0; n < nV; n++) { p[n * 3] = p16[n * 4] / 32; p[n * 3 + 1] = p16[n * 4 + 1] / 16; p[n * 3 + 2] = p16[n * 4 + 2] / 32; }
				geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(roh, o + nV * 8, nV * 4), 4, true)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(roh, o + nV * 12, nI * 3), 1)); geo.boundingSphere = kugel;
				g.add(new THREE.Mesh(geo, this.hausMat));
			}
			o += nV * 12 + nI * 12;
			if (nT) {
				const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
				// kleine Stufen: nur jeder n-te Baum, dafür etwas größer (Wald bleibt geschlossen); w = Höhe in 0,2 m, ab 256 Nadelbaum, ab 512 tote Fichte
				const D = this.duenn, q = new Int16Array(roh, o, nT * 4), z = Math.ceil(nT / D), b = new Float32Array(z * 4), gr = 1 + (D - 1) * 0.16;
				for (let n = 0; n < z; n++) { const k = n * D * 4, w = q[k + 3]; b[n * 4] = q[k]; b[n * 4 + 1] = q[k + 1]; b[n * 4 + 2] = q[k + 2]; b[n * 4 + 3] = w - w % 256 + Math.min(255, Math.round(w % 256 * gr)); }
				geo.setAttribute('aBaum', new THREE.InstancedBufferAttribute(b, 4)); geo.instanceCount = z; geo.boundingSphere = kugel; g.add(new THREE.Mesh(geo, this.baumMat()));
			}
			for (const m of g.children) { m.matrixAutoUpdate = false; m.receiveShadow = m.castShadow = false; m.name = 'fern'; } g.name = 'fernwelt'; this.w.scene.add(g); g.updateMatrixWorld(true);
		} catch { e.fehlt = true; } finally { this.laedt--; }
	}
	weg(k, e) { e.weg = true; if (e.gruppe) { this.w.scene.remove(e.gruppe); for (const m of e.gruppe.children) { m.geometry.dispose(); if (m.material.map && !m.material.userData.geteilt) { m.material.map.dispose(); m.material.dispose(); } } } this.bloecke.delete(k); }
	update(kam, R, duenn = 1, bildG = 0) {
		this.weitblick?.folge(kam);
		if (duenn !== this.duenn || bildG !== this.bildG) { this.duenn = duenn; this.bildG = bildG; for (const [k, e] of [...this.bloecke]) this.weg(k, e); this.naechste = 0; } // Stufe gewechselt
		if (R !== this.R) { this.R = R; this.naechste = 0; }
		if (!R) { for (const [k, e] of this.bloecke) this.weg(k, e); return; }
		if (!this.w.geladen) return; if (!this.index) { this.start(); return; }
		const jetzt = performance.now(); if (jetzt < this.naechste) return; this.naechste = jetzt + 180;
		// Karte der fertigen Kacheln
		const d = this.da.image.data, neu = this._neu ||= new Uint8Array(M * M); neu.fill(0); let anders = false;
		const welt = this._welt ||= new Set(this.w.index.kacheln.map(([i, j]) => (j + H) * M + i + H)); // Blöcke am Kartenrand sind nur teils gefüllt: Felder ohne Kachel nicht abdecken, sonst fehlt dort der Weitblick
		for (const e of this.bloecke.values()) if (e.gruppe?.parent) for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const n = (e.bj * 8 + j + H) * M + e.bi * 8 + i + H; if (n >= 0 && n < neu.length && welt.has(n)) neu[n] = 100; }
		for (const t of this.w.kacheln.values()) if (t.zustand === 'da' && !t.unfertig && t.gruppe?.parent) { const n = (t.j + H) * M + t.i + H; if (n >= 0 && n < neu.length) neu[n] = 255; }
		for (let n = 0; n < neu.length; n++) if (d[n] !== neu[n]) { d[n] = neu[n]; anders = true; } if (anders) this.da.needsUpdate = true;
		const B = this.index.block, ab = (bi, bj) => Math.hypot(Math.max(bi * B - kam.x, 0, kam.x - (bi + 1) * B), Math.max(bj * B - kam.z, 0, kam.z - (bj + 1) * B));
		for (const [k, e] of this.bloecke) if (ab(e.bi, e.bj) > R + 1500) this.weg(k, e);
		while (this.laedt < 3) { let best = null, nah = R; for (const [bi, bj] of this.index.bloecke) { if (this.bloecke.has(bi + ',' + bj)) continue; const a = ab(bi, bj); if (a < nah) { nah = a; best = [bi, bj]; } } if (!best) break; this.lade(best[0], best[1]); }
	}
	get bereit() { return !!this.index; }
}
