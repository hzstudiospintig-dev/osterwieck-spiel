// Talwiese: Ruderboote (12.12.: drei Stück nebeneinander an der Sitzecke, je vier Plätze: Ruderer, zwei hinten, einer vorn).
// Liegt halb an Land; E = einsteigen (erster an die Riemen, weitere als Mitfahrer).
// W/S rudern vor/zurück, A/D drehen, E am Ufer aussteigen. Fährt auf dem Teich und unter Tage im Hafenbecken der Halle;
// Schleuse: unterwelt.js senkt/hebt das Boot im Schacht (Fahrt); durch den Tunnel rudert man selbst. Mehrspieler: Wer rudert, meldet die Lage
// des Bootes (tw.bo, Feld 8 = Bootsnummer); alle anderen setzen ihr Boot dorthin, Mitfahrer sitzen darin (tw.bm = [Bootsnummer, Platz]).
import * as THREE from 'three';
import * as M from './modelle.js';
import * as P from './pose.js';
import { dreheY, zumWinkel, winkelDiff } from './talwiese.js';
import { nachAbstand } from './ton.js';

const V3 = THREE.Vector3;
export class Boot {
	constructor(T, nr = 0, heim = null) {
		this.T = T; this.nr = nr; const b = heim || T.d.boot;
		this.m = M.baueRuderboot();
		this.gruppe = this.m.gruppe; T.gruppe.add(this.gruppe);
		this.heim = { x: b.x, z: b.z, r: b.r + Math.PI }; // Heck an Land, Bug zum Wasser: W rudert hinaus
		// Plätze: 0 Ruderer, 1/2 hinten nebeneinander, 3 vorn auf der Bugducht (Blick nach vorn)
		const s0 = this.m.sitze[0], s1 = this.m.sitze[1];
		this.sitze = [s0, { ...s1, x: -0.21 }, { ...s1, x: 0.21 }, { x: 0, y: 0.3, z: 1.08, richtung: 0 }];
		this.pos = new V3(b.x, T.W, b.z); this.r = this.heim.r; this.v = 0; this.w = 0; this.phase = 0; this.kraft = 0;
		this.ort = 'teich';            // 'teich' | 'halle' | 'fahrt'
		this.fahrt = null;              // läuft eine Fahrt (Schleuse, Tunnel): unterwelt.js setzt Lage selbst
		this.fremd = null;              // Kennung des Mitspielers, der gerade rudert
		this.leerSeit = 0; this.wellenT = 0; this.schlagAlt = 0; this.amUfer = true;
		this.halbe = (this.m.laenge || 3.6) / 2;
		this.auge = new V3();
		this.setze();
	}
	// Wasser an (x, z)? Auf dem Teich mit etwas Rand (das Boot darf mit dem Bug aufs Ufer), unter Tage im Hafenbecken
	wasser(x, z) {
		if (this.ort === 'halle') return this.T.unterwelt.wasserUnten(x, z); // Schacht unten, Tunnel, Hafenbecken
		return this.T.imTeich(x, z) || this.T.uferAbstand(x, z) < 1.15 || !!this.T.unterwelt?.durchfahrt(x, z); // offener Durchlass zählt als Wasser
	}
	wasserY() { return this.ort === 'halle' ? this.T.unterwelt.beckenY : this.T.W; }
	setze() {
		const g = this.gruppe, t = this.T.zeit;
		const ruht = this.ort === 'teich' && this.v === 0 && !this.besetzt() && Math.hypot(this.pos.x - this.heim.x, this.pos.z - this.heim.z) < 0.5;
		g.position.copy(this.pos); g.position.y += Math.sin(t * 1.3) * 0.025 + (ruht ? 0.06 : 0);
		g.rotation.order = 'YXZ'; g.rotation.y = this.r;
		g.rotation.x = (ruht ? 0.07 : 0) + Math.sin(t * 0.9) * 0.012 - this.v * 0.006; // Bug hebt sich beim Ziehen etwas
		g.rotation.z = Math.sin(t * 1.1 + 1) * 0.018 + this.w * 0.05;
		this.m.rudere(this.phase, this.kraft);
	}
	besetzt() { return this.T.modus?.von === this || !!this.fremd; }
	// Sitz i in Welt: { x, y, z, richtung }
	sitzWelt(i) {
		const s = this.sitze[i], [ox, oz] = dreheY(this.r, s.x, s.z);
		return { x: this.pos.x + ox, y: this.gruppe.position.y + s.y, z: this.pos.z + oz, richtung: this.r + s.richtung };
	}
	// Anfahrt der Schleuse / Fahrt: unterwelt.js setzt Lage, Ort und Fahrt
	stellAuf(x, y, z, r, ort) { this.pos.set(x, y, z); this.r = r; this.ort = ort; }

	// ---------- Angebot und Ein-/Aussteigen ----------
	angebot(p) {
		if (this.fahrt) return null;
		const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
		if (d > this.halbe + 1.2 || Math.abs(p.y - this.pos.y) > 2.2) return null;
		if (this.T.modus?.von === this) return null;
		const frei = this.freierSitz();
		if (frei < 0) return null;
		return { abstand: d, text: frei === 0 ? 'Ins Ruderboot (rudern)' : 'Ins Boot (Mitfahrer)', tue: () => this.steigeEin(frei) };
	}
	// Platz i belegt (von einem Mitspieler)?
	belegt(i) {
		for (const s of this.T.api.andere.values()) {
			const tw = this.T.twVon(s); if (!tw) continue;
			if (i === 0 && Array.isArray(tw.bo) && (tw.bo[7] ?? 0) === this.nr) return true;
			if (Array.isArray(tw.bm) && tw.bm[0] === this.nr && tw.bm[1] === i) return true;
		}
		return false;
	}
	freierSitz() { for (let i = 0; i < this.sitze.length; i++) if (!this.belegt(i)) return i; return -1; }
	steigeEin(sitz) {
		const T = this.T, ich = T.api.ich;
		T.setzeModus({ art: 'boot', von: this, sitz, egoVorher: T.api.kam.ego });
		ich.blick = this.r + this.sitze[sitz].richtung; T.api.kam.gier = this.r; // Kamera hinter den Bug
		if (sitz === 0) { this.v = 0; this.w = 0; }
		T.ton.platsch(0.5);
	}
	einAus(m) {
		if (this.fahrt) { this.T.api.kurzTipp('Nicht während der Fahrt.'); return; }
		if (m.sitz === 0 && Math.abs(this.v) > 0.8) { this.T.api.kurzTipp('Erst langsamer werden.'); return; }
		const ziel = this.ausstieg();
		if (!ziel) { this.T.api.kurzTipp(this.ort === 'halle' ? 'An den Steg rudern, dann aussteigen.' : 'Erst ans Ufer rudern, dann aussteigen.'); return; }
		this.T.modus = null; this.verlassen(m, false, ziel);
	}
	// freie Stelle an Land neben dem Boot
	ausstieg() {
		const T = this.T, grund = T.api.grund;
		if (this.ort === 'halle') return T.unterwelt.trockenBei(this.pos.x, this.pos.z, 14); // unter Tage (12.12. abends): nächster Fahrweg, Steg oder Kai – auch mitten im Kanal und in der Kammer
		for (const [q, l] of [[1.5, 0], [-1.5, 0], [0, this.halbe + 0.8], [0, -this.halbe - 0.8], [2.2, 0.8], [-2.2, 0.8], [2.2, -0.8], [-2.2, -0.8], [0, this.halbe + 1.6]]) {
			const [ox, oz] = dreheY(this.r, q, l), x = this.pos.x + ox, z = this.pos.z + oz;
			if (this.ort === 'halle' ? T.unterwelt.imBecken(x, z, -0.3) : T.imTeich(x, z)) continue;
			const g = grund.boden(x, z, this.pos.y + 0.5, 60);
			if (!g || Math.abs(g.y - this.wasserY()) > 1.6 || grund.blockiert(x, z, 0.35)) continue;
			return { x, y: g.y, z };
		}
		return null;
	}
	verlassen(m, hart = false, ziel = null) {
		const ich = this.T.api.ich, f = ich.figur;
		if (this.fahrt && m.sitz === 0) { // abgebrochen mitten in der Schleusenfahrt (Menü, Zurück zum Start): Boot nach Hause, Schleuse zurück
			this.fahrt = null; const U = this.T.unterwelt; U.maschine = 0; U.schacht?.setzeTiefe(0); U.gitterZiel = 0; this.heimwaerts();
		}
		P.aufrichten(f);
		ziel = ziel || this.ausstieg() || { x: this.pos.x, y: this.pos.y + 0.6, z: this.pos.z };
		ich.pos.set(ziel.x, ziel.y, ziel.z); ich.vy = 0; ich.amBoden = true; ich.tempo = 0;
		if (m.sitz === 0) { this.v = 0; this.w = 0; this.kraft = 0; }
		this.T.api.kam.ego = m.egoVorher;
	}

	// ---------- Rudern (ich sitze im Boot) ----------
	steuere(dt) {
		const T = this.T, m = T.modus, ich = T.api.ich, f = ich.figur;
		if (m.sitz > 0) { // Mitfahrer: der Ruderer bestimmt; ist keiner da, rutsche ich an die Riemen
			if (!this.fremd && !this.fahrt && !this.belegt(0)) { m.sitz = 0; this.v = 0; this.w = 0; T.api.kurzTipp('Du sitzt jetzt an den Riemen.'); }
			else if (this.belegt(m.sitz)) { const f = this.freierSitz(); if (f > 0) m.sitz = f; } // Platz doppelt besetzt: weiterrutschen
		}
		if (m.sitz === 0 && !this.fahrt) {
			const st = T.api.steuer();
			const vor = st.vor, quer = st.quer, aktiv = Math.abs(vor) > 0.1 || Math.abs(quer) > 0.1;
			this.kraft += ((aktiv ? 1 : 0) - this.kraft) * Math.min(1, dt * 3);
			if (aktiv) this.phase += dt * (5.2 + 1.6 * Math.abs(vor));
			const zug = Math.max(0, -Math.cos(this.phase)); // Durchzug: Blätter im Wasser
			const schub = vor * zug * 2.8 * (st.rennen ? 1.35 : 1);
			this.v += (schub - this.v * 0.5 - Math.sign(this.v) * this.v * this.v * 0.12) * dt;
			this.w += (quer * (0.75 + Math.abs(this.v) * 0.15) * (0.4 + zug) - this.w * 1.7) * dt;
			const s = Math.sin(this.phase);
			if (aktiv && this.schlagAlt > 0 && s <= 0) T.ton.ruder(0.9); // Blätter tauchen ein
			this.schlagAlt = s;
			this.bewege(dt);
		}
		// Figur auf den Sitz
		const k = f.groesse / 1.8, s = this.sitzWelt(m.sitz);
		ich.blick = s.richtung;
		const vor = new V3(Math.sin(s.richtung), 0, Math.cos(s.richtung));
		ich.pos.set(s.x - vor.x * 0.1, s.y - 0.835 * k, s.z - vor.z * 0.1); ich.vy = 0; ich.amBoden = true; ich.tempo = 0;
		const g = f.gruppe; g.position.copy(ich.pos); g.rotation.order = 'YXZ'; g.rotation.y = ich.blick; g.rotation.x = 0;
		if (m.sitz === 0) P.rudern(f, this.phase, this.kraft, this.m.ruder); else P.sitzen(f);
	}
	bewege(dt) {
		const sn = Math.sin(this.r), cs = Math.cos(this.r);
		this.r += this.w * dt;
		const nx = this.pos.x + Math.sin(this.r) * this.v * dt, nz = this.pos.z + Math.cos(this.r) * this.v * dt;
		const frei = [0, this.halbe * 0.9, -this.halbe * 0.9].every(l => this.wasser(nx + Math.sin(this.r) * l, nz + Math.cos(this.r) * l))
			&& !this.T.boote.some(b => b !== this && b.ort === this.ort && Math.hypot(b.pos.x - nx, b.pos.z - nz) < 1.7 && Math.hypot(b.pos.x - nx, b.pos.z - nz) < Math.hypot(b.pos.x - this.pos.x, b.pos.z - this.pos.z)); // nicht in ein anderes Boot
		if (frei) { this.pos.x = nx; this.pos.z = nz; }
		else {
			if (Math.abs(this.v) > 0.5) this.T.ton.platsch(Math.min(1, Math.abs(this.v) / 2));
			this.v *= -0.2; this.r -= this.w * dt; this.w *= 0.3;
			if (!this.wasser(this.pos.x, this.pos.z)) { this.pos.x -= sn * 0.05 * Math.sign(this.v || 1); this.pos.z -= cs * 0.05 * Math.sign(this.v || 1); }
		}
		this.pos.y = this.wasserY();
		// Schleuse in Sicht? unterwelt.js prüft Anfahrt und Ausfahrt
		this.T.unterwelt.pruefeBoot(this, dt);
	}

	tipp(m, geraet) {
		if (this.fahrt) return this.fahrt.text || '';
		if (m.sitz > 0) return 'Mitfahrer · ' + (geraet === 'pad' ? 'Y' : 'E') + ': aussteigen';
		const hinweis = this.T.unterwelt.bootHinweis(this);
		if (hinweis) return hinweis;
		return geraet === 'handy' ? 'Knüppel: rudern und lenken' : geraet === 'pad' ? 'Stick: rudern/lenken · Y: aussteigen' : 'W/S: rudern · A/D: lenken · Shift: kräftig · E: aussteigen';
	}
	kamZiel(m) { return { ziel: new V3(this.pos.x, this.gruppe.position.y + 1.25, this.pos.z), abstand: 5.2 }; }
	ego(m, auge) {
		const f = this.T.api.ich.figur;
		f.kopfAus(true); f.gruppe.visible = true;
		f.gruppe.updateWorldMatrix(true, false); f.augeLokal(auge, m.sitz === 0 ? 0.06 : 0.16, -0.02); f.gruppe.localToWorld(auge);
		return true;
	}
	// Der Ruderer sitzt mit dem Rücken zum Bug und schaut in Fahrtrichtung über sich hinweg: Rumpf ausblenden, Arme und Beine bleiben (main.js)
	egoOhneRumpf(m) { return m.sitz === 0; }
	stand(s) {
		const m = this.T.modus;
		if (m?.von !== this) return;
		if (m.sitz === 0) s.bo = [r2(this.pos.x), r2(this.pos.y), r2(this.pos.z), r2(this.r), r2(this.phase % (Math.PI * 2)), r2(this.kraft), this.ort === 'halle' ? 1 : this.ort === 'fahrt' ? 2 : 0, this.nr];
		else s.bm = [this.nr, m.sitz];
	}

	// ---------- jedes Bild ----------
	update(dt, jetzt, nah) {
		const T = this.T, ich = T.api.ich;
		// rudert ein Mitspieler? Dann liegt das Boot dort, wo er es meldet
		let fremd = null, bo = null;
		for (const s of T.api.andere.values()) { const tw = T.twVon(s); if (Array.isArray(tw?.bo) && tw.bo.length >= 7 && tw.bo.every(Number.isFinite) && (tw.bo[7] ?? 0) === this.nr) { fremd = s.id; bo = tw.bo; break; } }
		const ichRudere = T.modus?.von === this && T.modus.sitz === 0;
		if (fremd && ichRudere) { if (fremd < ich.id) { T.api.kurzTipp('Das Boot hat schon jemand.'); T.beende(); } else fremd = null; }
		this.fremd = fremd;
		if (fremd && bo) {
			const a = Math.min(1, dt * 8);
			this.pos.x += (bo[0] - this.pos.x) * a; this.pos.y += (bo[1] - this.pos.y) * a; this.pos.z += (bo[2] - this.pos.z) * a;
			this.r = zumWinkel(this.r, bo[3], a); this.phase = bo[4]; this.kraft = bo[5];
			this.ort = bo[6] === 1 ? 'halle' : bo[6] === 2 ? 'fahrt' : 'teich';
			if (Math.abs(bo[0] - this.pos.x) > 30 || Math.abs(bo[2] - this.pos.z) > 30) { this.pos.set(bo[0], bo[1], bo[2]); this.r = bo[3]; }
		}
		// leer unter Tage oder abgetrieben: zurück an die Sitzecke
		const leer = !fremd && !(T.modus?.von === this) && !this.fahrt;
		if (leer && (this.ort !== 'teich' || T.uferAbstand(this.pos.x, this.pos.z) > 25)) {
			this.leerSeit += dt;
			if (this.leerSeit > 4) this.heimwaerts();
		} else this.leerSeit = 0;
		if (leer && this.ort === 'teich') { this.v *= Math.max(0, 1 - dt * 0.8); if (Math.abs(this.v) > 0.02) this.bewege(dt); else this.v = 0; this.kraft *= 0.9; }
		this.setze();
		// Mitspieler im Boot: Haltung
		for (const s of T.api.andere.values()) {
			const tw = T.twVon(s); if (!tw || s.imAuto >= 0) continue;
			if (Array.isArray(tw.bo) && (tw.bo[7] ?? 0) === this.nr) { P.rudern(s.figur, this.phase, this.kraft, this.m.ruder); s.figur.gruppe.rotation.x = 0; }
			else if (Array.isArray(tw.bm) && tw.bm[0] === this.nr) P.sitzen(s.figur);
		}
		// Bugwelle und Ruderspritzer
		const fahrt = Math.abs(this.v) + (fremd ? bo[5] : 0);
		this.wellenT -= dt;
		if (this.ort === 'teich' && fahrt > 0.25 && this.wellenT <= 0) { this.wellenT = 0.55; T.natur.welle(this.pos.x + Math.sin(this.r) * this.halbe, this.pos.z + Math.cos(this.r) * this.halbe, 0.6); }
		if (fremd && this.kraft > 0.3 && Math.sin(this.phase) < 0 && this.schlagAlt >= 0) T.ton.ruder(nachAbstand(T.api.camera.position.distanceTo(this.pos), 35));
		if (fremd) this.schlagAlt = Math.sin(this.phase);
	}
	heimwaerts() {
		this.ort = 'teich'; this.pos.set(this.heim.x, this.T.W, this.heim.z); this.r = this.heim.r; this.v = this.w = 0; this.kraft = 0; this.leerSeit = 0;
	}
}
const r2 = v => Math.round(v * 100) / 100;
