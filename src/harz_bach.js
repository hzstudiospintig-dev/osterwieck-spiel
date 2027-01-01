// Ilse im oberen Ilsetal (31.12.2026): schäumender Gebirgsbach über Granitblöcke, von der Quelle bis zum Harzrand (wo ilse.js mit dem Fluss beginnt).
// Mittellinie: harz_ilse_daten.js (OSM-Ilse, auf die Talsohle gerückt). Je Kachel ein Wasserband (Farbe, durchsichtig, torfbraun) und eine Schaumschicht,
// deren Stärke vom Gefälle abhängt (Stufen = Wasserfälle: Ilsefälle), dazu Blöcke im und am Wasser (setzt harz.js). Die Strömung läuft als Bildverschiebung.
// Nichts hier gräbt oder ändert das Gelände. Schnee/Nässe: Materialien mit keinSchnee (Wasser bleibt Wasser).
import * as THREE from 'three';
import { ILSE_OBEN } from './harz_ilse_daten.js';
import { streu } from './harz_formen.js';

const nr = (i, j) => (i + 512) * 1024 + (j + 512), smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Strömungsbild (kachelbar): u = Fließrichtung. Schaum als helle, in Fließrichtung gezogene Flecken auf klarem, dunklem Grund.
function stroemungsBild(schaum) {
	const W = 256, c = document.createElement('canvas'); c.width = c.height = W; const x = c.getContext('2d');
	x.clearRect(0, 0, W, W);
	if (!schaum) { // Wasserfläche: ruhige dunkle Töne mit leichten Wellenstreifen
		x.fillStyle = 'rgb(92,58,28)'; x.fillRect(0, 0, W, W);
		for (let i = 0; i < 140; i++) { const px = Math.random() * W, py = Math.random() * W, l = 20 + Math.random() * 60, k = Math.random(); x.strokeStyle = k < 0.5 ? 'rgba(120,135,125,0.16)' : 'rgba(10,14,10,0.2)'; x.lineWidth = 1 + Math.random() * 2.5; for (const d of [0, -W, W]) { x.beginPath(); x.moveTo(px + d, py); x.lineTo(px + d + l, py + (Math.random() - 0.5) * 3); x.stroke(); } }
	} else {
		for (let i = 0; i < 260; i++) {
			const px = Math.random() * W, py = Math.random() * W, l = 14 + Math.random() * 70, b = 2 + Math.random() * 6, a = 0.25 + Math.random() * 0.6;
			for (const d of [0, -W, W]) for (const e of [0, -W, W]) { const g = x.createRadialGradient(px + d + l / 2, py + e, 0, px + d + l / 2, py + e, l / 2); g.addColorStop(0, `rgba(250,252,250,${a})`); g.addColorStop(1, 'rgba(250,252,250,0)'); x.save(); x.translate(px + d + l / 2, py + e); x.scale(1, b / (l / 2)); x.translate(-(px + d + l / 2), -(py + e)); x.fillStyle = g; x.beginPath(); x.arc(px + d + l / 2, py + e, l / 2, 0, 6.2832); x.fill(); x.restore(); }
		}
	}
	const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.geteilt = true; return t;
}

export class Bach {
	constructor(welt) {
		this.w = welt; const P = ILSE_OBEN, n = this.n = P.length / 2;
		this.x = new Float32Array(n); this.z = new Float32Array(n); this.s = new Float32Array(n); this.b = new Float32Array(n);
		for (let i = 0; i < n; i++) { this.x[i] = P[i * 2]; this.z[i] = P[i * 2 + 1]; if (i) this.s[i] = this.s[i - 1] + Math.hypot(this.x[i] - this.x[i - 1], this.z[i] - this.z[i - 1]); }
		const L = this.s[n - 1] || 1; for (let i = 0; i < n; i++) this.b[i] = 2.6 + 3.4 * Math.pow(this.s[i] / L, 0.8); // Breite: oben 2,6 m, am Harzrand 6 m
		this.je = new Map(); // Kachel → Indexliste
		for (let i = 0; i < n; i++) { const k = nr(Math.floor(this.x[i] / 250), Math.floor(this.z[i] / 250)); (this.je.get(k) || this.je.set(k, []).get(k)).push(i); }
		this.grid = new Map(); for (let i = 0; i < n; i++) { const k = Math.floor(this.x[i] / 40) * 100003 + Math.floor(this.z[i] / 40); (this.grid.get(k) || this.grid.set(k, []).get(k)).push(i); }
		this.stoff = null; this.gef = null;
	}
	hatKachel(t) { return this.je.has(t.nr) || this.je.has(nr(t.i - 1, t.j)) || this.je.has(nr(t.i + 1, t.j)) || this.je.has(nr(t.i, t.j - 1)) || this.je.has(nr(t.i, t.j + 1)); }
	baueStoff() {
		const wasser = new THREE.MeshLambertMaterial({ map: stroemungsBild(false), color: 0xd8a070, transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
		const schaum = new THREE.MeshLambertMaterial({ map: stroemungsBild(true), transparent: true, vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
		for (const m of [wasser, schaum]) { m.userData.geteilt = true; m.userData.keinSchnee = true; m.map.repeat.set(1, 1); }
		wasser.map.userData.geteilt = schaum.map.userData.geteilt = true;
		this.stoff = { wasser, schaum };
	}
	// Gefälle (m/m) an Punkt i aus den Spielhöhen
	gefaelle(i) { const w = this.w, a = Math.max(0, i - 2), c = Math.min(this.n - 1, i + 2), d = Math.max(1, this.s[c] - this.s[a]); return Math.max(0, (w.hoehe(this.x[a], this.z[a]) - w.hoehe(this.x[c], this.z[c])) / d); }
	// Wasserband der Kachel; liefert die Punktindizes im Kachelbereich (für Blöcke)
	baue(t) {
		const w = this.w, idx = this.je.get(t.nr); if (!idx?.length) return null;
		if (!this.stoff) this.baueStoff();
		const meshes = [], a0 = idx[0], b0 = idx[idx.length - 1];
		// zusammenhängende Läufe (Indizes folgen aufeinander); je Lauf ein Band, an beiden Enden ein Punkt dazu (Anschluss)
		let lauf = [idx[0]]; const laeufe = [lauf]; for (let k = 1; k < idx.length; k++) { if (idx[k] === idx[k - 1] + 1) lauf.push(idx[k]); else laeufe.push(lauf = [idx[k]]); }
		const pos = [], nor = [], uv = [], col = [], ind = []; let vo = 0;
		for (const L of laeufe) {
			const i0 = Math.max(0, L[0] - 1), i1 = Math.min(this.n - 1, L[L.length - 1] + 1), n0 = vo;
			for (let i = i0; i <= i1; i++) {
				const a = Math.max(0, i - 1), c = Math.min(this.n - 1, i + 1), dx = this.x[c] - this.x[a], dz = this.z[c] - this.z[a], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
				const g = this.gefaelle(i), y = w.hoehe(this.x[i], this.z[i]) + 0.05, br = this.b[i] * (g > 0.2 ? 0.8 : 1) * (0.85 + 0.3 * streu(i, 1, 90)), schaumA = 0.28 + 0.72 * smooth(0.03, 0.16, g);
				for (const sg of [-1, 1]) { pos.push(this.x[i] + nx * br * 0.5 * sg, y, this.z[i] + nz * br * 0.5 * sg); nor.push(0, 1, 0); uv.push(this.s[i] / 7, sg > 0 ? 1 : 0); col.push(1, 1, 1, schaumA * (0.75 + 0.25 * streu(i, 2, 90))); }
				if (i > i0) { const o = vo; ind.push(o - 2, o - 1, o, o - 1, o + 1, o); }
				vo += 2;
			}
		}
		if (!pos.length || !this.eigenesBand) return { meshes, punkte: idx }; // das Wasser zeichnet welt_amt.js aus den Kacheldaten (liegt im Bett, fällt stetig); hier kommen nur Ton und Blöcke her
		const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ind);
		// Wasser der Welt (welt_amt.js 'wasser-tief'): dort werden Bergbäche mit Gefälle zu braunem Moorwasser mit fließendem Schaum
		const m1 = new THREE.Mesh(geo, w.S.wasser); m1.name = 'harz-bach'; m1.renderOrder = 2; m1.receiveShadow = true;
		for (const m of [m1]) { m.frustumCulled = true; geo.computeBoundingSphere(); w.ziel.add(m); meshes.push(m); }
		void a0; void b0;
		return { meshes, punkte: idx };
	}
	// Strömung: Muster wandert flussab (Aufruf je Bild)
	update(dt) { if (!this.stoff) return; const k = dt * 0.55; this.stoff.wasser.map.offset.x -= k * 0.8; this.stoff.schaum.map.offset.x -= k * 1.35; }
	// Nähe zum Bach (0…1) für Ton: 1 am Ufer, 0 ab 45 m
	naehe(x, z) {
		let best = 1e9; const cx = Math.floor(x / 40), cz = Math.floor(z / 40);
		for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = this.grid.get((cx + a) * 100003 + cz + b); if (l) for (const i of l) best = Math.min(best, Math.hypot(this.x[i] - x, this.z[i] - z)); }
		return best > 45 ? 0 : Math.pow(1 - best / 45, 1.5);
	}
}
