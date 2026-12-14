// HZ Untergrund: Wettkämpfe (14.12.2026, Wunsch Ole: „alle Spiele müssen echte Spiele sein, allein oder in der Gruppe gegeneinander“).
// Gemeinsames Gerüst für alle Spiele der Halle: Runden mit Countdown, Punkte, Rangliste, Sieger, Bestwerte der Sitzung.
// Ohne Schiedsrichter: Jeder meldet im eigenen Stand (Feld tw.wk) seine Runden als [Spiel, Runden-Nummer, Alter in s, Dauer, Punkte,
// fertig, Wert]. Wer bei einem Spiel bereitsteht (bereit() des Spiels), übernimmt eine laufende Runde der anderen – der Startzeitpunkt
// ergibt sich aus dem gemeldeten Alter (Uhren der Geräte müssen nicht gleich gehen). Am Ende rechnet jeder dieselbe Rangliste.
// Bestwerte der Sitzung stehen in tw.wb = { Spiel: Wert }. Allein gespielt läuft alles genauso, nur mit einer Zeile in der Liste.
import { nachAbstand } from './ton.js';

const r2 = v => Math.round(v * 100) / 100;

export class Wettkampf {
	constructor(T) {
		this.T = T; this.spiele = {}; this.runden = new Map(); this.best = {}; this.gesetzt = false;
		const e = this.feld = document.createElement('div');
		e.style.cssText = 'position:fixed;right:14px;top:250px;padding:8px 12px;border-radius:8px;background:rgba(10,14,22,.74);color:#e8f4ff;font:600 13px/1.45 system-ui,sans-serif;pointer-events:none;z-index:30;display:none;min-width:190px;max-width:260px;border:1px solid rgba(255,214,90,.4)';
		document.body.appendChild(e);
		this.gross = document.createElement('div'); // große Zahl in der Bildmitte (Countdown, LOS, TOR)
		this.gross.style.cssText = 'position:fixed;left:50%;top:26%;transform:translate(-50%,-50%);color:#fff;font:800 84px system-ui,sans-serif;text-shadow:0 4px 24px rgba(0,0,0,.7);pointer-events:none;z-index:32;display:none';
		document.body.appendChild(this.gross); this.grossBis = 0;
	}
	// Spiel anmelden: { name, bereit(): mache ich mit?, zeit: true = Wert ist eine Zeit (kleiner ist besser), text(wert): Anzeige,
	//   punkteText(p), ende(ergebnis), start(runde): Runde beginnt (LOS), neu(runde): Runde angelegt/übernommen, alleFertigEndet }
	registriere(g, spiel) { this.spiele[g] = spiel; }
	get ich() { return this.T.api.ich; }

	// ---------- Runden ----------
	starte(g, dauer, vorlauf = 3) {
		const r = { g, id: Math.floor(Date.now() / 100) % 1e9, t0: performance.now() + vorlauf * 1000, dauer, von: this.ich.id, punkte: 0, fertig: 0, wert: 0, vorbei: 0, los: false, sek: 99 };
		this.runden.set(g, r); this.spiele[g]?.neu?.(r); return r;
	}
	runde(g) { return this.runden.get(g) || null; }
	// Sekunden seit dem Start (negativ = Countdown); null = keine Runde
	zeit(g) { const r = this.runden.get(g); return r ? (performance.now() - r.t0) / 1000 : null; }
	phase(g) { const r = this.runden.get(g); return !r ? 'aus' : r.vorbei ? 'ende' : performance.now() < r.t0 ? 'vor' : 'laeuft'; }
	melde(g, punkte, fertig = 0, wert = 0) { const r = this.runden.get(g); if (!r || r.vorbei || r.fertig) return; r.punkte = punkte; r.wert = wert; if (fertig) r.fertig = 1; } // wer fertig ist, behält sein Ergebnis
	// alle Teilnehmer der Runde (ich und die anderen mit derselben Runden-Nummer), beste zuerst
	tabelle(g) {
		const r = this.runden.get(g); if (!r) return [];
		const aus = [{ id: this.ich.id, name: this.ich.name, punkte: r.punkte, fertig: r.fertig, wert: r.wert, ich: true }];
		for (const s of this.T.api.andere.values()) {
			const wk = this.T.twVon(s)?.wk; if (!Array.isArray(wk)) continue;
			for (const e of wk) if (Array.isArray(e) && e[0] === g && e[1] === r.id) aus.push({ id: s.id, name: s.name, punkte: +e[4] || 0, fertig: e[5] ? 1 : 0, wert: +e[6] || 0 });
		}
		const zeit = this.spiele[g]?.zeit;
		return aus.sort((a, b) => zeit ? (b.fertig - a.fertig) || (a.fertig ? a.wert - b.wert : b.punkte - a.punkte) : (b.punkte - a.punkte) || String(a.id).localeCompare(String(b.id)));
	}
	// Bestwert der Sitzung: true = neuer eigener Bestwert
	beste(g, wert) {
		const zeit = this.spiele[g]?.zeit, alt = this.best[g];
		if (alt !== undefined && (zeit ? wert >= alt : wert <= alt)) return false;
		this.best[g] = r2(wert); return true;
	}
	bestenliste(g) {
		const aus = []; if (this.best[g] !== undefined) aus.push({ name: this.ich.name, wert: this.best[g], ich: true });
		for (const s of this.T.api.andere.values()) { const w = this.T.twVon(s)?.wb?.[g]; if (Number.isFinite(w)) aus.push({ name: s.name, wert: w }); }
		const zeit = this.spiele[g]?.zeit; return aus.sort((a, b) => zeit ? a.wert - b.wert : b.wert - a.wert);
	}

	// ---------- Anzeige ----------
	zeigeGross(text, ms = 900, farbe = '#fff') { this.gross.textContent = text; this.gross.style.color = farbe; this.gross.style.display = 'block'; this.grossBis = performance.now() + ms; }
	// Tafel eines Spiels: Titel, Zeit, Rangliste (bzw. Bestenliste, wenn keine Runde läuft)
	anzeige(g, zusatz = '') {
		const S = this.spiele[g], ph = this.phase(g), z = this.zeit(g), esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
		const wertText = e => e.fertig && S.zeit ? S.text(e.wert) : S.punkteText ? S.punkteText(e.punkte, e) : e.punkte + ' P';
		let h = `<div style="opacity:.75;font-size:11px;letter-spacing:.06em">${esc(S.name).toUpperCase()}</div>`;
		if (ph === 'aus') {
			const b = this.bestenliste(g);
			h += b.length ? '<div style="opacity:.8">Bestenliste (heute)</div>' + b.slice(0, 6).map((e, i) => `<div${e.ich ? ' style="color:#ffd65a"' : ''}>${i + 1}. ${esc(e.name)} · ${S.text ? S.text(e.wert) : e.wert}</div>`).join('') : '<div style="opacity:.8">Noch kein Ergebnis</div>';
			return h + zusatz;
		}
		const r = this.runden.get(g);
		h += ph === 'vor' ? `<div style="font-size:20px">Start in ${Math.ceil(-z)} s</div>` : ph === 'laeuft' ? `<div style="font-size:20px">${S.zeit ? (z).toFixed(1) + ' s' : 'noch ' + Math.max(0, Math.ceil(r.dauer - z)) + ' s'}</div>` : '<div style="font-size:18px;color:#ffd65a">Ergebnis</div>';
		h += this.tabelle(g).slice(0, 6).map((e, i) => `<div${e.ich ? ' style="color:#ffd65a"' : ''}>${i + 1}. ${esc(e.name)} · ${wertText(e)}</div>`).join('');
		return h + zusatz;
	}
	setze(html) { this.gesetzt = true; if (this.feld.innerHTML !== html) this.feld.innerHTML = html; if (this.feld.style.display !== 'block') this.feld.style.display = 'block'; }

	// ---------- jedes Bild ----------
	update() {
		const T = this.T, jetzt = performance.now();
		if (!this.gesetzt && this.feld.style.display !== 'none') this.feld.style.display = 'none';
		this.gesetzt = false;
		if (this.grossBis && jetzt > this.grossBis) { this.gross.style.display = 'none'; this.grossBis = 0; }
		// laufende Runden der anderen übernehmen, wenn ich bei dem Spiel bereitstehe
		for (const s of T.api.andere.values()) {
			const wk = T.twVon(s)?.wk; if (!Array.isArray(wk)) continue;
			for (const e of wk) {
				if (!Array.isArray(e) || e.length < 7 || !this.spiele[e[0]] || !Number.isFinite(e[1]) || !Number.isFinite(e[2]) || !Number.isFinite(e[3]) || e[7]) continue; // e[7] = Runde schon vorbei
				const g = e[0], meine = this.runden.get(g);
				if (meine && meine.id === e[1]) continue;
				if (meine && !meine.vorbei && !(e[1] < meine.id && jetzt < meine.t0)) continue; // eigene Runde läuft: nur im Countdown weicht sie der älteren
				if (meine?.vorbei && meine.altId === e[1]) continue;
				if (e[2] > e[3] || !this.spiele[g].bereit?.()) continue;
				const r = { g, id: e[1], t0: jetzt - e[2] * 1000, dauer: e[3], von: s.id, punkte: 0, fertig: 0, wert: 0, vorbei: 0, los: e[2] > 0.3, sek: 99 };
				this.runden.set(g, r); this.spiele[g].neu?.(r);
				if (e[2] > 0.3) this.spiele[g].start?.(r);
				T.api.kurzTipp(this.spiele[g].name + ': Du bist dabei (' + s.name + ' hat gestartet).', 2500);
			}
		}
		for (const [g, r] of this.runden) {
			const S = this.spiele[g], z = (jetzt - r.t0) / 1000;
			if (!r.vorbei) {
				if (z < 0) { const sek = Math.ceil(-z); if (sek !== r.sek) { r.sek = sek; if (sek <= 3) { T.ton.ping(0.5); this.zeigeGross(String(sek), 700); } } }
				else if (!r.los) { r.los = true; T.ton.ding(); this.zeigeGross('LOS!', 900, '#7dff9a'); S.start?.(r); }
				const tab = this.tabelle(g), alle = tab.length > 0 && tab.every(e => e.fertig);
				if (z > r.dauer || (alle && S.alleFertigEndet !== false && z > 0.5)) { r.vorbei = jetzt; r.altId = r.id; }
			} else if (!r.gemeldet && jetzt - r.vorbei > 1300) { // kurze Frist, damit die letzten Punkte der anderen da sind
				r.gemeldet = true;
				const tab = this.tabelle(g), sieger = tab[0], mein = tab.find(e => e.ich);
				const wt = e => e.fertig && S.zeit ? S.text(e.wert) : S.punkteText ? S.punkteText(e.punkte, e) : e.punkte + ' Punkte';
				if (!S.ende?.(tab, r)) {
					if (tab.length > 1) T.api.kurzTipp(sieger.ich ? S.name + ': Du hast gewonnen! (' + wt(sieger) + ')' : S.name + ': ' + sieger.name + ' gewinnt (' + wt(sieger) + '). Du: ' + wt(mein), 5000);
					else T.api.kurzTipp(S.name + ' – Ergebnis: ' + wt(mein), 4000);
				}
				if (sieger?.ich && tab.length > 1) T.ton.fang(true);
			} else if (jetzt - r.vorbei > 9000) this.runden.delete(g);
		}
	}
	stand(s) {
		const jetzt = performance.now(), wk = [];
		for (const r of this.runden.values()) wk.push([r.g, r.id, r2((jetzt - r.t0) / 1000), r.dauer, r2(r.punkte), r.fertig, r2(r.wert), r.vorbei ? 1 : 0]);
		if (wk.length) s.wk = wk;
		if (Object.keys(this.best).length) s.wb = this.best;
	}
	laut(p, weit = 40) { return nachAbstand(this.T.api.camera.position.distanceTo(p), weit); }
}
