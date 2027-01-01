// Talwiese dichter bewachsen (15.12.2026, Auftrag 9): viel mehr Bäume, Büsche und Gras rund um den Teich; die Hangar-Luke liegt in einer
// Lichtung, die nur von oben zu sehen ist (Gürtel aus hohen Büschen und Bäumen, Mitte frei für den senkrechten Ein- und Ausflug).
// Gebaut wird erst, wenn die Kacheln ringsum geladen sind (sonst kennt die Welt die Wege noch nicht und es wüchse auf ihnen).
import { baueDichtwald } from '../dichtwald.js';
import { lukenMitte } from './talwiese.js';
import { wegCode } from '../welt_unterholz.js';

const RADIUS = 95, LUKE_FREI = 14; // Lichtung um die Luke: Landekreis r 9 + 5 m (Wunsch 15.12.: nur rundherum ein bisschen frei; vorher 24 m, die Luke war schon von weitem zu sehen)

export class Dicht {
	constructor(T, boden) {
		this.T = T; this.boden = boden; this.dw = null; this.warte = 0;
		[this.lx, this.lz] = lukenMitte(T.d.durchlass);
	}
	bereit() { // alle Kacheln unter dem Gebiet geladen?
		const w = this.T.api.welt, K = w.K || 250, m = this.T.mitte;
		if (!w.kacheln) return true;
		for (let x = m.x - RADIUS; x <= m.x + RADIUS + K; x += K) for (let z = m.z - RADIUS; z <= m.z + RADIUS + K; z += K) {
			const i = Math.floor(Math.min(x, m.x + RADIUS) / K), j = Math.floor(Math.min(z, m.z + RADIUS) / K), t = w.kacheln.get((i + 512) * 1024 + (j + 512));
			if (!t || t.zustand !== 'da') return false;
		}
		return true;
	}
	frei(x, z) { return !this.warum(x, z); }
	// Grund, warum hier nichts wächst (oder '' = frei) – auch zum Prüfen in der Konsole: spiel.talwiese.dicht.warum(x, z)
	warum(x, z) {
		const T = this.T;
		if ((x - this.lx) ** 2 + (z - this.lz) ** 2 < LUKE_FREI * LUKE_FREI) return 'luke';
		if (T.imTeich(x, z) || T.uferAbstand(x, z) < 2.2) return 'teich';
		for (const s of T.d.sperre) if ((x - s[0]) ** 2 + (z - s[1]) ** 2 < (s[2] + 2) ** 2) return 'sperre';
		for (const b of T.blocker) { const r = b.hx !== undefined ? Math.hypot(b.hx, b.hz) : b.r; if (r < 8 && (x - b.x) ** 2 + (z - b.z) ** 2 < (r + 1.5) ** 2) return 'blocker'; } // große Kästen sind Hallen unter Tage
		// Wege und Straßen (Untergrund-Raster der Kachel) mit 1,8 m Abstand, keine Äcker
		const w = T.api.welt, K = w.K || 250;
		for (const [dx, dz] of [[0, 0], [1.8, 0], [-1.8, 0], [0, 1.8], [0, -1.8]]) {
			const t = w.kacheln?.get((Math.floor((x + dx) / K) + 512) * 1024 + (Math.floor((z + dz) / K) + 512));
			if (t && wegCode(t, K, x + dx, z + dz) !== 0) return 'weg';
		}
		const t = w.kacheln?.get((Math.floor(x / K) + 512) * 1024 + (Math.floor(z / K) + 512));
		if (t && w.felder?.artBei?.(t, x, z) >= 2) return 'acker';
		return '';
	}
	update(dt) {
		const T = this.T, p = T.api.ich.pos;
		if (this.dw) { this.dw.update(p); return; }
		if (this.dw === false || Math.hypot(p.x - T.mitte.x, p.z - T.mitte.z) > 420 || (this.warte -= dt) > 0) return;
		this.warte = 1;
		if (!this.bereit()) return;
		const w = T.api.welt, K = w.K || 250, m = T.mitte, nahe = new Set(), Z = 10;
		// Wo stehen schon Bäume (Kachel-Bäume aus dem Höhenmodell)? Dort ist Wald → voll verdichten; auf der offenen Wiese nur vereinzelt
		for (const t of w.kacheln?.values() || []) {
			const B = t.baeume; if (!B || Math.abs((t.i + 0.5) * K - m.x) > RADIUS + K || Math.abs((t.j + 0.5) * K - m.z) > RADIUS + K) continue;
			for (let o = 0; o < B.length; o += 10) { if (B[o + 1] < -1e3 || Math.hypot(B[o] - m.x, B[o + 2] - m.z) > RADIUS + 15) continue; const a = Math.floor(B[o] / Z), b = Math.floor(B[o + 2] / Z); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) nahe.add((a + i) + ',' + (b + j)); }
		}
		const gewicht = (x, z) => nahe.has(Math.floor(x / Z) + ',' + Math.floor(z / Z)) ? 1 : 0.18;
		this.dw = baueDichtwald({ welt: w, gewicht, mitte: T.mitte, radius: RADIUS, stufe: w.letzteStufe?.name, saat: 4436, frei: (x, z) => this.frei(x, z), ring: { x: this.lx, z: this.lz, frei: LUKE_FREI, aussen: 16 } }) || false;
		if (!this.dw) return;
		T.gruppe.add(this.dw.gruppe);
		for (const b of this.dw.baeume) T.blocker.push(b);
		console.info('Talwiese dichter:', this.dw.anzahl);
	}
}
