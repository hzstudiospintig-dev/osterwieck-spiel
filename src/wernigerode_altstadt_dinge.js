// Wernigerode Altstadt (31.12.2026): Straßenmöbel und Auslagen – historische schwarze Laternen, Bänke, Pflanzkübel, Tische/Stühle/Schirme, Aufsteller,
// Ausleger-Schilder (erfundene Namen, gemalter Atlas), Markisen, Fahnenmasten. Alles in Sam-Teilen (wenige Gitter), Stoffe aus wernigerode_altstadt_stoffe.js.
import * as THREE from 'three';
import { Frame, hash } from './wernigerode_altstadt_bau.js';

// ---------- Schilder-Atlas (erfundene Namen) ----------
export const SCHILDER = ['Zum Harzer Kauz', 'Konditorei Lindenblüte', 'Bücherstube Anker', 'Goldschmiede Brocken', 'Hexenstübchen', 'Holtemme-Eis', 'Spielzeug & Mehr', 'Töpferei Lehmann',
	'Teehaus am Markt', 'Kräuter Harzblick', 'Café Wien', 'Ratskeller', 'Stadtkeller', 'Trödelhof', 'Weinstube Gerdt', 'Käse & Honig'];
export function schildStoff(S) {
	if (S.schild) return S.schild;
	const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
	const FARBEN = [['#1f3a2c', '#e8c46a'], ['#efe4c8', '#5a2a1e'], ['#6a1f24', '#f0d9a0'], ['#17283f', '#e8c46a'], ['#2b2420', '#e6b34a'], ['#f4efe2', '#8a1f2a'], ['#214a5a', '#f6efd8'], ['#5a3a22', '#f0dfb2']];
	SCHILDER.forEach((t, i) => {
		const px = (i % 4) * 256, py = Math.floor(i / 4) * 128, [bg, fg] = FARBEN[(i * 3 + 1) % FARBEN.length];
		x.fillStyle = bg; x.fillRect(px, py, 256, 128); x.strokeStyle = fg; x.lineWidth = 4; x.strokeRect(px + 6, py + 6, 244, 116); x.strokeStyle = fg; x.lineWidth = 1.5; x.strokeRect(px + 12, py + 12, 232, 104);
		x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = 40; x.font = `bold ${fs}px Georgia, serif`; while (x.measureText(t).width > 210 && fs > 14) { fs -= 2; x.font = `bold ${fs}px Georgia, serif`; }
		if (t.includes(' ') && fs < 26) { const p = t.split(' '), m = Math.ceil(p.length / 2); x.font = 'bold 30px Georgia, serif'; x.fillText(p.slice(0, m).join(' '), px + 128, py + 46); x.fillText(p.slice(m).join(' '), px + 128, py + 84); } else x.fillText(t, px + 128, py + 64);
	});
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	S.schild = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }); S.schild.userData.mass = [1, 1];
	return S.schild;
}
const zelle = k => { const c = k % 4, r = Math.floor(k / 4); return [[c / 4, 1 - (r + 1) / 4], [(c + 1) / 4, 1 - (r + 1) / 4], [(c + 1) / 4, 1 - r / 4], [c / 4, 1 - r / 4]]; };

// Ausleger-Schild an einer Wand: Arm (Schmiedeeisen) + hängendes Schild quer zur Wand (beide Seiten), Wandbezug F, Stelle (u, v)
export function ausleger(F, u, v, k, breite = 0.8, hoehe = 0.5, dicke = 0.9) {
	const s = F.s; if (!s.S.schild) schildStoff(s.S);
	F.box('eisen', u - 0.03, u + 0.03, v - 0.03, v + 0.03, 0, dicke + 0.15);
	F.strebe('eisen', u, v - 0.5, u, v, 0.03, 0.03, dicke * 0.4 - 0.0, 0xffffff);
	const m = F.P(u, v - 0.12, dicke * 0.5 + breite * 0.5);
	for (const sd of [1, -1]) { const G = new Frame(s, m[0] + F.ex * sd * 0.022, m[1] - hoehe - 0.12, m[2] + F.ez * sd * 0.022, F.ex * sd, F.ez * sd); const q = zelle(k); G.quad('schild', -breite / 2, breite / 2, 0, hoehe, 0, 0xffffff, q); }
	for (const dx of [-breite * 0.4, breite * 0.4]) { const a = F.P(u, v - 0.12, dicke * 0.5 + breite * 0.5 + dx); s.box('eisen', a[0], a[1] - 0.06, a[2], 0.015, 0.12, 0.015, 0, 0xffffff); }
}
// Schild flach an der Wand (Café, Ratskeller)
export function wandSchild(F, u, v, k, b, h, w = 0.06) { const s = F.s; if (!s.S.schild) schildStoff(s.S); F.box('farbe', u - b / 2 - 0.04, u + b / 2 + 0.04, v - 0.04, v + h + 0.04, 0, w, 0x2b2522); F.quad('schild', u - b / 2, u + b / 2, v, v + h, w + 0.002, 0xffffff, zelle(k)); }

// ---------- historische Laterne (schwarz, Kandelaberform) ----------
export function laterne(sam, x, y, z, h = 4.0, art = 0) {
	const E = 'eisen', fa = 0xffffff; (sam.lichter ||= []).push([x, y, z]);
	if (sam.klein) { sam.cyl(E, x, y, z, 0.15, 0.06, h - 0.5, 5, fa); sam.box('lampe', x, y + h - 0.2, z, 0.28, 0.45, 0.28, 0, fa); sam.cyl(E, x, y + h + 0.03, z, 0.3, 0.02, 0.3, 4, fa, false, Math.PI / 4); return; }
	sam.cyl(E, x, y, z, 0.17, 0.13, 0.5, 8, fa); sam.cyl(E, x, y + 0.5, z, 0.15, 0.15, 0.07, 8, fa);
	sam.cyl(E, x, y + 0.55, z, 0.085, 0.055, h - 1.0, 8, fa);
	for (const f of [0.15, 0.55]) sam.cyl(E, x, y + 0.5 + f * (h - 1.0), z, 0.12, 0.12, 0.06, 8, fa);
	const t = y + h - 0.5;
	if (art === 1) { // Pilzlaterne
		sam.cyl(E, x, t, z, 0.07, 0.07, 0.3, 8, fa); sam.cyl('lampe', x, t + 0.3, z, 0.17, 0.17, 0.18, 8, fa); sam.cyl(E, x, t + 0.48, z, 0.34, 0.02, 0.2, 10, fa); return;
	}
	sam.cyl(E, x, t, z, 0.12, 0.2, 0.16, 4, fa, false, Math.PI / 4);
	sam.box('lampe', x, t + 0.16 + 0.22, z, 0.27, 0.44, 0.27, 0, fa);
	for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) sam.box(E, x + dx * 0.14, t + 0.38, z + dz * 0.14, 0.03, 0.46, 0.03, 0, fa);
	sam.cyl(E, x, t + 0.6, z, 0.3, 0.02, 0.28, 4, fa, false, Math.PI / 4); sam.kugel(E, x, t + 0.92, z, 0.045, 8, fa);
	if (art === 2) for (const s of [-1, 1]) { sam.box(E, x + s * 0.32, t - 0.1, z, 0.64, 0.035, 0.035, 0, fa); sam.box('lampe', x + s * 0.62, t - 0.02, z, 0.15, 0.26, 0.15, 0, fa); } // Doppelarm
}
export function bank(sam, x, y, z, ry = 0) {
	const L = 1.7, B = [0x7a5230, 0x6a4628];
	// Sitzlatten (quer zur Bankrichtung versetzt) – Drehung um Bankmitte
	const c = Math.cos(ry), s = Math.sin(ry), at = (u, w) => [x + c * u + s * w, z - s * u + c * w];
	for (let i = 0; i < 4; i++) { const [px, pz] = at(0, -0.17 + i * 0.1); sam.box('farbe', px, y + 0.45, pz, L, 0.04, 0.08, ry, B[i % 2]); }
	for (let i = 0; i < 3; i++) { const [px, pz] = at(0, -0.22); sam.box('farbe', px, y + 0.68 + i * 0.1, pz - 0.0, L, 0.07, 0.03, ry, B[i % 2]); }
	for (const u of [-0.75, 0.75]) { const [px, pz] = at(u, -0.05); sam.box('eisen', px, y + 0.22, pz, 0.05, 0.44, 0.45, ry, 0xffffff); }
}
export function kuebel(sam, x, y, z, r = 0.45, blumen = 0xd8334a, hoch = 0.55) {
	sam.cyl('farbe', x, y, z, r, r * 1.08, hoch, 10, 0x6a4a2e); sam.cyl('farbe', x, y + hoch - 0.04, z, r * 0.95, r * 0.95, 0.04, 10, 0x2e2418);
	for (let k = 0; k < (sam.klein ? 3 : 7); k++) { const a = k * 2.4, d = r * 0.5 * Math.sqrt((k + 0.5) / 7); sam.kugel('laub', x + Math.cos(a) * d, y + hoch + 0.15 + hash(k, x) * 0.12, z + Math.sin(a) * d, sam.klein ? 0.3 : 0.2, sam.klein ? 4 : 6, k % 3 ? 0x3f7a35 : blumen); }
}
export function stuhl(sam, x, y, z, ry = 0, farbe = 0x8a5a32) {
	const c = Math.cos(ry), s = Math.sin(ry), at = (u, w) => [x + c * u + s * w, z - s * u + c * w];
	sam.box('farbe', x, y + 0.45, z, 0.42, 0.04, 0.42, ry, farbe);
	const [bx, bz] = at(0, -0.2); sam.box('farbe', bx, y + 0.72, bz, 0.4, 0.5, 0.03, ry, farbe);
	for (const [du, dw] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) { const [px, pz] = at(du * 0.18, dw * 0.18); sam.box('eisen', px, y + 0.22, pz, 0.03, 0.44, 0.03, 0, 0xffffff); }
}
export function tisch(sam, x, y, z, farbe = 0xd8cfb8) {
	sam.cyl('eisen', x, y, z, 0.2, 0.04, 0.05, 8, 0xffffff); sam.cyl('eisen', x, y + 0.05, z, 0.035, 0.035, 0.68, 6, 0xffffff); sam.cyl('farbe', x, y + 0.72, z, 0.36, 0.36, 0.035, 14, farbe);
}
export function schirm(sam, x, y, z, r = 1.7, farbe = 0xe9e2cc) {
	sam.cyl('eisen', x, y, z, 0.05, 0.035, 2.5, 6, 0xffffff); sam.cyl('stoff', x, y + 2.15, z, r, 0.05, 0.42, 10, farbe); sam.cyl('stoff', x, y + 2.15, z, r, r, 0.05, 10, farbe, true);
	sam.cyl('farbe', x, y, z, 0.26, 0.26, 0.1, 8, 0x555555);
}
// Schirm geschlossen (bei Regen): Mast mit eng gefaltetem Stoff
export function schirmZu(sam, x, y, z, r = 1.7, farbe = 0xe9e2cc) {
	sam.cyl('eisen', x, y, z, 0.05, 0.035, 2.5, 6, 0xffffff); sam.cyl('stoff', x, y + 1.55, z, 0.13, 0.03, 0.95, 6, farbe); sam.cyl('farbe', x, y, z, 0.26, 0.26, 0.1, 8, 0x555555);
}
// Schirm je nach Wetter: offen oder geschlossen (zwei Gruppen, wernigerode_altstadt.js schaltet nach Regen um); ohne W.schirmSam gleich offen
export function schirmPaar(W, sam, x, y, z, r, farbe) { if (W.schirmSam) { schirm(W.schirmSam.so, x, y, z, r, farbe); schirmZu(W.schirmSam.sz, x, y, z, r, farbe); } else schirm(sam, x, y, z, r, farbe); }
// Sitzgruppe: Tisch + n Stühle (+ Schirm)
export function sitzgruppe(sam, x, y, z, n = 4, mitSchirm = true, farbe = 0xe9e2cc) {
	tisch(sam, x, y, z); for (let k = 0; k < n; k++) { const a = k * Math.PI * 2 / n + hash(x, z) * 2; stuhl(sam, x + Math.sin(a) * 0.62, y, z + Math.cos(a) * 0.62, a + Math.PI); }
	if (mitSchirm) schirm(sam, x, y, z, 1.7, farbe);
}
// Kundenstopper (A-Aufsteller) mit Kreidetafel
export function aufsteller(sam, x, y, z, ry = 0, tafel = true) {
	const c = Math.cos(ry), s = Math.sin(ry); if (sam.klein) { sam.box('farbe', x, y + 0.52, z, 0.55, 1.05, 0.2, ry, tafel ? 0x2d3a32 : 0x8a5a32); return; }
	for (const sd of [-1, 1]) sam.box('farbe', x + s * sd * 0.14, y + 0.52, z + c * sd * 0.14, 0.55, 1.05, 0.03, ry, tafel ? 0x2d3a32 : 0x8a5a32, sd * 0.2, 0);
	sam.box('farbe', x, y + 1.06, z, 0.58, 0.04, 0.34, ry, 0x6a4a2e);
}
// Markise: Stoffstreifen schräg über der Auslage; F = Wand, [u0,u1] breit, v Höhe der Wandkante, Tiefe t, Farben abwechselnd
export function markise(F, u0, u1, v, t = 1.4, f1 = 0xe9e0c8, f2 = 0xb23a2a, streifen = 0.35) {
	const n = Math.max(1, Math.round((u1 - u0) / streifen)), d = (u1 - u0) / n, fall = 0.55;
	for (let i = 0; i < n; i++) { const a = u0 + i * d, b = a + d, c = i % 2 ? f2 : f1; F.s.vier('stoff', F.P(a, v, 0.05), F.P(b, v, 0.05), F.P(b, v - fall, t), F.P(a, v - fall, t), [0, 0], [1, 0], [1, 1], [0, 1], c); F.s.vier('stoff', F.P(a, v - fall, t), F.P(b, v - fall, t), F.P(b, v - fall - 0.18, t), F.P(a, v - fall - 0.18, t), [0, 0], [1, 0], [1, 1], [0, 1], c); }
	F.strebe('eisen', u0, v - fall, u0, v, 0.03, 0.03, t - 0.02); F.box('eisen', u0, u1, v - fall - 0.02, v - fall + 0.02, t - 0.02, t + 0.02);
}
// Fahnenmast mit Flagge (Farben, Länge)
export function fahne(sam, x, y, z, h = 7, farben = [0x1a1a1a, 0xc3262e, 0xf1c231]) {
	sam.cyl('eisen', x, y, z, 0.09, 0.05, h, 8, 0xffffff); sam.kugel('gold', x, y + h + 0.05, z, 0.07, 8, 0xffffff);
	const hh = h * 0.2, w = h * 0.3; for (let i = 0; i < 3; i++) sam.vier('stoff', [x + 0.05, y + h - 0.2 - (i + 1) * hh / 3, z], [x + 0.05 + w, y + h - 0.2 - (i + 1) * hh / 3 - 0.15, z + 0.3], [x + 0.05 + w, y + h - 0.2 - i * hh / 3 - 0.15, z + 0.3], [x + 0.05, y + h - 0.2 - i * hh / 3, z], [0, 0], [1, 0], [1, 1], [0, 1], farben[i]);
}
// Außengastro-Zaun/Pflanztrog-Reihe (Holztrog) entlang einer Strecke
export function trogReihe(sam, x0, z0, x1, z1, y = 0, hy = null, abst = 1.3, blumen = 0xe0576a) {
	const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.floor(L / abst)), ry = Math.atan2(-(z1 - z0), x1 - x0);
	for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, yy = hy ? hy(x, z) : y; sam.box('farbe', x, yy + 0.3, z, L / n * 0.9, 0.6, 0.4, ry, 0x6a4a2e); for (let k = 0; k < 4; k++) sam.kugel('laub', x + (x1 - x0) / L * ((k - 1.5) * 0.28), yy + 0.68 + hash(k, i) * 0.1, z + (z1 - z0) / L * ((k - 1.5) * 0.28), 0.17, 6, k % 2 ? 0x3f7a35 : blumen); }
}
