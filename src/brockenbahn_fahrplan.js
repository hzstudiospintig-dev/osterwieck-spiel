// Brockenbahn: Fahrplan (31.12.2026). Ein Zug fährt im festen Umlauf; die Stellung ergibt sich nur aus der Uhrzeit (Date.now()), also sehen alle Mitspieler den Zug
// an derselben Stelle, auch wer später beitritt. Umlauf (Sekunden): Bergfahrt · Halt am Gipfelbahnhof · Talfahrt · Pause hinter dem Kartenrand.
// Einspurig: es ist immer nur ein Zug auf der sichtbaren Strecke. Die Spirale um den Gipfel liegt in Sichtweite des Gipfelplateaus, so ist in jedem 10-Minuten-Fenster ein Zug zu sehen.
// Fahrdynamik: Höchsttempo je Bogenradius und Abschnitt, Anfahren 0,28 m/s², Bremsen 0,45 m/s²; bergauf dampft die Lok, talwärts schiebt sie ohne Dampf (Vereinfachung: kein Umsetzen).
import { BB, pose } from './brockenbahn_daten.js';

export const UMLAUF = 1920;          // 32 Minuten
export const HALT = 420;             // Aufenthalt am Gipfel: 7 Minuten
const VMAX_AUF = 7.0, VMAX_AB = 6.6; // 25 bzw. 24 km/h
const A_AN = 0.28, A_BREMS = 0.45, A_QUER = 0.5;

export class Fahrplan {
	// stopp = Bogenlänge, bei der die Lokspitze zum Stehen kommt; weg = Bogenlänge, ab der der Zug am Waldtor verschwindet (Zugspitze beginnt bei s = 0)
	constructor(stopp, opt = {}) {
		this.stopp = stopp; this.ds = 4; this.n = Math.floor(stopp / this.ds) + 2;
		const cap = new Float32Array(this.n);
		for (let i = 0; i < this.n; i++) {
			const s = i * this.ds, p = pose(s), R = 1 / Math.max(Math.abs(p.kr), 1e-4);
			let v = Math.sqrt(A_QUER * R * 1.6); v = Math.min(v, 7.2); if (s > stopp - 520) v = Math.min(v, 5.0); if (s > stopp - 130) v = Math.min(v, 3.0); cap[i] = v;
		}
		this.auf = this.profil(cap, VMAX_AUF, true); this.ab = this.profil(Float32Array.from(cap).reverse(), VMAX_AB, false);
		this.tAuf = this.auf.t[this.auf.t.length - 1]; this.tAb = this.ab.t[this.ab.t.length - 1];
		this.halt = opt.halt ?? HALT; this.umlauf = opt.umlauf ?? UMLAUF; this.pause = this.umlauf - this.tAuf - this.halt - this.tAb;
		if (this.pause < 45) { this.halt = Math.max(60, this.halt + this.pause - 45); this.pause = this.umlauf - this.tAuf - this.halt - this.tAb; }
		this.ereignisse = this.ereignisListe();
	}
	// Geschwindigkeitsprofil v(s) und Zeit t(s): vorwärts beschleunigen, rückwärts bremsen
	profil(cap, vmax, auf) {
		const n = this.n, ds = this.ds, v = new Float32Array(n), amax = auf ? A_AN : A_AN * 0.8;
		for (let i = 0; i < n; i++) v[i] = Math.min(cap[i], vmax);
		// Bergfahrt: kommt mit 3 m/s aus dem Wald und hält am Gipfel; Talfahrt: fährt am Gipfel an (v = 0) und verlässt die Strecke mit 3 m/s
		if (auf) { v[0] = Math.min(v[0], 3.0); v[n - 1] = 0; } else { v[0] = 0; v[n - 1] = Math.min(v[n - 1], 3.2); }
		for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] * v[i - 1] + 2 * amax * ds));
		for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * A_BREMS * ds));
		// Zeit je Abschnitt (Mittelwert der Geschwindigkeiten, Untergrenze gegen Division durch 0)
		const t = new Float32Array(n); let tt = 0; t[0] = 0;
		for (let i = 1; i < n; i++) { const vm = Math.max(0.35, (v[i - 1] + v[i]) / 2); tt += ds / vm; t[i] = tt; }
		return { v, t };
	}
	// Streckenort (Lokspitze) für die Zeit t innerhalb eines Profils
	ort(pr, t) {
		const T = pr.t; let a = 0, b = T.length - 1; if (t <= 0) return { s: 0, v: pr.v[0] }; if (t >= T[b]) return { s: (b) * this.ds, v: 0 };
		while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= t) a = m; else b = m; }
		const f = (t - T[a]) / ((T[b] - T[a]) || 1); return { s: (a + f) * this.ds, v: pr.v[a] + (pr.v[b] - pr.v[a]) * f };
	}
	// Zustand zur Zeit ms (Date.now()-Zeit). Rückgabe: { sKopf (Lokspitze), v (≥ 0), richtung: +1 bergauf, −1 bergab, 0 Halt/Pause, phase, sichtbar, rolle }
	zustand(ms) {
		const t = ((ms / 1000) % this.umlauf + this.umlauf) % this.umlauf; let r;
		if (t < this.tAuf) { const o = this.ort(this.auf, t); r = { sKopf: o.s, v: o.v, richtung: 1, phase: 'auf', sichtbar: true, t }; }
		else if (t < this.tAuf + this.halt) r = { sKopf: this.stopp, v: 0, richtung: 0, phase: 'halt', sichtbar: true, t, tHalt: t - this.tAuf };
		else if (t < this.tAuf + this.halt + this.tAb) { const o = this.ort(this.ab, t - this.tAuf - this.halt), q = this.stopp - o.s; r = { sKopf: q, v: o.v, richtung: -1, phase: 'ab', sichtbar: true, t }; }
		else r = { sKopf: -999, v: 0, richtung: 0, phase: 'pause', sichtbar: false, t };
		r.umlauf = this.umlauf; return r;
	}
	// Töne: feste Zeitpunkte im Umlauf (Pfeifen vor den Übergängen, bei der Abfahrt, Läuten bei Ein- und Ausfahrt)
	ereignisListe() {
		const E = [], d = BB.d; const zeitAuf = s => this.zeitBei(this.auf, s), zeitAb = s => this.tAuf + this.halt + this.zeitBei(this.ab, this.stopp - s);
		for (const u of d.uebergaenge) {
			if (u.s > 60 && u.s < this.stopp - 120) { E.push({ t: zeitAuf(u.s - 130), art: 'pfiff', s: u.s - 130 }); E.push({ t: zeitAb(u.s + 130), art: 'pfiff', s: u.s + 130 }); }
		}
		E.push({ t: this.tAuf - 28, art: 'pfiffKurz', s: this.stopp - 160 }); E.push({ t: this.tAuf + this.halt - 3, art: 'pfiffLang', s: this.stopp });
		E.push({ t: this.tAuf + this.halt + 5, art: 'pfiffKurz', s: this.stopp });
		E.sort((a, b) => a.t - b.t); return E;
	}
	zeitBei(pr, s) { const i = Math.min(this.n - 1, Math.max(0, Math.round(s / this.ds))); return pr.t[i]; }
	// Läutezeiten (Glocke): letzte 24 s der Einfahrt und die ersten 15 s nach der Abfahrt
	laeutet(z) { return (z.phase === 'auf' && z.t > this.tAuf - 26) || (z.phase === 'ab' && z.t < this.tAuf + this.halt + 15) || (z.phase === 'halt' && z.tHalt > this.halt - 14); }
	// Dampfleistung 0…1: bergauf kräftig, Anfahren stärker, Halt = Ruhe, talwärts nur Restdampf
	dampf(z) { if (z.phase === 'auf') return 0.55 + 0.45 * Math.min(1, (z.v < 2.5 ? 1 : 0.6)); if (z.phase === 'halt') return 0.12; if (z.phase === 'ab') return z.v < 1.2 ? 0.18 : 0.04; return 0; }
}
