// Joint bauen: Teile und Bewegung (02.01.2027, Wunsch: „die joint bau animation … verbessern“). Gesteuert von bauset.js.
// Alles liegt auf einer kleinen Unterlage auf dem Schoß. Der Ablauf ist eine einzige Zeitleiste über 18 s: Aus dem Fortschritt p (0…1) folgt jede Lage
// (Teile, Hände, Finger) ohne Gedächtnis – so sehen alle Mitspieler dasselbe, und zwischen den Schritten springt nichts.
// Spur = Liste von Stützpunkten; gehaltene Teile haben dieselben Zeiten und Wege wie die Hand, die sie hält. Dadurch bleiben sie in den Fingern.
// Maß: Meter, Mitte der Unterlage (Oberseite) = 0, +x = links der Figur, +z = nach vorn, +y = nach oben. Alles in echter Größe.
import * as THREE from 'three';
import * as M from './talwiese/modelle.js';

const V3 = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI;
const klemme = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), weich = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
const stufe = (a, b, t) => weich(klemme((t - a) / (b - a)));           // 0 vor a, 1 nach b, dazwischen weich
export const BAU_DAUER = 18, JOINT_GROSS = 1.25;                       // Joint: 9 cm Modell × 1,25 = gut 11 cm

// ---------- Griffe ----------
// h = vom Griff zum Handgelenk, d = Richtung zum Daumen (rechte Hand; links wird gespiegelt), g = Griffpunkt im Handraum, pose = Fingerhaltung (figur_leib.js)
const SPITZ = [0.054, -0.087, 0.022], UM = [0.045, -0.085, 0], OBEN = [0.052, -0.095, 0.02];
const GRIFFE = {
	schoss: { h: [-0.3, 0.35, -0.9], d: [0.75, 0.45, -0.1], g: SPITZ, pose: 'ruhe' },     // locker neben der Unterlage
	nimm: { h: [-0.34, 0.46, -0.82], d: [0.84, 0.05, -0.32], g: SPITZ, pose: 'pinz' },     // von oben etwas aufnehmen
	deckel: { h: [-0.42, 0.22, -0.88], d: [0.86, 0.12, -0.4], g: OBEN, pose: 'dose' },    // Deckel von oben
	dose: { h: [-0.62, 0.22, -0.72], d: [0.12, 1, 0.1], g: UM, pose: 'dose' },            // Unterteil seitlich umfassen
	halt: { h: [-0.6, 0.16, -0.78], d: [0.74, 0.38, -0.5], g: SPITZ, pose: 'pinz' },      // Tip, Paper, Joint an einem Ende: Daumen oben, Finger darunter
	lecken: { h: [-0.66, -0.46, -0.6], d: [0.62, 0.5, -0.6], g: SPITZ, pose: 'pinz' },     // beide Enden vor dem Mund, Unterarme kommen von unten
	feuer: { h: [-0.5, -0.12, -0.84], d: [0.1, 1, -0.05], g: [0.0225, -0.085, 0], pose: 'griff' }, // Feuerzeug in der Faust, Daumen oben
};
const mB = new THREE.Matrix4(), bX = new V3(), bY = new V3(), bZ = new V3();
for (const g of Object.values(GRIFFE)) g.q = [1, -1].map(s => { bY.set(-s * g.h[0], g.h[1], g.h[2]).normalize(); bZ.set(-s * g.d[0], g.d[1], g.d[2]).addScaledVector(bY, -bZ.dot(bY)).normalize(); bX.crossVectors(bY, bZ); return new Q().setFromRotationMatrix(mB.makeBasis(bX, bY, bZ)); }); // [links, rechts]

// ---------- Orte auf der Unterlage ----------
const BEUTEL = [-0.062, 0.013, 0.062], GRINDER = [0.03, 0, 0.012], DECKEL = [-0.1, 0, -0.005], ABLAGE = [0.095, 0, 0.0], HEFT = [0.01, 0.007, 0.073], FEUER = [0.1, 0.009, 0.07];
const UNTEN_H = 0.024, DECKEL_H = 0.016, R = 0.031, L2 = 0.046;         // L2: halber Griffabstand am Paper
const G = (o, y = 0, x = 0, z = 0) => [o[0] + x, o[1] + y, o[2] + z];
const MITTE = [0, 0.075, 0.0], ARBEIT = [0, 0.05, 0.005];               // vor dem Bauch in der Luft · dicht über der Unterlage

// Spuren: [Zeit, Ort, Griff]. Zwischen zwei Punkten weich, größere Wege im Bogen
const RECHTS = [
	[0, [-0.15, 0.03, -0.03], 'schoss'], [0.5, G(BEUTEL, 0.004), 'nimm'], [0.64, G(BEUTEL, 0.004), 'nimm'], [1.06, G(GRINDER, 0.062), 'nimm'], [1.24, G(GRINDER, 0.062), 'nimm'],
	[1.66, G(BEUTEL, 0.004, 0.012), 'nimm'], [1.8, G(BEUTEL, 0.004, 0.012), 'nimm'], [2.22, G(GRINDER, 0.062, 0.006), 'nimm'], [2.4, G(GRINDER, 0.062, 0.006), 'nimm'],
	[2.88, G(DECKEL, DECKEL_H), 'deckel'], [3.02, G(DECKEL, DECKEL_H), 'deckel'], [3.5, G(GRINDER, UNTEN_H + DECKEL_H), 'deckel'], [3.66, G(GRINDER, UNTEN_H + DECKEL_H), 'deckel'],
	[4.0, G(MITTE, UNTEN_H + DECKEL_H - 0.02), 'deckel'], [5.65, G(MITTE, UNTEN_H + DECKEL_H - 0.02), 'deckel'], [6.05, G(ABLAGE, UNTEN_H + DECKEL_H), 'deckel'], [6.16, G(ABLAGE, UNTEN_H + DECKEL_H), 'deckel'],
	[6.68, G(DECKEL, DECKEL_H), 'deckel'], [6.78, G(DECKEL, DECKEL_H), 'deckel'],
	[7.15, G(HEFT, 0.002, -0.012), 'nimm'], [7.25, G(HEFT, 0.002, -0.012), 'nimm'], [7.62, G(MITTE, 0, -0.01), 'halt'], [8.5, G(MITTE, 0, -0.01), 'halt'],
	[9.1, G(MITTE, -0.012, -0.03), 'halt'], [9.75, G(ARBEIT, 0, -L2), 'halt'], [15.55, G(ARBEIT, 0, -L2), 'halt'],
	[15.95, [-0.062, 0.3, 0.05], 'lecken'], [16.35, [-0.024, 0.3, 0.05], 'lecken'], [16.8, G(MITTE, 0.01, -L2), 'halt'], [17.25, G(MITTE, 0.02, -L2, 0.01), 'halt'],
	[17.5, [-0.055, 0.13, 0.03], 'halt'], [18, [-0.07, 0.17, 0.05], 'halt'],
];
const LINKS = [
	[0, [0.15, 0.03, -0.03], 'schoss'], [0.45, G(GRINDER, 0.013), 'dose'], [3.66, G(GRINDER, 0.013), 'dose'], [4.0, G(MITTE, -0.007), 'dose'], [5.65, G(MITTE, -0.007), 'dose'],
	[6.05, G(ABLAGE, 0.013), 'dose'], [6.3, G(ABLAGE, 0.013), 'dose'], [6.95, [0.07, 0.07, 0.0], 'halt'], [7.62, G(MITTE, 0, 0.012), 'halt'], [8.5, G(MITTE, 0, 0.012), 'halt'],
	[8.86, G(HEFT, 0.003, 0.02), 'nimm'], [8.98, G(HEFT, 0.003, 0.02), 'nimm'], [9.45, G(MITTE, 0.02, 0.06, 0.02), 'halt'], [9.75, G(ARBEIT, 0, L2), 'halt'], [10.5, G(ARBEIT, 0, L2), 'halt'],
	[10.95, G(ABLAGE, 0.013), 'dose'], [11.08, G(ABLAGE, 0.013), 'dose'], [11.55, [0.03, 0.142, 0.006], 'dose'], [12.2, [0.056, 0.14, 0.006], 'dose'], [12.85, [0.08, 0.138, 0.006], 'dose'], [13.4, G(ABLAGE, 0.013), 'dose'], [13.5, G(ABLAGE, 0.013), 'dose'],
	[13.9, G(ARBEIT, 0, L2), 'halt'], [15.55, G(ARBEIT, 0, L2), 'halt'], [15.95, [0.03, 0.3, 0.05], 'lecken'], [16.35, [0.068, 0.3, 0.05], 'lecken'], [16.8, G(MITTE, 0.01, L2), 'halt'], [16.95, G(MITTE, 0.01, L2), 'halt'],
	[17.25, G(FEUER, 0.01), 'feuer'], [17.32, G(FEUER, 0.01), 'feuer'], [17.52, [0.06, 0.077, 0.033], 'feuer'], [17.86, [0.041, 0.13, 0.064], 'feuer'], [18, [0.07, 0.11, 0.05], 'feuer'],
];
// Teile, die zeitweise mitgehen: gleiche Zeiten wie die haltende Hand
const ab = (spur, von, bis, versatz) => spur.filter(k => k[0] >= von - 1e-6 && k[0] <= bis + 1e-6).map(k => [k[0], G(k[1], ...versatz)]);
const SPUR = {
	deckel: [[0, DECKEL], ...ab(RECHTS, 3.02, 6.68, [-DECKEL_H])],
	unten: [[0, GRINDER], ...ab(LINKS, 3.66, 6.05, [-0.013]), ...ab(LINKS, 11.08, 13.4, [-0.013])],
	knospe1: ab(RECHTS, 0.64, 1.24, [-0.002]), knospe2: ab(RECHTS, 1.8, 2.4, [-0.002]),
};
const spurOrt = (spur, t, aus) => { // Ort auf einer Spur; gibt die Nummer des Abschnitts zurück
	let i = 0; while (i < spur.length - 1 && t >= spur[i + 1][0]) i++;
	const a = spur[i], b = spur[i + 1]; if (!b || t <= a[0]) { aus.set(...a[1]); return [i, 0]; }
	const u = weich((t - a[0]) / (b[0] - a[0])), weit = Math.hypot(b[1][0] - a[1][0], b[1][2] - a[1][2]), bogen = Math.min(0.045, weit * 0.3);
	aus.set(lerp(a[1][0], b[1][0], u), lerp(a[1][1], b[1][1], u) + bogen * 4 * u * (1 - u), lerp(a[1][2], b[1][2], u)); return [i, u];
};

// ---------- Teile ----------
const LAGER = {}, einmal = (n, f) => LAGER[n] || (LAGER[n] = f());
const stoff = (n, o) => einmal('s:' + n, () => new THREE.MeshStandardMaterial(o));
function zufall(s) { return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function beule(g, staerke, saat) { // Oberfläche unregelmäßig machen, gleiche Punkte gleich
	const p = g.attributes.position, r = zufall(saat), m = new Map();
	for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e4)).join(); if (!m.has(k)) m.set(k, 1 + (r() - 0.5) * staerke); const f = m.get(k); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); }
	g.computeVertexNormals(); return g;
}
const faerbeGras = (g, saat) => { const r = zufall(saat), n = g.attributes.position.count, f = new Float32Array(n * 3), c = new THREE.Color(); for (let i = 0; i < n; i += 3) { const o = r(); c.set(o < 0.12 ? 0xa8642c : o < 0.5 ? 0x5f7f33 : 0x7d9a45).multiplyScalar(0.8 + r() * 0.35); for (let k = 0; k < 3; k++) c.toArray(f, (i + k) * 3); } g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
const knospeForm = () => einmal('g:knospe', () => faerbeGras(beule(new THREE.IcosahedronGeometry(0.0085, 2).scale(1, 0.85, 1.25), 0.4, 5), 7));
const NX = 9, NS = 18; // Paper: Punkte längs, quer
function papierForm() {
	const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NX * NS * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(NX * NS * 3), 3).setUsage(THREE.DynamicDrawUsage));
	for (let i = 0; i < NX - 1; i++) for (let j = 0; j < NS - 1; j++) { const a = i * NS + j; idx.push(a, a + 1, a + NS, a + 1, a + NS + 1, a + NS); }
	g.setIndex(idx); return g;
}
// Paper formen: mulde 0 = flach … 1 = offene Rinne, rolle 0…1 = zur Tüte gedreht, dreh = Drehung um die eigene Achse. Länge und Halbmesser passen zum Joint-Modell
const PAPIER_LANG = 0.07 * JOINT_GROSS, BREIT = 0.056;
function formePapier(g, mulde, rolle, dreh) {
	const P = g.attributes.position.array, N = g.attributes.normal.array, kx = [], ky = [];
	for (let i = 0; i < NX; i++) {
		const l = i / (NX - 1), x = -PAPIER_LANG / 2 + l * PAPIER_LANG, rad = lerp(0.0039, 0.0068, l) * JOINT_GROSS, ds = BREIT / (NS - 1);
		const w = s => lerp(mulde * 1.25 * Math.tanh(s / 0.007), s / rad, rolle); // Richtung der Fläche quer zum Paper
		let y = 0, z = 0; kx.length = ky.length = 0; kx.push(0); ky.push(0);
		for (let j = 1; j < NS; j++) { const a = w(-BREIT / 2 + (j - 0.5) * ds); z += Math.cos(a) * ds; y += Math.sin(a) * ds; kx.push(z); ky.push(y); }
		// Boden der Rinne (Mitte) auf y = −rad, seitlich mittig; überlappende Lagen minimal versetzt
		const m = (NS - 1) / 2, mz = (kx[Math.floor(m)] + kx[Math.ceil(m)]) / 2, my = (ky[Math.floor(m)] + ky[Math.ceil(m)]) / 2, cd = Math.cos(dreh), sd = Math.sin(dreh);
		for (let j = 0; j < NS; j++) {
			const a = w(-BREIT / 2 + j * ds), lage = 1 + rolle * 0.035 * Math.abs(j - m) / m, zz = (kx[j] - mz) * lage, yy = (ky[j] - my) * lage - rad * lerp(0.4, 1, rolle), o = (i * NS + j) * 3;
			P[o] = x; P[o + 1] = yy * cd - zz * sd; P[o + 2] = yy * sd + zz * cd;
			const ny = Math.cos(a), nz = -Math.sin(a); N[o] = 0; N[o + 1] = ny * cd - nz * sd; N[o + 2] = ny * sd + nz * cd;
		}
	}
	g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
}
function unterlage() { // flaches Tablett mit Rand
	const b = 0.15, t = 0.098, e = 0.022, s = new THREE.Shape();
	const ecke = (f, b, t, e) => { f.moveTo(-b + e, -t); f.lineTo(b - e, -t); f.quadraticCurveTo(b, -t, b, -t + e); f.lineTo(b, t - e); f.quadraticCurveTo(b, t, b - e, t); f.lineTo(-b + e, t); f.quadraticCurveTo(-b, t, -b, t - e); f.lineTo(-b, -t + e); f.quadraticCurveTo(-b, -t, -b + e, -t); };
	ecke(s, b, t, e); const boden = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false, curveSegments: 5 }).rotateX(PI / 2);
	const loch = new THREE.Path(); ecke(loch, b - 0.006, t - 0.006, e - 0.005); const r = s.clone(); r.holes.push(loch);
	return [boden, new THREE.ExtrudeGeometry(r, { depth: 0.011, bevelEnabled: false, curveSegments: 5 }).rotateX(PI / 2).translate(0, 0.007, 0)];
}
function kissen(b, t, h) { // Tütchen: in der Mitte bauchig, am Rand flach
	const g = new THREE.PlaneGeometry(b, t, 8, 8).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / b * 2, v = p.getZ(i) / t * 2; p.setY(i, h * (1 - u * u) * (1 - v * v) + 0.0006); } g.computeVertexNormals(); return g;
}
const KRUEMEL = 26;
export function baueSatz() {
	const g = new THREE.Group(); g.name = 'bauset';
	const metall = stoff('grinder', { color: 0x4f8a64, metalness: 0.6, roughness: 0.34 }), dunkel = stoff('rille', { color: 0x2c4a36, metalness: 0.5, roughness: 0.5 }), gras = stoff('gras', { vertexColors: true, roughness: 1, flatShading: true });
	const papier = stoff('papier', { color: 0xf0ece1, roughness: 0.95, side: THREE.DoubleSide }), pappe = stoff('pappe', { color: 0xc9a877, roughness: 0.9 });
	const netz = (geo, m, eltern = g) => { const n = new THREE.Mesh(geo, m); n.castShadow = n.receiveShadow = true; eltern.add(n); return n; }, gruppe = () => { const n = new THREE.Group(); g.add(n); return n; };
	const [bodenG, randG] = einmal('g:unterlage', unterlage); netz(bodenG, stoff('tablett', { color: 0x23292d, roughness: 0.55, metalness: 0.2 })); netz(randG, stoff('tablettrand', { color: 0x8c6a3e, roughness: 0.6 }));
	// Tütchen mit Knospen
	const tuete = netz(einmal('g:tuete', () => kissen(0.062, 0.05, 0.016)), stoff('tuete', { color: 0xe9f2ea, roughness: 0.18, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })); tuete.position.set(BEUTEL[0], 0, BEUTEL[2]); tuete.renderOrder = 2;
	const verschluss = netz(einmal('g:verschluss', () => new THREE.BoxGeometry(0.062, 0.0016, 0.004)), stoff('verschluss', { color: 0x9fc7a8, roughness: 0.4 })); verschluss.position.set(BEUTEL[0], 0.0015, BEUTEL[2] - 0.024);
	const vorrat = [[-0.012, 0.005], [0.01, 0.008], [0, -0.006], [0.017, -0.004], [-0.018, -0.005]].map(([x, z], i) => { const n = netz(knospeForm(), gras); n.position.set(BEUTEL[0] + x, 0.007, BEUTEL[2] + z); n.rotation.set(i, i * 2, 0); n.scale.setScalar(0.85); return n; });
	// Grinder: Unterteil mit Mahlgut, Deckel mit geriffeltem Rand
	const unten = gruppe(), koerper = einmal('g:unten', () => new THREE.LatheGeometry([[0, 0.0005], [R - 0.002, 0.0005], [R, 0.0025], [R, 0.0085], [R - 0.0014, 0.0095], [R, 0.0105], [R, UNTEN_H - 0.001], [R - 0.001, UNTEN_H], [R - 0.0035, UNTEN_H], [R - 0.0035, 0.006], [0, 0.006]].map(q => new THREE.Vector2(...q)), 32));
	netz(koerper, metall, unten); const fuellung = netz(einmal('g:fuellung', () => faerbeGras(beule(new THREE.SphereGeometry(R - 0.004, 20, 12).scale(1, 0.24, 1).toNonIndexed(), 0.16, 9), 3)), gras, unten);
	const innen = [0, 1].map(i => { const n = netz(knospeForm(), gras, unten); n.position.set(i * 0.016 - 0.007, 0.014, i * 0.008 - 0.003); return n; });
	const deckel = gruppe(); netz(einmal('g:deckel', () => new THREE.LatheGeometry([[0, 0.0005], [R - 0.0015, 0.0005], [R, 0.002], [R, DECKEL_H - 0.0015], [R - 0.0015, DECKEL_H], [0, DECKEL_H]].map(q => new THREE.Vector2(...q)), 32)), metall, deckel);
	const rillen = new THREE.InstancedMesh(einmal('g:rille', () => new THREE.BoxGeometry(0.0012, DECKEL_H * 0.62, 0.0026)), dunkel, 28), m4 = new THREE.Matrix4(); for (let i = 0; i < 28; i++) { const w = i / 28 * 2 * PI; rillen.setMatrixAt(i, m4.makeRotationY(-w).setPosition(Math.cos(w) * R, DECKEL_H / 2, Math.sin(w) * R)); } deckel.add(rillen);
	netz(einmal('g:zeichen', () => new THREE.TorusGeometry(0.012, 0.0009, 5, 24).rotateX(PI / 2).translate(0, DECKEL_H, 0)), dunkel, deckel);
	// Heftchen mit Papers und Filterpappe, Feuerzeug
	const heft = netz(einmal('g:heft', () => new THREE.BoxGeometry(0.095, 0.005, 0.026)), stoff('heft', { color: 0xa8412f, roughness: 0.7 })); heft.position.set(HEFT[0], 0.0025, HEFT[2]);
	const lasche = netz(einmal('g:lasche', () => new THREE.BoxGeometry(0.088, 0.0008, 0.014)), papier); lasche.position.set(HEFT[0], 0.0056, HEFT[2] - 0.004);
	const feuerzeug = gruppe(); netz(einmal('g:fz1', () => new THREE.CapsuleGeometry(0.0085, 0.046, 3, 10).scale(1, 1, 0.7)), stoff('fz', { color: 0xd9a21b, roughness: 0.25 }), feuerzeug); netz(einmal('g:fz2', () => new THREE.BoxGeometry(0.013, 0.011, 0.01).translate(0, 0.036, 0)), stoff('fzkopf', { color: 0xb9bec2, metalness: 0.9, roughness: 0.3 }), feuerzeug);
	const flamme = new THREE.Mesh(einmal('g:flamme', () => new THREE.LatheGeometry([[0, 0], [0.0032, 0.004], [0.0036, 0.008], [0.0022, 0.017], [0, 0.027]].map(q => new THREE.Vector2(...q)), 10)), einmal('s:flamme', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.95, 0.22), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }))); flamme.position.y = 0.042; feuerzeug.add(flamme);
	// was in den Händen entsteht
	const knospe = netz(knospeForm(), gras), tip = netz(einmal('g:tip', () => new THREE.CylinderGeometry(0.0036 * JOINT_GROSS, 0.0036 * JOINT_GROSS, 0.021 * JOINT_GROSS, 14, 1).rotateZ(PI / 2)), pappe);
	const paper = netz(papierForm(), papier); paper.frustumCulled = false;
	const streifen = netz(einmal('g:streifen', () => faerbeGras(beule(new THREE.CylinderGeometry(0.0052, 0.0038, 0.068, 7, 9).rotateZ(PI / 2).toNonIndexed(), 0.5, 21), 11)), gras);
	const kruemel = new THREE.InstancedMesh(einmal('g:kruemel', () => faerbeGras(new THREE.TetrahedronGeometry(0.0021, 0).toNonIndexed(), 13)), gras, KRUEMEL); kruemel.frustumCulled = false; g.add(kruemel);
	const joint = M.baueJoint(); joint.gruppe.scale.setScalar(JOINT_GROSS); g.add(joint.gruppe);
	return { gruppe: g, vorrat, unten, fuellung, innen, deckel, heft, feuerzeug, flamme, knospe, tip, paper, streifen, kruemel, joint, hand: [0, 1].map(() => ({ p: new V3(), daumen: new V3(), hinten: new V3(), griff: [0, 0, 0], pose: 'ruhe' })) };
}

// ---------- Bild beim Fortschritt p ----------
const o1 = new V3(), qA = new Q(), qB = new Q(), m1 = new THREE.Matrix4(), achseX = new V3(1, 0, 0), achseY = new V3(0, 1, 0), achseZ = new V3(0, 0, 1), eins = new V3(1, 1, 1), q0 = new Q(), vor = new V3();
function haende(s, t) {
	[LINKS, RECHTS].forEach((spur, n) => {
		const H = s.hand[n], [i, u] = spurOrt(spur, t, H.p), a = spur[i], b = spur[Math.min(spur.length - 1, i + 1)], A = GRIFFE[a[2]], B = GRIFFE[b[2]];
		qA.slerpQuaternions(A.q[n], B.q[n], u); for (let k = 0; k < 3; k++) H.griff[k] = lerp(A.g[k], B.g[k], u);
		H.pose = u < 0.55 ? A.pose : B.pose; H.q = (H.q || new Q()).copy(qA); H.u = u;
	});
}
const ROLLEN = t => t < 13.9 || t > 15.5 ? 0 : Math.sin((t - 13.9) * 2 * PI / 0.64) * stufe(13.9, 14.1, t) * (1 - stufe(15.3, 15.5, t)); // Hin und Her der Finger
// tt = laufende Zeit (Flackern). Rückgabe: s.hand = [links, rechts] mit p, daumen, hinten, griff, pose im Maß der Unterlage
export function zeigeSatz(s, p, tt = 0) {
	const t = klemme(p) * BAU_DAUER; haende(s, t);
	const [L, Re] = s.hand, an = (n, ob) => { n.visible = ob; };
	// Deckel und Unterteil
	spurOrt(SPUR.deckel, t, s.deckel.position); spurOrt(SPUR.unten, t, s.unten.position); s.unten.rotation.set(0, 0, 0); s.deckel.rotation.set(0, 0, 0);
	const mahl = stufe(3.9, 4.15, t) * (1 - stufe(5.45, 5.7, t)), w = Math.sin((t - 3.95) * 2 * PI * 1.35) * 0.42 * mahl; // gegenläufig drehen
	if (mahl > 0) {
		s.deckel.rotation.y = w; s.unten.rotation.y = -w * 0.45; qB.setFromAxisAngle(achseY, w); Re.q.premultiply(qB); qB.setFromAxisAngle(achseY, -w * 0.45); L.q.premultiply(qB);
		const hoch = Math.abs(Math.sin((t - 3.95) * 2 * PI * 1.35)) * 0.0015 * mahl; s.deckel.position.y += hoch; Re.p.y += hoch;
	}
	// Knospen: aus dem Beutel in den Grinder
	const fall = (ab0) => klemme((t - ab0) / 0.14); let in1 = t >= 1.38, in2 = t >= 2.54; an(s.knospe, t > 0.56 && t < 1.38 || t > 1.72 && t < 2.54);
	if (s.knospe.visible) { const erst = t < 1.5, k = erst ? 1 : 2; spurOrt(SPUR['knospe' + k], t, s.knospe.position); const f = fall(erst ? 1.24 : 2.4); s.knospe.position.y = lerp(s.knospe.position.y, GRINDER[1] + 0.014, f * f); s.knospe.rotation.set(k, k * 2 + f * 2, 0); }
	s.vorrat.forEach((n, i) => an(n, i === 0 ? t < 0.56 : i === 1 ? t < 1.72 : true));
	const gemahlen = t >= 4.6; an(s.innen[0], in1 && !gemahlen); an(s.innen[1], in2 && !gemahlen); an(s.fuellung, gemahlen);
	const leer = stufe(11.7, 12.9, t); s.fuellung.position.y = lerp(0.014, 0.006, leer); s.fuellung.scale.set(lerp(1, 0.5, leer), lerp(1, 0.5, leer), lerp(1, 0.5, leer));
	// Ausschütten: Unterteil kippt mit der linken Hand über das Paper
	const kipp = stufe(11.35, 11.75, t) * (1 - stufe(12.75, 13.15, t)) * (1.62 + 0.12 * Math.sin(t * 21)); if (kipp) { qB.setFromAxisAngle(achseZ, kipp); L.q.premultiply(qB); m1.makeRotationZ(kipp); o1.set(0, -0.013, 0).applyMatrix4(m1).add(L.p); s.unten.position.copy(o1); s.unten.rotation.z = kipp; }
	// Tip: flacher Pappstreifen wird zwischen den Fingern zur Rolle
	an(s.tip, t > 7.2 && t < 17.45); const rund = stufe(7.7, 8.4, t), tipRolle = t > 7.62 && t < 8.5 ? Math.sin((t - 7.62) * 2 * PI * 2.2) * 0.9 * stufe(7.62, 7.8, t) * (1 - stufe(8.3, 8.5, t)) : 0;
	s.tip.position.copy(Re.p); s.tip.position.x += lerp(0.012, 0.011, rund); s.tip.scale.set(1, lerp(0.14, 1, rund), lerp(2.2, 1, rund)); s.tip.rotation.set(tipRolle + rund * 3, 0, 0);
	if (tipRolle) { L.p.y += tipRolle * 0.0035; Re.p.y -= tipRolle * 0.003; L.p.z += tipRolle * 0.002; }
	// Paper: kommt mit der linken Hand aus dem Heftchen, wird zur Rinne, dann zur Tüte
	const rollT = ROLLEN(t), rolle = 0.1 * stufe(13.9, 14.4, t) + 0.32 * stufe(14.4, 15.2, t) + 0.4 * stufe(15.1, 15.55, t) + 0.18 * stufe(16.35, 16.8, t); an(s.paper, t > 8.95 && t < 17.45);
	if (s.paper.visible) {
		const inHand = 1 - stufe(9.3, 9.75, t); // erst hängt es nur an der linken Hand, danach liegt es zwischen beiden
		const mx = (L.p.x + Re.p.x) / 2, mitte = t < 10.5 || t > 13.9 ? 1 : 0; o1.set(mitte ? mx : Re.p.x + L2, mitte ? (L.p.y + Re.p.y) / 2 : Re.p.y, mitte ? (L.p.z + Re.p.z) / 2 : Re.p.z); o1.x += 0.009;
		if (inHand > 0) { vor.copy(L.p); vor.x -= 0.03; o1.lerp(vor, inHand); }
		const auf = stufe(8.95, 9.3, t); s.paper.position.copy(o1); s.paper.scale.set(1, 1, 1); s.paper.rotation.set(0, 0, 0);
		formePapier(s.paper.geometry, stufe(9.3, 10.2, t) * 0.95 + 0.04, rolle, rollT * 0.55 * (0.3 + rolle)); s.paper.scale.z = lerp(0.35, 1, auf); // gefaltet im Heftchen
		if (t > 9.6) { s.tip.position.set(o1.x - PAPIER_LANG / 2 - 0.0125, o1.y, o1.z); if (t < 9.75) s.tip.position.lerp(vor.set(Re.p.x + 0.011, Re.p.y, Re.p.z), 1 - stufe(9.6, 9.75, t)); }
	}
	if (rollT) { const d = rollT * 0.0035; L.p.y += d; Re.p.y += d; L.p.z -= d * 0.6; Re.p.z -= d * 0.6; qB.setFromAxisAngle(achseX, rollT * 0.09); L.q.premultiply(qB); Re.q.premultiply(qB); s.tip.rotation.x = rollT * 0.5; }
	// Gras im Paper und fallende Krümel
	const voll = stufe(11.75, 12.95, t); an(s.streifen, voll > 0.01 && rolle < 0.8);
	if (s.streifen.visible) { const k = lerp(1, 0.86, rolle); s.streifen.position.copy(s.paper.position); s.streifen.position.y -= lerp(0.002, 0, rolle); s.streifen.position.x += lerp(-0.03, 0, voll); s.streifen.scale.set(Math.max(0.05, voll), k, k); s.streifen.rotation.set(rollT * 0.5, PI, 0); }
	an(s.kruemel, t > 11.65 && t < 13.05);
	if (s.kruemel.visible) {
		for (let i = 0; i < KRUEMEL; i++) { // fallen vom Rand des Unterteils; jeder kommt alle 0,3 s neu
			const r1 = (i * 0.618) % 1, r2 = (i * 0.37 + 0.2) % 1, zeit = (t - 11.65) / 0.3 + r1, u = zeit % 1, geht = zeit - u >= 1 - 0.001 && t - u * 0.3 < 12.85;
			vor.copy(L.p); const x0 = vor.x - 0.034 + (r2 - 0.5) * 0.012, y0 = vor.y - 0.018; o1.set(x0 + (r1 - 0.5) * 0.006, lerp(y0, ARBEIT[1] - 0.001, u * u), vor.z + (r2 - 0.5) * 0.02 * (1 - u * 0.6));
			qB.setFromAxisAngle(achseX, i + u * 6); m1.compose(o1, qB, vor.setScalar(geht ? 0.6 + r2 * 0.8 : 0)); s.kruemel.setMatrixAt(i, m1);
		}
		s.kruemel.instanceMatrix.needsUpdate = true;
	}
	// Fertiger Joint: liegt genau dort, wo Tip und Paper waren (Mundstück rechts)
	const j = s.joint.gruppe; an(j, t >= 17.45);
	const gl = stufe(17.55, 17.85, t); s.joint.setzeGlut(gl * (0.75 + 0.25 * Math.sin(tt * 23)));
	// Feuerzeug
	const fz = s.feuerzeug; if (t < 17.3) { fz.position.set(...FEUER); fz.rotation.set(0, 0.5, PI / 2); } else { fz.position.copy(L.p); qB.setFromEuler(new THREE.Euler(0.12, 0, 0.3 * stufe(17.3, 17.5, t))); const k = stufe(17.3, 17.42, t); qA.setFromEuler(new THREE.Euler(0, 0.5, PI / 2)); fz.quaternion.slerpQuaternions(qA, qB, k); }
	const brennt = t > 17.5 && t < 17.9; an(s.flamme, brennt); if (brennt) { s.flamme.scale.set(1, 0.85 + 0.2 * Math.sin(tt * 31) + 0.1 * Math.sin(tt * 53), 1); s.flamme.rotation.z = 0.1 * Math.sin(tt * 17); }
	if (j.visible) { // Achse: in den Fingern der rechten Hand nach links, am Ende leicht nach oben
		const heb = stufe(17.45, 18, t); vor.set(1, 0.35 * heb, 0.25 * heb).normalize(); j.quaternion.setFromUnitVectors(achseZ, vor); j.position.copy(Re.p).addScaledVector(vor, lerp(-0.0135, -0.016, heb));
	}
	for (const H of s.hand) { H.daumen.set(0, 0, 1).applyQuaternion(H.q); H.hinten.set(0, 1, 0).applyQuaternion(H.q); }
	return s.hand;
}
// Wie weit beugt sich der Kopf über die Arbeit (0…1)
export const kopfNeig = p => { const t = klemme(p) * BAU_DAUER; return stufe(0, 0.6, t) * (1 - stufe(17.2, 17.9, t)) * (1 - 0.55 * stufe(15.55, 15.95, t) * (1 - stufe(16.35, 16.8, t))); };
