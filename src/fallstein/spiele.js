// Fallstein: was man auf „Wolke 7“ machen kann (alles mit Tastatur/Maus, Controller und Handy-Knöpfen):
// - Die Runde am Feuer: E auf einem freien Platz (Sofa-Mitte, zwei Baumstümpfe). Der Joint wandert reihum durch die Freunde.
//   Ist man dran: Q / linke Maustaste / RT halten = ziehen, im grünen Bereich loslassen = Rauchring (Serie zählt, der Bereich wird enger),
//   zu lange = Husten. F / rechte Maustaste / LT = weitergeben. Leertaste / X / Knopf „Flasche“ = Flaschendrehen (Wahrheit oder Pflicht).
// - Dart an der Bretterwand: Ego-Sicht, die Hand schwankt (grüner Punkt auf der Scheibe), Q / Maustaste / RT wirft. Drei Pfeile je Runde.
// - Steine werfen am Ausguck: Q / Maustaste / RT halten = Kraft (Leiste pendelt), loslassen = Wurf in Blickrichtung. Drei schwebende Gongs
//   (60 / 100 / 150 Punkte), sonst zählt die Weite.
// - Hängematte: einfach liegen und in den Himmel schauen. · Radio: Musik umschalten (Gitarre, Radio, aus).
// Mehrspieler (Feld tw): fs = 1 oben auf der Insel · fa = [1, Platz] sitzt in der Runde / [2, Matte] liegt · fr = Zähler der eigenen Rauchringe.
import * as THREE from 'three';
import * as M from '../talwiese/modelle.js';
import * as P from '../talwiese/pose.js';
import { ORTE, begehbar } from './insel.js';
import { stoff } from './werkzeug.js';

const V3 = THREE.Vector3, satz = (o, x, y = 0, z = 0) => { o.rotation.x = x; o.rotation.y = y; o.rotation.z = z; };
const [FX, FZ] = ORTE.feuer, zumFeuer = (x, z) => Math.atan2(FX - x, FZ - z);
// freie Plätze in der Runde: x, z, Blickrichtung, Sitzhöhe
const PLAETZE = [[ORTE.sofa[1][0], ORTE.sofa[1][1], 0, 0.44], [-1.75, 4.45, zumFeuer(-1.75, 4.45), 0.46], [1.75, 4.45, zumFeuer(1.75, 4.45), 0.46]];
// Reihenfolge am Feuer (im Uhrzeigersinn): Freunde nach Kennung, Zahlen = freie Plätze
const KREIS = ['tariq', 0, 'kim', 'bernd', 2, 1, 'hotte'];
const WAHRHEIT = {
	tariq: ['Wahrheit: Ich hab die Gitarre vom Sperrmüll. Die Saiten auch.', 'Wahrheit: Mein längstes Lied ging elf Minuten. Keiner hat es gemerkt.'],
	kim: ['Wahrheit: Die pinken Haare waren ein Unfall. Jetzt bleib ich dabei.', 'Wahrheit: Ich hab mal einer Kuh das Du angeboten.'],
	hotte: ['Wahrheit: Ich bin nie über Halberstadt hinausgekommen. Wollte ich auch nie.', 'Wahrheit: Die Pfeife ist seit 1998 leer. Reine Gewohnheit.'],
	bernd: ['Wahrheit: Mücke heißt eigentlich Brunhilde. Hört sie nur nicht drauf.', 'Wahrheit: Ich hab mich mal im eigenen Garten verlaufen.'],
};
const PFLICHT = [{ art: 'ring', text: 'Pflicht: Puste einen Rauchring!' }, { art: 'gong', text: 'Pflicht: Triff am Ausguck einen Gong!' }, { art: 'dart', text: 'Pflicht: Wirf beim Dart mindestens 20 Punkte mit drei Pfeilen!' }];
const LOB = [['kim', 'Sauberer Ring!'], ['hotte', 'Der war rund. Respekt.'], ['bernd', 'Mücke hat ihm nachgeguckt.'], ['tariq', 'Dafür gibt es ein Solo.'], ['kim', 'Serie! Weiter so.']];
const merke = () => { try { return JSON.parse(localStorage.getItem('osterwieck-fallstein') || '{}'); } catch { return {}; } };

export class Spiele {
	constructor(F) {
		this.F = F; this.T = F.T; const G = F.insel.gruppe;
		this.best = merke();
		// die Runde
		this.joint = M.baueJoint(); this.joint.gruppe.scale.setScalar(1.6); G.add(this.joint.gruppe);
		this.halter = 0; this.phase = 'warten'; this.pt = 2; this.flug = null; this.zuege = 0;
		this.ringe = 0; this.serie = 0; this.fr = 0; this.zug = 0; this.zone = [0.55, 0.75]; this.hust = 0; this.high = 0;
		this.ringNetze = [0, 1, 2, 3, 4, 5].map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 20), new THREE.MeshBasicMaterial({ color: 0xe8ecf0, transparent: true, opacity: 0, depthWrite: false })); r.visible = false; G.add(r); return { m: r, t: 9, v: new V3() }; });
		this.dreht = null; this.pflicht = null; this.gesehenFr = new Map();
		// Dart
		this.punkt = new THREE.Mesh(new THREE.RingGeometry(0.012, 0.02, 14), new THREE.MeshBasicMaterial({ color: 0x7dff9a, depthTest: false, transparent: true })); this.punkt.rotation.y = -Math.PI / 2; this.punkt.renderOrder = 12; this.punkt.visible = false; G.add(this.punkt);
		this.pfeile = [0, 1, 2].map(i => { const p = new THREE.Group(), farbe = stoff([0xd93a2a, 0x2a6fd9, 0xe8c62e][i], 0.5); p.add(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 5).rotateZ(Math.PI / 2).translate(-0.07, 0, 0), stoff(0x999da3, 0.4, { metalness: 0.7 })), new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.003).translate(-0.14, 0, 0), farbe), new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.003, 0.04).translate(-0.14, 0, 0), farbe)); p.visible = false; G.add(p); return p; });
		// Steine
		this.steine = [0, 1, 2, 3].map(() => { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), stoff(0x7d7a72, 1)); s.visible = false; G.add(s); return { m: s, v: new V3(), an: false }; });
		this.punkte = 0; this.tQ = this.tF = false; this.qVor = false; this.fVor = false; this.angelegt = new Set();
	}
	speichere() { try { localStorage.setItem('osterwieck-fallstein', JSON.stringify(this.best)); } catch { /* egal */ } }
	get ich() { return this.T.api.ich; }
	// Plätze, auf denen gerade ein Mitspieler sitzt bzw. liegt
	belegt(art, i) { for (const s of this.T.api.andere.values()) { const a = this.T.twVon(s)?.fa; if (Array.isArray(a) && a[0] === art && a[1] === i) return true; } return false; }
	freieMatte() { const fr = this.F.freunde; for (let i = 0; i < this.F.insel.matten.length; i++) if (fr.belegt !== i && !this.belegt(2, i)) return i; return -1; }

	// ---------- Angebote (E) ----------
	angebot(p) { // p = eigener Ort im Inselmaß
		let best = null; const nimm = (d, weit, text, tue) => { if (d < weit && (!best || d < best.abstand)) best = { abstand: d, text, tue }; };
		PLAETZE.forEach((s, i) => { if (!this.belegt(1, i)) nimm(Math.hypot(p.x - s[0], p.z - s[1]), 1.5, 'Zur Runde setzen', () => this.setze(i)); });
		nimm(Math.hypot(p.x - ORTE.dartStand[0], p.z - ORTE.dartStand[1]), 1.5, 'Dart spielen', () => this.starteDart());
		nimm(Math.hypot(p.x - ORTE.steine[0], p.z - ORTE.steine[1]), 1.8, 'Steine werfen', () => this.starteWurf());
		const mi = this.freieMatte(); if (mi >= 0) { const l = this.F.insel.matten[mi].h.liege; nimm(Math.hypot(p.x - l.x, p.z - l.z), 1.9, 'In die Hängematte legen', () => this.legeHin(mi)); }
		nimm(Math.hypot(p.x - ORTE.radio[0], p.z - ORTE.radio[1]), 1.5, 'Radio umschalten', () => { const a = this.F.klang.schalte(); this.F.klang.tock(); this.T.api.kurzTipp(a === 'radio' ? 'Radio an. Tariq macht Pause.' : a === 'aus' ? 'Musik aus. Nur das Feuer.' : 'Radio aus. Tariq spielt wieder.', 2400); });
		return best;
	}
	// Ego-Sicht: kam.neig 0,3 = waagerecht (main.js egoKamera), kleiner = nach oben
	starte(m) { const T = this.T, kam = T.api.kam; T.setzeModus({ von: this, egoVorher: kam.ego, t: 0, ...m }); this.tQ = this.tF = false; this.qVor = this.fVor = true; }
	setze(i) { this.starte({ art: 'runde', platz: i }); this.T.api.kurzTipp('Willkommen in der Runde. Der Joint kommt reihum – Leertaste: Flaschendrehen.', 4200); }
	starteDart() { const kam = this.T.api.kam; this.starte({ art: 'dart', uebrig: 3, summe: 0, ende: 0 }); kam.ego = true; kam.gier = Math.PI / 2; kam.neig = 0.27; this.pfeile.forEach(p => { p.visible = false; }); this.T.api.kurzTipp('Dart: Der grüne Punkt schwankt mit deiner Hand. Im richtigen Moment werfen!', 3800); }
	starteWurf() { const kam = this.T.api.kam; this.starte({ art: 'wurf', kraft: null }); kam.ego = true; kam.gier = 0; kam.neig = 0.2; this.T.api.kurzTipp('Halten = Kraft sammeln, loslassen = Wurf. Triff die schwebenden Gongs!', 3800); }
	legeHin(i) { const kam = this.T.api.kam; this.starte({ art: 'matte', i, rein: 0 }); kam.ego = true; kam.neig = -0.25; this.T.api.kurzTipp('Einfach mal liegen.', 2200); }
	einAus(m) { this.T.modus = null; this.verlassen(m); }
	verlassen(m) {
		const T = this.T, F = this.F, ich = this.ich, f = ich.figur;
		T.zeigeLeiste(null); T.zeigeKreuz(false); T.zeigeKnoepfe(null); T.zeigeTafel(''); this.punkt.visible = false;
		P.aufrichten(f); T.api.kam.ego = m.egoVorher; this.tQ = this.tF = false;
		let ziel = null;
		if (m.art === 'runde') { const s = PLAETZE[m.platz]; for (const d of [0.8, -0.9, 1.2]) { const x = s[0] + Math.sin(s[2]) * d, z = s[1] + Math.cos(s[2]) * d; if (begehbar(x, z) && !F.inselSperre(x, z, 0.35)) { ziel = [x, z]; break; } } if (this.phase === 'ich') { this.phase = 'warten'; this.pt = 0.6; } } // wer aufsteht, gibt weiter
		if (m.art === 'matte') { F.insel.matten[m.i].h.setzeBelastung?.(0); ziel = [-8.9, 1.75]; }
		if (m.art === 'runde' && !ziel) ziel = ORTE.ankunft;
		if (ziel) { const p = F.welt(ziel[0], 0, ziel[1]); ich.pos.copy(p); }
		ich.vy = 0; ich.amBoden = true; f.gruppe.position.copy(ich.pos);
	}
	taste(m, code, an) { if (code === 'KeyQ') this.tQ = an; if (code === 'KeyF') this.tF = an; }
	maus(m, knopf, an) { if (knopf === 0) this.tQ = an; if (knopf === 2) this.tF = an; }
	springe(m) { if (m.art === 'runde') this.dreheFlasche(); }

	// ---------- jedes Bild, solange ich etwas davon mache ----------
	steuere(dt) {
		const T = this.T, F = this.F, m = T.modus, ich = this.ich, f = ich.figur, pad = T.api.pad;
		const q = this.tQ || (pad.aktiv && pad.rt > 0.5), w = this.tF || (pad.aktiv && pad.lt > 0.5), qNeu = q && !this.qVor, qLos = !q && this.qVor, wNeu = w && !this.fVor;
		this.qVor = q; this.fVor = w; m.t += dt;
		ich.vy = 0; ich.amBoden = true; ich.tempo = 0;
		const knopf = (text, art) => ({ text, an: () => { this[art] = true; }, aus: () => { this[art] = false; } });
		if (m.art === 'runde') {
			const s = PLAETZE[m.platz], k = f.groesse / 1.8;
			ich.pos.copy(F.welt(s[0] - Math.sin(s[2]) * 0.1, s[3] - 0.835 * k, s[1] - Math.cos(s[2]) * 0.1)); ich.blick = s[2];
			f.gruppe.position.copy(ich.pos); f.gruppe.rotation.y = ich.blick; f.sitzeAuf(1, dt);
			const dran = this.phase === 'ich';
			if (dran) {
				if (q && this.zug < 1 && this.hust <= 0) { if (qNeu) T.ton.ziehen(2.4); this.zug = Math.min(1, this.zug + dt / 2.4); if (this.zug >= 1) this.atmeAus(); }
				else if (qLos && this.zug > 0.02) this.atmeAus();
				if (wNeu && this.zug === 0) this.gibWeiter();
				m.dranT = (m.dranT || 0) + dt; if (m.dranT > 16 && !q) { F.freunde.sag('kim', 'Hey, nicht einschlafen. Weitergeben!'); this.gibWeiter(); }
				const a = f.gelenke.arme.find(x => x.seite < 0), z = Math.min(1, this.zug * 4 + (this.nachZug || 0));
				if (a) { satz(a.schulter, -0.5 - 0.3 * z, 0, 0.5 * z); satz(a.ellbogen, -0.7 - 1.55 * z); }
				T.zeigeLeiste(this.zug, this.zone);
			} else { m.dranT = 0; T.zeigeLeiste(null); }
			this.nachZug = Math.max(0, (this.nachZug || 0) - dt * 2);
			T.zeigeKnoepfe(dran ? [knopf('Ziehen', 'tQ'), knopf('Weiter', 'tF'), { text: 'Flasche', an: () => this.dreheFlasche() }] : [{ text: 'Flasche', an: () => this.dreheFlasche() }]);
			T.zeigeTafel(`<b>Die Runde</b><br>Rauchringe: ${this.ringe}<br>Serie: ${this.serie} · Rekord: ${this.best.serie || 0}` + (this.pflicht ? `<br><span style="color:#ffd27a">${this.pflicht.text}</span>` : ''));
		} else if (m.art === 'dart') {
			ich.pos.copy(F.welt(ORTE.dartStand[0], 0, ORTE.dartStand[1])); ich.blick = Math.PI / 2;
			f.gruppe.position.copy(ich.pos); f.gruppe.rotation.y = ich.blick; f.bewege(dt, 0);
			// wohin der Pfeil ginge: Blickrichtung plus Schwanken der Hand, geschnitten mit der Wandebene
			const kam = T.api.camera, dir = kam.getWorldDirection(new V3()), u = T.zeit, a = 0.03 + this.high * 0.035;
			dir.y += Math.sin(u * 1.9) * a + Math.sin(u * 5.3) * a * 0.3; dir.z += Math.sin(u * 1.3 + 1) * a + Math.cos(u * 4.1) * a * 0.3;
			const wand = F.C.x + ORTE.dartWand[0], lam = dir.x > 0.2 ? (wand - kam.position.x) / dir.x : -1;
			const treffer = lam > 0 ? F.lokal(kam.position.clone().addScaledVector(dir, lam)) : null;
			this.punkt.visible = !!treffer && m.uebrig > 0; if (treffer) this.punkt.position.set(ORTE.dartWand[0] - 0.012, treffer.y, treffer.z);
			if (m.ende > 0) { m.ende -= dt; if (m.ende <= 0) { m.uebrig = 3; m.summe = 0; this.pfeile.forEach(p => { p.visible = false; }); } }
			else if (qNeu && treffer && m.uebrig > 0) this.wirfPfeil(m, treffer);
			T.zeigeKnoepfe([{ text: 'Werfen', an: () => { this.tQ = true; }, aus: () => { this.tQ = false; } }]);
			T.zeigeTafel(`<b>Dart</b><br>Pfeile: ${m.uebrig}<br>Punkte: ${m.summe}<br>Bestwert: ${this.best.dart || 0}`);
		} else if (m.art === 'wurf') {
			ich.pos.copy(F.welt(ORTE.wurfStand[0], 0, ORTE.wurfStand[1])); ich.blick = T.api.kam.gier;
			f.gruppe.position.copy(ich.pos); f.gruppe.rotation.y = ich.blick; f.bewege(dt, 0);
			if (qNeu && m.kraft === null) m.kraft = 0;
			if (m.kraft !== null) {
				m.kraft += dt; const wert = 0.5 - 0.5 * Math.cos(m.kraft * Math.PI * 0.9);
				T.zeigeLeiste(wert, [0.45, 0.9]);
				const a = f.gelenke.arme.find(x => x.seite < 0); if (a) { satz(a.schulter, -2.5 * Math.min(1, m.kraft * 3), 0, -0.3); satz(a.ellbogen, -0.9); }
				if (!q) { this.wirfStein(wert); m.kraft = null; }
			} else T.zeigeLeiste(null);
			T.zeigeKreuz(true);
			T.zeigeKnoepfe([knopf('Werfen', 'tQ')]);
			T.zeigeTafel(`<b>Steine werfen</b><br>Punkte: ${this.punkte}<br>Weitester Wurf: ${this.best.weit || 0} m` + (this.letzteWeite ? `<br>Letzter: ${this.letzteWeite} m` : ''));
		} else if (m.art === 'matte') {
			const h = F.insel.matten[m.i].h; m.rein = Math.min(1, m.rein + dt * 2.5); h.setzeBelastung?.(m.rein);
			P.liegen(f, 0, 0, 0);
			const l = F.welt(h.liege.x, h.liege.y, h.liege.z); P.legeIn(f, { x: l.x, y: l.y, z: l.z, richtung: h.liege.richtung }, ich.pos); ich.blick = f.gruppe.rotation.y;
		}
	}
	tipp(m, geraet) {
		if (geraet === 'handy') return m.art === 'runde' && this.phase !== 'ich' ? 'Der Joint kommt reihum …' : '';
		const pad = geraet === 'pad', zieh = pad ? 'RT' : 'Q', weiter = pad ? 'LT' : 'F', raus = pad ? 'Y' : 'E', spring = pad ? 'X' : 'Leertaste';
		if (m.art === 'runde') return this.phase === 'ich' ? (this.zug > 0 ? 'Im grünen Bereich loslassen = Rauchring' : `${zieh} halten: ziehen · ${weiter}: weitergeben · ${spring}: Flasche · ${raus}: aufstehen`) : `Der Joint kommt reihum … · ${spring}: Flaschendrehen · ${raus}: aufstehen`;
		if (m.art === 'dart') return m.ende > 0 ? `Runde: ${m.summe} Punkte` : `${zieh}: Pfeil werfen (grüner Punkt = Treffer) · ${raus}: aufhören`;
		if (m.art === 'wurf') return `${zieh} halten: Kraft · loslassen: werfen · ${raus}: aufhören`;
		return `Umsehen · ${raus}: aufstehen`;
	}
	kamZiel(m) { const p = this.ich.pos; return m.art === 'runde' ? { ziel: new V3(p.x, p.y + 1.25, p.z), abstand: 3.4 } : null; }
	ego(m, auge) {
		if (m.art === 'runde' && !this.T.api.kam.ego) return false;
		const f = this.ich.figur; f.kopfAus(true); f.gruppe.visible = true;
		f.gruppe.updateWorldMatrix(true, false); f.augeLokal(auge, 0.06, 0); f.gruppe.localToWorld(auge);
		if (m.art === 'matte') { const t = this.T.zeit; auge.x += Math.sin(t * 0.8) * 0.03; auge.y += Math.sin(t * 1.6) * 0.012; }
		if (this.hust > 0) auge.y += Math.sin(this.T.zeit * 40) * 0.02 * this.hust;
		return true;
	}
	stand(s) { const m = this.T.modus; if (m?.von === this) { if (m.art === 'runde') s.fa = [1, m.platz]; if (m.art === 'matte') s.fa = [2, m.i]; } if (this.fr) s.fr = this.fr; }

	// ---------- die Runde ----------
	// wer gerade mitmacht: Freunde, die da sind, und ich, wenn ich sitze
	kreis() { const m = this.T.modus, mein = m?.von === this && m.art === 'runde' ? m.platz : -1, fr = this.F.freunde; return KREIS.filter(k => typeof k === 'string' ? fr.nach[k] : k === mein); }
	ortVon(k, out) { // Hand dessen, der den Joint hält (Inselmaß)
		const fr = this.F.freunde;
		if (typeof k === 'string') fr.hand(fr.nach[k], out); else { const h = P.rechteHand(this.ich.figur); h.updateWorldMatrix(true, false); h.localToWorld(out.set(0, -0.3, 0.02)); }
		return this.F.lokal(out);
	}
	gibWeiter() { const kr = this.kreis(), von = kr[this.halter % kr.length]; this.halter = (this.halter + 1) % kr.length; this.flug = { t: 0, von: this.ortVon(von, new V3()), zu: kr[this.halter] }; this.phase = 'flug'; this.zug = 0; this.zuege = 0; this.T.zeigeLeiste(null); }
	atmeAus() {
		const T = this.T, F = this.F, z = this.zug, zuViel = z >= 1, ring = !zuViel && z >= this.zone[0] && z <= this.zone[1];
		const f = this.ich.figur, mund = new V3(); f.gruppe.updateWorldMatrix(true, false); f.augeLokal(mund, 0.12, 0.06); f.gruppe.localToWorld(mund); F.lokal(mund);
		const dir = new V3(Math.sin(this.ich.blick), 0.12, Math.cos(this.ich.blick));
		this.zug = 0; this.nachZug = 1; this.zuege++; this.high = Math.min(1, this.high + 0.12);
		if (zuViel) { T.ton.husten(); this.hust = 1.2; this.serie = 0; F.insel.rauch.stoss(mund, dir, 14, 1.4); T.api.kurzTipp('Zu lange gezogen!', 1600); F.freunde.lache(); }
		else if (ring) {
			this.ringe++; this.serie++; this.fr++; this.neuerRing(mund, dir); F.klang.ring(); T.ton.ausatmen();
			if (this.serie > (this.best.serie || 0)) { this.best.serie = this.serie; this.speichere(); }
			if (this.serie >= 2 || Math.random() < 0.5) { const l = LOB[Math.floor(Math.random() * LOB.length)]; F.freunde.sag(l[0], l[1], 2.6); }
			this.erfuelle('ring');
		} else { this.serie = 0; F.insel.rauch.stoss(mund, dir, 7, 0.7); T.ton.ausatmen(); T.api.kurzTipp(z < this.zone[0] ? 'Zu kurz für einen Ring.' : 'Zu spät losgelassen – nur eine Wolke.', 1500); }
		const breit = Math.max(0.09, 0.2 - this.serie * 0.022), mitte = 0.45 + Math.random() * 0.38; this.zone = [mitte - breit / 2, mitte + breit / 2];
		if (this.zuege >= 3) setTimeout(() => { if (this.phase === 'ich' && this.zug === 0) this.gibWeiter(); }, 900);
	}
	neuerRing(ort, dir) { const r = this.ringNetze.reduce((a, b) => a.t > b.t ? a : b); r.t = 0; r.m.visible = true; r.m.position.copy(ort); r.v.copy(dir).normalize().multiplyScalar(0.9); r.m.lookAt(ort.clone().add(dir).add(this.F.C)); r.m.scale.setScalar(0.5); }
	dreheFlasche() {
		if (this.dreht) return; const kr = this.kreis(), wer = kr[Math.floor(Math.random() * kr.length)], fl = this.F.insel.flasche, fr = this.F.freunde;
		const o = typeof wer === 'string' ? fr.nach[wer].platz : PLAETZE[wer], ziel = Math.atan2(o[0] - fl.position.x, o[1] - fl.position.z);
		const start = fl.rotation.y % (Math.PI * 2); this.dreht = { t: 0, start, ende: ziel + Math.PI * 2 * (3 + Math.floor(Math.random() * 2)) + (ziel < start ? Math.PI * 2 : 0), wer }; this.F.klang.flasche();
	}
	erfuelle(art) { if (this.pflicht?.art !== art) return; this.pflicht = null; this.T.api.kurzTipp('Pflicht erfüllt!', 2600); setTimeout(() => { this.F.freunde.sag('kim', 'Pflicht erfüllt. Respekt.', 3); this.F.freunde.lache(0.6); }, 700); }

	// ---------- Dart ----------
	wirfPfeil(m, treffer) {
		const F = this.F, d = Math.hypot(treffer.y - ORTE.dartWand[1], treffer.z - ORTE.dartWand[2]), ring = Math.ceil(d / 0.0218);
		const p = d > 0.225 ? 0 : ring <= 1 ? 25 : ring === 2 ? 15 : 11 - ring, pf = this.pfeile[3 - m.uebrig];
		const wand = Math.abs(treffer.y - 1.25) < 1.15 && Math.abs(treffer.z - ORTE.dartWand[2]) < 0.85;
		F.klang.wusch(); setTimeout(() => { if (wand) F.klang.tock(); else F.klang.plopp(0.5); }, 160);
		pf.visible = wand; pf.position.set(ORTE.dartWand[0] - 0.005, treffer.y, treffer.z); pf.rotation.set(0, 0, (Math.random() - 0.5) * 0.3);
		m.uebrig--; m.summe += p;
		this.T.api.kurzTipp(p >= 25 ? 'Volltreffer! 25' : p ? p + ' Punkte' : wand ? 'Nur die Wand.' : 'Der fliegt jetzt Richtung Deersheim.', 1300);
		if (m.uebrig === 0) {
			m.ende = 3.2; if (m.summe > (this.best.dart || 0)) { this.best.dart = m.summe; this.speichere(); }
			if (m.summe >= 20) this.erfuelle('dart');
			const fr = F.freunde; if (fr.nach.mai) setTimeout(() => fr.sag(m.summe >= 45 ? 'mai' : 'lasse', m.summe >= 45 ? 'Stark! ' + m.summe + ' – das schafft hier sonst keiner.' : m.summe >= 20 ? m.summe + '? Solide. Besser als ich.' : m.summe + ' Punkte. Die Wand hat aber auch gelitten.', 3.2), 500);
		}
	}
	// ---------- Steine ----------
	wirfStein(wert) {
		const F = this.F, kam = this.T.api.camera, dir = kam.getWorldDirection(new V3()), s = this.steine.find(x => !x.an) || this.steine[0];
		s.an = true; s.m.visible = true; s.m.position.copy(F.lokal(kam.position.clone().addScaledVector(dir, 0.5))); s.m.position.y -= 0.15;
		s.v.copy(dir).multiplyScalar(9 + 19 * wert); s.v.y += 2.6; s.start = s.m.position.clone(); F.klang.wusch();
	}
	bewegeSteine(dt) {
		const F = this.F;
		for (const s of this.steine) {
			if (!s.an) continue;
			const n = 3; for (let i = 0; i < n && s.an; i++) {
				s.v.y -= 15 * dt / n; s.m.position.addScaledVector(s.v, dt / n); s.m.rotation.x += dt * 5;
				for (const z of F.insel.ziele) if (s.m.position.distanceTo(z.ort) < z.r + 0.07 && Math.abs(s.m.position.z - z.ort.z) < 0.5) {
					s.an = false; s.m.visible = false; z.schwing = 0.55; this.punkte += z.punkte; F.klang.gong(1, z.punkte > 120 ? 0.75 : z.punkte > 80 ? 0.9 : 1.1);
					this.T.api.kurzTipp('GONG! +' + z.punkte, 1800); this.erfuelle('gong');
					if (z.punkte >= 150) setTimeout(() => F.freunde.sag('bernd', 'Der hintere Gong! Das hat seit Kim keiner geschafft.', 3.4), 600);
				}
				const w = F.welt(s.m.position.x, s.m.position.y, s.m.position.z);
				if (s.an && (w.y < F.T.hoehe(w.x, w.z) || s.m.position.y < -60)) {
					s.an = false; s.m.visible = false; this.letzteWeite = Math.round(Math.hypot(s.m.position.x - s.start.x, s.m.position.z - s.start.z)); F.klang.plopp(0.6);
					if (this.letzteWeite > (this.best.weit || 0)) { this.best.weit = this.letzteWeite; this.speichere(); this.T.api.kurzTipp('Neuer Weitenrekord: ' + this.letzteWeite + ' m', 2000); }
				}
			}
		}
	}

	// ---------- jedes Bild, solange jemand oben ist ----------
	update(dt, t) {
		const F = this.F, fr = F.freunde, kr = this.kreis(); if (!kr.length) return;
		this.hust = Math.max(0, this.hust - dt); this.high = Math.max(0, this.high - dt * 0.01);
		if (this.halter >= kr.length) this.halter = 0;
		const wer = kr[this.halter], npc = typeof wer === 'string' ? fr.nach[wer] : null;
		// Ablauf beim Freund, der gerade dran ist: kurz halten, ziehen, ausatmen (ab und zu ein Ring), weitergeben
		if (this.phase === 'flug') {
			const fl = this.flug; fl.t += dt / 0.7; const zu = this.ortVon(fl.zu, new V3()), u = Math.min(1, fl.t);
			this.joint.gruppe.position.lerpVectors(fl.von, zu, u).y += Math.sin(Math.PI * u) * 0.35; this.joint.gruppe.rotation.y += dt * 9;
			if (u >= 1) { this.phase = typeof fl.zu === 'string' ? 'warten' : 'ich'; this.pt = 0.9 + Math.random(); if (this.phase === 'ich') { this.zug = 0; this.T.ton.fang(true); this.T.api.kurzTipp('Du bist dran!', 1500); } }
		} else {
			this.ortVon(wer, this.joint.gruppe.position); this.joint.gruppe.rotation.set(0.4, t * 0.2, 0);
			if (npc) {
				this.pt -= dt;
				if (this.phase === 'warten' && this.pt <= 0) { if (npc.tut === 'pfeife') { this.gibWeiter(); return; } this.phase = 'zieht'; this.pt = 1.7; npc.rauchZiel = 1; }
				else if (this.phase === 'zieht' && this.pt <= 0) {
					this.phase = 'aus'; this.pt = 1.4; npc.rauchZiel = 0;
					const mund = F.lokal(fr.kopf(npc)), ri = npc.figur.gruppe.rotation.y, dir = new V3(Math.sin(ri), 0.15, Math.cos(ri));
					mund.addScaledVector(dir, 0.15); if (Math.random() < 0.3) this.neuerRing(mund, dir); else F.insel.rauch.stoss(mund, dir, 7, 0.7);
				} else if (this.phase === 'aus' && this.pt <= 0) this.gibWeiter();
			} else if (this.phase !== 'ich') { this.phase = 'ich'; }
		}
		this.joint.setzeGlut(this.phase === 'zieht' || this.zug > 0 ? 1 : 0.15);
		fr.spielt = F.klang.art === 'gitarre' && wer !== 'tariq';
		// Rauchringe: schweben, werden größer, verblassen
		for (const r of this.ringNetze) { if (r.t > 4) continue; r.t += dt; r.m.position.addScaledVector(r.v, dt); r.v.multiplyScalar(Math.exp(-dt * 0.7)); r.v.y += dt * 0.04; r.m.scale.setScalar(0.5 + r.t * 0.9); r.m.material.opacity = Math.max(0, 0.75 * (1 - r.t / 4)); if (r.t >= 4) r.m.visible = false; }
		// Flasche dreht aus und zeigt auf jemanden
		if (this.dreht) {
			const d = this.dreht; d.t += dt / 3.2; const u = Math.min(1, d.t), e = 1 - (1 - u) ** 3; F.insel.flasche.rotation.y = d.start + (d.ende - d.start) * e;
			if (u >= 1) {
				this.dreht = null;
				if (typeof d.wer === 'string') { const l = WAHRHEIT[d.wer]; fr.sag(d.wer, l[Math.floor(Math.random() * l.length)], 4.6); setTimeout(() => fr.lache(), 1700); }
				else { this.pflicht = PFLICHT[Math.floor(Math.random() * PFLICHT.length)]; this.T.api.kurzTipp('Die Flasche zeigt auf dich! ' + this.pflicht.text, 4200); fr.sag('kim', 'Ha! Du bist dran. Pflicht!', 3); }
			}
		}
		this.bewegeSteine(dt);
		// Mitspieler oben: Haltung in Runde und Hängematte, ihre Rauchringe
		for (const s of this.T.api.andere.values()) {
			const tw = this.T.twVon(s), a = tw?.fs ? tw.fa : null;
			if (Array.isArray(a) && a[0] === 1) s.figur.sitzeAuf(1, dt);
			else if (Array.isArray(a) && a[0] === 2 && F.insel.matten[a[1]]) { const h = F.insel.matten[a[1]].h, l = F.welt(h.liege.x, h.liege.y, h.liege.z); h.setzeBelastung?.(1); P.liegen(s.figur, 0, 0, 0); P.legeIn(s.figur, { x: l.x, y: l.y, z: l.z, richtung: h.liege.richtung }, new V3()); this.angelegt.add(s.id); }
			else if (this.angelegt.delete(s.id)) P.aufrichten(s.figur);
			if (tw?.fs && Number.isFinite(tw.fr)) { const alt = this.gesehenFr.get(s.id); this.gesehenFr.set(s.id, tw.fr); if (alt !== undefined && tw.fr > alt) { const mund = F.lokal(fr.kopf({ figur: s.figur })); this.neuerRing(mund, new V3(Math.sin(s.blick), 0.12, Math.cos(s.blick))); } }
		}
	}
}
