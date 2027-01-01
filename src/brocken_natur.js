// Brockenkuppe: Gipfelstein, Brockenuhr, Findlinge, Felsburgen, Zäune, Bänke, Schilder (30.12.2026).
// Lage: Gipfel aus DGM1 (1141,16 m), Brockenuhr = OSM-Sandfläche, Findlinge aus dem Luftbild (hell/grau/nicht grün), Zäune/Mauern/Treppen aus OpenStreetMap.
// Aussehen nach Commons-Fotos „Brocken Gipfelstein“ (Granitblock mit dunkler Tafel „BROCKEN 1142 m“), „Brockenuhr 1“, „Teufelskanzel Brocken 2015“ (gestapelte Granitplatten),
// „Brockenrundweg“ (niedrige Holzpfosten mit Seilen), „Brockengarten“ (Holzzaun).
import * as THREE from 'three';
import { schildTextur } from './brocken_stoffe.js';
import { strebe } from './brocken_teile.js';
import { zufall } from './hoefe/bau.js';
import { blockForm } from './harz_formen.js';
import { granitShader } from './granit.js';

// ---------- Findlinge: Chunks aus InstancedMesh ----------
const hash3 = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
export function bauFindlinge(S, steine, hy, stufe) {
	const G = new THREE.Group(); G.name = 'brocken-findlinge'; const klein = ['minimal', 'niedrig'].includes(stufe); G.userData.chunks = [];
	const dt = klein ? 1 : 2, geos = [blockForm(1, dt, 1.05, 0.7), blockForm(2, dt, 1.2, 0.56), blockForm(4, dt, 1.1, 0.62, 0.6)];
	const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }); granitShader(mat, !klein);
	const max = klein ? 1300 : 2800, list = steine.slice(0, max), CH = 140, chunks = new Map();
	for (const s of list) { const k = Math.floor(s[0] / CH) + ',' + Math.floor(s[1] / CH); let c = chunks.get(k); if (!c) chunks.set(k, c = []); c.push(s); }
	const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
	for (const [, arr] of chunks) {
		const cc = new THREE.Group(); cc.userData.mx = arr.reduce((a, q) => a + q[0], 0) / arr.length; cc.userData.mz = arr.reduce((a, q) => a + q[1], 0) / arr.length; G.add(cc); G.userData.chunks.push(cc);
		const bucket = geos.map(() => []); arr.forEach((s, i) => bucket[(i * 7 + (s[0] * 13 | 0)) % geos.length < 0 ? 0 : Math.abs((i * 7 + (s[0] * 13 | 0))) % geos.length].push(s));
		bucket.forEach((b, gi) => {
			if (!b.length) return;
			const im = new THREE.InstancedMesh(geos[gi], mat, b.length); im.castShadow = !klein; im.receiveShadow = true;
			b.forEach((s, i) => {
				const [x, z, L, B, ang, h] = s, y = hy(x, z); e.set((hash3(x, z, 1) - 0.5) * 0.18, -ang, (hash3(x, z, 2) - 0.5) * 0.18, 'YXZ'); q.setFromEuler(e);
				v.set(x, y + h * 0.08, z); sc.set(Math.max(0.25, L / 2.1), Math.max(0.2, h * 0.85), Math.max(0.25, B / 2.1)); im.setMatrixAt(i, m.compose(v, q, sc));
				const t = 0.82 + hash3(x, z, 3) * 0.36; im.setColorAt(i, col.setRGB(t * 1.08, t, t * (0.88 + hash3(z, x, 5) * 0.06)));
			});
			im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); cc.add(im);
		});
	}
	return G;
}

// ---------- Felsburg (Teufelskanzel, Hexenaltar): gestapelte, gerundete Granitplatten ----------
export function bauFelsburg(S, sam, f, hy, seed) {
	const r = zufall(seed), y0 = hy(f.x, f.z) - 0.4, k = f.groesse, platten = 6 + (r() * 3 | 0);
	let y = y0, w = 6.4 * k, d = 4.4 * k;
	const gruppe = new THREE.Group(); const mat = S.fels;
	for (let i = 0; i < platten; i++) {
		const h = (0.55 + r() * 0.55) * k, g = new THREE.BoxGeometry(w, h, d, 3, 1, 3), p = g.attributes.position, nrm = zufall(seed + i * 31);
		for (let j = 0; j < p.count; j++) { const x = p.getX(j), yy = p.getY(j), z = p.getZ(j), edge = Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (d / 2)); const s = 1 - Math.max(0, edge - 0.65) * 0.28 * (0.5 + nrm()); p.setXYZ(j, x * s + (nrm() - 0.5) * 0.22, yy + (nrm() - 0.5) * 0.12 * h, z * s + (nrm() - 0.5) * 0.22); }
		g.computeVertexNormals(); const uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * w / 2, uv.getY(j) * d / 2);
		sam.geo('fels', g, sam.mx(f.x + (r() - 0.5) * 0.9 * k, y + h / 2, f.z + (r() - 0.5) * 0.9 * k, r() * 0.5 - 0.25 + (i % 2) * 0.3, (r() - 0.5) * 0.07, (r() - 0.5) * 0.09), 0xffffff);
		y += h * 0.92; w *= 0.86 + r() * 0.07; d *= 0.84 + r() * 0.08;
		// Vorgelagerte Blöcke
		if (i === 0) for (let n = 0; n < 7; n++) { const a = r() * Math.PI * 2, rr = (3.8 + r() * 3.2) * k, bh = (0.4 + r() * 0.7) * k, bg = new THREE.BoxGeometry((1.1 + r() * 2) * k, bh, (0.9 + r() * 1.6) * k, 2, 1, 2); sam.geo('fels', bg, sam.mx(f.x + Math.cos(a) * rr, hy(f.x + Math.cos(a) * rr, f.z + Math.sin(a) * rr) + bh * 0.3, f.z + Math.sin(a) * rr, r() * 3, (r() - 0.5) * 0.2, (r() - 0.5) * 0.25), 0xffffff); }
	}
}

// ---------- Gipfelstein und Brockenuhr ----------
const STAEDTE = [['Hamburg', 53.5511, 9.9937], ['Berlin', 52.52, 13.405], ['Hannover', 52.3759, 9.732], ['Leipzig', 51.3397, 12.3731], ['Kassel', 51.3127, 9.4797], ['Göttingen', 51.5413, 9.9158], ['Magdeburg', 52.1205, 11.6276],
	['Halle', 51.4828, 11.9697], ['Braunschweig', 52.2689, 10.5268], ['Erfurt', 50.9848, 11.0299], ['Bremen', 53.0793, 8.8017], ['Dresden', 51.0504, 13.7373], ['Frankfurt', 50.1109, 8.6821], ['Köln', 50.9375, 6.9603],
	['Nordhausen', 51.5028, 10.7919], ['Halberstadt', 51.8958, 11.0462], ['Quedlinburg', 51.7892, 11.1478], ['Goslar', 51.9061, 10.4295], ['Wernigerode', 51.8346, 10.7864], ['Torfhaus', 51.7983, 10.5372],
	['Wolfsburg', 52.4227, 10.7865], ['Kyffhäuser', 51.4125, 11.1], ['Hildesheim', 52.1508, 9.9511], ['Paderborn', 51.7189, 8.7575], ['Jena', 50.9272, 11.5892], ['Rostock', 54.0924, 12.0991], ['Wittenberg', 51.8667, 12.65], ['Zwickau', 50.7189, 12.4939]];
const BR = [51.80053, 10.61847];
function peilung(lat, lon) { const f1 = BR[0] * Math.PI / 180, f2 = lat * Math.PI / 180, dl = (lon - BR[1]) * Math.PI / 180; const y = Math.sin(dl) * Math.cos(f2), x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl); return Math.atan2(y, x); } // 0 = Nord, im Uhrzeigersinn
function entfernung(lat, lon) { const f1 = BR[0] * Math.PI / 180, f2 = lat * Math.PI / 180, dl = (lon - BR[1]) * Math.PI / 180, dp = f2 - f1, a = Math.sin(dp / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) ** 2; return 12742 * Math.asin(Math.sqrt(a)); }

export function bauGipfel(S, sam, d, hy, tafeln) {
	const g = d.gipfel, cx = g.x, cz = g.z, r = zufall(77);
	// Gipfelstein: eine Gruppe aus drei großen Granitblöcken, höchster Punkt ca. 1142 m
	const yG = hy(cx, cz);
	const block = (dx, dz, w, h, t, ry, st = 0) => { const gg = new THREE.BoxGeometry(w, h, t, 4, 3, 4), p = gg.attributes.position, nr = zufall(Math.floor(dx * 99 + dz * 7 + 50)); for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j), e = Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (t / 2), Math.abs(y) / (h / 2)); const k = 1 - Math.max(0, e - 0.7) * 0.5; p.setXYZ(j, x * k + (nr() - 0.5) * 0.18, y * k + (nr() - 0.5) * 0.1, z * k + (nr() - 0.5) * 0.18); } gg.computeVertexNormals(); const uv = gg.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * w * 0.6, uv.getY(j) * h * 0.6); sam.geo('fels', gg, sam.mx(cx + dx, yG + h / 2 - 0.25 + st, cz + dz, ry, (nr() - 0.5) * 0.1, (nr() - 0.5) * 0.12), 0xffffff); };
	block(0, 0, 2.9, 2.1, 2.1, 0.5); block(1.6, 0.9, 2.0, 1.5, 1.7, -0.4); block(-1.1, 1.3, 1.6, 1.0, 1.3, 1.1); block(0.3, -0.6, 1.5, 0.9, 1.3, 0.2, 1.7);
	// Tafel am Stein (Blick nach Süden/Osten): dunkles Metall mit hellen Buchstaben
	tafeln.push({ x: cx + 0.2, y: yG + 1.2, z: cz + 1.14, ry: 0, w: 1.0, h: 0.62, tex: schildTextur([['BROCKEN', 92], ['1142 m', 92]], { grund: '#54595a', schrift: '#d4d6d0', rand: '#2e3233', serif: true, breite: 512, hoehe: 320 }) });
	// Brockenuhr: Sandkreis ⌀ 40 m (nur Boden-Textur der Welt trägt den Sand; hier die Markierungen im Kreis)
	const mid = d.flaechen.brockenuhr; let m0 = [cx, cz], R = 20;
	if (mid) { let sx = 0, sz = 0, n = mid.length / 2; for (let i = 0; i < mid.length; i += 2) { sx += mid[i]; sz += mid[i + 1]; } m0 = [sx / n, sz / n]; R = 0; for (let i = 0; i < mid.length; i += 2) R += Math.hypot(mid[i] - m0[0], mid[i + 1] - m0[1]); R /= n; }
	// 28 Richtungsmarken: runde Messingplatte auf kleinem Granitstumpf am Rand + Plakette mit Ort und Entfernung
	const marken = STAEDTE.map(([n, la, lo]) => ({ n, az: peilung(la, lo), km: entfernung(la, lo) })).sort((a, b) => a.az - b.az);
	for (let i = 0; i < 48; i++) {
		const az = i / 48 * Math.PI * 2, x = m0[0] + Math.sin(az) * (R - 0.8), z = m0[1] - Math.cos(az) * (R - 0.8), y = hy(x, z);
		sam.box('fels', x, y + 0.04, z, 0.34, 0.1, 0.34, az, 0xcfcfc8); sam.rohr('messing', x, y + 0.1, z, 0.09, 0.09, 0.03, 'y', 10);
	}
	marken.forEach((o, i) => {
		const x = m0[0] + Math.sin(o.az) * (R - 1.7), z = m0[1] - Math.cos(o.az) * (R - 1.7), y = hy(x, z);
		sam.box('fels', x, y + 0.2, z, 0.5, 0.4, 0.4, -o.az, 0xcfcfc8);
		tafeln.push({ x: x + Math.sin(o.az) * -0.0, y: y + 0.43, z, ry: -o.az, flach: true, w: 0.42, h: 0.2, tex: schildTextur([[o.n, 62], [Math.round(o.km) + ' km', 56]], { grund: '#47504f', schrift: '#d9d7cc', rand: '#d9d7cc', breite: 256, hoehe: 128 }) });
	});
}

// ---------- Zäune, Mauern, Pfosten ----------
export function bauZaeune(sam, d, hy) {
	const pf = flach => { const a = []; for (let i = 0; i < flach.length; i += 2) a.push([flach[i], flach[i + 1]]); return a; };
	const lauf = (P, schritt, f) => { let akk = 0, n = 0; f(P[0], 0, 0); for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); akk += l; if (akk >= schritt) { akk = 0; n++; f(P[i], i, n); } } f(P[P.length - 1], P.length - 1, -1); };
	for (const z of d.zaeune) {
		const P = pf(z.p); if (P.length < 2) continue;
		if (z.art === 'knee_rail') { // Rundweg: Holzpfosten 40 cm über Boden mit zwei Seilen (Foto „Brockenrundweg“)
			const hoch = 0.55, pts = []; lauf(P, 2.8, p => { const y = hy(p[0], p[1]); sam.kiste('holz', p[0], y - 0.15, p[1], 0.11, hoch + 0.15, 0.11, 0, 0xcdb590); pts.push([p[0], y, p[1]]); });
			for (const hh of [0.45, 0.26]) sam.band('schwarz', pts.map(p => [p[0], hy(p[0], p[2]) + hh, p[2]]), [[-0.012, -0.012], [0.012, -0.012], [0.012, 0.012], [-0.012, 0.012], [-0.012, -0.012]], 0xffffff);
		} else if (z.art === 'railing') { // Geländer: Metallpfosten, drei Querrohre
			const pts = []; lauf(P, 1.9, p => { const y = hy(p[0], p[1]); sam.kiste('stahl', p[0], y, p[1], 0.06, 1.05, 0.06); pts.push([p[0], y, p[1]]); });
			for (const hh of [1.02, 0.62, 0.25]) sam.band('stahl', pts.map(p => [p[0], hy(p[0], p[2]) + hh, p[2]]), [[-0.025, -0.025], [0.025, -0.025], [0.025, 0.025], [-0.025, 0.025], [-0.025, -0.025]], 0xffffff);
		} else { // Maschendraht/Zaun: dünne Pfosten, Drahtband
			const pts = []; lauf(P, 3.0, p => { const y = hy(p[0], p[1]); sam.kiste('stahl', p[0], y, p[1], 0.07, 1.4, 0.07); pts.push([p[0], y, p[1]]); });
			for (const hh of [1.15, 0.7, 0.28]) sam.band('stahl', pts.map(p => [p[0], hy(p[0], p[2]) + hh, p[2]]), [[-0.008, -0.008], [0.008, -0.008], [0.008, 0.008], [-0.008, 0.008], [-0.008, -0.008]], 0xb0b4b0);
		}
	}
	for (const m of d.mauern) { // niedrige Granitmauer
		const P = pf(m.p); if (P.length < 2) continue;
		const pts = P.map(p => [p[0], hy(p[0], p[1]), p[1]]);
		sam.band('granit', pts, [[-0.45, -0.4], [-0.4, 0.95], [0.4, 0.95], [0.45, -0.4]], 0xffffff, false, 3);
	}
}

// ---------- Bank, Tisch, Wegweiser ----------
export function bank(sam, x, y, z, ry) { // Holzbank mit zwei Granitfüßen
	sam.box('holz', x, y + 0.45, z, 1.7, 0.06, 0.4, ry, 0xdac4a0); sam.box('holz', x - Math.sin(ry) * 0.18, y + 0.78, z - Math.cos(ry) * 0.18, 1.7, 0.4, 0.05, ry, 0xdac4a0);
	const c = Math.cos(ry), s = Math.sin(ry);
	for (const u of [-0.7, 0.7]) sam.box('fels', x + c * u, y + 0.22, z - s * u, 0.16, 0.44, 0.36, ry, 0xc8c8c0);
}
export function biertisch(sam, x, y, z, ry) { // Garnitur: Tisch und zwei Bänke
	const c = Math.cos(ry), s = Math.sin(ry);
	sam.box('holz', x, y + 0.74, z, 2.2, 0.05, 0.7, ry, 0xe0c696);
	for (const v of [-0.62, 0.62]) sam.box('holz', x - s * v, y + 0.45, z - c * v, 2.2, 0.05, 0.26, ry, 0xe0c696);
	for (const u of [-0.8, 0.8]) { sam.box('stahl', x + c * u, y + 0.4, z - s * u, 0.05, 0.8, 1.2, ry, 0xc8c8c8); }
}
export function wegweiser(sam, tafeln, x, y, z, ry, texte) { // brauner Holzpfosten mit gelben Armen (Harzer Wegweiser)
	sam.kiste('holz', x, y - 0.1, z, 0.12, 2.6, 0.12, ry, 0x6b4a2c);
	texte.forEach((t, i) => { const yy = y + 2.1 - i * 0.34; tafeln.push({ x: x + Math.sin(ry) * 0.075, y: yy, z: z + Math.cos(ry) * 0.075, ry, w: 0.9, h: 0.28, tex: schildTextur([[t, 54]], { grund: '#e3b92b', schrift: '#2a2118', rand: '#2a2118', breite: 256, hoehe: 80 }) }); });
}
// Tafeln → ein Gitter je Tafel (Texturen verschieden), nur wenige
export function tafelGruppe(tafeln) {
	const G = new THREE.Group(); G.name = 'brocken-tafeln';
	// flache Plaketten (Brockenuhr) in einen Atlas: ein Gitter, eine Textur
	const flach = tafeln.filter(t => t.flach);
	if (flach.length) {
		const sp = 4, ze = Math.ceil(flach.length / sp), cw = 256, ch = 128, k = document.createElement('canvas'); k.width = cw * sp; k.height = ch * ze; const x = k.getContext('2d');
		flach.forEach((t, i) => x.drawImage(t.tex.image, (i % sp) * cw, Math.floor(i / sp) * ch, cw, ch));
		const tx = new THREE.CanvasTexture(k); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
		const P = [], U = [], I = [];
		flach.forEach((t, i) => {
			const c = Math.cos(t.ry), s = Math.sin(t.ry), u0 = (i % sp) / sp, v0 = 1 - (Math.floor(i / sp) + 1) / ze, du = 1 / sp, dv = 1 / ze, b = P.length / 3;
			for (const [a, bb, uu, vv] of [[-1, 1, 0, 1], [1, 1, 1, 1], [1, -1, 1, 0], [-1, -1, 0, 0]]) { const lx = a * t.w / 2, lz = bb * t.h / 2; P.push(t.x + c * lx + s * lz, t.y, t.z - s * lx + c * lz); U.push(u0 + uu * du, v0 + vv * dv); }
			I.push(b, b + 2, b + 1, b, b + 3, b + 2);
		});
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
		const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide })); m.receiveShadow = true; G.add(m);
	}
	for (const t of tafeln) {
		if (t.flach) continue;
		const m = new THREE.Mesh(new THREE.PlaneGeometry(t.w, t.h), new THREE.MeshStandardMaterial({ map: t.tex, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide }));
		m.position.set(t.x, t.y, t.z); m.rotation.set(t.flach ? -Math.PI / 2 : 0, t.ry, 0, 'YXZ');
		m.castShadow = false; m.receiveShadow = true; G.add(m);
	}
	return G;
}
