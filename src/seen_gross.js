// Große Seen (31.12.2026, Folgeauftrag Wasser): alle OSM-Wasserflächen, die über mehr als eine Kachel reichen (oder ≥ 2 ha groß sind), werden hier als ein Netz je See gezeichnet,
// sichtbar, sobald man in Sichtweite ist – nicht erst, wenn die Schwerpunkt-Kachel geladen ist (der Kachelbau legt einen Teich nur in die Kachel seines Schwerpunkts).
// Daten: daten/seen_gross.json (werkzeug/seen_gross_erzeuge.py: OSM + DGM1, fertige Dreiecke). Stoff: S.wasser der Welt (gleiche Spiegelung/Wellen wie alle Teiche).
// Spiegelhöhe = tiefster Uferpunkt + 0,25 m: das liegt 0,2 m über dem Kachel-Teich (0,05 m) und nie unter dem Ufer. Der Kachel-Teich steckt im Kachelnetz und ist nicht einzeln
// auszublenden; er wird überdeckt (Tiefenversatz des Stoffs), nicht doppelt sichtbar. Kollision wie bei den vorhandenen Teichen: keine (man watet auf dem Grund).
// Ufer: Steine, Schilf und Kiesflecken wie in gewaesser_harz.js (gleiche Stoffe), je 200-m-Gebiet erst bei geladener Kachel und Kamera < RADIUS.
// Einhängen: const s = new SeenGross(welt, scene); await s.lade('daten/seen_gross.json'); s.verbinde(T)  (oder update(dt, jetzt) selbst rufen).
import * as THREE from 'three';
import { zufall } from './hoefe/bau.js';
import { uferStoffe, kachelnDa } from './gewaesser_harz.js';

const ZELLE = 200, nr = (i, j) => (i + 512) * 1024 + (j + 512);
export class SeenGross {
	constructor(welt, scene, opt = {}) { this.welt = welt; this.scene = scene; this.opt = opt; this.T = null; this.D = null; this.bereit = false; this.G = new THREE.Group(); this.G.name = 'seen-gross'; scene.add(this.G); this.mesh = new Map(); this.ufer = new Map(); this.kamera = opt.kamera || null; }
	verbinde(T) { this.T = T; T?.teile?.push(this); }
	async lade(url = 'daten/seen_gross.json') {
		this.D = await (await fetch(url)).json(); this.seen = this.D.seen;
		// Uferpunkte (alle 7 m) in 200-m-Zellen
		this.zellen = new Map();
		this.seen.forEach((s, si) => { const R = s.ring, n = R.length / 2; for (let i = 0; i < n; i++) { const a = [R[i * 2], R[i * 2 + 1]], b = [R[((i + 1) % n) * 2], R[((i + 1) % n) * 2 + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(l / 7));
			for (let j = 0; j < k; j++) { const x = a[0] + (b[0] - a[0]) * j / k, z = a[1] + (b[1] - a[1]) * j / k, key = Math.floor(x / ZELLE) + ',' + Math.floor(z / ZELLE); let c = this.zellen.get(key); if (!c) this.zellen.set(key, c = []); c.push(si, x, z, (b[0] - a[0]) / l, (b[1] - a[1]) / l); } } });
		this.bereit = true;
	}
	get winter() { return 0; } set winter(v) { }
	update(dt, jetzt) {
		if (!this.bereit || !this.welt.S?.wasser) return;
		const kam = this.kamera || this.T?.api?.camera?.position; if (!kam) return; if (this.T && this.T.api.zustand() !== 'spiel') return;
		const klein = ['minimal', 'niedrig'].includes(this.welt.letzteStufe?.name || 'mittel'), SICHT = klein ? 2600 : 4200;
		let gebaut = 0;
		this.seen.forEach((s, si) => {
			const b = s.box, dx = Math.max(b[0] - kam.x, 0, kam.x - b[2]), dz = Math.max(b[1] - kam.z, 0, kam.z - b[3]), d = Math.hypot(dx, dz);
			let m = this.mesh.get(si);
			if (d > SICHT) { if (m) m.visible = false; return; }
			if (!m) { if (gebaut >= 2) return; m = this.baueSee(s); this.mesh.set(si, m); gebaut++; }
			m.visible = true;
		});
		// Ufer-Zubehör nahe der Kamera
		const R = klein ? 130 : 260, ci = Math.floor(kam.x / ZELLE), cj = Math.floor(kam.z / ZELLE), n = Math.ceil(R / ZELLE); let ub = 0; const nutze = new Set();
		for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { const key = i + ',' + j; if (!this.zellen.has(key)) continue; if (Math.hypot(kam.x - (i + 0.5) * ZELLE, kam.z - (j + 0.5) * ZELLE) - ZELLE * 0.7 > R) continue; nutze.add(key); let g = this.ufer.get(key); if (!g && ub < 1 && kachelnDa(this.welt, i * ZELLE - 8, j * ZELLE - 8, (i + 1) * ZELLE + 8, (j + 1) * ZELLE + 8)) { g = this.baueUfer(key, klein); ub++; } if (g) g.visible = true; }
		for (const [key, g] of this.ufer) if (!nutze.has(key)) g.visible = false;
		if (this.ufer.size > 30) for (const [key, g] of this.ufer) if (!g.visible && this.ufer.size > 24) { this.G.remove(g); g.traverse(o => o.dispose?.()); this.ufer.delete(key); }
	}
	kachelDa(x, z) { const w = this.welt, K = w.K || 250; if (!w.kacheln) return true; const t = w.kacheln.get(nr(Math.floor(x / K), Math.floor(z / K))); return !!t && t.zustand === 'da' && !t.unfertig; }
	baueSee(s) {
		const n = s.p.length / 2, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
		for (let i = 0; i < n; i++) { P[i * 3] = s.p[i * 2]; P[i * 3 + 1] = s.y; P[i * 3 + 2] = s.p[i * 2 + 1]; N[i * 3 + 1] = 1; U[i * 2] = s.p[i * 2] / 5; U[i * 2 + 1] = s.p[i * 2 + 1] / 5; }
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(s.t); g.computeBoundingSphere();
		const m = new THREE.Mesh(g, this.welt.S.wasser); m.name = 'see-' + s.name; m.frustumCulled = true; m.receiveShadow = false; m.renderOrder = 2; this.G.add(m); return m;
	}
	baueUfer(key, klein) {
		const { M, GEO } = uferStoffe(), w = this.welt, [ci, cj] = key.split(',').map(Number), r = zufall(ci * 6151 + cj * 90001 + 17), G = new THREE.Group(), L = { stein: [], schilf: [], kies: [] }, c = this.zellen.get(key), hy = (x, z) => w.hoehe(x, z), dich = klein ? 0.5 : 1;
		for (let a = 0; a < c.length; a += 5) {
			const x = c[a + 1], z = c[a + 2], tx = c[a + 3], tz = c[a + 4]; let nx = -tz, nz = tx; const s = this.seen[c[a]];
			// nach außen: ein Punkt 2 m weiter außen darf nicht im See liegen (ungefähr: Gelände dort höher als am Rand)
			if (hy(x + nx * 2, z + nz * 2) < hy(x - nx * 2, z - nz * 2)) { nx = -nx; nz = -nz; }
			const hh = hy(x + nx * 3, z + nz * 3) - hy(x, z), flach = Math.abs(hh) < 0.45;
			if (r() < 0.9 * dich) { const off = 0.2 + r() * 1.4, g = 0.15 + r() * r() * 0.5, px = x + nx * off + tx * (r() - 0.5) * 6, pz = z + nz * off + tz * (r() - 0.5) * 6; L.stein.push([px, hy(px, pz) + g * 0.15, pz, g * (1 + r() * 0.5), g * (0.55 + r() * 0.3), g * (0.9 + r() * 0.5), r() * 6.28, 0.3 + r() * 0.25]); }
			if (flach && r() < 0.55 * dich && s.art !== 'basin') { for (let q = 0; q < 2; q++) { const off = 0.3 + r() * 2.2, px = x + nx * off + tx * (r() - 0.5) * 6, pz = z + nz * off + tz * (r() - 0.5) * 6; L.schilf.push([px, hy(px, pz) - 0.05, pz, 1.1 + r() * 0.7, 1.4 + r() * 1.0, 1.1 + r() * 0.7, r() * 3.14, 0.6 + r() * 0.3]); } }
			if (flach && r() < 0.25 * dich) { const off = 0.4 + r(), px = x + nx * off, pz = z + nz * off; L.kies.push([px, hy(px, pz) + 0.07, pz, 3 + r() * 5, 0.08, 1.2 + r() * 1.6, Math.atan2(-tz, tx), 0.5 + r() * 0.2]); }
		}
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
		for (const art of ['stein', 'kies', 'schilf']) {
			const arr = L[art]; if (!arr.length) continue; const mesh = new THREE.InstancedMesh(GEO[art], M[art], arr.length);
			arr.forEach((p, i) => { e.set(art === 'stein' ? (r() - 0.5) * 0.8 : 0, p[6], art === 'stein' ? (r() - 0.5) * 0.8 : 0); q.setFromEuler(e); v.set(p[0], p[1], p[2]); sc.set(p[3], p[4], p[5]); m.compose(v, q, sc); mesh.setMatrixAt(i, m); const t = p[7]; if (art === 'schilf') col.setRGB(0.9 + r() * 0.1, 0.88, 0.8); else if (art === 'kies') col.setRGB(t * 0.8, t * 0.74, t * 0.62); else col.setRGB(t * 0.55, t * 0.54, t * 0.48); mesh.setColorAt(i, col); });
			mesh.castShadow = art !== 'kies'; mesh.receiveShadow = true; mesh.computeBoundingSphere(); G.add(mesh);
		}
		this.ufer.set(key, G); this.G.add(G); return G;
	}
}
