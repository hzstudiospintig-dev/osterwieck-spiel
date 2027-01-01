// Brockenbahn: Dampflok der HSB-Neubauloks (Baureihe 99.23–24, Nr. 99 7231–7247 in Fahrtrichtung; Achsfolge 1'E1' h2t, 12,5 m über Puffer, Treibräder Ø 1000 mm, Laufräder Ø 550 mm,
// Zylinder 500 × 500 mm außen, Heusinger-Steuerung mit Kuhnscher Schleife, Treibstange auf die 3. Kuppelachse) – ohne Logos und ohne echte Betriebsnummer (31.12.2026).
// Aufbau: unbewegter Körper (wenige Gitter, Eckfarben), Räder und Stangen als InstancedMesh, deren Matrizen jedes Bild aus der Fahrstrecke gerechnet werden:
//   Kurbelwinkel θ = θ0 − Weg/R (rechts 90° voraus), Kuppelstange parallel, Treibstange mit Kreuzkopf (Länge fest, Kreuzkopf gleitet), Gegenkurbel, Schwingenstange, Schwinge,
//   Schieberschubstange, Voreilhebel, Lenkerstange, Schieberstange – jedes Gelenk wird aus Kreisschnitten gelöst, die Länge der Stangen bleibt immer gleich.
// Lokales Maß: +x = Fahrtrichtung (Schornstein vorn), y = Schienenoberkante 0, z = rechts. Räder Ø 1,0 m auf y = 0,5.
import * as THREE from 'three';
import { Sam } from './brocken_geo.js';
import { lokKoerper } from './brockenbahn_lok_koerper.js';

export const LOK = {   // Maße nach der Schnittzeichnung der Baureihe 99.23–24 (Achsstände 1950 / 4 × 1200 / 1950 mm, 12 610 mm über Puffer); Gestänge aus Kreisschnitt-Rechnung abgestimmt (alle Winkel schließen)
	R: 0.5, Rp: 0.275, achsen: [-2.4, -1.2, 0, 1.2, 2.4], pony: [4.35, -4.35], zRad: 0.56, zStange: 0.80, kurbel: 0.25,
	treib: 2, Lm: 2.1, ycross: 0.62, zylHinten: 2.95, T: [1.66, 0.90], Rl: 0.495, Le: 1.897, Lr: 0.702, lv: 0.74, kL: 0.6, gegen: 0.143, blockD: 0.337, laenge: 12.61, schlotX: 4.95, schlotY: 3.7,
};
const V = THREE.Vector3;
// Schnittpunkte zweier Kreise (a, ra) und (b, rb); w = +1/−1 wählt die Seite (links/rechts von a → b)
function kreise(ax, ay, ra, bx, by, rb, w) {
	const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1e-6, a = (ra * ra - rb * rb + d * d) / (2 * d), h2 = ra * ra - a * a, h = Math.sqrt(Math.max(0, h2));
	const mx = ax + dx * a / d, my = ay + dy * a / d; return [mx - dy * h / d * w, my + dx * h / d * w];
}

// Rad (Ø 2R): Scheibe rot mit Speichenmulden, schwarzer Reifen mit Spurkranz, Nabe, Gegengewicht (Halbmond). Ursprung = Achse, Drehachse z.
function radGeo(R, bunt) {
	const teile = [], farbe = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
	const zyl = (r0, r1, h, z, c, seg = 28) => { const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1).rotateX(Math.PI / 2).translate(0, 0, z); teile.push(farbe(g.toNonIndexed(), c)); };
	const rot = bunt ? 0xb4201b : 0x17181a, schw = 0x16171a, stahl = 0x8c9094;
	zyl(R * 0.97, R * 0.97, 0.05, 0, rot);                                         // Radstern/Scheibe
	zyl(R, R, 0.075, 0.0, schw);                                                    // Reifen (Lauffläche)
	zyl(R * 1.12, R * 1.12, 0.022, -0.05, schw);                                    // Spurkranz innen
	zyl(R * 0.2, R * 0.2, 0.13, 0.015, stahl, 14);                                  // Nabe
	if (bunt) { zyl(R * 0.1, R * 0.1, 0.17, 0.04, 0xb28a3a, 10); }
	for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.17, g = new THREE.BoxGeometry(R * 0.58, R * 0.075, 0.06).translate(R * 0.5, 0, 0.0).rotateZ(a); teile.push(farbe(g.toNonIndexed(), rot)); }
	if (bunt) { // Gegengewicht als Kreisausschnitt, gegenüber dem Kurbelzapfen (Zapfen bei Winkel 0)
		const sh = new THREE.Shape(); sh.absarc(0, 0, R * 0.9, Math.PI * 0.62, Math.PI * 1.38, false); sh.absarc(0, 0, R * 0.58, Math.PI * 1.38, Math.PI * 0.62, true);
		const g = new THREE.ExtrudeGeometry(sh, { depth: 0.045, bevelEnabled: false }).translate(0, 0, 0.02); teile.push(farbe(g.toNonIndexed(), 0xa81c18));
	}
	const alle = teile.map(g => { const q = g.clone(); if (q.index) return q.toNonIndexed(); return q; });
	for (const g of alle) { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); }
	return mergeGeo(alle);
}
function mergeGeo(list) {
	let n = 0; for (const g of list) n += g.attributes.position.count;
	const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3); let o = 0;
	for (const g of list) { const c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); U.set(g.attributes.uv.array, o * 2); C.set(g.attributes.color.array, o * 3); o += c; }
	const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(N, 3)); m.setAttribute('uv', new THREE.BufferAttribute(U, 2)); m.setAttribute('color', new THREE.BufferAttribute(C, 3)); return m;
}

export class Lok {
	constructor(S, opt = {}) {
		this.S = S; this.G = new THREE.Group(); this.G.name = 'bb-lok'; this.klein = !!opt.klein; this.weg = 0;
		// eigene Stoffe ohne Schneeauflage (Lok ist warm, Stangen laufen)
		if (!S.bbLok) { S.bbLok = S.farbe2.clone(); S.bbLok.userData.keinSchnee = true; S.bbStahl = S.stahlhell.clone(); S.bbStahl.userData.keinSchnee = true; S.bbMessing = S.messing.clone(); S.bbMessing.userData.keinSchnee = true; }
		// Körper
		const sam = new Sam(S); lokKoerper(sam, LOK, opt); const k = sam.gruppe('bb-lok-k', true, true); this.G.add(k); this.koerper = k;
		// Räder
		const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.3 }); mat.userData.keinSchnee = true; this.matRad = mat; mat.side = THREE.DoubleSide;
		this.radK = new THREE.InstancedMesh(radGeo(LOK.R, true), mat, 10); this.radP = new THREE.InstancedMesh(radGeo(LOK.Rp, false), mat, 4);
		for (const m of [this.radK, this.radP]) { m.castShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.G.add(m); }
		// Stangen: Einheitskasten, Streckung in x; ein Gitter für alle (Stahl)
		const stg = new THREE.BoxGeometry(1, 1, 1); this.NSTANGE = 30;
		this.stangen = new THREE.InstancedMesh(stg, S.bbStahl, this.NSTANGE); this.stangen.castShadow = true; this.stangen.frustumCulled = false; this.stangen.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.G.add(this.stangen);
		const cg = new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(Math.PI / 2); this.NZAPFEN = 34;
		this.zapfen = new THREE.InstancedMesh(cg, S.bbMessing, this.NZAPFEN); this.zapfen.frustumCulled = false; this.zapfen.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.G.add(this.zapfen);
		this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new V(); this._s = new V(); this.ns = 0; this.nz = 0;
		this.anim(0);
	}
	rod(ax, ay, bx, by, z, h, t) { // Stange von a nach b (lokal xy), Höhe h, Dicke t in z
		const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy); this._q.setFromAxisAngle(new V(0, 0, 1), Math.atan2(dy, dx)); this._p.set((ax + bx) / 2, (ay + by) / 2, z); this._s.set(l, h, t);
		this._m.compose(this._p, this._q, this._s); this.stangen.setMatrixAt(this.ns++, this._m);
	}
	pin(x, y, z, r, l) { this._q.identity(); this._p.set(x, y, z); this._s.set(r, r, l); this._m.compose(this._p, this._q, this._s); this.zapfen.setMatrixAt(this.nz++, this._m); }
	// Stellung der Räder und Stangen nach zurückgelegtem Weg (m); rueck = 1, wenn die Lok rückwärts schiebt (Kulissenstellung für Rückwärtsfahrt: Block unten)
	anim(weg, rueck = 0) {
		const L = LOK, th0 = -weg / L.R; this.ns = 0; this.nz = 0; const m = this._m, q = this._q, p = this._p, s = this._s, z1 = new V(0, 0, 1);
		let ir = 0;
		for (const sg of [1, -1]) {
			const th = th0 + (sg > 0 ? 0 : -Math.PI / 2) * 1, zr = sg * L.zRad;     // rechts 90° voraus (rechts θ, links θ − 90°)
			const ct = Math.cos(th), st = Math.sin(th);
			// Räder
			for (const xa of L.achsen) { q.setFromAxisAngle(z1, th); p.set(xa, L.R, zr); s.set(1, 1, sg); m.compose(p, q, s); this.radK.setMatrixAt(ir++, m); }
			// Kurbelzapfen aller Kuppelachsen (gleicher Winkel)
			const px = ct * L.kurbel, py = L.R + st * L.kurbel, zs = sg * L.zStange;
			// Kuppelstange: von Achse 0 bis 4, waagerecht verschoben um den Zapfenkreis
			this.rod(L.achsen[0] + px, py, L.achsen[4] + px, py, zs, 0.085, 0.045);
			for (const xa of L.achsen) this.pin(xa + px, py, zs + sg * 0.015, 0.05, 0.09);
			// Treibstange auf die Treibachse (3. Kuppelachse): Kreuzkopf bei x = Px + √(Lm² − dy²)
			const xt = L.achsen[L.treib] + px, dyk = L.ycross - py, xc = xt + Math.sqrt(L.Lm * L.Lm - dyk * dyk);
			this.rod(xt, py, xc, L.ycross, zs + sg * 0.045, 0.105, 0.04);
			this.pin(xt, py, zs + sg * 0.06, 0.06, 0.05);
			// Kreuzkopf (Gleitstück in der Gleitbahn) und Kolbenstange zum Zylinder
			this.rod(xc - 0.1, L.ycross, xc + 0.11, L.ycross, zs + sg * 0.045, 0.12, 0.09); this.rod(xc + 0.1, L.ycross, L.zylHinten, L.ycross, zs + sg * 0.045, 0.045, 0.045);
			// ---- Steuerung (Heusinger) ----
			const xa2 = L.achsen[L.treib], ga = th + Math.PI / 2 * (rueck ? -1 : 1), gx = xa2 + px + Math.cos(ga) * L.gegen, gy = py + Math.sin(ga) * L.gegen;     // Gegenkurbel am Zapfen
			this.rod(xt, py, gx, gy, zs + sg * 0.085, 0.045, 0.03); this.pin(gx, gy, zs + sg * 0.1, 0.035, 0.05);
			// Schwinge: unteres Ende E auf Kreis um T (Rl), Abstand zu Q = Le
			const [Ex, Ey] = kreise(gx, gy, L.Le, L.T[0], L.T[1], L.Rl, rueck ? 1 : -1);
			const ux = (L.T[0] - Ex) / L.Rl, uy = (L.T[1] - Ey) / L.Rl;                    // Richtung der Schwinge von E zur Mitte T und darüber hinaus
			this.rod(gx, gy, Ex, Ey, zs + sg * 0.085, 0.04, 0.03);
			this.rod(Ex, Ey, L.T[0] + ux * L.Rl, L.T[1] + uy * L.Rl, zs + sg * 0.085, 0.075, 0.03); this.pin(L.T[0], L.T[1], zs + sg * 0.1, 0.04, 0.06);
			const d = (rueck ? -1 : 1) * L.blockD * L.Rl, Bx = L.T[0] + ux * d, By = L.T[1] + uy * d;                          // Stein in der Schwinge (Vorwärts: oben)
			// Voreilhebel: unten an der Lenkerstange (Kreuzkopf), Punkt C am Hebel trifft die Schieberschubstange (Länge Lr ab B)
			const Ux = xc + 0.12, Uy = L.ycross + 0.40; this.rod(xc + 0.02, L.ycross + 0.04, Ux, Uy, zs + sg * 0.085, 0.04, 0.03);
			const kc = L.kL * L.lv, [Cx, Cy] = kreise(Ux, Uy, kc, Bx, By, L.Lr, 1);
			const wx = (Cx - Ux) / kc, wy = (Cy - Uy) / kc, Vx = Ux + wx * L.lv, Vy = Uy + wy * L.lv;
			this.rod(Ux, Uy, Vx, Vy, zs + sg * 0.1, 0.05, 0.03); this.rod(Bx, By, Cx, Cy, zs + sg * 0.1, 0.04, 0.03);
			this.pin(Ux, Uy, zs + sg * 0.115, 0.03, 0.04); this.pin(Cx, Cy, zs + sg * 0.115, 0.03, 0.04); this.pin(Bx, By, zs + sg * 0.115, 0.03, 0.04);
			// Schieberstange: vom Hebelende waagerecht zur Schieberkastenführung bei x ≈ zylHinten
			this.rod(Vx, Vy, Vx + 0.5, Vy, zs + sg * 0.1, 0.035, 0.035);
		}
		// Laufräder (kein Kurbelzapfen)
		let ip = 0; for (const xp of L.pony) for (const sg of [1, -1]) { q.setFromAxisAngle(z1, th0 * L.R / L.Rp); p.set(xp, L.Rp, sg * L.zRad); s.set(1, 1, sg); m.compose(p, q, s); this.radP.setMatrixAt(ip++, m); }
		this.radK.instanceMatrix.needsUpdate = this.radP.instanceMatrix.needsUpdate = this.stangen.instanceMatrix.needsUpdate = this.zapfen.instanceMatrix.needsUpdate = true;
		this.stangen.count = this.ns; this.zapfen.count = this.nz;
	}
	// Höhe und Lage des Schlots in Weltmaßen (für den Rauch)
	schlot(o = new V()) { return o.set(LOK.schlotX, LOK.schlotY, 0).applyMatrix4(this.G.matrixWorld); }
}
