// Gepflasterte Plätze (Wunsch 28.12.2026: „ein großer kopfsteinpflaster platz. dort muss keine straße oder so erkennbar sein“).
// Straßen laufen in den Daten als Linien quer über solche Plätze. Innerhalb der Fläche enden deshalb Gehweg, Bordstein und Markierung (imPlatz),
// und über den Fahrbahnen liegt eine durchgehende, geglättete Pflasterfläche mit eigenem Belag im Untergrund-Raster (bauePlaetze, aufgerufen in welt_amt.js baueWege).
// Umrisse aus dem Luftbild (LVermGeo ST) abgelesen; ein Platz muss ganz in einer Kachel liegen.
import * as THREE from 'three';

export const PLAETZE = [
	// Osterwieck, Dreieck an der Gabelung (Rennstrecken a und b): Norden Asphaltkante, Westen Bordstein, Osten Grünstreifen, Süden Bogen der Pflasterkante
	{ i: -3, j: -2, belag: 'kopf', code: 2, dreh: 0.94, laterne: [-606.76, -452.79, -601.6, -452.4], p: [-609.76, -462.4, -603.96, -458.4, -602.6, -452, -603.1, -446, -602.9, -436, -602.2, -424.6, -609.2, -423.6, -610.6, -424.3, -613.2, -425.9, -616, -427.4, -618.6, -428.6, -620.9, -429.2, -621.97, -432.75, -627.63, -436.93, -622.67, -443.64, -611.0, -460.6] },
];
// Straßenraum der Wernigerode-Altstadt (31.12.2026, werkzeug/wernigerode_strassenraum.py): Fläche von Hauswand zu Hauswand, je Kachel zugeschnitten (0,4 m Überlappung), mit Löchern (Häuser).
// belag 'kopf' = Kopfsteinpflaster, 'pflaster' = Granitplatten-Band in der Mitte; l = Löcher.
try { const r = /zone=0/.test(location.search) ? { ok: false } : await fetch('daten/wernigerode_plaetze.json'); if (r.ok) PLAETZE.push(...(await r.json()).plaetze.filter(o => !(o.belag === 'pflaster' && /band=0/.test(location.search)))); } catch (e) { /* Datei fehlt: nur die festen Plätze */ }
// Altstadt Wernigerode (31.12.2026): Ladenfronten (daten/wernigerode_laeden.json) – dahinter baut der Kachelbau keine Erdgeschoss-Fenster/-Türen/Fallrohre;
// und die Zone hat ihre eigenen Altstadtleuchten (src/wernigerode_altstadt_zone.js): einfache Kachel-Laternen im Straßenraum entfallen (mit ihren Lichtpunkten, weil t.laternen daraus kommt).
const FRONTEN = [];
try { if (!/zone=0/.test(location.search)) { const r = await fetch('daten/wernigerode_laeden.json'); if (r.ok) for (const f of (await r.json()).fronten) if (f.art[0] >= 0) FRONTEN.push(f); } } catch (e) { /* ohne Läden */ }
// liegt (x, z) bis tief vor/hinter einer Ladenfront (u: entlang, 0,45 m hinter bis 0,5 m vor der Wand)?  b = Breite der Öffnung (Mitte x/z)
export function ladenFassade(x, z) {
	for (const f of FRONTEN) {
		const ax = f.a[0], az = f.a[1], dx = f.b[0] - ax, dz = f.b[1] - az, L = f.L || Math.hypot(dx, dz); if (Math.abs(x - ax - dx / 2) > L / 2 + 1 || Math.abs(z - az - dz / 2) > L / 2 + 1) continue;
		const ux = dx / L, uz = dz / L, u = (x - ax) * ux + (z - az) * uz, w = (x - ax) * f.n[0] + (z - az) * f.n[1];
		if (u > -0.2 && u < L + 0.2 && w > -0.6 && w < 0.7) return true;
	}
	return false;
}
export function imStrassenraum(x, z) { for (const o of PLAETZE) if (o.belag === 'kopf' && o.l !== undefined && o.i === Math.floor(x / 250) && o.j === Math.floor(z / 250) && drin(x, z, o.p) && !o.l.some(h => drin(x, z, h))) return true; return false; }
// Laterne, die laut Datensatz mitten auf der Fläche stünde, an den Rand rücken: laterne = [alt x, alt z, neu x, neu z]
export function rueckeLaternen(t, d) { if (d.laternen && t.i >= 19 && t.i <= 23 && t.j >= 57 && t.j <= 60) d.laternen = d.laternen.filter(l => !imStrassenraum(l[0], l[2])); for (const o of plaetzeIn(t)) if (o.laterne) d.laternen = (d.laternen || []).map(l => Math.hypot(l[0] - o.laterne[0], l[2] - o.laterne[1]) < 0.5 ? [o.laterne[2], l[1], o.laterne[3]] : l); }
function drin(x, z, p) {
	let c = false;
	for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) if ((p[a + 1] > z) !== (p[b + 1] > z) && x < (p[b] - p[a]) * (z - p[a + 1]) / (p[b + 1] - p[a + 1]) + p[a]) c = !c;
	return c;
}
export function plaetzeIn(t) { return PLAETZE.filter(o => o.i === t.i && o.j === t.j); }
export function imPlatz(liste, x, z) { for (const o of liste) if (drin(x, z, o.p) && !(o.l && o.l.some(h => drin(x, z, h)))) return true; return false; }
// Berührt der Weg einen Platz? (dann wird er in kurzen Stücken gelegt, damit Gehweg und Bordstein genau an der Kante enden)
export function amPlatz(liste, p) {
	for (const o of liste) {
		let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < o.p.length; k += 2) { x0 = Math.min(x0, o.p[k]); x1 = Math.max(x1, o.p[k]); z0 = Math.min(z0, o.p[k + 1]); z1 = Math.max(z1, o.p[k + 1]); }
		for (let k = 0; k < p.length - 2; k += 2) if (Math.max(p[k], p[k + 2]) > x0 - 6 && Math.min(p[k], p[k + 2]) < x1 + 6 && Math.max(p[k + 1], p[k + 3]) > z0 - 6 && Math.min(p[k + 1], p[k + 3]) < z1 + 6) return true;
	}
	return false;
}

// Pflasterflächen bauen: gelaende(x, z) = sichtbares Gelände, t.fgB/t.fgH = Raster der schon gelegten Wege (FGN × FGN Knoten, Abstand FG)
const RING8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
export function bauePlaetze(liste, t, K, FG, FGN, G, gelaende, farbe, kante = 1.3) {
	const x0 = t.i * K, z0 = t.j * K;
	for (const o of liste) {
		const xs = o.p.filter((_, k) => !(k % 2)), zs = o.p.filter((_, k) => k % 2);
		const a0 = Math.max(0, Math.floor((Math.min(...xs) - x0) / FG) - 3), a1 = Math.min(FGN - 1, Math.ceil((Math.max(...xs) - x0) / FG) + 3), c0 = Math.max(0, Math.floor((Math.min(...zs) - z0) / FG) - 3), c1 = Math.min(FGN - 1, Math.ceil((Math.max(...zs) - z0) / FG) + 3);
		const B = a1 - a0 + 1, T = c1 - c0 + 1, roh = new Float32Array(B * T);
		for (let c = 0; c < T; c++) for (let a = 0; a < B; a++) {
			const n = (c + c0) * FGN + a + a0, y = gelaende(x0 + (a + a0) * FG, z0 + (c + c0) * FG);
			roh[c * B + a] = t.fgB[n] && t.fgB[n] !== 3 ? Math.max(t.fgH[n], y) : y + 0.04;
		}
		// glätten und dabei nie unter eine Fahrbahn sinken: erst der höchste Nachbar, dann zweimal der Mittelwert über 3 × 3 Knoten
		const fenster = (q, f) => { const r = new Float32Array(B * T); for (let c = 0; c < T; c++) for (let a = 0; a < B; a++) { let s = f ? -1e9 : 0, m = 0; for (let e = -1; e <= 1; e++) for (let g = -1; g <= 1; g++) { const aa = a + e, cc = c + g; if (aa < 0 || cc < 0 || aa >= B || cc >= T) continue; const v = q[cc * B + aa]; if (f) s = Math.max(s, v); else { s += v; m++; } } r[c * B + a] = f ? s : s / m; } return r; };
		const hoch = o.belag === 'pflaster' && o.code === 3 && o.l !== undefined ? roh : o.l !== undefined ? fenster(fenster(fenster(fenster(roh, true), true), true), false) : fenster(fenster(fenster(roh, true), false), false);   // Zone Wernigerode: dreimal Höchstwert (3,75 m), einmal glätten: die Fläche liegt überall über den Straßen darunter (vorher ragten Straßenbänder bis 7 cm heraus)   // Plattenband (Wernigerode): genau auf der Pflasterfläche darunter (kein Hochziehen durch den Maximalfilter, vorher bis 7 cm darüber)
		const y = (x, z) => { const u = Math.min(B - 1.001, Math.max(0, (x - x0) / FG - a0)), v = Math.min(T - 1.001, Math.max(0, (z - z0) / FG - c0)), a = u | 0, c = v | 0, f = u - a, g = v - c, n = c * B + a; return (hoch[n] * (1 - f) + hoch[n + 1] * f) * (1 - g) + (hoch[n + B] * (1 - f) + hoch[n + B + 1] * f) * g + 0.012; };
		const ring = p => { const r = []; for (let k = 0; k < p.length; k += 2) r.push(new THREE.Vector2(p[k], p[k + 1])); return r; };
		const ecken = ring(o.p), loecher = (o.l || []).map(ring), alle = ecken.concat(...loecher);
		let dreiecke = THREE.ShapeUtils.triangulateShape(ecken, loecher).map(d => d.map(k => [alle[k].x, alle[k].y]));
		for (let runde = 0; runde < 14; runde++) { // fein teilen (1,3 m), damit die Fläche dem Gelände folgt
			const neu = []; let geteilt = false;
			for (const d of dreiecke) {
				let lang = 0, wo = 0; for (let k = 0; k < 3; k++) { const l = Math.hypot(d[k][0] - d[(k + 1) % 3][0], d[k][1] - d[(k + 1) % 3][1]); if (l > lang) { lang = l; wo = k; } }
				if (lang <= kante) { neu.push(d); continue; }
				const p = d[wo], q = d[(wo + 1) % 3], r = d[(wo + 2) % 3], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; neu.push([p, m, r], [m, q, r]); geteilt = true;
			}
			dreiecke = neu; if (!geteilt) break;
		}
		const s = G[o.belag], kc = Math.cos(o.dreh || 0), ks = Math.sin(o.dreh || 0), schon = new Map();
		const ecke = ([x, z]) => {
			const k = Math.round(x * 100) + ',' + Math.round(z * 100); if (schon.has(k)) return schon.get(k);
			const nx = y(x - 0.6, z) - y(x + 0.6, z), nz = y(x, z - 0.6) - y(x, z + 0.6), l = Math.hypot(nx, 1.2, nz), n = s.ecke(x, y(x, z), z, nx / l, 1.2 / l, nz / l, (x * kc - z * ks) / 1.6, (x * ks + z * kc) / 1.6, farbe);
			schon.set(k, n); return n;
		};
		for (const d of dreiecke) {
			const oben = (d[1][0] - d[0][0]) * (d[2][1] - d[0][1]) - (d[1][1] - d[0][1]) * (d[2][0] - d[0][0]) < 0; // Vorderseite nach oben
			const e = d.map(ecke); s.idx.push(e[0], e[oben ? 1 : 2], e[oben ? 2 : 1]);
		}
		for (let c = 0; c < T; c++) for (let a = 0; a < B; a++) { const x = x0 + (a + a0) * FG, z = z0 + (c + c0) * FG; const im = (qx, qz) => drin(qx, qz, o.p) && !(o.l && o.l.some(h => drin(qx, qz, h)));
			let ok = im(x, z); if (!ok && o.belag === 'kopf') for (const [dx, dz] of RING8) if (im(x + dx * FG * 0.95, z + dz * FG * 0.95)) { ok = true; break; }   // Randknoten mitnehmen: sonst fällt der Boden (Bilinear zwischen Rand- und Außenknoten) bis zu 7 cm unter die Fläche
			if (!ok) continue; const n = (c + c0) * FGN + a + a0; t.fgB[n] = o.code; t.fgH[n] = y(x, z); }
	}
}
