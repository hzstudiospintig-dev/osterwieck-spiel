// Die Spielfigur: aus einfachen Formen gebaut, damit jede Auswahl im Menü sichtbar wird.
// Blickrichtung der Figur ist +Z. Maße in Metern, Grundfigur ist 1,80 m groß.
// Auswahl und Farben: figur_optionen.js · Einzelteile (Augen, Brille, Hut, Schuhe, Muster, Kostüme): figur_teile.js
// Körper, Kleidung, Kopf, Haare und Hände: glatte Netze mit Gelenk-Gewichten (figur_leib.js, figur_koerper.js, Stand 01.01.2027)
// Stand 12.12.2026: mehr Detail (Schultern, Hände mit Fingern, Gesicht, Säume, Taschen) und Zubehör. Am Ende fasst verschmelze()
// alle Formen je Gelenk zu wenigen Teilen zusammen (rund 15–20 Zeichenaufrufe je Figur statt über 100).
// Feinheiten (einzelne Finger, Lider, Nasenflügel, Schnürung …) gibt es nur bei Bildqualität Hoch/Ultra (bzw. Auto am PC), siehe feinStandard().
import * as THREE from 'three';
import { OPTIONEN, STANDARD_LOOK, pruefeLook, farbwert } from './figur_optionen.js';
import { mat, sonderMat, kugel, kiste, rohr, setz, band, toene, mische, musterMat, lagerAn, lagerAus, verschmelze,
	baueAugen, baueKamm, baueZwirbel, baueBrille, baueHut, baueSchuh, KOSTUEM, baueBanane, baueDino } from './figur_teile.js';
import { Z, faerbe, geometrie, reliefPatch, GLATT } from './figur_koerper.js';
import { A_ARM, A_BEIN, HOSE_KURZ, HAND_H, H_EGO_HAND, rumpfMasse, koerper, koerperSchritte, musterGeometrie, weste, westeSchritte, egoArm, egoBeine, kopfForm, kopfSchritte, halsForm, handForm, handSchritte } from './figur_leib.js';

export { OPTIONEN, STANDARD_LOOK, pruefeLook };

// Körperbau je Statur: dick = Arme/Beine, breit/tief = Rumpf, kopf = Kopfbreite, schulter/taille = Rumpfbreite oben/unten (V-Form)
const STATUR = {
	normal: { dick: 1, breit: 1, tief: 1, becken: 1, saum: 1, huefte: 1, kopf: 0.95, bauch: false, schulter: 1.04, taille: 0.95 },
	schmal: { dick: 0.88, breit: 0.9, tief: 0.92, becken: 0.92, saum: 0.92, huefte: 0.95, kopf: 0.93, bauch: false, schulter: 1.0, taille: 0.95 },
	sportlich: { dick: 1.1, breit: 1.06, tief: 1.0, becken: 0.96, saum: 0.95, huefte: 1, kopf: 0.95, bauch: false, schulter: 1.14, taille: 0.9 },
	kraeftig: { dick: 1.2, breit: 1.15, tief: 1.12, becken: 1.08, saum: 1.12, huefte: 1.06, kopf: 1.0, bauch: false, schulter: 1.05, taille: 1.0 },
	mollig: { dick: 1.2, breit: 1.28, tief: 1.3, becken: 1.25, saum: 1.42, huefte: 1.12, kopf: 1.04, bauch: true, schulter: 1.0, taille: 1.03 },
	schlaks: { dick: 0.8, breit: 0.84, tief: 0.86, becken: 0.86, saum: 0.86, huefte: 0.9, kopf: 0.9, bauch: false, schulter: 1.0, taille: 0.96 },
};
const AERMEL = { tshirt: 'kurz', trikot: 'kurz', warnweste: 'kurz', hawaii: 'kurz', polo: 'kurz', unterhemd: 'ohne' }; // alles andere: lang
const GEMUSTERT = ['jacke', 'trikot', 'hemd', 'bademantel', 'hawaii', 'unterhemd', 'lederjacke', 'weste', 'hemduni', 'polo', 'sakko', 'trainingsjacke'];
const AERMEL_MUSTER = ['hemd', 'bademantel', 'hawaii', 'unterhemd']; // hier tragen auch die Ärmel das Flächenmuster
const WEIT = { bademantel: 1.22, jacke: 1.08, lederjacke: 1.1, sakko: 1.06, trainingsjacke: 1.06 }; // weitere Ärmel
const HUT_DECKT = ['cap', 'caprueck', 'muetze', 'beanie', 'bucket', 'schieber', 'hut', 'cowboy', 'bauhelm', 'kochmuetze'];
const HUT_BREIT = ['bucket', 'hut', 'cowboy', 'bauhelm', 'krone', 'kochmuetze', 'partyhut', 'schief']; // Kopfhörer passen nicht darüber → um den Hals
const WEITE_HOSE = { jeans: 1, chino: 0.95, cargo: 1.07, baggy: 1.18, schlag: 0.93, jogging: 1.04 };

const zyl = (rOben, rUnten, hoch, material, seiten = 10) => new THREE.Mesh(new THREE.CylinderGeometry(rOben, rUnten, hoch, seiten), material);
const gelenk = g => { g.userData.gelenk = true; return g; }; // Gruppe, die sich bewegt oder ein-/ausgeblendet wird (bleibt beim Zusammenfassen stehen)
const GANZ = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5); // Sichtprüfung: weit genug für jede Haltung

// Detailstufe nach Bildqualität (Einstellung „qualitaet“ bzw. ?q=): 2 = Hoch/Ultra, 1 = Mittel, 0 = Minimal/Niedrig (nichts fehlt, nur gröber);
// „Auto“ zählt am PC als Hoch, am Handy als Mittel. Gilt beim Bauen der Figur; die Vorschau im Menü baut immer fein.
export function stufeStandard() {
	try {
		let q = new URLSearchParams(location.search).get('q');
		if (!q) q = JSON.parse(localStorage.getItem('osterwieck-spiel-einstellungen') || 'null')?.qualitaet;
		if (q === 'hoch' || q === 'ultra') return 2;
		if (q === 'mittel') return 1;
		if (q === 'minimal' || q === 'niedrig') return 0;
		return matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch') ? 1 : 2;
	} catch { return 2; }
}
export const feinStandard = () => stufeStandard() > 1;

// Erster Bau ohne Ruckeln: Sind die feinen Netze einer Variante noch nicht berechnet, steht die Figur zuerst in Stufe 0 da; die feinen Netze
// entstehen danach Schritt für Schritt über mehrere Bilder (je Bild höchstens ein paar ms) und werden dann eingesetzt. Gleiche Varianten teilen sie.
const FERTIG = new Set(), WARTE = [];
let laeuft = false;
function plane(job) { WARTE.push(job); if (!laeuft) { laeuft = true; setTimeout(arbeite, 50); } }
function arbeite() {
	const t0 = performance.now();
	while (WARTE.length && performance.now() - t0 < 5) {
		try { if (WARTE[0].next().done) WARTE.shift(); } catch (e) { console.warn('Figur nachrüsten:', e); WARTE.shift(); }
	}
	if (WARTE.length) setTimeout(arbeite, 16); else laeuft = false;
}

// Baut eine Figur nach der Auswahl. opt.fein = feine Details erzwingen/abschalten, opt.stufe = 0/1/2 (sonst nach Bildqualität).
// Die volle Netzstufe 2 (≈ 30.000 Dreiecke) gibt es nur ohne opt.fein (eigene Figur, Mitspieler) oder mit opt.stufe: 2. Aufrufer mit fein
// (NPCs, Menü-Vorschau) bekommen höchstens Stufe 1 (halb so viele Dreiecke, doppelt so schnell gebaut).
// opt.sofort: nicht in Häppchen, sondern gleich fertig bauen (Standbilder, Prüfungen).
// Rückgabe: { gruppe, bewege(dt, tempo), sitze, sitzeMoto, sitzeAuf, klettere, kopfAus, augeLokal, groesse, look, gelenke }
export function baueFigur(lookRoh, opt = {}) {
	lagerAn();
	const s = stufeStandard(), stufe = opt.stufe ?? (opt.fein === undefined ? s : opt.fein ? 1 : Math.min(1, s));
	try { return baue(pruefeLook(lookRoh), stufe, opt.fein ?? stufe > 1, opt); } finally { lagerAus(); }
}

function baue(look, stufe, fein, opt) {
	const st = STATUR[look.statur], dick = st.dick, breit = st.breit;
	const kost = look.kostuem !== 'keins' ? look.kostuem : null;
	const hautFarbe = farbwert('haut', look.haut), haarFarbe = farbwert('haar', look.haar);
	const haut = mat(hautFarbe, 0.62), haar = mat(haarFarbe, 0.55), stoppelFarbe = mische(hautFarbe, haarFarbe, 0.62);

	// Oberteil: glatter Stoff + (je nach Art) gemalter Stoff für den Rumpf
	const art = kost ? 'kostuem' : look.oberteil;
	const variante = [look.statur, art, look.hose, look.frisur, look.hut, look.bart, kost, stufe].join('|');
	const start = !stufe || opt.sofort || FERTIG.has(variante) ? stufe : 0; // Stufe, in der die Netze jetzt gebaut werden
	const nachher = []; // Funktionen, die nach dem Nachrüsten die Netze tauschen
	const stoffFarbe = kost ? KOSTUEM[kost].farbe : farbwert('oberteilFarbe', look.oberteilFarbe);
	const zweitFarbe = farbwert('oberteilFarbe2', look.oberteilFarbe2);
	const rau = art === 'lederjacke' ? 0.5 : 0.95;
	const glatt = mat(stoffFarbe, rau), dunkler = mat(toene(stoffFarbe, 0.7), rau), zweit = mat(zweitFarbe, 0.95);
	const gemustert = GEMUSTERT.includes(art);
	const rumpfMat = gemustert ? musterMat(art, stoffFarbe, hautFarbe, false, rau, zweitFarbe) : glatt;
	const flaechenMat = AERMEL_MUSTER.includes(art) ? musterMat(art, stoffFarbe, hautFarbe, true) : glatt; // Flächen ohne Knopfleiste (Bauch, Saum, Kragen)
	const aermelMat = art === 'weste' ? zweit : flaechenMat; // unter der Steppweste schaut ein Pulli in der Zweitfarbe heraus
	const aermel = kost ? 'lang' : (AERMEL[art] || 'lang');

	// Hose
	const beinFarbe = kost ? KOSTUEM[kost].beine : null;
	const hoseArt = beinFarbe != null ? 'kostuem' : look.hose;
	const hoseFarbe = beinFarbe ?? farbwert('hosenFarbe', look.hosenFarbe);
	const hoseDunkel = mat(toene(hoseFarbe, 0.85), 0.9);
	const kurzLang = HOSE_KURZ[hoseArt]; // Länge des kurzen Hosenbeins oder nichts

	// Maße des Rumpfs (figur_leib.js): Alles, was auf ihm liegt (Taschen, Kette, Gurte), rechnet mit denselben Formeln wie sein Netz.
	const M = rumpfMasse(st, art), zu = art === 'warnweste' ? 0.007 : 0;
	const halb = y => M.halb(y) + zu, vorn = y => M.vorn(y) + zu, hinten = y => M.hinten(y) + zu;
	const quer = (x, y) => { const W = halb(y); return W > Math.abs(x) ? Math.pow(1 - Math.pow(Math.abs(x) / W, 2.6), 1 / 2.6) : 0; };
	const flaeche = (x, y) => vorn(y) * quer(x, y);    // Vorderseite des Rumpfs an der Stelle (x, y)
	const rueck = (x, y) => hinten(y) * quer(x, y);    // Rückseite

	const innen = new THREE.Group(); // wird auf die Körpergröße skaliert

	// Hals + Kopf
	const hals = gelenk(new THREE.Group()); innen.add(hals); // eigene Gruppe: wird in der Ego-Sicht ausgeblendet
	const farben = [hautFarbe, stoffFarbe, art === 'weste' ? zweitFarbe : stoffFarbe, hoseFarbe, toene(stoffFarbe, 0.7), mische(hautFarbe, 0xa8464a, 0.36), haarFarbe, stoppelFarbe, hoseDunkel.color.getHex(), 0xe9e9e9, toene(haarFarbe, 0.72)];
	const glatteForm = bau => { // bau(stufe) → geteilte Form
		const geo = s => { const b = bau(s); return geometrie(b, faerbe(b, farben)); };
		const m = new THREE.Mesh(geo(start), GLATT); m.userData.fest = true; nachher.push(s => { m.geometry.dispose(); m.geometry = geo(s); }); return m;
	};
	hals.add(glatteForm(s => halsForm(s, dick)));
	const kopf = gelenk(new THREE.Group()); kopf.position.y = 1.655; innen.add(kopf);
	const sx = st.kopf;
	const kopfP = { frisur: kost === 'dino' ? 'glatze' : look.frisur, deckt: HUT_DECKT.includes(look.hut), bart: look.bart, kostuem: kost };
	kopf.add(glatteForm(s => kopfForm(sx, kopfP, s)));
	baueAugen(kopf, { hautFarbe, augenFarbe: farbwert('augenFarbe', look.augenFarbe), fein });
	if (look.bart === 'zwirbel') baueZwirbel(kopf, haar);
	baueBrille(kopf, look.brille, sx);

	let schwanz = null, schale = null;
	const hoch = []; // Teile, die über den Kopf hinausragen: im Fahrzeug versteckt, sonst stecken sie im Dach
	if (kost === 'banane') {
		const b = baueBanane(innen, breit, st.bauch); // Gesicht schaut vorn aus der Schale
		schale = gelenk(b.schale); kopf.position.z = b.vor; hals.position.z = b.vor * 0.5;
	} else if (kost === 'dino') {
		schwanz = baueDino(innen, kopf, sx, breit, vorn, hinten); schwanz.userData.fest = true;
	} else {
		const kamm = look.frisur === 'iro' && !HUT_DECKT.includes(look.hut) ? baueKamm(kopf, haar) : null;
		const hut = baueHut(kopf, look.hut, farbwert('hutFarbe', look.hutFarbe), sx);
		if (kamm) hoch.push(gelenk(kamm));
		if (hut) hoch.push(gelenk(hut));
	}

	const zubFarbe = farbwert('zubehoerFarbe', look.zubehoerFarbe);
	// Besonderheiten je Oberteil
	const ring = (r, dicke, material, y, neig = 0, z = 0) => {
		const k = new THREE.Mesh(new THREE.TorusGeometry(r + M.off * 0.6 - 0.003, dicke, 8, fein ? 28 : 16), material);
		k.rotation.x = Math.PI / 2 - neig; k.scale.y = 0.9; k.position.set(0, y, z); innen.add(k); return k;
	};
	const kragenSpitzen = (material, gross = 1) => {
		for (const s of [1, -1]) { const sp = kiste(0.055 * gross, 0.012, 0.04 * gross, material); sp.position.set(s * 0.04 * gross, 1.468, 0.058); sp.rotation.set(0.75, 0, s * -0.35); innen.add(sp); }
	};
	const stehkragen = (farbe, hoehe = 0.07) => {
		const steh = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.072, hoehe, 12, 1, true), sonderMat('kragen|' + farbe, { color: farbe, roughness: rau, side: THREE.DoubleSide }));
		steh.position.y = 1.457 + hoehe / 2; innen.add(steh);
	};
	if (art === 'pullover') ring(0.058, 0.012, glatt, 1.484, 0.18, -0.004);
	else if (art === 'tshirt' || art === 'warnweste') ring(0.06, 0.01, dunkler, 1.468);
	else if (art === 'trikot') ring(0.06, 0.011, zweit, 1.468);
	else if (art === 'hoodie') {
		const kapuze = new THREE.Mesh(new THREE.SphereGeometry(0.125, fein ? 22 : 14, fein ? 16 : 10), glatt);
		kapuze.scale.set(1.08, 0.62, 0.62); kapuze.position.set(0, 1.462, -0.092); innen.add(kapuze);
		const rand = kugel(0.06, dunkler, 10, 6); rand.scale.set(1.25, 0.4, 0.45); innen.add(setz(rand, 0, 1.49, -0.128)); // Öffnung der Kapuze
		ring(0.075, 0.022, glatt, 1.475, 0.25, 0.005);
		const tasche = kiste(0.24, 0.11, 0.03, mat(toene(stoffFarbe, 0.9), 0.95));
		tasche.position.set(0, 1.07, vorn(1.07) - 0.001); innen.add(tasche);
		const kordel = mat(0xf2f2f2, 0.8);
		for (const x of [-0.03, 0.03]) {
			const k = zyl(0.005, 0.005, 0.13, kordel, 5); k.position.set(x, 1.39, vorn(1.39) + (st.bauch ? 0.02 : 0.01)); innen.add(k);
			if (fein) innen.add(setz(zyl(0.007, 0.007, 0.018, mat(0x8d939c, 0.5), 5), x, 1.318, vorn(1.39) + (st.bauch ? 0.02 : 0.01)));
		}
	} else if (art === 'jacke') stehkragen(toene(stoffFarbe, 0.7));
	else if (art === 'trainingsjacke') stehkragen(zweitFarbe, 0.06);
	else if (art === 'weste') { stehkragen(stoffFarbe, 0.075); ring(0.07, 0.014, dunkler, 1.535); }
	else if (art === 'lederjacke') {
		ring(0.064, 0.013, dunkler, 1.472); kragenSpitzen(dunkler, 1.35);
		if (fein) for (const s of [1, -1]) { const e = kiste(0.07, 0.01, 0.035, dunkler); e.rotation.z = s * -0.25; innen.add(setz(e, s * 0.13 * breit * st.schulter, 1.462, 0)); } // Schulterklappen
	} else if (art === 'hemd' || art === 'hawaii' || art === 'hemduni') {
		ring(0.058, 0.01, flaechenMat, 1.47); kragenSpitzen(art === 'hawaii' ? flaechenMat : mat(toene(stoffFarbe, 1.25), 0.95));
	} else if (art === 'polo') { ring(0.06, 0.011, zweit, 1.47); kragenSpitzen(zweit, 1.1); }
	else if (art === 'sakko') {
		const weiss = mat(0xf1f1ec, 0.9);
		ring(0.058, 0.011, weiss, 1.472); kragenSpitzen(weiss, 0.9);
		const knoten = kiste(0.026, 0.026, 0.016, zweit); innen.add(setz(knoten, 0, 1.452, flaeche(0, 1.452) + 0.004)); // Krawattenknoten
		if (fein) innen.add(setz(kiste(0.04, 0.012, 0.006, zweit), -0.085 * breit, 1.33, flaeche(-0.085 * breit, 1.33) + 0.002)); // Einstecktuch
	} else if (art === 'bademantel') {
		ring(0.07, 0.024, mat(toene(stoffFarbe, 1.3), 1), 1.47, 0.35, -0.012);
		const knoten = kiste(0.06, 0.045, 0.03, dunkler); knoten.position.set(0, 1.136, vorn(1.136) + 0.008); innen.add(knoten);
		for (const s of [1, -1]) { const ende = kiste(0.02, 0.12, 0.012, dunkler); ende.position.set(s * 0.022, 1.065, vorn(1.065) + 0.01); ende.rotation.z = s * 0.12; innen.add(ende); }
	}
	// Zubehör am Rumpf: Rücken (Rucksack, Turnbeutel, Umhang), Hals (Kette, Schal), Kopfhörer
	const zub = mat(zubFarbe, 0.85), zubDunkel = mat(toene(zubFarbe, 0.7), 0.85);
	let rueckG = null;
	const umhang = !kost && look.ruecken === 'umhang';
	const kammHoehe = x => { let a = 1.335, b = 1.5; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (halb(m) > Math.abs(x)) a = m; else b = m; } return a; }; // wo der Rumpf bei x oben endet
	const gurt = (x, radius, material, bisUnten = 1.1) => { // läuft vorn über die Brust, über die Schulter und hinten ein Stück hinunter
		const ab = radius + 0.004, oben = kammHoehe(x), pkt = [];
		for (const y of [bisUnten, 1.2, 1.3, 1.38, oben - 0.03]) pkt.push([x, y, Math.max(flaeche(x, y), 0.03) + ab]);
		pkt.push([x, oben + ab, 0]);
		for (const y of [oben - 0.04, 1.36]) pkt.push([x, y, -(Math.max(rueck(x, y), 0.03) + ab)]);
		return band(pkt, radius, material, 14, 4);
	};
	if (!kost && look.ruecken !== 'keiner') {
		rueckG = gelenk(new THREE.Group()); innen.add(rueckG);
		const zr = -hinten(1.24), gx = 0.1 * Math.min(breit, 1.1) * st.schulter;
		if (look.ruecken === 'rucksack') {
			rueckG.add(setz(kiste(0.25, 0.3, 0.1, zub), 0, 1.22, zr - 0.05));
			const deckel = kugel(0.125, zub, 10, 6); deckel.scale.set(1, 0.5, 0.42); rueckG.add(setz(deckel, 0, 1.37, zr - 0.05));
			rueckG.add(setz(kiste(0.19, 0.13, 0.03, zubDunkel), 0, 1.15, zr - 0.112));
			if (fein) { rueckG.add(setz(kiste(0.2, 0.008, 0.012, mat(0x2a2c33, 0.6)), 0, 1.3, zr - 0.102)); rueckG.add(setz(kiste(0.04, 0.012, 0.03, zubDunkel), 0, 1.44, zr - 0.03)); }
			for (const s of [1, -1]) rueckG.add(gurt(s * gx, 0.012, zubDunkel));
		} else if (look.ruecken === 'turnbeutel') {
			const sack = kugel(0.1, zub, 10, 8); sack.scale.set(0.95, 1.25, 0.42); rueckG.add(setz(sack, 0, 1.2, zr - 0.04));
			for (const s of [1, -1]) rueckG.add(gurt(s * gx * 0.9, 0.004, mat(0xf2f2f2, 0.8), 1.2));
		} else { // Umhang
			const geo = new THREE.PlaneGeometry(1, 1, 8, 6), p = geo.attributes.position;
			for (let i = 0; i < p.count; i++) {
				const a = p.getX(i) * 2.6, v = 0.5 - p.getY(i), r = 0.15 * breit + 0.06 * Math.min(1, v * 5) + 0.09 * v;
				p.setXYZ(i, Math.sin(a) * r, 1.47 - v * 0.9, -Math.cos(a) * r * (0.62 + 0.3 * v) - 0.01);
			}
			geo.computeVertexNormals();
			rueckG.add(new THREE.Mesh(geo, sonderMat('umhang|' + zubFarbe, { color: zubFarbe, roughness: 0.8, side: THREE.DoubleSide })));
			const schnur = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.008, 5, 14), zubDunkel); schnur.rotation.x = Math.PI / 2; rueckG.add(setz(schnur, 0, 1.472, 0.004));
			rueckG.add(setz(kugel(0.016, mat(0xe0b040, 0.35), 6, 4), 0, 1.462, flaeche(0, 1.462) + 0.012));
		}
	}
	if (!kost && look.hals !== 'keine') {
		if (look.hals === 'schal') {
			const wulst = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.03, 6, 14), zub); wulst.rotation.x = Math.PI / 2; wulst.scale.z = 0.75; innen.add(setz(wulst, 0, 1.482, 0));
			const ende = kiste(0.075, 0.2, 0.022, zub); ende.rotation.z = 0.06; innen.add(setz(ende, 0.045, 1.37, Math.max(flaeche(0.045, 1.42), flaeche(0.045, 1.3)) + 0.018));
			if (fein) innen.add(setz(kiste(0.076, 0.02, 0.023, zubDunkel), 0.051, 1.285, Math.max(flaeche(0.045, 1.42), flaeche(0.045, 1.3)) + 0.018));
		} else {
			const protz = look.hals === 'protz', metall = mat(look.hals === 'silber' ? 0xc9ced4 : 0xe0b040, 0.35);
			const tief = protz ? 0.15 : 0.1, r = protz ? 0.0075 : 0.0035, pkt = [];
			for (let i = -6; i <= 6; i++) { const t = (i / 6) * Math.PI / 2, x = 0.07 * Math.sin(t), y = 1.482 - tief * Math.cos(t); pkt.push([x, y, flaeche(x, y) + r + 0.003]); }
			innen.add(band(pkt, r, metall, 18, 4));
			if (protz) { const a = rohr(0.032, 0.032, 0.008, metall, 10); a.rotation.x = Math.PI / 2; innen.add(setz(a, 0, 1.482 - tief - 0.03, flaeche(0, 1.482 - tief - 0.03) + 0.01)); }
			else if (fein) innen.add(setz(kugel(0.008, metall, 6, 4), 0, 1.482 - tief - 0.006, flaeche(0, 1.482 - tief) + 0.008));
		}
	}
	if (!kost && look.kopfhoerer !== 'keine') {
		const schwarz = mat(0x1d1e22, 0.6), grau = mat(0x5a5f68, 0.9);
		const muschel = (ziel, x, y, z, neig = 0) => {
			const s = Math.sign(x), m = rohr(0.033, 0.033, 0.024, schwarz, 10); m.rotation.set(neig, 0, Math.PI / 2); ziel.add(setz(m, x, y, z));
			const p = rohr(0.029, 0.031, 0.012, grau, 10); p.rotation.set(neig, 0, Math.PI / 2); ziel.add(setz(p, x - s * 0.016, y, z));
		};
		const wo = look.kopfhoerer === 'auf' && HUT_BREIT.includes(look.hut) ? 'hals' : look.kopfhoerer;
		if (wo === 'auf') {
			const R = look.hut !== 'keiner' && look.hut !== 'stirnband' ? 0.137 : 0.124;
			const buegel = new THREE.Mesh(new THREE.TorusGeometry(R, 0.007, 5, 14, Math.PI), schwarz); buegel.scale.set((0.108 * sx + 0.022) / R, 1.12, 1); kopf.add(buegel);
			for (const s of [1, -1]) muschel(kopf, s * (0.108 * sx + 0.016), -0.002, 0);
		} else if (wo === 'hals') {
			const buegel = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.007, 5, 12, Math.PI), schwarz); buegel.rotation.x = -Math.PI / 2; innen.add(setz(buegel, 0, 1.5, 0.02));
			for (const s of [1, -1]) muschel(innen, s * 0.084, 1.495, 0.045, 0.6);
		} else { // Ohrstöpsel
			const weiss = mat(0xf4f4f1, 0.4);
			for (const s of [1, -1]) {
				kopf.add(setz(kugel(0.008, weiss, 6, 4), s * (0.106 * sx + 0.007), -0.004, 0.004));
				kopf.add(setz(rohr(0.003, 0.003, 0.024, weiss, 4), s * (0.106 * sx + 0.008), -0.02, 0.006));
			}
		}
	}

	// Arme: Schulter → Ellenbogen → Hand (Ärmel und Haut sind Teil des Körpernetzes, hier nur Bündchen, Streifen, Schmuck und Hand)
	const arme = [];
	const weit = WEIT[art] || 1;
	const handschuh = look.handgelenk === 'handschuhe';
	const schulterX = 0.16 * breit * st.schulter + 0.04 * dick;
	const handFarben = handschuh ? Array(11).fill(toene(zubFarbe, 0.85)) : farben.map((f, i) => i === Z.streif ? mische(hautFarbe, 0xffe4dc, 0.35) : f);
	const handZustand = { sitz: false, greif: [false, false], wahl: [null, null] }; // Griff am Lenkrad/Lenker, von Hand gewählte Haltung
	const ring2 = (r, hoch, material, y) => setz(rohr(r, r, hoch, material, fein ? 18 : 10), 0, y, 0);
	for (const seite of [1, -1]) { // 1 = links (+X), -1 = rechts
		const schulter = gelenk(new THREE.Group()); schulter.position.set(seite * schulterX, 1.42, 0);
		const ellbogen = gelenk(new THREE.Group()); ellbogen.position.y = -0.29; schulter.add(ellbogen);
		if (aermel === 'lang') {
			const r = 0.0318 * dick * weit + M.off * 0.25 + 0.0032;
			ellbogen.add(ring2(r, 0.028, art === 'jacke' || art === 'lederjacke' ? dunkler : art === 'trainingsjacke' ? zweit : art === 'weste' ? mat(toene(zweitFarbe, 0.8), 0.95) : art === 'kostuem' ? glatt : dunkler, -0.232));
			if (art === 'trainingsjacke') { // Streifen außen am Ärmel
				schulter.add(setz(kiste(0.004, 0.2, 0.02, zweit), seite * (0.052 * dick * weit + M.off * 0.3), -0.15, 0));
				ellbogen.add(setz(kiste(0.004, 0.17, 0.018, zweit), seite * (0.043 * dick * weit + M.off * 0.2), -0.12, 0));
			}
		} else if (aermel === 'kurz') {
			const rand = art === 'polo' || art === 'trikot' ? zweit : art === 'tshirt' ? dunkler : null; // Saum am Ärmel
			if (rand) schulter.add(ring2(0.0475 * dick + M.off * 0.6 + 0.004, 0.018, rand, -0.141));
		}
		if (handschuh) ellbogen.add(ring2(0.0315, 0.034, mat(toene(zubFarbe, 0.7), 0.8), -0.258));
		else if (look.handgelenk === 'uhr' && seite > 0) {
			ellbogen.add(ring2(0.0285 * dick + 0.001, 0.018, mat(0x1d1e22, 0.6), -0.256));
			const blatt = rohr(0.017, 0.017, 0.008, mat(0xd9dde0, 0.3), 14); blatt.rotation.z = Math.PI / 2; ellbogen.add(setz(blatt, seite * (0.029 * dick + 0.002), -0.256, 0));
		} else if (look.handgelenk === 'armband' && seite < 0) {
			ellbogen.add(ring2(0.0285 * dick + 0.0012, 0.008, zub, -0.252));
			ellbogen.add(ring2(0.028 * dick + 0.001, 0.006, mat(0xe0b040, 0.35), -0.263));
		}
		schulter.rotation.z = seite * 0.07; // Arme leicht abgespreizt
		innen.add(schulter); arme.push({ schulter, ellbogen, seite });
	}

	// Beine: Hüfte → Knie → Fuß (Hose und Haut sind Teil des Körpernetzes, hier Taschen, Mantelschoß und Schuhe)
	const beine = [];
	for (const seite of [1, -1]) {
		const huefte = gelenk(new THREE.Group()); huefte.position.set(seite * 0.092 * st.huefte, 0.92, 0);
		const knie = gelenk(new THREE.Group()); knie.position.y = -0.42; huefte.add(knie);
		const w = WEITE_HOSE[hoseArt] || 1;
		if (hoseArt === 'cargoshorts' || hoseArt === 'cargo') { // aufgesetzte Tasche mit Klappe außen am Oberschenkel
			const kurz = hoseArt === 'cargoshorts', x = seite * (0.07 * dick * (kurz ? 1.06 : w) + 0.002), y = kurz ? -0.24 : -0.3;
			huefte.add(setz(kiste(0.024, 0.11, 0.09, hoseDunkel), x, y, 0));
			huefte.add(setz(kiste(0.03, 0.03, 0.096, mat(toene(hoseFarbe, 0.72), 0.9)), x, y + 0.048, 0));
		}
		if (hoseArt === 'jogging') { // Streifen außen an Ober- und Unterschenkel
			const streif = mat(0xe9e9e9, 0.9);
			for (const [ziel, x0, x1, y0, y1] of [[huefte, 0.083, 0.061, -0.04, -0.41], [knie, 0.061, 0.046, -0.01, -0.36]]) {
				const s = kiste(0.004, y0 - y1, 0.022, streif); s.rotation.z = -seite * Math.atan2((x0 - x1) * dick, y0 - y1); ziel.add(setz(s, seite * (x0 + x1) / 2 * dick, (y0 + y1) / 2, 0));
			}
		}
		if (art === 'bademantel') { const schoss = rohr(0.09 * dick + 0.004, 0.104 * dick, 0.42, sonderMat('schoss', { map: flaechenMat.map, color: flaechenMat.map ? 0xffffff : stoffFarbe, roughness: 0.95 }), fein ? 20 : 12); schoss.position.y = -0.19; huefte.add(schoss); }
		const fuss = gelenk(new THREE.Group()); fuss.position.y = -0.5; knie.add(fuss);
		const schuh = baueSchuh(look.schuhe, haut, farbwert('schuhFarbe', look.schuhFarbe), fein);
		for (const m of [...schuh.children]) if (m.userData.anKnie) { m.position.y += fuss.position.y; knie.add(m); }
		fuss.add(schuh);
		innen.add(huefte); beine.push({ huefte, knie, fuss, seite });
	}

	// Oberkörper (alles außer den Beinen) in eine eigene Gruppe mit Drehpunkt an der Hüfte: So kann er sich beim
	// Hinsetzen vorbeugen, ohne dass die Beine mitkippen.
	const ober = gelenk(new THREE.Group()); ober.position.y = 0.93;
	for (const teil of [...innen.children]) if (!beine.some(b => b.huefte === teil)) { teil.position.y -= 0.93; ober.add(teil); }
	innen.add(ober);

	// Auf die gewählte Körpergröße bringen (Grundfigur 1,80 m).
	const groesse = Number(look.groesse) / 100;
	innen.scale.setScalar(groesse / 1.8);
	verschmelze(innen); // viele kleine Formen → wenige Teile je Gelenk
	const gruppe = new THREE.Group(); gruppe.add(innen);
	for (const a of arme) for (const c of a.ellbogen.children) c.userData.eigen = true; // alles Spätere (Waffe, Joint, Becher) → Hand greift

	// ---- Körpernetz mit Gelenk-Gewichten ----
	// Gelenkgruppen sind die „Knochen“. Gebunden wird mit abgespreizten Armen und Beinen (so wurde vernetzt), danach Ruhehaltung.
	// Je Schulter ein Zwischengelenk mit halber Drehung (Knochen 10/11): so knickt die Achsel bei erhobenen Armen nicht ein
	const halbe = arme.map(a => {
		const g = new THREE.Group(); ober.add(g);
		g.updateMatrixWorld = function (f) { this.position.copy(a.schulter.position); this.quaternion.identity().slerp(a.schulter.quaternion, 0.5); THREE.Object3D.prototype.updateMatrixWorld.call(this, f); };
		return g;
	});
	const knochen = [innen, ober, ...arme.flatMap(a => [a.schulter, a.ellbogen]), ...beine.flatMap(b => [b.huefte, b.knie]), ...halbe];
	for (const a of arme) a.schulter.rotation.z = a.seite * A_ARM;
	halbe.forEach((g, i) => { g.position.copy(arme[i].schulter.position); g.quaternion.identity().slerp(arme[i].schulter.quaternion, 0.5); });
	for (const b of beine) b.huefte.rotation.z = b.seite * A_BEIN;
	const umkehr = knochen.map(k => { const m = new THREE.Matrix4(); for (let o = k; o !== innen; o = o.parent) { o.updateMatrix(); m.premultiply(o.matrix); } return m.invert(); });
	for (const a of arme) a.schulter.rotation.z = a.seite * 0.07;
	for (const b of beine) b.huefte.rotation.z = 0;
	const skelett = new THREE.Skeleton(knochen, umkehr), haut3 = []; // haut3: { mesh, alle, ohneBeine }
	const binde = (geo, material) => {
		const m = new THREE.SkinnedMesh(geo, material); m.userData.fest = true; m.bind(skelett, new THREE.Matrix4()); m.boundingSphere = GANZ.clone();
		geo.addEventListener('dispose', () => skelett.dispose());
		innen.add(m); return m;
	};
	// Liste der Teilnetze für eine Stufe (immer gleiche Reihenfolge): { geo, material, ohneBeine() }
	const leibTeile = stufe => {
		const leib = koerper(st, look.statur, { art, aermel, hoseArt }, stufe), I = leib.index, zone = leib.zone, L = [];
		// Dreiecke nach Material trennen: gemalter Stoff (Rumpf, ggf. Ärmel, Boxershorts) und Punktfarben
		const rumpfD = [], armD = [], boxerD = [], rest = [], beinD = new Set();
		for (let g = 0; g < 4; g++) {
			const T = leib.teile[g];
			for (let i = 0; i < T.length; i += 3) {
				const a = T[i], b = T[i + 1], c = T[i + 2], za = zone[a], zb = zone[b], zc = zone[c];
				if (gemustert && (za === Z.oben || zb === Z.oben || zc === Z.oben) && za !== Z.haut) rumpfD.push(a, b, c);
				else if (AERMEL_MUSTER.includes(art) && za === Z.aermel && zb === Z.aermel && zc === Z.aermel) armD.push(a, b, c);
				else if (hoseArt === 'boxer' && za === Z.hose) boxerD.push(a, b, c);
				else { if (g === 3) beinD.add(rest.length); rest.push(a, b, c); }
			}
		}
		const farbe = faerbe(leib, farben), Typ = I.constructor;
		L.push({ geo: geometrie(leib, farbe, Typ.from(rest)), material: GLATT, ohneBeine: () => geometrie(leib, farbe, Typ.from(rest.filter((_, i) => !beinD.has(i - i % 3)))) });
		const musterTeil = (name, dreiecke, uv, material) => {
			if (!dreiecke.length) return;
			const geo = ((leib.muster ||= {})[name] ||= musterGeometrie(leib, dreiecke, uv())).clone(); // eigene Kopie: dispose darf die anderen nicht treffen
			L.push({ geo, material, ohneBeine: () => geo });
		};
		musterTeil(art + '|r', rumpfD, () => leib.uv, () => reliefPatch(rumpfMat));
		musterTeil(art + '|a', armD, () => leib.uvA, () => reliefPatch(flaechenMat === rumpfMat ? rumpfMat.clone() : flaechenMat));
		musterTeil(art + '|b', boxerD, () => leib.uv.map((v, i) => i % 2 ? leib.position.array[(i >> 1) * 3 + 1] * 2.2 : v * 2), () => reliefPatch(musterMat('punkte', hoseFarbe)));
		if (art === 'warnweste') {
			const w = weste(st, look.statur, stufe), geo = (w.muster ||= musterGeometrie(w, Array.from(w.index), w.uv)).clone();
			L.push({ geo, material: () => reliefPatch(musterMat('warnweste', 0xd7f227, 0, false, 0.8)), ohneBeine: () => geo });
		}
		return L;
	};
	for (const t of leibTeile(start)) haut3.push({ mesh: binde(t.geo, t.material === GLATT ? GLATT : t.material()), alle: t.geo, ohneBeine: t.ohneBeine });
	// Ego und Fahrzeug: Teile des Netzes weglassen; ohne Rumpf (Motorrad) stattdessen zwei einzelne Oberschenkel
	let ohneRumpf = false, beinNetz = null, netzStufe = start;
	const beinGeo = s => { const b = egoBeine(st, look.statur, hoseArt, s); return geometrie(b, faerbe(b, farben)); };
	function koerperTeile() {
		const ohneBeine = !beine[0].huefte.visible;
		for (const h of haut3) {
			h.mesh.visible = !ohneRumpf;
			h.mesh.geometry = ohneBeine ? (h.b ||= h.ohneBeine()) : h.alle;
		}
		if (ohneRumpf && !ohneBeine && !beinNetz) { beinNetz = binde(beinGeo(netzStufe), GLATT); beinNetz.name = 'egobeine'; beinNetz.castShadow = beinNetz.receiveShadow = true; }
		if (beinNetz) beinNetz.visible = ohneRumpf && !ohneBeine;
	}
	nachher.push(s => {
		netzStufe = s;
		leibTeile(s).forEach((t, i) => { const h = haut3[i]; h.alle.dispose(); h.b?.dispose(); t.geo.addEventListener('dispose', () => skelett.dispose()); h.alle = t.geo; h.b = null; h.ohneBeine = t.ohneBeine; h.mesh.geometry = t.geo; });
		if (beinNetz) { beinNetz.geometry.dispose(); beinNetz.geometry = beinGeo(s); }
		koerperTeile();
	});
	for (const b of beine) { // Beine aus-/einblenden (Auto, Motorrad, Hängematte) wirkt so auch auf das Körpernetz
		let an = true;
		Object.defineProperty(b.huefte, 'visible', { get: () => an, set: v => { if (v !== an) { an = v; if (b.seite > 0) koerperTeile(); } } });
	}

	// ---- Hände: eigene Netze am Ellbogen, Haltungen als Morph-Ziele (0 = Griff, 1 = Zeigen) ----
	const handGeo = (seite, h, dickH) => {
		const b = handForm(h, dickH, seite), g = geometrie(b, faerbe(b, handFarben), b.index);
		g.morphAttributes.position = [b.griff[0], b.zeig[0]]; g.morphAttributes.normal = [b.griff[1], b.zeig[1]];
		return g;
	};
	const handNetz = (seite, h, dickH) => { const m = new THREE.Mesh(handGeo(seite, h, dickH), GLATT); m.name = 'hand'; m.userData.fest = m.userData.eigen = true; return m; };
	arme.forEach((a, i) => {
		const m = handNetz(a.seite, HAND_H[start], st.dick); m.position.set(a.seite * 0.005, -0.262, 0); m.scale.setScalar(1.02); a.ellbogen.add(m); a.hand = m;
		nachher.push(s => { const I = [...m.morphTargetInfluences]; m.geometry.dispose(); m.geometry = handGeo(a.seite, HAND_H[s], st.dick); m.updateMorphTargets(); m.morphTargetInfluences.splice(0, 2, ...I); });
		let zuletzt = 0;
		m.onBeforeRender = () => { // greift von selbst, wenn die Hand etwas hält (Waffe, Joint, Becher) oder am Lenkrad liegt
			const haelt = handZustand.sitz || handZustand.greif[i] || a.ellbogen.children.some(c => c.visible && !c.userData.eigen && c.name !== 'armbinde');
			const wahl = handZustand.wahl[i] ?? (haelt ? 'griff' : 'ruhe'), jetzt = performance.now(), k = Math.min(1, (jetzt - zuletzt) / 90); zuletzt = jetzt;
			const I = m.morphTargetInfluences;
			I[0] += ((wahl === 'griff' ? 1 : 0) - I[0]) * k; I[1] += ((wahl === 'zeig' ? 1 : 0) - I[1]) * k;
		};
	});
	// Handhaltung von außen: seite 1 = links, -1 = rechts, art 'ruhe' | 'griff' | 'zeig' | null (von selbst)
	const handPose = (seite, art) => { handZustand.wahl[seite > 0 ? 0 : 1] = art; };

	// Arm und Hand für die Ich-Ansicht (ego_haende.js) an kopierte Gelenke bauen: Ärmel/Haut als Netz, Hand fein aufgelöst
	function egoTeile(seite, schulter, ellbogen, stumpf = false) {
		const b = egoArm(st, look.statur, art, aermel, stufe, stumpf), muster = AERMEL_MUSTER.includes(art);
		const sk = new THREE.Skeleton([schulter, ellbogen], [new THREE.Matrix4(), new THREE.Matrix4().makeTranslation(0, 0.29, 0)]);
		const haenge = (geo, material) => { const m = new THREE.SkinnedMesh(geo, material); m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; geo.addEventListener('dispose', () => sk.dispose()); schulter.add(m); };
		const farbe = faerbe(b, farben);
		if (!muster) haenge(geometrie(b, farbe), GLATT);
		else {
			const ist = i => b.zone[b.index[i - i % 3]] === Z.aermel;
			haenge(geometrie(b, farbe, b.index.filter((_, i) => !ist(i))), GLATT);
			const P = b.position.array, uv = new Float32Array(b.n * 2);
			for (let i = 0; i < b.n; i++) { uv[i * 2] = (Math.atan2(P[i * 3], P[i * 3 + 2]) / (2 * Math.PI) + 1) % 1; uv[i * 2 + 1] = 0.7 + P[i * 3 + 1] * 1.3; }
			const g = (b.muster ||= musterGeometrie(b, Array.from(b.index.filter((_, i) => ist(i))), uv)).clone();
			haenge(g, reliefPatch(flaechenMat.clone()));
		}
		return { hand: stumpf ? null : handNetz(seite, H_EGO_HAND, st.dick) };
	}

	let phase = 0, ruhe = Math.random() * 6, schrittNr = -1; // schrittNr: zählt die Schritte (Fußaufsetzer) für den Ton
	// Bewegt Arme und Beine. tempo = Geschwindigkeit in m/s (0 = stehen).
	function bewege(dt, tempo) {
		const laeuft = tempo > 0.15;
		ruhe += dt;
		haendeGerade();
		handZustand.greif[0] = handZustand.greif[1] = false;
		if (laeuft) {
			phase += dt * (3.2 + tempo * 1.35);
			const n = Math.floor((phase - Math.PI / 2) / Math.PI); // jedes Bein setzt einmal je Umlauf auf (Ton)
			if (n !== schrittNr) { schrittNr = n; figur.beiSchritt?.(tempo); }
		}
		const kraft = laeuft ? Math.min(1, 0.45 + tempo / 7) : 0;
		const ziel = (teil, achse, wert, flink = 14) => { teil.rotation[achse] += (wert - teil.rotation[achse]) * Math.min(1, dt * flink); };
		ziel(ober, 'x', 0); ziel(ober, 'y', 0); ziel(ober, 'z', 0); // Oberkörper-Drehung (Hoverboard, Waffe) löst sich wieder
		if (schwanz) schwanz.visible = true;
		if (rueckG) rueckG.visible = true;
		// Haltungen der Talwiese (Hängematte, Rudern, Waffe) drehen Schulter, Ellbogen und Hüfte auch seitlich (y/z): weich zurück in die Ruhe.
		// Wer eine Haltung hält, setzt sie jedes Bild nach bewege() neu und gewinnt damit weiter.
		for (const b of beine) for (const t of [b.huefte, b.knie, b.fuss]) { ziel(t, 'y', 0); ziel(t, 'z', 0); }
		for (const a of arme) { ziel(a.schulter, 'y', 0); ziel(a.schulter, 'z', a.seite * 0.07); ziel(a.ellbogen, 'y', 0); ziel(a.ellbogen, 'z', 0); }
		for (const b of beine) {
			const p = phase + (b.seite > 0 ? 0 : Math.PI);
			ziel(b.huefte, 'x', -Math.sin(p) * 0.62 * kraft);
			ziel(b.knie, 'x', Math.max(0, Math.sin(p - 1.9)) * 1.25 * kraft + (laeuft ? 0.08 : 0));
			ziel(b.fuss, 'x', laeuft ? Math.sin(p) * 0.25 * kraft : 0);
		}
		for (const a of arme) {
			const p = phase + (a.seite > 0 ? Math.PI : 0);
			ziel(a.schulter, 'x', laeuft ? -Math.sin(p) * 0.7 * kraft : Math.sin(ruhe * 1.1 + a.seite) * 0.03);
			ziel(a.ellbogen, 'x', laeuft ? -(0.35 + kraft * 0.75 + Math.sin(p) * 0.2) : -0.12);
		}
		innen.position.y = laeuft ? Math.abs(Math.sin(phase)) * 0.035 * kraft * (groesse / 1.8) : 0;
		innen.rotation.x = laeuft ? Math.min(0.16, tempo * 0.02) : 0; // leichte Vorlage beim Rennen
		innen.position.z = 0; kopf.rotation.x = 0; // nach dem Hocken/Liegen
		for (const a of arme) a.schulter.position.y = 0.49 + (laeuft ? 0 : Math.sin(ruhe * 1.6) * 0.0025); // Atmen im Stand
	}

	// Sitzhaltung im Fahrzeug: Beine weg (stecken in der Karosserie), Arme nach vorn; am Steuer höher.
	// Die Füße der Figur liegen bei y = 0, die Hüfte bei 0,92 × (Körpergröße / 1,80).
	function sitze(an, lenkt = false) {
		handZustand.sitz = an && lenkt;
		haendeGerade();
		for (const b of beine) { b.huefte.visible = !an; for (const t of [b.huefte, b.knie, b.fuss]) t.rotation.set(0, 0, 0); }
		if (schwanz) schwanz.visible = !an; // der Dino-Schwanz würde sonst durch den Sitz ragen
		if (rueckG) rueckG.visible = !an;   // Rucksack, Turnbeutel, Umhang ebenso
		for (const teil of hoch) teil.visible = !an;
		if (schale) schale.scale.y = an ? 0.86 : 1; // Banane duckt sich unter das Dach
		innen.position.set(0, 0, 0); innen.rotation.x = 0; kopf.rotation.x = 0; ober.rotation.set(0, 0, 0);
		for (const a of arme) {
			a.schulter.rotation.x = an ? (lenkt ? -1.1 : -0.4) : 0;
			a.schulter.rotation.y = 0; a.ellbogen.rotation.y = a.ellbogen.rotation.z = 0;
			a.schulter.rotation.z = a.seite * 0.07; // Arme leicht abgespreizt (sitzeMoto spreizt weiter)
			a.ellbogen.rotation.x = an ? (lenkt ? -0.4 : -1.0) : -0.12;
		}
	}

	// Zwei Knochen-Rechner (siehe sitzeMoto, stehePose)
	// Zwei Knochen (Längen a, b) erreichen einen Punkt (dz, dy) relativ zum Gelenk: Winkel des oberen Knochens aus der Senkrechten
	// nach vorn (alpha) und Beugung im Zwischengelenk (beta). knieVor: Das Zwischengelenk zeigt nach vorn (Knie) bzw. nach hinten (Ellbogen).
	const zweiKnochen = (a, b, dz, dy, knieVor) => {
		const d = Math.min(Math.hypot(dz, dy), a + b - 0.002), psi = Math.atan2(dz, -dy);
		const A = Math.acos(THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
		const beta = Math.PI - Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
		return { alpha: knieVor ? psi + A : psi - A, beta };
	};
	// Sitzhaltung auf einem Motorrad (Motocross): Beine angewinkelt, Füße auf den Rasten, Oberkörper nach vorn, Hände am Lenker.
	// Ziele in Metern bei 1,80 m Körpergröße, von der Hüfte aus gemessen (z = nach vorn, y = nach oben):
	// fuss = Fußrast, griff = Lenkergriff, vor = Neigung des Oberkörpers (rad). Die Gelenke rechnet ein Zwei-Knochen-Rechner aus.
	// Rückgabe: Gelenkwinkel, nur zum Prüfen.
	function sitzeMoto(an, z = {}) {
		sitze(an, true);
		if (!an) return null;
		const fuss = z.fuss || { z: 0.1, y: -0.66 }, griff = z.griff || { z: 0.44, y: 0.16 }, vor = z.vor ?? 0.25, k = groesse / 1.8; // 18.12.: aufrechter (vor 0,42 → 0,25), der Kopf lag sonst über dem Lenker
		for (const b of beine) {
			// fuss.x (optional) = seitlicher Abstand des Fußes von der Mitte (m): Das Bein spreizt nach außen (Trittbretter am Hoverbike)
			const reach = Math.hypot(fuss.z, fuss.y) / k, sp = fuss.x ? Math.asin(THREE.MathUtils.clamp((fuss.x / k - 0.092) / Math.max(0.3, reach), 0, 0.7)) : 0, ca = Math.cos(sp);
			const r = zweiKnochen(0.42, 0.5, fuss.z / k / ca, fuss.y / k / ca, true);
			b.huefte.visible = true; b.huefte.rotation.x = -r.alpha; b.huefte.rotation.z = b.seite * sp; b.knie.rotation.x = r.beta; b.fuss.rotation.x = fuss.x ? r.alpha - r.beta : 0.35;
		}
		ober.rotation.x = vor;
		// Schulter relativ zur Hüfte: 0,49 m über der Hüfte, mit dem Oberkörper nach vorn gedreht
		const sy = 0.49 * Math.cos(vor), sz = 0.49 * Math.sin(vor);
		for (const a of arme) {
			const r = zweiKnochen(0.29, 0.305, griff.z / k - sz, griff.y / k - sy, false);
			a.schulter.rotation.x = -r.alpha - vor; // der Oberkörper dreht die Schulter schon mit
			a.schulter.rotation.z = a.seite * 0.3;
			a.ellbogen.rotation.x = -r.beta;
		}
		return true;
	}

	// Hände an feste Punkte legen (18.12.2026, Motorrad: Hände folgen dem Lenker). ziele[0] = linke Hand (+X), ziele[1] = rechte, in Koordinaten
	// der Figur-Gruppe (Füße = 0, Blick = +Z); null lässt den Arm, wie er ist. Zwei Knochen in 3D: Der Ellbogen beugt in der Armebene, die Schulter
	// spreizt (Drehung um Z) so weit, dass die Hand seitlich trifft, und schwenkt (um X) den Rest. Greifpunkt = Mitte der Handfläche.
	const gM = new THREE.Matrix4(), gT = new THREE.Vector3(), OA = 0.29, UA = 0.335, DREH_GRIFF = 1.25;
	// Faust um eine Stange legen: p = Mitte der Stange in der Faust, daumen = Stangenrichtung zum Daumen hin, hinten = vom Griff zum Handgelenk
	// (alles in Koordinaten der Figur-Gruppe). Arm per Zwei-Knochen-Rechner bis zum Handgelenk, Hand danach passend gedreht.
	const vP = new THREE.Vector3(), vD = new THREE.Vector3(), vH = new THREE.Vector3(), vX = new THREE.Vector3(), vY = new THREE.Vector3(), vZ = new THREE.Vector3(), vT = new THREE.Vector3(), vQ = new THREE.Vector3(), vU = new THREE.Vector3(), vV = new THREE.Vector3();
	const qHand = new THREE.Quaternion(), qArm = new THREE.Quaternion(), gB = new THREE.Matrix4(), qDreh = new THREE.Quaternion();
	let handGedreht = false;
	function lege(a, ziel) {
		gM.identity();
		for (let o = a.schulter.parent; o && o !== gruppe; o = o.parent) { o.updateMatrix(); gM.premultiply(o.matrix); }
		gM.invert(); qDreh.setFromRotationMatrix(gB.extractRotation(gM));
		vP.copy(ziel.p).applyMatrix4(gM); vD.copy(ziel.daumen).applyQuaternion(qDreh); vH.copy(ziel.hinten).applyQuaternion(qDreh);
		vY.copy(vH).normalize(); vZ.copy(vD).addScaledVector(vY, -vD.dot(vY)).normalize(); vX.crossVectors(vY, vZ);
		qHand.setFromRotationMatrix(gB.makeBasis(vX, vY, vZ));
		// Handgelenk so setzen, dass die Fingerhöhlung (2,2 cm vor der Handfläche, 8,5 cm unter dem Gelenk) auf der Stange liegt
		vT.copy(vP).addScaledVector(vX, a.seite * 0.0225).addScaledVector(vY, 0.085).sub(a.schulter.position);
		const L2 = 0.262, d = THREE.MathUtils.clamp(vT.length(), 0.12, OA + L2 - 0.003); vT.normalize();
		const cosA = THREE.MathUtils.clamp((OA * OA + d * d - L2 * L2) / (2 * OA * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
		vQ.set(a.seite * 0.55, -1, -0.15); vQ.addScaledVector(vT, -vQ.dot(vT)).normalize(); // Ellbogen nach unten außen
		vU.copy(vT).multiplyScalar(cosA).addScaledVector(vQ, sinA);                           // Richtung Oberarm
		vV.copy(vT).multiplyScalar(d).addScaledVector(vU, -OA).normalize();                   // Richtung Unterarm
		const beta = Math.acos(THREE.MathUtils.clamp(vU.dot(vV), -1, 1));
		vZ.copy(vV).addScaledVector(vU, -vU.dot(vV)); if (vZ.lengthSq() < 1e-8) vZ.set(0, 0, 1); vZ.normalize();
		vY.copy(vU).negate(); vX.crossVectors(vY, vZ);
		a.schulter.quaternion.setFromRotationMatrix(gB.makeBasis(vX, vY, vZ)); a.ellbogen.rotation.set(-beta, 0, 0);
		qArm.copy(a.schulter.quaternion).multiply(a.ellbogen.quaternion).invert();
		if (a.hand) { a.hand.quaternion.copy(qArm.multiply(qHand)); handGedreht = true; }
		handZustand.greif[a.seite > 0 ? 0 : 1] = true;
	}
	const haendeGerade = () => { if (handGedreht) { handGedreht = false; for (const a of arme) a.hand?.quaternion.identity(); } };
	// Lenkrad (fahrzeuge/innenraum.js): ziele[0] = linke Hand, ziele[1] = rechte, je { p, daumen, hinten }
	function greifeRad(ziele) { for (const a of arme) { const z = ziele[a.seite > 0 ? 0 : 1]; if (z) lege(a, z); } }
	const lenkerZiel = { p: null, daumen: new THREE.Vector3(), hinten: new THREE.Vector3(0, 0.3, -1) };
	function greife(ziele) {
		for (const a of arme) {
			const z = ziele[a.seite > 0 ? 0 : 1]; if (!z) continue;
			if (handZustand.sitz) { lenkerZiel.p = z; lenkerZiel.daumen.set(-a.seite, 0, 0); lege(a, lenkerZiel); continue; } // Motorradlenker: Faust um den Griff
			gM.identity();
			for (let o = a.schulter.parent; o && o !== gruppe; o = o.parent) { o.updateMatrix(); gM.premultiply(o.matrix); }
			gT.copy(z).applyMatrix4(gM.invert()).sub(a.schulter.position);
			const d = THREE.MathUtils.clamp(gT.length(), 0.12, OA + UA - 0.003);
			const beta = Math.PI - Math.acos(THREE.MathUtils.clamp((OA * OA + UA * UA - d * d) / (2 * OA * UA), -1, 1));
			const hy = OA + UA * Math.cos(beta), hz = UA * Math.sin(beta); // Hand bei hängendem Oberarm: (0, −hy, hz)
			const sp = Math.asin(THREE.MathUtils.clamp(gT.x / Math.max(0.05, hy), -1, 1));
			const ax = Math.atan2(gT.z, gT.y) - Math.atan2(hz, -hy * Math.cos(sp));
			a.schulter.rotation.set(ax, 0, sp); a.ellbogen.rotation.set(-beta, -a.seite * DREH_GRIFF, 0); // Unterarm eindrehen: Handrücken nach oben, Daumen innen unter den Griff
			handZustand.greif[a.seite > 0 ? 0 : 1] = true;
		}
	}

	// Stehhaltung mit beiden Füßen auf festen Punkten (Hoverboard, 15.12.2026): jedes Bein zielt per Zwei-Knochen-Rechner auf seinen Fußpunkt.
	// z = { fuss0, fuss1: { z, y } (Punkte von der Hüfte aus in m bei 1,80 m; fuss0 = linkes Bein (+X), fuss1 = rechtes), spreiz (Beine nach außen, rad),
	//       vor (Oberkörper nach vorn, rad), dreh (Oberkörper drehen, rad), arm0, arm1: { x, z, e } (Schulter x/z, Ellbogen x in rad) }
	// Die Höhe setzt der Aufrufer: Gruppe-y = Standfläche − (0,92 + fuss.y) × Körpergröße / 1,80 (bei gleichen Fußhöhen).
	function stehePose(z = {}) {
		sitze(false);
		const k = groesse / 1.8, f = [z.fuss0 || { z: 0.12, y: -0.74 }, z.fuss1 || { z: -0.12, y: -0.74 }];
		beine.forEach((b, i) => {
			const t = f[b.seite > 0 ? 0 : 1], ca = Math.cos(z.spreiz ?? 0), r = zweiKnochen(0.42, 0.5, t.z / k / ca, t.y / k / ca, true); // Abspreizen kürzt die senkrechte Reichweite: ausgleichen
			b.huefte.visible = true; b.huefte.rotation.set(-r.alpha, 0, b.seite * (z.spreiz ?? 0)); b.knie.rotation.set(r.beta, 0, 0); b.fuss.rotation.set(-(r.beta - r.alpha) + (t.neig ?? 0), 0, 0); // Fuß bleibt waagerecht
		});
		ober.rotation.set(z.vor ?? 0.15, z.dreh ?? 0, 0);
		for (const a of arme) {
			const q = (a.seite > 0 ? z.arm0 : z.arm1) || { x: 0, z: 0.5, e: -0.3 };
			a.schulter.rotation.set(q.x, 0, a.seite * q.z); a.ellbogen.rotation.set(q.e, 0, 0);
		}
		return true;
	}

	// Sitzhaltung auf einer Bank, stufenlos: g = 0 (steht) bis 1 (sitzt). Oberschenkel gehen nach vorn in die Waagerechte,
	// Unterschenkel bleiben senkrecht, die Hände legen sich auf die Oberschenkel. Unterwegs (Hocke) beugt sich der
	// Oberkörper vor, im Sitzen lehnt er leicht zurück. Die Höhe der Figur setzt main.js (Hüfte sinkt um eine Oberschenkellänge).
	function sitzeAuf(g, dt = 1) {
		const flink = Math.min(1, dt * 22), w = g * Math.PI / 2;
		const ziel = (teil, wert) => { teil.rotation.x += (wert - teil.rotation.x) * flink; };
		for (const b of beine) { ziel(b.huefte, -w); ziel(b.knie, w); ziel(b.fuss, 0); }
		for (const a of arme) { ziel(a.schulter, -0.5 * g); ziel(a.ellbogen, -0.12 - 0.6 * g); }
		ziel(ober, Math.sin(Math.PI * g) * 0.5 - 0.07 * g);
		if (schwanz) schwanz.visible = g < 0.4; // Schwanz würde durch die Bank ragen
		if (umhang) rueckG.visible = g < 0.4;   // der Umhang auch
		innen.position.set(0, 0, 0); innen.rotation.x = 0; kopf.rotation.x = 0;
	}

	// Auf der niedrigen Bank der Ladefläche: Knie etwas höher als die Hüfte, Rücken gerade, Hände auf den Beinen
	function sitzeBank() {
		sitzeAuf(1, 1);
		for (const b of beine) { b.huefte.rotation.x = -1.77; b.knie.rotation.x = 1.77; }
		for (const a of arme) { a.schulter.rotation.x = -0.62; a.ellbogen.rotation.x = -0.62; }
		ober.rotation.x = 0.04;
	}

	// Hocken und Liegen (29.12.2026, Wunsch: Verstecken spielen): jedes Bild nach bewege() rufen. h = 0…1 in der Hocke, l = 0…1 flach auf dem Bauch
	// (Kopf nach vorn, Körpermitte über dem Standpunkt). tempo > 0: Watschelgang bzw. Kriechen im Takt von bewege().
	function haltung(h, l, tempo = 0) {
		figur.hoehe = groesse * (1 - 0.4 * h * (1 - l) - 0.8 * l); figur.liegt = l;
		if (h <= 0 && l <= 0) return;
		const k = groesse / 1.8, geht = tempo > 0.1 ? 1 : 0, wH = h * (1 - l), HUEFT = geht ? 0.52 : 0.42;
		const zu = (teil, x, y, z, w) => { const r = teil.rotation; r.x += (x - r.x) * w; r.y += (y - r.y) * w; r.z += (z - r.z) * w; };
		if (wH > 0) {
			for (const b of beine) {
				const p = phase + (b.seite > 0 ? 0 : Math.PI), fz = geht ? 0.08 + 0.2 * Math.sin(p) : 0.08 + b.seite * 0.1, fy = 0.085 - HUEFT + (geht ? Math.max(0, Math.cos(p)) * 0.09 : 0);
				const r = zweiKnochen(0.42, 0.42, fz, fy, true);
				zu(b.huefte, -r.alpha, 0, b.seite * 0.12, wH); zu(b.knie, r.beta, 0, 0, wH); zu(b.fuss, r.alpha - r.beta, 0, 0, wH);
			}
			for (const a of arme) { zu(a.schulter, -0.75 - (geht ? Math.sin(phase + (a.seite > 0 ? Math.PI : 0)) * 0.2 : 0), 0, a.seite * 0.12, wH); zu(a.ellbogen, -1.05, 0, 0, wH); }
			zu(ober, 0.5, 0, 0, wH); kopf.rotation.x = -0.4 * wH;
			innen.position.y = (HUEFT - 0.92) * k * wH;
		}
		if (l > 0) {
			for (const b of beine) {
				const s = geht * Math.max(0, Math.sin(phase + (b.seite > 0 ? 0 : Math.PI)));
				zu(b.huefte, -0.12 * s, 0, b.seite * (0.13 + 0.42 * s), l); zu(b.knie, 0.06 + 0.35 * s, 0, 0, l); zu(b.fuss, 0.9, 0, 0, l);
			}
			for (const a of arme) { const s = geht * Math.sin(phase + (a.seite > 0 ? Math.PI : 0)); zu(a.schulter, -1.95 - 0.35 * s, 0, a.seite * 0.3, l); zu(a.ellbogen, -1.0 + 0.3 * s, 0, 0, l); }
			zu(ober, -0.3, geht * Math.sin(phase) * 0.07, 0, l); kopf.rotation.x = -0.4 * wH - 0.75 * l;
			innen.rotation.x += (Math.PI / 2 - innen.rotation.x) * l;
			innen.position.y += (0.13 * k - innen.position.y) * l; innen.position.z = -0.95 * k * l;
		}
		if (schwanz) schwanz.visible = l < 0.3;
	}

	// Klettern: Pose beim Überspringen (art 'sprung') oder Hochziehen (art 'hoch'), f = Fortschritt 0 … 1. Jedes Bild setzen;
	// danach übernimmt bewege() wieder. an = false stellt die Gelenke zurück.
	function klettere(art, f, an = true) {
		if (!an) { for (const b of beine) b.huefte.rotation.x = b.knie.rotation.x = b.fuss.rotation.x = 0; return; }
		const s = Math.sin(Math.PI * Math.min(1, f));
		if (art === 'sprung') {
			for (const b of beine) { b.huefte.rotation.x = -1.3 * s; b.knie.rotation.x = 1.5 * s; b.fuss.rotation.x = 0; }
			for (const a of arme) { a.schulter.rotation.x = -1.6 * s; a.ellbogen.rotation.x = -0.2; }
			ober.rotation.x = 0.45 * s;
		} else {
			const w = Math.sin(f * Math.PI * 3);
			for (const b of beine) { b.huefte.rotation.x = -(0.9 + 0.5 * b.seite * w) * (1 - f * 0.6); b.knie.rotation.x = 1.3 * (1 - f * 0.7); b.fuss.rotation.x = 0; }
			for (const a of arme) { a.schulter.rotation.x = -(2.6 - f * 1.4) + a.seite * w * 0.25; a.ellbogen.rotation.x = -0.3 - f * 1.0; }
			ober.rotation.x = 0.25 + 0.35 * s;
		}
	}

	// Ego-Sicht (Block 08.12.2026): Kopf und Hals ausblenden, damit die Kamera im eigenen Kopf nichts verdeckt; Rumpf, Arme und Hände bleiben sichtbar.
	function kopfAus(an) { kopf.visible = !an; hals.visible = !an; }
	// Rumpf ausblenden, Arme bleiben (18.12.2026, Ego auf dem Motorrad: die Kamera sitzt etwas hinter dem Kopf, sonst verdecken Schultern Lenker und Hände)
	function rumpfAus(an) {
		for (const c of ober.children) if (c !== kopf && c !== hals && !arme.some(a => a.schulter === c)) c.visible = !an; // Frisur, Hut, Brille, Kopfhörer hängen am Kopf und verschwinden mit
		if (an !== ohneRumpf) { ohneRumpf = an; koerperTeile(); rumpfArme(an); }
	}
	let armNetze = null;
	function rumpfArme(an) {
		if (an && !armNetze) {
			armNetze = [];
			for (const a of arme) {
				const n = a.schulter.children.length;
				egoTeile(a.seite, a.schulter, a.ellbogen, true);
				for (const m of a.schulter.children.slice(n)) { m.name = 'rumpfarm'; m.userData.fest = m.userData.eigen = true; m.castShadow = m.receiveShadow = true; armNetze.push(m); }
			}
		}
		for (const m of armNetze || []) m.visible = an;
	}
	// Augenpunkt in Koordinaten der Figur-Gruppe (Füße = 0, Blick = +Z), aus der echten Haltung: Oberkörper-Neigung (Hocke, Motorrad), Körpergröße und Hüpfen
	// kommen von selbst mit. vor = Meter nach vorn vom Gesichtspunkt (damit die Kamera vor Brust und Schultern liegt), runter = Meter tiefer (entspannt sitzen).
	// Rückgabe: out. Die Matrizen werden hier aufgefrischt, weil die Figur ihre Gelenke erst beim Zeichnen nachrechnet.
	function augeLokal(out, vor = 0.1, runter = 0) {
		out.set(0, 0.012, 0.098 + vor / (groesse / 1.8));
		for (let o = kopf; o && o !== gruppe; o = o.parent) { o.updateMatrix(); out.applyMatrix4(o.matrix); }
		out.y -= runter;
		return out;
	}

	const figur = { gruppe, handPose, egoTeile, stufe, bewege, haltung, hoehe: groesse, liegt: 0, klettere, sitze, sitzeMoto, greife, greifeRad, stehePose, sitzeAuf, sitzeBank, kopfAus, rumpfAus, augeLokal, groesse, look, beiSchritt: null, schrittPhase: () => phase, gelenke: { beine, arme, ober, innen } }; // gelenke: Talwiese (Liegen, Rudern, Rauchen) // beiSchritt(tempo): setzt ton.js
	if (start !== stufe) {
		const bauen = (function* () {
			let hing = false;
			const schritte = [halsSchritt(), kopfSchritte(sx, kopfP, stufe), koerperSchritte(st, look.statur, { art, aermel, hoseArt }, stufe), ...(art === 'warnweste' ? [westeSchritte(st, look.statur, stufe)] : []), handSchritte(HAND_H[stufe], st.dick, 1), handSchritte(HAND_H[stufe], st.dick, -1), ...(opt.fein === undefined && stufe > 1 ? [handSchritte(H_EGO_HAND, st.dick, 1), handSchritte(H_EGO_HAND, st.dick, -1)] : [])]; // eigene Figur: Ich-Hände gleich mit
			for (const s of schritte) for (;;) {
				if (hing && !gruppe.parent) return; // Figur schon wieder weg (Menü-Vorschau)
				hing ||= !!gruppe.parent;
				if (s.next().done) break;
				yield;
			}
			FERTIG.add(variante);
			for (const tausche of nachher) { tausche(stufe); yield; }
			figur.netzStufe = stufe;
		})();
		function* halsSchritt() { halsForm(stufe, dick); }
		plane(bauen);
	} else FERTIG.add(variante);
	figur.netzStufe = start;
	return figur;
}

// Grundform (Stufe 0, Voreinstellung) schon beim Laden vorbereiten: Der erste Bau im Spiel blockiert dann kürzer.
try {
	const s = STATUR[STANDARD_LOOK.statur] || STATUR.normal;
	koerper(s, STANDARD_LOOK.statur, { art: STANDARD_LOOK.oberteil, aermel: AERMEL[STANDARD_LOOK.oberteil] || 'lang', hoseArt: STANDARD_LOOK.hose }, 0);
	kopfForm(s.kopf, { frisur: STANDARD_LOOK.frisur, deckt: false, bart: STANDARD_LOOK.bart, kostuem: null }, 0);
	for (const seite of [1, -1]) handForm(HAND_H[0], s.dick, seite);
} catch (e) { console.warn('Figur vorbereiten:', e); }

// Namensschild über dem Kopf (für Mitspieler).
export function baueSchild(text) {
	const c = document.createElement('canvas'); c.width = 512; c.height = 96;
	const x = c.getContext('2d');
	x.font = '600 52px system-ui, "Segoe UI", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
	const breite = Math.min(500, x.measureText(text).width + 44);
	x.fillStyle = 'rgba(15,18,23,0.72)';
	x.beginPath(); x.roundRect((512 - breite) / 2, 8, breite, 80, 22); x.fill();
	x.fillStyle = '#ffffff'; x.fillText(text, 256, 50, 470);
	const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
	s.scale.set(1.5, 0.28, 1); s.renderOrder = 10;
	return s;
}

// Weicher Schatten-Fleck unter Figuren und Autos (die Google-Kacheln nehmen keine echten Schatten an).
let schattenTex = null;
export function baueSchatten(breite, laenge) {
	if (!schattenTex) {
		const c = document.createElement('canvas'); c.width = c.height = 128;
		const x = c.getContext('2d');
		const g = x.createRadialGradient(64, 64, 6, 64, 64, 62);
		g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.6, 'rgba(0,0,0,0.32)'); g.addColorStop(1, 'rgba(0,0,0,0)');
		x.fillStyle = g; x.fillRect(0, 0, 128, 128);
		schattenTex = new THREE.CanvasTexture(c);
	}
	const m = new THREE.Mesh(new THREE.PlaneGeometry(breite, laenge),
		new THREE.MeshBasicMaterial({ map: schattenTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
	m.rotation.x = -Math.PI / 2; m.position.y = 0.04; m.renderOrder = 1;
	m.userData.fleck = true; // wird ausgeblendet, wenn die Welt echte Schatten wirft
	return m;
}
