// Burgberg-Seilbahn Bad Harzburg (Pendelbahn von 1930, 481 m, 186 m Höhenunterschied): Tragseile, Zugseil und zwei Kabinen, die wirklich fahren.
// Die Stationen und Gitterstützen stehen als Sonderbauten in daten/sonderbauten_ni_b.json (werkzeug/sonderbauten_ni_b.py, Feld "seilbahn" = Seillinie);
// hier entsteht nur das Bewegte. Die Kabinenlage kommt aus der Uhr (Date.now()), damit alle Mitspieler dasselbe sehen – kein Netzverkehr nötig.
// Fahrplan: 40 s Halt unten, 150 s Fahrt hinauf (6 s Anfahren/Bremsen), 40 s Halt oben, 150 s hinunter = 380 s. Gegenverkehr: die zweite Kabine ist genau gegenläufig.
// Prüfschalter: ?bahnzeit=<Sekunden> friert die Uhr ein (nur für Bilder). Fahren mit der Bahn ist nicht gebaut (Idee für später).
import * as THREE from 'three';

const T_HALT = 40, T_FAHRT = 150, T_ANF = 6, ZYKLUS = 2 * (T_HALT + T_FAHRT);
const C = h => new THREE.Color(h);

// Kleiner Bauer für Farbgitter (flach schattiert, Ecken mit Farbe)
class Netz {
	constructor() { this.p = []; this.n = []; this.c = []; }
	tri(a, b, c, col) {
		const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
		let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
		for (const q of [a, b, c]) { this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); }
	}
	quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
	// Vielseitiger Stumpf um die y-Achse (Achteck für die Kabine): Radius r0 bei y0, r1 bei y1, n Ecken, Drehung w0
	stumpf(n, r0, r1, y0, y1, col, w0 = 0, deckel = false, cx = 0, cz = 0) {
		const P = (k, r, y) => [cx + Math.cos(w0 + k / n * Math.PI * 2) * r, y, cz + Math.sin(w0 + k / n * Math.PI * 2) * r];
		for (let k = 0; k < n; k++) {
			this.quad(P(k, r0, y0), P(k + 1, r0, y0), P(k + 1, r1, y1), P(k, r1, y1), col);
			if (deckel) this.tri([cx, y1, cz], P(k + 1, r1, y1), P(k, r1, y1), col);
		}
	}
	kasten(x, y, z, bx, by, bz, col) { // Mitte (x, y, z), Seiten bx × by × bz
		const X = bx / 2, Y = by / 2, Z = bz / 2, P = (i, j, k) => [x + i * X, y + j * Y, z + k * Z];
		const f = [[P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1)], [P(1, -1, 1), P(-1, -1, 1), P(-1, 1, 1), P(1, 1, 1)], [P(-1, -1, 1), P(-1, -1, -1), P(-1, 1, -1), P(-1, 1, 1)],
			[P(1, -1, -1), P(1, -1, 1), P(1, 1, 1), P(1, 1, -1)], [P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1)], [P(-1, -1, 1), P(1, -1, 1), P(1, -1, -1), P(-1, -1, -1)]];
		for (const q of f) this.quad(...q, col);
	}
	stab(a, b, w, col) { // Vierkantstab zwischen zwei Punkten
		const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); if (l < 1e-4) return;
		d[0] /= l; d[1] /= l; d[2] /= l; const h = Math.abs(d[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
		let u = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]]; const ul = Math.hypot(...u); u = u.map(v => v / ul * w / 2);
		const v = [(d[1] * u[2] - d[2] * u[1]), (d[2] * u[0] - d[0] * u[2]), (d[0] * u[1] - d[1] * u[0])], vl = Math.hypot(...v), vv = v.map(q => q / vl * w / 2);
		const E = (p, s, t) => [p[0] + u[0] * s + vv[0] * t, p[1] + u[1] * s + vv[1] * t, p[2] + u[2] * s + vv[2] * t];
		const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
		for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(E(a, ...ring[i]), E(a, ...ring[j]), E(b, ...ring[j]), E(b, ...ring[i]), col); }
	}
	mesh(mat) {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
		return new THREE.Mesh(g, mat);
	}
}

// Weg s (0 unten … 1 oben) der Kabine A zur Uhrzeit t (Sekunden); Kabine B fährt gegenläufig (1 − s)
function wegA(t) {
	const p = ((t % ZYKLUS) + ZYKLUS) % ZYKLUS, v = T_FAHRT, a = T_ANF, vmax = 1 / (v - a); // Trapez: Anfahren a, Fahren, Bremsen a
	const fahrt = x => x <= a ? 0.5 * vmax * x * x / a : x >= v - a ? 1 - 0.5 * vmax * (v - x) * (v - x) / a : vmax * (x - a / 2);
	if (p < T_HALT) return 0;
	if (p < T_HALT + v) return fahrt(p - T_HALT);
	if (p < 2 * T_HALT + v) return 1;
	return 1 - fahrt(p - 2 * T_HALT - v);
}

export class Burgbergbahn {
	constructor(welt, d) {
		this.welt = welt; this.d = d; this.gruppe = new THREE.Group(); this.gruppe.name = 'burgbergbahn'; this.bereit = false; this.kabinen = [];
		const f = new URLSearchParams(location.search).get('bahnzeit'); this.fest = f != null && f !== '' ? +f : null;
		this.baue();
	}
	zeit() { return this.fest != null ? this.fest : Date.now() / 1000; }

	// Stützstellen der Seillinie: [x, y_nhn] (Halt unten, Stützen, Halt oben)
	knoten() {
		const d = this.d, k = [[d.tal_x_halt, d.a.nhn_halt]];
		for (const s of d.stuetzen) k.push([s.x, s.y]);
		k.push([d.berg_x_halt, d.b.nhn_halt]); return k;
	}
	// Seilhöhe (m ü. NHN) bei x mit Durchhang je Feld (Parabel, ca. 1/90 der Spannweite)
	seilY(x) {
		const k = this.kn; let i = 0; while (i < k.length - 2 && x > k[i + 1][0]) i++;
		const [x0, y0] = k[i], [x1, y1] = k[i + 1], t = Math.max(0, Math.min(1, (x - x0) / (x1 - x0))), L = x1 - x0;
		return y0 + (y1 - y0) * t - 4 * (L / 90) * t * (1 - t) * (i === 0 || i === k.length - 2 ? 0.5 : 1);
	}
	seilZ(x, j) { const d = this.d; return d.z0 + (x - d.x0) * (d.z1 - d.z0) / (d.x1 - d.x0) + j * d.spur; } // j = −1 / +1: nördliche / südliche Spur

	baue() {
		const d = this.d, h0 = this.welt.h0; this.kn = this.knoten(); const kn = this.kn;
		// ---- Seile: Tragseile je Spur (zwei dicht nebeneinander), Zugseil in der Mitte; dünne Vierkantstäbe in kurzen Stücken
		const seil = new Netz(), grau = C('#4b4f52'), blank = C('#7d8285');
		const x0 = kn[0][0], x1 = kn[kn.length - 1][0], N = Math.ceil((x1 - x0) / 4);
		for (let i = 0; i < N; i++) {
			const xa = x0 + (x1 - x0) * i / N, xb = x0 + (x1 - x0) * (i + 1) / N;
			for (const j of [-1, 1]) for (const o of [-0.22, 0.22]) seil.stab([xa, this.seilY(xa) - h0, this.seilZ(xa, j) + o], [xb, this.seilY(xb) - h0, this.seilZ(xb, j) + o], 0.1, blank);
			seil.stab([xa, this.seilY(xa) - h0 - 1.6, this.seilZ(xa, 0)], [xb, this.seilY(xb) - h0 - 1.6, this.seilZ(xb, 0)], 0.05, grau);
		}
		const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.5, side: THREE.DoubleSide });
		this.seile = seil.mesh(mat); this.seile.frustumCulled = true; this.seile.castShadow = true; this.gruppe.add(this.seile);
		// ---- Kabine (gemeinsame Geometrie, zwei Instanzen): Achteck-Kabine, Fensterband, Laufwerk mit Rädern
		const koerper = new Netz(), glas = new Netz(), R = 1.78;
		const CREME = C('#e8e3d3'), ROT = C('#7c2f2c'), GRUEN = C('#3b6b52'), STAHL = C('#5d6367'), DUNKEL = C('#2d3033'), BODEN = C('#4a4d50');
		const w0 = Math.PI / 8;
		koerper.stumpf(8, 0.45, R * 0.92, -1.45, -2.0, GRUEN, w0, true);                // gewölbtes Dach (grün, wie auf den Fotos)
		koerper.stumpf(8, R * 0.92, R + 0.04, -2.0, -2.14, ROT, w0);                    // roter Rand
		koerper.stumpf(8, R + 0.04, R, -2.14, -2.28, CREME, w0);
		// Fensterband: acht Felder Glas, dazwischen cremefarbene Pfosten
		for (let k = 0; k < 8; k++) {
			const a0 = w0 + k / 8 * Math.PI * 2, a1 = w0 + (k + 1) / 8 * Math.PI * 2, am = (a0 + a1) / 2;
			const P = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
			glas.quad(P(a0 + 0.07, R - 0.01, -2.28), P(a1 - 0.07, R - 0.01, -2.28), P(a1 - 0.07, R - 0.01, -3.32), P(a0 + 0.07, R - 0.01, -3.32), C('#1c2a36'));
			koerper.kasten(Math.cos(a0) * (R - 0.04), -2.8, Math.sin(a0) * (R - 0.04), 0.14, 1.06, 0.14, CREME);
			void am;
		}
		koerper.stumpf(8, R, R, -3.32, -3.82, CREME, w0);                                // Brüstung
		koerper.stumpf(8, R + 0.03, R + 0.03, -3.62, -3.82, ROT, w0);                    // roter Sockelstreifen
		koerper.stumpf(8, R, R * 0.85, -3.82, -4.02, DUNKEL, w0, true);                  // Boden
		koerper.stumpf(8, R * 0.85, R * 0.85, -4.02, -4.1, BODEN, w0, true);
		// Laufwerk: Rollenbock auf dem Seil, Hängearm (A-Form) zum Dach
		koerper.kasten(0, 0.0, 0, 0.9, 0.3, 0.7, STAHL); koerper.kasten(0, -0.18, 0, 0.4, 0.3, 1.2, DUNKEL);
		for (const s of [-1, 1]) { koerper.stab([0, -0.25, s * 0.5], [0, -1.5, s * 0.15], 0.1, STAHL); koerper.stab([0, 0.0, s * 0.55], [0, 0.0, s * 0.55], 0.1, STAHL); }
		koerper.stab([0, -0.25, 0], [0, -1.5, 0], 0.16, STAHL);
		for (const s of [-1, 1]) for (const o of [-0.22, 0.22]) koerper.kasten(s * 0.0, 0.1, s * 0.0 + 0, 0.01, 0.01, 0.01, STAHL);
		const mk = (netz, mat2) => netz.mesh(mat2);
		this.matK = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide });
		this.matG = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.15, metalness: 0.5, emissive: 0xffd48a, emissiveIntensity: 0, side: THREE.DoubleSide });
		this.geoK = mk(koerper, this.matK).geometry; this.geoG = mk(glas, this.matG).geometry;
		for (const j of [-1, 1]) {
			const g = new THREE.Group(), k = new THREE.Mesh(this.geoK, this.matK), gl = new THREE.Mesh(this.geoG, this.matG);
			k.castShadow = true; g.add(k, gl); g.name = 'seilbahn-kabine' + j; this.gruppe.add(g); this.kabinen.push({ g, j });
		}
		this.welt.scene.add(this.gruppe); this.bereit = true; this.update();
	}

	update() {
		if (!this.bereit) return;
		const kam = this.welt.camera.position, h0 = this.welt.h0, d = this.d, mx = (d.tal_x_halt + d.berg_x_halt) / 2, mz = d.z0;
		const nah = Math.hypot(kam.x - mx, kam.z - mz) < 1100;
		this.gruppe.visible = nah; if (!nah) return;
		const t = this.zeit(), sA = wegA(t);
		for (const k of this.kabinen) {
			const s = k.j < 0 ? sA : 1 - sA, x = d.tal_x_halt + (d.berg_x_halt - d.tal_x_halt) * s;
			k.g.position.set(x, this.seilY(x) - h0, this.seilZ(x, k.j));
			// Kabine hängt ruhig; beim Anfahren/Bremsen schwingt sie ein wenig längs der Seilrichtung
			const dx = 1.0, y1 = this.seilY(x - dx), y2 = this.seilY(x + dx); k.g.rotation.z = Math.atan2(y2 - y1, 2 * dx) * 0.0;
		}
		const an = THREE.MathUtils.clamp((this.welt.S?.laterne?.emissiveIntensity || 0) / 3.2, 0, 1); this.matG.emissiveIntensity = an * 1.1;
	}
	// für Tests / Karte: Lage der Kabinen
	lage() { const t = this.zeit(), s = wegA(t); return { a: s, b: 1 - s, t }; }
}
