// Talwiese: Geräusche (Lagerfeuer, Enten, Frösche, Rudern, Schleuse, Aufzug, Halle, Schießstand, Paintball, Joint).
// Alles per Web Audio synthetisiert wie in ton_*.js; Lautstärke über die Gruppen „effekt“ und „umwelt“ aus ton.js.
import { TON, ausgang } from '../ton.js';
import { rauschQuelle, filter, pegel, stoss, bumms, klemme } from '../ton_basis.js';

const zufall = (a, b) => a + Math.random() * (b - a);
const bereit = () => TON.ctx && TON.ctx.state === 'running' && !TON.aus;

// Lautstärke nach Abstand (m): voll bis 3 m, weg ab weit
export const nachAbstand = (d, weit = 40) => klemme(1 - (d - 3) / (weit - 3), 0, 1) ** 1.6;

export class TwTon {
	constructor() { this.dauer = null; }
	// Dauergeräusche (Feuer, Halle, Schleuse) einmal anlegen, sobald der Ton läuft
	baue() {
		if (this.dauer || !bereit()) return !!this.dauer;
		const c = TON.ctx, ziel = ausgang('umwelt'); if (!ziel) return false;
		const m = pegel(c, 1); m.connect(ziel);
		// Feuer: Rauschen tief (Brausen) + Knackser (in update gestreut)
		const fq = rauschQuelle(c, 'braun'), ff = filter(c, 'lowpass', 420, 0.7), fg = pegel(c, 0); fq.connect(ff); ff.connect(fg); fg.connect(m);
		// Halle: Brummen der Technik (zwei Sinus + gefiltertes Rauschen), Lüftung
		const h1 = c.createOscillator(); h1.type = 'sine'; h1.frequency.value = 50; const h2 = c.createOscillator(); h2.type = 'sine'; h2.frequency.value = 100.6;
		const hq = rauschQuelle(c, 'rosa'), hf = filter(c, 'bandpass', 900, 0.5), hg = pegel(c, 0);
		const hs = pegel(c, 0.35); h1.connect(hs); const hs2 = pegel(c, 0.18); h2.connect(hs2); hs.connect(hg); hs2.connect(hg); hq.connect(hf); hf.connect(hg); hg.connect(m); h1.start(); h2.start();
		// Wasser/Schleuse: Rauschen mittel (Plätschern im Schacht, Strömung)
		const wq = rauschQuelle(c, 'rosa'), wf = filter(c, 'bandpass', 1400, 0.6), wg = pegel(c, 0); wq.connect(wf); wf.connect(wg); wg.connect(m);
		// Maschine (Schleuse fährt, Aufzug): tiefes Motorbrummen
		const mo = c.createOscillator(); mo.type = 'sawtooth'; mo.frequency.value = 38; const mf = filter(c, 'lowpass', 160, 1.2), mg = pegel(c, 0); mo.connect(mf); mf.connect(mg); mg.connect(m); mo.start();
		this.dauer = { m, fg, hg, wg, mg, mo };
		this.knack = 0;
		return true;
	}
	// jedes Bild: feuer = Nähe 0..1, halle = 0..1, wasser = 0..1, maschine = 0..1
	update(dt, { feuer = 0, halle = 0, wasser = 0, maschine = 0 }) {
		if (!this.baue()) return;
		const c = TON.ctx, t = c.currentTime, d = this.dauer;
		d.fg.gain.setTargetAtTime(feuer * 0.07, t, 0.3);
		d.hg.gain.setTargetAtTime(halle * 0.05, t, 0.5);
		d.wg.gain.setTargetAtTime(wasser * 0.035, t, 0.3);
		d.mg.gain.setTargetAtTime(maschine * 0.09, t, 0.2); d.mo.frequency.setTargetAtTime(34 + maschine * 10, t, 0.3);
		// Knistern und Knacken des Feuers
		this.knack -= dt;
		if (feuer > 0.02 && this.knack <= 0) {
			this.knack = zufall(0.04, 0.35);
			const a = feuer * zufall(0.04, 0.16) * (Math.random() < 0.1 ? 2.5 : 1);
			stoss(c, d.m, t + 0.01, { f: zufall(1800, 5200), q: zufall(2, 6), d: zufall(0.01, 0.04), a });
		}
	}
	// ---------- einzelne Ereignisse ----------
	ente(laut = 1) { // „Quak“: zwei, drei raue Töne mit fallender Tonhöhe
		if (!bereit() || laut < 0.02) return; const c = TON.ctx, z = ausgang('umwelt'); let t = c.currentTime + 0.02;
		for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++, t += zufall(0.14, 0.22)) {
			const o = c.createOscillator(), f = filter(c, 'bandpass', 1100, 2.2), g = pegel(c, 0); o.type = 'sawtooth';
			o.frequency.setValueAtTime(zufall(520, 640), t); o.frequency.exponentialRampToValueAtTime(zufall(330, 400), t + 0.13);
			g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.11 * laut, t + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
			o.connect(f); f.connect(g); g.connect(z); o.start(t); o.stop(t + 0.18);
		}
	}
	frosch(laut = 1) { // Grasfrosch: kurzes, knarrendes Gurren
		if (!bereit() || laut < 0.02) return; const c = TON.ctx, z = ausgang('umwelt'), t = c.currentTime + 0.02;
		const o = c.createOscillator(), lfo = c.createOscillator(), lg = pegel(c, 0), g = pegel(c, 0), f = filter(c, 'bandpass', 600, 3);
		o.type = 'square'; o.frequency.value = zufall(180, 260); lfo.frequency.value = zufall(28, 40); lg.gain.value = 1;
		lfo.connect(lg); lg.connect(g.gain); g.gain.value = 0;
		const h = pegel(c, 0); h.gain.setValueAtTime(0.0001, t); h.gain.linearRampToValueAtTime(0.05 * laut, t + 0.03); h.gain.exponentialRampToValueAtTime(0.001, t + zufall(0.25, 0.5));
		o.connect(f); f.connect(g); g.connect(h); h.connect(z); o.start(t); lfo.start(t); o.stop(t + 0.6); lfo.stop(t + 0.6);
	}
	ruder(laut = 1) { // Eintauchen und Durchziehen
		if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.01;
		stoss(c, z, t, { f: 900, q: 0.8, d: 0.12, a: 0.08 * laut, art: 'rosa' });
		stoss(c, z, t + 0.08, { f: 500, q: 0.6, d: 0.45, a: 0.05 * laut, art: 'rosa', typ: 'lowpass' });
	}
	platsch(laut = 1) { if (!bereit()) return; const c = TON.ctx, t = c.currentTime + 0.01; stoss(c, ausgang('effekt'), t, { f: 700, q: 0.7, d: 0.3, a: 0.12 * laut, art: 'rosa' }); bumms(c, ausgang('effekt'), t, { f0: 160, f1: 60, d: 0.12, a: 0.06 * laut }); }
	klonk(laut = 1) { // Metallschlag (Tor, Gitter)
		if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.01;
		for (const [f, a] of [[180, 0.12], [433, 0.06], [977, 0.03]]) { const o = c.createOscillator(), g = pegel(c, 0); o.frequency.value = f * zufall(0.97, 1.03); g.gain.setValueAtTime(a * laut, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.4); o.connect(g); g.connect(z); o.start(t); o.stop(t + 1.5); }
		bumms(c, z, t, { f0: 90, f1: 40, d: 0.3, a: 0.25 * laut });
	}
	zisch(laut = 1, dauer = 1.2) { // Druckluft, Tor öffnet
		if (!bereit()) return; const c = TON.ctx, t = c.currentTime + 0.01;
		stoss(c, ausgang('effekt'), t, { f: 3500, q: 0.4, d: dauer, a: 0.06 * laut, typ: 'highpass' });
	}
	ding() { // Aufzug angekommen
		if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.01;
		for (const [f, v] of [[1318, 0], [1046, 0.18]]) { const o = c.createOscillator(), g = pegel(c, 0); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + v); g.gain.linearRampToValueAtTime(0.07, t + v + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + v + 0.9); o.connect(g); g.connect(z); o.start(t + v); o.stop(t + v + 1); }
	}
	schuss(laut = 1) { // Schuss am Schießstand (gedämpft, Halle hallt)
		if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.005;
		stoss(c, z, t, { f: 2400, q: 0.5, d: 0.08, a: 0.35 * laut });
		bumms(c, z, t, { f0: 160, f1: 45, d: 0.22, a: 0.4 * laut });
		stoss(c, z, t + 0.05, { f: 700, q: 0.4, d: 0.9, a: 0.05 * laut, art: 'rosa', typ: 'lowpass' });
	}
	ping(laut = 1) { // Treffer auf der Stahlscheibe
		if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.01, o = c.createOscillator(), g = pegel(c, 0);
		o.type = 'triangle'; o.frequency.value = zufall(1500, 1900); g.gain.setValueAtTime(0.09 * laut, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.5); o.connect(g); g.connect(z); o.start(t); o.stop(t + 0.55);
	}
	plopp(laut = 1) { // Paintball-Markierer
		if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.005;
		stoss(c, z, t, { f: 1200, q: 1.2, d: 0.05, a: 0.2 * laut }); bumms(c, z, t, { f0: 300, f1: 120, d: 0.05, a: 0.12 * laut });
	}
	klatsch(laut = 1) { // Farbkugel platzt
		if (!bereit() || laut < 0.02) return; const c = TON.ctx, t = c.currentTime + 0.005; stoss(c, ausgang('effekt'), t, { f: 1600, q: 0.8, d: 0.09, a: 0.16 * laut, art: 'rosa' });
	}
	ziehen(dauer = 1.6) { // Glut knistert, Einatmen
		if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.01;
		const q = rauschQuelle(c, 'rosa'), f = filter(c, 'bandpass', 1800, 0.6), g = pegel(c, 0);
		g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03, t + 0.3); g.gain.linearRampToValueAtTime(0.022, t + dauer - 0.2); g.gain.exponentialRampToValueAtTime(0.0008, t + dauer);
		q.connect(f); f.connect(g); g.connect(z); q.stop(t + dauer + 0.05);
		for (let k = 0; k < 9; k++) stoss(c, z, t + zufall(0.1, dauer - 0.1), { f: zufall(3000, 6000), q: 4, d: 0.012, a: 0.03 });
	}
	ausatmen() {
		if (!bereit()) return; const c = TON.ctx, t = c.currentTime + 0.01;
		stoss(c, ausgang('effekt'), t, { f: 900, q: 0.5, d: 1.3, a: 0.035, art: 'rosa' });
	}
	husten() {
		if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'); let t = c.currentTime + 0.01;
		for (let i = 0; i < 3; i++, t += zufall(0.22, 0.32)) { stoss(c, z, t, { f: 700, q: 0.7, d: 0.16, a: 0.13, art: 'rosa' }); bumms(c, z, t, { f0: 220, f1: 110, d: 0.1, a: 0.08 }); }
	}
	wurf() { if (!bereit()) return; const c = TON.ctx, t = c.currentTime + 0.01; stoss(c, ausgang('effekt'), t, { f: 1200, q: 0.4, d: 0.35, a: 0.05, typ: 'bandpass' }); }
	klick() { // Schalter der Taschenlampe
		if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.005;
		stoss(c, z, t, { f: 3200, q: 2.5, d: 0.012, a: 0.09 }); stoss(c, z, t + 0.05, { f: 2400, q: 2, d: 0.01, a: 0.05 });
	}
	fang(gut = true) {
		if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.01;
		const o = c.createOscillator(), g = pegel(c, 0); o.type = 'sine';
		o.frequency.setValueAtTime(gut ? 660 : 400, t); o.frequency.exponentialRampToValueAtTime(gut ? 990 : 220, t + 0.18);
		g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.3); o.connect(g); g.connect(z); o.start(t); o.stop(t + 0.32);
	}
	schweben(an, tempo = 0) { // Hoverbike: Turbinensummen (eine Stimme, die mitläuft)
		if (!bereit()) return;
		const c = TON.ctx, t = c.currentTime;
		if (an && !this.hov) {
			const o = c.createOscillator(), o2 = c.createOscillator(), q = rauschQuelle(c, 'weiss'), f = filter(c, 'bandpass', 2500, 1.5), g = pegel(c, 0);
			o.type = 'sawtooth'; o2.type = 'sine'; o.frequency.value = 110; o2.frequency.value = 220; const of = filter(c, 'lowpass', 700, 1);
			o.connect(of); of.connect(g); o2.connect(g); q.connect(f); f.connect(g); g.connect(ausgang('motor') || ausgang('effekt')); o.start(); o2.start();
			this.hov = { o, o2, q, f, g };
		}
		if (this.hov) {
			const h = this.hov;
			h.g.gain.setTargetAtTime(an ? 0.05 + tempo * 0.004 : 0, t, 0.15);
			h.o.frequency.setTargetAtTime(100 + tempo * 9, t, 0.2); h.o2.frequency.setTargetAtTime(210 + tempo * 18, t, 0.2); h.f.frequency.setTargetAtTime(2200 + tempo * 120, t, 0.2);
			if (!an) { const x = h; this.hov = null; setTimeout(() => { for (const n of [x.o, x.o2, x.q]) { try { n.stop(); } catch { /* egal */ } } }, 600); }
		}
	}
}
