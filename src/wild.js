// Wildtiere (12.12.2026, Wunsch: „Füchse und Rehe, aber nur selten zu sehen“): Rehe (meist zu zweit oder dritt) und Füchse (allein)
// draußen auf Wiesen, Feldern und im Wald – nie im Ort, nie auf Straßen. Sie sind scheu: Kommt man näher als FLUCHT Meter
// (mit Fahrzeug weiter), sichern sie erst und flüchten dann weg vom Spieler.
// Wo Tiere stehen, entscheidet ein festes Zufallsraster aus 1-ha-Zellen (100 × 100 m) um den Spieler, das sich alle 20 Minuten
// neu mischt. Mitspieler sehen deshalb die Tiere an denselben Stellen; die Flucht rechnet jeder für sich.
// Modelle: eigene, einfache Formen aus Kugeln und Zylindern (nichts geladen). Je Tier etwa 7 Zeichenaufrufe; es sind nur wenige.
// Nachts leuchten die Augen auf, wenn die Taschenlampe (waffen.js) sie trifft.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { B as BEL } from './fahrzeuge/untergrund.js';

// ======== Hier einstellen ========
// Tiere je Hektar (100 × 100 m) im Mittel – nur auf Flächen, wo sie hingehören (Wiese, Acker, Wald, nicht im Ort).
// Echte Werte im Harzvorland: Rehe etwa 0,1–0,2 je ha, Füchse deutlich weniger. Gewünscht waren 2 je ha: das wäre fast
// überall ein Tier in Sichtweite, also nicht mehr „selten“.
export const DICHTE = { reh: 0.15, fuchs: 0.04 };
export const TAG_ANTEIL = 0.6;   // tagsüber sieht man nur diesen Anteil, in der Dämmerung und nachts alle
export const FLUCHT = { reh: 40, fuchs: 30 }; // ab diesem Abstand (m) zu Fuß flüchten sie; mit Fahrzeug das 1,8-Fache
// =================================

const ZELLE = 100, RADIUS = 280, WEG = 340, MISCHEN = 20 * 60e3;
const V3 = THREE.Vector3;
function streu(a, b, n = 0) {
	let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(n + 1, 2147483647);
	h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
	return (h >>> 0) / 4294967296;
}
const nr = (i, j) => (i + 512) * 1024 + (j + 512); // Kachel-Nummer wie in welt_amt.js

// ---------- Formen ----------
// Teil mit fester Farbe (Ecken-Farbe), verschoben/gedreht/skaliert, für mergeGeometries
function teil(geo, farbe, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
	const g = geo.index ? geo.toNonIndexed() : geo.clone();
	g.applyMatrix4(new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz)));
	const c = new THREE.Color(farbe), n = g.attributes.position.count, a = new Float32Array(n * 3);
	for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
	g.setAttribute('color', new THREE.BufferAttribute(a, 3)); delete g.attributes.uv; return g;
}
const KUGEL = new THREE.SphereGeometry(1, 10, 7), KEGEL = new THREE.ConeGeometry(1, 1, 7), ROHR = new THREE.CylinderGeometry(1, 1, 1, 6);
const misch = l => { const g = mergeGeometries(l); g.computeVertexNormals(); return g; };

// Bein: Drehpunkt oben (Hüfte/Schulter), hängt nach unten; zwei Stücke (oben dicker, unten dünn, Huf/Pfote)
function beinForm(lang, dick, farbe, unten) {
	return misch([teil(ROHR, farbe, 0, -lang * 0.25, 0, dick * 1.4, lang * 0.5, dick * 1.6), teil(ROHR, unten, 0, -lang * 0.72, 0, dick * 0.8, lang * 0.5, dick * 0.8), teil(KUGEL, unten, 0, -lang, 0.01, dick, dick * 0.8, dick * 1.3)]);
}
// Maße je Art: Rumpf, Kopf (am Drehpunkt Hals), Beine (Lage der Drehpunkte), Tempo
function baueArt(art) {
	if (art === 'reh') { // Winterfell graubraun, weißer „Spiegel“ hinten, heller Kehlfleck; Rehböcke haben im Dezember kein Geweih
		const fell = 0x6e5c49, hell = 0xb8a68c, dunkel = 0x2b241d;
		const rumpf = misch([teil(KUGEL, fell, 0, 0.74, 0, 0.2, 0.23, 0.52), teil(KUGEL, 0xf2efe8, 0, 0.78, -0.47, 0.13, 0.15, 0.08), teil(KUGEL, hell, 0, 0.62, 0.05, 0.15, 0.1, 0.36)]);
		const kopf = misch([ // Drehpunkt = Halsansatz (0, 0.86, 0.38); Kopf zeigt nach +z
			teil(ROHR, fell, 0, 0.15, 0.07, 0.085, 0.36, 0.095, 0.5), teil(KUGEL, fell, 0, 0.33, 0.17, 0.085, 0.085, 0.12),
			teil(KEGEL, fell, 0, 0.3, 0.29, 0.05, 0.16, 0.045, Math.PI / 2 + 0.3), teil(KUGEL, dunkel, 0, 0.275, 0.36, 0.022, 0.022, 0.022),
			teil(KUGEL, 0xe8e2d6, 0, 0.2, 0.15, 0.06, 0.05, 0.05),
			teil(KEGEL, fell, 0.07, 0.43, 0.13, 0.04, 0.13, 0.02, -0.2, 0, -0.5), teil(KEGEL, fell, -0.07, 0.43, 0.13, 0.04, 0.13, 0.02, -0.2, 0, 0.5)]);
		return { rumpf, kopf, hals: [0, 0.86, 0.38], augen: [0.055, 0.35, 0.22], bein: beinForm(0.64, 0.032, fell, dunkel), beine: [[0.1, 0.66, 0.3], [-0.1, 0.66, 0.3], [0.1, 0.7, -0.33], [-0.1, 0.7, -0.33]],
			schwanz: null, gehen: 1.1, rennen: 11, schritt: 1.6, springt: true };
	}
	// Fuchs: rotbraun, weiße Kehle und Schwanzspitze, schwarze Beine und Ohren
	const fell = 0xb8581c, weiss = 0xf0ebe2, schwarz = 0x1e1a17;
	const rumpf = misch([teil(KUGEL, fell, 0, 0.4, 0, 0.12, 0.13, 0.33), teil(KUGEL, weiss, 0, 0.36, 0.2, 0.08, 0.09, 0.12)]);
	const kopf = misch([ // Drehpunkt (0, 0.44, 0.26)
		teil(KUGEL, fell, 0, 0.06, 0.1, 0.085, 0.08, 0.09), teil(KEGEL, fell, 0, 0.04, 0.22, 0.045, 0.15, 0.04, Math.PI / 2), teil(KUGEL, schwarz, 0, 0.045, 0.3, 0.017, 0.017, 0.017),
		teil(KUGEL, weiss, 0, 0.0, 0.14, 0.06, 0.045, 0.07),
		teil(KEGEL, schwarz, 0.05, 0.15, 0.07, 0.035, 0.1, 0.02, 0, 0, -0.25), teil(KEGEL, schwarz, -0.05, 0.15, 0.07, 0.035, 0.1, 0.02, 0, 0, 0.25)]);
	const schwanz = misch([teil(KUGEL, fell, 0, 0, -0.2, 0.075, 0.075, 0.24), teil(KUGEL, weiss, 0, 0, -0.42, 0.05, 0.05, 0.06)]); // Drehpunkt (0, 0.42, -0.3)
	return { rumpf, kopf, hals: [0, 0.44, 0.26], augen: [0.035, 0.08, 0.17], bein: beinForm(0.34, 0.022, schwarz, schwarz), beine: [[0.065, 0.34, 0.2], [-0.065, 0.34, 0.2], [0.065, 0.36, -0.2], [-0.065, 0.36, -0.2]],
		schwanz, schwanzAn: [0, 0.42, -0.3], gehen: 0.9, rennen: 9, schritt: 0.9, springt: false };
}

export class Wild {
	// api: { scene, welt, ich, camera, lampe() → SpotLight oder null, dunkel() → 0…1 }
	constructor(api) {
		this.api = api; this.tiere = []; this.zellen = new Map(); this.uhr = 0; this.pruefT = 0;
		this.stoff = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
		this.augenStoff = new THREE.MeshBasicMaterial({ color: 0xdfffd0 });
		this.augenGeo = new THREE.SphereGeometry(0.018, 6, 4);
		this.arten = { reh: baueArt('reh'), fuchs: baueArt('fuchs') };
	}
	// 0 = Tag … 1 = Nacht (Himmelslicht)
	dunkel() { return this.api.dunkel?.() ?? 0; }

	// ---------- Lebensraum ----------
	// Wiese oder Acker (Wald liegt auf Wiese/Acker-Boden), Kachel geladen, kein Haus im Umkreis von 50 m, kein Hindernis
	passt(x, z) {
		const w = this.api.welt, K = w.K, t = w.kacheln?.get(nr(Math.floor(x / K), Math.floor(z / K)));
		if (!t || t.zustand !== 'da') return null; // noch nicht geladen: später nochmal
		const b = w.boden(x, z).b;
		if (b !== BEL.WIESE && b !== BEL.ACKER) return false;
		if (w.blockiert(x, z, 1.2)) return false;
		const cx = Math.floor(x / 20), cz = Math.floor(z / 20);
		for (let i = cx - 3; i <= cx + 3; i++) for (let j = cz - 3; j <= cz + 3; j++) { const l = w.zellen?.get(i + ',' + j); if (l && l.some(e => e.f)) return false; }
		return true;
	}

	// ---------- Zellen um den Spieler füllen und leeren ----------
	pruefeZellen(p, jetzt) {
		const runde = Math.floor(Date.now() / MISCHEN), anteil = TAG_ANTEIL + (1 - TAG_ANTEIL) * this.dunkel();
		const ci = Math.floor(p.x / ZELLE), cj = Math.floor(p.z / ZELLE), n = Math.ceil(RADIUS / ZELLE);
		for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
			const k = i + ',' + j; if (this.zellen.has(k)) continue;
			const mx = (i + 0.5) * ZELLE, mz = (j + 0.5) * ZELLE;
			if (Math.hypot(mx - p.x, mz - p.z) > RADIUS) continue;
			let offen = false; const tiere = [];
			for (const [art, nrArt] of [['reh', 1], ['fuchs', 2]]) {
				const gruppe = art === 'reh' ? 1.8 : 1; // Rehe stehen meist zu zweit, Füchse allein
				if (streu(i, j, runde * 7 + nrArt) >= DICHTE[art] / gruppe) continue;
				if (streu(i, j, runde * 7 + nrArt + 3) >= anteil) continue; // tagsüber versteckt
				let ort = null;
				for (let v = 0; v < 6 && !ort; v++) {
					const x = i * ZELLE + streu(i, j, runde * 31 + nrArt * 10 + v) * ZELLE, z = j * ZELLE + streu(j, i, runde * 31 + nrArt * 10 + v) * ZELLE;
					const ok = this.passt(x, z); if (ok === null) { offen = true; break; } if (ok) ort = [x, z];
				}
				if (!ort) continue;
				if (Math.hypot(ort[0] - p.x, ort[1] - p.z) < 90) continue; // nicht direkt neben dem Spieler auftauchen
				const zahl = art === 'reh' ? 1 + (streu(i, j, runde + 50) < 0.55 ? 1 : 0) + (streu(i, j, runde + 51) < 0.25 ? 1 : 0) : 1;
				for (let s = 0; s < zahl; s++) tiere.push(this.neu(art, ort[0] + (s ? (streu(i, j, s + 60) - 0.5) * 9 : 0), ort[1] + (s ? (streu(i, j, s + 61) - 0.5) * 9 : 0), k));
			}
			if (offen) { for (const t of tiere) this.weg(t); continue; } // Kachel fehlt noch: nächstes Mal
			this.zellen.set(k, { runde });
		}
		// zu weit weg: Tiere entfernen, Zellen vergessen (kommt man zurück, wird neu gewürfelt)
		for (const t of [...this.tiere]) if (Math.hypot(t.x - p.x, t.z - p.z) > WEG) this.weg(t);
		for (const [k, z] of this.zellen) {
			const [i, j] = k.split(',').map(Number);
			if (Math.hypot((i + 0.5) * ZELLE - p.x, (j + 0.5) * ZELLE - p.z) > WEG + 40 || z.runde !== runde && !this.tiere.some(t => t.zelle === k)) this.zellen.delete(k);
		}
	}
	neu(art, x, z, zelle) {
		const A = this.arten[art], g = new THREE.Group(), m = geo => { const o = new THREE.Mesh(geo, this.stoff); o.castShadow = true; return o; };
		g.add(m(A.rumpf));
		const kopf = new THREE.Group(); kopf.position.set(...A.hals); kopf.add(m(A.kopf)); g.add(kopf);
		const augen = []; for (const s of [-1, 1]) { const a = new THREE.Mesh(this.augenGeo, this.augenStoff); a.position.set(A.augen[0] * s, A.augen[1], A.augen[2]); a.visible = false; kopf.add(a); augen.push(a); }
		const beine = A.beine.map(([bx, by, bz]) => { const b = new THREE.Group(); b.position.set(bx, by, bz); b.add(m(A.bein)); g.add(b); return b; });
		let schwanz = null; if (A.schwanz) { schwanz = new THREE.Group(); schwanz.position.set(...A.schwanzAn); schwanz.add(m(A.schwanz)); g.add(schwanz); }
		const t = { art, A, g, kopf, augen, beine, schwanz, x, z, y: this.api.welt.boden(x, z).y, dreh: streu(Math.round(x), Math.round(z), 9) * 6.28, ziel: null,
			zustand: 'ruhe', zeit: 1 + Math.random() * 4, grasen: Math.random() < 0.6, tempo: 0, phase: Math.random() * 6, kopfSenk: 0, zelle };
		g.position.set(x, t.y, z); g.rotation.y = t.dreh;
		this.api.scene.add(g); this.tiere.push(t); return t;
	}
	weg(t) { t.g.removeFromParent(); this.tiere = this.tiere.filter(o => o !== t); }

	// ---------- jedes Bild ----------
	update(dt, jetzt) {
		const a = this.api, ich = a.ich; if (!a.welt?.kacheln) return;
		this.pruefT -= dt; if (this.pruefT <= 0) { this.pruefT = 1.5; this.pruefeZellen(ich.pos, jetzt); }
		if (!this.tiere.length) return;
		const imFz = ich.imAuto >= 0, lampe = a.lampe?.(), dunkel = this.dunkel();
		const kam = a.camera.position, w = a.welt;
		for (const t of this.tiere) {
			const A = t.A, d = Math.hypot(t.x - ich.pos.x, t.z - ich.pos.z), flucht = FLUCHT[t.art] * (imFz ? 1.8 : 1);
			t.g.visible = Math.hypot(t.x - kam.x, t.z - kam.z) < 320;
			// Zustand: ruhe (grasen/umsehen/ein paar Schritte) → sichern (Kopf hoch, zum Spieler) → flucht
			if (t.zustand !== 'flucht') {
				if (d < flucht) { t.zustand = 'flucht'; t.dreh = Math.atan2(t.x - ich.pos.x, t.z - ich.pos.z) + (Math.random() - 0.5) * 0.8; t.zeit = 0; }
				else if (d < flucht * 1.7) { if (t.zustand !== 'sichern') { t.zustand = 'sichern'; t.zeit = 0; } }
				else if (t.zustand === 'sichern') { t.zustand = 'ruhe'; t.zeit = 2; }
			}
			let soll = 0, kopfSoll = 0;
			if (t.zustand === 'ruhe') {
				t.zeit -= dt;
				if (t.zeit <= 0) { // neue Laune: grasen, umsehen, ein Stück gehen
					const r = Math.random(); t.zeit = 3 + Math.random() * 6; t.ziel = null;
					if (r < 0.45) t.grasen = true; else if (r < 0.75) t.grasen = false;
					else { const wi = Math.random() * 6.28, l = 4 + Math.random() * 10, x = t.x + Math.sin(wi) * l, z = t.z + Math.cos(wi) * l; if (this.passt(x, z)) { t.ziel = [x, z]; t.grasen = false; } }
				}
				if (t.ziel) { const dx = t.ziel[0] - t.x, dz = t.ziel[1] - t.z; if (Math.hypot(dx, dz) < 0.5) t.ziel = null; else { soll = A.gehen; t.dreh = dreheZu(t.dreh, Math.atan2(dx, dz), dt * 1.5); } }
				kopfSoll = t.grasen && !t.ziel ? 1 : 0;
			} else if (t.zustand === 'sichern') {
				t.dreh = dreheZu(t.dreh, Math.atan2(ich.pos.x - t.x, ich.pos.z - t.z), dt * 1.2); kopfSoll = -0.25;
			} else { // Flucht: weg vom Spieler, Hindernissen ausweichen; weit genug weg → wieder ruhig
				t.zeit += dt; soll = A.rennen * Math.min(1, 0.4 + t.zeit * 1.5);
				const weg = Math.atan2(t.x - ich.pos.x, t.z - ich.pos.z);
				if (d < flucht * 2.2) t.dreh = dreheZu(t.dreh, weg, dt * 2);
				const vx = t.x + Math.sin(t.dreh) * 3, vz = t.z + Math.cos(t.dreh) * 3;
				if (w.blockiert(vx, vz, 0.6)) t.dreh += (streu(Math.round(t.x), Math.round(t.z), 3) < 0.5 ? 1 : -1) * 1.1;
				if (d > flucht * 3.5 && t.zeit > 4) { t.zustand = 'ruhe'; t.zeit = 2 + Math.random() * 3; t.ziel = null; t.grasen = false; }
				kopfSoll = -0.15;
			}
			t.tempo += (soll - t.tempo) * Math.min(1, dt * (soll > t.tempo ? 3 : 2));
			if (t.tempo > 0.05) {
				const nx = t.x + Math.sin(t.dreh) * t.tempo * dt, nz = t.z + Math.cos(t.dreh) * t.tempo * dt;
				if (!w.blockiert(nx, nz, 0.4)) { t.x = nx; t.z = nz; } else { t.dreh += 1.5; t.ziel = null; }
				const ny = w.boden(t.x, t.z).y; t.y += (ny - t.y) * Math.min(1, dt * 10);
			}
			// Bewegung zeichnen: Beine schwingen, Reh springt bei der Flucht in Bögen
			t.phase += dt * t.tempo / A.schritt * 6.28;
			const lauf = Math.min(1, t.tempo / A.gehen), galopp = Math.min(1, Math.max(0, (t.tempo - A.gehen * 2) / (A.rennen * 0.5)));
			const s = Math.sin(t.phase), amp = 0.35 * lauf + 0.45 * galopp;
			t.beine[0].rotation.x = s * amp * (galopp ? 1 : 1); t.beine[1].rotation.x = (galopp ? s : -s) * amp;
			t.beine[2].rotation.x = (galopp ? -s : -s) * amp; t.beine[3].rotation.x = (galopp ? -s : s) * amp;
			const hops = A.springt ? galopp * Math.max(0, Math.sin(t.phase * 0.5)) * 0.55 : galopp * Math.abs(s) * 0.06;
			t.g.position.set(t.x, t.y + hops, t.z); t.g.rotation.y = t.dreh; t.g.rotation.x = A.springt ? -Math.cos(t.phase * 0.5) * 0.18 * galopp : 0;
			t.kopfSenk += (kopfSoll - t.kopfSenk) * Math.min(1, dt * 2.5); t.kopf.rotation.x = t.kopfSenk * (t.art === 'reh' ? 1.25 : 0.7);
			if (t.schwanz) t.schwanz.rotation.x = -0.35 + galopp * 0.35 + Math.sin(jetzt * 0.002 + t.phase) * 0.05;
			// Augen leuchten im Licht der Taschenlampe (nachts)
			let leuchten = false;
			if (lampe && dunkel > 0.4 && t.g.visible) {
				const ax = t.x - lampe.position.x, ay = t.y + 0.6 - lampe.position.y, az = t.z - lampe.position.z, l = Math.hypot(ax, ay, az);
				const r = lampe.target.position.clone().sub(lampe.position).normalize();
				leuchten = l < 75 && (ax * r.x + ay * r.y + az * r.z) / l > Math.cos(lampe.angle * 1.1);
			}
			if (t.augen[0].visible !== leuchten) for (const e of t.augen) e.visible = leuchten;
		}
	}
	// zum Prüfen: Liste der Tiere
	liste() { return this.tiere.map(t => ({ art: t.art, x: Math.round(t.x), z: Math.round(t.z), zustand: t.zustand })); }
}
function dreheZu(ist, soll, max) { let d = soll - ist; d = Math.atan2(Math.sin(d), Math.cos(d)); return ist + THREE.MathUtils.clamp(d, -max, max); }
