// Ton (Geräuschkulisse, 08.12.2026): Steuerung. Ein gemeinsamer AudioContext, drei Lautstärke-Gruppen (motor = Motor/Reifen/Wind am Fahrzeug,
// umwelt = Vögel/Wind/Stadt/Grillen, effekt = Schritte/Landungen/Hupe/Rennen) → Begrenzer → Gesamtregler aus einstellungen.js.
// Alles synthetisiert (Web Audio), nichts wird geladen. Der Ton startet erst nach der ersten Eingabe (Autoplay-Regeln, auch iOS),
// pausiert bei verdecktem Tab und rechnet nur mit ca. 30 Hz. Fällt etwas aus, bleibt es still und das Spiel läuft weiter.
// main.js ruft einmal pro Bild pflegeTon() auf; autos.js (Hupe, Aufprall) holt sich Kontext und Ausgang von hier.
import { klemme, weich, rauschQuelle, filter, pegel, osz } from './ton_basis.js';
import { FahrzeugStimme, profilVon } from './ton_fahrzeug.js';
import { Umwelt } from './ton_umwelt.js';
import { schrittKlang, sprungKlang, landungKlang, fahrzeugLandung, rennenKlang, strauchKlang } from './ton_effekte.js';

const LEICHT = matchMedia('(pointer: coarse)').matches; // Handy: weniger fremde Stimmen
const MAX_FREMD = LEICHT ? 2 : 3;
const STADT_MITTE = { x: -300, z: -300 };               // grob die Altstadt von Osterwieck (Spielkoordinaten)

export const TON = { ctx: null, gruppen: {}, begrenzer: null, pegel: { motor: 1, umwelt: 1, effekt: 1 }, stimmen: new Map(), umwelt: null, aus: false, fehler: 0, k: null, akku: 0, letzter: 0,
	rechts: { x: 1, z: 0 }, natur: 0, naturT: 0, ichLuft: false, vyMin: 0, imLuft: new WeakMap(), zeit: 0 };

// ---------- Kontext und Gruppen ----------
export function holeKontext() {
	if (TON.ctx) return TON.ctx;
	const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
	try {
		const ctx = new AC({ latencyHint: 'balanced' });
		const b = ctx.createDynamicsCompressor(); b.threshold.value = -9; b.knee.value = 10; b.ratio.value = 8; b.attack.value = 0.004; b.release.value = 0.2;
		b.connect(ctx.destination); TON.begrenzer = b;
		for (const n of ['motor', 'umwelt', 'effekt']) { const g = ctx.createGain(); g.gain.value = TON.pegel[n]; g.connect(b); TON.gruppen[n] = g; }
		TON.ctx = ctx;
		ctx.addEventListener?.('statechange', () => { if (ctx.state !== 'running') stilleAlles(); });
	} catch { return null; }
	return TON.ctx;
}
// Ausgang einer Gruppe ('motor' | 'umwelt' | 'effekt'); legt den Kontext bei Bedarf an
export function ausgang(name = 'effekt') { return holeKontext() && TON.gruppen[name]; }
// Lautstärke einer Gruppe in Prozent (aus den Einstellungen; darf vor dem ersten Ton aufgerufen werden)
export function setzeGruppe(name, prozent) {
	TON.pegel[name] = klemme(prozent / 100, 0, 1);
	const g = TON.gruppen[name]; if (g) g.gain.setTargetAtTime(TON.pegel[name], TON.ctx.currentTime, 0.03);
}

// ---------- Freischalten und Pausieren ----------
function entsperre() {
	const ctx = holeKontext(); if (!ctx) return;
	if (ctx.state !== 'running') ctx.resume?.().catch(() => {});
	if (!TON.stille) { // iOS: erst eine stumme Quelle im Eingabe-Ereignis schaltet den Ton wirklich frei
		TON.stille = true;
		try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch { /* egal */ }
	}
}
for (const e of ['pointerdown', 'touchend', 'mousedown', 'keydown', 'click']) window.addEventListener(e, () => { if (!TON.ctx || TON.ctx.state !== 'running') entsperre(); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => {
	const c = TON.ctx; if (!c) return;
	if (document.hidden) c.suspend?.().catch(() => {}); else if (TON.stille) c.resume?.().catch(() => {});
});
// Ruft main.js längere Zeit nicht auf (Menü, Ladebildschirm), verstummt alles
setInterval(() => { if (!document.hidden && TON.stimmen.size + (TON.umwelt ? 1 : 0) > 0 && performance.now() - TON.letzter > 700) stilleAlles(); }, 500);
function stilleAlles() {
	for (const s of TON.stimmen.values()) s.beende(); TON.stimmen.clear(); TON.umwelt?.stumm(); TON.bach?.update(0, 0);
}

// ---------- Rascheln im Busch (autos.js / moto.js beim Durchfahren, höchstens alle 0,25 s) ----------
let strauchT = 0;
export function strauchTon(s = 1) {
	const c = TON.ctx; if (!c || c.state !== 'running' || TON.aus || c.currentTime - strauchT < 0.25) return;
	strauchT = c.currentTime;
	try { strauchKlang(c, TON.gruppen.effekt, s); } catch { /* still */ }
}

// ---------- Rennen ----------
export function rennenTon(art) {
	const c = TON.ctx; if (!c || c.state !== 'running' || TON.aus) return;
	try { rennenKlang(c, TON.gruppen.effekt, art); } catch { /* still */ }
}

// ---------- Schritte (figur.js ruft figur.beiSchritt(tempo) im Takt der Beine) ----------
let schrittT = -1;
function schritt(figur, pos, eigen, tempo) {
	const c = TON.ctx, k = TON.k; if (!c || !k || c.state !== 'running' || TON.aus) return;
	let g = 1, pan = 0;
	if (!eigen) {
		const cam = k.camera.position, dx = pos.x - cam.x, dz = pos.z - cam.z, d = Math.hypot(dx, dz);
		if (d > 28 || c.currentTime - schrittT < 0.04) return;
		g = Math.pow(1 - d / 28, 2) * 0.7 * (figur.leise ?? 1); pan = ((dx * TON.rechts.x + dz * TON.rechts.z) / Math.max(d, 1)) * 0.8;
	} else { if (!k.ich.amBoden) return; g = figur.leise ?? 1; } // leise: in der Hocke und beim Kriechen hört man kaum Schritte
	schrittT = c.currentTime;
	try { const b = k.grund?.boden(pos.x, pos.z, pos.y, 60)?.b ?? 1; schrittKlang(c, TON.gruppen.effekt, b, tempo > 5, g, pan); } catch { /* still */ }
}
function figurAnmelden(figur, pos, eigen) { if (figur && !figur.beiSchritt) figur.beiSchritt = t => schritt(figur, pos, eigen, t); }

// ---------- Pflege pro Bild ----------
// k = { ich, autos, fz, grund, tageszeit, camera, andere }
export function pflegeTon(dt, k) {
	TON.letzter = performance.now(); TON.k = k;
	const ctx = TON.ctx; if (!ctx || ctx.state !== 'running' || TON.aus) return;
	TON.akku += dt; if (TON.akku < 1 / 30) return;
	const d = TON.akku; TON.akku = 0;
	const t0 = performance.now();
	try { aktualisiere(d, k, ctx); }
	catch (e) { if (++TON.fehler >= 3) { TON.aus = true; stilleAlles(); } console.warn('Ton: Fehler', e); }
	TON.rechenMs = (TON.rechenMs || 0) * 0.95 + (performance.now() - t0) * 0.05;
}

const fwd = { x: 0, y: 0, z: 0 };
function aktualisiere(dt, k, ctx) {
	const { ich, autos, fz, camera } = k, eig = ich.imAuto >= 0 ? fz(ich.imAuto) : null;
	TON.zeit += dt;
	// Hörer: Kamera. rechts = Blickrichtung × oben
	const me = camera.matrixWorld.elements; fwd.x = -me[8]; fwd.y = -me[9]; fwd.z = -me[10]; const l = Math.hypot(fwd.x, fwd.z) || 1;
	TON.rechts = { x: -fwd.z / l, z: fwd.x / l };
	const lx = camera.position.x, lz = camera.position.z;

	// Figuren melden ihre Schritte
	figurAnmelden(ich.figur, ich.pos, true);
	for (const s of k.andere.values()) figurAnmelden(s.figur, s.pos, false);

	// Fahrzeuge: das eigene voll, die nächsten fremden besetzten leise
	const wunsch = [];
	if (eig) wunsch.push({ a: eig, eigen: true });
	const kand = [];
	for (const a of autos) {
		if (a === eig || !a.fahrer) continue;
		const P = profilVon(a), dist = Math.hypot(a.pos.x - lx, a.pos.z - lz);
		if (dist > P.reichweite) continue;
		kand.push({ a, dist, nah: 1 - dist / P.reichweite, w: (1 - dist / P.reichweite) * (a.istHeli ? 1.6 : 1) });
	}
	kand.sort((p, q) => q.w - p.w);
	for (const c of kand.slice(0, MAX_FREMD)) wunsch.push(c);
	const behalten = new Set(wunsch.map(w => w.a));
	for (const [a, s] of TON.stimmen) if (!behalten.has(a)) { s.beende(); TON.stimmen.delete(a); }
	const jetzt = performance.now();
	for (const w of wunsch) {
		const a = w.a; let s = TON.stimmen.get(a);
		if (!s) { s = new FahrzeugStimme(ctx, TON.gruppen.motor, a, !!w.eigen, LEICHT); TON.stimmen.set(a, s); }
		const selbst = w.eigen && (ich.sitz === 0), gefahren = !a.istHeli && jetzt - (a.fahrZeit || 0) < 300 && a.gasTon !== undefined;
		const z = { v: a.istHeli ? a.tempo : (a.fahrt ?? Math.abs(a.tempo)), belag: a.belag ?? 1, schlupf: Math.max(a.schlupfV || 0, a.schlupfH || 0), luft: !!a.luft, rotor: a.rotor, nah: w.nah ?? 1, pan: 0 };
		if (a.istFlugzeug) z.gas = klemme(a.schub ?? a.rotor, 0, 1); // Flugzeug: Schubregler (bei Mitspielern aus der Propeller-Drehzahl)
		else if (a.istHeli) { if (selbst && a.hochTon !== undefined) z.gas = klemme(Math.abs(a.hochTon) * 0.6 + Math.abs(a.vorTon || 0) * 0.5, 0, 1); }
		else if (gefahren) { z.gas = a.gasTon; if (a.drehzahl) { z.rpm = a.drehzahl; z.gang = a.gang; } } // Auto mit gerechnetem Getriebe (Challenger): Motor hört auf dessen Drehzahl, auch wenn die Räder durchdrehen
		if (!w.eigen) { const dx = a.pos.x - lx, dz = a.pos.z - lz; z.pan = klemme((dx * TON.rechts.x + dz * TON.rechts.z) / Math.max(w.dist, 1), -1, 1) * 0.85; }
		s.update(dt, z);
		// Landung nach einem Sprung (nur eigenes Fahrzeug)
		if (w.eigen && !a.istHeli) {
			const war = TON.imLuft.get(a) || 0;
			if (a.luft) TON.imLuft.set(a, Math.max(war, Math.abs(a.vy || 0)));
			else if (war) { TON.imLuft.set(a, 0); if (war > 2.5) fahrzeugLandung(ctx, TON.gruppen.effekt, war / 12); }
		}
	}

	// Zu Fuß: Absprung und Landung
	if (!eig && !ich.bank) {
		if (!ich.amBoden) { if (!TON.ichLuft) { TON.ichLuft = true; TON.vyMin = 0; if (ich.vy > 2) sprungKlang(ctx, TON.gruppen.effekt, 1); } TON.vyMin = Math.min(TON.vyMin, ich.vy); }
		else if (TON.ichLuft) {
			TON.ichLuft = false;
			if (-TON.vyMin > 3) { const b = k.grund?.boden(ich.pos.x, ich.pos.z, ich.pos.y, 60)?.b ?? 1; landungKlang(ctx, TON.gruppen.effekt, (-TON.vyMin - 3) / 9, b); }
		}
	} else TON.ichLuft = false;

	// Umgebung
	if (!TON.umwelt) TON.umwelt = new Umwelt(ctx, TON.gruppen.umwelt);
	TON.naturT -= dt;
	if (TON.naturT <= 0) { // Untergrund unter dem Hörer ein paarmal pro Sekunde abfragen: Wiese/Acker/Feldweg = freies Land
		TON.naturT = 0.25;
		const b = k.grund?.boden(ich.pos.x, ich.pos.z, ich.pos.y, 60)?.b;
		const ziel = b === undefined ? TON.natur : [0, 5, 7, 8, 9].includes(b) ? 1 : b === 4 ? 0.5 : 0;
		TON.natur += (ziel - TON.natur) * (1 - Math.exp(-0.25 / 3));
	}
	TON.umwelt.update(dt, umweltWerte(k, eig));
	// Ilse im Ilsetal (31.12.2026): Wasserrauschen, lauter am Ufer und an Stufen. Braucht in main.js: grund.bachNaehe(x, z) → welt.harz.bach.naehe(x, z)
	if (!TON.bach) TON.bach = bachTon(ctx, TON.gruppen.umwelt);
	TON.bach.update(k.grund?.bachNaehe ? k.grund.bachNaehe(ich.pos.x, ich.pos.z) : 0, eig ? 0.35 : 1);
}
// Bach: zwei gefilterte Rauschquellen (tiefes Gurgeln + helles Plätschern), langsam schwankend; ohne Nähe völlig still (Pegel 0, kein Rechenaufwand)
function bachTon(ctx, ziel) {
	const g = pegel(ctx, 0), br = rauschQuelle(ctx, 'braun'), wq = rauschQuelle(ctx, 'weiss');
	const f1 = filter(ctx, 'bandpass', 520, 0.6), g1 = pegel(ctx, 0.7), f2 = filter(ctx, 'highpass', 2600, 0.7), g2 = pegel(ctx, 0.12), lfo = osz(ctx, 'sine', 0.37), lk = pegel(ctx, 0.12);
	br.connect(f1); f1.connect(g1); g1.connect(g); wq.connect(f2); f2.connect(g2); g2.connect(g); lfo.connect(lk); lk.connect(g1.gain); g.connect(ziel);
	return { update(nah, daempf) { g.gain.setTargetAtTime(0.16 * nah * daempf, ctx.currentTime, 0.4); } };
}

function umweltWerte(k, eig) {
	const tz = k.tageszeit, h = tz?.stand?.sonne ?? 40, ms = tz?.jetzt?.() ?? Date.now(), monat = new Date(ms).getMonth(); // 0 = Januar
	const tag = weich(-4, 5, h), nacht = 1 - weich(-9, -2, h), daemmer = weich(-8, 0, h) * (1 - weich(2, 14, h));
	const saison = [0.25, 0.4, 0.75, 1, 1, 1, 0.8, 0.55, 0.5, 0.4, 0.3, 0.25][monat];
	const sommer = [0, 0, 0, 0.1, 0.6, 1, 1, 1, 0.6, 0, 0, 0][monat];
	const stadtLage = 1 - weich(550, 1250, Math.hypot(k.ich.pos.x - STADT_MITTE.x, k.ich.pos.z - STADT_MITTE.z));
	const stadt = stadtLage * (1 - 0.55 * TON.natur), feld = 1 - stadt;
	const tempo = eig ? (eig.fahrt ?? Math.abs(eig.tempo)) : (k.ich.tempo || 0);
	// im Fahrzeug und bei Tempo dämpfen sich Vögel, Wind und Stadt
	const daempf = klemme(1 - (eig ? 0.6 : 0) - 0.3 * weich(10, 35, tempo), 0.1, 1);
	const wind = 0.5 + 0.5 * Math.sin(TON.zeit * 0.05);
	return { tag, daemmer, stadt, feld, vogel: tag * saison * (1 + 1.4 * daemmer), grillen: nacht * sommer * weich(10, 0, tempo), wind, daempf, sommer, fade: 1 };
}
