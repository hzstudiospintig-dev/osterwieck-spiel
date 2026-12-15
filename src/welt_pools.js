// Freibäder und Pools (Neufassung 15.12.2026, Auftrag 8). Daten: daten/stadt/baeder.json (werkzeug/baeder_erzeuge.py; Lage aus OSM + Luftbild).
// FREIBÄDER: Die Becken werden wirklich ins Gelände gegraben. Beim Laden einer Kachel (graben(t), Aufruf in welt_amt.js direkt nach dem
// Einlesen der Höhen) wird im Höhenraster (alle 2,5 m ein Wert) die Plattenfläche rund ums Bad auf eine Höhe geebnet und der Beckenbereich samt
// einem Knoten Rand auf Beckentiefe abgesenkt (Tiefe nach Profil längs des Beckens, ≥ 1,5 m bei Schwimmerbecken, Kinderbecken 0,4 m). Der Beckenboden,
// die Wände (Fliesen), die Bahnlinien, die Wasseroberfläche, der Beckenrand und die Plattenfläche sind eigene Flächen (ein Gitter je Bad). Dazu
// Startblöcke, Sprungbrett, Rutschen (gerade oder Spirale), Wasserpilz, Liegen und Sonnenschirme, wo Luftbild/Presse sie zeigen.
// Schwimmen: boden() liefert im Becken die Tiefe des Bodens, im tiefen Wasser aber höchstens „Wasserspiegel − 1,05 m“: man steht dann bis zur Brust im
// Wasser, statt auf dem Grund zu laufen (keine eigene Schwimm-Animation).
// PRIVATE POOLS (2–10 m) sind Aufstell-/Stahlwandbecken mit 1,3 m Wand über dem Gelände (das 2,5-m-Raster erlaubt keine so kleinen Gruben).
// Einhängen: welt_details.js (Pools.lade / baueKachel) · welt_amt.js: this.details?.pools?.graben(t) nach dem Einlesen der Höhen, boden() fragt pools.boden().
import * as THREE from 'three';

const GRAD = Math.PI / 180, N = 101, SCH = 2.5, K = 250;

function imVieleck(x, z, p) {
	let drin = false;
	for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
		const ax = p[i], az = p[i + 1], bx = p[j], bz = p[j + 1];
		if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) drin = !drin;
	}
	return drin;
}
// Tiefe nach Profil [[Anteil 0…1 längs, Tiefe m], …]
function tiefeBei(prof, t) {
	t = Math.max(0, Math.min(1, t));
	for (let k = 1; k < prof.length; k++) if (t <= prof[k][0]) { const a = prof[k - 1], b = prof[k], f = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 1; return a[1] + (b[1] - a[1]) * f; }
	return prof[prof.length - 1][1];
}
// Ein Becken in Rahmenkoordinaten (u längs, v quer)
class Becken {
	constructor(d, y) {
		Object.assign(this, d); this.y = y;
		const a = d.dr * GRAD; this.ex = Math.cos(a); this.ez = -Math.sin(a); this.qx = Math.sin(a); this.qz = Math.cos(a);
		this.hl = d.l / 2; this.hb = d.b / 2; this.wasser = y - 0.12;
	}
	P(u, v) { return [this.x + this.ex * u + this.qx * v, this.z + this.ez * u + this.qz * v]; }
	lok(x, z) { const dx = x - this.x, dz = z - this.z; return [dx * this.ex + dz * this.ez, dx * this.qx + dz * this.qz]; }
	// liegt (u, v) im Becken, vergrößert um m Meter?
	drin(u, v, m = 0) {
		if (this.form === 'r') return Math.abs(u) <= this.hl + m && Math.abs(v) <= this.hb + m;
		return (u * u) / ((this.hl + m) ** 2) + (v * v) / ((this.hb + m) ** 2) <= 1;
	}
	tiefe(u) { return tiefeBei(this.prof, (u + this.hl) / this.l); }
	kontur() {
		if (this.form === 'r') return [this.P(-this.hl, -this.hb), this.P(this.hl, -this.hb), this.P(this.hl, this.hb), this.P(-this.hl, this.hb)];
		const n = this.form === '8' ? 8 : 28, o = this.form === '8' ? Math.PI / 8 : 0, r = [];
		for (let k = 0; k < n; k++) { const q = o + k / n * Math.PI * 2; r.push(this.P(Math.cos(q) * this.hl, Math.sin(q) * this.hb)); }
		return r;
	}
}

// kleiner Flächensammler (Ecken mit Farbe, flache Normalen, Bild-Koordinaten für die Plattenfläche)
class Netz {
	constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.i = []; this.k = new THREE.Color(); }
	dreieck(a, b, c, farbe, nach = null, uv = null) {
		const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
		let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return; nx /= l; ny /= l; nz /= l;
		let e = [a, b, c], t = uv;
		if (nach && nx * nach[0] + ny * nach[1] + nz * nach[2] < 0) { e = [a, c, b]; if (uv) t = [uv[0], uv[2], uv[1]]; nx = -nx; ny = -ny; nz = -nz; }
		const f = this.k.set(farbe), o = this.p.length / 3;
		for (let q = 0; q < 3; q++) { this.p.push(e[q][0], e[q][1], e[q][2]); this.n.push(nx, ny, nz); this.c.push(f.r, f.g, f.b); this.uv.push(t ? t[q][0] : 0, t ? t[q][1] : 0); }
		this.i.push(o, o + 1, o + 2);
	}
	viereck(a, b, c, d, farbe, nach = null, uv = null) { this.dreieck(a, b, c, farbe, nach, uv && [uv[0], uv[1], uv[2]]); this.dreieck(a, c, d, farbe, nach, uv && [uv[0], uv[2], uv[3]]); }
	// Kasten (achsenparallel zu (dx,dz)-Richtung): Mitte (x, z), Länge l längs dr, Breite b quer, von y bis y + h
	kasten(x, z, y, l, b, h, dr, farbe) {
		const a = dr * GRAD, ex = Math.cos(a) * l / 2, ez = -Math.sin(a) * l / 2, qx = Math.sin(a) * b / 2, qz = Math.cos(a) * b / 2;
		const e = [[x - ex - qx, z - ez - qz], [x + ex - qx, z + ez - qz], [x + ex + qx, z + ez + qz], [x - ex + qx, z - ez + qz]];
		for (let k = 0; k < 4; k++) { const p = e[k], q = e[(k + 1) % 4]; this.viereck([p[0], y, p[1]], [q[0], y, q[1]], [q[0], y + h, q[1]], [p[0], y + h, p[1]], farbe, [(p[0] + q[0]) / 2 - x, 0, (p[1] + q[1]) / 2 - z]); }
		this.viereck([e[0][0], y + h, e[0][1]], [e[1][0], y + h, e[1][1]], [e[2][0], y + h, e[2][1]], [e[3][0], y + h, e[3][1]], farbe, [0, 1, 0]);
	}
	// Säule (Achteck oder mehr): Mitte, Radius unten/oben, von y bis y + h
	saeule(x, z, y, r0, r1, h, farbe, n = 8, deckel = true) {
		for (let k = 0; k < n; k++) {
			const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, am = (a0 + a1) / 2;
			const p0 = [x + Math.cos(a0) * r0, y, z + Math.sin(a0) * r0], p1 = [x + Math.cos(a1) * r0, y, z + Math.sin(a1) * r0], q1 = [x + Math.cos(a1) * r1, y + h, z + Math.sin(a1) * r1], q0 = [x + Math.cos(a0) * r1, y + h, z + Math.sin(a0) * r1];
			this.viereck(p0, p1, q1, q0, farbe, [Math.cos(am), 0.2, Math.sin(am)]);
			if (deckel) this.dreieck([x, y + h, z], q0, q1, farbe, [0, 1, 0]);
		}
	}
	// Stab von a nach b (Vierkant, Seite s)
	stab(a, b, s, farbe) {
		const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1;
		let qx = -dz / (Math.hypot(dx, dz) || 1), qz = dx / (Math.hypot(dx, dz) || 1);
		if (Math.hypot(dx, dz) < 1e-6) { qx = 1; qz = 0; }
		const hx = qx * s / 2, hz = qz * s / 2, ox = 0, oy = s / 2;
		const A = [[a[0] - hx, a[1] - oy, a[2] - hz], [a[0] + hx, a[1] - oy, a[2] + hz], [a[0] + hx, a[1] + oy, a[2] + hz], [a[0] - hx, a[1] + oy, a[2] - hz]];
		const B = [[b[0] - hx, b[1] - oy, b[2] - hz], [b[0] + hx, b[1] - oy, b[2] + hz], [b[0] + hx, b[1] + oy, b[2] + hz], [b[0] - hx, b[1] + oy, b[2] - hz]];
		const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
		for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; const c = [(A[k][0] + A[k2][0] + B[k][0] + B[k2][0]) / 4 - m[0], (A[k][1] + A[k2][1] + B[k][1] + B[k2][1]) / 4 - m[1], (A[k][2] + A[k2][2] + B[k][2] + B[k2][2]) / 4 - m[2]]; this.viereck(A[k], A[k2], B[k2], B[k], farbe, c); }
		void l; void ox;
	}
	gitter(stoff) {
		if (!this.p.length) return null;
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
		g.setIndex(this.i); g.computeBoundingSphere();
		return new THREE.Mesh(g, stoff);
	}
}

export class Pools {
	constructor(welt) { this.welt = welt; this.baeder = []; this.privat = []; this.stoffe = null; this.jeKachel = new Map(); this.gegraben = new Set(); }

	async lade() {
		try {
			const a = await fetch('daten/stadt/baeder.json');
			if (!a.ok) return;
			const d = await a.json();
			for (const b of d.baeder || []) {
				const bk = b.becken.map(s => new Becken(s, b.y));
				let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
				for (let k = 0; k < b.ter.p.length; k += 2) { x0 = Math.min(x0, b.ter.p[k]); x1 = Math.max(x1, b.ter.p[k]); z0 = Math.min(z0, b.ter.p[k + 1]); z1 = Math.max(z1, b.ter.p[k + 1]); }
				const bad = { ...b, bk, box: [x0 - 5, z0 - 5, x1 + 5, z1 + 5] };
				this.baeder.push(bad);
				const k = Math.floor(b.x / K) + ',' + Math.floor(b.z / K);
				if (!this.jeKachel.has(k)) this.jeKachel.set(k, []);
				this.jeKachel.get(k).push({ bad });
			}
			for (const p of d.privat || []) {
				const k = Math.floor(p.x / K) + ',' + Math.floor(p.z / K);
				if (!this.jeKachel.has(k)) this.jeKachel.set(k, []);
				this.jeKachel.get(k).push({ privat: p });
			}
		} catch (e) { console.warn('Pools', e); }
	}

	// Gelände graben (Aufruf, sobald t.h da ist, vor dem Bau des Bodens). Nur Bäder, deren Rahmen die Kachel berührt.
	graben(t) {
		if (!this.baeder.length || !t.h) return;
		const x0 = t.i * K, z0 = t.j * K;
		for (const b of this.baeder) {
			if (b.box[2] < x0 || b.box[0] > x0 + K || b.box[3] < z0 || b.box[1] > z0 + K) continue;
			const a0 = Math.max(0, Math.floor((b.box[0] - x0) / SCH)), a1 = Math.min(N - 1, Math.ceil((b.box[2] - x0) / SCH));
			const c0 = Math.max(0, Math.floor((b.box[1] - z0) / SCH)), c1 = Math.min(N - 1, Math.ceil((b.box[3] - z0) / SCH));
			// Bäume, Büsche, geparkte Autos und Gras-Raster auf dem Badgelände weg (das Luftbild zeigt grünes Wasser/Wiese: dort wuchsen sonst Büschel im Becken)
			const d = t.daten, drin = (px, pz) => imVieleck(px, pz, b.ter.p) || b.bk.some(s => { const [u, v] = s.lok(px, pz); return s.drin(u, v, 3); });
			if (d) {
				const sieb = (liste, breite) => { if (!liste || !liste.length || typeof liste[0] !== 'number') return liste; const neu = []; for (let n = 0; n < liste.length; n += breite) if (!drin(x0 + liste[n] / 10, z0 + liste[n + 1] / 10)) for (let k = 0; k < breite; k++) neu.push(liste[n + k]); return neu; };
				d.baeume = sieb(d.baeume, 5); d.buesche = sieb(d.buesche, 3); d.autos = sieb(d.autos, 7);
			}
			if (t.gras) { const gv = t.grasV || [0, 0]; for (let ze = 0; ze < 125; ze++) for (let sp = 0; sp < 125; sp++) { const o = ze * 125 + sp; if (t.gras[o] && drin(x0 + gv[0] + sp * 2 + 1, z0 + gv[1] + ze * 2 + 1)) t.gras[o] = 0; } }
			for (let c = c0; c <= c1; c++) for (let a = a0; a <= a1; a++) {
				const x = x0 + a * SCH, z = z0 + c * SCH, o = c * N + a;
				if (imVieleck(x, z, b.ter.p)) t.h[o] = Math.round(b.y * 100);
				for (const s of b.bk) {
					const [u, v] = s.lok(x, z);
					if (s.drin(u, v, SCH * 1.05)) t.h[o] = Math.round((b.y - s.tiefe(Math.max(-s.hl, Math.min(s.hl, u)))) * 100);
				}
			}
		}
	}

	// Begehbarer Boden im Bad (Auftrag 2, 15.12.2026): Im Becken der Grund (im tiefen Wasser „Brust im Wasser“), auf der Plattenfläche und am Beckenrand
	// die Plattenhöhe – NICHT das gegrabene Höhenraster (dessen Knoten rund ums Becken liegen bis 3 m tiefer, wer am Rand stand, lief sonst unter der Platte).
	// Innen am Beckenrand steigt der Boden auf 1 m Breite zur Platte an (unsichtbare „Leiter“, so kommt man wieder heraus). null = nicht zuständig.
	boden(x, z) {
		if (!this.baeder.length) return null;
		for (const b of this.baeder) {
			if (x < b.box[0] || x > b.box[2] || z < b.box[1] || z > b.box[3]) continue;
			for (const s of b.bk) {
				const [u, v] = s.lok(x, z);
				if (!s.drin(u, v, 0)) continue;
				const grund = b.y - s.tiefe(u), imWasser = Math.max(grund, s.wasser - 1.05);
				const rd = s.form === 'r' ? Math.min(s.hl - Math.abs(u), s.hb - Math.abs(v)) : (1 - Math.hypot(u / s.hl, v / s.hb)) * Math.min(s.hl, s.hb); // Abstand zur Beckenwand innen
				const rim = b.y + 0.03;
				return { y: rd < 1 ? imWasser + (rim - imWasser) * (1 - Math.max(0, rd)) : imWasser, b: 0 };
			}
			if (imVieleck(x, z, b.ter.p)) return { y: b.y + 0.03, b: 0 };
		}
		return null;
	}

	baueKachel(t) {
		const liste = this.jeKachel.get(t.i + ',' + t.j);
		if (!liste) return;
		for (const e of liste) { if (e.bad) this.baueBad(t, e.bad); else this.baueAufstell(t, e.privat); }
	}

	stoff() {
		if (this.stoffe) return this.stoffe;
		const mk = (c, o = {}) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, ...o }); m.userData.geteilt = true; return m; };
		// Plattenbelag: Platten 1 × 1 m mit hellen Fugen (Bild = 4 m)
		const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
		x.fillStyle = '#e7e4de'; x.fillRect(0, 0, 128, 128);
		for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { const h = 238 - ((r * 7 + k * 13) % 5) * 5; x.fillStyle = `rgb(${h},${h - 2},${h - 6})`; x.fillRect(k * 32 + 1, r * 32 + 1, 30, 30); }
		const platten = new THREE.CanvasTexture(c); platten.colorSpace = THREE.SRGBColorSpace; platten.wrapS = platten.wrapT = THREE.RepeatWrapping; platten.anisotropy = 4; platten.userData.geteilt = true;
		const terrasse = mk(null, { map: platten, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
		const fest = mk(null);
		// Fliesen 25 × 25 cm mit grauen Fugen (Bild = 1 m = 4 × 4 Fliesen), Becken-Boden und -Wände
		const c2 = document.createElement('canvas'); c2.width = c2.height = 128; const x2 = c2.getContext('2d');
		x2.fillStyle = '#9fb0b8'; x2.fillRect(0, 0, 128, 128);
		for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { const h = 252 - ((r * 5 + k * 11) % 4) * 4; x2.fillStyle = `rgb(${h},${h},${h})`; x2.fillRect(k * 32 + 2, r * 32 + 2, 28, 28); }
		const fl = new THREE.CanvasTexture(c2); fl.colorSpace = THREE.SRGBColorSpace; fl.wrapS = fl.wrapT = THREE.RepeatWrapping; fl.anisotropy = 8; fl.userData.geteilt = true;
		const boden = mk(null, { map: fl, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, roughness: 0.3 });
		const wand = mk(null, { map: fl, roughness: 0.3 });
		const wasser = new THREE.MeshStandardMaterial({ color: 0x4fc3de, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false });
		wasser.userData.geteilt = true;
		return this.stoffe = { terrasse, fest, boden, wand, wasser };
	}

	baueBad(t, b) {
		const w = this.welt, S = this.stoff(), Y = b.y;
		const fest = new Netz(), boden = new Netz(), wand = new Netz(), ter = new Netz(), wasser = new Netz();
		const FL = '#9fd7e8', RAND = '#eef2f3';
		// ---- Plattenfläche mit Löchern für die Becken ----
		const pts = []; for (let k = 0; k < b.ter.p.length; k += 2) pts.push(new THREE.Vector2(b.ter.p[k], b.ter.p[k + 1]));
		const kont = b.bk.map(s => s.kontur().map(p => new THREE.Vector2(p[0], p[1])));
		// Becken-Löcher so vergrößern, dass der Beckenrand (0,38 m) auf der Platte liegt
		const rand = 0.38, loecher = b.bk.map((s, n) => { const m = kont[n].reduce((a, p) => [a[0] + p.x / kont[n].length, a[1] + p.y / kont[n].length], [0, 0]); return kont[n].map(p => { const dx = p.x - m[0], dz = p.y - m[1], l = Math.hypot(dx, dz) || 1; return new THREE.Vector2(p.x + dx / l * rand * 0.9, p.y + dz / l * rand * 0.9); }); });
		const alle = pts.concat(...loecher), tri = THREE.ShapeUtils.triangulateShape(pts, loecher);
		const ys = Y + 0.03;
		// Betonkante rundum (0,7 m hoch, Platte endet sauber statt in der Geländeböschung auslaufen)
		{ let cx = 0, cz = 0; for (const q of pts) { cx += q.x / pts.length; cz += q.y / pts.length; }
		  for (let k = 0; k < pts.length; k++) { const p = pts[k], q = pts[(k + 1) % pts.length]; fest.viereck([p.x, Y + 0.03, p.y], [q.x, Y + 0.03, q.y], [q.x, Y - 0.7, q.y], [p.x, Y - 0.7, p.y], '#c5c9cc', [(p.x + q.x) / 2 - cx, 0, (p.y + q.y) / 2 - cz]); } }
		for (const d of tri) { const e = d.map(k => alle[k]); ter.dreieck([e[0].x, ys, e[0].y], [e[1].x, ys, e[1].y], [e[2].x, ys, e[2].y], b.ter.f, [0, 1, 0], e.map(p => [p.x / 4, p.y / 4])); }
		// ---- Becken ----
		for (const s of b.bk) {
			const ring = s.kontur(), n = ring.length, farbe = s.fl || '#7fc8e0';
			const tiefeAn = p => { const [u] = s.lok(p[0], p[1]); return s.tiefe(Math.max(-s.hl, Math.min(s.hl, u))); };
			const zonenFarbe = (u, f) => { const t = (u + s.hl) / s.l; for (const z of s.zonen) if (t >= z.u0 && t <= z.u1) return z.f; return f; };
			// Wände: senkrecht, gefliest (Fliesenbild 25 cm mit Fugen), oben weißer Randstein, darunter ein dunkles Wasserlinienband; dazu der helle Randstreifen auf der Platte
			let lauf = 0;
			for (let k = 0; k < n; k++) {
				const p = ring[k], q = ring[(k + 1) % n], dp = tiefeAn(p), dq = tiefeAn(q), L = Math.hypot(q[0] - p[0], q[1] - p[1]);
				const m = [(p[0] + q[0]) / 2 - s.x, 0, (p[1] + q[1]) / 2 - s.z], ym = Y + 0.05, nin = [-m[0], 0, -m[2]], l0 = lauf, l1 = lauf + L; lauf = l1;
				const f0 = zonenFarbe(s.lok(p[0], p[1])[0], farbe);
				for (const [ya, yb, col] of [[ym, Y - 0.12, '#f4f7f8'], [Y - 0.12, Y - 0.42, '#3b86b8']]) wand.viereck([p[0], ya, p[1]], [q[0], ya, q[1]], [q[0], yb, q[1]], [p[0], yb, p[1]], col, nin, [[l0, ya], [l1, ya], [l1, yb], [l0, yb]]); // Randstein, Wasserlinienband
				const yb0 = Y - 0.42;
				wand.viereck([p[0], yb0, p[1]], [q[0], yb0, q[1]], [q[0], Y - dq, q[1]], [p[0], Y - dp, p[1]], f0, nin, [[l0, yb0], [l1, yb0], [l1, Y - dq], [l0, Y - dp]]); // Wandfliesen bis zum Grund
				// Randfliesen (heller Streifen oben auf der Platte)
				const ox = (p[0] - s.x), oz = (p[1] - s.z), ol = Math.hypot(ox, oz) || 1, ox2 = (q[0] - s.x), oz2 = (q[1] - s.z), ol2 = Math.hypot(ox2, oz2) || 1;
				const pa = [p[0] + ox / ol * rand, p[1] + oz / ol * rand], qa = [q[0] + ox2 / ol2 * rand, q[1] + oz2 / ol2 * rand];
				fest.viereck([p[0], ym, p[1]], [q[0], ym, q[1]], [qa[0], ym, qa[1]], [pa[0], ym, pa[1]], RAND, [0, 1, 0]);
				fest.viereck([pa[0], ym, pa[1]], [qa[0], ym, qa[1]], [qa[0], Y + 0.03, qa[1]], [pa[0], Y + 0.03, pa[1]], RAND, [m[0], 0, m[2]]);
			}
			// Boden: Streifen längs u (Rechteck) bzw. Fächer (flache Becken)
			if (s.form === 'r') {
				const stuecke = []; const bruch = new Set([0, 1]); for (const q of s.prof) bruch.add(q[0]);
				const lst = [...bruch].sort((a, c) => a - c), feiner = []; for (let k = 1; k < lst.length; k++) { const m = Math.max(1, Math.ceil((lst[k] - lst[k - 1]) * s.l / 4)); for (let q = 0; q < m; q++) feiner.push(lst[k - 1] + (lst[k] - lst[k - 1]) * q / m); } feiner.push(1);
				for (let k = 0; k + 1 < feiner.length; k++) stuecke.push([feiner[k], feiner[k + 1]]);
				for (const [t0, t1] of stuecke) {
					const u0 = -s.hl + t0 * s.l, u1 = -s.hl + t1 * s.l, y0 = Y - tiefeBei(s.prof, t0) + 0.03, y1 = Y - tiefeBei(s.prof, t1) + 0.03, f = zonenFarbe((u0 + u1) / 2, farbe);
					const a = s.P(u0, -s.hb), c = s.P(u1, -s.hb), d = s.P(u1, s.hb), e = s.P(u0, s.hb);
					boden.viereck([a[0], y0, a[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], [e[0], y0, e[1]], f, [0, 1, 0], [a, c, d, e]);
				}
				// Bahnlinien (dunkelblau) längs des Bodens und Querstriche an den Enden
				const nb = s.bahnen || 0;
				if (nb) for (let k = 1; k < nb; k++) {
					const v = -s.hb + s.b * k / nb;
					for (let q = 0; q + 1 < feiner.length; q++) {
						const u0 = -s.hl + feiner[q] * s.l + (q === 0 ? 1.5 : 0), u1 = -s.hl + feiner[q + 1] * s.l - (q + 2 === feiner.length ? 1.5 : 0); if (u1 <= u0) continue;
						const y0 = Y - tiefeBei(s.prof, (u0 + s.hl) / s.l) + 0.05, y1 = Y - tiefeBei(s.prof, (u1 + s.hl) / s.l) + 0.05;
						const a = s.P(u0, v - 0.1), c = s.P(u1, v - 0.1), d = s.P(u1, v + 0.1), e = s.P(u0, v + 0.1);
						fest.viereck([a[0], y0 + 0.025, a[1]], [c[0], y1 + 0.025, c[1]], [d[0], y1 + 0.025, d[1]], [e[0], y0 + 0.025, e[1]], '#1a4f8a', [0, 1, 0]);
					}
					for (const u of [-s.hl + 1.5, s.hl - 1.5]) { const y = Y - tiefeBei(s.prof, (u + s.hl) / s.l) + 0.05, a = s.P(u - 0.5, v - 0.1), c = s.P(u + 0.5, v - 0.1), d = s.P(u + 0.5, v + 0.1), e = s.P(u - 0.5, v + 0.1); fest.viereck([a[0], y + 0.025, a[1]], [c[0], y + 0.025, c[1]], [d[0], y + 0.025, d[1]], [e[0], y + 0.025, e[1]], '#1a4f8a', [0, 1, 0]); }
				}
			} else {
				const y = Y - s.prof[0][1] + 0.03;
				for (let k = 0; k < n; k++) { const r0 = ring[k], r1 = ring[(k + 1) % n]; boden.dreieck([s.x, y, s.z], [r0[0], y, r0[1]], [r1[0], y, r1[1]], farbe, [0, 1, 0], [[s.x, s.z], r0, r1]); }
			}
			// Wasseroberfläche
			const yw = s.wasser;
			if (s.form === 'r') { const a = ring[0], c = ring[1], d = ring[2], e = ring[3]; wasser.viereck([a[0], yw, a[1]], [c[0], yw, c[1]], [d[0], yw, d[1]], [e[0], yw, e[1]], '#ffffff', [0, 1, 0]); }
			else for (let k = 0; k < n; k++) wasser.dreieck([s.x, yw, s.z], [ring[k][0], yw, ring[k][1]], [ring[(k + 1) % n][0], yw, ring[(k + 1) % n][1]], '#ffffff', [0, 1, 0]);
			// Leitern (Edelstahl) an der Längsseite: zwei Holme, vom Rand bis 1 m unter Wasser
			if (s.form === 'r' && s.kind !== 'kinder') for (const u of [-s.hl * 0.45, s.hl * 0.2]) for (const dv of [-0.28, 0.28]) {
				const p = s.P(u + dv, s.hb + 0.35), q = s.P(u + dv, s.hb - 0.05);
				fest.stab([p[0], Y + 1.0, p[1]], [p[0], Y + 0.05, p[1]], 0.05, '#c9ced1'); fest.stab([p[0], Y + 1.0, p[1]], [q[0], Y + 0.9, q[1]], 0.05, '#c9ced1'); fest.stab([q[0], Y + 0.9, q[1]], [q[0], Y - 1.0, q[1]], 0.05, '#c9ced1');
			}
		}
		// ---- Zubehör ----
		const main = b.bk[0];
		for (const e of b.extras || []) {
			if (e.a === 'bloecke') { // Startblöcke: n Blöcke mit hellgrauer Oberfläche, an der Stirnseite (u = e.u)
				const dr = e.dr, a = dr * GRAD, ex = Math.cos(a), ez = -Math.sin(a), qx = Math.sin(a), qz = Math.cos(a);
				for (let k = 0; k < e.n; k++) { const v = (k - (e.n - 1) / 2) * e.breite, x = e.x + qx * v + ex * (e.u - (e.u > 0 ? e.u - 0 : e.u) * 0) * 0, z = e.z + qz * v;
					const sg = e.u < 0 ? -1 : 1, off = 0.55 * sg; fest.kasten(e.x + qx * v + ex * off, e.z + qz * v + ez * off, Y + 0.05, 0.5, 0.5, 0.62, dr, '#dfe6ea'); fest.kasten(e.x + qx * v + ex * (off * 0.8 - sg * 0.1), e.z + qz * v + ez * (off * 0.8 - sg * 0.1), Y + 0.67, 0.55, 0.5, 0.06, dr + 8, '#8ea6b4'); void x; void z; }
			} else if (e.a === 'brett') { // Sprungbrett: Sockel am Rand, Brett ragt 3,3 m über das Wasser
				const a = (e.dr || 0) * GRAD, ex = Math.cos(a), ez = -Math.sin(a), sg = e.u < 0 ? -1 : 1, cx = e.x, cz = e.z;
				fest.kasten(cx - ex * sg * 1.0, cz - ez * sg * 1.0, Y + 0.05, 1.4, 0.9, e.h * 0.9, e.dr || 0, '#c9cdd0'); fest.kasten(cx + ex * sg * 1.6, cz + ez * sg * 1.6, Y + e.h * 0.9 + 0.05, 4.2, 0.55, 0.08, e.dr || 0, '#2a62b0');
				fest.kasten(cx - ex * sg * 1.0, cz - ez * sg * 1.0, Y + e.h * 0.9 + 0.05, 1.0, 0.7, 0.05, e.dr || 0, '#e8eaec');
			} else if (e.a === 'pilz') { // Wasserpilz: Schaft, Schirm, Wasserfläche darunter
				const yb = Y - 0.35 + 0.05;
				fest.saeule(e.x, e.z, yb, 0.16, 0.14, 2.3, '#e6ecef', 8); fest.saeule(e.x, e.z, yb + 2.2, 1.9, 0.25, 0.7, '#f3f6f7', 12); fest.saeule(e.x, e.z, yb + 2.1, 1.95, 1.95, 0.14, '#2f78c8', 12, false);
			} else if (e.a === 'rutsche') this.rutsche(fest, e, Y, main);
			else if (e.a === 'liegen') { // Liegen und Schirme auf dem Belag, am Rand der angegebenen Fläche, im Wechsel
				const p = e.poly; const zz = k => ((Math.sin(k * 127.1 + e.n * 3.1) * 43758.5) % 1 + 1) % 1;
				for (let k = 0; k < e.n; k++) {
					const u = (k + 0.5) / e.n, x = p[0] + (p[2] - p[0]) * u + (p[6] - p[0]) * (0.3 + 0.4 * zz(k)), z = p[1] + (p[3] - p[1]) * u + (p[7] - p[1]) * (0.3 + 0.4 * zz(k)), dr = (e.dr || 0) + 90;
					const f = ['#f2f2f2', '#2f78c8', '#e8a020', '#f2f2f2'][k % 4];
					fest.kasten(x, z, Y + 0.25, 1.9, 0.62, 0.05, dr, f); fest.kasten(x - 0.1, z, Y + 0.38, 0.55, 0.6, 0.05, dr + 25, f);
					for (const du of [-0.8, 0.8]) fest.kasten(x + Math.cos(dr * GRAD) * du, z - Math.sin(dr * GRAD) * du, Y + 0.03, 0.05, 0.5, 0.24, dr, '#9aa0a4');
				}
			} else if (e.a === 'schirme') {
				const p = e.poly;
				for (let k = 0; k < e.n; k++) { const u = (k + 0.5) / e.n, x = p[0] + (p[2] - p[0]) * u + (p[6] - p[0]) * 0.5, z = p[1] + (p[3] - p[1]) * u + (p[7] - p[1]) * 0.5; fest.saeule(x, z, Y + 0.03, 0.04, 0.04, 2.2, '#cfd3d6', 6); fest.saeule(x, z, Y + 2.0, 1.6, 0.08, 0.45, ['#f2f2f2', '#c8302a', '#2f78c8', '#e8c33a'][k % 4], 8); }
			}
		}
		const g = new THREE.Group(); g.name = 'bad-' + b.n;
		const m1 = fest.gitter(S.fest), m2 = boden.gitter(S.boden), m3 = ter.gitter(S.terrasse), m4 = wasser.gitter(S.wasser), m5 = wand.gitter(S.wand);
		if (m5) { m5.receiveShadow = true; g.add(m5); }
		for (const m of [m1, m2, m3]) if (m) { m.receiveShadow = true; m.castShadow = m === m1; g.add(m); }
		if (m4) { m4.renderOrder = 2; m4.receiveShadow = false; g.add(m4); }
		t.gruppe.add(g);
		void w;
	}

	// Rutsche: Röhre (Achteck) von einem Turm oben bis zum Becken; Spirale (spiral = 1) oder gerade. ziel = Punkt am Beckenrand.
	rutsche(n, e, Y, becken) {
		const f1 = e.f, f2 = e.f2 || e.f, top = Y + e.h, ziel = e.ziel, pts = [], R = 1.7;
		let ex, ez;
		if (e.spiral) { // Windungen um den Turm, danach geradeaus zum Ziel
			const dx = ziel[0] - e.tx, dz = ziel[1] - e.tz, al = Math.atan2(dz, dx), turns = 2.25, m = Math.round(turns * 20);
			for (let k = 0; k <= m; k++) { const t = k / m, a = al + Math.PI + t * turns * Math.PI * 2, r = R; pts.push([e.tx + Math.cos(a) * r + Math.cos(al) * R, top - t * (e.h - 0.9), e.tz + Math.sin(a) * r + Math.sin(al) * R]); }
			const l = pts[pts.length - 1]; ex = ziel[0]; ez = ziel[1];
			for (let k = 1; k <= 6; k++) { const t = k / 6; pts.push([l[0] + (ex - l[0]) * t, l[1] + (Y + 0.1 - l[1]) * t * t, l[2] + (ez - l[2]) * t]); }
		} else { // gerade: vom Turm (oben) mit Gefälle zum Ziel, unten flach
			ex = ziel[0]; ez = ziel[1];
			for (let k = 0; k <= 14; k++) { const t = k / 14; pts.push([e.tx + (ex - e.tx) * t, top - 0.2 - (top - Y - 0.3) * (t < 0.8 ? t / 0.8 * 0.92 : 0.92 + (t - 0.8) * 0.4), e.tz + (ez - e.tz) * t]); }
		}
		const ra = 0.5, seiten = 8;
		const ring = (p, q) => { // Ring um p, Richtung zu q
			const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], hl = Math.hypot(dx, dz) || 1, qx = -dz / hl, qz = dx / hl, out = [];
			for (let k = 0; k < seiten; k++) { const a = k / seiten * Math.PI * 2, c = Math.cos(a) * ra, s = Math.sin(a) * ra; out.push([p[0] + qx * c, p[1] + s, p[2] + qz * c]); } void dy; return out;
		};
		for (let k = 0; k + 1 < pts.length; k++) {
			const A = ring(pts[k], pts[k + 1]), B = ring(pts[k + 1], pts[Math.min(pts.length - 1, k + 2)] === pts[k + 1] ? pts[k] : pts[Math.min(pts.length - 1, k + 2)]);
			const col = (k % 4 < 2) ? f1 : f2, mid = [(pts[k][0] + pts[k + 1][0]) / 2, (pts[k][1] + pts[k + 1][1]) / 2, (pts[k][2] + pts[k + 1][2]) / 2];
			for (let q = 0; q < seiten; q++) { const q2 = (q + 1) % seiten; if (q > 5 && !e.spiral) continue; n.viereck(A[q], A[q2], B[q2], B[q], col, [(A[q][0] + A[q2][0]) / 2 - mid[0], (A[q][1] + A[q2][1]) / 2 - mid[1], (A[q][2] + A[q2][2]) / 2 - mid[2]]); }
			if (k % 6 === 3) n.stab([pts[k][0], Y, pts[k][2]], [pts[k][0], pts[k][1] - ra, pts[k][2]], 0.12, '#aeb4b8'); // Stütze
		}
		// Turm: vier Pfosten, Plattform, Treppe (Stufen) an einer Seite, Geländer
		const T = e.spiral ? [e.tx, e.tz] : [e.tx, e.tz];
		for (const [dx, dz] of [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]]) n.stab([T[0] + dx, Y, T[1] + dz], [T[0] + dx, top - 0.5, T[1] + dz], 0.14, '#9aa0a4');
		n.kasten(T[0], T[1], top - 0.6, 2.8, 2.8, 0.1, 0, '#b9bec1');
		for (let s = 0; s < 14; s++) n.kasten(T[0] + 2.3 + s * 0.28, T[1], Y + (s + 1) * (top - Y - 0.5) / 14, 0.3, 1.0, 0.06, 0, '#c4c8cb');
		for (const [dx, dz] of [[-1.3, 0], [1.3, 0]]) n.kasten(T[0] + dx, T[1] + dz, top - 0.5, 0.05, 2.6, 0.9, 0, '#aeb4b8');
	}

	// Aufstellpool: Stahlwand 1,3 m über dem Gelände, Innenfolie blau, Wasser, Randleiste, kleine Leiter
	baueAufstell(t, p) {
		const w = this.welt, S = this.stoff(), n = new Netz(), wasser = new Netz();
		const a = p.dr * GRAD, ex = Math.cos(a), ez = -Math.sin(a), qx = Math.sin(a), qz = Math.cos(a), hl = p.l / 2, hb = p.b / 2;
		const P = (u, v) => [p.x + ex * u + qx * v, p.z + ez * u + qz * v];
		const N8 = p.oval ? 22 : 4, ring = [];
		if (p.oval) for (let k = 0; k < N8; k++) { const q = k / N8 * Math.PI * 2; ring.push(P(Math.cos(q) * hl, Math.sin(q) * hb)); } else ring.push(P(-hl, -hb), P(hl, -hb), P(hl, hb), P(-hl, hb));
		let lo = 1e9, hi = -1e9; for (const [x, z] of ring.concat([[p.x, p.z]])) { const y = w.hoehe(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); }
		const H = 1.3, y0 = lo - 0.3, yT = hi + H, yw = yT - 0.2, m = ring.length;
		for (let k = 0; k < m; k++) {
			const A = ring[k], B = ring[(k + 1) % m], mid = [(A[0] + B[0]) / 2 - p.x, 0, (A[1] + B[1]) / 2 - p.z];
			n.viereck([A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], yT, B[1]], [A[0], yT, A[1]], '#e3e7e9', mid);              // Außenwand
			n.viereck([A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], yT, B[1]], [A[0], yT, A[1]], '#4f8fc0', [-mid[0], 0, -mid[2]]); // Innenfolie
			const rA = [A[0] + (A[0] - p.x) * 0.06, A[1] + (A[1] - p.z) * 0.06], rB = [B[0] + (B[0] - p.x) * 0.06, B[1] + (B[1] - p.z) * 0.06];
			n.viereck([A[0], yT, A[1]], [B[0], yT, B[1]], [rB[0], yT + 0.04, rB[1]], [rA[0], yT + 0.04, rA[1]], '#c3c9cc', [0, 1, 0]);
		}
		if (p.oval) for (let k = 0; k < m; k++) wasser.dreieck([p.x, yw, p.z], [ring[k][0], yw, ring[k][1]], [ring[(k + 1) % m][0], yw, ring[(k + 1) % m][1]], '#ffffff', [0, 1, 0]);
		else wasser.viereck([ring[0][0], yw, ring[0][1]], [ring[1][0], yw, ring[1][1]], [ring[2][0], yw, ring[2][1]], [ring[3][0], yw, ring[3][1]], '#ffffff', [0, 1, 0]);
		// Leiter an der Längsseite (A-Form, Edelstahl)
		const L1 = P(hl * 0.3, hb + 0.35), L2 = P(hl * 0.3 + 0.55, hb + 0.35);
		for (const q of [L1, L2]) { n.stab([q[0], lo - 0.1, q[1]], [q[0], yT + 0.5, q[1]], 0.05, '#c9ced1'); }
		for (let s = 0; s < 4; s++) n.kasten((L1[0] + L2[0]) / 2, (L1[1] + L2[1]) / 2, lo + 0.25 + s * 0.3, 0.6, 0.26, 0.04, p.dr, '#c9ced1');
		const g = new THREE.Group(); g.name = 'aufstellpool';
		const m1 = n.gitter(S.fest), m2 = wasser.gitter(S.wasser); if (m1) { m1.castShadow = true; m1.receiveShadow = true; g.add(m1); } if (m2) { m2.renderOrder = 2; g.add(m2); }
		t.gruppe.add(g);
	}
}
