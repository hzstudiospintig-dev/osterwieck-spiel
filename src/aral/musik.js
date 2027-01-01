// Aral-Halle: Musik aus dem Rechner (Web Audio, nichts geladen, nichts Fremdes – drei selbst geschriebene Schleifen: ruhig, House, Drift). Alle hören dieselbe Stelle:
// Der Takt läuft nach der Uhrzeit. Lautstärke über die Gruppe „umwelt“ (Einstellungen), draußen nur dumpf durch die Wand.
import { TON, ausgang } from '../ton.js';
import { stoss, bumms, filter } from '../ton_basis.js';

export const STILE = ['aus', 'Chill', 'House', 'Drift'];
const hz = n => 440 * 2 ** ((n - 69) / 12);
const BPM = [0, 82, 122, 138];
const CHILL = [[50, 57, 60, 65], [55, 59, 62, 65], [48, 55, 59, 64], [45, 55, 60, 64]];           // d-Moll7, G7, Cmaj7, a-Moll7
const HOUSE = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]];
const DRIFT = [38, 38, 41, 36], GLOCKE = [74, 0, 0, 77, 0, 0, 74, 0, 81, 0, 0, 79, 0, 77, 0, 72];

export class Musik {
	constructor() { this.art = 1; this.bus = null; this.zuletzt = -1; }
	ton(c, t, f, d, a, form = 'triangle', dumpf = 1800) {
		const o = c.createOscillator(), g = c.createGain(), l = filter(c, 'lowpass', dumpf, 0.8); o.type = form; o.frequency.value = f;
		g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0006, t + d);
		o.connect(l); l.connect(g); g.connect(this.bus.ein); o.start(t); o.stop(t + d + 0.03); o.onended = () => { try { g.disconnect(); l.disconnect(); } catch { /* egal */ } };
	}
	// laut 0…1 = Nähe, offen 0…1 = wie klar (1 im Raum, 0 durch die Wand)
	update(laut, offen) {
		const c = TON.ctx; if (!c || c.state !== 'running' || TON.aus) return;
		if (!this.bus) { const ziel = ausgang('umwelt'); if (!ziel) return; const ein = c.createGain(), l = filter(c, 'lowpass', 12000, 0.5), g = c.createGain(); g.gain.value = 0; ein.connect(l); l.connect(g); g.connect(ziel); this.bus = { ein, l, g }; }
		const an = this.art > 0 ? laut : 0;
		this.bus.g.gain.setTargetAtTime(an * 0.55, c.currentTime, 0.25); this.bus.l.frequency.setTargetAtTime(260 + 11000 * offen * offen, c.currentTime, 0.2);
		if (an < 0.004) { this.zuletzt = -1; return; }
		const schritt = 60 / BPM[this.art] / 4, uhr = Date.now() / 1000, ab = c.currentTime - uhr; // Uhrzeit → Tonzeit
		let n = Math.max(this.zuletzt + 1, Math.ceil(uhr / schritt)); const bis = Math.floor((uhr + 0.3) / schritt);
		if (bis - n > 40) n = bis;
		for (; n <= bis; n++) { this.spiele(c, n * schritt + ab, n, schritt); this.zuletzt = n; }
	}
	spiele(c, t, n, s) {
		const i = n % 16, takt = Math.floor(n / 16), z = this.bus.ein, r = Math.abs(Math.sin(n * 12.9898) * 43758.5) % 1; // r: fester „Zufall“ je Schritt, bei allen gleich
		if (this.art === 1) {
			const a = CHILL[takt % 4], sw = i % 2 ? s * 0.22 : 0;
			if (i === 0) for (const k of a) this.ton(c, t, hz(k + 12), s * 14, 0.035, 'triangle', 900);
			if (i === 0 || i === 7 || i === 10) this.ton(c, t + sw, hz(a[0] - 12 + (i === 10 ? 7 : 0)), s * 3.4, 0.17, 'sine', 500);
			if (i === 0 || i === 7 || (i === 10 && takt % 2)) bumms(c, z, t + sw, { f0: 105, f1: 42, d: 0.2, a: 0.34 });
			if (i === 4 || i === 12) stoss(c, z, t, { f: 1700, q: 0.7, d: 0.16, a: 0.12 });
			if (i % 2 === 0) stoss(c, z, t + sw, { f: 8200, q: 1, d: 0.035, a: 0.03 + r * 0.02 });
			if (r > 0.62 && i % 2 === 0) this.ton(c, t + sw, hz(a[1 + Math.floor(r * 97) % 3] + 24), s * 4, 0.03, 'sine', 2600);
		} else if (this.art === 2) {
			const a = HOUSE[Math.floor(takt / 2) % 4];
			if (i % 4 === 0) bumms(c, z, t, { f0: 130, f1: 46, d: 0.17, a: 0.42 });
			if (i % 4 === 2) stoss(c, z, t, { f: 7600, q: 0.9, d: 0.07, a: 0.07 });
			if (i === 4 || i === 12) stoss(c, z, t, { f: 1900, q: 0.8, d: 0.12, a: 0.12 });
			if ([2, 3, 6, 10, 11, 14].includes(i)) this.ton(c, t, hz(a[0] - 12 + (i === 11 ? 12 : 0)), s * 1.5, 0.15, 'sawtooth', 420);
			if ([0, 3, 6, 11].includes(i)) for (const k of a.slice(1)) this.ton(c, t, hz(k + 12), s * 1.8, 0.03, 'sawtooth', 1500 + 900 * Math.sin(takt * 0.7));
		} else {
			const b = DRIFT[Math.floor(takt / 2) % 4];
			if ([0, 3, 6, 10, 13].includes(i)) { bumms(c, z, t, { f0: 150, f1: 40, d: 0.26, a: 0.4 }); this.ton(c, t, hz(b), s * 2.4, 0.16, 'sawtooth', 300); }
			if (i === 4 || i === 12) { stoss(c, z, t, { f: 1500, q: 0.6, d: 0.17, a: 0.17 }); stoss(c, z, t + 0.012, { f: 2400, q: 0.8, d: 0.1, a: 0.08 }); }
			stoss(c, z, t, { f: 9000, q: 1.2, d: i % 4 === 2 ? 0.07 : 0.025, a: 0.035 });
			const g = GLOCKE[(i + (takt % 4 === 3 ? 4 : 0)) % 16]; if (g) for (const f of [hz(g + (takt % 8 > 3 ? -2 : 0)), hz(g + (takt % 8 > 3 ? -2 : 0)) * 1.482]) this.ton(c, t, f, 0.2, 0.034, 'square', 2600); // Kuhglocke: zwei Rechtecktöne
		}
	}
}
