// Cockpit des Hubschraubers (01.01.2027, Wunsch: Ego-Ansicht soll überall stimmen): Scheibenrahmen, Blendschutz, Instrumentenbrett mit lebenden Bildschirmen,
// Mittelkonsole, Deckenkonsole, verkleideter Fußraum. Flugrichtung ist +Z, Pilot bei x = +0,4 (für ihn links).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), EINS = new THREE.Vector3(1, 1, 1), HOCH = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2, B = 1024, H = 216;

function kiste(liste, w, h, d, x, y, z, rx = 0) { const g = new THREE.BoxGeometry(w, h, d); _m.compose(_a.set(x, y, z), _q.setFromEuler(_e.set(rx, 0, 0)), EINS); liste.push(g.applyMatrix4(_m)); }
function strebe(liste, p, q, breit, dick) { // Leiste von p nach q
	_a.fromArray(p); _b.fromArray(q); const l = _a.distanceTo(_b), g = new THREE.BoxGeometry(breit, l, dick), r = _b.clone().sub(_a).normalize();
	_m.compose(_a.clone().add(_b).multiplyScalar(0.5), _q.setFromUnitVectors(HOCH, r), EINS); liste.push(g.applyMatrix4(_m));
}

export function baueCockpit(gruppe) {
	const dunkel = new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.9 }), grau = new THREE.MeshStandardMaterial({ color: 0x34373d, roughness: 0.75 }), knopf = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.5 });
	const D = [], G = [], K = [];
	// Scheibenrahmen: Mittelpfosten und zwei vordere Holme folgen dem Knick der Frontscheibe bis ans Dach
	for (const [x0, x1, x2, b] of [[0, 0, 0, 0.024], [0.795, 0.715, 0.66, 0.034], [-0.795, -0.715, -0.66, 0.034]]) { strebe(D, [x0, 1.12, 1.835], [x1, 1.705, 1.435], b, 0.028); strebe(D, [x1, 1.69, 1.445], [x2, 2.085, 0.74], b, 0.028); }
	kiste(D, 1.34, 0.05, 0.06, 0, 2.07, 0.76);                       // Querholm am Dach
	kiste(D, 1.32, 0.015, 1.5, 0, 2.078, 0);                         // Dachhimmel
	kiste(D, 1.56, 0.5, 0.03, 0, 0.92, 1.35);                       // Fußraum: Stirnwand
	kiste(D, 1.52, 0.02, 0.37, 0, 1.152, 1.625);                     // Abdeckung unter der Frontscheibe
	kiste(D, 1.38, 0.035, 0.27, 0, 1.478, 1.43, 0.05);               // Blendschutz
	kiste(G, 1.32, 0.29, 0.12, 0, 1.318, 1.395, 0.2);               // Instrumentenbrett
	kiste(G, 0.27, 0.42, 0.2, 0, 1.0, 1.33);                         // Konsole unter dem Brett
	kiste(G, 0.22, 0.24, 0.72, 0, 0.9, 0.9);                         // Mittelkonsole zwischen den Sitzen
	kiste(G, 0.3, 0.05, 0.46, 0, 2.052, 0.44);                       // Deckenkonsole
	for (const sd of [-1, 1]) for (const p of [-0.1, 0.1]) kiste(G, 0.1, 0.15, 0.03, sd * 0.4 + p, 0.9, 1.29, -0.5); // Pedale
	for (let i = 0; i < 5; i++) for (const x of [-0.06, 0, 0.06]) { kiste(K, 0.022, 0.014, 0.022, x, 1.026, 0.62 + i * 0.075); kiste(K, 0.014, 0.022, 0.012, x * 1.6, 2.02, 0.28 + i * 0.075); } // Knöpfe und Schalter
	for (let i = 0; i < 9; i++) kiste(K, 0.018, 0.012, 0.012, -0.56 + i * 0.14, 1.186, 1.302); // Tastenreihe unter den Bildschirmen
	for (const [l, m] of [[D, dunkel], [G, grau], [K, knopf]]) { const o = new THREE.Mesh(mergeGeometries(l, false), m); l.forEach(g => g.dispose()); gruppe.add(o); }
	// Kompass am Mittelpfosten
	const kp = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 8), dunkel); kp.position.set(0, 1.72, 1.37); gruppe.add(kp);

	// Bildschirme: eine gemalte Fläche über die ganze Breite (je Platz Fluglage und Kurs, in der Mitte Triebwerke)
	const c = document.createElement('canvas'); c.width = B; c.height = H; const x = c.getContext('2d');
	const bild = new THREE.CanvasTexture(c); bild.colorSpace = THREE.SRGBColorSpace; bild.anisotropy = 4;
	const g = new THREE.PlaneGeometry(1.28, 0.27); g.rotateY(Math.PI); g.rotateX(0.2); g.translate(0, 1.331, 1.331);
	const flaeche = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: bild })); flaeche.userData.keinSchatten = true; gruppe.add(flaeche);

	const rahmen = (px, b) => { x.fillStyle = '#06070a'; x.fillRect(px - 6, 8, b + 12, 200); x.save(); x.beginPath(); x.rect(px, 14, b, 188); x.clip(); };
	const band = (px, b, wert, schritt, pro, rechts) => { // laufendes Zahlenband (Tempo, Höhe)
		x.fillStyle = 'rgba(12,14,20,.72)'; x.fillRect(px, 14, b, 188); x.fillStyle = '#e9edf2'; x.font = '15px Arial'; x.textAlign = rechts ? 'left' : 'right'; x.textBaseline = 'middle';
		for (let v = Math.floor(wert / schritt - 5) * schritt; v <= wert + 6 * schritt; v += schritt) { if (v < 0) continue; const y = 108 + (wert - v) / schritt * pro; x.fillRect(rechts ? px : px + b - 6, y - 1, 6, 2); x.fillText(v, rechts ? px + 10 : px + b - 10, y); }
		x.fillStyle = '#000'; x.fillRect(px, 95, b, 26); x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.strokeRect(px + 1, 95, b - 2, 26); x.fillStyle = '#7dff8a'; x.font = 'bold 18px Arial'; x.textAlign = 'center'; x.fillText(Math.round(wert), px + b / 2, 109);
	};
	const lage = (px, h, hoehe) => { // Fluglage
		const b = 212, mx = px + b / 2; rahmen(px, b); x.save(); x.translate(mx, 108); x.rotate(-h.wank); x.translate(0, h.neig * -190);
		x.fillStyle = '#2f78c8'; x.fillRect(-260, -400, 520, 400); x.fillStyle = '#7a4f2a'; x.fillRect(-260, 0, 520, 400); x.fillStyle = '#fff'; x.fillRect(-260, -1, 520, 2);
		for (let k = -3; k <= 3; k++) if (k) x.fillRect(k % 2 ? -14 : -26, k * 33 - 1, k % 2 ? 28 : 52, 2);
		x.restore(); x.strokeStyle = '#ffd22e'; x.lineWidth = 4; x.beginPath(); x.moveTo(mx - 46, 108); x.lineTo(mx - 16, 108); x.lineTo(mx - 8, 116); x.moveTo(mx + 46, 108); x.lineTo(mx + 16, 108); x.lineTo(mx + 8, 116); x.stroke();
		x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(mx, 108, 78, -2.35, -0.79); x.stroke();
		band(px, 46, h.tempo * 3.6, 20, 26, false); band(px + b - 50, 50, hoehe, 20, 26, true); x.restore();
	};
	const kurs = (px, h) => { // Kompassrose, oben = Flugrichtung
		const b = 196, mx = px + b / 2, grad = (((180 - h.richtung * 180 / Math.PI) % 360) + 360) % 360; rahmen(px, b); x.fillStyle = '#080c12'; x.fillRect(px, 14, b, 188);
		x.save(); x.translate(mx, 122); x.strokeStyle = '#48525e'; x.lineWidth = 1; for (const r of [26, 52]) { x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); }
		x.rotate(-grad * Math.PI / 180); x.strokeStyle = '#dfe5ec'; x.fillStyle = '#dfe5ec'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 2;
		for (let k = 0; k < 36; k++) { x.save(); x.rotate(k / 36 * TAU); x.beginPath(); x.moveTo(0, -78); x.lineTo(0, k % 3 ? -73 : -68); x.stroke(); if (k % 9 === 0) { x.font = 'bold 17px Arial'; x.fillStyle = k ? '#dfe5ec' : '#ff8a5c'; x.fillText('NOSW'[k / 9], 0, -57); } x.restore(); }
		x.restore(); x.strokeStyle = '#e65cff'; x.lineWidth = 2; x.beginPath(); x.moveTo(mx, 114); x.lineTo(mx, 46); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(mx, 110); x.lineTo(mx + 7, 130); x.lineTo(mx - 7, 130); x.fill();
		x.fillStyle = '#000'; x.fillRect(mx - 24, 16, 48, 22); x.strokeStyle = '#fff'; x.strokeRect(mx - 24, 16, 48, 22); x.fillStyle = '#7dff8a'; x.font = 'bold 17px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(Math.round(grad) % 360).padStart(3, '0'), mx, 28); x.restore();
	};
	const werk = (px, h) => { // Triebwerke und Rotor
		const b = 132; rahmen(px, b); x.fillStyle = '#080c12'; x.fillRect(px, 14, b, 188); const last = h.rotor * (0.42 + 0.35 * Math.min(1, h.tempo / 72) + 0.16 * Math.max(0, h.hochTon || 0));
		x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '13px Arial';
		[['TRQ', last], ['N1', h.rotor * 0.9 + last * 0.08], ['NR', h.rotor]].forEach(([n, v], i) => { const qx = px + 14 + i * 40; x.fillStyle = '#1d242d'; x.fillRect(qx, 36, 24, 120); x.fillStyle = v > 0.97 && i < 2 ? '#ffb02e' : '#4be06a'; const l = Math.min(1, v) * 116; x.fillRect(qx + 2, 154 - l, 20, l); x.fillStyle = '#dfe5ec'; x.fillText(n, qx + 12, 25); x.fillText(Math.round(v * 100), qx + 12, 168); });
		x.fillStyle = h.rotor > 0.95 ? '#4be06a' : '#ffb02e'; x.fillText(h.rotor > 0.95 ? 'BEREIT' : h.rotor > 0.02 ? 'ANLAUF' : 'AUS', px + b / 2, 189); x.restore();
	};
	const male = (h, hoehe) => { x.fillStyle = '#1c1e23'; x.fillRect(0, 0, B, H); lage(12, h, hoehe); kurs(238, h); werk(446, h); kurs(590, h); lage(800, h, hoehe); bild.needsUpdate = true; };
	male({ wank: 0, neig: 0, tempo: 0, richtung: 0, rotor: 0 }, 0);
	let zuletzt = 0;
	return {
		// höchstens 8-mal je Sekunde neu malen, nur wenn der eigene Spieler hineinschaut
		zeige(h, hoehe) { const t = performance.now(); if (t - zuletzt < 125) return; zuletzt = t; male(h, hoehe); },
		entferne() { bild.dispose(); },
	};
}
