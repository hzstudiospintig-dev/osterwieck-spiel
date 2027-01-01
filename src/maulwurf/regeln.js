// Maulwurfsalarm: die Spielleitung (läuft nur beim Gastgeber). Sie allein entscheidet über Rollen, Tode, Treffen, Abstimmung, Sabotage und
// Sieg – die Mitspieler schicken nur Wünsche („ich will ausschalten“, „ich stimme für …“) und bekommen den Stand zurück. So läuft nichts auseinander.
// Reine Logik ohne three.js und ohne Browser: läuft auch im Prüfskript werkzeug/pruefe_maulwurf.mjs (tausende Zufallsrunden).
//
// Ablauf: lobby → rolle (Rollen werden gezeigt) → spiel ⇄ treffen (rede → wahl) → ergebnis → spiel … → ende → lobby
// Nachrichten Mitspieler → Leitung: { t: 'mw', a: Art, … }  ·  Leitung → Mitspieler: { t: 'mw', a: 'z', … } = Stand (öffentlich + Feld „ich“ nur für den Empfänger)
import { STATIONEN, AUFGABEN, SCHAECHTE, SABOTAGEN, GLOCKE, sichtFrei } from './karte.js';
import { FARBEN, pruefeKostuem } from './kostueme.js';

export const MAX = 6;                 // so viele spielen höchstens mit (wie die Welt)
export const MIN = 3;                 // ab so vielen gibt es einen Maulwurf; darunter ist es eine Übungsrunde (nur Aufgaben)
export const WEIT = { kill: 2.8, melden: 4, glocke: 3.2, station: 2.4, schacht: 2.4, tafel: 2.4 }; // Reichweiten in Metern
const TOLERANZ = 2.5;                 // die Leitung kennt die Orte nur mit kleiner Verzögerung: so viel Spiel bekommt jede Prüfung
const KULANZ = 0.4;                   // Abklingzeiten zählen beim Mitspieler zwischen zwei Ständen selbst weiter: so viel früher darf ein Wunsch kommen (s)
export const ZEITEN = { rolle: 6, ergebnis: 7, ende: 12, knopf: 15, sabotage: 30, ersterKill: 10 };

// Einstellungen der Runde (Starttafel in der Einfahrt): [Vorgabe, kleinster, größter Wert, Schritt]
export const EINSTELLUNGEN = {
	mw: [0, 0, 2, 1],        // Maulwürfe: 0 = automatisch (bis 5 Spieler einer, bei 6 zwei), 1, 2 (zwei erst ab 5 Spielern)
	cd: [25, 10, 60, 5],     // Abklingzeit Ausschalten (s)
	rede: [15, 0, 60, 5],    // Diskussion vor der Abstimmung (s)
	wahl: [45, 15, 120, 15], // Abstimmung (s)
	auf: [4, 2, 7, 1],       // Aufgaben je Spieler
	not: [1, 0, 3, 1],       // Notfall-Treffen je Spieler
	zeig: [1, 0, 1, 1],      // nach dem Rauswurf sagen, ob es ein Maulwurf war
};
export const vorgabe = () => Object.fromEntries(Object.entries(EINSTELLUNGEN).map(([k, v]) => [k, v[0]]));
// Wie viele Maulwürfe bei n Spielern und dieser Einstellung?
export function maulwurfZahl(n, wunsch) { return n < MIN ? 0 : wunsch === 2 && n >= 5 ? 2 : wunsch === 0 && n >= 6 ? 2 : 1; }

const rund = v => Math.round(v * 10) / 10;

// o: { sende(id, nachricht), ort(id) → { x, z } | null (Ort in Kartenmaßen), zufall() → 0..1 }
export class Leitung {
	constructor(o) {
		this.o = o; this.zf = o.zufall || Math.random;
		this.sp = new Map();              // Kennung → Spieler { id, f, h, z, pl, lebt, zu, ro, au, cd, no, ve, stimme }
		this.ph = 'lobby'; this.rest = 0; this.ei = vorgabe();
		this.le = []; this.sa = null; this.tr = null; this.er = null; this.en = null;
		this.tp = 1;                      // Versetz-Zähler: ändert er sich, stellen sich alle an ihren Platz (Tisch bzw. Einfahrt)
		this.n = 0; this.schmutz = true; this.puls = 0; this.knopfCd = 0; this.sabCd = 0; this.uebung = false; this.runde = 0;
	}

	// ---------- Kommen und Gehen ----------
	beitritt(id, k) {
		let s = this.sp.get(id);
		if (!s) {
			if (this.sp.size >= MAX) return false;
			const kk = pruefeKostuem(k || { f: Math.floor(this.zf() * FARBEN.length), h: Math.floor(this.zf() * 10), z: 0 });
			const plaetze = new Set([...this.sp.values()].map(q => q.pl)); let pl = 0; while (plaetze.has(pl)) pl++;
			s = { id, ...kk, pl, lebt: true, zu: false, ro: null, au: [], cd: 0, no: 0, ve: -1, stimme: null };
			s.f = this.freieFarbe(s.f, id);
			if (this.ph !== 'lobby') { s.lebt = false; s.zu = true; } // mitten in der Runde: schaut als Geist zu, spielt ab der nächsten mit
			this.sp.set(id, s);
		}
		this.schmutz = true; return true;
	}
	freieFarbe(wunsch, id) {
		const belegt = new Set([...this.sp.values()].filter(q => q.id !== id).map(q => q.f));
		for (let i = 0; i < FARBEN.length; i++) { const f = (wunsch + i) % FARBEN.length; if (!belegt.has(f)) return f; }
		return wunsch;
	}
	austritt(id) {
		const s = this.sp.get(id); if (!s) return;
		this.sp.delete(id); this.schmutz = true;
		if (!this.sp.size) { this.zurLobby(); return; }
		if (this.ph === 'lobby' || this.ph === 'ende') return;
		if (this.tr?.von === id) this.tr.von = null;
		if (this.ph === 'treffen') { for (const q of this.sp.values()) if (q.stimme === id) q.stimme = null; } // wer für den Gegangenen gestimmt hat, darf neu wählen
		if (this.ph === 'ergebnis') return; // der Sieg wird am Ende der Auswertung geprüft
		if (!this.pruefeSieg(s.ro === 'm' ? 'verlassen' : null) && this.ph === 'treffen') this.pruefeWahl();
	}
	// Wiederverbinden: derselbe Spieler kommt mit neuer Kennung zurück und behält Rolle, Aufgaben und Zustand
	umbenenne(alt, neu) {
		const s = this.sp.get(alt); if (!s || this.sp.has(neu)) return false;
		this.sp.delete(alt); s.id = neu; this.sp.set(neu, s);
		for (const l of this.le) if (l.id === alt) l.id = neu;
		for (const q of this.sp.values()) if (q.stimme === alt) q.stimme = neu;
		if (this.tr) { if (this.tr.von === alt) this.tr.von = neu; if (this.tr.opfer === alt) this.tr.opfer = neu; }
		this.schmutz = true; return true;
	}

	// ---------- Nachrichten der Mitspieler ----------
	empfange(id, m) {
		if (!m || typeof m !== 'object') return;
		if (m.a === 'bei') { if (typeof m.alt === 'string' && m.alt !== id && this.umbenenne(m.alt, id)) { this.melde(); return; } this.beitritt(id, m.k); this.melde(); return; }
		const s = this.sp.get(id); if (!s) return;
		switch (m.a) {
			case 'raus': this.austritt(id); break;
			case 'ko': this.kostuem(s, m); break;
			case 'ein': this.einstellung(m); break;
			case 'start': this.starte(); break;
			case 'abbruch': if (this.uebung && this.ph !== 'lobby') this.zurLobby(); break; // Übungsrunde beenden (echte Runden kann niemand abbrechen)
			case 'auf': this.aufgabe(s, m); break;
			case 'kill': this.schalteAus(s, m); break;
			case 'meld': this.melden(s, m); break;
			case 'not': this.notfall(s); break;
			case 'stimme': this.stimme(s, m); break;
			case 'sab': this.sabotiere(s, m); break;
			case 'rep': this.repariere(s, m); break;
			case 'vent': this.schacht(s, m); break;
		}
		if (this.schmutz) this.melde();
	}
	nah(s, p, weit) { const o = this.o.ort(s.id); return !!o && !!p && Math.hypot(o.x - p.x, o.z - p.z) <= weit + TOLERANZ; }

	kostuem(s, m) {
		if (this.ph !== 'lobby') return;
		const k = pruefeKostuem(m.k); s.h = k.h; s.z = k.z; s.f = this.freieFarbe(k.f, s.id); this.schmutz = true;
	}
	einstellung(m) {
		const e = EINSTELLUNGEN[m.k]; if (this.ph !== 'lobby' || !e || !Number.isFinite(+m.v)) return;
		this.ei[m.k] = Math.max(e[1], Math.min(e[2], Math.round(+m.v / e[3]) * e[3])); this.schmutz = true;
	}

	// ---------- Rundenstart ----------
	starte() {
		if (this.ph !== 'lobby' || !this.sp.size) return;
		const alle = [...this.sp.values()], n = alle.length, mwZahl = maulwurfZahl(n, this.ei.mw);
		this.uebung = mwZahl === 0; this.runde++;
		const misch = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(this.zf() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
		const los = misch(alle.map(s => s.id)), mw = new Set(los.slice(0, mwZahl));
		for (const s of alle) {
			s.ro = mw.has(s.id) ? 'm' : 'k'; s.lebt = true; s.zu = false; s.ve = -1; s.stimme = null; s.no = this.ei.not; s.cd = ZEITEN.ersterKill;
			// Aufgaben: zufällige Auswahl, jede höchstens einmal (auch die Maulwürfe bekommen eine Liste – zum Schein)
			s.au = misch(AUFGABEN.map((_, i) => i)).slice(0, this.ei.auf).map(a => ({ a, st: 0, f: 0 }));
		}
		this.le = []; this.sa = null; this.tr = null; this.er = null; this.en = null;
		this.sabCd = 15; this.knopfCd = ZEITEN.knopf;
		this.ph = 'rolle'; this.rest = ZEITEN.rolle; this.tp++; this.schmutz = true;
	}
	fortschritt() {
		let fertig = 0, alle = 0;
		for (const s of this.sp.values()) if (s.ro === 'k') for (const a of s.au) { alle += AUFGABEN[a.a].sch.length; fertig += a.f ? AUFGABEN[a.a].sch.length : a.st; }
		return [fertig, alle];
	}

	// ---------- Aufgaben ----------
	aufgabe(s, m) {
		const a = s.au[m.i]; if (this.ph !== 'spiel' || s.ro !== 'k' || !a || a.f) return;
		const sch = AUFGABEN[a.a].sch;
		if (!this.nah(s, STATIONEN[sch[a.st]], WEIT.station)) return;
		a.st++; if (a.st >= sch.length) a.f = 1;
		this.schmutz = true; this.pruefeSieg();
	}

	// ---------- Ausschalten, Melden, Notfall ----------
	schalteAus(s, m) {
		const z = this.sp.get(m.z);
		if (this.ph !== 'spiel' || s.ro !== 'm' || !s.lebt || s.ve >= 0 || s.cd > KULANZ || !z || !z.lebt || z.ro === 'm') return;
		const a = this.o.ort(s.id), b = this.o.ort(z.id);
		if (!a || !b || Math.hypot(a.x - b.x, a.z - b.z) > WEIT.kill + TOLERANZ) return;
		z.lebt = false; s.cd = this.ei.cd;
		this.le.push({ id: z.id, x: rund(b.x), z: rund(b.z), f: z.f, h: z.h, k: z.z });
		this.schmutz = true; this.pruefeSieg();
	}
	melden(s, m) {
		if (this.ph !== 'spiel' || !s.lebt || s.ve >= 0) return;
		const l = this.le.find(q => q.id === m.l && this.nah(s, q, WEIT.melden)); if (!l) return;
		this.treffen('leiche', s.id, l.id);
	}
	notfall(s) {
		if (this.ph !== 'spiel' || !s.lebt || s.ve >= 0 || s.no <= 0 || this.knopfCd > KULANZ || this.sa || !this.nah(s, GLOCKE, WEIT.glocke)) return;
		s.no--; this.treffen('knopf', s.id, null);
	}
	treffen(art, von, opfer) {
		this.ph = 'treffen'; this.tr = { a: art, von, opfer, teil: this.ei.rede > 0 ? 'rede' : 'wahl' };
		this.rest = this.ei.rede > 0 ? this.ei.rede : this.ei.wahl;
		this.le = []; this.er = null;
		if (this.sa?.a === 'luft') { this.sa = null; this.sabCd = ZEITEN.sabotage; } // eine laufende Bewetterungs-Störung endet mit dem Treffen
		for (const s of this.sp.values()) { s.ve = -1; s.stimme = null; }
		this.tp++; this.schmutz = true;
	}

	// ---------- Abstimmung ----------
	stimme(s, m) {
		if (this.ph !== 'treffen' || this.tr.teil !== 'wahl' || !s.lebt || s.stimme !== null) return;
		if (m.z !== 'skip') { const z = this.sp.get(m.z); if (!z || !z.lebt) return; }
		s.stimme = m.z; this.schmutz = true; this.pruefeWahl();
	}
	pruefeWahl() {
		if (this.ph !== 'treffen' || this.tr.teil !== 'wahl') return;
		if ([...this.sp.values()].every(s => !s.lebt || s.stimme !== null)) this.werteAus();
	}
	werteAus() {
		const zahl = new Map(), st = []; let skip = 0;
		for (const s of this.sp.values()) {
			if (!s.lebt) continue;
			const z = s.stimme !== null && s.stimme !== 'skip' && this.sp.get(s.stimme)?.lebt ? s.stimme : 'skip'; // nicht gewählt = enthalten
			st.push([s.id, s.stimme === null ? null : z]);
			if (z === 'skip') skip++; else zahl.set(z, (zahl.get(z) || 0) + 1);
		}
		let best = null, hoch = 0, gleich = false;
		for (const [id, n] of zahl) { if (n > hoch) { hoch = n; best = id; gleich = false; } else if (n === hoch) gleich = true; }
		const raus = best !== null && !gleich && hoch > skip ? best : null;
		this.er = { raus, gleich: raus === null && hoch > 0 && (gleich || hoch === skip), st, mw: null, k: null };
		if (raus !== null) {
			const z = this.sp.get(raus); z.lebt = false; this.er.k = { f: z.f, h: z.h, z: z.z };
			if (this.ei.zeig) { this.er.mw = z.ro === 'm'; this.er.restMw = [...this.sp.values()].filter(q => q.ro === 'm' && q.lebt).length; }
		}
		this.ph = 'ergebnis'; this.rest = ZEITEN.ergebnis; this.schmutz = true;
	}

	// ---------- Sabotage und Schächte ----------
	sabotiere(s, m) {
		if (this.ph !== 'spiel' || s.ro !== 'm' || this.sa || this.sabCd > KULANZ || !SABOTAGEN[m.s]) return;
		this.sa = { a: m.s, r: SABOTAGEN[m.s].zeit || null, te: SABOTAGEN[m.s].tafeln.map(() => 0) };
		this.schmutz = true;
	}
	repariere(s, m) {
		if (this.ph !== 'spiel' || !this.sa || s.zu) return;
		const tafel = SABOTAGEN[this.sa.a].tafeln[m.i]; if (!tafel || this.sa.te[m.i] || !this.nah(s, tafel, WEIT.tafel)) return;
		this.sa.te[m.i] = 1; this.schmutz = true;
		if (this.sa.te.every(Boolean)) { this.sa = null; this.sabCd = ZEITEN.sabotage; }
	}
	schacht(s, m) {
		if (this.ph !== 'spiel' || s.ro !== 'm' || !s.lebt) return;
		if (m.v === -1) { if (s.ve >= 0) { s.ve = -1; this.schmutz = true; } return; }
		const ziel = SCHAECHTE[m.v]; if (!ziel) return;
		if (s.ve < 0 ? !this.nah(s, ziel, WEIT.schacht) : SCHAECHTE[s.ve].netz !== ziel.netz) return;
		s.ve = m.v; this.schmutz = true;
	}

	// ---------- Sieg ----------
	// Rückgabe: true = die Runde ist zu Ende
	pruefeSieg(grundCrew) {
		if (this.ph === 'lobby' || this.ph === 'ende') return false;
		// niemand mit einer Rolle mehr da (nur noch Zuschauer, die später kamen): zurück in die Lobby
		if (![...this.sp.values()].some(s => s.ro)) { this.zurLobby(); return true; }
		const [fertig, alle] = this.fortschritt();
		if (alle > 0 && fertig >= alle) return this.ende('kumpel', 'aufgaben');
		if (this.uebung) return false;
		let mw = 0, crew = 0;
		for (const s of this.sp.values()) { if (!s.lebt) continue; if (s.ro === 'm') mw++; else if (s.ro === 'k') crew++; }
		if (mw === 0) return this.ende('kumpel', grundCrew || 'gewaehlt');
		if (mw >= crew) return this.ende('maulwurf', 'ueberzahl');
		return false;
	}
	ende(sieg, grund) {
		this.en = { sieg, grund, mw: [...this.sp.values()].filter(s => s.ro === 'm').map(s => s.id) };
		this.ph = 'ende'; this.rest = ZEITEN.ende; this.sa = null; this.tr = null; this.er = null; this.le = [];
		for (const s of this.sp.values()) s.ve = -1;
		this.schmutz = true; return true;
	}
	zurLobby() {
		this.ph = 'lobby'; this.rest = 0; this.le = []; this.sa = null; this.tr = null; this.er = null; this.en = null; this.uebung = false;
		for (const s of this.sp.values()) { s.lebt = true; s.zu = false; s.ro = null; s.au = []; s.ve = -1; s.stimme = null; }
		this.tp++; this.schmutz = true;
	}

	// ---------- Takt (einige Male je Sekunde, vom Gastgeber) ----------
	tick(dt) {
		if (this.ph === 'rolle') { this.rest -= dt; if (this.rest <= 0) { this.ph = 'spiel'; this.rest = 0; this.schmutz = true; } }
		else if (this.ph === 'spiel') {
			this.knopfCd = Math.max(0, this.knopfCd - dt); this.sabCd = Math.max(0, this.sabCd - dt);
			for (const s of this.sp.values()) if (s.ro === 'm' && s.ve < 0) s.cd = Math.max(0, s.cd - dt);
			if (this.sa?.r != null) { this.sa.r -= dt; if (this.sa.r <= 0) this.ende('maulwurf', 'sabotage'); }
		} else if (this.ph === 'treffen') {
			this.rest -= dt;
			if (this.rest <= 0) { if (this.tr.teil === 'rede') { this.tr.teil = 'wahl'; this.rest = this.ei.wahl; this.schmutz = true; } else this.werteAus(); }
		} else if (this.ph === 'ergebnis') {
			this.rest -= dt;
			if (this.rest <= 0 && !this.pruefeSieg()) {
				this.ph = 'spiel'; this.rest = 0; this.tr = null; this.er = null; this.knopfCd = ZEITEN.knopf; this.schmutz = true;
				for (const s of this.sp.values()) { s.stimme = null; if (s.ro === 'm') s.cd = this.ei.cd; }
			}
		} else if (this.ph === 'ende') { this.rest -= dt; if (this.rest <= 0) this.zurLobby(); }
		this.puls += dt;
		if (this.schmutz || this.puls >= 1) this.melde();
	}

	// ---------- Stand verschicken ----------
	melde() {
		this.schmutz = false; this.puls = 0; this.n++;
		const o = this.oeffentlich();
		for (const s of this.sp.values()) this.o.sende(s.id, { ...o, ich: this.privat(s) });
	}
	// Was alle wissen dürfen (keine Rollen, keine Stimmen vor der Auswertung)
	oeffentlich() {
		return {
			t: 'mw', a: 'z', n: this.n, ph: this.ph, rest: rund(Math.max(0, this.rest)), ru: this.runde, ue: this.uebung ? 1 : 0,
			sp: [...this.sp.values()].map(s => ({ id: s.id, f: s.f, h: s.h, z: s.z, pl: s.pl, l: s.lebt ? 1 : 0, ...(s.ve >= 0 ? { v: 1 } : null), ...(s.zu ? { zu: 1 } : null), ...(this.ph === 'treffen' && s.stimme !== null ? { g: 1 } : null) })),
			le: this.le, fo: this.fortschritt(),
			sa: this.sa ? { a: this.sa.a, r: this.sa.r == null ? null : rund(Math.max(0, this.sa.r)), te: this.sa.te } : null,
			tr: this.tr, er: this.er, en: this.en, ei: this.ei, tp: this.tp, kn: rund(this.knopfCd),
		};
	}
	// Was nur dieser Spieler wissen darf
	privat(s) {
		return {
			ro: s.ro, pa: s.ro === 'm' ? [...this.sp.values()].filter(q => q.ro === 'm' && q.id !== s.id).map(q => q.id) : [],
			au: s.au, cd: s.ro === 'm' ? rund(s.cd) : 0, no: s.no, ve: s.ve, sc: s.ro === 'm' ? rund(this.sabCd) : 0, st: s.stimme,
		};
	}
}
