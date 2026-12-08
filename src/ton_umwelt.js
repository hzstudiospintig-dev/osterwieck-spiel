// Ton: Umgebung. Dauernd laufen nur drei Rauschquellen (Wind, Stadtrauschen); Vogelgesang entsteht als kurze Einzeltöne
// (selbstlöschend), Grillen laufen nur nachts im Sommer. Alles leise, damit es nicht nervt.
import { klemme, weich, rauschQuelle, filter, pegel, osz, ziehe, raeumeAuf } from './ton_basis.js';

const zufall = (a, b) => a + Math.random() * (b - a);
const wahl = liste => { let s = 0; for (const [, w] of liste) s += w; let r = Math.random() * s; for (const [n, w] of liste) { r -= w; if (r <= 0) return n; } return liste[0][0]; };

export class Umwelt {
	// z-Werte siehe update()
	constructor(ctx, ziel) {
		this.ctx = ctx; this.master = pegel(ctx, 0); this.master.connect(ziel);
		const bq = rauschQuelle(ctx, 'braun'), wq = rauschQuelle(ctx, 'weiss'), rq = rauschQuelle(ctx, 'rosa');
		// Wind auf freiem Feld: tiefes Rauschen mit Böen, dazu leises Rascheln
		this.wf = filter(ctx, 'bandpass', 420, 0.8); this.wg = pegel(ctx, 0);
		this.bo = osz(ctx, 'sine', 0.13); this.bk = pegel(ctx, 0); this.bo.connect(this.bk); this.bk.connect(this.wg.gain);
		this.bo2 = osz(ctx, 'sine', 0.31); this.bk2 = pegel(ctx, 0); this.bo2.connect(this.bk2); this.bk2.connect(this.wg.gain);
		bq.connect(this.wf); this.wf.connect(this.wg); this.wg.connect(this.master);
		this.rf = filter(ctx, 'bandpass', 2200, 0.9); this.rg = pegel(ctx, 0); wq.connect(this.rf); this.rf.connect(this.rg); this.rg.connect(this.master);
		// Stadt: dumpfes Grundrauschen (Verkehr in der Ferne) und ein Hauch Stimmengewirr
		this.sf = filter(ctx, 'lowpass', 240, 0.7); this.sg = pegel(ctx, 0); bq.connect(this.sf); this.sf.connect(this.sg); this.sg.connect(this.master);
		this.vf = filter(ctx, 'bandpass', 650, 0.6); this.vg = pegel(ctx, 0);
		this.vl = osz(ctx, 'sine', 0.17); this.vk = pegel(ctx, 0); this.vl.connect(this.vk); this.vk.connect(this.vg.gain);
		rq.connect(this.vf); this.vf.connect(this.vg); this.vg.connect(this.master);
		this.fest = [bq, wq, rq, this.bo, this.bo2, this.vl];
		this.vogelT = 2; this.vogel = 0; this.grillen = null;
	}
	update(dt, z) {
		const c = this.ctx, t = c.currentTime, d = z.daempf;
		this.master.gain.setTargetAtTime(z.fade, t, 0.5);
		// Wind
		const wp = (0.035 + 0.1 * z.feld + 0.05 * z.wind) * d;
		this.wg.gain.setTargetAtTime(wp * 0.65, t, 0.4); this.bk.gain.setTargetAtTime(wp * 0.3, t, 0.4); this.bk2.gain.setTargetAtTime(wp * 0.15, t, 0.4);
		this.wf.frequency.setTargetAtTime(380 + 300 * z.wind, t, 0.5);
		this.rg.gain.setTargetAtTime(wp * 0.12 * z.feld, t, 0.5);
		// Stadt
		const sp = z.stadt * (0.4 + 0.6 * z.tag) * d;
		this.sg.gain.setTargetAtTime(sp * 0.13, t, 0.6);
		this.vg.gain.setTargetAtTime(sp * 0.035 * z.tag, t, 0.6); this.vk.gain.setTargetAtTime(sp * 0.02 * z.tag, t, 0.6);
		// Vögel: tagsüber, morgens und abends mehr, im Winter wenig, am Stadtrand und auf dem Feld mehr
		const rate = z.vogel * (0.35 + 0.65 * z.feld) * 0.22 * d;
		this.vogelT -= dt;
		if (this.vogelT <= 0) {
			if (rate > 0.01 && this.vogel < 3) this.singe(z, d);
			this.vogelT = rate > 0.01 ? klemme(-Math.log(1 - Math.random()) / rate, 0.8, 22) : 2;
		}
		// Grillen: Sommernächte
		const gp = z.grillen * (0.35 + 0.65 * z.feld) * d;
		if (gp > 0.02 && !this.grillen) this.starteGrillen();
		if (this.grillen) { this.grillen.out.gain.setTargetAtTime(gp * 0.05, t, 0.8); if (gp <= 0.01 && !this.grillen.weg) { this.grillen.weg = true; this.grillen.tot = t + 3; } if (this.grillen.weg && t > this.grillen.tot) this.stopGrillen(); else if (this.grillen.weg && gp > 0.02) this.grillen.weg = false; }
	}
	starteGrillen() {
		const c = this.ctx, out = pegel(c, 0), teile = [], knoten = [out];
		for (const [f, pf, gf] of [[4300, 29, 1.7], [4850, 33, 2.1]]) {
			const o = osz(c, 'sine', f), p = pegel(c, 0.5), g = pegel(c, 0.5), l1 = osz(c, 'square', pf * zufall(0.95, 1.05)), l2 = osz(c, 'square', gf * zufall(0.9, 1.1));
			const k1 = pegel(c, 0.5), k2 = pegel(c, 0.5), mix = pegel(c, 0.5);
			o.connect(p); p.connect(g); g.connect(mix); mix.connect(out);
			l1.connect(k1); k1.connect(p.gain); l2.connect(k2); k2.connect(g.gain);
			teile.push(o, l1, l2); knoten.push(p, g, k1, k2, mix);
		}
		out.connect(this.master); this.grillen = { out, teile, knoten, weg: false, tot: 0 };
	}
	stopGrillen() {
		const g = this.grillen; this.grillen = null; if (!g) return;
		g.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); raeumeAuf(this.ctx, g.teile, g.knoten, 0.4);
	}
	// Ein Vogel singt kurz: Ort (Stereo), Entfernung (Lautstärke) und Art zufällig
	singe(z, d) {
		const c = this.ctx, t0 = c.currentTime + 0.05;
		const art = wahl([['spatz', 0.5 * z.stadt + 0.1], ['meise', 0.3], ['amsel', 0.3 + 0.3 * z.daemmer], ['fink', 0.35 * z.feld], ['kuckuck', 0.1 * z.feld * z.sommer]]);
		const out = pegel(c, 0), lp = filter(c, 'lowpass', 7500, 0.5), pan = c.createStereoPanner ? c.createStereoPanner() : null;
		const nah = zufall(0.25, 1);
		out.gain.value = 0.11 * nah * nah * d * (art === 'kuckuck' ? 0.8 : 1); lp.frequency.value = 2500 + 5000 * nah;
		out.connect(lp); let ende = lp; if (pan) { pan.pan.value = zufall(-0.85, 0.85); lp.connect(pan); ende = pan; } ende.connect(this.master);
		let t = t0; const ton = (f0, f1, dauer, a = 1, typ = 'sine', vib = 0) => { // eine Note mit Tonhöhenverlauf
			const o = c.createOscillator(), g = c.createGain(); o.type = typ;
			o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(50, f1), t + dauer);
			g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + Math.min(0.012, dauer / 3)); g.gain.exponentialRampToValueAtTime(0.0005, t + dauer);
			let l = null, lg = null;
			if (vib) { l = c.createOscillator(); lg = c.createGain(); l.frequency.value = zufall(26, 40); lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dauer + 0.03); }
			o.connect(g); g.connect(out); o.start(t); o.stop(t + dauer + 0.03);
		};
		let gesamt = 0;
		if (art === 'meise') { // zi-zi-dä
			const f = zufall(5600, 6600);
			for (let n = 0; n < 2 + Math.floor(Math.random() * 3); n++) { ton(f, f * 0.86, 0.07); t += 0.12; ton(f * 1.05, f * 0.9, 0.07); t += 0.2; }
			ton(f * 0.55, f * 0.5, 0.12, 0.8); t += 0.12; gesamt = t - t0;
		} else if (art === 'amsel') { // flötende, langsame Strophe
			const f = zufall(1500, 2100);
			for (let n = 0; n < 3 + Math.floor(Math.random() * 4); n++) { const fn = f * zufall(0.8, 1.45); ton(fn, fn * zufall(0.88, 1.15), zufall(0.14, 0.34), 1, 'sine', 8); t += zufall(0.2, 0.42); }
			for (let n = 0; n < 5; n++) { ton(3000 + 150 * n, 2800 + 150 * n, 0.04, 0.5); t += 0.055; }
			gesamt = t - t0;
		} else if (art === 'fink') { // schmetternde, abfallende Trillerreihe
			let f = zufall(4800, 5500);
			for (let n = 0; n < 9 + Math.floor(Math.random() * 4); n++) { ton(f, f * 0.8, 0.05); f *= 0.965; t += 0.072; }
			ton(3400, 5200, 0.08, 0.9); t += 0.09; ton(5200, 3000, 0.06, 0.8); t += 0.07; gesamt = t - t0;
		} else if (art === 'spatz') { // tschilp tschilp
			for (let n = 0; n < 3 + Math.floor(Math.random() * 4); n++) { const f = zufall(2600, 3600); ton(f, f * zufall(0.9, 1.25), 0.06, 0.9, 'triangle', 300); t += zufall(0.11, 0.2); }
			gesamt = t - t0;
		} else { // Kuckuck
			for (let n = 0; n < 2 + Math.floor(Math.random() * 4); n++) { ton(740, 700, 0.17, 1); t += 0.25; ton(590, 560, 0.24, 1); t += 0.62; }
			gesamt = t - t0;
		}
		this.vogel++;
		setTimeout(() => { this.vogel--; try { out.disconnect(); lp.disconnect(); pan?.disconnect(); } catch { /* egal */ } }, (gesamt + 0.6) * 1000);
	}
	stumm() { this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); }
}
