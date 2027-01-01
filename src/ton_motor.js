// Ton: Motorklang je Modell (28.12.2026, Wunsch: „auto sounds bitte realistischer dem modell entsprechend“).
// Statt Dauertönen werden hier einzelne Verbrennungen gerechnet: Jeder Zylinder zündet in seiner Zündfolge, der Druckstoß läuft durch den Auspuff
// (feste Resonanzen), dazu Strömungsrauschen, beim Diesel das Nageln, beim Benziner Ventiltrieb. Daraus entstehen je Motor kurze Schleifen bei mehreren
// Drehzahlen; beim Fahren wird zwischen den zwei nächsten übergeblendet. So wandern die Töne mit der Drehzahl, der Auspuffklang bleibt stehen – wie echt.
// Alles gerechnet, keine Aufnahmen, keine fremden Dateien. Gerechnet wird in kleinen Schritten (eine Schleife je Aufruf), damit nichts ruckelt.
import { klemme, weich, rauschQuelle, filter, pegel, osz, stoss } from './ton_basis.js';

// Anteile der Höchstgeschwindigkeit, bis zu denen ein Gang reicht (letzter Gang: bei Höchsttempo ca. 85 % Drehzahl)
const GAENGE = { 5: [0.19, 0.35, 0.54, 0.77, 1.12], 6: [0.15, 0.27, 0.41, 0.58, 0.79, 1.18], 7: [0.13, 0.22, 0.33, 0.46, 0.62, 0.82, 1.2], 8: [0.11, 0.18, 0.27, 0.37, 0.5, 0.66, 0.86, 1.3] };

// Bauarten. folge = Stärke der Zylinder in Zündreihenfolge (Ungleichheit = Charakter), res = Auspuff [Hz, Güte, Anteil], rau = Strömungsrauschen,
// trieb = Ventiltrieb/Nageln, hart = Verzerrung unter Last, stoss = Länge des Druckstoßes in ms, turbo = Pfeifen, knall = Schubknallen
const BAU = {
	r3: { folge: [1, 0.82, 0.92], leer: 830, max: 6500, res: [[95, 2.2, 0.9], [230, 2, 0.6], [610, 2.5, 0.35], [1450, 2, 0.14]], rau: 0.16, trieb: 0.1, hart: 1, stoss: 2.1, hell: 1.05 },          // 1,0-l-Dreizylinder: rau, „schnatternd“
	r4: { folge: [1, 0.93, 0.98, 0.9], leer: 780, max: 6200, res: [[85, 2, 0.8], [190, 2.2, 0.7], [480, 2.2, 0.3], [1250, 2, 0.1]], rau: 0.13, trieb: 0.07, hart: 1, stoss: 1.9, hell: 1.05, turbo: 0.35 }, // kleiner Turbobenziner: leise, brummig
	r4sport: { folge: [1, 0.86, 0.97, 0.83], leer: 820, max: 6600, res: [[78, 2.2, 1], [165, 2.4, 0.85], [420, 2.4, 0.45], [1100, 2, 0.2]], rau: 0.18, trieb: 0.06, hart: 1.4, stoss: 1.8, hell: 1.05, turbo: 0.5, knall: 0.35 },
	d4: { folge: [1, 0.9, 0.97, 0.88], leer: 790, max: 4700, res: [[72, 2, 1], [150, 2, 0.8], [360, 2, 0.35], [900, 1.8, 0.16]], rau: 0.14, trieb: 0.62, hart: 0.9, stoss: 2.6, hell: 0.8, turbo: 0.55, diesel: true },    // TDI / 320d: tief, nagelt
	drift4: { folge: [1, 0.78, 0.95, 0.74], leer: 980, max: 7400, res: [[92, 2.6, 1], [205, 3, 1], [560, 2.8, 0.7], [1500, 2, 0.4]], rau: 0.34, trieb: 0.05, hart: 2.4, stoss: 1.5, hell: 1.4, turbo: 1, knall: 1 },         // 2,0 l Turbo, offene Anlage
	sauger4: { folge: [1, 0.88, 0.96, 0.85], leer: 1050, max: 8400, res: [[120, 2.4, 0.7], [290, 3, 1], [820, 3, 0.8], [2100, 2.2, 0.45]], rau: 0.3, trieb: 0.1, hart: 1.9, stoss: 1.1, hell: 1.5, knall: 0.6 },             // 1,6 l Hochdrehzahl-Sauger: heiser, kreischt
	r6: { folge: [1, 0.95, 0.98, 0.94, 0.99, 0.93], leer: 850, max: 7200, res: [[88, 2.2, 0.8], [240, 3.2, 1.1], [640, 3, 0.65], [1650, 2.2, 0.3]], rau: 0.24, trieb: 0.05, hart: 1.7, stoss: 1.4, hell: 1.3, turbo: 0.9, knall: 0.9 }, // Reihensechser: seidig, singt
	v8: { folge: [1, 0.72, 0.96, 0.75, 0.98, 0.7, 0.94, 0.76], leer: 880, max: 8000, res: [[105, 2.2, 1], [260, 2.8, 1.1], [700, 3, 0.85], [1900, 2.2, 0.42]], rau: 0.2, trieb: 0.04, hart: 2.2, stoss: 1.2, hell: 1.45, turbo: 0.45, knall: 1 }, // V8 mit flacher Kurbelwelle
	v10: { folge: [1, 0.66, 0.97, 0.68, 0.99, 0.65, 0.96, 0.69, 0.98, 0.67], leer: 950, max: 8600, res: [[130, 2.2, 0.8], [330, 3, 1.1], [900, 3.2, 1], [2500, 2.4, 0.6]], rau: 0.18, trieb: 0.04, hart: 2.3, stoss: 0.9, hell: 1.7, knall: 1 }, // V10-Sauger: hohes Heulen
	// 6,4-l-V8 mit Kreuzwelle (Challenger): Zündfolge 1-8-4-3-6-5-7-2, die Zylinderbänke folgen ungleich aufeinander (L R R L R L L R) – das tiefe Blubbern; holper = unrunder Leerlauf
	hemi: { folge: [1.05, 0.34, 0.42, 1, 0.32, 0.92, 1, 0.38], leer: 660, max: 6400, res: [[36, 1.6, 0.8], [72, 2, 0.9], [125, 2.4, 1.2], [235, 2.2, 0.8], [640, 2.2, 0.26], [1500, 1.8, 0.09]], rau: 0.2, trieb: 0.045, hart: 1.9, stoss: 3, hell: 0.92, knall: 0.75, holper: 0.42 },
	d6: { folge: [1, 0.94, 0.98, 0.92, 0.97, 0.9], leer: 700, max: 4600, res: [[62, 2, 1], [135, 2.2, 0.95], [310, 2.2, 0.45], [820, 1.8, 0.14]], rau: 0.13, trieb: 0.4, hart: 1.05, stoss: 2.5, hell: 0.82, turbo: 0.5, diesel: true },    // 3,0-l-Reihensechszylinder Diesel: tief, rund, nagelt weniger als der Vierzylinder
	// 4,0-l-Biturbo-V8 mit Kreuzwelle im Geländewagen, Auspuff seitlich vor den Hinterrädern: dumpf und blubbernd, dunkler als der Sportwagen-V8
	v8g: { folge: [1.02, 0.5, 0.58, 1, 0.48, 0.94, 1, 0.54], leer: 700, max: 6200, res: [[44, 1.8, 0.9], [88, 2.2, 1], [165, 2.4, 1.05], [340, 2.2, 0.6], [900, 2, 0.22]], rau: 0.2, trieb: 0.04, hart: 1.8, stoss: 2.5, hell: 0.95, turbo: 0.45, knall: 0.8, holper: 0.25 },
	b6: { folge: [1, 0.74, 0.96, 0.76, 0.98, 0.72], leer: 920, max: 8900, res: [[98, 2.4, 0.8], [270, 2.6, 0.9], [780, 3.4, 1.1], [2200, 2.6, 0.55]], rau: 0.36, trieb: 0.13, hart: 2, stoss: 1.1, hell: 1.6, knall: 0.8 },     // Boxer: heiser, metallisch
};

// Motor aus dem Datenblatt (spec.technik.motor); ton = kleiner Unterschied zwischen Wagen mit gleicher Bauart (Auspufflänge, Karosserie)
export function motorProfil(a) {
	const T = a.spec?.technik || {}, m = T.motor || '', drift = /Vierzylinder|Reihensechser/.test(m), gz = +(m.match(/(\d)-Gang/)?.[1] || 6);
	const art = /HEMI/.test(m) ? 'hemi' : /Reihensechszylinder Diesel/.test(m) ? 'd6' : a.istGelaende && /V8/.test(m) ? 'v8g' : a.istSport ? (/V10/.test(m) ? 'v10' : /V8/.test(m) ? 'v8' : 'b6')
		: drift ? (/Reihensechser/.test(m) ? 'r6' : /Sauger/.test(m) ? 'sauger4' : 'drift4')
		: /TDI|\d{3}d\b/.test(m) ? 'd4' : /1\.0 MPI/.test(m) ? 'r3' : (T.kw || 0) >= 165 ? 'r4sport' : 'r4';
	let h = 0; for (const c of (a.spec?.modell || '') + (a.spec?.name || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
	const laut = a.istSport || art === 'hemi' || art === 'v8g' ? 0.2 : drift ? 0.185 : art === 'r4sport' ? 0.16 : 0.15; // so laut wie die Fassung davor
	return { ...BAU[art], bau: art, ton: 0.94 + (h % 13) / 100, gang: T.gaenge || GAENGE[gz] || GAENGE[6], dkg: /DKG|DSG|tronic|automatik/.test(m), vmax: (T.vmax || 200) / 3.6, pegel: laut, reichweite: a.istSport || art === 'hemi' ? 150 : drift ? 140 : 110 };
}

// ---------- Schleifen rechnen ----------
const zufall = s => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
// eine nahtlose Schleife bei Drehzahl rpm: ganze Arbeitsspiele (2 Umdrehungen), ca. 1 Sekunde
export function rechneSchleife(p, rpm, sr) {
	const spiel = 120 / rpm, zahl = Math.max(4, Math.round(1.05 / spiel)), n = Math.round(zahl * spiel * sr), z = p.folge.length, L = zahl * z;
	const imp = new Float32Array(n), rausch = new Float32Array(n), klick = new Float32Array(n), r = zufall(Math.round(rpm) * 7919 + z * 31);
	const td = Math.min(p.stoss / 1000, spiel / z * 0.42) * sr, an = 0.00025 * sr, spanne = Math.min(n - 1, Math.ceil(td * 7));
	const kd = (p.diesel ? 0.0011 : 0.0006) * sr, kl = Math.ceil(kd * 6), leise = p.diesel ? 1.15 - 0.55 * klemme((rpm - 800) / 3500, 0, 1) : 0.6;
	for (let k = 0; k < L; k++) {
		const ort = (k + (r() - 0.5) * 0.012) / L * n, st = p.folge[k % z] * (1 + (r() - 0.5) * (p.holper ? 0.14 + p.holper * klemme(1.6 - rpm / p.leer * 0.8, 0, 1) : 0.14)), i0 = Math.floor(ort) + n;
		for (let i = 0; i < spanne; i++) { const e = (1 - Math.exp(-i / an)) * Math.exp(-i / td) * st, j = (i0 + i) % n; imp[j] += e; rausch[j] += e; }
		const kv = st * (0.7 + r() * 0.6) * leise; for (let i = 0; i < kl; i++) klick[(i0 - Math.floor(td * 0.3) + i + n) % n] += Math.exp(-i / kd) * kv;
	}
	for (let i = 0; i < n; i++) { rausch[i] *= (r() * 2 - 1); klick[i] *= (r() * 2 - 1); }
	const aus = new Float32Array(n);
	// Bandpass (zwei Pole) im Kreis: zweimal durchlaufen, damit Anfang und Ende zusammenpassen
	const band = (ein, f, q, g, ziel) => {
		const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
		for (let d = 0; d < 2; d++) for (let i = 0; i < n; i++) { const x = ein[i], y = b * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; if (d) ziel[i] += y * g; }
	};
	let m = 0; for (let i = 0; i < n; i++) m += imp[i]; m /= n;
	for (let i = 0; i < n; i++) aus[i] = (imp[i] - m) * 0.42; // direkter Druckstoß
	for (const [f, q, g] of p.res) band(imp, f * p.ton, q, g * 1.5, aus);
	band(rausch, 900 * p.ton, 0.7, p.rau * 2.2, aus); band(rausch, 2600 * p.ton, 0.8, p.rau * 1.5, aus);
	band(klick, p.diesel ? 1700 : 3400, p.diesel ? 1.4 : 1.2, p.trieb * 2.2, aus); if (p.diesel) band(klick, 3300, 1.8, p.trieb * 1.3, aus);
	let e = 0; for (let i = 0; i < n; i++) e += aus[i] * aus[i]; const k = 0.24 / Math.sqrt(e / n || 1);
	for (let i = 0; i < n; i++) aus[i] *= k;
	return { d: aus, zahl };
}
const baenke = new WeakMap(); // je AudioContext: Motor → Schleifen (einmal gerechnet, für alle Wagen gleicher Art)
function bank(ctx, p, leicht) {
	let m = baenke.get(ctx); if (!m) baenke.set(ctx, m = new Map());
	const k = p.bau + p.ton.toFixed(2) + (leicht ? 'l' : ''); let b = m.get(k);
	if (!b) { const N = leicht ? 4 : 6, stufen = Array.from({ length: N }, (_, i) => p.leer * Math.pow(p.max * 0.97 / p.leer, i / (N - 1))); m.set(k, b = { stufen, puffer: [], fertig: false }); }
	return b;
}
function bankSchritt(ctx, b, p, leicht) {
	const i = b.puffer.length, sr = leicht ? 22050 : Math.min(48000, ctx.sampleRate), { d, zahl } = rechneSchleife(p, b.stufen[i], sr), buf = ctx.createBuffer(1, d.length, sr);
	buf.getChannelData(0).set(d); b.puffer.push({ buf, takt: zahl / (d.length / sr) }); // takt = Arbeitsspiele je Sekunde bei Abspielrate 1
	b.fertig = b.puffer.length === b.stufen.length;
}

const kurven = new Map();
function kurve(h) { const k = h.toFixed(1); if (!kurven.has(k)) kurven.set(k, Float32Array.from({ length: 1024 }, (_, i) => { const x = i / 511.5 - 1; return Math.tanh(h * x + 0.12 * h * x * x) / Math.tanh(h); })); return kurven.get(k); }

// ---------- Verbrenner ----------
export class Verbrenner {
	constructor(ctx, bus, p, eigen, leicht = false) {
		Object.assign(this, { ctx, bus, p, eigen, leicht, rpm: p.leer, gang: 0, gasS: 0, gasL: 0, vAlt: 0, schaltT: 0, schaltLast: 0, spitze: 0, lade: 0, zeit: Math.random() * 10, quellen: null });
		this.b = bank(ctx, p, leicht);
		this.mix = pegel(ctx, 1); this.vor = pegel(ctx, 0.6); this.sh = ctx.createWaveShaper(); this.sh.curve = kurve(1 + p.hart); this.nach = pegel(ctx, 1);
		this.lp = filter(ctx, 'lowpass', 900, 0.6); this.lp2 = filter(ctx, 'lowpass', 2400, 0.5); this.hp = filter(ctx, 'highpass', 38, 0.7); this.out = pegel(ctx, 0);
		this.mix.connect(this.vor); this.vor.connect(this.sh); this.sh.connect(this.nach); this.nach.connect(this.lp); this.lp.connect(this.lp2); this.lp2.connect(this.hp); this.hp.connect(this.out); this.out.connect(bus);
		// Ansaugen: Rauschen, das mit Last und Drehzahl kommt
		this.rq = rauschQuelle(ctx, 'weiss'); this.rf = filter(ctx, 'bandpass', 600, 0.8); this.rg = pegel(ctx, 0); this.rq.connect(this.rf); this.rf.connect(this.rg); this.rg.connect(bus);
		this.teile = [this.rq]; this.knoten = [this.mix, this.vor, this.sh, this.nach, this.lp, this.lp2, this.hp, this.out, this.rf, this.rg];
		if (p.turbo && eigen) { this.to = osz(ctx, 'sine', 5000); this.tg = pegel(ctx, 0); this.to.connect(this.tg); this.tg.connect(bus); this.teile.push(this.to); this.knoten.push(this.tg); }
	}
	starte() { // alle Schleifen gemeinsam starten: gleiche Lage im Arbeitsspiel, sonst löschen sie sich beim Überblenden aus
		const c = this.ctx, t = c.currentTime + 0.02;
		this.quellen = this.b.puffer.map(({ buf, takt }) => { const s = c.createBufferSource(), g = pegel(c, 0); s.buffer = buf; s.loop = true; s.playbackRate.value = this.rpm / 120 / takt; s.connect(g); g.connect(this.mix); s.start(t); this.teile.push(s); this.knoten.push(g); return { s, g, takt }; });
	}
	update(dt, z) {
		const p = this.p, c = this.ctx, v = Math.abs(z.v), t = c.currentTime, W = p.max;
		if (!this.b.fertig) bankSchritt(c, this.b, p, this.leicht);
		if (this.b.fertig && !this.quellen) this.starte();
		let gas = z.gas;
		if (gas === undefined) { const b = (v - this.vAlt) / Math.max(dt, 0.001); gas = klemme(b / 3 + (v > 1 ? 0.18 : 0), 0, 1); } // fremdes Auto: Gas aus der Beschleunigung schätzen
		this.vAlt = v; this.zeit += dt;
		this.gasS += (gas - this.gasS) * Math.min(1, dt * (gas > this.gasS ? 10 : 6)); this.gasL += (gas - this.gasL) * Math.min(1, dt * (gas > this.gasL ? 3 : 0.7));
		// Gang: hoch ab einer Drehzahl, die vom Gas abhängt (Vollgas fast bis zum Begrenzer), runter erst deutlich darunter (kein Hin und Her)
		const F = p.gang, top = g => p.vmax * F[g], grenze = (p.diesel ? 0.44 : 0.36) + (p.diesel ? 0.46 : 0.58) * Math.pow(this.gasL, 1.3);
		this.schaltT -= dt; this.schaltLast = Math.max(0, this.schaltLast - dt);
		if (z.gang !== undefined) { if (z.gang !== this.gang) { this.gang = z.gang; this.schaltLast = 0.25; } } // eigenes Auto mit gerechnetem Getriebe
		else if (this.schaltT <= 0) {
			let g = this.gang; while (g < F.length - 1 && v > top(g) * grenze) g++; while (g > 0 && v < top(g - 1) * grenze * 0.72) g--;
			if (g !== this.gang) { const hoch = g > this.gang; this.gang = g; this.schaltT = p.dkg ? 0.3 : 0.5; this.schaltLast = p.dkg ? 0.07 : 0.22; if (hoch && this.gasS > 0.55) this.schaltTon(t); }
		}
		// Drehzahl fest am Rad; beim Anfahren schleift die Kupplung
		const rad = W * Math.min(1.02, v / top(this.gang)), kup = 1 - weich(1.5, 7, v);
		const ziel = z.rpm ? Math.min(W, z.rpm) : Math.min(W, Math.max(p.leer, rad, p.leer + this.gasS * W * (p.diesel ? 0.35 : 0.42) * kup));
		this.rpm += (ziel - this.rpm) * (1 - Math.exp(-dt * (ziel > this.rpm ? (this.gasS > 0.3 ? 9 : 6) : 5) * (z.rpm ? 2 : 1)));
		const rN = klemme((this.rpm - p.leer) / (W - p.leer), 0, 1), last = this.gasS * (this.schaltLast > 0 ? 0.15 : 1), ruhig = 1 - weich(0.02, 0.15, rN);
		const r = this.rpm * (1 + ruhig * 0.012 * (Math.sin(this.zeit * 5.1) + Math.sin(this.zeit * 8.3 + 1))); // Leerlauf atmet leicht
		if (this.quellen) {
			const S = this.b.stufen, N = S.length; let k = 0; while (k < N - 2 && r > S[k + 1]) k++;
			const f = klemme(Math.log(r / S[k]) / Math.log(S[k + 1] / S[k]), 0, 1);
			this.quellen.forEach((q, i) => { q.s.playbackRate.setTargetAtTime(r / 120 / q.takt, t, 0.03); q.g.gain.setTargetAtTime(i === k ? 1 - f : i === k + 1 ? f : 0, t, 0.03); });
		}
		// Last: mehr Druck und Verzerrung, Klappe auf; ohne Gas dumpf
		this.vor.gain.setTargetAtTime(0.4 + 0.75 * last + 0.25 * rN, t, 0.04); this.nach.gain.setTargetAtTime(1 / (0.72 + 0.5 * last + 0.2 * rN), t, 0.04);
		const auf = (420 + 1100 * rN + (900 + 3200 * rN) * last) * p.hell; this.lp.frequency.setTargetAtTime(Math.min(9000, auf + (p.diesel ? 1500 * (1 - 0.6 * rN) : 0)), t, 0.04); this.lp2.frequency.setTargetAtTime(Math.min(14000, auf * 2.6 + (p.diesel ? 2500 : 600)), t, 0.04);
		this.out.gain.setTargetAtTime(p.pegel * (0.42 + 0.58 * last) * (0.5 + 0.5 * rN) * 2.1, t, 0.05);
		this.rf.frequency.setTargetAtTime(350 + this.rpm * 0.16, t, 0.05); this.rg.gain.setTargetAtTime(p.pegel * (0.015 + 0.2 * last * rN * (0.6 + p.rau)), t, 0.05);
		if (p.turbo) { // Lader: läuft träge hoch, pfeift leise; geht das Gas weg, bläst er ab
			const soll = last * weich(0.12, 0.45, rN); this.lade += (soll - this.lade) * Math.min(1, dt * (soll > this.lade ? 2.2 : 5));
			if (this.tg) { this.to.frequency.setTargetAtTime(2600 + 5200 * this.lade + 900 * rN, t, 0.08); this.tg.gain.setTargetAtTime(p.pegel * 0.035 * p.turbo * this.lade * this.lade, t, 0.08); }
			if (this.ladeMax > 0.55 && gas < 0.15 && this.eigen && !p.diesel) { stoss(c, this.bus, t, { f: 2300, q: 0.8, d: 0.12 + 0.16 * p.turbo, a: 0.13 * p.turbo * p.pegel / 0.2 }); this.ladeMax = 0; }
			this.ladeMax = gas < 0.15 ? 0 : Math.max(this.lade, (this.ladeMax || 0) * (1 - dt));
		}
		if (p.knall) { // Schubknallen beim Gaswegnehmen aus hoher Drehzahl
			this.spitze = Math.max(this.spitze * Math.max(0, 1 - dt * 0.8), this.gasS);
			if (this.spitze > 0.6 && this.gasS < 0.2 && rN > 0.4) { this.spitze = 0; for (let i = 0, s = t + 0.05; i < Math.round((2 + Math.random() * 4) * p.knall); i++, s += 0.05 + Math.random() * 0.16) this.knalle(s, 0.6 + Math.random() * 0.5); }
		}
	}
	knalle(s, a) { const k = this.p.pegel * this.p.knall * a; stoss(this.ctx, this.bus, s, { f: 170 * this.p.ton, q: 1.1, d: 0.07, a: 2 * k }); stoss(this.ctx, this.bus, s, { f: 1300, q: 0.7, d: 0.025, a: 0.8 * k }); }
	schaltTon(t) { if (this.p.knall && this.p.dkg) this.knalle(t + 0.03, 0.8); }
}
