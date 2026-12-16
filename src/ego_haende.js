// Ego-Sicht zu Fuß (15.12.2026, Ole): Hände und Unterarme im Sichtfeld (Viewmodel) und ganz leichtes Kamera-Wippen im Takt der Schritte.
// Die Arme sind Kopien der Arme der eigenen Figur (gleiche Ärmel, Haut, Handschuhe) und hängen in einer eigenen kleinen Szene, die nach der
// Welt noch einmal über das Bild gezeichnet wird (Tiefenpuffer vorher geleert): Die Hände ragen so nie in Wände, auch dicht davor.
// Haltungen: frei (Arme schwingen locker beim Gehen), ein (Taschenlampe, Pistole, Farbbeutel: rechte Hand vorn, linker Arm schwingt weiter),
// zwei (Markierer, Schrotflinte: beide Hände an der Waffe). Das Waffenmodell hängt an der rechten Hand wie bei der Figur (waffen.js).
// Wippen: Höhe, Seite und leichte Schräglage laufen mit der Schrittphase der Figur (figur.schrittPhase), damit sie zu den Schritt-Tönen passen.
import * as THREE from 'three';
import { baueWaffenModell, haltungVon } from './waffen.js';

const PI = Math.PI;
// Wipp-Stärke je Einstellung (Einstellungen → „Kamera-Wippen“): Höhe der Kopfbewegung in Metern beim Gehen
// 15.12. Nachbesserung: „leicht“ war mit 1 cm praktisch unsichtbar. Jetzt ≈ 2,5–3 cm Hub beim Gehen gemessen (normal ≈ 4 cm), dazu etwas Seitenwiegen und Neigen.
const WIPPEN = { aus: 0, leicht: 0.032, normal: 0.05 };

// ---------- Richtige Hände (15.12.2026, Auftrag 17: „sahen aus wie flache Paddel“) ----------
// Handfläche mit Ballen, Handrücken mit Knöcheln, vier Finger aus je drei Gliedern (Länge und Krümmung wie bei einer echten Hand: Zeigefinger bis kleiner Finger),
// Daumen aus zwei Gliedern mit Ballen, Fingernägel, Hautschattierung (Fingerspitzen und Gelenke etwas röter, Zwischenräume dunkler).
// Haltung: `krumm` 0 = locker offen … 1 = fest um einen Griff geschlossen (pflege() setzt es je Haltung), Handgelenk neigt sich mit.
// Aufbau in Figur-Koordinaten (Hand hängt am Ellbogen nach unten, −y; Daumen nach +z; Handfläche zeigt zum Körper, −seite·x).
const FINGER = [ // z (Abstand quer), Längen der drei Glieder, Radius, Grundkrümmung (relaxt), Zusatz beim Greifen
	{ z: 0.031, l: [0.040, 0.025, 0.020], r: 0.0105, k0: 0.5, k1: 1.0 },  // Zeigefinger
	{ z: 0.011, l: [0.044, 0.028, 0.021], r: 0.0108, k0: 0.6, k1: 1.05 }, // Mittelfinger
	{ z: -0.010, l: [0.041, 0.026, 0.020], r: 0.0102, k0: 0.7, k1: 1.1 },  // Ringfinger
	{ z: -0.030, l: [0.032, 0.020, 0.017], r: 0.0088, k0: 0.8, k1: 1.15 }, // kleiner Finger
];
// Dreiecke unterhalb des Handgelenks (alle Eckpunkte y < −0,298 und > −0,46 im Ellbogen-Raum) aus den verschmolzenen Netzen werfen; liefert die mittlere Hautfarbe (Eckpunktfarben)
function schneideHandAus(ellbogen) {
	const sum = new THREE.Color(0, 0, 0); let n = 0;
	ellbogen.traverse(o => {
		if (!o.isMesh || !o.geometry?.index) return;
		const g = o.geometry.clone(), pos = g.attributes.position, col = g.attributes.color, idx = g.index.array, neu = [];
		o.updateMatrix();
		const y = i => pos.getY(i) * (o.scale?.y || 1) + o.position.y;
		for (let i = 0; i < idx.length; i += 3) {
			const a = idx[i], b = idx[i + 1], c = idx[i + 2], ya = y(a), yb = y(b), yc = y(c);
			const mn = Math.min(ya, yb, yc), mx = Math.max(ya, yb, yc), hand = (mx < -0.298 && mn > -0.46) || (mn < -0.31 && mn > -0.5 && mx < -0.2); // 15.12. Feinschliff: auch Dreiecke, die von der alten Block-Hand über die Schnittkante ragen (Daumen-Klotz am Handgelenk)
			if (hand) { if (col) { sum.r += col.getX(a); sum.g += col.getY(a); sum.b += col.getZ(a); n++; } } else neu.push(a, b, c);
		}
		g.setIndex(neu); o.geometry = g;
	});
	return n ? sum.multiplyScalar(1 / n) : new THREE.Color(0xd9a07a);
}
function baueEgoHand(ellbogen, seite, hautFarbe) {
	const haut = { color: hautFarbe };
	const hand = new THREE.Group(); hand.name = 'egoHand';
	const farbe = haut.color ? haut.color.clone() : new THREE.Color(0xd9a07a);
	const stoff = (f, rau = 0.72) => new THREE.MeshStandardMaterial({ color: f, roughness: rau, metalness: 0,  });
	const m0 = stoff(farbe), mDunkel = stoff(farbe.clone().multiplyScalar(0.8)), mRot = stoff(farbe.clone().lerp(new THREE.Color(0xd9786a), 0.28)), mNagel = stoff(farbe.clone().lerp(new THREE.Color(0xfff0e6), 0.55), 0.35);
	const ein = -seite; // Richtung zum Körper (Handflächen-Seite), Handrücken = −ein
	const kugel = (mat, sx, sy, sz) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), mat); o.scale.set(sx, sy, sz); return o; };
	const glied = (mat, r, l) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, l - 2 * r), 3, 8), mat); o.position.y = -l / 2; return o; };
	const wurzel = new THREE.Group(); wurzel.position.set(0, -0.285, 0); hand.add(wurzel); // Handgelenk
	// Handgelenk-Kappe (weicher Übergang vom Unterarm) und Handfläche
	wurzel.add(glied(m0, 0.026, 0.05));
	const flaeche = kugel(m0, 0.0165, 0.052, 0.047); flaeche.position.set(0, -0.062, 0); wurzel.add(flaeche);
	const ballen = kugel(mRot, 0.014, 0.026, 0.026); ballen.position.set(ein * 0.008, -0.05, 0.028); wurzel.add(ballen);  // Daumenballen
	const kleinBallen = kugel(mDunkel, 0.012, 0.024, 0.016); kleinBallen.position.set(ein * 0.006, -0.058, -0.032); wurzel.add(kleinBallen); // Handkante
	for (let i = 0; i < 4; i++) { const k = kugel(mRot, 0.0085, 0.0085, 0.0085); k.position.set(-ein * 0.014, -0.102, FINGER[i].z); wurzel.add(k); } // Knöchel am Handrücken
	const fingerGel = [];
	FINGER.forEach((F, i) => {
		const basis = new THREE.Group(); basis.position.set(ein * 0.002, -0.106, F.z); wurzel.add(basis);
		const gl = []; let eltern = basis;
		for (let j = 0; j < 3; j++) {
			const g = new THREE.Group(); if (j) g.position.y = -F.l[j - 1]; eltern.add(g);
			const r = F.r * (1 - 0.12 * j);
			g.add(glied(j === 2 ? mRot : m0, r, F.l[j] + 0.002));
			if (j === 0) { const z = kugel(mDunkel, r * 1.05, 0.006, r * 1.05); z.position.y = 0.0; g.add(z); } // dunkle Falte zwischen den Fingern
			if (j === 2) { const n = kugel(mNagel, 0.0035, 0.0078, r * 0.78); n.position.set(-ein * (r * 0.72), -F.l[2] + 0.008, 0); g.add(n); } // Nagel auf der Rückseite der Kuppe
			gl.push(g); eltern = g;
		}
		fingerGel.push(gl);
	});
	// Daumen: zwei Glieder, setzt am Daumenballen an und steht nach vorn (+z) und leicht abgespreizt
	const dBasis = new THREE.Group(); dBasis.position.set(ein * 0.012, -0.05, 0.036); dBasis.rotation.set(-0.35, 0, ein * 0.15); wurzel.add(dBasis);
	const d1 = new THREE.Group(); dBasis.add(d1); d1.add(glied(m0, 0.0112, 0.048));
	const d2 = new THREE.Group(); d2.position.y = -0.046; d1.add(d2); d2.add(glied(mRot, 0.0098, 0.042));
	{ const n = kugel(mNagel, 0.0035, 0.009, 0.007); n.position.set(-ein * 0.0085, -0.036, 0); d2.add(n); }
	hand.userData = { wurzel, fingerGel, dBasis, d1, d2, ein };
	hand.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
	ellbogen.add(hand);
	return hand;
}
// Haltung der Hand: krumm 0 … 1 (offen … Faust), spreiz = Finger gespreizt, bieg = Handgelenk-Neigung (rad)
function setzeHand(hand, krumm, bieg = 0, daumen = 0.5, senk = 0) {
	const u = hand.userData, ein = u.ein;
	u.wurzel.rotation.set(senk, 0, ein * bieg * 0.5); // senk: Handgelenk hängt leicht nach unten (locker)
	u.fingerGel.forEach((gl, i) => {
		const F = FINGER[i], k = F.k0 * (1 - krumm) + F.k1 * krumm, zu = ein; // Krümmung zur Handfläche (Richtung zum Körper)
		gl[0].rotation.z = zu * k * 0.85; gl[1].rotation.z = zu * k * 1.05; gl[2].rotation.z = zu * k * 0.7;
		gl[0].rotation.x = (i - 1.5) * -0.02 * (1 - krumm); // leicht gefächert, geschlossen parallel
	});
	u.dBasis.rotation.set(-0.35 + 0.25 * krumm, ein * 0.2 * krumm, ein * (0.15 + 0.55 * krumm * daumen));
	u.d1.rotation.z = ein * (0.1 + 0.3 * krumm); u.d2.rotation.z = ein * (0.15 + 0.5 * krumm);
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
		this._r = new THREE.Vector3();
	}

	// Arme der Figur kopieren (bei neuer Figur neu)
	binde(figur) {
		if (this.figur === figur) return;
		for (const a of this.arme) a.schulter.removeFromParent();
		this.arme = []; this.figur = figur; this.waffe = null; this.waffeArt = 0;
		if (!figur?.gelenke) return;
		for (const a of figur.gelenke.arme) {
			const schulter = a.schulter.clone(true), ellbogen = schulter.children[a.schulter.children.indexOf(a.ellbogen)];
			if (!ellbogen) continue;
			schulter.traverse(o => { o.visible = true; o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; });
			// alte Block-Hand (Handfläche, Finger, Daumen aus figur_teile.baueHand, in der Figur zu einem Netz verschmolzen) herausschneiden und durch die ausgearbeitete Hand ersetzen
			const hautFarbe = schneideHandAus(ellbogen);
			const hand = baueEgoHand(ellbogen, a.seite, hautFarbe);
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
		}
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
