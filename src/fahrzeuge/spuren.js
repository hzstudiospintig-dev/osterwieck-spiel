// Reifenspuren und Drift-Rauch für alle Autos zusammen. Günstig gehalten: ein Gitter für alle Spuren (Ringpuffer,
// die älteste Spur wird überschrieben) und eine Punktwolke für den Rauch. Das sind zwei Zeichenaufrufe.
import * as THREE from 'three';

const STUECKE = 480;   // so viele Spurstücke bleiben liegen (je ca. 0,3–1 m)
const WOLKEN = 56;     // so viele Rauchwolken gleichzeitig
const BREIT = 0.11;    // halbe Breite einer Spur (m)

export class Spuren {
	constructor(scene) {
		// Spuren: je Stück ein Viereck (2 Dreiecke) flach auf der Straße
		this.ort = new Float32Array(STUECKE * 18);
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(this.ort, 3).setUsage(THREE.DynamicDrawUsage));
		this.spur = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0b0b0c, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
		this.spur.frustumCulled = false; this.spur.renderOrder = 1; this.spur.userData.keinSchatten = true;
		this.naechstes = 0;
		scene.add(this.spur);

		// Rauch: weiche Punkte, die aufsteigen und verblassen (Farbe mit Deckkraft je Punkt)
		this.rOrt = new Float32Array(WOLKEN * 3); this.rFarbe = new Float32Array(WOLKEN * 4);
		this.rLeben = new Float32Array(WOLKEN); this.rZug = new Float32Array(WOLKEN * 3);
		const c = document.createElement('canvas'); c.width = c.height = 64;
		const x = c.getContext('2d'), v = x.createRadialGradient(32, 32, 2, 32, 32, 32);
		v.addColorStop(0, 'rgba(255,255,255,0.9)'); v.addColorStop(0.5, 'rgba(255,255,255,0.35)'); v.addColorStop(1, 'rgba(255,255,255,0)');
		x.fillStyle = v; x.fillRect(0, 0, 64, 64);
		const rg = new THREE.BufferGeometry();
		rg.setAttribute('position', new THREE.BufferAttribute(this.rOrt, 3).setUsage(THREE.DynamicDrawUsage));
		rg.setAttribute('color', new THREE.BufferAttribute(this.rFarbe, 4).setUsage(THREE.DynamicDrawUsage));
		this.qualm = new THREE.Points(rg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 2.6, sizeAttenuation: true, transparent: true, depthWrite: false, vertexColors: true }));
		this.qualm.frustumCulled = false; this.qualm.renderOrder = 3; this.qualm.visible = false;
		this.rNaechste = 0; this.rAktiv = 0; this.rTakt = 0;
		scene.add(this.qualm);
	}

	// Verlängert die Spur eines Rads von der letzten Stelle (alt, kann null sein) bis p. Gibt die neue „letzte Stelle“ zurück.
	strecke(alt, p) {
		if (!alt) return { x: p.x, y: p.y, z: p.z };
		const dx = p.x - alt.x, dz = p.z - alt.z, l = Math.hypot(dx, dz);
		if (l < 0.3) return alt;                      // erst ab 30 cm ein neues Stück
		if (l < 4) {                                   // größere Sprünge (Netz-Ruckler, Umsetzen) nicht verbinden
			const qx = -dz / l * BREIT, qz = dx / l * BREIT, o = this.ort, i = this.naechstes * 18;
			const e = [alt.x - qx, alt.y, alt.z - qz, alt.x + qx, alt.y, alt.z + qz, p.x + qx, p.y, p.z + qz, p.x - qx, p.y, p.z - qz];
			let k = i;
			for (const j of [0, 1, 2, 0, 2, 3]) { o[k++] = e[j * 3]; o[k++] = e[j * 3 + 1]; o[k++] = e[j * 3 + 2]; }
			this.naechstes = (this.naechstes + 1) % STUECKE;
			this.spur.geometry.attributes.position.needsUpdate = true;
		}
		alt.x = p.x; alt.y = p.y; alt.z = p.z;
		return alt;
	}

	// Eine Rauchwolke am Rad (nicht jedes Bild: der Takt begrenzt die Menge)
	rauch(p, staerke) {
		if (this.rTakt > 0) return;
		this.rTakt = 0.035;
		const i = this.rNaechste; this.rNaechste = (i + 1) % WOLKEN;
		this.rOrt[i * 3] = p.x; this.rOrt[i * 3 + 1] = p.y + 0.25; this.rOrt[i * 3 + 2] = p.z;
		this.rZug[i * 3] = (Math.random() - 0.5) * 1.2; this.rZug[i * 3 + 1] = 0.7 + Math.random() * 0.6; this.rZug[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
		this.rLeben[i] = 1; this.rFarbe[i * 4 + 3] = 0.3 * staerke;
		this.rFarbe[i * 4] = this.rFarbe[i * 4 + 1] = this.rFarbe[i * 4 + 2] = 0.86;
	}

	// Einmal pro Bild: Rauch steigt auf und verblasst
	update(dt) {
		this.rTakt -= dt;
		let aktiv = 0;
		for (let i = 0; i < WOLKEN; i++) {
			if (this.rLeben[i] <= 0) continue;
			this.rLeben[i] -= dt / 1.1;
			for (let k = 0; k < 3; k++) this.rOrt[i * 3 + k] += this.rZug[i * 3 + k] * dt;
			this.rFarbe[i * 4 + 3] = this.rLeben[i] > 0 ? this.rFarbe[i * 4 + 3] * Math.max(0, 1 - dt * 1.6) : 0;
			aktiv++;
		}
		if (aktiv || this.rAktiv) { this.qualm.geometry.attributes.position.needsUpdate = true; this.qualm.geometry.attributes.color.needsUpdate = true; }
		this.rAktiv = aktiv; this.qualm.visible = aktiv > 0;
	}
}
