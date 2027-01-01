// Die zwei Kleinflugzeuge als 3D-Modell (14.12.2026): frei gezeichnet, erfundene Namen, kein Markenzeichen, kein fremdes Modell.
//  1) „Pfeil P1“: wendiger Kunstflug-Einsitzer (Tiefdecker, Blasenhaube, Dreiblatt-Propeller, rot/weiß/gelb)
//  2) „Lerche L2“: gemütlicher Hochdecker/Buschflieger für zwei (Streben, dicke Ballonreifen, Spornrad, creme/grün)
// Flugrichtung ist +Z, links ist +X, der Ursprung liegt am Boden unter den Haupträdern (wie bei den Hubschraubern).
// Gebaut aus Querschnitts-Hüllen (huelle aus heli_schnell.js) und Formen, je Farbe zu EINEM Gitter verschmolzen (wenige Zeichenaufrufe, Handy-tauglich).
// Beweglich (Gruppen mit eigener Drehachse): Querruder links/rechts (qL/qR), Höhenruder (hoehe), Seitenruder (seite), Propeller (prop).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { baueSchatten } from './figur.js';
import { LICHT_AUS } from './autos.js';
import { stueck, kasten, rohr } from './heli.js';
import { huelle } from './heli_schnell.js';

const PI = Math.PI;
const stoff = (farbe, rau = 0.5, metall = 0.1) => new THREE.MeshStandardMaterial({ color: farbe, roughness: rau, metalness: metall });

// Sammelt Formen je Material und verschmilzt sie zu einem Gitter je Farbe (Gesamtzahl der Zeichenaufrufe bleibt klein).
class Satz {
	constructor() { this.m = new Map(); }
	add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
		if (geo.attributes.uv) geo.deleteAttribute('uv');
		if (!geo.index) geo = mergeVertices(geo);
		let l = this.m.get(mat); if (!l) this.m.set(mat, l = []);
		stueck(l, geo, x, y, z, rx, ry, rz);
	}
	// Streifen/Strebe zwischen zwei Punkten (Querschnitt bx × by)
	strebe(mat, a, b, bx, by) {
		const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
		const g = new THREE.BoxGeometry(bx, by, l);
		const o = new THREE.Object3D(); o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.lookAt(b[0], b[1], b[2]); o.updateMatrix();
		g.applyMatrix4(o.matrix);
		if (g.attributes.uv) g.deleteAttribute('uv');
		let li = this.m.get(mat); if (!li) this.m.set(mat, li = []); li.push(g);
	}
	in(gruppe) {
		for (const [mat, l] of this.m) { const g = mergeGeometries(l, false); l.forEach(q => q.dispose()); gruppe.add(new THREE.Mesh(g, mat)); }
		this.m.clear();
	}
}

// Tragfläche beide Hälften in einem Stück: von der Mitte (x = 0) nach außen schmaler und dünner; zV = Vorderkante an der Wurzel,
// pfeil = Verschiebung der Vorderkante an der Spitze (negativ = nach hinten), v = V-Stellung (Anstieg je Meter), Profil grob: runde Nase, dünne Hinterkante.
function fluegel(halb, zV, tW, tS, dW, dS, pfeil = 0, v = 0) {
	const g = new THREE.BoxGeometry(1, 1, 1, 2, 1, 2), p = g.attributes.position;
	for (let i = 0; i < p.count; i++) {
		const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = Math.abs(x) * 2;
		const tief = tW + (tS - tW) * t, dick = dW + (dS - dW) * t, prof = z > 0.1 ? 0.5 : z < -0.1 ? 0.2 : 1;
		p.setXYZ(i, x * 2 * halb, y * dick * prof + t * halb * v, zV + pfeil * t - (0.5 - z) * tief);
	}
	g.computeVertexNormals(); return g;
}
// Ruderklappe (Keil): Länge len, vorn dick dv, hinten dh, Tiefe tief; liegt hinter der Drehachse (z von 0 nach -tief)
function klappe(len, tief, dv, dh) {
	const g = new THREE.BoxGeometry(len, 1, tief, 1, 1, 1), p = g.attributes.position;
	for (let i = 0; i < p.count; i++) { const z = p.getZ(i), d = z > 0 ? dv : dh; p.setXYZ(i, p.getX(i), p.getY(i) * d, z * 1 - tief / 2); }
	g.computeVertexNormals(); return g;
}
// Flosse: Umriss aus (z, y)-Punkten, Dicke in x
function flosse(pt, dicke) {
	const s = new THREE.Shape(); pt.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y));
	const g = new THREE.ExtrudeGeometry(s, { depth: dicke, bevelEnabled: false });
	g.translate(0, 0, -dicke / 2); g.rotateY(-PI / 2); return g;
}
const kugel = (r, sx, sy, sz) => { const g = new THREE.SphereGeometry(r, 10, 8); g.scale(sx, sy, sz); return g; };
const rad = (r, b, n = 14) => { const g = new THREE.CylinderGeometry(r, r, b, n); g.rotateZ(PI / 2); return g; };

// Propeller mit n Blättern um die Z-Achse, Nabe bei z = 0. Rückgabe { gruppe, scheibe }
function baueProp(mats, n, lang, breit, nabeR, spitzeL, scheibeR) {
	const prop = new THREE.Group(), s = new Satz();
	for (let i = 0; i < n; i++) {
		const w = i / n * PI * 2 + 0.3;
		const b = new THREE.BoxGeometry(breit, lang, 0.028); b.rotateY(0.38); // Anstellwinkel des Blattes
		s.add(mats.blatt, b, -Math.sin(w) * (lang / 2 + nabeR * 0.6), Math.cos(w) * (lang / 2 + nabeR * 0.6), 0, 0, 0, w);
		const sp = new THREE.BoxGeometry(breit * 1.02, spitzeL, 0.03); sp.rotateY(0.38);
		s.add(mats.spitze, sp, -Math.sin(w) * (lang + nabeR * 0.6 - spitzeL / 2), Math.cos(w) * (lang + nabeR * 0.6 - spitzeL / 2), 0, 0, 0, w);
	}
	const kegel = new THREE.ConeGeometry(nabeR, nabeR * 3.2, 14); kegel.rotateX(PI / 2);
	s.add(mats.nabe, kegel, 0, 0, nabeR * 1.4);
	s.add(mats.nabe, rohr(nabeR, 0.1, 14).rotateX(PI / 2), 0, 0, -0.02);
	s.in(prop);
	const sg = new THREE.CircleGeometry(scheibeR, 28);
	const scheibe = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0x2a2c30, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
	scheibe.userData.keinSchatten = true; prop.add(scheibe);
	return { prop, scheibe };
}

// Lichter: Landescheinwerfer (an/aus mit dem Fahrzeuglicht), Positionslichter links rot / rechts grün (leuchten, solange der Motor läuft), Blitzlichter
function baueLichter(gruppe, o) {
	const weiss = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3cc, emissiveIntensity: LICHT_AUS.vorn, roughness: 0.2 });
	const navL = new THREE.MeshStandardMaterial({ color: 0xa30d0d, emissive: 0xff1a1a, emissiveIntensity: 0.15, roughness: 0.3 });
	const navR = new THREE.MeshStandardMaterial({ color: 0x0d8a2a, emissive: 0x18e048, emissiveIntensity: 0.15, roughness: 0.3 });
	const navW = new THREE.MeshStandardMaterial({ color: 0xdddddd, emissive: 0xffffff, emissiveIntensity: 0.15, roughness: 0.3 });
	const blinkRot = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 0, roughness: 0.3 });
	const blinkWeiss = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 });
	const sph = new THREE.SphereGeometry(0.06, 8, 6);
	const lampe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.06), weiss); lampe.position.set(...o.landung); lampe.rotation.x = 0.15; gruppe.add(lampe);
	const l = new THREE.Mesh(sph, navL); l.position.set(o.spitze, o.spitzeY, o.spitzeZ); gruppe.add(l);
	const r = new THREE.Mesh(sph, navR); r.position.set(-o.spitze, o.spitzeY, o.spitzeZ); gruppe.add(r);
	const h = new THREE.Mesh(sph, navW); h.position.set(0, o.heck[0], o.heck[1]); gruppe.add(h);
	for (const sd of [-1, 1]) { const k = new THREE.Mesh(sph, blinkWeiss); k.scale.setScalar(0.8); k.position.set(sd * (o.spitze - 0.05), o.spitzeY + 0.1, o.spitzeZ - 0.12); gruppe.add(k); }
	const kb = new THREE.Mesh(sph, blinkRot); kb.position.set(0, o.baken[0], o.baken[1]); gruppe.add(kb);
	return { blinkRot, blinkWeiss, navL, navR, navW, licht: { vorn: [weiss], hinten: [], ort: new THREE.Vector3(0, 0.9, o.landung[2] + 0.2), ziel: new THREE.Vector3(0, -6, 20) } };
}

// =====================================================================================================================
// 1) Pfeil P1 – Kunstflug-Einsitzer
// =====================================================================================================================
const brandwand = (w, h) => { const g = new THREE.CircleGeometry(1, 20); g.scale(w, h, 1); g.rotateY(PI); return g; }; // dunkle Wand hinter dem Instrumentenbrett, schließt die Nase vom Cockpit aus gesehen (01.01.2027)
export function baueKunstflug() {
	const lack = stoff(0xc8161d, 0.28, 0.35), weiss = stoff(0xf1f1ec, 0.38, 0.2), gelb = stoff(0xf4b400, 0.4, 0.2), schwarz = stoff(0x17181c, 0.85, 0);
	const grau = stoff(0x42454c, 0.6, 0.4), gummi = stoff(0x0e0e10, 0.95, 0), holz = stoff(0x1c1d21, 0.5, 0.3);
	const glas = new THREE.MeshStandardMaterial({ color: 0x0c1a24, roughness: 0.06, metalness: 0.6, transparent: true, opacity: 0.38, depthWrite: false });
	const innen = new THREE.MeshStandardMaterial({ color: 0x25272d, roughness: 0.9, side: THREE.BackSide });
	const schirm = new THREE.MeshStandardMaterial({ color: 0x0a1218, emissive: 0x1f6f94, emissiveIntensity: 0.6, roughness: 0.3 });
	const gruppe = new THREE.Group(), S = new Satz();

	// ---- Rumpf: Nase/Motorhaube als ganzer Ring, Cockpit-Wanne nur unterhalb der Kante (oben offen für den Piloten), Heck als ganzer Ring
	const vorn = [
		{ z: 2.72, w: 0.02, cy: 1.0, hL: 0.02, hU: 0.02 }, { z: 2.62, w: 0.26, cy: 1.0, hL: 0.24, hU: 0.26 }, { z: 2.3, w: 0.38, cy: 1.02, hL: 0.34, hU: 0.38 },
		{ z: 1.6, w: 0.45, cy: 1.03, hL: 0.4, hU: 0.4 }, { z: 0.9, w: 0.47, cy: 1.04, hL: 0.4, hU: 0.3 },
	];
	const wanne = [vorn[4], { z: 0.1, w: 0.45, cy: 1.03, hL: 0.39, hU: 0.42 }, { z: -0.8, w: 0.4, cy: 1.06, hL: 0.35, hU: 0.4 }, { z: -1.7, w: 0.31, cy: 1.1, hL: 0.27, hU: 0.3 }];
	const heck = [
		wanne[3], { z: -2.6, w: 0.2, cy: 1.15, hL: 0.17, hU: 0.2 }, { z: -3.3, w: 0.1, cy: 1.2, hL: 0.1, hU: 0.12 }, { z: -3.55, w: 0.01, cy: 1.22, hL: 0.01, hU: 0.01 },
	];
	S.add(lack, huelle(vorn, 0, PI * 2, 16)); S.add(lack, huelle(wanne, PI, PI * 2, 12)); S.add(lack, huelle(heck, 0, PI * 2, 14));
	gruppe.add(new THREE.Mesh(huelle(wanne, PI, PI * 2, 12, 0.99), innen)); // Innenwand der Wanne (von innen sichtbar)
	gruppe.add(new THREE.Mesh(huelle(vorn.slice(-2), 0, PI * 2, 16, 0.985), innen)); S.add(schwarz, brandwand(0.445, 0.39), 0, 1.03, 1.5); // Nase von innen
	// weißer Bauch und gelber Zierstreifen entlang der Seiten
	S.add(weiss, huelle([...vorn.slice(2), ...wanne.slice(1), ...heck.slice(1, 3)], PI * 1.36, PI * 1.64, 4, 1.003));
	for (const [a, b] of [[0.06, 0.2], [PI - 0.2, PI - 0.06]]) S.add(gelb, huelle([...vorn.slice(1), ...wanne.slice(1), ...heck.slice(1, 3)], a, b, 3, 1.004));
	// Blasenhaube aus Glas mit Rahmen
	const haube = [
		{ z: 1.0, w: 0.05, cy: 1.05, hL: 0, hU: 0.08 }, { z: 0.85, w: 0.3, cy: 1.05, hL: 0, hU: 0.48 }, { z: 0.35, w: 0.4, cy: 1.05, hL: 0, hU: 0.8 },
		{ z: -0.4, w: 0.37, cy: 1.05, hL: 0, hU: 0.79 }, { z: -1.0, w: 0.27, cy: 1.05, hL: 0, hU: 0.56 }, { z: -1.6, w: 0.07, cy: 1.05, hL: 0, hU: 0.18 },
	];
	gruppe.add(new THREE.Mesh(huelle(haube, 0, PI, 14), glas));
	const rahmen = (z) => { const a = Math.max(0, Math.min(haube.length - 1.001, haube.findIndex(h => h.z < z) - 1)); const A = haube[a], B = haube[a + 1], t = (A.z - z) / (A.z - B.z); return { z, w: A.w + (B.w - A.w) * t, cy: 1.05, hL: 0, hU: A.hU + (B.hU - A.hU) * t }; };
	for (const z of [0.78, 0.05, -0.75]) S.add(schwarz, huelle([rahmen(z + 0.03), rahmen(z - 0.03)], 0, PI, 12, 1.012));
	for (const [a, b] of [[0, 0.12], [PI - 0.12, PI]]) S.add(schwarz, huelle(haube, a, b, 3, 1.012));
	S.add(schwarz, huelle([rahmen(0.6), rahmen(-1.2)], PI / 2 - 0.05, PI / 2 + 0.05, 3, 1.012)); // Mittelholm
	// Cockpit innen: Boden, Sitz mit Gurten, Kopfstütze, Instrumententafel mit Anzeigen, Steuerknüppel
	S.add(innen, kasten(0.84, 0.03, 1.95), 0, 0.9, 0.02); S.add(grau, kasten(0.44, 0.05, 0.5), 0, 0.93, -0.12); // Boden liegt über dem durchgehenden Flügel
	S.add(grau, kasten(0.44, 0.58, 0.1), 0, 1.0, -0.38, -0.18); S.add(schwarz, kasten(0.24, 0.2, 0.09), 0, 1.45, -0.5);
	for (const sd of [-1, 1]) S.add(lack, kasten(0.05, 0.6, 0.02), sd * 0.13, 1.02, -0.32, -0.18);
	S.add(schwarz, kasten(0.78, 0.16, 0.1), 0, 1.12, 0.98, -0.5); S.add(schirm, kasten(0.22, 0.1, 0.02), 0.12, 1.15, 0.93, -0.5); S.add(schirm, kasten(0.14, 0.1, 0.02), -0.16, 1.15, 0.93, -0.5);
	S.add(schwarz, rohr(0.02, 0.5, 8), 0, 0.82, 0.38, 0.35); S.add(grau, kasten(0.05, 0.1, 0.05), 0, 1.07, 0.47, 0.35);
	S.add(grau, kasten(0.07, 0.1, 0.3), 0.27, 0.92, 0.42); S.add(schwarz, rohr(0.012, 0.16, 6), 0.27, 1.02, 0.44); S.add(lack, rohr(0.022, 0.09, 8), 0.27, 1.1, 0.44, 0, 0, PI / 2); // Gashebel links

	// ---- Tragflächen (Tiefdecker), Seitenflosse, Höhenleitwerk
	S.add(weiss, fluegel(3.6, 0.95, 1.55, 0.85, 0.17, 0.08, -0.2, 0.02), 0, 0.8, 0);
	S.add(weiss, fluegel(1.3, -2.5, 0.45, 0.32, 0.06, 0.04, -0.1, 0), 0, 1.2, 0);
	S.add(lack, flosse([[-2.1, 1.35], [-3.0, 2.38], [-3.18, 2.38], [-3.18, 1.2]], 0.07));
	for (const sd of [-1, 1]) {
		S.add(lack, kasten(0.5, 0.025, 0.06), sd * 2.05, 0.84, 0.12);                                // rote Zierlinie auf dem Flügel
		S.add(gelb, kasten(0.03, 0.2, 0.55), sd * 3.62, 0.87, 0.45);                                 // Randbogen an der Spitze
		S.add(grau, kasten(0.03, 0.04, 0.5), sd * 3.0, 0.8, 0.17);                                   // Klappenfuge am Ende des Querruders
		S.add(schwarz, kasten(0.012, 0.5, 0.012), sd * 0.47, 0.88, 0.1);                             // Türfuge
		S.add(schwarz, kasten(0.012, 0.012, 0.9), sd * 0.45, 1.0, 1.5);                              // Hauben-Fuge
		S.add(schwarz, rohr(0.04, 0.4, 8), sd * 0.3, 0.74, 2.15, PI / 2 + 0.2);                      // Auspuff
		S.add(grau, kasten(0.4, 0.03, 0.16), sd * 0.9, 0.96, 0.8);                                   // Wurzelverkleidung
	}
	S.add(schwarz, kasten(0.5, 0.24, 0.2), 0, 0.7, 2.45); S.add(gelb, kasten(0.52, 0.02, 0.22), 0, 0.82, 2.45); // Kühllufteinlass unter der Nase
	S.add(schwarz, kasten(0.2, 0.014, 0.4), 0, 1.45, 2.0);                                                  // Lüftungsschlitze oben

	// ---- Fahrwerk: Federbeine mit Radverkleidungen, Spornrad am Heck
	for (const sd of [-1, 1]) {
		S.strebe(grau, [sd * 0.4, 0.78, 0.4], [sd * 0.86, 0.3, 0.38], 0.07, 0.07);
		S.add(lack, kugel(1, 0.16, 0.32, 0.62), sd * 0.9, 0.3, 0.36);                                 // Radverkleidung
		S.add(gummi, rad(0.25, 0.13), sd * 0.9, 0.25, 0.36);
	}
	S.strebe(grau, [0, 1.0, -2.85], [0, 0.4, -3.05], 0.05, 0.05); S.add(gummi, rad(0.075, 0.05, 10), 0, 0.33, -3.1);
	// Propeller (Dreiblatt, weiß mit gelben Spitzen) und Haubenring
	const P = baueProp({ blatt: holz, spitze: gelb, nabe: lack }, 3, 1.05, 0.13, 0.2, 0.2, 1.2);
	P.prop.position.set(0, 1.0, 2.72); gruppe.add(P.prop);
	S.add(schwarz, new THREE.TorusGeometry(0.36, 0.025, 6, 20), 0, 1.0, 2.69);

	// ---- Bewegliche Ruder: Querruder (Wurzel-näher an der Spitze), Höhenruder, Seitenruder
	const qL = new THREE.Group(), qR = new THREE.Group();
	qL.position.set(2.4, 0.82, 0.18); qR.position.set(-2.4, 0.82, 0.18);
	for (const q of [qL, qR]) { const m = new THREE.Mesh(klappe(2.3, 0.4, 0.1, 0.03), lack); m.position.set(0, 0.0, 0.0); q.add(m); gruppe.add(q); }
	for (const q of [qL, qR]) { const dz = new THREE.Mesh(klappe(0.05, 0.4, 0.02, 0.02), gelb); q.add(dz); dz.position.x = q === qL ? 1.15 : -1.15; }
	const hoehe = new THREE.Group(); hoehe.position.set(0, 1.2, -2.95);
	for (const sd of [-1, 1]) { const m = new THREE.Mesh(klappe(1.15, 0.3, 0.045, 0.02), lack); m.position.set(sd * 0.74, 0, 0); hoehe.add(m); }
	gruppe.add(hoehe);
	const seite = new THREE.Group(); seite.position.set(0, 1.2, -3.18);
	{ const m = new THREE.Mesh(flosse([[0, 1.18], [-0.42, 1.1], [-0.5, 0.15], [-0.38, 0], [0, 0]], 0.05), weiss); seite.add(m); }
	gruppe.add(seite);

	// ---- Lichter (Positionslichter an den Randbögen, Blitz an Spitzen und Heck, rotes Rundumlicht auf der Flosse)
	const L = baueLichter(gruppe, { landung: [0.95, 0.82, 0.96], spitze: 3.66, spitzeY: 0.9, spitzeZ: 0.4, heck: [2.0, -3.52], baken: [2.42, -3.05] });
	S.in(gruppe);
	gruppe.add(baueSchatten(8.2, 7.2));
	return {
		gruppe, rotor: P.prop, scheibe: P.scheibe, prop: P.prop, qL, qR, hoehe, seite, sitze: [{ x: 0, z: 0 }], sitzY: 0.89, beinraum: { weit: 0.84, tief: -0.02 }, handgriffe: [{ p: [0.27, 1.1, 0.44], d: [-1, 0, 0], h: [0.1, 0.35, -1] }, { p: [0, 1.06, 0.465], d: [0, 1, 0.35], h: [-0.3, -0.1, -1] }], rotorTempo: 40,
		licht: L.licht, blinkRot: L.blinkRot, blinkWeiss: L.blinkWeiss, navL: L.navL, navR: L.navR, navW: L.navW,
	};
}

// =====================================================================================================================
// 2) Lerche L2 – Buschflieger für zwei
// =====================================================================================================================
export function baueBuschflieger() {
	const lack = stoff(0xf0eadb, 0.4, 0.15), gruen = stoff(0x2f6b3f, 0.45, 0.2), orange = stoff(0xd9822b, 0.45, 0.2), schwarz = stoff(0x17181c, 0.85, 0);
	const grau = stoff(0x4a4d54, 0.6, 0.4), gummi = stoff(0x131315, 0.95, 0), holz = stoff(0x6b4a2a, 0.55, 0.1), chrom = stoff(0xb9bec6, 0.3, 0.8), sitzfarbe = stoff(0x6a3c24, 0.85, 0);
	const glas = new THREE.MeshStandardMaterial({ color: 0x0f2230, roughness: 0.06, metalness: 0.5, transparent: true, opacity: 0.34, depthWrite: false });
	const innen = new THREE.MeshStandardMaterial({ color: 0x2b2d33, roughness: 0.9, side: THREE.BackSide });
	const schirm = new THREE.MeshStandardMaterial({ color: 0x0a1218, emissive: 0x2a8f6a, emissiveIntensity: 0.5, roughness: 0.3 });
	const gruppe = new THREE.Group(), S = new Satz();

	// ---- Rumpf: Nase als ganzer Ring, Kabine unten Blech / Seiten Glas / Dach Blech, Heck als ganzer Ring
	const nase = [
		{ z: 2.38, w: 0.02, cy: 1.12, hL: 0.02, hU: 0.02 }, { z: 2.3, w: 0.3, cy: 1.14, hL: 0.32, hU: 0.34 }, { z: 1.8, w: 0.5, cy: 1.2, hL: 0.42, hU: 0.46 },
		{ z: 1.1, w: 0.6, cy: 1.28, hL: 0.5, hU: 0.7 },
	];
	const kabine = [nase[3], { z: 0.2, w: 0.7, cy: 1.32, hL: 0.5, hU: 0.88 }, { z: -0.8, w: 0.68, cy: 1.34, hL: 0.5, hU: 0.86 }, { z: -1.9, w: 0.5, cy: 1.38, hL: 0.4, hU: 0.62 }];
	const heck = [kabine[3], { z: -3.0, w: 0.3, cy: 1.42, hL: 0.28, hU: 0.36 }, { z: -4.0, w: 0.14, cy: 1.46, hL: 0.14, hU: 0.17 }, { z: -4.45, w: 0.01, cy: 1.47, hL: 0.01, hU: 0.01 }];
	S.add(lack, huelle(nase, 0, PI * 2, 16)); S.add(lack, huelle(heck, 0, PI * 2, 14));
	S.add(lack, huelle(kabine, PI, PI * 2, 12));                                  // Kabine unten (bis Fensterkante)
	S.add(lack, huelle(kabine, 0.92, PI - 0.92, 8));                              // Dach
	gruppe.add(new THREE.Mesh(huelle(kabine, PI, PI * 2, 12, 0.985), innen)); gruppe.add(new THREE.Mesh(huelle(nase.slice(-2), PI, PI * 2, 12, 0.985), innen)); S.add(schwarz, kasten(0.8, 0.3, 0.02), 0, 1.1, 1.4); // Nase von innen: nur die untere Hälfte, oben schaut der Pilot hinaus
	for (const [a, b] of [[0.0, 0.92], [PI - 0.92, PI]]) gruppe.add(new THREE.Mesh(huelle(kabine, a, b, 8, 1.004), glas)); // Seitenfenster
	// Dachpfosten (Rahmen der Fenster) und Windschutzscheibe
	for (const z of [0.95, -0.15, -1.2]) {
		const a = (zz) => { const i = Math.max(0, Math.min(2.999, kabine.findIndex(k => k.z < zz) - 1)); const A = kabine[i], B = kabine[i + 1], t = (A.z - zz) / (A.z - B.z); return { z: zz, w: A.w + (B.w - A.w) * t, cy: A.cy + (B.cy - A.cy) * t, hL: 0.5, hU: A.hU + (B.hU - A.hU) * t }; };
		for (const [s0, s1] of [[0.05, 0.92], [PI - 0.92, PI - 0.05]]) S.add(lack, huelle([a(z + 0.03), a(z - 0.03)], s0, s1, 6, 1.01));
	}
	{ const g = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.02, 0.9), glas); g.position.set(0, 2.07, 0.74); g.rotation.x = 0.27; gruppe.add(g); }
	S.add(schwarz, kasten(1.18, 0.03, 0.03), 0, 1.97, 1.17, 0.27); S.add(lack, kasten(0.05, 0.4, 0.05), 0, 2.07, 0.74, 0.27); // Rahmen vorn, Mittelpfosten
	// Zierstreifen: grüner Streifen mit orangem Strich entlang der Seiten, Türkonturen
	const alle = [...nase.slice(1), ...kabine.slice(1), ...heck.slice(1, 3)];
	for (const [a, b] of [[-0.18, -0.02], [PI + 0.02, PI + 0.18]]) S.add(gruen, huelle(alle, a, b, 3, 1.005));
	for (const [a, b] of [[0.0, 0.04], [PI - 0.04, PI]]) S.add(orange, huelle(alle, a, b, 3, 1.006));
	for (const sd of [-1, 1]) {
		const x = sd * 0.705;
		for (const z of [0.9, -0.2]) S.add(schwarz, kasten(0.012, 0.9, 0.012), x, 1.5, z);              // Türkanten
		S.add(chrom, kasten(0.02, 0.04, 0.12), x, 1.42, 0.0);                                         // Türgriff
		S.add(schwarz, kasten(0.014, 0.014, 1.1), sd * 0.71, 1.0, 0.35);                              // untere Türkante
	}
	// Innenraum: Boden, Bank/zwei Sitze, Instrumentenbrett, zwei Steuerhörner, Mittelkonsole
	S.add(innen, kasten(1.2, 0.03, 2.2), 0, 0.82, 0.1);
	for (const sx of [0.34, -0.34]) {
		S.add(sitzfarbe, kasten(0.5, 0.14, 0.56), sx, 0.92, 0.15); S.add(sitzfarbe, kasten(0.5, 0.64, 0.12), sx, 1.34, -0.2, -0.12); S.add(schwarz, kasten(0.28, 0.2, 0.09), sx, 1.76, -0.26);
		S.add(schwarz, rohr(0.02, 0.44, 8), sx, 1.34, 0.9, PI / 2); S.add(schwarz, new THREE.TorusGeometry(0.13, 0.016, 8, 20), sx, 1.34, 0.68, 0.15); S.add(schwarz, kasten(0.24, 0.05, 0.03), sx, 1.34, 0.68, 0.15); // Steuerhorn aus dem Instrumentenbrett
	}
	S.add(schwarz, kasten(1.18, 0.24, 0.12), 0, 1.36, 1.14, -0.4); S.add(schirm, kasten(0.3, 0.14, 0.02), 0.34, 1.4, 1.07, -0.4); S.add(schirm, kasten(0.3, 0.14, 0.02), -0.34, 1.4, 1.07, -0.4);
	S.add(grau, kasten(0.14, 0.2, 0.7), 0, 1.0, 0.45);

	// ---- Hochdecker: Tragfläche auf dem Dach, Streben, Landeklappen-Fugen, Randbögen
	S.add(lack, fluegel(5.5, 0.95, 1.65, 1.15, 0.22, 0.13, 0, 0), 0, 2.34, 0);
	S.add(lack, flosse([[-2.55, 1.6], [-3.5, 3.0], [-3.95, 3.0], [-3.95, 1.55]], 0.08));
	S.add(lack, fluegel(1.55, -3.28, 0.38, 0.3, 0.07, 0.05, -0.05, 0), 0, 1.5, 0);
	for (const sd of [-1, 1]) {
		S.strebe(chrom, [sd * 0.5, 0.95, 0.5], [sd * 2.9, 2.32, 0.18], 0.07, 0.14);                    // Hauptstrebe
		S.strebe(chrom, [sd * 1.7, 1.63, 0.34], [sd * 1.7, 2.32, -0.22], 0.04, 0.06);                  // Hilfsstrebe
		S.add(gruen, kasten(0.04, 0.14, 0.9), sd * 5.52, 2.34, 0.38);                                 // Randbogen
		S.add(grau, kasten(1.8, 0.012, 0.012), sd * 1.5, 2.255, -0.38);                               // Klappenfuge
		S.strebe(chrom, [sd * 1.5, 1.52, -3.35], [sd * 0.3, 1.1, -2.9], 0.035, 0.05);  // Leitwerksstrebe
		S.add(schwarz, rohr(0.06, 0.45, 8), sd * 0.3, 0.8, 1.95, PI / 2 + 0.15);                      // Auspuff
		S.add(grau, kasten(0.5, 0.04, 0.02), sd * 0.45, 2.24, 0.95);
	}
	S.add(schwarz, kasten(0.5, 0.2, 0.16), 0, 0.88, 2.15); S.add(schwarz, kasten(0.35, 0.014, 0.4), 0, 1.6, 1.85);  // Lufteinlass, Lüftungsschlitz

	// ---- Fahrwerk: dicke Ballonreifen, Federbeine, Spornrad
	for (const sd of [-1, 1]) {
		S.strebe(grau, [sd * 0.4, 0.88, 0.5], [sd * 1.03, 0.38, 0.55], 0.1, 0.1);
		S.strebe(grau, [sd * 0.3, 0.9, 0.9], [sd * 1.0, 0.4, 0.58], 0.06, 0.06);
		S.add(gummi, rad(0.38, 0.27, 18), sd * 1.06, 0.38, 0.55);
		S.add(chrom, rad(0.2, 0.285, 14), sd * 1.06, 0.38, 0.55);
		S.add(schwarz, rad(0.07, 0.3, 8), sd * 1.06, 0.38, 0.55);
	}
	S.strebe(grau, [0, 1.15, -3.15], [0, 0.45, -3.3], 0.06, 0.06); S.add(gummi, rad(0.11, 0.07, 12), 0, 0.31, -3.34);
	const P = baueProp({ blatt: holz, spitze: lack, nabe: schwarz }, 2, 1.28, 0.17, 0.17, 0.18, 1.4);
	P.prop.position.set(0, 1.12, 2.38); gruppe.add(P.prop);
	S.add(chrom, new THREE.TorusGeometry(0.33, 0.022, 6, 20), 0, 1.12, 2.34);

	// ---- bewegliche Ruder
	const qL = new THREE.Group(), qR = new THREE.Group();
	qL.position.set(4.12, 2.34, 0.05); qR.position.set(-4.12, 2.34, 0.05);
	for (const q of [qL, qR]) { const m = new THREE.Mesh(klappe(2.76, 0.46, 0.1, 0.03), lack); q.add(m); gruppe.add(q); }
	const hoehe = new THREE.Group(); hoehe.position.set(0, 1.5, -3.66);
	for (const sd of [-1, 1]) { const m = new THREE.Mesh(klappe(1.4, 0.4, 0.05, 0.02), gruen); m.position.set(sd * 0.85, 0, 0); hoehe.add(m); }
	gruppe.add(hoehe);
	const seite = new THREE.Group(); seite.position.set(0, 1.55, -3.95);
	{ const m = new THREE.Mesh(flosse([[0, 1.45], [-0.5, 1.32], [-0.62, 0.2], [-0.5, 0], [0, 0]], 0.055), gruen); seite.add(m); }
	gruppe.add(seite);

	const L = baueLichter(gruppe, { landung: [1.2, 2.22, 1.0], spitze: 5.58, spitzeY: 2.36, spitzeZ: 0.42, heck: [2.1, -4.42], baken: [3.05, -3.75] });
	S.in(gruppe);
	gruppe.add(baueSchatten(11.5, 8.6));
	return {
		gruppe, rotor: P.prop, scheibe: P.scheibe, prop: P.prop, qL, qR, hoehe, seite, sitze: [{ x: 0.34, z: 0.15 }, { x: -0.34, z: 0.15 }], sitzY: 1.0, beinraum: { weit: 0.8, tief: -0.1 }, handgriffe: [{ p: [0.47, 1.34, 0.68], d: [0, 1, 0.15], h: [0.1, -0.2, -1] }, { p: [0.21, 1.34, 0.68], d: [0, 1, 0.15], h: [-0.1, -0.2, -1] }], rotorTempo: 34,
		licht: L.licht, blinkRot: L.blinkRot, blinkWeiss: L.blinkWeiss, navL: L.navL, navR: L.navR, navW: L.navW,
	};
}
