// Fremd geflogene Hubschrauber und Flugzeuge flüssig zeigen (18.12.2026, Wunsch: „Als Copilot hakt die Bildrate stark“).
// Ursache war nicht die Bildrate, sondern die Bewegung: Die Lage kommt nur alle 80 ms übers Netz, der Heli glitt jedes Mal per lerp
// auf den neuen Punkt zu und blieb dazwischen fast stehen (Treppe, 12,5 Sprünge je Sekunde). Wer drin sitzt (Copilot, Ego-Sicht),
// sieht die ganze Welt im Takt ruckeln; dazu sprang die Blickrichtung (richtung kam nur mit jeder Meldung).
// Jetzt wie bei den Autos (autos.js rechneZiel): letzte Meldung + Geschwindigkeit × vergangene Zeit (höchstens 0,3 s), das Modell fährt
// jedes Bild mit dieser Geschwindigkeit weiter und wird nur sanft auf die Vorausrechnung gezogen; Lagewinkel kommen aus dem Modell.
// Fehlt die Geschwindigkeit in der Meldung (alter Stand beim Mitspieler), wird sie aus zwei Meldungen geschätzt.
import * as THREE from 'three';

const HOCH = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const ALTER_MAX = 0.3;   // s: so weit wird höchstens vorausgerechnet (bleiben Meldungen aus, bleibt das Fahrzeug stehen statt wegzufliegen)
const ZIEHEN = 5;        // 1/s: so schnell wird die Abweichung zur Vorausrechnung abgebaut
const DREHEN = 12;       // 1/s: Lage (Quaternion) zur Vorausrechnung
const SPRUNG = 30;       // m: weiter weg → sofort hinsetzen (Neustart, Rücksetzen)

// Zusatzfelder für die eigene Meldung: v = Geschwindigkeit [x, y, z] in m/s, g = Drehrate um die Hochachse (rad/s)
export function bewegungsFelder(vx, vy, vz, g) {
	const f = {};
	if (Math.abs(vx) > 0.05 || Math.abs(vy) > 0.05 || Math.abs(vz) > 0.05) f.v = [r1(vx), r1(vy), r1(vz)];
	if (Math.abs(g) > 0.005) f.g = r2(g);
	return f;
}

// Meldung übernehmen. n = Netzlage-Zustand des Fahrzeugs (wird angelegt), l = { p, q, v?, g?, d }
export function merke(f, l, sofort) {
	let n = f.netz;
	if (!n) n = f.netz = { roh: new THREE.Vector3(), q: new THREE.Quaternion(), v: new THREE.Vector3(), g: 0, d: 0, zeit: 0, neu: true };
	const jetzt = performance.now();
	// Dieselbe Lage noch einmal (der Gastgeber leitet weiter, ohne dass Neues kam): Zeitpunkt behalten, sonst liefe es doppelt weiter
	if (!n.neu && !sofort && l.p[0] === n.roh.x && l.p[1] === n.roh.y && l.p[2] === n.roh.z) return;
	const d = +l.d || 0, alt = n.neu ? null : { x: n.roh.x, y: n.roh.y, z: n.roh.z, d: n.d, t: n.zeit };
	n.roh.set(l.p[0], l.p[1], l.p[2]); n.q.set(l.q[0], l.q[1], l.q[2], l.q[3]).normalize();
	if (sofort) { n.v.set(0, 0, 0); n.g = 0; }
	else if (Array.isArray(l.v) && l.v.length === 3 && l.v.every(Number.isFinite)) { n.v.set(l.v[0], l.v[1], l.v[2]); n.g = Number.isFinite(+l.g) ? +l.g : 0; }
	else if (alt && jetzt - alt.t > 25 && jetzt - alt.t < 400) { // alte Meldung ohne Geschwindigkeit: aus den letzten zwei Punkten schätzen
		const s = (jetzt - alt.t) / 1000;
		n.v.set((n.roh.x - alt.x) / s, (n.roh.y - alt.y) / s, (n.roh.z - alt.z) / s);
		n.g = Math.atan2(Math.sin(d - alt.d), Math.cos(d - alt.d)) / s;
	} else if (!alt || jetzt - alt.t >= 400) { n.v.set(0, 0, 0); n.g = 0; }
	n.v.clampLength(0, 140); n.g = THREE.MathUtils.clamp(n.g, -4, 4);
	n.d = d; n.zeit = jetzt; n.neu = false;
	if (!f.zielPos) f.zielPos = new THREE.Vector3();
	rechne(f);
}

// Vorausrechnung auf „jetzt“ in f.zielPos / f.zielQuat
export function rechne(f) {
	const n = f.netz; if (!n) return 0;
	const alter = f.fahrer ? Math.min(ALTER_MAX, (performance.now() - n.zeit) / 1000) : 0;
	f.zielPos.copy(n.roh).addScaledVector(n.v, alter);
	f.zielQuat.copy(n.q);
	if (n.g && alter) f.zielQuat.premultiply(_q.setFromAxisAngle(HOCH, n.g * alter));
	return alter;
}

// Jedes Bild: Modell mit der gemeldeten Geschwindigkeit weiterbewegen und sanft auf die Vorausrechnung ziehen.
// Gibt die Lagewinkel (YXZ) des Modells zurück, damit Kamera und Ton nicht mit den Meldungen springen.
export function folge(f, dt) {
	const n = f.netz, g = f.gruppe;
	if (!n || !f.zielPos) return null;
	const alter = rechne(f);
	if (g.position.distanceToSquared(f.zielPos) > SPRUNG * SPRUNG) g.position.copy(f.zielPos);
	else {
		if (f.fahrer && alter < ALTER_MAX) g.position.addScaledVector(n.v, dt);
		g.position.lerp(f.zielPos, 1 - Math.exp(-dt * ZIEHEN));
	}
	g.quaternion.slerp(f.zielQuat, 1 - Math.exp(-dt * DREHEN));
	return _e.setFromQuaternion(g.quaternion, 'YXZ');
}

// Für den Gastgeber, der eine fremde Lage weiterleitet: vorausgerechnet und mit Geschwindigkeit
export function zielFelder(f) {
	const n = f.netz; if (!n) return {};
	return bewegungsFelder(n.v.x, n.v.y, n.v.z, n.g);
}
