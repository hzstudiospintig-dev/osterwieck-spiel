// Dichter Wald (15.12.2026, Auftrag 9, Wunsch Ole): viel mehr Bäume, Büsche, Farn und Gras um die Talwiese und die Hütte am Fallstein.
// Alles sind Kopien weniger Formen (InstancedMesh, ein Zeichenaufruf je Art), Zufall fest nach Saat → alle Mitspieler sehen dieselbe Welt.
// Mit "ring" wird um einen Punkt (Hangar-Luke) ein Gürtel aus hohen Büschen und Bäumen gezogen: von außen ist die Anlage nicht zu sehen,
// innen (r < ring.frei) bleibt alles frei, damit Hubschrauber senkrecht ein- und ausfliegen können.
// Menge richtet sich nach der Bildstufe (k = DOSIS, mindestens 0,4). Adresse ?dichte=aus schaltet es ab.
import * as THREE from 'three';
import { pflanzenFormen, pflanzenMat, DOSIS } from './fallstein/natur.js';
import { zufall, viele } from './fallstein/werkzeug.js';

const TAU = Math.PI * 2, V3 = THREE.Vector3;
const AUS = typeof location !== 'undefined' && new URLSearchParams(location.search).get('dichte') === 'aus';

// Bäume der Welt (welt.baumArten) als Kopien; liste = [{ x, y, z, h, nadel }] → Gruppe
function baueBaeume(welt, liste, wirft) {
	const g = new THREE.Group(), arten = welt.baumArten || [];
	if (!arten.length || !liste.length) return g;
	const laub = welt.laubArten?.length ? welt.laubArten : arten.map((_, i) => i), nadel = welt.nadelArten?.length ? welt.nadelArten : laub;
	const nachArt = new Map();
	liste.forEach((b, n) => { const w = b.nadel ? nadel : laub, v = w[n % w.length]; if (!nachArt.has(v)) nachArt.set(v, []); nachArt.get(v).push(b); });
	const m = new THREE.Matrix4(), q = new THREE.Quaternion(), ort = new V3(), mass = new V3(), farbe = new THREE.Color(), weiss = new THREE.Color(1, 1, 1), oben = new V3(0, 1, 0);
	for (const [v, teil] of nachArt) {
		const a = arten[v];
		for (const t of a.teile) {
			const mat = t.mat.clone(); mat.onBeforeCompile = () => {}; mat.customProgramCacheKey = () => 'dw-baum' + (t.blatt ? 'b' : 's');
			const im = new THREE.InstancedMesh(t.geo, mat, teil.length);
			teil.forEach((b, n) => {
				const sxz = b.h * (b.nadel ? 0.34 : 0.5);
				m.compose(ort.set(b.x, b.y, b.z), q.setFromAxisAngle(oben, (b.x * 7.3 + b.z) % 6.28), mass.set(sxz, b.h, sxz));
				im.setMatrixAt(n, m);
				im.setColorAt(n, t.blatt ? farbe.setRGB(0.26 + (n % 3) * 0.04, 0.38 + (n % 4) * 0.025, 0.25) : weiss);
			});
			im.castShadow = wirft; im.receiveShadow = true; im.computeBoundingSphere();
			g.add(im);
		}
	}
	return g;
}

// opt: { welt, mitte: {x, z}, radius, rMin, stufe, saat, frei(x, z) → bool, ring?: { x, z, frei, aussen } }
// Rückgabe: { gruppe, baeume: [{ x, z, r }], update(ichPos) } oder null (?dichte=aus)
export function baueDichtwald(opt) {
	if (AUS) return null;
	const { welt, mitte, radius, rMin = 0, frei, ring } = opt;
	const k = Math.max(0.4, DOSIS[opt.stufe] ?? 0.5), r = zufall(opt.saat || 99), F = pflanzenFormen(), mat = pflanzenMat();
	const g = new THREE.Group(); g.name = 'dichtwald';
	const hoehe = (x, z) => welt.hoehe(x, z);
	const flaeche = Math.PI * (radius * radius - rMin * rMin);
	const gew = opt.gewicht || (() => 1); // 0…1: Anteil der Pflanzen, die an der Stelle bleiben (Wald voll, Wiese wenig)
	const wo = (rA = rMin, rB = radius) => { for (let n = 0; n < 14; n++) { const w = r() * TAU, d = Math.sqrt(rA * rA + (rB * rB - rA * rA) * r()), x = mitte.x + Math.cos(w) * d, z = mitte.z + Math.sin(w) * d; if (r() < gew(x, z) && frei(x, z)) return { x, z }; } return null; };
	const streu = (zahl, mache, rA, rB) => { const aus = []; for (let i = 0; i < Math.round(zahl); i++) { const p = wo(rA, rB); if (p) aus.push({ ...p, y: hoehe(p.x, p.z) - 0.04, r: r() * TAU, ...mache() }); } return aus; };
	const GRUEN = [0xffffff, 0xe8f0d0, 0xc8d8a8, 0xffffff, 0xd8e8b0, 0xa8c088, 0xf0e8a0];
	// Büsche: mittel und hoch, in Haufen (dazu eine Zufalls-Gruppe), Farben gemischt
	const busch = [];
	for (const p of streu(flaeche * 0.09 * k, () => { const s = 0.55 + r() * 0.85; return { s, sy: s * (0.9 + r() * 0.7), farbe: GRUEN[Math.floor(r() * GRUEN.length)] }; })) {
		busch.push(p);
		if (r() < 0.5) { const w = r() * TAU, d = 0.9 + r() * 1.2, x = p.x + Math.cos(w) * d, z = p.z + Math.sin(w) * d; if (frei(x, z)) busch.push({ ...p, x, z, y: hoehe(x, z) - 0.04, s: p.s * (0.6 + r() * 0.5), sy: p.sy * (0.6 + r() * 0.6), farbe: GRUEN[Math.floor(r() * GRUEN.length)] }); }
	}
	g.add(viele(F.busch, mat, busch, k >= 1));
	g.add(viele(F.grasG, mat, streu(flaeche * 0.2 * k, () => ({ s: 0.9 + r() * 0.9, sy: 1 + r() * 1.1, farbe: GRUEN[Math.floor(r() * 3)] }))));
	g.add(viele(F.farnG, mat, streu(flaeche * 0.02 * k, () => ({ s: 0.9 + r() * 0.9 }))));
	// Bäume (Abstand ≥ 3,4 m zueinander, damit sie nicht ineinander stehen)
	const baeume = [], liste = [], raster = new Map(), zelle = 3.4;
	const frei2 = (x, z) => { const a = Math.floor(x / zelle), b = Math.floor(z / zelle); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of raster.get((a + i) + ',' + (b + j)) || []) if ((o.x - x) ** 2 + (o.z - z) ** 2 < zelle * zelle) return false; return true; };
	const setze = (x, z, h, nadel = false) => { const o = { x, z, y: hoehe(x, z) - 0.05, h, nadel }; liste.push(o); baeume.push({ x, z, r: 0.28 + h * 0.012 }); const key = Math.floor(x / zelle) + ',' + Math.floor(z / zelle); (raster.get(key) || raster.set(key, []).get(key)).push(o); };
	for (let i = 0, n = Math.round(flaeche * 0.02 * k); i < n; i++) { const p = wo(); if (p && frei2(p.x, p.z)) setze(p.x, p.z, 7 + r() * 10, r() < 0.22); }
	// Gürtel um einen Sperrpunkt: zwei Reihen hohe Büsche mit Bäumen davor – Sicht von außen zu, innen (frei) offen
	if (ring) {
		const hohe = [], r0 = ring.frei, dichteRing = 1.35;
		for (let reihe = 0; reihe < 4; reihe++) {
			const rr = r0 + 0.5 + reihe * 2.2, n = Math.round(TAU * rr / dichteRing);
			for (let i = 0; i < n; i++) {
				const w = i / n * TAU + r() * 0.12, d = rr + (r() - 0.5) * 1.6, x = ring.x + Math.cos(w) * d, z = ring.z + Math.sin(w) * d;
				if (!frei(x, z)) continue;
				const s = 1.25 + r() * 0.7; hohe.push({ x, z, y: hoehe(x, z) - 0.04, r: r() * TAU, s, sy: s * (1.4 + r() * 0.5), farbe: GRUEN[Math.floor(r() * GRUEN.length)] });
			}
		}
		g.add(viele(F.busch, mat, hohe, true));
		// dazwischen Gras und Farn, dahinter Bäume
		const tief = [];
		for (let i = 0, n = Math.round(260 * k); i < n; i++) { const w = r() * TAU, d = r0 + 0.5 + r() * 9, x = ring.x + Math.cos(w) * d, z = ring.z + Math.sin(w) * d; if (frei(x, z)) tief.push({ x, z, y: hoehe(x, z) - 0.03, r: r() * TAU, s: 1 + r() * 0.9, sy: 1.2 + r() * 1.2 }); }
		g.add(viele(F.grasG, mat, tief));
		for (let i = 0, n = Math.round(TAU * (r0 + 3) / 3.6); i < n; i++) { const w = i / n * TAU + r() * 0.2, d = r0 + 2 + r() * 4, x = ring.x + Math.cos(w) * d, z = ring.z + Math.sin(w) * d; if (frei(x, z) && frei2(x, z)) setze(x, z, 5 + r() * 4, r() < 0.3); }
		for (let i = 0, n = Math.round(ring.aussen * 3 * k); i < n; i++) { const w = r() * TAU, d = r0 + 7 + r() * ring.aussen, x = ring.x + Math.cos(w) * d, z = ring.z + Math.sin(w) * d; if (frei(x, z) && frei2(x, z)) setze(x, z, 8 + r() * 9, r() < 0.2); }
	}
	g.add(baueBaeume(welt, liste, k >= 0.5));
	return {
		gruppe: g, baeume, anzahl: { busch: busch.length, baeume: liste.length },
		update(p) { g.visible = Math.hypot(p.x - mitte.x, p.z - mitte.z) < radius + 240; }
	};
}
