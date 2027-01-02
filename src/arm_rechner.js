// Arm-Rechner (02.01.2027, herausgelöst aus figur.js): legt eine Hand samt Drehung an einen Punkt. Zwei Knochen (Oberarm, Unterarm bis Handgelenk), die Hand
// wird danach passend gedreht. Gebraucht von figur.js (Lenkrad, Riemen, Joint bauen und rauchen) und ego_haende.js (Ich-Ansicht zu Fuß).
import * as THREE from 'three';

export const FAUST = [0.0225, -0.085, 0]; // Griffpunkt der Faust im Handraum der rechten Hand: [zur Handfläche, entlang der Hand (Finger = minus), zum Daumen]
export const RAUCH_GRIFF = [0.016, -0.128, 0.017]; // zwischen Zeige- und Mittelfinger (Fingerhaltung 'rauch')
const vX = new THREE.Vector3(), vY = new THREE.Vector3(), vZ = new THREE.Vector3(), vT = new THREE.Vector3(), vQ = new THREE.Vector3(), vU = new THREE.Vector3(), vV = new THREE.Vector3();
const qHand = new THREE.Quaternion(), qArm = new THREE.Quaternion(), gB = new THREE.Matrix4();

// arm = { seite (1 links, −1 rechts), schulter, ellbogen } · hand = Objekt, das am Handgelenk gedreht wird (oder null)
// P = Ort des Griffpunkts, D = Richtung zum Daumen, H = vom Griff zum Handgelenk, alles im Raum, in dem die Schulter hängt
// griff = Griffpunkt im Handraum · OA, UA = Oberarm, Unterarm bis zum Handgelenk · aussen = wie weit der Ellbogen nach außen geht
export function legeArm(arm, hand, P, D, H, griff = FAUST, OA = 0.29, UA = 0.262, aussen = 0.55) {
	vY.copy(H).normalize(); vZ.copy(D).addScaledVector(vY, -D.dot(vY)).normalize(); vX.crossVectors(vY, vZ);
	qHand.setFromRotationMatrix(gB.makeBasis(vX, vY, vZ));
	// Handgelenk so setzen, dass der Griffpunkt der Hand auf P liegt
	vT.copy(P).addScaledVector(vX, arm.seite * griff[0]).addScaledVector(vY, -griff[1]).addScaledVector(vZ, -griff[2]).sub(arm.schulter.position);
	const d = THREE.MathUtils.clamp(vT.length(), 0.12, OA + UA - 0.003); vT.normalize();
	const cosA = THREE.MathUtils.clamp((OA * OA + d * d - UA * UA) / (2 * OA * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
	vQ.set(arm.seite * aussen, -1, -0.15); vQ.addScaledVector(vT, -vQ.dot(vT)).normalize(); // Ellbogen nach unten außen
	vU.copy(vT).multiplyScalar(cosA).addScaledVector(vQ, sinA);                              // Richtung Oberarm
	vV.copy(vT).multiplyScalar(d).addScaledVector(vU, -OA).normalize();                      // Richtung Unterarm
	const beta = Math.acos(THREE.MathUtils.clamp(vU.dot(vV), -1, 1));
	vZ.copy(vV).addScaledVector(vU, -vU.dot(vV)); if (vZ.lengthSq() < 1e-8) vZ.set(0, 0, 1); vZ.normalize();
	vY.copy(vU).negate(); vX.crossVectors(vY, vZ);
	arm.schulter.quaternion.setFromRotationMatrix(gB.makeBasis(vX, vY, vZ)); arm.ellbogen.rotation.set(-beta, 0, 0);
	qArm.copy(arm.schulter.quaternion).multiply(arm.ellbogen.quaternion).invert();
	if (hand) hand.quaternion.copy(qArm.multiply(qHand));
}
