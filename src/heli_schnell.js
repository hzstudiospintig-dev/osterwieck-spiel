// Der zweite Hubschrauber: „Falke FX“, ein schlanker, schneller Sportheli (Fenestron-Heckrotor, fünf Rotorblätter, Stummelflügel mit Winglets,
// einziehbar aussehendes Fahrwerk). Vorbild in Form und Rolle: moderne schnelle Zweimotorer der Klasse Airbus H160 / Racer – frei gezeichnet,
// verfremdeter Name, kein Markenzeichen, kein fremdes Modell. Gebaut aus Formen und Querschnitts-Hüllen; Flugrichtung ist +Z, links ist +X.
// Gleiche Schnittstelle wie der Hubschrauber in heli.js (class Heli, Option { baue, spec, flug, … }): Einsteigen, Mitfliegen, Netz, Ton, Licht.
// Art-Nummer im Netz und im Fahrzeug-Menü: HELI2_ART (in main.js) = Nummer hinter den Sportwagen. Hinten anfügen, nie umsortieren.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { baueSchatten } from './figur.js';
import { LICHT_AUS } from './autos.js';
import { stueck, kasten, rohr, verschmelze, FLUG_STANDARD } from './heli.js';

// Flugwerte (Vergleich mit dem Hubschrauber aus heli.js, Wunsch 08.12.2026: deutlich schneller und agiler):
// Höchsttempo 120 m/s = 432 km/h (+67 %), schneller beschleunigen und bremsen, enger drehen, steiler steigen, Rotor trägt früher.
// Die Werte liegen im Bereich schneller Verbundhubschrauber (Airbus Racer: Reiseflug ca. 400 km/h) – aus dem Gedächtnis, nicht nachgeschlagen.
export const FLUG_FALKE = {
	vVor: 120, vRueck: 14, vHoch: 11.5, vRunter: 9,
	aVor: 7.5, aBrems: 11, drehSchwebe: 1.9, vDreh: 42,
	hochfahren: 2.4, maxHoehe: 300, nase: 0.34,
};

const lerp = (a, b, t) => a + (b - a) * t;

// ---- Querschnitts-Hülle: Jeder Schnitt (z, w, cy, hL, hU) ist unten eine Halbellipse (Höhe hL), oben eine (Höhe hU), Halbbreite w, Mitte auf Höhe cy.
// Die Schnitte laufen von der Nase (großes z) nach hinten. t0…t1 = Winkelbereich (0 = linke Seite, π/2 = oben, π = rechte Seite, 3π/2 = unten).
export function schnittBei(secs, z) {
	for (let i = 0; i < secs.length - 1; i++) {
		const a = secs[i], b = secs[i + 1];
		if (z <= a.z && z >= b.z) { const t = (a.z - z) / (a.z - b.z); return { z, w: lerp(a.w, b.w, t), cy: lerp(a.cy, b.cy, t), hL: lerp(a.hL, b.hL, t), hU: lerp(a.hU, b.hU, t) }; }
	}
	return secs[secs.length - 1];
}
export function huelle(secs, t0, t1, n = 16, skala = 1) {
	const pos = [], idx = [];
	for (const s of secs) for (let j = 0; j < n; j++) {
		const t = t0 + (t1 - t0) * j / (n - 1), sn = Math.sin(t);
		pos.push(s.w * skala * Math.cos(t), s.cy + (sn >= 0 ? s.hU : s.hL) * skala * sn, s.z);
	}
	for (let i = 0; i < secs.length - 1; i++) for (let j = 0; j < n - 1; j++) {
		const a = i * n + j, b = a + 1, c = a + n, e = c + 1;
		idx.push(a, c, b, b, c, e); // Nase → Heck, Winkel gegen den Uhrzeigersinn: so zeigen die Flächen nach außen
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
	return g;
}

// Baut das 3D-Modell. Rückgabe wie baueHeli: { gruppe, rotor, heck, scheibe, sitze, sitzY, licht, blinkRot, blinkWeiss, rotorTempo }
export function baueHeliSchnell() {
	const lack = new THREE.MeshStandardMaterial({ color: 0x27364f, roughness: 0.3, metalness: 0.45 });
	const akzent = new THREE.MeshStandardMaterial({ color: 0xe4571b, roughness: 0.4, metalness: 0.2 });
	const hell = new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.4, metalness: 0.2 });
	const glas = new THREE.MeshStandardMaterial({ color: 0x0b1822, roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.42 });
	const schwarz = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.85 });
	const grau = new THREE.MeshStandardMaterial({ color: 0x3a3d44, roughness: 0.7 });
	const gummi = new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.95 });
	const schirm = new THREE.MeshStandardMaterial({ color: 0x0a1218, emissive: 0x1f6f94, emissiveIntensity: 0.55, roughness: 0.3 });
	const gruppe = new THREE.Group();

	// Schnitte {z, w, cy, hL, hU}: Kabine (Nase … G) und Rumpfheck mit Triebwerksverkleidung (G … Ende)
	const kabine = [
		{ z: 3.0, w: 0.02, cy: 0.95, hL: 0.02, hU: 0.02 }, { z: 2.86, w: 0.3, cy: 0.98, hL: 0.22, hU: 0.3 }, { z: 2.45, w: 0.58, cy: 1.0, hL: 0.42, hU: 0.62 },
		{ z: 1.8, w: 0.78, cy: 1.02, hL: 0.55, hU: 0.92 }, { z: 0.9, w: 0.86, cy: 1.05, hL: 0.6, hU: 1.03 }, { z: -0.1, w: 0.88, cy: 1.05, hL: 0.6, hU: 1.02 },
		{ z: -1.0, w: 0.82, cy: 1.05, hL: 0.6, hU: 0.98 },
	];
	const heck = [
		kabine[6], { z: -1.8, w: 0.72, cy: 1.12, hL: 0.58, hU: 0.88 }, { z: -2.6, w: 0.52, cy: 1.2, hL: 0.42, hU: 0.68 }, { z: -3.4, w: 0.34, cy: 1.3, hL: 0.28, hU: 0.42 },
		{ z: -4.4, w: 0.2, cy: 1.42, hL: 0.19, hU: 0.25 }, { z: -5.5, w: 0.13, cy: 1.52, hL: 0.15, hU: 0.18 }, { z: -5.85, w: 0.01, cy: 1.55, hL: 0.01, hU: 0.01 },
	];
	const alle = [...kabine, ...heck.slice(1)];

	// Lackierter Rumpf: unten nur die untere Hälfte der Kabine, hinten ganzer Ring. Darüber die Glashaube der Kabine (von innen unsichtbar: Flächen zeigen nach außen).
	gruppe.add(new THREE.Mesh(huelle(kabine, Math.PI, Math.PI * 2, 10), lack));
	gruppe.add(new THREE.Mesh(huelle(heck, 0, Math.PI * 2, 14), lack));
	gruppe.add(new THREE.Mesh(huelle(kabine, Math.PI, Math.PI * 2, 10, 0.985), new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.9, side: THREE.BackSide }))); // Innenwand der Wanne
	gruppe.add(new THREE.Mesh(huelle(kabine, 0, Math.PI, 10, 1.002), glas));
	// Zierstreifen (orange) auf Höhe der Gürtellinie, auf beiden Seiten
	const streifen = [];
	for (const [a, b] of [[-0.1, 0.1], [Math.PI - 0.1, Math.PI + 0.1]]) streifen.push(huelle(alle, a, b, 3, 1.004));
	// Rahmen der Haube: Dachholme, Querbögen (Windschutz-, Tür-, Heckscheibe) und Dach
	const rahmen = [];
	for (const [a, b] of [[0.34, 0.5], [Math.PI - 0.5, Math.PI - 0.34]]) rahmen.push(huelle(kabine.slice(0, 6), a, b, 3, 1.012));
	for (const z of [2.0, 0.78, -0.62]) rahmen.push(huelle([schnittBei(kabine, z + 0.035), schnittBei(kabine, z - 0.035)], 0, Math.PI, 10, 1.012));
	rahmen.push(huelle([schnittBei(kabine, 0.55), schnittBei(kabine, -1.0)], 1.0, Math.PI - 1.0, 8, 1.012)); // Dach
	gruppe.add(new THREE.Mesh(mergeGeometries(streifen), akzent), new THREE.Mesh(mergeGeometries(rahmen), lack));

	// ---- Leitwerk: Seitenflosse mit Fenestron (Heckrotor im Ring), Höhenleitwerk mit Endscheiben ----
	const fin = new THREE.Shape();
	[[-4.4, 1.45], [-5.2, 2.66], [-6.02, 2.64], [-6.2, 1.1], [-5.5, 1.14]].forEach(([z, y], i) => i ? fin.lineTo(z, y) : fin.moveTo(z, y));
	const loch = new THREE.Path(); loch.absarc(-5.66, 1.86, 0.44, 0, Math.PI * 2, false); fin.holes.push(loch);
	const finGeo = new THREE.ExtrudeGeometry(fin, { depth: 0.12, bevelEnabled: false, curveSegments: 8 });
	finGeo.translate(0, 0, -0.06); finGeo.rotateY(-Math.PI / 2);
	gruppe.add(new THREE.Mesh(finGeo, lack));
	const kanal = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 5, 16), akzent); kanal.rotation.y = Math.PI / 2; kanal.position.set(0, 1.86, -5.66); gruppe.add(kanal);
	const fan = new THREE.Group(); fan.position.set(0, 1.86, -5.66); // Heckrotor (Fenestron): dreht um die X-Achse
	const blaetter = [];
	for (let i = 0; i < 9; i++) {
		const w = i / 9 * Math.PI * 2, b = kasten(0.025, 0.4, 0.07); b.translate(0, 0.25, 0); b.rotateX(w + i * 0.0); b.rotateX(0); blaetter.push(b);
	}
	fan.add(new THREE.Mesh(mergeGeometries(blaetter), schwarz));
	const nabe = new THREE.Mesh(rohr(0.07, 0.14, 10), schwarz); nabe.rotation.z = Math.PI / 2; fan.add(nabe);
	gruppe.add(fan);
	const dSchwarz = [], dHell = [], dLack = [], dAkzent = [], dGrau = [], dSchirm = [];
	stueck(dLack, kasten(1.5, 0.04, 0.42), 0, 1.62, -4.95);                    // Höhenleitwerk
	for (const sd of [-1, 1]) stueck(dAkzent, kasten(0.04, 0.34, 0.34), sd * 0.76, 1.66, -4.95); // Endscheiben

	// ---- Stummelflügel mit Winglets und Fahrwerk ----
	for (const sd of [-1, 1]) {
		stueck(dLack, kasten(1.3, 0.07, 0.64), sd * 1.5, 1.02, -0.25, 0, 0, sd * -0.04); // Flügel (leichte V-Stellung)
		stueck(dAkzent, kasten(0.04, 0.4, 0.5), sd * 2.14, 1.2, -0.28);                      // Winglet
		stueck(dHell, kasten(1.2, 0.012, 0.1), sd * 1.5, 1.063, -0.05);                      // weißer Streifen auf dem Flügel
		stueck(dGrau, rohr(0.04, 0.55, 8), sd * 0.86, 0.6, -0.3, 0, 0, sd * 0.35);           // Hauptfahrwerk: Strebe
		stueck(dGrau, kasten(0.3, 0.05, 0.05), sd * 0.9, 0.24, -0.3);                        // Achse
		// Türfugen und Griffe
		for (const z of [1.45, 0.78, -0.62]) stueck(dSchwarz, kasten(0.012, 0.5, 0.012), sd * 0.9, 0.82, z);
		stueck(dHell, kasten(0.02, 0.03, 0.12), sd * 0.9, 0.86, 1.1);
		stueck(dHell, kasten(0.02, 0.03, 0.12), sd * 0.9, 0.86, 0.2);
		// Lufteinlässe der Triebwerke seitlich oben auf der Haube
		stueck(dSchwarz, kasten(0.02, 0.2, 0.46), sd * 0.71, 1.9, -1.45, 0, 0, sd * -0.35);
		// Auspuffe
		stueck(dSchwarz, rohr(0.07, 0.4, 8), sd * 0.24, 1.88, -3.0, Math.PI / 2 + 0.2, 0, 0);
	}
	stueck(dGrau, rohr(0.036, 0.62, 8), 0, 0.64, 2.2, 0.0, 0, 0);                    // Bugfahrwerk
	stueck(dGrau, kasten(0.28, 0.05, 0.05), 0, 0.3, 2.2);
	const raeder = [];
	for (const [x, z, r] of [[0.9, -0.3, 0.2], [-0.9, -0.3, 0.2], [0.13, 2.2, 0.16], [-0.13, 2.2, 0.16]]) {
		const g = new THREE.CylinderGeometry(r, r, 0.11, 8); g.rotateZ(Math.PI / 2); g.translate(x, r, z); raeder.push(g);
	}
	gruppe.add(new THREE.Mesh(mergeGeometries(raeder), gummi));

	// ---- Innenraum: Boden, Mittelkonsole, vier Sitze mit Kopfstützen, Armaturenbrett mit zwei Bildschirmen, Steuerknüppel und Hebel ----
	const sitze = [{ x: 0.4, z: 0.7 }, { x: -0.4, z: 0.7 }, { x: 0.4, z: -0.2 }, { x: -0.4, z: -0.2 }];
	stueck(dSchwarz, kasten(1.5, 0.03, 3.9), 0, 0.64, 0.45);                          // Boden
	stueck(dGrau, kasten(0.2, 0.3, 1.2), 0, 0.82, 0.75);                              // Mittelkonsole
	stueck(dSchwarz, kasten(0.8, 0.5, 0.06), 0, 0.95, -0.9);                          // Rückwand des Fahrgastraums
	for (const o of sitze) {
		stueck(dGrau, kasten(0.5, 0.26, 0.52), o.x, 0.78, o.z);                       // Sitzfläche (unter der Hüfte der Figur)
		stueck(dGrau, kasten(0.5, 0.62, 0.11), o.x, 1.24, o.z - 0.28, -0.12);         // Lehne
		stueck(dSchwarz, kasten(0.24, 0.17, 0.09), o.x, 1.68, o.z - 0.34);            // Kopfstütze
	}
	stueck(dSchwarz, kasten(1.42, 0.2, 0.48), 0, 1.14, 1.64);                            // Armaturenbrett (unterer Block)
	stueck(dGrau, kasten(1.42, 0.05, 0.66), 0, 1.27, 1.66, -0.12);                   // Blendschutz
	for (const sd of [-1, 1]) {
		stueck(dSchirm, kasten(0.4, 0.22, 0.02), sd * 0.4, 1.4, 1.5, 0.9);        // Bildschirme
		stueck(dGrau, kasten(0.46, 0.28, 0.03), sd * 0.4, 1.4, 1.515, 0.9);           // Rahmen dazu
	}
	stueck(dSchirm, kasten(0.3, 0.12, 0.02), 0, 1.35, 1.52, 0.9);                      // kleines Anzeigefeld in der Mitte
	stueck(dSchwarz, rohr(0.022, 0.5, 8), 0.4, 1.06, 1.12, 0.4);                      // Steuerknüppel des Piloten (zwischen den Händen)
	stueck(dGrau, kasten(0.07, 0.1, 0.07), 0.4, 1.31, 1.2);                           // Griff
	stueck(dSchwarz, rohr(0.022, 0.5, 8), -0.4, 1.06, 1.12, 0.4);                     // dasselbe vor dem rechten Sitz
	stueck(dGrau, kasten(0.07, 0.1, 0.07), -0.4, 1.31, 1.2);
	stueck(dSchwarz, rohr(0.02, 0.5, 8), 0.72, 0.9, 0.62, 1.2, 0, 0);                 // Leistungshebel links neben dem Piloten
	for (const sd of [-1, 1]) stueck(dSchwarz, kasten(0.06, 0.04, 0.5), sd * 0.74, 0.97, 0.15); // Armlehnen/Türgriffleiste

	// ---- Hauptrotor: Mast mit Verkleidung, Rotorkopf, fünf Blätter mit orangen Blattspitzen, Scheibe für die Drehzahl ----
	const rz = -0.45, ry = 2.64;
	stueck(dSchwarz, rohr(0.1, 0.5, 8), 0, 2.34, rz);                                // Mast
	stueck(dLack, rohr(0.2, 0.22, 10), 0, 2.2, rz);                                   // Mastverkleidung
	const rotor = new THREE.Group(); rotor.position.set(0, ry, rz);
	const dRotor = [], dSpitze = [], dBlatt = [];
	stueck(dRotor, rohr(0.24, 0.14, 10), 0, 0, 0);
	for (let i = 0; i < 5; i++) {
		const w = i / 5 * Math.PI * 2;
		stueck(dRotor, kasten(0.5, 0.07, 0.18), Math.cos(w) * 0.36, 0, -Math.sin(w) * 0.36, 0, w, 0);   // Blattanschluss
		stueck(dBlatt, kasten(4.4, 0.03, 0.27), Math.cos(w) * 2.75, 0.0, -Math.sin(w) * 2.75, 0, w, 0);   // Blatt
		stueck(dSpitze, kasten(0.62, 0.032, 0.25), Math.cos(w) * 5.2, 0.002, -Math.sin(w) * 5.2, 0, w, 0.0); // Blattspitze (orange)
	}
	for (const [m, g] of [[dRotor, schwarz], [dBlatt, grau], [dSpitze, akzent]]) { const v = verschmelze(m, g); if (v) rotor.add(v); }
	const scheibeGeo = new THREE.CircleGeometry(5.5, 32); scheibeGeo.rotateX(-Math.PI / 2);
	const scheibe = new THREE.Mesh(scheibeGeo, new THREE.MeshBasicMaterial({ color: 0x23252a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
	scheibe.position.y = 0.02; scheibe.userData.keinSchatten = true; rotor.add(scheibe);
	gruppe.add(rotor);

	for (const [m, g] of [[dSchwarz, schwarz], [dHell, hell], [dLack, lack], [dAkzent, akzent], [dGrau, grau], [dSchirm, schirm]]) { const v = verschmelze(m, g); if (v) gruppe.add(v); }

	// ---- Lichter: Landescheinwerfer in der Nase, Hecklicht, Positionslichter an den Winglets (links rot, rechts grün), Blitzlichter ----
	const weiss = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3cc, emissiveIntensity: LICHT_AUS.vorn, roughness: 0.2 });
	const rot = new THREE.MeshStandardMaterial({ color: 0xa30d0d, emissive: 0xd01010, emissiveIntensity: LICHT_AUS.hinten, roughness: 0.3 });
	const gruen = new THREE.MeshStandardMaterial({ color: 0x0d8a2a, emissive: 0x10d040, emissiveIntensity: LICHT_AUS.hinten, roughness: 0.3 });
	const lampe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.08), weiss); lampe.position.set(0, 0.62, 2.72); lampe.rotation.x = 0.7; gruppe.add(lampe);
	const hecklicht = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.06), rot); hecklicht.position.set(0, 1.56, -6.03); gruppe.add(hecklicht);
	const links = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.12), rot); links.position.set(2.17, 1.28, -0.28); gruppe.add(links);
	const rechts = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.12), gruen); rechts.position.set(-2.17, 1.28, -0.28); gruppe.add(rechts);
	const blinkRot = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 0, roughness: 0.3 });
	const blinkWeiss = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 });
	const kugel = new THREE.SphereGeometry(0.07, 8, 6);
	for (const [y, z] of [[2.1, -1.5], [0.44, -0.9]]) { const k = new THREE.Mesh(kugel, blinkRot); k.position.set(0, y, z); gruppe.add(k); }
	for (const [x, y, z] of [[0, 2.7, -5.95], [2.17, 1.45, -0.28], [-2.17, 1.45, -0.28]]) { const k = new THREE.Mesh(kugel, blinkWeiss); k.position.set(x, y, z); k.scale.setScalar(x ? 0.7 : 1); gruppe.add(k); }
	const licht = { vorn: [weiss], hinten: [rot, gruen], ort: new THREE.Vector3(0, 0.6, 2.8), ziel: new THREE.Vector3(0, -7, 16) };

	gruppe.add(baueSchatten(3.4, 9.6));
	return { gruppe, rotor, heck: fan, scheibe, sitze, sitzY: 1.0, licht, blinkRot, blinkWeiss, rotorTempo: 31, beinraum: { weit: 0.6, tief: -0.28 }, handgriffe: [{ p: [0.72, 0.98, 0.83], d: [0, 0.36, 0.93], h: [-0.1, 1, -0.35] }, { p: [0.4, 1.3, 1.2], d: [0, 1, 0.4], h: [-0.2, -0.1, -1] }] };
}

// Optionen für new Heli(id, scene, HELI_SCHNELL)
export const HELI_SCHNELL = {
	baue: baueHeliSchnell,
	spec: { typ: 'heli', name: 'Falke FX', schnell: true },
	flug: { ...FLUG_STANDARD, ...FLUG_FALKE },
	kasten: { hl: 3.0, hb: 1.0, vz: 0 },   // Rumpf mit Fahrwerk in der Draufsicht (Hindernis am Boden, rammen.js)
	egoDecke: 1.92, kamAbstand: 19, schildHoehe: 3.3,
};
