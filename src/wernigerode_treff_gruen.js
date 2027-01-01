// Wernigerode, Treffpunkt Dornbergsweg: Grün und Bodenarten (31.12.2026). Bäume, Büsche und Gras kommen nicht mehr als eigene Kugeln, sondern über den Kachelbau des Spiels
// (treffBereinige trägt sie in baeume/buesche der Kachel ein; Gras wächst über gras_dicht.js auf Rasenflächen). Hier stehen nur die Lagen.
// Lage nach Luftbild (Beet mit Sträuchern am Aral, Thuja/Brache am Mc Donaldo’s) und Street-View-Notizen (stand_wrg_e.md: Säulenthuja, Wacholder, Zwergkoniferen, Thujahecke im Norden).
import { rahmen } from './hoefe/hof.js';
import { AX, AZ, ADREH } from './wernigerode_treff_aral.js';
import { MX, MZ, MDREH } from './wernigerode_treff_mc.js';
import { SITE, EINFAHRT, amZaun } from './wernigerode_treff_mc_hof.js';

// fester Zufall (alle Mitspieler gleich)
const zuf = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

// Flächen mit Belag (Pflaster, Asphalt): dort wächst kein Gras, kein Baum steht dort; Rasen: dort wächst Gras des Spiels (Halme + Boden)
export function vorabGruen() {
	const FA = rahmen(AX, AZ, ADREH), FM = rahmen(MX, MZ, MDREH), P = (F, l) => l.map(([u, v]) => F(u, v));
	const R = (F, u0, u1, v0, v1) => P(F, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
	const belag = [
		R(FA, -24, 28.6, -12.5, 17.8), R(FA, 20.0, 30.0, 12, 21.5), R(FA, -31, -23.5, 12, 21.5), R(FA, -30.5, -23.2, -35, 14), R(FA, -62.5, -23.2, -16.5, -3.5), R(FA, -72.5, -49.5, -2.2, 10),
		P(FM, SITE), P(FM, EINFAHRT),
	];
	const rasen = [R(FA, -23.5, 21.5, 17.8, 21.0), R(FM, -40, -34, -2, 3), R(FM, -19, 4, 10.9, 11.9)];
	const baeume = [], buesche = [], r = zuf(77);
	// ---- Aral: Beet zur Straße (Luftbild: Sträucher in Gruppen, dazwischen Rasen). Säulenthuja = schmale Nadelbäume, dazwischen Wacholder und Sträucher
	for (const u of [-14.5, -2.8, 7.2, 14.8]) { const [x, z] = FA(u + (r() - 0.5) * 0.4, 19.0 + (r() - 0.5) * 0.4); baeume.push({ x, z, h: 3.8 + r() * 1.0, r: 0.8, art: 1 }); }
	for (let u = -21.5; u < 21; u += 1.7 + r() * 1.9) { if (Math.abs(u + 8) < 0.9) continue; const [x, z] = FA(u, 19.6 + (r() - 0.5) * 1.2); buesche.push({ x, z, h: 0.55 + r() * 0.8 }); }
	for (let k = 0; k < 4; k++) { const [x, z] = FA(15.8 + k * 1.1, 20.1 - (k % 2) * 0.4); buesche.push({ x, z, h: 0.4 + r() * 0.3 }); }                   // Zwergkoniferen
	// ---- Mc Donaldo’s (Luftbild 2022ff.): Hecke hinter der Nordost-Reihe, zwei Blutpflaumen in den Beeten, Linde am Trafohaus, Sträucher im Streifen an der Fensterspur und am Südostzaun
	for (let u = -71; u < -30; u += 1.5) { const [x, z] = FM(u, -16.4 - (r() - 0.5) * 0.3); buesche.push({ x, z, h: 1.5 + r() * 0.3 }); }
	for (const [u, v, h, rr] of [[-25.6, -14.9, 5.2, 2.6], [-37.6, 1.2, 5.0, 2.5], [-60.8, 5.2, 7.5, 2.6]]) { const [x, z] = FM(u, v); baeume.push({ x, z, h, r: rr, art: 0 }); }
	for (const u of [-25.4, -19.6, -18.1, -13, -7.4, -5.2, -3.6, 2.6]) { const [x, z] = FM(u, 11.25 + (r() - 0.5) * 0.15); buesche.push({ x, z, h: 0.5 + r() * 0.35 }); }
	for (let u = 30.5; u < 51; u += 1.9 + r() * 0.8) { const [x, z] = FM(u, 11.5); buesche.push({ x, z, h: 1.1 + r() * 0.5 }); }
	for (const s of [34, 36.2, 38.3]) { const [x, z] = FM(...amZaun(s, 0.7)); buesche.push({ x, z, h: 0.9 + r() * 0.6 }); }
	return { belag, rasen, baeume, buesche };
}
