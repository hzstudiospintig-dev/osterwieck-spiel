// Höfe: gemeinsame Grundlage eines Hofs – Lage, Bau in Schritten (erst wenn der Spieler in die Nähe kommt), Lauffläche, Sperren,
// Aufräumen der Kachel (Häuser, Bäume, Zäune der Welt, die auf dem Grundstück stünden).
import * as THREE from 'three';
import { GRAD, Bau, stoffe } from './bau.js';

// Liegt (x, z) im Vieleck p = [[x, z], …]?
export function imVieleck(x, z, p) {
	let drin = false;
	for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const ax = p[i][0], az = p[i][1], bx = p[j][0], bz = p[j][1]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) drin = !drin; }
	return drin;
}
export const huelle = p => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return [x0, z0, x1, z1]; };
// Örtliches Achsenkreuz wie in werkzeug/sonderbauten_erzeuge.py: u längs (dreh Grad, 0 = Osten, positiv dreht nach Norden), v quer (bei 0 Grad nach Süden)
export function rahmen(x0, z0, dreh) {
	const a = dreh * GRAD, l = [Math.cos(a), -Math.sin(a)], q = [Math.sin(a), Math.cos(a)];
	const F = (u, v) => [x0 + l[0] * u + q[0] * v, z0 + l[1] * u + q[1] * v];
	F.dreh = dreh; F.l = l; F.q = q; F.zurueck = (x, z) => [(x - x0) * l[0] + (z - z0) * l[1], (x - x0) * q[0] + (z - z0) * q[1]];
	return F;
}
const nr = (i, j) => (i + 512) * 1024 + (j + 512);

export class Hof {
	// mitte = [x, z], radius = Umkreis in m, der das ganze Grundstück fasst; grund = Vielecke [[x, z], …], die das Grundstück ausmachen
	constructor(H, name, mitte, radius, grund) {
		this.H = H; this.name = name; this.mx = mitte[0]; this.mz = mitte[1]; this.radius = radius; this.grund = grund; this.grundBox = grund.map(huelle);
		this.gebaut = false; this.aktiv = false; this.schritte = null; this.gruppe = null; this.B = null;
		this.flaechen = [];   // Laufflächen: { p: [[x, z]…], box, b: Belag, y: (x, z) → Höhe oder leer = Gelände }
	}
	get api() { return this.H.T.api; }
	get welt() { return this.H.T.api.welt; }
	inBox(x, z, rand = 0) { return Math.abs(x - this.mx) < this.radius + rand && Math.abs(z - this.mz) < this.radius + rand; }
	aufGrund(x, z) { for (let i = 0; i < this.grund.length; i++) { const b = this.grundBox[i]; if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && imVieleck(x, z, this.grund[i])) return true; } return false; }
	hoehe(x, z) { return this.welt.hoehe(x, z); }
	// Lauffläche eintragen (Reihenfolge = Rang: die zuerst eingetragene gilt)
	flaeche(p, b, y = null) { this.flaechen.push({ p, box: huelle(p), b, y }); }
	// null = die Welt entscheidet
	boden(x, z) {
		if (!this.aktiv || !this.inBox(x, z)) return null;
		for (const f of this.flaechen) { const b = f.box; if (x < b[0] || x > b[2] || z < b[1] || z > b[3] || !imVieleck(x, z, f.p)) continue; return { y: f.y ? f.y(x, z) : this.hoehe(x, z) + 0.02, b: f.b }; }
		return null;
	}
	blockiert(x, z, r) { if (!this.aktiv || !this.inBox(x, z, 3)) return null; return this.B.sperren.pruefe(x, z, r); }
	// Stehen die Kacheln unter dem Grundstück (Gelände geladen)?
	kachelnDa() {
		const w = this.welt, K = w.K || 250;
		for (const b of this.grundBox) for (const [x, z] of [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]]) { const i = Math.floor(x / K), j = Math.floor(z / K); if (w.gibt && !w.gibt.has(nr(i, j))) continue; const t = w.kacheln?.get(nr(i, j)); if (!t || t.zustand !== 'da' || t.unfertig) return false; }
		return true;
	}
	stufe() { return this.welt.letzteStufe?.name || 'mittel'; }
	// jedes Bild: bauen, wenn der Spieler nah ist (ein Schritt je Bild), sonst nur ein-/ausblenden
	pflege(kam) {
		const d = Math.hypot(kam.x - this.mx, kam.z - this.mz);
		if (!this.gebaut) {
			if (d > this.radius + 420 || this.api.zustand() !== 'spiel' || !this.kachelnDa()) return d;
			if (!this.schritte) { this.B = new Bau(); this.St = stoffe(this.api.renderer, ['minimal', 'niedrig'].includes(this.stufe())); this.gruppe = new THREE.Group(); this.gruppe.name = 'hof-' + this.name; this.api.scene.add(this.gruppe); this.schritte = this.plan(this.stufe()); }
			const s = this.schritte.shift(); s(); this.aktiv = true;
			if (!this.schritte.length) { this.gebaut = true; this.fertig?.(); }
			return d;
		}
		this.gruppe.visible = d < this.radius + 750;
		return d;
	}
	// die bis hier gesammelten Flächen als Gitter in die Szene
	lege(name, schatten = true) { const g = this.B.gruppe(this.St, this.name + '-' + name, schatten && !['minimal', 'niedrig'].includes(this.stufe())); this.gruppe.add(g); return g; }

	// ---------- Kachel aufräumen (vor dem Bau der Kachel, welt_sonderbauten.bereinige) ----------
	bereinige(t, d) {
		const K = this.welt.K, x0 = t.i * K, z0 = t.j * K;
		if (x0 > this.mx + this.radius || x0 + K < this.mx - this.radius || z0 > this.mz + this.radius || z0 + K < this.mz - this.radius) return;
		if (d.haeuser) d.haeuser = d.haeuser.filter(h => { const m = h.m || (h.w?.length ? h.w[0].o : null); return !m || !this.aufGrund(m[0], m[1]); });
		if (d.zaeune) d.zaeune = d.zaeune.filter(z => { for (let i = 0; i < z.p.length; i += 2) if (this.aufGrund(z.p[i], z.p[i + 1])) return false; return true; });
		if (d.sitze) d.sitze = d.sitze.filter(s => !this.aufGrund(s[0], s[1]));
		// Wege der Welt, die ganz auf dem Grundstück liegen (z. B. eine in OpenStreetMap eingetragene Hofzufahrt), fallen weg: der Hof hat eigene Flächen
		if (d.wege) { d.wege = d.wege.filter(w => { for (let i = 0; i < w.p.length; i += 2) if (!this.aufGrund(w.p[i], w.p[i + 1])) return true; return false; }); t.wege = d.wege; }
		// Gras-Raster der Kachel (2-m-Felder): auf dem Grundstück wächst das Gras der Welt nur, wo der Hof Rasen hat
		if (t.gras) { const v = t.grasV || [0, 0]; for (let ze = 0; ze < 125; ze++) for (let sp = 0; sp < 125; sp++) { const x = x0 + v[0] + sp * 2 + 1, z = z0 + v[1] + ze * 2 + 1; if (this.inBox(x, z) && this.aufGrund(x, z)) t.gras[ze * 125 + sp] = this.rasenBei?.(x, z) ? 1 : 0; } }
		this.formeGelaende?.(t);
	}
}
