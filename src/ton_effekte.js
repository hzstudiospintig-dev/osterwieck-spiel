// Ton: Einzelgeräusche. Schritte je Untergrund, Sprung, Landung (zu Fuß und im Fahrzeug), Töne im Rennen.
// Alles entsteht erst im Moment des Geräuschs aus kurzem Rauschen bzw. Sinus und löscht sich danach selbst.
import { klemme, stoss, bumms } from './ton_basis.js';

// Schritt je Belag-Code (untergrund.js): f/q = Klang des Aufsetzens, d = Dauer, g = Lautstärke, k = Zahl der Körner (Knirschen), thud = tiefer Anteil, tief = Tiefpass statt Bandpass
const SCHRITT = [
	{ f: 700, q: 0.6, d: 0.09, g: 0.12, k: 1, thud: 0.5, tief: true },     // 0 Gelände
	{ f: 1700, q: 1.1, d: 0.05, g: 0.3, k: 1, thud: 0.6 },                 // 1 Asphalt
	{ f: 1300, q: 1.6, d: 0.06, g: 0.34, k: 2, thud: 0.7 },                // 2 Kopfstein
	{ f: 2100, q: 1.1, d: 0.045, g: 0.3, k: 1, thud: 0.55 },               // 3 Platten
	{ f: 3200, q: 0.8, d: 0.03, g: 0.2, k: 4, thud: 0.3 },                 // 4 Schotter
	{ f: 1000, q: 0.7, d: 0.05, g: 0.18, k: 2, thud: 0.5 },                // 5 Feldweg
	{ f: 1900, q: 1.1, d: 0.05, g: 0.28, k: 1, thud: 0.6 },                // 6 Plattenweg
	{ f: 650, q: 0.5, d: 0.1, g: 0.12, k: 1, thud: 0.4, tief: true },      // 7 Wiese
	{ f: 520, q: 0.5, d: 0.1, g: 0.2, k: 2, thud: 0.6, tief: true },       // 8 Acker
	{ f: 700, q: 0.5, d: 0.09, g: 0.14, k: 1, thud: 0.45, tief: true },    // 9 Grasweg
];
let fuss = 0;

// g = Gesamtlautstärke (Entfernung), pan = Stereo-Lage
export function schrittKlang(ctx, ziel, belag, rennt, g = 1, pan = 0) {
	const S = SCHRITT[belag] || SCHRITT[1], t = ctx.currentTime + 0.005;
	let aus = ziel, p = null;
	if (pan && ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = klemme(pan, -1, 1); p.connect(ziel); aus = p; setTimeout(() => { try { p.disconnect(); } catch { /* egal */ } }, 600); }
	fuss ^= 1;
	const lauf = rennt ? 1.5 : 1, ton = (0.85 + Math.random() * 0.3) * (fuss ? 1.06 : 0.94);
	for (let i = 0; i < S.k; i++) {
		stoss(ctx, aus, t + i * (S.k > 2 ? 0.028 : 0.014) * Math.random() * 2, { f: S.f * ton * (0.8 + Math.random() * 0.4), q: S.q, d: S.d * (rennt ? 0.8 : 1), a: S.g * lauf * g / Math.sqrt(S.k) * (0.8 + Math.random() * 0.4), typ: S.tief ? 'lowpass' : 'bandpass' });
	}
	bumms(ctx, aus, t, { f0: 150 * ton, f1: 55, d: 0.07, a: 0.22 * S.thud * lauf * g });
}

// Absprung: kurzes Rascheln der Kleidung und ein Abstoßen
export function sprungKlang(ctx, ziel, belag) {
	const t = ctx.currentTime + 0.005;
	stoss(ctx, ziel, t, { f: 1100, q: 0.5, d: 0.16, a: 0.07, typ: 'bandpass' });
	bumms(ctx, ziel, t, { f0: 130, f1: 60, d: 0.08, a: 0.15 });
	if (belag === 4) stoss(ctx, ziel, t, { f: 3000, q: 0.8, d: 0.05, a: 0.1 });
}
// Landung zu Fuß: s = 0 … 1 (Aufprallstärke)
export function landungKlang(ctx, ziel, s, belag) {
	const t = ctx.currentTime + 0.005, w = 0.25 + 0.75 * klemme(s, 0, 1);
	bumms(ctx, ziel, t, { f0: 120, f1: 42, d: 0.17, a: 0.4 * w });
	const S = SCHRITT[belag] || SCHRITT[1];
	stoss(ctx, ziel, t, { f: S.f, q: S.q, d: S.d * 1.6, a: S.g * 1.5 * w, typ: S.tief ? 'lowpass' : 'bandpass' });
	stoss(ctx, ziel, t + 0.01, { f: 800, q: 0.5, d: 0.18, a: 0.08 * w });
}
// Landung mit dem Fahrzeug nach einem Sprung: Federn schlagen durch
export function fahrzeugLandung(ctx, ziel, s) {
	const t = ctx.currentTime + 0.005, w = 0.3 + 0.7 * klemme(s, 0, 1);
	bumms(ctx, ziel, t, { f0: 95, f1: 34, d: 0.3, a: 0.42 * w });
	stoss(ctx, ziel, t, { f: 450, q: 0.6, d: 0.22, a: 0.35 * w, typ: 'lowpass' });
	stoss(ctx, ziel, t + 0.02, { f: 1800, q: 0.7, d: 0.1, a: 0.12 * w });
}

// Durch einen Busch oder eine Hecke fahren: kurzes Rascheln (Rauschen, hell und kurz), s = 0 … 1 (Tempo)
export function strauchKlang(ctx, ziel, s) {
	const t = ctx.currentTime + 0.005, w = 0.3 + 0.7 * klemme(s, 0, 1);
	for (let i = 0; i < 4; i++) stoss(ctx, ziel, t + i * 0.045 * (0.6 + Math.random() * 0.8), { f: 2600 + Math.random() * 2200, q: 0.7, d: 0.09, a: 0.12 * w, typ: 'bandpass' });
	stoss(ctx, ziel, t, { f: 900, q: 0.5, d: 0.22, a: 0.1 * w, typ: 'lowpass' });
}

// ---------- Rennen ----------
function piep(ctx, ziel, f, t, d, a, typ = 'sine') {
	for (const [m, w, ty] of [[1, 1, typ], [2, 0.25, 'sine']]) {
		const o = ctx.createOscillator(), g = ctx.createGain(); o.type = ty; o.frequency.value = f * m;
		g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a * w, t + 0.006); g.gain.setValueAtTime(a * w, t + Math.max(0.01, d * 0.5)); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
		o.connect(g); g.connect(ziel); o.start(t); o.stop(t + d + 0.03); o.onended = () => { try { g.disconnect(); } catch { /* egal */ } };
	}
}
// art: 'zaehl' (3, 2, 1) · 'los' · 'cp' (Checkpoint) · 'runde' · 'ziel'
export function rennenKlang(ctx, ziel, art) {
	const t = ctx.currentTime + 0.01;
	if (art === 'zaehl') piep(ctx, ziel, 880, t, 0.2, 0.26, 'triangle');
	else if (art === 'los') { piep(ctx, ziel, 1760, t, 0.65, 0.3, 'triangle'); piep(ctx, ziel, 2637, t, 0.5, 0.1); }
	else if (art === 'cp') { piep(ctx, ziel, 1175, t, 0.14, 0.24); piep(ctx, ziel, 1568, t + 0.09, 0.22, 0.24); }
	else if (art === 'runde') [1047, 1319, 1568].forEach((f, i) => piep(ctx, ziel, f, t + i * 0.09, 0.22, 0.24));
	else if (art === 'ziel') {
		[784, 988, 1175, 1568].forEach((f, i) => piep(ctx, ziel, f, t + i * 0.11, 0.3, 0.24, 'triangle'));
		[784, 988, 1175, 1568].forEach(f => piep(ctx, ziel, f, t + 0.5, 1.1, 0.1));
	}
}
