// Auswahl für die Spielfigur: alle erlaubten Werte, Farben, Voreinstellung, Prüfung und Zufall.
// Eine Option ist [wert, text, info]. info.farbe = Farbwert (wird im Menü als Farbfeld gezeigt),
// info.witz = „witzige“ Auswahl (im Menü markiert, der Knopf „Verpeilt“ greift bevorzugt dazu).
// Erster Wert je Merkmal = Voreinstellung. Neue Merkmale hier eintragen: Menü und Netz ziehen automatisch mit.

const W = { witz: true };
const f = (wert, text, farbe, witz) => [wert, text, witz ? { farbe, witz: true } : { farbe }];

// Gemeinsame Farbpalette für Oberteil, Hose und Kopfbedeckung
const STOFF = [
	f('schwarz', 'Schwarz', 0x1d1e22), f('anthrazit', 'Anthrazit', 0x2a2c33), f('grau', 'Grau', 0x8d939c), f('weiss', 'Weiß', 0xf1f1ec),
	f('beige', 'Beige', 0xcbb892), f('braun', 'Braun', 0x6e4f35), f('oliv', 'Oliv', 0x5c6b3c), f('gruen', 'Grün', 0x2f5d50),
	f('jeans', 'Jeansblau', 0x3d5f8f), f('navy', 'Dunkelblau', 0x1f2d4d), f('hellblau', 'Hellblau', 0x7fb0dc), f('rot', 'Rot', 0xb5292f),
	f('orange', 'Orange', 0xe07a1f), f('gelb', 'Gelb', 0xe8c62e), f('pink', 'Pink', 0xe2619f), f('lila', 'Lila', 0x6c4aa0),
];

export const OPTIONEN = {
	geschlecht: [['mann', 'Männlich']], // vorerst nur eine Auswahl (Spieler); weitere Werte hier ergänzen, dann erscheint das Feld im Menü
	groesse: [['175', '175 cm'], ['180', '180 cm'], ['185', '185 cm'], ['190', '190 cm']],
	statur: [['normal', 'Normal'], ['schmal', 'Schmal'], ['kraeftig', 'Kräftig'], ['mollig', 'Mollig']],
	haut: [f('hell', 'Hell', 0xf0c7a5), f('mittel', 'Mittel', 0xdcab85), f('gebraeunt', 'Gebräunt', 0xc68e63), f('braun', 'Braun', 0x9b6a44), f('dunkel', 'Dunkel', 0x6b4429),
		f('sonnenbrand', 'Sonnenbrand', 0xe98a76, true), f('alien', 'Alien', 0x8fc46a, true)],
	frisur: [['mittelkurz', 'Mittelkurz'], ['kurz', 'Kurz'], ['glatze', 'Glatze'], ['lang', 'Lang'], ['locken', 'Locken'], ['undercut', 'Undercut'], ['dutt', 'Dutt'],
		['iro', 'Iro', W], ['vokuhila', 'Vokuhila', W]],
	haar: [f('hellbraun', 'Hellbraun', 0x9a7045), f('blond', 'Blond', 0xe6c97a), f('dunkelblond', 'Dunkelblond', 0xb8935a), f('dunkelbraun', 'Dunkelbraun', 0x4f3824),
		f('schwarz', 'Schwarz', 0x1c1a19), f('rot', 'Rot', 0xa8481f), f('grau', 'Grau', 0x9c9c9a), f('weiss', 'Weiß', 0xe6e6e2),
		f('pink', 'Pink', 0xe85fa8, true), f('blau', 'Blau', 0x3f7fd6, true), f('gruen', 'Grün', 0x4fae4a, true)],
	bart: [['keiner', 'Keiner'], ['stoppel', 'Stoppeln'], ['vollbart', 'Vollbart'], ['schnauzer', 'Schnauzer']],
	brille: [['keine', 'Keine'], ['brille', 'Brille'], ['sonnenbrille', 'Sonnenbrille'], ['dreid', '3D-Brille', W]],
	hut: [['keiner', 'Keine'], ['cap', 'Cap'], ['caprueck', 'Cap verkehrt'], ['muetze', 'Mütze'], ['bucket', 'Bucket Hat'],
		['partyhut', 'Partyhut', W], ['schief', 'Schiefer Hut', W]],
	hutFarbe: STOFF,
	oberteil: [['pullover', 'Pullover'], ['hoodie', 'Hoodie'], ['tshirt', 'T-Shirt'], ['jacke', 'Jacke'], ['trikot', 'Trikot'], ['hemd', 'Karohemd'],
		['bademantel', 'Bademantel', W], ['warnweste', 'Warnweste', W], ['hawaii', 'Hawaiihemd', W], ['unterhemd', 'Unterhemd', W]],
	oberteilFarbe: STOFF,
	hose: [['jeans', 'Lockere Jeans'], ['jogging', 'Jogginghose'], ['shorts', 'Shorts'], ['cargo', 'Cargohose'], ['boxer', 'Boxershorts', W]],
	hosenFarbe: STOFF,
	schuhe: [['weiss', 'Weiße Sneaker'], ['schwarz', 'Schwarze Sneaker'], ['rot', 'Rote Sneaker'], ['fussball', 'Fußballschuhe'], ['stiefel', 'Stiefel'],
		['sandalen', 'Socken in Sandalen', W], ['latschen', 'Badelatschen', W], ['gummi', 'Gummistiefel', W]],
	kostuem: [['keins', 'Keins'], ['banane', 'Banane', W], ['dino', 'Dino', W]],
};

export const STANDARD_LOOK = {
	geschlecht: 'mann', groesse: '180', statur: 'normal', haut: 'hell', frisur: 'mittelkurz', haar: 'hellbraun', bart: 'keiner', brille: 'keine',
	hut: 'keiner', hutFarbe: 'schwarz', oberteil: 'pullover', oberteilFarbe: 'gruen', hose: 'jeans', hosenFarbe: 'jeans', schuhe: 'weiss', kostuem: 'keins',
};

// Farben, die ein altes Profil (ohne Farbwahl) hatte: So sieht eine früher gespeicherte Figur genauso aus wie vorher.
const ALTE_FARBE = { oberteilFarbe: ['oberteil', { pullover: 'gruen', hoodie: 'grau' }], hosenFarbe: ['hose', { jeans: 'jeans', jogging: 'anthrazit' }] };

// Sorgt dafür, dass nur erlaubte Werte ankommen (auch bei Daten von Mitspielern). Fehlende Felder → Voreinstellung.
export function pruefeLook(look) {
	const sauber = {};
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

// Aufbau des Menüs: Reiter → Felder. { key, titel, farbe: true = Farbfelder, nur: zeigt das Feld nur bei passender Auswahl }
export const MENUE = [
	{ titel: 'Körper', felder: [
		{ key: 'geschlecht', titel: 'Geschlecht' }, { key: 'groesse', titel: 'Körpergröße' }, { key: 'statur', titel: 'Statur' }, { key: 'haut', titel: 'Hautton', farbe: true }] },
	{ titel: 'Kopf', felder: [
		{ key: 'frisur', titel: 'Frisur' }, { key: 'haar', titel: 'Haarfarbe', farbe: true }, { key: 'bart', titel: 'Bart' }, { key: 'brille', titel: 'Brille' },
		{ key: 'hut', titel: 'Kopfbedeckung' }, { key: 'hutFarbe', titel: 'Farbe Kopfbedeckung', farbe: true, nur: l => l.hut !== 'keiner' }] },
	{ titel: 'Oberteil', felder: [
		{ key: 'oberteil', titel: 'Oberteil' }, { key: 'oberteilFarbe', titel: 'Farbe Oberteil', farbe: true }] },
	{ titel: 'Hose & Schuhe', felder: [
		{ key: 'hose', titel: 'Hose' }, { key: 'hosenFarbe', titel: 'Farbe Hose', farbe: true }, { key: 'schuhe', titel: 'Schuhe' }] },
	{ titel: 'Kostüm', felder: [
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
	// Nicht jeder trägt Hut, Brille und Bart; ein Kostüm nur ab und zu (es verdeckt sonst alles andere).
	if (Math.random() < (verpeilt ? 0.25 : 0.5)) look.hut = 'keiner';
	if (Math.random() < (verpeilt ? 0.3 : 0.6)) look.brille = 'keine';
	if (Math.random() < 0.5) look.bart = 'keiner';
	look.kostuem = verpeilt && Math.random() < 0.3 ? wahl(OPTIONEN.kostuem.slice(1))[0] : 'keins';
	return pruefeLook(look);
}
