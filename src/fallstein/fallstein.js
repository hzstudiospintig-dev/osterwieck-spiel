// Fallstein (14.12.2026, Wunsch): die Dreieckshütte am Kleinen Fallstein (Schutzhütte mit Blick auf Bühne und Rhoden, Spielkoordinaten
// x −4961, z −4442 (Kachel −20/−18; am 15.12. von x −1265 / z −2511 hierher versetzt, Wunsch: dort stand in den Daten das „Bushäuschen“), offene Seite nach Nordosten
// zur Doppelbank mit Tisch Richtung Rhoden) und ihr Geheimnis. Wer in die Hütte bis nach hinten zum roten Mülleimer geht, steigt die
// Leiter an der Rückwand hoch – und die hört nicht auf: 30 m darüber schwebt „Wolke 7“, eine Felseninsel mit Feuerschale, Sofa, Hängematten,
// sieben Freunden, Hund, Minispielen und Aussicht auf Osterwieck, Harz und Brocken (insel.js, freunde.js, spiele.js).
// Von außen ist nichts zu sehen: Die Insel wird nur gezeichnet, solange man selbst oben ist; Mitspieler oben sind für die unten unsichtbar.
// Dieses Modul hängt sich als weiteres Teil an die Talwiese (deren Steuerung, Hinweise, Überblendung, Lichter und Mehrspieler-Feld „tw“
// es mitbenutzt) und in die Welt (Boden, Sperren, Sitzplätze). Rückweg: Luke auf der Insel (E) – oder Taste R wie überall.
import * as THREE from 'three';
import { fuegeSperreHinzu } from '../talwiese/sperre.js';
import { dreheY, zurueckY } from '../talwiese/talwiese.js';
import { nachAbstand } from '../talwiese/ton.js';
import { B as BEL } from '../fahrzeuge/untergrund.js';
import { baueHuette, HUETTE } from './huette.js';
import { baueGrenzturm, TURM } from './grenzturm.js';
import { baueHuettenNatur, DOSIS } from './natur.js';
import { baueInsel, inselBoden, begehbar, ORTE } from './insel.js';
import { Freunde } from './freunde.js';
import { Spiele } from './spiele.js';
import { Klang } from './ton.js';
import { baueDichtwald } from '../dichtwald.js';

const V3 = THREE.Vector3;
// Lage nach Vorgabe (15.12.2026): dort steht in den Kacheldaten (k_-20_-18, sitze) ein „Wartehäuschen“ (Art 3, Mitte −4963,3 / −4441,4, Blick 136°) – das ist in Wirklichkeit
// die Dreieckshütte. Das Häuschen wird beim Kachelbau weggelassen (unten, baueSitze), die Hütte steht an seiner Stelle und blickt wie es nach Nordosten, zum Picknicktisch (−4952,9 / −4448,8).
export const HUETTE_ORT = { x: -4961.0, z: -4442.0, auf: [0.695, -0.719], haus: null };
const DREH = Math.atan2(HUETTE_ORT.auf[0], HUETTE_ORT.auf[1]); // rotation.y der Hütte: eigenes +z = offene Seite
const HOCH = 30;                                                 // so weit schwebt die Insel über der Hütte
// Bäume, Büsche und Bewuchs der Welt bleiben um die Hütte weg (eigene Pflanzen, natur.js) – gilt ab dem Laden dieses Moduls
fuegeSperreHinzu(TURM.x, TURM.z, 8); // Platz für den Grenzturm (grenzturm.js)
fuegeSperreHinzu(HUETTE_ORT.x, HUETTE_ORT.z, 8.5); // der Picknicktisch (12 m entfernt) bleibt unberührt

// Lichtermeer bei Nacht: Orte ringsum [x, z, Lichter, Streuung in m] (Lage aus OpenStreetMap). Die Welt zeichnet so weit entfernte Kacheln nicht,
// deshalb stehen die Lichtpunkte auf der echten Sichtlinie, aber näher (innerhalb der Sichtweite). Dazu das rote Blinklicht auf dem Brocken.
const ORTSLICHTER = [[47, -198, 240, 480], [-2883, -1019, 30, 160], [-3834, -2924, 24, 140], [-3166, 129, 34, 170], [-3941, -5149, 28, 150], [-5074, -3076, 30, 160], [-5669, -3312, 22, 130],
	[379, 2482, 26, 150], [3169, 1360, 30, 170], [4675, -1900, 28, 160], [-3335, -7277, 20, 130], [2059, -7621, 20, 130], [4583, -5807, 30, 170], [-6288, -755, 14, 110],
	[3273, 4911, 30, 180], [-3218, 7429, 30, 180], [-5780, 4697, 26, 160], [1586, 7440, 26, 160], [-1776, 11220, 90, 520]];
const BROCKEN = [-6262, 1022, 18847]; // x, Höhe über der Stadtmitte, z

// T = die Talwiese (liefert Steuerung, Anzeige, Lichter). Rückgabe: das Fallstein-Objekt oder null.
export function starteFallstein(T) {
	if (!T) return null;
	return new Fallstein(T);
}

class Fallstein {
	constructor(T) {
		this.T = T; const a = T.api;
		// Das „Wartehäuschen mit Baum in der Mitte“ der Kacheldaten (sitze, Art 3) fällt weg – dort steht jetzt die Hütte. (Dauerhaft gehört das in baue_stadt.py: Eintrag [−4963.26, −4441.38, 136, 3, 0] in k_-20_-18 streichen.)
		const W = a.welt;
		if (W.baueSitze && !W.ohneHuetteSitz) { const alt = W.baueSitze.bind(W); W.baueSitze = (t, liste) => alt(t, (liste || []).filter(s => !(s[3] === 3 && Math.hypot(s[0] - HUETTE_ORT.x, s[1] - HUETTE_ORT.z) < 14))); W.ohneHuetteSitz = true; }
		// … und was die Welt dort sonst an Kleinbauten erkannt hat (Schuppen aus dem Höhenmodell, welt_details.js)
		const D = a.welt.details;
		if (D?.baue && !D.ohneFallstein) { const alt = D.baue.bind(D); D.baue = (t, o) => alt(t, (o || []).filter(e => !(e.a === 'schuppen' && Math.hypot(e.x - HUETTE_ORT.x, e.z - HUETTE_ORT.z) < 8))); D.ohneFallstein = true; }
		this.turm = null; this.turmSperren = [];     // DDR-Grenzturm (baut sich in der Nähe)
		this.unten = null; this.insel = null;       // Hütte + Natur / Insel: entstehen erst, wenn man in die Nähe kommt
		this.C = new V3(HUETTE_ORT.x, 0, HUETTE_ORT.z + 2); // Ursprung der Insel (Höhe folgt beim Bau der Hütte)
		this.oben = false;                          // bin ich auf der Insel?
		this.scharf = true;                         // Eingang löst nur aus, wenn man seit dem letzten Mal draußen war
		this.fest = 0; this.sperren = []; this.sitzListe = [];
		this.klang = new Klang();
		this.welteinbau();
		T.teile.push(this);
	}
	stufe() { return this.T.api.welt.letzteStufe?.name || 'mittel'; }
	welt(x, y, z) { return new V3(this.C.x + x, this.C.y + y, this.C.z + z); }           // Inselmaß → Welt
	lokal(v) { v.x -= this.C.x; v.y -= this.C.y; v.z -= this.C.z; return v; }             // Welt → Inselmaß (ändert v)
	huetteLokal(x, z) { return zurueckY(DREH, x - HUETTE_ORT.x, z - HUETTE_ORT.z); }      // Welt → Maß der Hütte [quer, längs]

	// ---------- Welt: Boden, Sperren, Sitzplätze ----------
	welteinbau() {
		const w = this.T.api.welt, F = this, T = this.T;
		const boden = w.boden.bind(w), block = w.blockiert.bind(w), sitze = T.sitze.bind(T);
		w.boden = (x, z, y, weit) => F.boden(x, z, y) || boden(x, z, y, weit);
		w.blockiert = (x, z, r = 0.35, y) => { const u = F.blockiert(x, z, r, y); return u === undefined ? block(x, z, r, y) : u; };
		T.sitze = (x, z, r) => { const aus = sitze(x, z, r); for (const s of F.sitzListe) { const d = Math.hypot(s.x - x, s.z - z); if (d <= r && (s.oben === F.oben)) aus.push({ ...s, abstand: d }); } return aus; };
	}
	// Lauffläche: oben die Insel (nur solange ich oben bin), unten das Pflaster der Hütte. null = die Welt entscheidet
	boden(x, z, y) {
		if (this.oben && this.insel) {
			const h = inselBoden(x - this.C.x, z - this.C.z);
			if (h !== null && y !== undefined && y > this.C.y - 2.5) return { y: this.C.y + h, b: BEL.WIESE };
			return null;
		}
		if (!this.unten || Math.abs(x - HUETTE_ORT.x) > 12 || Math.abs(z - HUETTE_ORT.z) > 12) return null;
		const [lx, lz] = this.huetteLokal(x, z), hb = HUETTE.breit / 2 + 0.3, v = HUETTE.tief / 2 + HUETTE.vorplatz, h = -HUETTE.tief / 2;
		// auf dem Pflaster und dem Vorplatz eben; ringsum 1,5 m weit sanft zum Gelände auslaufen (kein Absatz, an dem man hängen bleibt)
		const aus = Math.max(Math.abs(lx) - hb, lz - v, h - lz, 0); if (aus >= 1.5) return null;
		const g = this.T.api.welt.hoehe(x, z), k = 1 - aus / 1.5;
		const soll = this.unten.y - this.unten.gefaelle * THREE.MathUtils.clamp(lz - HUETTE.tief / 2, 0, HUETTE.vorplatz); // der Vorplatz fällt zum Gelände hin ab
		return { y: Math.max(g, g + (soll - g) * k), b: BEL.PFLASTER };
	}
	// undefined = die Welt entscheidet; null = frei; sonst das Hindernis
	blockiert(x, z, r) {
		if (this.turm && !this.oben && Math.abs(x - TURM.x) < 12 && Math.abs(z - TURM.z) < 12) {
			for (const b of this.turmSperren) { const [lx, lz] = zurueckY(b.r, x - b.x, z - b.z); if (Math.abs(lx) < b.hx + r && Math.abs(lz) < b.hz + r) return b.obj; }
		}
		if (this.oben && this.insel) {
			const lx = x - this.C.x, lz = z - this.C.z;
			if (Math.abs(lx) > 60 || Math.abs(lz - 8) > 60) return undefined; // weit weg von der Insel gilt die Welt (Fahrzeuge, Tiere)
			if (!begehbar(lx, lz, r)) return this.rand;
			return this.inselSperre(lx, lz, r);
		}
		if (!this.unten || Math.abs(x - HUETTE_ORT.x) > 45 || Math.abs(z - HUETTE_ORT.z) > 45) return undefined;
		for (const b of this.sperren) {
			if (b.hx === undefined) { if ((x - b.x) ** 2 + (z - b.z) ** 2 < (b.r + r) ** 2) return b.obj; continue; }
			const [lx, lz] = zurueckY(b.r, x - b.x, z - b.z);
			if (Math.abs(lx) < b.hx + r && Math.abs(lz) < b.hz + r) return b.obj;
		}
		return undefined;
	}
	// Hindernis auf der Insel (Inselmaß) oder null
	inselSperre(lx, lz, r) {
		for (const b of this.insel.sperren) {
			if (b.hx === undefined ? (lx - b.x) ** 2 + (lz - b.z) ** 2 < (b.r + r) ** 2 : Math.abs(lx - b.x) < b.hx + r && Math.abs(lz - b.z) < b.hz + r) return b.obj || (b.obj = b.sitz ? { sitz: 'bank', oben: this.C.y + b.sitz, f: [], box: [0, 0, 0, 0] } : { fallstein: true });
		}
		return null;
	}

	// ---------- Bau: unten (Hütte, Natur), oben (Insel, Freunde, Spiele) ----------
	baueUnten() {
		const T = this.T, w = T.api.welt, hoehe = (x, z) => w.hoehe(x, z);
		const g = new THREE.Group(); g.name = 'fallstein'; T.api.scene.add(g);
		const H = baueHuette();
		// Bodenhöhe: höchster Geländepunkt unter Hütte und Vorplatz, damit das Pflaster nirgends im Hang verschwindet
		let y = -1e9; for (const lx of [-2.6, 0, 2.6]) for (const lz of [-2.6, 0, 2.6]) { const [ox, oz] = dreheY(DREH, lx, lz); y = Math.max(y, hoehe(HUETTE_ORT.x + ox, HUETTE_ORT.z + oz)); }
		y += 0.05;
		H.gruppe.position.set(HUETTE_ORT.x, y, HUETTE_ORT.z); H.gruppe.rotation.y = DREH; g.add(H.gruppe);
		// Vorplatz (Rasengittersteine): zum Gelände an seiner Vorderkante hin neigen
		const [vx, vz] = dreheY(DREH, 0, HUETTE.tief / 2 + HUETTE.vorplatz), gefaelle = THREE.MathUtils.clamp((y - hoehe(HUETTE_ORT.x + vx, HUETTE_ORT.z + vz)) / HUETTE.vorplatz, -0.05, 0.3);
		H.vorplatz.rotation.x = Math.atan(gefaelle);
		const wand = { haus: true, oben: y + 5 };
		for (const [lx, lz, hx, hz] of H.sperren) { const [ox, oz] = dreheY(DREH, lx, lz); this.sperren.push({ x: HUETTE_ORT.x + ox, z: HUETTE_ORT.z + oz, r: DREH, hx, hz, obj: wand }); }
		for (const s of H.sitze) { const [ox, oz] = dreheY(DREH, s.x, s.z); this.sitzListe.push({ x: HUETTE_ORT.x + ox, y: y + H.sitzHoehe, z: HUETTE_ORT.z + oz, richtung: DREH + s.quer * Math.PI / 2, art: 'bank', oben: false }); }
		// Pflanzen ringsum: nicht auf Hütte und Vorplatz, nicht auf Wegen und Äckern (die trockene Heide zählt in den Bodendaten als „Schotter“ = kein grünes Gras im Luftbild)
		const weg = [[-4977.2, -4464.8], [-4967, -4456.2], [-4955.6, -4445], [-4937.2, -4429.1], [-4918.8, -4415.7], [-4900.8, -4403.7]]; // Feldweg neben der Hütte: kein Baum darauf, auch wenn seine Kachel noch nicht steht
		const aufWeg = (x, z) => weg.some((a, n) => { const b = weg[n + 1]; if (!b) return false; const dx = b[0] - a[0], dz = b[1] - a[1], f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * f, z - a[1] - dz * f) < 2.4; });
		const frei = (x, z) => { if (aufWeg(x, z)) return false; const [lx, lz] = this.huetteLokal(x, z); if (Math.abs(lx) < 3.3 && lz > -3.3 && lz < 7) return false; for (const [dx, dz] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) { const b = w.boden.call(w, x + dx, z + dz).b; if (b !== BEL.WIESE && b !== BEL.SCHOTTER && b !== BEL.KEIN) return false; } return true; };
		const N = baueHuettenNatur({ mitte: HUETTE_ORT, hoehe, frei, stufe: this.stufe() }); g.add(N.gruppe);
		for (const [x, z] of N.birken) this.sperren.push({ x, z, r: 0.16, obj: { baum: true } });
		// 15.12.2026 (Auftrag 9): ringsum dichter Wald mit Büschen, Farn und Gras (die Hütte bleibt in ihrer Lichtung)
		const D = baueDichtwald({ welt: w, mitte: HUETTE_ORT, radius: 44, rMin: 11, stufe: this.stufe(), saat: 1265, frei: (x, z) => Math.hypot(x - HUETTE_ORT.x, z - HUETTE_ORT.z) > 11 && frei(x, z) });
		if (D) { g.add(D.gruppe); for (const b of D.baeume) this.sperren.push({ x: b.x, z: b.z, r: b.r, obj: { baum: true } }); this.dicht = D; }
		this.unten = { gruppe: g, y, gefaelle, eingang: (() => { const [ox, oz] = dreheY(DREH, 0, HUETTE.tief / 2 + 1.6); return new V3(HUETTE_ORT.x + ox, y, HUETTE_ORT.z + oz); })() };
		this.C.y = y + HOCH;
	}
	// DDR-Grenzturm (Wunsch 15.12.2026: x −5329, z −4727, Kachel −22/−19): Betonturm mit kleinem Kasten, nur zum Ansehen
	baueTurm() {
		const T = this.T, w = T.api.welt, t = baueGrenzturm(), hoehe = (x, z) => w.hoehe(x, z);
		let y = -1e9; for (const lx of [-5, -2.5, 0, 2.5, 5]) for (const lz of [-3, 0, 3]) { const [ox, oz] = dreheY(TURM.dreh, lx, lz); y = Math.max(y, hoehe(TURM.x + ox, TURM.z + oz)); }
		y += 0.08;
		t.gruppe.position.set(TURM.x, y, TURM.z); t.gruppe.rotation.y = TURM.dreh; T.api.scene.add(t.gruppe);
		const wand = { haus: true, oben: y + t.hoehe };
		for (const [lx, lz, hx, hz] of t.sperren) { const [ox, oz] = dreheY(TURM.dreh, lx, lz); this.turmSperren.push({ x: TURM.x + ox, z: TURM.z + oz, r: TURM.dreh, hx, hz, obj: wand }); }
		// Unterholz und Gras ringsum (wie im übrigen Fallstein), nicht auf dem Bauwerk
		const frei = (x, z) => { if (Math.hypot(x - TURM.x, z - TURM.z) <= 8) return false; const b = w.boden.call(w, x, z).b; return b === BEL.WIESE || b === BEL.SCHOTTER || b === BEL.KEIN; };
		const D = baueDichtwald({ welt: w, mitte: TURM, radius: 34, rMin: 8, stufe: this.stufe(), saat: 5329, frei });
		if (D) { T.api.scene.add(D.gruppe); for (const b of D.baeume) this.turmSperren.push({ x: b.x, z: b.z, r: 0, hx: b.r, hz: b.r, obj: { baum: true } }); this.turmWald = D; }
		this.turm = { gruppe: t.gruppe, y };
	}
	baueOben() {
		const T = this.T, stufe = this.stufe(), I = this.insel = baueInsel(stufe, T);
		I.gruppe.position.copy(this.C); I.gruppe.visible = false; T.api.scene.add(I.gruppe);
		this.rand = { fallstein: true, rand: true };
		this.freunde = new Freunde(this, I, DOSIS[stufe] ?? 0.5);
		this.spiele = new Spiele(this);
		// Sitzplätze oben: Bank am Ausguck (drei Plätze, Blick nach Süden)
		for (const q of [-0.56, 0, 0.56]) this.sitzListe.push({ x: this.C.x + ORTE.bank[0] + q, y: this.C.y + 0.46, z: this.C.z + ORTE.bank[1], richtung: 0, art: 'bank', oben: true });
		I.gruppe.updateMatrixWorld(true);
		this.baueLichtermeer(DOSIS[stufe] ?? 0.5);
	}
	baueLichtermeer(menge) {
		const a = this.T.api, auge = this.welt(0, 1.6, 12), grenze = (a.scene.fog?.far || 900) * 0.8, p = [], z = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711);
		const setze = (x, y, zz) => { const d = new V3(x, y, zz).sub(auge), weit = Math.hypot(d.x, d.z); d.multiplyScalar(Math.min(1, grenze / weit)); p.push(auge.x + d.x, auge.y + d.y, auge.z + d.z); };
		for (const [x, zz, zahl, streu] of ORTSLICHTER) for (let i = 0; i < Math.round(zahl * Math.min(1, 0.4 + menge)); i++) { const w = z() * 6.283, r = streu * Math.sqrt(z()); setze(x + Math.cos(w) * r, 1 + z() * 6, zz + Math.sin(w) * r); }
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
		this.lichtermeer = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffc98a, size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9, depthWrite: false }));
		p.length = 0; setze(...BROCKEN); const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
		this.brocken = new THREE.Points(bg, new THREE.PointsMaterial({ color: 0xff3020, size: 4, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }));
		this.lichtermeer.frustumCulled = this.brocken.frustumCulled = false; this.lichtermeer.visible = this.brocken.visible = false;
		a.scene.add(this.lichtermeer, this.brocken);
	}

	// ---------- hoch und runter ----------
	steigeHoch() {
		const T = this.T, ich = T.api.ich;
		this.scharf = false;
		T.setzeModus({ art: 'leiter', von: this, t: 0 });
		T.api.kurzTipp('Hinter dem Mülleimer lehnt eine Leiter … und die hört gar nicht mehr auf.', 3200);
		T.ton.zisch(0.15, 0.8);
		T.blende(true, 0.9, () => {
			if (!this.insel) this.baueOben();
			this.oben = true; this.insel.gruppe.visible = true;
			ich.pos.copy(this.welt(ORTE.ankunft[0], 0, ORTE.ankunft[1])); ich.blick = T.api.kam.gier = 0; ich.vy = 0; ich.amBoden = true; T.api.kam.neig = 0.12;
			ich.figur.gruppe.position.copy(ich.pos);
			if (T.modus?.von === this) T.modus = null;
			T.api.kurzTipp('Wolke 7. Nur für Freunde.', 3600);
			T.blende(false, 1.2);
		});
	}
	steigeRunter() {
		const T = this.T, ich = T.api.ich;
		T.setzeModus({ art: 'leiter', von: this, t: 0 });
		T.blende(true, 0.7, () => {
			this.verlasse();
			ich.pos.copy(this.unten.eingang); ich.blick = T.api.kam.gier = DREH; ich.vy = 0; ich.amBoden = true; ich.figur.gruppe.position.copy(ich.pos);
			if (T.modus?.von === this) T.modus = null;
			T.api.kurzTipp('Wieder unten. Von hier sieht man nichts – gut so.', 3000);
			T.blende(false, 0.9);
		});
	}
	verlasse() { this.oben = false; this.scharf = false; if (this.insel) { this.insel.gruppe.visible = false; this.lichtermeer.visible = this.brocken.visible = false; } this.T.zeigeTafel(''); }
	// solange die Blende läuft, steht die Figur still
	steuere(dt) { const ich = this.T.api.ich; ich.tempo = 0; ich.figur.gruppe.position.copy(ich.pos); ich.figur.bewege(dt, 0); }
	tipp() { return ''; }

	// Für das Wetter: unter Dach? (in der Hütte oder oben unter dem Sonnensegel) – gefragt wird für die Kamera
	drinnen() {
		const k = this.T.api.camera.position;
		if (this.oben) { const d = ORTE.dach, x = k.x - this.C.x, z = k.z - this.C.z; return x > d[0] && x < d[2] && z > d[1] && z < d[3] && k.y < this.C.y + 3.2; }
		if (!this.unten) return false;
		const [lx, lz] = this.huetteLokal(k.x, k.z);
		return Math.abs(lz) < HUETTE.tief / 2 && Math.abs(lx) < HUETTE.breit / 2 * (1 - (k.y - this.unten.y) / HUETTE.first) && k.y > this.unten.y - 1;
	}
	// Bin ich (oder die Kamera) auf der geheimen Insel?
	imSpot() { return this.oben; }

	// ---------- Angebote, Mehrspieler ----------
	angebot(p) {
		if (!this.oben) return null;
		const l = this.lokal(p.clone()), d = Math.hypot(l.x - ORTE.luke[0], l.z - ORTE.luke[1]);
		let best = d < 1.7 ? { abstand: d - 0.3, text: 'Leiter runter zur Hütte', tue: () => this.steigeRunter() } : null;
		for (const a of [this.spiele.angebot(l), this.freunde.angebot(l)]) if (a && (!best || a.abstand < best.abstand)) best = a;
		return best;
	}
	stand(s) { if (this.oben) { s.fs = 1; this.spiele.stand(s); } }
	netz(m) { if (m?.t === 'jr') this.spiele?.empfange(m); } // gemeinsamer Joint (Runde, Hängematten): spiele.js

	// ---------- jedes Bild ----------
	update(dt, jetzt) {
		const T = this.T, a = T.api, ich = a.ich, kam = a.camera.position, t = T.zeit;
		const weit = Math.hypot(kam.x - HUETTE_ORT.x, kam.z - HUETTE_ORT.z);
		const wt = Math.hypot(kam.x - TURM.x, kam.z - TURM.z);
		if (!this.turm) { if (wt < 450 && T.unterwelt.geladen(TURM.x, TURM.z) && a.zustand() === 'spiel') this.baueTurm(); }
		else { this.turm.gruppe.visible = wt < 900; if (this.turmWald) this.turmWald.gruppe.visible = wt < 300; }
		// Bau erst in der Nähe und wenn das Gelände dort geladen ist; die Insel etwas später (ein Bild Abstand, damit nichts ruckt)
		if (!this.unten) { if (weit < 420 && T.unterwelt.geladen(HUETTE_ORT.x, HUETTE_ORT.z) && a.zustand() === 'spiel') this.baueUnten(); return; }
		this.unten.gruppe.visible = weit < 900;
		if (!this.insel && weit < 60) { this.baueOben(); return; }
		const zuFuss = ich.imAuto < 0;
		if (!this.oben) {
			// Eingang: hinten in der Hütte (beim Mülleimer, an der Leiter)
			const [lx, lz] = this.huetteLokal(ich.pos.x, ich.pos.z), drin = Math.abs(lx) < 1.0 && lz < -HUETTE.tief / 2 + 1.5 && lz > -HUETTE.tief / 2 && Math.abs(ich.pos.y - this.unten.y) < 1.2;
			if (!drin && (Math.abs(lx) > 2.6 || lz > 1)) this.scharf = true;
			if (drin && this.scharf && zuFuss && !T.modus && !ich.bank && !T.ueberblende) this.steigeHoch();
			// Nie stecken bleiben: Wer (z. B. nach einem Sturz) in den Dachflächen oder der Rückwand steht, kommt vor den Eingang
			if (zuFuss && !T.modus && Math.abs(lx) < 4 && Math.abs(lz) < 4 && this.blockiert(ich.pos.x, ich.pos.z, 0.05)?.haus && ich.pos.y < this.unten.y + 6) { this.fest += dt; if (this.fest > 0.7) { this.fest = 0; ich.pos.copy(this.unten.eingang); ich.vy = 0; } } else this.fest = 0;
		} else {
			const l = this.lokal(ich.pos.clone());
			// Weg von der Insel (Taste R, Fahrzeug-Menü, Sturz): nicht mehr oben
			if (!zuFuss || Math.hypot(l.x, l.z - 8) > 45 || l.y < -6) { if (T.modus?.von === this.spiele) T.beende(true); this.verlasse(); return; }
			// Nie stecken bleiben: Wer außerhalb der Flächen oder in einem Hindernis steht, kommt nach kurzer Zeit zurück an die Luke
			if (!T.modus && !ich.bank) {
				const daneben = !begehbar(l.x, l.z, 0.05), haengt = daneben || !!this.inselSperre(l.x, l.z, 0.12) || Math.abs(l.y - (inselBoden(l.x, l.z) ?? 0)) > 2.5;
				this.fest = haengt ? this.fest + dt : 0;
				if (daneben || this.fest > 0.7) { this.fest = 0; ich.pos.copy(this.welt(ORTE.ankunft[0], 0, ORTE.ankunft[1])); ich.vy = 0; ich.amBoden = true; } // neben der Insel: sofort zurück, bevor man fällt
			}
			const nacht = T.dunkel();
			this.insel.update(t, dt, nacht); this.freunde.update(dt, t); this.spiele.update(dt, t);
			this.lichtermeer.visible = this.brocken.visible = nacht; this.brocken.material.opacity = Math.sin(t * 2.1) > 0 ? 1 : 0.15; // Brocken-Sender blinkt
			// Licht: Feuerschale und die zwei nächsten Laternen (die Talwiese setzt daraus ihre drei Punktlichter)
			const fl = 1 + 0.18 * Math.sin(t * 13.1) * Math.sin(t * 7.3);
			T.licht.push({ p: this.feuerWelt || (this.feuerWelt = this.welt(ORTE.feuer[0], 1.0, ORTE.feuer[1])), farbe: 0xff8636, staerke: (nacht ? 26 : 6) * fl, weit: nacht ? 17 : 9 });
			if (nacht) for (const p of this.laternenWelt || (this.laternenWelt = this.insel.laternen.map(q => this.welt(q.x, q.y, q.z)))) T.licht.push({ p, farbe: 0xffc070, staerke: 9, weit: 11 });
			// Klang: Musik nach Abstand zu Tariq bzw. zum Radio, Knistern am Feuer
			const quelle = this.klang.art === 'radio' ? this.welt(ORTE.radio[0], 0.6, ORTE.radio[1]) : this.welt(ORTE.sofa[0][0], 1, ORTE.sofa[0][1]);
			this.klang.update(dt, nachAbstand(kam.distanceTo(quelle), 30), nachAbstand(kam.distanceTo(this.feuerWelt), 22));
		}
		// Mitspieler auf der Insel sind von unten nicht zu sehen (und umgekehrt die unten nicht ausblenden)
		if (!this.oben) for (const s of a.andere.values()) if (T.twVon(s)?.fs) { s.figur.gruppe.visible = false; s.schild.visible = false; }
	}
}
