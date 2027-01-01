// Fußball-Minispiel (17.12.2026, Wunsch: „in der Ego-Perspektive, normal laufen, mit X langsam schießen wie ein flacher Pass, mit Kreis schießen,
// wie bei FIFA, nur nicht so komplex – einfach aus Spaß eine Runde kicken“).
// Auf jedem Fußballplatz (welt_sportplatz.js) liegt ein Ball auf dem Anstoßpunkt. E / Y / Knopf am Ball = Fußball spielen: Ego-Sicht, man läuft
// ganz normal (WASD, Stick, Handy-Knüppel, Sprint wie immer), der Ball bleibt beim Laufen vor dem Fuß (Ballführung).
//   Pass (flach):  Q · linke Maustaste · Controller A (PlayStation: X) · Handy-Knopf „Pass“
//   Schuss:        F · rechte Maustaste · Controller B (PlayStation: Kreis) · Handy-Knopf „Schuss“ – halten = fester (Leiste), loslassen = Schuss;
//                  Blick nach oben = höher. Kopfball: springen (Leertaste/A ohne Ball am Fuß), wenn der Ball auf Kopfhöhe kommt.
// In beiden Toren steht ein einfacher Torwart (läuft auf der Linie mit, hält, was er erreicht). Tore, Paraden und Rekord stehen auf der Tafel.
// Mehrspieler (18.12.2026, Wunsch: „das Wichtigste, dass jeder den Ball sieht“): Wer den Ball zuletzt berührt, ist Besitzer, rechnet die Physik
// (Ball, Tor, Aus, Paraden) und schickt die Lage ~10× je Sekunde ('fb' über den Gastgeber an alle). Die anderen rechnen weiter und werden
// sanft nachgezogen. Gleichzeitige Berührung: höhere Zählnummer k gewinnt, bei Gleichstand die größere Kennung. Hängt als Teil an der Talwiese (deren E-Angebote, Tafel, Handy-Knöpfe, Leiste).
import * as THREE from 'three';
import { KNOPF } from './touch.js';

const V3 = THREE.Vector3, R = 0.11, G = 9.81, MERK = 'osterwieck-fussball';
const klemme = (a, b, c) => Math.max(b, Math.min(c, a));

function ballBild() {
	const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
	x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 256, 128);
	x.fillStyle = '#18191b';
	const flecken = [[32, 64], [96, 64], [160, 64], [224, 64], [0, 18], [64, 18], [128, 18], [192, 18], [256, 18], [0, 110], [64, 110], [128, 110], [192, 110], [256, 110]];
	for (const [px, py] of flecken) { x.beginPath(); for (let k = 0; k < 5; k++) { const w = k / 5 * Math.PI * 2 - Math.PI / 2; x.lineTo(px + Math.cos(w) * 13, py + Math.sin(w) * 11); } x.closePath(); x.fill(); }
	x.strokeStyle = 'rgba(40,40,40,.5)'; x.lineWidth = 1.5;
	for (const [px, py] of flecken) for (const [qx, qy] of flecken) { const d = Math.hypot(px - qx, py - qy); if (d > 40 && d < 72) { x.beginPath(); x.moveTo(px, py); x.lineTo((px + qx) / 2, (py + qy) / 2); x.stroke(); } }
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// einfacher Torwart: Beine, Trikot, Kopf, Arme mit Handschuhen (Höhe 1,85 m, Fuß bei y = 0)
function torwart(trikot) {
	const g = new THREE.Group(), m = f => new THREE.MeshLambertMaterial({ color: f });
	const box = (b, h, t, f, x, y, z) => { const k = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), m(f)); k.position.set(x, y, z); k.castShadow = true; g.add(k); return k; };
	box(0.16, 0.86, 0.2, 0x1d1f24, -0.12, 0.43, 0); box(0.16, 0.86, 0.2, 0x1d1f24, 0.12, 0.43, 0);
	box(0.5, 0.62, 0.28, trikot, 0, 1.17, 0);
	const kopf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), m(0xd9a77f)); kopf.position.set(0, 1.64, 0); g.add(kopf);
	const arm = s => { const a = new THREE.Group(); a.position.set(s * 0.32, 1.42, 0); const o = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.12), m(trikot)); o.position.y = -0.3; const h = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), m(0xf2f2f2)); h.position.y = -0.64; a.add(o, h); a.rotation.z = s * 0.5; g.add(a); return a; };
	g.userData.arme = [arm(-1), arm(1)];
	g.visible = false; return g;
}

export class Fussball {
	constructor(T) {
		this.T = T; const api = T.api;
		this.ball = new THREE.Mesh(new THREE.SphereGeometry(R, 18, 12), new THREE.MeshStandardMaterial({ map: ballBild(), roughness: 0.55, emissive: 0x000000 }));
		this.ball.castShadow = true; this.ball.visible = false; api.scene.add(this.ball);
		this.pos = new V3(); this.v = new V3(); this.F = null; this.aktiv = false; this.suchZeit = 0; this.ruhe = 0; this.aus = 0; this.dreh = new THREE.Quaternion();
		this.waechter = [torwart(0xf2d21b), torwart(0x2fd26b)]; for (const k of this.waechter) api.scene.add(k);
		this.kv = [0, 0]; // Torwart: Lage auf der Linie (quer)
		this.tore = 0; this.parade = 0; this.schuesse = 0; this.ladung = -1; this.puffer = null;
		this.k = 0; this.besitzer = ''; this.sendeZeit = 0; this.fremdBis = 0; this.fremdName = ''; // Mehrspieler
		try { this.rekord = +(localStorage.getItem(MERK) || 0); } catch { this.rekord = 0; }
		this.tPass = this.tSchuss = this.mPass = this.mSchuss = this.kPass = this.kSchuss = false; this.passVor = this.schussVor = false;
		const c = api.renderer.domElement, aufCanvas = e => document.pointerLockElement === c || e.target === c;
		document.addEventListener('mousedown', e => { if (!this.aktiv || !aufCanvas(e)) return; if (e.button === 0) this.mPass = true; if (e.button === 2) this.mSchuss = true; });
		document.addEventListener('mouseup', e => { if (e.button === 0) this.mPass = false; if (e.button === 2) this.mSchuss = false; });
		addEventListener('keydown', e => { if (!this.aktiv || e.repeat || e.target instanceof HTMLInputElement) return; if (e.code === 'KeyQ') this.kPass = true; if (e.code === 'KeyF') this.kSchuss = true; });
		addEventListener('keyup', e => { if (e.code === 'KeyQ') this.kPass = false; if (e.code === 'KeyF') this.kSchuss = false; });
		addEventListener('blur', () => { this.mPass = this.mSchuss = this.kPass = this.kSchuss = this.tPass = this.tSchuss = false; });
	}
	get api() { return this.T.api; }
	felder() { return this.api.welt?.details?.sport?.felder || []; }
	boden(x, z) { return this.api.welt.hoehe(x, z) + 0.02; } // Rasen liegt 2 cm über dem Gelände (L0 in welt_sportplatz.js)
	anstoss() { const F = this.F; this.pos.set(F.x, this.boden(F.x, F.z) + R, F.z); this.v.set(0, 0, 0); this.ruhe = 0; this.aus = 0; this.kv = [0, 0]; if (this.besitzer && this.binBesitzer()) this.sende('sprung'); }

	// ---------- Mehrspieler ----------
	meineId() { return String(this.api.ich?.id || this.api.netz?.meineId || 'ich'); }
	imNetz() { const n = this.api.netz; return !!(n?.aktiv && (n.istGastgeber ? n.leitungen.size : n.zumGastgeber)); }
	binBesitzer() { return !this.besitzer || this.besitzer === this.meineId(); }
	nimmBall() { if (this.besitzer === this.meineId()) return; this.k++; this.besitzer = this.meineId(); this.sende(); } // ich habe ihn berührt
	sende(art) {
		if (!this.F || !this.imNetz()) return;
		const n = this.api.netz, r = x => Math.round(x * 1000) / 1000;
		const m = { t: 'fb', von: this.meineId(), n: String(this.api.ich?.name || '').slice(0, 16), f: [Math.round(this.F.x), Math.round(this.F.z)], k: this.k, p: [r(this.pos.x), r(this.pos.y), r(this.pos.z)], v: [r(this.v.x), r(this.v.y), r(this.v.z)], a: this.aktiv ? 1 : 0, r: r(Math.max(0, this.ruhe)) };
		if (art) m.e = art;
		if (n.istGastgeber) n.rundruf(m); else n.sende(m);
		this.sendeZeit = 0;
	}
	// Lage vom Besitzer (über main.js: vomMitspieler / vomGastgeber)
	empfange(m) {
		if (!m || m.t !== 'fb' || typeof m.von !== 'string' || m.von === this.meineId() || !this.F) return;
		if (!Array.isArray(m.f) || Math.hypot(m.f[0] - this.F.x, m.f[1] - this.F.z) > 2) return; // anderer Platz
		const p = m.p, v = m.v; if (!Array.isArray(p) || !Array.isArray(v) || ![...p, ...v].every(Number.isFinite) || !Number.isFinite(m.k)) return;
		if (m.k < this.k || (m.k === this.k && this.besitzer && this.besitzer !== m.von && m.von < this.besitzer)) return; // ältere Berührung
		this.k = m.k; this.besitzer = m.von;
		if (m.a) { this.fremdBis = performance.now() + 4000; this.fremdName = typeof m.n === 'string' ? m.n : ''; }
		const d = Math.hypot(p[0] - this.pos.x, p[1] - this.pos.y, p[2] - this.pos.z);
		if (m.e || d > 1.5) this.pos.set(p[0], p[1], p[2]); else this.pos.lerp(new V3(p[0], p[1], p[2]), 0.5);
		this.v.set(v[0], v[1], v[2]); this.ruhe = Number.isFinite(m.r) ? m.r : 0; this.aus = 0;
		if (m.e === 'tor') this.api.kurzTipp('TOR' + (this.fremdName ? ' von ' + this.fremdName : '') + '!', 2000);
		if (m.e === 'parade' && this.aktiv) this.api.kurzTipp('Gehalten!', 1000);
	}

	// ---------- Angebot (E / Y / Handy-Knopf) ----------
	angebot(p) {
		if (this.aktiv) return { abstand: 0, text: 'Fußball beenden', tue: () => this.ende() };
		if (!this.F || !this.ball.visible) return null;
		const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
		return d < 2.6 ? { abstand: d, text: 'Fußball spielen', tue: () => this.start() } : null;
	}
	start() {
		const kam = this.api.kam; this.aktiv = true; this.egoVorher = kam.ego; kam.ego = true; kam.neig = 0.42;
		this.tore = 0; this.parade = 0; this.schuesse = 0; this.ladung = -1;
		for (const k of this.waechter) k.visible = true;
		const g = this.geraet();
		this.api.kurzTipp(g === 'pad' ? 'Fußball: A (PS: X) = Pass · B (PS: Kreis) halten = Schuss · Y = Ende' : g === 'handy' ? 'Fußball: Knöpfe Pass und Schuss (halten = fester)' : 'Fußball: Q / Linksklick = Pass · F / Rechtsklick halten = Schuss · E = Ende', 5000);
	}
	ende() {
		const T = this.T; this.aktiv = false; this.api.kam.ego = this.egoVorher ?? false;
		for (const k of this.waechter) k.visible = false;
		T.zeigeKnoepfe(null); T.zeigeTafel(''); T.zeigeLeiste(null);
		if (this.tore > this.rekord) { this.rekord = this.tore; try { localStorage.setItem(MERK, String(this.rekord)); } catch { /* egal */ } }
		if (this.F && !this.imNetz()) this.anstoss(); // mit Mitspielern bleibt der Ball liegen, wo er ist
		this.sende();
	}
	geraet() { const a = this.api; return a.pad?.aktiv ? 'pad' : a.touch?.aktiv ? 'handy' : 'pc'; }

	// ---------- jedes Bild ----------
	update(dt) {
		const api = this.api, ich = api.ich; if (!api.welt?.hoehe || !ich?.pos) return;
		dt = Math.min(dt, 0.05);
		// nächstes Feld suchen (nur wenn nicht gespielt wird)
		if (!this.aktiv && (this.suchZeit -= dt) <= 0) {
			this.suchZeit = 0.5; let best = null, bd = 160;
			for (const F of this.felder()) { const d = Math.hypot(F.x - ich.pos.x, F.z - ich.pos.z) - F.FL / 2; if (d < bd) { bd = d; best = F; } }
			if (best !== this.F) { this.F = best; this.besitzer = ''; this.k = 0; if (best) this.anstoss(); }
		}
		const F = this.F; this.ball.visible = !!F;
		if (!F) return;
		if (this.aktiv) {
			const [u, v] = F.lokal(ich.pos.x, ich.pos.z);
			if (ich.imAuto >= 0 || Math.abs(u) > F.FL / 2 + 30 || Math.abs(v) > F.FW / 2 + 30) { this.ende(); api.kurzTipp('Fußball beendet.', 1800); return; }
			this.eingabe(dt);
		}
		this.fuehre(dt);
		const schritte = Math.ceil(Math.max(1, this.v.length() * dt / 0.08)); // schnelle Bälle in kleinen Schritten (Pfosten, Torwart)
		for (let i = 0; i < schritte; i++) this.schritt(dt / schritte);
		const spiel = this.aktiv || performance.now() < this.fremdBis; // auch wenn nur ein Mitspieler kickt: Torwarte stehen
		for (const k of this.waechter) k.visible = spiel;
		if (spiel) this.torwarte(dt);
		if (this.besitzer && this.binBesitzer() && this.imNetz()) { // Besitzer: Lage schicken, schnell bei Bewegung, sonst selten
			this.sendeZeit += dt; const bewegt = this.v.lengthSq() > 0.003 || this.ruhe > 0;
			if (this.sendeZeit > (bewegt ? 0.1 : 1.5)) this.sende();
		}
		// Ball zeichnen: Lage, Rollen, nachts vom Flutlicht angestrahlt
		const sp = Math.hypot(this.v.x, this.v.z);
		if (sp > 0.02) { const achse = new V3(this.v.z, 0, -this.v.x).normalize(); this.dreh.premultiply(new THREE.Quaternion().setFromAxisAngle(achse, sp * dt / R)); }
		this.ball.position.copy(this.pos); this.ball.quaternion.copy(this.dreh);
		this.ball.material.emissive.setScalar(0.45 * (api.welt.tageszeit?.lampenAn ?? 0));
	}

	// Pass und Schuss aus Tastatur, Maus, Controller, Handy-Knöpfen
	eingabe(dt) {
		const T = this.T, pad = this.api.pad, padOk = !!pad?.aktiv;
		const pass = this.kPass || this.mPass || this.tPass || (padOk && pad.haelt(KNOPF.A)), schuss = this.kSchuss || this.mSchuss || this.tSchuss || (padOk && pad.haelt(KNOPF.B));
		if (pass && !this.passVor) this.puffer = { art: 'pass', t: 0.3 };
		if (schuss && !this.schussVor) this.ladung = 0;
		if (schuss && this.ladung >= 0) this.ladung += dt;
		if (this.ladung >= 0) { // beim Aufladen bleibt der Ball am Fuß (rollt sonst aus der Reichweite, bevor man loslässt)
			const ich = this.api.ich, dd = Math.hypot(this.pos.x - ich.pos.x, this.pos.z - ich.pos.z);
			if (dd < 2.5 && this.pos.y - this.boden(this.pos.x, this.pos.z) < 0.4) { const f = Math.exp(-5 * dt); this.v.x *= f; this.v.z *= f; }
		}
		if (!schuss && this.schussVor && this.ladung >= 0) { this.puffer = { art: 'schuss', k: klemme(this.ladung / 0.9, 0, 1), t: 0.3 }; this.ladung = -1; }
		this.passVor = pass; this.schussVor = schuss;
		if (this.puffer) { if (this.trete(this.puffer)) this.puffer = null; else if ((this.puffer.t -= dt) <= 0) { this.puffer = null; this.api.kurzTipp('Zu weit weg vom Ball.', 900); } }
		T.zeigeLeiste(this.ladung >= 0 ? klemme(this.ladung / 0.9, 0, 1) : null, [0.55, 0.85]);
		T.zeigeKnoepfe([{ text: 'Pass', an: () => { this.tPass = true; }, aus: () => { this.tPass = false; } }, { text: 'Schuss', an: () => { this.tSchuss = true; }, aus: () => { this.tSchuss = false; } }]);
		const g = this.geraet(), hilfe = g === 'pad' ? 'A (PS: X) Pass · B (PS: Kreis) halten Schuss · Y Ende' : g === 'handy' ? 'Knöpfe Pass / Schuss · Blick hoch = höher' : 'Q / Linksklick Pass · F / Rechtsklick halten Schuss · E Ende';
		T.zeigeTafel(`<b>Fußball</b><br>Tore: ${this.tore} · Schüsse: ${this.schuesse}<br>Paraden Torwart: ${this.parade}<br>Rekord: ${Math.max(this.rekord, this.tore)} Tore<br><span style="font-weight:400;font-size:12px;opacity:.8">${hilfe}</span>`);
	}
	// Ball treten, wenn er nah genug am Fuß ist (true = getreten)
	trete(p) {
		const ich = this.api.ich, dx = this.pos.x - ich.pos.x, dz = this.pos.z - ich.pos.z;
		if (Math.hypot(dx, dz) > (p.art === "schuss" ? 2.4 : 2) || this.pos.y - this.boden(this.pos.x, this.pos.z) > 0.9) return false;
		const d = this.api.camera.getWorldDirection(new V3()), neig = klemme(d.y, -0.25, 0.6); d.y = 0; d.normalize();
		if (p.art === 'pass') { this.v.set(d.x * 13, 0.6, d.z * 13); }
		else { const s = 15 + 15 * p.k; this.v.set(d.x * s, 2 + 4.5 * p.k + Math.max(0, neig + 0.05) * s * 0.55, d.z * s); this.schuesse++; }
		this.pos.y = Math.max(this.pos.y, this.boden(this.pos.x, this.pos.z) + R + 0.01); this.fuehrungAus = 0.35;
		this.k++; this.besitzer = this.meineId(); this.sende();
		return true;
	}
	// Ballführung und Anstoßen: läuft man in den Ball, rollt er vor dem Fuß mit; Kopfball beim Sprung
	fuehre(dt) {
		const ich = this.api.ich; this.fuehrungAus = Math.max(0, (this.fuehrungAus || 0) - dt);
		if (ich.imAuto >= 0 || ich.bank) return;
		const dx = this.pos.x - ich.pos.x, dz = this.pos.z - ich.pos.z, d = Math.hypot(dx, dz), hoch = this.pos.y - ich.pos.y;
		if (hoch > 1.35 && hoch < 2.05 && d < 0.55 && !ich.amBoden) { // Kopfball in Blickrichtung
			const b = this.api.camera.getWorldDirection(new V3()); b.y = 0; b.normalize(); this.v.set(b.x * 9, 2, b.z * 9); this.fuehrungAus = 0.4; this.nimmBall(); return;
		}
		if (hoch > 0.6 || this.fuehrungAus > 0) return;
		const fx = Math.sin(ich.blick), fz = Math.cos(ich.blick), tempo = ich.tempo || 0, vorn = d > 0.01 ? (dx * fx + dz * fz) / d : 0;
		if (this.aktiv && tempo > 0.5 && d < 1.05 && vorn > 0.2) { // Ball am Fuß: Ziel 0,7 m vor der Figur
			const zx = ich.pos.x + fx * 0.7, zz = ich.pos.z + fz * 0.7, a = Math.min(1, dt * 10);
			this.v.x += ((zx - this.pos.x) * 6 + fx * tempo - this.v.x) * a; this.v.z += ((zz - this.pos.z) * 6 + fz * tempo - this.v.z) * a;
			this.nimmBall();
		} else if (d < 0.42 && d > 0.001) { // angestoßen
			const nx = dx / d, nz = dz / d, rein = this.v.x * nx + this.v.z * nz, ziel = Math.max(rein, tempo * 1.3 + 0.6);
			this.v.x += nx * (ziel - rein); this.v.z += nz * (ziel - rein);
			this.pos.x = ich.pos.x + nx * 0.42; this.pos.z = ich.pos.z + nz * 0.42;
			this.nimmBall();
		}
	}
	// Physik eines Teilschritts: Schwerkraft, Aufprall, Rollen auf Rasen, Pfosten, Latte, Netz, Tor, Aus
	schritt(dt) {
		const F = this.F, p = this.pos, v = this.v, alt = F.lokal(p.x, p.z);
		v.y -= G * dt; v.multiplyScalar(1 - 0.012 * dt);
		p.addScaledVector(v, dt);
		const gy = this.boden(p.x, p.z) + R;
		if (p.y <= gy) {
			p.y = gy;
			if (v.y < -1.4) { v.y = -v.y * 0.5; v.x *= 0.88; v.z *= 0.88; }
			else {
				v.y = 0; const s = Math.hypot(v.x, v.z);
				if (s > 0) { const neu = Math.max(0, s * Math.exp(-dt * 0.5) - 0.45 * dt); v.x *= neu / s; v.z *= neu / s; }
			}
		}
		// Tore: in Feldkoordinaten rechnen
		const [u, w] = F.lokal(p.x, p.z), A = F.FL / 2, hb = F.tw / 2, e = [F.ex, F.ez], q = [F.qx, F.qz];
		let vu = v.x * e[0] + v.z * e[1], vw = v.x * q[0] + v.z * q[1];
		const setzeV = () => { v.x = e[0] * vu + q[0] * vw; v.z = e[1] * vu + q[1] * vw; };
		const setzeP = (uu, ww) => { const [x, z] = F.P(uu, ww); p.x = x; p.z = z; };
		for (const sg of [-1, 1]) {
			const g = sg * A, [gx, gz] = F.P(g, 0), yb = this.boden(gx, gz) - 0.02, y = p.y - yb;
			if (Math.abs(u - g) > F.tt + 1.5 || Math.abs(w) > hb + 1.5) continue;
			// Pfosten (senkrecht) und Latte (waagerecht)
			for (const pw of [-hb, hb]) {
				const du = u - g, dw = w - pw, d = Math.hypot(du, dw);
				if (y < F.th && d < 0.06 + R && d > 1e-4) { const nu = du / d, nw = dw / d, rein = vu * nu + vw * nw; if (rein < 0) { vu -= 1.6 * rein * nu; vw -= 1.6 * rein * nw; setzeV(); } setzeP(g + nu * (0.06 + R), pw + nw * (0.06 + R)); this.klang(); return; }
			}
			{ const du = u - g, dy = y - F.th, d = Math.hypot(du, dy); if (Math.abs(w) < hb && d < 0.06 + R && d > 1e-4) { const nu = du / d, ny = dy / d, rein = vu * nu + v.y * ny; if (rein < 0) { vu -= 1.6 * rein * nu; v.y -= 1.6 * rein * ny; setzeV(); } setzeP(g + nu * (0.06 + R), w); p.y = yb + F.th + ny * (0.06 + R); this.klang(); return; } }
			const drinAlt = sg * alt[0] > A && Math.abs(alt[1]) < hb, drin = sg * u > A && sg * u < A + F.tt && Math.abs(w) < hb && y < F.th;
			if (drin && !drinAlt) {
				if (sg * alt[0] <= A && Math.abs(alt[1]) < hb - R * 0.3 && y < F.th - R * 0.3) this.tor(sg);       // über die Linie zwischen den Pfosten: Tor
				else { vu = -vu * 0.25; vw = -vw * 0.25; v.y *= 0.3; setzeV(); setzeP(alt[0], alt[1]); return; } // von außen ins Netz: prallt ab
			}
			if (drin) { // im Netz: bremst stark, Wände halten ihn drin
				const fa = Math.exp(-dt * 6); vu *= fa; vw *= fa;
				let uu = u, ww = w; if (sg * uu > A + F.tt - R) { uu = sg * (A + F.tt - R); vu = 0; } if (Math.abs(ww) > hb - R) { ww = Math.sign(ww) * (hb - R); vw = 0; }
				setzeV(); setzeP(uu, ww);
			}
		}
		// Aus: kurz liegen lassen, dann an der Linie wieder hinlegen (Einwurf / Abstoß)
		const B = F.FW / 2, imNetz = Math.abs(u) > A && Math.abs(u) < A + F.tt + 0.2 && Math.abs(w) < hb;
		if (this.ruhe > 0) { this.ruhe -= dt; if (this.ruhe <= 0 && this.binBesitzer()) this.anstoss(); return; }
		if (!imNetz && (Math.abs(u) > A + 3 || Math.abs(w) > B + 3)) {
			this.aus += dt;
			if (this.aus > 1.2 && this.binBesitzer()) {
				this.aus = 0; let uu = klemme(u, -A + 1, A - 1), ww = klemme(w, -B + 1, B - 1); if (Math.abs(u) > A + 3) { uu = Math.sign(u) * (A - 6 * F.s); ww = klemme(w, -8, 8); }
				setzeP(uu, ww); p.y = this.boden(p.x, p.z) + R; v.set(0, 0, 0);
				if (this.aktiv) this.api.kurzTipp(Math.abs(u) > A + 3 ? 'Aus – Abstoß' : 'Aus – Einwurf', 1400);
				this.sende('sprung');
			}
		} else this.aus = 0;
	}
	tor(sg) {
		if (!this.binBesitzer()) return; // zählt nur der Besitzer (die anderen bekommen 'tor')
		this.ruhe = 2.2; this.sende('tor');
		if (!this.aktiv) return;
		this.tore++; this.api.kurzTipp('TOOOR! ' + this.tore + (this.tore === 1 ? ' Tor' : ' Tore'), 2200);
	}
	klang() { /* Pfosten: bewusst ohne Ton, nur Abprall */ }
	// Torwarte: laufen auf der Linie mit, halten, was sie erreichen (Reichweite 0,9 m, 3,4 m/s)
	torwarte(dt) {
		const F = this.F, [bu, bw] = F.lokal(this.pos.x, this.pos.z), A = F.FL / 2, hb = F.tw / 2, e = [F.ex, F.ez], q = [F.qx, F.qz];
		const vu = this.v.x * e[0] + this.v.z * e[1], vw = this.v.x * q[0] + this.v.z * q[1];
		this.waechter.forEach((k, i) => {
			const sg = i ? 1 : -1, ku = sg * (A - 0.7);
			let ziel = klemme(bw * 0.35, -hb + 0.4, hb - 0.4);
			const kommt = vu * sg > 2 && Math.abs(ku - bu) < 40;
			if (kommt) { const t = (ku - bu) / vu; ziel = klemme(bw + vw * Math.max(0, t - 0.12), -hb + 0.3, hb - 0.3); }
			const schritt = klemme(ziel - this.kv[i], -3.4 * dt, 3.4 * dt); this.kv[i] += schritt;
			const [x, z] = F.P(ku, this.kv[i]), y = this.boden(x, z) - 0.02;
			k.position.set(x, y, z); k.rotation.y = Math.atan2(-sg * e[0], -sg * e[1]);
			const hecht = kommt ? klemme((ziel - this.kv[i]) * 0.7, -0.9, 0.9) : 0;
			k.rotation.z += (-sg * hecht - k.rotation.z) * Math.min(1, dt * 8);
			for (const a of k.userData.arme) a.rotation.z += ((kommt ? Math.sign(a.position.x) * 2.4 : Math.sign(a.position.x) * 0.5) - a.rotation.z) * Math.min(1, dt * 8);
			// Parade
			const hoeheBall = this.pos.y - y;
			if (this.binBesitzer() && Math.abs(bu - ku) < 0.45 && Math.abs(bw - this.kv[i]) < 0.9 && hoeheBall < 2.15 && vu * sg > 0) {
				const s = Math.hypot(vu, vw), nu = -sg * Math.max(3, s * 0.25), nw = (Math.random() - 0.5) * 6;
				this.v.set(e[0] * nu + q[0] * nw, 2.5, e[1] * nu + q[1] * nw);
				const [px, pz] = F.P(ku - sg * 0.5, bw); this.pos.x = px; this.pos.z = pz;
				this.parade++; this.api.kurzTipp('Gehalten!', 1200); this.sende('parade');
			}
		});
	}
}
