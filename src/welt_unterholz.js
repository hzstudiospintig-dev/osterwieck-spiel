// Mehr Dichte (14.12.2026, Wunsch): zusätzliche Büsche aus vorhandenen Daten, beim Bau der Kachel (welt_amt.js baueGruen) an die Buschliste angehängt.
// Es gibt dafür keine eigenen Zeichenaufrufe: die Büsche gehen in den einen Kachel-Busch-Mesh (fern) und – nahe an der Kamera – in den Vorrat der feinen Formen.
//   · Unterholz im Wald: um die Stämme der Bäume (Boden ohne Gras im Luftbild, kein Weg, kein Hof) – Fallstein-Buchenwald, Talwiese-Hang
//   · Sträucher auf Wiesen: in Gruppen (grobes Rauschen), nur wo ringsum Gras ist (also nicht an Häusern, Wegen, Höfen)
//   · Feldraine: am Rand von Äckern auf dem Grasstreifen
// Dosis je Stufe: FEINHEIT.unter in welt_amt.js (minimal 0 … ultra am meisten). Adresse ?dichte=aus schaltet alles ab (zum Vergleichen).
// Nichts hier blockiert etwas: die Büsche haben wie alle Kachel-Büsche keine feste Kollision (Fahrzeuge werden nur etwas langsamer, welt.imBusch).
import { sperrt } from './talwiese/sperre.js';

const FG = 1.25, FGN = 201; // Untergrund-Raster der Kachel (wie welt_amt.js)
export const DICHTE = { aus: typeof location !== 'undefined' && new URLSearchParams(location.search).get('dichte') === 'aus' }; // zum Vergleichen: DICHTE.aus = true (auch zur Laufzeit)
// fester Zufallswert 0…1 (wie in welt_amt.js)
function streu(a, b, n = 0) {
	let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(n + 1, 2147483647);
	h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
	return (h >>> 0) / 4294967296;
}
// Liegt hier ein Weg oder eine Straße (Untergrund-Raster der Kachel)?
export function wegBei(t, K, x, z) {
	if (!t.fgB) return false;
	const ix = Math.min(FGN - 1, Math.max(0, Math.round((x - t.i * K) / FG))), iz = Math.min(FGN - 1, Math.max(0, Math.round((z - t.j * K) / FG)));
	return t.fgB[iz * FGN + ix] !== 0;
}
// Code des Untergrunds an der Stelle (0 = kein Weg; 4 Schotter, 5 Feldweg, 9 Grasweg … wie Belag-Codes in untergrund.js)
export function wegCode(t, K, x, z) {
	if (!t.fgB) return 0;
	const ix = Math.min(FGN - 1, Math.max(0, Math.round((x - t.i * K) / FG))), iz = Math.min(FGN - 1, Math.max(0, Math.round((z - t.j * K) / FG)));
	return t.fgB[iz * FGN + ix];
}
// Wegrand: selbst kein Weg, aber 1,6 bis 3 m daneben liegt ein Feldweg, Grasweg oder Schotterweg (dort wuchert Gras und Kraut am Rand)
export function wegRand(t, K, x, z) {
	if (wegCode(t, K, x, z) !== 0) return false;
	for (const [dx, dz] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6], [3, 0], [-3, 0], [0, 3], [0, -3]]) { const c = wegCode(t, K, x + dx, z + dz); if (c === 4 || c === 5 || c === 9) return true; }
	return false;
}
// Grasraster (2-m-Felder, Luftbild-Farbe): 1 = Gras, 0 = kein Gras, -1 = außerhalb. fest = 1, wenn das Feld befestigt ist (Hof, Parkplatz).
function grasBei(t, K, x, z) {
	if (!t.gras) return -1;
	const sp = Math.floor((x - t.i * K - t.grasV[0]) / 2), ze = Math.floor((z - t.j * K - t.grasV[1]) / 2);
	if (sp < 0 || ze < 0 || sp >= 125 || ze >= 125) return -1;
	const n = ze * 125 + sp;
	if (t.gras[n]) return 1;
	return t.fest && (t.fest[n >> 3] >> (7 - (n & 7))) & 1 ? 2 : 0; // 2 = befestigt
}
// Waldboden: kein Gras, nicht befestigt, kein Weg
export function waldBoden(t, K, x, z) { return grasBei(t, K, x, z) === 0 && !wegBei(t, K, x, z); }
// Wiese mit Gras ringsum (±2 m), kein Weg
export function wiesenBoden(t, K, x, z) {
	if (grasBei(t, K, x, z) !== 1 || wegBei(t, K, x, z)) return false;
	return grasBei(t, K, x + 2, z) === 1 && grasBei(t, K, x - 2, z) === 1 && grasBei(t, K, x, z + 2) === 1 && grasBei(t, K, x, z - 2) === 1;
}

// Kein Busch auf der Fahrbahn (Wunsch 28.12.2026): letzte Prüfung für ALLE Büsche der Kachel (Luftbild, OSM-Hecken, Unterholz, Sträucher) gegen die echten Wege samt Breite.
// Wer nur mit dem Rand hineinragt, rückt zur Seite (bis 1,6 m), sonst fällt er weg. Liefert, wie viele wegfielen: [Grundbestand, davon Zusatzbüsche].
export function buescheVonWegen(t, K, wege, st, nBasis) {
	const Z = 25, netz = new Map(), x0 = t.i * K, z0 = t.j * K;
	for (const w of wege || []) {
		if (w.tun || w.br || !w.p) continue;
		const feld = w.k === 'track' || w.k === 'path', rand = feld ? 0.25 : w.k === 'footway' || w.k === 'steps' || w.k === 'cycleway' ? 0.55 : 0.95; // Anteil des Buschradius, der frei bleiben muss
		for (let n = 0; n < w.p.length - 2; n += 2) {
			const s = [w.p[n], w.p[n + 1], w.p[n + 2], w.p[n + 3], w.b / 2, rand], g = w.b / 2 + 4;
			for (let a = Math.floor((Math.min(s[0], s[2]) - g - x0) / Z); a <= Math.floor((Math.max(s[0], s[2]) + g - x0) / Z); a++) for (let b = Math.floor((Math.min(s[1], s[3]) - g - z0) / Z); b <= Math.floor((Math.max(s[1], s[3]) + g - z0) / Z); b++) { const k = a * 1000 + b, l = netz.get(k); if (l) l.push(s); else netz.set(k, [s]); }
		}
	}
	const schlimm = (x, z, rad) => { // tiefster Eingriff in einen Weg: [Tiefe, Richtung hinaus]
		let tief = 0, wx = 0, wz = 0;
		for (const s of netz.get(Math.floor((x - x0) / Z) * 1000 + Math.floor((z - z0) / Z)) || []) {
			const dx = s[2] - s[0], dz = s[3] - s[1], l = dx * dx + dz * dz || 1, u = Math.min(1, Math.max(0, ((x - s[0]) * dx + (z - s[1]) * dz) / l)), ex = x - s[0] - dx * u, ez = z - s[1] - dz * u, d = Math.hypot(ex, ez), e = s[4] + rad * s[5] - d;
			if (e > tief) { tief = e; wx = d > 0.01 ? ex / d : 0; wz = d > 0.01 ? ez / d : 0; }
		}
		return [tief, wx, wz];
	};
	let raus = 0, extra = 0;
	for (let n = st.length - 1; n >= 0; n--) {
		const s = st[n], rad = s[3] === 3 ? 0.65 : Math.max(1.5, (s[2] + 0.25) * 0.6);
		let [e, wx, wz] = schlimm(s[0], s[1], rad), weg = e > 1.6 || (e > 0 && !wx && !wz);
		if (n >= nBasis && Math.min(s[0] - x0, x0 + K - s[0], s[1] - z0, z0 + K - s[1]) < 2.5) weg = true; // an der Kachelkante: Wege der Nachbarkachel sind hier noch nicht bekannt
		if (e > 0 && !weg) { const x = s[0] + wx * (e + 0.05), z = s[1] + wz * (e + 0.05); if (schlimm(x, z, rad)[0] > 0.1 || wegBei(t, K, x, z)) weg = true; else { s[0] = x; s[1] = z; } }
		if (!weg && wegBei(t, K, s[0], s[1])) { const c = wegCode(t, K, s[0], s[1]); weg = c !== 7 && c !== 8; }
		if (weg) { st.splice(n, 1); raus++; if (n >= nBasis) extra++; }
	}
	return [raus, extra];
}

// Hängt Büsche an die Liste st = [[x, z, Höhe, Form 0 rund / 1 breit / 2 aufrecht, Winkel, Farbton-Faktor]] der Kachel t. Rückgabe: Anzahl.
export function ergaenzeBuesche(welt, t, st, dosis) {
	if (!(dosis > 0) || DICHTE.aus) return 0;
	const K = welt.K, grenze = Math.round(260 * dosis), vorher = st.length, x0 = t.i * K, z0 = t.j * K;
	const art = (x, z) => welt.felder ? welt.felder.artBei(t, x, z) : 0;
	const neu = (x, z, h, form, ton) => { if (st.length - vorher < grenze) st.push([x, z, h, form, 0, ton]); };
	// 1. Unterholz im Wald: ein bis zwei Büsche je Baum im Kronenbereich, unter dunklem Laub eher dunkler
	const B = t.baeume;
	if (B) for (let o = 0; o < B.length; o += 10) {
		const hoch = B[o + 3]; if (hoch < 6 || B[o + 1] < -1e3) continue;
		const bx = B[o], bz = B[o + 2], kr = Math.min(4.2, Math.max(1.6, hoch * 0.24)), k1 = Math.round(bx * 10), k2 = Math.round(bz * 10);
		for (let n = 0; n < 2; n++) {
			if (streu(k1, k2, 70 + n) > (n ? 0.4 : 0.85) * Math.min(1, dosis)) continue;
			const w = streu(k1, k2, 72 + n) * 6.283, r = 1 + streu(k1, k2, 74 + n) * kr * 1.5, x = bx + Math.cos(w) * r, z = bz + Math.sin(w) * r;
			if (sperrt(x, z) || !waldBoden(t, K, x, z) || art(x, z) > 1) continue;
			neu(x, z, 0.5 + streu(k1, k2, 76 + n) * 0.9, Math.floor(streu(k1, k2, 78 + n) * 3) % 3, 0.78 + streu(k1, k2, 79 + n) * 0.2);
		}
	}
	// 2. Sträucher auf Wiesen in Gruppen: Raster 11 m mit Versatz, grobes Rauschen (40 m) bestimmt, wo überhaupt Gruppen stehen
	const S = 11;
	for (let a = 0; a < K / S; a++) for (let b = 0; b < K / S; b++) {
		const ga = Math.floor(x0 / S) + a, gb = Math.floor(z0 / S) + b, x = (ga + 0.1 + streu(ga, gb, 80) * 0.8) * S, z = (gb + 0.1 + streu(ga, gb, 81) * 0.8) * S;
		if (x < x0 || x >= x0 + K || z < z0 || z >= z0 + K) continue;
		const gruppe = streu(Math.floor(x / 40), Math.floor(z / 40), 82);
		if (gruppe < 0.55 || streu(ga, gb, 83) > 0.5 * dosis * (0.5 + gruppe)) continue;
		if (sperrt(x, z) || art(x, z) > 1 || !wiesenBoden(t, K, x, z)) continue;
		const stuecke = 1 + Math.floor(streu(ga, gb, 84) * 3);
		for (let n = 0; n < stuecke; n++) {
			const w = streu(ga, gb, 85 + n) * 6.283, r = n ? 0.8 + streu(ga, gb, 88 + n) * 1.3 : 0, xx = x + Math.cos(w) * r, zz = z + Math.sin(w) * r;
			if (n && !wiesenBoden(t, K, xx, zz)) continue;
			neu(xx, zz, 0.7 + streu(ga, gb, 91 + n) * 1.1, Math.floor(streu(ga, gb, 94 + n) * 3) % 3, 0.9 + streu(ga, gb, 97 + n) * 0.2);
		}
	}
	// 3. Feldraine: neben einem Acker (Art ≥ 2) auf Gras, mit Lücken
	if (t.feld) for (let sp = 0; sp < 50; sp++) for (let ze = 0; ze < 50; ze++) {
		const mx = x0 + t.feldV[0] + sp * 5 + 2.5, mz = z0 + t.feldV[1] + ze * 5 + 2.5;
		if (art(mx, mz) >= 2) continue;
		let acker = false; for (const [dx, dz] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) if (art(mx + dx, mz + dz) >= 2) { acker = true; break; }
		if (!acker || streu(sp, ze, 100 + t.i * 7 + t.j) > 0.3 * dosis) continue;
		const x = mx + (streu(sp, ze, 101) - 0.5) * 4, z = mz + (streu(sp, ze, 102) - 0.5) * 4;
		if (sperrt(x, z) || !wiesenBoden(t, K, x, z) || art(x, z) >= 2) continue;
		neu(x, z, 0.6 + streu(sp, ze, 103) * 0.9, Math.floor(streu(sp, ze, 104) * 2), 0.9 + streu(sp, ze, 105) * 0.2);
	}
	return st.length - vorher;
}
