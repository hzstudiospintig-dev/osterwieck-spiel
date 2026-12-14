// MAULWURFSALARM (14.12.2026, Wunsch Ole): eigenes Verräter-Spiel im Mehrspieler, komplett in Ego-Sicht. Tief unter der Talwiese liegt
// „Stollen 7“, ein Forschungsbergwerk mit zwölf Räumen (karte.js, halle.js). Alle sind Bergwichtel mit Kostüm (wichtel.js) – Namen gibt es
// im Spiel nicht. Die Kumpel erledigen Aufgaben (aufgaben.js), ein oder zwei Maulwürfe schalten sie heimlich aus, kriechen durch Schächte
// und sabotieren (Licht aus = kaum noch Sicht, Bewetterung, Störsender). Wer einen Fund meldet oder die Alarmglocke läutet, ruft alle zum
// Treffen: besprechen, abstimmen, einer fliegt raus. Wer ausgeschaltet ist, macht als Geist weiter. Regeln und Ablauf entscheidet allein die
// Spielleitung beim Gastgeber (regeln.js); dieses Modul ist die Seite jedes Spielers: Laufen, Sicht, Bedienung, Netz, Verbindung zum Spiel.
//
// Einbau: hängt sich wie der Fallstein als weiteres Teil an die Talwiese (deren Steuer-Modus, Hinweise, Überblendung und das Netzfeld „tw“
// es mitbenutzt). Zugang: Tür in der Untergrund-Basis (ZUGANG), Schnellmenü-Eintrag oder ?maulwurf=1. Die Halle liegt 300 m unter der
// Talwiese; solange man drin ist, zeichnet die Kamera nur die Ebene der Halle (stoff.js, EBENE) – die Welt oben kostet dann nichts.
// Netz: Nachrichten { t: 'mw', … } laufen über das vorhandene Netz (netz.js); dafür wird netz.beiNachricht einmal umhüllt.
import * as THREE from 'three';
import { Leitung, WEIT, MIN } from './regeln.js';
import * as K from './karte.js';
import { baueHalle } from './halle.js';
import { baueWichtel, kostuemBild, AUGE } from './wichtel.js';
import { SICHT, EBENE } from './stoff.js';
import { Anzeige } from './anzeige.js';
import { klang } from './ton.js';
import { pruefeKostuem } from './kostueme.js';
import { KNOPF } from '../touch.js';
import { Pruefbot } from './bot.js';

export const NAME = 'Maulwurfsalarm';
const TIEFE = -300;                    // Bodenhöhe der Halle in der Welt
const TEMPO = 4.6, RADIUS = 0.33;      // Lauftempo (alle gleich, kein Sprint) und Körperradius
const SICHTWEITE = { normal: 30, dunkel: 4.4, maulwurf: 34, geist: 40, schacht: 10 }; // ab hier ist es schwarz (m); der Übergang beginnt bei der Hälfte
// Zugang in der Untergrund-Basis: das Tor „SEKTOR B“ im Vorraum „Schleuse B“ am Südgang (Paket A, src/talwiese/anschluss_b.txt). Dort meldet
// sich dieses Spiel an (talwiese.anschlussB.registriere). Nur falls es den Anschluss nicht gibt, entsteht ersatzweise eine eigene Tür an
// derselben Stelle (Maße der Talwiese-Halle: Ort lx, lz und Drehung).
export const ZUGANG = { lx: -69.6, lz: -46, r: Math.PI / 2 };
const SPERR_TASTEN = new Set(['KeyV', 'KeyG', 'KeyT', 'KeyC', 'KeyH', 'KeyL', 'KeyJ', 'Space']); // Tasten des Hauptspiels, die im Stollen nichts tun dürfen

export function starteMaulwurf(T) {
	if (!T) return null;
	return new Maulwurf(T);
}

class Maulwurf {
	constructor(T) {
		this.T = T; const a = T.api;
		this.ORT = new THREE.Vector3(Math.round(T.mitte.x - K.B / 2), TIEFE, Math.round(T.mitte.z - K.T / 2)); // Ecke (0, 0) der Karte in der Welt
		this.drin = false; this.z = null; this.p = { x: 100, z: 8 }; this.ichId = a.ich.id;
		this.rest = 0; this.lokal = { cd: 0, sc: 0, kn: 0, sa: 0 };
		this.wichtel = new Map(); this.funde = new Map(); this.halle = null; this.tuer = null;
		this.zeit = 0; this.hudT = 0; this.rufT = 0; this.schrittWeg = 0; this.tpAlt = null; this.akt = null; this.stickT = 0; this.hopT = 0;
		this.A = new Anzeige(this);
		// Spielleitung: nur beim Gastgeber (oder wer ganz ohne Netz spielt)
		if (a.netz.istGastgeber || !a.netz.aktiv) {
			this.L = new Leitung({ sende: (id, m) => this.stelleZu(id, m), ort: id => this.ortVon(id) });
			this.fehlt = new Map(); // Kennung → seit wann (s) nicht mehr im Stollen gesehen
			// eigener Takt im Hintergrund (Worker): die Leitung läuft weiter, auch wenn der Gastgeber kurz das Fenster wechselt
			let zuletzt = performance.now();
			this.takt = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),250)'], { type: 'text/javascript' })));
			this.takt.onmessage = () => { const jetzt = performance.now(), dt = Math.min(1, (jetzt - zuletzt) / 1000); zuletzt = jetzt; try { this.leite(dt); } catch (e) { console.warn(NAME + ': Leitung', e); } };
		}
		// Netz: eigene Nachrichten abzweigen, alles andere geht unverändert an main.js
		const alt = a.netz.beiNachricht;
		a.netz.beiNachricht = (id, m) => { if (m && m.t === 'mw') { try { this.vomNetz(id, m); } catch (e) { console.warn(NAME + ': Netz', e); } return; } alt(id, m); };
		addEventListener('keydown', e => this.beiTaste(e), true); // vor main.js (Fangphase): im Stollen gelten eigene Tasten
		addEventListener('beforeunload', () => { if (this.drin) this.funk({ a: 'raus' }); });
		this.bot = new Pruefbot(this);
		if (this.bot.auto) this.bot.an(this.bot.auto); // ?maulwurf=bot: Prüfbot steuert diese Figur
		T.teile.push(this);
		if (window.spiel) window.spiel.maulwurf = this;
		this.autoStart = new URLSearchParams(location.search).has('maulwurf');
	}

	// ---------- Orte ----------
	ortLokal() { return this.p; }
	blick() { return this.T.api.kam.gier; }
	inWelt(x, z, y = 0) { return new THREE.Vector3(this.ORT.x + x, TIEFE + y, this.ORT.z + z); }
	// Ort eines Spielers in Kartenmaßen (für die Leitung): ich selbst genau, die anderen aus ihrem letzten Funk
	ortVon(id) {
		const a = this.T.api;
		if (id === a.ich.id) return this.drin ? this.p : null;
		const s = a.andere.get(id); if (!s || !s.da || !s.tw?.mw) return null;
		return { x: s.ziel.x - this.ORT.x, z: s.ziel.z - this.ORT.z };
	}
	imStollen(p) { return p.y < TIEFE + 30 && p.y > TIEFE - 5; }
	drinnen() { return this.drin; } // fürs Wetter: unter Tage kein Regen

	// ---------- Netz ----------
	funk(m) { m.t = 'mw'; const a = this.T.api; if (this.L) this.L.empfange(a.ich.id, m); else a.netz.sende(m); }
	sende(m) { klang.klick(); this.funk(m); }
	stelleZu(id, m) { const a = this.T.api; if (id === a.ich.id) queueMicrotask(() => this.neuerStand(m)); else a.netz.sendeAn(id, m); }
	vomNetz(id, m) {
		if (this.L) { if (id !== 'gastgeber' && this.T.api.andere.has(id)) { this.fehlt.delete(id); this.L.empfange(id, m); } }
		else if (m.a === 'z') this.neuerStand(m);
	}
	// Leitung (Gastgeber), viermal je Sekunde: Wer den Stollen verlassen hat oder aus dem Spiel verschwunden ist, scheidet aus; dann der Takt der Regeln
	leite(dt) {
		const a = this.T.api, L = this.L; if (a.zustand() !== 'spiel' || !L.sp.size) return;
		for (const id of [...L.sp.keys()]) {
			const da = id === a.ich.id ? this.drin : !!a.andere.get(id)?.tw?.mw;
			if (da) { this.fehlt.delete(id); continue; }
			const t = (this.fehlt.get(id) || 0) + dt; this.fehlt.set(id, t);
			if (t > (id === a.ich.id ? 0 : a.andere.has(id) ? 6 : 12)) { this.fehlt.delete(id); L.austritt(id); } // Verbindung weg: 12 s Zeit zum Wiederverbinden
		}
		L.tick(dt);
	}

	// ---------- Stand vom Gastgeber ----------
	neuerStand(z) {
		if (!this.drin) { if (!this.wechsel) this.funk({ a: 'raus' }); return; }
		const alt = this.z, a = this.T.api, ich = z.sp.find(s => s.id === a.ich.id);
		if (!ich) return; // gilt nicht (mehr) für mich
		this.z = z; this.rest = z.rest; this.lokal.cd = z.ich.cd; this.lokal.sc = z.ich.sc; this.lokal.kn = z.kn; this.lokal.sa = z.sa?.r ?? 0;
		const altIch = alt?.sp.find(s => s.id === a.ich.id);
		// an den Platz stellen: Rundenstart und Treffen (Tisch in der Kaue), Rundenende (Einfahrt)
		if (z.tp !== this.tpAlt) {
			const ersteMal = this.tpAlt === null; this.tpAlt = z.tp;
			if (!(ersteMal && z.ph === 'lobby')) { const pl = (z.ph === 'lobby' ? K.LOBBY_PLAETZE : K.TISCH_PLAETZE)[ich.pl % 6]; this.setzeOrt(pl.x, pl.z, pl.r); this.A.schliesse(true); }
		}
		if (z.ich.ve >= 0 && z.ich.ve !== alt?.ich.ve) { const s = K.SCHAECHTE[z.ich.ve]; this.setzeOrt(s.x, s.z); klang.schacht(); }
		else if (alt && alt.ich.ve >= 0 && z.ich.ve < 0) klang.schacht();
		// Ereignisse: Töne und Meldungen
		if (alt) {
			if (z.ph !== alt.ph) {
				if (z.ph === 'rolle') klang.rolle(z.ich.ro === 'm');
				if (z.ph === 'treffen') klang.glocke();
				if (z.ph === 'ende') (z.ich.ro && (z.en.sieg === 'kumpel') !== (z.ich.ro === 'm') ? klang.sieg : klang.niederlage)();
				if (z.ph === 'spiel' && alt.ph === 'rolle') this.A.meldung(z.ue ? 'Übungsrunde: sieh dich um, probiere die Aufgaben.' : z.ich.ro === 'm' ? 'Unauffällig bleiben. Q schaltet aus.' : 'An die Arbeit! Deine Aufgaben stehen links oben.', 4000);
			}
			if (altIch?.l && !ich.l && z.ph === 'spiel') { klang.aus(); this.A.roterBlitz(); this.A.schliesse(true); this.A.meldung('Du wurdest ausgeschaltet. Als Geist kannst du deine Aufgaben weitermachen.', 5000, true); }
			if (z.ph === 'spiel' && alt.ph === 'ergebnis' && !ich.l && alt.er?.raus === ich.id) this.A.meldung('Du wurdest hinausgewählt. Als Geist kannst du zusehen' + (z.ich.ro === 'k' ? ' und deine Aufgaben weitermachen.' : '.'), 5000, true);
			if (z.sa && !alt.sa) { (z.sa.a === 'licht' ? klang.lichtAus : klang.sabotage)(); this.A.meldung(K.SABOTAGEN[z.sa.a].name + '!', 3500, true); }
			if (!z.sa && alt.sa && z.ph === 'spiel') { klang.repariert(); this.A.meldung('Repariert.', 1800); }
			if (z.ph === 'treffen' && alt.ph === 'treffen') { const n = z.sp.filter(s => s.g).length; if (n > alt.sp.filter(s => s.g).length) klang.stimme(); }
			if (z.ph === 'spiel' && alt.ph === 'spiel' && z.ich.au.filter(q => q.f).length > alt.ich.au.filter(q => q.f).length) klang.fertig();
		}
		if (z.ph === 'lobby') { try { localStorage.setItem('maulwurf-kostuem', JSON.stringify({ f: ich.f, h: ich.h, z: ich.z })); } catch { /* egal */ } }
		this.A.phase(z); this.A.stand(z); this.akt = null;
	}
	bild(k) { return kostuemBild(this.T.api.renderer, k); }
	setzeOrt(x, z, r) { const a = this.T.api; this.p = { x, z }; a.ich.pos.set(this.ORT.x + x, TIEFE, this.ORT.z + z); if (r !== undefined) { a.kam.gier = a.ich.blick = r; a.kam.neig = 0.3; } }

	// ---------- Betreten und Verlassen ----------
	kannBetreten() { const a = this.T.api; return !this.drin && !this.wechsel && !this.T.modus && a.ich.imAuto < 0 && !a.ich.bank && a.zustand() === 'spiel'; }
	betrete(vomTor = false) {
		const T = this.T, a = T.api; if (!this.kannBetreten()) { if (!this.drin) a.kurzTipp(NAME + ': erst aussteigen bzw. aufstehen.'); return false; }
		this.wechsel = true; T.setzeModus({ art: 'maulwurf', von: this });
		T.blende(true, 0.5, () => {
			if (T.modus?.von !== this) { this.wechsel = false; T.blende(false, 0.3); return; } // inzwischen abgebrochen
			if (!this.halle) { this.halle = baueHalle(this.ORT); a.scene.add(this.halle.gruppe); SICHT.ursprung.value.copy(this.ORT); }
			this.halle.gruppe.visible = true;
			this.rueck = { pos: a.ich.pos.clone(), gier: a.kam.gier, ego: a.kam.ego, zoom: a.kam.zoom, neig: a.kam.neig };
			const an = vomTor && this.anschluss?.ankunft; if (an && Number.isFinite(an.x + an.y + an.z)) { this.rueck.pos.set(an.x, an.y, an.z); if (Number.isFinite(an.blick)) this.rueck.gier = an.blick; } // durchs Tor gekommen: Rückkehr an den Ankunftspunkt der Basis
			this.drin = true; this.wechsel = false; this.z = null; this.tpAlt = null; this.ichId = a.ich.id; this.rufT = 0;
			a.camera.layers.set(EBENE); a.kam.ego = true;
			const pl = K.LOBBY_PLAETZE[Math.floor(Math.random() * 6)]; this.setzeOrt(pl.x + (Math.random() - 0.5), pl.z + (Math.random() - 0.5), pl.r);
			SICHT.weit.value = SICHTWEITE.normal; SICHT.lampe.value = 0; SICHT.ton.value.set(1, 1, 1);
			this.A.zeigeHud(true);
			this.melde();
			a.kurzTipp('Stollen 7 – ' + NAME + '. Kostüm an der Garderobe, Start an der grünen Tafel.', 5000);
			T.blende(false, 0.7);
		});
		return true;
	}
	melde() { let k = null; try { k = pruefeKostuem(JSON.parse(localStorage.getItem('maulwurf-kostuem'))); if (!localStorage.getItem('maulwurf-kostuem')) k = null; } catch { /* egal */ } this.funk({ a: 'bei', ...(k ? { k } : null) }); }
	// freiwillig hinaus (Förderkorb, Menü): zurück dorthin, wo man hereinkam
	verlasse() {
		const T = this.T, a = T.api; if (!this.drin || this.wechsel) return;
		this.wechsel = true;
		T.blende(true, 0.5, () => {
			const r = this.rueck; this.raeumeAuf();
			if (T.modus?.von === this) T.modus = null;
			if (r) { a.ich.pos.copy(r.pos); a.kam.gier = a.ich.blick = r.gier; a.ich.vy = 0; a.ich.amBoden = true; a.ich.figur.gruppe.position.copy(a.ich.pos); }
			this.wechsel = false;
			T.blende(false, 0.7);
		});
	}
	// die Talwiese hat den Modus beendet (zurück zum Start, ins Fahrzeug geholt …): alles zurückstellen
	verlassen() { this.raeumeAuf(); }
	raeumeAuf() {
		if (!this.drin) return; const a = this.T.api, r = this.rueck;
		this.funk({ a: 'raus' }); this.drin = false; this.z = null; this.bot.aus();
		a.camera.layers.set(0);
		if (r) { a.kam.ego = r.ego; a.kam.zoom = r.zoom; a.kam.neig = r.neig; }
		this.A.zeigeHud(false);
		if (this.halle) this.halle.gruppe.visible = false;
		for (const w of this.wichtel.values()) w.loesche(); this.wichtel.clear();
		for (const w of this.funde.values()) w.loesche(); this.funde.clear();
	}
	einstellungen() { document.getElementById('einstStart')?.click(); }

	// ---------- Laufen (jedes Bild, solange der Modus läuft) ----------
	steuere(dt) {
		const a = this.T.api, ich = a.ich;
		ich.vy = 0; ich.amBoden = true; ich.tempo = 0;
		if (!this.drin) { ich.figur.gruppe.position.copy(ich.pos); return; } // Überblendung läuft noch
		a.kam.ego = true;
		const z = this.z, ph = z?.ph || 'lobby', me = z?.sp.find(s => s.id === ich.id), torZu = ph !== 'lobby';
		const fensterSperrt = this.A.offen && this.A.offen !== 'karte';
		const darf = (ph === 'lobby' || ph === 'spiel') && !fensterSperrt && !(z && z.ich.ve >= 0);
		const st = a.steuer();
		if (z && z.ich.ve >= 0 && ph === 'spiel' && !fensterSperrt) { // im Schacht: links/rechts springt zur nächsten Klappe
			const r = Math.abs(st.quer) > 0.6 ? Math.sign(st.quer) : 0;
			if (r && !this.hopT) { this.hopT = 1; this.schachtWeiter(-r); } else if (!r) this.hopT = 0;
		}
		const staerke = Math.min(1, Math.hypot(st.vor, st.quer));
		if (darf && staerke > 0.05) {
			const s = Math.sin(a.kam.gier), c = Math.cos(a.kam.gier), l = Math.hypot(st.vor, st.quer);
			const dx = (s * st.vor + c * st.quer) / l, dz = (c * st.vor - s * st.quer) / l, w = TEMPO * (me && !me.l ? 1.15 : 1) * staerke * dt, p = this.p;
			let ging = false;
			if (K.frei(p.x + dx * w, p.z + dz * w, RADIUS, torZu)) { p.x += dx * w; p.z += dz * w; ging = true; }
			else if (dx && K.frei(p.x + Math.sign(dx) * Math.abs(dx) * w, p.z, RADIUS, torZu)) { p.x += dx * w; ging = true; }
			else if (dz && K.frei(p.x, p.z + dz * w, RADIUS, torZu)) { p.z += dz * w; ging = true; }
			if (ging) { ich.tempo = TEMPO * staerke; this.schrittWeg += w; if (this.schrittWeg > 1.5) { this.schrittWeg = 0; if (!me || me.l) klang.schritt(); } }
		}
		// nie in einer Wand stecken (Tor geht zu, Versetzen): zurück an den eigenen Platz
		if (!K.frei(this.p.x, this.p.z, RADIUS * 0.6, torZu) && !(z && z.ich.ve >= 0)) { const pl = (torZu ? K.TISCH_PLAETZE : K.LOBBY_PLAETZE)[(me?.pl || 0) % 6]; this.p = { x: pl.x, z: pl.z }; }
		ich.pos.set(this.ORT.x + this.p.x, TIEFE, this.ORT.z + this.p.z); ich.blick = a.kam.gier;
		ich.figur.gruppe.position.copy(ich.pos);
	}
	// Ego-Sicht: Auge des Wichtels (Geister schweben etwas höher, im Schacht schaut man knapp über dem Boden durch das Gitter)
	ego(m, auge) {
		if (!this.drin) return false;
		const a = this.T.api, me = this.z?.sp.find(s => s.id === a.ich.id), imSchacht = this.z && this.z.ich.ve >= 0;
		auge.set(a.ich.pos.x, TIEFE + (imSchacht ? 0.32 : me && !me.l ? AUGE + 0.2 + Math.sin(this.zeit * 2) * 0.05 : AUGE), a.ich.pos.z);
		a.ich.figur.gruppe.visible = false;
		return true;
	}
	kamZiel() { return null; }
	springe() { }
	einAus() { this.tue('nutzen'); }
	tipp(m, geraet) {
		if (!this.drin) return 'Es geht hinab in den Stollen …';
		if (!this.z) return 'Warte auf den Gastgeber …';
		if (this.A.offen) return '';
		const k = this.aktionen().nutzen; if (!k) return this.z.ph === 'lobby' ? 'Grüne Tafel: Runde starten · Garderobe: Kostüm · Förderkorb: zurück' : '';
		return (geraet === 'pad' ? 'Y: ' : geraet === 'handy' ? '' : 'E: ') + k.text + (k.an ? '' : ' (' + k.grund + ')');
	}
	// Netzfeld „tw“ (Aufruf durch die Talwiese): Ich bin im Stollen – daran erkennt die Leitung, wer noch da ist, und die anderen, wen sie als Wichtel zeichnen
	stand(s) { if (this.drin) s.mw = 1; }

	// ---------- Was kann ich gerade tun? ----------
	// Punkte meiner offenen Aufgaben (für Karte und Marken): [{ x, z, s: Station, i: Nummer in meiner Liste }]
	zielPunkte() {
		const z = this.z; if (!z || z.ph !== 'spiel') return [];
		return z.ich.au.map((q, i) => ({ q, i })).filter(e => !e.q.f).map(e => { const s = K.AUFGABEN[e.q.a].sch[e.q.st]; return { x: K.STATIONEN[s].x, z: K.STATIONEN[s].z, s, i: e.i }; });
	}
	aktionen() {
		if (this.akt && this.zeit - this.akt.t < 0.12) return this.akt;
		const a = this.T.api, z = this.z, p = this.p, akt = { t: this.zeit, nutzen: null, melden: null, kill: null, sab: null };
		this.akt = akt; if (!z) return akt;
		const me = z.sp.find(s => s.id === a.ich.id); if (!me) return akt;
		const ab = q => Math.hypot(q.x - p.x, q.z - p.z), I = z.ich, mw = I.ro === 'm', lebe = !!me.l;
		let best = null; const biete = (d, e) => { if (!best || d < best.d) best = { d, ...e }; };
		if (z.ph === 'lobby') {
			if (ab(K.davor(K.LOBBY.garderobe)) < 2.3) biete(ab(K.davor(K.LOBBY.garderobe)), { art: 'garderobe', text: 'Garderobe: Kostüm wählen', an: true });
			if (ab(K.davor(K.LOBBY.tafel)) < 2.6) biete(ab(K.davor(K.LOBBY.tafel)), { art: 'tafel', text: 'Starttafel: Einstellungen und Start', an: true });
			if (ab(K.davor(K.LOBBY.korb)) < 2.3) biete(ab(K.davor(K.LOBBY.korb)), { art: 'korb', text: 'Förderkorb: Stollen verlassen', an: true });
		} else if (z.ph === 'spiel') {
			if (I.ve >= 0) best = { d: 0, art: 'raus', text: 'Aus dem Schacht steigen (A/D: nächste Klappe)', an: true };
			else {
				if (z.sa && !me.zu) K.SABOTAGEN[z.sa.a].tafeln.forEach((t, i) => { if (!z.sa.te[i] && ab(t) < WEIT.tafel) biete(ab(t) - 1, { art: 'rep', i, text: 'Reparieren: ' + K.SABOTAGEN[z.sa.a].kurz, an: true }); });
				for (const e of this.zielPunkte()) if (ab(e) < WEIT.station) biete(ab(e), mw ? { art: 'schein', text: K.STATIONEN[e.s].name + ' (nur zum Schein)', an: true } : { art: 'aufgabe', i: e.i, s: e.s, text: 'Aufgabe: ' + K.STATIONEN[e.s].name, an: true });
				if (mw && lebe) K.SCHAECHTE.forEach((s, v) => { if (ab(s) < WEIT.schacht) biete(ab(s), { art: 'schacht', v, text: 'In den Schacht steigen', an: true }); });
				if (lebe && ab(K.GLOCKE) < WEIT.glocke) { const grund = z.sa ? 'erst die Sabotage beheben' : this.lokal.kn > 0 ? 'bereit in ' + Math.ceil(this.lokal.kn) + ' s' : I.no <= 0 ? 'kein Notfall-Treffen mehr übrig' : ''; biete(ab(K.GLOCKE), { art: 'glocke', text: 'Alarmglocke läuten (noch ' + I.no + ')', an: !grund, grund }); }
				// Fund melden
				if (lebe) { let l = null; for (const q of z.le) { const d = ab(q); if (d < WEIT.melden && (!l || d < l.d) && K.sichtFrei(p.x, p.z, q.x, q.z)) l = { d, id: q.id }; } akt.melden = { an: !!l, id: l?.id }; }
				// Ausschalten: der nächste lebende Kumpel in Reichweite und Sicht
				if (mw && lebe) {
					let ziel = null;
					for (const s of z.sp) { if (!s.l || s.v || s.id === a.ich.id || I.pa.includes(s.id)) continue; const o = this.ortVon(s.id); if (!o) continue; const d = ab(o); if (d < WEIT.kill && (!ziel || d < ziel.d) && K.sichtFrei(p.x, p.z, o.x, o.z)) ziel = { d, id: s.id }; }
					akt.kill = { an: !!ziel && this.lokal.cd <= 0, id: ziel?.id, text: this.lokal.cd > 0 ? 'Ausschalten ' + Math.ceil(this.lokal.cd) + ' s' : 'Ausschalten' };
				}
			}
			if (mw) akt.sab = { an: !z.sa && this.lokal.sc <= 0, text: this.lokal.sc > 0 && !z.sa ? 'Sabotage ' + Math.ceil(this.lokal.sc) + ' s' : 'Sabotage' };
		}
		akt.nutzen = best;
		return akt;
	}
	schachtWeiter(richtung) {
		const z = this.z; if (!z || z.ich.ve < 0) return;
		const netz = K.SCHAECHTE.map((s, i) => i).filter(i => K.SCHAECHTE[i].netz === K.SCHAECHTE[z.ich.ve].netz), n = netz.indexOf(z.ich.ve);
		this.sende({ a: 'vent', v: netz[(n + richtung + netz.length) % netz.length] });
	}
	// Aktion auslösen (Taste, Knopf, Controller)
	tue(name) {
		if (!this.drin) return; const z = this.z;
		if (name === 'pause') { if (this.A.offen === 'pause') this.A.schliesse(); else if (!this.A.zwingend) this.A.pause(); return; }
		if (name === 'karte') { if (this.A.offen === 'karte') this.A.schliesse(); else if (!this.A.offen) this.A.karte(); return; }
		if (!z || this.A.offen) return;
		this.akt = null; const akt = this.aktionen();
		if (name === 'melden') { if (akt.melden?.an) this.sende({ a: 'meld', l: akt.melden.id }); return; }
		if (name === 'kill') { if (akt.kill?.an) this.sende({ a: 'kill', z: akt.kill.id }); return; }
		if (name === 'sab') { if (akt.sab) this.A.sabotage(); return; }
		const k = akt.nutzen; if (name !== 'nutzen' || !k) return;
		if (!k.an) { this.A.meldung(k.grund || 'Geht gerade nicht.', 1800); return; }
		if (k.art === 'garderobe') this.A.garderobe();
		else if (k.art === 'tafel') this.A.starttafel();
		else if (k.art === 'korb') this.verlasse();
		else if (k.art === 'raus') this.sende({ a: 'vent', v: -1 });
		else if (k.art === 'schacht') this.sende({ a: 'vent', v: k.v });
		else if (k.art === 'glocke') this.sende({ a: 'not' });
		else if (k.art === 'schein') this.A.meldung('Du tust nur so, als würdest du arbeiten …', 2200);
		else if (k.art === 'aufgabe') { const s = K.STATIONEN[k.s]; this.A.spiel(s.art, s.name, () => this.sende({ a: 'auf', i: k.i }), {}); }
		else if (k.art === 'rep') { const art = z.sa.a; this.A.spiel(art === 'licht' ? 'licht' : art === 'luft' ? 'code' : 'frequenz', 'Reparieren: ' + K.SABOTAGEN[art].name, () => this.sende({ a: 'rep', i: k.i }), { stellen: 5 }); }
	}

	// ---------- Tastatur (Fangphase, vor main.js) ----------
	beiTaste(e) {
		if (!this.drin || e.target instanceof HTMLInputElement) return;
		const se = document.getElementById('sEinst'); if (se && !se.hidden) return; // Einstellungen des Spiels sind offen
		const c = e.code, schluck = () => { e.preventDefault(); e.stopImmediatePropagation(); };
		if (this.A.offen) {
			if (e.repeat && c !== 'ArrowLeft' && c !== 'ArrowRight' && c !== 'ArrowUp' && c !== 'ArrowDown') { if (this.A.offen !== 'karte') schluck(); return; }
			if ((c === 'KeyM' && this.A.offen === 'karte') || (c === 'Tab' && this.A.offen === 'pause')) { this.A.schliesse(); schluck(); return; }
			if (this.A.taste(c)) { schluck(); return; }
		}
		const tat = { KeyE: 'nutzen', KeyR: 'melden', KeyQ: 'kill', KeyF: 'sab', KeyM: 'karte', Tab: 'pause' }[c];
		if (tat) { if (!e.repeat) this.tue(tat); schluck(); return; }
		if (SPERR_TASTEN.has(c)) schluck();
	}
	// ---------- Controller (Haken in main.js, einmal je Bild): true = im Stollen, main.js macht mit dem Controller nichts weiter ----------
	padSteuer(pad, dt, jetzt) {
		if (!this.drin) return false;
		const a = this.T.api, A = this.A;
		if (A.offen) {
			const sx = Math.abs(pad.lx) > 0.6 ? Math.sign(pad.lx) : 0, sy = Math.abs(pad.ly) > 0.6 ? Math.sign(pad.ly) : 0;
			if ((sx || sy) && jetzt - this.stickT > 240) { this.stickT = jetzt; A.schritt(sy ? 0 : sx, sy); } else if (!sx && !sy) this.stickT = 0;
			if (pad.gedrueckt(KNOPF.LINKS)) A.schritt(-1, 0); if (pad.gedrueckt(KNOPF.RECHTS)) A.schritt(1, 0); if (pad.gedrueckt(KNOPF.HOCH)) A.schritt(0, -1); if (pad.gedrueckt(KNOPF.RUNTER)) A.schritt(0, 1);
			if (pad.gedrueckt(KNOPF.A)) A.ok(); else if (pad.gedrueckt(KNOPF.B) || pad.gedrueckt(KNOPF.MENUE) || (A.offen === 'karte' && pad.gedrueckt(KNOPF.LB))) A.schliesse();
			if (A.offen !== 'karte') return true;
		}
		if (pad.rx || pad.ry) { a.kam.gier -= pad.rx * dt * 2.6; a.kam.neig = THREE.MathUtils.clamp(a.kam.neig + pad.ry * dt * 1.6, -0.12, 1.35); a.kam.mausZeit = jetzt; }
		if (pad.gedrueckt(KNOPF.Y)) this.tue('nutzen');
		if (pad.gedrueckt(KNOPF.B) && !A.offen) this.tue('melden');
		if (pad.gedrueckt(KNOPF.X)) this.tue('kill');
		if (pad.gedrueckt(KNOPF.RB)) this.tue('sab');
		if (pad.gedrueckt(KNOPF.LB) && !A.offen) this.tue('karte');
		if (pad.gedrueckt(KNOPF.MENUE) && !A.offen) this.tue('pause');
		if (this.z && this.z.ich.ve >= 0) { if (pad.gedrueckt(KNOPF.LINKS)) this.schachtWeiter(-1); if (pad.gedrueckt(KNOPF.RECHTS)) this.schachtWeiter(1); }
		return true;
	}

	// ---------- Zugang in der Basis ----------
	baueTuer() {
		const U = this.T.unterwelt; if (!U?.inWelt) return;
		const g = new THREE.Group(), c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
		x.fillStyle = '#14171c'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#ffd21e'; x.fillRect(0, 0, 512, 10); x.fillRect(0, 118, 512, 10);
		x.font = '800 56px system-ui, "Segoe UI", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MAULWURFSALARM', 256, 58, 490);
		x.font = '600 20px system-ui, sans-serif'; x.fillStyle = '#fff'; x.fillText('Stollen 7 · Förderkorb · 3 bis 6 Spieler', 256, 100, 490);
		const bild = new THREE.CanvasTexture(c); bild.colorSpace = THREE.SRGBColorSpace;
		const stahl = new THREE.MeshBasicMaterial({ color: 0x3a3d44 }), gelb = new THREE.MeshBasicMaterial({ color: 0xc9a10e }), dunkel = new THREE.MeshBasicMaterial({ color: 0x0c0e12 });
		const teil = (geo, stoff, px, py, pz) => { const m = new THREE.Mesh(geo, stoff); m.position.set(px, py, pz); g.add(m); return m; };
		teil(new THREE.BoxGeometry(2.4, 2.9, 0.5), stahl, 0, 1.45, -0.3); teil(new THREE.BoxGeometry(1.7, 2.3, 0.1), dunkel, 0, 1.15, -0.02);
		for (let i = -3; i <= 3; i++) teil(new THREE.BoxGeometry(0.05, 2.3, 0.05), gelb, i * 0.26, 1.15, 0.05);
		teil(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: bild }), 0, 3.2, -0.04);
		const p = U.inWelt(ZUGANG.lx, 0, ZUGANG.lz); g.position.copy(p); g.rotation.y = (U.theta || 0) + ZUGANG.r;
		this.T.api.scene.add(g); this.tuer = { gruppe: g, ort: p.clone().add(new THREE.Vector3(Math.sin(g.rotation.y) * 1.2, 0, Math.cos(g.rotation.y) * 1.2)) };
	}
	angebot(p) {
		if (this.drin || !this.tuer || p.y > -12) return null;
		const d = Math.hypot(p.x - this.tuer.ort.x, p.z - this.tuer.ort.z);
		return d < 2.4 && Math.abs(p.y - this.tuer.ort.y) < 2 ? { abstand: d, text: NAME + ': mit dem Förderkorb in Stollen 7', tue: () => this.betrete() } : null;
	}

	// ---------- jedes Bild ----------
	update(dt) {
		const T = this.T, a = T.api; this.zeit += dt;
		// Anschluss an die Basis: am Tor „SEKTOR B“ anmelden, sobald es da ist; gibt es nach 10 s keins, die eigene Ersatztür bauen
		if (!this.anschluss) { const an = T.anschlussB || T.neu?.anschlussB; if (an?.registriere) { try { an.registriere({ text: NAME + ': mit dem Förderkorb in Stollen 7', tue: () => this.betrete(true) }); this.anschluss = an; } catch (e) { console.warn(NAME + ': Anschluss', e); this.anschluss = {}; } } }
		if (!this.tuer && !this.anschluss?.registriere && this.zeit > 10 && T.unterwelt?.halle) { try { this.baueTuer(); } catch (e) { console.warn(NAME + ': Tür', e); this.tuer = { gruppe: null, ort: new THREE.Vector3(0, 1e6, 0) }; } }
		if (this.tuer?.gruppe) this.tuer.gruppe.visible = a.camera.position.y < -12 && a.camera.position.y > TIEFE + 100;
		if (this.autoStart && a.zustand() === 'spiel' && this.kannBetreten()) { this.autoStart = false; this.betrete(); }
		if (!this.drin) return;
		// Wiederverbunden (neue Kennung): der Leitung sagen, wer ich vorher war
		if (a.ich.id !== this.ichId) { this.funk({ a: 'bei', alt: this.ichId }); this.ichId = a.ich.id; }
		const z = this.z, ich = a.ich;
		// noch kein Stand oder nicht mehr in der Liste: (wieder) anmelden
		this.rufT -= dt; if ((!z || !z.sp.some(s => s.id === ich.id)) && this.rufT <= 0) { this.rufT = 2; this.melde(); }
		if (!z) { this.zeigeHud(null); return; }
		const me = z.sp.find(s => s.id === ich.id), geist = !!me && !me.l, mw = z.ich.ro === 'm';
		// Uhren zwischen zwei Ständen weiterzählen
		if (z.ph !== 'lobby' && z.ph !== 'spiel') this.rest = Math.max(0, this.rest - dt);
		if (z.ph === 'spiel') { const L = this.lokal; if (z.ich.ve < 0) L.cd = Math.max(0, L.cd - dt); L.sc = Math.max(0, L.sc - dt); L.kn = Math.max(0, L.kn - dt); L.sa = Math.max(0, L.sa - dt); }
		if (this.A.zeitEl) this.A.zeitEl.textContent = Math.ceil(this.rest) + ' s';
		// Mitspieler als Wichtel: sichtbar ist, wer lebt und nicht im Schacht steckt; Geister sehen einander und alle Lebenden
		const gesehen = new Set();
		for (const s of z.sp) {
			if (s.id === ich.id) continue;
			const o = a.andere.get(s.id), sichtbar = !!o && o.da && !!o.tw?.mw && !s.v && (s.l || geist || z.ph === 'lobby' || z.ph === 'ende') && !s.zu || (!!o && o.da && !!o.tw?.mw && s.zu && geist);
			if (!sichtbar) continue;
			gesehen.add(s.id);
			let w = this.wichtel.get(s.id);
			if (!w || w.k.f !== s.f || w.k.h !== s.h || w.k.z !== s.z) { w?.loesche(); w = baueWichtel(s); a.scene.add(w.gruppe); this.wichtel.set(s.id, w); }
			w.setzeArt(s.l || z.ph === 'lobby' ? 'lebt' : 'geist');
			w.gruppe.position.copy(o.pos); w.gruppe.position.y = TIEFE; w.gruppe.rotation.y = o.blick; w.bewege(dt, o.tempo);
			w.gruppe.visible = Math.hypot(o.pos.x - ich.pos.x, o.pos.z - ich.pos.z) > 0.45; // steht jemand genau in mir, füllt sein Gesicht sonst das ganze Bild
		}
		for (const [id, w] of this.wichtel) if (!gesehen.has(id)) { w.loesche(); this.wichtel.delete(id); }
		// Funde (ausgeschaltete Wichtel liegen, bis jemand sie meldet)
		const da = new Set();
		for (const l of z.le) { da.add(l.id); if (!this.funde.has(l.id)) { const w = baueWichtel({ f: l.f, h: l.h, z: l.k }); w.setzeArt('tot'); w.gruppe.position.copy(this.inWelt(l.x, l.z)); w.gruppe.rotation.y = (l.x * 7 + l.z * 3) % 6.28; a.scene.add(w.gruppe); this.funde.set(l.id, w); } }
		for (const [id, w] of this.funde) if (!da.has(id)) { w.loesche(); this.funde.delete(id); }
		// Marken und Tor
		const H = this.halle, wippe = 2.25 + Math.sin(this.zeit * 2.4) * 0.1, ziele = new Set(this.zielPunkte().map(e => e.s));
		H.marken.forEach((m, i) => { m.visible = ziele.has(i); if (m.visible) { m.position.y = wippe; m.rotation.y = this.zeit * 1.5; } });
		for (const [n, liste] of Object.entries(H.tafelMarken)) liste.forEach((m, i) => { m.visible = z.ph === 'spiel' && z.sa?.a === n && !z.sa.te[i]; if (m.visible) { m.position.y = wippe; m.rotation.y = -this.zeit * 3; } });
		for (const m of H.lobbyMarken) { m.visible = z.ph === 'lobby'; if (m.visible) { m.position.y = wippe; m.rotation.y = this.zeit; } }
		H.glockenMarke.visible = z.ph === 'spiel' && !!me?.l && z.ich.no > 0 && this.lokal.kn <= 0 && !z.sa; H.glockenMarke.rotation.y = this.zeit;
		H.tor.visible = z.ph !== 'lobby';
		// Sicht: Licht aus trifft nur lebende Kumpel; Maulwürfe und Geister sehen weiter
		const dunkel = z.sa?.a === 'licht' && z.ph === 'spiel', imSchacht = z.ich.ve >= 0;
		const ziel = imSchacht ? SICHTWEITE.schacht : geist ? SICHTWEITE.geist : mw ? SICHTWEITE.maulwurf : dunkel ? SICHTWEITE.dunkel : SICHTWEITE.normal;
		const flackern = dunkel && !mw && !geist && SICHT.weit.value > ziel + 1.5 ? (Math.sin(this.zeit * 40) > 0 ? 0.55 : 1) : 1;
		SICHT.weit.value += (ziel - SICHT.weit.value) * Math.min(1, dt * (ziel < SICHT.weit.value ? 2.2 : 1.2));
		SICHT.lampe.value = dunkel && !mw && !geist ? 1 : 0;
		const puls = 0.6 + 0.4 * Math.sin(this.zeit * 5);
		if (z.sa?.a === 'luft' && z.ph === 'spiel') SICHT.ton.value.set(1, 0.45 + 0.4 * puls, 0.45 + 0.4 * puls); else if (dunkel && mw) SICHT.ton.value.set(0.62, 0.66, 0.9); else SICHT.ton.value.set(flackern, flackern, flackern);
		// Anzeige (sechsmal je Sekunde reicht)
		this.hudT -= dt; if (this.hudT <= 0) { this.hudT = 0.16; this.zeigeHud(z, me, geist, mw); if (this.A.offen === 'karte') this.A.malePlan(); }
	}
	zeigeHud(z, me, geist, mw) {
		if (!z) { this.A.hud({ titel: 'Warte auf den Gastgeber …', aufgaben: [], fort: null, ort: K.ortName(this.p.x, this.p.z), knoepfe: { pause: { an: true } }, alarm: '' }); return; }
		const akt = this.aktionen(), I = z.ich, spiel = z.ph === 'spiel', funkAus = spiel && z.sa?.a === 'funk' && !mw;
		let titel = 'Einfahrt', aufgaben = [], alarm = '';
		if (z.ph === 'lobby') { const n = z.sp.length; aufgaben = [{ text: n + ' von 6 Wichteln da' }, { text: n < MIN ? 'Ab ' + MIN + ' Spielern mit Maulwurf' : 'Bereit: Start an der grünen Tafel' }]; }
		else {
			titel = z.ue ? 'Übungsrunde' : me?.zu ? 'Zuschauer (Geist)' : mw ? (geist ? 'Maulwurf (Geist)' : 'Maulwurf – Aufgaben nur zum Schein') : geist ? 'Kumpel (Geist) – Aufgaben weitermachen' : 'Kumpel – deine Aufgaben';
			if (funkAus) aufgaben = [{ text: 'Funk gestört – keine Aufgabenliste' }];
			else aufgaben = I.au.map(q => { const A_ = K.AUFGABEN[q.a], s = K.STATIONEN[A_.sch[Math.min(q.st, A_.sch.length - 1)]]; return { text: A_.name + (A_.sch.length > 1 && !q.f ? ' (' + (q.st + 1) + '/' + A_.sch.length + ')' : ''), wo: q.f ? '' : K.RAEUME.find(r => r.id === s.raum).name, f: !!q.f }; });
			if (spiel && z.sa) { const S = K.SABOTAGEN[z.sa.a], offen = S.tafeln.filter((t, i) => !z.sa.te[i]).map(t => K.RAEUME.find(r => r.id === t.raum).name).join(' + '); alarm = S.name + (z.sa.r != null ? ' · ' + Math.ceil(this.lokal.sa) + ' s' : '') + ' → ' + offen; }
		}
		const kn = { pause: { an: true }, karte: { an: true } };
		if (akt.nutzen) kn.nutzen = { an: akt.nutzen.an, text: akt.nutzen.art === 'aufgabe' ? 'Aufgabe' : akt.nutzen.art === 'rep' ? 'Reparieren' : akt.nutzen.art === 'glocke' ? 'Glocke' : akt.nutzen.art === 'schacht' ? 'Schacht' : akt.nutzen.art === 'raus' ? 'Raus' : 'Benutzen' };
		else if (spiel || z.ph === 'lobby') kn.nutzen = { an: false };
		if (spiel && akt.melden) kn.melden = { an: akt.melden.an };
		if (spiel && akt.kill) kn.kill = { an: akt.kill.an, text: akt.kill.text };
		if (spiel && akt.sab) kn.sab = { an: akt.sab.an, text: akt.sab.text };
		this.A.hud({ titel, mw: mw && z.ph !== 'lobby', aufgaben, fort: z.ph === 'lobby' || funkAus ? null : z.fo, ort: K.ortName(this.p.x, this.p.z) + (I.ve >= 0 ? ' · im Schacht' : ''), knoepfe: kn, alarm, dunkel: I.ve >= 0 });
	}
}
