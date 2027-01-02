// Fußgänger: Strecken und Gang (02.01.2027, Wunsch: „gechillter und etwas weitere Strecken … laufen einfach ein paar 100 Meter, drehen wieder um“).
// Vorher lief jeder auf genau einem Wegstück der Kacheldaten hin und her. Die Stücke sind an Kreuzungen und Kachelgrenzen zerschnitten (Wohnstraßen im
// Mittel 2 m lang), daher das hektische Umdrehen. Jetzt:
//   Strecke   Wegstücke werden über ihre gemeinsamen Endpunkte zu 180–450 m verkettet (immer möglichst geradeaus), auf den Gehweg versetzt und die
//             Ecken weich gerundet. Wo Haus, Mauer, Baum oder Parkauto im Weg steht, weicht die Linie seitlich aus; geht das nicht, endet die Strecke dort.
//   Gang      Ort und Blick folgen nur aus der Uhrzeit (Date.now()) und den Kartendaten: Alle Mitspieler sehen dieselben Leute an derselben Stelle,
//             ohne Netzverkehr. Am Ende: stehen bleiben, in Ruhe umdrehen, zurück.
// Reine Rechnung ohne three.js, prüfbar mit node (werkzeug/teste_fussgaenger.mjs). Gezeichnet wird in leben.js.
const GEWICHT = { pedestrian: 4, living_street: 1.6, residential: 1.2, tertiary: 1, secondary: 1, primary: 0.9, unclassified: 0.8, footway: 0.8, path: 0.5 };
const WEITER = { ...GEWICHT, service: 0.2, track: 0.2, cycleway: 0.3 };            // hier darf eine Strecke weitergehen, aber nicht beginnen
const NURFUSS = new Set(['footway', 'path', 'cycleway', 'pedestrian', 'track']);
const SEITLICH = [0, -0.45, 0.45, -0.9, 0.9, -1.35, 1.35, -1.9];                  // m quer zur Strecke, minus = zur Straße hin
export const SCHRITT = 0.66, WENDE = 2.3;                                          // Schrittlänge in m · Dauer des Umdrehens in s
const kachelNr = (i, j) => (i + 512) * 1024 + (j + 512);

export function wuerfel(a, b, c) { // fester Zufall je Kachel und Person: bei allen gleich
	let h = (Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c | 0) + 11, 2147483647)) >>> 0;
	return () => { h = (h + 0x6d2b79f5) >>> 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const schluessel = (x, z) => Math.round(x * 10) + ',' + Math.round(z * 10);
const laenge = p => { let l = 0; for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return l; };
const sanft = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

export class Strecken {
	// daten = Map Kachelnummer → { wege } (ORTSDATEN) · K = Kachelgröße · fertig(i, j) = Kachel geladen? · blockiert(x, z, r)
	constructor({ daten, K = 250, fertig, blockiert }) { this.daten = daten; this.K = K; this.fertig = fertig; this.blockiert = blockiert; this.knoten = new Map(); this.leute = new Map(); this.bau = null; }

	// Verzeichnis einer Kachel: Punkt → Wegstücke, die dort anfangen, enden oder vorbeikommen
	_knoten(i, j) {
		const n = kachelNr(i, j), d = this.daten.get(n); let k = this.knoten.get(n);
		if (k && k.von === d) return k.m;
		const m = new Map();
		for (const w of d?.wege || []) { if (!(w.k in WEITER) || w.br || w.tun) continue; for (let q = 0; q < w.p.length; q += 2) { const s = schluessel(w.p[q], w.p[q + 1]); let l = m.get(s); if (!l) m.set(s, l = []); l.push([w, q]); } }
		this.knoten.set(n, { von: d, m }); return m;
	}
	// Fortsetzung am Punkt (x, z), ankommend in Richtung (rx, rz): [Punkte danach, Breite, nur Fuß] · null = Ende · undefined = Nachbarkachel noch nicht da
	_weiter(x, z, rx, rz, benutzt) {
		const K = this.K, kacheln = new Set(); let best = null, wert = 1e9;
		for (const a of [-0.06, 0.06]) for (const b of [-0.06, 0.06]) kacheln.add(Math.floor((x + a) / K) + ',' + Math.floor((z + b) / K));
		for (const s of kacheln) {
			const [i, j] = s.split(',').map(Number); if (!this.fertig(i, j)) return undefined;
			for (const [w, q] of this._knoten(i, j).get(schluessel(x, z)) || []) {
				for (const vor of [2, -2]) {
					let e = q + vor; while (e >= 0 && e < w.p.length && Math.hypot(w.p[e] - x, w.p[e + 1] - z) < 0.3) e += vor; // winzige Anfangsstücke überspringen
					if (e < 0 || e >= w.p.length) continue;
					const id = w.p[0] + '/' + w.p[1] + '/' + w.p[w.p.length - 2] + '/' + w.p[w.p.length - 1]; if (benutzt.has(id)) continue;
					const dx = w.p[e] - x, dz = w.p[e + 1] - z, l = Math.hypot(dx, dz), grad = Math.acos(Math.max(-1, Math.min(1, (dx * rx + dz * rz) / l))) * 57.3; if (grad > 100) continue;
					const c = grad + (1.3 - Math.min(1.3, WEITER[w.k])) * 45; if (c >= wert - 0.01) continue;
					const p = []; for (let k = q; k >= 0 && k < w.p.length; k += vor) p.push([w.p[k], w.p[k + 1]]);
					wert = c; best = { p, b: w.b || 5.5, fuss: NURFUSS.has(w.k), id };
				}
			}
		}
		return best;
	}
	// Strecke der Person nr in Kachel (i, j): { m: [[x, z, Versatz], …] } · null = hier keine · undefined = später noch einmal
	_linie(i, j, nr) {
		const d = this.daten.get(kachelNr(i, j)); if (!d) return null;
		const W = wuerfel(i, j, nr), wahl = []; let summe = 0;
		for (const w of d.wege) { if (!(w.k in GEWICHT) || w.br || w.tun) continue; const l = laenge(w.p); if (l < 14) continue; summe += l * GEWICHT[w.k]; wahl.push([w, summe]); }
		if (!wahl.length) return null;
		const wurf = W() * summe, w = wahl.find(q => q[1] >= wurf)[0], seite = W() < 0.5 ? 1 : -1, ziel = 180 + W() * 270, tempo = 0.95 + W() * 0.33, versatz = W(), pause = 4 + W() * 6, rang = W();
		const benutzt = new Set([w.p[0] + '/' + w.p[1] + '/' + w.p[w.p.length - 2] + '/' + w.p[w.p.length - 1]]), fuss = NURFUSS.has(w.k);
		let punkte = []; for (let k = 0; k < w.p.length; k += 2) punkte.push([w.p[k], w.p[k + 1], w.b || 5.5, fuss]);
		let l = laenge(w.p);
		for (const ende of [1, 0]) { // erst nach vorn, dann nach hinten verlängern
			const grenze = ende ? ziel * 0.62 + l * 0.38 : ziel;
			for (let n = 0; n < 60 && l < grenze; n++) {
				const a = punkte[punkte.length - 1]; let b = null; for (let k = punkte.length - 2; k >= 0 && !b; k--) if (Math.hypot(punkte[k][0] - a[0], punkte[k][1] - a[1]) > 1.5) b = punkte[k];
				b ||= punkte[0]; const r = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, v = this._weiter(a[0], a[1], (a[0] - b[0]) / r, (a[1] - b[1]) / r, benutzt);
				if (v === undefined) return undefined; if (!v) break;
				benutzt.add(v.id); for (const q of v.p.slice(1)) { const z = punkte[punkte.length - 1]; l += Math.hypot(q[0] - z[0], q[1] - z[1]); punkte.push([q[0], q[1], v.b, v.fuss]); }
			}
			punkte.reverse();
		}
		if (l < 60) return null;
		// Alle Meter ein Punkt auf der Straßenmitte, dann quer auf den Gehweg
		let mitte = abtasten(punkte, 1); if (mitte.length > ziel + 1) mitte = mitte.slice(0, Math.floor(ziel) + 1);
		const N = mitte.length, ab = mitte.map(q => q[3] ? Math.min(0.5, q[2] * 0.2) : q[2] / 2 + 1.35), richt = glaette(mitte.map((_, k) => { const a = mitte[Math.max(0, k - 2)], b = mitte[Math.min(N - 1, k + 2)], r = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / r, (b[1] - a[1]) / r]; }), 3);
		const abw = glaette(ab.map(v => [v, 0]), 8); let aus = [];
		for (let k = 0; k < N; k++) {
			const r = Math.hypot(richt[k][0], richt[k][1]) || 1, dx = richt[k][0] / r, dz = richt[k][1] / r, q = [mitte[k][0] - dz * abw[k][0] * seite, mitte[k][1] + dx * abw[k][0] * seite], v = aus[aus.length - 1];
			if (v && (q[0] - v[0]) * dx + (q[1] - v[1]) * dz < 0.15) continue; // Innenkurve: kein Rückwärtsstück
			aus.push(q);
		}
		aus = abtasten(glaette(aus, 7), 1);
		return aus.length < 60 ? null : { m: aus, seite, tempo, versatz, pause, rang, W };
	}
	// Seitliches Ausweichen vor Haus, Mauer, Baum, Parkauto. Läuft in Häppchen (yield), damit kein Bild stockt.
	*_frei(L) {
		const m = L.m, N = m.length, quer = [], geht = []; let n = 0;
		const ort = (k, s) => { const a = m[Math.max(0, k - 1)], b = m[Math.min(N - 1, k + 1)], r = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [m[k][0] - (b[1] - a[1]) / r * s * L.seite, m[k][1] + (b[0] - a[0]) / r * s * L.seite]; };
		for (let k = 0; k < N; k++) {
			const vor = quer.length ? quer[k - 1] : 0, wahl = vor === null ? SEITLICH : [vor, ...SEITLICH.filter(s => s !== vor).sort((a, b) => Math.abs(a - vor) - Math.abs(b - vor) || a - b)]; let q = null;
			if (vor && !this.blockiert(...ort(k, 0), 0.42) && !this.blockiert(...ort(Math.min(N - 1, k + 2), 0), 0.42)) q = 0; // zurück auf die Linie, sobald frei
			if (q === null) for (const s of wahl) {
				if (++n % 24 === 0) yield; const p = ort(k, s); if (this.blockiert(p[0], p[1], 0.42)) continue;
				if (k && vor !== null && Math.abs(s - vor) > 0.5) { const v = ort(k - 1, vor); let zu = false; for (const f of [0.25, 0.5, 0.75]) zu ||= !!this.blockiert(v[0] + (p[0] - v[0]) * f, v[1] + (p[1] - v[1]) * f, 0.2); if (zu) continue; } // nicht durch die Ecke hinüber
				q = s; break;
			}
			quer.push(q); geht.push(q !== null);
		}
		// längstes zusammenhängend freies Stück
		let a = 0, von = 0, bis = 0; for (let k = 0; k <= N; k++) if (k === N || !geht[k]) { if (k - a > bis - von) { von = a; bis = k; } a = k + 1; }
		if (bis - von < 60) return null;
		// Ausweichen beginnt schon 2 m vorher und endet 2 m danach, dann weich gerundet. Streift die Rundung doch etwas, gilt dort der geprüfte Wert
		const M = bis - von, breit = []; for (let k = 0; k < M; k++) { let w = quer[von + k]; for (let d = -2; d <= 2; d++) { const q = quer[von + k + d]; if (k + d >= 0 && k + d < M && Math.abs(q) > Math.abs(w)) w = q; } if (w !== quer[von + k]) { if (++n % 24 === 0) yield; if (this.blockiert(...ort(von + k, w), 0.3)) w = quer[von + k]; } breit.push(w); }
		const weich = glaette(breit.map(v => [v, 0]), 2).map(v => v[0]), linie = [];
		for (let k = 0; k < M; k++) { if (++n % 24 === 0) yield; let p = ort(von + k, weich[k]); if (weich[k] !== quer[von + k] && this.blockiert(p[0], p[1], 0.28)) p = ort(von + k, quer[von + k]); linie.push(p); }
		const fertig = abtasten(linie, 1); // Schlussprobe: längstes Stück, das nirgends anstößt
		a = 0; von = 0; bis = 0; for (let k = 0; k <= fertig.length; k++) { if (++n % 24 === 0) yield; if (k === fertig.length || this.blockiert(fertig[k][0], fertig[k][1], 0.12)) { if (k - a > bis - von) { von = a; bis = k; } a = k + 1; } }
		if (bis - von < 60) return null;
		L.p = fertig.slice(von, bis);
		// Blickrichtung je Punkt, über gut 3 m gemittelt: kleine Seitenschritte an Ecken und Parkautos drehen den Kopf nicht ruckartig mit
		{ const P = L.p, E = P.length - 1, roh = P.map((_, k) => { const a = P[Math.max(0, k - 2)], b = P[Math.min(E, k + 2)], r = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / r, (b[1] - a[1]) / r]; }); L.r = glaette(roh, 3); }
		// Umlaufzeit gerundet: Alle Rechner teilen dieselbe Uhrzeit durch dieselbe Zahl, sonst liefen die Leute auseinander
		L.l = L.p.length - 1; L.rampe = 0.9; L.hin = Math.round((L.l / L.tempo + L.rampe) * 10) / 10; L.halt = Math.round((L.pause + WENDE) * 10) / 10; L.umlauf = Math.round((L.hin + L.halt) * 20) / 10;
		return L;
	}
	// Ein Häppchen Arbeit: baut die Leute der genannten Kacheln [[i, j], …] (nach Entfernung sortiert). ms = Zeit, die das höchstens dauern darf
	arbeite(kacheln, ms = 1) {
		const ab = performance.now();
		while (performance.now() - ab < ms) {
			if (!this.bau) {
				let auftrag = null;
				for (const [i, j] of kacheln) {
					const n = kachelNr(i, j); let e = this.leute.get(n); if (!e) this.leute.set(n, e = { i, j, zahl: this.zahl(i, j), nr: 0, da: [], warte: 0 });
					if (e.nr < e.zahl && ab >= e.warte) { auftrag = e; break; }
				}
				if (!auftrag) return false;
				const L = this._linie(auftrag.i, auftrag.j, auftrag.nr);
				if (L === undefined) { auftrag.warte = ab + 1500; continue; }   // Nachbarkachel fehlt noch: später
				auftrag.nr++; if (!L) continue;
				this.bau = { e: auftrag, L, g: this._frei(L) };
			}
			const s = this.bau.g.next(); if (s.done) { if (s.value) this.bau.e.da.push(s.value); this.bau = null; }
		}
		return true;
	}
	zahl(i, j) { // Leute je Kachel nach Länge der Ortsstraßen; Fußgängerzonen mehr
		let s = 0; for (const w of this.daten.get(kachelNr(i, j))?.wege || []) if (w.k in GEWICHT && !w.br && !w.tun) s += laenge(w.p) * GEWICHT[w.k];
		return Math.min(36, Math.round(s / 45));
	}
	// Alles vergessen, was weiter als weit (m) weg ist
	vergiss(x, z, weit) { const K = this.K; for (const [n, e] of this.leute) if (Math.hypot((e.i + 0.5) * K - x, (e.j + 0.5) * K - z) > weit && this.bau?.e !== e) { this.leute.delete(n); } for (const [n] of this.knoten) { const i = Math.floor(n / 1024) - 512, j = n % 1024 - 512; if (Math.hypot((i + 0.5) * K - x, (j + 0.5) * K - z) > weit + 500) this.knoten.delete(n); } }
	*alle() { for (const e of this.leute.values()) yield* e.da; }
}

// Wo ist die Person zur Zeit t (Sekunden)? Schreibt nach aus: x, z, yaw, s (Weg, für die Beine), gang 0 … 1 (wie stark die Beine schwingen)
export function stellung(L, t, aus) {
	let u = ((t + L.versatz * L.umlauf) % L.umlauf + L.umlauf) % L.umlauf; const halb = L.umlauf / 2, rueck = u >= halb; if (rueck) u -= halb;
	const a = L.rampe, v = L.l / (L.hin - a); let s, gang;
	if (u >= L.hin) { s = L.l; gang = 0; }
	else if (u < a) { s = v * u * u / (2 * a); gang = u / a; }
	else if (u > L.hin - a) { const r = L.hin - u; s = L.l - v * r * r / (2 * a); gang = r / a; }
	else { s = v * (u - a / 2); gang = 1; }
	const weg = rueck ? L.l - s : s, ri = rueck ? -1 : 1, p = L.p, n = p.length - 1;
	const punkt = (p, w) => { w = Math.max(0, Math.min(n, w)); const k = Math.min(n - 1, Math.floor(w)), f = w - k; return [p[k][0] + (p[k + 1][0] - p[k][0]) * f, p[k][1] + (p[k + 1][1] - p[k][1]) * f]; };
	const hier = punkt(p, weg), blick = punkt(L.r, weg); let yaw = Math.atan2(blick[0] * ri, blick[1] * ri), dreh = 0;
	if (u >= L.hin) { const w = (u - L.hin - (L.halt - WENDE) * 0.7) / WENDE; dreh = sanft(w); yaw += dreh * Math.PI * (L.versatz < 0.5 ? 1 : -1); if (w > 0 && w < 1) gang = 0.35 * Math.sin(w * Math.PI); }
	aus.x = hier[0]; aus.z = hier[1]; aus.yaw = yaw; aus.s = (rueck ? L.l + s : s) + (dreh > 0 && dreh < 1 ? dreh * SCHRITT * 2 : 0); aus.gang = gang; aus.ri = ri; return aus;
}

// Linie [[x, z, …], …] in gleichmäßigen Abständen neu abtasten; weitere Werte kommen vom Punkt davor
export function abtasten(p, d) {
	const aus = [[...p[0]]]; let rest = d;
	for (let k = 1; k < p.length; k++) {
		const a = p[k - 1], b = p[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; let w = rest;
		while (w <= l) { const f = w / l; aus.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, ...b.slice(2)]); w += d; }
		rest = w - l;
	}
	return aus;
}
// Gleitendes Mittel mit 1-2-1-Gewichten, n-mal (Ecken werden zu Bögen); Anfang und Ende bleiben
export function glaette(p, n) {
	let a = p.map(q => [q[0], q[1]]);
	for (let r = 0; r < n * 2; r++) a = a.map((q, k) => k === 0 || k === a.length - 1 ? q : [(a[k - 1][0] + 2 * q[0] + a[k + 1][0]) / 4, (a[k - 1][1] + 2 * q[1] + a[k + 1][1]) / 4]);
	return a;
}
