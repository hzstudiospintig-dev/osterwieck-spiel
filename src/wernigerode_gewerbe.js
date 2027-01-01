// Wernigerode, Paket C (31.12.2026): Gewerbe und Besonderes – Luftfahrtmuseum, Brauerei (Marke abgewandelt), Bürgerpark mit Miniaturenpark und Erlebnistürmen, Burghotel, Sporthotel, Autobahnmeisterei.
// Hüllen aus LoD2 (daten/wernigerode_gewerbe.json, werkzeug/wernigerode_gewerbe_erzeuge.py), Aussehen nach Commons-/Betreiberfotos und Luftbild (nur angesehen); Quellen im Kopf der Teildateien.
// Seit 31.12. (Mittag) ist jedes Gebiet eine eigene Einheit (daten/wernigerode_gebiete.json): eigene Mitte, eigener Kasten, eigene Sichtweite je Grafikstufe, eigenes Höhenbild (wernigerode_hoehe_<gebiet>.bin),
// eigene Kollision; gebaut wird in Häppchen (Generator) und weit weg wieder entsorgt. Eingehängt über src/main.js (ORTE: „wrGewerbe“), NICHT mehr über wernigerode_bahn.js.
//   const g = new WernigerodeGewerbe(welt, scene); await g.lade(); g.verbinde(T) – update(dt, jetzt) jedes Bild
import * as THREE from 'three';
import { Sperren } from './hoefe/bau.js';
import { ST } from './wernigerode_bahn_bau.js';
import { bahnStoffe } from './wernigerode_bahn_stoffe.js';
import { brockenStoffe } from './brocken_stoffe.js';
import { wernigerodeStoffe } from './wernigerode_stoffe.js';
import { SamG, gewerbeStoffe } from './wernigerode_gewerbe_stoffe.js';
import { HoeheBild, hoeheVon, abstandKasten, imKasten, entsorge, arbeite, stufenZaehler, stufeName, KLEIN, nachtWert } from './wernigerode_gebiete.js';
import { museum } from './wernigerode_gewerbe_museum.js';
import { brauerei } from './wernigerode_gewerbe_brauerei.js';
import { park } from './wernigerode_gewerbe_park.js';
import { hotels } from './wernigerode_gewerbe_hotels.js';
import { meisterei } from './wernigerode_gewerbe_meisterei.js';

let DATEN = null; try { DATEN = await (await fetch('daten/wernigerode_gewerbe.json')).json(); } catch (e) { console.warn('wernigerode_gewerbe.json fehlt', e.message); }
export const GEWERBE_IDS = DATEN ? Object.values(DATEN.orte).flat().map(b => b.id) : [];

// Gebiet → Bauer (Generator: gibt nach Teilschritten ab); O = Gebäude des Gebiets
const BAUER = {
	museum: { daten: O => ({ luftfahrt: O.luftfahrt }), bau: function* (W, c, GM, GD, O) { museum(W, c, GM, GD, O); } },
	brauerei: { daten: O => ({ brauerei: O.brauerei }), bau: function* (W, c, GM, GD, O) { yield* brauerei(W, c, GM, GD, O); } },
	park: { daten: O => ({ minipark: O.minipark }), bau: function* (W, c, GM, GD, O) { park(W, c, GM, GD, O); } },
	hotelBurg: { daten: O => ({ hotel_b: O.hotel_b }), bau: function* (W, c, GM, GD, O) { hotels(W, c, GM, GD, O); } },
	hotelSport: { daten: O => ({ hotel_a: O.hotel_a }), bau: function* (W, c, GM, GD, O) { hotels(W, c, GM, GD, O); } },
	meisterei: { daten: O => ({ autobahn: O.autobahn }), bau: function* (W, c, GM, GD, O) { meisterei(W, c, GM, GD, O); } },
};

export class WernigerodeGewerbe {
	constructor(welt, scene, opt = {}) {
		this.welt = welt; this.scene = scene; this.T = null; this.opt = opt; this.kamera = opt.kamera || null; this.bereit = false; this.einheiten = []; this.stufeStand = 0; this.nacht = 0; this.lodIds = [];
		const block = welt.blockiert.bind(welt);
		welt.blockiert = (x, z, r = 0.35, y) => this.blockiert(x, z, r, y) || block(x, z, r, y);
	}
	verbinde(T) { this.T = T; T?.teile?.push(this); }
	async lade(url = 'daten/wernigerode_gebiete.json') {
		const g = await (await fetch(url)).json(); this.lodIds = GEWERBE_IDS;
		for (const [name, def] of Object.entries(g.gebiete)) {
			const B = BAUER[name]; if (!B) continue;
			this.einheiten.push({ name, def, box: def.box, bild: new HoeheBild(def.hoehe), zustand: 'leer', gen: null, sperren: new Sperren(), gruppe: null, fern: null, nah: null, klein: false, nacht: 0, welt: this.welt, opt: this.opt, T: null, B, bauMs: 0, bauLangsterMs: 0, bauBilder: 0, tris: 0 });
		}
		this.bereit = true;
	}
	blockiert(x, z, r, y) { for (const U of this.einheiten) if (U.zustand !== 'leer' && imKasten(x, z, U.box, 4)) { const o = U.sperren.pruefe(x, z, r); if (o) return o; } return null; }
	update(dt, jetzt) {
		if (!this.bereit || !DATEN) return;
		const kam = this.kamera || this.T?.api?.camera?.position; if (!kam) return;
		const stufe = stufeName(this.welt), z = stufenZaehler(this.welt);
		if (z !== this.stufeStand) { this.stufeStand = z; for (const U of this.einheiten) if (U.zustand !== 'leer') this.freigeben(U); }
		const an = nachtWert(this.welt, this.opt); this.nacht = an;
		let baut = null, nahster = 1e9;
		for (const U of this.einheiten) {
			U.nacht = an; U.T = this.T; const d = abstandKasten(kam.x, kam.z, U.box), sicht = U.def.sicht[stufe] ?? U.def.sicht.mittel, nah = U.def.nah[stufe] ?? U.def.nah.mittel;
			if (U.zustand === 'leer') {
				if (d > sicht || (this.T && this.T.api.zustand() !== 'spiel')) continue;
				if (U.bild.zustand === 'leer') U.bild.lade(); if (U.bild.zustand === 'laedt') continue;
				if (d < nahster) { nahster = d; baut = U; }
			} else if (U.zustand === 'baut') { if (d < nahster) { nahster = d; baut = U; } }
			else if (U.zustand === 'da') { if (d > sicht * 1.3) { this.freigeben(U); continue; } U.nah.visible = d < nah; U.gruppe.visible = true; }
		}
		// nur ein Gebiet je Bild bauen (nächstes zuerst)
		if (baut) {
			if (baut.zustand === 'leer') this.starte(baut, stufe);
			const t0 = performance.now(), r = arbeite(baut.gen, KLEIN.has(stufe) ? 3 : 5), ms = performance.now() - t0; baut.bauBilder++; baut.bauLangsterMs = Math.max(baut.bauLangsterMs, ms);
			if (r.fertig) { this.fertig(baut); }
		}
		if (this.einheiten.some(U => U.zustand === 'da') && ST.S) { const S = ST.S, n = an; if (S.glasK) { S.glasK.emissiveIntensity = n * 0.7; S.glasA.emissiveIntensity = n * 0.95; S.glasB.emissiveIntensity = n * 0.55; S.lampeA.emissiveIntensity = n * 1.7; S.pfuetze.opacity = n * 1.0; } }
	}
	stSetze(U, c) { ST.W = U; ST.c = c; ST.hy = c.hoehe; ST.klein = U.klein; ST.sperren = U.sperren; }
	starte(U, stufe) {
		U.klein = KLEIN.has(stufe); U.bauStart = performance.now(); U.bauLangsterMs = 0; U.bauBilder = 0; U.sperren = new Sperren(); U.zustand = 'baut';
		const r = this.T?.api?.renderer || this.opt.renderer, klein = U.klein, hy = hoeheVon(this.welt);
		const c = { welt: this.welt, scene: this.scene, hoehe: hy, stufe, klein, fern: null, nah: null };
		U.gen = (function* (self) {
			ST.klein = klein; ST.hy = hy; ST.S = bahnStoffe(r, klein, { ...brockenStoffe(r, klein), ...wernigerodeStoffe(r, klein) }); self.stSetze(U, c);
			const SG = gewerbeStoffe(ST.S, klein), GM = new SamG(SG), GD = new SamG(SG), O = U.B.daten(DATEN.orte);
			const gen = U.B.bau(U, c, GM, GD, O);
			for (;;) { self.stSetze(U, c); const q = gen.next(); if (q.done) break; yield; }
			self.stSetze(U, c);
			const G = new THREE.Group(); G.name = 'wr-gewerbe-' + U.name; G.visible = false; U.fern = GM.gruppe('gewerbe-masse'); U.nah = GD.gruppe('gewerbe-detail'); G.add(U.fern, U.nah);
			// Nacht: Schriftzüge leuchten schwach (U.nacht aus nachtWert, jedes Bild beim Zeichnen)
			U.nah.traverse(o => { if (o.isMesh && o.material === SG.schildG) o.onBeforeRender = () => { SG.schildG.emissiveIntensity = (U.nacht || 0) * 0.55; }; });
			let t = 0; U.aufrufe = 0; for (const grp of [U.fern, U.nah]) grp.traverse(o => { if (o.isMesh) { U.aufrufe++; const g = o.geometry; t += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); U.tris = Math.round(t);
			U.gruppe = G; self.scene.add(G);
		})(this);
	}
	fertig(U) { U.zustand = 'da'; U.gen = null; U.bauMs = performance.now() - U.bauStart; }
	freigeben(U) { if (U.gruppe) { entsorge(U.gruppe); U.gruppe = U.fern = U.nah = null; } U.gen = null; U.zustand = 'leer'; U.sperren = new Sperren(); }
}
