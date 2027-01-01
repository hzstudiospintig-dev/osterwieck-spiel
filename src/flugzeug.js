// Die zwei Kleinflugzeuge (14.12.2026): „Pfeil P1“ (Kunstflug-Einsitzer) und „Lerche L2“ (Buschflieger für zwei).
// Gleiche Schnittstelle wie der Hubschrauber (heli.js): Einsteigen, Mitfliegen, Netz, Ton, Licht laufen über dieselben Wege in main.js
// (istHeli = true heißt dort „fliegt“; istFlugzeug = true unterscheidet das Flugzeug). Flugrichtung ist +Z, links ist +X.
// Art-Nummern im Netz und im Fahrzeug-Menü: FLUG_ART0 (in main.js) = Nummer hinter den Driftwagen, danach die Lerche. Hinten anfügen, nie umsortieren.
//
// Flugphysik (28.12.2026 neu, Wunsch: „flugmechanik und physik bitte überarbeiten“): Das Flugzeug hat einen eigenen Geschwindigkeitsvektor (`vel`), Nase und
// Flugbahn sind zwei verschiedene Dinge. Alle Kräfte je kg, gerechnet in Schritten von höchstens 1/80 s:
//  · Auftrieb wächst mit Tempo² und Anstellwinkel (Winkel zwischen Nase und Flugbahn) und zeigt immer aus der Flügelebene heraus. Er trägt, biegt Schleifen und zieht in der
//    Querlage zur Seite: Daraus entsteht die Kurve (Steilkurve = mehr g, mehr Widerstand, höheres Überziehtempo). Lastgrenze gMax.
//  · Widerstand = Grundwiderstand (Tempo²) + Auftriebswiderstand + Schiebewinkel. Propellerschub lässt mit dem Tempo nach. Steigen kostet Tempo, Sinken bringt welches.
//  · Strömungsabriss: Über dem kritischen Anstellwinkel bricht der Auftrieb ein, das Flugzeug sackt durch, kippt über einen Flügel ab, die Ruder werden weich;
//    Nase runter und Tempo holen fängt es ab. Vorher rüttelt es. Voll gezogen mit vollem Seitenruder dreht der Pfeil dabei ein.
//  · Knüppel mittig: Das Flugzeug hält seine Flugbahn (auch in der Kurve) und sein Gleittempo ohne Schub; die Lerche richtet die Flügel selbst auf, der Pfeil kaum.
//  · Start: Räder tragen immer weniger, je mehr der Flügel trägt; abgehoben wird, wenn der Auftrieb das Gewicht übersteigt. Landung: Bodeneffekt (Schweben), harte Landung hüpft.
//  · Harte Landung, Hindernis (Haus, Baum, Mauer) oder Bodenberührung mit Flügel/Nase: sanfter Rückschlag (kurzes Abprallen, Nase hoch, weiterfliegen), kein Schaden, kein Neustart nötig.
// Steuerung (umgekehrt seit 28.12.2026): W / Stick vor / Knüppel vor = Nase HOCH, S / zurück = Nase RUNTER.
import * as THREE from 'three';
import { registriereFahrzeug, meldeFahrzeugAb } from './autos.js';
import { baueKunstflug, baueBuschflieger } from './flugzeug_modelle.js';
import * as netzLage from './fahrzeuge/netzlage.js'; // flüssiges Mitfliegen (Mitflieger, Zuschauer), 18.12.2026

const G = 9.81;
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
const weich = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const r2 = v => Math.round(v * 100) / 100, r4 = v => Math.round(v * 10000) / 10000;
const HOCH = new THREE.Vector3(0, 1, 0), QUER = new THREE.Vector3(1, 0, 0);

// Flugwerte. vMax = Höchsttempo bei vollem Schub im Geradeausflug (m/s), vAbriss = Überziehgeschwindigkeit bei 1 g, vRot = Tempo zum Abheben,
// aSchub = Schub im Stand (m/s²), vStrahl = Tempo, bei dem der Propeller nichts mehr zieht, alfa = kritischer Anstellwinkel (rad), unten = Auftrieb in Rückenlage (1 = wie oben),
// kInd = Auftriebswiderstand, gMax = Lastgrenze, nick/rollen/gieren = Drehraten bei vollem Ausschlag (rad/s), traeg = wie schnell das Flugzeug dem Ruder folgt (1/s),
// stabNick/stabRoll = Selbststabilisierung ohne Eingabe, kipp = Abkippen über den Flügel im Abriss (rad/s), maxSetz = härteste Landung (Sinken m/s),
// bodenNick = Schwanzlage am Boden (rad), nase/spann/heck = Punkte für die Hinderniskontrolle (m).
// Quelle der Größenordnung: Kunstflugmaschinen der Klasse Extra 300 (Höchsttempo ca. 300 km/h, Rollrate über 300 °/s) und STOL-Buschflieger der Klasse Cessna 180 /
// Bush Hawk (Reiseflug ca. 180 km/h, Überziehen ca. 55 km/h, Start unter 100 m) – aus dem Gedächtnis, im Spiel bewusst vereinfacht.
export const FLUG_KUNST = {
	vMax: 85, vAbriss: 24, vRot: 27, aSchub: 10.5, vStrahl: 136, alfa: 0.27, unten: 1, kInd: 0.085, gMax: 8, nick: 2.4, rollen: 3.7, gieren: 0.9, traeg: 9,
	stabNick: 0.5, stabRoll: 0.3, invers: true, kipp: 1.5, maxHoehe: 700, bodenNick: 0.11, bremse: 6, lenkBoden: 0.95, maxSetz: 8,
	nase: 3.0, spann: 3.5, heck: 3.4, gewicht: 1,
};
export const FLUG_BUSCH = {
	vMax: 50, vAbriss: 15, vRot: 17, aSchub: 7, vStrahl: 85, alfa: 0.29, unten: 0.5, kInd: 0.075, gMax: 3.2, nick: 1.1, rollen: 1.7, gieren: 0.6, traeg: 5.5,
	stabNick: 1, stabRoll: 0.4, invers: false, kipp: 0.35, maxHoehe: 600, bodenNick: 0.13, bremse: 5.5, lenkBoden: 0.8, maxSetz: 9,
	nase: 2.5, spann: 5.3, heck: 4.2, gewicht: 1.4,
};
// Optionen für new Flugzeug(id, scene, FLUGZEUG_KUNST)
export const FLUGZEUG_KUNST = {
	baue: baueKunstflug, flug: FLUG_KUNST, spec: { typ: 'flugzeug', name: 'Pfeil P1', kurz: 'Kunstflug · 1 Platz', flugzeug: true },
	kasten: { hl: 3.3, hb: 1.3, vz: -0.3 }, egoDecke: 1.66, kamAbstand: 13, schildHoehe: 3.3, reichweite: 5.5, ausstieg: 1.0,
};
export const FLUGZEUG_BUSCH = {
	baue: baueBuschflieger, flug: FLUG_BUSCH, spec: { typ: 'flugzeug', name: 'Lerche L2', kurz: 'Buschflieger · 2 Plätze', flugzeug: true },
	kasten: { hl: 3.6, hb: 1.5, vz: -0.6 }, egoDecke: 1.95, kamAbstand: 15, schildHoehe: 3.6, reichweite: 6, ausstieg: 1.6,
};
// Reibung der Räder je Belag-Nummer (untergrund.js): Asphalt/Platten rollen leicht, Wiese/Acker zäh
const REIB = [0.2, 0.07, 0.12, 0.09, 0.16, 0.14, 0.09, 0.2, 0.34, 0.18];

const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3(), _l = new THREE.Vector3(), _ur = new THREE.Vector3(), _lr = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();

const _gw = new THREE.Vector3(); // Drehrate in Weltachsen (Gieren um die Hochachse) für die Netzmeldung
export class Flugzeug {
	constructor(id, scene, opt) {
		this.id = id; this.istHeli = true; this.istFlugzeug = true; // istHeli: „fliegt“ (Ein-/Aussteigen, Netz, Ton, Hinweise in main.js wie beim Hubschrauber)
		this.spec = opt.spec; this.flug = opt.flug;
		this.modell = opt.baue();
		this.gruppe = this.modell.gruppe;
		this.gruppe.visible = false;
		scene.add(this.gruppe);
		this.pos = new THREE.Vector3(); this.q = new THREE.Quaternion();
		this.richtung = 0; this.v = 0; this.schub = 0; this.neig = 0; this.wank = 0;
		this.vx = 0; this.vy = 0; this.vz = 0;
		this.vel = new THREE.Vector3();      // Geschwindigkeit in der Welt (m/s); `v` ist ihr Betrag
		this.anstell = 0; this.ueberzogen = 0; this.last = 1; // Anstellwinkel (Anteil am kritischen), Abriss 0 bis 1, Last in g
		this.knueppel = { n: 0, r: 0, g: 0 }; // geglättete Eingabe (Tasten kennen nur ganz oder gar nicht)
		this.kippSeite = 1; this.uhr = 0;
		this.rotor = 0;           // Drehzahl des Propellers 0 bis 1 (0 = steht, 0,25 = Leerlauf, 1 = Vollgas)
		this.amBoden = true; this.nickG = this.flug.bodenNick; this.rollG = 0; this.hebel = 0; this.stossT = 0;
		this.w = new THREE.Vector3();        // Drehgeschwindigkeit um die eigenen Achsen (x nicken, y gieren, z rollen)
		this.eing = { nick: 0, roll: 0, gier: 0 }; this.rd = { n: 0, r: 0, g: 0 }; // Eingabe und sichtbare Ruderausschläge
		this.ereignis = null;
		this.kasten = opt.kasten;
		this.sitze = this.modell.sitze; this.sitzY = this.modell.sitzY;
		this.plaetze = this.sitze.map(() => null);
		this.ausstieg = opt.ausstieg; this.reichweite = opt.reichweite; this.kamAbstand = opt.kamAbstand; this.kamHoehe = 2.1; this.schildHoehe = opt.schildHoehe;
		this.egoDecke = opt.egoDecke;
		this.zielPos = null; this.zielQuat = new THREE.Quaternion(); this.vorQ = new THREE.Quaternion();
		this.licht = this.modell.licht;
		this.kamZustand = null;
		this.punkte = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; // Hindernis-Prüfpunkte (Nase, Flügelspitzen, Heck), Weltabstand
		registriereFahrzeug(this);
	}
	get fahrer() { return this.plaetze[0]; }
	set fahrer(id) { this.plaetze[0] = id || null; }
	get tempo() { return this.v; }
	set tempo(t) { if (this.v > 0.01) this.vel.multiplyScalar(t / this.v); else this.vel.set(0, 0, t).applyQuaternion(this.q); this.v = t; }

	stelle(x, y, z, richtung = 0) {
		this.pos.set(x, y, z); this.richtung = richtung; this.v = 0; this.schub = 0; this.rotor = 0;
		this.amBoden = true; this.nickG = this.flug.bodenNick; this.rollG = 0; this.hebel = 0; this.stossT = 0; this.w.set(0, 0, 0);
		this.vx = this.vy = this.vz = 0; this.vel.set(0, 0, 0); this.anstell = 0; this.ueberzogen = 0; this.last = 1; this.zielPos = null;
		this.q.setFromEuler(_e.set(-this.nickG, richtung, 0, 'YXZ'));
		this.uebernimm(); this.gruppe.visible = true;
	}
	uebernimm() {
		this.gruppe.position.copy(this.pos); this.gruppe.quaternion.copy(this.q);
	}
	entferne() {
		meldeFahrzeugAb(this);
		this.gruppe.removeFromParent();
		this.gruppe.traverse(o => { if (o.isMesh && !o.userData.fleck) { o.geometry.dispose(); o.material.dispose(); } });
	}

	// Lage der Achsen in der Welt (ohne Speicherzuweisung)
	achsen() {
		_f.set(0, 0, 1).applyQuaternion(this.q); _u.set(0, 1, 0).applyQuaternion(this.q); _l.set(1, 0, 0).applyQuaternion(this.q);
	}
	// Richtung, Nick- und Rollwinkel aus der Drehung ableiten (für Kamera, Ton, Netz)
	leseWinkel() {
		this.achsen();
		const hor = Math.hypot(_f.x, _f.z);
		if (hor > 0.25) this.richtung = Math.atan2(_f.x, _f.z);
		this.neig = -Math.asin(klemme(_f.y, -1, 1)); this.wank = Math.atan2(_l.y, _u.y);
		this.vx = this.vel.x; this.vy = this.vel.y; this.vz = this.vel.z;
	}

	// Geländehöhe unter (x, z)
	boden(welt, x, z, y) { const g = welt.boden(x, z, y, 3000); return g ? g.y : null; }
	// Oberkante eines Hindernisses (Haus, Baum, Mauer) an (x, z) oder -Infinity
	hindernis(welt, x, z, gy, r = 1.0) {
		const h = welt.blockiert(x, z, r); if (!h) return -Infinity;
		return Number.isFinite(h.oben) ? h.oben - 4 : gy + 9; // Haus/Mauer: Dachhöhe, Baum: ca. 9 m
	}

	// Pfeil/Flügel-Prüfpunkte in der Welt (Nase, Spitze links, Spitze rechts, Heck) für die Hinderniskontrolle
	rechnePunkte() {
		const F = this.flug;
		const p = this.punkte;
		p[0].set(0, 1.0, F.nase).applyQuaternion(this.q); p[1].set(F.spann, 0.9, 0).applyQuaternion(this.q);
		p[2].set(-F.spann, 0.9, 0).applyQuaternion(this.q); p[3].set(0, 1.1, -F.heck).applyQuaternion(this.q);
	}
	// Stößt das Flugzeug an dieser Stelle an? 0 = frei, 1 = Hindernis/Bodenberührung (Rückschlag), 2 = Aufsetzen mit dem Fahrwerk
	pruefe(welt, x, y, z) {
		for (let i = 0; i < 4; i++) {
			const px = x + this.punkte[i].x, py = y + this.punkte[i].y, pz = z + this.punkte[i].z;
			const gy = this.boden(welt, px, pz, py); if (gy === null) continue;
			const sporn = i === 3 && _u.y > 0.7 && y - gy < 2;                              // Heck knapp über dem Boden (steil abheben, abfangen): Der Sporn schleift nur
			if ((!sporn && py < gy + 0.05) || py < this.hindernis(welt, px, pz, gy)) return 1;
		}
		const gy = this.boden(welt, x, z, y);
		if (gy !== null && y <= gy + 0.02) return 2;
		const h = this.hindernis(welt, x, z, gy ?? y, 1.2);
		if (y + 0.5 < h) return 1;
		return 0;
	}

	// Flugverhalten für das Flugzeug, das der eigene Spieler fliegt.
	// eingabe: { vor: -1..1 (vor = Nase HOCH, zurück = Nase runter), lenk: -1..1 (links positiv, rollen), gier: -1..1 (links positiv, Seitenruder), hoch: -1..1 (Schub mehr/weniger), brems, stopp }
	fahre(dt, e, welt) {
		const K = this.knueppel;
		const nick = -klemme(e.vor || 0, -1, 1), roll = klemme(e.lenk || 0, -1, 1), gier = klemme(e.gier || 0, -1, 1), hoch = e.hoch || 0; // nick: + = Nase runter (Drehsinn der x-Achse)
		const zu = (a, b) => { const r = (Math.abs(b) < Math.abs(a) ? 18 : 5) * dt; return a + klemme(b - a, -r, r); }, fein = x => x * (0.4 + 0.6 * Math.abs(x)); // fein: um die Mitte feinfühliger · Knüppelweg in ca. 0,2 s: Tippen = kleiner Ausschlag
		K.n = zu(K.n, nick); K.r = zu(K.r, roll); K.g = zu(K.g, gier);
		this.eing.nick = K.n; this.eing.roll = K.r; this.eing.gier = K.g;
		this.hochTon = hoch; this.vorTon = nick;
		this.schub = klemme(this.schub + hoch * (hoch > 0 ? 0.6 : 0.9) * dt, 0, 1);
		this.rotor += ((0.25 + 0.75 * this.schub) - this.rotor) * Math.min(1, dt * (this.rotor < 0.2 ? 3.5 : 2.4));
		this.stossT = Math.max(0, this.stossT - dt); this.uhr += dt;
		if (this.amBoden) this.bodenSchritt(dt, K.n, K.r, K.g, e, welt); else this.luftSchritt(dt, fein(K.n), fein(K.r), K.g, welt);
		this.leseWinkel();
		this.uebernimm();
		this.dreheRotor(dt);
	}
	// Schub (m/s²) beim Tempo v entlang der Nase; im Leerlauf bremst der mitdrehende Propeller etwas
	schubKraft(v) {
		const F = this.flug;
		return F.aSchub * this.schub * (this.rotor > 0.4 ? 1 : 0) * klemme(1 - v / F.vStrahl, 0, 1.05);
	}
	// Grundwiderstand je v²: so, dass bei vollem Schub genau vMax herauskommt
	get kWid() { const F = this.flug; return F.aSchub * (1 - F.vMax / F.vStrahl) / (F.vMax * F.vMax); }

	// ---------------- Luft ----------------
	luftSchritt(dt, nick, roll, gier, welt) {
		const F = this.flug;
		// Bodeneffekt: dicht über dem Boden (unter einer Spannweite) trägt die Luft etwas besser und bremst weniger
		const gy0 = this.boden(welt, this.pos.x, this.pos.z, this.pos.y);
		const nah = gy0 === null ? 0 : 1 - klemme((this.pos.y - gy0) / (2 * F.spann), 0, 1);
		const n0 = Math.max(1, Math.ceil(dt * 80));
		for (let i = 0; i < n0; i++) this.luftKraft(dt / n0, nick, roll, gier, nah);
		// Dicht am Boden begrenzt das Heck, wie steil die Nase stehen kann
		if (nah > 0.5) {
			this.achsen(); const h = this.pos.y - gy0, max = Math.asin(klemme((h + 1.05) / F.heck, 0, 0.95)), zuviel = Math.asin(klemme(_f.y, -1, 1)) - max;
			if (_u.y > 0.6 && zuviel > 0) { this.q.multiply(_q.setFromAxisAngle(QUER, Math.min(zuviel, dt * 2.5))); this.w.x = Math.max(this.w.x, 0); }
		}
		// Weg dieses Bildes in Teilstücken von höchstens 2,5 m (Hindernisse und Boden)
		this.rechnePunkte();
		const { x: vx, y: vy, z: vz } = this.vel;
		const n = Math.max(1, Math.ceil(this.v * dt / 2.5));
		let nx = this.pos.x, ny = this.pos.y, nz = this.pos.z, ergebnis = 0;
		for (let i = 0; i < n; i++) {
			const tx = nx + vx * dt / n, ty = ny + vy * dt / n, tz = nz + vz * dt / n;
			ergebnis = this.pruefe(welt, tx, ty, tz);
			if (ergebnis) break;
			nx = tx; ny = ty; nz = tz;
		}
		this.pos.set(nx, ny, nz);
		if (ergebnis === 2) this.aufsetzen(welt);
		else if (ergebnis === 1) this.rueckschlag(welt);
		// Höhengrenze: Die letzten 60 m wird das Steigen immer schwächer
		const gy = this.boden(welt, this.pos.x, this.pos.z, this.pos.y);
		if (gy !== null && this.vel.y > 0) { const rest = gy + F.maxHoehe - this.pos.y; if (rest < 60) this.vel.y *= 1 - Math.min(1, dt * 3) * (1 - klemme(rest / 60, 0, 1)); if (rest <= 0) this.vel.y = Math.min(0, this.vel.y); }
	}

	// Ein Rechenschritt der Luftkräfte: Drehung aus Ruder und Eigenstabilität, danach Kräfte auf den Geschwindigkeitsvektor
	luftKraft(dt, nick, roll, gier, nah) {
		const F = this.flug, q = this.q, V = this.vel, w = this.w, hilfe = this.stossT > 0 ? 1 : 0;
		this.achsen();
		const s = Math.max(V.length(), 0.01), vf = V.dot(_f), vu = V.dot(_u), vl = V.dot(_l);
		const druck = (s / F.vAbriss) ** 2;                                          // Staudruck: 1 = Überziehgeschwindigkeit
		const alfa = Math.atan2(-vu, vf) / F.alfa;                                    // Anstellwinkel als Anteil am kritischen (1 = Abriss)
		const abriss = weich(1.0, 1.35, Math.abs(alfa)) * (vf > 0 || s > 3 ? 1 : 0);
		this.anstell = alfa; this.ueberzogen = abriss;
		// Ruderwirkung: wächst mit dem Fahrtwind; der Propellerstrahl hilft Höhen- und Seitenruder auch langsam
		const wind = Math.sqrt(s * s + 0.35 * this.schub * F.vAbriss * F.vAbriss);
		const ruder = 0.12 + 0.88 * weich(0.1 * F.vAbriss, 1.25 * F.vAbriss, wind), quer = (0.1 + 0.9 * weich(0.2 * F.vAbriss, 1.3 * F.vAbriss, s)) * (1 - 0.6 * abriss);

		// --- Nicken --- Ziehen/Drücken gibt eine Drehrate; je näher am kritischen Anstellwinkel oder an der Lastgrenze, desto weniger kommt an
		const grenzeO = Math.min(1.06, F.gMax / druck), grenzeU = -Math.min(0.95, F.gMax * 0.6 / druck) * F.unten;
		let wx = nick * F.nick * ruder;
		if (nick < 0) wx *= klemme((grenzeO - alfa) / 0.3, -0.3, 1); else if (nick > 0) wx *= klemme((alfa - grenzeU) / 0.3, -0.3, 1);
		// Querlage: 0 = waagerecht, + = linker Flügel oben. gamma = Steigwinkel der Flugbahn
		const gamma = Math.asin(klemme(V.y / s, -1, 1)), cg = Math.cos(gamma);
		let phi = 0; const horN = Math.hypot(_f.x, _f.z);
		if (horN > 0.1) { _ur.set(0, 1, 0).addScaledVector(_f, -_f.y).normalize(); _lr.crossVectors(_ur, _f).normalize(); phi = Math.atan2(_l.dot(_ur), _l.dot(_lr)); }
		const cp = Math.cos(phi), frei = 1 - Math.min(1, Math.abs(nick) * 4);         // frei = Knüppel mittig
		if (frei > 0) {
			// Knüppel mittig: Anstellwinkel suchen, der die Flugbahn hält (in der Kurve entsprechend mehr); zu langsam → höchstens 65 % vom kritischen, dann gleitet es von selbst
			let nZiel = cp > 0.5 ? 1 / cp : cp > 0 ? cp * 4 : F.invers ? Math.max(-1.6, cp * 2) : 0;
			nZiel = nZiel * cg - klemme((gamma - 0.02) * F.stabNick * 1.6, -0.5, 0.5) * Math.sign(cp || 1) * (1 + hilfe);
			const zielA = klemme(nZiel / Math.max(druck, 0.05), -0.6 * F.unten, 0.65);
			wx += frei * klemme((alfa - zielA) * F.alfa * 5, -1.1, 1.1) * weich(0.25, 1, druck);
		}
		// --- Rollen --- mit Eigenstabilität (Pfeil: schwach, Rückenlage bleibt)
		let wz = -roll * F.rollen * quer;
		if (Math.abs(roll) < 0.06 && horN > 0.3 && (!F.invers || Math.abs(phi) < 1.0 || hilfe)) wz += klemme(-phi * F.stabRoll * (1 + 2 * hilfe), -1.6, 1.6) * weich(0.2, 1, druck);
		// --- Gieren --- Seitenruder; die Windfahne (Seitenflosse) dreht die Nase in den Fahrtwind
		const fahne = Math.min(1.6, druck);
		let wy = gier * F.gieren * ruder + vl / s * 2.6 * fahne;
		wz -= gier * 0.22 * F.gieren * Math.min(1, druck);                            // Schieberollen: Seitenruder hebt den äußeren Flügel
		// --- Abriss --- Nase fällt in den Fahrtwind, ein Flügel kippt ab, davor rüttelt es
		if (abriss > 0) {
			wx += klemme(-vu / s, -1, 1) * 1.5 * abriss * Math.min(1, 0.35 + druck);
			if (abriss < 0.1 || Math.abs(gier) > 0.3) this.kippSeite = Math.abs(gier) > 0.3 ? Math.sign(gier) : _l.y < 0 ? 1 : -1; // tiefer hängender Flügel (oder Seitenruder) kippt zuerst
			const trudel = Math.abs(gier) > 0.6 && nick < -0.5 ? 1 : 0;                   // voll gezogen + Seitenruder: Trudeln
			wz -= this.kippSeite * F.kipp * abriss * (0.6 + 1.2 * trudel); wy += this.kippSeite * F.kipp * abriss * (0.15 + 0.9 * trudel);
		}
		const ruettel = weich(0.88, 1.1, Math.abs(alfa)) * Math.min(1, druck);
		if (ruettel > 0) { wx += Math.sin(this.uhr * 71) * 0.22 * ruettel; wz += Math.sin(this.uhr * 57 + 1) * 0.35 * ruettel; }

		const k = Math.min(1, dt * F.traeg);
		w.x += (wx - w.x) * k; w.y += (wy - w.y) * k; w.z += (wz - w.z) * Math.min(1, k * 1.6);
		q.multiply(_q.setFromEuler(_e.set(w.x * dt, w.y * dt, w.z * dt, 'XYZ')));

		// --- Kräfte --- Auftrieb: gerade bis zum kritischen Anstellwinkel, danach bricht er auf gut die Hälfte ein
		const a = Math.abs(alfa); let ca = a <= 1 ? a : Math.max(1 - 0.45 * weich(1, 1.5, a), 0) * (a * F.alfa > 1.0 ? Math.max(0, Math.sin(2 * Math.min(a * F.alfa, Math.PI / 2))) / 0.91 : 1);
		ca *= alfa < 0 ? -F.unten : 1;
		const auf = klemme(G * druck * ca * (1 + 0.12 * nah), -F.gMax * G * 1.1, F.gMax * G * 1.1);
		this.last = auf / G;
		// Richtung des Auftriebs: senkrecht zum Fahrtwind, in der Symmetrieebene des Flugzeugs
		_v.crossVectors(V, _l); if (_v.lengthSq() > 1e-6) _v.normalize(); else _v.copy(_u);
		const kD = this.kWid * (1.25 - 0.25 * Math.min(1, this.schub * 4));           // Leerlauf: Propeller bremst mit
		const wid = kD * s * s + G * druck * ca * ca * F.kInd * (1 - 0.4 * nah)       // Grund- und Auftriebswiderstand
			+ G * druck * 0.55 * Math.sin(Math.min(a * F.alfa, Math.PI / 2)) ** 2 * abriss // abgerissene Strömung
			+ G * druck * 0.5 * (vl / s) ** 2;                                          // schiebend
		const T = this.schubKraft(vf);
		const seite = -klemme(vl / s, -1, 1) * G * Math.min(druck, 6) * 1.1;            // Rumpf quer im Wind
		const ax = _v.x * auf + _f.x * T + _l.x * seite - V.x / s * wid, ay = _v.y * auf + _f.y * T + _l.y * seite - V.y / s * wid - G, az = _v.z * auf + _f.z * T + _l.z * seite - V.z / s * wid;
		// Koordinierte Kurve: Die Nase dreht mit der Flugbahn um die Hochachse mit
		const h2 = V.x * V.x + V.z * V.z, hor = Math.sqrt(h2) / s;
		if (h2 > 4) q.premultiply(_q.setFromAxisAngle(HOCH, klemme((ax * V.z - az * V.x) / h2, -1.8, 1.8) * weich(0.35, 0.7, hor) * weich(0.2, 0.8, druck) * dt));
		q.normalize();
		V.x += ax * dt; V.y += ay * dt; V.z += az * dt;
		this.v = V.length();
		if (this.v > F.vMax * 1.55) { V.multiplyScalar(F.vMax * 1.55 / this.v); this.v = F.vMax * 1.55; }
	}

	// Fahrwerk berührt den Boden: sanft aufsetzen (rollt weiter), hart = ein Hüpfer, zu hart/schief = Rückschlag
	aufsetzen(welt) {
		const F = this.flug, V = this.vel; this.achsen();
		const sinken = -V.y, nick = Math.asin(klemme(_f.y, -1, 1));
		const gut = _u.y > 0.7 && nick > -0.4 && nick < 0.75 && sinken < F.maxSetz;
		if (!gut) { this.rueckschlag(welt); return; }
		if (sinken > 0.4) this.ereignis = { art: 'landung', staerke: klemme(sinken / 7, 0.1, 1) };
		const gy = this.boden(welt, this.pos.x, this.pos.z, this.pos.y); if (gy !== null) this.pos.y = Math.max(this.pos.y, gy + 0.03);
		if (sinken > 2.6) { V.y = Math.min(2.2, sinken * 0.32); V.x *= 0.97; V.z *= 0.97; this.v = V.length(); this.w.multiplyScalar(0.4); return; } // Federbeine: hüpft noch einmal
		this.richtung = Math.atan2(_f.x, _f.z);
		this.v = Math.max(0, V.x * Math.sin(this.richtung) + V.z * Math.cos(this.richtung)); V.set(Math.sin(this.richtung) * this.v, 0, Math.cos(this.richtung) * this.v);
		this.nickG = nick; this.rollG = clamp1(Math.atan2(_l.y, _u.y), 0.5); this.hebel = Math.max(0, nick); this.w.set(0, 0, 0);
		this.amBoden = true; this.ueberzogen = 0; this.last = 1;
	}

	// Sanfter Rückschlag: kurz abprallen, Nase hoch, Flügel gerade, mit Mindesttempo weiterfliegen. Bei Hindernissen von der Wand weg.
	rueckschlag(welt) {
		const F = this.flug; this.achsen();
		let kurs = Math.hypot(_f.x, _f.z) > 0.25 ? Math.atan2(_f.x, _f.z) : this.richtung;
		// Wand? Dann in die freie Richtung drehen (acht Richtungen im Abstand von 4 m abtasten)
		let ax = 0, az = 0;
		for (let k = 0; k < 8; k++) { const w = k * PI4; const sx = Math.sin(w), sz = Math.cos(w); if (!welt.blockiert(this.pos.x + sx * 4, this.pos.z + sz * 4, 1.0)) { ax += sx; az += sz; } }
		if (ax * ax + az * az > 0.5) kurs = Math.atan2(ax, az); else kurs += Math.PI;
		const gy = this.boden(welt, this.pos.x, this.pos.z, this.pos.y) ?? this.pos.y;
		this.richtung = kurs;
		this.q.setFromEuler(_e.set(-0.28, kurs, 0, 'YXZ'));
		this.v = Math.max(this.v * 0.55, F.vAbriss * 1.45);
		this.vel.set(Math.sin(kurs) * 0.97, 0.24, Math.cos(kurs) * 0.97).multiplyScalar(this.v);
		this.w.set(0, 0, 0); this.stossT = 1.0;
		this.pos.y = Math.max(this.pos.y + 1.0, gy + 2.4);
		this.ereignis = { art: 'wand', staerke: klemme(this.v / 40, 0.25, 1) };
	}

	// ---------------- Boden ----------------
	bodenSchritt(dt, nick, roll, gier, e, welt) {
		const F = this.flug, v = this.v;
		const lenk = klemme(roll + gier, -1, 1);
		// Lenken mit Bugrad/Seitenruder: im Stand kaum, ab Schritttempo gut, schnell schwerer
		this.richtung += lenk * F.lenkBoden * (0.2 + 0.8 * Math.min(1, v / 5)) / (1 + v / 20) * dt;
		const sin = Math.sin(this.richtung), cos = Math.cos(this.richtung);
		const g0 = welt.boden(this.pos.x, this.pos.z, this.pos.y, 60);
		const mu = REIB[g0?.b ?? 7] ?? 0.15;
		const schubKraft = this.schubKraft(v);
		const bremst = !!e.stopp || ((e.brems || 0) > 0.3 && this.schub < 0.08);
		// Der Flügel trägt schon beim Rollen mit: Anstellwinkel = Nase gegen den Boden. Je mehr er trägt, desto weniger rollen und bremsen die Räder
		const trag = (v / F.vAbriss) ** 2 * klemme((this.nickG - (this.hangG || 0)) / F.alfa, 0, 1) * 1.12, last = klemme(1 - trag, 0, 1);
		this.last = 1;
		let nv = v;
		if (v < 0.3 && schubKraft <= mu * G * 1.05) nv = 0; // steht, Schub reicht nicht zum Losrollen
		else nv = Math.max(0, v + (schubKraft - this.kWid * v * v - (mu * G + (bremst ? F.bremse : 0)) * last - G * 0.5 * Math.sin(this.nickG - F.bodenNick * 0.5)) * dt);
		this.v = nv;
		let nx = this.pos.x + sin * nv * dt, nz = this.pos.z + cos * nv * dt;
		// Hindernisse am Boden: Nase und Flügelspitzen; wer nicht schon darin steckt und hineinrollen würde, bleibt stehen
		if (nv > 0.05) {
			const f = F.nase, w = F.spann * 0.9;
			const pts = [[sin * f, cos * f], [cos * w, -sin * w], [-cos * w, sin * w]];
			for (const [px, pz] of pts) if (welt.blockiert(nx + px, nz + pz, 0.8) && !welt.blockiert(this.pos.x + px, this.pos.z + pz, 0.8)) {
				if (this.v > 4) this.ereignis = { art: 'wand', staerke: klemme(this.v / 25, 0.2, 1) };
				this.v = 0; nx = this.pos.x; nz = this.pos.z; break;
			}
		}
		// Gelände unter den Rädern: Höhe der Mitte, Neigung vorn/hinten und links/rechts
		const gC = this.boden(welt, nx, nz, this.pos.y) ?? this.pos.y;
		const gV = this.boden(welt, nx + sin * 2.2, nz + cos * 2.2, gC) ?? gC, gH = this.boden(welt, nx - sin * 2.5, nz - cos * 2.5, gC) ?? gC;
		const gL = this.boden(welt, nx + cos * 1.3, nz - sin * 1.3, gC) ?? gC, gR = this.boden(welt, nx - cos * 1.3, nz + sin * 1.3, gC) ?? gC;
		const hang = Math.atan2(gV - gH, 4.7), seit = Math.atan2(gL - gR, 2.6);
		if (Math.abs(hang) > 0.6 && nv > 0.05) { this.v = 0; nx = this.pos.x; nz = this.pos.z; } // zu steil: Böschung
		this.pos.x = nx; this.pos.z = nz;
		this.hangG = hang;
		const yZiel = gC;
		this.pos.y = yZiel > this.pos.y ? yZiel : this.pos.y + (yZiel - this.pos.y) * Math.min(1, dt * 18);
		// Lage: Spornrad im Stand unten, hebt sich beim Rollen von selbst (drücken: früher); Ziehen hebt die Nase, sobald das Höhenruder Wind hat
		const wind = Math.sqrt(this.v * this.v + 0.3 * this.schub * F.vAbriss * F.vAbriss) / F.vAbriss;
		const zieh = klemme(-nick, 0, 1), druecke = klemme(nick, 0, 1);
		const hz = zieh * 0.24 * weich(0.75, 1.05, wind) + (1 - druecke) * 0.1 * weich(1.15, 1.45, this.v / F.vAbriss);
		this.hebel += (hz - this.hebel) * Math.min(1, dt * 2.6);
		const schwanz = F.bodenNick * (1 - weich(0.3 - 0.15 * druecke, 0.75 - 0.3 * druecke, this.v / F.vRot));
		const nickZiel = hang + Math.max(schwanz, this.hebel);
		this.nickG += (nickZiel - this.nickG) * Math.min(1, dt * 6); this.rollG += (seit - this.rollG) * Math.min(1, dt * 6);
		this.q.setFromEuler(_e.set(-this.nickG, this.richtung, this.rollG, 'YXZ'));
		this.vel.set(Math.sin(this.richtung) * this.v, (this.v * Math.sin(hang)) || 0, Math.cos(this.richtung) * this.v);
		// Abheben: Auftrieb größer als das Gewicht
		if (trag > 1.03 && this.v > F.vAbriss) { this.amBoden = false; this.w.set(0, 0, 0); this.pos.y += 0.06; this.vel.y = Math.max(this.vel.y, 0.3); }
	}

	// Pilot weg, Flugzeug in der Luft (Gastgeber): gleitet gerade nach unten und rollt aus
	sinke(dt, welt) {
		if (this.zielPos) { this.gruppe.position.copy(this.zielPos); this.gruppe.quaternion.copy(this.zielQuat); this.zielPos = null; }
		this.uebernimmAusModell();
		this.schub = 0; this.rotor = Math.max(0, this.rotor - dt / 3);
		this.v = Math.max(8, this.v - 3 * dt);
		const gy = this.boden(welt, this.pos.x, this.pos.z, this.pos.y) ?? this.pos.y;
		this.pos.x += Math.sin(this.richtung) * this.v * 0.7 * dt; this.pos.z += Math.cos(this.richtung) * this.v * 0.7 * dt;
		this.pos.y = Math.max(gy, this.pos.y - 6 * dt);
		this.q.setFromEuler(_e.set(-0.06, this.richtung, 0, 'YXZ'));
		if (this.pos.y <= gy) { this.amBoden = true; this.v = 0; this.nickG = this.flug.bodenNick; this.rollG = 0; this.q.setFromEuler(_e.set(-this.nickG, this.richtung, 0, 'YXZ')); }
		this.uebernimm(); this.dreheRotor(dt);
	}

	// Für Flugzeuge, die jemand anderes fliegt oder die leer stehen.
	folge(dt, welt) {
		if (this.zielPos) {
			this.vorQ.copy(this.gruppe.quaternion);
			netzLage.folge(this, dt); // Vorausrechnung statt Treppe (netzlage.js)
			this.pos.copy(this.gruppe.position); this.q.copy(this.gruppe.quaternion);
			// Ruderausschläge aus der Drehbewegung ablesen (bei Mitspielern kommt nur die Lage übers Netz)
			if (dt > 0.001) {
				_q.copy(this.vorQ).invert().multiply(this.gruppe.quaternion);
				const ang = 2 * Math.acos(klemme(_q.w, -1, 1)), s = Math.sqrt(Math.max(1e-9, 1 - _q.w * _q.w)), F = this.flug;
				const wx = _q.x / s * ang / dt, wy = _q.y / s * ang / dt, wz = _q.z / s * ang / dt;
				const a = ang > 3 ? 0 : 1;
				this.eing.nick = clamp1(wx / (F.nick * 0.7), 1) * a; this.eing.roll = clamp1(-wz / (F.rollen * 0.7), 1) * a; this.eing.gier = clamp1(wy / (F.gieren * 0.7), 1) * a;
			}
		}
		if (!this.fahrer) {
			this.rotor = Math.max(0, this.rotor - dt / 3); this.schub = 0; this.eing.nick = this.eing.roll = this.eing.gier = 0;
			// Abgestellt: auf den Boden stellen, wie er hier geladen ist (ferne Kacheln kennen nur grobe Höhen)
			if (this.amBoden && welt) { const y = this.boden(welt, this.pos.x, this.pos.z, this.pos.y); if (y !== null) { this.pos.y = y; this.gruppe.position.y = y; } }
		}
		this.dreheRotor(dt);
	}

	// Propeller, Ruder und Lichter (für alle Flugzeuge, auch fremde)
	dreheRotor(dt) {
		const m = this.modell, ro = this.rotor;
		m.prop.rotation.z -= ro * dt * m.rotorTempo;
		m.scheibe.material.opacity = klemme((ro - 0.3) * 0.5, 0, 0.3);
		// Ruderausschläge weich nachführen: Querruder gegenläufig, Höhenruder, Seitenruder
		const k = Math.min(1, dt * 10), E = this.eing, R = this.rd;
		R.n += (E.nick - R.n) * k; R.r += (E.roll - R.r) * k; R.g += (E.gier - R.g) * k;
		m.qL.rotation.x = R.r * 0.5; m.qR.rotation.x = -R.r * 0.5;
		m.hoehe.rotation.x = -R.n * 0.42; m.seite.rotation.y = -R.g * 0.45;
		// Positionslichter leuchten bei laufendem Motor, Blitz- und Rundumlicht blinken
		const t = performance.now(), an = ro > 0.15;
		m.navL.emissiveIntensity = an ? 3 : 0.12; m.navR.emissiveIntensity = an ? 3 : 0.12; m.navW.emissiveIntensity = an ? 2 : 0.12;
		const tr = t % 1300, tw = t % 1000;
		m.blinkRot.emissiveIntensity = an && tr < 140 ? 6 : 0.04;
		m.blinkWeiss.emissiveIntensity = an && (tw < 55 || (tw > 170 && tw < 225)) ? 8 : 0.04;
	}

	// Lage als kurze Zahlenliste fürs Netz (ro = Propeller-Drehzahl, b = steht am Boden); Ruderausschläge liest der Empfänger aus der Drehbewegung ab
	lage() { return this.alsLage(this.gruppe.position, this.gruppe.quaternion); }
	lageZiel() { if (!this.zielPos) return this.lage(); netzLage.rechne(this); return { ...this.alsLage(this.zielPos, this.zielQuat, true), ...netzLage.zielFelder(this) }; }
	alsLage(p, q, ohneV = false) { // v, g: Geschwindigkeit und Drehrate für die Vorausrechnung bei den anderen (netzlage.js)
		return { p: [r2(p.x), r2(p.y), r2(p.z)], q: [r4(q.x), r4(q.y), r4(q.z), r4(q.w)], s: r2(this.v), d: r4(this.richtung), ro: r2(this.rotor), b: this.amBoden ? 1 : 0,
			...(ohneV ? null : netzLage.bewegungsFelder(this.vx, this.vy, this.vz, this.amBoden ? 0 : _gw.copy(this.w).applyQuaternion(this.q).y)) };
	}
	setzeLage(l, sofort = false) {
		netzLage.merke(this, l, sofort);
		this.v = l.s || 0; this.richtung = l.d || 0;
		this.rotor = klemme(+l.ro || 0, 0, 1); this.amBoden = l.b !== 0;
		this.schub = klemme((this.rotor - 0.25) / 0.75, 0, 1); // Schub aus der Drehzahl zurückrechnen (für den Ton)
		if (sofort || !this.gruppe.visible) {
			this.gruppe.position.copy(this.zielPos); this.gruppe.quaternion.copy(this.zielQuat); this.pos.copy(this.zielPos); this.q.copy(this.zielQuat);
			this.gruppe.visible = true;
		}
	}
	// Beim Übernehmen des Steuers: Lage aus dem Modell zurück in die Flugwerte
	uebernimmAusModell() {
		this.pos.copy(this.gruppe.position); this.q.copy(this.gruppe.quaternion).normalize();
		_e.setFromQuaternion(this.q, 'YXZ');
		this.richtung = _e.y; this.nickG = -_e.x; this.rollG = _e.z; this.hebel = 0; this.stossT = 0;
		if (this.amBoden) this.v = Math.max(0, this.v); this.vel.set(0, 0, this.v).applyQuaternion(this.q); this.knueppel.n = this.knueppel.r = this.knueppel.g = 0;
		this.w.set(0, 0, 0); this.schub = this.amBoden ? 0 : klemme((this.rotor - 0.25) / 0.75, 0, 1);
	}
}
const PI4 = Math.PI / 4;
const clamp1 = (v, m) => Math.max(-m, Math.min(m, v));

// ---------------- Verfolgerkamera: folgt der Lage des Flugzeugs weich (auch in Schleifen und Rollen) ----------------
const kPos = new THREE.Vector3(), kBlick = new THREE.Vector3(), kQuer = new THREE.Vector3(), kZiel = new THREE.Vector3();
// kam = Kamera-Zustand aus main.js (versatz = seitlich umsehen, neig = hoch/runter umsehen, zoom), grund = Boden fürs Spiel. Rückgabe: Kamera-Hochrichtung.
export function flugKamera(camera, a, kam, dt, grund) {
	let z = a.kamZustand;
	a.achsen();
	if (!z || z.id !== a.id) z = a.kamZustand = { id: a.id, f: _f.clone(), u: _u.clone() };
	// Blickrichtung folgt mit Verzögerung (weicher Nachlauf), die Hochrichtung zu 45 % der Querlage (Horizont bleibt lesbar, Rollen sieht man trotzdem)
	z.f.lerp(_f, 1 - Math.exp(-dt * 4.5)).normalize();
	_v.copy(HOCH).multiplyScalar(0.55).addScaledVector(_u, 0.45).normalize();
	z.u.lerp(_v, 1 - Math.exp(-dt * 3)).normalize();
	z.u.addScaledVector(z.f, -z.u.dot(z.f)); if (z.u.lengthSq() < 1e-4) z.u.copy(HOCH); z.u.normalize();
	// Umsehen mit Maus/Stick: seitlich um die Hochrichtung, hoch/runter um die Querachse
	kBlick.copy(z.f).applyAxisAngle(z.u, kam.versatz);
	kQuer.crossVectors(z.u, kBlick).normalize();
	const hoch = THREE.MathUtils.clamp(kam.neig - 0.22, -0.4, 1.2);
	kBlick.applyAxisAngle(kQuer, -hoch * 0.8).normalize();
	const d = a.kamAbstand * kam.zoom;
	kZiel.copy(a.pos).addScaledVector(z.u, a.kamHoehe);
	kPos.copy(kZiel).addScaledVector(kBlick, -d).addScaledVector(z.u, 0.18 * d);
	// nicht ins Gelände: Mindesthöhe über Grund an der Kameraposition
	const g = grund.boden(kPos.x, kPos.z, kPos.y, 80);
	if (g && kPos.y < g.y + 1.2) kPos.y = g.y + 1.2;
	camera.position.copy(kPos);
	camera.up.copy(z.u);
	camera.lookAt(_v.copy(kZiel).addScaledVector(kBlick, 5));
	return z.u;
}
// Ego-Sicht: Kamera folgt der Lage des Flugzeugs starr, Umsehen als Zusatzdrehung (yaw = seitlich, hoch = hoch/runter)
const FLIP = new THREE.Quaternion().setFromAxisAngle(HOCH, Math.PI);
export function flugEgoDrehung(camera, a, yaw, hoch) {
	camera.up.set(0, 1, 0);
	camera.quaternion.copy(a.gruppe.quaternion).multiply(FLIP).multiply(_q2.setFromEuler(_e.set(hoch, yaw, 0, 'YXZ')));
}
