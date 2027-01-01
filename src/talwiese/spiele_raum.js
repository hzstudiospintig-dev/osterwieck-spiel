// HZ Untergrund: Kino und Tresor als echte Spiele (14.12.2026, Nachbesserung: „alle Spiele und Aktivitäten müssen echte Spiele sein“).
// - Kino-Quiz „1, 2 oder 3“: Die Leinwand zeigt acht Fragen mit drei Antworten; vor der Leinwand liegen drei Leuchtfelder. Wer bei
//   Ablauf der Zeit auf dem richtigen Feld steht, bekommt einen Punkt. Geht an jedem Gerät (man läuft nur), allein oder gegeneinander.
// - Tresor knacken: vierstelliger Code aus den Ziffern 1–6. Nach jedem Versuch: ● = Ziffer richtig und am richtigen Platz, ○ = Ziffer
//   kommt vor, steht aber woanders. Es zählt die Zeit; in der Gruppe haben alle denselben Code – wer zuerst knackt, gewinnt.
//   Eingabe: Tasten 1–6, Rücktaste, Eingabe; am Handy die Knöpfe im Fenster. E schließt das Fenster.
// Fragen und Code hängen nur an der Runden-Nummer (wettkampf.js): Alle Mitspieler sehen dasselbe, ohne zusätzliche Netz-Daten.
import * as THREE from 'three';
import { PULTE } from './ausbau.js';

const PI = Math.PI;
const TASTEN = ['1', '2', '3', '4', '5', '6', 'weg', 'ok', 'zu']; // Reihenfolge im Tresor-Fenster (3 × 3) für Steuerkreuz und Pfeiltasten
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
// Kino: drei Antwortfelder vor der Leinwand (Hallen-Koordinaten); von den Sitzen aus liegt Feld 1 links
const FELDER = [[38.4, 42.6], [42.9, 47.1], [47.4, 51.6]], FX0 = -20, FX1 = -15.6, FARBEN = ['#ff5a48', '#ffd23a', '#4aa8ff'], FARBEN_HEX = [0xff5a48, 0xffd23a, 0x4aa8ff];
const JE = 9, ZEIGEN = 6.5, ANZAHL = 8; // Sekunden je Frage, davon Bedenkzeit; Fragen je Runde
// [Frage, Antwort 1, Antwort 2, Antwort 3, Nummer der richtigen]
const FRAGEN = [
	['Wie viele Beine hat eine Spinne?', '6', '8', '10', 2], ['Welcher Planet ist der Sonne am nächsten?', 'Merkur', 'Venus', 'Mars', 1], ['Wie viele Minuten hat ein Tag?', '1240', '1440', '1640', 2],
	['Was ist schwerer: 1 kg Federn oder 1 kg Blei?', 'Federn', 'Blei', 'gleich schwer', 3], ['Welche Farbe entsteht aus Blau und Gelb?', 'Grün', 'Orange', 'Lila', 1], ['Wie viele Saiten hat eine normale Gitarre?', '4', '6', '8', 2],
	['Bei wie viel Grad Celsius gefriert Wasser?', '0', '10', '32', 1], ['Wie viele Bundesländer hat Deutschland?', '14', '16', '18', 2], ['In welchem Bundesland liegt Osterwieck?', 'Niedersachsen', 'Thüringen', 'Sachsen-Anhalt', 3],
	['Welches Gebirge liegt südlich von Osterwieck?', 'Harz', 'Eifel', 'Rhön', 1], ['Wie viele Räder hat der Koloss in der Garage?', '4', '6', '8', 2], ['Wie viele Spieler stehen beim Fußball je Team auf dem Platz?', '9', '10', '11', 3],
	['Was misst ein Tacho?', 'Tempo', 'Gewicht', 'Temperatur', 1], ['Wie viele Ecken hat ein Würfel?', '6', '8', '12', 2], ['Welches Tier ist das größte der Erde?', 'Elefant', 'Blauwal', 'Giraffe', 2],
	['Wie viele Tage hat ein Schaltjahr?', '364', '365', '366', 3], ['Was ist 7 × 8?', '54', '56', '58', 2], ['Wie heißt der höchste Berg im Harz?', 'Brocken', 'Zugspitze', 'Wurmberg', 1],
	['Welches Fahrzeug hat einen Rotor?', 'Hubschrauber', 'Kart', 'Hoverboard', 1], ['Wie viele Kontinente gibt es?', '5', '6', '7', 3], ['Woraus besteht Eis?', 'Wasser', 'Salz', 'Luft', 1],
	['Wie viele Zähne hat ein Erwachsener normalerweise?', '28', '32', '36', 2], ['Was ist ein Lithophan?', 'ein Lichtbild aus dünnem Material', 'ein Musikinstrument', 'ein Gestein', 1], ['Wie viele Sekunden hat eine Stunde?', '360', '3600', '36000', 2],
	['Welche dieser Zahlen ist eine Primzahl?', '21', '27', '29', 3], ['Wie viele Felder hat ein Schachbrett?', '64', '81', '100', 1], ['Wie viele Runden zählt das Kartrennen hier unten?', '2', '3', '5', 2]];

export class Raumspiele {
	constructor(T) {
		this.T = T; this.W = T.wettkampf; this.S = T.spiele; this.U = T.unterwelt;
		const W = this.W, g = this.S.gruppe;
		// ---- Kino ----
		const c = this.kc = document.createElement('canvas'); c.width = 1024; c.height = 384; this.kx = c.getContext('2d');
		this.ktex = new THREE.CanvasTexture(c); this.ktex.colorSpace = THREE.SRGBColorSpace;
		this.tafel = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 5.2), new THREE.MeshBasicMaterial({ map: this.ktex })); this.tafel.rotation.y = -PI / 2; this.tafel.position.set(-14.5, 3.25, 45); this.tafel.visible = false; g.add(this.tafel);
		this.felder = FELDER.map(([z0, z1], i) => {
			const zc = document.createElement('canvas'); zc.width = zc.height = 128; const x = zc.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#111'; x.font = 'bold 96px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.translate(64, 64); x.rotate(-PI / 2); x.fillText(String(i + 1), 0, 6);
			const t = new THREE.CanvasTexture(zc); t.colorSpace = THREE.SRGBColorSpace;
			const m = new THREE.Mesh(new THREE.PlaneGeometry(FX1 - FX0, z1 - z0).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: t, color: FARBEN_HEX[i] })); m.position.set((FX0 + FX1) / 2, 0.035, (z0 + z1) / 2); g.add(m); return m;
		});
		this.kq = { punkte: 0, gewertet: -1, bild: '' };
		W.registriere('kq', { name: 'Kino-Quiz', bereit: () => this.zuFuss() && this.inZone(-39.6, 36, -14, 54), neu: () => { this.kq = { punkte: 0, gewertet: -1, bild: '' }; }, punkteText: p => p + ' richtig' });
		T.neu?.pulte.push({ g: 'kq', ...PULTE.kino, dauer: ANZAHL * JE + 1, vor: 5, text: 'Kino-Quiz starten (8 Fragen)', hilfe: 'Kino-Quiz „1, 2 oder 3“: Stell dich vor der Leinwand auf das Feld mit der richtigen Antwort, bevor die Zeit abläuft.' });
		// ---- Tresor ----
		W.registriere('tr', { name: 'Tresor knacken', zeit: true, text: s => s.toFixed(1) + ' s', punkteText: p => p + (p === 1 ? ' Versuch' : ' Versuche'), bereit: () => this.zuFuss() && this.inZone(-39.6, -54, -18, -36) || this.T.modus?.von === this,
			neu: r => { this.tr = { id: r.id, code: [0, 1, 2, 3].map(i => hash(r.id, i + 11) % 6 + 1), versuche: [], ein: [], fertig: false }; this.male(); } });
		this.tr = null; this.fok = 0; this.baueFenster();
	}
	get ich() { return this.T.api.ich; }
	zuFuss() { return this.ich.imAuto < 0 && !this.T.modus; }
	inZone(x0, z0, x1, z1) { const p = this.ich.pos; if (p.y > -15 || !this.U.nah(p.x, p.z)) return false; const [x, z] = this.U.lokal(p.x, p.z); return x > x0 && x < x1 && z > z0 && z < z1; }

	// ---------- Kino ----------
	fragen(id) { // acht verschiedene Fragen in fester Reihenfolge je Runde
		return FRAGEN.map((f, i) => [hash(id, i + 300), f]).sort((a, b) => a[0] - b[0]).slice(0, ANZAHL).map(e => e[1]);
	}
	maleKino(f, nr, rest, zeigt) {
		const schluessel = nr + '|' + rest + '|' + zeigt; if (schluessel === this.kq.bild) return; this.kq.bild = schluessel;
		const x = this.kx; x.fillStyle = '#0b0d12'; x.fillRect(0, 0, 1024, 384);
		x.fillStyle = '#9fb4c8'; x.font = '600 26px system-ui, Arial'; x.textAlign = 'left'; x.fillText('KINO-QUIZ · Frage ' + (nr + 1) + ' von ' + ANZAHL, 30, 44);
		x.textAlign = 'right'; x.fillStyle = zeigt ? '#7dff9a' : '#ffd65a'; x.fillText(zeigt ? 'Richtig ist Feld ' + f[4] : 'noch ' + rest + ' s', 994, 44);
		x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '700 46px system-ui, Arial'; x.fillText(f[0], 512, 130, 960);
		for (let i = 0; i < 3; i++) {
			const bx = 30 + i * 328; x.globalAlpha = zeigt && f[4] !== i + 1 ? 0.25 : 1; x.fillStyle = FARBEN[i]; x.beginPath(); x.roundRect(bx, 190, 308, 160, 18); x.fill();
			x.fillStyle = '#111'; x.font = '800 40px system-ui, Arial'; x.fillText(String(i + 1), bx + 154, 236); x.font = '700 34px system-ui, Arial'; x.fillText(f[i + 1], bx + 154, 300, 290);
		}
		x.globalAlpha = 1; this.ktex.needsUpdate = true;
	}
	kinoUpdate() {
		const W = this.W, ph = W.phase('kq'), K = this.kq;
		this.tafel.visible = ph === 'laeuft' || ph === 'vor';
		let richtig = 0;
		if (ph === 'vor') { const x = this.kx, z = Math.ceil(-W.zeit('kq')), s = 'vor' + z; if (K.bild !== s) { K.bild = s; x.fillStyle = '#0b0d12'; x.fillRect(0, 0, 1024, 384); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '700 56px system-ui, Arial'; x.fillText('KINO-QUIZ „1, 2 oder 3“', 512, 150); x.font = '600 34px system-ui, Arial'; x.fillStyle = '#ffd65a'; x.fillText('Auf das Feld mit der richtigen Antwort stellen · Start in ' + z + ' s', 512, 240, 980); this.ktex.needsUpdate = true; } }
		if (ph === 'laeuft') {
			const r = W.runde('kq'), z = W.zeit('kq'), nr = Math.min(ANZAHL - 1, Math.floor(z / JE)), u = z - nr * JE, f = this.fragen(r.id)[nr], zeigt = u >= ZEIGEN;
			this.maleKino(f, nr, Math.max(0, Math.ceil(ZEIGEN - u)), zeigt);
			if (zeigt) { richtig = f[4];
				if (K.gewertet < nr) { // einmal je Frage: Wo stehe ich?
					K.gewertet = nr; let feld = 0;
					if (this.zuFuss() && this.inZone(FX0, 38, FX1, 52)) { const lz = this.U.lokal(this.ich.pos.x, this.ich.pos.z)[1]; feld = FELDER.findIndex(([a, b]) => lz >= a && lz <= b) + 1; }
					if (feld === f[4]) { K.punkte++; this.T.ton.ping(1); this.T.api.kurzTipp('Richtig!', 1200); } else { this.T.ton.fang(false); this.T.api.kurzTipp(feld ? 'Leider falsch.' : 'Kein Feld gewählt.', 1200); }
					W.melde('kq', K.punkte);
				}
			}
		}
		this.felder.forEach((m, i) => { const k = richtig ? (richtig === i + 1 ? 1.5 : 0.12) : this.tafel.visible ? 0.8 : 0.28; m.material.color.setHex(FARBEN_HEX[i]).multiplyScalar(k); });
	}

	// ---------- Tresor ----------
	baueFenster() {
		const e = this.fenster = document.createElement('div');
		e.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(380px,94vw);padding:16px 16px;border-radius:12px;background:rgba(10,14,22,.92);color:#e8f4ff;font:600 15px/1.4 system-ui,sans-serif;z-index:46;display:none;border:1px solid rgba(255,214,90,.5);text-align:center';
		document.body.appendChild(e);
		e.addEventListener('pointerdown', ev => { const k = ev.target?.dataset?.k; if (!k) return; ev.preventDefault(); ev.stopPropagation(); this.fok = Math.max(0, TASTEN.indexOf(String(k))); this.tippe(k); });
	}
	hilfe() { const g = this.T.api.pad?.aktiv ? 'pad' : this.T.api.touch?.aktiv ? 'handy' : 'pc'; return g === 'pad' ? 'Steuerkreuz: wählen · A: drücken · X: ⌫ · Y: prüfen · B: zu' : g === 'handy' ? 'Tippen · ✕ schließt' : 'Tasten 1–6, ⌫, Eingabe · Pfeile + Leertaste · Esc schließt'; }
	male() {
		const t = this.tr, e = this.fenster; if (!t) { e.style.display = 'none'; return; }
		const ph = this.W.phase('tr'), z = this.W.zeit('tr');
		const zeile = v => `<div style="letter-spacing:.35em;font-size:20px">${v.z.join('')} <span style="letter-spacing:.1em;color:#ffd65a">${'●'.repeat(v.voll)}${'○'.repeat(v.halb)}${'·'.repeat(4 - v.voll - v.halb)}</span></div>`;
		// Knöpfe groß (Handy: mind. 64 × 58 px), der mit Controller/Tastatur gewählte ist gelb umrandet (this.fok, Reihenfolge TASTEN)
		const kn = (k, text) => (k = String(k), `<button data-k="${k}" style="width:${k === 'ok' || k === 'weg' || k === 'zu' ? 98 : 98}px;height:58px;margin:4px;border-radius:10px;border:2px solid ${TASTEN[this.fok] === k ? '#ffd65a' : 'rgba(255,255,255,.5)'};background:${TASTEN[this.fok] === k ? 'rgba(120,96,20,.95)' : 'rgba(40,52,70,.9)'};box-shadow:${TASTEN[this.fok] === k ? '0 0 0 3px rgba(255,214,90,.55)' : 'none'};color:#fff;font:700 24px system-ui;touch-action:none">${text}</button>`);
		e.innerHTML = `<div style="opacity:.75;font-size:12px;letter-spacing:.06em">TRESOR KNACKEN · 4 Ziffern aus 1–6</div>`
			+ (ph === 'vor' ? `<div style="font-size:22px;margin:10px">Start in ${Math.ceil(-z)} s</div>` : '')
			+ `<div style="max-height:190px;overflow:hidden;margin:6px 0">${t.versuche.slice(-6).map(zeile).join('')}</div>`
			+ (t.fertig ? `<div style="font-size:22px;color:#7dff9a;margin:8px">Geknackt! ${t.zeit.toFixed(1)} s</div>` : `<div style="font-size:30px;letter-spacing:.4em;margin:6px 0">${(t.ein.join('') + '____').slice(0, 4)}</div><div>${[1, 2, 3].map(n => kn(n, n)).join('')}</div><div>${[4, 5, 6].map(n => kn(n, n)).join('')}</div><div>${kn('weg', '⌫')}${kn('ok', 'OK')}${kn('zu', '✕')}</div>`)
			+ `<div style="opacity:.7;font-size:11px;margin-top:6px">● richtig am Platz · ○ kommt vor, anderer Platz · ${this.hilfe()}</div>`;
	}
	tippe(k) {
		const t = this.tr; if (!t) return;
		if (k === 'zu') { this.T.beende(); return; }
		if (t.fertig || this.W.phase('tr') !== 'laeuft') return;
		if (k === 'weg') t.ein.pop();
		else if (k === 'ok') {
			if (t.ein.length < 4) return;
			const c = t.code.slice(), z = t.ein.slice(); let voll = 0, halb = 0;
			for (let i = 0; i < 4; i++) if (z[i] === c[i]) { voll++; c[i] = z[i] = 0; }
			for (let i = 0; i < 4; i++) if (z[i]) { const j = c.indexOf(z[i]); if (j >= 0) { halb++; c[j] = 0; } }
			t.versuche.push({ z: t.ein.slice(), voll, halb }); t.ein = [];
			if (voll === 4) { t.fertig = true; t.zeit = this.W.zeit('tr'); this.W.melde('tr', t.versuche.length, 1, t.zeit); const neu = this.W.beste('tr', t.zeit); this.T.ton.klonk(0.9); this.T.ton.ding(); this.T.api.kurzTipp('Tresor geknackt in ' + t.zeit.toFixed(1) + ' s' + (neu ? ' – neuer Bestwert' : '') + '!', 4000); }
			else { this.T.ton.klick(); this.W.melde('tr', t.versuche.length); }
		} else if (t.ein.length < 4) { t.ein.push(+k); this.T.ton.klick(); }
		this.male();
	}
	oeffne() {
		const W = this.W, ph = W.phase('tr');
		if (ph === 'aus' || ph === 'ende' || !this.tr || this.tr.id !== W.runde('tr')?.id) { W.starte('tr', 240, 3); this.T.api.kurzTipp('Tresor knacken: Wer im Tresorraum steht und das Pult benutzt, spielt mit demselben Code.', 4200); }
		this.T.setzeModus({ art: 'tresor', von: this }); this.fenster.style.display = 'block'; this.male();
		this.fok = 0; if (document.pointerLockElement) document.exitPointerLock?.(); // Maus frei, damit man die Knöpfe anklicken kann
	}
	// Modus (talwiese.js): Figur steht, Tasten gehen ans Schloss
	steuere(dt) { const ich = this.ich; ich.tempo = 0; ich.figur.gruppe.position.copy(ich.pos); ich.figur.bewege(dt, 0); if (this.W.phase('tr') === 'vor') this.male(); }
	taste(m, code, an) {
		if (!an) return; const n = /^(?:Digit|Numpad)([1-6])$/.exec(code);
		if (n) this.tippe(n[1]); else if (code === 'Backspace') this.tippe('weg'); else if (code === 'Enter' || code === 'NumpadEnter') this.tippe('ok');
		else if (code === 'ArrowLeft') this.fokus(-1, 0); else if (code === 'ArrowRight') this.fokus(1, 0); else if (code === 'ArrowUp') this.fokus(0, -1); else if (code === 'ArrowDown') this.fokus(0, 1);
	}
	// Eingabe-Fokus (talwiese.js exklusiv/padFokus): Tresor-Fenster hat die Tasten und den Controller für sich
	exklusiv() { return !!this.tr && this.fenster.style.display !== 'none'; }
	springe() { this.tippe(TASTEN[this.fok]); } // Leertaste: den gewählten Knopf drücken
	fokus(dx, dy) { const x = this.fok % 3, y = Math.floor(this.fok / 3), nx = Math.max(0, Math.min(2, x + dx)), ny = Math.max(0, Math.min(2, y + dy)); this.fok = ny * 3 + nx; this.male(); }
	padSteuer(m, pad, dt, jetzt) {
		const K = { A: 0, B: 1, X: 2, Y: 3, MENUE: 9, HOCH: 12, RUNTER: 13, LINKS: 14, RECHTS: 15 };
		if (pad.gedrueckt(K.LINKS)) this.fokus(-1, 0); if (pad.gedrueckt(K.RECHTS)) this.fokus(1, 0); if (pad.gedrueckt(K.HOCH)) this.fokus(0, -1); if (pad.gedrueckt(K.RUNTER)) this.fokus(0, 1);
		const sx = Math.abs(pad.lx) > 0.6 ? Math.sign(pad.lx) : 0, sy = Math.abs(pad.ly) > 0.6 ? Math.sign(pad.ly) : 0;
		if ((sx || sy) && jetzt - (this.stickZeit || 0) > 230) { this.stickZeit = jetzt; this.fokus(sy ? 0 : sx, sy); } else if (!sx && !sy) this.stickZeit = 0;
		if (pad.gedrueckt(K.A)) this.tippe(TASTEN[this.fok]);
		if (pad.gedrueckt(K.X)) this.tippe('weg');
		if (pad.gedrueckt(K.Y)) this.tippe('ok');
		if (pad.gedrueckt(K.B) || pad.gedrueckt(K.MENUE)) this.T.beende();
		return true;
	}
	einAus() { this.T.modus = null; this.verlassen(); }
	verlassen() { this.fenster.style.display = 'none'; }
	tipp(m, geraet) { return geraet === 'handy' ? '' : geraet === 'pad' ? 'Steuerkreuz: wählen · A: drücken · X: ⌫ · Y: prüfen · B: schließen' : '1–6: Ziffer · Eingabe: prüfen · Pfeile + Leertaste · Esc/E: schließen'; }

	angebot(p) {
		if (p.y > -15 || !this.U.nah(p.x, p.z)) return null;
		const l = this.S.lokalP(p), d = Math.hypot(l.x - PULTE.tresor.x, l.z - PULTE.tresor.z);
		if (d > 2.1 || l.y > 1.5) return null;
		const ph = this.W.phase('tr');
		return { abstand: d, text: ph === 'laeuft' || ph === 'vor' ? 'Tresor knacken (läuft)' : 'Tresor knacken starten', tue: () => this.oeffne() };
	}
	update() {
		if (!this.U.gruppe.visible) return;
		this.kinoUpdate();
		if (this.T.modus?.von === this && this.W.phase('tr') === 'aus') this.T.beende(); // Runde vorbei: Fenster zu
		if (this.T.modus?.von === this || this.inZone(-39.6, -54, -18, -36)) this.W.setze(this.W.anzeige('tr', this.W.phase('tr') === 'aus' ? '<div style="opacity:.7;font-size:11px">E am Pult: Tresor knacken</div>' : ''));
	}
}
