// Felswand des Radauwasserfalls (Neubau 31.12.2026, Technik statt Einzelblöcken: EINE durchgehende, verformte Fläche).
// Vorbild (Commons-Fotos nur angesehen: Radauwasserfall panoramio, Radau Wasserfall msu-3802, Bad Harzburg asv2022-06 img27): etwa so breit wie hoch (~14 × 15 m), schalenförmig, große schräge Platten und Absätze,
// Granit nass dunkelgrau-graubraun glänzend, oben rechts trockener hellgrauer Fels, Moos in Fugen, auf Absätzen und als Streifen links, Rostspuren, Laubhang seitlich.
// Aufbau: Gitter (ex = Abstand von der Fallmitte, y = Höhe) → Tiefe dz(ex, y) = Grundneigung + grobe Form + Absätze (Bankung) + zwei Ebenen Kluftblöcke (weiches Zellrauschen, je Zelle Versatz und Neigung,
// Kanten ~0,15 m gerundet) + feines Rauschen + Rinnen unter den Wassersträngen. Seiten und Oberkante laufen in den Hang (Kern) aus. Alles nur aus festen Saaten: für alle Mitspieler gleich.
// Farbe je Punkt aus Nässe, Neigung, Fugen und Rauschen; Körnung, Risse, Flechten und Bump im Shader (Position der Wand, keine UVs).
import * as THREE from 'three';
import { blockForm } from './harz_formen.js';
import { granitShader } from './granit.js';
import { zufall } from './hoefe/bau.js';

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, kl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mxl = (a, b, t) => a + (b - a) * t;
function h2(i, j, s) { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s + 7, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function vn(x, y, s = 0) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h2(i, j, s) * (1 - u) + h2(i + 1, j, s) * u) * (1 - v) + (h2(i, j + 1, s) * (1 - u) + h2(i + 1, j + 1, s) * u) * v; }
const fbm = (x, y, s = 0) => 0.55 * vn(x, y, s) + 0.3 * vn(x * 2.1 + 3.3, y * 2.1 + 1.7, s + 1) + 0.15 * vn(x * 4.3 + 7.1, y * 4.3 + 5.3, s + 2);
const c3 = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// Kluftblöcke: weiches Voronoi in einem gedrehten, gestreckten Raster; je Zelle Versatz o und Neigung (tx, ty) als Ebene durch den Zellkern, Mischgewicht exp(−Δd/soft) rundet die Kanten.
// Rückgabe: Tiefe (positiv = zurück), Fuge 0..1 (Nähe zur Zellkante), Tönung der Zelle.
const ZR = { d: 0, f: 0, t: 0 };
function zellen(px, py, th, sx, sy, amp, til, soft, seed) {
	const c = Math.cos(th), s = Math.sin(th), qx = (px * c + py * s) / sx, qy = (-px * s + py * c) / sy, ix = Math.floor(qx), iy = Math.floor(qy);
	let d1 = 1e9, d2 = 1e9, wsum = 0, vs = 0, ts = 0; const W = zellen.W, V = zellen.V, T = zellen.T; let n = 0;
	for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
		const cx = ix + di, cy = iy + dj, jx = cx + 0.18 + 0.64 * h2(cx, cy, seed), jy = cy + 0.18 + 0.64 * h2(cx, cy, seed + 1), dx = (qx - jx) * sx, dy = (qy - jy) * sy, d = Math.hypot(dx, dy);
		if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
		W[n] = d; V[n] = (h2(cx, cy, seed + 2) - 0.5) * amp + (h2(cx, cy, seed + 3) - 0.5) * til * dx + (h2(cx, cy, seed + 4) - 0.5) * til * 0.9 * dy; T[n] = h2(cx, cy, seed + 5); n++;
	}
	for (let k = 0; k < 9; k++) { const w = Math.exp(-(W[k] - d1) / soft); wsum += w; vs += w * V[k]; ts += w * T[k]; }
	ZR.d = vs / wsum; ZR.f = 1 - sm(0, 0.32, d2 - d1); ZR.t = ts / wsum; return ZR;
}
zellen.W = new Float32Array(9); zellen.V = new Float32Array(9); zellen.T = new Float32Array(9);

// Rinnen unter den Wassersträngen: [ex, Breite, Tiefe, Startkante (Höhe über Beckenspiegel, darüber keine Rinne)]
const RINNEN = [[-1.5, 1.1, 0.34, 99], [-0.2, 0.45, 0.2, 14.7], [3.4, 0.55, 0.26, 99], [6.1, 0.35, 0.2, 7], [-5.0, 0.35, 0.2, 5.5], [-2.7, 0.4, 0.2, 8.1], [4.5, 0.35, 0.18, 6.7], [-0.9, 0.4, 0.2, 10.8], [2.3, 0.28, 0.15, 9.5]];

export class WandFeld {
	constructor(F, opt) { this.F = F; this.klein = !!opt.klein; this.stufe = opt.stufe; this.EX0 = -13.6; this.EX1 = 13.0; this.absaetze = []; }
	// Spalten: Fußhöhe, Kammhöhe
	yb(ex) { return this.F.ybx(ex); }
	yT(ex) { return Math.max(this.F.yTop(ex), this.yb(ex) + 0.6); }
	dzKopf(ex) { return this.F.dzb(ex) + 0.95 + 0.3 * Math.max(0, this.yT(ex) - this.yb(ex)); }   // Vorderkante der Hochfläche (Kern)
	// Kern-Umriss: erste Tiefe, an der der Kern die Höhe y erreicht (für die Seitenränder und den Kamm)
	kernDz(ex, y) { const F = this.F, x = F.cx + ex; let dz = F.dzb(ex) - 2.5, yp = F.kernY(x, F.zf + dz); if (yp >= y) return dz; for (let k = 0; k < 90; k++) { const d2 = dz + 0.2, y2 = F.kernY(x, F.zf + d2); if (y2 >= y) return dz + 0.2 * (y - yp) / Math.max(1e-4, y2 - yp); dz = d2; yp = y2; } return this.dzKopf(ex); }
	// Tiefe der Wandfläche (dz, wie in der Fallnotation: kleiner = näher am Besucher) an (ex, y)
	dzAt(ex, y, rand = true) {
		const F = this.F, yb = this.yb(ex), h = y - yb, nom = F.nomDz(ex, y), yy = y - F.py; let off = 0;
		// grobe Form: breite Wellen (Rippen und Mulden), dazu hohe senkrechte Rippen
		off += (fbm(ex * 0.2 + 3, y * 0.17, 11) - 0.5) * 3.2 + (vn(ex * 0.55, y * 0.07, 21) - 0.5) * 1.8;
		// Bankung: Platten mit leichtem Rückfall (steile Fläche), dann ein Absatz zurück; Höhe und Tiefe wechseln mit ex, manche Absätze laufen aus
		{ const s = yy / 2.9 + 0.9 * vn(ex * 0.13, 5.1, 31), k = Math.floor(s), f = s - k, A = (0.5 + 1.1 * vn(ex * 0.22 + k * 1.7, k * 3.7, 33)) * sm(0.28, 0.5, vn(ex * 0.17 + 9, k * 5.3, 35)); off += A * (sm(0.86, 1.0, f) - f * 0.95); }
		// Kluftblöcke grob und mittel (gedrehte, verschieden große Zellen), fein
		{ const z1 = zellen(ex, y, 0.34, 2.7, 1.9, 1.8, 1.2, 0.05, 41); off += z1.d; var fuge = z1.f, tint = z1.t; const z2 = zellen(ex + 3.3, y - 1.1, -0.55, 1.15, 0.85, 0.6, 0.85, 0.04, 51); off += z2.d; fuge = Math.max(fuge * 0.9, z2.f * 0.8); tint = tint * 0.7 + z2.t * 0.3; if (rand) { const z3 = zellen(ex - 2, y + 4, 0.9, 0.5, 0.4, 0.1, 0.12, 0.06, 61); off += z3.d; } }
		off += (fbm(ex * 3.1, y * 3.1, 71) - 0.5) * 0.12;
		// Rinnen
		for (const [rx, rb, rt, rh] of RINNEN) { const dx = (ex - rx - 0.2 * Math.sin(y * 0.5 + rx)) / rb; if (Math.abs(dx) < 3) off += rt * Math.exp(-dx * dx) * sm(rh + 0.5, rh - 0.5, yy); }
		// nur kleine Rücksprünge (der Kern liegt 0,95 m hinter der Nennfläche), unten kaum Vorsprung (Kollision, Sockel)
		if (off < 0) off *= sm(0.2, 3.5, h) * (1 - 0.35 * sm(8, 15, h)); off = off > 0.8 ? 0.8 + (off - 0.8) * 0.1 : off; off = Math.max(off, -1.8);
		let dz = nom + off;
		// Kamm: runder Übergang in die Hochfläche
		const yT = this.yT(ex), lip = sm(yT - 1.5, yT, y); if (lip > 0) dz = mxl(dz, this.dzKopf(ex) + 0.2, lip * lip);
		// Seiten: Fläche geht in den Hang über
		const e = Math.max(1 - sm(this.EX0, this.EX0 + 3.6, ex), sm(this.EX1 - 4.6, this.EX1, ex));
		if (e > 0.002) dz = mxl(dz, this.kernDz(ex, y) - 0.03, e);
		this.fuge = fuge; this.tint = tint; this.rand = e; return dz;
	}
	// niedrigste Tiefe (vorderster Punkt) in der Höhe y bis y + 0,3
	dzMin(ex, y) { return Math.min(this.dzAt(ex, y, false), this.dzAt(ex, y + 0.3, false)); }

	// Netz: Gitter über (ex, t) mit y = y0..Kamm je Spalte
	baue(G, nassFn, stufe) {
		const F = this.F, klein = this.klein, NX = klein ? 110 : 200, NY = klein ? 60 : 130, cx = F.cx, zf = F.zf, py = F.py, ex0 = this.EX0, ex1 = this.EX1, N = (NX + 1) * (NY + 1);
		const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), nas = new Float32Array(N), fug = new Float32Array(N), rnd = new Float32Array(N), hh = new Float32Array(N), ys = new Float32Array(N); this.sp = { NX, NY };
		for (let i = 0; i <= NX; i++) {
			const ex = ex0 + (ex1 - ex0) * i / NX, yb = this.yb(ex), y0 = yb - 1.0, yT = this.yT(ex);
			for (let j = 0; j <= NY; j++) {
				const t = j / NY, y = j === NY ? yT - 0.02 : y0 + (yT - 0.01 - y0) * t, o = j * (NX + 1) + i;
				const dz = j === NY ? this.dzKopf(ex) + 0.3 : this.dzAt(ex, y); pos[o * 3] = ex; pos[o * 3 + 1] = y - py; pos[o * 3 + 2] = dz; fug[o] = this.fuge; rnd[o] = this.rand; hh[o] = this.tint; ys[o] = y;
			}
		}
		// Indizes
		const I = new Uint32Array(NX * NY * 6); let k = 0;
		for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; I[k++] = a; I[k++] = b; I[k++] = c; I[k++] = b; I[k++] = d; I[k++] = c; }
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals();
		// Winkel prüfen: Normale muss zum Besucher (−z) zeigen, sonst Index drehen
		const nrm = g.attributes.normal.array, mi = (NY >> 1) * (NX + 1) + (NX >> 1); if (nrm[mi * 3 + 2] > 0) { for (let q = 0; q < I.length; q += 3) { const t = I[q + 1]; I[q + 1] = I[q + 2]; I[q + 2] = t; } g.index.needsUpdate = true; g.computeVertexNormals(); }
		const nr = g.attributes.normal.array, F0 = { nass: c3('#222325'), nass2: c3('#2b2a27'), trocken: c3('#5a5348'), blass: c3('#8f8a7b'), warm: c3('#5a4a38'), moos1: c3('#26380f'), moos2: c3('#3c5420'), rost: c3('#6a3a1c'), laub: c3('#6d391d'), laub2: c3('#8d5226'), erde: c3('#4a3b2a') };
		this.nrmArr = nr;
		for (let o = 0; o < N; o++) {
			const ex = pos[o * 3], y = ys[o], x = cx + ex, yy = y - py, ny = nr[o * 3 + 1], nz = -nr[o * 3 + 2], fu = fug[o], e = rnd[o], tn = hh[o];
			const tr = Math.min(1, sm(-1.0, -5, ex) * sm(6.5, 10, yy) * (1 - sm(-9, -12, ex)) + 0.6 * sm(1, 6, ex) * sm(11, 14, yy)), n1 = fbm(ex * 0.45, y * 0.32, 101), n2 = fbm(ex * 1.7, y * 1.1, 103), n3 = vn(ex * 6, y * 6, 105);
			// Nässe: Strangnähe, Sprühzone unten, Grundfeuchte der Mitte; trocken oben rechts und am Rand
			let ns = Math.max(nassFn(x, y), 0.55 * (1 - sm(0, 9, yy)) + 0.15, 0.42 + 0.3 * (n1 - 0.5) * 2); ns *= 1 - 0.8 * tr; ns *= 1 - 0.55 * sm(5, 11, Math.abs(ex + 1.5)); ns = kl(ns, 0.03, 1);
			let c = mix(mix(F0.trocken, F0.warm, kl(0.4 * (n2 - 0.4) + 0.5 * (tn - 0.5), 0, 0.45)), F0.blass, kl(0.85 * tr + 0.25 * (n1 - 0.5), 0, 1)); c = mix(c, mix(F0.nass, F0.nass2, n2), kl(Math.pow(ns, 0.8) * 0.97, 0, 1));
			// Rost: senkrechte Streifen im Trockenen
			c = mix(c, F0.rost, 0.28 * sm(0.68, 0.8, vn(ex * 2.2, y * 0.08, 107)) * (1 - ns * 0.7) * (1 - tr * 0.4));
			// Moos: Absätze (flach), Fugen, linker Streifen, Sprühzone
			const flach = sm(0.28, 0.62, ny), moos = kl(flach * (0.3 + 0.8 * n2) * (0.5 + 0.5 * ns) + fu * 0.45 * sm(0.45, 0.7, n1) + sm(3, 8, ex) * 0.5 * sm(0.5, 0.75, vn(ex * 1.4, y * 0.12, 109)) + 0.18 * sm(0.62, 0.82, n2) * (0.3 + ns), 0, 0.93);
			c = mix(c, mix(F0.moos1, F0.moos2, kl(n2 * 1.2 - 0.1 + 0.3 * n3, 0, 1)), moos);
			// Fugen dunkler, Körnung je Punkt
			const k2 = (0.9 + 0.2 * n3) * (1 - 0.4 * fu * (1 - moos)) * (0.82 + 0.36 * tn);
			c = [c[0] * k2, c[1] * k2, c[2] * k2];
			// Oberkante und Seiten: Laub und Erde des Hangs
			const kamm = sm(this.yT(ex) - 1.8, this.yT(ex) - 0.1, y), hang = Math.max(e * (0.35 + 0.35 * n2), kamm * 0.7 * (1 - 0.6 * tr)), lb = mix(mix(F0.erde, F0.laub, 0.3 + 0.5 * n1), F0.laub2, 0.35 * n2); c = mix(c, mix(lb, mix(F0.moos1, F0.moos2, n2), 0.25 * sm(0.5, 0.75, n2)), kl(hang * hang * 0.95, 0, 0.95));
			col[o * 3] = c[0]; col[o * 3 + 1] = c[1]; col[o * 3 + 2] = c[2]; nas[o] = ns * (1 - hang);
			// Absätze für Laub und Farne
			if (ny > 0.58 && yy > 0.9 && e < 0.1 && kamm < 0.2 && h2(o, 7, 5) < 0.12) this.absaetze.push([x, y + 0.03, zf + pos[o * 3 + 2], ny]);
		}
		g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aNass', new THREE.BufferAttribute(nas, 1));
		// Welt-Koordinaten: Netz am Ursprung (cx, py, zf), Positionen bleiben klein (Genauigkeit im Shader)
		g.computeBoundingSphere();
		const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
		wandShader(mat, !klein);
		const me = new THREE.Mesh(g, mat); me.position.set(cx, py, zf); me.castShadow = true; me.receiveShadow = true; me.name = 'fall-wand'; G.add(me); this.mesh = me;
		return me;
	}
	// vorderster Punkt der Wand im Bereich h = 0..2,4 über dem Fuß (für die Kollision)
	frontMin(ex) { let m = 99; for (let h = 0; h <= 2.4; h += 0.4) m = Math.min(m, this.dzAt(ex, this.yb(ex) + h, false)); return m; }
}

// Wandstoff: Körnung, Risse, Flechten und feine Unebenheit aus der Position (wie granit.js), Farbton bleibt aus den Punktfarben; nasser Fels glatter und etwas glänzender
export function wandShader(mat, fein, kern = false) {
	mat.onBeforeCompile = sh => {
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aNass; varying vec3 vFP; varying float vNas;')
			.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFP = position; vNas = aNass;');
		sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
			varying vec3 vFP; varying float vNas; float gRiss = 0.0;
			float fH(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
			float fN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
				return mix(mix(mix(fH(i), fH(i + vec3(1, 0, 0)), f.x), mix(fH(i + vec3(0, 1, 0)), fH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(fH(i + vec3(0, 0, 1)), fH(i + vec3(1, 0, 1)), f.x), mix(fH(i + vec3(0, 1, 1)), fH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
			.replace('#include <color_fragment>', `#include <color_fragment>
			float fd = length(vViewPosition), fnah = 1.0 - smoothstep(22.0, 70.0, fd), fmid = 1.0 - smoothstep(60.0, 160.0, fd);
			float fg = fN(vFP * 2.1 + 3.0), fm = fN(vFP * 6.3), fk = ${fein ? 'fnah > 0.0 ? fN(vFP * 31.0) : 0.5' : '0.5'};
			float gmoos = clamp((diffuseColor.g - diffuseColor.r) * 9.0, 0.0, 1.0);
			gRiss = ${kern ? '0.0' : 'smoothstep(0.05, 0.0, abs(fN(vFP * vec3(1.3, 2.1, 1.3) + 9.0) - 0.5)) * fmid'};
			vec3 gst = diffuseColor.rgb * (0.8 + 0.34 * fg + 0.22 * (fm - 0.5) + 0.3 * (fk - 0.5) * fnah) * (1.0 - 0.22 * gRiss * (1.0 - gmoos));
			float lich = ${kern ? '0.0' : 'smoothstep(0.74, 0.82, fN(vFP * 8.0 + 17.0)) * clamp(1.0 - vNas * 1.6, 0.0, 1.0) * (1.0 - gmoos) * (0.4 + 0.6 * fnah)'};
			gst = mix(gst, vec3(0.30, 0.31, 0.25) * (0.8 + 0.4 * fm), lich * 0.22);
			diffuseColor.rgb = gst;`)
			.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.93, 0.4, clamp(vNas * (1.0 - gmoos), 0.0, 1.0));')
			.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
			if (fnah > 0.0) {
				float cr = abs(fN(vFP * vec3(2.2, 1.7, 2.2) + 4.0) - 0.5), cr2 = abs(fN(vFP * vec3(5.0, 4.0, 5.0) + 11.0) - 0.5); float hu = (fm * 0.04 + fg * 0.03 + smoothstep(0.0, 0.1, cr) * 0.06 + smoothstep(0.0, 0.08, cr2) * 0.025 ${fein ? '+ fk * 0.008' : ''} - gRiss * 0.03) * (1.0 - 0.4 * vNas);
				vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition), r1 = cross(dpy, normal), r2 = cross(normal, dpx); float de = dot(dpx, r1);
				vec3 gr = sign(de) * (dFdx(hu) * r1 + dFdy(hu) * r2); normal = normalize(mix(normal, normalize(max(abs(de), 1e-7) * normal - gr), fnah * 0.8));
			}`);
	};
	mat.customProgramCacheKey = () => 'radau-wand' + (fein ? 1 : 0) + (kern ? 'k' : '');
}

// ---------- Runde Granitblöcke (Bausteine wie im Harz: blockForm + granitShader, Instanzen) ----------
// liste: [x, y, z, Breite, Höhe, Tiefe, Gier, Helligkeit, Moos]  (Breite = ganze Breite in m)
export function baueBloecke(G, liste, klein, stufe) {
	const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }); granitShader(mat, !klein);
	const dt = klein ? 1 : 2, formen = [blockForm(3, dt, 1.05, 0.7), blockForm(5, klein ? 0 : 1, 1.2, 0.56), blockForm(9, klein ? 0 : 1, 1.0, 0.62)], gruppen = formen.map(() => []);
	liste.forEach((b, i) => gruppen[b[3] > 1.15 ? 0 : i % 2 ? 1 : 2].push(b));
	const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), r = zufall(4711), erg = [];
	gruppen.forEach((arr, gi) => {
		if (!arr.length) return; const im = new THREE.InstancedMesh(formen[gi], mat, arr.length); im.name = 'fall-bloecke' + gi;
		arr.forEach((b, i) => { e.set((r() - 0.5) * 0.5, b[6], (r() - 0.5) * 0.5, 'YXZ'); q.setFromEuler(e); v.set(b[0], b[1], b[2]); s.set(b[3] / 2, b[4] / 1.4, b[5] / 2); m.compose(v, q, s); im.setMatrixAt(i, m);
			const h = b[7], mo = b[8]; c.setRGB(h * (1.04 - 0.16 * mo), h * (1 + 0.04 * mo), h * (0.97 - 0.3 * mo)); im.setColorAt(i, c); });
		im.castShadow = !klein; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); G.add(im); erg.push(im);
	});
	return erg;
}
