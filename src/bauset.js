// Joint-Bauset (18.12.2026, Wunsch): Wer sitzt (Bank, Picknicktisch, Wartehäuschen, Bank auf Wolke 7, jeder Fahrzeugsitz außer Motorrad),
// baut sich auf dem Schoß einen Joint.
// Start: J gedrückt halten (1,5 s) · Handy: Knopf „Bauset“ 1,5 s halten ODER darauf hoch/runter wischen · Controller: Touchpad (PS) bzw.
// Ansicht-Taste (Xbox) 1,5 s halten (kurz drücken bleibt die Kamera-Stufe).
// Im Fahrzeug: Mitfahrer jederzeit. Am Steuer nur im Stand – die Hände gehören ans Lenkrad. Fährt der Fahrer los, ruht der Bau (Teile
// bleiben auf dem Schoß), steht er wieder, geht es weiter. Fahren wird nie gesperrt.
// Ablauf (18 s): Gras in den Grinder, grinden, Tip falten, Paper, Gras ins Paper, rollen, fertig → Joint in der rechten Hand.
// Mit Joint: J / Knopf „Ziehen“ / Steuerkreuz rechts halten = ziehen (länger als 3,2 s = Husten), danach Rauch am Mund. Nach ca. 8 Zügen aufgeraucht.
// Weglegen (01.01.2027, Wunsch): U · Controller: Touchpad/Ansicht 1 s halten · Handy: Knopf „Weglegen“. Geht überall (zu Fuß, sitzend, am Steuer),
// nur nicht mitten im Zug. Der Rest ist dann eingesteckt: U oder die Bauset-Geste holt ihn wieder heraus, statt neu zu bauen.
// Solange der Joint in der Hand ist, stehen die Tasten klein links unten (Handy: die beiden Knöpfe).
// Mehrspieler (Feld tw): bs = Baufortschritt in Promille (0…1000) · jh = [Rest in %, zieht 0/1]. Die anderen bauen das Bild daraus nach
// (Bauteile auf dem Schoß, Hände per figur.greife, Joint in der Hand, Rauch nach jedem Zug).
// Wolke 7 (fallstein/spiele.js) baut damit den gemeinsamen Joint der Hängematten: starteFuer({ fertig, abbruch }).
import * as THREE from 'three';
import * as M from './talwiese/modelle.js';
import * as P from './talwiese/pose.js';
import { KNOPF } from './touch.js';

const V3 = THREE.Vector3;
export const SCHRITTE = [['Gras in den Grinder', 3], ['Grinden', 3.5], ['Tip falten', 2], ['Paper', 2], ['Gras ins Paper', 3], ['Rollen', 3.5], ['Fertig', 1]];
const DAUER = SCHRITTE.reduce((s, x) => s + x[1], 0); // 18 s
const HALTEN = 1.5, ZIEH_MAX = 3.2, ZUG_VERBRAUCH = 1 / 17; // Rest je Sekunde Ziehen (ca. 8 Züge à 2 s)
const GR = 1.7; // Bauteile etwas größer als echt, damit man sie von außen erkennt
const klemme = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), weich = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

// Fortschritt p (0…1) → Schritt i und Anteil u darin
export function schrittVon(p) {
	let t = klemme(p) * DAUER;
	for (let i = 0; i < SCHRITTE.length; i++) { if (t <= SCHRITTE[i][1] || i === SCHRITTE.length - 1) return { i, u: klemme(t / SCHRITTE[i][1]) }; t -= SCHRITTE[i][1]; }
	return { i: SCHRITTE.length - 1, u: 1 };
}

// Ein Satz Bauteile (je Spieler, der gerade baut). Maß: Meter, Mitte des Schoßes = 0, +x = links der Figur, +z = nach vorn.
const MAT = {};
function mat(name, mache) { return MAT[name] || (MAT[name] = mache()); }
function baueSatz() {
	const g = new THREE.Group(); g.name = 'bauset';
	const metall = mat('grinder', () => new THREE.MeshStandardMaterial({ color: 0x4f8a64, metalness: 0.65, roughness: 0.35 }));
	const gras = mat('gras', () => new THREE.MeshStandardMaterial({ color: 0x6d8e34, roughness: 1, flatShading: true }));
	const papier = mat('papier', () => new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.95, side: THREE.DoubleSide }));
	const pappe = mat('pappe', () => new THREE.MeshStandardMaterial({ color: 0xc9a877, roughness: 0.9 }));
	const tuete = mat('tuete', () => new THREE.MeshStandardMaterial({ color: 0xdfe9dc, roughness: 0.4, transparent: true, opacity: 0.75 }));
	const s = {
		gruppe: g,
		beutel: new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.04), tuete),
		inhalt: new THREE.Mesh(new THREE.IcosahedronGeometry(0.012, 0), gras),
		unten: new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.022, 14), metall),
		fuellung: new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.004, 12), gras),
		deckel: new THREE.Group(),
		knospe: new THREE.Mesh(new THREE.IcosahedronGeometry(0.011, 0), gras),
		tip: new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.0036, 0.018, 8).rotateZ(Math.PI / 2), pappe),
		paper: new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.04).rotateX(-Math.PI / 2), papier),
		streifen: new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.004, 0.008), gras),
		joint: M.baueJoint(),
	};
	s.deckel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.014, 14), metall), new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.003, 0.05), mat('rille', () => new THREE.MeshStandardMaterial({ color: 0x2c4a36, roughness: 0.6 }))).translateY(0.0075));
	s.beutel.position.set(-0.11, 0.007, 0.02); s.inhalt.position.set(-0.11, 0.016, 0.02);
	s.joint.gruppe.rotation.y = Math.PI / 2; // liegt quer auf dem Schoß (Mundstück links)
	for (const k of ['beutel', 'inhalt', 'unten', 'fuellung', 'deckel', 'knospe', 'tip', 'paper', 'streifen']) g.add(s[k]);
	g.add(s.joint.gruppe);
	g.scale.setScalar(GR);
	return s;
}
// Bild eines Satzes beim Fortschritt p (tt = Zeit für Wackeln). Rückgabe: Handziele [links, rechts] im Satz-Maß (oder null)
const H0 = new V3(), H1 = new V3();
function zeigeSatz(s, p, tt) {
	const { i, u } = schrittVon(p), e = weich(u);
	const L = H0, R = H1; // Hände
	s.knospe.visible = false; s.tip.visible = i >= 2; s.paper.visible = i >= 3; s.streifen.visible = i >= 4 && i <= 5; s.joint.gruppe.visible = i >= 5;
	s.fuellung.visible = i >= 1 || u > 0.5; s.inhalt.visible = true;
	s.unten.rotation.set(0, 0, 0); s.unten.position.set(0, 0.011, 0); s.fuellung.position.set(0, 0.021, 0);
	s.deckel.position.set(0, 0.03, 0); s.deckel.rotation.set(0, 0, 0);
	const offen = () => { s.deckel.position.set(0.062, 0.007, 0.022); s.deckel.rotation.set(0, 0.4, 0); };
	const beiseite = () => { s.unten.position.set(0.085, 0.011, -0.03); s.fuellung.position.set(0.085, 0.021, -0.03); s.deckel.position.set(0.085, 0.03, -0.03); };
	if (i === 0) { // Gras aus dem Beutel in den offenen Grinder (zweimal)
		offen();
		const w = (u * 2) % 1, hin = w < 0.6, f = hin ? weich(w / 0.6) : 1 - weich((w - 0.6) / 0.4);
		R.set(lerp(-0.11, -0.005, f), 0.03 + Math.sin(Math.PI * f) * 0.05, lerp(0.02, 0, f));
		s.knospe.visible = hin && w > 0.05; s.knospe.position.copy(R).y -= 0.012;
		L.set(0.04, 0.02, 0);
	} else if (i === 1) { // grinden: Deckel drauf, hin und her drehen
		const a = u * 9 + Math.sin(tt * 9) * 0.7; s.deckel.rotation.y = a;
		R.set(Math.cos(a) * 0.01, 0.048, Math.sin(a) * 0.01); L.set(0.036, 0.014, 0);
	} else if (i === 2) { // Tip aus Pappe falten/rollen
		beiseite();
		s.tip.position.set(-0.01, 0.03, 0.03); s.tip.scale.set(1, lerp(0.2, 1, e), lerp(0.2, 1, e));
		const r = Math.sin(tt * 12) * 0.004; L.set(0.008 + r, 0.032, 0.03); R.set(-0.03 - r, 0.032, 0.03);
	} else if (i === 3) { // Paper auffalten, Tip ans Ende
		beiseite();
		const b = lerp(0.15, 1, e); s.paper.scale.set(b, 1, 1); s.paper.position.set(0, 0.02, 0);
		s.tip.position.set(lerp(-0.01, 0.033 * b, e), lerp(0.03, 0.024, e), lerp(0.03, 0, e)); s.tip.scale.set(1, 1, 1);
		L.set(0.04 * b, 0.026, 0); R.set(-0.04 * b, 0.026, 0);
	} else if (i === 4) { // Gras aus dem Grinder ins Paper streuen
		s.paper.scale.set(1, 1, 1); s.paper.position.set(0, 0.02, 0); s.tip.position.set(0.033, 0.024, 0); s.tip.scale.set(1, 1, 1);
		s.deckel.position.set(0.085, 0.007, -0.03);
		const kipp = 0.9 + Math.sin(tt * 7) * 0.15, x = lerp(0.02, -0.02, e);
		s.unten.position.set(x, 0.06, 0.012); s.unten.rotation.set(0, 0, -kipp); s.fuellung.position.set(x - 0.008, 0.06, 0.012); s.fuellung.rotation.set(0, 0, -kipp);
		s.streifen.position.set(0, 0.024, 0); s.streifen.scale.set(Math.max(0.02, e), 1, 1);
		R.set(x - 0.006, 0.06, 0.012); L.set(0.04, 0.026, -0.005);
	} else { // rollen, fertig
		beiseite();
		const rr = i === 5 ? e : 1;
		s.paper.position.set(0, 0.02 + 0.006 * rr, 0); s.paper.scale.set(1, 1, Math.max(0.05, 1 - rr)); s.paper.visible = rr < 0.97;
		s.streifen.position.set(0, 0.024, 0); s.streifen.scale.set(1, 1, Math.max(0.05, 1 - rr));
		s.tip.visible = rr < 0.6; s.tip.position.set(0.033, 0.024, 0);
		const j = s.joint.gruppe; j.scale.set(lerp(0.4, 1, rr), lerp(0.4, 1, rr), 1); j.position.set(0.045, 0.026, 0);
		const r = Math.sin(tt * 10) * 0.006 * (i === 5 ? 1 : 0);
		L.set(0.04, 0.03 + r, 0); R.set(-0.04, 0.03 - r, 0);
		if (i === 6) { const f = weich(u); j.position.set(lerp(0.045, -0.04, f), lerp(0.026, 0.09, f), lerp(0, 0.05, f)); R.set(lerp(-0.04, -0.06, f), lerp(0.03, 0.1, f), lerp(0, 0.05, f)); L.set(lerp(0.04, 0.05, f), lerp(0.03, 0.01, f), 0); }
		s.joint.setzeGlut(0);
	}
	if (i >= 2) s.fuellung.visible = i <= 4;
	return [L, R];
}

// Schoß im Maß der Figur-Gruppe (Füße = 0, Blick = +Z): Hüfte bei 0,92 × Körpergröße/1,8
function schoss(f, out, liegt = false) { const k = f.groesse / 1.8; return liegt ? out.set(0, 0.92 * k + 0.3, 0.36 * k) : out.set(0, 0.92 * k + 0.08, 0.33 * k); } // liegt (Hängematte): über dem Bauch vor der Brust
// Hände wieder in die Ruhe (nach dem Bau): im Fahrzeug die Sitzhaltung, sonst seitliche Drehungen zurück (die Bank-Haltung setzt nur x)
function ruhe(f) {
	const pl = f.gruppe.userData.platz;
	if (pl) { f.sitze(true, pl.endsWith(':0')); return; }
	for (const a of f.gelenke?.arme || []) { a.schulter.rotation.y = 0; a.schulter.rotation.z = a.seite * 0.07; a.ellbogen.rotation.y = a.ellbogen.rotation.z = 0; }
}

export class Bauset {
	constructor(T) {
		this.T = T; const a = T.api;
		this.p = -1;            // eigener Bau: Fortschritt 0…1, −1 = baut nicht
		this.gast = null;       // Bau für Wolke 7 (Hängematten): { fertig(), abbruch() }
		this.jl = 0;            // eigener Joint: Rest 0…1 (0 = keiner)
		this.tasche = 0;        // eingesteckter Rest 0…1
		this.uWar = false; this.leisteT = 0;
		this.zieht = 0; this.ziehT = 0; this.zugArm = 0; this.hust = 0;
		this.haltT = 0; this.ausgeloest = false; this.touchHalt = false; this.wisch = false;
		this.neigVorher = null; this.lageVorher = null; this.pause = false;
		this.satz = null;       // mein Satz
		this.fremd = new Map(); // Kennung → { satz, p, bs, joint, jl, zieht, hatte }
		this.handJoint = M.baueJoint(); this.handJoint.gruppe.visible = false;
		this.rauch = M.baueRauch(40); a.scene.add(this.rauch.gruppe); this.rauchBis = 0;
		this.v = new V3(); this.w = new V3();
		this.baueAnzeige();
	}
	get ich() { return this.T.api.ich; }
	get baut() { return this.p >= 0; }

	// ---------- Wo sitze ich? null = nirgends (bzw. nicht erlaubt) ----------
	lage() {
		const a = this.T.api, ich = a.ich;
		if (ich.imAuto >= 0) {
			const f = a.fz(ich.imAuto); if (!f || f.istMoto) return null;
			const fahrer = ich.sitz === 0, luft = f.istHeli || f.istFlugzeug;
			const steht = !fahrer || (luft ? !!f.amBoden && Math.abs(f.v ?? f.tempo ?? 0) < 1 : Math.abs(f.fahrt ?? f.tempo ?? 0) < 0.6);
			return { art: 'auto', fahrer, steht };
		}
		if (this.T.modus) return null;
		if (ich.bank && ich.bank.ziel && ich.bank.g >= 1) return { art: 'bank', fahrer: false, steht: true };
		return null;
	}
	geraet() { const a = this.T.api; return a.pad?.aktiv ? 'pad' : a.touch?.aktiv ? 'handy' : 'pc'; }
	tasteText() { const g = this.geraet(); return g === 'pad' ? 'Touchpad/Ansicht halten' : g === 'handy' ? 'Knopf „Bauset“ halten oder wischen' : 'J halten'; }

	// ---------- Start / Ende ----------
	starte() {
		const a = this.T.api;
		this.p = 0; this.pause = false;
		if (!this.satz) this.satz = baueSatz();
		this.ich.figur.gruppe.add(this.satz.gruppe); this.satz.gruppe.visible = true;
		if (a.kam.ego && !this.gast) { this.neigVorher = a.kam.neig; a.kam.neig = Math.max(a.kam.neig, 1.35); } // Ego: Blick auf den Schoß
		this.T.ton.zisch(0.05, 0.5);
	}
	// Wolke 7: Bau für den gemeinsamen Joint (die Hängematte bestimmt, ob man darf)
	starteFuer(gast) { if (this.baut) return false; this.gast = gast; this.starte(); if (this.T.api.kam.ego) { this.neigVorher = this.T.api.kam.neig; this.T.api.kam.neig = 0.95; } return true; }
	abbrechen(text) {
		if (!this.baut) return;
		const g = this.gast; this.ende(); if (text) this.T.api.kurzTipp(text, 2200); g?.abbruch?.();
	}
	ende() {
		const a = this.T.api;
		this.p = -1; this.gast = null; this.pause = false;
		if (this.satz) { this.satz.gruppe.removeFromParent(); }
		if (this.neigVorher !== null) { a.kam.neig = this.neigVorher; this.neigVorher = null; }
		ruhe(this.ich.figur);
	}
	fertig() {
		const g = this.gast; this.ende();
		if (g) { g.fertig?.(); return; }
		this.jl = 1; this.T.ton.fang(true);
		this.T.api.kurzTipp('Fertig gerollt. ' + this.zugTaste() + ': ziehen. ' + this.wegTaste() + ': weglegen.', 3200);
	}

	// ---------- Eingaben ----------
	startHalten() {
		const a = this.T.api, pad = a.pad;
		if (a.tasten?.has('KeyJ') || this.touchHalt) return true;
		return !!(pad?.aktiv && (pad.haelt(KNOPF.TOUCHPAD) || pad.haelt(KNOPF.ANSICHT)));
	}
	ziehHalten() {
		const a = this.T.api, pad = a.pad;
		return !!(a.tasten?.has('KeyJ') || this.touchHalt || (pad?.aktiv && pad.haelt(KNOPF.RECHTS)));
	}
	// ---------- Weglegen und wieder herausholen ----------
	zugTaste() { const g = this.geraet(); return g === 'pad' ? 'Steuerkreuz rechts halten' : g === 'handy' ? 'Knopf „Ziehen“ halten' : 'J halten'; }
	wegTaste() { const g = this.geraet(); return g === 'pad' ? 'Touchpad/Ansicht halten' : g === 'handy' ? 'Knopf „Weglegen“' : 'U'; }
	legeWeg() {
		if (!(this.jl > 0) || this.zieht || this.ziehHalten() || this.hust > 0) return false; // nicht aus Versehen beim Ziehen
		const rest = this.jl, g = this.geraet();
		this.jl = 0; this.tasche = rest > 0.05 ? rest : 0; this.zugArm = 0; this.haltT = 0; this.ausgeloest = true; // ausgeloest: dieselbe noch gehaltene Taste holt ihn nicht gleich wieder heraus
		this.T.ton.zisch(0.04, 0.3);
		this.T.api.kurzTipp(!this.tasche ? 'Joint ausgemacht.' : 'Joint eingesteckt. ' + (g === 'pc' ? 'U: wieder rausholen.' : g === 'pad' ? 'Im Sitzen Touchpad/Ansicht halten: wieder rausholen.' : 'Im Sitzen mit dem Knopf „Joint“ wieder rausholen.'), 2800);
		return true;
	}
	holeRaus() {
		if (!(this.tasche > 0) || this.jl > 0 || this.baut || this.T.modus) return false;
		this.jl = this.tasche; this.tasche = 0; this.T.ton.zisch(0.04, 0.3); return true;
	}
	// Controller: Touchpad/Ansicht 1 s gehalten (main.js). true = gehört dem Joint, nicht „zurück zum Start“
	padLang() {
		const von = this.T.modus?.von;
		if (von?.hatJoint?.(this.T.modus)) { von.legeJointWeg(); this.ausgeloest = true; return true; }
		if (this.jl > 0 && !this.T.modus) { this.legeWeg(); return true; }
		return this.sitzt();
	}
	// sitzt man und hält Start: Bauset (main.js fragt, damit Touchpad-Halten dann nicht „zum Start“ springt)
	sitzt() { return !!this.lage() || !!this.T.modus?.von?.bausetWunsch; }
	zoomSperre() { return this.jl > 0; } // Steuerkreuz rechts zieht statt zu zoomen

	// ---------- jedes Bild (nach den Mitspielern) ----------
	update(dt) {
		const T = this.T, a = T.api, ich = a.ich;
		if (a.zustand() !== 'spiel') return;
		const t = T.zeit, lage = this.lage(), modus = T.modus;
		// Hinweis beim Hinsetzen
		if (lage && !this.lageVorher && !this.baut && !this.jl) a.kurzTipp(this.tasteText() + (this.tasche ? ': Joint wieder rausholen' : ': Joint bauen') + (this.tasche ? '' : lage.fahrer ? ' (am Steuer nur im Stand)' : ''), 2600);
		// U: weglegen bzw. wieder herausholen (auch der gemeinsame Joint der Hängematten)
		const u = !!a.tasten?.has('KeyU');
		if (u && !this.uWar) { if (modus?.von?.hatJoint?.(modus)) modus.von.legeJointWeg(); else if (!modus && !this.baut) { if (this.jl > 0) this.legeWeg(); else this.holeRaus(); } }
		this.uWar = u;
		this.lageVorher = lage;
		// Start per Halten (oder Wischen am Handy)
		const halten = this.startHalten();
		if (!this.baut && !this.jl) {
			if (halten || this.wisch) {
				this.haltT += dt;
				if ((this.haltT >= HALTEN || this.wisch) && !this.ausgeloest) {
					this.ausgeloest = true; this.wisch = false;
					if (modus?.von?.bausetWunsch) modus.von.bausetWunsch(modus);
					else if (this.holeRaus()) { /* der eingesteckte zuerst */ }
					else if (!lage) a.kurzTipp(modus ? 'Hier nicht.' : 'Erst hinsetzen: Bank, Auto, Wolke 7 …', 2000);
					else if (lage.fahrer && !lage.steht) a.kurzTipp('Am Steuer nur im Stand. Erst anhalten.', 2200);
					else this.starte();
				}
			} else { this.haltT = 0; this.ausgeloest = false; }
		} else if (!halten) { this.haltT = 0; this.ausgeloest = false; }
		// Bau
		if (this.baut) {
			if (!this.gast && !lage) this.abbrechen('Bau abgebrochen – aufgestanden.');
			else if (this.gast && !modus?.von?.bausetWunsch) this.abbrechen();
		}
		if (this.baut) {
			this.pause = !this.gast && lage?.fahrer && !lage.steht;
			if (!this.pause) { const i0 = schrittVon(this.p).i; this.p = Math.min(1, this.p + dt / DAUER); const i1 = schrittVon(this.p).i; if (i1 !== i0) this.klang(i1); }
			if (this.p >= 1) this.fertig();
		}
		// Ziehen am eigenen Joint (nicht in den Spielen der Talwiese/Wolke 7: die haben ihren eigenen)
		if (this.jl > 0 && !modus) {
			const z = this.ziehHalten() && !(lage?.fahrer && !lage.steht) && this.hust <= 0 && !this.ausgeloest;
			if (z && !this.zieht) { this.zieht = 1; this.ziehT = 0; T.ton.ziehen(ZIEH_MAX); }
			if (this.zieht) {
				this.ziehT += dt; this.jl = Math.max(0, this.jl - dt * ZUG_VERBRAUCH);
				if (!z || this.ziehT > ZIEH_MAX) { const zuViel = this.ziehT > ZIEH_MAX, d = this.ziehT; this.zieht = 0; setTimeout(() => this.ausatmen(ich.figur, d, zuViel, true), 450); }
			}
			if (this.jl <= 0.001 && !this.zieht) { this.jl = 0; a.kurzTipp('Aufgeraucht.', 1800); }
		} else if (this.zieht && modus) this.zieht = 0;
		this.hust = Math.max(0, this.hust - dt);
		this.zugArm += ((this.zieht ? 1 : 0) - this.zugArm) * Math.min(1, dt * 6);
		this.pose(dt);
		this.fremde(dt, t);
		if (performance.now() < this.rauchBis) this.rauch.update(dt);
		this.anzeige(lage);
	}
	klang(i) { const ton = this.T.ton; if (i === 1) ton.zisch(0.05, 3); else if (i === 3 || i === 5) ton.zisch(0.03, 0.8); else if (i === 6) ton.fang(true); }
	// meine Haltung (auch nach der Ego-Kamera noch einmal: am Steuer legt der Innenraum die Hände sonst wieder ans Lenkrad)
	pose() {
		const ich = this.ich, f = ich.figur; if (!f) return;
		if (this.baut && this.satz) {
			const [L, R] = zeigeSatz(this.satz, this.p, this.T.zeit);
			const sp = schoss(f, this.v, !!this.gast); this.satz.gruppe.position.copy(sp);
			if (this.satz.gruppe.parent !== f.gruppe) f.gruppe.add(this.satz.gruppe);
			f.greife([L.multiplyScalar(GR).add(sp), R.multiplyScalar(GR).add(sp)]);
		}
		// Joint in der Hand
		const j = this.handJoint, zeigen = this.jl > 0 && !this.T.modus && !this.baut;
		j.gruppe.visible = zeigen;
		if (zeigen) {
			const hand = P.rechteHand(f); if (j.gruppe.parent !== hand) hand.add(j.gruppe);
			j.gruppe.scale.set(1.8, 1.8, 1.8 * (0.45 + 0.55 * this.jl));
			j.setzeGlut(this.zieht ? 1 : 0.45 + 0.12 * Math.sin(this.T.zeit * 3));
			this.halte(j.gruppe, f, this.zugArm, this);
		} else if (this.hielt) { this.hielt = false; ruhe(f); }
	}
	nachKamera() { if (this.baut || this.jl > 0) this.pose(); }
	// am Steuer während der Fahrt bleibt die Hand am Lenkrad (Joint nur zwischen den Fingern), sonst gut sichtbar vor der Brust bzw. am Mund
	faehrt(f) { const pl = f.gruppe.userData.platz; if (!pl || !pl.endsWith(':0')) return false; const a = this.T.api.fz(+pl.split(':')[0]); return !!a && Math.abs(a.fahrt ?? a.tempo ?? 0) > 0.6; }
	halte(g, f, z, merk) {
		if (this.faehrt(f)) { if (merk.hielt) { merk.hielt = false; ruhe(f); } P.jointInHand(g, f); return; }
		P.jointHand(g, f, z); merk.hielt = true;
	}
	ausatmen(f, dauer, zuViel, ich) {
		const mund = new V3(); f.gruppe.updateWorldMatrix(true, false); f.augeLokal(mund, 0.12, 0.08); f.gruppe.localToWorld(mund);
		const dir = new V3(); if (ich) this.T.api.camera.getWorldDirection(dir); else f.gruppe.getWorldDirection(dir);
		dir.y = Math.max(dir.y, 0.1);
		this.rauch.stoss(mund, dir.multiplyScalar(zuViel ? 1.3 : 0.7), Math.round(5 + dauer * 4), zuViel ? 1.3 : 0.55 + dauer * 0.2);
		this.rauchBis = performance.now() + 9000;
		if (ich) { this.T.high?.zug(dauer, zuViel); if (zuViel) { this.T.ton.husten(); this.hust = 1.2; this.T.api.kurzTipp('Zu lange gezogen!', 1600); } else this.T.ton.ausatmen(); }
	}

	// ---------- Mitspieler: ihr Bau und ihr Joint ----------
	fremde(dt, t) {
		const T = this.T, gesehen = new Set();
		for (const s of T.api.andere.values()) {
			const tw = T.twVon(s); if (!tw || !s.figur) continue;
			const bs = Number.isFinite(tw.bs) ? klemme(tw.bs / 1000) : -1, jh = Array.isArray(tw.jh) && tw.jh.length >= 2 ? tw.jh : null;
			if (bs < 0 && !jh && !this.fremd.has(s.id)) continue;
			gesehen.add(s.id);
			let e = this.fremd.get(s.id); if (!e) { e = { satz: null, p: -1, bs: -1, joint: null, war: 0 }; this.fremd.set(s.id, e); }
			const f = s.figur;
			if (bs >= 0) {
				if (!e.satz) e.satz = baueSatz();
				if (bs !== e.bs) { e.bs = bs; if (Math.abs(e.p - bs) > 0.06 || e.p < 0) e.p = bs; }
				e.p = Math.min(Math.min(1, e.bs + 0.04), e.p + dt / DAUER); // zwischen den Meldungen weiterlaufen
				if (e.satz.gruppe.parent !== f.gruppe) f.gruppe.add(e.satz.gruppe);
				const [L, R] = zeigeSatz(e.satz, e.p, t), sp = schoss(f, this.v, Array.isArray(tw.fa) && tw.fa[0] === 2); e.satz.gruppe.position.copy(sp);
				f.greife([L.multiplyScalar(GR).add(sp), R.multiplyScalar(GR).add(sp)]);
				e.gebaut = true;
			} else if (e.satz?.gruppe.parent) { e.satz.gruppe.removeFromParent(); e.p = -1; e.bs = -1; if (e.gebaut) { ruhe(f); e.gebaut = false; } }
			// Joint in der Hand, Zug, Rauch
			const hat = !!jh && jh[0] > 0 && !(tw.hm !== undefined || tw.fa);
			if (hat && !e.joint) e.joint = M.baueJoint();
			if (e.joint) {
				e.joint.gruppe.visible = hat;
				if (!hat && e.hielt) { e.hielt = false; ruhe(f); }
				if (hat) {
					const hand = P.rechteHand(f); if (e.joint.gruppe.parent !== hand) hand.add(e.joint.gruppe);
					e.joint.gruppe.scale.set(1.8, 1.8, 1.8 * (0.45 + 0.55 * klemme(jh[0] / 100)));
					const zieht = jh[1] ? 1 : 0; e.arm = (e.arm || 0) + (zieht - (e.arm || 0)) * Math.min(1, dt * 6);
					e.joint.setzeGlut(zieht ? 1 : 0.25 + 0.1 * Math.sin(t * 3));
					this.halte(e.joint.gruppe, f, e.arm, e);
					if (e.war && !zieht) setTimeout(() => this.ausatmen(f, 1.5, false, false), 450);
					e.war = zieht;
				}
			}
		}
		for (const [id, e] of this.fremd) if (!gesehen.has(id)) { e.satz?.gruppe.removeFromParent(); e.joint?.gruppe.removeFromParent(); this.fremd.delete(id); }
	}

	// ---------- Mehrspieler ----------
	stand(s) {
		if (this.baut) s.bs = Math.round(this.p * 1000);
		if (this.jl > 0) s.jh = [Math.max(1, Math.round(this.jl * 100)), this.zieht ? 1 : 0];
	}

	// ---------- Anzeige: Fortschritt, Handy-Knopf ----------
	baueAnzeige() {
		const d = document.createElement('div');
		d.style.cssText = 'position:fixed;left:50%;top:14%;transform:translateX(-50%);min-width:220px;padding:6px 12px 8px;border-radius:9px;background:rgba(10,14,22,.72);color:#e8f4ff;font:600 13px/1.3 system-ui,sans-serif;pointer-events:none;z-index:30;display:none;text-align:center;border:1px solid rgba(140,230,140,.35)';
		d.innerHTML = '<div></div><div style="margin-top:5px;height:6px;border-radius:3px;background:rgba(255,255,255,.18);overflow:hidden"><div style="height:100%;width:0;background:#8fe07a"></div></div>';
		document.body.appendChild(d); this.anz = d;
		const k = document.createElement('button'); k.textContent = 'Bauset'; k.className = 'bausetKnopf';
		k.style.cssText = 'position:fixed;left:calc(18px + env(safe-area-inset-left));top:40%;width:min(78px,16vh);height:min(78px,16vh);padding:0;border-radius:50%;border:2px solid rgba(160,240,150,.8);background:rgba(20,40,24,.6);color:#fff;font:700 14px system-ui;touch-action:none;z-index:31;display:none';
		let y0 = 0;
		k.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.touchHalt = true; y0 = e.clientY; k.setPointerCapture?.(e.pointerId); });
		k.addEventListener('pointermove', e => { if (this.touchHalt && Math.abs(e.clientY - y0) > 32 && !this.jl && !this.baut) { this.wisch = true; y0 = e.clientY; } });
		const los = e => { e?.preventDefault?.(); this.touchHalt = false; };
		k.addEventListener('pointerup', los); k.addEventListener('pointercancel', los);
		document.body.appendChild(k); this.knopf = k;
		// Handy: zweiter, kleinerer Knopf mit Abstand daneben
		const g = document.createElement('button'); g.textContent = 'Weglegen'; g.className = 'bausetKnopf bausetWeg';
		g.style.cssText = 'position:fixed;left:calc(112px + env(safe-area-inset-left));top:calc(40% + min(7px,1vh));width:min(64px,14.5vh);height:min(64px,14.5vh);padding:0;border-radius:50%;border:2px solid rgba(255,255,255,.45);background:rgba(18,22,30,.6);color:#fff;font:600 11px system-ui;touch-action:none;z-index:31;display:none';
		g.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.legeWeg(); });
		document.body.appendChild(g); this.knopfWeg = g;
		// PC und Controller: kleine Zeile links unten, solange der Joint in der Hand ist
		const l = document.createElement('div'); l.className = 'bausetLeiste';
		l.style.cssText = 'position:fixed;left:12px;bottom:44px;padding:4px 9px;border-radius:8px;background:rgba(10,14,22,.6);color:#dfe8f2;font:500 13px/1.35 system-ui,sans-serif;pointer-events:none;z-index:12;display:none;white-space:nowrap';
		document.body.appendChild(l); this.leiste = l;
	}
	anzeige(lage) {
		const a = this.T.api, d = this.anz, [text, balken] = d.children;
		let zeile = '', w = -1;
		if (this.baut) { const { i } = schrittVon(this.p); zeile = 'Joint bauen: ' + SCHRITTE[i][0] + (this.pause ? ' – pausiert, erst anhalten' : ''); w = this.p; }
		else if (this.haltT > 0.12 && !this.jl && !this.ausgeloest && (lage || this.T.modus?.von?.bausetMoeglich?.(this.T.modus))) { zeile = 'Bauset … halten'; w = this.haltT / HALTEN; }
		if (w >= 0) { d.style.display = 'block'; if (text.textContent !== zeile) text.textContent = zeile; balken.firstChild.style.width = Math.round(klemme(w) * 100) + '%'; }
		else if (d.style.display !== 'none') d.style.display = 'none';
		// Handy-Knopf
		const k = this.knopf, zeigen = !!a.touch?.aktiv && a.zustand() === 'spiel' && (this.jl > 0 && !this.T.modus || (!this.baut && !this.jl && (!!lage || !!this.T.modus?.von?.bausetMoeglich?.(this.T.modus))));
		k.style.display = zeigen ? 'block' : 'none';
		if (zeigen) { const tx = this.jl > 0 ? 'Ziehen' : this.tasche && !this.T.modus ? 'Joint' : 'Bauset'; if (k.textContent !== tx) k.textContent = tx; }
		else this.touchHalt = false;
		const inHand = this.jl > 0 && !this.T.modus && a.zustand() === 'spiel';
		this.knopfWeg.style.display = zeigen && inHand ? 'block' : 'none';
		this.zeigeLeiste(inHand && this.geraet() !== 'handy', lage);
	}
	zeigeLeiste(an, lage) {
		const l = this.leiste; if (!an) { if (l.style.display !== 'none') l.style.display = 'none'; return; }
		const faehrt = lage?.fahrer && !lage.steht, b = t => '<b style="color:#fff">' + t + '</b>';
		const html = 'Joint: ' + (faehrt ? 'ziehen nur im Stand' : b(this.geraet() === 'pad' ? 'Steuerkreuz rechts' : 'J') + ' halten: ziehen') + ' · ' + b(this.geraet() === 'pad' ? 'Touchpad/Ansicht' : 'U') + (this.geraet() === 'pad' ? ' halten' : '') + ': weglegen';
		if (this.leisteTxt !== html) { this.leisteTxt = html; l.innerHTML = html; }
		if (l.style.display === 'none') { l.style.display = 'block'; this.leisteT = 0; }
		if (performance.now() > this.leisteT) { // über der Tastenleiste, wie hoch sie auch gerade ist
			this.leisteT = performance.now() + 500; let oben = innerHeight - 12;
			for (const id of ['hilfe', 'hilfePad']) { const r = document.getElementById(id)?.getBoundingClientRect(); if (r && r.height > 0) oben = Math.min(oben, r.top - 6); }
			l.style.bottom = Math.round(innerHeight - oben) + 'px';
		}
	}
}
