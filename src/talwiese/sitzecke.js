// Talwiese: Sitzecke am Nordost-Ufer – zwei Bänke im rechten Winkel (eine parallel zum Teich, eine quer, kleine Lücke dazwischen),
// dazwischen die Feuerstelle, dazu ein Holzstapel. Bänke funktionieren wie die übrigen Bänke (E: hinsetzen, main.js „Hinsetzen“).
import * as THREE from 'three';
import * as M from './modelle.js';
import { dreheY } from './talwiese.js';

export class Sitzecke {
	constructor(T) {
		this.T = T; const d = T.d;
		const g = this.gruppe = new THREE.Group(); g.name = 'sitzecke'; T.gruppe.add(g);
		this.sitze = [];
		for (const b of d.baenke) {
			const bank = M.baueBank(); bank.gruppe.position.set(b.x, b.y, b.z); bank.gruppe.rotation.y = b.r; g.add(bank.gruppe);
			for (const q of [-0.56, 0, 0.56]) { const [ox, oz] = dreheY(b.r, q, 0); this.sitze.push({ x: b.x + ox, y: b.y + 0.46, z: b.z + oz, richtung: b.r, art: 'bank' }); }
			const oben = b.y + 0.95;
			T.blocker.push({ x: b.x, z: b.z, r: b.r, hx: 0.95, hz: 0.27, obj: { sitz: 'bank', oben, f: [], box: [b.x - 1, b.z - 1, b.x + 1, b.z + 1] } });
		}
		const f = d.feuer;
		this.feuer = M.baueFeuerstelle(1);
		this.feuer.gruppe.position.set(f.x, f.y, f.z); g.add(this.feuer.gruppe);
		this.feuerOrt = new THREE.Vector3(f.x, f.y + 0.6, f.z);
		this.lichtOrt = this.feuer.lichtPunkt.clone().add(this.feuer.gruppe.position);
		T.blocker.push({ x: f.x, z: f.z, r: 0.55 });
		// Holzstapel hinter der quer stehenden Bank (gespaltene Scheite)
		const holz = new THREE.Group(), rinde = new THREE.MeshStandardMaterial({ color: 0x6b5038, roughness: 0.95 }), schnitt = new THREE.MeshStandardMaterial({ color: 0xc9a77a, roughness: 0.9 });
		const scheit = new THREE.CylinderGeometry(0.07, 0.08, 0.55, 7);
		const mats = [rinde, schnitt, schnitt];
		for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++) {
			const m = new THREE.Mesh(scheit, mats); m.rotation.z = Math.PI / 2; m.position.set(0, 0.08 + r * 0.14, (i - (5 - r) / 2) * 0.16); m.rotation.x = Math.random() * 3; m.castShadow = true; holz.add(m);
		}
		const [hx, hz] = dreheY(d.baenke[1].r, -0.2, -1.1);
		holz.position.set(d.baenke[1].x + hx, d.baenke[1].y, d.baenke[1].z + hz); holz.rotation.y = d.baenke[1].r + Math.PI / 2; g.add(holz);
		this.flacker = 0;
	}
	update(dt, jetzt, nah) {
		if (!nah) return;
		const t = this.T.zeit;
		this.feuer.update(t, dt, 1);
		const nacht = this.T.dunkel();
		this.flacker += (Math.random() - 0.5) * dt * 14; this.flacker *= 0.9;
		this.T.licht.push({ p: this.lichtOrt, farbe: 0xff8636, staerke: (nacht ? 22 : 7) * (1 + 0.18 * Math.sin(t * 13.1) * Math.sin(t * 7.3) + this.flacker * 0.2), weit: nacht ? 16 : 9 });
	}
}
