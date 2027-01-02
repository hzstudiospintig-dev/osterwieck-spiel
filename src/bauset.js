// Joint-Bauset (18.12.2026, Wunsch): Wer sitzt (Bank, Picknicktisch, Wartehäuschen, Bank auf Wolke 7, jeder Fahrzeugsitz außer Motorrad),
// baut sich auf dem Schoß einen Joint.
// Start: J gedrückt halten (1,5 s) · Handy: Knopf „Bauset“ 1,5 s halten ODER darauf hoch/runter wischen · Controller: Touchpad (PS) bzw.
// Ansicht-Taste (Xbox) 1,5 s halten (kurz drücken bleibt die Kamera-Stufe).
// Im Fahrzeug: Mitfahrer jederzeit. Am Steuer nur im Stand – die Hände gehören ans Lenkrad. Fährt der Fahrer los, ruht der Bau (Teile
// bleiben auf dem Schoß), steht er wieder, geht es weiter. Fahren wird nie gesperrt.
// Ablauf (18 s): Gras in den Grinder, grinden, Tip falten, Paper, Gras ins Paper, rollen, fertig → Joint in der rechten Hand.
// Mit Joint: J / Knopf „Ziehen“ / Steuerkreuz rechts halten = ziehen (länger als 3,2 s = Husten), danach Rauch am Mund. Nach ca. 8 Zügen aufgeraucht.
// Bewegung (02.01.2027, Wunsch: bessere Bau- und Rauch-Animation): Teile und Hände rechnet joint_bau.js, Haltung und Armweg talwiese/pose.js, Rauch und Faden rauch.js.
// Was man an einer Figur sieht, steckt in einem „Bild“ (this.mein bzw. je Mitspieler in this.fremd) – für alle derselbe Ablauf.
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
import { baueSatz, zeigeSatz, kopfNeig } from './joint_bau.js';
import { setzeRauchLicht } from './rauch.js';

const V3 = THREE.Vector3;
export const SCHRITTE = [['Gras in den Grinder', 3], ['Grinden', 3.5], ['Tip falten', 2], ['Paper', 2], ['Gras ins Paper', 3], ['Rollen', 3.5], ['Fertig', 1]];
const DAUER = SCHRITTE.reduce((s, x) => s + x[1], 0); // 18 s
const HALTEN = 1.5, ZIEH_MAX = 3.2, ZUG_VERBRAUCH = 1 / 17; // Rest je Sekunde Ziehen (ca. 8 Züge à 2 s)
const klemme = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), weich = t => t * t * (3 - 2 * t);
const stufe = (a, b, t) => weich(klemme((t - a) / (b - a)));

// Fortschritt p (0…1) → Schritt i und Anteil u darin
export function schrittVon(p) {
	let t = klemme(p) * DAUER;
	for (let i = 0; i < SCHRITTE.length; i++) { if (t <= SCHRITTE[i][1] || i === SCHRITTE.length - 1) return { i, u: klemme(t / SCHRITTE[i][1]) }; t -= SCHRITTE[i][1]; }
	return { i: SCHRITTE.length - 1, u: 1 };
}

// Schoß im Maß der Figur-Gruppe (Füße = 0, Blick = +Z): Hüfte bei 0,92 × Körpergröße/1,8
const bauWinkel = (w, seiten) => Math.max(w, Math.min(90, Math.atan(0.47 / seiten) * 360 / Math.PI)); // Hochformat: weiter, damit beide Hände ins Bild passen
// Die Ablage liegt auf den Oberschenkeln: Im Auto stehen die Knie höher als die Hüfte, dann liegt sie höher und etwas schräg (kipp). liegt (Hängematte): über dem Bauch vor der Brust
let kipp = 0;
function schoss(f, out, liegt = false) {
	const k = f.groesse / 1.8; kipp = 0; if (liegt) { kipp = BAU.liegt[2]; return out.set(0, BAU.liegt[0] * k, BAU.liegt[1] * k); }
	let a = -0.05; for (const b of f.gelenke?.beine || []) if (b.huefte.visible && b.huefte.rotation.x < -1) a = Math.max(a, Math.min(0.6, -b.huefte.rotation.x - Math.PI / 2));
	const t = Math.min(0.2, Math.max(0, a)), rand = e => Math.tan(Math.max(0, a)) * (BAU.z + e) - Math.sin(t) * e; kipp = -t;
	return out.set(0, (BAU.y + Math.max(rand(0.1), rand(-0.1))) * k, BAU.z * k);
}
// Hände wieder in die Ruhe (nach dem Bau): im Fahrzeug die Sitzhaltung, sonst seitliche Drehungen zurück (die Bank-Haltung setzt nur x)
function ruhe(f) {
	for (const a of f.gelenke?.arme || []) a.hand?.quaternion.identity();
	const pl = f.gruppe.userData.platz;
	if (pl) { f.sitze(true, pl.endsWith(':0')); return; }
	for (const a of f.gelenke?.arme || []) { a.schulter.rotation.y = 0; a.schulter.rotation.z = a.seite * 0.07; a.ellbogen.rotation.y = a.ellbogen.rotation.z = 0; }
}

// Ablage auf dem Schoß (Höhe, Abstand nach vorn) und Blick beim Bauen in der Ich-Ansicht: Augen über der Ablage (höher, weiter hinten), Blickpunkt, Bildwinkel
export const BAU = { y: 1.005, z: 0.27, auf: 0.38, zurueck: 0.11, blickY: 0.05, blickZ: 0.03, winkel: 50, liegt: [1.15, 0.28, 0.55] }; // liegt: Hängematte, Ablage schräg zum Gesicht wie ein angelehntes Buch (Höhe, Abstand, Neigung)
const bauZ = [0, 1].map(() => ({ p: new V3(), daumen: new V3(), hinten: new V3(), griff: null, aussen: 0.55 }));
const bP = new V3(), bZ = new V3(), bO = new V3(), bQ = new THREE.Quaternion(), bM = new THREE.Matrix4();
let bildNr = 0;
const neuesBild = () => ({ nr: bildNr++ * 1.7, f: null, satz: null, joint: null, faden: null, arm: 0, glut: 0.3, zieht: 0, aus: 0, kopf: 0, ein: 0, ab: 0, ausBis: 0, hielt: false, bau: false, p: 0, stand: -1, hat: false });

export class Bauset {
	constructor(T) {
		this.T = T; const a = T.api;
		this.p = -1;            // eigener Bau: Fortschritt 0…1, −1 = baut nicht
		this.gast = null;       // Bau für Wolke 7 (Hängematten): { fertig(), abbruch() }
		this.jl = 0;            // eigener Joint: Rest 0…1 (0 = keiner)
		this.tasche = 0;        // eingesteckter Rest 0…1
		this.uWar = false; this.leisteT = 0;
		this.zieht = 0; this.ziehT = 0; this.hust = 0;
		this.haltT = 0; this.ausgeloest = false; this.touchHalt = false; this.wisch = false;
		this.neigVorher = null; this.lageVorher = null; this.pause = false;
		this.mein = neuesBild(); // was man an meiner Figur sieht
		this.fremd = new Map(); // Kennung → Bild (dazu p, bs, war)
		this.rauch = M.baueRauch(96); a.scene.add(this.rauch.gruppe); this.dt = 0; this.bereit = false;
		this.v = new V3(); this.w = new V3();
		this.baueAnzeige();
	}
	get ich() { return this.T.api.ich; }
	get baut() { return this.p >= 0; }
	get handJoint() { return this.jointVon(this.mein); } // für die Prüfwerkzeuge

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
		if (this.neigVorher !== null) { a.kam.neig = this.neigVorher; this.neigVorher = null; }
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
		this.jl = 0; this.tasche = rest > 0.05 ? rest : 0; this.haltT = 0; this.ausgeloest = true; // ausgeloest: dieselbe noch gehaltene Taste holt ihn nicht gleich wieder heraus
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
		const t = T.zeit, lage = this.lage(), modus = T.modus; this.dt = dt;
		if (lage && !this.bereit) this.vorbereiten();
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
		this.pose(dt);
		this.fremde(dt, t);
		this.anzeige(lage);
	}
	klang(i) { const ton = this.T.ton; if (i === 1) ton.zisch(0.05, 3); else if (i === 3 || i === 5) ton.zisch(0.03, 0.8); else if (i === 6) ton.fang(true); }
	// Beim ersten Hinsetzen schon alles anlegen und übersetzen lassen, damit der Start des Baus nicht ruckelt
	vorbereiten() {
		this.bereit = true; const a = this.T.api, m = this.mein; this.ich.figur.handVor?.();
		if (!m.satz) m.satz = baueSatz(); zeigeSatz(m.satz, 0.65, 0); m.satz.gruppe.traverse(o => { o.frustumCulled = false; });
		try { a.renderer.compileAsync?.(m.satz.gruppe, a.camera, a.scene)?.catch?.(() => {}); } catch { /* dann eben beim ersten Zeichnen */ }
	}

	// ---------- Ein Bild: Bau auf dem Schoß ----------
	// p = Fortschritt, liegt = in der Hängematte, kopf = Kopf neigen (nicht in der eigenen Ich-Ansicht)
	bauBild(m, f, p, liegt, kopf) {
		const H = zeigeSatz(m.satz ||= baueSatz(), p, this.T.zeit), g = m.satz.gruppe; if (g.parent !== f.gruppe) { f.gruppe.add(g); m.ein = m.hielt ? 1 : 0; }
		m.ein = Math.min(1, m.ein + this.dt / 0.3); m.ab = 0; m.p = p; schoss(f, g.position, liegt); g.rotation.x = kipp; g.scale.setScalar(1); g.updateMatrix();
		H.forEach((h, i) => { const z = bauZ[i]; z.p.copy(h.p).applyMatrix4(g.matrix); z.daumen.copy(h.daumen).applyQuaternion(g.quaternion); z.hinten.copy(h.hinten).applyQuaternion(g.quaternion); z.griff = h.griff; });
		const e = weich(m.ein); g.scale.setScalar(Math.max(0.01, e)); g.position.y -= 0.1 * (1 - e); // wird hervorgeholt
		P.vorArme(f); f.greifeRad(bauZ); f.handPose(1, H[0].pose, 300); f.handPose(-1, H[1].pose, 300); P.weicheArme(f, 'bau', 0.45);
		m.mitte = (m.mitte || new V3()).copy(bauZ[0].p).add(bauZ[1].p).multiplyScalar(0.5); // dorthin schaut die Ich-Ansicht
		if (p > 0.94) { const h = f.gelenke.arme.find(a => a.seite < 0)?.hand, j = m.satz.joint.gruppe; if (h) { h.updateWorldMatrix(true, false); j.updateWorldMatrix(true, false); m.sitz = (m.sitz || new THREE.Matrix4()).copy(h.matrixWorld).invert().multiply(j.matrixWorld); } } // so lag er zuletzt in der Hand
		if (kopf) { m.kopf = 0.4 * kopfNeig(p); f.gelenke.kopf.rotation.x = m.kopf; }
		m.hielt = true; m.bau = true;
	}
	// Bau vorbei: Tablett wird weggesteckt; war er fertig, bleibt der Joint in der rechten Hand und rutscht zwischen die Finger
	bauEnde(m, f, fertig) {
		if (!m.bau) return; m.bau = false; m.ab = fertig ? 1 : 0; const s = m.satz; if (!fertig) { s.gruppe.removeFromParent(); return; }
		const arm = f.gelenke.arme.find(a => a.seite < 0); if (!arm?.hand) return;
		if (!m.sitz) return; const r = m.sitz, v = { p: new V3(), q: new THREE.Quaternion(), t0: performance.now() }; r.decompose(v.p, v.q, new V3()); this.jointVon(m).gruppe.userData.von = v;
	}
	jointVon(m) { if (!m.joint) { m.joint = M.baueJoint(); m.joint.gruppe.visible = false; m.faden = M.baueFaden(); this.T.api.scene.add(m.faden.netz); } return m.joint; }
	// ---------- Ein Bild: Joint in der Hand ----------
	// rest 0…1, zieht 0/1, auge = Kamera in der eigenen Ich-Ansicht
	handBild(m, f, rest, zieht, dt, auge, kopf) {
		const j = this.jointVon(m), g = j.gruppe, hand = P.rechteHand(f), t = this.T.zeit; if (g.parent !== hand) hand.add(g); g.visible = true;
		m.arm = klemme(m.arm + (zieht ? dt : -dt) / 0.5); const brennt = zieht ? stufe(0.8, 1, m.arm) : 0, soll = 0.3 + 0.04 * Math.sin(t * 2.3 + m.nr) + 0.66 * brennt * (0.9 + 0.1 * Math.sin(t * 11));
		m.glut += (soll - m.glut) * Math.min(1, dt * (soll > m.glut ? 5 : 1.6)); j.setzeGlut(m.glut); m.zieht = brennt; // glüht beim Zug auf und danach langsam ab
		g.scale.set(P.JOINT_SKALA, P.JOINT_SKALA, P.JOINT_SKALA * (0.45 + 0.55 * rest));
		if (kopf) { m.aus = Math.max(0, m.aus - dt); const z = 0.07 * brennt - 0.2 * stufe(0, 0.35, m.aus) * stufe(1.3, 0.9, m.aus); m.kopf += (z - m.kopf) * Math.min(1, dt * 7); f.gelenke.kopf.rotation.x = m.kopf; }
		if (this.faehrt(f)) { if (m.hielt) { m.hielt = false; this.loslassen(m, f); } this.ausklang(m, f); P.jointInHand(g, f); return; } // am Steuer während der Fahrt bleibt die Hand am Lenkrad
		P.jointHand(g, f, m.arm, auge, false, f.gruppe.userData.platz || (m === this.mein ? this.ich.bank : m.sitzt) ? 'sitz' : 'steh'); m.hielt = true;
	}
	// Hände lösen sich: noch 0,4 s weich in die Grundhaltung
	loslassen(m, f) { m.hielt = false; m.ausBis = performance.now() + 420; ruhe(f); if (m.kopf) { m.kopf = 0; f.gelenke.kopf.rotation.x = 0; } }
	ausklang(m, f) {
		if (performance.now() >= m.ausBis) return; const pl = f.gruppe.userData.platz, a = pl?.endsWith(':0') ? this.T.api.fz(+pl.split(':')[0]) : null;
		if (!(a && (a.istMoto || a.modell?.handgriffe))) ruhe(f); // Lenker und Knüppel greift main.js jedes Bild neu
		P.weicheArme(f, 'ruhe', 0.4);
	}
	// Tablett wegstecken
	raeumeAb(m, dt) { if (m.ab <= 0 || !m.satz) return; m.ab -= dt / 0.4; const g = m.satz.gruppe, e = weich(klemme(m.ab)); m.satz.joint.gruppe.visible = false; if (m.ab <= 0) { g.removeFromParent(); return; } g.scale.setScalar(Math.max(0.01, e)); g.position.y -= dt * 0.3; g.position.z -= dt * 0.25; }

	// ---------- meine Haltung ----------
	pose(dt) {
		const f = this.ich.figur, m = this.mein; if (!f) return; if (m.f !== f) { m.f = f; m.satz?.gruppe.removeFromParent(); m.hielt = m.bau = false; }
		const auge = this.meinAuge();
		if (this.baut) this.bauBild(m, f, this.p, !!this.gast, !auge); else if (m.bau) this.bauEnde(m, f, m.p > 0.99);
		this.raeumeAb(m, dt);
		if (this.jl > 0 && !this.T.modus && !this.baut) { this.handBild(m, f, this.jl, this.zieht, dt, auge, !auge); if (this.zuFussEgo()) m.joint.gruppe.visible = false; } // zu Fuß in der Ich-Ansicht hält ihn die gezeichnete Hand (ego_haende.js)
		else if (!this.baut) { if (m.joint) { m.joint.gruppe.visible = false; m.arm = 0; } if (m.hielt) this.loslassen(m, f); this.ausklang(m, f); }
	}
	// Ich-Ansicht zu Fuß: ego_haende.js hält einen eigenen Joint in der gezeichneten Hand
	egoJoint() {
		if (!(this.jl > 0) || this.T.modus || this.baut) return null; const m = this.mein; this.jEgo ||= M.baueJoint(); this.jEgo.setzeGlut(m.glut); return { joint: this.jEgo, z: m.arm, rest: this.jl };
	}
	zuFussEgo() { const a = this.T.api; return a.kam.ego && a.ich.imAuto < 0 && !a.ich.bank; }
	// Ich-Ansicht im Fahrzeug oder auf der Bank: die Kamera ist das Auge (sie sitzt dort höher oder tiefer als der Kopf der Figur)
	meinAuge() { const a = this.T.api; return a.kam.ego && (a.ich.imAuto >= 0 || a.ich.bank) ? a.camera : null; }
	// nach der Ego-Kamera noch einmal: Am Steuer legt der Innenraum die Hände sonst wieder ans Lenkrad. Danach Faden und Rauch, wenn Kamera und Hände stehen
	nachKamera() {
		const T = this.T, a = T.api, dt = this.dt, f = this.ich.figur, m = this.mein; this.dt = 0;
		if (f && (this.baut || (this.jl > 0 && !T.modus))) this.pose(0); else if (f && a.kam.ego && a.ich.imAuto >= 0 && performance.now() < m.ausBis) P.weicheArme(f, 'ruhe', 0.4);
		this.dt = dt; if (!dt) return; this.bauBlick(dt);
		const hand = this.jl > 0 && !T.modus && !this.baut; this.fadenBild(m, f, hand, dt, hand && a.ich.imAuto < 0 && !a.ich.bank && a.kam.ego ? this.egoGlut?.() : null, !!a.ich.bank);
		for (const e of this.fremd.values()) if (e.f) this.fadenBild(e, e.f, e.hat, dt, null, e.sitzt);
		if (a.sonne && a.himmelLicht) setzeRauchLicht(a.himmelLicht, a.sonne);
		this.rauch.update(dt);
	}
	// Ich-Ansicht beim Bauen: über die Ablage beugen (weich hin und zurück), damit Hände und Teile das Bild füllen und das Lenkrad am Rand bleibt
	bauBlick(dt) {
		const a = this.T.api, c = a.camera, f = this.ich.figur, will = f && a.kam.ego && this.baut; this.beuge = klemme((this.beuge || 0) + (will ? dt / 0.6 : -dt / 0.45)); if (!a.kam.ego) this.beuge = 0;
		if (this.baut) this.beugeLiegt = !!this.gast; if (this.beuge <= 0 || !f) return; const w = weich(this.beuge), k = f.groesse / 1.8, s = schoss(f, this.v), g = f.gruppe; g.updateWorldMatrix(true, false);
		if (this.beugeLiegt) { // Hängematte: Kopf bleibt liegen, schaut nur näher auf die Hände
			const t = this.mein.satz?.gruppe; if (!t) return; schoss(f, bZ, true).applyMatrix4(g.matrixWorld); if (this.mein.mitte && this.baut) { bO.copy(this.mein.mitte).applyMatrix4(g.matrixWorld); const weg = bO.distanceTo(bZ); this.leck = (this.leck || 0) + (0.3 + 0.55 * stufe(0.16, 0.28, weg) - (this.leck || 0)) * Math.min(1, dt * 9); bZ.lerp(bO, this.leck); }
			bP.copy(c.position).lerp(bZ, 0.12); bM.lookAt(bP, bZ, bO.set(0, 1, 0)); bQ.setFromRotationMatrix(bM); c.position.lerp(bP, w); c.quaternion.slerp(bQ, w); c.fov += (bauWinkel(44, c.aspect) - c.fov) * w; c.updateProjectionMatrix(); c.updateMatrixWorld(true); return;
		}
		const mi = this.mein.mitte, hoch = this.baut && mi ? stufe(0.13, 0.27, (mi.y - s.y) / k) : 0; this.leck = (this.leck || 0) + (hoch - (this.leck || 0)) * Math.min(1, dt * 9); // beim Anlecken gehen die Hände zum Mund: Blick geht mit
		bP.set(0, s.y + (BAU.auf + 0.03 * this.leck) * k, s.z - (BAU.zurueck + 0.05 * this.leck) * k).applyMatrix4(g.matrixWorld); bZ.set(0, s.y + BAU.blickY * k, s.z + BAU.blickZ * k); if (mi) bZ.lerp(mi, this.leck * 0.92); bZ.applyMatrix4(g.matrixWorld); bO.set(0, 0.5, 1).transformDirection(g.matrixWorld);
		bM.lookAt(bP, bZ, bO); bQ.setFromRotationMatrix(bM); c.position.lerp(bP, w); c.quaternion.slerp(bQ, w); c.fov += (bauWinkel(BAU.winkel, c.aspect) - c.fov) * w; c.updateProjectionMatrix(); c.updateMatrixWorld(true);
	}
	fadenBild(m, f, an, dt, ort, sitzt) {
		if (!m.faden) return; const kam = this.T.api.camera;
		if (an && !ort) { const g = m.joint.gruppe; if (!f.gruppe.visible) an = false; else { g.updateWorldMatrix(true, false); ort = g.localToWorld(this.v.set(...m.joint.glutOrt)); } }
		if (!an || ort.distanceToSquared(kam.position) > 900) { m.faden.update(dt, null, kam); return; }
		m.faden.update(dt, ort, kam, this.raumVon(m, f, sitzt, dt), 0.35 + 0.75 * m.glut * (1 - 0.75 * m.zieht));
	}
	// Raum, in dem der Rauch bleibt: das Fahrzeug; im fahrenden Zug wandert ein gedachter Raum mit der sitzenden Figur mit; sonst null (Welt)
	raumVon(m, f, sitzt, dt) {
		const p = f.gruppe.userData.platz; if (p) { const a = this.T.api.fz(+p.split(':')[0]); return a && !a.istMoto ? a.gruppe : null; }
		if (!sitzt) { m.mitT = 0; m.mitVor = null; return null; }
		const o = f.gruppe.position; if (m.mitVor && dt > 0 && m.mitVor.distanceTo(o) / dt > 1.5 && m.mitVor.distanceTo(o) < 5) { m.mitT = 4; m.mit ||= new THREE.Object3D(); } (m.mitVor ||= new V3()).copy(o);
		if (!(m.mitT > 0)) return null; m.mitT -= dt; m.mit.position.copy(o); m.mit.updateMatrixWorld(); return m.mit;
	}
	// am Steuer während der Fahrt bleibt die Hand am Lenkrad (Joint nur zwischen den Fingern), sonst gut sichtbar vor der Brust bzw. am Mund
	faehrt(f) { const pl = f.gruppe.userData.platz; if (!pl || !pl.endsWith(':0')) return false; const a = this.T.api.fz(+pl.split(':')[0]); return !!a && Math.abs(a.fahrt ?? a.tempo ?? 0) > 0.6; }
	ausatmen(f, dauer, zuViel, ich, m = this.mein, sitzt = !!this.ich.bank) {
		const cam = this.T.api.camera, ego = ich && this.T.api.kam.ego, re = new V3(), deck = ego ? 0.75 : 1, kraft = zuViel ? 1.35 : 0.6 + Math.min(0.5, dauer * 0.2), raum = this.raumVon(m, f, sitzt, 0); m.aus = 1.3;
		// Quelle = Mund, jedes Bild neu: Der Atem folgt dem Kopf (Ich-Ansicht: dem Blick)
		const quelle = (ort, dir) => {
			if (!f.gruppe.parent) return false; if (ego) { cam.getWorldDirection(dir); ort.copy(cam.position).addScaledVector(dir, 0.06); ort.y -= 0.095; re.crossVectors(dir, cam.up).normalize(); dir.addScaledVector(re, -0.2); dir.y -= 0.1; return true; } // etwas nach links unten: die Sicht nach vorn bleibt frei
			f.gruppe.updateWorldMatrix(true, false); f.augeLokal(ort, 0.02, 0.09); f.gruppe.localToWorld(ort); f.gruppe.getWorldDirection(dir); dir.y += 0.14; return true;
		};
		if (zuViel) for (const [w, d] of [[0, 0.22], [0.38, 0.2], [0.75, 0.5]]) this.rauch.ausatmen(quelle, { dauer: d, staerke: kraft, raum, warte: w, deck }); // Husten: drei Stöße
		else this.rauch.ausatmen(quelle, { dauer: 0.75 + Math.min(0.7, dauer * 0.25), staerke: kraft, raum, deck });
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
			let e = this.fremd.get(s.id); if (!e) { e = Object.assign(neuesBild(), { p: -1, bs: -1, war: 0 }); this.fremd.set(s.id, e); }
			const f = s.figur; if (e.f !== f) { e.f = f; e.satz?.gruppe.removeFromParent(); e.hielt = e.bau = false; } e.sitzt = !!s.bank;
			if (bs >= 0) {
				if (bs !== e.bs) { e.bs = bs; if (Math.abs(e.stand - bs) > 0.06 || !(e.stand >= 0)) e.stand = bs; }
				e.stand = Math.min(Math.min(1, e.bs + 0.04), e.stand + dt / DAUER); // zwischen den Meldungen weiterlaufen
				this.bauBild(e, f, e.stand, Array.isArray(tw.fa) && tw.fa[0] === 2, true);
			} else if (e.bau) { this.bauEnde(e, f, e.stand > 0.95); e.stand = -1; e.bs = -1; }
			this.raeumeAb(e, dt);
			// Joint in der Hand, Zug, Rauch
			e.hat = bs < 0 && !!jh && jh[0] > 0 && !(tw.hm !== undefined || tw.fa);
			if (e.hat) {
				const zieht = jh[1] ? 1 : 0; this.handBild(e, f, klemme(jh[0] / 100), zieht, dt, null, true);
				if (zieht) e.zugT = (e.zugT || 0) + dt; else if (e.war) { const d = Math.min(3.2, e.zugT || 1.5); e.zugT = 0; setTimeout(() => this.ausatmen(f, d, d > 3.1, false, e, e.sitzt), 450); }
				e.war = zieht;
			} else if (bs < 0) { if (e.joint) { e.joint.gruppe.visible = false; e.arm = 0; } if (e.hielt) this.loslassen(e, f); this.ausklang(e, f); }
		}
		for (const [id, e] of this.fremd) if (!gesehen.has(id)) { e.satz?.gruppe.removeFromParent(); e.joint?.gruppe.removeFromParent(); e.faden?.weg(); this.fremd.delete(id); }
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
