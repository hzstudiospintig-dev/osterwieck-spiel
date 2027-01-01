// Bewuchs auf den Feldern in 3D: Getreide, Raps, Mais, Stoppeln und Wiese als "Fell" über dem Luftbild.
// Was wo wächst und in welche Richtung die Reihen laufen, hat werkzeug/baue_stadt.py aus dem Luftbild und OSM gelesen
// (bewuchs_raster) und je Kachel abgelegt: Feld "feld" = 50 × 50 Felder zu 5 m, erst 2500 Bytes (Art · 16 +
// Reihenrichtung in 16 Schritten zu 11,25°), dahinter 2500 Farben zu 16 Bit (hier nicht mehr gebraucht).
//
// So wird gezeichnet (Schichten, englisch "shell texturing"): Über jeder Kachel liegt die Feldfläche mehrfach
// übereinander – jede Schicht ein Stück höher. Ein Halm-Muster entscheidet je Bildpunkt, ob dort in dieser Höhe noch ein
// Halm steht; sonst bleibt die Schicht durchsichtig. Die Farbe kommt aus dem Luftbild (unten dunkler, Spitzen heller).
// Wo das Luftbild deutlich von seiner Umgebung abweicht (Fahrgassen, kahle Stellen), wächst nichts – die Treckerspuren
// bleiben als Lücken sichtbar. Mit der Entfernung wird der Bestand stufenlos flacher und dünner, bis nur noch das
// Luftbild übrig ist: kein Umkreis, keine Kante. Je Kachel EIN Zeichenaufruf (alle Schichten zusammen).
import * as THREE from 'three';
import { B as BEL } from './fahrzeuge/untergrund.js';
import { sperrtIn } from './talwiese/sperre.js'; // Sportplätze (welt_sportplatz.js): dort kein Feld-Fell, nur Rasen
import { LOCH_GLSL, lochAn } from './fahrzeugloch.js'; // kein Getreide im Innenraum (28.12.2026)
import { SHADER_HEBE } from './boden_detail.js'; // Optik-Update 15.12.2026: dunkle Luftbild-Stellen wie beim Boden aufhellen

const FEST = [BEL.ASPHALT, BEL.KOPF, BEL.PFLASTER]; // Beläge mit Seitenstreifen
const FELD = 5, N = 50; // Kantenlänge eines Felds in Metern, Felder je Kachelkante
// Je Qualitätsstufe: R = bis dahin (Meter) reicht der Bewuchs, n = Zahl der Schichten.
const STUFE = { minimal: { R: 50, n: 2 }, niedrig: { R: 80, n: 3 }, mittel: { R: 130, n: 8 }, hoch: { R: 230, n: 16 }, ultra: { R: 400, n: 16 } }; // 08.12.2026 größer (vorher 45 / 110 / 180)
// Wuchshöhe je Art in Metern (Nummern wie in baue_stadt.py: 1 Wiese, 2 Getreide, 3 Raps, 4 Mais, 5 Stoppel; seit 28.12.2026 dazu aus daten/strasse/feldfrucht.json,
// werkzeug/feldfrucht_erzeuge.py: 6 Zuckerrüben, 7 Erde (gepflügt, kein Bewuchs), 8 Kartoffeln auf Dämmen, 9 junge Saat)
const HOCH = [0, 0.2, 0.75, 1.2, 2.0, 0.15, 0.42, 0, 0.5, 0.17];
// fester Zufallswert 0…1 aus ganzen Zahlen
function streu(a, b, k) { const s = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); }

// Halm-Muster (kachelbar, 128 × 128): Rot = wie hoch der Halm an dieser Stelle wird (Büschel mit Spitze in der Mitte,
// dazwischen niedriger Unterwuchs), Grün = weiche Flecken (größere Unterschiede im Bestand), Blau = Helligkeit je Büschel
function halmBild() {
	const G = 128, d = new Uint8Array(G * G * 4), r = new Float32Array(G * G), b = new Float32Array(G * G).fill(0.5);
	for (let i = 0; i < G * G; i++) r[i] = 0.16 + streu(i % G, (i / G) | 0, 1) * 0.12;
	for (let n = 0; n < 620; n++) {
		const mx = streu(n, 1, 2) * G, my = streu(n, 2, 2) * G, rad = 1.8 + streu(n, 3, 2) * 2.6, gipfel = 0.66 + streu(n, 4, 2) * 0.34, hell = streu(n, 5, 2);
		for (let y = Math.floor(my - rad); y <= my + rad; y++) for (let x = Math.floor(mx - rad); x <= mx + rad; x++) {
			const a = Math.hypot(x + 0.5 - mx, y + 0.5 - my) / rad;
			if (a >= 1) continue;
			const o = ((y + G) % G) * G + (x + G) % G, w = gipfel * (1 - a * a);
			if (w > r[o]) { r[o] = w; b[o] = hell; }
		}
	}
	const fleck = (x, y) => { // weiches Rauschen aus 8 × 8 Stützwerten
		const fx = x / 16, fy = y / 16, a = Math.floor(fx), c = Math.floor(fy), u = fx - a, v = fy - c, s = (p, q) => streu(p % 8, q % 8, 3);
		const g = t => t * t * (3 - 2 * t);
		return (s(a, c) * (1 - g(u)) + s(a + 1, c) * g(u)) * (1 - g(v)) + (s(a, c + 1) * (1 - g(u)) + s(a + 1, c + 1) * g(u)) * g(v);
	};
	for (let i = 0; i < G * G; i++) { d[i * 4] = r[i] * 255; d[i * 4 + 1] = fleck(i % G, (i / G) | 0) * 255; d[i * 4 + 2] = b[i] * 255; d[i * 4 + 3] = 255; }
	const t = new THREE.DataTexture(d, G, G, THREE.RGBAFormat);
	t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
	t.userData.geteilt = true;
	return t;
}

// Schichten einer Stufe: je Schicht (Höhe 0…1, Reichweite 0…1). Die oberste Schicht reicht am weitesten, die übrigen
// fallen mit der Entfernung nach und nach weg (immer die, die zwischen zwei anderen liegt) – der Bestand wird dünner.
function schichten(n) {
	const rang = new Array(n + 1).fill(-1); let naechster = 0;
	rang[n] = naechster++;
	const schlange = [[0, n]];
	while (schlange.length) { const [a, b] = schlange.shift(), m = (a + b) >> 1; if (m === a || m === b) { continue; } if (rang[m] < 0) rang[m] = naechster++; schlange.push([m, b], [a, m]); }
	for (let k = 1; k <= n; k++) if (rang[k] < 0) rang[k] = naechster++;
	const werte = new Float32Array(n * 2);
	for (let k = n, o = 0; k >= 1; k--, o += 2) { werte[o] = k / n; werte[o + 1] = 1 - 0.85 * Math.pow(rang[k] / Math.max(1, n - 1), 0.6); } // von oben nach unten (vorn liegende Schichten zuerst)
	return new THREE.InstancedBufferAttribute(werte, 2);
}

export class Felder {
	constructor(welt) {
		this.welt = welt;
		this.U = { halm: { value: halmBild() }, feld: { value: new THREE.Vector4(0, 0, 0, 0) } }; // feld: x = Reichweite, y = Zeit (Wind)
		this.frucht = null; // Feldfrüchte je Kachel (kleine Extradatei); fehlt sie, gilt das alte Raster
		this.da = fetch('daten/strasse/feldfrucht.json').then(a => a.ok ? a.json() : null).then(d => { this.frucht = d?.k || null; }, () => {});
		this.schicht = {}; for (const k in STUFE) this.schicht[k] = schichten(STUFE[k].n);
	}
	// Kachel geladen: Bewuchs-Raster auspacken
	lies(t, d) {
		const fr = this.frucht?.[t.i + '_' + t.j]; if (!d.feld && !fr) return;
		const b = d.feld ? atob(d.feld) : '', a = new Uint8Array(Math.max(b.length, N * N));
		for (let n = 0; n < b.length; n++) a[n] = b.charCodeAt(n);
		if (fr) { // Lauflängen: [Art·16 + Richtung, Anzahl]; 0 = Raster gilt; die Richtung zählt nur, wo das Raster leer war
			const l = atob(fr);
			for (let n = 0, o = 0; n < l.length; n += 2) { const w = l.charCodeAt(n), z = l.charCodeAt(n + 1); if (w === 240) a.fill(0, o, o + z); // hier nichts (Teiche, Talwiese: werkzeug/feldfrucht_putzen.py)
				else if (w) for (let k = 0; k < z; k++) a[o + k] = a[o + k] >> 4 ? (w & 240) | (a[o + k] & 15) : w; o += z; }
		}
		t.feld = a; t.feldV = d.feldVersatz || [0, 0];
		this.putze(t);
	}
	putze(t) { // beim Laden (Bodenbild, Bewuchs) und noch einmal beim Bauen (später eingetragene Orte)
		const f = t.feld, K = this.welt.K, ex = t.i * K + t.feldV[0], ez = t.j * K + t.feldV[1], zu = sperrtIn(ex, ez, ex + N * FELD, ez + N * FELD);
		for (let ze = 0; ze < N; ze++) for (let sp = 0; sp < N; sp++) if ((f[ze * N + sp] >> 4) && zu(ex + (sp + 0.5) * FELD, ez + (ze + 0.5) * FELD)) f[ze * N + sp] = 0;
	}
	// Art des Bewuchses an einer Stelle der Kachel t (0 = nichts)
	artBei(t, x, z) {
		if (!t.feld) return 0;
		const K = this.welt.K, sp = Math.floor((x - t.i * K - t.feldV[0]) / FELD), ze = Math.floor((z - t.j * K - t.feldV[1]) / FELD);
		if (sp < 0 || ze < 0 || sp >= N || ze >= N) return 0;
		return t.feld[ze * N + sp] >> 4;
	}

	// Kachel wird gebaut (nach dem Boden): Gitter über alle Felder mit Bewuchs. Je Eckpunkt: Wuchshöhe (am Feldrand 0,
	// so läuft der Bestand flach aus) und Reihenrichtung.
	baue(t) {
		if (!t.feld) return;
		const w = this.welt, K = w.K, f = t.feld, ex = t.i * K + t.feldV[0], ez = t.j * K + t.feldV[1], M = 2 * N + 1; // Eckpunkte im halben Raster (2,5 m, wie das Gelände)
		// Sportplätze, Sonderorte (Höfe, Hütten, Talwiese), Autobahn, Brücken, Tunnel: dort steht kein Feld, im Raster selbst gelöscht, damit auch Gras und Bewuchs es wissen (01.01.2027, vorher nur Sportplätze)
		this.putze(t);
		const art = (sp, ze) => f[Math.max(0, Math.min(N - 1, ze)) * N + Math.max(0, Math.min(N - 1, sp))];
		const nummer = new Int32Array(M * M).fill(-1), pos = [], nor = [], uv = [], hoch = [], reihe = [], idx = [];
		let yMin = Infinity, yMax = -Infinity;
		// Höhe und Neigung nur innerhalb der eigenen Kachel abfragen (deren Höhen sind sicher da)
		const hh = (a, b) => w.hoehe(Math.max(t.i * K, Math.min((t.i + 1) * K - 0.01, a)), Math.max(t.j * K, Math.min((t.j + 1) * K - 0.01, b)));
		const wuchs = (sp, ze) => Math.min(HOCH[art(sp - 1, ze - 1) >> 4] || 0, HOCH[art(sp, ze - 1) >> 4] || 0, HOCH[art(sp - 1, ze) >> 4] || 0, HOCH[art(sp, ze) >> 4] || 0);
		// Fahrbahnen freihalten (31.12.2026): das 5-m-Fruchtraster reicht stellenweise bis auf die Straße. Eckpunkte bis 2,5 m neben Asphalt und Pflaster (bei Feldwegen nur Punkte auf dem Weg) bekommen Wuchshöhe 0
		const G = t.fgB, strasse = (s2, z2) => {
			if (!G) return false; const cx = Math.round((ex + s2 * FELD / 2 - t.i * K) / 1.25), cz = Math.round((ez + z2 * FELD / 2 - t.j * K) / 1.25);
			for (let b = Math.max(0, cz - 2); b <= Math.min(200, cz + 2); b++) for (let a = Math.max(0, cx - 2); a <= Math.min(200, cx + 2); a++) { const q = G[b * 201 + a]; if (q && q !== 7 && q !== 8 && (FEST.includes(q) || a === cx && b === cz)) return true; }
			return false;
		};
		const ecke = (s2, z2) => { // Eckpunkt in halben Feldern
			const o = z2 * M + s2;
			if (nummer[o] >= 0) return nummer[o];
			const sp = s2 >> 1, ze = z2 >> 1, x = ex + s2 * FELD / 2, z = ez + z2 * FELD / 2;
			const y = hh(x, z) - 0.08, nx = (hh(x - 2.5, z) - hh(x + 2.5, z)) / 5, nz = (hh(x, z - 2.5) - hh(x, z + 2.5)) / 5, l = Math.hypot(nx, 1, nz);
			pos.push(x, y, z); nor.push(nx / l, 1 / l, nz / l); uv.push((x - t.i * K) / K, 1 - (z - t.j * K) / K);
			yMin = Math.min(yMin, y); yMax = Math.max(yMax, y);
			hoch.push(strasse(s2, z2) ? 0 : (wuchs(sp, ze) + wuchs(sp + (s2 & 1), ze) + wuchs(sp, ze + (z2 & 1)) + wuchs(sp + (s2 & 1), ze + (z2 & 1))) / 4);
			const wert = art(sp, ze), wi = (wert & 15) * Math.PI / 16;
			reihe.push(Math.cos(wi), Math.sin(wi), wert >> 4); // dritte Zahl = Art (Wiese: keine Reihen)
			return nummer[o] = pos.length / 3 - 1;
		};
		for (let ze = 0; ze < N; ze++) for (let sp = 0; sp < N; sp++) {
			if (!(art(sp, ze) >> 4)) continue;
			if (wuchs(sp, ze) + wuchs(sp + 1, ze) + wuchs(sp, ze + 1) + wuchs(sp + 1, ze + 1) <= 0) continue;
			// Böschungen und Gräben am Feldrand (31.12.2026): weicht das Gelände in der Zelle von der glatten 5-m-Fläche ab, wird sie geviertelt – vorher lag der Bestand dort wie eine Decke über der Kante
			const px = ex + sp * FELD, pz = ez + ze * FELD, F = FELD, h0 = hh(px, pz), h1 = hh(px + F, pz), h2 = hh(px, pz + F), h3 = hh(px + F, pz + F);
			const krumm = Math.max(Math.abs(hh(px + F / 2, pz) - (h0 + h1) / 2), Math.abs(hh(px, pz + F / 2) - (h0 + h2) / 2), Math.abs(hh(px + F, pz + F / 2) - (h1 + h3) / 2), Math.abs(hh(px + F / 2, pz + F) - (h2 + h3) / 2), Math.abs(hh(px + F / 2, pz + F / 2) - (h0 + h3) / 2));
			let amWeg = false; for (let q = 0; q < 9 && !amWeg; q++) amWeg = strasse(2 * sp + q % 3, 2 * ze + ((q / 3) | 0));
			if (krumm > 0.07 || amWeg) { for (let q = 0; q < 4; q++) { const s2 = 2 * sp + (q & 1), z2 = 2 * ze + (q >> 1), a = ecke(s2, z2), b = ecke(s2 + 1, z2), c = ecke(s2, z2 + 1), d = ecke(s2 + 1, z2 + 1); idx.push(d, b, a, c, d, a); } continue; }
			const a = ecke(2 * sp, 2 * ze), b = ecke(2 * sp + 2, 2 * ze), c = ecke(2 * sp, 2 * ze + 2), d = ecke(2 * sp + 2, 2 * ze + 2);
			idx.push(d, b, a, c, d, a); // der letzte Eckpunkt gibt dem Dreieck Frucht und Reihenrichtung: beide enden auf a, dem Eckpunkt der eigenen Zelle (28.12.2026: vorher nahm das zweite Dreieck die Nachbarzelle, Feldränder waren gezackt)
		}
		if (!idx.length) return;
		const g = new THREE.InstancedBufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
		g.setAttribute('aHoch', new THREE.Float32BufferAttribute(hoch, 1)); g.setAttribute('aReihe', new THREE.Float32BufferAttribute(reihe, 3)); g.setIndex(idx);
		g.boundingSphere = new THREE.Sphere(new THREE.Vector3((t.i + 0.5) * K, (yMin + yMax) / 2, (t.j + 0.5) * K), Math.hypot(K * 0.72, (yMax - yMin) / 2 + 3));
		const stufe = STUFE[w.letzteStufe?.name] ? w.letzteStufe.name : 'hoch';
		g.setAttribute('aSchicht', this.schicht[stufe]); g.instanceCount = STUFE[stufe].n;
		const m = new THREE.Mesh(g, this.stoff());
		m.name = 'felder'; m.visible = false; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false;
		t.feldNetz = m; t.feldStufe = stufe; w.ziel.add(m);
		if (t.feldBild) this.bild(t, t.feldBild);
	}
	// Das Luftbild der Kachel ist da (welt_amt.js, baueBoden): erst jetzt kann der Bewuchs seine Farbe bekommen
	bild(t, bild) {
		t.feldBild = bild;
		const m = t.feldNetz; if (!m) return;
		m.material.map = bild; m.material.userData.lod.value = Math.max(0, Math.log2(bild.image?.width || 1024) - 5); m.material.needsUpdate = true;
		m.userData.bereit = true;
	}
	// Material einer Kachel (alle teilen sich ein Programm): Standard-Material wie der Boden (gleiches Licht, Schatten,
	// Nebel, nachts dunkel), ergänzt um Schichthöhe, Halm-Muster und Lücken in den Fahrgassen
	stoff() {
		const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
		const lod = { value: 5 }; mat.userData.lod = lod;
		mat.onBeforeCompile = sh => {
			sh.uniforms.uHalm = this.U.halm; sh.uniforms.uFeld = this.U.feld; sh.uniforms.uLod = lod; lochAn(sh);
			sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
				attribute vec2 aSchicht; attribute float aHoch; attribute vec3 aReihe;
				uniform vec4 uFeld;
				varying vec3 vWelt; varying vec4 vFeld; varying float vNah; flat varying vec3 vReihe;`)
				.replace('#include <begin_vertex>', `#include <begin_vertex>
				float fAbstand = distance(position, cameraPosition);
				vNah = 1.0 - smoothstep(uFeld.x * 0.3, uFeld.x, fAbstand);   // mit der Entfernung wird der Bestand flacher
				float fHoch = aHoch * vNah;
				transformed.y += aSchicht.x * fHoch;
				float fGrenze = aSchicht.y * uFeld.x;                        // bis dahin gibt es diese Schicht
				vFeld = vec4(aSchicht.x, fHoch, fAbstand > fGrenze ? 1.0 : 0.0, fGrenze);
				vReihe = aReihe; vWelt = transformed;`)
				.replace('#include <project_vertex>', `#include <project_vertex>
				if (vFeld.z > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);    // Schicht zu weit weg: gar nicht erst zeichnen`);
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
				uniform sampler2D uHalm; uniform vec4 uFeld; uniform float uLod;
				varying vec3 vWelt; varying vec4 vFeld; varying float vNah; flat varying vec3 vReihe; float fArt;` + LOCH_GLSL + SHADER_HEBE)
				.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
				float fHell = 1.0, fRel = 1.0, fFl = 0.5; vec3 fLuft = vec3(1.0); fArt = floor(vReihe.z + 0.5);
				if (vWelt.y > lochBoden(vWelt.xz, 0.1)) discard;
				#ifdef USE_MAP
				{
					if (vFeld.z > 0.0 || vFeld.x * vFeld.y < 0.025) discard;
					float fD = distance(vWelt, cameraPosition), fWeg = smoothstep(vFeld.w * 0.7, vFeld.w * 0.95, fD);
					// Fahrgassen und kahle Stellen: dort ist das Luftbild deutlich heller (Erde im Getreide) oder viel dunkler
					// (Gasse im Raps) als das Mittel seiner Umgebung (rund 8 m)
					fLuft = texture2D(map, vMapUv).rgb; vec3 fMittel = textureLod(map, vMapUv, uLod).rgb;
					float fAb = (dot(fLuft, vec3(0.3333)) - dot(fMittel, vec3(0.3333))) / (dot(fMittel, vec3(0.3333)) + 0.004);
					fRel = clamp(1.0 + fAb, 0.6, 1.5);
					if (fArt > 3.5) fAb *= 0.6; // eigene Fruchtfarbe: nur deutliche Fahrgassen bleiben Lücken
					float fBestand = (1.0 - smoothstep(0.25, 0.7, fAb)) * (1.0 - smoothstep(0.38, 0.6, -fAb));
					// Lage im Muster: quer zu den Reihen / längs der Reihen; oben biegt der Wind die Halme
					vec2 q = vec2(dot(vWelt.xz, vec2(-vReihe.y, vReihe.x)), dot(vWelt.xz, vReihe.xy));
					q += vFeld.x * vFeld.x * vFeld.y * 0.1 * vec2(sin(uFeld.y * 1.3 + vWelt.x * 0.21 + vWelt.z * 0.13), cos(uFeld.y * 1.05 + vWelt.z * 0.17 - vWelt.x * 0.09));
					// Halme (fein), Büschel (mittel) und Horste (grob): aus der Nähe einzelne Halme, von weitem bleibt das Relief
					vec4 h1 = texture2D(uHalm, q * vec2(1.7, 1.2)), h2 = texture2D(uHalm, q * vec2(0.21, 0.15) + 0.13), h3 = texture2D(uHalm, q * 0.033 + 0.37); fFl = 0.5 * (h2.g + h3.g);
					float fAbst = fArt == 4.0 || fArt == 8.0 ? 0.75 : fArt == 9.0 ? 0.225 : 0.45, fNahR = 1.0 - smoothstep(12.0, 35.0, fD) * (fArt == 6.0 || fArt == 8.0 ? 0.75 : 1.0); // Reihenabstand der Frucht
					float fZeile = (0.5 + 0.5 * cos(q.x * 6.2832 / fAbst)) * fNahR;
					float fHalm = (0.72 * h1.r + 0.22 * h2.g + 0.16 * h3.r + 0.1 * h3.g + 0.02) * (fArt < 1.5 ? 1.0 : fArt == 6.0 || fArt == 8.0 ? mix(1.0, 0.5 + 0.62 * fZeile, fNahR) : 0.82 + 0.2 * fZeile) * fBestand; // Rüben und Kartoffeln: Erde zwischen den Reihen
					if (fHalm < vFeld.x + fWeg) discard;
					float fSpitze = vFeld.x / max(fHalm, 0.05); // 1 = oberstes Stück dieses Halms
					fHell = mix(1.0, (0.55 + 0.7 * fSpitze * fSpitze + 0.5 * vFeld.x * vFeld.x) * (0.86 + 0.28 * h1.b), vNah); // unten dunkel (Schatten im Bestand), Spitzen hell
				}
				#endif`)
				.replace('#include <map_fragment>', `
					// Dunkle Äcker (frisch gepflügt, Winterbild im Luftbild): Der Bestand wäre sonst fast schwarz und sähe flach aus. Bei dunklem Luftbild färbt er sich
					// zu einem gedeckten Stroh-Oliv (wie der Gerstenacker bei x −3687 / z −3682, das Vorbild), je dunkler, desto mehr (15.12.2026).
					vec3 fBasis = hebeSchatten(fLuft); float fLum = dot(fBasis, vec3(0.3333));
					float fRoh = dot(fLuft, vec3(0.3333)); // Maß ist das ROHE Luftbild: hebeSchatten hebt die Dunkelheit schon an, danach wirkte die Mischung kaum (Prüfer 15.12.: Äcker blieben blauschwarz)
					fBasis = mix(fBasis, vec3(0.30, 0.27, 0.11) * (0.8 + 0.5 * fLum * 4.0), smoothstep(0.24, 0.08, fRoh) * 0.9 * step(1.5, fArt));
					{ vec4 ft = fruchtTon(fArt); if (fArt == 3.0) ft.rgb = mix(vec3(0.07, 0.12, 0.03), ft.rgb, smoothstep(0.55, 0.85, vFeld.x)); fBasis = mix(fBasis, ft.rgb * fRel, ft.a); } if (fArt < 1.5) { float fW = clamp(dot(fBasis, vec3(0.3, 0.55, 0.15)), 0.085, 0.25); fBasis = mix(fW * mix(vec3(0.92, 1.18, 0.4), vec3(1.1, 1.08, 0.48), fFl) * (0.94 + 0.3 * fFl), fBasis, 0.12); } /* Wiese im selben Grün wie ihr Boden: die blassen Bildflüge über Niedersachsen färbten sie sonst blaugrau (31.12.2026) */ // jede Frucht in ihrer Farbe (boden_detail.js)
					diffuseColor.rgb = diffuseColor.rgb * fBasis * fHell + max(fHell - 1.0, 0.0) * vec3(0.02, 0.024, 0.011);`); // Spitzen etwas frischer als das (auf Äckern sehr dunkle) Luftbild
		};
		mat.customProgramCacheKey = () => 'feld-schichten';
		return mat;
	}
	// jedes Bild: Reichweite und Wind einstellen, Kacheln außer Reichweite ausblenden, Schichtzahl der Stufe anpassen
	update(kam) {
		const w = this.welt, name = w.letzteStufe?.name, Q = STUFE[name], K = w.K;
		this.U.feld.value.set(Q ? Q.R : 0, (performance.now() / 1000) % 3600, 0, 0);
		const hoch = Q ? Math.max(0, kam.y - w.hoehe(kam.x, kam.z) - 3) : 0;
		for (const t of w.kacheln.values()) {
			const m = t.feldNetz; if (!m) continue;
			if (!Q || !m.userData.bereit) { m.visible = false; continue; }
			if (t.feldStufe !== name) { m.geometry.setAttribute('aSchicht', this.schicht[name]); m.geometry.instanceCount = Q.n; m.geometry._maxInstanceCount = undefined; t.feldStufe = name; }
			const dx = Math.max(t.i * K - kam.x, 0, kam.x - (t.i + 1) * K), dz = Math.max(t.j * K - kam.z, 0, kam.z - (t.j + 1) * K);
			m.visible = Math.hypot(dx, dz, hoch) < Q.R;
		}
	}
}
