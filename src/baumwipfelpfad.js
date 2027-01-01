// Baumwipfelpfad Harz (Bad Harzburg): begehbar. Gezeichnet wird er als Sonderbau (werkzeug/sonderbauten_ni_b.py → daten/sonderbauten_ni_b.json, Teile baumwipfelpfad_*);
// dieses Modul macht ihn begehbar: Wendelrampe um den Turm (bis zur Plattform in ≈ 32 m), 540 m langer Steg in 22 m Höhe, der mit dem Gelände zum Boden hin ausläuft,
// Geländer (nur für den, der auf Höhe des Stegs ist), Stützen/Mastbeine (nur für den, der unten steht). Dasselbe Verfahren wie die Überführungen (welt_bruecken.js) und die Talsperre:
// boden(x, z, y) liefert ein Deck nur, wenn es höchstens 0,8 m über y liegt und höchstens 3 m darunter; blockiert(x, z, r, y) kennt Geländer nur auf Deckhöhe.
// Einhängen: HarzburgBauten.lade() erzeugt es aus daten.baumwipfelpfad und hängt welt.boden/welt.blockiert ein (vor den bisherigen Prüfern).
import { Sperren } from './hoefe/bau.js';
import { B as BEL } from './fahrzeuge/untergrund.js';

const ZELL = 16, RAD = Math.PI / 180;
const zk = (i, j) => (i + 4096) * 8192 + (j + 4096);
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));

export class Baumwipfelpfad {
	constructor(welt, d) {
		this.welt = welt; this.d = d; const h0 = welt.h0; this.h0 = h0; this.T = d.turm; this.gT = d.g_turm - h0;
		this.seg = new Map(); this.beine = new Sperren(8); this.liste = [];
		let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
		for (const l of d.linien) {
			const p = l.p; const hw = l.hw;
			for (let i = 0; i < p.length - 1; i++) {
				const s = { ax: p[i][0], az: p[i][1], ay: p[i][2] - h0, bx: p[i + 1][0], bz: p[i + 1][1], by: p[i + 1][2] - h0, hw };
				for (let cx = Math.floor((Math.min(s.ax, s.bx) - hw - 1) / ZELL); cx <= Math.floor((Math.max(s.ax, s.bx) + hw + 1) / ZELL); cx++)
					for (let cz = Math.floor((Math.min(s.az, s.bz) - hw - 1) / ZELL); cz <= Math.floor((Math.max(s.az, s.bz) + hw + 1) / ZELL); cz++) { const k = zk(cx, cz); let q = this.seg.get(k); if (!q) this.seg.set(k, q = []); q.push(s); }
				x0 = Math.min(x0, s.ax, s.bx); x1 = Math.max(x1, s.ax, s.bx); z0 = Math.min(z0, s.az, s.bz); z1 = Math.max(z1, s.az, s.bz);
			}
		}
		this.box = [x0 - 6, z0 - 6, x1 + 6, z1 + 6];
		const T = this.T; this.box2 = [T.cx - T.R - 8, T.cz - T.R - 8, T.cx + T.R + 8, T.cz + T.R + 8];
		// Stützen (nur für den, der unten steht) und Mastbeine des Turms
		for (const s of d.stuetzen) this.beine.kreis(s[0], s[1], 0.9, { haus: true, oben: 1e4, top: 1e4, bis: null });
		for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.beine.kreis(T.cx + sx * 2.1, T.cz + sz * 2.1, 0.5, { haus: true, oben: 1e4, top: 1e4, bis: null });
		const boden = welt.boden.bind(welt), block = welt.blockiert.bind(welt);
		welt.boden = (x, z, y, weit) => this.boden(x, z, y) || boden(x, z, y, weit);
		welt.blockiert = (x, z, r = 0.35, y) => this.blockiert(x, z, r, y) || block(x, z, r, y);
	}

	imKasten(x, z, b, r = 0) { return x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r; }

	// Decks unter (x, z): Liste von Höhen (absolut, y des Spiels) – Steg und Wendel
	decks(x, z, rand = 0) {
		const aus = [];
		if (this.imKasten(x, z, this.box, 2)) {
			const l = this.seg.get(zk(Math.floor(x / ZELL), Math.floor(z / ZELL)));
			if (l) for (const s of l) {
				const dx = s.bx - s.ax, dz = s.bz - s.az, f = klemme(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1), 0, 1), ab = Math.hypot(x - s.ax - dx * f, z - s.az - dz * f);
				if (ab <= s.hw + rand) aus.push({ y: s.ay + (s.by - s.ay) * f, ab, rand: s.hw, art: 'steg' });
			}
		}
		if (this.imKasten(x, z, this.box2)) {
			const T = this.T, dx = x - T.cx, dz = z - T.cz, r = Math.hypot(dx, dz);
			if (Math.abs(r - T.R) <= T.hw + rand) {
				const th = Math.atan2(dz, dx) / RAD, fr = (((th - T.th0) * T.dir / 360) % 1 + 1) % 1;
				for (let k = 0; k <= T.turns; k++) { const t = fr + k; if (t > T.turns) break; aus.push({ y: this.gT + T.y0 + T.pitch * t, ab: Math.abs(r - T.R), rand: T.hw, art: 'wendel', t }); }
			}
			// Plattform oben: Achteck r ≈ 6,4 (als Kreis 6,2)
			if (r < 6.2 && T.y_end != null) aus.push({ y: this.gT + T.y_end, ab: 0, rand: 6.2, art: 'plattform' });
		}
		return aus;
	}

	// Boden: höchstes Deck, das der Fragende betreten kann (≤ 0,8 m über y, ≤ 3 m darunter)
	boden(x, z, y) {
		if (y === undefined) return null;
		if (!this.imKasten(x, z, this.box, 2) && !this.imKasten(x, z, this.box2)) return null;
		let best = null;
		for (const q of this.decks(x, z)) if (q.y <= y + 0.8 && q.y > y - 3 && (!best || q.y > best.y)) best = q;
		return best ? { y: best.y, b: BEL.PFLASTER } : null;
	}

	blockiert(x, z, r, y) {
		const nah = this.imKasten(x, z, this.box, 3) || this.imKasten(x, z, this.box2, 3); if (!nah) return null;
		// Geländer: Streifen am Deckrand – wirkt nur für den, der auf Deckhöhe steht (y fehlt: nie, damit Spawn/KI nicht hängen bleibt)
		if (y !== undefined) {
			for (const q of this.decks(x, z, 0.9 + r)) {
				if (y < q.y - 0.7 || y > q.y + 2.2) continue;
				if (q.art === 'wendel' && q.t < 0.1) continue; // Rampenanfang: offen
				if (q.ab > q.rand - 0.05 - r * 0.5 && q.art !== 'plattform') { if (!(q.art === 'steg' && this.amEnde(x, z))) return { haus: true, oben: q.y + 1.1, top: q.y + 1.1 }; }
				if (q.art === 'plattform' && Math.hypot(x - this.T.cx, z - this.T.cz) > 6.2 - 0.2 - r * 0.5) return { haus: true, oben: q.y + 1.1, top: q.y + 1.1 };
			}
		}
		// Stützen/Mastbeine für Fußgänger unter dem Steg; wer oben auf dem Deck steht, geht darüber
		const o = this.beine.pruefe(x, z, r);
		if (o && (y === undefined || y < this.gT + 3.5)) return o;
		return null;
	}
	// letzte 4 m vor dem Ende des Stegs: offen (Ausgang auf den Waldweg)
	amEnde(x, z) { const l = this.d.linien[this.d.linien.length - 1].p, e = l[l.length - 1]; return Math.hypot(x - e[0], z - e[1]) < 6; }
}
