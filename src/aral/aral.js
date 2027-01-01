// Aral-Halle im Spiel (28.12.2026): hängt das Gebäude (halle.js) in die Welt (Boden, Sperren) und wie die Höfe an die Talwiese (Taste E, Hinweise, Netzfeld „tw“).
// Benutzbar: Kaffee, Bockwurst, Muffin, Limo holen · Musik umschalten · Hebebühnen hoch und runter · überall hinsetzen. Alles sehen und hören alle Mitspieler gleich.
// Netz: al = [Version, Musik, Hebebühnen als Bits] (die höchste Version gilt, auch für Nachzügler) · kf = [Ware, am Mund 0/1]
import * as THREE from 'three';
import { Halle, F, Y0, DREH } from './halle.js';
import { Musik, STILE } from './musik.js';
import { AUTOS, BUEHNEN } from './innen.js';
import { baueGegenstand, halteGegenstand, handFrei, WAREN } from './ware.js';

const HUB = 1.75, PAUSE = 5.5; // Hub der Bühnen (m), Sekunden zwischen zwei Schlucken

export function starteAral(T) { return T ? new Aral(T) : null; }

class Aral {
	constructor(T) {
		this.T = T; this.halle = new Halle(this); this.musik = new Musik();
		this.v = 0; this.auf = BUEHNEN.map(b => b.auf);
		this.ware = null; this.fremd = new Map(); this.autos = []; this.wartend = []; this.laut = 0; this.klar = 0;
		const w = T.api.welt, h = this.halle, boden = w.boden.bind(w), block = w.blockiert.bind(w);
		this.grund = (x, z) => boden(x, z, 0)?.y ?? w.hoehe(x, z); // Hof ohne Halle: hier setzen die Schwellen an
		w.boden = (x, z, y, weit) => h.boden(x, z, y) || boden(x, z, y, weit);
		w.blockiert = (x, z, r = 0.35, y) => h.blockiert(x, z, r, y) || block(x, z, r, y);
		T.teile.push(this);
	}
	drinnen() { return this.halle.gebaut && !!this.halle.drinnen(this.T.api.camera.position); }
	fertig(h) { h.buehnen = BUEHNEN.map((b, i) => ({ ...b, h: this.auf[i] ? HUB : 0 })); this.wartend = AUTOS.slice(); } // alle Autos auf allen Stufen (29.12.2026, vorher auf Minimal/Niedrig nur vier)

	// ---------- Angebote (E / Y / Handy-Knopf) ----------
	angebot(p) {
		const h = this.halle; if (!h.gebaut || !h.inBox(p.x, p.z) || p.y > 1.5) return null;
		let best = null, wo = null;
		for (const q of h.punkte) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d <= q.weit && (!best || d < best) && !(q.art === 'ware' && this.ware?.typ === q.typ)) { best = d; wo = q; } }
		if (!wo) return null;
		if (wo.art === 'ware') return { abstand: best, text: WAREN[wo.typ].holen, tue: () => this.nimm(wo.typ) };
		if (wo.art === 'musik') { const neu = (this.musik.art + 1) % STILE.length; return { abstand: best, text: 'Musik: ' + STILE[this.musik.art] + ' → ' + STILE[neu], tue: () => { this.musik.art = neu; this.v++; } }; }
		return { abstand: best, text: 'Hebebühne ' + (this.auf[wo.i] ? 'runter' : 'hoch'), tue: () => { this.auf[wo.i] = this.auf[wo.i] ? 0 : 1; this.v++; this.T.ton?.zisch?.(0.06, 1.6); } };
	}
	nimm(typ) { this.ware?.g.removeFromParent(); this.ware = { typ, g: baueGegenstand(typ), t: 0, z: 0 }; this.T.api.kurzTipp(WAREN[typ].dank, 1800); this.T.ton?.fang?.(true); }

	// ---------- Mehrspieler ----------
	get bits() { return this.auf.reduce((b, a, i) => b | a << i, 0); }
	stand(s) { if (this.v) s.al = [this.v, this.musik.art, this.bits]; if (this.ware) s.kf = [this.ware.typ, this.ware.z > 0.4 ? 1 : 0]; }
	abgleich() {
		const ich = String(this.T.api.ich.id);
		for (const s of this.T.api.andere.values()) {
			const a = this.T.twVon(s)?.al; if (!Array.isArray(a) || a.length !== 3 || !a.every(Number.isInteger) || a[1] < 0 || a[1] >= STILE.length) continue;
			const anders = a[1] !== this.musik.art || a[2] !== this.bits;
			if (a[0] > this.v || (a[0] === this.v && anders && String(s.id) < ich)) { this.v = a[0]; this.musik.art = a[1]; this.auf = this.auf.map((_, i) => a[2] >> i & 1); }
		}
	}
	leute() { const a = this.T.api, aus = [a.ich.pos]; for (const s of a.andere.values()) if (s.da && s.pos) aus.push(s.pos); return aus.filter(Boolean); }

	// ---------- jedes Bild ----------
	update(dt) {
		const a = this.T.api, kam = a.camera.position, h = this.halle, d = h.pflege(kam);
		h.update(dt, d < 130 ? this.leute() : [], d); this.abgleich(); this.klang(dt, kam); this.waren(dt);
		if (!h.gebaut) return;
		if (this.wartend.length && d < 90) this.stelleAuto(this.wartend.shift()); // ein Auto je Bild bauen
		const dreh = Date.now() / 1000 * 0.16 % (Math.PI * 2); // Drehbühnen: nach der Uhr, bei allen gleich
		h.buehnen.forEach((b, i) => { b.h += Math.max(-dt * 0.5, Math.min(dt * 0.5, (this.auf[i] ? HUB : 0) - b.h)); if (h.arme[i]) h.arme[i].position.y = Y0 + b.h; });
		const weit = h.klein() ? 45 : 75;
		for (const e of this.autos) { e.g.visible = d < 75 && Math.hypot(e.g.position.x - kam.x, e.g.position.z - kam.z) < weit; if (e.teller) e.g.rotation.y = dreh + e.u; if (e.buehne !== undefined) e.g.position.y = Y0 + h.buehnen[e.buehne].h; }
		for (const t of h.teller) t.rotation.y = dreh;
	}
	stelleAuto(e) {
		const m = e.baue(), [x, z] = F(e.u, e.v); m.stufen.levels[1].distance = this.halle.klein() ? 5 : 15; // hinter Glas reicht ab 15 m (Handy 5 m) das Fernmodell
		m.gruppe.position.set(x, Y0 + (e.y || 0), z); m.gruppe.rotation.y = (DREH + (e.d || 0)) * Math.PI / 180;
		this.halle.gruppe.add(m.gruppe); this.autos.push({ ...e, g: m.gruppe });
		if (e.buehne !== undefined) this.aufnahme(this.halle.arme[e.buehne], m);
	}
	// Vier Aufnahmeteller auf den Armen der Hebebühne, je Auto so hoch, dass sie den Unterboden berühren (vorher schwebte der Wagen über den Armen)
	aufnahme(arm, m) {
		if (!arm) return;
		m.gruppe.updateMatrixWorld(true); arm.updateMatrixWorld(true); const R = new THREE.Raycaster(), auf = new THREE.Vector3(0, 1, 0), unten = m.gruppe.position.y;
		for (const s of [-1, 1]) for (const e of [-1, 1]) {
			const o = new THREE.Vector3(s * 0.62, 0, e * 1.1); R.set(arm.localToWorld(o.clone()).setY(unten + 0.02), auf); R.far = 0.6;
			const t = R.intersectObject(m.stufen.levels[0].object, true)[0], hoch = Math.min(0.34, Math.max(0.115, t ? t.distance + 0.02 : 0.16)), g = new THREE.CylinderGeometry(0.075, 0.055, hoch - 0.09, 14);
			const teller = new THREE.Mesh(g, this.halle.St.arm); teller.position.set(o.x, 0.09 + (hoch - 0.09) / 2, o.z); teller.name = 'aral-aufnahme'; arm.add(teller);
		}
	}
	// Musik: im Haus klar (Garage am lautesten), draußen dumpf durch die Wand
	klang(dt, kam) {
		const raum = this.halle.gebaut ? this.halle.drinnen(kam) : ''; let soll = raum === 'B' ? 1 : 0.7;
		if (!raum) { const [u, v] = F.zurueck(kam.x, kam.z), ab = Math.hypot(Math.max(-40 - u, 0, u - 15), Math.max(-v, 0, v - 31)) + Math.max(0, kam.y - 5); soll = 0.4 * Math.max(0, 1 - ab / 26) ** 2; }
		this.klar += ((raum ? 1 : 0.12) - this.klar) * Math.min(1, dt * 4); this.laut += (soll - this.laut) * Math.min(1, dt * 3);
		this.musik.update(this.T.api.zustand() === 'spiel' && this.halle.gebaut ? this.laut : 0, this.klar);
	}
	waren(dt) {
		const w = this.ware, ich = this.T.api.ich;
		if (w) {
			w.t += dt; const p = w.t % PAUSE, mund = p > 3.6 && p < 4.9; w.z += ((mund ? 1 : 0) - w.z) * Math.min(1, dt * 5);
			if (w.t / PAUSE >= WAREN[w.typ].schluck) { w.g.removeFromParent(); this.ware = null; this.T.api.kurzTipp(WAREN[w.typ].leer, 1600); handFrei(ich.figur); }
			else if (ich.figur) halteGegenstand(w.g, ich.figur, w.z, ich.imAuto >= 0 || !!this.T.modus);
		}
		const da = new Set();
		for (const s of this.T.api.andere.values()) {
			const kf = this.T.twVon(s)?.kf; if (!Array.isArray(kf) || !WAREN[kf[0]] || !s.figur) continue; da.add(s.id);
			let e = this.fremd.get(s.id); if (!e || e.typ !== kf[0]) { e?.g.removeFromParent(); this.fremd.set(s.id, e = { typ: kf[0], g: baueGegenstand(kf[0]), z: 0 }); }
			e.f = s.figur; e.z += ((kf[1] ? 1 : 0) - e.z) * Math.min(1, dt * 5); halteGegenstand(e.g, s.figur, e.z, s.imAuto >= 0);
		}
		for (const [id, e] of this.fremd) if (!da.has(id)) { e.g.removeFromParent(); handFrei(e.f); this.fremd.delete(id); }
	}
}
