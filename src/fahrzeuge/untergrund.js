// Untergründe und senkrechte Fahrzeugbewegung (Fahrphysik-Block, 05.12.2026).
// 1. BELAG: Wie fährt es sich auf Asphalt, Kopfstein, Platten, Schotter, Feldweg, Wiese, Acker? Alle Werte relativ zu
//    Asphalt (= 1). Die Welt (welt_amt.js, boden()) liefert je Stelle den Belag-Code `b`; hier steht, was das fürs Fahren heißt.
// 2. senkrecht(): Fahrzeug folgt dem Boden, hebt bei Kuppen und Rampen ab, fliegt ballistisch, setzt auf (Federung).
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

// ---------- Senkrechte Bewegung ----------
// Zustand im Fahrzeug f: pos.y, luft (fliegt), vy (Steigen/Fallen in der Luft), yB/vyB (freie Flugbahn, die am Boden mitläuft),
// vyG (geglättetes Tempo, mit dem der Boden das Fahrzeug hebt), gyAlt (Bodenhöhe im letzten Bild), fedY/fedV (Federung).
// So funktioniert das Abheben: Am Boden läuft eine „freie Flugbahn“ (ballistisch aus dem letzten Bodentempo) mit. Stützt der Boden sie,
// wird sie auf den Boden gesetzt. Fällt der Boden schneller weg, als die Schwerkraft das Fahrzeug nach unten zieht (Kuppe, Rampenende,
// Kante), bleibt die Bahn über dem Boden – ab LOSE Abstand fliegt das Fahrzeug.
const LOSE = 0.06;             // m: so weit muss der Boden unter der freien Bahn liegen, damit das Fahrzeug abhebt
const FEDER_K = 140, FEDER_C = 13;   // Federung: Eigenfrequenz ca. 1,9 Hz, gut gedämpft
export function startSenkrecht(f) {
	f.luft = false; f.vy = 0; f.yB = 0; f.vyB = 0; f.vyG = 0; f.gyAlt = null; f.gyS = 0; f.fedY = 0; f.fedV = 0; f.luftZeit = 0;
	f.rauY = f.rauNick = f.rauWank = 0;
}
// gy = Bodenhöhe unter dem Fahrzeug (Mittel der Räder) an der neuen Stelle. Rückgabe: null oder
// { art: 'start' | 'landung', auf: Aufprallgeschwindigkeit (m/s), zeit: Flugdauer (s), vy }
export function senkrecht(f, dt, gy, weg = 0) {
	if (f.gyAlt === null || f.gyAlt === undefined || (!f.luft && Math.abs(gy - f.pos.y) > 6)) { // frisch gestellt oder versetzt
		f.gyAlt = f.gyS = gy; f.pos.y = f.yB = gy; f.vyB = f.vyG = 0; f.luft = false; f.vy = 0; return null;
	}
	const g0 = f.gyAlt; f.gyAlt = gy;
	if (!f.luft && Math.abs(gy - g0) > 0.9) { f.pos.y = f.yB = f.gyS = gy; f.vyB = f.vyG = 0; return null; } // Sprung im Boden um fast einen Meter in einem Bild: Datenwechsel (Kachel noch grob), kein Gelände – nicht abheben
	const n = Math.min(10, Math.max(1, Math.ceil(dt / 0.017))), h = dt / n;
	let gv = f.gyS ?? g0, ereignis = null;
	for (let k = 1; k <= n; k++) {
		// gk = echter Boden (dort steht das Fahrzeug), gS = über ca. 1,5 m Fahrstrecke geglätteter Boden: nur der entscheidet, ob es abhebt –
		// so lösen die kleinen Knicke im 2,5-m-Gelände keine Hüpfer aus, echte Kuppen und Rampen schon
		const gk = g0 + (gy - g0) * k / n;
		f.gyS += (gk - f.gyS) * Math.min(1, (weg / n) / 1.5 + 0.002);
		const gS = f.gyS, vg = klemme((gS - gv) / h, -15, 15); gv = gS;
		if (f.luft) {
			f.vy -= G * h; f.pos.y += f.vy * h; f.luftZeit += h;
			if (f.pos.y <= gk) { // aufgesetzt
				const auf = Math.max(0, vg - f.vy);
				ereignis = { art: 'landung', auf, zeit: f.luftZeit, vy: f.vy };
				f.pos.y = f.yB = f.gyS = gk; f.vyB = f.vyG = vg; f.vy = 0; f.luft = false; f.luftZeit = 0;
				f.fedV -= Math.min(auf, 14) * 0.5;                          // Federung drückt ein
			}
		} else {
			f.vyG += (vg - f.vyG) * Math.min(1, h * 12);
			f.vyB -= G * h; f.yB += f.vyB * h;
			if (f.yB <= gS) { // Boden stützt: das Fahrzeug folgt ihm
				const sprung = (gk - f.pos.y) - f.vyG * h;                  // Höhenstufe im Boden (Bordstein, Kante), die die Federung schluckt
				if (Math.abs(sprung) > 0.02) f.fedY = klemme(f.fedY - sprung * 0.6, -0.25, 0.15);
				f.pos.y = gk; f.yB = gS; f.vyB = f.vyG;
			} else if (f.yB - gS > LOSE) { // Boden fällt weg: abgehoben
				f.luft = true; f.vy = f.vyB; f.pos.y = f.yB; f.luftZeit = 0;
				ereignis = { art: 'start', auf: 0, zeit: 0, vy: f.vy };
			} else f.pos.y = gk;
		}
	}
	return ereignis;
}
// Federung ein Bild weiterrechnen (Körper schwingt um die Ruhelage)
export function feder(f, dt) {
	if (!f.fedY && !f.fedV) return;
	f.fedV += (-FEDER_K * f.fedY - FEDER_C * f.fedV) * dt;
	f.fedY = klemme(f.fedY + f.fedV * dt, -0.28, 0.15);
	if (Math.abs(f.fedY) < 0.0004 && Math.abs(f.fedV) < 0.004) f.fedY = f.fedV = 0;
}
