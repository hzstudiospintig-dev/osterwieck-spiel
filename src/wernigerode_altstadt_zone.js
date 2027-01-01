// Wernigerode Altstadt (31.12.2026): Fußgängerzone – Ladenfronten (wernigerode_altstadt_laeden.js) und Straßenmöbel: Altstadtleuchten (schwarz, Doppelkopf, nach Street-View-Bildern), Bänke nach OSM,
// Pflanztröge, Papierkörbe, Fahrradbügel, Poller, Infotafeln, Brunnen, Marktstände an Markttagen. Läuft als Generator nach dem Kachelbau (Höhen = gezeichneter Belag, hyB).
// Lage: Bänke, Infotafeln, Brunnen nach OSM (daten/wernigerode_moebel.json); Laternen entlang der Straßenmittellinien (daten/wernigerode_strassenraum.json), Abstand/Seite geschätzt (Street View: ~24 m, an den Fassadenstreifen);
// Papierkörbe, Fahrradbügel, Poller, Pflanztröge: GESCHÄTZT (Fotos zeigen sie, OSM nicht). Nichts im Fahrweg: mittlerer Streifen (±2 m um die Mittellinie) bleibt frei.
import * as THREE from 'three';
import { hash } from './wernigerode_altstadt_bau.js';
import { laterne, kuebel, bank, schirm, tisch, stuhl } from './wernigerode_altstadt_dinge.js';
import { baueLaeden } from './wernigerode_altstadt_laeden.js';
import { zusatzLichter } from './tageszeit.js';

const jl = async u => { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch (e) { return null; } };
const SR = await jl('daten/wernigerode_strassenraum.json'), LD = await jl('daten/wernigerode_laeden.json'), MB = await jl('daten/wernigerode_moebel.json'), HAND = await jl('daten/orte/wernigerode_laeden_hand.json');
const imV = (x, z, p) => { let d = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) d = !d; return d; };
const KRAFT = { mauer: true, oben: 1e4, top: 1e4 };
const MARKT = [5286.5, 14759.5];

// ---------- Möbelstücke ----------
// Altstadtleuchte (Doppelkopf): gusseiserner Mast mit Zierfuß, zwei Arme mit Laternen (Street View Breite Straße/Westernstraße)
export function altstadtLeuchte(sam, x, y, z, ry, h = 4.1) {
	const E = 'eisen', f = 0xffffff, c = Math.cos(ry), s = Math.sin(ry), at = (u, w) => [x + c * u + s * w, z - s * u + c * w];
	(sam.lichter ||= []).push([x, y, z]);
	if (sam.klein) { sam.cyl(E, x, y, z, 0.14, 0.06, h - 0.3, 5, f); for (const k of [-1, 1]) { const [px, pz] = at(k * 0.5, 0); sam.box('lampe', px, y + h - 0.15, pz, 0.24, 0.38, 0.24, ry, f); } sam.box(E, x, y + h - 0.35, z, 1.0, 0.04, 0.04, ry, f); return; }
	sam.cyl(E, x, y, z, 0.2, 0.15, 0.45, 8, f); sam.cyl(E, x, y + 0.45, z, 0.16, 0.16, 0.06, 8, f); sam.cyl(E, x, y + 0.5, z, 0.1, 0.07, 0.4, 8, f); for (const q of [0.12, 0.45]) sam.cyl(E, x, y + 0.5 + q, z, 0.13, 0.13, 0.05, 8, f);
	sam.cyl(E, x, y + 0.9, z, 0.075, 0.052, h - 1.45, 8, f); sam.cyl(E, x, y + h - 0.55, z, 0.09, 0.09, 0.05, 8, f);
	const t = y + h - 0.5;
	sam.box(E, x, t, z, 1.05, 0.035, 0.035, ry, f);                                                                    // Querarm
	for (const k of [-1, 1]) {
		const [px, pz] = at(k * 0.5, 0); sam.box(E, px, t + 0.12, pz, 0.03, 0.26, 0.03, ry, f); sam.cyl(E, px, t + 0.0, pz, 0.07, 0.07, 0.05, 6, f);      // Aufbiegung der Arme
		sam.cyl(E, px, t + 0.25, pz, 0.12, 0.1, 0.06, 6, f, false, Math.PI / 6); sam.box('lampe', px, t + 0.25 + 0.03 + 0.2, pz, 0.2, 0.34, 0.2, ry, f);
		for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) sam.box(E, px + dx * 0.105, t + 0.48, pz + dz * 0.105, 0.025, 0.37, 0.025, 0, f);
		sam.cyl(E, px, t + 0.66, pz, 0.24, 0.02, 0.2, 4, f, false, Math.PI / 4); sam.kugel(E, px, t + 0.88, pz, 0.035, 6, f);
	}
	sam.kugel(E, x, t + 0.1, z, 0.06, 8, f);
}
function papierkorb(sam, x, y, z) { sam.cyl('farbe', x, y, z, 0.2, 0.22, 0.78, 10, 0x2f4a36); sam.cyl('eisen', x, y + 0.78, z, 0.23, 0.23, 0.04, 10, 0xffffff); sam.cyl('eisen', x, y + 0.02, z, 0.19, 0.19, 0.03, 10, 0xffffff); sam.box('eisen', x, y + 0.5, z, 0.04, 0.2, 0.3, 0, 0xffffff); }
function buegel(sam, x, y, z, ry) { const c = Math.cos(ry), s = Math.sin(ry); for (const k of [-0.4, 0.4]) sam.box('eisen', x + c * k, y + 0.38, z - s * k, 0.035, 0.76, 0.035, ry, 0xffffff); sam.box('eisen', x, y + 0.76, z, 0.84, 0.035, 0.035, ry, 0xffffff); sam.box('eisen', x, y + 0.45, z, 0.8, 0.03, 0.03, ry, 0xffffff); }
function poller(sam, x, y, z) { sam.cyl('eisen', x, y, z, 0.075, 0.075, 0.9, 8, 0xffffff); sam.cyl('stoff', x, y + 0.72, z, 0.078, 0.078, 0.07, 8, 0xe8e8e0); sam.kugel('eisen', x, y + 0.9, z, 0.075, 8, 0xffffff); }
function trog(sam, x, y, z, ry, klein) { sam.box('stein', x, y + 0.27, z, 1.2, 0.54, 0.5, ry, 0x74746f); sam.box('farbe', x, y + 0.545, z, 1.1, 0.03, 0.4, ry, 0x2e2418); if (!klein) { const c = Math.cos(ry), s = Math.sin(ry); for (let k = 0; k < 7; k++) { const u = (k - 3) * 0.15; sam.kugel('laub', x + c * u, y + 0.7 + hash(k, x) * 0.14, z - s * u, 0.2, 5, k % 3 ? 0x2f6a35 : 0x3f7a35); } } else sam.kugel('laub', x, y + 0.75, z, 0.42, 4, 0x2f6a35, 0.6); }
function infotafel(sam, x, y, z, ry) { const c = Math.cos(ry), s = Math.sin(ry); for (const k of [-0.5, 0.5]) sam.box('eisen', x + c * k, y + 0.8, z - s * k, 0.06, 1.6, 0.06, ry, 0xffffff); sam.box('eisen', x, y + 1.3, z, 1.2, 0.9, 0.05, ry, 0x23272b); sam.box('stoff', x + s * 0.03, y + 1.3, z + c * 0.03, 1.1, 0.8, 0.012, ry, 0xe8e4d4); for (let k = 0; k < 4; k++) sam.box('farbe', x + s * 0.04, y + 1.55 - k * 0.17, z + c * 0.04, 0.9, 0.04, 0.005, ry, k % 2 ? 0x6a8a5a : 0x7a5a3a); }
function brunnenKlein(sam, x, y, z) { sam.cyl('stein', x, y, z, 1.1, 1.1, 0.5, 12, 0xb8b0a0); sam.cyl('wasser', x, y + 0.42, z, 0.95, 0.95, 0.03, 12, 0xffffff); sam.cyl('stein', x, y, z, 0.28, 0.2, 1.25, 8, 0xc4bcac); sam.cyl('stein', x, y + 1.2, z, 0.5, 0.3, 0.12, 10, 0xc4bcac); sam.cyl('wasser', x, y + 1.3, z, 0.4, 0.4, 0.02, 10, 0xffffff); }
// Marktstand: Holzgestell, gestreiftes Dach, Auslage
function marktstand(sam, x, y, z, ry, farbe, ware) {
	const c = Math.cos(ry), s = Math.sin(ry), at = (u, w) => [x + c * u + s * w, z - s * u + c * w];
	for (const [u, w, h] of [[-1.3, -0.9, 2.3], [1.3, -0.9, 2.3], [-1.3, 0.9, 2.0], [1.3, 0.9, 2.0]]) { const [px, pz] = at(u, w); sam.box('farbe', px, y + h / 2, pz, 0.06, h, 0.06, 0, 0x8a6a48); }
	for (let i = 0; i < 6; i++) { const [px, pz] = at(-1.1 + i * 0.44, 0); sam.box('stoff', px, y + 2.25, pz, 0.44, 0.03, 2.1, ry, i % 2 ? farbe : 0xf0ece0, -0.14, 0); }
	const [bx, bz] = at(0, 0.7); sam.box('farbe', bx, y + 0.45, bz, 2.7, 0.9, 0.7, ry, 0x6a4a30);
	for (let k = 0; k < 6; k++) { const [px, pz] = at(-1.1 + k * 0.44, 0.6); sam.box('stoff', px, y + 0.98, pz, 0.34, 0.12, 0.4, ry, ware[k % ware.length]); }
}

export const ZELLE = 250;
// Lampenplätze: rein aus den Daten (für alle Mitspieler gleich), einmal berechnet
let LAMPEN = null;
function lampenPlaetze() {
	if (LAMPEN) return LAMPEN; LAMPEN = []; const gesetzt = [];
	const plaetze = []; // Marktplatz-Umriss kommt erst mit W.d; hier nur Raumtest
	const imRaum = (x, z) => (SR?.flaechen || []).some(f => imV(x, z, f.p) && !f.l.some(h => imV(x, z, h)));
	for (const m of SR?.mitten || []) {
		if (!['Breite Straße', 'Westernstraße', 'Marktstraße', 'Burgstraße', 'Klint', 'Kohlmarkt', 'Nicolaiplatz', 'Marktplatz', 'Neuer Markt'].includes(m.n)) continue;
		const p = m.p; let lauf = hash(p[0], p[1]) * 20, seite = hash(p[1], p[0]) < 0.5 ? 1 : -1;
		for (let i = 0; i < p.length / 2 - 1; i++) {
			const ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3], L = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / L, dz = (bz - az) / L; lauf += L;
			if (lauf < 24) continue; lauf = 0; seite = -seite;
			const ext = Math.min(6, seite > 0 ? m.l[i] : m.r[i]), off = Math.max(2.5, ext - 2.35), px = ax + (seite > 0 ? dz : -dz) * off, pz = az + (seite > 0 ? -dx : dx) * off;
			if (!imRaum(px, pz) || gesetzt.some(q => Math.hypot(q[0] - px, q[1] - pz) < 11)) continue; gesetzt.push([px, pz]);
			LAMPEN.push({ x: px, z: pz, ry: Math.atan2(dx, dz) + Math.PI / 2, seite, dx, dz });
		}
	}
	return LAMPEN;
}
export function* baueZone(W, nah, hyB, o, lz, zi, zj) {
	const inZ = (x, z) => Math.floor(x / ZELLE) === zi && Math.floor(z / ZELLE) === zj;
	const welt = W.welt, klein = o.klein, imRaum = (x, z) => (SR?.flaechen || []).some(f => imV(x, z, f.p) && !f.l.some(h => imV(x, z, h)));
	const plaetze = (W.d.plaetze || []).filter(p => p.name === 'Marktplatz').map(p => p.p);
	const imMarkt = (x, z) => plaetze.some(p => imV(x, z, p));
	const frei = (x, z, r = 0.45) => imRaum(x, z) && !welt.blockiert?.(x, z, r);
	const put = (arr, x, z, d) => arr.some(q => Math.hypot(q[0] - x, q[1] - z) < d) ? false : (arr.push([x, z]), true);
	const Z = { laternen: 0, baenke: 0, troege: 0, koerbe: 0, buegel: 0, poller: 0, tafeln: 0, staende: 0 };
	// Läden zuerst (die Frontdaten reichen aus)
	const LDz = LD && { fronten: LD.fronten.filter(f => inZ((f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2)) };
	if (LDz?.fronten.length) { const g = baueLaeden(W, lz, nah, hyB, o, LDz, HAND, null); let r; do { r = g.next(); if (!r.done) yield; } while (!r.done); if (r.value) nah.poolMesh = r.value; }
	yield;
	// Zusatzlichter (Lampen-Vorrat): vorherige Einträge dieses Bauwerks entfernen, neue für die Leuchten rund um den Markt
	const gesetzt = [], lampen = [];
	// ---- Altstadtleuchten entlang der Zonenstraßen (Plätze fest, Kandidaten aus lampenPlaetze) ----
	for (const l of lampenPlaetze()) {
		if (!inZ(l.x, l.z) || imMarkt(l.x, l.z) || welt.blockiert?.(l.x, l.z, 0.5)) continue;
		const y = hyB(l.x, l.z); altstadtLeuchte(nah, l.x, y, l.z, l.ry, 4.1); W.sperren.kreis(l.x, l.z, 0.22, KRAFT); Z.laternen++; lampen.push([l.x, l.z, y]);
		if (hash(l.x, l.z, 7) < 0.4) { const kx = l.x + (l.seite > 0 ? l.dz : -l.dz) * 0.55, kz = l.z + (l.seite > 0 ? -l.dx : l.dx) * 0.55; if (frei(kx, kz, 0.3)) { papierkorb(nah, kx, hyB(kx, kz), kz); W.sperren.kreis(kx, kz, 0.24, KRAFT); Z.koerbe++; } }
	}
	yield;
	// Lichter für den Lampen-Vorrat: die Leuchten am Markt und Breite/Westernstraße nahe der Mitte (höchstens 14)
	for (const [x, z, y] of lampen.filter(q => Math.hypot(q[0] - 5300, q[1] - 14760) < 130 && zusatzLichter.filter(l => l.quelle === 'altstadt').length < 14)) zusatzLichter.push({ x, z, kopf: y + 3.9, farbe: 0xffb469, staerke: 34, vorrang: 0.6, quelle: 'altstadt' });
	// ---- Bänke, Infotafeln, kleiner Brunnen nach OSM ----
	for (const m of (MB?.moebel || []).filter(m => inZ(m.x, m.z))) {
		const ry = m.n ? Math.atan2(m.n[0], m.n[1]) : 0;
		if (m.a === 'bank' && !imMarkt(m.x, m.z)) { if (welt.blockiert?.(m.x, m.z, 0.5) && !imRaum(m.x, m.z)) continue; const y = hyB(m.x, m.z); bank(nah, m.x, y, m.z, ry); W.sperren.kasten(m.x, m.z, 0.85, 0.3, ry * 180 / Math.PI, { mauer: true, oben: y + 0.9, top: y + 0.9 }); Z.baenke++;
			if (!klein) { const tx = m.x + Math.sin(ry) * 0.0 + Math.cos(ry) * 1.35, tz = m.z - Math.sin(ry) * 1.35; if (frei(tx, tz, 0.4) && hash(m.x, m.z, 3) < 0.4) { buegel(nah, tx, hyB(tx, tz), tz, ry); W.sperren.kreis(tx, tz, 0.4, KRAFT); Z.buegel++; } } }
		else if (m.a === 'tafel') { const y = hyB(m.x, m.z); infotafel(nah, m.x, y, m.z, ry); W.sperren.kreis(m.x, m.z, 0.6, KRAFT); Z.tafeln++; }
		else if (m.a === 'brunnen' && !m.name) { const y = hyB(m.x, m.z); brunnenKlein(nah, m.x, y, m.z); W.sperren.kreis(m.x, m.z, 1.15, { mauer: true, oben: y + 0.5, top: y + 0.5 }); }
	}
	// ---- Pflanztröge, Fahrradbügel, Papierkörbe an den Fassaden (geschätzt) ----
	for (const f of LDz?.fronten || []) {
		const mx = (f.a[0] + f.b[0]) / 2, mz = (f.a[1] + f.b[1]) / 2, h = hash(Math.round(mx), Math.round(mz), 21), tx = (f.b[0] - f.a[0]) / f.L, tz = (f.b[1] - f.a[1]) / f.L, ry = Math.atan2(tx, -tz) + Math.PI / 2;
		if (h < 0.1 && !klein) { const px = f.a[0] + tx * (f.L - 0.8) + f.n[0] * 0.55, pz = f.a[1] + tz * (f.L - 0.8) + f.n[1] * 0.55; if (frei(px, pz, 0.5) && put(gesetzt, px, pz, 5)) { trog(nah, px, hyB(px, pz), pz, Math.atan2(-tz, tx), klein); W.sperren.kasten(px, pz, 0.6, 0.25, Math.atan2(-tz, tx) * 180 / Math.PI, KRAFT); Z.troege++; } }
		else if (h > 0.9 && f.L > 4) { const u = f.L * 0.5, px = f.a[0] + tx * u + f.n[0] * 0.75, pz = f.a[1] + tz * u + f.n[1] * 0.75; if (frei(px, pz, 0.5) && put(gesetzt, px, pz, 6)) { buegel(nah, px, hyB(px, pz), pz, Math.atan2(-tz, tx)); buegel(nah, px + tx * 0.9, hyB(px + tx * 0.9, pz + tz * 0.9), pz + tz * 0.9, Math.atan2(-tz, tx)); W.sperren.kreis(px + tx * 0.45, pz + tz * 0.45, 0.8, KRAFT); Z.buegel += 2; } }
	}
	// ---- Poller an den offenen Enden der Zonenstraßen (Mitte 3 m frei für Lieferverkehr; 5,5 m hinter dem Kreuzungspunkt, sonst stünden sie auf der Querstraße) ----
	{ const enden = []; for (const m of SR?.mitten || []) { if (m.k !== 'pedestrian') continue; const p = m.p, n = p.length / 2; enden.push([p[0], p[1], p[2] - p[0], p[3] - p[1], m.l[0], m.r[0]], [p[n * 2 - 2], p[n * 2 - 1], p[n * 2 - 4] - p[n * 2 - 2], p[n * 2 - 3] - p[n * 2 - 1], m.l[n - 1], m.r[n - 1]]); }
		for (const [x, z, dx, dz, el, er] of enden) { if (!inZ(x, z) || enden.filter(q => Math.hypot(q[0] - x, q[1] - z) < 6).length > 1 || Math.hypot(x - 5300, z - 14760) < 90) continue; const L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
			for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const d = 1.8 + k * 1.1, ext = s > 0 ? er : el; if (d > Math.min(ext, 6) - 0.4) continue; const px = x + dx / L * 5.5 + nx * d * s * -1, pz = z + dz / L * 5.5 + nz * d * s * -1; if (frei(px, pz, 0.2)) { poller(nah, px, hyB(px, pz), pz); W.sperren.kreis(px, pz, 0.1, KRAFT); Z.poller++; } } } }
	yield;
	// ---- Wochenmarkt (Di + Fr, 7–14 Uhr): Marktstände am Südrand des Marktplatzes; sichtbar nur dann (für alle Mitspieler gleich: echte Uhr/Spieluhr) ----
	if (!klein || true) {
		const gm = new THREE.Group(); gm.name = 'altstadt-markttag'; const sm = new (nah.constructor)(nah.S); sm.klein = klein;
		const SP = [[5272, 14788, 0], [5278, 14790, 0], [5284, 14792, 0], [5309, 14790, 0], [5303, 14793, 0], [5297, 14795, 0], [5262, 14765, 1.57], [5262, 14758, 1.57], [5312, 14766, -1.57], [5312, 14759, -1.57]];
		const WAREN = [[0xc92a2a, 0xe8c040, 0x3f7a35], [0xe8c040, 0xc9984a, 0xe8e0d0], [0x3f7a35, 0xc92a2a, 0xf0ece0], [0xd98a4a, 0x7a3a8a, 0xe8c040], [0xf4ece0, 0xc9984a, 0xe08a9a]];
		SP.forEach(([x, z, ry], i) => { if (!inZ(x, z) || (!frei(x, z, 1.4) && !imMarkt(x, z))) return; marktstand(sm, x, hyB(x, z), z, ry, [0xb02a2a, 0x2f5a9a, 0x2f6a3a, 0xc9a43a, 0x8a2a5a][i % 5], WAREN[i % 5]); Z.staende++; });
		if (Z.staende) { const mesh = sm.gruppe('altstadt-markttag-netz'); gm.add(mesh); } gm.visible = false; W.nah.add(gm); (W.markttage ||= []).push(gm);
	}
	const A = W.altstadtZone ||= {}; for (const [k, v] of Object.entries({ ...Z, ...(W.altstadtLaeden || {}) })) A[k] = (A[k] || 0) + v;
}
// Markttag? (Dienstag/Freitag, 7–14 Uhr Berliner Zeit der Spieluhr)
export function istMarkttag(welt) {
	const tz = welt?.tageszeit; if (!tz?.jetzt) return false;
	const d = new Date(tz.jetzt()), p = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(d), t = {}; for (const q of p) t[q.type] = q.value;
	return (t.weekday.startsWith('Di') || t.weekday.startsWith('Fr')) && +t.hour >= 7 && +t.hour < 14;
}
