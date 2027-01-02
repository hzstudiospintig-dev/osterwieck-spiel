// Talwiese: Hängematten-Wäldchen am steilen Hang östlich des Teichs (dort, wo der Schotterweg nach Stötterlingen hochgeht).
// Große Bäume eng beieinander, fünf Hängematten zwischen den Stämmen (zwei davon nebeneinander), Feuerschale in der Mitte,
// Lichterketten. E: in die Hängematte legen (Ego-Sicht, frei umsehen). Joint-Minispiel nur hier:
//   Q / linke Maustaste / RT halten = ziehen (zu lange = Husten) · gibt es keinen, dreht Q einen.
//   F / rechte Maustaste / LT halten = Mitspieler anvisieren, Kraftleiste läuft; loslassen = werfen. Zielfehler + Kraftfehler
//   entscheiden, ob er fängt. Daneben = der Joint liegt am Boden (E: aufheben). Wer die Hängematte verlässt, legt ihn auf den Stein am Feuer.
// Mehrspieler (tw): hm = Hängematte, jt = 0 nichts / 1 hält / 2 zieht / 3 dreht, jl = Restlänge, jw = letzter Wurf
//   [nr, zielId, gefangen 0/1, sx, sy, sz, ex, ey, ez, dauer]. Wer den Joint hält, ist sein Besitzer; liegt er, gilt der Wurf (jw) dessen,
//   der zuletzt geworfen/abgelegt hat – sobald jemand anderes ihn hält, löscht jeder seinen alten Wurf.
import * as THREE from 'three';
import * as M from './modelle.js';
import * as P from './pose.js';
import { nachAbstand } from './ton.js';

const V3 = THREE.Vector3;
const ZIEH_MAX = 3.2, ZUEGE = 14, WALD_R = 22;

export class Wald {
	constructor(T) {
		this.T = T; const w = T.d.wald;
		const g = this.gruppe = new THREE.Group(); g.name = 'haengematten-wald'; T.gruppe.add(g);
		this.mitte = new V3(w.mitte[0], w.feuer.boden, w.mitte[1]);
		this.baueBaeume(w);
		// Feuerschale auf Steinplatte (am Hang eben gelegt)
		const platte = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.5, 14), new THREE.MeshStandardMaterial({ color: 0x77736b, roughness: 0.95 }));
		platte.position.set(w.feuer.x, w.feuer.y - 0.25, w.feuer.z); platte.castShadow = platte.receiveShadow = true; g.add(platte);
		this.platteY = w.feuer.y;
		this.feuer = M.baueFeuerstelle(0.8); this.feuer.gruppe.position.set(w.feuer.x, w.feuer.y, w.feuer.z); g.add(this.feuer.gruppe);
		this.feuerOrt = new V3(w.feuer.x, w.feuer.y + 0.5, w.feuer.z);
		this.lichtOrt = this.feuer.lichtPunkt.clone().add(this.feuer.gruppe.position);
		T.blocker.push({ x: w.feuer.x, z: w.feuer.z, r: 0.75 });
		this.ablage = new V3(w.feuer.x + 0.75, w.feuer.y + 0.02, w.feuer.z + 0.3); // hierhin legt man den Joint beim Aufstehen
		// Hängematten
		this.matten = w.matten.map((m, i) => {
			const A = this.baeume[m.a], B = this.baeume[m.b];
			const dir = new V3(B.x - A.x, 0, B.z - A.z).normalize();
			const a = new V3(A.x, m.ya, A.z), b = new V3(B.x, m.yb, B.z); // Seilschlaufe um die Stamm-Mitte (modelle.js)
			const h = M.baueHaengematte(a, b, 0.95); g.add(h.gruppe);
			// Kopfende: zum Feuer hin schauen ist schöner – Kopf an das Ende, von dem aus man das Feuer am besten sieht (dem Feuer abgewandt liegt der Kopf)
			const zuA = new V3(a.x - this.feuerOrt.x, 0, a.z - this.feuerOrt.z).length(), zuB = new V3(b.x - this.feuerOrt.x, 0, b.z - this.feuerOrt.z).length();
			const kopf = zuA > zuB ? a : b, richtung = Math.atan2(kopf.x - h.liege.x, kopf.z - h.liege.z);
			const mt = { i, h, a, b, richtung, frei: true, last: 0 };
			Object.defineProperty(mt, 'liege', { get: () => ({ x: h.liege.x, y: h.liege.y, z: h.liege.z, richtung }) }); // h.liege ändert sich mit der Belastung
			return mt;
		});
		// Lichterketten
		this.ketten = w.ketten.map(k => { const l = M.baueLichterkette(k.map(p => new V3(p[0], p[1], p[2])), Math.max(16, k.length * 9)); g.add(l.gruppe); return l; });
		this.kettenLicht = [];
		for (const k of w.ketten) { const p = k[Math.floor(k.length / 2)]; this.kettenLicht.push(new V3(p[0], p[1] - 0.2, p[2])); }
		// Joint und Rauch
		this.rauch = M.baueRauch(90); T.gruppe.add(this.rauch.gruppe);
		this.meinJoint = M.baueJoint(); this.meinJoint.gruppe.visible = false;
		this.flugJoint = M.baueJoint(); this.flugJoint.gruppe.visible = false; T.gruppe.add(this.flugJoint.gruppe);
		this.liegJoint = M.baueJoint(); this.liegJoint.gruppe.visible = false; T.gruppe.add(this.liegJoint.gruppe);
		this.fremdJoints = new Map(); // Kennung → Joint-Modell in der Hand eines Mitspielers
		// Zielmarke über dem anvisierten Mitspieler
		this.marke = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 28), new THREE.MeshBasicMaterial({ color: 0x7dff9a, transparent: true, opacity: 0.9, depthTest: false }));
		this.marke.rotation.x = Math.PI / 2; this.marke.renderOrder = 10; this.marke.visible = false; T.gruppe.add(this.marke);
		// mein Zustand
		this.jt = 0; this.jl = 1; this.zug = 0; this.ziehT = 0; this.dreh = 0; this.ziel = null; this.zielT = 0; this.wurfNr = 0; this.jw = null;
		this.flug = null; this.gesehen = new Map(); this.zugFremd = new Map(); this.high = 0; this.hustT = 0;
		this.liege = new V3(); this.auge = new V3();
	}

	baueBaeume(w) {
		const welt = this.T.api.welt, arten = welt.baumArten || [], laub = (welt.laubArten?.length ? welt.laubArten : arten.map((_, i) => i));
		this.baeume = w.baeume.map(b => ({ ...b }));
		const sperre = () => { for (const b of this.baeume) this.T.blocker.push({ x: b.x, z: b.z, r: b.s + 0.05 }); };
		if (!arten.length) { sperre(); return; }
		const nachArt = new Map();
		this.baeume.forEach((b, n) => { const v = laub[n % laub.length]; if (!nachArt.has(v)) nachArt.set(v, []); nachArt.get(v).push(b); });
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), ort = new V3(), mass = new V3(), farbe = new THREE.Color(), weiss = new THREE.Color(1, 1, 1);
		for (const [v, liste] of nachArt) {
			const a = arten[v];
			// Stammradius des Modells am Fuß (Einheitsmaß) → Maßstab so, dass der Stamm den Daten entspricht
			let r0 = 0.03;
			for (const t of a.teile) if (!t.blatt) { const p = t.geo.attributes.position; let r = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.04) r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i))); if (r > 0) r0 = r; }
			for (const t of a.teile) {
				const mat = t.mat.clone(); mat.onBeforeCompile = () => {}; mat.customProgramCacheKey = () => 'tw-baum' + (t.blatt ? 'b' : 's');
				const im = new THREE.InstancedMesh(t.geo, mat, liste.length);
				liste.forEach((b, n) => {
					const sxz = THREE.MathUtils.clamp(b.s / r0, b.h * 0.26, b.h * 1.1);
					if (!t.blatt) b.s = r0 * sxz; // sichtbarer Stammradius
					m.compose(ort.set(b.x, b.y, b.z), q.setFromAxisAngle(new V3(0, 1, 0), (b.x * 7.3 + b.z) % 6.28), mass.set(sxz, b.h, sxz));
					im.setMatrixAt(n, m);
					im.setColorAt(n, t.blatt ? farbe.setRGB(0.3 + (n % 3) * 0.03, 0.4 + (n % 4) * 0.02, 0.3) : weiss);
				});
				im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere();
				this.gruppe.add(im);
			}
		}
		sperre();
	}

	// ---------- Hilfen ----------
	belegtVon(i) { // Kennung des Spielers in Hängematte i (oder null)
		const T = this.T;
		if (T.modus?.von === this && T.modus.i === i) return T.api.ich.id;
		for (const s of T.api.andere.values()) { const tw = T.twVon(s); if (tw && tw.hm === i) return s.id; }
		return null;
	}
	imWald(p) { return Math.hypot(p.x - this.mitte.x, p.z - this.mitte.z) < WALD_R; }
	halter() { // wer hält den Joint gerade? (Kennung oder null)
		if (this.jt > 0) return this.T.api.ich.id;
		for (const s of this.T.api.andere.values()) { const tw = this.T.twVon(s); if (tw && tw.jt > 0) return s.id; }
		return null;
	}
	liegtWo() { // Wurf/Ablage, nach der der Joint am Boden liegt (oder null)
		if (this.halter() || this.flug) return null;
		if (this.jw && !this.jw[2]) return this.jw;
		for (const s of this.T.api.andere.values()) { const tw = this.T.twVon(s); if (Array.isArray(tw?.jw) && tw.jw.length >= 10 && !tw.jw[2]) return tw.jw; }
		return null;
	}
	mundVon(figur, out) { figur.gruppe.updateWorldMatrix(true, false); figur.augeLokal(out, 0.03, 0.09); return figur.gruppe.localToWorld(out); }
	kopfVon(figur, out) { figur.gruppe.updateWorldMatrix(true, false); figur.augeLokal(out, 0.02, 0); return figur.gruppe.localToWorld(out); }
	handVon(figur, out) { const h = P.rechteHand(figur); h.updateWorldMatrix(true, false); return h.localToWorld(out.set(0, -0.3, 0.02)); }

	// ---------- Angebote ----------
	angebot(p) {
		if (!this.imWald(p)) return null;
		let best = null;
		const liegt = this.liegtWo();
		if (liegt) { const d = Math.hypot(p.x - liegt[6], p.z - liegt[8]); if (d < 1.6) best = { abstand: d - 0.5, text: 'Joint aufheben', tue: () => this.hebeAuf(liegt) }; }
		for (const m of this.matten) {
			const d = Math.hypot(p.x - m.liege.x, p.z - m.liege.z);
			if (d > 1.9 || this.belegtVon(m.i)) continue;
			if (!best || d < best.abstand) best = { abstand: d, text: 'In die Hängematte legen', tue: () => this.legeHin(m) };
		}
		return best;
	}
	hebeAuf(liegt) {
		if (this.liegtWo() !== liegt) return;
		this.jt = 1; this.jl = liegt[10] ?? this.jl; if (this.jw) this.jw = null;
		this.T.api.kurzTipp('Joint aufgehoben. In der Hängematte: Q ziehen, F werfen.', 2600); this.T.ton.fang(true);
	}
	legeHin(m) {
		const T = this.T, kam = T.api.kam;
		T.setzeModus({ art: 'matte', von: this, i: m.i, egoVorher: kam.ego, rein: 0 });
		kam.ego = true; kam.neig = 0.42;
		kam.gier = Math.atan2(this.feuerOrt.x - m.liege.x, this.feuerOrt.z - m.liege.z);
		T.ton.zisch(0.15, 0.5);
		if (!this.halter() && !this.liegtWo()) T.api.kurzTipp('Gemütlich. Q: Joint drehen.', 2800);
	}
	einAus(m) { this.T.modus = null; this.verlassen(m); }
	verlassen(m) {
		const T = this.T, ich = T.api.ich, f = ich.figur, mt = this.matten[m.i];
		P.aufrichten(f); this.ziel = null; this.zug = 0; T.zeigeLeiste(null); T.zeigeKreuz(false); T.zeigeKnoepfe(null); this.marke.visible = false;
		// neben die Hängematte stellen (Seite, die frei und nicht zu steil ist)
		const ax = mt.b.x - mt.a.x, az = mt.b.z - mt.a.z, l = Math.hypot(ax, az), qx = -az / l, qz = ax / l;
		let ziel = null;
		for (const s of [1, -1, 1.6, -1.6]) {
			const x = mt.liege.x + qx * s * 0.9, z = mt.liege.z + qz * s * 0.9, g = T.api.grund.boden(x, z, mt.liege.y, 60);
			if (g && !T.api.grund.blockiert(x, z, 0.35)) { ziel = { x, y: g.y, z }; break; }
		}
		ziel = ziel || { x: mt.liege.x + qx, y: T.hoehe(mt.liege.x + qx, mt.liege.z + qz), z: mt.liege.z + qz };
		ich.pos.set(ziel.x, ziel.y, ziel.z); ich.vy = 0; ich.amBoden = true;
		T.api.kam.ego = m.egoVorher;
		this.tasteZieh = this.tasteZiel = false; // gehaltene Tasten nicht in die nächste Runde mitnehmen
		if (this.jt === 3) this.jt = 0;           // halb gedreht: verworfen
		else if (this.jt > 0) this.legeAb(); // Joint kommt auf den Stein am Feuer
		mt.h.setzeBelastung?.(0);
	}
	legeAb() {
		const a = this.ablage;
		this.jw = [++this.wurfNr, '', 0, a.x, a.y, a.z, a.x, a.y, a.z, 0, r2(this.jl)];
		this.jt = 0; this.zug = 0;
	}

	// ---------- in der Hängematte ----------
	steuere(dt) {
		const T = this.T, m = T.modus, ich = T.api.ich, f = ich.figur, mt = this.matten[m.i];
		m.rein = Math.min(1, m.rein + dt * 2.5);
		mt.h.setzeBelastung?.(m.rein);
		// Ziehen, Drehen, Zielen
		const pad = T.api.pad, ziehen = this.tasteZieh || (pad.aktiv && pad.rt > 0.5), zielen = this.tasteZiel || (pad.aktiv && pad.lt > 0.5);
		this.ziehLogik(dt, ziehen);
		this.zielLogik(dt, zielen);
		// Haltung und Lage
		const rauch = this.jt === 2 ? Math.min(1, this.ziehT * 3) : Math.max(0, (this.zugAus || 0)); this.rauchArm = rauch;
		this.zugAus = Math.max(0, (this.zugAus || 0) - dt * 2.5);
		P.liegen(f, this.jt === 3 ? 0.35 : rauch, this.ziel ? Math.min(1, this.zielT * 4) * 0.8 : (this.wurfAus || 0), this.jt > 0 ? 1 : 0);
		this.wurfAus = Math.max(0, (this.wurfAus || 0) - dt * 3);
		P.legeIn(f, mt.liege, ich.pos);
		ich.blick = f.gruppe.rotation.y; ich.vy = 0; ich.amBoden = true; ich.tempo = 0;
		// Hinweise am Handy
		T.zeigeKnoepfe(this.jt === 0 && !this.halter() && !this.liegtWo() ? [{ text: 'Drehen', an: () => { this.tasteZieh = true; }, aus: () => { this.tasteZieh = false; } }]
			: this.jt > 0 ? [{ text: 'Ziehen', an: () => { this.tasteZieh = true; }, aus: () => { this.tasteZieh = false; } }, { text: 'Werfen', an: () => { this.tasteZiel = true; }, aus: () => { this.tasteZiel = false; } }] : null);
	}
	taste(m, code, an) {
		if (code === 'KeyQ') this.tasteZieh = an;
		if (code === 'KeyF') this.tasteZiel = an;
	}
	maus(m, knopf, an) { if (knopf === 0) this.tasteZieh = an; if (knopf === 2) this.tasteZiel = an; }

	ziehLogik(dt, halten) {
		const T = this.T;
		if (this.jt === 0) { // kein Joint in der Hand: drehen (nur wenn es keinen gibt)
			if (halten && !this.halter() && !this.liegtWo() && !this.flug) { this.jt = 3; this.dreh = 0; this.jl = 1; T.ton.zisch(0.08, 1.5); }
			return;
		}
		if (this.jt === 3) { // drehen dauert 2,5 s
			this.dreh += dt / 2.5;
			if (this.dreh >= 1) { this.jt = 1; T.api.kurzTipp('Fertig gedreht. Q halten: ziehen · F halten: Kumpel anvisieren und werfen', 3600); T.ton.fang(true); }
			return;
		}
		if (halten && !this.ziel && this.jt === 1 && this.jl > 0.02) { this.jt = 2; this.ziehT = 0; T.ton.ziehen(ZIEH_MAX); }
		if (this.jt === 2) {
			this.ziehT += dt;
			this.jl = Math.max(0, this.jl - dt / (ZUEGE * 1.6));
			if (!halten || this.ziehT > ZIEH_MAX) {
				const zuViel = this.ziehT > ZIEH_MAX;
				this.jt = 1; this.zugAus = 1;
				const s = this.ziehT; setTimeout(() => this.ausatmen(s, zuViel), 550);
				this.high = Math.min(1, this.high + Math.min(0.25, s * 0.08)); T.high?.zug(s, zuViel);
				if (this.jl <= 0.02) { this.jt = 0; T.api.kurzTipp('Aufgeraucht. Q: neuen drehen.', 2600); }
			}
		}
	}
	ausatmen(dauer, zuViel) {
		const T = this.T, f = T.api.ich.figur, mund = this.mundVon(f, new V3());
		const dir = new V3(); T.api.camera.getWorldDirection(dir);
		this.rauch.stoss(mund, dir.multiplyScalar(zuViel ? 1.4 : 0.8), Math.round(6 + dauer * 5), zuViel ? 1.4 : 0.6 + dauer * 0.25);
		if (zuViel) { T.ton.husten(); this.hustT = 1.2; T.api.kurzTipp('Zu lange gezogen!', 1600); } else T.ton.ausatmen();
	}
	// Zielen und Werfen: Halten = anvisieren, die Kraftleiste pendelt; loslassen = werfen
	zielLogik(dt, halten) {
		const T = this.T, ich = T.api.ich;
		if (halten && !this.ziel && this.jt === 1) { this.ziel = { t: 0 }; this.zielT = 0; }
		if (!this.ziel) { T.zeigeLeiste(null); T.zeigeKreuz(false); this.marke.visible = false; return; }
		this.zielT += dt;
		const z = this.ziel;
		// Ziel: Mitspieler (Kopf) mit dem kleinsten Winkel zum Fadenkreuz
		const kam = T.api.camera, dir = new V3(); kam.getWorldDirection(dir);
		let best = null, bw = 0.3;
		for (const s of T.api.andere.values()) {
			if (!s.da || s.imAuto >= 0) continue;
			const k = this.kopfVon(s.figur, new V3()), v = k.clone().sub(kam.position), d = v.length();
			if (d > 16) continue;
			const w = v.normalize().angleTo(dir);
			if (w < bw) { bw = w; best = { s, k, d, w }; }
		}
		z.wer = best;
		// Kraftleiste: Sollwert nach Entfernung, Pendel 0..1
		const soll = best ? THREE.MathUtils.clamp(best.d / 14, 0.15, 0.95) : 0.5, breite = best ? Math.max(0.12, 0.22 - best.d * 0.008) : 0.15; // weiter weg = schmaler
		z.wert = 0.5 - 0.5 * Math.cos(this.zielT * Math.PI * 0.85); // ein Hin und Her in 2,35 s
		z.soll = soll; z.breite = breite;
		T.zeigeLeiste(z.wert, [Math.max(0, soll - breite / 2), Math.min(1, soll + breite / 2)]); T.zeigeKreuz(true);
		this.marke.visible = !!best;
		if (best) { this.marke.position.copy(best.k).y += 0.45; this.marke.material.color.set(best.w < 0.06 ? 0x7dff9a : 0xffd25a); this.marke.scale.setScalar(1 + 0.1 * Math.sin(this.zielT * 8)); }
		if (!halten) this.wirf();
	}
	wirf() {
		const T = this.T, z = this.ziel, ich = T.api.ich; this.ziel = null; T.zeigeLeiste(null); T.zeigeKreuz(false); this.marke.visible = false;
		if (this.jt !== 1) return;
		const start = this.handVon(ich.figur, new V3()), kam = T.api.camera, dir = new V3(); kam.getWorldDirection(dir);
		let ende, gefangen = 0, zielId = '';
		if (z.wer) {
			const hand = this.handVon(z.wer.s.figur, new V3()), d = z.wer.d;
			const kraftFehler = (z.wert - z.soll) / (z.breite / 2);         // 1 = Rand des grünen Bereichs
			const zielFehler = Math.tan(z.wer.w) * d;                        // Meter seitlich daneben
			const seit = new V3().crossVectors(dir, new V3(0, 1, 0)).normalize();
			const weg = hand.clone().sub(start).setY(0).normalize();
			ende = hand.clone().addScaledVector(weg, kraftFehler * 0.55 * (0.6 + d * 0.08)).addScaledVector(seit, zielFehler * Math.sign(Math.random() - 0.5) * 0.8 + (Math.random() - 0.5) * 0.15);
			const fehl = ende.distanceTo(hand);
			if (fehl < 0.62) { gefangen = 1; ende = hand; zielId = z.wer.s.id; }
		} else { // ins Blaue: in Blickrichtung
			ende = start.clone().addScaledVector(dir, 3 + z.wert * 9);
		}
		if (!gefangen) { const g = T.api.grund.boden(ende.x, ende.z, ende.y + 2, 60); ende.y = (g ? g.y : T.hoehe(ende.x, ende.z)) + 0.03; }
		const dauer = 0.45 + start.distanceTo(ende) * 0.045;
		this.jw = [++this.wurfNr, zielId, gefangen, r2(start.x), r2(start.y), r2(start.z), r2(ende.x), r2(ende.y), r2(ende.z), r2(dauer), r2(this.jl)];
		this.jt = 0; this.wurfAus = 1;
		this.starteFlug(this.jw, ich.id);
		T.ton.wurf();
		if (!z.wer) T.api.kurzTipp('Niemand anvisiert – der fliegt ins Gras.', 2000);
	}
	starteFlug(jw, von) {
		this.flug = { jw, von, t: 0, a: new V3(jw[3], jw[4], jw[5]), b: new V3(jw[6], jw[7], jw[8]), dauer: Math.max(0.2, jw[9]) };
	}

	// ---------- jedes Bild ----------
	update(dt, jetzt, nah) {
		const T = this.T, ich = T.api.ich, t = T.zeit;
		if (!nah) { this.high = Math.max(0, this.high - dt / 140); return; } // weit weg: Wirkung (Schaukeln) klingt weiter ab; die Farben macht high.js
		// zwei in derselben Hängematte (gleichzeitig E): die kleinere Kennung bleibt
		if (T.modus?.von === this) for (const s of T.api.andere.values()) { const tw = T.twVon(s); if (tw?.hm === T.modus.i && s.id < ich.id) { T.api.kurzTipp('Die Hängematte ist schon belegt.'); T.beende(); break; } }
		this.feuer.update(t, dt, 1);
		for (const k of this.ketten) k.update(t);
		this.rauch.update(dt);
		const nacht = T.dunkel();
		T.licht.push({ p: this.lichtOrt, farbe: 0xff8a3a, staerke: (nacht ? 16 : 5) * (1 + 0.2 * Math.sin(t * 11.7) * Math.sin(t * 5.1)), weit: nacht ? 14 : 8 });
		if (nacht) T.licht.push({ p: this.kettenLicht[0], farbe: 0xffc878, staerke: 5, weit: 12 });
		// Mitspieler in Hängematten und ihre Joints
		const belegt = new Set();
		if (T.modus?.von === this) belegt.add(T.modus.i);
		for (const s of T.api.andere.values()) {
			const tw = T.twVon(s);
			// fremde Würfe: neu? → fliegen lassen; gefangen von mir? → ich halte ihn
			// neu im Spiel: vorhandenen Wurf nur merken (schon vorbei), sonst ab 0 zählen – so zählt auch der allererste Wurf
			if (!this.gesehen.has(s.id)) this.gesehen.set(s.id, Array.isArray(tw?.jw) ? tw.jw[0] : 0);
			if (Array.isArray(tw?.jw) && tw.jw.length >= 10) {
				const alt = this.gesehen.get(s.id);
				if (tw.jw[0] !== alt) {
					this.gesehen.set(s.id, tw.jw[0]);
					if (tw.jw[9] > 0) this.starteFlug(tw.jw, s.id);
					if (tw.jw[2] && tw.jw[1] === ich.id) setTimeout(() => this.gefangen(tw.jw), tw.jw[9] * 1000);
				}
			}
			if (tw?.jt > 0 && this.jw && !this.flug) this.jw = null; // ein anderer hält ihn: meine alte Ablage gilt nicht mehr
			let j = this.fremdJoints.get(s.id);
			if (!tw || !Number.isInteger(tw.hm) || !this.matten[tw.hm] || s.imAuto >= 0) {
				if (j) j.gruppe.visible = (tw?.jt || 0) > 0 && s.imAuto < 0;
				if (j?.gruppe.visible) { j.setzeGlut(0.25); P.rechteHand(s.figur).add(j.gruppe); j.gruppe.scale.setScalar(P.JOINT_SKALA); P.jointInHand(j.gruppe, s.figur); }
				continue;
			}
			belegt.add(tw.hm);
			const mt = this.matten[tw.hm], f = s.figur;
			// Zug beendet → Rauch an seinem Mund
			const zieht = tw.jt === 2, war = this.zugFremd.get(s.id);
			if (war && !zieht) setTimeout(() => { const k = this.mundVon(f, new V3()), d = new V3(Math.sin(s.blick), 0.25, Math.cos(s.blick)); this.rauch.stoss(k, d, 8, 0.8); }, 500);
			this.zugFremd.set(s.id, zieht);
			const rauch = zieht ? 1 : 0;
			s.rz = (s.rz || 0) + (rauch - (s.rz || 0)) * Math.min(1, dt * 6);
			P.liegen(f, tw.jt === 3 ? 0.35 : s.rz, 0, tw.jt > 0 ? 1 : 0);
			P.legeIn(f, mt.liege, new V3());
			mt.h.setzeBelastung?.(1);
			if (!j && tw.jt > 0) { j = M.baueJoint(); this.fremdJoints.set(s.id, j); }
			if (j) { j.gruppe.visible = tw.jt > 0 && tw.jt !== 3; if (j.gruppe.visible) { P.rechteHand(f).add(j.gruppe); j.gruppe.scale.setScalar(P.JOINT_SKALA); P.jointHand(j.gruppe, f, s.rz || 0); j.setzeGlut(zieht ? 1 : 0.25 + 0.1 * Math.sin(t * 3)); } }
			s.schild.position.set(mt.liege.x, mt.liege.y + 1.1, mt.liege.z);
		}
		for (const mt of this.matten) if (!belegt.has(mt.i)) mt.h.setzeBelastung?.(Math.max(0, (mt.last = (mt.last || 0) * 0.9)));
		// mein Joint in der Hand
		const mj = this.meinJoint;
		mj.gruppe.visible = this.jt > 0 && this.jt !== 3 && ich.imAuto < 0;
		if (mj.gruppe.visible) { P.rechteHand(ich.figur).add(mj.gruppe); mj.gruppe.scale.set(P.JOINT_SKALA, P.JOINT_SKALA, P.JOINT_SKALA * (0.45 + 0.55 * this.jl)); if (T.modus?.von === this) P.jointHand(mj.gruppe, ich.figur, this.rauchArm || 0, T.api.kam.ego ? T.api.camera : null); else P.jointInHand(mj.gruppe, ich.figur); mj.setzeGlut(this.jt === 2 ? 1 : 0.25 + 0.1 * Math.sin(t * 3)); } // 18.12.: richtig herum (Mundstück zum Mund)
		// zu Fuß mit Joint: Arm hält ihn, aus dem Wäldchen nimmt man ihn nicht mit
		if (this.jt > 0 && T.modus?.von !== this) {
			if (!this.imWald(ich.pos) || ich.imAuto >= 0) { this.legeAb(); T.api.kurzTipp('Der Joint bleibt im Wäldchen (liegt am Feuer).', 2600); }
		}
		// Flug
		const fl = this.flug;
		if (fl) {
			fl.t += dt; const f = Math.min(1, fl.t / fl.dauer), j = this.flugJoint;
			j.gruppe.visible = true;
			j.gruppe.position.lerpVectors(fl.a, fl.b, f); j.gruppe.position.y += Math.sin(Math.PI * f) * (0.5 + fl.a.distanceTo(fl.b) * 0.12);
			j.gruppe.rotation.set(fl.t * 9, fl.t * 4, 0); j.setzeGlut(0.5);
			if (f >= 1) {
				this.flug = null; j.gruppe.visible = false;
				if (fl.von === ich.id) T.ton.fang(!!fl.jw[2]);
				if (fl.von === ich.id && fl.jw[2]) T.api.kurzTipp('Gefangen!', 1400);
				else if (fl.von === ich.id) { const zuFeuer = fl.b.distanceTo(this.feuerOrt) < 0.9; if (zuFeuer) { this.jw = null; T.api.kurzTipp('Ab ins Feuer … Q: neuen drehen.', 2600); } else T.api.kurzTipp('Daneben! Liegt jetzt im Gras.', 2000); }
			}
		}
		// liegender Joint
		const liegt = this.liegtWo(), lj = this.liegJoint;
		lj.gruppe.visible = !!liegt;
		if (liegt) { lj.gruppe.position.set(liegt[6], liegt[7], liegt[8]); lj.gruppe.rotation.set(Math.PI / 2, 0.6, 0); lj.setzeGlut(0.15 + 0.1 * Math.sin(t * 2)); }
		// Ego-Wirkung nach ein paar Zügen: sanftes Schaukeln und kräftigere Farben, klingt langsam ab
		this.high = Math.max(0, this.high - dt / 140);
		this.hustT = Math.max(0, this.hustT - dt);
		// Farben/Glühen nach den Zügen: high.js (18.12.2026, für alle Joints gleich)
		// Tafel mit Hinweisen in der Hängematte
		if (T.modus?.von === this) {
			const halter = this.halter(), name = halter && halter !== ich.id ? T.api.andere.get(halter)?.name : null;
			T.zeigeTafel(this.jt === 3 ? 'Drehen … ' + Math.round(this.dreh * 100) + ' %' : this.jt > 0 ? 'Joint ' + Math.round(this.jl * 100) + ' %' : name ? name + ' hat den Joint' : this.liegtWo() ? 'Joint liegt im Gras' : '');
		} else if (T.modus?.art !== 'waffe' && T.modus?.art !== 'paint') T.zeigeTafel('');
	}
	gefangen(jw) {
		const T = this.T; if (this.jt > 0) return;
		this.jt = 1; this.jl = jw[10] ?? 1; this.jw = null;
		T.ton.fang(true); T.api.kurzTipp('Gefangen! Q halten: ziehen.', 1800);
	}
	tipp(m, geraet) {
		if (geraet === 'handy') return '';
		const zieh = geraet === 'pad' ? 'RT' : 'Q', wirf = geraet === 'pad' ? 'LT' : 'F', raus = geraet === 'pad' ? 'Y' : 'E';
		if (this.ziel) return this.ziel.wer ? 'Loslassen im grünen Bereich = werfen' : 'Kumpel anvisieren (Fadenkreuz auf den Kopf)';
		if (this.jt === 3) return 'Drehen …';
		if (this.jt === 2) return 'Ziehen … loslassen zum Ausatmen';
		if (this.jt === 1) return zieh + ' halten: ziehen · ' + wirf + ' halten: anvisieren und werfen · ' + raus + ': aufstehen';
		const h = this.halter();
		if (!h && !this.liegtWo() && !this.flug) return zieh + ': Joint drehen · ' + raus + ': aufstehen';
		return 'Umsehen mit der Maus · ' + raus + ': aufstehen';
	}
	kamZiel(m) { const l = this.matten[m.i].liege; return { ziel: new V3(l.x, l.y + 0.5, l.z), abstand: 3.4 }; }
	ego(m, auge) {
		const f = this.T.api.ich.figur;
		f.kopfAus(true); f.gruppe.visible = true;
		f.gruppe.updateWorldMatrix(true, false); f.augeLokal(auge, 0.06, 0); f.gruppe.localToWorld(auge);
		// sanftes Schaukeln der Hängematte, mehr nach ein paar Zügen
		const t = this.T.zeit; auge.x += Math.sin(t * 0.8) * 0.03 * (1 + this.high * 2); auge.y += Math.sin(t * 1.6) * 0.012;
		if (this.hustT > 0) auge.y += Math.sin(t * 40) * 0.02 * this.hustT;
		return true;
	}
	stand(s) {
		const T = this.T;
		if (T.modus?.von === this) s.hm = T.modus.i;
		if (this.jt) { s.jt = this.jt; s.jl = r2(this.jl); }
		if (this.jw) s.jw = this.jw;
	}
}
const r2 = v => Math.round(v * 100) / 100;
