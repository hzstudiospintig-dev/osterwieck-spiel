// Maulwurfsalarm: Kostüme der Bergwichtel (reine Daten, ohne three.js – auch die Spielleitung in regeln.js prüft damit).
// Ein Kostüm ist { f: Farbe, h: Hut, z: Zubehör } als Nummern in diese Listen. Jede Farbe gibt es in einer Runde nur einmal,
// denn im Spiel stehen keine Namen: Man erkennt sich nur an Farbe, Hut und Zubehör.
export const FARBEN = [
	{ name: 'Rot', hex: 0xd8352a }, { name: 'Blau', hex: 0x2f62d9 }, { name: 'Grün', hex: 0x2f9a45 }, { name: 'Gelb', hex: 0xf0c81e },
	{ name: 'Orange', hex: 0xf07d1a }, { name: 'Lila', hex: 0x8a3fd0 }, { name: 'Pink', hex: 0xf062b0 }, { name: 'Türkis', hex: 0x1fb8b0 },
	{ name: 'Weiß', hex: 0xe9edf2 }, { name: 'Schwarz', hex: 0x2c2f36 }, { name: 'Braun', hex: 0x7a4a26 }, { name: 'Limette', hex: 0x9fdc2e },
];
export const HUETE = ['Zipfelmütze', 'Grubenhelm', 'Zylinder', 'Kochmütze', 'Krone', 'Cowboyhut', 'Propellermütze', 'Blumentopf', 'Wikingerhelm', 'Partyhut', 'ohne Hut'];
export const ZUBEHOER = ['nichts', 'Schal', 'Rucksack', 'Fliege', 'Brille', 'Umhang', 'Werkzeuggürtel', 'Laterne'];

const ganz = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
// Prüft ein Kostüm aus dem Netz; Unbrauchbares fällt auf 0 zurück
export function pruefeKostuem(k) {
	return { f: ganz(k?.f, FARBEN.length) ? k.f : 0, h: ganz(k?.h, HUETE.length) ? k.h : 0, z: ganz(k?.z, ZUBEHOER.length) ? k.z : 0 };
}
export const kostuemText = k => FARBEN[k.f].name + (k.h !== 10 ? ' · ' + HUETE[k.h] : '') + (k.z ? ' · ' + ZUBEHOER[k.z] : '');
