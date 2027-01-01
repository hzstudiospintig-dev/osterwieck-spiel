// Der Kater vom Hof Ost (Wunsch 14.12.2026, „ganz wichtig“): braun-schwarz getigert, weißer Latz, weiße Pfoten, weißer Nasenstreif,
// rosa Nase, grün-gelbe Augen, große Ohren, geringelter Schwanz mit dunkler Spitze. Er ist IMMER auf dem Hof: sitzt oder liegt irgendwo,
// streift durch Hof und Garten – und kommt spätestens 30 s, nachdem jemand den Hof betritt, langsam an, miaut und ist zutraulich.
// Er verlässt Hof und Garten nie: Er läuft nur auf festen Wegen (Wegenetz) und in festen Flächen (ZONEN); jeder Schritt wird geprüft.
// Minispiel (E / Y / Handy-Knopf am Kater): füttern, streicheln, kämmen, spielen (Federangel) – mit Miauen, Schnurren und Fressgeräuschen
// (alles per Web Audio erzeugt, nichts geladen). Vier Balken (satt, verschmust, Fell, Spiellaune); sind alle voll, ist er rundum glücklich.
// Mehrspieler: Der Gastgeber steuert den Kater und schickt seinen Stand im Feld „kt“ mit (Talwiese-Feld „tw“); alle sehen denselben Kater.
// Mitspieler melden ihre Handgriffe im Feld „ka“; der Gastgeber wertet sie aus.
import * as THREE from 'three';
import { TON, ausgang } from '../ton.js';
import { stoss, bumms, pegel, filter, rauschQuelle } from '../ton_basis.js';
import { nachAbstand } from '../talwiese/ton.js';
import { imVieleck } from './hof.js';
import { niveau } from './badersleben.js';

// Scheune (Ostflügel) wie in badersleben.js: u längs ab Südende, w ab Hofwand nach Osten
const E = [0.339, -0.941], M = [0.941, 0.339], Q1 = [21.34, -46.88], OB = 9.1, DU0 = 17.0, DU1 = 20.6;
const ost = (u, w) => [Q1[0] + E[0] * u + M[0] * w, Q1[1] + E[1] * u + M[1] * w];
// Flächen, in denen sich der Kater frei bewegen darf (eigene Meter des Hofs). Alles andere ist für ihn tabu.
export const ZONEN = {
	hof: [[10.6, -68.4], [13.8, -70.2], [26.0, -65.6], [22.4, -53.2], [16.9, -52.6], [16.9, -57.5], [11.9, -57.5], [11.9, -59.2], [10.4, -59.2]],
	tor: [[3.0, -62.0], [10.5, -62.0], [10.5, -59.4], [3.0, -59.4]],
	wftreppe: [[9.2, -59.8], [10.35, -59.8], [10.35, -56.25], [9.2, -56.25]],
	remise: [[16.4, -52.7], [21.2, -52.7], [21.2, -45.6], [16.4, -45.6]],
	durchgang: [ost(DU0 + 0.4, -2.4), ost(DU1 - 0.4, -2.4), ost(DU1 - 0.4, OB + 2.9), ost(DU0 + 0.4, OB + 2.9)],
	stufen: [ost(DU0 + 0.2, OB + 2.8), ost(DU1 - 0.2, OB + 2.8), ost(DU1 - 0.2, OB + 5.3), ost(DU0 + 0.2, OB + 5.3)],
	rasenS: [ost(1.0, OB + 0.7), ost(DU0 - 1.3, OB + 0.7), ost(DU0 - 1.3, OB + 4.6), [43.3, -56.6], [43.2, -45.2], [31.0, -44.6]],
	rasenN: [ost(DU1 + 1.3, OB + 0.7), ost(26.6, OB + 0.7), [41.6, -71.6], [47.9, -65.9], [44.2, -58.9], ost(DU1 + 1.3, OB + 4.6)],
	rasenM: [ost(DU0 - 1.35, OB + 4.5), ost(DU1 + 1.35, OB + 4.5), [44.6, -59.7], [43.35, -56.55]],
	bank: [[12.2, -58.3], [13.6, -58.3], [13.6, -56.3], [12.2, -56.3]],                                              // Sprung auf die Gartenbank
	kappe: [ost(DU0 - 0.95, OB + 0.3), ost(DU0 + 0.9, OB + 0.3), ost(DU0 + 0.9, OB + 4.1), ost(DU0 - 0.95, OB + 4.1)],   // Sprung auf die Mauerabdeckung am Vorplatz
	treppe: [[43.2, -58.2], [47.5, -58.2], [47.5, -57.2], [43.2, -57.2]],
	garten: [[46.9, -58.6], [52.0, -58.6], [53.0, -63.4], [81.0, -65.4], [91.8, -65.8], [91.8, -47.6], [78.4, -47.8], [58.5, -44.8], [44.9, -44.4], [45.4, -56.8]],
};
const ZLISTE = Object.values(ZONEN);
// feste Hindernisse in den Flächen (Kreise x, z, r): Buchskugeln, Bäume, Tonnen, Formgehölze, Rosen, Feuerstelle, Gartenhaus
const HINDERNIS = [[40.6, -50.5, 1.0], [38.4, -47.2, 0.8], [37.2, -55.5, 0.4], [52.2, -62.5, 0.7], [53.5, -55.2, 0.35], [55.6, -57.6, 0.5], [56.5, -48.2, 1.0], [60.2, -47.4, 0.85], [64.4, -48.0, 1.1], [90.8, -63.2, 0.7], [84.6, -47.2, 1.35], [48.6, -61.6, 3.0], [26.16, -61.73, 0.5], [9.65, -63.2, 0.65]];
for (let k = 0; k < 7; k++) HINDERNIS.push([67.5 + k * 1.5, -48.6 + Math.sin(k) * 0.5, 0.5]);
export const FEST = []; // die drei Hof-Autos sind seit 15.12.2026 fahrbare Autos: der Kater weicht ihnen wie allen Fahrzeugen aus (autoBei)
export const inZone = (x, z) => { for (const p of ZLISTE) if (imVieleck(x, z, p)) return true; return false; };
export const frei = (x, z, r = 0.14) => { for (const h of HINDERNIS) if ((x - h[0]) ** 2 + (z - h[1]) ** 2 < (h[2] + r) ** 2) return false; return true; };
// Wegenetz: Knoten [x, z, Höhe über dem Boden (für Plätze, auf die er springt)] und Kanten
export const KN = {
	hofMitte: [15.4, -61.6], hofNord: [11.8, -67.4], hofTuer: [11.4, -64.2], torHof: [10.9, -60.7], torInnen: [5.2, -60.7], hofTreppe: [11.2, -59.7], treppeFuss: [9.75, -59.55], treppeOben: [9.75, -56.6],
	hofBank: [12.9, -57.95], bank: [12.75, -56.55, 0.47], hofSued: [18.6, -55.0], remise: [16.95, -50.5], hofOst: [24.2, -63.5], durchW: ost(18.8, -0.4), durchM: ost(18.8, 4.5), durchO: ost(18.8, OB + 1.2),
	kappeFuss: ost(DU0 + 0.55, OB + 2.2), kappe: [...ost(DU0 - 0.65, OB + 2.2), 0.98], stufen: ost(18.8, OB + 4.95), rasenS: [38.6, -52.4], rasenSued: [36.5, -46.6], rasenN: [42.8, -66.0], trepU: [43.5, -57.7], trepO: [47.2, -57.7],
	gartenW: [48.9, -55.6], stumpfVor: [54.9, -56.6], stumpf: [55.6, -57.6, 0.3], wegA: [52.2, -51.2], wegB: [70, -51.2], wegD: [79.5, -51.2], wegC: [88, -51.2], beet1: [66, -58.6], beet2: [80, -60.2], gartenS: [79.5, -48.2], feuer: [82.0, -49.7], gartenO: [90.4, -57.2], gartenN: [58.5, -62.0],
};
export const KANTEN = [['hofMitte', 'hofNord'], ['hofMitte', 'hofTuer'], ['hofMitte', 'hofBank'], ['hofMitte', 'hofSued'], ['hofMitte', 'hofOst'], ['hofNord', 'hofTuer'], ['hofSued', 'remise'], ['hofSued', 'hofOst'],
	['hofTuer', 'torHof'], ['torHof', 'torInnen'], ['torHof', 'hofTreppe'], ['hofTreppe', 'treppeFuss'], ['treppeFuss', 'treppeOben'], ['hofBank', 'bank'], ['hofMitte', 'hofTreppe'],
	['hofOst', 'durchW'], ['durchW', 'durchM'], ['durchM', 'durchO'], ['durchO', 'kappeFuss'], ['kappeFuss', 'kappe'], ['durchO', 'stufen'], ['stufen', 'rasenS'], ['stufen', 'rasenN'], ['stufen', 'trepU'], ['rasenS', 'rasenSued'], ['rasenS', 'trepU'], ['rasenN', 'trepU'],
	['trepU', 'trepO'], ['trepO', 'gartenW'], ['gartenW', 'stumpfVor'], ['stumpfVor', 'stumpf'], ['gartenW', 'wegA'], ['wegA', 'wegB'], ['wegB', 'wegD'], ['wegD', 'wegC'], ['wegC', 'gartenO'], ['wegD', 'gartenS'], ['gartenS', 'feuer'], ['feuer', 'wegC'], ['gartenW', 'gartenN'], ['gartenN', 'beet1'],
	['wegB', 'beet1'], ['beet1', 'beet2'], ['beet2', 'gartenO'], ['beet2', 'wegC']];
const NACHBAR = {}; for (const k in KN) NACHBAR[k] = []; for (const [a, b] of KANTEN) { NACHBAR[a].push(b); NACHBAR[b].push(a); }
// Plätze zum Sitzen/Liegen: Knoten, Haltung, Blickrichtung (Bogenmaß, 0 = nach Süden/+z)
export const PLAETZE = [['hofTuer', 'sitz', 1.4], ['hofMitte', 'lieg', 0.6], ['bank', 'lieg', 3.1], ['hofBank', 'sitz', 2.6], ['treppeOben', 'sitz', 3.14], ['kappe', 'lieg', 1.2], ['hofNord', 'putz', 0.3], ['hofOst', 'sitz', -1.6], ['remise', 'lieg', 3.1], ['torInnen', 'sitz', -1.57],
	['rasenS', 'lieg', 0.8], ['stumpf', 'sitz', -1.2], ['wegB', 'sitz', 1.57], ['beet1', 'putz', -1.57], ['feuer', 'lieg', 2.0], ['gartenW', 'sitz', -1.57], ['hofSued', 'sitz', -0.6]];
const HOF_PLAETZE = PLAETZE.filter(p => ['hofTuer', 'hofMitte', 'bank', 'hofBank', 'treppeOben', 'hofNord', 'hofOst', 'hofSued'].includes(p[0]));
const ZUSTAND = ['sitz', 'lieg', 'geh', 'trab', 'friss', 'roll', 'buckel', 'sprung', 'schmus', 'putz'];
const AKTION = [{ k: 'f', name: 'Füttern', balken: 0 }, { k: 's', name: 'Streicheln', balken: 1 }, { k: 'k', name: 'Kämmen', balken: 2 }, { k: 'p', name: 'Spielen', balken: 3 }];
const BALKEN = ['Satt', 'Verschmust', 'Fell', 'Spiellaune'];
const kuerzester = (von, nach) => { // Breitensuche im Wegenetz → Liste der Knoten (ohne Start)
	if (von === nach) return []; const vor = { [von]: null }, q = [von];
	while (q.length) { const a = q.shift(); for (const b of NACHBAR[a]) if (!(b in vor)) { vor[b] = a; if (b === nach) { const w = []; for (let k = b; k !== von; k = vor[k]) w.unshift(k); return w; } q.push(b); } }
	return null;
};
const naechsterKnoten = (x, z, ohneHoch = true) => { let best = null, d = 1e9; for (const k in KN) { if (ohneHoch && KN[k][2]) continue; const e = Math.hypot(KN[k][0] - x, KN[k][1] - z); if (e < d) { d = e; best = k; } } return best; };
const wegLaenge = (x, z, weg) => { let l = 0, px = x, pz = z; for (const k of weg) { l += Math.hypot(KN[k][0] - px, KN[k][1] - pz); px = KN[k][0]; pz = KN[k][1]; } return l; };
const wdiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ---------- Modell ----------
function fellBild() {
	const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
	x.fillStyle = '#8c7a60'; x.fillRect(0, 0, 128, 128);
	for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${90 + Math.random() * 90 | 0},${76 + Math.random() * 70 | 0},${56 + Math.random() * 50 | 0},0.35)`; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 4); }
	// Tigerung: dunkle, leicht wellige Querbänder (liegen als Ringe um Rumpf, Beine und Schwanz)
	x.strokeStyle = '#2a221a'; x.lineCap = 'round';
	for (let j = 0; j < 9; j++) { const y = 6 + j * 14.2; x.lineWidth = 4.5 + (j % 3); x.beginPath(); for (let u = -4; u <= 132; u += 4) { const yy = y + Math.sin(u * 0.11 + j * 1.7) * 2.6 + Math.sin(u * 0.31 + j) * 1.2; if (u === -4) x.moveTo(u, yy); else x.lineTo(u, yy); } x.stroke(); }
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function baueModell() {
	const fell = new THREE.MeshStandardMaterial({ map: fellBild(), roughness: 0.95 }), dunkel = new THREE.MeshStandardMaterial({ color: 0x2a221a, roughness: 0.95 }), weiss = new THREE.MeshStandardMaterial({ color: 0xf3f0e8, roughness: 0.9 });
	const rosa = new THREE.MeshStandardMaterial({ color: 0xe59a98, roughness: 0.7 }), auge = new THREE.MeshStandardMaterial({ color: 0xb9c642, emissive: 0x39440e, roughness: 0.25 }), schwarz = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.4 });
	const kugel = (mat, sx, sy, sz, x, y, z, quer = true) => { const g = new THREE.SphereGeometry(1, 14, 10); if (quer) g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); return m; };
	const wurzel = new THREE.Group(), lage = new THREE.Group(), koerper = new THREE.Group(); wurzel.add(lage); lage.add(koerper);
	koerper.add(kugel(fell, 0.092, 0.098, 0.2, 0, 0.2, 0));                                                  // Rumpf
	koerper.add(kugel(weiss, 0.058, 0.072, 0.062, 0, 0.176, 0.153), kugel(weiss, 0.052, 0.04, 0.14, 0, 0.126, 0.02));   // weißer Latz, heller Bauch
	// Kopf: getigert, weiße Schnauze, weißer Streif über die Nase, rosa Nase, grün-gelbe Augen, große Ohren
	const kopf = new THREE.Group(); kopf.position.set(0, 0.278, 0.225); koerper.add(kopf);
	const schaedel = kugel(fell, 0.072, 0.066, 0.068, 0, 0, 0.02, false); schaedel.rotation.x = -0.3; kopf.add(schaedel);
	kopf.add(kugel(weiss, 0.031, 0.022, 0.028, 0, -0.025, 0.074, false), kugel(weiss, 0.026, 0.018, 0.024, 0, -0.041, 0.056, false));
	const streif = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.05, 0.016), weiss); streif.position.set(0, 0.01, 0.083); streif.rotation.x = -0.42; kopf.add(streif);
	kopf.add(kugel(rosa, 0.0095, 0.007, 0.007, 0, -0.012, 0.1, false));
	for (const s of [-1, 1]) {
		kopf.add(kugel(schwarz, 0.0165, 0.0155, 0.008, s * 0.03, 0.012, 0.0765, false), kugel(auge, 0.0138, 0.0128, 0.008, s * 0.03, 0.012, 0.0795, false)); const pu = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.017, 0.004), schwarz); pu.position.set(s * 0.03, 0.012, 0.0868); kopf.add(pu);
		const ohr = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.075, 4), fell); ohr.position.set(s * 0.044, 0.078, 0.008); ohr.rotation.set(-0.12, s * 0.5, -s * 0.22); kopf.add(ohr);
		const innen = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 4), rosa); innen.position.set(s * 0.044, 0.072, 0.02); innen.rotation.copy(ohr.rotation); kopf.add(innen);
		for (const q of [-1, 1]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.0015, 0.0015), weiss); h.position.set(s * 0.06, -0.022 + q * 0.007, 0.075); h.rotation.set(0, -s * 0.35, s * q * 0.12); kopf.add(h); }
	}
	// Beine: oben getigert, unten weiße Pfoten
	const beine = [];
	for (const [x, z] of [[-0.05, 0.125], [0.05, 0.125], [-0.055, -0.13], [0.055, -0.13]]) {
		const b = new THREE.Group(); b.position.set(x, 0.165, z);
		const o = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.021, 0.1, 8), fell); o.position.y = -0.05; const u = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.019, 0.06, 8), weiss); u.position.y = -0.125;
		b.add(o, u, kugel(weiss, 0.024, 0.014, 0.03, 0, -0.154, 0.008, false)); koerper.add(b); beine.push(b);
	}
	// Schwanz: sechs Glieder, geringelt, dunkle Spitze
	const schwanz = []; let halter = new THREE.Group(); halter.position.set(0, 0.235, -0.185); koerper.add(halter);
	for (let i = 0; i < 6; i++) { const g = new THREE.CylinderGeometry(0.02 - i * 0.0012, 0.022 - i * 0.0012, 0.062, 8); g.translate(0, 0.031, 0); const s = new THREE.Mesh(g, i >= 5 ? dunkel : fell); halter.add(s); schwanz.push(s); halter = s; if (i < 5) { const n = new THREE.Group(); n.position.y = 0.06; s.add(n); halter = n; schwanz[i].gelenk = n; } }
	{ const tip = kugel(dunkel, 0.014, 0.02, 0.014, 0, 0.065, 0, false); schwanz[5].add(tip); }
	wurzel.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
	return { wurzel, lage, koerper, kopf, beine, schwanz, halter0: koerper.children.find(c => c.position.z === -0.185), fell };
}
// Haltungen: ky = Rumpf tiefer, kx = Rumpf-Neigung (vorn hoch < 0), kopfX/kopfY = Kopf nicken/drehen, vb/hb = Vorder-/Hinterbeine schwenken, bs = Beinlänge, roll = auf die Seite, sx = Schwanz-Ansatz, sk = Schwanz-Krümmung
const HALTUNG = {
	sitz: { ky: -0.045, kx: -0.72, kopfX: 0.62, vb: 0.72, hb: 1.45, bs: 1, bh: 0.5, roll: 0, sx: -0.85, sk: 0.1 },
	lieg: { ky: -0.105, kx: 0, kopfX: -0.05, vb: -1.25, hb: 1.3, bs: 0.55, bh: 0.5, roll: 0, sx: -1.6, sk: 0.12 },
	geh: { ky: 0, kx: 0, kopfX: 0.05, vb: 0, hb: 0, bs: 1, bh: 1, roll: 0, sx: -0.2, sk: 0.08 },
	trab: { ky: 0.005, kx: -0.04, kopfX: 0, vb: 0, hb: 0, bs: 1, bh: 1, roll: 0, sx: -0.5, sk: -0.1 },
	friss: { ky: -0.02, kx: 0.2, kopfX: 0.95, vb: 0.15, hb: 0.1, bs: 0.85, bh: 1, roll: 0, sx: -1.2, sk: 0.1 },
	roll: { ky: -0.09, kx: 0, kopfX: -0.3, vb: -0.7, hb: 0.6, bs: 0.9, bh: 0.9, roll: 1.42, sx: -1.5, sk: 0.25 },
	buckel: { ky: 0.02, kx: 0.05, kopfX: -0.25, vb: 0, hb: 0, bs: 1.08, bh: 1.08, roll: 0, sx: 0.05, sk: 0.02 },
	sprung: { ky: 0.06, kx: -0.5, kopfX: 0.3, vb: -0.9, hb: 0.7, bs: 1, bh: 1, roll: 0, sx: -0.6, sk: -0.2 },
	schmus: { ky: 0, kx: 0, kopfX: -0.3, vb: 0, hb: 0, bs: 1, bh: 1, roll: 0, sx: 0.1, sk: -0.05 },
	putz: { ky: -0.045, kx: -0.72, kopfX: 1.25, vb: 0.72, hb: 1.45, bs: 1, bh: 0.5, roll: 0, sx: -0.85, sk: 0.1 },
};

// ---------- Klang ----------
class KaterTon {
	constructor() { this.schnurr = null; this.laut = 0; }
	bereit() { return TON.ctx && TON.ctx.state === 'running' && !TON.aus; }
	// Miauen: Sägezahn-Stimme mit Tonhöhenbogen, durch zwei wandernde Formanten („mi-au“); art 0 = fragend kurz, 1 = lang, 2 = Maunzen (unzufrieden)
	miau(laut = 1, art = 0) {
		if (!this.bereit() || laut < 0.02) return; const c = TON.ctx, z = ausgang('effekt'); if (!z) return; const t = c.currentTime + 0.02, d = art === 1 ? 0.75 : art === 2 ? 0.42 : 0.5, f0 = (art === 2 ? 470 : 560) * (0.94 + Math.random() * 0.12);
		const o = c.createOscillator(), o2 = c.createOscillator(), g = pegel(c, 0), f1 = filter(c, 'bandpass', 900, 5), f2 = filter(c, 'bandpass', 2600, 7), m = pegel(c, 0.9), m2 = pegel(c, 0.55);
		o.type = 'sawtooth'; o2.type = 'triangle';
		for (const q of [o, o2]) { q.frequency.setValueAtTime(f0 * 0.82, t); q.frequency.linearRampToValueAtTime(f0 * (art === 2 ? 1.05 : 1.32), t + d * 0.3); q.frequency.linearRampToValueAtTime(f0 * (art === 0 ? 1.2 : 0.86), t + d); }
		o2.detune.value = 1200;
		f1.frequency.setValueAtTime(700, t); f1.frequency.linearRampToValueAtTime(1500, t + d * 0.35); f1.frequency.linearRampToValueAtTime(820, t + d);
		f2.frequency.setValueAtTime(2900, t); f2.frequency.linearRampToValueAtTime(2300, t + d * 0.5); f2.frequency.linearRampToValueAtTime(1500, t + d);
		g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2 * laut, t + d * 0.22); g.gain.setValueAtTime(0.2 * laut, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
		o.connect(f1); o.connect(f2); o2.connect(f2); f1.connect(m); f2.connect(m2); m.connect(g); m2.connect(g); g.connect(z); o.start(t); o2.start(t); o.stop(t + d + 0.05); o2.stop(t + d + 0.05);
		o.onended = () => { try { g.disconnect(); f1.disconnect(); f2.disconnect(); m.disconnect(); m2.disconnect(); } catch { /* egal */ } };
	}
	// Gurren („mrrp“): kurzer Triller beim Ankommen und beim Spielen
	gurr(laut = 1) {
		if (!this.bereit() || laut < 0.02) return; const c = TON.ctx, z = ausgang('effekt'); if (!z) return; const t = c.currentTime + 0.02, o = c.createOscillator(), g = pegel(c, 0), lf = c.createOscillator(), lg = pegel(c, 0.5), f = filter(c, 'bandpass', 1100, 3);
		o.type = 'sawtooth'; o.frequency.setValueAtTime(380, t); o.frequency.linearRampToValueAtTime(620, t + 0.28); lf.frequency.value = 28; lf.connect(lg); lg.connect(g.gain);
		g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5 * 0.14 * laut, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.32);
		o.connect(f); f.connect(g); g.connect(z); o.start(t); lf.start(t); o.stop(t + 0.36); lf.stop(t + 0.36); o.onended = () => { try { g.disconnect(); f.disconnect(); lg.disconnect(); } catch { /* egal */ } };
	}
	// Fressen: kurzes Knuspern (ein Bissen)
	dose(laut = 1) { if (!this.bereit() || laut < 0.02) return; const c = TON.ctx, z = ausgang('effekt'); if (!z) return; const t = c.currentTime + 0.01; for (let k = 0; k < 4; k++) for (let i = 0; i < 6; i++) stoss(c, z, t + k * 0.17 + i * 0.012 + Math.random() * 0.02, { f: 2400 + Math.random() * 3000, q: 2.2, d: 0.03, a: (0.09 - i * 0.01) * laut }); }
	knusper(laut = 1) { if (!this.bereit() || laut < 0.02) return; const c = TON.ctx, z = ausgang('effekt'); if (!z) return; const t = c.currentTime + 0.01; stoss(c, z, t, { f: 2600 + Math.random() * 1800, q: 2.5, d: 0.05, a: 0.16 * laut }); stoss(c, z, t + 0.06 + Math.random() * 0.05, { f: 1500 + Math.random() * 900, q: 1.5, d: 0.07, a: 0.1 * laut, art: 'rosa' }); }
	napf(laut = 1) { if (!this.bereit()) return; const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.01; bumms(c, z, t, { f0: 900, f1: 600, d: 0.08, a: 0.09 * laut }); for (let i = 0; i < 7; i++) stoss(c, z, t + 0.1 + i * 0.035, { f: 3200 + Math.random() * 2000, q: 3, d: 0.025, a: 0.07 * laut }); }
	strich(laut = 1) { if (!this.bereit()) return; stoss(TON.ctx, ausgang('effekt'), TON.ctx.currentTime + 0.01, { f: 2200, q: 0.6, d: 0.22, a: 0.035 * laut, art: 'rosa' }); }
	hui(laut = 1) { if (!this.bereit()) return; const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.01; stoss(c, z, t, { f: 900, q: 0.7, d: 0.16, a: 0.07 * laut }); bumms(c, z, t + 0.2, { f0: 130, f1: 70, d: 0.09, a: 0.14 * laut }); }
	glueck(laut = 1) { if (!this.bereit()) return; const c = TON.ctx, z = ausgang('effekt'); let t = c.currentTime + 0.02; for (const f of [659, 784, 988, 1319]) { const o = c.createOscillator(), g = pegel(c, 0); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07 * laut, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0006, t + 0.5); o.connect(g); g.connect(z); o.start(t); o.stop(t + 0.55); t += 0.1; } }
	// Schnurren: tiefes, gleichmäßig pulsierendes Rauschen (25 Pulse je Sekunde); staerke 0..1 je Bild
	update(staerke) {
		if (!this.bereit()) return; const c = TON.ctx;
		if (staerke > 0.01 && !this.schnurr) {
			const z = ausgang('effekt'); if (!z) return; const q = rauschQuelle(c, 'braun'), f = filter(c, 'lowpass', 240, 0.8), hub = pegel(c, 0), aus = pegel(c, 0), lf = c.createOscillator(), lg = pegel(c, 0.5), o = c.createOscillator(), og = pegel(c, 0.05);
			lf.type = 'sawtooth'; lf.frequency.value = 24; lf.connect(lg); lg.connect(hub.gain); hub.gain.value = 0.5; o.type = 'triangle'; o.frequency.value = 48; o.connect(og); og.connect(hub); q.connect(f); f.connect(hub); hub.connect(aus); aus.connect(z); lf.start(); o.start();
			this.schnurr = { q, lf, o, aus, knoten: [f, hub, lg, og, aus] };
		}
		if (this.schnurr) {
			this.schnurr.aus.gain.setTargetAtTime(staerke * 0.55, c.currentTime, 0.25); this.schnurr.lf.frequency.setTargetAtTime(22 + staerke * 5, c.currentTime, 0.4);
			if (staerke <= 0.01) { this.still = (this.still || 0) + 1; if (this.still > 240) { const s = this.schnurr; this.schnurr = null; this.still = 0; for (const q of [s.q, s.lf, s.o]) { try { q.stop(); } catch { /* egal */ } } setTimeout(() => { for (const k of s.knoten) { try { k.disconnect(); } catch { /* egal */ } } }, 300); } } else this.still = 0;
		}
	}
}

// ---------- Der Kater ----------
export class Kater {
	constructor(hof) {
		this.hof = hof; this.T = hof.H.T; this.ton = new KaterTon(); this.modell = null;
		// Stand (eigene Meter des Hofs): Ort, Richtung, Zustand, Sprunghöhe; b = vier Balken 0..100; napf; ev = letzte Meldung [Nummer, Art]
		this.s = { x: KN.hofTuer[0], z: KN.hofTuer[1], w: 1.4, h: 0, zu: 'sitz', b: [38, 30, 44, 26], napf: null, ev: [0, ''], runden: 0, gast: '' };
		this.sicht = { x: this.s.x, z: this.s.z, w: this.s.w, h: 0 };   // geglättet fürs Zeichnen
		this.weg = []; this.frei = null; this.warte = 4; this.plan = null; this.knoten = 'hofTuer'; this.aufHof = false; this.kommIn = -1; this.evGesehen = 0; this.gehPhase = 0;
		this.akt = 0; this.zeiger = 0; this.zeigerRichtung = 1; this.aktNr = 0; this.gastNr = new Map(); this.schnurrZiel = 0; this.schnurrIst = 0; this.letzterMiau = 0; this.beiSpieler = 0; this.fressen = 0; this.t = 0; this.pruef = { schritte: 0, aus: 0 };
		this.C = { ...HALTUNG.sitz }; this.teilchen = [];
	}
	get api() { return this.T.api; }
	welt(x, z, h = 0) { return new THREE.Vector3(this.hof.o[0] + x, this.hof.basis + niveau(x, z) + 0.02 + h, this.hof.o[1] + z); }
	// Modell erst bauen, wenn der Hof steht (der Stand läuft schon vorher mit)
	baue() {
		const m = this.modell = baueModell(); m.wurzel.name = 'kater'; this.api.scene.add(m.wurzel);
		// Napf, Federangel, Herzchen/Fellflocken
		const napf = this.napf = new THREE.Group(); napf.add(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.045, 14), new THREE.MeshStandardMaterial({ color: 0x3b6fb5, roughness: 0.4 }))); const futter = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.02, 12), new THREE.MeshStandardMaterial({ color: 0x7a4a2a, roughness: 1 })); futter.position.y = 0.022; napf.add(futter); napf.children[0].position.y = 0.022; napf.visible = false; this.api.scene.add(napf); this.futter = futter;
		const angel = this.angel = new THREE.Group(); const stab = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.7, 5), new THREE.MeshStandardMaterial({ color: 0xd9c9a0 })); stab.geometry.translate(0, 0.35, 0); angel.add(stab);
		const schnur = this.schnur = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 1, 3), new THREE.MeshBasicMaterial({ color: 0xeeeeee })); schnur.geometry.translate(0, -0.5, 0); angel.add(schnur);
		const feder = this.feder = new THREE.Group(); for (const [f, w] of [[0xe8483a, 0.5], [0x3a8ae8, -0.5], [0xf2d23a, 0]]) { const p = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.13, 4), new THREE.MeshStandardMaterial({ color: f, side: THREE.DoubleSide })); p.rotation.z = w + Math.PI; p.position.y = -0.05; feder.add(p); } angel.add(feder); angel.visible = false; this.api.scene.add(angel);
		const bild = (male) => { const c = document.createElement('canvas'); c.width = c.height = 48; male(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
		this.herzBild = bild(x => { x.fillStyle = '#ff5a78'; x.font = '40px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('♥', 24, 27); });
		this.flockBild = bild(x => { const g = x.createRadialGradient(24, 24, 2, 24, 24, 20); g.addColorStop(0, 'rgba(190,176,156,0.95)'); g.addColorStop(1, 'rgba(190,176,156,0)'); x.fillStyle = g; x.fillRect(0, 0, 48, 48); });
		for (let i = 0; i < 10; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.herzBild, transparent: true, depthWrite: false })); sp.visible = false; sp.scale.setScalar(0.12); this.api.scene.add(sp); this.teilchen.push({ sp, t: 0 }); }
	}

	// ---------- Regeln für jeden Schritt: nur in den Flächen, nicht in feste Hindernisse, nicht in Fahrzeuge ----------
	erlaubt(x, z) { return inZone(x, z) && frei(x, z) && !this.festAuto(x, z, 0.2) && !this.autoBei(x, z, 0.25); }
	// die drei fest abgestellten Autos des Hofs (stehen auch beim Gastgeber fest, bevor der Hof gebaut ist)
	festAuto(x, z, r) { for (const a of FEST) { const dx = x - a.x, dz = z - a.z, s = Math.sin(a.w), c = Math.cos(a.w), l = dx * s + dz * c, q = dx * c - dz * s; if (Math.abs(l) < a.hl + r && Math.abs(q) < a.hb + r) return true; } return false; }
	autoBei(x, z, r) {
		const o = this.hof.o; for (const a of this.api.autos || []) { if (!a.gruppe?.visible || !a.pos) continue; const dx = o[0] + x - a.pos.x, dz = o[1] + z - a.pos.z; if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue; const s = Math.sin(a.richtung || 0), c = Math.cos(a.richtung || 0), l = dx * s + dz * c, q = dx * c - dz * s; if (Math.abs(l) < (a.modell?.laenge || 4.3) / 2 + r && Math.abs(q) < 0.95 + r) return a; }
		return null;
	}
	// Spieler auf dem Hofgelände (eigene Meter): [{ x, z, id, ich }]
	spieler() {
		const a = this.api, o = this.hof.o, aus = [], dazu = (p, id, ich, im) => { if (!p || im) return; const x = p.x - o[0], z = p.z - o[1]; if (x > -6 && x < 134 && z > -90 && z < -32 && Math.abs(p.y - (this.hof.basis + niveau(x, z))) < 6) aus.push({ x, z, id, ich, drin: this.hof.imFlur(x, z) }); };
		dazu(a.ich.pos, 'ich', true, a.ich.imAuto >= 0); for (const [id, sp] of a.andere) if (sp?.da) dazu(sp.pos, id, false, sp.imAuto >= 0);
		return aus;
	}

	// ---------- Gastgeber: Verhalten ----------
	denke(dt) {
		const s = this.s, sp = this.spieler(), drin = sp.filter(p => p.drin);
		this.pruef.schritte++; if (!inZone(s.x, s.z)) { this.pruef.aus++; const k = naechsterKnoten(s.x, s.z); s.x = KN[k][0]; s.z = KN[k][1]; this.knoten = k; this.weg = []; this.frei = null; } // Notbremse (darf nie zählen)
		// Balken sinken langsam (Hunger etwas schneller)
		this.sink = (this.sink || 0) + dt; if (this.sink > 6) { this.sink = 0; s.b[0] = Math.max(0, s.b[0] - 1); s.b[1] = Math.max(0, s.b[1] - 0.5); s.b[2] = Math.max(0, s.b[2] - 0.4); s.b[3] = Math.max(0, s.b[3] - 0.7); }
		// Jemand betritt den Hof: Der Kater ist schon zu sehen – oder er kommt innerhalb von 30 s von irgendwo her
		if (drin.length && !this.aufHof) {
			this.aufHof = true; const p = drin[0], d = Math.hypot(p.x - s.x, p.z - s.z);
			if (d > 24 || !this.imHof(s.x, s.z)) this.kommIn = 4 + Math.random() * 9; else { this.kommIn = 12 + Math.random() * 10; }
		}
		if (!drin.length) { this.aufHof = false; this.kommIn = -1; }
		if (this.kommIn >= 0 && !this.besetzt()) { this.kommIn -= dt; if (this.kommIn < 0 && drin.length) this.kommZu(drin[0], true); }
		// Fahrendes Auto in der Nähe: zur Seite laufen
		const auto = this.autoBei(s.x, s.z, 1.6); if (auto && Math.abs(auto.tempo || 0) > 0.8 && s.zu !== 'trab' && !this.sprung) { this.geheZu(this.sichererKnoten(), 'trab'); this.melde('m2'); }
		// Handgriffe der Spieler
		for (const p of sp) { const st = p.ich ? this.meinGriff : this.T.twVon(this.api.andere.get(p.id))?.ka; if (!Array.isArray(st)) continue; const alt = this.gastNr.get(p.id) || 0; if (st[1] !== alt) { /* jede neue Nummer zählt (auch wenn ein Mitspieler neu geladen hat und wieder bei 1 anfängt) */ this.gastNr.set(p.id, st[1]); if (alt || p.ich || st[1] < 3) this.griff(st[0], st[2] | 0, p); } }
		// Gerufen (Futterdose geschüttelt, Wunsch 15.12.): bis zu 25 s zum Rufer laufen und ihm im Trab folgen
		if (this.ruf) { const r = this.ruf, q = sp.find(e => e.id === r.id); r.t -= dt; r.neu -= dt;
			if (this.miauIn > 0 && (this.miauIn -= dt) <= 0) this.melde('m1');
			if (!q || r.t <= 0) this.ruf = null;
			else if (r.neu <= 0 && !(this.fressen > 0) && !this.sprung && !s.napf && Math.hypot(q.x - s.x, q.z - s.z) > 2.2) { r.neu = 2.5; this.zeitZu = 0; this.kommZu(q, false, true); } }
		// Napf steht, aber er frisst nicht (Weg unterbrochen): wieder hin – oder der Napf kommt direkt vor ihn
		if (s.napf && !(this.fressen > 0) && !this.frei && !this.sprung && !this.weg.length) this.zumNapf();
		const bei = sp.filter(p => (p.ich ? this.imModus : this.T.twVon(this.api.andere.get(p.id))?.km) && Math.hypot(p.x - s.x, p.z - s.z) < 6);
		this.beiSpieler = bei.length ? 20 : Math.max(0, this.beiSpieler - dt);
		// Bewegung
		if (this.sprung) { this.sprung.t += dt; const f = Math.min(1, this.sprung.t / this.sprung.d); s.h = this.sprung.h0 + (this.sprung.h1 - this.sprung.h0) * f + Math.sin(Math.PI * f) * this.sprung.bogen; s.x = this.sprung.x0 + (this.sprung.x1 - this.sprung.x0) * f; s.z = this.sprung.z0 + (this.sprung.z1 - this.sprung.z0) * f; if (f >= 1) { s.h = this.sprung.h1; this.sprung = null; s.zu = this.nachSprung || 'sitz'; } return; }
		if (this.fressen > 0) { this.fressen -= dt; s.zu = 'friss'; s.b[0] = Math.min(100, s.b[0] + dt * 11); if (this.fressen <= 0) { s.napf = null; s.zu = 'sitz'; this.melde('s'); this.pruefeGlueck(); this.warte = 3; } return; }
		if (this.zeitZu > 0) { this.zeitZu -= dt; if (this.zeitZu <= 0) { s.zu = this.beiSpieler ? 'sitz' : 'sitz'; this.warte = 2 + Math.random() * 3; } return; }
		if (this.frei) { if (this.laufe(this.frei.x, this.frei.z, dt, this.frei.tempo)) { const f = this.frei; this.frei = null; f.dann?.(); } return; }
		if (this.weg.length) { const k = this.weg[0], n = KN[k]; if (n[2] || (KN[this.knoten]?.[2] && s.h > 0.05)) { this.huepfe(n[0], n[1], n[2] || 0, 0.5, 0.22); this.knoten = k; this.weg.shift(); this.nachSprung = this.weg.length ? 'geh' : (this.plan?.haltung || 'sitz'); if (!this.weg.length) this.ankunft(); return; } if (this.laufe(n[0], n[1], dt, this.tempo)) { this.knoten = k; this.weg.shift(); if (!this.weg.length) this.ankunft(); } return; }
		// Ruhe: bei einem Spieler bleiben, sonst nach einer Weile den Platz wechseln
		this.warte -= dt;
		if (this.beiSpieler > 0 && bei.length) { const p = bei[0], w = Math.atan2(p.x - s.x, p.z - s.z); s.w += wdiff(w, s.w) * Math.min(1, dt * 3); if (Math.hypot(p.x - s.x, p.z - s.z) > 1.7 && this.warte < 0) this.kommZu(p, false); return; }
		if (this.warte < 0) {
			if (drin.length && Math.random() < 0.45) { const p = drin[Math.floor(Math.random() * drin.length)]; if (Math.hypot(p.x - s.x, p.z - s.z) > 3) { this.kommZu(p, Math.random() < 0.4); return; } }
			const liste = drin.length && Math.random() < 0.7 ? HOF_PLAETZE : PLAETZE, pl = liste[Math.floor(Math.random() * liste.length)];
			if (pl[0] === this.knoten) { s.zu = pl[1] === 'sitz' && Math.random() < 0.4 ? 'putz' : pl[1]; this.warte = 10 + Math.random() * 20; return; }
			this.plan = { haltung: pl[1], w: pl[2] }; this.geheZu(pl[0], 'geh'); this.warte = 18 + Math.random() * 40;
			if (Math.random() < 0.25 && drin.length) this.melde('m0');
		}
	}
	imHof(x, z) { return imVieleck(x, z, ZONEN.hof) || imVieleck(x, z, ZONEN.tor) || imVieleck(x, z, ZONEN.remise) || imVieleck(x, z, ZONEN.wftreppe); }
	besetzt() { return this.fressen > 0 || this.zeitZu > 0 || this.beiSpieler > 0 || !!this.sprung; }
	sichererKnoten() { let best = this.knoten, d = -1; for (const k of ['hofTuer', 'hofBank', 'hofNord', 'hofSued', 'treppeOben', 'durchM']) { const a = this.autoBei(KN[k][0], KN[k][1], 2.5); const e = a ? 0 : 10 - Math.abs(Math.hypot(KN[k][0] - this.s.x, KN[k][1] - this.s.z) - 6); if (e > d) { d = e; best = k; } } return best; }
	// über das Wegenetz zu einem Knoten (steht er abseits eines Knotens, läuft er erst zum nächsten, der auf geradem Weg frei erreichbar ist)
	geheZu(ziel, tempo = 'geh') {
		const s = this.s; this.frei = null; this.tempo = tempo === 'trab' ? 2.8 : 0.85; let start = this.knoten;
		const amKnoten = Math.hypot(KN[start][0] - s.x, KN[start][1] - s.z) < 0.3;
		if (!amKnoten && s.h < 0.05) start = this.knotenErreichbar(s.x, s.z);
		const w = kuerzester(start, ziel) || []; this.weg = amKnoten ? w : [start, ...w];
		if (!this.weg.length) this.ankunft();
	}
	knotenErreichbar(x, z) {
		const liste = Object.keys(KN).filter(k => !KN[k][2]).sort((a, b) => Math.hypot(KN[a][0] - x, KN[a][1] - z) - Math.hypot(KN[b][0] - x, KN[b][1] - z));
		for (const k of liste.slice(0, 6)) { let ok = true; for (let t = 0; ok && t <= 1; t += 0.05) { const px = x + (KN[k][0] - x) * t, pz = z + (KN[k][1] - z) * t; if (!inZone(px, pz) || !frei(px, pz, 0.05)) ok = false; } if (ok) return k; }
		return liste[0];
	}
	ankunft() { const s = this.s; if (this.plan) { s.zu = this.plan.haltung; if (this.plan.w !== undefined) s.w = this.plan.w; this.plan.dann?.(); this.plan = null; } else s.zu = 'sitz'; }
	// zum Spieler kommen: erst übers Wegenetz in seine Nähe, das letzte Stück frei – langsam, miauend
	kommZu(p, miau, schnell = false) {
		const s = this.s, zielK = naechsterKnoten(p.x, p.z), start = s.h > 0.05 ? this.knoten : naechsterKnoten(s.x, s.z), weg = kuerzester(start, zielK) || []; let lang = wegLaenge(s.x, s.z, [start, ...weg]);
		// Zu weit weg, um in der Zeit anzukommen (Wunsch: spätestens 30 s)? Dann kommt er „von irgendwo her“: Er startet von einer näheren Stelle des Wegs,
		// die keiner der Spieler einsehen kann (mindestens 20 m entfernt) – aber nur, wenn ihn dabei niemand verschwinden sieht.
		if (lang > 44) {
			const alle = this.spieler(), fern = (x, z, m) => alle.every(q => Math.hypot(q.x - x, q.z - z) > m);
			if (fern(s.x, s.z, 28)) { const kette = [start, ...weg]; for (let i = 1; i < kette.length; i++) { const k = kette[i]; if (KN[k][2]) continue; const rest = wegLaenge(KN[k][0], KN[k][1], kette.slice(i + 1)); if (rest <= 42 && fern(KN[k][0], KN[k][1], 20)) { s.x = KN[k][0]; s.z = KN[k][1]; s.h = 0; this.knoten = k; this.sprung = null; lang = rest; break; } } }
		}
		const tempo = schnell || lang > 14 ? 'trab' : 'geh'; if (miau) this.melde(lang > 12 ? 'm1' : 'm0');
		this.plan = { haltung: 'sitz', dann: () => {
			// letztes Stück: bis 1,1 m vor den Spieler, wenn der gerade Weg dorthin frei ist
			const q = this.spieler().find(e => e.id === p.id) || p, d = Math.hypot(q.x - s.x, q.z - s.z); if (d < 1.3) { s.w = Math.atan2(q.x - s.x, q.z - s.z); this.melde('g'); return; }
			const zx = q.x - (q.x - s.x) / d * 1.05, zz = q.z - (q.z - s.z) / d * 1.05; let ok = d < 9;
			for (let t = 0; ok && t <= 1; t += 0.05) if (!this.erlaubt(s.x + (zx - s.x) * t, s.z + (zz - s.z) * t)) ok = false;
			if (ok) this.frei = { x: zx, z: zz, tempo: schnell ? 1.8 : 0.7, dann: () => { s.zu = 'schmus'; this.zeitZu = 2.2; this.melde('g'); s.w = Math.atan2(q.x - s.x, q.z - s.z); } }; else { s.w = Math.atan2(q.x - s.x, q.z - s.z); this.melde('m0'); }
		} };
		this.geheZu(zielK, tempo);
	}
	// ein Stück Richtung (x, z) laufen; true = angekommen. Jeder Schritt wird gegen die Flächen geprüft.
	laufe(x, z, dt, tempo) {
		const s = this.s, dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz); if (d < 0.06) { s.x = x; s.z = z; return true; }
		const w = Math.atan2(dx, dz); s.w += wdiff(w, s.w) * Math.min(1, dt * 7); const schritt = Math.min(d, tempo * dt * (Math.abs(wdiff(w, s.w)) > 1 ? 0.3 : 1)), nx = s.x + dx / d * schritt, nz = s.z + dz / d * schritt;
		if (!inZone(nx, nz)) { this.frei = null; this.weg = []; s.zu = 'sitz'; this.warte = 2; return false; }                      // nie hinaus: stehen bleiben, neu planen
		if (this.autoBei(nx, nz, 0.2)) { this.stau = (this.stau || 0) + dt; s.zu = 'sitz'; if (this.stau > 2.5) { this.stau = 0; this.frei = null; this.weg = []; this.warte = 1; } return false; } this.stau = 0;
		s.x = nx; s.z = nz; s.h = 0; s.zu = tempo > 1.5 ? 'trab' : 'geh'; return false;
	}
	huepfe(x, z, h, dauer, bogen) { const s = this.s; this.sprung = { t: 0, d: dauer, x0: s.x, z0: s.z, h0: s.h, x1: x, z1: z, h1: h, bogen }; s.w = Math.atan2(x - s.x, z - s.z) || s.w; s.zu = 'sprung'; }
	melde(art) { this.s.ev = [this.s.ev[0] + 1, art]; }
	pruefeGlueck() { const s = this.s; if (s.b.every(v => v >= 80) && !this.gefeiert) { this.gefeiert = true; s.runden++; this.melde('G'); } if (s.b.some(v => v < 60)) this.gefeiert = false; }
	// Handgriff eines Spielers auswerten: art f/s/k/p, guete 0 = daneben, 1 = gut, 2 = genau richtig
	griff(art, guete, p) {
		const s = this.s;
		if (art === 'r') { this.ruf = { id: p.id, t: 25, neu: 0 }; this.melde('d'); this.miauIn = 1.3; if (!(this.fressen > 0)) { this.weg = []; this.frei = null; this.plan = null; this.zeitZu = 0; } return; }
		if (this.sprung || Math.hypot(p.x - s.x, p.z - s.z) > 4.5) return; s.w = Math.atan2(p.x - s.x, p.z - s.z); this.weg = []; this.frei = null; this.plan = null;
		if (s.h > 0.05 && art !== 's' && art !== 'k') { const k = NACHBAR[this.knoten][0]; this.huepfe(KN[k][0], KN[k][1], 0, 0.45, 0.15); this.knoten = k; this.nachSprung = 'sitz'; return; }
		if (art === 'f') {
			if (s.b[0] > 94) { this.melde('satt'); s.zu = 'sitz'; return; }
			const d = Math.hypot(p.x - s.x, p.z - s.z) || 1; let nx = p.x - (p.x - s.x) / d * 0.75, nz = p.z - (p.z - s.z) / d * 0.75; if (!this.erlaubt(nx, nz)) { nx = s.x + (p.x - s.x) / d * 0.3; nz = s.z + (p.z - s.z) / d * 0.3; }
			s.napf = [nx, nz]; this.melde('n'); this.zumNapf();
		} else if (art === 's') { s.b[1] = Math.min(100, s.b[1] + [3, 10, 18][guete]); if (guete === 2 && s.h < 0.05) { s.zu = 'roll'; this.zeitZu = 3.2; } else { s.zu = guete ? 'schmus' : 'sitz'; this.zeitZu = 1.6; } this.melde(guete ? 'S' + guete : 'm2'); }
		else if (art === 'k') { s.b[2] = Math.min(100, s.b[2] + [2, 9, 17][guete]); s.zu = guete ? 'buckel' : 'sitz'; this.zeitZu = 1.8; this.melde(guete ? 'K' + guete : 'm2'); }
		else if (art === 'p') { s.b[3] = Math.min(100, s.b[3] + [3, 9, 18][guete]); s.b[0] = Math.max(0, s.b[0] - 1); const d = Math.hypot(p.x - s.x, p.z - s.z) || 1, weit = Math.min(0.5, Math.max(0, d - 0.9)), zx = s.x + (p.x - s.x) / d * weit, zz = s.z + (p.z - s.z) / d * weit; if (this.erlaubt(zx, zz)) { this.huepfe(zx, zz, 0, 0.42, guete ? 0.28 : 0.12); this.nachSprung = 'sitz'; } this.melde('P' + guete); }
		this.pruefeGlueck();
	}

	// ---------- Mehrspieler ----------
	stand(st) {
		const a = this.api, s = this.s;
		if (a.allein()) st.kt = [Math.round(s.x * 100), Math.round(s.z * 100), Math.round(s.w * 100), ZUSTAND.indexOf(s.zu), Math.round(s.h * 100), s.b.map(v => Math.round(v)), s.napf ? s.napf.map(v => Math.round(v * 100)) : 0, s.ev[0], s.ev[1], s.runden];
		if (this.imModus) st.km = 1;
		if (this.meinGriff && (this.imModus || this.rufBis > performance.now())) st.ka = this.meinGriff;
	}
	// Stand des Gastgebers übernehmen (bei Mitspielern)
	lies() {
		for (const sp of this.api.andere.values()) { const k = this.T.twVon(sp)?.kt; if (!Array.isArray(k) || k.length < 10) continue; const s = this.s; s.x = k[0] / 100; s.z = k[1] / 100; s.w = k[2] / 100; s.zu = ZUSTAND[k[3]] || 'sitz'; s.h = k[4] / 100; if (Array.isArray(k[5])) s.b = k[5].slice(0, 4); s.napf = Array.isArray(k[6]) ? [k[6][0] / 100, k[6][1] / 100] : null; s.ev = [k[7], k[8]]; s.runden = k[9]; return true; }
		return false;
	}

	// ---------- Minispiel (Steuerung über die Talwiese: E / Y / Handy-Knopf) ----------
	// Zum Napf laufen und mit dem Kopf über dem Napf fressen (15.12.: fraß vorher manchmal daneben). Ist der Weg nicht frei, steht der Napf direkt vor ihm.
	zumNapf() {
		const s = this.s, KOPF = 0.27; let [nx, nz] = s.napf, d = Math.hypot(nx - s.x, nz - s.z);
		let zx = d > 1e-3 ? nx - (nx - s.x) / d * KOPF : s.x, zz = d > 1e-3 ? nz - (nz - s.z) / d * KOPF : s.z, ok = this.erlaubt(zx, zz);
		for (let t = 0; ok && t <= 1; t += 0.1) if (!this.erlaubt(s.x + (zx - s.x) * t, s.z + (zz - s.z) * t)) ok = false;
		if (!ok || d < KOPF + 0.05) { nx = s.x + Math.sin(s.w) * KOPF; nz = s.z + Math.cos(s.w) * KOPF; s.napf = [nx, nz]; zx = s.x; zz = s.z; }
		const iss = () => { s.w = Math.atan2(nx - s.x, nz - s.z); this.fressen = 4.2; s.zu = 'friss'; };
		if (Math.hypot(zx - s.x, zz - s.z) > 0.08) this.frei = { x: zx, z: zz, tempo: 0.9, dann: iss }; else iss();
	}
	// „Fiete rufen“: Futterdose schütteln (geht auf dem ganzen Hof; der Gastgeber wertet den Ruf aus)
	rufe() {
		const jetzt = performance.now(); if (this.rufSperre > jetzt) return; this.rufSperre = jetzt + 3000; this.rufBis = jetzt + 4000;
		this.aktNr++; this.meinGriff = ['r', this.aktNr, 0]; this.api.kurzTipp('Du schüttelst die Futterdose: „Fieeete!“ – er kommt angelaufen.', 2400);
	}
	angebot(p) {
		if (!this.modell || this.imModus) return null; const k = this.welt(this.sicht.x, this.sicht.z, this.sicht.h), d = Math.hypot(p.x - k.x, p.z - k.z);
		if (d > 2.4 || Math.abs(p.y - k.y) > 2.2) { if (d > 80 || !this.spieler().some(e => e.ich)) return null; return { abstand: 8, text: 'Fiete rufen (Futterdose schütteln)', tue: () => this.rufe() }; } // weiter weg auf dem Hof: rufen
		return { abstand: Math.max(0.1, d - 0.4), text: 'Kater: füttern, streicheln, kämmen, spielen', tue: () => this.starte() };
	}
	starte() { this.imModus = true; this.akt = 0; this.zeiger = 0.1; this.T.setzeModus({ art: 'kater', von: this }); this.api.kurzTipp('Der Kater schaut dich an.', 1800); if (!this.meinGriff) this.meinGriff = ['', 0, 0]; }
	verlassen() { this.imModus = false; this.T.zeigeTafel(''); this.T.tafel.style.right = '14px'; this.T.zeigeLeiste(null); this.T.zeigeKnoepfe(null); if (this.angel) this.angel.visible = false; }
	einAus() { this.T.beende(); }
	waehle(i) { this.akt = (i + 4) % 4; this.zeiger = 0.05; this.zeigerRichtung = 1; }
	taste(m, code, an) { if (!an) return; const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 }[code]; if (n !== undefined) this.waehle(n); else if (code === 'KeyQ' || code === 'ArrowLeft' || code === 'KeyA') this.waehle(this.akt - 1); else if (code === 'KeyF' || code === 'ArrowRight' || code === 'KeyD') this.waehle(this.akt + 1); else if (code === 'Enter') this.jetzt(); }
	springe() { this.jetzt(); }
	// „Jetzt!“ (Leertaste / A / Handy-Knopf): Handgriff ausführen; die Güte kommt vom Zeiger auf der Leiste
	jetzt() {
		if (this.sperrzeit > 0) return; const a = AKTION[this.akt]; let guete = 2;
		if (a.k !== 'f') { const g = this.gut(), m = (g[0] + g[1]) / 2, halb = (g[1] - g[0]) / 2, ab = Math.abs(this.zeiger - m); guete = ab < halb * 0.45 ? 2 : ab < halb ? 1 : 0; }
		this.aktNr++; this.meinGriff = [a.k, this.aktNr, guete]; this.sperrzeit = a.k === 'f' ? 1.5 : 0.75;
		const text = { f: ['', '', 'Napf hingestellt.'], s: ['Zu grob – er zuckt weg.', 'Er genießt es.', 'Genau die richtige Stelle – er schnurrt!'], k: ['Autsch, da ziept es.', 'Schön glatt gekämmt.', 'Das Fell glänzt – er macht einen Buckel.'], p: ['Zu früh gezuckt.', 'Er schnappt nach der Feder.', 'Gefangen! Volltreffer.'] }[a.k][guete];
		if (text) this.api.kurzTipp(text, 1500);
	}
	gut() { return this.akt === 1 ? [0.38, 0.62] : this.akt === 2 ? [0.6, 0.8] : [0.42, 0.58]; }
	tipp(m, geraet) { return geraet === 'pad' ? 'LT/RT: wechseln · A: jetzt! · Y: fertig' : geraet === 'handy' ? '' : '1–4 oder A/D: wechseln · Leertaste: jetzt! · E: fertig'; }
	kamZiel() { const k = this.welt(this.sicht.x, this.sicht.z, this.sicht.h + 0.25), i = this.api.ich.pos; return { ziel: new THREE.Vector3((k.x + i.x) / 2, (k.y + i.y + 0.9) / 2, (k.z + i.z) / 2), abstand: 3.1 }; }
	// jedes Bild, solange das Minispiel läuft (statt der normalen Lauf-Steuerung)
	steuere(dt) {
		const a = this.api, ich = a.ich, T = this.T, k = this.welt(this.sicht.x, this.sicht.z, this.sicht.h);
		ich.tempo = 0; ich.blick += wdiff(Math.atan2(k.x - ich.pos.x, k.z - ich.pos.z), ich.blick) * Math.min(1, dt * 5); ich.figur.gruppe.position.copy(ich.pos); ich.figur.gruppe.rotation.y = ich.blick; ich.figur.bewege?.(dt, 0);
		if (Math.hypot(k.x - ich.pos.x, k.z - ich.pos.z) > 7) { T.beende(); a.kurzTipp('Der Kater ist weitergezogen.', 1800); return; }
		this.sperrzeit = Math.max(0, (this.sperrzeit || 0) - dt);
		// Controller: LT/RT wechseln (A = springen = „Jetzt!“ kommt über springe())
		const pad = a.pad; if (pad?.aktiv) { const l = pad.lt > 0.5, r = pad.rt > 0.5; if (l && !this.padL) this.waehle(this.akt - 1); if (r && !this.padR) this.waehle(this.akt + 1); this.padL = l; this.padR = r; }
		// Zeiger pendelt über die Leiste (je Handgriff anders schnell)
		const tempo = [0, 0.75, 1.15, 1.5][this.akt]; this.zeiger += this.zeigerRichtung * tempo * dt; if (this.zeiger > 1) { this.zeiger = 1; this.zeigerRichtung = -1; } if (this.zeiger < 0) { this.zeiger = 0; this.zeigerRichtung = 1; }
		if (this.akt === 0) T.zeigeLeiste(null); else T.zeigeLeiste(this.zeiger, this.gut());
		T.tafel.style.right = a.touch?.aktiv ? '78px' : '14px';   // am Handy neben die Knopfleiste am rechten Rand rücken
		const b = this.s.b, zeile = (i) => `<div style="display:flex;align-items:center;gap:6px;margin:2px 0;${AKTION[this.akt].balken === i ? 'color:#ffe28a' : ''}"><span style="width:86px">${BALKEN[i]}</span><span style="flex:1;height:8px;min-width:90px;background:rgba(255,255,255,.18);border-radius:4px;overflow:hidden"><span style="display:block;height:100%;width:${Math.round(b[i])}%;background:${b[i] >= 80 ? '#7be08a' : b[i] >= 40 ? '#f0d060' : '#f08a6a'}"></span></span></div>`;
		T.zeigeTafel(`<b>Kater</b> · ${AKTION.map((x, i) => `<span style="${i === this.akt ? 'color:#ffe28a;text-decoration:underline' : 'opacity:.75'}">${i + 1} ${x.name}</span>`).join(' ')}<div style="margin-top:6px">${[0, 1, 2, 3].map(zeile).join('')}</div><div style="opacity:.8;font-weight:500;margin-top:4px">${this.akt === 0 ? 'Napf hinstellen: „Jetzt!“' : 'Triff das grüne Feld.'} · Glücksmomente: ${this.s.runden}</div>`);
		T.zeigeKnoepfe([{ text: AKTION[(this.akt + 1) % 4].name + ' ▸', an: () => this.waehle(this.akt + 1) }, { text: 'Jetzt!', an: () => this.jetzt() }]);
		// Federangel in der Hand (nur beim Spielen): Feder pendelt mit dem Zeiger vor dem Kater
		if (this.angel) { this.angel.visible = this.akt === 3; if (this.akt === 3) { const s = Math.sin(ich.blick), c = Math.cos(ich.blick); this.angel.position.set(ich.pos.x + c * 0.25 + s * 0.3, ich.pos.y + 1.05, ich.pos.z - s * 0.25 + c * 0.3); this.angel.rotation.set(0.9, ich.blick, (this.zeiger - 0.5) * 1.1); const tipW = new THREE.Vector3(0, 0.7, 0).applyEuler(this.angel.rotation).add(this.angel.position), ziel = new THREE.Vector3(k.x + c * (this.zeiger - 0.5) * 0.9, k.y + 0.32 + Math.abs(this.zeiger - 0.5) * 0.5, k.z - s * (this.zeiger - 0.5) * 0.9); this.schnur.position.set(0, 0.7, 0); const l = this.angel.worldToLocal(ziel.clone()), d = l.clone().sub(new THREE.Vector3(0, 0.7, 0)); this.schnur.scale.y = d.length(); this.schnur.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.clone().normalize()); this.feder.position.copy(l); void tipW; } }
	}

	// ---------- jedes Bild ----------
	update(dt, jetzt, weit) {
		const a = this.api, s = this.s; this.t += dt; dt = Math.min(dt, 0.1);
		if (a.allein()) this.denke(dt); else if (!this.lies()) this.denke(dt);   // ohne Stand vom Gastgeber (noch keiner da) läuft er vorläufig selbst
		if (!this.modell) return; const m = this.modell, v = this.sicht;
		// weich hinterher (auch bei Mitspielern, deren Stand nur einige Male je Sekunde kommt)
		const k = Math.min(1, dt * 12); if (Math.hypot(s.x - v.x, s.z - v.z) > 3) { v.x = s.x; v.z = s.z; } v.x += (s.x - v.x) * k; v.z += (s.z - v.z) * k; v.h += (s.h - v.h) * Math.min(1, dt * 16); v.w += wdiff(s.w, v.w) * Math.min(1, dt * 10);
		const ort = this.welt(v.x, v.z, v.h); m.wurzel.position.copy(ort); m.wurzel.rotation.y = v.w; m.wurzel.visible = weit < 260;
		if (weit > 260) { this.ton.update(0); return; }
		// Haltung weich überblenden, Gehen und Schwanz dazu
		const Z = HALTUNG[s.zu] || HALTUNG.sitz, C = this.C, kk = Math.min(1, dt * 7); for (const f in Z) C[f] += (Z[f] - C[f]) * kk;
		const geht = s.zu === 'geh' || s.zu === 'trab', takt = s.zu === 'trab' ? 15 : 8.5; if (geht) this.gehPhase += dt * takt;
		const sw = geht ? Math.sin(this.gehPhase) * (s.zu === 'trab' ? 0.75 : 0.5) : 0, t = this.t;
		m.lage.rotation.z = C.roll; m.lage.position.y = C.roll * 0.055;
		m.koerper.position.y = C.ky + (geht ? Math.abs(Math.sin(this.gehPhase * 2)) * 0.006 : Math.sin(t * 1.6) * 0.002); m.koerper.rotation.x = C.kx;
		m.kopf.rotation.x = C.kopfX + (s.zu === 'friss' ? Math.sin(t * 9) * 0.12 : s.zu === 'putz' ? Math.sin(t * 5) * 0.15 : 0); m.kopf.rotation.y = s.zu === 'sitz' || s.zu === 'lieg' ? Math.sin(t * 0.37) * 0.5 : s.zu === 'putz' ? 0.5 : 0; m.kopf.rotation.z = s.zu === 'schmus' ? Math.sin(t * 3) * 0.25 : 0;
		m.beine[0].rotation.x = C.vb + sw; m.beine[1].rotation.x = C.vb - sw; m.beine[2].rotation.x = C.hb - sw; m.beine[3].rotation.x = C.hb + sw;
		for (let i = 0; i < 4; i++) m.beine[i].scale.y = i < 2 ? C.bs : C.bh;
		const wedel = s.zu === 'lieg' || s.zu === 'sitz' ? 0.1 : s.zu === 'buckel' || s.zu === 'schmus' ? 0.06 : 0.16;
		m.schwanz[0].rotation.x = C.sx; for (let i = 0; i < 6; i++) { const g = i ? m.schwanz[i - 1].gelenk : null; if (g) { g.rotation.x = C.sk * (i > 3 ? 1.6 : 1); g.rotation.z = Math.sin(t * (s.zu === 'roll' ? 6 : 2.2) - i * 0.6) * wedel; } }
		// Augen zu beim Schnurren/Liegen sparen wir uns; Blinzeln über die Pupillen wäre zu fein
		// Napf
		if (s.napf) { this.napf.visible = true; this.napf.position.copy(this.welt(s.napf[0], s.napf[1])); this.futter.scale.y = Math.max(0.1, this.fressen > 0 ? this.fressen / 4.2 : 1); } else this.napf.visible = false;
		// Meldungen (Geräusche, Herzchen): je Nummer einmal, bei allen Spielern
		const nah = nachAbstand(a.camera.position.distanceTo(ort), 34);
		if (s.ev[0] !== this.evGesehen) { const erste = this.evGesehen === 0 && !a.allein(); this.evGesehen = s.ev[0]; if (!erste) this.zeige(s.ev[1], nah, ort); }
		if (s.zu === 'friss') { this.knack = (this.knack || 0) - dt; if (this.knack <= 0) { this.knack = 0.28 + Math.random() * 0.25; this.ton.knusper(nah); } }
		// Schnurren: beim Schmusen, Rollen, Kämmen und wenn er rundum zufrieden bei jemandem sitzt
		const zufrieden = (s.b[0] + s.b[1] + s.b[2] + s.b[3]) / 400; this.schnurrZiel = ['roll', 'schmus', 'buckel'].includes(s.zu) ? 1 : (s.zu === 'sitz' || s.zu === 'lieg') && this.spielerNah(ort) && zufrieden > 0.55 ? 0.45 : 0;
		this.schnurrIst += (this.schnurrZiel - this.schnurrIst) * Math.min(1, dt * 1.5); this.ton.update(this.schnurrIst * nah);
		// gelegentlich miauen, wenn jemand in der Nähe ist und er etwas will
		if (a.allein() && this.spielerNah(ort) && this.t - this.letzterMiau > 14 + Math.random() * 20 && (s.zu === 'sitz' || s.zu === 'geh')) { this.letzterMiau = this.t; this.melde(Math.min(...s.b) < 25 ? 'm1' : 'm0'); }
		for (const p of this.teilchen) { if (p.t <= 0) continue; p.t -= dt; p.sp.position.y += dt * (p.flocke ? 0.25 : 0.5); p.sp.position.x += Math.sin(p.t * 7 + p.w) * dt * 0.15; p.sp.material.opacity = Math.min(1, p.t * 1.6); if (p.t <= 0) p.sp.visible = false; }
	}
	spielerNah(ort) { const p = this.api.ich.pos; return Math.hypot(p.x - ort.x, p.z - ort.z) < 9; }
	zeige(art, nah, ort) {
		const T = this.ton;
		if (art === 'm0') T.miau(nah, 0); else if (art === 'm1') T.miau(nah, 1); else if (art === 'm2') T.miau(nah, 2); else if (art === 'g') T.gurr(nah); else if (art === 'n') T.napf(nah); else if (art === 'd') T.dose(Math.max(nah, 0.35)); else if (art === 's') T.gurr(nah * 0.7);
		else if (art === 'satt') { T.miau(nah * 0.6, 0); if (this.imModus) this.api.kurzTipp('Der Kater ist satt.', 1500); }
		else if (art[0] === 'S') { T.strich(nah); this.streue(ort, art[1] === '2' ? 3 : 1, false); } else if (art[0] === 'K') { T.strich(nah * 1.4); this.streue(ort, art[1] === '2' ? 4 : 2, true); }
		else if (art[0] === 'P') { T.hui(nah); if (art[1] !== '0') T.gurr(nah * 0.8); } else if (art === 'G') { T.glueck(nah); this.streue(ort, 8, false); if (Math.hypot(this.api.ich.pos.x - ort.x, this.api.ich.pos.z - ort.z) < 12) this.api.kurzTipp('Der Kater ist rundum glücklich!', 3200); }
	}
	streue(ort, zahl, flocke) { let n = 0; for (const p of this.teilchen) { if (p.t > 0 || n >= zahl) continue; n++; p.t = 1.2 + Math.random() * 0.6; p.w = Math.random() * 6; p.flocke = flocke; p.sp.material.map = flocke ? this.flockBild : this.herzBild; p.sp.scale.setScalar(flocke ? 0.09 : 0.13); p.sp.position.set(ort.x + (Math.random() - 0.5) * 0.3, ort.y + 0.3 + Math.random() * 0.15, ort.z + (Math.random() - 0.5) * 0.3); p.sp.visible = true; } }
}
