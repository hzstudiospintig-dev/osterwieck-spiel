// Brockenbahn (31.12.2026, Etappe 5): die Schmalspurstrecke der HSB vom Kartenrand (Westen, Richtung Goetheweg) bis zum Gipfelbahnhof und der fahrende Dampfzug darauf.
// Daten: daten/brockenbahn.json (werkzeug/brockenbahn_erzeuge.py: OSM-Gleislage Strecke 9701, Höhenlinie aus DGM1 mit höchstens 33 ‰, Übergänge, Kreuzung mit der Skistrecke).
// Einhängen (siehe Bericht): const bahn = new Brockenbahn(welt, scene, { kamera }); await bahn.lade(); bahn.verbinde(talwiese) – update(dt, jetzt) läuft dann mit den Teilen der Talwiese.
//   Fahrplan aus Date.now(): alle Mitspieler sehen den Zug an derselben Stelle (kein Netzverkehr nötig). Kollision: hängt welt.blockiert ein (wie Brocken); bahn.schiebe(x, z, r) gibt für main.js einen sanften Seitenschub.
//   Test: bahn.versatz = Sekunden (verschiebt die Fahrplanzeit), bahn.zustand() = aktueller Zustand.
import * as THREE from 'three';
import { BB, setzeDaten, pose, naechster } from './brockenbahn_daten.js';
import { Fahrplan } from './brockenbahn_fahrplan.js';
import { Strecke } from './brockenbahn_strecke.js';
import { Zug } from './brockenbahn_zug.js';
import { BahnTon } from './brockenbahn_ton.js';
import { brockenStoffe } from './brocken_stoffe.js';
import { waldTor, schilderGlobal } from './brockenbahn_schilder.js';
import { fuegeRechteckHinzu } from './talwiese/sperre.js';

const WEITE = { minimal: 380, niedrig: 520, mittel: 700, hoch: 850, ultra: 1000 };   // Streckenstücke bauen/zeigen bis …
const SICHT_ZUG = 4200;                                                              // Zug sichtbar bis (m)
const HIDE = 34;                                                                     // ab dieser Bogenlänge ist ein Fahrzeug im Waldtor verschwunden

export class Brockenbahn {
	constructor(welt, scene, opt = {}) {
		this.welt = welt; this.scene = scene; this.opt = opt; this.kamera = opt.kamera || null; this.T = null; this.bereit = false; this.gebaut = false;
		this.versatz = 0; this.zug = null; this.strecke = null; this.plan = null; this.ton = new BahnTon(); this.kasten = []; this.z = null; this.sKopf = -999; this.nacht = 0; this.licht = null;
		const block = welt.blockiert.bind(welt);
		welt.blockiert = (x, z, r = 0.35, y) => this.blockiert(x, z, r, y) || block(x, z, r, y);
	}
	verbinde(T) { this.T = T; T?.teile?.push(this); }
	async lade(url = 'daten/brockenbahn.json') {
		const d = await (await fetch(url)).json(); setzeDaten(d);
		// Gleisbett ist frei von Bäumen, Büschen, Gras (Kachelbau und Live-Bewuchs)
		for (let s = 0; s < BB.laenge - 1; s += 14) { const a = pose(s), b = pose(Math.min(BB.laenge, s + 14)); fuegeRechteckHinzu((a.x + b.x) / 2, (a.z + b.z) / 2, 16, 7.5, -Math.atan2(b.z - a.z, b.x - a.x) * 180 / Math.PI); }
		// Ende der von der Strecke gebauten Linie = Übergabe an den Gipfelbahnhof (Knoten 184922753 Anfang)
		this.sUebergabe = naechster(-6118.74, 19029.32).s;
		this.sStopp = BB.laenge - 8;                      // Lokspitze hält 8 m vor dem Prellbock (Gleis 1)
		this.plan = new Fahrplan(this.sStopp, this.opt.fahrplan || {});
		this.bereit = true; return this;
	}
	// ---------- Kollision ----------
	// Zugkörper als Rechtecke; blockiert() meldet das Fahrzeug (Hindernisobjekt wie bei Gebäuden), figur() liefert einen Seitenschub
	blockiert(x, z, r, y) {
		if (!this.kasten.length || !this.zugBox) return null; const b = this.zugBox; if (x < b[0] - r || x > b[2] + r || z < b[1] - r || z > b[3] + r) return null;
		for (const k of this.kasten) {
			const dx = x - k.x, dz = z - k.z; if (dx * dx + dz * dz > (k.l / 2 + 2 + r) ** 2) continue;
			const u = dx * k.cx + dz * k.cz, v = -dx * k.cz + dz * k.cx;
			if (Math.abs(u) < k.l / 2 + r && Math.abs(v) < k.b / 2 + r) { if (y !== undefined && y > k.y + k.h + 0.3) continue; return { haus: true, zug: true, oben: k.y + k.h, top: k.y + k.h }; }
		}
		return null;
	}
	// Figur (Kreis r) im Zug? → { nx, nz, tiefe, an: 0 } Richtung zur nächsten freien Seite (quer zum Gleis), sonst null. Zum Einbau in main.js pruefeAnfahren()
	schiebe(x, z, r = 0.35, y) {
		if (!this.kasten.length) return null;
		for (const k of this.kasten) {
			const dx = x - k.x, dz = z - k.z; if (dx * dx + dz * dz > (k.l / 2 + 3) ** 2) continue;
			const u = dx * k.cx + dz * k.cz, v = -dx * k.cz + dz * k.cx;
			if (Math.abs(u) < k.l / 2 + r && Math.abs(v) < k.b / 2 + r && !(y !== undefined && y > k.y + k.h + 0.3)) {
				const sg = v >= 0 ? 1 : -1, tief = k.b / 2 + r - Math.abs(v);
				return { nx: -k.cz * sg, nz: k.cx * sg, tiefe: tief, an: 0, vx: 0, vz: 0, art: 'zug' };
			}
		}
		return null;
	}
	zustand(ms = Date.now() + this.versatz * 1000) { return this.plan.zustand(ms); }
	// Test: Fahrplanzeit so verschieben, dass jetzt die Umlaufzeit t (Sekunden) ist
	setzePhase(t) { const j = (Date.now() / 1000) % this.plan.umlauf; this.versatz = t - j; }
	// ---------- Bau ----------
	baue() {
		const t0 = performance.now(), stufe = this.welt.letzteStufe?.name || 'mittel', klein = this.klein = ['minimal', 'niedrig'].includes(stufe), hy = (x, z) => this.welt.hoehe(x, z);
		const S = this.S = brockenStoffe(this.T?.api?.renderer || this.opt.renderer, klein);
		this.G = new THREE.Group(); this.G.name = 'brockenbahn';
		this.strecke = new Strecke(S, hy, this.sUebergabe, { klein, reichweite: WEITE[stufe] || 700 }); this.G.add(this.strecke.G);
		this.zug = new Zug(S, { klein, wagen: 5 }); this.G.add(this.zug.G);
		this.tor = waldTor(S, hy, klein); this.G.add(this.tor); this.schilder = schilderGlobal(S, hy); this.G.add(this.schilder);
		this.scene.add(this.G); this.gebaut = true; this.stufe = stufe; this.bauMs = performance.now() - t0;
		this.licht = { p: new THREE.Vector3(), farbe: 0xffeccb, basis: 38, staerke: 0, weit: 30 };
	}
	update(dt, jetzt) {
		if (!this.bereit) return;
		const kam = this.kamera || this.T?.api?.camera?.position; if (!kam) return;
		const p0 = pose(BB.laenge * 0.6); // grober Abstand zur Strecke (Mittelpunkt der Spirale genügt als Vorfilter)
		const dMitte = Math.hypot(kam.x - p0.x, kam.z - p0.z);
		if (!this.gebaut) { if (dMitte > 3600 || (this.T && this.T.api.zustand() !== 'spiel')) return; this.baue(); }
		const z = this.z = this.zustand(), plan = this.plan;
		const an = Math.min(1, Math.max(0, ((this.welt.S?.laterne?.emissiveIntensity ?? this.opt.nachtWert ?? 0) - 0.4) / 1.2));
		this.strecke.update(kam, WEITE[this.stufe] || 700);
		this.tor.visible = Math.hypot(kam.x - this.tor.userData.x, kam.z - this.tor.userData.z) < 900;
		if (!z.sichtbar) { this.zug.G.visible = false; this.kasten.length = 0; this.zugBox = null; this.sKopf = -999; return; }
		const lp = pose(Math.max(0, Math.min(BB.laenge, z.sKopf - 6)));
		const dKam = Math.hypot(kam.x - lp.x, kam.z - lp.z);
		this.zug.G.visible = dKam < SICHT_ZUG || !!this.mit; /* mit = ich sitze drin */ this.sKopf = z.sKopf;
		const wind = this.opt.wind || [0.92, -0.38];
		if (this.zug.G.visible) {
			if (an !== this.nacht) { this.nacht = an; this.zug.nacht(an); }
			this.zug.setze(z.sKopf, z.sKopf, z.richtung || (z.phase === 'halt' ? 1 : 0), HIDE, dt, plan.dampf(z), z.v, wind);
			this.zug.kasten(z.sKopf, HIDE, this.kasten);
			let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const k of this.kasten) { x0 = Math.min(x0, k.x - k.l / 2 - 1); x1 = Math.max(x1, k.x + k.l / 2 + 1); z0 = Math.min(z0, k.z - k.l / 2 - 1); z1 = Math.max(z1, k.z + k.l / 2 + 1); } this.zugBox = [x0, z0, x1, z1];
			if (an > 0.05 && this.T?.licht && this.kasten.length && z.sKopf > HIDE + 10) { const f = pose(z.sKopf - 1); this.licht.p.set(f.x + f.tx * 3, f.y + 2.2, f.z + f.tz * 3); this.licht.staerke = this.licht.basis * an; this.T.licht.push(this.licht); }
		} else { this.kasten.length = 0; this.zugBox = null; }
		// Ton
		const dZug = this.zug.G.visible ? this.naechsterAbstand(kam) : 1e9;
		this.ton.update(dt, z, lp, dKam, dZug, kam, plan.dampf(z), plan, 0);
	}
	naechsterAbstand(kam) { let m = 1e9; for (const k of this.kasten) m = Math.min(m, Math.hypot(kam.x - k.x, kam.z - k.z) - k.l / 2); return Math.max(0, m); }
}
