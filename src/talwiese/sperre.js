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
// Gedrehte Rechtecke (17.12.2026, Auftrag 19: Sportplätze ohne Büsche, Bäume, Blumen): Mitte x, z, Länge l längs Drehung dr (Grad, 0 = Ost-West
// wie in welt_details.js), Breite b. Jedes Rechteck prüft zuerst seinen eigenen Umriss-Kasten (schnell, auch bei vielen Plätzen auf der Karte).
export const SPERRE_RECHTECK = []; // [x, z, l/2, b/2, cos, sin, x0, z0, x1, z1]
export function fuegeRechteckHinzu(x, z, l, b, dr) {
	const a = dr * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), hl = l / 2, hb = b / 2, ax = Math.abs(c) * hl + Math.abs(s) * hb, az = Math.abs(s) * hl + Math.abs(c) * hb;
	SPERRE_RECHTECK.push([x, z, hl, hb, c, s, x - ax, z - az, x + ax, z + az]);
}
export function imRechteck(x, z) {
	for (const r of SPERRE_RECHTECK) {
		if (x < r[6] || x > r[8] || z < r[7] || z > r[9]) continue;
		const dx = x - r[0], dz = z - r[1], u = dx * r[4] - dz * r[5], v = dx * r[5] + dz * r[4]; // u längs (cos, −sin), v quer (sin, cos)
		if (Math.abs(u) <= r[2] && Math.abs(v) <= r[3]) return true;
	}
	return false;
}
// Prüffunktionen (x, z) → true, wo nichts wachsen soll, ohne Kreis oder Rechteck (31.12.2026: die Autobahn trägt sich ein, welt_autobahn.js: Fahrbahn plus 3 m, sonst standen Büsche und Gras auf der Fahrbahn)
export const SPERR_PRUEFER = [];
// Wie sperrt(), für viele Punkte in einem Ausschnitt: die Kreise werden einmal vorsortiert (Feldraster einer Kachel, welt_felder.js)
export function sperrtIn(x0, z0, x1, z1) {
	const K = SPERRE.concat(SPERRE_EXTRA).filter(s => s[0] + s[2] > x0 && s[0] - s[2] < x1 && s[1] + s[2] > z0 && s[1] - s[2] < z1);
	return (x, z) => {
		for (const s of K) if ((x - s[0]) ** 2 + (z - s[1]) ** 2 < s[2] * s[2]) return true;
		for (const f of SPERR_PRUEFER) if (f(x, z)) return true;
		return SPERRE_RECHTECK.length > 0 && imRechteck(x, z);
	};
}
export function sperrt(x, z) {
	for (const f of SPERR_PRUEFER) if (f(x, z)) return true;
	if (SPERRE_RECHTECK.length && imRechteck(x, z)) return true;
	if (!box || x < box[0] || x > box[2] || z < box[1] || z > box[3]) return false;
	for (const s of SPERRE) if ((x - s[0]) ** 2 + (z - s[1]) ** 2 < s[2] * s[2]) return true;
	for (const s of SPERRE_EXTRA) if ((x - s[0]) ** 2 + (z - s[1]) ** 2 < s[2] * s[2]) return true;
	return false;
}
