// Pflanzen wachsen nicht durch Fahrzeuge (Wunsch 28.12.2026: „dann ist das getreide in der ego perspektive im auto drinnen“).
// Die nächsten Fahrzeuge melden ihren Grundriss an alle Pflanzen-Shader (Feld-Schichten, Nahpflanzen, dichter Rasen, Büsche). Innerhalb davon wird
// alles bis unter den Wagenboden weggedrückt. Gilt für jedes Fahrzeug in der Nähe, also auch für die der Mitspieler; nur Grafik, keine Kollision.
import * as THREE from 'three';

const N = 4; // so viele Fahrzeuge höchstens (die nächsten zur Kamera)
export const LOCH = {
	uLochA: { value: Array.from({ length: N }, () => new THREE.Vector4(1e6, 1e6, 0, 0)) }, // Mitte x, z, halbe Länge, halbe Breite
	uLochB: { value: Array.from({ length: N }, () => new THREE.Vector4(0, 1, -1e6, 0)) },  // Fahrtrichtung (sin, cos), Höhe des Wagenbodens
	uLochN: { value: 0 },
};
// GLSL: lochBoden(Ort) = Höhe, bis zu der dort etwas wachsen darf (1e6 = kein Fahrzeug hier); rand = Zugabe in Metern
export const LOCH_GLSL = `
uniform vec4 uLochA[${N}]; uniform vec4 uLochB[${N}]; uniform int uLochN;
float lochBoden(vec2 p, float rand) {
	for (int i = 0; i < ${N}; i++) {
		if (i >= uLochN) break;
		vec2 d = p - uLochA[i].xy; vec2 r = uLochB[i].xy;
		if (abs(dot(d, r)) < uLochA[i].z + rand && abs(d.x * r.y - d.y * r.x) < uLochA[i].w + rand) return uLochB[i].z;
	}
	return 1e6;
}
`;
export function lochAn(sh) { Object.assign(sh.uniforms, LOCH); }

const liste = [];
// einmal je Bild aus main.js, vor dem Zeichnen
export function setzeLoch(fahrzeuge, kam) {
	liste.length = 0;
	for (const a of fahrzeuge) {
		const g = a?.gruppe; if (!g || !g.visible || !a.kasten || a.istMoto) continue;
		const d = (g.position.x - kam.x) ** 2 + (g.position.z - kam.z) ** 2; if (d < 6400) liste.push([d, a]);
	}
	liste.sort((p, q) => p[0] - q[0]);
	const n = LOCH.uLochN.value = Math.min(N, liste.length);
	for (let i = 0; i < n; i++) {
		const a = liste[i][1], g = a.gruppe, r = a.richtung || 0, s = Math.sin(r), c = Math.cos(r), k = a.kasten, rumpf = a.istFlugzeug || a.istHeli;
		LOCH.uLochA.value[i].set(g.position.x + s * (k.vz || 0), g.position.z + c * (k.vz || 0), k.hl, rumpf ? Math.min(k.hb, 0.7) : k.hb);
		LOCH.uLochB.value[i].set(s, c, g.position.y + (rumpf ? 0.35 : -0.25), 0); // Autos: ganz unter den Boden (tiefergelegte liegen fast auf), Flugzeug und Hubschrauber: unter dem Rumpf
	}
}
