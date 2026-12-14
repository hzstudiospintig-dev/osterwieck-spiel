// Maulwurfsalarm: alles, was auf dem Bildschirm über dem 3D-Bild liegt – Aufgabenliste, Fortschritt, Aktionsknöpfe, Rollenkarte,
// Treffen mit Abstimmung, Auswertung, Rundenende, Garderobe (Kostüm), Starttafel (Einstellungen), Sabotage-Menü, Karte, Pause, Minispiele.
// Im ganzen Spiel steht nirgends ein Name: Mitspieler erscheinen nur als Bild ihres Kostüms.
// Alle Fenster bestehen aus Knöpfen und sind mit Maus, Finger, Tastatur (Pfeile, Eingabe, Esc) und Controller (Steuerkreuz, A, B) bedienbar.
import { FARBEN, HUETE, ZUBEHOER } from './kostueme.js';
import { EINSTELLUNGEN, MIN, maulwurfZahl } from './regeln.js';
import { oeffneAufgabe } from './aufgaben.js';
import * as K from './karte.js';

const CSS = `
#mwHud, #mwFenster { position: fixed; inset: 0; font: 15px/1.35 system-ui, "Segoe UI", sans-serif; color: #eef2f6; }
#mwHud { z-index: 11; pointer-events: none; }
#mwHud[hidden], #mwFenster[hidden] { display: none; }
.mwTafel { position: absolute; left: max(10px, env(safe-area-inset-left)); top: calc(max(10px, env(safe-area-inset-top)) + 44px); width: min(300px, 46vw); background: rgba(14, 17, 22, .78); border: 1px solid rgba(255, 210, 30, .35); border-radius: 10px; padding: 9px 11px; }
.mwTafel h4 { margin: 0 0 5px; font-size: 13px; letter-spacing: .06em; text-transform: uppercase; color: #ffd21e; }
.mwTafel.mw h4 { color: #ff5a4a; }
.mwFort { height: 10px; border-radius: 6px; background: #2a2f38; overflow: hidden; margin: 2px 0 7px; }
.mwFort i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #49d07a, #b6f06a); transition: width .4s; }
.mwListe div { padding: 1px 0; font-size: 13.5px; } .mwListe .f { color: #7ddc8e; text-decoration: line-through; opacity: .75; } .mwListe small { opacity: .7; }
.mwAlarm { margin-top: 6px; padding: 5px 7px; border-radius: 7px; background: #a0241e; font-weight: 700; animation: mwBlink 1s steps(2) infinite; }
.mwAlarm:empty { display: none; }
@keyframes mwBlink { 50% { background: #5a1410; } }
.mwOrt { position: absolute; left: 50%; top: calc(max(10px, env(safe-area-inset-top)) + 30px); transform: translateX(-50%); padding: 4px 14px; border-radius: 999px; background: rgba(14, 17, 22, .7); font-weight: 600; letter-spacing: .04em; }
.mwOrt:empty { display: none; }
.mwMeld { position: absolute; left: 50%; top: 24%; transform: translateX(-50%); max-width: 86vw; padding: 10px 20px; border-radius: 12px; background: rgba(14, 17, 22, .86); font-size: 20px; font-weight: 700; text-align: center; border: 1px solid rgba(255, 255, 255, .25); }
.mwMeld:empty { display: none; } .mwMeld.rot { background: rgba(140, 24, 18, .92); }
.mwAkt { position: absolute; right: max(12px, env(safe-area-inset-right)); bottom: calc(max(14px, env(safe-area-inset-bottom)) + 22px); display: grid; grid-template-columns: repeat(3, auto); gap: 8px; pointer-events: auto; direction: rtl; }
.mwAkt button { direction: ltr; min-width: 92px; height: 62px; border-radius: 12px; border: 2px solid rgba(255, 255, 255, .55); background: rgba(22, 27, 34, .8); color: #fff; font: 700 14px system-ui, sans-serif; padding: 2px 8px; touch-action: manipulation; }
.mwAkt button small { display: block; font-weight: 500; opacity: .75; font-size: 11px; }
.mwAkt button.aus { opacity: .35; } .mwAkt button.rot { border-color: #ff5a4a; } .mwAkt button.gelb { border-color: #ffd21e; } .mwAkt button[hidden] { display: none; }
body.touch .mwAkt button { min-width: 84px; height: 56px; } body.touch .mwAkt button small { display: none; } body.touch .mwOrt { top: calc(max(8px, env(safe-area-inset-top)) + 58px); font-size: 13px; } body.touch .mwTafel { width: min(250px, 40vw); padding: 6px 8px; } body.touch .mwListe div { font-size: 12px; }
.mwDunkel { position: absolute; inset: 0; background: radial-gradient(circle at 50% 55%, rgba(0, 0, 0, .2), #000 70%); opacity: 0; transition: opacity .35s; }
.mwBlitz { position: absolute; inset: 0; background: #b0140e; opacity: 0; transition: opacity .5s; }
#mwFenster { z-index: 20; display: grid; place-items: center; background: rgba(6, 8, 11, .74); overflow: auto; }
#mwFenster.durch { background: rgba(6, 8, 11, .25); pointer-events: none; } #mwFenster.durch .mwBox { pointer-events: auto; }
.mwBox { width: min(760px, 94vw); max-height: 94vh; overflow: auto; background: #171b22; border: 1px solid rgba(255, 210, 30, .4); border-radius: 14px; padding: 16px 18px; box-shadow: 0 12px 50px #000; }
.mwBox h2 { margin: 0 0 6px; font-size: 24px; } .mwBox h3 { margin: 12px 0 6px; font-size: 14px; letter-spacing: .06em; text-transform: uppercase; color: #ffd21e; }
.mwBox p { margin: 6px 0; } .mwBox .leise { opacity: .7; font-size: 13px; }
.mwBox button { font: 600 15px system-ui, sans-serif; color: #eef2f6; background: #2a313c; border: 2px solid #3d4756; border-radius: 9px; padding: 8px 14px; cursor: pointer; touch-action: manipulation; }
.mwBox button:disabled { opacity: .4; cursor: default; } .mwBox button.haupt { background: #c9a10e; border-color: #ffd21e; color: #14171c; } .mwBox button.rot { background: #8c1812; border-color: #ff5a4a; }
.mwBox button.mwFokus, .mwAkt button.mwFokus { outline: 3px solid #5ad0ff; outline-offset: 2px; }
.mwBox button.gewaehlt { border-color: #ffd21e; box-shadow: 0 0 0 2px #ffd21e inset; }
.mwFuss { display: flex; gap: 10px; justify-content: flex-end; margin-top: 14px; flex-wrap: wrap; }
.mwKarten { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 10px; margin: 10px 0; }
.mwKarte { position: relative; padding: 4px !important; display: grid; place-items: center; min-height: 112px; background: #3a4352 !important; } .mwBox button.mwKarte:disabled { opacity: 1; }
.mwKarte img, .mwBild { width: 88px; height: 88px; object-fit: contain; display: block; } .mwBild.klein { width: 40px; height: 40px; } .mwBild.gross { width: 170px; height: 170px; }
.mwBox .mwKarte.tot, .mwBox button.mwKarte.tot:disabled { opacity: .38; } .mwKarte.tot::after { content: "✕"; position: absolute; inset: 0; display: grid; place-items: center; font-size: 70px; color: #ff5a4a; }
.mwKarte .marke { position: absolute; left: 5px; top: 3px; font-size: 12px; font-weight: 700; color: #ffd21e; } .mwKarte .haken { position: absolute; right: 6px; top: 2px; color: #7ddc8e; font-weight: 800; }
.mwKarte .punkte { position: absolute; left: 3px; right: 3px; bottom: 2px; display: flex; flex-wrap: wrap; gap: 1px; justify-content: center; } .mwKarte .punkte img { width: 22px; height: 22px; }
.mwZeit { float: right; font-size: 20px; font-weight: 700; color: #ffd21e; }
.mwReihe { display: flex; align-items: center; gap: 10px; margin: 6px 0; flex-wrap: wrap; } .mwReihe > span:first-child { flex: 1 1 200px; } .mwReihe b { min-width: 96px; text-align: center; }
.mwFarben { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; } .mwFarben button { height: 38px; padding: 0; }
.mwWahl { display: flex; flex-wrap: wrap; gap: 6px; } .mwWahl button { padding: 6px 10px; font-size: 14px; }
.mwGarderobe { display: grid; grid-template-columns: 180px 1fr; gap: 14px; } @media (max-width: 620px) { .mwGarderobe { grid-template-columns: 1fr; justify-items: center; } }
.mwPlan { width: 100%; height: auto; border-radius: 8px; background: #0c0e12; display: block; }
.mwGross { font-size: 54px; font-weight: 800; margin: 4px 0; } .mwGross.rot { color: #ff5a4a; } .mwGross.gruen { color: #7ddc8e; }
.mwMitte { text-align: center; }
/* Minispiele */
.mwAnleitung { margin: 4px 0 12px; opacity: .85; } .mwInfo { margin: 8px 0; min-height: 1.3em; text-align: center; }
.mwGeschafft { outline: 3px solid #49d07a; border-radius: 10px; }
.mwLeit { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; } .mwSpalte { display: grid; gap: 8px; } .mwDraht { border-width: 3px !important; font-weight: 800 !important; } .mwDraht.an { background: #3d4756 !important; }
.mwGitter4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; } .mwGitter4 button { height: 74px; font-size: 24px !important; }
.mwLampe { background: color-mix(in srgb, var(--f) 22%, #171b22) !important; border-color: var(--f) !important; } .mwLampe.an { background: var(--f) !important; box-shadow: 0 0 22px var(--f); }
.mwVentil.gut { background: #1f6a3a !important; } .falsch { background: #8c1812 !important; }
.mwBrocken { width: 150px; height: 90px; margin: 4px auto; border-radius: 40% 55% 45% 60%; display: grid; place-items: center; font-weight: 800; font-size: 20px; color: #fff; text-shadow: 0 1px 3px #000; border: 2px solid rgba(255, 255, 255, .3); }
.mwZeile { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin: 10px 0; } .mwKiste { border-width: 3px !important; min-height: 60px; }
.mwLeiste { position: relative; height: 30px; border-radius: 8px; background: #0c0e12; border: 2px solid #3d4756; overflow: hidden; margin: 10px 0; }
.mwGruen { position: absolute; top: 0; bottom: 0; background: #2f9a45; } .mwZeiger { position: absolute; top: -2px; bottom: -2px; width: 6px; background: #fff; box-shadow: 0 0 8px #fff; }
.mwBalken { height: 100%; width: 0; background: linear-gradient(90deg, #3b82f6, #5ad0ff); } .mwMarke { position: absolute; top: 0; bottom: 0; width: 4px; background: #ffd21e; }
.mwBox button.mwGross { display: block; margin: 12px auto 4px; font-size: 20px; padding: 14px 30px; color: #eef2f6; }
.mwRad { font-size: 60px; text-align: center; transition: transform .12s; } .mwSchritt { min-width: 64px; font-size: 18px !important; }
.mwZettel { display: inline-block; background: #f5e9a8; color: #222; font: 700 22px ui-monospace, monospace; padding: 6px 14px; transform: rotate(-2deg); border-radius: 3px; }
.mwEingabe { font: 700 34px ui-monospace, monospace; letter-spacing: .3em; text-align: center; margin: 10px 0; padding: 4px; border-radius: 8px; background: #0c0e12; }
.mwTasten { display: grid; grid-template-columns: repeat(3, 72px); gap: 8px; justify-content: center; } .mwZiffer { height: 54px; font-size: 20px !important; }
.mwSchalter { width: 64px; height: 96px; } .mwSchalter.an { background: #1f6a3a !important; border-color: #49d07a !important; }
.mwKlein { font-size: 13px !important; padding: 4px 10px !important; display: block; margin: 8px auto 0; }
body.mwAktiv #spieler, body.mwAktiv #hilfe, body.mwAktiv #hilfePad, body.mwAktiv #uhr, body.mwAktiv #tacho, body.mwAktiv #tFz, body.mwAktiv #tKarte, body.mwAktiv #tStart, body.mwAktiv #tSpring, body.mwAktiv #tRennen, body.mwAktiv #tMenue, body.mwAktiv #tEin { display: none !important; }
`;

function h(tag, klasse, text, eltern) { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text !== undefined && text !== null) e.textContent = text; if (eltern) eltern.appendChild(e); return e; }
const EIN_TEXT = {
	mw: ['Maulwürfe', v => v === 0 ? 'automatisch' : String(v)], cd: ['Abklingzeit Ausschalten', v => v + ' s'], rede: ['Diskussion vor der Abstimmung', v => v ? v + ' s' : 'keine'],
	wahl: ['Abstimmung', v => v + ' s'], auf: ['Aufgaben je Kumpel', v => String(v)], not: ['Notfall-Treffen je Spieler', v => String(v)], zeig: ['Nach Rauswurf Rolle verraten', v => v ? 'ja' : 'nein'],
};
const GRUND = { aufgaben: 'Alle Aufgaben der Schicht sind erledigt.', gewaehlt: 'Alle Maulwürfe sind aus dem Stollen geflogen.', verlassen: 'Der letzte Maulwurf hat sich davongemacht.', ueberzahl: 'Die Maulwürfe haben die Oberhand im Stollen.', sabotage: 'Die Bewetterung wurde nicht rechtzeitig repariert.' };

export class Anzeige {
	// M = das Spiel (maulwurf.js): liefert Stand, Bilder der Kostüme und nimmt Aktionen entgegen
	constructor(M) {
		this.M = M; this.offen = null; this.aufgabe = null; this.wahl = null; this.fokus = null; this.marke = '';
		if (!document.getElementById('mwStil')) { const s = h('style', null, CSS, document.head); s.id = 'mwStil'; }
		const hud = this.hudEl = h('div', null, null, document.body); hud.id = 'mwHud'; hud.hidden = true;
		this.dunkel = h('div', 'mwDunkel', null, hud); this.blitz = h('div', 'mwBlitz', null, hud);
		this.tafel = h('div', 'mwTafel', null, hud); this.titel = h('h4', null, '', this.tafel);
		this.fort = h('div', 'mwFort', null, this.tafel); this.fortI = h('i', null, null, this.fort);
		this.liste = h('div', 'mwListe', null, this.tafel); this.alarm = h('div', 'mwAlarm', null, this.tafel);
		this.ort = h('div', 'mwOrt', '', hud); this.meld = h('div', 'mwMeld', '', hud);
		const akt = this.akt = h('div', 'mwAkt', null, hud);
		const k = (name, text, taste, klasse) => { const b = h('button', klasse, null, akt); b.type = 'button'; b.dataset.n = name; b.dataset.std = text; b.dataset.taste = taste; h('span', null, text, b); h('small', null, taste, b); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); M.tue(name); }); return b; };
		this.kn = { nutzen: k('nutzen', 'Benutzen', 'E', 'gelb'), melden: k('melden', 'Melden', 'R', 'rot'), kill: k('kill', 'Ausschalten', 'Q', 'rot'), sab: k('sab', 'Sabotage', 'F', 'rot'), karte: k('karte', 'Karte', 'M', ''), pause: k('pause', 'Menü', 'Tab', '') };
		const f = this.fenster = h('div', null, null, document.body); f.id = 'mwFenster'; f.hidden = true;
		f.addEventListener('pointerdown', e => e.stopPropagation());
	}
	zeigeHud(an) { this.hudEl.hidden = !an; document.body.classList.toggle('mwAktiv', an); if (!an) this.schliesse(true); }
	bild(k, klasse) { const i = document.createElement('img'); i.className = 'mwBild ' + (klasse || ''); i.alt = ''; i.draggable = false; i.src = this.M.bild(k); return i; }

	// ---------- Anzeige im Spiel (einige Male je Sekunde) ----------
	hud(d) {
		const key = JSON.stringify([d.titel, d.mw, d.fort, d.aufgaben, d.alarm]);
		if (key !== this.hudKey) {
			this.hudKey = key; this.titel.textContent = d.titel; this.tafel.classList.toggle('mw', !!d.mw);
			this.fort.style.display = d.fort ? '' : 'none'; if (d.fort) this.fortI.style.width = (d.fort[1] ? d.fort[0] / d.fort[1] * 100 : 0) + '%';
			this.liste.replaceChildren(); for (const a of d.aufgaben) { const z = h('div', a.f ? 'f' : '', a.text + ' ', this.liste); if (a.wo) h('small', null, '· ' + a.wo, z); }
			this.alarm.textContent = d.alarm || '';
		}
		if (this.ort.textContent !== d.ort) this.ort.textContent = d.ort;
		for (const [n, b] of Object.entries(this.kn)) {
			const e = d.knoepfe[n]; b.hidden = !e;
			if (!e) continue;
			b.classList.toggle('aus', !e.an); const t = e.text || b.dataset.std; if (b.firstChild.textContent !== t) b.firstChild.textContent = t;
			const kt = e.taste || b.dataset.taste; if (b.lastChild.textContent !== kt) b.lastChild.textContent = kt;
		}
		this.dunkel.style.opacity = d.dunkel ? '1' : '0';
	}
	meldung(text, ms = 2600, rot = false) { this.meld.textContent = text; this.meld.classList.toggle('rot', rot); clearTimeout(this.meldZeit); if (text) this.meldZeit = setTimeout(() => { this.meld.textContent = ''; }, ms); }
	roterBlitz() { this.blitz.style.transition = 'none'; this.blitz.style.opacity = '.75'; requestAnimationFrame(() => { this.blitz.style.transition = 'opacity 1.6s'; this.blitz.style.opacity = '0'; }); }

	// ---------- Fenster ----------
	// Öffnet ein Fenster; zwingend = Phasenfenster (Rolle, Treffen, Auswertung, Ende), das man nicht wegklicken kann
	zeige(name, bauen, { zwingend = false, durch = false } = {}) {
		this.aufgabe?.schliesse(); this.aufgabe = null;
		this.offen = name; this.zwingend = zwingend; this.fokus = null; this.zeitEl = null;
		const f = this.fenster; f.hidden = false; f.classList.toggle('durch', durch); f.replaceChildren();
		const box = this.box = h('div', 'mwBox', null, f); bauen(box);
		try { document.exitPointerLock?.(); } catch { /* egal */ }
	}
	schliesse(alle = false) {
		if (!this.offen || (this.zwingend && !alle)) return;
		this.aufgabe?.schliesse(); this.aufgabe = null; this.offen = null; this.zwingend = false; this.marke = ''; this.fenster.hidden = true; this.fenster.replaceChildren(); this.fokus = null;
	}
	knopf(eltern, text, tue, klasse) { const b = h('button', klasse, text, eltern); b.type = 'button'; b.addEventListener('click', () => tue(b)); return b; }
	fuss(box) { return h('div', 'mwFuss', null, box); }

	// Tastatur/Controller: Fokus von Knopf zu Knopf (geometrisch, wie im Startmenü des Spiels)
	knoepfe() { return [...this.fenster.querySelectorAll('button')].filter(b => b.offsetParent && !b.disabled); }
	setzeFokus(b) { this.fokus?.classList.remove('mwFokus'); this.fokus = b; if (b) { b.classList.add('mwFokus'); b.scrollIntoView?.({ block: 'nearest' }); } }
	schritt(dx, dy) {
		const k = this.knoepfe(); if (!k.length) return;
		if (!this.fokus || !k.includes(this.fokus)) { this.setzeFokus(k.find(b => b.classList.contains('haupt')) || k[0]); return; }
		const a = this.fokus.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bs = Infinity;
		for (const b of k) { if (b === this.fokus) continue; const r = b.getBoundingClientRect(), ddx = r.left + r.width / 2 - ax, ddy = r.top + r.height / 2 - ay, vor = dx ? ddx * dx : ddy * dy; if (vor <= 4) continue; const s = vor + (dx ? Math.abs(ddy) : Math.abs(ddx)) * 2.5; if (s < bs) { bs = s; best = b; } }
		if (best) this.setzeFokus(best);
	}
	ok() { if (!this.fokus || !this.knoepfe().includes(this.fokus)) { this.schritt(0, 0); return; } this.fokus.click(); }
	// Taste bei offenem Fenster; true = verbraucht
	taste(code) {
		if (!this.offen) return false;
		if (code === 'ArrowLeft') this.schritt(-1, 0); else if (code === 'ArrowRight') this.schritt(1, 0); else if (code === 'ArrowUp') this.schritt(0, -1); else if (code === 'ArrowDown') this.schritt(0, 1);
		else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') this.ok();
		else if (code === 'Escape' || code === 'Backspace') this.schliesse();
		else if (/^(Digit|Numpad)\d$/.test(code) && this.aufgabe) this.aufgabe.ziffer(code.slice(-1));
		else return this.offen !== 'karte'; // bei offener Karte darf man weiterlaufen
		return true;
	}

	// ---------- Phasenfenster ----------
	// Wird bei jedem neuen Stand aufgerufen: öffnet, erneuert oder schließt Rolle / Treffen / Auswertung / Ende
	phase(z) {
		const M = this.M;
		if (z.ph === 'rolle') { if (this.marke !== 'rolle' + z.ru) { this.marke = 'rolle' + z.ru; this.zeige('rolle', b => this.baueRolle(b, z), { zwingend: true }); } }
		else if (z.ph === 'treffen') { const m = 'treffen' + JSON.stringify([z.tr, z.sp.map(s => [s.id, s.l, s.g]), z.ich.st, this.wahl]); if (this.marke !== m) { const fk = this.fokus?.dataset.id; this.marke = m; this.zeige('treffen', b => this.baueTreffen(b, z), { zwingend: true }); if (fk !== undefined) this.setzeFokus(this.knoepfe().find(b => b.dataset.id === fk) || null); } }
		else if (z.ph === 'ergebnis') { const m = 'ergebnis' + z.ru + JSON.stringify(z.er?.st); if (this.marke !== m) { this.marke = m; this.wahl = null; this.zeige('ergebnis', b => this.baueErgebnis(b, z), { zwingend: true }); } }
		else if (z.ph === 'ende') { if (this.marke !== 'ende' + z.ru) { this.marke = 'ende' + z.ru; this.zeige('ende', b => this.baueEnde(b, z), { zwingend: true }); } }
		else if (this.zwingend) { this.wahl = null; this.schliesse(true); }
		if (this.zeitEl) this.zeitEl.textContent = Math.ceil(M.rest) + ' s';
	}
	baueRolle(b, z) {
		const mw = z.ich.ro === 'm', n = z.sp.filter(s => !s.zu).length, zahl = maulwurfZahl(n, z.ei.mw);
		b.classList.add('mwMitte'); h('p', 'leise', 'Schicht ' + z.ru + ' im Stollen 7', b);
		if (z.ue) { h('div', 'mwGross gruen', 'Übungsrunde', b); h('p', null, 'Zu wenige Spieler für einen Maulwurf (ab ' + MIN + '). Sieh dich um und probiere die Aufgaben aus.', b); }
		else if (z.ich.ro === null) { h('div', 'mwGross', 'Zuschauer', b); h('p', null, 'Die Runde läuft schon. Du schaust als Geist zu und bist ab der nächsten Runde dabei.', b); }
		else if (mw) {
			h('div', 'mwGross rot', 'Maulwurf', b); h('p', null, 'Schalte die Kumpel aus, ohne aufzufliegen. Sabotiere, nutze die Schächte, lüge beim Treffen.', b);
			if (z.ich.pa.length) { h('h3', null, 'Dein Komplize', b); const r = h('div', 'mwZeile', null, b); for (const id of z.ich.pa) { const s = z.sp.find(q => q.id === id); if (s) r.appendChild(this.bild(s)); } }
		} else { h('div', 'mwGross gruen', 'Kumpel', b); h('p', null, 'Erledige deine Aufgaben und finde heraus, wer der Maulwurf ist. ' + (zahl === 1 ? 'Unter euch ist 1 Maulwurf.' : 'Unter euch sind ' + zahl + ' Maulwürfe.'), b); }
		const me = z.sp.find(s => s.id === this.M.ichId); if (me) b.appendChild(Object.assign(this.bild(me, 'gross'), { style: 'margin: 6px auto' }));
	}
	baueTreffen(b, z) {
		const M = this.M, ich = z.sp.find(s => s.id === M.ichId), lebe = !!ich?.l, wahl = z.tr.teil === 'wahl', kannWaehlen = wahl && lebe && z.ich.st === null;
		this.zeitEl = h('span', 'mwZeit', '', b);
		const von = z.sp.find(s => s.id === z.tr.von), kopf = h('div', 'mwReihe', null, b);
		if (von) kopf.appendChild(this.bild(von, 'klein'));
		h('h2', null, z.tr.a === 'leiche' ? 'Fund gemeldet!' : 'Die Alarmglocke läutet!', kopf);
		h('p', null, !wahl ? 'Besprecht euch: Wer war wo? Wer verhält sich seltsam? Gleich wird abgestimmt.' : !lebe ? 'Du bist ein Geist und schaust nur zu.' : z.ich.st !== null ? 'Deine Stimme ist abgegeben. Warten auf die anderen …' : 'Wer soll aus dem Stollen fliegen? Kostüm antippen, dann bestätigen.', b);
		const raster = h('div', 'mwKarten', null, b);
		for (const s of z.sp) {
			if (s.zu) continue;
			const k = this.knopf(raster, null, () => { if (!kannWaehlen || !s.l) return; this.wahl = this.wahl === s.id ? null : s.id; this.phase(z); }, 'mwKarte' + (s.l ? '' : ' tot') + (this.wahl === s.id ? ' gewaehlt' : ''));
			k.dataset.id = s.id; k.disabled = !kannWaehlen || !s.l; k.appendChild(this.bild(s));
			if (s.id === M.ichId) h('span', 'marke', 'du', k); if (s.g) h('span', 'haken', '✔', k);
			if (s.id === z.tr.opfer) k.classList.add('tot');
		}
		const fuss = this.fuss(b);
		if (kannWaehlen) {
			const ja = this.knopf(fuss, this.wahl ? 'Stimme abgeben' : 'Erst ein Kostüm wählen', () => { if (this.wahl) M.sende({ a: 'stimme', z: this.wahl }); }, 'haupt'); ja.disabled = !this.wahl; ja.dataset.id = '_ja';
			this.knopf(fuss, 'Überspringen', () => M.sende({ a: 'stimme', z: 'skip' })).dataset.id = '_skip';
		}
	}
	baueErgebnis(b, z) {
		const e = z.er; if (!e) return;
		this.zeitEl = h('span', 'mwZeit', '', b); h('h2', null, 'Auswertung', b);
		const raster = h('div', 'mwKarten', null, b), punkte = new Map();
		const karte = (s, klasse) => { const k = h('div', 'mwBox mwKarte ' + (klasse || ''), null, raster); k.style.cssText = 'width:auto;box-shadow:none;padding:4px 4px 26px'; if (s) k.appendChild(this.bild(s)); else h('div', 'mwMitte', 'Übersprungen', k); return h('div', 'punkte', null, k); };
		for (const s of z.sp) if (!s.zu && (s.l || s.id === e.raus)) punkte.set(s.id, karte(s, s.id === e.raus ? 'gewaehlt' : ''));
		punkte.set('skip', karte(null));
		for (const [wer, ziel] of e.st) { const s = z.sp.find(q => q.id === wer), p = punkte.get(ziel === null ? 'skip' : ziel); if (s && p) p.appendChild(this.bild(s, 'klein')); }
		const text = h('div', 'mwMitte', null, b);
		if (e.raus !== null && e.k) {
			text.appendChild(Object.assign(this.bild(e.k, 'gross'), { style: 'margin: 0 auto' }));
			h('p', null, 'Dieser Wichtel wird in den Förderkorb gesetzt und fährt aus.', text);
			if (e.mw !== null) { h('div', 'mwGross ' + (e.mw ? 'gruen' : 'rot'), e.mw ? 'Das war ein Maulwurf.' : 'Das war kein Maulwurf.', text).style.fontSize = '30px'; h('p', 'leise', e.restMw === 0 ? 'Kein Maulwurf mehr im Stollen.' : e.restMw === 1 ? 'Noch 1 Maulwurf im Stollen.' : 'Noch ' + e.restMw + ' Maulwürfe im Stollen.', text); }
		} else h('p', null, e.gleich ? 'Gleichstand – niemand muss gehen.' : 'Niemand muss gehen.', text).style.fontSize = '22px';
	}
	baueEnde(b, z) {
		const e = z.en; if (!e) return; const kumpel = e.sieg === 'kumpel', ichMw = z.ich.ro === 'm', gewonnen = z.ich.ro && (kumpel !== ichMw);
		b.classList.add('mwMitte'); this.zeitEl = h('span', 'mwZeit', '', b);
		h('div', 'mwGross ' + (kumpel ? 'gruen' : 'rot'), kumpel ? 'Die Kumpel gewinnen' : (e.mw.length > 1 ? 'Die Maulwürfe gewinnen' : 'Der Maulwurf gewinnt'), b);
		h('p', null, GRUND[e.grund] || '', b);
		if (z.ich.ro) h('p', null, gewonnen ? 'Sieg für dich!' : 'Diesmal verloren.', b).style.fontWeight = '700';
		if (e.mw.length) { h('h3', null, e.mw.length > 1 ? 'Die Maulwürfe waren' : 'Der Maulwurf war', b); const r = h('div', 'mwZeile', null, b); for (const id of e.mw) { const s = z.sp.find(q => q.id === id); if (s) r.appendChild(this.bild(s)); } }
		h('p', 'leise', 'Gleich geht es zurück in die Einfahrt.', b);
	}

	// ---------- Garderobe: Kostüm wählen ----------
	garderobe() {
		const M = this.M;
		const bauen = b => {
			const z = M.z, ich = z?.sp.find(s => s.id === M.ichId); if (!ich) { h('p', null, 'Warte auf den Gastgeber …', b); return; }
			h('h2', null, 'Garderobe', b); h('p', 'leise', 'Im Stollen gibt es keine Namen. Man erkennt dich nur an Farbe, Hut und Zubehör.', b);
			const g = h('div', 'mwGarderobe', null, b); g.appendChild(this.bild(ich, 'gross')); const r = h('div', null, null, g);
			const belegt = new Set(z.sp.filter(s => s.id !== M.ichId).map(s => s.f)), setze = k => M.sende({ a: 'ko', k: { f: ich.f, h: ich.h, z: ich.z, ...k } });
			h('h3', null, 'Farbe: ' + FARBEN[ich.f].name, r); const fa = h('div', 'mwFarben', null, r);
			FARBEN.forEach((f, i) => { const k = this.knopf(fa, belegt.has(i) ? '✕' : '', () => setze({ f: i }), i === ich.f ? 'gewaehlt' : ''); k.style.background = '#' + f.hex.toString(16).padStart(6, '0'); k.disabled = belegt.has(i); k.title = f.name; k.dataset.id = 'f' + i; });
			h('h3', null, 'Hut', r); const hu = h('div', 'mwWahl', null, r); HUETE.forEach((n, i) => { this.knopf(hu, n, () => setze({ h: i }), i === ich.h ? 'gewaehlt' : '').dataset.id = 'h' + i; });
			h('h3', null, 'Zubehör', r); const zu = h('div', 'mwWahl', null, r); ZUBEHOER.forEach((n, i) => { this.knopf(zu, n, () => setze({ z: i }), i === ich.z ? 'gewaehlt' : '').dataset.id = 'z' + i; });
			this.knopf(this.fuss(b), 'Fertig', () => this.schliesse(), 'haupt').dataset.id = '_ok';
		};
		this.zeige('garderobe', bauen); this.neu = () => { const fk = this.fokus?.dataset.id; this.zeige('garderobe', bauen); if (fk) this.setzeFokus(this.knoepfe().find(q => q.dataset.id === fk) || null); };
	}
	// ---------- Starttafel: Einstellungen und Start ----------
	starttafel() {
		const M = this.M;
		const bauen = b => {
			const z = M.z; if (!z) { h('p', null, 'Warte auf den Gastgeber …', b); return; }
			const n = z.sp.length, zahl = maulwurfZahl(n, z.ei.mw);
			h('h2', null, 'Maulwurfsalarm', b); h('p', 'leise', 'Stollen 7 unter der Talwiese. Die Kumpel erledigen ihre Schicht – aber mindestens einer ist ein Maulwurf.', b);
			h('h3', null, 'In der Einfahrt: ' + n + ' von 6', b); const r = h('div', 'mwZeile', null, b); r.style.justifyContent = 'flex-start'; for (const s of z.sp) r.appendChild(this.bild(s, 'klein'));
			h('p', null, n < MIN ? 'Unter ' + MIN + ' Spielern gibt es keinen Maulwurf: Übungsrunde (umsehen, Aufgaben ausprobieren).' : 'Diese Runde: ' + (zahl === 1 ? '1 Maulwurf' : zahl + ' Maulwürfe') + ' unter ' + n + ' Wichteln.' + (z.ei.mw === 2 && n < 5 ? ' (Zwei Maulwürfe erst ab 5 Spielern.)' : ''), b);
			h('h3', null, 'Einstellungen', b);
			for (const [k, [name, text]] of Object.entries(EIN_TEXT)) {
				const [, min, max, schritt] = EINSTELLUNGEN[k], zeile = h('div', 'mwReihe', null, b); h('span', null, name, zeile);
				const minus = this.knopf(zeile, '−', () => M.sende({ a: 'ein', k, v: z.ei[k] - schritt })); minus.disabled = z.ei[k] <= min; minus.dataset.id = k + '-';
				h('b', null, text(z.ei[k]), zeile);
				const plus = this.knopf(zeile, '+', () => M.sende({ a: 'ein', k, v: z.ei[k] + schritt })); plus.disabled = z.ei[k] >= max; plus.dataset.id = k + '+';
			}
			const fuss = this.fuss(b);
			this.knopf(fuss, 'Kostüm', () => this.garderobe()).dataset.id = '_ko';
			this.knopf(fuss, 'Schließen', () => this.schliesse()).dataset.id = '_zu';
			this.knopf(fuss, n < MIN ? 'Übungsrunde starten' : 'Runde starten', () => { M.sende({ a: 'start' }); this.schliesse(); }, 'haupt').dataset.id = '_start';
		};
		this.zeige('tafel', bauen); this.neu = () => { const fk = this.fokus?.dataset.id; this.zeige('tafel', bauen); if (fk) this.setzeFokus(this.knoepfe().find(q => q.dataset.id === fk) || null); };
	}
	// neuer Stand vom Gastgeber: offene Garderobe/Starttafel neu zeichnen (nur wenn sich für sie etwas geändert hat)
	stand(z) {
		if (this.offen !== 'garderobe' && this.offen !== 'tafel') return;
		if (z.ph !== 'lobby') { this.schliesse(); return; }
		const key = JSON.stringify([z.sp, z.ei]); if (key !== this.standKey) { this.standKey = key; this.neu?.(); }
	}

	// ---------- Sabotage-Menü (nur Maulwürfe) ----------
	sabotage() {
		const M = this.M;
		this.zeige('sabotage', b => {
			h('h2', null, 'Sabotage', b); const cd = Math.ceil(M.lokal.sc), aktiv = !!M.z.sa;
			h('p', 'leise', aktiv ? 'Es läuft schon eine Sabotage.' : cd > 0 ? 'Bereit in ' + cd + ' s.' : 'Wähle, was ausfallen soll.', b);
			const k = (art, titel, text) => { const kn = this.knopf(b, null, () => { M.sende({ a: 'sab', s: art }); this.schliesse(); }, 'rot'); kn.style.cssText = 'display:block;width:100%;text-align:left;margin:8px 0'; h('b', null, titel, kn); h('div', 'leise', text, kn); kn.disabled = aktiv || cd > 0; };
			k('licht', 'Hauptsicherung raus (Licht aus)', 'Die Kumpel sehen nur noch wenige Meter weit, du siehst normal. Reparatur: Schaltschrank in der Lampenstube.');
			k('luft', 'Bewetterung ausschalten', K.SABOTAGEN.luft.zeit + ' s Zeit, sonst gewinnen die Maulwürfe. Reparatur an ZWEI Schaltschränken: Wetterschacht und Leitstand.');
			k('funk', 'Störsender', 'Aufgabenliste und Fortschritt der Kumpel fallen aus. Reparatur: Schaltschrank im Funkraum.');
			this.knopf(this.fuss(b), 'Schließen', () => this.schliesse());
		});
	}

	// ---------- Karte ----------
	karte() {
		this.zeige('karte', b => {
			h('h2', null, 'Stollen 7', b);
			const c = this.plan = document.createElement('canvas'); c.width = K.B * 8; c.height = K.T * 8; c.className = 'mwPlan'; b.appendChild(c);
			h('p', 'leise', 'Weiß = du · Gelb = deine Aufgaben · Rot = Sabotage reparieren' + (this.M.z?.ich.ro === 'm' ? ' · Vierecke = Schächte (gleiche Farbe = verbunden)' : ''), b);
			this.knopf(this.fuss(b), 'Schließen', () => this.schliesse(), 'haupt');
			this.malePlan();
		}, { durch: true });
	}
	malePlan() {
		const c = this.plan, M = this.M; if (!c || this.offen !== 'karte') return;
		const x = c.getContext('2d'), s = 8, hex = v => '#' + v.toString(16).padStart(6, '0');
		x.fillStyle = '#0c0e12'; x.fillRect(0, 0, c.width, c.height);
		x.fillStyle = '#4a4f58'; for (const g of K.GAENGE) x.fillRect(g.r[0] * s, g.r[1] * s, (g.r[2] - g.r[0]) * s, (g.r[3] - g.r[1]) * s);
		x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 15px system-ui, sans-serif';
		for (const r of K.RAEUME) { const [x0, z0, x1, z1] = r.r; x.fillStyle = hex(r.boden); x.fillRect(x0 * s, z0 * s, (x1 - x0) * s, (z1 - z0) * s); x.strokeStyle = hex(r.streif); x.lineWidth = 3; x.strokeRect(x0 * s + 1.5, z0 * s + 1.5, (x1 - x0) * s - 3, (z1 - z0) * s - 3); x.fillStyle = '#fff'; x.fillText(r.name, (x0 + x1) / 2 * s, (z0 + z1) / 2 * s, (x1 - x0) * s - 8); }
		const punkt = (p, farbe, r = 6) => { x.fillStyle = farbe; x.beginPath(); x.arc(p.x * s, p.z * s, r, 0, 7); x.fill(); x.strokeStyle = '#000'; x.lineWidth = 1.5; x.stroke(); };
		const z = M.z; if (!z) return;
		if (z.ich.ro === 'm') K.SCHAECHTE.forEach(v => { x.fillStyle = ['#f07d1a', '#5ad0ff', '#c9a0ff'][v.netz]; x.fillRect(v.x * s - 6, v.z * s - 6, 12, 12); x.strokeStyle = '#000'; x.strokeRect(v.x * s - 6, v.z * s - 6, 12, 12); });
		for (const p of M.zielPunkte()) punkt(p, '#ffd21e');
		if (z.sa) K.SABOTAGEN[z.sa.a].tafeln.forEach((t, i) => { if (!z.sa.te[i]) punkt(t, '#ff3a2a', 8); });
		punkt(K.GLOCKE, '#b0201c', 5);
		const p = M.ortLokal(); x.save(); x.translate(p.x * s, p.z * s); x.rotate(-M.blick()); x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 12); x.lineTo(7, -8); x.lineTo(0, -3); x.lineTo(-7, -8); x.closePath(); x.fill(); x.stroke(); x.restore();
	}

	// ---------- Pause / Hilfe ----------
	pause() {
		const M = this.M;
		this.zeige('pause', b => {
			h('h2', null, 'Maulwurfsalarm', b);
			h('p', 'leise', 'W A S D laufen · Maus umsehen · E benutzen (Aufgabe, Schacht, Glocke, Reparatur) · R Fund melden · M Karte · Tab dieses Menü. Maulwurf: Q ausschalten · F Sabotage · E an einer Bodenklappe = Schacht (A/D weiter, E raus). Controller: Y benutzen, B melden, X ausschalten, RB Sabotage, LB Karte, Menü-Taste dieses Menü.', b);
			h('p', 'leise', 'Kumpel gewinnen, wenn alle Aufgaben erledigt oder alle Maulwürfe hinausgewählt sind. Maulwürfe gewinnen, wenn sie mindestens so viele sind wie die Kumpel oder die Bewetterung nicht rechtzeitig repariert wird. Wer ausgeschaltet wurde, macht als Geist seine Aufgaben weiter.', b);
			const f = this.fuss(b);
			this.knopf(f, 'Maulwurfsalarm verlassen', () => { this.schliesse(); M.verlasse(); }, 'rot');
			if (M.z?.ue && M.z.ph !== 'lobby') this.knopf(f, 'Übungsrunde beenden', () => { M.sende({ a: 'abbruch' }); this.schliesse(); });
			this.knopf(f, 'Einstellungen des Spiels', () => { this.schliesse(); M.einstellungen(); });
			this.knopf(f, 'Weiter', () => this.schliesse(), 'haupt');
		});
	}

	// ---------- Minispiel an einer Station ----------
	// art = Minispiel, titel = Überschrift, fertig = Rückruf bei Erfolg
	spiel(art, titel, fertig, opt) {
		this.zeige('aufgabe', b => {
			h('h2', null, titel, b); const feld = h('div', null, null, b);
			this.aufgabe = oeffneAufgabe(art, feld, () => { fertig(); setTimeout(() => { if (this.offen === 'aufgabe') this.schliesse(); }, 650); }, opt);
			this.knopf(this.fuss(b), 'Abbrechen', () => this.schliesse());
		});
	}
}
