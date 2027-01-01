// Bahnnetz (31.12.2026): Bahnübergänge. Feste Teile (Belagplatten bündig mit der Straße, Wartelinien, Pfosten, Andreaskreuze) kommen ins Streckenstück;
// bewegliche Teile (Halbschranken, Blinklicht) je Übergang als kleine Gruppe. Straße und Gelände bleiben unverändert (welt.hoehe / welt.boden), die Schienenoberkante liegt 2 cm über dem Boden.
// Sicherung (GESCHÄTZT aus der Straßenklasse, nicht aus Daten): schranke = Halbschranken + rotes Blinklicht, blink = nur Blinklicht, kreuz = nur Andreaskreuz.
import * as THREE from 'three';
import { Netz, hex, andreaskreuz } from './welt_bahnnetz_form.js';

const SICHT_RAND = 0.015;   // Plattenoberkante über Boden
// Lage der Gleise im Übergang: je Gleis Punkt P (x, z), Richtung t (tx, tz) aus den Feldern der Gleisliste
export function uebInfo(u, G) {
	const r = { x: u.x, z: u.z, rx: u.rx, rz: u.rz }, gl = [];
	let amin = 1e9, amax = -1e9;
	const sinw = Math.max(0.35, Math.sin(u.wk * Math.PI / 180));
	for (const [gi, s] of u.gl) {
		const g = G[gi]; if (!g) continue;
		let i = 0; while (i < g.n - 2 && g.cum[i + 1] < s) i++;
		const l = (g.cum[i + 1] - g.cum[i]) || 1, f = (s - g.cum[i]) / l, x = g.x[i] + (g.x[i + 1] - g.x[i]) * f, z = g.z[i] + (g.z[i + 1] - g.z[i]) * f;
		const tx = (g.x[i + 1] - g.x[i]) / l, tz = (g.z[i + 1] - g.z[i]) / l, a = (x - u.x) * u.rx + (z - u.z) * u.rz, halb = g.spur / 2000 + 0.8;
		gl.push({ gi, s, x, z, tx, tz, a, halb, spur: g.spur }); amin = Math.min(amin, a - halb / sinw); amax = Math.max(amax, a + halb / sinw);
	}
	r.gl = gl; r.amin = amin; r.amax = amax; r.b = u.b; r.sinw = sinw;
	// Straßenbreite nutzbar (Kachelwege tragen die Breite der Fahrbahn; Mindestmaß je Klasse)
	r.fahr = Math.max(u.b, u.k === 'path' || u.k === 'footway' ? 1.6 : 2.6);
	r.asphalt = ['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service'].includes(u.k) && u.o !== 'ground' && u.o !== 'compacted' && u.o !== 'gravel' && u.o !== 'dirt';
	return r;
}

// Feste Teile; hy = Boden. Rückgabe: Liste der Beläge für boden()-Anfragen entfällt (Boden bleibt unverändert)
export function uebFest(netz, u, I, hy) {
	const plat = I.asphalt ? hex(0x908d87) : hex(0x6b563d), fug = I.asphalt ? hex(0x6f6c67) : hex(0x4a3b2a);
	for (const q of I.gl) {
		const lg = (I.fahr / 2 + 0.7) / I.sinw, hw = q.halb + 0.05, g = hy(q.x, q.z), y = g + SICHT_RAND;
		const ux = q.tx, uz = q.tz, sx = -uz, sz = ux;
		const P = (a, b, yy) => [q.x + ux * lg * a + sx * hw * b, yy, q.z + uz * lg * a + sz * hw * b];
		// Platte: Oberfläche folgt dem Boden an den Ecken
		const A = P(-1, -1, hy(q.x - ux * lg - sx * hw, q.z - uz * lg - sz * hw) + SICHT_RAND), B = P(1, -1, hy(q.x + ux * lg - sx * hw, q.z + uz * lg - sz * hw) + SICHT_RAND), C = P(1, 1, hy(q.x + ux * lg + sx * hw, q.z + uz * lg + sz * hw) + SICHT_RAND), D = P(-1, 1, hy(q.x - ux * lg + sx * hw, q.z - uz * lg + sz * hw) + SICHT_RAND);
		netz.quad('beton', A, D, C, B, plat);
		// Fugen: dunkle Linien quer zur Platte alle 1,5 m
		for (let a = -lg + 0.75; a < lg; a += 1.5) { const f0 = [q.x + ux * a - sx * hw, 0, q.z + uz * a - sz * hw], f1 = [q.x + ux * a + sx * hw, 0, q.z + uz * a + sz * hw]; f0[1] = hy(f0[0], f0[2]) + SICHT_RAND + 0.002; f1[1] = hy(f1[0], f1[2]) + SICHT_RAND + 0.002; const w = 0.012;
			netz.quad('beton', [f0[0] - ux * w, f0[1], f0[2] - uz * w], [f1[0] - ux * w, f1[1], f1[2] - uz * w], [f1[0] + ux * w, f1[1], f1[2] + uz * w], [f0[0] + ux * w, f0[1], f0[2] + uz * w], fug); }
	}
	// Andreaskreuze rechts vor dem Gleis (in Annäherungsrichtung), je Seite einer
	const rx = I.rx, rz = I.rz, cx = I.x, cz = I.z, rand = I.fahr / 2 + 0.95;
	for (const sg of [-1, 1]) {
		// sg = +1: Verkehr kommt von der amin-Seite und fährt in +r; rechts davon liegt (−rz, rx)
		const a = sg > 0 ? I.amin - 2.6 : I.amax + 2.6, dx = rx * sg, dz = rz * sg, rechts = [-dz, dx];
		const px = cx + rx * a + rechts[0] * rand, pz = cz + rz * a + rechts[1] * rand;
		andreaskreuz(netz, px, hy(px, pz), pz, -dx, -dz, I.asphalt ? 2.5 : 2.2);
		// Wartelinie (nur klassifizierte Straße): 4,5 m vor dem Andreaskreuz, über die rechte Fahrspur
		if (I.asphalt && I.fahr >= 4) {
			const al = sg > 0 ? I.amin - 5.2 : I.amax + 5.2, l0 = 0.25, l1 = I.fahr / 2 - 0.2;
			const E = (b, aa) => { const x = cx + rx * aa + rechts[0] * b, z = cz + rz * aa + rechts[1] * b; return [x, hy(x, z) + 0.012, z]; };
			netz.quad('beton', E(l0, al - 0.14), E(l1, al - 0.14), E(l1, al + 0.14), E(l0, al + 0.14), hex(0xefeee8));
		}
	}
}

// Bewegliche Teile eines Übergangs (Gruppe in Weltkoordinaten): Halbschranken (bei sich = schranke) und Blinklampen (schranke/blink)
export function uebBeweglich(u, I, hy, S) {
	const g = new THREE.Group(); g.name = 'bue';
	const rx = I.rx, rz = I.rz, cx = I.x, cz = I.z, rand = I.fahr / 2 + 0.95;
	const booms = [], lampA = new Netz(), lampB = new Netz(), mast = new Netz(), pA = [], pB = [];
	for (const sg of [-1, 1]) {
		const a = sg > 0 ? I.amin - 2.6 : I.amax + 2.6, dx = rx * sg, dz = rz * sg, rechts = [-dz, dx], links = [dz, -dx];
		const px = cx + rx * a + rechts[0] * rand, pz = cz + rz * a + rechts[1] * rand, y0 = hy(px, pz);
		if (u.sich === 'schranke' || u.sich === 'blink') {
			// Blinklampen: zwei rote Linsen unter dem Andreaskreuz (Kopf zeigt zur Straße), abwechselnd
			const fx = -dx, fz = -dz, sx = -fz, sz = fx;
			mast.box('stahl', px + fx * 0.06, y0 + 1.45, pz + fz * 0.06, 0.1, 0.4, 0.18, fx, fz, hex(0x1b1d20));
			lampA.box('l', px + fx * 0.18 + sx * -0.2, y0 + 1.45, pz + fz * 0.18 + sz * -0.2, 0.02, 0.1, 0.1, fx, fz, [1, 1, 1], true);
			lampB.box('l', px + fx * 0.18 + sx * 0.2, y0 + 1.45, pz + fz * 0.18 + sz * 0.2, 0.02, 0.1, 0.1, fx, fz, [1, 1, 1], true);
			pA.push(px + fx * 0.3 + sx * -0.2, y0 + 1.45, pz + fz * 0.3 + sz * -0.2); pB.push(px + fx * 0.3 + sx * 0.2, y0 + 1.45, pz + fz * 0.3 + sz * 0.2);
		}
		if (u.sich === 'schranke') {
			// Schrankenbaum: Drehpunkt am Pfosten (1,0 m hoch), läuft quer über die rechte Fahrspur bis ca. 0,3 m hinter die Straßenmitte
			const len = rand + 0.1, bg = new THREE.Group(), pivot = new THREE.Group();
			pivot.position.set(px, y0 + 1.0, pz);
			const th = Math.atan2(-links[1], links[0]); pivot.rotation.y = th;
			const bn = new Netz(); const n = 8, seg = len / n;
			for (let k = 0; k < n; k++) bn.box('stahl', seg * (k + 0.5) + 0.05, 0, 0, seg / 2, 0.055, 0.055, 1, 0, k % 2 ? hex(0xefeee8) : hex(0xc4262c), true);
			bn.box('stahl', -0.3, 0, 0, 0.35, 0.06, 0.06, 1, 0, hex(0x2c2e31), true);                         // Gegengewicht
			const geo = bn.geometrien().stahl, m = new THREE.Mesh(geo, S.stahl); m.castShadow = true; m.name = 'baum';
			bg.add(m); pivot.add(bg); g.add(pivot);
			booms.push({ pivot: bg, p: [px, pz], links, len, hoch: y0 + 1.0, sg, ag: a });
			mast.box('stahl', px, y0 + 0.5, pz, 0.12, 0.12, 0.5, 1, 0, hex(0xc9cbcc));
		}
	}
	const gm = mast.geometrien(); if (gm.stahl) { const m = new THREE.Mesh(gm.stahl, S.stahl); m.castShadow = true; g.add(m); }
	const la = lampA.geometrien().l, lb = lampB.geometrien().l;
	const mA = la ? new THREE.Mesh(la, S.blinkA) : null, mB = lb ? new THREE.Mesh(lb, S.blinkB) : null; if (mA) g.add(mA); if (mB) g.add(mB);
	// Schein (Halo) der Blinklichter: von weitem zu sehen; wechselt mit den Lampen
	let haloA = null, haloB = null;
	if (pA.length) for (const [arr, mat] of [[pA, 'a'], [pB, 'b']]) { const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); const pt = new THREE.Points(ge, S.haloBlink); pt.frustumCulled = false; pt.renderOrder = 4; pt.visible = false; g.add(pt); if (mat === 'a') haloA = pt; else haloB = pt; }
	return { g, booms, hatBlink: !!mA, haloA, haloB };
}
