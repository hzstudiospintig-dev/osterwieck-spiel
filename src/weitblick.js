// Weitblick (30.12.2026, große Karte): das ganze Gebiet als ein einziges grobes Gelände bis zum Horizont, in jeder Stufe.
// Vom Brocken sieht man so die ganze Karte, von Osterwieck aus steht der Brocken am Horizont. Höhen aus dem 50-m-Raster (index.grob), Farbe aus der
// Übersichtskarte (daten/karte/karte.jpg, rund 10 m je Bildpunkt). Wo genaue Kacheln oder 2-km-Blöcke der Fernwelt stehen, blendet uDa das Gelände aus.
import * as THREE from 'three';
import { SHADER_HEBE } from './boden_detail.js';
import { entpackeGzip } from './entpacke.js';

const WEIT = 42000; // Dunstgrenze bei klarer Sicht
export class Weitblick {
	constructor(welt, fern) { this.w = welt; this.fern = fern; this.mesh = null; this.laeuft = false; }
	async start(klein) {
		if (this.laeuft) return; this.laeuft = true;
		try {
			const w = this.w, meta = await (await fetch('daten/karte/karte.json')).json(), mass = klein ? 0.5 : 1;
			const roh = await (await fetch('daten/karte/karte.jpg')).blob(), b = await createImageBitmap(roh, { resizeWidth: Math.round(meta.breite * mass), resizeHeight: Math.round(meta.hoehe * mass), resizeQuality: 'medium' });
			const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('2d').drawImage(b, 0, 0); b.close();
			const bild = new THREE.CanvasTexture(c); bild.colorSpace = THREE.SRGBColorSpace; bild.anisotropy = 8;
			this.bauen(meta, bild, klein ? 4 : 2); this.dunst(); w.setzeNebel?.(); this.sicht();
			await this.ring(klein);
		} catch (e) { console.warn('Weitblick', e); }
	}
	bauen(meta, bild, schritt) {
		const w = this.w, g = w.index.grob, s = g.schritt * schritt, nx = Math.floor((g.nx - 1) / schritt) + 1, nz = Math.floor((g.nz - 1) / schritt) + 1, hat = new Set(w.index.kacheln.map(([i, j]) => i + '_' + j));
		const p = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), idx = [], breit = meta.breite * meta.mpp, hoch = meta.hoehe * meta.mpp;
		for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
			const n = b * nx + a, x = g.x0 + a * s, z = g.z0 + b * s; p[n * 3] = x; p[n * 3 + 1] = g.h[b * schritt * g.nx + a * schritt] / 100 - 3; p[n * 3 + 2] = z;
			uv[n * 2] = (x - meta.x0) / breit; uv[n * 2 + 1] = 1 - (z - meta.z0) / hoch;
		}
		for (let b = 0; b < nz - 1; b++) for (let a = 0; a < nx - 1; a++) {
			if (!hat.has(Math.floor((g.x0 + (a + 0.5) * s) / 250) + '_' + Math.floor((g.z0 + (b + 0.5) * s) / 250))) continue;
			const n = b * nx + a; idx.push(n, n + nx, n + 1, n + 1, n + nx, n + nx + 1);
		}
		const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
		const mat = new THREE.MeshLambertMaterial({ map: bild }), fern = this.fern; mat.onBeforeCompile = sh => {
			fern.maske(sh, false, 0.2); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + SHADER_HEBE).replace('#include <map_fragment>', '#include <map_fragment>\nvec3 rohB = diffuseColor.rgb; diffuseColor.rgb = ackerFarbe(hebeSchatten(rohB), rohB);');
		}; mat.customProgramCacheKey = () => 'weitblick';
		const m = this.mesh = new THREE.Mesh(geo, mat); m.name = 'weitblick'; m.matrixAutoUpdate = false; m.receiveShadow = m.castShadow = false; m.frustumCulled = false; this.w.scene.add(m);
	}
	// Land hinter dem Kartenrand (werkzeug/fernring.py: 8 km Ring, Höhen alle 100 m, Luftbild 25 m je Bildpunkt); fehlt die Datei, bleibt es bei der Wiese
	async ring(klein) {
		const a = await fetch('daten/karte/ring.json'); if (!a.ok) return; const r = await a.json(), w = this.w;
		let d = new Uint8Array(await (await fetch('daten/karte/ring.bin.gz')).arrayBuffer());
		if (d[0] === 0x1f && d[1] === 0x8b) d = typeof DecompressionStream === 'function' ? new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : entpackeGzip(d);
		const roh = new Int16Array(d.slice().buffer);
		const bild = await new THREE.TextureLoader().loadAsync('daten/karte/ring.jpg'); bild.colorSpace = THREE.SRGBColorSpace; bild.anisotropy = 4;
		for (let b = 0; b < r.nz; b++) for (let a = 1; a < r.nx; a++) roh[b * r.nx + a] += roh[b * r.nx + a - 1];
		const t = klein ? 4 : 2, s = r.schritt * t, nx = Math.floor((r.nx - 1) / t) + 1, nz = Math.floor((r.nz - 1) / t) + 1, p = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), idx = [], hat = new Set(w.index.kacheln.map(([i, j]) => i + '_' + j));
		const uvBei = (x, z) => [(x - r.x0) / r.breite, 1 - (z - r.z0) / r.tiefe], frei = (x, z) => !hat.has(Math.floor(x / 250) + '_' + Math.floor(z / 250));
		const unter = (x, z) => { const i = Math.floor(x / 250), j = Math.floor(z / 250); return w.nahe(i, j, 2) && w.nahe(i - 1, j - 1, 2) && w.nahe(i - 1, j, 2) && w.nahe(i, j - 1, 2); }; // dort liegt das feinere Land neben den Kacheln (fernland): der grobe Ring bleibt darunter
		for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) { const n = b * nx + a, x = r.x0 + a * s, z = r.z0 + b * s; p[n * 3] = x; p[n * 3 + 1] = roh[b * t * r.nx + a * t] / 10 - (unter(x, z) ? 14 : 4); p[n * 3 + 2] = z; [uv[n * 2], uv[n * 2 + 1]] = uvBei(x, z); }
		for (let b = 0; b < nz - 1; b++) for (let a = 0; a < nx - 1; a++) { const x = r.x0 + a * s, z = r.z0 + b * s; if (![[1, 1], [s - 1, 1], [1, s - 1], [s - 1, s - 1], [s / 2, s / 2]].some(([q, k]) => frei(x + q, z + k))) continue; const n = b * nx + a; idx.push(n, n + nx, n + 1, n + 1, n + nx, n + nx + 1); }
		const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
		const mat = new THREE.MeshLambertMaterial({ map: bild }), fern = this.fern; mat.onBeforeCompile = sh => { fern.maske(sh, false, 0.2); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + SHADER_HEBE).replace('#include <map_fragment>', '#include <map_fragment>\nvec3 rohB = diffuseColor.rgb; diffuseColor.rgb = ackerFarbe(hebeSchatten(rohB), rohB);'); }; mat.customProgramCacheKey = () => 'weitblick';
		const m = new THREE.Mesh(geo, mat); m.name = 'weitblick-ring'; m.matrixAutoUpdate = false; m.receiveShadow = m.castShadow = false; m.frustumCulled = false; w.scene.add(m); this.ringMesh = m;
		if (w.fernland) { // der schmale Streifen direkt neben den Kacheln bekommt dasselbe Luftbild statt einfarbigem Grün
			const q = w.fernland.geometry.attributes.position, u = new Float32Array(q.count * 2); for (let n = 0; n < q.count; n++) [u[n * 2], u[n * 2 + 1]] = uvBei(q.getX(n), q.getZ(n));
			w.fernland.geometry.setAttribute('uv', new THREE.BufferAttribute(u, 2)); const f = w.fernland.material; f.map = bild; f.color.set(0xffffff); f.needsUpdate = true;
		}
	}
	// Dunst am Horizont: weicher Übergang vom Land in den Himmel (sonst steht dort bei hohem Standort eine harte Kante)
	dunst() {
		const R = 52000, N = 48, H = [-9000, -300, 700, 1800, 3600], A = [1, 1, 0.8, 0.34, 0], p = [], f = [], idx = [];
		for (let k = 0; k < H.length; k++) for (let n = 0; n <= N; n++) { const w = n / N * Math.PI * 2; p.push(Math.cos(w) * R, H[k], Math.sin(w) * R); f.push(1, 1, 1, A[k]); }
		for (let k = 0; k < H.length - 1; k++) for (let n = 0; n < N; n++) { const o = k * (N + 1) + n; idx.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1); }
		const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(f, 4)); geo.setIndex(idx);
		const m = this.band = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide })); /* toneMapped aus: Nebel wird ohne Tonwertkurve gemischt, sonst helle Naht am Horizont auf kleinen Stufen */ m.name = 'weitblick-dunst'; m.renderOrder = -900; m.frustumCulled = false; this.w.scene.add(m);
	}
	folge(kam) { const b = this.band, f = this.w.scene.fog; if (!b || !f) return; b.position.copy(kam); b.material.color.copy(f.color); b.visible = this.w.himmel ? this.w.himmel.visible : true; }
	// Sichtweite: Kamera bis zum Horizont, Wiese außen groß genug
	sicht() { const w = this.w; if (w.camera.far < 60000) { w.camera.far = 60000; w.camera.updateProjectionMatrix(); } w.aussen?.scale.set(4, 4, 1); }
	get grenze() { return this.mesh ? (this.fern.R < 5000 ? 30000 : WEIT) : 0; } // kleine Stufen haben keinen Dunst im Nachbild, dafür endet die Sicht früher
}
