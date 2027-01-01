// Wernigerode, Treffpunkt Dornbergsweg (31.12.2026, Wunsch): Aral-Tankstelle (Dach, Zapfsäulen, Shop, SB-Waschplätze, Staubsauger, Luft/Wasser), „Mc Donaldo’s“ (Restaurant, Drive-in, Terrasse, Parkplatz)
// und das Umfeld im Umkreis von rund 150 m (Autohäuser mit Ausstellungsflächen, Zufahrten, Zäune, Hecken, Laternen, Schilder). Abends Treff: getunte Autos, Leute, Licht, leise Musik.
// Grundlagen (Grundrisse, Straßen, Parkplätze) aus LoD2/OSM: daten/wernigerode_treff.json (werkzeug/wernigerode_treff_erzeuge.py). Gestalt nach Street-View-Notizen (nur angesehen), siehe stand_wrg_e.md.
// Einhängen wie die Aral-Halle in main.js:  wrTreff = starteWrTreff(talwiese);  und im Kachelbau (welt_amt.js, bauAblauf):  wrTreff?.bereinige(t, d)  (siehe Bericht).
// Aufbau: Bau in Schritten (ein Schritt je Bild, erst wenn der Spieler nah ist und die Kacheln stehen), EIN Gitter je Stoff für alles Feste (wenige Zeichenaufrufe), bewegte Teile (Anzeigen, Bürsten,
// Wasser, Leute, Autos) eigene Gitter. Mitspieler sehen alles gleich: Tanken, Waschen, Bestellen und Essen laufen über Zeitstempel im Netzfeld „tw“ (Schlüssel wt).
import * as THREE from 'three';
import { Kontext, imVieleck } from './wernigerode_treff_bau.js';
import { treffStoffe, stelleNacht } from './wernigerode_treff_stoffe.js';
import { baueAral, vorabAral } from './wernigerode_treff_aral.js';
import { baueMc, vorabMc } from './wernigerode_treff_mc.js';
import { baueUmfeld, vorabUmfeld } from './wernigerode_treff_umfeld.js';
import { Essen } from './wernigerode_treff_leben.js';
import { baueAbend } from './wernigerode_treff_abend.js';
import { vorabGruen } from './wernigerode_treff_gruen.js';
import { baueTiere } from './wernigerode_treff_tiere.js';
import { baueInnenLeute } from './wernigerode_treff_innen.js';

const nr = (i, j) => (i + 512) * 1024 + (j + 512);
const SICHT = 700, BAU_RADIUS = 480;


// ---------- Kachelbau-Hook, unabhängig vom Laden der Daten: schon vor welt.lade() einsetzbar (welt.wrTreff = { bereinige: (t, d) => treffBereinige(welt, t, d) }) ----------
// Geschätzte Zäune (daten/zaeune) auf diesen Flächen zeichnet das Spiel nicht: [x, z, x, z, …] je Vieleck (welt_zaeune.js ohneBau)
export const treffZaunfrei = () => vorab().zaun.map(p => p.flat());
const LOD_IDS = new Set(['0003PASx', '0003PAWd', '0003PAZ6', '0003PAWX', '03460499']); // 03460499 = Dach der SB-Wäsche (OSM), ersetzt durch das eigene
let VORAB = null;
const vorab = () => VORAB || (VORAB = (() => { const frei = [], autos = [], zaun = []; for (const v of [vorabAral(), vorabMc(), vorabUmfeld()]) { frei.push(...v.frei); autos.push(...v.autos); zaun.push(...(v.zaun || [])); } return { frei, autos, zaun, gruen: vorabGruen() }; })());
export function treffBereinige(welt, t, d) {
	const K = welt.K, x0 = t.i * K, z0 = t.j * K, cx = 5640, cz = 12610;
	if (x0 > cx + 260 || x0 + K < cx - 260 || z0 > cz + 260 || z0 + K < cz - 260) return;
	const V = vorab(), frei = V.frei;
	if (d.haeuser) d.haeuser = d.haeuser.filter(h => !LOD_IDS.has(String(h.id).slice(-8)));
	const dt = welt.details; if (dt && !dt.wrTreffEingehaengt) { // OSM-Details (Mietbox der SB-Wäsche, Schuppen) im Gelände des Treffpunkts weglassen: der Treffpunkt baut die Waschplätze selbst
		dt.wrTreffEingehaengt = true; const baue = dt.baue.bind(dt);
		dt.baue = (tk, objekte) => baue(tk, objekte.filter(o => o.a !== 'miete' || !frei.some(p => imVieleck(o.x, o.z, p))));
	}
	const drin = (x, z) => frei.some(p => imVieleck(x, z, p)), siebe = (l, breite, teiler) => { if (!l || !l.length || typeof l[0] !== 'number') return l; const neu = []; for (let n = 0; n < l.length; n += breite) if (!drin(x0 + l[n] / teiler, z0 + l[n + 1] / teiler)) for (let k = 0; k < breite; k++) neu.push(l[n + k]); return neu; };
	if (!d.treffDazu) { d.baeume = siebe(d.baeume, 5, 10); d.buesche = siebe(d.buesche, 3, 10); d.autos = siebe(d.autos, 7, 10); }
	if (d.zaeune) { const imZaun = (x, z) => drin(x, z) || V.zaun.some(p => imVieleck(x, z, p)); d.zaeune = d.zaeune.filter(z => { for (let i = 0; i < z.p.length; i += 2) { if (imZaun(z.p[i], z.p[i + 1])) return false; if (i && imZaun((z.p[i] + z.p[i - 2]) / 2, (z.p[i + 1] + z.p[i - 1]) / 2)) return false; } return true; }); } // geschätzte Zäune dicht am Grundstück entfallen: der Treffpunkt baut die echten
	if (d.sitze) d.sitze = d.sitze.filter(s => !drin(s[0], s[1]));
	if (d.laternen) d.laternen = d.laternen.filter(l => !drin(x0 + l[0], z0 + l[2]) && !drin(l[0], l[2]));
	if (d.wege) { d.wege = schneideWege(d.wege, drin); t.wege = d.wege; }
	if (t.gras) { // Belag: kein Gras; Rasen: Gras des Spiels (fehlt es im Raster, bekommt die Zelle den häufigsten Wert der Kachel)
		const v = t.grasV || [0, 0], G = V.gruen; let typ = t.grasTyp; if (!typ) { const z = new Map(); for (let n = 0; n < t.gras.length; n += 7) if (t.gras[n]) z.set(t.gras[n], (z.get(t.gras[n]) || 0) + 1); typ = t.grasTyp = [...z.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 0; }
		for (let ze = 0; ze < 125; ze++) for (let sp = 0; sp < 125; sp++) {
			const x = x0 + v[0] + sp * 2 + 1, z = z0 + v[1] + ze * 2 + 1, i = ze * 125 + sp;
			if (G.rasen.some(p => imVieleck(x, z, p))) { if (!t.gras[i]) t.gras[i] = typ; } else if (G.belag.some(p => imVieleck(x, z, p))) t.gras[i] = 0;
		}
	}
	if (!d.treffDazu) { // eigenes Grün in die Listen der Kachel (Bäume: x, z, Höhe, Kronenradius, Art in Zehntelmetern)
		const G = V.gruen, im = o => Math.floor(o.x / K) === t.i && Math.floor(o.z / K) === t.j; d.baeume = d.baeume || []; d.buesche = d.buesche || [];
		for (const b of G.baeume) if (im(b)) d.baeume.push(Math.round((b.x - x0) * 10), Math.round((b.z - z0) * 10), Math.round(b.h * 10), Math.round(b.r * 10), b.art);
		for (const b of G.buesche) if (im(b)) d.buesche.push(Math.round((b.x - x0) * 10), Math.round((b.z - z0) * 10), Math.round(b.h * 10));
	}
	if (!d.treffDazu) { d.treffDazu = true; for (const a of V.autos) if (Math.floor(a.x / K) === t.i && Math.floor(a.z / K) === t.j) (d.autos = d.autos || []).push(Math.round((a.x - x0) * 10), Math.round((a.z - z0) * 10), a.dreh, a.l, a.b, a.form || 0, a.f); }
}
function schneideWege(wege, drin) {
	const aus = [];
	for (const w of wege) {
		const p = w.p, pts = []; for (let i = 0; i < p.length - 2; i += 2) { const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.ceil(L / 1.0)); for (let k = 0; k < n; k++) pts.push([p[i] + (p[i + 2] - p[i]) * k / n, p[i + 1] + (p[i + 3] - p[i + 1]) * k / n]); } pts.push([p[p.length - 2], p[p.length - 1]]);
		if (!pts.some(q => drin(q[0], q[1]))) { aus.push(w); continue; }
		let lauf = []; const fertig = () => { if (lauf.length >= 2) aus.push({ ...w, p: lauf.flat() }); lauf = []; };
		for (const q of pts) { if (drin(q[0], q[1])) fertig(); else lauf.push(q); } fertig();
	}
	return aus;
}

// Auf die eigene Motorhaube setzen (überall im Spiel): vor dem stehenden Auto steht der Angebot-Text „Auf die Haube setzen“ (Taste E / Y / Knopf „Haube“), die Sitzhaltung ist die der Bank
// (Punkt auf der Haube, Blick nach vorn). Fährt das Auto an, steht man auf. Einsteigen behält Vorrang an den Türen (Seiten); hier gilt nur der Streifen vor dem Kühlergrill.
function haubenSitz(T) {
	const api = T.api, teil = { name: 'haube' };
	const halb = a => (a.halbL ?? (a.modell?.laenge ?? 4.6) / 2), tempo = a => Math.abs(a.fahrt ?? a.tempo ?? 0);
	const zone = (a, p) => { const s = Math.sin(a.richtung), c = Math.cos(a.richtung), dx = p.x - a.pos.x, dz = p.z - a.pos.z, lat = dx * c - dz * s, lz = dx * s + dz * c; return { lat, lz, h: halb(a) }; };
	teil.angebot = p => {
		if (api.ich.imAuto >= 0 || api.ich.bank || !api.autos) return null; let best = null;
		for (const a of api.autos) {
			if (!a?.pos || !a.gespawnt || a.istHeli || a.istFlugzeug || a.istFlug || a.istMoto || tempo(a) > 0.6 || (a.gruppe && !a.gruppe.visible) || Math.abs(p.y - a.pos.y) > 1.2) continue;
			const z = zone(a, p); if (z.lz < z.h + 0.05 || z.lz > z.h + 1.7 || Math.abs(z.lat) > 0.95) continue;
			const s = Math.sin(a.richtung), c = Math.cos(a.richtung), hx = a.pos.x + s * (z.h - 0.95), hz = a.pos.z + c * (z.h - 0.95), d = Math.hypot(p.x - hx, p.z - hz);
			let besetzt = false; for (const o of api.andere.values()) if (o.bank && Math.hypot(o.bank.x - hx, o.bank.z - hz) < 0.6) besetzt = true; if (besetzt) continue;
			const ort = { x: hx, y: a.pos.y + 0.98, z: hz, richtung: a.richtung, art: 'bank', haubeAuto: a.id };
			if (!best || d < best.abstand) best = { abstand: d, text: 'Auf die Haube setzen', kurz: 'Haube', vorrang: true, tue: () => { api.setzeHin(ort); if (api.ich.bank) api.ich.bank.haube = a.id; } };
		}
		return best;
	};
	teil.update = () => { const b = api.ich.bank; if (b?.haube === undefined) return; const a = api.autos.find(q => q.id === b.haube); if (!a || tempo(a) > 0.8 || Math.hypot(a.pos.x - b.ort.x, a.pos.z - b.ort.z) > 2.6) api.steheAuf?.(); };
	return teil;
}
export function starteWrTreff(T) { if (T && !T.haubeDa) { T.haubeDa = true; T.teile.push(haubenSitz(T)); } return T ? new WrTreff(T) : null; }

export class WrTreff {
	constructor(T, opt = {}) {
		this.T = T; this.opt = opt; this.d = null; this.Z = null; this.gebaut = false; this.schritte = null; this.gruppe = null; this.teile = []; this.nacht = 0; this.bauMs = 0; this.bereit = false;
		const w = T.api.welt, boden = w.boden.bind(w), block = w.blockiert.bind(w);
		this.grundY = (x, z) => { const h = w.hoehe(x, z), b = boden(x, z, h + 0.6); return b ? b.y : h; }; // genau der Boden der Kachel daneben (Fahrbahn, Gelände): so enden eigene Beläge bündig, ohne Kante (31.12.)
		w.boden = (x, z, y, weit) => this.boden(x, z, y) || boden(x, z, y, weit);
		w.blockiert = (x, z, r = 0.35, y) => this.blockiert(x, z, r, y) || block(x, z, r, y);
		T.teile.push(this); this.essen = new Essen(T);
		this.laden = this.lade();
	}
	get api() { return this.T.api; }
	get welt() { return this.T.api.welt; }
	async lade(url = 'daten/wernigerode_treff.json') {
		try { this.d = await (await fetch(url)).json(); } catch (e) { console.warn('wernigerode_treff.json fehlt', e.message); return; }
		this.mx = this.d.mitte[0]; this.mz = this.d.mitte[1]; this.lodIds = new Set(this.d.lod_ids);
		this.freiPolys = []; this.autosFest = []; for (const v of [vorabAral(), vorabMc(), vorabUmfeld(this.d)]) { this.freiPolys.push(...v.frei); this.autosFest.push(...v.autos); }
		this.bereit = true;
	}
	stufe() { return this.welt.letzteStufe?.name || 'mittel'; }
	klein() { return ['minimal', 'niedrig'].includes(this.stufe()); }
	// Stehen die Kacheln unter dem Treffpunkt (Gelände geladen)? Im Test ohne Kacheln der Welt: immer ja.
	kachelnDa() {
		const w = this.welt, K = w.K || 250; if (!w.kacheln || (!w.kacheln.size && !w.gibt)) return true;
		for (const [x, z] of [[this.mx, this.mz], [5560, 12540], [5720, 12700]]) { const i = Math.floor(x / K), j = Math.floor(z / K); if (w.gibt && !w.gibt.has(nr(i, j))) continue; const t = w.kacheln.get(nr(i, j)); if (!t || t.zustand !== 'da' || t.unfertig) return false; }
		return true;
	}

	// ---------- Kollision und Boden ----------
	inBox(x, z, r = 0) { return Math.abs(x - this.mx) < 180 + r && Math.abs(z - this.mz) < 190 + r; }
	boden(x, z, y) {
		if (!this.gebaut || !this.inBox(x, z)) return null;
		for (const t of this.teile) { const b = t.boden?.(x, z, y); if (b) return b; }
		let best = null;
		for (const f of this.Z.flaechen) { const b = f.box; if (x < b[0] || x > b[2] || z < b[1] || z > b[3] || !imVieleck(x, z, f.p)) continue; if (!best || f.rang > best.rang) best = f; }
		return best ? { y: best.y(x, z), b: best.b } : null;
	}
	blockiert(x, z, r, y) {
		if (!this.gebaut || !this.inBox(x, z, 3)) return null;
		for (const t of this.teile) { const b = t.blockiert?.(x, z, r, y); if (b) return b; }
		return this.Z.sperren.pruefe(x, z, r);
	}

	// ---------- Kachelbau: ersetzte Häuser, Bäume und Zäune im Gelände des Treffpunkts wegräumen, Parkautos eintragen ----------
	bereinige(t, d) { treffBereinige(this.welt, t, d); }
	// Wege, die durch das Gelände des Treffpunkts laufen, werden an dessen Rand abgeschnitten (innen zeichnet der Treffpunkt Hof und Spuren selbst: keine Gehwege/Bordsteine quer über den Hof)
	schneideWege(wege, drin) { return schneideWege(wege, drin); }
	_alt(wege, drin) {
		const aus = [];
		for (const w of wege) {
			const p = w.p, pts = []; for (let i = 0; i < p.length - 2; i += 2) { const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.ceil(L / 1.0)); for (let k = 0; k < n; k++) pts.push([p[i] + (p[i + 2] - p[i]) * k / n, p[i + 1] + (p[i + 3] - p[i + 1]) * k / n]); } pts.push([p[p.length - 2], p[p.length - 1]]);
			if (!pts.some(q => drin(q[0], q[1]))) { aus.push(w); continue; }
			let lauf = []; const fertig = () => { if (lauf.length >= 2) aus.push({ ...w, p: lauf.flat() }); lauf = []; };
			for (const q of pts) { if (drin(q[0], q[1])) fertig(); else lauf.push(q); } fertig();
		}
		return aus;
	}

	// ---------- Bau ----------
	plan() {
		const klein = this.klein(), S = treffStoffe(this.api.renderer, klein);
		const Z = this.Z = new Kontext(S, this.grundY, this.welt); Z.d = this.d; Z.klein = klein; Z.stufe = this.stufe(); Z.api = this.api; Z.T = this.T; Z.wr = this;
		let MC; const teil = (name, mod, ...a) => () => { try { const r = mod(Z, ...a); if (r) { r.name = name; this.teile.push(r); } } catch (e) { console.error('Treff ' + name, e); } };
		return [
			() => teil('aral', baueAral)(), () => { MC = baueMc(Z); }, () => MC[0](), () => MC[1](), () => MC[2](), () => teil('mc', () => MC[3]())(), () => teil('umfeld', baueUmfeld)(),
			() => teil('tiere', baueTiere)(), () => teil('innenleute', baueInnenLeute)(),
			() => { const a = this.teile.find(t => t.name === 'aral'), m = this.teile.find(t => t.name === 'mc'); if (a && m) try { const t = baueAbend(Z, a.info.A, m.info.M); this.teile.push(t); } catch (e) { console.error('Treff Abend', e); } },
			() => {
				const M = Z.M; this.gruppe = M.gruppe('wr-treff', !klein, true); this.gruppe.name = 'wr-treff'; this.api.scene.add(this.gruppe);
				if (this.T.sitzecke?.sitze) for (const s of Z.sitze) this.T.sitzecke.sitze.push(s); // Bänke, Tische, Hocker: Hinsetzen wie überall (Taste E)
				for (const t of this.teile) t.hinzu?.(this.gruppe); this.gebaut = true; this.bauMs = performance.now() - this.t0; this.beiFertig?.();
			},
		];
	}
	pflege(kam) {
		const d = Math.hypot(kam.x - this.mx, kam.z - this.mz);
		if (!this.gebaut) {
			if (!this.bereit || d > BAU_RADIUS || this.api.zustand() !== 'spiel' || !this.kachelnDa()) return d;
			if (!this.schritte) { this.t0 = performance.now(); this.schritte = this.plan(); }
			const s = this.schritte.shift(); if (s) s();
			return d;
		}
		this.gruppe.visible = d < SICHT; return d;
	}

	// ---------- jedes Bild ----------
	update(dt, jetzt) {
		const a = this.api, kam = a.camera.position, d = this.pflege(kam);
		if (!this.gebaut || d > SICHT) return;
		const an = Math.min(1, Math.max(0, ((this.welt.S?.laterne?.emissiveIntensity ?? this.opt.nachtWert ?? 0) - 0.4) / 1.2));
		this.nacht += (an - this.nacht) * Math.min(1, dt * 2); if (Math.abs(an - this.nacht) < 0.004) this.nacht = an;
		stelleNacht(this.Z.S, this.nacht);
		for (const t of this.teile) t.update?.(dt, jetzt, d);
		this.essen.update(dt);
		this.lichterSetzen();
	}
	// Punktlichter für Figuren und Autos in der Nähe (nachts): die drei nächsten nimmt die Talwiese
	lichterSetzen() { if (this.nacht < 0.15 || !this.T.licht) return; for (const l of this.Z.lichter) { l.p ||= new THREE.Vector3(l.x, l.y, l.z); this.T.licht.push({ p: l.p, staerke: l.staerke * this.nacht, basis: l.staerke, farbe: l.farbe, weit: l.weit }); } }
	// E / Y / Handy-Knopf (Talwiese): nächstes Angebot
	angebot(p) {
		if (!this.gebaut || !this.inBox(p.x, p.z)) return null;
		let best = null; for (const t of this.teile) { const a = t.angebot?.(p); if (a && (!best || a.abstand < best.abstand)) best = a; } return best;
	}
	stand(s) { for (const t of this.teile) t.stand?.(s); this.essen.stand(s); }
	netz(m) { for (const t of this.teile) t.netz?.(m); }
	sitze(x, z, r) { return this.gebaut ? this.Z.sitze.filter(s => Math.hypot(s.x - x, s.z - z) < r).map(s => ({ ...s, abstand: Math.hypot(s.x - x, s.z - z) })) : []; }
	drinnen() { return false; }
}
