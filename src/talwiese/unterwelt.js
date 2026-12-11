// Talwiese: die geheime Unterwelt. In der Nordwest-Ecke des Teichs (Richtung Lütgenrode) liegt ein zugewachsener Beton-Durchlass
// unter dem Feldweg – in Wahrheit eine Schleuse. Nur mit dem Boot: Gitter fährt hoch, das Boot gleitet hinein, der Schacht senkt
// das Wasser samt Boot 36 m tief ab (Boots-Aufzug), dann durch einen Tunnel in die Halle (halle.js). Zurück: mit dem Boot ins
// Tunnelportal der Halle (Fahrt rückwärts, oben kommt man aus dem Durchlass) oder mit dem Glas-Aufzug, der im Pumpenhäuschen am Ufer endet.
// Lage: alles hängt am Durchlass (daten/talwiese.json). Schacht 14 m hinter dem Durchlass (Wasser oben bei y = -6), Tunnel 40 m
// Richtung Nordwest auf y = -42 (Wasser), Halle dahinter (Boden y = -41, 120 × 64 m, Decke 16 m).
import * as THREE from 'three';
import * as M from './modelle.js';
import { baueHalle } from './halle.js';
import { dreheY, zurueckY, winkelDiff } from './talwiese.js';

const V3 = THREE.Vector3;
const SCHACHT_OBEN = -6, TIEFE = 36, TUNNEL = 40, HALLE_Y = -41, WASSER_UNTEN = SCHACHT_OBEN - TIEFE; // -42
const glatt = t => t * t * (3 - 2 * t);

export class Unterwelt {
	constructor(T) {
		this.T = T; const d = T.d.durchlass;
		this.r = d.r; this.D0 = new V3(d.x, T.W, d.z);
		this.NO = new V3(-Math.sin(d.r), 0, -Math.cos(d.r)); // vom Teich weg (Nordwest)
		this.S = this.D0.clone().addScaledVector(this.NO, 14);
		this.T0 = this.S.clone().addScaledVector(this.NO, 7);
		this.theta = Math.atan2(Math.cos(d.r), -Math.sin(d.r));
		this.H = this.T0.clone().addScaledVector(this.NO, TUNNEL + 60);
		this.beckenY = WASSER_UNTEN; this.maschine = 0;
		this.unten = false;
	}
	async baue() {
		const T = this.T, d = T.d;
		// Oberfläche: Durchlass und Pumpenhaus
		this.durchlass = M.baueDurchlass(); this.durchlass.gruppe.position.set(d.durchlass.x, T.W, d.durchlass.z); this.durchlass.gruppe.rotation.y = this.r; T.gruppe.add(this.durchlass.gruppe);
		this.gitter = 0; this.gitterZiel = 0;
		for (const [lx, hx] of [[-2.4, 0.6], [2.4, 0.6]]) { const [ox, oz] = dreheY(this.r, lx, -0.6); T.blocker.push({ x: d.durchlass.x + ox, z: d.durchlass.z + oz, r: this.r, hx, hz: 0.9, obj: { mauer: [0, 0, 0, 0, T.W + 2.2], oben: T.W + 2.2 } }); }
		const p = d.pumpenhaus;
		this.pumpe = M.bauePumpenhaus(); this.pumpe.gruppe.position.set(p.x, p.y, p.z); this.pumpe.gruppe.rotation.y = p.r; T.gruppe.add(this.pumpe.gruppe);
		T.blocker.push({ x: p.x, z: p.z, r: p.r, hx: 1.35, hz: 1.35, obj: { haus: true, oben: p.y + 2.8 } });
		const [tx, tz] = dreheY(p.r, 0, 2.1); this.pumpeVor = new V3(p.x + tx, p.y, p.z + tz); this.pumpeR = p.r;
		// unter Tage
		const u = this.gruppe = new THREE.Group(); u.name = 'unterwelt'; T.api.scene.add(u); u.visible = false;
		this.schacht = M.baueSchleusenkammer(); this.schacht.gruppe.position.set(this.S.x, SCHACHT_OBEN, this.S.z); this.schacht.gruppe.rotation.y = this.r; u.add(this.schacht.gruppe);
		this.schacht.setzeTiefe(0);
		this.tunnel = M.baueTunnel(TUNNEL); this.tunnel.gruppe.position.set(this.T0.x, WASSER_UNTEN, this.T0.z); this.tunnel.gruppe.rotation.y = this.r; u.add(this.tunnel.gruppe);
		this.halle = baueHalle(); this.halle.gruppe.position.set(this.H.x, HALLE_Y, this.H.z); this.halle.gruppe.rotation.y = this.theta; u.add(this.halle.gruppe);
		this.halle.gruppe.updateMatrixWorld(true);
		// Lichter der Halle in Weltkoordinaten
		this.hallenLichter = (this.halle.lichter || []).map(([x, y, z, farbe, staerke, weit]) => ({ p: this.inWelt(x, y, z), farbe, staerke, weit: weit || 25 }));
		// begehbare Flächen und Sperren der Halle (lokal)
		this.boeden = this.halle.boeden || [];
		this.kollision = [...(this.halle.kollision || []), [-60, -5, -33.6, 5, 1.2, -3]]; // Hafenbecken: nicht hineinlaufen
	}
	// ---------- Koordinaten ----------
	inWelt(lx, ly, lz) { const [x, z] = dreheY(this.theta, lx, lz); return new V3(this.H.x + x, HALLE_Y + ly, this.H.z + z); }
	lokal(x, z) { return zurueckY(this.theta, x - this.H.x, z - this.H.z); }
	schachtLokal(x, z) { return zurueckY(this.r, x - this.S.x, z - this.S.z); }
	schachtWelt(lx, lz) { const [x, z] = dreheY(this.r, lx, lz); return new V3(this.S.x + x, 0, this.S.z + z); }
	tunnelLokal(x, z) { return zurueckY(this.r, x - this.T0.x, z - this.T0.z); }
	inHalle(p) { if (p.y > HALLE_Y + 17 || p.y < HALLE_Y - 4) return false; const [lx, lz] = this.lokal(p.x, p.z); return Math.abs(lx) < 60.5 && Math.abs(lz) < 32.5; }
	inSchacht(p) { if (p.y > SCHACHT_OBEN + 5 || p.y < WASSER_UNTEN - 3) return false; const [lx, lz] = this.schachtLokal(p.x, p.z); return Math.abs(lx) < 3.3 && Math.abs(lz) < 7.3; }
	inTunnel(p) { if (p.y > WASSER_UNTEN + 7 || p.y < WASSER_UNTEN - 3) return false; const [lx, lz] = this.tunnelLokal(p.x, p.z); return Math.abs(lx) < 3.8 && lz < 0.6 && lz > -TUNNEL - 0.6; }
	unterTage(p) { return p.y < -4 && (this.inHalle(p) || this.inSchacht(p) || this.inTunnel(p)); }
	imBecken(x, z, rand = 0) { const [lx, lz] = this.lokal(x, z); return lx > -59.6 + rand && lx < -34.4 - rand && Math.abs(lz) < 4.4 - rand; }

	// ---------- Boden, Kollision, Sicht (main.js über talwiese.js) ----------
	boden(x, z, y) {
		if (y === undefined || y > -1.5) return null;
		const p = { x, y, z };
		if (this.inSchacht(p) || this.inTunnel(p)) return { y: WASSER_UNTEN, b: 1 }; // Schacht/Tunnel: nur Wasser unten
		if (y > -12) return null;
		const [lx, lz] = this.lokal(x, z);
		if (Math.abs(lx) > 60 || Math.abs(lz) > 32) return null;
		const fy = y - HALLE_Y; let best = 0;
		if (lx < -34 && Math.abs(lz) < 5) best = -1.05; // Hafenbecken (Wasser)
		for (const b of this.boeden) {
			if (lx < b.x0 || lx > b.x1 || lz < b.z0 || lz > b.z1) continue;
			const f = b.y0 === b.y1 ? 0 : b.achse === 'x' ? (lx - b.x0) / (b.x1 - b.x0) : (lz - b.z0) / (b.z1 - b.z0), h = b.y0 + (b.y1 - b.y0) * f;
			if (h <= fy + 0.65 && h > best) best = h;
		}
		return { y: HALLE_Y + best, b: 1 };
	}
	blockiert(x, z, r) {
		const ich = this.T.api.ich;
		if (ich.pos.y > -12) return undefined;
		const [lx, lz] = this.lokal(x, z);
		if (Math.abs(lx) > 59.6 - r || Math.abs(lz) > 31.6 - r) return Math.abs(lx) < 62 && Math.abs(lz) < 34 ? WAND : (this.inSchacht(ich.pos) || this.inTunnel(ich.pos) ? null : WAND);
		const fy = ich.pos.y - HALLE_Y;
		for (const k of this.kollision) {
			if (lx < k[0] - r || lx > k[2] + r || lz < k[1] - r || lz > k[3] + r) continue;
			const unter = k[5] ?? 0;
			if (unter < fy + 1.7 && k[4] > fy + 0.36) return WAND;
		}
		return null;
	}
	sicht(x, y, z) {
		if (y > -1.5) return undefined;
		const p = new V3(x, y, z);
		if (this.inHalle(p)) { const [lx, lz] = this.lokal(x, z), ly = y - HALLE_Y; return !(Math.abs(lx) < 59.5 && Math.abs(lz) < 31.5 && ly > -0.9 && ly < 15.6); }
		if (this.inSchacht(p)) { const [lx, lz] = this.schachtLokal(x, z); return !(Math.abs(lx) < 2.8 && Math.abs(lz) < 6.8 && y < SCHACHT_OBEN + 3.6); }
		if (this.inTunnel(p)) { const [lx] = this.tunnelLokal(x, z); return !(Math.abs(lx) < 3.3 && y < WASSER_UNTEN + 5.6); }
		return true;
	}
	wasserTon(kam) { return this.inSchacht(kam) || this.inTunnel(kam) ? 1 : this.inHalle(kam) ? 0.35 : 0; }

	// ---------- Boot an Schleuse und Tunnelportal ----------
	pruefeBoot(boot) {
		if (boot.fahrt) return;
		const bug = new V3(boot.pos.x + Math.sin(boot.r) * boot.halbe, 0, boot.pos.z + Math.cos(boot.r) * boot.halbe);
		if (boot.ort === 'teich') {
			const [lx, lz] = zurueckY(this.r, bug.x - this.D0.x, bug.z - this.D0.z), hinein = Math.cos(winkelDiff(boot.r, this.r + Math.PI));
			this.gitterZiel = Math.abs(lx) < 3 && lz < 7 && lz > -2 && hinein > 0.3 ? 1 : 0;
			if (this.gitterZiel && this.gitter > 0.85 && lz < 0.7 && Math.abs(lx) < 1.6 && hinein > 0.5 && boot.v > 0.2) this.starteRunter(boot);
		} else if (boot.ort === 'halle') {
			const [lx, lz] = this.lokal(bug.x, bug.z), hinaus = Math.cos(winkelDiff(boot.r, this.theta + Math.PI / 2 + Math.PI)); // Blick nach −x (lokal) = zum Portal
			if (lx < -57.6 && Math.abs(lz) < 2.6 && boot.v > 0.2) this.starteRauf(boot);
		}
	}
	bootHinweis(boot) {
		if (boot.ort === 'teich') { const [lx, lz] = zurueckY(this.r, boot.pos.x - this.D0.x, boot.pos.z - this.D0.z); if (Math.abs(lx) < 4 && lz > 0 && lz < 9) return this.gitter > 0.5 ? 'Die Schleuse öffnet sich … geradeaus hinein' : 'Ein alter Durchlass … ganz langsam darauf zu'; }
		if (boot.ort === 'halle') { const [lx] = this.lokal(boot.pos.x, boot.pos.z); if (lx < -48) return 'Ins Tunnelportal rudern: zurück nach oben'; if (lx > -42) return 'Am Steg anlegen und aussteigen (E) · Aufzug nach oben links hinten'; }
		return '';
	}
	// Bahn (Weltpunkte mit Höhe) für die Fahrten durch den Tunnel
	bahnRunter() {
		const a = this.schachtWelt(0, 1.5).setY(WASSER_UNTEN), b = this.T0.clone().setY(WASSER_UNTEN), c = this.T0.clone().addScaledVector(this.NO, TUNNEL).setY(WASSER_UNTEN), e = this.inWelt(-45, -1, 0);
		return [a, b, c, e];
	}
	starteRunter(boot) {
		const T = this.T;
		boot.fahrt = { art: 'runter', t: 0, text: '' }; boot.v = 0.8; boot.w = 0;
		T.ton.zisch(0.6, 1.4);
		T.blende(true, 0.55, () => {
			const p = this.schachtWelt(0, 4.6);
			boot.stellAuf(p.x, SCHACHT_OBEN, p.z, this.r + Math.PI, 'fahrt'); boot.fahrt.t = 0; boot.fahrt.phase = 'schacht';
			this.schacht.setzeTiefe(0);
			T.blende(false, 0.8);
		});
		boot.fahrt.phase = 'einfahrt';
	}
	starteRauf(boot) {
		const T = this.T, bahn = this.bahnRunter().reverse(); bahn[0] = boot.pos.clone().setY(WASSER_UNTEN);
		boot.fahrt = { art: 'rauf', t: 0, phase: 'tunnel', bahn, s: 0, text: 'Durch den Tunnel …' }; boot.ort = 'fahrt'; boot.w = 0;
		this.schacht.setzeTiefe(1);
		T.ton.zisch(0.5, 1);
	}
	// läuft beim Ruderer jedes Bild, solange boot.fahrt gesetzt ist
	fahre(boot, dt) {
		const T = this.T, f = boot.fahrt; f.t += dt;
		const setze = (p, r) => { boot.pos.copy(p); if (r !== undefined) boot.r = r; };
		if (f.art === 'runter') {
			if (f.phase === 'einfahrt') { // vor der Blende: weiter in den Durchlass hinein
				boot.pos.x += Math.sin(boot.r) * 1.2 * dt; boot.pos.z += Math.cos(boot.r) * 1.2 * dt; return;
			}
			if (f.phase === 'schacht') {
				const lz = 4.6 - 3.1 * glatt(Math.min(1, f.t / 2.2)), p = this.schachtWelt(0, lz);
				let tiefe = 0;
				if (f.t > 2.2 && !f.zu) { f.zu = true; T.ton.klonk(0.9); f.text = 'Die Schleuse schließt … das Wasser sinkt'; }
				if (f.t > 3) { tiefe = glatt(Math.min(1, (f.t - 3) / 9)); this.maschine = tiefe < 1 ? 1 : 0; }
				this.schacht.setzeTiefe(tiefe);
				setze(p.setY(SCHACHT_OBEN - TIEFE * tiefe), this.r + Math.PI); boot.v = 0;
				if (!T.api.kam.ego) T.api.kam.neig += (0.95 - T.api.kam.neig) * Math.min(1, dt * 2); // Kamera schaut von oben in den engen Schacht
				if (f.t > 12.4) { f.phase = 'tunnel'; f.t = 0; f.bahn = this.bahnRunter(); f.s = 0; this.maschine = 0; T.ton.klonk(1); T.ton.zisch(0.7, 1.6); f.text = 'Tor offen …'; }
				return;
			}
		}
		if (f.phase === 'tunnel') { // Bahn abfahren, am Ende weich ausrollen
			const B = f.bahn, laengen = []; let gesamt = 0;
			for (let i = 1; i < B.length; i++) { const l = B[i].distanceTo(B[i - 1]); laengen.push(l); gesamt += l; }
			const tempo = 4.6 * Math.min(1, 0.25 + f.t * 0.5) * Math.max(0.18, Math.min(1, (gesamt - f.s) / 9));
			f.s = Math.min(gesamt, f.s + tempo * dt);
			let s = f.s, i = 0; while (i < laengen.length - 1 && s > laengen[i]) { s -= laengen[i]; i++; }
			const p = B[i].clone().lerp(B[i + 1], Math.min(1, s / laengen[i]));
			const r = Math.atan2(B[i + 1].x - B[i].x, B[i + 1].z - B[i].z);
			setze(p, boot.r + winkelDiff(r, boot.r) * Math.min(1, dt * 3)); boot.v = tempo; boot.kraft = 0;
			if (f.art === 'runter' && f.s > 8 && !f.halle) { f.halle = true; f.text = ''; }
			if (f.s >= gesamt - 0.02) {
				if (f.art === 'runter') { boot.fahrt = null; boot.ort = 'halle'; boot.v = 0.3; T.api.kurzTipp('Willkommen im HZ Untergrund.', 3500); T.ton.ding(); }
				else { f.phase = 'heben'; f.t = 0; T.ton.klonk(1); f.text = 'Das Wasser steigt …'; }
			}
			return;
		}
		if (f.phase === 'heben') {
			const p = this.schachtWelt(0, 1.5), tiefe = 1 - glatt(Math.min(1, Math.max(0, f.t - 1) / 9));
			this.maschine = tiefe > 0 ? 1 : 0;
			this.schacht.setzeTiefe(tiefe); setze(p.setY(SCHACHT_OBEN - TIEFE * tiefe), this.r);
			if (!T.api.kam.ego) T.api.kam.neig += (0.95 - T.api.kam.neig) * Math.min(1, dt * 2);
			if (f.t > 10.5 && !f.raus) {
				f.raus = true; this.maschine = 0; T.ton.zisch(0.5, 1.2);
				T.blende(true, 0.6, () => {
					const [ox, oz] = dreheY(this.r, 0, 2.6);
					boot.stellAuf(this.D0.x + ox, T.W, this.D0.z + oz, this.r, 'teich'); boot.v = 1.1; boot.fahrt = null; this.gitter = 1; this.gitterZiel = 0;
					T.blende(false, 0.8);
				});
			}
		}
	}

	// ---------- Aufzug (Halle → Pumpenhäuschen) und Pumpenhaus-Tür ----------
	angebot(p) {
		if (p.y < -15) {
			const a = this.inWelt(-30, 0, -24.5), d = Math.hypot(p.x - a.x, p.z - a.z);
			if (d < 2.4 && Math.abs(p.y - a.y) < 1.5) return { abstand: d, text: 'Aufzug nach oben', tue: () => this.fahreAufzug() };
			return null;
		}
		const d = Math.hypot(p.x - this.pumpeVor.x, p.z - this.pumpeVor.z);
		if (d < 1.6) return { abstand: d, text: 'Stahltür', tue: () => this.T.api.kurzTipp('Abgeschlossen. „Betreten verboten – Pumpwerk“. Komisch, die Tür ist nagelneu …', 3800) };
		return null;
	}
	fahreAufzug() {
		const T = this.T;
		T.setzeModus({ art: 'aufzug', von: this, t: 0 });
		T.ton.ding(); T.ton.zisch(0.4, 1);
		T.blende(true, 0.9, () => {
			const ich = T.api.ich;
			ich.pos.copy(this.pumpeVor); ich.blick = T.api.kam.gier = this.pumpeR; ich.vy = 0;
			T.modus = null; T.ton.ding();
			T.api.kurzTipp('Das Pumpenhäuschen. Niemand hat etwas gesehen.', 3200);
			T.blende(false, 1);
		});
	}
	steuere(dt) { const ich = this.T.api.ich; ich.tempo = 0; ich.figur.gruppe.position.copy(ich.pos); ich.figur.bewege(dt, 0); }
	tipp() { return 'Aufzug fährt …'; }

	// ---------- Licht unter Tage ----------
	licht(kam) {
		const T = this.T, unten = this.unterTage(kam), a = T.api;
		if (unten) {
			a.sonne.intensity = 0; a.sonne.castShadow = false;
			a.himmelLicht.color.set(0xe2ecff); a.himmelLicht.groundColor.set(0x3a414c);
			a.himmelLicht.intensity = this.inHalle(kam) ? 1.15 : 0.55;
			if (a.scene.fog) { a.scene.fog.color.set(0x0a0e14); }
		} else if (this.unten) { // gerade wieder oben: Tageslicht sofort neu rechnen
			a.tageszeit()?.update(performance.now(), null, true);
			a.welt.qualitaet?.(a.welt.letzteStufe);
		}
		this.unten = unten;
	}

	update(dt, jetzt) {
		const T = this.T, kam = T.api.camera.position, t = T.zeit;
		const unten = this.unterTage(kam) || this.T.boot.fahrt?.phase === 'schacht';
		this.gruppe.visible = unten || kam.y < -3;
		// Oberflächen-Gruppen unter Tage ausblenden (spart Zeichnen)
		for (const g of [T.natur.gruppe, T.wald.gruppe, T.sitzecke.gruppe]) g.visible = !unten;
		// Durchlass-Gitter
		this.gitter += (this.gitterZiel - this.gitter) * Math.min(1, dt * 1.2);
		this.durchlass.oeffne(this.gitter);
		// Fahrt des Bootes (nur beim Ruderer)
		const boot = T.boot;
		if (boot.fahrt && T.modus?.von === boot && T.modus.sitz === 0) this.fahre(boot, dt);
		if (this.gruppe.visible) {
			this.halle.update?.(t, dt); this.schacht.update?.(t, dt);
			if (!boot.fahrt && !(boot.fremd)) this.schacht.setzeTiefe(boot.ort === 'halle' ? 1 : 0);
			if (this.inHalle(kam)) for (const l of this.hallenLichter) T.licht.push(l);
			else if (this.inSchacht(kam) || this.inTunnel(kam)) T.licht.push({ p: boot.pos.clone().setY(boot.pos.y + 3.2), farbe: 0x9fe8ff, staerke: 14, weit: 16 }, { p: kam.clone(), farbe: 0xffffff, staerke: 3, weit: 8 });
		}
		// Gegenüber: Fahrt eines Mitspielers → Schacht mitbewegen (Tiefe aus der Höhe des Bootes)
		if (boot.fremd && boot.ort === 'fahrt' && this.inSchacht(boot.pos)) this.schacht.setzeTiefe(THREE.MathUtils.clamp((SCHACHT_OBEN - boot.pos.y) / TIEFE, 0, 1));
	}
	stand() { }
}
const WAND = { wand: true };
