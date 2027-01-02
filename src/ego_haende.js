// Ego-Sicht zu Fuß (15.12.2026, Wunsch): Hände und Unterarme im Sichtfeld (Viewmodel) und ganz leichtes Kamera-Wippen im Takt der Schritte.
// Die Arme sind Kopien der Arme der eigenen Figur (gleiche Ärmel, Haut, Handschuhe) und hängen in einer eigenen kleinen Szene, die nach der
// Welt noch einmal über das Bild gezeichnet wird (Tiefenpuffer vorher geleert): Die Hände ragen so nie in Wände, auch dicht davor.
// Haltungen: frei (Arme schwingen locker beim Gehen), ein (Taschenlampe, Pistole, Farbbeutel: rechte Hand vorn, linker Arm schwingt weiter),
// zwei (Markierer, Schrotflinte: beide Hände an der Waffe). Das Waffenmodell hängt an der rechten Hand wie bei der Figur (waffen.js).
// Joint (02.01.2027): rechte Hand hält ihn unten rechts im Bild und führt ihn beim Ziehen zum Mund (gleiche Bewegung wie bei der Figur, talwiese/pose.js).
// Wippen: Höhe, Seite und leichte Schräglage laufen mit der Schrittphase der Figur (figur.schrittPhase), damit sie zu den Schritt-Tönen passen.
import * as THREE from 'three';
import { baueWaffenModell, haltungVon } from './waffen.js';
import { legeArm, RAUCH_GRIFF } from './arm_rechner.js';
import { rauchZiel, legeInFinger, JOINT_SKALA } from './talwiese/pose.js';

const PI = Math.PI;
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), NULL = new THREE.Vector3(), MUND = new THREE.Vector3(0, -0.115, 0.13), GRIFF = RAUCH_GRIFF;
// Wipp-Stärke je Einstellung (Einstellungen → „Kamera-Wippen“): Höhe der Kopfbewegung in Metern beim Gehen
// 15.12. Nachbesserung: „leicht“ war mit 1 cm praktisch unsichtbar. Jetzt ≈ 2,5–3 cm Hub beim Gehen gemessen (normal ≈ 4 cm), dazu etwas Seitenwiegen und Neigen.
const WIPPEN = { aus: 0, leicht: 0.032, normal: 0.05 };

// ---------- Hände ----------
// Ärmel/Haut und Hand kommen von der Figur selbst (figur.egoTeile: glatte Netze, Hand fein aufgelöst). Die Finger haben drei Haltungen
// (Ruhe, Griff, Zeigen) als Morph-Ziele; `krumm` 0 = locker … 1 = fest um einen Griff (pflege() setzt es je Haltung), Handgelenk neigt sich mit.
function baueEgoHand(figur, seite, schulter, ellbogen) {
	const { hand: netz } = figur.egoTeile(seite, schulter, ellbogen);
	const hand = new THREE.Group(); hand.name = 'egoHand';
	const wurzel = new THREE.Group(); wurzel.position.set(seite * 0.003, -0.285, 0); hand.add(wurzel); // Handgelenk
	netz.scale.setScalar(1.12); netz.onBeforeRender = () => {}; wurzel.add(netz);
	hand.userData = { wurzel, netz, ein: -seite };
	netz.castShadow = netz.receiveShadow = false; netz.frustumCulled = false;
	ellbogen.add(hand);
	return hand;
}
function setzeHand(hand, krumm, bieg = 0, daumen = 0.5, senk = 0) {
	const u = hand.userData;
	u.wurzel.rotation.set(senk, 0, u.ein * bieg * 0.5); // senk: Handgelenk hängt leicht nach unten (locker)
	u.netz.morphTargetInfluences[0] = THREE.MathUtils.clamp((krumm - 0.22) / 0.7, 0, 1);
}

// Haltungen der Arme in der Ego-Sicht (Nachbesserung 15.12.2026: Hände größer, in den unteren Ecken, über dem Hilfetext).
// je Arm: [Schulter-Drehung x (Nicken), Schulter-Rollen z, Ellbogen, Schulterabstand ×, Schulter y, Schulter z, Schulter-Gieren y]
export const POSE = {
	skala: 1.25, // Arme (Hände) größer als die der Figur: im Bild nah vor der Kamera
	frei: { r: [-0.805, -0.156, -1.493, 1, -0.15, -0.1, 0], l: [-0.8, 0.154, -1.496, 1, -0.15, -0.1, 0] },
	ein: { r: [-1.256, -0.001, -0.494, 1, -0.15, -0.1, 0], l: [-0.8, 0.154, -1.496, 1, -0.15, -0.1, 0] },
	zwei: { r: [-1.419, 0.117, -0.181, 1, -0.15, -0.05, 0], l: [-1.176, -0.278, -0.624, 1, -0.15, 0.15, 0] }, // Schultern rücken vor: die linke Hand erreicht den Vorderschaft
};

// Lage der Waffe in der rechten Hand (Ellbogen-Raum): Position, Drehung (y = Gieren um den Griff), Größe je Waffenart (std = Rest); Art 6 = Fernglas.
// Nachbesserung 15.12.: Waffen zeigen nach vorn in die Bildmitte statt senkrecht nach oben aus dem rechten Bildrand.
export const WAFFE_HAND = { std: { pos: [0.034, -0.408, 0.056], rot: [PI / 2, 0.2, 0], skala: 1.15 }, 1: { pos: [0.034, -0.408, 0.056], rot: [PI / 2, 0.2, 0], skala: 1.3 }, 2: { pos: [0.034, -0.408, 0.056], rot: [PI / 2, -0.2, 0], skala: 1.0 }, 3: { pos: [0.034, -0.408, 0.056], rot: [PI / 2, -0.2, 0], skala: 1.0 }, 6: { pos: [0.034, -0.408, 0.056], rot: [PI / 2, 0, 0], skala: 0.55 } };

const EIGEN = new WeakMap();
export class EgoHaende {
	constructor({ himmelLicht, sonne }) {
		this.himmelLicht = himmelLicht; this.sonne = sonne;
		this.szene = new THREE.Scene();
		this.wurzel = new THREE.Group(); this.wurzel.matrixAutoUpdate = false; this.szene.add(this.wurzel);
		this.rig = new THREE.Group(); this.rig.rotation.y = PI; this.wurzel.add(this.rig); // Figur blickt nach +Z, die Kamera nach −Z
		this.hemi = new THREE.HemisphereLight(0xffffff, 0x777777, 1.6); this.szene.add(this.hemi);
		this.sun = new THREE.DirectionalLight(0xffffff, 1.6); this.szene.add(this.sun, this.sun.target);
		this.figur = null; this.arme = []; this.waffe = null; this.waffeArt = 0; this.sichtbar = false;
		this.heb = [0, 0]; this.bob = { w: 0, y: 0, x: 0, roll: 0, sprung: 0 }; this.lauf = 0; this.atem = 0; this.stilW = { ein: 0, zwei: 0, fern: 0 };
		this._r = new THREE.Vector3(); this.joint = null; this.rauchW = 0; this.rauchQ = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]; this.rauchP = new THREE.Vector3();
		this.rz = { p: new THREE.Vector3(), daumen: new THREE.Vector3(), hinten: new THREE.Vector3() };
	}

	// Arme der Figur kopieren (bei neuer Figur neu)
	binde(figur) {
		if (figur?.gelenke && !EIGEN.has(figur)) EIGEN.set(figur, new Set(figur.gelenke.arme.flatMap(a => [...a.ellbogen.children]))); // was von Anfang an am Unterarm sitzt (Bündchen, Uhr …)
		if (this.figur === figur && this.plus === (figur?.handPlus || 0)) return;
		this.plus = figur?.handPlus || 0; // neue Fingerhaltungen dazugekommen (Joint): Hände neu bauen
		this.joint?.gruppe.removeFromParent();
		for (const a of this.arme) a.schulter.removeFromParent();
		this.arme = []; this.figur = figur; this.waffe = null; this.waffeArt = 0;
		if (!figur?.gelenke) return;
		for (const a of figur.gelenke.arme) {
			// Nur die Gelenke und was an ihnen hängt (Bündchen, Uhr, Armbinde) kopieren; Arm und Hand baut die Figur neu in feiner Auflösung
			const schulter = a.schulter.clone(true), ellbogen = schulter.children[a.schulter.children.indexOf(a.ellbogen)];
			if (!ellbogen) continue;
			const da = a.ellbogen.children; for (const [i, c] of [...ellbogen.children].entries()) if (c.name === 'hand' || da[i]?.name === 'joint' || !EIGEN.get(figur).has(da[i])) ellbogen.remove(c); // Hand kommt neu, Getragenes (Joint, Becher, Waffe) nicht mitkopieren
			for (const c of [...schulter.children]) if (c.name === 'rumpfarm') schulter.remove(c); // Arme vom Motorrad nicht mitkopieren
			schulter.traverse(o => { o.visible = true; o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; });
			const hand = baueEgoHand(figur, a.seite, schulter, ellbogen);
			schulter.scale.setScalar(figur.groesse / 1.8);
			this.rig.add(schulter); this.arme.push({ seite: a.seite, schulter, ellbogen, hand, krumm: 0.15, bieg: 0 });
		}
	}

	setzeWaffe(art) {
		if (art === this.waffeArt) return;
		this.waffe?.removeFromParent(); this.waffe = null; this.waffeArt = art;
		const r = this.arme.find(a => a.seite < 0); if (!art || !r) return;
		this.waffe = baueWaffenModell(art);
		this.waffe.traverse(o => { o.castShadow = false; o.frustumCulled = false; });
		const l = this.waffe.userData.lampe; if (l) l.kegel.visible = false;
		const W = WAFFE_HAND[art] || WAFFE_HAND.std; // Griff liegt in der Faust (Finger krümmen sich um die z-Achse), etwas kleiner: im Bild nah vor der Kamera
		this.waffe.position.set(...W.pos); this.waffe.rotation.set(...W.rot); this.waffe.scale.setScalar(W.skala);
		r.ellbogen.add(this.waffe);
	}

	// Kopfbewegung beim Gehen: { y, x (zur Seite), roll } in m bzw. rad. phase = Schrittphase der Figur (setzt sich je Schritt um π fort).
	wippen(dt, { tempo, amBoden, phase, stufe }) {
		const b = this.bob, amp = WIPPEN[stufe] ?? WIPPEN.leicht;
		const ziel = amp > 0 && amBoden && tempo > 0.4 ? 1 : 0;
		b.w += (ziel - b.w) * Math.min(1, dt * (ziel ? 7 : 5));
		const kraft = Math.min(1.25, 0.55 + tempo / 7) * b.w * amp;
		// Tiefster Punkt im Moment des Auftretens (Schritt-Ton bei |sin| = 1), höchster dazwischen
		const ziel_y = -Math.abs(Math.sin(phase)) * kraft + 0.5 * kraft;
		b.y += (ziel_y - b.y) * Math.min(1, dt * 30);
		b.x = Math.sin(phase) * kraft * 0.55; b.roll = Math.sin(phase) * kraft * 0.65; // Seitenwiegen ≈ 1,5 cm, Neigung ≈ 1° (leicht)
		// Landung nach Sprung: kurzes Einfedern
		const luft = !amBoden; if (luft) b.sprung = Math.min(1, b.sprung + dt * 4); else if (b.sprung > 0) { b.dip = b.sprung * 0.035; b.sprung = 0; }
		b.dip = (b.dip || 0) * Math.max(0, 1 - dt * 9);
		return { y: b.y - (b.dip || 0) * 0.5 * (amp > 0 ? 1 : 0), x: b.x, roll: b.roll };
	}

	// Haltung der Arme für dieses Bild. ctx: { tempo, phase, kamAspekt, art (Waffe), bereit }
	pflege(dt, ctx) {
		if (!this.arme.length) return;
		const { tempo, phase, art } = ctx, stil0 = art ? haltungVon(art) : 'frei', stil = stil0 === 'fern' ? 'frei' : stil0; // Fernglas (nicht angelegt) hängt locker in der rechten Hand
		this.setzeWaffe(art || 0);
		const laeuft = tempo > 0.15, kraft = laeuft ? Math.min(1, 0.45 + tempo / 7) : 0;
		this.atem += dt;
		this.lauf += ((laeuft ? 1 : 0) - this.lauf) * Math.min(1, dt * 8);
		this.stilW.ein += ((stil === 'ein' ? 1 : 0) - this.stilW.ein) * Math.min(1, dt * 10);
		this.stilW.zwei += ((stil === 'zwei' ? 1 : 0) - this.stilW.zwei) * Math.min(1, dt * 10);
		this.stilW.fern += ((stil0 === 'fern' ? 1 : 0) - this.stilW.fern) * Math.min(1, dt * 10);
		// seitlicher Abstand der Schultern: bei schmalem Hochkant-Bild enger, sonst die Hände links und rechts außerhalb des Sichtfelds
		const asp = ctx.kamAspekt || 1.78, halbH = Math.atan(Math.tan(30 * PI / 180) * asp), xs = Math.min(0.2, 0.46 * Math.tan(halbH) * 0.85);
		const L = THREE.MathUtils.lerp, wE = this.stilW.ein, wZ = this.stilW.zwei, wF = Math.max(0, 1 - wE - wZ);
		// 16.12.2026 (Auftrag 18): Ruhehaltung unten/seitlich außerhalb des Bildes. Sichtbarkeit `heb` 0 … 1 je Arm:
		// Waffe/Lampe in der Hand = voll im Bild; sonst beim Blick nach unten voll, beim Laufen schwingen die Hände nur leicht von unten herein (bei Blick nach oben nur kurz).
		const blick = ctx.blick || 0, runter = THREE.MathUtils.clamp((-blick - 0.12) / 0.45, 0, 1), rauf = THREE.MathUtils.clamp(blick / 0.5, 0, 1);
		const griff = Math.max(wE, wZ);
		for (const [i, a] of this.arme.entries()) {
			const s = a.seite, rechts = s < 0, p = phase + (s > 0 ? PI : 0), K = rechts ? 'r' : 'l';
			const pulsZ = Math.max(0, -Math.sin(p)) ** 1.5; // Arm schwingt nach vorn
			const gehZiel = this.lauf * kraft * (0.2 + 0.8 * pulsZ) * (1 - 0.65 * rauf);
			const ziel0 = Math.max(runter, griff * (rechts ? 1 : wZ / Math.max(0.001, griff)), gehZiel);
			this.heb[i] += (Math.min(1, ziel0) - this.heb[i]) * Math.min(1, dt * (ziel0 > this.heb[i] ? 14 : 6));
			const h = this.heb[i], rest = 1 - h;
			// Haltung aus der Tabelle POSE (frei / eine Hand / zwei Hände), gewichtet nach dem Griff; beim Gehen schwingt der Arm leicht mit
			const mix = i => POSE.frei[K][i] * wF + POSE.ein[K][i] * wE + POSE.zwei[K][i] * wZ;
			const schwing = this.lauf * -Math.sin(p) * 0.22 * kraft * wF, atmen = Math.sin(this.atem * 1.3 + s) * 0.015 * wF;
			const sx = mix(0) + schwing + atmen, sz = mix(1), el = mix(2) - this.lauf * 0.12 * Math.cos(p) * kraft * wF;
			// Finger: locker (beim Gehen leicht mitschwingend), am Griff geschlossen; linke Hand bei zwei Händen fasst den Vorderschaft
			const greift = rechts ? Math.max(this.stilW.ein, this.stilW.zwei, this.stilW.fern * 0.8) : this.stilW.zwei;
			const ziel = L(0.2 + 0.06 * Math.sin(this.atem * 0.9 + s) + this.lauf * 0.06 * kraft * Math.cos(p), 0.92, greift);
			a.krumm += (ziel - a.krumm) * Math.min(1, dt * 12);
			setzeHand(a.hand, a.krumm, L(0.12 + this.lauf * 0.05 * Math.sin(p), 0, greift), 0.5, L(0.42 + this.lauf * 0.05 * Math.cos(p), 0, greift));
			a.schulter.scale.setScalar(this.figur.groesse / 1.8 * POSE.skala);
			a.schulter.position.set(s * xs * mix(3) * (1 + 0.55 * rest), mix(4) - 0.36 * rest, mix(5) - 0.12 * rest); // Ruhe: tiefer, weiter außen, etwas zurück
			a.schulter.rotation.set(sx, mix(6) || 0, sz); a.ellbogen.rotation.set(el, 0, 0);
			if (rechts) this.pflegeJoint(dt, a, art ? null : ctx.joint, xs, kraft, phase);
		}
	}
	// Joint in der rechten Hand: j = { joint, z (0 Ruhe … 1 am Mund), rest } oder null
	pflegeJoint(dt, a, j, xs, kraft, phase) {
		this.rauchW = THREE.MathUtils.clamp(this.rauchW + (j ? dt : -dt) / 0.35, 0, 1); const I = a.hand.userData.netz.morphTargetInfluences, w = this.rauchW * this.rauchW * (3 - 2 * this.rauchW);
		if (I.length > 3) I[3] = w;
		if (j && this.joint !== j.joint) { this.joint?.gruppe.removeFromParent(); this.joint = j.joint; this.joint.gruppe.traverse(o => { o.frustumCulled = false; }); }
		if (w <= 0 || !this.joint) { if (this.joint) this.joint.gruppe.visible = false; return; }
		I[0] *= 1 - w;
		const k = this.figur.groesse / 1.8 * POSE.skala, H = a.hand.userData.wurzel, g = this.joint.gruppe, wipp = this.lauf * kraft;
		if (j) this.jz = j.z; const z = this.jz || 0;
		const ruhe = [-Math.min(0.15, xs * 0.72) + Math.sin(phase) * 0.006 * wipp, -0.2 - Math.abs(Math.sin(phase)) * 0.008 * wipp - 0.25 * (1 - w), 0.43];
		rauchZiel(this.rz, X, Y, Z, NULL, MUND, z, this.atem, ruhe);
		const q = this.rauchQ, teile = [a.schulter, a.ellbogen, H]; teile.forEach((o, i) => q[i].copy(o.quaternion)); this.rauchP.copy(a.schulter.position);
		a.schulter.position.set(-0.2, -0.27, 0.02);
		legeArm(a, H, this.rz.p, this.rz.daumen, this.rz.hinten, GRIFF.map(v => v * 1.12 * k), 0.29 * k, 0.285 * k, 0.42);
		if (w < 1) { teile.forEach((o, i) => o.quaternion.slerpQuaternions(q[i], o.quaternion.clone(), w)); a.schulter.position.lerpVectors(this.rauchP, a.schulter.position.clone(), w); }
		if (g.parent !== a.ellbogen) a.ellbogen.add(g); g.visible = true; if (j) g.scale.set(JOINT_SKALA, JOINT_SKALA, JOINT_SKALA * (0.45 + 0.55 * j.rest));
		legeInFinger(g, a.hand.userData.netz);
	}
	// Ort der Glut in der Welt (für den Rauchfaden) oder null
	glut(camera, out) {
		if (!this.sichtbar || !this.joint?.gruppe.visible) return null;
		camera.updateMatrixWorld(); this.wurzel.matrix.copy(camera.matrixWorld); this.wurzel.updateMatrixWorld(true); return this.joint.gruppe.localToWorld(out.set(...this.joint.glutOrt));
	}

	// Licht der Welt übernehmen und die Hände über das fertige Bild zeichnen
	zeichne(renderer, camera) {
		if (!this.sichtbar || !this.arme.length) return;
		const h = this.himmelLicht, s = this.sonne;
		this.hemi.color.copy(h.color); this.hemi.groundColor.copy(h.groundColor); this.hemi.intensity = Math.max(0.7, h.intensity * 0.95);
		this.sun.color.copy(s.color); this.sun.intensity = Math.max(0.35, s.intensity * 0.9);
		this._r.copy(s.position).sub(s.target.position); if (this._r.lengthSq() < 1e-6) this._r.set(0.5, 1, 0.35);
		this.sun.position.copy(this._r.normalize().multiplyScalar(10));
		camera.updateMatrixWorld();
		this.wurzel.matrix.copy(camera.matrixWorld); this.wurzel.matrixWorldNeedsUpdate = true;
		const ac = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth();
		renderer.render(this.szene, camera);
		renderer.autoClear = ac;
	}
}
