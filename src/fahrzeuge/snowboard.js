// Snowboard (30.12.2026, Wunsch: „vom Brocken eine geile Snowboard-Strecke bis nach Ilsenburg … bergauf Board auf die Schulter, kurze Bergstücke hochlaufen“).
// Das Board ist kein Fahrzeug mit Sitzen, sondern ein Modus der Figur (wie Hoverbike und Fallschirm hängt es als Teil an der Talwiese: Modus, Kamera, E/Y, Leertaste):
//   0 aus · 1 tragen (Board auf der Schulter, normales Laufen von main.js, E = anschnallen) · 2 fahren (Modus der Talwiese) · 3 Sturz (Rutschen, dann Aufstehen)
// Fahrphysik: Hangabtrieb aus dem echten Gelände (welt.hoehe), Gleitreibung je Schneelage (schneeLage: Wetter, Höhenschnee, Schneeband der Strecke), Kanten:
//   Kurvenradius aus Tempo und Seitenhalt, Querstellen/Bremsen als Rutschen mit Tempoverlust, Anschieben, Hocke (windschnittig) ab 7 m/s, Ollie, Sprünge mit
//   Drehungen (A/D in der Luft) und Grab (Shift/L3), saubere oder verpatzte Landung (zu schräg gelandet, zu hart, Hindernis → Sturz), Hindernisse (Bäume, Steinblöcke).
//   Auf Gras, Matsch, Asphalt bremst es stark (Reibung 0,4–0,7 statt 0,03).
// Mehrspieler: Feld sb im Talwiese-Stand [Zustand, Farbe, Switch, Kante, Kurs, Drehung, Grab, Tempo, Regular]; Mitspieler zeigen Board, Haltung, Spray und Spur.
// Sichtbares: Schneespray (ein Punkte-Pool), Spur im Schnee (ein Ringpuffer, 1 Zeichenaufruf), Fahrgeräusch (Web Audio: Gleiten, Kante, Wind), Anzeige oben.
import * as THREE from 'three';
import { Strecke, StreckeWelt, baueBrett, BRETT_FARBEN } from '../skistrecke.js';
import { schneeLage, WINTER } from '../schnee.js';
import { TON, ausgang } from '../ton.js';
import { rauschQuelle, filter, pegel, klemme, weich, stoss, bumms } from '../ton_basis.js';

const G = 9.81, H0 = 118.53, V3 = THREE.Vector3;
const winkel = a => Math.atan2(Math.sin(a), Math.cos(a));
const BARE_MU = { 0: 0.45, 1: 0.62, 2: 0.7, 3: 0.66, 4: 0.5, 5: 0.46, 6: 0.6, 7: 0.42, 8: 0.55, 9: 0.45 }; // Reibung ohne Schnee je Belag (untergrund.js)
const STRASSE = new Set([1, 2, 3, 6]);
const P = { // Abstimmung (aus dem Testlauf, siehe Bericht)
	c: 0.0011, cHocke: 0.0007, muPiste: 0.015, muSchnee: 0.028, muTief: 0.04, anschub: 3.0, anschubBis: 8.5, vMax: 34, kurveMax: 2.7, bremseWinkel: 5.0, sprungOllie: 3.7,
};
const _a = new V3(), _b = new V3(), _c = new V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _e = new THREE.Euler();
const ACHSE_Z = new V3(0, 0, 1), ACHSE_Y = new V3(0, 1, 0);

export class Snowboard {
	// api: { scene, camera, ich, kam, grund, welt(): Welt, steuer(), kurzTipp, andere, talwiese, renderer, rumms(stärke) }
	constructor(api) {
		this.api = api; this.zust = 0; this.farbe = +(localStorage.getItem('sbFarbe') || 0) % BRETT_FARBEN.length; this.reg = localStorage.getItem('sbReg') !== 'goofy';
		this.sw = false; this.psi = 0; this.kante = 0; this.vx = 0; this.vz = 0; this.vy = 0; this.vyB = 0; this.luft = false; this.luftT = 0; this.luftSeit = 0;
		this.spin = 0; this.spinV = 0; this.grab = false; this.grabT = 0; this.punkte = 0; this.sturzT = 0; this.sturzV = 0; this.hocke = 0; this.rueck = false; this.rauh = 0;
		this.abhebe = 0; this.ton = null; this.lage = 0; this.mu = 0.04; this.griff = 9; this.band = 0; this.belag = 7; this.nick = 0; this.roll = 0; this.slip = 0; this.tempo = 0;
		this.fov = 62; this.wackel = new V3(); this.kamRoll = 0; this.zeit = 0; this.test = null; this.pilotAn = false;
		this.strecke = null; this.sw3 = null; this.lauf = null; this.msg = ''; this.msgT = 0; this.tippT = {}; this.festeN = 0; this.fremd = new Map();
		this.brett = baueBrett(this.farbe); this.brett.visible = false; api.scene.add(this.brett);
		this.kopf = new V3(); this.n = new V3(0, 1, 0); this.f = new V3(0, 0, 1);
		this.baueFx(); this.baueHud();
		this.laden = this.lade();
	}
	get aktiv() { return this.zust >= 2; }
	get welt() { return this.api.welt(); }
	async lade() {
		try {
			const r = await fetch('daten/skistrecke.json'); if (!r.ok) throw new Error('keine Streckendaten');
			this.strecke = new Strecke(await r.json());
			this.sw3 = new StreckeWelt({ scene: this.api.scene, welt: this.welt }, this.strecke);
			this.api.orte?.(this.strecke);
		} catch (e) { console.warn('Snowboard-Strecke nicht geladen:', e); }
	}
	// ---------- Angebot, Ein- und Ausstieg ----------
	angebot(p) {
		const S = this.strecke, W = this.sw3; if (!S || !W) return null;
		let best = null; const nimm = a => { if (!best || a.abstand < best.abstand) best = a; };
		for (const h of W.shuttle) { const d = Math.hypot(p.x - h.x, p.z - h.z); if (d < 6) nimm({ abstand: d, text: 'Brocken-Shuttle: mit der Pistenraupe zum Gipfel (E)', tue: () => this.shuttle(h) }); }
		const dS = Math.hypot(p.x - W.stand.x, p.z - W.stand.z);
		if (this.zust === 0) { const i = W.naechstesBrett(p.x, p.z, 3.2); if (i >= 0) nimm({ abstand: dS * 0.6, text: 'Snowboard nehmen: ' + BRETT_FARBEN[i].name, tue: () => this.nehmen(i) }); }
		else if (this.zust === 1) {
			if (dS < 3.6) nimm({ abstand: dS * 0.6, text: 'Board zurück an den Ständer stellen', tue: () => this.ablegen() });
			nimm({ abstand: 4, text: 'Board anschnallen und fahren', tue: () => this.anschnallen() });
		}
		return best;
	}
	nehmen(i) { this.farbe = i; localStorage.setItem('sbFarbe', i); this.zust = 1; this.baueBrettNeu(); this.api.kurzTipp('Board genommen (' + BRETT_FARBEN[i].name + '). Anschnallen: E – Abfahrt zum Startbogen nach unten.', 3800); }
	ablegen() { this.zust = 0; this.brett.visible = false; this.lauf = null; this.api.kurzTipp('Board abgestellt.', 1500); }
	baueBrettNeu() { const v = this.brett.visible; this.brett.removeFromParent(); this.brett = baueBrett(this.farbe); this.brett.visible = v; this.api.scene.add(this.brett); }
	anschnallen() {
		const { ich, kam, talwiese } = this.api; if (this.zust !== 1) return;
		this.zust = 2; this.psi = ich.blick; this.vx = this.vz = 0; this.vy = 0; this.vyB = 0; this.luft = false; this.kante = 0; this.spin = 0; this.sturzT = 0; this.rauh = 0;
		ich.vy = 0; ich.amBoden = true; ich.tempo = 0; this.brett.removeFromParent(); this.api.scene.add(this.brett); this.brett.visible = true;
		kam.gier = this.psi; this.lagAnbringen(); talwiese.setzeModus({ art: 'snowboard', von: this });
		this.api.kurzTipp('Angeschnallt. A/D lenken · W anschieben/Hocke · S bremsen · Leertaste Ollie · E abschnallen', 3500);
	}
	abschnallen(hart = false) { const T = this.api.talwiese; if (T.modus?.von === this) T.beende(hart); else this.verlassen(null, hart); }
	// Talwiese ruft das beim Beenden des Modus: weich (E) = Board in die Hand, hart (Auto, Versetzen) = Board weg
	verlassen(m, hart) {
		const { ich } = this.api, fg = ich.figur.gruppe;
		fg.quaternion.identity(); fg.rotation.order = 'YXZ'; fg.rotation.set(0, ich.blick, 0); ich.figur.haltung?.(0, 0, 0); ich.figur.bewege?.(0.016, 0);
		this.luft = false; this.sturzT = 0; this.vx = this.vz = 0; ich.tempo = 0; ich.vy = 0; ich.amBoden = true; this.aus3 = 0;
		this.zust = hart ? 0 : 1; this.lauf = null; this.festeN = 0; if (hart) this.brett.visible = false;
		else { this.brett.visible = true; } this.api.kam.zoom = this.api.kam.zoom || 1;
	}
	// Versetzen (main.js) – Fahrt endet, Board bleibt in der Hand
	abbrechen() { if (this.zust >= 2) this.abschnallen(false); this.lauf = null; }
	einAus(m) { if (this.zust === 3) { if (this.sturzT > 0.7) this.aufstehen(); return; } this.abschnallen(false); this.api.kurzTipp('Abgeschnallt: Board auf der Schulter. E: wieder anschnallen', 2600); }
	springe(m) {
		if (this.zust === 3) { if (this.sturzT > 0.7) this.aufstehen(); return true; }
		if (!this.luft && this.zust === 2) this.ollie();
		return true;
	}
	aufstehen() { this.zust = 2; this.sturzT = 0; this.psi = Math.atan2(-this.n.x, -this.n.z); this.vx *= 0.3; this.vz *= 0.3; this.kante = 0; this.api.kam.gier = this.psi; this.rauh = 0; }
	shuttle(h) {
		const T = this.api.talwiese, { ich, kam } = this.api, W = this.sw3, S = this.strecke;
		if (this.zust >= 2) this.abschnallen(false);
		this.api.kurzTipp('Brocken-Shuttle: Pistenraupe fährt zum Gipfel …', 2400);
		T.blende(true, 0.7, () => {
			const x = W.stand.x + Math.cos(W.stand.dir) * 3.2 - Math.sin(W.stand.dir) * 3.0, z = W.stand.z - Math.sin(W.stand.dir) * 3.2 - Math.cos(W.stand.dir) * 3.0;
			ich.pos.set(x, this.welt.hoehe(x, z) + 0.3, z); ich.vy = 0; ich.blick = Math.atan2(S.start.x - x, S.start.z - z); kam.gier = ich.blick; this.lauf = null;
			setTimeout(() => T.blende(false, 0.8), 1200);
			this.api.kurzTipp('Gipfel, 1141 m. Brett vom Ständer nehmen (E), dann nach Norden zum Startbogen.', 4200);
		});
	}
	ollie() {
		if (this.luft) return; const v = Math.hypot(this.vx, this.vz);
		this.luft = true; this.luftSeit = 0; this.spin = 0; this.spinV = 0; this.grabT = 0; this.vy = Math.max(this.vyB, 0) * 0.3 + P.sprungOllie + Math.min(2.2, v * 0.07); this.ollieZeit = this.zeit; this.start0 = { x: this.api.ich.pos.x, z: this.api.ich.pos.z, y: this.api.ich.pos.y };
	}
	// ---------- Hinweise am Rand ----------
	tipp(m, geraet) {
		if (this.zust === 3) return (geraet === 'pad' ? 'A/Y' : 'Leertaste/E') + ': aufstehen';
		if (geraet === 'pad') return 'Stick: lenken · RT: anschieben/Hocke · LT: bremsen · A: Ollie · L3/LB: Grab (in der Luft) · Y: abschnallen';
		if (geraet === 'handy') return this.zust === 3 ? 'Aufstehen: Knopf' : 'Knüppel: lenken · nach hinten: bremsen · Ollie · Grab in der Luft';
		return 'A/D: lenken · W: anschieben/Hocke · S: bremsen · Leertaste: Ollie · Shift: Grab · A/D in der Luft: drehen · E: abschnallen';
	}
	// Touch-Knöpfe beschriften (main.js ruft das nach touch.zeige): Fahren = Abschnallen/Ollie/Grab/Bremse, getragen = Anschnallen, am Ständer = Board nehmen
	touchSetze(el) {
		const set = (id, t) => { const e = el(id); if (e && e.textContent !== t) e.textContent = t; }, fahren = this.zust >= 2;
		if (fahren) {
			set('tEin', this.zust === 3 ? 'Aufstehen' : 'Abschnallen'); set('tRennen', 'Grab'); set('tSpring', this.zust === 3 ? 'Aufstehen' : 'Ollie'); 
			el('tEin').classList.remove('matt'); el('tHocke').hidden = el('tLiege').hidden = true; el('tBremse').hidden = true; // Bremsen: Knüppel nach hinten (der Bremse-Knopf läge über „Grab“) el('tHand').hidden = true; this.touchAn = true;
		} else {
			if (this.touchAn) { this.touchAn = false; set('tRennen', 'Sprint'); set('tSpring', 'Springen'); el('tBremse').hidden = true; }
			const a = this.sw3 ? this.angebot(this.api.ich.pos) : null;
			if (a) { set('tEin', /anschnallen/.test(a.text) ? 'Anschnallen' : /Ständer/.test(a.text) ? 'Board ablegen' : /Shuttle/.test(a.text) ? 'Zum Gipfel' : 'Board nehmen'); el('tEin').classList.remove('matt'); }
		}
	}
	// ---------- Kamera ----------
	kamZiel(m) { return { ziel: _a.set(this.api.ich.pos.x, this.api.ich.pos.y + (this.zust === 3 ? 0.7 : 1.1), this.api.ich.pos.z).clone(), abstand: 5.8 + Math.min(1.6, this.tempo * 0.04) }; }
	ego(m, auge, dt) { const f = this.api.ich.figur; f.kopfAus(true); f.gruppe.visible = true; auge.copy(this.kopf).addScaledVector(this.f, 0.12); return true; }
	// ---------- Schritt: jedes Bild im Modus ----------
	steuere(dt, jetzt) {
		const A = this.api; let st = this.test || A.steuer();
		if (this.pilotAn) st = this.pilot(dt, st);
		let n = Math.max(1, Math.ceil(dt / 0.0167)); const h = dt / n;
		for (let k = 0; k < n; k++) this.schritt(h, st);
		this.nachFrame(dt, st);
	}
	// Ort und Neigung des Geländes unter (x, z): gibt { y (Fläche), nx, ny, nz, gx, gz (Höhe je m), belag }
	gelaende(x, z, yHint) {
		const W = this.welt, S = this.strecke, kick = S && S.kicker.length, gb = this.api.grund.boden(x, z, yHint + 0.9 + (kick ? 1.2 : 0), 60), d = 1.1;
		let gx = (W.hoehe(x + d, z) - W.hoehe(x - d, z)) / (2 * d), gz = (W.hoehe(x, z + d) - W.hoehe(x, z - d)) / (2 * d), kh = 0;
		if (kick) { kh = S.kickerH(x, z); if (kh > 0 || S.kickerH(x + d, z) > 0 || S.kickerH(x - d, z) > 0 || S.kickerH(x, z + d) > 0 || S.kickerH(x, z - d) > 0) { gx += (S.kickerH(x + d, z) - S.kickerH(x - d, z)) / (2 * d); gz += (S.kickerH(x, z + d) - S.kickerH(x, z - d)) / (2 * d); } } // Kicker (Schneerampen) heben das Gelände an
		const l = Math.hypot(gx, 1, gz);
		return { y: (gb ? gb.y : W.hoehe(x, z)) + kh, belag: gb ? gb.b : 7, gx, gz, nx: -gx / l, ny: 1 / l, nz: -gz / l };
	}
	// Reibung und Seitenhalt aus Schnee und Belag
	untergrund(x, z, g) {
		const S = this.strecke, strasse = STRASSE.has(g.belag), band = S ? S.bandLage(x, z) : 0;
		const lage = schneeLage(x, z, g.y, strasse); this.lage = lage; this.band = band; this.belag = g.belag;
		const bare = BARE_MU[g.belag] ?? 0.45, s = weich(0.0, 0.32, lage);
		const schnee = band > 0.45 ? P.muPiste : lage > 0.85 && band < 0.2 ? P.muTief : P.muSchnee;
		this.mu = bare + (schnee - bare) * s; this.griff = (0.5 + 0.8 * weich(0.1, 0.7, lage)) * G;
		return this.mu;
	}
	schritt(dt, st) {
		const { ich } = this.api; this.zeit += dt;
		if (this.zust === 3) { this.schrittSturz(dt); return; }
		const S = this.strecke, x = ich.pos.x, z = ich.pos.z;
		let spd = Math.hypot(this.vx, this.vz);
		const g = this.gelaende(x, z, ich.pos.y); this.n.set(g.nx, g.ny, g.nz);
		this.untergrund(x, z, g);
		const lenk = klemme(st.quer || 0, -1, 1), vor0 = st.vor || 0, vor = Math.max(vor0, st.gas || 0), brems = vor0 < -0.25 || (st.brems || 0) > 0.3 || !!st.stopp; // Stick/W schieben an, S/LT/Knopf bremsen
		this.grab = !this.luft ? false : !!st.rennen;
		if (this.luft) { this.schrittLuft(dt, st, g, lenk); return; }
		// --- am Boden ---
		this.kante += (lenk - this.kante) * Math.min(1, dt * 8);
		const tuck = vor > 0.3 && spd > 7 && !brems; this.hocke += ((tuck ? 1 : 0) - this.hocke) * Math.min(1, dt * 5);
		// Hangabtrieb (waagerechter Anteil), Gleitreibung, Luftwiderstand
		const q = 1 / (1 + g.gx * g.gx + g.gz * g.gz);
		this.vx -= G * g.gx * q * dt; this.vz -= G * g.gz * q * dt;
		const cosT = Math.sqrt(q), mu = this.mu + (this.lage > 0.8 && this.band < 0.3 && spd < 4 ? 0.025 : 0);
		spd = Math.hypot(this.vx, this.vz);
		if (spd > 0.001) {
			const reib = Math.min(spd, (mu * G * cosT + (this.hocke > 0.5 ? P.cHocke : P.c) * spd * spd + (spd > P.vMax ? (spd - P.vMax) * 3 : 0)) * dt); this.vx -= this.vx / spd * reib; this.vz -= this.vz / spd * reib;
		}
		// Anschieben (nur langsam): Zug nach vorn
		if (vor > 0.25 && spd < P.anschubBis) { const a = P.anschub * (1 - spd / P.anschubBis) * Math.min(1, vor) * dt; this.vx += Math.sin(this.psi) * a; this.vz += Math.cos(this.psi) * a; }
		spd = Math.hypot(this.vx, this.vz);
		// Lenken: Drehrate begrenzt durch Seitenhalt (v²/r), Bremsen = Querstellen
		const wMax = Math.min(P.kurveMax, this.griff * 0.9 / Math.max(spd, 3.5));
		const thv = spd > 0.4 ? Math.atan2(this.vx, this.vz) : this.psi;
		if (brems && spd > 0.6) {
			const seite = Math.abs(this.kante) > 0.15 ? Math.sign(this.kante) : (Math.sign(winkel(this.psi - thv)) || 1), ziel = thv + seite * Math.PI / 2;
			this.psi += klemme(winkel(ziel - this.psi), -P.bremseWinkel * dt, P.bremseWinkel * dt);
		} else if (spd > 0.4 || Math.abs(lenk) > 0.1) {
			const fak = spd < 0.5 ? 0.35 : spd < 1.5 ? 0.7 : 1;
			this.psi += this.kante * wMax * dt * fak;
		}
		// Geschwindigkeitsrichtung folgt der Brettrichtung (Kante greift), der Rest ist Rutschen = Tempoverlust
		spd = Math.hypot(this.vx, this.vz);
		if (spd > 0.25) {
			let d = winkel(this.psi - thv), rueck = false; if (Math.abs(d) > Math.PI / 2) { d = winkel(d - Math.sign(d) * Math.PI); rueck = true; } this.rueck = rueck;
			const maxDreh = Math.min(Math.abs(d), (this.griff / Math.max(spd, 2.5)) * dt * (0.55 + 0.45 * Math.abs(this.kante)) * (brems ? 0.55 : 1.0));
			const th = thv + Math.sign(d) * maxDreh, rest = d - Math.sign(d) * maxDreh;
			this.slip = rest;
			const verlust = Math.abs(Math.sin(rest)) * this.griff * (0.5 + 0.35 * (brems ? 1 : 0)) * dt;
			const ns = Math.max(0, spd - verlust); this.vx = Math.sin(th) * ns; this.vz = Math.cos(th) * ns;
			if (this.rueck) { /* Fakie: das hintere Ende führt – die Haltung des Fahrers dreht sich in zeichne() */ }
		} else this.slip = 0;
		// Stillstand: bleibt liegen, wo der Hang flacher als die Haftreibung ist
		spd = Math.hypot(this.vx, this.vz);
		if (spd < 0.25 && vor < 0.25 && Math.hypot(g.gx, g.gz) * q < Math.max(0.1, this.mu * 1.3)) { this.vx = this.vz = 0; spd = 0; }
		this.tempo = spd;
		// Bewegen mit Hindernissen
		let nx = x + this.vx * dt, nz = z + this.vz * dt;
		const hit = this.hindernis(nx, nz, spd);
		if (hit) { this.aufprall(hit, spd); if (this.zust === 3) return; nx = x; nz = z; this.vx *= 0.2; this.vz *= 0.2; }
		ich.pos.x = nx; ich.pos.z = nz;
		// Höhe: dem Boden folgen oder abheben (Gelände fällt schneller weg als freier Fall)
		const g2 = this.gelaende(nx, nz, ich.pos.y), yB = ich.pos.y + this.vyB * dt - 0.5 * G * dt * dt;
		if (spd > 4.5 && g2.y < yB - 0.08) { this.abhebe += 1; } else this.abhebe = 0;
		if (this.abhebe >= 3) { this.luft = true; this.luftSeit = 0; this.vy = Math.max(this.vyB, -9); this.spin = 0; this.spinV = 0; this.grabT = 0; this.abhebe = 0; this.ollieZeit = this.zeit; this.start0 = { x: nx, z: nz, y: ich.pos.y }; this.n.set(g2.nx, g2.ny, g2.nz); }
		else { const neu = ich.pos.y + (g2.y - ich.pos.y) * Math.min(1, dt * 32); this.vyB += ((neu - ich.pos.y) / dt - this.vyB) * Math.min(1, dt * 18); ich.pos.y = neu; this.n.set(g2.nx, g2.ny, g2.nz); }
		// Rauhigkeit der Fläche: ohne Schnee rüttelt es
		this.rauh += ((1 - weich(0.1, 0.7, this.lage)) * Math.min(1, spd / 8) - this.rauh) * Math.min(1, dt * 6);
	}
	hindernis(nx, nz, spd) {
		const S = this.strecke;
		if (spd > 0.6) { const st = S?.steinNah(nx, nz, 0.35); if (st) return { art: 'stein', obj: st }; }
		const b = this.api.grund.blockiert(nx, nz, 0.3, this.api.ich.pos.y); if (b) return { art: 'baum', obj: b };
		return null;
	}
	aprallStern() {}
	aufprall(hit, spd) {
		if (spd > 5.5) { this.sturz('Aufgekantet! (' + (hit.art === 'stein' ? 'Stein' : 'Hindernis') + ')', Math.min(1, spd / 20)); }
		else if (spd > 1.5) this.api.kurzTipp('Hindernis – Kante weg.', 900);
	}
	sturz(grund, stark = 0.6) {
		if (this.zust === 3) return;
		this.zust = 3; this.sturzT = 0; this.sturzStark = stark; this.luft = false; this.sturzV = 0; this.hocke = 0; this.punkteBrett = 0;
		this.meld(grund + ' Leertaste/E: aufstehen', 2600); this.api.rumms?.(Math.min(1, 0.25 + stark)); this.ton?.sturz(stark);
		if (this.lauf) this.lauf.stuerze = (this.lauf.stuerze || 0) + 1;
	}
	schrittSturz(dt) {
		const { ich } = this.api; this.sturzT += dt;
		const x = ich.pos.x, z = ich.pos.z, g = this.gelaende(x, z, ich.pos.y); this.untergrund(x, z, g); this.n.set(g.nx, g.ny, g.nz);
		const q = 1 / (1 + g.gx * g.gx + g.gz * g.gz); let spd = Math.hypot(this.vx, this.vz);
		this.vx -= G * g.gx * q * dt; this.vz -= G * g.gz * q * dt;
		spd = Math.hypot(this.vx, this.vz);
		if (spd > 0.001) { const reib = Math.min(spd, (0.22 + 0.35 * (1 - weich(0.1, 0.7, this.lage))) * G * dt); this.vx -= this.vx / spd * reib; this.vz -= this.vz / spd * reib; }
		this.tempo = Math.hypot(this.vx, this.vz);
		const nx = x + this.vx * dt, nz = z + this.vz * dt;
		if (!this.hindernis(nx, nz, 0)) { ich.pos.x = nx; ich.pos.z = nz; } else { this.vx = this.vz = 0; }
		const g2 = this.gelaende(ich.pos.x, ich.pos.z, ich.pos.y); ich.pos.y += (g2.y - ich.pos.y) * Math.min(1, dt * 20); this.n.set(g2.nx, g2.ny, g2.nz);
		if (this.sturzT > 2.8 && this.tempo < 1.5) this.aufstehen(); // von allein wieder auf
	}
	schrittLuft(dt, st, g, lenk) {
		const { ich } = this.api; this.luftSeit += dt;
		this.vy -= G * dt;
		const spd = Math.hypot(this.vx, this.vz), w = Math.exp(-0.05 * dt); this.vx *= w; this.vz *= w;
		// Drehen: A/D (Taste oder Stick) beschleunigt die Drehung, ohne Eingabe bleibt sie fast erhalten
		const soll = -lenk * 6.4; this.spinV += (soll - this.spinV) * Math.min(1, dt * (Math.abs(lenk) > 0.1 ? 7 : 0.5)); this.spin += this.spinV * dt;
		if (this.grab) this.grabT += dt;
		ich.pos.x += this.vx * dt; ich.pos.z += this.vz * dt; ich.pos.y += this.vy * dt; this.tempo = spd;
		const hb = this.hindernis(ich.pos.x, ich.pos.z, spd); if (hb && ich.pos.y < this.gelaende(ich.pos.x, ich.pos.z, ich.pos.y).y + 1.0) { this.luft = false; this.sturz('Gegen ein Hindernis geflogen!', 0.8); return; }
		const g2 = this.gelaende(ich.pos.x, ich.pos.z, ich.pos.y + 1.5); this.n.set(g2.nx, g2.ny, g2.nz);
		if (ich.pos.y <= g2.y && this.vy < 0.5 || (ich.pos.y < g2.y - 0.3)) this.lande(g2, spd);
	}
	lande(g, spd) {
		const { ich } = this.api; ich.pos.y = g.y; this.luft = false;
		const vn = this.vx * g.nx + this.vy * g.ny + this.vz * g.nz, hart = -vn;
		// Anteil entlang des Hangs behalten
		const tx = this.vx - g.nx * vn, tz = this.vz - g.nz * vn; this.vx = tx; this.vz = tz; this.vyB = 0;
		const n180 = Math.round(this.spin / Math.PI), rest = this.spin - n180 * Math.PI, zeit = this.luftSeit, weite = Math.hypot(ich.pos.x - (this.start0?.x ?? ich.pos.x), ich.pos.z - (this.start0?.z ?? ich.pos.z)), hoch = this.vyMax || 0;
		const schlecht = Math.abs(rest) > 0.62, zuHart = hart > 12.5, kurz = zeit < 0.25;
		this.spin = 0; this.spinV = 0;
		if (!kurz) { this.landung = { weite, zeit, n180, grab: this.grabT > 0.35, hart }; }
		if (schlecht || zuHart) { this.sturz(schlecht ? 'Verpatzte Landung (' + Math.abs(n180 * 180) + '°)!' : 'Zu hart gelandet!', Math.min(1, hart / 14)); this.ton?.landung(1); return; }
		this.psi += rest; if (n180 & 1) this.sw = !this.sw; // sauber: bei ungerader Zahl halber Drehungen landet man Switch
		this.ton?.landung(Math.min(1, hart / 9));
		if (!kurz && (zeit > 0.6 || n180)) {
			const pk = Math.round(n180 ? Math.abs(n180) * 180 * (1 + Math.max(0, Math.abs(n180) - 1) * 0.5) : 0) + (this.grabT > 0.35 ? 120 : 0) + Math.round(zeit * 60 + weite * 4);
			this.punkte += pk; this.meld((n180 ? Math.abs(n180) * 180 + '° ' : '') + (this.grabT > 0.35 ? 'Grab ' : '') + 'sauber · ' + weite.toFixed(1).replace('.', ',') + ' m weit · +' + pk, 2400);
		}
		this.grabT = 0;
	}
	// ---------- Nach jedem Bild: Haltung, Kamera, Hinweise, Messung ----------
	lagAnbringen() { this.abhebe = 0; }
	nachFrame(dt, st) {
		const { ich, kam } = this.api, S = this.strecke, jetzt = performance.now();
		// Kamera: folgt der Fahrtrichtung, außer jemand schaut gerade selbst herum (Maus, rechter Stick)
		const spd = this.tempo, thv = spd > 1.2 ? Math.atan2(this.vx, this.vz) : this.psi;
		if (jetzt - kam.mausZeit > 1400) { kam.gier = kam.gier + winkel(thv - kam.gier) * (1 - Math.exp(-dt * (spd > 2 ? 3.2 : 1.1))); kam.neig += (0.2 + 0.12 * (1 - Math.min(1, spd / 18)) - kam.neig) * Math.min(1, dt * 1.6); }
		const sp = klemme(spd / 30, 0, 1); this.fov += (61 + 17 * sp * sp + (this.luft ? 2 : 0) + this.hocke * 2.5 - this.fov) * Math.min(1, dt * 2.5);
		// Wackeln: kleine, weiche Schwingungen nach Tempo und Rauheit, keine Drehung (nie seekrank)
		const a = 0.004 + 0.012 * sp + 0.02 * this.rauh * sp, t = this.zeit; this.wackel.set(Math.sin(t * 23.0) * a * 0.6, (Math.sin(t * 31.0) + Math.sin(t * 17.0 + 1.0)) * a * 0.5, Math.sin(t * 19.0 + 2.0) * a * 0.6);
		this.kamRoll += (-this.kante * 0.045 * sp - this.kamRoll) * Math.min(1, dt * 3);
		ich.blick = this.yawKoerper(); ich.tempo = 0; ich.vy = 0; ich.amBoden = !this.luft;
		this.zeichneIch(dt);
		this.hinweise(dt, st);
		this.messung(dt);
		this.fx(dt);
		this.tonPflege(dt);
	}
	yawKoerper() { const ps = this.psi + (this.luft ? this.spin : 0); return ps + (this.stehtVorn() ? -Math.PI / 2 : Math.PI / 2); }
	stehtVorn() { return this.reg !== this.sw; }
	// Brettlage (Quaternion aus Gelände-Normale und Kurs), Fahrerhaltung
	brettLage(ps, n, kante, out) {
		_a.set(Math.sin(ps), 0, Math.cos(ps)); _a.addScaledVector(n, -_a.dot(n)).normalize();
		_b.crossVectors(n, _a).normalize(); _c.crossVectors(_b, n).normalize();
		_m.makeBasis(_b, n, _c); out.setFromRotationMatrix(_m);
		_q2.setFromAxisAngle(ACHSE_Z, -kante * 0.5); out.multiply(_q2); return out;
	}
	zeichneIch(dt) {
		const { ich } = this.api, f = ich.figur, fg = f.gruppe, n = this.n, ps = this.psi + (this.luft ? this.spin : 0);
		const bq = this.brettLage(ps, n, this.kante * (this.luft ? 0.2 : 1), _q);
		this.f.set(Math.sin(ps), 0, Math.cos(ps));
		if (this.zust === 3) { this.zeichneSturz(f, fg, dt); return; }
		// Brett: Mitte unter den Füßen
		const b = this.brett; b.position.set(ich.pos.x, ich.pos.y + 0.06, ich.pos.z); b.position.addScaledVector(n, 0.07); b.quaternion.copy(bq);
		const dh = this.luft && this.grab ? 0.16 : 0;
		// Figur: seitlich auf dem Brett, Knie nach Tempo und Hocke gebeugt, Lehnen in die Kurve
		const k = f.groesse / 1.8, duck = Math.min(1, this.tempo / 14), hoehe = -(0.71 - 0.07 * duck - 0.12 * this.hocke - 0.08 * Math.min(1, Math.abs(this.kante)) - (this.luft ? 0.1 + dh : 0));
		f.bewege(dt, 0);
		const vorn = this.stehtVorn();
		const f0 = vorn ? { z: 0.05, y: hoehe } : { z: 0.05, y: hoehe };
		const lenk = this.kante * (vorn ? 1 : -1), tr = this.grab ? 1 : 0;
		f.stehePose({ fuss0: f0, fuss1: f0, spreiz: 0.3, vor: 0.2 + 0.16 * duck + 0.28 * this.hocke, dreh: (vorn ? 0.45 : -0.45) - lenk * 0.15,
			arm0: { x: -0.35 - 0.3 * duck - lenk * 0.3 - tr * 0.5, z: 0.6 + lenk * 0.2, e: -0.7 }, arm1: { x: 0.35 + 0.3 * duck + lenk * 0.3 + tr * 0.3, z: 1.0 - lenk * 0.25, e: -0.35 } });
		_q3.setFromAxisAngle(ACHSE_Y, vorn ? -Math.PI / 2 : Math.PI / 2); _q2.setFromAxisAngle(ACHSE_Z, this.kante * 0.1); // seitlich stehen, Oberkörper ein wenig in die Kurve
		fg.quaternion.copy(bq).multiply(_q3);
		_a.set(0, -(0.92 + hoehe) * k, 0).applyQuaternion(fg.quaternion); fg.position.set(ich.pos.x, ich.pos.y + 0.185, ich.pos.z).add(_a);
		fg.updateMatrixWorld(true);
		f.augeLokal(_a, 0.0, 0.0); fg.localToWorld(this.kopf.copy(_a));
	}
	zeichneSturz(f, fg, dt) {
		const { ich } = this.api, t = this.sturzT, n = this.n, th = Math.atan2(this.vx, this.vz), ps = this.tempo > 0.6 ? th : this.psi;
		const roll = Math.min(1, t / 0.35); f.bewege(dt, 0); f.haltung(0, 0.9 * roll, 0); fg.quaternion.identity(); fg.rotation.order = 'YXZ';
		fg.rotation.set(0, ps + this.sturzV * 0, 0); fg.position.set(ich.pos.x, ich.pos.y + 0.05, ich.pos.z);
		fg.rotation.x = -0.15 * (1 - roll); ich.blick = ps; fg.rotation.y = ps + Math.sin(t * 5) * 0.12 * Math.min(1, this.tempo / 6);
		const b = this.brett; _a.set(0, 0.02, -0.8).applyEuler(_e.set(0, ps, 0)); b.position.set(ich.pos.x + _a.x, ich.pos.y + 0.12, ich.pos.z + _a.z); b.quaternion.setFromEuler(_e.set(0.5 * Math.sin(t * 7), ps, 0.9 * Math.min(1, t * 3), 'YXZ'));
		fg.updateMatrixWorld(true); f.augeLokal(_a, 0, 0); fg.localToWorld(this.kopf.copy(_a));
	}
	meld(t, ms = 2000) { this.msg = t; this.msgT = ms / 1000; this.api.kurzTipp(t, ms); }
	hinweise(dt, st) {
		const S = this.strecke; if (!S || this.zust !== 2 || this.luft) return;
		const { ich } = this.api, p = S.nahe(ich.pos.x, ich.pos.z, 25), T = this.tippT, jetzt = this.zeit;
		if (p && p.li === 0) {
			const tr = S.tragenBei(p.s, 70);
			if (tr && p.s < tr[1] - 3 && (jetzt - (T.trag || -99) > 14)) { T.trag = jetzt; this.api.kurzTipp(tr[2] === 'auf' ? 'Gegenanstieg voraus: E = Board abschnallen und tragen' : 'Flaches Stück: anschieben (W) oder E = Board tragen', 3600); }
		}
		if (p && p.li === 0 && p.s < 70 && this.tempo < 2 && jetzt - (T.schieb || -99) > 7) { T.schieb = jetzt; this.api.kurzTipp('Anschieben: W gedrückt halten (Controller: Stick vor, Touch: Knüppel nach vorn), dann rollt es von allein', 3400); }
		const lage = this.lage; if (lage < 0.12 && this.tempo < 2 && jetzt - (T.kein || -99) > 9) { T.kein = jetzt; this.api.kurzTipp('Kein Schnee hier: Board abschnallen und tragen (E)', 3200); }
		if (this.tempo < 0.7 && jetzt - (T.still || -99) > 12) { const g = this.gelaende(ich.pos.x, ich.pos.z, ich.pos.y); if (Math.hypot(g.gx, g.gz) < 0.1) { T.still = jetzt; this.api.kurzTipp('Steht still? W anschieben oder E = abschnallen und tragen', 3000); } }
	}
	// ---------- Zeitmessung (Start am Startbogen, 7 Zwischentore, Ziel) ----------
	messung(dt) {
		const S = this.strecke, W = this.sw3; if (!S || !W) return; const { ich } = this.api, x = ich.pos.x, z = ich.pos.z, sb = W.startBogen;
		if (!this.lauf) {
			const pn = S.nahe(x, z, 20); if (pn && pn.li === 0 && pn.s > 18 && pn.s < 36 && pn.d < 15 && this.zust >= 2 && this.tempo > 1.5) { this.lauf = { t0: performance.now(), tor: 0, gueltig: true, stuerze: 0 }; this.meld('Zeitmessung gestartet', 1500); }
		} else {
			const L = this.lauf, tor = S.tore[L.tor];
			if (tor && Math.hypot(x - tor.x, z - tor.z) < 48) { L.tor++; if (L.tor < S.tore.length) { const sek = (performance.now() - L.t0) / 1000; this.api.kurzTipp('Tor ' + L.tor + '/' + (S.tore.length - 1) + ' · ' + this.zeitText(sek * 1000), 1400); } else this.ziel(L); }
			else if (Math.hypot(x - S.ziel.x, z - S.ziel.z) < 14 && L.tor < S.tore.length - 1 && L.gueltig) { L.gueltig = false; this.meld('Ziel ohne alle Tore: keine Wertung', 3000); this.lauf = null; }
			else if (performance.now() - L.t0 > 3 * 3600e3) this.lauf = null;
			if (this.lauf && this.nahe && this.nahe.d > 700) this.lauf = null;
		}
		this.nahe = S.nahe(x, z, 800);
	}
	zeitText(ms) { const s = Math.floor(ms / 1000), m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0') + ',' + String(Math.floor(ms % 1000 / 100)); }
	ziel(L) {
		const ms = performance.now() - L.t0, best = +(localStorage.getItem('sbBest') || 0), neu = !best || ms < best;
		if (neu && L.gueltig) localStorage.setItem('sbBest', Math.round(ms));
		this.bestMs = neu && L.gueltig ? ms : best; this.letzteMs = ms; this.lauf = null;
		this.meld('Ziel! ' + this.zeitText(ms) + (neu ? ' · neue Bestzeit' : ' · Bestzeit ' + this.zeitText(best)) + (L.stuerze ? ' · ' + L.stuerze + ' Stürze' : ''), 6000);
	}
	// ---------- Anzeige ----------
	baueHud() {
		const d = document.createElement('div'); d.id = 'sbHud'; d.hidden = true; d.innerHTML = '<div class="sbZeit"></div><div class="sbTempo"><b>0</b> km/h</div><div class="sbMsg"></div>';
		document.body.appendChild(d); this.hud = { d, zeit: d.querySelector('.sbZeit'), tempo: d.querySelector('.sbTempo b'), msg: d.querySelector('.sbMsg') };
		this.bestMs = +(localStorage.getItem('sbBest') || 0);
	}
	zeigeHud(dt) {
		const h = this.hud, an = this.zust >= 2 || !!this.lauf; if (h.d.hidden === an) h.d.hidden = !an; if (!an) return;
		const jetzt = performance.now(), t = this.lauf ? this.zeitText(jetzt - this.lauf.t0) : '', best = this.bestMs ? ' · Bestzeit ' + this.zeitText(this.bestMs) : '';
		const txt = (this.lauf ? '⏱ ' + t : 'Strecke: Startbogen bei der Abfahrt') + best + (this.punkte ? ' · ' + this.punkte + ' Pkt' : '');
		if (h.zeitT !== txt) { h.zeit.textContent = txt; h.zeitT = txt; }
		const k = Math.round(this.tempo * 3.6); if (h.tempoT !== k) { h.tempo.textContent = k; h.tempoT = k; }
		this.msgT -= dt; const m = this.msgT > 0 ? this.msg : ''; if (h.msgT !== m) { h.msg.textContent = m; h.msgT = m; }
	}
	// ---------- Schneespray und Spur ----------
	baueFx() {
		const A = this.api, N = 240, geo = new THREE.BufferGeometry(); this.sp = { N, pos: new Float32Array(N * 3), par: new Float32Array(N * 3), v: new Float32Array(N * 3), t: new Float32Array(N), l: new Float32Array(N), n: 0 };
		geo.setAttribute('position', new THREE.BufferAttribute(this.sp.pos, 3)); geo.setAttribute('par', new THREE.BufferAttribute(this.sp.par, 3));
		const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uSkala: { value: 600 }, uFarbe: { value: new THREE.Color(0.95, 0.97, 1) } },
			vertexShader: 'attribute vec3 par; varying float vA; uniform float uSkala; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; vA = par.x; gl_PointSize = clamp(par.y * uSkala / max(0.5,-mv.z), 1.0, 90.0); }',
			fragmentShader: 'varying float vA; uniform vec3 uFarbe; void main(){ vec2 c = gl_PointCoord - 0.5; float d = dot(c,c); if (d > 0.25) discard; gl_FragColor = vec4(uFarbe, vA * smoothstep(0.25, 0.0, d) * 0.85); }' });
		mat.userData.keinSchnee = true; this.spray = new THREE.Points(geo, mat); this.spray.frustumCulled = false; this.spray.renderOrder = 22; A.scene.add(this.spray);
		// Spur: Ringpuffer aus 2 Dreiecken je Stück (6 Eckpunkte), ein Zeichenaufruf
		const M = 3200, sg = new THREE.BufferGeometry(), pos = new Float32Array(M * 18), nor = new Float32Array(M * 18); for (let i = 0; i < M * 6; i++) nor[i * 3 + 1] = 1; pos.fill(0, 0); for (let i = 0; i < M * 6; i++) pos[i * 3 + 1] = -1e5;
		sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
		const sm = new THREE.MeshLambertMaterial({ color: 0xb4c3da, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); sm.userData.keinSchnee = true;
		this.spur = { M, pos, geo: sg, i: 0, letzt: new Map(), mesh: new THREE.Mesh(sg, sm), t: 0, dirty: false }; this.spur.mesh.frustumCulled = false; this.spur.mesh.renderOrder = 3; A.scene.add(this.spur.mesh);
	}
	emit(x, y, z, vx, vy, vz, groesse, leben) {
		const s = this.sp, i = s.n = (s.n + 1) % s.N; s.pos[i * 3] = x; s.pos[i * 3 + 1] = y; s.pos[i * 3 + 2] = z; s.v[i * 3] = vx; s.v[i * 3 + 1] = vy; s.v[i * 3 + 2] = vz; s.t[i] = 0; s.l[i] = leben; s.par[i * 3] = 0.8; s.par[i * 3 + 1] = groesse;
	}
	spurSetze(id, x, y, z, breit, an) {
		const sp = this.spur, l = sp.letzt.get(id);
		if (!an) { if (l) sp.letzt.delete(id); return; }
		if (l && (Math.hypot(x - l.x, z - l.z) > 2.2 || Math.abs(y - l.y) > 1.5)) sp.letzt.delete(id);
		const prev = sp.letzt.get(id); if (!prev) { sp.letzt.set(id, { x, y, z }); return; }
		const dx = x - prev.x, dz = z - prev.z, d = Math.hypot(dx, dz); if (d < 0.35) return;
		const nx = -dz / d * breit, nz = dx / d * breit, h = 0.02, p = sp.pos, o = (sp.i = (sp.i + 1) % sp.M) * 18;
		const A = [prev.x + nx, prev.y + h, prev.z + nz], B = [prev.x - nx, prev.y + h, prev.z - nz], C = [x + nx, y + h, z + nz], D = [x - nx, y + h, z - nz];
		[A, B, C, B, D, C].forEach((v, k) => { p[o + k * 3] = v[0]; p[o + k * 3 + 1] = v[1]; p[o + k * 3 + 2] = v[2]; });
		sp.letzt.set(id, { x, y, z }); sp.dirty = true;
	}
	fx(dt) {
		const { ich, renderer, camera } = this.api, s = this.sp, spur = this.spur;
		this.spray.material.uniforms.uSkala.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
		const schnee = this.lage > 0.3, spd = this.tempo;
		if (this.zust >= 2 && schnee && !this.luft) {
			// Spray an der Kante: je Rutschen und Kurve; seitlich weg vom Brett
			const links = this.kante > 0 ? 1 : -1, stark = Math.min(1, (Math.abs(Math.sin(this.slip)) * 1.8 + Math.abs(this.kante) * 0.5) * Math.min(1, spd / 12)), rate = (stark * 55 + spd * 0.9) * dt * (this.zust === 3 ? 0.6 : 1);
			let n = Math.floor(rate + Math.random()); const fx = Math.sin(this.psi), fz = Math.cos(this.psi), lx = fz, lz = -fx;
			while (n-- > 0 && spd > 1.5) { const seite = (Math.random() < 0.8 ? links : -links) * (0.18 + Math.random() * 0.1), a = 2 + stark * 4 * Math.random(); this.emit(ich.pos.x + lx * seite - fx * 0.2, ich.pos.y + 0.12, ich.pos.z + lz * seite - fz * 0.2, lx * seite * a * 5 + this.vx * 0.25 + (Math.random() - 0.5), 1.2 + Math.random() * 2.2 * (0.4 + stark), lz * seite * a * 5 + this.vz * 0.25 + (Math.random() - 0.5), 0.14 + Math.random() * 0.14, 0.5 + Math.random() * 0.6); }
		}
		for (let i = 0; i < s.N; i++) {
			if (s.l[i] <= 0) { s.pos[i * 3 + 1] = -1e5; continue; }
			s.t[i] += dt; if (s.t[i] > s.l[i]) { s.l[i] = 0; continue; }
			const k = s.t[i] / s.l[i]; s.v[i * 3 + 1] -= 4.2 * dt; s.v[i * 3] *= 1 - 1.2 * dt; s.v[i * 3 + 2] *= 1 - 1.2 * dt;
			s.pos[i * 3] += s.v[i * 3] * dt; s.pos[i * 3 + 1] += s.v[i * 3 + 1] * dt; s.pos[i * 3 + 2] += s.v[i * 3 + 2] * dt; s.par[i * 3] = 0.8 * (1 - k) * (1 - k); s.par[i * 3 + 1] *= 1 + 1.5 * dt;
		}
		this.spray.geometry.attributes.position.needsUpdate = true; this.spray.geometry.attributes.par.needsUpdate = true;
		{ const hx = ich.pos.x - Math.sin(this.psi) * (this.zust === 2 ? 0.95 : 0), hz = ich.pos.z - Math.cos(this.psi) * (this.zust === 2 ? 0.95 : 0); this.spurSetze('ich', hx, ich.pos.y, hz, this.zust === 2 ? 0.14 : 0.4, this.zust >= 2 && this.lage > 0.35 && !this.luft); } // Spur beginnt hinter dem Brett
		for (const [id, m] of this.fremd) if (m.spurAn !== undefined) this.spurSetze(id, m.x - Math.sin(m.psi) * 0.95, m.y, m.z - Math.cos(m.psi) * 0.95, 0.14, m.spurAn); // hinter dem Brett
		spur.t -= dt; if (spur.dirty && spur.t <= 0) { spur.t = 0.07; spur.dirty = false; spur.geo.attributes.position.needsUpdate = true; }
		this.zeigeHud(dt);
	}
	// ---------- Ton (Web Audio, Gruppe „motor“): Gleiten, Kante, Wind ----------
	tonPflege(dt) {
		const ctx = TON.ctx, aus = ausgang('motor'); if (!ctx || !aus || ctx.state !== 'running') return;
		if (!this.ton) this.ton = baueFahrtTon(ctx, aus);
		const T = this.ton, an = this.zust >= 2, v = an ? this.tempo : 0, sch = weich(0.12, 0.7, this.lage), luft = this.luft ? 0.15 : 1;
		T.gleit.g.gain.setTargetAtTime((an && !this.luft ? weich(0.5, 9, v) * sch * 0.22 : 0) * luft, ctx.currentTime, 0.08); T.gleit.f.frequency.setTargetAtTime(500 + v * 60, ctx.currentTime, 0.1);
		const slip = Math.abs(Math.sin(this.slip)) * weich(2, 14, v); T.kante.g.gain.setTargetAtTime(an && !this.luft ? (slip * 0.5 + Math.abs(this.kante) * weich(4, 18, v) * 0.18) * sch : 0, ctx.currentTime, 0.06); T.kante.f.frequency.setTargetAtTime(1500 + v * 90, ctx.currentTime, 0.1);
		T.wind.g.gain.setTargetAtTime(an ? weich(3, 30, v) * 0.38 : 0, ctx.currentTime, 0.15); T.wind.f.frequency.setTargetAtTime(300 + v * 50 + (this.hocke * 200), ctx.currentTime, 0.2);
		T.hart.g.gain.setTargetAtTime(an && !this.luft ? weich(0.5, 9, v) * (1 - sch) * 0.4 : 0, ctx.currentTime, 0.08);
	}
	// ---------- Mehrspieler ----------
	stand(s) {
		if (this.zust === 0) return;
		s.sb = [this.zust, this.farbe, this.sw ? 1 : 0, Math.round(this.kante * 100), Math.round(this.psi * 100), Math.round((this.luft ? this.spin : 0) * 100), this.grab ? 1 : 0, Math.round(this.tempo * 10), this.reg ? 1 : 0, this.zust === 3 ? Math.round(this.sturzT * 10) : 0, this.hocke > 0.5 ? 1 : 0];
	}
	// jedes Bild (Talwiese ruft es nach den Mitspielern): Ort, Streckenwelt, Mitspieler mit Board
	update(dt, jetzt, nah) {
		const A = this.api, kp = A.camera.position;
		if (this.sw3) this.sw3.update(dt, kp);
		if (this.zust === 1) { if (A.ich.imAuto >= 0) this.brett.visible = false; else this.zeichneTragen(A.ich.figur, A.ich, this.brett); }
		if (this.zust === 0 && this.brett.visible) this.brett.visible = false;
		if (this.zust === 0 || this.zust === 1) { this.tempo = 0; this.zeigeHud(dt); }
		this.fremdPflege(dt);
	}
	// Board auf der Schulter: Kind der Figur (folgt Gehen), rechte Hand hält die Kante
	zeichneTragen(f, o, brett) {
		if (brett.parent !== f.gruppe) { brett.removeFromParent(); f.gruppe.add(brett); }
		brett.visible = true; const k = f.groesse / 1.8; brett.position.set(-0.27 * k, 1.5 * k, 0.1 * k); brett.rotation.set(-0.3, 0, -Math.PI / 2 * 0.98, 'XYZ'); brett.scale.setScalar(k);
		f.greife([null, _a.set(-0.25 * k, 1.3 * k, 0.12 * k)]);
	}
	fremdPflege(dt) {
		const A = this.api, T = A.talwiese; if (!T) return; const gesehen = new Set();
		for (const s of A.andere.values()) {
			const sb = T.twVon(s)?.sb; if (!Array.isArray(sb) || !s.figur || !s.da) continue;
			gesehen.add(s.id);
			let m = this.fremd.get(s.id);
			if (!m || m.farbe !== sb[1]) { m?.brett.removeFromParent(); m = { brett: baueBrett(sb[1]), farbe: sb[1], q: new THREE.Quaternion(), kante: 0, psi: sb[4] / 100, x: s.pos.x, y: s.pos.y, z: s.pos.z, spurAn: false, n: new V3(0, 1, 0) }; A.scene.add(m.brett); this.fremd.set(s.id, m); }
			const fg = s.figur.gruppe, f = s.figur, z = sb[0], kante = sb[3] / 100, tempo = sb[7] / 10, reg = sb[8] === 1, sw = sb[2] === 1, vorn = reg !== sw;
			m.kante += (kante - m.kante) * Math.min(1, dt * 12); m.psi += winkel(sb[4] / 100 - m.psi) * Math.min(1, dt * 12); m.x = s.pos.x; m.y = s.pos.y; m.z = s.pos.z; m.tempo = tempo;
			if (z === 1) { // Board auf der Schulter
				if (m.brett.parent !== fg) { m.brett.removeFromParent(); fg.add(m.brett); }
				m.brett.visible = true; const k = f.groesse / 1.8; m.brett.position.set(-0.27 * k, 1.5 * k, 0.1 * k); m.brett.rotation.set(-0.3, 0, -Math.PI / 2 * 0.98, 'XYZ'); m.brett.scale.setScalar(k); f.greife([null, _a.set(-0.25 * k, 1.3 * k, 0.12 * k)]); m.spurAn = false; continue;
			}
			if (m.brett.parent !== A.scene) { m.brett.removeFromParent(); m.brett.scale.setScalar(1); A.scene.add(m.brett); }
			m.brett.visible = true;
			const W = this.welt, x = s.pos.x, zz = s.pos.z, d = 1.1, gx = (W.hoehe(x + d, zz) - W.hoehe(x - d, zz)) / (2 * d), gz = (W.hoehe(x, zz + d) - W.hoehe(x, zz - d)) / (2 * d), l = Math.hypot(gx, 1, gz);
			m.n.lerp(_c.set(-gx / l, 1 / l, -gz / l), Math.min(1, dt * 10)); m.n.normalize();
			const spin = sb[5] / 100, ps = m.psi + spin; this.brettLage(ps, m.n, m.kante, m.q);
			if (z === 3) { fg.quaternion.identity(); fg.rotation.order = 'YXZ'; fg.rotation.set(0, ps, 0); f.bewege(dt, 0); f.haltung(0, 0.9, 0); m.brett.position.set(x - Math.sin(ps) * 0.8, s.pos.y + 0.12, zz - Math.cos(ps) * 0.8); m.brett.quaternion.setFromEuler(_e.set(0.4, ps, 0.9, 'YXZ')); m.spurAn = false; continue; }
			m.brett.position.set(x, s.pos.y + 0.125, zz); m.brett.quaternion.copy(m.q);
			const k = f.groesse / 1.8, duck = Math.min(1, tempo / 14), hocke = sb[10] ? 1 : 0, hoehe = -(0.71 - 0.07 * duck - 0.12 * hocke - 0.08 * Math.min(1, Math.abs(m.kante))), lenk = m.kante * (vorn ? 1 : -1);
			f.bewege(dt, 0); f.haltung?.(0, 0, 0);
			f.stehePose({ fuss0: { z: 0.05, y: hoehe }, fuss1: { z: 0.05, y: hoehe }, spreiz: 0.3, vor: 0.2 + 0.16 * duck + 0.28 * hocke, dreh: (vorn ? 0.45 : -0.45) - lenk * 0.15, arm0: { x: -0.35 - 0.3 * duck - lenk * 0.3, z: 0.6 + lenk * 0.2, e: -0.7 }, arm1: { x: 0.35 + 0.3 * duck + lenk * 0.3, z: 1.0 - lenk * 0.25, e: -0.35 } });
			_q3.setFromAxisAngle(ACHSE_Y, vorn ? -Math.PI / 2 : Math.PI / 2); fg.quaternion.copy(m.q).multiply(_q3); _a.set(0, -(0.92 + hoehe) * k, 0).applyQuaternion(fg.quaternion); fg.position.set(x, s.pos.y + 0.185, zz).add(_a);
			// Spray und Spur der anderen: nur auf Schnee
			const lage = schneeLage(x, zz, s.pos.y, false) , bd = this.strecke ? this.strecke.bandLage(x, zz) : 0, l2 = Math.max(lage, bd);
			m.spurAn = z === 2 && l2 > 0.35 && tempo > 1.5 && sb[5] === 0;
			if (m.spurAn && tempo > 3) { const rate = (Math.abs(m.kante) * 22 + tempo * 0.6) * dt; let n = Math.floor(rate + Math.random()); const fx = Math.sin(m.psi), fz = Math.cos(m.psi), lx = fz, lz = -fx, ls = m.kante > 0 ? 1 : -1; while (n-- > 0) this.emit(x + lx * ls * 0.2, s.pos.y + 0.12, zz + lz * ls * 0.2, lx * ls * (1 + Math.random() * 2) + fx * tempo * 0.2, 1 + Math.random() * 1.6, lz * ls * (1 + Math.random() * 2) + fz * tempo * 0.2, 0.14 + Math.random() * 0.12, 0.5 + Math.random() * 0.5); }
		}
		for (const [id, m] of this.fremd) if (!gesehen.has(id)) { m.brett.removeFromParent(); this.spurSetze(id, 0, 0, 0, 0, false); this.fremd.delete(id); }
	}
	// Tempo des Laufens mit dem Board (main.js laufe): bergauf im Tiefschnee etwas langsamer, nie zäh
	laufFaktor() {
		if (this.zust !== 1) return 1; const { ich } = this.api, l = schneeLage(ich.pos.x, ich.pos.z, ich.pos.y, false);
		return 1 - 0.14 * weich(0.5, 1, l) - 0.0;
	}
	// ---------- Testhilfe: Autopilot, folgt der Strecke (fürs Abfahren im Test) ----------
	pilot(dt, st) {
		const S = this.strecke, { ich } = this.api, o = { quer: 0, vor: 0, rennen: false, stopp: false };
		if (!S) return o; const p = S.nahe(ich.pos.x, ich.pos.z, 120); if (!p) return o;
		const spd = this.tempo, vorschau = Math.max(9, spd * 0.85 + 4), L = S.linien[p.li];
		const ziel = S.punktBei(Math.min(L.s[L.n - 1], p.s + vorschau), p.li), th = spd > 1.2 ? Math.atan2(this.vx, this.vz) : this.psi, soll = Math.atan2(ziel.x - ich.pos.x, ziel.z - ich.pos.z);
		const d = winkel(soll - th); o.quer = klemme(d * 2.4, -1, 1);
		if (this.luft) o.quer = this.pilotDrehung || 0;
		const pm = S.punktBei(Math.min(L.s[L.n - 1], p.s + vorschau * 2.2 + 12), p.li), d2 = Math.abs(winkel(Math.atan2(pm.x - ziel.x, pm.z - ziel.z) - soll));
		const vmax = 34 / (1 + d2 * 2.0); if (spd > vmax) o.vor = -0.6; else if (spd < 7) o.vor = 1; else if (spd > 7 && spd < vmax - 4) o.vor = 0.5;
		return o;
	}
}
// ---------- Ton ----------
export function baueFahrtTon(ctx, aus) {
	const mach = (typ, f, q, art = 'weiss') => { const q0 = rauschQuelle(ctx, art), fl = filter(ctx, typ, f, q), g = pegel(ctx, 0); q0.connect(fl); fl.connect(g); g.connect(aus); return { fl, f: fl, g }; };
	const T = { gleit: mach('bandpass', 700, 0.7, 'rosa'), kante: mach('bandpass', 2200, 2.2, 'weiss'), wind: mach('lowpass', 500, 0.7, 'rosa'), hart: mach('lowpass', 250, 0.8, 'braun') };
	T.sturz = s => { try { stoss(ctx, aus, ctx.currentTime, { f: 900, q: 0.6, d: 0.25, a: 0.5 * s + 0.2, typ: 'lowpass', art: 'rosa' }); bumms(ctx, aus, ctx.currentTime, { f0: 110, f1: 45, d: 0.2, a: 0.4 }); } catch { /* egal */ } };
	T.landung = s => { try { stoss(ctx, aus, ctx.currentTime, { f: 700, q: 0.7, d: 0.16, a: 0.3 * s, typ: 'lowpass', art: 'rosa' }); bumms(ctx, aus, ctx.currentTime, { f0: 90, f1: 50, d: 0.12, a: 0.25 * s }); } catch { /* egal */ } };
	return T;
}
