// Aral-Halle: was man sich im Café holen kann. Der Gegenstand liegt in der rechten Hand; alle paar Sekunden trinkt oder beißt die Figur von selbst.
import * as THREE from 'three';
import { rechteHand, becherHand } from '../talwiese/pose.js';

// schluck = so oft wird getrunken bzw. abgebissen, bis es leer ist. Die Reihenfolge ist die Kennung im Netz: nur hinten anfügen.
export const WAREN = [
	{ holen: 'Kaffee holen', dank: 'Bitte schön, ein Kaffee.', leer: 'Kaffee ausgetrunken.', schluck: 8 },
	{ holen: 'Bockwurst holen', dank: 'Guten Appetit!', leer: 'Aufgegessen.', schluck: 6 },
	{ holen: 'Limo nehmen', dank: 'Kalte Limo.', leer: 'Dose leer.', schluck: 7 },
	{ holen: 'Muffin holen', dank: 'Guten Appetit!', leer: 'Aufgegessen.', schluck: 4 },
];
const M = {}, G = {};
const mat = f => M[f] || (M[f] = new THREE.MeshStandardMaterial({ color: f, roughness: 0.6 }));
const zyl = (r0, r1, h, n = 14) => { const k = [r0, r1, h].join(); return G[k] || (G[k] = new THREE.CylinderGeometry(r1, r0, h, n)); };

// aufrecht stehend, Griffpunkt = 0, Blick der Figur = +Z
export function baueGegenstand(typ) {
	const g = new THREE.Group(), t = (geo, f, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat(f)); m.position.set(0, y, z); m.userData.keinSchatten = true; g.add(m); return m; };
	const liegt = m => { m.rotation.x = Math.PI / 2; return m; };
	if (typ === 0) { t(zyl(0.031, 0.041, 0.11), 0xf4f2ec, 0.02); t(zyl(0.0345, 0.0395, 0.05), 0x8a5a34, 0.022); t(zyl(0.043, 0.041, 0.012), 0x22262a, 0.08); }
	else if (typ === 1) { liegt(t(zyl(0.027, 0.027, 0.13, 10), 0xd9a55c, 0, 0.02)).scale.set(1.15, 1, 0.8); liegt(t(zyl(0.0145, 0.0145, 0.19, 10), 0xa8482c, 0.016, 0.02)); liegt(t(zyl(0.004, 0.004, 0.13, 6), 0xe2b21c, 0.032, 0.02)); }
	else if (typ === 2) { t(zyl(0.031, 0.031, 0.1), 0x1f6fc4, 0.02); t(zyl(0.031, 0.025, 0.012), 0xc9cdd2, 0.076); t(zyl(0.0314, 0.0314, 0.03), 0xf08a1c, 0.02); }
	else { t(zyl(0.024, 0.034, 0.045), 0xe8d9bd); t(G.kugel || (G.kugel = new THREE.SphereGeometry(0.041, 12, 8)), 0x5a3320, 0.026).scale.y = 0.75; }
	g.scale.setScalar(1.15); return g;
}

const q = new THREE.Quaternion(), p = new THREE.Quaternion(), kipp = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
// z = 0 vor der Brust … 1 am Mund; versteckt = im Auto, im Boot …
export function halteGegenstand(g, f, z, versteckt) {
	g.visible = !versteckt; if (versteckt) return;
	const h = rechteHand(f); if (g.parent !== h) h.add(g);
	becherHand(g, f, z * 0.9); // Armhaltung wie beim Joint, der Becher steht aber aufrecht und kippt am Mund
	f.gruppe.getWorldQuaternion(q); h.getWorldQuaternion(p);
	g.quaternion.copy(p.invert()).multiply(q).multiply(kipp.setFromAxisAngle(X, -0.75 * z));
}
// Arme nach dem Wegwerfen wieder in Ruhe (im Fahrzeug bestimmt das Auto die Haltung)
export function handFrei(f) {
	if (!f || f.gruppe.userData.platz) return;
	for (const a of f.gelenke?.arme || []) { a.schulter.rotation.y = 0; a.schulter.rotation.z = a.seite * 0.07; a.ellbogen.rotation.y = a.ellbogen.rotation.z = 0; }
}
