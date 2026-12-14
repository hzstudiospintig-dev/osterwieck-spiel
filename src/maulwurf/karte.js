// Maulwurfsalarm: die Karte „Stollen 7“ (reine Daten und Rechnung, ohne three.js – die Spielleitung, die Halle und die Prüfskripte nutzen sie).
// Eigene Anlage, kein Nachbau: ein Forschungsbergwerk tief unter der Talwiese mit zwölf Räumen, vier langen Strecken (Ring), Engstellen und Stichgängen.
// Maße in Metern: x nach Osten (0 … B), z nach Süden (0 … T). Wände stehen auf einem 1-m-Raster: Eine Zelle ist Boden, wenn sie in einem Raum
// oder Gang liegt. Einrichtung (Kisten, Maschinen, Tanks) sperrt zusätzlich als Rechteck oder Kreis.
export const B = 112, T = 80;

// Räume: r = [x0, z0, x1, z1], h = Deckenhöhe, boden/streif = Farben (Boden, Wandstreifen in Hüfthöhe – daran erkennt man den Raum)
export const RAEUME = [
	{ id: 'einfahrt', name: 'Einfahrt', r: [92, 2, 110, 14], h: 4.5, boden: 0x6c7480, streif: 0xf0c81e },
	{ id: 'wetter', name: 'Wetterschacht', r: [4, 4, 22, 18], h: 5, boden: 0x5f7684, streif: 0x49b6e6 },
	{ id: 'leit', name: 'Leitstand', r: [40, 2, 60, 16], h: 4, boden: 0x4f5f7c, streif: 0x5a8cff },
	{ id: 'labor', name: 'Labor', r: [68, 4, 88, 18], h: 4, boden: 0x86909a, streif: 0x44d6a0 },
	{ id: 'masch', name: 'Maschinenhalle', r: [2, 28, 24, 48], h: 6, boden: 0x6a6258, streif: 0xf07d1a },
	{ id: 'kaue', name: 'Kaue', r: [42, 28, 66, 50], h: 6, boden: 0x8a7a62, streif: 0xd8352a },
	{ id: 'spreng', name: 'Sprengstofflager', r: [86, 30, 108, 46], h: 4, boden: 0x705a50, streif: 0xff4f3a },
	{ id: 'pumpe', name: 'Pumpenkammer', r: [4, 60, 20, 76], h: 4.5, boden: 0x4f6f6c, streif: 0x1fb8b0 },
	{ id: 'lampe', name: 'Lampenstube', r: [28, 60, 40, 74], h: 3.5, boden: 0x7a7150, streif: 0xffe066 },
	{ id: 'loren', name: 'Lorenbahnhof', r: [48, 62, 70, 78], h: 5, boden: 0x5e5a56, streif: 0xb07a3c },
	{ id: 'funk', name: 'Funkraum', r: [78, 62, 92, 76], h: 3.5, boden: 0x56506e, streif: 0xa06cf0 },
	{ id: 'kranken', name: 'Krankenstube', r: [98, 60, 110, 74], h: 3.5, boden: 0x9aa4a6, streif: 0xf062b0 },
];
// Gänge (Höhe 3 m): die vier Strecken bilden einen Ring um die Kaue, dazu Stichgänge; 2 m breite Stücke sind die Engstellen
export const GAENGE = [
	{ name: 'Nordstrecke', r: [8, 20, 104, 23] }, { name: 'Südstrecke', r: [8, 54, 106, 57] },
	{ name: 'Weststrecke', r: [28, 20, 31, 57] }, { name: 'Oststrecke', r: [78, 20, 81, 57] },
	{ name: 'Gang', r: [12, 18, 14, 20] }, { name: 'Gang', r: [12, 23, 14, 28] },       // Wetterschacht – Nordstrecke – Maschinenhalle
	{ name: 'Gang', r: [8, 48, 10, 54] }, { name: 'Gang', r: [11, 57, 13, 60] },         // Maschinenhalle – Südstrecke – Pumpenkammer
	{ name: 'Gang', r: [49, 16, 51, 20] }, { name: 'Gang', r: [53, 23, 55, 28] },        // Leitstand – Nordstrecke – Kaue
	{ name: 'Gang', r: [74, 18, 76, 20] },                                                // Labor
	{ name: 'Schleuse', r: [100, 14, 102, 20], tor: true },                               // Einfahrt: Tor, in der Runde zu
	{ name: 'Gang', r: [24, 37, 28, 39] }, { name: 'Engstelle West', r: [31, 38, 42, 40] }, // Maschinenhalle – Weststrecke – Kaue
	{ name: 'Engstelle Ost', r: [66, 38, 78, 40] }, { name: 'Gang', r: [81, 37, 86, 39] },  // Kaue – Oststrecke – Sprengstofflager
	{ name: 'Gang', r: [53, 50, 55, 54] },                                                // Kaue – Südstrecke
	{ name: 'Gang', r: [33, 57, 35, 60] }, { name: 'Gang', r: [58, 57, 60, 62] }, { name: 'Gang', r: [84, 57, 86, 62] }, { name: 'Gang', r: [103, 57, 105, 60] },
	{ name: 'Blindstollen', r: [95, 23, 97, 30] },                                        // Nordstrecke – Sprengstofflager (zweiter Zugang)
	{ name: 'Kriechgang', r: [70, 69, 78, 71] }, { name: 'Kriechgang', r: [20, 66, 28, 68] }, // Lorenbahnhof – Funkraum, Pumpenkammer – Lampenstube
];
export const GANG_H = 3;

// Einrichtung: Rechtecke [x0, z0, x1, z1, Höhe, Farbe, Art] und Kreise [x, z, Radius, Höhe, Farbe, Art]. Ab 1,5 m Höhe verdecken sie die Sicht.
export const KISTEN = [
	[92.3, 4, 93.3, 12, 2.1, 0x4a5a6c, 'spind'], [106.6, 6, 109.6, 10, 3.2, 0x8a8f96, 'korb'],                                   // Einfahrt: Garderobe, Förderkorb
	[10, 8, 16, 13, 3.6, 0x55707e, 'luefter'],                                                                                  // Wetterschacht: Lüftergehäuse
	[46, 7, 54, 9, 1.1, 0x3a4660, 'pult'],                                                                                      // Leitstand: Pult
	[72, 9, 76, 11, 1.0, 0xd9dee2, 'tisch'], [80, 9, 84, 11, 1.0, 0xd9dee2, 'tisch'],                                           // Labor
	[5, 32, 8, 36, 2.4, 0x8a5a2a, 'generator'], [16, 31, 20, 35, 2.4, 0x8a5a2a, 'generator'], [16, 41, 20, 45, 2.4, 0x8a5a2a, 'generator'], [4.5, 41.5, 6.5, 45, 1.6, 0x5a5650, 'kiste'], // Maschinenhalle
	[46, 31, 50, 32, 0.5, 0x7a5a3a, 'bank'], [58, 31, 62, 32, 0.5, 0x7a5a3a, 'bank'], [46, 46, 50, 47, 0.5, 0x7a5a3a, 'bank'], [58, 46, 62, 47, 0.5, 0x7a5a3a, 'bank'], // Kaue
	[100, 33, 104, 35, 1.7, 0x9a6a3a, 'kiste'], [100, 41, 104, 43, 1.7, 0x9a6a3a, 'kiste'], [90, 41, 94, 43, 1.7, 0x9a6a3a, 'kiste'], [91, 33.5, 93, 35.5, 1.2, 0xb0482e, 'fass'], // Sprengstofflager
	[30, 63, 32, 64.5, 1.0, 0x6a6450, 'tisch'],                                                                                 // Lampenstube
	[51, 66, 53, 69, 1.3, 0x6e4a2e, 'lore'], [51, 71, 53, 74, 1.3, 0x6e4a2e, 'lore'], [62, 72.5, 65, 74.5, 1.3, 0x6e4a2e, 'lore'], // Lorenbahnhof
	[80, 65, 83, 66.5, 1.0, 0x4a4466, 'tisch'],                                                                                 // Funkraum
	[99, 64, 101, 66.5, 0.7, 0xe6ecee, 'bett'], [99, 69, 101, 71.5, 0.7, 0xe6ecee, 'bett'],                                     // Krankenstube
];
export const SAEULEN = [
	[54, 39, 1.5, 0.95, 0x7a5a3a, 'tisch'],                                                                                     // Kaue: runder Tisch mit der Alarmglocke
	[8, 64, 1.3, 3.2, 0x3f8f8a, 'tank'], [8, 71, 1.3, 3.2, 0x3f8f8a, 'tank'],                                                   // Pumpenkammer: Tanks
];

// Stationen: x, z = Ort des Geräts an der Wand, r = Drehung (Vorderseite zeigt in den Raum), art = Minispiel (aufgaben.js)
const N = 0, S = Math.PI, W = Math.PI / 2, O = -Math.PI / 2; // an welcher Wand das Gerät hängt
export const STATIONEN = [
	{ raum: 'leit', x: 43.5, z: 2.5, r: N, art: 'frequenz', name: 'Funk einstellen' },             // 0
	{ raum: 'leit', x: 56.5, z: 2.5, r: N, art: 'code', name: 'Schichtcode eingeben' },            // 1
	{ raum: 'wetter', x: 6.5, z: 4.5, r: N, art: 'kurbel', name: 'Lüfter ankurbeln' },             // 2
	{ raum: 'wetter', x: 16.5, z: 4.5, r: N, art: 'ventile', name: 'Wetterklappen stellen' },      // 3
	{ raum: 'masch', x: 2.5, z: 38.5, r: W, art: 'leitungen', name: 'Leitungen flicken' },         // 4
	{ raum: 'masch', x: 20.5, z: 28.5, r: N, art: 'druck', name: 'Druck ablassen' },               // 5
	{ raum: 'masch', x: 5, z: 28.5, r: N, art: 'folge', name: 'Generator-Startfolge' },            // 6
	{ raum: 'pumpe', x: 14, z: 75.5, r: S, art: 'warten', name: 'Grubenwasser abpumpen' },         // 7
	{ raum: 'pumpe', x: 4.5, z: 67.5, r: W, art: 'ventile', name: 'Schieber öffnen' },             // 8
	{ raum: 'lampe', x: 31, z: 73.5, r: S, art: 'folge', name: 'Grubenlampen prüfen' },            // 9
	{ raum: 'loren', x: 50, z: 77.5, r: S, art: 'sortieren', name: 'Erz sortieren' },              // 10
	{ raum: 'loren', x: 66, z: 62.5, r: N, art: 'kurbel', name: 'Weiche umlegen' },                // 11
	{ raum: 'labor', x: 70.5, z: 4.5, r: N, art: 'sortieren', name: 'Proben sortieren' },          // 12
	{ raum: 'labor', x: 85, z: 4.5, r: N, art: 'frequenz', name: 'Mikroskop scharf stellen' },     // 13
	{ raum: 'spreng', x: 107.5, z: 38, r: O, art: 'leitungen', name: 'Zündkabel prüfen' },         // 14
	{ raum: 'spreng', x: 97, z: 45.5, r: S, art: 'code', name: 'Sprengbuch führen' },              // 15
	{ raum: 'funk', x: 81, z: 75.5, r: S, art: 'frequenz', name: 'Antenne ausrichten' },           // 16
	{ raum: 'kranken', x: 109.5, z: 65, r: O, art: 'warten', name: 'Verbandszeug sterilisieren' }, // 17
	{ raum: 'kaue', x: 65.5, z: 45, r: O, art: 'code', name: 'Stempeluhr stellen' },               // 18
	{ raum: 'kranken', x: 106, z: 73.5, r: S, art: 'druck', name: 'Sauerstoff abfüllen' },         // 19
	{ raum: 'loren', x: 60, z: 77.5, r: S, art: 'packen', name: 'Erzprobe einpacken' },            // 20
	{ raum: 'labor', x: 78, z: 4.5, r: N, art: 'ventile', name: 'Erzprobe analysieren' },          // 21
	{ raum: 'spreng', x: 89, z: 30.5, r: N, art: 'packen', name: 'Ersatzteil holen' },             // 22
	{ raum: 'masch', x: 18, z: 47.5, r: S, art: 'kurbel', name: 'Ersatzteil einbauen' },           // 23
];
// Aufgaben: Liste der Stationen, die nacheinander zu erledigen sind (zwei Aufgaben führen durch die halbe Anlage)
export const AUFGABEN = [
	...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map(s => ({ name: STATIONEN[s].name, sch: [s] })),
	{ name: 'Erzprobe ins Labor bringen', sch: [20, 21] },
	{ name: 'Ersatzteil in die Maschinenhalle bringen', sch: [22, 23] },
];

// Schächte („Wühlgänge“, nur für Maulwürfe): Klappen im Boden; innerhalb eines Netzes springt man von Klappe zu Klappe
export const SCHAECHTE = [
	{ netz: 0, raum: 'masch', x: 22.5, z: 46.5 }, { netz: 0, raum: 'pumpe', x: 18.5, z: 74.5 }, { netz: 0, raum: 'wetter', x: 20, z: 16 },
	{ netz: 1, raum: 'leit', x: 58.5, z: 14.5 }, { netz: 1, raum: 'labor', x: 86.5, z: 16.5 }, { netz: 1, raum: 'spreng', x: 106.5, z: 31.5 },
	{ netz: 2, raum: 'lampe', x: 38.5, z: 72.5 }, { netz: 2, raum: 'loren', x: 68.5, z: 76.5 }, { netz: 2, raum: 'funk', x: 90.5, z: 74.5 }, { netz: 2, raum: 'kranken', x: 108.5, z: 72.5 },
];

// Sabotagen: Schalttafeln zum Reparieren. licht = Hauptsicherung (Sicht der Kumpel bricht ein), luft = Bewetterung (läuft die Zeit ab, gewinnen
// die Maulwürfe; zwei Tafeln an zwei Orten), funk = Störsender (Aufgabenliste und Fortschritt der Kumpel weg)
export const SABOTAGEN = {
	licht: { name: 'Hauptsicherung raus', kurz: 'Licht aus', tafeln: [{ raum: 'lampe', x: 38, z: 60.5, r: N }] },
	luft: { name: 'Bewetterung ausgefallen', kurz: 'Bewetterung', zeit: 45, tafeln: [{ raum: 'wetter', x: 4.5, z: 14, r: W }, { raum: 'leit', x: 50, z: 2.5, r: N }] },
	funk: { name: 'Störsender', kurz: 'Funk gestört', tafeln: [{ raum: 'funk', x: 89.5, z: 62.5, r: N }] },
};

export const GLOCKE = { x: 54, z: 39 };                       // Alarmglocke (Notfall-Treffen) auf dem runden Tisch in der Kaue
export const TISCH_PLAETZE = [0, 1, 2, 3, 4, 5].map(i => { const w = i * Math.PI / 3 + 0.5; return { x: GLOCKE.x + Math.sin(w) * 3.4, z: GLOCKE.z + Math.cos(w) * 3.4, r: w + Math.PI }; });
export const LOBBY_PLAETZE = [0, 1, 2, 3, 4, 5].map(i => ({ x: 97 + (i % 3) * 3, z: 7 + Math.floor(i / 3) * 3, r: Math.PI }));
// Bedienpunkte in der Einfahrt (nur in der Lobby): Garderobe (Kostüm), Starttafel (Einstellungen, Start), Förderkorb (zurück in die Basis)
export const LOBBY = { garderobe: { x: 93.9, z: 8, r: W }, tafel: { x: 101, z: 2.5, r: N }, korb: { x: 106.1, z: 8, r: O } };

// ---------- Raster ----------
const zelle = new Uint8Array(B * T);   // 0 = Fels, 1 = Boden, 2 = Tor (Boden, in der Runde gesperrt)
const raumNr = new Int8Array(B * T).fill(-1); // Nummer in RAEUME, -1 = Gang/Fels
const gangNr = new Int8Array(B * T).fill(-1);
GAENGE.forEach((g, n) => { const [x0, z0, x1, z1] = g.r; for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { zelle[z * B + x] = g.tor ? 2 : 1; gangNr[z * B + x] = n; } });
RAEUME.forEach((q, n) => { const [x0, z0, x1, z1] = q.r; for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { zelle[z * B + x] = 1; raumNr[z * B + x] = n; } });

export const zelleBei = (cx, cz) => cx < 0 || cz < 0 || cx >= B || cz >= T ? 0 : zelle[cz * B + cx];
export const raumNrBei = (cx, cz) => cx < 0 || cz < 0 || cx >= B || cz >= T ? -1 : raumNr[cz * B + cx];
export const hoeheBei = (cx, cz) => { const n = raumNrBei(cx, cz); return n >= 0 ? RAEUME[n].h : GANG_H; };
// Name des Raums oder Gangs an einem Punkt (für die Anzeige „wo bin ich“ und die Meldung „Fund in …“)
export function ortName(x, z) {
	const cx = Math.floor(x), cz = Math.floor(z), n = raumNrBei(cx, cz);
	if (n >= 0) return RAEUME[n].name;
	const g = cx < 0 || cz < 0 || cx >= B || cz >= T ? -1 : gangNr[cz * B + cx];
	return g >= 0 ? GAENGE[g].name : '';
}

// Ist ein Kreis (Radius r) an (x, z) frei? torZu = die Schleuse zur Einfahrt ist gesperrt (laufende Runde).
export function frei(x, z, r = 0.35, torZu = false) {
	const x0 = Math.floor(x - r), x1 = Math.floor(x + r), z0 = Math.floor(z - r), z1 = Math.floor(z + r);
	for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
		const c = zelleBei(cx, cz);
		if (c === 1 || (c === 2 && !torZu)) continue;
		const dx = x - Math.max(cx, Math.min(x, cx + 1)), dz = z - Math.max(cz, Math.min(z, cz + 1));
		if (dx * dx + dz * dz < r * r) return false;
	}
	for (const k of KISTEN) {
		if (x < k[0] - r || x > k[2] + r || z < k[1] - r || z > k[3] + r) continue;
		const dx = x - Math.max(k[0], Math.min(x, k[2])), dz = z - Math.max(k[1], Math.min(z, k[3]));
		if (dx * dx + dz * dz < r * r) return false;
	}
	for (const s of SAEULEN) if ((x - s[0]) ** 2 + (z - s[1]) ** 2 < (s[2] + r) ** 2) return false;
	return true;
}

// Freie Sicht zwischen zwei Punkten (Augenhöhe)? Wände und hohe Einrichtung verdecken. Für Ausschalten, Melden und die Prüfbots.
export function sichtFrei(ax, az, bx, bz) {
	const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / 0.25));
	for (let i = 0; i <= n; i++) {
		const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n;
		if (!zelleBei(Math.floor(x), Math.floor(z))) return false;
		for (const k of KISTEN) if (k[4] >= 1.5 && x > k[0] && x < k[2] && z > k[1] && z < k[3]) return false;
		for (const s of SAEULEN) if (s[3] >= 1.5 && (x - s[0]) ** 2 + (z - s[1]) ** 2 < s[2] * s[2]) return false;
	}
	return true;
}

// Standpunkt vor einem Gerät an der Wand (Station, Schalttafel, Bedienpunkt): d Meter vor der Vorderseite
export const davor = (s, d = 1.1) => ({ x: s.x + Math.sin(s.r) * d, z: s.z + Math.cos(s.r) * d });

// ---------- Wegsuche (Prüfbots, Prüfskripte): kürzester Weg über die Zellen, Rückgabe = Liste von Punkten bis zum Ziel ----------
let begehbar = null;
function baueBegehbar() {
	begehbar = [new Uint8Array(B * T), new Uint8Array(B * T)];
	for (let z = 0; z < T; z++) for (let x = 0; x < B; x++) for (const t of [0, 1]) begehbar[t][z * B + x] = frei(x + 0.5, z + 0.5, 0.42, !!t) ? 1 : 0;
}
export function weg(ax, az, bx, bz, torZu = false) {
	if (!begehbar) baueBegehbar();
	const G = begehbar[torZu ? 1 : 0];
	// Start und Ziel auf die nächste begehbare Zelle legen (Stationen hängen an der Wand, Tische sperren ihre Zelle)
	const nah = (x, z) => { let best = -1, bd = 1e9; const cx = Math.floor(x), cz = Math.floor(z); for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const px = cx + dx, pz = cz + dz; if (px < 0 || pz < 0 || px >= B || pz >= T || !G[pz * B + px]) continue; const d = (px + 0.5 - x) ** 2 + (pz + 0.5 - z) ** 2; if (d < bd) { bd = d; best = pz * B + px; } } return best; };
	const start = nah(ax, az), ziel = nah(bx, bz);
	if (start < 0 || ziel < 0) return null;
	const vor = new Int32Array(B * T).fill(-1), reihe = [ziel]; vor[ziel] = ziel; // rückwärts vom Ziel: so zeigt vor[] gleich in Laufrichtung
	for (let i = 0; i < reihe.length && vor[start] < 0; i++) {
		const c = reihe[i], cx = c % B, cz = (c - cx) / B;
		for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
			const px = cx + dx, pz = cz + dz; if (px < 0 || pz < 0 || px >= B || pz >= T) continue;
			const n = pz * B + px; if (!G[n] || vor[n] >= 0) continue;
			if (dx && dz && (!G[cz * B + px] || !G[pz * B + cx])) continue; // nicht schräg um eine Ecke
			vor[n] = c; reihe.push(n);
		}
	}
	if (vor[start] < 0) return null;
	const aus = []; for (let c = start; c !== ziel; c = vor[c]) aus.push({ x: c % B + 0.5, z: Math.floor(c / B) + 0.5 });
	aus.push({ x: ziel % B + 0.5, z: Math.floor(ziel / B) + 0.5 });
	return aus;
}
