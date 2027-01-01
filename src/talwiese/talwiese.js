// Talwiese (11.12.2026, Wunsch): Platz am Teich zwischen Osterwieck und Stötterlingen (Spielkoordinaten um x -4436, z -1013).
// Sitzecke mit Feuer und zwei Bänken, Ruderboot, Hängematten-Wäldchen am steilen Hang mit Joint-Minispiel, schöner Teich mit Enten,
// geheime Schleuse in der Nordwest-Ecke (Richtung Lütgenrode) hinunter in eine unterirdische Halle (Schießstand, Paintball, Hoverbikes), Aufzug zurück.
// Dieses Modul verbindet die Teile mit main.js: Boden/Kollision/Sicht für die Welt, Sitzplätze, Steuerung (Boot, Hängematte, Waffen,
// Hoverbike, Fahrten), Hinweise, Kamera, Licht unter Tage, Mehrspieler-Stand (Feld „tw“ im Stand jedes Spielers).
// Daten: daten/talwiese.json (werkzeug/talwiese_daten.py). Modelle: modelle.js, Halle: halle.js.
import * as THREE from 'three';
import { setzeSperre, fuegeSperreHinzu } from './sperre.js';
import { TwTon, nachAbstand } from './ton.js';
import { Natur } from './natur.js';
import { Sitzecke } from './sitzecke.js';
import { Boot } from './boot.js';
import { Wald } from './wald.js';
import { Unterwelt } from './unterwelt.js';
import { Spiele } from './spiele.js';
import { Luke } from './luke.js';           // 14.12.2026: Hangar-Schacht und Bodenluke
import { LUKE } from './ausbau.js';
import { Wettkampf } from './wettkampf.js'; // Runden, Ranglisten, Sieger für alle Spiele der Halle
import { Neu } from './spiele_neu.js';      // Lichtjagd, Lava-Parcours, Hoverball, Kartrennen, Paintball-Runde, Anschluss Sektor B
import { Raumspiele } from './spiele_raum.js'; // Kino-Quiz, Tresor knacken
import { Bewohner } from './bewohner.js';   // Wissenschaftler und Roboter im Labor
import { Dicht } from './dicht.js';         // 15.12.2026: dichter Wald, Luke nur von oben zu sehen
import { Gewerbe } from './gewerbe.js';     // 15.12.2026: Gewerbeflächen mit Gabelstapler und Paletten auf der Karte
import { Lager } from './lager.js';         // 15.12.2026: Paletten und Kisten mit Physik (Lager, Hallenecken)

export const dreheY = (r, x, z) => [x * Math.cos(r) + z * Math.sin(r), -x * Math.sin(r) + z * Math.cos(r)]; // lokal → Welt (wie rotation.y)
export const zurueckY = (r, x, z) => [x * Math.cos(r) - z * Math.sin(r), x * Math.sin(r) + z * Math.cos(r)]; // Welt → lokal
export const winkelDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const zumWinkel = (von, nach, anteil) => von + winkelDiff(nach, von) * anteil;

// Mitte der Bodenluke in der Welt (aus der Lage des Durchlasses, wie in unterwelt.js: Halle 121 m hinter dem Durchlass)
export function lukenMitte(dl) { const th = Math.atan2(Math.cos(dl.r), -Math.sin(dl.r)), [x, z] = dreheY(th, LUKE.x, LUKE.z); return [dl.x - Math.sin(dl.r) * 121 + x, dl.z - Math.cos(dl.r) * 121 + z]; }
// Daten früh laden (vor den Kacheln der Gegend), damit die Sperrkreise für Bäume und Büsche schon gelten
let datenVersprechen = null;
export function ladeTalwieseDaten() {
	if (!datenVersprechen) datenVersprechen = fetch('daten/talwiese.json').then(r => r.ok ? r.json() : null).then(d => { if (d) { setzeSperre(d.sperre); fuegeSperreHinzu(...lukenMitte(d.durchlass), 27); } return d; }).catch(() => null);
	return datenVersprechen;
}

// api: { scene, camera, renderer, welt, ich, andere, kam, grund, sonne, himmelLicht, steuer, tasten, pad, touch, kurzTipp, allein, netz, tageszeit() }
export async function starteTalwiese(api) {
	const d = await ladeTalwieseDaten();
	if (!d) { console.warn('Talwiese: daten/talwiese.json fehlt'); return null; }
	const T = new Talwiese(api, d);
	await T.baue();
	return T;
}

class Talwiese {
	constructor(api, d) {
		this.api = api; this.d = d; this.W = d.teich.w;
		this.gruppe = new THREE.Group(); this.gruppe.name = 'talwiese'; api.scene.add(this.gruppe);
		this.mitte = new THREE.Vector3(-4440, d.teich.w, -1010);
		this.ton = new TwTon();
		this.modus = null;         // { art, von: Teil, … } – solange gesetzt, steuert die Talwiese die Figur
		this.blocker = [];         // feste Hindernisse an der Oberfläche: { x, z, r } (Kreis) oder { x, z, r: dreh, hx, hz, oben, obj } (Kasten)
		this.licht = [];           // Lichtquellen dieses Bildes: { p: Vector3, farbe, staerke, weit }
		this.zeit = 0;
		// Teichufer als Liste für Punkt-im-Teich
		const p = d.teich.p; this.poly = []; for (let i = 0; i < p.length; i += 2) this.poly.push([p[i], p[i + 1]]);
		this.tasteQ = false;
		this.ueberblende = null;   // { t, dauer, hin: true = dunkel werden, fertig }
	}

	async baue() {
		const T = this;
		this.natur = new Natur(T);
		this.sitzecke = new Sitzecke(T);
		this.boote = [new Boot(T, 0)];
		for (const h of this.bootPlaetze(2)) this.boote.push(new Boot(T, this.boote.length, h));
		this.wald = new Wald(T);
		this.unterwelt = new Unterwelt(T);
		await this.unterwelt.baue();
		this.spiele = new Spiele(T);
		this.luke = new Luke(T);
		this.dicht = new Dicht(T, this.api.welt.boden.bind(this.api.welt)); // vor welteinbau: die echte Bodenart der Welt
		this.teile = [this.natur, this.sitzecke, ...this.boote, this.wald, this.unterwelt, this.spiele, this.luke, this.dicht];
		// 14.12.2026: Wettkämpfe, neue Spiele, Bewohner – ein Fehler dort darf die Talwiese nicht aufhalten
		try { this.wettkampf = new Wettkampf(T); this.neu = new Neu(T); this.raumspiele = new Raumspiele(T); this.bewohner = new Bewohner(T); this.teile.push(this.wettkampf, this.neu, this.raumspiele, this.bewohner); }
		catch (e) { console.warn('Talwiese-Ausbau nicht geladen:', e); }
		try { this.lager = new Lager(this); this.teile.push(this.lager); } catch (e) { console.warn('Lager nicht geladen:', e); }
		try { this.gewerbe = new Gewerbe(this); this.teile.push(this.gewerbe); } catch (e) { console.warn('Gewerbeflächen nicht geladen:', e); }
		// Punktlichter: drei Stück, jedes Bild an die nächsten Lichtquellen gesetzt (feste Anzahl, sonst übersetzt three.js die Shader neu)
		this.lampen = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffa040, 0, 20, 1.6); this.api.scene.add(l); return l; });
		this.baueAnzeige();
		this.welteinbau();
		this.eingaben();
	}

	// Steuerkreuz bzw. X gehören gerade einem Fahrzeug (Stapler-Gabel, Ball-Buggy) und lösen weder Fahrzeug-Menü noch Licht noch Sprung aus (main.js fragt hier)
	kreuzFrei() { return !!this.spiele?.fuhrpark?.kreuzFrei?.(); }
	xFrei() { return !!this.spiele?.fuhrpark?.xFrei?.(); }
	// Das Boot, um das es gerade geht: meins, sonst eins auf Fahrt durch die Schleuse, sonst das erste
	get boot() { const b = this.boote; return (this.modus?.art === 'boot' && this.modus.von) || b.find(x => x.fahrt) || b.find(x => x.ort === 'fahrt') || b[0]; }
	// Liegeplätze für weitere Boote: neben dem ersten am Ufer (Bug im Wasser, Heck am Land, nicht an Bank oder Feuer)
	bootPlaetze(zahl) {
		const b = this.d.boot, qx = Math.cos(b.r), qz = -Math.sin(b.r), aus = [];
		const vx = Math.sin(b.r + Math.PI), vz = Math.cos(b.r + Math.PI); // Richtung Bug (zum Wasser)
		for (const off of [1.9, -1.9, 3.8, -3.8, 5.7, -5.7, 7.6, -7.6]) {
			if (aus.length >= zahl) break;
			for (const schub of [0, 0.6, -0.6, 1.2]) {
				const x = b.x + qx * off + vx * schub, z = b.z + qz * off + vz * schub;
				const bug = this.imTeich(x + vx * 1.6, z + vz * 1.6), heck = this.imTeich(x - vx * 1.6, z - vz * 1.6);
				const frei = this.blocker.every(k => Math.hypot(k.x - x, k.z - z) > (k.hx !== undefined ? Math.hypot(k.hx, k.hz) : k.r) + 1.4);
				if (bug && !heck && frei && this.uferAbstand(x, z) < 1.3) { aus.push({ x, z, r: b.r }); break; }
			}
		}
		return aus;
	}

	// ---------- Welt: Boden, Kollision, Sicht ----------
	welteinbau() {
		const w = this.api.welt, T = this;
		const boden = w.boden.bind(w), block = w.blockiert.bind(w), sicht = w.sichtBlockiert.bind(w);
		w.boden = (x, z, y, weit) => T.luke.boden(x, z, y) || T.unterwelt.boden(x, z, y) || (Math.abs(x - T.mitte.x) < 160 && Math.abs(z - T.mitte.z) < 160 && T.unterwelt.stegBoden(x, z, y)) || boden(x, z, y, weit);
		w.blockiert = (x, z, r = 0.35, y) => { const u = T.blockiert(x, z, r, y); return u === undefined ? block(x, z, r, y) : u; }; // y: Höhe dessen, der fragt (Hubschrauber)
		w.sichtBlockiert = (x, y, z) => { const l = T.luke.sicht(x, y, z); if (l !== undefined) return l; const u = T.unterwelt.sicht(x, y, z); return u === undefined ? sicht(x, y, z) : u; };
		w.decke = (x, z, y) => T.luke.decke(x, z, y); // Decke über einem Fluggerät: Hallendecke, geschlossene Luke
	}
	// undefined = die Welt entscheidet; null = frei (unter Tage); sonst das Hindernis
	blockiert(x, z, r, y) {
		const l = this.luke.blockiert(x, z, r, y ?? this.api.ich.pos.y); if (l !== undefined) return l; // Schachtwände, Lichtschranke der offenen Luke
		const u = this.unterwelt.blockiert(x, z, r, y); if (u !== undefined) return u;
		if (Math.abs(x - this.mitte.x) > 160 || Math.abs(z - this.mitte.z) > 160) return undefined;
		for (const b of this.blocker) {
			if (b.hx === undefined) { if ((x - b.x) ** 2 + (z - b.z) ** 2 < (b.r + r) ** 2) return b.obj || b; continue; }
			const [lx, lz] = zurueckY(b.r, x - b.x, z - b.z);
			if (Math.abs(lx) < b.hx + r && Math.abs(lz) < b.hz + r) return b.obj || b;
		}
		return undefined;
	}
	// Sitzplätze der Talwiese (Bänke) für die Hinsetz-Funktion
	sitze(x, z, r) {
		const aus = [];
		for (const s of this.sitzecke.sitze) { const a = Math.hypot(s.x - x, s.z - z); if (a <= r) aus.push({ ...s, abstand: a }); }
		return aus;
	}

	imTeich(x, z, rand = 0) {
		const P = this.poly; let drin = false;
		for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
			const [ax, az] = P[i], [bx, bz] = P[j];
			if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) drin = !drin;
		}
		if (!drin || rand <= 0) return drin;
		return this.uferAbstand(x, z) >= rand;
	}
	uferAbstand(x, z) {
		let best = 1e9; const P = this.poly;
		for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
			const [ax, az] = P[j], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
			best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
		}
		return best;
	}
	hoehe(x, z) { return this.api.welt.hoehe(x, z); }
	dunkel() { return !!this.api.tageszeit()?.dunkel; }

	// ---------- Steuerung ----------
	lenkt() { return !!this.modus; }
	steuere(dt, jetzt) {
		const m = this.modus; if (!m) return;
		if (this.api.ich.imAuto >= 0) { this.beende(true); return; }
		m.von.steuere(dt, jetzt);
	}
	setzeModus(m) { // m = { art, von, ... } oder null
		const alt = this.modus; this.modus = m;
		if (alt && alt.von !== m?.von) alt.von.verlassen?.(alt);
	}
	beende(hart = false) { const m = this.modus; if (!m) return; this.modus = null; m.von.verlassen?.(m, hart); }
	// E / Y: Talwiese-Aktion. true = erledigt (main.js macht dann nichts weiter)
	einAus() {
		if (this.modus) { this.modus.von.einAus?.(this.modus); return true; }
		const a = this.angebot(); if (!a) return false;
		a.tue(); return true;
	}
	// Eingabe-Fokus (15.12.2026, Wunsch: „Solange man in diesem Spiel ist, wird die Standardsteuerung überbrückt“): Ein Minispiel mit eigenem Fenster
	// (Tresor, Kater) ist exklusiv; dann gehören ihm alle Tasten und alle Controller-Eingaben (padSteuer), die Standardsteuerung
	// (Fahrzeugmenü, Karte, Hupe, Laufen …) ist gesperrt. B / Esc schließt. Alle anderen Modi (Boot, Hoverbike …) sperren nur Steuerkreuz hoch/runter.
	exklusiv() { const m = this.modus; return !!(m && (m.von.exklusiv?.(m) || m.art === 'kater')); }
	padFokus(pad, dt, jetzt) {
		const m = this.modus; if (!m) return false;
		if (m.von.padSteuer) return !!m.von.padSteuer(m, pad, dt, jetzt);
		if (m.art === 'kater') { // Kater-Minispiel (hoefe/kater.js): Steuerkreuz/Schultertasten wechseln den Handgriff, A = Jetzt!, B/Y/Menü = fertig
			const k = m.von, K = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, MENUE: 9, HOCH: 12, RUNTER: 13, LINKS: 14, RECHTS: 15 };
			if (pad.gedrueckt(K.LINKS) || pad.gedrueckt(K.LB) || pad.gedrueckt(K.HOCH)) k.waehle(k.akt - 1);
			if (pad.gedrueckt(K.RECHTS) || pad.gedrueckt(K.RB) || pad.gedrueckt(K.X) || pad.gedrueckt(K.RUNTER)) k.waehle(k.akt + 1);
			if (pad.gedrueckt(K.A)) k.jetzt();
			if (pad.gedrueckt(K.B) || pad.gedrueckt(K.Y) || pad.gedrueckt(K.MENUE)) this.beende();
			return true;
		}
		return false;
	}
	padSperrt() { return !!this.modus; } // Steuerkreuz hoch/runter (Licht, Fahrzeugmenü) gehört dem Modus
	springe() { if (!this.modus) return false; this.modus.von.springe?.(this.modus); return true; }
	// das nächste Angebot (Boot, Hängematte, Aufzug, Waffe, Hoverbike …) in Reichweite: { abstand, text, tue }
	angebot() {
		const ich = this.api.ich; if (ich.imAuto >= 0 || ich.bank) return null;
		let best = null;
		for (const t of this.teile) { const a = t.angebot?.(ich.pos); if (a && (!best || a.abstand < best.abstand)) best = a; }
		return best;
	}
	tipp(geraet) {
		const taste = geraet === 'pad' ? 'Y' : geraet === 'handy' ? '' : 'E';
		if (this.modus) return this.modus.von.tipp?.(this.modus, geraet) || '';
		const a = this.angebot(); return a ? (taste ? taste + ': ' : '') + a.text : '';
	}
	// Kamera (Verfolger): { ziel: Vector3, abstand } oder null
	kamZiel() { return this.modus?.von.kamZiel?.(this.modus) || null; }
	// Ego-Sicht: Auge setzen (true = erledigt)
	ego(auge, dt) { return !!this.modus?.von.ego?.(this.modus, auge, dt); }

	// ---------- Eingaben (Maus, Tasten) für Hängematte, Waffen ----------
	eingaben() {
		const T = this, c = this.api.renderer.domElement;
		const maus = (e, an) => { if (!T.modus || T.api.zustand() !== 'spiel') return; if (document.pointerLockElement !== c && e.target !== c) return; T.modus.von.maus?.(T.modus, e.button, an); };
		document.addEventListener('mousedown', e => maus(e, true));
		document.addEventListener('mouseup', e => { if (T.modus) T.modus.von.maus?.(T.modus, e.button, false); }); // loslassen immer weitergeben
		addEventListener('blur', () => { if (T.modus) for (const k of ['KeyQ', 'KeyF']) T.modus.von.taste?.(T.modus, k, false); });
		addEventListener('keydown', e => {
			if (e.repeat || !T.modus || e.target instanceof HTMLInputElement) return;
			T.modus.von.taste?.(T.modus, e.code, true);
		});
		addEventListener('keyup', e => { if (T.modus) T.modus.von.taste?.(T.modus, e.code, false); });
	}

	// ---------- Anzeige: Überblendung, Fadenkreuz, Leiste, Punkte ----------
	baueAnzeige() {
		const div = (css, html = '') => { const e = document.createElement('div'); e.style.cssText = css; e.innerHTML = html; document.body.appendChild(e); return e; };
		this.schwarz = div('position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:40;transition:none');
		this.kreuz = div('position:fixed;left:50%;top:50%;width:26px;height:26px;margin:-13px 0 0 -13px;pointer-events:none;z-index:30;display:none',
			'<svg width="26" height="26" viewBox="0 0 26 26"><circle cx="13" cy="13" r="7" fill="none" stroke="#fff" stroke-width="1.6" opacity=".85"/><path d="M13 1v7M13 18v7M1 13h7M18 13h7" stroke="#fff" stroke-width="1.6" opacity=".85"/><circle cx="13" cy="13" r="1.4" fill="#ff5a3c"/></svg>');
		this.leiste = div('position:fixed;left:50%;bottom:22%;width:260px;height:16px;margin-left:-130px;border:2px solid rgba(255,255,255,.85);border-radius:9px;pointer-events:none;z-index:30;display:none;overflow:hidden;background:rgba(0,0,0,.35)',
			'<div style="position:absolute;top:0;bottom:0;background:rgba(80,255,120,.45)"></div><div style="position:absolute;top:-2px;bottom:-2px;width:4px;background:#fff;box-shadow:0 0 6px #fff"></div>');
		this.tafel = div('position:fixed;right:14px;top:120px;padding:8px 12px;border-radius:8px;background:rgba(10,14,22,.72);color:#e8f4ff;font:600 14px/1.4 system-ui,sans-serif;pointer-events:none;z-index:30;display:none;min-width:150px;border:1px solid rgba(120,220,255,.35)');
		this.knoepfe = div('position:fixed;right:18px;bottom:190px;display:none;flex-direction:column;gap:10px;z-index:31');
	}
	zeigeKreuz(an) { this.kreuz.style.display = an ? 'block' : 'none'; }
	// Kraftleiste: wert 0..1 (Zeiger), gut = [von, bis] (grüner Bereich) oder null = aus
	zeigeLeiste(wert, gut) {
		if (wert === null) { this.leiste.style.display = 'none'; return; }
		this.leiste.style.display = 'block';
		const [feld, zeiger] = this.leiste.children;
		feld.style.left = (gut[0] * 100) + '%'; feld.style.width = ((gut[1] - gut[0]) * 100) + '%';
		zeiger.style.left = 'calc(' + (wert * 100) + '% - 2px)';
	}
	zeigeTafel(html) { if (!html) { this.tafel.style.display = 'none'; return; } this.tafel.style.display = 'block'; this.tafel.style.right = this.api.touch.aktiv ? '84px' : '14px'; if (this.tafel.innerHTML !== html) this.tafel.innerHTML = html; }
	// Handy-Knöpfe für die aktuelle Tätigkeit: [{ text, an(), aus() }]
	zeigeKnoepfe(liste) {
		const k = this.knoepfe, schluessel = liste ? liste.map(b => b.text).join('|') : '';
		if (!liste || !this.api.touch.aktiv) { k.style.display = 'none'; k.dataset.s = ''; return; }
		k.style.display = 'flex';
		if (k.dataset.s === schluessel) return;
		k.dataset.s = schluessel; k.replaceChildren();
		for (const b of liste) {
			const e = document.createElement('button'); e.textContent = b.text;
			e.style.cssText = 'width:86px;height:86px;border-radius:50%;border:2px solid rgba(255,255,255,.7);background:rgba(20,30,40,.55);color:#fff;font:700 15px system-ui;touch-action:none';
			e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); b.an?.(); });
			e.addEventListener('pointerup', ev => { ev.preventDefault(); ev.stopPropagation(); b.aus?.(); });
			e.addEventListener('pointercancel', () => b.aus?.());
			k.appendChild(e);
		}
	}
	// Schwarzblende: hin = dunkel werden; fertig() wird aufgerufen, wenn es ganz dunkel bzw. wieder hell ist
	blende(hin, dauer = 0.6, fertig = null) { this.ueberblende = { t: 0, dauer, hin, fertig }; }

	// ---------- Mehrspieler ----------
	stand() {
		const s = {};
		for (const t of this.teile) t.stand?.(s);
		return Object.keys(s).length ? s : undefined;
	}
	// Stand eines Mitspielers (s.tw), falls vorhanden
	netzNachricht(m) { for (const t of this.teile) t.netz?.(m); } // Nachrichten an die Teile (z. B. 'jr': gemeinsamer Joint, fallstein/spiele.js)
	twVon(s) { return s && s.da && s.tw && typeof s.tw === 'object' ? s.tw : null; }

	// ---------- jedes Bild (nach den Mitspielern) ----------
	update(dt, jetzt) {
		this.zeit += dt;
		if (this.modus && this.api.ich.imAuto >= 0) this.beende(true); // per Fahrzeug-Menü ins Auto: Boot/Hängematte freigeben
		const kam = this.api.camera.position;
		const nah = Math.hypot(kam.x - this.mitte.x, kam.z - this.mitte.z) < 900 || (kam.y < -3 && !!this.unterwelt?.nah(kam.x, kam.z)); // Fix 14.12.: tiefes Gelände anderswo ist keine Unterwelt
		this.gruppe.visible = nah;
		this.licht.length = 0;
		for (const t of this.teile) t.update?.(dt, jetzt, nah);
		// Überblendung
		const u = this.ueberblende;
		if (u) {
			u.t += dt; const f = Math.min(1, u.t / u.dauer);
			this.schwarz.style.opacity = String(u.hin ? f : 1 - f);
			if (f >= 1) { this.ueberblende = null; u.fertig?.(); }
		}
		// Geräusche
		const zuFeuer = Math.min(kam.distanceTo(this.sitzecke.feuerOrt), kam.distanceTo(this.wald.feuerOrt));
		this.ton.update(dt, { feuer: nah ? nachAbstand(zuFeuer, 26) * (this.dunkel() ? 1 : 0.7) : 0, halle: this.unterwelt.inHalle(kam) ? 1 : 0, wasser: Math.max(this.unterwelt.wasserTon(kam), this.ilseTon || 0), maschine: Math.max(this.unterwelt.maschine, this.luke.maschine) });
	}
	// Licht: nach tageszeit.update (die setzt Sonne und Himmel alle 2 s neu)
	nachLicht() {
		const kam = this.api.camera.position;
		this.unterwelt.licht(kam);
		// drei nächste Lichtquellen
		const q = this.licht.map(l => ({ l, d: l.p.distanceTo(kam) - (l.weit || 15) * 0.3 })).sort((a, b) => a.d - b.d);
		this.lampen.forEach((lampe, i) => {
			const e = q[i]?.l;
			if (!e || q[i].d > 120) { lampe.intensity = 0; return; }
			lampe.position.copy(e.p); lampe.color.set(e.farbe); lampe.intensity = e.staerke; lampe.distance = e.weit || 15;
		});
	}
}
