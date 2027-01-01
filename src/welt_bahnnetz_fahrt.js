// Bahnnetz (31.12.2026): Zugwege und Fahrplan. Ein Zugweg (Weg) ist eine Folge von Gleisstücken aus daten/strasse/bahnnetz.json ("fahrten": hin / rueck = [[Gleis, Richtung], …]),
// zu einer durchgehenden Linie zusammengesetzt. Fahrplan rein aus der Uhr (Date.now()): Zeit-Weg-Tabelle mit Halten (Fahrdynamik: Höchsttempo je Strecke und Bogenradius, Anfahren, Bremsen),
// deshalb sehen alle Mitspieler dieselben Züge am selben Ort.
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;

export class Weg {
	// G = Gleisliste (Float32-Felder x, y, z, cum), teile = [[gi, richtung], …]
	constructor(G, teile) {
		const X = [], Y = [], Z = [], V = [], segs = []; let off = 0;
		for (const [gi, e] of teile) {
			const g = G[gi], n = g.n, L = g.cum[n - 1], v = g.v || (g.spur < 1200 ? 30 : g.kl === 'haupt' ? 80 : 30);
			segs.push({ gi, e, off, len: L });
			for (let k = X.length ? 1 : 0; k < n; k++) { const i = e ? n - 1 - k : k; X.push(g.x[i]); Y.push(g.y[i]); Z.push(g.z[i]); V.push(v); }
			off += L;
		}
		const n = X.length; this.n = n; this.X = Float32Array.from(X); this.Y = Float32Array.from(Y); this.Z = Float32Array.from(Z); this.V = Float32Array.from(V); this.segs = segs;
		const C = new Float32Array(n); for (let i = 1; i < n; i++) C[i] = C[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]); this.C = C; this.laenge = C[n - 1];
	}
	// Wegposition (Meter) für Gleis gi bei Gleismeter s (erstes Vorkommen), sonst −1
	sVon(gi, s) { for (const q of this.segs) if (q.gi === gi) return q.off + (q.e ? q.len - s : s); return -1; }
	// Pose bei s: Lage, Höhe, Richtung (verlängert geradeaus über Anfang und Ende hinaus)
	pose(s, o = {}) {
		const C = this.C, n = this.n;
		let i;
		if (s <= 0) i = 0; else if (s >= this.laenge) i = n - 2; else { let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (C[m] <= s) a = m; else b = m; } i = a; }
		const l = (C[i + 1] - C[i]) || 1, f = (s - C[i]) / l, dx = (this.X[i + 1] - this.X[i]) / l, dz = (this.Z[i + 1] - this.Z[i]) / l;
		if (s < 0 || s > this.laenge) { const k = s < 0 ? 0 : n - 1; o.x = this.X[k] + dx * (s - C[k]); o.z = this.Z[k] + dz * (s - C[k]); o.y = this.Y[k]; }
		else { o.x = this.X[i] + (this.X[i + 1] - this.X[i]) * f; o.z = this.Z[i] + (this.Z[i + 1] - this.Z[i]) * f; o.y = this.Y[i] + (this.Y[i + 1] - this.Y[i]) * f; }
		o.tx = dx; o.tz = dz; o.steig = (this.Y[i + 1] - this.Y[i]) / l; return o;
	}
}

// Zeit-Weg-Profil eines Zuges auf einem Weg. halte = [[Name, s, Haltezeit], …]; Rückgabe-Felder: S[], T[], V[] (Stützpunkte, bei Halten doppelt: Ankunft/Abfahrt), dauer
export function profil(weg, halte, opt) {
	const ds = 10, L = weg.laenge, n = Math.floor(L / ds) + 1, vmax = opt.vmax, aAn = opt.aAn, aBr = opt.aBr, dwell = opt.halt;
	const cap = new Float32Array(n), kr = new Float32Array(n);
	// Krümmung aus Dreipunkt-Richtungsänderung über 3 Stützstellen (30 m), danach geglättet
	for (let i = 2; i < n - 2; i++) {
		const a = weg.pose((i - 2) * ds), b = weg.pose(i * ds), c = weg.pose((i + 2) * ds);
		const w = Math.abs(Math.atan2(a.tx * c.tz - a.tz * c.tx, a.tx * c.tx + a.tz * c.tz)); kr[i] = w / (4 * ds);
	}
	const gl = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let k = -3; k <= 3; k++) m = Math.max(m, kr[klemme(i + k, 0, n - 1)]); gl[i] = m; }
	const vs = new Float32Array(n);
	for (let i = 0; i < n; i++) {
		const p = weg.pose(i * ds); let k = Math.round(i * ds / ((weg.C[weg.n - 1] / (weg.n - 1)) || 5)); k = klemme(k, 0, weg.n - 1);
		const vt = (weg.V[k] || 80) / 3.6, R = 1 / Math.max(gl[i], 1e-4);
		cap[i] = Math.min(vmax, vt, Math.sqrt(1.8 * R)); vs[i] = cap[i];
	}
	vs[0] = Math.min(vs[0], 12); vs[n - 1] = Math.min(vs[n - 1], 12);
	const stopI = halte.map(h => klemme(Math.round(h[1] / ds), 1, n - 2)); for (const i of stopI) vs[i] = 0;
	for (let i = 1; i < n; i++) vs[i] = Math.min(vs[i], Math.sqrt(vs[i - 1] * vs[i - 1] + 2 * aAn * ds));
	for (let i = n - 2; i >= 0; i--) vs[i] = Math.min(vs[i], Math.sqrt(vs[i + 1] * vs[i + 1] + 2 * aBr * ds));
	const S = [], T = [], V = []; let t = 0; const halteSet = new Map(), dwellVon = new Map(); stopI.forEach((i, k) => { halteSet.set(i, halte[k][0]); dwellVon.set(i, halte[k][2] ?? dwell); });
	for (let i = 0; i < n; i++) {
		if (i > 0) t += ds / Math.max(0.6, (vs[i - 1] + vs[i]) / 2);
		S.push(i * ds); T.push(t); V.push(vs[i]);
		if (halteSet.has(i)) { t += dwellVon.get(i); S.push(i * ds); T.push(t); V.push(0); }
	}
	return { S, T, V, dauer: t, halteIdx: stopI, halteName: halte.map(h => h[0]), dwells: halte.map(h => h[2] ?? dwell), cap };
}
// Stand zur Zeit t (Sekunden seit Beginn dieses Laufs): { s, v, halt (Haltestelle oder ''), tHalt }
export function stand(pr, t) {
	const T = pr.T, S = pr.S, V = pr.V; if (t <= 0) return { s: -1e4, v: 0, halt: '', tHalt: 0 };
	let a = 0, b = T.length - 1; if (t >= T[b]) return { s: S[b] + 1e4, v: V[b], halt: '', tHalt: 0 };
	while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= t) a = m; else b = m; }
	const f = (t - T[a]) / ((T[b] - T[a]) || 1), s = S[a] + (S[b] - S[a]) * f, v = V[a] + (V[b] - V[a]) * f;
	let halt = '', tH = 0, k = -1; if (S[a] === S[b]) { k = pr.halteIdx.indexOf(Math.round(S[a] / 10)); halt = k >= 0 ? pr.halteName[k] : ''; tH = t - T[a]; }
	return { s, v, halt, tHalt: tH, bis: (pr.dwells[k] ?? 0) - tH };
}
