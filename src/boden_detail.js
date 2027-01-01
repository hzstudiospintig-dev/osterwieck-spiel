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
//    Reichweite je Stufe: hoch 70 m, mittel 35 m. niedrig/minimal (uDet < 20, seit 31.12.2026): nur die Farben aus der Maske (Wiese, Acker, Feldfrucht), keine Körnung je Material;
//    vorher zeigten sie das rohe Luftbild (Wiesen grau, Äcker rosa).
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
	const t = new THREE.DataTexture(new Uint8Array([0, 0]), 1, 1, THREE.RGFormat); t.needsUpdate = true; t.userData.geteilt = true; return t;
}

// Maske der Kachel t bauen (nach baueWege: t.fgB ist da). K = Kachelkante (250). Rückgabe { maske, richtung } oder null.
// Codes in t.fgB: 1 Asphalt, 2 Kopf, 3 Pflaster, 4 Schotter, 5 Feldweg, 6 Platten, 7 Wiese, 8 Acker, 9 Grasweg (wie fahrzeuge/untergrund.js)
export function* baueMaske(t, K, felder) { // Generator: der Kachelbau verteilt die Arbeit auf mehrere Bilder
	if (!t.fgB) return null;
	const N = 200, FGN = 201, d = new Uint8Array(N * N * 4), x0 = t.i * K, z0 = t.j * K, gv = t.grasV || [0, 0];
	const HART = [0, 255, 200, 230, 0, 0, 220, 0, 0, 0], GRAS = [0, 0, 0, 0, 0, 0, 0, 255, 0, 170], LOSE = [0, 0, 0, 0, 255, 230, 0, 0, 0, 0];
	for (let cz = 0; cz < N; cz++) { if (cz % 25 === 24) yield; for (let cx = 0; cx < N; cx++) {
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
	} }
	// 14.12. (Wunsch: Feldwege wirken aufgeklebt, harter heller Streifen daneben): Gras- und Lose-Kanal 5 × 5 Zellen (≈ 6 m) weich
	// auslaufen lassen, damit Weg- und Wiesenränder nicht als 1,25-m-Treppe enden. Harte Beläge bleiben scharf.
	for (const k of [1, 2]) {
		yield; const q = new Float32Array(N * N), r = new Float32Array(N * N);
		for (let i = 0; i < N * N; i++) q[i] = d[i * 4 + k];
		for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { let s = 0, n = 0; for (let e = -2; e <= 2; e++) { const xx = x + e; if (xx >= 0 && xx < N) { s += q[z * N + xx]; n++; } } r[z * N + x] = s / n; }
		for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { let s = 0, n = 0; for (let e = -2; e <= 2; e++) { const zz = z + e; if (zz >= 0 && zz < N) { s += r[zz * N + x]; n++; } } d[(z * N + x) * 4 + k] = Math.max(d[(z * N + x) * 4 + k] * 0.85, s / n); }
	}
	const maske = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
	maske.magFilter = THREE.LinearFilter; maske.minFilter = THREE.LinearFilter; maske.generateMipmaps = false; maske.needsUpdate = true;
	// Zweiter Kanal: Ortsnähe je 5-m-Zelle = Anteil harter Flächen (Straße, Hof, Pflaster) im Umkreis von rund 35 m. Dort sind Flächen ohne Eintrag in der Maske
	// Höfe und Plätze und behalten ihre Luftbild-Farbe; draußen sind sie Acker (28.12.2026: graue Plätze wurden seit dem 26.12. oliv, z. B. −6068/4688)
	const M = 50, hz = new Float32Array((M + 1) * (M + 1)), r = new Uint8Array(M * M * 2);
	for (let z = 0; z < M; z++) for (let x = 0, su = 0; x < M; x++) {
		let s = 0; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) s += d[((z * 4 + a) * N + x * 4 + b) * 4];
		su += s / 4080; hz[(z + 1) * (M + 1) + x + 1] = hz[z * (M + 1) + x + 1] + su;
	}
	const hatFeld = !!(t.feld && t.feldV);
	for (let z = 0; z < M; z++) for (let x = 0; x < M; x++) {
		const xa = Math.max(0, x - 7), xb = Math.min(M, x + 8), za = Math.max(0, z - 7), zb = Math.min(M, z + 8), S = (q, w) => hz[w * (M + 1) + q];
		const an = (S(xb, zb) - S(xa, zb) - S(xb, za) + S(xa, za)) / ((xb - xa) * (zb - za)), i = z * M + x;
		if (hatFeld) r[i * 2] = (t.feld[i] & 15) * 16 + (t.feld[i] >> 4); // oben Reihenrichtung, unten Frucht
		r[i * 2 + 1] = Math.round(255 * Math.min(1, Math.max(0, (an - 0.05) / 0.08)));
	}
	const richtung = new THREE.DataTexture(r, M, M, THREE.RGFormat); richtung.magFilter = richtung.minFilter = THREE.NearestFilter; richtung.generateMipmaps = false; richtung.needsUpdate = true;
	return { maske, richtung };
}

// Shader-Teil: kommt hinter #include <map_fragment>; c0 = Luftbild-Farbe. Erwartet: vWelt, vMapUv, uDet (Reichweite), uRausch, uMaske, uRicht,
// uOrt (Kachel-Ecke), uFeldV (Versatz des Feld-Rasters), uWinter (0 Sommer … 1 Winter).
// Gemeinsam für Boden (hier) und Feld-Bewuchs (welt_felder.js), damit beide gleich hell bleiben
export const SHADER_HEBE = `
// Optik-Update 15.12.2026: Die Luftbilder tragen eigene Schlagschatten (neben Häusern, unter Bäumen: blauschwarz). Fiel darauf noch der
// Schatten im Spiel, wurde der Boden fast schwarz. Sehr dunkle Bildstellen werden deshalb aufgehellt und entfärbt (nur Rechnung, kein Bildabruf).
vec3 hebeSchatten(vec3 cs) {
	float ls = dot(cs, vec3(0.3, 0.55, 0.15)), du = 1.0 - smoothstep(0.03, 0.26, ls);
	float blau = smoothstep(0.95, 1.25, cs.b / max(max(cs.r, cs.g), 0.004)); // Schlagschatten im Luftbild sind blaustichig: stärker heben und entfärben (26.12.2026)
	float heb = max(1.0, mix(1.0, min((0.15 + 0.05 * blau) / max(ls, 0.014), 4.5), du * (0.85 + 0.12 * blau)));
	return mix(cs, mix(vec3(ls), cs, 0.45 - 0.4 * blau) * vec3(1.07, 1.0, 0.87), max(du * 0.85, blau * 0.8)) * heb;
}
// Acker (26.12.2026): dunkle Felder im Luftbild sind graublau, helle rosa. Dunkle bekommen dasselbe Stroh-Oliv wie der Bestand (welt_felder.js), helle einen erdigen Ton. roh = Luftbild vor dem Aufhellen
vec3 ackerFarbe(vec3 c, vec3 roh) {
	float fr = dot(roh, vec3(0.3333)), l = dot(c, vec3(0.3, 0.55, 0.15)), bunt = smoothstep(1.06, 1.22, c.g / max(max(c.r, c.b), 0.004));
	vec3 dunkel = vec3(0.27, 0.255, 0.12) * (0.62 + 2.2 * l), hell = l * vec3(1.13, 1.0, 0.72);
	return mix(c, mix(mix(c, hell, 0.6), dunkel, smoothstep(0.24, 0.08, fr) * 0.7), 1.0 - 0.7 * bunt * smoothstep(0.08, 0.2, fr));
}
// Farbe je Feldfrucht (28.12.2026, Arten wie in welt_felder.js): rgb = Ton, a = wie stark er das Luftbild ersetzt
vec4 fruchtTon(float art) {
	if (art < 1.5) return vec4(0.0);
	if (art < 2.5) return vec4(0.40, 0.29, 0.085, 0.72);   // Getreide, reif
	if (art < 3.5) return vec4(0.44, 0.37, 0.03, 0.74);     // Raps, blüht gelb
	if (art < 4.5) return vec4(0.085, 0.15, 0.035, 0.85);   // Mais
	if (art < 5.5) return vec4(0.40, 0.31, 0.15, 0.75);     // Stoppel
	if (art < 6.5) return vec4(0.075, 0.145, 0.036, 0.86);  // Zuckerrüben
	if (art < 7.5) return vec4(0.150, 0.098, 0.058, 0.86);  // Erde, gepflügt
	if (art < 8.5) return vec4(0.060, 0.115, 0.040, 0.88);  // Kartoffeln
	return vec4(0.120, 0.180, 0.050, 0.82);                  // junge Saat
}
`;
export const SHADER_KOPF = `
varying vec3 vWelt;
uniform sampler2D uDetail; uniform float uKorn;
uniform sampler2D uRausch, uMaske, uRicht; uniform float uDet, uWinter, uHatRicht; uniform vec2 uOrt, uFeldV;
${SHADER_HEBE}`;
export const SHADER_KORN = `#include <map_fragment>
float dist = distance(vWelt, cameraPosition), eigen = 0.0; vec3 rohB; // eigen: Anteil Fruchtfarbe (dort nicht am Luftbild nachschärfen)
{
	vec3 cg = diffuseColor.rgb; rohB = cg;
	// grünes Luftbild: etwas gedeckter, im Winter oliv-bräunlicher (die Bilder sind im Sommer geflogen)
	float gr = smoothstep(1.02, 1.18, cg.g / max(max(cg.r, cg.b), 0.004));
	float lu = dot(cg, vec3(0.3, 0.55, 0.15));
	vec3 nat = mix(vec3(lu), cg, 0.9) * vec3(1.0 + 0.05 * uWinter, 1.0 - 0.02 * uWinter, 1.0 - 0.1 * uWinter);
	diffuseColor.rgb = mix(cg, nat, gr * (0.6 + 0.4 * uWinter));
	diffuseColor.rgb = hebeSchatten(diffuseColor.rgb);
}
if (uDet > 0.0) { // Wiese (Maske): Farbe aus der Helligkeit neu mischen, damit Rasen im Luftbild-Schatten nicht grau oder blau bleibt (26.12.2026); gilt bis in die Ferne
	vec4 mw = texture2D(uMaske, (vWelt.xz - uOrt) / 250.0), nw = texture2D(uRausch, vWelt.xz * 0.097 + 0.67);
	// Was im Luftbild klar rot (Tartanbahn, Ziegelplatz) oder neutral grau und hell ist (Asphalt, Schotter, Solarmodule), ist weder Wiese noch Acker und behält seine Farbe (28.12.2026)
	float ort = texture2D(uRicht, (vWelt.xz + (nw.rg - 0.5) * 9.0 - uOrt - uFeldV) / 250.0).g, rotB = smoothstep(1.35, 1.75, rohB.r / max(max(rohB.g, rohB.b), 0.004)), hellB = dot(rohB, vec3(0.3333));
	float grauB = smoothstep(0.93, 1.02, rohB.b / max(rohB.r, 0.004)) * (1.0 - smoothstep(1.03, 1.10, rohB.g / max(max(rohB.r, rohB.b), 0.004))) * mix(smoothstep(0.26, 0.38, hellB), smoothstep(0.12, 0.18, hellB), ort), bleibt = 1.0 - max(rotB, grauB);
	float wm = bleibt * smoothstep(0.35, 0.9, mw.g) * (1.0 - smoothstep(0.2, 0.6, mw.r)) * (1.0 - mw.a), lw = clamp(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)), 0.085, 0.25);
	vec3 wiese = lw * mix(vec3(0.92, 1.18, 0.4), vec3(1.1, 1.08, 0.48), clamp(nw.r * 0.7 + 0.3 * uWinter, 0.0, 1.0)) * (0.94 + 0.3 * nw.g);
	diffuseColor.rgb = mix(diffuseColor.rgb, mix(wiese, diffuseColor.rgb, 0.25), wm);
	diffuseColor.rgb = mix(diffuseColor.rgb, ackerFarbe(diffuseColor.rgb, rohB), max(smoothstep(0.3, 0.8, mw.a), 0.75 * (1.0 - clamp(mw.g + mw.b, 0.0, 1.0)) * (1.0 - ort) * bleibt) * (1.0 - mw.r));
	if (uHatRicht > 0.5 && dist < 2600.0) { // Feldfrucht: weit weg deckt ihr Ton den Boden, nah schaut zwischen den Reihen Erde durch; der Rand der 5-m-Zellen wird verwackelt
		vec4 nf = texture2D(uRausch, vWelt.xz * 0.21);
		// Art mit dem größten Gewicht aus den vier nächsten Zellen: Feldränder laufen schräg und weich statt in 5-m-Treppen (28.12.2026)
		vec2 zp = (vWelt.xz + (nf.rg - 0.5) * 2.5 - uOrt - uFeldV) / 5.0 - 0.5, zi = floor(zp), zf = zp - zi; vec2 zo = (zi + 0.5) / 50.0;
		float fa; if (uDet < 20.0) fa = mod(floor(texture2D(uRicht, zp / 50.0 + 0.01).r * 255.0 + 0.5), 16.0); else {
		vec4 a4 = mod(floor(vec4(texture2D(uRicht, zo).r, texture2D(uRicht, zo + vec2(0.02, 0.0)).r, texture2D(uRicht, zo + vec2(0.0, 0.02)).r, texture2D(uRicht, zo + vec2(0.02)).r) * 255.0 + 0.5), 16.0);
		vec4 g4 = vec4((1.0 - zf.x) * (1.0 - zf.y), zf.x * (1.0 - zf.y), (1.0 - zf.x) * zf.y, zf.x * zf.y), w4 = vec4(dot(g4, vec4(equal(a4, a4.xxxx))), dot(g4, vec4(equal(a4, a4.yyyy))), dot(g4, vec4(equal(a4, a4.zzzz))), dot(g4, vec4(equal(a4, a4.wwww))));
		float gm = max(max(w4.x, w4.y), max(w4.z, w4.w)); fa = w4.x >= gm ? a4.x : w4.y >= gm ? a4.y : w4.z >= gm ? a4.z : a4.w; }
		vec4 ft = fruchtTon(fa);
		if (ft.a > 0.0) {
			float weit = smoothstep(uDet * 0.5, uDet * 2.0, dist), rel = 1.0;
			if ((fa > 5.5 && fa < 6.5) || fa > 7.5) ft.rgb = mix(vec3(0.150, 0.098, 0.058), ft.rgb, 0.12 + 0.88 * weit);
			#ifdef USE_MAP
			rel = clamp(dot(rohB, vec3(0.3333)) / (dot(textureLod(map, vMapUv, 5.0).rgb, vec3(0.3333)) + 0.004), 0.6, 1.5);
			#endif
			diffuseColor.rgb = mix(diffuseColor.rgb, ft.rgb * rel * (0.88 + 0.24 * nw.g), eigen = ft.a * smoothstep(0.35, 0.7, mw.a));
		}
	}
}
float detNah = uDet > 20.0 ? 1.0 - smoothstep(uDet * 0.35, uDet, dist) : 0.0;
float kornNah = uDet > 20.0 || uKorn < 1.0 ? 0.0 : 1.0 - smoothstep(uKorn * 0.3, uKorn, dist);
if (detNah > 0.0) {
	vec3 c0 = diffuseColor.rgb;
	// leicht nachschärfen: Luftbild minus sein Mittel aus vier Nachbarpunkten (ca. 0,25 m)
	vec3 mi = c0;
#ifdef USE_MAP
	float e = 0.0011;
	mi = 0.25 * (texture2D(map, vMapUv + vec2(e, 0.0)).rgb + texture2D(map, vMapUv - vec2(e, 0.0)).rgb + texture2D(map, vMapUv + vec2(0.0, e)).rgb + texture2D(map, vMapUv - vec2(0.0, e)).rgb);
	mi = hebeSchatten(mi); // wie c0 aufgehellt, sonst schärft die Differenz zu stark
#endif
	c0 = max(c0 + (c0 - mix(c0, mi, 0.9)) * 1.1 * detNah * (1.0 - min(1.0, eigen * 1.4)), 0.0);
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
	float rc = floor(texture2D(uRicht, (p - uOrt - uFeldV) / 250.0).r * 255.0 + 0.5), ang = floor(rc / 16.0) * 0.19635, pflug = abs(mod(rc, 16.0) - 7.0) < 0.5 ? 1.0 : 0.0; // 16 Richtungen zu 11,25°; untere Hälfte = Frucht
	ang = uHatRicht > 0.5 ? ang : n3.b * 6.283;
	float u = dot(p, vec2(-sin(ang), cos(ang)));
	f += wA * ((sin(u * 8.378 + n3.r * 2.5) * 0.5) * (0.2 + 0.45 * pflug) + (n1.g - 0.5) * (0.55 + 0.35 * pflug) + (n2.r - 0.5) * 0.45);
	// ohne Maske-Eintrag: Fels/Kalk (hell und blass, oder steil) mit Schichtung; sonst Erde mit Brocken
	float fels = clamp(smoothstep(0.38, 0.6, lum) * (1.0 - smoothstep(0.1, 0.3, sat)) + smoothstep(0.35, 0.7, hang), 0.0, 1.0);
	float schicht = sin(vWelt.y * 11.0 + n3.r * 4.0) * 0.5;
	f += rest * mix((n1.g - 0.5) * 0.6 + (n2.r - 0.5) * 0.5 + (n1.r - 0.5) * 0.3, (n1.g - 0.5) * 0.8 + (n2.b - 0.5) * 0.7 + schicht * 0.28 * hang + smoothstep(0.8, 0.95, n1.b) * 0.3 - (n2.a > 0.97 ? 0.3 : 0.0), fels);
	// Kalk und Fels etwas aufhellen/entsättigen, Erde leicht wärmer (nur dort, wo kein Gras)
	vec3 col = c0 * (1.0 + f * 0.9 * detNah);
	// Höfe und Vorplätze der Osterwiecker Altstadt: kleines Natursteinpflaster statt glatter grauer Fläche (Straßenbild; 26.12.2026)
	float alt = max(wH, rest) * (1.0 - smoothstep(330.0, 430.0, distance(p, vec2(-150.0, -300.0)))) * (1.0 - smoothstep(12.0, 34.0, dist));
	if (alt > 0.01) {
		vec2 q = p / 0.15 + (n3.bg - 0.5) * 1.6 + (n2.bg - 0.5) * 0.35; q.x += 0.5 * mod(floor(q.y), 2.0); vec2 zq = floor(q), c = abs(fract(q) - 0.5);
		float hs = fract(sin(dot(zq, vec2(12.9898, 78.233))) * 43758.5453), stein = 1.0 - smoothstep(0.33, 0.47, max(c.x, c.y) + (n2.b - 0.5) * 0.1), l0 = dot(col, vec3(0.3, 0.55, 0.15));
		vec3 pf = l0 * mix(vec3(0.62, 0.56, 0.46), mix(vec3(1.02, 0.98, 0.9), vec3(1.12, 1.0, 0.84), hs) * (0.86 + 0.34 * hs), stein); col = mix(col, pf, alt);
	}
	col = mix(col, col * vec3(1.05, 1.0, 0.9), wH * detNah); { float lr = dot(col, vec3(0.3, 0.55, 0.15)); col = mix(col, lr * vec3(1.08, 1.0, 0.84), rest * 0.65 * detNah); } // Beton und Höfe nicht bläulich oder rosa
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
