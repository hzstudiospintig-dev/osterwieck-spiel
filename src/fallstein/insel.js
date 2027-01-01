// Fallstein: „Wolke 7“ – die schwebende Insel 30 m über der Dreieckshütte. Vier Felsbrocken mit Gras, Heide und Birken:
// Hauptinsel (Feuerschale, Paletten-Sofa unter dem Sonnensegel, Runde der Freunde), Hängematten-Insel im Westen, Spiele-Insel im Osten
// (Dart, Würfeltonne, Radio) und über die Hängebrücke der Ausguck im Süden (Bank, Steinhaufen, Blick auf Osterwieck, Harz und Brocken).
// Davor schweben drei kleine Felsen mit Gongs als Wurfziele. Alles im eigenen Maß: x Osten, z Süden, y = 0 = Grasfläche.
// Die Gruppe wird nur gezeichnet, solange man selbst oben ist – von außen ist nichts zu sehen.
import * as THREE from 'three';
import * as M from '../talwiese/modelle.js';
import { zufall, bild, bretterBild, stoff, kiste, walze, stab, klumpen, viele, schatten } from './werkzeug.js';
import { pflanzenFormen, pflanzenMat, baueBirken, DOSIS } from './natur.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2, C = h => new THREE.Color(h);
// begehbare Flächen: Kreise [x, z, r] und die Brücke
export const KREISE = [[0, 0, 6.5], [-9.2, 1.5, 4.6], [8.4, 1.5, 3.6], [0, 20.2, 3.8]];
export const BRUECKE = { x: 0.85, z0: 5.4, z1: 17.0, a: 6.2, b: 16.5, durch: 0.45 };
export const ORTE = {
	feuer: [0, 2.4], luke: [0, -5.3], ankunft: [0, -4.0], sofa: [[-0.95, -0.2], [0, -0.2], [0.95, -0.2]],
	dartWand: [11.25, 1.73, 1.5], dartStand: [8.6, 1.5], tonne: [7.4, -0.7], radio: [6.5, 3.7], steine: [-1.9, 22.7], wurfStand: [-0.9, 23.0],
	bank: [0, 19.3], matten: { innen: -7.0, aussen: -11.4, z0: 1.5, abstand: 1.8, zahl: 5 }, // Hängematten-Gestell (18.12.2026)
 dach: [-4.4, -5.6, 4.4, 1.1], // Sonnensegel: x0, z0, x1, z1 (darunter ist „drinnen“)
	ziele: [[-7, -2.5, 36, 60], [4, -5.5, 46, 100], [12, -1.5, 58, 150]], // x, y, z, Punkte
};
// Höhe der Lauffläche (die Brücke hängt durch); null = daneben
export function inselBoden(x, z) {
	if (Math.abs(x) <= BRUECKE.x + 0.3 && z > BRUECKE.a && z < BRUECKE.b) return -BRUECKE.durch * Math.sin(Math.PI * (z - BRUECKE.a) / (BRUECKE.b - BRUECKE.a));
	for (const k of KREISE) if ((x - k[0]) ** 2 + (z - k[1]) ** 2 < (k[2] + 0.4) ** 2) return 0;
	return null;
}
// Darf die Figur (Kreis mit Halbmesser rand) hier stehen?
export function begehbar(x, z, rand = 0.35) {
	for (const k of KREISE) if ((x - k[0]) ** 2 + (z - k[1]) ** 2 < Math.max(0, k[2] - rand) ** 2) return true;
	return Math.abs(x) < BRUECKE.x - rand * 0.6 && z > BRUECKE.z0 && z < BRUECKE.z1;
}

function felsen(r, saat) { // Unterseite eines Brockens: oben Erde, darunter zerklüfteter Fels, läuft spitz zu
	const tief = r * 1.5 + 2, g = new THREE.LatheGeometry([[r + 0.38, 0], [r + 0.2, -0.35], [r * 0.86, -1.5], [r * 0.6, -tief * 0.42], [r * 0.3, -tief * 0.75], [0.05, -tief]].map(p => new THREE.Vector2(p[0], p[1])), 16);
	const p = g.attributes.position, f = new Float32Array(p.count * 3), erde = C(0x5b4a36), stein = C(0x6f6a62), dunkel = C(0x45423e);
	for (let i = 0; i < p.count; i++) {
		const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = y < -0.2 ? 1 + 0.16 * Math.sin(x * 1.7 + saat) * Math.sin(z * 1.9 - saat) + 0.1 * Math.sin(y * 2.3 + x + saat) : 1;
		p.setXYZ(i, x * n, y, z * n);
		const c = (y > -0.5 ? erde : stein.clone().lerp(dunkel, Math.min(1, -y / tief + 0.25 * Math.sin(x * 3 + z * 2)))); f[i * 3] = c.r; f[i * 3 + 1] = c.g; f[i * 3 + 2] = c.b;
	}
	g.setAttribute('color', new THREE.BufferAttribute(f, 3)); g.computeVertexNormals();
	return g;
}

export function baueInsel(stufe, tw) {
	const G = new THREE.Group(); G.name = 'wolke7';
	const k = DOSIS[stufe] ?? 0.5, fein = k >= 1, r = zufall(707), F = pflanzenFormen(), pm = pflanzenMat();
	const holz = stoff(0x8a6a48, 0.9), dunkelHolz = stoff(0x4f3a2a, 0.9), seil = stoff(0xb49a6a, 1), eisen = stoff(0x3a3d42, 0.5, { metalness: 0.6 });
	const fels = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
	const wiese = new THREE.MeshStandardMaterial({ roughness: 1, map: bild(256, 256, (x, b, h) => {
		const z = zufall(3); x.fillStyle = '#74783f'; x.fillRect(0, 0, b, h);
		for (let i = 0; i < 2600; i++) { x.fillStyle = ['#8a8a4a', '#666d36', '#a39a58', '#5c6634', '#b3a865'][Math.floor(z() * 5)]; x.fillRect(z() * b, z() * h, 2 + z() * 3, 1 + z() * 2); }
	}, [5, 5]) });
	const sperren = []; // Kreise { x, z, r } und Kästen { x, z, hx, hz }
	// ---------- die vier Brocken ----------
	KREISE.forEach(([x, z, rad], i) => {
		const u = new THREE.Mesh(felsen(rad, i * 2.3 + 1), fels); u.position.set(x, 0, z); G.add(u);
		const o = new THREE.Mesh(new THREE.CircleGeometry(rad + 0.4, 30).rotateX(-Math.PI / 2), wiese); o.position.set(x, 0.004 * (i + 1), z); o.receiveShadow = true; G.add(o);
	});
	// Pflanzen auf den Brocken: Gras, Heide, Blumen, kleine Steine, Leuchtpilze am Rand
	const aufInsel = (zahl, rand, mache) => { const aus = []; for (let n = 0; n < zahl * 6 && aus.length < zahl; n++) { const kr = KREISE[Math.floor(r() * 4)], w = r() * TAU, d = kr[2] * (rand + (1 - rand) * Math.sqrt(r())), x = kr[0] + Math.cos(w) * d, z = kr[1] + Math.sin(w) * d; if (Math.hypot(x, z - 2.4) < 3.2 || (Math.abs(x) < 2 && z < 1 && z > -1.5)) continue; aus.push({ x, y: 0, z, r: r() * TAU, ...mache() }); } return aus; };
	G.add(viele(F.grasG, pm, aufInsel(Math.round(260 * k), 0.25, () => ({ s: 0.6 + r() * 0.7 }))));
	G.add(viele(F.heideG, pm, aufInsel(Math.round(170 * k), 0.72, () => ({ s: 0.7 + r() * 0.6 }))));
	G.add(viele(F.blumeG, pm, aufInsel(Math.round(90 * k), 0.4, () => ({ s: 0.6 + r() * 0.6, farbe: [0xffffff, 0xf4d03f, 0xe9a0c8, 0x9b7fd0][Math.floor(r() * 4)] }))));
	G.add(viele(F.stein, pm, aufInsel(Math.round(14 * k) + 4, 0.86, () => ({ s: 0.2 + r() * 0.35 }))));
	const pilze = viele(new THREE.SphereGeometry(0.06, 7, 4, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1c3a36, emissive: 0x39ffd0, emissiveIntensity: 0, roughness: 0.6 }), aufInsel(Math.round(30 * k) + 8, 0.9, () => ({ s: 0.6 + r() * 1.2 })).map(p => ({ ...p, y: 0.05 })));
	G.add(pilze);
	// ---------- Birken (tragen Segel und Hängematten) ----------
	const birken = [[-4.6, -4.0, 7.5], [4.6, -4.0, 7], [10.4, -0.9, 6.5], [2.9, 22.1, 5.5], [-2.6, -5.2, 4.5]];
	G.add(baueBirken(birken.map(b => ({ x: b[0], y: 0, z: b[1], h: b[2], r: b[0] })), fein));
	for (const b of birken) sperren.push({ x: b[0], z: b[1], r: 0.24 });
	// ---------- Zaun aus Pfosten und Seil am Rand (dort, wo kein anderer Brocken anschließt) ----------
	const pfosten = [], seile = [];
	KREISE.forEach(([cx, cz, rad], i) => {
		const n = Math.round(rad * 2.4); let vor = null, erster = null;
		for (let a = 0; a <= n; a++) {
			const w = a / n * TAU, x = cx + Math.cos(w) * (rad + 0.05), z = cz + Math.sin(w) * (rad + 0.05);
			const frei = KREISE.every((o, j) => j === i || Math.hypot(x - o[0], z - o[1]) > o[2] + 0.5) && !(Math.abs(x) < 1.5 && z > 5 && z < 17.5) && Math.hypot(x - ORTE.luke[0], z - ORTE.luke[1]) > 1.3;
			const p = frei ? new V3(x, 0, z) : null;
			if (p && a < n) pfosten.push({ x, y: 0.5, z });
			if (p && vor) seile.push([vor, p]);
			vor = p; erster = erster || p;
		}
	});
	G.add(viele(new THREE.CylinderGeometry(0.045, 0.06, 1.0, 6), dunkelHolz, pfosten, fein));
	// Hängebrücke: Bohlen, Tragseile, Handseile
	const bohlen = [], bz = n => BRUECKE.a + (BRUECKE.b - BRUECKE.a) * n, by = n => -BRUECKE.durch * Math.sin(Math.PI * n);
	for (let i = 0; i < 30; i++) { const n = (i + 0.5) / 30; bohlen.push({ x: (r() - 0.5) * 0.05, y: by(n) - 0.035, z: bz(n), r: (r() - 0.5) * 0.06 }); }
	G.add(viele(new THREE.BoxGeometry(BRUECKE.x * 2 + 0.25, 0.05, 0.29), new THREE.MeshStandardMaterial({ map: bretterBild('#7d6245', 1), roughness: 0.9 }), bohlen, fein));
	for (const s of [-1, 1]) for (let i = 0; i < 10; i++) {
		const a = i / 10, b = (i + 1) / 10, x = s * (BRUECKE.x + 0.1);
		seile.push([new V3(x, by(a), bz(a)), new V3(x, by(b), bz(b))], [new V3(x, by(a) + 1.0, bz(a)), new V3(x, by(b) + 1.0, bz(b))]);
		if (i) seile.push([new V3(x, by(a), bz(a)), new V3(x, by(a) + 1.0, bz(a))]);
	}
	for (const s of [-1, 1]) for (const z of [BRUECKE.a, BRUECKE.b]) G.add(walze(0.07, 0.09, 1.25, dunkelHolz, s * (BRUECKE.x + 0.1), 0.6, z));
	{ // alle Seile als ein Gitter mit vielen Kopien (Zylinder der Länge 1 zwischen zwei Punkten)
		const sm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 5), seil, seile.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), d = new V3(), hoch = new V3(0, 1, 0);
		seile.forEach(([a, b], i) => { const oben = a.y === 0 && b.y === 0 ? 0.92 : 0; d.subVectors(b, a); const l = d.length(); q.setFromUnitVectors(hoch, d.normalize()); m.compose(new V3((a.x + b.x) / 2, (a.y + b.y) / 2 + oben - (oben ? 0.05 : 0), (a.z + b.z) / 2), q, new V3(1, l, 1)); sm.setMatrixAt(i, m); });
		sm.computeBoundingSphere(); G.add(sm);
	}
	// ---------- Hauptinsel: Feuerschale, Sofa unter dem Segel, Sitzstämme ----------
	const [fx, fz] = ORTE.feuer;
	G.add(schatten(walze(0.62, 0.3, 0.3, eisen, fx, 0.42, fz, 14)), walze(0.05, 0.05, 0.3, eisen, fx - 0.3, 0.15, fz + 0.2), walze(0.05, 0.05, 0.3, eisen, fx + 0.3, 0.15, fz + 0.2), walze(0.05, 0.05, 0.3, eisen, fx, 0.15, fz - 0.35));
	const feuer = M.baueFeuerstelle(0.82); feuer.gruppe.position.set(fx, 0.5, fz); G.add(feuer.gruppe);
	sperren.push({ x: fx, z: fz, r: 0.7 });
	// Paletten-Sofa: zwei Lagen Paletten, Polster, Rückenlehne, Kissen
	const sofa = new THREE.Group(), polster = stoff(0x9a4a3a, 1), kissen = [0xd9a441, 0x3f7f8a, 0xcfc4a8, 0x7a4a8a];
	const paletteMat = new THREE.MeshStandardMaterial({ map: bretterBild('#a58a62', 3), roughness: 0.95 });
	sofa.add(kiste(3.1, 0.3, 0.95, paletteMat, 0, 0.15, -0.3), kiste(3.1, 0.14, 0.8, polster, 0, 0.37, -0.25), kiste(3.1, 0.6, 0.14, paletteMat, 0, 0.62, -0.74), kiste(3.0, 0.42, 0.12, polster, 0, 0.72, -0.62));
	kissen.forEach((f, i) => { const ki = kiste(0.42, 0.4, 0.14, stoff(f, 1), -1.3 + i * 0.87, 0.68, -0.52); ki.rotation.set(-0.25, 0, (r() - 0.5) * 0.3); sofa.add(ki); });
	G.add(schatten(sofa, fein)); sperren.push({ x: 0, z: -0.42, hx: 1.6, hz: 0.5, sitz: 0.46 });
	// Schaukelstuhl (Opa Hotte) – wippt in update
	const stuhl = new THREE.Group();
	stuhl.add(kiste(0.6, 0.06, 0.55, holz, 0, 0.44, 0), kiste(0.6, 0.85, 0.06, holz, 0, 0.9, -0.28), kiste(0.06, 0.25, 0.5, holz, -0.31, 0.62, 0), kiste(0.06, 0.25, 0.5, holz, 0.31, 0.62, 0));
	for (const s of [-1, 1]) { const kufe = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.03, 5, 14, 0.9), dunkelHolz); kufe.rotation.set(0, Math.PI / 2, 0); kufe.rotation.z = -Math.PI / 2 - 0.45; kufe.position.set(s * 0.28, 1.12, 0); stuhl.add(kufe, kiste(0.05, 0.42, 0.05, holz, s * 0.28, 0.22, 0.2), kiste(0.05, 0.42, 0.05, holz, s * 0.28, 0.22, -0.2)); }
	stuhl.position.set(-2.55, 0, 2.4); stuhl.rotation.y = Math.PI / 2; G.add(schatten(stuhl, fein)); sperren.push({ x: -2.55, z: 2.4, r: 0.45 });
	// liegender Stamm (Bernd) und zwei Baumstümpfe für Gäste
	const rinde = stoff(0x5d4a38, 1), schnitt = stoff(0xc9a877, 0.9);
	const stamm = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 1.7, 10), [rinde, schnitt, schnitt]); stamm.rotation.x = Math.PI / 2; stamm.position.set(2.6, 0.24, 2.4); G.add(schatten(stamm, fein)); sperren.push({ x: 2.6, z: 2.4, hx: 0.26, hz: 0.85, sitz: 0.47 });
	const stuempfe = [[-1.75, 4.45], [1.75, 4.45]];
	for (const [x, z] of stuempfe) { G.add(schatten(new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.31, 0.46, 10), [rinde, schnitt, schnitt]).translateX(x).translateY(0.23).translateZ(z), fein)); sperren.push({ x, z, r: 0.3, sitz: 0.46 }); }
	// Kiste mit Flasche (Flaschendrehen)
	G.add(schatten(kiste(0.55, 0.3, 0.55, paletteMat, 0.75, 0.15, 1.05), fein)); sperren.push({ x: 0.75, z: 1.05, r: 0.3 });
	const flasche = new THREE.Group(), glas = stoff(0x2f6b3a, 0.25, { transparent: true, opacity: 0.85 });
	flasche.add(walze(0.035, 0.035, 0.17, glas, 0, 0, -0.03, 10).rotateX(Math.PI / 2), walze(0.013, 0.03, 0.1, glas, 0, 0, 0.1, 8).rotateX(Math.PI / 2));
	flasche.position.set(0.75, 0.34, 1.05); G.add(flasche);
	// Sonnensegel zwischen zwei Birken und zwei Stangen: darunter ist man „drinnen“
	const ecken = [new V3(-4.6, 4.0, -4.0), new V3(4.6, 4.0, -4.0), new V3(3.7, 2.9, 1.2), new V3(-3.7, 2.9, 1.2)], NS = 7, sp = [], si = [];
	for (let j = 0; j <= NS; j++) for (let i = 0; i <= NS; i++) { const u = i / NS, v = j / NS, p = ecken[0].clone().lerp(ecken[1], u).lerp(ecken[3].clone().lerp(ecken[2], u), v); p.y -= 0.42 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v); sp.push(p.x, p.y, p.z); if (i < NS && j < NS) { const a = j * (NS + 1) + i; si.push(a, a + NS + 1, a + 1, a + 1, a + NS + 1, a + NS + 2); } }
	const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals();
	const segel = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0xd9c9a3, roughness: 1, side: THREE.DoubleSide })); segel.castShadow = fein; segel.receiveShadow = true; G.add(segel);
	for (const s of [-1, 1]) { G.add(walze(0.04, 0.05, 2.95, dunkelHolz, s * 3.7, 1.47, 1.2)); sperren.push({ x: s * 3.7, z: 1.2, r: 0.1 }); }
	// Luke mit Leiter (Rückweg) und Schild
	const [lx, lz] = ORTE.luke;
	G.add(new THREE.Mesh(new THREE.CircleGeometry(0.62, 16).rotateX(-Math.PI / 2), stoff(0x0c0a08, 1)).translateX(lx).translateY(0.03).translateZ(lz), new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.07, 6, 16).rotateX(Math.PI / 2), dunkelHolz).translateX(lx).translateY(0.05).translateZ(lz));
	for (const s of [-1, 1]) G.add(kiste(0.06, 1.3, 0.05, holz, lx + s * 0.24, 0.55, lz - 0.45));
	for (const y of [0.25, 0.55, 0.85]) G.add(kiste(0.5, 0.035, 0.035, holz, lx, y, lz - 0.45));
	const tafel = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.46), new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, map: bild(384, 148, (x, b, h) => {
		x.fillStyle = '#a8885a'; x.fillRect(0, 0, b, h); x.strokeStyle = '#4a3624'; x.lineWidth = 8; x.strokeRect(4, 4, b - 8, h - 8);
		x.fillStyle = '#35261a'; x.textAlign = 'center'; x.font = 'bold 62px Georgia, serif'; x.fillText('WOLKE 7', b / 2, 72); x.font = 'italic 30px Georgia, serif'; x.fillText('nur für Freunde', b / 2, 118);
	}) }));
	tafel.position.set(1.75, 1.45, -5.0); tafel.rotation.y = Math.PI - 0.3; G.add(tafel, walze(0.04, 0.05, 1.4, dunkelHolz, 1.75, 0.7, -5.03)); sperren.push({ x: 1.75, z: -5.03, r: 0.1 });
	// ---------- Hängematten-Insel (18.12.2026, Wunsch: mehr Hängematten nebeneinander, Sicht nach unten und zueinander) ----------
	// Gestell aus zwei Pfostenreihen mit Holm: fünf Hängematten parallel nebeneinander (1,8 m Abstand – man sieht sich über die Ränder),
	// Kopfende innen (höher), Fußende am Westrand der Insel: über die Füße geht der Blick hinaus und hinunter auf Fallstein, Osterwieck und den Harz.
	const MG = ORTE.matten, mattenPfosten = [];
	for (const x of [MG.innen, MG.aussen]) { // je Hängematte ein Pfosten (die Seilschlaufe liegt um ihn), oben ein Holm
		const z0 = MG.z0 - (MG.zahl - 1) / 2 * MG.abstand - 0.35, z1 = MG.z0 + (MG.zahl - 1) / 2 * MG.abstand + 0.35;
		G.add(schatten(kiste(0.1, 0.1, z1 - z0 + 0.2, dunkelHolz, x, 2.0, (z0 + z1) / 2), fein)); // Holm
		for (let n = 0; n < MG.zahl; n++) { const z = MG.z0 + (n - (MG.zahl - 1) / 2) * MG.abstand; G.add(schatten(walze(0.055, 0.065, 2.05, dunkelHolz, x, 1.0, z, 8), fein)); sperren.push({ x, z, r: 0.1 }); if (x === MG.aussen) mattenPfosten.push(new V3(x, 2.08, z)); }
	}
	const matten = [];
	for (let n = 0; n < MG.zahl; n++) {
		const z = MG.z0 + (n - (MG.zahl - 1) / 2) * MG.abstand;
		const a = new V3(MG.aussen + 0.1, 1.55, z), b = new V3(MG.innen - 0.1, 1.85, z); // a = Fußende (außen), b = Kopfende (innen, höher)
		const h = M.baueHaengematte(a, b, 0.95); G.add(h.gruppe); matten.push({ h, a, b, blick: Math.PI }); // blick: Richtung Kopf → Füße als Winkel (cos, sin) = nach Westen
	}
	// ---------- Spiele-Insel: Dartwand, Würfeltonne mit zwei Kisten, Radio ----------
	const [dx, dy, dz] = ORTE.dartWand;
	G.add(schatten(kiste(0.08, 2.3, 1.7, new THREE.MeshStandardMaterial({ map: bretterBild('#6b5139', 6), roughness: 0.9 }), dx + 0.07, 1.25, dz), fein), kiste(0.1, 2.4, 0.1, dunkelHolz, dx + 0.1, 1.2, dz - 0.8), kiste(0.1, 2.4, 0.1, dunkelHolz, dx + 0.1, 1.2, dz + 0.8));
	const scheibe = new THREE.Mesh(new THREE.CircleGeometry(0.225, 40), new THREE.MeshStandardMaterial({ roughness: 0.85, map: bild(256, 256, (x, b) => {
		x.fillStyle = '#16140f'; x.fillRect(0, 0, b, b);
		for (let i = 10; i >= 1; i--) { x.beginPath(); x.arc(128, 128, i * 12.4, 0, 7); x.fillStyle = i === 1 ? '#d93a2a' : i === 2 ? '#2f8f4a' : i % 2 ? '#e8dfc8' : '#1d1a15'; x.fill(); }
		x.strokeStyle = '#b9b3a2'; x.lineWidth = 1; for (let i = 1; i <= 10; i++) { x.beginPath(); x.arc(128, 128, i * 12.4, 0, 7); x.stroke(); }
	}) }));
	scheibe.position.set(dx, dy, dz); scheibe.rotation.y = -Math.PI / 2; G.add(scheibe);
	sperren.push({ x: dx + 0.1, z: dz, hx: 0.12, hz: 0.9 });
	const [tx, tz] = ORTE.tonne;
	G.add(schatten(walze(0.34, 0.3, 0.78, new THREE.MeshStandardMaterial({ map: bretterBild('#7a5a3c', 5, [3, 1]), roughness: 0.85 }), tx, 0.39, tz, 14), fein), kiste(0.42, 0.44, 0.42, paletteMat, tx - 0.72, 0.22, tz), kiste(0.42, 0.44, 0.42, paletteMat, tx + 0.72, 0.22, tz));
	const wuerfel = [0, 1].map(i => { const w = kiste(0.06, 0.06, 0.06, stoff(0xf3efe4, 0.5), tx - 0.08 + i * 0.16, 0.81, tz + (i ? 0.06 : -0.05)); G.add(w); return w; });
	sperren.push({ x: tx, z: tz, hx: 1.0, hz: 0.42 });
	const [rx, rz] = ORTE.radio, radio = new THREE.Group();
	radio.add(kiste(0.5, 0.5, 0.5, paletteMat, 0, 0.25, 0), kiste(0.42, 0.24, 0.14, stoff(0x8a3b2a, 0.5), 0, 0.62, 0), walze(0.07, 0.07, 0.02, stoff(0x1a1a1a, 0.8), -0.1, 0.62, 0.075, 12).rotateX(Math.PI / 2), walze(0.07, 0.07, 0.02, stoff(0x1a1a1a, 0.8), 0.1, 0.62, 0.075, 12).rotateX(Math.PI / 2), stab(new V3(0.16, 0.74, 0), new V3(0.3, 1.15, 0), 0.006, eisen, 4));
	radio.position.set(rx, 0, rz); radio.rotation.y = -0.6; G.add(schatten(radio, fein)); sperren.push({ x: rx, z: rz, r: 0.36 });
	// ---------- Ausguck: Bank, Steinhaufen ----------
	const bank = M.baueBank(); bank.gruppe.position.set(ORTE.bank[0], 0, ORTE.bank[1]); G.add(bank.gruppe); sperren.push({ x: ORTE.bank[0], z: ORTE.bank[1], hx: 0.95, hz: 0.27, sitz: 0.95 });
	const haufen = []; for (let i = 0; i < 12; i++) { const w = r() * TAU, d = r() * 0.33; haufen.push({ x: ORTE.steine[0] + Math.cos(w) * d, y: 0.05 + (0.33 - d) * 0.5, z: ORTE.steine[1] + Math.sin(w) * d, s: 0.09 + r() * 0.06, r: r() * 6 }); }
	G.add(viele(F.stein, pm, haufen)); sperren.push({ x: ORTE.steine[0], z: ORTE.steine[1], r: 0.35 });
	// ---------- Wurfziele: kleine schwebende Felsen mit Gong im Holzrahmen ----------
	const gongMat = new THREE.MeshStandardMaterial({ color: 0xc9983a, metalness: 0.85, roughness: 0.3, emissive: 0x3a2400, emissiveIntensity: 0.3 });
	const ziele = ORTE.ziele.map(([x, y, z, punkte], i) => {
		const zg = new THREE.Group(); zg.position.set(x, y, z);
		zg.add(new THREE.Mesh(felsen(1.5, i + 9), fels), new THREE.Mesh(new THREE.CircleGeometry(1.9, 14).rotateX(-Math.PI / 2), wiese).translateY(0.01));
		zg.add(kiste(0.1, 2.5, 0.1, dunkelHolz, -1.15, 1.25, 0), kiste(0.1, 2.5, 0.1, dunkelHolz, 1.15, 1.25, 0), kiste(2.5, 0.1, 0.1, dunkelHolz, 0, 2.5, 0));
		const gong = new THREE.Group(); gong.add(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.05, 22).rotateX(Math.PI / 2), gongMat), stab(new V3(-0.4, 0.75, 0), new V3(-0.4, 1.02, 0), 0.01, seil, 4), stab(new V3(0.4, 0.75, 0), new V3(0.4, 1.02, 0), 0.01, seil, 4));
		gong.position.set(0, 1.45, 0); zg.add(gong); G.add(zg);
		return { ort: new V3(x, y + 1.45, z), r: 0.9, punkte, gong, schwing: 0 };
	});
	// ---------- Lichter: Lichterketten, Laternen ----------
	const kettenPunkte = [
		[new V3(-4.6, 3.6, -4.0), new V3(-3.7, 2.85, 1.2), new V3(0, 2.6, 4.6), new V3(3.7, 2.85, 1.2), new V3(4.6, 3.6, -4.0)],
		[new V3(-0.95, 1.2, 6.2), new V3(-0.95, 0.75, 11.3), new V3(-0.95, 1.2, 16.5), new V3(2.9, 2.9, 22.1)],
		mattenPfosten,
		[new V3(4.6, 3.3, -4.0), new V3(10.4, 3.0, -0.9), new V3(11.3, 2.45, 1.5)],
	].slice(0, k < 0.2 ? 1 : k < 0.5 ? 2 : 4);
	const ketten = kettenPunkte.map((p, i) => { const l = M.baueLichterkette(p, Math.round((i ? 14 : 26) * Math.min(1, 0.5 + k)), i === 2 ? 0x9fe8ff : 0xffd28a); G.add(l.gruppe); return l; });
	const laterneMat = new THREE.MeshStandardMaterial({ color: 0x33291c, emissive: 0xffb040, emissiveIntensity: 1.2, roughness: 0.6 });
	const laternen = [[0.4, 0.3, 19.0], [9.9, 2.3, -0.75], [ORTE.matten.innen, 2.12, ORTE.matten.z0]].map(p => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.22, 8), laterneMat); l.position.set(p[0], p[1], p[2]); G.add(l); return new V3(p[0], p[1] + 0.1, p[2]); });
	// ein paar Wolkenfetzen unter und neben der Insel (ziehen langsam)
	const wolkenMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.42, roughness: 1, depthWrite: false });
	const wolken = []; for (let i = 0; i < (k < 0.3 ? 3 : 7); i++) { const w = new THREE.Mesh(klumpen(1, 0.25, i * 3.3, () => C(0xffffff), 0.35), wolkenMat); const a = i / 7 * TAU + 0.4, d = 13 + r() * 12; w.scale.setScalar(3 + r() * 3.5); w.position.set(Math.cos(a) * d, -3.5 - r() * 5, 8 + Math.sin(a) * d); w.userData = { a, d, v: 0.01 + r() * 0.015, y: w.position.y }; w.renderOrder = 3; G.add(w); wolken.push(w); }
	const rauch = M.baueRauch(fein ? 110 : 60); G.add(rauch.gruppe);
	return {
		gruppe: G, sperren, feuer, feuerOrt: new V3(fx, 0.9, fz), stuhl, flasche, matten, ziele, wuerfel, ketten, laternen, rauch, stuempfe, scheibe,
		update(t, dt, nacht) {
			feuer.update(t, dt, 1);
			for (const l of ketten) l.update(t);
			stuhl.rotation.x = Math.sin(t * 1.15) * 0.07;
			pilze.material.emissiveIntensity = nacht ? 1.6 + 0.5 * Math.sin(t * 1.3) : 0;
			laterneMat.emissiveIntensity = nacht ? 2.6 : 0.5;
			wolkenMat.opacity = nacht ? 0.2 : 0.42;
			for (const w of wolken) { const u = w.userData; u.a += u.v * dt; w.position.set(Math.cos(u.a) * u.d, u.y + Math.sin(t * 0.2 + u.d) * 0.4, 8 + Math.sin(u.a) * u.d); }
			for (const z of ziele) { if (z.schwing > 0.001) { z.schwing *= Math.exp(-dt * 1.3); z.gong.rotation.x = Math.sin(t * 9) * z.schwing; } }
			rauch.update(dt);
		},
	};
}
