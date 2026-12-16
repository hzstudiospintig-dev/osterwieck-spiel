// Hof Badersleben, Richthofstraße 1a (Elternhaus von Oles Freundin Lilly), 14.12.2026 – nach Oles Fotos, Street-View-Bildern, dem amtlichen
// Luftbild, dem Geländemodell und dem ALKIS-Flurstück (nur als Vorlage; nichts davon ist im Spiel). Der Hof ist in EIGENEN Metern gebaut
// (x nach Osten, z nach Süden, y = 0 = Hofpflaster; Ursprung = O_ECHT in Spielmetern) und hängt als Ganzes an der echten Lage.
// Anlage: Vierseithof um einen Kopfsteinhof. Westflügel an der Richthofstraße = Natursteinhaus mit grünen Läden und Rundbogen-Durchfahrt,
// daneben das rosa Haupthaus mit Fachwerk-Windfang und Außentreppe; Nordflügel zur Steintorstraße; Ostflügel = lange Fachwerk-Scheune mit
// Backstein-Gefachen, Holz-Schiebetor, Garagentor und rotem Blech-Vordach; Südflügel = Fachwerk-Wohnhaus mit Gaube und Remise.
// Wegeführung (Ole): großes Holztor → links davon der HOHE DURCHGANG durch die Scheune → abgesenkter Vorplatz und Rasenebene →
// sehr hohe Natursteinmauer mit Steintreppe → oberer Nutzgarten (Beete, Erdbeer-/Kartoffelreihen, Plattenweg, Rosen, hohe Fichten) →
// dahinter der große Hühnergarten mit Bauwagen. Das Gelände der Kachel wird beim Bau auf diese Ebenen gebracht (formeGelaende).
// Auf dem Hof lebt der Kater (kater.js); er bleibt in Hof und Garten.
import * as THREE from 'three';
import { B as BEL } from '../fahrzeuge/untergrund.js';
import { GRAD, zufall, rausch, haus, dachfeld, gaube, zaun, Wand, bogen } from './bau.js';
import { klumpen, baum, saeule, hecke, tannenForm, tannen, staude, topf, reihe } from './pflanzen.js';
import { Hof, imVieleck, huelle } from './hof.js';
import { Kater } from './kater.js';

export const O_ECHT = [12274.634, -2407.403], BASIS_ECHT = 27.37;   // Ursprung in Spielmetern; Hofpflaster 145,9 m ü. NHN − 118,53
// ALKIS-Flurstück (eigene Meter)
export const FLUR = [[0.1, -69.7], [2.2, -44.4], [2.9, -44.4], [15.7, -38.9], [18.5, -44.5], [29.7, -43.3], [29.9, -43.8], [43.8, -43.5], [43.9, -42.5], [52.5, -42.9], [58.5, -43.8], [77.7, -46.8], [78.9, -39.1], [88.8, -38.6], [99.3, -34.2], [130.9, -42.1],
	[120.2, -69.4], [118.6, -68.8], [113, -66.8], [109.2, -66.4], [108.4, -68.5], [103.5, -68.1], [81.5, -66.5], [52.4, -64.4], [49, -65.8], [41.5, -72.9], [22.3, -86.3], [16.2, -81.6], [13.4, -79.1], [5.2, -72]];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Ostflügel (Scheune): Südende Q1 (Hofseite) / P1 (Gartenseite), Richtung E nach Norden, quer M nach Osten, 27,4 × 9,1 m
const E = [0.339, -0.941], M = [0.941, 0.339], Q1 = [21.34, -46.88], OL = 27.4, OB = 9.1;
const ost = (u, w) => [Q1[0] + E[0] * u + M[0] * w, Q1[1] + E[1] * u + M[1] * w];                 // u ab Südende, w ab Hofwand nach Osten
const ostMass = (x, z) => [(x - Q1[0]) * E[0] + (z - Q1[1]) * E[1], (x - Q1[0]) * M[0] + (z - Q1[1]) * M[1]];
const DU0 = 17.0, DU1 = 20.6;                                                                       // hoher Durchgang: u von … bis
// Nordflügel: Ecke A an der Gasse, Richtung D nach Ostnordost, quer N zum Hof, 27,5 × 7 m
const A = [13.4, -79.1], D = [0.938, 0.345], N = [-0.345, 0.938];
const nord = (u, v) => [A[0] + D[0] * u + N[0] * v, A[1] + D[1] * u + N[1] * v];
// Hohe Mauer zwischen Rasenebene und oberem Garten (Knick an der Treppe)
const mauerX = z => z < -57.6 ? 44.6 + 4.2 * (-57.6 - z) / 8.0 : 43.9 + 0.7 * (-44.8 - z) / 12.8;
const TR = { x0: 43.9, x1: 46.7, z0: -58.4, z1: -57.0 };                                            // Steintreppe in der Mauer (steigt nach Osten)
const WF = { x0: 8.9, x1: 14.8, z0: -56.0, z1: -51.5, y: 1.2 };                                     // Windfang (Hochparterre)
const ST = { x0: 9.05, x1: 10.45, z0: -58.3, z1: -56.0 };                                           // Außentreppe zum Windfang (steigt nach Süden)
const TOR = { z0: -62.4, z1: -59.0 };
const TOR_RAMPE = 0.82;                                                                             // Hofpflaster liegt 0,82 m über dem Gehweg vor dem Tor (gemessen 16.12.)
// Westkante des Hofbodens = Straßenwand der Westflügel (x 1,0), nur im Tor bis an den Gehweg; die Flurgrenze (x 0,1) lag 0,9 m vor der Wand → Pflasterstreifen hing außen an der Fassade (Ole 16.12.)
export const westX = z => z > TOR.z0 && z < TOR.z1 ? 0.3 : Math.max(1.0, 0.1 + 2.1 * (z + 69.7) / 25.3);                                                               // Rundbogen-Durchfahrt zur Richthofstraße
const ZAUN_X = 92.6;                                                                                // Zaun zwischen Nutzgarten und Hühnergarten
// Höhe des oberen Gartens (an das Geländemodell der Kachel angepasst: steigt nach Osten und leicht nach Süden)
const oben = (x, z) => Math.max(2.0, 2.165 + 0.0323 * (Math.min(x, 90) - 46) + 0.0213 * Math.max(0, x - 90) + 0.035 * (z + 58));
const ostwandX = z => 29.9 - 0.3605 * (z + 43.8);

// Holztreppe am Nordflügel (15.12.2026 begehbar): Fußpunkt a, Ende des Laufs b, Ende des Podests c (alles auf der Mittellinie), halbe Breite hw, Höhe oben; setzt baueFluegel()
let TREPPE = null;
function treppeHoehe(x, z) {
	const T = TREPPE; if (!T) return null;
	const dx = T.c[0] - T.a[0], dz = T.c[1] - T.a[1], L = Math.hypot(dx, dz), t = ((x - T.a[0]) * dx + (z - T.a[1]) * dz) / (L * L), q = ((x - T.a[0]) * -dz + (z - T.a[1]) * dx) / L;
	if (t < 0 || t > 1 || Math.abs(q) > T.hw) return null;
	const lauf = T.lauf / L; return T.oben * Math.min(1, t / lauf);
}
// Höhe der Lauffläche über dem Hofpflaster (eigene Meter) – zum Laufen inklusive der begehbaren Holztreppe; das Gelände selbst (niveau) kennt sie nicht
export function laufNiveau(x, z) { const h = treppeHoehe(x, z); return h === null ? niveau(x, z) : Math.max(h, niveau(x, z)); }
// Höhe des Geländes über dem Hofpflaster (eigene Meter)
export function niveau(x, z) {
	if (z > TR.z0 && z < TR.z1 && x > TR.x0 && x < TR.x1) return 0.8 + (oben(TR.x1, z) - 0.8) * (x - TR.x0) / (TR.x1 - TR.x0);
	if (x >= mauerX(z)) return oben(x, z);
	if (x > ostwandX(z) + 0.05) {
		const [u, w] = ostMass(x, z);
		if (u > DU0 - 0.35 && u < DU1 + 0.35 && w - OB < 4.3) return w - OB < 3.0 ? 0.1 : 0.1 + 0.7 * (w - OB - 3.0) / 1.3;   // abgesenkter Vorplatz + vier Stufen zum Rasen
		return 0.8;
	}
	if (x > ST.x0 && x < ST.x1 && z > ST.z0 && z < ST.z1) return WF.y * clamp((z - ST.z0 + 0.15) / (ST.z1 - ST.z0), 0, 1);
	if (z > TOR.z0 - 0.06 && z < TOR.z1 + 0.06 && x < 8.9) return -TOR_RAMPE * clamp((8.9 - x) / 7.9, 0, 1);        // Rampe durch die Durchfahrt bis auf Gehweghöhe (16.12.: vorher 0,6 m Stufe an der Einfahrt)
	if (z > -44.4 && x < 18.6) return 1.3;                                                            // Vorgarten am Südgiebel (liegt höher)
	// Streifen hinter dem Nordflügel an der Gasse: Die Steintorstraße liegt dort knapp 1 m tiefer als der Hof
	if ((x - A[0]) * N[0] + (z - A[1]) * N[1] < 0) return -0.9 + 0.9 * clamp((x - 22) / 8, 0, 1) + 0.5 * clamp((x - 30) / 11, 0, 1);
	{ const [u, w] = ostMass(x, z); if (u > DU0 && u < DU1 && w > 0 && w <= OB) return 0.1 * w / OB; }
	return 0;
}

export class Badersleben extends Hof {
	constructor(Hoefe) {
		const w = Hoefe.T.api.welt, K = w.K || 250, P = new URLSearchParams(location.search), test = P.get('hofbad');
		// Lage: die echte, sobald es die Kachel dort gibt; mit ?hofbad=x,z (Testschalter) probeweise an einer anderen Stelle
		let o = O_ECHT, basis = BASIS_ECHT, gueltig = !!w.gibt?.has((Math.floor((O_ECHT[0] + 30) / K) + 512) * 1024 + Math.floor((O_ECHT[1] - 60) / K) + 512);
		if (test) { const [tx, tz] = test.split(',').map(Number); if (Number.isFinite(tx) && Number.isFinite(tz)) { o = [tx - 18, tz + 61]; basis = w.hoehe(tx, tz) + 0.3; gueltig = true; } }
		super(Hoefe, 'badersleben', [o[0] + 64, o[1] - 60], 74, [FLUR.map(p => [p[0] + o[0], p[1] + o[1]])]);
		this.o = o; this.basis = basis; this.gueltig = gueltig; this.flur = FLUR; this.flurBox = huelle(FLUR);
		this.sperrkreise = []; for (let x = 8; x <= 128; x += 15) this.sperrkreise.push([o[0] + x, o[1] - 58 - (x < 40 ? 6 : 0), x < 40 ? 24 : 16]);
		this.kater = gueltig ? new Kater(this) : null;
	}
	lokal(x, z) { return [x - this.o[0], z - this.o[1]]; }
	imFlur(lx, lz) { const b = this.flurBox; return lx >= b[0] && lx <= b[2] && lz >= b[1] && lz <= b[3] && imVieleck(lx, lz, FLUR); }
	// ---------- Welt: Boden, Sperren ----------
	boden(x, z) {
		if (!this.gueltig || !this.inBox(x, z)) return null; const lx = x - this.o[0], lz = z - this.o[1]; if (!this.imFlur(lx, lz) || lx < westX(lz)) return null;
		return { y: this.basis + laufNiveau(lx, lz) + 0.02, b: this.belag(lx, lz) };
	}
	belag(lx, lz) { if (lx >= mauerX(lz) || lx > ostwandX(lz) + 3) return this.beet && imVieleck(lx, lz, this.beet) ? BEL.ACKER : BEL.WIESE; return BEL.KOPF; }
	blockiert(x, z, r) { if (!this.aktiv || !this.inBox(x, z, 3)) return null; return this.B.sperren.pruefe(x - this.o[0], z - this.o[1], r); }
	rasenBei(x, z) { const lx = x - this.o[0], lz = z - this.o[1]; return (lx >= mauerX(lz) || lx > ostwandX(lz) + 4.5) && !(this.beet && imVieleck(lx, lz, this.beet)) && !(lx < mauerX(lz) && this.vorplatz && imVieleck(lx, lz, this.vorplatz)); }
	// Gelände der Kachel auf die Ebenen des Hofs bringen: je Rasterpunkt der tiefste Wert im Umkreis von 2,6 m (so ragt an Mauern und Stufen
	// nie Gelände über die Hofflächen; die liegen als eigene Flächen darüber)
	formeGelaende(t) {
		if (!this.gueltig || !t.h) return; const w = this.welt, K = w.K, sch = w.index.schritt, n = w.nH, roh = t.h.slice();
		for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
			const x = t.i * K + a * sch, z = t.j * K + b * sch; if (!this.inBox(x, z)) continue; const lx = x - this.o[0], lz = z - this.o[1]; if (!this.imFlur(lx, lz) || lx < westX(lz) - 0.6) continue;
			// Nachbarpunkte im Raster: auf dem Grundstück zählt die Hofebene, außerhalb die Höhe der Welt (so bleibt die Straße vor der Mauer, wie sie ist,
			// und das Gelände steigt nicht schon vor der Hauswand an; das tiefer liegende Stück unter dem Haus sieht niemand)
			let tief = niveau(lx, lz);
			for (const da of [-1, 0, 1]) for (const db of [-1, 0, 1]) { const na = a + da, nb = b + db; if ((!da && !db) || na < 0 || nb < 0 || na >= n || nb >= n) continue; const qx = lx + da * sch, qz = lz + db * sch; tief = Math.min(tief, this.imFlur(qx, qz) ? niveau(qx, qz) : roh[nb * n + na] / 100 - this.basis + 0.03); }
			if (lz > TOR.z0 - 2.6 && lz < TOR.z1 + 2.6 && lx < 9.5) tief = Math.min(tief, niveau(lx, (TOR.z0 + TOR.z1) / 2)) - 0.25; // Durchfahrt: Gelände unter die Rampe (sonst wölbt es sich an den Torwänden hoch)
			t.h[b * n + a] = Math.round((this.basis + tief - 0.03) * 100);
		}
	}
	// Bau in eigenen Metern: die Gruppe sitzt am Ursprung des Hofs
	plan(stufe) {
		this.gruppe.position.set(this.o[0], this.basis, this.o[1]);
		// Alle Flächen sammeln sich über die Schritte und werden am Ende zu EINEM Gitter je Oberfläche (wenige Zeichenaufrufe)
		return [() => this.baueBoden(), () => this.baueWest(), () => this.baueFluegel(), () => this.baueHofDinge(), () => this.baueMauern(), () => this.baueGarten(stufe), () => this.baueHuehner(stufe), () => this.lege('hof'), () => this.schliesseAb()];
	}
	// Sperr-Objekte tragen Höhen in eigenen Metern → auf Spielhöhe bringen (einmal am Ende)
	schliesseAb() { const gesehen = new Set(); for (const l of this.B.sperren.raster.values()) for (const e of l) { const o = e.obj; if (!o || gesehen.has(o)) continue; gesehen.add(o); if (o.top !== undefined && o.top < 1e8) o.top += this.basis; if (o.oben !== undefined && o.oben < 1e8) o.oben += this.basis; } this.kater?.baue(); }
	fertig() { }
	// Die drei Autos des Hofs (hofautos.js) sind seit 15.12.2026 richtige, fahrbare Autos (main.js baut sie). Hier nur ihr Stellplatz in
	// Spielmetern: a = Eintrag aus HOFAUTOS (x, z in eigenen Metern, w = Fahrtrichtung). Höhe = Hofpflaster, der Hof ist dort eben.
	autoOrt(a) { return { x: this.o[0] + a.x, y: this.basis + niveau(a.x, a.z) + 0.02, z: this.o[1] + a.z, grad: a.w / GRAD, nick: 0, wank: 0 }; }
	angebot(p) { return this.kater?.angebot(p) || null; }
	stand(s) { this.kater?.stand(s); }
	update(dt, jetzt, d) { this.kater?.update(dt, jetzt, d); this.huehner?.update(dt, d); }

	// ---------- Böden: Bruchstein-Kopfpflaster mit Gras in den Fugen, Rasen, Vorplatz, oberer Garten ----------
	baueBoden() {
		const B = this.B, nv = niveau;
		// Hof samt Durchfahrten und dem Streifen hinter dem Nordflügel (alles westlich der Ostwand): Bruchsteinpflaster
		const hof = [[1.0, -70.3], [8.9, -70.3], [8.9, -58.6], [1.0, -58.6], [2.2, -44.4], [2.9, -44.4], [15.7, -38.9], [18.5, -44.5], [29.7, -43.3], [29.9, -43.8], ost(DU0 - 0.35, OB), ost(DU0 - 0.35, OB + 0.02), ost(DU1 + 0.35, OB + 0.02), ost(DU1 + 0.35, OB), [39.2, -69.6], [41.5, -72.9], [22.3, -86.3], [16.2, -81.6], [13.4, -79.1], [5.2, -72]];
		B.boden('bruch', hof, nv, '#ffffff', { fleck: '#a9c088', fleckMass: 4.5, teil: 2.4 });
		// Durchfahrt als eigene Fläche, fein geteilt: Rampe vom Gehweg (x 0,3) hinauf zum Hof (x 8,9); unter dem Natursteinhaus liegt kein Pflaster (16.12.)
		B.boden('bruch', [[westX(-60), TOR.z0 - 0.05], [8.95, TOR.z0 - 0.05], [8.95, TOR.z1 + 0.05], [westX(-60), TOR.z1 + 0.05]], nv, '#ffffff', { fleck: '#a9c088', fleckMass: 4.5, teil: 0.6 });
		// abgesenkter Vorplatz am Durchgang (Pflaster) mit vier Stufen hinauf zum Rasen
		const vp = this.vorplatz = [ost(DU0 - 0.35, OB), ost(DU1 + 0.35, OB), ost(DU1 + 0.35, OB + 4.3), ost(DU0 - 0.35, OB + 4.3)];
		B.boden('bruch', [ost(DU0 - 0.35, OB), ost(DU1 + 0.35, OB), ost(DU1 + 0.35, OB + 3.0), ost(DU0 - 0.35, OB + 3.0)], nv, '#e9e6dc', { teil: 1.5 });
		for (let i = 0; i < 4; i++) { const m = ost((DU0 + DU1) / 2, OB + 3.0 + (i + 0.5) * 0.325); B.kasten('stein', m[0], m[1], 0, 0.325, DU1 - DU0 + 0.7, 0.1 + 0.175 * (i + 1), Math.atan2(-M[1], M[0]) / GRAD, '#d9d2c0', { matOben: 'stein', oben: '#c9c2b0' }); }
		// Rasenebene östlich der Scheune bis zur hohen Mauer (Loch für den Vorplatz)
		const mauerLinie = [[mauerX(-66.2), -66.2], [44.6, -57.6], [43.9, -44.8], [43.85, -43.5]];
		const rasen = [[29.9, -43.8], [43.8, -43.5], ...mauerLinie.slice().reverse().slice(1).map(q => [q[0] - 0.06, q[1]]), [48.9, -65.8], [41.5, -72.9], [39.2, -69.6], ost(DU1 + 0.35, OB), ost(DU1 + 0.35, OB + 4.3), ost(DU0 - 0.35, OB + 4.3), ost(DU0 - 0.35, OB)];
		B.boden('rasen', rasen, nv, '#ffffff', { fleck: '#c2cf86', fleckMass: 5, teil: 2.5 });
		// Plattenweg vom Vorplatz zur Steintreppe
		const weg1 = [ost(DU0 + 0.9, OB + 4.3), ost(DU0 + 2.3, OB + 4.3), [43.9, -58.4], [43.9, -57.0]]; B.boden('beton', weg1, nv, '#e2ddd0', { y: 0.05, teil: 1.5, mdreh: 20 });
		// oberer Garten: Rasen, Nutzbeet (offene Erde), Plattenweg mit Rasenstreifen, Hühnergarten (festgetretene Erde und Gras)
		const obenP = [[43.85, -43.5], [43.9, -42.5], [52.5, -42.9], [58.5, -43.8], [77.7, -46.8], [78.9, -39.1], [88.8, -38.6], [99.3, -34.2], [130.9, -42.1], [120.2, -69.4], [118.6, -68.8], [113, -66.8], [109.2, -66.4], [108.4, -68.5], [103.5, -68.1], [81.5, -66.5], [52.4, -64.4], [49, -65.8], [mauerX(-66.2), -66.2], [44.6, -57.6], [43.9, -44.8]];
		const beet = this.beet = [[61.5, -64.6], [89.5, -66.4], [89.5, -53.6], [61.5, -53.6]];
		const weg2 = [[46.7, -58.3], [48.6, -58.3], [50.6, -51.9], [ZAUN_X, -51.9], [ZAUN_X, -50.5], [49.4, -50.5], [46.7, -57.1]];
		B.boden('rasen', obenP, nv, '#f6ffe8', { fleck: '#aebd72', fleckMass: 6, teil: 3 });
		B.boden('erde', beet, nv, '#ffffff', { y: 0.06, fleck: '#b9a384', teil: 2.5 });
		B.boden('beton', weg2, nv, '#dcd6c8', { y: 0.05, teil: 1.5 });
		B.boden('erde', [[98, -64.5], [114, -65.5], [121, -50], [103, -46]], nv, '#f4e2c4', { y: 0.045, fleck: '#a8c070', fleckMass: 2.4, teil: 2.5 });
	}

	// ---------- Westflügel: Natursteinhaus mit Rundbogen-Durchfahrt, rosa Haupthaus, Windfang mit Außentreppe ----------
	baueWest() {
		const B = this.B, GRUEN = '#2f6b45', X0 = 1.0, X1 = 8.9, b = X1 - X0, STEIN_T = 6.3;
		// Natursteinhaus: z −70,3 … −58,6, Durchfahrt am Südende
		const zc = -64.45, hl = 5.85, t0 = 7.9, t1 = 11.3;   // Tor in der Straßenwand (Wandmaß von Norden nach Süden)
		const torW = [[t0, -1.2], [t1, -1.2], ...bogen(t0, t1, 2.3, 1.7)], torO = [[0.4, -1.2], [3.8, -1.2], [3.8, 3.4], [0.4, 3.4]];
		const S = haus(B, { x: (X0 + X1) / 2, z: zc, l: hl * 2, b, dreh: 90, y: 0, tr: STEIN_T, fi: 10.3, tief: 1.8, mat: 'stein', farbe: '#ffffff', giebel: { v1: { mat: 'fachwerk', farbe: '#ffffff' } },
			loecher: { s0: [torW], s1: [torO] }, dach: { farbe: '#fff0e6', ue: 0.35, ug: 0.25, unter: '#5a4a3c', kante: '#4a3a30' }, sperre: [[-hl, -hl + 0.4, -b / 2, b / 2], [-hl + 3.8, hl, -b / 2, b / 2]] });
		const str = S.W.s0, hofw = S.W.s1, gasse = S.W.v1;
		// Straßenseite: Backstein-Rundbogen ums Tor, Fenster mit Stichbogen-Faschen und grünen Läden
		str.form('backstein', [[t0 - 0.38, -1.3], [t1 + 0.38, -1.3], ...bogen(t0 - 0.38, t1 + 0.38, 2.3, 2.08)], [[[t0, -1.25], [t1, -1.25], ...bogen(t0, t1, 2.3, 1.7)]], '#ffffff', 0.02);
		for (const u of [1.4, 3.6, 5.8]) { str.fenster(u, 1.25, 0.95, 1.45, { rahmen: '#f1efe8', spr: [1, 2], bogen: 0.16, laeden: GRUEN, fasche: { mat: 'backstein', b: 0.15 }, licht: u === 3.6 }); str.fenster(u, 4.05, 0.95, 1.4, { rahmen: '#f1efe8', spr: [1, 2], bogen: 0.16, laeden: GRUEN, fasche: { mat: 'backstein', b: 0.15 } }); }
		str.fenster(9.6, 4.6, 0.95, 1.2, { rahmen: '#f1efe8', spr: [1, 2], bogen: 0.16, laeden: GRUEN, fasche: { mat: 'backstein', b: 0.15 } });
		B.balken('farbe', str.P(7.3, 0, 0.1), str.P(7.3, STEIN_T, 0.1), 0.1, 0.1, '#8a8e90');
		// Gassenseite (Nordgiebel): Stein mit zugemauerten Backstein-Rundbögen, darüber Fachwerk
		gasse.recht('fachwerk', 0, gasse.l, 3.3, STEIN_T, '#ffffff', 0.02);
		for (const u of [1.7, 4.0, 6.3]) gasse.form('backstein', [[u - 0.75, 0.4], [u + 0.75, 0.4], ...bogen(u - 0.75, u + 0.75, 1.5, 0.75)], null, '#ffffff', 0.02);
		gasse.fenster(4.0, 4.1, 0.9, 1.25, { rahmen: '#e9e2c0', spr: [1, 2] });
		// Hofseite: EG Naturstein mit Backstein-Rundbögen, OG Fachwerk mit Backstein; dunkelgrüne Rundbogentür mit Kranz, Halbrundstufe, Wandleuchte, Holzbottich am Fallrohr
		hofw.recht('fachwerk', 0, hofw.l, 3.35, STEIN_T, '#ffffff', 0.02); hofw.recht('farbe', 0, hofw.l, 3.2, 3.42, '#2b221b', 0.03);
		hofw.tuer(6.6, 1.15, 2.5, { bogen: 0.575, farbe: '#1f4634', rahmen: '#eae6da', glas: 0.42, felder: 2, licht: true, fasche: { mat: 'backstein', b: 0.26 }, kranz: 1, griff: '#c9b46a' });
		hofw.fenster(9.5, 1.0, 0.85, 1.6, { bogen: 0.425, rahmen: '#f1efe8', spr: [1, 2], fasche: { mat: 'backstein', b: 0.24 }, licht: true });
		for (const u of [6.4, 9.6]) hofw.fenster(u, 4.15, 1.15, 1.5, { rahmen: '#e6dc9c', spr: [1, 2], rb: 0.1 });
		hofw.recht('holz', 1.5, 2.7, 4.0, 5.6, '#5a4636', 0.045); hofw.recht('farbe', 2.08, 2.12, 4.0, 5.6, '#2b221b', 0.055);
		B.zyl('bruch', ...hofw.xz(6.6, 0), 0, 1.05, 1.05, 0.17, 14, '#d9d6cc', { oben: '#e2dfd4' });
		B.kasten('farbe', ...hofw.xz(7.75, 0.1), 2.15, 0.16, 0.16, 0.3, 90, '#1c1c1c'); B.kasten('licht', ...hofw.xz(7.75, 0.12), 2.18, 0.1, 0.1, 0.2, 90, '#fff1cf');
		B.balken('farbe', hofw.P(4.55, 0.5, 0.12), hofw.P(4.55, STEIN_T, 0.12), 0.09, 0.09, '#8a8e90'); B.balken('farbe', hofw.P(4.55, STEIN_T, 0.12), hofw.P(3.3, STEIN_T + 0.5, 0.35), 0.09, 0.09, '#8a8e90');
		{ const [fx, fz] = hofw.xz(4.6, 0.68); B.zyl('holz', fx, fz, 0, 0.42, 0.5, 1.1, 14, '#5a4636', { oben: '#2c3a3a', sperre: { zaun: true, top: 1.1, oben: 1.1 } }); for (const y of [0.12, 0.52, 0.95]) B.zyl('farbe', fx, fz, y, 0.44 + y * 0.065, 0.445 + y * 0.065, 0.05, 14, '#3a3a3a', { deckel: 0 }); } // Regentonne in echter Größe (~500 l, 15.12.)
		// Durchfahrt innen: Backstein über Natursteinsockel, Balkendecke
		for (const [z, nz] of [[TOR.z0, 1], [TOR.z1, -1]]) { const w = new Wand(B, X0, z, X1, z, 0, [0, nz]); w.recht('backstein', 0, b, 0.9, 3.4, '#f4e4dc'); w.recht('stein', 0, b, -1.2, 0.9, '#ffffff'); }
		B.flaeche('holz', [X0, 3.4, TOR.z0], [X1, 3.4, TOR.z0], [X1, 3.4, TOR.z1], [X0, 3.4, TOR.z1], '#6a5644', [0, -1, 0]);
		for (let k = 0; k < 5; k++) B.balken('holz', [X0 + 0.8 + k * 1.6, 3.3, TOR.z0], [X0 + 0.8 + k * 1.6, 3.3, TOR.z1], 0.2, 0.2, '#4a3a2c');
		// rosa Haupthaus: z −58,6 … −44,6, drei Geschosse; zur Straße heller Putz mit grauem Sockel, zum Hof rosa
		const R = haus(B, { x: (X0 + X1) / 2, z: -51.6, l: 14, b, dreh: 90, y: 0, tr: 9.2, fi: 13.0, tief: 0.9, mat: 'putz', farbe: { s0: '#ebe5d4', s1: '#f3c6c2', v0: '#ebe5d4', v1: '#f3c6c2' }, sockel: { mat: 'putz', farbe: '#9a988f', h: 0.9 },
			dach: { farbe: '#fff0e6', ue: 0.4, ug: 0.25, unter: '#e6ddd0', kante: '#5a4a3c' } });
		for (const y of [1.5, 4.3, 7.0]) for (const u of [1.6, 4.4, 7.2, 10.0, 12.6]) R.W.s0.fenster(u, y, 1.0, 1.5, { rahmen: '#f4f2ec', spr: [1, 2], licht: (u + y) % 3 < 1 });
		for (const u of [-3.6, 1.0]) gaube(B, R, -1, u, 1.5, 2.6, 1.4, { mat: 'putz', farbe: '#ebe5d4', spr: [1, 1] });
		gaube(B, R, 1, -2.4, 1.5, 2.6, 1.4, { mat: 'putz', farbe: '#f3c6c2', spr: [1, 1] });
		// Hofseite des rosa Hauses: schmale Fenster und Wandleuchte neben der Außentreppe, Fenster über dem Windfang
		for (const u of [12.0, 13.2]) { R.W.s1.fenster(u, 1.9, 0.6, 1.5, { rahmen: '#f4f2ec', spr: [0, 2] }); R.W.s1.fenster(u, 4.7, 0.6, 1.4, { rahmen: '#f4f2ec', spr: [0, 2] }); }
		for (const u of [4.0, 6.6, 9.2, 12.4]) R.W.s1.fenster(u, 7.1, 0.9, 1.4, { rahmen: '#f4f2ec', spr: [1, 2], licht: u === 6.6 });
		B.kasten('licht', ...R.W.s1.xz(12.6, 0.12), 3.7, 0.12, 0.12, 0.22, 90, '#fff1cf');
		// Windfang: Natursteinsockel, darüber weißes Fachwerk mit Sprossenfenstern, Walmdach aus Ziegeln; Tür an der Nordseite über die Außentreppe
		const wy = WF.y, wo = 4.5;
		const wn = new Wand(B, WF.x1, WF.z0, WF.x0, WF.z0, 0, [0, -1]), we = new Wand(B, WF.x1, WF.z1, WF.x1, WF.z0, 0, [1, 0]), ws = new Wand(B, WF.x0, WF.z1, WF.x1, WF.z1, 0, [0, 1]);
		for (const w of [wn, we, ws]) { w.recht('stein', 0, w.l, -0.5, wy + 0.25, '#f2eee0'); w.recht('fachwerkW', 0, w.l, wy + 0.25, wo, '#ffffff'); }
		for (let k = 0; k < 3; k++) we.fenster(0.85 + k * 1.4, wy + 1.15, 1.05, 1.25, { rahmen: '#f6f4ee', spr: [2, 2], rb: 0.06, licht: k === 1 });
		for (let k = 0; k < 2; k++) wn.fenster(0.9 + k * 1.4, wy + 1.15, 1.05, 1.25, { rahmen: '#f6f4ee', spr: [2, 2], rb: 0.06 });
		wn.tuer(wn.l - 1.25, 0.95, 2.05, { y: wy, farbe: '#f4f2ec', rahmen: '#e6e2d6', glas: 0.55, felder: 2, licht: true, griff: '#8a8e90' });
		{ const mx = (WF.x0 + WF.x1) / 2, mz = (WF.z0 + WF.z1) / 2, e = 0.35, f = '#fff0e6', S2 = B.s('ziegel'), a = [WF.x0, wo, WF.z0 - e], bq = [WF.x1 + e, wo, WF.z0 - e], c = [WF.x1 + e, wo, WF.z1 + e], d = [WF.x0, wo, WF.z1 + e], f1 = [WF.x0, wo + 1.5, mz], f2 = [mx + 0.6, wo + 1.5, mz];
			S2.vier(a, bq, f2, f1, [0, 0], [3, 0], [2.2, 1.6], [0, 1.6], f, [0, 1, -1]); S2.vier(d, c, f2, f1, [0, 0], [3, 0], [2.2, 1.6], [0, 1.6], f, [0, 1, 1]); S2.drei(bq, c, f2, [0, 0], [2.5, 0], [1.25, 1.6], f, [1, 1, 0]);
			B.flaeche('farbe', a, bq, [bq[0], wo - 0.12, bq[2]], [a[0], wo - 0.12, a[2]], '#4a3a30', [0, 0, -1]); B.flaeche('farbe', bq, c, [c[0], wo - 0.12, c[2]], [bq[0], wo - 0.12, bq[2]], '#4a3a30', [1, 0, 0]); B.flaeche('farbe', [a[0], wo - 0.06, a[2]], [bq[0], wo - 0.06, bq[2]], [c[0], wo - 0.06, c[2]], [d[0], wo - 0.06, d[2]], '#e6ddd0', [0, -1, 0]); }
		B.sperren.kasten((WF.x0 + WF.x1) / 2, (WF.z0 + WF.z1) / 2, (WF.x1 - WF.x0) / 2, (WF.z1 - WF.z0) / 2, 0, { haus: true, oben: 7 });
		// Außentreppe (sechs Stufen aus Sandstein) mit Geländer, daneben der Natursteinpfeiler mit Pflanzen
		for (let i = 0; i < 6; i++) { const z0 = ST.z0 + i * (ST.z1 - ST.z0) / 6; B.kasten('stein', (ST.x0 + ST.x1) / 2, z0 + 0.19, -0.2, ST.x1 - ST.x0, 0.385, 0.2 + 0.2 * (i + 1), 0, '#d6cfbd', { matOben: 'stein', oben: '#c4bdac' }); }
		B.balken('farbe', [ST.x1, 1.0, ST.z0 + 0.1], [ST.x1, WF.y + 1.0, ST.z1], 0.04, 0.04, '#2b2b2b'); for (const t of [0, 0.5, 1]) B.balken('farbe', [ST.x1, WF.y * t, ST.z0 + 0.1 + (ST.z1 - ST.z0 - 0.1) * t], [ST.x1, WF.y * t + 1.0, ST.z0 + 0.1 + (ST.z1 - ST.z0 - 0.1) * t], 0.035, 0.035, '#2b2b2b');
		B.kasten('stein', 11.05, (ST.z0 + ST.z1) / 2, -0.3, 1.0, ST.z1 - ST.z0, 2.0, 0, '#ffffff', { sperre: { haus: true, oben: 1.9 } });
		for (const [dx, dz, r] of [[0, -0.6, 0.55], [0.1, 0.4, 0.5], [-0.2, 0.9, 0.35]]) klumpen(B, 11.05 + dx, 1.95, (ST.z0 + ST.z1) / 2 + dz, r, r * 0.6, r, '#3a6a30', '#7aa84a', dx * 9 + dz, 1, 0.3);
		// Fachwerk-Anbau unter den Windfang-Fenstern: Backstein-Gefache, kleine Sprossenfenster, Ziegel-Pultdach (Foto 11); davor die Gartenbank
		const A0 = { x0: WF.x1, x1: WF.x1 + 1.35, z0: -55.5, z1: -51.9 };
		const ae = new Wand(B, A0.x1, A0.z1, A0.x1, A0.z0, 0, [1, 0]), an = new Wand(B, A0.x1, A0.z0, A0.x0, A0.z0, 0, [0, -1]), as = new Wand(B, A0.x0, A0.z1, A0.x1, A0.z1, 0, [0, 1]);
		ae.recht('backstein', 0, ae.l, -0.4, 0.75, '#e6d6cc'); ae.recht('fachwerk', 0, ae.l, 0.75, 2.0, '#ffffff'); for (let k = 0; k < 3; k++) ae.fenster(0.7 + k * 1.1, 1.3, 0.62, 0.5, { rahmen: '#f6f4ee', spr: [1, 0], rb: 0.05, bank: 0 });
		for (const w of [an, as]) w.form('backstein', [[0, -0.4], [w.l, -0.4], [w.l, w === an ? 2.6 : 2.0], [0, w === an ? 2.0 : 2.6]], null, '#f0e0d6');
		B.flaeche('ziegel', [A0.x0, 2.72, A0.z0 - 0.2], [A0.x0, 2.72, A0.z1 + 0.2], [A0.x1 + 0.3, 1.98, A0.z1 + 0.2], [A0.x1 + 0.3, 1.98, A0.z0 - 0.2], '#fff0e6', [0.4, 1, 0]);
		B.sperren.kasten((A0.x0 + A0.x1) / 2, (A0.z0 + A0.z1) / 2, 0.7, 1.85, 0, { haus: true, oben: 2.8 });
		{ const bx = 12.9, bz = -56.55; B.kasten('holz', bx, bz, 0.42, 1.5, 0.45, 0.05, 0, '#6a5a48', { sperre: { zaun: true, top: 0.47, oben: 0.47, sitz: 'bank' } }); B.kasten('holz', bx, bz + 0.21, 0.5, 1.5, 0.04, 0.5, 0, '#6a5a48'); for (const s of [-0.7, 0.7]) B.kasten('farbe', bx + s, bz, 0, 0.05, 0.45, 0.42, 0, '#2b2b2b'); topf(B, bx + 1.25, bz + 0.05, 0, 0.2, 0.32, '#4c8a3c', '#d05a8a'); topf(B, bx - 0.3, bz + 0.02, 0.47, 0.13, 0.2, '#4c8a3c', '#e8d44a'); }
		this.sitzListe = [{ x: 12.6, z: -56.55, r: 0 }, { x: 13.2, z: -56.55, r: 0 }];
	}

	// ---------- Nord-, Ost- und Südflügel ----------
	baueFluegel() {
		const B = this.B;
		// Nordflügel: zur Gasse Naturstein (im Westteil Fachwerk-Obergeschoss), zum Hof Backstein unten und Fachwerk oben, Stalltüren, Vordach
		const [nx, nz] = nord(13.75, 3.5), NTR = 5.2;
		const Nh = haus(B, { x: nx, z: nz, l: 27.5, b: 7, dreh: -20.2, y: 0, tr: NTR, fi: 9.2, tief: 2.0, mat: { s0: 'stein', s1: 'backstein', v0: 'stein', v1: 'stein' }, farbe: '#ffffff', dach: { farbe: '#f4dccf', ue: 0.35, ug: 0.25, unter: '#5a4a3c', kante: '#4a3a30' } });
		const nh = Nh.W.s1, ng = Nh.W.s0;
		nh.recht('fachwerk', 0, nh.l, 2.9, NTR, '#ffffff', 0.02); nh.recht('stein', 0, nh.l, -2.0, 0.55, '#ffffff', 0.02);
		for (const u of [4.2, 9.4, 14.6]) nh.tuer(u, 1.05, 2.05, { mat: 'holz', farbe: '#5d4a3a', rahmen: '#3a2c22', fasche: { mat: 'backstein', b: 0.16, farbe: '#f0d0c0' }, griff: '#2b2b2b' });
		for (const u of [6.8, 12.0, 16.8]) nh.fenster(u, 1.35, 0.7, 0.8, { rahmen: '#f1efe8', spr: [1, 1], bogen: 0.12, fasche: { mat: 'backstein', b: 0.12, farbe: '#f0d0c0' } });
		// 15.12.2026 (Ole): „nach rechts oben geht eine Holztreppe“ bis zum ersten oberen Fenster, das man vom Hof aus sieht; dort ist eine Holztür statt des Fensters
		const westVorn = Math.hypot(nh.xz(0)[0] - A[0], nh.xz(0)[1] - A[1]) < Math.hypot(nh.xz(nh.l)[0] - A[0], nh.xz(nh.l)[1] - A[1]), uT = 10.7, sg = westVorn ? -1 : 1;   // Tür statt des mittleren oberen Fensters; Treppe beginnt zum Eckbau hin unten und steigt nach rechts (Osten)
		for (const u of [5.5, 10.7, 15.9]) if (u !== uT) nh.fenster(u, 3.55, 0.8, 0.95, { rahmen: '#e9e2c0', spr: [1, 1], bank: 0 });
		nh.tuer(uT, 0.95, 1.95, { y: 2.95, mat: 'holz', farbe: '#6a5240', rahmen: '#3a2c22', griff: '#2b2b2b' });
		{ const HOL = '#7a5f48', DUNK = '#4f3d2e', OBEN = 2.93, LAUF = 4.6, PL = 1.3, u1 = uT + sg * PL / 2, u0 = u1 + sg * LAUF, n = 15;   // Treppe läuft von u0 (Boden, zum Eckbau hin) bis u1 (Podest)
			for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, u = u0 + (u1 - u0) * t; B.kasten('holz', ...nh.xz(u, 0.62), OBEN * (k + 1) / n - 0.05, 0.3, 1.0, 0.05, nh.dreh(), HOL); }
			B.kasten('holz', ...nh.xz(uT, 0.62), OBEN - 0.06, PL + 0.1, 1.0, 0.06, nh.dreh(), HOL);                                    // Podest vor der Tür
			for (const ab of [0.1, 1.12]) B.balken('holz', nh.P(u0, 0, ab), nh.P(u1, OBEN, ab), 0.06, 0.24, DUNK);                     // Wangen
			for (const [u, y] of [[u0, 0], [u0 + (u1 - u0) * 0.5, OBEN * 0.5], [u1, OBEN], [uT - sg * PL / 2, OBEN]]) B.balken('holz', nh.P(u, y - (y ? 0.2 : 0), 1.12), nh.P(u, y + 1.0, 1.12), 0.07, 0.07, DUNK); // Pfosten
			for (const [u, y] of [[u0 + (u1 - u0) * 0.5, 0], [u1, 0], [uT - sg * PL / 2, 0]]) B.balken('holz', nh.P(u, y, 0.62), nh.P(u, OBEN - 0.08, 0.62), 0.09, 0.09, DUNK); // Stützen unter Lauf und Podest
			B.balken('holz', nh.P(u0, 1.0, 1.12), nh.P(u1, OBEN + 1.0, 1.12), 0.05, 0.07, HOL); B.balken('holz', nh.P(u1, OBEN + 1.0, 1.12), nh.P(uT - sg * PL / 2, OBEN + 1.0, 1.12), 0.05, 0.07, HOL); // Handlauf
			// begehbar: Mittellinie für laufNiveau(); gesperrt sind nur die Seiten (Wangen mit Geländer), nicht mehr der ganze Lauf
			TREPPE = { a: nh.xz(u0, 0.62), c: nh.xz(uT - sg * PL / 2, 0.62), lauf: Math.abs(u1 - u0), hw: 0.46, oben: OBEN };
			{ const [mx, mz] = nh.xz((u0 + uT - sg * PL / 2) / 2, 0.1), [nx2, nz2] = nh.xz((u0 + uT - sg * PL / 2) / 2, 1.12); for (const [x2, z2] of [[mx, mz], [nx2, nz2]]) B.sperren.kasten(x2, z2, (LAUF + PL) / 2, 0.07, nh.dreh(), { haus: true, oben: 4 });
				const [ex, ez] = nh.xz(uT - sg * PL / 2 - sg * 0.12, 0.62); B.sperren.kasten(ex, ez, 0.07, 0.55, nh.dreh(), { haus: true, oben: 4 }); } } // Abschluss am Podestende: man fällt nicht hinaus
		B.kasten('licht', ...nh.xz(8.1, 0.12), 2.3, 0.14, 0.14, 0.22, -20.2, '#fff1cf');
		{ const ta = Math.min(uT + sg * 5.25, uT - sg * 0.65) - 0.15, tb = Math.max(uT + sg * 5.25, uT - sg * 0.65) + 0.15; // Schieferdach über den Stalltüren: an der Holztreppe ausgespart
			for (const [a0, a1] of [[1.5, ta], [tb, 18.4]]) if (a1 - a0 > 0.3) B.flaeche('schiefer', nh.P(a0, 2.95, 0.02), nh.P(a1, 2.95, 0.02), nh.P(a1, 2.62, 1.25), nh.P(a0, 2.62, 1.25), '#c9c9c9', [N[0] * 0.3, 1, N[1] * 0.3]);
			for (const u of [2, 6.1, 10.2, 14.3, 18.2]) if (u < ta || u > tb) B.balken('holz', nh.P(u, 1.9, 0.05), nh.P(u, 2.6, 1.15), 0.08, 0.08, '#4a3a2c'); }
		ng.recht('fachwerk', ng.l - 12.5, ng.l, 3.0, NTR, '#ffffff', 0.02);
		for (const u of [ng.l - 2.2, ng.l - 5.0, ng.l - 7.8, ng.l - 10.6]) ng.form('backstein', [[u - 0.7, 0.5], [u + 0.7, 0.5], ...bogen(u - 0.7, u + 0.7, 1.6, 0.7)], null, '#ffffff', 0.02);
		for (const u of [3.5, 8.5, 12.5]) ng.fenster(u, 3.4, 0.55, 0.6, { rahmen: '#6a4a3a', spr: [0, 0], fasche: { mat: 'backstein', b: 0.1 }, bank: 0 }); ng.tuer(10.2, 1.3, 1.9, { mat: 'holz', farbe: '#6a5646', rahmen: '#3a2c22' });
		// Eckbau zwischen Natursteinhaus und Nordflügel (an der Gassenecke)
		{ const p = [[5.0, -70.3], [8.9, -70.3], nord(0, 7), A, [5.6, -72.35]], ring = p.flat(), cx = p.reduce((q, e) => q + e[0] / p.length, 0), cz = p.reduce((q, e) => q + e[1] / p.length, 0);
			// 15.12.2026 (Ole): kein eigener Steinturm, sondern dasselbe Haus wie links und rechts: unten Naturstein, darüber Fachwerk mit Backstein, Ziegeldach
			for (let i = 1; i < p.length; i++) { const a = p[i], bq = p[(i + 1) % p.length], nach = [(a[0] + bq[0]) / 2 - cx, (a[1] + bq[1]) / 2 - cz]; B.wand('stein', a[0], a[1], bq[0], bq[1], -2.0, 3.3, '#ffffff', nach); const w = B.wand('fachwerk', a[0], a[1], bq[0], bq[1], 3.3, 6.3, '#ffffff', nach); w.recht('farbe', 0, w.l, -0.08, 0.1, '#2b221b', 0.03); if (i === 1) w.fenster(w.l / 2, 0.45, 0.8, 1.15, { rahmen: '#e6dc9c', spr: [1, 2], rb: 0.1 }); }
			const V = p.map(q => new THREE.Vector2(q[0], q[1])), F = 3.2; // Walmdach: alle Kanten auf Traufhöhe, Spitze über der Mitte
			for (let i = 0; i < p.length; i++) { const a = p[i], bq = p[(i + 1) % p.length], nx = (a[0] + bq[0]) / 2 - cx, nz = (a[1] + bq[1]) / 2 - cz, l = Math.hypot(nx, nz) || 1; B.s('ziegel').drei([a[0] + nx / l * 0.3, 6.2, a[1] + nz / l * 0.3], [bq[0] + nx / l * 0.3, 6.2, bq[1] + nz / l * 0.3], [cx, 6.3 + F, cz], [0, 0], [1, 0], [0.5, 1], '#f4dccf', [nx / l, 1.2, nz / l]); }
			B.sperren.vieleck(ring, { haus: true, oben: 10 }); }

		// Ostflügel: lange Fachwerk-Scheune. Hofseite von Süden nach Norden: Tür, Garagentor, großes Holz-Schiebetor, Fachwerk, HOHER DURCHGANG
		const [ex, ez] = ost(OL / 2, OB / 2), OTR = 5.3, dH = 4.2, hofU = u => OL - u;   // Hofwand läuft im Wandmaß von Norden nach Süden
		const Oh = this.Oh = haus(B, { x: ex, z: ez, l: OL, b: OB, dreh: 70.2, y: 0, tr: OTR, fi: 9.0, tief: 0.9, mat: { s0: 'fachwerk', s1: 'stein', v0: 'backstein', v1: 'stein' }, farbe: '#ffffff',
			loecher: { s0: [[[hofU(DU1), -0.4], [hofU(DU0), -0.4], [hofU(DU0), dH], [hofU(DU1), dH]]], s1: [[[DU0, -0.2], [DU1, -0.2], [DU1, dH], [DU0, dH]]] },
			dach: { farbe: '#ecd2c4', ue: 0.3, ug: 0.25, unter: '#5a4a3c', kante: '#4a3a30' }, sperre: [[-OL / 2, DU0 - OL / 2, -OB / 2, OB / 2], [DU1 - OL / 2, OL / 2, -OB / 2, OB / 2]] });
		const oh = Oh.W.s0, og = Oh.W.s1;
		oh.recht('stein', 0, hofU(DU1), -0.9, 0.5, '#ffffff', 0.02); oh.recht('stein', hofU(DU0), oh.l, -0.9, 0.5, '#ffffff', 0.02); // Sockel: am Durchgang unterbrochen (15.12.: lag als flacher Mauerrest quer davor)
		oh.tor(hofU(12.4), hofU(7.6), 0.05, 3.75, { farbe: '#7a6654', rahmen: '#3f3027', fluegel: 2 }); oh.recht('farbe', hofU(14.9), hofU(7.4), 3.8, 3.9, '#2b2b2b', 0.09);          // Schiebetor mit Laufschiene
		oh.recht('farbe', hofU(6.35), hofU(3.15), 0, 2.5, '#3f3027', 0.04); oh.recht('farbe', hofU(6.25), hofU(3.25), 0, 2.4, '#8a7868', 0.055); for (let k = 1; k < 6; k++) oh.recht('farbe', hofU(6.25), hofU(3.25), k * 0.4 - 0.012, k * 0.4 + 0.012, '#5d4f44', 0.062);   // Garagentor
		oh.tuer(hofU(1.7), 1.0, 2.05, { mat: 'holz', farbe: '#4a3a2c', rahmen: '#2b221b', griff: '#2b2b2b' });
		for (const u of [14.2, 15.9]) oh.fenster(hofU(u), 1.5, 0.55, 0.55, { rahmen: '#f1efe8', spr: [0, 0], bank: 0 });
		for (const u of [2.5, 6.0, 10.0, 13.5, 18.8]) oh.recht('holz', hofU(u) - 0.5, hofU(u) + 0.5, 3.2, 4.2, '#4a3a2c', 0.03);                                                    // Luken im Obergeschoss
		oh.recht('farbe', hofU(DU1) - 0.14, hofU(DU0) + 0.14, dH, dH + 0.3, '#2b221b', 0.05);
		// rotes Trapezblech-Vordach über die ganze Hofseite, auf schrägen Streben
		{ const V0 = 0.6, V1 = DU1 + 0.2, aus = 3.2; B.flaeche('blech', oh.P(hofU(V1), 4.55, 0.02), oh.P(hofU(V0), 4.55, 0.02), oh.P(hofU(V0), 3.95, aus), oh.P(hofU(V1), 3.95, aus), '#a8564a', [-M[0] * 0.2, 1, -M[1] * 0.2]);
			B.flaeche('blech', oh.P(hofU(V1), 4.48, 0.02), oh.P(hofU(V0), 4.48, 0.02), oh.P(hofU(V0), 3.88, aus), oh.P(hofU(V1), 3.88, aus), '#b9b4aa', [M[0] * 0.2, -1, M[1] * 0.2]);
			B.balken('holz', oh.P(hofU(V1), 3.86, aus - 0.1), oh.P(hofU(V0), 3.86, aus - 0.1), 0.14, 0.18, '#3f3027');
			for (let u = 1; u <= V1; u += 2.75) { B.balken('holz', oh.P(hofU(u), 2.5, 0.06), oh.P(hofU(u), 3.84, aus - 0.2), 0.12, 0.12, '#3f3027'); B.balken('holz', oh.P(hofU(u), 4.4, 0.05), oh.P(hofU(u), 3.84, aus - 0.1), 0.1, 0.14, '#3f3027'); } }
		// Durchgang innen: Backsteinwände, Balkendecke; am Gartenende sieht man ins Grüne
		for (const [u, s] of [[DU0, 1], [DU1, -1]]) { const a = ost(u, 0), bq = ost(u, OB), w = new Wand(B, a[0], a[1], bq[0], bq[1], 0, [E[0] * s, E[1] * s]); w.recht('backstein', 0, OB, 0.7, dH, '#e9d6cc'); w.recht('stein', 0, OB, -0.5, 0.7, '#ffffff'); }
		B.flaeche('holz', [...ost(DU0, 0).slice(0, 1), dH, ost(DU0, 0)[1]], [ost(DU1, 0)[0], dH, ost(DU1, 0)[1]], [ost(DU1, OB)[0], dH, ost(DU1, OB)[1]], [ost(DU0, OB)[0], dH, ost(DU0, OB)[1]], '#5a4838', [0, -1, 0]);
		for (let w = 1; w < OB; w += 1.6) B.balken('holz', [ost(DU0, w)[0], dH - 0.12, ost(DU0, w)[1]], [ost(DU1, w)[0], dH - 0.12, ost(DU1, w)[1]], 0.2, 0.24, '#3f3027');
		// Gartenseite der Scheune: Naturstein, kleine Fenster, Stalltür
		for (const u of [3, 7.5, 12, 24]) og.fenster(u, 1.9, 0.6, 0.7, { rahmen: '#6a4a3a', spr: [1, 1], bogen: 0.1, fasche: { mat: 'backstein', b: 0.12 }, bank: 0 });
		og.tuer(14.6, 1.0, 2.0, { y: 0.8, mat: 'holz', farbe: '#5d4a3a', rahmen: '#3a2c22' });

		// Südflügel: Fachwerk-Wohnhaus mit Gaube; im Ostteil die Remise (offene Durchfahrt, hinten ein Brettertor)
		const SX0 = 8.9, SX1 = 23.6, SZ0 = -51.5, SZ1 = -44.6, sl = SX1 - SX0, sb = SZ1 - SZ0, RX0 = 16.0, RX1 = 21.6, rH = 3.8, su = x => SX1 - x;
		const Sh = haus(B, { x: (SX0 + SX1) / 2, z: (SZ0 + SZ1) / 2, l: sl, b: sb, dreh: 0, y: 0, tr: 5.6, fi: 9.2, tief: 0.9, mat: { s0: 'backstein', s1: 'backstein', v0: 'backstein', v1: 'backstein' }, farbe: '#f6e6de',
			loecher: { s0: [[[su(RX1), -0.4], [su(RX0), -0.4], [su(RX0), rH], [su(RX1), rH]]] }, dach: { farbe: '#fff0e6', ue: 0.35, ug: 0.25, unter: '#5a4a3c', kante: '#4a3a30' },
			sperre: [[-sl / 2, RX0 - (SX0 + SX1) / 2, -sb / 2, sb / 2], [RX1 - (SX0 + SX1) / 2, sl / 2, -sb / 2, sb / 2], [-sl / 2, sl / 2, sb / 2 - 0.4, sb / 2]] });
		const sh = Sh.W.s0;
		sh.recht('fachwerk', 0, sh.l, 2.95, 5.6, '#ffffff', 0.02); sh.recht('farbe', su(RX1) - 0.2, su(RX0) + 0.2, rH, rH + 0.32, '#2b221b', 0.05);
		for (const u of [su(18.8), su(14.0), su(11.6)]) sh.fenster(u, 3.6, 0.95, 1.2, { rahmen: '#f4f2ec', spr: [1, 2] });
		gaube(B, Sh, -1, -3.0, 2.6, 2.3, 1.7, { mat: 'fachwerk', farbe: '#ffffff', spr: [3, 1], rahmen: '#f4f2ec', licht: true });
		// Remise innen
		for (const [x, s] of [[RX0, 1], [RX1, -1]]) { const w = new Wand(B, x, SZ0, x, SZ1, 0, [s, 0]); w.recht('backstein', 0, sb, -0.4, rH, '#e2cfc4'); }
		{ const w = new Wand(B, RX0, SZ1 - 0.4, RX1, SZ1 - 0.4, 0, [0, -1]); w.tor(0, RX1 - RX0, 0, rH - 0.1, { farbe: '#6a5646', rahmen: '#3a2c22', fluegel: 2 }); }
		B.flaeche('holz', [RX0, rH, SZ0], [RX1, rH, SZ0], [RX1, rH, SZ1], [RX0, rH, SZ1], '#5a4838', [0, -1, 0]); for (let z = SZ0 + 0.8; z < SZ1; z += 1.5) B.balken('holz', [RX0, rH - 0.12, z], [RX1, rH - 0.12, z], 0.2, 0.22, '#3f3027');
	}

	// ---------- Dinge auf dem Hof: Töpfe, Regentonne, Leiter, Schubkarre, Wagenräder ----------
	baueHofDinge() {
		const B = this.B;
		for (const [x, z, f] of [[10.0, -68.6, '#d05a8a'], [10.9, -69.4, '#e8d44a'], [9.7, -66.2, null]]) { topf(B, x, z, 0, 0.26, 0.4, '#4c8a3c', f); B.sperren.kreis(x, z, 0.24, { zaun: true, top: 0.8, oben: 0.8 }); }
		// alte Wagenräder und Geräte an der Nordwand
		for (const u of [20.6, 22.0]) { const p = nord(u, 7.2); B.ring('holz', [p[0], 0.55, p[1]], [N[0], 0.25, N[1]], 0.5, 0.09, '#5a4636'); for (let k = 0; k < 4; k++) { const w = k * Math.PI / 4; B.balken('holz', [p[0] - D[0] * Math.cos(w) * 0.5, 0.55 - Math.sin(w) * 0.5, p[1] - D[1] * Math.cos(w) * 0.5], [p[0] + D[0] * Math.cos(w) * 0.5, 0.55 + Math.sin(w) * 0.5, p[1] + D[1] * Math.cos(w) * 0.5], 0.04, 0.04, '#5a4636'); } }
		// Leiter an der Remisenwand, Regentonne an der Scheune, Schubkarre
		B.balken('holz', [15.5, 0, -51.2], [15.5, 3.0, -51.42], 0.05, 0.05, '#8a7a5a'); B.balken('holz', [15.0, 0, -51.2], [15.0, 3.0, -51.42], 0.05, 0.05, '#8a7a5a'); for (let k = 1; k < 9; k++) B.balken('holz', [15.0, k * 0.33, -51.2 - k * 0.024], [15.5, k * 0.33, -51.2 - k * 0.024], 0.035, 0.035, '#8a7a5a');
		{ const p = ost(15.6, -0.5); B.zyl('farbe', p[0], p[1], 0, 0.36, 0.4, 0.95, 12, '#3d5a48', { oben: '#2c3a3a', sperre: { zaun: true, top: 1.0, oben: 1.0 } }); }
		{ const p = ost(0.9, -1.4); B.kasten('farbe', p[0], p[1], 0.3, 0.9, 0.6, 0.3, 70, '#4a6a52', { deckel: 0, sperre: { zaun: true, top: 0.7, oben: 0.7 } }); B.ring('farbe', [p[0] + 0.5, 0.2, p[1] - 0.2], [1, 0, 0.3], 0.1, 0.2, '#1b1b1c'); for (const s of [-0.25, 0.25]) B.balken('holz', [p[0] - 0.3, 0.5, p[1] + s], [p[0] - 1.1, 0.62, p[1] + s + 0.3], 0.04, 0.04, '#6a5a48'); }
		// Grasbüschel am Mauerfuß (das Pflaster ist an den Rändern stärker bewachsen)
		const r = zufall(5); for (let i = 0; i < 46; i++) { const t = r(), p = t < 0.3 ? [9.2 + r() * 0.5, -70 + r() * 10] : t < 0.6 ? nord(2 + r() * 16, 7.3 + r() * 0.5) : t < 0.8 ? [10 + r() * 5, -51.9 - r() * 0.4] : ost(3 + r() * 13, -0.3 - r() * 0.5); klumpen(B, p[0], 0.06, p[1], 0.16 + r() * 0.14, 0.1, 0.16 + r() * 0.12, '#4a7a32', '#86b04e', i, 0, 0.35); }
	}

	// ---------- Mauern: Stützmauer mit Betonabdeckung am Vorplatz, sehr hohe Natursteinmauer mit Steintreppe, Grenzmauern ----------
	baueMauern() {
		const B = this.B, nv = niveau;
		// Mauerstück von a nach b: Unterkante folgt der tieferen Seite, Oberkante bei yOben; d = Dicke; deckel = Abdeckung (Farbe)
		const mauer = (a, bq, yUnten, yOben, d, mat, farbe, o = {}) => {
			const l = Math.hypot(bq[0] - a[0], bq[1] - a[1]), dreh = Math.atan2(-(bq[1] - a[1]), bq[0] - a[0]) / GRAD, m = [(a[0] + bq[0]) / 2, (a[1] + bq[1]) / 2];
			B.kasten(mat, m[0], m[1], yUnten, l, d, yOben - yUnten, dreh, farbe, { sperre: o.sperre === 0 ? 0 : { zaun: true, top: yOben + (o.deckel ? 0.08 : 0), oben: yOben + (o.deckel ? 0.08 : 0), mauer: 1 } });
			if (o.deckel) B.kasten('beton', m[0], m[1], yOben, l + 0.06, d + 0.16, 0.08, dreh, o.deckel, { unten: 1 });
		};
		// Stützmauern beidseits des abgesenkten Vorplatzes: breite Betonabdeckung in Hüfthöhe (hier liegt der Kater gern, Fotos 02/03)
		for (const u of [DU0 - 0.65, DU1 + 0.65]) mauer(ost(u, OB + 0.05), ost(u, OB + 4.3), -0.2, 1.0, 0.6, 'stein', '#ffffff', { deckel: '#cfcabb' });
		this.kappe = [ost(DU0 - 0.65, OB + 0.6), ost(DU0 - 0.65, OB + 3.9)];
		for (const [t, f] of [[0.25, '#f2f0ea'], [0.55, '#8a5ad0'], [0.9, null]]) { const p = ost(DU0 - 0.65, OB + 0.4 + t * 3.6); topf(B, p[0], p[1], 1.08, 0.17, 0.26, '#4c8a3c', f); }
		// sehr hohe Natursteinmauer (gelblicher Kalkstein): von der Rasenebene gesehen gut 2,2 m, oben 0,5 m Brüstung; Lücke für die Treppe
		const HM = [[mauerX(-66.2), -66.2], [mauerX(-58.4), -58.4], [mauerX(-57.0), -57.0], [43.9, -44.8], [43.85, -43.4]];
		for (const [i, j] of [[0, 1], [2, 3], [3, 4]]) { const a = HM[i], bq = HM[j], yo = Math.max(oben(a[0] + 0.5, a[1]), oben(bq[0] + 0.5, bq[1])) + 0.55; mauer([a[0] + 0.25, a[1]], [bq[0] + 0.25, bq[1]], 0.2, yo, 0.55, 'stein', '#ffffff', {}); B.kasten('stein', (a[0] + bq[0]) / 2 + 0.25, (a[1] + bq[1]) / 2, yo, Math.hypot(bq[0] - a[0], bq[1] - a[1]) + 0.1, 0.66, 0.1, Math.atan2(-(bq[1] - a[1]), bq[0] - a[0]) / GRAD, '#d9d2c0'); }
		// Spalierrosen an Drähten vor der Mauer (Rasenseite): Pfosten, Drähte, Ranken
		{ const a = HM[2], bq = HM[3], r = zufall(8); for (let k = 0; k <= 4; k++) { const z = a[1] + (bq[1] - a[1]) * k / 4, x = mauerX(z) - 0.12; B.balken('farbe', [x, 0.8, z], [x, 2.7, z], 0.04, 0.04, '#9aa0a2'); } for (const y of [1.3, 1.9, 2.5]) B.balken('farbe', [mauerX(a[1]) - 0.12, y, a[1]], [mauerX(bq[1]) - 0.12, y, bq[1]], 0.01, 0.01, '#b9bcbe');
			for (let k = 0; k < 6; k++) { const z = a[1] + 1 + k * 1.9, x = mauerX(z) - 0.14; for (let q = 0; q < 5; q++) B.balken('farbe', [x, 0.8, z], [x, 1.2 + r() * 1.4, z + (r() - 0.5) * 2.4], 0.018, 0.018, '#6a5a3a'); for (let q = 0; q < 5; q++) klumpen(B, x - 0.03, 1.2 + r() * 1.4, z + (r() - 0.5) * 2.0, 0.22, 0.2, 0.3, '#3a6a30', '#7aa84a', k * 7 + q, 0, 0.3); if (k % 2) for (let q = 0; q < 4; q++) klumpen(B, x - 0.08, 1.4 + r() * 1.2, z + (r() - 0.5) * 1.8, 0.06, 0.06, 0.06, '#d8486a', '#f2a0b0', q, 0, 0); } }
		// Steintreppe in der Mauer: neun Stufen, Wangen aus Naturstein
		const n = 9, tb = (TR.x1 - TR.x0) / n, zm = (TR.z0 + TR.z1) / 2, yo = oben(TR.x1, zm);
		for (let i = 0; i < n; i++) B.kasten('stein', TR.x0 + (i + 0.5) * tb, zm, 0.5, tb, TR.z1 - TR.z0, 0.3 + (yo - 0.8) * (i + 1) / n, 0, '#e2dcc8', { matOben: 'stein', oben: '#cfc8b4' });
		for (const z of [TR.z0 - 0.22, TR.z1 + 0.22]) { mauer([TR.x0 + 0.4, z], [TR.x1 + 0.3, z], 0.3, yo + 0.55, 0.4, 'stein', '#ffffff', {}); }
		// Grenzmauern des Grundstücks: Süden (Naturstein), Norden zum Nachbargarten (Naturstein, oben Holzzaun), Gassenseite (Backstein)
		const grenze = (pts, h, mat, farbe = '#ffffff', tiefer = 0.6) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], bq = pts[i + 1], g = Math.min(nv(a[0], a[1]), nv(bq[0], bq[1])), go = Math.max(nv(a[0], a[1]), nv(bq[0], bq[1])); mauer(a, bq, g - tiefer, go + h, 0.4, mat, farbe, {}); } };
		grenze([[29.9, -43.7], [43.8, -43.4]], 1.9, 'stein'); grenze([[44.1, -42.6], [52.5, -43.0], [58.5, -43.9], [77.6, -46.9], [78.8, -39.2], [88.8, -38.7], [99.3, -34.3], [130.8, -42.2]], 1.6, 'stein');
		grenze([[130.8, -42.2], [120.2, -69.3]], 1.5, 'backstein'); grenze([[120.2, -69.3], [113, -66.7], [109.2, -66.3], [108.5, -68.4], [103.5, -68.0], [81.5, -66.4], [52.4, -64.3], [49.1, -65.7]], 1.3, 'stein');
		grenze([[49.1, -65.7], [41.6, -72.8]], 1.6, 'stein'); grenze([[41.5, -72.9], [22.4, -86.2]], 2.0, 'backstein'); grenze([[22.3, -86.2], [16.3, -81.6], [13.6, -79.2]], 2.1, 'backstein', '#ffffff', 1.4);
		// Südgiebel-Vorgarten: niedrige Mauer mit Zaun
		grenze([[2.9, -44.3], [15.7, -38.9], [18.5, -44.4]], 0.9, 'stein');
	}

	// ---------- Garten: Rasenebene, oberer Nutzgarten, hohe Fichten, Beete ----------
	baueGarten(stufe) {
		const B = this.B, nv = niveau, klein = stufe === 'minimal' || stufe === 'niedrig', fein = klein ? 0 : 1, duenn = klein ? 2 : 1, r = zufall(1904);
		// Rasenebene: Trampolin-Ersatz gibt es nicht (keine Personen/Spielsachen nötig) – Wäscheleine, Gartenstühle, Buchskugel
		for (const [x, z, rr] of [[40.6, -50.5, 0.8], [38.4, -47.2, 0.6]]) { klumpen(B, x, 0.8 + rr * 0.8, z, rr, rr * 0.85, rr, '#2f5a2a', '#5f8f42', x, fein, 0.1); B.sperren.kreis(x, z, rr * 0.7, { zaun: true, top: 1e9, hecke: true }); }
		baum(B, 37.2, -55.5, 0.8, { h: 4.6, r: 2.2, f1: '#4a7a32', f2: '#8ab04e', fein, saat: 4, klumpen: 4 });
		// blaues Holz-Gartenhaus oben an der Mauer neben der Treppe (Foto 02: blaue Holzfassade)
		{ const gx = 48.6, gz = -61.6, y = oben(gx, gz) - 0.05; const G = haus(B, { x: gx, z: gz, l: 4.4, b: 3.4, dreh: 62, y, tr: 2.3, fi: 3.2, tief: 0.6, mat: 'holz', farbe: '#a4c8e6', dach: { mat: 'blech', farbe: '#b4c8d4', ue: 0.25, ug: 0.2, first: 0, unter: '#8fb4d4' } }); G.W.s1.tuer(2.2, 0.9, 1.9, { mat: 'holz', farbe: '#e8eef2', rahmen: '#f4f6f6' }); G.W.s1.fenster(3.6, 1.0, 0.6, 0.7, { rahmen: '#f4f6f6', spr: [1, 1] }); }
		// große Blaufichte gleich oben an der Mauer, hohe Fichten und Lebensbäume an der Nordgrenze (stehen z. T. schon im Nachbargarten)
		const hoch = [{ x: 52.2, z: -62.5, h: 13, r: 3.6, ton: 0.05, hell: 0.75 }];
		for (const [x, z, h, rr] of [[57.5, -67.6, 15, 3.4], [63, -69.2, 17, 3.8], [69, -69.6, 14, 3.2], [75.5, -70, 18, 4.0], [82, -70.2, 16, 3.6], [88.5, -70.6, 13, 3.2], [95, -71, 15, 3.4]]) hoch.push({ x, z, h, r: rr, ton: 0.3 + r() * 0.3, hell: 0.2 + r() * 0.3 });
		this.hoch = hoch; for (const t of hoch) B.sperren.kreis(t.x, t.z, 0.45, { zaun: true, top: 1e9, baum: true });
		for (const [x, z, h, rr] of [[100.5, -70.6, 9, 1.5], [103.4, -70.9, 10, 1.6]]) saeule(B, x, z, nv(x, z) - 0.2, h, rr, '#1f3a22', '#3b6238', x, fein);
		// Staudenbeet mit Trockenmauer am Westende (Narzissen, Tulpen, Kugel-Robinie, Baumstumpf – Foto 04), Rosenbeete, runde Formgehölze
		{ const bx = 53.5, bz = -55.2; const bp = [[50.2, -59.6], [58.6, -60.4], [59.6, -53.6], [51.4, -53.2]]; B.boden('erde', bp, nv, '#e9dccb', { y: 0.06, teil: 2 });
			for (let k = 0; k < 16; k++) { const t = k / 15, x = 51.4 + (59.6 - 51.4) * t, z = -53.2 - 0.4 * t; klumpen(B, x, nv(x, z) + 0.14, z, 0.3, 0.18, 0.22, '#b9ad8c', '#ded4b6', k * 3, 0, 0.25); }
			baum(B, bx, bz, nv(bx, bz), { h: 3.4, r: 1.5, f1: '#5a8a34', f2: '#a8c85a', fein, saat: 12, stammH: 1.9, klumpen: 3, aeste: 0 });
			B.zyl('holz', 55.6, -57.6, nv(55.6, -57.6), 0.42, 0.38, 0.3, 10, '#8a6a48', { oben: '#d9b88a' });
			for (let i = 0; i < (klein ? 10 : 22); i++) { const x = 50.8 + r() * 8, z = -59.6 + r() * 5.6, art = r(); staude(B, x, z, nv(x, z), 0.2 + r() * 0.2, 0.3 + r() * 0.3, '#3a6a30', '#7aa84a', art < 0.4 ? '#f2e27a' : art < 0.6 ? '#f6f2e6' : art < 0.72 ? '#d8303a' : null, i * 5, 5); } }
		for (const [x, z, rr] of [[56.5, -48.2, 0.95], [60.2, -47.4, 0.8], [64.4, -48.0, 1.05]]) { klumpen(B, x, nv(x, z) + rr * 0.85, z, rr, rr * 0.9, rr, '#2c5a28', '#6a9c44', x, fein, 0.07); B.sperren.kreis(x, z, rr * 0.75, { zaun: true, top: 1e9, hecke: true }); }
		for (let k = 0; k < 7; k++) { const x = 67.5 + k * 1.5, z = -48.6 + Math.sin(k) * 0.5; staude(B, x, z, nv(x, z), 0.42, 0.8, '#2f5a2a', '#5f8f42', k % 2 ? '#e8508a' : '#f2f0ea', k * 9 + 1, 8); }
		// Nutzgarten: Reihen auf offener Erde (Erdbeeren, Kartoffeln, Zwiebeln), dazwischen Trittwege
		for (let k = 0; k < 13; k++) {
			const z = -64.2 + k * 0.82 - (k > 6 ? 0 : 0), a = [62.5, z + (62.5 - 61.5) * -0.064], e = [88.6, z - 1.1 * (k < 4 ? 0.3 : 0)];
			if (k < 5) reihe(B, a[0], a[1], e[0], e[1], nv, 0.36 * duenn, 0.17 * (klein ? 1.3 : 1), 0.2, '#2f6a2c', '#5fa040', 40 + k, klein ? 0 : 0.5);                                 // Erdbeeren (mit roten Früchten)
			else if (k < 10) reihe(B, a[0], a[1], e[0], e[1], nv, 0.42 * duenn, 0.21 * (klein ? 1.3 : 1), 0.36, '#3a6a30', '#7aa84a', 60 + k);                                   // Kartoffeln
			else reihe(B, a[0], a[1], e[0], e[1], nv, 0.22 * duenn * (klein ? 1.5 : 1), 0.07, 0.34, '#4a7a3a', '#9ac070', 80 + k);                                             // Zwiebeln/Lauch
		}
		// grüne Regentonne/Wassertank am Beet, Gießkanne, Feuerstelle im Steinkreis südlich des Wegs, Gartenstuhl
		{ const x = 90.8, z = -63.2, y = nv(x, z); B.kasten('farbe', x, z, y, 0.9, 0.7, 1.25, 8, '#2f7a5a', { sperre: { zaun: true, top: y + 1.3, oben: y + 1.3 } }); }
		{ const x = 84.6, z = -47.2, y = nv(x, z); for (let k = 0; k < 12; k++) { const w = k / 12 * 6.2832; klumpen(B, x + Math.cos(w) * 1.1, y + 0.12, z + Math.sin(w) * 1.1, 0.22, 0.15, 0.18, '#8f8a7c', '#b9b3a2', k, 0, 0.25); } const ring = []; for (let k = 0; k < 10; k++) ring.push([x + Math.cos(k / 10 * 6.2832) * 0.95, z + Math.sin(k / 10 * 6.2832) * 0.95]); B.boden('kies', ring, nv, '#6a665e', { y: 0.05, teil: 2 }); for (let k = 0; k < 4; k++) B.balken('holz', [x - 0.4 + k * 0.1, y + 0.1, z - 0.3], [x + 0.3 - k * 0.1, y + 0.2 + k * 0.03, z + 0.35], 0.09, 0.09, '#3a2c22'); }
		// Zaun mit Tor zum Hühnergarten (Maschendraht an Holzpfosten)
		zaun(B, nv, [[ZAUN_X, -66.9], [ZAUN_X, -52.1]], { h: 1.5, art: 'draht', farbe: '#9aa0a2', pfosten: '#6a5a48', feld: 2.4 });
		zaun(B, nv, [[ZAUN_X, -50.3], [ZAUN_X + 0.6, -46.4], [78.6, -39.3]].slice(0, 2), { h: 1.5, art: 'draht', farbe: '#9aa0a2', pfosten: '#6a5a48', feld: 2.4 });
		zaun(B, nv, [[ZAUN_X + 0.6, -46.4], [89.5, -38.8]], { h: 1.5, art: 'draht', farbe: '#9aa0a2', pfosten: '#6a5a48', feld: 2.4 });
		{ const y = nv(ZAUN_X, -51.2); B.kasten('holz', ZAUN_X + 0.45, -51.95, y, 0.06, 0.9, 1.35, 60, '#7a6a55'); }   // offenes Gartentor
		// hohe Bäume als ein Gitter (Tannen-Form)
		const g = tannen(tannenForm(stufe === 'minimal' || stufe === 'niedrig' ? 4 : 9, stufe === 'minimal' || stufe === 'niedrig' ? 4 : 6), this.St.tanne, hoch.map(t => ({ ...t, y: nv(t.x, t.z) - 0.2 })), stufe === 'hoch' || stufe === 'ultra');
		g.name = 'badersleben-fichten'; this.gruppe.add(g);
	}

	// ---------- Hühnergarten mit Bauwagen und Hühnern ----------
	baueHuehner(stufe) {
		const B = this.B, nv = niveau;
		// Bauwagen: grüner Holzwagen auf vier Rädern, Tonnendach, Tür mit Trittstufe, Fenster mit Läden, Deichsel
		{ const x = 104.5, z = -49.2, y = nv(x, z), dreh = 14, a = dreh * GRAD, L = [Math.cos(a), -Math.sin(a)], Q = [Math.sin(a), Math.cos(a)], P = (u, v, h) => [x + L[0] * u + Q[0] * v, y + h, z + L[1] * u + Q[1] * v];
			B.kasten('holz', x, z, y + 0.62, 4.6, 2.2, 1.95, dreh, '#4f7a52', { deckel: 0, unten: '#3a3a36', sperre: { haus: true, oben: y + 3.2 } });
			for (let k = 0; k < 7; k++) { const w0 = Math.PI * k / 7, w1 = Math.PI * (k + 1) / 7; B.s('blech').vier(P(-2.4, -Math.cos(w0) * 1.2, 2.57 + Math.sin(w0) * 0.42), P(2.4, -Math.cos(w0) * 1.2, 2.57 + Math.sin(w0) * 0.42), P(2.4, -Math.cos(w1) * 1.2, 2.57 + Math.sin(w1) * 0.42), P(-2.4, -Math.cos(w1) * 1.2, 2.57 + Math.sin(w1) * 0.42), [0, k / 2], [6, k / 2], [6, (k + 1) / 2], [0, (k + 1) / 2], '#6a6e70', [0, 1, 0]); }
			for (const e of [-2.3, 2.3]) for (let k = 0; k < 7; k++) { const w0 = Math.PI * k / 7, w1 = Math.PI * (k + 1) / 7; B.s('holz').drei(P(e, 0, 2.57), P(e, -Math.cos(w0) * 1.1, 2.57 + Math.sin(w0) * 0.4), P(e, -Math.cos(w1) * 1.1, 2.57 + Math.sin(w1) * 0.4), [0, 0], [0.5, 0], [0.5, 0.2], '#4f7a52', [L[0] * e, 0, L[1] * e]); }
			const seite = new Wand(B, ...P(-2.3, 1.1, 0).filter((_, i) => i !== 1), ...P(2.3, 1.1, 0).filter((_, i) => i !== 1), y + 0.62, Q);
			seite.tuer(1.0, 0.8, 1.8, { mat: 'holz', farbe: '#3f6a44', rahmen: '#e6e2d0', glas: 0.3, felder: 1 }); seite.fenster(3.1, 0.75, 0.8, 0.7, { rahmen: '#e6e2d0', spr: [1, 1], laeden: '#3a5f3e' });
			for (const [u, v] of [[-1.5, 1.05], [1.5, 1.05], [-1.5, -1.05], [1.5, -1.05]]) { const p = P(u, v, 0.36); B.ring('farbe', p, [Q[0], 0, Q[1]], 0.2, 0.34, '#1e1e1f'); B.ring('farbe', [p[0] + Q[0] * 0.02 * Math.sign(v), p[1], p[2] + Q[1] * 0.02 * Math.sign(v)], [Q[0], 0, Q[1]], 0.06, 0.12, '#8a8e90'); }
			B.balken('farbe', P(-1.6, 0, 0.36), P(1.6, 0, 0.36), 0.08, 0.08, '#2b2b2b'); B.balken('farbe', P(2.3, 0, 0.6), P(3.9, 0, 0.3), 0.07, 0.07, '#2b2b2b'); B.kasten('holz', ...P(1.0, 1.45, 0).filter((_, i) => i !== 1), y + 0.2, 0.8, 0.5, 0.2, dreh, '#7a6a55'); }
		// Hühnerstall auf Stelzen mit Hühnerleiter, Tränke, Futtertrog
		{ const x = 114.5, z = -60.5, y = nv(x, z); haus(B, { x, z, l: 2.6, b: 1.8, dreh: 100, y: y + 0.6, tr: 1.2, fi: 1.75, tief: 0.02, mat: 'holz', farbe: '#8a6a48', dach: { mat: 'farbe', farbe: '#4a4d50', ue: 0.18, ug: 0.15, first: 0, rinne: 0, unter: '#6a5038' }, sperre: 0 });
			for (const [dx, dz] of [[-1, -0.7], [1, -0.7], [-1, 0.7], [1, 0.7]]) B.kasten('holz', x + dx, z + dz, y - 0.1, 0.09, 0.09, 0.72, 10, '#5d4329'); B.sperren.kasten(x, z, 1.3, 0.9, 100, { haus: true, oben: y + 2.5 }); B.balken('holz', [x + 0.2, y + 0.62, z + 0.9], [x + 0.6, y, z + 2.0], 0.3, 0.03, '#7a5a3c');
			B.zyl('farbe', 110.6, -54.2, nv(110.6, -54.2), 0.18, 0.14, 0.34, 8, '#b9bdbf'); B.kasten('holz', 108.2, -58.6, nv(108.2, -58.6), 1.0, 0.24, 0.16, 30, '#6b4e33'); }
		// Obstbäume im Hühnergarten
		for (const [x, z, h, rr] of [[100.5, -61.2, 5.2, 2.6], [112.5, -47.0, 5.8, 2.9], [121.5, -55.5, 4.8, 2.4], [98.2, -43.5, 4.4, 2.2]]) baum(B, x, z, nv(x, z), { h, r: rr, f1: '#3f6b2e', f2: '#86aa50', fein: 1, saat: x, klumpen: 4 });
		this.huehner = new Huehner(this, stufe);
	}
}

// Hühner: ein paar einfache Tiere, die im Hühnergarten scharren und picken (nur Schmuck; laufen nie aus ihrem Gehege)
class Huehner {
	constructor(hof, stufe) {
		this.hof = hof; const zahl = stufe === 'minimal' ? 3 : stufe === 'niedrig' ? 4 : 7, r = zufall(88); this.tiere = [];
		const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), geo = huhnForm();
		for (let i = 0; i < zahl; i++) { const m = new THREE.Mesh(geo, mat); m.castShadow = stufe === 'hoch' || stufe === 'ultra'; const t = { m, x: 100 + r() * 22, z: -64 + r() * 18, w: r() * 6.28, ziel: null, t: r() * 3, pick: 0, s: 0.9 + r() * 0.25 }; m.scale.setScalar(t.s); hof.gruppe.add(m); this.tiere.push(t); }
	}
	update(dt, d) {
		if (d > 160) return; const r = Math.random;
		for (const t of this.tiere) {
			t.t -= dt;
			if (t.t <= 0) { if (r() < 0.55) { t.ziel = [THREE.MathUtils.clamp(t.x + (r() - 0.5) * 7, 98, 124), THREE.MathUtils.clamp(t.z + (r() - 0.5) * 7, -65.5, -44.5)]; if (this.hof.B.sperren.pruefe(t.ziel[0], t.ziel[1], 0.5)) t.ziel = null; t.t = 2 + r() * 3; } else { t.ziel = null; t.pick = 1.2 + r() * 2; t.t = t.pick + r() * 2; } }
			if (t.ziel) { const dx = t.ziel[0] - t.x, dz = t.ziel[1] - t.z, l = Math.hypot(dx, dz); if (l < 0.15) t.ziel = null; else { const w = Math.atan2(dx, dz); t.w += Math.atan2(Math.sin(w - t.w), Math.cos(w - t.w)) * Math.min(1, dt * 6); const nx = t.x + Math.sin(t.w) * dt * 0.7, nz = t.z + Math.cos(t.w) * dt * 0.7; if (!this.hof.B.sperren.pruefe(nx, nz, 0.25)) { t.x = nx; t.z = nz; } else t.ziel = null; } }
			if (t.pick > 0) t.pick -= dt;
			t.m.position.set(t.x, niveau(t.x, t.z) + 0.02 + (t.ziel ? Math.abs(Math.sin(performance.now() * 0.012 + t.s * 9)) * 0.03 : 0), t.z); t.m.rotation.set(t.pick > 0 ? 0.55 + Math.sin(performance.now() * 0.014) * 0.4 : 0, t.w, 0);
		}
	}
}
function huhnForm() {
	const teile = [], f = (g, farbe, x, y, z) => { g.translate(x, y, z); const c = new THREE.Color(farbe), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); teile.push(g.toNonIndexed()); };
	const k = new THREE.SphereGeometry(0.15, 8, 6); k.scale(0.85, 0.9, 1.25); f(k, '#a8693c', 0, 0.27, 0);
	f(new THREE.SphereGeometry(0.075, 7, 5), '#b87a48', 0, 0.45, 0.17); f(new THREE.ConeGeometry(0.025, 0.07, 5).rotateX(Math.PI / 2), '#e0a030', 0, 0.44, 0.26); f(new THREE.BoxGeometry(0.02, 0.06, 0.07), '#c8282c', 0, 0.535, 0.17);
	const s = new THREE.ConeGeometry(0.09, 0.2, 6); s.rotateX(-0.9); f(s, '#7a4a2a', 0, 0.37, -0.2);
	for (const x of [-0.05, 0.05]) f(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 4), '#d9a030', x, 0.08, 0);
	const p = [], c = [], nn = []; for (const g of teile) { p.push(...g.attributes.position.array); c.push(...g.attributes.color.array); g.computeVertexNormals(); nn.push(...g.attributes.normal.array); }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); return g;
}
