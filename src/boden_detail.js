// Boden und Pflanzenfarben (seit 08.12.2026): gedeckte Naturgrüns, Jahreszeit, Materialdetails auf dem Luftbild.
//
// 1) saison() / natur(): ein Grünton aus den Daten (Luftbild-Raster, Farbtabellen) wird mit der Jahreszeit
//    gedämpft und Richtung Oliv gezogen. Sommer = kräftigeres, aber immer noch gedecktes Grün; Dezember = oliv-bräunlich.
// 2) Materialmaske je Kachel: aus dem Untergrund-Raster der Kachel (Belag je 1,25 m), dem Gras-Raster, dem „fest“-Raster und
//    dem Bewuchs-Raster der Felder entsteht beim Bauen eine kleine Textur (200 × 200 RGBA, ca. 160 kB, nur auf mittel/hoch):
//    R = harter Belag (Asphalt, Pflaster, Platten, Kopfstein, Hof) · G = Gras · B = loser Belag (Schotter, Feldweg) · A = Acker.
//    Dazu ein Richtungsbild der Ackerreihen (50 × 50, 1 Byte). Nichts davon wird vorberechnet oder gespeichert.
// 3) Der Boden-Shader (welt_amt.js, baueBoden) nimmt die Farbe weiter aus dem Luftbild und moduliert nur die Helligkeit mit
//    Detail je Material (Körnung, Gräser, Kies, Ackerfurchen, Fels/Kalk nach Farbe und Hangneigung) und schärft das Bild leicht nach.
//    Reichweite je Stufe: hoch 70 m, mittel 35 m, niedrig/minimal gar nicht (dort bleibt die alte Körnung).
import * as THREE from 'three';

// Tag im Jahr aus ?datum= (wie tageszeit.js: 24.12.2026 oder 2026-12-24) oder der Uhr
export function saison() {
	let d = new Date();
	const p = new URLSearchParams(location.search).get('datum');
	if (p) { const a = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(p), b = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(p); if (a) d = new Date(+a[1], +a[2] - 1, +a[3]); else if (b) d = new Date(+b[3], +b[2] - 1, +b[1]); }
	const tag = (d - new Date(d.getFullYear(), 0, 0)) / 864e5;
	return 0.5 - 0.5 * Math.cos(2 * Math.PI * (tag - 15) / 365); // 0 = Mitte Januar, 1 = Mitte Juli
}
export const SAISON = saison();
// Laubfarbe, Nadelfarbe usw.: 0 (Winter) … 1 (Sommer) → 0,35 … 1
export const GRUEN = 0.35 + 0.65 * SAISON;

// Farbe (Werte 0…1, Bildschirm-Farbraum) gedämpft: weniger Sättigung, im Winter oliv-bräunlicher. Rückgabe [r, g, b].
export function natur(r, g, b, s = GRUEN) {
	const l = r * 0.3 + g * 0.55 + b * 0.15, k = 0.66 + 0.18 * s, w = 1 - s;
	return [Math.min(1, (l + (r - l) * k) * (1 + 0.07 * w)), Math.min(1, (l + (g - l) * k) * (1 - 0.01 * w)), Math.min(1, (l + (b - l) * k) * (1 - 0.12 * w))];
}

// Rauschbild (256², kachelbar): vier unabhängige Kanäle, weich + grob gemischt
export function rauschTextur() {
	const G = 256, d = new Uint8Array(G * G * 4);
	let s = 12345; const z = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
	for (let k = 0; k < 4; k++) {
		const feine = new Float32Array(G * G), stuetz = new Float32Array(32 * 32);
		for (let i = 0; i < stuetz.length; i++) stuetz[i] = z();
		for (let i = 0; i < G * G; i++) feine[i] = z();
		for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
			// grobes Rauschen aus 32 × 32 Stützwerten (bikubisch geglättet) und feines Rauschen gemischt
			const fx = x / 8, fy = y / 8, a = Math.floor(fx), c = Math.floor(fy), u = fx - a, v = fy - c, gu = u * u * (3 - 2 * u), gv = v * v * (3 - 2 * v);
			const q = (p, r) => stuetz[(r & 31) * 32 + (p & 31)];
			const grob = (q(a, c) * (1 - gu) + q(a + 1, c) * gu) * (1 - gv) + (q(a, c + 1) * (1 - gu) + q(a + 1, c + 1) * gu) * gv;
			let w = k === 0 ? feine[y * G + x] : k === 1 ? 0.5 * feine[y * G + x] + 0.5 * grob : k === 2 ? 0.25 * feine[y * G + x] + 0.75 * grob : feine[y * G + x] * feine[y * G + x];
			d[(y * G + x) * 4 + k] = Math.max(0, Math.min(255, w * 255));
		}
	}
	const t = new THREE.DataTexture(d, G, G, THREE.RGBAFormat);
	t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
	t.userData.geteilt = true;
	return t;
}
// 1 × 1 Platzhalter (Stufen ohne Detail, solange die Maske fehlt)
export function leerMaske() {
	const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; t.userData.geteilt = true; return t;
}
export function leerRichtung() {
	const t = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); t.needsUpdate = true; t.userData.geteilt = true; return t;
}

// Maske der Kachel t bauen (nach baueWege: t.fgB ist da). K = Kachelkante (250). Rückgabe { maske, richtung } oder null.
// Codes in t.fgB: 1 Asphalt, 2 Kopf, 3 Pflaster, 4 Schotter, 5 Feldweg, 6 Platten, 7 Wiese, 8 Acker, 9 Grasweg (wie fahrzeuge/untergrund.js)
export function baueMaske(t, K, felder) {
	if (!t.fgB) return null;
	const N = 200, FGN = 201, d = new Uint8Array(N * N * 4), x0 = t.i * K, z0 = t.j * K, gv = t.grasV || [0, 0];
	const HART = [0, 255, 200, 230, 0, 0, 220, 0, 0, 0], GRAS = [0, 0, 0, 0, 0, 0, 0, 255, 0, 170], LOSE = [0, 0, 0, 0, 255, 230, 0, 0, 0, 0];
	for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) {
		const o = (cz * N + cx) * 4, b = t.fgB[cz * FGN + cx], x = (cx + 0.5) * 1.25, z = (cz + 0.5) * 1.25;
		let h = HART[b] || 0, g = GRAS[b] || 0, l = LOSE[b] || 0, a = b === 8 ? 255 : 0;
		if (!b) {
			const art = felder ? felder.artBei(t, x0 + x, z0 + z) : 0;
			if (art >= 2) a = 255;
			else if (art === 1) g = 255;
			else if (t.gras) {
				const sp = Math.floor((x - gv[0]) / 2), ze = Math.floor((z - gv[1]) / 2), ok = sp >= 0 && ze >= 0 && sp < 125 && ze < 125;
				if (ok && t.gras[ze * 125 + sp]) g = 255;
				else if (ok && t.fest && (t.fest[(ze * 125 + sp) >> 3] >> (7 - ((ze * 125 + sp) & 7))) & 1) h = 255;
			}
		}
		d[o] = h; d[o + 1] = g; d[o + 2] = l; d[o + 3] = a;
	}
	// 14.12. (Ole: Feldwege wirken aufgeklebt, harter heller Streifen daneben): Gras- und Lose-Kanal 5 × 5 Zellen (≈ 6 m) weich
	// auslaufen lassen, damit Weg- und Wiesenränder nicht als 1,25-m-Treppe enden. Harte Beläge bleiben scharf.
	for (const k of [1, 2]) {
		const q = new Float32Array(N * N), r = new Float32Array(N * N);
		for (let i = 0; i < N * N; i++) q[i] = d[i * 4 + k];
		for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { let s = 0, n = 0; for (let e = -2; e <= 2; e++) { const xx = x + e; if (xx >= 0 && xx < N) { s += q[z * N + xx]; n++; } } r[z * N + x] = s / n; }
		for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { let s = 0, n = 0; for (let e = -2; e <= 2; e++) { const zz = z + e; if (zz >= 0 && zz < N) { s += r[zz * N + x]; n++; } } d[(z * N + x) * 4 + k] = Math.max(d[(z * N + x) * 4 + k] * 0.85, s / n); }
	}
	const maske = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
	maske.magFilter = THREE.LinearFilter; maske.minFilter = THREE.LinearFilter; maske.generateMipmaps = false; maske.needsUpdate = true;
	let richtung = null;
	if (t.feld && t.feldV) {
		const r = new Uint8Array(2500); for (let i = 0; i < 2500; i++) r[i] = (t.feld[i] & 15) * 16 + 8;
		richtung = new THREE.DataTexture(r, 50, 50, THREE.RedFormat); richtung.magFilter = richtung.minFilter = THREE.NearestFilter; richtung.generateMipmaps = false; richtung.needsUpdate = true;
	}
	return { maske, richtung };
}

// Shader-Teil: kommt hinter #include <map_fragment>; c0 = Luftbild-Farbe. Erwartet: vWelt, vMapUv, uDet (Reichweite), uRausch, uMaske, uRicht,
// uOrt (Kachel-Ecke), uFeldV (Versatz des Feld-Rasters), uWinter (0 Sommer … 1 Winter).
// Gemeinsam für Boden (hier) und Feld-Bewuchs (welt_felder.js), damit beide gleich hell bleiben
export const SHADER_HEBE = `
// Optik-Update 15.12.2026: Die Luftbilder tragen eigene Schlagschatten (neben Häusern, unter Bäumen: blauschwarz). Fiel darauf noch der
// Schatten im Spiel, wurde der Boden fast schwarz. Sehr dunkle Bildstellen werden deshalb aufgehellt und entfärbt (nur Rechnung, kein Bildabruf).
vec3 hebeSchatten(vec3 cs) {
	float ls = dot(cs, vec3(0.3, 0.55, 0.15)), du = 1.0 - smoothstep(0.02, 0.22, ls);
	float heb = max(1.0, mix(1.0, min(0.13 / max(ls, 0.012), 4.0), du * 0.85));
	return mix(cs, mix(vec3(ls), cs, 0.45) * vec3(1.06, 1.0, 0.88), du * 0.8) * heb;
}
`;
export const SHADER_KOPF = `
varying vec3 vWelt;
uniform sampler2D uDetail; uniform float uKorn;
uniform sampler2D uRausch, uMaske, uRicht; uniform float uDet, uWinter, uHatRicht; uniform vec2 uOrt, uFeldV;
${SHADER_HEBE}`;
export const SHADER_KORN = `#include <map_fragment>
float dist = distance(vWelt, cameraPosition);
{
	vec3 cg = diffuseColor.rgb;
	// grünes Luftbild: etwas gedeckter, im Winter oliv-bräunlicher (die Bilder sind im Sommer geflogen)
	float gr = smoothstep(1.02, 1.18, cg.g / max(max(cg.r, cg.b), 0.004));
	float lu = dot(cg, vec3(0.3, 0.55, 0.15));
	vec3 nat = mix(vec3(lu), cg, 0.9) * vec3(1.0 + 0.05 * uWinter, 1.0 - 0.02 * uWinter, 1.0 - 0.1 * uWinter);
	diffuseColor.rgb = mix(cg, nat, gr * (0.6 + 0.4 * uWinter));
	diffuseColor.rgb = hebeSchatten(diffuseColor.rgb);
}
float detNah = uDet > 0.0 ? 1.0 - smoothstep(uDet * 0.35, uDet, dist) : 0.0;
float kornNah = uDet > 0.0 ? 0.0 : 1.0 - smoothstep(uKorn * 0.3, uKorn, dist);
if (detNah > 0.0) {
	vec3 c0 = diffuseColor.rgb;
	// leicht nachschärfen: Luftbild minus sein Mittel aus vier Nachbarpunkten (ca. 0,25 m)
	vec3 mi = c0;
#ifdef USE_MAP
	float e = 0.0011;
	mi = 0.25 * (texture2D(map, vMapUv + vec2(e, 0.0)).rgb + texture2D(map, vMapUv - vec2(e, 0.0)).rgb + texture2D(map, vMapUv + vec2(0.0, e)).rgb + texture2D(map, vMapUv - vec2(0.0, e)).rgb);
	mi = hebeSchatten(mi); // wie c0 aufgehellt, sonst schärft die Differenz zu stark
#endif
	c0 = max(c0 + (c0 - mix(c0, mi, 0.9)) * 1.1 * detNah, 0.0);
	vec2 p = vWelt.xz;
	vec4 n1 = texture2D(uRausch, p * 1.9), n2 = texture2D(uRausch, p * 0.43 + 0.31), n3 = texture2D(uRausch, p * 0.097 + 0.67);
	vec4 m = texture2D(uMaske, (p - uOrt) / 250.0);
	float lum = dot(c0, vec3(0.3, 0.55, 0.15)), mx = max(max(c0.r, c0.g), c0.b), sat = (mx - min(min(c0.r, c0.g), c0.b)) / max(mx, 0.01);
	vec3 nrm = normalize(cross(dFdx(vWelt), dFdy(vWelt)));
	float hang = 1.0 - abs(nrm.y);
	float grn = smoothstep(1.02, 1.15, c0.g / max(max(c0.r, c0.b), 0.004));
	// Gewichte der Materialien: Maske (Belag, Gras, lose, Acker); Rest nach Farbe (grün = Gras)
	float wH = m.r, wG = max(m.g, grn * (1.0 - m.r) * (1.0 - m.b)), wL = m.b, wA = m.a;
	float rest = clamp(1.0 - max(max(wH, wG), max(wL, wA)), 0.0, 1.0);
	float f = 0.0;
	// hart (Asphalt, Platten, Hof): feine Körnung, helle Splitter, flache Flecken
	f += wH * ((n1.r - 0.5) * 0.5 + (n1.g - 0.5) * 0.28 + step(0.94, n1.b) * 0.35 + (n3.r - 0.5) * 0.3 - step(0.985, n2.a) * 0.4);
	// Gras: Halmkörnung, Büschel, größere Flecken
	f += wG * ((n1.r - 0.5) * 0.5 + (n2.g - 0.5) * 0.55 + (n3.g - 0.5) * 0.4 + (n1.b - 0.2) * 0.15);
	// lose (Schotter, Feldweg): Kiesel hell, Zwischenräume dunkel, Fahrspuren-Schimmer fehlt bewusst (Weg-Mesh hat eigene Spuren)
	f += wL * ((n1.g - 0.5) * 0.7 + smoothstep(0.72, 0.9, n1.b) * 0.45 - 0.12 + (n2.r - 0.5) * 0.4);
	// Acker: Furchen längs der Reihen (Richtung aus dem Bewuchs-Raster), Schollen
	float ang = texture2D(uRicht, (p - uOrt - uFeldV) / 250.0).r * 255.0 / 16.0 * 0.19635; // 16 Richtungen zu 11,25°
	ang = uHatRicht > 0.5 ? ang : n3.b * 6.283;
	float u = dot(p, vec2(-sin(ang), cos(ang)));
	f += wA * ((sin(u * 8.378 + n3.r * 2.5) * 0.5) * 0.2 + (n1.g - 0.5) * 0.55 + (n2.r - 0.5) * 0.45);
	// ohne Maske-Eintrag: Fels/Kalk (hell und blass, oder steil) mit Schichtung; sonst Erde mit Brocken
	float fels = clamp(smoothstep(0.38, 0.6, lum) * (1.0 - smoothstep(0.1, 0.3, sat)) + smoothstep(0.35, 0.7, hang), 0.0, 1.0);
	float schicht = sin(vWelt.y * 11.0 + n3.r * 4.0) * 0.5;
	f += rest * mix((n1.g - 0.5) * 0.6 + (n2.r - 0.5) * 0.5 + (n1.r - 0.5) * 0.3, (n1.g - 0.5) * 0.8 + (n2.b - 0.5) * 0.7 + schicht * 0.28 * hang + smoothstep(0.8, 0.95, n1.b) * 0.3 - (n2.a > 0.97 ? 0.3 : 0.0), fels);
	// Kalk und Fels etwas aufhellen/entsättigen, Erde leicht wärmer (nur dort, wo kein Gras)
	vec3 col = c0 * (1.0 + f * 0.9 * detNah);
	col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))) * vec3(1.03, 1.0, 0.94), rest * fels * 0.25 * detNah);
	diffuseColor.rgb = col;
} else if (kornNah > 0.0) {
	vec3 c0 = diffuseColor.rgb;
	float gruen = smoothstep(1.03, 1.2, c0.g / max(max(c0.r, c0.b), 0.004));
	vec3 d1 = texture2D(uDetail, vWelt.xz * 0.47).rgb;
	vec3 d2 = texture2D(uDetail, vWelt.zx * 0.123 + 0.37).rgb;
	float f = mix(d1.g * 0.6 + d2.g * 0.4, d1.r * 0.62 + d2.r * 0.38, gruen) - 0.5;
	diffuseColor.rgb = c0 * (1.0 + f * mix(1.5, 1.9, gruen) * kornNah);
}`;
