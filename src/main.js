// Hauptprogramm: verbindet Menü, Welt, Figur, Autos und Mehrspieler und läuft Bild für Bild.
import * as THREE from 'three';
import './schnee.js'; // Schneedecke: muss vor dem ersten Material geladen sein (Auftrag 17)
import { baueFigur, baueSchild, baueSchatten, pruefeLook } from './figur.js';
import { Auto, FUHRPARK, setzeFahrzeugLicht, fahrzeugLichtAn, pflegeFahrzeugLicht, pflegeHupen, rumms } from './autos.js';
import { Spuren } from './fahrzeuge/spuren.js';
import { Heli, Landeplatz, LANDEPLATZ } from './heli.js';
import { HELI_SCHNELL, baueHeliSchnell } from './heli_schnell.js';
import { Flugzeug, FLUGZEUG_KUNST, FLUGZEUG_BUSCH, flugKamera, flugEgoDrehung } from './flugzeug.js'; // zwei Kleinflugzeuge Art 18–19 (14.12.2026)
import { baueKunstflug, baueBuschflieger } from './flugzeug_modelle.js';
import { Moto, MOTOS, MOTO_ART0, baueMotoModell } from './moto.js';
import { Netz, neuerCode, MAX_SPIELER } from './netz.js';
import { starteMenue } from './menue.js';
import { starteTouch, starteController, KNOPF } from './touch.js';
import { starteAuswahl } from './fahrzeuge/auswahl.js';
import { starteRammen, rechteck, kreisTreffer } from './fahrzeuge/rammen.js';
import { Garage, starteTuning, ladeVorlage, merkeVorlage } from './fahrzeuge/tuning.js';
// Rennen: Sportwagen (Art 11–13) und Rennmodus
import { Sport, SPORTWAGEN, SPORT_ART0, baueSportModell } from './fahrzeuge/sportwagen.js';
import { Drift, DRIFTWAGEN, DRIFT_ART0, baueDriftModell } from './fahrzeuge/driftwagen.js'; // Driftwagen Art 15–17 (12.12.2026)
import { setzeLoch } from './fahrzeugloch.js'; // Pflanzen nicht durch Fahrzeuge (28.12.2026)
import { Hofauto, HOFAUTOS, HOF_ART0, baueHofModell } from './hoefe/hofautos.js'; // die drei Autos vom Hof Ost, Art 20–22 (15.12.2026)
import { Challenger, CHALLENGER, baueChallengerModell } from './fahrzeuge/challenger.js'; // Challenger Scat Pack Shaker mit Schiebedach, Art 25 (28.12.2026)
import { Gelaendewagen, GELAENDEWAGEN, GELAENDE_ART0, baueGelaendeModell } from './fahrzeuge/gelaende.js'; // SUV, Geländewagen, Pickup mit Ladefläche, Art 26–28 (29.12.2026)
import { starteRennen } from './rennen.js';
import { starteKarte } from './karte.js';              // Karte (M)
import { starteBedienung } from './bedienung.js';      // Schnellmenü + Funktionstabelle
import { pflegeTon } from './ton.js'; // Ton
import { starteEinstellungen, ladeWerte } from './einstellungen.js'; // Einstellungen: Qualität, Sichtweite, Schatten, Bewuchs, Bildrate, Hilfe, Ton, Kamera
import { EgoHaende } from './ego_haende.js'; // Ego zu Fuß: Hände im Bild und Kamera-Wippen (15.12.2026)
import { Waffen } from './waffen.js'; // Waffenrad (Q halten) und Paintball überall (12.12.2026)
import { Wild } from './wild.js'; // Rehe und Füchse, selten und scheu (12.12.2026)
import { Fallschirm } from './fallschirm.js'; // Fallschirmsprung aus Hubschrauber/Flugzeug (15.12.2026)
import { Snowboard } from './fahrzeuge/snowboard.js'; // Snowboard-Strecke Brocken–Ilsenburg: Board tragen/fahren (30.12.2026)
import { starteFallstein } from './fallstein/fallstein.js'; // Fallstein: Dreieckshütte am Kleinen Fallstein mit geheimer Insel „Wolke 7“ (hängt sich an die Talwiese)
import { starteIlse } from './ilse.js'; // Gummireifen auf der Ilse (26.12.2026)
import { starteHoefe } from './hoefe/hoefe.js'; // Höfe (14.12.2026): Hof West und Hof Ost neu, Weihnachtsbaumplantage, Kater mit Minispiel (hängt sich an die Talwiese)
import { Flugplatz } from './flugplatz.js'; // Flugplatz am Heliplatz (28.12.2026)
import { Zuckerfabrik } from './zuckerfabrik.js'; // Zuckerfabrik Schladen (31.12.2026)
import { Brockenbahn } from './brockenbahn.js'; // fahrender Dampfzug und Gleis zum Brocken (31.12.2026)
import { Eckertalsperre } from './eckertalsperre.js'; // Staumauer und Stausee (31.12.2026)
import { GewaesserHarz } from './gewaesser_harz.js'; // Ufersteine, Kiesbänke, Schilf an Oker, Ilse, Ecker, Radau (31.12.2026)
import { Radauwasserfall } from './radauwasserfall.js'; // Radauwasserfall bei Bad Harzburg (31.12.2026)
import { SeenGross } from './seen_gross.js'; // 100 größere Seen mit Ufer, z. B. Kiesteich, Wiedelaher See, Vienenburger See (31.12.2026)
import { WernigerodeGewerbe } from './wernigerode_gewerbe.js'; // Museum, Brauerei, Park, Hotels, Meisterei: je Gebiet eigene Einheit (31.12.2026)
import { Wernigerode } from './wernigerode.js'; // Schloss, Altstadt, Bahn, Gewerbe von Hand (31.12.2026)
import { Brocken } from './brocken.js'; // Brockengipfel mit Bauten (30.12.2026)
import { starteAral } from './aral/aral.js'; // Aral-Halle (28.12.2026): Café, Tuning-Garage und Tuningwerkstatt als ein begehbares Gebäude
import { starteWrTreff, treffBereinige } from './wernigerode_treff.js'; // Aral und Mc Donaldo's am Dornbergsweg Wernigerode: Treffpunkt mit Tanken, Waschen, Drive-in, Abend-Treff (31.12.2026)
import { starteMaulwurf } from './maulwurf/maulwurf.js'; // Maulwurfsalarm (14.12.2026): Verräter-Spiel im Mehrspieler, eigene Halle tief unter der Talwiese (hängt sich an die Talwiese)
import { starteTalwiese, ladeTalwieseDaten } from './talwiese/talwiese.js'; // Talwiese: Sitzecke, Boot, Hängematten, Schleuse, Untergrund-Halle
import { Leben } from './leben.js'; // Leben in den Orten: Fußgänger, Details, Lichterketten, Schornsteinrauch (15.12.2026)
import { High } from './high.js';
import { Vorwaermer } from './vorwaermen.js'; // Shader vor dem Start übersetzen (29.12.2026)
import { Optik } from './optik.js'; // Licht und Shader je Qualitätsstufe: Dunst, Kaskadenschatten, Nachbild (15.12.2026)
import { miss, waehle, schutz } from './leistung.js'; // Voreinstellung per Leistungsmessung, Absturzschutz (29.12.2026)
import { Wetter, WINTER } from './wetter.js'; // Echtes Wetter von Osterwieck (Open-Meteo): Wolken, Regen, Schnee, Nebel, Wind (14.12.2026)

const el = id => document.getElementById(id);
const V3 = THREE.Vector3;

// ---------- Grundgerüst: Bild, Szene, Kamera, Licht ----------
const canvas = el('spiel');
let himmel = null; // Himmel: Wolken, Sonnenglanz, Vögel (himmel.js)
let leben = null; // Leben in den Orten (leben.js)
let wetter = null; // Wetter: echte Wetterdaten, Regen, Schnee, Nebel (wetter.js)
let welt = null, tageszeit = null, zeitVomGastgeber = null; // tageszeit: Sonne, Nacht, Laternen (tageszeit.js)
const PARAM = new URLSearchParams(location.search);
const HANDY = matchMedia('(pointer: coarse)').matches || PARAM.has('touch');
// Kantenglättung kostet am Handy viel Leistung und fällt bei den dichten Handy-Bildschirmen kaum auf.
// 15.12.2026 (Auftrag 11, Z-Fighting): Die Ursachen sind Geometrie (Giebel 1,5 m in der Wand, doppelte Wand-/Dachflächen: welt_amt.js, welt_entzerren.js, hoefe/bau.js, talwiese/halle.js).
// Ein umgekehrter Tiefenpuffer (reversed-Z, three: reversedDepthBuffer) würde zusätzlich die Auflösung über 100 m verzehnfachen, ist aber NICHT Standard: mit ihm werden alle Figuren (Spieler, Mitspieler)
// weiß, weil ihre Materialien mit Vertexfarben dann falsch gezeichnet werden (Ursache ungeklärt, ohne den Schalter nicht vorhanden). Nur zum Testen: Adresse ?tiefe=neu (Handys ohne EXT_clip_control fallen von selbst zurück).
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !HANDY, powerPreference: 'high-performance', reversedDepthBuffer: new URLSearchParams(location.search).get('tiefe') === 'neu' });

// ---------- Bildqualität: vier Stufen, das Spiel regelt selbst herunter, wenn es ruckelt ----------
// scharf = Bildpunkte je Bildschirmpunkt · schatten = Auflösung der Schattenkarte (0 = aus)
// feld = Umkreis in Metern, in dem Schatten fallen · weit = Sichtweite in Metern (so weit wird die Welt geladen)
const STUFEN = [
	// 29.12.2026 (Wunsch: „es darf bei den abgeschwächten Stufen halt nichts fehlen“): ferne Landschaft auf allen Stufen und Geräten. fernDuenn = nur jeder n-te ferne Baum (dafür größer), fernBild = Kantenlänge
	// des fernen Luftbilds in Bildpunkten. Minimal hat jetzt auch Schatten (nur jedes dritte Bild neu gezeichnet: optik.js schattenTakt).
	{ name: 'minimal', scharf: 0.85, schatten: 1024, feld: 45, weit: 320, fern: 2000, fernDuenn: 4, fernBild: 256 },
	{ name: 'niedrig', scharf: 1.1, schatten: 1024, feld: 70, weit: 480, fern: 2800, fernDuenn: 3, fernBild: 512 },
	{ name: 'mittel', scharf: 1.5, schatten: 2048, feld: 110, weit: 720, fern: HANDY ? 3500 : 4000, fernDuenn: HANDY ? 2 : 1, fernBild: HANDY ? 512 : 0 },
	{ name: 'hoch', scharf: 2, schatten: 4096, feld: 170, weit: 1150, fern: HANDY ? 4500 : 6000, fernDuenn: HANDY ? 2 : 1, fernBild: HANDY ? 512 : 0 },
	// Ultra (08.12.2026, Auto nimmt sie seit 29.12.2026 nur auf gemessen starken PCs): rund doppelte Nah-Radien (FEINHEIT in welt_amt.js), Welt bis 1800 m geladen. Nur für starke PCs.
	{ name: 'ultra', scharf: 2, schatten: 4096, feld: 210, weit: 1800, fern: 11000 },
];
const alsHoch = n => n === 'ultra' ? 'hoch' : n; // Tageszeit, Himmel und Klarlack kennen nur vier Stufen; Ultra zählt dort wie Hoch
const wunschStufe = STUFEN.findIndex(s => s.name === PARAM.get('q')); // ?q=niedrig legt die Stufe fest
// Einstellungen: gespeicherte Qualität (Menü) gilt, solange die Adresse kein ?q= setzt; „auto“ = Startstufe und Herunterregeln wie bisher
const gespeichertQ = STUFEN.findIndex(s => s.name === ladeWerte().qualitaet);
// 16.12.2026: iPhone/iPad (Chrome iOS stürzt bei Spielstart ab, Tab-Speicher knapp: „mittel“ ≈ 2× Speicher/Dreiecke von „niedrig“) → Standard und gespeicherte Stufe höchstens „niedrig“ (seit 29.12.2026 gemessen starke iPads bis „mittel“)
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// 29.12.2026: Die Voreinstellung (Auto) kommt aus einer kurzen Messung der Grafikkarte (leistung.js) statt aus dem Gerätenamen. Ein gemessen starkes iPad (M-Chip) darf bis „mittel“, iPhones bleiben bei
// „niedrig“ (Speicher), Handys bis „mittel“, ein starker PC bekommt „ultra“. Ist die Seite beim letzten Mal abgestürzt, geht es eine Stufe tiefer weiter. Mit ?q= gilt nichts davon.
const IPHONE = /iP(hone|od)/.test(navigator.userAgent);
const bildpunkte = i => innerWidth * innerHeight * Math.min(devicePixelRatio, STUFEN[i].scharf) ** 2;
const gemessen = wunschStufe < 0 ? miss(renderer) : null, HOECHSTE = IPHONE ? 1 : HANDY || IOS ? 2 : 4; // höchste Stufe, die Auto wählt
const abgestuerzt = wunschStufe < 0 ? schutz.absturz(HANDY || IOS) : null, NACH_ABSTURZ = abgestuerzt ? Math.max(0, STUFEN.findIndex(s => s.name === abgestuerzt.stufe) - 1) : 4;
const STD_STUFE = Math.min(gemessen ? waehle(gemessen, STUFEN, bildpunkte, HOECHSTE) : IOS ? 1 : HANDY ? 2 : 3, NACH_ABSTURZ);
let stufe = wunschStufe >= 0 ? wunschStufe : gespeichertQ >= 0 ? Math.min(gespeichertQ, NACH_ABSTURZ, IOS ? Math.max(1, STD_STUFE) : 4) : STD_STUFE;
// Einstellungen: Stufe plus Sichtweite aus dem Menü (Schatten regelt `schattenAnwenden`, weil die Welt „fein“ an die Schattenauflösung koppelt)
const SICHT = { kurz: 0.7, normal: 1, weit: 1.35, sehr: 1.7 };
const qEff = () => ({ ...STUFEN[stufe], fern: Math.round((STUFEN[stufe].fern || 0) * (SICHT[einst.werte.sichtweite] || 1)), weit: Math.min(Math.round(STUFEN[stufe].weit * (SICHT[einst.werte.sichtweite] || 1)), STUFEN[stufe].name === 'ultra' ? 2600 : 1900) }); // Obergrenze schützt den Speicher
function setzeStufe() {
	const q = qEff();
	renderer.setPixelRatio(Math.min(devicePixelRatio, q.scharf));
	passeAn();
	welt?.qualitaet?.(q);
	optik?.setzeStufe(STUFEN[stufe].name); schutz.stufe(STUFEN[stufe].name);
}
// Grafik weg (Speicher voll oder Treiber setzt kurz aus): der Browser nimmt der Seite die Grafik, das Bild bliebe schwarz. Dann lädt die Seite neu und macht von selbst
// im selben Raum an derselben Stelle weiter (31.12.2026). Der Gastgeber öffnet denselben Code wieder, die Mitspieler verbinden sich von allein neu (verbindeNeu).
const WIEDER = 'osterwieck-wieder';
let wieder = null; // gemerkter Stand aus der abgebrochenen Seite: { t, n, code, gast, p, g }
try { wieder = JSON.parse(sessionStorage.getItem(WIEDER)); sessionStorage.removeItem(WIEDER); } catch { /* kein Speicher */ }
if (!wieder || Date.now() - wieder.t > 120000) wieder = null;
let ausgesetzt = false, neustarts = wieder?.n || 0;
canvas.addEventListener('webglcontextlost', e => {
	e.preventDefault(); if (zustand === 'menue' || ausgesetzt) return; ausgesetzt = true;
	const tiefer = schutz.verloren(HANDY || IOS) && stufe > 0, ende = neustarts >= 4; // nach vier Neustarts in Folge nicht weiter im Kreis laden
	el('ladeText').textContent = ende ? 'Die Grafikkarte setzt immer wieder aus. Bitte den Browser neu starten.' : 'Die Grafikkarte hat kurz ausgesetzt. Das Spiel startet neu und macht an derselben Stelle weiter' + (tiefer ? ', mit einfacherer Grafik …' : ' …'); el('lade').hidden = false;
	if (ende) return;
	try { sessionStorage.setItem(WIEDER, JSON.stringify({ t: Date.now(), n: neustarts + 1, code: netz.code, gast: !!netz.code && !netz.istGastgeber, p: ich.pos.toArray(), g: kam.gier })); } catch { /* dann startet das Menü */ }
	setTimeout(() => location.reload(), 2000);
});
// ---------- Einstellungen (src/einstellungen.js): Menü, Speicher im Browser; hier steht, was jede Option bewirkt ----------
// Alles wirkt sofort, auch mitten in einer Mehrspieler-Runde (kein Neuladen, die Verbindung bleibt). Die Adresse (?q=, ?fps=1, ?bewuchs=aus) hat Vorrang.
const EMPFINDLICH = { niedrig: 0.6, normal: 1, hoch: 1.5, sehr: 2.2 };
const einst = starteEinstellungen({
	geraet: () => geraet(),
	kontext: { qualitaetFest: () => wunschStufe >= 0, stufeName: () => STUFEN[stufe].name, weit: () => qEff().weit, meldung: t => kurzTipp(t), wetterText: () => wetter?.text() || '' },
	aendere(key, wert) {
		if (key === 'qualitaet') {
			if (wunschStufe >= 0) return;
			if (wert === 'auto') { stufe = STD_STUFE; regelt = true; } else { stufe = STUFEN.findIndex(s => s.name === wert); regelt = false; }
			schutz.vergiss(); vorher = null; schwach = 0; spielSeit = performance.now(); setzeStufe();
		} else if (key === 'sichtweite') setzeStufe();
		else if (key === 'schatten') schattenAnwenden();
		else if (key === 'bewuchs') bewuchsSchalten();
		else if (key === 'fps') { MESSEN = PARAM.has('fps') || wert === 'an'; el('mess').hidden = !MESSEN; }
		else if (key === 'hilfe') document.body.classList.toggle('ohneHilfe', wert === 'aus');
		else if (key === 'himmelLeben') himmel?.setzeAn(wert === 'an'); // Himmel
		else if (key === 'orteLeben') leben?.setzeAn(wert === 'an'); // Leben in den Orten
		else if (key === 'wetter') wetter?.setzeModus(wert); // Wetter: echt | schoen | aus
		else if (key === 'tageszeit') setzeTageszeit(wert); // Tageszeit: echt | morgen | mittag | abend | nacht
	},
});
document.body.classList.toggle('ohneHilfe', einst.werte.hilfe === 'aus');
el('einstStart').addEventListener('click', () => einst.oeffne());
// Schatten an/aus: nur über die Sonne der Welt (ohneSchatten), die Auflösung der Bodenbilder bleibt. tageszeit.js schaltet nachts weiter selbst um.
function schattenAnwenden() {
	if (!welt?.setzeSchatten) return;
	if (!welt.einstSchatten) { // einmal einhängen: Wunsch der Tageszeit merken und mit dem Menü verrechnen
		const alt = welt.setzeSchatten.bind(welt); welt.einstSchatten = true;
		welt.setzeSchatten = an => { welt.tagWunsch = an; alt(an && einst.werte.schatten === 'an'); };
	}
	welt.setzeSchatten(welt.tagWunsch ?? true); welt.qualitaet?.(qEff());
}
// Bewuchs an/aus: welt_bewuchs.js liest dafür nur die Adresse; hier wird die update-Methode der Welt-Instanz ersetzt, ohne die Datei anzufassen.
function bewuchsSchalten() {
	const b = welt?.bewuchs; if (!b) return;
	if (einst.werte.bewuchs === 'aus') b.update = function () { if (this.gebaut) this.zeigeAlles(false); this.alt = true; }; else delete b.update;
}
// Einstellung „Tageszeit“: feste Uhrzeit oder die echte (tageszeit.js); die Adresse (?zeit=) hat Vorrang
const TAGESZEITEN = { morgen: '8:00', mittag: '12:30', abend: '16:00', nacht: '23:30' };
function setzeTageszeit(wert) {
	if (!tageszeit || PARAM.get('zeit') || PARAM.get('zeitraffer')) return;
	if (TAGESZEITEN[wert]) tageszeit.setzeUhr(TAGESZEITEN[wert]); else tageszeit.setzeEcht();
}
const scene = new THREE.Scene(); scene.matrixAutoUpdate = false; // 01.01.2027: die Szene liegt fest – sonst zwingt sie jedes Bild alle 12.000 Objekte zur Neuberechnung
scene.background = new THREE.Color(0xa9c9ea);
scene.fog = new THREE.Fog(0xa9c9ea, 3000, 16000);
const camera = new THREE.PerspectiveCamera(60, 1, 0.4, 30000);
const himmelLicht = new THREE.HemisphereLight(0xffffff, 0x77808c, 1.9); scene.add(himmelLicht);
const sonne = new THREE.DirectionalLight(0xfff4e0, 1.9); sonne.position.set(0.5, 1, 0.35); scene.add(sonne);
const optik = new Optik({ renderer, scene, camera, sonne, stufe: () => STUFEN[stufe].name }); // Optik: Dunst, Kaskadenschatten (Ultra), Nachbild (Hoch/Ultra)
const high = new High({ renderer, optik }); // High-Sicht nach dem Rauchen (high.js, nur lokal)
function passeAn() {
	renderer.setSize(innerWidth, innerHeight, false);
	camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', passeAn); setzeStufe();

// ---------- Spielzustand ----------
const vorwaermer = new Vorwaermer(renderer, optik); vorwaermer.bewache(scene, camera);
let zustand = 'menue';              // menue → laden-gastgeber / laden-mitspieler → spiel
const autos = [];                   // alle Fahrzeuge: erst die festen (8 Autos, Hubschrauber), dahinter die geholten
// Jedes Fahrzeug hat eine feste Kennung (a.id). Feste Fahrzeuge: 0 bis 8 (Kennung = Art). Geholte (Fahrzeug-Menü): ab 100, die vergibt der Gastgeber.
const fzNachId = new Map();
const fz = id => fzNachId.get(id) || null;
const HELI_ART = FUHRPARK.length;   // „Art“ eines Fahrzeugs: 0 bis 7 = Auto aus FUHRPARK (5 = roter Golf, entfallen, Platz bleibt), 8 = Hubschrauber (immer die Nummer nach dem letzten Auto)
const HELI2_ART = SPORT_ART0 + SPORTWAGEN.length; // zweiter, schneller Hubschrauber „Falke FX“: Art 14, hinter den Sportwagen (Ältere Spielstände/Clients kennen die Art nicht und ignorieren sie)
const FLUG_ART0 = DRIFT_ART0 + DRIFTWAGEN.length; // Kleinflugzeuge hinter den Driftwagen: Art 18 = Pfeil P1 (Kunstflug), 19 = Lerche L2 (Buschflieger); bestehende Nummern bleiben
const FLUGZEUGE = [FLUGZEUG_KUNST, FLUGZEUG_BUSCH];
const MOTO2_ART0 = HOF_ART0 + HOFAUTOS.length; // Stark Varg Supermoto (grau/weiß, 167 km/h) hinter den Hof-Autos: Art 23–24 (Enduro-Varg = Art 9–10, 135 km/h)
const motoSpec = art => MOTOS[art >= MOTO2_ART0 ? 2 + art - MOTO2_ART0 : art - MOTO_ART0];
const CHALLENGER_ART = MOTO2_ART0 + (MOTOS.length - 2); // Challenger: Art 25, hinter der Supermoto (28.12.2026)
const LETZTE_ART = GELAENDE_ART0 + GELAENDEWAGEN.length - 1; // Hof-Autos Badersleben (Art 20–22) ganz hinten, hinter den Kleinflugzeugen; alle älteren Nummern bleiben
const FESTE = FUHRPARK.length + 1 + HOFAUTOS.length; // so viele feste Fahrzeuge gibt es höchstens (Autos, Hubschrauber, Hof-Autos)
// // Driftwagen hinter dem schnellen Hubschrauber (vorher HELI2_ART); // Rennen: Sportwagen Art 11–13 hinter den Motorrädern
const MOTO_LETZTE = MOTO_ART0 + MOTOS.length - 1; // Motorräder (Stark Varg grau/weiß) hängen hinter dem Hubschrauber: Art 9 und 10, keine festen Fahrzeuge in der Welt
const ERSTE_SPAWN_ID = 100;
// Grenzen für geholte Fahrzeuge: je Spieler, insgesamt, und nach so vielen Millisekunden ohne Insassen verschwinden sie
const SPAWN = { jeSpieler: 2, gesamt: 12, leerMs: 10 * 60 * 1000 };
let platz = null;                   // Hubschrauber-Landeplatz
let flugplatz = null;               // Flugplatz mit Landebahn (src/flugplatz.js)
let zuckerfabrik = null;            // Zuckerfabrik Schladen (src/zuckerfabrik.js)
let brockenbahn = null, talsperre = null, gewHarz = null; // Harz: Schmalspurbahn, Eckertalsperre, Flussufer
const orte = {}; // weitere eigenständige Bauten der großen Karte: Name → Modul (null, wenn es nicht geladen werden konnte)
const ORTE = [['seenGross', 'Große Seen', SeenGross, 'daten/seen_gross.json'], ['radauFall', 'Radauwasserfall', Radauwasserfall, 'daten/radauwasserfall.json'], ['wernigerode', 'Wernigerode', Wernigerode, 'daten/wernigerode.json'], ['wrGewerbe', 'Wernigerode Gewerbe', WernigerodeGewerbe, 'daten/wernigerode_gebiete.json']]; // [Schlüssel, Name für Meldungen, Klasse, Datei]
let brocken = null;                 // Brockenkuppe (src/brocken.js); den Brettständer stellt skistrecke.js
let spuren = null;                  // Reifenspuren und Drift-Rauch (fahrzeuge/spuren.js)
const netz = new Netz();
let rennen = null;                  // Rennmodus (rennen.js)
let garage = null;                  // Tuning-Fläche am Autohaus (fahrzeuge/tuning.js)
let stolper = null;                 // von einem Auto angefahren: { t: Restzeit in s, vx, vz } – so lange rutscht die Figur weg
let wackel = 0;                     // Kamerawackeln nach einem Zusammenstoß (Meter)
// imAuto = Kennung des Fahrzeugs, in dem ich sitze (-1 = zu Fuß) · sitz = mein Platz darin (0 = Fahrer/Pilot)
// bank = Sitzen auf einer Bank (null = nicht), siehe „Hinsetzen“
const ich = { id: 'gastgeber', name: 'Spieler', look: null, figur: null, pos: new V3(), blick: 0, tempo: 0, vy: 0, imAuto: -1, sitz: -1, start: new V3(), amBoden: true, bank: null, haltung: 0, hg: 0, lg: 0 }; // haltung: 0 steht, 1 hockt, 2 liegt; hg/lg = Übergang 0…1
let ilseReifen = null; // Gummireifen auf der Ilse (src/ilse.js)
let hoefe = null; // Höfe (src/hoefe/): Hof West, Hof Ost, Kater
const v3Glut = new THREE.Vector3(); let egoHaende = null; // Hände im Sichtfeld (src/ego_haende.js)
let fallschirm = null; // Fallschirmsprung (src/fallschirm.js)
let snowboard = null; // Snowboard-Modus der Talwiese (src/fahrzeuge/snowboard.js, Strecke daten/skistrecke.json)
let fallstein = null; // Fallstein (src/fallstein/): Dreieckshütte, geheime Insel
let aral = null; // Aral-Halle (src/aral/)
let wrTreff = null; // Treffpunkt Wernigerode (src/wernigerode_treff.js)
let maulwurf = null; // Maulwurfsalarm (src/maulwurf/): Verräter-Spiel in Stollen 7
let talwiese = null, waffen = null, wild = null;                // Talwiese am Teich (src/talwiese/): übernimmt Boot, Hängematte, Waffen, Hoverbike, Fahrten
let sitzplaetze = null;             // Funktion der Welt: Sitzplätze im Umkreis (nur die Welt aus Amtsdaten hat welche)
const andere = new Map();           // Kennung → Mitspieler
let starts = [];                    // freie Startplätze (nur beim Gastgeber)
let wartende = [];                  // Beitritte, die ankamen, bevor die Welt stand
let einstiegWunsch = -1, einstiegZeit = 0;
let spawnWunsch = 0;                // wann ich zuletzt ein Fahrzeug mit „direkt einsteigen“ beim Gastgeber bestellt habe (ms)
let dauerTipp = '';
// ego = Ego-Sicht (aus den Augen der Figur) im jetzigen Modus; egoJe merkt sie getrennt für zu Fuß, Auto und Heli
const kam = { gier: 0, neig: 0.3, abstand: 4.2, versatz: 0, mausZeit: 0, zoom: 1, modus: 'fuss', zoomJe: { fuss: 1, auto: 1, heli: 1, moto: 1, flug: 1 }, ego: false, egoJe: { fuss: false, auto: false, heli: false, moto: false, flug: false }, egoVersteckt: false };
// Kamera-Stufen wie in GTA (Controller: Ansicht/Share/Touchpad kurz · Tastatur: C): Name und Zoom-Faktor auf den Grundabstand
// (zu Fuß 4,2 m · Auto 9 m · Hubschrauber 17 m). Zu Fuß, im Auto und im Heli merkt sich das Spiel den Zoom getrennt (kam.zoomJe).
const KAM_STUFEN = {
	fuss: [['nah', 0.7], ['mittel', 1], ['weit', 1.8]],
	auto: [['nah', 0.7], ['mittel', 1], ['weit', 1.5], ['Verfolger', 2.6]],
	heli: [['nah', 0.7], ['mittel', 1], ['weit', 1.6], ['sehr weit', 2.6]],
	flug: [['nah', 0.6], ['mittel', 1], ['weit', 1.8], ['sehr weit', 3]],       // Flugzeuge: Grundabstand 13–15 m
	moto: [['nah', 0.7], ['mittel', 1], ['weit', 1.6], ['Verfolger', 2.8]],   // Motorrad: Grundabstand 5,6 m
};
// Zu Fuß / Auto / Heli gewechselt? Dann den Zoom des alten Modus merken und den des neuen holen.
function gleicheKamModus() {
	const a = fz(ich.imAuto), m = a ? (a.istFlugzeug ? 'flug' : a.istHeli ? 'heli' : a.istMoto ? 'moto' : 'auto') : 'fuss';
	if (m !== kam.modus) {
		kam.zoomJe[kam.modus] = kam.zoom; kam.zoom = kam.zoomJe[m];
		kam.egoJe[kam.modus] = kam.ego; kam.ego = kam.egoJe[m]; kam.modus = m;
	}
}
// Nächste feste Stufe: die erste, die weiter weg ist als der jetzige Zoom (auch nach Mausrad/Steuerkreuz).
// Nach der weitesten Stufe kommt die Ego-Sicht, danach wieder die erste Stufe.
function naechsteKamStufe() {
	if (zustand !== 'spiel' || tuning.offen || auswahl.offen) return;
	gleicheKamModus();
	const liste = KAM_STUFEN[kam.modus];
	if (kam.ego) { kam.ego = false; kam.zoom = liste[0][1]; kurzTipp('Kamera: ' + liste[0][0], 1500); return; }
	const s = liste.find(e => e[1] > kam.zoom * 1.02);
	if (!s) { kam.ego = true; kam.neig = 0.3; kurzTipp('Kamera: Ego-Sicht', 1500); return; }
	kam.zoom = s[1]; kurzTipp('Kamera: ' + s[0], 1500);
}
const tasten = new Set();
// Rückblick (Wunsch 15.12., Tasten 16.12.): im Auto/Motorrad R3 (Controller), B (Tastatur) oder Knopf „Blick zurück“ halten = 180° nach hinten schauen, loslassen = wieder nach vorn
let rueckW = 0;
const rueckblick = () => ich.imAuto >= 0 && !!(fz(ich.imAuto) && !fz(ich.imAuto).istHeli && !fz(ich.imAuto).istFlugzeug) && !auswahl.offen && !karte.offen && !schnell.offen && !einst.offen && (tasten.has('KeyB') || pad.haelt(KNOPF.R3) || touch.rueck);

// ---------- Eingabe ----------
addEventListener('keydown', e => {
	if (e.target instanceof HTMLInputElement) return;
	if (einst.offen) { einst.taste(e.code); e.preventDefault(); return; } // Einstellungen offen: alle Tasten gehören dem Menü
	if (zustand === 'spiel' && talwiese?.exklusiv()) { // Minispiel mit Fenster (Tresor, Kater): alle Tasten gehören ihm (die Talwiese reicht sie weiter), Standardsteuerung gesperrt
		if (!e.repeat) { if (e.code === 'Escape' || e.code === 'KeyE') talwiese.einAus(); else if (e.code === 'Space') talwiese.springe(); }
		if (e.code !== 'F5' && !e.ctrlKey && !e.metaKey) e.preventDefault();
		return;
	}
	// Fahrzeug-Menü: V öffnet/schließt. Ist es offen, gehören Pfeile, Eingabe, Ziffern und Esc dem Menü.
	if (e.code === 'KeyV' && !e.repeat && zustand === 'spiel') { pad.ruhe(); auswahl.schalte(); return; }
	if (auswahl.offen && auswahl.taste(e.code)) { e.preventDefault(); return; }
	// Tuning-Menü: auf der Tuning-Stelle in der Halle öffnet T; offen gehören Pfeile, Eingabe und Esc dem Menü.
	if (tuning.offen && tuning.taste(e.code, e.shiftKey)) { e.preventDefault(); return; }
	if (e.code === 'KeyT' && !e.repeat && aufTuning()) { pad.ruhe(); oeffneTuning(); return; }
	// Karte und Schnellmenü (Bedienung): offen gehören ihnen alle Tasten; M öffnet die Karte, Tab das Schnellmenü
	if (zustand === 'spiel' && (karte.offen || schnell.offen)) { (karte.offen ? karte : schnell).taste(e.code); e.preventDefault(); return; }
	if (zustand === 'spiel' && !e.repeat && !auswahl.offen && !tuning.offen && !rennen?.menueOffen) {
		if (e.code === 'KeyM') { pad.ruhe(); karte.oeffne(); e.preventDefault(); return; }
		if (e.code === 'Tab') { pad.ruhe(); schnell.oeffne(); e.preventDefault(); return; }
	}
	if (e.code === 'Tab') e.preventDefault();
	if (!tasten.has(e.code) && e.code === 'KeyE') einAus();
	if (!tasten.has(e.code) && e.code === 'KeyG' && rennen && zustand === 'spiel' && rennen.taste('KeyG')) { e.preventDefault(); return; } // Rennen: Start/Abbruch
	if (rennen?.menueOffen && rennen.taste(e.code)) { e.preventDefault(); return; }
	if (rennen && zustand === 'spiel' && !e.repeat && (rennen.einladung || rennen.lobbyOffen) && (e.code === 'KeyJ' || e.code === 'Escape') && rennen.taste(e.code)) { e.preventDefault(); return; } // Einladung annehmen (J), Lobby verlassen (Esc)
	if (!tasten.has(e.code) && e.code === 'KeyF') platzWechsel();
	if (!tasten.has(e.code) && e.code === 'KeyL' && zustand === 'spiel') setzeFahrzeugLicht(!fahrzeugLichtAn());
	if (!tasten.has(e.code) && e.code === 'KeyO' && zustand === 'spiel' && fz(ich.imAuto)?.hatSchiebedach) schiebedach(); // Challenger: Schiebedach
	if (!tasten.has(e.code) && e.code === 'KeyC') naechsteKamStufe(); // Kamera-Stufe: nah, mittel, weit …
	if (!tasten.has(e.code) && e.code === 'Space') springe();
	if (!tasten.has(e.code) && (e.code === 'KeyX' || e.code === 'KeyZ') && kannHocken()) schalteHaltung(e.code === 'KeyX' ? 1 : 2); // KeyZ = Taste „Y“ auf deutscher Tastatur
	pad.ruhe(); // Tastatur übernimmt: Hilfe und Hinweise zeigen wieder die Tasten
	if (e.code === 'KeyR' && zustand === 'spiel' && ich.imAuto < 0 && !talwiese?.lenkt()) setzeAuf(ich.start);
	tasten.add(e.code);
	if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => tasten.delete(e.code));
addEventListener('blur', () => tasten.clear());
// Handy: Steuerknüppel und Knöpfe (touch.js). Maus und Finger laufen über dieselben Zeiger-Ereignisse:
// ein Zeiger = umsehen, zwei Finger = Zoom, ein Finger links unten = Steuerknüppel.
const touch = starteTouch({ haltung: h => { if (kannHocken()) schalteHaltung(h); }, dach: () => schiebedach(), einAus: () => einAus(), platzWechsel: () => platzWechsel(), zumStart: () => { if (zustand === 'spiel' && ich.imAuto < 0) setzeAuf(ich.start); }, karte: () => { if (zustand === 'spiel' && !auswahl.offen && !tuning.offen && !rennen?.menueOffen) karte.schalte(); }, menue: () => { if (zustand === 'spiel' && !auswahl.offen && !tuning.offen && !rennen?.menueOffen) schnell.schalte(); }, fahrzeuge: () => { if (zustand !== 'spiel') return; if (tuning.offen) tuning.schliesse(); else if (aufTuning()) oeffneTuning(); else auswahl.schalte(); } }); // auf der Tuning-Fläche öffnet der Auto-Knopf das Tuning
// Controller (Xbox/PlayStation, Gamepad API): wird einmal pro Bild gelesen, siehe bedieneController().
const pad = starteController({
	beiVerbunden: () => kurzTipp('Controller verbunden', 3000),
	beiGetrennt: () => kurzTipp('Controller getrennt', 3000),
});
// Karte (src/karte.js) und Schnellmenü mit allen Funktionen (src/bedienung.js)
const geraet = () => pad.aktiv ? 'pad' : touch.aktiv ? 'handy' : 'pc';
const karte = starteKarte({ ich, fz, andere, rennen: () => rennen, kurzTipp });
const schnell = starteBedienung({ geraet, eintraege: () => {
	const drin = fz(ich.imAuto), fahrer = !!drin && ich.sitz === 0, zuFuss = ich.imAuto < 0;
	return [
		{ text: () => 'Karte', tasten: { pc: 'M', pad: 'LB' }, tue: () => karte.oeffne() },
		{ text: () => rennen?.laeuft ? 'Rennen abbrechen' : 'Rennen starten', tasten: { pc: 'G', pad: 'X (im Sportwagen)' },
			grund: () => rennen && (rennen.laeuft || rennen.menueOffen || rennen.nahAmStart()) ? '' : 'nur am Startbogen', beiGrund: () => rennen?.umschalte(), tue: () => rennen?.umschalte() },
		{ text: () => 'Licht ' + (fahrzeugLichtAn() ? 'aus' : 'an'), tasten: { pc: 'L', pad: 'Steuerkreuz hoch' }, tue: () => setzeFahrzeugLicht(!fahrzeugLichtAn()) },
		{ text: () => 'Hupe', tasten: { pc: 'H', pad: 'L3' }, grund: () => fahrer ? '' : 'nur am Steuer', beiGrund: () => kurzTipp('Hupe geht nur am Steuer.'), tue: () => touch.hupen(900) },
		...(drin?.hatSchiebedach ? [{ text: () => 'Schiebedach ' + (drin.dachOffen ? 'schließen' : 'öffnen'), tasten: { pc: 'O' }, grund: () => fahrer ? '' : 'nur am Steuer', beiGrund: () => schiebedach(), tue: () => schiebedach() }] : []), // Challenger
		{ text: () => 'Kamera-Stufe', tasten: { pc: 'C', pad: 'Ansicht' }, tue: () => naechsteKamStufe() },
		{ text: () => drin ? 'Aussteigen' : ich.bank ? 'Aufstehen' : 'Einsteigen / Hinsetzen', tasten: { pc: 'E', pad: 'Y' }, tue: () => einAus() },
		{ text: () => 'Auf den Fahrersitz wechseln', tasten: { pc: 'F', pad: 'X' }, grund: () => drin && ich.sitz > 0 ? '' : 'nur als Mitfahrer', beiGrund: () => kurzTipp('Nur als Mitfahrer möglich.'), tue: () => platzWechsel() },
		{ text: () => 'Fahrzeug holen', tasten: { pc: 'V', pad: 'Steuerkreuz runter' }, tue: () => auswahl.oeffne() },
		{ text: () => 'Tuning', tasten: { pc: 'T', pad: 'Steuerkreuz runter' }, grund: () => aufTuning() ? '' : 'auf der Tuning-Stelle', beiGrund: () => kurzTipp('Tuning: mit dem Auto in die Halle am Autohaus auf die blaue Stelle fahren.', 3500), tue: () => oeffneTuning() },
		{ text: () => 'Festgesteckt? Freisetzen', tue: () => freisetzen() }, // Wunsch 15.12.: frisch daneben spawnen (1–3 m, sonst weiter)
		{ text: () => 'Zurück zum Start', tasten: { pc: 'R', pad: 'Ansicht 1 s' }, grund: () => zuFuss ? '' : 'nur zu Fuß', beiGrund: () => kurzTipp('Zurück zum Start geht nur zu Fuß.'), tue: () => setzeAuf(ich.start) },
		{ text: () => 'Springen / Klettern', tasten: { pc: 'Leertaste', pad: 'A' }, grund: () => zuFuss ? '' : 'nur zu Fuß', beiGrund: () => kurzTipp('Springen geht nur zu Fuß.'), tue: () => springe() },
		{ text: () => ich.haltung === 1 ? 'Aufstehen (aus der Hocke)' : 'Hocken', tasten: { pc: 'X', pad: 'B' }, grund: () => kannHocken() ? '' : 'nur zu Fuß', beiGrund: () => kurzTipp('Hocken geht nur zu Fuß.'), tue: () => schalteHaltung(1) },
		{ text: () => ich.haltung === 2 ? 'Aufstehen (vom Boden)' : 'Hinlegen / Kriechen', tasten: { pc: 'Y', pad: 'B lang' }, grund: () => kannHocken() ? '' : 'nur zu Fuß', beiGrund: () => kurzTipp('Hinlegen geht nur zu Fuß.'), tue: () => schalteHaltung(2) },
		{ text: () => 'Maulwurfsalarm (Verräter-Spiel, Mehrspieler)', grund: () => maulwurf?.kannBetreten() ? '' : 'nur zu Fuß', beiGrund: () => kurzTipp('Maulwurfsalarm: erst aussteigen bzw. aufstehen.'), tue: () => maulwurf?.betrete() }, // Maulwurfsalarm: direkt in den Stollen (sonst über die Tür in der Untergrund-Basis)
		{ text: () => 'Einstellungen', tue: () => einst.oeffne() }, // Einstellungen
		{ text: () => 'Tastenleiste ' + (einst.werte.hilfe === 'aus' ? 'zeigen' : 'ausblenden'), tue: () => einst.setze('hilfe', einst.werte.hilfe === 'aus' ? 'an' : 'aus') }, // 12.12.: auch in den Einstellungen
		{ text: () => 'Zum Startbildschirm', tue: () => location.reload() }, // verlässt die Runde (Mitspieler sehen einen weniger)
		{ text: () => 'Spiel neu laden (neueste Version)', tue: () => neuLaden() }, // 12.12.: wie Strg+F5, holt die neueste Fassung vom Server
		{ text: () => 'Spiel beenden', tue: () => spielBeenden() },
		{ text: () => 'Einladungslink', grund: () => el('raum').querySelector('button') ? '' : 'kein Mehrspieler', beiGrund: () => kurzTipp('Kein Mehrspieler-Code vorhanden.'), tue: () => el('raum').querySelector('button')?.click() },
	];
} });
const blicke = new Map();           // Zeiger-Nummer → letzte Stelle
let kneif = 0;                      // letzter Abstand der zwei Zoom-Finger
canvas.addEventListener('pointerdown', e => {
	try { canvas.setPointerCapture(e.pointerId); } catch { /* geht auch ohne */ }
	if (e.pointerType === 'touch') { touch.aktiviere(); pad.ruhe(); if (!tuning.offen && touch.nimm(e)) return; } // Tuning offen: jeder Finger dreht die Vorschau
	// PC: ein Klick fängt die Maus (Zeiger verschwindet, Umsehen ohne Gedrückthalten wie in GTA); Esc gibt sie frei
	if (e.pointerType === 'mouse' && zustand === 'spiel' && document.pointerLockElement !== canvas && canvas.requestPointerLock && !tuning.offen) {
		try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* Browser ohne Mausfang: Ziehen geht weiter */ }
	}
	if (document.pointerLockElement === canvas) return;
	blicke.set(e.pointerId, { x: e.clientX, y: e.clientY }); kneif = 0;
});
// Gefangene Maus: jede Bewegung dreht die Kamera
document.addEventListener('mousemove', e => {
	if (document.pointerLockElement === canvas && zustand === 'spiel') dreheKamera(e.movementX, e.movementY);
});
document.addEventListener('pointerlockchange', () => {
	if (document.pointerLockElement === canvas) kurzTipp('Maus gefangen · Esc = Maus frei', 2500);
});
function zeigerWeg(e) { touch.loese(e); blicke.delete(e.pointerId); kneif = 0; }
canvas.addEventListener('pointerup', zeigerWeg);
canvas.addEventListener('pointercancel', zeigerWeg);
canvas.addEventListener('pointermove', e => {
	if (touch.bewege(e)) return;
	const b = blicke.get(e.pointerId); if (!b) return;
	if (blicke.size === 1) dreheKamera(e.clientX - b.x, e.clientY - b.y);
	b.x = e.clientX; b.y = e.clientY;
	if (blicke.size === 2) { // Finger auseinander = näher ran, zusammen = weiter weg
		const [p, q] = [...blicke.values()], abstand = Math.hypot(p.x - q.x, p.y - q.y);
		if (kneif > 0 && abstand > 0 && waffen?.fern?.an) waffen.fern.kneifen(abstand / kneif); // Fernglas: zwei Finger zoomen es
		else if (kneif > 0 && abstand > 0) kam.zoom = THREE.MathUtils.clamp(kam.zoom * kneif / abstand, 0.6, 14);
		kneif = abstand;
	}
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
// Mausrad: Kamera näher oder weiter weg. Weiter weg = die Häuser sind besser zu erkennen.
canvas.addEventListener('wheel', e => {
	e.preventDefault();
	// Ganz nah ran und weiter rein = Ego-Sicht; aus der Ego-Sicht wieder raus mit „weiter weg“
	if (waffen?.fern?.an) { waffen.fern.rad(e.deltaY); return; } // Fernglas angelegt: Mausrad zoomt das Fernglas
	if (kam.ego) { if (e.deltaY > 0) kam.ego = false; return; }
	if (e.deltaY < 0 && kam.zoom <= 0.61) { kam.ego = true; kam.neig = 0.3; return; }
	kam.zoom = THREE.MathUtils.clamp(kam.zoom * (e.deltaY > 0 ? 1.15 : 1 / 1.15), 0.6, 14);
}, { passive: false });
function dreheKamera(dx, dy) {
	if (tuning.offen) { tuning.drehe(-dx * 0.007, dy * 0.004); return; } // Tuning-Vorschau: Ziehen dreht um das Auto
	const emp = EMPFINDLICH[einst.werte.kamEmpf] || 1, inv = einst.werte.kamInvY === 'an' ? -1 : 1; // Einstellungen
	const bf = waffen?.fern?.blickFaktor() ?? 1; dx *= emp * bf; dy *= emp * inv * bf; // Fernglas: enger Blick = feinere Bewegung
	if (ich.imAuto >= 0) kam.versatz -= dx * 0.005; else kam.gier -= dx * 0.005;
	kam.neig = THREE.MathUtils.clamp(kam.neig + dy * 0.004, -0.12, 1.35);
	kam.mausZeit = performance.now();
}
const taste = (...codes) => codes.some(c => tasten.has(c)) ? 1 : 0;
// Tastatur, Touch-Steuerknüppel und Controller zusammengefasst: vor/quer von -1 bis 1 (quer: links positiv).
// Im Auto zählen gas/brems (0 bis 1, analog): Der Controller gibt Gas mit RT und bremst mit LT, sein linker Stick lenkt nur.
const begrenze = v => Math.max(-1, Math.min(1, v));
const RUHE = { vor: 0, quer: 0, gier: 0, rennen: false, gas: 0, brems: 0, stopp: false, handbremse: false, hupe: false, hoch: 0 };
const imFlugzeugAmSteuer = () => ich.imAuto >= 0 && ich.sitz === 0 && !!fz(ich.imAuto)?.istFlugzeug; // Flugzeug: LB/RB sind Seitenruder, nicht Karte
const HALT = { ...RUHE, handbremse: true }; // Tuning-Menü offen: Das Auto bleibt stehen
const steuer = () => (auswahl.offen || karte.offen || schnell.offen || einst.offen || rennen?.menueOffen) ? RUHE : tuning.offen ? HALT : ({ // Fahrzeug-Menü offen: Figur und Fahrzeug bekommen keine Eingaben
	vor: begrenze(taste('KeyW') - taste('KeyS') - touch.y - pad.ly),
	quer: begrenze(taste('KeyA') - taste('KeyD') - touch.x - pad.lx),
	rennen: !!taste('ShiftLeft', 'ShiftRight') || touch.rennen || padRennen,
	gas: Math.min(1, taste('KeyW') + Math.max(0, -touch.y) * 1.25 + pad.rt),
	brems: Math.min(1, taste('KeyS') + Math.max(0, touch.y) * 1.25 + pad.lt),
	stopp: touch.bremse,                // Touch-Knopf „Bremse“: nur bremsen, nicht rückwärts
	handbremse: !!taste('Space') || touch.hand || pad.haelt(KNOPF.A) || pad.haelt(KNOPF.RB),
	hupe: !!taste('KeyH') || pad.haelt(KNOPF.L3) && ich.imAuto >= 0 || touch.hupe, // Controller: Hupe auf L3 im Fahrzeug (R3 = Rückblick), Wunsch 16.12.
	hoch: begrenze(taste('Space') - taste('ShiftLeft', 'ShiftRight') + (touch.hoch ? 1 : 0) - (touch.runter ? 1 : 0) + pad.rt - pad.lt), // Hubschrauber · Flugzeug: Schub mehr/weniger
	gier: begrenze(taste('KeyZ') - taste('KeyX') + (pad.haelt(KNOPF.LB) ? 1 : 0) - (pad.haelt(KNOPF.RB) ? 1 : 0)), // Flugzeug: Seitenruder (Z/X bzw. Y/X auf deutscher Tastatur, Schultertasten)
});

// Controller einmal pro Bild: rechter Stick = Kamera, dazu die Knöpfe (Belegung wie in GTA, siehe LIESMICH.md).
// Sticks und Schultertasten für Laufen/Fahren liest steuer() direkt.
let stickZeit = 0;                  // letzter Schritt im Fahrzeug-Menü per Stick (ms)
let padRennen = false;              // Sprint per L3 aktiv
let padLang = false;                // „Ansicht lange gehalten“ ist für diesen Druck schon ausgelöst
// Startbildschirm mit dem Controller (Wunsch 12.12.2026: alles ohne Maus/Tastatur): Steuerkreuz/linker Stick springt zum nächsten Knopf
// in die Richtung (Reiter, Auswahlfelder, Spiel eröffnen, Einstellungen, Beenden), A drückt ihn, LB/RB wechselt den Reiter,
// rechter Stick dreht die Figur, Menü/Options öffnet die Einstellungen. Der Name bleibt (ohne Tastatur) der zuletzt benutzte bzw. „Spieler“.
let menueFokus = null, startMenue = null;
const menueKnoepfe = () => [...el('menue').querySelectorAll('button')].filter(b => b.offsetParent && !b.disabled && (b.id !== 'beitreten' || el('code').value.trim().length === 5)); // Beitreten nur mit Code (Einladungslink)
function setzeMenueFokus(b) {
	menueFokus?.classList.remove('padFokus'); menueFokus = b;
	if (b) { b.classList.add('padFokus'); b.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
}
function menueSchritt(dx, dy) {
	const k = menueKnoepfe(); if (!k.length) return;
	if (!menueFokus || !k.includes(menueFokus)) { setzeMenueFokus(el('eroeffnen')?.offsetParent ? el('eroeffnen') : k[0]); return; }
	const a = menueFokus.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
	let best = null, bs = Infinity;
	for (const b of k) {
		if (b === menueFokus) continue;
		const r = b.getBoundingClientRect(), ddx = r.left + r.width / 2 - ax, ddy = r.top + r.height / 2 - ay;
		const vor = dx ? ddx * dx : ddy * dy; if (vor <= 4) continue;           // nur Knöpfe in Richtung
		const s = vor + (dx ? Math.abs(ddy) : Math.abs(ddx)) * 2.5;              // bevorzugt gerade Linie
		if (s < bs) { bs = s; best = b; }
	}
	if (best) setzeMenueFokus(best);
}
function bedieneStartMitPad(dt, jetzt) {
	const sx = Math.abs(pad.lx) > 0.6 ? Math.sign(pad.lx) : 0, sy = Math.abs(pad.ly) > 0.6 ? Math.sign(pad.ly) : 0;
	if ((sx || sy) && jetzt - stickZeit > 220) { stickZeit = jetzt; menueSchritt(sy ? 0 : sx, sy); } else if (!sx && !sy) stickZeit = 0;
	if (pad.gedrueckt(KNOPF.LINKS)) menueSchritt(-1, 0);
	if (pad.gedrueckt(KNOPF.RECHTS)) menueSchritt(1, 0);
	if (pad.gedrueckt(KNOPF.HOCH)) menueSchritt(0, -1);
	if (pad.gedrueckt(KNOPF.RUNTER)) menueSchritt(0, 1);
	if (!menueFokus && (pad.gedrueckt(KNOPF.A) || pad.gedrueckt(KNOPF.B))) { menueSchritt(0, 0); return; }
	if (pad.gedrueckt(KNOPF.A) && menueFokus) { const b = menueFokus; b.click(); requestAnimationFrame(() => { if (!b.isConnected || !b.offsetParent) setzeMenueFokus(null); }); }
	if (pad.gedrueckt(KNOPF.LB) || pad.gedrueckt(KNOPF.RB)) { // Reiter wechseln
		const reiter = [...el('menue').querySelectorAll('[role="tab"], .mReiter button, .mTabs button')].filter(b => b.offsetParent);
		if (reiter.length) { const i = reiter.findIndex(b => b.classList.contains('an') || b.getAttribute('aria-selected') === 'true'); const n = reiter[(Math.max(0, i) + (pad.gedrueckt(KNOPF.RB) ? 1 : -1) + reiter.length) % reiter.length]; n.click(); }
	}
	if (pad.rx) startMenue?.drehe?.(-pad.rx * dt * 3);
}
// Spiel beenden (Startbildschirm und Schnellmenü): Vollbild verlassen, Fenster schließen. Ein normaler Browser-Tab lässt sich
// von der Seite aus nicht schließen (nur App-Fenster/Lesezeichen-App) – dann bleibt ein schwarzer Schirm „Spiel beendet“, A startet neu.
// Spiel neu laden ohne Cache (Schnellmenü, 12.12.): Zwischenspeicher und evtl. Service Worker leeren, dann die Seite mit frischer
// Adresse (?neu=Zeit) holen – der Browser kann die alte index.html nicht nehmen, und die neue verweist per ?v=STAND auf alle neuen Dateien.
async function neuLaden() {
	kurzTipp('Lade die neueste Version …', 3000);
	try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch { /* egal */ }
	try { for (const r of (await navigator.serviceWorker?.getRegistrations?.()) || []) await r.unregister(); } catch { /* egal */ }
	const u = new URL(location.href); u.searchParams.set('neu', Date.now().toString(36));
	location.replace(u.toString());
}
let beendetSchirm = null;
function spielBeenden() {
	try { if (document.fullscreenElement) document.exitFullscreen?.(); } catch { /* egal */ }
	try { window.close(); } catch { /* geht nicht überall */ }
	setTimeout(() => {
		if (beendetSchirm) return;
		beendetSchirm = document.createElement('div'); beendetSchirm.id = 'beendet';
		beendetSchirm.innerHTML = '<div><b>Spiel beendet</b><p>Der Browser lässt das Schließen des Tabs von hier aus nicht zu.<br>Du kannst den Tab jetzt schließen oder den Fernseher ausmachen.</p><button type="button">Neu starten (A)</button></div>';
		beendetSchirm.querySelector('button').addEventListener('click', () => location.reload());
		document.body.appendChild(beendetSchirm); zustand = 'beendet';
	}, 250);
}
el('beendenStart')?.addEventListener('click', spielBeenden);
function bedieneController(dt, jetzt) {
	pad.lies(jetzt);
	// Einstellungen: auch im Startbildschirm per Menü/Options öffnen; offen: Steuerkreuz/linker Stick wählt Zeile und Wert, A nächster Wert, B oder Menü zu
	if (pad.verbunden && einst.offen) {
		const sx = Math.abs(pad.lx) > 0.6 ? Math.sign(pad.lx) : 0, sy = Math.abs(pad.ly) > 0.6 ? Math.sign(pad.ly) : 0;
		if ((sx || sy) && jetzt - stickZeit > 260) { stickZeit = jetzt; einst.bewege(sy ? 0 : sx, sy); } else if (!sx && !sy) stickZeit = 0;
		if (pad.gedrueckt(KNOPF.LINKS)) einst.bewege(-1, 0);
		if (pad.gedrueckt(KNOPF.RECHTS)) einst.bewege(1, 0);
		if (pad.gedrueckt(KNOPF.HOCH)) einst.bewege(0, -1);
		if (pad.gedrueckt(KNOPF.RUNTER)) einst.bewege(0, 1);
		if (pad.gedrueckt(KNOPF.A)) einst.tue();
		else if (pad.gedrueckt(KNOPF.B) || pad.gedrueckt(KNOPF.MENUE)) einst.schliesse();
		return;
	}
	if (pad.verbunden && zustand === 'menue' && pad.gedrueckt(KNOPF.MENUE)) { einst.oeffne(); return; }
	if (pad.verbunden && zustand === 'menue' && !el('menue').hidden) { bedieneStartMitPad(dt, jetzt); return; }
	if (pad.verbunden && beendetSchirm) { if (pad.gedrueckt(KNOPF.A)) location.reload(); return; }
	if (!pad.verbunden || zustand !== 'spiel') return;
	if (maulwurf?.padSteuer(pad, dt, jetzt)) return; // Maulwurfsalarm: im Stollen gilt die eigene Controller-Belegung
	// Fahrzeug-Menü: Steuerkreuz runter öffnet. Offen: Steuerkreuz/linker Stick wählt, A holt, X schaltet „direkt einsteigen“, B schließt.
	// Tuning-Menü: Steuerkreuz/linker Stick hoch/runter = Zeile, links/rechts = Wert, A oder B = fertig; rechter Stick dreht weiter die Kamera
	if (tuning.offen) {
		const sx = Math.abs(pad.lx) > 0.6 ? Math.sign(pad.lx) : 0, sy = Math.abs(pad.ly) > 0.6 ? Math.sign(pad.ly) : 0;
		if ((sx || sy) && jetzt - stickZeit > 230) { stickZeit = jetzt; tuning.bewege(sy ? 0 : sx, sy); } else if (!sx && !sy) stickZeit = 0;
		if (pad.gedrueckt(KNOPF.LINKS)) tuning.bewege(-1, 0);
		if (pad.gedrueckt(KNOPF.RECHTS)) tuning.bewege(1, 0);
		if (pad.gedrueckt(KNOPF.HOCH)) tuning.bewege(0, -1);
		if (pad.gedrueckt(KNOPF.RUNTER)) tuning.bewege(0, 1);
		if (pad.gedrueckt(KNOPF.LB)) tuning.wechsleTab(-1);
		if (pad.gedrueckt(KNOPF.RB)) tuning.wechsleTab(1);
		if (pad.gedrueckt(KNOPF.A) || pad.gedrueckt(KNOPF.B) || pad.gedrueckt(KNOPF.MENUE)) tuning.schliesse();
		if (pad.rx || pad.ry) tuning.drehe(-pad.rx * dt * 2.6, pad.ry * dt * 1.6); // rechter Stick dreht die Vorschau
		return;
	}
	// Karte: linker Stick verschiebt, RT/LT oder Steuerkreuz hoch/runter zoomen, A = auf mich, Y = ganze Karte, B/LB/Menü = zu
	if (karte.offen) {
		if (pad.lx || pad.ly) karte.verschiebe(pad.lx * dt * 700, pad.ly * dt * 700);
		const z = pad.rt - pad.lt + (pad.haelt(KNOPF.HOCH) ? 1 : 0) - (pad.haelt(KNOPF.RUNTER) ? 1 : 0); if (z) karte.zoomen(Math.pow(2.2, z * dt));
		if (pad.gedrueckt(KNOPF.A)) karte.mitte();
		if (pad.gedrueckt(KNOPF.Y)) karte.ganz();
		if (pad.gedrueckt(KNOPF.B) || pad.gedrueckt(KNOPF.LB) || pad.gedrueckt(KNOPF.MENUE)) karte.schliesse();
		return;
	}
	// Schnellmenü: Steuerkreuz/linker Stick wählt, A löst aus, B zurück/zu, Menü/Options schließt
	if (schnell.offen) {
		const sx = Math.abs(pad.lx) > 0.6 ? Math.sign(pad.lx) : 0, sy = Math.abs(pad.ly) > 0.6 ? Math.sign(pad.ly) : 0;
		if ((sx || sy) && jetzt - stickZeit > 260) { stickZeit = jetzt; schnell.bewege(sx, sx ? 0 : sy); } else if (!sx && !sy) stickZeit = 0;
		if (pad.gedrueckt(KNOPF.LINKS)) schnell.bewege(-1, 0);
		if (pad.gedrueckt(KNOPF.RECHTS)) schnell.bewege(1, 0);
		if (pad.gedrueckt(KNOPF.HOCH)) schnell.bewege(0, -1);
		if (pad.gedrueckt(KNOPF.RUNTER)) schnell.bewege(0, 1);
		if (pad.gedrueckt(KNOPF.A)) schnell.tue();
		else if (pad.gedrueckt(KNOPF.B)) schnell.zurueck();
		else if (pad.gedrueckt(KNOPF.MENUE)) schnell.schliesse();
		return;
	}
	// Renn-Menü (Startbogen): Steuerkreuz/linker Stick wählt die Strecke, A startet, B schließt
	if (rennen?.menueOffen) {
		const sy = Math.abs(pad.ly) > 0.6 ? Math.sign(pad.ly) : 0;
		if (sy && jetzt - stickZeit > 260) { stickZeit = jetzt; rennen.padBewege(sy); } else if (!sy) stickZeit = 0;
		if (pad.gedrueckt(KNOPF.HOCH)) rennen.padBewege(-1);
		if (pad.gedrueckt(KNOPF.RUNTER)) rennen.padBewege(1);
		if (pad.gedrueckt(KNOPF.LINKS) || pad.gedrueckt(KNOPF.LB)) rennen.padSeite(-1);  // Art: Zeitfahren / Rennen / Drift
		if (pad.gedrueckt(KNOPF.RECHTS) || pad.gedrueckt(KNOPF.RB)) rennen.padSeite(1);
		if (pad.gedrueckt(KNOPF.A)) rennen.padOk();
		else if (pad.gedrueckt(KNOPF.Y)) rennen.padY();                                    // allein starten
		else if (pad.gedrueckt(KNOPF.B) || pad.gedrueckt(KNOPF.MENUE)) rennen.padZu();
		return;
	}
	// Rennen: Einladung eines Mitspielers annehmen (Y) · in der Lobby als Gast: B = raus
	if (rennen?.einladung && pad.gedrueckt(KNOPF.Y)) { rennen.padY(); return; }
	if (rennen?.lobbyOffen && pad.gedrueckt(KNOPF.B)) { rennen.padZu(); return; }
	if (auswahl.offen) {
		const sx = Math.abs(pad.lx) > 0.6 ? Math.sign(pad.lx) : 0, sy = Math.abs(pad.ly) > 0.6 ? Math.sign(pad.ly) : 0;
		if ((sx || sy) && jetzt - stickZeit > 260) { stickZeit = jetzt; auswahl.bewege(sx, sx ? 0 : sy); } else if (!sx && !sy) stickZeit = 0;
		if (pad.gedrueckt(KNOPF.LINKS)) auswahl.bewege(-1, 0);
		if (pad.gedrueckt(KNOPF.RECHTS)) auswahl.bewege(1, 0);
		if (pad.gedrueckt(KNOPF.HOCH)) auswahl.bewege(0, -1);
		if (pad.gedrueckt(KNOPF.RUNTER)) auswahl.bewege(0, 1);
		if (pad.gedrueckt(KNOPF.X)) auswahl.schalteEin();
		if (pad.gedrueckt(KNOPF.A)) auswahl.hole();
		else if (pad.gedrueckt(KNOPF.B) || pad.gedrueckt(KNOPF.MENUE)) auswahl.schliesse();
		return;
	}
	if (talwiese?.padFokus(pad, dt, jetzt)) { // Minispiel mit Fenster: Controller gehört nur dem Spiel; rechter Stick dreht weiter die Kamera
		if (pad.rx || pad.ry) { const emp = EMPFINDLICH[einst.werte.kamEmpf] || 1; kam.gier -= pad.rx * emp * dt * 2.6; kam.neig = THREE.MathUtils.clamp(kam.neig + pad.ry * emp * dt * 1.6, -0.12, 1.35); kam.mausZeit = jetzt; }
		return;
	}
	if (pad.gedrueckt(KNOPF.RUNTER) && !talwiese?.padSperrt() && !waffen?.fern?.an) { if (aufTuning()) oeffneTuning(); else auswahl.oeffne(); return; } // auf der Tuning-Fläche: Tuning statt Fahrzeug-Menü (in einem Spiel der Talwiese gesperrt)
	if (pad.rx || pad.ry) {
		const emp = (EMPFINDLICH[einst.werte.kamEmpf] || 1) * (waffen?.fern?.blickFaktor() ?? 1), inv = einst.werte.kamInvY === 'an' ? -1 : 1; // Einstellungen (Fernglas: feiner)
		if (ich.imAuto >= 0) kam.versatz -= pad.rx * emp * dt * 2.6; else kam.gier -= pad.rx * emp * dt * 2.6;
		kam.neig = THREE.MathUtils.clamp(kam.neig + pad.ry * emp * inv * dt * 1.6, -0.12, 1.35);
		kam.mausZeit = jetzt;
	}
	const drin = ich.imAuto >= 0;
	// Karte (LB) und Schnellmenü (Menü/Options)
	if (pad.gedrueckt(KNOPF.LB) && !imFlugzeugAmSteuer()) { karte.oeffne(); return; }
	if (pad.gedrueckt(KNOPF.MENUE)) { schnell.oeffne(); return; }
	if (pad.gedrueckt(KNOPF.Y)) einAus();
	// X: zu Fuß springen · als Fahrer am Startbogen (Sportwagen) Rennen starten, im Rennen halten = abbrechen · als Mitfahrer Sitz wechseln
	if (pad.gedrueckt(KNOPF.X)) { if (drin) { if (!(ich.sitz === 0 && rennen?.padKnopf())) platzWechsel(); } else if (!rennen?.padKnopf() && !talwiese?.xFrei?.()) springe(); } // (Ball-Buggy: X = Boost) zu Fuß am Startbogen: X öffnet das Renn-Menü
	if (pad.haelt(KNOPF.X) && pad.haltZeit(KNOPF.X) > 900 && rennen?.laeuft) rennen.padAbbruch();
	const kickt = !!talwiese?.fussball?.aktiv; // Fußball: A (PS X) = Pass, B (PS Kreis) = Schuss statt Springen / Kamera zurück
	if (!drin && !kickt && pad.gedrueckt(KNOPF.A) && jetzt - Math.max(auswahl.zuZeit, schnell.zuZeit, karte.zuZeit, einst.zuZeit) > 400) springe();   // A = springen
	// L3 (linken Stick drücken) = sprinten wie in GTA/CoD: bleibt an, bis der Stick losgelassen wird
	if (!drin && pad.gedrueckt(KNOPF.L3)) padRennen = true;
	if (drin || Math.hypot(pad.lx, pad.ly) < 0.25) padRennen = false;
	// B zu Fuß: tippen = hocken, länger drücken = hinlegen (R3 stellt die Kamera zurück)
	const bFuss = !drin && !kickt && kannHocken();
	if (bFuss && pad.gedrueckt(KNOPF.B)) bUnten = 1;
	if (bUnten === 1 && pad.haltZeit(KNOPF.B) > 420) { bUnten = 2; if (bFuss) schalteHaltung(2); }
	if (pad.losgelassen(KNOPF.B)) { if (bUnten === 1 && bFuss) schalteHaltung(1); bUnten = 0; }
	if ((pad.gedrueckt(KNOPF.B) && !kickt && !bFuss) || pad.gedrueckt(KNOPF.R3)) { kam.versatz = 0; kam.mausZeit = 0; if (!drin) kam.gier = ich.blick; dauerTipp = ''; } // zurück: Kamera hinter die Figur, Hinweis weg
	if (pad.gedrueckt(KNOPF.HOCH) && !talwiese?.padSperrt() && !waffen?.fern?.an) setzeFahrzeugLicht(!fahrzeugLichtAn());
	// Ansicht/Share oder Touchpad-Klick (PlayStation): kurz drücken = nächste Kamera-Stufe wie in GTA (zählt beim Loslassen),
	// ca. 1 s halten = zurück zum Startpunkt (nur zu Fuß).
	for (const k of [KNOPF.ANSICHT, KNOPF.TOUCHPAD]) {
		if (pad.losgelassen(k) && pad.haltDauer(k) < 1000) naechsteKamStufe();
		if (pad.haltZeit(k) >= 1000 && !padLang) { padLang = true; if (talwiese?.bauset?.padLang()) { /* Joint weglegen bzw. sitzend: Halten = Joint-Bauset (bauset.js) */ } else if (!drin) setzeAuf(ich.start); else kurzTipp('Zurück zum Start geht nur zu Fuß.'); }
	}
	if (!pad.haelt(KNOPF.ANSICHT) && !pad.haelt(KNOPF.TOUCHPAD)) padLang = false;
	const radZeit = waffen?.radOffen || (ich.imAuto < 0 && pad.haltZeit(KNOPF.LINKS) > 180); // Steuerkreuz links länger halten = Waffenrad (waffen.js), dann zoomt die Kamera nicht mit
	const zoom = (pad.haelt(KNOPF.RECHTS) && !talwiese?.bauset?.zoomSperre() ? 1 : 0) - (pad.haelt(KNOPF.LINKS) && !radZeit ? 1 : 0);   // Steuerkreuz links/rechts: Kamera näher/weiter
	if (zoom) kam.zoom = THREE.MathUtils.clamp(kam.zoom * (1 + zoom * dt * 0.9), 0.6, 14);
}

// ---------- Menü ----------
async function ladeSchluessel() {
	const r = await fetch('google-key.txt', { cache: 'no-store' }).catch(() => null);
	const text = r && r.ok ? (await r.text()).trim() : '';
	if (!text) throw new Error('Die Datei google-key.txt fehlt oder ist leer (Google-Schlüssel).');
	return text;
}

startMenue = starteMenue({
	// „Spiel eröffnen“: dieser Spieler ist Gastgeber.
	async beiEroeffnen(profil) {
		ich.name = profil.name; ich.look = profil.look; ich.id = 'gastgeber';
		let code = wieder?.code || neuerCode(), offen = false;
		for (let k = 0; wieder?.code && k < 6 && !offen; k++) { // nach einem Grafikaussetzer: derselbe Code, der Vermittler gibt ihn erst nach ein paar Sekunden frei
			try { await netz.eroeffne(code); offen = true; } catch (e) { try { netz.peer?.destroy(); } catch { /* egal */ } if (k === 5) code = neuerCode(); else await new Promise(r => setTimeout(r, 2500)); }
		}
		try { if (!offen) await netz.eroeffne(code); zeigeRaum(code); }
		catch (e) { console.warn('Mehrspieler nicht erreichbar:', e); zeigeRaum(null); }
		netz.beiNachricht = vomMitspieler; netz.beiAustritt = entferneAnderen;
		await starteWelt();
		camera.position.set(0, 320, -90); camera.lookAt(0, 0, 0); // erst von oben, bis die Welt geladen ist
		zustand = 'laden-gastgeber';
	},
	// „Beitreten“: mit Code zum Gastgeber verbinden.
	async beiBeitreten(profil, code) {
		ich.name = profil.name; ich.look = profil.look;
		let fertig, abbruch;
		const begruessung = new Promise((ok, nein) => { fertig = ok; abbruch = nein; });
		netz.beiNachricht = (id, m) => {
			if (m?.t === 'willkommen') { if (wiederWillkommen) wiederWillkommen(m); else fertig(m); }
			else if (m?.t === 'voll') abbruch(new Error('Das Spiel ist voll (6 Spieler).'));
			else vomGastgeber(m);
		};
		netz.beiTrennung = () => verbindeNeu(code); // Leitung zu: von selbst neu verbinden (siehe verbindeNeu)
		await netz.tritt(code);
		netz.sende({ t: 'hallo', n: ich.name, k: ich.look });
		const m = await Promise.race([begruessung, new Promise((_, nein) => setTimeout(() => nein(new Error('Der Gastgeber antwortet nicht. Lädt seine Welt noch?')), 30000))]);
		ich.id = netz.meineId; letztesW = performance.now();
		ich.start.set(zahl(m.start?.[0]), zahl(m.start?.[1]), zahl(m.start?.[2]));
		zeitVomGastgeber = m.zeit && typeof m.zeit === 'object' ? { z: +m.zeit.z, r: +m.zeit.r } : null; // nur wenn der Gastgeber einen Zeit-Testschalter nutzt
		zeigeRaum(code);
		await starteWelt();
		camera.position.set(ich.start.x, ich.start.y + 60, ich.start.z - 40); camera.lookAt(ich.start);
		zustand = 'laden-mitspieler';
	},
});

if (wieder) { // nach einem Grafikaussetzer ohne Klick weiter: Name und Figur stehen im Browser, das Menü füllt sie vor
	if (wieder.gast) { el('code').value = wieder.code; el('beitreten').click(); } else el('eroeffnen').click();
	setTimeout(() => { neustarts = 0; }, 10 * 60000); // zehn Minuten ohne Aussetzer: wieder von vorn zählen
}

// Welche Welt? Standard ist die scharfe Welt aus Amtsdaten. Mit ?welt=google lädt zum Vergleich der Google-Scan.
const GOOGLE = PARAM.get('welt') === 'google';
if (GOOGLE) el('quellen').querySelector('b').hidden = false;

// Figuren und Autos werfen echte Schatten, wenn die Welt das kann; sonst bleibt der Schatten-Fleck.
function mitSchatten(objekt) {
	if (!welt?.echteSchatten) return;
	objekt.traverse(o => { if (!o.isMesh) return; if (o.userData.fleck) o.visible = false; else if (!o.userData.keinSchatten) o.castShadow = true; });
}

// Der Boden fürs Spiel: Gelände der Welt, auf dem Landeplatz die Betonfläche. Autos, Heli und Figur fragen hier.
const grund = {
	boden(x, z, y, weit) {
		const g = welt.boden(x, z, y, weit), p = platz ? platz.hoehe(x, z) : null;
		return g && p !== null && p > g.y ? { ...g, y: p } : g;
	},
	blockiert(x, z, r, y) { return welt.blockiert ? welt.blockiert(x, z, r, y) : null; }, // y (optional): Höhe dessen, der fragt (Hubschrauber im Talwiese-Hangar)
	decke(x, z, y) { return welt.decke ? welt.decke(x, z, y) : undefined; }, // Decke über einem Fluggerät (Talwiese: Hangar, Bodenluke)
	faelleLaterne(s, sin, cos) { welt.faelleLaterne?.(s, sin, cos); },   // Laterne umfahren (welt_amt.js)
	// 12.12.2026: fehlte bisher, deshalb kippten Zäune im Spiel nie (autos.js/moto.js prüfen welt.faelleZaun bzw. welt.strauchBei)
	faelleZaun(b, x, z, sin, cos) { return welt.faelleZaun ? welt.faelleZaun(b, x, z, sin, cos) : 0; },
	strauchBei(x, z) { return welt.strauchBei ? welt.strauchBei(x, z) : false; },
	bachNaehe(x, z) { return welt.harz?.bach?.naehe(x, z) || 0; }, // Rauschen der Ilse (ton.js)
};
// Ohne Gastgeber (allein gestartet oder Verbindung weg) entscheidet jeder selbst über Sitzplätze.
const allein = () => netz.istGastgeber || !netz.aktiv || getrennt;
function kurzTipp(text, ms = 1800) { dauerTipp = text; setTimeout(() => { if (dauerTipp === text) dauerTipp = ''; }, ms); }

async function starteWelt() {
	if (GOOGLE) {
		const { Welt } = await import('./welt_google.js');
		welt = new Welt(scene, camera, renderer, await ladeSchluessel());
	} else {
		const { Welt, sitzplaetzeImUmkreis } = await import('./welt_amt.js');
		sitzplaetze = sitzplaetzeImUmkreis || null;
		welt = new Welt(scene, camera, renderer, { sonne, himmelLicht });
		try { flugplatz = new Flugplatz(welt, scene); } catch (e) { console.warn('Flugplatz nicht geladen:', e); } // vor welt.lade(): das Gelände der Kacheln wird dort eingeebnet
		try { brocken = new Brocken(welt, scene, { brettstaender: false }); await brocken.lade('daten/brocken.json'); brocken.winter = WINTER.w; } catch (e) { console.warn('Brocken nicht geladen:', e); brocken = null; } // vor dem Kachelbau (Bewuchs-Sperren); eigener Ständer aus, der Start der Snowboard-Strecke (skistrecke.js) gilt
		try { zuckerfabrik = new Zuckerfabrik(welt, scene); await zuckerfabrik.lade('daten/zuckerfabrik.json'); zuckerfabrik.winter = WINTER.w; } catch (e) { console.warn('Zuckerfabrik nicht geladen:', e); zuckerfabrik = null; } // ebenfalls vor dem Kachelbau (keine Bäume im Werk)
		{ // Harz: drei weitere Bauten gleichzeitig laden; fehlt einer, läuft das Spiel ohne ihn weiter
			const lade = async (name, bau, datei) => { try { const m = bau(); await m.lade(datei); return m; } catch (e) { console.warn(name + ' nicht geladen:', e); return null; } };
			[brockenbahn, talsperre, gewHarz] = await Promise.all([
				lade('Brockenbahn', () => new Brockenbahn(welt, scene, {}), 'daten/brockenbahn.json'), // vor dem ersten baue() des Brockens: ersetzt dort Spirale und stehenden Zug
				lade('Eckertalsperre', () => new Eckertalsperre(welt, scene), 'daten/eckertalsperre.json'),
				lade('Gewässer Harz', () => new GewaesserHarz(welt, scene), 'daten/gewaesser_harz.json'),
				...ORTE.map(async ([key, name, Klasse, datei]) => { orte[key] = await lade(name, () => new Klasse(welt, scene), datei); })]);
		}
		schattenAnwenden(); // Einstellungen: Schatten-Schalter einhängen
		el('lade').hidden = false;
		welt.qualitaet(qEff());
		await ladeTalwieseDaten(); // Talwiese: Sperrkreise für Bäume/Büsche gelten, bevor die Kacheln dort entstehen
		welt.wrTreff = { bereinige: (t, d) => treffBereinige(welt, t, d) }; // vor dem Laden: Treffpunkt Wernigerode von Kachelbäumen, -autos und -häusern frei halten
		await welt.lade();
		bewuchsSchalten(); // Einstellungen
		{ const { Zaeune } = await import('./welt_zaeune.js'); welt.zaeune = new Zaeune(welt, scene); } // Zäune
		// Tageszeit wie in echt (echte Uhr; Testschalter ?zeit=22:30 und ?zeitraffer=60)
		const { Tageszeit } = await import('./tageszeit.js');
		tageszeit = new Tageszeit({ scene, camera, param: PARAM, handy: HANDY, stufe: () => STUFEN[stufe].name });
		optik.verbinde({ tageszeit });
		if (welt) welt.tageszeit = tageszeit; // Flutlicht der Sportplätze (welt_sportplatz.js) liest lampenAn
		tageszeit.uebernimm(zeitVomGastgeber);
		// Talwiese (11.12.2026) wird nach dem Himmel gestartet, siehe unten
		{ const { Himmel } = await import('./himmel.js'); himmel = new Himmel({ scene, camera, tageszeit, welt, param: PARAM, stufe: () => alsHoch(STUFEN[stufe].name), an: einst.werte.himmelLeben !== 'aus' }); } // Himmel
		// Wetter (14.12.2026): echte Daten von Open-Meteo; Fehler dürfen das Spiel nicht aufhalten
		try {
			wetter = new Wetter({ scene, camera, renderer, param: PARAM, stufe: () => STUFEN[stufe].name, modus: einst.werte.wetter });
			wetter.verbinde({ tageszeit, himmel });
			setzeTageszeit(einst.werte.tageszeit); // gespeicherte Tageszeit (Einstellungen)
			wetter.drinnen = () => talwiese?.unterwelt?.unterTage?.(camera.position) || false; // unter Tage (Talwiese-Halle, Schacht, Tunnel) kein Niederschlag
		} catch (e) { console.warn('Wetter nicht geladen:', e); wetter = null; }
		// Talwiese (11.12.2026): Fehler dort dürfen das Spiel nicht aufhalten
		try {
			talwiese = await starteTalwiese({ scene, camera, renderer, welt, ich, andere, kam, grund, sonne, himmelLicht, steuer, tasten, pad, touch, kurzTipp, allein, netz, tageszeit: () => tageszeit, zustand: () => zustand, autos, fz, setzeHin, steheAuf,
				hangar: { arten: [HELI_ART, HELI2_ART], stelle: (art, ort) => allein() && autos.filter(a => a.gespawnt).length < SPAWN.gesamt ? spawne(art, 'hangar', ort) : null } }); // Hangar unter der Talwiese: der Gastgeber stellt dort Hubschrauber bereit (talwiese/luke.js)
			if (talwiese && sitzplaetze) { const weltSitze = sitzplaetze; sitzplaetze = (x, z, r) => { const a = weltSitze(x, z, r), b = talwiese.sitze(x, z, r); return b.length ? [...a, ...b].sort((p, q) => p.abstand - q.abstand) : a; }; }
		} catch (e) { console.warn('Talwiese nicht geladen:', e); talwiese = null; }
		try { fallschirm = new Fallschirm({ scene, ich, kam, grund, steuer, kurzTipp, andere, talwiese, landen: v => { if (v > 9) { stolper = { t: STOLPER_ZEIT, vx: Math.sin(ich.blick) * Math.min(8, v * 0.3), vz: Math.cos(ich.blick) * Math.min(8, v * 0.3) }; rumms(Math.min(1, v / 30)); } } }); talwiese?.teile.push(fallschirm); } catch (e) { console.warn('Fallschirm nicht geladen:', e); fallschirm = null; }
		try { if (talwiese) { snowboard = new Snowboard({ scene, camera, renderer, ich, kam, grund, welt: () => welt, steuer, kurzTipp, andere, talwiese, rumms }); talwiese.teile.push(snowboard); } } catch (e) { console.warn('Snowboard nicht geladen:', e); snowboard = null; } // Snowboard (30.12.2026)
			try { if (talwiese) { const { Fussball } = await import('./fussball.js'); talwiese.fussball = new Fussball(talwiese); talwiese.teile.push(talwiese.fussball); } } catch (e) { console.warn('Fußball nicht geladen:', e); } // Fußball-Minispiel auf den Sportplätzen (17.12.2026)
		try { fallstein = starteFallstein(talwiese); wetter?.meldeDrinnen(() => fallstein?.drinnen?.()); } catch (e) { console.warn('Fallstein nicht geladen:', e); fallstein = null; } // Fallstein: nutzt Steuerung und Anzeige der Talwiese; unter Hütten- und Segeldach kein Regen
		try { if (talwiese) { const { Bauset } = await import('./bauset.js'); talwiese.high = high; talwiese.bauset = new Bauset(talwiese); talwiese.bauset.egoGlut = () => egoHaende?.glut(camera, v3Glut) || null; talwiese.teile.push(talwiese.bauset); } } catch (e) { console.warn('Bauset nicht geladen:', e); } // Joint-Bauset (18.12.2026): sitzend auf Bank, Fahrzeugsitz, Wolke 7
		try { ilseReifen = starteIlse(talwiese); } catch (e) { console.warn('Ilse nicht geladen:', e); }
		try { hoefe = starteHoefe(talwiese); } catch (e) { console.warn('Höfe nicht geladen:', e); hoefe = null; } // Höfe: Rimbeck, Badersleben, Kater (nutzt Steuerung, Hinweise und Netzfeld der Talwiese)
		try { aral = starteAral(talwiese); wetter?.meldeDrinnen(() => aral?.drinnen()); } catch (e) { console.warn('Aral-Halle nicht geladen:', e); aral = null; } // Aral: Gebäude mit Innenräumen (Lobby)
		try { wrTreff = starteWrTreff(talwiese); if (wrTreff) welt.wrTreff = wrTreff; wetter?.meldeDrinnen(() => wrTreff?.drinnen()); } catch (e) { console.warn('Treffpunkt Wernigerode nicht geladen:', e); wrTreff = null; }
		welt.bahnnetz?.externe.push(() => { if (brockenbahn) brockenbahn.mit = !!ich.zug?.id.startsWith('bb:'); return brockenbahn?.kasten?.length ? brockenbahn.kasten.map((k, i) => ({ ...k, id: 'bb:' + i, boden: i > 0 ? k.y + 1.15 : null, halt: !!brockenbahn.z && brockenbahn.z.v < 0.3, name: 'Brockenbahn' })) : []; }); // Mitfahren auch im Dampfzug der Brockenbahn (welt_bahnnetz.js)
		if (talwiese) { talwiese.api.holeFlugzeug = art => holeFahrzeug(art, true); flugplatz?.verbinde(talwiese); brocken?.verbinde(talwiese); zuckerfabrik?.verbinde(talwiese); brockenbahn?.verbinde(talwiese); talsperre?.verbinde(talwiese); gewHarz?.verbinde(talwiese); for (const o of Object.values(orte)) o?.verbinde(talwiese); }
		try { maulwurf = starteMaulwurf(talwiese); wetter?.meldeDrinnen(() => maulwurf?.drinnen?.()); } catch (e) { console.warn('Maulwurfsalarm nicht geladen:', e); maulwurf = null; } // Maulwurfsalarm: nutzt Steuerung, Überblendung und Netzfeld der Talwiese
	}
	try { // Waffenrad und Paintball überall (src/waffen.js)
		waffen = new Waffen({ scene, camera, renderer, welt, ich, andere, pad, touch, kurzTipp, zustand: () => zustand, ton: talwiese?.ton, stufe: () => STUFEN[stufe].name, weit: () => qEff().weit, wetter: () => wetter,
			frei: () => !talwiese?.lenkt() && !ich.bank && !klettert,
			extraZiele: () => { const h = talwiese?.unterwelt?.halle; return h && camera.position.y < -4 ? [...(h.paintball || []), ...(h.ziele || [])].filter(o => o?.isObject3D) : []; },
			extraBoden: p => p.y < -4 ? (talwiese?.unterwelt?.boden(p.x, p.z, p.y + 0.6)?.y ?? null) : undefined });
		if (talwiese) talwiese.api.waffen = waffen;
	} catch (e) { console.warn('Waffen nicht geladen:', e); waffen = null; }
	try { leben = new Leben({ scene, camera, renderer, welt, ich, fahrzeuge: () => autos, stufe: () => STUFEN[stufe].name, wetter: () => wetter, tageszeit: { get dunkel() { return tageszeit?.dunkel; } } }); leben.setzeAn(einst.werte.orteLeben !== 'aus' && PARAM.get('leben') !== 'aus'); } catch (e) { console.warn('Leben nicht geladen:', e); leben = null; } // Leben in den Orten (src/leben.js)
	try { wild = new Wild({ scene, welt, ich, camera, lampe: () => waffen?.licht?.intensity > 0 ? waffen.licht : null, dunkel: () => waffen?.dunkelheit() ?? 0 }); } // Wildtiere (src/wild.js)
	catch (e) { console.warn('Wildtiere nicht geladen:', e); wild = null; }
	for (let i = 0; i <= HELI_ART; i++) if (!FUHRPARK[i]?.entfallen) baueFahrzeug(i, i); // die festen Fahrzeuge: Kennung = Art (entfallene Autos, z. B. der rote Golf, bleiben weg; ihre Kennung bleibt frei)
	// Die drei Autos vom Hof Ost (fest wie die auf dem Hof West): Kennung = Art (20–22), Stellplatz vom Hof. Nur wenn es den Hof in dieser Welt gibt.
	if (hoefe?.badersleben?.autoOrt) HOFAUTOS.forEach((h, i) => { h.ort = hoefe.badersleben.autoOrt(h); baueFahrzeug(HOF_ART0 + i, HOF_ART0 + i); });
	platz = new Landeplatz(scene); platz.update(performance.now(), welt);
	if (!GOOGLE) garage = new Garage(welt.sonder?.daten); // Tuning-Stelle in der Halle am Autohaus (Lage aus sonderbauten.json)
	spuren = new Spuren(scene);
	// Rennen: Startbogen, Tore, Anzeige (rennen.js)
	rennen = starteRennen({ scene, camera, ich, fz, grund, netz, allein, kurzTipp, tasten, handy: () => touch.aktiv, padAktiv: () => pad.aktiv,
		tasteText: () => pad.aktiv ? ' (X)' : touch.aktiv ? '' : ' (G)', abbruchText: () => pad.aktiv ? ' (X halten)' : touch.aktiv ? '' : ' (G)',
		bereit: (x, z) => welt.bereit(x, z, performance.now()), andereAnzahl: () => andere.size,
		steigeAus: () => steigeAus(true), setzeAuf: p => setzeAuf(p), holeAuto: art => holeFahrzeug(art, true) }); // Rennen: passendes Auto am Start (12.12.2026)
	ich.figur = baueFigur(ich.look);
	egoHaende = new EgoHaende({ himmelLicht, sonne });
	ich.figur.gruppe.add(baueSchatten(0.95, 0.95));
	ich.figur.gruppe.visible = false;
	scene.add(ich.figur.gruppe);
	mitSchatten(ich.figur.gruppe);
	el('lade').hidden = false;
}

function zeigeRaum(code) {
	const raum = el('raum');
	if (!code) { raum.textContent = 'Offline: Mehrspieler-Dienst nicht erreichbar.'; return; }
	const teilen = touch.aktiv && !!navigator.share;
	raum.innerHTML = 'Code <b></b><button type="button">' + (teilen ? 'Einladen' : 'Link kopieren') + '</button>';
	raum.querySelector('b').textContent = code;
	raum.querySelector('button').addEventListener('click', async ev => {
		const link = location.origin + location.pathname + '?raum=' + code + (new URLSearchParams(location.search).has('lokal') ? '&lokal=1' : '');
		// Am Handy öffnet sich das Teilen-Menü (WhatsApp usw.), am PC landet der Link in der Zwischenablage.
		if (teilen) { try { await navigator.share({ title: 'Osterwieck-Spiel', url: link }); } catch { /* abgebrochen */ } return; }
		try { await navigator.clipboard.writeText(link); ev.target.textContent = 'Kopiert'; }
		catch { prompt('Link zum Kopieren:', link); }
		setTimeout(() => { ev.target.textContent = 'Link kopieren'; }, 1500);
	});
}

// ---------- Welt einrichten (Gastgeber): Autos und Startplätze verteilen ----------
function richteWeltEin() {
	let plaetze = welt.stellplaetze ? welt.stellplaetze(14) : welt.sucheFlaechen(0, 0, 14, 100, 4, 7);
	if (plaetze.length < 8 && !welt.stellplaetze) plaetze = welt.sucheFlaechen(0, 0, 14, 180, 5, 7);
	// Notfall: einfach im Kreis um die Mitte verteilen
	for (let i = 0; plaetze.length < 8 && i < 40; i++) {
		const w = i * 2.4, r = 8 + i * 3, x = (welt.start?.x || 0) + Math.sin(w) * r, z = (welt.start?.z || 0) + Math.cos(w) * r, g = welt.boden(x, z, 0, 3000);
		if (g) plaetze.push({ x, y: g.y, z });
	}
	// Die Tuning-Halle bleibt frei: Stellplätze darin und davor fallen weg
	if (garage?.da) { const frei = plaetze.filter(p => !garage.inHalle(p.x, p.z, 3)); if (frei.length >= 8) plaetze = frei; }
	for (const a of autos) if (a.spec?.ort) a.stelleHeim(welt); // Autos mit festem Stellplatz (Hof West)
	const pkws = autos.filter(a => !a.istHeli && !a.spec.ort);
	for (let i = 0; i < pkws.length; i++) {
		const p = plaetze[i % plaetze.length];
		pkws[i].stelle(p.x, p.y, p.z, p.richtung ?? freieRichtung(p));
	}
	// Der Hubschrauber steht auf dem Landeplatz am Stadtrand
	platz.update(performance.now() + 2000, welt);
	const hg = grund.boden(LANDEPLATZ.x, LANDEPLATZ.z, 0, 3000);
	for (const a of autos) if (a.istHeli && hg) a.stelle(LANDEPLATZ.x, hg.y, LANDEPLATZ.z, LANDEPLATZ.drehung);
	starts = plaetze.slice(pkws.length);
	if (!starts.length) starts = [{ x: plaetze[0].x + 3, y: plaetze[0].y, z: plaetze[0].z }];
	// Spieler starten direkt an der Aral-Tankstelle (welt.start), je 2,5 m versetzt; besetzte/verbaute Punkte fallen weg
	if (welt.start) {
		const S = welt.start, vorn = [];
		for (let i = 0; i < 12; i++) {
			const x = S.x + (i % 4) * 2.5 - 3.75, z = S.z + Math.floor(i / 4) * 2.5 - 2.5, g = welt.boden(x, z, 0, 3000);
			if (g && !welt.blockiert(x, z, 0.6)) vorn.push({ x, y: g.y, z });
		}
		starts = vorn.concat(starts);
	}
	const s = starts[0]; ich.start.set(s.x, s.y, s.z);
	setzeMichAb();
	for (const w of wartende) begruesse(w.id, w.m);
	wartende = [];
}

// In welche Richtung ist an dieser Stelle am längsten frei? (Damit Autos längs zur Straße stehen.)
function freieRichtung(p) {
	let beste = 0, weit = -1;
	for (let k = 0; k < 8; k++) {
		const w = k * Math.PI / 8; let summe = 0;
		for (const sinn of [1, -1]) {
			let y = p.y;
			for (let d = 2; d <= 26; d += 2) {
				const g = welt.boden(p.x + Math.sin(w) * d * sinn, p.z + Math.cos(w) * d * sinn, y, 60);
				if (!g || Math.abs(g.y - y) > 0.35) break;
				y = g.y; summe += 2;
			}
		}
		if (summe > weit) { weit = summe; beste = w; }
	}
	return beste;
}

function setzeMichAb() {
	setzeAuf(ich.start);
	kam.gier = ich.blick = Math.atan2(-ich.start.x, -ich.start.z) || 0; // Blick zur Ortsmitte
	ich.figur.gruppe.visible = true;
	zustand = 'spiel'; spielSeit = performance.now(); if (wunschStufe < 0) schutz.starte(STUFEN[stufe].name);
	if (wieder) { setzeAuf({ x: wieder.p[0], y: wieder.p[1], z: wieder.p[2] }); kam.gier = ich.blick = wieder.g; kurzTipp('Die Grafikkarte hatte kurz ausgesetzt. Weiter geht es an derselben Stelle.', 6000); wieder = null; }
	else if (abgestuerzt) kurzTipp('Beim letzten Mal ging der Speicher aus: Bildqualität jetzt ' + STUFEN[stufe].name + ' (Einstellungen)', 6000);
	// Ladebildschirm und Anzeigen schaltet vorwaermer.bild() um, sobald die ersten Bilder flüssig kommen
	navigator.wakeLock?.request('screen').catch(() => {}); // Bildschirm bleibt an, auch wenn man nur lenkt
	if (pad.verbunden) kurzTipp('Controller verbunden', 3000);
	else if (touch.aktiv) kurzTipp('Oben rechts: Karte und Menü (alle Funktionen)', 5000); // Bedienung: Handy-Hinweis
}

function setzeAuf(p) {
	if (talwiese?.lenkt()) talwiese.beende(true); // Talwiese: aus Boot/Hängematte usw. heraus
	klettert = null; stolper = null; // kein Weiterklettern nach dem Versetzen
	fallschirm?.abbrechen(); // Fallschirmsprung endet beim Versetzen
	snowboard?.abbrechen(); // Snowboard: Fahrt endet beim Versetzen
	ich.bank = null; ich.haltung = 0; // wer saß oder lag, steht sofort
	const g = grund.boden(p.x, p.z, 0, 3000);
	ich.pos.set(p.x, g ? g.y : p.y, p.z); ich.vy = 0;
}


// ---------- Festgesteckt? Freisetzen (Menü, Wunsch 15.12.2026) ----------
// Sucht den nächsten freien Punkt im Umkreis von 1 bis 3 m, dann schrittweise weiter (bis 20 m), zuletzt die nächste Straße (bis 80 m).
// Frei = Boden darunter in passender Höhe, nichts im Weg (Haus, Baum, Mauer), kein Fahrzeug, kein Wasser; im Fahrzeug passt das ganze Fahrzeug.
// Zu Fuß: neue Stelle, Fall und Stolpern beendet. Im Fahrzeug (Fahrer): Fahrzeug aufgerichtet und mit Tempo 0 dorthin. Mitspieler sehen es über den normalen Funk-Stand.
function freiePunkte(r0, r1, schritt, winkel) { // Punkte auf Ringen um den Standort, nach Abstand sortiert
	const liste = [];
	for (let r = r0; r <= r1 + 1e-6; r += schritt) for (let k = 0; k < winkel; k++) { const w = (k + (r * 7) % 1) / winkel * Math.PI * 2; liste.push([r, w]); }
	return liste;
}
function punktFreiFuss(x, z, y0, jetzt) {
	const g = grund.boden(x, z, y0, 60); if (!g || Math.abs(g.y - y0) > 1.1) return null;
	if (grund.blockiert(x, z, FIGUR_R + 0.08, g.y + 0.3)) return null;
	if (ramm.figur(x, g.y, z, FIGUR_R, jetzt)) return null;
	if (y0 > -4 && talwiese?.imTeich?.(x, z, 0.2)) return null; // Teich der Talwiese
	if (welt.imFeld && !welt.imFeld(x, z)) return null;
	return g;
}
function punktFreiFahrzeug(a, x, z, y0) {
	const hl = a.kasten?.hl ?? 2.2, hb = a.kasten?.hb ?? 1, s = Math.sin(a.richtung), c = Math.cos(a.richtung);
	const g = grund.boden(x, z, y0, 60); if (!g || Math.abs(g.y - y0) > 0.8) return null;
	for (const [lx, lz] of [[0, 0], [0, hl], [0, -hl], [hb, hl * 0.7], [-hb, hl * 0.7], [hb, -hl * 0.7], [-hb, -hl * 0.7]]) {
		const px = x + c * lx + s * lz, pz = z - s * lx + c * lz, gg = grund.boden(px, pz, g.y, 60);
		if (!gg || Math.abs(gg.y - g.y) > 0.7 || grund.blockiert(px, pz, 0.45, g.y + 0.4)) return null;
	}
	for (const o of autos) if (o !== a && o.gruppe.visible && Math.abs(o.pos.y - g.y) < 2.5 && Math.hypot(o.pos.x - x, o.pos.z - z) < hl + (o.kasten?.hl ?? 2) + 0.2) return null;
	return g;
}
function freisetzen() {
	if (zustand !== 'spiel') return;
	const jetzt = performance.now();
	if (fallschirm?.aktiv) { kurzTipp('Im Fallschirmsprung geht das nicht.'); return; }
	let a = fz(ich.imAuto);
	if (a && ich.sitz > 0) { steigeAus(true); a = null; } // Mitfahrer: erst aussteigen, dann zu Fuß freisetzen
	if (!a && talwiese?.lenkt()) talwiese.beende(true); // Boot, Hängematte, Hoverbike …
	const hier = a ? a.pos : ich.pos, x0 = hier.x, z0 = hier.z;
	// Bezugshöhe = Boden unter mir (Nachbesserung 15.12.): wer in der Luft hängt (Sprung, Fall, auf +1,7 m teleportiert) oder im Fahrzeug federt, suchte vorher
	// mit der Luft-Höhe und fand Punkte nur 6–70 m weit weg, teils 0,5–2 m über dem Boden. Auch wer auf einer Mauer/einem Zaun/einer Bank steht, wird auf den Boden daneben gesetzt (boden() kennt Brücken und Decks, Zäune und Mauern nicht).
	let y0 = hier.y;
	{ const g0 = grund.boden(x0, z0, y0, 60); if (g0 && y0 > g0.y + 0.05) y0 = g0.y; }
	const ringe = [[1, 3, 0.5, 24], [3.5, 6, 0.5, 24], [7, 12, 1, 24], [13, 20, 1.5, 28]];
	let ziel = null;
	for (const [r0, r1, st, n] of ringe) {
		for (const [r, w] of freiePunkte(r0, r1, st, n)) {
			const x = x0 + Math.sin(w) * r, z = z0 + Math.cos(w) * r, g = a ? punktFreiFahrzeug(a, x, z, y0) : punktFreiFuss(x, z, y0, jetzt);
			if (g && (!ziel || r < ziel.r)) ziel = { x, y: g.y, z, r };
		}
		if (ziel) break;
	}
	if (!ziel) { // nächste Straße (Asphalt, Platten, Pflaster) bis 80 m
		for (let r = 22; r <= 80 && !ziel; r += 3) for (let k = 0; k < 32; k++) {
			const w = k / 32 * Math.PI * 2, x = x0 + Math.sin(w) * r, z = z0 + Math.cos(w) * r, g0 = grund.boden(x, z, y0, 60);
			if (!g0 || ![1, 2, 3, 6].includes(g0.b)) continue;
			const g = a ? punktFreiFahrzeug(a, x, z, y0) : punktFreiFuss(x, z, y0, jetzt);
			if (g) { ziel = { x, y: g.y, z, r }; break; }
		}
	}
	if (!ziel) { kurzTipp('Kein freier Platz in der Nähe gefunden. Probier „Zurück zum Start“.', 3500); return; }
	if (a) {
		const lage = ich.sitz === 0;
		if (lage) { a.stelle(ziel.x, ziel.y, ziel.z, a.richtung); a.tempo = 0; if (a.istMoto) { a.wh = a.whv = 0; a.lehn = 0; } ich.pos.copy(a.pos); }
	} else {
		klettert = null; stolper = null; ich.bank = null; ich.pos.set(ziel.x, ziel.y, ziel.z); ich.vy = 0; ich.amBoden = true; ich.figur.gruppe.rotation.x = 0;
	}
	kurzTipp('Freigesetzt (' + ziel.r.toFixed(1).replace('.', ',') + ' m versetzt).', 2200);
	wackel = 0; if (!netz.istGastgeber && netz.aktiv) letzterFunk = 0; // sofort funken: die anderen sehen die neue Stelle gleich
}

// ---------- Laufen ----------
function laufe(dt) {
	if (klettert) { klettereSchritt(dt); return; } // Klettern
	const { vor, quer, rennen } = stolper ? RUHE : steuer(); // wer stolpert, lenkt kurz nicht
	const staerke = Math.min(1, Math.hypot(vor, quer)); // Knüppel halb gedrückt = langsamer gehen
	let tempo = stolper ? stolpere(dt) : 0;
	if (staerke > 0) {
		const s = Math.sin(kam.gier), c = Math.cos(kam.gier);
		let dx = s * vor + c * quer, dz = c * vor - s * quer;
		const l = Math.hypot(dx, dz); dx /= l; dz /= l;
		tempo = (ich.haltung === 2 ? (rennen ? 1.3 : 0.75) : ich.haltung ? (rennen ? 2.8 : 1.6) : rennen ? 6.5 : 3.2) * staerke * (snowboard?.laufFaktor() ?? 1); // Board auf der Schulter: im Tiefschnee etwas langsamer
		const neuerBlick = zumWinkel(ich.blick, Math.atan2(dx, dz), Math.min(1, dt * (ich.haltung === 2 ? 4 : 12)));
		if (ich.haltung !== 2 || koerperFrei(ich.pos.x, ich.pos.z, neuerBlick) || !koerperFrei(ich.pos.x, ich.pos.z, ich.blick)) ich.blick = neuerBlick; // im Liegen drehen: Kopf und Füße nicht durch die Wand
		const w = tempo * dt;
		if (!(geheNach(dx, dz, w) || geheNach(Math.sign(dx), 0, Math.abs(dx) * w) || geheNach(0, Math.sign(dz), Math.abs(dz) * w))) tempo = 0;
	}
	// Höhe: dem Boden folgen oder fallen
	const g = grund.boden(ich.pos.x, ich.pos.z, ich.pos.y, 60);
	if (g) {
		const gy = Math.max(g.y, standHoehe()); // Klettern: auf Zaun, Mauer oder Bank stehen
		ich.amBoden = !(ich.vy > 0 || ich.pos.y > gy + 0.3);
		if (!ich.amBoden) { ich.vy -= 22 * dt; ich.pos.y = Math.max(gy, ich.pos.y + ich.vy * dt); } // Sprung oder Fall
		else { ich.vy = 0; ich.pos.y += (gy - ich.pos.y) * Math.min(1, dt * 14); }
	}
	ich.tempo = tempo;
	const fg = ich.figur.gruppe;
	fg.position.copy(ich.pos);
	fg.rotation.y = ich.blick;
	if (stolper) { fg.rotation.order = 'YXZ'; fg.rotation.x = 0.5 * Math.sin(Math.min(1, stolper.t / STOLPER_ZEIT) * Math.PI); } else if (fg.rotation.x) fg.rotation.x = 0; // im Stolpern nach vorn kippen
	ich.figur.bewege(dt, tempo); zeigeHaltung(ich.figur, ich.hg, ich.lg, tempo, ich.pos, ich.blick);
}

// ---------- Hocken und Hinlegen (29.12.2026, Wunsch: „damit man auch mal suchen und verstecken spielen kann“) ----------
// X / Y, Controller B kurz / lang, Handy-Knöpfe. Hocke: Tempo 1,6 (Shift 2,8) m/s, Kriechen 0,75 (1,3) m/s. Liegend kommt man unter Bänken, Picknicktischen, Leitplanken und
// Weidedraht durch und unter Fahrzeuge mit viel Bodenfreiheit; aufstehen geht nur, wo darüber Platz ist. Mitspieler sehen die Haltung (Feld h im Funk-Stand).
// Wer hockt oder liegt, hat kein Namensschild und fehlt auf der Karte.
let bUnten = 0; // Controller B: 1 = gedrückt, 2 = Hinlegen schon ausgelöst
const kannHocken = () => zustand === 'spiel' && ich.imAuto < 0 && !ich.bank && !klettert && !stolper && !talwiese?.lenkt() && !fallschirm?.aktiv;
const unterDurch = o => !!o && (o.zaun ? o.art === 'l' || o.art === 'd' : !!o.sitz && o.sitz !== 'haus'); // Hindernis, unter dem eine liegende Figur Platz hat
const unterFahrzeug = (x, z, y, rad = 0.25) => autos.find(a => (a.bodenfrei || 0) >= 0.3 && a.gruppe.visible && Math.abs(a.pos.y - y) < 0.8 && kreisTreffer(x, z, rad, rechteck(a))) || null;
function koerperFrei(x, z, blick) { // passt der liegende Körper (Kopf und Füße, je 0,75 m von der Mitte)?
	for (const d of [0.75, -0.75]) { const o = welt.blockiert?.(x + Math.sin(blick) * d, z + Math.cos(blick) * d, 0.12, ich.pos.y + 0.2); if (o && !unterDurch(o)) return false; }
	return true;
}
function schalteHaltung(h) {
	const neu = ich.haltung === h ? 0 : h;
	if (neu === 2) {
		if (!ich.amBoden) return;
		let b = null; for (let i = 0; i < 8 && b === null; i++) { const w = ich.blick + [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.57][i]; if (koerperFrei(ich.pos.x, ich.pos.z, w)) b = w; }
		if (b === null) { kurzTipp('Hier ist kein Platz zum Hinlegen.'); return; }
		ich.blick = b;
	} else if (ich.haltung === 2) {
		const o = welt.blockiert?.(ich.pos.x, ich.pos.z, 0.25, ich.pos.y + 0.2);
		if (unterDurch(o) && !(obenVon(o) !== null && ich.pos.y >= obenVon(o) - 0.3) || unterFahrzeug(ich.pos.x, ich.pos.z, ich.pos.y)) { kurzTipp('Kein Platz zum Aufstehen. Erst hervorkriechen.'); return; }
	}
	ich.haltung = neu;
	if (neu && netz.aktiv && andere.size) kurzTipp(neu === 2 ? 'Du liegst. Karte und Namensschild verraten dich nicht.' : 'Du hockst. Karte und Namensschild verraten dich nicht.', 2200);
}
// je Bild: Übergang weich, Haltung endet von selbst beim Einsteigen, Hinsetzen, Stolpern, Klettern, Fallen
function pflegeHaltung(dt) {
	if (ich.haltung && !kannHocken()) ich.haltung = 0;
	if (ich.imAuto >= 0 || ich.bank) ich.hg = ich.lg = 0;
	const zu = (w, z, v) => w < z ? Math.min(z, w + dt * v) : Math.max(z, w - dt * v);
	ich.lg = zu(ich.lg, ich.haltung === 2 ? 1 : 0, 2.6); ich.hg = zu(ich.hg, ich.haltung || ich.lg > 0.35 ? 1 : 0, 5);
	ich.figur.leise = ich.haltung === 2 ? 0.15 : ich.haltung ? 0.4 : 1;
}
const weichS = v => v * v * (3 - 2 * v);
// Haltung auf eine Figur legen; liegend folgt der Körper der Bodenneigung
function zeigeHaltung(f, hg, lg, tempo, pos, blick) {
	const l = weichS(lg); f.haltung(weichS(hg), l, tempo);
	if (l > 0) {
		const s = Math.sin(blick) * 0.7, c = Math.cos(blick) * 0.7, v = grund.boden(pos.x + s, pos.z + c, pos.y + 0.3, 3), h = grund.boden(pos.x - s, pos.z - c, pos.y + 0.3, 3);
		f.gruppe.rotation.order = 'YXZ'; f.gruppe.rotation.x = v && h && Math.abs(v.y - h.y) < 1.6 ? -Math.atan2(v.y - h.y, 1.4) * l : 0; f._gekippt = true;
		if (v && h) f.gruppe.position.y += Math.min(0.5, Math.max(0, (v.y + h.y) / 2 - pos.y)) * l; // Mulde: Körper liegt auf Kopf und Füßen auf
	} else if (f._gekippt) { f.gruppe.rotation.x = 0; f._gekippt = false; }
}

// ---------- Figur und Fahrzeuge ----------
// Die Figur ist ein Kreis von 35 cm, jedes Fahrzeug ein Rechteck (fahrzeuge/rammen.js). Jeder Spieler rechnet seine
// eigene Figur: Steckt sie in einem Fahrzeug, wird sie hinausgeschoben. Kommt das Fahrzeug dabei mit Tempo auf sie zu,
// wird sie weggeschubst und stolpert kurz (ohne Schaden).
const STOLPER_ZEIT = 0.75, FIGUR_R = 0.35;
function pruefeAnfahren(jetzt) {
	if (ich.haltung === 2 && unterFahrzeug(ich.pos.x, ich.pos.z, ich.pos.y, 0.4)) return; // liegt unter einem hohen Fahrzeug
	const zug = (welt.bahnnetz?.mitfahrt ? null : brockenbahn?.schiebe(ich.pos.x, ich.pos.z, FIGUR_R, ich.pos.y)) || welt.bahnnetz?.schiebe(ich.pos.x, ich.pos.z, FIGUR_R, ich.pos.y); // Dampfzug, Triebwagen: schiebt die Figur sanft zur Seite
	if (zug) { const x = ich.pos.x + zug.nx * (zug.tiefe + 0.02), z = ich.pos.z + zug.nz * (zug.tiefe + 0.02); if (!welt.blockiert?.(x, z, 0.3)) { ich.pos.x = x; ich.pos.z = z; } }
	const k = ramm.figur(ich.pos.x, ich.pos.y, ich.pos.z, FIGUR_R, jetzt); if (!k) return;
	const x = ich.pos.x + k.nx * (k.tiefe + 0.01), z = ich.pos.z + k.nz * (k.tiefe + 0.01);
	if (!welt.blockiert?.(x, z, 0.3)) { ich.pos.x = x; ich.pos.z = z; }
	if (k.an > 1.5 && !(stolper && stolper.t > STOLPER_ZEIT - 0.3)) {
		const v = Math.min(14, k.an * 0.9 + 1.5), sx = k.vx - k.nx * k.an, sz = k.vz - k.nz * k.an; // vom Auto weg, dazu etwas von seiner Fahrt
		stolper = { t: STOLPER_ZEIT, vx: k.nx * v + sx * 0.4, vz: k.nz * v + sz * 0.4 };
		if (ich.amBoden) { ich.vy = Math.min(4.2, 1.6 + k.an * 0.25); ich.amBoden = false; } // kleiner Hüpfer
		rumms(Math.min(1, k.an / 12)); wackel = Math.min(0.3, wackel + 0.12);
	}
}
// Wegrutschen nach dem Schubs. Rückgabe: Tempo für die Beinbewegung.
function stolpere(dt) {
	const v = Math.hypot(stolper.vx, stolper.vz);
	if (v > 0.05) {
		const dx = stolper.vx / v, dz = stolper.vz / v, w = v * dt;
		if (!(geheNach(dx, dz, w) || geheNach(Math.sign(dx), 0, Math.abs(dx) * w) || geheNach(0, Math.sign(dz), Math.abs(dz) * w))) stolper.vx = stolper.vz = 0;
	}
	const f = Math.max(0, 1 - dt * 3.5); stolper.vx *= f; stolper.vz *= f;
	stolper.t -= dt; if (stolper.t <= 0) stolper = null;
	return Math.min(6.5, v);
}
// Am Steuer: Wer eine Figur anfährt, wird etwas langsamer (weggeschubst wird sie bei ihrem eigenen Spieler).
const angefahren = new Map();
function bremseAnFiguren(a, jetzt) {
	if (a.istHeli || a.fahrt < 1.5) return;
	const R = rechteck(a);
	for (const s of andere.values()) {
		if (!s.da || s.imAuto >= 0 || Math.abs(s.pos.y - a.pos.y) > 1.6 || jetzt - (angefahren.get(s.id) || 0) < 700) continue;
		if (kreisTreffer(s.pos.x, s.pos.z, 0.4, R)) { angefahren.set(s.id, jetzt); a.tempo *= 0.88; wackel = Math.min(0.3, wackel + 0.08); rumms(0.3); }
	}
}

// Springen (Leertaste, am Controller A tippen oder X): rund 0,7 m hoch, nur vom Boden aus.
function springe() {
	if (fallschirm?.aktiv) { fallschirm.oeffne(); return; } // im Freifall: Schirm öffnen
	if (talwiese?.springe()) return; // Talwiese: Hoverbike hüpft, sonst nichts
	if (ich.bank) { if (zustand === 'spiel') steheAuf(); return; }
	if (ich.haltung) { schalteHaltung(ich.haltung); return; } // Springen aus der Hocke oder vom Boden = aufstehen
	if (zustand === 'spiel' && ich.imAuto < 0 && ich.amBoden && !klettert && !stolper && starteKlettern()) return; // Klettern
	if (zustand === 'spiel' && ich.imAuto < 0 && ich.amBoden) { ich.vy = 5.6; ich.amBoden = false; }
}

// Klettern: Springen-Taste (Leertaste, Controller A/X, Handy-Knopf „Springen“) vor einem Hindernis. Bis 1,25 m Höhe
// (Zaun, Bank, niedrige Mauer) springt die Figur darüber (Vault), bis 2,2 m (Mauer, Leitplanke, Hecke) zieht sie sich hoch
// und steht oben (dort geht man weiter; vom Rand fällt man). Höhere Hindernisse: normaler Hüpfer.
// Oberkante eines Hindernisses (absolut) aus blockiert(): Zaun/Hecke/Leitplanke, Stützmauer, Bank/Tisch; sonst null (Haus, Baum, Fahrzeug).
const KLETTER = { niedrig: 1.25, hoch: 2.2 };
let klettert = null;
function obenVon(o) {
	if (!o) return null;
	if (o.zaun) return o.top;
	if (o.mauer) return o.mauer[4];
	if (o.sitz && o.sitz !== 'haus') return o.oben;
	return null;
}
// Höhe der Fläche unter den Füßen, wenn man auf einem Hindernis steht (sonst −∞)
function standHoehe() {
	if (!welt.blockiert) return -Infinity;
	const o = welt.blockiert(ich.pos.x, ich.pos.z, 0.15), t = obenVon(o);
	return t !== null && ich.pos.y >= t - 0.35 ? t : -Infinity;
}
function starteKlettern() {
	const dx = Math.sin(ich.blick), dz = Math.cos(ich.blick);
	let treffer = null, d0 = 0;
	for (const d of [0.45, 0.7]) { const o = welt.blockiert?.(ich.pos.x + dx * d, ich.pos.z + dz * d, 0.35); if (o && obenVon(o) !== null) { treffer = o; d0 = d; break; } }
	if (!treffer) return false;
	const top = obenVon(treffer), h = top - ich.pos.y;
	if (h < 0.15 || h > KLETTER.hoch) return false;
	// Landestelle hinter dem Hindernis: erster freier Punkt mit passendem Boden (Vault) bzw. Punkt oben auf dem Hindernis (Hochziehen)
	let nach = null, art = h <= KLETTER.niedrig ? 'sprung' : 'hoch';
	if (art === 'sprung') {
		for (let d = d0 + 0.35; d <= 2.6; d += 0.2) {
			const x = ich.pos.x + dx * d, z = ich.pos.z + dz * d, g = grund.boden(x, z, ich.pos.y, 60);
			if (g && !welt.blockiert(x, z, 0.4) && Math.abs(g.y - ich.pos.y) < 1.2 && ramm.figurFrei(ich.pos.x, ich.pos.z, x, z, ich.pos.y, FIGUR_R)) { nach = { x, y: g.y, z }; break; }
		}
		if (!nach) { if (h <= KLETTER.hoch) art = 'hoch'; else return false; }
	}
	if (art === 'hoch') {
		for (let d = 0.2; d <= 2.0; d += 0.1) { const x = ich.pos.x + dx * d, z = ich.pos.z + dz * d; if (welt.blockiert(x, z, 0.15)) { nach = { x: x + dx * 0.15, y: top, z: z + dz * 0.15 }; break; } }
		if (!nach) return false;
	}
	klettert = { art, t: 0, dauer: art === 'sprung' ? 0.6 : 0.95, von: ich.pos.clone(), nach, top };
	ich.blick = Math.atan2(dx, dz); ich.vy = 0; ich.amBoden = true;
	return true;
}
function klettereSchritt(dt) {
	const k = klettert; k.t += dt;
	const f = Math.min(1, k.t / k.dauer), glatt = v => v * v * (3 - 2 * v);
	if (k.art === 'sprung') {
		const q = glatt(f);
		ich.pos.set(k.von.x + (k.nach.x - k.von.x) * q, k.von.y + (k.nach.y - k.von.y) * q + Math.sin(Math.PI * f) * (Math.max(0, k.top - k.von.y) + 0.3), k.von.z + (k.nach.z - k.von.z) * q);
	} else {
		const hor = glatt(Math.min(1, Math.max(0, (f - 0.5) / 0.5)));
		ich.pos.set(k.von.x + (k.nach.x - k.von.x) * hor, k.von.y + (k.nach.y - k.von.y) * glatt(Math.min(1, f / 0.7)), k.von.z + (k.nach.z - k.von.z) * hor);
	}
	ich.tempo = 0;
	const fg = ich.figur.gruppe; fg.position.copy(ich.pos); fg.rotation.y = ich.blick;
	ich.figur.klettere?.(k.art, f);
	if (f >= 1) { klettert = null; ich.figur.klettere?.(k.art, 1, false); ich.vy = 0; ich.amBoden = true; }
}
window.addEventListener('spring', () => springe()); // Handy-Knopf

// Ein Schritt in Richtung (dx, dz). Blockiert, wenn der Boden einen halben Meter voraus zu steil ansteigt.
function geheNach(dx, dz, weg) {
	if (!dx && !dz || weg <= 0) return false;
	const fuehler = grund.boden(ich.pos.x + dx * 0.5, ich.pos.z + dz * 0.5, ich.pos.y, 60);
	if (!fuehler || fuehler.y - ich.pos.y > 0.5) return false;
	{ const o = welt.blockiert?.(ich.pos.x + dx * weg, ich.pos.z + dz * weg, 0.35); if (o && !(obenVon(o) !== null && ich.pos.y >= obenVon(o) - 0.3) && !(ich.haltung === 2 && unterDurch(o))) return false; } // Hauswand, Baum (Klettern: oben auf einer Mauer ist nichts im Weg)
	if (ich.haltung === 2 && koerperFrei(ich.pos.x, ich.pos.z, ich.blick) && !koerperFrei(ich.pos.x + dx * weg, ich.pos.z + dz * weg, ich.blick)) return false;
	if (!ramm.figurFrei(ich.pos.x, ich.pos.z, ich.pos.x + dx * weg, ich.pos.z + dz * weg, ich.pos.y, FIGUR_R) && !(ich.haltung === 2 && unterFahrzeug(ich.pos.x + dx * weg, ich.pos.z + dz * weg, ich.pos.y, 0.4))) return false; // Fahrzeug im Weg
	ich.pos.x += dx * weg; ich.pos.z += dz * weg;
	return true;
}

// ---------- Ein- und Aussteigen ----------
// Das nächste Fahrzeug in Reichweite, in dem noch ein Platz frei ist.
function naechstesAuto() {
	let bestes = null, nah = Infinity;
	for (const a of autos) {
		if (!a.gruppe.visible || !a.plaetze.includes(null)) continue;
		const d = Math.hypot(a.pos.x - ich.pos.x, a.pos.z - ich.pos.z);
		if (d < a.reichweite && d < nah && Math.abs(a.pos.y - ich.pos.y) < 3) { nah = d; bestes = a; }
	}
	return bestes;
}

// Auf welchem Platz sitzt dieser Spieler? → { a: Fahrzeug, s: Platz } oder null
function sitzVon(id) {
	for (const a of autos) { const s = a.plaetze.indexOf(id); if (s >= 0) return { a, s }; }
	return null;
}

// ---------- Hinsetzen (Bank, Picknicktisch, Wartehäuschen) ----------
// Ablauf in ich.bank.g von 0 (steht) bis 1 (sitzt): erst mit dem Rücken vor den Platz treten (Anteil SITZ.gehen),
// dann über die Hocke absetzen. Aufstehen läuft denselben Weg rückwärts. Die Kamera bleibt frei.
const SITZ = { weit: 1.8, dauer: 0.75, gehen: 0.4 };   // Reichweite in Metern, Dauer in Sekunden
const SITZ_NAME = { bank: 'Bank', picknick: 'Picknicktisch', haltestelle: 'Wartehäuschen' };
const weich = t => t * t * (3 - 2 * t);
const sitzStufe = g => weich(Math.max(0, (g - SITZ.gehen) / (1 - SITZ.gehen))); // Anteil der Sitzhaltung (0 = steht noch)

// Der nächste freie Sitzplatz in Reichweite. Ein Platz ist besetzt, wenn dort schon ein Mitspieler sitzt.
function naechsterSitz() {
	if (!sitzplaetze || !ich.amBoden) return null;
	for (const p of sitzplaetze(ich.pos.x, ich.pos.z, SITZ.weit)) {
		if (Math.abs(p.y - ich.pos.y) > 1.5) continue;
		let frei = true;
		for (const s of andere.values()) if (s.bank && Math.hypot(s.bank.x - p.x, s.bank.z - p.z) < 0.3) { frei = false; break; }
		if (frei) return p;
	}
	return null;
}

function setzeHin(ort) {
	const k = ich.figur.groesse / 1.8, s = Math.sin(ort.richtung), c = Math.cos(ort.richtung);
	// Hüfte 10 cm hinter der Sitzmitte, Füße eine Oberschenkellänge (vor) davor; y = Höhe der Figur im Sitzen
	ich.bank = { ort, g: 0, ziel: 1, s, c, vor: 0.42 * k, hx: ort.x - s * 0.1, hz: ort.z - c * 0.1, y: ort.y - 0.835 * k,
		von: { x: ich.pos.x, y: ich.pos.y, z: ich.pos.z, blick: ich.blick } };
	ich.vy = 0;
}

function steheAuf() {
	const b = ich.bank; if (!b || !b.ziel) return;
	b.ziel = 0;
	if (b.g < SITZ.gehen) return; // noch auf dem Weg zum Platz: einfach zurück
	// Wohin? Vor den Platz, sonst dahinter (Picknicktisch), sonst dorthin, wo man vorher stand.
	for (const d of [0.75, -0.75, 1.1]) {
		const x = b.ort.x + b.s * d, z = b.ort.z + b.c * d, g = grund.boden(x, z, b.von.y, 60);
		if (g && Math.abs(g.y - b.von.y) < 0.8 && !grund.blockiert(x, z, 0.35)) { b.von = { x, y: g.y, z, blick: b.ort.richtung }; return; }
	}
}

// Läuft statt laufe(), solange ich.bank gesetzt ist.
function sitze(dt) {
	const b = ich.bank, st = steuer();
	if (b.ziel && b.g >= 1 && Math.hypot(st.vor, st.quer) > 0.35) steheAuf(); // loslaufen = aufstehen
	// Sitzt dort schon jemand (beide haben gleichzeitig gedrückt)? Dann weicht, wer die größere Kennung hat.
	if (b.ziel) for (const s of andere.values()) if (s.bank && s.id < ich.id && Math.hypot(s.bank.x - b.ort.x, s.bank.z - b.ort.z) < 0.3) { steheAuf(); kurzTipp('Der Platz ist besetzt.'); break; }
	b.g = THREE.MathUtils.clamp(b.g + (b.ziel ? dt : -dt) / SITZ.dauer, 0, 1);
	const a = weich(Math.min(1, b.g / SITZ.gehen)), e = sitzStufe(b.g), w = e * Math.PI / 2;
	// Füße: vom Standpunkt vor den Platz. Beim Absetzen wandert die Hüfte nach hinten und unten, die Füße bleiben stehen.
	const rueck = b.vor * (1 - Math.sin(w));
	ich.pos.set(b.von.x + (b.hx + b.s * b.vor - b.von.x) * a - b.s * (b.vor - rueck), b.von.y + (b.y - b.von.y) * (1 - Math.cos(w)), b.von.z + (b.hz + b.c * b.vor - b.von.z) * a - b.c * (b.vor - rueck));
	ich.blick = zumWinkel(b.von.blick, b.ort.richtung, a);
	ich.tempo = b.g > 0 && b.g < SITZ.gehen ? 2.5 : 0; ich.vy = 0; ich.amBoden = true;
	ich.figur.gruppe.position.copy(ich.pos);
	ich.figur.gruppe.rotation.y = ich.blick;
	if (e > 0) ich.figur.sitzeAuf(e, dt); else ich.figur.bewege(dt, ich.tempo);
	if (!b.ziel && b.g <= 0) ich.bank = null; // steht wieder
}

// Taste E / Knopf: einsteigen (freier Platz: Fahrersitz zuerst, sonst Mitfahrer) oder aussteigen.
// Ohne Fahrzeug in Reichweite: auf den nächsten freien Sitzplatz setzen; wer sitzt, steht auf.
function einAus() {
	if (zustand !== 'spiel' || klettert) return;
	if (talwiese?.lenkt()) { talwiese.einAus(); return; } // Talwiese: aussteigen, aufstehen, Waffe ablegen …
	if (ich.bank) { steheAuf(); return; }
	{ const bz = welt.bahnnetz?.einAus(ich, kurzTipp, ich.imAuto < 0 && !naechstesAuto()); if (bz) { if (bz.ort) setzeHin(bz.ort); if (bz.blick !== undefined) { kam.gier = ich.blick = bz.blick; kam.neig = bz.neig; } return; } } // Zug: einsteigen am Halt, im Zug stehen, aussteigen am Halt (welt_bahnnetz.js)
	if (ich.imAuto < 0 && talwiese) { const an = talwiese.angebot(); if (an?.vorrang) { an.tue(); return; } } // Zapfsäule, Waschbox, Sauger am Treffpunkt Wernigerode: Taste gilt der Station, nicht dem Auto daneben (31.12.2026)
	if (ich.imAuto < 0) {
		const a = naechstesAuto();
		if (!a) { if (talwiese?.einAus()) return; const p = naechsterSitz(); if (p) setzeHin(p); return; }
		const w = wunschPlatz(a);
		if (allein()) { const s = w >= 0 ? w : a.plaetze.indexOf(null); a.plaetze[s] = ich.id; steigeEin(a.id, s); }
		else { netz.sende({ t: 'ein', i: a.id, ...(w >= 0 ? { s: w } : null) }); einstiegWunsch = a.id; einstiegZeit = performance.now(); } // der Gastgeber vergibt den Platz
	} else {
		const a = fz(ich.imAuto); if (!a) return;
		if (a.istHeli && !a.amBoden) { if (fallschirm?.kannSpringen(a)) { springeAb(a); return; } kurzTipp('Erst landen, dann aussteigen (ab 30 m über Grund: E = Fallschirmsprung).'); return; }
		if ((a.fahrt ?? Math.abs(a.tempo)) > 3) { kurzTipp('Erst anhalten, dann aussteigen.'); return; }
		steigeAus();
	}
}

// Pickup (29.12.2026): Wer hinten an der Ladefläche steht, setzt sich dorthin (nächster freier Platz), wer neben der Kabine steht, steigt vorn ein. -1 = kein Wunsch
function wunschPlatz(a) {
	if (!a.ladeAb) return -1;
	const s = Math.sin(a.richtung), c = Math.cos(a.richtung), dx = ich.pos.x - a.pos.x, dz = ich.pos.z - a.pos.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
	if (lz > a.ladeAb) return -1;
	let best = -1, nah = Infinity;
	a.sitze.forEach((o, i) => { const d = Math.hypot(o.x - lx, o.z - lz); if (o.lade && a.plaetze[i] === null && d < nah) { nah = d; best = i; } });
	return best;
}

// Fallschirmsprung: aus dem fliegenden Hubschrauber/Flugzeug hinaus (ohne Pilot sinkt der Hubschrauber von selbst zu Boden)
function springeAb(a) {
	const sitz = ich.sitz;
	ich.imAuto = -1; ich.sitz = -1;
	if (sitz === 0) a.hupt = false;
	if (a.plaetze[sitz] === ich.id) a.plaetze[sitz] = null;
	if (!allein()) netz.sende(sitz === 0 ? { t: 'aus', i: a.id, au: a.lage() } : { t: 'aus', i: a.id });
	el('tacho').hidden = true;
	fallschirm.starte(a);
}

// Taste F / Knopf „Fahrer“: als Mitfahrer auf den freien Fahrersitz rutschen.
function platzWechsel() {
	if (zustand !== 'spiel' || ich.imAuto < 0 || ich.sitz <= 0) return;
	const a = fz(ich.imAuto); if (!a) return;
	if (a.plaetze[0]) { kurzTipp(a.istHeli ? 'Der Pilotensitz ist besetzt.' : 'Der Fahrersitz ist besetzt.'); return; }
	if (allein()) { a.plaetze[ich.sitz] = null; a.plaetze[0] = ich.id; nimmPlatz(0); }
	else netz.sende({ t: 'platz', i: a.id, s: 0 });
}

function nimmPlatz(s) {
	const a = fz(ich.imAuto);
	ich.sitz = s;
	if (s === 0) { a.uebernimmAusModell(); a.zielPos = null; a.tempo = 0; kam.versatz = 0; } // ab jetzt lenke ich
}

// Schiebedach (Challenger): Der Fahrer schaltet, der Zustand geht mit der Lage an alle Mitspieler
function schiebedach() {
	const a = fz(ich.imAuto); if (!a?.hatSchiebedach) return;
	if (ich.sitz !== 0) { kurzTipp('Das Schiebedach bedient der Fahrer.'); return; }
	kurzTipp(a.schalteDach() ? 'Schiebedach öffnet' : 'Schiebedach schließt', 1400);
}

function steigeEin(i, s = 0) {
	ich.imAuto = i; einstiegWunsch = -1; ich.bank = null;
	nimmPlatz(s);
	kam.versatz = 0; kam.neig = Math.max(kam.neig, 0.36); el('tacho').hidden = false;
}

function steigeAus(erzwungen = false) {
	const a = fz(ich.imAuto); if (!a) { ich.imAuto = -1; ich.sitz = -1; el('tacho').hidden = true; return; }
	const sitz = ich.sitz, ort = a.sitze[sitz] || a.sitze[0];
	const s = Math.sin(a.richtung), c = Math.cos(a.richtung);
	// neben der eigenen Tür aussteigen (links sitzt man bei x > 0), sonst auf der anderen Seite
	const eigene = ort.x >= 0 ? 1 : -1;
	// Dreitürer (Golf): Hinten gibt es keine Tür – die hinteren Mitfahrer steigen vorn aus.
	const tuerZ = a.modell?.dreituerer && sitz >= 2 ? a.sitze[0].z : ort.z;
	let ziel = null;
	const stellen = [eigene, -eigene].map(seite => [a.ausstieg * seite, tuerZ]);
	if (ort.lade) stellen.unshift([ort.x * 0.7, -(a.modell.laenge / 2 + 0.75)]); // von der Ladefläche: hinten über die Klappe, sonst seitlich
	for (const [lx, lz] of stellen) {
		const x = a.pos.x + c * lx + s * lz, z = a.pos.z - s * lx + c * lz;
		const g = grund.boden(x, z, a.pos.y, 60);
		if (g && Math.abs(g.y - a.pos.y) < 0.8 && !grund.blockiert(x, z, 0.4)) { ziel = { x, y: g.y, z }; break; }
	}
	if (!ziel) {
		if (a.istHeli && !erzwungen) { kurzTipp('Hier ist kein Platz zum Aussteigen. Woanders landen.'); return; } // z. B. auf einem Dach
		ziel = { x: a.pos.x, y: a.pos.y + 1.6, z: a.pos.z }; // notfalls aufs Dach
	}
	ich.pos.set(ziel.x, ziel.y, ziel.z); ich.vy = 0; ich.blick = kam.gier = a.richtung;
	ich.imAuto = -1; ich.sitz = -1;
	if (sitz === 0) { a.tempo = 0; a.hupt = false; }
	if (a.plaetze[sitz] === ich.id) a.plaetze[sitz] = null;
	if (!erzwungen && !allein()) netz.sende(sitz === 0 ? { t: 'aus', i: a.id, au: a.lage() } : { t: 'aus', i: a.id });
	el('tacho').hidden = true;
}

// Setzt eine Figur auf einen Sitz (sie hängt dann am Fahrzeug und fährt mit) oder stellt sie zurück in die Welt.
function setzeFigur(figur, a, s) {
	const g = figur.gruppe, marke = a ? a.id + ':' + s : '';
	if (g.userData.platz === marke) return;
	g.userData.platz = marke;
	if (a) {
		const o = a.sitze[s];
		a.gruppe.add(g); g.position.set(o.x, a.sitzY - 0.92 * figur.groesse / 1.8, o.z); g.rotation.set(0, 0, 0);
		if (o.lade) { figur.sitze(false); g.position.y = o.y - 0.835 * figur.groesse / 1.8; g.rotation.y = o.dreh; figur.sitzeBank(); } // Holzbank auf der Ladefläche, Blick nach innen
		else if (a.istMoto) figur.sitzeMoto(true); else figur.sitze(true, s === 0);
		g.visible = true;
	} else { scene.add(g); figur.sitze(false); }
}

// Motorrad (18.12.2026, Wunsch: Hände sauber an den Griffen und mit dem Lenker mitgehen): jedes Bild greifen beide Hände die Griffmitten,
// wie der Lenker gerade steht (moto.js griffe, figur.js greife). Gilt für mich und die Mitspieler (deren Lenkeinschlag kommt mit der Lage).
const griffP = [new V3(), new V3()];
const griffZ = [0, 1].map(() => ({ p: new V3(), daumen: new V3(), hinten: new V3() }));
function haendeAmLenker(figur, a) {
	const br = a?.modell?.beinraum; // Fluggeräte: Beine angewinkelt im Fußraum (Ich-Ansicht nach unten), Maße wie fahrzeuge/innenraum.js
	if (br && figur?.gelenke?.beine && figur.gruppe.parent === a.gruppe) {
		const d = Math.min(Math.hypot(br.weit, br.tief) * 1.8 / figur.groesse, 0.916), psi = Math.atan2(br.weit, -br.tief);
		const A = Math.acos(THREE.MathUtils.clamp((0.42 ** 2 + d * d - 0.25) / (0.84 * d), -1, 1)), knie = Math.PI - Math.acos(THREE.MathUtils.clamp((0.42 ** 2 + 0.25 - d * d) / 0.42, -1, 1));
		for (const b of figur.gelenke.beine) { b.huefte.visible = true; b.huefte.rotation.x = -(psi + A); b.knie.rotation.x = knie; b.fuss.rotation.x = 0.2; }
	}
	const hg = a?.modell?.handgriffe; // Hubschrauber/Flugzeug: Hände an Knüppel, Hebel oder Steuerhorn (nur der Pilot)
	if (hg && figur?.greifeRad && figur.gruppe.parent === a.gruppe && figur.gruppe.userData.platz === a.id + ':0') {
		const g = figur.gruppe, sk = g.scale.x || 1;
		hg.forEach((q, i) => { const z = griffZ[i]; z.p.set(...q.p).sub(g.position).divideScalar(sk); z.daumen.set(...q.d); z.hinten.set(...q.h); });
		figur.greifeRad(griffZ); return;
	}
	if (!a?.istMoto || !a.griffe || !figur || figur.gruppe.parent !== a.gruppe || !a.griffe(griffP)) return;
	const g = figur.gruppe, sk = g.scale.x || 1;
	for (const p of griffP) p.sub(g.position).divideScalar(sk);
	figur.greife(griffP);
}

// Motorrad: Wheelie zu hoch → der Fahrer wird abgeworfen (steigt mit Stolpern aus, kein Spielende); hart gelandet → Rumms und Wackeln.
function pflegeMotoEreignis(a) {
	const e = a.ereignis; a.ereignis = null;
	if (e.art === 'landung') { wackel = Math.min(0.3, wackel + 0.12 * e.staerke); rumms(0.25 + 0.4 * e.staerke); return; }
	if (e.art === 'wand') { wackel = Math.min(0.3, wackel + 0.1 * e.staerke); rumms(0.15 + 0.45 * e.staerke); if (a.id === ich.imAuto) rennen?.stoss(e.staerke); return; } // Drift: Wand kostet die Kette // steil an die Wand (fahrzeuge/wand.js)
	const s = Math.sin(a.richtung), c = Math.cos(a.richtung), v = Math.min(8, Math.max(2.5, e.staerke));
	steigeAus(false);
	stolper = { t: STOLPER_ZEIT * 1.4, vx: s * v * 0.6, vz: c * v * 0.6 };
	if (ich.amBoden) { ich.vy = 3.2; ich.amBoden = false; }
	wackel = Math.min(0.35, wackel + 0.2); rumms(0.8);
	kurzTipp(e.grund === 'landung' ? 'Abgeworfen! Schlecht gelandet.' : 'Abgeworfen! Wheelie zu hoch.', 2200);
}

// ---------- Fahrzeuge holen (Fahrzeug-Menü) ----------
// Jeder kann sich jederzeit ein Auto oder einen Hubschrauber neben sich stellen. Der Gastgeber vergibt die Kennung
// und verteilt den Bestand mit dem Weltstand (funke). Die neun festen Fahrzeuge bleiben immer.
let naechsteId = ERSTE_SPAWN_ID;
const istLeer = a => a.plaetze.every(p => p === null);

// Baut ein Fahrzeug und trägt es ein. besitzer angegeben = geholtes Fahrzeug (Kennung des Spielers, der es geholt hat).
function baueFahrzeug(id, art, besitzer) {
	const geholt = besitzer !== undefined;
	const kz = geholt ? 'HZ OW ' + (100 + id % 900) : undefined;
	const a = art === HELI_ART ? new Heli(id, scene)
		: art >= GELAENDE_ART0 ? new Gelaendewagen(id, scene, { art, kz, glanz: alsHoch(STUFEN[stufe].name) === 'hoch' }) // SUV, Geländewagen, Pickup
		: art === CHALLENGER_ART ? new Challenger(id, scene, { art, glanz: alsHoch(STUFEN[stufe].name) === 'hoch' })
		: art >= MOTO2_ART0 ? new Moto(id, scene, { art, kz, spec: motoSpec(art) }) // Varg Supermoto
		: art >= HOF_ART0 ? new Hofauto(id, scene, { art, kz, glanz: alsHoch(STUFEN[stufe].name) === 'hoch' }) // Hof-Autos Badersleben
		: art >= FLUG_ART0 ? new Flugzeug(id, scene, FLUGZEUGE[art - FLUG_ART0]) // Kleinflugzeuge
		: art >= DRIFT_ART0 ? new Drift(id, scene, { art, kz, glanz: alsHoch(STUFEN[stufe].name) === 'hoch' }) // Driftwagen, ab Werk getunt
		: art === HELI2_ART ? new Heli(id, scene, HELI_SCHNELL)
		: art >= SPORT_ART0 ? new Sport(id, scene, { art, kz, glanz: alsHoch(STUFEN[stufe].name) === 'hoch' }) // Rennen
		: art > HELI_ART ? new Moto(id, scene, { art, kz })
		: new Auto(id, scene, { art, glanz: alsHoch(STUFEN[stufe].name) === 'hoch', kz: geholt ? 'HZ OW ' + (100 + id % 900) : undefined }); // Klarlack nur auf Stufe „hoch“
	a.art = art; a.gespawnt = geholt; a.besitzer = geholt ? besitzer : null; a.genutzt = performance.now();
	autos.push(a); fzNachId.set(id, a);
	mitSchatten(a.gruppe);
	return a;
}

function entferneFahrzeug(a) {
	if (ich.imAuto === a.id) steigeAus(true);
	// Figuren, die noch im Fahrzeug hängen, zurück in die Welt (sonst verschwänden sie mit)
	if (ich.figur.gruppe.parent === a.gruppe) setzeFigur(ich.figur, null);
	for (const s of andere.values()) if (s.figur.gruppe.parent === a.gruppe) setzeFigur(s.figur, null);
	a.plaetze.fill(null);
	a.entferne();
	autos.splice(autos.indexOf(a), 1); fzNachId.delete(a.id);
}

// Ist für diesen Spieler noch ein Fahrzeug frei? Sonst muss ein leeres weichen: zuerst sein ältestes, bei vollem
// Gesamtbestand das älteste überhaupt. nurPruefen = nichts entfernen, nur Auskunft geben.
function macheFrei(besitzer, nurPruefen = false) {
	const geholte = autos.filter(a => a.gespawnt), eigene = geholte.filter(a => a.besitzer === besitzer); // älteste zuerst
	let weg = null;
	if (eigene.length >= SPAWN.jeSpieler) { weg = eigene.find(istLeer); if (!weg) return false; }
	if (geholte.length - (weg ? 1 : 0) >= SPAWN.gesamt) { weg = geholte.find(istLeer); if (!weg) return false; }
	if (weg && !nurPruefen) entferneFahrzeug(weg);
	return true;
}

// Stellt ein neues Fahrzeug in die Welt (Gastgeber oder wer allein spielt). ort = { x, y, z, r: Richtung }
// tuning = Tuning-Vorlage des Spielers (nur Autos; wird in setzeTuning geprüft)
function spawne(art, besitzer, ort, tuning) {
	for (const a of autos) naechsteId = Math.max(naechsteId, a.id + 1);
	const a = baueFahrzeug(naechsteId++, art, besitzer);
	a.stelle(ort.x, ort.y, ort.z, ort.r);
	if (tuning && a.setzeTuning) a.setzeTuning(tuning);
	return a;
}

// Leere geholte Fahrzeuge verschwinden nach einer Weile ohne Nutzung (das entscheidet der Gastgeber).
function pflegeSpawns(jetzt) {
	for (const a of [...autos]) {
		if (!a.gespawnt) continue;
		if (!istLeer(a) || !allein()) a.genutzt = jetzt;
		else if (jetzt - a.genutzt > SPAWN.leerMs) entferneFahrzeug(a);
	}
}

// Freie Stelle neben mir für ein Auto bzw. einen Hubschrauber: ebener Boden, kein Haus/Baum/Mauer, kein anderes
// Fahrzeug, kein Spieler. Gesucht wird zuerst vorn im Blick, dann rundherum, erst nah, dann weiter weg.
function sucheSpawnplatz(heli, flugArt = -1, lang = 0) {
	const drin = fz(ich.imAuto), mitte = drin ? drin.pos : ich.pos, blick = drin ? drin.richtung : kam.gier;
	const frei = (x, z, r) => {
		const g = grund.boden(x, z, mitte.y, 60);
		if (!g || Math.abs(g.y - mitte.y) > 4 || (welt.imFeld && !welt.imFeld(x, z))) return null;
		const s = Math.sin(r), c = Math.cos(r);
		// Prüfpunkte: Auto = Mitte, Bug, Heck und die vier Räder · Heli = zwei Ringe (Rotor) um die Mitte
		const punkte = [[0, 0]];
		if (flugArt >= 0) { // Flugzeug: Rumpf, Flügelspitzen links/rechts und eine kurze Rollstrecke voraus (Start von Wiese oder Straße)
			const sp = flugArt === FLUG_ART0 ? 3.8 : 5.6, ln = flugArt === FLUG_ART0 ? 3.4 : 4.3;
			punkte.push([0, ln], [0, -ln], [sp, 0], [-sp, 0], [sp / 2, 0], [-sp / 2, 0]);
			for (let k = 1; k <= 5; k++) punkte.push([0, ln + k * 5]);
		}
		else if (heli) for (let k = 0; k < 12; k++) { const w = k * Math.PI / 6, d = k % 2 ? 5.6 : 2.8; punkte.push([Math.sin(w) * d, Math.cos(w) * d]); }
		else punkte.push([0, 1.8], [0, -1.8], [0.85, 1.35], [-0.85, 1.35], [0.85, -1.35], [-0.85, -1.35]);
		if (lang) punkte.push([0, lang], [0, -lang], [0.9, lang], [-0.9, lang], [0.9, -lang], [-0.9, -lang]); // Pickup, hoher Geländewagen
		for (const [px, pz] of punkte) {
			const wx = x + c * px + s * pz, wz = z - s * px + c * pz, h = grund.boden(wx, wz, g.y, 60);
			if (!h || Math.abs(h.y - g.y) > (heli ? 0.9 : 0.45) || grund.blockiert(wx, wz, 1.2)) return null;
		}
		for (const b of autos) if (b.gruppe.visible && Math.hypot(b.pos.x - x, b.pos.z - z) < (heli ? 7.5 : 2.6) + (b.istHeli ? 7.5 : 2.6) + (lang ? 0.9 : 0)) return null;
		const leute = [...andere.values()].filter(o => o.da).map(o => o.pos); if (!drin) leute.push(ich.pos);
		for (const p of leute) if (Math.hypot(p.x - x, p.z - z) < (heli ? 6.5 : 2.4) + (lang ? 0.8 : 0)) return null;
		return { x, y: g.y, z, r };
	};
	const start = (flugArt >= 0 ? 14 : heli ? 10 : lang ? 5.5 : 4.5) + (drin ? (drin.istHeli ? 6 : 2) : 0);
	for (const mal of [1, 1.4, 1.9, 2.6, 3.6, 5]) for (const w of [0, -0.7, 0.7, -1.57, 1.57, -2.4, 2.4, 3.14]) {
		const d = start * mal, ort = frei(mitte.x + Math.sin(blick + w) * d, mitte.z + Math.cos(blick + w) * d, blick);
		if (ort) return ort;
	}
	return null;
}

const modellVon = art => (FUHRPARK[art] || HOFAUTOS[art - HOF_ART0] || GELAENDEWAGEN[art - GELAENDE_ART0])?.modell; // Schlüssel der Tuning-Vorlage
// Aus dem Fahrzeug-Menü: Fahrzeug dieser Art holen. einsteigen = gleich auf den Fahrersitz (nur wer zu Fuß ist).
function holeFahrzeug(art, einsteigen = true) {
	if (zustand !== 'spiel' || !Number.isInteger(art) || art < 0 || art > LETZTE_ART || FUHRPARK[art]?.entfallen) return false;
	const gel = GELAENDEWAGEN[art - GELAENDE_ART0], chall = art === CHALLENGER_ART, moto2 = art >= MOTO2_ART0 && !chall && !gel, hof = art >= HOF_ART0 && !moto2 && !chall && !gel, flug = art >= FLUG_ART0 && art < HOF_ART0, drift = art >= DRIFT_ART0 && art < FLUG_ART0, heli = art === HELI_ART || art === HELI2_ART || flug, sport = (art >= SPORT_ART0 && art < HELI2_ART) || drift, moto = (art > HELI_ART && art < SPORT_ART0) || moto2, name = gel ? gel.name : chall ? CHALLENGER.name : hof ? HOFAUTOS[art - HOF_ART0].name : flug ? FLUGZEUGE[art - FLUG_ART0].spec.name : drift ? DRIFTWAGEN[art - DRIFT_ART0].name : art === HELI2_ART ? HELI_SCHNELL.spec.name : heli ? 'Hubschrauber' : sport ? SPORTWAGEN[art - SPORT_ART0].name : moto ? motoSpec(art).name : FUHRPARK[art].name; // Rennen: Sportwagen ohne Tuning-Vorlage (fair)
	if (!macheFrei(ich.id, true)) { kurzTipp('Deine ' + SPAWN.jeSpieler + ' geholten Fahrzeuge sind besetzt. Erst muss eins leer sein.', 3500); return false; }
	const ort = (flug && ich.imAuto < 0 && flugplatz?.stellplatz(ich.pos, autos)) || sucheSpawnplatz(heli, flug ? art : -1, gel ? gel.form.L / 2 : 0);
	if (!ort) { kurzTipp('Hier ist kein Platz für ' + (flug ? 'das Flugzeug (freie Fläche von ca. 25 × 15 m, Wiese oder Straße)' : heli ? 'den Hubschrauber' : moto ? 'das Motorrad' : 'das Auto') + '. Geh auf eine freie Fläche.', 3500); return false; }
	const ein = einsteigen && ich.imAuto < 0;
	if (allein()) {
		macheFrei(ich.id);
		const a = spawne(art, ich.id, ort, sport || chall ? null : ladeVorlage(modellVon(art))); // Rennen: Sportwagen ohne Tuning-Vorlage · Challenger kommt immer im Original
		if (ein) { a.plaetze[0] = ich.id; steigeEin(a.id, 0); }
	} else { // der Gastgeber vergibt die Kennung und verteilt das Fahrzeug an alle
		netz.sende({ t: 'spawn', k: art, p: [r2(ort.x), r2(ort.y), r2(ort.z)], r: r2(ort.r), e: ein ? 1 : 0, ...(heli || moto || sport || chall ? null : { tu: ladeVorlage(modellVon(art)) || undefined }) });
		if (ein) { spawnWunsch = performance.now(); einstiegZeit = spawnWunsch; }
	}
	kurzTipp(name + ' steht bereit.', 2200);
	return true;
}

// Vorschaubild eines Fahrzeugs fürs Menü: Das feste Fahrzeug dieser Art wird kurz in eine eigene kleine Szene
// gehängt, fotografiert und zurückgestellt. Geschieht einmal, beim ersten Öffnen des Menüs.
let foto = null;
function fahrzeugBild(art) {
	let a = fz(art), temp = null;
	if (!a && art >= GELAENDE_ART0) { temp = baueGelaendeModell(GELAENDEWAGEN[art - GELAENDE_ART0]); a = { gruppe: temp.gruppe, gross: temp.laenge }; } // Geländewagen: Modell nur fürs Bild
	else if (!a && art === CHALLENGER_ART) { temp = baueChallengerModell(CHALLENGER); a = { gruppe: temp.gruppe }; } // Challenger: Modell nur fürs Bild
	else if (!a && art >= MOTO2_ART0) { temp = baueMotoModell(motoSpec(art)); a = { gruppe: temp.gruppe, istMoto: true }; temp.gruppe.rotation.order = 'YXZ'; }
	else if (!a && art >= HOF_ART0) { temp = baueHofModell(HOFAUTOS[art - HOF_ART0]); a = { gruppe: temp.gruppe }; } // Hof-Autos: Modell nur fürs Bild (wenn es den Hof in dieser Welt nicht gibt)
	else if (!a && art >= FLUG_ART0) { temp = (art === FLUG_ART0 ? baueKunstflug : baueBuschflieger)(); a = { gruppe: temp.gruppe, istHeli: true, istFlug: art }; } // Kleinflugzeuge: Modell nur fürs Bild
	else if (!a && art >= DRIFT_ART0) { temp = baueDriftModell(DRIFTWAGEN[art - DRIFT_ART0]); a = { gruppe: temp.gruppe }; } // Driftwagen: Modell nur fürs Bild
	else if (!a && art === HELI2_ART) { temp = baueHeliSchnell(); a = { gruppe: temp.gruppe, istHeli: true }; } // zweiter Hubschrauber: Modell nur fürs Bild
	else if (!a && art >= SPORT_ART0) { temp = baueSportModell(SPORTWAGEN[art - SPORT_ART0]); a = { gruppe: temp.gruppe }; } // Rennen: Sportwagen-Modell nur fürs Bild
	else if (!a && art >= MOTO_ART0) { temp = baueMotoModell(motoSpec(art)); a = { gruppe: temp.gruppe, istMoto: true }; temp.gruppe.rotation.order = 'YXZ'; } // Motorräder stehen nicht fest in der Welt: Modell nur fürs Bild bauen
	if (!a) return null;
	const B = 480, H = 300;
	if (!foto) {
		foto = { szene: new THREE.Scene(), kamera: new THREE.PerspectiveCamera(26, B / H, 0.5, 200), ziel: new THREE.WebGLRenderTarget(B, H), roh: new Uint8Array(B * H * 4) };
		foto.szene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f96, 2.4));
		const l = new THREE.DirectionalLight(0xffffff, 2.2); l.position.set(0.6, 1, 0.8); foto.szene.add(l);
	}
	const g = a.gruppe, eltern = g.parent || null, pos = g.position.clone(), quat = g.quaternion.clone(), sichtbar = g.visible;
	const versteckt = g.children.filter(o => o.visible && (o.userData.platz || o.isLight || o.userData.fleck)); // Insassen, Lichtkegel, Schattenfleck
	for (const o of versteckt) o.visible = false;
	foto.szene.add(g); g.position.set(0, 0, 0); g.quaternion.identity(); g.rotation.y = 0.75; g.visible = true;
	const heli = !!a.istHeli && !a.istFlug, d = a.istFlug ? (a.istFlug === FLUG_ART0 ? 14 : 17.5) : heli ? 23 : a.istMoto ? 5.2 : a.gross ? 3.6 + a.gross : 8;
	foto.kamera.position.set(0, d * 0.3 + (heli ? 1.4 : a.istMoto ? 0.25 : 0.6), d); foto.kamera.lookAt(heli ? -1.4 : 0, heli || a.istFlug ? 1.3 : a.istMoto ? 0.55 : a.gross ? 0.95 : 0.62, heli ? -1.2 : 0);
	const vorZiel = renderer.getRenderTarget(), farbe = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
	renderer.setRenderTarget(foto.ziel); renderer.setClearColor(0x000000, 0); renderer.clear();
	renderer.render(foto.szene, foto.kamera);
	renderer.readRenderTargetPixels(foto.ziel, 0, 0, B, H, foto.roh);
	renderer.setRenderTarget(vorZiel); renderer.setClearColor(farbe, alpha);
	if (eltern) { eltern.add(g); g.position.copy(pos); g.quaternion.copy(quat); g.visible = sichtbar; }
	else { foto.szene.remove(g); for (const mt of [...temp.licht.vorn, ...temp.licht.hinten, temp.intern?.kz]) { mt?.map?.dispose(); mt?.dispose(); } if (art === HELI2_ART || (art >= FLUG_ART0 && art < HOF_ART0)) g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
	for (const o of versteckt) o.visible = true;
	// Bildpunkte auf eine Leinwand: oben/unten tauschen und von linearen Werten auf Bildschirm-Helligkeit umrechnen
	const c = document.createElement('canvas'); c.width = B; c.height = H;
	const x = c.getContext('2d'), bild = x.createImageData(B, H), roh = foto.roh;
	for (let y = 0; y < H; y++) for (let i = 0; i < B * 4; i += 4) {
		const von = (H - 1 - y) * B * 4 + i, nach = y * B * 4 + i;
		for (let k = 0; k < 3; k++) bild.data[nach + k] = 255 * Math.pow(roh[von + k] / 255, 1 / 2.2);
		bild.data[nach + 3] = roh[von + 3];
	}
	x.putImageData(bild, 0, 0);
	return c;
}

const ANTRIEB_NAME = { front: 'Frontantrieb', heck: 'Heckantrieb', allrad: 'Allrad' };
const auswahl = starteAuswahl({
	// art = Nummer im Netz; entfallene Autos (roter Golf) stehen nicht im Menü, die übrigen behalten ihre Art
	arten: [...FUHRPARK.map((f, art) => ({ art, f })).filter(e => !e.f.entfallen).map(({ art, f }) => ({ art, name: f.name, unter: ANTRIEB_NAME[f.antrieb] + ' · 5 Plätze' })), { art: HELI_ART, name: 'Hubschrauber', unter: 'fliegt · 4 Plätze' }, ...MOTOS.slice(0, 2).map((mo, i) => ({ art: MOTO_ART0 + i, name: mo.name + ' Enduro', unter: 'Elektro-Motocross · 135 km/h · 1 Platz' })), ...SPORTWAGEN.map((sw, i) => ({ art: SPORT_ART0 + i, name: sw.name, unter: sw.kurz + ' · Rennen' })), { art: HELI2_ART, name: HELI_SCHNELL.spec.name, unter: 'fliegt schnell · 4 Plätze' }, ...DRIFTWAGEN.map((d, i) => ({ art: DRIFT_ART0 + i, name: d.name, unter: d.kurz + ' · getunt' })), ...FLUGZEUGE.map((f, i) => ({ art: FLUG_ART0 + i, name: f.spec.name, unter: f.spec.kurz })), ...HOFAUTOS.map((h, i) => ({ art: HOF_ART0 + i, name: h.name, unter: ANTRIEB_NAME[h.antrieb] + ' · ' + h.plaetze + ' Plätze · Hofauto' })), ...MOTOS.slice(2).map((mo, i) => ({ art: MOTO2_ART0 + i, name: mo.name, unter: 'Elektro-Supermoto · 167 km/h · 1 Platz' })), { art: CHALLENGER_ART, name: CHALLENGER.name, unter: CHALLENGER.kurz }, ...GELAENDEWAGEN.map((g, i) => ({ art: GELAENDE_ART0 + i, name: g.name, unter: g.kurz }))], // Rennen: 3 Sportwagen · Drift: 3 Driftwagen
	bild: fahrzeugBild,
	beiWahl: (art, einsteigen) => holeFahrzeug(art, einsteigen),
	beiOeffnen: () => { // Maus freigeben (zum Anklicken), Stand der eigenen Fahrzeuge zeigen
		if (zustand !== 'spiel') return false;
		if (document.pointerLockElement) document.exitPointerLock?.();
		const n = autos.filter(a => a.gespawnt && a.besitzer === ich.id).length;
		return 'Eigene geholte Fahrzeuge: ' + n + ' von ' + SPAWN.jeSpieler + ' · beim nächsten verschwindet das älteste leere · leere verschwinden nach ' + Math.round(SPAWN.leerMs / 60000) + ' Minuten';
	},
});

// ---------- Rammen (fahrzeuge/rammen.js) ----------
// Wer fährt, rechnet sein Auto. Den Gegenstoß bekommt, wer das andere Fahrzeug rechnet: dessen Fahrer, bei leeren
// Fahrzeugen der Gastgeber. Mitspieler schicken alles an den Gastgeber, der reicht es an den Fahrer weiter.
const ramm = starteRammen({
	autos, grund,
	schiebtLeere: () => allein(),
	sende: (id, m) => {
		if (netz.istGastgeber) { const a = fz(id); if (a?.fahrer && a.fahrer !== ich.id) netz.sendeAn(a.fahrer, m); }
		else if (!allein()) netz.sende(m);
	},
	beiTreffer: s => { wackel = Math.min(0.35, wackel + s * 0.04); rumms(Math.min(1, s / 10)); },
});
// Nachricht „st“ (Stoß) für das Fahrzeug m.i. von = Absender (nur beim Gastgeber): Er muss das stoßende Auto m.v fahren.
function empfangeStoss(m, von) {
	const a = fz(m?.i), jetzt = performance.now(); if (!a || a.istHeli) return;
	if (von !== undefined && fz(m.v)?.fahrer !== von) return;
	if (a.fahrer === ich.id && ich.imAuto === a.id && ich.sitz === 0) ramm.empfange(a, m, jetzt, true);
	else if (netz.istGastgeber) { if (a.fahrer) netz.sendeAn(a.fahrer, { t: 'st', i: m.i, v: m.v, j: m.j, p: m.p }); else ramm.empfange(a, m, jetzt, false); }
}

// ---------- Tuning-Garage (fahrzeuge/tuning.js) ----------
// Mit einem Auto langsam in die Tuning-Halle am Autohaus auf die Tuning-Stelle (blau mit gelb-schwarzem Rand) fahren: Das Menü geht auf. Jede Änderung gilt sofort
// für das gefahrene Auto, geht an den Gastgeber (der verteilt sie mit dem Weltstand) und wird als Vorlage gemerkt.
const tuning = starteTuning({
	scene,
	beiAenderung: t => {
		const a = fz(ich.imAuto); if (!a || a.istHeli || a.istMoto || ich.sitz !== 0) return;
		a.setzeTuning(t); merkeVorlage(a.spec.modell, t);
		if (!allein()) netz.sende({ t: 'tu', i: a.id, tu: t });
	},
});
let tuningBereit = true;            // erst wieder von selbst öffnen, wenn das Auto die Stelle verlassen hat
const aufTuning = () => { const a = fz(ich.imAuto); return !!(garage?.da && a && !a.istHeli && !a.istMoto && ich.sitz === 0 && zustand === 'spiel' && garage.drin(a.pos.x, a.pos.z)); };
function oeffneTuning() {
	const a = fz(ich.imAuto); if (!a || auswahl.offen) return;
	if (document.pointerLockElement) document.exitPointerLock?.();
	tuning.oeffne(a.spec, a.tuning, t => a.fahrwerte(t));
}
function pflegeTuning(jetzt) {
	if (!garage) return;
	if (!aufTuning()) { tuningBereit = true; if (tuning.offen) tuning.schliesse(); }
	else if (tuningBereit && !tuning.offen && fz(ich.imAuto).fahrt < 4) { tuningBereit = false; oeffneTuning(); }
}

// ---------- Kamera: folgt von hinten, weicht Häusern und Gelände aus ----------
const kZiel = new V3(), kRicht = new V3();
let kamY = null, kamYAn = null; // geglättete Höhe des Fahrzeugs für die Verfolgerkamera (25.12.2026): Hüpfer und Sprünge sieht man am Fahrzeug, die Kamera wackelt nicht mit
// Fernglas (fernglas.js): Angelegt zu Fuß blickt die Kamera aus den Augen der Figur (sonst sähe man beim Zoomen nur ihren Rücken). Beim Anlegen
// gleitet sie von der Verfolgerkamera ins Auge (die Figur bleibt dabei sichtbar und hebt das Fernglas), beim Absetzen zurück.
const fKP = new V3(), fKQ = new THREE.Quaternion();
function fuehreKamera(dt, jetzt) {
	const fW = waffen?.fern?.nurPose ? 0 : waffen?.fern?.w || 0; // nurPose: Prüfschalter, Verfolgerkamera bleibt (Haltung ansehen)
	if (fW < 0.02 || kam.ego || fz(ich.imAuto) || ich.bank || !ich.figur || tuning.offen || talwiese?.lenkt()) { fuehreKamera3(dt, jetzt); return; }
	fuehreKamera3(dt, jetzt); fKP.copy(camera.position); fKQ.copy(camera.quaternion);
	kam.ego = true; egoKamera(null, dt); kam.ego = false;
	const t = Math.min(1, Math.max(0, (fW - 0.05) / 0.75)), s = t * t * (3 - 2 * t);
	camera.position.lerpVectors(fKP, camera.position, s); camera.quaternion.copy(fKQ).slerp(camera.quaternion, s);
	if (s < 0.9) zeigeIchFigur();
	if (egoHaende) egoHaende.sichtbar = false;
}
function fuehreKamera3(dt, jetzt) {
	let soll;
	camera.up.set(0, 1, 0); // das Flugzeug kippt die Hochrichtung der Kamera mit; sonst immer senkrecht
	gleicheKamModus();
	const a = fz(ich.imAuto);
	if (!a) rueckW = 0;
	if (tuning.offen && a && !a.istHeli) { zeigeIchFigur(); tuning.kamera(camera, a, dt, jetzt); return; } // Tuning-Menü offen: Vorschau-Kamera aus tuning.js
	if (a) {
		// Am Steuer dreht die Kamera von selbst wieder nach hinten; Mitfahrer sehen sich frei um.
		if (ich.sitz === 0 && jetzt - kam.mausZeit > 1500 && Math.abs(a.tempo) > 1.5) kam.versatz *= 1 - Math.min(1, dt * 2.5);
		// Im Drift schaut die Kamera ein Stück in Fahrtrichtung statt stur in Wagenrichtung: So sieht man das Auto quer stehen.
		const drift = ich.sitz === 0 && !a.istHeli && a.tempo > 3 ? Math.atan2(a.quer, a.tempo + 2) * 0.55 : 0;
		rueckW += ((rueckblick() ? Math.PI : 0) - rueckW) * Math.min(1, dt * 14); // Rückblick: Blickrichtung um bis zu 180° gedreht
		kam.gier = zumWinkel(kam.gier, a.richtung + drift + kam.versatz + rueckW, Math.min(1, dt * (rueckW > 0.05 || rueckblick() ? 14 : 6)));
		if (a.istHeli || a.istFlugzeug || kamYAn !== a || kamY === null || Math.abs(a.pos.y - kamY) > 4) kamY = a.pos.y; else kamY = THREE.MathUtils.clamp(kamY + (a.pos.y - kamY) * Math.min(1, dt * 9), a.pos.y - 1.1, a.pos.y + 1.1);
		kamYAn = a;
		kZiel.set(a.pos.x, kamY + a.kamHoehe, a.pos.z); soll = a.kamAbstand * kam.zoom;
	} else {
		const tz = talwiese?.kamZiel(); // Talwiese: Boot, Hängematte, Hoverbike
		if (tz) { kZiel.copy(tz.ziel); soll = tz.abstand * kam.zoom; }
		else { kZiel.set(ich.pos.x, ich.pos.y + ich.figur.groesse * (0.86 - 0.28 * weichS(ich.hg) - 0.3 * weichS(ich.lg)), ich.pos.z); soll = 4.2 * kam.zoom * (1 - 0.12 * ich.hg); }
	}
	if (!auswahl.offen) {
		kam.gier += (taste('ArrowLeft') - taste('ArrowRight')) * dt * 1.8;
		if (!(a?.istMoto && ich.sitz === 0)) kam.neig = THREE.MathUtils.clamp(kam.neig + (taste('ArrowUp') - taste('ArrowDown')) * dt, -0.12, 1.35); // auf dem Motorrad steuern Pfeil hoch/runter den Wheelie
	}
	if (kam.ego && ich.figur) { egoKamera(a, dt); return; }
	zeigeIchFigur();
	if (a?.istFlugzeug) { // Flugzeug: Verfolgerkamera folgt der Lage (auch in Schleife und Rolle), siehe flugzeug.js
		flugKamera(camera, a, kam, dt, grund);
		if (wackel > 0.003) { camera.position.x += (Math.random() - 0.5) * wackel; camera.position.y += (Math.random() - 0.5) * wackel; wackel *= Math.max(0, 1 - dt * 7); }
		objektiv(0.4, 60 + 12 * Math.min(1, a.v / a.flug.vMax)); // je schneller, desto weiter der Blickwinkel
		return;
	}
	const cn = Math.cos(kam.neig);
	kRicht.set(-Math.sin(kam.gier) * cn, Math.sin(kam.neig), -Math.cos(kam.gier) * cn);
	// Sicht frei? Entlang der Linie zur Kamera prüfen, ob Gelände im Weg ist.
	// In und vor der Tuning-Halle prüft sie alle 0,4 m (die Wand ist nur 30 cm dick und fiel durch die groben Vierteltakte), und unter der
	// Hallendecke (3,9 m) bleibt die Kamera darunter.
	let frei = soll;
	const nahHalle = garage?.da && garage.inHalle(kZiel.x, kZiel.z, 8);
	if (nahHalle && kRicht.y > 0.02 && garage.inHalle(kZiel.x, kZiel.z)) soll = Math.max(0.8, Math.min(soll, (3.4 - (kZiel.y - (a ? a.pos.y : ich.pos.y))) / kRicht.y));
	frei = soll;
	const schritte = nahHalle ? Math.max(4, Math.ceil(soll / 0.4)) : 4;
	for (let k = 1; k <= schritte; k++) {
		const t = k / schritte, px = kZiel.x + kRicht.x * soll * t, py = kZiel.y + kRicht.y * soll * t, pz = kZiel.z + kRicht.z * soll * t;
		const g = welt.ilse?.bereit && talwiese?.modus?.art === 'reifen' && welt.ilse.imTunnel(px, py - 0.6, pz) ? null : grund.boden(px, pz, kZiel.y, 80); // im Ilse-Tunnel liegt das Gelände über der Kamera
		if ((g && g.y > py - 0.35) || welt.sichtBlockiert?.(px, py, pz)) { frei = Math.max(0.6, soll * (t - 1 / schritte)); break; }
	}
	kam.abstand += (frei - kam.abstand) * Math.min(1, dt * (frei < kam.abstand ? 18 : 3));
	camera.position.copy(kZiel).addScaledVector(kRicht, kam.abstand);
	kamAusAuto(camera.position, a); // 14.12.: nie im Inneren eines anderen Autos (man sah ins Auto ohne Dach)
	if (wackel > 0.003) { camera.position.x += (Math.random() - 0.5) * wackel; camera.position.y += (Math.random() - 0.5) * wackel; wackel *= Math.max(0, 1 - dt * 7); } // Rumms nach einem Zusammenstoß
	camera.lookAt(kZiel);
	if (a?.istMoto) camera.rotateZ(-a.wank * 0.12);
	if (snowboard?.aktiv) { camera.position.add(snowboard.wackel); camera.rotateZ(snowboard.kamRoll); } // Snowboard: leichtes Wackeln nach Tempo, Neigung in der Kurve (klein)
	objektiv(0.4, snowboard?.aktiv ? snowboard.fov : 60);
}

// Ego-Sicht (überarbeitet 08.12.2026): Die Kamera sitzt am Auge der echten Haltung der Figur (Hüfte, Körpergröße, Oberkörper-Neigung), im Fahrzeug
// auf dem jeweiligen Sitz (Fahrer, Beifahrer, Rücksitz, Pilot), auf der Bank sitzend am Kopf der sitzenden Figur. Nur Kopf und Hals werden
// ausgeblendet: Rumpf, Arme und Hände bleiben im Bild (zu Fuß bleibt die ganze Figur aus). Die Kamera schaut in Fahrzeugrichtung plus
// Umsehen (begrenzt: im Fahrzeug nicht durch den eigenen Rücken, auf der Bank nicht um mehr als ca. 130° zur Seite). Die Höhe über dem Fahrzeug wird
// geglättet, damit Federung und Straßenrauheit die Sicht nicht zittern lassen. Blickrichtung = Kamera-Gier, Neigung 0,3 = geradeaus.
const EGO = {
	umsehen: 2.1,     // rad: so weit darf man sich im Auto vom Fahrzeug weg umsehen (ca. 120°, über die Schulter nach hinten)
	umsehenHeli: 2.3, // Hubschrauber (große Kanzel)
	umsehenBank: 2.3, // auf der Bank
	glaetten: 9,      // 1/s: Tiefpass der Höhe über dem Fahrzeug (größer = starrer); Motorrad × 1,4
	hoch: 0.55,       // rad: so weit nach oben schauen im Fahrzeug (Dach)
	nah: 0.1, nahFuss: 0.15, fov: 68, fovFuss: 60,
	fovAuto: 70,      // Auto: etwas weiter, damit Lenkrad, Instrumente und beide A-Säulen im Bild sind
	autoVor: -0.04,   // m: Auge im Auto knapp vor der Hüfte (vorher 0,1: zu dicht an der Frontscheibe, das Lenkrad lag unter dem Bild)
	autoSenk: 0.1,    // rad: Grundblick im Auto leicht nach unten (Straße vor der Haube, Instrumente am unteren Bildrand)
	entspannt: 0.1,   // m (bei 1,80 m): die Figur sitzt im Auto etwas zurückgelehnt, das Auge liegt tiefer als bei starr aufrechter Haltung
	// Motorrad (überarbeitet 18.12.2026, Wunsch): Auge am Kopf des Fahrers (vorher 20 cm tiefer und vorn über dem Lenker: man sah nur Asphalt,
	// Lenker und Hände lagen hinter der Kamera). Etwas weiterer Blickwinkel und leicht gesenkter Blick, damit Lenker, Hände und Straße zugleich im Bild sind.
	motoVor: -0.24, motoRunter: 0.07, motoSenk: 0.44, fovMoto: 76,
	decke: 0.13,      // m Abstand der Augen zum Dach (Kopffreiheit)
	tiefSport: 0.18,  // dasselbe bei tief sitzenden Sportwagen (Lenkradoberkante liegt nur ca. 0,15 m unter dem Dach)
	tief: 0.3,        // m: so weit unter dem Dach liegen die Augen mindestens (sonst blockieren Armaturenbrett und Lenkrad die Sicht)
};
const egoAuge = new V3(), egoGlatt = new V3();
let egoMarke = '';
const winkelDiff = (x, y) => Math.atan2(Math.sin(x - y), Math.cos(x - y));
function objektiv(near, fov) {
	const fg = waffen?.fern; if (fg?.aktiv()) { const z = fg.faktor(); fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) / z) * 180 / Math.PI; near *= fg.nahFaktor(); } // Fernglas: Sichtfeld enger (fernglas.js)
	if (camera.near === near && camera.fov === fov) return;
	camera.near = near; camera.fov = fov; camera.updateProjectionMatrix();
}
// 14.12.2026 (Talwiese): Stand man dicht am Auto und zog die Sichtprüfung die Kamera heran, landete sie im Wagen –
// man sah den hellen Innenraum ohne Dach. Liegt die Kamera in einem nahen Fahrzeug (außer dem eigenen), kommt sie über dessen Dach.
const kamBox = new THREE.Box3();
function kamAusAuto(p, eigen) {
	for (const f of autos) {
		if (!f || f === eigen || !f.kasten || !f.gruppe?.visible || Math.abs(p.x - f.pos.x) > 7 || Math.abs(p.z - f.pos.z) > 7) continue;
		if (f._kamH === undefined) { kamBox.setFromObject(f.gruppe); f._kamH = Number.isFinite(kamBox.max.y) ? Math.min(4, Math.max(0.8, kamBox.max.y - f.gruppe.position.y)) : 1.6; }
		const dx = p.x - f.pos.x, dz = p.z - f.pos.z, s = Math.sin(f.richtung), c = Math.cos(f.richtung);
		const lz = dx * s + dz * c, lx = dx * c - dz * s, oben = f.pos.y + f._kamH;
		if (Math.abs(lx) < f.kasten.hb + 0.25 && Math.abs(lz) < f.kasten.hl + 0.25 && p.y > f.pos.y - 0.3 && p.y < oben + 0.25) p.y = oben + 0.25;
	}
}
function egoKamera(a, dt) {
	const f = ich.figur, k = f.groesse / 1.8;
	let roll = 0, near = EGO.nah, fov = EGO.fov, senk = 0;
	if (a) {
		f.kopfAus(true); f.rumpfAus?.(!!a.istMoto); f.gruppe.visible = true; kam.egoVersteckt = true;
		const lade = !!a.sitze[ich.sitz]?.lade; // Ladefläche: eigenes Auge der sitzenden Figur, Blick ringsum frei
		if (lade && f.gruppe.parent === a.gruppe) { f.gruppe.updateMatrix(); f.augeLokal(egoAuge, 0.1, 0.03 * k).applyMatrix4(f.gruppe.matrix); }
		else if (f.gruppe.parent === a.gruppe) f.augeLokal(egoAuge, a.istMoto ? EGO.motoVor : a.istHeli ? 0.1 : EGO.autoVor, (a.istMoto ? EGO.motoRunter : EGO.entspannt) * k).add(f.gruppe.position);
		else { const o = a.sitze[ich.sitz] || a.sitze[0]; egoAuge.set(o.x, a.sitzY + 0.35 * f.groesse, o.z + 0.1); } // Figur noch nicht eingesetzt
		const sitzHoehe = a.sitze[ich.sitz]?.y ?? a.sitzY;
		if (!a.istMoto && !lade) { // Augenhöhe: nicht durchs Dach (Kopffreiheit), aber bei tief sitzenden Sportwagen hoch genug über Armaturenbrett und Lenkrad
			const dach = a.egoDecke ?? ((a.modell?.hoehe || 1.6) - EGO.decke), tief = a.egoDecke ? sitzHoehe + 0.3 : Math.min(dach, (a.modell?.hoehe || 1.6) - (a.sitzY < 0.3 ? EGO.tiefSport : EGO.tief));
			egoAuge.y = a.egoAugeY ?? THREE.MathUtils.clamp(egoAuge.y, tief, Math.max(tief, dach)); // Autos: feste Augenhöhe passend zu Lenkrad und Haube (karosserie.js, augeY)
		}
		a.gruppe.updateWorldMatrix(true, false); a.gruppe.localToWorld(egoAuge);
		// Höhe über dem Fahrzeug glätten (Federung, Rauheit, Landungen); seitlich/vorn bleibt die Kamera starr am Sitz
		const marke = a.id + ':' + ich.sitz, ry = egoAuge.y - a.pos.y;
		if (marke !== egoMarke) { egoMarke = marke; egoGlatt.y = ry; }
		else egoGlatt.y += (ry - egoGlatt.y) * (1 - Math.exp(-dt * EGO.glaetten * (a.istMoto ? 1.4 : 1)));
		if (!a.istFlugzeug) egoAuge.y = a.pos.y + egoGlatt.y; // Flugzeug: Lage kippt und rollt, keine Höhenglättung
		// Umsehen: Abweichung von der Fahrzeugrichtung begrenzen; die Kamera klebt am Fahrzeug (keine Nachlaufverzögerung)
		const grenze = lade ? Math.PI : a.istHeli ? EGO.umsehenHeli : EGO.umsehen;
		kam.versatz = THREE.MathUtils.clamp(winkelDiff(kam.versatz, 0), -grenze, grenze);
		kam.gier = a.richtung + kam.versatz + rueckW; // Rückblick: im Ego-Auto/Motorrad über die Schulter (rueckW dreht fuehreKamera hoch)
		if (a.istMoto) { roll = -a.wank * 0.3; fov = EGO.fovMoto; } // Kamera kippt nur zu einem Teil mit der Schräglage
		else if (a.istHeli) roll = -a.wank * 0.35;
		else if (lade) fov = EGO.fovAuto;
		else { a.pflegeInnenraum?.(dt, f, ich.sitz); const inn = a.modell?.intern?.innen; if (inn?.beine) for (const s of andere.values()) if (s.figur.gruppe.parent === a.gruppe) inn.beine(s.figur, +String(s.figur.gruppe.userData.platz).split(':')[1] || 0); fov = EGO.fovAuto; senk = EGO.autoSenk; } // Auto: feiner Innenraum (Lenkrad dreht mit, Nadeln, Hände am Lenkrad), siehe fahrzeuge/innenraum.js
	} else if (talwiese?.ego(egoAuge, dt)) { // Talwiese: Hängematte, Boot, Hoverbike, Schießstand
		f.rumpfAus?.(!!talwiese.modus?.von.egoOhneRumpf?.(talwiese.modus)); // Ruderer: Rumpf weg
		kam.egoVersteckt = true; egoMarke = ''; senk = talwiese.modus?.von.egoSenk || 0; if (snowboard?.aktiv) fov = snowboard.fov; // Snowboard: Sichtfeld nach Tempo // Kopf ist versteckt: beim Zurückschalten wieder zeigen (Fix 12.12.: Kopf blieb weg)
	} else if (ich.bank) {
		// Auf der Bank (Picknicktisch, Haltestelle): Auge der sitzenden Figur; beim Hinsetzen dreht der Blick mit der Figur zur Sitzrichtung
		f.kopfAus(true); f.rumpfAus?.(false); f.gruppe.visible = true; kam.egoVersteckt = true;
		f.gruppe.updateWorldMatrix(true, false);
		f.augeLokal(egoAuge, 0.1, 0.03 * k); f.gruppe.localToWorld(egoAuge);
		if (ich.bank.ziel && ich.bank.g < 1) kam.gier = zumWinkel(kam.gier, ich.blick, Math.min(1, dt * 5));
		kam.gier = ich.blick + THREE.MathUtils.clamp(winkelDiff(kam.gier, ich.blick), -EGO.umsehenBank, EGO.umsehenBank);
		egoMarke = '';
	} else {
		egoAuge.set(ich.pos.x, ich.pos.y + f.groesse * (0.93 - 0.33 * weichS(ich.hg) - 0.38 * weichS(ich.lg)), ich.pos.z); // Hocke 1,08 m, liegend 0,4 m (bei 1,80 m)
		f.gruppe.visible = false; kam.egoVersteckt = true; // jedes Bild, andere Stellen schalten sie sonst wieder an
		near = EGO.nahFuss; fov = EGO.fovFuss; egoMarke = '';
		if (egoHaende && !klettert && !fallschirm?.aktiv) { // Hände im Bild + Wippen im Takt der Schritte
			egoHaende.binde(f);
			const art = waffen && waffen.art && waffen.darfRad() ? waffen.art : 0, w = egoHaende.wippen(dt, { tempo: ich.tempo, amBoden: ich.amBoden, phase: f.schrittPhase(), stufe: einst.werte.wippen });
			egoHaende.pflege(dt, { tempo: ich.tempo, phase: f.schrittPhase(), art, joint: talwiese?.bauset?.egoJoint(), kamAspekt: camera.aspect, blick: 0.3 - kam.neig });
			egoHaende.sichtbar = !(waffen?.fern?.w > 0.25); // Fernglas angelegt: die Linsen füllen das Bild
			egoAuge.y += w.y; egoAuge.x += -Math.cos(kam.gier) * w.x; egoAuge.z += Math.sin(kam.gier) * w.x; roll = w.roll;
		}
	}
	const hoch = THREE.MathUtils.clamp(0.3 - kam.neig - senk - (a?.istMoto ? EGO.motoSenk : 0), -1.2, a || ich.bank ? EGO.hoch : 1.2), cn = Math.cos(hoch);
	camera.position.copy(egoAuge);
	if (wackel > 0.003) { camera.position.y += (Math.random() - 0.5) * wackel * 0.3; wackel *= 0.9; }
	if (a?.istFlugzeug) flugEgoDrehung(camera, a, kam.versatz, hoch); // Flugzeug: Blick folgt der Lage des Flugzeugs (Schräglage, Nase)
	else {
		kZiel.set(egoAuge.x + Math.sin(kam.gier) * cn, egoAuge.y + Math.sin(hoch), egoAuge.z + Math.cos(kam.gier) * cn);
		camera.lookAt(kZiel);
		if (roll) camera.rotateZ(roll);
	}
	objektiv(near, fov);
}
// Eigene Figur wieder ganz zeigen, wenn die Ego-Sicht sie (oder den Kopf) versteckt hatte.
function zeigeIchFigur() {
	if (!kam.egoVersteckt) return;
	kam.egoVersteckt = false;
	if (ich.figur) { ich.figur.kopfAus(false); ich.figur.rumpfAus?.(false); ich.figur.gruppe.visible = true; }
}

// ---------- Mitspieler ----------
function holeAnderen(id, name, look) {
	let s = andere.get(id);
	const n = String(name || 'Spieler').slice(0, 16), k = pruefeLook(look), kText = JSON.stringify(k);
	if (s && s.name === n && s.kText === kText) return s;
	if (s) { s.figur.gruppe.removeFromParent(); scene.remove(s.schild); }
	const figur = baueFigur(k); figur.gruppe.add(baueSchatten(0.95, 0.95)); figur.gruppe.visible = false; mitSchatten(figur.gruppe);
	const schild = baueSchild(n); schild.visible = false;
	scene.add(figur.gruppe, schild);
	s = { id, name: n, kText, figur, schild, pos: s?.pos || new V3(), ziel: s?.ziel || new V3(), blick: s?.blick || 0, zielBlick: s?.zielBlick || 0, tempo: 0, imAuto: -1, da: s?.da || false, zuletzt: performance.now(), bank: s?.bank || null, sitzGrad: s?.sitzGrad || 0 };
	andere.set(id, s);
	return s;
}

function entferneAnderen(id) {
	const s = andere.get(id); if (!s) return;
	s.figur.gruppe.removeFromParent(); scene.remove(s.schild); andere.delete(id);
	if (allein()) for (const a of autos) {
		const sitz = a.plaetze.indexOf(id); if (sitz < 0) continue;
		a.plaetze[sitz] = null; if (sitz === 0) a.tempo = 0;
	}
}

function setzeStand(s, m) {
	if (!Array.isArray(m.p)) return;
	s.ziel.set(zahl(m.p[0]), zahl(m.p[1]), zahl(m.p[2]));
	s.zielBlick = zahl(m.r); s.tempo = THREE.MathUtils.clamp(zahl(m.a), 0, 10);
	s.imAuto = Number.isInteger(m.v) && fz(m.v) ? m.v : -1;
	// si = Sitzplatz (x, z), auf dem der Spieler sitzt oder sich gerade hinsetzt
	s.stolpert = !!m.st; // wurde gerade angefahren
	s.haltung = m.h === 1 || m.h === 2 ? m.h : 0; // hockt / liegt
	s.tw = m.tw && typeof m.tw === 'object' && !Array.isArray(m.tw) ? m.tw : null; // Talwiese: Boot, Hängematte, Joint, Paintball …
	s.uf = Array.isArray(m.uf) ? m.uf.slice(0, 16) : null; // umgefahrene Zäune/Laternen: bei mir auch fällen
	if (s.uf && welt?.faelleBei) for (const e of s.uf) welt.faelleBei(e);
	s.bank = s.imAuto < 0 && Array.isArray(m.si) && m.si.length === 2 && m.si.every(Number.isFinite) ? { x: m.si[0], z: m.si[1] } : null;
	if (!s.da) { s.pos.copy(s.ziel); s.blick = s.zielBlick; s.da = true; }
}

function bewegeAndere(dt) {
	for (const s of andere.values()) {
		if (!s.da) continue;
		s.pos.lerp(s.ziel, Math.min(1, dt * 10));
		s.blick = zumWinkel(s.blick, s.zielBlick, Math.min(1, dt * 10));
		// Wer in einem Fahrzeug sitzt, steht in dessen Platzliste (die vergibt der Gastgeber).
		const sitz = sitzVon(s.id);
		setzeFigur(s.figur, sitz?.a || null, sitz?.s); haendeAmLenker(s.figur, sitz?.a);
		s.schild.visible = !!sitz || !s.haltung; // Verstecken: wer hockt oder liegt, hat kein Namensschild
		{ const h = sitz || s.imAuto >= 0 ? 0 : s.haltung, zu = (w, z, v) => w < z ? Math.min(z, w + dt * v) : Math.max(z, w - dt * v); s.lg = zu(s.lg || 0, h === 2 ? 1 : 0, 2.6); s.hg = zu(s.hg || 0, h || s.lg > 0.35 ? 1 : 0, 5); s.figur.leise = h === 2 ? 0.15 : h ? 0.4 : 1; if (sitz) s.hg = s.lg = 0; }
		if (sitz) { // Namensschilder der Insassen übereinander
			s.sitzGrad = 0;
			const p = sitz.a.gruppe.position, o = sitz.a.sitze[sitz.s];
			if (o?.lade) sitz.a.gruppe.localToWorld(s.schild.position.set(o.x, o.y + 1.2, o.z)); // Ladefläche: über dem eigenen Kopf
			else s.schild.position.set(p.x, p.y + sitz.a.schildHoehe + sitz.s * 0.3, p.z);
		} else {
			const zuFuss = s.imAuto < 0;
			s.figur.gruppe.visible = zuFuss;
			s.figur.gruppe.position.copy(s.pos); s.figur.gruppe.rotation.y = s.blick;
			// Angefahren: Die Figur kippt kurz nach vorn (wie bei ihrem eigenen Spieler)
			s.kipp = (s.kipp || 0) + ((s.stolpert && zuFuss ? 0.45 : 0) - (s.kipp || 0)) * Math.min(1, dt * 9);
			if (s.kipp > 0.01) { s.figur.gruppe.rotation.order = 'YXZ'; s.figur.gruppe.rotation.x = s.kipp; } else if (s.figur.gruppe.rotation.x) s.figur.gruppe.rotation.x = 0;
			// Sitzen: Ort und Drehung kommen wie beim Laufen übers Netz, die Haltung läuft hier im selben Takt mit.
			s.sitzGrad = THREE.MathUtils.clamp(s.sitzGrad + (s.bank ? dt : -dt) / SITZ.dauer, 0, 1);
			const e = sitzStufe(s.sitzGrad);
			if (zuFuss) { if (e > 0) s.figur.sitzeAuf(e, dt); else { s.figur.bewege(dt, s.tempo); zeigeHaltung(s.figur, s.hg, s.lg, s.tempo, s.pos, s.blick); } }
			s.schild.position.set(s.pos.x, s.pos.y + s.figur.groesse + 0.32, s.pos.z);
		}
	}
}

// Gastgeber: Nachricht von einem Mitspieler
function vomMitspieler(id, m) {
	if (!m || typeof m !== 'object') return;
	if (m.t === 'rz') { rennen?.empfange(m); return; } // Rennen: Bestzeiten der anderen
	if (m.t === 'rg') { rennen?.netzGruppe(m, true); return; } // Rennen/Drift mit mehreren: an alle weiter
	if (m.t === 'fb') { netz.rundruf(m); talwiese?.fussball?.empfange(m); return; } // Fußball: Ball vom Besitzer an alle weiter (fussball.js)
	if (m.t === 'jr') { netz.rundruf(m); talwiese?.netzNachricht?.(m); return; } // gemeinsamer Joint auf Wolke 7 (Runde, Hängematten): vom Besitzer an alle (fallstein/spiele.js)
	if (m.t === 'hallo') { if (zustand === 'spiel') begruesse(id, m); else wartende.push({ id, m }); return; }
	const s = andere.get(id); if (!s) return;
	s.zuletzt = performance.now();
	if (m.t === 's') {
		setzeStand(s, m);
		if (s.imAuto >= 0 && m.au && fz(s.imAuto).fahrer === id && lageOk(m.au)) fz(s.imAuto).setzeLage(m.au);
	} else if (m.t === 'spawn') { // Fahrzeug holen: Der Mitspieler hat die freie Stelle bei sich gesucht, der Gastgeber vergibt die Kennung
		const ok = Number.isInteger(m.k) && m.k >= 0 && m.k <= LETZTE_ART && !FUHRPARK[m.k]?.entfallen && Array.isArray(m.p) && m.p.length === 3 && m.p.every(Number.isFinite) && Number.isFinite(+m.r);
		if (!ok || !s.da || Math.hypot(m.p[0] - s.ziel.x, m.p[2] - s.ziel.z) > 80 || !macheFrei(id)) return;
		const a = spawne(m.k, id, { x: m.p[0], y: m.p[1], z: m.p[2], r: +m.r }, m.tu);
		if (m.e && !sitzVon(id)) a.plaetze[0] = id; // direkt einsteigen
	} else if (m.t === 'st') { // Stoß beim Rammen: für mein Auto, ein leeres Auto oder zum Weiterreichen an dessen Fahrer
		empfangeStoss(m, id);
	} else if (m.t === 'tu') { // Tuning: Nur wer am Steuer sitzt, baut das Auto um
		const a = fz(m.i); if (a && !a.istHeli && !a.istMoto && a.fahrer === id) a.setzeTuning(m.tu);
	} else if (m.t === 'ein') { // Einsteigen: erster freier Platz, der Fahrersitz zuerst
		const a = fz(m.i), frei = a ? (Number.isInteger(m.s) && a.sitze[m.s]?.lade && a.plaetze[m.s] === null ? m.s : a.plaetze.indexOf(null)) : -1; // m.s = Wunschplatz auf der Ladefläche
		if (frei >= 0 && !sitzVon(id)) a.plaetze[frei] = id;
	} else if (m.t === 'platz') { // Platz wechseln (z. B. auf den freien Fahrersitz)
		const a = fz(m.i), von = a ? a.plaetze.indexOf(id) : -1;
		if (von >= 0 && Number.isInteger(m.s) && m.s >= 0 && m.s < a.plaetze.length && a.plaetze[m.s] === null) { a.plaetze[von] = null; a.plaetze[m.s] = id; }
	} else if (m.t === 'aus') {
		const a = fz(m.i), von = a ? a.plaetze.indexOf(id) : -1;
		if (von >= 0) {
			a.plaetze[von] = null;
			if (von === 0) { if (lageOk(m.au)) a.setzeLage(m.au, true); a.tempo = 0; }
		}
	}
}

function begruesse(id, m) {
	// Wiederverbinden (14.12.): Der Mitspieler nennt seine alte Kennung. Sitzplätze und geholte Fahrzeuge gehen an die neue, der alte Eintrag verschwindet.
	if (typeof m.alt === 'string' && m.alt !== id && andere.has(m.alt)) {
		for (const a of autos) { for (let s = 0; s < a.plaetze.length; s++) if (a.plaetze[s] === m.alt) a.plaetze[s] = id; if (a.besitzer === m.alt) a.besitzer = id; }
		netz.trenne(m.alt); netz.leitungen.delete(m.alt);
		const alt = andere.get(m.alt); alt.figur.gruppe.removeFromParent(); scene.remove(alt.schild); andere.delete(m.alt);
	}
	if (andere.size >= MAX_SPIELER - 1) { netz.sendeAn(id, { t: 'voll' }); netz.trenne(id); return; }
	holeAnderen(id, m.n, m.k);
	const p = starts[andere.size % starts.length];
	const w = andere.size * 1.3; // kleiner Versatz, damit niemand ineinander steht
	netz.sendeAn(id, { t: 'willkommen', id, start: [p.x + Math.sin(w) * 1.2, p.y, p.z + Math.cos(w) * 1.2], zeit: tageszeit?.netzStand() || undefined });
}

// Mitspieler: Weltstand vom Gastgeber
let letztesW = 0, getrennt = false;
// Wiederverbinden (Fix 14.12.2026): Bricht die Leitung ab oder kommt 8 s nichts vom Gastgeber (iPad: App-Wechsel, Bildschirm aus, langer Ruckler),
// verbindet sich der Mitspieler von selbst neu – die Welt bleibt geladen, Fahrzeug und Platz bleiben (der Gastgeber übernimmt sie per „alt“).
// Erst nach 2 Minuten ohne Erfolg: allein weiter.
let wiederWillkommen = null, wiederLaeuft = false, wiederCode = '';
async function verbindeNeu(code) {
	wiederCode = code || wiederCode || netz.code; // ohne Angabe: der Code dieses Spiels
	if (wiederLaeuft || netz.istGastgeber || !wiederCode) return;
	wiederLaeuft = true; getrennt = true;
	for (const id of [...andere.keys()]) entferneAnderen(id);
	const bis = performance.now() + 120000;
	while (performance.now() < bis) {
		dauerTipp = 'Verbindung zum Gastgeber unterbrochen – verbinde neu …';
		try {
			await netz.tritt(wiederCode);
			await new Promise((ok, nein) => { wiederWillkommen = ok; netz.sende({ t: 'hallo', n: ich.name, k: ich.look, alt: ich.id }); setTimeout(() => nein(new Error('Gastgeber antwortet nicht')), 10000); });
			wiederWillkommen = null; ich.id = netz.meineId; letztesW = performance.now(); getrennt = false; wiederLaeuft = false;
			kurzTipp('Wieder verbunden.', 2500);
			return;
		} catch (e) { wiederWillkommen = null; console.warn('Neu verbinden:', e?.message || e); await new Promise(r => setTimeout(r, 3000)); }
	}
	wiederLaeuft = false;
	dauerTipp = 'Verbindung zum Gastgeber verloren. Du spielst allein weiter (Menü: Spiel neu laden, dann neu beitreten).';
}
function vomGastgeber(m) {
	if (m?.t === 'rz') { rennen?.empfange(m); return; } // Rennen
	if (m?.t === 'rg') { rennen?.netzGruppe(m, false); return; } // Rennen/Drift mit mehreren
	if (m?.t === 'fb') { talwiese?.fussball?.empfange(m); return; } // Fußball: Lage des Balls (fussball.js)
	if (m?.t === 'jr') { talwiese?.netzNachricht?.(m); return; } // gemeinsamer Joint auf Wolke 7
	if (m?.t === 'st') { empfangeStoss(m); return; } // Stoß beim Rammen für mein Auto
	if (!m || m.t !== 'w') return;
	if (wetter) wetter.setzeHost(typeof m.we === 'string' ? m.we : null); // Wetter des Gastgebers gilt (wetter.js)
	letztesW = performance.now(); // auch schon während des Ladens: sonst merkt der Mitspieler einen Abbruch nie (Fix 14.12.)
	if (!autos.length) return;
	const gesehen = new Set();
	for (const e of Array.isArray(m.sp) ? m.sp.slice(0, MAX_SPIELER) : []) {
		if (!e || e.id === ich.id) continue;
		gesehen.add(e.id);
		setzeStand(holeAnderen(e.id, e.n, e.k), e);
	}
	for (const id of [...andere.keys()]) if (!gesehen.has(id)) entferneAnderen(id);
	// Fahrzeuge: Der Gastgeber schickt den vollen Bestand. Geholte Fahrzeuge (Kennung ab 100), die hier noch fehlen,
	// entstehen; die nicht mehr in der Liste stehen, verschwinden. So sieht auch ein später Beitretender alles.
	if (!Array.isArray(m.au)) return;
	const da = new Set(), jetzt = performance.now();
	for (const l of m.au.slice(0, FESTE + SPAWN.gesamt)) {
		if (!lageOk(l) || !Number.isInteger(l.i)) continue;
		const i = l.i; let a = fz(i), neu = false;
		if (i >= ERSTE_SPAWN_ID) {
			if (a && a.art !== l.k) { entferneFahrzeug(a); a = null; }
			if (!a) {
				if (!Number.isInteger(l.k) || l.k < 0 || l.k > LETZTE_ART || da.size >= FESTE + SPAWN.gesamt) continue;
				a = baueFahrzeug(i, l.k, typeof l.o === 'string' ? l.o : ''); neu = true;
			}
		}
		if (!a) continue;
		da.add(i);
		if (Array.isArray(l.pl)) for (let s = 0; s < a.plaetze.length; s++) a.plaetze[s] = typeof l.pl[s] === 'string' ? l.pl[s] : null;
		const meinSitz = a.plaetze.indexOf(ich.id);
		if (neu) a.setzeLage(l, true);
		if (a.setzeTuning && (neu || !(ich.imAuto === i && ich.sitz === 0))) a.setzeTuning(l.tu); // am Steuer bestimme ich das Tuning selbst
		if (meinSitz >= 0) {
			// einsteigen: selbst gewünscht (E) oder gerade mit „direkt einsteigen“ geholt
			if (ich.imAuto !== i) { if (einstiegWunsch === i || (neu && ich.imAuto < 0 && a.besitzer === ich.id && jetzt - spawnWunsch < 5000)) { spawnWunsch = 0; steigeEin(i, meinSitz); } }
			else if (ich.sitz !== meinSitz) nimmPlatz(meinSitz); // Platzwechsel bestätigt
		} else if (ich.imAuto === i && jetzt - einstiegZeit > 1500) steigeAus(true); // Gastgeber sagt: du sitzt hier nicht
		if (!(ich.imAuto === i && ich.sitz === 0)) a.setzeLage(l); // nur wer selbst lenkt, bestimmt die Lage
	}
	for (const a of [...autos]) if (a.gespawnt && !da.has(a.id)) entferneFahrzeug(a); // beim Gastgeber verschwunden
}

const zahl = v => Number.isFinite(+v) ? +v : 0;
const lageOk = l => l && Array.isArray(l.p) && Array.isArray(l.q) && l.p.length === 3 && l.q.length === 4 && [...l.p, ...l.q].every(Number.isFinite);
const r2 = v => Math.round(v * 100) / 100;

let letzterFunk = 0;
function funke(jetzt) {
	if (!netz.aktiv || jetzt - letzterFunk < 60) return;
	letzterFunk = jetzt;
	const meinStand = { p: [r2(ich.pos.x), r2(ich.pos.y), r2(ich.pos.z)], r: r2(ich.blick), a: r2(ich.tempo), v: ich.imAuto };
	if (ich.haltung) meinStand.h = ich.haltung; // hockt / liegt
	if (stolper) meinStand.st = 1; // gerade angefahren: Die anderen sehen mich stolpern
	{ const tw = talwiese?.stand() || {}; waffen?.stand(tw); if (Object.keys(tw).length) meinStand.tw = tw; } // Talwiese + Waffen (wa, ws, wt)
	{ const uf = welt?.umFunk?.(); if (uf?.length) meinStand.uf = uf; } // umgefahrene Zäune/Laternen (welt_amt.js)
	if (ich.bank?.ziel) meinStand.si = [r2(ich.bank.ort.x), r2(ich.bank.ort.z)]; // ich sitze (oder setze mich gerade) auf diesem Platz
	if (netz.istGastgeber) {
		if (!netz.leitungen.size) return;
		const sp = [{ id: ich.id, n: ich.name, k: ich.look, ...meinStand }];
		for (const s of andere.values()) if (s.da) sp.push({ id: s.id, n: s.name, k: JSON.parse(s.kText), p: [r2(s.ziel.x), r2(s.ziel.y), r2(s.ziel.z)], r: r2(s.zielBlick), a: s.tempo, v: s.imAuto, ...(s.bank ? { si: [s.bank.x, s.bank.z] } : null),...(s.stolpert ? { st: 1 } : null), ...(s.haltung ? { h: s.haltung } : null), ...(s.tw ? { tw: s.tw } : null), ...(s.uf ? { uf: s.uf } : null) });
		// i = Kennung · geholte Fahrzeuge zusätzlich: k = Art, o = wer es geholt hat · tu = Tuning (nur wenn umgebaut)
		netz.rundruf({ t: 'w', ...(wetter?.netzModus() ? { we: wetter.netzModus() } : null), sp, au: autos.map(a => ({ i: a.id, ...(a.gespawnt ? { k: a.art, o: a.besitzer } : null), ...(a.tuning ? { tu: a.tuning } : null), ...(a.fahrer && a.fahrer !== ich.id ? a.lageZiel() : a.lage()), pl: a.plaetze })) });
	} else {
		const m = { t: 's', ...meinStand };
		if (ich.imAuto >= 0 && ich.sitz === 0 && fz(ich.imAuto)) m.au = fz(ich.imAuto).lage(); // nur der Fahrer meldet die Lage des Fahrzeugs
		netz.sende(m);
	}
}

// Der Funk-Takt läuft in einem eigenen Hintergrund-Zeitgeber (Worker). So bekommen die Mitspieler
// auch dann weiter Daten, wenn der Gastgeber kurz in ein anderes Fenster wechselt.
const takt = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),80)'], { type: 'text/javascript' })));
takt.onmessage = () => {
	if (zustand !== 'spiel') return;
	const jetzt = performance.now();
	funke(jetzt);
	// Lebenszeichen prüfen: Wer sich länger nicht meldet (Browser zu, Netz weg), wird entfernt.
	if (netz.istGastgeber) {
		// Erst nach 45 s Stille raus (vorher 6 s: ein kurzer Hänger am iPad nahm den Mitspieler aus dem Verteiler, er bekam nie wieder Daten; Fix 14.12.)
		for (const s of [...andere.values()]) if (jetzt - s.zuletzt > (s.da ? 45000 : 180000)) { netz.trenne(s.id); netz.leitungen.delete(s.id); entferneAnderen(s.id); }
	} else if (netz.aktiv && letztesW && !getrennt && jetzt - letztesW > 8000) verbindeNeu(); // 8 s nichts vom Gastgeber: neu verbinden
};

// ---------- Anzeige ----------
let letzteAnzeige = 0;
function zeigeAn(jetzt) {
	if (jetzt - letzteAnzeige < 250) return;
	letzteAnzeige = jetzt;
	el('quellenText').textContent = welt.quellen();
	el('uhr').hidden = !tageszeit; if (tageszeit) el('uhr').textContent = tageszeit.uhr();
	// Position: Spielkoordinaten + Kachel unter der Uhr (hilft, Screenshots einer Stelle zuzuordnen)
	if (tageszeit && zustand === 'spiel') {
		const p = (ich.imAuto >= 0 ? fz(ich.imAuto)?.gruppe?.position : null) || ich.pos;
		el('uhr').textContent += ` · x ${Math.round(p.x)} z ${Math.round(p.z)} · K ${Math.floor(p.x / 250)}/${Math.floor(p.z / 250)}`;
	}
	if (zustand !== 'spiel') return;
	const liste = el('spieler'); liste.replaceChildren();
	const zeile = (text, klasse) => { const d = document.createElement('div'); d.textContent = text; if (klasse) d.className = klasse; liste.appendChild(d); };
	zeile(ich.name + ' (du)', 'ich');
	for (const s of andere.values()) zeile(s.name);
	let tipp = dauerTipp, nah = null, sitzNah = null;
	const drin = fz(ich.imAuto);
	// Hinweise passend zum Eingabegerät: Controller-Knopf, Taste oder (am Handy) nur der Text
	const mitPad = pad.aktiv, nurText = touch.aktiv && !mitPad;
	if (drin) {
		el('kmh').textContent = Math.round((drin.fahrt ?? Math.abs(drin.tempo)) * 3.6);
		el('hoehe').hidden = !drin.istHeli;
		if (drin.istHeli) {
			const g = welt.boden(drin.pos.x, drin.pos.z, drin.pos.y, 3000);
			el('hoehe').textContent = 'Höhe ' + Math.max(0, Math.round(drin.pos.y - (g ? g.y : drin.pos.y))) + ' m' + (drin.istFlugzeug ? ' · Schub ' + Math.round(drin.schub * 100) + ' %' : ''); if (kam.ego) drin.modell.cockpit?.zeige(drin, Math.max(0, drin.pos.y - (g ? g.y : drin.pos.y)));
			if (drin.istFlugzeug) { // Flugzeug: Hinweise zu Schub, Abheben, Überziehen
				if (!tipp && ich.sitz === 0 && drin.amBoden) tipp = drin.schub < 0.1 && drin.v < 1 ? (mitPad ? 'RT halten: Gas geben' : nurText ? 'Knopf Schub + halten: Gas geben' : 'Leertaste halten: Gas geben') : drin.v > drin.flug.vRot * 0.85 ? (mitPad ? 'Linken Stick nach vorn: abheben' : nurText ? 'Knüppel nach vorn: abheben' : 'W: Nase hoch, abheben') : '';
				else if (!tipp && ich.sitz === 0 && (drin.ueberzogen > 0.25 || drin.v < drin.flug.vAbriss)) tipp = 'Strömung reißt ab: ' + (mitPad ? 'Stick zurück' : nurText ? 'Knüppel zurück' : 'S') + ' (Nase runter), mehr Schub';
			}
			else if (!tipp && ich.sitz === 0 && drin.rotor < 0.95) tipp = 'Rotor fährt hoch …';
			else if (!tipp && ich.sitz === 0 && drin.amBoden) tipp = mitPad ? 'RT: abheben' : nurText ? 'Steigen halten zum Abheben' : 'Leertaste: abheben';
		}
		if (!tipp && !tuning.offen && aufTuning()) tipp = (mitPad ? 'Steuerkreuz runter' : nurText ? 'Auto-Knopf oben rechts' : 'T') + ': Tuning';
		if (!tipp && ich.sitz > 0 && !drin.plaetze[0]) tipp = nurText ? (drin.istHeli ? 'Pilotensitz ist frei' : 'Fahrersitz ist frei') : (mitPad ? 'X' : 'F') + (drin.istHeli ? ': auf den Pilotensitz' : ': auf den Fahrersitz');
	} else if (talwiese?.lenkt()) {
		if (!tipp) tipp = talwiese.tipp(geraet());
	} else if (ich.bank) {
		if (!tipp && !nurText && ich.bank.ziel && ich.bank.g >= 1) tipp = (mitPad ? 'Y' : 'E') + ': Aufstehen';
	} else {
		nah = naechstesAuto();
		if (!nah && !tipp) tipp = welt.bahnnetz?.tipp(ich, mitPad, nurText) || ''; // Zug: „E: einsteigen (Regionalzug)“ / „E: aussteigen“
		if (nah && !tipp) tipp = (nurText ? '' : (mitPad ? 'Y' : 'E') + ': einsteigen (') + nah.spec.name + (wunschPlatz(nah) >= 0 ? ', auf die Ladefläche' : nah.fahrer ? ', als Mitfahrer' : '') + (nurText ? '' : ')');
		// Kein Fahrzeug in Reichweite: freier Sitzplatz in der Nähe?
		if (!nah) sitzNah = naechsterSitz();
		if (!nah && !tipp && talwiese) { const tw = talwiese.tipp(geraet()); if (tw) { tipp = tw; sitzNah = null; } } // Talwiese: Boot, Hängematte, Aufzug …
		if (!tipp && !nah && garage?.inHalle(ich.pos.x, ich.pos.z, 3)) tipp = 'Tuning: mit einem Auto in die Halle fahren';
		if (!nah && !sitzNah && !tipp) tipp = welt.bahnnetz?.naechsterZug(ich) || ''; // am Bahnsteig: „Nächster Zug in 4 min · Richtung …“
		if (sitzNah && !tipp) tipp = nurText ? (SITZ_NAME[sitzNah.art] || 'Sitzplatz') : (mitPad ? 'Y' : 'E') + ': Hinsetzen';
	}
	touch.zeige({ haltung: ich.haltung, frei: kannHocken(), reifen: talwiese?.modus?.art === 'reifen', drin: !!drin, nah: !!nah || !!welt.bahnnetz?.tipp(ich, false, true) || !!(talwiese && (talwiese.lenkt() || talwiese.angebot())), lenkt: ich.sitz === 0, heli: !!drin?.istHeli, flug: !!drin?.istFlugzeug, moto: !!drin?.istMoto, dach: !!drin?.hatSchiebedach, fahrerFrei: !!drin && !drin.plaetze[0], sitz: ich.bank ? 'sitzt' : sitzNah ? 'frei' : '' });
	{ const an = !drin && talwiese?.angebot?.(); if (an?.kurz) el('tEin').textContent = an.kurz; } // Treffpunkt Wernigerode: Knopf heißt „Tanken“, „Waschen“, „Saugen“ …
	snowboard?.touchSetze(el); // Snowboard: Knöpfe beschriften (Abschnallen, Ollie, Grab, Bremse)
	if (MESSEN) el('mess').textContent = fps + ' Bilder/s · ' + rechenMs.toFixed(1) + ' ms · Stufe ' + STUFEN[stufe].name;
	if (!tipp && welt.imFeld && [[40, 0], [-40, 0], [0, 40], [0, -40]].some(([a, b]) => !welt.imFeld(ich.pos.x + a, ich.pos.z + b))) tipp = 'Rand der Spielwelt.';
	el('tipp').textContent = tipp;
}

// Spielfeldgrenze: höchstens 300 m neben der letzten Kachel (welt.grenzPunkt)
function halteImFeld() {
	const k = welt.grenzPunkt ? welt.grenzPunkt(ich.pos.x, ich.pos.z) : null; // seit 14.12.2026: Grenze nach Kachel-Liste (welt_amt.js imFeld), kein Kreis mehr
	if (!k) return;
	if (ich.imAuto >= 0) {
		if (ich.sitz !== 0) return; // Mitfahrer: das Fahrzeug hält der Fahrer im Feld
		const a = fz(ich.imAuto); a.pos.x = k.x; a.pos.z = k.z; if (!a.istFlugzeug) a.tempo = 0; if (a.istHeli) a.vx = a.vz = 0; a.uebernimm(); ich.pos.copy(a.pos);
	} else { ich.pos.x = k.x; ich.pos.z = k.z; }
}

function zumWinkel(von, nach, anteil) {
	let d = (nach - von) % (Math.PI * 2);
	if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
	return von + d * anteil;
}

// ---------- Leistung: ruckelt es drei Sekunden lang, geht die Bildqualität eine Stufe herunter ----------
let MESSEN = PARAM.has('fps') || einst.werte.fps === 'an'; el('mess').hidden = !MESSEN; // ?fps=1 oder Einstellung zeigt Bildrate und Stufe an
let spielSeit = 0, schwach = 0, regelt = wunschStufe < 0 && einst.werte.qualitaet === 'auto', vorher = null; // vorher: Bildrate und Stufe vor dem letzten Herunterregeln
function pruefeLeistung(jetzt) { // läuft einmal pro Sekunde
	if (!regelt || zustand !== 'spiel' || document.hidden || jetzt - spielSeit < 4000) { schwach = 0; return; }
	if (vorher) {
		// Hat das Herunterregeln nichts gebracht, bremst etwas anderes (Stromsparmodus, Fenster im Hintergrund):
		// dann zurück auf die alte Stufe und nicht weiter regeln.
		if (fps < vorher.fps * 1.2) { stufe = vorher.stufe; regelt = false; setzeStufe(); return; }
		vorher = null;
	}
	schwach = fps < 25 ? schwach + 1 : 0;
	if (schwach >= 3 && stufe > 0) { vorher = { fps, stufe }; stufe--; schwach = 0; spielSeit = jetzt; setzeStufe(); }
}

// ---------- Ablauf pro Bild ----------
let zuletzt = performance.now(), bilder = 0, bildZeit = zuletzt, fps = 0, rechenMs = 0;
function bild(jetzt) {
	requestAnimationFrame(bild);
	const dt = Math.min(0.05, Math.max(0, (jetzt - zuletzt) / 1000)); zuletzt = jetzt;
	bilder++; if (jetzt - bildZeit >= 1000) { fps = Math.round(bilder * 1000 / (jetzt - bildZeit)); bilder = 0; bildZeit = jetzt; pruefeLeistung(jetzt); }
	bedieneController(dt, jetzt);
	if (!welt) return;
	const t0 = performance.now();
	if (zustand === 'laden-gastgeber') { if (welt.bereit(0, 0, jetzt)) richteWeltEin(); }
	else if (zustand === 'laden-mitspieler') { if (welt.bereit(ich.start.x, ich.start.z, jetzt)) setzeMichAb(); }
	if (zustand === 'spiel') {
		if (ich.imAuto >= 0 && !fz(ich.imAuto)) steigeAus(true);
		pflegeHaltung(dt);
		if (ich.imAuto >= 0) {
			const a = fz(ich.imAuto);
			if (ich.sitz === 0) { // am Steuer: selbst fahren bzw. fliegen
				const s = steuer();
				// Auto: gas, brems, stopp, lenk, handbremse, hupe · Hubschrauber: vor, lenk, hoch
				const ziehS = a.istMoto && taste('KeyS') && s.gas > 0.15; // Motorrad: S zusammen mit Gas zieht das Vorderrad hoch, S allein bremst
				a.fahre(dt, { gas: s.gas, brems: ziehS ? Math.min(1, pad.lt + Math.max(0, touch.y) * 1.25) : s.brems, stopp: s.stopp, vor: s.vor, lenk: s.quer, gier: s.gier, handbremse: s.handbremse, hupe: s.hupe, hoch: s.hoch,
					zug: a.istMoto ? Math.max(taste('ArrowDown'), ziehS ? 1 : 0, Math.max(0, pad.ly), touch.hoch ? 1 : 0) : 0, druck: a.istMoto ? Math.max(taste('ArrowUp'), Math.max(0, -pad.ly)) : 0 }, grund);
				if (a.ereignis) pflegeMotoEreignis(a); // Wheelie-Abwurf, Landung nach Sprung (Motorrad und Autos)
				ramm.fahrer(a, jetzt); bremseAnFiguren(a, jetzt); // Rammen: mein Auto gegen alle anderen Fahrzeuge
			}
			ich.pos.copy(a.pos); ich.tempo = 0;
			if (stolper) { stolper = null; ich.figur.gruppe.rotation.x = 0; }
		} else if (fallschirm?.aktiv) fallschirm.steuere(dt); // Fallschirmsprung: Freifall / Schirm statt Laufen
		else if (talwiese?.lenkt()) talwiese.steuere(dt, jetzt); // Talwiese: Boot, Hängematte, Waffe, Hoverbike, Aufzug
		else if (ich.bank) { welt.bahnnetz?.mitfahrtSitz(ich); if (ich.bank) sitze(dt); } // im Zug sitzen: Sitz fährt mit
		else { welt.bahnnetz?.mitfahrtVor(ich); pruefeAnfahren(jetzt); laufe(dt); welt.bahnnetz?.mitfahrtNach(ich); } // Mitfahrer im Zug: Figur folgt dem Wagen
		halteImFeld();
		if (einstiegWunsch >= 0 && jetzt - einstiegZeit > 1500) einstiegWunsch = -1;
		for (const a of autos) {
			if (a.istHeli && !a.fahrer && !a.amBoden && allein()) a.sinke(dt, grund); // Pilot weg: Heli sinkt zu Boden
			else if (!(a.id === ich.imAuto && ich.sitz === 0)) a.folge(dt, grund);
			a.raederAufBoden?.(dt, grund, camera.position);
			a.belebe?.(dt); // Challenger: Schiebedach und Motorhutze
		}
		if (allein()) ramm.leere(dt, jetzt); // leere Autos, die gerammt wurden, rutschen weiter (rechnet der Gastgeber)
		if (rennen && ich.imAuto >= 0) rennen.update(dt, jetzt); else rennen?.update(dt, jetzt); // Rennen
		ramm.sende(jetzt);
		pflegeTuning(jetzt);
		// Reifenspuren und Rauch unter rutschenden Rädern (alle Autos, auch die der Mitspieler)
		for (const a of autos) a.zeichneSpuren?.(spuren, true);
		spuren.update(dt);
		pflegeHupen(autos, ich.pos);
		pflegeTon(dt, { ich, autos, fz, grund, tageszeit, camera, andere }); // Ton
		pflegeSpawns(jetzt);
		platz.update(jetzt, welt);
		setzeFigur(ich.figur, fz(ich.imAuto), ich.sitz); haendeAmLenker(ich.figur, fz(ich.imAuto));
		if (ich.imAuto < 0) ich.figur.gruppe.visible = true;
		bewegeAndere(dt);
		talwiese?.update(dt, jetzt); // Talwiese (nach den Mitspielern: setzt ihre Haltung in Boot/Hängematte)
		waffen?.update(dt); // Waffenrad, Farbkugeln, Treffer, Waffen der Mitspieler, Taschenlampe
		try { leben?.update(dt, jetzt); } catch (e) { console.warn('Leben:', e); leben = null; }
		try { wild?.update(dt, jetzt); } catch (e) { console.warn('Wildtiere:', e); wild = null; } // Rehe und Füchse
		// Echter Lichtkegel nur am eigenen Fahrzeug, zu Fuß am nächsten besetzten in der Nähe
		pflegeFahrzeugLicht(fz(ich.imAuto) || (fahrzeugLichtAn() ? autos.filter(a => a.fahrer && a.pos.distanceTo(ich.pos) < 80).sort((a, b) => a.pos.distanceTo(ich.pos) - b.pos.distanceTo(ich.pos))[0] : null));
		if (egoHaende) egoHaende.sichtbar = false; // egoKamera schaltet sie zu Fuß wieder an
		fuehreKamera(dt, jetzt);
		talwiese?.bauset?.nachKamera(); // Bauset: Hände auf dem Schoß (am Steuer legt die Ego-Sicht sie sonst ans Lenkrad)
		waffen?.fern?.nachKamera(camera); // Fernglas: Handzittern
	}
	zeigeAn(jetzt);
	tageszeit?.update(jetzt, zustand === 'spiel' ? ich.pos : null);
	himmel?.update(jetzt, zustand === 'spiel' ? ich.pos : null); // Himmel / Vögel
	if (wetter) { try { wetter.setzeWagen(ich.zug && welt.bahnnetz ? welt.bahnnetz.findeKasten(ich.zug.id) : null); wetter.update(jetzt, zustand === 'spiel'); } catch (e) { console.warn('Wetter:', e); wetter = null; } } // Wetter (nach Tageszeit und Himmel, vor Talwiese-Licht)
	talwiese?.nachLicht(); // Talwiese: Feuer, Halle, Licht unter Tage
	welt.zaeune?.pflege(camera.position.x, camera.position.z); // Zäune
	{ // Flugzeug: schnelleres Vorausladen in Flugrichtung und von oben nur grobe Bodenstufen (welt_amt.js)
		const fa = zustand === 'spiel' && ich.imAuto >= 0 ? fz(ich.imAuto) : null;
		const fl = !!(fa?.istFlugzeug && (!fa.amBoden || fa.v > 10));
		welt.flugModus = fl; welt.flugHoehe = fl ? Math.max(0, fa.pos.y - (grund.boden(fa.pos.x, fa.pos.z, fa.pos.y, 3000)?.y ?? fa.pos.y)) : 0;
	}
	setzeLoch(autos, camera.position); // Pflanzen wachsen nicht durch Fahrzeuge (fahrzeugloch.js)
	welt.update();
	high.update(dt); // High-Sicht: Nachbild-Werte bzw. CSS-Filter (high.js)
	optik.update();
	const zeichnen = vorwaermer.bild(jetzt, dt, scene, camera, { spiel: zustand === 'spiel', geladen: zustand !== 'menue', ruhig: !welt.laedt?.() && !(aral?.halle.gebaut === false && aral.halle.inBox(ich.pos.x, ich.pos.z, 60)) && !(aral?.halle.gebaut && aral.wartend.length),
		fertig: () => { el('lade').hidden = true; el('hud').hidden = false; spielSeit = performance.now(); schwach = 0; } });
	if (!zeichnen) return;
	optik.render(scene, camera);
	egoHaende?.zeichne(renderer, camera); // Hände über das fertige Bild
	rechenMs += (performance.now() - t0 - rechenMs) * 0.05; // gleitender Mittelwert der Rechenzeit je Bild
}
requestAnimationFrame(bild);

// Zum Prüfen in der Browser-Konsole: window.spiel
window.spiel = { get flugplatz() { return flugplatz; }, get brocken() { return brocken; }, get zuckerfabrik() { return zuckerfabrik; }, get brockenbahn() { return brockenbahn; }, get talsperre() { return talsperre; }, get gewHarz() { return gewHarz; }, get orte() { return orte; }, get ilse() { return ilseReifen; }, high, freisetzen, karte, schnell, pad, touch, renderer, Moto, ramm, tuning, oeffneTuning, aufTuning, get garage() { return garage; }, get stolper() { return stolper; }, ich, autos, fz, SPAWN, auswahl, holeFahrzeug, andere, netz, kam, tasten, touch, pad, steuer, get spuren() { return spuren; }, camera, scene, platzWechsel, setzeFahrzeugLicht, get platz() { return platz; }, get stufe() { return STUFEN[stufe].name; }, get welt() { return welt; }, get tageszeit() { return tageszeit; }, get zustand() { return zustand; }, get sitzplaetze() { return sitzplaetze; }, SITZ,get fps() { return fps; }, get talwiese() { return talwiese; }, vorwaermer, get fallstein() { return fallstein; }, get fallschirm() { return fallschirm; }, get snowboard() { return snowboard; }, get hoefe() { return hoefe; }, get wild() { return wild; }, get waffen() { return waffen; }, get rechenMs() { return rechenMs; }, get wetter() { return wetter; }, get egoHaende() { return egoHaende; }, get maulwurfSpiel() { return maulwurf; }, get aral() { return aral; }, get wrTreff() { return wrTreff; }, get einstellungen() { return einst; },einAus, geheNach, grund };

Object.defineProperty(window.spiel, "rennen", { get: () => rennen });
Object.defineProperty(window.spiel, "optik", { get: () => optik });
Object.defineProperty(window.spiel, "leben", { get: () => leben }); // Leben in den Orten: zum Prüfen in der Konsole // Optik: zum Prüfen in der Konsole // Rennen: zum Prüfen in der Konsole
