// HZ Untergrund: die Wettkämpfe der Halle (14.12.2026, Großauftrag Ole) auf dem Gerüst aus wettkampf.js. Alle allein spielbar oder in
// der Gruppe gegeneinander (Rangliste links im Bild, Sieger am Ende, Bestwerte der Sitzung):
// - Lichtjagd (neu, Spielhalle Nord): 36 Leuchtfelder; grüne (+1) und goldene (+3) Felder betreten, rote (−2) meiden. 45 Sekunden.
// - Lava-Parcours (neu, Spielhalle Nord): über 15 Plattformen zum Ziel, der Boden ist Lava (zurück zum Checkpoint). Zeit zählt.
// - Hoverball (neu, Ball-Arena): mit Buggy, Hoverbike, Kart … den Ball ins gegnerische Tor schieben; zwei Teams, allein gegen den Torwart.
// - Kartrennen: 3 Runden ab dem Startsignal (Pult im Fahrerlager oder Taste G im Kart). · Schanzen-Weitsprung: jede Fahrt über die Schanze.
// - Paintball-Runde: Treffer auf Mitspieler (2 Punkte) und auf die aufleuchtenden Zielscheiben am Arena-Netz (1 Punkt), 2 Minuten.
// - Schießstand: die 10-Schuss-Serie zählt als Runde (spiele.js meldet die Punkte).
// Dazu der Anschluss für Paket B: Tor „SEKTOR B“ (anschlussB, siehe anschluss_b.txt).
// Netz (Feld tw im Stand): lj = [Runde, genommene Felder …] · bl = Ball vom Ballführer · bk = eigener Stoß · wk/wb aus wettkampf.js.
import * as THREE from 'three';
import { LICHTJAGD as LJ, PARCOURS as PC, BALL, PULTE, SCHLEUSE_B } from './ausbau.js';
import { Rundenuhr, STRECKE, zeitText } from './kartbahn.js';

const V3 = THREE.Vector3, PI = Math.PI, r2 = v => Math.round(v * 100) / 100;
// fester Zufall aus zwei Zahlen (auf allen Geräten gleich)
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const BR = 0.9;                       // Radius des Balls
const [FX0, FZ0, FX1, FZ1] = BALL.feld, MX = (FX0 + FX1) / 2, MZ = (FZ0 + FZ1) / 2, [TZ0, TZ1] = BALL.tor, TIEF = BALL.tief;
const PB_ZIELE = [[24, 2.6, -11.75, 0], [36, 3.2, -11.75, 0], [48, 2.6, -11.75, 0], [24, 2.6, 29.75, PI], [36, 3.2, 29.75, PI], [48, 2.6, 29.75, PI]]; // Zielscheiben am Netz: x, y, z, Drehung

function ballBild() {
	const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
	g.fillStyle = '#e9e6dc'; g.fillRect(0, 0, 256, 128);
	g.fillStyle = '#ffb020'; for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 8, 0, 20, 128);
	g.fillStyle = '#15171a'; g.fillRect(0, 56, 256, 16); for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(i * 32 + 16, 28, 7, 0, 7); g.arc(i * 32 + 16, 100, 7, 0, 7); g.fill(); }
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Neu {
	constructor(T) {
		this.T = T; this.W = T.wettkampf; this.S = T.spiele; this.U = T.unterwelt;
		const W = this.W, tipp = (t, ms = 3600) => T.api.kurzTipp(t, ms);
		// Start-Pulte: Spiel, Ort (Halle), Dauer, Countdown
		this.pulte = [
			{ g: 'lj', ...LJ.pult, dauer: 45, vor: 4, text: 'Lichtjagd starten (45 s)', hilfe: 'Lichtjagd: auf die grünen und goldenen Felder laufen, rote meiden. Wer mitmachen will, kommt in die Halle.' },
			{ g: 'pc', ...PC.pult, dauer: 150, vor: 7, text: 'Lava-Parcours starten', hilfe: 'Lava-Parcours: Alle auf die grüne Startplatte! Rennen und springen (Shift + Leertaste), der Boden ist Lava.' },
			{ g: 'kr', ...PULTE.kart, dauer: 300, vor: 12, text: 'Kartrennen starten (3 Runden)', hilfe: 'Kartrennen in 12 Sekunden: ins Kart und auf die Bahn! Die drei Runden zählen ab der Start-Ziel-Linie.' },
			{ g: 'pb', ...PULTE.paint, dauer: 120, vor: 5, text: 'Paintball-Runde starten (2 min)', hilfe: 'Paintball: Mitspieler treffen = 2 Punkte, leuchtende Scheiben am Netz = 1 Punkt. Markierer nehmen (Gestell oder Q)!' },
			{ g: 'hb', ...BALL.pult, dauer: 180, vor: 7, text: 'Hoverball starten (3 min)', hilfe: 'Hoverball: Ball ins Tor der anderen schieben. Buggys stehen in den Gängen; Einfahrt über die Gatter in den Längsbanden. X: Boost.' },
			{ g: 'hbr', aktion: 'reset', ...BALL.reset, text: 'Punktestand auf null' }];
		W.registriere('lj', { name: 'Lichtjagd', bereit: () => this.zuFuss() && this.inZone(-10, 34, 8, 54), neu: r => this.ljNeu(r) });
		W.registriere('pc', { name: 'Lava-Parcours', zeit: true, text: s => s.toFixed(2) + ' s', punkteText: p => p ? 'Platte ' + p + ' / ' + (PC.platten.length - 1) : 'am Start', bereit: () => this.zuFuss() && this.platte() === 0,
			neu: () => { this.pc = null; }, start: r => this.pcStart(r) });
		W.registriere('kr', { name: 'Kartrennen', zeit: true, text: zeitText, punkteText: p => p < 0 ? 'vor der Linie' : 'Runde ' + Math.min(3, Math.floor(p / 1000) + 1) + ' / 3', bereit: () => this.meinFahrzeug()?.art === 'kart',
			neu: () => { this.kr = { uhr: new Rundenuhr(), runden: -1, fertig: false }; } });
		W.registriere('pb', { name: 'Paintball', bereit: () => this.zuFuss() && this.pbWaffe() && this.inZone(6, -16, 60, 32), neu: () => { const w = T.api.waffen; this.pb = { t0: w?.treffer || 0, g0: w?.getroffen || 0, ziele: 0, hit: new Set() }; } });
		W.registriere('hb', { name: 'Hoverball', bereit: () => this.inZone(BALL.x0, BALL.z0 - 8, BALL.x1, BALL.z1), punkteText: (p, e) => (this.team(e.id) ? 'Blau' : 'Orange') + ' · ' + p + (p === 1 ? ' Tor' : ' Tore'), alleFertigEndet: false,
			neu: r => { this.hbRunde = { id: r.id, teams: null }; if (r.t0 > performance.now()) this.kickoff(0, r.t0); }, start: r => this.hbStart(r), ende: (tab) => this.hbEnde(tab) });
		W.registriere('ss', { name: 'Schießstand', bereit: () => T.modus?.art === 'waffe' && T.modus.von === this.S, punkteText: p => p + ' Ringe' });
		W.registriere('ws', { name: 'Schanzen-Weitsprung', text: w => w.toFixed(1) + ' m' });
		// Nachbesserung 14.12.: auch Driftfläche, Halfpipe und Sprungturm werden gewertet (Bestwerte der Sitzung)
		W.registriere('dr', { name: 'Drift-Kette', text: p => Math.round(p) + ' P' }); W.registriere('ho', { name: 'Sprunghöhe', text: w => w.toFixed(1) + ' m' }); W.registriere('tu', { name: 'Turmsprung', text: w => w.toFixed(1) + ' m' });
		this.drift = { p: 0, pause: 0 }; this.hoch = 0; this.turm = null;
		this.tipp = tipp;
		this.baueLichtjagd(); this.baueBall(); this.baueZiele(); this.anstoss = null; this.resetNr = Math.floor(Date.now() / 1000) % 1e6 * 10; this.resetGesehen = new Map(); this.tafelSchluessel = '';
		this.pc = null; this.kr = null; this.pb = null; this.hbRunde = null; this.wsLuft = false; this.wsAb = null; this.fussAlt = null;
		// Anschluss für Paket B (Social-Deduction-Spiel): das andere Spiel meldet sich mit registriere({ text, tue }) an
		const B = SCHLEUSE_B, vor = this.U.inWelt(B.vor.x, 0, B.vor.z);
		this.anschlussB = T.anschlussB = { lokal: { x: B.tor.x, z: B.tor.z }, tor: this.U.inWelt(B.tor.x, 0, B.tor.z), ankunft: { x: vor.x, y: vor.y, z: vor.z, blick: this.S.weltR(PI / 2) }, ziel: null,
			registriere(o) { this.ziel = o && typeof o.tue === 'function' ? o : null; } };
	}
	// ---------- Hilfen ----------
	get ich() { return this.T.api.ich; }
	lp() { return this.S.lokalP(this.ich.pos); }                                   // meine Lage in Hallen-Koordinaten
	unten() { return this.ich.pos.y < -15 && this.U.nah(this.ich.pos.x, this.ich.pos.z); }
	zuFuss() { return this.ich.imAuto < 0 && !this.T.modus; }
	inZone(x0, z0, x1, z1, p = this.ich.pos) { if (p.y > -15 || !this.U.nah(p.x, p.z)) return false; const [x, z] = this.U.lokal(p.x, p.z); return x > x0 && x < x1 && z > z0 && z < z1; }
	meinFahrzeug() { const m = this.T.modus; return m?.von === this.S.fuhrpark && m.art === 'fahr' ? m.v : null; }
	pbWaffe() { const a = this.T.api.waffen?.art || 0; return a >= 1 && a <= 4; }

	// ---------- Pulte (E) und Tor Sektor B ----------
	angebot(p) {
		if (p.y > -15 || !this.U.nah(p.x, p.z)) return null;
		const l = this.S.lokalP(p); let best = null;
		for (const q of this.pulte) { const d = Math.hypot(l.x - q.x, l.z - q.z); if (d < 2.1 && l.y < 1.5 && (!best || d < best.abstand)) best = { abstand: d, q }; }
		if (best?.q.aktion === 'reset') return { abstand: best.abstand, text: best.q.text, tue: () => this.resetTaste() };
		if (best) {
			const q = best.q, ph = this.W.phase(q.g), name = this.W.spiele[q.g].name;
			if (ph === 'aus' || ph === 'ende') return { abstand: best.abstand, text: q.text, tue: () => { this.W.starte(q.g, q.dauer, q.vor); this.tipp(q.hilfe, 5200); this.T.ton.ding(); } };
			return { abstand: best.abstand, text: name + (ph === 'vor' ? ' startet gleich …' : ' läuft …'), tue: () => this.tipp(q.hilfe, 4200) };
		}
		const B = SCHLEUSE_B, d = Math.hypot(l.x - B.vor.x, l.z - B.vor.z);
		if (d < 2.4 && l.y < 1.5) { const z = this.anschlussB.ziel; return { abstand: d, text: z ? (z.text || 'Sektor B betreten') : 'Tor Sektor B', tue: () => { if (z) z.tue(); else this.tipp('Sektor B ist verriegelt. Hinter dem Tor wird noch gebaut …', 3200); } }; }
		return null;
	}
	// Taste G / Knopf „Start“ im Fahrzeug
	inArena(v) { return v.x > BALL.x0 && v.x < BALL.x1 && v.z > BALL.z0 && v.z < BALL.z1; }
	startText(v) { return v.art === 'kart' && this.W.phase('kr') === 'aus' && v.z > 56 && v.z < 150 ? 'Rennen' : this.W.phase('hb') === 'aus' && this.inArena(v) ? 'Anpfiff' : ''; }
	startTaste(v) {
		const t = this.startText(v); if (!t) return;
		if (t === 'Rennen') { this.W.starte('kr', 300, 6); this.tipp('Kartrennen: 3 Runden. Start in 6 Sekunden – wer im Kart sitzt, ist dabei.', 4200); }
		else { this.W.starte('hb', 180, 5); this.tipp('Hoverball: Anpfiff in 5 Sekunden!', 3000); }
	}
	// Punktestand auf null (Pult, G/N im Fahrzeug, Steuerkreuz, Knopf am Handy): Ball in die Mitte, Anstoß mit Countdown
	resetTaste() {
		if (!this.unten() || !this.inZone(BALL.x0 - 14, BALL.z0 - 6, BALL.x1 + 6, BALL.z1 + 6)) return;
		this.resetNr++; this.hbResetLokal(); this.kickoff(0); this.tipp('Punktestand auf null. Anstoß!', 2400); this.T.ton.ding();
	}
	hbResetLokal() { const B = this.ball; B.tore = [0, 0]; B.x = MX; B.y = BR; B.z = MZ; B.vx = B.vy = B.vz = 0; B.torBis = 0; B.seq++; this.tafelSchluessel = ''; }

	// ---------- Lichtjagd ----------
	baueLichtjagd() {
		const n = LJ.n, im = new THREE.InstancedMesh(new THREE.BoxGeometry(LJ.feld, 0.04, LJ.feld), new THREE.MeshBasicMaterial({ color: 0xffffff }), n * n), m = new THREE.Matrix4();
		for (let i = 0; i < n * n; i++) { m.makeTranslation(LJ.x0 + (i % n) * LJ.raster + LJ.feld / 2, 0.035, LJ.z0 + Math.floor(i / n) * LJ.raster + LJ.feld / 2); im.setMatrixAt(i, m); im.setColorAt(i, new THREE.Color(0x15171b)); }
		im.name = 'lichtjagd'; this.S.gruppe.add(im);
		this.lj = { im, plan: [], genommen: new Set(), meine: [], id: 0, punkte: 0, farbe: new Int8Array(n * n).fill(9), c: new THREE.Color() };
	}
	ljNeu(r) {
		const L = this.lj; L.plan = []; L.genommen.clear(); L.meine = []; L.id = r.id; L.punkte = 0;
		for (let t = 0.4, k = 0; t < r.dauer - 1; k++) { // immer schneller: Abstand 1,05 → 0,5 s, Leuchtdauer 2,4 → 1,4 s
			const h = hash(r.id, k), f = t / r.dauer, art = (h >>> 8) % 10;
			L.plan.push({ k, t, bis: t + 2.4 - f, pad: h % (LJ.n * LJ.n), wert: art === 0 ? -2 : art === 1 ? 3 : 1 }); t += 1.05 - 0.55 * f;
		}
	}
	ljUpdate() {
		const L = this.lj, W = this.W, ph = W.phase('lj'), z = W.zeit('lj'), n = LJ.n, soll = new Int8Array(n * n);
		if (ph === 'laeuft' && L.id === W.runde('lj').id) {
			for (const s of this.T.api.andere.values()) { const e = this.T.twVon(s)?.lj; if (Array.isArray(e) && e[0] === L.id) for (let i = 1; i < e.length; i++) L.genommen.add(e[i]); }
			let mein = -1;
			if (this.zuFuss() && this.unten()) { const l = this.lp(), a = (l.x - LJ.x0) / LJ.raster, b = (l.z - LJ.z0) / LJ.raster; if (l.y < 0.6 && a >= 0 && a < n && b >= 0 && b < n && a % 1 < LJ.feld / LJ.raster && b % 1 < LJ.feld / LJ.raster) mein = Math.floor(b) * n + Math.floor(a); }
			for (const e of L.plan) {
				if (z < e.t || z >= e.bis || L.genommen.has(e.k)) continue;
				if (e.pad === mein) { L.genommen.add(e.k); L.meine.push(e.k); if (L.meine.length > 12) L.meine.shift(); L.punkte += e.wert; W.melde('lj', L.punkte); if (e.wert > 0) this.T.ton.ping(e.wert > 1 ? 1 : 0.6); else this.T.ton.klonk(0.5); continue; }
				soll[e.pad] = e.wert;
			}
		} else if (ph === 'vor') soll.fill(Math.floor(-z * 2) % 2 ? 5 : 0); // Countdown: alle Felder blinken weiß
		let neu = false;
		for (let i = 0; i < n * n; i++) if (soll[i] !== L.farbe[i]) { L.farbe[i] = soll[i]; L.im.setColorAt(i, L.c.setHex(soll[i] === 1 ? 0x30ff70 : soll[i] === 3 ? 0xffc830 : soll[i] === -2 ? 0xff2a20 : soll[i] === 5 ? 0x8a8d92 : 0x15171b)); neu = true; }
		if (neu) L.im.instanceColor.needsUpdate = true;
	}

	// ---------- Lava-Parcours ----------
	// Nummer der Plattform, auf der ich stehe (−1 = keine)
	platte() {
		if (!this.unten()) return -1; const l = this.lp();
		for (let i = 0; i < PC.platten.length; i++) { const p = PC.platten[i]; if (l.x >= p[0] && l.x <= p[2] && l.z >= p[1] && l.z <= p[3] && Math.abs(l.y - p[4]) < 0.3) return i; }
		return -1;
	}
	aufPlatte(i) { const p = PC.platten[i], w = this.S.welt((p[0] + p[2]) / 2, p[4] + 0.02, (p[1] + p[3]) / 2); this.ich.pos.copy(w); this.ich.vy = 0; }
	pcStart(r) {
		if (this.platte() === 0) this.pc = { t0: r.t0, weit: 0, cp: 0, fertig: false };
		else { this.pc = null; this.tipp('Du standest nicht auf der Startplatte – diese Runde läuft ohne dich.', 3200); }
	}
	pcUpdate() {
		const W = this.W, ph = W.phase('pc');
		if (ph === 'vor' && W.runde('pc') && this.zuFuss()) { const l = this.lp(); if (this.inZone(PC.lava[0], PC.lava[1], PC.lava[2], PC.lava[3]) && l.x > 26.3 && l.x < 40 && l.y < 3) { this.aufPlatte(0); this.tipp('Frühstart! Zurück auf die Startplatte.', 1800); } }
		const L = this.pc; if (!L) return;
		if (ph !== 'laeuft') { if (ph === 'aus') this.pc = null; return; }
		if (L.fertig || !this.zuFuss()) return;
		const i = this.platte();
		if (i > L.weit && i <= L.weit + 2) {
			L.weit = i; const art = PC.platten[i][5];
			if (art === 'z') { L.fertig = true; const zeit = (performance.now() - L.t0) / 1000; W.melde('pc', i, 1, zeit); const neu = W.beste('pc', zeit); this.T.ton.ding(); this.tipp('Ziel! ' + zeit.toFixed(2) + ' s' + (neu ? ' – neuer Bestwert' : ''), 4000); return; }
			if (art === 'c') { L.cp = i; this.T.ton.ping(0.7); this.tipp('Checkpoint', 900); }
			W.melde('pc', i);
		}
		const l = this.lp();
		if (l.y < 0.14 && this.ich.amBoden && l.x > PC.lava[0] && l.x < PC.lava[2] && l.z > PC.lava[1] && l.z < PC.lava[3]) { this.aufPlatte(L.cp); this.T.ton.klatsch(0.8); this.tipp('Lava! Zurück zum ' + (L.cp ? 'Checkpoint' : 'Start') + '.', 1500); }
	}

	// ---------- Fahrzeug-Wettkämpfe: Kartrennen, Weitsprung (aus fahrzeuge_unten.js, jedes Bild am Steuer) ----------
	fahrzeugBild(v, dt) {
		const W = this.W; let zeile = '';
		if (v.art === 'kart' && this.kr && W.phase('kr') === 'laeuft' && !this.kr.fertig) {
			const k = this.kr, e = k.uhr.schritt(v.x, v.z, dt);
			if (e?.start) { k.runden = 0; this.tipp('Runde 1 von 3', 1200); }
			if (e?.runde) { k.runden++; if (k.runden < 3) { this.T.ton.ping(0.8); this.tipp('Runde ' + (k.runden + 1) + ' von 3', 1400); } }
			if (k.runden >= 3) { k.fertig = true; const zeit = W.zeit('kr'); W.melde('kr', 3000, 1, zeit); W.beste('kr', zeit); this.T.ton.ding(); this.tipp('Im Ziel nach ' + zeitText(zeit) + '!', 4000); }
			else W.melde('kr', k.runden < 0 ? -1 : k.runden * 1000 + Math.max(0, k.uhr.alt) / STRECKE.N * 999);
		}
		// Schanze in der Stunthalle: Absprung an der Kante (x = −13), Weite bis zum Aufsetzen
		const luft = v.luft > 0;
		if (luft && !this.wsLuft && v.x > -15.5 && v.x < -11 && v.z > -74 && v.z < -66 && v.vx > 2) this.wsAb = -13;
		if (!luft && this.wsLuft && this.wsAb !== null) {
			const w = v.x - this.wsAb; this.wsAb = null;
			if (w > 2 && v.z > -78 && v.z < -62) { const neu = W.beste('ws', w), b = W.bestenliste('ws')[0]; this.T.ton.ping(0.8); this.tipp('Sprung: ' + w.toFixed(1) + ' m' + (neu ? (b?.ich ? ' – Hallenrekord!' : ' – dein Bestwert') : ''), 3200); }
		}
		// Driftfläche: quer rutschen sammelt Punkte, die Kette endet nach 1,2 s ohne Drift
		{ const D = this.drift, quer = Math.abs(v.vx * Math.cos(v.r) - v.vz * Math.sin(v.r)), tempo = Math.hypot(v.vx, v.vz), drin = v.x > -22 && v.x < 22 && v.z > -102 && v.z < -80;
			if (drin && !luft && quer > 2.2 && tempo > 4) { D.p += quer * dt * 10; D.pause = 0; } else if (D.p > 0 && (D.pause += dt) > 1.2) { if (D.p > 15) { const neu = W.beste('dr', D.p); this.tipp('Drift-Kette: ' + Math.round(D.p) + ' Punkte' + (neu ? ' – dein Bestwert' : ''), 2600); } D.p = 0; }
			if (D.p > 0) zeile += `<div style="color:#ffd65a">Drift ${Math.round(D.p)} P</div>`; else if (drin) { const b = W.bestenliste('dr')[0]; if (b) zeile += `<div style="opacity:.8">Drift-Rekord ${Math.round(b.wert)} P (${b.name})</div>`; } }
		// Sprunghöhe in der Stunthalle (Halfpipe, Schanze): höchster Punkt über dem Hallenboden
		if (luft && v.z < -56) this.hoch = Math.max(this.hoch, v.y);
		if (!luft && this.wsLuft && this.hoch > 0) { if (this.hoch > 1.5) { const neu = W.beste('ho', this.hoch); if (neu) this.tipp('Sprunghöhe: ' + this.hoch.toFixed(1) + ' m – dein Bestwert', 2400); } this.hoch = 0; }
		if (v.x < -29 && v.z < -86 && v.z > -126) { const b = W.bestenliste('ho')[0]; if (b) zeile += `<div style="opacity:.8">Höhen-Rekord ${b.wert.toFixed(1)} m (${b.name})</div>`; }
		this.wsLuft = luft;
		if (v.z < -56 && v.z > -80 && v.x > -30 && v.x < 14) { const b = W.bestenliste('ws')[0]; if (b) zeile += `<div style="opacity:.8">Schanze: Rekord ${b.wert.toFixed(1)} m (${b.name})</div>`; }
		return zeile;
	}

	// ---------- Paintball: Zielscheiben am Netz ----------
	baueZiele() {
		const geo = new THREE.CylinderGeometry(0.45, 0.45, 0.06, 20).rotateX(PI / 2), im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }), PB_ZIELE.length), m = new THREE.Matrix4();
		PB_ZIELE.forEach(([x, y, z, r], i) => { m.makeRotationY(r); m.setPosition(x, y, z); im.setMatrixAt(i, m); im.setColorAt(i, new THREE.Color(0x1a1b1d)); });
		im.name = 'paintball-ziele'; this.S.gruppe.add(im); this.pbIm = im; this.pbFarbe = new Int8Array(PB_ZIELE.length).fill(9); this.pbC = new THREE.Color();
	}
	pbUpdate(dt) {
		const W = this.W, ph = W.phase('pb'), P = this.pb, soll = new Int8Array(PB_ZIELE.length), wf = this.T.api.waffen;
		if (ph === 'laeuft' && P && wf) {
			const r = W.runde('pb'), fenster = Math.floor(W.zeit('pb') / 4), a = hash(r.id, fenster) % 6, b = (a + 1 + hash(r.id, fenster + 77) % 5) % 6;
			for (const i of [a, b]) {
				if (P.hit.has(fenster * 10 + i)) continue;
				soll[i] = 1; const z = PB_ZIELE[i], mitte = this.S.welt(z[0], z[1], z[2]);
				for (const k of wf.kugeln || []) { // Flugstück dieses Bildes gegen die Scheibe
					if (!k.meins) continue; const p1 = k.m.position, ax = p1.x - k.v.x * dt, ay = p1.y - k.v.y * dt, az = p1.z - k.v.z * dt, dx = p1.x - ax, dy = p1.y - ay, dz = p1.z - az;
					const t = THREE.MathUtils.clamp(((mitte.x - ax) * dx + (mitte.y - ay) * dy + (mitte.z - az) * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1);
					if (Math.hypot(ax + dx * t - mitte.x, ay + dy * t - mitte.y, az + dz * t - mitte.z) < 0.6) { P.hit.add(fenster * 10 + i); P.ziele++; soll[i] = 2; this.T.ton.ping(1); this.tipp('Scheibe! +1', 800); break; }
				}
			}
			W.melde('pb', Math.max(0, (wf.treffer - P.t0) * 2 + P.ziele - (wf.getroffen - P.g0)));
		}
		let neu = false;
		for (let i = 0; i < soll.length; i++) if (soll[i] !== this.pbFarbe[i]) { this.pbFarbe[i] = soll[i]; this.pbIm.setColorAt(i, this.pbC.setHex(soll[i] === 1 ? 0xff7a20 : soll[i] === 2 ? 0x30ff70 : 0x1a1b1d)); neu = true; }
		if (neu) this.pbIm.instanceColor.needsUpdate = true;
	}

	// ---------- Hoverball ----------
	baueBall() {
		const g = this.S.gruppe, bild = ballBild();
		const m = new THREE.Mesh(new THREE.SphereGeometry(BR, 22, 14), new THREE.MeshStandardMaterial({ map: bild, emissive: 0xffffff, emissiveMap: bild, emissiveIntensity: 0.3, roughness: 0.5 }));
		const sch = new THREE.Mesh(new THREE.CircleGeometry(BR, 20).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }));
		const tw = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.6, 4.8), new THREE.MeshBasicMaterial({ color: 0x2ea6ff, transparent: true, opacity: 0.75 })); tw.visible = false;
		// Spielstandtafeln über den Toren (ein Bild, laufend gemalt)
		const cv = document.createElement('canvas'); cv.width = 512; cv.height = 224; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; this.tafelCv = cv; this.tafelTex = tex;
		for (const [x, ry] of [[FX0 + 0.7, PI / 2], [FX1 - 0.7, -PI / 2]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 2.97), new THREE.MeshBasicMaterial({ map: tex })); p.position.set(x, 7.6, MZ); p.rotation.y = ry; g.add(p); }
		m.name = 'hoverball'; g.add(m, sch, tw);
		this.ball = { m, sch, tw, haltBis: 0, x: MX, y: BR, z: MZ, vx: 0, vy: 0, vz: 0, tore: [0, 0], seq: 0, gesehen: new Map(), kicks: new Map(), kickNr: Math.floor(Date.now() / 1000) % 1e6 * 100, kick: null, kickZeit: -1e9, torBis: 0, klang: 0 };
	}
	// Wer führt den Ball? Der Spieler mit der kleinsten Kennung unter allen, die in der Arena sind.
	ballFuehrer() {
		const drin = p => this.inZone(BALL.x0 - 1, BALL.z0 - 4, BALL.x1 + 1, BALL.z1 + 1, p), ids = [];
		if (drin(this.ich.pos)) ids.push(String(this.ich.id));
		for (const s of this.T.api.andere.values()) if (s.da && drin(s.pos)) ids.push(String(s.id));
		return ids.length ? ids.sort()[0] : null;
	}
	// Team: 0 = Orange (verteidigt das Tor im Westen, schießt nach Osten), 1 = Blau. Beim Anpfiff nach Kennung verteilt, Nachzügler zum kleineren Team.
	// Wer ist gerade in der Arena (Kennungen, sortiert)?
	arenaSpieler() {
		const drin = p => this.inZone(BALL.x0 - 1, BALL.z0 - 1, BALL.x1 + 1, BALL.z1 + 1, p), ids = [];
		if (drin(this.ich.pos)) ids.push(String(this.ich.id));
		for (const s of this.T.api.andere.values()) if (s.da && s.pos && drin(s.pos)) ids.push(String(s.id));
		return ids.sort();
	}
	// Anstoß: Startplatz je nach Spieleranzahl (1–4) und Team; ohne laufende Runde wechseln die Teams reihum
	teamArena(id) { const k = this.arenaSpieler(), i = k.indexOf(String(id)); return this.W.phase('hb') !== 'aus' ? this.team(id) : (i < 0 ? 0 : i % 2); }
	startplatz(id) {
		const k = this.arenaSpieler(), t = this.teamArena(id), kam = k.filter(x => this.teamArena(x) === t), rang = Math.max(0, kam.indexOf(String(id)));
		const [x, z] = BALL.start(t, rang % 2, Math.min(2, kam.length)); return { x, z, r: BALL.startR(t), team: t };
	}
	// Nach Anpfiff, Tor oder Reset: nach 2 s auf die Startpunkte, 3 s Countdown, dann LOS. Alle Geräte starten das aus demselben Ereignis.
	kickoff(vor = 2000, bis = 0) { // bis: der Rundenstart zählt selbst herunter (Wettkampf)
		const jetzt = performance.now(); this.anstoss = { t: jetzt + vor, frei: bis || jetzt + vor + 3300, sek: 9, bewegt: false, rund: !!bis };
		this.ball.haltBis = this.anstoss.frei;
	}
	anstossUpdate() {
		const A = this.anstoss; if (!A) return; const jetzt = performance.now(), B = this.ball;
		if (!A.bewegt && jetzt >= A.t) {
			A.bewegt = true; const v = this.meinFahrzeug();
			if (v && this.inArena(v)) { const p = this.startplatz(this.ich.id); v.x = p.x; v.z = p.z; v.r = p.r; v.vx = v.vz = v.vy = 0; v.luft = 0; v.lenk = 0; v.y = this.U.halle.bodenLokal(v.x, v.z, 1) ?? 0; v.frostBis = A.frei; this.S.fuhrpark.setze(v); }
			else if (this.zuFuss() && this.inZone(BALL.x0, BALL.z0, BALL.x1, BALL.z1) && this.inZone(FX0, FZ0, FX1, FZ1)) { /* zu Fuß: bleibt stehen, wo man ist */ }
		}
		if (A.bewegt) {
			const sek = Math.ceil((A.frei - jetzt) / 1000);
			if (sek !== A.sek) { A.sek = sek; if (A.rund) { /* zählt die Runde */ } else if (sek > 0 && sek <= 3) { this.W.zeigeGross(String(sek), 800, '#ffd65a'); this.T.ton.ping(0.5); } else if (sek <= 0) { this.W.zeigeGross('LOS!', 800, '#7dff9a'); this.T.ton.ding(); } }
			if (jetzt > A.frei + 100) this.anstoss = null;
		}
		B.haltBis = Math.max(B.haltBis, A.frei);
	}
	tafelMalen(jetzt) {
		const B = this.ball, A = this.anstoss, ph = this.W.phase('hb'), z = this.W.zeit('hb');
		const status = A && jetzt < A.frei ? (A.bewegt ? String(Math.max(1, Math.ceil((A.frei - jetzt) / 1000))) : 'TOR!') : ph === 'laeuft' ? Math.floor(Math.max(0, 180 - z) / 60) + ':' + String(Math.floor(Math.max(0, 180 - z) % 60)).padStart(2, '0') : ph === 'vor' ? 'GLEICH' : 'HOVERBALL';
		const k = B.tore.join(':') + status; if (k === this.tafelSchluessel) return; this.tafelSchluessel = k;
		const g = this.tafelCv.getContext('2d'); g.fillStyle = '#07080a'; g.fillRect(0, 0, 512, 224);
		g.fillStyle = '#ff8a2a'; g.fillRect(0, 0, 8, 224); g.fillStyle = '#2ea6ff'; g.fillRect(504, 0, 8, 224);
		g.textAlign = 'center'; g.font = 'bold 22px Arial'; g.fillStyle = '#ff9a3a'; g.fillText('ORANGE', 110, 36); g.fillStyle = '#5ab8ff'; g.fillText('BLAU', 402, 36);
		g.font = 'bold 120px Arial'; g.fillStyle = '#ff9a3a'; g.fillText(String(B.tore[0]), 110, 150); g.fillStyle = '#5ab8ff'; g.fillText(String(B.tore[1]), 402, 150); g.fillStyle = '#e8e4da'; g.fillText(':', 256, 140);
		g.font = 'bold 40px Arial'; g.fillStyle = '#ffd65a'; g.fillText(status, 256, 205); this.tafelTex.needsUpdate = true;
	}
	team(id) {
		const R = this.hbRunde; if (!R) return 0;
		if (!R.teams) R.teams = new Map();
		if (!R.teams.has(String(id))) {
			if (!R.teams.size) this.W.tabelle('hb').map(e => String(e.id)).sort().forEach((k, i) => R.teams.set(k, i % 2));
			if (!R.teams.has(String(id))) { let a = 0, b = 0; for (const t of R.teams.values()) t ? b++ : a++; R.teams.set(String(id), b < a ? 1 : 0); }
		}
		return R.teams.get(String(id));
	}
	hbStart(r) {
		const B = this.ball; if (this.hbRunde) this.hbRunde.teams = null;
		if (this.ballFuehrer() === String(this.ich.id) || !this.ballFuehrer()) { B.tore = [0, 0]; B.x = MX; B.y = BR; B.z = MZ; B.vx = B.vy = B.vz = 0; B.torBis = 0; B.seq++; }
		this.tipp('Anpfiff! Du spielst für ' + (this.team(this.ich.id) ? 'BLAU (Tor im Westen angreifen)' : 'ORANGE (Tor im Osten angreifen)') + '.', 3600);
	}
	hbEnde(tab) {
		const [a, b] = this.ball.tore;
		if (tab.length < 2) { const neu = this.W.beste('hb', a); this.tipp('Hoverball: ' + a + (a === 1 ? ' Tor' : ' Tore') + ' gegen den Torwart' + (neu ? ' – neuer Bestwert' : '') + '.', 5000); }
		else { const ich = this.team(this.ich.id), sieger = a === b ? -1 : a > b ? 0 : 1; this.tipp('Hoverball: ' + (sieger < 0 ? 'Unentschieden' : (sieger ? 'Blau' : 'Orange') + ' gewinnt') + ' ' + a + ' : ' + b + (sieger === ich ? ' – dein Team!' : ''), 6000); if (sieger === ich) this.T.ton.fang(true); }
		return true;
	}
	// mein Körper für den Ball: Fahrzeug, Hoverbike oder zu Fuß (Hallen-Koordinaten)
	koerper(dt) {
		const m = this.T.modus, v = this.meinFahrzeug();
		if (v) return { x: v.x, z: v.z, y: v.y, r: v.A.r + 0.1, h: v.art === 'koloss' ? 2.6 : 1.3, vx: v.vx, vz: v.vz, vy: v.vy };
		if (m?.von === this.S && m.art === 'hover') { const b = m.b; return { x: b.x, z: b.z, y: (b.g0 || 0) + b.hoch + 0.3, r: 0.95, h: 1.2, vx: b.vx, vz: b.vz, vy: b.vy }; }
		if (!this.zuFuss()) return null;
		const l = this.lp(), a = this.fussAlt; this.fussAlt = { x: l.x, z: l.z };
		return { x: l.x, z: l.z, y: l.y, r: 0.45, h: 1.8, vx: a && dt > 0 ? THREE.MathUtils.clamp((l.x - a.x) / dt, -8, 8) : 0, vz: a && dt > 0 ? THREE.MathUtils.clamp((l.z - a.z) / dt, -8, 8) : 0, vy: Math.max(0, this.ich.vy) };
	}
	hbUpdate(dt) {
		const B = this.ball, T = this.T, W = this.W, jetzt = performance.now(), fuehrer = this.ballFuehrer(), ichFuehre = fuehrer === String(this.ich.id);
		const ph = W.phase('hb'), solo = ph === 'laeuft' && W.tabelle('hb').length < 2, nahDran = this.inZone(BALL.x0 - 30, BALL.z0 - 40, BALL.x1 + 30, BALL.z1 + 30);
		// Stand vom Ballführer, Stöße der anderen
		for (const s of T.api.andere.values()) {
			const tw = T.twVon(s); if (!tw) continue;
			const bl = tw.bl, bk = tw.bk;
			if (Array.isArray(bl) && bl.length >= 9 && bl.every(Number.isFinite) && String(s.id) === fuehrer && B.gesehen.get(s.id) !== bl[0]) {
				B.gesehen.set(s.id, bl[0]);
				if (bl[7] !== B.tore[0] || bl[8] !== B.tore[1]) { if (bl[7] + bl[8] > B.tore[0] + B.tore[1] && nahDran) { W.zeigeGross('TOR!', 1400, bl[7] > B.tore[0] ? '#ff9a3a' : '#5ab8ff'); T.ton.ding(); this.kickoff(2000); } B.tore = [bl[7], bl[8]]; }
				if (jetzt - B.kickZeit > 400) { const d = Math.hypot(bl[1] - B.x, bl[2] - B.y, bl[3] - B.z), k = d > 3 ? 1 : 0.3; B.x += (bl[1] - B.x) * k; B.y += (bl[2] - B.y) * k; B.z += (bl[3] - B.z) * k; B.vx = bl[4]; B.vy = bl[5]; B.vz = bl[6]; }
			}
			if (Array.isArray(bk) && bk.length === 7 && bk.every(Number.isFinite) && B.kicks.get(s.id) !== bk[0]) {
				B.kicks.set(s.id, bk[0]); // ein Stoß wird nur 0,7 s lang gemeldet: was ankommt, ist frisch
				if (ichFuehre && !B.torBis) { B.x = bk[1]; B.y = bk[2]; B.z = bk[3]; B.vx = bk[4]; B.vy = bk[5]; B.vz = bk[6]; }
			}
		}
		if (!nahDran) { B.m.visible = B.sch.visible = false; this.ichFuehre = false; return; }
		B.m.visible = B.sch.visible = true;
		this.anstossUpdate(); this.tafelMalen(jetzt);
		for (const s of T.api.andere.values()) { const hr = T.twVon(s)?.hr; if (Number.isFinite(hr)) { const alt = this.resetGesehen.get(s.id); this.resetGesehen.set(s.id, hr); if (alt !== undefined && alt !== hr) { if (ichFuehre) this.hbResetLokal(); this.kickoff(0); T.api.kurzTipp('Punktestand auf null (' + s.name + ').', 2200); } } }
		if (fuehrer) { // nur rechnen, wenn jemand in der Arena ist
			if (B.torBis) { if (ichFuehre && jetzt > B.torBis) { B.torBis = 0; B.x = MX; B.y = BR; B.z = MZ; B.vx = B.vy = B.vz = 0; B.seq++; } }
				else if (jetzt < B.haltBis) { if (ichFuehre) { B.x = MX; B.y = BR; B.z = MZ; B.vx = B.vy = B.vz = 0; } } // Anstoß: der Ball liegt bis LOS auf dem Mittelpunkt
			else {
				B.vy -= 13 * dt; const lu = 1 - Math.min(1, 0.22 * dt); B.vx *= lu; B.vz *= lu;
				B.x += B.vx * dt; B.y += B.vy * dt; B.z += B.vz * dt;
				if (B.y < BR) { B.y = BR; if (B.vy < -1.5) { B.vy *= -0.62; this.ballTon(Math.min(1, -B.vy / 9)); } else B.vy = 0; const rb = 1 - Math.min(1, 0.8 * dt); B.vx *= rb; B.vz *= rb; }
				if (B.y > BALL.h - BR) { B.y = BALL.h - BR; B.vy = -Math.abs(B.vy) * 0.6; }
				if (B.z < FZ0 + BR) { B.z = FZ0 + BR; B.vz = Math.abs(B.vz) * 0.78; this.ballTon(Math.abs(B.vz) / 12); } else if (B.z > FZ1 - BR) { B.z = FZ1 - BR; B.vz = -Math.abs(B.vz) * 0.78; this.ballTon(Math.abs(B.vz) / 12); }
				const imTor = B.z > TZ0 + BR * 0.5 && B.z < TZ1 - BR * 0.5 && B.y < BALL.torHoch;
				for (const [kante, n, seite] of [[FX0, 1, 1], [FX1, -1, 0]]) { // n = Richtung ins Feld; seite = wer hier trifft (West-Tor: Blau = 1)
					const tief = (B.x - kante) * n;
					if (tief < BR && !imTor) { B.x = kante + n * BR; B.vx = n * Math.abs(B.vx) * 0.78; this.ballTon(Math.abs(B.vx) / 12); }
					else if (imTor && tief < -0.5) {
						B.x = Math.max(n === 1 ? kante - (TIEF - BR - 0.1) : kante - 1.1, Math.min(n === 1 ? kante + 1.1 : kante + (TIEF - BR - 0.1), B.x)); { const d = 1 - Math.min(1, 5 * dt); B.vx *= d; B.vz *= d; }
						if (ichFuehre) { B.tore[seite]++; B.torBis = jetzt + 2300; B.seq++; W.zeigeGross('TOR!', 1400, seite ? '#5ab8ff' : '#ff9a3a'); T.ton.ding(); this.kickoff(2000); }
					}
				}
				// Torwart (nur allein): pendelt vor dem Ost-Tor
				if (solo) { const tz = MZ + Math.sin(W.zeit('hb') * 1.25) * 3.6, tx = FX1 - 1.5; B.tw.position.set(tx, 1.3, tz); const qx = THREE.MathUtils.clamp(B.x, tx - 0.35, tx + 0.35), qy = THREE.MathUtils.clamp(B.y, 0, 2.6), qz = THREE.MathUtils.clamp(B.z, tz - 2.4, tz + 2.4), d = Math.hypot(B.x - qx, B.y - qy, B.z - qz); if (d < BR && B.x < tx + 0.3) { B.x = qx - BR - 0.02; B.vx = -Math.abs(B.vx) * 0.8 - 2.5; B.vz += (B.z - tz) * 1.5; this.ballTon(0.7); } }
				// mein Körper gegen den Ball
				const k = this.koerper(dt);
				if (k) {
					const dx = B.x - k.x, dz = B.z - k.z, d = Math.hypot(dx, dz) || 0.001, rr = BR + k.r;
					if (d < rr && B.y - BR < k.y + k.h && B.y + BR > k.y) {
						const nx = dx / d, nz = dz / d, vn = (B.vx - k.vx) * nx + (B.vz - k.vz) * nz;
						if (vn < 0) { const j = -1.75 * vn; B.vx += j * nx; B.vz += j * nz; B.vy += Math.min(5, j * 0.28) + Math.max(0, k.vy) * 0.6; this.ballTon(Math.min(1, j / 14)); }
						B.x = k.x + nx * rr; B.z = k.z + nz * rr;
						B.kick = [++B.kickNr, r2(B.x), r2(B.y), r2(B.z), r2(B.vx), r2(B.vy), r2(B.vz)]; B.kickZeit = jetzt; if (ichFuehre) B.seq++;
					}
				}
			}
		}
		B.tw.visible = solo;
		B.m.position.set(B.x, B.y, B.z); B.m.rotation.z -= B.vx * dt / BR; B.m.rotation.x += B.vz * dt / BR;
		B.sch.position.set(B.x, 0.03, B.z); B.sch.scale.setScalar(Math.max(0.4, 1 - (B.y - BR) * 0.08));
		if (ph === 'laeuft') W.melde('hb', B.tore[this.team(this.ich.id) ? 1 : 0]);
		this.ichFuehre = ichFuehre;
	}
	ballTon(l) { const jetzt = performance.now(); if (l < 0.12 || jetzt - this.ball.klang < 90) return; this.ball.klang = jetzt; this.T.ton.plopp(Math.min(1, l) * 0.8); }

	// ---------- jedes Bild ----------
	update(dt) {
		const T = this.T, W = this.W;
		if (!this.U.gruppe.visible) { this.ichFuehre = false; return; }
		this.ljUpdate(); this.pcUpdate(); this.pbUpdate(dt); this.hbUpdate(dt);
		// Turmsprung zu Fuß: vom 7-m-Brett in die Schaumgrube, gemessen wird die Weite ab der Brettkante (x = 40,5)
		if (this.zuFuss() && this.unten()) { const l = this.lp();
			if (l.y > 6.5 && l.x > 40 && l.x < 50 && l.z > -118 && l.z < -110) this.turm = 1;
			else if (this.turm && l.y < 0.2 && this.ich.amBoden) { if (l.x > 26 && l.x < 44 && l.z > -122 && l.z < -106) { const w = 40.5 - l.x; if (w > 0.5) { const neu = W.beste('tu', w); this.T.ton.klatsch(0.8); this.tipp('Turmsprung: ' + w.toFixed(1) + ' m' + (neu ? ' – dein Bestwert' : ''), 2800); } } this.turm = null; }
			else if (this.turm && l.y < 5 && this.ich.amBoden) this.turm = null;
			if (l.x > 26 && l.x < 50 && l.z > -122 && l.z < -98 && W.bestenliste('tu')[0]) W.setze(W.anzeige('tu')); }
		if (!this.unten()) return;
		// Tafel: zuerst eine Runde, in der ich stecke; sonst das Spiel, an dessen Pult bzw. Ort ich bin
		const l = this.lp(); let g = null;
		for (const k of ['ss', 'kr', 'hb', 'pc', 'lj', 'pb']) if (W.phase(k) !== 'aus' && (!g || W.runde(k).t0 > W.runde(g).t0)) g = k; // die zuletzt gestartete Runde
		if (!g) {
			if (T.modus?.art === 'waffe' && T.modus.von === this.S) g = 'ss';
			else if (this.meinFahrzeug()?.art === 'kart' && l.z > 56) g = 'kr';
			else if (this.inZone(BALL.x0, BALL.z0 - 2, BALL.x1, BALL.z1)) g = 'hb';
			else for (const q of this.pulte) if (!q.aktion && Math.hypot(l.x - q.x, l.z - q.z) < 7) { g = q.g; break; }
		}
		if (g) {
			let zusatz = '';
			if (g === 'hb') zusatz = `<div style="margin-top:4px"><span style="color:#ff9a3a">Orange ${this.ball.tore[0]}</span> : <span style="color:#5ab8ff">${this.ball.tore[1]} Blau</span></div>` + (W.phase('hb') === 'aus' ? '<div style="opacity:.7;font-size:11px">Pult oder G im Fahrzeug: Anpfiff</div>' : '');
			else if (W.phase(g) === 'aus') zusatz = '<div style="opacity:.7;font-size:11px">' + (g === 'ss' ? 'Erster Schuss startet die Runde' : g === 'kr' ? 'Pult im Fahrerlager oder G im Kart' : 'E am Pult: Runde starten') + '</div>';
			W.setze(W.anzeige(g, zusatz));
		}
	}
	stand(s) {
		const L = this.lj, B = this.ball, jetzt = performance.now();
		if (this.W.phase('lj') !== 'aus' && L.meine.length) s.lj = [L.id, ...L.meine];
		s.hr = this.resetNr;
		if (this.ichFuehre) s.bl = [++B.seq, r2(B.x), r2(B.y), r2(B.z), r2(B.vx), r2(B.vy), r2(B.vz), B.tore[0], B.tore[1]];
		else if (B.kick && jetzt - B.kickZeit < 700) s.bk = B.kick;
	}
}
