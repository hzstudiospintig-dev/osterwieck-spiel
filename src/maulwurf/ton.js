// Maulwurfsalarm: Geräusche (alles per Web Audio erzeugt wie im übrigen Spiel, Lautstärke-Gruppe „effekt“). Fehlt der Ton, bleibt es still.
import { TON, ausgang } from '../ton.js';
import { stoss, bumms } from '../ton_basis.js';

const bereit = () => TON.ctx && TON.ctx.state === 'running' && !TON.aus;
// ein Ton: Wellenform, Frequenz von f0 nach f1, Dauer, Lautstärke, Startversatz
function ton(typ, f0, f1, d, a, ab = 0) {
	const c = TON.ctx, z = ausgang('effekt'), t = c.currentTime + 0.01 + ab, o = c.createOscillator(), g = c.createGain();
	o.type = typ; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + d);
	g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
	o.connect(g); g.connect(z); o.start(t); o.stop(t + d + 0.05); o.onended = () => { try { g.disconnect(); } catch { /* egal */ } };
}
const sicher = f => (...a) => { try { if (bereit()) f(...a); } catch { /* Ton ist nie wichtig genug, um das Spiel zu stören */ } };

export const klang = {
	schritt: sicher(() => stoss(TON.ctx, ausgang('effekt'), TON.ctx.currentTime + 0.01, { f: 380 + Math.random() * 160, q: 1.2, d: 0.07, a: 0.05, art: 'braun' })),
	fertig: sicher(() => { ton('sine', 660, 660, 0.12, 0.12); ton('sine', 990, 990, 0.22, 0.12, 0.11); }),               // Aufgabe erledigt
	glocke: sicher(() => { for (let i = 0; i < 5; i++) { ton('triangle', 1320, 1300, 0.5, 0.16, i * 0.28); ton('sine', 2640, 2600, 0.3, 0.05, i * 0.28); } }), // Treffen
	aus: sicher(() => { bumms(TON.ctx, ausgang('effekt'), TON.ctx.currentTime + 0.01, { f0: 160, f1: 38, d: 0.5, a: 0.45 }); stoss(TON.ctx, ausgang('effekt'), TON.ctx.currentTime + 0.01, { f: 900, q: 0.7, d: 0.25, a: 0.2 }); }), // ausgeschaltet
	sabotage: sicher(() => { for (let i = 0; i < 3; i++) ton('sawtooth', 520, 260, 0.38, 0.1, i * 0.45); }),             // Alarm
	lichtAus: sicher(() => { ton('square', 90, 40, 0.5, 0.12); stoss(TON.ctx, ausgang('effekt'), TON.ctx.currentTime + 0.01, { f: 3000, q: 2, d: 0.08, a: 0.15 }); }),
	repariert: sicher(() => { ton('sine', 440, 440, 0.1, 0.1); ton('sine', 660, 660, 0.1, 0.1, 0.1); ton('sine', 880, 880, 0.25, 0.1, 0.2); }),
	schacht: sicher(() => { stoss(TON.ctx, ausgang('effekt'), TON.ctx.currentTime + 0.01, { f: 500, q: 0.8, d: 0.3, a: 0.2 }); bumms(TON.ctx, ausgang('effekt'), TON.ctx.currentTime + 0.12, { f0: 90, f1: 60, d: 0.15, a: 0.25 }); }),
	stimme: sicher(() => ton('sine', 520, 700, 0.1, 0.08)),
	klick: sicher(() => ton('square', 900, 900, 0.03, 0.04)),
	sieg: sicher(() => { [523, 659, 784, 1047].forEach((f, i) => ton('triangle', f, f, 0.35, 0.13, i * 0.16)); }),
	niederlage: sicher(() => { [392, 330, 262, 196].forEach((f, i) => ton('sawtooth', f, f * 0.97, 0.4, 0.09, i * 0.22)); }),
	rolle: sicher(mw => { if (mw) { ton('sawtooth', 110, 104, 1.2, 0.14); ton('sawtooth', 165, 156, 1.2, 0.08); } else { ton('sine', 392, 392, 0.3, 0.1); ton('sine', 523, 523, 0.6, 0.1, 0.25); } }),
};
