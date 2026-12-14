// Fallstein: kleine Helfer für alle Teile (fester Zufall, gemalte Texturen, Kisten, Gitter aus Dreiecken mit Eckfarben).
import * as THREE from 'three';

// fester Zufall (immer dieselbe Folge je Startwert, damit alle Mitspieler dieselbe Welt sehen)
export function zufall(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// gemalte Textur: male(x, breite, hoehe) zeichnet auf eine Leinwand
export function bild(b, h, male, wdh = null) {
	const c = document.createElement('canvas'); c.width = b; c.height = h; male(c.getContext('2d'), b, h);
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
	if (wdh) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(wdh[0], wdh[1]); }
	return t;
}
// Bretter: waagerechte Bohlen mit Maserung und dunklen Fugen
export function bretterBild(grund = '#5a3f2c', reihen = 4, wdh = [1, 1]) {
	return bild(256, 256, (x, b, h) => {
		const r = zufall(7);
		x.fillStyle = grund; x.fillRect(0, 0, b, h);
		for (let i = 0; i < reihen; i++) {
			const y = i * h / reihen;
			x.fillStyle = `rgba(${r() < 0.5 ? '255,220,170' : '0,0,0'},${0.04 + r() * 0.1})`; x.fillRect(0, y, b, h / reihen);
			for (let k = 0; k < 26; k++) { x.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.07})`; x.fillRect(r() * b, y + r() * h / reihen, 30 + r() * 120, 1 + r() * 1.5); }
			x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, y, b, 3);
		}
	}, wdh);
}

const STOFFE = new Map();
// einfarbiger Stoff, je Farbe nur einmal angelegt
export function stoff(farbe, rau = 0.9, mehr = null) {
	const k = farbe + ':' + rau + ':' + (mehr ? JSON.stringify(mehr) : '');
	if (!STOFFE.has(k)) STOFFE.set(k, new THREE.MeshStandardMaterial({ color: farbe, roughness: rau, ...mehr }));
	return STOFFE.get(k);
}
export function kiste(b, h, t, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), mat); m.position.set(x, y, z); return m; }
export function walze(r0, r1, h, mat, x = 0, y = 0, z = 0, seiten = 10) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seiten), mat); m.position.set(x, y, z); return m; }
// Stab zwischen zwei Punkten (Seil, Strebe, Ast)
export function stab(a, b, r, mat, seiten = 6) {
	const d = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), seiten), mat);
	m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
}
export function schatten(o, wirft = true, bekommt = true) { o.traverse(m => { if (m.isMesh) { m.castShadow = wirft; m.receiveShadow = bekommt; } }); return o; }

// Sammelt Dreiecke mit Eckfarben zu einem Gitter (für Pflanzen, Felsen)
export class Sammler {
	constructor() { this.p = []; this.f = []; }
	ecke(x, y, z, c) { this.p.push(x, y, z); this.f.push(c.r, c.g, c.b); }
	drei(a, ca, b, cb, c, cc) { this.ecke(a[0], a[1], a[2], ca); this.ecke(b[0], b[1], b[2], cb); this.ecke(c[0], c[1], c[2], cc); }
	// nachOben = alle Flächen zeigen fürs Licht nach oben (dünne Blätter wären sonst je nach Lage zufällig hell oder dunkel)
	geo(nachOben = true) {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.f, 3));
		if (nachOben) { const n = new Float32Array(this.p.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); } else g.computeVertexNormals();
		return g;
	}
}
// Klumpen: verbeulte Kugel mit Eckfarben (Busch, Stein, Fels). farbe(x, y, z) → THREE.Color
export function klumpen(stufe, beule, saat, farbe, flach = 1) {
	const g = new THREE.IcosahedronGeometry(1, stufe), p = g.attributes.position, f = new Float32Array(p.count * 3);
	for (let i = 0; i < p.count; i++) {
		const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
		const n = 1 + beule * (Math.sin(x * 3.1 + saat) * Math.sin(y * 2.7 + saat * 1.7) + 0.6 * Math.sin(z * 4.3 - x * 2.2 + saat * 0.6));
		p.setXYZ(i, x * n, y * n * flach, z * n);
		const c = farbe(x * n, y * n * flach, z * n); f[i * 3] = c.r; f[i * 3 + 1] = c.g; f[i * 3 + 2] = c.b;
	}
	g.setAttribute('color', new THREE.BufferAttribute(f, 3)); g.computeVertexNormals(); return g;
}
// Viele gleiche Teile mit einem Zeichenaufruf: punkte = [{ x, y, z, s (Größe), r (Drehung), sy (Höhe, sonst s), farbe (optional) }]
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _o = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), OBEN = new THREE.Vector3(0, 1, 0);
export function viele(geo, mat, punkte, wirft = false) {
	const m = new THREE.InstancedMesh(geo, mat, Math.max(1, punkte.length));
	punkte.forEach((p, i) => {
		_m.compose(_o.set(p.x, p.y, p.z), _q.setFromAxisAngle(OBEN, p.r || 0), _s.set(p.s ?? 1, p.sy ?? p.s ?? 1, p.s ?? 1)); m.setMatrixAt(i, _m);
		if (p.farbe !== undefined) m.setColorAt(i, _c.set(p.farbe));
	});
	m.count = punkte.length; m.castShadow = wirft; m.receiveShadow = true; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
	m.computeBoundingSphere(); return m;
}
