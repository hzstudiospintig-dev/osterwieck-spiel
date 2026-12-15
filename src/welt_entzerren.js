// Z-Fighting-Schutz für Gebäudeflächen (Auftrag 11, 15.12.2026).
// Ursache in den Kacheldaten (werkzeug/baue_stadt.py): Viele Häuser haben Wand- und Dachflächen, die in DERSELBEN Ebene liegen und sich überlappen
// (z. B. Untergeschoss-Wand 0–5,7 m und Giebelwand 4,2–9,8 m auf einer Linie, doppelte Dachpolygone, Wandstücke ineinander). Die Ebenen sind mathematisch gleich,
// aber verschieden trianguliert: die Tiefenwerte weichen um Rundungsfehler ab und beim Bewegen gewinnt mal die eine, mal die andere Fläche (Flackern).
// Mehr Tiefenpuffer-Auflösung hilft dabei nicht. Hier wird jede überlappende Fläche vor dem Bauen der Gitter um 5 cm entlang ihrer Normalen nach vorn geschoben
// (nur die später gelisteten; Stufen 5 cm, 10 cm, … bei Mehrfachlagen). Das sieht niemand, kostet nur beim Kachelbau Rechenzeit (Zellen-Hash, linear) und nichts beim Zeichnen.
// Wird in welt_amt.js: baueHaeuser() einmal je Kachel mit der Hausliste aufgerufen. Die Hausdaten werden dabei verändert, aber nur einmal (Marke _z).
// Wenn der Kachelbau die Überlappungen selbst entfernt, bleibt dieser Schutz harmlos (findet nichts). Prüfen: werkzeug/pruefe_koplanar.js (zscan).
const SCHUB = 0.05, TOL = 0.006; // 5 cm: so viel Abstand trägt der normale 24-Bit-Tiefenpuffer bis ~500 m (Auflösung z²/(near·2²⁴) = 1,5 cm bei 300 m)

const inDreieck = (px, py, a, b, c) => {
	const d1 = (px - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (py - b[1]), d2 = (px - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (py - c[1]), d3 = (px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1]);
	const e = 1e-6; return !((d1 < -e || d2 < -e || d3 < -e) && (d1 > e || d2 > e || d3 > e));
};
// Dreiecke als 2D-Punkte: tris = [[a, b, c], …], a = [x, y]
const proben = tris => { const r = []; for (const [a, b, c] of tris) { const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3; r.push([mx, my]); for (const q of [a, b, c]) r.push([mx + (q[0] - mx) * 0.6, my + (q[1] - my) * 0.6]); } return r; };
const ueberlappt = (A, B) => { // A, B = { tris, pr }
	for (const [x, y] of B.pr) for (const [a, b, c] of A.tris) if (inDreieck(x, y, a, b, c)) return true;
	for (const [x, y] of A.pr) for (const [a, b, c] of B.tris) if (inDreieck(x, y, a, b, c)) return true;
	return false;
};
function gruppiere(eintraege, schluessel, nachbar, paar, beide = false) {
	const karte = new Map();
	for (const e of eintraege) { const k = schluessel(e); let l = karte.get(k.join('|')); if (!l) karte.set(k.join('|'), l = []); l.push(e); e.k = k; }
	for (const e of eintraege) {
		for (const k2 of nachbar(e.k)) {
			const l = karte.get(k2.join('|')); if (!l) continue;
			for (const f of l) if ((beide ? f !== e : f.nr < e.nr) && paar(f, e)) e.stufe = Math.max(e.stufe || 0, (f.stufe || 0) + 1); // später gelistet = nach vorn
		}
	}
}

export function entzerreHaeuser(haeuser) {
	if (/[?&]entzerren=0/.test(location.search)) return; // Testschalter: ?entzerren=0 schaltet den Schutz zum Vergleichen ab
	// ---- Wände: Ebene = Normale (nx, nz) + Abstand d = n·o; gleiche Richtung, Abstand < TOL ----
	const W = []; let nr = 0;
	for (const h of haeuser) if (h.w) for (const w of h.w) if (!w._z && w.p?.length >= 6 && w.t?.length >= 3) { // Hausdaten mit Wänden
		const L = Math.hypot(w.n[0], w.n[1]) || 1, nx = w.n[0] / L, nz = w.n[1] / L, rl = Math.hypot(w.r[0], w.r[1]) || 1, rx = w.r[0] / rl, rz = w.r[1] / rl;
		W.push({ w, nr: nr++, nx, nz, rx, rz, d: nx * w.o[0] + nz * w.o[1], s0: rx * w.o[0] + rz * w.o[1] });
	}
	if (W.length > 1) {
		const flaeche = e => { // (s, y)-Dreiecke der Wand
			if (e.f) return e.f; const w = e.w, p = w.p, t = w.t, tris = [], P = i => [e.s0 + p[i * 2], p[i * 2 + 1]];
			for (let i = 0; i < t.length; i += 3) tris.push([P(t[i]), P(t[i + 1]), P(t[i + 2])]);
			return (e.f = { tris, pr: proben(tris) });
		};
		gruppiere(W, e => [Math.round(Math.atan2(e.nz, e.nx) * 50), Math.round(e.d / 0.05)],
			k => { const r = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) r.push([k[0] + a, k[1] + b]); return r; },
			(f, e) => Math.abs(f.nx * e.nx + f.nz * e.nz) > 0.9995 && f.nx * e.nx + f.nz * e.nz > 0 && Math.abs(f.nx * (e.w.o[0] - f.w.o[0]) + f.nz * (e.w.o[1] - f.w.o[1])) < TOL && Math.abs(f.rx * e.rx + f.rz * e.rz) > 0.999 && ueberlappt(flaeche(f), flaeche(e)));
		// Wandteile, die auf einer anderen Wand derselben Ebene aufsitzen (Giebel, Anbau mit höherem Fuß): kein 1,5-m-Fuß unter das Gelände (welt_amt.js liest w._oben),
		// sonst reicht der Fuß in die Wand darunter und beide flackern. Ebene, Richtung und Seitenbereich gleich, Unterkante an/über der Oberkante der unteren Wand.
		const bereich = e => { if (e.sb) return e.sb; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; const p = e.w.p; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); c = Math.min(c, p[i + 1]); d = Math.max(d, p[i + 1]); } return (e.sb = [e.s0 + a, e.s0 + b, c, d]); };
		gruppiere(W, e => [Math.round(Math.atan2(e.nz, e.nx) * 50), Math.round(e.d / 0.05)],
			k => { const r = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) r.push([k[0] + a, k[1] + b]); return r; },
			(f, e) => { // f = andere Wand, e = diese
				if (f.nx * e.nx + f.nz * e.nz < 0.9995 || Math.abs(f.nx * (e.w.o[0] - f.w.o[0]) + f.nz * (e.w.o[1] - f.w.o[1])) > TOL || Math.abs(f.rx * e.rx + f.rz * e.rz) < 0.999) return false;
				const A = bereich(f), B = bereich(e); if (Math.min(A[1], B[1]) - Math.max(A[0], B[0]) < 0.1) return false;
				if (A[3] > B[2] - 0.15 && A[2] < B[2] - 0.2 && A[3] <= B[3] + 0.01) e.w._oben = true; else if (B[3] > A[2] - 0.15 && B[2] < A[2] - 0.2 && B[3] <= A[3] + 0.01) f.w._oben = true;
				return false;
			}, true);
		for (const e of W) if (e.stufe) { e.w.o = [e.w.o[0] + e.nx * SCHUB * e.stufe, e.w.o[1] + e.nz * SCHUB * e.stufe]; e.w._z = e.stufe; }
	}
	// ---- Dachflächen: Ebene = Normale n + Abstand d = n·p0 (gleich oder entgegengesetzt gerichtet; die Dächer sind doppelseitig) ----
	const D = []; nr = 0;
	for (const h of haeuser) if (h.d) for (const fl of h.d) if (!fl._z && fl.p?.length >= 9 && fl.t?.length >= 3) {
		let [nx, ny, nz] = fl.n; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
		const gross = Math.abs(nx) >= Math.abs(ny) && Math.abs(nx) >= Math.abs(nz) ? nx : Math.abs(ny) >= Math.abs(nz) ? ny : nz, vz = gross < 0 ? -1 : 1; // kanonische Richtung
		D.push({ fl, nr: nr++, cx: nx * vz, cy: ny * vz, cz: nz * vz, nx, ny, nz, vz, d: (nx * fl.p[0] + ny * fl.p[1] + nz * fl.p[2]) * vz });
	}
	if (D.length > 1) {
		const flaeche = e => {
			if (e.f) return e.f; const p = e.fl.p, t = e.fl.t, tris = [], ax = Math.abs(e.cx) >= Math.abs(e.cy) && Math.abs(e.cx) >= Math.abs(e.cz) ? 0 : Math.abs(e.cy) >= Math.abs(e.cz) ? 1 : 2;
			const P = i => ax === 0 ? [p[i * 3 + 1], p[i * 3 + 2]] : ax === 1 ? [p[i * 3], p[i * 3 + 2]] : [p[i * 3], p[i * 3 + 1]];
			for (let i = 0; i < t.length; i += 3) tris.push([P(t[i]), P(t[i + 1]), P(t[i + 2])]);
			return (e.f = { tris, pr: proben(tris) });
		};
		gruppiere(D, e => [Math.round(e.cx * 40), Math.round(e.cy * 40), Math.round(e.cz * 40), Math.round(e.d / 0.05)],
			k => { const r = []; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) for (const dd of [-1, 0, 1]) r.push([k[0] + a, k[1] + b, k[2] + c, k[3] + dd]); return r; },
			(f, e) => f.cx * e.cx + f.cy * e.cy + f.cz * e.cz > 0.9995 && Math.abs(f.d - e.d) < TOL && ueberlappt(flaeche(f), flaeche(e)));
		for (const e of D) if (e.stufe) { const s = SCHUB * e.stufe, p = e.fl.p; for (let i = 0; i < p.length; i += 3) { p[i] += e.nx * s; p[i + 1] += e.ny * s; p[i + 2] += e.nz * s; } e.fl._z = e.stufe; }
	}
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------------
// Z-Fighting bei erzeugten Bauten (Auftrag 11, Kachel-Agent 5, 15.12.2026): Sonderbauten (Stephanikirche, Hof Badersleben, Sixti, Steintorstraße …) bestehen aus Quadern/Prismen,
// deren Wände in einer Ebene übereinanderliegen (Turm und Westbau, Anbau an Wand). Beide Flächen werden gezeichnet, die Tiefenwerte sind gleich: Flackern.
// `entzerreFlaechen(fl, pos)`: fl = [{ o: Index der ersten Ecke, k: 3 oder 4, n: [nx, ny, nz] }], pos = flache Eckenliste (x, y, z, … in m), Ecken gehören je Fläche allein.
// Findet Flächen mit (fast) gleicher oder entgegengesetzter Richtung, deren Ebenen bis 1,2 cm auseinanderliegen und die sich überlappen; die kleinere (bei gleich große die spätere)
// rückt je Überlagerungsstufe um 1,8 cm entlang ihrer Normalen nach vorn. Die Ebene wird lokal gemessen (Abstand der Ecken zur Ebene der größeren Fläche), nicht über n·p in Weltkoordinaten.
// Rückgabe: Anzahl verschobener Flächen. ?entzerren=0 schaltet es ab.
const SCHRITT_FL = 0.018, EPS_FL = 0.012;
export function entzerreFlaechen(fl, pos) { return entzerreGruppen([{ fl, pos }]); }
// Mehrere Sammler (z. B. je Oberfläche eines Hofs: Putz, Stein, Backstein) zusammen prüfen: [{ fl, pos }, …]. Flächen verschiedener Sammler in einer Ebene flackern ebenso.
export function entzerreGruppen(gruppen) {
	const fl = [], POS = [];
	for (const g of gruppen) for (const f of g.fl) { fl.push(f); POS.push(g.pos); }
	if (/[?&](entzerren=0|z11=aus)/.test(location.search) || fl.length < 2) return 0; // ?z11=aus: Fixes von Auftrag 11 aus (Vergleich vorher/nachher)
	const Z = 4, zellen = new Map(), F = [];
	for (let i = 0; i < fl.length; i++) {
		const f = fl[i], pos = POS[i], P = []; for (let c = 0; c < f.k; c++) P.push([pos[(f.o + c) * 3], pos[(f.o + c) * 3 + 1], pos[(f.o + c) * 3 + 2]]);
		const lo = [1e18, 1e18, 1e18], hi = [-1e18, -1e18, -1e18]; for (const p of P) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[a]); hi[a] = Math.max(hi[a], p[a]); }
		// Fläche (Summe der Dreiecke 0-1-2 und 0-2-3)
		let fa = 0; for (let c = 1; c + 1 < P.length; c++) { const ux = P[c][0] - P[0][0], uy = P[c][1] - P[0][1], uz = P[c][2] - P[0][2], vx = P[c + 1][0] - P[0][0], vy = P[c + 1][1] - P[0][1], vz = P[c + 1][2] - P[0][2]; fa += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; }
		const e = { i, P, lo, hi, fa, n: f.n, stufe: 0 }; F.push(e);
		if (fa < 1e-4) continue;
		const c0 = lo.map(v => Math.floor((v - EPS_FL) / Z)), c1 = hi.map(v => Math.floor((v + EPS_FL) / Z));
		if ((c1[0] - c0[0] + 1) * (c1[1] - c0[1] + 1) * (c1[2] - c0[2] + 1) > 300) continue;
		for (let a = c0[0]; a <= c1[0]; a++) for (let b = c0[1]; b <= c1[1]; b++) for (let c = c0[2]; c <= c1[2]; c++) { const k = a + ',' + b + ',' + c; let L = zellen.get(k); if (!L) zellen.set(k, L = []); L.push(e); }
	}
	// Überlappung zweier konvexer Flächen: Summe der Dreiecksüberlappungen (Sutherland-Hodgman in der Ebene der größeren Fläche, Projektion auf die größte Normalenachse)
	const tris = e => e.P.length === 3 ? [[0, 1, 2]] : [[0, 1, 2], [0, 2, 3]];
	const klipp = (ta, tb) => { // 2D-Dreiecke [[x,y],…]
		let Pp = tb.slice(); const ar = (ta[1][0] - ta[0][0]) * (ta[2][1] - ta[0][1]) - (ta[1][1] - ta[0][1]) * (ta[2][0] - ta[0][0]), vz = ar >= 0 ? 1 : -1;
		for (let k = 0; k < 3 && Pp.length; k++) {
			const a = ta[k], b = ta[(k + 1) % 3], Q = []; const seite = p => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * vz;
			for (let m = 0; m < Pp.length; m++) { const c = Pp[m], d = Pp[(m + 1) % Pp.length], sc = seite(c), sd = seite(d); if (sc >= 0) Q.push(c); if ((sc >= 0) !== (sd >= 0)) { const t = sc / (sc - sd); Q.push([c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t]); } }
			Pp = Q;
		}
		let s = 0; for (let m = 0; m < Pp.length; m++) { const c = Pp[m], d = Pp[(m + 1) % Pp.length]; s += c[0] * d[1] - d[0] * c[1]; } return Math.abs(s) / 2;
	};
	const ueber = (A, B) => {
		const n = A.n, ax = Math.abs(n[0]) >= Math.abs(n[1]) && Math.abs(n[0]) >= Math.abs(n[2]) ? 0 : Math.abs(n[1]) >= Math.abs(n[2]) ? 1 : 2, pr = p => ax === 0 ? [p[1], p[2]] : ax === 1 ? [p[0], p[2]] : [p[0], p[1]];
		let s = 0; for (const ta of tris(A)) for (const tb of tris(B)) s += klipp(ta.map(k => pr(A.P[k])), tb.map(k => pr(B.P[k])));
		return s / Math.max(0.2, Math.abs(n[ax]));
	};
	const gesehen = new Set(), paare = [];
	for (const L of zellen.values()) for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) {
		const A = L[a], B = L[b], key = A.i < B.i ? A.i * 1048576 + B.i : B.i * 1048576 + A.i; if (gesehen.has(key)) continue;
		const cos = A.n[0] * B.n[0] + A.n[1] * B.n[1] + A.n[2] * B.n[2]; if (Math.abs(cos) < 0.9995) continue;
		if (A.lo[0] > B.hi[0] + EPS_FL || B.lo[0] > A.hi[0] + EPS_FL || A.lo[1] > B.hi[1] + EPS_FL || B.lo[1] > A.hi[1] + EPS_FL || A.lo[2] > B.hi[2] + EPS_FL || B.lo[2] > A.hi[2] + EPS_FL) continue;
		gesehen.add(key);
		const R = A.fa >= B.fa ? A : B, O = R === A ? B : A; let dd = 0, md = 0; for (const p of O.P) { const d = R.n[0] * (p[0] - R.P[0][0]) + R.n[1] * (p[1] - R.P[0][1]) + R.n[2] * (p[2] - R.P[0][2]); dd = Math.max(dd, Math.abs(d)); md += d / O.P.length; }
		if (dd > EPS_FL) continue;
		if (ueber(R, O) < Math.max(2e-4, 0.01 * O.fa)) continue;
		const cs = R.n[0] * O.n[0] + R.n[1] * O.n[1] + R.n[2] * O.n[2];
		if (Math.abs(cs * md) > 0.0035) continue; // nur (fast) gleiche Ebene (≤ 3,5 mm); Flächen 4–12 mm davor/dahinter sind gewollte Auflagen und flackern erst in über 50 m
		paare.push([R, O, cs * md, cs]); // t = Lage von O vor R, gemessen entlang der Normalen von O (negativ: dahinter)
	}
	if (!paare.length) return 0;
	// Stufen: größte Fläche zuerst, jede kleinere liegt über allen größeren, mit denen sie sich überlappt
	paare.sort((p, q) => q[0].fa - p[0].fa || p[0].i - q[0].i);
	const von = new Map(); for (const [R, O, t, cos] of paare) { let l = von.get(O); if (!l) von.set(O, l = []); l.push({ R, t, cos }); }
	const ord = [...von.keys()].sort((p, q) => q.fa - p.fa || p.i - q.i);
	// Verschiebung o entlang der eigenen Normalen: danach liegt O mindestens SCHRITT_FL vor der (selbst schon verschobenen) größeren Fläche R:  t − r·cos + o ≥ SCHRITT_FL
	for (const O of ord) { let o = 0; for (const { R, t, cos } of von.get(O)) o = Math.max(o, SCHRITT_FL - t + (R.schub || 0) * cos); O.schub = Math.min(Math.max(o, 0), 0.12); }
	let n = 0;
	for (const O of ord) if (O.schub > 1e-6) { const f = fl[O.i], pos = POS[O.i], s = O.schub; for (let c = 0; c < f.k; c++) { const q = (f.o + c) * 3; pos[q] += f.n[0] * s; pos[q + 1] += f.n[1] * s; pos[q + 2] += f.n[2] * s; } n++; }
	return n;
}
