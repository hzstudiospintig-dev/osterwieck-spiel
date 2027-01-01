// Bahnnetz (31.12.2026): Fahrzeuge. (1) Dieseltriebwagen, zweiteilig, Bauform LINT 41 (Maße nach Wikipedia „Alstom Coradia LINT“: 41,81 m lang, 2,75 m breit, 4,34 m hoch mit Klimageräten,
// zwei Wagenkästen auf drei Drehgestellen – das mittlere ist ein Jakobs-Drehgestell –, Drehzapfenabstand 16,5 m, vier Außentüren, Spitze aus GFK mit schräger Frontscheibe). Farben und Name: GESCHÄTZT, nicht nach Foto
// (weiß, roter Sockel, graues Dach; Betreibername „Harz-Regio“ ist abgewandelt, kein echtes Logo). (2) Güterzug zur Hütte: Streckendiesellok + Flachwagen mit Brammen (Maße geschätzt).
// Jeder Zug ist eine Gruppe aus wenigen Gittern (Körper, Lampen, je Wagenseite zwei Türflügel-Gitter); Türen schieben, Lampen leuchten nachts (emissiv). Die Pose setzt welt_bahnnetz.js über die Drehzapfenlagen.
import * as THREE from 'three';
import { Netz, hex } from './welt_bahnnetz_form.js';

const W = [0xe8e8e5, 0xc01a22, 0x8d9195, 0x4b4e52, 0x1a232e, 0x2a2c30].map(hex);   // weiß, rot, Dach grau, Unterflur, Glas, schwarz
const [WEISS, ROT, DACH, UNTER, GLAS, SCHWARZ] = W;
// Querschnitt (halbe Breite, Höhe über Schienenoberkante) – Sockel, Gürtel, Fensterband, Dachkante, Dach
const QS = [[1.25, 0.5], [1.375, 0.8], [1.375, 1.05], [1.375, 2.85], [1.33, 3.2], [1.1, 3.5], [0.6, 3.66], [0, 3.70]];
const farbeQ = k => k === 0 ? UNTER : k === 1 ? ROT : k <= 3 ? WEISS : k === 4 ? WEISS : DACH;     // Farbe des Streifens zwischen Punkt k und k+1

function schnitt(fw, fy) { return QS.map(([b, h]) => [b * fw, h > 1 ? 1 + (h - 1) * fy : h]); }
// Wagenkasten, Längsachse +x (vorne), Länge L; nase: +1 Kopf an +x, −1 Kopf an −x, 0 beide Enden flach
function kasten(netz, L, nase, tuerX) {
	const secs = [];   // [x, fw, fy]
	const nv = nase > 0, nh = nase < 0;
	const z0 = -L / 2, z1 = L / 2;
	const xs = [[z0, 1, 1]];
	if (nh) { xs.length = 0; xs.push([z0, 0.66, 0.76], [z0 + 0.2, 0.78, 0.8], [z0 + 0.8, 0.92, 0.88], [z0 + 1.5, 0.98, 0.96], [z0 + 2.2, 1, 1]); }
	if (nv) { xs.push([z1 - 2.2, 1, 1], [z1 - 1.5, 0.98, 0.96], [z1 - 0.8, 0.92, 0.88], [z1 - 0.2, 0.78, 0.8], [z1, 0.66, 0.76]); } else xs.push([z1, 1, 1]);
	const P = xs.map(([x, fw, fy]) => ({ x, q: schnitt(fw, fy) }));
	// Fensterlage im prismatischen Mittelteil (Fenster 1,05 m, Teilung 1,28 m, Türzonen ausgespart): dort bleibt die Wand offen (Glas dazwischen), damit man hinein- und hinaussieht
	let pa = null, pb = null; for (let i = 0; i < xs.length - 1; i++) if (xs[i][1] === 1 && xs[i + 1][1] === 1 && xs[i][2] === 1 && xs[i + 1][2] === 1) { pa = xs[i][0]; pb = xs[i + 1][0]; }
	const xa = nh ? z0 + 2.6 : z0 + 0.9, xb = nv ? z1 - 2.6 : z1 - 0.9, fen = [];
	{ let x = xa; while (x + 1.05 < xb) { const bei = tuerX.find(t => x + 1.05 > t - 0.85 && x < t + 0.85); if (bei !== undefined) { x = bei + 0.85; continue; } fen.push([x, x + 1.05]); x += 1.28; } }
	for (let i = 0; i < P.length - 1; i++) {
		const a = P[i], b = P[i + 1], nase_ = (nv && i >= P.length - 3) || (nh && i < 2), prism = a.x === pa && b.x === pb;
		for (let k = 0; k < QS.length - 1; k++) for (const sg of [-1, 1]) {
			if (prism && k === 2) continue;                      // Fensterband der Seitenwand: unten einzeln gebaut
			const A = [a.x, a.q[k][1], sg * a.q[k][0]], B = [b.x, b.q[k][1], sg * b.q[k][0]], C = [b.x, b.q[k + 1][1], sg * b.q[k + 1][0]], D = [a.x, a.q[k + 1][1], sg * a.q[k + 1][0]];
			let col = farbeQ(k);
			if (nase_ && k >= 2 && k <= 3 && Math.abs(A[2]) < 1.0 && A[1] > 1.4) col = GLAS;        // Frontscheibe
			if (sg > 0) netz.quad('zug', A, B, C, D, col); else netz.quad('zug', D, C, B, A, col);
		}
	}
	if (pa !== null) for (const sg of [-1, 1]) {
		const w = 1.375, q = (x0, x1, y0, y1, c, m = 'zug') => { const A = [x0, y0, sg * w], B = [x1, y0, sg * w], C = [x1, y1, sg * w], D = [x0, y1, sg * w]; if (sg > 0) netz.quad(m, A, B, C, D, c); else netz.quad(m, D, C, B, A, c); };
		let cur = pa; for (const [f0, f1] of fen) { if (f0 > cur) q(cur, f0, 1.05, 2.85, WEISS); cur = f1; } if (pb > cur) q(cur, pb, 1.05, 2.85, WEISS);
		for (const [f0, f1] of fen) { q(f0, f1, 1.05, 1.35, WEISS); q(f0, f1, 2.55, 2.85, WEISS); q(f0, f1, 1.35, 2.55, GLAS, 'glas'); }
	}
	// Dach von innen geschlossen: Dachschale (Punkte 3…7 des Querschnitts) als Innenfläche, nachts selbstleuchtend
	if (pa !== null) for (const sg of [-1, 1]) for (let k = 3; k < QS.length - 1; k++) {
		const d = 0.03, A = [pa, QS[k][1] - d, sg * (QS[k][0] - d)], B = [pb, QS[k][1] - d, sg * (QS[k][0] - d)], C = [pb, QS[k + 1][1] - d, sg * Math.max(0, QS[k + 1][0] - d)], D = [pa, QS[k + 1][1] - d, sg * Math.max(0, QS[k + 1][0] - d)];
		if (sg > 0) netz.quad('i', A, B, C, D, [0.9, 0.9, 0.88]); else netz.quad('i', D, C, B, A, [0.9, 0.9, 0.88]);
	}
	// Stirnflächen: flaches Ende grau (Faltenbalg schwarz), Kopf: unten rot, oben Scheibe, Lampenfelder; Fächer aus Dreiecken um die Mitte
	for (const [x, kopf, dir] of [[z1, nv, 1], [z0, nh, -1]]) {
		const q = P.find(p => p.x === x).q;
		for (let k = 0; k < q.length - 1; k++) {      // waagerechte Bänder quer über die Stirn
			const A = [x, q[k][1], -q[k][0]], B = [x, q[k][1], q[k][0]], C = [x, q[k + 1][1], q[k + 1][0]], D = [x, q[k + 1][1], -q[k + 1][0]];
			const ym = (q[k][1] + q[k + 1][1]) / 2, col = kopf ? (ym > 1.45 && ym < 3.3 ? GLAS : ym > 0.55 ? ROT : UNTER) : (k < 1 ? UNTER : SCHWARZ);
			if (dir > 0) netz.quad('zug', A, B, C, D, col); else netz.quad('zug', D, C, B, A, col);
		}
	}
	// Türnischen an den Seiten (dunkel; Flügel liegen davor)
	for (const sg of [-1, 1]) {
		const w = 1.375 + 0.006;
		for (const t of tuerX) {
			const A = [t - 0.72, 0.85, sg * w], B = [t + 0.72, 0.85, sg * w], C = [t + 0.72, 2.85, sg * w], D = [t - 0.72, 2.85, sg * w];
			if (sg > 0) netz.quad('zug', A, B, C, D, SCHWARZ); else netz.quad('zug', D, C, B, A, SCHWARZ);
			const Ai = [A[0], A[1], sg * 1.34], Bi = [B[0], B[1], sg * 1.34], Ci = [C[0], C[1], sg * 1.34], Di = [D[0], D[1], sg * 1.34];
			if (sg > 0) netz.quad('i', Ai, Bi, Ci, Di, [0.5, 0.52, 0.56]); else netz.quad('i', Di, Ci, Bi, Ai, [0.5, 0.52, 0.56]);
		}
	}
	// Innenraum: Wandverkleidung (hell, unten blaugrau), Decke hell, Haltestangen (Edelstahl), Kopfstützen
	if (pa !== null) {
		const wi = 1.345, hell = hex(0xd9d4c4), unten = hex(0x4d5a70), stahl = hex(0xb8bcc0);
		for (const sg of [-1, 1]) {
			const q = (x0, x1, y0, y1, c) => { const A = [x0, y0, sg * wi], B = [x1, y0, sg * wi], C = [x1, y1, sg * wi], D = [x0, y1, sg * wi]; if (sg > 0) netz.quad('zug', A, B, C, D, c); else netz.quad('zug', D, C, B, A, c); };
			let cur = pa; for (const [f0, f1] of fen) { if (f0 > cur) q(cur, f0, 1.05, 2.85, hell); cur = f1; } if (pb > cur) q(cur, pb, 1.05, 2.85, hell);
			const qi = (x0, x1, y0, y1, c) => { const w2 = wi - 0.004, A = [x0, y0, sg * w2], B = [x1, y0, sg * w2], C = [x1, y1, sg * w2], D = [x0, y1, sg * w2]; if (sg > 0) netz.quad('i', A, B, C, D, c); else netz.quad('i', D, C, B, A, c); };   // nachts selbstleuchtende Wandfläche (Stoff innen)
			cur = pa; for (const [f0, f1] of fen) { if (f0 > cur) qi(cur, f0, 1.05, 2.85, [1, 1, 1]); cur = f1; } if (pb > cur) qi(cur, pb, 1.05, 2.85, [1, 1, 1]);
			for (const [f0, f1] of fen) { qi(f0, f1, 0.8, 1.35, [0.78, 0.82, 0.92]); qi(f0, f1, 2.55, 2.85, [1, 1, 1]); }
			for (const [f0, f1] of fen) { q(f0, f1, 0.8, 1.05, unten); q(f0, f1, 1.05, 1.35, unten); q(f0, f1, 2.55, 2.85, hell); }
			q(pa, pb, 0.8, 1.05, unten);
		}
		netz.quad('zug', [pa, 3.5, -1.0], [pb, 3.5, -1.0], [pb, 3.5, 1.0], [pa, 3.5, 1.0], hex(0xe8e5d9));
		netz.quad('i', [pa, 3.495, -1.0], [pb, 3.495, -1.0], [pb, 3.495, 1.0], [pa, 3.495, 1.0], [0.9, 0.9, 0.9]);
		// Haltestangen rund Ø 3,6 cm nur an den Türen (Fußboden bis 2,45 m über dem Boden), Griffleiste Ø 3 cm über Kopf (1,9 m über dem Fußboden)
		const dual = (fn) => { fn('zug'); fn('i'); };
		for (const t of tuerX) for (const sx of [-1, 1]) for (const sz of [-1, 1]) dual(m => netz.zyl(m, t + sx * 0.85, 0.78, sz * 0.5, 0.018, 1.7, 8, stahl));
		for (const sz of [-1, 1]) dual(m => netz.box(m, (pa + pb) / 2, 2.68, sz * 0.5, (pb - pa) / 2 - 0.5, 0.015, 0.015, 1, 0, stahl, true));
	}
	// Innenraum: Boden, Sitze (blau) in Reihen zu den Fenstern hin
	netz.box('zug', 0, 0.78, 0, L / 2 - 0.1, 1.3, 0.02, 1, 0, hex(0x6b6f75), true);
	netz.quad('i', [-L / 2 + 0.1, 0.795, -1.3], [L / 2 - 0.1, 0.795, -1.3], [L / 2 - 0.1, 0.795, 1.3], [-L / 2 + 0.1, 0.795, 1.3], [0.45, 0.47, 0.52]);
	for (let x = (pa ?? -L / 2) + 1.2; x < (pb ?? L / 2) - 1.2; x += 1.0) {
		if (tuerX.some(t => Math.abs(x - t) < 1.2)) continue;
		for (const sg of [-1, 1]) for (const m of ['zug', 'i']) { const sc = m === 'i' ? [0.35, 0.5, 0.8] : hex(0x2f4e86); netz.box(m, x, 1.2, sg * 0.95, 0.22, 0.4, 0.16, 1, 0, sc, true); netz.box(m, x - 0.2, 1.55, sg * 0.95, 0.04, 0.4, 0.28, 1, 0, sc, true); netz.box(m, x - 0.2, 1.93, sg * 0.95, 0.05, 0.2, 0.1, 1, 0, hex(0x3d63a6), true); }
	}
	// Klimagerät auf dem Dach (graue Box), Dachlüfter
	netz.box('zug', 0, 3.98, 0, 1.4, 0.55, 0.3, 1, 0, DACH, true);
	// Unterflurkasten
	netz.box('zug', 0, 0.55, 0, L / 2 - 4.5, 1.1, 0.22, 1, 0, UNTER, true, true);
}
// Türflügel: ein Gitter je Wagenseite und Flügelseite (vorderer / hinterer Flügel), schiebt längs
function fluegel(tuerX, sg, vorn) {
	const n = new Netz(), w = 1.375 + 0.03;
	for (const t of tuerX) {
		const x0 = vorn ? t : t - 0.7, x1 = vorn ? t + 0.7 : t;
		const lag = [[0.85, 1.05, ROT], [1.05, 1.35, WEISS], [1.35, 2.55, GLAS], [2.55, 2.85, WEISS]];
		for (const [y0, y1, c] of lag) { const A = [x0, y0, sg * w], B = [x1, y0, sg * w], C = [x1, y1, sg * w], D = [x0, y1, sg * w]; if (sg > 0) n.quad('zug', A, B, C, D, c); else n.quad('zug', D, C, B, A, c); }
	}
	return n;
}

let _stoffe = null;
// Schein (Halo) und Lichtkegel nach Muster der Laternen (welt_amt.js: lichtSchein/lichtFleck): additive Bilder, Deckkraft nach Nachtwert
function scheinBild(w, h, farbe, form) {
	const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d');
	if (form === 'kegel') { const g = x.createRadialGradient(0, h / 2, 2, w * 0.35, h / 2, w * 0.75); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.45, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.save(); x.scale(1, 1); x.fillRect(0, 0, w, h); x.restore();
		// seitlich auslaufen lassen (Kegelrand)
		const m = x.createLinearGradient(0, 0, 0, h); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.3, 'rgba(0,0,0,0)'); m.addColorStop(0.7, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = m; x.fillRect(0, 0, w, h); }
	else { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function scheinStoffe() {
	const halo = scheinBild(64, 64, 0, 'halo'), add = o => ({ map: halo, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, sizeAttenuation: true, opacity: 0, ...o });
	return { halo, haloW: new THREE.PointsMaterial(add({ color: 0xfff2d0, size: 1.5 })), haloR: new THREE.PointsMaterial(add({ color: 0xff2a1a, size: 0.8 })), haloLampe: new THREE.PointsMaterial(add({ color: 0xffd08a, size: 2.4 })), haloBlink: new THREE.PointsMaterial(add({ color: 0xff2818, size: 6 })) };
}
export function zugStoffe() {
	if (_stoffe) return _stoffe;
	const k = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.2, side: THREE.DoubleSide }); k.userData.keinSchnee = true;
	const lw = new THREE.MeshStandardMaterial({ color: 0xf4f2e8, emissive: 0xfff3d0, emissiveIntensity: 0.15, roughness: 0.3 });
	const lr = new THREE.MeshStandardMaterial({ color: 0x6a1414, emissive: 0xff2020, emissiveIntensity: 0.1, roughness: 0.3 });
	const gl = new THREE.MeshStandardMaterial({ color: 0x24313f, emissive: 0xffc878, emissiveIntensity: 0, transparent: true, opacity: 0.3, roughness: 0.08, metalness: 0.3, side: THREE.FrontSide, depthWrite: false });   // von außen: nachts warm leuchtend gl.userData.keinSchnee = true;
	const innen = new THREE.MeshBasicMaterial({ color: 0x000000, vertexColors: true, side: THREE.DoubleSide, visible: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
	const glasI = new THREE.MeshStandardMaterial({ color: 0x24313f, transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0.3, side: THREE.BackSide, depthWrite: false }); glasI.userData.keinSchnee = true;   // Fensterglas von innen: fast klar, kein Eigenleuchten
	const kegel = new THREE.MeshBasicMaterial({ map: scheinBild(256, 128, 0, 'kegel'), color: 0xfff0c8, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, side: THREE.DoubleSide });
	return _stoffe = { zug: k, lampeW: lw, lampeR: lr, glas: gl, glasI, innen, kegel, ...scheinStoffe() };
}
const mesh = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = true; m.frustumCulled = true; return m; };
function lampen(wo, front, hinten) {
	const n = new Netz();
	for (const sg of [-1, 1]) {
		if (front !== null) { n.box('l', front + 0.03, 0.98, sg * 0.88, 0.03, 0.09, 0.07, 1, 0, [1, 1, 1], true); }
		if (hinten !== null) { n.box('l', hinten - 0.03, 0.98, sg * 0.88, 0.03, 0.09, 0.07, 1, 0, [1, 1, 1], true); }
	}
	if (front !== null) n.box('l', front - 0.4, 3.0, 0, 0.03, 0.09, 0.07, 1, 0, [1, 1, 1], true);   // Spitzenlicht oben (Dreilicht)
	return n;
}

// Sitzplätze (Wagenmaß: u längs nach vorn, v quer) wie die gebauten Sitzreihen: 2 + 2 beidseits, Türzonen frei; Blick nach vorn (+u)
export function sitzListe(w) {
	const L = 20.7, tuerX = w === 0 ? [6.2, -3.6] : [3.6, -6.2], pa = w === 0 ? -L / 2 : -L / 2 + 2.2, pb = w === 0 ? L / 2 - 2.2 : L / 2, r = [];
	for (let x = pa + 1.2; x < pb - 1.2; x += 1.0) { if (tuerX.some(t => Math.abs(x - t) < 1.2)) continue; r.push([x, -0.95], [x, 0.95]); }
	return r;
}
// Triebwagen: zwei Wagen, Gruppe G; wagen[i] = { g, tuer: [Gitter, …] mit userData.rich (±1) }
export function triebwagen() {
	const S = zugStoffe(), G = new THREE.Group(); G.name = 'triebwagen'; const wagen = [], L = 20.7;
	let anzeige = null;
	for (let w = 0; w < 2; w++) {
		const g = new THREE.Group(), tuerX = w === 0 ? [6.2, -3.6] : [3.6, -6.2], n = new Netz();
		kasten(n, L, w === 0 ? 1 : -1, tuerX);
		const geo = n.geometrien(); g.add(mesh(geo.zug, S.zug, 'korper')); if (geo.glas) { const gm = mesh(geo.glas, S.glas, 'glas'); gm.castShadow = false; gm.renderOrder = 3; g.add(gm); const gi = mesh(geo.glas, S.glasI, 'glasI'); gi.castShadow = false; gi.renderOrder = 3; g.add(gi); }
		// Decken-Leuchtbänder innen (nachts selbstleuchtend)
		const ni = new Netz(); for (const sg of [-1, 1]) ni.quad('i', [-L / 2 + 0.4, 3.38, sg * 0.45], [L / 2 - 0.4, 3.38, sg * 0.45], [L / 2 - 0.4, 3.38, sg * 0.75], [-L / 2 + 0.4, 3.38, sg * 0.75], [1, 1, 1]);
		for (const sg of [-1, 1]) ni.quad('i', [-L / 2 + 0.3, 2.9, sg * 1.30], [L / 2 - 0.3, 2.9, sg * 1.30], [L / 2 - 0.3, 3.2, sg * 1.20], [-L / 2 + 0.3, 3.2, sg * 1.20], [1, 1, 1]);
		const im = mesh(ni.geometrien().i, S.innen, 'innen'); im.castShadow = false; g.add(im);
		if (geo.i) { const iw = mesh(geo.i, S.innen, 'innenW'); iw.castShadow = false; g.add(iw); }
		const lamp = [];
		if (w === 0) {
			const lg = lampen(0, L / 2, null).geometrien();
			if (lg.l) { const m = mesh(lg.l, S.lampeW, 'lampeW'); m.castShadow = false; g.add(m); lamp.push(m); }
			// Schein an den drei Frontlichtern + Lichtkegel auf Gleis und Boden davor
			const ph = new THREE.BufferGeometry(); ph.setAttribute('position', new THREE.Float32BufferAttribute([L / 2 + 0.25, 0.98, -0.88, L / 2 + 0.25, 0.98, 0.88, L / 2 - 0.2, 3.0, 0], 3));
			const pts = new THREE.Points(ph, S.haloW); pts.frustumCulled = false; pts.renderOrder = 3; g.add(pts);
			const kg = new THREE.Mesh(new THREE.PlaneGeometry(30, 10).rotateX(-Math.PI / 2), S.kegel); kg.position.set(L / 2 + 15, 0.05, 0); kg.renderOrder = 2; kg.castShadow = false; g.add(kg);
			// Zielanzeige an der Front (Schrift gelb auf schwarz, selbstleuchtend)
			const k = document.createElement('canvas'); k.width = 256; k.height = 48; const tx = new THREE.CanvasTexture(k); tx.colorSpace = THREE.SRGBColorSpace;
			const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.22), new THREE.MeshBasicMaterial({ map: tx, fog: false })); pl.rotation.y = Math.PI / 2; pl.position.set(L / 2 + 0.03, 2.62, 0); g.add(pl);
			anzeige = (text) => { const c = k.getContext('2d'); c.fillStyle = '#080808'; c.fillRect(0, 0, 256, 48); c.fillStyle = '#ffb21c'; c.textAlign = 'center'; c.textBaseline = 'middle'; let fs = 30; c.font = `bold ${fs}px monospace`; while (c.measureText(text).width > 244 && fs > 12) { fs -= 2; c.font = `bold ${fs}px monospace`; } c.fillText(text, 128, 26); tx.needsUpdate = true; };
		} else {
			const rg = new Netz(); for (const sg of [-1, 1]) rg.box('l', -L / 2 - 0.03, 0.98, sg * 0.88, 0.03, 0.09, 0.07, 1, 0, [1, 1, 1], true); const m = mesh(rg.geometrien().l, S.lampeR, 'lampeR'); m.castShadow = false; g.add(m); lamp.push(m);
			const ph = new THREE.BufferGeometry(); ph.setAttribute('position', new THREE.Float32BufferAttribute([-L / 2 - 0.25, 0.98, -0.88, -L / 2 - 0.25, 0.98, 0.88], 3)); const pts = new THREE.Points(ph, S.haloR); pts.frustumCulled = false; pts.renderOrder = 3; g.add(pts);
		}
		const tuer = [];
		for (const sg of [-1, 1]) for (const vorn of [true, false]) { const fg = fluegel(tuerX, sg, vorn).geometrien().zug, m = mesh(fg, S.zug, 'tuer'); m.userData.rich = vorn ? 1 : -1; m.castShadow = false; g.add(m); tuer.push(m); }
		G.add(g); wagen.push({ g, tuer, laenge: L, lamp });
	}
	return { G, wagen, laenge: 41.8, zapfen: [4.4, 20.9, 37.4], offsetWagen: [0, 1], anzeige };
}

// ---------- Güterzug ----------
function bogie(n, x, c) {
	for (const sg of [-1, 1]) for (const dx of [-0.9, 0.9]) n.box('zug', x + dx, 0.46, sg * 0.72, 0.46, 0.04, 0.46, 1, 0, SCHWARZ, true);   // Radscheiben von der Seite (flach)
	n.box('zug', x, 0.7, 0, 1.45, 1.1, 0.12, 1, 0, c, true);
}
export function lok() {
	const S = zugStoffe(), g = new THREE.Group(), n = new Netz(), L = 14.7, B = 1.45, rot = hex(0x9c2a22), grau = hex(0x6d7175), dunkel = hex(0x2c2e31);
	// Vorbau-Lok (Bauform Streckendiesel, Führerhaus an beiden Enden): niedriger Mittelaufbau, höhere Kabinen
	n.box('zug', 0, 1.35, 0, L / 2, B, 0.55, 1, 0, grau, true, true);                  // Rahmen/Sockel
	n.box('zug', 0, 2.0, 0, L / 2 - 0.2, B - 0.05, 0.55, 1, 0, rot, true);             // Maschinenraum
	for (const s of [-1, 1]) {
		n.box('zug', s * 4.9, 2.35, 0, 1.9, B - 0.02, 1.05, 1, 0, rot, true);          // Führerhaus
		n.box('zug', s * 6.76, 2.55, 0, 0.04, B - 0.2, 0.6, 1, 0, GLAS, true);          // Frontscheibe
		n.box('zug', s * 4.9, 2.55, 0, 1.2, B + 0.008, 0.42, 1, 0, GLAS, true);         // Seitenfenster
	}
	n.box('zug', 0, 3.25, 0, 2.6, 0.9, 0.2, 1, 0, grau, true);                         // Dachlüfter
	bogie(n, -4.7, dunkel); bogie(n, 4.7, dunkel);
	g.add(mesh(n.geometrien().zug, S.zug, 'lok'));
	const lf = new Netz(), lr = new Netz();
	for (const sg of [-1, 1]) { lf.box('l', L / 2 + 0.01, 1.7, sg * 0.9, 0.03, 0.1, 0.1, 1, 0, [1, 1, 1], true); lr.box('l', -L / 2 - 0.01, 1.7, sg * 0.9, 0.03, 0.1, 0.1, 1, 0, [1, 1, 1], true); }
	lf.box('l', L / 2 - 0.4, 3.25, 0, 0.03, 0.1, 0.1, 1, 0, [1, 1, 1], true);
	const mw = mesh(lf.geometrien().l, S.lampeW, 'lampeW'), mr = mesh(lr.geometrien().l, S.lampeR, 'lampeR'); mw.castShadow = mr.castShadow = false; g.add(mw, mr);
	return { g, laenge: L, zapfen: [-4.7, 4.7].map(v => v + L / 2), lamp: [mw, mr] };
}
export function bramme() {
	const S = zugStoffe(), g = new THREE.Group(), n = new Netz(), L = 15.0, rost = hex(0x6a5648), stahl = hex(0x7e8083);
	n.box('zug', 0, 1.1, 0, L / 2, 1.4, 0.12, 1, 0, hex(0x3a3d40), true, true);        // Boden (Flachwagen)
	bogie(n, -5.1, hex(0x2c2e31)); bogie(n, 5.1, hex(0x2c2e31));
	for (let k = 0; k < 2; k++) for (let j = 0; j < 3; j++) n.box('zug', (k - 0.5) * 6.4, 1.22 + 0.13 + j * 0.27, 0, 3.0, 0.62, 0.135, 1, 0, j % 2 ? rost : stahl, true);   // Brammen: 6 m × 1,2 m × 0,27 m, drei Lagen
	for (const sg of [-1, 1]) for (const x of [-7.2, -3.8, 0, 3.8, 7.2]) n.box('zug', x, 1.55, sg * 1.38, 0.05, 0.05, 0.45, 1, 0, hex(0x44474a), true);   // Rungen
	g.add(mesh(n.geometrien().zug, S.zug, 'wagen'));
	return { g, laenge: L, zapfen: [-5.1, 5.1].map(v => v + L / 2), lamp: [] };
}
