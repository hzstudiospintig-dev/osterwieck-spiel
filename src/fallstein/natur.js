// Fallstein: Pflanzen rund um die Dreieckshütte am Kleinen Fallstein und oben auf der schwebenden Insel – trockenes Gras, lila Heide,
// Farn, Wildblumen, Büsche, Steine und junge Birken (wie auf Oles Fotos: Birken, Heide, trockenes Gras, ringsum Felder).
// Jede Pflanzenart ist ein einziges Gitter mit vielen Kopien (ein Zeichenaufruf je Art); die Menge richtet sich nach der Bildstufe.
import * as THREE from 'three';
import { zufall, Sammler, klumpen, viele, bild } from './werkzeug.js';

const C = h => new THREE.Color(h), TAU = Math.PI * 2;
let formen = null, pflanzenStoff = null;
export function pflanzenMat() {
	if (pflanzenStoff) return pflanzenStoff;
	const m = pflanzenStoff = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
	// Blätter sind von beiden Seiten gleich hell: three.js dreht sonst bei Rückseiten die Normale um (zeigt dann nach unten = fast schwarz)
	m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize( vNormal );'); };
	m.customProgramCacheKey = () => 'fallstein-pflanzen';
	return m;
}

// Formen einmal bauen (Höhe 1 = etwa 1 m, die Kopien werden skaliert)
export function pflanzenFormen() {
	if (formen) return formen;
	const r = zufall(41);
	// Grasbüschel: 9 gebogene Halme, unten oliv, oben strohgelb
	const gras = new Sammler(), g0 = C(0x8a8450), g1 = C(0xdccb8c);
	for (let i = 0; i < 9; i++) {
		const w = r() * TAU, h = 0.35 + r() * 0.4, aus = 0.1 + r() * 0.3, b = 0.04, cx = Math.cos(w), cz = Math.sin(w), fx = (r() - 0.5) * 0.12, fz = (r() - 0.5) * 0.12;
		const m = [fx + cx * aus * 0.35, h * 0.55, fz + cz * aus * 0.35], s = [fx + cx * aus, h, fz + cz * aus], gm = g0.clone().lerp(g1, 0.6);
		gras.drei([fx - cz * b, 0, fz + cx * b], g0, [fx + cz * b, 0, fz - cx * b], g0, m, gm);
		gras.drei([m[0] - cz * b * 0.6, m[1], m[2] + cx * b * 0.6], gm, [m[0] + cz * b * 0.6, m[1], m[2] - cx * b * 0.6], gm, s, g1);
	}
	// Heide: 16 schräge Rispen, unten graugrün, oben lila
	const heide = new Sammler(), h0 = C(0x646a44), h1 = C(0xa864b8), h2 = C(0xcf96da);
	for (let i = 0; i < 16; i++) {
		const w = r() * TAU, rad = r() * 0.28, h = 0.2 + r() * 0.22, aus = 0.05 + r() * 0.14, x = Math.cos(w) * rad, z = Math.sin(w) * rad, b = 0.035, sp = [x + Math.cos(w) * aus, h, z + Math.sin(w) * aus], ob = r() < 0.5 ? h1 : h2;
		for (let k = 0; k < 3; k++) { const a = k / 3 * TAU, a2 = (k + 1) / 3 * TAU; heide.drei([x + Math.cos(a) * b, 0, z + Math.sin(a) * b], h0, [x + Math.cos(a2) * b, 0, z + Math.sin(a2) * b], h0, sp, ob); }
	}
	// Farn: 7 Wedel aus je 4 Abschnitten, in der Mitte am breitesten
	const farn = new Sammler(), f0 = C(0x55703a), f1 = C(0x93a85a);
	for (let i = 0; i < 7; i++) {
		const w = i / 7 * TAU + r() * 0.5, lang = 0.6 + r() * 0.35, cx = Math.cos(w), cz = Math.sin(w), N = 4; let vor = null;
		for (let k = 0; k <= N; k++) {
			const t = k / N, d = lang * t, y = 0.55 * Math.sin(t * 2.2) * lang, b = 0.13 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.08)), c = f0.clone().lerp(f1, t);
			const li = [cx * d - cz * b, y, cz * d + cx * b], re = [cx * d + cz * b, y, cz * d - cx * b];
			if (vor) { farn.drei(vor.li, vor.c, vor.re, vor.c, li, c); farn.drei(vor.re, vor.c, re, c, li, c); }
			vor = { li, re, c };
		}
	}
	// Wildblume: Stiel und fünf Blütenblätter (weiß; die Farbe kommt je Kopie)
	const blume = new Sammler(), st = C(0x9aa878), bl = C(0xffffff), mi = C(0xffe9a0);
	blume.drei([-0.012, 0, 0], st, [0.012, 0, 0], st, [0, 0.42, 0], st); blume.drei([0, 0, -0.012], st, [0, 0, 0.012], st, [0, 0.42, 0], st);
	for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, a2 = a + 0.75; blume.drei([0, 0.42, 0], mi, [Math.cos(a) * 0.075, 0.45, Math.sin(a) * 0.075], bl, [Math.cos(a2) * 0.075, 0.45, Math.sin(a2) * 0.075], bl); }
	// Busch (Ginster/Schlehe), Stein, Birkenkrone
	const busch = klumpen(1, 0.16, 3, (x, y) => C(0x4f6234).lerp(C(0x8a9a4e), THREE.MathUtils.clamp(0.5 + y * 0.5, 0, 1)), 0.8);
	const buschNiedrig = klumpen(0, 0.16, 3, (x, y) => C(0x4f6234).lerp(C(0x8a9a4e), THREE.MathUtils.clamp(0.5 + y * 0.5, 0, 1)), 0.8); // 20 statt 80 Dreiecke (Handy-Stufen, dichtwald.js)
	const stein = klumpen(1, 0.14, 9, (x, y) => C(0x77736b).lerp(C(0x9d998f), THREE.MathUtils.clamp(0.5 + y * 0.6, 0, 1)).lerp(C(0x66704a), y > 0.45 ? 0.5 : 0), 0.62);
	const krone = klumpen(1, 0.22, 17, (x, y) => C(0x6f8440).lerp(C(0xb3b55e), THREE.MathUtils.clamp(0.45 + y * 0.5, 0, 1)), 1.15);
	// Birkenstamm: weiß mit schwarzen Narben, leicht krumm (Höhe 1)
	const stamm = new THREE.CylinderGeometry(0.55, 1, 1, 7, 5).translate(0, 0.5, 0), sp = stamm.attributes.position;
	for (let i = 0; i < sp.count; i++) { const y = sp.getY(i); sp.setX(i, sp.getX(i) + Math.sin(y * 2.6) * 0.5 * y); }
	stamm.computeVertexNormals();
	const rinde = new THREE.MeshStandardMaterial({ roughness: 0.85, map: bild(64, 256, (x, b, h) => {
		const z = zufall(5); x.fillStyle = '#e9e6dc'; x.fillRect(0, 0, b, h);
		for (let i = 0; i < 46; i++) { x.fillStyle = `rgba(25,22,20,${0.5 + z() * 0.5})`; const y = z() * h; x.fillRect(z() * b, y, 6 + z() * 22, 1.5 + z() * (y > h * 0.75 ? 9 : 3)); }
		x.fillStyle = 'rgba(40,34,28,.55)'; x.fillRect(0, h * 0.9, b, h * 0.1);
	}) });
	return (formen = { gras, heide, farn, blume, busch, buschNiedrig, stein, krone, stamm, rinde, grasG: gras.geo(), heideG: heide.geo(), farnG: farn.geo(), blumeG: blume.geo() });
}

// Birken: liste = [{ x, y, z, h (Höhe in m), r }]. Zwei Zeichenaufrufe (Stämme, Kronen).
export function baueBirken(liste, wirft = true) {
	const F = pflanzenFormen(), g = new THREE.Group(), kronen = [];
	const staemme = new THREE.InstancedMesh(F.stamm, F.rinde, Math.max(1, liste.length)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), o = new THREE.Vector3(), s = new THREE.Vector3();
	liste.forEach((b, i) => {
		const dick = 0.016 * b.h + 0.035;
		m.compose(o.set(b.x, b.y - 0.1, b.z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.r || 0), s.set(dick, b.h * 0.86, dick)); staemme.setMatrixAt(i, m);
		const z = zufall(Math.round(b.x * 13 + b.z * 7));
		for (let k = 0; k < 3; k++) kronen.push({ x: b.x + (z() - 0.5) * b.h * 0.22, y: b.y + b.h * (0.62 + k * 0.14), z: b.z + (z() - 0.5) * b.h * 0.22, s: b.h * (0.24 - k * 0.045), sy: b.h * (0.2 - k * 0.02), r: z() * 6 });
	});
	staemme.count = liste.length; staemme.castShadow = wirft; staemme.receiveShadow = true; staemme.computeBoundingSphere();
	g.add(staemme, viele(F.krone, pflanzenMat(), kronen, wirft));
	return g;
}

// Menge je Bildstufe (Faktor auf die Stückzahlen bei „hoch“)
export const DOSIS = { minimal: 0.1, niedrig: 0.22, mittel: 0.5, hoch: 1, ultra: 1.6 };
const BLUMEN = [0xffffff, 0xf4d03f, 0xe9a0c8, 0x9b7fd0, 0xe86a4a, 0xfff2b0];

// Bewuchs rund um die Hütte. hoehe(x, z) = Gelände, frei(x, z) = true, wo etwas wachsen darf. Rückgabe: { gruppe, birken: [[x, z]] }
export function baueHuettenNatur({ mitte, hoehe, frei, stufe }) {
	const F = pflanzenFormen(), mat = pflanzenMat(), k = DOSIS[stufe] ?? 0.5, r = zufall(1265), g = new THREE.Group(); g.name = 'fallstein-natur';
	const ort = (rMin, rMax) => { for (let n = 0; n < 12; n++) { const w = r() * TAU, d = rMin + (rMax - rMin) * Math.sqrt(r()), x = mitte.x + Math.cos(w) * d, z = mitte.z + Math.sin(w) * d; if (frei(x, z)) return { x, z }; } return null; };
	// Heide wächst in Flecken: einige Mitten, darum gestreut
	const flecken = []; for (let i = 0; i < 14; i++) { const p = ort(5, 38); if (p) flecken.push(p); }
	const streu = (zahl, rMax, mache, inFlecken = 0, rMin = 3.5) => {
		const aus = [];
		for (let i = 0; i < Math.round(zahl * k); i++) {
			let p = null;
			if (flecken.length && r() < inFlecken) { const f = flecken[Math.floor(r() * flecken.length)], w = r() * TAU, d = r() * r() * 5; p = { x: f.x + Math.cos(w) * d, z: f.z + Math.sin(w) * d }; if (!frei(p.x, p.z)) p = null; }
			p = p || ort(rMin, rMax); if (!p) continue;
			aus.push({ ...p, y: hoehe(p.x, p.z) - 0.03, r: r() * TAU, ...mache() });
		}
		return aus;
	};
	g.add(viele(F.grasG, mat, streu(620, 42, () => ({ s: 0.6 + r() * 0.6 }))));
	g.add(viele(F.heideG, mat, streu(380, 40, () => ({ s: 0.9 + r() * 1.1, farbe: r() < 0.25 ? 0xd9c8e0 : 0xffffff }), 0.85)));
	g.add(viele(F.farnG, mat, streu(70, 36, () => ({ s: 0.7 + r() * 0.6 }))));
	g.add(viele(F.blumeG, mat, streu(190, 36, () => ({ s: 0.7 + r() * 0.8, farbe: BLUMEN[Math.floor(r() * BLUMEN.length)] }))));
	g.add(viele(F.busch, mat, streu(26, 40, () => { const s = 0.5 + r() * 0.8; return { s, sy: s * (0.8 + r() * 0.4), farbe: r() < 0.3 ? 0xe8e08a : 0xffffff }; }, 0, 8.5), k >= 1)); // Büsche mit Abstand zur Hütte
	g.add(viele(F.stein, mat, streu(16, 34, () => ({ s: 0.18 + r() * 0.4 }))));
	// junge Birken (ab „niedrig“ ein paar, sonst mehr), nicht zu dicht an der Hütte
	const birken = [];
	for (let i = 0; i < Math.max(2, Math.round(9 * Math.min(1.3, k * 1.4))); i++) { const p = ort(8, 36); if (p && birken.every(b => Math.hypot(b.x - p.x, b.z - p.z) > 4)) birken.push({ ...p, y: hoehe(p.x, p.z), h: 4 + r() * 4.5, r: r() * TAU }); }
	g.add(baueBirken(birken, k >= 0.5));
	return { gruppe: g, birken: birken.map(b => [b.x, b.z]) };
}
