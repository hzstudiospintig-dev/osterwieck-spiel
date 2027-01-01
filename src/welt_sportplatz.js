// Sportplätze (17.12.2026, Auftrag 19, Wunsch: „keine Büsche oder Pflanzen drauf, nur schöner Fußballrasen und weiße Linien, im Dunkeln immer
// Flutlicht, Tore realistisch mit Netz“). Liste aus daten/details/index.json („plaetze“, werkzeug/sportplaetze_index.py).
//   · Alle Plätze (auch Tennis, Basketball): Sperr-Rechteck in talwiese/sperre.js → dort wachsen keine Bäume, Büsche, Blumen, kein hohes Gras.
//   · Fußballplätze (soccer, multi): Rasen in der Farbe des Luftbilds (25.12.2026, Wunsch: nicht erhöht, nicht künstlich; Büsche, Schatten und alte Linien sind
//     herausgerechnet: werkzeug/sportplaetze_rasen.py → daten/details/rasen_<nr>.jpg), flach auf dem Gelände (werkzeug/sportplaetze_eben.py), rund um die Kamera
//     echte kurze Halme (Rasenhalme); Linien nach Platzgröße (Mittelkreis, Straf- und Torräume, Elfmeterpunkte,
//     Eckbögen), zwei Tore mit Pfosten, Latte, Netzbügeln und Netz, Flutlichtmasten (4 bzw. 6), nachts an.
// Handy-Leistung: je Platz drei Gitter (Rasen/Linien/Tore/Masten mit Vertexfarben, Netz, Strahler) und ein Punkte-Objekt (Lichtschein),
// keine echten Lichter: nachts leuchtet der Rasen selbst (Lichtfläche im Shader), Strahler und Schein glühen. Etwa 2 000 Dreiecke je Platz,
// gebaut nur im Umkreis von 700 m. Die alten Tore und Flutlichtmasten aus welt_details.js fallen auf Fußballplätzen weg.
import * as THREE from 'three';
import { Sammler, kasten, walze } from './welt_details.js';
import { fuegeRechteckHinzu } from './talwiese/sperre.js';
import { SHADER_KOPF, SHADER_KORN, natur } from './boden_detail.js';

const GRAD = Math.PI / 180, TAU = Math.PI * 2;
const FUSSBALL = new Set(['soccer', 'multi']);
const nr = (i, j) => (i + 512) * 1024 + (j + 512); // wie welt_amt.js
const SICHT = { minimal: 320, niedrig: 480, mittel: 720, hoch: 1150, ultra: 2000 };
const LINIE = '#f1f3ec', WEISS = '#f3f3ef', GRAU = '#a9adb0', MAST = '#9a9fa3', KOPF = '#3e4246';
export const L0 = 0.02; // Rasen über dem Gelände (nur so viel, dass nichts flimmert)
const L1 = 0.045, LB = 0.12, RAND = 4; // Höhe der Linien, Linienbreite, Rasen rund ums Spielfeld (läuft weich ins Gelände aus)
// Halme: Umkreis (m), höchste Zahl je Stufe
const HALME = { mittel: [7, 3500], hoch: [10, 9000], ultra: [14, 16000] };

// Maße eines Fußballfelds aus dem Platz-Eintrag p = [Art, x, z, Länge, Breite, Drehung]: Spielfeld höchstens 105 × 68 m, kleiner Platz → kleinere
// Markierungen (s) und Tore. P(u, v) = Weltpunkt (u längs, v quer), lokal(x, z) = [u, v].
export function feldMasse(p) {
	const [k, x, z, l, b, dr] = p, a = dr * GRAD, ex = Math.cos(a), ez = -Math.sin(a), qx = Math.sin(a), qz = Math.cos(a);
	const FL = Math.min(105, l - 4);
	let FW = Math.min(68, b - 4); if (FW > FL * 0.72) FW = FL * 0.68;
	const s = Math.min(1, FL / 100, FW / 62), tw = FL >= 80 ? 7.32 : FL >= 45 ? 5 : 3, th = tw >= 7 ? 2.44 : tw >= 5 ? 2 : 1.6;
	return {
		k, x, z, l, b, dr, ex, ez, qx, qz, FL, FW, s, tw, th, tt: tw >= 7 ? 2 : 1.4,
		P: (u, v) => [x + ex * u + qx * v, z + ez * u + qz * v],
		lokal: (wx, wz) => { const dx = wx - x, dz = wz - z; return [dx * ex + dz * ez, dx * qx + dz * qz]; },
	};
}

// ---------- Stoffe (einmal für alle Plätze) ----------
let ST = null;
function bild(b, h, male) { const c = document.createElement('canvas'); c.width = b; c.height = h; male(c.getContext('2d'), b, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function stoffe() {
	if (ST) return ST;
	const licht = { value: 0 };
	// Rasen, Linien, Tore, Masten: Vertexfarben; nachts leuchtet alles in der eigenen Farbe (= vom Flutlicht angestrahlt)
	const boden = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
	boden.onBeforeCompile = sh => {
		sh.uniforms.uLicht = licht;
		sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLicht;')
			.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vColor.rgb * uLicht;');
	};
	boden.customProgramCacheKey = () => 'sportplatz-boden';
	// Netz: Maschen 12 cm, durchscheinend; weit weg verschwimmt es (Mipmaps), wie in echt
	const netzBild = bild(32, 32, (x, b, h) => { x.clearRect(0, 0, b, h); x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, b - 3, h - 3); });
	netzBild.wrapS = netzBild.wrapT = THREE.RepeatWrapping; netzBild.anisotropy = 4;
	const netz = new THREE.MeshLambertMaterial({ map: netzBild, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide, depthWrite: false, color: 0xf0f0ec, emissive: 0x000000 });
	const lampe = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
	const scheinBild = bild(64, 64, (x, b) => { const g = x.createRadialGradient(b / 2, b / 2, 0, b / 2, b / 2, b / 2); g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(0.25, 'rgba(255,240,210,0.55)'); g.addColorStop(1, 'rgba(255,230,190,0)'); x.fillStyle = g; x.fillRect(0, 0, b, b); });
	const schein = new THREE.PointsMaterial({ map: scheinBild, size: 9, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff4dc, toneMapped: false, opacity: 0 });
	for (const m of [boden, netz, lampe, schein]) m.userData.geteilt = true;
	return (ST = { licht, boden, netz, lampe, schein });
}

// Rasen: genau die Körnung und Farbbehandlung des Geländes rundum (boden_detail.js, Material „Gras“), dazu ein Hauch Mähstreifen und ein weicher Rand
let grasMaske = null;
function rasenStoff(w, bild, breit, tief) {
	if (!grasMaske) { grasMaske = new THREE.DataTexture(new Uint8Array([0, 255, 0, 0]), 1, 1); grasMaske.needsUpdate = true; grasMaske.userData.geteilt = true; }
	const st = stoffe(), U = w.U, mat = new THREE.MeshStandardMaterial({ map: bild, color: bild ? 0xffffff : 0x55703f, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 });
	mat.onBeforeCompile = sh => {
		Object.assign(sh.uniforms, { uLicht: st.licht, uMass: { value: new THREE.Vector2(breit, tief) }, uDetail: U.detail, uKorn: U.korn, uDet: U.det, uWinter: U.winter, uRausch: U.rausch, uMaske: { value: grasMaske }, uRicht: { value: U.leerR.value }, uOrt: { value: new THREE.Vector2() }, uFeldV: { value: new THREE.Vector2() }, uHatRicht: { value: 0 } });
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWelt;\nvarying vec2 vFeld;').replace('#include <project_vertex>', '#include <project_vertex>\nvWelt = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvFeld = uv;');
		sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLicht;\nuniform vec2 uMass;\nvarying vec2 vFeld;\n' + SHADER_KOPF)
			.replace('#include <map_fragment>', SHADER_KORN + `
	{
		vec2 fm = vFeld * uMass, ab = min(fm, uMass - fm);                       // Meter vom Rand
		float streif = smoothstep(-0.12, 0.12, sin(fm.x * 3.14159 / 5.5));       // Mähbahnen 5,5 m, kaum sichtbar
		diffuseColor.rgb *= 0.975 + 0.05 * streif;
		diffuseColor.a *= smoothstep(0.0, 3.0, min(ab.x, ab.y));
	}`)
			.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * uLicht;');
	};
	mat.customProgramCacheKey = () => 'sportplatz-rasen' + (bild ? 1 : 0);
	return mat;
}

// Kurze Rasenhalme rund um die Kamera, solange sie auf oder neben einem Fußballplatz ist: ein InstancedMesh für alle Plätze
const streu = (a, b, k) => { const s = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
class Rasenhalme {
	constructor(w) {
		this.w = w; this.ort = new THREE.Vector3(1e9, 0, 0); this.netz = null;
	}
	baue() {
		const p = [], n = [], c = [], zahl = 14; // ein Büschel: vierzehn schmale Halme auf 24 cm, unten dunkler
		for (let k = 0; k < zahl; k++) {
			const w = streu(k, 3, 1) * TAU, r = Math.sqrt(streu(k, 5, 2)) * 0.17, x = Math.cos(w) * r, z = Math.sin(w) * r, d = streu(k, 7, 3) * TAU, b = 0.006 + streu(k, 9, 4) * 0.004, h = 0.7 + streu(k, 11, 5) * 0.6, nx = (streu(k, 13, 6) - 0.5) * 0.045, nz = (streu(k, 15, 7) - 0.5) * 0.045;
			p.push(x - Math.cos(d) * b, 0, z - Math.sin(d) * b, x + Math.cos(d) * b, 0, z + Math.sin(d) * b, x + nx, h, z + nz); for (let e = 0; e < 3; e++) n.push(0, 1, 0); c.push(0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 1.32, 1.36, 1.2);
		}
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
		const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), st = stoffe(); m.userData.geteilt = true;
		m.onBeforeCompile = sh => {
			sh.uniforms.uLicht = st.licht;
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLicht;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize(vNormal);') // beide Seiten gleich hell
				.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * uLicht;');
		};
		m.customProgramCacheKey = () => 'sportplatz-halme';
		this.netz = new THREE.InstancedMesh(g, m, HALME.ultra[1]); this.netz.frustumCulled = false; this.netz.receiveShadow = true; this.netz.count = 0; this.netz.name = 'rasenhalme'; this.w.scene.add(this.netz);
	}
	update(kam, plaetze) {
		const Q = HALME[this.w.letzteStufe?.name]; let e = null;
		if (Q) for (const q of plaetze) if (q.F && q.g && q.farbe) { const [u, v] = q.F.lokal(kam.x, kam.z); if (Math.abs(u) < q.F.FL / 2 + RAND + Q[0] && Math.abs(v) < q.F.FW / 2 + RAND + Q[0]) { e = q; break; } }
		if (!e || kam.y - this.w.hoehe(kam.x, kam.z) > 9) { if (this.netz) { this.netz.count = 0; this.netz.visible = false; } this.ort.x = 1e9; return; }
		const [R, max] = Q; if (Math.hypot(kam.x - this.ort.x, kam.z - this.ort.z) < R * 0.13) return;
		if (!this.netz) this.baue();
		this.ort.copy(kam); const F = e.F, z = Math.sqrt(Math.PI * R * R / max), m = new THREE.Matrix4(), q = new THREE.Quaternion(), o = new THREE.Vector3(), g = new THREE.Vector3(), hoch = new THREE.Vector3(0, 1, 0), f = new THREE.Color(); let n = 0;
		for (let a = Math.floor((kam.x - R) / z); a <= (kam.x + R) / z && n < max; a++) for (let b = Math.floor((kam.z - R) / z); b <= (kam.z + R) / z && n < max; b++) {
			const x = (a + streu(a, b, 1)) * z, zz = (b + streu(a, b, 2)) * z, d = Math.hypot(x - kam.x, zz - kam.z) / R; if (d >= 1) continue;
			const [u, v] = F.lokal(x, zz), ab = Math.min(F.FL / 2 + RAND - Math.abs(u), F.FW / 2 + RAND - Math.abs(v)); if (ab < 0.8) continue;
			const c = e.farbe(u, v); if (!c) continue;
			const klein = Math.min(1, (1 - d) * 3) * Math.min(1, ab / 3), hell = 1.3 + streu(a, b, 5) * 0.35;
			m.compose(o.set(x, this.w.hoehe(x, zz) + 0.012, zz), q.setFromAxisAngle(hoch, streu(a, b, 3) * TAU), g.set(1 + z, (0.045 + streu(a, b, 4) * 0.022) * klein, 1 + z)); this.netz.setMatrixAt(n, m);
			this.netz.setColorAt(n, f.setRGB(c[0] * hell, c[1] * hell, c[2] * hell, THREE.SRGBColorSpace)); n++;
		}
		this.netz.count = n; this.netz.visible = n > 0; this.netz.instanceMatrix.needsUpdate = true; if (this.netz.instanceColor) this.netz.instanceColor.needsUpdate = true;
	}
}

// Rasenbild laden: Textur für die Fläche und Farbabfrage farbe(u, v) für die Halme (null = kein Grün: Kunststoffplatz)
async function ladeRasen(nr, F) {
	const t = await new THREE.TextureLoader().loadAsync(`daten/details/rasen_${nr}.jpg`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	const c = document.createElement('canvas'), b = c.width = 96, h = c.height = 64, x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(t.image, 0, 0, b, h); const d = x.getImageData(0, 0, b, h).data;
	const k = (h / 2 * b + b / 2) * 4, gruen = d[k + 1] > d[k] * 0.94 && d[k + 1] > d[k + 2] * 0.94, bu = F.FL + 2 * RAND, bv = F.FW + 2 * RAND;
	return { t, farbe: gruen ? (u, v) => { const i = Math.floor((u / bu + 0.5) * b), j = Math.floor((v / bv + 0.5) * h); if (i < 0 || j < 0 || i >= b || j >= h) return null; const o = (j * b + i) * 4; return natur(d[o] / 255, d[o + 1] / 255, d[o + 2] / 255); } : null };
}

// Netzflächen mit Texturkoordinaten in Metern (eine Masche = 12 cm)
class Netz {
	constructor() { this.p = []; this.uv = []; this.idx = []; }
	ecke(p, u, v) { this.p.push(p[0], p[1], p[2]); this.uv.push(u / 0.12, v / 0.12); return this.p.length / 3 - 1; }
	drei(a, b, c, ua, ub, uc) { this.idx.push(this.ecke(a, ...ua), this.ecke(b, ...ub), this.ecke(c, ...uc)); }
	vier(a, b, c, d, ua, ub, uc, ud) { this.drei(a, b, c, ua, ub, uc); this.drei(a, c, d, ua, uc, ud); }
	gitter(stoff) {
		if (!this.idx.length) return null;
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
		g.setIndex(this.idx); g.computeVertexNormals(); g.computeBoundingSphere();
		const m = new THREE.Mesh(g, stoff); m.renderOrder = 2; return m;
	}
}

// Stange zwischen zwei Punkten (vierkantig, Dicke d)
function stange(S, a, b, d, farbe) {
	const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), hilf = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
	const p1 = new THREE.Vector3().crossVectors(dir, hilf).normalize().multiplyScalar(d / 2), p2 = new THREE.Vector3().crossVectors(dir, p1).normalize().multiplyScalar(d / 2);
	const ecke = (q, s1, s2) => [q[0] + p1.x * s1 + p2.x * s2, q[1] + p1.y * s1 + p2.y * s2, q[2] + p1.z * s1 + p2.z * s2];
	const ring = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
	for (let k = 0; k < 4; k++) {
		const [s1, s2] = ring[k], [t1, t2] = ring[(k + 1) % 4];
		S.viereck(ecke(a, s1, s2), ecke(b, s1, s2), ecke(b, t1, t2), ecke(a, t1, t2), farbe, [p1.x * (s1 + t1) + p2.x * (s2 + t2), p1.y * (s1 + t1) + p2.y * (s2 + t2), p1.z * (s1 + t1) + p2.z * (s2 + t2)]);
	}
}

// ---------- Bau eines Fußballplatzes ----------
function baueFeld(w, F, bild) {
	const S = new Sammler(), N = new Netz(), L = new Sammler(), schein = [];
	const H = (u, v, lift) => { const [x, z] = F.P(u, v); return [x, w.hoehe(x, z) + lift, z]; };
	const A = F.FL / 2, B = F.FW / 2, s = F.s;
	// Rasen: eine Fläche im Spielfeld + RAND, folgt dem Gelände im 2,5-m-Raster; Farbe aus dem Rasenbild
	const hl = A + RAND, hb = B + RAND, nu = Math.ceil(2 * hl / 2.5), nv = Math.ceil(2 * hb / 2.5), rp = [], ruv = [], ri = [];
	for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const fu = i / nu, fv = j / nv; rp.push(...H(-hl + fu * 2 * hl, -hb + fv * 2 * hb, L0)); ruv.push(fu, 1 - fv); }
	for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = j * (nu + 1) + i; ri.push(o, o + nu + 1, o + 1, o + 1, o + nu + 1, o + nu + 2); }
	const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(ruv, 2)); rg.setIndex(ri); rg.computeVertexNormals(); rg.computeBoundingSphere();
	// Linien
	const strich = (u0, v0, u1, v1) => {
		const lg = Math.hypot(u1 - u0, v1 - v0) || 1, n = Math.max(1, Math.ceil(lg / 3)), nu = -(v1 - v0) / lg * LB / 2, nw = (u1 - u0) / lg * LB / 2;
		for (let i = 0; i < n; i++) {
			const a = i / n, b = (i + 1) / n, ua = u0 + (u1 - u0) * a, va = v0 + (v1 - v0) * a, ub = u0 + (u1 - u0) * b, vb = v0 + (v1 - v0) * b;
			S.viereck(H(ua + nu, va + nw, L1), H(ub + nu, vb + nw, L1), H(ub - nu, vb - nw, L1), H(ua - nu, va - nw, L1), LINIE, [0, 1, 0]);
		}
	};
	const bogen = (cu, cv, r, w0, w1) => { const n = Math.max(3, Math.ceil(Math.abs(w1 - w0) * r / 1.3)); for (let i = 0; i < n; i++) { const a = w0 + (w1 - w0) * i / n, b = w0 + (w1 - w0) * (i + 1) / n; strich(cu + Math.cos(a) * r, cv + Math.sin(a) * r, cu + Math.cos(b) * r, cv + Math.sin(b) * r); } };
	const punkt = (u, v, r) => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b = (i + 1) / 8 * TAU; S.dreieck(H(u, v, L1), H(u + Math.cos(a) * r, v + Math.sin(a) * r, L1), H(u + Math.cos(b) * r, v + Math.sin(b) * r, L1), LINIE, [0, 1, 0]); } };
	strich(-A, -B, A, -B); strich(A, -B, A, B); strich(A, B, -A, B); strich(-A, B, -A, -B);
	strich(0, -B, 0, B); bogen(0, 0, 9.15 * s, 0, TAU); punkt(0, 0, 0.16);
	const d1 = 16.5 * s, w1 = Math.min(20.16 * s, B - 1), d2 = 5.5 * s, w2 = Math.min(9.16 * s, B - 2), e11 = 11 * s, rk = 9.15 * s;
	for (const sg of [-1, 1]) {
		const g = sg * A;
		strich(g, -w1, g - sg * d1, -w1); strich(g - sg * d1, -w1, g - sg * d1, w1); strich(g - sg * d1, w1, g, w1);
		strich(g, -w2, g - sg * d2, -w2); strich(g - sg * d2, -w2, g - sg * d2, w2); strich(g - sg * d2, w2, g, w2);
		punkt(g - sg * e11, 0, 0.13);
		const th = Math.acos(Math.min(1, (d1 - e11) / rk)), mitte = sg > 0 ? Math.PI : 0; bogen(g - sg * e11, 0, rk, mitte - th, mitte + th);
		for (const sv of [-1, 1]) { const a0 = Math.atan2(0, -sg); let a1 = Math.atan2(-sv, 0); if (a1 - a0 > Math.PI) a1 -= TAU; if (a0 - a1 > Math.PI) a1 += TAU; bogen(g, sv * B, 1, a0, a1); }
		// Tor: Pfosten und Latte weiß, Netzbügel und Bodenrahmen grau, Netz durchscheinend
		const tw = F.tw / 2, hT = F.th, tt = F.tt, yb = Math.max(w.hoehe(...F.P(g, -tw)), w.hoehe(...F.P(g, tw)));
		const T = (du, v, y) => { const [x, z] = F.P(g + sg * du, v); return [x, yb + y, z]; };
		for (const v of [-tw, tw]) { const [x, z] = F.P(g, v); kasten(S, x, z, yb - 0.1, yb + hT, 0.12, 0.12, F.dr, WEISS, WEISS); }
		{ const [x, z] = F.P(g, 0); kasten(S, x, z, yb + hT - 0.06, yb + hT + 0.06, 0.12, F.tw + 0.12, F.dr, WEISS, WEISS); }
		const kurve = [[0, hT], [0.75, hT], [tt * 0.72, hT * 0.72], [tt * 0.95, hT * 0.32], [tt, 0]]; // Netzbügel: von der Latte nach hinten unten
		for (const v of [-tw, tw]) {
			for (let k = 0; k < kurve.length - 1; k++) stange(S, T(kurve[k][0], v, kurve[k][1]), T(kurve[k + 1][0], v, kurve[k + 1][1]), 0.05, GRAU);
			stange(S, T(0, v, 0.02), T(tt, v, 0.02), 0.05, GRAU);
			// Seitennetz: Fächer vom Pfostenfuß
			for (let k = 0; k < kurve.length - 1; k++) N.drei(T(0, v, 0), T(kurve[k][0], v, kurve[k][1]), T(kurve[k + 1][0], v, kurve[k + 1][1]), [0, 0], [kurve[k][0], kurve[k][1]], [kurve[k + 1][0], kurve[k + 1][1]]);
		}
		stange(S, T(tt, -tw, 0.02), T(tt, tw, 0.02), 0.05, GRAU); stange(S, T(0.75, -tw, hT), T(0.75, tw, hT), 0.04, GRAU);
		// Dach und Rückwand des Netzes, entlang der Bügel-Kurve
		let lauf = 0;
		for (let k = 0; k < kurve.length - 1; k++) {
			const a = kurve[k], b = kurve[k + 1], lg = Math.hypot(b[0] - a[0], b[1] - a[1]);
			N.vier(T(a[0], -tw, a[1]), T(a[0], tw, a[1]), T(b[0], tw, b[1]), T(b[0], -tw, b[1]), [0, lauf], [F.tw, lauf], [F.tw, lauf + lg], [0, lauf + lg]);
			lauf += lg;
		}
	}
	// Flutlicht: 4 Masten (ab 90 m Feldlänge 6), je ein Kopf mit sechs Strahlern, zur Feldmitte geneigt
	const mh = F.FL >= 80 ? 18 : 13, us = F.FL >= 90 ? [-0.36, 0, 0.36] : [-0.3, 0.3];
	for (const uf of us) for (const sv of [-1, 1]) {
		const u = uf * F.FL, v = sv * (B + 5.5), [x, z] = F.P(u, v), y = w.hoehe(x, z);
		walze(S, x, z, y - 0.5, y + mh, 0.3, 0.17, MAST, 8);
		const dx = -sv * F.qx, dz = -sv * F.qz; // zur Feldmitte (quer)
		const kx = x + dx * 0.45, kz = z + dz * 0.45, ky = y + mh;
		kasten(S, kx, kz, ky - 0.5, ky + 1.35, 2.7, 0.22, F.dr, KOPF, KOPF);
		const c30 = Math.cos(32 * GRAD), s30 = Math.sin(32 * GRAD), nrm = new THREE.Vector3(dx * c30, -s30, dz * c30), e3 = new THREE.Vector3(F.ex, 0, F.ez);
		const auf = new THREE.Vector3().crossVectors(nrm, e3).normalize(); if (auf.y < 0) auf.negate();
		for (const ry of [0.05, 0.85]) for (const ru of [-0.88, 0, 0.88]) {
			const m = new THREE.Vector3(kx + F.ex * ru + dx * 0.16, ky + ry, kz + F.ez * ru + dz * 0.16);
			const P = (a, b) => [m.x + e3.x * a + auf.x * b, m.y + e3.y * a + auf.y * b, m.z + e3.z * a + auf.z * b];
			L.viereck(P(-0.38, -0.3), P(0.38, -0.3), P(0.38, 0.3), P(-0.38, 0.3), '#ffffff', [nrm.x, nrm.y, nrm.z]);
		}
		schein.push(kx + dx * 0.6, ky + 0.45, kz + dz * 0.6);
	}
	const st = stoffe(), g = new THREE.Group(); g.name = 'sportplatz';
	{ const m = new THREE.Mesh(rg, rasenStoff(w, bild, 2 * hl, 2 * hb)); m.receiveShadow = true; m.renderOrder = 1; m.name = 'rasen'; g.add(m); }
	const m1 = S.gitter(st.boden); m1.castShadow = true; m1.receiveShadow = false; g.add(m1); // kein Schattenempfang: der Halm-Schatten des Geländes fiel sonst als dunkle Büschel auf den 7 cm höheren Rasen
	const m2 = N.gitter(st.netz); if (m2) g.add(m2);
	const m3 = L.gitter(st.lampe); m3.castShadow = false; m3.receiveShadow = false; g.add(m3);
	const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(schein, 3));
	const pkt = new THREE.Points(pg, st.schein); pkt.visible = false; pkt.name = 'schein'; g.add(pkt);
	g.userData.schein = pkt;
	return g;
}

export class Sportplaetze {
	// liste = index.plaetze ([[Art, x, z, l, b, dr], …])
	constructor(welt, liste) {
		this.w = welt; this.zeit = 0;
		this.halme = new Rasenhalme(welt);
		this.plaetze = (liste || []).map((p, nr) => ({ p, nr, F: FUSSBALL.has(p[0]) && p[3] >= 30 && p[4] >= 18 ? feldMasse(p) : null, g: null }));
		for (const { p } of this.plaetze) fuegeRechteckHinzu(p[1], p[2], p[3] + 3, p[4] + 3, p[5]); // keine Bäume, Büsche, Blumen auf dem Platz
	}
	// alle Fußballfelder (für das Minispiel)
	get felder() { return this.plaetze.filter(e => e.F).map(e => e.F); }
	// liegt (x, z) auf einem Fußballplatz (mit Rand)? – alte Tore und Masten aus welt_details.js fallen dort weg
	aufFussball(x, z, rand) {
		for (const e of this.plaetze) { if (!e.F) continue; const [u, v] = e.F.lokal(x, z); if (Math.abs(u) < e.p[3] / 2 + rand && Math.abs(v) < e.p[4] / 2 + rand) return true; }
		return false;
	}
	kachelnDa(F) {
		const w = this.w, K = w.K, a = F.FL / 2 + 8, b = F.FW / 2 + 8;
		for (const [u, v] of [[0, 0], [-a, -b], [a, -b], [a, b], [-a, b]]) {
			const [x, z] = F.P(u, v), i = Math.floor(x / K), j = Math.floor(z / K), t = w.kacheln.get(nr(i, j));
			if (t ? t.zustand !== 'da' : (w.gibtEs ? w.gibtEs(i, j) : true)) return false;
		}
		return true;
	}
	update(kam) {
		const S = stoffe(), an = this.w.tageszeit?.lampenAn ?? 0;
		S.licht.value = 0.85 * an; S.lampe.color.setScalar(an > 0.03 ? 0.9 + 2.6 * an : 0.72); S.netz.emissive.setScalar(0.42 * an); S.schein.opacity = an;
		for (const e of this.plaetze) if (e.g) e.g.userData.schein.visible = an > 0.03 && e.g.visible;
		this.halme.update(kam, this.plaetze);
		const jetzt = performance.now(); if (jetzt - this.zeit < 500) return; this.zeit = jetzt;
		const sicht = Math.min(this.w.weit || 1000, SICHT[this.w.letzteStufe?.name] || 720) + 80;
		for (const e of this.plaetze) {
			if (!e.F) continue;
			const d = Math.hypot(kam.x - e.F.x, kam.z - e.F.z);
			if (!e.g && d < 760 && e.rasen === undefined) { e.rasen = null; ladeRasen(e.nr, e.F).then(r => { e.rasen = r; e.farbe = r.farbe; }, () => { e.rasen = { t: null }; }); } // fehlt das Bild: schlichtes Grün
			if (!e.g && d < 700 && e.rasen && this.kachelnDa(e.F)) { try { e.g = baueFeld(this.w, e.F, e.rasen.t); this.w.scene.add(e.g); } catch (f) { console.warn('Sportplatz', f); e.F = null; continue; } }
			else if (e.g && d > 950) { this.w.scene.remove(e.g); e.g.traverse(o => { o.geometry?.dispose(); if (o.name === 'rasen') { o.material.dispose(); } }); e.g = null; }
			if (e.g) e.g.visible = d < sicht;
		}
	}
}
