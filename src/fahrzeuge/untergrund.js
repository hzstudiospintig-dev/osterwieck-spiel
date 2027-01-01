// Untergründe und senkrechte Fahrzeugbewegung (Fahrphysik-Block, 05.12.2026).
// 1. BELAG: Wie fährt es sich auf Asphalt, Kopfstein, Platten, Schotter, Feldweg, Wiese, Acker? Alle Werte relativ zu
//    Asphalt (= 1). Die Welt (welt_amt.js, boden()) liefert je Stelle den Belag-Code `b`; hier steht, was das fürs Fahren heißt.
// 2. Federung, Hüpfen, Springen und Landen: fahrwerk.js.
// Alles ist billig: Tabellen-Lookup und ein paar Rechenschritte je Bild, kein Raycast.

export const G = 9.81;
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));

// Belag-Codes (stehen im Untergrund-Raster der Kacheln, welt_amt.js)
export const B = { KEIN: 0, ASPHALT: 1, KOPF: 2, PFLASTER: 3, SCHOTTER: 4, FELDWEG: 5, PLATTENWEG: 6, WIESE: 7, ACKER: 8, GRASWEG: 9 };

// grip   = Seitenhalt der Reifen (Kurvengrip) · brems = Bremsverzögerung · roll = Rollwiderstand (Faktor auf 0,012 g)
// zug    = Traktion beim Anfahren (Antrieb, bevor die Räder durchdrehen) · hint = Seitenhalt hinten im Verhältnis zu vorn
//          (kleiner = das Heck kommt eher: Driftneigung) · rau = Rütteln in Metern · wl = Wellenlänge des Rüttelns in Metern
export const BELAG = [
	{ name: 'Gelände',     grip: 0.42, brems: 0.42, roll: 6.5, zug: 0.45, hint: 0.82, rau: 0.026, wl: 0.9 },   // 0 = kein Eintrag: wie Wiese
	{ name: 'Asphalt',     grip: 1.00, brems: 1.00, roll: 1.0, zug: 1.00, hint: 1.00, rau: 0.0015, wl: 3.0 },
	{ name: 'Kopfstein',   grip: 0.88, brems: 0.88, roll: 2.2, zug: 0.92, hint: 0.96, rau: 0.022, wl: 0.28 },
	{ name: 'Platten',     grip: 0.95, brems: 0.95, roll: 1.3, zug: 0.96, hint: 0.99, rau: 0.003, wl: 1.0 },
	{ name: 'Schotter',    grip: 0.62, brems: 0.62, roll: 2.8, zug: 0.65, hint: 0.90, rau: 0.016, wl: 0.6 },
	{ name: 'Feldweg',     grip: 0.55, brems: 0.55, roll: 3.5, zug: 0.60, hint: 0.88, rau: 0.036, wl: 1.1 },
	{ name: 'Plattenweg',  grip: 0.80, brems: 0.80, roll: 1.8, zug: 0.82, hint: 0.95, rau: 0.008, wl: 3.0 },
	{ name: 'Wiese',       grip: 0.42, brems: 0.42, roll: 6.5, zug: 0.45, hint: 0.82, rau: 0.026, wl: 0.9 },
	{ name: 'Acker',       grip: 0.36, brems: 0.36, roll: 10,  zug: 0.38, hint: 0.80, rau: 0.07, wl: 1.6 },
	{ name: 'Grasweg',     grip: 0.46, brems: 0.47, roll: 5.0, zug: 0.50, hint: 0.85, rau: 0.04, wl: 1.2 },
];
BELAG.forEach(b => { b.fr = 2 * Math.PI / b.wl; });

// Was die vier Räder gerade unter sich haben → Werte fürs Fahrzeug (Achsen getrennt, links/rechts gemittelt).
// vl, vr = vorn links/rechts, hl, hr = hinten links/rechts (Belag-Codes). Motorrad: vorn = vl = vr, hinten = hl = hr.
export function setzeUntergrund(f, vl, vr, hl, hr) {
	const a = BELAG[vl] || BELAG[1], b = BELAG[vr] || BELAG[1], c = BELAG[hl] || BELAG[1], d = BELAG[hr] || BELAG[1];
	f.belag = vl;                                                       // fürs Anzeigen und die Geräusche
	f.gripV = (a.grip + b.grip) / 2;
	f.gripH = (c.grip * c.hint + d.grip * d.hint) / 2;
	f.bremsF = (a.brems + b.brems + c.brems + d.brems) / 4;
	f.rollF = (a.roll + b.roll + c.roll + d.roll) / 4;
	f.zugF = (a.zug + b.zug + c.zug + d.zug) / 4;
}
export function startUntergrund(f) { f.belag = 1; f.gripV = f.gripH = f.bremsF = f.rollF = f.zugF = 1; f.gripV = f.gripH = f.bremsF = f.zugF = 1; f.rollF = 1; }

// Rütteln: Höhenversatz eines Rads in Metern (Kopfstein, Feldweg, Acker …), nur bei Fahrt (ab 4 m/s voll). Zwei Sinuswellen
// reichen: es soll unregelmäßig wirken, nicht echt sein.
export function rauheit(b, x, z, tempo) {
	const R = BELAG[b]; if (!R || !R.rau || tempo < 0.4) return 0;
	const a = R.rau * Math.min(1, tempo / 4), f = R.fr;
	return a * (0.6 * Math.sin(x * f + z * f * 0.73) + 0.4 * Math.sin(x * f * 2.1 - z * f * 1.7 + 1.3));
}
// Senkrechte Bewegung (Federung, Abheben, Flug, Landung): seit 24.12.2026 in fahrwerk.js
