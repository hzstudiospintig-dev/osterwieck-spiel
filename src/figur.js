// Die Spielfigur: aus einfachen Formen gebaut, damit jede Auswahl im Menü sichtbar wird.
// Blickrichtung der Figur ist +Z. Maße in Metern, Grundfigur ist 1,80 m groß.
// Auswahl und Farben: figur_optionen.js · Einzelteile (Frisur, Hut, Schuhe, Muster, Kostüme): figur_teile.js
import * as THREE from 'three';
import { OPTIONEN, STANDARD_LOOK, pruefeLook, farbwert } from './figur_optionen.js';
import { mat, kapsel, toene, mische, musterMat, baueFrisur, baueBart, baueBrille, baueHut, baueSchuh, KOSTUEM, baueBanane, baueDino } from './figur_teile.js';

export { OPTIONEN, STANDARD_LOOK, pruefeLook };

// Körperbau je Statur: dick = Arme/Beine, breit/tief = Rumpf, kopf = Kopfbreite
const STATUR = {
	normal: { dick: 1, breit: 1, tief: 1, becken: 1, saum: 1, huefte: 1, kopf: 0.95, bauch: false },
	schmal: { dick: 0.88, breit: 0.9, tief: 0.92, becken: 0.92, saum: 0.92, huefte: 0.95, kopf: 0.93, bauch: false },
	kraeftig: { dick: 1.2, breit: 1.15, tief: 1.12, becken: 1.08, saum: 1.12, huefte: 1.06, kopf: 1.0, bauch: false },
	mollig: { dick: 1.2, breit: 1.28, tief: 1.3, becken: 1.25, saum: 1.42, huefte: 1.12, kopf: 1.04, bauch: true },
};
const AERMEL = { tshirt: 'kurz', trikot: 'kurz', warnweste: 'kurz', hawaii: 'kurz', unterhemd: 'ohne' }; // alles andere: lang
const GEMUSTERT = ['jacke', 'trikot', 'hemd', 'bademantel', 'hawaii', 'unterhemd'];
const HUT_DECKT = ['cap', 'caprueck', 'muetze', 'bucket'];

const zyl = (rOben, rUnten, hoch, material, seiten = 12) => new THREE.Mesh(new THREE.CylinderGeometry(rOben, rUnten, hoch, seiten), material);
const kiste = (x, y, z, material) => new THREE.Mesh(new THREE.BoxGeometry(x, y, z), material);

// Baut eine Figur nach der Auswahl. Rückgabe: { gruppe, bewege(dt, tempo), sitze, sitzeMoto, sitzeAuf, kopfAus, augeLokal, groesse, look }
export function baueFigur(lookRoh) {
	const look = pruefeLook(lookRoh);
	const st = STATUR[look.statur], dick = st.dick, breit = st.breit;
	const kost = look.kostuem !== 'keins' ? look.kostuem : null;
	const hautFarbe = farbwert('haut', look.haut), haarFarbe = farbwert('haar', look.haar);
	const haut = mat(hautFarbe, 0.75), haar = mat(haarFarbe, 0.9), stoppel = mat(mische(hautFarbe, haarFarbe, 0.45), 0.9);

	// Oberteil: glatter Stoff + (je nach Art) gemalter Stoff für den Rumpf
	const art = kost ? 'kostuem' : look.oberteil;
	const stoffFarbe = kost ? KOSTUEM[kost].farbe : farbwert('oberteilFarbe', look.oberteilFarbe);
	const glatt = mat(stoffFarbe, 0.95), dunkler = mat(toene(stoffFarbe, 0.7), 0.95);
	const gemustert = GEMUSTERT.includes(art);
	const rumpfMat = gemustert ? musterMat(art, stoffFarbe, hautFarbe) : glatt;
	const flaechenMat = gemustert && art !== 'jacke' && art !== 'trikot' ? musterMat(art, stoffFarbe, hautFarbe, true) : glatt; // Ärmel
	const aermel = kost ? 'lang' : (AERMEL[art] || 'lang');

	// Hose
	const beinFarbe = kost ? KOSTUEM[kost].beine : null;
	const hoseArt = beinFarbe != null ? 'kostuem' : look.hose;
	const hoseFarbe = beinFarbe ?? farbwert('hosenFarbe', look.hosenFarbe);
	const hose = hoseArt === 'boxer' ? musterMat('punkte', hoseFarbe) : mat(hoseFarbe, hoseArt === 'jogging' ? 0.97 : 0.9);
	const kurzeHose = hoseArt === 'shorts' || hoseArt === 'boxer';

	// Wo liegt die Oberfläche des Rumpfs in Höhe y? (damit Taschen, Knoten usw. bei jeder Statur aufliegen)
	const hinten = y => { const dy = Math.max(0, Math.abs(y - 1.2) - 0.135); return 0.72 * st.tief * Math.sqrt(Math.max(0, 0.165 ** 2 - dy * dy)); };
	const vorn = y => {
		let z = hinten(y);
		if (st.bauch) { const q = 1 - ((y - 1.13) / 0.2375) ** 2; if (q > 0) z = Math.max(z, 0.05 + 0.152 * Math.sqrt(q)); }
		return z;
	};

	const innen = new THREE.Group(); // wird auf die Körpergröße skaliert

	// Becken + Rumpf
	const becken = kapsel(0.135, 0.09, hose);
	becken.rotation.z = Math.PI / 2; becken.scale.set(1, breit, 0.8 * st.becken);
	becken.position.y = 0.94;
	const rumpf = kapsel(0.165, 0.27, rumpfMat);
	rumpf.rotation.y = Math.PI / 2; // gedreht, damit die Naht des Musters (Knopfleiste) vorn liegt; Breite und Tiefe sind dadurch vertauscht
	rumpf.scale.set(0.72 * st.tief, 1, 1.12 * breit);
	rumpf.position.y = 1.2;
	innen.add(becken, rumpf);
	const bauchKugel = (material, mehr = 1) => { // gedreht, damit die Muster-Mitte (Knopfleiste) vorn liegt
		const bauch = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), material);
		bauch.rotation.y = Math.PI / 2; bauch.scale.set(0.8 * mehr, 1.25 * mehr, 1.2 * mehr); bauch.position.set(0, 1.13, 0.05); innen.add(bauch);
	};
	if (st.bauch) bauchKugel(art === 'unterhemd' ? flaechenMat : rumpfMat);
	// Saum unten am Oberteil
	const lang = art === 'bademantel' ? 0.17 : 0.05; // der Bademantel reicht über das Becken
	const saum = zyl(0.17, 0.168, lang, art === 'jacke' ? dunkler : art === 'bademantel' ? flaechenMat : glatt, 20);
	saum.scale.set(1.12 * breit, 1, 0.74 * st.saum * (art === 'bademantel' ? 1.08 : 1)); saum.position.y = 1.015 - lang / 2; innen.add(saum);

	// Hals + Kopf
	const hals = zyl(0.05, 0.055, 0.1, haut);
	hals.position.y = 1.5; innen.add(hals);
	const kopf = new THREE.Group(); kopf.position.y = 1.655; innen.add(kopf);
	const sx = st.kopf;
	const schaedel = new THREE.Mesh(new THREE.SphereGeometry(0.108, 20, 16), haut);
	schaedel.scale.set(sx, 1.14, 1.0); kopf.add(schaedel);
	const auge = mat(0x2a2f38, 0.4);
	for (const x of [-0.038, 0.038]) {
		const a = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 8, 8), auge); a.position.set(x, 0.012, 0.098); kopf.add(a);
		const ohr = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), haut); ohr.scale.set(0.5, 1, 0.8);
		ohr.position.set(Math.sign(x) * 0.108 * sx, 0.0, 0.0); kopf.add(ohr);
	}
	const nase = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), haut); nase.scale.set(0.9, 1.2, 1); nase.position.set(0, -0.012, 0.106); kopf.add(nase);
	baueBart(kopf, look.bart, haar, stoppel, sx);
	baueBrille(kopf, look.brille, sx);

	let schwanz = null, schale = null;
	const hoch = []; // Teile, die über den Kopf hinausragen: im Fahrzeug versteckt, sonst stecken sie im Dach
	if (kost === 'banane') {
		const b = baueBanane(innen, breit, st.bauch); // Gesicht schaut vorn aus der Schale
		schale = b.schale; kopf.position.z = b.vor; hals.position.z = b.vor * 0.5;
	} else if (kost === 'dino') {
		schwanz = baueDino(innen, kopf, sx, breit, vorn, hinten);
	} else {
		const kamm = baueFrisur(kopf, look.frisur, haar, stoppel, sx, HUT_DECKT.includes(look.hut));
		const hut = baueHut(kopf, look.hut, farbwert('hutFarbe', look.hutFarbe), sx);
		if (kamm) hoch.push(kamm);
		if (hut) hoch.push(hut);
	}

	// Besonderheiten je Oberteil
	const ring = (r, dicke, material, y, neig = 0, z = 0) => {
		const k = new THREE.Mesh(new THREE.TorusGeometry(r, dicke, 8, 20), material);
		k.rotation.x = Math.PI / 2 - neig; k.position.set(0, y, z); innen.add(k); return k;
	};
	const kragenSpitzen = material => {
		for (const s of [1, -1]) { const sp = kiste(0.055, 0.012, 0.04, material); sp.position.set(s * 0.04, 1.468, 0.058); sp.rotation.set(0.75, 0, s * -0.35); innen.add(sp); }
	};
	if (art === 'pullover') ring(0.062, 0.017, glatt, 1.475);
	else if (art === 'tshirt' || art === 'warnweste') ring(0.06, 0.01, dunkler, 1.468);
	else if (art === 'trikot') ring(0.06, 0.011, mat(0xf4f4f1, 0.9), 1.468);
	else if (art === 'hoodie') {
		const kapuze = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), glatt);
		kapuze.scale.set(1.1, 0.8, 0.75); kapuze.position.set(0, 1.5, -0.085); innen.add(kapuze);
		ring(0.075, 0.022, glatt, 1.475, 0.25, 0.005);
		const tasche = kiste(0.24, 0.11, 0.03, mat(toene(stoffFarbe, 0.9), 0.95));
		tasche.position.set(0, 1.07, vorn(1.07) - 0.001); innen.add(tasche);
		const kordel = mat(0xf2f2f2, 0.8);
		for (const x of [-0.03, 0.03]) { const k = zyl(0.005, 0.005, 0.13, kordel, 6); k.position.set(x, 1.39, vorn(1.39) + (st.bauch ? 0.02 : 0.01)); innen.add(k); }
	} else if (art === 'jacke') {
		const steh = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.072, 0.07, 14, 1, true), new THREE.MeshStandardMaterial({ color: toene(stoffFarbe, 0.7), roughness: 0.95, side: THREE.DoubleSide }));
		steh.position.y = 1.492; innen.add(steh);
	} else if (art === 'hemd' || art === 'hawaii') {
		ring(0.058, 0.01, flaechenMat, 1.47); kragenSpitzen(art === 'hemd' ? mat(toene(stoffFarbe, 1.25), 0.95) : flaechenMat);
	} else if (art === 'bademantel') {
		ring(0.07, 0.024, mat(toene(stoffFarbe, 1.3), 1), 1.47, 0.35, -0.012);
		const knoten = kiste(0.06, 0.045, 0.03, dunkler); knoten.position.set(0, 1.136, vorn(1.136) + 0.008); innen.add(knoten);
		for (const s of [1, -1]) { const ende = kiste(0.02, 0.12, 0.012, dunkler); ende.position.set(s * 0.022, 1.065, vorn(1.065) + 0.01); ende.rotation.z = s * 0.12; innen.add(ende); }
	}
	if (art === 'warnweste') { // Weste liegt als zweite Schicht über dem T-Shirt
		const weste = musterMat('warnweste', 0xd7f227, 0, false, 0.8);
		const w = kapsel(0.165, 0.27, weste); w.rotation.y = Math.PI / 2; w.scale.set(0.72 * st.tief * 1.09, 1, 1.12 * breit * 1.07); w.position.y = 1.2; innen.add(w);
		if (st.bauch) bauchKugel(weste, 1.06);
	}

	// Arme: Schulter → Ellenbogen → Hand
	const arme = [];
	const weit = art === 'bademantel' ? 1.22 : art === 'jacke' ? 1.08 : 1;
	for (const seite of [1, -1]) { // 1 = links (+X), -1 = rechts
		const schulter = new THREE.Group(); schulter.position.set(seite * 0.215 * breit, 1.42, 0);
		const ellbogen = new THREE.Group(); ellbogen.position.y = -0.29; schulter.add(ellbogen);
		if (aermel === 'lang') {
			const ober = kapsel(0.05 * dick * weit, 0.2, flaechenMat); ober.position.y = -0.145; schulter.add(ober);
			const unter = kapsel(0.043 * dick * weit, 0.19, flaechenMat); unter.position.y = -0.13; ellbogen.add(unter);
			const buendchen = zyl(0.047 * dick * weit, 0.045 * dick * weit, 0.035, art === 'jacke' ? dunkler : glatt);
			buendchen.position.y = -0.25; ellbogen.add(buendchen);
		} else { // nackte Arme, bei kurzem Ärmel ein Stück Stoff über dem Oberarm
			const ober = kapsel(0.046 * dick, 0.2, haut); ober.position.y = -0.145; schulter.add(ober);
			const unter = kapsel(0.04 * dick, 0.19, haut); unter.position.y = -0.13; ellbogen.add(unter);
			if (aermel === 'kurz') { const stueck = kapsel(0.057 * dick, 0.1, flaechenMat); stueck.position.y = -0.07; schulter.add(stueck); }
		}
		const hand = new THREE.Mesh(new THREE.SphereGeometry(0.043, 10, 8), haut); hand.scale.set(0.8, 1.15, 1);
		hand.position.y = -0.305; ellbogen.add(hand);
		schulter.rotation.z = seite * 0.07; // Arme leicht abgespreizt
		innen.add(schulter); arme.push({ schulter, ellbogen, seite });
	}

	// Beine: Hüfte → Knie → Fuß
	const beine = [];
	for (const seite of [1, -1]) {
		const huefte = new THREE.Group(); huefte.position.set(seite * 0.092 * st.huefte, 0.92, 0);
		const knie = new THREE.Group(); knie.position.y = -0.42; huefte.add(knie);
		if (kurzeHose) { // Shorts / Boxershorts: nacktes Bein, darüber ein kurzes Hosenbein
			const ober = kapsel(0.07 * dick, 0.3, haut); ober.position.y = -0.21; huefte.add(ober);
			const lang = hoseArt === 'boxer' ? 0.2 : 0.31;
			const bein = zyl(0.083 * dick, 0.09 * dick, lang, hose); bein.position.y = 0.02 - lang / 2; huefte.add(bein);
			knie.add(new THREE.Mesh(new THREE.SphereGeometry(0.066 * dick, 12, 8), haut));
			const unter = zyl(0.062 * dick, 0.046 * dick, 0.42, haut); unter.position.y = -0.2; knie.add(unter);
		} else {
			const w = hoseArt === 'cargo' ? 1.07 : 1;
			const ober = kapsel(0.078 * dick * w, 0.3, hose); ober.position.y = -0.21; huefte.add(ober);
			// Jogginghose läuft zum Bündchen hin schmal zu, alle anderen haben ein gerades, weites Bein.
			const jogging = hoseArt === 'jogging';
			const unter = jogging ? zyl(0.074 * dick, 0.056 * dick, 0.36, hose) : zyl(0.076 * dick * w, 0.078 * dick * w, 0.4, hose);
			unter.position.y = jogging ? -0.18 : -0.2; knie.add(unter);
			knie.add(new THREE.Mesh(new THREE.SphereGeometry(0.077 * dick * w, 12, 8), hose));
			if (jogging) {
				const bund = zyl(0.05 * dick, 0.05 * dick, 0.05, mat(toene(hoseFarbe, 0.65), 0.98));
				bund.position.y = -0.375; knie.add(bund);
				const streif = kiste(0.006, 0.34, 0.03, mat(0xe9e9e9, 0.9));
				streif.position.set(seite * 0.07 * dick, -0.17, 0); streif.rotation.z = seite * -0.05; knie.add(streif);
			} else if (hoseArt === 'cargo') { // aufgesetzte Tasche mit Klappe außen am Oberschenkel
				const tasche = kiste(0.03, 0.12, 0.1, mat(toene(hoseFarbe, 0.9), 0.9)); tasche.position.set(seite * 0.078 * dick * w, -0.3, 0); huefte.add(tasche);
				const klappe = kiste(0.036, 0.035, 0.106, mat(toene(hoseFarbe, 0.75), 0.9)); klappe.position.set(seite * 0.078 * dick * w, -0.25, 0); huefte.add(klappe);
			}
		}
		if (art === 'bademantel') { const schoss = zyl(0.09 * dick, 0.102 * dick, 0.42, flaechenMat); schoss.position.y = -0.19; huefte.add(schoss); }
		const fuss = new THREE.Group(); fuss.position.y = -0.5; knie.add(fuss);
		fuss.add(baueSchuh(look.schuhe, haut));
		innen.add(huefte); beine.push({ huefte, knie, fuss, seite });
	}

	// Oberkörper (alles außer den Beinen) in eine eigene Gruppe mit Drehpunkt an der Hüfte: So kann er sich beim
	// Hinsetzen vorbeugen, ohne dass die Beine mitkippen.
	const ober = new THREE.Group(); ober.position.y = 0.93;
	for (const teil of [...innen.children]) if (!beine.some(b => b.huefte === teil)) { teil.position.y -= 0.93; ober.add(teil); }
	innen.add(ober);

	// Auf die gewählte Körpergröße bringen (Grundfigur 1,80 m).
	const groesse = Number(look.groesse) / 100;
	innen.scale.setScalar(groesse / 1.8);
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
		ziel(ober, 'x', 0);
		if (schwanz) schwanz.visible = true;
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
		for (const b of beine) { b.huefte.visible = !an; b.huefte.rotation.x = b.knie.rotation.x = b.fuss.rotation.x = 0; }
		if (schwanz) schwanz.visible = !an; // der Dino-Schwanz würde sonst durch den Sitz ragen
		for (const teil of hoch) teil.visible = !an;
		if (schale) schale.scale.y = an ? 0.86 : 1; // Banane duckt sich unter das Dach
		innen.position.y = 0; innen.rotation.x = 0; ober.rotation.x = 0;
		for (const a of arme) {
			a.schulter.rotation.x = an ? (lenkt ? -1.1 : -0.4) : 0;
			a.schulter.rotation.z = a.seite * 0.07; // Arme leicht abgespreizt (sitzeMoto spreizt weiter)
			a.ellbogen.rotation.x = an ? (lenkt ? -0.4 : -1.0) : -0.12;
		}
	}

	// Sitzhaltung auf einem Motorrad (Motocross): Beine angewinkelt, Füße auf den Rasten, Oberkörper nach vorn, Hände am Lenker.
	// Ziele in Metern bei 1,80 m Körpergröße, von der Hüfte aus gemessen (z = nach vorn, y = nach oben):
	// fuss = Fußrast, griff = Lenkergriff, vor = Neigung des Oberkörpers (rad). Die Gelenke rechnet ein Zwei-Knochen-Rechner aus.
	// Rückgabe: Gelenkwinkel, nur zum Prüfen.
	function sitzeMoto(an, z = {}) {
		sitze(an, true);
		if (!an) return null;
		const fuss = z.fuss || { z: 0.1, y: -0.66 }, griff = z.griff || { z: 0.44, y: 0.16 }, vor = z.vor ?? 0.42, k = groesse / 1.8;
		// Zwei Knochen (Längen a, b) erreichen einen Punkt (dz, dy) relativ zum Gelenk: Winkel des oberen Knochens aus der Senkrechten
		// nach vorn (alpha) und Beugung im Zwischengelenk (beta). knieVor: Das Zwischengelenk zeigt nach vorn (Knie) bzw. nach hinten (Ellbogen).
		const zweiKnochen = (a, b, dz, dy, knieVor) => {
			const d = Math.min(Math.hypot(dz, dy), a + b - 0.002), psi = Math.atan2(dz, -dy);
			const A = Math.acos(THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
			const beta = Math.PI - Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
			return { alpha: knieVor ? psi + A : psi - A, beta };
		};
		for (const b of beine) {
			const r = zweiKnochen(0.42, 0.5, fuss.z / k, fuss.y / k, true);
			b.huefte.visible = true; b.huefte.rotation.x = -r.alpha; b.knie.rotation.x = r.beta; b.fuss.rotation.x = 0.35;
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
	// Augenpunkt in Koordinaten der Figur-Gruppe (Füße = 0, Blick = +Z), aus der echten Haltung: Oberkörper-Neigung (Hocke, Motorrad), Körpergröße und Hüpfen
	// kommen von selbst mit. vor = Meter nach vorn vom Gesichtspunkt (damit die Kamera vor Brust und Schultern liegt), runter = Meter tiefer (entspannt sitzen).
	// Rückgabe: out. Die Matrizen werden hier aufgefrischt, weil die Figur ihre Gelenke erst beim Zeichnen nachrechnet.
	function augeLokal(out, vor = 0.1, runter = 0) {
		out.set(0, 0.012, 0.098 + vor / (groesse / 1.8));
		for (let o = kopf; o && o !== gruppe; o = o.parent) { o.updateMatrix(); out.applyMatrix4(o.matrix); }
		out.y -= runter;
		return out;
	}

	const figur = { gruppe, bewege, klettere, sitze, sitzeMoto, sitzeAuf, kopfAus, augeLokal, groesse, look, beiSchritt: null, gelenke: { beine, arme, ober, innen } }; // gelenke: Talwiese (Liegen, Rudern, Rauchen) // beiSchritt(tempo): setzt ton.js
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
