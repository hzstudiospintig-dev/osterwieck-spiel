// Pools in Gärten (08.12.2026): türkis/blaue Flächen im Luftbild und OSM-Becken (leisure=swimming_pool), Daten je Kachel aus
// daten/orte/p_<i>_<j>.json (werkzeug/orte_beleben.py). Gebaut wird je Pool ein Beckenrand (hell, Beton) und eine Wasserfläche mit
// eigenem Wasser-Stoff (glänzend, leicht durchscheinend); Rand und Wasser liegen knapp über dem höchsten Geländepunkt unter dem Becken
// (das Luftbild am Boden zeigt das Becken schon, der Stoff darüber gibt Tiefe und Glanz). Keine Kollision: man kann hineinlaufen/-fahren.
// Einhängen: welt_details.js (Details.lade / baueKachel) – kein weiterer Eingriff nötig.
import * as THREE from 'three';

const GRAD = Math.PI / 180;

export class Pools {
	constructor(welt) { this.welt = welt; this.kacheln = new Set(); this.stoffe = null; }

	async lade() {
		try {
			const a = await fetch('daten/orte/index.json');
			if (!a.ok) return;
			const d = await a.json();
			for (const [i, j] of d.kacheln || []) this.kacheln.add(i + ',' + j);
		} catch (e) { console.warn('Pools', e); }
	}

	baueKachel(t) {
		if (!this.kacheln.has(t.i + ',' + t.j)) return;
		fetch(`daten/orte/p_${t.i}_${t.j}.json`).then(a => a.ok ? a.json() : null).then(d => {
			if (!d || t.weg || this.welt.kacheln.get(t.nr) !== t) return;
			this.baue(t, d.o);
		}).catch(e => console.warn('Pools', t.i, t.j, e));
	}

	stoff() {
		if (this.stoffe) return this.stoffe;
		const wasser = new THREE.MeshStandardMaterial({ color: 0x35b9cf, roughness: 0.06, metalness: 0.0, transparent: true, opacity: 0.86, side: THREE.DoubleSide, vertexColors: true });
		const rand = new THREE.MeshLambertMaterial({ color: 0xcfcdc4, side: THREE.DoubleSide });
		wasser.userData.geteilt = rand.userData.geteilt = true;
		return this.stoffe = { wasser, rand };
	}

	baue(t, objekte) {
		const w = this.welt, S = this.stoff();
		const wp = [], wn = [], wc = [], wi = [], rp = [], rn = [], ri = [];
		const farbe = new THREE.Color(), tuerkis = new THREE.Color(0x35b9cf);
		for (const o of objekte) {
			if (o.a !== 'pool') continue;
			const a = o.dr * GRAD, ex = Math.cos(a), ez = -Math.sin(a), qx = Math.sin(a), qz = Math.cos(a), hl = o.l / 2, hb = o.b / 2;
			const P = (u, v) => [o.x + ex * u + qx * v, o.z + ez * u + qz * v];
			// Umriss: Rechteck mit leicht gerundeten Ecken oder Oval
			const n = o.oval ? 28 : 4, innen = [];
			if (o.oval) for (let k = 0; k < n; k++) { const q = k / n * Math.PI * 2; innen.push(P(Math.cos(q) * hl, Math.sin(q) * hb)); }
			else innen.push(P(-hl, -hb), P(hl, -hb), P(hl, hb), P(-hl, hb));
			const rd = 0.38;                                        // Randbreite
			const aussen = o.oval ? innen.map((_, k) => { const q = k / n * Math.PI * 2; return P(Math.cos(q) * (hl + rd), Math.sin(q) * (hb + rd)); }) : [P(-hl - rd, -hb - rd), P(hl + rd, -hb - rd), P(hl + rd, hb + rd), P(-hl - rd, hb + rd)];
			let hoch = -1e9, tief = 1e9;
			for (const [x, z] of aussen.concat(innen, [[o.x, o.z]])) { const y = w.hoehe(x, z); hoch = Math.max(hoch, y); tief = Math.min(tief, y); }
			const yw = hoch + 0.04, yr = yw + 0.1, yb = tief - 0.25;
			// Wasserfläche (Fächer um die Mitte), Farbe: Luftbild-Farbe, zur Mitte hin etwas tiefer türkis
			farbe.set(o.f || '#35b9cf').lerp(tuerkis, 0.5);
			const o0 = wp.length / 3;
			wp.push(o.x, yw, o.z); wn.push(0, 1, 0); wc.push(farbe.r * 0.82, farbe.g * 0.82, farbe.b * 0.82);
			for (const [x, z] of innen) { wp.push(x, yw, z); wn.push(0, 1, 0); wc.push(farbe.r, farbe.g, farbe.b); }
			for (let k = 0; k < innen.length; k++) wi.push(o0, o0 + 1 + (k + 1) % innen.length, o0 + 1 + k);
			// Rand: Oberseite (Ring), Außenwand
			const r0 = rp.length / 3, m = innen.length;
			for (const [x, z] of innen) { rp.push(x, yr - 0.03, z); rn.push(0, 1, 0); }
			for (const [x, z] of aussen) { rp.push(x, yr, z); rn.push(0, 1, 0); }
			for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; ri.push(r0 + k, r0 + m + k2, r0 + m + k, r0 + k, r0 + k2, r0 + m + k2); }
			const w0 = rp.length / 3;
			for (const [x, z] of aussen) { rp.push(x, yr, z); rn.push(0, 0, 0); }
			for (const [x, z] of aussen) { rp.push(x, yb, z); rn.push(0, 0, 0); }
			for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; ri.push(w0 + k, w0 + k2, w0 + m + k2, w0 + k, w0 + m + k2, w0 + m + k); }
		}
		if (!wp.length) return;
		const geo = (p, nn, idx, c) => {
			const g = new THREE.BufferGeometry();
			g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
			if (c) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
			g.setIndex(idx); g.computeBoundingSphere(); g.computeVertexNormals(); return g;
		};
		const wm = new THREE.Mesh(geo(wp, wn, wi, wc), S.wasser); wm.receiveShadow = true; wm.name = 'pool_wasser'; wm.renderOrder = 2;
		const rm = new THREE.Mesh(geo(rp, rn, ri, null), S.rand); rm.receiveShadow = true; rm.castShadow = false; rm.name = 'pool_rand';
		t.gruppe.add(wm, rm);
	}
}
