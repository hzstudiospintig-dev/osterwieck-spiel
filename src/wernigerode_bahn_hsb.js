// Wernigerode, Paket „bahn“: HSB-Bahnhof Westerntor (Gebäude nach LoD2, Bahnsteige mit Granitkante, Bänke, Lampen, Schilder, stehender Dampfzug)
// und HSB-Betriebswerk (Lokschuppen, Werkstatt, Anbau aus Backstein, Drehscheibe mit Geländer, Kohlenbansen mit Gittermast, Wasserkran).
// Nach Commons-Fotos (nur angesehen): „J39 853 Bf Wernigerode Westerntor, EG“, „J39 847 …“, „Bw Wernigerode (50790095623)“, „Bw Wernigerode 08.06.12 w“.
import * as THREE from 'three';
import { Sam } from './brocken_geo.js';
import { schildQuad } from './wernigerode_bahn_stoffe.js';
import { bauLok, bauWagen, posAuf, laenge, glatt } from './brocken_bahn.js';
import { strebe } from './brocken_teile.js';
import { WT_BF, WT_ANBAU, BW_STELLWERK } from './wernigerode_bahn_daten.js';
import { newell, imVieleck2, baueDach } from './brocken_geo.js';
import { ST, wand, zuWelt, kastenU, komplex, fensterReihen, ohneUeberlapp, bahnsteig, rechteck, imPoly2, laterneStab, bank, schornstein } from './wernigerode_bahn_bau.js';

const PI = Math.PI;
// Schild als dünne Platte auf zwei Pfosten (liest sich von beiden Seiten)
function schildTafel(D, S, name, x, y, z, ry, w, h) {
	for (const sg of [-1, 1]) D.box('farbe', x + Math.cos(ry) * sg * (w / 2 - 0.08), y + 1.1, z - Math.sin(ry) * sg * (w / 2 - 0.08), 0.07, 2.2, 0.07, ry, 0x3a3d40);
	schildQuad(D, name, x, y + 2.0, z, ry, w, h);
}
const flaeche2 = r => { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return a / 2; };
export const nahPunkt = (poly, x, z) => { let best = null, bd = 1e9; for (let i = 0; i < poly.length - 1; i++) { const a = poly[i], b = poly[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; best = { x: px, z: pz, d, dx: dx / Math.hypot(dx, dz), dz: dz / Math.hypot(dx, dz) }; } } return best; };
export const gleisLinien = W => W.d.gleise.map(g => { const P = []; for (let i = 0; i < g.p.length; i += 2) P.push([g.p[i], g.p[i + 1]]); return P; });

// ---------- Möblierung entlang einer Bahnsteigfläche ----------
function bahnsteigMoebel(D, S, ring, gleise, o) {
	const R = rechteck(ring), hy = ST.hy, y0 = o.h;
	const naechste = (x, z) => { let m = 1e9; for (const g of gleise) { const q = nahPunkt(g, x, z); if (q && q.d < m) m = q.d; } return m; };
	const dist = (x, z) => naechste(x, z), ex = R.c, ez = R.s;
	// Seite des Gleises: +1 oder -1 senkrecht zur Längsachse
	const sp = [-ez, ex], mk = (u, v) => [R.x + ex * u + sp[0] * v, R.z + ez * u + sp[1] * v];
	const dp = dist(...mk(0, 1.6)), dm = dist(...mk(0, -1.6)), gs = dp < dm ? 1 : -1;       // gs = Seite zum Gleis
	let k = 0;
	for (let u = -R.a / 2 + 6; u < R.a / 2 - 4; u += o.abstand) {
		const [x, z] = mk(u, -gs * 0.9); if (!imPoly2(x, z, ring)) continue; const y = hy(x, z) + y0;
		const ry = Math.atan2(sp[0] * gs, sp[1] * gs);   // Blick zum Gleis
		if (k % 2 === 0) bank(D, x, y, z, ry, 1.8, 0x6a4a30);
		else { const [lx, lz] = mk(u, -gs * 1.3); if (imPoly2(lx, lz, ring)) laterneStab(D, lx, hy(lx, lz) + y0, lz, 4.6, 0x3a3d40, Math.atan2(sp[0] * gs, sp[1] * gs), 0.55, true); }
		k++;
	}
	return { R, gs, mk };
}

// ============================================================ HSB-Bahnhof Westerntor ============================================================
// Zuordnung (OSM + LoD2 geklärt): Bahnhofsgebäude = OSM-Weg 71232646 (train_station, 1 Geschoss, Satteldach) = LoD2 0003Qfgm (+ Anbau 00072W19), unmittelbar am Bahnsteig (x 4976 / z 14706).
// 0003Qfgf (x 4929 / z 14774) ist laut OSM ein Geschäftshaus Ilsenburger Straße 5 (retail/commercial) und kein Bahnhof: bleibt hier als Geschäftshaus, ohne Bahnbezug.
function stationsHaus(W, M, D, b, o) {
	const rot = 0x6b241f; let tuer = null;
	// Giebelwand zur Straße (größte hohe Wand mit Normale nach Süden = +z)
	let best = 0; b.w.forEach((w, i) => { const P = []; for (let k = 0; k < w.length; k += 3) P.push([w[k], w[k + 1], w[k + 2]]); const n = newell(P), hn = Math.hypot(n[0], n[2]); if (hn < 0.9 || n[2] / hn < 0.7) return; const ym = Math.max(...P.map(p => p[1])) - b.g, L = Math.max(...P.map(p => Math.hypot(p[0] - P[0][0], p[2] - P[0][2]))); if (ym > 8 && L > best) { best = L; tuer = i; } });
	komplex(M, D, b, {
		dach: 'dachRot', dachFarbe: 0xeedcd0, flach: 'kies', flachFarbe: 0x85817a, traufe: 0x7c7f82, first: 0x7a3a2c,
		wand: I => {
			const gie = I.idx === tuer, ho = I.ymax - I.g;
			return {
				zonen: ho > 3 ? [[3.2, 'putz', 0xf6f2e6], [Infinity, 'brett', 0xffffff]] : [[Infinity, 'putz', 0xf6f2e6]], fuss: 1.2, basis: I.g, sockel: I.boden ? { h: 0.4, stoff: 'bruchBraun', farbe: 0xcfc8ba, vor: 0.05 } : null,
				oeff: J => {
					const out = [], um = (J.umin + J.umax) / 2;
					if (gie) {
						out.push({ u0: um - 1.0, y0: J.ymin + 0.004, w: 2.0, h: 2.3, art: 'tuer', tuer: 0x4a1c18, glasOben: true, tiefe: 0.3, rahmen: rot, sturz: 0x4a1c18 });
						for (const sg of [-1, 1]) kastenU(D, J.A, 'farbe', um + sg * 2.2 - 0.12, um + sg * 2.2 + 0.12, J.ymin, J.ymin + 2.9, 0.1, 0.5, 0x4a1c18);     // Holzstützen unter dem Giebel
						kastenU(D, J.A, 'farbe', um - 2.45, um + 2.45, J.ymin + 2.9, J.ymin + 3.2, 0.1, 0.5, 0x4a1c18);
						schildQuad(D, 'schildBf', ...zuWelt(J.A, um, J.ymin + 3.75, 0.1), Math.atan2(J.A.nx, J.A.nz), 4.6, 0.58);
						for (const sg of [-1, 1]) out.push({ u0: um + sg * 3.0 - 0.55, y0: J.ymin + 0.9, w: 1.1, h: 1.45, rahmen: rot, kreuz: 1, tiefe: 0.26, bankFarbe: 0xcfc6b0, dunkel: 0.4 });
					} else if (I.L > 3.2 && I.H > 3) out.push(...fensterReihen(J, { etage: 3.3, bruestung: 0.9, w: 1.1, h: 1.45, abstand: 2.7, rand: 1.0, obenFrei: 1.8, maxEtagen: 1, rahmen: rot, kreuz: 1, tiefe: 0.26, bankFarbe: 0xcfc6b0, dunkel: 0.45 }));
					return ohneUeberlapp(out);
				},
			};
		},
	});
	for (const f of b.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben });
}
export function hsbBahnhof(W, c, M, D) {
	const S = ST.S, hy = ST.hy, gleise = gleisLinien(W);
	stationsHaus(W, M, D, WT_BF, {}); stationsHaus(W, M, D, WT_ANBAU, {});
	// Geschäftshaus Ilsenburger Straße 5 (LoD2 0003Qfgf): Putz hell, Schaufenster im Erdgeschoss, Flachdach
	const b = W.d.bauten.find(q => q.id === '0003Qfgf');
	if (b) {
		komplex(M, D, b, { dach: 'dachMatt', dachFarbe: 0xe8dcd4, flach: 'kies', flachFarbe: 0x85817a, traufe: 0x8c9094,
			wand: I => ({ zonen: [[Infinity, 'putz', 0xe9e4d6]], fuss: 1.4, basis: I.g, gesims: { h: 0.3, stoff: 'farbe', farbe: 0xbdb6a6, vor: 0.16 }, sockel: I.boden ? { h: 0.4, stoff: 'sandstein', farbe: 0xb8b0a0, vor: 0.05 } : null,
				oeff: J => ohneUeberlapp(fensterReihen(J, { etage: 3.3, bruestung: 1.0, bruestungEG: 0.8, hEG: 1.9, w: 1.5, h: 1.5, abstand: 3.0, rand: 1.2, obenFrei: 0.9, rahmen: 0xe9e6dc, kreuz: 1, tiefe: 0.26, bankFarbe: 0xc9c1ae, dunkel: 0.5 })) }) });
		for (const f of b.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben });
	}
	// Bahnsteigdach (flaches Pultdach auf dunkelroten Holzstützen; Dachkante ≥ 1,8 m, Stützen 2,2 m von der Gleismitte, sonst streift der Zug) vor dem Empfangsgebäude, Fahrplankästen an der Gleisseite, Bänke darunter
	{
		const pl = W.d.bahnsteige[0].p, xm = z => { const xs = []; for (let i = 0, j = pl.length - 2; i < pl.length; j = i, i += 2) if ((pl[i + 1] > z) !== (pl[j + 1] > z)) xs.push(pl[i] + (pl[j] - pl[i]) * (z - pl[i + 1]) / (pl[j + 1] - pl[i + 1])); return xs.length >= 2 ? (Math.min(...xs) + Math.max(...xs)) / 2 : null; };
		for (let z = 14692; z < 14722; z += 3.6) { const x = xm(z + 1.8); if (x == null) continue; const h = hy(x, z) + 0.3;
			M.box('farbe', x - 0.7, h + 3.1, z + 1.8, 3.6, 0.16, 3.7, 0, 0x5a2a22); M.box('farbe', x - 0.7, h + 3.2, z + 1.8, 3.7, 0.05, 3.8, 0, 0x7a3a2c); D.box('lampeA', x - 0.2, h + 3.0, z + 1.8, 0.9, 0.04, 0.3, 0, 0xffffff);
			D.box('farbe', x + 0.85, h + 1.55, z + 0.1, 0.2, 3.1, 0.2, 0, 0x4a1c18); }
		for (const z of [14700.5, 14709]) { const x = xm(z); if (x == null) continue; const h = hy(x, z) + 0.3; D.box('farbe', 4992.5, h + 1.5, z, 0.08, 1.1, 0.8, 0, 0x2e3a4a); D.box('farbe', 4992.55, h + 1.5, z, 0.08, 0.95, 0.66, 0, 0xf4f0e0); }
		for (const z of [14703, 14712]) { const x = xm(z); if (x != null) bank(D, x + 0.4, hy(x, z) + 0.3, z, -PI / 2, 1.8, 0x6a4a30); }
	}
	// Bahnsteige (OSM-Flächen), 30 cm hoch, Granitkante zum Gleis; Bänke, Lampen
	W.d.bahnsteige.forEach((pl, i) => {
		bahnsteig(M, D, pl.p, 0.30, gleise); const m = bahnsteigMoebel(D, S, pl.p, gleise, { h: 0.30, abstand: 24 });
		// Schilder am Ende und in der Mitte
		const name = 'schildWT';
		for (const u of [-m.R.a / 2 + 12, 0, m.R.a / 2 - 12]) { const [x, z] = m.mk(u, -m.gs * 1.2); if (imPoly2(x, z, pl.p)) schildTafel(D, S, name, x, hy(x, z) + 0.3, z, Math.atan2(-m.gs * (-m.R.s), -m.gs * m.R.c) + 0, 2.0, 1.0); }
	});
	// stehender Dampfzug auf dem Ausweichgleis (x ≈ 5001–5007). Das durchgehende Gleis x ≈ 4995–5001 („Harzquerbahn“) muss frei bleiben: dort fahren und halten die Züge (src/welt_bahnnetz.js, 01.01.2027)
	const beiZ = (g, z) => { for (let i = 0; i + 3 < g.p.length; i += 2) { const a = g.p[i + 1], b = g.p[i + 3]; if ((a - z) * (b - z) <= 0 && a !== b) return g.p[i] + (g.p[i + 2] - g.p[i]) * (z - a) / (b - a); } return 1e9; };
	const gl = W.d.gleise.filter(g => g.spur < 1400 && Math.abs(beiZ(g, 14720) - 5000.8) < 1.5 && Math.abs(beiZ(g, 14660) - 5007.2) < 1.5)[0];
	if (gl) zugStellen(W, gl, D, { zStart: 14724, wagen: 4 });
}

// Zug: Lok vorn (Blick nach Süden), Wagen dahinter nach Norden. Neue Lok und Wagen aus brockenbahn_lok.js / brockenbahn_wagen.js (Baureihe 99.23–24 nach Schnittzeichnung),
// einmal in Standstellung in das Detail-Gitter D eingebrannt (Räder und Stangen als Instanzen mitgenommen) → kein eigener Zeichenaufruf. Fällt zurück auf brocken_bahn.js.
function backe(D, G) {
	G.updateMatrixWorld(true); const M4 = new THREE.Matrix4();
	G.traverse(o => { if (!o.isMesh || (o.material.map && !o.material.vertexColors)) return; const mat = o.material, farbe = mat.vertexColors ? -1 : (mat.color ? mat.color.getHex() : 0x333333);
		if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M4); D.geo('farbe', o.geometry, new THREE.Matrix4().multiplyMatrices(o.matrixWorld, M4), farbe); } }
		else D.geo('farbe', o.geometry, o.matrixWorld, farbe); });
}
async function neueFahrzeuge() { try { const [a, b] = await Promise.all([import('./brockenbahn_lok.js'), import('./brockenbahn_wagen.js')]); return { Lok: a.Lok, LOK: a.LOK, wagenBauen: b.wagenBauen, WAGEN: b.WAGEN }; } catch (e) { return null; } }
const FAHRZEUGE = await neueFahrzeuge();   // Top-Level-await: fehlt die neue Lok, bleibt die alte aus brocken_bahn.js
// einzelne stehende Fahrzeuge (Lok / Wagenzug) in das Detail-Gitter einbrennen: Lage x/z, Fahrtrichtung (dx, dz) auf dem Gleis
export function stelleLok(D, x, z, dx, dz, nr = 0) {
	const F = ST.klein ? null : FAHRZEUGE, l = Math.hypot(dx, dz) || 1, a = Math.atan2(dz / l, -dx / l);
	if (!F) { const m = bauLok(ST.S, '99 7299-9'); m.position.set(x, ST.hy(x, z) + 0.34, z); m.rotation.y = a; const G0 = new THREE.Group(); G0.add(m); backe(D, G0); return { schlot: [x, ST.hy(x, z) + 4, z] }; }   // kleine Stufen: einfache Lok
	const lok = new F.Lok(ST.S, { klein: ST.klein }); lok.anim(0, 0);
	lok.G.position.set(x, ST.hy(x, z) + 0.205, z); lok.G.rotation.set(0, a, 0); const G = new THREE.Group(); G.add(lok.G); backe(D, G); return { schlot: [x + Math.cos(a) * F.LOK.schlotX, ST.hy(x, z) + 0.205 + F.LOK.schlotY, z - Math.sin(a) * F.LOK.schlotX] };
}
export function stelleWagen(D, x, z, dx, dz, n = 3) {
	const F = ST.klein ? null : FAHRZEUGE, l = Math.hypot(dx, dz) || 1, a = Math.atan2(dz / l, -dx / l);
	if (!F) { const w0 = bauWagen(ST.S), G0 = new THREE.Group(); for (let i = 0; i < n; i++) { const m = i ? w0.clone() : w0, s = (i - (n - 1) / 2) * 12.6, px = x + dx / l * s, pz = z + dz / l * s; m.position.set(px, ST.hy(px, pz) + 0.34, pz); m.rotation.y = a; G0.add(m); } backe(D, G0); return true; }
	const R = F.wagenBauen(ST.S, n, { klein: ST.klein }), m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)), one = new THREE.Vector3(1, 1, 1);
	const ux = dx / l, uz = dz / l; let kb = 0;
	for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * (F.WAGEN.laenge + 0.35), px = x + ux * s, pz = z + uz * s, py = ST.hy(px, pz) + 0.205; m.compose(new THREE.Vector3(px, py, pz), q, one); R.kasten.setMatrixAt(i, m); R.glas.setMatrixAt(i, m);
		for (const e of [-1, 1]) { const qx = px + ux * e * F.WAGEN.zapfen, qz = pz + uz * e * F.WAGEN.zapfen; m.compose(new THREE.Vector3(qx, ST.hy(qx, qz) + 0.205, qz), q, one); R.dreh.setMatrixAt(kb++, m); } }
	for (const mm of [R.kasten, R.glas]) mm.count = n; R.dreh.count = kb; const G = new THREE.Group(); G.add(R.G); backe(D, G); return true;
}
function zugStellen(W, gl, D, o) {
	const S = ST.S, hy = ST.hy, L = glatt(gl.p, 0.9, 2), lang = laenge({ L }), Y = L.map(p => hy(p[0], p[1])), g = { L, y: Y };
	let s0 = 0, acc = 0; for (let i = 1; i < L.length; i++) { acc += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); if (L[i][1] <= o.zStart) { s0 = acc; break; } }
	const G = new THREE.Group(), pose = (s, dx = 0) => { const p = posAuf(g, s + dx, 0.0), a = Math.atan2(p.dz, -p.dx); return { p, a }; };
	const F = ST.klein ? null : FAHRZEUGE;   // kleine Stufen: die einfachen Fahrzeuge aus brocken_bahn.js
	if (F) {   // neue Fahrzeuge: Lok (+x = Fahrtrichtung, Nullpunkt = Mitte), Wagenkasten, Drehgestelle als Instanzen
		const lok = new F.Lok(S, { klein: ST.klein }); lok.anim(0, 0); const sL = s0 + F.LOK.laenge / 2 + 1, sp = 0.35, hoch = 0.34 + 0.0;
		const pl = pose(sL); lok.G.position.set(pl.p.x, pl.p.y + hoch - 0.135, pl.p.z); lok.G.rotation.set(0, pl.a, 0); G.add(lok.G);
		ST.dampf.push({ x: pl.p.x + Math.cos(pl.a) * F.LOK.schlotX, y: pl.p.y + hoch - 0.135 + F.LOK.schlotY, z: pl.p.z - Math.sin(pl.a) * F.LOK.schlotX, s: 0 });
		const n = o.wagen, R = F.wagenBauen(S, n, { klein: ST.klein }); let sR = sL + F.LOK.laenge / 2 + sp, k = 0, kb = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
		for (let i = 0; i < n && sR + F.WAGEN.laenge < lang - 4; i++) {
			const sc = sR + F.WAGEN.laenge / 2, c = pose(sc); q.setFromEuler(new THREE.Euler(0, c.a, 0)); P.set(c.p.x, c.p.y + hoch - 0.135, c.p.z); m.compose(P, q, one); R.kasten.setMatrixAt(k, m); R.glas.setMatrixAt(k, m); k++;
			for (const e of [-1, 1]) { const d = pose(sc, e * F.WAGEN.zapfen), q2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, d.a, 0)); m.compose(new THREE.Vector3(d.p.x, d.p.y + hoch - 0.135, d.p.z), q2, one); R.dreh.setMatrixAt(kb++, m); }
			sR += F.WAGEN.laenge + sp;
		}
		for (const mm of [R.kasten, R.glas]) mm.count = k; R.dreh.count = kb; G.add(R.G);
	} else {
		const lok = bauLok(S, '99 7299-9'), bl = new THREE.Box3().setFromObject(lok), wagen = bauWagen(S), bw = new THREE.Box3().setFromObject(wagen), hw = (bw.max.x - bw.min.x) / 2, cx = (bw.max.x + bw.min.x) / 2;
		const setze = (m, s) => { const { p, a } = pose(s); m.position.set(p.x, p.y + 0.34, p.z); m.rotation.y = a; G.add(m); return { p, a }; };
		const sL = s0 + 7, l = setze(lok, sL);
		ST.dampf.push({ x: l.p.x + Math.cos(l.a) * 3.7, y: l.p.y + 0.34 + 3.85, z: l.p.z - Math.sin(l.a) * 3.7, s: 0 });
		let sR = sL - bl.min.x + 0.2; for (let i = 0; i < o.wagen && sR + 2 * hw < lang - 4; i++) { const m = i ? wagen.clone() : wagen; setze(m, sR + hw - cx); sR += 2 * hw + 0.25; }
	}
	backe(D, G);
}   // Dampfwolken-Mesh erzeugt wernigerode_bahn.js nach allen Bauten (dampfMesh, ST.dampf)
// Dampf: weiche Wölkchen (Billboards mit Verlauf, je Wolke eigene Größe und Alter), nur aus der Uhrzeit berechnet
export function dampfMesh(nLok) {
	const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(240,240,240,0.4)'); gr.addColorStop(1, 'rgba(230,230,230,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
	const tex = new THREE.CanvasTexture(k), N = 14 * Math.max(1, nLok), geo = new THREE.PlaneGeometry(1, 1), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); al.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aAlpha', al);
	const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex } }, transparent: true, depthWrite: false, vertexShader: `attribute float aAlpha; varying vec2 vUv; varying float vA; void main(){ vUv = uv; vA = aAlpha; vec3 c = (modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xyz; float s = length(instanceMatrix[0].xyz); vec4 mv = viewMatrix * vec4(c, 1.); mv.xy += position.xy * s; gl_Position = projectionMatrix * mv; }`, fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.94), texture2D(map, vUv).a * vA); }` });
	const m = new THREE.InstancedMesh(geo, mat, N); m.frustumCulled = false; m.name = 'bahn-dampf'; m.count = N; return m;
}
export function dampfUpdate(jetzt) {
	const m = ST.dampfMesh; if (!m) return; const T = jetzt / 1000, mat = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), al = m.geometry.getAttribute('aAlpha'); let i = 0;
	for (const d of ST.dampf) for (let k = 0; k < 14; k++) {
		const hs = Math.abs(Math.sin((k + 1) * 12.9898)) , ph = ((T * (0.11 + hs * 0.03) + k / 14) % 1), s = 0.35 + ph * 1.9 * (0.8 + hs * 0.5), h = ph * 5.0;
		p.set(d.x + Math.sin(T * 0.3 + k * 1.7) * 0.3 * ph + ph * (1.0 + hs * 0.8), d.y + h, d.z + Math.cos(T * 0.25 + k * 2.3) * 0.35 * ph); sc.set(s, s, s); mat.compose(p, q, sc); m.setMatrixAt(i, mat);
		al.setX(i, Math.pow(Math.sin(Math.PI * Math.min(1, ph * 1.05)), 0.8) * 0.3); i++;
	}
	m.instanceMatrix.needsUpdate = true; al.needsUpdate = true; m.count = i;
}

// ============================================================ HSB-Betriebswerk ============================================================
export function betriebswerk(W, c, M, D) {
	const S = ST.S, hy = ST.hy, gleise = gleisLinien(W), id = k => W.d.bauten.find(q => q.id === k);
	const sperr = b => { for (const f of b.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben }); };
	const flaeche = r => { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return a / 2; };
	// Hallen mit FLACHDACH (nach Foto „Bw Wernigerode 08.06.12 w“; LoD2 hat Giebeldächer): Grundriss und Firsthöhe aus LoD2, Wände als Paneel mit Betonpfeilern, Rolltoren an den Nordfronten,
	// Oberlichtband, zwei runde Rauchabzüge auf dem Dach. Jeder Teilgrundriss wird als Kasten bis zur Firsthöhe hochgezogen.
	const halle = (b, tore) => {
		const dachY = (x, z) => { let m = -1e9; for (const d of b.d) { const P = []; for (let i = 0; i < d.length; i += 3) P.push([d[i], d[i + 1], d[i + 2]]); const n = newell(P); if (Math.abs(n[1]) < 0.2) continue; if (!imVieleck2(x, z, P.map(p => [p[0], p[2]]))) continue; const y = P[0][1] - (n[0] * (x - P[0][0]) + n[2] * (z - P[0][2])) / n[1]; if (y > m) m = y; } return m; };
		const ringe = b.f.filter(f => f.length >= 8 && Math.abs(flaeche2(f)) > 30), grosse = Math.max(...ringe.map(r => Math.abs(flaeche2(r))));
		let ri = 0;
		for (const r of ringe) {
			const pts = []; for (let i = 0; i < r.length; i += 2) if (!pts.length || Math.hypot(r[i] - pts[pts.length - 1][0], r[i + 1] - pts[pts.length - 1][1]) > 0.05) pts.push([r[i], r[i + 1]]);
			let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length;
			let top = dachY(cx, cz); if (top < b.g + 3) top = b.oben - 0.5; top = Math.min(top, b.oben); const g0 = b.g, rev = flaeche2(r) < 0;
			for (let i = 0; i < pts.length; i++) {
				const A = pts[i], B = pts[(i + 1) % pts.length]; if (Math.hypot(B[0] - A[0], B[1] - A[1]) < 1.0) continue;
				let P = [[A[0], g0, A[1]], [B[0], g0, B[1]], [B[0], top, B[1]], [A[0], top, A[1]]], n = newell(P);
				if (imPoly2(( A[0] + B[0]) / 2 + n[0] * 0.25, (A[1] + B[1]) / 2 + n[2] * 0.25, r)) P = P.reverse();
				wand(M, D, P, { zonen: [[Infinity, 'paneel', 0xffffff]], sockel: { h: 0.9, stoff: 'bruchBraun', farbe: 0xb8b2a6, vor: 0.07 }, fuss: 1.2, basis: g0, gesims: { h: 0.3, stoff: 'farbe', farbe: 0x6b6e72, vor: 0.16 }, ecken: { b: 0.5, stoff: 'farbe', farbe: 0x9a988f, vor: 0.1 },
					oeff: J => { const o = [], nord = J.A.nz < -0.85 && J.L > 3.0, n2 = Math.max(1, Math.floor((J.L - 0.8) / 4.2));
						if (nord && tore) for (let k = 0; k < n2; k++) { const uu = J.umin + (J.L - n2 * 4.2) / 2 + k * 4.2 + 0.3; o.push({ u0: uu, y0: J.ymin + 0.004, w: 3.6, h: Math.min(4.3, J.H - 1.0), art: 'tor', tiefe: 0.35 }); }
						else if (J.H > 4.5 && J.L > 3) { const nb = Math.floor((J.L - 1.2) / 2.6); for (let q = 0; q < nb; q++) o.push({ u0: J.umin + (J.L - nb * 2.6) / 2 + q * 2.6 + 0.3, y0: J.ymax - 1.9, w: 2.0, h: 0.9, tiefe: 0.18, rahmen: 0x6b6e72, kreuz: 3, bank: false, dunkel: 0.55 }); }
						if (J.L > 3 && J.H > 3) o.push({ u0: J.umax - 1.7, y0: J.ymin + 0.004, w: 1.0, h: 2.1, art: 'tuer', tuer: 0x5b6168, tiefe: 0.25, rahmen: 0x5b6168 });   // Seitentür
						return ohneUeberlapp(o); } });
			}
			baueDach(M, pts.map(p => [p[0], top, p[1]]), 'kies', 0x8e8d88); M.box('farbe', cx, top + 0.1, cz, 0.1, 0.1, 0.1, 0, 0x777777);
			if (Math.abs(flaeche2(r)) > grosse * 0.5 && ri++ < 2) for (const dz of [-1.6, 1.6]) { const x = cx + dz, z = cz; M.cyl('farbe', x, top, z, 0.42, 0.42, 2.6, 10, 0x6b6e72); M.cyl('farbe', x, top + 2.6, z, 0.55, 0.42, 0.25, 10, 0x4b4e52); }   // Rauchabzüge
		}
		sperr(b);
	};
	const sb = id('0003Qflb'), fi = id('0003Qfic'), wh = id('0003Qfl9'), wk = id('0003Qflc');
	if (sb) halle(sb, true); if (fi) halle(fi, true); if (wh) halle(wh, false);
	// Anbau Backstein (Qflc)
	if (wk) {
		komplex(M, D, wk, {
			dach: 'zink', dachFarbe: 0x8b8e92, flach: 'kies', flachFarbe: 0x77736c, traufe: 0x7c7f82,
			wand: I => ({
				zonen: [[Infinity, 'backstein', 0xffffff]], fuss: 1.2, basis: I.g, gesims: { h: 0.2, stoff: 'farbe', farbe: 0x8a867c, vor: 0.14 }, sockel: I.boden ? { h: 0.45, stoff: 'bruchBraun', farbe: 0x9a9488, vor: 0.07 } : null,
				oeff: J => { const o = []; if (I.boden && I.L > 4) { const um = (J.umin + J.umax) / 2 + (J.L > 8 ? 2.6 : 0); o.push({ u0: um - 0.5, y0: J.ymin + 0.004, w: 1.0, h: 2.1, art: 'tuer', tuer: 0x7a3a22, tiefe: 0.3, rahmen: 0x7a3a22, sturz: 0x8a867c }); }
					return ohneUeberlapp(o.concat(fensterReihen(J, { etage: 3.3, bruestung: 1.3, w: 0.95, h: 1.6, abstand: 2.7, rand: 1.0, obenFrei: 0.9, rahmen: 0xe9e6dc, kreuz: 1, tiefe: 0.3, bankFarbe: 0xa9a496, dunkel: 0.5 }))); },
			}),
		});
		sperr(wk);
	}
	// Stellwerk (LoD2 0003PAPp, Flachdach; nach Foto „Bw Wernigerode (50790095623)“): rote Klinkerwände, oben umlaufendes Fensterband, weit auskragendes Flachdach, Schriftzug WERNIGERODE
	{
		const b = BW_STELLWERK, R = rechteck(b.f[0]);
		komplex(M, D, b, {
			dach: 'zink', flach: 'kies', flachFarbe: 0x6c6a66,
			wand: I => {
				const turm = I.ymax - I.g > 8, nord = I.n[2] < -0.5;
				return { zonen: [[Infinity, 'backstein', 0xffffff]], fuss: 1.2, basis: I.g, sockel: I.boden ? { h: 0.5, stoff: 'bruchBraun', farbe: 0xa09a8c, vor: 0.06 } : null, gesims: { h: 0.25, stoff: 'farbe', farbe: 0x6c6a66, vor: 0.12 },
					oeff: J => { const o = [], um = (J.umin + J.umax) / 2;
						if (turm && J.L > 5) { o.push({ u0: J.umin + 0.7, y0: J.ymax - 3.2, w: J.L - 1.4, h: 2.1, tiefe: 0.35, rahmen: 0x3d3f42, kreuz: Math.max(2, Math.round(J.L / 1.6)), bank: false, dunkel: 0.2, glas: 'glasA' });
							if (nord) schildQuad(D, 'schildBw', ...zuWelt(J.A, J.umin + 2.6, J.ymax - 4.0, 0.08), Math.atan2(J.A.nx, J.A.nz), 3.4, 0.5);
							if (I.boden) o.push({ u0: um - 0.5, y0: J.ymin + 0.004, w: 1.0, h: 2.1, art: 'tuer', tuer: 0x6b2a1e, tiefe: 0.3, rahmen: 0x6b2a1e, sturz: 0x8a867c });
							o.push({ u0: J.umax - 1.6, y0: J.ymin + 1.4, w: 0.9, h: 1.3, rahmen: 0xe0ddd2, kreuz: 1, tiefe: 0.3, dunkel: 0.4 }); }
						else if (J.L > 3) o.push(...fensterReihen(J, { etage: 3, bruestung: 1.2, w: 0.95, h: 1.3, abstand: 2.4, rand: 0.9, obenFrei: 0.5, rahmen: 0xe0ddd2, kreuz: 1, tiefe: 0.3, dunkel: 0.5 }));
						return ohneUeberlapp(o); } };
			},
			extras: (M2, D2) => { const top = b.g + 9.2, dach = R.a + 1.8, dachB = R.b + 1.8; M2.box('farbe', R.x, top + 0.18, R.z, dach, 0.36, dachB, -R.ang, 0x3b3d40); M2.box('farbe', R.x, top + 0.42, R.z, dach - 0.2, 0.1, dachB - 0.2, -R.ang, 0x5a5b5c); },
		});
		sperr(b);
	}
	// Drehscheibe (OSM: Mitte etwa 5436 / 14156, Radius 6,5 m): Grube, Brücke mit Schienen, Geländer, Steuerhäuschen
	{
		const cx = 5436.0, cz = 14156.2, r = 6.45, y0 = hy(cx, cz) + 0.02, dir = Math.atan2(-(14191 - 14159), 5383 - 5430);
		M.cyl('kies', cx, y0 - 0.9, cz, r + 0.9, r + 0.9, 0.92, 28, 0x6c6860);
		M.cyl('farbe2', cx, y0 - 0.95, cz, r, r, 0.98, 28, 0x17181a, true);
		M.cyl('farbe', cx, y0 - 0.9, cz, r, r, 0.04, 28, 0x2b2c2e);
		M.cyl('farbe2', cx, y0 - 0.02, cz, r + 0.06, r + 0.06, 0.24, 28, 0x55585c, true);        // Grubenrand
		D.box('farbe', cx, y0 + 0.12, cz, 2 * r - 0.2, 0.34, 1.9, dir, 0x4a4d50);                  // Brücke
		for (const s of [-1, 1]) { D.box('farbe', cx + Math.sin(dir) * s * 0.535, y0 + 0.36, cz + Math.cos(dir) * s * 0.535, 2 * r - 0.3, 0.12, 0.08, dir, 0x6a5f55); }
		for (const s of [-1, 1]) { const ex = Math.cos(dir), ez = -Math.sin(dir); D.box('farbe', cx + Math.sin(dir) * s * 1.0, y0 + 1.0, cz + Math.cos(dir) * s * 1.0, 2 * r - 0.4, 0.05, 0.05, dir, 0xd0cfc6); D.box('farbe', cx + Math.sin(dir) * s * 1.0, y0 + 0.75, cz + Math.cos(dir) * s * 1.0, 2 * r - 0.4, 0.05, 0.05, dir, 0xd0cfc6);
			for (let k = -5; k <= 5; k++) D.box('farbe', cx + ex * k * 1.2 + Math.sin(dir) * s * 1.0, y0 + 0.65, cz + ez * k * 1.2 + Math.cos(dir) * s * 1.0, 0.05, 0.75, 0.05, dir, 0xd0cfc6); }
		D.box('farbe', cx + Math.sin(dir) * 1.4, y0 + 0.9, cz + Math.cos(dir) * 1.4, 0.9, 1.5, 1.2, dir, 0x5b6168);
		D.box('farbe', cx + Math.sin(dir) * 1.4, y0 + 1.75, cz + Math.cos(dir) * 1.4, 1.0, 0.1, 1.3, dir, 0x2b2d30);
		W.sperren.kreis(cx, cz, r + 0.4, { haus: true, oben: y0 + 1.2, top: y0 + 1.2 });   // Grube nicht betretbar
	}
	// Kohlenbansen mit Gittermast (OSM coaling_facility 5338–5370 / 14207–14237)
	{
		const cx = 5354.5, cz = 14222, ry = Math.atan2(-(14207.7 - 14223.4), 5362.6 - 5338.5) * -1 + 0;
		const base = hy(cx, cz);
		M.box('farbe', cx, base + 0.04, cz, 30, 0.08, 14, -0.52, 0x4b4b48);                             // Betonplatte
		for (const [dx, dz, rr] of [[-8, -1.5, 2.8], [-2, 3, 3.2], [4, -3, 2.6], [8, 3.2, 2.2]]) M.cyl('farbe', cx + dx * Math.cos(0.52) - dz * Math.sin(0.52), base, cz + dx * Math.sin(0.52) + dz * Math.cos(0.52), rr, 0.2, 1.7 + rr * 0.15, 9, 0x1c1c1e);  // Kohlehaufen
		// Gittermast mit Plattform, Geländer, Trichter und Haube (nach Foto „Bw Wernigerode (50790095623)“)
		const mx = cx + 4.5, mz = cz + 3.0, bh = 9.5;
		for (const [a, bb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) strebe(D, 'farbe', [mx + a * 1.1, base, mz + bb * 1.1], [mx + a * 0.75, base + bh, mz + bb * 0.75], 0.07, 6, 0x303336);
		for (let k = 0; k < 4; k++) { const y1 = base + k * bh / 4, y2 = base + (k + 1) * bh / 4, w1 = 1.1 - k * 0.09, w2 = 1.1 - (k + 1) * 0.09; strebe(D, 'farbe', [mx - w1, y1, mz - w1], [mx + w2, y2, mz - w2], 0.04, 5, 0x303336); strebe(D, 'farbe', [mx + w1, y1, mz - w1], [mx - w2, y2, mz - w2], 0.04, 5, 0x303336); strebe(D, 'farbe', [mx - w1, y1, mz + w1], [mx + w2, y2, mz + w2], 0.04, 5, 0x303336); strebe(D, 'farbe', [mx + w1, y1, mz + w1], [mx - w2, y2, mz + w2], 0.04, 5, 0x303336); }
		D.box('farbe', mx, base + bh + 0.05, mz, 3.2, 0.14, 3.2, 0, 0x3a3d40); for (const [a, bb, l, d] of [[0, 1, 3.2, 0.05], [0, -1, 3.2, 0.05], [1, 0, 0.05, 3.2], [-1, 0, 0.05, 3.2]]) D.box('farbe', mx + a * 1.58, base + bh + 0.6, mz + bb * 1.58, l, 0.05, d, 0, 0xd0cfc6);
		D.box('farbe', mx, base + bh + 1.7, mz, 1.6, 2.2, 1.6, 0.4, 0x6a5a4a); D.cyl('farbe', mx, base + bh + 2.8, mz, 1.2, 0.0, 0.8, 8, 0x3a3d40); D.cyl('farbe', mx, base + bh - 2.4, mz, 0.2, 0.8, 1.4, 8, 0x4a4d50);
		W.sperren.kreis(mx, mz, 1.6, { haus: true, oben: base + bh, top: base + bh });
	}
	// Wasserkran am Lokgleis (Standrohr mit Schwenkarm)
	{
		const poly = gleise.find(g => g.length > 8 && g.some(p => Math.hypot(p[0] - 5389, p[1] - 14217) < 6)) || gleise[0], q = nahPunkt(poly, 5379, 14228), sx = -q.dz, sz = q.dx, sg = ((5379 - q.x) * sx + (14228 - q.z) * sz) > 0 ? 1 : -1, x = q.x + sx * sg * 2.45, z = q.z + sz * sg * 2.45, y = hy(x, z);
		D.cyl('farbe', x, y, z, 0.2, 0.15, 4.2, 10, 0x2b2d30); D.cyl('farbe', x, y, z, 0.38, 0.38, 0.3, 10, 0x2b2d30); D.box('farbe', x - sx * sg * 1.1, y + 4.2, z - sz * sg * 1.1, 0.14, 0.14, 2.3, Math.atan2(-sx * sg, -sz * sg) + 0, 0x2b2d30);
		D.cyl('farbe', x - sx * sg * 2.2, y + 3.0, z - sz * sg * 2.2, 0.1, 0.1, 1.2, 8, 0x2b2d30); D.cyl('farbe', x, y, z, 0.3, 0.3, 0.12, 10, 0x6a6c70); D.box('farbe', x + 0.3, y + 0.5, z, 0.6, 0.3, 0.3, 0, 0x3f4144);
	}
	// Stellwerk-Beschriftung entfällt (Gebäude baut der Kachelbau); Weichenlaternen an der Drehscheibe
	for (const [x, z] of [[5428, 14165], [5446, 14150]]) { D.cyl('farbe', x, hy(x, z), z, 0.04, 0.04, 1.3, 6, 0x303336); D.box('farbe', x, hy(x, z) + 1.45, z, 0.32, 0.34, 0.07, 0.5, 0xe0b83a); D.box('farbe', x, hy(x, z) + 1.45, z, 0.18, 0.18, 0.08, 0.5, 0x1a1a1a); }
}

