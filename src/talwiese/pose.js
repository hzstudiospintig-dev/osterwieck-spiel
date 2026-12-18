// Talwiese: Haltungen der Spielfigur (über figur.gelenke): liegen (Hängematte), rudern, rauchen, zielen, Waffe halten.
// Jedes Bild setzen; die Werte überschreiben, was figur.bewege() gerade gesetzt hat. Die Figur blickt nach +Z, Füße bei y = 0.
import * as THREE from 'three';

const satz = (o, x, y, z) => { o.rotation.x = x; o.rotation.y = y || 0; o.rotation.z = z || 0; };

// Sitzen (Beine 90°, Hände auf den Oberschenkeln)
export function sitzen(f) { f.sitzeAuf(1, 1); }

// Liegen in der Hängematte: Beine fast gestreckt, Knie leicht gebeugt. rauch = rechte Hand zum Mund (0..1),
// wurf = rechter Arm holt aus (0..1, 1 = Arm hinten oben). Die Neigung des ganzen Körpers setzt der Aufrufer (gruppe.rotation.x).
export function liegen(f, rauch = 0, wurf = 0, halten = 0) {
	const G = f.gelenke; if (!G) return;
	for (const b of G.beine) { satz(b.huefte, -0.52 + b.seite * 0.04, 0, b.seite * 0.06); satz(b.knie, 0.32); satz(b.fuss, -0.25); b.huefte.visible = true; }
	satz(G.ober, 0); G.innen.position.y = 0; G.innen.rotation.x = 0;
	for (const a of G.arme) {
		if (a.seite > 0) { satz(a.schulter, 0.05, 0, 0.22); satz(a.ellbogen, -0.35); continue; } // linker Arm locker an der Seite
		// rechte Hand: Ruhe (seitlich, hält den Joint locker) → zum Mund → Wurf
		const ruhe = [-0.05 - 0.3 * halten, 0, -0.25], mund = [-0.7, 0, 0.55], hol = [-2.6, 0, -0.35];
		const sx = THREE.MathUtils.lerp(THREE.MathUtils.lerp(ruhe[0], mund[0], rauch), hol[0], wurf);
		const sz = THREE.MathUtils.lerp(THREE.MathUtils.lerp(ruhe[2], mund[2], rauch), hol[2], wurf);
		satz(a.schulter, sx, 0, sz);
		satz(a.ellbogen, THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.3 - 0.5 * halten, -2.25, rauch), -0.4, wurf));
	}
}
// Rudern: Rücken zum Bug, Hände an den Griffen. phase = Ruderschlag (rad), kraft 0..1
export function rudern(f, phase, kraft) {
	f.sitzeAuf(1, 1);
	const G = f.gelenke; if (!G || kraft <= 0.01) return;
	const zug = Math.sin(phase); // 1 = weit vorn (Ruder vorgebracht), -1 = durchgezogen
	satz(G.ober, 0.15 + 0.35 * zug * kraft);
	for (const a of G.arme) { satz(a.schulter, -1.35 - 0.25 * zug * kraft, 0, a.seite * 0.35); satz(a.ellbogen, -0.15 - 0.9 * (1 - zug) * 0.5 * kraft); }
}
// Waffe halten, an = 0..1 angelegt. stil: 'zwei' = beide Hände (Markierer, Schrotflinte), 'ein' = nur die rechte Hand (Pistole, Taschenlampe, Farbbeutel;
// der linke Arm schwingt weiter wie beim Gehen, siehe figur.bewege)
export function waffe(f, an = 1, stil = 'zwei') {
	const G = f.gelenke; if (!G) return;
	const l = (a, b) => a + (b - a) * an;
	for (const a of G.arme) {
		if (a.seite < 0) {
			if (stil === 'ein') { satz(a.schulter, -1.35 * an, 0, 0.08 * an - 0.07); satz(a.ellbogen, -0.2 * an - 0.12); }
			// zwei Hände (Nachbesserung 15.12.2026): rechte Hand am Pistolengriff nah am Körper, Ellbogen gebeugt – so reicht die linke Hand bis zum Vorderschaft
			else { satz(a.schulter, l(0, -0.469), 0, l(-0.07, 0.437)); satz(a.ellbogen, l(-0.12, -1.788)); }
		} else if (stil !== 'ein') { satz(a.schulter, l(0, -1.326), 0, l(0.07, -0.419)); satz(a.ellbogen, l(-0.12, -0.38)); } // linke Hand greift den Vorderschaft
	}
}
// Drehung der Waffe in der rechten Hand (Ellbogen-Raum): bei zwei Händen ist der Unterarm nach oben gebeugt, die Waffe wird in der Faust nach vorn gekippt
// und zur linken Hand hin gedreht, damit der Lauf auf Vorderschaft und Ziel zeigt.
export const waffeDrehung = stil => stil === 'zwei' ? [Math.PI / 2 + 0.69, 0.47, 0] : [Math.PI / 2, 0, 0];
// rechte Hand der Figur (Punkt in der Hand), für Joint, Waffe: Gruppe, an die man etwas hängt
export function rechteHand(f) { const a = f.gelenke?.arme.find(x => x.seite < 0); return a ? a.ellbogen : f.gruppe; }

// Liegende Figur in einer Hängematte ausrichten: liege = { x, y, z, richtung, neigung } (Mitte der Liegefläche, Blick/Kopf-Richtung),
// k = Körpergröße / 1,8. Rückgabe: Position der Gruppe (Füße) in out.
const RUECK = -1.2; // Neigung des Körpers (rad): Oberkörper weit zurück
export function legeIn(f, liege, out) {
	const k = f.groesse / 1.8, g = f.gruppe;
	g.rotation.order = 'YXZ'; g.rotation.y = liege.richtung + Math.PI; g.rotation.x = RUECK; g.rotation.z = 0;
	// Hüfte (lokal 0, 0.93k, 0) soll knapp über der Liegemitte liegen, leicht zum Fußende versetzt
	const h = new THREE.Vector3(0, 0.93 * k, 0).applyEuler(g.rotation);
	const vor = new THREE.Vector3(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y));
	out.set(liege.x - h.x + vor.x * 0.15, liege.y + 0.12 - h.y, liege.z - h.z + vor.z * 0.15);
	g.position.copy(out);
	return out;
}
export function aufrichten(f) { const g = f.gruppe; g.rotation.x = 0; g.rotation.z = 0; }

// Joint richtig herum halten (18.12.2026, Ole: „in den Hängematten immer falsch herum“): Der Joint (modelle.js baueJoint: Mundstück bei z = 0,
// Glut am +z-Ende) liegt zwischen den Fingern, das Mundstück zeigt zum Mund, die Glut vom Gesicht weg nach vorn/außen. Jedes Bild nach der
// Haltung aufrufen; g darf an der Hand oder an einer beliebigen Gruppe hängen (Lage wird in Welt gerechnet und in g.parent umgerechnet).
// mund, hand: Punkte in Welt; vor: Blickrichtung in Welt (Länge egal). Ist die Hand am Mund, zeigt die Glut entlang „vor“.
const jW = new THREE.Vector3(), jV = new THREE.Vector3(), jP = new THREE.Vector3(), jQ = new THREE.Quaternion(), jE = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
export function richteJoint(g, mund, hand, vor) {
	if (!g.parent) return;
	jV.subVectors(hand, mund); const d = jV.length(); jV.normalize().multiplyScalar(Math.min(1, d / 0.25)).addScaledVector(jW.copy(vor).normalize(), 0.55).normalize();
	jQ.setFromUnitVectors(Z, jV);
	jP.copy(hand).addScaledVector(jV, -0.02);                 // zwischen Zeige- und Mittelfinger, Mundstück knapp vor der Hand
	g.parent.updateWorldMatrix(true, false); g.parent.getWorldQuaternion(jE);
	g.position.copy(g.parent.worldToLocal(jP)); g.quaternion.copy(jE.invert().multiply(jQ));
}
// dasselbe für eine Spielfigur (Hand = rechte Hand, Mund = vor dem Gesicht, vor = Blickrichtung der Figur)
const fH = new THREE.Vector3(), fM = new THREE.Vector3(), fV = new THREE.Vector3();
export function jointInHand(g, f) {
	const h = rechteHand(f); h.updateWorldMatrix(true, false); h.localToWorld(fH.set(0, -0.3, 0.02));
	f.gruppe.updateWorldMatrix(true, false); f.augeLokal(fM, 0.06, 0.08); f.gruppe.localToWorld(fM);
	f.gruppe.getWorldDirection(fV);
	richteJoint(g, fM, fH, fV);
}
