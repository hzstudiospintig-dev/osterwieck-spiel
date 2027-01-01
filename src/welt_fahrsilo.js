// Fahrsilos (31.12.2026): landwirtschaftliche Silagekammern aus Beton statt flacher 3,3-m-„Hallen“ des amtlichen Gebäudemodells.
// Daten: daten/stadt/fahrsilos.json (werkzeug/fahrsilos_erzeuge.py, aus dem Luftbild abgemessen). Je Silo: Kammern k = [ax, az, bx, bz, Breite, Wandhöhe, f, d, f2, H, Hr, o]
// (A = geschlossenes Ende, B = offene Seite; f = gefüllter Anteil der Länge ab A, d = 0 offene Silage / 1 weiße / 2 schwarze Folie mit Altreifen / 3 schwarze Folie, f2 = Ende der Reste-Zone,
// H = Haufenhöhe Mitte, Hr = Höhe der Reste, o = 0 beidseitig geschlossen) und Wände w = [x0, z0, x1, z1, Höhe, Dicke unten, Kammer].
// Aufbau: Nah (je nach Stufe 230–1050 m + Radius) je Silo EIN zusammengefasstes Netz (Boden, Wände, Haufen, Anschnitt) und EIN InstancedMesh für die Reifen; wird gebaut, wenn man näher kommt, und wieder abgebaut.
// Auf jeder Stufe sind alle Teile da, nur gröber (größere Rasterfelder, weniger Seiten an den Reifen). Alles deterministisch, für alle Mitspieler gleich.
// Kollision: Wände (Trapez, oben schmaler) und Anschnittflächen über welt.blockiert; boden() liefert Betonboden und Haufenoberfläche (Folie: man kann hinaufsteigen und stehen).
// Einhängen (welt_amt.js): import { Fahrsilo } …; `this.fahrsilo = new Fahrsilo(this); await this.fahrsilo.lade();` (hängt boden/blockiert selbst ein), `this.ruf('fahrsilo', kam)` in update(),
// `this.fahrsilo?.bereinige(t, d)` in bauAblauf (Bäume, Büsche, Autos auf dem Silo weg).
import * as THREE from 'three';
import { B as BEL } from './fahrzeuge/untergrund.js';

const N = 'daten/stadt/fahrsilos.json';
const STUFE = {
	minimal: { nah: 230, q: 4.0, schatten: 0, rs: [4, 5], tb: 0.6 },
	niedrig: { nah: 330, q: 3.0, schatten: 0, rs: [4, 6], tb: 0.8 },
	mittel: { nah: 480, q: 2.2, schatten: 160, rs: [5, 8], tb: 1.0 },
	hoch: { nah: 700, q: 1.8, schatten: 260, rs: [6, 8], tb: 1.0 },
	ultra: { nah: 1050, q: 1.5, schatten: 360, rs: [6, 10], tb: 1.0 },
};
const hash = (a, b, c = 0) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s); };
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;
const mul = (c, f) => [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
const BETON = [0.50, 0.50, 0.49], BETON_DUNKEL = [0.31, 0.31, 0.30], BETON_OBEN = [0.60, 0.62, 0.70], BODEN = [0.46, 0.50, 0.74];   // Flächen nach oben bekommen warmes Sonnenlicht: etwas bläulicher, damit Beton grau wirkt
const SILAGE = [[0.36, 0.32, 0.15], [0.43, 0.37, 0.19], [0.30, 0.27, 0.13], [0.47, 0.41, 0.22]], REST = [[0.28, 0.22, 0.12], [0.34, 0.27, 0.15], [0.22, 0.19, 0.11]];
const WEISS = [0.80, 0.90, 1.0], SCHWARZ = [0.075, 0.08, 0.085], ANSCHNITT = [[0.64, 0.50, 0.27], [0.58, 0.44, 0.22], [0.70, 0.56, 0.32]];

class Netz {
	constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; this.n = 0; }
	ecke(p, n, c) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.col.push(c[0], c[1], c[2]); return this.n++; }
	// Viereck mit je eigener Normale und Farbe je Ecke (c = eine Farbe oder vier)
	vier(p, n, c) { const i = p.map((q, k) => this.ecke(q, Array.isArray(n[0]) ? n[k] : n, Array.isArray(c[0]) ? c[k] : c)); this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]); }
	geo() {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setIndex(this.idx); g.userData.geteilt = false; g.computeBoundingSphere(); return g;
	}
}
const norm = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

export class Fahrsilo {
	constructor(welt) { this.welt = welt; this.bereit = false; this.s = []; this.gruppe = null; this.stufe = ''; this.ort = new THREE.Vector3(1e9, 0, 1e9); this.zeit = 0; this.sperrZ = new Map(); this.mat = null; this.zk = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096); }

	async lade() {
		let d;
		try { const a = await fetch(N); if (!a.ok) return; d = await a.json(); } catch (e) { console.warn('Fahrsilo', e); return; }
		this.s = d.s.map((o, i) => {
			const k = o.k.map(([ax, az, bx, bz, w, hw, f, dd, f2, H, Hr, op]) => {
				const L = Math.hypot(bx - ax, bz - az), eux = (bx - ax) / L, euz = (bz - az) / L;
				return { ax, az, bx, bz, w, hw, f, d: dd, f2, H, Hr, o: op, L, eux, euz, evx: -euz, evz: eux, a: 0, b: 0 };
			});
			return { i, x: o.x, z: o.z, r: o.r, k, w: o.w.map(([x0, z0, x1, z1, h, t, ci]) => ({ x0, z0, x1, z1, h, t, ci })), prep: false, mesh: null, reifen: null };
		});
		const alt = this.welt.blockiert.bind(this.welt), altB = this.welt.boden.bind(this.welt);
		this.welt.blockiert = (x, z, r = 0.35, y) => this.blockiert(x, z, r, y) || alt(x, z, r, y);
		this.welt.boden = (x, z, y, weit) => this.boden(x, z, y) || altB(x, z, y, weit);
		this.gruppe = new THREE.Group(); this.gruppe.name = 'fahrsilo'; this.welt.scene.add(this.gruppe);
		this.bereit = true;
	}

	// ---------- Kachel-Bereinigung: Bäume, Büsche und geparkte Autos auf dem Silo ----------
	bereinige(t, d) {
		if (!this.bereit) return;
		const K = this.welt.K, x0 = t.i * K, z0 = t.j * K, nah = this.s.filter(s => s.x + s.r > x0 && s.x - s.r < x0 + K && s.z + s.r > z0 && s.z - s.r < z0 + K);
		if (!nah.length) return;
		const drin = (x, z) => nah.some(s => s.k.some(c => { const u = (x - c.ax) * c.eux + (z - c.az) * c.euz, v = (x - c.ax) * c.evx + (z - c.az) * c.evz; return u > -2.2 && u < c.L + 1.5 && Math.abs(v) < c.w / 2 + 1.9; }));
		const siebe = (liste, breite) => {
			if (!liste || !liste.length || typeof liste[0] !== 'number') return liste;
			const neu = [];
			for (let n = 0; n < liste.length; n += breite) if (!drin(x0 + liste[n] / 10, z0 + liste[n + 1] / 10)) for (let q = 0; q < breite; q++) neu.push(liste[n + q]);
			return neu;
		};
		d.baeume = siebe(d.baeume, 5); d.buesche = siebe(d.buesche, 3); d.autos = siebe(d.autos, 7);
	}

	// ---------- Höhen: Bodenebene je Kammer (erst, wenn die Kacheln stehen) ----------
	fertig(x, z) { const w = this.welt, K = w.K, t = w.kacheln.get((Math.floor(x / K) + 512) * 1024 + (Math.floor(z / K) + 512)); return !!t && t.zustand === 'da'; }
	bereite(s) {
		if (s.prep) return true;
		if (!s.k.every(c => this.fertig(c.ax, c.az) && this.fertig(c.bx, c.bz)) || !this.fertig(s.x, s.z)) return false;
		const h = this.welt.hoehe.bind(this.welt);
		for (const c of s.k) {
			const n = Math.max(2, Math.ceil(c.L / 6)), q = [-0.35, 0, 0.35]; let ha = 0, hb = 0; const P = [];
			for (let i = 0; i <= n; i++) for (const v of q) { const u = c.L * i / n, y = h(c.ax + c.eux * u + c.evx * v * c.w, c.az + c.euz * u + c.evz * v * c.w); P.push([u, y]); if (i === 0) ha += y / 3; if (i === n) hb += y / 3; }
			const b = klemme((hb - ha) / c.L, -0.035, 0.035); let a = ha, off = -1e9; // Gefälle höchstens 3,5 %
			for (const [u, y] of P) off = Math.max(off, y - (a + b * u));
			c.a = a + off + 0.04; c.b = b;
		}
		s.prep = true; this.baueSperren(s); return true;
	}
	fy(c, u) { return c.a + c.b * u; }
	// Haufenhöhe über dem Boden an (u, v) in der Kammer (0 = keine Füllung)
	haufen(c, u, v) {
		const uf = c.f * c.L, half = c.w / 2;
		if (c.f > 0 && u <= uf) {
			const q = Math.max(0, 1 - (v / half) ** 2), e = Math.min(c.hw - 0.12, c.H * 0.85);
			let hh = e + (c.H - e) * q;
			if (c.f > 0.999 && c.o !== 0) { const sl = Math.min(5, c.L * 0.22); if (u > c.L - sl) hh *= Math.max(0, (c.L - u) / sl); }
			return hh;
		}
		if (c.f2 > c.f && u <= c.f2 * c.L) {
			const u0 = c.f * c.L, u1 = c.f2 * c.L, rand = Math.min(1, (u - u0) / 1.5 + 0.35, (u1 - u) / 1.5);
			const nz = 0.55 + 0.45 * (Math.sin(u * 0.9 + v * 0.7) * 0.5 + Math.sin(u * 0.37 - v * 1.3 + 1.7) * 0.5);
			return Math.max(0.04, c.Hr * nz * Math.max(0.2, rand) * Math.max(0.3, 1 - Math.abs(v) / half * 0.5));
		}
		return 0;
	}

	// ---------- Kollision ----------
	baueSperren(s) {
		const ZELL = 16, zk = this.zk; s.sp = [];
		const trage = e => {
			s.sp.push(e);
			for (let cx = Math.floor((Math.min(e.ax, e.bx) - e.r - 1) / ZELL); cx <= Math.floor((Math.max(e.ax, e.bx) + e.r + 1) / ZELL); cx++) for (let cz = Math.floor((Math.min(e.az, e.bz) - e.r - 1) / ZELL); cz <= Math.floor((Math.max(e.az, e.bz) + e.r + 1) / ZELL); cz++) { const k = zk(cx, cz); let l = this.sperrZ.get(k); if (!l) this.sperrZ.set(k, l = []); l.push(e); }
		};
		for (const w of s.w) { const c = s.k[w.ci]; trage({ ax: w.x0, az: w.z0, bx: w.x1, bz: w.z1, r: w.t * 0.42, c, h: w.h }); }
		// Anschnittfläche: senkrechte Wand quer durch die Kammer, solange der Haufen höher als die Stufe ist
		for (const c of s.k) if (c.f > 0.02 && c.f < 0.999) { const u = c.f * c.L, h = this.haufen(c, u, 0), m = [c.ax + c.eux * u, c.az + c.euz * u]; if (h > 0.5) trage({ ax: m[0] - c.evx * c.w / 2, az: m[1] - c.evz * c.w / 2, bx: m[0] + c.evx * c.w / 2, bz: m[1] + c.evz * c.w / 2, r: 0.2, c, hoch: 0, flaeche: true, u }); }
	}
	blockiert(x, z, r, y) {
		if (!this.bereit) return null;
		const l = this.sperrZ.get(this.zk(Math.floor(x / 16), Math.floor(z / 16))); if (!l) return null;
		for (const e of l) {
			const dx = e.bx - e.ax, dz = e.bz - e.az, f = klemme(((x - e.ax) * dx + (z - e.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
			if (Math.hypot(x - e.ax - dx * f, z - e.az - dz * f) - e.r >= r) continue;
			const c = e.c, u = e.flaeche ? e.u : ((e.ax + dx * f - c.ax) * c.eux + (e.az + dz * f - c.az) * c.euz), fl = this.fy(c, klemme(u, 0, c.L));
			const top = e.flaeche ? fl + this.haufen(c, e.u - 0.05, 0) : fl + e.h;
			if (y !== undefined && y !== null && y > top + 0.25) continue;
			if (y !== undefined && y !== null && y < fl - 3) continue;
			return { zaun: true, top, oben: top, art: 'l', seg: { um: false }, umfahrbar: false };
		}
		return null;
	}
	boden(x, z, y) {
		if (!this.bereit || !(y > -500)) return null;
		for (const s of this.s) {
			if (Math.abs(x - s.x) > s.r || Math.abs(z - s.z) > s.r || Math.hypot(x - s.x, z - s.z) > s.r) continue;
			if (!s.prep && !this.bereite(s)) continue;
			for (const c of s.k) {
				const u = (x - c.ax) * c.eux + (z - c.az) * c.euz, v = (x - c.ax) * c.evx + (z - c.az) * c.evz;
				if (u < 0 || u > c.L + 0.3 || Math.abs(v) > c.w / 2) continue;
				const fl = this.fy(c, Math.min(u, c.L)), hh = this.haufen(c, u, v), top = fl + hh;
				if (hh > 0 && top <= y + 1.4) return { y: top + 0.02, b: c.f2 > 0 && u > c.f * c.L ? BEL.ACKER : BEL.WIESE };
				if (fl > y + 2.0) return null;
				return { y: fl, b: BEL.PLATTENWEG };
			}
		}
		return null;
	}

	// ---------- Stoffe ----------
	stoffe() {
		if (this.mat) return;
		const mk = (Mat, o) => { const m = new Mat(o); m.userData.geteilt = true; return m; };
		this.mat = mk(THREE.MeshLambertMaterial, { vertexColors: true, side: THREE.DoubleSide });
		this.reifenMat = mk(THREE.MeshLambertMaterial, { color: 0x1d1d1e });
		this.reifenGeo = {};
	}
	reifenForm(rs) { const k = rs.join('_'); if (!this.reifenGeo[k]) { const g = new THREE.TorusGeometry(0.3, 0.115, rs[0], rs[1]); g.rotateX(-Math.PI / 2); g.userData.geteilt = true; this.reifenGeo[k] = g; } return this.reifenGeo[k]; }

	// ---------- Netz eines Silos ----------
	baue(s, S) {
		const n = new Netz(), w = this.welt, reifen = [];
		for (let ci = 0; ci < s.k.length; ci++) this.baueKammer(n, s, s.k[ci], ci, S, reifen);
		for (const wa of s.w) this.baueWand(n, s, wa);
		const m = new THREE.Mesh(n.geo(), this.mat); m.userData.ls = 1; m.frustumCulled = true; m.castShadow = S.schatten > 0; m.receiveShadow = false;
		this.gruppe.add(m); s.mesh = m;
		if (reifen.length) {
			const im = new THREE.InstancedMesh(this.reifenForm(S.rs), this.reifenMat, reifen.length); const m4 = new THREE.Matrix4();
			reifen.forEach((r, k) => { m4.fromArray(r); im.setMatrixAt(k, m4); }); im.instanceMatrix.needsUpdate = true; im.frustumCulled = true; im.userData.ls = 1; im.castShadow = false; im.receiveShadow = false;
			im.computeBoundingSphere?.(); this.gruppe.add(im); s.reifen = im;
		}
	}
	baueKammer(n, s, c, ci, S, reifen) {
		const P = (u, v, y) => [c.ax + c.eux * u + c.evx * v, y, c.az + c.euz * u + c.evz * v], half = c.w / 2, L = c.L, q = S.q;
		// Betonboden in Platten
		const nu = Math.max(1, Math.round((L + 0.5) / 6)), nv = Math.max(1, Math.round(c.w / 5));
		for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
			const u0 = (L + 0.5) * i / nu, u1 = (L + 0.5) * (i + 1) / nu, v0 = -half + c.w * j / nv, v1 = -half + c.w * (j + 1) / nv, t = 0.93 + 0.12 * hash(s.x + i, s.z + j, ci), col = mul(BODEN, t);
			n.vier([P(u0, v0, this.fy(c, u0)), P(u1, v0, this.fy(c, u1)), P(u1, v1, this.fy(c, u1)), P(u0, v1, this.fy(c, u0))], [0, 1, 0], col);
		}
		// Haufen (offene Silage, Folie) und Reste
		const uEnde = Math.max(c.f, c.f2) * L;
		if (uEnde > 0.5) {
			const mu = Math.max(2, Math.ceil(uEnde / q)), mv = Math.max(3, Math.ceil(c.w / q)), foil = c.d === 1 || c.d === 2 || c.d === 3;
			const hy = (u, v) => this.fy(c, u) + this.haufen(c, u, v);
			const nrm = (u, v) => { const e = 0.4, hx = hy(u + e, v) - hy(u - e, v), hz = hy(u, v + e) - hy(u, v - e), a = [c.eux * -hx / (2 * e) * 1, 1, c.euz * -hx / (2 * e)]; const bz = [c.evx * -hz / (2 * e), 0, c.evz * -hz / (2 * e)]; const x = a[0] + bz[0], y = 1, z = a[2] + bz[2], l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
			for (let i = 0; i < mu; i++) {
				const u0 = uEnde * i / mu, u1 = uEnde * (i + 1) / mu, um = (u0 + u1) / 2, inHaufen = um <= c.f * L;
				for (let j = 0; j < mv; j++) {
					const v0 = -half + c.w * j / mv, v1 = -half + c.w * (j + 1) / mv, vm = (v0 + v1) / 2, h4 = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
					if (this.haufen(c, um, vm) <= 0.02 && !inHaufen) continue;
					let col;
					if (!inHaufen) col = mul(REST[Math.floor(hash(um, vm, 3) * REST.length)], 0.9 + 0.2 * hash(um, vm, 4));
					else if (c.d === 0) { const r = hash(Math.round(um * 1.3), Math.round(vm * 1.3), 5); col = mul(SILAGE[Math.floor(r * SILAGE.length)], 0.85 + 0.3 * hash(um, vm, 6)); if (Math.abs(vm) > half - 1.0) col = mul(col, 0.8); }
					else {
						const band = Math.floor(um / 3.6) % 2, g = c.d === 1 ? WEISS : SCHWARZ, rand = Math.abs(vm) > half - 0.9;
						col = c.d === 1 ? mul(g, (band ? 0.93 : 1.0) * (0.94 + 0.08 * hash(um, vm, 7)) * (rand ? 0.8 : 1)) : [g[0] * (band ? 1.5 : 1.0) * (0.9 + 0.2 * hash(um, vm, 7)), g[1] * (band ? 1.5 : 1.0), g[2] * (band ? 1.5 : 1.0)];
						if (Math.abs(um - Math.round(um / 3.6) * 3.6) < q * 0.5 && i % 2 === 0 && c.d !== 1) col = [col[0] * 1.5 + 0.02, col[1] * 1.5 + 0.02, col[2] * 1.5 + 0.02];
					}
					n.vier(h4.map(([u, v]) => P(u, v, hy(u, v))), h4.map(([u, v]) => nrm(u, v)), col);
				}
			}
			// Anschnittfläche (senkrecht, hellbraun, in Lagen)
			if (c.f > 0.02 && c.f < 0.999) {
				const uf = c.f * L, lag = Math.max(0.55, q * 0.4);
				for (let j = 0; j < mv; j++) {
					const v0 = -half + c.w * j / mv, v1 = -half + c.w * (j + 1) / mv, h0 = this.haufen(c, uf, v0), h1 = this.haufen(c, uf, v1), top = Math.max(h0, h1), nl = Math.max(1, Math.ceil(top / lag));
					for (let k = 0; k < nl; k++) {
						const a0 = top * k / nl, a1 = top * (k + 1) / nl, y0a = Math.min(a0, h0), y1a = Math.min(a1, h0), y0b = Math.min(a0, h1), y1b = Math.min(a1, h1);
						if (y1a - y0a < 0.01 && y1b - y0b < 0.01) continue;
						const col = mul(ANSCHNITT[Math.floor(hash(j, k, ci + 9) * 3)], 0.9 + 0.2 * hash(j, k, 11)), f0 = this.fy(c, uf);
						n.vier([P(uf, v0, f0 + y0a), P(uf, v1, f0 + y0b), P(uf, v1, f0 + y1b), P(uf, v0, f0 + y1a)], [c.eux, 0, c.euz], col);
					}
				}
			}
			// Altreifen auf der Folie
			if (c.d === 1 || c.d === 2) {
				const sp = 2.7 / S.tb, ru = Math.max(2, Math.floor(c.f * L / sp)), rv = Math.max(2, Math.floor((c.w - 1.8) / (2.5 / S.tb)));
				for (let i = 0; i < ru; i++) for (let j = 0; j < rv; j++) {
					const u = (i + 0.5 + (j % 2) * 0.5) * (c.f * L / ru), v = -half + 0.9 + (c.w - 1.8) * (j + 0.5) / rv;
					if (u > c.f * L - 0.4 || u < 0.9) continue;
					const hh = this.haufen(c, u, v); if (hh < 0.3) continue;
					const jx = (hash(u, v, 21) - 0.5) * 0.5, jz = (hash(u, v, 22) - 0.5) * 0.5, uu = klemme(u + jx, 0.9, c.f * L - 0.4), vv = klemme(v + jz, -half + 0.6, half - 0.6), y = this.fy(c, uu) + this.haufen(c, uu, vv) + 0.07;
					const nm = nrm(uu, vv), q4 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nm[0], nm[1], nm[2])), wy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(u, v, 23) * 6.28);
					const m4 = new THREE.Matrix4().compose(new THREE.Vector3(c.ax + c.eux * uu + c.evx * vv, y, c.az + c.euz * uu + c.evz * vv), q4.multiply(wy), new THREE.Vector3(1, 1, 1)); reifen.push(m4.toArray());
				}
			}
		}
	}
	// Wand: Trapez (unten t, oben 0,62 t), in Stücken von höchstens 4 m; Oberkante folgt dem Boden der Kammer, Unterkante dem Gelände
	baueWand(n, s, wa) {
		const c = s.k[wa.ci], dx = wa.x1 - wa.x0, dz = wa.z1 - wa.z0, len = Math.hypot(dx, dz); if (len < 0.1) return;
		const ex = dx / len, ez = dz / len, qx = -ez, qz = ex, st = Math.max(1, Math.ceil(len / 4)), t = wa.t, to = t * 0.62, hoehe = this.welt.hoehe.bind(this.welt);
		const top = (x, z) => this.fy(c, klemme((x - c.ax) * c.eux + (z - c.az) * c.euz, 0, c.L)) + wa.h;
		for (let i = 0; i < st; i++) {
			const f0 = i / st, f1 = (i + 1) / st, p0 = [wa.x0 + dx * f0, wa.z0 + dz * f0], p1 = [wa.x0 + dx * f1, wa.z0 + dz * f1], tint = 0.94 + 0.1 * hash(p0[0], p0[1], 31);
			const yb = Math.min(hoehe(p0[0], p0[1]), hoehe(p1[0], p1[1]), hoehe(p0[0] + qx * t, p0[1] + qz * t), hoehe(p0[0] - qx * t, p0[1] - qz * t), hoehe(p1[0] + qx * t, p1[1] + qz * t), hoehe(p1[0] - qx * t, p1[1] - qz * t)) - 0.5;
			const y0 = top(p0[0], p0[1]), y1 = top(p1[0], p1[1]), fu0 = y0 - wa.h + 0.5, fu1 = y1 - wa.h + 0.5;
			const V = (p, sg, y, d) => [p[0] + qx * sg * d / 2, y, p[1] + qz * sg * d / 2];
			const cb = mul(BETON, tint), cd = mul(BETON_DUNKEL, tint), co = mul(BETON_OBEN, tint);
			for (const sg of [1, -1]) {
				const a = V(p0, sg, yb, t), b = V(p1, sg, yb, t), a2 = V(p0, sg, fu0, t - (t - to) * 0.5 * (fu0 - yb) / Math.max(0.1, y0 - yb)), b2 = V(p1, sg, fu1, t - (t - to) * 0.5 * (fu1 - yb) / Math.max(0.1, y1 - yb));
				const c0 = V(p0, sg, y0, to), c1 = V(p1, sg, y1, to), nn = norm(a, b, c0);
				const nm = sg > 0 ? [-nn[0], -nn[1], -nn[2]] : nn, nz = [qx * sg, 0.18, qz * sg], l = Math.hypot(...nz);
				const N0 = [nz[0] / l, nz[1] / l, nz[2] / l];
				n.vier([a, b, b2, a2], N0, [cd, cd, cd, cd]);
				n.vier([a2, b2, c1, c0], N0, [cb, cb, cb, cb]);
			}
			n.vier([V(p0, 1, y0, to), V(p1, 1, y1, to), V(p1, -1, y1, to), V(p0, -1, y0, to)], [0, 1, 0], co);
			if (i === 0) n.vier([V(p0, 1, yb, t), V(p0, -1, yb, t), V(p0, -1, y0, to), V(p0, 1, y0, to)], [-ex, 0, -ez], cb);
			if (i === st - 1) n.vier([V(p1, 1, yb, t), V(p1, -1, yb, t), V(p1, -1, y1, to), V(p1, 1, y1, to)], [ex, 0, ez], cb);
		}
	}

	update(kam) {
		if (!this.bereit || !kam) return;
		const name = this.welt.letzteStufe?.name || 'hoch', S = STUFE[name] || STUFE.hoch;
		if (name !== this.stufe) this.neueStufe(name);
		const jetzt = performance.now();
		if (jetzt - this.zeit < 150 && this.ort.distanceToSquared(kam) < 9) return;
		this.zeit = jetzt; this.ort.copy(kam); this.stoffe();
		let gebaut = 0;
		for (const s of this.s) {
			const d = Math.hypot(s.x - kam.x, s.z - kam.z), nah = S.nah + s.r;
			if (d < nah) { if (!s.mesh && gebaut < 1 && this.bereite(s)) { this.baue(s, S); gebaut++; } if (s.mesh) { const sch = (this.welt.letzteStufe?.schatten || 0) > 0 && d < S.schatten + s.r; s.mesh.castShadow = sch; } }
			else if (s.mesh && d > nah * 1.25) this.baueAb(s);
		}
		// Bereitmachen der Kollision auch ohne Netz, sobald man in der Nähe ist (z. B. ganz niedrige Stufe, Autos fahren heran)
		for (const s of this.s) if (!s.prep && Math.hypot(s.x - kam.x, s.z - kam.z) < s.r + 120) this.bereite(s);
	}
	baueAb(s) {
		if (s.mesh) { this.gruppe.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh = null; }
		if (s.reifen) { this.gruppe.remove(s.reifen); s.reifen.dispose?.(); s.reifen = null; }
	}
	neueStufe(name) { this.stufe = name; for (const s of this.s) this.baueAb(s); this.ort.set(1e9, 0, 1e9); }
}
