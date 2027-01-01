// Tuning-Katalog (28.12.2026, Wunsch: „tuning einmal komplett überarbeiten und passender für die einzelnen autos machen“):
// je Automodell steht hier, was die Tuningwerkstatt anbietet – Motorstufen mit PS, Aufladung, Felgen, Farben ab Werk, Anbauteile.
// Schlüssel = spec.modell. Die Nummern (Felgendesign, Flügelform …) sind die aus tuning.js/karosserie.js; hier wird nur ausgewählt und benannt.
// Neues Auto: Eintrag anlegen. Ohne Eintrag gilt STANDARD, die Leistungsstufen werden dann aus dem Datenblatt gerechnet.
//
// mo = [[Name, PS] × 4] (Platz 0 = Serie) · tb = [Name, PS obendrauf] · ge/br/fw = Namen · zoll = Größen in Zoll · rad = [[Design, Name], …]
// werk = [[Name, Farbe, Metallic 0/1], …] · s/ap = [[Form, Name], …] (Heck, Auspuff) · lippe/schweller/diffusor = Namen · tief = größte Tieferlegung
// (Platz in TIEFER) · hoch = Höherlegung im Angebot
//
// Herkunft der PS-Werte (siehe LIZENZEN.md, „Tuning“): Golf/Leon 180 PS = Angebot ABT, 320d 209 PS = üblicher Stand mit Software, A4 310 PS = Software,
// Citigo 75 PS = gleicher Motor ab Werk, 84 PS = Software, Challenger-Kompressor = gut 200 PS mehr laut Hersteller. Alles andere ist geschätzt.
// Farbtöne ab Werk: echte Farbnamen, Farbwerte nach Augenmaß.
const GETRIEBE_HAND = ['Serie', 'Kurzer Schaltweg', 'Kurze Achse'], GETRIEBE_AUTO = ['Serie', 'Software', 'Software + kurze Achse'];
const BREMSE = ['Serie', 'Sportbeläge', '6-Kolben-Anlage'], FAHRWERK = ['Serie', 'Sportfedern', 'Komfort', 'Gewinde'];

export const STANDARD = {
	ge: GETRIEBE_HAND, br: BREMSE, fw: FAHRWERK, tb: ['Größerer Lader', 0.3],
	zoll: [17, 18, 19, 20], rad: [[1, '5-Speichen'], [2, 'Vielspeichen'], [3, 'Doppelspeichen'], [5, 'Y-Speichen'], [4, 'Tiefbett']],
	werk: [], s: [[1, 'Flügel'], [2, 'Lippe'], [3, 'GT-Flügel']], ap: [[1, 'Doppelrohr'], [2, 'Sport']],
	lippe: ['Aus', 'Schwarz', 'Wagenfarbe'], schweller: ['Aus', 'Schwarz', 'Wagenfarbe'], diffusor: ['Aus', 'Schwarz'], tief: 3, hoch: false,
};
const HECK_KOMPAKT = [[4, 'Dachspoiler'], [2, 'Abrisskante'], [1, 'Flügel'], [3, 'GT-Flügel']], HECK_KOMBI = [[4, 'Dachspoiler'], [2, 'Abrisskante']];
const ROHR_KOMPAKT = [[5, 'Doppelrohr links'], [1, 'Doppelrohr'], [2, 'Zwei Endrohre'], [3, 'Vier Endrohre']];

const GOLF = {
	mo: [['Serie', 150], ['Software', 180], ['Software + Auspuff', 195], ['+ Ladeluftkühler', 210]], tb: ['Größerer Lader', 50],
	zoll: [17, 18, 19], s: HECK_KOMPAKT, ap: ROHR_KOMPAKT,
	rad: [[3, 'Doppelspeichen'], [1, '5-Speichen'], [5, 'Y-Speichen'], [7, 'Turbine'], [2, 'Vielspeichen'], [6, 'Kreuzspeichen'], [4, 'Tiefbett']],
};
const NUR_KANTE = [[2, 'Abrisskante']]; // Wagen mit festem Flügel ab Werk: kein zweiter obendrauf

export const KATALOG = {
	golf7: { ...GOLF,
		werk: [['Uranograu', 0x75726e, 0], ['Pure White', 0xf0f1f0, 0], ['Tornadorot', 0xb0120f, 0], ['Lapiz Blue', 0x0c3f9c, 1], ['Deep Black', 0x08090b, 1], ['Tungsten Silver', 0xa7abad, 1], ['Limestone Grey', 0x5d6164, 1], ['Atlantic Blue', 0x14273f, 1]] },
	golf8: { ...GOLF, ge: GETRIEBE_AUTO,
		mo: [['Serie', 150], ['Software', 180], ['Software + Auspuff', 192], ['+ Ladeluftkühler', 205]],
		werk: [['Pure White', 0xf0f1f1, 0], ['Moonstone Grey', 0x8d9294, 0], ['Lapiz Blue', 0x0c3f9c, 1], ['Kings Red', 0x8e1016, 1], ['Lime Yellow', 0xb9c416, 1], ['Dolphin Grey', 0x4b4f54, 1], ['Deep Black', 0x08090b, 1], ['Atlantic Blue', 0x14273f, 1]] },
	hofkompakt: { ...GOLF, ge: GETRIEBE_AUTO,
		mo: [['Serie', 150], ['Software', 180], ['Software + Auspuff', 192], ['+ Ladeluftkühler', 205]],
		werk: [['Weiß', 0xf0f1f1, 0], ['Mondgrau', 0x8d9294, 0], ['Königsblau', 0x0c3f9c, 1], ['Rubinrot', 0x8e1016, 1], ['Limette', 0xb9c416, 1], ['Schwarz', 0x08090b, 1]] },
	leonst: {
		mo: [['Serie', 150], ['Software', 180], ['Software + Auspuff', 195], ['+ Ladeluftkühler', 210]], tb: ['Größerer Lader', 50],
		zoll: [17, 18, 19], rad: [[1, 'FR 5-Speichen'], [3, 'Doppelspeichen'], [7, 'Turbine'], [5, 'Y-Speichen'], [2, 'Vielspeichen'], [6, 'Kreuzspeichen']],
		s: HECK_KOMBI, ap: ROHR_KOMPAKT,
		werk: [['Nevada-Weiß', 0xe8e9ea, 1], ['Desire-Rot', 0x8f0f18, 1], ['Mystery-Blau', 0x15306a, 1], ['Monsanto-Grau', 0x4c5054, 1], ['Alor-Blau', 0x2a6fb8, 1], ['Midnight-Schwarz', 0x0a0b0d, 1], ['Emoción-Rot', 0xb51a1a, 0]] },
	e90: {
		mo: [['Serie', 184], ['Software', 209], ['Software + Auspuff', 220], ['+ Ladeluftkühler', 235]], tb: ['Größerer Lader', 40], br: ['Serie', 'Sportbeläge', '6-Kolben Performance'],
		zoll: [17, 18, 19, 20], rad: [[6, 'Kreuzspeichen'], [3, 'M-Doppelspeichen'], [1, 'Sternspeichen'], [5, 'Y-Speichen'], [2, 'Vielspeichen'], [4, 'Tiefbett']],
		s: [[2, 'Abrisskante'], [4, 'Entenbürzel'], [1, 'Flügel'], [3, 'GT-Flügel']], ap: [[5, 'Doppelrohr links'], [2, 'Zwei Endrohre'], [3, 'Vier Endrohre']],
		werk: [['Schwarz', 0x0b0c0e, 0], ['Saphirschwarz', 0x101318, 1], ['Alpinweiß', 0xeef0f0, 0], ['Le-Mans-Blau', 0x123f8f, 1], ['Montegoblau', 0x1c4aa5, 1], ['Interlagosblau', 0x23275e, 1], ['Spacegrau', 0x565a5f, 1], ['Titansilber', 0xb0b4b7, 1], ['Karmesinrot', 0x8e1217, 0]] },
	passatb7: {
		mo: [['Serie', 140], ['Software', 165], ['Software + Auspuff', 175], ['+ Ladeluftkühler', 190]], tb: ['Größerer Lader', 30],
		zoll: [16, 17, 18, 19], rad: [[2, 'Vielspeichen'], [3, 'Doppelspeichen'], [1, '5-Speichen'], [5, 'Y-Speichen'], [8, 'Aero']],
		s: HECK_KOMBI, ap: [[5, 'Doppelrohr links'], [1, 'Doppelrohr'], [2, 'Zwei Endrohre']],
		werk: [['Deep Black', 0x0e0f11, 1], ['Candy-Weiß', 0xeceeee, 0], ['Reflexsilber', 0xaeb2b5, 1], ['Islandgrau', 0x6e7376, 1], ['Night Blue', 0x142036, 1], ['Mocca-Anthrazit', 0x3b3734, 1], ['Tornadorot', 0xa8120f, 0]] },
	a4allroad: {
		mo: [['Serie', 265], ['Software', 310], ['Software + Auspuff', 330], ['+ Ladeluftkühler', 350]], tb: ['Hybridlader', 60], ge: GETRIEBE_AUTO,
		zoll: [17, 18, 19, 20], rad: [[1, '5-Arm'], [3, 'Doppelspeichen'], [5, 'Y-Speichen'], [7, 'Rotor'], [10, 'Gelände'], [2, 'Vielspeichen']],
		s: HECK_KOMBI, ap: [[1, 'Doppelrohr'], [2, 'Zwei Endrohre'], [3, 'Vier Endrohre']], lippe: ['Aus', 'Schwarz', 'Wagenfarbe', 'Edelstahl'], schweller: ['Aus', 'Schwarz', 'Wagenfarbe', 'Edelstahl'], diffusor: ['Aus', 'Schwarz', 'Edelstahl'], tief: 2, hoch: true,
		werk: [['Nardograu', 0x66696b, 0], ['Gletscherweiß', 0xe9ebeb, 1], ['Mythosschwarz', 0x0a0b0e, 1], ['Navarrablau', 0x16315f, 1], ['Distriktgrün', 0x2b3a33, 1], ['Manhattangrau', 0x44484d, 1], ['Florettsilber', 0xb3b6b9, 1], ['Tangorot', 0x9a1319, 1]] },
	citigo: {
		mo: [['Serie', 60], ['75-PS-Software', 75], ['Software + Auspuff', 84], ['+ Nockenwelle', 92]], tb: ['Turbo-Umbau', 40], br: ['Serie', 'Sportbeläge', '4-Kolben-Anlage'],
		zoll: [15, 16, 17], rad: [[8, 'Radkappe Aero'], [1, '5-Speichen'], [3, 'Doppelspeichen'], [6, 'Kreuzspeichen'], [4, 'Tiefbett']],
		s: [[4, 'Dachspoiler'], [2, 'Abrisskante']], ap: [[5, 'Doppelrohr links'], [4, 'Mittig']], tief: 2,
		werk: [['Candy-Weiß', 0xeeefee, 0], ['Tornadorot', 0xb0120f, 0], ['Kiwigrün', 0x8fae2a, 0], ['Sunflower-Gelb', 0xf0b90c, 0], ['Crystal-Blau', 0x3f86c4, 1], ['Tungsten-Silber', 0xa7abad, 1], ['Deep Black', 0x08090b, 1]] },
	challenger: {
		mo: [['Serie', 492], ['Ansaugung + Software', 510], ['+ Fächerkrümmer', 535], ['+ Nockenwelle', 575]], tb: ['Kompressor', 200], ge: ['Serie', 'Kurzer Schaltweg', 'Kurze Achse'], br: ['Serie', 'Sportbeläge', '6-Kolben-Anlage'],
		zoll: [18, 19, 20, 21], rad: [[9, 'Muscle'], [1, '5-Speichen'], [3, 'Doppelspeichen'], [5, 'Y-Speichen'], [4, 'Tiefbett']],
		s: [[2, 'Abrisskante'], [4, 'Entenbürzel'], [3, 'GT-Flügel']], ap: [[2, 'Zwei Endrohre'], [3, 'Vier Endrohre']], tief: 2,
		werk: [['Go Mango', 0xd9480f, 1], ['Plum Crazy', 0x4b1d7a, 1], ['Sublime', 0x7ab51d, 1], ['B5 Blue', 0x0f5fb8, 1], ['TorRed', 0xb3130f, 0], ['Hellraisin', 0x35203f, 1], ['F8 Green', 0x2b3a2c, 1], ['White Knuckle', 0xeceeed, 0], ['Destroyer Grey', 0x7d8286, 0], ['Pitch Black', 0x0a0a0c, 0], ['Frostbite', 0x1d4f86, 1], ['Sinamon Stick', 0x5c2a18, 1]] },
	hofvan: {
		mo: [['Serie', 150], ['Software', 178], ['Software + Auspuff', 188], ['+ Ladeluftkühler', 200]], tb: ['Größerer Lader', 35], ge: GETRIEBE_AUTO,
		zoll: [17, 18, 19], rad: [[3, 'Doppelspeichen'], [1, '5-Speichen'], [7, 'Turbine'], [8, 'Aero'], [2, 'Vielspeichen']],
		s: HECK_KOMBI, ap: [[5, 'Doppelrohr links'], [2, 'Zwei Endrohre']], tief: 2, hoch: true,
		werk: [['Weiß', 0xeeefee, 0], ['Nachtblau', 0x14273f, 1], ['Silber', 0xa7abad, 1], ['Weinrot', 0x6e1018, 1], ['Schiefer', 0x4b4f54, 1], ['Schwarz', 0x08090b, 1]] },
	hofcabrio: {
		mo: [['Serie', 231], ['Software', 265], ['Software + Auspuff', 280], ['+ Ladeluftkühler', 306]], tb: ['Größerer Lader', 40], ge: GETRIEBE_AUTO,
		zoll: [16, 17, 18, 19], rad: [[1, '5-Speichen'], [3, 'Doppelspeichen'], [5, 'Y-Speichen'], [6, 'Kreuzspeichen'], [4, 'Tiefbett']],
		s: [[2, 'Abrisskante']], ap: [[4, 'Mittig'], [2, 'Zwei Endrohre']], tief: 2,
		werk: [['Schwarz', 0x0c0d0f, 1], ['Rennrot', 0xa5121a, 0], ['Rebellengrün', 0x12382a, 1], ['Pfefferweiß', 0xe9e8e0, 0], ['Inselblau', 0x1a4f9a, 1], ['Chiligelb', 0xe0a80f, 0], ['Donnergrau', 0x4a4d52, 1]] },
	// Geländewagen (29.12.2026): SUV wie ein Alltagsauto, der hohe Geländewagen und der Pickup ohne Flügel, Lippe und Schweller (dort sitzen Bügel, Trittrohre und Ladefläche)
	brocken: {
		mo: [['Serie', 286], ['Software', 340], ['Software + Auspuff', 355], ['+ Ladeluftkühler', 380]], tb: ['Größere Lader', 50], ge: GETRIEBE_AUTO,
		zoll: [19, 20, 21, 22], rad: [[5, 'Y-Speichen'], [1, '5-Speichen'], [3, 'Doppelspeichen'], [2, 'Vielspeichen'], [7, 'Rotor'], [6, 'Kreuzspeichen']],
		s: HECK_KOMBI, ap: [[1, 'Doppelrohr'], [3, 'Vier Endrohre']], tief: 3, hoch: true,
		werk: [['Phytonblau', 0x1d3a63, 1], ['Mineralweiß', 0xe6e6e2, 1], ['Saphirschwarz', 0x0b0c10, 1], ['Arktikgrau', 0x6d7378, 1], ['Manhattangrün', 0x23382f, 1], ['Ametrin', 0x4a1c2c, 1], ['Sunstone', 0xa59c8e, 1]] },
	huywald: {
		mo: [['Serie', 422], ['Software', 500], ['Software + Auspuff', 520], ['+ Ladeluftkühler', 560]], tb: ['Größere Lader', 80], ge: GETRIEBE_AUTO, fw: ['Serie', 'Straffere Federn', 'Weiche Federn', 'Gewindefahrwerk'],
		zoll: [17, 18, 20], rad: [[10, 'Gelände'], [1, '5-Speichen'], [3, 'Doppelspeichen'], [4, 'Tiefbett'], [2, 'Vielspeichen']],
		s: [], ap: [[2, 'Zwei Endrohre'], [5, 'Doppelrohr links']], lippe: ['Aus'], schweller: ['Aus'], diffusor: ['Aus'], tief: 0, hoch: true,
		werk: [['Olivgrün', 0x3d4a35, 0], ['Wüstensand', 0xb7a27c, 0], ['Obsidianschwarz', 0x0b0c0e, 1], ['Polarweiß', 0xecedec, 0], ['Chinablau', 0x1f5f8a, 0], ['Solarbeam', 0xd8a400, 1], ['Platinmagno', 0x8b8d8f, 1], ['Feuerrot', 0xa3120f, 0]] },
	fallstein: {
		mo: [['Serie', 396], ['Software', 415], ['Software + Auspuff', 430], ['+ Nockenwelle', 465]], tb: ['Kompressor', 170], ge: GETRIEBE_AUTO, fw: ['Serie', 'Straffere Federn', 'Weiche Federn', 'Gewindefahrwerk'],
		zoll: [18, 20, 22], rad: [[10, 'Gelände'], [9, 'Muscle'], [3, 'Doppelspeichen'], [1, '5-Speichen'], [5, 'Y-Speichen']],
		s: [], ap: [[5, 'Doppelrohr links'], [2, 'Zwei Endrohre']], lippe: ['Aus'], schweller: ['Aus'], diffusor: ['Aus'], tief: 2, hoch: true,
		werk: [['Delmonico-Rot', 0x7d1418, 1], ['Flammenrot', 0xb3130f, 0], ['Diamantschwarz', 0x0a0a0d, 1], ['Hellweiß', 0xecedec, 0], ['Granit', 0x4a4d50, 1], ['Hydroblau', 0x1257a8, 1], ['Silber', 0xaeb2b5, 1], ['Waldgrün', 0x24382a, 1]] },
	// Sportwagen (erfunden): Werksfarben im Stil der jeweiligen Klasse
	fornace: {
		mo: [['Serie', 720], ['Software', 780], ['Software + Auspuff', 810], ['+ Ladeluftkühler', 850]], tb: ['Größere Lader', 120], ge: GETRIEBE_AUTO, br: ['Serie', 'Rennbeläge', 'Carbon-Keramik'],
		zoll: [19, 20, 21], rad: [[5, 'Y-Speichen'], [1, '5-Speichen'], [3, 'Doppelspeichen'], [2, 'Vielspeichen'], [4, 'Zentralverschluss']],
		s: [[2, 'Abrisskante'], [4, 'Entenbürzel'], [3, 'GT-Flügel']], ap: [[4, 'Mittig'], [2, 'Zwei Endrohre'], [3, 'Vier Endrohre']], tief: 2,
		werk: [['Rosso', 0xc4161c, 1], ['Giallo', 0xf0c400, 0], ['Nero', 0x0a0a0c, 0], ['Bianco', 0xeceeed, 0], ['Azzurro', 0x2a6fb8, 1], ['Grigio', 0x5b5f64, 1]] },
	taurino: {
		mo: [['Serie', 640], ['Software', 655], ['Software + Auspuff', 675], ['+ Nockenwellen', 700]], tb: ['Biturbo-Umbau', 180], ge: GETRIEBE_AUTO, br: ['Serie', 'Rennbeläge', 'Carbon-Keramik'],
		zoll: [19, 20, 21], rad: [[5, 'Y-Speichen'], [3, 'Doppelspeichen'], [7, 'Rotor'], [2, 'Vielspeichen'], [4, 'Zentralverschluss']],
		s: [[2, 'Abrisskante'], [4, 'Entenbürzel'], [3, 'GT-Flügel']], ap: [[4, 'Mittig'], [2, 'Zwei Endrohre'], [3, 'Vier Endrohre']], tief: 2,
		werk: [['Verde Mantis', 0xa6d117, 1], ['Arancio', 0xe8650a, 1], ['Giallo', 0xf2c500, 1], ['Viola', 0x4d1f86, 1], ['Blu', 0x0f5fb8, 1], ['Nero', 0x0a0a0c, 1], ['Bianco', 0xeceeed, 0]] },
	pfeiler: {
		mo: [['Serie', 525], ['Software', 535], ['Software + Auspuff', 550], ['+ Nockenwellen', 575]], tb: ['Biturbo-Umbau', 150], ge: GETRIEBE_AUTO, br: ['Serie', 'Rennbeläge', 'Carbon-Keramik'],
		zoll: [19, 20, 21], rad: [[3, 'Doppelspeichen'], [1, '5-Speichen'], [5, 'Y-Speichen'], [6, 'Kreuzspeichen'], [4, 'Zentralverschluss']],
		s: NUR_KANTE, ap: [[4, 'Mittig'], [2, 'Zwei Endrohre'], [3, 'Vier Endrohre']], tief: 2,
		werk: [['Silber', 0xc3c7cc, 1], ['Kreide', 0xcfcfc8, 0], ['Haifischblau', 0x1f6fb5, 0], ['Python-Grün', 0x3f8f2a, 0], ['Rubinstern', 0x9a1f5a, 0], ['Indischrot', 0xb3130f, 0], ['Schwarz', 0x0a0a0c, 0], ['Rennorange', 0xe25a0c, 0]] },
	// Driftwagen (erfunden): auf Quer ausgelegt, viel Ladedruck
	kaze: {
		mo: [['Serie', 340], ['Mehr Ladedruck', 385], ['E85-Abstimmung', 420], ['Schmiedekolben', 460]], tb: ['Drift-Lader', 80], ge: ['Serie', 'Kurzer Schaltweg', 'Klauengetriebe'],
		zoll: [17, 18], rad: [[4, 'Tiefbett'], [1, '5-Speichen'], [6, 'Kreuzspeichen'], [2, 'Vielspeichen'], [3, '6 Doppelspeichen']], s: NUR_KANTE, ap: [[2, 'Zwei Endrohre'], [5, 'Doppelrohr links'], [4, 'Mittig']],
		werk: [['Weiß', 0xf0f1f2, 0], ['Rennrot', 0xb3130f, 0], ['Wangan-Blau', 0x1a3f9a, 1], ['Zitronengelb', 0xe8cf12, 0], ['Schwarz', 0x0a0a0c, 0]] },
	ronin: {
		mo: [['Serie', 450], ['Mehr Ladedruck', 505], ['E85-Abstimmung', 550], ['Schmiedekolben', 600]], tb: ['Drift-Lader', 100], ge: ['Serie', 'Kurzer Schaltweg', 'Klauengetriebe'],
		zoll: [18, 19], rad: [[4, 'Tiefbett'], [3, '6 Doppelspeichen'], [1, '5-Speichen'], [5, 'Y-Speichen'], [2, 'Vielspeichen']], s: NUR_KANTE, ap: [[2, 'Zwei Endrohre'], [5, 'Doppelrohr links'], [3, 'Vier Endrohre']],
		werk: [['Schwarz', 0x0d0e10, 1], ['Mitternachtslila', 0x2e1a4a, 1], ['Bayside-Blau', 0x1a4fb0, 1], ['Silber', 0xb4b8bc, 1], ['Weiß', 0xeceeed, 0]] },
	oni: {
		mo: [['Serie', 245], ['Einzeldrossel', 262], ['+ Fächerkrümmer', 275], ['+ Nockenwellen', 295]], tb: ['Turbo-Umbau', 110], ge: ['Serie', 'Kurzer Schaltweg', 'Klauengetriebe'],
		zoll: [16, 17, 18], rad: [[4, 'Tiefbett'], [2, 'Vielspeichen'], [1, '5-Speichen'], [6, 'Kreuzspeichen'], [8, 'Aero']], s: NUR_KANTE, ap: [[5, 'Doppelrohr links'], [2, 'Zwei Endrohre'], [4, 'Mittig']],
		werk: [['Lila', 0x5b2a9e, 1], ['Panda-Weiß', 0xeceeed, 0], ['Rot', 0xb3130f, 0], ['Minze', 0x7fc9b0, 0], ['Schwarz', 0x0a0a0c, 0]] },
};

// Vollständiger Eintrag eines Autos (spec aus FUHRPARK usw.). Fehlt das Modell, kommen die Stufen aus der Serienleistung (+10, +22, +36 %).
const fertig = new Map();
export function katalog(spec) {
	const name = spec?.modell || '';
	if (fertig.has(name)) return fertig.get(name);
	const k = { ...STANDARD, ...KATALOG[name] }, serie = Math.round((spec?.technik?.kw || 110) * 1.3596);
	k.mo ||= [['Serie', serie], ...[1.1, 1.22, 1.36].map((f, i) => ['Stufe ' + (i + 1), Math.round(serie * f)])];
	if (k.tb[1] < 1) k.tb = [k.tb[0], Math.round(serie * k.tb[1])];
	if (name) fertig.set(name, k);
	return k;
}
// Leistung eines Tunings als Faktor zur Serie
export const leistungsfaktor = (k, mo, tb) => ((k.mo[mo] || k.mo[0])[1] + (tb ? k.tb[1] : 0)) / k.mo[0][1];
