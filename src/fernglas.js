// Fernglas (15.12.2026, Auftrag 17, Wunsch: „ein Fernglas, womit man wirklich zoomen kann, so weit das Sichtfeld hergibt“).
// Gegenstand Nr. 6 im Waffenrad (waffen.js). Angelegt zoomt es stufenlos (Sichtfeld wird enger, Faktor 1 bis ca. Sichtweite/45), mit
// Fernglas-Maske (zwei Linsen, weicher Rand, Fadenkreuz), leichtem Handzittern (stärker beim Gehen und bei starkem Zoom), Entfernungsanzeige
// zum anvisierten Punkt, Himmelsrichtung und Zoom-Schieber. Beim Zoomen wird in Blickrichtung mehr Detail gezeigt (weiter reichende Nahdetails
// der Welt, weniger Nebel), weil man sonst nur die Fernsicht der jeweiligen Bildqualität sähe.
//
// Eingaben (angelegt wird nur, wenn das Fernglas der gewählte Gegenstand ist):
//   Maus/Tastatur: rechte Maustaste halten oder Linksklick (an/aus) · Mausrad oder + / − / Bild hoch / Bild runter zoomt · Esc/Q/andere Waffe: ab
//   Controller:    LT halten = anlegen · RT = näher heran, RB = weiter weg, Steuerkreuz hoch/runter ebenso · rechter Stick zielt, je enger desto feiner
//   Handy:         Knopf „Fernglas“ (antippen = an/aus), Zoom-Schieber am rechten Rand, zwei Finger zoomen
// Haltung: zwei Hände vor den Augen (fernPose), Mitspieler sehen sie (Stand-Feld `wf`).
import * as THREE from 'three';

const V3 = THREE.Vector3;
export const FERN_ART = 6;
const FERN_VERSATZ = 0.1;
const klemme = (v, a, b) => (v < a ? a : v > b ? b : v);
const weich = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const RICHTUNGEN = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];

// Modell (Lauf nach +z): zwei Tuben mit Objektiv-Glocken, Brücke, Okulare, Fokusrad
export function baueFernglasModell() {
	const aussen = new THREE.Group(), g = new THREE.Group(); aussen.add(g); g.position.set(FERN_VERSATZ, 0, 0.02); // Versatz: das Glas sitzt mittig vor dem Gesicht, die Hand greift seitlich
	const stoff = (farbe, rau = 0.5, met = 0.15) => new THREE.MeshStandardMaterial({ color: farbe, roughness: rau, metalness: met });
	const dunkel = stoff(0x23262b, 0.55, 0.25), gummi = stoff(0x14161a, 0.9, 0), glas = new THREE.MeshStandardMaterial({ color: 0x3a6a9a, roughness: 0.05, metalness: 0.6, emissive: 0x0a1a2a, emissiveIntensity: 0.6 });
	const zyl = (r1, r2, l, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, l, 14), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
	for (const s of [-1, 1]) {
		const x = s * 0.044;
		zyl(0.029, 0.029, 0.13, dunkel, x, 0, 0.03);        // Tubus
		zyl(0.038, 0.034, 0.05, dunkel, x, 0, 0.115);       // Objektivglocke
		zyl(0.031, 0.031, 0.004, glas, x, 0, 0.142);        // Objektivglas
		zyl(0.024, 0.027, 0.04, gummi, x, 0, -0.055);       // Okular
		zyl(0.022, 0.022, 0.004, glas, x, 0, -0.077);       // Okularglas
	}
	const bruecke = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.1), dunkel); bruecke.position.set(0, 0, 0.03); g.add(bruecke);
	const rad = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 10), gummi); rad.rotation.z = Math.PI / 2; rad.position.set(0, 0.018, 0.045); g.add(rad);
	return aussen;
}

// Haltung: beide Hände vor den Augen (f = Figur, an = 0 … 1). Läuft jedes Bild nach figur.bewege(), wie pose.js.
export function fernPose(f, an = 1, modell = null) {
	const G = f?.gelenke; if (!G) return;
	const l = (a, b) => a + (b - a) * an;
	for (const a of G.arme) {
		// Nachbesserung 15.12.2026 (per Messung gelöst): Unterarme so angewinkelt, dass die Handgelenke seitlich der Tuben am Gesicht liegen (vorher: Gläser schräg, 15 cm unter den Augen)
		const rechts = a.seite < 0;
		a.schulter.rotation.set(l(0, -0.95), 0, l(rechts ? -0.07 : 0.07, rechts ? 0.6 : -0.6));
		a.ellbogen.rotation.set(l(-0.12, -1.85), 0, 0);
	}
	// Das Glas hängt am Körper statt an der Hand: angelegt sitzen beide Okulare genau vor den Augen, die Röhren liegen waagrecht nach vorn;
	// abgesetzt hängt es seitlich an der rechten Hand. Dazwischen gleitet es mit `an`.
	if (modell) {
		if (modell.parent !== f.gruppe) f.gruppe.add(modell);
		const k = f.groesse / 1.8, e = _auge; f.augeLokal(e, 0.09, 0);
		modell.position.set(l(-0.2 * k, e.x - FERN_VERSATZ * k), l(0.8 * k, e.y), l(0.1 * k, e.z - 0.005));
		modell.rotation.set(l(0.55, 0), 0, 0); modell.scale.setScalar(k);
	}
}
const _auge = new V3();

export class Fernglas {
	// api: { camera, welt, ich, pad, touch, kurzTipp, darf(), art() (gewählter Gegenstand), stufe() (Qualitätsname), weit() (Sichtweite m), wetter() }
	constructor(api) {
		this.api = api; this.an = false; this.w = 0; this.zoom = 3; this.ziel = 3; this.gemerkt = 3; this.zMax = 12; this.entfernung = null; this.messT = 0;
		this.dir = new V3(); this.p = new V3(); this.zeit = 0; this.zittern = { x: 0, y: 0 };
		this.tasten = new Set(); this.QOrig = null; this.QMit = null; this.detailT = 0; this.maskeW = 0; this.maskeH = 0; this.sichtbarLetzt = false;
		this.baueAnzeige(); this.eingaben();
	}

	// ---------- Anzeige ----------
	baueAnzeige() {
		const neu = (css, html = '', tag = 'div') => { const e = document.createElement(tag); e.style.cssText = css; e.innerHTML = html; return e; };
		this.wurzel = neu('position:fixed;inset:0;z-index:27;pointer-events:none;display:none;opacity:0;font:600 15px ui-monospace,Menlo,Consolas,monospace;color:#e9f4ff');
		this.maske = neu('position:absolute;left:0;top:0;width:100%;height:100%', '', 'canvas'); this.wurzel.appendChild(this.maske);
		this.lese = neu('position:absolute;left:0;right:0;bottom:17%;text-align:center;text-shadow:0 0 4px #000,0 1px 2px #000;line-height:1.35;letter-spacing:.04em');
		this.leseE = neu('font-size:24px;font-weight:700'); this.leseZ = neu('font-size:13px;opacity:.85'); this.lese.append(this.leseE, this.leseZ); this.wurzel.appendChild(this.lese);
		this.kompass = neu('position:absolute;left:0;right:0;top:11%;text-align:center;font-size:14px;text-shadow:0 0 4px #000;letter-spacing:.12em;opacity:.9'); this.wurzel.appendChild(this.kompass);
		// Zoom-Schieber (rechter Rand): oben = näher heran. Zeiger-Ereignisse gehören dem Schieber (Wischen am Handy dreht dann nicht die Kamera).
		this.schieber = neu('position:fixed;right:12px;top:50%;transform:translateY(-50%);width:44px;height:min(46vh,280px);z-index:32;display:none;touch-action:none;pointer-events:auto');
		this.schieber.innerHTML = '<div style="position:absolute;left:19px;top:0;bottom:0;width:6px;border-radius:3px;background:rgba(255,255,255,.28)"></div><div class="fgGriff" style="position:absolute;left:5px;width:34px;height:34px;margin-top:-17px;border-radius:50%;background:rgba(240,248,255,.92);box-shadow:0 0 6px rgba(0,0,0,.6);display:grid;place-items:center;font:700 13px system-ui;color:#123">+</div>'
			+ '<div style="position:absolute;left:0;right:0;top:-20px;text-align:center;font:700 14px system-ui;color:#fff;text-shadow:0 0 3px #000">+</div><div style="position:absolute;left:0;right:0;bottom:-22px;text-align:center;font:700 16px system-ui;color:#fff;text-shadow:0 0 3px #000">−</div>';
		this.griff = this.schieber.querySelector('.fgGriff');
		const setzeAus = e => { const r = this.schieber.getBoundingClientRect(), t = klemme((e.clientY - r.top) / r.height, 0, 1); this.setzeZoomAnteil(1 - t); };
		let zieht = false;
		this.schieber.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); zieht = true; this.schieber.setPointerCapture?.(e.pointerId); setzeAus(e); });
		this.schieber.addEventListener('pointermove', e => { if (zieht) { e.preventDefault(); setzeAus(e); } });
		for (const n of ['pointerup', 'pointercancel']) this.schieber.addEventListener(n, () => { zieht = false; });
		this.schieber.addEventListener('wheel', e => { e.stopPropagation(); }, { passive: true });
		document.body.append(this.wurzel, this.schieber);
		addEventListener('resize', () => { this.maskeW = 0; });
	}
	zeichneMaske() {
		const c = this.maske, W = Math.min(1280, innerWidth), H = Math.round(W * innerHeight / innerWidth);
		if (c.width === W && c.height === H && this.maskeW === W) return;
		this.maskeW = W; c.width = W; c.height = H;
		const x = c.getContext('2d'), cx = W / 2, cy = H / 2;
		// zwei Linsen nebeneinander, in der Mitte überlappend; auf schmalem Hochkant-Bild kleiner
		const r = Math.min(H * 0.46, W * 0.27), off = r * 0.8;
		x.clearRect(0, 0, W, H);
		x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
		x.globalCompositeOperation = 'destination-out';
		for (const s of [-1, 1]) {
			const g = x.createRadialGradient(cx + s * off, cy, r * 0.78, cx + s * off, cy, r);
			g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
			x.fillStyle = g; x.beginPath(); x.arc(cx + s * off, cy, r, 0, Math.PI * 2); x.fill();
		}
		x.globalCompositeOperation = 'source-over';
		x.strokeStyle = 'rgba(0,0,0,0.78)'; x.lineWidth = Math.max(1, W / 900);
		const l = r * 0.34, l2 = r * 0.045, k = r * 0.03;
		x.beginPath(); x.moveTo(cx - l, cy); x.lineTo(cx - k, cy); x.moveTo(cx + k, cy); x.lineTo(cx + l, cy); x.moveTo(cx, cy - l); x.lineTo(cx, cy - k); x.moveTo(cx, cy + k); x.lineTo(cx, cy + l);
		for (let i = 1; i <= 4; i++) { const d = r * 0.075 * i; x.moveTo(cx - l2 * 0 + d, cy - l2); x.lineTo(cx + d, cy + l2); x.moveTo(cx - d, cy - l2); x.lineTo(cx - d, cy + l2); x.moveTo(cx - l2, cy + d); x.lineTo(cx + l2, cy + d); }
		x.stroke();
	}

	// ---------- Eingaben ----------
	eingaben() {
		addEventListener('keydown', e => {
			if (e.target instanceof HTMLInputElement || e.repeat) return;
			this.tasten.add(e.code);
			if (this.an && (e.code === 'Escape' || e.code === 'KeyQ')) this.ab();
		});
		addEventListener('keyup', e => this.tasten.delete(e.code));
		addEventListener('blur', () => { this.tasten.clear(); if (this.rechts) { this.rechts = false; this.ab(); } });
		document.addEventListener('mousedown', e => { if (e.button === 2 && this.api.art() === FERN_ART && this.api.darf() && (document.pointerLockElement || e.target === this.api.canvas)) { this.rechts = true; this.anlegen(); } });
		document.addEventListener('mouseup', e => { if (e.button === 2 && this.rechts) { this.rechts = false; this.ab(); } });
	}
	anlegen() { if (this.an || !this.api.darf()) return; this.an = true; this.ziel = klemme(this.gemerkt, 1.5, this.zMax); }
	ab() { if (!this.an) return; this.an = false; this.gemerkt = this.ziel; }
	umschalten() { if (this.an) this.ab(); else this.anlegen(); }
	// Mausrad / Finger-Kneifen: faktor > 1 = näher heran
	rad(deltaY) { if (!this.an) return; this.ziel = klemme(this.ziel * (deltaY < 0 ? 1.14 : 1 / 1.14), 1.2, this.zMax); }
	kneifen(f) { if (!this.an) return; this.ziel = klemme(this.ziel * f, 1.2, this.zMax); }
	setzeZoomAnteil(a) { this.ziel = klemme(Math.exp(Math.log(this.zMax) * a), 1.2, this.zMax); } // a 0 … 1 logarithmisch
	zoomAnteil() { return Math.log(klemme(this.zoom, 1, this.zMax)) / Math.log(this.zMax); }
	// Maximalzoom aus der Sichtweite der Bildqualität (Meter / 45): Minimal 7×, Niedrig 10×, Mittel 16×, Hoch 25×, Ultra 40×
	maxZoom() { return klemme(this.api.weit() / 45, 6, 40); }

	// ---------- Werte für die Kamera ----------
	faktor() { return this.w > 0.002 ? Math.exp(Math.log(Math.max(1, this.zoom)) * this.w) : 1; }
	blickFaktor() { const f = this.faktor(); return f > 1.05 ? 1 / Math.pow(f, 0.88) : 1; } // Maus/Stick: enger Blick = feinere Bewegung
	// Nahebene weiter weg, wenn gezoomt (bessere Tiefengenauigkeit in der Ferne)
	nahFaktor() { const f = this.faktor(); return f > 1.5 ? Math.min(4, 1 + 0.18 * (f - 1)) : 1; }
	aktiv() { return this.w > 0.02 && !this.nurPose; }

	// Handzittern: kleine Drehung der Kamera (rad). Stärke wächst mit dem Zoom nicht linear (Sichtfeld ist ja schon enger) und mit der Gehgeschwindigkeit.
	nachKamera(camera) {
		if (this.w < 0.05) return;
		const f = this.faktor(), z = this.zeit, tempo = this.api.ich.tempo || 0, amp = (0.0011 + 0.0016 * Math.min(1, tempo / 3)) * this.w * (1 + 0.04 * Math.min(f, 30));
		const x = (Math.sin(z * 2.1) * 0.55 + Math.sin(z * 4.7 + 1.3) * 0.3 + Math.sin(z * 9.3 + 0.4) * 0.15) * amp;
		const y = (Math.sin(z * 1.7 + 2.0) * 0.55 + Math.sin(z * 5.3) * 0.3 + Math.sin(z * 8.1 + 2.2) * 0.15) * amp * 0.8;
		this.zittern.x = x; this.zittern.y = y;
		camera.rotateY(x); camera.rotateX(y);
	}

	// ---------- Entfernung zum anvisierten Punkt ----------
	messe(maximal) {
		const cam = this.api.camera, w = this.api.welt; cam.getWorldDirection(this.dir);
		const o = cam.position, d = this.dir, p = this.p;
		let t = 2, vorher = 0, treffer = -1;
		while (t < maximal) {
			p.set(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t);
			const g = w.hoehe(p.x, p.z);
			if (p.y <= g + 0.05) { treffer = t; break; }
			if (p.y < g + 22 && t < 900 && w.blockiert) { // Häuser, Bäume: nur dicht über dem Boden prüfen
				const b = w.blockiert(p.x, p.z, 0.03);
				if (b) {
					const oben = b.oben !== undefined ? b.oben : Array.isArray(b) ? g + 6 : b.f ? g + (b.h || 12) : g + 2;
					if (p.y < oben) { treffer = t; break; }
				}
			}
			vorher = t; t += Math.max(1.5, t * 0.014);
		}
		if (treffer < 0) return null;
		let a = vorher, b = treffer; // Feinschnitt zwischen letztem freien und erstem Treffer-Schritt
		for (let i = 0; i < 6; i++) { const m = (a + b) / 2; p.set(o.x + d.x * m, o.y + d.y * m, o.z + d.z * m); if (p.y <= w.hoehe(p.x, p.z) + 0.05) b = m; else a = m; }
		return b;
	}

	// ---------- Detail beim Zoomen: Nahdetails der Welt weiter hinaus, weniger Nebel ----------
	pflegeDetail(dt) {
		const welt = this.api.welt, stufe = this.api.stufe(), w = this.api.wetter();
		const t = klemme((this.faktor() - 2) / 9, 0, 1) * (this.api.ich.imAuto < 0 ? 1 : 0);
		w?.setzeFernSicht?.(t);
		if (!welt?.Q) return;
		if (welt.Q !== this.QMit) { this.QOrig = welt.Q; this.QMit = null; } // Stufe wurde gewechselt: das ist die neue Grundlage
		const mit = t > 0.03 && (stufe === 'mittel' || stufe === 'hoch' || stufe === 'ultra');
		if (mit) {
			this.detailT -= dt; if (this.detailT > 0 && this.QMit) return;
			this.detailT = 0.4; const Q = this.QOrig, f = 1 + 0.9 * t, s = k => Math.round(Q[k] * f);
			this.QMit = { ...Q, busch: s('busch'), hausWeit: s('hausWeit'), hausNah: s('hausNah'), zaun: s('zaun'), autoWeit: s('autoWeit') };
			welt.Q = this.QMit;
		} else if (this.QMit && welt.Q === this.QMit) { welt.Q = this.QOrig; this.QMit = null; }
	}

	// ---------- jedes Bild ----------
	// wunschAn: Fernglas ist der gewählte Gegenstand und darf benutzt werden; eingabe: { feuerKante } (Linksklick/Knopf = umschalten)
	update(dt, bereit) {
		const a = this.api, pad = a.pad; this.zeit += dt;
		this.zMax = this.maxZoom();
		if (!bereit) { if (this.an) this.ab(); }
		else {
			if (pad?.aktiv || pad?.verbunden) { // LT halten = anlegen (wie GTA/CoD „Zielen“)
				if (pad.lt > 0.35 && !this.padAn) { this.padAn = true; this.anlegen(); }
				else if (pad.lt < 0.15 && this.padAn) { this.padAn = false; this.ab(); }
			}
		}
		if (this.an) { // stufenloses Zoomen mit Tasten und Controller
			let r = 0; const T = this.tasten;
			if (T.has('NumpadAdd') || T.has('PageUp') || T.has('Equal') || T.has('BracketRight')) r += 1;
			if (T.has('NumpadSubtract') || T.has('PageDown') || T.has('Minus') || T.has('Slash')) r -= 1;
			if (pad?.verbunden) { r += pad.rt * 1.0 - (pad.haelt(5) ? 1 : 0) + (pad.haelt(12) ? 1 : 0) - (pad.haelt(13) ? 1 : 0); }
			if (r) this.ziel = klemme(this.ziel * Math.exp(r * dt * 1.35), 1.2, this.zMax);
		}
		this.ziel = klemme(this.ziel, 1.2, this.zMax);
		this.zoom = Math.exp(Math.log(this.zoom) + (Math.log(this.ziel) - Math.log(this.zoom)) * (1 - Math.exp(-dt * 9)));
		this.w += ((this.an ? 1 : 0) - this.w) * (1 - Math.exp(-dt * 8)); if (!this.an && this.w < 0.004) this.w = 0;
		// Maske, Anzeige
		const sicht = this.w > 0.01 && !this.nurPose;
		if (sicht !== this.sichtbarLetzt) { this.sichtbarLetzt = sicht; this.wurzel.style.display = sicht ? 'block' : 'none'; if (sicht) this.zeichneMaske(); }
		const schiebAn = this.an && this.w > 0.3;
		if (schiebAn !== this.schieberAn) { this.schieberAn = schiebAn; this.schieber.style.display = schiebAn ? 'block' : 'none'; }
		document.body.classList.toggle('fernAn', this.w > 0.5);
		if (sicht) {
			const o = weich(0.35, 0.95, this.w); this.wurzel.style.opacity = String(o);
			if (this.maskeW !== Math.min(1280, innerWidth)) this.zeichneMaske();
			this.messT -= dt;
			if (this.messT <= 0 && this.an) { this.messT = 0.12; const m = this.messe(Math.min(3500, a.weit() * 1.35 + 200)); this.entfernung = m; }
			const f = this.faktor();
			this.leseE.textContent = this.entfernung === null ? '— m' : this.entfernung >= 1000 ? (this.entfernung / 1000).toFixed(2).replace('.', ',') + ' km' : Math.round(this.entfernung) + ' m';
			this.leseZ.textContent = '×' + (f < 10 ? f.toFixed(1).replace('.', ',') : Math.round(f));
			const dx = this.dir.x, dz = this.dir.z; let grad = Math.atan2(dx, -dz) * 180 / Math.PI; if (grad < 0) grad += 360;
			this.kompass.textContent = RICHTUNGEN[Math.round(grad / 45) % 8] + ' ' + Math.round(grad) + '°';
			if (schiebAn) this.griff.parentElement.style.setProperty('--a', ''), this.griff.style.top = (1 - this.zoomAnteil()) * 100 + '%';
		}
		this.pflegeDetail(dt);
	}
}
