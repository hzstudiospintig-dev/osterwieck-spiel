// Wetter (14.12.2026): echtes Wetter von Osterwieck (Open-Meteo, kostenlos, ohne Schlüssel) im Spiel.
// Beim Start und danach alle 10 Minuten wird das aktuelle Wetter geholt (Bewölkung, Regen, Schnee, Nebel/Sicht, Wind, Gewitter-Code).
// Offline oder Fehler: milde Standardlage, das Spiel wartet nie darauf (Abruf läuft im Hintergrund, 8 s Zeitgrenze, letzter Stand
// wird im Browser gemerkt). Alle Spieler holen dieselben Daten, ein Netzabgleich ist deshalb nicht nötig.
// Darstellung: Himmelskuppel (grau, wolkig) über dem Taghimmel, Sonne und Himmelslicht gedämpft, Nebel dichter und grauer,
// Regen (Striche) und Schnee (Flocken) als Partikel um die Kamera (Verschiebung läuft im Shader, nur ein Zeichenaufruf), Wind
// kippt die Fallrichtung, Gewitter = Blitzlicht + Donner, Regen-/Windrauschen über die Ton-Gruppe „umwelt“ (ton.js).
//
// Einstellung „Wetter“ (einstellungen.js): echt | schoen (Immer schön) | aus (kein Abruf, nichts verändert).
// Testschalter in der Adresse: ?wetter=klar|bedeckt|regen|schnee|nebel|gewitter erzwingt die Lage (kein Abruf).
//
// Drinnen / unter Tage (kein Niederschlag, kein Wettertonfall, Licht und Nebel bleiben unberührt):
//   wetter.drinnen = () => <true, wenn die Kamera drinnen ist>;   // mehrere Module können je eine Funktion eintragen,
//   wetter.meldeDrinnen(fn)                                        // dasselbe ausdrücklich; die Abfrage gilt als „drinnen“, wenn EINE true liefert
// main.js trägt die Talwiese ein (talwiese.unterwelt.unterTage). Der Fallstein-Geheimspot trägt seine eigene Funktion ein.
//
// Einhängen: new Wetter({...}) → wetter.verbinde({ tageszeit, himmel }) (patcht deren rechne(), damit die Wetterwerte nach jeder
// Lichtberechnung sofort gelten) → wetter.update(jetzt, aktiv) einmal pro Bild NACH tageszeit.update und himmel.update, vor talwiese.nachLicht.
import * as THREE from 'three';
import { ausgang } from './ton.js';
import { rauschQuelle, filter, pegel, osz, stoss, bumms, raeumeAuf } from './ton_basis.js';

const ORT = { breite: 51.9672, laenge: 10.7128 }; // Osterwieck
const URL_WETTER = 'https://api.open-meteo.com/v1/forecast?latitude=' + ORT.breite + '&longitude=' + ORT.laenge
	+ '&current=temperature_2m,precipitation,rain,snowfall,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,is_day,visibility&wind_speed_unit=ms&timezone=Europe%2FBerlin';
const INTERVALL = 10 * 60 * 1000, SPEICHER = 'osterwieck-wetter';
const klemme = (v, a, b) => (v < a ? a : v > b ? b : v);
const weich = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mische = (a, b, t) => a + (b - a) * t;

// Teilchen je Bildqualität (Regenstriche / Schneeflocken). 
const TEILCHEN = { minimal: [350, 280], niedrig: [600, 450], mittel: [1500, 1200], hoch: [3200, 2600], ultra: [6000, 4800] };
const REGEN_BOX = new THREE.Vector3(24, 16, 24), SCHNEE_BOX = new THREE.Vector3(20, 12, 20);

// Beschreibung zum WMO-Wettercode (Open-Meteo)
const BESCHREIBUNG = { 0: 'klar', 1: 'überwiegend klar', 2: 'teils bewölkt', 3: 'bedeckt', 45: 'Nebel', 48: 'Reifnebel', 51: 'leichter Nieselregen', 53: 'Nieselregen', 55: 'starker Nieselregen',
	56: 'gefrierender Nieselregen', 57: 'gefrierender Nieselregen', 61: 'leichter Regen', 63: 'Regen', 65: 'starker Regen', 66: 'gefrierender Regen', 67: 'gefrierender Regen',
	71: 'leichter Schneefall', 73: 'Schneefall', 75: 'starker Schneefall', 77: 'Schneegriesel', 80: 'leichte Regenschauer', 81: 'Regenschauer', 82: 'heftige Regenschauer',
	85: 'leichte Schneeschauer', 86: 'Schneeschauer', 95: 'Gewitter', 96: 'Gewitter mit Hagel', 99: 'schweres Gewitter mit Hagel' };
// Mindeststärke von Regen / Schnee nach Code (falls die Mengenangabe 0 ist, der Code aber Niederschlag meldet)
const REGEN_CODE = { 51: 0.2, 53: 0.3, 55: 0.45, 56: 0.25, 57: 0.4, 61: 0.3, 63: 0.55, 65: 0.85, 66: 0.4, 67: 0.7, 80: 0.35, 81: 0.6, 82: 0.9, 95: 0.7, 96: 0.8, 99: 0.95 };
const SCHNEE_CODE = { 71: 0.3, 73: 0.6, 75: 0.9, 77: 0.3, 85: 0.5, 86: 0.85 };

// Testlagen (?wetter=…): wolken, regen, schnee, nebel 0..1, gewitter 0/1, wind in m/s, windRichtung = Grad, aus der der Wind kommt
const TEST = {
	klar: { wolken: 0.05, regen: 0, schnee: 0, nebel: 0, gewitter: 0, wind: 2, wr: 270, temp: 18, text: 'klar' },
	bedeckt: { wolken: 1, regen: 0, schnee: 0, nebel: 0.1, gewitter: 0, wind: 4, wr: 250, temp: 9, text: 'bedeckt' },
	regen: { wolken: 1, regen: 0.75, schnee: 0, nebel: 0.15, gewitter: 0, wind: 7, wr: 250, temp: 8, text: 'Regen' },
	schnee: { wolken: 1, regen: 0, schnee: 0.8, nebel: 0.25, gewitter: 0, wind: 4, wr: 300, temp: -2, text: 'Schneefall' },
	nebel: { wolken: 0.9, regen: 0, schnee: 0, nebel: 1, gewitter: 0, wind: 1, wr: 200, temp: 4, text: 'dichter Nebel' },
	gewitter: { wolken: 1, regen: 1, schnee: 0, nebel: 0.2, gewitter: 1, wind: 11, wr: 240, temp: 19, text: 'Gewitter' },
};
const SCHOEN = { wolken: 0.2, regen: 0, schnee: 0, nebel: 0, gewitter: 0, wind: 2, wr: 270 };
// Wettermenü (Einstellungen, Auftrag 17): Modus → feste Wetterlage. echt = Open-Meteo, aus = nichts verändert.
// Alte Einstellung „schoen“ (Immer schön) gilt als „sonne“.
export const WETTER_MODI = {
	sonne: { ...SCHOEN, wolken: 0.08, text: 'Sonne, klare Sicht' },
	bewoelkt: { wolken: 0.72, regen: 0, schnee: 0, nebel: 0.04, gewitter: 0, wind: 4, wr: 260, text: 'bewölkt' },
	regen: TEST.regen, gewitter: TEST.gewitter, nebel: TEST.nebel, schnee: TEST.schnee,
};
const MODUS_TEXT = { sonne: 'Sonne', bewoelkt: 'Bewölkt', regen: 'Regen', gewitter: 'Gewitter', nebel: 'Nebel', schnee: 'Schnee' };
export const SCHNEE_LAGE = { u: { value: 0 } }; // Schneedecke 0 … 1 (schnee.js liest sie in jedem Material)
// Winterzustand nach Höhe (30.12.2026, Snowboard-Strecke): Zusätzlich zum Wetterschnee liegt Schnee nach Höhe ü. NHN: oben tief und geschlossen, zwischen
// UNTEN und OBEN lückig (Rauschen), darunter keiner. Winter = 1.12. bis 31.3. (w = 1); im April und November läuft w in 4 Wochen von 1 auf 0 bzw. zurück,
// dabei steigt die Grenze (shift, m). Sommer: kein Höhenschnee; die Strecke bleibt über ein schmales Kunstschneeband benutzbar (skistrecke.js).
// ?winter=0|1 erzwingt aus/an, ?datum= wie überall. Formel (Rauschen, Grenze) steht in schnee.js, in JS (schneeLage) und im Shader gleich.
function winterStaerke() {
	const q = new URLSearchParams(location.search), f = q.get('winter'); if (f === '0') return 0; if (f === '1') return 1;
	let d = new Date(); const p = q.get('datum');
	if (p) { const a = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(p), b = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(p); if (a) d = new Date(+a[1], +a[2] - 1, +a[3]); else if (b) d = new Date(+b[3], +b[2] - 1, +b[1]); }
	const m = d.getMonth() + 1, t = d.getDate();
	if (m === 12 || m <= 2 || (m === 3)) return 1;
	if (m === 4) return Math.max(0, 1 - (t - 1) / 28);
	if (m === 11) return Math.max(0, Math.min(1, (t - 3) / 28));
	return 0;
}
export const WINTER = { w: winterStaerke(), unten: 450, oben: 760, h0: 118.53 };
export const SCHNEE_HOEHE = { shift: { value: (1 - WINTER.w) * 1100 } }; // Verschiebung der Schneegrenze nach oben (m)
// Nasse Straßen (29.12.2026): u = Nässe 0 … 1, himmel = Farbe, die sich in Pfützen spiegelt, alpha = 1 nur auf Ultra (dort spiegelt nachbild.js zusätzlich die Umgebung). schnee.js baut es in die Straßen ein
export const NASS_LAGE = { u: { value: 0 }, himmel: { value: new THREE.Color(0.6, 0.65, 0.7) }, alpha: { value: 0 } };
const NEUTRAL = { wolken: 0, regen: 0, schnee: 0, nebel: 0, gewitter: 0, wind: 2, wr: 270 };

// ---------- Shader ----------
const REGEN_VS = `uniform vec3 uKam; uniform vec3 uOffs; uniform vec3 uBox; uniform vec3 uRicht; uniform float uLaenge; uniform float uAlpha;
attribute float aZufall; attribute float aEnde; varying float vA;
uniform vec4 uInn; uniform vec3 uInnM; float imWagen(vec3 w) { vec2 d = w.xz - uInn.xy; return uInnM.x > 0.0 && abs(d.x * uInn.z + d.y * uInn.w) < uInnM.x && abs(d.y * uInn.z - d.x * uInn.w) < uInnM.y && w.y < uInnM.z ? 0.0 : 1.0; } // im Zug regnet und schneit es nicht (01.01.2027)
void main() {
	vec3 p = position * uBox + uOffs;
	vec3 rel = mod(p - uKam, uBox) - 0.5 * uBox;
	vec3 e = abs(rel) / (0.5 * uBox);
	float rand = 1.0 - smoothstep(0.7, 1.0, max(e.x, max(e.y, e.z)));
	float z2 = fract(aZufall * 13.7);
	vec3 w = uKam + rel - uRicht * (uLaenge * (0.6 + 0.8 * z2)) * aEnde;
	vec4 mv = viewMatrix * vec4(w, 1.0);
	vA = uAlpha * (0.45 + 0.55 * z2) * rand * smoothstep(0.7, 2.5, length(mv.xyz)) * imWagen(uKam + rel) * imWagen(uKam + rel - uRicht * (uLaenge * (0.6 + 0.8 * z2)));
	gl_Position = projectionMatrix * mv;
}`;
const REGEN_FS = `uniform vec3 uFarbe; varying float vA; void main() { gl_FragColor = vec4(uFarbe, vA); }`;
const SCHNEE_VS = `uniform vec3 uKam; uniform vec3 uOffs; uniform vec3 uBox; uniform float uZeit; uniform float uGroesse; uniform float uSkala; uniform float uAlpha;
attribute float aZufall; varying float vA;
uniform vec4 uInn; uniform vec3 uInnM; float imWagen(vec3 w) { vec2 d = w.xz - uInn.xy; return uInnM.x > 0.0 && abs(d.x * uInn.z + d.y * uInn.w) < uInnM.x && abs(d.y * uInn.z - d.x * uInn.w) < uInnM.y && w.y < uInnM.z ? 0.0 : 1.0; } // im Zug regnet und schneit es nicht (01.01.2027)
void main() {
	vec3 p = position * uBox + uOffs;
	vec3 rel = mod(p - uKam, uBox) - 0.5 * uBox;
	vec3 e = abs(rel) / (0.5 * uBox);
	float rand = 1.0 - smoothstep(0.7, 1.0, max(e.x, max(e.y, e.z)));
	rel.x += sin(uZeit + aZufall * 40.0) * 0.55; rel.z += cos(0.5 * uZeit + aZufall * 55.0) * 0.55;
	vec4 mv = viewMatrix * vec4(uKam + rel, 1.0);
	float d = max(0.3, -mv.z);
	gl_PointSize = clamp(uGroesse * (0.6 + 0.9 * fract(aZufall * 9.1)) * uSkala / d, 1.5, 16.0);
	vA = uAlpha * rand * smoothstep(0.6, 2.0, d) * imWagen(uKam + rel);
	gl_Position = projectionMatrix * mv;
}`;
const SCHNEE_FS = `uniform vec3 uFarbe; varying float vA; void main() { float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uFarbe, vA * smoothstep(0.5, 0.15, r)); }`;
// Wolkendecke: Verlauf in der Nebelfarbe, bei Bedarf mit leichter Wolkenstruktur (nur ab Stufe mittel)
const KUPPEL_VS = 'varying vec3 vR; void main() { vR = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const KUPPEL_FS = `uniform vec3 uHor; uniform vec3 uZen; uniform float uDeck; uniform float uStruktur; uniform float uZeit; varying vec3 vR;
float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
	vec3 r = normalize(vR); float hoch = max(r.y, 0.0);
	vec3 c = mix(uHor, uZen, pow(hoch, 0.5));
	if (uStruktur > 0.0) {
		vec2 q = r.xz / (r.y + 0.3) * 1.3 + vec2(uZeit * 0.012, uZeit * 0.005);
		float w = ns(q) * 0.55 + ns(q * 2.3) * 0.3 + ns(q * 5.1) * 0.15;
		c *= 1.0 + uStruktur * 0.34 * (w - 0.5) * smoothstep(0.02, 0.4, hoch);
	}
	gl_FragColor = vec4(c, uDeck);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;

export class Wetter {
	// scene, camera, renderer · param = URLSearchParams · stufe() = Name der Bildqualität (minimal … ultra) · modus = Einstellung echt | schoen | aus
	constructor({ scene, camera, renderer, param, stufe = () => 'hoch', modus = 'echt' }) {
		this.scene = scene; this.camera = camera; this.renderer = renderer; this.stufe = stufe; this.modus = modus;
		const t = param?.get('wetter'); this.test = t && TEST[t] ? t : null; // Testschalter
		this.testGesetzt = !!t;
		this.daten = null; this.fehler = false; this.ladend = false; this.stand = 0; // Open-Meteo-Stand
		this.k = { ...NEUTRAL }; this.ziel = { ...NEUTRAL }; this.g = 0; this.gZiel = 0; // k = aktuelle Werte (weich nachgeführt), g = Gewicht (0 = Wetter wirkt nicht)
		this.innA = new THREE.Vector4(0, 0, 1, 0); this.innM = new THREE.Vector3(0, 0, 0);   // Wagenkasten, in dem ich sitze (setzeWagen)
		this.drinnenListe = []; this.drinnenK = 0; this.drinnenJetzt = false; this.drinnenT = 0;
		this.basis = { sonne: 1, himmel: 1, nebel: new THREE.Color(), cov: 0.4, dichte: 0.5, glanz: 0 };
		this.fog = { nBasis: 0, fBasis: 0, nSet: -1, fSet: -1 };
		this.farbe = new THREE.Color(); this.grau = new THREE.Color(); this.regenFarbe = new THREE.Color();
		this.offs = new THREE.Vector3(); this.offsS = new THREE.Vector3();
		this.letzt = performance.now(); this.blitz = { t: 99, naechster: 8, nachspiel: 0 }; this.fluss = 0;
		this.eigen = this.modus === 'schoen' ? 'sonne' : this.modus; this.vomHost = null; this.fernT = 0; this.decke = 0;
		if (this.eigen !== this.modus) this.modus = this.eigen;
		this.regen = null; this.schnee = null; this.kuppel = null; this.ton = null; this.tonLeerSeit = 0; this.letzteStufeKontrolle = 0;
		this.baueKuppel();
		this.setzeZiel();
		if (this.modus === 'echt' && !this.test) { this.ladeSpeicher(); this.hole(); this.timer = setInterval(() => { if (!document.hidden) this.hole(); }, INTERVALL); }
		document.addEventListener('visibilitychange', () => { if (!document.hidden && this.modus === 'echt' && !this.test && performance.now() - this.stand > INTERVALL) this.hole(); });
	}

	// ---------- „drinnen“-Abfrage: Hook-Liste ----------
	set drinnen(fn) { this.meldeDrinnen(fn); }
	get drinnen() { return () => { for (const f of this.drinnenListe) { try { if (f()) return true; } catch { /* Fehler dort sperrt das Wetter nicht */ } } return false; }; }
	meldeDrinnen(fn) { if (typeof fn === 'function' && !this.drinnenListe.includes(fn)) this.drinnenListe.push(fn); }

	// ---------- Daten holen ----------
	ladeSpeicher() {
		try {
			const s = JSON.parse(localStorage.getItem(SPEICHER) || 'null');
			if (s && s.c && Date.now() - s.t < 90 * 60 * 1000) { this.daten = s.c; this.stand = performance.now() - (Date.now() - s.t); this.setzeZiel(); }
		} catch { /* ohne Speicher geht es auch */ }
	}
	async hole() {
		if (this.ladend || this.modus !== 'echt' || this.test) return;
		this.ladend = true;
		const ab = new AbortController(), z = setTimeout(() => ab.abort(), 8000);
		try {
			const r = await fetch(URL_WETTER, { signal: ab.signal, cache: 'no-store' });
			if (!r.ok) throw new Error('HTTP ' + r.status);
			const c = (await r.json()).current;
			if (!c || !Number.isFinite(c.weather_code)) throw new Error('keine Daten');
			this.daten = c; this.fehler = false; this.stand = performance.now();
			try { localStorage.setItem(SPEICHER, JSON.stringify({ t: Date.now(), c })); } catch { /* egal */ }
		} catch { this.fehler = true; } // offline: letzter Stand (falls vorhanden) bleibt, sonst Standardwetter
		clearTimeout(z); this.ladend = false;
		this.setzeZiel();
	}
	// Wetterwerte aus den Open-Meteo-Daten (WMO-Code, Mengen je Stunde = Wert der letzten 15 Minuten × 4)
	werteAus(c) {
		const code = c.weather_code, mmh = (c.rain ?? c.precipitation ?? 0) * 4, cmh = (c.snowfall ?? 0) * 4;
		let regen = mmh > 0 ? Math.pow(klemme(mmh / 6, 0, 1), 0.6) : 0, schnee = cmh > 0 ? Math.pow(klemme(cmh / 2, 0, 1), 0.6) : 0;
		regen = Math.max(regen, REGEN_CODE[code] || 0); schnee = Math.max(schnee, SCHNEE_CODE[code] || 0);
		if (schnee > 0 && [71, 73, 75, 77, 85, 86].includes(code)) regen = 0; // Schneecode: kein Regen daneben
		let wolken = klemme((c.cloud_cover ?? 30) / 100, 0, 1);
		if (code === 3) wolken = Math.max(wolken, 0.9); else if (code === 2) wolken = Math.max(wolken, 0.4);
		if (regen > 0.05 || schnee > 0.05) wolken = Math.max(wolken, 0.85);
		const sicht = c.visibility ?? 24000;
		let nebel = klemme((3000 - sicht) / 2800, 0, 1); /* Sicht ab 3 km merklich, unter 200 m dichter Nebel */ if (code === 45 || code === 48) nebel = Math.max(nebel, 0.85);
		return { wolken, regen, schnee, nebel, gewitter: code >= 95 ? 1 : 0, wind: c.wind_speed_10m ?? 2, wr: c.wind_direction_10m ?? 270 };
	}
	setzeZiel() {
		if (this.test) { Object.assign(this.ziel, TEST[this.test]); this.gZiel = 1; return; }
		if (this.modus === 'aus') { Object.assign(this.ziel, NEUTRAL); this.gZiel = 0; }
		else if (WETTER_MODI[this.modus]) { Object.assign(this.ziel, WETTER_MODI[this.modus]); this.gZiel = 1; }
		else if (this.daten) { Object.assign(this.ziel, this.werteAus(this.daten)); this.gZiel = 1; }
		else { Object.assign(this.ziel, NEUTRAL); this.gZiel = 0; } // noch keine Daten / offline: das Spiel läuft mit dem bisherigen, milden Himmel weiter
	}
	// Wahl des Spielers (Einstellungen). Im Mehrspieler als Mitspieler gilt das Wetter des Gastgebers (vomHost), die eigene Wahl wartet.
	setzeModus(m) { if (m === 'schoen') m = 'sonne'; this.eigen = m; this.wendeModus(this.vomHost || m); }
	// Gastgeber-Wetter (aus dem Weltstand `we`); null = keins (allein / Gastgeber selbst)
	setzeHost(m) {
		if (m !== null && !(m === 'echt' || m === 'aus' || WETTER_MODI[m])) m = null;
		if (m === this.vomHost) return;
		this.vomHost = m; this.wendeModus(m || this.eigen);
	}
	netzModus() { return this.test ? null : this.eigen; }
	setzeFernSicht(t) { this.fernT = t; } // Fernglas: weniger Nebel in der Ferne (fernglas.js)
	wendeModus(m) {
		if (m === this.modus) return;
		this.modus = m; this.setzeZiel();
		if (m === 'echt' && !this.test) {
			if (!this.daten || performance.now() - this.stand > INTERVALL) this.hole();
			if (!this.timer) this.timer = setInterval(() => { if (!document.hidden) this.hole(); }, INTERVALL);
		} else if (this.timer) { clearInterval(this.timer); this.timer = null; }
	}
	// Zeile für Einstellungen
	text() {
		if (this.test) return 'Test (?wetter=' + this.test + '): ' + TEST[this.test].text + ', ' + TEST[this.test].temp + ' °C';
		if (this.modus === 'aus') return '';
		if (this.vomHost) return 'Der Gastgeber bestimmt das Wetter: ' + (this.vomHost === 'echt' ? 'echtes Wetter' : MODUS_TEXT[this.vomHost] || 'aus');
		if (WETTER_MODI[this.modus]) return 'Manuell: ' + WETTER_MODI[this.modus].text;
		const c = this.daten;
		if (!c) return this.fehler ? 'Echtes Wetter: keine Verbindung, mildes Standardwetter' : 'Echtes Wetter: wird geladen …';
		const alter = Math.round((performance.now() - this.stand) / 60000);
		return 'Osterwieck jetzt: ' + Math.round(c.temperature_2m) + ' °C, ' + (BESCHREIBUNG[c.weather_code] || 'Wetter ' + c.weather_code) + ', Wind ' + Math.round((c.wind_speed_10m ?? 0) * 3.6) + ' km/h'
			+ (this.fehler ? ' (Stand vor ' + alter + ' min, keine Verbindung)' : '');
	}

	// ---------- Einhängen in Tageszeit und Himmel ----------
	verbinde({ tageszeit, himmel }) {
		this.tz = tageszeit; this.himmel = himmel;
		if (tageszeit && !tageszeit.wetterAngehaengt) {
			tageszeit.wetterAngehaengt = true;
			const alt = tageszeit.rechne.bind(tageszeit);
			tageszeit.rechne = j => { alt(j); this.nachTageszeit(); };
			this.nachTageszeit();
		}
		if (himmel && !himmel.wetterAngehaengt) {
			himmel.wetterAngehaengt = true;
			const alt = himmel.rechne.bind(himmel);
			himmel.rechne = j => { alt(j); this.nachHimmel(); };
			this.nachHimmel();
		}
	}
	nachTageszeit() { // frisch gerechnetes Tageslicht merken, dann das Wetter darüberlegen
		const L = this.tz.L, b = this.basis;
		b.sonne = L.sonne.intensity; b.himmel = L.himmelLicht.intensity; if (L.nebel) b.nebel.copy(L.nebel.color);
		this.wendeLicht();
	}
	nachHimmel() {
		const u = this.himmel.sky.material.uniforms, b = this.basis;
		b.cov = u.cloudCoverage.value; b.dichte = u.cloudDensity.value; b.glanz = this.himmel.glanzStaerke || 0;
		this.wendeHimmel();
	}

	// ---------- Wolkendecke (Kuppel) ----------
	baueKuppel() {
		this.kuppelWerte = { uHor: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uDeck: { value: 0 }, uStruktur: { value: 0 }, uZeit: { value: 0 } };
		this.kuppel = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({ uniforms: this.kuppelWerte, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, vertexShader: KUPPEL_VS, fragmentShader: KUPPEL_FS }));
		this.kuppel.scale.setScalar(8800); this.kuppel.renderOrder = -6; this.kuppel.visible = false; this.kuppel.frustumCulled = false; this.scene.add(this.kuppel);
	}

	// ---------- Partikel (werden erst gebaut, wenn es wirklich regnet oder schneit) ----------
	baueRegen(n) {
		const pos = new Float32Array(n * 2 * 3), zu = new Float32Array(n * 2), ende = new Float32Array(n * 2);
		for (let i = 0; i < n; i++) {
			const x = Math.random(), y = Math.random(), z = Math.random(), r = Math.random();
			for (let e = 0; e < 2; e++) { const j = i * 2 + e; pos.set([x, y, z], j * 3); zu[j] = r; ende[j] = e; }
		}
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aZufall', new THREE.BufferAttribute(zu, 1)); g.setAttribute('aEnde', new THREE.BufferAttribute(ende, 1));
		const m = new THREE.ShaderMaterial({ uniforms: { uInn: { value: this.innA }, uInnM: { value: this.innM }, uKam: { value: new THREE.Vector3() }, uOffs: { value: this.offs }, uBox: { value: REGEN_BOX }, uRicht: { value: new THREE.Vector3(0, -1, 0) }, uLaenge: { value: 0.9 }, uAlpha: { value: 0.4 }, uFarbe: { value: this.regenFarbe } },
			vertexShader: REGEN_VS, fragmentShader: REGEN_FS, transparent: true, depthWrite: false, fog: false });
		const o = new THREE.LineSegments(g, m); o.frustumCulled = false; o.renderOrder = 20; o.visible = false; this.scene.add(o); this.regen = o; this.regenMax = n;
	}
	baueSchnee(n) {
		const pos = new Float32Array(n * 3), zu = new Float32Array(n);
		for (let i = 0; i < n; i++) { pos.set([Math.random(), Math.random(), Math.random()], i * 3); zu[i] = Math.random(); }
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aZufall', new THREE.BufferAttribute(zu, 1));
		const m = new THREE.ShaderMaterial({ uniforms: { uInn: { value: this.innA }, uInnM: { value: this.innM }, uKam: { value: new THREE.Vector3() }, uOffs: { value: this.offsS }, uBox: { value: SCHNEE_BOX }, uZeit: { value: 0 }, uGroesse: { value: 0.07 }, uSkala: { value: 600 }, uAlpha: { value: 0.85 }, uFarbe: { value: new THREE.Color(1, 1, 1) } },
			vertexShader: SCHNEE_VS, fragmentShader: SCHNEE_FS, transparent: true, depthWrite: false, fog: false });
		const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 21; o.visible = false; this.scene.add(o); this.schnee = o; this.schneeMax = n;
	}

	// ---------- Licht, Nebel, Wolken: Wetter auf die frisch gerechneten Tageswerte legen ----------
	// Dämpfung 0..1 (0 = unverändert) aus Bedeckung, Regen, Nebel; ×Gewicht, ×(1 − drinnen)
	werte() {
		const k = this.k, f = this.g * (1 - this.drinnenK);
		const bedeckt = klemme(weich(0.35, 0.95, k.wolken) + 0.15 * k.regen + 0.1 * k.schnee, 0, 1);
		const nebel = klemme(k.nebel + 0.28 * k.regen + 0.3 * k.schnee, 0, 1);
		return { f, bedeckt, nebel, dunkel: klemme(0.82 * bedeckt + 0.2 * nebel + 0.1 * k.regen, 0, 0.9) };
	}
	wendeLicht() {
		const L = this.tz?.L, b = this.basis; if (!L) return;
		const w = this.werte(), fl = this.blitzStaerke();
		// Optik-Update 15.12.2026: Wasser spiegelt den (immer klaren) Himmel des Spiegelbilds; unter grauer Decke leuchtete es deshalb weiß. Spiegelung folgt jetzt der Bewölkung.
		const ws = L.wasserStoff; if (ws && this.wasserBasis === undefined) this.wasserBasis = ws.envMapIntensity;
		if (w.f < 0.002 && fl < 0.002) { if (L.sonne.shadow) L.sonne.shadow.intensity = 1; if (ws) { ws.envMapIntensity = this.wasserBasis; ws.emissive.setScalar(0); } return; } // Wetter wirkt nicht: die Werte der Tageszeit bleiben
		const d = w.dunkel * w.f;
		if (L.sonne.shadow) L.sonne.shadow.intensity = 1 - 0.85 * d; // diffuses Licht: weiche, schwache Schatten
		L.sonne.intensity = b.sonne * (1 - d);
		// Optik-Update 15.12.2026: Am Tag streut eine Wolkendecke das Licht, statt es nur zu schlucken (vorher wurde es bei bedecktem Himmel zu düster):
		// tags bekommt das Himmelslicht einen Teil des verlorenen Sonnenlichts zurück, nachts bleibt es bei der alten Dämpfung.
		const tag = weich(-4, 6, this.tz.stand.sonne);
		L.himmelLicht.intensity = b.himmel * (1 - 0.4 * d + 0.55 * d * tag) + fl * 2.5;
		if (L.nebel) { // Nebelfarbe: zum Grau der gleichen Helligkeit, etwas dunkler bei dichter Decke
			const lum = 0.2126 * b.nebel.r + 0.7152 * b.nebel.g + 0.0722 * b.nebel.b;
			this.grau.setRGB(lum, lum, lum).multiplyScalar(1 - 0.3 * w.dunkel);
			const m = klemme(w.bedeckt * 0.7 + w.nebel * 0.5, 0, 0.9) * w.f;
			L.nebel.color.copy(b.nebel).lerp(this.grau, m);
			if (fl > 0.01) L.nebel.color.lerp(this.farbe.setRGB(1, 1, 1), fl * 0.6);
		}
		// Wasser unter Wolken: das (sehr helle, klare) Spiegelbild fast ausblenden, dafür ein matter Schein in der Farbe des grauen Himmels
		if (ws) { ws.envMapIntensity = this.wasserBasis * (0.008 + Math.pow(1 - d, 1.4)); if (L.nebel) ws.emissive.copy(L.nebel.color).multiplyScalar(0.26 * d); }
	}
	wendeHimmel() {
		const h = this.himmel; if (!h) return;
		const u = h.sky.material.uniforms, b = this.basis, w = this.werte(), k = this.k;
		if (w.f > 0.002 && h.an) { // Himmel-Shader: Deckung und Dichte nach Bewölkung (Standard bleibt, solange kein Wetter wirkt)
			u.cloudCoverage.value = mische(b.cov, 0.12 + 0.62 * k.wolken, w.f);
			u.cloudDensity.value = mische(b.dichte, 0.4 + 0.4 * k.wolken, w.f);
		}
		h.glanzStaerke = b.glanz * (1 - 0.95 * w.bedeckt * w.f);
	}

	// ---------- Blitz ----------
	blitzStaerke() { const t = this.blitz.t; return t > 1.4 ? 0 : Math.max(Math.exp(-t * 11), 0.8 * Math.exp(-Math.abs(t - 0.2) * 14)) * (this.k.gewitter > 0.5 ? 1 : 0) * (1 - this.drinnenK); }

	// ---------- einmal pro Bild (nach tageszeit.update und himmel.update, vor talwiese.nachLicht) ----------
	// aktiv = Spiel läuft (sonst kein Ton und keine Teilchen)
	update(jetzt, aktiv = true) {
		const dt = Math.min(0.1, Math.max(0, (jetzt - this.letzt) / 1000)); this.letzt = jetzt;
		const k = this.k, z = this.ziel, a = 1 - Math.exp(-dt / 6);
		for (const n of ['wolken', 'regen', 'schnee', 'nebel', 'gewitter', 'wind']) k[n] += (z[n] - k[n]) * a;
		{ let dw = ((z.wr - k.wr + 540) % 360) - 180; k.wr = (k.wr + dw * a + 360) % 360; }
		this.g += (this.gZiel - this.g) * (1 - Math.exp(-dt / 3));
		// drinnen? (viermal pro Sekunde fragen)
		this.drinnenT -= dt;
		if (this.drinnenT <= 0) { this.drinnenT = 0.25; this.drinnenJetzt = !!this.drinnen(); }
		this.drinnenK += ((this.drinnenJetzt ? 1 : 0) - this.drinnenK) * Math.min(1, dt * 4);
		const drin = this.drinnenK > 0.98;
		// Blitz (Gewitter): alle 6 bis 20 s, danach Donner
		this.blitz.t += dt;
		if (aktiv && k.gewitter > 0.5 && !drin) {
			this.blitz.naechster -= dt;
			if (this.blitz.naechster <= 0) { this.blitz.naechster = 6 + Math.random() * 14; this.blitz.t = 0; this.donner(); }
		}
		const w = this.werte();
		{ // Schneedecke: wächst bei Schneefall (manuell schnell, echt langsam), taut bei Regen/Sonne; schnee.js legt sie als Weiß auf Boden und Dächer
			const manuell = !!WETTER_MODI[this.modus], fall = k.schnee * this.g;
			let r;
			if (fall > 0.12) r = (manuell ? 1 / 14 : 1 / 100) * Math.min(1, fall * 1.4);
			else r = -(manuell ? 1 / 25 : (k.regen > 0.2 ? 1 / 150 : 1 / 600));
			this.decke = klemme(this.decke + r * dt, 0, 1); SCHNEE_LAGE.u.value = this.decke;
			// Nässe: Regen macht die Straßen in rund 20 s nass, danach trocknen sie langsam; Schmelzwasser zählt mit
			const nassZiel = Math.max(klemme(k.regen * this.g * 2.2, 0, 1), fall > 0.12 ? 0 : this.decke * 0.6), N = NASS_LAGE.u;
			if (!this.nassStart && this.g > 0.9) { this.nassStart = true; N.value = nassZiel; } // regnet es beim Start schon, ist auch die Straße schon nass
			N.value += klemme(nassZiel - N.value, -dt / (manuell ? 40 : 240), dt / 18);
			NASS_LAGE.himmel.value.copy(this.scene.fog?.color || this.basis.nebel);
		}
		this.wendeLicht(); this.wendeHimmel();
		this.pflegeNebel(w);
		this.pflegeKuppel(w, jetzt, drin);
		this.pflegeTeilchen(dt, jetzt, aktiv && !drin);
		this.pflegeTon(dt, aktiv, drin);
	}
	// Sichtweite: Nebeldichte ändert fog.near/far (die Welt setzt sie je Stufe selbst; geänderte Werte von außen gelten als neue Basis)
	pflegeNebel(w) {
		const f = this.scene.fog, F = this.fog; if (!f) return;
		if (f.near !== F.nSet || f.far !== F.fSet) { F.nBasis = f.near; F.fBasis = f.far; }
		const n = w.nebel * w.f;
		const fb = F.fBasis * (1 + 0.1 * this.fernT), nb = F.nBasis * (1 + 0.7 * this.fernT); // Fernglas: Nebel erst weiter hinten
		f.far = fb * Math.pow(Math.min(fb, 110) / fb, n); f.near = nb * Math.pow(Math.min(1, 2 / nb), n); // im Verhältnis statt linear: bei 11 km Fernsicht blieb leichter Nebel sonst unsichtbar (26.12.2026)
		F.nSet = f.near; F.fSet = f.far;
	}
	pflegeKuppel(w, jetzt, drin) {
		const K = this.kuppelWerte, deck = drin ? 0 : Math.max(weich(0.5, 0.95, this.k.wolken) * 0.93, w.nebel * 0.92) * w.f;
		this.kuppel.visible = deck > 0.01;
		if (!this.kuppel.visible) return;
		const fn = this.scene.fog?.color || this.basis.nebel;
		K.uDeck.value = deck; K.uHor.value.copy(fn); K.uZen.value.copy(fn).multiplyScalar(0.82 + 0.18 * w.nebel);
		K.uStruktur.value = this.stufe() === 'minimal' || this.stufe() === 'niedrig' ? 0 : (1 - w.nebel) * weich(0.5, 0.95, this.k.wolken);
		K.uZeit.value = (jetzt / 1000) % 6000;
		this.kuppel.position.copy(this.camera.position);
	}
	setzeWagen(k) { if (k) { this.innA.set(k.x, k.z, k.cx, k.cz); this.innM.set(k.l / 2 + 0.05, k.b / 2 + 0.05, k.y + (k.h || 3.9) + 0.1); } else this.innM.x = 0; }
	pflegeTeilchen(dt, jetzt, an) {
		const k = this.k, st = TEILCHEN[this.stufe()] || TEILCHEN.mittel, cam = this.camera.position;
		const hochWinter = WINTER.w > 0.5 && cam.y + WINTER.h0 > 800; // Winter über 800 m: Niederschlag fällt als Schnee
		const rS = an && !hochWinter ? k.regen * this.g : 0, sS = an ? (hochWinter ? Math.max(k.schnee, k.regen) : k.schnee) * this.g : 0;
		// Wind: kommt aus Richtung wr (0 = Nord); Spielkoordinaten x = Ost, z = Süd. Seitwärts wehen höchstens 7 m/s.
		const wr = k.wr * Math.PI / 180, ws = Math.min(k.wind * 0.55, 7), wx = -Math.sin(wr) * ws, wz = Math.cos(wr) * ws;
		const dunkelFarbe = klemme(2.2 * (0.2126 * this.basis.nebel.r + 0.7152 * this.basis.nebel.g + 0.0722 * this.basis.nebel.b), 0.12, 1);
		// Regen
		const nR = Math.round(st[0] * (0.3 + 0.7 * rS));
		if (rS > 0.01 && nR > 0) {
			if (!this.regen) this.baueRegen(TEILCHEN.ultra[0]);
			const o = this.regen, u = o.material.uniforms, fall = 9 + 4 * rS;
			o.visible = true; o.geometry.setDrawRange(0, Math.min(nR, this.regenMax) * 2);
			this.offs.x += wx * dt; this.offs.y -= fall * dt; this.offs.z += wz * dt;
			this.offs.x %= REGEN_BOX.x; this.offs.y %= REGEN_BOX.y; this.offs.z %= REGEN_BOX.z;
			u.uKam.value.copy(cam); u.uRicht.value.set(wx, -fall, wz).normalize(); u.uLaenge.value = 0.7 + 0.5 * rS; u.uAlpha.value = (0.32 + 0.4 * rS) * (0.6 + 0.4 * dunkelFarbe);
			this.regenFarbe.setRGB(0.72, 0.78, 0.88).multiplyScalar(dunkelFarbe);
		} else if (this.regen) this.regen.visible = false;
		// Schnee
		const nS = Math.round(st[1] * (0.25 + 0.75 * sS));
		if (sS > 0.01 && nS > 0) {
			if (!this.schnee) this.baueSchnee(TEILCHEN.ultra[1]);
			const o = this.schnee, u = o.material.uniforms;
			o.visible = true; o.geometry.setDrawRange(0, Math.min(nS, this.schneeMax));
			this.offsS.x += wx * 0.8 * dt; this.offsS.y -= 1.5 * dt; this.offsS.z += wz * 0.8 * dt;
			this.offsS.x %= SCHNEE_BOX.x; this.offsS.y %= SCHNEE_BOX.y; this.offsS.z %= SCHNEE_BOX.z;
			u.uKam.value.copy(cam); u.uZeit.value = (jetzt / 1000) % 628.3185; u.uSkala.value = this.renderer.domElement.height / (2 * Math.tan(this.camera.fov * Math.PI / 360));
			u.uAlpha.value = 0.55 + 0.35 * dunkelFarbe; u.uFarbe.value.setRGB(1, 1, 1).multiplyScalar(0.35 + 0.65 * dunkelFarbe);
		} else if (this.schnee) this.schnee.visible = false;
	}

	// ---------- Ton: Regen- und Windrauschen, Donner (alles synthetisiert, Gruppe „umwelt“) ----------
	pflegeTon(dt, aktiv, drin) {
		const k = this.k, ziel = aktiv && !drin ? this.g : 0;
		const regenP = ziel * Math.max(k.regen, k.schnee * 0.0) * 0.17, windP = ziel * klemme((k.wind - 3.5) / 10, 0, 1) * 0.16;
		const noetig = regenP > 0.004 || windP > 0.004;
		const out = this.ton ? null : (noetig ? ausgang('umwelt') : null);
		if (!this.ton && out && out.context.state === 'running') this.baueTon(out);
		const T = this.ton; if (!T) return;
		const c = T.ctx, t = c.currentTime;
		T.regenG.gain.setTargetAtTime(regenP, t, 0.6); T.regenG2.gain.setTargetAtTime(regenP * 0.8, t, 0.6);
		T.windG.gain.setTargetAtTime(windP, t, 0.8); T.windF.frequency.setTargetAtTime(300 + 60 * k.wind, t, 0.8);
		if (!noetig) { this.tonLeerSeit += dt; if (this.tonLeerSeit > 8) this.stopTon(); } else this.tonLeerSeit = 0;
	}
	baueTon(out) {
		const c = out.context;
		try {
			const w = rauschQuelle(c, 'weiss'), r = rauschQuelle(c, 'rosa'), b = rauschQuelle(c, 'braun'), lfo = osz(c, 'sine', 0.17);
			const hp = filter(c, 'highpass', 1500, 0.5), regenG = pegel(c, 0); w.connect(hp); hp.connect(regenG); regenG.connect(out); // Prasseln
			const bp = filter(c, 'bandpass', 3200, 0.4), regenG2 = pegel(c, 0); r.connect(bp); bp.connect(regenG2); regenG2.connect(out); // Rauschen des Regens
			const windF = filter(c, 'bandpass', 480, 0.7), windG = pegel(c, 0), boe = pegel(c, 0.04); b.connect(windF); windF.connect(windG); windG.connect(out); lfo.connect(boe); boe.connect(windG.gain);
			this.ton = { ctx: c, quellen: [w, r, b, lfo], knoten: [hp, regenG, bp, regenG2, windF, windG, boe], regenG, regenG2, windG, windF, ziel: out };
		} catch { this.ton = null; }
	}
	stopTon() {
		const T = this.ton; if (!T) return; this.ton = null;
		raeumeAuf(T.ctx, T.quellen, T.knoten, 0.6);
	}
	donner() { // Donner verzögert zum Blitz (Entfernung zufällig 0,4 bis 5 s)
		const out = ausgang('umwelt'); if (!out || out.context.state !== 'running') return;
		const c = out.context, nah = Math.random(), t0 = c.currentTime + 0.4 + (1 - nah) * 4.6, a = 0.25 + 0.35 * nah;
		try {
			stoss(c, out, t0, { f: 160, q: 0.6, d: 3.2, a, typ: 'lowpass', art: 'braun' });
			stoss(c, out, t0 + 0.05, { f: 900, q: 0.5, d: 0.9, a: a * 0.45, typ: 'bandpass', art: 'rosa' });
			bumms(c, out, t0, { f0: 90, f1: 35, d: 1.4, a: a * 0.9 });
			if (Math.random() < 0.6) stoss(c, out, t0 + 0.9 + Math.random(), { f: 140, q: 0.6, d: 2.2, a: a * 0.6, typ: 'lowpass', art: 'braun' }); // Nachrollen
		} catch { /* still */ }
	}
}
