// Fallstein: die Dreieckshütte am Kleinen Fallstein nach Oles Fotos – A-Rahmen aus dunkelbraunem Holz, Dach aus waagerechten,
// überlappenden Brettern (Stülpschalung) fast bis zum Boden, vorn offenes Dreieck mit Ständern und Riegel, oberer Giebel und Rückwand
// verbrettert, innen an beiden Längsseiten Bänke, Pflasterboden, hinten der rote Mülleimer, davor Rasengittersteine.
// Eigenes Maß: +z = offene Seite (Richtung Rimbeck), y = 0 = Oberkante Pflaster. Hinten an der Rückwand lehnt eine Leiter – der Weg nach oben.
import * as THREE from 'three';
import { bild, bretterBild, stoff, kiste, walze, zufall } from './werkzeug.js';

export const HUETTE = { breit: 5.0, tief: 5.2, first: 5.3, traufe: 0.22, vorplatz: 3.8 };
// lichte Höhe unter dem Dach an der Stelle x (quer zur Hütte)
export const dachHoehe = x => HUETTE.traufe + (HUETTE.first - HUETTE.traufe) * Math.max(0, 1 - Math.abs(x) / (HUETTE.breit / 2));

export function baueHuette() {
	const g = new THREE.Group(); g.name = 'dreieckshuette';
	const { breit: B, tief: T, first: F, traufe: TR, vorplatz: VP } = HUETTE, hb = B / 2, ht = T / 2, r = zufall(77);
	const holz = stoff(0x5b4030, 0.92), holzHell = stoff(0x8a7458, 0.95), balken = stoff(0x4a3324, 0.9);
	// Dach: je Seite 15 Bretter, jedes etwas steiler gestellt als die Dachfläche, damit sie sich überlappen
	const lang = Math.hypot(hb, F - TR), N = 15, steil = Math.atan2(F - TR, hb);
	const brett = new THREE.BoxGeometry(lang / N * 1.32, 0.035, T + 0.5);
	const dach = new THREE.InstancedMesh(brett, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), N * 2);
	const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(); let n = 0;
	for (const s of [-1, 1]) for (let k = 0; k < N; k++) {
		const t = (k + 0.5) / N, x = s * hb * (1 - t), y = TR + (F - TR) * t + 0.05;
		e.set(0, 0, s > 0 ? Math.PI - steil - 0.07 : steil + 0.07); q.setFromEuler(e);
		m.compose(new THREE.Vector3(x, y, 0), q, new THREE.Vector3(1, 1, 1)); dach.setMatrixAt(n, m);
		dach.setColorAt(n++, c.setHex(0x5a3d2a).lerp(new THREE.Color(k % 4 === 1 ? 0x7a4a30 : 0x3f2c20), r() * 0.7));
	}
	dach.castShadow = dach.receiveShadow = true; g.add(dach);
	g.add(kiste(0.16, 0.12, T + 0.56, balken, 0, F + 0.06, 0)); // Firstbrett
	// Sparren innen (drei Gespärre) und Ständer mit Riegel an der offenen Seite
	const sparren = new THREE.BoxGeometry(lang, 0.13, 0.11);
	for (const z of [-ht + 0.12, 0, ht - 0.12]) for (const s of [-1, 1]) {
		const b = new THREE.Mesh(sparren, balken); b.position.set(s * hb / 2 * 0.94, (TR + F) / 2 - 0.1, z); b.rotation.z = s > 0 ? -steil : steil; b.castShadow = true; g.add(b);
	}
	const riegelY = 2.25, sx = hb * (1 - (riegelY - TR) / (F - TR)) - 0.1; // Riegel dort, wo das Dach 2,25 m hoch ist
	for (const z of [ht - 0.12, 0]) {
		g.add(kiste(sx * 2 + 0.3, 0.14, 0.12, balken, 0, riegelY, z));
		for (const s of [-1, 1]) g.add(kiste(0.13, riegelY, 0.13, holzHell, s * (sx - 0.05), riegelY / 2, z));
	}
	// oberer Giebel vorn und ganze Rückwand: waagerechte Bretter
	const wand = new THREE.MeshStandardMaterial({ map: bretterBild('#4d3626', 4, [1, 1.1]), roughness: 0.92, side: THREE.DoubleSide });
	const dreieck = (yUnten, z) => {
		const w = hb * (1 - (yUnten - TR) / (F - TR)), f = new THREE.Shape([new THREE.Vector2(-w, yUnten), new THREE.Vector2(w, yUnten), new THREE.Vector2(0, F)]);
		const me = new THREE.Mesh(new THREE.ShapeGeometry(f), wand); me.position.z = z; me.castShadow = me.receiveShadow = true; return me;
	};
	g.add(dreieck(riegelY + 0.35, ht - 0.05), dreieck(0, -ht + 0.02));
	// Boden: Pflaster innen, Rasengittersteine davor, darunter ein Erdsockel (gleicht leichtes Gefälle aus)
	const pflaster = new THREE.MeshStandardMaterial({ roughness: 0.95, map: bild(256, 256, (x, b, h) => {
		x.fillStyle = '#8f8a82'; x.fillRect(0, 0, b, h);
		for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { x.fillStyle = `rgb(${130 + r() * 30 | 0},${124 + r() * 28 | 0},${116 + r() * 26 | 0})`; x.fillRect(i * 64 + (j % 2) * 32 + 2 - 64, j * 32 + 2, 60, 28); x.fillRect(i * 64 + (j % 2) * 32 + 2 + 192, j * 32 + 2, 60, 28); }
	}, [3, 3]) });
	const boden = new THREE.Mesh(new THREE.BoxGeometry(B - 0.3, 1.6, T), [stoff(0x5d5348, 1), stoff(0x5d5348, 1), pflaster, stoff(0x5d5348, 1), stoff(0x5d5348, 1), stoff(0x5d5348, 1)]);
	boden.position.set(0, -0.8, 0); boden.receiveShadow = true; g.add(boden);
	const gitter = new THREE.MeshStandardMaterial({ roughness: 1, map: bild(256, 256, (x, b, h) => {
		x.fillStyle = '#a39d92'; x.fillRect(0, 0, b, h);
		for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = r() < 0.75 ? `rgb(${96 + r() * 40 | 0},${112 + r() * 36 | 0},${58 + r() * 20 | 0})` : '#8d7f62'; x.fillRect(i * 64 + 12, j * 64 + 12, 40, 40); }
		x.strokeStyle = 'rgba(60,56,50,.6)'; x.lineWidth = 2; for (let i = 0; i <= 4; i += 2) { x.strokeRect(i * 64, 0, 128, 128); x.strokeRect(i * 64 - 64, 128, 128, 128); }
	}, [4.5, 3.2]) });
	const vor = new THREE.Mesh(new THREE.BoxGeometry(B + 0.6, 0.5, VP), [stoff(0x6b5d4a, 1), stoff(0x6b5d4a, 1), gitter, stoff(0x6b5d4a, 1), stoff(0x6b5d4a, 1), stoff(0x6b5d4a, 1)]);
	// der Vorplatz hängt an seiner hinteren Kante und wird beim Aufstellen zum Gelände hin geneigt (fallstein.js)
	const vorplatz = new THREE.Group(); vorplatz.position.set(0, -0.03, ht); vor.position.set(0, -0.25, VP / 2); vor.receiveShadow = true; vorplatz.add(vor); g.add(vorplatz);
	// Bänke an beiden Längsseiten: zwei Bohlen auf Böcken
	const sitze = [];
	for (const s of [-1, 1]) {
		for (const dx of [-0.13, 0.13]) { const b = kiste(0.23, 0.05, T - 1.0, holzHell, s * 1.5 + dx, 0.44, 0.1); b.castShadow = b.receiveShadow = true; g.add(b); }
		for (const z of [-1.9, 0.1, 2.1]) g.add(kiste(0.5, 0.42, 0.09, balken, s * 1.5, 0.21, z));
		for (const z of [-0.2, 0.8, 1.8]) sitze.push({ x: s * 1.5, z, quer: -s }); // Blick zur Mitte
	}
	// der rote Mülleimer hinten und die Leiter an der Rückwand
	const rot = stoff(0xb3221c, 0.5);
	g.add(walze(0.035, 0.035, 0.9, stoff(0x55585c, 0.6), 0.75, 0.45, -ht + 0.35), walze(0.19, 0.16, 0.5, rot, 0.75, 0.95, -ht + 0.35, 14), walze(0.2, 0.2, 0.04, stoff(0x2a2c2e, 0.6), 0.75, 1.22, -ht + 0.35, 14));
	const leiter = new THREE.Group(), holm = stoff(0x9a8362, 0.9);
	for (const s of [-1, 1]) leiter.add(kiste(0.06, 4.6, 0.05, holm, s * 0.24, 2.3, 0));
	for (let y = 0.3; y < 4.5; y += 0.3) leiter.add(kiste(0.5, 0.035, 0.035, holm, 0, y, 0.01));
	leiter.position.set(-0.35, 0, -ht + 0.42); leiter.rotation.x = -0.075; g.add(leiter);
	// kleines Brett an der Leiter
	const schild = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.2), new THREE.MeshStandardMaterial({ roughness: 0.9, map: bild(256, 84, (x, b, h) => {
		x.fillStyle = '#b89a6c'; x.fillRect(0, 0, b, h); x.fillStyle = '#3a2a1c'; x.font = 'bold 34px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('nur für Freunde', b / 2, h / 2 + 2);
	}) }));
	schild.position.set(0.55, 1.75, -ht + 0.06); g.add(schild);
	// Sperren im eigenen Maß: [x, z, halbe Breite, halbe Tiefe] – Dachflächen bis zu den Bänken, Rückwand
	const sperren = [[-(hb + 1.2) / 2, 0, (hb - 1.2) / 2, ht + 0.25], [(hb + 1.2) / 2, 0, (hb - 1.2) / 2, ht + 0.25], [0, -ht + 0.1, hb, 0.14], [0.75, -ht + 0.35, 0.24, 0.24]];
	return { gruppe: g, sperren, sitze, sitzHoehe: 0.465, vorplatz };
}
