// Fahrwerk (24.12.2026, Wunsch: „wo der Untergrund uneben ist auch wirklich springt und hüpft … große Sprünge … nicht so schnell vom Motorrad fallen“).
// Ersetzt senkrecht()/feder() aus untergrund.js für Autos und Motorräder: Der Aufbau ist ein starrer Körper (Höhe, Nicken, Wanken) auf einer Feder mit Dämpfer je Rad.
// Räder können nur drücken, nicht ziehen: Fällt der Boden schneller weg, als die Feder ausfährt, hebt das Rad ab – einzeln (Hüpfen über Bodenwellen) oder
// alle zusammen (Sprung über Kuppe, Rampe, Kante). In der Luft gilt nur die Schwerkraft, Höhe und Weite ergeben sich aus Tempo und Gelände.
// Rechnet in festen kleinen Schritten, kein Raycast: gebraucht werden nur die Bodenhöhen unter den Rädern.
import { G } from './untergrund.js';
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));

export const FAHRWERK = {
	K: 105,            // Federhärte je Masse (1/s²): Eigenfrequenz ca. 1,6 Hz; Sportwagen und Motorrad: Faktor hart
	D_EIN: 6.5,        // Dämpfung beim Einfedern (1/s)
	D_AUS: 10,         // … beim Ausfedern (größer: kein endloses Nachschwingen)
	WEG: 0.2,          // m: so weit federt ein Rad ein, dann schlägt es an
	ANSCHLAG: 1500,    // Härte des Anschlags
	REIFEN: 0.55,      // m Fahrstrecke: über so viel mittelt der Reifen kleine Kanten
	V_BODEN: 15,       // m/s: schneller hebt kein Boden das Fahrzeug (Schutz gegen Datenfehler)
	LUFT_AB: 0.045,    // s ohne Bodenkontakt, dann gilt es als Sprung (keine Reifenkräfte, Geräusch, Fluglage)
};
const W = FAHRWERK;

// Bodenwellen abseits fester Straßen: das Geländeraster hat nur alle 2,5 m einen Wert, kleine Wellen und Buckel fehlen darin. [Wellenhöhe, Buckelhöhe] in Metern je
// Belag-Code (untergrund.js B): Gelände, Asphalt, Kopf, Platten, Schotter, Feldweg, Plattenweg, Wiese, Acker, Grasweg. Langsam wiegt es nur, schnell hebt das Fahrzeug ab.
const WELLE = [[0.08, 0.18], [0, 0], [0.004, 0], [0, 0], [0.012, 0.025], [0.035, 0.07], [0.006, 0], [0.08, 0.18], [0.09, 0.2], [0.05, 0.11]];
export function bodenwelle(b, x, z) {
	const W2 = WELLE[b]; if (!W2 || !W2[0]) return 0;
	const w = 0.55 * Math.sin(x * 0.93 + z * 0.41) * Math.cos(z * 0.77 - x * 0.22) + 0.45 * Math.sin(x * 0.47 - z * 0.86 + 1.7);
	const k = Math.sin(x * 0.53 + z * 0.17 + 0.8 * Math.sin(z * 0.11)) * Math.sin(z * 0.49 - x * 0.13 + 0.9 * Math.sin(x * 0.09)), k2 = k * k; // einzelne Buckel, etwa alle 6 m einer
	return W2[0] * w + W2[1] * k2 * k2;
}

export function startFahrwerk(f) {
	f.luft = false; f.vy = 0; f.nickV = 0; f.wankV = 0; f.gAlt = null; f.gVel = null; f.luftZeit = 0; f.luftMax = 0; f.ohne = 0; f.lastV = f.lastH = 1; f.gyAlt = null;
	f.fedY = 0; f.fedV = 0; f.dynNick = f.dynWank = 0; f.rauY = f.rauNick = f.rauWank = 0;
}

// Einen Zeitschritt rechnen. raeder = [{ y (Boden), z (längs, vorn +), x (quer, links +) }], weg = gefahrene Strecke in diesem Schritt (m),
// o: { hart (Federfaktor), weg (Federweg in m, sonst W.WEG), ein (Motorrad: nur Nicken) , flug(h) (Lageregelung in der Luft, ändert f.nickV/f.wankV) }
// Rückgabe: null oder { art: 'start' } bzw. { art: 'landung', auf (Aufprall in m/s), zeit (Flugdauer s), nick, wank (Lage beim Aufsetzen), hoehe (größte Höhe über Grund) }
export function fahrwerk(f, dt, raeder, weg, o = {}) {
	const nR = raeder.length, einspur = !!o.ein;
	let gm = 0; for (const r of raeder) gm += r.y / nR;
	const neu = () => { // aufs Gelände stellen (frisch gesetzt, versetzt, Kachel nachgeladen)
		f.pos.y = gm; f.vy = f.nickV = f.wankV = 0; f.luft = false; f.luftZeit = f.ohne = f.luftMax = 0; f.gAlt = raeder.map(r => r.y); f.gVel = raeder.map(() => 0); f.lastV = f.lastH = 1; f.gyAlt = gm;
		return null;
	};
	if (!f.gAlt || f.gAlt.length !== nR || (f.gyAlt === null) || (!f.luft && (gm - f.pos.y > 6 || gm - f.pos.y < -80))) return neu();
	if (!f.luft && gm - f.gyAlt > 0.9 + weg * 0.8) return neu();       // Boden springt in einem Bild nach oben: Datenwechsel, kein Gelände (nach unten = Kante: abheben)
	f.gyAlt = gm;
	if (dt <= 0) return null;
	// Gewichtsanteil je Rad: Schwerpunkt im Ursprung, also vorn b/L, hinten a/L (dann ruht das Fahrzeug eben)
	let zv = 0, zh = 0, nv = 0, nh = 0; for (const r of raeder) if (r.z > 0) { zv += r.z; nv++; } else { zh -= r.z; nh++; }
	zv /= nv; zh /= nh; const L = zv + zh, sp2 = einspur ? 1 : raeder[0].x * raeder[0].x;
	const rho = zv * zh * 0.95, rr = sp2 * 0.8, hart = o.hart || 1, WEG = o.weg || W.WEG, K = W.K * hart, De = W.D_EIN * Math.sqrt(hart), Da = W.D_AUS * Math.sqrt(hart);
	// Bodenhöhe über die Reifenlänge gemittelt, daraus das Tempo, mit dem der Boden das Rad hebt oder wegfällt
	const mix = Math.min(1, weg / W.REIFEN + dt * 6), hub = Math.min(W.V_BODEN, 1.2 + 0.45 * weg / dt), ziel = [], von = f.gAlt, vb = f.gVel;
	for (let i = 0; i < nR; i++) { ziel[i] = von[i] + (raeder[i].y - von[i]) * mix; vb[i] = klemme((ziel[i] - von[i]) / dt, -40, hub); } // hub: so schnell hebt der Boden höchstens (steile Böschung bei 50 km/h: ca. 2,5 m hoher Satz, nicht aufs Hausdach)
	const n = Math.min(24, Math.max(1, Math.ceil(dt * 260))), h = dt / n; let ev = null, lv = 0, lh = 0;
	for (let k = 1; k <= n; k++) {
		let ay = -G, an = 0, aw = 0, kontakt = false; const sn = Math.sin(f.nick), sw = Math.sin(f.wank);
		for (let i = 0; i < nR; i++) {
			const r = raeder[i], w = (r.z > 0 ? zh / nv : zv / nh) / L, x = einspur ? 0 : r.x;
			const g = von[i] + (ziel[i] - von[i]) * k / n, c = f.pos.y + sn * r.z + sw * x, d = g - c, dv = vb[i] - (f.vy + f.nickV * r.z + f.wankV * x);
			let F = K * d + G + (dv > 0 ? De : Da) * dv;                             // Feder, Eigengewicht (Ruhelage d = 0), Dämpfer
			if (d < -G / K) F = 0;                                                    // Rad hängt frei
			else if (d > WEG) F += W.ANSCHLAG * (d - WEG) + 20 * Math.max(0, dv);
			F = klemme(F, 0, 900); if (F > 0) kontakt = true;
			if (r.z > 0) lv += F / nv; else lh += F / nh;
			ay += w * F; an += w * F * r.z / rho; if (!einspur) aw += w * F * x / rr;
		}
		f.vy += ay * h; f.nickV += an * h; f.wankV += aw * h;
		if (kontakt) {
			if (f.luft) { // aufgesetzt
				const auf = Math.max(0, Math.max(...vb) - f.vy + G * h);
				if (!ev || auf > ev.auf) ev = { art: 'landung', auf, zeit: f.luftZeit, nick: f.nick, wank: f.wank, hoehe: f.luftMax };
				f.luft = false;
			}
			f.ohne = 0; f.luftZeit = 0; f.luftMax = 0;
		} else {
			f.ohne += h; f.luftZeit += h; const gk = gm; f.luftMax = Math.max(f.luftMax, f.pos.y - gk);
			if (!f.luft && f.ohne > W.LUFT_AB) { f.luft = true; ev = ev || { art: 'start', auf: 0, vy: f.vy }; }
			if (f.luft && o.flug) o.flug(h);
		}
		f.pos.y += f.vy * h; f.nick += f.nickV * h; if (!einspur) f.wank += f.wankV * h; else f.wankV = 0;
		// harter Anschlag: tiefer als Federweg + 14 cm (Autos 0,34 m) taucht kein Rad ein (Stoß an dieser Ecke, leicht federnd)
		for (let i = 0; i < nR; i++) {
			const r = raeder[i], x = einspur ? 0 : r.x, g = von[i] + (ziel[i] - von[i]) * k / n, c = f.pos.y + Math.sin(f.nick) * r.z + Math.sin(f.wank) * x, t = g - c - WEG - 0.14; if (t <= 0) continue;
			const m = 1 / (1 + r.z * r.z / rho + (einspur ? 0 : x * x / rr)); f.pos.y += t * m; f.nick += t * m * r.z / rho; if (!einspur) f.wank += t * m * x / rr;
			const dv = vb[i] - (f.vy + f.nickV * r.z + f.wankV * x); if (dv > 0) { const J = dv * 1.1 * m; f.vy += J; f.nickV += J * r.z / rho; if (!einspur) f.wankV += J * x / rr; }
		}
		{ const g = kontakt ? 2.6 : 6; f.nickV = klemme(f.nickV, -g, g); } f.wankV = klemme(f.wankV, -3, 3); f.vy = Math.min(f.vy, kontakt ? hub : 22);
	}
	f.gAlt = ziel;
	// Radlast (1 = normal): weniger Last = weniger Halt, in der Luft keiner. Für die Reifenkräfte im nächsten Bild.
	const kl = Math.min(1, dt * 25), q = v => klemme(v / n / G, 0, 1.25); f.lastV += (q(lv) - f.lastV) * kl; f.lastH += (q(lh) - f.lastH) * kl;
	return ev;
}
