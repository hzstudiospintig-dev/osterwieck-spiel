// Maulwurfsalarm: die Spielfiguren – Harzer Bergwichtel. Eigene Form (kein Astronaut): glockenförmiger Kittel mit Gürtel, runder Kopf mit
// Knollennase, weißer Bart, kurze Beine in Stiefeln. Kostüm = Farbe des Kittels + Hut + Zubehör (Listen in kostueme.js).
// Je Wichtel fünf Zeichenaufrufe (Rumpf samt Kopf/Hut/Zubehör, zwei Beine, zwei Arme), rund 1500 Dreiecke.
import * as THREE from 'three';
import { Bau, baueStoff, toene, EBENE } from './stoff.js';
import { FARBEN } from './kostueme.js';

export const AUGE = 1.24;      // Augenhöhe der Ego-Sicht (m)
const HAUT = 0xf2c9a2, BART = 0xf4f4f0, STIEFEL = 0x3a2a20, GUERTEL = 0x4a3222, GOLD = 0xf2c230;

// Grundformen einmal anlegen (werden nur in die Sammler kopiert)
const G = {
	kugel: new THREE.SphereGeometry(1, 14, 10), halb: new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2),
	zyl: new THREE.CylinderGeometry(1, 1, 1, 12), kegel: new THREE.ConeGeometry(1, 1, 12), stumpf: new THREE.CylinderGeometry(0.72, 1, 1, 12),
	ring: new THREE.TorusGeometry(1, 0.16, 6, 14), kasten: new THREE.BoxGeometry(1, 1, 1),
	kittel: new THREE.LatheGeometry([[0, 0.24], [0.29, 0.24], [0.36, 0.33], [0.37, 0.5], [0.34, 0.7], [0.26, 0.88], [0.2, 0.96], [0, 0.97]].map(([r, y]) => new THREE.Vector2(r, y)), 14),
	umhang: new THREE.CylinderGeometry(0.24, 0.44, 0.72, 10, 1, true, Math.PI * 0.5, Math.PI),
};

function baueHut(b, h, farbe) {
	const Y = 1.3; // Scheitel
	if (h === 0) { // Zipfelmütze: Kegelstumpf, darauf die abgeknickte Spitze mit Bommel
		const f = toene(farbe, -0.25);
		b.teil(G.stumpf, f, 0, Y + 0.08, 0, 0, 0, 0, 0.235, 0.22, 0.235).teil(G.kegel, f, 0.05, Y + 0.33, -0.03, -0.25, 0, -0.45, 0.17, 0.36, 0.17).teil(G.kugel, 0xffffff, 0.17, Y + 0.48, -0.08, 0, 0, 0, 0.065);
		b.teil(G.ring, 0xffffff, 0, Y - 0.02, 0, Math.PI / 2, 0, 0, 0.225, 0.225, 0.3);
	} else if (h === 1) { // Grubenhelm mit Lampe
		b.teil(G.halb, 0xe8e2d0, 0, Y - 0.07, 0, 0, 0, 0, 0.255, 0.22, 0.265).teil(G.zyl, 0xe8e2d0, 0, Y - 0.06, 0.03, 0, 0, 0, 0.3, 0.025, 0.32);
		b.teil(G.kasten, 0x30343a, 0, Y + 0.03, 0.25, 0, 0, 0, 0.09, 0.09, 0.06).teil(G.zyl, 0xfff2a0, 0, Y + 0.03, 0.285, Math.PI / 2, 0, 0, 0.035, 0.02, 0.035);
	} else if (h === 2) { // Zylinder
		b.teil(G.zyl, 0x1c1c22, 0, Y + 0.14, 0, 0, 0, 0, 0.17, 0.34, 0.17).teil(G.zyl, 0x1c1c22, 0, Y - 0.02, 0, 0, 0, 0, 0.3, 0.025, 0.3).teil(G.zyl, 0xc0282a, 0, Y + 0.03, 0, 0, 0, 0, 0.176, 0.06, 0.176);
	} else if (h === 3) { // Kochmütze
		b.teil(G.zyl, 0xfafafa, 0, Y + 0.08, 0, 0, 0, 0, 0.19, 0.22, 0.19).teil(G.kugel, 0xfafafa, 0, Y + 0.25, 0, 0, 0, 0, 0.26, 0.15, 0.26);
	} else if (h === 4) { // Krone
		b.teil(G.zyl, GOLD, 0, Y + 0.02, 0, 0, 0, 0, 0.2, 0.12, 0.2);
		for (let i = 0; i < 6; i++) { const w = i / 6 * Math.PI * 2; b.teil(G.kegel, GOLD, Math.sin(w) * 0.17, Y + 0.14, Math.cos(w) * 0.17, 0, 0, 0, 0.05, 0.13, 0.05); }
		b.teil(G.kugel, 0xd02030, 0, Y + 0.03, 0.2, 0, 0, 0, 0.035);
	} else if (h === 5) { // Cowboyhut
		b.teil(G.zyl, 0x8a5a30, 0, Y - 0.02, 0, 0.0, 0, 0, 0.4, 0.025, 0.33).teil(G.stumpf, 0x8a5a30, 0, Y + 0.1, 0, 0, 0, 0, 0.2, 0.22, 0.2).teil(G.zyl, 0x3a2414, 0, Y + 0.02, 0, 0, 0, 0, 0.205, 0.04, 0.205);
	} else if (h === 6) { // Propellermütze
		b.teil(G.halb, 0x2a70d8, 0, Y - 0.07, 0, 0, 0, 0, 0.25, 0.2, 0.25).teil(G.kasten, 0xf0c81e, 0, Y - 0.05, 0.23, -0.15, 0, 0, 0.26, 0.02, 0.16);
		b.teil(G.zyl, 0xd8352a, 0, Y + 0.16, 0, 0, 0, 0, 0.015, 0.08, 0.015).teil(G.kasten, 0xf0c81e, 0, Y + 0.2, 0, 0, 0.5, 0.25, 0.4, 0.012, 0.06).teil(G.kasten, 0xd8352a, 0, Y + 0.2, 0, 0, 0.5 + Math.PI / 2, 0.25, 0.4, 0.012, 0.06);
	} else if (h === 7) { // Blumentopf mit Blume
		b.teil(G.stumpf, 0xb5562c, 0, Y + 0.07, 0, Math.PI, 0, 0, 0.2, 0.24, 0.2).teil(G.zyl, 0x2f9a45, 0.02, Y + 0.3, 0, 0, 0, 0.1, 0.014, 0.24, 0.014);
		for (let i = 0; i < 6; i++) { const w = i / 6 * Math.PI * 2; b.teil(G.kugel, 0xffffff, 0.04 + Math.sin(w) * 0.055, Y + 0.43 + Math.cos(w) * 0.055, 0, 0, 0, 0, 0.035, 0.035, 0.02); }
		b.teil(G.kugel, 0xf0c81e, 0.04, Y + 0.43, 0.01, 0, 0, 0, 0.035, 0.035, 0.025);
	} else if (h === 8) { // Wikingerhelm
		b.teil(G.halb, 0x9aa0a8, 0, Y - 0.07, 0, 0, 0, 0, 0.25, 0.21, 0.25).teil(G.ring, 0x6a5a3a, 0, Y - 0.06, 0, Math.PI / 2, 0, 0, 0.245, 0.245, 0.2);
		for (const s of [-1, 1]) b.teil(G.kegel, 0xf4ecd8, s * 0.27, Y + 0.08, 0, 0, 0, -s * 0.6, 0.06, 0.26, 0.06);
	} else if (h === 9) { // Partyhut
		b.teil(G.kegel, 0xf062b0, 0, Y + 0.15, 0, 0, 0, 0, 0.16, 0.42, 0.16).teil(G.zyl, 0x1fb8b0, 0, Y + 0.02, 0, 0, 0, 0, 0.14, 0.05, 0.14).teil(G.zyl, 0xf0c81e, 0, Y + 0.14, 0, 0, 0, 0, 0.088, 0.05, 0.088).teil(G.kugel, 0xf0c81e, 0, Y + 0.38, 0, 0, 0, 0, 0.05);
	} else { // ohne Hut: drei Haare
		for (const [x, r] of [[-0.05, 0.3], [0, 0], [0.05, -0.3]]) b.teil(G.zyl, 0xd8d8d0, x, Y + 0.05, 0, 0, 0, r, 0.008, 0.12, 0.008);
	}
}

function baueZubehoer(b, z, farbe, armR) {
	if (z === 1) { // Schal
		b.teil(G.zyl, 0xf4f4f0, 0, 0.97, 0, 0, 0, 0, 0.235, 0.09, 0.235).teil(G.zyl, 0xd8352a, 0, 0.97, 0, 0, 0, 0, 0.238, 0.03, 0.238).teil(G.kasten, 0xf4f4f0, 0.13, 0.82, 0.2, 0.1, 0, -0.1, 0.09, 0.26, 0.03);
	} else if (z === 2) { // Rucksack
		b.teil(G.kasten, 0x6a4a2a, 0, 0.66, -0.36, 0.08, 0, 0, 0.34, 0.4, 0.2).teil(G.kasten, 0x8a6a3a, 0, 0.8, -0.38, 0.08, 0, 0, 0.36, 0.14, 0.2).teil(G.kasten, GOLD, 0, 0.75, -0.485, 0, 0, 0, 0.06, 0.05, 0.02);
	} else if (z === 3) { // Fliege
		for (const s of [-1, 1]) b.teil(G.kegel, 0xd8352a, s * 0.07, 0.94, 0.215, 0, 0, s * Math.PI / 2, 0.055, 0.13, 0.03);
		b.teil(G.kugel, 0x901c18, 0, 0.94, 0.22, 0, 0, 0, 0.03);
	} else if (z === 4) { // Brille
		for (const s of [-1, 1]) b.teil(G.ring, 0x1c1c22, s * 0.085, 1.19, 0.225, 0, 0, 0, 0.06, 0.06, 0.05);
		b.teil(G.kasten, 0x1c1c22, 0, 1.19, 0.23, 0, 0, 0, 0.05, 0.015, 0.015);
	} else if (z === 5) { // Umhang
		b.teil(G.umhang, toene(farbe, -0.45), 0, 0.6, -0.02, 0, 0, 0).teil(G.ring, GOLD, 0, 0.96, 0, Math.PI / 2, 0, 0, 0.215, 0.215, 0.14);
	} else if (z === 6) { // Werkzeuggürtel
		b.teil(G.zyl, 0x8a6a3a, 0, 0.5, 0, 0, 0, 0, 0.385, 0.1, 0.385).teil(G.kasten, 0x8a6a3a, 0.3, 0.44, 0.22, 0, 0.9, 0, 0.12, 0.14, 0.06);
		b.teil(G.zyl, 0x7a5a3a, -0.33, 0.47, 0.2, 0, 0, 0.2, 0.018, 0.26, 0.018).teil(G.kasten, 0x8a8f96, -0.36, 0.6, 0.2, 0, 0, 0.2, 0.14, 0.05, 0.05);
	} else if (z === 7) { // Laterne (hängt an der rechten Hand, schwingt mit dem Arm)
		armR.teil(G.kasten, 0x30343a, 0, -0.5, 0.02, 0, 0, 0, 0.11, 0.03, 0.11).teil(G.kasten, 0xffe680, 0, -0.58, 0.02, 0, 0, 0, 0.085, 0.13, 0.085).teil(G.kasten, 0x30343a, 0, -0.66, 0.02, 0, 0, 0, 0.11, 0.03, 0.11);
	}
}

// Stoffe: fest (alle lebenden Wichtel), durchscheinend (Geister), hell (Vorschaubild)
let stoffFest = null, stoffGeist = null, stoffHell = null;
const stoffe = () => { if (!stoffFest) { stoffFest = baueStoff(); stoffGeist = baueStoff({ deck: 0.42 }); stoffHell = baueStoff({ hell: 1 }); } };

// k = { f, h, z } · Rückgabe: { gruppe, bewege(dt, tempo), setzeArt('lebt' | 'geist' | 'tot'), k, loesche() }
export function baueWichtel(k, hell = false) {
	stoffe();
	const farbe = FARBEN[k.f].hex, rumpf = new Bau(), beine = [new Bau(), new Bau()], arme = [new Bau(), new Bau()];
	// Kittel mit Gürtel und Schnalle, Kragen
	rumpf.fuege(G.kittel, null, farbe);
	rumpf.teil(G.zyl, GUERTEL, 0, 0.52, 0, 0, 0, 0, 0.375, 0.07, 0.375).teil(G.kasten, GOLD, 0, 0.52, 0.37, 0, 0, 0, 0.09, 0.09, 0.03);
	// Kopf: Gesicht, Augen, Knollennase, Bart, Ohren
	rumpf.teil(G.kugel, HAUT, 0, 1.13, 0, 0, 0, 0, 0.23, 0.225, 0.225);
	for (const s of [-1, 1]) {
		rumpf.teil(G.kugel, 0xffffff, s * 0.085, 1.19, 0.185, 0, 0, 0, 0.05, 0.058, 0.04).teil(G.kugel, 0x15171c, s * 0.085, 1.187, 0.218, 0, 0, 0, 0.024, 0.03, 0.016);
		rumpf.teil(G.kugel, HAUT, s * 0.225, 1.13, 0, 0, 0, 0, 0.035, 0.06, 0.05);
		rumpf.teil(G.kasten, BART, s * 0.085, 1.262, 0.2, 0, 0, -s * 0.2, 0.09, 0.022, 0.03); // buschige Brauen
	}
	rumpf.teil(G.kugel, 0xe59378, 0, 1.11, 0.225, 0, 0, 0, 0.075, 0.07, 0.07);
	rumpf.teil(G.kegel, BART, 0, 0.93, 0.15, Math.PI + 0.32, 0, 0, 0.2, 0.36, 0.12).teil(G.kugel, BART, 0, 1.04, 0.17, 0, 0, 0, 0.17, 0.07, 0.09);
	baueHut(rumpf, k.h, farbe);
	baueZubehoer(rumpf, k.z, farbe, arme[1]);
	// Beine (Drehpunkt an der Hüfte) und Arme (Drehpunkt an der Schulter)
	for (const b of beine) b.teil(G.zyl, toene(farbe, -0.35), 0, -0.13, 0, 0, 0, 0, 0.085, 0.26, 0.085).teil(G.kugel, STIEFEL, 0, -0.25, 0.045, 0, 0, 0, 0.1, 0.07, 0.15);
	for (const a of arme) a.teil(G.zyl, farbe, 0, -0.17, 0, 0, 0, 0, 0.07, 0.34, 0.07).teil(G.kugel, HAUT, 0, -0.37, 0, 0, 0, 0, 0.075);
	const stoff = hell ? stoffHell : stoffFest;
	const gruppe = new THREE.Group(), innen = new THREE.Group(); gruppe.add(innen);
	const teile = { rumpf: rumpf.netz(stoff), beinL: beine[0].netz(stoff), beinR: beine[1].netz(stoff), armL: arme[0].netz(stoff), armR: arme[1].netz(stoff) };
	teile.beinL.position.set(-0.13, 0.31, 0); teile.beinR.position.set(0.13, 0.31, 0);
	teile.armL.position.set(-0.36, 0.86, 0); teile.armR.position.set(0.36, 0.86, 0); teile.armL.rotation.z = -0.18; teile.armR.rotation.z = 0.18;
	for (const t of Object.values(teile)) innen.add(t);
	let phase = Math.random() * 6, art = 'lebt';
	const W = {
		gruppe, k: { ...k }, art,
		bewege(dt, tempo) {
			if (art === 'tot') return;
			const stark = Math.min(1, tempo / 3); phase += dt * (art === 'geist' ? 2 : 3 + tempo * 2.4);
			const s = Math.sin(phase) * 0.75 * stark;
			if (art === 'geist') { innen.position.y = 0.22 + Math.sin(phase) * 0.06; teile.armL.rotation.x = teile.armR.rotation.x = -0.4; return; }
			teile.beinL.rotation.x = s; teile.beinR.rotation.x = -s; teile.armL.rotation.x = -s * 0.8; teile.armR.rotation.x = s * 0.8;
			innen.position.y = Math.abs(Math.cos(phase)) * 0.035 * stark; innen.rotation.z = Math.sin(phase) * 0.06 * stark; // Watschelgang
		},
		// 'lebt' = normal · 'geist' = durchscheinend, schwebt ohne Beine · 'tot' = liegt auf dem Rücken (Fund)
		setzeArt(neu) {
			if (neu === art) return; art = W.art = neu;
			const st = neu === 'geist' ? stoffGeist : stoff; for (const t of Object.values(teile)) t.material = st;
			teile.beinL.visible = teile.beinR.visible = neu !== 'geist';
			innen.rotation.set(neu === 'tot' ? -Math.PI / 2 : 0, 0, 0); innen.position.set(0, neu === 'tot' ? 0.27 : 0, neu === 'tot' ? -0.6 : 0);
			if (neu === 'tot') { teile.armL.rotation.set(0, 0, -1.1); teile.armR.rotation.set(0, 0, 1.1); teile.beinL.rotation.x = 0.25; teile.beinR.rotation.x = -0.2; }
			else { teile.armL.rotation.set(0, 0, -0.18); teile.armR.rotation.set(0, 0, 0.18); }
		},
		loesche() { gruppe.removeFromParent(); for (const t of Object.values(teile)) t.geometry.dispose(); },
	};
	return W;
}

// Vorschaubild eines Kostüms (für Garderobe, Treffen, Abstimmung): einmal mit dem Renderer des Spiels gemalt, dann als Bild-Adresse gemerkt.
const bilder = new Map();
let szene = null, kamera = null, ziel = null;
export function kostuemBild(renderer, k, px = 128) {
	const key = k.f + '-' + k.h + '-' + k.z;
	if (bilder.has(key)) return bilder.get(key);
	if (!szene) {
		szene = new THREE.Scene(); kamera = new THREE.PerspectiveCamera(30, 1, 0.1, 20); kamera.layers.enable(EBENE);
		kamera.position.set(0.9, 1.25, 3.3); kamera.lookAt(0, 0.92, 0); ziel = new THREE.WebGLRenderTarget(px, px);
	}
	const w = baueWichtel(k, true); szene.add(w.gruppe);
	const altZiel = renderer.getRenderTarget(), altFarbe = new THREE.Color(), altAlpha = renderer.getClearAlpha(); renderer.getClearColor(altFarbe);
	const roh = new Uint8Array(px * px * 4);
	let url = '';
	try {
		renderer.setRenderTarget(ziel); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(szene, kamera);
		renderer.readRenderTargetPixels(ziel, 0, 0, px, px, roh);
		const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'), bild = x.createImageData(px, px);
		// Zeilen umdrehen (WebGL zählt von unten) und von linear nach sRGB wandeln
		for (let y = 0; y < px; y++) for (let i = 0; i < px * 4; i += 4) {
			const q = (px - 1 - y) * px * 4 + i, z = y * px * 4 + i;
			for (let j = 0; j < 3; j++) bild.data[z + j] = Math.round(255 * Math.pow(roh[q + j] / 255, 1 / 2.2));
			bild.data[z + 3] = roh[q + 3];
		}
		x.putImageData(bild, 0, 0); url = c.toDataURL('image/png');
	} catch (e) { console.warn('Maulwurfsalarm: Vorschaubild', e); }
	renderer.setRenderTarget(altZiel); renderer.setClearColor(altFarbe, altAlpha);
	w.loesche();
	if (url) bilder.set(key, url);
	return url;
}
