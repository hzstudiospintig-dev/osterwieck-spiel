// Wernigerode, Treffpunkt: der Abend (31.12.2026) – wenn es dunkel wird (oder zwischen 17:30 und 1 Uhr), stehen getunte Autos und Leute auf dem Parkplatz von „Mc Donaldo’s“ und im Hof der Aral-Tankstelle,
// Unterbodenlicht, ein gedämpftes Autoradio (nur in der Nähe, nach 22:30 noch leiser; kein Lärm in der Wohngegend). Die Autos sind die Tuning-Modelle des Spiels (Aral-Halle), die Leute einfache Figuren (wernigerode_treff_leute.js).
// Alles ist fest verteilt (bei allen Mitspielern gleich), nichts Zufälliges. Die Autos sind Hindernisse, solange sie stehen; tagsüber sind sie weg.
import { zusatzLichter } from './tageszeit.js';
import * as THREE from 'three';
import { Sam } from './brocken_geo.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FUHRPARK, baueAuto } from './autos.js';
import { baueFigur } from './figur.js';
import { zufallsLook } from './figur_optionen.js';
import { SPORTWAGEN, baueSportModell } from './fahrzeuge/sportwagen.js';
import { DRIFTWAGEN, baueDriftModell } from './fahrzeuge/driftwagen.js';
import { CHALLENGER, baueChallengerModell } from './fahrzeuge/challenger.js';
import { tuneKarosserie } from './fahrzeuge/karosserie.js';
import { tuningWerte } from './fahrzeuge/tuning.js';
import { Musik } from './aral/musik.js';
import { person } from './wernigerode_treff_leute.js';
import { naeheZu } from './wernigerode_treff_leben.js';

const getunt = (baue, spec, kz, t) => () => { const m = baue({ ...spec, kz }); tuneKarosserie(m, tuningWerte(t)); return m; };
// Fahrzeuge des Treffs: Bauer, Lage im Rahmen des Ortes (u, v, Drehung in Grad im Rahmen), Unterbodenlicht
const AUTOS = [
	{ wo: 'mc', u: -61.25, v: -12.5, d: 0, baue: getunt(baueSportModell, SPORTWAGEN[0], 'WR TT 1', { c: 0x0b62d6, m: 2, fd: 5, f: 4, h: 2, s: 3, ap: 4, n: 7, lp: 1, sw: 1, df: 1, bf: 2 }), farbe: 0x0b62d6, neon: 0x2a8cff },
	{ wo: 'mc', u: -56.25, v: -12.5, d: 4, baue: getunt(baueAuto, FUHRPARK[0], 'WR TT 2', { c: 0xd9650f, fd: 7, f: 0, fz: 3, h: 2, s: 4, ap: 1, lp: 1, sw: 1, df: 1, bf: 1 }), farbe: 0xd9650f, neon: 0xff7a1a },
	{ wo: 'mc', u: -53.75, v: -12.4, d: -4, baue: getunt(baueDriftModell, DRIFTWAGEN[1], 'WR TT 3', { c: 0x7a1fd0, m: 1, fd: 4, f: 5, h: 3, ap: 2, n: 8, lp: 1, sw: 1, df: 1, bf: 1 }), farbe: 0x7a1fd0, neon: 0xb04aff },
	{ wo: 'mc', u: -51.25, v: -12.5, d: 3, baue: getunt(baueAuto, FUHRPARK[2], 'WR TT 4', { c: 0x13a3a0, m: 2, fd: 6, f: 9, fz: 3, h: 2, s: 4, ap: 2, lp: 1, sw: 1, df: 1, bf: 3 }), farbe: 0x13a3a0, neon: 0x20e8d0 },
	{ wo: 'mc', u: -41.25, v: -12.5, d: -3, baue: getunt(baueSportModell, SPORTWAGEN[2], 'WR TT 5', { c: 0x1d7a3a, m: 2, fd: 3, f: 4, h: 1, st: 1, sf: 5, lp: 1, sw: 1, bf: 2 }), farbe: 0x1d7a3a, neon: 0x5dff7a },
	{ wo: 'mc', u: -33.75, v: -12.4, d: 4, baue: getunt(baueChallengerModell, CHALLENGER, 'V8 392', { c: 0xa81c17, h: 1, fd: 9, f: 0, st: 1, sf: 0, lp: 1, s: 4, bf: 1 }), farbe: 0xa81c17, neon: 0xff3a30 },
	{ wo: 'aral', u: -10.5, v: 12.5, d: 118, baue: getunt(baueDriftModell, DRIFTWAGEN[0], 'WR AR 1', { c: 0xe2b70f, fd: 6, f: 0, h: 3, s: 2, ap: 1, lp: 1, sw: 1, bf: 1 }), farbe: 0xe2b70f, neon: 0xffd23a },
	{ wo: 'aral', u: -3.0, v: 14.2, d: 62, baue: getunt(baueAuto, FUHRPARK[4], 'WR AR 2', { c: 0x66696b, m: 2, fd: 5, f: 3, h: 2, s: 2, ap: 2, lp: 1, sw: 1, df: 1, bf: 1 }), farbe: 0x66696b, neon: 0x3a8aff },
	{ wo: 'aral', u: 4.5, v: 15.5, d: 98, baue: getunt(baueSportModell, SPORTWAGEN[1] || SPORTWAGEN[0], 'WR AR 3', { c: 0xe8e9ea, fd: 4, f: 2, h: 2, st: 1, sf: 3, lp: 1, sw: 1, bf: 2 }), farbe: 0xe8e9ea, neon: 0xffffff },
];
// Gruppen von Leuten: Ort, Lage (u, v), Blickrichtung in Grad im Rahmen (0 = nach +u, 90 = nach +v), Pose
const LEUTE = [
	{ wo: 'mc', u: -59.0, v: -10.2, ry: 200, pose: 'rede' },
	{ wo: 'mc', u: -58.2, v: -9.5, ry: 20, pose: 'trink' },
	{ wo: 'mc', u: -55.0, v: -10.4, ry: 270, pose: 'lehn' },
	{ wo: 'mc', u: -52.5, v: -10.0, ry: 150, pose: 'handy' },
	{ wo: 'mc', u: -51.6, v: -9.3, ry: 330, pose: 'rede' },
	{ wo: 'mc', u: -42.6, v: -10.1, ry: 80, pose: 'tasche' },
	{ wo: 'mc', u: -39.9, v: -9.9, ry: 270, pose: 'trink' },
	{ wo: 'mc', u: -36.2, v: -9.7, ry: 180, pose: 'lehn' },
	{ wo: 'mc', u: -35.2, v: -10.0, ry: 20, pose: 'rede' },
	{ wo: 'mc', u: -32.4, v: -10.3, ry: 200, pose: 'handy' },
	{ wo: 'mc', u: -52.5, v: 0.2, ry: 90, pose: 'steh' },
	{ wo: 'mc', u: -51.4, v: 0.8, ry: 250, pose: 'trink' },
	{ wo: 'aral', u: -8.5, v: 10.6, ry: 300, pose: 'rede' }, { wo: 'aral', u: -7.5, v: 11.4, ry: 120, pose: 'trink' }, { wo: 'aral', u: -1.6, v: 12.2, ry: 250, pose: 'lehn' }, { wo: 'aral', u: -0.9, v: 13.4, ry: 80, pose: 'handy' },
	{ wo: 'aral', u: 2.4, v: 13.2, ry: 330, pose: 'tasche' }, { wo: 'aral', u: 7.2, v: 13.6, ry: 190, pose: 'rede' }, { wo: 'aral', u: 7.9, v: 14.6, ry: 10, pose: 'trink' },
];
const stunde = (api, t) => { try { const j = t?.jetzt?.() ?? Date.now(), f = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(j)), g = k => +f.find(p => p.type === k).value; return g('hour') + g('minute') / 60; } catch { return 12; } };

// Auto → eine Geometrie mit Eckfarben (aus der einfachen Stufe des Modells): ein einziger Zeichenaufruf je Gruppe statt 15+ je Auto
function autoGeo(m) {
	m.gruppe.updateMatrixWorld(true); const lvl = m.stufen.levels[m.stufen.levels.length - 1].object; lvl.updateMatrixWorld(true); const teile = [];
	lvl.traverse(o => {
		if (!o.isMesh || !o.geometry) return; const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); g.applyMatrix4(o.matrixWorld);
		const mat = Array.isArray(o.material) ? o.material[0] : o.material, c = new THREE.Color(mat?.color || 0x888888); if (mat?.transparent || (mat?.opacity ?? 1) < 0.9) c.set(0x10171d);
		const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
		for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
		g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); teile.push(g);
	});
	return teile.length ? mergeGeometries(teile) : null;
}

// niedrige Stufen: Auto aus Kasten und Rädern in Lackfarbe (um 150 Dreiecke), gleiche Größe und Lage
function einfachGeo(farbe) {
	const c = new THREE.Color(farbe), teile = [], col = (g, f) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = f.r; a[i * 3 + 1] = f.g; a[i * 3 + 2] = f.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g; };
	const b = (w, h, d, x, y, z, f) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, y, z); teile.push(col(g, f)); };
	b(1.8, 0.55, 4.5, 0, 0.5, 0, c); b(1.6, 0.5, 2.3, 0, 0.98, -0.1, c); b(1.5, 0.4, 2.0, 0, 1.0, -0.1, new THREE.Color(0x10171d)); b(1.85, 0.12, 4.5, 0, 0.2, 0, new THREE.Color(0x1a1b1d));
	for (const sx of [-0.85, 0.85]) for (const z of [-1.4, 1.4]) { const g = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 8).rotateZ(Math.PI / 2).toNonIndexed(); g.translate(sx, 0.32, z); teile.push(col(g, new THREE.Color(0x15161a))); }
	return mergeGeometries(teile);
}

export function baueAbend(Z, A, M) {
	const api = Z.api, teil = { name: 'abend' }, grp = new THREE.Group(); grp.name = 'wr-abend'; grp.visible = false;
	const wo = { aral: A, mc: M }, platz = AUTOS.map(a => { const O = wo[a.wo], [x, z] = O.xz(a.u, a.v); return { ...a, x, z, ry: O.ry + a.d * Math.PI / 180, g: a.wo === 'mc' ? Z.hy(x, z) + 0.05 : O.g, gebaut: false }; });
	// Leute je Gruppe in eine eigene Sammlung (später mit den Autos der Gruppe zu EINEM Gitter verschmolzen)
	const cl = { mc: { sam: new Sam(Z.S), geos: [], mesh: null, mx: M.xz(-47, -9) }, aral: { sam: new Sam(Z.S), geos: [], mesh: null, mx: A.xz(-3, 13) } };
	// Leute: dieselben Figuren wie die Spieler (figur.js), Aussehen aus festem Zufall (bei allen Mitspielern gleich); stehen ruhig, atmen, drehen den Kopf (wird beim Aufbau der Autos gebaut)
	const figs = new THREE.Group(); figs.name = 'wr-figuren'; grp.add(figs); const figListe = [];
	const festLook = i => { const mr = Math.random; let sd = 9173 + i * 7919; Math.random = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; try { return zufallsLook(); } finally { Math.random = mr; } };
	const leuteOffen = []; // je Bild eine Figur bauen (alle auf einmal: spürbarer Ruckler)
	const baueLeute = () => LEUTE.forEach((l, i) => { if (Z.klein && i % 2) return; leuteOffen.push(() => { const O = wo[l.wo], [x, z] = O.xz(l.u, l.v), th = l.ry * Math.PI / 180, [wx, wz] = O.r(Math.cos(th), Math.sin(th)); const f = baueFigur(festLook(i), { fein: !Z.klein }); f.gruppe.position.set(x, l.wo === 'mc' ? Z.hy(x, z) + 0.05 : O.g, z); f.gruppe.rotation.y = Math.atan2(wx, wz); f.gruppe.traverse(o => { if (o.isMesh) { o.castShadow = !Z.klein; o.receiveShadow = true; } }); figs.add(f.gruppe); figListe.push({ f, x, z, ph: i * 1.7, l }); }); });
	// Unterbodenlicht: eine additive Fläche je Auto, alle in einem Gitter
	const neonMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, vertexColors: true });
	{
		const P = [], C = [], I = [], c = new THREE.Color();
		platz.forEach((a, i) => { c.set(a.neon); const hl = 2.5, hb = 1.2, ss = Math.sin(a.ry), cc = Math.cos(a.ry); for (const [e, f] of [[-hb, -hl], [hb, -hl], [hb, hl], [-hb, hl]]) { P.push(a.x + e * cc + f * ss, a.g + 0.075, a.z - e * ss + f * cc); C.push(c.r, c.g, c.b); } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const m = new THREE.Mesh(g, neonMat); m.frustumCulled = false; m.name = 'wr-neon'; grp.add(m);
	}
	// Lichtflächen am Boden (nachts): unter dem Tankdach (Dachlicht) und unter jedem Lampenmast ein weicher heller Kreis, alles ein Gitter, additiv
	const lichtMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
	{
		const P = [], C = [], I = [], col = new THREE.Color(), sm = (a0, a1, x) => { const t = Math.min(1, Math.max(0, (x - a0) / (a1 - a0))); return t * t * (3 - 2 * t); };
		const punkt = (x, z, k, f, y = null) => { col.set(f); P.push(x, y ?? Z.hy(x, z) + 0.22, z); C.push(col.r * k, col.g * k, col.b * k); return P.length / 3 - 1; };
		for (const l of Z.lichter) { if ((l.y < 3.5 && !l.box) || l.staerke < 10) continue; const r = Math.min(11, l.weit * 0.5), n = 18, c0 = punkt(l.x, l.z, 0.5, l.farbe ?? 0xffe2b0); for (let k = 0; k < n; k++) { const w = k / n * Math.PI * 2; punkt(l.x + Math.cos(w) * r, l.z + Math.sin(w) * r, 0, 0); } for (let k = 0; k < n; k++) I.push(c0, c0 + 1 + k, c0 + 1 + (k + 1) % n); }
		const N = 14, hw = 9.9, hl = 11.1, base = P.length / 3;
		for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const u = -hw + 2 * hw * i / N, v = -hl + 2 * hl * j / N, e = Math.min(hw - Math.abs(u), hl - Math.abs(v)); const [x, z] = A.xz(u, v); punkt(x, z, 0.16 * sm(-0.5, 3.5, e), 0xffe9c4, A.g + 0.12); }
		for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a0 = base + j * (N + 1) + i; I.push(a0, a0 + 1, a0 + N + 1, a0 + 1, a0 + N + 2, a0 + N + 1); }
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const m = new THREE.Mesh(g, lichtMat); m.frustumCulled = false; m.name = 'wr-lichtflecken'; grp.add(m);
	}
	// Lichtstellen nachts (Tankdach, Shop, Terrasse, Eingang, Drive-in, Masten)
	const LQ = [[A, 0, -5, 3.9, 0xfff0d8, 46], [A, 0, 5, 3.9, 0xfff0d8, 46], [A, 7, 0, 3.9, 0xfff0d8, 40], [A, -7, 0, 3.9, 0xfff0d8, 40], [A, 0, -9.5, 3.0, 0xfff0d8, 30], [A, -62, 3, 5, 0xe8f0ff, 30], [M, 5.8, -9.2, 3.2, 0xffe2b8, 44], [M, -6, -9.0, 3.0, 0xffd9a0, 32], [M, 20, -3, 2.8, 0xffd9a0, 40], [M, 21.5, 4, 2.8, 0xffd9a0, 36], [M, 2.5, 8.6, 3.0, 0xffe2b8, 40], [M, -7.8, 8.6, 3.0, 0xffe2b8, 34], [M, -26, 3, 2.7, 0xfff0d8, 32], [M, -47, -8, 5, 0xffe2b0, 50], [M, -52, 0, 5, 0xffe2b0, 34]];
	const LP = LQ.map(([O, u, v, y, c, st]) => { const [x, z] = O.xz(u, v); return { x, y: O.g + y, z, c, st: st * (O === A ? 2.1 : 1.3) }; }); for (const l of Z.lichter) if ((l.y > 5 || l.box) && l.staerke >= 10) LP.push({ x: l.x, y: l.y, z: l.z, c: l.farbe ?? 0xffe2b0, st: 50 });
	if (!zusatzLichter.some(l => l.treff)) for (const l of LP) zusatzLichter.push({ x: l.x, z: l.z, kopf: l.y + 0.35, farbe: l.c, staerke: l.st, vorrang: 0.6, treff: true }); // gemeinsamer Lampen-Vorrat (tageszeit.js), kein Shader-Neubau
	const musik = new Musik(); let aktiv = false, aufbau = 0, art = 3, fertig = false;
	teil.hinzu = alle => { alle.add(grp); };
	// Hindernisse nur am Abend (nachdem die Autos stehen)
	teil.blockiert = (x, z, r) => { if (!aktiv || !fertig) return null; for (const a of platz) { const dx = x - a.x, dz = z - a.z, s = Math.sin(a.ry), c = Math.cos(a.ry), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < 0.95 + r && Math.abs(lz) < 2.3 + r) return { haus: true, oben: a.g + 1.5, top: a.g + 1.5 }; } return null; };
	const abendJetzt = (h, t) => !!(t?.dunkel) || h >= 17.5 || h < 1;
	const mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3();
	teil.update = (dt, jetzt, d) => {
		const tz = typeof api.tageszeit === 'function' ? api.tageszeit() : null, h = stunde(api, tz), an = d < 260 && abendJetzt(h, tz);
		if (an !== aktiv) { aktiv = an; grp.visible = an; }
		if (!aktiv) { musik.update(0, 1); return; }
		// Autos der Reihe nach vorbereiten (eins je Bild), dann je Gruppe zu einem Gitter verschmelzen
		if (!fertig && d < 170) {
			if (aufbau < platz.length) { const a = platz[aufbau++]; try { const geo = Z.klein ? einfachGeo(a.farbe ?? 0x808080) : autoGeo(a.baue()); if (geo) { geo.applyMatrix4(mat4.compose(v3.set(a.x, a.g + 0.02, a.z), q.setFromAxisAngle(UP, a.ry), new THREE.Vector3(1, 1, 1))); cl[a.wo].geos.push(geo); } a.gebaut = true; } catch (e) { console.warn('Treff-Auto', e); } }
			else {
				for (const k of ['mc', 'aral']) { const c = cl[k], leute = c.sam.gruppe('wr-leute-' + k, false, false); leute.traverse(o => { if (o.isMesh) { c.geos.push(o.geometry); } }); const geo = mergeGeometries(c.geos.map(g => { for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n)) g.deleteAttribute(n); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g.index ? g.toNonIndexed() : g; }));
					if (geo) { geo.computeBoundingSphere(); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.12 })); m.name = 'wr-treff-' + k; m.castShadow = !Z.klein; m.receiveShadow = true; c.mesh = m; grp.add(m); } }
				try { baueLeute(); } catch (e) { console.error('Treff Leute', e); } fertig = true;
			}
		}
		if (leuteOffen.length) try { leuteOffen.shift()(); } catch (e) { console.error('Treff Leute', e); leuteOffen.length = 0; }
		const nacht = Z.wr.nacht, kam = api.camera.position; neonMat.opacity = 0.16 + 0.5 * nacht; lichtMat.opacity = Math.min(1, nacht * 1.1);
		figs.visible = Math.min(Math.hypot(cl.mc.mx[0] - kam.x, cl.mc.mx[1] - kam.z), Math.hypot(cl.aral.mx[0] - kam.x, cl.aral.mx[1] - kam.z)) < 120;
		if (figs.visible) for (const e of figListe) { if (Math.hypot(e.x - kam.x, e.z - kam.z) > 60) continue; e.f.bewege(dt, 0); const t = jetzt / 1000 + e.ph; if (e.f.gelenke?.kopf) e.f.gelenke.kopf.rotation.y = Math.sin(t * 0.5) * 0.35; }
		for (const k of ['mc', 'aral']) if (cl[k].mesh) cl[k].mesh.visible = Math.hypot(cl[k].mx[0] - kam.x, cl[k].mx[1] - kam.z) < 120;
		// Musik: lauter am McD-Parkplatz, leiser bei Aral; leise ab 22:30, aus nach 0:30
		const nMc = naeheZu(kam, cl.mc.mx[0], cl.mc.mx[1], 42), nAr = naeheZu(kam, cl.aral.mx[0], cl.aral.mx[1], 34), spaet = h >= 22.5 || h < 1 ? 0.5 : 1, aus = h >= 0.5 && h < 17 ? 0 : 1;
		const neu = nMc >= nAr ? 3 : 2; if (neu !== art) { art = neu; musik.art = art; }
		musik.update(Math.max(nMc, nAr) * 0.55 * spaet * aus, 1);
	};
	return teil;
}
