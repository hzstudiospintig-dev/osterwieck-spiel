// Sperrkreise, in denen die Welt (welt_amt.js, welt_bewuchs.js, welt_unterholz.js) ihre eigenen Bäume, Büsche und Pflanzen weglässt, weil dort
// Sonderbauten stehen (Talwiese: Sitzecke, Hängematten-Wäldchen, Schleuse; Fallstein: Dreieckshütte). Die Talwiese füllt SPERRE aus
// daten/talwiese.json, bevor die Kacheln dort gebaut werden. Weitere Orte tragen sich mit fuegeSperreHinzu() ein (am besten früh, vor dem Bau der Kacheln;
// der Bewuchs rund um die Kamera (welt_bewuchs.js) fragt dagegen live und beachtet neue Kreise sofort).
export const SPERRE = []; // [x, z, r] – Talwiese (setzeSperre ersetzt nur diese Liste)
export const SPERRE_EXTRA = []; // [x, z, r] – von anderen Orten per fuegeSperreHinzu()
let box = null;
function berechneBox() {
	const alle = SPERRE.concat(SPERRE_EXTRA);
	box = alle.length ? [Math.min(...alle.map(s => s[0] - s[2])), Math.min(...alle.map(s => s[1] - s[2])), Math.max(...alle.map(s => s[0] + s[2])), Math.max(...alle.map(s => s[1] + s[2]))] : null;
}
export function setzeSperre(liste) {
	SPERRE.length = 0; SPERRE.push(...liste);
	berechneBox();
}
// Einen weiteren Sperrkreis eintragen (Mitte x, z in Spielmetern, Radius r in Metern). Gleiche Kreise werden nicht doppelt eingetragen.
export function fuegeSperreHinzu(x, z, r) {
	if (!SPERRE_EXTRA.some(s => s[0] === x && s[1] === z && s[2] >= r)) SPERRE_EXTRA.push([x, z, r]);
	berechneBox();
}
export function sperrt(x, z) {
	if (!box || x < box[0] || x > box[2] || z < box[1] || z > box[3]) return false;
	for (const s of SPERRE) if ((x - s[0]) ** 2 + (z - s[1]) ** 2 < s[2] * s[2]) return true;
	for (const s of SPERRE_EXTRA) if ((x - s[0]) ** 2 + (z - s[1]) ** 2 < s[2] * s[2]) return true;
	return false;
}
