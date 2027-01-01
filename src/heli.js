// Der Hubschrauber und sein Landeplatz. Gebaut aus einfachen Formen wie die Autos (kein fremdes Modell).
// Flugrichtung ist +Z. Der Heli hat dieselbe Schnittstelle wie ein Auto (autos.js), damit Einsteigen,
// Mitfahren und der Abgleich übers Netz für beide gleich laufen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { baueSchatten } from './figur.js';
import { profilKoerper, registriereFahrzeug, meldeFahrzeugAb, LICHT_AUS } from './autos.js';
import { baueCockpit } from './heli_cockpit.js'; // Scheibenrahmen, Instrumentenbrett mit Bildschirmen (01.01.2027)
import * as netzLage from './fahrzeuge/netzlage.js'; // flüssiges Mitfliegen (Copilot, Mitspieler), 18.12.2026

// Landeplatz nahe der Aral-Tankstelle (Wunsch 04.12.): ca. 170 m südlich, ebene freie Fläche, 21 m neben einem Zufahrtsweg
export const LANDEPLATZ = { x: -868, z: -312, drehung: 1.08, halb: 11 };

// Flugwerte nach einem leichten zweimotorigen Hubschrauber der Klasse EC135 / Airbus H135.
// Quelle: allgemeines Wissen (Herstellerangaben aus dem Gedächtnis, nicht nachgeschlagen): Reiseflug ca. 230–250 km/h,
// zulässige Höchstgeschwindigkeit (VNE) ca. 259 km/h = 140 Knoten, Steigrate ca. 1500 Fuß/min = 7,6 m/s.
// Flugwerte als Satz, damit ein zweiter Hubschrauber (heli_schnell.js) eigene Werte mitbringen kann (Heli(id, scene, { flug })).
export const FLUG_STANDARD = {
	vVor: 72,      // m/s vorwärts bei vollem Ausschlag ≈ 260 km/h (Höchstwert); ca. 90 % Ausschlag ≈ 230 km/h Reiseflug
	vRueck: 9,     // m/s rückwärts
	vHoch: 7.6, vRunter: 6, // m/s steigen / sinken
	aVor: 4.5,     // m/s² Beschleunigen: entspricht ca. 25° Nase runter (g · tan 25°); 0 auf 230 km/h in rund 16 s
	aBrems: 7,     // m/s² Abbremsen (Nase hoch); aus 260 km/h rund 11 s und 400 m bis zum Schweben
	drehSchwebe: 1.3, // rad/s Drehen im Schwebeflug; im Schnellflug weniger (siehe fahre), sonst wären es über 9 g
	vDreh: 30,     // m/s: Bei diesem Tempo ist die Drehrate halbiert (bei 260 km/h ca. 0,38 rad/s = Wende in 8 s)
	hochfahren: 3.5, // Sekunden, bis der Rotor trägt
	maxHoehe: 250, // Meter über Grund
	nase: 0.26,    // rad: Nase runter bei Höchsttempo
};

// ---- Details 07.12.2026: kleine Bauteile werden je Farbe zu EINEM Gitter verschmolzen (wenige Zeichenaufrufe, Handy-tauglich) ----
const _ob = new THREE.Object3D();
export function stueck(liste, geo, x, y, z, rx = 0, ry = 0, rz = 0) {
	_ob.position.set(x, y, z); _ob.rotation.set(rx, ry, rz); _ob.updateMatrix();
	geo.applyMatrix4(_ob.matrix); liste.push(geo);
}
export const kasten = (a, b, c) => new THREE.BoxGeometry(a, b, c);
export const rohr = (r, l, n = 6) => new THREE.CylinderGeometry(r, r, l, n);
export function verschmelze(liste, stoff) {
	if (!liste.length) return null;
	const m = new THREE.Mesh(mergeGeometries(liste, false), stoff); liste.forEach(g => g.dispose()); return m;
}

// Baut das 3D-Modell. Rückgabe: { gruppe, rotor, heck, scheibe, sitze, licht, blinkRot, blinkWeiss }
export function baueHeli() {
	const lack = new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.35, metalness: 0.3 });
	const hell = new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.4, metalness: 0.2 });
	const glas = new THREE.MeshStandardMaterial({ color: 0x0c1116, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.5 });
	const schwarz = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.85 });
	const gruppe = new THREE.Group();
	const B = 1.7;

	// Rumpf mit Triebwerksverkleidung hinter der Kabine (ein Seitenprofil, auf die Breite aufgezogen)
	gruppe.add(profilKoerper([
		{ z: -2.3, y: 1.2 }, { z: -1.4, y: 0.58 }, { z: 1.1, y: 0.5 }, { z: 1.9, y: 0.68 }, { z: 2.2, y: 0.95 },
		{ z: 1.8, y: 1.14 }, { z: 1.45, y: 1.14 }, { z: 1.45, y: 0.66 }, { z: -0.75, y: 0.66 }, { z: -0.75, y: 2.08 }, { z: -1.5, y: 2.0 }, { z: -2.3, y: 1.6 },
	], B, lack, 0.08));
	// Kabine aus getöntem Glas, nach oben schmaler
	const kabine = profilKoerper([
		{ z: -0.77, y: 1.12 }, { z: 1.85, y: 1.12 }, { z: 1.45, y: 1.7 }, { z: 0.75, y: 2.08 }, { z: -0.77, y: 2.08 },
	], B - 0.08, glas, 0.05);
	const ecken = kabine.geometry.attributes.position;
	for (let i = 0; i < ecken.count; i++) {
		const t = THREE.MathUtils.clamp((ecken.getY(i) - 1.12) / 0.96, 0, 1);
		ecken.setX(i, ecken.getX(i) * (1 - 0.17 * t));
	}
	kabine.geometry.computeVertexNormals();
	gruppe.add(kabine);
	const dach = new THREE.Mesh(new THREE.BoxGeometry((B - 0.08) * 0.83 + 0.04, 0.05, 1.6), lack);
	dach.position.set(0, 2.11, 0); gruppe.add(dach);
	for (const seite of [-1, 1]) { // Türsäulen
		const s = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.99, 0.1), lack);
		s.position.set(seite * (B - 0.08) / 2 * 0.925, 1.61, 0.22); s.rotation.z = seite * 0.14; gruppe.add(s);
	}
	// Innenraum (01.01.2027, für die Ich-Ansicht ausgehöhlt): Seitenwände unter den Fenstern, tiefer Boden, vier Sitze, Mittelkonsole, Steuerknüppel, Leistungshebel
	const boden = new THREE.Mesh(new THREE.BoxGeometry(B - 0.1, 0.02, 2.2), schwarz); boden.position.set(0, 0.755, 0.35); gruppe.add(boden);
	for (const sd of [-1, 1]) {
		const wand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.56, 2.26), lack); wand.position.set(sd * (B / 2 - 0.035), 0.94, 0.36); gruppe.add(wand);
		const innen = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.46, 2.18), schwarz); innen.position.set(sd * (B / 2 - 0.08), 0.98, 0.36); gruppe.add(innen);
	}
	const sitze = [{ x: 0.4, z: 0.7 }, { x: -0.4, z: 0.7 }, { x: 0.4, z: -0.2 }, { x: -0.4, z: -0.2 }];
	for (const o of sitze) {
		const lehne = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.5, 0.08), schwarz);
		lehne.position.set(o.x, 1.4, o.z - 0.18); gruppe.add(lehne);
		const polster = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.5), schwarz); polster.position.set(o.x, 0.85, o.z + 0.02); gruppe.add(polster);
	}

	// Heckausleger, Leitwerk, Heckrotor
	const auslegerGeo = new THREE.CylinderGeometry(0.25, 0.1, 4.2, 12); auslegerGeo.rotateX(Math.PI / 2);
	const ausleger = new THREE.Mesh(auslegerGeo, lack); ausleger.position.set(0, 1.62, -4.3); gruppe.add(ausleger);
	const streifen = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 2.2), hell); streifen.position.set(0, 1.7, -3.4); gruppe.add(streifen);
	const flosse = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.55), lack); flosse.position.set(0, 1.95, -6.25); flosse.rotation.x = -0.35; gruppe.add(flosse);
	const fluegel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.35), lack); fluegel.position.set(0, 1.62, -5.5); gruppe.add(fluegel);
	const heck = new THREE.Group(); heck.position.set(0.17, 1.72, -6.25);
	for (const w of [0, Math.PI / 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.3, 0.12), schwarz); b.rotation.x = w; heck.add(b); }
	// Heckrotor-Nabe und Blattspitzen (Block 07.12.2026)
	const hnabe = new THREE.Mesh(rohr(0.07, 0.1, 8), schwarz); hnabe.rotation.z = Math.PI / 2; heck.add(hnabe);
	for (const w of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { const sp = new THREE.Mesh(kasten(0.034, 0.14, 0.13), hell); sp.position.set(0, Math.cos(w) * 0.6, Math.sin(w) * 0.6); sp.rotation.x = w; heck.add(sp); }
	gruppe.add(heck);

	// ---- Details 07.12.2026 (Block des Heli-Auftrags): Türen- und Hauben-Linien, Griffe, Auspuff, Lufteinlass, Armaturen, Kopfstützen,
	// Scheibenpfosten, Kufenspitzen, Rotorkopf mit Blattanschlüssen und farbigen Blattspitzen, Heckrotornabe. Rund 1000 Dreiecke, 4 Zeichenaufrufe.
	const dSchwarz = [], dHell = [], dLack = [], dRotor = [], dRotorFarbe = [];
	for (const sd of [-1, 1]) {
		const xs = sd * (B / 2 + 0.008);
		// Türfugen: vorn, mitte (Vordertür/Schiebetür), Schiebetür-Ende, Waagerechte, Haubenfugen
		for (const z of [0.98, 0.06, -0.72]) stueck(dSchwarz, kasten(0.012, 0.52, 0.014), xs, 0.87, z);
		stueck(dSchwarz, kasten(0.012, 0.014, 1.7), xs, 0.62, 0.13);
		stueck(dSchwarz, kasten(0.012, 0.014, 0.95), xs, 1.55, -1.25);
		stueck(dSchwarz, kasten(0.012, 0.55, 0.014), xs, 1.58, -1.25);
		stueck(dSchwarz, kasten(0.012, 0.014, 0.95), xs, 1.93, -1.25);
		// Türgriffe
		stueck(dHell, kasten(0.02, 0.035, 0.12), xs + sd * 0.005, 0.95, 0.88);
		stueck(dHell, kasten(0.02, 0.035, 0.12), xs + sd * 0.005, 0.95, -0.04);
		// Auspuff: zwei kurze Rohre am Heck der Triebwerkshaube
		stueck(dSchwarz, rohr(0.055, 0.34, 8), sd * 0.3, 1.78, -2.05, Math.PI / 2 + 0.25, 0, 0);
		// Kopfstützen der Vordersitze
		stueck(dSchwarz, kasten(0.2, 0.16, 0.07), sd * 0.4, 1.78, 0.5);
		// Kufenspitzen (vorn hochgebogen, hinten flacher) und Querrohre zwischen den Streben
		stueck(dSchwarz, rohr(0.05, 0.5, 8), sd * 0.98, 0.2, 1.98, 0.85, 0, 0);
		stueck(dSchwarz, rohr(0.05, 0.3, 8), sd * 0.98, 0.11, -1.72, -0.5, 0, 0);
		// Positionsleuchten-Gehäuse an den Flügelenden des Leitwerks
		stueck(dLack, kasten(0.05, 0.06, 0.4), sd * 0.72, 1.62, -5.5);
	}
	stueck(dSchwarz, rohr(0.032, 1.78, 6), 0, 0.5, 1.05, 0, 0, Math.PI / 2);  // Querrohr vorn
	stueck(dSchwarz, rohr(0.032, 1.78, 6), 0, 0.5, -0.85, 0, 0, Math.PI / 2); // Querrohr hinten
	stueck(dSchwarz, kasten(0.8, 0.02, 0.34), 0, 2.1, -1.05);                  // Lufteinlass-Gitter auf der Haube
	for (const sd of [-1, 1]) { stueck(dSchwarz, rohr(0.02, 0.5, 8), sd * 0.4, 1.0, 1.02, 0.25); stueck(dHell, kasten(0.05, 0.1, 0.05), sd * 0.4, 1.26, 1.085, 0.25); } // Steuerknüppel
	stueck(dSchwarz, rohr(0.018, 0.46, 8), 0.68, 0.93, 0.66, 1.15); stueck(dHell, rohr(0.026, 0.13, 8), 0.68, 1.0, 0.82, 1.15); // Leistungshebel links vom Piloten
	stueck(dSchwarz, rohr(0.1, 0.22, 10), 0, 2.4, 0);                          // Taumelscheibe am Mast
	stueck(dSchwarz, kasten(0.1, 0.1, 0.12), 0, 1.7, -6.24);                   // Heckrotor-Getriebe
	stueck(dSchwarz, rohr(0.025, 0.34, 6), 0.07, 1.68, -6.24, 0, 0, Math.PI / 2);
	stueck(dLack, kasten(0.035, 0.3, 0.1), 0, 1.4, -6.1, -0.2);                // Heckstoßstange (Schutzbügel)
	for (const [m, g] of [[dSchwarz, schwarz], [dHell, hell], [dLack, lack]]) { const v = verschmelze(m, g); if (v) gruppe.add(v); }

	// Hauptrotor: Mast, Nabe, vier Blätter und eine Scheibe, die bei voller Drehzahl die Blätter verwischt
	const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.44, 10), schwarz); mast.position.set(0, 2.33, 0); gruppe.add(mast);
	const rotor = new THREE.Group(); rotor.position.set(0, 2.56, 0);
	rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12), schwarz));
	for (const w of [0, Math.PI / 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.035, 0.3), schwarz); b.rotation.y = w; rotor.add(b); }
	// Rotorkopf (Block 07.12.2026): Blattanschlüsse an der Nabe, weiß-rote Blattspitzen (Spitzen sieht man auch im Stand)
	for (const w of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
		stueck(dRotor, kasten(0.42, 0.075, 0.2), Math.cos(w) * 0.42, 0.0, -Math.sin(w) * 0.42, 0, w, 0);
		stueck(dRotorFarbe, kasten(0.55, 0.04, 0.3), Math.cos(w) * 4.83, 0.002, -Math.sin(w) * 4.83, 0, w, 0);
	}
	const rkopf = verschmelze(dRotor, schwarz); if (rkopf) rotor.add(rkopf);
	const rspitzen = verschmelze(dRotorFarbe, new THREE.MeshStandardMaterial({ color: 0xd9d9d4, roughness: 0.5 })); if (rspitzen) rotor.add(rspitzen);
	const scheibeGeo = new THREE.CircleGeometry(5.1, 40); scheibeGeo.rotateX(-Math.PI / 2);
	const scheibe = new THREE.Mesh(scheibeGeo, new THREE.MeshBasicMaterial({ color: 0x23252a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
	scheibe.position.y = 0.02; scheibe.userData.keinSchatten = true; rotor.add(scheibe);
	gruppe.add(rotor);

	// Kufen
	const kufeGeo = new THREE.CylinderGeometry(0.05, 0.05, 3.5, 8); kufeGeo.rotateX(Math.PI / 2);
	for (const seite of [-1, 1]) {
		const kufe = new THREE.Mesh(kufeGeo, schwarz); kufe.position.set(seite * 0.98, 0.05, 0.15); gruppe.add(kufe);
		for (const z of [1.05, -0.85]) {
			const strebe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.66, 0.06), schwarz);
			strebe.position.set(seite * 0.86, 0.34, z); strebe.rotation.z = seite * 0.38; gruppe.add(strebe);
		}
	}

	// Lichter: Landescheinwerfer an der Nase, rotes Hecklicht, Positionslichter (links rot, rechts grün)
	const weiss = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3cc, emissiveIntensity: LICHT_AUS.vorn, roughness: 0.2 });
	const rot = new THREE.MeshStandardMaterial({ color: 0xa30d0d, emissive: 0xd01010, emissiveIntensity: LICHT_AUS.hinten, roughness: 0.3 });
	const gruen = new THREE.MeshStandardMaterial({ color: 0x0d8a2a, emissive: 0x10d040, emissiveIntensity: LICHT_AUS.hinten, roughness: 0.3 });
	const lampe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.08), weiss); lampe.position.set(0, 0.74, 2.0); lampe.rotation.x = 0.9; gruppe.add(lampe);
	const hecklicht = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.08), rot); hecklicht.position.set(0, 1.62, -6.42); gruppe.add(hecklicht);
	const links = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.14), rot); links.position.set(B / 2 + 0.01, 1.0, 0.4); gruppe.add(links);
	const rechts = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.14), gruen); rechts.position.set(-B / 2 - 0.01, 1.0, 0.4); gruppe.add(rechts);
	// Antikollisionslichter (Block 07.12.2026): rotes Blinklicht oben und unten auf dem Rumpf, weißes Doppelblitz-Blitzlicht am Leitwerk.
	// Das Blinken steuert dreheRotor (nur bei laufendem Rotor); jedes Material ist ein eigenes, damit die Fahrzeuglicht-Schalter sie nicht berühren.
	const blinkRot = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 0, roughness: 0.3 });
	const blinkWeiss = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 });
	const kugel = new THREE.SphereGeometry(0.075, 8, 6);
	for (const y of [2.1, 0.45]) { const k = new THREE.Mesh(kugel, blinkRot); k.position.set(0, y, y > 1 ? -1.35 : -0.9); gruppe.add(k); }
	for (const [x, y, z] of [[0, 2.57, -6.47], [0.74, 1.62, -5.5], [-0.74, 1.62, -5.5]]) { const k = new THREE.Mesh(kugel, blinkWeiss); k.position.set(x, y, z); k.scale.setScalar(x ? 0.7 : 1); gruppe.add(k); }
	const licht = { vorn: [weiss], hinten: [rot, gruen], ort: new THREE.Vector3(0, 0.6, 2.3), ziel: new THREE.Vector3(0, -7, 16) };

	gruppe.add(baueSchatten(3.2, 8.5));
	return { cockpit: baueCockpit(gruppe), gruppe, rotor, heck, scheibe, sitze, licht, blinkRot, blinkWeiss, beinraum: { weit: 0.67, tief: -0.18 }, handgriffe: [{ p: [0.68, 1.0, 0.82], d: [0, 0.41, 0.91], h: [-0.1, 1, -0.35] }, { p: [0.4, 1.25, 1.08], d: [0, 1, 0.25], h: [-0.2, -0.1, -1] }] }; // handgriffe: [linke, rechte] Hand des Piloten in Fahrzeugkoordinaten – p = Mitte der Stange, d = Richtung Daumen, h = Richtung Handgelenk (main.js haendeAmLenker)
}

// Ein Hubschrauber in der Welt. Platz 0 ist der Pilot.
export class Heli {
	// opt (optional, zweiter Hubschrauber): { baue: Modellbauer, spec: { typ, name, … }, flug: Flugwerte, kasten, egoDecke, kamAbstand, schildHoehe }
	constructor(id, scene, opt = {}) {
		this.id = id; this.istHeli = true; // id = feste Kennung im Netz
		this.spec = opt.spec || { typ: 'heli', name: 'Hubschrauber' };
		this.flug = opt.flug || FLUG_STANDARD;
		this.modell = (opt.baue || baueHeli)();
		this.gruppe = this.modell.gruppe;
		this.gruppe.rotation.order = 'YXZ';
		this.gruppe.visible = false;
		scene.add(this.gruppe);
		this.pos = new THREE.Vector3();
		this.richtung = 0; this.tempo = 0; this.lenkung = 0; this.neig = 0; this.wank = 0;
		this.vx = 0; this.vy = 0; this.vz = 0; this.drehrate = 0;
		this.rotor = 0;          // 0 = steht, 1 = volle Drehzahl
		this.amBoden = true;
		this.kasten = opt.kasten || { hl: 2.4, hb: 1.05, vz: -0.1 };   // Rumpf mit Kufen in der Draufsicht: Am Boden ist der Heli ein festes Hindernis (rammen.js)
		this.sitze = this.modell.sitze; this.sitzY = this.modell.sitzY ?? 1.0;
		this.plaetze = this.sitze.map(() => null); // wer wo sitzt (Spieler-Kennung oder null)
		this.ausstieg = 2.3; this.reichweite = 6; this.kamAbstand = opt.kamAbstand || 17; this.kamHoehe = 1.8; this.schildHoehe = opt.schildHoehe || 3.1;
		this.egoDecke = opt.egoDecke ?? 1.9; // höchste Augenhöhe in der Ego-Sicht (Kanzeldach)
		this.zielPos = null; this.zielQuat = new THREE.Quaternion();
		this.licht = this.modell.licht;
		registriereFahrzeug(this);
	}
	get fahrer() { return this.plaetze[0]; }
	set fahrer(id) { this.plaetze[0] = id || null; }

	stelle(x, y, z, richtung = 0) {
		this.pos.set(x, y, z); this.richtung = richtung; this.tempo = 0; this.neig = 0; this.wank = 0;
		this.vx = this.vy = this.vz = 0; this.rotor = 0; this.amBoden = true;
		this.zielPos = null; this.uebernimm(); this.gruppe.visible = true;
	}

	uebernimm() {
		this.gruppe.position.copy(this.pos);
		this.gruppe.rotation.set(this.neig, this.richtung, this.wank);
	}

	// Der Heli verschwindet aus der Welt (nur geholte Helis): Formen und Farben wieder freigeben.
	entferne() {
		meldeFahrzeugAb(this); this.modell.cockpit?.entferne();
		this.gruppe.removeFromParent();
		this.gruppe.traverse(o => { if (o.isMesh && !o.userData.fleck) { o.geometry.dispose(); o.material.dispose(); } });
	}

	// Worauf würde der Heli an (x, z) aufsetzen? Gelände, Landeplatz oder ein Dach. null = Welt fehlt dort.
	grund(welt, x, z) {
		const g = welt.boden(x, z, this.pos.y, 3000); if (!g) return null;
		const h = welt.blockiert(x, z, 1.7, this.pos.y); // 14.12.: mit eigener Höhe (unter Tage zählen die Bäume und Häuser darüber nicht; Talwiese-Hangar)
		return h ? Math.max(g.y, Number.isFinite(h.oben) ? h.oben - 4 : g.y + 10) : g.y; // Haus: Dachhöhe · Baum: ca. 10 m
	}

	// Flugverhalten für den Heli, den der eigene Spieler fliegt (bewusst einfach, kein Simulator).
	// eingabe: { vor: -1..1, lenk: -1..1 (links positiv), hoch: -1..1 }
	fahre(dt, eingabe, welt) {
		const F = this.flug;
		this.hochTon = eingabe.hoch || 0; this.vorTon = eingabe.vor || 0; // Ton: Last fürs Rotorgeräusch
		this.rotor = Math.min(1, this.rotor + dt / F.hochfahren);
		const traegt = this.rotor > 0.95, fliegt = traegt && !this.amBoden;
		// Drehen um die Hochachse
		// Je schneller, desto weiter die Kurve: So bleibt der Heli auch bei 260 km/h ruhig steuerbar.
		const drehMax = F.drehSchwebe / (1 + Math.hypot(this.vx, this.vz) / F.vDreh);
		this.drehrate += ((fliegt ? eingabe.lenk * drehMax : 0) - this.drehrate) * Math.min(1, dt * 5);
		this.richtung += this.drehrate * dt;
		const sin = Math.sin(this.richtung), cos = Math.cos(this.richtung);
		// Vorwärts/rückwärts: Tempo gleitet zum Wunschtempo, seitliches Rutschen klingt ab
		let v = this.vx * sin + this.vz * cos, quer = this.vx * cos - this.vz * sin;
		const wunsch = fliegt ? eingabe.vor * (eingabe.vor > 0 ? F.vVor : F.vRueck) : 0;
		// In der Luft ist die Beschleunigung begrenzt (Trägheit): schneller werden mit F.aVor, langsamer werden mit F.aBrems
		let dv = (wunsch - v) * Math.min(1, dt * (fliegt ? 0.9 : 6));
		if (fliegt) { const grenze = (Math.abs(wunsch) > Math.abs(v) && wunsch * v >= 0 ? F.aVor : F.aBrems) * dt; dv = THREE.MathUtils.clamp(dv, -grenze, grenze); }
		v += dv;
		quer -= quer * Math.min(1, dt * (fliegt ? 2.5 : 6));
		this.vx = sin * v + cos * quer; this.vz = cos * v - sin * quer;
		// Steigen und sinken; ohne Eingabe schwebt der Heli auf der Stelle
		const wunschY = traegt ? eingabe.hoch * (eingabe.hoch > 0 ? F.vHoch : F.vRunter) : (this.amBoden ? 0 : -5);
		this.vy += (wunschY - this.vy) * Math.min(1, dt * 3);

		// Der Weg dieses Bildes in Teilstücken von höchstens 2 m prüfen: Bei 260 km/h sind es sonst bis 3,6 m am Stück (durch Bäume hindurch)
		const teile = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vz) * dt / 2));
		let nx = this.pos.x, nz = this.pos.z, unten = 0;
		for (let i = 0; i < teile; i++) {
			const tx = nx + this.vx * dt / teile, tz = nz + this.vz * dt / teile;
			unten = this.grund(welt, tx, tz);
			// Hauswand, Baum oder Steilhang im Weg: abprallen und stehen bleiben
			if (unten === null || unten > this.pos.y + 0.6) {
				this.vx *= -0.3; this.vz *= -0.3; v *= -0.3;
				unten = this.grund(welt, nx, nz) ?? this.pos.y;
				break;
			}
			nx = tx; nz = tz;
		}
		let ny = Math.min(this.pos.y + this.vy * dt, unten + F.maxHoehe);
		{ const dk = welt.decke?.(nx, nz, this.pos.y); if (dk !== undefined && ny > dk - 3) { ny = Math.max(unten, Math.min(ny, dk - 3)); this.vy = Math.min(0, this.vy); } } // 14.12.: Hallendecke bzw. geschlossene Luke über dem Hubschrauber (Talwiese-Hangar)
		if (ny <= unten) { ny = unten; if (this.vy <= 0) this.amBoden = true; this.vy = Math.max(0, this.vy); }
		else if (ny > unten + 0.05) this.amBoden = false;
		this.pos.set(nx, ny, nz);
		this.tempo = Math.hypot(this.vx, this.vz);
		// Schräglage: Nase runter beim Vorwärtsflug, in die Kurve legen
		const k = Math.min(1, dt * 4);
		this.neig += ((this.amBoden ? 0 : v / F.vVor * F.nase + (wunsch - v) / F.vVor * 0.12) - this.neig) * k;
		this.wank += ((this.amBoden ? 0 : -this.drehrate * (0.08 + 1.1 * Math.abs(v) / F.vVor)) - this.wank) * k;
		this.uebernimm();
		this.dreheRotor(dt);
	}

	// Für Helis, die jemand anderes fliegt oder die leer stehen.
	folge(dt, welt) {
		if (this.zielPos) { // Vorausrechnung statt Treppe (netzlage.js): Copilot und Zuschauer sehen den Heli ruckelfrei
			const e = netzLage.folge(this, dt);
			this.pos.copy(this.gruppe.position);
			if (e) { this.neig = e.x; this.richtung = e.y; this.wank = e.z; } // Kamera (Ego-Gier, Rollen) folgt dem Modell, nicht den Meldungen
		}
		if (!this.fahrer) {
			this.rotor = Math.max(0, this.rotor - dt / 6); // Motor aus: Rotor läuft aus
			// Abgestellt: auf den Boden stellen, wie er hier geladen ist (ferne Kacheln kennen nur grobe Höhen)
			if (this.amBoden && welt) { const y = this.grund(welt, this.pos.x, this.pos.z); if (y !== null) { this.pos.y = y; this.gruppe.position.y = y; } }
		}
		this.dreheRotor(dt);
	}

	// Gastgeber: Ein Heli, dessen Pilot mitten im Flug verschwunden ist, sinkt langsam zu Boden.
	sinke(dt, welt) {
		if (this.zielPos) { this.gruppe.position.copy(this.zielPos); this.gruppe.quaternion.copy(this.zielQuat); this.zielPos = null; }
		this.uebernimmAusModell();
		const unten = this.grund(welt, this.pos.x, this.pos.z) ?? this.pos.y;
		this.pos.y = Math.max(unten, this.pos.y - 5 * dt);
		if (this.pos.y <= unten) this.amBoden = true;
		this.neig *= 1 - Math.min(1, dt * 3); this.wank *= 1 - Math.min(1, dt * 3);
		this.uebernimm();
	}

	dreheRotor(dt) {
		const m = this.modell;
		m.rotor.rotation.y += this.rotor * dt * (m.rotorTempo || 26);
		m.heck.rotation.x += this.rotor * dt * 55;
		m.scheibe.material.opacity = this.rotor * 0.28;
		// Antikollisionslichter blinken, solange der Motor läuft (Rot: kurzer Blitz alle 1,3 s; Weiß: Doppelblitz jede Sekunde)
		const t = performance.now(), an = this.rotor > 0.25;
		const tr = t % 1300, tw = t % 1000;
		m.blinkRot.emissiveIntensity = an && tr < 140 ? 6 : 0.04;
		m.blinkWeiss.emissiveIntensity = an && (tw < 55 || (tw > 170 && tw < 225)) ? 8 : 0.04;
	}

	// Lage als kurze Zahlenliste fürs Netz (ro = Rotor-Drehzahl, b = steht am Boden)
	lage() { return this.alsLage(this.gruppe.position, this.gruppe.quaternion); }
	lageZiel() { if (!this.zielPos) return this.lage(); netzLage.rechne(this); return { ...this.alsLage(this.zielPos, this.zielQuat, true), ...netzLage.zielFelder(this) }; }
	// v = Geschwindigkeit, g = Drehrate (für die Vorausrechnung bei den anderen, netzlage.js)
	alsLage(p, q, ohneV = false) {
		return { p: [r2(p.x), r2(p.y), r2(p.z)], q: [r4(q.x), r4(q.y), r4(q.z), r4(q.w)], s: r2(this.tempo), d: r4(this.richtung), ro: r2(this.rotor), b: this.amBoden ? 1 : 0,
			...(ohneV || this.amBoden ? null : netzLage.bewegungsFelder(this.vx, this.vy, this.vz, this.drehrate)) };
	}

	setzeLage(l, sofort = false) {
		netzLage.merke(this, l, sofort);
		this.tempo = l.s || 0;
		this.rotor = THREE.MathUtils.clamp(+l.ro || 0, 0, 1); this.amBoden = l.b !== 0;
		if (sofort || !this.gruppe.visible) {
			this.gruppe.position.copy(this.zielPos); this.gruppe.quaternion.copy(this.zielQuat); this.pos.copy(this.zielPos);
			this.gruppe.visible = true;
		}
	}

	// Beim Übernehmen des Steuers: Lage aus dem Modell zurück in die Flugwerte
	uebernimmAusModell() {
		this.pos.copy(this.gruppe.position);
		const e = new THREE.Euler().setFromQuaternion(this.gruppe.quaternion, 'YXZ');
		this.richtung = e.y; this.neig = e.x; this.wank = e.z;
		this.vx = this.vy = this.vz = 0; this.drehrate = 0;
		this.gruppe.rotation.order = 'YXZ';
	}
}

// Der Landeplatz: Betonfläche mit „H“ im Kreis, Randlampen und Windsack.
export class Landeplatz {
	constructor(scene) {
		const L = LANDEPLATZ, seite = L.halb * 2;
		this.gruppe = new THREE.Group();
		this.gruppe.position.set(L.x, 0, L.z); this.gruppe.rotation.y = L.drehung;
		this.gruppe.visible = false;
		this.oben = null; this.zuletzt = -1e9;
		this.sin = Math.sin(L.drehung); this.cos = Math.cos(L.drehung);

		const beton = new THREE.MeshStandardMaterial({ color: 0x8f8f8a, roughness: 1 });
		const platte = new THREE.Mesh(new THREE.BoxGeometry(seite, 1.4, seite), beton);
		platte.position.y = -0.7; platte.receiveShadow = true; platte.userData.keinSchatten = true; this.gruppe.add(platte);
		// Markierung: Kreis und H, auf eine Leinwand gemalt
		const c = document.createElement('canvas'); c.width = c.height = 512;
		const x = c.getContext('2d');
		x.fillStyle = '#93938e'; x.fillRect(0, 0, 512, 512);
		for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},0.05)`; x.fillRect(Math.random() * 512, Math.random() * 512, 3, 3); }
		x.strokeStyle = '#6f6f6b'; x.lineWidth = 2; // Fugen der Betonplatten
		for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, 512); x.moveTo(0, i * 128); x.lineTo(512, i * 128); x.stroke(); }
		x.strokeStyle = '#f2f2ee'; x.lineWidth = 12; x.strokeRect(10, 10, 492, 492);
		x.strokeStyle = '#f4c20d'; x.lineWidth = 16; x.beginPath(); x.arc(256, 256, 176, 0, Math.PI * 2); x.stroke();
		x.fillStyle = '#f2f2ee'; x.fillRect(176, 150, 34, 212); x.fillRect(302, 150, 34, 212); x.fillRect(176, 239, 160, 34);
		const bild = new THREE.CanvasTexture(c); bild.colorSpace = THREE.SRGBColorSpace; bild.anisotropy = 8;
		const flaeche = new THREE.Mesh(new THREE.PlaneGeometry(seite, seite), new THREE.MeshStandardMaterial({ map: bild, roughness: 0.95 }));
		flaeche.rotation.x = -Math.PI / 2; flaeche.position.y = 0.012; flaeche.receiveShadow = true; flaeche.userData.keinSchatten = true; this.gruppe.add(flaeche);
		// Randlampen an den Ecken
		const gelb = new THREE.MeshStandardMaterial({ color: 0xffd34a, emissive: 0xffc21a, emissiveIntensity: 0.8 });
		for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
			const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 8), gelb); l.position.set(a * (L.halb - 0.5), 0.11, b * (L.halb - 0.5)); this.gruppe.add(l);
		}
		// Windsack an einer Ecke
		const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 6, 8), new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.6 }));
		mast.position.set(L.halb + 1.5, 3, L.halb + 1.5); this.gruppe.add(mast);
		const s = document.createElement('canvas'); s.width = 64; s.height = 8;
		const sx = s.getContext('2d'); for (let i = 0; i < 4; i++) { sx.fillStyle = i % 2 ? '#f4f4f0' : '#f26a1b'; sx.fillRect(i * 16, 0, 16, 8); }
		const streifen = new THREE.CanvasTexture(s); streifen.colorSpace = THREE.SRGBColorSpace;
		const sackGeo = new THREE.CylinderGeometry(0.4, 0.15, 2.4, 14, 1, true); sackGeo.rotateZ(Math.PI / 2); sackGeo.translate(1.2, 0, 0);
		// die Streifen sollen entlang des Sacks wechseln: Textur-Achsen tauschen
		const uv = sackGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getY(i), uv.getX(i));
		this.sack = new THREE.Mesh(sackGeo, new THREE.MeshStandardMaterial({ map: streifen, roughness: 0.9, side: THREE.DoubleSide }));
		this.sack.position.set(L.halb + 1.5, 5.75, L.halb + 1.5); this.sack.rotation.z = -0.22; this.gruppe.add(this.sack);
		scene.add(this.gruppe);
	}

	// Oberkante der Betonfläche an (x, z), oder null neben dem Platz.
	hoehe(x, z) {
		if (this.oben === null) return null;
		const dx = x - LANDEPLATZ.x, dz = z - LANDEPLATZ.z;
		const lx = dx * this.cos - dz * this.sin, lz = dx * this.sin + dz * this.cos;
		return Math.abs(lx) <= LANDEPLATZ.halb && Math.abs(lz) <= LANDEPLATZ.halb ? this.oben : null;
	}

	// Einmal pro Bild: Die Platte liegt auf dem höchsten Geländepunkt darunter (wird nachgestellt, sobald die Kachel geladen ist).
	update(jetzt, welt) {
		if (jetzt - this.zuletzt > 1000) {
			this.zuletzt = jetzt;
			const L = LANDEPLATZ; let max = -Infinity;
			for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
				const lx = a * L.halb, lz = b * L.halb;
				const g = welt.boden(L.x + lx * this.cos + lz * this.sin, L.z - lx * this.sin + lz * this.cos, 0, 3000);
				if (g) max = Math.max(max, g.y);
			}
			if (Number.isFinite(max)) { this.oben = max + 0.06; this.gruppe.position.y = this.oben; this.gruppe.visible = true; }
		}
		this.sack.rotation.y = 0.6 + Math.sin(jetzt / 900) * 0.18 + Math.sin(jetzt / 370) * 0.05;
	}
}

const r2 = v => Math.round(v * 100) / 100;
const r4 = v => Math.round(v * 10000) / 10000;
