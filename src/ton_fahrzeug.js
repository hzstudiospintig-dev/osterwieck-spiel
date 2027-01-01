// Ton: Fahrzeuggeräusche (synthetisiert). Motor je Art (Verbrenner je Modell in ton_motor.js, E-Motocross, Hubschrauber, Propeller) und Reifen
// (Quietschen/Schlittern, Rollgeräusch je Untergrund, Fahrtwind). Eine FahrzeugStimme gehört zu einem Fahrzeug; ton.js legt höchstens
// wenige an: das eigene (laut, alles) und die nächsten fremden (leiser, mit Entfernung und Stereo-Lage, nur Motor und Quietschen).
import { klemme, weich, rauschQuelle, filter, pegel, osz, raeumeAuf } from './ton_basis.js';
import { Verbrenner, motorProfil } from './ton_motor.js';
import { BELAG } from './fahrzeuge/untergrund.js';

// Motorprofil aus dem Datenblatt des Fahrzeugs (spec.technik.motor)
const profile = new WeakMap();
// Tuning hörbar machen: Sportauspuff lauter und heller, mit Schubknallen; mehr Aufladung pfeift. Gerechnet vom Klang ab Werk aus (Driftwagen haben ihren Auspuff schon).
function tuneProfil(p, a) {
	if (p.art !== 'auto' || p.tuText === a.tuningText) return p;
	const w = p.werk ||= { pegel: p.pegel, hell: p.hell, knall: p.knall, turbo: p.turbo }, t = a.tuning || {}, ap = t.ap && t.ap !== a.werksTuning?.ap ? t.ap : 0;
	p.tuText = a.tuningText; p.pegel = w.pegel * (ap ? ap === 1 || ap === 5 ? 1.14 : 1.24 : 1); p.hell = w.hell * (ap ? 1.12 : 1);
	p.knall = ap && !p.diesel ? Math.min(1, (w.knall || 0) + 0.25) : w.knall; p.turbo = t.tb ? Math.max(w.turbo || 0, 0.9) : w.turbo;
	return p;
}
export function profilVon(a) { let p = profile.get(a); if (!p) profile.set(a, p = baueProfil(a)); return tuneProfil(p, a); }
function baueProfil(a) {
	if (a.istFlugzeug) return a.flug?.invers ? { art: 'prop', pegel: 0.55, reichweite: 520, hell: 1.25, zyl: 4 } : { art: 'prop', pegel: 0.5, reichweite: 440, hell: 0.85, zyl: 4 }; // Pfeil P1 heller und kräftiger, Lerche tiefer und ruhiger
	if (a.istHeli) return a.spec?.schnell ? { art: 'heli', pegel: 0.68, reichweite: 520, hell: 1.35, blatt: 1.18 } : { art: 'heli', pegel: 0.6, reichweite: 420, hell: 1, blatt: 1 }; // Falke FX: kräftiger, heller, schneller schlagende Blätter
	if (a.istMoto) return { art: 'moto', pegel: 0.32, reichweite: 90 };
	return { art: 'auto', ...motorProfil(a) }; // Zylinder, Zündfolge, Auspuff je Modell: ton_motor.js
}

let kurveCache = null;
const kurve = () => kurveCache || (kurveCache = Float32Array.from({ length: 512 }, (_, i) => Math.tanh(2.2 * (i / 255.5 - 1))));

// ---------- E-Motocross: Elektro-Surren ----------
class Elektro {
	constructor(ctx, bus, p) {
		this.ctx = ctx; this.p = p; this.gasS = 0;
		this.o = [osz(ctx, 'sawtooth', 120), osz(ctx, 'triangle', 240), osz(ctx, 'sine', 361)];
		this.gew = [pegel(ctx, 0.3), pegel(ctx, 0.25), pegel(ctx, 0.18)];
		this.lp = filter(ctx, 'lowpass', 1800, 0.9); this.out = pegel(ctx, 0);
		this.o.forEach((o, i) => { o.connect(this.gew[i]); this.gew[i].connect(this.lp); });
		this.lp.connect(this.out); this.out.connect(bus);
		this.rq = rauschQuelle(ctx, 'weiss'); this.rf = filter(ctx, 'bandpass', 1500, 1.2); this.rg = pegel(ctx, 0);
		this.rq.connect(this.rf); this.rf.connect(this.rg); this.rg.connect(bus);
		this.teile = [...this.o, this.rq]; this.knoten = [...this.gew, this.lp, this.out, this.rf, this.rg];
	}
	update(dt, z) {
		const c = this.ctx, t = c.currentTime, v = Math.abs(z.v), p = this.p;
		let gas = z.gas; if (gas === undefined) gas = v > 1 ? 0.3 : 0;
		this.gasS += (gas - this.gasS) * Math.min(1, dt * 8);
		const f = 95 + v * 44 + this.gasS * 90;
		this.o[0].frequency.setTargetAtTime(f, t, 0.03); this.o[1].frequency.setTargetAtTime(f * 2, t, 0.03); this.o[2].frequency.setTargetAtTime(f * 3.01, t, 0.03);
		this.lp.frequency.setTargetAtTime(900 + f * 1.8 + this.gasS * 900, t, 0.04);
		this.out.gain.setTargetAtTime(p.pegel * (0.07 + 0.93 * weich(0.2, 8, v) * (0.4 + 0.6 * this.gasS)), t, 0.05);
		this.rf.frequency.setTargetAtTime(900 + v * 45, t, 0.05);
		this.rg.gain.setTargetAtTime(p.pegel * 0.18 * weich(1, 25, v), t, 0.05);
	}
}

// ---------- Hubschrauber: Rotor-Wummern ----------
class Rotor {
	constructor(ctx, bus, p, eigen) {
		this.ctx = ctx; this.p = p; this.eigen = eigen;
		this.bq = rauschQuelle(ctx, 'braun'); this.wq = rauschQuelle(ctx, 'weiss');
		this.lp = filter(ctx, 'lowpass', 300, 0.8); this.tr = pegel(ctx, 0.5);
		this.kf = filter(ctx, 'bandpass', 1100, 1.1); this.kt = pegel(ctx, 0.5);
		this.lfo = osz(ctx, 'sine', 12); this.lk = pegel(ctx, 0.4); this.lk2 = pegel(ctx, 0.4);
		this.lfo.connect(this.lk); this.lk.connect(this.tr.gain); this.lfo.connect(this.lk2); this.lk2.connect(this.kt.gain);
		this.out = pegel(ctx, 0); this.gk = pegel(ctx, 0.3);
		this.bq.connect(this.lp); this.lp.connect(this.tr); this.tr.connect(this.out);
		this.wq.connect(this.kf); this.kf.connect(this.kt); this.kt.connect(this.gk); this.gk.connect(this.out);
		// Turbinenpfeifen und Luftrauschen
		this.tu = osz(ctx, 'sawtooth', 2000); this.tf = filter(ctx, 'bandpass', 2000, 7); this.tg = pegel(ctx, 0);
		this.tu.connect(this.tf); this.tf.connect(this.tg); this.tg.connect(this.out);
		this.rf = filter(ctx, 'bandpass', 900, 0.7); this.rg = pegel(ctx, 0); this.wq.connect(this.rf); this.rf.connect(this.rg); this.rg.connect(this.out);
		this.out.connect(bus);
		this.teile = [this.bq, this.wq, this.lfo, this.tu]; this.knoten = [this.lp, this.tr, this.kf, this.kt, this.lk, this.lk2, this.out, this.gk, this.tf, this.tg, this.rf, this.rg];
	}
	update(dt, z) {
		const c = this.ctx, t = c.currentTime, p = this.p, ro = klemme(z.rotor ?? 1, 0, 1), v = Math.abs(z.v);
		const last = z.gas ?? 0.4, sp = weich(3, 60, v);
		const tiefe = 0.5 + 0.35 * sp + 0.1 * last;                // je schneller, desto härter das Wummern
		this.lfo.frequency.setTargetAtTime(Math.max(0.6, 13.2 * (p.blatt || 1) * ro), t, 0.1);
		this.lk.gain.setTargetAtTime(0.5 * tiefe, t, 0.1); this.lk2.gain.setTargetAtTime(0.5 * tiefe, t, 0.1);
		this.lp.frequency.setTargetAtTime((210 + 200 * sp + 140 * last) * (p.hell || 1), t, 0.1);
		this.gk.gain.setTargetAtTime(0.25 + 0.4 * sp, t, 0.1);
		this.out.gain.setTargetAtTime(p.pegel * Math.pow(ro, 1.6) * (0.55 + 0.25 * last + 0.2 * sp), t, 0.1);
		this.tu.frequency.setTargetAtTime((1500 + 1100 * ro) * (p.hell || 1), t, 0.1); this.tf.frequency.setTargetAtTime((1500 + 1100 * ro) * (p.hell || 1), t, 0.1);
		this.tg.gain.setTargetAtTime(0.05 * ro * ro, t, 0.1);
		this.rg.gain.setTargetAtTime(0.12 * sp * ro, t, 0.1);
	}
}

// ---------- Flugzeug: Kolbenmotor mit Propeller (14.12.2026) ----------
// Zündfolge = Grundton (je nach Drehzahl ca. 40–110 Hz) mit Obertönen, dazu das „Blattschlagen“ des Propellers (Pegel schwankt mit der Blattfrequenz),
// Luftrauschen und Fahrtwind mit dem Tempo. z.rotor = Drehzahl 0..1 (Leerlauf 0,25), z.gas = Schub 0..1.
class Propeller {
	constructor(ctx, bus, p) {
		this.ctx = ctx; this.p = p;
		this.o = [osz(ctx, 'sawtooth', 50), osz(ctx, 'square', 25), osz(ctx, 'sawtooth', 100.6)];
		this.fr = [1, 0.5, 2.01];
		const gew = [0.5, 0.3, 0.18];
		this.mix = pegel(ctx, 1);
		this.o.forEach((o, i) => { const k = pegel(ctx, gew[i]); o.connect(k); k.connect(this.mix); });
		const sh = ctx.createWaveShaper(); sh.curve = kurve();
		this.lp = filter(ctx, 'lowpass', 900, 0.9); this.out = pegel(ctx, 0);
		this.mix.connect(sh); sh.connect(this.lp); this.lp.connect(this.out); this.out.connect(bus);
		// Blattschlagen: Rauschen im Takt der Blätter
		this.wq = rauschQuelle(ctx, 'weiss'); this.bf = filter(ctx, 'bandpass', 700, 0.8); this.bg = pegel(ctx, 0.5); this.bk = pegel(ctx, 0.5);
		this.lfo = osz(ctx, 'sine', 40); this.lk = pegel(ctx, 0.5); this.lfo.connect(this.lk); this.lk.connect(this.bg.gain);
		this.wq.connect(this.bf); this.bf.connect(this.bg); this.bg.connect(this.bk); this.bk.connect(bus);
		// Fahrtwind
		this.wf = filter(ctx, 'bandpass', 500, 0.6); this.wg = pegel(ctx, 0); this.wq.connect(this.wf); this.wf.connect(this.wg); this.wg.connect(bus);
		this.teile = [...this.o, this.wq, this.lfo];
		this.knoten = [this.mix, sh, this.lp, this.out, this.bf, this.bg, this.bk, this.lfo, this.lk, this.wf, this.wg];
	}
	update(dt, z) {
		const c = this.ctx, t = c.currentTime, p = this.p, ro = klemme(z.rotor ?? 0, 0, 1), v = Math.abs(z.v), gas = z.gas ?? ro;
		const drehz = 650 + 1900 * ro;                       // U/min des Motors (Leerlauf ca. 800, Vollgas ca. 2600)
		const f = drehz / 60 * (p.zyl / 2);                  // Zündfrequenz (Viertakt: jede zweite Umdrehung zündet jeder Zylinder)
		this.o.forEach((o, i) => o.frequency.setTargetAtTime(f * this.fr[i], t, 0.05));
		this.lp.frequency.setTargetAtTime((380 + 1500 * ro + 900 * gas) * p.hell, t, 0.06);
		this.out.gain.setTargetAtTime(p.pegel * Math.pow(ro, 1.2) * (0.5 + 0.5 * gas), t, 0.08);
		this.lfo.frequency.setTargetAtTime(Math.max(2, drehz / 60 * 2), t, 0.1);                  // zwei Blätter
		this.lk.gain.setTargetAtTime(0.45 * ro, t, 0.1);
		this.bf.frequency.setTargetAtTime(500 + 900 * ro, t, 0.1);
		this.bk.gain.setTargetAtTime(p.pegel * 0.5 * Math.pow(ro, 1.5) * (0.4 + 0.6 * gas), t, 0.1);
		this.wf.frequency.setTargetAtTime(300 + 11 * v, t, 0.1);
		this.wg.gain.setTargetAtTime(Math.pow(weich(12, 80, v), 1.2) * 0.35, t, 0.15);
	}
}

// ---------- Reifen: Quietschen, Rollen, Fahrtwind ----------
// Je Belag-Code (untergrund.js): f = Mitte des Rollgeräuschs, g = Lautstärke, rau = Tiefe des Rüttelns, quiek = Anteil Quietschen, schrub = Anteil Schlittern
const ROLL = [
	{ f: 500, g: 0.55, rau: 0.30, quiek: 0.08, schrub: 0.7 },   // 0 Gelände
	{ f: 420, g: 0.50, rau: 0.08, quiek: 1.00, schrub: 0.5 },   // 1 Asphalt
	{ f: 300, g: 0.90, rau: 0.55, quiek: 0.70, schrub: 0.6 },   // 2 Kopfstein
	{ f: 380, g: 0.55, rau: 0.22, quiek: 0.90, schrub: 0.5 },   // 3 Platten
	{ f: 1400, g: 1.00, rau: 0.35, quiek: 0.08, schrub: 1.0 },  // 4 Schotter
	{ f: 380, g: 0.75, rau: 0.45, quiek: 0.06, schrub: 0.9 },   // 5 Feldweg
	{ f: 340, g: 0.60, rau: 0.35, quiek: 0.80, schrub: 0.5 },   // 6 Plattenweg
	{ f: 300, g: 0.45, rau: 0.25, quiek: 0.05, schrub: 0.7 },   // 7 Wiese
	{ f: 260, g: 0.80, rau: 0.50, quiek: 0.05, schrub: 0.9 },   // 8 Acker
	{ f: 300, g: 0.50, rau: 0.30, quiek: 0.05, schrub: 0.8 },   // 9 Grasweg
];
class Reifen {
	constructor(ctx, bus, voll) {
		this.ctx = ctx; this.voll = voll;
		this.wq = rauschQuelle(ctx, 'weiss');
		// Quietschen: schmales Band, das leicht zittert; Schlittern: breiteres, tieferes Rauschen
		this.qf = filter(ctx, 'bandpass', 2000, 9); this.qg = pegel(ctx, 0);
		this.sf = filter(ctx, 'bandpass', 700, 0.7); this.sg = pegel(ctx, 0);
		this.zit = osz(ctx, 'sine', 8); this.zk = pegel(ctx, 140); this.zit.connect(this.zk); this.zk.connect(this.qf.frequency);
		this.wq.connect(this.qf); this.qf.connect(this.qg); this.qg.connect(bus);
		this.wq.connect(this.sf); this.sf.connect(this.sg); this.sg.connect(bus);
		this.teile = [this.wq, this.zit]; this.knoten = [this.qf, this.qg, this.sf, this.sg, this.zk];
		if (voll) {
			this.bq = rauschQuelle(ctx, 'braun');
			this.rf = filter(ctx, 'bandpass', 400, 0.6); this.rg = pegel(ctx, 0);
			this.rm = osz(ctx, 'sine', 10); this.rk = pegel(ctx, 0); this.rm.connect(this.rk); this.rk.connect(this.rg.gain); // Rütteln: Pegel schwankt mit Tempo / Wellenlänge des Belags
			this.bq.connect(this.rf); this.rf.connect(this.rg); this.rg.connect(bus);
			this.wf = filter(ctx, 'bandpass', 400, 0.5); this.wg = pegel(ctx, 0);
			this.wq.connect(this.wf); this.wf.connect(this.wg); this.wg.connect(bus);
			this.teile.push(this.bq, this.rm); this.knoten.push(this.rf, this.rg, this.rm, this.rk, this.wf, this.wg);
		}
	}
	update(dt, z) {
		const c = this.ctx, t = c.currentTime, v = Math.abs(z.v), b = BELAG[z.belag] ? z.belag : 1, R = ROLL[b] || ROLL[1];
		const luft = z.luft ? 0 : 1;
		const slip = klemme(z.schlupf || 0, 0, 1) * (0.35 + 0.65 * weich(2, 8, v)) * luft;
		this.qf.frequency.setTargetAtTime(Math.min(3200, 1500 + 40 * v), t, 0.08);
		this.qg.gain.setTargetAtTime(slip * R.quiek * 0.22, t, 0.04);
		this.sg.gain.setTargetAtTime(slip * R.schrub * 0.3, t, 0.04);
		if (!this.voll) return;
		const vN = weich(0.4, 26, v) * luft;
		const g = vN * R.g * 0.16;
		this.rf.frequency.setTargetAtTime(R.f * (0.7 + 0.6 * weich(0, 30, v)), t, 0.15);
		this.rg.gain.setTargetAtTime(g, t, 0.15);
		this.rk.gain.setTargetAtTime(g * R.rau * 1.4, t, 0.15);
		this.rm.frequency.setTargetAtTime(klemme(v / (BELAG[b].wl || 1), 2, 60), t, 0.1);
		// Fahrtwind ab ca. 65 km/h
		this.wf.frequency.setTargetAtTime(300 + 22 * v, t, 0.1);
		this.wg.gain.setTargetAtTime(Math.pow(weich(16, 60, v), 1.3) * 0.4, t, 0.15);
	}
}

// ---------- Eine Stimme je Fahrzeug ----------
// z (je Aufruf): { v (m/s), gas (0..1 oder undefined = schätzen), belag, schlupf, luft, rotor, nah (0..1 Entfernungs-Lautstärke), pan (-1..1) }
export class FahrzeugStimme {
	constructor(ctx, ziel, a, eigen, leicht = false) {
		this.ctx = ctx; this.eigen = eigen; this.a = a; this.p = profilVon(a); this.tot = false;
		this.bus = pegel(ctx, 0); this.ketten = [];
		if (eigen) this.bus.connect(ziel);
		else {
			this.fern = filter(ctx, 'lowpass', 6000, 0.7); this.bus.connect(this.fern); let k = this.fern;
			if (ctx.createStereoPanner) { this.pan = ctx.createStereoPanner(); this.fern.connect(this.pan); k = this.pan; }
			k.connect(ziel); this.ketten.push(this.fern, this.pan);
		}
		const p = this.p;
		this.motor = p.art === 'prop' ? new Propeller(ctx, this.bus, p) : p.art === 'heli' ? new Rotor(ctx, this.bus, p, eigen) : p.art === 'moto' ? new Elektro(ctx, this.bus, p) : new Verbrenner(ctx, this.bus, p, eigen, leicht);
		this.reifen = p.art === 'heli' || p.art === 'prop' || (!eigen && leicht) ? null : new Reifen(ctx, this.bus, eigen && p.art !== 'heli');
	}
	update(dt, z) {
		if (this.tot) return;
		tuneProfil(this.p, this.a);
		const t = this.ctx.currentTime;
		if (!this.eigen) {
			this.bus.gain.setTargetAtTime(0.7 * z.nah * z.nah, t, 0.08);
			this.fern.frequency.setTargetAtTime(500 + 7500 * Math.pow(z.nah, 1.5), t, 0.1);
			if (this.pan) this.pan.pan.setTargetAtTime(z.pan, t, 0.1);
		} else this.bus.gain.setTargetAtTime(1, t, 0.15);
		this.motor.update(dt, z); this.reifen?.update(dt, z);
	}
	beende() {
		if (this.tot) return; this.tot = true;
		this.bus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
		const teile = [...this.motor.teile, ...(this.reifen?.teile || [])], knoten = [this.bus, ...this.ketten.filter(Boolean), ...this.motor.knoten, ...(this.reifen?.knoten || [])];
		raeumeAuf(this.ctx, teile, knoten, 0.25);
	}
	get knotenZahl() { return this.motor.teile.length + this.motor.knoten.length + (this.reifen ? this.reifen.teile.length + this.reifen.knoten.length : 0) + 1 + this.ketten.length; }
}
