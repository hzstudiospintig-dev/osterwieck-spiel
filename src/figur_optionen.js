// Auswahl für die Spielfigur: alle erlaubten Werte, Farben, Voreinstellung, Prüfung und Zufall.
// Eine Option ist [wert, text, info]. info.farbe = Farbwert (wird im Menü als Farbfeld gezeigt),
// info.witz = „witzige“ Auswahl (im Menü markiert, der Knopf „Verpeilt“ greift bevorzugt dazu).
// Erster Wert je Merkmal = Voreinstellung. Neue Merkmale hier eintragen: Menü und Netz ziehen automatisch mit.
// Stand 12.12.2026: deutlich mehr Auswahl (Frisuren, Bärte, Hüte, Brillen, Oberteile, Hosen, Schuhe, Zubehör, Augenfarbe, Zweitfarbe).

const W = { witz: true };
const f = (wert, text, farbe, witz) => [wert, text, witz ? { farbe, witz: true } : { farbe }];

// Gemeinsame Farbpalette für Oberteil, Hose, Kopfbedeckung, Schuhe und Zubehör
const STOFF = [
	f('schwarz', 'Schwarz', 0x1d1e22), f('anthrazit', 'Anthrazit', 0x2a2c33), f('grau', 'Grau', 0x8d939c), f('weiss', 'Weiß', 0xf1f1ec),
	f('beige', 'Beige', 0xcbb892), f('braun', 'Braun', 0x6e4f35), f('oliv', 'Oliv', 0x5c6b3c), f('gruen', 'Grün', 0x2f5d50),
	f('jeans', 'Jeansblau', 0x3d5f8f), f('navy', 'Dunkelblau', 0x1f2d4d), f('hellblau', 'Hellblau', 0x7fb0dc), f('rot', 'Rot', 0xb5292f),
	f('orange', 'Orange', 0xe07a1f), f('gelb', 'Gelb', 0xe8c62e), f('pink', 'Pink', 0xe2619f), f('lila', 'Lila', 0x6c4aa0),
	f('weinrot', 'Weinrot', 0x6e1f2c), f('tuerkis', 'Türkis', 0x2aa39a), f('mint', 'Mint', 0x9fd8b8), f('neongelb', 'Neongelb', 0xd7f227, true),
];

export const OPTIONEN = {
	geschlecht: [['mann', 'Männlich']], // vorerst nur eine Auswahl (Spieler); weitere Werte hier ergänzen, dann erscheint das Feld im Menü
	groesse: [['170', '170 cm'], ['175', '175 cm'], ['180', '180 cm'], ['185', '185 cm'], ['190', '190 cm'], ['195', '195 cm']],
	statur: [['normal', 'Normal'], ['schmal', 'Schmal'], ['sportlich', 'Sportlich'], ['kraeftig', 'Kräftig'], ['mollig', 'Mollig'], ['schlaks', 'Schlaks', W]],
	haut: [f('hell', 'Hell', 0xf0c7a5), f('blass', 'Blass', 0xf6dcc6), f('mittel', 'Mittel', 0xdcab85), f('oliv', 'Oliv', 0xc9a070), f('gebraeunt', 'Gebräunt', 0xc68e63),
		f('braun', 'Braun', 0x9b6a44), f('dunkel', 'Dunkel', 0x6b4429), f('tief', 'Sehr dunkel', 0x4a2d1c),
		f('sonnenbrand', 'Sonnenbrand', 0xe98a76, true), f('alien', 'Alien', 0x8fc46a, true), f('schlumpf', 'Blau', 0x5b8fd8, true)],
	augenFarbe: [f('braun', 'Braun', 0x6a4526), f('blau', 'Blau', 0x4f86c4), f('gruen', 'Grün', 0x5c8f4e), f('grau', 'Grau', 0x8493a0), f('dunkel', 'Dunkelbraun', 0x2e1d12),
		f('rot', 'Rot', 0xd0302a, true), f('gelb', 'Gelb', 0xe7c52c, true)],
	frisur: [['mittelkurz', 'Mittelkurz'], ['kurz', 'Kurz'], ['buzz', 'Raspelkurz'], ['seitenscheitel', 'Seitenscheitel'], ['tolle', 'Tolle'], ['stachel', 'Stachelig'],
		['undercut', 'Undercut'], ['locken', 'Locken'], ['afro', 'Afro'], ['lang', 'Lang'], ['bob', 'Bob'], ['pferdeschwanz', 'Pferdeschwanz'], ['dutt', 'Dutt'],
		['dreads', 'Dreads'], ['glatze', 'Glatze'],
		['iro', 'Iro', W], ['vokuhila', 'Vokuhila', W], ['halbglatze', 'Halbglatze', W], ['topf', 'Topfschnitt', W]],
	haar: [f('hellbraun', 'Hellbraun', 0x9a7045), f('blond', 'Blond', 0xe6c97a), f('dunkelblond', 'Dunkelblond', 0xb8935a), f('dunkelbraun', 'Dunkelbraun', 0x4f3824),
		f('schwarz', 'Schwarz', 0x1c1a19), f('rot', 'Rot', 0xa8481f), f('kupfer', 'Kupfer', 0xc46a2e), f('grau', 'Grau', 0x9c9c9a), f('weiss', 'Weiß', 0xe6e6e2),
		f('pink', 'Pink', 0xe85fa8, true), f('blau', 'Blau', 0x3f7fd6, true), f('gruen', 'Grün', 0x4fae4a, true), f('lila', 'Lila', 0x8a55c8, true)],
	bart: [['keiner', 'Keiner'], ['stoppel', 'Stoppeln'], ['schnauzer', 'Schnauzer'], ['kinnbart', 'Kinnbart'], ['koteletten', 'Koteletten'], ['vollbart', 'Vollbart'],
		['langbart', 'Langer Bart'], ['zwirbel', 'Zwirbelbart', W]],
	brille: [['keine', 'Keine'], ['brille', 'Brille'], ['rund', 'Runde Brille'], ['horn', 'Hornbrille'], ['sonnenbrille', 'Sonnenbrille'], ['pilot', 'Pilotenbrille'],
		['dreid', '3D-Brille', W], ['ski', 'Skibrille', W], ['monokel', 'Monokel', W]],
	hut: [['keiner', 'Keine'], ['cap', 'Cap'], ['caprueck', 'Cap verkehrt'], ['muetze', 'Bommelmütze'], ['beanie', 'Beanie'], ['bucket', 'Bucket Hat'],
		['schieber', 'Schiebermütze'], ['hut', 'Hut'], ['cowboy', 'Cowboyhut'], ['stirnband', 'Stirnband'],
		['partyhut', 'Partyhut', W], ['schief', 'Schiefer Hut', W], ['bauhelm', 'Bauhelm', W], ['krone', 'Krone', W], ['kochmuetze', 'Kochmütze', W]],
	hutFarbe: STOFF,
	oberteil: [['pullover', 'Pullover'], ['hoodie', 'Hoodie'], ['tshirt', 'T-Shirt'], ['polo', 'Poloshirt'], ['hemduni', 'Hemd'], ['hemd', 'Karohemd'],
		['jacke', 'Jacke'], ['lederjacke', 'Lederjacke'], ['trainingsjacke', 'Trainingsjacke'], ['weste', 'Steppweste'], ['sakko', 'Sakko'], ['trikot', 'Trikot'],
		['bademantel', 'Bademantel', W], ['warnweste', 'Warnweste', W], ['hawaii', 'Hawaiihemd', W], ['unterhemd', 'Unterhemd', W]],
	oberteilFarbe: STOFF,
	oberteilFarbe2: [STOFF[3], ...STOFF.filter((o, i) => i !== 3)], // Zweitfarbe (Streifen, Kragen, Krawatte, Ärmel unter der Weste); Voreinstellung Weiß
	hose: [['jeans', 'Lockere Jeans'], ['chino', 'Chino'], ['jogging', 'Jogginghose'], ['cargo', 'Cargohose'], ['baggy', 'Baggy'], ['shorts', 'Shorts'],
		['bermuda', 'Bermuda'], ['cargoshorts', 'Cargoshorts'],
		['boxer', 'Boxershorts', W], ['schlag', 'Schlaghose', W], ['radler', 'Radlerhose', W]],
	hosenFarbe: STOFF,
	schuhe: [['sneaker', 'Sneaker'], ['hightop', 'High-Tops'], ['laufschuh', 'Laufschuhe'], ['boots', 'Boots'], ['halbschuh', 'Lederschuhe'], ['fussball', 'Fußballschuhe'],
		['sandalen', 'Socken in Sandalen', W], ['latschen', 'Badelatschen', W], ['gummi', 'Gummistiefel', W], ['barfuss', 'Barfuß', W]],
	schuhFarbe: [STOFF[3], ...STOFF.filter((o, i) => i !== 3)], // Voreinstellung Weiß
	ruecken: [['keiner', 'Nichts'], ['rucksack', 'Rucksack'], ['turnbeutel', 'Turnbeutel'], ['umhang', 'Umhang', W]],
	hals: [['keine', 'Nichts'], ['kette', 'Goldkette'], ['silber', 'Silberkette'], ['schal', 'Schal'], ['protz', 'Protzkette', W]],
	kopfhoerer: [['keine', 'Keine'], ['auf', 'Auf den Ohren'], ['hals', 'Um den Hals'], ['stoepsel', 'Ohrstöpsel']],
	handgelenk: [['nichts', 'Nichts'], ['uhr', 'Armbanduhr'], ['armband', 'Armbänder'], ['handschuhe', 'Handschuhe']],
	zubehoerFarbe: [STOFF[11], ...STOFF.filter((o, i) => i !== 11)], // Rucksack, Schal, Armbänder, Handschuhe; Voreinstellung Rot
	kostuem: [['keins', 'Keins'], ['banane', 'Banane', W], ['dino', 'Dino', W]],
};

export const STANDARD_LOOK = {
	geschlecht: 'mann', groesse: '180', statur: 'normal', haut: 'hell', augenFarbe: 'braun', frisur: 'mittelkurz', haar: 'hellbraun', bart: 'keiner', brille: 'keine',
	hut: 'keiner', hutFarbe: 'schwarz', oberteil: 'pullover', oberteilFarbe: 'gruen', oberteilFarbe2: 'weiss', hose: 'jeans', hosenFarbe: 'jeans',
	schuhe: 'sneaker', schuhFarbe: 'weiss', ruecken: 'keiner', hals: 'keine', kopfhoerer: 'keine', handgelenk: 'nichts', zubehoerFarbe: 'rot', kostuem: 'keins',
};

// Farben, die ein altes Profil (ohne Farbwahl) hatte: So sieht eine früher gespeicherte Figur genauso aus wie vorher.
const ALTE_FARBE = { oberteilFarbe: ['oberteil', { pullover: 'gruen', hoodie: 'grau' }], hosenFarbe: ['hose', { jeans: 'jeans', jogging: 'anthrazit' }] };
// Schuhe hießen früher nach ihrer Farbe (weiss/schwarz/rot = Sneaker) bzw. „stiefel“; heute Art + eigene Farbe.
const ALTE_SCHUHE = { weiss: ['sneaker', 'weiss'], schwarz: ['sneaker', 'schwarz'], rot: ['sneaker', 'rot'], stiefel: ['boots', 'braun'] };

// Sorgt dafür, dass nur erlaubte Werte ankommen (auch bei Daten von Mitspielern). Fehlende Felder → Voreinstellung.
export function pruefeLook(look) {
	const sauber = {};
	const alt = look && typeof look.schuhe === 'string' ? ALTE_SCHUHE[look.schuhe] : null;
	if (alt) look = { ...look, schuhe: alt[0], schuhFarbe: look.schuhFarbe ?? alt[1] };
	for (const key of Object.keys(OPTIONEN)) {
		const roh = look?.[key], erlaubt = OPTIONEN[key];
		if (roh != null && erlaubt.some(o => o[0] === String(roh))) sauber[key] = String(roh);
		else if (ALTE_FARBE[key]) sauber[key] = ALTE_FARBE[key][1][sauber[ALTE_FARBE[key][0]]] || STANDARD_LOOK[key];
		else sauber[key] = STANDARD_LOOK[key];
	}
	return sauber;
}

// Farbwert einer Farb-Option, z. B. farbwert('haut', 'hell')
export function farbwert(key, wert) {
	const o = OPTIONEN[key].find(o => o[0] === wert) || OPTIONEN[key][0];
	return o[2].farbe;
}

// Welche Auswahl ein zweites Farbfeld braucht (das Menü zeigt die Farbe nur dann)
const MIT_ZWEITFARBE = ['trikot', 'weste', 'trainingsjacke', 'polo', 'sakko'];
const SCHUH_MIT_FARBE = ['sneaker', 'hightop', 'laufschuh', 'boots', 'halbschuh'];
const zubehoerBunt = l => l.ruecken !== 'keiner' || l.hals === 'schal' || l.handgelenk === 'armband' || l.handgelenk === 'handschuhe';
const ohneHutFarbe = ['keiner', 'krone', 'kochmuetze'];

// Aufbau des Menüs: Reiter → Felder. { key, titel, farbe: true = Farbfelder, nur: zeigt das Feld nur bei passender Auswahl }
// blick: worauf die Vorschau zoomt (ganz / kopf / oben / unten).
export const MENUE = [
	{ titel: 'Körper', blick: 'ganz', felder: [
		{ key: 'geschlecht', titel: 'Geschlecht' }, { key: 'groesse', titel: 'Körpergröße' }, { key: 'statur', titel: 'Statur' }, { key: 'haut', titel: 'Hautton', farbe: true }] },
	{ titel: 'Gesicht', blick: 'kopf', felder: [
		{ key: 'augenFarbe', titel: 'Augenfarbe', farbe: true }, { key: 'bart', titel: 'Bart' }, { key: 'brille', titel: 'Brille' }] },
	{ titel: 'Haare & Hut', blick: 'kopf', felder: [
		{ key: 'frisur', titel: 'Frisur' }, { key: 'haar', titel: 'Haarfarbe', farbe: true },
		{ key: 'hut', titel: 'Kopfbedeckung' }, { key: 'hutFarbe', titel: 'Farbe Kopfbedeckung', farbe: true, nur: l => !ohneHutFarbe.includes(l.hut) }] },
	{ titel: 'Oberteil', blick: 'oben', felder: [
		{ key: 'oberteil', titel: 'Oberteil' }, { key: 'oberteilFarbe', titel: 'Farbe Oberteil', farbe: true },
		{ key: 'oberteilFarbe2', titel: 'Zweitfarbe (Streifen, Kragen, Krawatte, Ärmel)', farbe: true, nur: l => MIT_ZWEITFARBE.includes(l.oberteil) }] },
	{ titel: 'Hose & Schuhe', blick: 'unten', felder: [
		{ key: 'hose', titel: 'Hose' }, { key: 'hosenFarbe', titel: 'Farbe Hose', farbe: true },
		{ key: 'schuhe', titel: 'Schuhe' }, { key: 'schuhFarbe', titel: 'Farbe Schuhe', farbe: true, nur: l => SCHUH_MIT_FARBE.includes(l.schuhe) }] },
	{ titel: 'Zubehör', blick: 'oben', felder: [
		{ key: 'ruecken', titel: 'Auf dem Rücken' }, { key: 'hals', titel: 'Um den Hals' }, { key: 'kopfhoerer', titel: 'Kopfhörer' }, { key: 'handgelenk', titel: 'Hände' },
		{ key: 'zubehoerFarbe', titel: 'Farbe Zubehör (Rucksack, Schal, Armbänder, Handschuhe)', farbe: true, nur: zubehoerBunt }] },
	{ titel: 'Kostüm', blick: 'ganz', felder: [
		{ key: 'kostuem', titel: 'Ganzkörper-Kostüm (ersetzt Oberteil, Frisur und Kopfbedeckung)' }] },
];

// Zufällige Figur. verpeilt = true greift bevorzugt zu den witzigen Sachen.
export function zufallsLook(verpeilt = false) {
	const wahl = liste => liste[Math.floor(Math.random() * liste.length)];
	const look = {};
	for (const key of Object.keys(OPTIONEN)) {
		const alle = OPTIONEN[key], normal = alle.filter(o => !o[2]?.witz), witz = alle.filter(o => o[2]?.witz);
		look[key] = (verpeilt && witz.length && Math.random() < 0.6 ? wahl(witz) : wahl(normal))[0];
	}
	// Nicht jeder trägt Hut, Brille, Bart und Zubehör; ein Kostüm nur ab und zu (es verdeckt sonst alles andere).
	if (Math.random() < (verpeilt ? 0.25 : 0.5)) look.hut = 'keiner';
	if (Math.random() < (verpeilt ? 0.3 : 0.6)) look.brille = 'keine';
	if (Math.random() < 0.5) look.bart = 'keiner';
	if (Math.random() < 0.65) look.ruecken = 'keiner';
	if (Math.random() < 0.65) look.hals = 'keine';
	if (Math.random() < 0.75) look.kopfhoerer = 'keine';
	if (Math.random() < 0.6) look.handgelenk = 'nichts';
	look.kostuem = verpeilt && Math.random() < 0.3 ? wahl(OPTIONEN.kostuem.slice(1))[0] : 'keins';
	return pruefeLook(look);
}
