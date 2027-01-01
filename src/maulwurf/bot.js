// Maulwurfsalarm: Prüfbot. Kein Mitspieler-Ersatz (das Spiel ist nur für echte Mitspieler gedacht), sondern das Werkzeug für den
// automatischen Prüfablauf: In jedem Fenster steuert ein Bot die eigene Figur über dieselben Wege wie ein Mensch (Ort, Aktionen, Netz) –
// er läuft per Wegsuche zu Stationen, erledigt Aufgaben, meldet Funde, läutet die Glocke, repariert, stimmt ab; als Maulwurf schaltet er aus,
// sabotiert und kriecht durch Schächte. So spielen mehrere Fenster (?lokal=1) von selbst ganze Runden durch, und das Protokoll (bot.log) zeigt,
// was passiert ist. Start: Adresse mit ?maulwurf=bot (&mwstart=3: der Bot beim Gastgeber startet die Runde ab 3 Spielern) oder in der Konsole
// spiel.maulwurf.bot.an({ start: 3 }). Der Takt läuft in einem Worker, also auch in verdeckten Fenstern.
import * as K from './karte.js';
import { WEIT } from './regeln.js';

const wahl = l => l[Math.floor(Math.random() * l.length)];

export class Pruefbot {
	constructor(M) {
		this.M = M; this.aktiv = false; this.log = []; this.pfad = null; this.ziel = null; this.warte = 0; this.wahlIn = -1; this.lobbyT = 0; this.phAlt = ''; this.o = {};
		const p = new URLSearchParams(location.search);
		if (p.get('maulwurf') === 'bot') this.auto = { start: +p.get('mwstart') || 0, mut: p.get('mwmut') === null ? 1 : +p.get('mwmut') };
	}
	// o: { start: ab so vielen Spielern startet dieser Bot die Runde (0 = nie), mut: 0..1 wie eifrig der Maulwurf ausschaltet }
	an(o = {}) {
		this.o = { start: 0, mut: 1, ...o }; if (this.aktiv) return; this.aktiv = true;
		let zuletzt = performance.now();
		this.takt = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], { type: 'text/javascript' })));
		this.takt.onmessage = () => { const jetzt = performance.now(), dt = Math.min(0.5, (jetzt - zuletzt) / 1000); zuletzt = jetzt; try { this.tick(dt); } catch (e) { this.schreibe('FEHLER ' + (e?.message || e)); console.error('Prüfbot', e); } };
	}
	aus() { if (!this.aktiv) return; this.aktiv = false; this.takt?.terminate(); this.takt = null; }
	schreibe(text, extra) { this.log.push({ t: Math.round(performance.now() / 100) / 10, text, ...extra }); if (this.log.length > 600) this.log.shift(); }

	geheZu(p) { const M = this.M; this.ziel = p; this.pfad = K.weg(M.p.x, M.p.z, p.x, p.z, M.z.ph !== 'lobby'); if (!this.pfad) this.ziel = null; }
	laufe(dt) {
		const M = this.M; if (!this.pfad?.length) return true;
		let rest = 4.6 * dt, x = M.p.x, z = M.p.z, r;
		while (rest > 0 && this.pfad.length) { const q = this.pfad[0], d = Math.hypot(q.x - x, q.z - z); if (d <= rest) { r = Math.atan2(q.x - x, q.z - z); x = q.x; z = q.z; this.pfad.shift(); rest -= d; } else { r = Math.atan2(q.x - x, q.z - z); x += (q.x - x) / d * rest; z += (q.z - z) / d * rest; rest = 0; } }
		M.setzeOrt(x, z, r); M.T.api.ich.tempo = 4.6;
		return !this.pfad.length;
	}
	tick(dt) {
		const M = this.M, a = M.T.api;
		if (!M.drin) { if (this.auto && M.kannBetreten()) M.betrete(); return; }
		const z = M.z; if (!z) return;
		const ich = z.sp.find(s => s.id === a.ich.id); if (!ich) return;
		if (z.ph !== this.phAlt) { // Protokoll: jeder Phasenwechsel
			this.schreibe(z.ph, { ru: z.ru, rolle: z.ich.ro, lebt: ich.l, leben: z.sp.filter(s => s.l).length, von: z.sp.length, fo: z.fo.join('/'), ...(z.en ? { sieg: z.en.sieg, grund: z.en.grund } : null), ...(z.er ? { raus: z.er.raus, mw: z.er.mw } : null), ...(z.tr ? { treffen: z.tr.a } : null) });
			this.phAlt = z.ph; this.pfad = null; this.ziel = null; this.warte = 0; this.wahlIn = -1; this.lobbyT = 0;
		}
		a.ich.tempo = 0;
		const P = z.ich;
		if (z.ph === 'lobby') {
			this.lobbyT += dt;
			if (this.o.start && z.sp.length >= this.o.start && this.lobbyT > 4) { this.lobbyT = -5; this.schreibe('starte', { spieler: z.sp.length }); M.funk({ a: 'start' }); }
			return;
		}
		if (z.ph === 'treffen') {
			if (z.tr.teil === 'wahl' && ich.l && P.st === null) {
				if (this.wahlIn < 0) this.wahlIn = 1 + Math.random() * 6;
				this.wahlIn -= dt;
				if (this.wahlIn <= 0) { const lebend = z.sp.filter(s => s.l && s.id !== a.ich.id && !P.pa.includes(s.id)), ziel = Math.random() < 0.2 || !lebend.length ? 'skip' : wahl(lebend).id; this.schreibe('stimme', { ziel: ziel === 'skip' ? 'skip' : 'jemand' }); M.funk({ a: 'stimme', z: ziel }); this.wahlIn = 3; }
			}
			return;
		}
		if (z.ph !== 'spiel') return;
		if (P.ve >= 0) { if (Math.random() < dt * 0.6) { if (Math.random() < 0.5) M.funk({ a: 'vent', v: -1 }); else M.schachtWeiter(1); } return; }
		M.akt = null; const akt = M.aktionen();
		if (akt.melden?.an && Math.random() < dt * (P.ro === 'm' ? 0.2 : 3)) { this.schreibe('melde Fund'); M.funk({ a: 'meld', l: akt.melden.id }); return; }
		if (akt.kill?.an && Math.random() < dt * 2 * this.o.mut) { this.schreibe('schalte aus'); M.funk({ a: 'kill', z: akt.kill.id }); return; }
		if (akt.sab?.an && Math.random() < dt * 0.05) { const s = wahl(['licht', 'luft', 'funk']); this.schreibe('sabotiere ' + s); M.funk({ a: 'sab', s }); }
		if (akt.nutzen?.art === 'schacht' && Math.random() < dt * 0.3) { this.schreibe('in den Schacht'); M.funk({ a: 'vent', v: akt.nutzen.v }); return; }
		if (this.warte > 0) { this.warte -= dt; if (this.warte <= 0) this.amZiel(); return; }
		if (!this.ziel) this.neuesZiel(z, ich, P);
		if (this.ziel && this.laufe(dt)) this.warte = this.ziel.dauer || 0.1;
	}
	neuesZiel(z, ich, P) {
		const M = this.M;
		if (z.sa && !ich.zu && Math.random() < (P.ro === 'm' ? 0.1 : 0.6)) { const i = z.sa.te.findIndex(t => !t); if (i >= 0) { this.geheZu({ ...K.davor(K.SABOTAGEN[z.sa.a].tafeln[i]), art: 'rep', i, dauer: 2.5 }); return; } }
		if (ich.l && P.no > 0 && M.lokal.kn <= 0 && !z.sa && Math.random() < 0.03) { this.geheZu({ x: K.GLOCKE.x + 2.3, z: K.GLOCKE.z + 0.4, art: 'not', dauer: 0.6 }); return; }
		const offen = M.zielPunkte();
		if (P.ro === 'k' && offen.length) { const e = wahl(offen); this.geheZu({ ...K.davor(K.STATIONEN[e.s]), art: 'auf', i: e.i, dauer: 1.5 + Math.random() * 3 }); return; }
		// Maulwurf (oder fertig): einem Mitspieler nachlaufen oder irgendeine Station ansteuern
		const andere = z.sp.filter(s => s.l && s.id !== M.T.api.ich.id).map(s => M.ortVon(s.id)).filter(Boolean);
		if (P.ro === 'm' && andere.length && Math.random() < 0.75) { const o = wahl(andere); this.geheZu({ x: o.x, z: o.z, art: 'nix', dauer: 0.3 }); return; }
		this.geheZu({ ...K.davor(wahl(K.STATIONEN)), art: 'nix', dauer: 1 });
	}
	amZiel() {
		const p = this.ziel, M = this.M; this.ziel = null; if (!p) return;
		if (p.art === 'auf') { const nah = M.zielPunkte().find(e => e.i === p.i && Math.hypot(e.x - M.p.x, e.z - M.p.z) < WEIT.station); if (nah) { this.schreibe('Aufgabe fertig', { s: K.STATIONEN[nah.s].name }); M.funk({ a: 'auf', i: p.i }); } }
		else if (p.art === 'rep') { this.schreibe('repariere'); M.funk({ a: 'rep', i: p.i }); }
		else if (p.art === 'not') { this.schreibe('läute Glocke'); M.funk({ a: 'not' }); }
	}
}
