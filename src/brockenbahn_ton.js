// Brockenbahn: Ton (31.12.2026). Alles im Code erzeugt (Web Audio, wie ton.js), nichts geladen. Nur in der Nähe des Zugs hörbar (Lok bis ~900 m, Wagenrollen bis ~350 m).
//  · Auspuffschläge der Zweizylinder-Lok: 4 Schläge je Radumdrehung, Dumpfer Schlag + Zischen; bergauf kräftig, talwärts kaum
//  · Pfeife (Zweiklang), Glocke (Läutwerk), Schienenstöße (Klack alle 12 m je Achse), Rollgeräusch, Zischen am Halt (Sicherheitsventil)
// Lautstärke nach Abstand zur Kamera (1/(1+(d/80)²), harter Auslauf), Stereo nach Lage rechts/links (TON.rechts aus ton.js).
import { TON, ausgang, holeKontext } from './ton.js';
import { klemme, stoss, bumms, filter, pegel, osz, rauschQuelle, ziehe } from './ton_basis.js';

const R_TREIB = 0.5;     // Treibraddurchmesser 1,0 m
const SCHLAEGE = 4;      // Auspuffschläge je Radumdrehung (Zweizylinder, doppeltwirkend)

export class BahnTon {
	constructor() {
		this.ctx = null; this.phase = 0; this.stossT = 0; this.rolle = null; this.zischT = 20; this.ereigIdx = 0; this.letzteZeit = -1; this.bellT = 0; this.pfiffBis = 0;
	}
	// Knoten für Stereo-Ausgang und Rollen (erst nach erster Eingabe)
	bereit() {
		if (this.rolle) return true;
		const ctx = holeKontext(), ziel = ausgang('effekt'); if (!ctx || !ziel || ctx.state !== 'running') return false;
		this.ctx = ctx; this.ziel = ziel;
		this.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; this.aus = pegel(ctx, 1); this.aus.connect(this.pan || ziel); if (this.pan) this.pan.connect(ziel);
		// Rollgeräusch: gefiltertes braunes Rauschen + Brummen der Räder
		const q = rauschQuelle(ctx, 'braun'), f = filter(ctx, 'lowpass', 260, 0.7), g = pegel(ctx, 0); q.connect(f); f.connect(g); g.connect(this.aus);
		const q2 = rauschQuelle(ctx, 'rosa'), f2 = filter(ctx, 'bandpass', 1500, 0.8), g2 = pegel(ctx, 0); q2.connect(f2); f2.connect(g2); g2.connect(this.aus);
		// Zischen (Ventil, Zylinderhähne): Rauschen hoch
		const q3 = rauschQuelle(ctx, 'weiss'), f3 = filter(ctx, 'highpass', 2600, 0.7), g3 = pegel(ctx, 0); q3.connect(f3); f3.connect(g3); g3.connect(this.aus);
		this.rolle = { g, g2, f2, g3 };
		return true;
	}
	// Abstand → Pegel
	pegelAus(d, weite, k = 80) { if (d >= weite) return 0; const a = 1 / (1 + (d / k) ** 2); return a * (1 - (d / weite) ** 2); }
	setzePan(x, z, kam) { if (!this.pan) return; const dx = x - kam.x, dz = z - kam.z, l = Math.hypot(dx, dz) || 1, r = TON.rechts || { x: 1, z: 0 }; this.pan.pan.setTargetAtTime(klemme((dx * r.x + dz * r.z) / l, -1, 1) * 0.85, this.ctx.currentTime, 0.05); }
	// jedes Bild. z = Zustand des Fahrplans, lok = {x,y,z}, naechster = Abstand zum nächsten Wagen/Lok, dampf = Leistung 0…1, plan = Fahrplan
	update(dt, z, lok, dKam, dZug, kam, dampf, plan, ms) {
		if (!this.bereit()) return;
		const ctx = this.ctx, t = ctx.currentTime;
		const pl = this.pegelAus(dKam, 900, 90), pz = this.pegelAus(dZug, 380, 40);
		this.aus.gain.setTargetAtTime(1, t, 0.1); this.setzePan(lok.x, lok.z, kam);
		const v = z.v, lauf = z.sichtbar && v > 0.15;
		this.rolle.g.gain.setTargetAtTime(lauf ? klemme(v / 7, 0, 1) * 0.16 * pz : 0, t, 0.25);
		this.rolle.g2.gain.setTargetAtTime(lauf ? klemme(v / 7, 0, 1) ** 1.5 * 0.05 * pz : 0, t, 0.25); this.rolle.f2.frequency.setTargetAtTime(900 + v * 120, t, 0.3);
		// Auspuffschläge
		if (pl > 0.002 && z.sichtbar) {
			const kraft = dampf * (z.richtung >= 0 ? 1 : 0.15);
			if (v > 0.2 && kraft > 0.05) {
				this.phase += dt * v / (2 * Math.PI * R_TREIB) * SCHLAEGE;
				while (this.phase >= 1) { this.phase -= 1; this.schlag(t + 0.002, pl, kraft, v); }
			} else this.phase = 0;
			// Zischen am Halt: alle ~22 s ein Stoß (Sicherheitsventil / Speisepumpe)
			this.zischT -= dt;
			if (z.phase === 'halt' && this.zischT < 0 && pl > 0.01) { this.zischT = 16 + Math.random() * 14; this.zisch(t, pl); }
			// Schienenstöße: Klack je Achse am Stoß (12 m), gedämpft
			if (lauf && pz > 0.003) { this.stossT -= dt * v / 12 * 6; while (this.stossT < 0) { this.stossT += 1; const verz = Math.random() * 0.04; stoss(ctx, this.aus, t + verz, { f: 700 + Math.random() * 600, q: 2.2, d: 0.05, a: 0.07 * pz, typ: 'bandpass' }); bumms(ctx, this.aus, t + verz, { f0: 140, f1: 70, d: 0.07, a: 0.05 * pz }); } }
		}
		// Glocke (Läutwerk): zwei Schläge je Sekunde
		if (plan.laeutet(z) && pl > 0.002) { this.bellT -= dt; if (this.bellT < 0) { this.bellT = 0.46; this.glocke(t, pl); } }
		// Pfeifen nach Ereignisliste: zeitgleich bei allen Mitspielern (aus Fahrplan-Zeit); der erste Ton nach einem Sprung in der Zeit wird verworfen
		const tz = z.t; const E = plan.ereignisse;
		if (this.letzteZeit >= 0 && tz >= this.letzteZeit && tz - this.letzteZeit < 2) { for (const e of E) if (e.t > this.letzteZeit && e.t <= tz && pl > 0.002) this.pfiff(t, pl, e.art); }
		this.letzteZeit = tz;
	}
	schlag(t, pl, kraft, v) {
		const ctx = this.ctx, a = pl * (0.35 + 0.65 * kraft), hoch = 1 + klemme(v / 8, 0, 1) * 0.15;
		bumms(ctx, this.aus, t, { f0: 96 * hoch, f1: 38, d: 0.13, a: 0.55 * a });
		stoss(ctx, this.aus, t, { f: 520 + kraft * 380, q: 0.7, d: 0.11, a: 0.45 * a, typ: 'lowpass', art: 'braun' });
		stoss(ctx, this.aus, t + 0.01, { f: 2400, q: 0.6, d: 0.06, a: 0.14 * a * kraft, typ: 'highpass' });
	}
	zisch(t, pl) {
		const g = this.rolle.g3.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(0.06 * pl, t + 0.15); g.setTargetAtTime(0.0001, t + 1.1, 0.7);
	}
	glocke(t, pl) {
		const ctx = this.ctx; for (const [f, a, d] of [[610, 0.5, 1.1], [1260, 0.3, 0.7], [1790, 0.18, 0.45], [2590, 0.08, 0.3]]) {
			const o = osz(ctx, 'sine', f, false), g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.11 * a * pl, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0004, t + d);
			o.connect(g); g.connect(this.aus); o.start(t); o.stop(t + d + 0.05); o.onended = () => { try { g.disconnect(); } catch { /* egal */ } };
		}
		stoss(ctx, this.aus, t, { f: 3200, q: 1.2, d: 0.03, a: 0.05 * pl });
	}
	// Dampfpfeife: zwei Töne (kleine Terz, wie eine Zweiklang-Pfeife), Atem-Rauschen, Anschwellen und langes Ausklingen
	pfiff(t, pl, art) {
		const ctx = this.ctx, lang = art === 'pfiffLang' ? 2.6 : art === 'pfiffKurz' ? 0.7 : 1.7;
		for (const [f, a] of [[445, 1], [535, 0.8]]) {
			const o = osz(ctx, 'triangle', f, false), o2 = osz(ctx, 'sine', f * 2.01, false), g = ctx.createGain(), l = osz(ctx, 'sine', 5.5, false), lg = pegel(ctx, 3);
			l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16 * a * pl, t + 0.12); g.gain.setValueAtTime(0.16 * a * pl, t + lang); g.gain.exponentialRampToValueAtTime(0.0004, t + lang + 0.45);
			o.frequency.setValueAtTime(f * 0.93, t); o.frequency.linearRampToValueAtTime(f, t + 0.2); const g2 = pegel(ctx, 0.25); o2.connect(g2); g2.connect(g); o.connect(g); g.connect(this.aus);
			for (const s of [o, o2, l]) { s.start(t); s.stop(t + lang + 0.6); } o.onended = () => { try { g.disconnect(); lg.disconnect(); g2.disconnect(); } catch { /* egal */ } };
		}
		stoss(ctx, this.aus, t, { f: 4200, q: 0.8, d: lang, a: 0.04 * pl, typ: 'highpass' });
	}
}
