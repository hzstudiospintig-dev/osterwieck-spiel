// Glatte Körper für die Spielfigur (01.01.2027): weiche Formen (Kapseln mit wechselndem Radius, Ellipsoide, weiche Vereinigung) werden per
// „Surface Nets“ zu einem Netz mit Normalen und Gelenk-Gewichten (Skinning). Alles im Code erzeugt, keine Fremdmodelle.
// Netze werden je Form (Statur, Kleidungsart, Stufe) zwischengespeichert und geteilt; je Figur kommen nur die Punktfarben dazu.
// Koordinaten wie in figur.js: Grundfigur 1,80 m, Füße bei y = 0, Blick +Z. Stufe 0 = grob, 1 = mittel, 2 = fein.
import * as THREE from 'three';

const { min, max, abs, sqrt, sin, cos, atan2, PI } = Math;
const klemm = (x, a, b) => x < a ? a : x > b ? b : x;
export const weich = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const misch = (a, b, t) => a + (b - a) * t;
// Stützstellen-Tabelle [[x, wert], …] → Wert an der Stelle x (linear)
export const tab = (t, x) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) return misch(t[i - 1][1], t[i][1], (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0])); return t[t.length - 1][1]; };
// Rausch-Wert 0 … 1 (fest je Ort)
const h3 = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function rausch(x, y, z) {
	const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = weich(0, 1, x - i), v = weich(0, 1, y - j), w = weich(0, 1, z - k);
	const a = (dj, dk) => misch(h3(i, j + dj, k + dk), h3(i + 1, j + dj, k + dk), u);
	return misch(misch(a(0, 0), a(1, 0), v), misch(a(0, 1), a(1, 1), v), w);
}

// ---------- Formen (Abstandsfunktionen) ----------
// Jede Form: { f(x,y,z), bb: [x0,y0,z0,x1,y1,z1], k (Weichheit), ab (abziehen) }
export function kegel(a, b, ra, rb = ra, k = 0.02, sz = 1) { // Kapsel mit wechselndem Radius; sz = Tiefe/Breite (z gestaucht/gestreckt)
	const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = (b[2] - az) / sz, l2 = dx * dx + dy * dy + dz * dz || 1e-9, r = max(ra, rb), m = min(1, sz);
	return { k, bb: [min(ax, b[0]) - r, min(ay, b[1]) - r, min(az, b[2]) - r * sz, max(ax, b[0]) + r, max(ay, b[1]) + r, max(az, b[2]) + r * sz],
		f(x, y, z) { const px = x - ax, py = y - ay, pz = (z - az) / sz, t = klemm((px * dx + py * dy + pz * dz) / l2, 0, 1), qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t; return (sqrt(qx * qx + qy * qy + qz * qz) - (ra + (rb - ra) * t)) * m; } };
}
export function ei(c, r, k = 0.02) { // Ellipsoid
	const [cx, cy, cz] = c, [rx, ry, rz] = r;
	return { k, bb: [cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz],
		f(x, y, z) { const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz, a = sqrt(px * px + py * py + pz * pz), b = sqrt(px * px / (rx * rx) + py * py / (ry * ry) + pz * pz / (rz * rz)); return b > 1e-9 ? a * (a - 1) / b : -min(rx, ry, rz); } };
}
export const weg = (form, k = 0.006) => ({ ...form, ab: true, k });
const GROSS = [-9, -9, -9, 9, 9, 9];
export const frei = (f, bb = GROSS, k = 0.02) => ({ f, bb, k });

// Alle Formen weich vereinigen; schnitt(x,y,z) > 0 = außerhalb (Saum, Ärmelende, Haaransatz)
export function vereint(formen, schnitt) {
	const f = (x, y, z) => {
		let d = 1;
		for (let i = 0; i < formen.length; i++) {
			const p = formen[i], b = p.bb, k = p.k;
			// weit weg von der Form: überspringen
			const ex = max(b[0] - x, x - b[3], 0), ey = max(b[1] - y, y - b[4], 0), ez = max(b[2] - z, z - b[5], 0), e = ex * ex + ey * ey + ez * ez;
			if (p.ab) { if (e > 0.0004) continue; const v = -p.f(x, y, z), h = max(k - abs(d - v), 0) / k; d = max(d, v) + h * h * k * 0.25; continue; }
			if (e > 0 && (d + k < 0 || e > (d + k) * (d + k))) continue;
			const v = p.f(x, y, z), h = k > 0 ? max(k - abs(d - v), 0) / k : 0;
			d = min(d, v) - h * h * k * 0.25;
		}
		return schnitt ? max(d, schnitt(x, y, z)) : d;
	};
	// nur die Formen, die in der Nähe eines Blocks liegen (spart beim Vernetzen die meiste Zeit)
	f.teil = (x, y, z, r) => vereint(formen.filter(p => { const b = p.bb, m = r + p.k; return x > b[0] - m && x < b[3] + m && y > b[1] - m && y < b[4] + m && z > b[2] - m && z < b[5] + m; }), schnitt);
	return f;
}

// ---------- Surface Nets ----------
// f im Kasten [x0,y0,z0,x1,y1,z1] mit Rasterweite h abtasten; Blöcke weit weg von der Fläche werden übersprungen. → { pos, nor, idx }
// warp = [xVonU, yVonU, zVonU] (steigend): ungleiches Raster, z. B. am Gesicht fein, hinten grob.
const gleich = u => u;
export function netz(f, kasten, h, warp) {
	const achse = (a) => {
		const w = warp?.[a] || gleich, umkehr = x => { if (!warp) return x; let lo = -1, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (w(m) < x) lo = m; else hi = m; } return lo; };
		const u0 = umkehr(kasten[a]), n = Math.ceil((umkehr(kasten[a + 3]) - u0) / h) + 2, X = new Float64Array(n);
		for (let i = 0; i < n; i++) X[i] = w(u0 + i * h);
		return X;
	};
	const X = achse(0), Y = achse(1), Zs = achse(2), nx = X.length, ny = Y.length, nz = Zs.length;
	const W = new Float32Array(nx * ny * nz), B = 4, nbx = Math.ceil(nx / B), nby = Math.ceil(ny / B), lokal = new Array(nbx * nby * Math.ceil(nz / B));
	for (let bz = 0; bz < nz; bz += B) for (let by = 0; by < ny; by += B) for (let bx = 0; bx < nx; bx += B) {
		const ex = min(bx + B, nx - 1), ey = min(by + B, ny - 1), ez = min(bz + B, nz - 1);
		const cx = (X[bx] + X[ex]) / 2, cy = (Y[by] + Y[ey]) / 2, cz = (Zs[bz] + Zs[ez]) / 2, rad = Math.hypot(X[ex] - X[bx], Y[ey] - Y[by], Zs[ez] - Zs[bz]) / 2;
		let c = f(cx, cy, cz); const fern = abs(c) > rad * 1.6 + h;
		let g = f;
		if (!fern && f.teil) g = f.teil(cx, cy, cz, rad * 1.6 + h);
		lokal[bx / B + nbx * (by / B + nby * (bz / B))] = g;
		for (let k = bz; k < min(bz + B, nz); k++) for (let j = by; j < min(by + B, ny); j++) for (let i = bx; i < min(bx + B, nx); i++)
			W[i + nx * (j + ny * k)] = fern ? c : g(X[i], Y[j], Zs[k]);
	}
	const zelle = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
	const ecke = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
	const kanten = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
	const w = new Float64Array(8);
	for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
		const o = i + nx * (j + ny * k); let innen = 0;
		for (let e = 0; e < 8; e++) { w[e] = W[o + ecke[e]]; if (w[e] < 0) innen++; }
		if (!innen || innen === 8) continue;
		let sx = 0, sy = 0, sz = 0, n = 0;
		for (let q = 0; q < 12; q++) {
			const a = kanten[q][0], b = kanten[q][1];
			if ((w[a] < 0) === (w[b] < 0)) continue;
			const t = w[a] / (w[a] - w[b]);
			sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
		}
		const dx = X[i + 1] - X[i], dy = Y[j + 1] - Y[j], dz = Zs[k + 1] - Zs[k];
		let x = X[i] + sx / n * dx, y = Y[j] + sy / n * dy, z = Zs[k] + sz / n * dz;
		// Punkt auf die Fläche schieben (Gefälle aus den Zellecken)
		const gx = (w[1] + w[3] + w[5] + w[7] - w[0] - w[2] - w[4] - w[6]) / (4 * dx), gy = (w[2] + w[3] + w[6] + w[7] - w[0] - w[1] - w[4] - w[5]) / (4 * dy), gz = (w[4] + w[5] + w[6] + w[7] - w[0] - w[1] - w[2] - w[3]) / (4 * dz);
		const g = lokal[(i / B | 0) + nbx * ((j / B | 0) + nby * (k / B | 0))], l2 = gx * gx + gy * gy + gz * gz || 1;
		const s = klemm(g(x, y, z) / max(l2, 0.25), -dx * 0.6, dx * 0.6); x -= gx * s; y -= gy * s; z -= gz * s;
		zelle[o] = P.length / 3; P.push(x, y, z);
	}
	const quad = (a, b, c, d, um) => {
		if (a < 0 || b < 0 || c < 0 || d < 0) return;
		if (um) { const t = b; b = d; d = t; }
		const l = (p, q) => (P[p * 3] - P[q * 3]) ** 2 + (P[p * 3 + 1] - P[q * 3 + 1]) ** 2 + (P[p * 3 + 2] - P[q * 3 + 2]) ** 2;
		if (l(a, c) <= l(b, d)) I.push(a, b, c, a, c, d); else I.push(a, b, d, b, c, d);
	};
	const sx = 1, sy = nx, sz = nx * ny;
	for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
		const o = i + nx * (j + ny * k), a = W[o] < 0;
		if (j && k && a !== (W[o + sx] < 0)) quad(zelle[o - sy - sz], zelle[o - sz], zelle[o], zelle[o - sy], !a);
		if (i && k && a !== (W[o + sy] < 0)) quad(zelle[o - sz - sx], zelle[o - sx], zelle[o], zelle[o - sz], !a);
		if (i && j && a !== (W[o + sz] < 0)) quad(zelle[o - sx - sy], zelle[o - sy], zelle[o], zelle[o - sx], !a);
	}
	return { pos: P, nor: normalen(P, I), idx: I };
}
// weiche Normalen: Flächennormalen je Punkt aufsummiert
function normalen(P, I) {
	const N = new Array(P.length).fill(0);
	for (let i = 0; i < I.length; i += 3) {
		const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
		const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
		const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
		for (const o of [a, b, c]) { N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; }
	}
	for (let i = 0; i < N.length; i += 3) { const l = sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
	return N;
}

// ---------- Material ----------
// Ein Material für alles Glatte: Punktfarben; Attribut „falte“ = (Lauflänge, Faltenstärke, Art: 0 Haut, 1 Stoff, 2 Haar, 3 Leder, 4 Jeans).
// Falten, Stoffkorn, Hautporen und Haarsträhnen entstehen als Relief im Shader (kein Bild nötig, blendet in der Ferne aus).
const GLSL_KOPF = `
varying vec3 vOrt; varying vec3 vFalte;
float fRausch(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
	float n = dot(i, vec3(1.0, 57.0, 113.0));
	vec4 a = fract(sin(vec4(n, n + 1.0, n + 57.0, n + 58.0)) * 43758.5453), b = fract(sin(vec4(n + 113.0, n + 114.0, n + 170.0, n + 171.0)) * 43758.5453);
	vec4 m = mix(a, b, f.z); vec2 q = mix(m.xz, m.yw, f.x); return mix(q.x, q.y, f.y); }
`;
const GLSL_RELIEF = `
{
	float art = floor(vFalte.z + 0.5), weit = clamp(1.6 - length(fwidth(vOrt)) * 420.0, 0.0, 1.0);
	float hh = 0.0;
	if (vFalte.y > 0.001) { float r = fRausch(vOrt * 22.0); hh += vFalte.y * 0.0021 * sin(vFalte.x * 150.0 + r * 11.0) * smoothstep(0.25, 0.75, fRausch(vOrt * 19.0)) * clamp(1.4 - length(fwidth(vFalte.xx)) * 60.0, 0.0, 1.0); }
	if (art == 1.0 || art == 4.0) hh += (fRausch(vOrt * 14.0) * 0.0011 + weit * fRausch(vOrt * (art == 4.0 ? vec3(420.0, 260.0, 420.0) : vec3(330.0))) * 0.00025);
	else if (art == 0.0) hh += weit * fRausch(vOrt * 380.0) * 0.00009;
	else if (art == 2.0) hh += (fRausch(vec3(vFalte.x * 95.0, vOrt.y * 40.0, 3.0)) * 0.0024 + weit * fRausch(vec3(vFalte.x * 300.0, vOrt.y * 90.0, 7.0)) * 0.0008);
	else if (art == 3.0) hh += fRausch(vOrt * 120.0) * 0.0005;
	vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
	float det = dot(sx, r1);
	vec3 grad = sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2);
	normal = normalize(abs(det) * normal - grad);
}`;
export function reliefPatch(material) {
	material.userData.keinSchnee = true;
	material.onBeforeCompile = sh => {
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 falte; varying vec3 vOrt; varying vec3 vFalte;')
			.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOrt = position; vFalte = falte;');
		sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + GLSL_KOPF)
			.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ float a = floor(vFalte.z + 0.5); roughnessFactor = a == 0.0 ? 0.62 : a == 2.0 ? 0.52 : a == 3.0 ? 0.46 : a == 4.0 ? 0.88 : 0.93; }')
			.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + GLSL_RELIEF);
	};
	material.customProgramCacheKey = () => 'figur-relief';
	return material;
}
export const GLATT = reliefPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }));
GLATT.userData.geteilt = true;

// ---------- Sammeln, Färben, Geometrie ----------
// Zonen (Farbbereiche): je Figur bekommt jede Zone eine Farbe
export const Z = { haut: 0, oben: 1, aermel: 2, hose: 3, dunkel: 4, lippe: 5, haar: 6, stoppel: 7, hosedunkel: 8, streif: 9, braue: 10 };
export const leer = () => ({ pos: [], nor: [], idx: [], zone: [], ton: [], rot: [], falte: [], si: [], sw: [] });
// Netz anhängen. eig(x,y,z,nx,ny,nz) → [zone, ton (Helligkeit), rot (Rötung), faltenLauf, faltenStärke, art]
export function dazu(ziel, n, eig, gew) {
	const p0 = ziel.pos.length / 3;
	for (let i = 0; i < n.pos.length; i += 3) {
		const x = n.pos[i], y = n.pos[i + 1], z = n.pos[i + 2], e = eig(x, y, z, n.nor[i], n.nor[i + 1], n.nor[i + 2]);
		ziel.pos.push(x, y, z); ziel.nor.push(n.nor[i], n.nor[i + 1], n.nor[i + 2]);
		ziel.zone.push(e[0]); ziel.ton.push(e[1]); ziel.rot.push(e[2]); ziel.falte.push(e[3], e[4], e[5]);
		if (gew) { const g = gew(x, y, z, e); ziel.si.push(g[0], g[2], g[4], 0); ziel.sw.push(g[1], g[3], g[5], 0); }
	}
	for (const i of n.idx) ziel.idx.push(i + p0);
}
// Sammlung → feste Attribute (werden von allen Figuren dieser Form geteilt)
export function fest(s) {
	const A = (a, n, T = Float32Array) => new THREE.BufferAttribute(T.from(a), n);
	const o = { position: A(s.pos, 3), normal: A(s.nor, 3), falte: A(s.falte, 3), zone: Uint8Array.from(s.zone), ton: Float32Array.from(s.ton), rot: Float32Array.from(s.rot), n: s.pos.length / 3 };
	if (s.si.length) { o.skinIndex = A(s.si, 4, Uint16Array); o.skinWeight = A(s.sw, 4); }
	o.index = (o.n > 65535 ? Uint32Array : Uint16Array).from(s.idx);
	return o;
}
// Punktfarben aus Zonenfarben (Array je Zone), Helligkeit und Rötung
export function faerbe(basis, farben) {
	const f = new Float32Array(basis.n * 3), C = farben.map(c => new THREE.Color(c ?? 0x888888));
	for (let i = 0; i < basis.n; i++) {
		const c = C[basis.zone[i]] || C[0], t = basis.ton[i], r = basis.rot[i];
		f[i * 3] = c.r * t * (1 + 0.04 * r); f[i * 3 + 1] = c.g * t * (1 - 0.2 * r); f[i * 3 + 2] = c.b * t * (1 - 0.2 * r);
	}
	return new THREE.BufferAttribute(f, 3);
}
// Geometrie je Figur: teilt die Form, eigene Farbe. index = eigene Auswahl von Dreiecken (Standard: alle)
export function geometrie(basis, farbe, index = basis.index) {
	const g = new THREE.BufferGeometry();
	for (const n of ['position', 'normal', 'falte', 'skinIndex', 'skinWeight']) if (basis[n]) g.setAttribute(n, basis[n]);
	g.setAttribute('color', farbe); g.setIndex(new THREE.BufferAttribute(index, 1));
	return g;
}
// Zwischenspeicher für Formen (älteste fliegen raus)
const LAGER = new Map();
const merke = (schluessel, v) => { LAGER.set(schluessel, v); if (LAGER.size > 480) LAGER.delete(LAGER.keys().next().value); return v; };
export function form(schluessel, baue) {
	let v = LAGER.get(schluessel);
	if (v) return v;
	v = baue();
	if (v?.next) { let r; do r = v.next(); while (!r.done); v = r.value; } // Generator in einem Rutsch
	return merke(schluessel, v);
}
// Dasselbe in Häppchen (je Netz ein Schritt): für das Nachrüsten im Hintergrund
export function* formSchritte(schluessel, baue) {
	return LAGER.get(schluessel) || merke(schluessel, yield* baue());
}
