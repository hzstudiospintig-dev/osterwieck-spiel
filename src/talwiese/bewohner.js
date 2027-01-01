// HZ Untergrund: Bewohner des Labors (14.12.2026, Wunsch: „mehr los … ein, zwei Wissenschaftler, die immer an irgendwas arbeiten und
// Freunde sind … ein, zwei kleine Roboter, die manchmal etwas tollpatschig sind“). Bewusst einfache Figuren ohne Gespräche:
// - Dr. Flux und Prof. Ohm gehen im Labor von Arbeitsplatz zu Arbeitsplatz (löten, tippen, Tafel, Mikroskop, Reaktor, Ladestation),
//   treffen sich jede vierte Runde an der Kaffee-Ecke (reden, lachen, High five) und grüßen, wenn man nahe kommt.
// - Zwei Roboter (Bolt und Niete) üben auf dem Testfeld: fahren umher, drehen sich verwirrt, fallen um, stoßen an Pylon und Kollegen,
//   piepen. Sie verlassen das Testfeld NIE (Wunsch: nicht auf die Kartbahn, nicht auf Fahr- und Laufwege): Ihre Ziele liegen immer im
//   eigenen Rechteck des Felds, der Weg dazwischen ist eine Gerade, und jede berechnete Lage wird zusätzlich gegen das Feld geklemmt.
//   Prüfung: zonenTest() rechnet beliebig lange im Zeitraffer und zählt Verstöße gegen das Feld und gegen alle Sperrzonen.
// Alles hängt nur an der Uhrzeit (Date.now()): Jeder Mitspieler sieht dasselbe, ohne dass etwas übers Netz geht.
import * as THREE from 'three';
import { baueFigur, baueSchild } from '../figur.js';
import { Sammler, L } from './halle.js';
import { LABOR, HANGAR, BALL, SPIEL_NORD, SCHLEUSE_B } from './ausbau.js';
import { KARTHALLE, STRECKE } from './kartbahn.js';
import { rechteHand } from './pose.js';
import { nachAbstand } from './ton.js';

const PI = Math.PI, klemme = (v, a, b) => Math.max(a, Math.min(b, v)), weich = t => { t = klemme(t, 0, 1); return t * t * (3 - 2 * t); };
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const zuf = (a, b) => hash(a, b) / 4294967296;
const winkelZu = (von, nach, k) => von + Math.atan2(Math.sin(nach - von), Math.cos(nach - von)) * k;

// ---------- Roboter: Zonen ----------
const F = LABOR.feld, RAND_R = 0.6, MITTE_X = (F[0] + F[2]) / 2;
// Jeder Roboter hat seine Hälfte des Testfelds (mit Abstand zum Rand); dazwischen steht der Pylon in der Feldmitte
export const ROBO_ZONEN = [[F[0] + RAND_R, F[1] + RAND_R, MITTE_X - RAND_R, F[3] - RAND_R], [MITTE_X + RAND_R, F[1] + RAND_R, F[2] - RAND_R, F[3] - RAND_R]];
const PYLONE = [[-86, -27], [-74, -19]]; // je einer in jeder Hälfte (ausbau.js)
// Sperrzonen (Hallen-Koordinaten): alles, wo gefahren oder gelaufen wird. Rechtecke [x0, z0, x1, z1, Name]; dazu die Kartbahn als Band.
export const SPERRZONEN = [
	[-60, -32, 60, 32, 'Zentrale'], [-56, 32, -40, 56, 'Nordgang'], [-56, -56, -40, -32, 'Südgang'], [KARTHALLE.x0, KARTHALLE.z0, KARTHALLE.x1, KARTHALLE.z1, 'Kartbahn-Halle'],
	[-60, -126, 50, -56, 'Stunthalle'], [HANGAR.x0, HANGAR.z0, -56, HANGAR.z1, 'Hangar'], [BALL.x0, BALL.z0, BALL.x1, BALL.z1, 'Ball-Arena'],
	[SPIEL_NORD.x0, SPIEL_NORD.z0, SPIEL_NORD.x1, SPIEL_NORD.z1, 'Spielhalle Nord'], [SCHLEUSE_B.x0, SCHLEUSE_B.z0, SCHLEUSE_B.x1, SCHLEUSE_B.z1 + 3, 'Schleuse B'],
	[-39.6, 36, -14, 54, 'Kino'], [-39.6, -54, -18, -36, 'Tresor'],
	// im Labor selbst: der Rundweg der Wissenschaftler (Streifen rund ums Testfeld)
	[LABOR.x0, LABOR.z0, LABOR.x1, F[1] - 0.05, 'Labor Süd-Gang'], [LABOR.x0, F[3] + 0.05, LABOR.x1, LABOR.z1, 'Labor Nord-Gang'], [LABOR.x0, LABOR.z0, F[0] - 0.05, LABOR.z1, 'Labor West-Gang'], [F[2] + 0.05, LABOR.z0, LABOR.x1, LABOR.z1, 'Labor Ost-Gang']];
// Punkt im Vieleck (Strahl-Verfahren); p = [[x, z], …]
function imVieleck(x, z, p) { let drin = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, az] = p[i], [bx, bz] = p[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) drin = !drin; } return drin; }
// Kartbahn: Fahrbahn = zwischen linkem und rechtem Rand (beide geschlossene Linien)
export function aufKartbahn(x, z) { return imVieleck(x, z, STRECKE.links) !== imVieleck(x, z, STRECKE.rechts); }
// Name der Sperrzone, in der der Punkt liegt (null = keine)
export function sperrzone(x, z) {
	if (aufKartbahn(x, z)) return 'Kartbahn';
	for (const s of SPERRZONEN) if (x > s[0] && x < s[2] && z > s[1] && z < s[3]) return s[4];
	return null;
}
const imFeld = (i, x, z) => { const r = ROBO_ZONEN[i]; return x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]; };

// ---------- Roboter: Lage als reine Funktion der Zeit ----------
const RL = 9;            // Sekunden je Abschnitt: 5 fahren, 4 Unsinn machen
function roboZiel(i, n) {
	const r = ROBO_ZONEN[i], art = hash(n * 7 + 3, i + 40) % 9;
	if (hash(n, 99) % 7 === 0) return { x: i ? r[0] + 0.05 : r[2] - 0.05, z: -23 + (i ? 0.25 : -0.25), art: 'kollege' };            // beide zur Mittellinie: Zusammenstoß
	if (art === 5) { const p = PYLONE[i]; return { x: p[0] + (i ? 0.62 : -0.62), z: p[1], art: 'pylon', px: p[0], pz: p[1] }; }       // gegen den Pylon
	return { x: r[0] + zuf(n, i * 2 + 1) * (r[2] - r[0]), z: r[1] + zuf(n, i * 2 + 2) * (r[3] - r[1]), art: ['schauen', 'kreisel', 'umfallen', 'winken', 'stolpern', 'pylon', 'tanzen', 'gruessen', 'umfallen'][art] };
}
// Lage des Roboters i zur Zeit t (Sekunden): { x, z, r (Richtung), kipp (nach vorn), roll, arm, kopf, piep, art, u }
export function roboLage(i, t) {
	const n = Math.floor(t / RL), u = t - n * RL, a = roboZiel(i, n - 1), b = roboZiel(i, n), dx = b.x - a.x, dz = b.z - a.z, weg = Math.hypot(dx, dz);
	const L0 = { x: a.x, z: a.z, r: Math.atan2(dx, dz) || 0, kipp: 0, roll: 0, arm: 0, kopf: 0, piep: 0, art: b.art, u, hoch: 0 };
	// fahren (0…5 s): anfahren, rollen, bremsen; „stolpern“ hält in der Mitte kurz an und wackelt
	let f = weich(u / 5);
	if (b.art === 'stolpern' && weg > 2) { // nach 2,2 s kurz hängen bleiben (0,9 s wackeln), dann den Rest etwas schneller
		const tau = u < 2.2 ? u : u < 3.1 ? 2.2 : 2.2 + (u - 3.1) * 2.8 / 1.9, s = klemme((u - 2.2) / 0.9, 0, 1); f = weich(tau / 5);
		if (u >= 2.2 && u < 3.1) { L0.kipp = Math.sin(s * PI * 3) * 0.5 * (1 - s); L0.arm = 1; L0.piep = u < 2.4 ? 2 : 0; }
	}
	L0.x = a.x + dx * f; L0.z = a.z + dz * f;
	if (u < 5) { L0.roll = Math.sin(u * 9) * 0.03; return L0; }
	// Unsinn am Ziel (5…9 s)
	const v = u - 5; L0.x = b.x; L0.z = b.z;
	if (b.art === 'kreisel') { L0.r += weich(v / 3) * PI * 4; L0.arm = v < 3 ? 0.6 : 0; L0.piep = v < 0.2 ? 1 : 0; }
	else if (b.art === 'umfallen' || b.art === 'kollege' || b.art === 'pylon') {
		// anstoßen bzw. einfach so: nach hinten bzw. vorn kippen, liegen und zappeln, wieder aufrichten
		const rueck = b.art !== 'umfallen', stoss = rueck ? Math.max(0, 1 - v / 0.25) : 0;
		const liegt = v < 0.45 ? weich(v / 0.45) : v < 2.6 ? 1 : 1 - weich((v - 2.6) / 1.0);
		L0.kipp = (rueck ? -1 : 1) * liegt * 1.45; L0.arm = v > 0.4 && v < 2.6 ? 1 : 0; L0.hoch = liegt * 0.1;
		if (rueck) { const ab = (1 - stoss) * (1 - weich((v - 2.9) / 1.0)) * 0.35; L0.x -= Math.sin(L0.r) * ab; L0.z -= Math.cos(L0.r) * ab; } // prallt zurück und rollt beim Aufstehen wieder an seinen Platz
		L0.piep = v < 0.15 ? 3 : v > 2.6 && v < 2.75 ? 1 : 0;
	}
	else if (b.art === 'winken') { L0.arm = 0.8; L0.kopf = Math.sin(v * 3) * 0.6; L0.piep = v < 0.2 ? 1 : 0; }
	else if (b.art === 'tanzen') { L0.roll = Math.sin(v * 7) * 0.22; L0.r += Math.sin(v * 3.5) * 0.5; L0.arm = 0.5; }
	else if (b.art === 'gruessen') { L0.kopf = 9; L0.arm = v < 2 ? 0.7 : 0; L0.piep = v < 0.2 ? 1 : 0; } // kopf = 9: zur Kamera schauen
	else L0.kopf = Math.sin(v * 1.6) * 1.1; // schauen
	// letzte Sicherung: niemals außerhalb der eigenen Feldhälfte
	const z = ROBO_ZONEN[i]; L0.x = klemme(L0.x, z[0], z[2]); L0.z = klemme(L0.z, z[1], z[3]);
	return L0;
}
// Prüfung im Zeitraffer (Wunsch: Roboter dürfen nie auf Kartbahn, Fahr- und Laufwege): Sekunden, Schritt, Startzeit
export function zonenTest(sekunden = 600, schritt = 0.05, start = Date.now() / 1000) {
	const aus = { schritte: 0, verstoesse: 0, ausserFeld: 0, zonen: {}, rahmen: [[1e9, 1e9, -1e9, -1e9], [1e9, 1e9, -1e9, -1e9]], arten: {} };
	for (let t = start; t < start + sekunden; t += schritt) for (let i = 0; i < 2; i++) {
		const p = roboLage(i, t), z = sperrzone(p.x, p.z), r = aus.rahmen[i]; aus.schritte++;
		r[0] = Math.min(r[0], p.x); r[1] = Math.min(r[1], p.z); r[2] = Math.max(r[2], p.x); r[3] = Math.max(r[3], p.z);
		if (z) { aus.verstoesse++; aus.zonen[z] = (aus.zonen[z] || 0) + 1; }
		if (!imFeld(i, p.x, p.z)) aus.ausserFeld++;
		aus.arten[p.art] = (aus.arten[p.art] || 0) + 1;
	}
	return aus;
}

// ---------- Wissenschaftler: Weg rund ums Testfeld ----------
const RW = LABOR.rundweg, RB = RW[2] - RW[0], RH = RW[3] - RW[1], UMFANG = 2 * (RB + RH);
function rundPunkt(s) { s = ((s % UMFANG) + UMFANG) % UMFANG; if (s < RB) return [RW[0] + s, RW[1]]; s -= RB; if (s < RH) return [RW[2], RW[1] + s]; s -= RH; if (s < RB) return [RW[2] - s, RW[3]]; s -= RB; return [RW[0], RW[3] - s]; }
function rundLage(x, z) { // nächster Punkt auf dem Rundweg als Bogenlänge
	const cx = klemme(x, RW[0], RW[2]), cz = klemme(z, RW[1], RW[3]), d = [cz - RW[1], RW[2] - cx, RW[3] - cz, cx - RW[0]], k = d.indexOf(Math.min(...d));
	return k === 0 ? cx - RW[0] : k === 1 ? RB + cz - RW[1] : k === 2 ? RB + RH + RW[2] - cx : 2 * RB + RH + RW[3] - cz;
}
const SL = 34;           // Sekunden je Abschnitt eines Wissenschaftlers
const TREFF = [{ x: LABOR.treff.x + 0.1, z: LABOR.treff.z + 0.5, r: 2.2, art: 'kaffee', name: 'Kaffee' }, { x: LABOR.treff.x + 1.3, z: LABOR.treff.z - 0.4, r: 2.2 - PI, art: 'kaffee', name: 'Kaffee' }];
function forscherZiel(i, n) {
	if (n % 4 === 3) return TREFF[i];
	const S = LABOR.stationen; let k = hash(n, 7) % S.length; if (i) k = (k + 1 + hash(n, 8) % (S.length - 1)) % S.length; // nie beide am selben Platz
	return S[k];
}
// Lage des Wissenschaftlers i zur Zeit t: { x, z, r, tempo, art (Tätigkeit, '' = unterwegs), v (Sekunden am Platz), n }
export function forscherLage(i, t) {
	const n = Math.floor(t / SL), u = t - n * SL, a = forscherZiel(i, n - 1), b = forscherZiel(i, n);
	if (a === b) return { x: b.x, z: b.z, r: b.r, tempo: 0, art: b.art, v: u + SL, n };
	const sa = rundLage(a.x, a.z), sb = rundLage(b.x, b.z), pa = rundPunkt(sa), pb = rundPunkt(sb);
	let ds = sb - sa; if (ds > UMFANG / 2) ds -= UMFANG; if (ds < -UMFANG / 2) ds += UMFANG;
	const l1 = Math.hypot(pa[0] - a.x, pa[1] - a.z), l2 = Math.abs(ds), l3 = Math.hypot(b.x - pb[0], b.z - pb[1]), weg = l1 + l2 + l3, tempo = klemme(weg / 12, 1.25, 3.3), dauer = weg / tempo;
	if (u >= dauer) return { x: b.x, z: b.z, r: b.r, tempo: 0, art: b.art, v: u - dauer, n };
	const ort = d => { if (d < l1) { const k = l1 ? d / l1 : 1; return [a.x + (pa[0] - a.x) * k, a.z + (pa[1] - a.z) * k]; } if (d < l1 + l2) return rundPunkt(sa + Math.sign(ds) * (d - l1)); const k = l3 ? (d - l1 - l2) / l3 : 1; return [pb[0] + (b.x - pb[0]) * k, pb[1] + (b.z - pb[1]) * k]; };
	// sanft anlaufen und abbremsen (weiche Stufe über den ganzen Weg)
	const k = u / dauer, d = weg * k * k * (3 - 2 * k), p = ort(klemme(d, 0, weg)), q = ort(klemme(d + 0.4, 0, weg));
	return { x: p[0], z: p[1], r: Math.atan2(q[0] - p[0], q[1] - p[1]) || b.r, tempo: Math.max(0.5, tempo * 6 * k * (1 - k)), art: '', v: 0, n };
}

const SPRUECHE = { arbeit: ['Hm …', 'Interessant!', 'Fast …', 'Heureka!', 'Nochmal messen.', 'Wo ist der Schraubenzieher?', '42?', 'Das hält.'], kaffee: ['Kaffee?', 'Hast du das gesehen?', 'Haha!', 'Gute Idee!', 'Die Roboter wieder …', 'High five!'], gruss: ['Hallo!', 'Na, auch hier unten?', 'Nichts anfassen, bitte!', 'Willkommen im Labor!'] };
function blase() { // Sprechblase als Bild über dem Kopf
	const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.scale.set(2.2, 0.55, 1); s.visible = false; s.renderOrder = 9;
	let alt = '';
	s.userData.sage = text => { if (text === alt) return; alt = text; x.clearRect(0, 0, 512, 128); x.font = '600 44px system-ui, "Segoe UI", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const b = Math.min(500, x.measureText(text).width + 50); x.fillStyle = 'rgba(250,250,246,0.94)'; x.beginPath(); x.roundRect((512 - b) / 2, 10, b, 92, 30); x.fill(); x.beginPath(); x.moveTo(240, 100); x.lineTo(256, 124); x.lineTo(276, 100); x.fill(); x.fillStyle = '#15171a'; x.fillText(text, 256, 58, 470); tex.needsUpdate = true; };
	return s;
}

// kleiner Roboter: Rumpf auf zwei Rädern, Kuppelkopf mit Leuchtaugen, Antenne, zwei Arme
function baueRoboter(stoffe, farbe) {
	const g = new THREE.Group(), teil = bau => { const t = new THREE.Group(), s = new Sammler(); bau(s); s.baue(t, stoffe); return t; }; g.rotation.order = 'YXZ';
	const kipp = new THREE.Group(); g.add(kipp); // kippt um die Radachse
	kipp.add(teil(s => {
		s.zyl('metall', 0xdcdad4, 0, 0.42, 0, 0.22, 0.27, 0.46, 14); s.zyl('metall', farbe, 0, 0.2, 0, 0.27, 0.24, 0.1, 14); s.box('metall', 0x1a1b1d, 0, 0.44, 0.215, 0.2, 0.14, 0.03); s.box('leucht', L(0x7dffa0, 2), 0, 0.44, 0.232, 0.14, 0.03, 0.01);
		for (const sx of [-1, 1]) { s.zyl('matt', 0x09090a, sx * 0.27, 0.13, 0, 0.13, 0.13, 0.08, 14, 0, 0, PI / 2); s.zyl('metall', farbe, sx * 0.315, 0.13, 0, 0.06, 0.06, 0.02, 10, 0, 0, PI / 2); }
		s.kugel('matt', 0x09090a, 0, 0.05, -0.2, 0.05); // Stützrad hinten
	}));
	const kopf = teil(s => {
		s.kugel('metall', 0xdcdad4, 0, 0.05, 0, 0.2, 1, 0.8, 1, 14); s.zyl('metall', 0x2c2e31, 0, -0.04, 0, 0.12, 0.14, 0.08, 12); s.box('metall', 0x0b0b0c, 0, 0.06, 0.15, 0.26, 0.1, 0.1);
		for (const sx of [-1, 1]) s.zyl('leucht', L(0x9fe8ff, 2.6), sx * 0.065, 0.06, 0.202, 0.035, 0.035, 0.01, 12, PI / 2);
		s.rohr('metall', 0x8d949d, [0.08, 0.18, -0.04], [0.1, 0.42, -0.06], 0.008, 4); s.kugel('blinkB', L(0xff5a48, 2.4), 0.1, 0.44, -0.06, 0.03);
	}); kopf.position.y = 0.74; kipp.add(kopf);
	const arme = [-1, 1].map(sx => { const a = teil(s => { s.rohr('metall', 0x8d949d, [0, 0, 0], [0, -0.24, 0.04], 0.022, 6); s.kugel('metall', farbe, 0, -0.27, 0.05, 0.045); s.kugel('metall', 0x2c2e31, 0, 0, 0, 0.04); }); a.position.set(sx * 0.26, 0.56, 0); kipp.add(a); return a; });
	return { g, kipp, kopf, arme };
}

export class Bewohner {
	constructor(T) {
		this.T = T; this.S = T.spiele; this.U = T.unterwelt;
		const g = this.gruppe = new THREE.Group(); g.name = 'bewohner'; this.S.gruppe.add(g);
		// Wissenschaftler: zwei Figuren im weißen Kittel (Bademantel-Schnitt in Weiß)
		const looks = [
			{ groesse: '185', statur: 'schlaks', haut: 'hell', frisur: 'halbglatze', haar: 'grau', bart: 'schnauzer', brille: 'rund', oberteil: 'bademantel', oberteilFarbe: 'weiss', oberteilFarbe2: 'hellblau', hose: 'chino', hosenFarbe: 'anthrazit', schuhe: 'halbschuh', schuhFarbe: 'braun' },
			{ groesse: '170', statur: 'mollig', haut: 'gebraeunt', frisur: 'locken', haar: 'rot', bart: 'keiner', brille: 'horn', oberteil: 'bademantel', oberteilFarbe: 'weiss', oberteilFarbe2: 'mint', hose: 'jeans', hosenFarbe: 'jeans', schuhe: 'sneaker', schuhFarbe: 'gruen', handgelenk: 'uhr' }];
		this.forscher = looks.map((look, i) => {
			const f = baueFigur(look, { fein: false }), name = ['Dr. Flux', 'Prof. Ohm'][i];
			f.gruppe.traverse(o => { if (o.isMesh) { o.castShadow = false; if (o.userData.fleck) o.visible = true; } });
			const schild = baueSchild(name); schild.position.y = f.groesse + 0.3; schild.material.depthTest = true; f.gruppe.add(schild);
			const bl = blase(); bl.position.y = f.groesse + 0.75; f.gruppe.add(bl);
			// Becher für die Kaffee-Ecke (an der rechten Hand, sonst unsichtbar)
			const becher = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.09, 10), new THREE.MeshStandardMaterial({ color: i ? 0x2f5d50 : 0xb5292f, roughness: 0.6 })); becher.position.set(0, -0.3, 0.05); becher.visible = false; rechteHand(f).add(becher);
			g.add(f.gruppe);
			return { i, f, name, bl, becher, r: 0, gruss: 0, spruch: '', spruchBis: 0 };
		});
		// Funken der Lötstation (ein Leuchtpunkt)
		this.funke = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffc070, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.funke.scale.setScalar(0.12); this.funke.position.set(-90.6, 1.24, LABOR.z1 - 0.72); this.funke.visible = false; g.add(this.funke);
		// Roboter
		const stoffe = { metall: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3 }), matt: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), leucht: new THREE.MeshBasicMaterial({ vertexColors: true }), blinkB: this.U.halle.stoffe.blinkB };
		this.roboter = [0xe07a1f, 0x2aa39a].map((farbe, i) => { const r = baueRoboter(stoffe, farbe); r.i = i; r.name = ['Bolt', 'Niete'][i]; r.piepAlt = 0; const schild = baueSchild(r.name); schild.scale.multiplyScalar(0.7); schild.position.y = 1.35; schild.material.depthTest = true; r.g.add(schild); g.add(r.g); return r; });
		this.mitte = { x: (LABOR.x0 + LABOR.x1) / 2, z: (LABOR.z0 + LABOR.z1) / 2 };
		this.zonenTest = zonenTest; this.roboLage = roboLage; this.forscherLage = forscherLage; this.sperrzone = sperrzone; // zum Prüfen: window.spiel.talwiese.bewohner
	}
	piep(art, laut) { // 1 = kurzer Piep, 2 = Schreck (zwei Töne), 3 = Rumms
		const t = this.T.ton; if (laut < 0.03) return;
		if (art === 3) { t.klonk(0.5 * laut); t.fang(false); } else if (art === 2) { t.ping(0.5 * laut); t.fang(false); } else t.ping(0.4 * laut);
	}
	update(dt) {
		const T = this.T, kam = T.api.camera.position, [kx, kz] = this.U.lokal(kam.x, kam.z), nah = this.U.gruppe.visible && kam.y < -15 && Math.hypot(kx - this.mitte.x, kz - this.mitte.z) < 80;
		this.gruppe.visible = nah; if (!nah) return;
		const t = Date.now() / 1000, laut = nachAbstand(Math.hypot(kx - this.mitte.x, kz - this.mitte.z), 34);
		const ich = this.S.lokalP(T.api.ich.pos), ichDa = T.api.ich.pos.y < -15;
		// ---- Wissenschaftler ----
		for (const w of this.forscher) {
			const p = forscherLage(w.i, t), f = w.f, G = f.gelenke, g = f.gruppe;
			g.position.set(p.x, 0, p.z);
			const zuMir = ichDa && Math.hypot(ich.x - p.x, ich.z - p.z) < 3.2 && Math.abs(ich.y) < 1.5 && p.tempo === 0;
			w.gruss += ((zuMir ? 1 : 0) - w.gruss) * Math.min(1, dt * 4);
			const soll = zuMir ? Math.atan2(ich.x - p.x, ich.z - p.z) : p.r; w.r = p.tempo ? p.r : winkelZu(w.r, soll, Math.min(1, dt * 5)); g.rotation.y = w.r;
			f.bewege(dt, p.tempo);
			w.becher.visible = p.art === 'kaffee';
			if (G && p.tempo === 0) this.haltung(w, p, t, G);
			// Sprechblase: beim Grüßen, an der Kaffee-Ecke, ab und zu bei der Arbeit
			let text = '';
			if (w.gruss > 0.5) text = SPRUECHE.gruss[hash(Math.floor(t / 20), w.i) % SPRUECHE.gruss.length];
			else if (p.art === 'kaffee') { const k = Math.floor(p.v / 3.2); if (k % 2 === w.i && p.v > 1) text = SPRUECHE.kaffee[hash(p.n * 31 + k, 5) % SPRUECHE.kaffee.length]; if (p.v > SL - 16 && p.v < SL - 13.5) text = 'High five!'; }
			else if (p.art && Math.floor(p.v / 2.8) % 4 === 1 + w.i) text = SPRUECHE.arbeit[hash(p.n * 17 + Math.floor(p.v / 2.8), w.i) % SPRUECHE.arbeit.length];
			w.bl.visible = !!text; if (text) w.bl.userData.sage(text);
		}
		{ const a = forscherLage(0, t), b = forscherLage(1, t), loetet = (a.art === 'loeten' && a.v > 0.8) || (b.art === 'loeten' && b.v > 0.8); this.funke.visible = loetet && Math.sin(t * 37) > 0.2; if (loetet) this.funke.scale.setScalar(0.08 + Math.random() * 0.1); }
		// ---- Roboter ----
		for (const r of this.roboter) {
			const p = roboLage(r.i, t);
			r.g.position.set(p.x, p.hoch, p.z); r.g.rotation.y = p.r; r.g.rotation.z = p.roll; r.kipp.rotation.x = p.kipp;
			r.kopf.rotation.y = p.kopf === 9 ? klemme(Math.atan2(kx - p.x, kz - p.z) - p.r, -1.4, 1.4) : p.kopf;
			r.arme.forEach((a, k) => { a.rotation.x = p.arm ? -1.6 * p.arm + Math.sin(t * 13 + k * 2 + r.i) * 0.7 * p.arm : Math.sin(t * 1.3 + k) * 0.08; });
			if (p.piep && p.piep !== r.piepAlt) this.piep(p.piep, laut);
			r.piepAlt = p.piep;
		}
	}
	// Arbeits-Haltungen (nach figur.bewege gesetzt): w = Wissenschaftler, p = Lage, G = Gelenke
	haltung(w, p, t, G) {
		const re = G.arme.find(a => a.seite < 0), li = G.arme.find(a => a.seite > 0), v = p.v, s = Math.sin, gr = w.gruss;
		const arm = (a, sx, ex, sz = 0) => { a.schulter.rotation.x = sx; a.ellbogen.rotation.x = ex; a.schulter.rotation.z = a.seite * 0.07 + sz; };
		if (p.art === 'loeten') { G.ober.rotation.x = 0.38; arm(re, -0.75 + s(t * 9) * 0.03, -0.9); arm(li, -0.6, -1.1); }
		else if (p.art === 'tippen') { G.ober.rotation.x = 0.12; arm(re, -0.55, -1.15 + s(t * 14) * 0.1); arm(li, -0.55, -1.15 + s(t * 14 + 2) * 0.1); }
		else if (p.art === 'tablet') { G.ober.rotation.x = 0.1; arm(li, -0.5, -1.5); arm(re, -0.6 + s(t * 5) * 0.08, -1.3 + s(t * 7) * 0.15); }
		else if (p.art === 'schreiben') { arm(re, -1.9 + s(t * 2.2) * 0.25, -0.5 + s(t * 6) * 0.2, -0.1 + s(t * 1.7) * 0.2); arm(li, 0, -0.12); }
		else if (p.art === 'schrauben') { // in die Hocke
			for (const b of G.beine) { b.huefte.rotation.x = -1.5; b.knie.rotation.x = 2.3; b.fuss.rotation.x = -0.5; } G.innen.position.y = -0.48 * (w.f.groesse / 1.8); G.ober.rotation.x = 0.35;
			arm(re, -1.0 + s(t * 8) * 0.06, -0.6, 0); arm(li, -0.9, -0.8);
		}
		else if (p.art === 'mikroskop') { G.ober.rotation.x = 0.5; arm(re, -0.5, -1.3); arm(li, -0.5, -1.3); }
		else if (p.art === 'kaffee') {
			const trinkt = (Math.floor(v / 4.3) + w.i) % 2 === 0 && (v % 4.3) < 1.6, five = v > SL - 16 && v < SL - 13.5, lacht = Math.floor(v / 3.2) % 3 === 2;
			if (five) { arm(re, -2.7, -0.2 + s(t * 20) * 0.05, -0.1); arm(li, 0, -0.12); }
			else { arm(re, trinkt ? -0.9 : -0.35, trinkt ? -2.1 : -1.3, trinkt ? 0.35 : 0); arm(li, lacht ? -0.5 + s(t * 6) * 0.3 : 0, lacht ? -1.0 : -0.12); G.ober.rotation.x = lacht ? -0.08 + s(t * 9) * 0.04 : 0; }
		}
		if (gr > 0.05) { arm(re, -2.6 * gr + re.schulter.rotation.x * (1 - gr), (-0.4 + s(t * 9) * 0.5) * gr + re.ellbogen.rotation.x * (1 - gr), -0.25 * gr); G.ober.rotation.x *= 1 - gr; } // winken
	}
}
