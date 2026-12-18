// Dichter Wald (15.12.2026, Auftrag 9, Wunsch Ole): viel mehr Bäume, Büsche, Farn und Gras um die Talwiese und die Hütte am Fallstein.
// Alles sind Kopien weniger Formen (InstancedMesh, ein Zeichenaufruf je Art), Zufall fest nach Saat → alle Mitspieler sehen dieselbe Welt.
// Mit "ring" wird um einen Punkt (Hangar-Luke) ein Gürtel aus hohen Büschen und Bäumen gezogen: von außen ist die Anlage nicht zu sehen,
// innen (r < ring.frei) bleibt alles frei, damit Hubschrauber senkrecht ein- und ausfliegen können.
// Menge richtet sich nach der Bildstufe (k = DOSIS, mindestens 0,4). Adresse ?dichte=aus schaltet es ab.
import * as THREE from 'three';
import { pflanzenFormen, pflanzenMat, buschMat, DOSIS } from './fallstein/natur.js';
import { zufall, viele, klumpen } from './fallstein/werkzeug.js';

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


// ---------- Waldboden (15.12.2026, Auftrag 16.4: „der Boden sieht sehr flach aus“) ----------
// Flache Hügelchen in Laub-, Moos- und Humusfarben (je Kopie getönt), liegendes Totholz und Baumstümpfe: alles Kopien weniger Formen (3 Zeichenaufrufe).
let bodenFormen = null;
function bodenFormen_() {
	if (bodenFormen) return bodenFormen;
	const C = THREE.Color, grau = new C(0xffffff), warm = new C(0xcfc2a8);
	const haufen = klumpen(1, 0.34, 7, (x, y, z) => grau.clone().lerp(warm, 0.7 * (0.5 + 0.5 * Math.sin(x * 17.1) * Math.sin(z * 13.3 + y * 5))).multiplyScalar(0.75 + 0.25 * Math.sin(x * 29 + z * 23)), 0.4);
	const rinde = new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 1 }), jahr = new THREE.MeshStandardMaterial({ color: 0xb9985f, roughness: 0.9 });
	const stamm = new THREE.CylinderGeometry(1, 1.12, 1, 8, 1); // Totholz: Länge in y, wird gelegt
	return (bodenFormen = { haufen, stamm, rinde, jahr });
}
const BODENFARBEN = [0x6a4d2e, 0x7a5c35, 0x5a4228, 0x846a3e, 0x56633a, 0x667a3e, 0x45382a, 0x70573a, 0x62503a];
function baueWaldboden(welt, r, streu, flaeche, k, frei, wo, hoehe) {
	const g = new THREE.Group(), F = bodenFormen_(), mat = pflanzenMat();
	g.add(viele(F.haufen, mat, streu(flaeche * 0.03 * k, () => ({ s: 0.45 + r() * 1.1, sy: 0.35 + r() * 0.8, farbe: BODENFARBEN[Math.floor(r() * BODENFARBEN.length)] }))));
	// Totholz und Stümpfe (ohne Kollision: niedrig genug zum Drübersteigen)
	const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), o = new THREE.Vector3(), sc = new THREE.Vector3();
	const nT = Math.max(3, Math.round(flaeche * 0.0011 * k)), nS = Math.max(2, Math.round(flaeche * 0.0007 * k));
	const tot = new THREE.InstancedMesh(F.stamm, F.rinde, nT), stu = new THREE.InstancedMesh(F.stamm, [F.rinde, F.jahr, F.rinde], nS);
	let a = 0, b = 0;
	for (let i = 0; i < nT; i++) { const p = wo(); if (!p) continue; const rad = 0.1 + r() * 0.16, len = 1.8 + r() * 3.6; e.set(0, r() * 6.283, Math.PI / 2 + (r() - 0.5) * 0.12, 'YXZ'); q.setFromEuler(e); m.compose(o.set(p.x, hoehe(p.x, p.z) + rad * 0.45, p.z), q, sc.set(rad, len, rad)); tot.setMatrixAt(a++, m); }
	for (let i = 0; i < nS; i++) { const p = wo(); if (!p) continue; const rad = 0.16 + r() * 0.2, h = 0.3 + r() * 0.5; q.identity(); m.compose(o.set(p.x, hoehe(p.x, p.z) + h * 0.35, p.z), q, sc.set(rad, h, rad)); stu.setMatrixAt(b++, m); }
	tot.count = a; stu.count = b; for (const t of [tot, stu]) { t.castShadow = false; t.receiveShadow = true; t.instanceMatrix.needsUpdate = true; t.computeBoundingSphere(); }
	g.add(tot, stu);
	return g;
}
// opt: { welt, mitte: {x, z}, radius, rMin, stufe, saat, frei(x, z) → bool, ring?: { x, z, frei, aussen } }
// Rückgabe: { gruppe, baeume: [{ x, z, r }], update(ichPos) } oder null (?dichte=aus)
export function baueDichtwald(opt) {
	if (AUS) return null;
	const { welt, mitte, radius, rMin = 0, frei, ring } = opt;
	// Handy-Stufen (minimal/niedrig, Dosis ≤ 0,22): weniger Pflanzen (0,3 statt 0,4) und Büsche mit 20 statt 80 Dreiecken – gemessen auf der Talwiese kostete der volle Wald +500 000 Dreiecke je Bild
	const ds = DOSIS[opt.stufe] ?? 0.5, handy = ds <= 0.25, k = Math.max(handy ? 0.3 : 0.4, ds), r = zufall(opt.saat || 99), F = pflanzenFormen(), mat = pflanzenMat();
	const buschG = handy ? F.buschNiedrig : F.busch;
	const g = new THREE.Group(); g.name = 'dichtwald';
	const hoehe = (x, z) => welt.hoehe(x, z);
	const flaeche = Math.PI * (radius * radius - rMin * rMin);
	const gew = opt.gewicht || (() => 1); // 0…1: Anteil der Pflanzen, die an der Stelle bleiben (Wald voll, Wiese wenig)
	const wo = (rA = rMin, rB = radius) => { for (let n = 0; n < 14; n++) { const w = r() * TAU, d = Math.sqrt(rA * rA + (rB * rB - rA * rA) * r()), x = mitte.x + Math.cos(w) * d, z = mitte.z + Math.sin(w) * d; if (r() < gew(x, z) && frei(x, z)) return { x, z }; } return null; };
	const streu = (zahl, mache, rA, rB) => { const aus = []; for (let i = 0; i < Math.round(zahl); i++) { const p = wo(rA, rB); if (p) aus.push({ ...p, y: hoehe(p.x, p.z) - 0.04, r: r() * TAU, ...mache() }); } return aus; };
	const GRUEN = [0xffffff, 0xe8f0d0, 0xc8d8a8, 0xffffff, 0xd8e8b0, 0xa8c088, 0xf0e8a0];
	// Büsche: mittel und hoch, in Haufen (dazu eine Zufalls-Gruppe), Farben gemischt
	const busch = [];
	const BUSCHTON = [...GRUEN, 0xe6dc9a, 0xb8cc98, 0x9fb47e]; // 17.12.2026: mehr Farbvielfalt (gelblich, blaugrün, dunkel)
	for (const p of streu(flaeche * 0.09 * k, () => { const s = 0.4 + Math.pow(r(), 1.4) * 1.3; return { s, sy: s * (0.75 + r() * 0.85), farbe: BUSCHTON[Math.floor(r() * BUSCHTON.length)] }; })) { // Größenvielfalt: viele kleine, einzelne große
		busch.push(p);
		if (r() < 0.5) { const w = r() * TAU, d = 0.9 + r() * 1.2, x = p.x + Math.cos(w) * d, z = p.z + Math.sin(w) * d; if (frei(x, z)) busch.push({ ...p, x, z, y: hoehe(x, z) - 0.04, s: p.s * (0.6 + r() * 0.5), sy: p.sy * (0.6 + r() * 0.6), farbe: GRUEN[Math.floor(r() * GRUEN.length)] }); }
	}
	g.add(viele(buschG, buschMat(), busch, k >= 1));
	g.add(viele(F.grasG, mat, streu(flaeche * 0.2 * k, () => ({ s: 0.9 + r() * 0.9, sy: 1 + r() * 1.1, farbe: GRUEN[Math.floor(r() * 3)] }))));
	g.add(viele(F.farnG, mat, streu(flaeche * 0.02 * k, () => ({ s: 0.9 + r() * 0.9 }))));
	if (opt.waldboden !== false) g.add(baueWaldboden(welt, r, streu, flaeche, k, frei, wo, hoehe)); // Laubhaufen, Moos, Totholz, Stümpfe gegen den flachen Eindruck
	// Bäume (Abstand ≥ 3,4 m zueinander, damit sie nicht ineinander stehen)
	const baeume = [], liste = [], raster = new Map(), zelle = 3.4;
	const frei2 = (x, z) => { const a = Math.floor(x / zelle), b = Math.floor(z / zelle); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of raster.get((a + i) + ',' + (b + j)) || []) if ((o.x - x) ** 2 + (o.z - z) ** 2 < zelle * zelle) return false; return true; };
	const setze = (x, z, h, nadel = false) => { const o = { x, z, y: hoehe(x, z) - 0.05, h, nadel }; liste.push(o); baeume.push({ x, z, r: 0.28 + h * 0.012 }); const key = Math.floor(x / zelle) + ',' + Math.floor(z / zelle); (raster.get(key) || raster.set(key, []).get(key)).push(o); };
	const kb = handy ? 0.45 : 1; // Handy: nur knapp die Hälfte der Bäume (je 400–1000 Dreiecke); den Wald-Eindruck tragen dort die billigen Büsche, Farn und Gras
	for (let i = 0, n = Math.round(flaeche * 0.02 * k * kb); i < n; i++) { const p = wo(); if (p && frei2(p.x, p.z)) setze(p.x, p.z, 7 + r() * 10, r() < 0.22); }
	// Gürtel um einen Sperrpunkt: zwei Reihen hohe Büsche mit Bäumen davor – Sicht von außen zu, innen (frei) offen
	if (ring) {
		const hohe = [], r0 = ring.frei, dichteRing = 1.35;
		for (let reihe = 0; reihe < 4; reihe++) {
			const rr = r0 + 0.5 + reihe * 2.2, n = Math.round(TAU * rr / dichteRing);
			for (let i = 0; i < n; i++) {
				const w = i / n * TAU + r() * 0.12, d = rr + (r() - 0.5) * 1.6, x = ring.x + Math.cos(w) * d, z = ring.z + Math.sin(w) * d;
				if (!frei(x, z)) continue;
				const s = 1.25 + r() * 0.7, y0 = hoehe(x, z);
				// steigt das Gelände nach außen an, sähe man von dort über die Büsche hinweg in die Lichtung: dann wachsen sie höher (bis ×2,6)
				const nach = (Math.max(hoehe(x + Math.sin(w) * 14, z + Math.cos(w) * 14), hoehe(x + Math.sin(w) * 28, z + Math.cos(w) * 28)) - y0), hoch = 1 + Math.min(1.6, Math.max(0, nach) / 3.5);
				hohe.push({ x, z, y: y0 - 0.04, r: r() * TAU, s, sy: s * (1.4 + r() * 0.5) * hoch, farbe: GRUEN[Math.floor(r() * GRUEN.length)] });
			}
		}
		g.add(viele(buschG, buschMat(), hohe, !handy));
		// dazwischen Gras und Farn, dahinter Bäume
		const tief = [];
		for (let i = 0, n = Math.round(260 * k); i < n; i++) { const w = r() * TAU, d = r0 + 0.5 + r() * 9, x = ring.x + Math.cos(w) * d, z = ring.z + Math.sin(w) * d; if (frei(x, z)) tief.push({ x, z, y: hoehe(x, z) - 0.03, r: r() * TAU, s: 1 + r() * 0.9, sy: 1.2 + r() * 1.2 }); }
		g.add(viele(F.grasG, mat, tief));
		for (let i = 0, n = Math.round(TAU * (r0 + 3) / 3.6); i < n; i++) { const w = i / n * TAU + r() * 0.2, d = r0 + 2 + r() * 4, x = ring.x + Math.cos(w) * d, z = ring.z + Math.sin(w) * d; if (frei(x, z) && frei2(x, z)) setze(x, z, 5 + r() * 4, r() < 0.3); }
		for (let i = 0, n = Math.round(ring.aussen * 3 * k * kb); i < n; i++) { const w = r() * TAU, d = r0 + 7 + r() * ring.aussen, x = ring.x + Math.cos(w) * d, z = ring.z + Math.sin(w) * d; if (frei(x, z) && frei2(x, z)) setze(x, z, 8 + r() * 9, r() < 0.2); }
	}
	g.add(baueBaeume(welt, liste, k >= 0.5));
	return {
		gruppe: g, baeume, anzahl: { busch: busch.length, baeume: liste.length },
		update(p) { g.visible = Math.hypot(p.x - mitte.x, p.z - mitte.z) < radius + 240; }
	};
}
