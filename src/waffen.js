// Waffenrad und Paintball überall in der Welt (Wunsch 12.12.2026: „Waffenmenü wie GTA, nur Paintball, wieder wegstecken können“).
// Q halten (Handy: Knopf „Waffe“ halten, Controller: Steuerkreuz links halten) öffnet das Rad; Maus/Finger/rechter Stick zeigt auf
// eine Waffe, Loslassen wählt sie. „Hände“ steckt weg. Zu Fuß: Linksklick / RT / Knopf „Feuer“ schießt Farbkugeln (Bogenflug mit
// Schwerkraft). Treffer auf Boden, Häuser, Bäume, Mauern (über welt.boden/welt.blockiert), dazu Zusatzziele (z. B. die Paintball-Arena
// der Untergrund-Halle) und Mitspieler. Nur Farbe, kein Schaden: Getroffene sehen einen roten Rand, beide Zähler laufen mit.
// Mehrspieler über den Talwiese-Stand (tw): wa = Waffe in der Hand, ws = letzte Schüsse [nr, x, y, z, vx, vy, vz, art], wt = letzte Treffer [nr, Kennung].
import * as THREE from 'three';
import * as P from './talwiese/pose.js';
import { Fernglas, baueFernglasModell, fernPose, FERN_ART } from './fernglas.js'; // Fernglas (Art 6), Auftrag 17

const V3 = THREE.Vector3;
// art: 0 Hände (weggesteckt) · 1 Pistole · 2 Markierer (Dauerfeuer) · 3 Schrotflinte (6 Kugeln) · 4 Farbbeutel (Wurf, großer Klecks) · 5 Taschenlampe
export const WAFFEN = [
	{ name: 'Hände', zeichen: '✋' },
	{ name: 'Paintball-Pistole', zeichen: '🔫', takt: 0.26, tempo: 40, streu: 0.006, kugeln: 1, klecks: 0.45 },
	{ name: 'Markierer', zeichen: '🎯', takt: 0.11, tempo: 48, streu: 0.014, kugeln: 1, auto: true, klecks: 0.5 },
	{ name: 'Farb-Schrotflinte', zeichen: '💥', takt: 0.85, tempo: 36, streu: 0.055, kugeln: 6, klecks: 0.38 },
	{ name: 'Farbbeutel', zeichen: '🎨', takt: 0.95, tempo: 17, streu: 0, kugeln: 1, wurf: true, klecks: 1.6, flaeche: 2.2 },
	{ name: 'Taschenlampe', zeichen: '🔦', lampe: true }, // 12.12.2026 (Wunsch): fürs Dunkle, Wald bei Nacht; Feuer-Taste schaltet an/aus
	{ name: 'Fernglas', zeichen: '🔭', fernglas: true }, // 15.12.2026 (Auftrag 17): anlegen = zoomen, siehe fernglas.js
];
// Taschenlampe: Stärke (Candela), Reichweite (m), halber Öffnungswinkel (Bogenmaß). Ein einziges echtes Licht, nur für mich;
// bei Mitspielern leuchten nur Glas und ein schwacher Lichtkegel (kostet nichts).
export const LAMPE = { staerke: 520, weit: 55, winkel: 0.36 };
const FARBEN = [0xff2d6f, 0x2dd4ff, 0xa6ff2d, 0xffb52d, 0xb36bff, 0xff6b2d];
export function farbeVon(id) { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return FARBEN[h % FARBEN.length]; }
// Paintball-Teams (15.12.2026, Wunsch: „gibt es Teams und Farben?“): Ohne Team zählt die Farbe je Spieler wie bisher; mit Team färbt sich alles in der Teamfarbe
// (Markierer/Pistole, Kugeln, Treffer-Flecken, Armbinde am linken Arm). K wechselt das Team (Handy: Knopf „Team“), in der Paintball-Arena stehen dazu vier Farb-Gestelle.
export const TEAMS = [{ name: 'Ohne Team', farbe: 0 }, { name: 'Rot', farbe: 0xff3030 }, { name: 'Blau', farbe: 0x2f7bff }, { name: 'Grün', farbe: 0x35d65a }, { name: 'Gelb', farbe: 0xffd21a }];
let meinTeamFarbe = 0;   // Farbe meiner Waffe (für Modelle, die später gebaut werden, z. B. die Ego-Hände)
const teamGueltig = t => Number.isInteger(t) && t > 0 && t < TEAMS.length ? t : 0;
export const teamFarbe = t => TEAMS[teamGueltig(t)].farbe;
// Armbinde: ein Ring in Teamfarbe um den linken Oberarm (f = Figur, t = Team, 0 = keine)
export function armbinde(f, t) {
	const arm = f?.gelenke?.arme?.find(a => a.seite > 0); if (!arm) return;
	arm.schulter.children.filter(o => o.name === 'armbinde').forEach(o => o.removeFromParent());
	if (!teamGueltig(t)) return;
	const m = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.075, 14, 1, true), new THREE.MeshStandardMaterial({ color: teamFarbe(t), emissive: teamFarbe(t), emissiveIntensity: 0.45, roughness: 0.6, side: THREE.DoubleSide }));
	m.name = 'armbinde'; m.position.y = -0.1; arm.schulter.add(m);
}
const r2 = v => Math.round(v * 100) / 100;
const MAX_KLECKSE = 300;

// Klecks-Bild: unregelmäßiger Farbfleck mit Spritzern (weiß, wird je Klecks eingefärbt)
function klecksTextur() {
	const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
	x.fillStyle = '#fff';
	x.beginPath(); for (let i = 0; i <= 24; i++) { const w = i / 24 * Math.PI * 2, r = 34 + Math.sin(w * 5) * 7 + Math.sin(w * 3 + 1) * 5; x.lineTo(64 + Math.cos(w) * r, 64 + Math.sin(w) * r); } x.fill();
	for (let i = 0; i < 14; i++) { const w = i * 2.4, d = 40 + (i * 7) % 20, r = 3 + (i * 5) % 6; x.beginPath(); x.arc(64 + Math.cos(w) * d, 64 + Math.sin(w) * d, r, 0, 7); x.fill(); }
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Modelle (Lauf zeigt nach +z, Griff unten): Pistole, Markierer mit Kugelbehälter, Schrotflinte mit Pumpe, Farbbeutel
export function baueWaffenModell(art, farbe) { return baueModell(art, farbe); } // farbe: Teamfarbe (ohne Angabe: meine)
// Griffart je Waffe: ein = eine Hand (Pistole, Taschenlampe, Farbbeutel), zwei = beide Hände (Markierer, Schrotflinte)
export const haltungVon = art => art === 2 || art === 3 ? 'zwei' : art === FERN_ART ? 'fern' : art ? 'ein' : 'frei';
// Haltung der Figur setzen (Fernglas: Hände vor den Augen, an = 0 … 1 angelegt; sonst P.waffe)
const posiere = (f, art, an = 1, modell = null) => {
	if (art === FERN_ART) fernPose(f, an, modell); else P.waffe(f, 1, haltungVon(art));
	if (f?.liegt > 0) for (const a of f.gelenke.arme) if (haltungVon(art) !== 'ein' || a.seite < 0) a.schulter.rotation.x -= 1.3 * f.liegt; // im Liegen zeigt der Lauf nach vorn statt in den Boden
};
function baueModell(art, farbe) {
	if (art === FERN_ART) return baueFernglasModell();
	const tf = farbe === undefined ? meinTeamFarbe : farbe; // Teamfarbe (0 = Standardfarben)
	const g = new THREE.Group(), m = (geo, farbe, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.45, metalness: farbe === 0x2a2d31 ? 0.5 : 0.1 })); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
	const B = (a, b, c) => new THREE.BoxGeometry(a, b, c), Z = (r, l) => new THREE.CylinderGeometry(r, r, l, 10);
	if (art === 1) { m(B(0.04, 0.06, 0.2), 0x2a2d31, 0, 0, 0.06); m(Z(0.014, 0.12), 0x2a2d31, 0, 0.012, 0.2, Math.PI / 2); m(B(0.035, 0.1, 0.05), tf || 0xff7a1a, 0, -0.07, -0.01); }
	else if (art === 2) { m(B(0.05, 0.08, 0.2), tf || 0x2a6bff, 0, -0.01, 0.03); m(Z(0.02, 0.34), 0x2a2d31, 0, 0, 0.27, Math.PI / 2); m(new THREE.SphereGeometry(0.06, 12, 8), 0xffffff, 0, 0.08, 0.02).material.transparent = true; m(B(0.03, 0.1, 0.04), 0x2a2d31, 0, -0.08, 0); m(B(0.04, 0.05, 0.16), 0x2a2d31, 0, -0.01, -0.13); }
	else if (art === 3) { m(B(0.05, 0.07, 0.26), 0x3d2a1e, 0, 0, -0.05); m(Z(0.022, 0.5), 0x2a2d31, 0, 0.015, 0.3, Math.PI / 2); m(Z(0.03, 0.14), tf || 0xffd21a, 0, -0.025, 0.28, Math.PI / 2); m(B(0.03, 0.09, 0.04), 0x2a2d31, 0, -0.07, 0.0); }
	else if (art === 4) { const k = m(new THREE.SphereGeometry(0.075, 12, 9), tf || 0xff2d6f, 0, 0, 0.05); k.scale.set(1, 0.85, 1.1); m(Z(0.02, 0.05), 0xffffff, 0, 0.07, 0.05); }
	else if (art === 5) { // Taschenlampe: schwarzer Griff, dickerer Kopf, Glas vorn (glüht, wenn an), Lichtkegel als Hülle
		m(Z(0.019, 0.17), 0x2a2d31, 0, 0, 0.03, Math.PI / 2);
		m(new THREE.CylinderGeometry(0.032, 0.021, 0.07, 12), 0x2a2d31, 0, 0, 0.145, Math.PI / 2);
		m(B(0.012, 0.012, 0.03), 0xff7a1a, 0, 0.02, 0.02);
		const glas = new THREE.Mesh(new THREE.CircleGeometry(0.029, 14), new THREE.MeshBasicMaterial({ color: 0x555555 })); glas.position.z = 0.181; g.add(glas);
		const L = 7, kegel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, Math.tan(LAMPE.winkel) * L * 0.8, L, 20, 1, true),
			new THREE.MeshBasicMaterial({ color: 0xfff2d6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
		kegel.rotation.x = Math.PI / 2; kegel.position.z = 0.18 + L / 2; kegel.visible = false; g.add(kegel);
		g.userData.lampe = { glas, kegel };
	}
	return g;
}

export class Waffen {
	// api: { scene, camera, renderer, welt, ich, andere, steuer, pad, touch, kurzTipp, zustand(), frei() (darf ich gerade?), extraZiele() (Meshes), ton? }
	constructor(api) {
		this.api = api; this.art = 0; this.radOffen = false; this.radWahl = 0; this.radVek = new THREE.Vector2();
		this.kugeln = []; this.kugelGeo = new THREE.SphereGeometry(0.035, 8, 6);
		this.kugelStoffe = new Map();
		this.kleckse = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: klecksTextur(), transparent: true, alphaTest: 0.3, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, depthWrite: false }), MAX_KLECKSE);
		this.kleckse.count = 0; this.kleckse.frustumCulled = false; api.scene.add(this.kleckse); this.klecksNr = 0;
		this.nr = 0; this.meineWs = []; this.meineWt = []; this.gesehenWs = new Map(); this.gesehenWt = new Map();
		this.team = teamGueltig(+(localStorage.getItem('osterwieck-pb-team') || 0)); meinTeamFarbe = teamFarbe(this.team);
		this.treffer = 0; this.getroffen = 0; this.takt = 0; this.feuer = false; this.warFeuer = false;
		this.modell = null; this.fremdeModelle = new Map(); // Figur → { art, g }
		this.ray = new THREE.Raycaster();
		// Taschenlampe: von Anfang an in der Szene (Stärke 0 = aus), damit beim Einschalten nichts neu übersetzt werden muss
		this.lampeAn = true; this.licht = new THREE.SpotLight(0xfff2d6, 0, LAMPE.weit, LAMPE.winkel, 0.55, 1.4); this.licht.castShadow = false;
		api.scene.add(this.licht, this.licht.target);
		this.fern = new Fernglas({ camera: api.camera, canvas: api.renderer.domElement, welt: api.welt, ich: api.ich, pad: api.pad, touch: api.touch, kurzTipp: api.kurzTipp,
			darf: () => this.darfRad() && !this.radOffen, art: () => this.art, stufe: () => api.stufe?.() || 'hoch', weit: () => api.weit?.() || 800, wetter: () => api.wetter?.() });
		this.baueAnzeige(); this.eingaben();
	}

	// ---------- Anzeige: Rad, Fadenkreuz, Zähler, roter Rand, Handy-Knöpfe ----------
	baueAnzeige() {
		const d = (css, html = '') => { const e = document.createElement('div'); e.style.cssText = css; e.innerHTML = html; document.body.appendChild(e); return e; };
		this.rad = d('position:fixed;left:50%;top:50%;width:340px;height:340px;margin:-170px 0 0 -170px;border-radius:50%;background:radial-gradient(circle, rgba(10,12,16,.35) 0 22%, rgba(10,12,16,.78) 23% 70%, rgba(10,12,16,0) 71%);z-index:45;display:none;pointer-events:none;font:700 13px system-ui,sans-serif;color:#fff');
		this.radTeile = WAFFEN.map((w, i) => {
			const a = this.winkel(i), e = document.createElement('div');
			e.style.cssText = `position:absolute;left:${170 + Math.sin(a) * 118 - 46}px;top:${170 - Math.cos(a) * 118 - 34}px;width:92px;height:68px;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;text-align:center;transition:transform .08s,background .08s`;
			e.innerHTML = `<div style="font-size:26px">${w.zeichen}</div><div style="font-size:11px;line-height:1.1">${w.name}</div>`;
			this.rad.appendChild(e); return e;
		});
		this.radName = document.createElement('div'); this.radName.style.cssText = 'position:absolute;left:0;right:0;top:158px;text-align:center;font-size:14px;opacity:.9'; this.rad.appendChild(this.radName);
		this.kreuz = d('position:fixed;left:50%;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px;pointer-events:none;z-index:30;display:none',
			'<svg width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="6" fill="none" stroke="#fff" stroke-width="1.5" opacity=".85"/><circle cx="11" cy="11" r="1.5" fill="#ff2d6f"/></svg>');
		this.zaehler = d('position:fixed;left:50%;top:14px;transform:translateX(-50%);padding:4px 12px;border-radius:8px;background:rgba(10,12,16,.6);color:#fff;font:700 13px system-ui,sans-serif;pointer-events:none;z-index:30;display:none');
		this.rot = d('position:fixed;inset:0;pointer-events:none;z-index:29;opacity:0;background:radial-gradient(ellipse at center, rgba(255,0,80,0) 40%, rgba(255,0,80,.55) 100%)'); this.rotT = 0;
		// Handy: „Waffe“ (halten = Rad) und „Feuer“
		this.knoepfe = d('position:fixed;right:18px;bottom:300px;display:none;flex-direction:column;gap:10px;z-index:31');
		this.knoepfe.className = 'waffenKnoepfe'; // Handy quer: Knöpfe unten neben die rechten Daumenknöpfe (stil.css), sonst liegen sie auf den Menüknöpfen
		const knopf = (text, an, aus) => {
			const e = document.createElement('button'); e.textContent = text;
			e.style.cssText = 'width:64px;height:64px;border-radius:50%;border:2px solid rgba(255,255,255,.7);background:rgba(20,30,40,.55);color:#fff;font:700 12px system-ui;touch-action:none';
			e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); e.setPointerCapture?.(ev.pointerId); an(ev); });
			e.addEventListener('pointermove', ev => { if (this.radOffen && this.radQuelle === 'touch') { this.radVek.set(ev.clientX - innerWidth / 2, ev.clientY - innerHeight / 2); } });
			e.addEventListener('pointerup', ev => { ev.preventDefault(); ev.stopPropagation(); aus(ev); });
			e.addEventListener('pointercancel', () => aus());
			this.knoepfe.appendChild(e); return e;
		};
		this.knopfWaffe = knopf('Waffe', () => this.oeffneRad('touch'), () => this.schliesseRad(true));
		this.knopfFeuer = knopf('Feuer', () => { if (this.art === FERN_ART) this.fern.umschalten(); else this.feuerTouch = true; }, () => { this.feuerTouch = false; }); // Fernglas: antippen = anlegen / absetzen
		this.knopfTeam = knopf('Team', () => this.naechstesTeam());
	}
	winkel(i) { return i / WAFFEN.length * Math.PI * 2; } // 0 = oben, im Uhrzeigersinn

	eingaben() {
		const c = this.api.renderer.domElement;
		addEventListener('keydown', e => {
			if (e.target instanceof HTMLInputElement || e.repeat) return;
			if (e.code === 'KeyQ' && this.darfRad()) { this.oeffneRad('maus'); }
			if (e.code === 'KeyK' && this.darfRad() && !this.radOffen) this.naechstesTeam();
		});
		addEventListener('keyup', e => { if (e.code === 'KeyQ' && this.radOffen && this.radQuelle === 'maus') this.schliesseRad(true); });
		addEventListener('blur', () => { if (this.radOffen) this.schliesseRad(false); this.feuer = false; });
		document.addEventListener('mousemove', e => { if (this.radOffen && this.radQuelle === 'maus') { this.radVek.x += e.movementX; this.radVek.y += e.movementY; if (this.radVek.length() > 120) this.radVek.setLength(120); } });
		document.addEventListener('mousedown', e => { if (e.button === 0 && this.art && (document.pointerLockElement === c || e.target === c)) this.feuer = true; });
		document.addEventListener('mouseup', e => { if (e.button === 0) this.feuer = false; });
		addEventListener('wheel', e => { if (this.radOffen) { this.radWahl = (this.radWahl + (e.deltaY > 0 ? 1 : WAFFEN.length - 1)) % WAFFEN.length; this.radVek.set(0, 0); this.zeigeRad(); } }, { passive: true });
	}
	// Rad nur zu Fuß im Spiel, nicht im Auto, nicht in Boot/Hängematte/Hoverbike
	darfRad() { const a = this.api; return a.zustand() === 'spiel' && a.ich.imAuto < 0 && a.frei(); }
	oeffneRad(quelle) {
		if (this.radOffen || !this.darfRad()) return;
		this.radOffen = true; this.radQuelle = quelle; this.radWahl = this.art; this.radVek.set(0, 0);
		this.rad.style.display = 'block'; this.zeigeRad();
	}
	schliesseRad(waehlen) {
		if (!this.radOffen) return;
		this.radOffen = false; this.rad.style.display = 'none';
		if (waehlen && this.darfRad()) this.waehle(this.radWahl);
	}
	zeigeRad() {
		this.radTeile.forEach((e, i) => { const an = i === this.radWahl; e.style.background = an ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.08)'; e.style.color = an ? '#111' : '#fff'; e.style.transform = an ? 'scale(1.08)' : 'none'; });
		this.radName.textContent = WAFFEN[this.radWahl].name;
	}
	waehle(art) {
		if (art === this.art) return;
		const ich = this.api.ich, f = ich.figur;
		if (this.modell) { this.modell.removeFromParent(); this.modell = null; }
		this.art = art; this.figurVon = f;
		if (art && f) { this.modell = baueModell(art, teamFarbe(this.team)); P.rechteHand(f).add(this.modell); this.modell.position.set(0, -0.31, 0.02); this.modell.rotation.set(...P.waffeDrehung(haltungVon(art))); }
		if (!art && f) P.waffe(f, 0);
		if (f) armbinde(f, art ? this.team : 0);
		if (WAFFEN[art]?.lampe) this.lampeAn = true;
		const taste = this.api.touch?.aktiv ? 'Feuer-Knopf' : this.api.pad?.aktiv ? 'RT' : 'Linksklick';
		this.api.kurzTipp(!art ? 'Waffe weggesteckt' : WAFFEN[art].lampe ? 'Taschenlampe · ' + taste + ': an/aus' : WAFFEN[art].name + ' · ' + taste + ' schießt · Q: Rad', 2000);
	}
	// Team wechseln (K, Knopf „Team“, Farb-Gestelle in der Arena): 0 = ohne Team, 1 Rot, 2 Blau, 3 Grün, 4 Gelb
	setzeTeam(t, still = false) {
		t = teamGueltig(t); this.team = t; meinTeamFarbe = teamFarbe(t); localStorage.setItem('osterwieck-pb-team', String(t));
		const a = this.art; this.art = 0; if (this.modell) { this.modell.removeFromParent(); this.modell = null; } if (a) this.waehle(a); // Modell in neuer Farbe
		armbinde(this.api.ich.figur, a ? t : 0);
		if (!still) this.api.kurzTipp('Paintball-Team: ' + TEAMS[t].name + (t ? ' · K wechselt' : ' · Farbe je Spieler'), 2000);
	}
	naechstesTeam() { this.setzeTeam((this.team + 1) % TEAMS.length); }
	// neue Figur (Look geändert): Modell neu anhängen
	figurNeu() { const a = this.art; this.art = 0; if (this.modell) { this.modell.removeFromParent(); this.modell = null; } if (a) this.waehle(a); armbinde(this.api.ich.figur, a ? this.team : 0); }

	// ---------- Schießen ----------
	schiesse() {
		const a = this.api, w = WAFFEN[this.art], ich = a.ich, kam = a.camera;
		this.ray.setFromCamera(new THREE.Vector2(0, 0), kam);
		const ziel = this.zielpunkt(this.ray.ray, w.wurf ? 30 : 70);
		const start = (this.modell ? this.modell.getWorldPosition(new V3()) : ich.pos.clone().setY(ich.pos.y + 1.4)).add(new V3(0, 0.03, 0));
		const nr = ++this.nr;
		for (let k = 0; k < w.kugeln; k++) {
			const dir = ziel.clone().sub(start).normalize();
			dir.x += (Math.random() - 0.5) * w.streu * 2; dir.y += (Math.random() - 0.5) * w.streu * 2; dir.z += (Math.random() - 0.5) * w.streu * 2; dir.normalize();
			const vel = dir.multiplyScalar(w.tempo); vel.y += 0.5 * 9.81 * (start.distanceTo(ziel) / w.tempo) * (w.wurf ? 1.15 : 1); // Bogen ausgleichen
			if (k === 0) { this.meineWs.push([nr, r2(start.x), r2(start.y), r2(start.z), r2(vel.x), r2(vel.y), r2(vel.z), this.art]); if (this.meineWs.length > 6) this.meineWs.shift(); }
			this.kugel(start, vel, this.team ? teamFarbe(this.team) : farbeVon(ich.id), ich.id, true, this.art, k);
		}
		a.ton?.plopp?.(w.wurf ? 0.4 : 0.9);
	}
	// Wohin zeigt die Kamera? Strahl in 1-m-Schritten gegen Boden, Häuser, Zusatzziele
	zielpunkt(strahl, weit) {
		const z = this.zusatz(); if (z.length) { const t = this.ray.intersectObjects(z, false)[0]; if (t && t.distance < weit) return t.point.clone(); }
		const p = new V3(), w = this.api.welt;
		for (let d = 2; d < weit; d += 1) {
			strahl.at(d, p);
			if (p.y < -2 && this.unterTage(p)) continue;
			if (p.y <= w.hoehe(p.x, p.z) + 0.05 || this.festBei(p)) return p.clone();
		}
		return strahl.at(weit, p).clone();
	}
	unterTage(p) { return p.y < -4; }
	zusatz() { return this.api.extraZiele?.() || []; }
	// steckt der Punkt in einem Haus, Baum, einer Mauer? (Zäune und Hecken lassen Farbe durch)
	festBei(p) {
		if (p.y < -4) return false; // unter Tage: nur Zusatzziele, Boden
		const b = this.api.welt.blockiert(p.x, p.z, 0.03); if (!b) return false;
		const boden = this.api.welt.hoehe(p.x, p.z);
		if (b.oben !== undefined) return p.y < b.oben;
		if (Array.isArray(b)) return p.y < boden + 6; // Baumstamm
		if (b.f) return p.y < boden + (b.h || 14);       // Haus
		return p.y < boden + 2;
	}
	stoff(farbe) { if (!this.kugelStoffe.has(farbe)) this.kugelStoffe.set(farbe, new THREE.MeshStandardMaterial({ color: farbe, emissive: farbe, emissiveIntensity: 0.4, roughness: 0.3 })); return this.kugelStoffe.get(farbe); }
	kugel(start, vel, farbe, von, meins, art, k = 0) {
		const m = new THREE.Mesh(this.kugelGeo, this.stoff(farbe));
		if (art === 4) m.scale.setScalar(2.2);
		m.position.copy(start); this.api.scene.add(m);
		this.kugeln.push({ m, v: vel.clone(), farbe, von, meins, art, t: 0, k });
	}
	bewegeKugeln(dt) {
		const a = this.api, w = a.welt, zusatz = this.zusatz(), neu = [];
		const leute = [];
		leute.push({ id: a.ich.id, p: a.ich.pos, ich: true, aus: a.ich.imAuto >= 0, f: a.ich.figur });
		for (const s of a.andere.values()) if (s.da) leute.push({ id: s.id, p: s.pos, aus: s.imAuto >= 0, f: s.figur });
		for (const k of this.kugeln) {
			k.t += dt; const p0 = k.m.position.clone();
			k.v.y -= 9.81 * dt; const p1 = p0.clone().addScaledVector(k.v, dt), l = p0.distanceTo(p1);
			let hit = null;
			for (const L of leute) {
				if (L.aus || L.id === k.von) continue;
				const klein = Math.min(1, (L.f?.hoehe ?? 1.8) / (L.f?.groesse ?? 1.8)), c = L.p.clone(); c.y += Math.max(0.2, klein); // hockt/liegt: kleineres Ziel
				const ab = p1.clone().sub(p0), t = THREE.MathUtils.clamp(c.clone().sub(p0).dot(ab) / (l * l || 1), 0, 1), q = p0.clone().addScaledVector(ab, t);
				if (Math.abs(q.y - c.y) < 0.9 * Math.max(0.25, klein) && Math.hypot(q.x - c.x, q.z - c.z) < (L.f?.liegt > 0.5 ? 0.6 : 0.38)) { hit = { punkt: q, mensch: L }; break; }
			}
			if (!hit && zusatz.length && l > 0) { this.ray.set(p0, p1.clone().sub(p0).normalize()); this.ray.far = l; const r = this.ray.intersectObjects(zusatz, false)[0]; this.ray.far = Infinity; if (r) hit = { punkt: r.point, n: r.face ? r.face.normal.clone().transformDirection(r.object.matrixWorld) : new V3(0, 1, 0) }; }
			if (!hit) {
				const g = a.extraBoden?.(p1) ?? (p1.y < -4 ? null : w.hoehe(p1.x, p1.z));
				if (g !== null && g !== undefined && p1.y <= g + 0.02) hit = { punkt: p1.setY(g + 0.02), n: new V3(0, 1, 0) };
				else if (this.festBei(p1)) { const n = new V3(-k.v.x, 0, -k.v.z); if (n.lengthSq() < 1e-6) n.set(0, 1, 0); hit = { punkt: p0, n: n.normalize() }; }
			}
			if (hit) { this.aufprall(k, hit); this.api.scene.remove(k.m); continue; }
			k.m.position.copy(p1);
			if (k.t > 5) { this.api.scene.remove(k.m); continue; }
			neu.push(k);
		}
		this.kugeln = neu;
	}
	aufprall(k, hit) {
		const a = this.api, w = WAFFEN[k.art] || WAFFEN[1];
		a.ton?.klatsch?.(Math.max(0, 1 - a.camera.position.distanceTo(hit.punkt) / 35));
		const getroffen = new Set();
		if (hit.mensch) getroffen.add(hit.mensch.id);
		// Farbbeutel: Fläche – alle in der Nähe sind getroffen
		if (w.flaeche && k.k === 0) {
			for (const L of [{ id: a.ich.id, p: a.ich.pos, aus: a.ich.imAuto >= 0 }, ...[...a.andere.values()].filter(s => s.da).map(s => ({ id: s.id, p: s.pos, aus: s.imAuto >= 0 }))])
				if (!L.aus && L.id !== k.von && L.p.distanceTo(hit.punkt) < w.flaeche + 0.4) getroffen.add(L.id);
			for (let i = 0; i < 5; i++) this.klecks(hit.punkt.clone().add(new V3((Math.random() - 0.5) * 2.4, 0, (Math.random() - 0.5) * 2.4)), hit.n || new V3(0, 1, 0), k.farbe, 0.7, true);
		}
		if (k.meins) for (const id of getroffen) {
			this.treffer++; this.meineWt.push([this.nr * 100 + this.treffer % 100, id]); if (this.meineWt.length > 6) this.meineWt.shift();
			a.kurzTipp('Treffer!', 900); a.ton?.fang?.(true);
		}
		if (hit.mensch) this.klecks(hit.punkt, new V3(-k.v.x, 0, -k.v.z).normalize(), k.farbe, 0.35);
		else this.klecks(hit.punkt, hit.n, k.farbe, w.klecks, w.flaeche);
	}
	klecks(p, n, farbe, groesse, boden = false) {
		if (boden && Math.abs(n.y) > 0.5 && p.y > -4) p = p.clone().setY(this.api.welt.hoehe(p.x, p.z) + 0.02);
		const i = this.klecksNr++ % MAX_KLECKSE, m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), n.clone().normalize());
		q.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), Math.random() * 6.28));
		m.compose(p.clone().addScaledVector(n, 0.015), q, new V3(1, 1, 1).multiplyScalar(groesse * (0.7 + Math.random() * 0.6)));
		this.kleckse.setMatrixAt(i, m); this.kleckse.setColorAt(i, new THREE.Color(farbe));
		this.kleckse.count = Math.min(MAX_KLECKSE, Math.max(this.kleckse.count, i + 1)); this.kleckse.instanceMatrix.needsUpdate = true; if (this.kleckse.instanceColor) this.kleckse.instanceColor.needsUpdate = true;
	}

	// ---------- Mehrspieler ----------
	stand(s) {
		if (this.art) s.wa = this.art;
		if (this.team && this.art) s.wf = this.team;
		if (WAFFEN[this.art]?.lampe && this.lampeAn) s.wl = 1;
		if (this.art === FERN_ART && this.fern.an) s.wf = 1; // Fernglas angelegt: Mitspieler sehen die Hände vor den Augen
		if (this.meineWs.length) s.ws = this.meineWs;
		if (this.meineWt.length) s.wt = this.meineWt;
	}
	fremde(dt) {
		const a = this.api, kam = a.camera.position;
		for (const s of a.andere.values()) {
			const tw = s.da && s.tw && typeof s.tw === 'object' ? s.tw : {};
			const max = l => Array.isArray(l) ? Math.max(0, ...l.map(e => Number.isFinite(e?.[0]) ? e[0] : 0)) : 0;
			if (!this.gesehenWs.has(s.id)) { this.gesehenWs.set(s.id, max(tw.ws)); this.gesehenWt.set(s.id, max(tw.wt)); }
			if (Array.isArray(tw.ws)) {
				const alt = this.gesehenWs.get(s.id);
				for (const e of tw.ws) if (Array.isArray(e) && e.length === 8 && e.every(Number.isFinite) && e[0] > alt) {
					const w = WAFFEN[e[7]] || WAFFEN[1];
					for (let k = 0; k < w.kugeln; k++) { const v = new V3(e[4], e[5], e[6]); if (k) v.add(new V3((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(w.streu * 2 * w.tempo)); this.kugel(new V3(e[1], e[2], e[3]), v, teamGueltig(tw.wf) ? teamFarbe(tw.wf) : farbeVon(s.id), s.id, false, e[7], k); }
					a.ton?.plopp?.(Math.max(0, 1 - kam.distanceTo(s.pos) / 40));
				}
				this.gesehenWs.set(s.id, Math.max(this.gesehenWs.get(s.id), max(tw.ws)));
			}
			if (Array.isArray(tw.wt)) {
				const alt = this.gesehenWt.get(s.id);
				for (const e of tw.wt) if (Array.isArray(e) && e[0] > alt && e[1] === a.ich.id) { this.getroffen++; this.rotT = 0.6; a.kurzTipp('Getroffen von ' + s.name + '!', 1500); }
				this.gesehenWt.set(s.id, Math.max(alt, max(tw.wt)));
			}
			// Waffe in der Hand des Mitspielers zeigen
			const f = s.figur; if (!f) continue;
			const soll = s.da && s.imAuto < 0 && Number.isInteger(tw.wa) && tw.wa > 0 && tw.wa < WAFFEN.length ? tw.wa : 0;
			const ist = this.fremdeModelle.get(f);
			const wf = soll ? teamGueltig(tw.wf) : 0;
			if ((ist?.art || 0) !== soll || (ist && ist.wf !== wf)) {
				if (ist) ist.g.removeFromParent();
				if (soll) { const g = baueModell(soll, teamFarbe(wf)); P.rechteHand(f).add(g); g.position.set(0, -0.31, 0.02); g.rotation.set(...P.waffeDrehung(haltungVon(soll))); this.fremdeModelle.set(f, { art: soll, g, wf }); armbinde(f, wf); }
				else { this.fremdeModelle.delete(f); P.waffe(f, 0); armbinde(f, 0); }
			}
			if (soll && !(tw.hm !== undefined || tw.bo || tw.bm || tw.hb)) { if (soll === FERN_ART) { f._fernW = (f._fernW || 0) + ((tw.wf === 1 ? 1 : 0) - (f._fernW || 0)) * Math.min(1, dt * 8); posiere(f, soll, f._fernW, this.fremdeModelle.get(f)?.g); } else P.waffe(f, 1, haltungVon(soll)); }
			if (soll === 5) { const g = this.fremdeModelle.get(f)?.g; if (g) this.lampeZeigen(g, tw.wl === 1); }
		}
	}

	// ---------- Taschenlampe ----------
	// Glas glüht, Lichtkegel als Hülle (nur bei Dunkelheit sichtbar, tags sähe man ihn nicht)
	lampeZeigen(g, an) {
		const l = g.userData.lampe; if (!l) return;
		l.glas.material.color.setHex(an ? 0xfffbe8 : 0x555555);
		const dunkel = this.dunkelheit();
		l.kegel.visible = an && dunkel > 0.05; l.kegel.material.opacity = 0.035 * dunkel;
	}
	// 0 = heller Tag … 1 = Nacht (aus der Helligkeit des Himmelslichts)
	dunkelheit() {
		if (!this.himmel) this.himmel = this.api.scene.children.find(o => o.isHemisphereLight) || null;
		if (this.api.camera.position.y < -4) return 1; // unter Tage
		const h = this.himmel; if (!h) return 0;
		const c = h.color, hell = (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) * h.intensity;
		return THREE.MathUtils.clamp(1 - (hell - 0.12) / 0.5, 0, 1);
	}
	// mein Licht: kommt aus der Lampe in der Hand und zeigt dahin, wohin die Kamera blickt
	pflegeLampe(an) {
		const L = this.licht;
		if (this.modell?.userData.lampe) { this.lampeZeigen(this.modell, !!an); this.modell.userData.lampe.kegel.visible = false; } // eigener Kegel: das echte Licht reicht (die Hülle wirkte von hinten wie eine Scheibe)
		if (!an) { L.intensity = 0; return; }
		const kam = this.api.camera, vorn = new V3(0, 0, -1).applyQuaternion(kam.quaternion);
		const start = this.modell.getWorldPosition(new V3());
		L.position.copy(start); L.target.position.copy(kam.position).addScaledVector(vorn, 30);
		L.target.updateMatrixWorld();
		L.intensity = LAMPE.staerke;
	}

	// ---------- jedes Bild (nach den Mitspielern) ----------
	update(dt) {
		const a = this.api, ich = a.ich, pad = a.pad;
		const darf = this.darfRad();
		// Controller: Steuerkreuz links halten = Rad, rechter Stick wählt
		if (pad?.aktiv) {
			const halt = pad.haelt?.(14);
			if (halt && !this.radOffen && darf && pad.haltZeit(14) > 180) this.oeffneRad('pad'); // erst nach kurzem Halten (ein Tippen zoomt die Kamera, siehe main.js)
			if (this.radOffen && this.radQuelle === 'pad') { if (Math.hypot(pad.rx, pad.ry) > 0.5) this.radVek.set(pad.rx * 100, pad.ry * 100); if (!halt) this.schliesseRad(true); }
		}
		if (this.radOffen) {
			if (!darf) this.schliesseRad(false);
			else if (this.radVek.length() > 30) {
				let w = Math.atan2(this.radVek.x, -this.radVek.y); if (w < 0) w += Math.PI * 2;
				const i = Math.round(w / (Math.PI * 2) * WAFFEN.length) % WAFFEN.length;
				if (i !== this.radWahl) { this.radWahl = i; this.zeigeRad(); }
			}
		}
		const bereit = this.art > 0 && darf && !this.radOffen;
		if (this.modell) this.modell.visible = bereit || (this.art > 0 && ich.imAuto < 0 && a.frei());
		if (this.art && ich.figur && ich.figur !== this.figurVon) this.figurNeu(); // Figur wurde ersetzt (neuer Look)
		const lampe = !!WAFFEN[this.art]?.lampe;
		if (bereit) {
			posiere(ich.figur, this.art, this.art === FERN_ART ? this.fern.w : 1, this.modell);
			const w = WAFFEN[this.art], feuer = this.feuer || this.feuerTouch || (pad?.aktiv && pad.rt > 0.6 && this.art !== FERN_ART);
			this.takt -= dt;
			if (this.art === FERN_ART) { if (this.feuer && !this.warFeuer) this.fern.umschalten(); } // Fernglas: Linksklick legt an und ab (Handy-Knopf: siehe knopfFeuer)
			else if (lampe) { if (feuer && !this.warFeuer) { this.lampeAn = !this.lampeAn; a.ton?.klick?.(); } } // Lampe: Feuer-Taste schaltet
			else if (feuer && this.takt <= 0 && (w.auto || !this.warFeuer)) { this.takt = w.takt; this.schiesse(); }
			this.warFeuer = feuer;
		} else this.warFeuer = false;
		this.pflegeLampe(lampe && this.modell?.visible && this.lampeAn);
		this.kreuz.style.display = bereit && !lampe && this.art !== FERN_ART ? 'block' : 'none';
		const zt = bereit && !lampe && this.art !== FERN_ART ? `${WAFFEN[this.art].name} · Treffer ${this.treffer} · Getroffen ${this.getroffen}` : '';
		if (zt) { this.zaehler.style.display = 'block'; if (this.zaehler.textContent !== zt) this.zaehler.textContent = zt; } else this.zaehler.style.display = 'none';
		const handy = !!a.touch?.aktiv && a.zustand() === 'spiel' && ich.imAuto < 0 && a.frei();
		this.knoepfe.style.display = handy ? 'flex' : 'none'; this.knopfFeuer.style.display = this.art ? 'block' : 'none'; this.knopfTeam.style.display = this.art >= 1 && this.art <= 4 ? 'block' : 'none';
		const kt = this.art === FERN_ART ? (this.fern.an ? 'Absetzen' : 'Fernglas') : lampe ? 'An/Aus' : 'Feuer'; if (this.knopfFeuer.textContent !== kt) this.knopfFeuer.textContent = kt;
		this.fern.update(dt, this.art === FERN_ART && bereit);
		this.fremde(dt);
		if (this.kugeln.length) this.bewegeKugeln(dt);
		if (this.rotT > 0) { this.rotT -= dt; this.rot.style.opacity = String(Math.max(0, this.rotT / 0.6)); } else if (this.rot.style.opacity !== '0') this.rot.style.opacity = '0';
	}
}
