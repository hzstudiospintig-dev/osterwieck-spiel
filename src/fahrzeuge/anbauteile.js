// Tuning-Anbauteile (28.12.2026): Frontlippe, Seitenschweller, Diffusor, Streifen und Bremssättel. Alle Formen folgen den Maßen des Modells
// (Umriss von oben fB, Unterkante fU), passen also an jedes Auto. Je Farbe ein Gitter = ein Zeichenaufruf. Aufgerufen aus tuneKarosserie (karosserie.js).
import * as THREE from 'three';
import { Sammler, kurve } from './karosserie.js';

const SCHWARZ = 0x111214, EDELSTAHL = 0xb4b9be;

// Ein Querschnitt [[nach außen, y], …] entlang eines Weges [{x, z, nx, nz, y}] ziehen; an der Wagenmitte gespiegelt
function ziehe(S, weg, profil, enden = false) {
	const p = weg.map(w => profil.map(([a, y]) => [w.x + w.nx * a, w.y + y, w.z + w.nz * a]));
	for (let i = 0; i < weg.length - 1; i++) for (let j = 0; j < profil.length - 1; j++) {
		const dy = profil[j + 1][1] - profil[j][1], da = profil[j + 1][0] - profil[j][0], l = Math.hypot(dy, da) || 1; // Normale im Querschnitt: Profil läuft von oben nach außen nach unten
		const n = w => [w.nx * -dy / l, da / l, w.nz * -dy / l];
		S.flaeche(p[i][j], p[i][j + 1], p[i + 1][j + 1], p[i + 1][j], n(weg[i]), n(weg[i]), n(weg[i + 1]), n(weg[i + 1]), true);
	}
	if (enden) for (const [q, r] of [[p[0], 1], [p[p.length - 1], -1]]) for (let j = 1; j < q.length - 1; j++) S.platt(q[0], q[j], q[j + 1], q[j + 1], [0, 0, r], true);
}

// w = { lippe, schweller, diffusor }: 0 aus · 1 schwarz · 2 Wagenfarbe (Diffusor: Edelstahl) · 3 Edelstahl. Rückgabe { trim, lack }: Gitter oder null
export function baueAnbau(M, fU, w) {
	const S = { trim: new Sammler(), lack: new Sammler() }, fB = kurve(M.breite), Ra = M.radR + (M.radluft ?? 0.045), Z = s => M.L / 2 - s;
	const farbe = v => { const q = v === 2 ? S.lack : S.trim; q.farbe(v === 3 ? EDELSTAHL : v === 2 ? 0xffffff : SCHWARZ); return q; };
	if (w.lippe) { // Lippe rund um den Bug bis kurz vor den Radausschnitt, vorn als Schwert vorstehend
		const ende = M.vorn - Ra - 0.03, yU = Math.min(fU(0.3), fU(0.5)), weg = [{ x: 0, z: Z(0.03), nx: 0, nz: 1, y: yU }], N = 16;
		for (let i = 0; i <= N; i++) {
			const s = ende * (i / N) ** 1.7, d = 0.012, x0 = fB(Math.max(0, s - d)), x1 = fB(s + d), l = Math.hypot(x1 - x0, 2 * d) || 1; // Normale quer zum Umriss
			weg.push({ x: fB(s), z: Z(s + 0.03), nx: 2 * d / l, nz: (x1 - x0) / l, y: yU });
		}
		ziehe(farbe(w.lippe), weg, [[-0.06, 0.075], [-0.004, 0.06], [0.004, 0.012], [0.034, 0.002], [0.034, -0.018], [-0.12, -0.018]], true);
	}
	if (w.schweller) { // Schwert unter den Türen zwischen den Rädern
		const s0 = M.vorn + Ra + 0.03, s1 = M.vorn + M.radstand - Ra - 0.03, weg = [];
		for (let i = 0; i <= 8; i++) { const s = s0 + (s1 - s0) * i / 8, rand = i === 0 || i === 8 ? -0.012 : 0; weg.push({ x: fB(s) + rand, z: Z(s), nx: 1, nz: 0, y: fU(s) }); }
		ziehe(farbe(w.schweller), weg, [[-0.03, 0.075], [-0.006, 0.065], [0.004, 0.02], [0.03, 0.006], [0.03, -0.016], [-0.12, -0.016]], true);
	}
	if (w.diffusor) { // Platte unter dem Heck mit fünf Finnen
		const q = farbe(w.diffusor === 2 ? 3 : 1), b = M.B * 0.32, L = M.L, s0 = L - 0.46, n = 6, P = i => { const s = s0 + (L - 0.035 - s0) * i / n; return [s, fU(s) - 0.012]; };
		for (let i = 0; i < n; i++) { const [a, ya] = P(i), [c, yc] = P(i + 1); q.platt([0, ya, Z(a)], [b, ya, Z(a)], [b, yc, Z(c)], [0, yc, Z(c)], [0, -1, 0], true); }
		const [e, ye] = P(n); q.platt([0, ye, Z(e)], [b, ye, Z(e)], [b, ye + 0.05, Z(e + 0.012)], [0, ye + 0.05, Z(e + 0.012)], [0, 0, -1], true);
		for (const x of [0, 0.5, 0.98]) for (let i = 1; i < n; i++) { // Finnen: stehen nach unten, hinten am höchsten
			const [a, ya] = P(i), [c, yc] = P(i + 1), ta = 0.01 + 0.034 * (i - 1) / (n - 1), tc = 0.01 + 0.034 * i / (n - 1), X = b * x;
			for (const v of [-1, 1]) q.platt([X + v * 0.006, ya, Z(a)], [X + v * 0.006, yc, Z(c)], [X + v * 0.006, yc - tc, Z(c)], [X + v * 0.006, ya - ta, Z(a)], [v, 0, 0], x > 0);
			if (i === n - 1) q.platt([X - 0.006, yc + 0.03, Z(c)], [X + 0.006, yc + 0.03, Z(c)], [X + 0.006, yc - tc, Z(c)], [X - 0.006, yc - tc, Z(c)], [0, 0, -1], x > 0);
		}
	}
	return { trim: S.trim.p.length ? S.trim.fertig() : null, lack: S.lack.p.length ? S.lack.fertig() : null };
}

// Äußerste Fläche eines Gitters an Rasterpunkten: a, b = Achsen des Rasters, c = Achse der Höhe (0 x, 1 y, 2 z). Ein Durchlauf über alle Dreiecke.
function abtasten(geo, a, b, c, A, B) {
	const p = geo.attributes.position.array, aus = new Float32Array(A.length * B.length).fill(-1e9), st = B.length;
	const von = (R, w) => { let i = 0; while (i < R.length && R[i] < w) i++; return i; };
	for (let i = 0; i < p.length; i += 9) {
		const a0 = p[i + a], a1 = p[i + 3 + a], a2 = p[i + 6 + a], b0 = p[i + b], b1 = p[i + 3 + b], b2 = p[i + 6 + b];
		const amax = Math.max(a0, a1, a2), bmax = Math.max(b0, b1, b2), det = (b1 - b2) * (a0 - a2) + (a2 - a1) * (b0 - b2); if (Math.abs(det) < 1e-10) continue;
		const jb = von(B, Math.min(b0, b1, b2)); if (jb >= B.length || B[jb] > bmax) continue;
		for (let k = von(A, Math.min(a0, a1, a2)); k < A.length && A[k] <= amax; k++) for (let j = jb; j < B.length && B[j] <= bmax; j++) {
			const u = ((b1 - b2) * (A[k] - a2) + (a2 - a1) * (B[j] - b2)) / det, v = ((b2 - b0) * (A[k] - a2) + (a0 - a2) * (B[j] - b2)) / det;
			if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
			const h = u * p[i + c] + v * p[i + 3 + c] + (1 - u - v) * p[i + 6 + c]; if (h > aus[k * st + j]) aus[k * st + j] = h;
		}
	}
	return aus;
}

// Streifen: 1 Doppelstreifen über Haube, Dach und Heck · 2 ein breiter Streifen in der Mitte · 3 Seitenstreifen über dem Schweller.
// Die Höhe kommt aus dem Lack-Gitter des Autos; wo kein Lack ist (Scheiben, Dachöffnung), bleibt der Streifen offen.
export function baueStreifen(M, lackGeo, fO, form, farbe, stoff = false) {
	const S = new Sammler().farbe(farbe), L = M.L, Ra = M.radR + (M.radluft ?? 0.045);
	const legen = (A, B, a, b, c, ab, gueltig, spiegeln) => { // Raster → Vierecke, 4 mm über dem Lack
		const h = abtasten(lackGeo, a, b, c, A, B), st = B.length;
		const pkt = (k, j) => { const p = [0, 0, 0]; p[a] = A[k]; p[b] = B[j]; p[c] = h[k * st + j] + ab; return p; };
		const nor = (k, j) => { // Normale aus der Neigung zu den Nachbarn
			const g = (k0, j0, k1, j1, d) => { const x = h[k0 * st + j0], y = h[k1 * st + j1]; return x < -1e8 || y < -1e8 || Math.abs(x - y) > 0.12 ? 0 : (y - x) / d; };
			const k0 = Math.max(0, k - 1), k1 = Math.min(A.length - 1, k + 1), j0 = Math.max(0, j - 1), j1 = Math.min(st - 1, j + 1), n = [0, 0, 0];
			n[a] = -g(k0, j, k1, j, A[k1] - A[k0]); n[b] = -g(k, j0, k, j1, B[j1] - B[j0]); n[c] = 1; const l = Math.hypot(...n); return n.map(v => v / l);
		};
		for (let k = 0; k < A.length - 1; k++) for (let j = 0; j < st - 1; j++) {
			const e = [[k, j], [k, j + 1], [k + 1, j + 1], [k + 1, j]], H = e.map(([x, y]) => h[x * st + y]);
			if (Math.max(...H) - Math.min(...H) > 0.11 || !e.every(([x, y], i) => gueltig(H[i], B[y]))) continue;
			S.flaeche(...e.map(([x, y]) => pkt(x, y)), ...e.map(([x, y]) => nor(x, y)), spiegeln);
		}
	};
	const reihe = (von, bis, d) => { const n = Math.ceil((bis - von) / d); return Array.from({ length: n + 1 }, (_, i) => von + (bis - von) * i / n); };
	if (form === 3) {
		const y0 = Math.max(0.27, M.unten[5]?.[1] + 0.12 || 0.3), z0 = L / 2 - (M.vorn + M.radstand - Ra - 0.06), z1 = L / 2 - (M.vorn + Ra + 0.06);
		for (const [u, o] of [[0, 0.075], [0.095, 0.115]]) legen(reihe(y0 + u, y0 + o, 0.04), reihe(z0, z1, 0.09), 1, 2, 0, 0.004, h => h > M.B * 0.4, true);
	} else {
		const Bz = reihe(-L / 2 + 0.03, L / 2 - 0.03, 0.055), ok = (h, z) => { const s = L / 2 - z; return h > fO(s) - 0.1 && !(stoff && s > M.frontscheibe[1] - 0.12 && s < M.heckscheibe[0] + 0.05); }; // Stoffverdeck bleibt frei
		if (form === 1) legen(reihe(0.075, 0.275, 0.05), Bz, 0, 2, 1, 0.004, ok, true);
		else legen(reihe(-0.24, 0.24, 0.06), Bz, 0, 2, 1, 0.004, ok, false);
	}
	return S.p.length ? S.fertig() : null;
}

// Bremssattel hinter den Speichen (Rad-Koordinaten: Achse = x, außen = +x). Er hängt an der Lenkgruppe und dreht sich nicht mit.
export function baueSattel(M, farbe, gross) {
	const S = new Sammler().farbe(farbe), xa = (M.reifenBreite ?? 0.225) / 2 - 0.01, a = xa - 0.05, i = xa - 0.12, r0 = 0.088, r1 = gross ? 0.168 : 0.15, halb = gross ? 0.62 : 0.45, N = 6;
	const p = (r, w, x) => [x, r * Math.sin(w), -r * Math.cos(w)]; // hinten an der Scheibe (Fahrtrichtung +z)
	for (let k = 0; k < N; k++) {
		const w0 = -halb + 2 * halb * k / N, w1 = -halb + 2 * halb * (k + 1) / N, m = (w0 + w1) / 2;
		S.platt(p(r0, w0, a), p(r1, w0, a), p(r1, w1, a), p(r0, w1, a), [1, 0, 0]);
		S.platt(p(r1, w0, a), p(r1, w1, a), p(r1, w1, i), p(r1, w0, i), [0, Math.sin(m), -Math.cos(m)]);
	}
	for (const w of [-halb, halb]) S.platt(p(r0, w, a), p(r1, w, a), p(r1, w, i), p(r0, w, i), [0, Math.sign(w) * Math.cos(w), Math.sin(Math.abs(w))]);
	return S.fertig();
}
