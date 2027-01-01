// Bahnnetz (31.12.2026): Ton, alles im Code erzeugt (Web Audio, Muster wie brockenbahn_ton.js / ton_basis.js), nichts geladen.
//  · nächster Zug: Dieselbrummen (zwei Sägezahn-Töne, Drehzahl folgt dem Tempo), Rollgeräusch (gefiltertes braunes Rauschen), Schienenstöße, Bremsquietschen (Bandpass) beim Abbremsen,
//    Pfiff (Makrofon-Zweiklang) kurz vor jedem Übergang
//  · nächster geschlossener Übergang: Läutewerk (zwei abwechselnde helle Schläge, ca. 1,7 je Sekunde)
// Lautstärke nach Abstand zur Kamera (1/(1+(d/k)²), harter Auslauf), Stereo nach Lage (TON.rechts aus ton.js).
import { TON, ausgang, holeKontext } from './ton.js';
import { klemme, stoss, filter, pegel, osz, rauschQuelle } from './ton_basis.js';

export class BahnnetzTon {
	constructor() { this.ctx = null; this.roll = null; this.glT = 0; this.glK = 0; this.stossT = 0; }
	bereit() {
		if (this.roll) return true;
		const ctx = holeKontext(), ziel = ausgang('effekt'); if (!ctx || !ziel || ctx.state !== 'running') return false;
		this.ctx = ctx; this.ziel = ziel;
		const mk = () => { const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null, a = pegel(ctx, 1); a.connect(p || ziel); if (p) p.connect(ziel); return { p, a }; };
		this.zug = mk(); this.bue = mk();
		const q = rauschQuelle(ctx, 'braun'), f = filter(ctx, 'lowpass', 300, 0.7), g = pegel(ctx, 0); q.connect(f); f.connect(g); g.connect(this.zug.a);
		const q2 = rauschQuelle(ctx, 'weiss'), f2 = filter(ctx, 'bandpass', 2900, 6), g2 = pegel(ctx, 0); q2.connect(f2); f2.connect(g2); g2.connect(this.zug.a);
		const o1 = osz(ctx, 'sawtooth', 42), o2 = osz(ctx, 'sawtooth', 63), fd = filter(ctx, 'lowpass', 170, 0.9), gd = pegel(ctx, 0); o1.connect(fd); o2.connect(fd); fd.connect(gd); gd.connect(this.zug.a);
		this.roll = { g, g2, f2, o1, o2, gd, fd }; return true;
	}
	pegelAus(d, weite, k) { if (d >= weite) return 0; return (1 / (1 + (d / k) ** 2)) * (1 - (d / weite) ** 2); }
	pan(n, x, z, kam) { if (!n.p) return; const dx = x - kam.x, dz = z - kam.z, l = Math.hypot(dx, dz) || 1, r = TON.rechts || { x: 1, z: 0 }; n.p.pan.setTargetAtTime(klemme((dx * r.x + dz * r.z) / l, -1, 1) * 0.85, this.ctx.currentTime, 0.05); }
	// zug = { d, x, z, v, a (Beschleunigung m/s², negativ = bremst), diesel (0…1 Last), pfiff (Zeit, in der soeben gepfiffen wurde) } oder null; bue = { d, x, z, laeutet } oder null
	update(dt, zug, bue, kam) {
		if (!this.bereit()) return;
		const ctx = this.ctx, t = ctx.currentTime, R = this.roll;
		if (zug) {
			const pl = this.pegelAus(zug.d, 700, 70), v = zug.v, lauf = v > 0.4; this.pan(this.zug, zug.x, zug.z, kam);
			R.g.gain.setTargetAtTime(lauf ? klemme(v / 20, 0, 1) * 0.5 * pl : 0, t, 0.25);
			R.gd.gain.setTargetAtTime(pl * (0.07 + 0.1 * (zug.diesel || 0)), t, 0.3);
			const dr = 38 + v * 1.6 + (zug.diesel || 0) * 14; R.o1.frequency.setTargetAtTime(dr, t, 0.4); R.o2.frequency.setTargetAtTime(dr * 1.5, t, 0.4); R.fd.frequency.setTargetAtTime(150 + v * 6, t, 0.4);
			const brems = zug.a < -0.35 && v > 0.8 && v < 12;
			R.g2.gain.setTargetAtTime(brems ? 0.04 * pl * klemme(-zug.a, 0, 1) : 0, t, 0.12); R.f2.frequency.setTargetAtTime(2500 + v * 90, t, 0.2);
			if (lauf && pl > 0.004) { this.stossT -= dt * v / 13 * 4; while (this.stossT < 0) { this.stossT += 1; stoss(ctx, this.zug.a, t + Math.random() * 0.04, { f: 600 + Math.random() * 500, q: 2, d: 0.05, a: 0.12 * pl, typ: 'bandpass' }); } }
			if (zug.pfiff && pl > 0.002 && t - (this.pfT || -9) > 4) { this.pfT = t; this.pfiff(t, pl); }
		} else { R.g.gain.setTargetAtTime(0, t, 0.3); R.gd.gain.setTargetAtTime(0, t, 0.3); R.g2.gain.setTargetAtTime(0, t, 0.2); }
		if (bue && bue.laeutet) {
			const pb = this.pegelAus(bue.d, 260, 30); this.pan(this.bue, bue.x, bue.z, kam);
			this.glT -= dt; if (this.glT < 0 && pb > 0.002) { this.glT = 0.58; this.glK ^= 1; this.schlag(t, pb, this.glK ? 1760 : 1480); }
		}
	}
	schlag(t, pl, f) {
		const ctx = this.ctx, o = ctx.createOscillator(), g = pegel(ctx, 0); o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(this.bue.a);
		g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28 * pl, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32); o.start(t); o.stop(t + 0.36);
	}
	pfiff(t, pl) {
		const ctx = this.ctx;
		for (const [f, d] of [[392, 0.0], [523, 0.0]]) { const o = ctx.createOscillator(), g = pegel(ctx, 0); o.type = 'sawtooth'; o.frequency.value = f; const fl = filter(ctx, 'lowpass', 1800, 0.8); o.connect(fl); fl.connect(g); g.connect(this.zug.a);
			g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.14 * pl, t + d + 0.05); g.gain.setValueAtTime(0.14 * pl, t + d + 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.95); o.start(t + d); o.stop(t + d + 1.0); }
	}
}
