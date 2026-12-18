// Die Spielfigur: aus einfachen Formen gebaut, damit jede Auswahl im Menü sichtbar wird.
// Blickrichtung der Figur ist +Z. Maße in Metern, Grundfigur ist 1,80 m groß.
// Auswahl und Farben: figur_optionen.js · Einzelteile (Gesicht, Frisur, Hut, Hände, Schuhe, Muster, Kostüme): figur_teile.js
// Stand 12.12.2026: mehr Detail (Schultern, Hände mit Fingern, Gesicht, Säume, Taschen) und Zubehör. Am Ende fasst verschmelze()
// alle Formen je Gelenk zu wenigen Teilen zusammen (rund 15–20 Zeichenaufrufe je Figur statt über 100).
// Feinheiten (einzelne Finger, Lider, Nasenflügel, Schnürung …) gibt es nur bei Bildqualität Hoch/Ultra (bzw. Auto am PC), siehe feinStandard().
import * as THREE from 'three';
import { OPTIONEN, STANDARD_LOOK, pruefeLook, farbwert } from './figur_optionen.js';
import { mat, sonderMat, kapsel, kugel, kiste, rohr, setz, band, glaette, toene, mische, musterMat, lagerAn, lagerAus, verschmelze,
	baueSchaedel, baueGesicht, baueFrisur, baueBart, baueBrille, baueHut, baueHand, baueSchuh, KOSTUEM, baueBanane, baueDino } from './figur_teile.js';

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
// Lange Hosen: w = Weite Oberschenkel, o/u = Radius Unterschenkel oben/unten · kurze Hosen: Länge des Hosenbeins
const HOSE_LANG = { jeans: { w: 1, o: 0.076, u: 0.078 }, chino: { w: 0.93, o: 0.07, u: 0.06 }, cargo: { w: 1.07, o: 0.081, u: 0.083 },
	baggy: { w: 1.2, o: 0.09, u: 0.097 }, schlag: { w: 0.94, o: 0.068, u: 0.118 } };
const HOSE_KURZ = { shorts: 0.31, bermuda: 0.43, cargoshorts: 0.37, boxer: 0.2, radler: 0.34 };
const MIT_GESAESSTASCHE = ['jeans', 'chino', 'cargo', 'baggy', 'shorts', 'bermuda', 'cargoshorts'];

const zyl = (rOben, rUnten, hoch, material, seiten = 10) => new THREE.Mesh(new THREE.CylinderGeometry(rOben, rUnten, hoch, seiten), material);
const gelenk = g => { g.userData.gelenk = true; return g; }; // Gruppe, die sich bewegt oder ein-/ausgeblendet wird (bleibt beim Zusammenfassen stehen)
const weich = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

// Feine Details nur bei Bildqualität Hoch/Ultra (Einstellung „qualitaet“ bzw. ?q=); „Auto“ zählt am PC als Hoch, am Handy als Mittel.
// Gilt beim Bauen der Figur (Spielstart bzw. Beitritt); die Vorschau im Menü baut immer fein.
export function feinStandard() {
	try {
		let q = new URLSearchParams(location.search).get('q');
		if (!q) q = JSON.parse(localStorage.getItem('osterwieck-spiel-einstellungen') || 'null')?.qualitaet;
		if (q === 'hoch' || q === 'ultra') return true;
		if (q === 'minimal' || q === 'niedrig' || q === 'mittel') return false;
		return !(matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch'));
	} catch { return true; }
}

// Baut eine Figur nach der Auswahl. opt.fein = feine Details erzwingen/abschalten (sonst nach Bildqualität).
// Rückgabe: { gruppe, bewege(dt, tempo), sitze, sitzeMoto, sitzeAuf, klettere, kopfAus, augeLokal, groesse, look, gelenke }
export function baueFigur(lookRoh, opt = {}) {
	lagerAn();
	try { return baue(pruefeLook(lookRoh), opt.fein ?? feinStandard()); } finally { lagerAus(); }
}

function baue(look, fein) {
	const st = STATUR[look.statur], dick = st.dick, breit = st.breit;
	const kost = look.kostuem !== 'keins' ? look.kostuem : null;
	const hautFarbe = farbwert('haut', look.haut), haarFarbe = farbwert('haar', look.haar);
	const haut = mat(hautFarbe, 0.75), haar = mat(haarFarbe, 0.9), stoppel = mat(mische(hautFarbe, haarFarbe, 0.45), 0.9);

	// Oberteil: glatter Stoff + (je nach Art) gemalter Stoff für den Rumpf
	const art = kost ? 'kostuem' : look.oberteil;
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
	const hose = hoseArt === 'boxer' ? musterMat('punkte', hoseFarbe) : mat(hoseFarbe, hoseArt === 'jogging' ? 0.97 : 0.9);
	const hoseDunkel = mat(toene(hoseFarbe, 0.85), 0.9);
	const kurzLang = HOSE_KURZ[hoseArt]; // Länge des kurzen Hosenbeins oder nichts

	// Form des Rumpfs: oben breiter als unten (wT), die obere Rundung eckiger als eine Kugel (Schultern). Dieselben Formeln nutzt
	// rumpfGeo() für die Punkte und vorn()/hinten()/flaeche() für alles, was auf dem Rumpf aufliegt (Taschen, Kette, Gurte).
	const wT = y => st.taille + (st.schulter - st.taille) * weich((y - 1.03) / 0.37);
	const rund = y => { // 1 = gerader Teil, zu den Enden hin 0
		const dy = y - 1.2;
		if (dy > 0.135) { const q = Math.min(1, (dy - 0.135) / 0.165); return Math.sqrt(Math.max(0, 1 - q * q * q)); }
		if (dy < -0.135) { const q = Math.min(1, (-dy - 0.135) / 0.165); return Math.sqrt(Math.max(0, 1 - q * q)); }
		return 1;
	};
	const hinten = y => 0.72 * st.tief * 0.165 * rund(y);
	const vorn = y => {
		let z = hinten(y);
		if (st.bauch) { const q = 1 - ((y - 1.13) / 0.2375) ** 2; if (q > 0) z = Math.max(z, 0.05 + 0.152 * Math.sqrt(q)); }
		return z;
	};
	const halb = y => 1.12 * breit * 0.165 * rund(y) * wT(y); // halbe Rumpfbreite
	const quer = (x, y) => { const W = halb(y); return W > Math.abs(x) ? Math.sqrt(1 - (x / W) ** 2) : 0; };
	const flaeche = (x, y) => vorn(y) * quer(x, y);    // Vorderseite des Rumpfs an der Stelle (x, y)
	const rueck = (x, y) => hinten(y) * quer(x, y);    // Rückseite
	const rumpfGeo = () => {
		const geo = new THREE.CapsuleGeometry(0.165, 0.27, 6, 16), p = geo.attributes.position;
		for (let i = 0; i < p.count; i++) {
			const y = p.getY(i);
			let h = 1;
			if (y > 0.135) { const q = Math.min(1, (y - 0.135) / 0.165); h = Math.sqrt(Math.max(0, 1 - q * q * q)) / Math.max(0.02, Math.sqrt(Math.max(0, 1 - q * q))); }
			p.setXYZ(i, p.getX(i) * h, y, p.getZ(i) * h * wT(y + 1.2));
		}
		return glaette(geo);
	};

	const innen = new THREE.Group(); // wird auf die Körpergröße skaliert

	// Becken + Rumpf
	const becken = kapsel(0.135, 0.09, hose, 4, 12);
	becken.rotation.z = Math.PI / 2; becken.scale.set(1, breit, 0.8 * st.becken);
	becken.position.y = 0.94;
	const rumpf = new THREE.Mesh(rumpfGeo(), rumpfMat);
	rumpf.rotation.y = Math.PI / 2; // gedreht, damit die Naht des Musters (Knopfleiste) vorn liegt; Breite und Tiefe sind dadurch vertauscht
	rumpf.scale.set(0.72 * st.tief, 1, 1.12 * breit);
	rumpf.position.y = 1.2; rumpf.userData.fest = true; // atmet (scale.y), bleibt deshalb ein eigenes Teil
	innen.add(becken, rumpf);
	const bauchKugel = (material, mehr = 1) => { // gedreht, damit die Muster-Mitte (Knopfleiste) vorn liegt
		const bauch = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 10), material);
		bauch.rotation.y = Math.PI / 2; bauch.scale.set(0.8 * mehr, 1.25 * mehr, 1.2 * mehr); bauch.position.set(0, 1.13, 0.05); innen.add(bauch);
	};
	if (st.bauch) bauchKugel(art === 'unterhemd' ? flaechenMat : rumpfMat);
	// Saum unten am Oberteil
	const lang = art === 'bademantel' ? 0.17 : 0.05; // der Bademantel reicht über das Becken
	const saumMat = art === 'jacke' || art === 'lederjacke' || art === 'weste' ? dunkler : art === 'polo' || art === 'trainingsjacke' ? zweit : art === 'bademantel' ? flaechenMat : glatt;
	const saum = zyl(0.17, 0.168, lang, saumMat, 18);
	saum.scale.set(1.12 * breit * Math.max(st.taille, 0.95), 1, 0.74 * st.saum * (art === 'bademantel' ? 1.08 : 1)); saum.position.y = 1.015 - lang / 2; innen.add(saum);
	// Gesäßtaschen
	if (fein && MIT_GESAESSTASCHE.includes(hoseArt) && art !== 'bademantel') for (const s of [1, -1]) {
		const t = kiste(0.066, 0.068, 0.008, hoseDunkel); t.rotation.x = -0.12; innen.add(setz(t, s * 0.064 * st.huefte, 0.905, -(0.1 * st.becken + 0.002)));
	}

	// Hals + Kopf
	const hals = gelenk(new THREE.Group()); innen.add(hals); // eigene Gruppe: wird in der Ego-Sicht ausgeblendet
	hals.add(setz(zyl(0.047, 0.057, 0.12, haut, 10), 0, 1.5, 0));
	const kopf = gelenk(new THREE.Group()); kopf.position.y = 1.655; innen.add(kopf);
	const sx = st.kopf;
	kopf.add(baueSchaedel(haut, sx));
	const bartVoll = look.bart === 'vollbart' || look.bart === 'langbart';
	baueGesicht(kopf, { haut, hautFarbe, haarFarbe, augenFarbe: farbwert('augenFarbe', look.augenFarbe), sx, fein, bartVoll });
	baueBart(kopf, look.bart, haar, stoppel, sx);
	baueBrille(kopf, look.brille, sx);

	let schwanz = null, schale = null;
	const hoch = []; // Teile, die über den Kopf hinausragen: im Fahrzeug versteckt, sonst stecken sie im Dach
	if (kost === 'banane') {
		const b = baueBanane(innen, breit, st.bauch); // Gesicht schaut vorn aus der Schale
		schale = gelenk(b.schale); kopf.position.z = b.vor; hals.position.z = b.vor * 0.5;
	} else if (kost === 'dino') {
		schwanz = baueDino(innen, kopf, sx, breit, vorn, hinten); schwanz.userData.fest = true;
	} else {
		const kamm = baueFrisur(kopf, look.frisur, haar, stoppel, sx, HUT_DECKT.includes(look.hut));
		const hut = baueHut(kopf, look.hut, farbwert('hutFarbe', look.hutFarbe), sx);
		if (kamm) hoch.push(gelenk(kamm));
		if (hut) hoch.push(gelenk(hut));
	}

	// Besonderheiten je Oberteil
	const ring = (r, dicke, material, y, neig = 0, z = 0) => {
		const k = new THREE.Mesh(new THREE.TorusGeometry(r, dicke, 6, 16), material);
		k.rotation.x = Math.PI / 2 - neig; k.position.set(0, y, z); innen.add(k); return k;
	};
	const kragenSpitzen = (material, gross = 1) => {
		for (const s of [1, -1]) { const sp = kiste(0.055 * gross, 0.012, 0.04 * gross, material); sp.position.set(s * 0.04 * gross, 1.468, 0.058); sp.rotation.set(0.75, 0, s * -0.35); innen.add(sp); }
	};
	const stehkragen = (farbe, hoehe = 0.07) => {
		const steh = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.072, hoehe, 12, 1, true), sonderMat('kragen|' + farbe, { color: farbe, roughness: rau, side: THREE.DoubleSide }));
		steh.position.y = 1.457 + hoehe / 2; innen.add(steh);
	};
	if (art === 'pullover') ring(0.062, 0.017, glatt, 1.475);
	else if (art === 'tshirt' || art === 'warnweste') ring(0.06, 0.01, dunkler, 1.468);
	else if (art === 'trikot') ring(0.06, 0.011, zweit, 1.468);
	else if (art === 'hoodie') {
		const kapuze = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 10), glatt);
		kapuze.scale.set(1.1, 0.8, 0.75); kapuze.position.set(0, 1.5, -0.085); innen.add(kapuze);
		const rand = kugel(0.06, dunkler, 10, 6); rand.scale.set(1.25, 0.55, 0.5); innen.add(setz(rand, 0, 1.535, -0.125)); // Öffnung der Kapuze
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
	if (art === 'warnweste') { // Weste liegt als zweite Schicht über dem T-Shirt
		const weste = musterMat('warnweste', 0xd7f227, 0, false, 0.8);
		const w = new THREE.Mesh(rumpfGeo(), weste); w.rotation.y = Math.PI / 2; w.scale.set(0.72 * st.tief * 1.09, 1, 1.12 * breit * 1.07); w.position.y = 1.2; innen.add(w);
		if (st.bauch) bauchKugel(weste, 1.06);
	}

	// Zubehör am Rumpf: Rücken (Rucksack, Turnbeutel, Umhang), Hals (Kette, Schal), Kopfhörer
	const zubFarbe = farbwert('zubehoerFarbe', look.zubehoerFarbe), zub = mat(zubFarbe, 0.85), zubDunkel = mat(toene(zubFarbe, 0.7), 0.85);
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

	// Arme: Schulter → Ellenbogen → Hand
	const arme = [];
	const weit = WEIT[art] || 1;
	const handschuh = look.handgelenk === 'handschuhe', handMat = handschuh ? mat(toene(zubFarbe, 0.85), 0.8) : haut;
	const schulterX = 0.16 * breit * st.schulter + 0.04 * dick;
	// Schulterpartie: füllt die Ecke zwischen Rumpf-Rundung und Arm (ärmellos: Haut)
	const partie = kugel(1, aermel === 'ohne' ? haut : flaechenMat, 14, 6); partie.scale.set(schulterX - 0.004, 0.052, 0.088 * st.tief);
	innen.add(setz(partie, 0, 1.428, -0.004));
	for (const seite of [1, -1]) { // 1 = links (+X), -1 = rechts
		const schulter = gelenk(new THREE.Group()); schulter.position.set(seite * schulterX, 1.42, 0);
		const ellbogen = gelenk(new THREE.Group()); ellbogen.position.y = -0.29; schulter.add(ellbogen);
		if (aermel === 'lang') {
			const ra = 0.05 * dick * weit, ru = 0.043 * dick * weit;
			const ober = kapsel(ra, 0.2, aermelMat); ober.position.y = -0.145; schulter.add(ober);
			const unter = kapsel(ru, 0.19, aermelMat); unter.position.y = -0.13; ellbogen.add(unter);
			const buendchen = zyl(0.047 * dick * weit, 0.045 * dick * weit, 0.035, art === 'jacke' || art === 'lederjacke' ? dunkler : art === 'trainingsjacke' ? zweit : art === 'weste' ? mat(toene(zweitFarbe, 0.8), 0.95) : glatt);
			buendchen.position.y = -0.25; ellbogen.add(buendchen);
			if (art === 'trainingsjacke') { // Streifen außen am Ärmel
				schulter.add(setz(kiste(0.006, 0.2, 0.024, zweit), seite * ra, -0.15, 0));
				ellbogen.add(setz(kiste(0.006, 0.2, 0.022, zweit), seite * ru, -0.13, 0));
			}
		} else { // nackte Arme, bei kurzem Ärmel ein Stück Stoff über dem Oberarm
			const ober = kapsel(0.046 * dick, 0.2, haut); ober.position.y = -0.145; schulter.add(ober);
			const unter = kapsel(0.04 * dick, 0.19, haut); unter.position.y = -0.13; ellbogen.add(unter);
			if (aermel === 'kurz') {
				const stueck = kapsel(0.057 * dick, 0.1, flaechenMat); stueck.position.y = -0.07; schulter.add(stueck);
				const rand = art === 'polo' || art === 'trikot' ? zweit : art === 'tshirt' ? dunkler : null; // Saum am Ärmel
				if (rand) schulter.add(setz(zyl(0.0615 * dick, 0.0615 * dick, 0.02, rand), 0, -0.125, 0));
			}
		}
		baueHand(ellbogen, seite, handMat, fein);
		if (handschuh) ellbogen.add(setz(zyl(0.04, 0.036, 0.03, handMat), 0, -0.262, 0));
		else if (look.handgelenk === 'uhr' && seite > 0) {
			ellbogen.add(setz(zyl(0.034 * dick, 0.033 * dick, 0.016, mat(0x1d1e22, 0.6)), 0, -0.276, 0));
			const blatt = rohr(0.017, 0.017, 0.008, mat(0xd9dde0, 0.3), 8); blatt.rotation.z = Math.PI / 2; ellbogen.add(setz(blatt, seite * 0.034 * dick, -0.276, 0));
		} else if (look.handgelenk === 'armband' && seite < 0) {
			ellbogen.add(setz(zyl(0.034 * dick, 0.034 * dick, 0.008, zub), 0, -0.272, 0));
			ellbogen.add(setz(zyl(0.0335 * dick, 0.0335 * dick, 0.006, mat(0xe0b040, 0.35)), 0, -0.282, 0));
		}
		schulter.rotation.z = seite * 0.07; // Arme leicht abgespreizt
		innen.add(schulter); arme.push({ schulter, ellbogen, seite });
	}

	// Beine: Hüfte → Knie → Fuß
	const beine = [];
	for (const seite of [1, -1]) {
		const huefte = gelenk(new THREE.Group()); huefte.position.set(seite * 0.092 * st.huefte, 0.92, 0);
		const knie = gelenk(new THREE.Group()); knie.position.y = -0.42; huefte.add(knie);
		if (kurzLang) { // kurze Hosen: nacktes Bein, darüber ein kurzes Hosenbein
			const ober = kapsel(0.07 * dick, 0.3, haut); ober.position.y = -0.21; huefte.add(ober);
			const eng = hoseArt === 'radler';
			const bein = eng ? zyl(0.0745 * dick, 0.07 * dick, kurzLang, hose) : zyl(0.083 * dick, 0.09 * dick, kurzLang, hose); bein.position.y = 0.02 - kurzLang / 2; huefte.add(bein);
			if (hoseArt !== 'boxer' && !eng) huefte.add(setz(zyl(0.0915 * dick, 0.0915 * dick, 0.018, hoseDunkel), 0, 0.02 - kurzLang + 0.009, 0)); // Saum
			if (hoseArt === 'cargoshorts') {
				huefte.add(setz(kiste(0.03, 0.11, 0.1, hoseDunkel), seite * 0.086 * dick, -0.24, 0));
				huefte.add(setz(kiste(0.036, 0.03, 0.106, mat(toene(hoseFarbe, 0.7), 0.9)), seite * 0.086 * dick, -0.195, 0));
			}
			knie.add(new THREE.Mesh(new THREE.SphereGeometry(0.066 * dick, 10, 6), haut));
			const unter = zyl(0.062 * dick, 0.046 * dick, 0.42, haut); unter.position.y = -0.2; knie.add(unter);
		} else {
			const jogging = hoseArt === 'jogging', f = HOSE_LANG[hoseArt] || HOSE_LANG.jeans, w = f.w;
			const ober = kapsel(0.078 * dick * w, 0.3, hose); ober.position.y = -0.21; huefte.add(ober);
			// Jogginghose läuft zum Bündchen hin schmal zu, Chino etwas, Schlaghose wird weit; alle anderen haben ein gerades Bein.
			const unter = jogging ? zyl(0.074 * dick, 0.056 * dick, 0.36, hose) : zyl(f.o * dick, f.u * dick, 0.4, hose);
			unter.position.y = jogging ? -0.18 : -0.2; knie.add(unter);
			knie.add(new THREE.Mesh(new THREE.SphereGeometry(0.077 * dick * w, 10, 6), hose));
			if (jogging) {
				const bund = zyl(0.05 * dick, 0.05 * dick, 0.05, mat(toene(hoseFarbe, 0.65), 0.98));
				bund.position.y = -0.375; knie.add(bund);
				const streif = kiste(0.006, 0.34, 0.03, mat(0xe9e9e9, 0.9));
				streif.position.set(seite * 0.07 * dick, -0.17, 0); streif.rotation.z = seite * -0.05; knie.add(streif);
			} else if (hoseArt === 'jeans') { // umgeschlagener Saum
				knie.add(setz(zyl((f.u + 0.004) * dick, (f.u + 0.004) * dick, 0.035, mat(toene(hoseFarbe, 1.22), 0.9)), 0, -0.383, 0));
			} else if (hoseArt === 'baggy') { // Stoff staut sich über dem Schuh
				const wulst = kugel(0.1 * dick, hose, 10, 6); wulst.scale.set(1, 0.32, 1.06); knie.add(setz(wulst, 0, -0.385, 0.005));
			} else if (hoseArt === 'cargo') { // aufgesetzte Tasche mit Klappe außen am Oberschenkel
				huefte.add(setz(kiste(0.03, 0.12, 0.1, hoseDunkel), seite * 0.078 * dick * w, -0.3, 0));
				huefte.add(setz(kiste(0.036, 0.035, 0.106, mat(toene(hoseFarbe, 0.72), 0.9)), seite * 0.078 * dick * w, -0.25, 0));
			}
		}
		if (art === 'bademantel') { const schoss = zyl(0.09 * dick, 0.102 * dick, 0.42, flaechenMat); schoss.position.y = -0.19; huefte.add(schoss); }
		const fuss = gelenk(new THREE.Group()); fuss.position.y = -0.5; knie.add(fuss);
		fuss.add(baueSchuh(look.schuhe, haut, farbwert('schuhFarbe', look.schuhFarbe), fein));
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

	let phase = 0, ruhe = Math.random() * 6, schrittNr = -1; // schrittNr: zählt die Schritte (Fußaufsetzer) für den Ton
	// Bewegt Arme und Beine. tempo = Geschwindigkeit in m/s (0 = stehen).
	function bewege(dt, tempo) {
		const laeuft = tempo > 0.15;
		ruhe += dt;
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
		rumpf.scale.y = 1 + (laeuft ? 0 : Math.sin(ruhe * 1.6) * 0.008); // Atmen im Stand
	}

	// Sitzhaltung im Fahrzeug: Beine weg (stecken in der Karosserie), Arme nach vorn; am Steuer höher.
	// Die Füße der Figur liegen bei y = 0, die Hüfte bei 0,92 × (Körpergröße / 1,80).
	function sitze(an, lenkt = false) {
		for (const b of beine) { b.huefte.visible = !an; for (const t of [b.huefte, b.knie, b.fuss]) t.rotation.set(0, 0, 0); }
		if (schwanz) schwanz.visible = !an; // der Dino-Schwanz würde sonst durch den Sitz ragen
		if (rueckG) rueckG.visible = !an;   // Rucksack, Turnbeutel, Umhang ebenso
		for (const teil of hoch) teil.visible = !an;
		if (schale) schale.scale.y = an ? 0.86 : 1; // Banane duckt sich unter das Dach
		innen.position.y = 0; innen.rotation.x = 0; ober.rotation.set(0, 0, 0);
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
	function greife(ziele) {
		for (const a of arme) {
			const z = ziele[a.seite > 0 ? 0 : 1]; if (!z) continue;
			gM.identity();
			for (let o = a.schulter.parent; o && o !== gruppe; o = o.parent) { o.updateMatrix(); gM.premultiply(o.matrix); }
			gT.copy(z).applyMatrix4(gM.invert()).sub(a.schulter.position);
			const d = THREE.MathUtils.clamp(gT.length(), 0.12, OA + UA - 0.003);
			const beta = Math.PI - Math.acos(THREE.MathUtils.clamp((OA * OA + UA * UA - d * d) / (2 * OA * UA), -1, 1));
			const hy = OA + UA * Math.cos(beta), hz = UA * Math.sin(beta); // Hand bei hängendem Oberarm: (0, −hy, hz)
			const sp = Math.asin(THREE.MathUtils.clamp(gT.x / Math.max(0.05, hy), -1, 1));
			const ax = Math.atan2(gT.z, gT.y) - Math.atan2(hz, -hy * Math.cos(sp));
			a.schulter.rotation.set(ax, 0, sp); a.ellbogen.rotation.set(-beta, -a.seite * DREH_GRIFF, 0); // Unterarm eindrehen: Handrücken nach oben, Daumen innen unter den Griff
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
		innen.position.y = 0; innen.rotation.x = 0;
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
	function rumpfAus(an) { for (const c of ober.children) if (c !== kopf && c !== hals && !arme.some(a => a.schulter === c)) c.visible = !an; } // Frisur, Hut, Brille, Kopfhörer hängen am Kopf und verschwinden mit
	// Augenpunkt in Koordinaten der Figur-Gruppe (Füße = 0, Blick = +Z), aus der echten Haltung: Oberkörper-Neigung (Hocke, Motorrad), Körpergröße und Hüpfen
	// kommen von selbst mit. vor = Meter nach vorn vom Gesichtspunkt (damit die Kamera vor Brust und Schultern liegt), runter = Meter tiefer (entspannt sitzen).
	// Rückgabe: out. Die Matrizen werden hier aufgefrischt, weil die Figur ihre Gelenke erst beim Zeichnen nachrechnet.
	function augeLokal(out, vor = 0.1, runter = 0) {
		out.set(0, 0.012, 0.098 + vor / (groesse / 1.8));
		for (let o = kopf; o && o !== gruppe; o = o.parent) { o.updateMatrix(); out.applyMatrix4(o.matrix); }
		out.y -= runter;
		return out;
	}

	const figur = { gruppe, bewege, klettere, sitze, sitzeMoto, greife, stehePose, sitzeAuf, kopfAus, rumpfAus, augeLokal, groesse, look, beiSchritt: null, schrittPhase: () => phase, gelenke: { beine, arme, ober, innen } }; // gelenke: Talwiese (Liegen, Rudern, Rauchen) // beiSchritt(tempo): setzt ton.js
	return figur;
}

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
