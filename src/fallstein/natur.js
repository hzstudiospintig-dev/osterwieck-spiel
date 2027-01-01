// Fallstein: Pflanzen rund um die Dreieckshütte am Kleinen Fallstein und oben auf der schwebenden Insel – trockenes Gras, lila Heide,
// Farn, Wildblumen, Büsche, Steine und junge Birken (wie auf den Fotos: Birken, Heide, trockenes Gras, ringsum Felder).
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

// ---------- Büsche als Blattbüschel (17.12.2026, Auftrag 18/1, Wunsch: „sehen aus wie grüne Felsbrocken“) ----------
// Statt einer verbeulten Kugel: Blattkarten (je ein Viereck mit einem gemalten Büschel aus ~90 Blättern, Rand durchsichtig) auf einer
// Kuppel nach außen gedreht, dazu zwei gekreuzte Karten durch die Mitte (Fülle von der Seite). Innen und unten dunkler, oben heller.
// Nur 28 Dreiecke (Handy 14) statt 80 bzw. 20; die Blätter wiegen im Wind (Shader, nach Höhe im Busch und Ort versetzt).
let buschStoff = null;
const WIND = { value: 0 };
export function buschMat() {
	if (buschStoff) return buschStoff;
	const z = zufall(77), GR = ['#3b5a27', '#46692d', '#557a34', '#62873a', '#719444', '#4f7030', '#86a24f'];
	const tex = bild(128, 128, (x, b, h) => {
		x.clearRect(0, 0, b, h);
		for (let i = 0; i < 120; i++) {
			const w = z() * TAU, d = Math.sqrt(z()) * 54, px = b / 2 + Math.cos(w) * d, py = h / 2 + Math.sin(w) * d * 0.92;
			const rx = 5 + z() * 6, ry = 2.4 + z() * 2.6, dreh = w + (z() - 0.5) * 1.6;
			x.save(); x.translate(px, py); x.rotate(dreh);
			x.fillStyle = GR[Math.floor(z() * GR.length)]; x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, TAU); x.fill();
			x.strokeStyle = 'rgba(20,35,12,.45)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(-rx, 0); x.lineTo(rx, 0); x.stroke();
			x.restore();
		}
	});
	const m = buschStoff = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide });
	m.onBeforeCompile = sh => {
		sh.uniforms.uZeit = WIND;
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uZeit;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
{ vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float hh = max(position.y + 0.15, 0.0); float ph = uZeit * 1.7 + wp.x * 0.23 + wp.z * 0.19;
  transformed.x += (sin(ph) * 0.045 + sin(ph * 2.7 + position.x * 4.0) * 0.018) * hh; transformed.z += (cos(ph * 0.83) * 0.035 + cos(ph * 3.1 + position.z * 4.0) * 0.015) * hh; }
#endif`);
	};
	m.customProgramCacheKey = () => 'blattbusch';
	m.onBeforeRender = () => { WIND.value = (performance.now() / 1000) % 3600; };
	return m;
}
// Blattbüschel: karten = Zahl der Karten auf der Kuppel (dazu zwei gekreuzte durch die Mitte). Maß: etwa 1,7 m breit, 1,2 m hoch bei Größe 1.
export function blattBusch(karten, saat) {
	const r = zufall(saat), p = [], n = [], c = [], uv = [], idx = [], mitte = new THREE.Vector3(0, -0.25, 0), farbe = new THREE.Color();
	const karte = (m, nrm, breit, hoch, dreh, ton) => {
		const t = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), nrm); if (t.lengthSq() < 1e-4) t.set(1, 0, 0); t.normalize();
		const b = new THREE.Vector3().crossVectors(nrm, t).normalize(), cs = Math.cos(dreh), sn = Math.sin(dreh);
		const tt = t.clone().multiplyScalar(cs).addScaledVector(b, sn), bb = b.clone().multiplyScalar(cs).addScaledVector(t, -sn), o = p.length / 3;
		for (const [a, e, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
			const q = m.clone().addScaledVector(tt, a * breit / 2).addScaledVector(bb, e * hoch / 2);
			p.push(q.x, q.y, q.z); uv.push(u, v);
			const out = q.clone().sub(mitte).normalize(); n.push(out.x, out.y, out.z); // weiches Licht: Normale von der Buschmitte weg
			const hell = THREE.MathUtils.clamp(0.5 + q.y * 0.55, 0.42, 1) * ton; farbe.setRGB(hell, hell, hell * 0.96); c.push(farbe.r, farbe.g, farbe.b);
		}
		idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
	};
	// zwei gekreuzte Karten durch die Mitte
	for (const w of [0.35, 0.35 + Math.PI / 2]) karte(new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(Math.cos(w), 0, Math.sin(w)), 1.7, 1.15, 0, 0.8);
	// Kuppel: Karten nach außen, oben etwas kleiner
	for (let i = 0; i < karten; i++) {
		const w = (i / karten) * TAU * 2.618 + r() * 0.6, hy = 0.15 + (i / karten) * 0.75 + (r() - 0.5) * 0.15, rad = Math.sqrt(Math.max(0.05, 1 - hy * hy * 0.9));
		const m = new THREE.Vector3(Math.cos(w) * rad * 0.62, 0.18 + hy * 0.72, Math.sin(w) * rad * 0.62);
		const nrm = m.clone().sub(mitte).add(new THREE.Vector3(r() - 0.5, r() - 0.3, r() - 0.5).multiplyScalar(0.5)).normalize();
		const gr = 0.95 - hy * 0.25 + r() * 0.2; karte(m, nrm, gr, gr, r() * TAU, 0.85 + r() * 0.25);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
	g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
	g.computeBoundingSphere(); return g;
}

// Kugel aus Blattkarten (Halbmesser etwa 1) für Baumkronen: Karten nach außen gedreht und verkippt, unten und innen dunkler, am Rand locker.
export function blattKrone(karten, saat) {
	const r = zufall(saat), p = [], n = [], c = [], uv = [], idx = [], V = THREE.Vector3, oben = new V(0, 1, 0);
	for (let i = 0; i < karten; i++) {
		const y = 1 - 2 * (i + 0.5) / karten, w = i * 2.39996 + r() * 0.7, q = Math.sqrt(1 - y * y), rad = 0.5 + 0.42 * Math.cbrt(r()), aus = new V(Math.cos(w) * q, y, Math.sin(w) * q);
		const m = aus.clone().multiplyScalar(rad), nrm = aus.clone().add(new V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.3)).normalize(), t = new V().crossVectors(oben, nrm); if (t.lengthSq() < 1e-4) t.set(1, 0, 0); t.normalize();
		const b = new V().crossVectors(nrm, t).normalize(), d = r() * TAU, tt = t.clone().multiplyScalar(Math.cos(d)).addScaledVector(b, Math.sin(d)), bb = b.clone().multiplyScalar(Math.cos(d)).addScaledVector(t, -Math.sin(d)), gr = 0.34 + r() * 0.16, o = p.length / 3, ton = 0.85 + r() * 0.25;
		for (const [a, e, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
			const k = m.clone().addScaledVector(tt, a * gr).addScaledVector(bb, e * gr), out = k.clone().normalize(), h = THREE.MathUtils.clamp(0.72 + k.y * 0.3, 0.45, 1) * ton;
			p.push(k.x, k.y, k.z); uv.push(u, v); n.push(out.x, out.y, out.z); c.push(h, h, h * 0.96);
		}
		idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
	g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere(); return g;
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
	const busch = blattBusch(12, 3), buschNiedrig = blattBusch(5, 3); // Blattbüschel (17.12.2026): 28 bzw. 14 Dreiecke, Stoff buschMat()
	const stein = klumpen(1, 0.14, 9, (x, y) => C(0x77736b).lerp(C(0x9d998f), THREE.MathUtils.clamp(0.5 + y * 0.6, 0, 1)).lerp(C(0x66704a), y > 0.45 ? 0.5 : 0), 0.62);
	const krone = blattKrone(46, 17); // Birkenlaub aus Blattkarten (01.01.2027, vorher eckige Klumpen)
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
		for (let k = 0; k < 3; k++) kronen.push({ x: b.x + (z() - 0.5) * b.h * 0.22, y: b.y + b.h * (0.62 + k * 0.14), z: b.z + (z() - 0.5) * b.h * 0.22, s: b.h * (0.25 - k * 0.045), sy: b.h * (0.24 - k * 0.025), r: z() * 6, farbe: [0xf0efae, 0xe4e89c, 0xfff2b4][k] });
	});
	staemme.count = liste.length; staemme.castShadow = wirft; staemme.receiveShadow = true; staemme.computeBoundingSphere();
	g.add(staemme, viele(F.krone, buschMat(), kronen, wirft));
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
	g.add(viele(F.busch, buschMat(), streu(26, 40, () => { const s = 0.5 + r() * 0.8; return { s, sy: s * (0.8 + r() * 0.4), farbe: r() < 0.3 ? 0xe8e08a : 0xffffff }; }, 0, 8.5), k >= 1)); // Büsche mit Abstand zur Hütte
	g.add(viele(F.stein, mat, streu(16, 34, () => ({ s: 0.18 + r() * 0.4 }))));
	// junge Birken (ab „niedrig“ ein paar, sonst mehr), nicht zu dicht an der Hütte
	const birken = [];
	for (let i = 0; i < Math.max(2, Math.round(9 * Math.min(1.3, k * 1.4))); i++) { const p = ort(8, 36); if (p && birken.every(b => Math.hypot(b.x - p.x, b.z - p.z) > 4)) birken.push({ ...p, y: hoehe(p.x, p.z), h: 4 + r() * 4.5, r: r() * TAU }); }
	g.add(baueBirken(birken, k >= 0.5));
	return { gruppe: g, birken: birken.map(b => [b.x, b.z]) };
}
