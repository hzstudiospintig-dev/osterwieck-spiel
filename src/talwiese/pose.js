// Talwiese: Haltungen der Spielfigur (über figur.gelenke): liegen (Hängematte), rudern, rauchen, zielen, Waffe halten.
// Jedes Bild setzen; die Werte überschreiben, was figur.bewege() gerade gesetzt hat. Die Figur blickt nach +Z, Füße bei y = 0.
import * as THREE from 'three';

const satz = (o, x, y, z) => { o.rotation.x = x; o.rotation.y = y || 0; o.rotation.z = z || 0; };

// Hände ans Lenkrad (01.01.2027, Ich-Ansicht): mx, my, mz = Mitte des Kranzes vom Sitzpunkt (Hüfte) aus in m, r = Halbmesser; der Kranz steht 45° schräg wie bei
// Kart, Golfkart, Buggy und Stapler. lenk = Einschlag (rad), die Fäuste drehen etwas mit.
const hG = [0, 1].map(() => ({ p: new THREE.Vector3(), daumen: new THREE.Vector3(), hinten: new THREE.Vector3() }));
export function lenkrad(f, mx, my, mz, r, lenk = 0) {
	if (!f.greifeRad) return;
	const sk = f.gruppe.scale.x || 1, hoch = 0.84 * f.groesse / 1.8, w = THREE.MathUtils.clamp(lenk, -1, 1), c = Math.cos(w), s = Math.sin(w);
	[1, -1].forEach((q, i) => {
		const z = hG[i], u = q * r * s; // u = Weg entlang der Kranzebene nach oben/vorn
		z.p.set(mx + q * r * c, my + hoch - u * 0.707, mz - u * 0.707).divideScalar(sk); z.daumen.set(q * 0.2 * s, 0.707, 0.707); z.hinten.set(q * 0.15, 0.05, -1);
	});
	f.greifeRad(hG);
}
// Hände an zwei Stangen in der Welt (Riemen): griffe = [{ o: Object3D, x: Griffmitte auf dessen X-Achse }, …]; Reihenfolge egal
const wP = new THREE.Vector3(), wQ = new THREE.Vector3(), wM = new THREE.Matrix4();
export function stangen(f, griffe) {
	if (!f.greifeRad) return;
	f.gruppe.updateWorldMatrix(true, false); wM.copy(f.gruppe.matrixWorld).invert();
	const ziele = [null, null];
	for (const q of griffe) {
		q.o.updateWorldMatrix(true, false); wP.set(q.x, 0, 0).applyMatrix4(q.o.matrixWorld).applyMatrix4(wM); wQ.set(q.x - 0.1, 0, 0).applyMatrix4(q.o.matrixWorld).applyMatrix4(wM);
		const i = wP.x > 0 ? 0 : 1, z = hG[i]; z.p.copy(wP); z.daumen.copy(wQ).sub(wP).normalize(); z.hinten.set(wP.x > 0 ? 0.1 : -0.1, 0.35, -1); ziele[i] = z;
	}
	f.greifeRad(ziele);
}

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
export function rudern(f, phase, kraft, ruder) {
	f.sitzeAuf(1, 1);
	const G = f.gelenke; if (ruder?.length && kraft <= 0.01) { satz(G.ober, 0.05); stangen(f, ruder.map(o => ({ o, x: -0.47 }))); }
	if (!G || kraft <= 0.01) return;
	const zug = Math.sin(phase); // 1 = weit vorn (Ruder vorgebracht), -1 = durchgezogen
	satz(G.ober, 0.15 + 0.35 * zug * kraft);
	for (const a of G.arme) { satz(a.schulter, -1.35 - 0.25 * zug * kraft, 0, a.seite * 0.35); satz(a.ellbogen, -0.15 - 0.9 * (1 - zug) * 0.5 * kraft); }
	if (ruder?.length) stangen(f, ruder.map(o => ({ o, x: -0.47 }))); // Fäuste an den Griffen der Riemen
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

// Joint richtig herum halten (18.12.2026, Wunsch: „in den Hängematten immer falsch herum“): Der Joint (modelle.js baueJoint: Mundstück bei z = 0,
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

// Joint gut sichtbar halten (18.12.2026, Nachbesserung nach Bildprüfung): Die rechte Hand hält den Joint vor der Brust – in der Ego-Sicht im unteren
// Bildrand, von außen auf 3–5 m klar zu sehen –, beim Zug (z 0…1) wandert sie zum Mund. Der Joint liegt zwischen Daumen und Zeige-/Mittelfinger
// und ragt mit gut 10 cm aus der Faust: Mundstück zum Gesicht, Glut schräg nach vorn-links außen. auge = Kamera (Ego in der
// Hängematte: Kopf aufgestützt). Überschreibt die Armhaltung (figur.greife) – nach allen anderen Haltungen aufrufen.
const kQ = new THREE.Quaternion(), kV = new THREE.Vector3(), kR = new THREE.Vector3(), kO = new THREE.Vector3(0, 1, 0), kE = new THREE.Vector3(), kM = new THREE.Vector3(), kT = new THREE.Vector3(), kD = new THREE.Vector3(), kH = new THREE.Vector3();
const wch = t => t * t * (3 - 2 * t);
export function jointHand(g, f, z = 0, auge = null) { // auge: Kamera (Ego-Sicht in der Hängematte), sonst Auge und Blick der Figur
	const gr = f.gruppe; gr.updateWorldMatrix(true, false); gr.getWorldQuaternion(kQ);
	if (auge) auge.getWorldDirection(kV); else kV.set(0, 0, 1).applyQuaternion(kQ); kV.y = 0; // Ego: die Hand folgt dem Blick if (kV.lengthSq() < 1e-4) kV.set(0, 0, 1); kV.normalize(); // Blick (waagerecht)
	kR.copy(kV).cross(kO).normalize();                                                                      // rechts der Figur
	if (auge) kE.copy(auge.position); else { f.augeLokal(kE, 0.04, 0); gr.localToWorld(kE); }
	f.augeLokal(kM, 0.06, 0.08); gr.localToWorld(kM); kM.addScaledVector(kV, 0.03);                          // vor dem Mund
	const u = wch(Math.min(1, Math.max(0, z)));
	// Ruhe: vor der Brust rechts – ohne Kamera im Maß der Figur (gilt auch liegend), mit Kamera (Ego) vor dem Blick, unten rechts im Bild
	if (auge) kT.copy(kE).addScaledVector(kV, 0.4).addScaledVector(kO, -0.23).addScaledVector(kR, 0.12);
	else { f.augeLokal(kT, 0.04, 0); kT.x -= 0.12; kT.y -= 0.17; kT.z += 0.4; gr.localToWorld(kT); }
	kT.lerp(kM, u);
	f.greife([null, gr.worldToLocal(kT.clone())]);
	// Richtung des Joints: in Ruhe schräg nach vorn-links-oben (man sieht ihn der Länge nach), am Mund geradeaus
	const h = rechteHand(f); h.updateWorldMatrix(true, false); h.localToWorld(kH.set(0, -0.3, 0.02));
	f.augeLokal(kM, 0.06, 0.08); gr.localToWorld(kM);                                                         // Mund der Figur
	kT.subVectors(kH, kM).normalize();                                                                         // vom Mund weg (Glut außen)
	kD.copy(kV).multiplyScalar(0.45).addScaledVector(kR, -0.8).addScaledVector(kO, 0.35).normalize().addScaledVector(kT, 0.7).normalize() // quer + vom Mund weg
		.lerp(kT.addScaledVector(kV, 0.3).normalize(), u).normalize();
	kH.addScaledVector(kD, -0.03).addScaledVector(kO, 0.012);                                                  // Griff nahe am Mundstück, Daumenseite
	if (!g.parent) return;
	kQ.setFromUnitVectors(Z, kD); g.parent.updateWorldMatrix(true, false); g.parent.getWorldQuaternion(jE);
	g.position.copy(g.parent.worldToLocal(kH)); g.quaternion.copy(jE.invert().multiply(kQ));
}
