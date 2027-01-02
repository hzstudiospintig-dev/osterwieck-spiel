// Talwiese: Haltungen der Spielfigur (über figur.gelenke): liegen (Hängematte), rudern, rauchen, zielen, Waffe halten.
// Jedes Bild setzen; die Werte überschreiben, was figur.bewege() gerade gesetzt hat. Die Figur blickt nach +Z, Füße bei y = 0.
import * as THREE from 'three';
import { RAUCH_GRIFF } from '../arm_rechner.js';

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
	const G = f.gelenke; if (!G) return; f.haendeGerade?.();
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

// Becher vor der Brust halten (z 0) bis zum Mund (z 1); aral/ware.js richtet den Becher danach auf.
const kQ = new THREE.Quaternion(), kV = new THREE.Vector3(), kO = new THREE.Vector3(0, 1, 0), kE = new THREE.Vector3(), kM = new THREE.Vector3(), kT = new THREE.Vector3(), kL = new THREE.Vector3(), kQ2 = new THREE.Quaternion();
const wch = t => t * t * (3 - 2 * t), klm = v => Math.min(1, Math.max(0, v));
export function becherHand(g, f, z = 0) {
	const u = wch(klm(z)); f.augeLokal(kT, 0.04, 0); kT.x -= 0.12; kT.y -= 0.17; kT.z += 0.4; f.augeLokal(kM, 0.09, 0.08); kT.lerp(kM, u);
	f.greife([null, kT]);
	const h = rechteHand(f); g.position.set(0, -0.3, 0.02); if (g.parent && g.parent !== h) { h.updateWorldMatrix(true, false); g.position.copy(g.parent.worldToLocal(h.localToWorld(g.position))); }
}

// ---------- Weiche Übergänge zwischen Armhaltungen (02.01.2027, Wunsch: fließende Übergänge) ----------
// vorArme(f) vor dem Setzen einer Haltung, weicheArme(f, art) danach: Wechselt art, gehen beide Arme in `dauer` s von der zuletzt gezeigten Haltung in
// die neue. Mehrmals je Bild erlaubt. Wer aufhört, ruft noch kurz weicheArme(f, 'ruhe') auf seine Grundhaltung (siehe bauset.js).
const AM = new WeakMap(), armTeile = f => f.gelenke.arme.flatMap(a => a.hand ? [a.schulter, a.ellbogen, a.hand] : [a.schulter, a.ellbogen]);
export function vorArme(f) {
	if (!f.gelenke) return; let m = AM.get(f); const jetzt = performance.now(), T = armTeile(f);
	if (!m || m.da.length !== T.length) AM.set(f, m = { art: '', t0: 0, zuletzt: 0, von: T.map(() => new THREE.Quaternion()), da: T.map(() => new THREE.Quaternion()) });
	if (jetzt - m.zuletzt > 600) { m.art = ''; T.forEach((o, i) => m.da[i].copy(o.quaternion)); }
}
export function weicheArme(f, art, dauer = 0.35) { // true = Übergang läuft noch
	const m = f.gelenke && AM.get(f); if (!m) return false; const jetzt = performance.now(), T = armTeile(f); if (m.da.length !== T.length) return false;
	if (m.art !== art) { m.art = art; m.t0 = jetzt; m.da.forEach((q, i) => m.von[i].copy(q)); }
	const k = klm((jetzt - m.t0) / 1000 / dauer), w = wch(k);
	T.forEach((o, i) => { if (k < 1) o.quaternion.slerpQuaternions(m.von[i], o.quaternion.clone(), w); m.da[i].copy(o.quaternion); });
	m.zuletzt = jetzt; return k < 1;
}

// ---------- Joint halten und ziehen (02.01.2027 neu) ----------
// Der Joint steckt zwischen Zeige- und Mittelfinger der rechten Hand (Fingerhaltung 'rauch', figur_leib.js), Mundstück zur Handfläche, Glut nach außen.
// z = 0: vor der Brust, z = 1: am Mund; der Weg dazwischen ist ein flacher Bogen. Im Raum der Figur gerechnet, gilt also auch liegend und im Fahrzeug.
// auge = Kamera (Ich-Ansicht in der Hängematte): Die Hand bleibt vor dem Blick. Nach allen anderen Haltungen aufrufen.
export const JOINT_SKALA = 1.25;
const rE = new THREE.Vector3(), rU = new THREE.Vector3(), rN = new THREE.Vector3(), rZ = { p: new THREE.Vector3(), daumen: new THREE.Vector3(), hinten: new THREE.Vector3(), griff: RAUCH_GRIFF, aussen: 0.42 }, rZiele = [null, rZ], GLUT = new THREE.Vector3(-0.8, -0.6, 0);
const E0 = [0.5, 0.3, 0.81], U0 = [-0.84, 0.36, 0.38], E1 = [0.45, -0.06, 0.89], U1 = [-0.58, 0.76, 0.32]; // Richtung zur Glut und zum Daumen: Ruhe, Mund (+x = links, +z = vorn)
// Zug-Ziel in rZ setzen; X, Y, Z = links, oben, vorn; auge = Augenpunkt, mund = Mund (alles im selben Raum). Auch für die Ich-Arme (ego_haende.js)
export function rauchZiel(out, X, Y, Z3, auge, mund, z, t = performance.now() / 1000, ruhe = [-0.13, -0.235, 0.33]) {
	const u = wch(klm(z)), b = Math.sin(Math.PI * u), misch = (o, a, c) => o.set(0, 0, 0).addScaledVector(X, a[0] + (c[0] - a[0]) * u).addScaledVector(Y, a[1] + (c[1] - a[1]) * u).addScaledVector(Z3, a[2] + (c[2] - a[2]) * u).normalize();
	misch(rE, ruhe.E || E0, E1); misch(rU, ruhe.U || U0, U1); rU.addScaledVector(rE, -rU.dot(rE)).normalize();
	const st = 1 - u; out.p.copy(auge).addScaledVector(X, ruhe[0] + Math.sin(t * 1.1) * 0.004 * st).addScaledVector(Y, ruhe[1] + Math.sin(t * 1.7) * 0.004 * st).addScaledVector(Z3, ruhe[2]);
	rN.copy(mund).addScaledVector(rE, 0.024); out.p.lerp(rN, u).addScaledVector(Z3, 0.045 * b).addScaledVector(X, -0.02 * b);
	out.daumen.copy(rU); out.hinten.crossVectors(rE, rU).multiplyScalar(0.8).addScaledVector(rE, -0.6).normalize();
	return out;
}
// Joint g an die Hand legen (hand = Handnetz, skala = Größe des Joints in Welt, sk = Maß des Handraums)
const hP = new THREE.Vector3(), hD = new THREE.Vector3(), hM = new THREE.Matrix4(), hQ = new THREE.Quaternion(), ZA = new THREE.Vector3(0, 0, 1);
export function legeInFinger(g, hand) {
	if (!g.parent) return; const s = g.scale.x;
	hand.updateWorldMatrix(true, false); g.parent.updateWorldMatrix(true, false); hM.copy(g.parent.matrixWorld).invert().multiply(hand.matrixWorld);
	hP.set(...RAUCH_GRIFF).applyMatrix4(hM); hD.copy(GLUT).transformDirection(hM); hQ.setFromUnitVectors(ZA, hD); hP.addScaledVector(hD, -0.022 * s);
	const v = g.userData.von; // gerade fertig gebaut: aus dem Spitzgriff zwischen die Finger rutschen (bauset.js)
	if (v) { const k = klm((performance.now() - v.t0) / 380); if (k >= 1) g.userData.von = null; else { kT.copy(v.p).applyMatrix4(hM); hM.decompose(kE, kQ, kL); kQ.multiply(v.q); hP.lerp(kT, 1 - wch(k)); hQ.slerp(kQ, 1 - wch(k)); } }
	g.position.copy(hP); g.quaternion.copy(hQ);
}
const ACHSE = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], aL = new THREE.Vector3(), aO = new THREE.Vector3(), aV = new THREE.Vector3();
// folgt = die Hand folgt dem Blick der Kamera (Hängematte), sonst nur ihrem Ort (Auto, Bank)
// art: 'steh' = Hand locker vor dem Bauch, 'sitz' = etwas höher (sonst verdecken Lenkrad und Tisch sie), null = vor der Brust (liegend)
const tief = (p, E, U) => Object.assign(p, { E, U }); // eigene Handdrehung: Finger in Verlängerung des Unterarms statt hochgeklappt
export const RUHE = { steh: tief([-0.17, -0.47, 0.33], [-0.52, 0.55, 0.65], [0.37, 0.83, -0.41]), sitz: tief([-0.17, -0.36, 0.36], [-0.42, 0.52, 0.74], [0.3, 0.85, -0.43]), auge: [-0.13, -0.2, 0.34] }; // auge: Ich-Ansicht auf der Bank
export function jointHand(g, f, z = 0, auge = null, folgt = true, art = null) {
	const gr = f.gruppe, arm = f.gelenke?.arme.find(a => a.seite < 0); if (!arm?.hand) return;
	f.augeLokal(kM, 0.012, 0.088); // Lippen
	if (auge && !folgt) { gr.updateWorldMatrix(true, false); gr.worldToLocal(kE.copy(auge.position)); kM.copy(kE); kM.y -= 0.1; kM.z += 0.075; rauchZiel(rZ, ...ACHSE, kE, kM, z, undefined, gr.userData.platz ? undefined : RUHE.auge); }
	else if (auge) { // Achsen des Blicks (waagerecht) in den Raum der Figur
		gr.updateWorldMatrix(true, false); gr.getWorldQuaternion(kQ2).invert(); auge.getWorldDirection(aV); aV.y = 0; if (aV.lengthSq() < 1e-4) aV.set(0, 0, 1); aV.normalize(); aL.crossVectors(kO, aV); aO.copy(kO);
		kE.copy(auge.position); kM.copy(kE).addScaledVector(aV, 0.06).addScaledVector(aO, -0.1); gr.worldToLocal(kE); gr.worldToLocal(kM); aV.applyQuaternion(kQ2); aL.applyQuaternion(kQ2); aO.applyQuaternion(kQ2);
		rauchZiel(rZ, aL, aO, aV, kE, kM, z);
	} else { f.augeLokal(kE, 0.04, 0); rauchZiel(rZ, ...ACHSE, kE, kM, z, undefined, RUHE[art]); }
	vorArme(f); f.greifeRad(rZiele); f.handPose(-1, 'rauch', 300); weicheArme(f, 'joint'); legeInFinger(g, arm.hand);
}
