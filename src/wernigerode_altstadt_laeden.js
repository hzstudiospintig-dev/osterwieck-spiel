// Wernigerode Altstadt (31.12.2026): Ladenfronten der Fußgängerzone – tiefe Laibung, Rahmen mit Sprossen/Kämpfer, Glas mit Spiegelung, dahinter zwei gemalte Ebenen (Innenraum + Auslage mit Puppen,
// Theke, Büchern, Tischen …, Atlas in wernigerode_altstadt_laeden_bild.js), Ladentür mit Griff und Öffnungszeiten, Schildband mit Namen, Markise/Ausleger, abends von innen warm beleuchtet und Lichtfleck auf dem Pflaster.
// Daten: daten/wernigerode_laeden.json (werkzeug/wernigerode_laeden_erzeuge.py: Fassadenstücke am Straßenraum + Ladenart aus OSM/Handliste), Handliste daten/orte/wernigerode_laeden_hand.json (Farben, Markise, Ausleger, Außenmöbel).
// Alle Teile gehen in wenige Gitter (ein Gitter je Stoff, eine Zelle für alle Läden); Sichtweite der Gruppe: wernigerode_altstadt.js (640 m).
import * as THREE from 'three';
import { Frame, hash } from './wernigerode_altstadt_bau.js';
import { markise, ausleger, kuebel, bank, aufsteller, sitzgruppe, schildStoff, schirmPaar } from './wernigerode_altstadt_dinge.js';
import { malAtlas, malNamen, zelleUV, namenUV, ZELLEN, NAMEN_FLACH } from './wernigerode_altstadt_laeden_bild.js';

const POOLS = []; let NAMEN = null;
export function ladenReset() { POOLS.length = 0; }
// warmes Leuchten (Nacht): Emissive × Eckfarbe, wie bei den anderen Stoffen der Altstadt
function nachtPatch(m) { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n #ifdef USE_COLOR\n totalEmissiveRadiance *= vColor.rgb;\n #endif'); }; }
export function ladenStoffe(S, welt, klein, gross = false) {
	const key = (klein ? 'k' : 'n') + (gross ? 'g' : ''); if (S.laden && S.ladenKey === key) return S.laden;
	if (S.laden) { S.laden.map?.dispose(); S.laden.dispose(); S.ladenV.dispose(); S.ladenName.map?.dispose(); S.ladenName.dispose(); S.ladenGlas.dispose(); }   // Stufenwechsel: neu malen
	S.ladenKey = key; const aniso = klein ? 2 : 8, t = malAtlas(aniso, klein, gross); NAMEN = malNamen(aniso);
	const mk = (o) => { const m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide, emissive: 0xffd9a0, emissiveMap: t, emissiveIntensity: 0, ...o }); m.userData.mass = [1, 1]; nachtPatch(m); return m; };
	S.laden = mk({}); S.ladenV = mk({ alphaTest: 0.45 });
	S.ladenName = new THREE.MeshStandardMaterial({ map: NAMEN.t, vertexColors: true, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide, emissive: 0xffd9a0, emissiveMap: NAMEN.t, emissiveIntensity: 0 }); S.ladenName.userData.mass = [1, 1]; nachtPatch(S.ladenName);
	S.ladenGlas = new THREE.MeshStandardMaterial({ color: 0x9fb4c4, roughness: 0.03, metalness: 0.3, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false, envMap: welt?.umgebung || null, envMapIntensity: 0.5 }); S.ladenGlas.userData.mass = [1, 1];
	return S.laden;
}
export function ladenNacht(S, n, welt) {
	if (!S.laden) return;
	S.laden.emissiveIntensity = S.ladenV.emissiveIntensity = n * 1.25; S.ladenName.emissiveIntensity = n * 0.35;
	if (welt?.umgebung && S.ladenGlas.envMap !== welt.umgebung) { S.ladenGlas.envMap = welt.umgebung; S.ladenGlas.needsUpdate = true; }
	for (const P of POOLS) { P.material.opacity = n * 0.85; P.visible = n > 0.02; }
}
// Ladenart aus Text der Handliste (nur für Schilderwahl bei bekannten Läden)
const ART_MK = { 0: [[0xe9e0c8, 0xa83030], [0xe9e0c8, 0x2f4f7a]], 1: [[0xe9dcc0, 0x6a3a22]], 5: [[0xe9e0c8, 0xb02a2a], [0xe9e0c8, 0x2f5a3a], [0xd9c7a0, 0x6a2a3a]], 6: [[0xf4ece0, 0xe08a9a]], 3: [[0xe9e0c8, 0x7a3a8a]], 13: [[0xe9e0c8, 0xa83030]], 9: [[0xe9e0c8, 0x3a3a3a]] };
const HOLZ = [0x3a2a22, 0x2c2a2e, 0x4a2a22, 0x2f3a34, 0x5a4030, 0x2a2e3a, 0x3a3a3a];
const FARBTON = { 0: 0.5, 1: 0.45, 5: 0.5, 13: 0.4 };   // Anteil mit Markise je Art
const hexOf = (s, d) => s ? parseInt(s, 16) : d;
const POOLEN = [];   // [x, y, z, Breite, Tiefe, nx, nz]

// Ein Laden (Schaufenster + Tür + Schildband) in Wandmaß: u0..u1 Breite, F = Wand
function einLaden(F, nah, u0, u1, art, o) {
	const klein = F.klein, h = (a, b = 0, c = 0) => hash(o.seed + a, b, c), holz = o.holz, Ws = u1 - u0, hochB = 2.58, sock = 0.55, T = 0.22;
	const rah = o.rah ?? holz;
	const doorW = Ws >= 2.5 ? 1.05 : Ws - 0.5, dLinks = h(1) < 0.5, ud0 = dLinks ? u0 + 0.12 : u1 - 0.12 - doorW, ud1 = ud0 + doorW;
	const w0 = dLinks ? ud1 + 0.1 : u0 + 0.1, w1 = dLinks ? u1 - 0.1 : ud0 - 0.1;   // Fensterbereich
	const Q = (mat, a, b, c, d, w, col, uv) => F.quad(mat, a, b, c, d, w, col, uv);
	const dunkel = new THREE.Color(rah).multiplyScalar(0.55).getHex();
	// Sockel (Brüstung) + Fensterbank
	Q('stein', u0, u1, -0.6, sock, T, 0xa8a090);
	if (!klein) { F.box('stein', u0 - 0.04, u1 + 0.04, sock - 0.02, sock + 0.06, 0, T + 0.05, 0xcfc6ac); Q('farbe', u0, u1, 0.05, sock - 0.12, T + 0.002, new THREE.Color(rah).multiplyScalar(1.15).getHex()); }
	// Pfosten und Sturz (Rahmen der ganzen Front)
	const pf = [u0, u1 - 0.14]; for (const u of pf) { if (klein) Q('balken', u, u + 0.14, sock, 2.8, T, rah, [[0, 0], [1, 0], [1, 1], [0, 1]]); else F.box('balken', u, u + 0.14, sock, 2.78, 0, T, rah); }
	if (klein) Q('balken', u0, u1, 2.52, 2.78, T, rah, [[0, 0], [1, 0], [1, 1], [0, 1]]); else F.box('balken', u0, u1, 2.52, 2.78, 0, T + 0.03, rah);
	// Fenster: 1–3 Felder
	if (w1 - w0 > 0.5) {
		const n = Math.max(1, Math.round((w1 - w0) / 2.1)), bw = (w1 - w0) / n, rueck = ZELLEN.rueck(art, Math.floor(h(2) * 2));
		for (let i = 0; i < n; i++) {
			const a = w0 + i * bw + 0.07, b = w0 + (i + 1) * bw - 0.07, sp = h(3, i) < 0.5, uvR = zelleUV(rueck, sp), uvV = zelleUV(ZELLEN.vorn(art), !sp && h(4, i) < 0.5), v0 = sock + 0.05, v1 = hochB;
			Q('laden', a, b, v0, v1, 0.045, 0x8a8a8a, uvR);                                     // Innenraum (hinten)
			if (!klein) { Q('ladenV', a + 0.02, b - 0.02, v0 + 0.02, v1 - 0.1, 0.15, 0xb4b4b4, uvV);         // Auslage (vorn, Alpha)
				const P = (uu, vv, ww) => F.P(uu, vv, ww), L = (A, B, C, D) => F.s.vier('farbe2', A, B, C, D, [0, 0], [1, 0], [1, 1], [0, 1], dunkel);   // Laibung: vier Flächen von der Rahmenkante bis zum Innenraum
				L(P(a, v0, T), P(a, v0, 0.045), P(a, v1, 0.045), P(a, v1, T)); L(P(b, v0, 0.045), P(b, v0, T), P(b, v1, T), P(b, v1, 0.045)); L(P(a, v1, T), P(a, v1, 0.045), P(b, v1, 0.045), P(b, v1, T)); L(P(a, v0, 0.045), P(a, v0, T), P(b, v0, T), P(b, v0, 0.045));
				// Podest der Auslage (Boden hinter dem Glas)
				F.s.vier('farbe2', P(a, v0 + 0.02, 0.05), P(b, v0 + 0.02, 0.05), P(b, v0 + 0.02, T), P(a, v0 + 0.02, T), [0, 0], [1, 0], [1, 1], [0, 1], 0x5a4a3a); }
			if (!klein) Q('ladenGlas', a, b, v0, v1, T - 0.035, 0xffffff, [[0, 0], [1, 0], [1, 1], [0, 1]]);   // Glas (Spiegelung der Umgebung)
			// Rahmen: Leisten vorn, Kämpfer (Oberlicht) und bei breiten Feldern ein Setzholz
			const f = 0.055, rf = rah; Q('balken', a - 0.02, a + f, v0 - 0.03, v1 + 0.02, T + 0.004, rf, [[0, 0], [1, 0], [1, 1], [0, 1]]); Q('balken', b - f, b + 0.02, v0 - 0.03, v1 + 0.02, T + 0.004, rf, [[0, 0], [1, 0], [1, 1], [0, 1]]);
			Q('balken', a, b, v0 - 0.03, v0 + f, T + 0.004, rf, [[0, 0], [1, 0], [1, 1], [0, 1]]); Q('balken', a, b, v1 - f, v1 + 0.02, T + 0.004, rf, [[0, 0], [1, 0], [1, 1], [0, 1]]);
			if (!klein) { Q('balken', a, b, 2.1 - 0.02, 2.1 + 0.03, T + 0.004, rf, [[0, 0], [1, 0], [1, 1], [0, 1]]); if (bw > 1.6) Q('balken', (a + b) / 2 - 0.025, (a + b) / 2 + 0.025, v0, 2.1, T + 0.004, rf, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
			if (o.art !== 16 && !klein) POOLEN.push([a, b]);
		}
	}
	// Tür: Laibung, Blatt mit Glas, Rahmen, Griff, Stufe, Öffnungszeiten
	{ const tc = hexOf(o.tuerFarbe, 0xffffff), tk = Math.floor(h(5) * 3), v0 = 0.04, v1 = 2.45, a = ud0, b = ud1;
		Q('laden', a, b, v0, v1, 0.07, tk === 1 ? 0xe0e0e0 : 0xe8e8e8, zelleUV(ZELLEN.tuer(tk), !dLinks));
		const f = 0.07; Q('balken', a - 0.02, a + f, v0, v1 + 0.04, T + 0.004, rah, [[0, 0], [1, 0], [1, 1], [0, 1]]); Q('balken', b - f, b + 0.02, v0, v1 + 0.04, T + 0.004, rah, [[0, 0], [1, 0], [1, 1], [0, 1]]); Q('balken', a, b, v1 - 0.03, v1 + 0.04, T + 0.004, rah, [[0, 0], [1, 0], [1, 1], [0, 1]]);
		if (!klein) { const P = (uu, vv, ww) => F.P(uu, vv, ww), L = (A, B, C, D) => F.s.vier('farbe2', A, B, C, D, [0, 0], [1, 0], [1, 1], [0, 1], dunkel);
			L(P(a, v0, T), P(a, v0, 0.07), P(a, v1, 0.07), P(a, v1, T)); L(P(b, v0, 0.07), P(b, v0, T), P(b, v1, T), P(b, v1, 0.07)); L(P(a, v1, T), P(a, v1, 0.07), P(b, v1, 0.07), P(b, v1, T));
			const gx = dLinks ? b - 0.17 : a + 0.17; F.box('gold', gx - 0.018, gx + 0.018, 0.85, 1.3, 0.085, 0.14, 0xffffff);   // Türgriff (Messing)
			F.box('stein', a - 0.1, b + 0.1, -0.03, 0.1, 0, T + 0.42, 0xbdb298);                                                        // Stufe
			const zx = dLinks ? b + 0.2 : a - 0.2; if (zx - 0.15 > u0 && zx + 0.15 < u1) Q('laden', zx - 0.14, zx + 0.14, 1.3, 1.7, T + 0.004, 0xffffff, zelleUV(ZELLEN.zeiten)); }
	}
	// Schildband mit Namen
	const idx = NAMEN.von(art), ni = idx[Math.floor(h(6) * idx.length) % idx.length], nb = Math.min(2.6, Ws - 0.3), nh = Math.min(0.5, nb / 4.6), cu = (u0 + u1) / 2;
	if (klein) Q('balken', u0, u1, 2.78, 3.26, T, rah, [[0, 0], [1, 0], [1, 1], [0, 1]]); else { F.box('balken', u0, u1, 2.78, 3.26, 0, T, rah); Q('balken', u0 - 0.04, u1 + 0.04, 3.26, 3.32, T + 0.03, rah, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
	Q('ladenName', cu - nb / 2, cu + nb / 2, 3.02 - nh / 2, 3.02 + nh / 2, T + 0.006, 0xffffff, namenUV(ni, NAMEN.zeilen));
	// Markise
	if (o.mk && Ws > 3.0) markise(F, u0 + 0.1, u1 - 0.1, 2.76, klein ? 0.9 : 1.25, o.mk[0], o.mk[1], klein ? 1.0 : 0.4);
	return { ud0, ud1, w0, w1, dLinks };
}

export function* baueLaeden(W, lz, nah, hyB, o, D, hand, alt) {
	const welt = W.welt, S = nah.S; ladenStoffe(S, welt, o.klein, o.ultra); const klein = o.klein; POOLEN.length = 0;
	const fr = D.fronten; let nLaden = 0, nHaus = 0, nF = 0, tri0 = lz.z;
	const pools = [];
	for (const f of fr) {
		const mx = (f.a[0] + f.b[0]) / 2, mz = (f.a[1] + f.b[1]) / 2, seed = Math.round(mx * 7 + mz * 13);
		let ox = f.a[0], oz = f.a[1]; const F0 = new Frame(lz, ox, 0, oz, f.n[0], f.n[1], klein);
		if ((f.b[0] - f.a[0]) * F0.ex + (f.b[1] - f.a[1]) * F0.ez < 0) { ox = f.b[0]; oz = f.b[1]; }
		const nx = f.n[0], nz = f.n[1], L = f.L; let gy = -1e9;
		for (let u = 0; u <= L; u += 0.8) { const x = ox + F0.ex * u + nx * 0.7, z = oz + F0.ez * u + nz * 0.7; gy = Math.max(gy, hyB(x, z)); }
		const F = new Frame(lz, ox, gy, oz, nx, nz, klein), ex = F.ex, ez = F.ez, x0 = alt?.[f.k] || {}, hd = f.x || {};
		const arts = f.art, nb = arts.length; nF++;
		if (arts[0] < 0) {   // Haustür statt Laden
			const du = L * (0.25 + 0.5 * hash(seed, 1)), a = du - 0.55, b = du + 0.55, T = 0.14, st = 0xbdb298;
			F.quad('stein', a - 0.18, b + 0.18, -0.4, 2.55, T, st); F.quad('laden', a, b, 0.0, 2.3, T + 0.01, 0xd0d0d0, zelleUV(ZELLEN.haus, hash(seed, 2) < 0.5)); F.quad('stein', a - 0.2, b + 0.2, 2.3, 2.5, T + 0.02, 0xd0c8b0);
			if (!klein) { F.box('stein', a - 0.25, b + 0.25, -0.03, 0.12, 0, T + 0.5, 0xbdb298); F.box('gold', b - 0.15, b - 0.11, 0.9, 1.25, T + 0.01, T + 0.07, 0xffffff); F.box('eisen', b + 0.28, b + 0.44, 1.2, 1.4, T, T + 0.04, 0xffffff); } nHaus++; continue;
		}
		const Wb = L / nb;
		for (let bi = 0; bi < nb; bi++) {
			const art = arts[bi], m0 = bi === 0 ? 0.22 : 0.06, m1 = bi === nb - 1 ? 0.22 : 0.06, u0 = bi * Wb + m0, u1 = (bi + 1) * Wb - m1; if (u1 - u0 < 1.8) continue;
			const holz = hexOf(hd.rah, HOLZ[Math.floor(hash(seed, bi, 3) * HOLZ.length)]), sd = seed + bi * 31;
			const mkc = hd.mk !== undefined ? (hd.mk ? [hexOf(hd.mk[0]), hexOf(hd.mk[1])] : null) : (hash(sd, 4) < (FARBTON[art] ?? 0.12) && ART_MK[art] ? ART_MK[art][Math.floor(hash(sd, 5) * ART_MK[art].length)] : null);
			const r = einLaden(F, nah, u0, u1, art, { art, seed: sd, holz, rah: holz, mk: mkc, tuerFarbe: null }); nLaden++;
			// Ausleger: Handliste oder Optik/Bäcker/Apotheke/Gold je Würfel
			if (!klein && (hd.aus || ((art === 7 || art === 1 || art === 4 || art === 8 || art === 3) && hash(sd, 6) < 0.4))) ausleger(F, r.dLinks ? u1 - 0.35 : u0 + 0.35, 3.75, (art * 5 + Math.floor(hash(sd, 7) * 16)) % 16, 0.6, 0.42, 0.85);
			const ux = F.ex, uz = F.ez, am = (u, d) => [ox + ux * u + nx * d, oz + uz * u + nz * d], uc = (u0 + u1) / 2, gAt = (px, pz) => hyB(px, pz);
			// Außenmöbel: nur wo gesehen (Handliste) oder bei Café/Eis mit Platz; Kleiderständer bei Mode; Aufsteller
			if (!klein) {
				if ((hd.sitz || ((art === 5 || art === 6) && hash(sd, 8) < 0.5)) && L > 3.2) { const [px, pz] = am(uc, 2.3); if (!welt.blockiert?.(px, pz, 0.7)) { { sitzgruppe(nah, px, gAt(px, pz), pz, hd.sitz || 2, false, 0xece4cc); if (art === 5) schirmPaar(W, nah, px, gAt(px, pz), pz, 1.7, 0xece4cc); } W.sperren.kreis(px, pz, 0.9, { mauer: true, oben: 1e4, top: 1e4 }); } }
				if (art === 0 && hash(sd, 9) < 0.6) { const [px, pz] = am(uc, 0.95), y = gAt(px, pz), ry = Math.atan2(-uz, ux); nah.box('eisen', px, y + 1.3, pz, 1.4, 0.03, 0.03, ry, 0xffffff); for (const s of [-1, 1]) nah.box('eisen', px + ux * s * 0.7, y + 0.65, pz + uz * s * 0.7, 0.03, 1.3, 0.03, 0, 0xffffff); for (let k = 0; k < 6; k++) { const t = (k - 2.5) * 0.22; nah.box('stoff', px + ux * t, y + 0.95, pz + uz * t, 0.04, 0.7, 0.34, ry, [0xc92a2a, 0x2f5f9a, 0xe9c46a, 0x3f7a45, 0xe8e0d0, 0x7a3a8a][k]); } W.sperren.kreis(px, pz, 0.7, { mauer: true, oben: 1e4, top: 1e4 }); }
				else if (hash(sd, 10) < 0.3) { const [px, pz] = am(r.dLinks ? u1 + 0.3 : u0 - 0.3, 0.95); aufsteller(nah, px, gAt(px, pz), pz, Math.atan2(nx, nz), true); W.sperren.kreis(px, pz, 0.4, { mauer: true, oben: 1e4, top: 1e4 }); }
				if (hd.kuebel || hash(sd, 11) < 0.2) for (const u of [u0 + 0.15, u1 - 0.15]) { const [px, pz] = am(u, 0.55); if (hash(sd, 12 + Math.round(u)) < 0.6 || hd.kuebel) { kuebel(nah, px, gAt(px, pz), pz, 0.34, [0xd8334a, 0xe9a32e, 0xd84a8a][Math.floor(hash(px, pz, 3) * 3)]); W.sperren.kreis(px, pz, 0.38, { mauer: true, oben: 1e4, top: 1e4 }); } }
				if (hd.bank) { const [px, pz] = am(uc, 1.2); bank(nah, px, gAt(px, pz), pz, Math.atan2(nx, nz)); }
				// Wandlaterne neben der Tür (nachts leuchtend)
				if (hash(sd, 13) < 0.5) { const lu = r.dLinks ? r.ud1 + 0.05 : r.ud0 - 0.05, q = F.P(lu, 2.35, 0.3), qx = F.P(lu, 2.35, 0.0); nah.box('eisen', (q[0] + qx[0]) / 2, 2.35 + gy, (q[2] + qx[2]) / 2, 0.03, 0.03, 0.3, F.ry, 0xffffff); nah.box('lampe', q[0], 2.2 + gy, q[2], 0.16, 0.26, 0.16, F.ry, 0xffffff); }
			}
			if (r.w1 - r.w0 > 1.0) pools.push([ox + ux * (r.w0 + r.w1) / 2 + nx * 1.1, oz + uz * (r.w0 + r.w1) / 2 + nz * 1.1, r.w1 - r.w0, ux, uz, nx, nz, art]);
		}
		if (nF % 12 === 0) yield;
	}
	// Lichtflecke vor den Schaufenstern (nachts): ein Gitter, additiv
	if (pools.length) {
		const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,200,130,0.9)'); g.addColorStop(0.55, 'rgba(255,175,95,0.35)'); g.addColorStop(1, 'rgba(255,150,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
		const P = [], U = [], I = []; pools.forEach(([px, pz, w, ux, uz, nx, nz, art], i) => { const hw = w / 2 + 0.7, hd = 1.5, y = hyB(px, pz) + 0.045; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const qx = px + ux * a * hw + nx * b * hd, qz = pz + uz * a * hw + nz * b * hd; P.push(qx, hyB(qx, qz) + 0.045, qz); } U.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2); });
		const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gm.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); gm.setIndex(I);
		const t = new THREE.CanvasTexture(c); const POOL = new THREE.Mesh(gm, new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); POOL.frustumCulled = false; POOL.renderOrder = 11; POOL.name = 'altstadt-laeden-licht'; nah.poolMesh = POOL; POOLS.push(POOL); return POOL;
	}
	W.altstadtLaeden = { fronten: nF, laeden: nLaden, haustueren: nHaus, tris: Math.round((lz.z - tri0) / 3) };
	return null;
}
