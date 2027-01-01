// Tageszeit wie in echt: Sonnen- und Mondstand für Osterwieck aus der echten Uhrzeit, daraus Licht, Himmel,
// Nebel, Sterne, Laternen, erleuchtete Fenster und das Fahrzeuglicht. Alle Spieler nutzen ihre echte Uhr,
// deshalb ist kein Abgleich nötig (nur ein Testschalter des Gastgebers wird den Mitspielern mitgegeben).
// Testschalter in der Adresse: ?zeit=22:30 (feste Uhrzeit), ?zeitraffer=60 (Zeit läuft 60-mal so schnell),
// ?datum=21.06.2026 (anderer Tag). Formeln für Sonne und Mond: die üblichen Näherungen (wie SunCalc / NOAA),
// Genauigkeit rund 1 Minute bei Auf- und Untergang.
import * as THREE from 'three';
import { weltLicht, laternenImUmkreis } from './welt_amt.js';
import { setzeFahrzeugLicht } from './autos.js';

export const ORT = { breite: 51.9672, laenge: 10.7128 }; // Osterwieck

// ---------- Sonnen- und Mondstand ----------
const RAD = Math.PI / 180, TAG_MS = 86400000, SCHIEFE = RAD * 23.4397; // Schiefe der Erdachse
const tageSeit2000 = ms => ms / TAG_MS - 0.5 + 2440588 - 2451545;
const rekt = (l, b) => Math.atan2(Math.sin(l) * Math.cos(SCHIEFE) - Math.tan(b) * Math.sin(SCHIEFE), Math.cos(l));
const dekl = (l, b) => Math.asin(Math.sin(b) * Math.cos(SCHIEFE) + Math.cos(b) * Math.sin(SCHIEFE) * Math.sin(l));
const sternzeit = (d, lw) => RAD * (280.16 + 360.9856235 * d) - lw;
const hoeheAus = (H, phi, dec) => Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
const azimutAus = (H, phi, dec) => Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));

function sonnenOrt(d) { // Ort der Sonne am Himmel (Rektaszension, Deklination)
	const M = RAD * (357.5291 + 0.98560028 * d);
	const C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
	const L = M + C + RAD * 102.9372 + Math.PI;
	return { dec: dekl(L, 0), ra: rekt(L, 0) };
}
function mondOrt(d) {
	const L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.22935 * d);
	const l = L + RAD * 6.289 * Math.sin(M), b = RAD * 5.128 * Math.sin(F);
	return { ra: rekt(l, b), dec: dekl(l, b), weit: 385001 - 20905 * Math.cos(M) };
}
// Sonnenstand zu einem Zeitpunkt (Millisekunden seit 1970, also unabhängig von der Zeitzone).
// hoehe = Winkel über dem Horizont, azimut = von Süden aus nach Westen positiv (beides im Bogenmaß).
export function sonnenStand(ms, breite = ORT.breite, laenge = ORT.laenge) {
	const d = tageSeit2000(ms), c = sonnenOrt(d), H = sternzeit(d, -RAD * laenge) - c.ra, phi = RAD * breite;
	return { hoehe: hoeheAus(H, phi, c.dec), azimut: azimutAus(H, phi, c.dec) };
}
// Mondstand und beleuchteter Anteil (0 = Neumond, 1 = Vollmond).
export function mondStand(ms, breite = ORT.breite, laenge = ORT.laenge) {
	const d = tageSeit2000(ms), m = mondOrt(d), s = sonnenOrt(d), H = sternzeit(d, -RAD * laenge) - m.ra, phi = RAD * breite;
	const winkel = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra));
	const phase = Math.atan2(149598000 * Math.sin(winkel), m.weit - 149598000 * Math.cos(winkel));
	return { hoehe: hoeheAus(H, phi, m.dec), azimut: azimutAus(H, phi, m.dec), anteil: (1 + Math.cos(phase)) / 2 };
}
// Richtung im Spiel (x = Osten, y = oben, z = Süden) aus Höhe und Azimut.
function richtung(stand, ziel) {
	const c = Math.cos(stand.hoehe);
	return ziel.set(-c * Math.sin(stand.azimut), Math.sin(stand.hoehe), c * Math.cos(stand.azimut));
}

// ---------- Uhrzeit in Deutschland (Sommer-/Winterzeit macht der Browser über die Zeitzone Europe/Berlin) ----------
const BERLIN = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
export function berlinTeile(ms) {
	const t = {}; for (const p of BERLIN.formatToParts(new Date(ms))) t[p.type] = +p.value;
	return { jahr: t.year, monat: t.month, tag: t.day, stunde: t.hour % 24, minute: t.minute, sekunde: t.second };
}
// Um wie viele Millisekunden geht die deutsche Uhr der Weltzeit voraus? (Winter 1 h, Sommer 2 h)
function berlinVersatz(ms) {
	const t = berlinTeile(ms);
	return Date.UTC(t.jahr, t.monat - 1, t.tag, t.stunde, t.minute, t.sekunde) - Math.floor(ms / 1000) * 1000;
}
// Deutsche Uhrzeit an einem Tag → Zeitpunkt
export function berlinZuMs(jahr, monat, tag, stunde = 0, minute = 0) {
	const roh = Date.UTC(jahr, monat - 1, tag, stunde, minute);
	return roh - berlinVersatz(roh - berlinVersatz(roh));
}
// Sonnenauf- und -untergang des (deutschen) Tages, in dem ms liegt. Maßgeblich ist wie üblich die
// Sonnenmitte 0,833° unter dem Horizont (Lichtbrechung + halbe Sonnenscheibe).
export function sonnenZeiten(ms, breite = ORT.breite, laenge = ORT.laenge) {
	const t = berlinTeile(ms), start = berlinZuMs(t.jahr, t.monat, t.tag), GRENZE = -0.833 * RAD, aus = { auf: null, unter: null, mittagHoehe: -90 };
	let vor = sonnenStand(start, breite, laenge).hoehe;
	for (let m = 1; m <= 1440; m++) {
		const h = sonnenStand(start + m * 60000, breite, laenge).hoehe;
		if ((vor < GRENZE) !== (h < GRENZE)) aus[h > vor ? 'auf' : 'unter'] = start + (m - 1 + (GRENZE - vor) / (h - vor)) * 60000;
		aus.mittagHoehe = Math.max(aus.mittagHoehe, h / RAD); vor = h;
	}
	return aus;
}
const zwei = n => String(n).padStart(2, '0');
export function uhrText(ms, mitSekunden = false) {
	const t = berlinTeile(ms);
	return zwei(t.stunde) + ':' + zwei(t.minute) + (mitSekunden ? ':' + zwei(t.sekunde) : '');
}

// ---------- Farben und Verläufe ----------
const weich = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; // 0 bei a, 1 bei b
const F = hex => new THREE.Color(hex);
// Farbe aus Stützstellen [Sonnenhöhe in Grad, Farbe], dazwischen fließend
function verlauf(stufen, h, ziel) {
	if (h <= stufen[0][0]) return ziel.copy(stufen[0][1]);
	for (let i = 1; i < stufen.length; i++) if (h <= stufen[i][0]) return ziel.copy(stufen[i - 1][1]).lerp(stufen[i][1], (h - stufen[i - 1][0]) / (stufen[i][0] - stufen[i - 1][0]));
	return ziel.copy(stufen[stufen.length - 1][1]);
}
// Dämmerungs- und Nachthimmel (der Taghimmel wird schwarz, sobald die Sonne gut 2° unter dem Horizont steht):
// Farbe am Horizont, im Zenit und das Abend-/Morgenrot über der Stelle, wo die Sonne steht.
// Optik-Update 15.12.2026: Stützstellen bis +8° ergänzt. Kurz vor Sonnenuntergang wurde der Taghimmel am Horizont fast schwarz, danach die
// Kuppel wieder heller (Helligkeit sprang), und der Nebel (helles Rosa) passte nicht zum dunklen Horizont. Jetzt legt sich die Kuppel schon
// bei tiefer Sonne als Band über den Horizont (uRand), der Nebel nimmt durchgehend die Horizontfarbe, das Abendrot hält länger.
const HORIZONT = [[-10, F(0x16233f)], [-6, F(0x2f3d63)], [-3, F(0x707a9c)], [0, F(0x9c9aac)], [4, F(0xa39c9c)], [8, F(0xc5c5be)]];
const ZENIT = [[-10, F(0x060a18)], [-6, F(0x101c40)], [-3, F(0x284278)], [0, F(0x3f649e)]];
const GLUT = [[-11, F(0x000000)], [-7, F(0x2a1408)], [-3, F(0x9a4a1c)], [0, F(0xa04a18)], [4, F(0x8a4a20)], [8, F(0x000000)]];
const NEBEL = [...HORIZONT, [14, F(0xcbd9e5)], [30, F(0xdde8f1)]];
const SONNE = [[-1, F(0xff7a3a)], [2, F(0xff9a55)], [8, F(0xffd0a0)], [22, F(0xfff1dc)]];
const HIMMEL_OBEN = [[-10, F(0x6a8ad8)], [-3, F(0x8fa6dc)], [3, F(0xd6cfe0)], [10, F(0xdfe8f4)]];
const HIMMEL_UNTEN = [[-10, F(0x2a3044)], [0, F(0x57544c)], [8, F(0xb3a586)]]; // 15.12.2026: Rückstrahlung vom Boden am Tag etwas heller und wärmer (Schattenseiten nicht mehr blauschwarz)
const MONDLICHT = F(0x9db6ff), LATERNE = F(0xffb469);
const SONNE_TAG = 3.6, HIMMEL_TAG = 2.9;      // Tageswerte (Optik-Update 15.12.2026: mehr Himmelslicht, Schatten weicher; vorher 3.4 / 1.25 wie in welt_amt.js baueLicht)
const HIMMEL_NACHT = 0.85, MOND_GRUND = 0.45;  // Nacht: so hell, dass man Formen noch erkennt

// Weitere Lichtstellen für den gemeinsamen Lampen-Vorrat (Tankstellendach, Terrassen, Märkte …): {x, z, kopf, farbe, staerke, vorrang}; Module tragen sie einmal ein.
// Nie eigene PointLights an- und abmelden: jede Änderung der Lichterzahl übersetzt alle Oberflächen neu (Ruckler).
export const zusatzLichter = [];
export class Tageszeit {
	// scene, camera · param = URLSearchParams der Adresse · handy = Handy-Steuerung aktiv · stufe() = Name der Bildqualität
	constructor({ scene, camera, param, handy = false, stufe = () => 'hoch' }) {
		this.scene = scene; this.camera = camera; this.handy = handy; this.stufe = stufe;
		this.L = weltLicht();
		// Uhr: echte Zeit, oder Testschalter aus der Adresse
		this.fest = null; this.raffer = 1; this.echtAb = Date.now(); this.spielAb = this.echtAb;
		const zr = parseFloat(param?.get('zeitraffer')); if (Number.isFinite(zr) && zr >= 0) this.setzeRaffer(Math.min(zr, 100000));
		if (param?.get('zeit') || param?.get('datum')) this.setzeUhr(param.get('zeit'), param.get('datum'));
		this.test = this.fest !== null || this.raffer !== 1;

		this.sonneDa = true; this.dunkel = false; this.autoLicht = null; this.lampenZahl = -1;
		this.letzte = -1e9; this.letzteLampen = -1e9; this.letztesBild = performance.now();
		this.spiegelRichtung = new THREE.Vector3(0, -2, 0); this.spiegelZeit = -1e9; this.spiegelH = 99;
		this.sRicht = new THREE.Vector3(); this.mRicht = new THREE.Vector3(); this.farbe = new THREE.Color();
		this.stand = { sonne: 0, mond: 0, anteil: 0 };
		this.lampen = []; // echte Lichter an den nächsten Laternen: { licht, schluessel, ziel, k }
		this.baueNachthimmel();
		this.update(performance.now(), null, true);
	}

	// ---------- Uhr ----------
	jetzt() { return this.fest === null && this.raffer === 1 ? Date.now() : this.spielAb + (Date.now() - this.echtAb) * this.raffer; }
	// Feste Uhrzeit ('22:30', '7:15', '22') und/oder Datum ('21.06.2026' oder '2026-06-21'). Ohne Zeitraffer steht die Zeit.
	setzeUhr(zeit, datum) {
		const t = berlinTeile(this.jetzt());
		const z = /^(\d{1,2})(?:[:.](\d{1,2}))?$/.exec(String(zeit ?? '').trim()), d = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(datum ?? '').trim()), e = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(datum ?? '').trim());
		if (d) { t.jahr = +d[1]; t.monat = +d[2]; t.tag = +d[3]; } else if (e) { t.jahr = +e[3]; t.monat = +e[2]; t.tag = +e[1]; }
		if (z) { t.stunde = Math.min(23, +z[1]); t.minute = Math.min(59, +(z[2] || 0)); }
		if (!z && !d && !e) return;
		this.fest = berlinZuMs(t.jahr, t.monat, t.tag, t.stunde, t.minute);
		this.spielAb = this.fest; this.echtAb = Date.now();
		if (this.raffer === 1 && !this.rafferGewollt) this.raffer = 0; // feste Uhrzeit bleibt stehen
		this.test = true; this.letzte = -1e9;
	}
	// Zurück zur echten Uhr (Einstellung „Tageszeit: Echt“, 15.12.2026)
	setzeEcht() { this.fest = null; this.raffer = 1; this.rafferGewollt = false; this.test = false; this.letzte = -1e9; }
	setzeRaffer(faktor) {
		this.spielAb = this.jetzt(); this.echtAb = Date.now();
		this.raffer = faktor; this.rafferGewollt = true; if (this.fest === null) this.fest = this.spielAb;
		this.test = true; this.letzte = -1e9;
	}
	// Mehrspieler: Hat der Gastgeber einen Testschalter gesetzt, bekommen ihn die Mitspieler beim Beitritt mit.
	netzStand() { return this.test ? { z: Math.round(this.jetzt()), r: this.raffer } : null; }
	uebernimm(st) {
		if (!st || this.test || !Number.isFinite(st.z) || !Number.isFinite(st.r) || st.r < 0 || st.r > 100000) return;
		this.fest = this.spielAb = st.z; this.echtAb = Date.now(); this.raffer = st.r; this.rafferGewollt = true; this.test = true; this.letzte = -1e9;
	}
	uhr() { return uhrText(this.jetzt()) + ' Uhr' + (this.test ? ' (Test)' : ''); }
	zeiten() { const z = sonnenZeiten(this.jetzt()); return { auf: uhrText(z.auf, true), unter: uhrText(z.unter, true), mittagHoehe: z.mittagHoehe }; }

	// ---------- Nachthimmel: dunkelblaue Kuppel, Sterne, Mond (liegen über dem Taghimmel und blenden sich ein) ----------
	baueNachthimmel() {
		const aussen = { transparent: true, depthWrite: false, fog: false, opacity: 0 };
		// Kuppel: Verlauf vom Horizont zum Zenit, dazu das Abendrot in Richtung der Sonne
		this.kuppelWerte = { uHorizont: { value: new THREE.Color() }, uZenit: { value: new THREE.Color() }, uGlut: { value: new THREE.Color() }, uSonne: { value: new THREE.Vector3(1, 0, 0) }, uDeck: { value: 0 }, uRand: { value: 0 } };
		this.kuppel = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
			uniforms: this.kuppelWerte, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
			vertexShader: 'varying vec3 vRicht; void main() { vRicht = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
			fragmentShader: `uniform vec3 uHorizont; uniform vec3 uZenit; uniform vec3 uGlut; uniform vec3 uSonne; uniform float uDeck; uniform float uRand;
				varying vec3 vRicht;
				void main() {
					vec3 r = normalize(vRicht);
					float hoch = max(r.y, 0.0);
					vec3 c = mix(uHorizont, uZenit, pow(hoch, 0.55));
					float zurSonne = max(dot(normalize(vec2(r.x, r.z) + 1e-5), normalize(vec2(uSonne.x, uSonne.z) + 1e-5)), 0.0);
					c += uGlut * (pow(zurSonne, 3.0) * exp(-hoch * 7.0) * step(-0.02, r.y));
					gl_FragColor = vec4(c, max(uDeck, uRand * (1.0 - smoothstep(0.03, 0.3, hoch)) * (1.0 - 0.8 * zurSonne * zurSonne))); // uRand: nur das Band am Horizont (tiefe Sonne), darüber und zur Sonne hin bleibt der Taghimmel (Wolken, Abendrot)
					#include <tonemapping_fragment>
					#include <colorspace_fragment>
				}`,
		}));
		this.kuppel.scale.setScalar(9000); this.kuppel.renderOrder = -10;
		// Sterne: feste Zufallspunkte, die meisten schwach, wenige hell
		let saat = 20261204; const zufall = () => { saat = Math.imul(saat ^ (saat >>> 15), 2246822507) + 0x9e3779b9 | 0; return ((saat ^ (saat >>> 13)) >>> 0) / 4294967296; };
		const N = 900, orte = new Float32Array(N * 3), hell = new Float32Array(N * 3);
		for (let i = 0; i < N; i++) {
			const y = zufall() * 0.98 + 0.02, w = zufall() * Math.PI * 2, r = Math.sqrt(1 - y * y), b = 0.25 + Math.pow(zufall(), 3) * 0.75, ton = zufall();
			orte.set([Math.cos(w) * r, y, Math.sin(w) * r], i * 3);
			hell.set([b * (0.85 + ton * 0.15), b * 0.9, b * (1 - ton * 0.2)], i * 3);
		}
		const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(orte, 3)); sg.setAttribute('color', new THREE.BufferAttribute(hell, 3));
		this.sterne = new THREE.Points(sg, new THREE.PointsMaterial({ vertexColors: true, size: 1.7 * Math.min(2, devicePixelRatio || 1), sizeAttenuation: false, toneMapped: false, ...aussen }));
		this.sterne.scale.setScalar(8500); this.sterne.renderOrder = -9;
		// Mond: weiche helle Scheibe
		const lw = document.createElement('canvas'); lw.width = lw.height = 64;
		const x = lw.getContext('2d'), v = x.createRadialGradient(32, 32, 0, 32, 32, 32);
		v.addColorStop(0, 'rgba(255,252,240,1)'); v.addColorStop(0.42, 'rgba(250,246,232,1)'); v.addColorStop(0.5, 'rgba(200,210,255,0.22)'); v.addColorStop(1, 'rgba(160,180,255,0)');
		x.fillStyle = v; x.fillRect(0, 0, 64, 64);
		const bild = new THREE.CanvasTexture(lw); bild.colorSpace = THREE.SRGBColorSpace;
		this.mond = new THREE.Sprite(new THREE.SpriteMaterial({ map: bild, toneMapped: false, depthWrite: false, fog: false, transparent: true, opacity: 0 }));
		this.mond.scale.setScalar(330); this.mond.renderOrder = -8;
		for (const o of [this.kuppel, this.sterne, this.mond]) { o.visible = false; o.frustumCulled = false; this.scene.add(o); }
	}

	// ---------- einmal pro Bild ----------
	// ort = Standort des Spielers (für die echten Lichter an den nächsten Laternen)
	update(jetztBild, ort = null, sofort = false) {
		const dt = Math.min(0.1, Math.max(0, (jetztBild - this.letztesBild) / 1000)); this.letztesBild = jetztBild;
		// Das Licht ändert sich langsam: alle zwei Sekunden neu rechnen reicht; im Zeitraffer jedes Bild.
		if (sofort || this.raffer > 1 || jetztBild - this.letzte > 2000) { this.letzte = jetztBild; this.rechne(jetztBild); }
		const kam = this.camera.position;
		this.kuppel.position.copy(kam); this.sterne.position.copy(kam);
		if (this.mond.visible) this.mond.position.copy(kam).addScaledVector(this.mRicht, 8000);
		this.pflegeLampen(jetztBild, dt, ort);
	}

	rechne(jetztBild) {
		const L = this.L, ms = this.jetzt(), s = sonnenStand(ms), m = mondStand(ms);
		const h = s.hoehe / RAD, mh = m.hoehe / RAD; // Höhen in Grad
		this.stand.sonne = h; this.stand.mond = mh; this.stand.anteil = m.anteil;
		richtung(s, this.sRicht); richtung(m, this.mRicht);
		const hell = weich(-8, 0, h);                 // 0 = Nacht, 1 = Tag (fürs Umgebungslicht)
		const daemmer = weich(-7, -1, h) * (1 - weich(2, 10, h)); // Dämmerung: ohne Sonne trägt der helle Himmel das Licht
		const nacht = 1 - weich(-10, -4, h);          // 1 = tiefe Nacht (Sterne, Mond)
		const deck = 1 - weich(-2.3, 0.5, h);         // 1 = Dämmerungs-/Nachtkuppel verdeckt den Taghimmel ganz
		const mondKraft = weich(-2, 12, mh) * (0.2 + 0.8 * m.anteil);
		// Umschalten mit etwas Spiel, damit es an der Grenze nicht flackert. Sonne weg = Schatten aus, Laternen an.
		if (this.sonneDa ? h < -1 : h > -0.6) { this.sonneDa = !this.sonneDa; L.setzeSchatten(this.sonneDa); }
		this.dunkel = !this.sonneDa;

		// Sonne bzw. Mond: dasselbe Richtungslicht. Tags Sonne mit Schatten, nachts schwaches Mondlicht ohne Schatten.
		if (this.sonneDa) {
			// sehr flache Sonne: Lichtrichtung nicht unter 3° (sonst wird der Schattenwurf unbrauchbar)
			L.sonnenRichtung.copy(this.sRicht); if (h < 3) { L.sonnenRichtung.y = Math.sin(3 * RAD); L.sonnenRichtung.normalize(); }
			verlauf(SONNE, h, L.sonne.color);
			L.sonne.intensity = SONNE_TAG * Math.pow(weich(-1, 9, h), 0.8);
		} else {
			// Mond über dem Horizont: Licht aus seiner Richtung; sonst schwaches Himmelsleuchten von schräg oben
			if (mh > 8) L.sonnenRichtung.copy(this.mRicht); else L.sonnenRichtung.set(-0.35, 0.82, 0.45).normalize();
			L.sonne.color.copy(MONDLICHT);
			L.sonne.intensity = (MOND_GRUND + 0.4 * mondKraft) * weich(-1, -4, h);
		}
		// Umgebungslicht vom Himmel
		verlauf(HIMMEL_OBEN, h, L.himmelLicht.color); verlauf(HIMMEL_UNTEN, h, L.himmelLicht.groundColor);
		L.himmelLicht.intensity = THREE.MathUtils.lerp(HIMMEL_NACHT + 0.12 * mondKraft, HIMMEL_TAG, hell) + 1.3 * daemmer;
		// Belichtung wie bei einer Kamera: bei flacher Wintersonne weiter offen, bei hoher Sommersonne und nachts knapper (26.12.2026, vorher immer 0,62)
		if (L.renderer) L.renderer.toneMappingExposure = 0.62 + 0.2 * weich(-2, 6, h) * (1 - 0.8 * weich(22, 48, h));
		// Nebel in der Farbe des Horizonts
		if (L.nebel) verlauf(NEBEL, h, L.nebel.color);
		// Taghimmel folgt der echten Sonne (auch unter dem Horizont: Dämmerung); nachts liegt die Kuppel darüber
		L.himmelsSonne.copy(this.sRicht);
		// Optik-Update 15.12.2026: Unter etwa 1,5° Sonnenhöhe wird der Himmel-Shader sehr schnell fast schwarz, kurz danach war die Dämmerungskuppel
		// wieder hell. Für den Himmel bleibt die Sonne deshalb bei 1,5° stehen, bis die Kuppel sie überblendet (das Licht folgt weiter der echten Sonne).
		if (h < 1.5 && h > -6) { L.himmelsSonne.y = Math.sin(1.5 * RAD) * Math.hypot(L.himmelsSonne.x, L.himmelsSonne.z) / Math.cos(1.5 * RAD); L.himmelsSonne.normalize(); }
		// Optik-Update 15.12.2026: Bei hoher Sonne war der Himmel fast weiß (zu viel Streuung für die Belichtung). Je höher die Sonne,
		// desto weniger Streuung und Dunst: mittags kräftiges Blau, Wolken heben sich ab; bei flacher Sonne bleiben die alten Werte (Morgen-/Abendrot).
		{ const u = L.himmel.material.uniforms, k = weich(8, 34, h); u.rayleigh.value = 1.6 - 1.0 * k; u.turbidity.value = 4.5 - 2.0 * k; u.mieCoefficient.value = 0.004 - 0.001 * k; }
		L.himmel.visible = deck < 0.995;
		const K = this.kuppelWerte;
		const rand = 0.92 * (1 - weich(-2.3, 8, h)); // Horizontband der Kuppel schon bei tiefer Sonne (siehe HORIZONT)
		this.kuppel.visible = deck > 0.005 || rand > 0.005; K.uDeck.value = deck; K.uRand.value = rand; K.uSonne.value.copy(this.sRicht);
		verlauf(HORIZONT, h, K.uHorizont.value); verlauf(ZENIT, h, K.uZenit.value); verlauf(GLUT, h, K.uGlut.value);
		this.sterne.visible = nacht > 0.01; this.sterne.material.opacity = nacht * nacht * 0.95;
		const mondDa = mh > -1 && nacht > 0.05;
		this.mond.visible = mondDa; this.mond.material.opacity = nacht * (0.45 + 0.55 * m.anteil);
		// Spiegelbild des Himmels (Wasser, Scheiben) nur erneuern, wenn sich die Sonne merklich bewegt hat
		if (this.sRicht.angleTo(this.spiegelRichtung) > 2.5 * RAD && jetztBild - this.spiegelZeit > 1500 && (h > -14 || this.spiegelH > -14)) { // tief in der Nacht ändert sich nichts mehr
			this.spiegelH = h; this.spiegelRichtung.copy(this.sRicht); this.spiegelZeit = jetztBild; L.erneuereSpiegelbild();
		}

		// Laternen: Kopf glüht, Lichtkreis am Boden, Leuchtpunkt – weich an zwischen Sonnenhöhe -1° und -3°
		const an = this.dunkel ? weich(-1, -3, h) * 0.85 + 0.15 : 0;
		this.lampenAn = an;
		if (L.ortsschilder) L.ortsschilder.nacht(this.dunkel ? weich(-1, -4, h) : 0); // Ortstafeln: nachts schwach selbstleuchtend (welt_ortsschilder.js)
		if (L.laternenStoff) { L.laternenStoff.emissive.copy(LATERNE); L.laternenStoff.emissiveIntensity = 3.2 * an; }
		if (L.laternenFleck) { L.laternenFleck.visible = an > 0; L.laternenFleck.opacity = (this.lampenZahl > 0 ? 0.32 : 0.62) * an; } // ohne echte Lichter (Handy) trägt der Lichtkreis allein
		if (L.laternenSchein) { L.laternenSchein.visible = an > 0; L.laternenSchein.opacity = 0.9 * an; }
		// Fenster: abends viele, ab 21:30 Uhr werden es weniger, nachts nur noch einzelne, morgens wieder ein paar
		if (L.fensterLicht) {
			const t = berlinTeile(ms), uhr = t.stunde + t.minute / 60;
			const schwelle = uhr >= 12 ? 3 * weich(21.5, 24, uhr) : uhr < 5 ? 3 : 3 - 2 * weich(5, 6.5, uhr);
			L.fensterLicht.value.set(1.5 * weich(2, -4, h), schwelle + 0.5); // Klasse 0 leuchtet nie
		}
		// Fahrzeuglicht: bei Dämmerung von selbst an, morgens aus. Taste L schaltet dazwischen weiter von Hand.
		const autoLicht = this.autoLicht ? h < 1.2 : h < 0.4;
		if (autoLicht !== this.autoLicht) { this.autoLicht = autoLicht; setzeFahrzeugLicht(autoLicht); }
	}

	// Echte Lichter nur an den nächsten Laternen um den Spieler (PC: ultra 16, hoch 6, mittel 3; Handy und kleine Stufen: keine).
	pflegeLampen(jetztBild, dt, ort) {
		const stufe = this.stufe(), zahl = !this.dunkel || this.handy ? 0 : stufe === 'ultra' ? 16 : stufe === 'hoch' ? 6 : stufe === 'mittel' ? 3 : 0;
		if (zahl !== this.lampenZahl) { // Lichter an- oder abmelden (die Grafikkarte übersetzt die Oberflächen dann einmal neu)
			this.lampenZahl = zahl; this.letzte = -1e9; // Lichtkreise gleich an die neue Zahl anpassen
			while (this.lampen.length < zahl) { const licht = new THREE.PointLight(LATERNE, 0, 24, 2); licht.castShadow = false; this.scene.add(licht); this.lampen.push({ licht, schluessel: '', ziel: 0, k: 0 }); }
			this.lampen.forEach((l, i) => { l.licht.visible = i < zahl; if (i >= zahl) { l.schluessel = ''; l.k = 0; } });
		}
		if (!zahl || !ort) return;
		if (jetztBild - this.letzteLampen > 350) {
			this.letzteLampen = jetztBild;
			const weit = stufe === 'ultra' ? 95 : 48, dist = l => Math.hypot(l.x - ort.x, l.z - ort.z) * (l.vorrang || 1), zusatz = zusatzLichter.filter(l => dist(l) < weit);
			const nah = [...laternenImUmkreis(ort.x, ort.z, weit), ...zusatz].sort((a, b) => dist(a) - dist(b)).slice(0, zahl);
			const wunsch = new Map(nah.map(l => [l.x + ',' + l.z, l]));
			const aktiv = this.lampen.slice(0, zahl);
			for (const l of aktiv) { if (wunsch.has(l.schluessel)) { l.ziel = 1; wunsch.delete(l.schluessel); } else l.ziel = 0; }
			for (const [schluessel, o] of wunsch) { // neue Laterne: ein freies (ausgeblendetes) Licht dorthin setzen
				const frei = aktiv.find(l => l.ziel === 0 && l.k < 0.02); if (!frei) break;
				frei.schluessel = schluessel; frei.ziel = 1; frei.k = 0; frei.licht.position.set(o.x, o.kopf - 0.35, o.z); frei.licht.color.set(o.farbe ?? LATERNE); frei.staerke = o.staerke ?? 34;
			}
		}
		for (let i = 0; i < zahl; i++) { const l = this.lampen[i]; l.k += (l.ziel - l.k) * Math.min(1, dt * 4); l.licht.intensity = (l.staerke ?? 34) * l.k * this.lampenAn; }
	}
}
