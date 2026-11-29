// Hauptprogramm: verbindet Menü, Welt, Figur, Autos und Mehrspieler und läuft Bild für Bild.
import * as THREE from 'three';
import { baueFigur, baueSchild, baueSchatten, pruefeLook } from './figur.js';
import { Auto, FUHRPARK } from './autos.js';
import { Netz, neuerCode, MAX_SPIELER } from './netz.js';
import { starteMenue } from './menue.js';
import { starteTouch } from './touch.js';

const el = id => document.getElementById(id);
const V3 = THREE.Vector3;

// ---------- Grundgerüst: Bild, Szene, Kamera, Licht ----------
const canvas = el('spiel');
let welt = null;
const PARAM = new URLSearchParams(location.search);
const HANDY = matchMedia('(pointer: coarse)').matches || PARAM.has('touch');
// Kantenglättung kostet am Handy viel Leistung und fällt bei den dichten Handy-Bildschirmen kaum auf.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !HANDY, powerPreference: 'high-performance' });

// ---------- Bildqualität: vier Stufen, das Spiel regelt selbst herunter, wenn es ruckelt ----------
// scharf = Bildpunkte je Bildschirmpunkt · schatten = Auflösung der Schattenkarte (0 = aus)
// feld = Umkreis in Metern, in dem Schatten fallen · weit = Sichtweite in Metern (so weit wird die Welt geladen)
const STUFEN = [
	{ name: 'minimal', scharf: 0.85, schatten: 0, feld: 0, weit: 320 },
	{ name: 'niedrig', scharf: 1.1, schatten: 1024, feld: 70, weit: 450 },
	{ name: 'mittel', scharf: 1.5, schatten: 2048, feld: 110, weit: 650 },
	{ name: 'hoch', scharf: 2, schatten: 4096, feld: 150, weit: 1000 },
];
const wunschStufe = STUFEN.findIndex(s => s.name === PARAM.get('q')); // ?q=niedrig legt die Stufe fest
let stufe = wunschStufe >= 0 ? wunschStufe : (HANDY ? 2 : 3);
function setzeStufe() {
	const q = STUFEN[stufe];
	renderer.setPixelRatio(Math.min(devicePixelRatio, q.scharf));
	passeAn();
	welt?.qualitaet?.(q);
}
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9c9ea);
scene.fog = new THREE.Fog(0xa9c9ea, 3000, 16000);
const camera = new THREE.PerspectiveCamera(60, 1, 0.4, 30000);
const himmelLicht = new THREE.HemisphereLight(0xffffff, 0x77808c, 1.9); scene.add(himmelLicht);
const sonne = new THREE.DirectionalLight(0xfff4e0, 1.9); sonne.position.set(0.5, 1, 0.35); scene.add(sonne);
function passeAn() {
	renderer.setSize(innerWidth, innerHeight, false);
	camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', passeAn); setzeStufe();

// ---------- Spielzustand ----------
let zustand = 'menue';              // menue → laden-gastgeber / laden-mitspieler → spiel
const autos = [];
const netz = new Netz();
const ich = { id: 'gastgeber', name: 'Spieler', look: null, figur: null, pos: new V3(), blick: 0, tempo: 0, vy: 0, imAuto: -1, start: new V3() };
const andere = new Map();           // Kennung → Mitspieler
let starts = [];                    // freie Startplätze (nur beim Gastgeber)
let wartende = [];                  // Beitritte, die ankamen, bevor die Welt stand
let einstiegWunsch = -1, einstiegZeit = 0;
let dauerTipp = '';
const kam = { gier: 0, neig: 0.3, abstand: 4.2, versatz: 0, mausZeit: 0, zoom: 1 };
const tasten = new Set();

// ---------- Eingabe ----------
addEventListener('keydown', e => {
	if (e.target instanceof HTMLInputElement) return;
	if (!tasten.has(e.code) && e.code === 'KeyE') einAus();
	if (e.code === 'KeyR' && zustand === 'spiel' && ich.imAuto < 0) setzeAuf(ich.start);
	tasten.add(e.code);
	if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => tasten.delete(e.code));
addEventListener('blur', () => tasten.clear());
// Handy: Steuerknüppel und Knöpfe (touch.js). Maus und Finger laufen über dieselben Zeiger-Ereignisse:
// ein Zeiger = umsehen, zwei Finger = Zoom, ein Finger links unten = Steuerknüppel.
const touch = starteTouch({ einAus: () => einAus(), zumStart: () => { if (zustand === 'spiel' && ich.imAuto < 0) setzeAuf(ich.start); } });
const blicke = new Map();           // Zeiger-Nummer → letzte Stelle
let kneif = 0;                      // letzter Abstand der zwei Zoom-Finger
canvas.addEventListener('pointerdown', e => {
	try { canvas.setPointerCapture(e.pointerId); } catch { /* geht auch ohne */ }
	if (e.pointerType === 'touch') { touch.aktiviere(); if (touch.nimm(e)) return; }
	blicke.set(e.pointerId, { x: e.clientX, y: e.clientY }); kneif = 0;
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
		if (kneif > 0 && abstand > 0) kam.zoom = THREE.MathUtils.clamp(kam.zoom * kneif / abstand, 0.6, 14);
		kneif = abstand;
	}
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
// Mausrad: Kamera näher oder weiter weg. Weiter weg = die Häuser sind besser zu erkennen.
canvas.addEventListener('wheel', e => {
	e.preventDefault();
	kam.zoom = THREE.MathUtils.clamp(kam.zoom * (e.deltaY > 0 ? 1.15 : 1 / 1.15), 0.6, 14);
}, { passive: false });
function dreheKamera(dx, dy) {
	if (ich.imAuto >= 0) kam.versatz -= dx * 0.005; else kam.gier -= dx * 0.005;
	kam.neig = THREE.MathUtils.clamp(kam.neig + dy * 0.004, -0.12, 1.35);
	kam.mausZeit = performance.now();
}
const taste = (...codes) => codes.some(c => tasten.has(c)) ? 1 : 0;
// Tastatur und Steuerknüppel zusammengefasst: vor/quer von -1 bis 1 (quer: links positiv).
const begrenze = v => Math.max(-1, Math.min(1, v));
const steuer = () => ({
	vor: begrenze(taste('KeyW') - taste('KeyS') - touch.y),
	quer: begrenze(taste('KeyA') - taste('KeyD') - touch.x),
	rennen: !!taste('ShiftLeft', 'ShiftRight') || touch.rennen,
	bremse: !!taste('Space') || touch.bremse,
});

// ---------- Menü ----------
async function ladeSchluessel() {
	const r = await fetch('google-key.txt', { cache: 'no-store' }).catch(() => null);
	const text = r && r.ok ? (await r.text()).trim() : '';
	if (!text) throw new Error('Die Datei google-key.txt fehlt oder ist leer (Google-Schlüssel).');
	return text;
}

starteMenue({
	// „Spiel eröffnen“: dieser Spieler ist Gastgeber.
	async beiEroeffnen(profil) {
		ich.name = profil.name; ich.look = profil.look; ich.id = 'gastgeber';
		const code = neuerCode();
		try { await netz.eroeffne(code); zeigeRaum(code); }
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
			if (m?.t === 'willkommen') fertig(m);
			else if (m?.t === 'voll') abbruch(new Error('Das Spiel ist voll (6 Spieler).'));
			else vomGastgeber(m);
		};
		netz.beiTrennung = () => { dauerTipp = 'Verbindung zum Gastgeber verloren. Du spielst allein weiter.'; for (const id of [...andere.keys()]) entferneAnderen(id); };
		await netz.tritt(code);
		netz.sende({ t: 'hallo', n: ich.name, k: ich.look });
		const m = await Promise.race([begruessung, new Promise((_, nein) => setTimeout(() => nein(new Error('Der Gastgeber antwortet nicht. Lädt seine Welt noch?')), 30000))]);
		ich.id = netz.meineId;
		ich.start.set(zahl(m.start?.[0]), zahl(m.start?.[1]), zahl(m.start?.[2]));
		zeigeRaum(code);
		await starteWelt();
		camera.position.set(ich.start.x, ich.start.y + 60, ich.start.z - 40); camera.lookAt(ich.start);
		zustand = 'laden-mitspieler';
	},
});

// Welche Welt? Standard ist die scharfe Welt aus Amtsdaten. Mit ?welt=google lädt zum Vergleich der Google-Scan.
const GOOGLE = PARAM.get('welt') === 'google';
if (GOOGLE) el('quellen').querySelector('b').hidden = false;

// Figuren und Autos werfen echte Schatten, wenn die Welt das kann; sonst bleibt der Schatten-Fleck.
function mitSchatten(objekt) {
	if (!welt?.echteSchatten) return;
	objekt.traverse(o => { if (!o.isMesh) return; if (o.userData.fleck) o.visible = false; else o.castShadow = true; });
}

async function starteWelt() {
	if (GOOGLE) {
		const { Welt } = await import('./welt_google.js');
		welt = new Welt(scene, camera, renderer, await ladeSchluessel());
	} else {
		const { Welt } = await import('./welt_amt.js');
		welt = new Welt(scene, camera, renderer, { sonne, himmelLicht });
		el('lade').hidden = false;
		welt.qualitaet(STUFEN[stufe]);
		await welt.lade();
	}
	for (let i = 0; i < FUHRPARK.length; i++) autos.push(new Auto(i, scene));
	ich.figur = baueFigur(ich.look);
	ich.figur.gruppe.add(baueSchatten(0.95, 0.95));
	ich.figur.gruppe.visible = false;
	scene.add(ich.figur.gruppe);
	mitSchatten(ich.figur.gruppe); for (const a of autos) mitSchatten(a.gruppe);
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
		const w = i * 2.4, r = 8 + i * 3, x = Math.sin(w) * r, z = Math.cos(w) * r, g = welt.boden(x, z, 0, 3000);
		if (g) plaetze.push({ x, y: g.y, z });
	}
	for (let i = 0; i < autos.length; i++) {
		const p = plaetze[i % plaetze.length];
		autos[i].stelle(p.x, p.y, p.z, p.richtung ?? freieRichtung(p));
	}
	starts = plaetze.slice(autos.length);
	if (!starts.length) starts = [{ x: plaetze[0].x + 3, y: plaetze[0].y, z: plaetze[0].z }];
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
	zustand = 'spiel'; spielSeit = performance.now();
	el('lade').hidden = true; el('hud').hidden = false;
	navigator.wakeLock?.request('screen').catch(() => {}); // Bildschirm bleibt an, auch wenn man nur lenkt
}

function setzeAuf(p) {
	const g = welt.boden(p.x, p.z, 0, 3000);
	ich.pos.set(p.x, g ? g.y : p.y, p.z); ich.vy = 0;
}

// ---------- Laufen ----------
function laufe(dt) {
	const { vor, quer, rennen } = steuer();
	const staerke = Math.min(1, Math.hypot(vor, quer)); // Knüppel halb gedrückt = langsamer gehen
	let tempo = 0;
	if (staerke > 0) {
		const s = Math.sin(kam.gier), c = Math.cos(kam.gier);
		let dx = s * vor + c * quer, dz = c * vor - s * quer;
		const l = Math.hypot(dx, dz); dx /= l; dz /= l;
		tempo = (rennen ? 6.5 : 3.2) * staerke;
		ich.blick = zumWinkel(ich.blick, Math.atan2(dx, dz), Math.min(1, dt * 12));
		const w = tempo * dt;
		if (!(geheNach(dx, dz, w) || geheNach(Math.sign(dx), 0, Math.abs(dx) * w) || geheNach(0, Math.sign(dz), Math.abs(dz) * w))) tempo = 0;
	}
	// Höhe: dem Boden folgen oder fallen
	const g = welt.boden(ich.pos.x, ich.pos.z, ich.pos.y, 60);
	if (g) {
		if (ich.pos.y > g.y + 0.3) { ich.vy -= 22 * dt; ich.pos.y = Math.max(g.y, ich.pos.y + ich.vy * dt); }
		else { ich.vy = 0; ich.pos.y += (g.y - ich.pos.y) * Math.min(1, dt * 14); }
	}
	ich.tempo = tempo;
	ich.figur.gruppe.position.copy(ich.pos);
	ich.figur.gruppe.rotation.y = ich.blick;
	ich.figur.bewege(dt, tempo);
}

// Ein Schritt in Richtung (dx, dz). Blockiert, wenn der Boden einen halben Meter voraus zu steil ansteigt.
function geheNach(dx, dz, weg) {
	if (!dx && !dz || weg <= 0) return false;
	const fuehler = welt.boden(ich.pos.x + dx * 0.5, ich.pos.z + dz * 0.5, ich.pos.y, 60);
	if (!fuehler || fuehler.y - ich.pos.y > 0.5) return false;
	if (welt.blockiert?.(ich.pos.x + dx * weg, ich.pos.z + dz * weg, 0.35)) return false; // Hauswand, Baum
	ich.pos.x += dx * weg; ich.pos.z += dz * weg;
	return true;
}

// ---------- Ein- und Aussteigen ----------
function naechstesAuto() {
	let bestes = null, nah = 4.2;
	for (const a of autos) {
		if (!a.gruppe.visible || a.fahrer) continue;
		const d = Math.hypot(a.pos.x - ich.pos.x, a.pos.z - ich.pos.z);
		if (d < nah && Math.abs(a.pos.y - ich.pos.y) < 3) { nah = d; bestes = a; }
	}
	return bestes;
}

function einAus() {
	if (zustand !== 'spiel') return;
	if (ich.imAuto < 0) {
		const a = naechstesAuto(); if (!a) return;
		if (netz.istGastgeber || !netz.aktiv) { a.fahrer = ich.id; steigeEin(a.index); }
		else { netz.sende({ t: 'ein', i: a.index }); einstiegWunsch = a.index; einstiegZeit = performance.now(); }
	} else {
		const a = autos[ich.imAuto];
		if (Math.abs(a.tempo) > 3) { dauerTipp = 'Erst anhalten, dann aussteigen.'; setTimeout(() => { dauerTipp = ''; }, 1800); return; }
		steigeAus();
	}
}

function steigeEin(i) {
	const a = autos[i];
	a.uebernimmAusModell(); a.zielPos = null; a.tempo = 0;
	ich.imAuto = i; einstiegWunsch = -1;
	ich.figur.gruppe.visible = false;
	kam.versatz = 0; kam.neig = Math.max(kam.neig, 0.36); el('tacho').hidden = false;
}

function steigeAus(erzwungen = false) {
	const a = autos[ich.imAuto]; if (!a) return;
	const s = Math.sin(a.richtung), c = Math.cos(a.richtung);
	// links neben dem Auto aussteigen, sonst rechts
	let ziel = null;
	for (const seite of [1, -1]) {
		const x = a.pos.x + c * 1.7 * seite, z = a.pos.z - s * 1.7 * seite;
		const g = welt.boden(x, z, a.pos.y, 60);
		if (g && Math.abs(g.y - a.pos.y) < 0.8 && !welt.blockiert?.(x, z, 0.4)) { ziel = { x, y: g.y, z }; break; }
	}
	if (!ziel) ziel = { x: a.pos.x, y: a.pos.y + 1.6, z: a.pos.z }; // notfalls aufs Dach
	ich.pos.set(ziel.x, ziel.y, ziel.z); ich.vy = 0; ich.blick = kam.gier = a.richtung;
	ich.imAuto = -1; a.tempo = 0;
	if (!erzwungen) {
		if (netz.istGastgeber || !netz.aktiv) a.fahrer = null;
		else netz.sende({ t: 'aus', i: a.index, au: a.lage() });
	}
	ich.figur.gruppe.visible = true; el('tacho').hidden = true;
}

// ---------- Kamera: folgt von hinten, weicht Häusern und Gelände aus ----------
const kZiel = new V3(), kRicht = new V3();
function fuehreKamera(dt, jetzt) {
	let soll;
	if (ich.imAuto >= 0) {
		const a = autos[ich.imAuto];
		if (jetzt - kam.mausZeit > 1500 && Math.abs(a.tempo) > 1.5) kam.versatz *= 1 - Math.min(1, dt * 2.5);
		kam.gier = zumWinkel(kam.gier, a.richtung + kam.versatz, Math.min(1, dt * 6));
		kZiel.set(a.pos.x, a.pos.y + 1.3, a.pos.z); soll = 9 * kam.zoom;
	} else {
		kZiel.set(ich.pos.x, ich.pos.y + ich.figur.groesse * 0.86, ich.pos.z); soll = 4.2 * kam.zoom;
	}
	kam.gier += (taste('ArrowLeft') - taste('ArrowRight')) * dt * 1.8;
	kam.neig = THREE.MathUtils.clamp(kam.neig + (taste('ArrowUp') - taste('ArrowDown')) * dt, -0.12, 1.35);
	const cn = Math.cos(kam.neig);
	kRicht.set(-Math.sin(kam.gier) * cn, Math.sin(kam.neig), -Math.cos(kam.gier) * cn);
	// Sicht frei? Entlang der Linie zur Kamera prüfen, ob Gelände im Weg ist.
	let frei = soll;
	for (const t of [0.25, 0.5, 0.75, 1]) {
		const px = kZiel.x + kRicht.x * soll * t, py = kZiel.y + kRicht.y * soll * t, pz = kZiel.z + kRicht.z * soll * t;
		const g = welt.boden(px, pz, kZiel.y, 80);
		if ((g && g.y > py - 0.35) || welt.sichtBlockiert?.(px, py, pz)) { frei = Math.max(0.6, soll * (t - 0.25)); break; }
	}
	kam.abstand += (frei - kam.abstand) * Math.min(1, dt * (frei < kam.abstand ? 18 : 3));
	camera.position.copy(kZiel).addScaledVector(kRicht, kam.abstand);
	camera.lookAt(kZiel);
}

// ---------- Mitspieler ----------
function holeAnderen(id, name, look) {
	let s = andere.get(id);
	const n = String(name || 'Spieler').slice(0, 16), k = pruefeLook(look), kText = JSON.stringify(k);
	if (s && s.name === n && s.kText === kText) return s;
	if (s) { scene.remove(s.figur.gruppe, s.schild); }
	const figur = baueFigur(k); figur.gruppe.add(baueSchatten(0.95, 0.95)); figur.gruppe.visible = false; mitSchatten(figur.gruppe);
	const schild = baueSchild(n); schild.visible = false;
	scene.add(figur.gruppe, schild);
	s = { id, name: n, kText, figur, schild, pos: s?.pos || new V3(), ziel: s?.ziel || new V3(), blick: s?.blick || 0, zielBlick: s?.zielBlick || 0, tempo: 0, imAuto: -1, da: s?.da || false, zuletzt: performance.now() };
	andere.set(id, s);
	return s;
}

function entferneAnderen(id) {
	const s = andere.get(id); if (!s) return;
	scene.remove(s.figur.gruppe, s.schild); andere.delete(id);
	if (netz.istGastgeber) for (const a of autos) if (a.fahrer === id) { a.fahrer = null; a.tempo = 0; }
}

function setzeStand(s, m) {
	if (!Array.isArray(m.p)) return;
	s.ziel.set(zahl(m.p[0]), zahl(m.p[1]), zahl(m.p[2]));
	s.zielBlick = zahl(m.r); s.tempo = THREE.MathUtils.clamp(zahl(m.a), 0, 10);
	s.imAuto = Number.isInteger(m.v) && m.v >= 0 && m.v < autos.length ? m.v : -1;
	if (!s.da) { s.pos.copy(s.ziel); s.blick = s.zielBlick; s.da = true; }
}

function bewegeAndere(dt) {
	for (const s of andere.values()) {
		if (!s.da) continue;
		s.pos.lerp(s.ziel, Math.min(1, dt * 10));
		s.blick = zumWinkel(s.blick, s.zielBlick, Math.min(1, dt * 10));
		const zuFuss = s.imAuto < 0;
		s.figur.gruppe.visible = zuFuss;
		s.figur.gruppe.position.copy(s.pos); s.figur.gruppe.rotation.y = s.blick;
		if (zuFuss) s.figur.bewege(dt, s.tempo);
		s.schild.visible = true;
		if (zuFuss) s.schild.position.set(s.pos.x, s.pos.y + s.figur.groesse + 0.32, s.pos.z);
		else { const p = autos[s.imAuto].gruppe.position; s.schild.position.set(p.x, p.y + 2.0, p.z); }
	}
}

// Gastgeber: Nachricht von einem Mitspieler
function vomMitspieler(id, m) {
	if (!m || typeof m !== 'object') return;
	if (m.t === 'hallo') { if (zustand === 'spiel') begruesse(id, m); else wartende.push({ id, m }); return; }
	const s = andere.get(id); if (!s) return;
	s.zuletzt = performance.now();
	if (m.t === 's') {
		setzeStand(s, m);
		if (s.imAuto >= 0 && m.au && autos[s.imAuto].fahrer === id && lageOk(m.au)) autos[s.imAuto].setzeLage(m.au);
	} else if (m.t === 'ein') {
		const a = autos[m.i];
		if (a && !a.fahrer && !autos.some(x => x.fahrer === id)) a.fahrer = id;
	} else if (m.t === 'aus') {
		const a = autos[m.i];
		if (a && a.fahrer === id) { a.fahrer = null; if (lageOk(m.au)) a.setzeLage(m.au, true); a.tempo = 0; }
	}
}

function begruesse(id, m) {
	if (andere.size >= MAX_SPIELER - 1) { netz.sendeAn(id, { t: 'voll' }); netz.trenne(id); return; }
	holeAnderen(id, m.n, m.k);
	const p = starts[andere.size % starts.length];
	const w = andere.size * 1.3; // kleiner Versatz, damit niemand ineinander steht
	netz.sendeAn(id, { t: 'willkommen', id, start: [p.x + Math.sin(w) * 1.2, p.y, p.z + Math.cos(w) * 1.2] });
}

// Mitspieler: Weltstand vom Gastgeber
let letztesW = 0, getrennt = false;
function vomGastgeber(m) {
	if (!m || m.t !== 'w' || !autos.length) return;
	letztesW = performance.now();
	const gesehen = new Set();
	for (const e of Array.isArray(m.sp) ? m.sp.slice(0, MAX_SPIELER) : []) {
		if (!e || e.id === ich.id) continue;
		gesehen.add(e.id);
		setzeStand(holeAnderen(e.id, e.n, e.k), e);
	}
	for (const id of [...andere.keys()]) if (!gesehen.has(id)) entferneAnderen(id);
	(Array.isArray(m.au) ? m.au : []).slice(0, autos.length).forEach((l, i) => {
		const a = autos[i]; if (!lageOk(l)) return;
		a.fahrer = l.f || null;
		if (a.fahrer === ich.id) {
			if (ich.imAuto !== i && einstiegWunsch === i) steigeEin(i);
		} else {
			if (ich.imAuto === i && performance.now() - einstiegZeit > 1500) steigeAus(true); // Gastgeber sagt: nicht deins
			if (ich.imAuto !== i) a.setzeLage(l);
		}
	});
}

const zahl = v => Number.isFinite(+v) ? +v : 0;
const lageOk = l => l && Array.isArray(l.p) && Array.isArray(l.q) && l.p.length === 3 && l.q.length === 4 && [...l.p, ...l.q].every(Number.isFinite);
const r2 = v => Math.round(v * 100) / 100;

let letzterFunk = 0;
function funke(jetzt) {
	if (!netz.aktiv || jetzt - letzterFunk < 60) return;
	letzterFunk = jetzt;
	const meinStand = { p: [r2(ich.pos.x), r2(ich.pos.y), r2(ich.pos.z)], r: r2(ich.blick), a: r2(ich.tempo), v: ich.imAuto };
	if (netz.istGastgeber) {
		if (!netz.leitungen.size) return;
		const sp = [{ id: ich.id, n: ich.name, k: ich.look, ...meinStand }];
		for (const s of andere.values()) if (s.da) sp.push({ id: s.id, n: s.name, k: JSON.parse(s.kText), p: [r2(s.ziel.x), r2(s.ziel.y), r2(s.ziel.z)], r: r2(s.zielBlick), a: s.tempo, v: s.imAuto });
		netz.rundruf({ t: 'w', sp, au: autos.map(a => ({ ...(a.fahrer && a.fahrer !== ich.id ? a.lageZiel() : a.lage()), f: a.fahrer })) });
	} else {
		const m = { t: 's', ...meinStand };
		if (ich.imAuto >= 0) m.au = autos[ich.imAuto].lage();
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
		for (const s of [...andere.values()]) if (jetzt - s.zuletzt > (s.da ? 6000 : 60000)) { netz.leitungen.delete(s.id); entferneAnderen(s.id); }
	} else if (netz.aktiv && letztesW && !getrennt && jetzt - letztesW > 8000) { getrennt = true; netz.beiTrennung(); }
};

// ---------- Anzeige ----------
let letzteAnzeige = 0;
function zeigeAn(jetzt) {
	if (jetzt - letzteAnzeige < 250) return;
	letzteAnzeige = jetzt;
	el('quellenText').textContent = welt.quellen();
	if (zustand !== 'spiel') return;
	const liste = el('spieler'); liste.replaceChildren();
	const zeile = (text, klasse) => { const d = document.createElement('div'); d.textContent = text; if (klasse) d.className = klasse; liste.appendChild(d); };
	zeile(ich.name + ' (du)', 'ich');
	for (const s of andere.values()) zeile(s.name);
	let tipp = dauerTipp, nah = null;
	if (ich.imAuto >= 0) {
		el('kmh').textContent = Math.round(Math.abs(autos[ich.imAuto].tempo) * 3.6);
	} else {
		nah = naechstesAuto();
		if (nah && !tipp) tipp = touch.aktiv ? nah.spec.name : 'E: einsteigen (' + nah.spec.name + ')';
	}
	touch.zeige(ich.imAuto >= 0, !!nah);
	if (MESSEN) el('mess').textContent = fps + ' Bilder/s · ' + rechenMs.toFixed(1) + ' ms · Stufe ' + STUFEN[stufe].name;
	if (!tipp && Math.hypot(ich.pos.x, ich.pos.z) > welt.radius - 40) tipp = 'Rand der Spielwelt.';
	el('tipp').textContent = tipp;
}

// Spielfeldgrenze: 10 km um die Mitte
function halteImFeld() {
	const d = Math.hypot(ich.pos.x, ich.pos.z);
	if (d <= welt.radius) return;
	const f = welt.radius / d;
	if (ich.imAuto >= 0) { const a = autos[ich.imAuto]; a.pos.x *= f; a.pos.z *= f; a.tempo = 0; a.uebernimm(); ich.pos.copy(a.pos); }
	else { ich.pos.x *= f; ich.pos.z *= f; }
}

function zumWinkel(von, nach, anteil) {
	let d = (nach - von) % (Math.PI * 2);
	if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
	return von + d * anteil;
}

// ---------- Leistung: ruckelt es drei Sekunden lang, geht die Bildqualität eine Stufe herunter ----------
const MESSEN = PARAM.has('fps'); el('mess').hidden = !MESSEN; // ?fps=1 zeigt Bildrate und Stufe an
let spielSeit = 0, schwach = 0, regelt = wunschStufe < 0, vorher = null; // vorher: Bildrate und Stufe vor dem letzten Herunterregeln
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
	if (!welt) return;
	const t0 = performance.now();
	if (zustand === 'laden-gastgeber') { if (welt.bereit(0, 0, jetzt)) richteWeltEin(); }
	else if (zustand === 'laden-mitspieler') { if (welt.bereit(ich.start.x, ich.start.z, jetzt)) setzeMichAb(); }
	if (zustand === 'spiel') {
		if (ich.imAuto >= 0) {
			const a = autos[ich.imAuto];
			const s = steuer();
			a.fahre(dt, { gas: Math.abs(s.vor) > 0.25 ? Math.sign(s.vor) : 0, lenk: s.quer, bremse: s.bremse }, welt);
			ich.pos.copy(a.pos); ich.tempo = 0;
		} else laufe(dt);
		halteImFeld();
		if (einstiegWunsch >= 0 && jetzt - einstiegZeit > 1500) einstiegWunsch = -1;
		for (const a of autos) if (a.index !== ich.imAuto) a.folge(dt);
		bewegeAndere(dt);
		fuehreKamera(dt, jetzt);
	}
	zeigeAn(jetzt);
	welt.update();
	renderer.render(scene, camera);
	rechenMs += (performance.now() - t0 - rechenMs) * 0.05; // gleitender Mittelwert der Rechenzeit je Bild
}
requestAnimationFrame(bild);

// Zum Prüfen in der Browser-Konsole: window.spiel
window.spiel = { ich, autos, andere, netz, kam, tasten, touch, camera, scene, get stufe() { return STUFEN[stufe].name; }, get welt() { return welt; }, get zustand() { return zustand; }, get fps() { return fps; }, get rechenMs() { return rechenMs; }, einAus };
