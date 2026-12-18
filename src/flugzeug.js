// Die zwei Kleinflugzeuge (14.12.2026): „Pfeil P1“ (Kunstflug-Einsitzer) und „Lerche L2“ (Buschflieger für zwei).
// Gleiche Schnittstelle wie der Hubschrauber (heli.js): Einsteigen, Mitfliegen, Netz, Ton, Licht laufen über dieselben Wege in main.js
// (istHeli = true heißt dort „fliegt“; istFlugzeug = true unterscheidet das Flugzeug). Flugrichtung ist +Z, links ist +X.
// Art-Nummern im Netz und im Fahrzeug-Menü: FLUG_ART0 (in main.js) = Nummer hinter den Driftwagen, danach die Lerche. Hinten anfügen, nie umsortieren.
//
// Flugphysik (arcade-nah, aber echtes Fluggefühl):
//  · Schub ist eine Reglerstellung (Leertaste/RT mehr, Shift/LT weniger) und bleibt stehen. Tempo = Schub − Luftwiderstand ± Hangabtrieb (Steigen bremst, Sturz beschleunigt).
//  · Nicken/Rollen/Gieren drehen das Flugzeug um seine eigenen Achsen (Schleifen, Rollen, Rückenflug gehen). Die Wirkung wächst mit dem Tempo,
//    bleibt aber auch langsam bei 30 % (nie unfliegbar); bei hohem Tempo nimmt die Nick-Rate ab (Eckgeschwindigkeit, keine 20 g).
//  · Querlage dreht die Flugrichtung (Kurve); ohne Eingabe stabilisiert sich das Flugzeug (die Lerche stark, der Pfeil schwach und hält auch Rückenlage).
//  · Strömungsabriss sanft: unter der Überziehgeschwindigkeit fällt die Nase von selbst, das Flugzeug sackt durch und fängt sich im Sturz wieder.
//  · Am Boden rollt es mit Lenkung (A/D, Seitenruder), hebt ab, wenn Tempo und „Ziehen“ reichen; Landung auf Straße/Wiese/Landeplatz.
//  · Harte Landung, Hindernis (Haus, Baum, Mauer) oder Bodenberührung mit Flügel/Nase: sanfter Rückschlag (kurzes Abprallen, Nase hoch, weiterfliegen), kein Schaden, kein Neustart nötig.
import * as THREE from 'three';
import { registriereFahrzeug, meldeFahrzeugAb } from './autos.js';
import { baueKunstflug, baueBuschflieger } from './flugzeug_modelle.js';
import * as netzLage from './fahrzeuge/netzlage.js'; // flüssiges Mitfliegen (Mitflieger, Zuschauer), 18.12.2026

const G = 9.81;
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
const weich = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const r2 = v => Math.round(v * 100) / 100, r4 = v => Math.round(v * 10000) / 10000;
const HOCH = new THREE.Vector3(0, 1, 0), RUNTER = new THREE.Vector3(0, -1, 0);

// Flugwerte. vMax = Höchsttempo bei vollem Schub im Geradeausflug (m/s), vAbriss = Überziehgeschwindigkeit, vRot = Tempo zum Abheben,
// aSchub = Beschleunigung bei vollem Schub (m/s²), nick/rollen/gieren = Drehraten bei vollem Ausschlag (rad/s), vEcke = oberhalb wird die Nick-Rate kleiner,
// kurve = Stärke der Kurve aus der Querlage, stab* = Selbststabilisierung ohne Eingabe, abriss = Nase-Fällen im Abriss (rad/s), sinkMax = Durchsacken (m/s),
// bodenNick = Schwanzlage am Boden (rad), nase/spann/heck = Punkte für die Hinderniskontrolle (m).
// Quelle der Größenordnung: Kunstflugmaschinen der Klasse Extra 300 (Höchsttempo ca. 300 km/h, Rollrate über 300 °/s) und STOL-Buschflieger der Klasse Cessna 180 /
// Bush Hawk (Reiseflug ca. 180 km/h, Überziehen ca. 55 km/h, Start unter 100 m) – aus dem Gedächtnis, im Spiel bewusst vereinfacht.
export const FLUG_KUNST = {
	vMax: 85, vAbriss: 24, vRot: 27, aSchub: 11, hang: 0.85, nick: 2.4, rollen: 4.4, gieren: 0.9, vEcke: 38, kurve: 1.8,
	stabNick: 0.12, stabRoll: 0.4, invers: true, abriss: 1.0, sinkMax: 9, maxHoehe: 700, bodenNick: 0.11, bremse: 7, lenkBoden: 0.95, maxSetz: 11,
	nase: 3.0, spann: 3.5, heck: 3.4, gewicht: 1,
};
export const FLUG_BUSCH = {
	vMax: 50, vAbriss: 15, vRot: 17.5, aSchub: 7.5, hang: 0.85, nick: 1.1, rollen: 1.7, gieren: 0.6, vEcke: 30, kurve: 1.7,
	stabNick: 0.5, stabRoll: 1.5, invers: false, abriss: 0.8, sinkMax: 8, maxHoehe: 600, bodenNick: 0.09, bremse: 6, lenkBoden: 0.8, maxSetz: 9,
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
		this.richtung = 0; this.v = 0; this.schub = 0; this.sink = 0; this.neig = 0; this.wank = 0;
		this.vx = 0; this.vy = 0; this.vz = 0;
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
	set tempo(t) { this.v = t; }

	stelle(x, y, z, richtung = 0) {
		this.pos.set(x, y, z); this.richtung = richtung; this.v = 0; this.schub = 0; this.sink = 0; this.rotor = 0;
		this.amBoden = true; this.nickG = this.flug.bodenNick; this.rollG = 0; this.hebel = 0; this.stossT = 0; this.w.set(0, 0, 0);
		this.vx = this.vy = this.vz = 0; this.zielPos = null;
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
		this.vx = _f.x * this.v; this.vz = _f.z * this.v; this.vy = _f.y * this.v - this.sink;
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
			if (py < gy + 0.05 || py < this.hindernis(welt, px, pz, gy)) return 1;
		}
		const gy = this.boden(welt, x, z, y);
		if (gy !== null && y <= gy + 0.02) return 2;
		const h = this.hindernis(welt, x, z, gy ?? y, 1.2);
		if (y + 0.5 < h) return 1;
		return 0;
	}

	// Flugverhalten für das Flugzeug, das der eigene Spieler fliegt.
	// eingabe: { vor: -1..1 (vor = Nase runter), lenk: -1..1 (links positiv, rollen), gier: -1..1 (links positiv, Seitenruder), hoch: -1..1 (Schub mehr/weniger), brems, stopp }
	fahre(dt, e, welt) {
		const F = this.flug;
		const nick = klemme(e.vor || 0, -1, 1), roll = klemme(e.lenk || 0, -1, 1), gier = klemme(e.gier || 0, -1, 1), hoch = e.hoch || 0;
		this.eing.nick = nick; this.eing.roll = roll; this.eing.gier = gier;
		this.hochTon = hoch; this.vorTon = nick;
		this.schub = klemme(this.schub + hoch * (hoch > 0 ? 0.6 : 0.9) * dt, 0, 1);
		this.rotor += ((0.25 + 0.75 * this.schub) - this.rotor) * Math.min(1, dt * (this.rotor < 0.2 ? 3.5 : 2.4));
		this.stossT = Math.max(0, this.stossT - dt);
		if (this.amBoden) this.bodenSchritt(dt, nick, roll, gier, e, welt); else this.luftSchritt(dt, nick, roll, gier, welt);
		this.leseWinkel();
		this.uebernimm();
		this.dreheRotor(dt);
	}

	// ---------------- Luft ----------------
	luftSchritt(dt, nick, roll, gier, welt) {
		const F = this.flug, v = this.v, q = this.q;
		this.achsen();
		const hilfe = this.stossT > 0 ? 1 : 0;
		// Wirkung der Ruder: wächst mit dem Tempo (mindestens 30 %), bei hohem Tempo sinkt die Nick-Rate
		const auth = 0.3 + 0.7 * weich(0.1 * F.vAbriss, 0.95 * F.vAbriss, v), ecke = Math.min(1, F.vEcke / Math.max(v, 1));
		let wx = nick * F.nick * auth * ecke, wz = -roll * F.rollen * auth, wy = gier * F.gieren * auth;
		// Selbststabilisierung: ohne Eingabe geht die Nase zum Horizont, und die Flügel gehen waagerecht (Pfeil: nur schwach, Rückenlage bleibt)
		if (Math.abs(nick) < 0.06 && (_u.y > 0.15 || hilfe)) wx += klemme(Math.asin(klemme(_f.y, -1, 1)) * F.stabNick * (1 + 3 * hilfe), -0.9, 0.9);
		if (Math.abs(roll) < 0.06 && Math.hypot(_f.x, _f.z) > 0.3) {
			_ur.set(0, 1, 0).addScaledVector(_f, -_f.y).normalize(); _lr.crossVectors(_ur, _f).normalize();
			const phi = Math.atan2(_l.dot(_ur), _l.dot(_lr)); // Querlage: 0 = waagerecht, + = linker Flügel oben
			if (!F.invers || Math.abs(phi) < 2.2 || hilfe) wz += klemme(-phi * F.stabRoll * (1 + 2 * hilfe), -2.4, 2.4);
		}
		const k = Math.min(1, dt * 8);
		this.w.x += (wx - this.w.x) * k; this.w.y += (wy - this.w.y) * k; this.w.z += (wz - this.w.z) * k;
		q.multiply(_q.setFromEuler(_e.set(this.w.x * dt, this.w.y * dt, this.w.z * dt, 'XYZ')));
		// Kurve aus der Querlage: Der Auftrieb zeigt zur Seite und dreht die Flugrichtung um die Hochachse
		const hor = Math.hypot(_f.x, _f.z);
		const dpsi = klemme(-_l.y * F.kurve * (G / Math.max(v, F.vAbriss)) * hor, -1.6, 1.6);
		q.premultiply(_q.setFromAxisAngle(HOCH, dpsi * dt));
		// Strömungsabriss: Unter der Überziehgeschwindigkeit kippt die Nase von selbst nach unten (sanft, ohne Trudeln)
		const L = weich(F.vAbriss * 0.7, F.vAbriss, v);
		if (L < 1) {
			_v.crossVectors(_f, RUNTER);
			if (_v.lengthSq() < 0.04) _v.copy(_l).multiplyScalar(_f.y > 0 ? 1 : -1);  // Nase fast senkrecht (Rutsch nach hinten): Kippen um die Querachse
			if (_v.lengthSq() > 0.01) { _v.normalize(); q.premultiply(_q.setFromAxisAngle(_v, F.abriss * (1 - L) * dt * (_f.y > -0.8 ? 1 : 0.2))); }
		}
		q.normalize();
		this.achsen();
		// Tempo: Schub − Luftwiderstand − Hangabtrieb
		const kD = F.aSchub / (F.vMax * F.vMax);
		const schubKraft = F.aSchub * this.schub * (this.rotor > 0.4 ? 1 : 0);
		this.v = klemme(v + (schubKraft - kD * v * v - G * F.hang * _f.y) * dt, 0, F.vMax * 1.5);
		this.sink += ((1 - L) * F.sinkMax - this.sink) * Math.min(1, dt * 2.2);
		// Weg dieses Bildes in Teilstücken von höchstens 2,5 m (Hindernisse und Boden)
		this.rechnePunkte();
		const vx = _f.x * this.v, vy = _f.y * this.v - this.sink, vz = _f.z * this.v;
		const n = Math.max(1, Math.ceil(Math.hypot(vx, vy, vz) * dt / 2.5));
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
		// Höhengrenze: oberhalb nur noch sanft zurück
		const gy = this.boden(welt, this.pos.x, this.pos.z, this.pos.y);
		if (gy !== null && this.pos.y > gy + F.maxHoehe) { this.pos.y = gy + F.maxHoehe; if (_f.y > 0) this.w.x += 0.5 * dt * 10; }
	}

	// Fahrwerk berührt den Boden: Sanft aufsetzen (rollt weiter) oder zu hart/schief = Rückschlag
	aufsetzen(welt) {
		const F = this.flug; this.achsen();
		const vyv = _f.y * this.v - this.sink, nick = Math.asin(klemme(_f.y, -1, 1));
		const gut = _u.y > 0.55 && nick > -0.5 && nick < 0.75 && -vyv < F.maxSetz;
		if (!gut) { this.rueckschlag(welt); return; }
		this.richtung = Math.atan2(_f.x, _f.z);
		this.v = this.v * Math.cos(nick);
		this.nickG = nick; this.rollG = clamp1(Math.atan2(_l.y, _u.y), 0.5); this.hebel = Math.max(0, nick); this.sink = 0; this.w.set(0, 0, 0);
		this.amBoden = true;
		const gy = this.boden(welt, this.pos.x, this.pos.z, this.pos.y); if (gy !== null) this.pos.y = Math.max(this.pos.y, gy);
		this.ereignis = { art: 'landung', staerke: klemme(-vyv / 9, 0.1, 1) };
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
		this.v = Math.max(this.v * 0.55, F.vAbriss * 1.3);
		this.sink = 0; this.w.set(0, 0, 0); this.stossT = 1.0;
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
		const kD = F.aSchub / (F.vMax * F.vMax);
		const schubKraft = F.aSchub * this.schub * (this.rotor > 0.4 ? 1 : 0);
		const bremst = !!e.stopp || ((e.brems || 0) > 0.3 && this.schub < 0.08);
		// Hangabtrieb aus der Geländeneigung (nickG enthält sie)
		let nv = v;
		if (v < 0.3 && schubKraft <= mu * G * 1.05) nv = 0; // steht, Schub reicht nicht zum Losrollen
		else nv = Math.max(0, v + (schubKraft - kD * v * v - mu * G - (bremst ? F.bremse : 0) - G * 0.5 * Math.sin(this.nickG - F.bodenNick * 0.5)) * dt);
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
		const yZiel = gC;
		this.pos.y = yZiel > this.pos.y ? yZiel : this.pos.y + (yZiel - this.pos.y) * Math.min(1, dt * 18);
		// Lage: Schwanz sinkt im Stand, hebt sich beim Rollen; vor dem Abheben „Ziehen“ hebt die Nase
		const vRotA = F.vRot * 0.85;
		let hz = 0;
		if (this.v > vRotA) hz = klemme(-nick, 0, 1) * 0.32 + (this.v > F.vRot * 1.15 ? 0.09 : 0);
		this.hebel += (hz - this.hebel) * Math.min(1, dt * 3);
		const schwanz = F.bodenNick * (1 - weich(0.15 * F.vRot, 0.8 * F.vRot, this.v));
		const nickZiel = hang + schwanz + this.hebel;
		this.nickG += (nickZiel - this.nickG) * Math.min(1, dt * 6); this.rollG += (seit - this.rollG) * Math.min(1, dt * 6);
		this.q.setFromEuler(_e.set(-this.nickG, this.richtung, this.rollG, 'YXZ'));
		// Abheben
		if (this.v >= F.vAbriss * 1.08 && this.hebel > 0.06) { this.amBoden = false; this.sink = 0; this.w.set(0, 0, 0); this.pos.y += 0.25; }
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
		this.richtung = _e.y; this.nickG = -_e.x; this.rollG = _e.z; this.hebel = 0; this.sink = 0; this.stossT = 0;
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
