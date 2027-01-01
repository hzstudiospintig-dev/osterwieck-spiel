// Das Motorrad: Stark Varg (Elektro-Motocross) in zwei Farben, Grau und Weiß. Gebaut aus einfachen Formen wie die Autos
// (kein fremdes Modell, kein echtes Markenlogo; Plakette auf der Nummerntafel abgewandelt). Fahrtrichtung ist +Z, links ist +X.
// Ein Moto ist ein Auto mit anderer Fahrphysik (class Moto extends Auto): Netz, Rammen, Einsteigen, Licht und Hupe laufen
// über dieselbe Schnittstelle wie bei den Autos. Neu hier: Schräglage in Kurven und der Wheelie (Vorderrad hoch).
// Art-Nummern im Netz und im Fahrzeug-Menü: Autos 0 … FUHRPARK.length − 1, Hubschrauber = FUHRPARK.length, Motorräder danach
// (MOTO_ART0, MOTO_ART0 + 1). Hinten anfügen, nie umsortieren.
import * as THREE from 'three';
import { Auto, FUHRPARK, kennzeichen, LICHT_AUS, profilKoerper } from './autos.js';
import { baueSchatten } from './figur.js';
import { strauchTon } from './ton.js'; // Ton: Rascheln im Busch
import { DETAIL_WEITE } from './fahrzeuge/karosserie.js';
import { gleite } from './fahrzeuge/wand.js';
import { setzeUntergrund, rauheit } from './fahrzeuge/untergrund.js';
import { fahrwerk, bodenwelle } from './fahrzeuge/fahrwerk.js'; // Federung, Hüpfen, Sprünge

export const MOTO_ART0 = FUHRPARK.length + 1;

// Datenblatt im „50-PS-Modus“ (Werte aus dem Gedächtnis, nicht nachgeschlagen):
// kw = Leistung, kg = Gewicht ohne Fahrer, vmax = Höchsttempo in km/h (abgeregelt), null100 = Sekunden auf 100 km/h.
// Seit 15.12.2026 (Wunsch): Mit Enduro-Rädern (Stollenreifen, Speichenräder) 135 km/h, mit Supermoto-Rädern (glatte Straßenreifen, breite Gussräder) 167 km/h.
const VARG_TECHNIK = { motor: 'Elektro, 37 kW (50-PS-Modus), Riemenantrieb · Enduro-Räder', kw: 37, kg: 118, vmax: 135, abgeregelt: true, null100: 3.3, cwA: 0.42 };
const VARG_SUPERMOTO = { motor: 'Elektro, 37 kW (50-PS-Modus), Riemenantrieb · Supermoto-Räder', kw: 37, kg: 118, vmax: 167, abgeregelt: true, null100: 3.1, cwA: 0.4 };
export const MOTOS = [
	{ modell: 'varg', name: 'Stark Varg grau', farbe: 0x7d848b, kz: 'HZ OW 109', antrieb: 'heck', fahr: { zug: 12 }, technik: VARG_TECHNIK },
	{ modell: 'varg', name: 'Stark Varg weiß', farbe: 0xeeeeea, kz: 'HZ OW 110', antrieb: 'heck', fahr: { zug: 12 }, technik: VARG_TECHNIK },
	// Supermoto-Bereifung (Art-Nummern hinter den Hof-Autos, siehe main.js MOTO2_ART0)
	{ modell: 'varg', reifen: 'supermoto', name: 'Stark Varg Supermoto grau', farbe: 0x7d848b, kz: 'HZ OW 111', antrieb: 'heck', fahr: { zug: 12 }, technik: VARG_SUPERMOTO },
	{ modell: 'varg', reifen: 'supermoto', name: 'Stark Varg Supermoto weiß', farbe: 0xeeeeea, kz: 'HZ OW 112', antrieb: 'heck', fahr: { zug: 12 }, technik: VARG_SUPERMOTO },
];

// ---------- Fahrverhalten: alle Werte zum Nachstimmen ----------
// Lenken: Das Motorrad folgt einer Wunsch-Gierrate (rad/s). Im Stand gar nicht (es steht auf der Stütze und kippt nicht),
// langsam sehr eng, schnell ruhig und stabil. Die Schräglage ergibt sich daraus: tan(Winkel) = Tempo × Gierrate / g.
export const LENKEN = {
	// Seit 15.12.2026 (Wunsch: „lenkbar nur unter 30–40 km/h“): echte Vorderradlenkung (Fahrradmodell: Gierrate = Tempo · tan(Lenkwinkel) / Radstand)
	// UND Schräglage. Der Lenkwinkel nimmt mit dem Tempo ab, wird aber nie null; bei hohem Tempo begrenzt die Haftung (Schräglage) die Kurve.
	D0: 0.62,        // rad: Lenkwinkel im Schritttempo (≈ 36°, Kreis von 2,2 m)
	V_D: 9,          // m/s: bei diesem Tempo ist der Lenkwinkel schon deutlich kleiner (Dämpfung ∝ 1 / (1 + (v/V_D)^1,5))
	A_QUER: 17.5,    // m/s²: so viel Seitenkraft halten die Stollenreifen (1,8 g; 15.12. nachgebessert: bei 130 km/h waren es nur 18°/s, jetzt ≈ 25°/s, bei 90 km/h 38°/s)
	V_STAB: 110,     // m/s: sanfte Dämpfung der Wunsch-Gierrate bei sehr hohem Tempo (stabil, aber nicht träge)
	K_FOLGE: 12,     // 1/s: wie schnell die Gierrate dem Wunsch folgt
	LEHN_MAX: 0.95,  // rad: größte Schräglage (≈ 54°)
	LEHN_FOLGE: 10,  // 1/s: wie schnell sich das Motorrad hinlegt bzw. aufrichtet
};

// Wheelie: Winkel des Vorderrads über dem Boden θ (rad, 0 = beide Räder am Boden). Modell: θ'' = Heben − Schwerkraft − Dämpfung · θ'.
// Heben = Gas · Tempofaktor + Gasstoß + Ziehen − Drücken − Bremse. SEIT 07.12.2026 (Wunsch): Gas allein hebt das Vorderrad nicht von selbst
// hoch. Ein Gasstoß gibt nur einen kleinen, kurzen Ruck (wenige Grad, RUCK bis RUCK_BIS), danach sinkt das Rad zurück. Das Gas trägt
// einen Wheelie erst, wenn der Fahrer aktiv zieht (Pfeil runter, S + Gas, Stick zurück, Knopf „Wheelie“) oder das Vorderrad schon
// über GAS_AB Grad oben ist (z. B. nach einer Landung auf dem Hinterrad); dann gilt alles wie zuvor.
// Die Schwerkraft zieht das Vorderrad am stärksten am Boden
// herunter, im Bereich der Balance (um 52°) kaum noch; darüber kippt das Motorrad nach hinten (Schwerkraft schiebt weiter hoch).
// Alle Beschleunigungen in rad/s², Winkel in Grad (werden unten umgerechnet).
export const WHEELIE = {
	GAS_HEBT: 8,         // Heben bei vollem Gas und niedrigem Tempo
	V_VOLL: 9,           // m/s (≈ 32 km/h): bis hier hebt Gas voll, darüber wird es schwächer
	V_AUS: 25,           // m/s (≈ 90 km/h): ab hier wirkt Gas nur noch mit GAS_MIN
	GAS_MIN: 0.3,        // kleinster Tempofaktor des Gases (bei hohem Tempo)
	GAS_TRAEGE: 0.15,    // s: das Gas wirkt etwas verzögert aufs Heben (macht Tastatur-Tippen gutmütiger)
	RUCK: 12,            // kurzes Heben bei einem Gas-Sprung (von wenig auf viel Gas): nur ein kleiner Ruck, hebt das Vorderrad nur um ca. 2–3° (Wunsch 07.12.)
	RUCK_TAU: 0.3,       // s: so schnell vergisst das Motorrad das frühere Gas (Gas-Sprung = jetziges Gas minus das gemittelte)
	RUCK_V0: 14,         // m/s (≈ 50 km/h): bis hier wirkt der Gas-Sprung voll
	RUCK_V1: 25,         // m/s (≈ 90 km/h): darüber wirkt er gar nicht mehr
	RUCK_BIS: 4,         // Grad: bis hierher wirkt der Gas-Sprung (nimmt nach oben ab) – mehr als wenige Grad schafft Gas allein nicht
	GAS_AB: 5,           // Grad: ab hier trägt das Gas das Vorderrad auch ohne Ziehen (voll bei GAS_AB + GAS_RAMPE); darunter nur beim Ziehen
	GAS_RAMPE: 3,        // Grad: Übergang von „Gas hebt nicht“ zu „Gas hält den Wheelie“
	ZUG: 7,              // Stick zurück bzw. Pfeil runter / S mit Gas: zieht das Vorderrad hoch
	DRUCK: 9,            // Stick nach vorn bzw. Pfeil hoch: drückt es hinunter
	BREMSE: 7,           // Bremse (Hinterradbremse zählt 0,8): holt das Vorderrad herunter
	DAEMPF: 6.5,           // 1/s: Dämpfung der Drehung (größer = träger, gutmütiger)
	BODEN: 6,            // Schwerkraft am Boden: so viel Heben braucht es, um das Vorderrad überhaupt zu lösen (0,75 × GAS_HEBT)
	T1: 12, G_T1: 2.2,   // bei T1 Grad ist die Schwerkraft nur noch G_T1 (das Vorderrad ist aus dem Gröbsten heraus)
	BALANCE: 52, G_BAL: 3,   // ab hier steigt die Gegenkraft wieder: Vollgas allein pendelt sich bei ca. 65° ein (Wunsch 05.12.: nicht zu empfindlich)
	KIPP: 76,            // Grad: darüber kippt es nach hinten, der Fahrer wird abgeworfen
	G_KIPP: 13.5,        // Gegenkraft bei KIPP: nur Vollgas + Zurückziehen zusammen (≈15) kommt darüber – und auch das erst nach 1–2 s
	LANDUNG: 1.6,        // rad/s: schneller als das zurück auf den Boden gibt Rums und Kamerawackeln
};
const RAD = Math.PI / 180;
const W = WHEELIE;
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
const G = 9.81, ROLL = 0.012 * G, V_RUECK = 6;
// Schwerkraft am Vorderrad über dem Winkel (stückweise linear, siehe WHEELIE)
function schwerkraft(t) {
	const t1 = W.T1 * RAD, tb = W.BALANCE * RAD, tk = W.KIPP * RAD;
	if (t <= t1) return W.BODEN + (W.G_T1 - W.BODEN) * t / t1;
	if (t <= tb) return W.G_T1 + (W.G_BAL - W.G_T1) * (t - t1) / (tb - t1);
	return W.G_BAL + (W.G_KIPP - W.G_BAL) * (t - tb) / (tk - tb);
}

// ---------- Modell ----------
// Maße in Metern: Radstand 1,48 · Sitzhöhe 0,96 · Lenker 1,19 hoch und 0,80 breit · Räder 21" vorn und 18" hinten.
const ACHSE_V = { z: 0.74, y: 0.35 }, ACHSE_H = { z: -0.74, y: 0.335 };
const KOPF = { z: 0.36, y: 1.06 };           // Lenkkopf
const GABEL_WINKEL = 28 * RAD;               // Gabelwinkel zur Senkrechten
const SITZ = { x: 0, z: -0.1 };              // Hüfte des Fahrers
const SITZ_Y = 1.06;                         // Höhe der Hüfte (Sitzbank 0,96)
const LENKER = { z: 0.3, y: 1.19, breit: 0.8 };

let lager = null;
const matte = (farbe, rau, metall = 0) => new THREE.MeshStandardMaterial({ color: farbe, roughness: rau, metalness: metall, side: THREE.DoubleSide });
const tmp = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() };

// Sammelt Formen nach Material und verschmilzt sie zu je einem Gitter. Position und Drehung (rx, ry, rz) wie in three.js.
class Sammler {
	constructor() { this.liste = {}; this.dreiecke = 0; }
	// geo: fertige Form · key: Material
	form(key, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
		const g = geo.index ? geo.toNonIndexed() : geo.clone();
		tmp.m.compose(tmp.p.set(x, y, z), tmp.q.setFromEuler(tmp.e.set(rx, ry, rz, 'YXZ')), tmp.s.set(sx, sy, sz));
		g.applyMatrix4(tmp.m);
		(this.liste[key] ||= []).push(g);
		return this;
	}
	kiste(key, b, h, t, x, y, z, rx = 0, ry = 0, rz = 0) { return this.form(key, new THREE.BoxGeometry(b, h, t), x, y, z, rx, ry, rz); }
	// Rohr zwischen zwei Punkten (z, y) bei Seite x (und optional x2 am anderen Ende)
	rohr(key, x, p, q, r, seiten = 6, x2 = x) {
		tmp.a.set(x, p[1], p[0]); tmp.b.set(x2, q[1], q[0]);
		const d = tmp.b.clone().sub(tmp.a), l = d.length(), geo = new THREE.CylinderGeometry(r, r, l, seiten, 1);
		const mitte = tmp.a.clone().add(tmp.b).multiplyScalar(0.5);
		tmp.q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
		const g = geo.toNonIndexed(); g.applyMatrix4(tmp.m.compose(mitte, tmp.q, tmp.s.set(1, 1, 1)));
		(this.liste[key] ||= []).push(g);
		return this;
	}
	// Zylinder, Achse entlang x
	walze(key, r, laenge, x, y, z, seiten = 10, offen = false) {
		return this.form(key, new THREE.CylinderGeometry(r, r, laenge, seiten, 1, offen), x, y, z, 0, 0, Math.PI / 2);
	}
	// Seitenprofil (Punkte { z, y }) auf die Breite b gezogen, Mitte bei x = 0
	profil(key, punkte, b, rund = 0.01) { return this.form(key, profilKoerper(punkte, b, null, rund).geometry); }
	// Alles vom Material key zu einem Gitter (nur Ort und Normale)
	fertig(key, mat4) {
		const gs = this.liste[key]; if (!gs?.length) return null;
		let n = 0; for (const g of gs) n += g.attributes.position.count;
		const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
		let o = 0;
		for (const g of gs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
		if (mat4) { geo.applyMatrix4(mat4); }
		this.dreiecke += n / 3;
		return geo;
	}
}

// Rad mit Stollenreifen: Reifen (jeder zweite Abschnitt ein Stollen), Felge, Nabe und Speichen. nah = fein, sonst grob.
function baueRad(R, rimR, breite, nah, slick = false) {
	const s = new Sammler(), tube = (R - rimR) / 2, tub = nah ? 32 : 14;
	const torus = new THREE.TorusGeometry(R - tube, tube, nah ? 6 : 5, tub);
	if (nah && !slick) { // Stollen: jeder zweite Abschnitt des Reifens wächst nach außen, dazwischen Rillen
		const pos = torus.attributes.position, nor = torus.attributes.normal;
		for (let j = 0; j <= 6; j++) for (let i = 0; i <= tub; i++) {
			const k = j * (tub + 1) + i, schulter = j === 1 || j === 5, d = (i + (schulter ? 1 : 0)) % 2 ? (schulter ? 0.02 : 0.024) : -0.006; // Schachbrett-Stollen: Mitte und Schulter versetzt (nach Foto der Stark Varg)
			pos.setXYZ(k, pos.getX(k) + nor.getX(k) * d, pos.getY(k) + nor.getY(k) * d, pos.getZ(k) + nor.getZ(k) * d);
		}
	}
	s.form('gummi', torus, 0, 0, 0, 0, Math.PI / 2, 0, 1, 1, breite / (2 * tube));
	s.walze('metall', rimR + 0.004, breite * 0.78, 0, 0, 0, nah ? 18 : 10, true);
	if (nah && slick) { // Supermoto: glatter Straßenreifen, breite Gussfelge mit sechs kräftigen Speichen in Gold
		s.walze('metall', 0.04, 0.12, 0, 0, 0, 10);
		for (let i = 0; i < 3; i++) s.kiste('gold', 0.03, rimR * 2 - 0.02, 0.035, 0, 0, 0, i / 3 * Math.PI, 0, 0);
		s.walze('gold', rimR - 0.004, breite * 0.9, 0, 0, 0, 22, true);
	} else if (nah) {
		s.walze('metall', 0.034, 0.1, 0, 0, 0, 8);
		// Speichenrad: 36 dünne Speichen (18 Durchmesser, abwechselnd links/rechts versetzt wie die Speichenflansche), Bremsscheibe am Hinterrad kommt vom Aufrufer
		for (let i = 0; i < 18; i++) s.kiste('metall', 0.004, rimR * 2 - 0.03, 0.004, i % 2 ? 0.022 : -0.022, 0, 0, i / 18 * Math.PI, 0, 0);
	} else s.walze('metall', rimR * 0.5, breite * 0.5, 0, 0, 0, 6);
	return s;
}

// Baut das 3D-Modell eines Motorrads. Rückgabe wie bei baueKarosserie (autos.js) – dieselbe Schnittstelle für Auto und Moto.
export function baueMotoModell(spec) {
	if (!lager) {
		lager = {
			schwarz: matte(0x16171a, 0.65, 0.2), gummi: matte(0x0b0b0c, 0.95), metall: matte(0xb9bfc5, 0.35, 0.45), feder: matte(0xd9730d, 0.5, 0.3),
			sitz: matte(0x101113, 0.9), gold: matte(0xb08a2e, 0.35, 0.8),
		};
	}
	const lackMat = matte(spec.farbe, 0.42, 0.1);
	const nah = new Sammler(), fern = new Sammler(), vorn = new Sammler(), vornFern = new Sammler();
	const AV = ACHSE_V, AH = ACHSE_H, K = KOPF;
	const dz = Math.sin(GABEL_WINKEL), dy = -Math.cos(GABEL_WINKEL); // Richtung der Gabel (z, y), von oben nach unten
	const gabelPunkt = t => [K.z + dz * t, K.y + dy * t];            // Punkt auf der Gabelachse im Abstand t vom Lenkkopf

	// ----- starre Teile (Rahmen, Akku, Motor, Schwinge, Verkleidung, Sitz) -----
	for (const s of [-1, 1]) {
		const x = s * 0.07;
		nah.rohr('schwarz', x, [K.z, K.y - 0.02], [-0.1, 0.9], 0.022).rohr('schwarz', x, [-0.1, 0.9], [-0.3, 0.5], 0.022); // Hauptrohr
		nah.rohr('schwarz', x, [-0.1, 0.9], [-0.62, 0.88], 0.016);                                                         // Heckrahmen
		nah.rohr('schwarz', x, [K.z - 0.03, K.y - 0.1], [0.16, 0.42], 0.02).rohr('schwarz', x, [0.16, 0.42], [-0.22, 0.34], 0.02); // Unterzug
		nah.rohr('metall', s * 0.098, [-0.3, 0.47], [AH.z, AH.y], 0.034, 8);                                               // Schwinge (Alu, kräftig)
		nah.kiste('metall', 0.07, 0.02, 0.11, s * 0.235, 0.385, -0.02);                                                     // Fußraste
		nah.kiste('schwarz', 0.17, 0.02, 0.03, s * 0.15, 0.39, -0.04);                                                      // Rastenhalter
		fern.rohr('schwarz', x, [K.z, K.y - 0.02], [-0.3, 0.5], 0.03, 4).rohr('schwarz', x, [-0.1, 0.9], [-0.62, 0.88], 0.02, 4).rohr('schwarz', s * 0.088, [-0.3, 0.47], [AH.z, AH.y], 0.028, 4);
	}
	nah.kiste('schwarz', 0.2, 0.025, 0.06, 0, 0.465, -0.58);                                                                // Quertraverse der Schwinge
	// Akku (der große schwarze Block im Rahmen) mit Deckel in Wagenfarbe, Motor mit Endkappen, Unterfahrschutz
	nah.kiste('schwarz', 0.22, 0.46, 0.5, 0, 0.62, 0.06).kiste('metall', 0.2, 0.02, 0.5, 0, 0.39, 0.06);
	nah.walze('schwarz', 0.1, 0.26, 0, 0.44, -0.24, 12).walze('metall', 0.105, 0.31, 0, 0.44, -0.2, 16);
	nah.kiste('metall', 0.16, 0.014, 0.58, 0, 0.25, 0.0, 0.05);
	fern.kiste('schwarz', 0.22, 0.46, 0.5, 0, 0.62, 0.06).walze('schwarz', 0.1, 0.26, 0, 0.44, -0.24, 6);
	// Federbein (Feder orange, Dämpfer schwarz) vom Heck zur Schwinge
	nah.rohr('feder', 0, [-0.14, 0.93], [-0.36, 0.5], 0.03, 8).rohr('schwarz', 0, [-0.36, 0.5], [-0.28, 0.66], 0.016).rohr('schwarz', 0, [-0.14, 0.93], [-0.2, 0.82], 0.016);
	fern.rohr('feder', 0, [-0.14, 0.93], [-0.36, 0.5], 0.03, 4);
	// Verkleidung in Wagenfarbe: seitliche Spoiler, Tankdeckel (Akkudeckel), Heck, vorderes Schutzblech
	for (const s of [-1, 1]) {
		const profilSeite = [{ z: 0.4, y: 1.04 }, { z: 0.2, y: 1.02 }, { z: -0.02, y: 0.97 }, { z: -0.2, y: 0.9 }, { z: -0.2, y: 0.6 }, { z: 0.12, y: 0.66 }, { z: 0.32, y: 0.82 }];
		const g = profilKoerper(profilSeite, 0.05, null, 0.008).geometry;
		nah.form('lack', g, s * 0.135, 0, 0); fern.form('lack', g, s * 0.135, 0, 0);
	}
	const deckel = profilKoerper([{ z: 0.36, y: 1.03 }, { z: 0.1, y: 1.07 }, { z: -0.12, y: 1.0 }, { z: -0.12, y: 0.9 }, { z: 0.3, y: 0.98 }], 0.2, null, 0.012).geometry;
	nah.form('lack', deckel); fern.form('lack', deckel);
	const heck = profilKoerper([{ z: -0.5, y: 0.97 }, { z: -0.78, y: 0.99 }, { z: -0.97, y: 1.03 }, { z: -0.97, y: 0.99 }, { z: -0.78, y: 0.9 }, { z: -0.45, y: 0.88 }], 0.14, null, 0.008).geometry; // Heck steigt nach hinten an (Foto)
	nah.form('lack', heck); fern.form('lack', heck);
	// Sitzbank: lang, schmal, schwarz
	const sitz = profilKoerper([{ z: 0.32, y: 0.98 }, { z: 0.2, y: 1.0 }, { z: -0.45, y: 0.97 }, { z: -0.6, y: 0.95 }, { z: -0.6, y: 0.88 }, { z: -0.3, y: 0.88 }, { z: 0.1, y: 0.9 }], 0.27, null, 0.03).geometry;
	nah.form('sitz', sitz); fern.form('sitz', sitz);
	// Kennzeichenhalter: Spritzschutz hinten, Halter und Rücklicht
	nah.rohr('schwarz', 0, [-0.8, 0.9], [-0.97, 0.84], 0.012, 5).kiste('schwarz', 0.3, 0.1, 0.012, 0, 0.84, -0.985, -0.18);
	// Skid-Teile des Hecks: Griff
	nah.rohr('schwarz', 0, [-0.35, 0.93], [-0.5, 0.95], 0.014, 5);

	// ----- lenkbarer Teil (Gabel, Lenker, Schutzblech, Nummerntafel, Scheinwerfer), in Wagen-Koordinaten gebaut -----
	for (const s of [-1, 1]) {
		const x = s * 0.1;
		vorn.rohr('gold', x, gabelPunkt(0.2), gabelPunkt(0.5), 0.022, 8).rohr('schwarz', x, gabelPunkt(0.45), gabelPunkt(0.805), 0.019, 8);
		vorn.rohr('schwarz', x, gabelPunkt(-0.12), gabelPunkt(0.22), 0.02, 5);
		vorn.kiste('schwarz', 0.04, 0.12, 0.07, s * 0.115, AV.y, AV.z); // Achsaufnahme
		// Bremssattel
		vorn.kiste('metall', 0.03, 0.06, 0.04, s * 0.085, AV.y + 0.12, AV.z - 0.05);
		vornFern.rohr('gold', x, gabelPunkt(0.05), gabelPunkt(0.805), 0.024, 4);
	}
	vorn.kiste('schwarz', 0.3, 0.04, 0.07, 0, K.y - 0.01, K.z - 0.02);  // Gabelbrücke unten
	vorn.kiste('schwarz', 0.3, 0.04, 0.07, 0, K.y + 0.1, K.z - 0.06);   // Gabelbrücke oben
	vorn.walze('metall', 0.15, 0.004, 0.04, AV.y, AV.z, 14);            // Bremsscheibe
	// Lenker: Mitte zu den Griffen, leicht nach hinten gezogen, mit Griffen und Hebeln
	const lm = [LENKER.z + 0.015, LENKER.y], le = [LENKER.z - 0.04, LENKER.y + 0.02];
	for (const s of [-1, 1]) {
		vorn.rohr('schwarz', 0, [K.z - 0.07, K.y + 0.1], lm, 0.014, 5, s * 0.1).rohr('schwarz', s * 0.1, lm, le, 0.011, 5, s * LENKER.breit / 2);
		vorn.walze('gummi', 0.017, 0.13, s * (LENKER.breit / 2 - 0.05), le[1], le[0], 8);
		vorn.kiste('metall', 0.012, 0.012, 0.13, s * (LENKER.breit / 2 - 0.15), le[1] - 0.005, le[0] + 0.07);
	}
	vornFern.kiste('schwarz', LENKER.breit, 0.03, 0.04, 0, LENKER.y, LENKER.z);
	// Schutzblech vorn (Bogen über dem Rad) und Nummerntafel
	const bogen = new THREE.CylinderGeometry(0.392, 0.392, 0.11, nah ? 9 : 6, 1, true, 0.15, 1.5);
	bogen.rotateZ(Math.PI / 2);
	const blech = new THREE.CylinderGeometry(0.392, 0.392, 0.11, 6, 1, true, 0.2, 1.4); blech.rotateZ(Math.PI / 2);
	nah.form('lack', bogen, 0, 0, 0); // wird unten ins Lenk-Gitter verschoben
	nah.liste.lack.pop();
	const lackVorn = new Sammler();
	lackVorn.form('lack', bogen, 0, AV.y, AV.z, -0.08, 0, 0);
	lackVorn.kiste('lack', 0.13, 0.012, 0.34, 0, AV.y + 0.375, AV.z + 0.3, -0.42); // lange Nase des Schutzblechs (Foto: ragt nach vorn und oben)
	const tafelRx = -GABEL_WINKEL, tafelP = gabelPunkt(0.2);
	lackVorn.kiste('lack', 0.24, 0.22, 0.014, 0, tafelP[1] + 0.02, tafelP[0] + 0.1, tafelRx);
	lackVorn.kiste('lack', 0.1, 0.012, 0.3, 0, K.y + 0.11, K.z - 0.12, 0.35);
	// Plakette auf der Nummerntafel (grafisch, kein Schriftzug, kein echtes Markenzeichen): dunkle Raute mit silbernem Querbalken
	// und einer kleinen Spitze nach oben – GTA-Stil. Liegt flach auf der Tafel (gleiche Neigung), ein Gitter mehr gibt es nicht
	// (Material schwarz bzw. metall, im lenkbaren Teil).
	{
		const nz = Math.cos(GABEL_WINKEL), ny = Math.sin(GABEL_WINKEL), cy = tafelP[1] + 0.02 + ny * 0.0085, cz = tafelP[0] + 0.1 + nz * 0.0085;
		vorn.kiste('schwarz', 0.07, 0.07, 0.003, 0, cy, cz, tafelRx, 0, Math.PI / 4);
		vorn.kiste('metall', 0.062, 0.012, 0.0035, 0, cy + ny * 0.0005 - nz * 0.0, cz + nz * 0.0005, tafelRx, 0, 0);
		vorn.kiste('metall', 0.012, 0.03, 0.0035, 0, cy + 0.012 * nz, cz - 0.012 * ny + nz * 0.0005, tafelRx, 0, 0);
	}
	const lackVornFern = new Sammler();
	lackVornFern.form('lack', blech, 0, AV.y, AV.z, -0.08, 0, 0);
	lackVornFern.kiste('lack', 0.13, 0.012, 0.34, 0, AV.y + 0.375, AV.z + 0.3, -0.42);
	lackVornFern.kiste('lack', 0.24, 0.22, 0.014, 0, tafelP[1] + 0.02, tafelP[0] + 0.1, tafelRx);

	// ----- Leuchten und Kennzeichen (eigene Materialien je Moto) -----
	const weiss = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3cc, emissiveIntensity: LICHT_AUS.vorn, roughness: 0.2, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -12 });
	const rot = new THREE.MeshStandardMaterial({ color: 0xa30d0d, emissive: 0xd01010, emissiveIntensity: LICHT_AUS.hinten, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -12 });
	const kzMat = kennzeichen(spec.kz);
	const lampeP = gabelPunkt(0.2);
	const lampe = new THREE.BoxGeometry(0.15, 0.08, 0.05);
	const lampeVorn = new Sammler().kiste('licht', 0.15, 0.08, 0.05, 0, lampeP[1] - 0.04, lampeP[0] + 0.115, tafelRx);
	const rueck = new THREE.BoxGeometry(0.1, 0.035, 0.02);

	// ----- Bau der Gitter und Gruppen -----
	const gruppe = new THREE.Group(), stufen = new THREE.LOD(), nahG = new THREE.Group(), fernG = new THREE.Group();
	const mesh = (geo, mat, keinSchatten = false) => { const m = new THREE.Mesh(geo, mat); if (keinSchatten) m.userData.keinSchatten = true; return m; };
	const matVon = { schwarz: lager.schwarz, gummi: lager.gummi, metall: lager.metall, feder: lager.feder, sitz: lager.sitz, gold: lager.gold, lack: lackMat };
	const aufbau = {};
	for (const key of Object.keys(nah.liste)) { const g = nah.fertig(key); if (g) { nahG.add(mesh(g, matVon[key], key !== 'lack' && key !== 'schwarz')); aufbau[key] = g; } }
	// Lenkteil: Alles in den Rahmen des Lenkkopfs umrechnen (Ursprung = Lenkkopf, y entlang der Lenkachse)
	const zuLenk = new THREE.Matrix4().makeRotationX(GABEL_WINKEL).multiply(new THREE.Matrix4().makeTranslation(0, -K.y, -K.z));
	const rahmen = new THREE.Group(); rahmen.position.set(0, K.y, K.z); rahmen.rotation.x = -GABEL_WINKEL;
	const lenkKern = new THREE.Group(); rahmen.add(lenkKern);
	for (const key of Object.keys(vorn.liste)) { const g = vorn.fertig(key, zuLenk); if (g) lenkKern.add(mesh(g, matVon[key], key !== 'schwarz')); }
	{ const g = lackVorn.fertig('lack', zuLenk); lenkKern.add(mesh(g, lackMat, true)); }
	{ const g = lampeVorn.fertig('licht', zuLenk); lenkKern.add(mesh(g, weiss, true)); }
	nahG.add(rahmen);
	// Räder (nah drehen sich; Mitte der Achse)
	const radV = new THREE.Group(), radH = new THREE.Group();
	const slick = spec.reifen === 'supermoto', rv = baueRad(AV.y, 0.267, slick ? 0.12 : 0.1, true, slick), rh = baueRad(AH.y, 0.228, slick ? 0.16 : 0.125, true, slick);
	for (const [r, g] of [[rv, radV], [rh, radH]]) for (const key of ['gummi', 'metall', 'gold']) { const geo = r.fertig(key); if (geo) g.add(mesh(geo, matVon[key], key !== 'gummi' || true)); }
	{ const p = new THREE.Vector3(0, AV.y, AV.z).applyMatrix4(zuLenk); radV.position.copy(p); lenkKern.add(radV); }
	radH.position.set(0, AH.y, AH.z); nahG.add(radH);
	// Rücklicht, Kennzeichen
	const rueckLicht = mesh(rueck, rot, true); rueckLicht.position.set(0, 0.975, -0.985); nahG.add(rueckLicht);
	const kzFlaeche = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.066), kzMat);
	kzFlaeche.position.set(0, 0.84, -0.99); kzFlaeche.rotation.set(-0.18, Math.PI, 0); kzFlaeche.userData.keinSchatten = true; nahG.add(kzFlaeche);

	// Fernmodell: Lack, alles Dunkle in einem Gitter, die Leuchten; Räder stehen
	const dunkelF = new Sammler();
	for (const key of ['schwarz', 'sitz']) for (const g of fern.liste[key] || []) (dunkelF.liste.schwarz ||= []).push(g);
	for (const g of fern.liste.feder || []) (dunkelF.liste.schwarz ||= []).push(g);
	for (const g of vornFern.liste.gold || []) (dunkelF.liste.schwarz ||= []).push(g);
	for (const g of vornFern.liste.schwarz || []) (dunkelF.liste.schwarz ||= []).push(g);
	for (const [R, rim, br, az, ay] of [[AV.y, 0.267, 0.1, AV.z, AV.y], [AH.y, 0.228, 0.125, AH.z, AH.y]]) {
		const r = baueRad(R, rim, br, false); const t = new THREE.Matrix4().makeTranslation(0, ay, az);
		for (const key of ['gummi', 'metall']) for (const g of r.liste[key] || []) (dunkelF.liste.schwarz ||= []).push(g.clone().applyMatrix4(t));
	}
	const lackF = new Sammler(); for (const g of fern.liste.lack || []) (lackF.liste.lack ||= []).push(g); for (const g of lackVornFern.liste.lack || []) (lackF.liste.lack ||= []).push(g);
	fernG.add(mesh(lackF.fertig('lack'), lackMat), mesh(dunkelF.fertig('schwarz'), lager.schwarz, true));
	fernG.add(mesh(new THREE.BoxGeometry(0.15, 0.08, 0.05), weiss, true).translateY(1.03).translateZ(0.48), mesh(rueck, rot, true).translateY(0.975).translateZ(-0.985));

	stufen.addLevel(nahG, 0); stufen.addLevel(fernG, DETAIL_WEITE, 0.08);
	gruppe.add(stufen);
	gruppe.add(baueSchatten(1.0, 2.6));
	const licht = { vorn: [weiss], hinten: [rot], ort: new THREE.Vector3(0, 1.0, 0.55), ziel: new THREE.Vector3(0, -0.5, 22) };
	let dreiecke = 0; nahG.traverse(o => { if (o.isMesh) dreiecke += o.geometry.attributes.position.count / 3; });
	let dreieckeFern = 0; fernG.traverse(o => { if (o.isMesh) dreieckeFern += o.geometry.attributes.position.count / 3; });
	return {
		gruppe, raeder: [radV, radH], vorderraeder: [lenkKern], radstand: AV.z - AH.z, laenge: 2.1, breite: LENKER.breit, zVorn: AV.z, zHinten: AH.z,
		sitze: [{ x: SITZ.x, z: SITZ.z }], sitzY: SITZ_Y, spur: 0, radR: AV.y, licht, dreiecke, dreieckeFern, hoehe: 1.25, stufen,
		egoPunkt: new THREE.Vector3(0, 1.36, 0.04), // Auge der Ego-Sicht: über dem Lenker
		// 18.12.2026: Griffmitten im Rahmen des Lenkkopfs (dreht mit dem Lenker) und die Teile dazu: die Hände des Fahrers greifen jedes Bild dorthin (griffe())
		lenk: { rahmen, kern: lenkKern, griffe: [1, -1].map(s => new THREE.Vector3(s * (LENKER.breit / 2 - 0.05), LENKER.y + 0.02, LENKER.z - 0.04).applyMatrix4(zuLenk)) },
		intern: { M: null, kz: kzMat, lack: null, radMat: null, glasMat: null, fluegel: null, neon: null },
	};
}

// ---------- Das Motorrad in der Welt ----------
export class Moto extends Auto {
	// opt.art = MOTO_ART0 + Variante · opt.kz = eigenes Kennzeichen (für geholte Motorräder)
	constructor(id, scene, opt = {}) {
		const art = opt.art ?? MOTO_ART0;
		super(id, scene, { art, spec: opt.spec ?? MOTOS[art - MOTO_ART0], baue: baueMotoModell, kz: opt.kz, glanz: false });
		this.istMoto = true;
		this.kasten = { hl: 1.02, hb: 0.3, vz: 0 };
		this.traegheit = this.masse * (2.1 * 2.1 + 0.6 * 0.6) / 12 * 1.5;
		this.ausstieg = 1.1; this.reichweite = 3.3; this.kamAbstand = 5.6; this.kamHoehe = 1.25; this.schildHoehe = 2.3;
		this.egoPunkt = this.modell.egoPunkt;
		this.wh = 0; this.whv = 0;               // Wheelie: Winkel des Vorderrads (rad) und Drehgeschwindigkeit
		this.gasT = 0; this.gasM = 0;            // Gas, verzögert (fürs Heben) und gemittelt (für den Gas-Sprung)
		this.lehn = 0;                           // Schräglage (rad, links positiv)
		this.ereignis = null;                    // für main.js: { art: 'abwurf' | 'landung', staerke }
		this.tankPlatz = null;
	}

	// Griffmitten links (+X) und rechts in Koordinaten der Motorrad-Gruppe, mit dem aktuellen Lenkeinschlag (18.12.2026, Hände am Lenker)
	griffe(out) {
		const L = this.modell.lenk; if (!L) return null;
		L.rahmen.updateMatrix(); L.kern.updateMatrix();
		for (let i = 0; i < 2; i++) out[i].copy(L.griffe[i]).applyMatrix4(L.kern.matrix).applyMatrix4(L.rahmen.matrix);
		return out;
	}

	// Keine Tuning-Garage fürs Motorrad
	setzeTuning() { return false; }

	stelle(x, y, z, richtung = 0) {
		this.wh = this.whv = 0; this.lehn = 0; this.ereignis = null;
		super.stelle(x, y, z, richtung);
	}

	// Lage in die Gruppe schreiben. Der Wheelie dreht das Motorrad um den Aufstandspunkt des Hinterrads: Die Mitte wandert beim
	// Aufbäumen nach oben und ein Stück nach hinten. Die Lage im Netz (Position + Drehung der Gruppe) trägt den Wheelie-Winkel mit.
	uebernimm() {
		const th = this.wh, g = this.gruppe;
		g.rotation.set(-(this.nick + th + this.rauNick), this.richtung, this.wank + this.rauWank);
		g.position.copy(this.pos); g.position.y += this.rauY;
		if (th > 0.0005) {
			const zH = this.modell.zHinten;
			hilfV.set(0, -zH * Math.sin(th), zH * (1 - Math.cos(th))).applyAxisAngle(X_ACHSE, -this.nick).applyAxisAngle(Y_ACHSE, this.richtung);
			g.position.add(hilfV);
		}
	}

	uebernimmAusModell() {
		super.uebernimmAusModell();
		this.wh = this.whv = 0; this.lehn = 0; this.ereignis = null;
		this.nick = Math.max(-0.5, Math.min(0.5, this.nick));
	}

	// Ohne Fahrer sinkt das Vorderrad von selbst herunter (Gastgeber: Fahrer weg)
	folge(dt, welt) {
		if (!this.zielPos && (this.wh || this.wank)) {
			this.wh = Math.max(0, this.wh - dt * 1.5); this.wank *= Math.max(0, 1 - dt * 6); this.lehn = 0;
			this.uebernimm();
			return;
		}
		super.folge(dt, welt);
	}

	// Fahrphysik für das Motorrad, das der eigene Spieler lenkt.
	// eingabe: { gas: 0..1, brems: 0..1 (im Stand = rückwärts), stopp: bool, lenk: -1..1 (links positiv), handbremse: bool (Hinterradbremse),
	//            hupe: bool, zug: 0..1 (Vorderrad hochziehen), druck: 0..1 (Vorderrad hinunterdrücken) }
	fahre(dt, eingabe, welt) {
		const m = this.modell, F = this.fahr, L = m.radstand;
		const gas = klemme(eingabe.gas || 0, 0, 1), brems = klemme(eingabe.brems || 0, 0, 1), hinten = eingabe.handbremse ? 1 : 0;
		const zug = klemme(eingabe.zug || 0, 0, 1), druck = klemme(eingabe.druck || 0, 0, 1), lenk = klemme(eingabe.lenk || 0, -1, 1);
		this.handbremse = !!hinten; this.hupt = !!eingabe.hupe; this.gasTon = gas; // Ton: Gas fürs Motorgeräusch
		this.fahrZeit = performance.now();
		let u = this._u, v = this.quer, r = this.gier, psi = this.richtung, nx = this.pos.x, nz = this.pos.z, wh = this.wh, whv = this.whv;
		const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
		const t1 = W.T1 * RAD;
		let schlupf = 0;
		const luft = this.luft, gM = Math.min(this.gripV, this.gripH) * klemme(Math.min(this.lastV + (this.wh > 0.05 ? 1 : 0), this.lastH) * 1.25, 0.2, 1), bremsF = this.bremsF, rollF = this.rollF, zugF = this.zugF;
		for (let i = 0; i < n; i++) {
			if (luft) { psi += r * h; const s = Math.sin(psi), c = Math.cos(psi); nx += (s * u + c * v) * h; nz += (c * u - s * v) * h; continue; } // keine Reifenkräfte
			// --- Längs: Gas wie beim Auto (erster Gang begrenzt unten, darüber Kraft = Leistung / Tempo), Bremse im Stand rückwärts
			let antrieb = 0, bremse = 0;
			if (gas > 0) { if (u < -0.5) bremse += gas; else antrieb += gas * Math.min(F.anfahr, F.leistung / Math.max(u, 0.5)) * klemme((F.vEnde + 0.3 - u) / 0.3, 0, 1); }
			if (brems > 0) { if (u > 0.5) bremse += brems; else if (u > -V_RUECK) antrieb -= brems * Math.min(3.5, F.anfahr); }
			if (eingabe.stopp) { antrieb = 0; bremse = 1; }
			if (hinten && u > 0.5) bremse = Math.max(bremse, 0.4);        // Hinterradbremse allein bremst nur mäßig
			if (wh > 0.08) bremse *= 0.45;                                 // Vorderrad in der Luft: nur noch die Hinterradbremse greift
			bremse = Math.min(1, bremse);
			antrieb = klemme(antrieb, -Math.max(F.anfahr, F.zug) * zugF, Math.max(F.anfahr, F.zug) * zugF);
			u += (antrieb + v * r) * h;
			const weg = (10 * bremse * bremsF + ROLL * rollF + F.luft * u * u + (gas === 0 ? 0.5 : 0)) * h;
			u = Math.abs(u) <= weg ? 0 : u - Math.sign(u) * weg;
			if (hinten && u > 3 && wh < 0.05) schlupf = Math.max(schlupf, 1);
			else if (gas > 0.9 && u < 5 && wh < 0.05) schlupf = Math.max(schlupf, 0.7);

			// --- Wheelie: Heben gegen Schwerkraft und Dämpfung (siehe WHEELIE)
			const ua = Math.max(u, 0);
			const sf = klemme(1 - (ua - W.V_VOLL) / (W.V_AUS - W.V_VOLL), W.GAS_MIN, 1);            // Tempofaktor des Gases
			const sfR = klemme(1 - (ua - W.RUCK_V0) / (W.RUCK_V1 - W.RUCK_V0), 0, 1);               // … des Gas-Sprungs
			this.gasT += (gas - this.gasT) * Math.min(1, h / W.GAS_TRAEGE);
			this.gasM += (gas - this.gasM) * Math.min(1, h / W.RUCK_TAU);
			const sprung = Math.max(0, gas - this.gasM) * sfR * klemme(1 - wh / (W.RUCK_BIS * RAD), 0, 1);
			const bremsWirkung = Math.max(brems, hinten * 0.8, eingabe.stopp ? 1 : 0);
			const gasTraegt = Math.max(zug, klemme((wh / RAD - W.GAS_AB) / W.GAS_RAMPE, 0, 1));   // ohne Ziehen und unter GAS_AB: Gas hebt nicht
			const heben = W.GAS_HEBT * (0.6 + 0.4 * zugF) * this.gasT * sf * gasTraegt + W.RUCK * sprung + W.ZUG * zug * (0.3 + 0.7 * gas) - W.DRUCK * druck - W.BREMSE * bremsWirkung;
			whv += (heben - schwerkraft(wh) - W.DAEMPF * whv) * h;
			wh += whv * h;
			if (wh < 0) { // Vorderrad setzt auf: hart, wenn es schnell herunterkommt
				if (whv < -W.LANDUNG && this._amFlug) this.ereignis = { art: 'landung', staerke: Math.min(1, -whv / 4) };
				wh = 0; whv = Math.max(0, whv); this._amFlug = false;
			} else if (wh > 0.05) this._amFlug = true;

			// --- Lenken: Wunsch-Gierrate nach Tempo, kein Rutschen quer außer nach einem Stoß
			const ba = Math.abs(u);
			const dMax = LENKEN.D0 / (1 + (ba / LENKEN.V_D) ** 1.5);          // Lenkwinkel: nimmt mit dem Tempo ab, nie null
			const rGeo = ba * Math.tan(dMax) / L, rGrip = LENKEN.A_QUER * gM / Math.max(ba, 1); // Kurve durch das Vorderrad bzw. Grenze der Haftung
			let rMax = Math.min(rGeo, rGrip) / (1 + (ba / LENKEN.V_STAB) ** 2);
			rMax *= 1 - 0.45 * Math.min(1, wh / 0.5);                       // mit hochgezogenem Vorderrad lenkt es schlechter
			const rZiel = lenk * rMax * (u >= -0.2 ? 1 : -1);
			r += (rZiel - r) * Math.min(1, h * LENKEN.K_FOLGE);
			v -= v * Math.min(1, h * 7 * (0.3 + 0.7 * gM));                                     // Reifen halten das Motorrad in der Spur
			psi += r * h;
			const s = Math.sin(psi), c = Math.cos(psi);
			nx += (s * u + c * v) * h; nz += (c * u - s * v) * h;
		}
		// Abwurf: zu weit hochgekommen, das Motorrad kippt nach hinten
		if (wh > W.KIPP * RAD) {
			this.ereignis = { art: 'abwurf', staerke: Math.abs(u) };
			wh = 0; whv = 0; u *= 0.2; r = 0; this.gasT = this.gasM = 0; this._amFlug = false;
		}
		this.schlupfV = 0; this.schlupfH = schlupf;
		let neuRichtung = psi, sin = Math.sin(psi), cos = Math.cos(psi); const tempo = Math.hypot(u, v);
		const stoss = () => { this._u = u * -0.18; this.quer = v * -0.18; this.gier = 0; this.wh = wh; this.whv = whv; this.uebernimm(); };

		// Boden unter den zwei Rädern an der neuen Stelle abtasten (sichtbarer Boden + Belag)
		const hoehe = zLokal => welt.boden(nx + sin * zLokal, nz + cos * zLokal, this.pos.y, 60);
		let vo = hoehe(m.zVorn), hi = hoehe(m.zHinten);
		if (!vo || !hi) { this.tempo = 0; this.uebernimm(); return; } // Kachel fehlt: anhalten
		setzeUntergrund(this, vo.b, vo.b, hi.b, hi.b);
		// Kanten: Abweichung des Bodens vor dem Rad von der geraden Fortsetzung (Hang zählt nicht). Bis 22 cm rollt man darüber,
		// bis 80 cm klettert man mit Stoß und Tempoverlust, darüber ist es eine Wand.
		let stufe = 0;
		if (!luft && Math.abs(u) > 0.3) {
			const gm = welt.boden(nx, nz, this.pos.y, 60), vw = u >= 0 ? 1 : -1, nd = m.laenge / 2 + 0.2, hang = (vo.y - hi.y) / m.radstand;
			// steht vor der Nase eine Wand (Haus, Mauer)? Dann regelt das der Wandkontakt unten (schleifen statt Stoß), nicht die Stufe
			const nwx = nx + sin * vw * nd, nwz = nz + cos * vw * nd, nwand = welt.blockiert?.(nwx, nwz, 0.05);
			const nase = nwand && !nwand[2]?.laterne ? null : welt.boden(nwx, nwz, this.pos.y, 60);
			const vorhersage = vw > 0 ? vo.y + hang * (nd - m.zVorn) : hi.y - hang * (nd + m.zHinten);
			stufe = Math.max(vw > 0 ? vo.y - (2 * gm.y - hi.y) : hi.y - (2 * gm.y - vo.y), nase ? nase.y - vorhersage : 0);
			stufe = Math.min(stufe, Math.max(0, Math.max(vw > 0 ? vo.y : hi.y, nase ? nase.y : -1e9) - this.pos.y + 0.25)); // über eine Kante hinaus (Boden vor den Rädern tiefer als das Fahrzeug) ist nie eine Wand: abheben statt anstoßen
			const wandVorn = () => { if (!welt.blockiert) return false; const hb = m.laenge / 2 - 0.5; for (const zl of [hb, 0, -hb]) { const b = welt.blockiert(nx + sin * zl, nz + cos * zl, 0.6, this.pos.y); if (b && !b[2]?.laterne && !b.umfahrbar) return true; } return false; }; // Wand: regelt der Wandkontakt (schleifen)
			if ((stufe > 0.8 || Math.max(vo.y, hi.y) - this.pos.y > 1.4) && !wandVorn()) { stoss(); return; }
		}
		if (welt.blockiert) { // Hauswand oder Baum im Weg
			const halb = m.laenge / 2 - 0.5;
			let wand = null;
			for (const zl of [halb, 0, -halb]) {
				const b = welt.blockiert(nx + sin * zl, nz + cos * zl, 0.6, this.pos.y);
				if (!b) continue;
				if (this.luft && b.zaun && this.pos.y > b.top - 0.15) continue; // im Sprung über Zaun, Mauer oder Hecke hinweg
				// Laterne: fällt um, das Fahrzeug verliert nur etwas Tempo (Wunsch 05.12.)
				if (b[2]?.laterne && welt.faelleLaterne) { welt.faelleLaterne(b, sin, cos); u *= 0.88; v *= 0.88; continue; }
				// Zaun (Holz, Maschendraht, Weide) umfahren: ab ca. 9 km/h kippt das Feld weg, kostet nur wenig Tempo (Wunsch 08.12., 12.12.: Rennen)
				if (b.umfahrbar && Math.hypot(u, v) > 2.5 && welt.faelleZaun) { const rv = u >= 0 ? 1 : -1; if (welt.faelleZaun(b, nx + sin * zl, nz + cos * zl, sin * rv, cos * rv)) { u *= 0.93; v *= 0.93; continue; } }
				if (!wand) wand = [nx + sin * zl, nz + cos * zl];
			}
			// Wand, Mauer, Baum (12.12.2026): schleifen statt zurückfedern, Stärke nach Aufprallwinkel (fahrzeuge/wand.js)
			if (wand) {
				const fest = (x, z) => { const b = welt.blockiert(x, z, 0.25, this.pos.y); return !!b && !b[2]?.laterne; };
				const trifft = (x, z, p) => { const sp = Math.sin(p), cp = Math.cos(p); for (const zl of [halb, 0, -halb]) { const b = welt.blockiert(x + sp * zl, z + cp * zl, 0.6, this.pos.y); if (b && !b[2]?.laterne && !(b.umfahrbar && b.seg?.um)) return true; } return false; };
				const g = gleite({ dt, px: this.pos.x, pz: this.pos.z, nx, nz, psi: neuRichtung, psiAlt: this.richtung, u, v, kontakt: wand, fest, trifft });
				if (!g) { stoss(); return; }
				nx = g.x; nz = g.z; u = g.u; v = g.v; neuRichtung = g.psi; sin = Math.sin(g.psi); cos = Math.cos(g.psi);
				{ const a1 = hoehe(m.zVorn), a2 = hoehe(m.zHinten); if (a1 && a2) { vo = a1; hi = a2; } } // Boden an der neuen Stelle
				stufe = 0; // die Wand war keine Bordsteinkante
				if (Math.max(vo.y, hi.y) - this.pos.y > 1.4) { stoss(); return; }
				r *= 1 - 0.85 * g.k; v *= 0.5; // Motorrad: kein Querrutschen nach dem Streifen
				if (g.k > 0.45 && g.tempo > 5) this.ereignis = { art: 'wand', staerke: Math.min(1, g.k * g.tempo / 14) };
			}
			// Büsche und Hecken sind weich: durchfahrbar, beim Eintritt etwas langsamer, dabei raschelt es (kein Hindernis mehr)
			if (welt.strauchBei) {
				const drin = welt.strauchBei(nx, nz) || welt.strauchBei(nx + sin * halb, nz + cos * halb) || welt.strauchBei(nx - sin * halb, nz - cos * halb);
				if (drin && Math.abs(u) > 1.5) { if (!this.imStrauch) { u *= 0.86; v *= 0.86; strauchTon(Math.min(1, Math.abs(u) / 15)); } else { const f = Math.max(0, 1 - dt * 0.35); u *= f; v *= f; } }
				this.imStrauch = drin;
			}
		}
		if (stufe > 0.22) { const dk = stufe - this.kante; if (dk > 0.03) u *= 1 - Math.min(0.35, dk * 1.3); }
		this.kante = stufe;
		this.richtung = neuRichtung; this.pos.x = nx; this.pos.z = nz; this._u = u; this.quer = v; this.gier = r; this.wh = wh; this.whv = whv;
		// Schräglage: tan(Winkel) = Tempo × Gierrate / g. Im Stand 0 (Stütze), links positiv; die Gruppe dreht für „links hinlegen“ nach −z.
		const lehnZiel = klemme(Math.atan2(u * r, G), -LENKEN.LEHN_MAX, LENKEN.LEHN_MAX);
		this.lehn += (lehnZiel - this.lehn) * Math.min(1, dt * LENKEN.LEHN_FOLGE);
		this.wank = -this.lehn;
		// Lenkeinschlag des Vorderrads (für die Anzeige): langsam voller Einschlag, schnell nur ein kleiner Winkel passend zur Kurve
		const ba2 = Math.abs(u), lenkZiel = lenk * LENKEN.D0 / (1 + (ba2 / LENKEN.V_D) ** 1.5) * (u >= -0.2 ? 1 : -1); // sichtbares Vorderrad: voller Einschlag langsam, bei Tempo ein kleiner, aber sichtbarer Winkel
		this.lenkung += (lenkZiel - this.lenkung) * Math.min(1, dt * 10);
		// Höhe und Nicken: zwei Räder auf Federn, hebt bei Buckeln, Kuppen und Rampen ab, Flug, Landung (fahrzeuge/fahrwerk.js)
		const rad = (b, zL) => ({ y: b.y + bodenwelle(b.b, nx + sin * zL, nz + cos * zL), z: zL, x: 0 }), zH = -m.zHinten;
		const ev = fahrwerk(this, dt, [rad(vo, m.zVorn), rad(hi, m.zHinten)], Math.hypot(u, v) * dt, { ein: true, hart: 0.9,
			flug: h => { // Flug: Pfeil hoch/runter bzw. Stick dreht die Nase (auch bis zum Salto), losgelassen richtet sich das Motorrad an der Flugbahn aus
				const hand = zug - druck;
				if (Math.abs(hand) > 0.08) { this.nickV += (hand * 6.5 - this.nickV * 1.6) * h; return; }
				const ziel = Math.atan2(this.vy, Math.max(Math.abs(u), 6)) * 0.75, ab = Math.atan2(Math.sin(this.nick - ziel), Math.cos(this.nick - ziel));
				this.nickV += (-ab * 9 - this.nickV * 4.5) * h; } });
		const bodenNick = Math.atan2(vo.y - hi.y, m.radstand);
		if (ev?.art === 'start') { this.pos.y += zH * Math.sin(this.wh); this.nick += this.wh; this.nickV += this.whv; this.wh = this.whv = 0; this.gasT = this.gasM = 0; } // Wheelie wird zur Fluglage
		if (this.luft) this.rauNick = this.rauWank = this.rauY = 0;
		else {
			if (ev?.art === 'landung' && ev.zeit > 0.1) { // aufgesetzt: Lage gegen den Boden prüfen (nach einem Salto zählt der Rest)
				const dn = Math.atan2(Math.sin(ev.nick - bodenNick), Math.cos(ev.nick - bodenNick)), auf = ev.auf;
				this.nick = Math.atan2(Math.sin(this.nick), Math.cos(this.nick));
				// Sturz nur bei wirklich falscher Landung (Wunsch 24.12.2026): fast senkrecht auf dem Hinterrad, steil auf die Nase oder auf dem Kopf
				if (dn > 1.3 || dn < -1.05 || (dn < -0.8 && auf > 9)) {
					this.ereignis = { art: 'abwurf', staerke: Math.abs(this._u), grund: 'landung' };
					this._u *= 0.2; this.gier = 0; this.wh = this.whv = 0; this.nick = bodenNick; this.nickV = 0; this.gasT = this.gasM = 0;
				} else {
					if (dn > 0.12) { this.pos.y -= zH * Math.sin(Math.min(dn, 0.85)); this.wh = Math.min(dn, 0.85); this.whv = klemme(this.nickV, -3, 0.5); this.nick = bodenNick; this.nickV = 0; } // erst das Hinterrad: ein Wheelie, der nach unten pendelt
					else if (dn < -0.35) this._u *= 1 - Math.min(0.3, (-dn - 0.35) * 0.8);            // erst das Vorderrad: Stoß, etwas Tempo weg
					this._u *= 1 - klemme((auf - 9) / 45, 0, 0.2);
					if (auf > 2.5) this.ereignis = { art: 'landung', staerke: klemme(auf / 13, 0, 1) };
				}
				this._amFlug = false;
			}
			const sp = Math.hypot(u, v), a1 = rauheit(vo.b, nx + sin * m.zVorn, nz + cos * m.zVorn, sp), a2 = rauheit(hi.b, nx + sin * m.zHinten, nz + cos * m.zHinten, sp);
			this.rauY = (a1 + a2) / 2; this.rauNick = (a1 - a2) / m.radstand; this.rauWank = 0;
		}
		this.uebernimm();
		this.dreheRaeder(dt);
	}

	// Reifenspur: nur das Hinterrad (Durchdrehen beim Anfahren, Hinterradbremse)
	zeichneSpuren(spuren, mitRauch) {
		const s = this.schlupfH, alt = this.spurAlt;
		if (s < 0.2) { if (alt[2]) alt.fill(null); return; }
		this.gruppe.updateMatrixWorld();
		hilfV.set(0, 0.03, this.modell.zHinten).applyMatrix4(this.gruppe.matrixWorld);
		alt[2] = spuren.strecke(alt[2], hilfV);
		if (mitRauch && s > 0.5) spuren.rauch(hilfV, s);
	}
}
const hilfV = new THREE.Vector3(), X_ACHSE = new THREE.Vector3(1, 0, 0), Y_ACHSE = new THREE.Vector3(0, 1, 0);
