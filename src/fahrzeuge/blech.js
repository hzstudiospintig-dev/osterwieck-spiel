// Neue Karosseriehülle für die normalen Autos (29.12.2026, Wunsch: „schau einfach bilder der originalen autos an und bau nach“).
// Die alte Hülle (karosserie.js) besteht aus Querschnitten längs des Wagens; Bug und Heck liegen dabei auf wenigen Zentimetern zusammen
// und wurden zu glatten Knollen. Hier läuft die Hülle rund um das Auto: Umriss von oben (umriss), dazu an frei gewählten Stellen ein
// senkrechtes Profil (spanten). Motorhaube, Heckdeckel, Dach und Fahrgastzelle sind eigene Flächen. Scheiben, Leuchten, Grill und
// Lufteinlässe werden wirklich aus dem Blech geschnitten und bekommen Tiefe.
//
// Maße in Metern: s = Abstand von der vorderen Stoßstange nach hinten, y = Höhe, x = Abstand von der Wagenmitte (halbes Auto, wird gespiegelt).
// w = Weg entlang des Umrisses, von der Mitte vorn über die Seite bis zur Mitte hinten. Angaben dafür: { v: x } vorn, { s } Seite, { h: x } hinten.
//
// M.blech = {
//   umriss: [[x, s], …]            größte Ausdehnung von oben gesehen
//   spanten: [{ v|s|h, p: [[ein, y], …] }, …]   Profil von unten nach oben; ein = so weit liegt der Punkt innerhalb des Umrisses; überall gleich viele Punkte
//   kanten: [Nr, …]                Profilpunkte, an denen das Blech eine scharfe Kante hat
//   haube:  { ecke: {v|s}, mitte: [[s, y], …], p, kniffe: [{ u, h, b }] }     Fläche zwischen vorderem Oberrand und Scheibenfuß
//   deckel: { mitte: [[s, y], …], ecke: {h|s}, p }                            Heckdeckel (Limousine, Cabrio); ohne = Heckscheibe bis zum Oberrand
//   zelle:  { a: s der A-Säule unten, fuss: [[x, s, y], …] Scheibenfuß, c: {h|s} hintere untere Ecke, hinten: [[x, s, y], …] (nur mit deckel),
//             oben: [[s, x, y], …] Dachkante an der Seite, vorn/heck: Vorsprung der Dachkante in der Mitte, dach: [[s, y], …] Mittellinie, p, bauch, vonS, bisS }
// }
import * as THREE from 'three';
import { kurve, Sammler, FARBE } from './karosserie.js';

const mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const len = v => Math.hypot(v[0], v[1], v[2]) || 1, norm = v => { const l = len(v); return [v[0] / l, v[1] / l, v[2] / l]; };
const kreuz = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };

// ---------- Vielecke in der Abwicklung ----------
// Ecken abrunden: Punkt [a, b, r] mit Radius r bekommt einen Bogen, ohne r bleibt er spitz
export function runde(poly, stufen = 4) {
	const aus = [], n = poly.length;
	poly.forEach((q, i) => {
		if (!q[2]) { aus.push([q[0], q[1]]); return; }
		const v = poly[(i + n - 1) % n], h = poly[(i + 1) % n], a = [v[0] - q[0], v[1] - q[1]], b = [h[0] - q[0], h[1] - q[1]], la = Math.hypot(...a), lb = Math.hypot(...b), r = Math.min(q[2], la * 0.48, lb * 0.48);
		const p0 = [q[0] + a[0] / la * r, q[1] + a[1] / la * r], p1 = [q[0] + b[0] / lb * r, q[1] + b[1] / lb * r];
		for (let k = 0; k <= stufen; k++) { const t = k / stufen, m = 1 - t; aus.push([m * m * p0[0] + 2 * m * t * q[0] + t * t * p1[0], m * m * p0[1] + 2 * m * t * q[1] + t * t * p1[1]]); }
	});
	return aus;
}
// Vieleck gleichmäßig nach innen (d > 0) oder außen (d < 0) versetzen
export function ruecke(poly, d) {
	const n = poly.length, f = flaechenInhalt(poly) > 0 ? 1 : -1;
	return poly.map((q, i) => {
		let v = i, h = i; do v = (v + n - 1) % n; while (Math.hypot(poly[v][0] - q[0], poly[v][1] - q[1]) < 1e-6 && v !== i); do h = (h + 1) % n; while (Math.hypot(poly[h][0] - q[0], poly[h][1] - q[1]) < 1e-6 && h !== i);
		const a = [q[0] - poly[v][0], q[1] - poly[v][1]], b = [poly[h][0] - q[0], poly[h][1] - q[1]], la = Math.hypot(...a), lb = Math.hypot(...b);
		const na = [-a[1] / la * f, a[0] / la * f], nb = [-b[1] / lb * f, b[0] / lb * f], m = [na[0] + nb[0], na[1] + nb[1]], g = Math.max(0.35, (m[0] * m[0] + m[1] * m[1]) / 2);
		return [q[0] + m[0] / g * d, q[1] + m[1] / g * d];
	});
}
const flaechenInhalt = p => { let f = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; f += a[0] * b[1] - b[0] * a[1]; } return f / 2; };
// In erhabene (konvexe) Stücke zerlegen: Dreiecke bilden, dann verschmelzen, solange nichts einspringt
function zerlege(poly) {
	if (flaechenInhalt(poly) < 0) poly = [...poly].reverse();
	const erhaben = p => p.every((q, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length]; return (q[0] - a[0]) * (c[1] - q[1]) - (q[1] - a[1]) * (c[0] - q[0]) > -1e-9; });
	if (erhaben(poly)) return [poly];
	const V = poly.map(q => new THREE.Vector2(q[0], q[1])), stuecke = THREE.ShapeUtils.triangulateShape(V, []).map(t => { const d = [...t]; return flaechenInhalt(d.map(i => poly[i])) < 0 ? d.reverse() : d; });
	for (let neu = true; neu;) {
		neu = false;
		aussen: for (let i = 0; i < stuecke.length; i++) for (let j = i + 1; j < stuecke.length; j++) {
			const A = stuecke[i], B = stuecke[j];
			for (let k = 0; k < A.length; k++) {
				const a = A[k], b = A[(k + 1) % A.length], q = B.indexOf(b); if (q < 0 || B[(q + 1) % B.length] !== a) continue;
				const R = []; for (let z = 1; z <= A.length; z++) R.push(A[(k + z) % A.length]); for (let z = 2; z < B.length; z++) R.push(B[(q + z) % B.length]);
				if (erhaben(R.map(z => poly[z]))) { stuecke[i] = R; stuecke.splice(j, 1); neu = true; break aussen; }
			}
		}
	}
	return stuecke.map(s => s.map(i => poly[i]));
}

// ---------- Hülle bauen ----------
export function baueBlech(M, grob = false) {
	const B = M.blech, L = M.L, Z = s => L / 2 - s;
	// Umriss als Kurve über die Weglänge
	const U0 = B.umriss, weg = [0]; for (let i = 1; i < U0.length; i++) weg.push(weg[i - 1] + Math.hypot(U0[i][0] - U0[i - 1][0], U0[i][1] - U0[i - 1][1]));
	const W = weg[weg.length - 1], ux = kurve(U0.map((q, i) => [weg[i], q[0]])), us = kurve(U0.map((q, i) => [weg[i], q[1]]));
	const iMax = U0.reduce((m, q, i) => q[0] > U0[m][0] ? i : m, 0), wMax = weg[iMax];
	const suche = (f, ziel, a, b) => { const auf = f(b) > f(a); for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if ((f(m) < ziel) === auf) a = m; else b = m; } return (a + b) / 2; };
	const wVon = o => typeof o === 'number' ? o : o.v !== undefined ? suche(ux, o.v, 0, wMax) : o.h !== undefined ? suche(ux, o.h, wMax, W) : suche(us, o.s, 0, W);
	const vorn = x => wVon({ v: x }), seite = s => wVon({ s }), hinten = x => wVon({ h: x });
	const plan = w => { // Ort und Außenrichtung auf dem Umriss
		const e = 0.012, a = Math.max(0, w - e), b = Math.min(W, w + e); let dx = ux(b) - ux(a), ds = us(b) - us(a); if (w <= 1e-6 || w >= W - 1e-6) ds = 0;
		const l = Math.hypot(dx, ds) || 1; return { x: ux(w), s: us(w), nx: ds / l, ns: -dx / l }; // ns = nach vorn negativ
	};
	// Profile
	const SP = B.spanten.map(q => ({ w: wVon(q), p: q.p })).sort((a, b) => a.w - b.w), K = SP[0].p.length;
	for (const q of SP) if (q.p.length !== K) throw new Error(M.name + ': Profil mit ' + q.p.length + ' statt ' + K + ' Punkten');
	// Schulterkante betonen: Türfläche darunter etwas weiter nach innen (sonst geht die Linie aus ein paar Metern Entfernung unter)
	const kS = (B.kanten || [])[0], sw = B.schulter ?? 0.006; if (kS > 4 && sw) for (const q of SP) { const s = us(q.w), f = sw * Math.min(1, Math.max(0, (s - 0.95) / 0.3), Math.max(0, (L - 0.75 - s) / 0.35)); if (f > 0) q.p = q.p.map((e, j) => j >= kS || j < 3 ? e : [e[0] + f * Math.min(1, (j - 2) / (kS - 4)), e[1]]); }
	const fe = [], fy = []; for (let j = 0; j < K; j++) { fe.push(kurve(SP.map(q => [q.w, q.p[j][0]]))); fy.push(kurve(SP.map(q => [q.w, q.p[j][1]]))); }
	const punkt = (w, j, q = plan(w)) => { const e = fe[j](w); return [Math.max(0, q.x - q.nx * e), fy[j](w), q.s - q.ns * e]; }; // [x, y, s]
	const raum = q => [q[0], q[1], Z(q[2])];
	// Ort auf der unteren Hülle zu Weg w und Höhe y, t = Tiefe nach innen (negativ = vorstehend)
	const ort = (w, y, t = 0) => {
		const q = plan(w); let j = 1; while (j < K - 2 && fy[j + 1](w) < y) j++;
		const y0 = fy[j](w), y1 = fy[j + 1](w), k = Math.min(1, Math.max(0, (y - y0) / (y1 - y0 || 1))), e = mix(fe[j](w), fe[j + 1](w), k), st = (fe[j + 1](w) - fe[j](w)) / Math.max(0.004, y1 - y0), n = norm([q.nx, Math.min(3, Math.max(-3, st)), -q.ns]);
		return { p: raum([Math.max(0, q.x - q.nx * (e + t)), y, q.s - q.ns * (e + t)]), n, aus: [q.nx, 0, -q.ns] };
	};

	// Dreiecke je Fläche: Ecke = { p: Ort, n: Normale, a, b: Abwicklung, h: scharfe Kante }
	const F = { unten: [], haube: [], deckel: [], front: [], seite: [], heck: [], dach: [] };
	const viereck = (liste, a, b, c, d) => { // a b c d reihum; entartete Dreiecke fallen weg
		const gut = (p, q, r) => len(kreuz(p.p, q.p, r.p)) > 2e-7;
		if (gut(a, b, c)) liste.push([a, b, c]); if (gut(a, c, d)) liste.push([a, c, d]);
	};
	const gitter = (liste, G) => { for (let i = 0; i < G.length - 1; i++) for (let j = 0; j < G[i].length - 1; j++) viereck(liste, { ...G[i][j] }, { ...G[i + 1][j] }, { ...G[i + 1][j + 1] }, { ...G[i][j + 1] }); };
	const dicht = (werte, abstand) => { // Stützstellen auffüllen
		const v = [...new Set(werte.map(q => +q.toFixed(4)))].sort((a, b) => a - b), aus = [];
		for (const q of v) { if (aus.length) { const a = aus[aus.length - 1], g = q - a; if (g < 0.006) continue; const n = Math.ceil(g / abstand((a + q) / 2) - 1e-6); for (let k = 1; k < n; k++) aus.push(a + g * k / n); } aus.push(q); }
		return aus;
	};

	// --- untere Hülle ---
	const ZE = B.zelle, wA = seite(ZE.a), wC = wVon(ZE.c), wH = B.haube ? wVon(B.haube.ecke) : wA, wD = B.deckel ? wVon(B.deckel.ecke) : wC;
	const s0 = us(wH), s1 = us(wD), abst = w => { const s = us(w), bug = w < wH + 0.15 || w > wD - 0.15; return grob ? (bug ? 0.16 : 0.4) : bug ? 0.055 : 0.11; };
	const kerne = grob ? [0, W, wA, wC, wH, wD, ...[M.vorn, M.vorn + M.radstand].flatMap(a => [seite(a - 0.4), seite(a), seite(a + 0.4)])] : [0, W, wA, wC, wH, wD, ...SP.map(q => q.w), ...weg];
	const WL = dicht(kerne, abst), reihen = grob ? Array.from({ length: K }, (_, j) => j).filter(j => j === 0 || j === 1 || j === K - 1 || (B.kanten || []).includes(j) || (B.grobReihen ? B.grobReihen.includes(j) : j % 3 === 0)) : Array.from({ length: K }, (_, j) => j);
	const kantenSatz = new Set(B.kanten || []);
	const U = WL.map(w => { const q = plan(w); return reihen.map(j => { const p = punkt(w, j, q); return { p: raum(p), a: w, b: p[1], h: kantenSatz.has(j) }; }); });
	gitter(F.unten, U);
	const rand = w => punkt(w, K - 1); // Oberrand der unteren Hülle

	// --- gewölbte Fläche zwischen Vorder-/Hinterkante, Mitte und Seite (Haube, Deckel) ---
	// E0(u) Rand am Wagenende, E1(u) Rand an der Scheibe, S(v) Seitenrand, C(v) Mittellinie
	const decke = (E0, E1, S, C, p, kniffe, u, v) => {
		const f = u ** p, e0 = E0(u), e1 = E1(u), s = S(v), c = C(v), e00 = E0(0), e01 = E0(1), e10 = E1(0), e11 = E1(1), aus = [0, 0, 0];
		for (let k = 0; k < 3; k++) { const g = k === 0 ? u : f, q0 = e0[k] - mix(e00[k], e01[k], g), q1 = e1[k] - mix(e10[k], e11[k], g); aus[k] = mix(c[k], s[k], g) + (1 - v) * q0 + v * q1; }
		for (const q of kniffe || []) { const um = Array.isArray(q.u) ? mix(q.u[0], q.u[1], v) : q.u, t = Math.abs(u - um) / q.b, st = Math.min(1, v / 0.25) * Math.min(1, (1 - v) / 0.12); if (t < 1) aus[1] += q.h * st * (q.rund ? Math.cos(t * Math.PI / 2) ** 2 : 1 - t); }
		return aus;
	};
	const deckGitter = (liste, D, nu, nv) => {
		const us2 = new Set(Array.from({ length: nu + 1 }, (_, i) => i / nu)); if (!grob) us2.add(0.97);
		const kn = grob ? [] : D.kniffe || [], uListe = [...us2].sort((a, b) => a - b), vListe = Array.from({ length: nv + 1 }, (_, i) => i / nv);
		// Stützstellen quer: Knicklinien wandern mit v, dazwischen immer gleich viele Spalten (sonst wird die Fläche fleckig)
		const marken = v => { const m = kn.flatMap(q => { const um = Array.isArray(q.u) ? mix(q.u[0], q.u[1], v) : q.u; return [[um - q.b, false], [um, !q.rund], [um + q.b, false]]; }).sort((a, b) => a[0] - b[0]), r = [[0, false], ...m.map(q => [Math.min(0.985, Math.max(0.015, q[0])), q[1]]), [1, false]]; for (let i = 1; i < r.length - 1; i++) r[i][0] = Math.max(r[i][0], r[i - 1][0] + 0.008); for (let i = r.length - 2; i > 0; i--) r[i][0] = Math.min(r[i][0], r[i + 1][0] - 0.008); return r; };
		const mm = marken(0.5), teile = mm.slice(1).map((q, i) => Math.max(1, Math.round((q[0] - mm[i][0]) * nu * 1.15)));
		const G = vListe.map(v => { const alle = []; if (!kn.length) uListe.forEach(x => alle.push([x, false])); else { const m = marken(v); alle.push(m[0]); for (let i = 1; i < m.length; i++) for (let j = 1; j <= teile[i - 1]; j++) alle.push([mix(m[i - 1][0], m[i][0], j / teile[i - 1]), j === teile[i - 1] && m[i][1]]); }
			return alle.map(([u, h]) => ({ p: raum(D.f(u, v)), a: u, b: v, h })); });
		gitter(liste, G);
	};
	const fussK = [0, 1, 2].map(k => kurve(ZE.fuss.map(q => [q[0], q[k]]))), randA = rand(wA), xA = randA[0], fussX = ZE.fuss[ZE.fuss.length - 1][0];
	// Scheibenfuß: Kurve von der Mitte zur A-Säule, endet genau auf dem Oberrand der Tür
	const fuss = u => { const x = u * fussX, k = u ** 6; return [x + (xA - fussX) * k, fussK[2](x) + (randA[1] - fussK[2](fussX)) * k, fussK[1](x) + (randA[2] - fussK[1](fussX)) * k]; };
	let haubeOrt = null, deckelOrt = null;
	if (B.haube) {
		const H = B.haube, m = kurve(H.mitte), m0 = rand(0), m1 = fuss(0), C = v => { const s = mix(m0[2], m1[2], v), a = H.mitte[0][0], b = H.mitte[H.mitte.length - 1][0], q = m(mix(a, b, v)); return [0, q + (m0[1] - H.mitte[0][1]) * (1 - v) + (m1[1] - H.mitte[H.mitte.length - 1][1]) * v, s]; };
		haubeOrt = (u, v) => decke(q => rand(q * wH), fuss, q => rand(mix(wH, wA, q)), C, H.p ?? 2.4, grob ? [] : H.kniffe, u, v);
		deckGitter(F.haube, { f: haubeOrt, kniffe: H.kniffe }, grob ? 3 : 8, grob ? 3 : 12);
	}
	let hintenRand = null; // Unterkante der Heckscheibe u → [x, y, s]
	const randC = rand(wC);
	if (B.deckel) {
		const D = B.deckel, hk = [0, 1, 2].map(k => kurve(ZE.hinten.map(q => [q[0], q[k]]))), hx = ZE.hinten[ZE.hinten.length - 1][0];
		hintenRand = u => { const x = u * hx, k = u ** 6; return [x + (randC[0] - hx) * k, hk[2](x) + (randC[1] - hk[2](hx)) * k, hk[1](x) + (randC[2] - hk[1](hx)) * k]; };
		const m = kurve(D.mitte), m0 = rand(W), m1 = hintenRand(0), a = D.mitte[0][0], b = D.mitte[D.mitte.length - 1][0], C = v => { const s = mix(m0[2], m1[2], v); return [0, m(mix(b, a, v)) + (m0[1] - D.mitte[D.mitte.length - 1][1]) * (1 - v) + (m1[1] - D.mitte[0][1]) * v, s]; };
		deckelOrt = (u, v) => decke(q => rand(W - q * (W - wD)), hintenRand, q => rand(mix(wD, wC, q)), C, D.p ?? 2.6, grob ? [] : D.kniffe, u, v);
		deckGitter(F.deckel, { f: deckelOrt, kniffe: D.kniffe }, grob ? 3 : 7, grob ? 2 : 6);
	} else hintenRand = u => rand(W - u * (W - wC));

	// --- Fahrgastzelle ---
	const O = ZE.oben, ox = kurve(O.map(q => [q[0], q[1]])), oy = kurve(O.map(q => [q[0], q[2]])), sV = O[0][0], sH = O[O.length - 1][0], dach = kurve(ZE.dach), sVm = ZE.dach[0][0], sHm = ZE.dach[ZE.dach.length - 1][0], pD = ZE.p ?? 2.6;
	const kanteO = s => [ox(s), oy(s), s];
	const kanteV = u => { const e = kanteO(sV); return [e[0] * u, dach(sVm) + (e[1] - dach(sVm)) * u ** pD, sVm + (sV - sVm) * u ** 2]; }; // Oberkante der Frontscheibe
	const kanteH = u => { const e = kanteO(sH); return [e[0] * u, dach(sHm) + (e[1] - dach(sHm)) * u ** pD, sHm + (sH - sHm) * u ** 2]; };
	const zelle = !ZE.offen;
	const wand = (unten, oben, t, bauch, aus) => { const p = mix3(unten, oben, t), b = bauch * Math.sin(Math.PI * Math.min(1, t)) ; return [p[0] + aus[0] * b, p[1] + aus[1] * b, p[2] + aus[2] * b]; };
	const T = grob ? [0, 1] : [0, 0.12, 0.35, 0.6, 0.82, 0.94, 1], uL = grob ? [0, 0.6, 1] : [0, 0.2, 0.4, 0.58, 0.74, 0.86, 0.94, 0.975, 1];
	// Seitenfenster-Fläche: Spalten unten auf dem Oberrand der Tür, oben auf der Dachkante; in der Mitte stehen sie senkrecht
	const vonS = ZE.vonS ?? sV + 0.12, bisS = ZE.bisS ?? sH - 0.12, sBau = [];
	const wRand = s => suche(w => rand(w)[2], s, wA - 0.02, wC + 0.02), bC = randC[2];
	{
		const n0 = grob ? 2 : 7, n2 = grob ? 2 : 7, mitten = dicht([vonS, bisS], () => grob ? 0.9 : 0.14);
		const f0 = [0, ...(grob ? [] : [0.04]), ...Array.from({ length: n0 - 1 }, (_, i) => (i + 1) / n0)], f2 = [...Array.from({ length: n2 - 1 }, (_, i) => (i + 1) / n2), ...(grob ? [] : [0.96]), 1];
		for (const t of f0) sBau.push([mix(randA[2], vonS, t), mix(sV, vonS, t)]); for (const s of mitten) sBau.push([s, s]); for (const t of f2) sBau.push([mix(bisS, bC, t), mix(bisS, sH, t)]);
	}
	const bauch = ZE.bauch ?? 0.022;
	const seiteOrt = (sb, so, t) => { const i = sb <= randA[2] + 1e-4 ? randA : sb >= bC - 1e-4 ? randC : rand(wRand(sb)), o = kanteO(so), rk = Math.min(1, (sb - randA[2]) / 0.25, (bC - sb) / 0.25); return wand(i, o, t, bauch * Math.max(0, rk), [1, 0.25, 0]); };
	const frontOrt = (u, t) => wand(fuss(u), kanteV(u), t, (ZE.bauchV ?? 0.03) * (1 - u ** 4), [0, 0.6, -0.8]);
	const heckOrt = (u, t) => wand(hintenRand(u), kanteH(u), t, (ZE.bauchH ?? 0.025) * (1 - u ** 4), [0, 0.5, 0.86]);
	if (zelle) {
		gitter(F.seite, sBau.map(([sb, so]) => T.map(t => { const p = seiteOrt(sb, so, t); return { p: raum(p), a: p[2], b: p[1] }; })));
		gitter(F.front, uL.map(u => T.map(t => ({ p: raum(frontOrt(u, t)), a: u, b: t }))));
		gitter(F.heck, uL.map(u => T.map(t => ({ p: raum(heckOrt(u, t)), a: u, b: t }))));
		// Dach: quer gewölbt, zur Kante hin runder
		const uD = grob ? [0, 0.6, 1] : [0, 0.22, 0.44, 0.63, 0.78, 0.89, 0.96, 1], vD = grob ? [0, 0.35, 1] : Array.from({ length: 13 }, (_, i) => i / 12);
		gitter(F.dach, vD.map(v => { const e = kanteO(mix(sV, sH, v)), sm = mix(sVm, sHm, v), ym = dach(sm); return uD.map(u => ({ p: raum([e[0] * u, ym + (e[1] - ym) * u ** pD, sm + (e[2] - sm) * u ** 2]), a: e[0] * u, b: sm })); }));
	}

	// Normalen: Ecken am selben Ort zusammenfassen, außer das Blech knickt dort stark (oder die Kante ist als scharf markiert)
	const topf = new Map(), key = p => Math.round(p[0] * 2000) + '_' + Math.round(p[1] * 2000) + '_' + Math.round(p[2] * 2000);
	const mitteKoerper = [0, 0.75, 0];
	for (const name in F) for (const t of F[name]) {
		let n = kreuz(t[0].p, t[1].p, t[2].p); const g = len(n), m = mix3(mix3(t[0].p, t[1].p, 0.5), t[2].p, 1 / 3);
		const aus = name === 'unten' || name === 'seite' ? [m[0] + 1e-3, 0, Math.abs(m[2]) > L / 2 - 0.9 ? m[2] * (1 - (L / 2 - Math.abs(m[2])) / 0.9) * 2 : 0] : name === 'front' ? [0, 0.6, 1] : name === 'heck' ? [0, 0.5, -1] : [m[0] * 0.1, 1, 0];
		if (n[0] * aus[0] + n[1] * aus[1] + n[2] * aus[2] < 0) { [t[1], t[2]] = [t[2], t[1]]; n = [-n[0], -n[1], -n[2]]; }
		t.fn = [n[0] / g, n[1] / g, n[2] / g];
		for (const e of t) { const k = key(e.p); let q = topf.get(k); if (!q) topf.set(k, q = []); q.push([t.fn, g, e.h, e]); }
	}
	const cW = Math.cos((B.winkel ?? 42) * Math.PI / 180), cH = Math.cos(7 * Math.PI / 180);
	for (const q of topf.values()) {
		const scharf = q.some(x => x[2]);
		for (const x of q) { const n = [0, 0, 0]; for (const y of q) { const d = x[0][0] * y[0][0] + x[0][1] * y[0][1] + x[0][2] * y[0][2]; if (d >= (scharf ? cH : cW)) for (let k = 0; k < 3; k++) n[k] += y[0][k] * y[1]; } if (x[3].p[0] < 1e-4) n[0] = 0; x[3].n = norm(n); }
	}

	// ---------- Ausschneiden ----------
	const zw = (a, b, t) => ({ p: mix3(a.p, b.p, t), n: norm(mix3(a.n, b.n, t)), a: mix(a.a, b.a, t), b: mix(a.b, b.b, t) });
	// Schneidet das Vieleck aus der Fläche; zurück kommen die herausgeschnittenen Dreiecke
	const schneide = (name, poly) => {
		const drin = [];
		for (const S of zerlege(poly)) {
			const a0 = Math.min(...S.map(q => q[0])), a1 = Math.max(...S.map(q => q[0])), b0 = Math.min(...S.map(q => q[1])), b1 = Math.max(...S.map(q => q[1])), bleibt = [];
			for (const t of F[name]) {
				if (Math.max(t[0].a, t[1].a, t[2].a) <= a0 || Math.min(t[0].a, t[1].a, t[2].a) >= a1 || Math.max(t[0].b, t[1].b, t[2].b) <= b0 || Math.min(t[0].b, t[1].b, t[2].b) >= b1) { bleibt.push(t); continue; }
				let innen = [...t]; const weg2 = [];
				for (let i = 0; i < S.length && innen.length > 2; i++) {
					const p = S[i], q = S[(i + 1) % S.length], ea = q[0] - p[0], eb = q[1] - p[1], el = Math.hypot(ea, eb) || 1, d = innen.map(v => (ea * (v.b - p[1]) - eb * (v.a - p[0])) / el);
					if (d.every(x => x >= -1e-6)) continue;
					const A = [], C = [];
					for (let k = 0; k < innen.length; k++) {
						const v = innen[k], w = innen[(k + 1) % innen.length], dv = d[k], dw = d[(k + 1) % innen.length];
						if (dv >= 0) A.push(v); if (dv <= 0) C.push(v);
						if ((dv > 0 && dw < 0) || (dv < 0 && dw > 0)) { const m = zw(v, w, dv / (dv - dw)); A.push(m); C.push(m); }
					}
					if (C.length > 2) weg2.push(C); innen = A;
				}
				if (innen.length < 3) { bleibt.push(t); continue; }
				for (const c of weg2) for (let k = 1; k < c.length - 1; k++) if (len(kreuz(c[0].p, c[k].p, c[k + 1].p)) > 1e-8) bleibt.push([c[0], c[k], c[k + 1]]);
				for (let k = 1; k < innen.length - 1; k++) if (len(kreuz(innen[0].p, innen[k].p, innen[k + 1].p)) > 1e-8) drin.push([innen[0], innen[k], innen[k + 1]]);
			}
			F[name] = bleibt;
		}
		return drin;
	};
	// Dreiecke in einen Sammler legen (rechts und links); tief = nach innen versetzt: 'n' entlang der Normalen, 'w' waagerecht nach innen
	const gib = (S, liste, tief = 0, waag = false) => {
		for (const t of liste) {
			const P = t.map(e => { if (!tief) return e.p; if (waag) { const q = plan(e.a); return [Math.max(0, e.p[0] - q.nx * tief), e.p[1], e.p[2] + q.ns * tief]; } return [Math.max(0, e.p[0] - e.n[0] * tief), e.p[1] - e.n[1] * tief, e.p[2] - e.n[2] * tief]; });
			for (let i = 0; i < 3; i++) S.ecke(P[i], t[i].n);
			for (const i of [0, 2, 1]) S.ecke([-P[i][0], P[i][1], P[i][2]], [-t[i].n[0], t[i].n[1], t[i].n[2]]);
		}
	};
	// Vieleckrand fein unterteilt
	const fein = (poly, d = 0.05, zu = true) => { const aus = []; for (let i = 0; i < poly.length - (zu ? 0 : 1); i++) { const a = poly[i], b = poly[(i + 1) % poly.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / d)); for (let k = 0; k < n; k++) aus.push([mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]); } if (!zu) aus.push(poly[poly.length - 1]); return aus; };

	const b = {
		F, grob, W, wVon, vorn, seite, hinten, ort, plan, rand, haubeOrt, deckelOrt, frontOrt, heckOrt, kanteO, kanteH, schneide, gib, K, fy, fe, wA, wC, wH, wD, raum,
		// Fach: Ausschnitt mit Wänden und Boden. Rückgabe = herausgeschnittenes Stück (z. B. als Abdeckglas weiterverwenden)
		fach(sam, poly, tief, wandF, bodenF, o = {}) {
			const r = runde(poly), stueck = schneide('unten', r);
			if (grob) { gib(sam.trim.farbe(o.fernF ?? bodenF), stueck); return stueck; }
			gib((o.boden || sam.trim).farbe(bodenF), stueck, tief, true);
			const f = fein(r), S = (o.wand || sam.trim).farbe(wandF), m = [0, 0]; for (const q of r) { m[0] += q[0] / r.length; m[1] += q[1] / r.length; }
			for (let i = 0; i < f.length; i++) {
				const p = f[i], q = f[(i + 1) % f.length]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-5) continue;
				if (Math.max(p[0], q[0]) < 1e-3) continue; // an der Wagenmitte keine Wand
				const a = ort(p[0], p[1]), c = ort(q[0], q[1]), a2 = ort(p[0], p[1], tief), c2 = ort(q[0], q[1], tief), mm = ort((p[0] + q[0]) / 2 * 0.98 + m[0] * 0.02, (p[1] + q[1]) / 2 * 0.98 + m[1] * 0.02), h = [mm.p[0] - (a.p[0] + c.p[0]) / 2, mm.p[1] - (a.p[1] + c.p[1]) / 2, mm.p[2] - (a.p[2] + c.p[2]) / 2];
				const lh = Math.hypot(...h) || 1, nw = norm([a.aus[0] * 0.85 + h[0] / lh * 0.5, h[1] / lh * 0.35, a.aus[2] * 0.85 + h[2] / lh * 0.5]); // Autos empfangen keinen Schatten: Wände nach vorn schattieren, damit der Boden des Ausschnitts nicht in der Sonne leuchtet
				S.flaeche(a.p, c.p, c2.p, a2.p, nw, nw, nw, nw, true);
			}
			return stueck;
		},
		// Leiste entlang einer Linie [[w, y], …]: hoch = Höhe, vor = Vorderkante (Tiefe, negativ = steht vor), dick = Materialstärke
		leiste(S, farbe, linie, hoch, vor = 0, dick = 0.012, o = {}) {
			S.farbe(farbe); const f = fein(linie, o.schritt ?? (grob ? 0.2 : 0.06), false), q = f.map(([w, y], i) => { const h = Array.isArray(hoch) ? mix(hoch[0], hoch[1], i / (f.length - 1)) : hoch; return [ort(w, y - h / 2, vor), ort(w, y + h / 2, vor), ort(w, y - h / 2, vor + dick), ort(w, y + h / 2, vor + dick)]; });
			for (let i = 0; i < q.length - 1; i++) {
				const A = q[i], C = q[i + 1]; S.flaeche(A[0].p, C[0].p, C[1].p, A[1].p, A[0].n, C[0].n, C[1].n, A[1].n, true);
				if (!grob) { const na = A[1].n, hin = vor > 0.002 ? [na[0] * 0.95, 0.3, na[2] * 0.95] : [0, 1, 0]; // versenkte Lamellen: Oberseite fast nach vorn schattieren, sonst blitzt sie bei flacher Sonne hell auf
					S.flaeche(A[1].p, C[1].p, C[3].p, A[3].p, hin, hin, hin, hin, true); S.platt(A[0].p, C[0].p, C[2].p, A[2].p, [0, -1, 0], true); }
			}
			if (!grob && !o.offen) for (const [e, d] of [[q[0], q[1]], [q[q.length - 1], q[q.length - 2]]]) if (e[0].p[0] > 1e-3) S.platt(e[0].p, e[1].p, e[3].p, e[2].p, [e[0].p[0] - d[0].p[0], 0, e[0].p[2] - d[0].p[2]], true);
		},
		// Band beliebiger Richtung auf der Hülle (Fugen, Zierlinien, Lichtleiter): breit quer zur Linie, vor = Tiefe
		band(S, farbe, linie, breit, vor = -0.0015, o = {}) {
			S.farbe(farbe); const f = fein(linie, o.schritt ?? 0.045, !!o.zu); if (o.zu) f.push(f[0]);
			const q = f.map((p, i) => { const a = f[i ? i - 1 : o.zu ? f.length - 2 : 0], c = f[i < f.length - 1 ? i + 1 : o.zu ? 1 : i], ta = c[0] - a[0], tb = c[1] - a[1], l = Math.hypot(ta, tb) || 1; return [-1, 1].map(v => ort(p[0] - tb / l * v * breit / 2, p[1] + ta / l * v * breit / 2, vor)); });
			for (let i = 0; i < q.length - 1; i++) { const [a, d] = q[i], [c, e] = q[i + 1]; if (o.rechts) { const m = z => [-z[0], z[1], z[2]]; S.flaeche(m(a.p), m(c.p), m(e.p), m(d.p), m(a.n), m(c.n), m(e.n), m(d.n)); } else S.flaeche(a.p, c.p, e.p, d.p, a.n, c.n, e.n, d.n, true); }
		},
		// Fuge auf einer Fläche f(u, v) → [x, y, s] (Haube, Deckel, Scheiben)
		naht(S, farbe, f, linie, breit = 0.005, hoch = 0.0015) {
			S.farbe(farbe); const g = fein(linie, 0.06, false), P = g.map(q => raum(f(q[0], q[1])));
			for (let i = 0; i < g.length - 1; i++) {
				const nr = k => { const [u, v] = g[k], e = 0.01, a = raum(f(Math.min(1, u + e), v)), c = raum(f(Math.max(0, u - e), v)), d = raum(f(u, Math.min(1, v + e))), h = raum(f(u, Math.max(0, v - e))); const n = norm(kreuz([0, 0, 0], [a[0] - c[0], a[1] - c[1], a[2] - c[2]], [d[0] - h[0], d[1] - h[1], d[2] - h[2]])); return n[1] < 0 ? n.map(x => -x) : n; };
				const n0 = nr(i), n1 = nr(i + 1), t = [P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1], P[i + 1][2] - P[i][2]], q = norm(kreuz([0, 0, 0], t, n0)), e = (p, n, v) => [p[0] + q[0] * v * breit / 2 + n[0] * hoch, p[1] + q[1] * v * breit / 2 + n[1] * hoch, p[2] + q[2] * v * breit / 2 + n[2] * hoch];
				S.flaeche(e(P[i], n0, -1), e(P[i + 1], n1, -1), e(P[i + 1], n1, 1), e(P[i], n0, 1), n0, n1, n1, n0, true);
			}
		},
		// Runde Scheibe oder Ring (r1 = Innenradius), Tiefe t, blickt nach außen (o.nachVorn: genau nach vorn/hinten)
		scheibe(S, farbe, w, y, r, t = 0, r1 = 0, o = {}) {
			const m = ort(w, y, t), aus = o.gerade ? [0, 0, m.p[2] > 0 ? 1 : -1] : m.aus, q = norm(kreuz([0, 0, 0], [0, 1, 0], aus)), n = grob ? 6 : o.n ?? 16, P = (k, R, tt = 0) => { const a = k / n * Math.PI * 2, c = Math.cos(a) * R, s = Math.sin(a) * R; return [m.p[0] + q[0] * c - aus[0] * tt, m.p[1] + s, m.p[2] + q[2] * c - aus[2] * tt]; };
			S.farbe(farbe);
			for (let k = 0; k < n; k++) S.platt(P(k, r1, o.kegel || 0), P(k, r), P(k + 1, r), P(k + 1, r1, o.kegel || 0), aus, true);
			if (o.rohr) for (let k = 0; k < n; k++) { const a = P(k, r), c = P(k + 1, r), mi = [(a[0] + c[0]) / 2 - m.p[0], (a[1] + c[1]) / 2 - m.p[1], (a[2] + c[2]) / 2 - m.p[2]]; S.platt(a, c, P(k + 1, r, o.rohr), P(k, r, o.rohr), mi, true); }
		},
		// Linse: gewölbte Glaskuppel
		linse(S, farbe, w, y, r, t = 0, hoch = 0.4) {
			const m = ort(w, y, t), aus = m.aus, q = norm(kreuz([0, 0, 0], [0, 1, 0], aus)), n = 14, R = 4; S.farbe(farbe);
			const P = (k, i) => { const a = k / n * Math.PI * 2, f = i / R * Math.PI / 2, rr = r * Math.sin(f), h = r * hoch * Math.cos(f), c = Math.cos(a) * rr, s = Math.sin(a) * rr, p = [m.p[0] + q[0] * c + aus[0] * h, m.p[1] + s, m.p[2] + q[2] * c + aus[2] * h], nn = norm([q[0] * c + aus[0] * h * 2, s, q[2] * c + aus[2] * h * 2]); return [p, nn]; };
			for (let k = 0; k < n; k++) for (let i = 0; i < R; i++) { const a = P(k, i), c = P(k + 1, i), d = P(k + 1, i + 1), e = P(k, i + 1); S.flaeche(a[0], c[0], d[0], e[0], a[1], c[1], d[1], e[1], true); }
		},
	};
	b.runde = runde; b.ruecke = ruecke;
	// Querschnitt wie beim alten Baukasten (13 Punkte [x, y]), für Innenraum, Reling, Verdeck und Tuning: Platz 7 = Fensterbrüstung, 8 = Dachkante bzw. Scheibensäule
	b.ring = (yUnten, fB, fO) => {
		const tafel = [], nT = 120; for (let i = 0; i <= nT; i++) { const r = rand(W * i / nT); if (!tafel.length || r[2] > tafel[tafel.length - 1][2] + 1e-3) tafel.push(r); }
		const rx = kurve(tafel.map(q => [q[2], q[0]])), ry = kurve(tafel.map(q => [q[2], q[1]])), a = randA, c = randC;
		const obenPkt = s => { // Dachkante; davor und dahinter die schräge A- bzw. hintere Säule
			if (ZE.offen) return null; if (s < a[2] || s > c[2]) return null;
			if (s < sV) return mix3(a, kanteO(sV), (s - a[2]) / (sV - a[2])); if (s > sH) return mix3(c, kanteO(sH), (c[2] - s) / Math.max(0.01, c[2] - sH)); return kanteO(s);
		};
		return s => {
			const w = fB(s), yb = yUnten(s), yt = fO(s), xs = Math.min(rx(s), w - 0.01), ys = Math.min(ry(s), yt - 0.004), o = obenPkt(s) || [xs * 0.96, mix(ys, yt, 0.35)], hs = ys - yb, xo = Math.min(o[0], xs), yo = Math.min(Math.max(o[1], ys), yt), e = (u, p = pD) => [xo * u, yo + (yt - yo) * (1 - u ** p)];
			return [[0, yb], [w * 0.55, yb], [w - 0.07, yb], [w - 0.02, yb + Math.min(0.05, hs * 0.2)], [w - 0.004, yb + hs * 0.45], [w - 0.008, yb + hs * 0.75], [w - 0.03, ys - Math.min(0.03, hs * 0.1)], [xs, ys], [xo, yo], e(0.95), e(0.84), e(0.62), [0, yt]];
		};
	};
	// Alles zusammensetzen: Radausschnitte, Scheiben, die Ausschnitte des Modells (M.formen), dann Blech und Innenhaut
	b.zusammen = (M, sam, nah, innenS) => {
		const Ra = M.radR + (M.radluft ?? 0.045), achsen = [M.vorn, M.vorn + M.radstand], FS = B.scheiben || {};
		for (const a of achsen) {
			const n = grob ? 8 : 22, bogen = []; for (let i = 0; i <= n; i++) { const q = Math.PI * i / n; bogen.push([seite(a - Ra * Math.cos(q)), M.radR + Ra * Math.sin(q)]); }
			schneide('unten', [[seite(a - Ra), 0], ...bogen, [seite(a + Ra), 0]]);
			if (grob) continue;
			// Radlauf: abgesetzte Kante, dahinter die schwarze Radhausschale
			const lip = M.radlippe ?? 0.007, br = M.radlaufBreit ?? 0.03, dunkel = M.radlaufFarbe, D = sam.trim, S = dunkel === undefined ? sam.lack : sam.trim, SF = dunkel ?? 0xffffff, aussen = dunkel === undefined ? 0 : -0.004, P = [];
			// Hochgesetzter Aufbau (Geländewagen): Die Unterkante liegt über der Achse, der Bogen beginnt dort statt auf Achshöhe
			const ab = v => { const y = fy[1](seite(a + v * Ra)) - M.radR; return y > 0.01 ? Math.asin(Math.min(0.9, y / Ra)) : 0; }, qV = ab(-1), qH = ab(1);
			for (let i = 0; i <= n; i++) { const q = qV + (Math.PI - qV - qH) * i / n, c = -Math.cos(q), sn = Math.sin(q), wo = (r, t) => ort(seite(a + r * c), M.radR + r * sn, t); P.push([wo(Ra + br, aussen), wo(Ra + 0.004, -lip), wo(Ra + 0.001, 0.022), wo(Ra + 0.002, 0.3), [0, -sn, c]]); }
			for (let i = 0; i < n; i++) {
				const p = P[i], q = P[i + 1], m = [p[4][0], (p[4][1] + q[4][1]) / 2, (p[4][2] + q[4][2]) / 2];
				S.farbe(SF).flaeche(p[0].p, q[0].p, q[1].p, p[1].p, p[0].n, q[0].n, q[1].n, p[1].n, true);
				S.platt(p[1].p, q[1].p, q[2].p, p[2].p, m, true); D.farbe(0x0c0c0d).platt(p[2].p, q[2].p, q[3].p, p[3].p, m, true);
			}
			for (const i of [0, n]) { // unterhalb der Achse gerade nach unten
				if (i ? qH : qV) continue;
				const v = i ? 1 : -1, yb = fy[1](seite(a + v * Ra)), wo = (r, y, t) => ort(seite(a + v * r), y, t), o = [wo(Ra + br, M.radR, aussen), wo(Ra + 0.004, M.radR, -lip), wo(Ra + 0.001, M.radR, 0.022), wo(Ra, M.radR, 0.3)], u = [wo(Ra + br, yb, aussen), wo(Ra + 0.004, yb, -lip * 0.6), wo(Ra + 0.001, yb, 0.022), wo(Ra, yb, 0.3)];
				S.farbe(SF).flaeche(o[0].p, u[0].p, u[1].p, o[1].p, o[0].n, u[0].n, u[1].n, o[1].n, true); S.platt(o[1].p, u[1].p, u[2].p, o[2].p, [0, 0, v], true); D.farbe(0x0c0c0d).platt(o[2].p, u[2].p, u[3].p, o[3].p, [0, 0, v], true);
			}
		}
		M.formen?.(b, sam, nah);
		// Scheiben: schwarzer Rahmen, darin das Glas, beides eine Spur tiefer als das Blech
		const RF = FS.rahmenFarbe ?? 0x0a0b0c, glas = (name, poly, breit, tief = 0.004) => {
			const r = runde(poly), st = schneide(name, r), innen = ruecke(r, breit), alt = F[name];
			F[name] = st; const g = schneide(name, innen), rest = F[name]; F[name] = alt;
			gib(sam.trim.farbe(RF), rest, tief); gib(sam.glas, g, tief + 0.001); return g;
		};
		if (FS.dlo) { // schwarzes Fensterband mit Säulen, darin die Scheiben; FS.chrom = Zierleiste rundum
			const r = runde(FS.dlo), st = schneide('seite', r), blech = F.seite; F.seite = st;
			if (FS.chrom && !grob) { const kern = schneide('seite', ruecke(r, FS.chrom.breit ?? 0.011)); gib(sam.chrom.farbe(FS.chrom.farbe ?? 0xd5d9dd), F.seite, -0.002); F.seite = kern; }
			for (const q of FS.seite) gib(sam.glas, schneide('seite', runde(q)), 0.004); gib(sam.trim.farbe(RF), F.seite, 0.002); F.seite = blech;
		} else if (FS.seite) for (const q of FS.seite) glas('seite', q.p ?? q, q.rahmen ?? FS.rahmen ?? 0.016);
		if (!ZE.offen) { const v = FS.vorn ?? {}; glas('front', [[-0.3, v.u ?? 0.03], [v.breit ?? 0.955, v.u ?? 0.03], [(v.breit ?? 0.955) + 0.005, v.o ?? 0.985], [-0.3, v.o ?? 0.985]], v.rahmen ?? 0.03, 0.003); }
		if (!ZE.offen) { const v = FS.hinten ?? {}; if (v.p) glas('heck', v.p, v.rahmen ?? 0.03, 0.004); else glas('heck', [[-0.3, v.u ?? 0.05], [v.breit ?? 0.93, v.u ?? 0.05], [v.breitO ?? v.breit ?? 0.93, v.o ?? 0.93], [-0.3, v.o ?? 0.93]], v.rahmen ?? 0.03, 0.004); }
		if (FS.dach) glas('dach', FS.dach, 0.02, 0.003);
		for (const name in F) { if (B.stoff && B.stoff.includes(name)) gib(sam.stoff.farbe(B.stoffFarbe ?? 0x2b2c2f), F[name]); else gib(sam.lack.farbe(0xffffff), F[name]); }
		// Stoß von Haube und Deckel zur Hülle: Lackstreifen darunter, damit keine Haarrisse durchscheinen
		if (!grob) for (const f of [haubeOrt, B.ladeflaeche ? null : deckelOrt]) if (f) { b.naht(sam.lack, 0xffffff, f, [[0, 0], [1, 0]], 0.016, -0.0025); b.naht(sam.lack, 0xffffff, f, [[1, 0], [1, 1]], 0.016, -0.0025); }
		// Unterboden: dunkle Fläche von Rand zu Rand
		const D = sam.trim.farbe(0x121214); for (let i = 0; i < WL.length - 1; i++) { const p = U[i][0].p, q = U[i + 1][0].p; if (Math.abs(p[2] - q[2]) > 1e-4) D.platt(p, q, [0, q[1], q[2]], [0, p[1], p[2]], [0, -1, 0], true); }
		if (!grob) { // Innenseite der Zelle und der Türen: dunkle Verkleidung statt Wagenfarbe
			const hell = M.himmel ?? 0x8d8982, unten = new Set(F.unten);
			// Spritzwand: dunkle Wand unter der Frontscheibe, sonst sieht man von innen unter der Haube hindurch nach draußen
			if (!ZE.offen) for (let i = 0; i < 10; i++) { const wo = (u, h, v) => { const p = frontOrt(u, 0); return raum([p[0] * 0.985, p[1] - h, p[2] + v]); }, u0 = i / 10, u1 = (i + 1) / 10; for (const n of [[0, 0, -1], [0, 0, 1]]) innenS.farbe(0x0c0d0f).platt(wo(u0, 0.006, 0), wo(u1, 0.006, 0), wo(u1, 0.4, 0.03), wo(u0, 0.4, 0.03), n, true); }
			const nimm = [...F.dach, ...F.seite, ...F.front, ...F.heck, ...F.unten.filter(t => t.every(e => e.p[1] > 0.45 && L / 2 - e.p[2] > randA[2] - (e.p[1] < 0.72 ? 0.35 : 0.02) && L / 2 - e.p[2] < randC[2]))];
			for (const t of nimm) { innenS.farbe(unten.has(t) ? 0x1d1e21 : hell); const P = t.map(e => [Math.max(0, e.p[0] - e.n[0] * 0.013), e.p[1] - e.n[1] * 0.013, e.p[2] - e.n[2] * 0.013]), N = t.map(e => [-e.n[0], -e.n[1], -e.n[2]]); for (const i of [0, 2, 1]) innenS.ecke(P[i], N[i]); for (const i of [0, 1, 2]) innenS.ecke([-P[i][0], P[i][1], P[i][2]], [-N[i][0], N[i][1], N[i][2]]); }
		}
		b.leere();
	};
	// Bau-Dreiecke freigeben: die Maßfunktionen (ort, ring, …) leben mit dem Auto weiter und hielten sonst alles im Speicher (Handy!)
	b.leere = () => { for (const name in F) F[name] = []; U.length = 0; };
	return b;
}

// Maßkurven für alles, was auf der Hülle aufbaut (Innenraum, Tuning, Reifenspuren …), aus der Blechbeschreibung ableiten
export function blechMasse(M) {
	const b = baueBlech(M, true), B = M.blech, ZE = B.zelle, L = M.L, ab = (f, n) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
	const oben = [];
	const dazu = q => { const s = Math.min(L, Math.max(0, q[2])); if (!oben.length || s > oben[oben.length - 1][0] + 0.004) oben.push([+s.toFixed(4), +q[1].toFixed(4)]); };
	for (let j = 1; j < b.K; j++) if (b.fy[j](0) > M.radR) dazu([0, b.fy[j](0), b.fe[j](0)]);
	if (b.haubeOrt) ab(v => dazu(b.haubeOrt(0, v)), 10);
	if (!ZE.offen) { ab(t => dazu(b.frontOrt(0, t)), 6); const d = kurve(ZE.dach); ab(v => { const s = mix(ZE.dach[0][0], ZE.dach[ZE.dach.length - 1][0], v); dazu([0, d(s), s]); }, 8); ab(t => dazu(b.heckOrt(0, 1 - t)), 6); }
	if (b.deckelOrt) ab(v => dazu(b.deckelOrt(0, 1 - v)), 5);
	for (let j = b.K - 1; j > 0; j--) if (b.fy[j](b.W) > M.radR) dazu([0, b.fy[j](b.W), L - b.fe[j](b.W)]);
	M.oben = oben;
	const schulter = [], breite = [], unten = [];
	for (let i = 0; i <= 90; i++) { const w = b.W * i / 90, q = b.plan(w), r = b.rand(w), s = q.s; if (!breite.length || s > breite[breite.length - 1][0] + 0.006) { breite.push([s, Math.max(q.x, 0.05)]); unten.push([s, b.fy[1](w)]); } if (!schulter.length || r[2] > schulter[schulter.length - 1][0] + 0.006) schulter.push([r[2], r[1]]); }
	M.breite = breite; M.unten = unten; M.schulter = schulter;
	M.unten[5] ||= M.unten[M.unten.length - 1];
	const d = ZE.dach; M.frontscheibe ||= [b.frontOrt(0, 0)[2], d[0][0]]; M.heckscheibe ||= [d[d.length - 1][0], b.heckOrt(0, 0)[2]];
	M.H ||= Math.max(...d.map(q => q[1]));
	// Seitenfenster in der alten Schreibweise (t = 0 Brüstung … 1 Dachkante) für den feinen Innenraum
	const rg = b.ring(() => 0.2, kurve(breite), kurve(oben));
	M.fenster = (B.scheiben?.seite || []).map(q => {
		const p = ruecke(runde(q.p ?? q), B.scheiben.dlo ? 0 : q.rahmen ?? B.scheiben.rahmen ?? 0.016), a = Math.min(...p.map(z => z[0])), c = Math.max(...p.map(z => z[0])), u = [], o = [];
		for (let i = 0; i <= 14; i++) {
			const s = mix(a + 0.002, c - 0.002, i / 14), Y = []; for (let k = 0; k < p.length; k++) { const e = p[k], f = p[(k + 1) % p.length]; if ((e[0] - s) * (f[0] - s) <= 0 && e[0] !== f[0]) Y.push(mix(e[1], f[1], (s - e[0]) / (f[0] - e[0]))); }
			const r = rg(s), t = y => Math.min(1, Math.max(0, (y - r[7][1]) / Math.max(0.03, r[8][1] - r[7][1]))); if (Y.length > 1) { u.push([s, t(Math.min(...Y))]); o.push([s, t(Math.max(...Y))]); }
		}
		return { u, o };
	});
	M.band = [ZE.a + 0.01, b.rand(b.wC)[2] - 0.01]; b.leere();
	return M;
}
export { FARBE, Sammler };
