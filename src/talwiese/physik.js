// HZ Untergrund / Gewerbe: eigene kleine Starrkörper-Physik für Boxen (15.12.2026, Auftrag Ole „Gabelstapler, Paletten, Kisten“).
// Keine Bibliothek, kein three.js: reine Rechnung, damit sie sich auch ohne Browser prüfen lässt.
// Körper = Gruppe von Boxen (Europalette: Deckbretter, 9 Klötze, 3 Bodenbretter), mit Masse, Schwerpunkt im Ursprung.
// Kontakte: Eckpunkte jeder Box gegen die andere Box (kleinste Eindringtiefe → Normale), dazu Boden und Wände.
// Löser: wiederholte Impulse (Gleiten, Reibung), kleine Zeitschritte, Schlafen ruhender Körper, Aufwecken beim Anstoßen.
// Kinematische Körper (Gabelstapler, Gabel, Figuren) werden von außen bewegt und schieben alles weg (unendliche Masse).
// Koordinaten: y nach oben. Der Boden kommt aus grund(x, z, y) → Höhe; Wände aus wand(x, z) → null oder { nx, nz, tiefe }.
const EPS = 0.004;          // Eckpunkte bis hierher außerhalb zählen schon als Berührung (ruhende Stapel bleiben stabil)
const SCHLAF_V = 0.07, SCHLAF_W = 0.16, SCHLAF_T = 0.7;
const ZELLE = 1.6;
// Prüfpunkte einer Box: die 8 Ecken plus Punkte auf Kanten, die länger als 30 cm sind (sonst trägt eine lange, schmale Gabelzinke nur mit den Enden)
function punkte(h) {
	const pts = [], teil = a => Math.max(1, Math.round(a * 2 / 0.26));
	const [nx, ny, nz] = [teil(h[0]), teil(h[1]), teil(h[2])];
	const set = new Set(), add = (x, y, z) => { const k = x.toFixed(3) + ',' + y.toFixed(3) + ',' + z.toFixed(3); if (!set.has(k)) { set.add(k); pts.push([x, y, z]); } };
	for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i <= nx; i++) add(-h[0] + 2 * h[0] * i / nx, sy * h[1], sz * h[2]);   // Kanten entlang x
	for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i <= ny; i++) add(sx * h[0], -h[1] + 2 * h[1] * i / ny, sz * h[2]);   // entlang y
	for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (let i = 0; i <= nz; i++) add(sx * h[0], sy * h[1], -h[2] + 2 * h[2] * i / nz);   // entlang z
	return pts;
}

export class Starr {
	constructor(opt = {}) {
		this.g = opt.g ?? 9.81;
		this.grund = opt.grund || (() => 0);
		this.wand = opt.wand || null;
		this.dyn = [];         // bewegliche Körper (Index = Kennung im Netz)
		this.kin = [];         // kinematische Körper
		this.stat = [];        // feste Körper (Regale)
		this.statGitter = new Map();
				this.kont = [];
		this.dt = 1 / 120;
		this.unruhe = 0;       // wie viele Körper wach sind (für die Anzeige und fürs Senden)
		this.schlaege = [];    // Aufprälle dieses Bildes: { x, y, z, v } (für den Ton)
	}
	// def: { shapes: [{ h: [hx, hy, hz], c: [cx, cy, cz] }], m, box: [sx, sy, sz], mu, art }
	neuKoerper(def, x, y, z, yaw = 0, schlaf = true) {
		const b = this._neu(def, x, y, z, yaw, 0);
		b.id = this.dyn.length; b.dyn = true; b.schlaf = schlaf; b.heim = [x, y, z, yaw];
		this.dyn.push(b); return b;
	}
	neuKin(def, x = 0, y = -50, z = 0) { const b = this._neu({ ...def, m: 0 }, x, y, z, 0, 0); b.kinK = true; b.cyaw = 0; b.cnick = 0; b.akt = false; this.kin.push(b); return b; }
	neuFest(def, x, y, z, yaw = 0) {
		const b = this._neu({ ...def, m: 0 }, x, y, z, yaw, 0); b.fest = true; b.schlaf = true; this.stat.push(b); this._wuerfle(b, this.statGitter); return b;
	}
	_neu(def, x, y, z, yaw, nick) {
		const b = { def, m: def.m || 0, im: def.m ? 1 / def.m : 0, mu: def.mu ?? 0.55, art: def.art, shapes: def.shapes.map(s => ({ h: s.h, c: s.c, r: Math.hypot(...s.h), wc: [0, 0, 0], pts: punkte(s.h) })), x, y, z, qx: 0, qy: 0, qz: 0, qw: 1,
			vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, R: new Float64Array(9), iw: new Float64Array(9), schlaf: false, ruhe: 0, stempel: 0, grundZ: 0 };
		let rr = 0; for (const s of b.shapes) rr = Math.max(rr, Math.hypot(...s.c) + s.r); b.rad = rr;
		if (def.m) { const [sx, sy, sz] = def.box, k = def.m / 12; b.ib = [1 / (k * (sy * sy + sz * sz)), 1 / (k * (sx * sx + sz * sz)), 1 / (k * (sx * sx + sy * sy))]; } else b.ib = [0, 0, 0];
		this._pose(b, yaw, nick); this._welt(b); return b;
	}
	// Lage aus Gieren (um y) und Nicken (um x)
	_pose(b, yaw, nick = 0) {
		const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cx = Math.cos(nick / 2), sx = Math.sin(nick / 2);
		// q = qy * qx
		b.qw = cy * cx; b.qx = cy * sx; b.qy = sy * cx; b.qz = -sy * sx;
		this._matrix(b);
	}
	_matrix(b) {
		const { qx: x, qy: y, qz: z, qw: w } = b, R = b.R;
		R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w);
		R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w);
		R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y);
		const i = b.ib, I = b.iw;
		for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) I[r * 3 + c] = R[r * 3] * i[0] * R[c * 3] + R[r * 3 + 1] * i[1] * R[c * 3 + 1] + R[r * 3 + 2] * i[2] * R[c * 3 + 2];
	}
	_welt(b) { // Mittelpunkte der Boxen in der Welt
		const R = b.R;
		for (const s of b.shapes) { const [cx, cy, cz] = s.c; s.wc[0] = b.x + R[0] * cx + R[1] * cy + R[2] * cz; s.wc[1] = b.y + R[3] * cx + R[4] * cy + R[5] * cz; s.wc[2] = b.z + R[6] * cx + R[7] * cy + R[8] * cz; }
	}
	_wuerfle(b, gitter) {
		const x0 = Math.floor((b.x - b.rad) / ZELLE), x1 = Math.floor((b.x + b.rad) / ZELLE), z0 = Math.floor((b.z - b.rad) / ZELLE), z1 = Math.floor((b.z + b.rad) / ZELLE);
		for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = i * 100003 + j; let a = gitter.get(k); if (!a) gitter.set(k, a = []); a.push(b); }
	}
	// kinematischen Körper für das nächste Bild setzen (Lage am Ende des Bildes); wird in schritt() sanft angefahren
	setzeKin(b, x, y, z, yaw, nick = 0, akt = true) {
		if (!b.akt || Math.hypot(x - b.x, y - b.y, z - b.z) > 4) { b.x = x; b.y = y; b.z = z; b.cyaw = yaw; b.cnick = nick; b.vx = b.vy = b.vz = b.wy = 0; this._pose(b, yaw, nick); this._welt(b); }
		b.p0 = [b.x, b.y, b.z]; b.yaw0 = b.cyaw; b.nick0 = b.cnick; b.p1 = [x, y, z]; b.yaw1 = b.yaw0 + Math.atan2(Math.sin(yaw - b.yaw0), Math.cos(yaw - b.yaw0)); b.nick1 = nick; b.akt = akt;
	}
	loeschKin(b) { b.akt = false; }

	wecke(b) { if (b.dyn && b.schlaf) { b.schlaf = false; b.ruhe = 0; } }
	bewegt(b) { return b.kinK ? (b.vx * b.vx + b.vy * b.vy + b.vz * b.vz > 0.0009 || b.wy * b.wy > 0.01 || b.wx * b.wx > 0.01) : (b.vx * b.vx + b.vy * b.vy + b.vz * b.vz > 0.0225 || b.wx * b.wx + b.wy * b.wy + b.wz * b.wz > 0.09); }

	// ein Bild: dt Sekunden in kleinen Schritten
	schritt(dt) {
		this.schlaege.length = 0;
		const n = Math.max(1, Math.min(6, Math.ceil(dt / this.dt))), h = dt / n;
		for (let s = 0; s < n; s++) {
			const f = (s + 1) / n;
			for (const k of this.kin) { // Lage zwischen letztem und diesem Bild
				if (!k.akt || !k.p0) continue;
				const ox = k.x, oy = k.y, oz = k.z, ay = k.yaw0 + (k.yaw1 - k.yaw0) * f, an = k.nick0 + (k.nick1 - k.nick0) * f;
				k.x = k.p0[0] + (k.p1[0] - k.p0[0]) * f; k.y = k.p0[1] + (k.p1[1] - k.p0[1]) * f; k.z = k.p0[2] + (k.p1[2] - k.p0[2]) * f;
				k.vx = (k.x - ox) / h; k.vy = (k.y - oy) / h; k.vz = (k.z - oz) / h; k.wy = (ay - k.cyaw) / h; k.cyaw = ay; k.cnick = an; k.wx = k.wz = 0;
				const lim = 14, v = Math.hypot(k.vx, k.vy, k.vz); if (v > lim) { k.vx *= lim / v; k.vy *= lim / v; k.vz *= lim / v; }
				this._pose(k, ay, an); this._welt(k);
			}
			this._teil(h);
		}
	}
	_teil(h) {
		const dyn = this.dyn, kin = this.kin, g = this.g;
		// 1) Geschwindigkeiten der wachen Körper
		let wach = 0;
		for (const b of dyn) {
			if (b.schlaf) continue; wach++;
			b.vy -= g * h;
			const d = 1 - Math.min(1, 0.08 * h); b.vx *= d; b.vz *= d; const dw = 1 - Math.min(1, 0.6 * h); b.wx *= dw; b.wy *= dw; b.wz *= dw;
		}
		this.unruhe = wach;
		const hatKin = kin.some(k => k.akt);
		if (!wach && !hatKin) return;
		// 2) Kontakte sammeln
		this.kont.length = 0; this.stempel++;
		const dg = new Map();
		for (const b of dyn) this._wuerfle(b, dg);
		for (const k of kin) if (k.akt) this._wuerfle(k, dg);
		const paare = (A, gitter, nurGroessere) => {
			const x0 = Math.floor((A.x - A.rad) / ZELLE), x1 = Math.floor((A.x + A.rad) / ZELLE), z0 = Math.floor((A.z - A.rad) / ZELLE), z1 = Math.floor((A.z + A.rad) / ZELLE), gesehen = new Set();
			for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
				const lst = gitter.get(i * 100003 + j); if (!lst) continue;
				for (const B of lst) {
					if (B === A || gesehen.has(B)) continue; gesehen.add(B);
					if (nurGroessere && B.dyn && !B.schlaf && B.id < A.id) continue; // wach-wach nur einmal
					const dx = A.x - B.x, dy = A.y - B.y, dz = A.z - B.z, rr = A.rad + B.rad; if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
					this._boxenPaar(A, B);
				}
			}
		};
		for (const A of dyn) if (!A.schlaf) { this._grund(A); paare(A, dg, true); paare(A, this.statGitter, false); }
		for (const K of kin) if (K.akt) { // kinematisch gegen schlafende Körper (die wachen findet paare() selbst)
			const x0 = Math.floor((K.x - K.rad) / ZELLE), x1 = Math.floor((K.x + K.rad) / ZELLE), z0 = Math.floor((K.z - K.rad) / ZELLE), z1 = Math.floor((K.z + K.rad) / ZELLE), gesehen = new Set();
			for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
				const lst = dg.get(i * 100003 + j); if (!lst) continue;
				for (const B of lst) {
					if (!B.dyn || !B.schlaf || gesehen.has(B)) continue; gesehen.add(B);
					const dx = K.x - B.x, dy = K.y - B.y, dz = K.z - B.z, rr = K.rad + B.rad; if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
					this._boxenPaar(K, B);
				}
			}
		}
		// Aufwecken: wacher, bewegter Körper berührt einen schlafenden
		for (const c of this.kont) { if (c.b && c.b.schlaf && c.a && !c.a.schlaf && this.bewegt(c.a)) this.wecke(c.b); if (c.a && c.a.schlaf && c.b && !c.b.schlaf && this.bewegt(c.b)) this.wecke(c.a); }
		// 3) Impulse lösen
		this._loese(h);
		// 4) Lage fortschreiben, schlafen legen
		for (const b of dyn) {
			if (b.schlaf) continue;
			if (!(Math.abs(b.vx + b.vy + b.vz + b.wx + b.wy + b.wz) < 1e5)) { this.zurueck(b); continue; }
			const v = Math.hypot(b.vx, b.vy, b.vz); if (v > 22) { b.vx *= 22 / v; b.vy *= 22 / v; b.vz *= 22 / v; }
			const w = Math.hypot(b.wx, b.wy, b.wz); if (w > 18) { b.wx *= 18 / w; b.wy *= 18 / w; b.wz *= 18 / w; }
			b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
			const wx = b.wx, wy = b.wy, wz = b.wz, qx = b.qx, qy = b.qy, qz = b.qz, qw = b.qw, k = 0.5 * h;
			b.qx += k * (wx * qw + wy * qz - wz * qy); b.qy += k * (wy * qw + wz * qx - wx * qz); b.qz += k * (wz * qw + wx * qy - wy * qx); b.qw += k * (-wx * qx - wy * qy - wz * qz);
			const l = Math.hypot(b.qx, b.qy, b.qz, b.qw) || 1; b.qx /= l; b.qy /= l; b.qz /= l; b.qw /= l;
			this._matrix(b); this._welt(b);
			if (b.y < -30) this.zurueck(b);
			if (v < SCHLAF_V && w < SCHLAF_W && b.beruehrt) { if ((b.ruhe += h) > SCHLAF_T) { b.schlaf = true; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; b.neuGelegt = true; } } else b.ruhe = 0;
			b.beruehrt = false;
		}
	}
	zurueck(b) { const [x, y, z, yaw] = b.heim; b.x = x; b.y = y; b.z = z; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; this._pose(b, yaw); this._welt(b); b.schlaf = false; b.ruhe = 0; }

	// Boden und Wand gegen die Ecken jeder Box
	_grund(A) {
		const R = A.R;
		for (const s of A.shapes) {
			const wc = s.wc;
			for (const [sx, sy, sz] of s.pts) {
				const px = wc[0] + R[0] * sx + R[1] * sy + R[2] * sz, py = wc[1] + R[3] * sx + R[4] * sy + R[5] * sz, pz = wc[2] + R[6] * sx + R[7] * sy + R[8] * sz;
				const gy = this.grund(px, pz, py);
				if (gy !== null && py < gy + EPS) { this.kont.push({ a: null, b: A, px, py, pz, nx: 0, ny: 1, nz: 0, tief: gy - py, mu: 0.6 }); A.beruehrt = true; }
				if (this.wand) { const w = this.wand(px, pz); if (w) { this.kont.push({ a: null, b: A, px, py, pz, nx: w.nx, ny: 0, nz: w.nz, tief: w.tiefe, mu: 0.3 }); A.beruehrt = true; } }
			}
		}
	}
	_boxenPaar(A, B) {
		for (const sa of A.shapes) for (const sb of B.shapes) {
			const dx = sa.wc[0] - sb.wc[0], dy = sa.wc[1] - sb.wc[1], dz = sa.wc[2] - sb.wc[2], rr = sa.r + sb.r + 0.02; if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
			const vorher = this.kont.length;
			this._ecken(B, sb, A, sa); this._ecken(A, sa, B, sb);
			if (this.kont.length > vorher) { A.beruehrt = true; B.beruehrt = true; }
		}
	}
	// Ecken der Box P liegen in der Box Q? Kontakt: a = Q, b = P, Normale von Q nach P
	_ecken(Q, sq, P, sp) {
		const RQ = Q.R, RP = P.R, hq = sq.h, cq = sq.wc, hp = sp.h, cp = sp.wc;
		const u0x = RQ[0], u0y = RQ[3], u0z = RQ[6], u1x = RQ[1], u1y = RQ[4], u1z = RQ[7], u2x = RQ[2], u2y = RQ[5], u2z = RQ[8];
		for (const [sx, sy, sz] of sp.pts) {
			const px = cp[0] + RP[0] * sx + RP[1] * sy + RP[2] * sz, py = cp[1] + RP[3] * sx + RP[4] * sy + RP[5] * sz, pz = cp[2] + RP[6] * sx + RP[7] * sy + RP[8] * sz;
			const dx = px - cq[0], dy = py - cq[1], dz = pz - cq[2];
			const d0 = dx * u0x + dy * u0y + dz * u0z, d1 = dx * u1x + dy * u1y + dz * u1z, d2 = dx * u2x + dy * u2y + dz * u2z;
			const t0 = hq[0] - Math.abs(d0), t1 = hq[1] - Math.abs(d1), t2 = hq[2] - Math.abs(d2);
			if (t0 < -EPS || t1 < -EPS || t2 < -EPS) continue;
			let nx, ny, nz, tief;
			if (t0 <= t1 && t0 <= t2) { const s = d0 < 0 ? -1 : 1; nx = u0x * s; ny = u0y * s; nz = u0z * s; tief = t0; }
			else if (t1 <= t2) { const s = d1 < 0 ? -1 : 1; nx = u1x * s; ny = u1y * s; nz = u1z * s; tief = t1; }
			else { const s = d2 < 0 ? -1 : 1; nx = u2x * s; ny = u2y * s; nz = u2z * s; tief = t2; }
			if (tief > 0.45) continue; // sinnlos tief: ignorieren
			this.kont.push({ a: Q, b: P, px, py, pz, nx, ny, nz, tief, mu: Math.sqrt(Q.mu * P.mu) });
		}
	}

	_loese(h) {
		const K = this.kont; if (!K.length) return;
		const eff = b => (b && !b.schlaf && !b.kinK && !b.fest) ? b.im : 0;
		for (const c of K) {
			const A = c.a, B = c.b, imA = eff(A), imB = eff(B);
			c.imA = imA; c.imB = imB;
			c.ax = A ? c.px - A.x : 0; c.ay = A ? c.py - A.y : 0; c.az = A ? c.pz - A.z : 0;
			c.bx = c.px - B.x; c.by = c.py - B.y; c.bz = c.pz - B.z;
			// Tangenten
			let tx, ty, tz; if (Math.abs(c.nx) < 0.6) { tx = 0; ty = c.nz; tz = -c.ny; } else { tx = -c.nz; ty = 0; tz = c.nx; }
			let l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; c.t1x = tx; c.t1y = ty; c.t1z = tz;
			c.t2x = c.ny * tz - c.nz * ty; c.t2y = c.nz * tx - c.nx * tz; c.t2z = c.nx * ty - c.ny * tx;
			c.kn = this._k(c, c.nx, c.ny, c.nz); c.k1 = this._k(c, c.t1x, c.t1y, c.t1z); c.k2 = this._k(c, c.t2x, c.t2y, c.t2z);
			c.jn = 0; c.j1 = 0; c.j2 = 0;
			const vn = this._vn(c);
			c.bias = Math.min(3.2, 0.2 * Math.max(0, c.tief - 0.003) / h);
			c.fed = vn < -1.6 ? -0.12 * vn : 0; // kleiner Rückprall bei hartem Aufprall
			if (vn < -1.3 && this.schlaege.length < 8) this.schlaege.push({ x: c.px, y: c.py, z: c.pz, v: -vn });
		}
		for (let it = 0; it < 10; it++) for (const c of K) {
			if (!c.imA && !c.imB) continue;
			const A = c.a, B = c.b;
			// Reibung
			const vr = this._rel(c);
			const m = c.mu * c.jn;
			let d1 = -(vr[0] * c.t1x + vr[1] * c.t1y + vr[2] * c.t1z) / c.k1, d2 = -(vr[0] * c.t2x + vr[1] * c.t2y + vr[2] * c.t2z) / c.k2;
			let n1 = c.j1 + d1, n2 = c.j2 + d2; const ln = Math.hypot(n1, n2); if (ln > m) { const s = m / (ln || 1); n1 *= s; n2 *= s; }
			d1 = n1 - c.j1; d2 = n2 - c.j2; c.j1 = n1; c.j2 = n2;
			if (d1 || d2) this._impuls(c, c.t1x * d1 + c.t2x * d2, c.t1y * d1 + c.t2y * d2, c.t1z * d1 + c.t2z * d2);
			// Normale
			const v2 = this._rel(c), vn = v2[0] * c.nx + v2[1] * c.ny + v2[2] * c.nz;
			let dn = -(vn - Math.max(c.bias, c.fed)) / c.kn; const neu = Math.max(0, c.jn + dn); dn = neu - c.jn; c.jn = neu;
			if (dn) this._impuls(c, c.nx * dn, c.ny * dn, c.nz * dn);
		}
	}
	// relative Geschwindigkeit des Berührpunkts: b gegen a
	_rel(c) {
		const A = c.a, B = c.b;
		let vx = B.vx + B.wy * c.bz - B.wz * c.by, vy = B.vy + B.wz * c.bx - B.wx * c.bz, vz = B.vz + B.wx * c.by - B.wy * c.bx;
		if (A) { vx -= A.vx + A.wy * c.az - A.wz * c.ay; vy -= A.vy + A.wz * c.ax - A.wx * c.az; vz -= A.vz + A.wx * c.ay - A.wy * c.ax; }
		return [vx, vy, vz];
	}
	_vn(c) { const v = this._rel(c); return v[0] * c.nx + v[1] * c.ny + v[2] * c.nz; }
	_k(c, x, y, z) { // 1 / effektive Masse in Richtung (x, y, z)
		let k = c.imA + c.imB;
		if (c.imB) k += this._drehk(c.b, c.bx, c.by, c.bz, x, y, z);
		if (c.imA) k += this._drehk(c.a, c.ax, c.ay, c.az, x, y, z);
		return k || 1e-9;
	}
	_drehk(b, rx, ry, rz, x, y, z) { // n · ((I⁻¹ (r × n)) × r)
		const cx = ry * z - rz * y, cy = rz * x - rx * z, cz = rx * y - ry * x, I = b.iw;
		const ix = I[0] * cx + I[1] * cy + I[2] * cz, iy = I[3] * cx + I[4] * cy + I[5] * cz, iz = I[6] * cx + I[7] * cy + I[8] * cz;
		return (iy * rz - iz * ry) * x + (iz * rx - ix * rz) * y + (ix * ry - iy * rx) * z;
	}
	_impuls(c, jx, jy, jz) {
		const B = c.b, A = c.a;
		if (c.imB) { B.vx += jx * c.imB; B.vy += jy * c.imB; B.vz += jz * c.imB; this._dreh(B, c.bx, c.by, c.bz, jx, jy, jz, 1); }
		if (c.imA) { A.vx -= jx * c.imA; A.vy -= jy * c.imA; A.vz -= jz * c.imA; this._dreh(A, c.ax, c.ay, c.az, jx, jy, jz, -1); }
	}
	_dreh(b, rx, ry, rz, jx, jy, jz, s) {
		const cx = (ry * jz - rz * jy) * s, cy = (rz * jx - rx * jz) * s, cz = (rx * jy - ry * jx) * s, I = b.iw;
		b.wx += I[0] * cx + I[1] * cy + I[2] * cz; b.wy += I[3] * cx + I[4] * cy + I[5] * cz; b.wz += I[6] * cx + I[7] * cy + I[8] * cz;
	}

	// Zustand für das Netz / zum Setzen
	zustand(b) { return [b.x, b.y, b.z, b.qx, b.qy, b.qz, b.qw]; }
	setzeZustand(b, z, schlaf) {
		b.x = z[0]; b.y = z[1]; b.z = z[2]; b.qx = z[3]; b.qy = z[4]; b.qz = z[5]; b.qw = z[6]; const l = Math.hypot(b.qx, b.qy, b.qz, b.qw) || 1; b.qx /= l; b.qy /= l; b.qz /= l; b.qw /= l;
		b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; this._matrix(b); this._welt(b); b.schlaf = !!schlaf; b.ruhe = 0;
	}
}
// Eine Box-Gestalt (für Körper mit einer Box): halbe Maße
export const kiste = (sx, sy, sz, m, art, mu = 0.55) => ({ shapes: [{ h: [sx / 2, sy / 2, sz / 2], c: [0, 0, 0] }], m, box: [sx, sy, sz], mu, art });

// Europalette 1200 × 800 × 144 mm: Deck 44 mm (die Rechenbox ist dicker als das Brett, damit nichts durchrutscht), 9 Klötze, 3 Bodenbretter.
// Ursprung = Mitte der Palette in 72 mm Höhe. Lange Seite = x. Gabelöffnungen: Klötze lassen 382 mm (quer zur Längsseite) bzw. 182 mm frei.
export const PAL = { L: 1.2, B: 0.8, H: 0.144 };
export function europalette() {
	const y0 = -0.072, shapes = [];
	shapes.push({ h: [0.6, 0.022, 0.4], c: [0, y0 + 0.122, 0] }); // Deck (y 0,100 … 0,144)
	for (const x of [-0.5275, 0, 0.5275]) for (const z of [-0.3275, 0, 0.3275]) shapes.push({ h: [0.0725, 0.039, 0.0725], c: [x, y0 + 0.061, z] }); // Klötze (y 0,022 … 0,100)
	for (const z of [-0.3275, 0, 0.3275]) shapes.push({ h: [0.6, 0.011, 0.0725], c: [0, y0 + 0.011, z] }); // Bodenbretter
	return { shapes, m: 24, box: [1.2, 0.144, 0.8], mu: 0.55, art: 'pal' };
}
