// Maulwurfsalarm: gemeinsames Material und Geometrie-Baukasten für Halle und Wichtel.
// Die Halle liegt 300 m unter der Welt und wird ganz ohne die Lichter der Welt gezeichnet: Jede Fläche trägt ihre Farbe an den Ecken,
// das Material rechnet daraus eine einfache Beleuchtung nach Flächenrichtung und – der Kern des Spiels – die SICHT: Ab einer Entfernung
// (SICHT.weit) versinkt alles im Schwarz. Fällt das Licht aus (Sabotage), schrumpft sie für die Kumpel auf wenige Meter, nur der Kegel der
// Grubenlampe reicht in Blickrichtung etwas weiter. Ein Zeichenaufruf je Bauteil, keine Schatten, keine Texturen außer den Schildern:
// läuft so auch auf Handys.
import * as THREE from 'three';

export const EBENE = 1; // eigene Zeichen-Ebene: In der Halle sieht die Kamera nur diese Ebene (die ganze Welt oben wird dann gar nicht gezeichnet)

// gemeinsame Werte aller Materialien (ein Objekt je Wert, alle Materialien zeigen darauf)
export const SICHT = { weit: { value: 26 }, lampe: { value: 0 }, ton: { value: new THREE.Color(1, 1, 1) }, ursprung: { value: new THREE.Vector3() } };

const VS = `
varying vec3 vFarbe; varying vec3 vSicht; varying vec3 vWelt; varying vec3 vRicht; varying vec2 vBild;
void main() {
	vFarbe = color; vBild = uv;
	vec4 w = modelMatrix * vec4(position, 1.0);
	vWelt = w.xyz; vRicht = normalize(mat3(modelMatrix) * normal);
	vec4 mv = viewMatrix * w; vSicht = mv.xyz;
	gl_Position = projectionMatrix * mv;
}`;
const FS = `
uniform float uWeit; uniform float uLampe; uniform vec3 uTon; uniform vec3 uUrsprung; uniform float uDeck; uniform float uHell;
#ifdef MIT_BILD
uniform sampler2D uBild;
#endif
varying vec3 vFarbe; varying vec3 vSicht; varying vec3 vWelt; varying vec3 vRicht; varying vec2 vBild;
void main() {
	vec3 c = vFarbe; vec3 n = normalize(vRicht);
	#ifdef MIT_BILD
	vec4 t = texture2D(uBild, vBild); if (t.a < 0.4) discard; c *= t.rgb;
	#endif
	#ifdef MUSTER
	vec3 p = vWelt - uUrsprung;
	if (n.y > 0.5) { vec2 f = abs(fract(p.xz * 0.5) - 0.5); c *= 1.0 - 0.2 * smoothstep(0.475, 0.5, max(f.x, f.y)); }        // Bodenplatten 2 × 2 m
	else if (n.y > -0.5) { c *= 0.72 + 0.28 * smoothstep(0.0, 0.28, p.y); float q = abs(fract((abs(n.x) > 0.5 ? p.z : p.x) * 0.5) - 0.5); c *= 1.0 - 0.1 * smoothstep(0.48, 0.5, q); } // Wand: Sockel, Plattenstöße
	#endif
	float licht = mix(0.78 + 0.22 * n.y + 0.08 * n.x + 0.05 * n.z, 1.0, uHell);
	float d = length(vSicht);
	float s = 1.0 - smoothstep(uWeit * 0.5, uWeit, d);
	float kegel = smoothstep(0.86, 0.98, dot(normalize(vSicht), vec3(0.0, 0.0, -1.0)));
	s = max(s, uLampe * kegel * 0.75 * (1.0 - smoothstep(uWeit * 0.8, uWeit * 2.2, d)));
	gl_FragColor = vec4(c * licht * mix(s, 1.0, uHell) * uTon, uDeck);
	#include <colorspace_fragment>
}`;

// muster = Bodenplatten/Wandsockel aus der Lage (nur Halle) · bild = Textur (Schilder) · deck < 1 = durchscheinend (Geister)
// hell = 1: ohne Sichtgrenze und Schattierung (Vorschaubilder der Kostüme)
export function baueStoff({ muster = false, bild = null, deck = 1, hell = 0, beidseitig = false } = {}) {
	const m = new THREE.ShaderMaterial({
		vertexShader: VS, fragmentShader: FS, vertexColors: true, fog: false, toneMapped: false,
		transparent: deck < 1, depthWrite: deck >= 1, side: beidseitig ? THREE.DoubleSide : THREE.FrontSide,
		defines: { ...(muster ? { MUSTER: 1 } : null), ...(bild ? { MIT_BILD: 1 } : null) },
		uniforms: { uWeit: SICHT.weit, uLampe: SICHT.lampe, uTon: SICHT.ton, uUrsprung: SICHT.ursprung, uDeck: { value: deck }, uHell: { value: hell }, ...(bild ? { uBild: { value: bild } } : null) },
	});
	return m;
}

// Geometrie-Sammler: fügt Körper mit je einer Farbe zu EINER Geometrie zusammen (Ort, Richtung, Eckfarbe, Bildlage)
const hilfM = new THREE.Matrix4(), hilfN = new THREE.Matrix3(), hilfV = new THREE.Vector3(), hilfF = new THREE.Color();
export class Bau {
	constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; }
	// eine fertige three-Geometrie einfügen: m = Matrix4 (oder null), farbe = Hex
	fuege(geo, m, farbe) {
		const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, Nn = g.attributes.normal, U = g.attributes.uv;
		hilfF.setHex(farbe); if (m) hilfN.getNormalMatrix(m);
		for (let i = 0; i < P.count; i++) {
			hilfV.fromBufferAttribute(P, i); if (m) hilfV.applyMatrix4(m); this.p.push(hilfV.x, hilfV.y, hilfV.z);
			hilfV.fromBufferAttribute(Nn, i); if (m) hilfV.applyMatrix3(hilfN).normalize(); this.n.push(hilfV.x, hilfV.y, hilfV.z);
			this.c.push(hilfF.r, hilfF.g, hilfF.b); this.uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
		}
		if (g !== geo) g.dispose();
		return this;
	}
	// Körper an Ort (x, y, z) mit Drehung (rx, ry, rz; erst kippen, dann um die Hochachse drehen) und Maßstab (sx, sy, sz)
	teil(geo, farbe, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
		hilfM.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
		return this.fuege(geo, hilfM, farbe);
	}
	// Viereck aus vier Ecken (gegen den Uhrzeigersinn von vorn gesehen), Richtung n; uv = [u0, v0, u1, v1] für Schilder
	viereck(a, b, c, d, n, farbe, uv = null) {
		hilfF.setHex(farbe);
		const e = [a, b, c, a, c, d], t = uv ? [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] : null;
		for (let i = 0; i < 6; i++) { this.p.push(e[i][0], e[i][1], e[i][2]); this.n.push(n[0], n[1], n[2]); this.c.push(hilfF.r, hilfF.g, hilfF.b); this.uv.push(t ? t[i][0] : 0, t ? t[i][1] : 0); }
		return this;
	}
	// Quader von (x0, y0, z0) bis (x1, y1, z1); ohne = Seiten, die wegbleiben ('u' unten, 'o' oben)
	kasten(x0, y0, z0, x1, y1, z1, farbe, ohne = 'u') {
		if (!ohne.includes('o')) this.viereck([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], farbe);
		if (!ohne.includes('u')) this.viereck([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], farbe);
		this.viereck([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], farbe);
		this.viereck([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], farbe);
		this.viereck([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], farbe);
		this.viereck([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], farbe);
		return this;
	}
	get dreiecke() { return this.p.length / 9; }
	fertig() {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
		g.computeBoundingSphere();
		return g;
	}
	netz(stoff) { const m = new THREE.Mesh(this.fertig(), stoff); m.layers.set(EBENE); return m; }
}
// Farbe heller (f > 0) oder dunkler (f < 0) machen; Rückgabe Hex
export function toene(hex, f) { const c = new THREE.Color(hex); if (f > 0) c.lerp(new THREE.Color(0xffffff), f); else c.multiplyScalar(1 + f); return c.getHex(); }
