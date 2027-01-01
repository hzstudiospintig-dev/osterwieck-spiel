// Windpark Dardesheim (Druiberg) und alle Windräder der neuen Orte (Großauftrag 14.12.2026, Paket C): echte Standorte aus OpenStreetMap
// (power=generator, generator:source=wind), Höhen aus dem Oberflächenmodell/Typenschild, sich drehende Rotoren, rote Nachtbefeuerung,
// Kranstellflächen am Turmfuß. Daten: daten/stadt/windpark.json (werkzeug/windpark_erzeuge.py).
//
// Sparsam gebaut: je Bauteil EIN InstancedMesh für alle Anlagen (Turm grün/weiß, Gondel, Rotor mit drei Blättern + Nabe), also fünf Zeichenaufrufe
// für den ganzen Park, zusammen weit unter 10.000 Dreiecke. Pro Bild werden nur die Rotor-Matrizen der Anlagen in Sichtweite neu gesetzt
// (auf minimal/niedrig nur jedes zweite Bild). Nachts blinken rote Lichter (Gleichtaktfeuer, 1 s an / 1 s aus) als Leuchtpunkte (ein Zeichenaufruf).
// Kollision: Der Turmfuß ist ein Achteck in welt.zellen (wie bei den Details), gebunden an die Kachel, damit er mit ihr wieder verschwindet.
//
// Einhängen in src/welt_amt.js:
//   import { Windpark } from './welt_windpark.js';
//   Welt.lade():           this.windpark = new Windpark(this); await this.windpark.lade();
//   Welt.update():         this.windpark?.update(kam);
//   baueSchritt() default: this.windpark?.baueKachel(t);
import * as THREE from 'three';

const WIND_VON = 247.5 * Math.PI / 180;            // Wind aus Westsüdwest (Kompasswinkel in Radiant): alle Rotoren schauen dorthin
const GIER = Math.atan2(Math.cos(WIND_VON), Math.sin(WIND_VON));   // Drehung um die senkrechte Achse: Blickrichtung +x dreht nach (sin B, −cos B) in (x, z)
// Sichtweite je Stufe in Metern (Rotor-Bewegung und Licht); die Türme selbst bleiben bis zum Horizont (Nebel/Kamera-Ferne begrenzen)
const WEITE = { minimal: 2600, niedrig: 3400, mittel: 4500, hoch: 6500, ultra: 9000 };
const SCHRITT = { minimal: 2, niedrig: 2, mittel: 1, hoch: 1, ultra: 1 };   // Rotor-Matrizen alle n Bilder

// Vorlage Blatt: Schnitte (Abstand r vom Zentrum 0…1, Sehnenlänge, Dicke, Verwindung in Grad, Farbe). Doppelte r = harte Farbkante (rot-weiß-rot an der Spitze).
const ROT = [0.86, 0.12, 0.1], WEISS = [0.95, 0.96, 0.97];
const SCHNITTE = [
	[0.045, 0.040, 0.040, 22, WEISS], [0.11, 0.075, 0.034, 16, WEISS], [0.22, 0.086, 0.022, 10, WEISS], [0.5, 0.062, 0.014, 4, WEISS], [0.8, 0.038, 0.009, 1, WEISS],
	[0.82, 0.036, 0.009, 1, ROT], [0.88, 0.032, 0.008, 0.5, ROT], [0.88, 0.032, 0.008, 0.5, WEISS], [0.94, 0.024, 0.006, 0, WEISS], [0.94, 0.024, 0.006, 0, ROT], [1.0, 0.008, 0.003, 0, ROT],
];

// Eine Rotorfläche (Nabe + 3 Blätter) im Einheitsmaß: Drehachse = +x, Blätter in der y-z-Ebene, Radius 1.
function baueRotor() {
	const pos = [], farbe = [], idx = [];
	const blatt = (winkel) => {
		const c = Math.cos(winkel), s = Math.sin(winkel), basis = pos.length / 3;
		SCHNITTE.forEach(([r, sehne, dicke, verw, f]) => {
			const v = verw * Math.PI / 180, cv = Math.cos(v), sv = Math.sin(v);
			// Raute: Vorderkante, Saugseite, Hinterkante, Druckseite (in der Blattebene: x = Sehne, y = Spannweite, z = Dicke; Verwindung dreht um die Spannachse)
			const q = [[-sehne * 0.3, 0], [0, dicke * 0.5], [sehne * 0.7, 0], [0, -dicke * 0.5]];
			for (const [a, b] of q) {
				const x = a * cv - b * sv, z = a * sv + b * cv;           // Verwindung
				const y = r;
				// Drehung um die Achse x (Blatt k): y/z
				pos.push(x, y * c - z * s, y * s + z * c); farbe.push(...f);
			}
		});
		for (let k = 0; k < SCHNITTE.length - 1; k++) for (let e = 0; e < 4; e++) {
			const a = basis + k * 4 + e, b = basis + k * 4 + (e + 1) % 4, a2 = a + 4, b2 = b + 4;
			idx.push(a, b, a2, b, b2, a2);
		}
	};
	for (let k = 0; k < 3; k++) blatt(k * Math.PI * 2 / 3);
	// Nabe: gestreckte Kugel (Spinner) vor der Blattebene
	const kugel = new THREE.SphereGeometry(1, 10, 8);
	const kp = kugel.attributes.position, basis = pos.length / 3;
	for (let i = 0; i < kp.count; i++) { pos.push(kp.getX(i) * 0.075 + 0.015, kp.getY(i) * 0.045, kp.getZ(i) * 0.045); farbe.push(...WEISS); }
	const ki = kugel.index.array; for (let i = 0; i < ki.length; i++) idx.push(basis + ki[i]);
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(farbe, 3)); g.setIndex(idx);
	g.computeVertexNormals();
	return g;
}

// Turm im Einheitsmaß: Fuß bei y = 0, Höhe 1, Fußradius 1, Kopfradius 0,58; grün = Farbverlauf Grün → Weiß im unteren Drittel (Enercon), sonst hellgrau/weiß
function baueTurm(gruen) {
	const g = new THREE.CylinderGeometry(0.58, 1, 1, 14, 6, false).translate(0, 0.5, 0);
	const p = g.attributes.position, f = new Float32Array(p.count * 3);
	for (let i = 0; i < p.count; i++) {
		const y = p.getY(i), t = Math.min(1, y / 0.34);
		const w = [0.93, 0.94, 0.95], gr = [0.34, 0.5, 0.3];
		for (let k = 0; k < 3; k++) f[i * 3 + k] = gruen ? gr[k] + (w[k] - gr[k]) * t * t * (3 - 2 * t) : w[k] * (0.97 + 0.03 * t);
	}
	g.setAttribute('color', new THREE.BufferAttribute(f, 3));
	return g;
}

export class Windpark {
	constructor(welt) {
		this.welt = welt; this.daten = null; this.liste = []; this.zeit = 0; this.bild = 0; this.nacht = false;
		this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.e = new THREE.Euler();
		this.kachelnMit = new Set(); this.gebaut = new Set();
	}

	async lade() {
		try {
			const a = await fetch('daten/stadt/windpark.json');
			if (!a.ok) return;
			this.daten = await a.json();
		} catch (e) { console.warn('Windpark', e); return; }
		const L = this.liste = (this.daten.anlagen || []).map((a, i) => ({ ...a, i, y: NaN, phase: (i * 2.399963) % (Math.PI * 2), gier: GIER + ((i * 7) % 11 - 5) * 0.012 }));
		if (!L.length) return;
		const K = this.welt.K;
		for (const a of L) this.kachelnMit.add(Math.floor(a.x / K) + ',' + Math.floor(a.z / K));
		const n = L.length;
		const hell = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
		const rotorStoff = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05, side: THREE.DoubleSide });
		hell.userData.geteilt = rotorStoff.userData.geteilt = true;
		const gruenL = L.filter(a => a.gruen), weissL = L.filter(a => !a.gruen);
		this.turmGruen = new THREE.InstancedMesh(baueTurm(true), hell, Math.max(1, gruenL.length));
		this.turmWeiss = new THREE.InstancedMesh(baueTurm(false), hell, Math.max(1, weissL.length));
		this.turmGruen.count = gruenL.length; this.turmWeiss.count = weissL.length;
		gruenL.forEach((a, k) => { a.slotTurm = k; a.turmNetz = this.turmGruen; }); weissL.forEach((a, k) => { a.slotTurm = k; a.turmNetz = this.turmWeiss; });
		const gondelG = new THREE.SphereGeometry(1, 12, 8);
		const weissStoff = new THREE.MeshStandardMaterial({ color: 0xeceff1, roughness: 0.5, metalness: 0.05 });
		weissStoff.userData.geteilt = true;
		this.gondel = new THREE.InstancedMesh(gondelG, weissStoff, n);
		this.rotor = new THREE.InstancedMesh(baueRotor(), rotorStoff, n);
		this.alle = [this.turmGruen, this.turmWeiss, this.gondel, this.rotor];
		for (const m of this.alle) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = false; m.castShadow = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
		// Leuchtpunkte für die rote Nachtbefeuerung
		const pos = new Float32Array(n * 3);
		const bild = document.createElement('canvas'); bild.width = bild.height = 32;
		const c = bild.getContext('2d'), gr = c.createRadialGradient(16, 16, 0, 16, 16, 16);
		gr.addColorStop(0, 'rgba(205,58,42,1)'); gr.addColorStop(0.3, 'rgba(165,24,14,0.8)'); gr.addColorStop(1, 'rgba(140,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, 32, 32); // 28.12.2026 (Wunsch: „etwas zu hell und prägnant“): gedecktes Rot ohne weißen Kern
		const tex = new THREE.CanvasTexture(bild); tex.userData.geteilt = true;
		const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
		this.licht = new THREE.Points(geo, new THREE.PointsMaterial({ map: tex, color: 0xffffff, size: 6, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
		this.licht.frustumCulled = false; this.licht.visible = false; this.licht.renderOrder = 5;
		this.gruppe = new THREE.Group(); this.gruppe.name = 'windpark';
		for (const m of this.alle) this.gruppe.add(m);
		this.gruppe.add(this.licht);
		this.welt.scene.add(this.gruppe);
		this.setzeFeste();
	}

	// Turm, Gondel und Lichtpunkt stehen fest (ändern sich nur, wenn die Kachel unter der Anlage gebaut wird und die Höhe genauer ist)
	setzeFeste() {
		const w = this.welt, p = this.licht.geometry.attributes.position;
		for (const a of this.liste) {
			if (!Number.isFinite(a.y)) a.y = w.hoehe(a.x, a.z);
			this.setzeTurm(a);
			p.setXYZ(a.i, a.x, a.y + a.nab + a.gh * 0.55 + 1.5, a.z);
		}
		p.needsUpdate = true;
		for (const m of [this.turmGruen, this.turmWeiss, this.gondel]) m.instanceMatrix.needsUpdate = true;
	}

	setzeTurm(a) {
		const m = this.m, rb = a.rb, nab = a.nab;
		m.compose(this.v.set(a.x, a.y - 0.8, a.z), this.q.identity(), this.s.set(rb, nab + 0.8, rb));
		a.turmNetz.setMatrixAt(a.slotTurm, m);
		// Gondel: gestreckte Kugel (Länge ≈ 0,15 Rotor-Durchmesser, in Blickrichtung), Mitte etwas vor der Turmachse
		const L = a.gl, B = a.gh;
		this.q.setFromEuler(this.e.set(0, a.gier, 0));
		this.v.set(a.x + Math.cos(a.gier) * L * 0.12, a.y + nab + B * 0.1, a.z - Math.sin(a.gier) * L * 0.12);
		m.compose(this.v, this.q, this.s.set(L * 0.5, B * 0.5, B * 0.5));
		this.gondel.setMatrixAt(a.i, m);
	}

	// Rotor einer Anlage: Mitte vor der Gondel, dreht um die Blickachse
	setzeRotor(a, winkel) {
		const R = a.d / 2, L = a.gl;
		const vx = Math.cos(a.gier), vz = -Math.sin(a.gier);
		this.q.setFromEuler(this.e.set(winkel, a.gier, 0, 'YXZ'));
		this.v.set(a.x + vx * (L * 0.5 + R * 0.04), a.y + a.nab + a.gh * 0.1, a.z + vz * (L * 0.5 + R * 0.04));
		this.rotor.setMatrixAt(a.i, this.m.compose(this.v, this.q, this.s.set(R, R, R)));
	}

	// Pro Bild: Rotoren drehen (nur die in Sichtweite), nachts blinken
	update(kam) {
		if (!this.daten || !this.rotor || !kam) return;
		const w = this.welt, stufe = w.letzteStufe?.name || 'hoch', weite = WEITE[stufe] || 4500, nu = performance.now() / 1000;
		this.bild++;
		const an = (w.S?.laterne?.emissiveIntensity || 0) > 1.0;     // dunkel genug für die Befeuerung
		if (an !== this.nacht) { this.nacht = an; this.licht.visible = an; }
		if (an) { const s = 0.5 + 0.5 * Math.sin(nu * Math.PI); this.licht.material.opacity = 0.7 * Math.min(1, Math.max(0, (s - 0.3) / 0.35)); } // weiches An- und Abschwellen, höchstens 70 % Deckkraft (vorher hart 0/1)
		if (this.bild % (SCHRITT[stufe] || 1)) return;
		const w2 = weite * weite;
		for (const a of this.liste) {
			const dx = a.x - kam.x, dz = a.z - kam.z;
			if (dx * dx + dz * dz > w2) { if (!a.steht) { this.setzeRotor(a, a.phase); a.steht = true; } continue; }   // zu weit: Rotor bleibt stehen (nicht neu setzen)
			a.steht = false;
			this.setzeRotor(a, a.phase + nu * a.rps * Math.PI * 2);
		}
		this.rotor.instanceMatrix.needsUpdate = true;
	}

	// Kachel gebaut: genaue Höhe der Anlagen darin, Sperrfläche am Turmfuß, Kranstellfläche am Boden
	baueKachel(t) {
		if (!this.liste.length || !this.kachelnMit.has(t.i + ',' + t.j)) return;
		const w = this.welt, K = w.K;
		let neu = false;
		for (const a of this.liste) {
			if (Math.floor(a.x / K) !== t.i || Math.floor(a.z / K) !== t.j) continue;
			const y = w.hoehe(a.x, a.z);
			if (Number.isFinite(y) && Math.abs(y - a.y) > 0.05) { a.y = y; neu = true; this.setzeTurm(a); this.licht.geometry.attributes.position.setXYZ(a.i, a.x, a.y + a.nab + a.gh * 0.55 + 1.5, a.z); }
			const r = a.rb + 0.35, ring = [];
			for (let k = 0; k < 8; k++) ring.push(a.x + Math.cos(k / 8 * Math.PI * 2) * r, a.z + Math.sin(k / 8 * Math.PI * 2) * r);
			const box = [a.x - r, a.z - r, a.x + r, a.z + r];
			const eintrag = { f: [ring], box, oben: a.nab + 6, kachel: t.nr, detail: true };
			for (let cx = Math.floor((box[0] - 2) / 20); cx <= Math.floor((box[2] + 2) / 20); cx++) for (let cz = Math.floor((box[1] - 2) / 20); cz <= Math.floor((box[3] + 2) / 20); cz++) {
				const k = cx + ',' + cz; if (!w.zellen.has(k)) w.zellen.set(k, []); w.zellen.get(k).push(eintrag); t.zellen.add(k);
			}
		}
		if (neu) {
			for (const m of [this.turmGruen, this.turmWeiss, this.gondel]) m.instanceMatrix.needsUpdate = true;
			this.licht.geometry.attributes.position.needsUpdate = true;
		}
	}
}
