// Ton: Fahrzeuggeräusche (synthetisiert). Motor je Art (Verbrenner mit Gängen, Sportwagen, E-Motocross, Hubschrauber) und Reifen
// (Quietschen/Schlittern, Rollgeräusch je Untergrund, Fahrtwind). Eine FahrzeugStimme gehört zu einem Fahrzeug; ton.js legt höchstens
// wenige an: das eigene (laut, alles) und die nächsten fremden (leiser, mit Entfernung und Stereo-Lage, nur Motor und Quietschen).
import { klemme, weich, rauschQuelle, filter, pegel, osz, ziehe, raeumeAuf, stoss } from './ton_basis.js';
import { BELAG } from './fahrzeuge/untergrund.js';

// Anteile der Höchstgeschwindigkeit, bis zu denen ein Gang gefahren wird (letzter Gang ist ein Schongang: bei Höchsttempo ca. 85 % Drehzahl)
const G6 = [0.13, 0.24, 0.36, 0.5, 0.68, 1.18], G7 = [0.11, 0.19, 0.28, 0.38, 0.5, 0.66, 1.18];

// Motorprofil aus dem Datenblatt des Fahrzeugs (spec.technik.motor)
export function profilVon(a) {
	if (a.istFlugzeug) return a.flug?.invers ? { art: 'prop', pegel: 0.55, reichweite: 520, hell: 1.25, zyl: 4 } : { art: 'prop', pegel: 0.5, reichweite: 440, hell: 0.85, zyl: 4 }; // Pfeil P1 heller und kräftiger, Lerche tiefer und ruhiger
	if (a.istHeli) return a.spec?.schnell ? { art: 'heli', pegel: 0.68, reichweite: 520, hell: 1.35, blatt: 1.18 } : { art: 'heli', pegel: 0.6, reichweite: 420, hell: 1, blatt: 1 }; // Falke FX: kräftiger, heller, schneller schlagende Blätter
	if (a.istMoto) return { art: 'moto', pegel: 0.32, reichweite: 90 };
	const T = a.spec?.technik || {}, text = T.motor || '', vmax = (T.vmax || 200) / 3.6;
	if (a.istSport) {
		const v10 = /V10/.test(text), v8 = /V8/.test(text);
		return { art: 'sport', mult: v10 ? 5 : v8 ? 4 : 3, leer: 900, max: v10 ? 8400 : v8 ? 7400 : 8000, vmax, gaenge: 7, pegel: 0.3, hell: 1.35, reichweite: 150 };
	}
	const diesel = /TDI|\d{3}d\b/.test(text), drei = /1\.0 MPI/.test(text);
	return { art: 'auto', mult: drei ? 1.5 : 2, leer: diesel ? 780 : 850, max: diesel ? 4600 : 6000, vmax, gaenge: T.vmax > 240 ? 7 : 6, pegel: 0.2, hell: diesel ? 0.75 : 1, diesel, reichweite: 110 };
}

let kurveCache = null;
const kurve = () => kurveCache || (kurveCache = Float32Array.from({ length: 512 }, (_, i) => Math.tanh(2.2 * (i / 255.5 - 1))));

// ---------- Verbrenner (Auto, Sportwagen) ----------
class Verbrenner {
	constructor(ctx, bus, p) {
		this.ctx = ctx; this.p = p; this.bus = bus;
		this.rpm = p.leer; this.gang = 0; this.gasS = 0; this.vAlt = 0; this.schaltT = 0; this.schaltLast = 0; this.spitze = 0;
		const sport = p.art === 'sport';
		this.o = [osz(ctx, 'sawtooth', 50), osz(ctx, 'sawtooth', 100), osz(ctx, 'triangle', 25), osz(ctx, 'sine', 12)];
		this.fr = [1, 2.004, 0.5, 0.25];
		const gew = [0.5, p.diesel ? 0.36 : 0.22, 0.32, sport ? 0.3 : 0.12];
		this.mix = pegel(ctx, 1);
		this.o.forEach((o, i) => { const k = pegel(ctx, gew[i]); o.connect(k); k.connect(this.mix); });
		const sh = ctx.createWaveShaper(); sh.curve = kurve();
		this.lp = filter(ctx, 'lowpass', 800, 0.8); this.hp = filter(ctx, 'highpass', 32, 0.7); this.out = pegel(ctx, 0);
		this.mix.connect(sh); sh.connect(this.lp); this.lp.connect(this.hp); this.hp.connect(this.out); this.out.connect(bus);
		// Ansaug-/Auspuffrauschen
		this.rq = rauschQuelle(ctx, 'weiss'); this.rf = filter(ctx, 'bandpass', 800, 0.9); this.rg = pegel(ctx, 0);
		this.rq.connect(this.rf); this.rf.connect(this.rg); this.rg.connect(bus);
		this.teile = [...this.o, this.rq];
		this.knoten = [this.mix, sh, this.lp, this.hp, this.out, this.rf, this.rg];
	}
	update(dt, z) {
		const p = this.p, c = this.ctx, v = Math.abs(z.v), t = c.currentTime;
		let gas = z.gas;
		if (gas === undefined) { const b = (v - this.vAlt) / Math.max(dt, 0.001); gas = klemme(b / 3 + (v > 1 ? 0.18 : 0), 0, 1); } // fremdes Auto: Gas aus der Beschleunigung schätzen
		this.vAlt = v;
		this.gasS += (gas - this.gasS) * Math.min(1, dt * (gas > this.gasS ? 10 : 5));
		// Gang nach Tempo; wer kaum Gas gibt, schaltet früh hoch
		const F = p.gaenge === 7 ? G7 : G6, top = g => p.vmax * F[g];
		this.schaltT -= dt; this.schaltLast = Math.max(0, this.schaltLast - dt);
		if (this.schaltT <= 0) {
			const grenze = 0.5 + 0.38 * this.gasS; let g = 0;
			while (g < F.length - 1 && v > top(g) * grenze) g++;
			if (g !== this.gang) { this.gang = g; this.schaltT = 0.4; this.schaltLast = 0.18; }
		}
		// Drehzahl: Raddrehzahl im Gang; beim Anfahren schleift die Kupplung, der Motor dreht frei hoch
		const rad = p.leer + (p.max - p.leer) * Math.min(1.05, v / top(this.gang));
		const kup = 1 - weich(1.5, 6, v);
		const ziel = Math.min(p.max, Math.max(rad, p.leer + this.gasS * p.max * 0.55 * kup * (this.schaltLast > 0 ? 0.4 : 1)));
		this.rpm += (ziel - this.rpm) * (1 - Math.exp(-dt * (ziel > this.rpm ? (this.gasS > 0.3 ? 9 : 5) : 4)));
		const f = this.rpm / 60 * p.mult;
		this.o.forEach((o, i) => o.frequency.setTargetAtTime(f * this.fr[i], t, 0.03));
		const last = this.gasS * (this.schaltLast > 0 ? 0.35 : 1), rN = (this.rpm - p.leer) / (p.max - p.leer);
		this.lp.frequency.setTargetAtTime(Math.min(7000, (260 + this.rpm * 0.45 + 2200 * last) * p.hell), t, 0.03);
		this.out.gain.setTargetAtTime(p.pegel * (0.3 + 0.7 * last) * (0.45 + 0.55 * rN), t, 0.05);
		this.rf.frequency.setTargetAtTime(500 + this.rpm * 0.35, t, 0.05);
		this.rg.gain.setTargetAtTime(p.pegel * (0.05 + 0.3 * last * rN), t, 0.05);
		// Sportwagen: beim Gaswegnehmen aus hoher Drehzahl knallt der Auspuff
		if (p.art === 'sport') {
			this.spitze = Math.max(this.spitze * Math.max(0, 1 - dt * 0.8), this.gasS);
			if (this.spitze > 0.6 && this.gasS < 0.2 && rN > 0.45) {
				this.spitze = 0;
				for (let i = 0, s = t + 0.04; i < 3 + Math.floor(Math.random() * 3); i++, s += 0.07 + Math.random() * 0.14) stoss(c, this.bus, s, { f: 200 + Math.random() * 120, q: 1.3, d: 0.05, a: 0.45 * p.pegel / 0.3 });
			}
		}
	}
}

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
		this.ctx = ctx; this.eigen = eigen; this.p = profilVon(a); this.tot = false;
		this.bus = pegel(ctx, 0); this.ketten = [];
		if (eigen) this.bus.connect(ziel);
		else {
			this.fern = filter(ctx, 'lowpass', 6000, 0.7); this.bus.connect(this.fern); let k = this.fern;
			if (ctx.createStereoPanner) { this.pan = ctx.createStereoPanner(); this.fern.connect(this.pan); k = this.pan; }
			k.connect(ziel); this.ketten.push(this.fern, this.pan);
		}
		const p = this.p;
		this.motor = p.art === 'prop' ? new Propeller(ctx, this.bus, p) : p.art === 'heli' ? new Rotor(ctx, this.bus, p, eigen) : p.art === 'moto' ? new Elektro(ctx, this.bus, p) : new Verbrenner(ctx, this.bus, p);
		this.reifen = p.art === 'heli' || p.art === 'prop' || (!eigen && leicht) ? null : new Reifen(ctx, this.bus, eigen && p.art !== 'heli');
	}
	update(dt, z) {
		if (this.tot) return;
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
