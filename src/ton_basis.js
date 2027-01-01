// Ton (Geräuschkulisse, 08.12.2026) – gemeinsame Helfer: Rauschpuffer, Rechenhilfen, Aufräumen.
// Alles wird per Web Audio synthetisiert, es wird nichts geladen. Die Teile: ton.js (Steuerung), ton_fahrzeug.js (Motoren, Reifen),
// ton_umwelt.js (Wind, Stadt, Vögel, Grillen), ton_effekte.js (Schritte, Landungen, Rennen-Töne).
export const klemme = (v, a, b) => (v < a ? a : v > b ? b : v);
// weicher Übergang 0 → 1 zwischen a und b
export const weich = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const puffer = new WeakMap();
// 2,5 Sekunden Rauschen, nahtlos wiederholbar. art: 'weiss' | 'braun' (tief, grollend) | 'rosa'. Pro AudioContext nur einmal gebaut.
export function rauschPuffer(ctx, art = 'weiss') {
	let m = puffer.get(ctx); if (!m) { m = {}; puffer.set(ctx, m); }
	if (m[art]) return m[art];
	const n = Math.floor(ctx.sampleRate * 2.5), xf = 2048, roh = new Float32Array(n + xf);
	let l = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
	for (let i = 0; i < roh.length; i++) {
		const w = Math.random() * 2 - 1;
		if (art === 'braun') { l = (l + 0.02 * w) / 1.02; roh[i] = l * 3.5; }
		else if (art === 'rosa') {
			b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
			b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; roh[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
		} else roh[i] = w;
	}
	const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
	let spitze = 0;
	for (let i = 0; i < n; i++) { d[i] = i < xf ? roh[i] * (i / xf) + roh[n + i] * (1 - i / xf) : roh[i]; spitze = Math.max(spitze, Math.abs(d[i])); }
	const f = 0.9 / (spitze || 1); for (let i = 0; i < n; i++) d[i] *= f;
	m[art] = buf; return buf;
}
// Endlos laufende Rauschquelle (startet an zufälliger Stelle, damit zwei Quellen nicht gleich klingen)
export function rauschQuelle(ctx, art = 'weiss') {
	const s = ctx.createBufferSource(); s.buffer = rauschPuffer(ctx, art); s.loop = true; s.start(0, Math.random() * 2); return s;
}
export function filter(ctx, typ, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = typ; b.frequency.value = f; b.Q.value = q; return b; }
export function pegel(ctx, v = 0) { const g = ctx.createGain(); g.gain.value = v; return g; }
export function osz(ctx, typ, f, start = true) { const o = ctx.createOscillator(); o.type = typ; o.frequency.value = f; if (start) o.start(); return o; }
// Parameter weich auf einen Zielwert ziehen (kein Knacksen); tc = Zeitkonstante in Sekunden
export function ziehe(ctx, param, wert, tc = 0.05) { param.setTargetAtTime(wert, ctx.currentTime, tc); }
// Quellen anhalten und Knoten abtrennen, kurz nachdem ausgeblendet wurde
export function raeumeAuf(ctx, quellen, knoten, nach = 0.35) {
	const t = ctx.currentTime + nach;
	for (const q of quellen) { try { q.stop(t); } catch { /* war schon gestoppt */ } }
	setTimeout(() => { for (const k of [...quellen, ...knoten]) { try { k.disconnect(); } catch { /* egal */ } } }, (nach + 0.2) * 1000);
}
// Kurzer Rausch-Impuls mit Hüllkurve: fertig verschaltet und selbstlöschend. f/q = Bandpass, d = Dauer, a = Lautstärke.
export function stoss(ctx, ziel, t, { f = 1500, q = 1, d = 0.06, a = 0.2, typ = 'bandpass', art = 'weiss' } = {}) {
	const s = ctx.createBufferSource(), fi = filter(ctx, typ, f, q), g = ctx.createGain();
	s.buffer = rauschPuffer(ctx, art);
	g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
	s.connect(fi); fi.connect(g); g.connect(ziel);
	s.start(t, Math.random() * 2); s.stop(t + d + 0.03);
	s.onended = () => { try { g.disconnect(); fi.disconnect(); } catch { /* egal */ } };
	return g;
}
// Dumpfer Schlag: Sinus fällt von f0 auf f1
export function bumms(ctx, ziel, t, { f0 = 120, f1 = 50, d = 0.12, a = 0.3 } = {}) {
	const o = ctx.createOscillator(), g = ctx.createGain();
	o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
	g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
	o.connect(g); g.connect(ziel); o.start(t); o.stop(t + d + 0.03);
	o.onended = () => { try { g.disconnect(); } catch { /* egal */ } };
}
