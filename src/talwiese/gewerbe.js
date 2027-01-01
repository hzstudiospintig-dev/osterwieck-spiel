// Gewerbeflächen auf der Karte (15.12.2026, Auftrag 15.2: „wo du Firmen erkennst, gerne Gabelstapler und Europaletten platzieren“).
// Sechs Höfe vor Hallen in Gewerbegebieten, Lage aus OSM (landuse=industrial/commercial/retail, Platz 10 m vor der nächsten Hallenwand,
// frei von Gebäuden und Straßen; Rechnung siehe werkzeug-Hinweis im Bericht): je ein fahrbarer Gabelstapler, Paletten, Stapel, Kisten.
// Alles als JS-Objekte in dieser Datei (keine Kacheln). Physik und Netz wie lager.js, aber in Weltkoordinaten auf dem Gelände.
// Netz: gw = Gabelstapler beim Fahren [Ort, x, y, z, Richtung, Gabelhöhe], go = Dinge des Hofs (nur ein Gerät pro Hof sendet).
import * as THREE from 'three';
import { Starr, europalette } from './physik.js';
import { KISTEN } from './lagerbau.js';
import { palettenGitter, kistenBild, STAPLER, GABEL, gabelNeigung } from './lager.js';
import * as P from './pose.js';
import { staplerGruppe, STAPLER_ART } from './fahrzeuge_unten.js';

const V3 = THREE.Vector3, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
// x, z in Spielmetern, yaw = Ausrichtung entlang der nächsten Hallenwand (Palettenlängsrichtung)
export const ORTE = [
	{ name: 'Gewerbefläche Osterwieck West', x: -281, z: 329, yaw: -0.09 },
	{ name: 'Gewerbefläche Osterwieck Ost', x: 706, z: -75, yaw: -2.37 },
	{ name: 'Einkaufsmarkt-Hof Osterwieck', x: 357, z: -102, yaw: 1.27 },
	{ name: 'Gewerbefläche Osterwieck Nordwest', x: -978, z: -879, yaw: -0.48 },
	{ name: 'Gewerbefläche Ilsenburg (Radsatzfabrik)', x: -1725, z: 10930, yaw: 0.77 },
	{ name: 'Gewerbefläche Badersleben', x: 11703, z: -2347, yaw: -1.16 }
];
const zufall = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
// Plan eines Hofs in Hofkoordinaten (lx längs der Wand, lz davon weg); y wird beim Bau aus dem Gelände genommen
function hofPlan(i) {
	const r = zufall(777 + i * 31), pal = [], kisten = [], lade = (lx, lz, yaw, y0 = 0) => { const a = r(); if (a < 0.45) return; const art = a < 0.65 ? 'gross' : a < 0.85 ? 'holz' : 'karton', b = KISTEN[art].b; kisten.push({ art, lx, lz, y: y0 + 0.147 + b[1] / 2 + 0.002, yaw }); if (art === 'karton' && r() < 0.6) kisten.push({ art, lx: lx + 0.3 * Math.cos(yaw), lz: lz - 0.3 * Math.sin(yaw), y: y0 + 0.147 + b[1] * 1.5 + 0.004, yaw }); };
	const stapel = (lx, lz, n, yaw) => { for (let k = 0; k < n; k++) pal.push({ lx: lx + (r() - 0.5) * 0.03, lz: lz + (r() - 0.5) * 0.03, y: 0.073 + k * 0.146, yaw: yaw + (r() - 0.5) * 0.05 }); };
	stapel(5, 3, 5, 0); stapel(6.4, 3.1, 4, 0.02); stapel(5.2, -3, 3, 0); stapel(8, -2.5, 2, 1.57);
	for (const [lx, lz] of [[-3, 3.5], [-5.6, 2.4], [-6, -1.6], [2.5, 6.6], [-2, -5], [-0.8, -5], [0.4, -5], [-2, -6.1], [-0.8, -6.1], [0.4, -6.1]]) { const yaw = (r() - 0.5) * 0.5 + (r() < 0.3 ? 1.57 : 0); pal.push({ lx, lz, y: 0.073, yaw }); lade(lx, lz, yaw, 0); }
	for (let k = 0; k < 6; k++) { const row = k < 3 ? 0 : k < 5 ? 1 : 2, n = row === 0 ? 3 : row === 1 ? 2 : 1, ii = row === 0 ? k : row === 1 ? k - 3 : 0; kisten.push({ art: 'holz', lx: -8 + (ii - (n - 1) / 2) * 0.62, lz: 0.2, y: 0.292 + row * 0.58, yaw: 0, roh: true }); }
	return { pal, kisten };
}
const FERN = 220;      // so nah muss man sein, damit der Hof gebaut und gezeichnet wird (m)
const SIM = 90;        // so nah wird gerechnet

export class Gewerbe {
	constructor(T) {
		this.T = T; this.gruppe = new THREE.Group(); this.gruppe.name = 'gewerbe'; T.api.scene.add(this.gruppe);
		this.orte = ORTE.map((o, i) => ({ ...o, i, bau: false, gebaut: false }));
		this.pal = europalette(); this.kdef = {};
		for (const [k, v] of Object.entries(KISTEN)) this.kdef[k] = { shapes: [{ h: v.b.map(a => a / 2), c: [0, 0, 0] }], m: v.m, box: v.b, mu: 0.5, art: k };
		this.geo = { pal: palettenGitter(), karton: new THREE.BoxGeometry(1, 1, 1), holz: new THREE.BoxGeometry(1, 1, 1), gross: new THREE.BoxGeometry(1, 1, 1) };
		this.mat = { pal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }) }; for (const k of Object.keys(KISTEN)) this.mat[k] = new THREE.MeshStandardMaterial({ map: kistenBild(k), roughness: 0.9 });
		this.stoffe = { metall: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.25 }), leucht: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), matt: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
			glas: new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.35, depthWrite: false }), blinkA: new THREE.MeshBasicMaterial({ vertexColors: true }), blinkB: new THREE.MeshBasicMaterial({ vertexColors: true }) };
		this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.p = new V3(); this.sc = new V3(1, 1, 1);
		this.mein = null; this.remote = new Map(); this.gesehen = new Map(); this.hubT = 0; this.sendT = 0; this.klang = 0;
	}
	grundHoehe(x, z, y = 1000) { const g = this.T.api.welt.boden(x, z, y); return g ? g.y : null; }

	// ---------- Bau eines Hofs, sobald das Gelände da ist ----------
	baue(o) {
		const T = this.T, c = Math.cos(o.yaw), s = Math.sin(o.yaw), W = T.api.welt;
		const wx = (lx, lz) => o.x + lx * c + lz * s, wz = (lx, lz) => o.z - lx * s + lz * c;
		const g0 = this.grundHoehe(o.x, o.z); if (g0 === null) return false;
		const plan = hofPlan(o.i);
		o.welt = new Starr({ grund: (x, z, y) => { const g = W.boden(x, z, y + 0.8); return g ? g.y : -300; } });
		o.koerper = []; o.meshes = {}; o.index = new Map();
		const platz = (lx, lz) => { const x = wx(lx, lz), z = wz(lx, lz); return [x, this.grundHoehe(x, z, g0 + 2) ?? g0, z]; };
		for (const p of plan.pal) { const [x, gy, z] = platz(p.lx, p.lz), b = o.welt.neuKoerper(this.pal, x, gy + p.y, z, p.yaw + o.yaw, true); b.art = 'pal'; o.koerper.push(b); }
		for (const k of plan.kisten) { const [x, gy, z] = platz(k.lx, k.lz), b = o.welt.neuKoerper(this.kdef[k.art], x, gy + k.y, z, k.yaw + o.yaw, true); b.art = k.art; b.maß = KISTEN[k.art].b; o.koerper.push(b); }
		const zahl = {}; for (const b of o.koerper) zahl[b.art] = (zahl[b.art] || 0) + 1;
		for (const art of Object.keys(zahl)) { const m = new THREE.InstancedMesh(this.geo[art], this.mat[art], zahl[art]); m.frustumCulled = false; m.name = 'gewerbe_' + o.i + '_' + art; this.gruppe.add(m); o.meshes[art] = { m, n: 0 }; }
		for (const b of o.koerper) { b.neu = true; o.index.set(b, o.meshes[b.art].n++); }
		// Stapler
		const sg = staplerGruppe(this.stoffe); sg.g.name = 'gewerbe_stapler_' + o.i; this.gruppe.add(sg.g);
		const [sx, sy, sz] = platz(0, 0);
		o.st = { ...sg, x: sx, y: sy, z: sz, r: o.yaw, vx: 0, vz: 0, gabelH: GABEL.min, nick: 0, fremd: null };
		o.kin = { rumpf: o.welt.neuKin({ shapes: STAPLER.rumpf }), gabel: o.welt.neuKin({ shapes: STAPLER.gabel }), mensch: o.welt.neuKin({ shapes: [{ h: [0.28, 0.9, 0.28], c: [0, 0.9, 0] }] }) };
		o.kinM = new Map();
		this.setzeStapler(o.st);
		this.zeichne(o, true); o.gebaut = true; return true;
	}
	setzeStapler(st) { st.g.position.set(st.x, st.y, st.z); st.g.rotation.order = 'YXZ'; st.g.rotation.set(-(st.nick || 0), st.r, 0); st.setzeGabel(st.gabelH); }
	zeichne(o, alle = false) {
		const dirty = {};
		for (const b of o.koerper) {
			if (!alle && b.schlaf && !b.neu) continue; b.neu = false;
			this.q.set(b.qx, b.qy, b.qz, b.qw); this.p.set(b.x, b.y, b.z); if (b.maß) this.sc.set(b.maß[0], b.maß[1], b.maß[2]); else this.sc.set(1, 1, 1);
			o.meshes[b.art].m.setMatrixAt(o.index.get(b), this.m4.compose(this.p, this.q, this.sc)); dirty[b.art] = 1;
		}
		for (const k in dirty) o.meshes[k].m.instanceMatrix.needsUpdate = true;
	}

	// ---------- Angebot, Einsteigen ----------
	angebot(p) {
		if (this.mein) return null;
		let best = null;
		for (const o of this.orte) { if (!o.gebaut || o.st.fremd) continue; const d = Math.hypot(p.x - o.st.x, p.z - o.st.z); if (d < 3.2 && Math.abs(p.y - o.st.y) < 2 && (!best || d < best.abstand)) best = { abstand: d, text: 'Gabelstapler fahren (' + o.name + ')', tue: () => this.steigeEin(o) }; }
		return best;
	}
	steigeEin(o) {
		const T = this.T; this.mein = o; o.st.vx = o.st.vz = 0;
		T.setzeModus({ art: 'fahr', von: this, o, egoVorher: T.api.kam.ego }); T.api.kam.ego = false; T.api.kam.gier = o.st.r;
		T.api.kurzTipp('Gabelstapler: W/S Gas, A/D lenken, R/F Gabel heben/senken. Paletten von der langen Seite aufnehmen. E steigt aus.', 4200);
	}
	einAus(m) { this.T.modus = null; this.verlassen(m); }
	verlassen(m) {
		const T = this.T, o = m.o, ich = T.api.ich, f = ich.figur, st = o.st, c = Math.cos(st.r), s = Math.sin(st.r);
		this.mein = null; T.zeigeTafel(''); T.zeigeKnoepfe(null);
		for (const d of [1.6, -1.6, 2.4, -2.4]) { const x = st.x + c * d, z = st.z - s * d, g = this.grundHoehe(x, z, st.y + 1.5); if (g !== null && !T.api.grund.blockiert(x, z, 0.35)) { ich.pos.set(x, g, z); break; } ich.pos.set(st.x + c * 1.6, st.y, st.z - s * 1.6); }
		ich.vy = 0; ich.amBoden = true; ich.tempo = 0; f.sitzeMoto(false); f.sitze?.(false); f.gruppe.position.copy(ich.pos); f.gruppe.rotation.set(0, st.r, 0); f.gruppe.scale.setScalar(1); T.api.kam.ego = m.egoVorher;
	}
	springe() {} taste() {}
	tipp(m, geraet) { return geraet === 'handy' ? '' : geraet === 'pad' ? 'RT/LT: Gas/Bremse · Steuerkreuz hoch/runter: Gabel · Y: aussteigen' : 'W/S: Gas/Bremse · A/D: lenken · R/F: Gabel heben/senken · E: aussteigen'; }
	kamZiel(m) { const st = m.o.st; return { ziel: new V3(st.x, st.y + 1.7, st.z), abstand: 5.6 }; }
	ego(m, auge) { const f = this.T.api.ich.figur; f.kopfAus(true); f.gruppe.visible = true; f.gruppe.updateWorldMatrix(true, false); f.augeLokal(auge, 0.16, 0); f.gruppe.localToWorld(auge); return true; } // Auge der Figur, Kopf ausgeblendet (01.01.2027: vorher sah man das eigene Gesicht von innen)

	// ---------- Fahren (Weltkoordinaten) ----------
	steuere(dt) {
		const T = this.T, m = T.modus, o = m.o, st = o.st, A = STAPLER_ART(), ich = T.api.ich, sg = T.api.steuer(), tasten = T.api.tasten, pad = T.api.pad, padOk = !!pad?.verbunden, padK = k => padOk && pad.haelt(k);
		const fx = Math.sin(st.r), fz = Math.cos(st.r);
		let vl = st.vx * fx + st.vz * fz, vq = st.vx * fz - st.vz * fx;
		const gas = sg.gas, brems = Math.max(sg.brems, sg.stopp ? 1 : 0), vmax = 8.5;
		if (gas > 0.02 && vl < vmax) vl += 7 * gas * (1 - Math.max(0, vl) / vmax * 0.5) * dt;
		if (brems > 0.02) { if (vl > 0.4) vl = Math.max(0, vl - 10 * brems * dt); else if (!sg.stopp) vl = Math.max(-3.5, vl - 5 * brems * dt); else vl *= 1 - Math.min(1, dt * 6); }
		vl -= vl * Math.min(1, dt * (gas > 0.02 ? 0.12 : 0.7)); vq -= vq * Math.min(1, 7 * dt);
		const lenk = sg.quer * (2.9 - Math.min(1.5, Math.abs(vl) * 0.12)); st.r += lenk * dt * THREE.MathUtils.clamp(vl / 2, -1, 1);
		const fx2 = Math.sin(st.r), fz2 = Math.cos(st.r);
		st.vx = fx2 * vl + fz2 * vq; st.vz = fz2 * vl - fx2 * vq;
		let nx = st.x + st.vx * dt, nz = st.z + st.vz * dt;
		const frei = (x, z) => !T.api.grund.blockiert(x, z, 1.0);
		if (!frei(nx, nz)) { if (frei(nx, st.z)) { nz = st.z; st.vz *= -0.2; } else if (frei(st.x, nz)) { nx = st.x; st.vx *= -0.2; } else { nx = st.x; nz = st.z; st.vx *= -0.3; st.vz *= -0.3; } }
		st.x = nx; st.z = nz;
		const g = this.grundHoehe(st.x, st.z, st.y + 1.2); if (g !== null) st.y += (g - st.y) * Math.min(1, dt * 14);
		{ const gv = this.grundHoehe(st.x + fx2 * 1.5, st.z + fz2 * 1.5, st.y + 1.2), gh = this.grundHoehe(st.x - fx2 * 1.0, st.z - fz2 * 1.0, st.y + 1.2); if (gv !== null && gh !== null) st.nick += (THREE.MathUtils.clamp(Math.atan2(gv - gh, 2.5), -0.35, 0.35) - st.nick) * Math.min(1, dt * 8); } // Neigung am Hang: Gabel und Rumpf folgen dem Boden
		// Gabel heben/senken
		const d = Math.max(-1, Math.min(1, (tasten.has('KeyR') || tasten.has('PageUp') ? 1 : 0) - (tasten.has('KeyF') || tasten.has('PageDown') ? 1 : 0) + (padK(12) ? 1 : 0) - (padK(13) ? 1 : 0) + (this.hubT || 0)));
		st.gabelH = THREE.MathUtils.clamp(st.gabelH + d * GABEL.tempo * dt, GABEL.min, GABEL.max);
		this.setzeStapler(st); this.setzeFigur(ich.figur, st);
		ich.pos.set(st.x, st.y, st.z); ich.blick = st.r; ich.tempo = 0; ich.vy = 0; ich.amBoden = true;
		const kam = T.api.kam, tempo = Math.hypot(st.vx, st.vz);
		if (tempo > 1.5 && performance.now() - kam.mausZeit > 1500) kam.gier += Math.atan2(Math.sin(st.r + (vl < -0.5 ? Math.PI : 0) - kam.gier), Math.cos(st.r + (vl < -0.5 ? Math.PI : 0) - kam.gier)) * Math.min(1, dt * 3.2);
		T.zeigeTafel(`<div style="opacity:.7;font-size:12px">GABELSTAPLER</div><div style="font-size:22px">${Math.round(tempo * 3.6)} km/h</div><div style="opacity:.85">Gabel ${st.gabelH.toFixed(2)} m</div>`);
		T.zeigeKnoepfe([{ text: 'Heben', an: () => { this.hubT = 1; }, aus: () => { this.hubT = 0; } }, { text: 'Senken', an: () => { this.hubT = -1; }, aus: () => { this.hubT = 0; } }]);
	}
	setzeFigur(f, st) {
		const k = f.groesse / 1.8, c = Math.cos(st.r), s = Math.sin(st.r), sz = -0.42, sy = 0.78;
		f.gruppe.rotation.order = 'YXZ'; f.gruppe.position.set(st.x + sz * s, st.y + sy - 0.84 * k, st.z + sz * c); f.gruppe.rotation.set(0, st.r, 0);
		f.sitzeMoto(true, { fuss: { z: 0.5, y: -0.5 }, griff: { z: 0.4, y: 0.16 }, vor: 0.02 });
		P.lenkrad(f, 0, 1.16 - sy, 0.11 - sz, 0.14);
	}

	// ---------- jedes Bild ----------
	update(dt) {
		const T = this.T, ich = T.api.ich, kam = T.api.camera.position, andere = T.api.andere;
		// Mitspieler im Stapler
		const sieht = new Set();
		for (const s of andere.values()) {
			const gw = T.twVon(s)?.gw; if (!Array.isArray(gw) || gw.length !== 6 || !gw.every(Number.isFinite)) continue;
			const o = this.orte[gw[0]]; if (!o?.gebaut || o === this.mein) continue; sieht.add(o);
			const st = o.st, a = Math.min(1, dt * 10); st.fremd = s.id;
			if (Math.hypot(gw[1] - st.x, gw[3] - st.z) > 8) { st.x = gw[1]; st.z = gw[3]; st.y = gw[2]; } st.x += (gw[1] - st.x) * a; st.y += (gw[2] - st.y) * a; st.z += (gw[3] - st.z) * a;
			st.r += Math.atan2(Math.sin(gw[4] - st.r), Math.cos(gw[4] - st.r)) * a; st.gabelH += (gw[5] - st.gabelH) * a; st.vx = (gw[1] - st.x) * 8; st.vz = (gw[3] - st.z) * 8;
			this.setzeStapler(st); if (s.figur) this.setzeFigur(s.figur, st);
		}
		for (const o of this.orte) if (o.gebaut && o.st.fremd && !sieht.has(o)) { o.st.fremd = null; o.st.vx = o.st.vz = 0; }
		let nah = false;
		for (const o of this.orte) {
			const d = Math.hypot(kam.x - o.x, kam.z - o.z), nahO = d < FERN && kam.y > -10;
			if (nahO && !o.bau && !o.gebaut && this.T.unterwelt.geladen(o.x, o.z)) { o.bau = true; try { this.baue(o); } catch (e) { console.warn('Gewerbefläche', o.name, e); o.gebaut = false; } }
			if (o.gebaut) { o.meshes && Object.values(o.meshes).forEach(e => e.m.visible = nahO); o.st.g.visible = nahO; if (nahO) { nah = true; this.rechne(o, dt, d); } }
		}
		this.gruppe.visible = nah;
	}
	// Physik eines Hofs: nur wenn jemand nah ist; Führer = kleinste Kennung im Umkreis
	rechne(o, dt, dKam) {
		const T = this.T, ich = T.api.ich, kandidaten = [];
		if (Math.hypot(ich.pos.x - o.x, ich.pos.z - o.z) < SIM) kandidaten.push(String(ich.id));
		for (const s of T.api.andere.values()) if (s.da && s.pos && Math.hypot(s.pos.x - o.x, s.pos.z - o.z) < SIM) kandidaten.push(String(s.id));
		kandidaten.sort(); o.fuehrer = kandidaten[0] ?? null; o.ichFuehre = o.fuehrer === String(ich.id);
		if (!o.ichFuehre) { this.empfange(o); this.zeichne(o); return; }
		const W = o.welt, st = o.st;
		const an = Math.hypot(st.x - ich.pos.x, st.z - ich.pos.z) < SIM;
		if (an) { const p = st.nick || 0, cp = Math.cos(p), sp = Math.sin(p), c = Math.cos(st.r), s = Math.sin(st.r), h = st.gabelH; W.setzeKin(o.kin.rumpf, st.x, st.y, st.z, st.r, -p, true); W.setzeKin(o.kin.gabel, st.x + s * cp * GABEL.pivot - s * sp * h, st.y + sp * GABEL.pivot + cp * h, st.z + c * cp * GABEL.pivot - c * sp * h, st.r, gabelNeigung(h) - p, true); } else { W.loeschKin(o.kin.rumpf); W.loeschKin(o.kin.gabel); }
		const mensch = (id, pos, aktiv) => { let k = o.kinM.get(id); if (!k) { k = W.neuKin({ shapes: [{ h: [0.28, 0.9, 0.28], c: [0, 0.9, 0] }] }); o.kinM.set(id, k); } if (aktiv) W.setzeKin(k, pos.x, pos.y, pos.z, 0, 0, true); else W.loeschKin(k); };
		mensch('ich', ich.pos, !T.modus && ich.imAuto < 0 && Math.hypot(ich.pos.x - o.x, ich.pos.z - o.z) < 40);
		for (const s of T.api.andere.values()) mensch(String(s.id), s.pos || ich.pos, !!(s.da && s.pos && s.imAuto < 0 && !(T.twVon(s)?.gw) && Math.hypot(s.pos.x - o.x, s.pos.z - o.z) < 40));
		W.schritt(Math.min(dt, 1 / 20));
		for (const b of o.koerper) if (!b.schlaf) b.neu = true;
		this.zeichne(o);
		const jetzt = performance.now(); if (W.schlaege.length && jetzt - this.klang > 90) { const s = W.schlaege.reduce((a, b) => b.v > a.v ? b : a), d = Math.hypot(s.x - T.api.camera.position.x, s.z - T.api.camera.position.z); if (d < 40) { this.klang = jetzt; T.ton.klonk?.(Math.min(0.8, s.v / 7) * (1 - d / 45)); } }
	}
	empfange(o) {
		const T = this.T;
		for (const s of T.api.andere.values()) {
			const go = T.twVon(s)?.go; if (!Array.isArray(go) || go[0] !== o.i || go.length < 12 || (go.length - 2) % 9 || String(s.id) !== o.fuehrer || this.gesehen.get(s.id + ':' + o.i) === go[1]) continue;
			this.gesehen.set(s.id + ':' + o.i, go[1]);
			for (let i = 2; i < go.length; i += 9) { const b = o.welt.dyn[go[i]]; if (!b || !go.slice(i, i + 9).every(Number.isFinite)) continue; b.ziel = go.slice(i + 1, i + 8); b.zielSchlaf = !!go[i + 8]; if (Math.hypot(b.ziel[0] - b.x, b.ziel[1] - b.y, b.ziel[2] - b.z) > 2.5) { o.welt.setzeZustand(b, b.ziel, true); b.neu = true; } }
		}
		for (const b of o.koerper) {
			if (!b.ziel) continue; const a = 0.35, z = b.ziel; b.x += (z[0] - b.x) * a; b.y += (z[1] - b.y) * a; b.z += (z[2] - b.z) * a;
			b.qx += (z[3] - b.qx) * a; b.qy += (z[4] - b.qy) * a; b.qz += (z[5] - b.qz) * a; b.qw += (z[6] - b.qw) * a; const l = Math.hypot(b.qx, b.qy, b.qz, b.qw) || 1; b.qx /= l; b.qy /= l; b.qz /= l; b.qw /= l;
			b.schlaf = true; b.neu = true; o.welt._matrix(b); o.welt._welt(b); if (Math.hypot(z[0] - b.x, z[1] - b.y, z[2] - b.z) < 0.002 && b.zielSchlaf) b.ziel = null;
		}
	}
	stand(s) {
		const m = this.T.modus;
		if (m?.von === this) { const st = m.o.st; s.gw = [m.o.i, r2(st.x), r2(st.y), r2(st.z), r2(st.r), r2(st.gabelH)]; }
		const jetzt = performance.now(); if (jetzt - this.sendT < 55 || !this.T.api.andere.size) return;
		for (const o of this.orte) {
			if (!o.gebaut || !o.ichFuehre) continue; this.sendT = jetzt; o.seq = (o.seq || 0) + 1;
			const aus = []; for (const b of o.koerper) { if (aus.length >= 6) break; if (!b.schlaf || b.neuGelegt) { b.neuGelegt = false; aus.push(b); } }
			o.reihum = ((o.reihum ?? -1) + 1) % o.koerper.length; if (!aus.includes(o.koerper[o.reihum])) aus.push(o.koerper[o.reihum]);
			const f = [o.i, o.seq]; for (const b of aus) f.push(b.id, r3(b.x), r3(b.y), r3(b.z), r3(b.qx), r3(b.qy), r3(b.qz), r3(b.qw), b.schlaf ? 1 : 0); s.go = f; break;
		}
	}
}
