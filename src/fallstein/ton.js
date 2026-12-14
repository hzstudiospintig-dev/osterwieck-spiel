// Fallstein: Klänge auf „Wolke 7“ – Tariqs Gitarre (gezupfte Akkorde), das alte Radio (ruhiger Takt), Gong, Dart, Lachen, Hund, Feuerknistern.
// Alles per Web Audio erzeugt wie in ton_*.js; Lautstärke über die Gruppen „effekt“ und „umwelt“ aus ton.js.
import { TON, ausgang } from '../ton.js';
import { stoss, bumms, pegel, filter } from '../ton_basis.js';

const bereit = () => TON.ctx && TON.ctx.state === 'running' && !TON.aus;
const hz = n => 440 * 2 ** ((n - 69) / 12); // Tonhöhe aus der Notennummer
// zwei Akkordfolgen (Noten je Akkord, tief nach hoch)
const FOLGEN = [
	[[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [48, 52, 55, 60, 64], [43, 50, 55, 59, 62]],   // a-Moll, F, C, G
	[[40, 47, 52, 55, 59], [48, 52, 55, 60, 64], [43, 50, 55, 59, 62], [50, 54, 57, 62, 66]],   // e-Moll, C, G, D
];
const ZUPF = [0, 2, 3, 2, 4, 2, 3, 1]; // welche Saite je Achtel

export class Klang {
	constructor() { this.art = 'gitarre'; this.folge = 0; this.schritt = 0; this.naechster = 0; this.laut = 0; this.knack = 0; }
	// art: 'gitarre' | 'radio' | 'aus'
	schalte() { this.art = this.art === 'gitarre' ? 'radio' : this.art === 'radio' ? 'aus' : 'gitarre'; if (this.art !== 'aus') this.folge = (this.folge + 1) % FOLGEN.length; return this.art; }
	zupf(c, ziel, t, f, a, radio) {
		const o = c.createOscillator(), g = pegel(c, 0), lp = filter(c, 'lowpass', radio ? 900 : 2600, 0.7);
		o.type = radio ? 'square' : 'triangle'; o.frequency.value = f;
		g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0006, t + (radio ? 0.5 : 1.3));
		o.connect(lp); lp.connect(g); g.connect(ziel); o.start(t); o.stop(t + 1.4);
	}
	// jedes Bild: nah = 0..1 (Nähe zur Musikquelle), feuer = 0..1 (Nähe zum Feuer)
	update(dt, nah, feuer) {
		if (!bereit()) return;
		const c = TON.ctx, ziel = ausgang('umwelt'); if (!ziel) return;
		this.laut = nah;
		if (this.art !== 'aus' && nah > 0.02) {
			if (this.naechster < c.currentTime) this.naechster = c.currentTime + 0.05;
			while (this.naechster < c.currentTime + 0.25) { // ein paar Achtel im Voraus einplanen
				const radio = this.art === 'radio', akk = FOLGEN[this.folge][Math.floor(this.schritt / 8) % 4], i = this.schritt % 8, t = this.naechster;
				this.zupf(c, ziel, t, hz(akk[ZUPF[i]]) * (radio ? 0.5 : 1), (i === 0 ? 0.05 : 0.032) * nah, radio);
				if (i === 0) this.zupf(c, ziel, t, hz(akk[0]) / (radio ? 1 : 2), 0.04 * nah, radio);
				if (radio) { if (i % 4 === 0) bumms(c, ziel, t, { f0: 95, f1: 45, d: 0.16, a: 0.09 * nah }); if (i % 4 === 2) stoss(c, ziel, t, { f: 5200, q: 1.2, d: 0.05, a: 0.03 * nah }); }
				this.schritt++; this.naechster += radio ? 0.36 : 0.42;
			}
		}
		// Feuerschale: Knistern
		this.knack -= dt;
		if (feuer > 0.03 && this.knack <= 0) { this.knack = 0.05 + Math.random() * 0.4; stoss(c, ziel, c.currentTime + 0.01, { f: 1800 + Math.random() * 3400, q: 2 + Math.random() * 4, d: 0.01 + Math.random() * 0.03, a: feuer * (0.03 + Math.random() * 0.1) }); }
	}
	gong(laut = 1, hoch = 1) { // getroffener Gong: zwei lange Sinustöne mit Schwebung
		if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.01;
		for (const [f, a, d] of [[196 * hoch, 0.16, 2.6], [199.5 * hoch, 0.1, 2.2], [392 * hoch * 1.02, 0.05, 1.2]]) { const o = c.createOscillator(), g = pegel(c, 0); o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a * laut, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(g); g.connect(z); o.start(t); o.stop(t + d + 0.05); }
		stoss(c, z, t, { f: 2400, q: 1, d: 0.05, a: 0.12 * laut });
	}
	tock() { if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.005; bumms(c, z, t, { f0: 260, f1: 120, d: 0.06, a: 0.2 }); stoss(c, z, t, { f: 1900, q: 2, d: 0.02, a: 0.1 }); }
	wusch() { if (!bereit()) return; stoss(TON.ctx, ausgang('effekt'), TON.ctx.currentTime + 0.01, { f: 1100, q: 0.5, d: 0.3, a: 0.05 }); }
	plopp(laut = 1) { if (!bereit()) return; bumms(TON.ctx, ausgang('effekt'), TON.ctx.currentTime + 0.01, { f0: 180, f1: 60, d: 0.1, a: 0.07 * laut }); }
	ring() { // gelungener Rauchring: kleines helles „Bling“
		if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'); let t = c.currentTime + 0.01;
		for (const f of [784, 1175]) { const o = c.createOscillator(), g = pegel(c, 0); o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0006, t + 0.5); o.connect(g); g.connect(z); o.start(t); o.stop(t + 0.55); t += 0.09; }
	}
	lachen() { // ein paar kurze „Ha“-Stöße in verschiedenen Tonlagen
		if (!bereit() || this.laut < 0.05) return; const c = TON.ctx, z = ausgang('umwelt');
		for (let k = 0; k < 3; k++) { let t = c.currentTime + 0.02 + Math.random() * 0.3; const f = 380 + Math.random() * 420; for (let i = 0; i < 4 + Math.floor(Math.random() * 3); i++, t += 0.13 + Math.random() * 0.04) stoss(c, z, t, { f: f * (1 - i * 0.04), q: 3.5, d: 0.07, a: 0.05 * this.laut, art: 'rosa' }); }
	}
	wuff() { if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.01; stoss(c, z, t, { f: 520, q: 2.5, d: 0.09, a: 0.16, art: 'rosa' }); bumms(c, z, t, { f0: 300, f1: 150, d: 0.09, a: 0.1 }); }
	flasche() { if (!bereit()) return; const c = TON.ctx, z = ausgang('effekt'); for (let i = 0; i < 9; i++) stoss(c, z, c.currentTime + 0.02 + i * (0.09 + i * 0.022), { f: 3800 - i * 120, q: 5, d: 0.015, a: 0.07 }); }
}
