// Die scharfe Spielwelt aus Amtsdaten, in Kacheln zu 250 m, die beim Laufen und Fahren nachgeladen werden:
// Häuser aus dem amtlichen 3D-Gebäudemodell (echte Lage, Höhe, Dachform, Dachfarbe aus dem Luftbild, Fachwerk laut
// Denkmalliste), Gelände aus dem amtlichen Höhenmodell (nah alle 2,5 m), Boden aus dem amtlichen Luftbild mit
// feiner Körnung darüber, Bäume und Büsche aus dem amtlichen Oberflächenmodell (echte Lage, Höhe, Kronenbreite),
// Straßen, Wege und Wasser aus OpenStreetMap. Fassaden, Fenster, Dachziegel und Beläge werden erzeugt.
// Daten baut werkzeug/baue_stadt.py. Koordinaten: x = Osten, y = Höhe, z = Süden. Ursprung = Kreuzung an der Ilse.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { entpackeGzip } from './entpacke.js'; // Rückfall ohne DecompressionStream (iOS < 16.4)
import { SAISON, GRUEN, natur, rauschTextur, leerMaske, leerRichtung, baueMaske, SHADER_KOPF, SHADER_KORN } from './boden_detail.js'; // Boden-Detail und Naturgrüns

// Startpunkt: Aral-Tankstelle, Lüttgenröder Straße 1 (OSM-Knoten 243883066, 51.96867 N, 10.69978 O), Spielkoordinaten x Osten, z Süden
export const START = { x: -898, z: -142 };
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ParkAutos } from './welt_parkautos.js';
import { Felder } from './welt_felder.js';
import { Bewuchs } from './welt_bewuchs.js'; // Nahbewuchs nur Stufe hoch (Block Bewuchs 07.12.2026)
import { Sonderbauten } from './welt_sonderbauten.js';
import { Details } from './welt_details.js';
import { SonderbautenOrte } from './welt_orte2.js'; // Schilder und Bauten in Dardesheim/Badersleben (eigene Datei daten/stadt/sonderbauten_orte.json)
import { Windpark } from './welt_windpark.js'; // Windpark Dardesheim: drehende Rotoren, rote Nachtlichter (14.12.2026)
import { Bruecken } from './welt_bruecken.js'; // Überführungen über Bodenstraßen (K 1334 über B 79 Dardesheim …), eigenes Deck (16.12.2026)
import { Autobahn } from './welt_autobahn.js'; // Autobahn A36 mit Rampen, Brücken, Leitplanken, Wegweisern (G4, 15.12.2026)
import { Ortsschilder } from './welt_ortsschilder.js'; // Ortsschilder an allen Ortseingängen/-ausgängen im ganzen Gebiet (G3, 15.12.2026)
import { sperrt, imRechteck } from './talwiese/sperre.js'; // Talwiese/Fallstein: dort fallen Bäume/Büsche der Welt weg
import { ergaenzeBuesche, DICHTE } from './welt_unterholz.js'; // mehr Dichte: zusätzliche Büsche (Unterholz, Wiesen, Feldraine) beim Kachelbau
import { entzerreHaeuser } from './welt_entzerren.js'; // Z-Fighting: überlappende Wand-/Dachflächen um 2 cm trennen (Auftrag 11)
import { baueHausTexturen, richteWandSchmutz, setzeHausMaterial } from './gebaeude_material.js'; // Putz, Fachwerk, Dachziegel, Fenster (Gebäude-Oberflächen)
import { fensterTeile, tuerTeile, band, dachTeile, schornstein, fallrohr } from './gebaeude_detail.js';  // Feinteile der Häuser als Geometrie (nur Stufe mittel/hoch)
import { B as BEL } from './fahrzeuge/untergrund.js';

// ---------- kleine Helfer ----------
// Zufall, der für dasselbe Haus immer gleich ausfällt (damit alle Mitspieler dieselbe Stadt sehen).
function zufall(text) {
	let h = 1779033703;
	for (let i = 0; i < text.length; i++) { h = Math.imul(h ^ text.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
	return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
// Fester Zufallswert 0…1 für eine Stelle (zwei ganze Zahlen) und eine Nummer.
function streu(a, b, n = 0) {
	let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(n + 1, 2147483647);
	h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
	return (h >>> 0) / 4294967296;
}

// Sammelt viele Flächen zu einem einzigen Gitter (schnell zu zeichnen).
const Z11 = !/[?&]z11=aus/.test(location.search); // Testschalter ?z11=aus: Z-Fighting-Fixes von Auftrag 11 (Sockel/Bänder nur über der Wand) aus, zum Vergleichen
const ZDEBUG = /[?&]zdebug=1/.test(location.search), ZK = { s: '' }; // ?zdebug=1: jedes Dreieck der Häuser merkt sich Haus/Wand/Teil (werkzeug/pruefe_koplanar.js zscan2 zeigt es an)
class Sammler {
	constructor() { this.pos = []; this.norm = []; this.uv = []; this.farbe = []; this.hoehe = []; this.idx = []; this.n = 0; this.tc = ZDEBUG ? [] : null; }
	// hh = Höhe der Ecke über dem Wandfuß in Metern (für Spritzwasser/Abdunklung unten an Wänden, gebaeude_material.js); 99 = keine
	ecke(x, y, z, nx, ny, nz, u, v, f, hh = 99) {
		this.pos.push(x, y, z); this.norm.push(nx, ny, nz); this.uv.push(u, v); this.farbe.push(f.r, f.g, f.b); this.hoehe.push(hh);
		return this.n++;
	}
	dreieck(a, b, c) { this.idx.push(a, b, c); if (this.tc) this.tc.push(ZK.s); }
	viereck(a, b, c, d) { this.idx.push(a, b, c, a, c, d); if (this.tc) this.tc.push(ZK.s, ZK.s); }
	gitter(material, schatten = true, wirft = false) {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
		g.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.farbe, 3));
		g.setAttribute('aH', new THREE.Float32BufferAttribute(this.hoehe, 1));
		g.setIndex(this.idx);
		const m = new THREE.Mesh(g, material); m.receiveShadow = schatten; m.castShadow = wirft;
		if (this.tc) m.userData.tc = this.tc;
		m.visible = this.idx.length > 0; // leere Gitter kosten sonst unnötig Zeichenaufrufe
		return m;
	}
}

// Malt ein Muster auf eine kleine Leinwand und macht daraus eine kachelbare Oberfläche.
function maleMuster(breite, hoehe, male, renderer, farbig = true) {
	const c = document.createElement('canvas'); c.width = breite; c.height = hoehe;
	male(c.getContext('2d'), breite, hoehe);
	const t = new THREE.CanvasTexture(c);
	t.wrapS = t.wrapT = THREE.RepeatWrapping; if (farbig) t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = renderer.capabilities.getMaxAnisotropy();
	t.userData.geteilt = true;
	return t;
}
function koerne(x, w, h, staerke, r = zufall('korn')) {
	const bild = x.getImageData(0, 0, w, h), d = bild.data;
	for (let i = 0; i < d.length; i += 4) { const k = (r() - 0.5) * staerke; d[i] += k; d[i + 1] += k; d[i + 2] += k; }
	x.putImageData(bild, 0, 0);
}

const F = hex => new THREE.Color(hex);
// Regional typische, gedeckte Farben je Haustyp (Harzvorland): Putz in gebrochenem Weiß, Ocker, Hellgrau, Rosé;
// Fachwerk mit hellen Gefachen; Klinker rot bis braun, selten gelb; Scheunen in Holz, Hallen in Blech.
const PUTZ = [0xeeeae0, 0xe6dfcf, 0xe3d3a4, 0xd9c08a, 0xd5d2ca, 0xc9c5bb, 0xe2c6b8, 0xd8b7a6, 0xcfd3c6, 0xddd0b4, 0xf1eee6, 0xdfd6c2].map(F);
const GEFACH = [0xf1ece0, 0xeee3c6, 0xe6d6a8, 0xf3efe6, 0xe9d9c9, 0xe3dccb].map(F);
const KLINKER = [0xb8694f, 0xa95d47, 0xb07256, 0xbd785a, 0x9a5d4c, 0xcdaa78].map(F);
const HOLZ = [0x7a5a3c, 0x6b5138, 0x574636, 0x86694a].map(F);
const BLECH = [0xb9bdc0, 0xd6d6d0, 0x8e9aa3, 0xa9b39f, 0xc7c2b4].map(F);
const NEBEN = [0xd5d2ca, 0xc9c5bb, 0xbdb8ab, 0xdcd8cc].map(F);
const STEIN = [0xb9b09c, 0xa9a290, 0xc4baa4].map(F);
const BRUCH = [0xffffff, 0xf7f1e3, 0xefe8d6].map(F);   // Tönung des Bruchstein-Bilds (das Bild trägt die Steinfarben)
const DACH = [0xa8452f, 0xb5523a, 0x9a3c2a, 0xbb5a3c, 0x7a4a38, 0x5a5350, 0x444446, 0xa64a33].map(F);
const WEISS = F(0xffffff);
const SCHOTTER_TON = F(0xcdc2a8), SAUM_ERDE = F(0x7d6c50), SAUM_SCHOTTER = F(0x8c836c); // Wege außerorts (14.12.: erdiger, Saum fürs Verschmelzen)
const OBEN = new THREE.Vector3(0, 1, 0);

const nr = (i, j) => (i + 512) * 1024 + (j + 512); // Kachel-Nummer aus Spalte und Zeile
// JSON aus einer .gz-Antwort (GitHub Pages speichert die Kacheln gepackt: 80 % weniger Platz). Sendet der Server schon entpackt (Content-Encoding), steht kein gz-Kopf (1f 8b) davor.
async function jsonAusGz(antwort) {
	const b = new Uint8Array(await antwort.arrayBuffer());
	if (b[0] === 0x1f && b[1] === 0x8b) {
		if (typeof DecompressionStream === 'function') return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
		return JSON.parse(new TextDecoder().decode(entpackeGzip(b))); // alter Browser (iOS < 16.4): eigener Entpacker src/entpacke.js
	}
	return JSON.parse(new TextDecoder().decode(b));
}
const RAND_M = 300; // so weit (m) darf man über den Rand der letzten Kachel hinaus (Spielfeldgrenze, imFeld())
const FAHR = ['secondary', 'tertiary', 'primary', 'residential', 'living_street', 'unclassified'];
const LATERNE_HOCH = 3.9; // Höhe des Leuchtenkopfs über dem Boden (Altstadtlaterne real ca. 4–4,5 m gesamt, Kopf + 0,5 m)
// Untergrund-Raster je Kachel (Fahrphysik): ein Knoten alle 1,25 m, je Knoten Belag-Code und Höhe der sichtbaren Fahrfläche über dem Gelände
const FG = 1.25, FGN = 201, SICHT = 0.08;   // SICHT: das Geländegitter wird 8 cm unter den Höhenwerten gezeichnet
const PLATTENWEG = { breit: 3.9, spur: 1.1, luecke: 0.7 }; // Plattenweg quer: Rand 0,5 · Spur 1,1 · Gras 0,7 · Spur 1,1 · Rand 0,5 m

// Was je Qualitätsstufe dazukommt: baumNah = Umkreis mit echten Baummodellen (dahinter flache Baumbilder),
// baumZahl = höchstens so viele Modelle, buschNah = Umkreis der fein gebauten Büsche (dahinter einfache Form), buschZahl = höchstens so viele, gras = Umkreis der Grasbüschel, grasZahl, fein = so nah wird das Gelände
// alle 2,5 m gezeichnet (dahinter 5 m, ab 320 m 10 m), korn = bis dahin liegt die feine Körnung über dem Luftbild.
// Geparkte Autos (welt_parkautos.js): autoNah = Umkreis mit schönen Modellen, autoZahl = höchstens so viele davon,
// autoWeit = bis dahin sind die einfachen Autos einer Kachel zu sehen.
// Häuser (gebaeude_*.js): haus = Ausbau beim Bauen der Kachel (0 nur Texturen · 1 + Fensterbänke, Rinnen, Firste, Schornsteine, Biber- und Kiesdächer, Normalenbilder · 2 + Fensterrahmen mit Tiefe, Läden, Türgewände, Fallrohre, Attika),
// hausNah = nur so nah an der Kachel werden Fensterbänke/-rahmen, Läden, Türgewände gezeichnet, hausWeit = Rinnen, Firste, Schornsteine, Sockelkanten.
// Neu am 08.12.2026 (Ole: „ich will gar nichts mehr laden sehen“): fein2 = bis dahin Gelände alle 5 m (dahinter 10 m), zaun = Umkreis der Zaun-Gitter (welt_zaeune.js),
// unter = Dosis der zusätzlichen Büsche beim Kachelbau (welt_unterholz.js: Unterholz, Wiesen-Sträucher, Feldraine; 0 = keine), bewF = Faktor auf Reichweite des Nahbewuchses (welt_bewuchs.js, nur hoch/ultra), vorSek = so viele Sekunden voraus werden Kacheln in Fahrtrichtung versorgt,
// laden = gleichzeitige Kachel-Abrufe, bau = Zeitbudget je Bild für den Kachelbau in ms (normal / bei langer Schlange).
// Stufe „ultra“ (nur im Menü, nur starker PC): etwa doppelte Nah-Radien. Alt → neu der übrigen Stufen: siehe LIESMICH „Radien je Stufe“.
const FEINHEIT = {
	minimal: { baumNah: 0, baumZahl: 0, gras: 0, grasZahl: 0, fein: -1, fein2: 320, korn: 0, detail: 0, busch: 180, buschNah: 14, buschZahl: 60, autoNah: 0, autoZahl: 0, autoWeit: 130, haus: 0, hausNah: 0, hausWeit: 0, zaun: 110, unter: 0, bewF: 1, vorSek: 3, laden: 4, bau: [4, 10] },
	niedrig: { baumNah: 0, baumZahl: 0, gras: 0, grasZahl: 0, fein: -1, fein2: 320, korn: 30, detail: 0, busch: 240, buschNah: 24, buschZahl: 120, autoNah: 0, autoZahl: 0, autoWeit: 230, haus: 0, hausNah: 0, hausWeit: 0, zaun: 150, unter: 0.12, bewF: 1, vorSek: 3, laden: 4, bau: [4, 10] },
	mittel: { baumNah: 75, baumZahl: 150, gras: 22, grasZahl: 1500, fein: 55, fein2: 340, korn: 55, detail: 40, busch: 320, buschNah: 38, buschZahl: 300, autoNah: 60, autoZahl: 48, autoWeit: 360, haus: 1, hausNah: 85, hausWeit: 180, zaun: 220, unter: 0.5, bewF: 1, vorSek: 3, laden: 6, bau: [4, 10] },
	hoch: { baumNah: 160, baumZahl: 420, gras: 42, grasZahl: 4800, fein: 160, fein2: 420, korn: 90, detail: 90, busch: 450, buschNah: 65, buschZahl: 700, autoNah: 150, autoZahl: 170, autoWeit: 800, haus: 2, hausNah: 130, hausWeit: 260, zaun: 450, unter: 1, bewF: 1.3, vorSek: 4, laden: 6, bau: [5, 12] },
	ultra: { baumNah: 260, baumZahl: 900, gras: 70, grasZahl: 9000, fein: 260, fein2: 700, korn: 110, detail: 120, busch: 700, buschNah: 100, buschZahl: 1400, autoNah: 220, autoZahl: 300, autoWeit: 1200, haus: 2, hausNah: 200, hausWeit: 420, zaun: 900, unter: 1.7, bewF: 2, vorSek: 6, laden: 10, bau: [6, 14] },
};

// Kann der Browser Bilder abseits des Hauptablaufs entpacken und dabei gleich wenden (createImageBitmap mit
// imageOrientation „flipY“)? Wird einmal an einem 1 × 2 Bildpunkte großen Muster geprüft – sonst lägen die Bodenbilder kopfüber.
function pruefeBitmap() {
	if (typeof createImageBitmap !== 'function') return Promise.resolve(false);
	try {
		const c = document.createElement('canvas'); c.width = 1; c.height = 2;
		const x = c.getContext('2d'); x.fillStyle = '#ff0000'; x.fillRect(0, 0, 1, 1); x.fillStyle = '#0000ff'; x.fillRect(0, 1, 1, 1);
		return createImageBitmap(c, { imageOrientation: 'flipY' }).then(b => {
			const e = document.createElement('canvas'); e.width = 1; e.height = 2;
			const y = e.getContext('2d'); y.drawImage(b, 0, 0); b.close?.();
			const oben = y.getImageData(0, 0, 1, 1).data;
			return oben[2] > 200 && oben[0] < 50; // oben liegt jetzt das Blau von unten
		}).catch(() => false);
	} catch (e) { return Promise.resolve(false); }
}
// Bodenbild freigeben (Oberfläche und – bei entpackten Bildern – den Bildspeicher)
function entsorgeBild(bild) { if (!bild) return; bild.dispose(); bild.image?.close?.(); }

let aktuelleWelt = null;
// Für eine spätere Tageszeit-Steuerung: die Lichtquellen und alles, was am Himmel hängt.
// sonne (DirectionalLight), himmelLicht (HemisphereLight), himmel (Sky-Gitter), nebel (scene.fog),
// sonnenRichtung (Vector3, zeigt zur Sonne), setzeSonne(richtung) stellt Sonne, Himmel und Spiegelbild um,
// fensterStoff / wasserStoff / laternenStoff = die Materialien (z. B. für leuchtende Fenster bei Nacht).
export function weltLicht() {
	const w = aktuelleWelt;
	if (!w) return null;
	return {
		sonne: w.sonne, himmelLicht: w.himmelLicht, himmel: w.himmel, nebel: w.scene.fog, sonnenRichtung: w.sonnenRichtung,
		renderer: w.renderer, setzeSonne: r => w.setzeSonne(r), erneuereSpiegelbild: () => w.baueUmgebung(),
		fensterStoff: w.S?.oeff, wasserStoff: w.S?.wasser, laternenStoff: w.S?.laterne, laternenHoehe: LATERNE_HOCH,
		// Für die Nacht (tageszeit.js): fensterLicht.value = (Stärke, Schwelle: Fenster-Klassen darüber leuchten),
		// laternenFleck = Lichtkreis am Boden, laternenSchein = Leuchtpunkt am Kopf (beide tags unsichtbar),
		// setzeSchatten(false) schaltet den Schattenwurf der Sonne ab (nachts), himmelsSonne = Sonnenstand des Himmels.
		fensterLicht: w.S?.oeff.userData.licht, laternenFleck: w.S?.lichtFleck, laternenSchein: w.S?.lichtSchein,
		setzeSchatten: an => w.setzeSchatten(an), himmelsSonne: w.himmel?.material.uniforms.sunPosition.value,
		get ortsschilder() { return w.ortsschilder; }, // nachts schwach selbstleuchtende Ortstafeln (welt_ortsschilder.js, tageszeit.js ruft nacht(k))
	};
}
// Laternen im Umkreis r um (x, z): [{ x, y, z, kopf }] – y = Boden am Mast, kopf = Höhe des Leuchtenkopfs.
export function laternenImUmkreis(x, z, r) {
	const w = aktuelleWelt, aus = [];
	if (!w || !w.index) return aus;
	const K = w.K;
	for (let i = Math.floor((x - r) / K); i <= Math.floor((x + r) / K); i++) for (let j = Math.floor((z - r) / K); j <= Math.floor((z + r) / K); j++) {
		const t = w.kacheln.get(nr(i, j));
		if (!t || !t.laternen) continue;
		for (const l of t.laternen) if (Math.hypot(l[0] - x, l[2] - z) <= r) aus.push({ x: l[0], y: l[1], z: l[2], kopf: l[1] + LATERNE_HOCH });
	}
	return aus;
}

// Sitzplätze im Umkreis r um (x, z) für die Hinsetz-Funktion: [{ x, y, z, richtung, art }], nächster zuerst.
// (x, y, z) = Mitte der Sitzfläche (y = Oberkante Sitz), richtung = Blickrichtung der sitzenden Person in Radiant wie bei
// der Figur (rotation.y; 0 = +z/Süden, π/2 = +x/Osten), art = 'bank' | 'picknick' | 'haltestelle'. Dazu abstand (Meter)
// und geschaetzt (true = Lage nicht aus OSM, nur aus der Angabe an der Haltestelle). Eine Bank hat 3 Plätze (ohne Lehne 2),
// ein Picknicktisch 4, ein Wartehäuschen 3. Der Sitzpunkt liegt in der Sperrfläche der Bank (blockiert() meldet dort die Bank).
export function sitzplaetzeImUmkreis(x, z, r) {
	const w = aktuelleWelt, aus = [];
	if (!w || !w.index) return aus;
	const K = w.K;
	for (let i = Math.floor((x - r) / K); i <= Math.floor((x + r) / K); i++) for (let j = Math.floor((z - r) / K); j <= Math.floor((z + r) / K); j++) {
		const t = w.kacheln.get(nr(i, j));
		if (!t || !t.sitze) continue;
		for (const s of t.sitze) { const d = Math.hypot(s.x - x, s.z - z); if (d <= r) aus.push({ ...s, abstand: d }); }
	}
	return aus.sort((a, b) => a.abstand - b.abstand);
}

// Sitzgelegenheiten (Daten: "sitze" je Kachel aus OSM, siehe werkzeug/baue_stadt.py). Je Art: Sitzpunkte [quer, längs, gedreht]
// im eigenen Maß (Blick = +z), Sperrflächen [x0, z0, x1, z1, Höhe] für blockiert().
const SITZ_HOCH = 0.46;
const SITZ_ART = [
	{ name: 'bank', art: 'bank', sitze: [[-0.56, 0, 0], [0, 0, 0], [0.56, 0, 0]], sperre: [[-0.92, -0.3, 0.92, 0.24, 1.0]] },
	{ name: 'bankOhne', art: 'bank', sitze: [[-0.42, 0, 0], [0.42, 0, 0]], sperre: [[-0.82, -0.22, 0.82, 0.22, 0.6]] },
	{ name: 'tisch', art: 'picknick', sitze: [[-0.45, -0.66, 0], [0.45, -0.66, 0], [-0.45, 0.66, 1], [0.45, 0.66, 1]], sperre: [[-0.92, -0.8, 0.92, 0.8, 0.9]] },
	{ name: 'haus', art: 'haltestelle', sitze: [[-0.8, -0.38, 0], [0, -0.38, 0], [0.8, -0.38, 0]], sperre: [[-1.75, -0.78, 1.75, -0.66, 2.5], [-1.75, -0.78, -1.63, 0.6, 2.5], [1.63, -0.78, 1.75, 0.6, 2.5], [-1.25, -0.6, 1.25, -0.18, 0.7]] },
	{ name: 'schild', art: null, sitze: [], sperre: [] },
];

export class Welt {
	constructor(scene, camera, renderer, { sonne, himmelLicht } = {}) {
		this.scene = scene; this.camera = camera; this.renderer = renderer; this.sonne = sonne; this.himmelLicht = himmelLicht;
		this.geladen = false; this.echteSchatten = true; this.radius = 430;
		this.h0 = 0; this.K = 250; this.zellen = new Map();
		this.kacheln = new Map();      // Kachel-Nummer → { i, j, zustand, gruppe, h, staemme, wege, zellen, … }
		this.bauSchlange = [];         // geladene Kacheln, die noch gebaut werden müssen (in Schritten, mit Zeitbudget je Bild)
		this.bau = null;               // die Kachel, die gerade gebaut wird: { t, schritt }
		this.wunsch = [];              // fehlende Kacheln, dringendste zuerst (aus pflege(), abgearbeitet von pumpe())
		this.tempo = { x: 0, z: 0, px: 0, pz: 0, zeit: 0 };   // geglättete Geschwindigkeit der Kamera in m/s (fürs Vorausladen)
		this.vor = { x: 0, z: 0, dx: 0, dz: 0 };             // Strecke Kamera → Ort in wenigen Sekunden (Vorhalt)
		this.halte = null;             // Kachel [i, j], deren 3 × 3 Umgebung bis zum Verteilen der Autos geladen bleibt (Start an der Aral)
		this.unterwegs = 0; this.weit = 650; this.fein = true; this.letztePflege = 0;
		this.ziel = scene; this.akt = null;
		this._ziel = new THREE.Vector3();
		this.Q = FEINHEIT.hoch;
		// Werte, die mehrere Materialien gemeinsam lesen (Kamera-Ort, Umkreis der Baummodelle, Reichweite der Körnung)
		this.U = { kam: { value: new THREE.Vector3() }, nah: { value: 0 }, baumBand: { value: 1 }, buschNah: { value: 0 }, buschFern: { value: 450 }, korn: { value: 75 }, detail: { value: null }, det: { value: 70 }, winter: { value: 1 - GRUEN }, rausch: { value: null }, leer: { value: null }, leerR: { value: null } };
		this.poolOrt = new THREE.Vector3(1e9, 0, 1e9); this.grasOrt = new THREE.Vector3(1e9, 0, 1e9); this.poolAlt = true;
		aktuelleWelt = this;
	}

	async lade() {
		const antwort = await fetch('daten/stadt/index.json');
		if (!antwort.ok) throw new Error('Weltdaten fehlen (daten/stadt/index.json).');
		const d = await antwort.json();
		this.index = d; this.K = d.kachel; this.h0 = d.h0; this.quellenText = d.quellen;
		this.nH = Math.round(d.kachel / d.schritt) + 1;
		// Welche Kacheln es gibt, steht als Liste im Index (Stadt, Ortsteile und die Straßen dazwischen – kein Quadrat mehr).
		// Ältere Daten ohne Liste: Quadrat ±halb um die Mitte.
		if (!d.kacheln) { d.kacheln = []; const n = d.halb / d.kachel; for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) d.kacheln.push([i, j]); }
		this.gibt = new Set(d.kacheln.map(k => nr(k[0], k[1])));
		const g = d.grob; // grobes Höhenraster über das ganze Gebiet: Ecke (x0, z0), nx × nz Werte
		if (g.nx === undefined) { g.nx = g.nz = g.n; g.x0 = g.z0 = -d.halb; }
		// Spielfeldgrenze (main.js: Kreis um die Stadtmitte): reicht bis hinter die fernste Kachel
		this.radius = Math.max(...d.kacheln.map(k => Math.hypot(Math.max(Math.abs(k[0]), Math.abs(k[0] + 1)), Math.max(Math.abs(k[1]), Math.abs(k[1] + 1))))) * d.kachel + 150;
		// Seit 14.12.2026 (Dardesheim/Badersleben) ist das Gebiet kein Kreis mehr: erlaubt ist, was höchstens RAND_M neben einer Kachel liegt (imFeld/grenzPunkt, main.js halteImFeld)
		this.gz = !!d.gz; this.bildEndung = d.bildEndung || 'jpg'; // gepackte Kachel-Daten (.json.gz) und Bodenbild-Format: nur wenn der Index es sagt (werkzeug/packe_fuer_pages.py)
		this.altstadt = d.altstadt || [0, -240];
		this.baueLicht();
		this.baueStoffe();
		this.parkautos = new ParkAutos(this); // geparkte Autos aus dem Luftbild
		this.bewuchs = new Bewuchs(this); // Block Bewuchs 07.12.2026: nur Stufe hoch, welt_bewuchs.js
		this.felder = new Felder(this); // Bewuchs der Felder (Getreide, Raps, Wiese) in 3D: welt_felder.js
		this.sonder = new Sonderbauten(this); await this.sonder.lade(); // markante Bauten nach Vorbild (Aral, EDEKA, Baumarkt): welt_sonderbauten.js
		this.details = new Details(this); await this.details.lade(); // Fermenter, Schuppen, Solarreihen, Masten, Windräder, Tore: welt_details.js
		this.sonder2 = new SonderbautenOrte(this); await this.sonder2.lade(); // Ortsschilder, Fassadenschilder, Kirchen der neuen Orte: welt_orte2.js
		this.windpark = new Windpark(this); await this.windpark.lade(); // alle Windräder der neuen Orte an echten Standorten, drehend: welt_windpark.js
		// Autobahn A36 (welt_autobahn.js): eigene Datei, eigenes Deck mit Höhe; boden() und blockiert() fragen sie zuerst (Brücken und Überführungen: zwei Ebenen über y)
		this.autobahn = new Autobahn(this); await this.autobahn.lade();
		this.ortsschilder = new Ortsschilder(this); await this.ortsschilder.lade(); // gelbe Ortstafeln, Vorder-/Rückseite, ein Gitter je Kachel (welt_ortsschilder.js)
		if (this.autobahn.bereit) {
			const boden0 = this.boden.bind(this), block0 = this.blockiert.bind(this), A = this.autobahn;
			this.boden = (x, z, y, weit) => A.boden(x, z, y) || boden0(x, z, y, weit);
			this.blockiert = (x, z, r = 0.35, y) => A.blockiert(x, z, r, y) || block0(x, z, r);
		}
		this.bruecken = new Bruecken(this); await this.bruecken.lade(); // Überführungen: welt_bruecken.js, wie die Autobahn zuerst gefragt
		if (this.bruecken.bereit) {
			const boden1 = this.boden.bind(this), block1 = this.blockiert.bind(this), Br = this.bruecken;
			this.boden = (x, z, y, weit) => Br.boden(x, z, y) || boden1(x, z, y, weit);
			this.blockiert = (x, z, r = 0.35, y) => Br.blockiert(x, z, r, y) || block1(x, z, r, y);
		}
		await this.ladeBaeume();
		// weite Fläche außen herum, damit der Rand nicht ins Leere fällt
		const aussen = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000), new THREE.MeshStandardMaterial({ color: 0x747a55, roughness: 1 }));
		aussen.rotation.x = -Math.PI / 2; aussen.position.y = d.grob.h.reduce((a, b) => Math.min(a, b), Infinity) / 100 - 3; aussen.receiveShadow = true; this.scene.add(aussen); this.aussen = aussen; // unter Tage (Talwiese-Halle) blendet unterwelt.js sie aus
		this.baueFernland();
		// die Kacheln rund um die Mitte müssen stehen, bevor es losgeht
		const S = START; this.start = START;
		// Die neun Kacheln um den Start bleiben geladen, bis das Spiel die Autos verteilt hat (stellplaetze()). Sonst baut
		// pflege() sie auf den Stufen minimal/niedrig wieder ab, solange die Ladekamera über der Stadtmitte steht – die
		// festen Autos landeten dann 150–250 m östlich der Aral, wo noch Kacheln standen.
		this.halte = [Math.floor(S.x / this.K), Math.floor(S.z / this.K)]; this.halteBis = performance.now() + 180000;
		this.pflege(S.x, S.z, true);
		await new Promise(fertig => { const warte = () => { this.pflege(S.x, S.z, true); this.baueNaechste(); if (this.bereit(S.x, S.z)) fertig(); else setTimeout(warte, 30); }; warte(); });
		this.geladen = true;
	}

	// ---------- Schnittstelle zum Spiel ----------
	update() {
		if (!this.sonne || !this.index) return;
		const kam = this.camera.position;
		// Kacheln rund um die Kamera nachladen (in Fahrtrichtung voraus), weit entfernte wieder abbauen
		this.merkeTempo(kam);
		this.pflege(kam.x, kam.z);
		this.baueNaechste();
		this.U.kam.value.copy(kam);
		// Baummodelle und Grasbüschel wandern mit der Kamera mit
		if (this.poolAlt || Math.hypot(kam.x - this.poolOrt.x, kam.z - this.poolOrt.z) > 5) { this.fuelleBuschPool(); this.fuelleBaumPool(); }
		this.parkautos?.update(kam);
		this.sonder?.update();
		this.sonder2?.update();
		this.autobahn?.update();
		this.details?.update(kam);
		this.windpark?.update(kam);
		this.felder?.update(kam);
		this.bewuchs?.update(kam); // Block Bewuchs 07.12.2026
		this.camera.getWorldDirection(this._ziel); this._ziel.y = 0;
		if (this._ziel.lengthSq() > 1e-6) this._ziel.normalize();
		const gx = kam.x + this._ziel.x * this.Q.gras * 0.55, gz = kam.z + this._ziel.z * this.Q.gras * 0.55;
		if (this.grasAlt || Math.hypot(gx - this.grasOrt.x, gz - this.grasOrt.z) > Math.max(2.5, this.Q.gras * 0.08)) this.fuelleGras(gx, gz);
		// Wasser fließt (das Wellenmuster wandert langsam)
		const jetzt = performance.now() / 1000;
		if (this.S) this.S.wellen.offset.set(jetzt * 0.013, -jetzt * 0.05);
		// Der Schattenbereich wandert mit der Kamera mit.
		this.camera.getWorldDirection(this._ziel).multiplyScalar(40).add(kam);
		const s = 1.0; // auf ganze Meter runden, damit die Schatten nicht flimmern
		this._ziel.set(Math.round(this._ziel.x / s) * s, 0, Math.round(this._ziel.z / s) * s);
		this._ziel.y = this.boden(this._ziel.x, this._ziel.z).y;
		this.sonne.target.position.copy(this._ziel);
		this.sonne.position.copy(this._ziel).addScaledVector(this.sonnenRichtung, 320);
		this.sonne.target.updateMatrixWorld();
	}
	// Bildqualität umstellen (Stufen stehen in main.js): Schatten, Sichtweite (= wie weit Kacheln geladen werden), Bodenbild-Schärfe.
	qualitaet(q) {
		this.letzteStufe = q;
		const s = this.sonne;
		if (s) {
			s.castShadow = q.schatten > 0 && !this.ohneSchatten; // nachts wirft das Mondlicht keine Schatten (Leistung)
			if (q.schatten > 0) {
				if (s.shadow.mapSize.x !== q.schatten) { s.shadow.mapSize.set(q.schatten, q.schatten); s.shadow.map?.dispose(); s.shadow.map = null; }
				const k = s.shadow.camera; k.left = -q.feld; k.right = q.feld; k.top = q.feld; k.bottom = -q.feld; k.updateProjectionMatrix();
			}
		}
		this.weit = q.weit; this.fein = q.schatten >= 2048;
		this.Q = FEINHEIT[q.name] || (q.schatten >= 4096 ? FEINHEIT.hoch : q.schatten >= 2048 ? FEINHEIT.mittel : q.schatten > 0 ? FEINHEIT.niedrig : FEINHEIT.minimal);
		if (this.baumFaktor && this.baumFaktor !== 1) this.Q = { ...this.Q, baumNah: Math.round(this.Q.baumNah * this.baumFaktor), baumZahl: Math.round(Math.min(320, this.Q.baumZahl * this.baumFaktor)) };
		this.U.buschFern.value = this.Q.busch; this.U.korn.value = this.Q.korn; this.U.det.value = this.Q.detail || 0; // Boden: Detail je Material (boden_detail.js)
		if (this.S && this.hausTexturen) setzeHausMaterial(this.S, this.hausTexturen, this.Q.haus || 0); // Gebäude: Normalenbilder an/aus
		this.U.baumBand.value = Math.max(1, this.Q.baumNah * 0.25); // Breite der Überblendung Modell ↔ Baumbild (25 % des Umkreises)
		this.poolAlt = true; this.grasAlt = true; if (this.parkautos) this.parkautos.alt = true;
		if (this.scene.fog) { this.scene.fog.far = q.weit * 1.05; this.scene.fog.near = q.weit * 0.45; }
	}

	// Einstellung „Baum-Sichtweite“ fürs Menü: Faktor 0.5 … 2 auf den Umkreis der echten Baummodelle (und deren Höchstzahl) der aktuellen Stufe.
	// 1 = Standard; wirkt nur auf Stufen mit Baummodellen (mittel, hoch). welt.baumFaktor liest den Wert zurück.
	setzeBaumFaktor(f) {
		this.baumFaktor = THREE.MathUtils.clamp(+f || 1, 0.5, 2);
		if (this.letzteStufe) this.qualitaet(this.letzteStufe);
	}

	// ---------- Kacheln laden, bauen, abbauen ----------
	gibtEs(i, j) { return this.gibt.has(nr(i, j)); }
	// Liegt in höchstens r Kacheln Abstand (Quadrat) um (i, j) eine Kachel? (Fernland, Spielfeldgrenze)
	nahe(i, j, r) {
		this.naheSatz ||= new Map();
		let s = this.naheSatz.get(r);
		if (!s) { s = new Set(); for (const k of this.index.kacheln) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) s.add(nr(k[0] + a, k[1] + b)); this.naheSatz.set(r, s); }
		return s.has(nr(i, j));
	}
	// Spielfeldgrenze (Ole 14.12.2026: Gebiet wächst um Dardesheim/Badersleben, kein Kreis mehr): erlaubt ist, was höchstens RAND_M neben einer Kachel liegt.
	imFeld(x, z) {
		if (!this.index) return true; // Daten noch nicht da
		const K = this.K, i = Math.floor(x / K), j = Math.floor(z / K);
		if (!this.nahe(i, j, 2)) return false;
		if (this.gibtEs(i, j)) return true;
		for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (this.gibtEs(i + a, j + b) && Math.hypot(Math.max((i + a) * K - x, 0, x - (i + a + 1) * K), Math.max((j + b) * K - z, 0, z - (j + b + 1) * K)) <= RAND_M) return true;
		return false;
	}
	// null, wenn (x, z) im Feld liegt; sonst der nächste erlaubte Punkt (RAND_M − 2 m neben der nächsten Kachel)
	grenzPunkt(x, z) {
		if (!this.index) return null;
		if (this.imFeld(x, z)) return null;
		const K = this.K, i = Math.floor(x / K), j = Math.floor(z / K);
		let best = null, bd = Infinity;
		for (let r = 1; r <= 60; r++) {
			for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
				if (Math.max(Math.abs(a), Math.abs(b)) !== r || !this.gibtEs(i + a, j + b)) continue;
				const px = Math.min(Math.max(x, (i + a) * K), (i + a + 1) * K), pz = Math.min(Math.max(z, (j + b) * K), (j + b + 1) * K), d = Math.hypot(x - px, z - pz);
				if (d < bd) { bd = d; best = [px, pz]; }
			}
			if (best && r * K > bd + K) break;
		}
		if (!best) return { x: 0, z: 0 };
		const f = Math.max(0, bd - (RAND_M - 2)) / (bd || 1);
		return { x: x + (best[0] - x) * f, z: z + (best[1] - z) * f };
	}
	// Land zwischen und neben den Kacheln (Äcker abseits der Orte und Straßen): ein grobes Gelände aus dem 50-m-Raster,
	// ohne Luftbild. Nur die Felder, die in keiner Kachel liegen – dort schließt es an den Kachelrand an.
	baueFernland() {
		const g = this.index.grob, K = this.K, s = g.schritt, pos = [], idx = [], nummer = new Map();
		const ecke = (a, b) => {
			const k = b * g.nx + a; let n = nummer.get(k);
			if (n === undefined) { n = pos.length / 3; nummer.set(k, n); pos.push(g.x0 + a * s, g.h[k] / 100 - 0.1, g.z0 + b * s); }
			return n;
		};
		for (let b = 0; b < g.nz - 1; b++) for (let a = 0; a < g.nx - 1; a++) {
			const ci = Math.floor((g.x0 + (a + 0.5) * s) / K), cj = Math.floor((g.z0 + (b + 0.5) * s) / K);
			if (this.gibtEs(ci, cj) || !this.nahe(ci, cj, 2)) continue; // Land weit weg von jeder Kachel (Ecken des großen Rechtecks) bleibt weg
			const o = ecke(a, b), p = ecke(a + 1, b), q = ecke(a, b + 1), r = ecke(a + 1, b + 1);
			idx.push(o, q, p, p, q, r);
		}
		if (!idx.length) return;
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
		const land = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x747a55 }));
		land.receiveShadow = true; land.matrixAutoUpdate = false; this.scene.add(land); this.fernland = land;
	}
	// Zelle der nahen Hausteile (gebaeude_detail.js) liegt im Umkreis hausNah der Kamera? (Zelle = Quadrat um c.x/c.z mit Halbkante c.h)
	hausNah(c, px, pz) { return Math.hypot(Math.max(Math.abs(px - c.x) - c.h, 0), Math.max(Math.abs(pz - c.z) - c.h, 0)) < this.Q.hausNah && c.m.geometry.index.count > 0; }
	// Abstand der Stelle zum Rand der Kachel (0 = in der Kachel)
	abstand(t, px, pz) {
		const K = this.K, dx = Math.max(t.i * K - px, 0, px - (t.i + 1) * K), dz = Math.max(t.j * K - pz, 0, pz - (t.j + 1) * K);
		return this.flugHoehe ? Math.hypot(dx, dz, this.flugHoehe) : Math.hypot(dx, dz); // im Flugzeug zählt die Flughöhe mit: von oben nur grobe Stufen und weniger Kleinkram
	}
	bodenStufe(t, px, pz) { // 1 = alle 2,5 m, 2 = alle 5 m, 4 = alle 10 m
		const d = this.abstand(t, px, pz);
		return d < this.Q.fein ? 1 : d < (this.Q.fein2 || 320) ? 2 : 4;
	}
	// Geglättete Geschwindigkeit der Kamera. Sprünge (Spielstart, zurück zum Start, Fahrzeug geholt) zählen nicht als Tempo.
	merkeTempo(kam) {
		const T = this.tempo, jetzt = performance.now(), dt = (jetzt - T.zeit) / 1000;
		if (T.zeit && dt > 0.004 && dt < 0.6) {
			const vx = (kam.x - T.px) / dt, vz = (kam.z - T.pz) / dt;
			// Sprung (Teleport, Neustart) = Tempo 0. Bis 14.12.2026 stand hier 140 m/s: schnellere Flugzeuge bekamen nie Vorausladen. Jetzt bis 450 m/s, Sprung ab 250 m in einem Bild.
			if (Math.hypot(vx, vz) > 450 || Math.hypot(kam.x - T.px, kam.z - T.pz) > 250) T.x = T.z = 0;
			else { const f = Math.min(1, dt * 4); T.x += (vx - T.x) * f; T.z += (vz - T.z) * f; }
		} else if (dt >= 0.6) T.x = T.z = 0;
		T.px = kam.x; T.pz = kam.z; T.zeit = jetzt;
	}
	// Mehr Bau-Zeit und mehr gleichzeitige Abrufe bei hohem Tempo (m/s der Kamera): 0 bis 14 ms
	schnellPlus() { const v = Math.hypot(this.tempo.x, this.tempo.z); return v > 40 ? Math.min(14, (v - 40) * 0.1) : 0; }
	// Abstand einer Stelle zur Vorhalt-Strecke (Kamera → Ort in 3 Sekunden). Im Stand und zu Fuß ist das der Abstand zur Kamera.
	abstandVor(x, z) {
		const V = this.vor, l2 = V.dx * V.dx + V.dz * V.dz;
		const f = l2 ? THREE.MathUtils.clamp(((x - V.x) * V.dx + (z - V.z) * V.dz) / l2, 0, 1) : 0;
		return Math.hypot(x - V.x - V.dx * f, z - V.z - V.dz * f);
	}
	pflege(px, pz, sofort = false) {
		const jetzt = performance.now(), T = this.tempo, v = Math.hypot(T.x, T.z);
		// schnell unterwegs (ab 72 km/h): öfter nachsehen, damit die Wunschliste zur Fahrt passt
		if (!sofort && jetzt - this.letztePflege < (v > 20 ? 120 : 300)) return;
		this.letztePflege = jetzt;
		// Vorhalt: ab 30 km/h wird der Ort in 3 Sekunden mit versorgt (höchstens 40 % der Sichtweite voraus)
		const vs = this.flugModus ? Math.max(5, this.Q.vorSek || 3) : this.Q.vorSek || 3, lv = v < 8 ? 0 : Math.min(v * vs, this.weit * (this.flugModus ? 0.7 : vs > 3 ? 0.5 : 0.4)), V = this.vor; // Ultra: 6 s voraus · im Flugzeug (flugModus, main.js) mindestens 5 s und bis 70 % der Sichtweite
		V.x = px; V.z = pz; V.dx = lv ? T.x / v * lv : 0; V.dz = lv ? T.z / v * lv : 0;
		const K = this.K, ci = Math.floor(px / K), cj = Math.floor(pz / K), reich = Math.ceil((this.weit + lv) / K);
		if (this.halte && jetzt > this.halteBis) this.halte = null;
		const H = this.halte, gehalten = (i, j) => H && Math.abs(i - H[0]) <= 1 && Math.abs(j - H[1]) <= 1;
		const wunsch = [];
		for (let i = ci - reich; i <= ci + reich; i++) for (let j = cj - reich; j <= cj + reich; j++) {
			if (!this.gibtEs(i, j) || this.kacheln.has(nr(i, j))) continue;
			const mx = (i + 0.5) * K, mz = (j + 0.5) * K, d = this.abstandVor(mx, mz);
			// die Kachel unter der Kamera und ihre acht Nachbarn immer (sonst startet die kleinste Sichtweite nie: bereit() wartet auf sie)
			// Reihenfolge: nah an der Fahrstrecke zuerst, bei gleichem Abstand die nähere zur Kamera
			if (d <= this.weit + K * 0.5 || (Math.abs(i - ci) <= 1 && Math.abs(j - cj) <= 1)) wunsch.push({ i, j, d: d + 0.25 * Math.hypot(mx - px, mz - pz) });
		}
		if (H) for (let i = H[0] - 1; i <= H[0] + 1; i++) for (let j = H[1] - 1; j <= H[1] + 1; j++) if (this.gibtEs(i, j) && !this.kacheln.has(nr(i, j))) wunsch.push({ i, j, d: 0 });
		wunsch.sort((a, b) => a.d - b.d);
		// Kacheln in der Bau-Schlange, die inzwischen weit hinter der Fahrstrecke liegen (schneller Flug), gar nicht erst bauen
		for (let n = this.bauSchlange.length - 1; n >= 0; n--) {
			const t = this.bauSchlange[n];
			if (this.abstandVor((t.i + 0.5) * K, (t.j + 0.5) * K) > this.weit + K * 1.6 && !gehalten(t.i, t.j)) { this.bauSchlange.splice(n, 1); this.kacheln.delete(t.nr); t.bild.then(entsorgeBild); }
		}
		this.wunsch = wunsch; this.pumpe();
		let umgebaut = false;
		for (const t of [...this.kacheln.values()]) {
			if (t.zustand !== 'da') continue;
			if (this.abstandVor((t.i + 0.5) * K, (t.j + 0.5) * K) > this.weit + K * 1.6 && !gehalten(t.i, t.j)) { this.entferne(t); continue; }
			const d = this.abstand(t, px, pz);
			if (t.buesche) { t.buesche.count = DICHTE.aus ? t.buschBasis : t.buschVoll; t.buesche.visible = d < this.Q.busch; t.buesche.geometry = d > this.Q.buschNah ? this.S.buschWeit : this.S.buschGeo; } // weiter weg die einfachste Form
			if (t.masten) t.masten.visible = d < 300;
				if (t.hausDetail) { t.hausDetail.visible = d < this.Q.hausWeit; for (const c of t.hausDetailNah) c.m.visible = this.hausNah(c, px, pz); } // Feinteile der Häuser (Fensterbänke, Rinnen, Schornsteine …) nur nah
			if (t.fleck) t.fleck.visible = d < 260;
			if (t.sitzGitter) for (const g of t.sitzGitter) g.visible = d < 240;
			if (t.autosFern) for (const g of t.autosFern) g.visible = d < this.Q.autoWeit;
			// Gelände feiner oder gröber zeichnen, je nach Abstand (höchstens eine Kachel je Durchgang)
			if (!umgebaut && this.geladen && t.boden && this.bodenStufe(t, px, pz) !== t.stufe) { this.formeBoden(t, this.bodenStufe(t, px, pz)); umgebaut = true; }
		}
	}
	// Startet Abrufe, bis die Höchstzahl gleichzeitig läuft – beim Durchgang von pflege() und gleich nach jedem fertigen
	// Abruf (früher nur alle 0,3 s vier Stück: nach einem Sprung dauerte das Füllen der Umgebung entsprechend lange).
	pumpe() {
		const hoechstens = (this.Q.laden || (this.Q.fein < 0 ? 4 : 6)) + (this.Q.laden >= 6 && this.schnellPlus() > 0 ? 6 : 0); // Handy-Stufen (minimal/niedrig) 4, Ultra 10; im schnellen Flug +6
		while (this.unterwegs < hoechstens && this.wunsch.length) {
			const w = this.wunsch.shift();
			if (!this.kacheln.has(nr(w.i, w.j))) this.hole(w.i, w.j);
		}
	}
	// Bodenbild einer Kachel laden → Promise auf die fertige Oberfläche (oder null). Wo der Browser es kann, wird das Bild
	// abseits des Hauptablaufs entpackt (createImageBitmap); sonst wie bisher über ein <img>.
	ladeBodenbild(i, j) {
		const url = `daten/stadt/b_${i}_${j}${this.fein ? '' : '_k'}.${this.bildEndung || 'jpg'}`;
		const fertig = bild => { bild.colorSpace = THREE.SRGBColorSpace; bild.anisotropy = this.renderer.capabilities.getMaxAnisotropy(); return bild; };
		if (!this.bitmapOk) this.bitmapOk = pruefeBitmap();
		return this.bitmapOk.then(ok => new Promise(ja => {
			if (ok) {
				this.bitmapLader ||= new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY' });
				// Das Bild ist schon gewendet (oben = Norden wie bei <img> mit flipY); flipY der Oberfläche bleibt deshalb aus.
				this.bitmapLader.load(url, bmp => { const tx = new THREE.Texture(bmp); tx.flipY = false; tx.needsUpdate = true; ja(fertig(tx)); }, undefined, () => ja(null));
			} else new THREE.TextureLoader().load(url, bild => ja(fertig(bild)), undefined, () => ja(null));
		}));
	}
	async hole(i, j) {
		const t = { i, j, nr: nr(i, j), zustand: 'laedt', gruppe: null, h: null, staemme: [], mauern: [], wege: [], zellen: new Set(), laternen: [] };
		this.kacheln.set(t.nr, t); this.unterwegs++;
		t.bild = this.ladeBodenbild(i, j); // das Luftbild lädt gleichzeitig mit den Daten: beim Bauen ist es meist schon da (kein grüner Platzhalter)
		try {
			const antwort = await fetch(`daten/stadt/k_${i}_${j}.json${this.gz ? '.gz' : ''}`);
			if (!antwort.ok) throw new Error('Kachel fehlt');
			const d = this.gz ? await jsonAusGz(antwort) : await antwort.json();
			// Höhen: erster Wert, danach nur die Unterschiede zum Vorgänger (spart Platz beim Laden)
			const roh = d.hd || d.h, h = new Int32Array(roh.length); // 32 Bit: Harzberge liegen über 327 m über Osterwieck (16 Bit lief dort über)
			if (d.hd) { let v = 0; for (let n = 0; n < roh.length; n++) { v += roh[n]; h[n] = v; } } else h.set(roh);
			t.daten = d; t.h = h; t.wege = d.wege; t.laternen = d.laternen || [];
			if (d.gras) { const b = atob(d.gras), g = new Uint8Array(b.length); for (let n = 0; n < b.length; n++) g[n] = b.charCodeAt(n); t.gras = g; t.grasV = d.grasVersatz || [0, 0]; }
			if (d.fest) { const b = atob(d.fest), g = new Uint8Array(b.length); for (let n = 0; n < b.length; n++) g[n] = b.charCodeAt(n); t.fest = g; } // Bit je 2-m-Feld: befestigte Fläche ohne Weg (Parkplatz, Hof)
			this.felder?.lies(t, d);
			this.bruecken?.kachelDaten(t, d); // Überführungen: Boden-Wege der Brücke heraus (welt_bruecken.js)
			this.autobahn?.kachelDaten(t, d); // Autobahn: Überführungen, Objekte auf der Fahrbahn weg, Gelände angleichen (welt_autobahn.js)
			this.details?.pools?.graben(t); // Freibäder: Becken ins Gelände graben, Plattenfläche ebnen (welt_pools.js, 15.12.2026)
			t.zustand = 'daten'; this.bauSchlange.push(t);
		} catch (e) { console.warn('Kachel', i, j, e); this.kacheln.delete(t.nr); t.bild.then(entsorgeBild); }
		this.unterwegs--;
		this.pumpe(); // gleich den nächsten Abruf starten
	}
	// Baut Kacheln in Schritten (Boden · Häuser · Wege · Grün · Rest) mit Zeitbudget je Aufruf: Ein Bild trägt höchstens
	// das Budget plus einen Schritt, statt wie früher eine ganze Kachel am Stück. Die dringendste Kachel (nah an der
	// Fahrstrecke) zuerst; sichtbar wird eine Kachel erst, wenn sie fertig ist.
	// Schnell unterwegs (Flugzeug, Heli; ab 40 m/s) auf starken Stufen (Budget ≥ 5 ms): bis zu 14 ms mehr je Bild, damit die Kacheln vor der Maschine fertig werden (Bildrate sinkt dafür etwas).
	baueNaechste(budget = !this.geladen ? 40 : (this.Q.bau || [4, 10])[this.bauSchlange.length > 8 ? 1 : 0] + ((this.Q.bau || [4])[0] >= 5 ? this.schnellPlus() : 0)) {
		// Erst bauen, wenn die Baummodelle da sind (update() läuft schon während des Ladens; baueGruen braucht die Baumarten).
		if (!this.baumArten) return;
		const beginn = performance.now();
		do {
			if (!this.bau) {
				if (!this.bauSchlange.length) return;
				const K = this.K, frei = this.geladen;
				let best = 0, nah = Infinity;
				this.bauSchlange.forEach((t, n) => { const d = frei ? this.abstandVor((t.i + 0.5) * K, (t.j + 0.5) * K) : Math.hypot((t.i + 0.5) * K, (t.j + 0.5) * K); if (d < nah) { nah = d; best = n; } });
				this.bau = { t: this.bauSchlange.splice(best, 1)[0], schritt: 0 };
			}
			this.baueSchritt();
		} while (performance.now() - beginn < budget);
	}
	baueSchritt() {
		const B = this.bau, t = B.t, d = t.daten;
		if (B.schritt === 0) { t.gruppe = new THREE.Group(); t.unfertig = true; t.zustand = 'da'; } // ab jetzt liefert boden() die genauen Höhen dieser Kachel
		this.ziel = t.gruppe; this.akt = t;
		switch (B.schritt++) {
			case 0: {
				const px = this.geladen ? this.camera.position.x : 0, pz = this.geladen ? this.camera.position.z : 0;
				this.details?.bereinige(t, d); // durch Details ersetzte Häuser (Fermenter) ausblenden
				this.sonder?.bereinige(t, d); // ersetzte Häuser ausblenden, Flächen der Sonderbauten freiräumen
				this.sonder2?.bereinige(t, d);
				this.baueBoden(t, this.bodenStufe(t, px, pz));
				this.felder?.baue(t); // Bewuchs der Felder in Schichten über dem Luftbild (welt_felder.js)
				break;
			}
			case 1: this.baueHaeuser(d.haeuser); break;
			case 2: this.baueWege(d); break;
			case 3: this.baueBodenMaske(t); this.baueGruen(d); break;
			default:
				this.baueLaternen(t);
				this.parkautos?.baueKachel(t, d.autos);
				this.sonder?.baueKachel(t);
				this.sonder2?.baueKachel(t);
				this.autobahn?.baueKachel(t);
				this.bruecken?.baueKachel(t);
				this.ortsschilder?.baueKachel(t);
				this.details?.baueKachel(t);
				this.windpark?.baueKachel(t);
				this.baueSitze(t, d.sitze); // nach Häusern, Autos und Sonderbauten: was dort im Weg stünde, entfällt
				this.scene.add(t.gruppe);
				t.daten = null; t.unfertig = false; this.bau = null;
				this.poolAlt = true; this.grasAlt = true;
		}
		this.ziel = this.scene; this.akt = null;
	}
	entferne(t) {
		if (this.bau?.t === t) this.bau = null; // halb gebaute Kachel: Bau abbrechen
		this.autobahn?.entferne(t);
		t.weg = true;
		this.scene.remove(t.gruppe);
		t.schein?.geometry.dispose(); // Leuchtpunkte der Laternen (kein Mesh, deshalb hier eigens)
		t.maskeTex?.dispose(); t.richtTex?.dispose(); // Materialmaske des Bodens (boden_detail.js)
		t.gruppe.traverse(o => {
			if (!o.isMesh) return;
			if (!o.geometry.userData.geteilt) o.geometry.dispose();
			if (o.isInstancedMesh) o.dispose();
			if (o.material.userData.geteilt) return;
			if (o.material.map && !o.material.map.userData.geteilt) entsorgeBild(o.material.map);
			o.material.dispose();
		});
		for (const k of t.zellen) { const rest = this.zellen.get(k)?.filter(e => e.kachel !== t.nr); if (rest?.length) this.zellen.set(k, rest); else this.zellen.delete(k); }
		this.kacheln.delete(t.nr);
		this.poolAlt = true; this.grasAlt = true; if (this.parkautos) this.parkautos.alt = true;
	}

	// Geländehöhe: aus der geladenen Kachel (alle 2,5 m ein Wert), sonst aus dem groben Raster (alle 50 m).
	hoehe(x, z) {
		const K = this.K, i = Math.floor(x / K), j = Math.floor(z / K), t = this.kacheln.get(nr(i, j));
		if (t && t.zustand === 'da') {
			const sch = this.index.schritt, n = this.nH, h = t.h;
			const fx = Math.min((x - i * K) / sch, n - 1.001), fz = Math.min((z - j * K) / sch, n - 1.001);
			const a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, o = b * n + a;
			return ((h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + n] * (1 - u) + h[o + n + 1] * u) * v) / 100;
		}
		const g = this.index.grob, n = g.nx, h = g.h;
		const fx = THREE.MathUtils.clamp((x - g.x0) / g.schritt, 0, n - 1.001), fz = THREE.MathUtils.clamp((z - g.z0) / g.schritt, 0, g.nz - 1.001);
		const a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, o = b * n + a;
		return ((h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + n] * (1 - u) + h[o + n + 1] * u) * v) / 100;
	}
	// Sichtbarer Boden an (x, z): { y, b }. y = Höhe der Fläche, die man sieht (Straße, Bordstein, Weg aus dem Untergrund-Raster der
	// Kachel, sonst das Gelände), b = Belag-Code (fahrzeuge/untergrund.js). Billig: ein Kachel-Zugriff, vier Rasterwerte, kein Raycast.
	// Gelände aus den Daten der Kachel t, jenseits ihres Rands aus der geladenen Nachbarkachel, sonst Randwert fortgesetzt. Straßen und Wegenden an der Kachelgrenze dürfen
	// nicht vom Nachbarn abhängen: Ist er noch nicht gebaut, läge sonst das grobe 50-m-Raster daneben und der Weg bekäme am Ende einen Buckel.
	hoeheT(t, x, z) {
		const K = this.K, sch = this.index.schritt, n = this.nH;
		const i = Math.floor(x / K), j = Math.floor(z / K);
		if (i !== t.i || j !== t.j) { const m = this.kacheln.get(nr(i, j)); if (m && m.h) t = m; } // Nachbar schon geladen (auch wenn noch nicht gebaut): seine Höhen gelten
		const h = t.h;
		const fx = Math.min(Math.max((x - t.i * K) / sch, 0), n - 1.001), fz = Math.min(Math.max((z - t.j * K) / sch, 0), n - 1.001);
		const a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, o = b * n + a;
		return ((h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + n] * (1 - u) + h[o + n + 1] * u) * v) / 100;
	}
	boden(x, z) {
		const K = this.K, i = Math.floor(x / K), j = Math.floor(z / K), t = this.kacheln.get(nr(i, j));
		const pb = this.details?.pools?.boden(x, z); if (pb) return pb; // im Freibad-Becken: Beckengrund bzw. Wasserspiegel (welt_pools.js)
		if (!t || t.zustand !== 'da') return { y: this.hoehe(x, z), b: BEL.WIESE };
		let y = this.hoehe(x, z) - SICHT, b = BEL.WIESE;
		const gy = t.fgY;
		if (gy) {
			const fx = Math.min(Math.max((x - i * K) / FG, 0), FGN - 1.001), fz = Math.min(Math.max((z - j * K) / FG, 0), FGN - 1.001);
			const a = fx | 0, c = fz | 0, u = fx - a, v = fz - c, o = c * FGN + a;
			y += ((gy[o] * (1 - u) + gy[o + 1] * u) * (1 - v) + (gy[o + FGN] * (1 - u) + gy[o + FGN + 1] * u) * v) / 100;
			b = t.fgB[(c + (v > 0.5 ? 1 : 0)) * FGN + a + (u > 0.5 ? 1 : 0)];
		}
		if (!b) { // kein Weg: Acker (Bewuchs-Raster), Wiese (Gras im Luftbild) oder fester Boden (Hof, kahle Stelle)
			const art = this.felder ? this.felder.artBei(t, x, z) : 0;
			if (art >= 2) b = BEL.ACKER;
			else if (art === 1) b = BEL.WIESE;
			else if (t.gras) { const sp = Math.floor((x - i * K - t.grasV[0]) / 2), ze = Math.floor((z - j * K - t.grasV[1]) / 2); const ok = sp >= 0 && ze >= 0 && sp < 125 && ze < 125; b = ok && t.gras[ze * 125 + sp] ? BEL.WIESE : ok && t.fest && (t.fest[(ze * 125 + sp) >> 3] >> (7 - ((ze * 125 + sp) & 7))) & 1 ? BEL.ASPHALT : BEL.SCHOTTER; }
			else b = BEL.WIESE;
		}
		return { y, b };
	}
	// Stehen die Kachel an dieser Stelle und ihre acht Nachbarn?
	bereit(x = 0, z = 0) {
		if (!this.index) return false;
		const ci = Math.floor(x / this.K), cj = Math.floor(z / this.K);
		let fehlt = false;
		for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
			if (!this.gibtEs(i, j)) continue;
			const t = this.kacheln.get(nr(i, j));
			// Fehlt eine der neun Kacheln ganz (kleine Sichtweite, Kamera steht woanders), wird sie hier angefordert –
			// sonst wartet der Spielstart auf den Stufen minimal/niedrig ewig auf die Kachel schräg hinter der Kamera.
			if (!t && this.unterwegs < 6) this.hole(i, j);
			if (t?.zustand !== 'da' || t.unfertig) fehlt = true;
		}
		return !fehlt;
	}
	laedt() { return !this.geladen || this.unterwegs > 0 || this.bauSchlange.length > 0 || !!this.bau; }
	quellen() { return this.quellenText || ''; }

	// Steht an (x, z) ein Haus, ein geparktes Auto, ein Baumstamm, ein Laternenmast oder eine Mauer im Weg? r = Abstand, den man halten muss.
	blockiert(x, z, r = 0.35) {
		const zelle = this.zellen.get(Math.floor(x / 20) + ',' + Math.floor(z / 20));
		if (zelle) for (const haus of zelle) {
			if (x < haus.box[0] - r || x > haus.box[2] + r || z < haus.box[1] - r || z > haus.box[3] + r) continue;
			for (const ring of haus.f) {
				let drin = false;
				for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
					const ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1];
					if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) drin = !drin;
					// Abstand zur Kante
					const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
					const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
					if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r) return haus;
				}
				if (drin) return haus;
			}
		}
		const hier = this.kacheln.get(nr(Math.floor(x / this.K), Math.floor(z / this.K)));
		if (hier) for (const s of hier.staemme) if (!s[2]?.um && Math.abs(s[0] - x) < 1.5 && Math.abs(s[1] - z) < 1.5 && Math.hypot(s[0] - x, s[1] - z) < r + 0.3) return s;
		// Mauern (Stücke von 2 m, auch die der Nachbarkacheln: ein Stück kann über die Kachelgrenze reichen)
		const ci = Math.floor(x / this.K), cj = Math.floor(z / this.K), weit = r + 0.15;
		for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
			const t = this.kacheln.get(nr(i, j)); if (!t || !t.mauern.length) continue;
			for (const m of t.mauern) {
				if (Math.abs(m[0] - x) > 3 + weit || Math.abs(m[1] - z) > 3 + weit) continue;
				const dx = m[2] - m[0], dz = m[3] - m[1], f = THREE.MathUtils.clamp(((x - m[0]) * dx + (z - m[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
				if (Math.hypot(x - m[0] - dx * f, z - m[1] - dz * f) < weit) return { mauer: m, oben: m[4] + 4 };
			}
		}
		if (this.zaeune) return this.zaeune.blockiert(x, z, r); // Zäune: Zäune, Stützmauern, Leitplanken, Hecken
		return null;
	}
	// Büsche und Hecken (nicht fest, seit 08.12.2026): steckt (x, z) in einem Busch (Kachel-Büsche) oder einer Hecke (Zäune-Daten)? Fahrzeuge werden dort etwas langsamer.
	strauchBei(x, z) {
		if (this.zaeune?.strauchBei(x, z, 0.9)) return true;
		const t = this.kacheln.get(nr(Math.floor(x / this.K), Math.floor(z / this.K))), P = t?.buschListe; if (!P) return false;
		for (let o = 0; o < P.length; o += 11) {
			const dx = P[o] - x; if (dx > 3 || dx < -3) continue; const dz = P[o + 2] - z; if (dz > 3 || dz < -3) continue;
			if (Math.hypot(dx, dz) < Math.max(0.6, Math.min(P[o + 3], 2.4) * 0.42)) return true;
		}
		return false;
	}
	// Zaun umfahren (siehe welt_zaeune.js): Fahrzeug mit Tempo trifft einen Holz-/Maschendraht-/Weidezaun → kippt um, lokal
	faelleZaun(b, x, z, sin, cos, vonNetz = false) {
		const n = this.zaeune ? this.zaeune.faelleZaun(b, x, z, sin, cos) : 0;
		if (n && !vonNetz) this.merkeUm('z', x, z, sin, cos);
		return n;
	}
	// Mehrspieler (12.12.2026): Umgefahrenes (Zaun 'z', Laterne 'l') der letzten 15 s merken; main.js schickt es als Feld uf mit,
	// die anderen fällen es mit faelleBei() an derselben Stelle (nur einmal je Eintrag).
	merkeUm(art, x, z, sin, cos) {
		const r = q => Math.round(q * 100) / 100;
		(this.umLog ||= []).push({ t: performance.now(), e: [art, r(x), r(z), r(sin), r(cos)] });
		if (this.umLog.length > 16) this.umLog.shift();
	}
	umFunk() { const jetzt = performance.now(); return (this.umLog || []).filter(u => jetzt - u.t < 15000).map(u => u.e); }
	faelleBei(e) {
		if (!Array.isArray(e) || e.length !== 5 || !e.slice(1).every(Number.isFinite)) return;
		const key = e.join(','); (this.umGesehen ||= new Set()); if (this.umGesehen.has(key)) return; this.umGesehen.add(key);
		if (this.umGesehen.size > 400) this.umGesehen = new Set([...this.umGesehen].slice(-200));
		const [art, x, z, sin, cos] = e;
		if (art === 'z' && this.zaeune) { const b = this.zaeune.blockiert(x, z, 0.6); if (b?.umfahrbar) this.faelleZaun(b, x, z, sin, cos, true); }
		if (art === 'l') {
			const t = this.kacheln.get(nr(Math.floor(x / this.K), Math.floor(z / this.K)));
			const s = t?.staemme.find(q => q[2]?.laterne && !q[2].um && Math.hypot(q[0] - x, q[1] - z) < 0.6);
			if (s) this.faelleLaterne(s, sin, cos, true);
		}
	}
	// Verdeckt ein Haus die Sicht auf diesen Punkt? (für die Kamera)
	sichtBlockiert(x, y, z) {
		const haus = this.blockiert(x, z, 0.25);
		return !!haus && !haus.zaun && (!haus.oben || y < haus.oben); // Zäune: Zäune verdecken die Kamera nicht
	}

	// Stellplätze am Straßenrand nahe dem Startpunkt (Aral-Tankstelle): [{x, y, z, richtung}]. Erst Autos, dann Startpunkte für Spieler.
	stellplaetze(anzahl) {
		const kandidaten = [];
		const wege = []; for (const t of this.kacheln.values()) if (t.zustand === 'da' && !t.unfertig) wege.push(...t.wege);
		this.halte = null; // die Start-Umgebung muss ab jetzt nicht mehr festgehalten werden
		for (const w of wege) {
			if (!['residential', 'unclassified', 'service', 'living_street'].includes(w.k) || w.b < 3) continue;
			const p = w.p;
			for (let i = 0; i < p.length - 2; i += 2) {
				const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz);
				if (l < 9 || Math.hypot(p[i] - START.x, p[i + 1] - START.z) > 320) continue;
				for (let s = 5; s < l - 4; s += 8) {
					const rx = -dz / l, rz = dx / l; // quer zur Straße
					const seite = (kandidaten.length % 2) ? 1 : -1;
					const x = p[i] + dx / l * s + rx * seite * (w.b / 2 - 1.05), z = p[i + 1] + dz / l * s + rz * seite * (w.b / 2 - 1.05);
					const d = Math.hypot(x - START.x, z - START.z);
					if (d < 10 || d > 260 || this.blockiert(x, z, 2.4)) continue;
					kandidaten.push({ x, z, d, richtung: Math.atan2(dx * -seite, dz * -seite), fuss: [x + rx * seite * 2.2, z + rz * seite * 2.2] });
				}
			}
		}
		kandidaten.sort((a, b) => a.d - b.d);
		const wahl = [];
		for (const k of kandidaten) {
			if (wahl.every(w => Math.hypot(w.x - k.x, w.z - k.z) >= 9)) wahl.push(k);
			if (wahl.length >= anzahl) break;
		}
		return wahl.map(k => ({ x: k.x, y: this.boden(k.x, k.z).y, z: k.z, richtung: k.richtung }));
	}
	sucheFlaechen(cx, cz, anzahl) { return this.stellplaetze(anzahl); }
	zuLatLon(pos) { // grobe Umrechnung für Anzeige/Tests
		const m = this.index.mitte;
		return { lat: m.lat - pos.z / 111320, lon: m.lon + pos.x / (111320 * Math.cos(m.lat * Math.PI / 180)) };
	}

	// ---------- Licht, Himmel, Schatten ----------
	baueLicht() {
		const r = this.renderer, s = this.sonne;
		r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
		r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.62;
		this.sonnenRichtung = new THREE.Vector3(-0.55, 0.62, 0.42).normalize(); // Nachmittagssonne aus Südwest
		if (s) {
			s.intensity = 3.4; s.color.set(0xfff1dc); s.castShadow = true;
			s.shadow.mapSize.set(4096, 4096);
			const k = s.shadow.camera; k.left = -150; k.right = 150; k.top = 150; k.bottom = -150; k.near = 10; k.far = 700; k.updateProjectionMatrix();
			s.shadow.bias = -0.0003; s.shadow.normalBias = 0.35;
			this.scene.add(s.target);
		}
		if (this.himmelLicht) { this.himmelLicht.intensity = 1.25; this.himmelLicht.color.set(0xcfe2ff); this.himmelLicht.groundColor.set(0x8a8468); }
		const himmel = new Sky(); himmel.scale.setScalar(25000);
		const u = himmel.material.uniforms;
		u.turbidity.value = 4.5; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.8;
		u.sunPosition.value.copy(this.sonnenRichtung);
		this.scene.add(himmel); this.himmel = himmel;
		this.scene.background = null;
		this.scene.fog = new THREE.Fog(0xbfd3e4, this.weit * 0.45, this.weit * 1.05);
		this.baueUmgebung();
		// Die Stufe wird vor dem Laden gesetzt; die Licht-Grundwerte oben dürfen sie nicht überschreiben (Schatten aus bzw. kleiner)
		if (this.letzteStufe) this.qualitaet(this.letzteStufe);
	}
	// Spiegelbild des Himmels für Wasser und Fensterscheiben (nur für diese Materialien, nicht für die ganze Welt).
	baueUmgebung() {
		try {
			const pm = new THREE.PMREMGenerator(this.renderer), sz = new THREE.Scene(), h = new Sky();
			h.scale.setScalar(100);
			for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) h.material.uniforms[k].value = this.himmel.material.uniforms[k].value;
			h.material.uniforms.sunPosition.value.copy(this.himmel.material.uniforms.sunPosition.value); // Sonnenstand des Himmels (nachts ist sonnenRichtung der Mond)
			sz.add(h);
			const alt = this.umgebung;
			this.umgebung = pm.fromScene(sz, 0, 1, 500).texture;
			pm.dispose(); h.material.dispose(); h.geometry.dispose(); alt?.dispose();
			if (this.S) { this.S.wasser.envMap = this.umgebung; this.S.oeff.envMap = this.umgebung; this.S.wasser.needsUpdate = this.S.oeff.needsUpdate = true; }
		} catch (e) { console.warn('Spiegelbild des Himmels nicht möglich', e); this.umgebung = null; }
	}
	setzeSonne(richtung) {
		this.sonnenRichtung.copy(richtung).normalize();
		this.himmel.material.uniforms.sunPosition.value.copy(this.sonnenRichtung);
		this.baueUmgebung();
	}
	// Schattenwurf der Sonne an/aus (tageszeit.js schaltet ihn nachts ab); die Qualitätsstufe behält das letzte Wort.
	setzeSchatten(an) {
		this.ohneSchatten = !an;
		if (this.sonne) this.sonne.castShadow = !!an && (this.letzteStufe ? this.letzteStufe.schatten > 0 : true);
	}

	// ---------- Oberflächen: einmal gemalt, von allen Kacheln gemeinsam benutzt ----------
	baueStoffe() {
		const R = this.renderer, M = THREE.MeshStandardMaterial;
		const mal = (b, h, f, farbig) => maleMuster(b, h, f, R, farbig);
		const T = {};
		// Gebäude-Oberflächen (Putz, Fachwerk, Klinker, Bretter, Dächer, Fenster) mit Normalenbildern: gebaeude_material.js
		const HT = this.hausTexturen = baueHausTexturen(R, this.Q.haus >= 2);
		Object.assign(T, { putz: HT.putz, fach: HT.fach, klinker: HT.klinker, bruch: HT.bruch, bretter: HT.bretter, dach: HT.dach, biber: HT.biber, schiefer: HT.schiefer, flach: HT.flach, oeff: HT.oeff });
		// Beläge
		T.asphalt = mal(256, 256, (x, w, h) => {
			x.fillStyle = '#4b4d50'; x.fillRect(0, 0, w, h); const z = zufall('a');
			for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(${z() > 0.5 ? '70,72,75' : '52,53,56'},0.35)`; x.beginPath(); x.ellipse(z() * w, z() * h, 20 + z() * 50, 12 + z() * 30, z() * 3, 0, 7); x.fill(); } // Flicken
			for (let i = 0; i < 2600; i++) { const g = 50 + Math.floor(z() * 70); x.fillStyle = `rgb(${g},${g},${g + 2})`; x.fillRect(z() * w, z() * h, 1.5, 1.5); }       // Splitt
			x.strokeStyle = 'rgba(25,25,27,0.55)'; x.lineWidth = 1;
			for (let i = 0; i < 5; i++) { let px = z() * w, py = z() * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 9; k++) { px += (z() - 0.5) * 26; py += (z() - 0.2) * 16; x.lineTo(px, py); } x.stroke(); } // Risse
			koerne(x, w, h, 16);
		});
		// Kopfsteinpflaster (Altstadt): Reihen aus rundlichen Natursteinen, 256 Bildpunkte = 1,6 m
		T.kopf = mal(256, 256, (x, w, h) => {
			x.fillStyle = '#4e4a44'; x.fillRect(0, 0, w, h); const z = zufall('ko');
			const reihen = 12, rh = h / reihen;
			for (let r = 0; r < reihen; r++) {
				let cx = -z() * 20;
				while (cx < w + 20) {
					const sb = 17 + z() * 9, g = 118 + Math.floor(z() * 60), rot = z() * 14;
					for (const dx of [0, -w, w]) {
						const gr = x.createRadialGradient(cx + dx + sb * 0.4, r * rh + rh * 0.4, 1, cx + dx + sb / 2, r * rh + rh / 2, sb * 0.75);
						gr.addColorStop(0, `rgb(${g + 26 + rot},${g + 22},${g + 14})`); gr.addColorStop(1, `rgb(${g - 22 + rot},${g - 26},${g - 32})`);
						x.fillStyle = gr; x.beginPath(); x.roundRect(cx + dx + 1.2, r * rh + 1.2, sb - 2.4, rh - 2.4, 5); x.fill();
					}
					cx += sb;
				}
			}
			koerne(x, w, h, 12);
		});
		// Gehwegplatten / Betonpflaster
		T.pflaster = mal(256, 256, (x, w, h) => {
			x.fillStyle = '#77746e'; x.fillRect(0, 0, w, h); const z = zufall('p');
			for (let r = 0; r < 8; r++) for (let c = -1; c < 8; c++) { const g = 150 + Math.floor(z() * 45); x.fillStyle = `rgb(${g},${g - 3},${g - 9})`; x.fillRect(c * 32 + (r % 2 ? 16 : 0) + 1.5, r * 32 + 1.5, 29, 29); }
			koerne(x, w, h, 14);
		});
		T.schotter = mal(256, 256, (x, w, h) => {
			x.fillStyle = '#a89a80'; x.fillRect(0, 0, w, h); const z = zufall('s');
			for (let i = 0; i < 2200; i++) { const g = 120 + Math.floor(z() * 90); x.fillStyle = `rgb(${g + 8},${g},${g - 14})`; x.beginPath(); x.ellipse(z() * w, z() * h, 1 + z() * 2.6, 1 + z() * 2, z() * 3, 0, 7); x.fill(); }
			koerne(x, w, h, 26);
		});
		// Feldweg: zwei Fahrspuren aus Erde, dazwischen und am Rand Gras (quer über die Wegbreite gemalt)
		T.feldweg = mal(128, 256, (x, w, h) => {
			// 15.12. (Ole: immer noch harte grüne Kanten): Streifen breiter (je Seite 0,9 m über den Weg hinaus), Spuren bei 0,34/0,66,
			// Rand nicht mehr sattgrün, sondern erdig-gedeckt, und die Kante je Zeile ausgefranst über ein Fünftel der Breite ausgeblendet
			const z = zufall('f');
			x.fillStyle = '#66703f'; x.fillRect(0, 0, w, h);
			for (const mitte of [0.34, 0.66]) { const g = x.createLinearGradient((mitte - 0.17) * w, 0, (mitte + 0.17) * w, 0); g.addColorStop(0, 'rgba(140,118,88,0)'); g.addColorStop(0.3, 'rgba(146,124,94,1)'); g.addColorStop(0.7, 'rgba(146,124,94,1)'); g.addColorStop(1, 'rgba(140,118,88,0)'); x.fillStyle = g; x.fillRect((mitte - 0.17) * w, 0, 0.34 * w, h); }
			for (let i = 0; i < 900; i++) { const u = z(), spur = Math.min(Math.abs(u - 0.34), Math.abs(u - 0.66)) < 0.11; x.fillStyle = spur ? `rgba(${90 + z() * 80},${80 + z() * 60},${60 + z() * 40},0.7)` : `rgba(${70 + z() * 50},${100 + z() * 50},${45 + z() * 30},0.8)`; x.fillRect(u * w, z() * h, 1.5, spur ? 1.5 : 3); }
			for (let i = 0; i < 260; i++) { const u = z() < 0.5 ? z() * 0.2 : 1 - z() * 0.2; x.fillStyle = `rgba(${80 + z() * 40},${70 + z() * 30},${52 + z() * 20},0.55)`; x.beginPath(); x.ellipse(u * w, z() * h, 1 + z() * 3, 1 + z() * 5, z() * 3, 0, 7); x.fill(); } // Erde und Laub am Rand
			koerne(x, w, h, 20);
			const bild = x.getImageData(0, 0, w, h), d = bild.data, glatt = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
			for (let j = 0; j < h; j++) {
				const fl = 0.06 * Math.sin(j * 0.21 + Math.sin(j * 0.05) * 3), fr = 0.06 * Math.sin(j * 0.17 + 2 + Math.sin(j * 0.043) * 3);
				for (let i = 0; i < w; i++) { const u = i / (w - 1), a = glatt(u / (0.24 + fl)) * glatt((1 - u) / (0.24 + fr)) * (0.85 + 0.15 * z()); d[(j * w + i) * 4 + 3] *= a; }
			}
			x.putImageData(bild, 0, 0);
		});
		// Wegsaum (14.12.): Streifen neben Feld- und Schotterwegen, innen deckend, nach außen durchsichtig, mit Flecken aus Erde und Krümeln
		T.saum = mal(64, 128, (x, w, h) => {
			const z = zufall('saum'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
			for (let i = 0; i < 500; i++) { const g = 150 + Math.floor(z() * 105); x.fillStyle = `rgb(${g},${g - 6},${g - 18})`; x.beginPath(); x.ellipse(z() * w, z() * h, 1 + z() * 3, 1 + z() * 4, z() * 3, 0, 7); x.fill(); }
			const bild = x.getImageData(0, 0, w, h), d = bild.data;
			for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { // Alpha: innen 0,8, nach außen auf 0, mit ausgefranster Kante
				const u = i / (w - 1), fr = 0.18 * Math.sin(j * 0.31 + Math.sin(j * 0.07) * 3) + 0.1 * (z() - 0.5);
				d[(j * w + i) * 4 + 3] = 255 * Math.max(0, Math.min(1, (1 - u + fr) ** 1.6)) * 0.8;
			}
			x.putImageData(bild, 0, 0);
		});
		// Plattenweg: zwei Spuren aus gegossenen Betonplatten (je 1,1 m), dazwischen (0,7 m) und am Rand (je 0,5 m) Gras.
		// Quer über 3,9 m Wegbreite gemalt (PLATTENWEG), längs 6 m = zwei Platten mit Grasfugen; hellgrau, fleckig, rissig.
		T.plattenweg = mal(256, 512, (x, w, h) => {
			const z = zufall('pw'), m = w / PLATTENWEG.breit;
			x.fillStyle = '#6f7d45'; x.fillRect(0, 0, w, h);
			for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${70 + z() * 50},${105 + z() * 60},${45 + z() * 30},0.8)`; x.fillRect(z() * w, z() * h, 1.5, 3); } // Halme
			[-1, 1].forEach((seite, nr) => {
				const mitte = w / 2 + seite * (PLATTENWEG.luecke + PLATTENWEG.spur) / 2 * m, halb = PLATTENWEG.spur / 2 * m, x0 = mitte - halb, versatz = nr * 0.12 * h;
				for (let k = -1; k < 3; k++) { // Platten (3 m lang), jede etwas anders grau und leicht verrutscht
					const y0 = k * h / 2 + versatz, g = 176 + Math.floor(z() * 26), dx = (z() - 0.5) * 3;
					x.fillStyle = `rgb(${g},${g - 2},${g - 9})`; x.fillRect(x0 + dx, y0 + 2.5, halb * 2, h / 2 - 5);
					for (let i = 0; i < 5; i++) { x.fillStyle = `rgba(${z() > 0.5 ? '120,116,104' : '214,211,200'},0.22)`; x.beginPath(); x.ellipse(x0 + z() * halb * 2, y0 + z() * h / 2, 6 + z() * 16, 5 + z() * 22, z() * 3, 0, 7); x.fill(); } // Flecken
					x.strokeStyle = 'rgba(62,60,54,0.6)'; x.lineWidth = 1; // Risse quer und schräg durch die Platte
					for (let i = 0; i < 2; i++) { let px = x0 + dx + (z() < 0.5 ? 0 : halb * 2), py = y0 + 12 + z() * (h / 2 - 24); const hin = px > mitte ? -1 : 1; x.beginPath(); x.moveTo(px, py); for (let s = 0; s < 7; s++) { px += hin * (4 + z() * 9); py += (z() - 0.5) * 22; x.lineTo(px, py); } x.stroke(); }
					for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(${78 + z() * 40},${112 + z() * 50},${50 + z() * 25},0.85)`; x.fillRect(x0 + dx + z() * halb * 2, y0 - 2 + z() * 5, 3 + z() * 9, 2 + z() * 3); } // Gras in der Fuge
				}
				for (let i = 0; i < 70; i++) { const rand = z() < 0.5 ? x0 : x0 + halb * 2; x.fillStyle = `rgba(${78 + z() * 40},${112 + z() * 50},${50 + z() * 25},0.85)`; x.fillRect(rand - 2 + z() * 4, z() * h, 2 + z() * 3, 3 + z() * 8); } // Gras wächst über die Kanten
			});
			koerne(x, w, h, 18);
		});
		// Betonplatten (OSM surface=concrete:plates): graue Platten 2 × 2 m mit dunklen Fugen und Versatz je Reihe, 128 Bildpunkte = 4 m
		T.betonplatte = mal(128, 128, (x, w, h) => {
			const z = zufall('bp'); x.fillStyle = '#4d4b46'; x.fillRect(0, 0, w, h);
			for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
				const g = 150 + Math.floor(z() * 36), ox = (r % 2) * 9;
				x.fillStyle = `rgb(${g},${g - 2},${g - 8})`; x.fillRect(c * 64 + ox + 2, r * 64 + 2, 60, 60);
				x.fillStyle = 'rgba(70,68,62,0.18)'; x.beginPath(); x.ellipse(c * 64 + 20 + z() * 30, r * 64 + 20 + z() * 30, 8 + z() * 14, 6 + z() * 12, z() * 3, 0, 7); x.fill();
			}
			koerne(x, w, h, 14);
		});
		// Wellen fürs Wasser (Neigungsbild aus überlagerten Wellenzügen)
		T.wellen = mal(128, 128, (x, w, h) => {
			const bild = x.createImageData(w, h), d = bild.data, hoch = (u, v) => Math.sin((u * 3 + v * 5) * 6.283 / w) + 0.6 * Math.sin((u * 7 - v * 4) * 6.283 / w + 1.3) + 0.4 * Math.sin((u * 11 + v * 9) * 6.283 / w + 2.1);
			for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) { const o = (v * w + u) * 4, dx = hoch(u + 1, v) - hoch(u - 1, v), dy = hoch(u, v + 1) - hoch(u, v - 1); d[o] = 128 + dx * 70; d[o + 1] = 128 + dy * 70; d[o + 2] = 255; d[o + 3] = 255; }
			x.putImageData(bild, 0, 0);
		}, false);
		// Feine Körnung über dem Luftbild: Rot = Gras (kurze Halme in alle Richtungen), Grün = Stein/Erde (Körner)
		T.detail = mal(256, 256, (x, w, h) => {
			const bild = x.createImageData(w, h), d = bild.data, z = zufall('d');
			for (let i = 0; i < d.length; i += 4) { d[i] = 128 + (z() - 0.5) * 50; d[i + 1] = 128 + (z() - 0.5) * 110; d[i + 2] = 128; d[i + 3] = 255; }
			for (let n = 0; n < 5200; n++) { // Halme
				let px = z() * w, py = z() * h; const win = z() * 6.283, hell = (z() - 0.5) * 150, lang = 3 + z() * 6;
				for (let s = 0; s < lang; s++) { const o = (((py | 0) + h) % h * w + ((px | 0) + w) % w) * 4; d[o] = Math.max(0, Math.min(255, d[o] + hell)); px += Math.cos(win); py += Math.sin(win); }
			}
			for (let n = 0; n < 700; n++) { // Steinchen
				const px = z() * w | 0, py = z() * h | 0, hell = (z() - 0.45) * 170, gr = 1 + (z() * 2 | 0);
				for (let a = 0; a < gr; a++) for (let b = 0; b < gr; b++) { const o = ((py + b) % h * w + (px + a) % w) * 4 + 1; d[o] = Math.max(0, Math.min(255, d[o] + hell)); }
			}
			x.putImageData(bild, 0, 0);
		}, false);
		this.U.detail.value = T.detail; this.U.rausch.value = rauschTextur(); this.U.leer.value = leerMaske(); this.U.leerR.value = leerRichtung();
		// Grasbüschel: helle Halme auf durchsichtigem Grund, die Farbe kommt vom Boden darunter
		{
			const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'), z = zufall('g'), w = 128, h = 64;
			for (let i = 0; i < 46; i++) {
				const fuss = 8 + z() * (w - 16), spitze = fuss + (z() - 0.5) * 34, hoch = h * (0.45 + z() * 0.55), g = 175 + Math.floor(z() * 80);
				x.fillStyle = `rgb(${g - 12},${g},${g - 30})`; x.beginPath(); x.moveTo(fuss - 2.6, h); x.lineTo(fuss + 2.6, h); x.lineTo(spitze, h - hoch); x.fill();
			}
			// Durchsichtige Stellen bekommen die Halmfarbe (sonst zieht beim Verkleinern Schwarz in die Ränder)
			const quelle = x.getImageData(0, 0, w, h).data, daten = new Uint8Array(w * h * 4);
			for (let y = 0; y < h; y++) for (let u = 0; u < w; u++) {
				const o = (y * w + u) * 4, n = ((h - 1 - y) * w + u) * 4, voll = quelle[o + 3] > 40;
				daten[n] = voll ? quelle[o] : 200; daten[n + 1] = voll ? quelle[o + 1] : 215; daten[n + 2] = voll ? quelle[o + 2] : 180; daten[n + 3] = quelle[o + 3];
			}
			T.gras = new THREE.DataTexture(daten, w, h, THREE.RGBAFormat); T.gras.colorSpace = THREE.SRGBColorSpace;
			T.gras.generateMipmaps = true; T.gras.minFilter = THREE.LinearMipmapLinearFilter; T.gras.magFilter = THREE.LinearFilter; T.gras.needsUpdate = true; T.gras.userData.geteilt = true;
		}
		T.laub = mal(64, 64, (x, w, h) => { x.fillStyle = '#9aa58c'; x.fillRect(0, 0, w, h); const z = zufall('l'); for (let i = 0; i < 260; i++) { const g = 120 + Math.floor(z() * 130); x.fillStyle = `rgb(${g - 20},${g},${g - 40})`; x.beginPath(); x.ellipse(z() * w, z() * h, 2 + z() * 3, 1 + z() * 2, z() * 3, 0, 7); x.fill(); } });

		const flach = (tex, extra = {}) => { const m = new M({ map: tex, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra }); m.userData.geteilt = true; return m; };
		const wand = (tex, extra = {}) => { const m = new M({ map: tex, vertexColors: true, roughness: 0.95, ...extra }); m.userData.geteilt = true; return m; };
		const S = this.S = {
			putz: wand(T.putz), fach: wand(T.fach, { roughness: 0.9 }), klinker: wand(T.klinker, { roughness: 0.9 }), bruch: wand(T.bruch, { roughness: 0.95 }), bretter: wand(T.bretter, { roughness: 0.85 }),
			dach: wand(T.dach, { roughness: 0.8, side: THREE.DoubleSide }), schiefer: wand(T.schiefer, { roughness: 0.6, side: THREE.DoubleSide }),
			biber: wand(T.biber, { roughness: 0.82, side: THREE.DoubleSide }), flach: wand(T.flach, { roughness: 0.95, side: THREE.DoubleSide }),
			oeff: wand(T.oeff, { roughness: 0.18, metalness: 0.25, envMap: this.umgebung, envMapIntensity: 0.55 }),
			asphalt: flach(T.asphalt), kopf: flach(T.kopf, { roughness: 0.85 }), pflaster: flach(T.pflaster), schotter: flach(T.schotter, { roughness: 1 }), feldweg: flach(T.feldweg, { roughness: 1, transparent: true, depthWrite: false }), saum: flach(T.saum, { roughness: 1, transparent: true, depthWrite: false, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), plattenweg: flach(T.plattenweg, { roughness: 1 }), betonplatte: flach(T.betonplatte),
			strich: flach(null, { color: 0xf2f2ee, roughness: 0.7, vertexColors: false, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
			wasser: flach(null, { color: 0x1d3a3f, vertexColors: false, roughness: 0.1, metalness: 0.0, normalMap: T.wellen, normalScale: new THREE.Vector2(0.12, 0.12), envMap: this.umgebung, envMapIntensity: 0.45, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
			mauer: wand(null, { roughness: 1, side: THREE.DoubleSide }),
			wellen: T.wellen,
		};
		S.strich.map = null; S.wasser.map = null; S.mauer.map = null;
		for (const k in S) if (S[k]?.isMaterial && !S[k].name) S[k].name = k; // Materialnamen (Fahnder werkzeug/pruefe_koplanar.js zeigt sie an)
		// Wasser tiefer (Ole 12.12.2026: Teiche wirkten am Tag flach): steil von oben gesehen fast schwarz-grün (tiefes Wasser schluckt das Licht),
		// flach über die Fläche gesehen spiegelt der Himmel (Fresnel über die Umgebung). Dazu weiche, großflächige Farbflecken (Algen, Tiefe).
		S.wasser.envMapIntensity = 0.75; S.wasser.roughness = 0.06;
		S.wasser.onBeforeCompile = sh => {
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWeltW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWeltW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWeltW;').replace('#include <color_fragment>', `#include <color_fragment>
			{
				float steil = clamp(abs(dot(normalize(vViewPosition), normalize(vNormal))), 0.0, 1.0);
				float fleck = 0.5 + 0.25 * sin(vWeltW.x * 0.045 + sin(vWeltW.z * 0.031) * 2.0) + 0.25 * sin(vWeltW.z * 0.052 - vWeltW.x * 0.017);
				vec3 tief = mix(vec3(0.008, 0.026, 0.028), vec3(0.014, 0.038, 0.03), fleck);
				diffuseColor.rgb = mix(diffuseColor.rgb, tief, smoothstep(0.15, 0.75, steil));
			}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
			// Moiré (Prüfer 15.12., Burggraben Westerburg): das kleine, regelmäßige Wellenbild flimmert in der Ferne zu einem Raster. Mit der Entfernung (20–70 m) zur glatten Fläche zurück.
			normal = normalize(mix(normal, nonPerturbedNormal, smoothstep(18.0, 60.0, length(vViewPosition))));`);
		};
		S.wasser.customProgramCacheKey = () => 'wasser-tief';
		for (const m of [S.putz, S.fach, S.klinker, S.bruch, S.bretter]) richteWandSchmutz(m); // Spritzwasser und Abdunklung unten an den Wänden
		setzeHausMaterial(S, HT, this.Q.haus || 0); // Normalenbilder nur ab Stufe mittel
		// Erleuchtete Fenster bei Nacht: Jedes Fenster trägt eine Klasse 0…4 (in baueHaeuser als ganzzahliger Versatz
		// der Bild-Koordinate abgelegt, das Bild wiederholt sich, also sieht man tags nichts davon). Klasse 0 bleibt
		// immer dunkel; tageszeit.js stellt Stärke und Schwelle (x, y) – Klassen über der Schwelle leuchten warm.
		S.oeff.userData.licht = { value: new THREE.Vector2(0, 0) };
		S.oeff.onBeforeCompile = sh => {
			sh.uniforms.uFenster = S.oeff.userData.licht;
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uFenster;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
				#ifdef USE_MAP
				{
					float klasse = floor(vMapUv.x * 0.5 + 0.01);
					if (uFenster.x > 0.0 && klasse > uFenster.y) {
						vec2 f = fract(vMapUv * vec2(4.0, 2.0));
						float glas = step(0.086, f.x) * step(f.x, 0.914) * step(0.148, f.y) * step(f.y, 0.914);
						glas *= 1.0 - smoothstep(0.55, 0.75, dot(sampledDiffuseColor.rgb, vec3(0.333)));
						vec3 warm = mix(vec3(1.0, 0.6, 0.26), vec3(1.0, 0.8, 0.5), fract(klasse * 0.37));
						totalEmissiveRadiance += warm * (uFenster.x * glas * mix(0.6, 1.0, f.y));
					}
				}
				#endif`);
		};
		S.oeff.customProgramCacheKey = () => 'fenster-licht-4x2';
		// Büsche und Hecken aus den Höhendaten: weiche Körper aus mehreren überlappenden Blatt-Kugeln (Wunsch 04.12.2026).
		// Weich wirken sie durch die Normalen: jede Ecke schaut halb von ihrer Kugel, halb von der Buschmitte weg, so
		// läuft das Licht rund über den ganzen Busch. Mulden zwischen den Kugeln und der Fuß sind dunkler eingefärbt.
		// kugeln = [x, y, z, Halbmesser x, y, z]; fein 1 = 80 Dreiecke je Kugel (nah), 0 = 20 (fern).
		const buschKoerper = (kugeln, fein, saat) => {
			const roh = new THREE.IcosahedronGeometry(1, fein), rp = roh.attributes.position, ru = roh.attributes.uv, z = zufall('busch' + saat);
			const pos = [], nor = [], uv = [], col = [], d = new THREE.Vector3(), n = new THREE.Vector3(), n2 = new THREE.Vector3();
			kugeln.forEach(([cx, cy, cz, rx, ry, rz], k) => {
				const s = [z() * 6.3, z() * 6.3, z() * 6.3, z() * 6.3], uo = z(), vo = z(), ecken = [];
				for (let i = 0; i < rp.count; i++) {
					d.fromBufferAttribute(rp, i).normalize();
					const beule = 1 + 0.13 * Math.sin(d.x * 3.3 + s[0]) * Math.sin(d.y * 2.9 + s[1]) + 0.1 * Math.sin(d.z * 4.1 + s[2]) * Math.sin(d.x * 2.3 + d.y * 1.7 + s[3]);
					const x = cx + d.x * rx * beule, y = cy + d.y * ry * beule, zz = cz + d.z * rz * beule;
					n.set(d.x / rx, d.y / ry, d.z / rz).normalize(); n2.set(x, (y - 0.3) * 1.4, zz).normalize(); n.lerp(n2, 0.55).normalize();
					let tief = 0; // so tief steckt die Ecke in einer Nachbarkugel
					kugeln.forEach((o, j) => { if (j !== k) tief = Math.max(tief, 1 - Math.hypot((x - o[0]) / o[3], (y - o[1]) / o[4], (zz - o[2]) / o[5])); });
					const hell = (0.58 + 0.42 * THREE.MathUtils.smoothstep(y, 0, 0.85)) * (1 - 0.4 * Math.min(1, Math.max(0, tief) * 3));
					ecken.push({ p: [x, y, zz], n: [n.x, n.y, n.z], u: [ru.getX(i) * 2 + uo, ru.getY(i) * 2 + vo], hell, tief });
				}
				for (let i = 0; i < ecken.length; i += 3) { // Dreiecke, die ganz in einer Nachbarkugel oder im Boden stecken, sieht man nie
					const e = ecken.slice(i, i + 3);
					if (e.every(q => q.tief > 0.22) || e.every(q => q.p[1] < -0.12)) continue;
					for (const q of e) { pos.push(...q.p); nor.push(...q.n); uv.push(...q.u); col.push(q.hell, q.hell, q.hell); }
				}
			});
			const g = new THREE.BufferGeometry();
			g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
			g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
			g.userData.geteilt = true; return g;
		};
		// vier Formen für die Nähe: rund, breit und flach, aufrecht, Heckenstück (länglich in x, dicht)
		S.buschNah = [
			buschKoerper([[0, 0.42, 0, 0.72, 0.5, 0.72], [0.5, 0.3, 0.15, 0.5, 0.38, 0.5], [-0.45, 0.32, 0.3, 0.5, 0.4, 0.48], [-0.2, 0.3, -0.52, 0.52, 0.38, 0.46], [0.32, 0.3, -0.42, 0.45, 0.36, 0.45], [0.08, 0.72, 0.05, 0.45, 0.3, 0.45]], 1, 'a'),
			buschKoerper([[0, 0.3, 0, 0.7, 0.36, 0.6], [0.6, 0.26, 0.2, 0.42, 0.32, 0.42], [-0.62, 0.28, -0.1, 0.42, 0.34, 0.4], [0.1, 0.25, 0.6, 0.42, 0.3, 0.4], [-0.15, 0.27, -0.6, 0.44, 0.32, 0.4], [0.2, 0.55, -0.1, 0.4, 0.28, 0.4]], 1, 'b'),
			buschKoerper([[0, 0.4, 0, 0.55, 0.48, 0.55], [0.1, 0.78, 0.05, 0.42, 0.3, 0.42], [0.38, 0.3, -0.25, 0.4, 0.36, 0.4], [-0.4, 0.28, 0.15, 0.4, 0.34, 0.4], [-0.05, 0.3, 0.45, 0.38, 0.32, 0.36]], 1, 'c'),
			buschKoerper([[-0.85, 0.45, 0, 0.6, 0.55, 0.48], [0, 0.48, 0.03, 0.62, 0.56, 0.5], [0.85, 0.45, -0.02, 0.6, 0.55, 0.48], [-0.42, 0.3, 0.08, 0.55, 0.4, 0.52], [0.42, 0.3, -0.08, 0.55, 0.4, 0.52]], 1, 'h')];
		// zwei einfache Formen für die Ferne (alle Büsche einer Kachel in einem Zeichenaufruf): Kacheln im Umkreis buschNah und dahinter
		S.buschGeo = buschKoerper([[0, 0.4, 0, 0.85, 0.55, 0.85], [0.45, 0.3, 0.3, 0.55, 0.4, 0.55], [-0.45, 0.32, -0.25, 0.55, 0.42, 0.55], [0, 0.72, 0, 0.5, 0.3, 0.5]], 0, 'f');
		S.buschWeit = buschKoerper([[0, 0.42, 0, 0.95, 0.6, 0.95]], 0, 'w');
		// Nahe der Kamera stehen die feinen Formen aus einem Vorrat (je Form ein Zeichenaufruf, wie bei den Bäumen);
		// die einfache Form blendet sich dort aus, die feine dahinter.
		const buschFlick = nah => sh => {
			sh.uniforms.uKam = this.U.kam; sh.uniforms.uBuschNah = this.U.buschNah; sh.uniforms.uBuschFern = this.U.buschFern;
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uKam;\nuniform float uBuschNah;\nuniform float uBuschFern;')
				// weit weg schrumpfen die Büsche sanft in den Boden (letzte 22 % vor der Grenze Q.busch) statt schlagartig zu verschwinden
				.replace('#include <begin_vertex>', `#include <begin_vertex>\n${nah ? '' : '{ vec4 f0 = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); transformed *= 1.0 - smoothstep(uBuschFern * 0.78, uBuschFern, distance(f0.xz, uKam.xz)); }'}`)
				.replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 fuss = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); if (distance(fuss.xz, uKam.xz) ${nah ? '>=' : '<'} uBuschNah) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`);
		};
		S.busch = new THREE.MeshLambertMaterial({ map: T.laub, vertexColors: true }); S.busch.userData.geteilt = true;
		S.busch.onBeforeCompile = buschFlick(false); S.busch.customProgramCacheKey = () => 'busch-fern';
		S.buschFein = new THREE.MeshLambertMaterial({ map: T.laub, vertexColors: true });
		S.buschFein.onBeforeCompile = buschFlick(true); S.buschFein.customProgramCacheKey = () => 'busch-nah';
		this.buschPool = S.buschNah.map(g => { const b = new THREE.InstancedMesh(g, S.buschFein, 1400); b.count = 0; b.visible = false; b.frustumCulled = false; b.receiveShadow = true; this.scene.add(b); return b; });
		// Grasbüschel und Baumbilder: zwei gekreuzte Flächen, Normalen nach oben (gleichmäßig hell, von beiden Seiten)
		const gg = new THREE.BufferGeometry(), gp = [], gu = [], gn = [], gi = [];
		for (let k = 0; k < 2; k++) {
			const cx = k ? 0 : 0.5, cz = k ? 0.5 : 0, o = k * 4;
			gp.push(-cx, 0, -cz, cx, 0, cz, cx, 1, cz, -cx, 1, -cz); gu.push(0, 0, 1, 0, 1, 1, 0, 1); gn.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0); gi.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 2, o + 1, o, o + 3, o + 2); // beide Seiten, damit die Normale oben bleibt
		}
		gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(gu, 2)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(gn, 3)); gg.setIndex(gi);
		S.kreuzGeo = gg;
		S.gras = new THREE.MeshLambertMaterial({ map: T.gras, alphaTest: 0.3 });
		this.gras = new THREE.InstancedMesh(gg.clone(), S.gras, 9000);
		this.gras.count = 0; this.gras.frustumCulled = false; this.gras.receiveShadow = true; this.scene.add(this.gras);
		// Laterne (Altstadt-Form): Sockel, Mast, Hals, Leuchtenkopf, Dach und Spitze, alle rund um dieselbe senkrechte
		// Achse (x = z = 0) gebaut, damit der Kopf sicher mittig auf dem Mast sitzt. Der Sockel reicht 0,5 m in den Boden
		// (am Hang steht der Mast senkrecht und schwebt talseitig nicht). Achteckig und geschlossen: von jeder Seite gleich.
		const dunkel = 0x2b2e30, rohr = (oben, unten, y0, y1, hex, offen = true) => [new THREE.CylinderGeometry(oben, unten, y1 - y0, 8, 1, offen).translate(0, (y0 + y1) / 2, 0), hex];
		const teile = [rohr(0.11, 0.13, -0.5, 0.55, dunkel), rohr(0.075, 0.11, 0.55, 0.7, dunkel), rohr(0.055, 0.075, 0.7, LATERNE_HOCH - 0.32, dunkel),
			rohr(0.13, 0.055, LATERNE_HOCH - 0.32, LATERNE_HOCH - 0.2, dunkel), rohr(0.21, 0.13, LATERNE_HOCH - 0.2, LATERNE_HOCH + 0.2, 0xe9e2c8, false),
			[new THREE.ConeGeometry(0.29, 0.2, 8).translate(0, LATERNE_HOCH + 0.3, 0), dunkel], rohr(0.02, 0.035, LATERNE_HOCH + 0.38, LATERNE_HOCH + 0.5, dunkel, false)];
		const lp = [], ln = [], lc = [];
		for (const [g, hex] of teile) { const n = g.index ? g.toNonIndexed() : g, c = F(hex); lp.push(...n.attributes.position.array); ln.push(...n.attributes.normal.array); for (let i = 0; i < n.attributes.position.count; i++) lc.push(c.r, c.g, c.b); }
		const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3)); lg.userData.geteilt = true;
		S.laterneGeo = lg; S.laterne = new M({ vertexColors: true, roughness: 0.6, metalness: 0.2 }); S.laterne.userData.geteilt = true;
		// Nachts glüht nur der helle Leuchtenkopf (emissive stellt tageszeit.js), der dunkle Mast bleibt dunkel.
		S.laterne.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance *= smoothstep(0.3, 0.6, vColor.g);\n#endif'); };
		S.laterne.customProgramCacheKey = () => 'laterne-kopf';
		// Laternenlicht ohne echte Lampen: ein weicher Lichtkreis am Boden und ein Leuchtpunkt am Kopf, beide nur
		// aufaddiert (kostet je Kachel zwei Zeichenaufrufe). Tags sind beide Materialien unsichtbar.
		T.schein = mal(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(0.6, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
		T.schein.wrapS = T.schein.wrapT = THREE.ClampToEdgeWrapping;
		S.lichtFleck = new THREE.MeshBasicMaterial({ map: T.schein, color: 0xffb060, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, fog: false, visible: false });
		S.lichtSchein = new THREE.PointsMaterial({ map: T.schein, color: 0xffc27a, size: 2.6, sizeAttenuation: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, visible: false });
		S.lichtFleck.userData.geteilt = S.lichtSchein.userData.geteilt = true;
		S.fleckGeo = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2); S.fleckGeo.userData.geteilt = true;
		this.baueSitzFormen();
	}
	// Parkbank (Holzlatten, Metallfüße), Bank ohne Lehne, Picknicktisch, Wartehäuschen und Haltestellenschild: je eine Form aus
	// Kästen mit Farbe je Ecke, ein gemeinsames Material ohne Bild und ohne Glühen (nachts nur vom Mond-/Himmelslicht beleuchtet).
	// Eigene Maße: Blick der sitzenden Person = +z, Füße reichen 0,3 m in den Boden (am Hang schwebt nichts).
	baueSitzFormen() {
		const S = this.S, holz = [0x9c6b3f, 0x8f6038, 0xa57446], metall = 0x2b2e30, stahl = 0x8d979b;
		const form = teile => {
			const lp = [], ln = [], lc = [];
			for (const [g, hex] of teile) { const n = g.index ? g.toNonIndexed() : g, c = F(hex); lp.push(...n.attributes.position.array); ln.push(...n.attributes.normal.array); for (let i = 0; i < n.attributes.position.count; i++) lc.push(c.r, c.g, c.b); g.dispose(); }
			const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
			geo.computeBoundingSphere(); geo.userData.geteilt = true; return geo;
		};
		// Kasten: Breite (x), Höhe (y), Tiefe (z), Mitte; kipp = Neigung um die Querachse (Lehne)
		const k = (b, h, t, x, y, z, hex, kipp = 0) => { const g = new THREE.BoxGeometry(b, h, t); if (kipp) g.rotateX(kipp); g.translate(x, y, z); return [g, hex]; };
		const fuss = (x, tief0, tief1, lehne) => { // Seitenteil einer Bank: Füße, Träger unter dem Sitz, mit Lehne auch Armlehne und Lehnenstütze
			const a = [k(0.05, SITZ_HOCH + 0.27, 0.05, x, (SITZ_HOCH - 0.33) / 2, tief1 - 0.03, metall), k(0.05, 0.04, tief1 - tief0, x, SITZ_HOCH - 0.045, (tief0 + tief1) / 2, metall)];
			if (lehne) a.push(k(0.05, 1.22, 0.05, x, 0.31, tief0 - 0.02, metall, -0.14), k(0.05, 0.2, 0.05, x, SITZ_HOCH + 0.1, tief1 - 0.03, metall), k(0.06, 0.035, tief1 - tief0 + 0.04, x, SITZ_HOCH + 0.2, (tief0 + tief1) / 2 - 0.02, metall));
			else a.push(k(0.05, SITZ_HOCH + 0.27, 0.05, x, (SITZ_HOCH - 0.33) / 2, tief0 + 0.03, metall));
			return a;
		};
		const latten = (breit, z0, z1, zahl, y = SITZ_HOCH - 0.0175) => Array.from({ length: zahl }, (_, n) => { const w = (z1 - z0) / zahl; return k(breit, 0.035, w - 0.02, 0, y, z0 + w * (n + 0.5), holz[n % 3]); });
		S.sitzGeo = {
			bank: form([...latten(1.8, -0.2, 0.22, 4), ...[0, 1, 2].map(n => k(1.8, 0.1, 0.03, 0, SITZ_HOCH + 0.2 + n * 0.135, -0.245 - n * 0.02, holz[(n + 1) % 3], -0.14)), ...fuss(-0.74, -0.2, 0.22, true), ...fuss(0.74, -0.2, 0.22, true)]),
			bankOhne: form([...latten(1.6, -0.2, 0.2, 4), ...fuss(-0.64, -0.2, 0.2, false), ...fuss(0.64, -0.2, 0.2, false)]),
			tisch: form([...latten(1.8, -0.38, 0.38, 4, 0.75), ...latten(1.8, -0.8, -0.52, 2), ...latten(1.8, 0.52, 0.8, 2),
				...[-0.62, 0.62].flatMap(x => [k(0.07, 0.07, 1.6, x, SITZ_HOCH - 0.07, 0, holz[1]), k(0.07, 1.06, 0.07, x, 0.2, -0.27, holz[1], 0.2), k(0.07, 1.06, 0.07, x, 0.2, 0.27, holz[1], -0.2), k(0.07, 0.06, 0.7, x, 0.7, 0, holz[1])])]),
			// Wartehäuschen 3,5 × 1,5 m, vorn offen: Pflasterplatte, vier Pfosten, Rückwand und Seiten (unten Blech, oben helle Scheibe), Dach, Bank
			haus: form([k(3.7, 0.36, 1.8, 0, -0.14, 0, 0x9a9790), ...[-1.69, 1.69].flatMap(x => [k(0.08, 2.6, 0.08, x, 1.0, -0.72, metall), k(0.08, 2.6, 0.08, x, 1.0, 0.6, metall)]),
				k(3.3, 0.8, 0.04, 0, 0.55, -0.72, 0x5f6e74), k(3.3, 1.2, 0.03, 0, 1.55, -0.72, 0xb4c9d0), k(3.3, 0.05, 0.05, 0, 0.95, -0.72, metall),
				...[-1.69, 1.69].flatMap(x => [k(0.04, 0.8, 1.24, x, 0.55, -0.06, 0x5f6e74), k(0.03, 1.2, 1.24, x, 1.55, -0.06, 0xb4c9d0)]),
				k(3.8, 0.09, 1.95, 0, 2.34, 0.05, 0x3a3f42, 0.05), k(3.8, 0.12, 0.05, 0, 2.3, 1.0, 0x2f6b3c),
				...latten(2.5, -0.56, -0.2, 3), ...[-1.1, 0, 1.1].map(x => k(0.05, SITZ_HOCH + 0.1, 0.05, x, SITZ_HOCH / 2 - 0.08, -0.38, stahl))]),
			// Haltestellenschild: Mast, gelbe Scheibe mit grünem Rand und grünem H (beidseitig, quer zur Straße), Fahrplankasten
			schild: form([[new THREE.CylinderGeometry(0.03, 0.03, 3.0, 8).translate(0, 1.2, 0), stahl],
				[new THREE.CylinderGeometry(0.27, 0.27, 0.02, 20).rotateZ(Math.PI / 2).translate(0, 2.42, 0), 0x1f7a3a], [new THREE.CylinderGeometry(0.225, 0.225, 0.034, 20).rotateZ(Math.PI / 2).translate(0, 2.42, 0), 0xf2c200],
				k(0.044, 0.24, 0.045, 0, 2.42, -0.075, 0x1f7a3a), k(0.044, 0.24, 0.045, 0, 2.42, 0.075, 0x1f7a3a), k(0.044, 0.045, 0.15, 0, 2.42, 0, 0x1f7a3a),
				k(0.05, 0.42, 0.32, 0.03, 1.45, 0, 0xe8e8e2), k(0.06, 0.46, 0.36, 0.02, 1.45, 0, metall)]),
		};
		S.sitz = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 }); S.sitz.userData.geteilt = true;
	}
	// Sitzgelegenheiten einer Kachel: je Art ein Sammelgitter (höchstens 5 Zeichenaufrufe, meist 0–2), Sitzpunkte für
	// sitzplaetzeImUmkreis(), Sperrflächen für blockiert() (klein: Bank, Tisch, Wände des Wartehäuschens; Schild = Mast).
	baueSitze(t, liste) {
		t.sitze = [];
		if (!liste || !liste.length) return;
		const w = this, m = new THREE.Matrix4(), q = new THREE.Quaternion(), ort = new THREE.Vector3(), eins = new THREE.Vector3(1, 1, 1);
		t.sitzGitter = [];
		SITZ_ART.forEach((A, art) => {
			const da = liste.filter(s => s[3] === art && !this.blockiert(s[0], s[1], 0.3)); // nicht in Häuser, Sonderbauten oder geparkte Autos
			if (!da.length) return;
			const g = new THREE.InstancedMesh(this.S.sitzGeo[A.name], this.S.sitz, da.length);
			da.forEach((s, n) => {
				const x = s[0], z = s[1], r = s[2] * Math.PI / 180, sin = Math.sin(r), cos = Math.cos(r);
				let y = this.hoehe(x, z);
				if (art === 3) for (const [a, b] of [[-1.7, -0.7], [1.7, -0.7], [-1.7, 0.7], [1.7, 0.7]]) y = Math.max(y, this.hoehe(x + a * cos + b * sin, z - a * sin + b * cos) - 0.12); // Platte am Hang nicht eingraben
				m.compose(ort.set(x, y, z), q.setFromAxisAngle(OBEN, r), eins); g.setMatrixAt(n, m);
				for (const [a, b, gedreht] of A.sitze) t.sitze.push({ x: x + a * cos + b * sin, y: y + SITZ_HOCH + (art === 3 ? 0.04 : 0), z: z - a * sin + b * cos, richtung: Math.atan2(gedreht ? -sin : sin, gedreht ? -cos : cos), art: A.art, geschaetzt: !!s[4] });
				if (art === 4) t.staemme.push([x, z]);
				for (const [x0, z0, x1, z1, hoch] of A.sperre) {
					const ring = [];
					for (const [a, b] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) ring.push(x + a * cos + b * sin, z - a * sin + b * cos);
					const box = [Math.min(ring[0], ring[2], ring[4], ring[6]), Math.min(ring[1], ring[3], ring[5], ring[7]), Math.max(ring[0], ring[2], ring[4], ring[6]), Math.max(ring[1], ring[3], ring[5], ring[7])];
					const eintrag = { f: [ring], box, oben: y + hoch, kachel: t.nr, sitz: A.name };
					for (let cx = Math.floor((box[0] - 2) / 20); cx <= Math.floor((box[2] + 2) / 20); cx++) for (let cz = Math.floor((box[1] - 2) / 20); cz <= Math.floor((box[3] + 2) / 20); cz++) {
						const key = cx + ',' + cz; if (!w.zellen.has(key)) w.zellen.set(key, []); w.zellen.get(key).push(eintrag); t.zellen.add(key);
					}
				}
			});
			g.castShadow = true; g.receiveShadow = true; g.computeBoundingSphere();
			t.sitzGitter.push(g); this.ziel.add(g);
		});
	}

	// ---------- Boden: Gelände der Kachel, darauf das Luftbild mit feiner Körnung ----------
	baueBoden(t, stufe) {
		const mat = new THREE.MeshStandardMaterial({ color: 0x747a55, roughness: 1, side: THREE.DoubleSide });
		// Auf Augenhöhe ist das Luftbild weich. Nahe der Kamera kommt deshalb Detail je Material darüber (boden_detail.js:
		// Gras, Asphalt, Kies, Acker, Fels/Kalk aus den Rastern der Kachel bzw. der Farbe); auf niedrig/minimal nur die alte feine Körnung.
		// Das Luftbild liefert weiter die Farbe, das Detail nur Helligkeit. In der Ferne bleibt das Luftbild, wie es ist.
		const un = { maske: { value: this.U.leer.value }, richt: { value: this.U.leerR.value }, ort: { value: new THREE.Vector2(t.i * this.K, t.j * this.K) }, feldV: { value: new THREE.Vector2(t.feldV?.[0] || 0, t.feldV?.[1] || 0) }, hatR: { value: 0 } };
		t.bodenU = un;
		mat.onBeforeCompile = sh => {
			sh.uniforms.uDetail = this.U.detail; sh.uniforms.uKorn = this.U.korn; sh.uniforms.uDet = this.U.det; sh.uniforms.uWinter = this.U.winter; sh.uniforms.uRausch = this.U.rausch;
			sh.uniforms.uMaske = un.maske; sh.uniforms.uRicht = un.richt; sh.uniforms.uOrt = un.ort; sh.uniforms.uFeldV = un.feldV; sh.uniforms.uHatRicht = un.hatR;
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWelt;').replace('#include <project_vertex>', '#include <project_vertex>\nvWelt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + SHADER_KOPF).replace('#include <map_fragment>', SHADER_KORN);
		};
		mat.customProgramCacheKey = () => 'boden-detail';
		(t.bild || this.ladeBodenbild(t.i, t.j)).then(bild => { // seit hole() unterwegs, meist schon fertig
			if (!bild) return;
			if (t.weg || this.kacheln.get(t.nr) !== t) { entsorgeBild(bild); return; } // Kachel ist schon wieder weg
			mat.map = bild; mat.color.set(0xffffff); mat.needsUpdate = true;
			this.felder?.bild(t, bild); // der Bewuchs der Felder nimmt seine Farbe aus demselben Luftbild
		});
		const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.receiveShadow = true; m.userData.gelaende = true; m.name = 'gelaende';
		t.boden = m; this.formeBoden(t, stufe);
		this.ziel.add(m);
	}
	// Materialmaske der Kachel (nur mittel/hoch): Belag, Gras, Acker aus den vorhandenen Rastern, siehe boden_detail.js
	baueBodenMaske(t) {
		if (!(this.Q.detail > 0) || !t.bodenU) return;
		const r = baueMaske(t, this.K, this.felder); if (!r) return;
		t.maskeTex = r.maske; t.bodenU.maske.value = r.maske;
		if (r.richtung) { t.richtTex = r.richtung; t.bodenU.richt.value = r.richtung; t.bodenU.hatR.value = 1; }
	}
	// Gelände-Gitter der Kachel in der gewünschten Feinheit (jeder stufe-te Höhenpunkt), mit Schürze am Rand,
	// damit zwischen fein und grob gezeichneten Nachbarn keine Ritzen aufgehen.
	formeBoden(t, stufe) {
		const K = this.K, sch = this.index.schritt, N = this.nH, n = (N - 1) / stufe + 1, x0 = t.i * K, z0 = t.j * K, h = t.h;
		const rand = 4 * n, pos = new Float32Array((n * n + rand) * 3), nor = new Float32Array((n * n + rand) * 3), uv = new Float32Array((n * n + rand) * 2), idx = [];
		const hh = (a, b) => h[Math.max(0, Math.min(N - 1, b)) * N + Math.max(0, Math.min(N - 1, a))] / 100;
		for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
			const o = b * n + a, ga = a * stufe, gb = b * stufe;
			pos[o * 3] = x0 + ga * sch; pos[o * 3 + 1] = hh(ga, gb) - 0.08; pos[o * 3 + 2] = z0 + gb * sch;
			const nx = (hh(ga - 1, gb) - hh(ga + 1, gb)) / (2 * sch), nz = (hh(ga, gb - 1) - hh(ga, gb + 1)) / (2 * sch), l = Math.hypot(nx, 1, nz);
			nor[o * 3] = nx / l; nor[o * 3 + 1] = 1 / l; nor[o * 3 + 2] = nz / l;
			uv[o * 2] = ga / (N - 1); uv[o * 2 + 1] = 1 - gb / (N - 1);   // Bild oben = Norden
		}
		for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) { const o = b * n + a; idx.push(o, o + n, o + 1, o + 1, o + n, o + n + 1); }
		let k = n * n;
		const schuerze = (von, dreh) => { // Randpunkte verdoppeln und nach unten ziehen
			const start = k;
			for (let s = 0; s < n; s++) {
				const o = von(s);
				pos[k * 3] = pos[o * 3]; pos[k * 3 + 1] = pos[o * 3 + 1] - 3; pos[k * 3 + 2] = pos[o * 3 + 2];
				nor[k * 3] = nor[o * 3]; nor[k * 3 + 1] = nor[o * 3 + 1]; nor[k * 3 + 2] = nor[o * 3 + 2]; uv[k * 2] = uv[o * 2]; uv[k * 2 + 1] = uv[o * 2 + 1];
				if (s) { const a = von(s - 1), c = start + s - 1; if (dreh) idx.push(a, c, o, o, c, k); else idx.push(a, o, c, o, k, c); }
				k++;
			}
		};
		schuerze(s => s, false); schuerze(s => (n - 1) * n + s, true); schuerze(s => s * n, true); schuerze(s => s * n + n - 1, false);
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
		t.boden.geometry.dispose(); t.boden.geometry = g; t.stufe = stufe;
	}

	// ---------- Häuser ----------
	baueHaeuser(haeuser) {
		const S = this.S;
		try { entzerreHaeuser(haeuser); } catch (e) { console.warn('entzerreHaeuser', e); }
		const putz = new Sammler(), fach = new Sammler(), klinker = new Sammler(), bruch = new Sammler(), bretter = new Sammler(), dach0 = new Sammler(), schiefer = new Sammler(), oeff = new Sammler(), stein = new Sammler();
		const sockelFarbe = F(0x77736c), klinkerSockel = F(0x6f4a3c);
		// Ausbau der Häuser je Stufe (FEINHEIT.haus): 0 nur Texturen · 1 + Feinteile (`det`), Biber-/Kiesdächer · 2 + Rahmen mit Tiefe, Läden, Fallrohre
		const HS = this.Q.haus || 0, det = HS >= 1 ? new Sammler() : null, zellenN = new Map(), biber = HS >= 1 ? new Sammler() : null, kies = HS >= 1 ? new Sammler() : null;
		const kam = this.camera.position, wahlZ = (r, liste) => liste[Math.floor(r() * liste.length)];
		for (const h of haeuser) {
			ZK.s = h.id;
			const z = zufall(h.id), wahl = liste => liste[Math.floor(z() * liste.length)];
			// Feinteile nah an Wänden und Fenstern: je Zelle von 62,5 m ein eigenes Gitter, damit nur die Umgebung der Kamera gezeichnet wird
			const detN = det ? (() => { const mx = h.m ? h.m[0] : h.w.length ? h.w[0].o[0] : 0, mz = h.m ? h.m[1] : h.w.length ? h.w[0].o[1] : 0, ci = Math.floor(mx / 62.5), cj = Math.floor(mz / 62.5), k = ci + ',' + cj; if (!zellenN.has(k)) zellenN.set(k, { s: new Sammler(), x: (ci + 0.5) * 62.5, z: (cj + 0.5) * 62.5 }); return zellenN.get(k).s; })() : null;
			const zw = zufall(h.id + 'fenster'), zh = zufall(h.id + 'haus'); // eigener Zufall für alles Neue (Variation, Feinteile): lässt die übrige Stadt unverändert
			// Hausart aus den Daten: f Fachwerk · p Putz · k Klinker · g Garage · n Nebenbau · s Scheune · h Halle · c Kirche · m Mauer
			const art = h.t || (h.a < 28 ? 'n' : h.a < 48 && h.h < 3.6 ? 'g' : 'p');
			const klein = art === 'n', garage = art === 'g', istFach = art === 'f', halle = art === 'h', scheune = art === 's', kirche = art === 'c';
			const holzSchuppen = klein && z() < 0.45;
			// eigener Zufall fürs Nachtlicht (verändert die übrige Stadt nicht): jedes vierte Haus bleibt ganz dunkel
			const zl = zufall(h.id + 'licht'), hausHell = zl() < 0.25 ? 0 : 0.2 + zl() * 0.45;
			const bruchHaus = art === 'b', istBruch = bruchHaus || art === 'c';   // Naturstein-/Kalkbruchsteinhaus (Huy/Harzvorland, Ole 15.12.2026); Kirchen (c) ebenfalls Naturstein
			const ziel = istFach ? fach : istBruch ? bruch : art === 'k' ? klinker : (halle || scheune || holzSchuppen) ? bretter : putz;
			const palettenFarbe = istBruch ? wahl(BRUCH) : istFach ? wahl(GEFACH) : art === 'k' ? wahl(KLINKER) : halle ? wahl(BLECH) : (scheune || holzSchuppen) ? wahl(HOLZ) : kirche ? wahl(STEIN) : (klein || garage) ? wahl(NEBEN) : wahl(PUTZ);
			// gemessene Wandfarbe aus Straßenfotos (Feld wf = "rrggbb", von baue_stadt.py schon aufgehellt), sonst die Palette
			const wandFarbe = (h.wf ? F(parseInt(h.wf, 16)) : palettenFarbe).clone().multiplyScalar(0.93 + zh() * 0.1); // jedes Haus ein wenig anders getönt
			const zufallsDach = h.a > 600 ? F(0x6d6d70) : wahl(DACH);
			// echte Dachfarbe aus dem Luftbild, etwas aufgehellt (das Ziegelmuster dunkelt ab)
			// Dachmuster nach Luftbild-Farbe: rot/braun/orange = Ziegel, dunkel oder grau = Schiefer (nur ab Stufe mittel; sonst überall Ziegel)
			const dunkel = h.c && (h.c[0] + h.c[1] + h.c[2]) / 3 < 105 || h.c && Math.max(...h.c) - Math.min(...h.c) < 26;
			// Ziegelart: dunkel/grau → Schiefer; steile Dächer (ab ca. 42°) meist Biberschwanz (Fachwerk und Kirchen immer), flachere Tonpfanne (nur ab Stufe mittel Biber)
			let steilNy = 1; for (const fl of h.d) steilNy = Math.min(steilNy, fl.n[1]);
			const biberDach = HS >= 1 && !(dunkel && this.Q.korn >= 50) && (steilNy < 0.74 && (istFach || kirche || zh() < 0.55) || steilNy < 0.9 && zh() < 0.12);
			const dach = dunkel && this.Q.korn >= 50 ? schiefer : biberDach ? biber : dach0;
			const dachFarbe = (h.c ? new THREE.Color().setRGB(h.c[0] / 255, h.c[1] / 255, h.c[2] / 255, THREE.SRGBColorSpace).multiplyScalar(1.25) : zufallsDach).clone().multiplyScalar(0.92 + zh() * 0.16);
			// Farben der Feinteile (nur mit `det`)
			const farben = det ? {
				bank: istFach ? F(0x5a4330) : F(wahlZ(zh, [0xb9b2a4, 0xa8a193, 0xc8c2b4])), rahmen: h.rah ? F(parseInt(h.rah, 16)) : F(0xf0eee6).multiplyScalar(0.9 + zh() * 0.1), // h.rah / h.lad: feste Farben je Haus (Steintorstraße, Oles Fotos)
				laden: h.lad ? F(parseInt(h.lad, 16)) : HS >= 2 && !istFach && (art === 'p' || art === 'k' || bruchHaus) && zh() < (bruchHaus ? 0.7 : 0.3) ? F(wahlZ(zh, [0x3f5a47, 0x6a4a33, 0x7a2f2a, 0x2f4a63, 0xe8e4da])) : null,
				stufe: F(0xa09a8d), gewaende: F(wahlZ(zh, [0xd8d2c4, 0xb9b2a4, 0x8a8478])),
				rinne: F(wahlZ(zh, [0x8d9193, 0x8d9193, 0x5a463a, 0x4d5155])), brett: istFach ? F(0x3d2c1f) : F(wahlZ(zh, [0xe9e6dd, 0xe9e6dd, 0x4a3a2c, 0x4d5155])),
				first: dachFarbe.clone().multiplyScalar(0.62), attika: F(0xb5b2aa).multiplyScalar(0.9 + zh() * 0.1),
			} : null;
			const gesims = det && art === 'p' && zh() < 0.35, sockelFach = istFach && zh() < 0.75;
			// die längste Wand bekommt die Haustür bzw. das Tor
			// (w.ni = Innenwand einer Durchfahrt, werkzeug/durchfahrten.py: keine Tür, keine Fenster)
			let laengste = null; for (const w of h.w) if (!w.ni && w.e - w.u > 1.9 && (!laengste || w.b > laengste.b)) laengste = w;
			if (garage) { laengste = null; for (const w of h.w) if (!w.ni && w.e - w.u > 1.9 && w.b > 2.5 && (!laengste || w.b < laengste.b)) laengste = w; }

			// Frei stehende Mauer (Art m, z. B. Parkmauer): schlichter Körper aus den Stücken h.mk = [x, z, Krone, …] – Deckfläche
			// und Seiten bis unter das Gelände, ohne Dach, Fenster, Tür, Sockel (h.w und h.d sind bei Mauern leer).
			if (h.mk) {
				const fuss = h.mu - this.h0 - 1.5, sf = F(0xd6cdb8), df = F(0xc4baa4); // Kalkstein hell statt dunkelgrau (Ole 15.12.2026: Mauern im Harz/Huy weiß-beige)
				for (const p of h.mk) {
					const n = p.length / 3, basis = stein.n;
					for (let i = 0; i < n; i++) stein.ecke(p[i * 3], p[i * 3 + 2] - this.h0, p[i * 3 + 1], 0, 1, 0, 0, 0, df);
					for (let i = 1; i < n - 1; i++) stein.dreieck(basis, basis + i, basis + i + 1);
					for (let i = 0; i < n; i++) {
						const j = (i + 1) % n, ax = p[i * 3], az = p[i * 3 + 1], bx = p[j * 3], bz = p[j * 3 + 1], l = Math.hypot(bx - ax, bz - az);
						if (l < 0.01) continue;
						const nx = -(bz - az) / l, nz = (bx - ax) / l, e = (x, y, z) => stein.ecke(x, y, z, nx, 0, nz, 0, 0, sf);
						stein.viereck(e(ax, fuss, az), e(bx, fuss, bz), e(bx, p[j * 3 + 2] - this.h0, bz), e(ax, p[i * 3 + 2] - this.h0, az));
					}
				}
			}
			for (const [wi, w] of h.w.entries()) {
				if (ZDEBUG) ZK.s = h.id + ' W' + wi + ' wand u' + w.u.toFixed(1) + ' b' + w.b.toFixed(1) + (w._oben ? ' _oben' : '') + (w._z ? ' _z' + w._z : '');
				const ox = w.o[0], oz = w.o[1], rx = w.r[0], rz = w.r[1], nx = w.n[0], nz = w.n[1];
				const hoch = Math.max(0.1, w.e - w.u), breit = Math.max(0.01, w.b);
				let stock = Math.max(1, Math.round(hoch / 2.75)); while (stock > 1 && hoch / stock < 2.5) stock--; const stockH = hoch / stock; // nie niedriger als 2,5 m je Geschoss (sonst winzige Fenster, Figur wirkt riesig)
				const kacheln = Math.max(1, Math.round(breit / 4.8));
				const basis = ziel.n, mass = ziel === klinker ? 2.0 : ziel === bruch ? 1.7 : ziel === bretter ? 1.6 : 2.5;
				// 15.12.2026 (Auftrag 11, Z-Fighting): Nur Wände am Boden werden 1,5 m unter das Gelände verlängert. Giebel und obere Wandteile (Basis weit über dem Gelände)
				// wurden mitverlängert und lagen dadurch 1,5 m tief in der Wand darunter, in genau derselben Ebene: flackernde Giebel an fast jedem Haus.
				const bodenWand = w.u - h.g < 1.2 && !w._oben;
				// Z-Fighting (Auftrag 11): Früher wurden die Fußecken der Wandfläche 1,5 m nach unten gezogen. Hat die Fläche knapp über dem Fuß eine Ecke (Torbogen-Öffnung bei Durchfahrten,
				// Absatz), verzerrt das die Dreiecke so, dass sie sich überlappen (zwei Lagen derselben Wand). Jetzt bleibt die Fläche, wie sie ist, und der Fuß unter dem Gelände ist ein eigener senkrechter Streifen je Fußkante.
				let nahOben = false; if (Z11 && bodenWand) for (let i = 1; i < w.p.length; i += 2) { const dy = w.p[i] - w.u; if (dy >= 0.02 && dy < 0.6) { nahOben = true; break; } }   // nur solche Flächen (Ecke knapp über dem Fuß) bekommen den Fuß als Streifen
				const tiefer = bodenWand && !nahOben;
				for (let i = 0; i < w.p.length; i += 2) {
					const u = w.p[i], y = w.p[i + 1], unten = tiefer && y - w.u < 0.02;
					const tu = istFach ? u / breit * kacheln : u / mass, tv = istFach ? (y - w.u) / stockH : (y - w.u) / mass;
					ziel.ecke(ox + rx * u, y - this.h0 - (unten ? 1.5 : 0), oz + rz * u, nx, 0, nz, tu, tv, wandFarbe, y - w.u - (unten ? 1.5 : 0));
				}
				for (let i = 0; i < w.t.length; i += 3) ziel.dreieck(basis + w.t[i], basis + w.t[i + 1], basis + w.t[i + 2]);
				if (nahOben) {
					const np = w.p.length / 2;
					for (let i = 0; i < np; i++) {
						const j = (i + 1) % np, ui = w.p[i * 2], yi = w.p[i * 2 + 1], uj = w.p[j * 2], yj = w.p[j * 2 + 1];
						if (yi - w.u >= 0.02 || yj - w.u >= 0.02 || Math.abs(ui - uj) < 0.02) continue;
						const E = (u, y, dh) => ziel.ecke(ox + rx * u, y - this.h0 - dh, oz + rz * u, nx, 0, nz, istFach ? u / breit * kacheln : u / mass, istFach ? (y - w.u - dh) / stockH : (y - w.u - dh) / mass, wandFarbe, y - w.u - dh);
						const a = E(ui, yi, 0), b = E(uj, yj, 0), c = E(uj, yj, 1.5), d = E(ui, yi, 1.5);
						// Vorderseite nach außen: (b − a) × (d − a) · n
						const bx = rx * (uj - ui), bz = rz * (uj - ui), dy = -1.5, kx = -(bz * dy) * 1, kz = bx * dy; // (bx,0,bz) × (0,dy,0) = (−bz·dy, 0, bx·dy)
						if (kx * nx + kz * nz >= 0) ziel.viereck(a, b, c, d); else ziel.viereck(a, d, c, b);
					}
				}
				if (klein || hoch < 2.1 || breit < 1.5 || w.ni) continue;

				// Öffnungen liegen 4 cm vor der Wand
				const vor = 0.045, y0 = w.u - this.h0;
				// Liegt der Punkt (u, y über Wandfuß) wirklich auf der Wandfläche? (Giebel und schräge Wände)
				const aufWand = (u, y) => {
					let drin = false; const yy = y + w.u;
					for (let i = 0, j = w.p.length - 2; i < w.p.length; j = i, i += 2) {
						const au = w.p[i], ay = w.p[i + 1], bu = w.p[j], by = w.p[j + 1];
						if ((ay > yy) !== (by > yy) && u < (bu - au) * (yy - ay) / (by - ay) + au) drin = !drin;
					}
					return drin;
				};
				// Breitenstücke [u0, u1] der Wandfläche in der absoluten Höhe yy (Gerade durch das Wandpolygon, gerade/ungerade Kreuzungen): wo die Wand wirklich steht
				const spannen = yy => {
					const xs = [], P = w.p;
					for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const au = P[i], ay = P[i + 1], bu = P[j], by = P[j + 1]; if ((ay > yy) !== (by > yy)) xs.push((bu - au) * (yy - ay) / (by - ay) + au); }
					xs.sort((a2, b2) => a2 - b2); const r = [];
					for (let k = 0; k + 1 < xs.length; k += 2) if (xs[k + 1] - xs[k] > 0.05) r.push([xs[k], xs[k + 1]]);
					return r;
				};
				const belegtF = []; // schon gesetzte Öffnungen dieser Wand [u0, u1, y0, y1]: gemessene Fenster (oe) liegen manchmal in einem gemessenen Tor, zwei Öffnungen übereinander flackern (Auftrag 11)
				// Sockel nur dort, wo die Wand bis zum Fuß UND bis 40 cm Höhe reicht (zerschnittene Wandstücke, deren Fuß eine andere Wand übernommen hat, tragen keinen Sockel: zwei Sockel in einer Ebene flackern)
				const sockelSpannen = () => { const a = spannen(w.u + 0.02), b = spannen(w.u + 0.4), r = []; for (const [a0, a1] of a) for (const [b0, b1] of b) { const lo = Math.max(a0, b0), hi = Math.min(a1, b1); if (hi - lo > 0.05) r.push([lo, hi]); } return r; };
				const feld = (uMitte, yUnten, b, hh, spalte, zeile, ton = WEISS) => {
					// Fenster (obere Bildzeile) bekommen eine Licht-Klasse 0…4 für die Nacht: als Versatz um 2 je Klasse
					const klasse = zeile === 0 && !kirche && zl() < hausHell ? 1 + Math.floor(zl() * 4) : 0;
					// Bildfelder (4 × 2): Fenster weiß/Fachwerk/Gardine/Rollladen, Tür Holz/Garagentor/weiß/dunkel – Auswahl mit eigenem Zufall
					const r = zw(); let sp = spalte;
					if (zeile === 0 && spalte === 0) sp = r < 0.18 ? 2 : r < 0.26 ? 3 : 0; else if (zeile === 1 && spalte === 0) sp = r < 0.3 ? 2 : r < 0.45 ? 3 : 0;
					const tn = ton === WEISS ? (g => ({ r: g, g, b: g }))(0.84 + zw() * 0.16) : ton; // Glas und Rahmen leicht unterschiedlich hell
					const u0 = uMitte - b / 2, u1 = uMitte + b / 2, tx = sp * 0.25 + klasse * 2, ty = 1 - zeile * 0.5;
					if (ZDEBUG) ZK.s = h.id + ' W' + wi + ' feld';
					const rand = 0.12; // Öffnung nur setzen, wenn sie samt Rand ganz auf der Wand liegt
					if (!aufWand(u0 - rand, yUnten + 0.05) || !aufWand(u1 + rand, yUnten + 0.05) || !aufWand(u0 - rand, yUnten + hh + rand) || !aufWand(u1 + rand, yUnten + hh + rand)) return;
					if (Z11) { const r0 = uMitte - b / 2 - 0.04, r1 = uMitte + b / 2 + 0.04, q0 = yUnten - 0.04, q1 = yUnten + hh + 0.04; if (belegtF.some(q => r0 < q[1] && r1 > q[0] && q0 < q[3] && q1 > q[2])) return; belegtF.push([r0, r1, q0, q1]); }
					const p = (u, y, tu, tv) => oeff.ecke(ox + rx * u + nx * vor, y0 + y, oz + rz * u + nz * vor, nx, 0, nz, tu, tv, tn);
					// Reihenfolge so, dass die Vorderseite nach außen zeigt
					oeff.viereck(p(u1, yUnten, tx + 0.002, ty - 0.496), p(u0, yUnten, tx + 0.248, ty - 0.496), p(u0, yUnten + hh, tx + 0.248, ty - 0.004), p(u1, yUnten + hh, tx + 0.002, ty - 0.004));
					if (detN && !(zeile === 1 && sp === 1)) { // Fensterbank, Rahmen, Läden bzw. Türstufe und Gewände (nicht bei Garagen-/Scheunentoren)
						const P = [ox + rx * uMitte, y0 + yUnten, oz + rz * uMitte];
						if (zeile === 0) fensterTeile(detN, P, [rx, rz], [nx, nz], b, hh, farben, HS >= 2 || !!h.lad, HS >= 2 || !!h.lad); // Häuser mit h.lad (Steintorstraße): Rahmen und Läden schon ab Mittel
						else tuerTeile(detN, P, [rx, rz], [nx, nz], b, hh, farben, HS >= 2);
					}
				};
				if (garage) { if (w === laengste) feld(breit / 2, 0, Math.min(2.5, breit - 0.5), Math.min(2.1, hoch - 0.2), 1, 1); continue; }
				if (scheune || halle) { // ein großes Tor, sonst geschlossene Wände
					if (w === laengste) feld(breit / 2, 0, Math.min(halle ? 4.2 : 3.4, breit - 1), Math.min(halle ? 3.8 : 3.2, hoch - 0.3), 1, 1, scheune ? F(0x8a6a4a) : WEISS);
					continue;
				}
				if ((!istFach || sockelFach) && !bruchHaus && breit > 1.2) { // dunkler Sockel (liegt im Putz-Gitter, damit er keinen eigenen Zeichenaufruf braucht); Fachwerk: Steinsockel
					const sf = art === 'k' ? klinkerSockel : istFach ? F(0x8a8578) : sockelFarbe;
					const p = (u, y) => putz.ecke(ox + rx * u + nx * 0.02, y0 + y, oz + rz * u + nz * 0.02, nx, 0, nz, u / 2, y / 2, sf);
					if (ZDEBUG) ZK.s = h.id + ' W' + wi + ' sockel';
					// Z-Fighting (Auftrag 11): nur über der Wandfläche, die es wirklich gibt (zerschnittene/überdeckte Wandstücke trugen den Sockel sonst in voller Breite doppelt)
					for (const [u0, u1] of (Z11 ? sockelSpannen() : [[0, breit]])) {
						putz.viereck(p(u1, -1.5), p(u0, -1.5), p(u0, 0.45), p(u1, 0.45));
						if (detN) band(detN, [ox + rx * (u0 + u1) / 2, y0 + 0.45, oz + rz * (u0 + u1) / 2], [rx, rz], [nx, nz], u1 - u0, 0.045, 0.055, sf.clone().multiplyScalar(1.3)); // vorstehende Sockelkante
					}
				}
				if (ZDEBUG) ZK.s = h.id + ' W' + wi + ' gesims';
				if (gesims && stock > 1 && !w.oe && breit > 5) { // Geschossgesims zwischen den Stockwerken (Putzhäuser, etwa jedes dritte)
					for (let g2 = 1; g2 < stock; g2++) {
						const yy = g2 * stockH; if (!aufWand(0.2, yy) || !aufWand(breit - 0.2, yy)) continue;
						for (const [u0, u1] of (Z11 ? spannen(w.u + yy) : [[0, breit]])) band(det, [ox + rx * (u0 + u1) / 2, y0 + yy - 0.08, oz + rz * (u0 + u1) / 2], [rx, rz], [nx, nz], u1 - u0, 0.16, 0.05, wandFarbe.clone().multiplyScalar(1.06));
					}
				}
				if (w.oe) { // gemessene Fenster, Türen, Tore dieser Wand (aus eigenen Fahrtbildern, werkzeug/fahrvideo_seg.py): [Mitte, Unterkante, Breite, Höhe, Art 0/1/2]
					for (const [u, yu, b, hh, art] of w.oe) feld(u, yu, b, hh, art === 0 ? (istFach ? 1 : 0) : art === 2 ? 1 : 0, art === 0 ? 0 : 1);
				}
				if (kirche) { // hohe, schmale Fenster in einer Reihe
					const plaetze = Math.max(1, Math.round(breit / 4.5));
					for (let k = 0; k < plaetze; k++) feld((k + 0.5) * breit / plaetze, Math.min(2.2, hoch * 0.25), 1.0, Math.min(4.2, hoch * 0.5), 0, 0);
					continue;
				}
				const gefach = breit / (kacheln * 4);
				const plaetze = istFach ? Math.floor(breit / gefach + 0.01) : Math.max(1, Math.round(breit / 2.7));
				const platzB = breit / plaetze;
				const tuerPlatz = w === laengste ? Math.floor(plaetze / 2) : -1;
				for (let s = 0; s < stock; s++) for (let k = 0; k < plaetze; k++) {
					if (istFach && (k % 4 === 0 || k % 4 === 3)) { if (!(s === 0 && k === tuerPlatz)) continue; } // Gefache mit Strebe bleiben zu
					const mitte = (k + 0.5) * platzB;
					// Wand mit gemessenen Öffnungen: Geschosse, in denen gemessene Fenster stehen, bekommen kein Standardraster; Tür/Tor nur, wenn dort nichts gemessen ist
					if (w.oe && (s === 0 && k === tuerPlatz ? w.oe.some(o => Math.abs(o[0] - mitte) < platzB / 2 + o[2] / 2 && o[1] < 2) : w.oe.some(o => o[4] === 0 && o[1] < (s + 1) * stockH && o[1] + o[3] > s * stockH))) continue;
					if (s === 0 && k === tuerPlatz) { feld(mitte, 0, Math.min(1.05, platzB - 0.2), Math.min(2.1, stockH - 0.25), 0, 1); continue; }
					if (!istFach && z() < 0.1) continue; // hin und wieder eine Lücke
					const fb = istFach ? Math.min(0.82, platzB - 0.3) : Math.min(1.1, platzB - 0.7), fh = Math.min(istFach ? 1.05 : 1.35, stockH - 1.25);
					if (fb < 0.45 || fh < 0.5) continue;
					feld(mitte, s * stockH + (istFach ? stockH * 0.44 : 0.95), fb, fh, istFach ? 1 : 0, 0);
				}
			}
			if (ZDEBUG) ZK.s = h.id + ' dach';
			for (const fl of h.d) {
				const eben = fl.n[1] > 0.985, flachD = eben && kies, zielD = flachD ? kies : dach, basis = zielD.n;
				let farbe = flachD ? (h.c ? dachFarbe : F(0xe0ddd5)) : eben && !h.c ? F(0x8a8a8c) : dachFarbe; // Kiesdach ohne Luftbildfarbe: helles Grau
				if (HS >= 1) farbe = farbe.clone().multiplyScalar(0.97 + zh() * 0.06); // jede Dachfläche einen Hauch anders
				for (let i = 0, j = 0; i < fl.p.length; i += 3, j += 2) {
					if (flachD) zielD.ecke(fl.p[i], fl.p[i + 1] - this.h0, fl.p[i + 2], fl.n[0], fl.n[1], fl.n[2], fl.p[i] / 2.5, fl.p[i + 2] / 2.5, farbe);
					else zielD.ecke(fl.p[i], fl.p[i + 1] - this.h0, fl.p[i + 2], fl.n[0], fl.n[1], fl.n[2], eben ? 0.004 : fl.uv[j] / 1.25, eben ? 0.996 : fl.uv[j + 1] / 1.25, farbe);
				}
				for (let i = 0; i < fl.t.length; i += 3) zielD.dreieck(basis + fl.t[i], basis + fl.t[i + 1], basis + fl.t[i + 2]);
			}
			if (ZDEBUG) ZK.s = h.id + ' dachTeile';
			if (det && h.d.length) { // Rinnen, Stirn- und Ortgangbretter, Firstkappen, Attika; Schornstein auf dem längsten First; Fallrohr
				const r = dachTeile(det, h, this.h0, { farben, attika: !klein && !garage && h.a >= 90 });
				if ((art === 'p' || art === 'f' || art === 'k' || bruchHaus) && h.a > 55 && zh() < 0.5 && r.firste.length) {
					const f1 = r.firste.reduce((a2, b2) => b2.l > a2.l ? b2 : a2);
					if (f1.l > 2.4) schornstein(det, f1, 0.3 + zh() * 0.4, zh() < 0.6 ? F(wahlZ(zh, [0xa5553b, 0x9a4d38, 0xb0624a])) : F(0xe3ded2), F(0x8d8b86));
				}
				if (HS >= 2 && r.traufe && !klein) fallrohr(detN, r.traufe, h.g - this.h0 + 0.12, farben.rinne);
			}
			// für Zusammenstöße und Kamera vormerken
			let box = [Infinity, Infinity, -Infinity, -Infinity];
			for (const ring of h.f) for (let i = 0; i < ring.length; i += 2) { box[0] = Math.min(box[0], ring[i]); box[1] = Math.min(box[1], ring[i + 1]); box[2] = Math.max(box[2], ring[i]); box[3] = Math.max(box[3], ring[i + 1]); }
			const eintrag = { f: h.f, box, oben: h.g - this.h0 + h.h + 4, kachel: this.akt.nr };
			for (let cx = Math.floor((box[0] - 2) / 20); cx <= Math.floor((box[2] + 2) / 20); cx++) for (let cz = Math.floor((box[1] - 2) / 20); cz <= Math.floor((box[3] + 2) / 20); cz++) {
				const k = cx + ',' + cz; if (!this.zellen.has(k)) this.zellen.set(k, []); this.zellen.get(k).push(eintrag); this.akt.zellen.add(k);
			}
		}
		this.ziel.add(Object.assign(putz.gitter(S.putz, true, true), { name: 'hausPutz' }), fach.gitter(S.fach, true, true), klinker.gitter(S.klinker, true, true), bruch.gitter(S.bruch, true, true), bretter.gitter(S.bretter, true, true),
			dach0.gitter(S.dach, true, true), schiefer.gitter(S.schiefer, true, true), oeff.gitter(S.oeff, true, false), stein.gitter(S.mauer, true, true));
		if (det) { // Biber- und Kiesdächer (je ein eigener Zeichenaufruf) und die Feinteile (nur in der Nähe sichtbar, pflege())
			const dm = det.gitter(S.putz, true, false), ab = this.abstand(this.akt, kam.x, kam.z);
			dm.name = 'hausDetail'; dm.visible = dm.visible && ab < this.Q.hausWeit; this.akt.hausDetail = dm;
			this.akt.hausDetailNah = [...zellenN.values()].map(c => { const m = c.s.gitter(S.putz, true, false); m.name = 'hausDetailNah'; const o = { m, x: c.x, z: c.z, h: 62 }; m.visible = m.visible && this.hausNah(o, kam.x, kam.z); this.ziel.add(m); return o; });
			this.ziel.add(biber.gitter(S.biber, true, true), kies.gitter(S.flach, true, true), dm);
		}
	}

	// ---------- Straßen, Wege, Wasser ----------
	// Punkte entlang einer Linie (höchstens alle `teil` Meter), mit Richtung und zurückgelegtem Weg.
	linie(p, teil = 4, ys = null) {
		const pkt = [];
		for (let i = 0; i < p.length - 2; i += 2) {
			const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], teile = Math.max(1, Math.ceil(Math.hypot(dx, dz) / teil));
			for (let t = 0; t < teile; t++) pkt.push({ x: p[i] + dx * t / teile, z: p[i + 1] + dz * t / teile, y: ys ? ys[i / 2] + (ys[i / 2 + 1] - ys[i / 2]) * t / teile : 0 });
		}
		pkt.push({ x: p[p.length - 2], z: p[p.length - 1], y: ys ? ys[ys.length - 1] : 0 });
		let weg = 0;
		for (let i = 0; i < pkt.length; i++) {
			const a = pkt[Math.max(0, i - 1)], c = pkt[Math.min(pkt.length - 1, i + 1)], q = pkt[i];
			let dx = c.x - a.x, dz = c.z - a.z; const l = Math.hypot(dx, dz) || 1;
			q.dx = dx / l; q.dz = dz / l;
			if (i) weg += Math.hypot(q.x - pkt[i - 1].x, q.z - pkt[i - 1].z);
			q.weg = weg;
		}
		return pkt;
	}
	// Höhen quer zur Linie: Mitte und beide Außenränder aufs Gelände legen (am Hang gilt die höhere Seite, damit
	// nichts im Boden versinkt), dazwischen gerade verbinden. Danach liefert q.h(o) die Höhe im Abstand o (links > 0).
	lege(pkt, aussen) {
		for (const q of pkt) {
			const t = this.akt, ym = this.hoeheT(t, q.x, q.z);
			// am Hang gilt die höhere Seite, aber höchstens 0,6 m über der Mitte (sonst schwebt die Straße an Böschungen und Wegenden bis zu 3 m hoch)
			q.al = Math.min(Math.max(this.hoeheT(t, q.x - q.dz * aussen / 2, q.z + q.dx * aussen / 2), ym), ym + 0.6);
			q.ar = Math.min(Math.max(this.hoeheT(t, q.x + q.dz * aussen / 2, q.z - q.dx * aussen / 2), ym), ym + 0.6);
			q.aussen = aussen;
		}
	}
	// Ein Streifen entlang der Linie zwischen den Abständen oA (links davon) und oB, mit Höhenzuschlag hA / hB.
	// frei(x, z) → false unterbricht den Streifen (z. B. Gehweg an einer Einmündung). normal = 0 oben, ±1 Bordsteinkante.
	streifen(s, pkt, oA, hA, oB, hB, farbe, kachel, quer = null, frei = null, normal = 0) {
		let vorher = -1; const om = (oA + oB) / 2;
		for (const q of pkt) {
			if (frei && !frei(q.x - q.dz * om, q.z + q.dx * om)) { vorher = -1; continue; }
			const hoch = o => q.fest ? q.y : q.ar + (q.al - q.ar) * (o + q.aussen / 2) / q.aussen;
			const nx = normal * q.dz, nz = -normal * q.dx, ny = normal ? 0 : 1;
			const a = s.ecke(q.x - q.dz * oA, hoch(oA) + hA + 0.05, q.z + q.dx * oA, nx, ny, nz, quer ? quer[0] : oA / kachel, q.weg / kachel, farbe);
			s.ecke(q.x - q.dz * oB, hoch(oB) + hB + 0.05, q.z + q.dx * oB, nx, ny, nz, quer ? quer[1] : oB / kachel, q.weg / kachel, farbe);
			if (vorher >= 0) s.idx.push(vorher, a, vorher + 1, vorher + 1, a, a + 1);
			vorher = a;
		}
	}
	// Welcher Belag? Erst die Angabe aus OpenStreetMap, sonst nach Wegart und Lage (Altstadt = Kopfsteinpflaster).
	belag(w) {
		const o = w.o || '';
		if (o === 'plattenweg') return 'plattenweg'; // gesetzt über WEG_KORREKTUR in werkzeug/baue_stadt.py
		// OSM surface=concrete:lanes = zwei Betonspuren mit Gras dazwischen (Plattenweg); auf Hauptstraßen gilt es als Asphalt
		if (o === 'concrete:lanes' && !['primary', 'secondary', 'tertiary'].includes(w.k)) return 'plattenweg';
		if (['sett', 'cobblestone', 'unhewn_cobblestone'].includes(o)) return 'kopf';
		if (o === 'concrete:plates' || o === 'plates') return 'betonplatte'; // Betonplatten mit Fugen
		if (o.startsWith('paving_stones')) return 'pflaster';
		if (['asphalt', 'concrete', 'paved', 'concrete:lanes'].includes(o)) return 'asphalt';
		if (['compacted', 'gravel', 'fine_gravel', 'pebblestone'].includes(o)) return 'schotter';
		if (['ground', 'dirt', 'grass', 'unpaved', 'earth', 'mud'].includes(o)) return 'feldweg';
		const alt = Math.hypot(w.p[0] - this.altstadt[0], w.p[1] - this.altstadt[1]) < 400;
		// Ohne Belag-Angabe: Kopfstein nur in den kleinen Gassen der Altstadt (Spielstraße, Zufahrt, Fußgängerzone);
		// normale Wohnstraßen sind auch dort Teerstraßen (Wunsch 04.12.2026)
		if (FAHR.includes(w.k)) return alt && w.k === 'living_street' ? 'kopf' : 'asphalt';
		if (w.k === 'service') return alt ? 'kopf' : 'asphalt';
		if (w.k === 'cycleway') return 'asphalt';
		if (w.k === 'pedestrian') return alt ? 'kopf' : 'pflaster';
		if (w.k === 'footway' || w.k === 'steps') return w.io ? 'pflaster' : 'schotter';
		return w.k === 'track' && w.tt && w.tt <= 2 ? 'schotter' : 'feldweg'; // track, path; tracktype grade1/2 ohne Belagangabe = fest (Schotter), sonst Feldweg
	}

	// Belag-Code für die Fahrphysik aus dem gezeichneten Belag
	belagCode(w, art) {
		if (art === 'feldweg') return w.o === 'grass' || (w.tt || 0) >= 5 ? BEL.GRASWEG : BEL.FELDWEG;
		return { asphalt: BEL.ASPHALT, kopf: BEL.KOPF, pflaster: BEL.PFLASTER, betonplatte: BEL.PFLASTER, schotter: BEL.SCHOTTER, plattenweg: BEL.PLATTENWEG }[art] || BEL.ASPHALT;
	}
	// Ein Rasterknoten (Belag, Höhe) einer beliebigen Kachel: eigene Kachel im Bau, fertige Nachbarkachel direkt, sonst vorgemerkt
	fgNode(ti, tj, ix, iz, code, hy) {
		const t = this.akt, K = this.K, n = iz * FGN + ix;
		if (ti === t.i && tj === t.j) { t.fgB[n] = code; t.fgH[n] = hy; return; }
		const nn = nr(ti, tj), N = this.kacheln.get(nn);
		if (N && N.fgY) { N.fgB[n] = code; N.fgY[n] = Math.round((hy - (this.hoeheT(N, ti * K + ix * FG, tj * K + iz * FG) - SICHT)) * 100); return; }
		this.fgWartend ||= new Map(); let W = this.fgWartend.get(nn);
		if (!W) { if (this.fgWartend.size > 24) this.fgWartend.delete(this.fgWartend.keys().next().value); W = { B: new Uint8Array(FGN * FGN), H: new Float32Array(FGN * FGN) }; this.fgWartend.set(nn, W); }
		W.B[n] = code; W.H[n] = hy;
	}
	// Fahrfläche in das Untergrund-Raster der Kachel schreiben (gleiche Höhenformel wie streifen(): was man sieht, ist das, worauf man fährt).
	fgSpur(pkt, oA, hA, oB, hB, code, frei) {
		const t = this.akt, K = this.K, x0 = t.i * K, z0 = t.j * K, om = (oA + oB) / 2, br = Math.abs(oA - oB);
		const no = Math.max(1, Math.ceil(br / 0.6));
		for (let k = 0; k < pkt.length - 1; k++) {
			const q = pkt[k], r = pkt[k + 1];
			if (frei && (!frei(q.x - q.dz * om, q.z + q.dx * om) || !frei(r.x - r.dz * om, r.z + r.dx * om))) continue;
			const l = Math.hypot(r.x - q.x, r.z - q.z), nl = Math.max(1, Math.ceil(l / 0.6));
			for (let a = 0; a <= nl; a++) {
				const f = a / nl, px = q.x + (r.x - q.x) * f, pz = q.z + (r.z - q.z) * f;
				let dx = q.dx + (r.dx - q.dx) * f, dz = q.dz + (r.dz - q.dz) * f; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
				for (let c = 0; c <= no; c++) {
					const o = oA + (oB - oA) * c / no, wx = px - dz * o, wz = pz + dx * o;
					const hq = qq => qq.fest ? qq.y : qq.ar + (qq.al - qq.ar) * (o + qq.aussen / 2) / qq.aussen;
					const hy = hq(q) + (hq(r) - hq(q)) * f + hA + (hB - hA) * (c / no) + 0.05;
					const ti = Math.floor(wx / K), tj = Math.floor(wz / K);
					if (Math.abs(ti - t.i) > 1 || Math.abs(tj - t.j) > 1) continue;
					const ix = Math.min(FGN - 1, Math.max(0, Math.round((wx - ti * K) / FG))), iz = Math.min(FGN - 1, Math.max(0, Math.round((wz - tj * K) / FG)));
					this.fgNode(ti, tj, ix, iz, code, hy);
					// Knoten am Kachelrand gibt es in beiden Nachbarkacheln (Spalte/Zeile 200 = Spalte/Zeile 0 der nächsten): beide beschreiben
					const ex = ix === 0 ? -1 : ix === FGN - 1 ? 1 : 0, ez = iz === 0 ? -1 : iz === FGN - 1 ? 1 : 0;
					if (ex) this.fgNode(ti + ex, tj, ex > 0 ? 0 : FGN - 1, iz, code, hy);
					if (ez) this.fgNode(ti, tj + ez, ix, ez > 0 ? 0 : FGN - 1, code, hy);
					if (ex && ez) this.fgNode(ti + ex, tj + ez, ex > 0 ? 0 : FGN - 1, ez > 0 ? 0 : FGN - 1, code, hy);
				}
			}
		}
	}

	baueWege(d) {
		const S = this.S, t = this.akt, K = this.K;
		const W = this.fgWartend?.get(t.nr); // Wegstücke der Nachbarkacheln, die in diese Kachel hineinragen
		if (W) this.fgWartend.delete(t.nr);
		t.fgB = W ? W.B : new Uint8Array(FGN * FGN); t.fgH = W ? W.H : new Float32Array(FGN * FGN); // Untergrund-Raster (am Ende von baueWege in Höhenversätze umgerechnet)
		const G = { asphalt: new Sammler(), kopf: new Sammler(), pflaster: new Sammler(), schotter: new Sammler(), feldweg: new Sammler(), plattenweg: new Sammler(), betonplatte: new Sammler(), saum: new Sammler() };
		const strich = new Sammler(), wasser = new Sammler();
		const weiss = WEISS, grau = F(0xd8d8d8), bord = F(0xb9b6ae), hell = F(0xd0d0d0);
		// Fahrbahnen dieser Kachel und der Nachbarn: dort enden Gehweg und Bordstein (Einmündungen bleiben frei)
		const bahnen = [];
		for (let i = t.i - 1; i <= t.i + 1; i++) for (let j = t.j - 1; j <= t.j + 1; j++) {
			const n = this.kacheln.get(nr(i, j)); if (!n || !n.wege) continue;
			for (const w of n.wege) if (FAHR.includes(w.k)) bahnen.push(w);
		}
		const aufFahrbahn = (x, z, selbst) => {
			for (const w of bahnen) {
				if (w === selbst.w || selbst.weiter.has(w)) continue;
				const p = w.p, r = w.b / 2 - 0.15;
				for (let i = 0; i < p.length - 2; i += 2) {
					const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, l2 = dx * dx + dz * dz || 1;
					const f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
					if (Math.abs(x - ax - dx * f) < r && Math.abs(z - az - dz * f) < r && Math.hypot(x - ax - dx * f, z - az - dz * f) < r) return true;
				}
			}
			return false;
		};
		// Fortsetzungen desselben Straßenzugs (stoßen am Ende an und laufen fast geradeaus weiter) zählen nicht als Einmündung
		const fortsetzungen = w => {
			const aus = new Set(), p = w.p, n = p.length;
			const enden = [[p[0], p[1], p[2] - p[0], p[3] - p[1]], [p[n - 2], p[n - 1], p[n - 2] - p[n - 4], p[n - 1] - p[n - 3]]];
			for (const v of bahnen) {
				if (v === w) continue;
				const q = v.p, m = q.length;
				for (const [ex, ez, rx, rz] of enden) for (const [fx, fz, sx, sz] of [[q[0], q[1], q[2] - q[0], q[3] - q[1]], [q[m - 2], q[m - 1], q[m - 2] - q[m - 4], q[m - 1] - q[m - 3]]]) {
					if (Math.abs(ex - fx) > 0.05 || Math.abs(ez - fz) > 0.05) continue;
					const cos = Math.abs(rx * sx + rz * sz) / ((Math.hypot(rx, rz) || 1) * (Math.hypot(sx, sz) || 1));
					if (cos > 0.62) aus.add(v);
				}
			}
			return aus;
		};
		let lauf = 0;
		for (const w of d.wege) {
			const eps = Z11 ? (lauf++ % 7) * 0.004 : (lauf++ % 40) * 0.0006; // unterschiedliche Höhe gegen Flimmern an Kreuzungen: 4 mm Stufen (vorher 0,6 mm, in 30 m nicht mehr aufgelöst), höchstens 2,4 cm wie zuvor
			const art = this.belag(w), s = G[art], b = w.b;
			if (art === 'plattenweg') { // zwei Betonplatten-Spuren mit Gras in der Mitte und am Rand; kein Gehweg, kein Bordstein
				const pkt = this.linie(w.p, 4), halb = PLATTENWEG.breit / 2; this.lege(pkt, PLATTENWEG.breit);
				this.streifen(s, pkt, halb, -0.01 + eps, -halb, -0.01 + eps, weiss, 6, [0, 1]); this.fgSpur(pkt, halb, -0.01 + eps, -halb, -0.01 + eps, BEL.PLATTENWEG, null);
				continue;
			}
			if (FAHR.includes(w.k)) {
				const gehweg = !!w.io && w.k !== 'unclassified' && w.k !== 'living_street';
				const pkt = this.linie(w.p, 4); this.lege(pkt, gehweg ? b + 3.7 : b + 1.2);
				const kachel = art === 'kopf' ? 1.6 : 4;
				this.streifen(s, pkt, b / 2, 0.02 + eps, -b / 2, 0.02 + eps, weiss, kachel);
				const code = this.belagCode(w, art);
				if (gehweg) {
					// Bordstein (7 cm hoch, heller Stein) und Gehweg aus Platten auf beiden Seiten; an Einmündungen unterbrochen
					const selbst = { w, weiter: fortsetzungen(w) }, frei = (x, z) => !aufFahrbahn(x, z, selbst);
					const platte = art === 'kopf' ? G.kopf : G.pflaster, pf = art === 'kopf' ? F(0xc9c4ba) : grau, pk = art === 'kopf' ? 1.6 : 2;
					for (const seite of [1, -1]) {
						const i0 = seite * b / 2, i1 = seite * (b / 2 + 0.16), i2 = seite * (b / 2 + 1.75);
						if (seite > 0) {
							this.streifen(G.pflaster, pkt, i0, 0.09, i0, 0.02, bord, 2, [0.02, 0.06], frei, 1);
							this.streifen(G.pflaster, pkt, i1, 0.09, i0, 0.09, bord, 2, [0.02, 0.06], frei);
							this.streifen(platte, pkt, i2, 0.075, i1, 0.085, pf, pk, null, frei);
							this.fgSpur(pkt, i2, 0.075, i0, 0.09, BEL.PFLASTER, frei);
						} else {
							this.streifen(G.pflaster, pkt, i0, 0.02, i0, 0.09, bord, 2, [0.02, 0.06], frei, -1);
							this.streifen(G.pflaster, pkt, i0, 0.09, i1, 0.09, bord, 2, [0.02, 0.06], frei);
							this.streifen(platte, pkt, i1, 0.085, i2, 0.075, pf, pk, null, frei);
							this.fgSpur(pkt, i0, 0.09, i2, 0.075, BEL.PFLASTER, frei);
						}
					}
				} else if (art === 'asphalt') { // außerorts: schmales Bankett aus Schotter und Gras
					this.streifen(G.schotter, pkt, b / 2 + 0.55, -0.01, b / 2, 0.02, F(0x9c9a84), 2);
					this.streifen(G.schotter, pkt, -b / 2, 0.02, -b / 2 - 0.55, -0.01, F(0x9c9a84), 2);
				}
				this.fgSpur(pkt, b / 2, 0.02 + eps, -b / 2, 0.02 + eps, code, null);
				if (art === 'asphalt' && (w.k === 'secondary' || w.k === 'primary' || w.k === 'tertiary')) {
					this.leitlinie(strich, w.p, pkt);
					if (!gehweg) { // Randlinien
						this.streifen(strich, pkt, b / 2 - 0.18, 0.03, b / 2 - 0.3, 0.03, weiss, 1);
						this.streifen(strich, pkt, -b / 2 + 0.3, 0.03, -b / 2 + 0.18, 0.03, weiss, 1);
					}
				}
				continue;
			}
			const pkt = this.linie(w.p, 4); this.lege(pkt, b);
			if (w.k !== 'steps') this.fgSpur(pkt, b / 2, 0, -b / 2, 0, this.belagCode(w, art), null);
			if (art === 'feldweg') { const ue = w.k === 'path' ? 0.25 : 0.9; this.streifen(s, pkt, b / 2 + ue, -0.01 + eps, -b / 2 - ue, -0.01 + eps, w.k === 'path' ? F(0xcfc3a8) : weiss, 3, w.k === 'path' ? [0.27, 0.41] : [0, 1]); } // 15.12.: breiter, weicher Rand
			if ((art === 'feldweg' || art === 'schotter') && w.k !== 'steps') { // Wegsaum: weicher Übergang ins Gelände (14.12.)
				const r0 = b / 2 + (art === 'feldweg' ? 0.45 : -0.15), r1 = r0 + (art === 'feldweg' ? 0.9 : 1.1), fs = art === 'feldweg' ? SAUM_ERDE : SAUM_SCHOTTER;
				this.streifen(G.saum, pkt, r0, -0.015 + eps, r1, -0.02 + eps, fs, 3, [0, 1]);
				this.streifen(G.saum, pkt, -r0, -0.015 + eps, -r1, -0.02 + eps, fs, 3, [0, 1]);
			}
			else if (art === 'asphalt') this.streifen(s, pkt, b / 2, 0.0 + eps, -b / 2, 0.0 + eps, w.k === 'service' ? hell : F(0xc8c8c8), 4);
			else this.streifen(s, pkt, b / 2, 0.0 + eps, -b / 2, 0.0 + eps, art === 'schotter' ? SCHOTTER_TON : weiss, art === 'kopf' ? 1.6 : art === 'betonplatte' ? 4 : 2);
		}
		// Bäche und Gräben: dunkles Ufer, darin glänzendes Wasser. Die Höhe kommt aus den Daten (unter Brücken
		// hindurch); liegt das gezeichnete Gelände nur knapp darüber, wird das Wasser angehoben, damit man es sieht.
		const ufer = F(0x5d6048);
		for (const g of d.wasser) {
			const pkt = this.linie(g.p, 3, g.y);
			for (const q of pkt) { const gel = this.hoehe(q.x, q.z); q.fest = true; q.y = gel > q.y && gel - q.y < 0.9 ? gel - 0.05 : q.y + 0.08; }
			this.streifen(G.schotter, pkt, g.b / 2 + 0.7, -0.03, -g.b / 2 - 0.7, -0.03, ufer, 2);
			this.streifen(wasser, pkt, g.b / 2, -0.01, -g.b / 2, -0.01, weiss, 5);
		}
		for (const f of d.teiche || []) { // Teiche: ebene Wasserfläche
			const basis = wasser.n;
			for (let i = 0; i < f.p.length; i += 2) wasser.ecke(f.p[i], f.y + 0.05, f.p[i + 1], 0, 1, 0, f.p[i] / 5, f.p[i + 1] / 5, weiss);
			for (let i = 0; i < f.t.length; i += 3) wasser.dreieck(basis + f.t[i], basis + f.t[i + 1], basis + f.t[i + 2]);
		}
		// Raster fertig: Höhe als Versatz zum (sichtbaren) Gelände in cm ablegen
		{
			const fgY = new Int16Array(FGN * FGN), x0 = t.i * K, z0 = t.j * K;
			for (let n = 0; n < fgY.length; n++) if (t.fgB[n]) fgY[n] = Math.round((t.fgH[n] - (this.hoeheT(t, x0 + (n % FGN) * FG, z0 + ((n / FGN) | 0) * FG) - SICHT)) * 100);
			t.fgY = fgY; t.fgH = null;
		}
		this.ziel.add(G.pflaster.gitter(S.pflaster), G.schotter.gitter(S.schotter), G.saum.gitter(S.saum), G.feldweg.gitter(S.feldweg), G.plattenweg.gitter(S.plattenweg), G.betonplatte.gitter(S.betonplatte), G.kopf.gitter(S.kopf), G.asphalt.gitter(S.asphalt), strich.gitter(S.strich), wasser.gitter(S.wasser));
		// Mauern und Zäune (Hecken wachsen als Heckenstücke in baueGruen). Sie folgen dem Gelände in kurzen Stücken; eine
		// Mauer steht dabei auf der tieferen Seite und reicht 1,6 m über die höhere (Stützmauer am Hang, z. B. Parkmauer),
		// sonst versinkt sie im Hang und wirkt offen. Mauern sind Hindernisse (t.mauern → blockiert()); nur wo eine Treppe
		// (OSM highway=steps) an der Mauer beginnt oder endet, bleibt eine 2 m breite Lücke für Fußgänger.
		const mauer = new Sammler(), treppen = [];
		for (const w of d.wege) if (w.k === 'steps') treppen.push([w.p[0], w.p[1]], [w.p[w.p.length - 2], w.p[w.p.length - 1]]);
		for (const zn of d.zaeune) {
			if (zn.k === 'hedge' || zn.k === 'fence') continue; // Zäune: src/welt_zaeune.js (Zäune)
			const wand = zn.k === 'wall', [b, hh0, farbe] = wand ? [0.3, 1.6, F(0xa8a39a)] : [0.07, 1.2, F(0x6a5a48)], hh = zn.h ? Math.min(zn.h, wand ? 3 : 2.4) : hh0; // zn.h = gemessene Höhe (Fahrtbilder)
			for (let i = 0; i < zn.p.length - 2; i += 2) {
				const x0 = zn.p[i], z0 = zn.p[i + 1], l = Math.hypot(zn.p[i + 2] - x0, zn.p[i + 3] - z0) || 1, ux = (zn.p[i + 2] - x0) / l, uz = (zn.p[i + 3] - z0) / l;
				const qx = -uz * b / 2, qz = ux * b / 2;
				let stuecke = [[0, l]]; // Abschnitte (von, bis in Metern), aus denen die Treppenlücken herausgeschnitten werden
				if (wand) for (const [tx, tz] of treppen) {
					const lage = THREE.MathUtils.clamp((tx - x0) * ux + (tz - z0) * uz, 0, l);
					if (Math.hypot(x0 + ux * lage - tx, z0 + uz * lage - tz) > 1.2) continue;
					stuecke = stuecke.flatMap(([a, e]) => [[a, Math.min(e, lage - 1)], [Math.max(a, lage + 1), e]].filter(q => q[1] - q[0] > 0.05));
				}
				// Fuß und Krone an einer Stelle: Mauer = tiefste und höchste Geländehöhe quer zur Mauer (±0,6 m)
				const rand = lage => {
					const x = x0 + ux * lage, z = z0 + uz * lage, h = this.boden(x, z).y;
					if (!wand) return [x, z, h - 0.3, h + hh];
					const h1 = this.boden(x - uz * 0.6, z + ux * 0.6).y, h2 = this.boden(x + uz * 0.6, z - ux * 0.6).y;
					return [x, z, Math.min(h, h1, h2) - 0.3, Math.max(h, h1, h2) + hh];
				};
				for (const [von, bis] of stuecke) {
					const teile = Math.max(1, Math.ceil((bis - von) / (wand ? 2 : 4)));
					for (let k = 0; k < teile; k++) {
						const [ax, az, au, ao] = rand(von + (bis - von) * k / teile), [bx, bz, bu, bo] = rand(von + (bis - von) * (k + 1) / teile);
						for (const [sx, sz, n] of [[qx, qz, 1], [-qx, -qz, -1]]) {
							const e = (x, y, z) => mauer.ecke(x + sx, y, z + sz, n * qx * 2 / b, 0, n * qz * 2 / b, 0, 0, farbe);
							if (n > 0) mauer.viereck(e(ax, au, az), e(bx, bu, bz), e(bx, bo, bz), e(ax, ao, az)); else mauer.viereck(e(bx, bu, bz), e(ax, au, az), e(ax, ao, az), e(bx, bo, bz));
						}
						const o = (x, y, z, sx, sz) => mauer.ecke(x + sx, y, z + sz, 0, 1, 0, 0, 0, farbe);
						mauer.viereck(o(ax, ao, az, qx, qz), o(bx, bo, bz, qx, qz), o(bx, bo, bz, -qx, -qz), o(ax, ao, az, -qx, -qz));
						if (!wand) continue;
						for (const [x, z, u, ob, n] of [[ax, az, au, ao, -1], [bx, bz, bu, bo, 1]]) { // Stirnseiten (an Lücken und Enden sichtbar)
							const e = (sx, sz, y) => mauer.ecke(x + sx, y, z + sz, ux * n, 0, uz * n, 0, 0, farbe);
							if (n > 0) mauer.viereck(e(qx, qz, u), e(-qx, -qz, u), e(-qx, -qz, ob), e(qx, qz, ob)); else mauer.viereck(e(-qx, -qz, u), e(qx, qz, u), e(qx, qz, ob), e(-qx, -qz, ob));
						}
						t.mauern.push([ax, az, bx, bz, Math.max(ao, bo)]);
					}
				}
			}
		}
		// Treppen: Stufen aus Stein auf dem Gelände (alle 0,4 m eine), begehbar für Figuren; für Autos ist die Mauerlücke zu schmal
		const stufe = F(0xbdb7ab), wange = F(0x8d887e);
		for (const w of d.wege) {
			if (w.k !== 'steps') continue;
			for (let i = 0; i < w.p.length - 2; i += 2) {
				const x0 = w.p[i], z0 = w.p[i + 1], l = Math.hypot(w.p[i + 2] - x0, w.p[i + 3] - z0) || 1, ux = (w.p[i + 2] - x0) / l, uz = (w.p[i + 3] - z0) / l;
				const qx = -uz * w.b / 2, qz = ux * w.b / 2, teile = Math.max(1, Math.round(l / 0.4));
				for (let k = 0; k < teile; k++) {
					const ax = x0 + ux * l * k / teile, az = z0 + uz * l * k / teile, bx = x0 + ux * l * (k + 1) / teile, bz = z0 + uz * l * (k + 1) / teile;
					const ha = this.boden(ax, az).y, hb = this.boden(bx, bz).y, y = Math.max(ha, hb) + 0.04, auf = hb >= ha ? 1 : -1; // auf = 1: Treppe steigt in Laufrichtung
					const e = (x, z, s, yy, nx, ny, nz, f) => mauer.ecke(x + qx * s, yy, z + qz * s, nx, ny, nz, 0, 0, f);
					mauer.viereck(e(ax, az, 1, y, 0, 1, 0, stufe), e(bx, bz, 1, y, 0, 1, 0, stufe), e(bx, bz, -1, y, 0, 1, 0, stufe), e(ax, az, -1, y, 0, 1, 0, stufe));
					const [vx, vz] = auf > 0 ? [ax, az] : [bx, bz]; // Setzstufe an der tieferen Kante
					const v = [e(vx, vz, 1, y - 0.35, -ux * auf, 0, -uz * auf, wange), e(vx, vz, -1, y - 0.35, -ux * auf, 0, -uz * auf, wange), e(vx, vz, -1, y, -ux * auf, 0, -uz * auf, wange), e(vx, vz, 1, y, -ux * auf, 0, -uz * auf, wange)];
					if (auf > 0) mauer.viereck(v[1], v[0], v[3], v[2]); else mauer.viereck(...v);
				}
			}
		}
		this.ziel.add(mauer.gitter(S.mauer, true, true));
	}

	// Unterbrochene Mittellinie (innerorts 3 m Strich, 6 m Lücke)
	// pkt = Straßenlinie nach linie() + lege(): Die Höhe kommt aus derselben Querschnittsrechnung wie die Fahrbahn (streifen()),
	// sonst liegt der Strich im Bau (boden() kennt das Fahrflächen-Raster dieser Kachel noch nicht) 7–16 cm unter dem Asphalt und
	// verschwindet in der Nähe der Kamera (in der Ferne hilft nur der Tiefenversatz).
	leitlinie(s, p, pkt) {
		let rest = 0, weg0 = 0; const weiss = WEISS;
		// Fahrbahnmitte (Höhe wie streifen(): (ar + al) / 2 + 0,02 Fahrbahn + 0,05 Grundversatz) bei Wegstrecke `weg`, linear zwischen den Punkten
		const mitteY = weg => {
			let k = 0; while (k < pkt.length - 2 && pkt[k + 1].weg < weg) k++;
			const a = pkt[k], c = pkt[k + 1], f = c.weg > a.weg ? Math.min(1, Math.max(0, (weg - a.weg) / (c.weg - a.weg))) : 0;
			return (a.ar + a.al) / 2 + ((c.ar + c.al) / 2 - (a.ar + a.al) / 2) * f + 0.02 + 0.05;
		};
		for (let i = 0; i < p.length - 2; i += 2) {
			const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
			for (let t = rest; t < l - 3; t += 9) {
				const q = (tt, seite) => { const x = ax + ux * tt - uz * 0.06 * seite, z = az + uz * tt + ux * 0.06 * seite; return s.ecke(x, mitteY(weg0 + tt) + 0.035, z, 0, 1, 0, 0, 0, weiss); };
				s.viereck(q(t, 1), q(t + 3, 1), q(t + 3, -1), q(t, -1));
			}
			rest = (9 - ((l - rest) % 9)) % 9;
			weg0 += l;
		}
	}

	// ---------- Bäume: Modelle laden, flache Baumbilder für die Ferne daraus zeichnen ----------
	async ladeBaeume() {
		const arten = []; // { art: 'laub' | 'birke' | 'nadel', breite, hw, teile: [{ geo, mat, blatt }] }
		const L = THREE.MeshLambertMaterial;
		if (this.index.modelle && new URLSearchParams(location.search).get('baeume') !== 'einfach') { // ?baeume=einfach erzwingt die Ersatz-Bäume (zum Prüfen)
			try {
				const gltf = await new GLTFLoader().loadAsync('daten/stadt/modelle/baeume.glb');
				for (const knoten of gltf.scene.children) {
					const teile = [];
					knoten.traverse(o => {
						if (!o.isMesh) return;
						const blatt = o.material.alphaTest > 0 || /leaves/i.test(o.material.name);
						if (o.material.map) { o.material.map.anisotropy = 4; o.material.map.userData.geteilt = true; }
						teile.push({ geo: o.geometry, blatt, mat: new L({ map: o.material.map, alphaTest: blatt ? 0.5 : 0, side: blatt ? THREE.DoubleSide : THREE.FrontSide }) });
					});
					if (teile.length) arten.push({ art: knoten.userData.art || 'laub', breite: knoten.userData.breite || 0.35, teile });
				}
			} catch (e) { console.warn('Baummodelle nicht ladbar, es werden einfache Bäume gebaut', e); arten.length = 0; }
		}
		if (!arten.length) { // Ersatz: Stamm und Krone aus einfachen Körpern
			const stamm = () => new THREE.CylinderGeometry(0.018, 0.03, 0.45, 6).translate(0, 0.225, 0);
			const rinde = new L({ color: 0x5b4634 });
			const klump = (liste) => { const p = [], n = []; for (const g of liste) { const u = g.index ? g.toNonIndexed() : g; p.push(...u.attributes.position.array); n.push(...u.attributes.normal.array); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; };
			for (let v = 0; v < 2; v++) arten.push({ art: 'laub', breite: 0.3, teile: [{ geo: stamm(), mat: rinde }, { blatt: true, mat: new L({ color: 0xb9d28a }), geo: klump([new THREE.IcosahedronGeometry(0.3, 1).translate(0, 0.62, 0), new THREE.IcosahedronGeometry(0.22, 1).translate(v ? 0.12 : -0.1, 0.8, 0.05), new THREE.IcosahedronGeometry(0.2, 1).translate(v ? -0.14 : 0.15, 0.55, -0.08)]) }] });
			arten.push({ art: 'nadel', breite: 0.2, teile: [{ geo: stamm(), mat: rinde }, { blatt: true, mat: new L({ color: 0x8fb07a }), geo: klump([new THREE.ConeGeometry(0.24, 0.45, 8).translate(0, 0.42, 0), new THREE.ConeGeometry(0.18, 0.4, 8).translate(0, 0.66, 0), new THREE.ConeGeometry(0.11, 0.3, 8).translate(0, 0.86, 0)]) }] });
		}
		for (const a of arten) { // halbe Breite des Modells (für das Baumbild)
			let hw = 0.1;
			for (const t of a.teile) { t.geo.computeBoundingBox(); const b = t.geo.boundingBox; hw = Math.max(hw, -b.min.x, b.max.x, -b.min.z, b.max.z); t.geo.userData.geteilt = true; t.mat.userData.geteilt = true; }
			a.hw = hw * 1.04;
		}
		this.baumArten = arten;
		this.laubArten = arten.map((a, n) => a.art === 'laub' ? n : -1).filter(n => n >= 0);
		this.birken = arten.map((a, n) => a.art === 'birke' ? n : -1).filter(n => n >= 0);
		this.nadelArten = arten.map((a, n) => a.art === 'nadel' ? n : -1).filter(n => n >= 0);
		if (!this.nadelArten.length) this.nadelArten = this.laubArten;
		// Baumbilder: jede Baumart einmal von der Seite in ein gemeinsames Bild zeichnen (4 Spalten × 2 Zeilen)
		const R = this.renderer, SP = 4, ZE = Math.max(2, Math.ceil(arten.length / SP)), zelle = 256;
		const rt = new THREE.WebGLRenderTarget(SP * zelle, ZE * zelle, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
		rt.texture.colorSpace = THREE.SRGBColorSpace; rt.texture.userData.geteilt = true;
		const sz = new THREE.Scene(); sz.add(new THREE.HemisphereLight(0xffffff, 0x8a9078, 2.2)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(-0.5, 1, 0.8); sz.add(dl);
		const alteFarbe = new THREE.Color(); R.getClearColor(alteFarbe); const altesAlpha = R.getClearAlpha(), altesZiel = R.getRenderTarget();
		R.setClearColor(0x55703a, 0); rt.scissorTest = true;
		arten.forEach((a, n) => {
			const gruppe = new THREE.Group(); for (const t of a.teile) gruppe.add(new THREE.Mesh(t.geo, t.mat)); sz.add(gruppe);
			const kam = new THREE.OrthographicCamera(-a.hw, a.hw, 1.02, -0.02, 0.1, 20); kam.position.set(0, 0, 8); kam.lookAt(0, 0, 0);
			const vx = (n % SP) * zelle, vy = Math.floor(n / SP) * zelle;
			rt.viewport.set(vx + 2, vy + 2, zelle - 4, zelle - 4); rt.scissor.set(vx, vy, zelle, zelle);
			R.setRenderTarget(rt); R.clear(); R.render(sz, kam);
			sz.remove(gruppe);
		});
		R.setRenderTarget(altesZiel); R.setClearColor(alteFarbe, altesAlpha);
		this.baumBild = rt; this.baumRaster = [SP, ZE];
		// Material der Baumbilder: wählt je Baum sein Feld im Bild und blendet sich nahe der Kamera aus (dort stehen Modelle)
		const flick = (sh, farbig) => {
			sh.uniforms.uKam = this.U.kam; sh.uniforms.uNah = this.U.nah; sh.uniforms.uBand = this.U.baumBand;
			sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float aZelle;\nuniform vec3 uKam;\nuniform float uNah;\nuniform float uBand;\nvarying float vBaumD;`)
				.replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = vec2((uv.x * 0.984 + 0.008 + mod(aZelle, ${SP}.0)) / ${SP}.0, (uv.y * 0.984 + 0.008 + floor(aZelle / ${SP}.0)) / ${ZE}.0);\n#endif`)
				.replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 fuss = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vBaumD = distance(fuss.xz, uKam.xz); if (vBaumD < uNah - uBand) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`);
			if (farbig) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uNah;\nuniform float uBand;\nvarying float vBaumD;`)
				.replace('void main() {', `void main() {\n{ float f = clamp((vBaumD - (uNah - uBand)) / uBand, 0.0, 1.0); float r = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (r >= f) discard; }`);
		};
		this.S.baumBild = new L({ map: rt.texture, alphaTest: 0.4 });
		this.S.baumBild.onBeforeCompile = sh => flick(sh, true); this.S.baumBild.customProgramCacheKey = () => 'baumbild'; this.S.baumBild.userData.geteilt = true;
		this.S.baumTiefe = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: rt.texture, alphaTest: 0.4, side: THREE.DoubleSide });
		this.S.baumTiefe.onBeforeCompile = sh => flick(sh, false); this.S.baumTiefe.customProgramCacheKey = () => 'baumtiefe'; this.S.baumTiefe.userData.geteilt = true;
		// Vorrat an echten Baummodellen rund um die Kamera (je Baumart und Teil ein Zeichenaufruf)
		// Übergang Modell ↔ Baumbild (Überblendung statt hartem Wechsel): im Band [uNah − uBand, uNah] verschwindet das Modell Punkt für Punkt
		// (Raster aus Bildschirmpunkten), das Baumbild kommt im umgekehrten Raster dazu; innerhalb steht nur das Modell, außerhalb nur das Bild.
		const nahFlick = sh => {
			sh.uniforms.uKam = this.U.kam; sh.uniforms.uNah = this.U.nah; sh.uniforms.uBand = this.U.baumBand;
			sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 uKam;\nuniform float uNah;\nvarying float vBaumD;`)
				.replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 fuss = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vBaumD = distance(fuss.xz, uKam.xz); if (vBaumD >= uNah) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`);
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uNah;\nuniform float uBand;\nvarying float vBaumD;`)
				.replace('void main() {', `void main() {\n{ float f = clamp((vBaumD - (uNah - uBand)) / uBand, 0.0, 1.0); float r = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (r < f) discard; }`);
		};
		this.pool = arten.map(a => a.teile.map(t => {
			t.mat.onBeforeCompile = nahFlick; t.mat.customProgramCacheKey = () => 'baumnah' + (t.blatt ? 'b' : 's');
			const m = new THREE.InstancedMesh(t.geo, t.mat, 320); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
			m.userData.blatt = !!t.blatt; this.scene.add(m); return m;
		}));
	}

	// Bäume und Büsche der Kachel: Lage, Höhe und Kronenbreite stammen aus den Höhendaten.
	baueGruen(d) {
		const t = this.akt, K = this.K, x0 = t.i * K, z0 = t.j * K, roh = d.baeume || [];
		const neu = roh.length && typeof roh[0] === 'number', anzahl = neu ? roh.length / 5 : roh.length;
		// je Baum: x, y, z, Höhe, Breiten-Maß, Drehung, Baumart-Nummer, Farbe (r, g, b)
		const B = t.baeume = new Float32Array(anzahl * 10);
		const bild = new THREE.InstancedMesh(this.S.kreuzGeo.clone(), this.S.baumBild, Math.max(1, anzahl));
		const feld = new Float32Array(Math.max(1, anzahl));
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), ort = new THREE.Vector3(), mass = new THREE.Vector3(), farbe = new THREE.Color();
		for (let n = 0; n < anzahl; n++) {
			const x = neu ? x0 + roh[n * 5] / 10 : roh[n][0], z = neu ? z0 + roh[n * 5 + 1] / 10 : roh[n][1];
			const zf = k => streu(Math.round(x * 10), Math.round(z * 10), k);
			if (sperrt(x, z)) { B.set([x, -1e4, z, 0.001, 0.001, 0, 0, 0, 0, 0], n * 10); m.makeScale(0, 0, 0); bild.setMatrixAt(n, m); bild.setColorAt(n, farbe.setRGB(0, 0, 0)); feld[n] = 0; continue; } // Talwiese-Bauten
			const hoch = neu ? roh[n * 5 + 2] / 10 : 5 + zf(1) * 6, radius = neu ? roh[n * 5 + 3] / 10 : 2.2 + zf(2) * 1.8, nadel = neu ? roh[n * 5 + 4] === 1 : false;
			const wahl = nadel ? this.nadelArten : (this.birken.length && hoch < 17 && zf(3) < 0.1 ? this.birken : this.laubArten);
			const v = wahl[Math.floor(zf(4) * wahl.length) % wahl.length], a = this.baumArten[v];
			// Breite: Kronenradius aus den Daten, aber im Rahmen der Wuchsform des Modells
			const sxz = THREE.MathUtils.clamp(radius / a.breite, hoch * 0.55, hoch * 1.7), y = this.hoehe(x, z) - 0.15, dreh = zf(5) * 6.283;
			// Laubfarbe: gedecktes Grün mit leichten Unterschieden von Baum zu Baum (die Modelle sind sehr hell)
			// (08.12.2026: dunkler und gedeckter, im Winter oliv; Nadelbäume dunkel. Vorher 0,5–0,7 / 0,62–0,8 / 0,36–0,5 = zu hellgelbgrün)
			const wi = 1 - GRUEN, dunkel = zf(9) < 0.2 ? 0.82 : 1; // jeder fünfte Baum dunkler (Eschen, Ahorn im Schatten)
			if (nadel) farbe.setRGB((0.26 + zf(6) * 0.06) * (1 + 0.05 * wi), (0.33 + zf(7) * 0.07) * (1 - 0.04 * wi), (0.3 + zf(8) * 0.05) * (1 - 0.04 * wi));
			else farbe.setRGB((0.31 + zf(6) * 0.1) * dunkel * (1 + 0.1 * wi), (0.38 + zf(7) * 0.09) * dunkel * (1 - 0.1 * wi), (0.38 + zf(8) * 0.08) * dunkel * (1 - 0.06 * wi));
			B.set([x, y, z, hoch, sxz, dreh, v, farbe.r, farbe.g, farbe.b], n * 10);
			q.setFromAxisAngle(OBEN, dreh);
			m.compose(ort.set(x, y - 0.02 * hoch, z), q, mass.set(a.hw * sxz * 2, hoch * 1.04, a.hw * sxz * 2));
			bild.setMatrixAt(n, m); bild.setColorAt(n, farbe); feld[n] = v;
			if (hoch >= 4) t.staemme.push([x, z]);
		}
		bild.count = anzahl; bild.geometry.setAttribute('aZelle', new THREE.InstancedBufferAttribute(feld, 1));
		bild.customDepthMaterial = this.S.baumTiefe; bild.castShadow = true; bild.receiveShadow = true;
		if (anzahl) { bild.instanceMatrix.needsUpdate = true; if (bild.instanceColor) bild.instanceColor.needsUpdate = true; bild.computeBoundingSphere(); bild.boundingSphere.radius += 30; }
		bild.visible = anzahl > 0; this.ziel.add(bild);
		// Büsche und Heckenstücke: [x, z, Höhe, Form 0 rund / 1 breit / 2 aufrecht / 3 Hecke, Winkel der Hecke]
		const bu = d.buesche || [], nb = bu.length / 3, st = [], raster = new Map();
		for (let n = 0; n < nb; n++) {
			const x = x0 + bu[n * 3] / 10, z = z0 + bu[n * 3 + 1] / 10, k = Math.floor(x / 4) + ',' + Math.floor(z / 4);
			st.push([x, z, sperrt(x, z) ? 0.01 : bu[n * 3 + 2] / 10, 0, 0]); if (!raster.has(k)) raster.set(k, []); raster.get(k).push(n);
		}
		for (const s of st) { // Stehen die Nachbarn (bis 3,3 m) in einer Reihe, ist es eine Hecke und das Stück liegt längs der Reihe
			let zahl = 1, mx = 0, mz = 0, xx = 0, zz = 0, xz = 0; const nachbarn = [[0, 0]];
			for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const n of raster.get((Math.floor(s[0] / 4) + a) + ',' + (Math.floor(s[1] / 4) + b)) || []) {
				const o = st[n], dx = o[0] - s[0], dz = o[1] - s[1];
				if (o !== s && Math.hypot(dx, dz) < 3.3) { nachbarn.push([dx, dz]); mx += dx; mz += dz; zahl++; }
			}
			const zf = k => streu(Math.round(s[0] * 10), Math.round(s[1] * 10), k);
			s[3] = Math.floor(zf(7) * 3) % 3;
			if (zahl < 3) continue;
			mx /= zahl; mz /= zahl;
			for (const [dx, dz] of nachbarn) { xx += (dx - mx) ** 2; zz += (dz - mz) ** 2; xz += (dx - mx) * (dz - mz); }
			const halb = (xx + zz) / 2, w = Math.sqrt(Math.max(0, halb * halb - (xx * zz - xz * xz)));
			if (halb - w < 0.1 * (halb + w)) { s[3] = 3; s[4] = 0.5 * Math.atan2(2 * xz, xx - zz); }
		}
		for (const zn of d.zaeune || []) { // in OpenStreetMap eingetragene Hecken: alle 2 m ein Heckenstück längs der Linie
			if (zn.k !== 'hedge') continue;
			for (let i = 0; i < zn.p.length - 2; i += 2) {
				const ax = zn.p[i], az = zn.p[i + 1], dx = zn.p[i + 2] - ax, dz = zn.p[i + 3] - az, l = Math.hypot(dx, dz), teile = Math.max(1, Math.round(l / 2));
				for (let k = 0; k < teile; k++) st.push([ax + dx * (k + 0.5) / teile, az + dz * (k + 0.5) / teile, zn.h ? Math.min(zn.h, 3.2) : 1.3, 3, Math.atan2(dz, dx)]);
			}
		}
		const nBasis = st.length; t.buschExtra = ergaenzeBuesche(this, t, st, this.Q.unter) * 11; // mehr Dichte (14.12.2026): Unterholz, Wiesen-Sträucher, Feldraine (stehen am Ende der Liste; ?dichte=aus / DICHTE.aus blendet sie wieder aus)
		{ // Sportplätze (Auftrag 19): dort keine Büsche, Hecken oder Sträucher – auch nicht die aus dem Luftbild und aus OSM
			let raus = 0, rausExtra = 0;
			for (let n = st.length - 1; n >= 0; n--) if (imRechteck(st[n][0], st[n][1])) { st.splice(n, 1); raus++; if (n >= nBasis) rausExtra++; }
			if (raus) t.buschExtra -= rausExtra * 11;
		}
		if (st.length) {
			// Grüntöne: satt, dunkel, gelblich, bläulich, hell (das Laub-Bild und die Schattierung des Körpers kommen dazu)
			const TON = [[0.3, 0.43, 0.22], [0.24, 0.38, 0.21], [0.38, 0.46, 0.2], [0.27, 0.4, 0.26], [0.34, 0.47, 0.25]].map(c => [c[0] * (1 + 0.08 * (1 - GRUEN)), c[1] * (1 - 0.08 * (1 - GRUEN)), c[2] * (1 - 0.05 * (1 - GRUEN))]); // 08.12.2026 gedeckt (vorher 0,3–0,52 / 0,5–0,7)
			const fern = new THREE.InstancedMesh(this.S.buschGeo, this.S.busch, st.length);
			// je Busch für den Vorrat der feinen Formen: x, y, z, Breite, Höhe, Tiefe, Drehung, Form, Farbe (r, g, b)
			const P = t.buschListe = new Float32Array(st.length * 11);
			st.forEach((s, n) => {
				const [x, z, hoch, form, winkel] = s, zf = k => streu(Math.round(x * 10), Math.round(z * 10), k), y = this.hoehe(x, z) - 0.15;
				const ton = TON[Math.floor(zf(4) * TON.length) % TON.length], hell = 0.88 + zf(5) * 0.26;
				const tf = s[5] || 1; farbe.setRGB((ton[0] * hell + (zf(6) - 0.5) * 0.06) * tf, ton[1] * hell * tf, (ton[2] * hell + (zf(8) - 0.5) * 0.05) * tf);
				ort.set(x, y, z);
				let dreh, breit, h, tief;
				if (form === 3) { // Hecke: längs der Reihe, schmal; Stücke überlappen (Abstand 2 m, Länge 2,9 m)
					dreh = -winkel + (zf(1) < 0.5 ? Math.PI : 0); breit = 1; h = hoch + 0.15; tief = 0.9 + zf(2) * 0.25;
					m.compose(ort, q.setFromAxisAngle(OBEN, dreh), mass.set(1.45, h, 0.62));
				} else {
					h = (hoch + 0.25) * (form === 2 ? 1.12 : 1); breit = Math.max(1.1 + zf(2) * 0.55, h * 0.6); tief = breit * (0.85 + zf(3) * 0.3); dreh = zf(1) * 6.283;
					m.compose(ort, q.setFromAxisAngle(OBEN, dreh), mass.set(breit, h * (form === 1 ? 0.85 : 1), tief));
				}
				fern.setMatrixAt(n, m); fern.setColorAt(n, farbe);
				P.set([x, y, z, breit, h, tief, dreh, form, farbe.r, farbe.g, farbe.b], n * 11);
			});
			fern.castShadow = this.Q.baumNah > 60; fern.receiveShadow = true; fern.computeBoundingSphere();
			t.buesche = fern; t.buschBasis = nBasis; t.buschVoll = st.length; this.ziel.add(fern);
		}
	}
	// Die nächsten Büsche in den feinen Formen hinstellen (die einfache Form der Kachel blendet sich dort im Shader aus).
	fuelleBuschPool() {
		if (!this.buschPool) return;
		const kam = this.camera.position, Q = this.Q, K = this.K, zaehler = [0, 0, 0, 0], treffer = [];
		let nah = Q.buschNah; const reich = nah + 6;
		for (let i = Math.floor((kam.x - reich) / K); i <= Math.floor((kam.x + reich) / K); i++) for (let j = Math.floor((kam.z - reich) / K); j <= Math.floor((kam.z + reich) / K); j++) {
			const t = this.kacheln.get(nr(i, j)); if (!t || t.zustand !== 'da' || !t.buschListe) continue;
			const P = t.buschListe;
			for (let o = 0, ende = P.length - (DICHTE.aus ? t.buschExtra || 0 : 0); o < ende; o += 11) { const dd = Math.hypot(P[o] - kam.x, P[o + 2] - kam.z); if (dd < reich) treffer.push({ P, o, dd }); }
		}
		if (treffer.length > Q.buschZahl) { // dichtes Gebüsch: nur die nächsten, der Umkreis schrumpft entsprechend
			treffer.sort((a, b) => a.dd - b.dd); treffer.length = Q.buschZahl;
			nah = Math.max(0, treffer[treffer.length - 1].dd - 6);
		}
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), ort = new THREE.Vector3(), mass = new THREE.Vector3(), farbe = new THREE.Color();
		for (const { P, o } of treffer) {
			const b = this.buschPool[P[o + 7]], n = zaehler[P[o + 7]]++;
			m.compose(ort.set(P[o], P[o + 1], P[o + 2]), q.setFromAxisAngle(OBEN, P[o + 6]), mass.set(P[o + 3], P[o + 4], P[o + 5]));
			b.setMatrixAt(n, m); b.setColorAt(n, farbe.setRGB(P[o + 8], P[o + 9], P[o + 10]));
		}
		this.U.buschNah.value = nah;
		this.buschPool.forEach((b, f) => { b.count = zaehler[f]; b.visible = zaehler[f] > 0; b.castShadow = Q.baumNah > 60; b.instanceMatrix.needsUpdate = true; if (b.instanceColor) b.instanceColor.needsUpdate = true; });
	}
	// Die nächsten Bäume als echte Modelle hinstellen; alle anderen bleiben flache Baumbilder.
	fuelleBaumPool() {
		const kam = this.camera.position, Q = this.Q, K = this.K;
		this.poolOrt.copy(kam); this.poolAlt = false;
		if (!this.pool) return;
		const zaehler = this.pool.map(() => 0);
		let nah = Q.baumNah;
		if (nah > 0) {
			const reich = nah + 6, treffer = [];
			for (let i = Math.floor((kam.x - reich) / K); i <= Math.floor((kam.x + reich) / K); i++) for (let j = Math.floor((kam.z - reich) / K); j <= Math.floor((kam.z + reich) / K); j++) {
				const t = this.kacheln.get(nr(i, j)); if (!t || t.zustand !== 'da' || !t.baeume) continue;
				const B = t.baeume;
				for (let o = 0; o < B.length; o += 10) { const dd = Math.hypot(B[o] - kam.x, B[o + 2] - kam.z); if (dd < reich) treffer.push({ B, o, dd }); }
			}
			if (treffer.length > Q.baumZahl) { // zu viele (dichter Wald): nur die nächsten, der Umkreis schrumpft entsprechend
				treffer.sort((a, b) => a.dd - b.dd); treffer.length = Q.baumZahl;
				nah = Math.max(0, treffer[treffer.length - 1].dd - 6);
			}
			const m = new THREE.Matrix4(), q = new THREE.Quaternion(), ort = new THREE.Vector3(), mass = new THREE.Vector3(), farbe = new THREE.Color();
			for (const { B, o } of treffer) {
				const v = B[o + 6], n = zaehler[v]; if (n >= 320) continue;
				zaehler[v]++;
				m.compose(ort.set(B[o], B[o + 1], B[o + 2]), q.setFromAxisAngle(OBEN, B[o + 5]), mass.set(B[o + 4], B[o + 3], B[o + 4]));
				for (const teil of this.pool[v]) { teil.setMatrixAt(n, m); teil.setColorAt(n, teil.userData.blatt ? farbe.setRGB(B[o + 7], B[o + 8], B[o + 9]) : WEISS); }
			}
		}
		this.U.nah.value = nah;
		this.pool.forEach((teile, v) => { for (const teil of teile) { teil.count = zaehler[v]; teil.visible = zaehler[v] > 0; teil.instanceMatrix.needsUpdate = true; if (teil.instanceColor) teil.instanceColor.needsUpdate = true; } });
	}

	// Grasbüschel rund um die Stelle vor der Kamera: nur wo laut Luftbild und Höhendaten Gras steht, in der Farbe des Bodens.
	fuelleGras(gx, gz) {
		const g = this.gras; if (!g) return;
		this.grasOrt.set(gx, 0, gz); this.grasAlt = false;
		const R = this.Q.gras, kam = this.camera.position;
		if (R <= 0 || kam.y - this.hoehe(kam.x, kam.z) > 40) { g.count = 0; g.visible = false; return; }
		const zelle = (R > 20 ? 0.95 : 1.05) * Math.sqrt(Math.max(1, R / 30)), K = this.K, max = Math.min(this.Q.grasZahl, 9000); // Ultra: gröberes Raster, damit der Umkreis nicht quadratisch teurer wird
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), ort = new THREE.Vector3(), mass = new THREE.Vector3(), farbe = new THREE.Color();
		let n = 0;
		for (let a = Math.floor((gx - R) / zelle); a <= Math.floor((gx + R) / zelle) && n < max; a++) for (let b = Math.floor((gz - R) / zelle); b <= Math.floor((gz + R) / zelle) && n < max; b++) {
			const x = (a + streu(a, b, 1)) * zelle, z = (b + streu(a, b, 2)) * zelle, dd = Math.hypot(x - gx, z - gz);
			if (dd > R) continue;
			const t = this.kacheln.get(nr(Math.floor(x / K), Math.floor(z / K)));
			if (!t || t.zustand !== 'da' || !t.gras) continue;
			if (this.felder?.artBei(t, x, z)) continue; // dort steht der Bewuchs des Felds (welt_felder.js)
			if (imRechteck(x, z)) continue; // Sportplatz: gemähter Rasen ohne Büschel (welt_sportplatz.js)
			const sp = Math.floor((x - t.i * K - t.grasV[0]) / 2), ze = Math.floor((z - t.j * K - t.grasV[1]) / 2);
			if (sp < 0 || ze < 0 || sp >= 125 || ze >= 125) continue;
			const wert = t.gras[ze * 125 + sp];
			if (!wert) continue;
			const klein = 1 - Math.pow(dd / R, 3), hoch = (0.16 + streu(a, b, 3) * 0.24) * klein;
			if (hoch < 0.05) continue;
			m.compose(ort.set(x, this.hoehe(x, z) - 0.09, z), q.setFromAxisAngle(OBEN, streu(a, b, 4) * 3.14), mass.set(0.75 + streu(a, b, 5) * 0.5, hoch, 0.75 + streu(a, b, 5) * 0.5));
			g.setMatrixAt(n, m);
			const hell = 1.0 + streu(a, b, 6) * 0.3;
			// Bodenfarbe aus dem Raster (3/3/2 Bit, Mitte der Stufe), gedeckt per natur(); kein Aufhellen mehr Richtung Grasgrün (war die Ursache für hellgrüne Flächen)
			const [nr_, ng_, nb_] = natur(((wert >> 5) + 0.5) / 8 * 1.05, (((wert >> 2) & 7) + 0.5) / 8 * 1.05, ((wert & 3) + 0.5) / 4 * 1.0);
			farbe.setRGB(nr_ * hell * 0.95, ng_ * hell * 0.95, nb_ * hell * 0.95, THREE.SRGBColorSpace);
			g.setColorAt(n, farbe); n++;
		}
		g.count = n; g.visible = n > 0; g.instanceMatrix.needsUpdate = true; if (g.instanceColor) g.instanceColor.needsUpdate = true;
	}

	// Laterne umfahren: kippt in Fahrtrichtung (sin, cos = Richtung des Autos) um den Fuß auf den Boden, Licht aus, kein Hindernis mehr.
	// Gilt nur bei mir (nicht über das Netz); lädt die Kachel neu, steht sie wieder.
	faelleLaterne(s, sin, cos, vonNetz = false) {
		const info = s[2]; if (!info?.laterne || info.um) return; info.um = true;
		if (!vonNetz) this.merkeUm('l', s[0], s[1], sin, cos);
		const { t, n } = info; if (!t.masten) return;
		const y = this.hoehe(s[0], s[1]), m = new THREE.Matrix4(), q = new THREE.Quaternion();
		const achse = new THREE.Vector3(cos, 0, -sin).normalize();   // waagerecht, quer zur Fahrtrichtung
		q.setFromAxisAngle(achse, Math.PI / 2 - 0.06);                 // fast flach, liegt auf dem Leuchtenkopf
		m.compose(new THREE.Vector3(s[0], y + 0.12, s[1]), q, new THREE.Vector3(1, 1, 1));
		t.masten.setMatrixAt(n, m); t.masten.instanceMatrix.needsUpdate = true; t.masten.computeBoundingSphere();
		if (t.fleck) { t.fleck.setMatrixAt(n, new THREE.Matrix4().makeScale(0, 0, 0)); t.fleck.instanceMatrix.needsUpdate = true; }
		if (t.schein) { const a = t.schein.geometry.attributes.position; a.setY(n, -9999); a.needsUpdate = true; }
	}
	// ---------- Laternen: Masten an den Standorten aus den Daten (Licht kommt später von anderer Stelle) ----------
	baueLaternen(t) {
		const l = t.laternen; if (!l || !l.length) return;
		const mast = new THREE.InstancedMesh(this.S.laterneGeo, this.S.laterne, l.length), m = new THREE.Matrix4();
		l.forEach((p, n) => { m.makeTranslation(p[0], this.hoehe(p[0], p[2]) - 0.05, p[2]); mast.setMatrixAt(n, m); t.staemme.push([p[0], p[2], { laterne: true, t, n }]); }); // 3. Wert: Laterne (kann umgefahren werden)
		mast.castShadow = false; mast.receiveShadow = true; mast.computeBoundingSphere();
		t.masten = mast; this.ziel.add(mast);
		// Nachtlicht: Lichtkreis am Boden (der Geländeneigung angepasst) und Leuchtpunkt am Kopf
		const fleck = new THREE.InstancedMesh(this.S.fleckGeo, this.S.lichtFleck, l.length), punkte = new Float32Array(l.length * 3);
		const q = new THREE.Quaternion(), lot = new THREE.Vector3(), OBEN = new THREE.Vector3(0, 1, 0), ort = new THREE.Vector3(), mass = new THREE.Vector3(10, 1, 10);
		l.forEach((p, n) => {
			const y = this.hoehe(p[0], p[2]);
			lot.set(this.hoehe(p[0] - 2, p[2]) - this.hoehe(p[0] + 2, p[2]), 4, this.hoehe(p[0], p[2] - 2) - this.hoehe(p[0], p[2] + 2)).normalize();
			m.compose(ort.set(p[0], y + 0.1, p[2]), q.setFromUnitVectors(OBEN, lot), mass); fleck.setMatrixAt(n, m);
			punkte.set([p[0], y + LATERNE_HOCH, p[2]], n * 3);
		});
		fleck.castShadow = fleck.receiveShadow = false; fleck.computeBoundingSphere(); fleck.renderOrder = 2;
		const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(punkte, 3)); pg.computeBoundingSphere();
		const schein = new THREE.Points(pg, this.S.lichtSchein); schein.renderOrder = 3;
		t.fleck = fleck; t.schein = schein; this.ziel.add(fleck, schein);
	}
}
