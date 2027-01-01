// Die Fahrzeuge: acht Pkw nach der Wunschliste (04./05.12.2026), ohne echte Markenlogos (abgewandelte Embleme, embleme.js), im Code gebaut.
// Die Formen stehen in fahrzeuge/modelle.js, der Baukasten in fahrzeuge/karosserie.js. Fahrtrichtung ist +Z.
// Hier: Fuhrpark, Kennzeichen, Fahrzeuglicht und das Fahrverhalten.
import * as THREE from 'three';
import { baueKarosserie, setzeSpiegelung, tuneKarosserie, raeumeTuning } from './fahrzeuge/karosserie.js';
import { MODELLE } from './fahrzeuge/modelle.js';
import { baueInnenraum } from './fahrzeuge/innenraum.js';
import { pruefeTuning, tuningWerte, wirkung } from './fahrzeuge/tuning.js';
import { holeKontext, ausgang, strauchTon } from './ton.js'; // Ton
import { gleite } from './fahrzeuge/wand.js';
import { setzeUntergrund, startUntergrund, rauheit } from './fahrzeuge/untergrund.js';
import { fahrwerk, startFahrwerk, bodenwelle } from './fahrzeuge/fahrwerk.js'; // Federung, Hüpfen, Sprünge

// Die acht Autos im Spiel: Modell, Lackfarbe, Kennzeichen (HZ = Landkreis Harz). Die Reihenfolge ist bei allen
// Spielern gleich (sie ist die „Art“ eines Autos im Netz und im Fahrzeug-Menü) – nur hinten anfügen, nie umsortieren.
// Jedes Auto steht einmal fest in der Welt (Kennung = Platz in dieser Liste); weitere holt man sich per Fahrzeug-Menü.
// antrieb = Grundcharakter (siehe ANTRIEB unten), fahr = Abweichungen davon für dieses Auto.
// technik = Datenblatt der gewählten Motorisierung (seit 04.12.2026 fahren die Autos wie die echten): kw = Leistung,
// kg = Leergewicht, vmax = Höchstgeschwindigkeit in km/h (abgeregelt: elektronisch begrenzt), null100 = Sekunden
// von 0 auf 100 km/h, cwA = Luftwiderstand (cw-Wert mal Stirnfläche in m²). Daraus rechnet stimmeAb() die Zugkraft.
// ort = fester Stellplatz in der Welt { x, y, z, grad: Fahrtrichtung, nick, wank } statt eines Platzes am Start
// (Hof West; y/nick/wank sind dort am Boden gemessen, weil die Kachel beim Spielstart noch nicht geladen ist).
// Stellplätze auf dem Hof West (West): kleiner Wagen vor dem Unterstand, Kompakter am Ende der Zufahrt
const HOF_RIMBECK = [
	{ x: -5897.74, y: -17.173, z: -3134.77, grad: -22.6, nick: 0.0152, wank: 0.0111 },
	{ x: -5901.28, y: -17.232, z: -3138.65, grad: 104.68, nick: -0.0068, wank: -0.0049 },
];
const GOLF_TECHNIK = { motor: '1.4 TSI, 110 kW (150 PS), Frontantrieb, 6-Gang', kw: 110, kg: 1270, vmax: 216, null100: 8.2, cwA: 0.61 };
export const FUHRPARK = [
	{ modell: 'golf7', typ: 'kompakt', farbe: 0x75726e, metallic: true, name: 'Golf 7 R-Line grau', kz: 'HZ OW 101', antrieb: 'front', fahr: { traege: 0.95 }, technik: GOLF_TECHNIK },
	{ modell: 'leonst', typ: 'kombi', farbe: 0xe8e9ea, metallic: false, name: 'Leon ST weiß', kz: 'HZ OW 102', antrieb: 'front', fahr: { traege: 1.05 }, technik: { motor: '1.5 TSI FR, 110 kW (150 PS), Frontantrieb, 6-Gang', kw: 110, kg: 1316, vmax: 215, null100: 8.3, cwA: 0.64 } },
	{ modell: 'e90', typ: 'limousine', farbe: 0x0b0c0e, metallic: true, name: '3er E90 schwarz', kz: 'HZ OW 103', antrieb: 'heck', fahr: {}, technik: { motor: '320d, 135 kW (184 PS), Heckantrieb, 6-Gang', kw: 135, kg: 1505, vmax: 235, null100: 7.5, cwA: 0.57 } },
	{ modell: 'passatb7', typ: 'kombi', farbe: 0x0e0f11, metallic: true, name: 'Passat Variant schwarz', kz: 'HZ OW 104', antrieb: 'front', fahr: { traege: 1.2 }, technik: { motor: '2.0 TDI, 103 kW (140 PS), Frontantrieb, 6-Gang', kw: 103, kg: 1571, vmax: 210, null100: 10.0, cwA: 0.68 } },
	{ modell: 'a4allroad', typ: 'kombi', farbe: 0x66696b, metallic: true, name: 'A4 Allroad nardograu', kz: 'HZ OW 105', antrieb: 'allrad', fahr: {}, technik: { motor: '45 TFSI quattro, 195 kW (265 PS), Allrad, 7-Gang S tronic', kw: 195, kg: 1725, vmax: 250, abgeregelt: true, null100: 6.0, cwA: 0.75 } },
	// Nr 6 (roter Golf) ist seit 07.12.2026 aus Spiel und Fahrzeug-Menü genommen (entfallen: true). Der Platz bleibt in der Liste,
	// damit Citigo/Golf 8/Hubschrauber/Motorräder ihre Kennung (= Art) im Netz behalten. Nie löschen oder umsortieren.
	{ modell: 'golf7', typ: 'kompakt', farbe: 0xa81c17, metallic: false, name: 'Golf 7 R-Line rot', kz: 'HZ OW 106', antrieb: 'front', fahr: { traege: 0.95 }, technik: GOLF_TECHNIK, entfallen: true },
	// Hof West (05.12.2026): zwei weiße Autos, stehen fest auf dem Hof. Datenblatt-Werte aus dem Gedächtnis (nicht nachgeschlagen).
	{ modell: 'citigo', typ: 'kleinstwagen', farbe: 0xeeefee, metallic: false, name: 'Citigo weiß', kz: 'HZ OW 107', antrieb: 'front', fahr: { traege: 0.85 }, ort: HOF_RIMBECK[0],
		technik: { motor: '1.0 MPI, 44 kW (60 PS), Frontantrieb, 5-Gang', kw: 44, kg: 929, vmax: 160, null100: 14.4, cwA: 0.66 } },
	{ modell: 'golf8', typ: 'kompakt', farbe: 0xf0f1f1, metallic: false, name: 'Golf 8 R-Line weiß', kz: 'HZ OW 108', antrieb: 'front', fahr: { traege: 0.95 }, ort: HOF_RIMBECK[1],
		technik: { motor: '1.5 eTSI, 110 kW (150 PS), Frontantrieb, 7-Gang DSG', kw: 110, kg: 1380, vmax: 224, null100: 8.5, cwA: 0.61 } },
];

// Fahrcharakter je Antriebsart. zug = so viel Beschleunigung (m/s²) bringen die Antriebsräder höchstens auf die Straße ·
// vornAnteil = Anteil des Antriebs an der Vorderachse · rutschV/rutschH = so viel Seitenhalt verliert die Achse bei
// Vollgas (Heckantrieb: das Heck kommt, Frontantrieb: schiebt über die Vorderräder) · griffV/griffH = Seitenhalt ·
// traege = Trägheit beim Drehen · daempf = beruhigt das Drehen · gegenlenk = Hilfe beim Gegenlenken im Drift ·
// fang = so stark fängt Gegenlenken das Auto wieder ein (Spielhilfe, damit Driften gut beherrschbar bleibt) ·
// driftlust = so weit lässt das Auto den Drift zu, wenn man weiter in die Kurve lenkt (1 = gar keine Hilfe mehr).
// Nur bei Bedarf je Auto (fahr): lenkRate = Tempo der Lenkung (Standard 8) · driftHalt = 0…1, so viel vom Haltverlust unter Gas (rutschH)
// kommt bei großem Schräglauf des Hecks zurück (Standard 0; Driftwagen: Drift pendelt sich ein).
export const ANTRIEB = {
	front: { zug: 6.0, vornAnteil: 1, rutschV: 0.3, rutschH: 0, griffV: 1.0, griffH: 1.1, traege: 1.1, daempf: 1.2, gegenlenk: 0.6, fang: 1, driftlust: 0.5 },
	heck: { zug: 6.6, vornAnteil: 0, rutschV: 0, rutschH: 0.58, griffV: 1.0, griffH: 1.06, traege: 1.05, daempf: 1.0, gegenlenk: 0.7, fang: 1, driftlust: 0.8 },
	allrad: { zug: 9, vornAnteil: 0.5, rutschV: 0.1, rutschH: 0.12, griffV: 1.1, griffH: 1.22, traege: 1.15, daempf: 1.5, gegenlenk: 0.55, fang: 1.2, driftlust: 0.3 },
};

// Fahrleistung aus dem Datenblatt: Über einer Grenzgeschwindigkeit gilt Kraft = Leistung / Tempo, darunter begrenzt
// der erste Gang (anfahr). Dagegen stehen Rollwiderstand und Luftwiderstand (wächst mit dem Quadrat des Tempos).
// leistung = Leistung am Rad je kg, genau so groß, dass die Höchstgeschwindigkeit herauskommt (bei abgeregelten Autos
// die echte Leistung minus 10 % Verlust, dafür ein Begrenzer). anfahr wird so gesucht, dass 0–100 km/h stimmt:
// Darin stecken Schaltpausen und das Drehzahlband, die hier nicht einzeln gerechnet werden.
const G = 9.81, ROLL = 0.012 * G, LUFT = 0.6; // LUFT = halbe Luftdichte
export function stimmeAb(T, zug) {
	const m = T.kg + 75, luft = LUFT * T.cwA / m, vEnde = T.vmax / 3.6; // 75 kg Fahrer wie in der Norm
	const bedarf = (ROLL + luft * vEnde * vEnde) * vEnde, motor = T.kw * 1000 * 0.9 / m;
	const leistung = T.abgeregelt ? Math.max(bedarf, motor) : bedarf;
	const zeit = a => { let u = 0, t = 0; while (u < 100 / 3.6 && t < 40) { u += (Math.min(a, leistung / Math.max(u, 0.5)) - ROLL - luft * u * u) * 0.004; t += 0.004; } return t; };
	let a = 1.5, b = zug;
	for (let i = 0; i < 24; i++) { const mitte = (a + b) / 2; if (zeit(mitte) > T.null100) a = mitte; else b = mitte; }
	return { leistung, luft, anfahr: (a + b) / 2, vEnde, masse: m, null100: zeit((a + b) / 2) }; // null100 = gerechnete Zeit 0–100 km/h (für die Anzeige im Tuning)
}

function kzBild(text) {
	const c = document.createElement('canvas'); c.width = 256; c.height = 56;
	const x = c.getContext('2d');
	x.fillStyle = '#f7f7f4'; x.fillRect(0, 0, 256, 56);
	x.fillStyle = '#1b3fa0'; x.fillRect(0, 0, 24, 56);
	x.strokeStyle = '#111'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, 253, 53);
	x.fillStyle = '#111'; x.font = '700 38px "Segoe UI", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
	x.fillText(text, 140, 30, 220);
	// EU-Feld: Sternenkranz und „D“ (15.12.2026)
	x.fillStyle = '#ffd42a'; for (let i = 0; i < 12; i++) { const w = i / 12 * 6.2832; x.fillRect(12 + Math.cos(w) * 7 - 1, 16 + Math.sin(w) * 7 - 1, 2.2, 2.2); }
	x.fillStyle = '#fff'; x.font = '700 15px "Segoe UI", system-ui, sans-serif'; x.fillText('D', 12, 43);
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
	return t;
}
export const kennzeichen = text => new THREE.MeshBasicMaterial({ map: kzBild(text) });

// Seitenprofil (z = vorn/hinten, y = hoch) zu einem Körper der Breite b aufziehen.
export function profilKoerper(punkte, b, material, rund = 0.04) {
	const form = new THREE.Shape();
	punkte.forEach((p, i) => {
		if (p.bogen) form.absarc(p.z, p.y, p.r, Math.PI, 0, true); // Radkasten
		else if (i === 0) form.moveTo(p.z, p.y); else form.lineTo(p.z, p.y);
	});
	form.closePath();
	const geo = new THREE.ExtrudeGeometry(form, { depth: b - rund * 2, bevelEnabled: true, bevelThickness: rund, bevelSize: rund, bevelSegments: 3, curveSegments: 12 });
	geo.translate(0, 0, -(b - rund * 2) / 2);
	geo.rotateY(-Math.PI / 2); // Profil-x → Welt-z (Fahrtrichtung)
	return new THREE.Mesh(geo, material);
}

// Baut das 3D-Modell eines Autos. glanz = Lack mit Klarlack-Schicht (nur Stufe „hoch“).
// Rückgabe: { gruppe, raeder, vorderraeder, radstand, laenge, zVorn, zHinten, sitze, licht, spur, radR, … }
export function baueAuto(spec, glanz = false) {
	return baueKarosserie(MODELLE[spec.modell], { farbe: spec.farbe, metallic: spec.metallic, kzMaterial: kennzeichen(spec.kz), glanz, lichtAus: LICHT_AUS });
}

// ---------- Fahrzeuglicht (Schnittstelle für Tag und Nacht) ----------
// Jedes Fahrzeug (Auto, Heli) hat fahrzeug.licht = { vorn: [Material], hinten: [Material], ort, ziel }.
// setzeFahrzeugLicht(true) lässt Scheinwerfer und Rücklichter aller Fahrzeuge leuchten (nur das Material glüht,
// das kostet nichts). Ein einziger echter Lichtkegel (SpotLight) hängt am eigenen bzw. nächsten Fahrzeug:
// pflegeFahrzeugLicht() einmal pro Bild. Mehr echte Lichter wären fürs Handy zu teuer.
export const LICHT_AUS = { vorn: 0.15, hinten: 0.12 };   // Glühen der Lampen bei Licht aus
export const LICHT_AN = { vorn: 4, hinten: 2.4, kegel: 900 }; // … bei Licht an; kegel = Stärke des SpotLights (Candela)
const fahrzeuge = new Set();
let lichtAn = false, strahler = null;

function schalte(f, an) {
	for (const m of f.licht.vorn) m.emissiveIntensity = an ? LICHT_AN.vorn : LICHT_AUS.vorn;
	for (const m of f.licht.hinten) m.emissiveIntensity = an ? LICHT_AN.hinten : LICHT_AUS.hinten;
}
export function registriereFahrzeug(f) { fahrzeuge.add(f); schalte(f, lichtAn); }
// Ein Fahrzeug verschwindet (geholtes Fahrzeug wird entfernt): Licht und Hupe abmelden. Der echte Lichtkegel
// bleibt in der Szene (siehe pflegeFahrzeugLicht), er hängt nur nicht mehr an diesem Fahrzeug.
export function meldeFahrzeugAb(f) {
	fahrzeuge.delete(f);
	if (strahler && strahler.parent === f.gruppe) { strahler.intensity = 0; (f.gruppe.parent || f.gruppe).add(strahler, strahler.target); }
	const h = hupen.get(f);
	if (h) { h.laut.gain.setTargetAtTime(0, ton.currentTime, 0.02); h.quellen.forEach(o => o.stop(ton.currentTime + 0.15)); hupen.delete(f); }
}
// Licht aller Fahrzeuge an oder aus. Standard: aus.
export function setzeFahrzeugLicht(an) {
	lichtAn = !!an;
	for (const f of fahrzeuge) schalte(f, lichtAn);
	if (strahler && !lichtAn) strahler.intensity = 0;
}
export function fahrzeugLichtAn() { return lichtAn; }
// Einmal pro Bild: hängt den echten Lichtkegel an dieses Fahrzeug (null = keins in der Nähe).
// Das SpotLight entsteht erst beim ersten Einschalten und bleibt dann in der Szene (Stärke 0 statt entfernen,
// sonst müsste die Grafikkarte bei jedem Wechsel alle Oberflächen neu übersetzen).
export function pflegeFahrzeugLicht(fahrzeug) {
	pflegeSpiegelung();
	if (!lichtAn || !fahrzeug) { if (strahler) strahler.intensity = 0; return; }
	if (!strahler) { strahler = new THREE.SpotLight(0xfff2d6, 0, 80, 0.55, 0.6, 1.5); strahler.castShadow = false; }
	if (strahler.parent !== fahrzeug.gruppe) {
		fahrzeug.gruppe.add(strahler, strahler.target);
		strahler.position.copy(fahrzeug.licht.ort); strahler.target.position.copy(fahrzeug.licht.ziel);
	}
	strahler.intensity = LICHT_AN.kegel;
}

// Der Lack spiegelt ein kleines Himmelsbild. Nachts wird die Spiegelung mit dem Himmelslicht der Szene dunkler.
let himmel = null;
function pflegeSpiegelung() {
	if (!himmel) { const f = fahrzeuge.values().next().value; himmel = f?.gruppe.parent?.children.find(o => o.isHemisphereLight) || null; if (!himmel) return; }
	const c = himmel.color;
	setzeSpiegelung(THREE.MathUtils.clamp((0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) * himmel.intensity / 1.1, 0.05, 1));
}

const V_RUECK = 9;     // m/s rückwärts
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
// Reifen: Seitenkraft (Anteil der Höchstkraft) je Schräglaufwinkel. Gipfel bei ca. 8°, danach rutscht der Reifen
// und hält nur noch 70–90 %. Genau dieser Abfall lässt das Heck ausbrechen und macht Driften möglich.
const reifen = winkel => Math.sin(1.5 * Math.atan(12.4 * winkel));
const hilf = new THREE.Vector3(), hilfQ = new THREE.Quaternion(), hilfQ2 = new THREE.Quaternion(), HOCH = new THREE.Vector3(0, 1, 0);

// Ein Auto in der Welt: Position, Richtung, Tempo und wer am Steuer sitzt.
// id = feste Kennung im Netz (bleibt, solange es das Auto gibt) · opt.art = welches Auto aus FUHRPARK (Standard: id) ·
// opt.kz = eigenes Kennzeichen (für geholte Autos) · opt.glanz = Klarlack · opt.spec + opt.baue = Datenblatt und Modellbauer eines Motorrads
export class Auto {
	constructor(id, scene, opt = {}) {
		this.id = id; this.art = opt.art ?? id;
		const basis = opt.spec || FUHRPARK[this.art]; // opt.spec/opt.baue: andere Fahrzeuge mit Auto-Schnittstelle (Motorrad, moto.js)
		this.spec = opt.kz ? { ...basis, kz: opt.kz } : basis;
		this.modell = (opt.baue || baueAuto)(this.spec, !!opt.glanz);
		this.gruppe = this.modell.gruppe;
		this.gruppe.rotation.order = 'YXZ';
		this.gruppe.visible = false;
		scene.add(this.gruppe);
		this.pos = new THREE.Vector3();
		this.fahr = { ...ANTRIEB[this.spec.antrieb || 'front'], ...this.spec.fahr };
		Object.assign(this.fahr, stimmeAb(this.spec.technik, this.fahr.zug)); // echte Fahrleistung: leistung, luft, anfahr, vEnde, masse
		this.fahrSerie = { ...this.fahr };                         // Werte ab Werk (Tuning rechnet immer von hier aus)
		this.tw = { grip: 1, brems: 1, wank: 1, nick: 1 };        // Tuning-Wirkung auf Seitenhalt, Bremse, Wanken und Nicken (fahrzeuge/tuning.js, wirkung)
		// Fürs Rammen: Rechteck in der Draufsicht (halbe Länge/Breite), Masse und Trägheit beim Drehen
		const L = this.modell.laenge, B = this.modell.breite;
		this.kasten = { hl: L / 2 - 0.03, hb: B / 2, vz: 0 };
		this.masse = this.fahr.masse; this.traegheit = this.masse * (L * L + B * B) / 12 * 1.5;
		this.sx = 0; this.sz = 0; this.sg = 0;                    // Schub: Ein leeres Auto, das gerammt wurde, rutscht so weiter (m/s, rad/s)
		this.ahnung = null;                                       // gleich nach einem Stoß: vermutete Bewegung eines fremden Autos, bis dessen Meldung kommt
		this.serienKz = this.spec.kz; this.tuning = null; this.tuningText = '';
		// tempo = Geschwindigkeit nach vorn (m/s), quer = seitliches Rutschen (links positiv), gier = Drehung (rad/s)
		this.richtung = 0; this._u = 0; this.quer = 0; this.gier = 0; this.lenkung = 0; this.nick = 0; this.wank = 0;
		startUntergrund(this); startFahrwerk(this); this.ereignis = null; this.kante = 0; // Untergrund (fahrzeuge/untergrund.js), Federung/Springen/Landen (fahrzeuge/fahrwerk.js)
		this.ax = 0; this.ay = 0;                                 // geglättete Beschleunigung längs/quer (für Nicken, Wanken, Gewichtsverlagerung)
		this.schlupfV = 0; this.schlupfH = 0;                     // 0…1: wie stark Vorder-/Hinterräder rutschen (Reifenspuren, Rauch)
		this.handbremse = false; this.hupt = false;
		this.spurAlt = [null, null, null, null];                  // letzte Stelle je Rad für die Reifenspur
		this.sitze = this.modell.sitze; this.sitzY = this.modell.sitzY;      // Sitzplätze im Auto (Hüfthöhe der Sitzenden)
		this.plaetze = this.sitze.map(() => null);             // wer wo sitzt (Spieler-Kennung oder null), Platz 0 = Fahrer
		this.ausstieg = 1.7; this.reichweite = 4.2; this.kamAbstand = 9; this.kamHoehe = 1.3; this.schildHoehe = this.modell.hoehe + 0.55;
		this.licht = this.modell.licht;
		registriereFahrzeug(this);
		this.zielPos = null; this.zielQuat = new THREE.Quaternion(); // für ferngesteuerte Autos
		// Zwischen zwei Meldungen (alle ca. 80 ms) läuft das Ziel mit der gemeldeten Geschwindigkeit und Drehung weiter
		// (rechneZiel). So sehen Mitfahrer und Zuschauer auch einen Drift flüssig statt in kleinen Rucken.
		this.zielRoh = new THREE.Vector3(); this.rohQuat = new THREE.Quaternion(); this.zielV = new THREE.Vector3(); this.zielGier = 0; this.rohD = 0; this.lageZeit = 0;
		this.fahrZeit = 0;                                        // wann zuletzt selbst gefahren wurde (ms)
		this.schild = null;
	}

	get fahrer() { return this.plaetze[0]; }
	set fahrer(id) { this.plaetze[0] = id || null; }
	// Wer das Tempo auf 0 setzt (aussteigen, Spielfeldrand), hält das Auto ganz an – auch das Rutschen und Drehen.
	get tempo() { return this._u; }
	set tempo(v) { this._u = v; if (!v) { this.quer = 0; this.gier = 0; this.schlupfV = this.schlupfH = 0; this.handbremse = false; } }
	// Geschwindigkeit über Grund (m/s), auch wenn das Auto quer rutscht
	get fahrt() { return Math.hypot(this._u, this.quer); }

	stelle(x, y, z, richtung = 0) {
		this.pos.set(x, y, z); this.richtung = richtung; this.tempo = 0; this.nick = 0; this.wank = 0; startFahrwerk(this); startUntergrund(this);
		this.zielPos = null; this.uebernimm(); this.gruppe.visible = true;
	}

	// Auf den festen Stellplatz (spec.ort) stellen. Höhe und Neigung stehen im Stellplatz (dort am Boden gemessen):
	// Die Kachel ist beim Spielstart meist noch nicht geladen, das grobe Gelände wäre zu ungenau.
	stelleHeim(welt) {
		const o = this.spec.ort; if (!o) return false;
		this.stelle(o.x, o.y || welt.boden(o.x, o.z, 0, 3000)?.y || 0, o.z, o.grad * Math.PI / 180);
		this.nick = o.nick || 0; this.wank = o.wank || 0; this.uebernimm();
		return true;
	}

	uebernimm() {
		this.gruppe.position.copy(this.pos); this.gruppe.position.y += this.rauY;
		this.gruppe.rotation.set(-(this.nick + this.dynNick + this.rauNick), this.richtung, this.wank + this.dynWank + this.rauWank);
	}

	// Das Auto verschwindet aus der Welt (nur geholte Autos). Die Formen teilen sich alle Autos eines Modells,
	// frei werden nur die eigenen Teile: Lampen und Kennzeichen.
	entferne() {
		meldeFahrzeugAb(this);
		this.modell.intern?.innen?.raeume();
		this.gruppe.removeFromParent();
		raeumeTuning(this.modell);
		for (const m of [...this.licht.vorn, ...this.licht.hinten]) m.dispose();
		this.gruppe.traverse(o => { if (o.material?.map?.isCanvasTexture && o.material.isMeshBasicMaterial) { o.material.map.dispose(); o.material.dispose(); } });
	}

	// Augenhöhe in der Ego-Sicht (über der Straße, im Fahrzeug gemessen); sinkt mit der Tieferlegung. undefined = Fahrzeug ohne Angabe (Motorrad)
	get egoAugeY() { const y = this.modell.egoAugeY; return y === undefined ? undefined : y + (this.modell.intern?.aufbau?.lack?.position.y || 0); }

	// Ego-Sicht: feiner Innenraum (fahrzeuge/innenraum.js) fürs eigene Auto. main.js ruft das jedes Bild, solange der eigene Spieler
	// in der Ego-Sicht in diesem Auto sitzt (figur = eigene Figur, platz = Sitz). Gebaut wird er beim ersten Aufruf; bleibt der Aufruf
	// aus, blendet er sich von selbst wieder aus. Lenkrad und Nadeln laufen mit, die Figur bekommt Beine und Hände ans Lenkrad.
	pflegeInnenraum(dt, figur, platz) {
		const I = this.modell.intern; if (!I?.form) return;
		if (!I.innen) {
			const T = this.spec.technik || {}, diesel = /TDI|\dd\b|Diesel/.test(T.motor || '');
			I.innen = baueInnenraum(this.modell, { vmax: T.vmax, rpmMax: diesel ? 4600 : this.istSport ? 8200 : 6000, rpmLeer: diesel ? 780 : 850, gaenge: T.vmax > 240 ? 7 : 6 });
		}
		I.innen.pflege(this, dt, figur, platz);
	}

	// Fahrphysik für das Auto, das der eigene Spieler lenkt. Vereinfachtes Reifenmodell (Einspurmodell):
	// Vorder- und Hinterachse haben je einen Schräglaufwinkel; daraus entsteht Seitenkraft, die irgendwann abreißt.
	// eingabe: { gas: 0..1, brems: 0..1 (im Stand = rückwärts), stopp: bool (nur bremsen, Touch-Knopf „Bremse“),
	//            lenk: -1..1 (links positiv), handbremse: bool, hupe: bool }
	fahre(dt, eingabe, welt) {
		const m = this.modell, F = this.fahr, L = m.radstand, a = m.zVorn - (F.schwer || 0), b = L - a; // F.schwer = Schwerpunkt so viele Meter vor der Wagenmitte (kopflastig) · a, b = Abstand Mitte → Vorder-/Hinterachse
		const gas = klemme(eingabe.gas || 0, 0, 1), brems = klemme(eingabe.brems || 0, 0, 1), hand = !!eingabe.handbremse;
		this.handbremse = hand; this.hupt = !!eingabe.hupe; this.gasTon = gas; // Ton: Gas fürs Motorgeräusch
		this.fahrZeit = performance.now();
		let u = this._u, v = this.quer, r = this.gier, psi = this.richtung, nx = this.pos.x, nz = this.pos.z;
		const tempo0 = Math.hypot(u, v);
		this.motorSchritt?.(dt, gas, u, hand); // Autos mit gerechnetem Getriebe (challenger.js): Gang, Drehzahl, Schaltpause

		// Lenkung: so viel Einschlag, wie die Reifen bei diesem Tempo nutzen können (langsam = voller Einschlag).
		// Rutscht das Heck, drehen die Vorderräder von selbst ein Stück in Rutschrichtung (Gegenlenk-Hilfe).
		const maxLenk = Math.min(0.58, 0.13 + 1.15 * L * G / Math.max(tempo0 * tempo0, 1));
		const heck0 = tempo0 > 3 && u > 0 ? Math.atan2(v - b * r, u + 1.5) : 0;
		// Wer weiter in die Kurve lenkt, will driften: Dann hilft das Auto weniger.
		const hinein = klemme(-(eingabe.lenk || 0) * Math.sign(heck0), 0, 1);
		const gegen = Math.abs(heck0) > 0.09 ? (heck0 - Math.sign(heck0) * 0.09) * F.gegenlenk * (1 - F.driftlust * hinein) : 0;
		const zielLenk = klemme((eingabe.lenk || 0) * maxLenk + gegen, -0.62, 0.62);
		// Lenkt der Spieler gegen (in die Richtung, in die das Heck rutscht)? 0…1. Dann greifen die Hinterräder wieder besser.
		const fang = klemme((eingabe.lenk || 0) * Math.sign(heck0), 0, 1) * Math.min(1, Math.abs(heck0) / 0.2) * F.fang;
		this.lenkung += (zielLenk - this.lenkung) * Math.min(1, dt * (F.lenkRate || 8)); // lenkRate: so schnell folgen die Räder dem Lenkrad (Driftwagen direkter)
		const d = this.lenkung, sd = Math.sin(d), cd = Math.cos(d);
		// Über 120 km/h liegt das Heck zunehmend fester (wie Abtrieb und Fahrwerksregelung): Bei Autobahntempo bricht es bei
		// einem Lenkfehler nicht gleich aus. Darunter bleibt alles beim Alten, Driften geht wie bisher.
		const stabil = 1 + 0.3 * klemme((tempo0 - 33) / 27, 0, 1);

		// In kleinen Schritten rechnen (höchstens 8 ms), damit die Reifenkräfte nicht aufschwingen
		const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
		let axS = 0, ayS = 0, alV = 0, alH = 0, nutz = 0;
		const tw = this.tw, luft = this.luft, kont = luft ? 0 : 1, last = l => klemme(l * 1.25, 0.15, 1), gV = this.gripV * kont * tw.grip * last(this.lastV), gH = this.gripH * kont * tw.grip * last(this.lastH), // hüpfendes Rad (weniger Last) hält weniger
			 zugF = this.zugF, bremsF = this.bremsF * kont * tw.brems * (F.brems || 1), rollF = this.rollF;
		for (let i = 0; i < n; i++) {
			if (luft) { psi += r * h; const s = Math.sin(psi), c = Math.cos(psi); nx += (s * u + c * v) * h; nz += (c * u - s * v) * h; u -= Math.sign(u) * Math.min(Math.abs(u), F.luft * u * u * h); continue; } // in der Luft: keine Reifenkräfte
			// Längs: Gas und Bremse wie in GTA – Bremse im Stand fährt rückwärts, Gas beim Rückwärtsrollen bremst
			let antrieb = 0, bremse = 0;
			// Vorwärts: unten begrenzt der erste Gang (anfahr), darüber gilt Kraft = Leistung / Tempo; am Ende der Begrenzer
			if (gas > 0) { if (u < -0.5) bremse += gas; else antrieb += gas * (this.motorKraft ? this.motorKraft(u) : Math.min(F.anfahr, F.leistung / Math.max(u, 0.5))) * klemme((F.vEnde + 0.3 - u) / 0.3, 0, 1); }
			if (brems > 0) { if (u > 0.5) bremse += brems; else if (u > -V_RUECK) antrieb -= brems * Math.min(4.5, F.anfahr); }
			if (eingabe.stopp) { antrieb = 0; bremse = 1; }
			if (hand) antrieb *= F.vornAnteil;                       // blockierte Hinterräder treiben nicht an
			nutz = Math.min(1, Math.abs(antrieb) / ((this.motorKraft && antrieb > 0 ? F.zug : F.anfahr) * zugF));        // Auslastung der Antriebsräder (1 = volle Kraft im ersten Gang, sie drehen durch)
			antrieb = klemme(antrieb, -F.zug * zugF, F.zug * zugF);
			bremse = Math.min(1, bremse);
			// Gewichtsverlagerung grob: beim Bremsen mehr Last (und Halt) vorn, beim Beschleunigen hinten
			const trans = klemme(this.ax * 0.012, -0.15, 0.15);
			const lastV = G * b / L * (1 - trans), lastH = G * a / L * (1 + trans);
			const halt = (1 - 0.25 * bremse);                        // wer bremst, hat weniger Seitenhalt
			// Vorderachse: Geschwindigkeit des Rads längs/quer zur Radrichtung → Schräglaufwinkel → Seitenkraft
			const vqV = v + a * r, lV = cd * u + sd * vqV, qV = -sd * u + cd * vqV;
			alV = Math.atan2(qV, Math.abs(lV) + 1.5);
			const kV = -lastV * F.griffV * gV * (1 - F.rutschV * nutz * nutz) * halt * reifen(alV);
			// Hinterachse: mit Handbremse blockieren die Räder und rutschen einfach in Bewegungsrichtung
			const vqH = v - b * r; let fxH = 0, fyH;
			alH = Math.atan2(vqH, Math.abs(u) + 1.5);
			if (hand) { const l = Math.hypot(u, vqH) + 0.4; fxH = -0.85 * lastH * this.gripH * u / l; fyH = -0.85 * lastH * this.gripH * vqH / l; }
			else fyH = -lastH * F.griffH * gH * stabil * (1 + 0.3 * fang) * (1 - F.rutschH * (1 - 0.6 * Math.min(1, fang)) * (1 - (F.driftHalt || 0) * Math.min(1, Math.abs(alH) / 0.7)) * nutz * nutz) * halt * reifen(alH); // driftHalt: bei großem Winkel greift das Heck wieder mehr (Driftwagen: der Drift bleibt stehen, statt zum Dreher zu werden)
			const fx = antrieb - kV * sd + fxH, fy = kV * cd + fyH;
			const du = fx + v * r, dv = fy - u * r, dr = (a * kV * cd - b * fyH) / (a * b * F.traege) - F.daempf * (1 + fang) * r;
			u += du * h; v += dv * h; r += dr * h;
			// Bremse, Roll- und Luftwiderstand wirken gegen die Fahrt und halten das Auto am Ende an
			const weg = (11 * bremse * bremsF + ROLL * rollF + F.luft * u * u + (gas === 0 ? 0.7 : 0)) * h; // Bremse, Rollen, Luft, Motorbremse
			u = Math.abs(u) <= weg ? 0 : u - Math.sign(u) * weg;
			// Unter Schrittgeschwindigkeit rollt das Auto einfach dem Lenkeinschlag nach (kein Rutschen im Stand)
			const sp = Math.hypot(u, v);
			if (sp < 4) { const w = Math.min(1, (1 - sp / 4) * 14 * h * (hand ? 0.3 : 1)), rK = u * Math.tan(d) / L; r += (rK - r) * w; v += (b * rK - v) * w; }
			if (hand && sp < 0.6) u = v = r = 0;
			psi += r * h;
			const s = Math.sin(psi), c = Math.cos(psi);
			nx += (s * u + c * v) * h; nz += (c * u - s * v) * h;
			axS += fx; ayS += fy;
		}
		let neuRichtung = psi, sin = Math.sin(psi), cos = Math.cos(psi); const tempo = Math.hypot(u, v);
		this.ax += (axS / n - this.ax) * Math.min(1, dt * 6); this.ay += (ayS / n - this.ay) * Math.min(1, dt * 6);
		// Rutschen die Räder? (für Reifenspuren und Rauch) – seitlich, blockiert oder durchdrehend beim Anfahren
		const dreht = this.motorKraft ? (this.durchdrehen?.(gas, u, zugF, kont) || 0) : gas > 0.9 && nutz >= 1 && Math.abs(u) < 7 ? 0.7 : 0;
		this.schlupfV = Math.max(tempo < 2 ? 0 : klemme((Math.abs(alV) - 0.17) / 0.25, 0, 1), F.vornAnteil > 0 ? dreht : 0);
		this.schlupfH = Math.max(tempo < 2 ? 0 : hand ? 1 : klemme((Math.abs(alH) - 0.13) / 0.2, 0, 1), F.vornAnteil < 1 && !hand ? dreht : 0);
		const stoss = () => { this._u = u * -0.18; this.quer = v * -0.18; this.gier = 0; this.uebernimm(); };

		// Boden unter den vier Rädern an der neuen Stelle abtasten (sichtbarer Boden + Belag, welt.boden)
		const hoehe = (zLokal, xLokal) => welt.boden(nx + sin * zLokal + cos * xLokal, nz + cos * zLokal - sin * xLokal, this.pos.y, 60);
		let vl = hoehe(m.zVorn, m.spur), vr = hoehe(m.zVorn, -m.spur), hl = hoehe(m.zHinten, m.spur), hr = hoehe(m.zHinten, -m.spur);
		if (!vl || !vr || !hl || !hr) { this.tempo = 0; this.uebernimm(); return; } // Kachel fehlt: anhalten
		setzeUntergrund(this, vl.b, vr.b, hl.b, hr.b);
		if (F.gelaende) for (const q of ['gripV', 'gripH', 'bremsF', 'zugF', 'rollF']) if (q === 'rollF' ? this[q] > 1 : this[q] < 1) this[q] += (1 - this[q]) * F.gelaende * 0.7; // Geländewagen: Wiese, Acker und Schotter bremsen und rutschen weniger
		// Kanten und Hindernisse: Wie weit liegt der Boden vor dem Fahrzeug über der geraden Fortsetzung des Bodens darunter (Hang zählt nicht,
		// nur Stufen)? Bis ca. 18 cm rollt man darüber, bis 70 cm klettert man mit Stoß und Tempoverlust, darüber ist es eine Wand.
		const gm = welt.boden(nx, nz, this.pos.y, 60), vorn = (vl.y + vr.y) / 2, hint = (hl.y + hr.y) / 2;
		let stufe = 0;
		if (!this.luft && gm && Math.abs(u) + Math.abs(v) > 0.3) {
			const vw = u >= 0 ? 1 : -1, nd = m.laenge / 2 + 0.2, hang = (vorn - hint) / m.radstand;
			const rad = vw > 0 ? vorn : hint, rueck = vw > 0 ? hint : vorn;
			// steht vor der Nase eine Wand (Haus, Mauer)? Dann regelt das der Wandkontakt unten (schleifen statt Stoß), nicht die Stufe
			const nwx = nx + sin * vw * nd, nwz = nz + cos * vw * nd, nwand = welt.blockiert?.(nwx, nwz, 0.05);
			const nase = nwand && !nwand[2]?.laterne ? null : welt.boden(nwx, nwz, this.pos.y, 60);
			const vorhersage = vw > 0 ? vorn + hang * (nd - m.zVorn) : hint - hang * (nd + m.zHinten);
			stufe = Math.max(rad - (2 * gm.y - rueck), nase ? nase.y - vorhersage : 0);
			stufe = Math.min(stufe, Math.max(0, Math.max(rad, nase ? nase.y : rad) - this.pos.y + 0.25)); // über eine Kante hinaus (Boden vor den Rädern tiefer als das Fahrzeug) ist nie eine Wand: abheben statt anstoßen
			if (Math.abs(v) > Math.abs(u)) stufe = Math.max(stufe, Math.max(vl.y, vr.y, hl.y, hr.y) - gm.y - 0.35); // quer rutschend: nur grobe Kante
			const wandVorn = () => { if (!welt.blockiert) return false; const hb = m.laenge / 2 - 0.55; for (const zl of [hb, 0, -hb]) { const b = welt.blockiert(nx + sin * zl, nz + cos * zl, 0.95, this.pos.y); if (b && !b[2]?.laterne && !b.umfahrbar) return true; } return false; }; // Wand: regelt der Wandkontakt (schleifen)
			if ((stufe > 0.7 + Math.max(0, (F.stufe || 0) - 0.18) * 0.8 || Math.max(vl.y, vr.y, hl.y, hr.y) - this.pos.y > 1.4) && !wandVorn()) { stoss(); return; }
		}
		// Hauswand oder Baum im Weg? (nur in der Welt mit Hausgrundrissen)
		if (welt.blockiert) {
			const halb = (this.halbL ?? m.laenge / 2) - 0.55;
			let wand = null;
			for (const zl of [halb, 0, -halb]) {
				const b = welt.blockiert(nx + sin * zl, nz + cos * zl, 0.95, this.pos.y);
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
				const trifft = (x, z, p) => { const sp = Math.sin(p), cp = Math.cos(p); for (const zl of [halb, 0, -halb]) { const b = welt.blockiert(x + sp * zl, z + cp * zl, 0.95, this.pos.y); if (b && !b[2]?.laterne && !(b.umfahrbar && b.seg?.um)) return true; } return false; };
				const g = gleite({ dt, px: this.pos.x, pz: this.pos.z, nx, nz, psi: neuRichtung, psiAlt: this.richtung, u, v, kontakt: wand, fest, trifft });
				if (!g) { stoss(); return; }
				nx = g.x; nz = g.z; u = g.u; v = g.v; neuRichtung = g.psi; sin = Math.sin(g.psi); cos = Math.cos(g.psi);
				{ const a1 = hoehe(m.zVorn, m.spur), a2 = hoehe(m.zVorn, -m.spur), a3 = hoehe(m.zHinten, m.spur), a4 = hoehe(m.zHinten, -m.spur); if (a1 && a2 && a3 && a4) { vl = a1; vr = a2; hl = a3; hr = a4; } } // Boden an der neuen Stelle
				stufe = 0; // die Wand war keine Bordsteinkante
				if (Math.max(vl.y, vr.y, hl.y, hr.y) - this.pos.y > 1.4) { stoss(); return; }
				r *= 1 - 0.85 * g.k;
				if (g.k > 0.45 && g.tempo > 5) this.ereignis = { art: 'wand', staerke: Math.min(1, g.k * g.tempo / 14) };
			}
			// Büsche und Hecken sind weich: durchfahrbar, beim Eintritt etwas langsamer, dabei raschelt es (kein Hindernis mehr)
			if (welt.strauchBei) {
				const drin = welt.strauchBei(nx, nz) || welt.strauchBei(nx + sin * halb, nz + cos * halb) || welt.strauchBei(nx - sin * halb, nz - cos * halb);
				if (drin && Math.abs(u) > 1.5) { if (!this.imStrauch) { u *= 0.86; v *= 0.86; strauchTon(Math.min(1, Math.abs(u) / 15)); } else { const f = Math.max(0, 1 - dt * 0.35); u *= f; v *= f; } }
				this.imStrauch = drin;
			}
		}
		if (stufe > (F.stufe || 0.18)) { // Bordstein/Kante: Stoß und Tempoverlust, solange die Kante höher wird
			const dk = stufe - this.kante;
			if (dk > 0.03) { const f = Math.min(0.4, dk * 1.5); u *= 1 - f; v *= 1 - f; }
		}
		this.kante = stufe;
		this.richtung = neuRichtung; this.pos.x = nx; this.pos.z = nz; this._u = u; this.quer = v; this.gier = r;
		// Höhe, Nicken, Wanken: vier Räder auf Federn, heben bei Buckeln, Kuppen und Rampen ab, Flug, Landung (fahrzeuge/fahrwerk.js)
		const rad = (b, zL, xL) => ({ y: b.y + bodenwelle(b.b, nx + sin * zL + cos * xL, nz + cos * zL - sin * xL), z: zL, x: xL });
		const ev = fahrwerk(this, dt, [rad(vl, m.zVorn, m.spur), rad(vr, m.zVorn, -m.spur), rad(hl, m.zHinten, m.spur), rad(hr, m.zHinten, -m.spur)], Math.hypot(u, v) * dt, { hart: F.feder ?? (this.istSport || this.istDrift ? 1.5 : 1.3), weg: F.weg,
			flug: h => { // die Nase folgt der Flugbahn, das Wanken klingt ab: so landet man fast immer auf den Rädern
				const ziel = Math.atan2(this.vy, Math.max(Math.abs(u), 6)) * 0.7 * (u < -1 ? -1 : 1);
				this.nickV += ((ziel - this.nick) * 5 - this.nickV * 3.5) * h; this.wankV += (-this.wank * 5 - this.wankV * 3.5) * h; } });
		const bodenNick = Math.atan2((vl.y + vr.y - hl.y - hr.y) / 2, m.radstand), bodenWank = Math.atan2((vl.y + hl.y - vr.y - hr.y) / 2, m.spur * 2);
		{ // Fahrdynamik: beim Gasgeben hebt sich die Nase, in der Kurve neigt sich der Aufbau nach außen (nur am Boden)
			const am = this.luft ? 0 : 1, k = Math.min(1, dt * 6);
			this.dynNick += (klemme(this.ax * 0.004 * this.tw.nick, -0.045, 0.035) * (F.nickF || 1) * am - this.dynNick) * k; this.dynWank += (klemme(this.ay * 0.006 * this.tw.wank, -0.06, 0.06) * (F.wankF || 1) * am - this.dynWank) * k;
		}
		if (ev?.art === 'landung' && ev.auf > 2.5 && ev.zeit > 0.15) { // aufgesetzt: nur harte oder sehr schiefe Landungen kosten Tempo
			const dn = Math.abs(ev.nick - bodenNick) + Math.abs(ev.wank - bodenWank) * 0.7;
			this._u *= 1 - klemme((ev.auf - 8) / 45, 0, 0.2) - klemme(dn - 0.3, 0, 0.5) * 0.4;
			this.ereignis = { art: 'landung', staerke: klemme(ev.auf / 13, 0, 1) };
		}
		// Rütteln auf Kopfstein, Feldweg, Acker (nur Anschein: Körper bebt, Räder bleiben am Boden)
		if (!this.luft) {
			const sp = Math.hypot(u, v), dw = 1 - 0.5 * (F.gelaende || 0), rw = (zL, xL, b) => dw * rauheit(b, nx + sin * zL + cos * xL, nz + cos * zL - sin * xL, sp);
			const a1 = rw(m.zVorn, m.spur, vl.b), a2 = rw(m.zVorn, -m.spur, vr.b), a3 = rw(m.zHinten, m.spur, hl.b), a4 = rw(m.zHinten, -m.spur, hr.b);
			this.rauY = (a1 + a2 + a3 + a4) / 4; this.rauNick = (a1 + a2 - a3 - a4) / 2 / m.radstand; this.rauWank = (a1 + a3 - a2 - a4) / 2 / (m.spur * 2);
		} else this.rauY = this.rauNick = this.rauWank = 0;
		this.uebernimm();
		this.dreheRaeder(dt);
	}

	// Für Autos, die jemand anderes fährt: weich zur gemeldeten Lage gleiten.
	folge(dt) {
		if (!this.zielPos) return;
		this.gAlt = null; // fährt ein anderer: Fahrwerk beim nächsten eigenen Fahren neu aufsetzen
		this.rechneZiel();
		const k = Math.min(1, dt * 10);
		this.gruppe.position.lerp(this.zielPos, k);
		this.gruppe.quaternion.slerp(this.zielQuat, k);
		this.pos.copy(this.gruppe.position);
		this.dreheRaeder(dt);
	}

	// Jedes Rad einzeln auf den sichtbaren Boden stellen (29.12.2026), wie ein echtes Fahrwerk ein- und ausfedern: Nicken, Wanken und Rütteln bewegen den ganzen
	// Wagen starr, dabei tauchten Räder in den Boden oder schwebten. Für alle Autos, auch die der Mitspieler; weit weg (Fernmodell) und stehend ohne Rechnung.
	raederAufBoden(dt, welt, kam) {
		const N = this.modell.intern?.radNetze, g = this.gruppe, p = g.position, q = g.quaternion; if (!N || !g.visible || p.distanceToSquared(kam) > 4900) return;
		const M = this.radLage ||= { t: 0, x: 0, y: 0, z: 0, q: 0, ruhig: false }, s = q.x * 3 + q.y * 5 + q.z * 7 + q.w; M.t -= dt;
		if (M.ruhig && M.t > 0 && Math.abs(p.x - M.x) + Math.abs(p.y - M.y) + Math.abs(p.z - M.z) + Math.abs(s - M.q) < 1e-4) return;
		const neu = M.t < -1; M.x = p.x; M.y = p.y; M.z = p.z; M.q = s; M.ruhig = true; if (M.t <= 0) M.t = 2; // stehend alle 2 s nachsehen (Kachel oder Hof kann nachgeladen sein)
		const k = neu ? 1 : Math.min(1, dt * 30), d = [], wf = klemme((this.fahr.weg || 0.2) / 0.2, 1, 1.5);
		for (let i = 0; i < 4; i++) {
			const r = N[i].parent.parent, b = welt.boden(hilf.set(r.position.x, 0, r.position.z).applyQuaternion(q).add(p).x, hilf.z, p.y, 60); d[i] = b ? b.y - hilf.y : 0;
		}
		// Auto eines Mitspielers: Die gemeldete Höhe kommt verspätet und wird vorausgerechnet. Steckt der Wagen dadurch im Boden oder schwebt er knapp darüber, gilt der eigene Boden.
		if (this.zielPos) { const h = (d[0] + d[1] + d[2] + d[3]) / 4, ab = h - klemme(h, -0.03, 0.03); if (ab && h < 0.5 && h > -0.16) { p.y += ab; this.pos.y = p.y; M.ruhig = false; for (let i = 0; i < 4; i++) d[i] -= ab; } }
		for (let i = 0; i < 4; i++) {
			const r = N[i].parent.parent, soll = this.modell.radR + (d[i] > 0.5 ? 0 : d[i] < -0.2 * wf ? -0.07 * wf : klemme(d[i], -0.09 * wf, 0.12 * wf)), ab = soll - r.position.y; // in der Luft hängt das Rad aus
			if (Math.abs(ab) > 5e-4) { r.position.y += ab * k; M.ruhig = false; }
		}
		// Geparkt und der Boden liegt anders als beim Abstellen (Stellplatz aus den Daten, Pflaster kam später): Wagen neu hinstellen
		const m = (d[0] + d[1] + d[2] + d[3]) / 4;
		if (!this.fahrer && !this.zielPos && !this.luft && Math.abs(m) > 0.012 && Math.abs(m) < 0.25 && !this.sx && !this.sz) {
			this.pos.y += m; this.nick += klemme((d[0] + d[1] - d[2] - d[3]) / 2 / this.modell.radstand, -0.1, 0.1); this.wank += klemme((d[0] + d[2] - d[1] - d[3]) / 2 / (this.modell.spur * 2), -0.1, 0.1); this.uebernimm(); M.ruhig = false;
		}
	}

	dreheRaeder(dt) {
		const w = this.tempo * dt / this.modell.radR;
		// Räder: vorn links, vorn rechts, hinten links, hinten rechts. Mit Handbremse stehen die Hinterräder.
		this.modell.raeder.forEach((r, i) => { if (!(this.handbremse && i >= 2)) r.rotation.x += w; });
		for (const l of this.modell.vorderraeder) l.rotation.y = this.lenkung;
	}

	// Reifenspuren (und Rauch) unter rutschenden Rädern. spuren = Spuren aus fahrzeuge/spuren.js
	zeichneSpuren(spuren, mitRauch) {
		const sV = this.schlupfV, sH = this.schlupfH, m = this.modell, alt = this.spurAlt;
		if (sV < 0.2 && sH < 0.2) { if (alt[0] || alt[1] || alt[2] || alt[3]) alt.fill(null); return; }
		this.gruppe.updateMatrixWorld();
		for (let i = 0; i < 4; i++) {
			const s = i < 2 ? sV : sH;
			if (s < 0.2) { alt[i] = null; continue; }
			hilf.set(i % 2 ? -m.spur : m.spur, 0.03, i < 2 ? m.zVorn : m.zHinten).applyMatrix4(this.gruppe.matrixWorld);
			alt[i] = spuren.strecke(alt[i], hilf);
			if (mitRauch && s > 0.5) spuren.rauch(hilf, s);
		}
	}

	// Wo ist ein fremd gefahrenes Auto jetzt? Letzte Meldung plus Geschwindigkeit und Drehung mal vergangene Zeit
	// (höchstens eine Viertelsekunde weit, falls Meldungen ausbleiben).
	rechneZiel() {
		const alter = this.fahrer ? Math.min(0.25, (performance.now() - this.lageZeit) / 1000) : 0;
		this.zielPos.copy(this.zielRoh).addScaledVector(this.zielV, alter);
		this.zielQuat.copy(this.rohQuat);
		if (this.zielGier && alter) this.zielQuat.premultiply(hilfQ.setFromAxisAngle(HOCH, this.zielGier * alter));
		this.richtung = this.rohD + this.zielGier * alter;
	}

	// Lage als kurze Zahlenliste fürs Netz. Zusätze nur, wenn nötig: v = Geschwindigkeit [x, z] und g = Drehung (damit die
	// anderen das Auto zwischen zwei Meldungen weiterlaufen lassen können), x = Schlupf [vorn, hinten] (für Reifenspuren
	// bei den Mitspielern), hb = Handbremse, h = Hupe.
	lage() {
		const p = hilf.copy(this.gruppe.position), q = hilfQ.copy(this.gruppe.quaternion), s = Math.sin(this.richtung), c = Math.cos(this.richtung);
		const seit = (performance.now() - this.fahrZeit) / 1000, faehrt = seit < 0.3; // wird gerade von mir gefahren?
		const schub = !faehrt && (this.sx || this.sz || this.sg); // leeres Auto rutscht nach einem Stoß
		const vx = faehrt ? s * this._u + c * this.quer : schub ? this.sx : 0, vz = faehrt ? c * this._u - s * this.quer : schub ? this.sz : 0;
		// Das letzte Bild ist schon ein paar Millisekunden alt: auf „jetzt“ vorrechnen, sonst ruckelt es bei den anderen
		const alter = faehrt ? Math.min(0.1, seit) : 0;
		let d = this.richtung;
		if (alter > 0) { p.x += vx * alter; p.z += vz * alter; if (this.luft) p.y += this.vy * alter; d += this.gier * alter; if (this.gier) q.premultiply(hilfQ2.setFromAxisAngle(HOCH, this.gier * alter)); }
		return this.packe(p, q, d, vx, vz, faehrt ? this.gier : schub ? this.sg : 0);
	}

	packe(p, q, d, vx, vz, gier, vy = this.luft ? this.vy : 0) {
		const l = { p: [r2(p.x), r2(p.y), r2(p.z)], q: [r4(q.x), r4(q.y), r4(q.z), r4(q.w)], s: r2(this.tempo), l: r2(this.lenkung), d: r4(d) };
		if (Math.abs(vx) > 0.05 || Math.abs(vz) > 0.05) l.v = [r1(vx), r1(vz)];
		if (vy) l.w = r1(vy); // Steig-/Fallgeschwindigkeit im Sprung: die Mitspieler lassen das Fahrzeug ballistisch weiterfliegen
		if (Math.abs(gier) > 0.005) l.g = r2(gier);
		if (this.schlupfV > 0.05 || this.schlupfH > 0.05) l.x = [r1(this.schlupfV), r1(this.schlupfH)];
		if (this.handbremse) l.hb = 1;
		if (this.hupt) l.h = 1;
		return l;
	}

	// Für den Gastgeber: Lage eines fremd gefahrenen Autos weitergeben (auf „jetzt“ vorgerechnet)
	lageZiel() {
		if (!this.zielPos) return this.lage();
		this.rechneZiel();
		return this.packe(this.zielPos, this.zielQuat, this.richtung, this.zielV.x, this.zielV.z, this.zielGier, this.zielV.y);
	}

	setzeLage(l, sofort = false) {
		const neu = !this.zielPos, d = +l.d || 0;
		if (neu) this.zielPos = new THREE.Vector3();
		// Dieselbe Lage noch einmal (es kam nichts Neues vom Fahrer): Zeitpunkt behalten, sonst liefe das Auto doppelt weiter
		const gleich = !neu && !sofort && l.p[0] === this.zielRoh.x && l.p[1] === this.zielRoh.y && l.p[2] === this.zielRoh.z && d === this.rohD;
		if (!gleich) {
			const v = Array.isArray(l.v) && !sofort ? l.v : [0, 0];
			this.zielV.set(+v[0] || 0, sofort ? 0 : klemme(+l.w || 0, -40, 40), +v[1] || 0).clampLength(0, 70);
			this.zielGier = sofort ? 0 : klemme(+l.g || 0, -5, 5);
			this.zielRoh.set(l.p[0], l.p[1], l.p[2]); this.rohQuat.set(l.q[0], l.q[1], l.q[2], l.q[3]); this.rohD = d; this.lageZeit = performance.now();
			this.rechneZiel();
		}
		this._u = +l.s || 0; this.lenkung = +l.l || 0;
		const x = Array.isArray(l.x) ? l.x : [0, 0];
		this.schlupfV = klemme(+x[0] || 0, 0, 1); this.schlupfH = klemme(+x[1] || 0, 0, 1);
		this.handbremse = !!l.hb; this.hupt = !!l.h;
		if (sofort || !this.gruppe.visible) {
			this.gruppe.position.copy(this.zielPos); this.gruppe.quaternion.copy(this.zielQuat); this.pos.copy(this.zielPos);
			this.gruppe.visible = true;
		}
	}

	// Nach dem Fahren: Lage aus dem Modell zurück in die Fahrwerte übernehmen
	uebernimmAusModell() {
		this.pos.copy(this.gruppe.position);
		const e = new THREE.Euler().setFromQuaternion(this.gruppe.quaternion, 'YXZ');
		this.richtung = e.y; this.nick = -e.x; this.wank = e.z;
		this.gruppe.rotation.order = 'YXZ';
		this.quer = 0; this.gier = 0; this.ax = this.ay = 0; this.hupt = false;
		this.sx = this.sz = this.sg = 0; this.ahnung = null;
	}

	// ---------- Rammen ----------
	// Wie bewegt sich das Auto gerade? → k = { x, z, vx, vz, w (Drehung), im, iI (Kehrwert von Masse und Trägheit) }
	// Quelle je nach Lage: selbst gefahren (Fahrwerte), leer und geschoben (Schub), sonst die letzte Meldung aus dem Netz.
	bewegung(jetzt, k = {}) {
		const s = Math.sin(this.richtung), c = Math.cos(this.richtung);
		if (jetzt - this.fahrZeit < 300) { k.vx = s * this._u + c * this.quer; k.vz = c * this._u - s * this.quer; k.w = this.gier; }
		else if (this.sx || this.sz || this.sg) { k.vx = this.sx; k.vz = this.sz; k.w = this.sg; }
		else if (this.ahnung && jetzt < this.ahnung.bis) { k.vx = this.ahnung.vx; k.vz = this.ahnung.vz; k.w = this.ahnung.w; }
		else if (this.zielPos && jetzt - this.lageZeit < 500) { k.vx = this.zielV.x; k.vz = this.zielV.z; k.w = this.zielGier; }
		else k.vx = k.vz = k.w = 0;
		k.x = this.pos.x; k.z = this.pos.z; k.im = 1 / this.masse; k.iI = 1 / this.traegheit;
		return k;
	}

	// Stoß (Impuls jx, jz in Newtonsekunden) an der Stelle (px, pz). Am Steuer: Er ändert Tempo, Rutschen und Drehung,
	// das Reifenmodell fängt das Auto danach wieder ein (oder es dreht sich). Leeres Auto: Es rutscht weg (schiebe).
	stoss(jx, jz, px, pz, jetzt) {
		const s = Math.sin(this.richtung), c = Math.cos(this.richtung), im = 1 / this.masse;
		const dw = ((pz - this.pos.z) * jx - (px - this.pos.x) * jz) / this.traegheit;
		if (jetzt - this.fahrZeit < 300) {
			const vx = s * this._u + c * this.quer + jx * im, vz = c * this._u - s * this.quer + jz * im;
			this._u = vx * s + vz * c; this.quer = vx * c - vz * s; this.gier = klemme(this.gier + dw, -3.5, 3.5);
		} else {
			if (this.zielPos) { this.uebernimmAusModell(); this.zielPos = null; }
			this.sx += jx * im; this.sz += jz * im; this.sg = klemme(this.sg + dw, -3.5, 3.5);
		}
	}

	// Ein Stück zur Seite rücken (zwei Fahrzeuge stecken ineinander). false = dort ist eine Wand.
	verschiebe(dx, dz, welt) {
		if (welt.blockiert?.(this.pos.x + dx, this.pos.z + dz, 0.9)) return false;
		if (this.zielPos) { this.uebernimmAusModell(); this.zielPos = null; }
		this.pos.x += dx; this.pos.z += dz; this.gruppe.position.x = this.pos.x; this.gruppe.position.z = this.pos.z;
		return true;
	}

	// Einmal pro Bild für leere Autos (beim Gastgeber): nach einem Stoß weiterrutschen, bis die Reifen es halten.
	// Längs rollt es leichter, als es quer rutscht. Rückgabe true = es bewegt sich noch.
	schiebe(dt, welt) {
		if (!this.sx && !this.sz && !this.sg) return false;
		const halt = () => { this.sx = this.sz = this.sg = 0; this._u = 0; this.schlupfV = this.schlupfH = 0; return false; };
		if (this.fahrer) return halt();
		const s0 = Math.sin(this.richtung), c0 = Math.cos(this.richtung);
		const bremse = (v, a) => Math.abs(v) <= a * dt ? 0 : v - Math.sign(v) * a * dt;
		const u = bremse(this.sx * s0 + this.sz * c0, 4.5), q = bremse(this.sx * c0 - this.sz * s0, 8.5);
		this.sg = bremse(this.sg * (1 - Math.min(1, dt * 2.5)), 1.2);
		if (Math.hypot(u, q) < 0.05 && Math.abs(this.sg) < 0.02) return halt();
		this.sx = s0 * u + c0 * q; this.sz = c0 * u - s0 * q;
		const m = this.modell, nx = this.pos.x + this.sx * dt, nz = this.pos.z + this.sz * dt, nr = this.richtung + this.sg * dt, sin = Math.sin(nr), cos = Math.cos(nr);
		const hoehe = (zL, xL) => welt.boden(nx + sin * zL + cos * xL, nz + cos * zL - sin * xL, this.pos.y, 60);
		const vl = hoehe(m.zVorn, m.spur), vr = hoehe(m.zVorn, -m.spur), hl = hoehe(m.zHinten, m.spur), hr = hoehe(m.zHinten, -m.spur);
		let frei = vl && vr && hl && hr && Math.max(vl.y, vr.y, hl.y, hr.y) - this.pos.y < 0.7;
		if (frei && welt.blockiert) { const halb = m.laenge / 2 - 0.55; for (const zl of [halb, 0, -halb]) { const b = welt.blockiert(nx + sin * zl, nz + cos * zl, 0.95, this.pos.y); if (b && b[2]?.laterne && welt.faelleLaterne) { welt.faelleLaterne(b, Math.sin(Math.atan2(this.sx, this.sz)), Math.cos(Math.atan2(this.sx, this.sz))); continue; } if (b) { frei = false; break; } } }
		if (!frei) { this.sx *= -0.2; this.sz *= -0.2; this.sg *= -0.2; return true; } // Wand, Baum, Kante: abprallen
		this.pos.x = nx; this.pos.z = nz; this.richtung = nr; this.gAlt = null;
		const k = Math.min(1, dt * 8);
		this.pos.y += ((vl.y + vr.y + hl.y + hr.y) / 4 - this.pos.y) * k;
		this.nick += (klemme(Math.atan2((vl.y + vr.y - hl.y - hr.y) / 2, m.radstand), -0.5, 0.5) - this.nick) * k;
		this.wank += (klemme(Math.atan2((vl.y + hl.y - vr.y - hr.y) / 2, m.spur * 2), -0.4, 0.4) - this.wank) * k;
		this._u = u; this.handbremse = false; this.schlupfV = this.schlupfH = Math.abs(q) > 1.2 ? 1 : 0; // quer rutschende Reifen malen Spuren
		this.uebernimm(); this.dreheRaeder(dt);
		return true;
	}

	// ---------- Tuning ----------
	// Fahrwerte für ein Tuning t (null = Serie): gerechnete Leistung und Zugkraft plus Anzeigewerte. Nur für Autos mit Datenblatt.
	// Gleiche Rechnung wie im Konstruktor, aber mit dem verbesserten Datenblatt: mehr Leistung (kw), kürzere 0–100-Zeit, Höchsttempo,
	// Zugkraft-Grenze (zug) und die Faktoren für Seitenhalt, Bremse, Wanken und Nicken (wirkung in tuning.js).
	fahrwerte(t) {
		const T = this.spec.technik; if (!T) return null;
		const k = wirkung(t, this.spec), T2 = { ...T, kw: T.kw * k.kw, vmax: T.abgeregelt ? T.vmax : T.vmax * k.vmax, null100: T.null100 * k.null100 };
		const e = stimmeAb(T2, this.fahrSerie.zug * k.zug);
		// Bremsweg aus 100 km/h auf Asphalt (Bremse 11 m/s² mal Faktor, dazu Rollen, Motorbremse 0,7 und Luft), in 10-ms-Schritten
		let u = 100 / 3.6, weg = 0; while (u > 0.05 && weg < 400) { u -= (11 * k.brems * (this.fahrSerie.brems || 1) + ROLL + 0.7 + e.luft * u * u) * 0.01; weg += u * 0.01; }
		return { k, e, zug: this.fahrSerie.zug * k.zug, ps: T2.kw * 1.3596, null100: e.null100, vmax: Math.round((T.abgeregelt ? T.vmax : T2.vmax) * 10) / 10, brems: weg, grip: 0.92 * k.grip };
	}
	rechneTuning(t) {
		const f = this.fahrwerte(t); if (!f) return;
		Object.assign(this.fahr, this.fahrSerie, f.e, { zug: f.zug });
		this.masse = this.fahr.masse; // Masse ändert sich durch Tuning nicht
		this.tw = { grip: f.k.grip, brems: f.k.brems, wank: f.k.wank, nick: f.k.nick };
	}
	// roh = Tuning-Daten (tuning.js) aus Menü, Netz oder Vorlage; wird geprüft. Rückgabe true = es hat sich etwas geändert.
	setzeTuning(roh) {
		const t = pruefeTuning(roh), text = t ? JSON.stringify(t) : '';
		if (text === this.tuningText) return false;
		this.tuning = t; this.tuningText = text;
		tuneKarosserie(this.modell, tuningWerte(t));
		this.rechneTuning(t);
		const kz = t?.k || this.serienKz;
		if (kz !== this.spec.kz) {
			this.spec = { ...this.spec, kz };
			const mat = this.modell.intern.kz; mat.map.dispose(); mat.map = kzBild(kz); mat.needsUpdate = true;
		}
		return true;
	}
}

// ---------- Hupe ----------
// Ein Zweiklang je hupendem Auto, leiser mit der Entfernung. Einmal pro Bild aufrufen; ohr = eigene Position.
let ton = null; const hupen = new Map();

// Kurzer dumpfer Schlag beim Zusammenstoß (Rauschen durch einen Tiefpass). staerke = 0 … 1
let rauschen = null;
export function rumms(staerke) {
	try {
		ton ||= holeKontext(); if (!ton) return; if (ton.state === 'suspended') ton.resume();
		if (!rauschen) { rauschen = ton.createBuffer(1, ton.sampleRate * 0.3, ton.sampleRate); const d = rauschen.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; }
		const q = ton.createBufferSource(), filter = ton.createBiquadFilter(), gain = ton.createGain();
		q.buffer = rauschen; filter.type = 'lowpass'; filter.frequency.value = 500 + 900 * staerke; gain.gain.value = 0.1 + 0.3 * klemme(staerke, 0, 1);
		q.connect(filter).connect(gain).connect(ausgang('effekt')); q.start();
	} catch { /* kein Ton möglich: dann eben still */ }
}
export function pflegeHupen(autos, ohr) {
	for (const a of autos) {
		const an = a.hupt && !!a.fahrer && !a.istHeli, h = hupen.get(a);
		if (!an) { if (h) { h.laut.gain.setTargetAtTime(0, ton.currentTime, 0.02); h.quellen.forEach(o => o.stop(ton.currentTime + 0.15)); hupen.delete(a); } continue; }
		const laut = 0.09 * klemme(1 - a.pos.distanceTo(ohr) / 140, 0, 1);
		if (h) { h.laut.gain.setTargetAtTime(laut, ton.currentTime, 0.05); continue; }
		try {
			ton ||= holeKontext(); if (!ton) { a.hupt = false; continue; } if (ton.state === 'suspended') ton.resume();
			const gain = ton.createGain(), filter = ton.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 2200;
			gain.gain.value = 0; gain.gain.setTargetAtTime(laut, ton.currentTime, 0.02); filter.connect(gain).connect(ausgang('effekt'));
			const quellen = [415, 520].map(f => { const o = ton.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(filter); o.start(); return o; });
			hupen.set(a, { laut: gain, quellen });
		} catch { a.hupt = false; } // kein Ton möglich: dann eben still
	}
}

const r2 = v => Math.round(v * 100) / 100;
const r4 = v => Math.round(v * 10000) / 10000;
const r1 = v => Math.round(v * 10) / 10;
