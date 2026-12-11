// Talwiese: Sperrkreise, in denen die Welt (welt_amt.js) ihre eigenen Bäume und Büsche weglässt, weil dort die
// Talwiese-Bauten stehen (Sitzecke, Hängematten-Wäldchen, Schleuse). Füllt talwiese.js aus daten/talwiese.json, bevor die Kacheln dort gebaut werden.
export const SPERRE = []; // [x, z, r]
let box = null;
export function setzeSperre(liste) {
	SPERRE.length = 0; SPERRE.push(...liste);
	box = SPERRE.length ? [Math.min(...SPERRE.map(s => s[0] - s[2])), Math.min(...SPERRE.map(s => s[1] - s[2])), Math.max(...SPERRE.map(s => s[0] + s[2])), Math.max(...SPERRE.map(s => s[1] + s[2]))] : null;
}
export function sperrt(x, z) {
	if (!box || x < box[0] || x > box[2] || z < box[1] || z > box[3]) return false;
	for (const s of SPERRE) if ((x - s[0]) ** 2 + (z - s[1]) ** 2 < s[2] * s[2]) return true;
	return false;
}
