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
import { imRechteck } from './talwiese/sperre.js'; // Sportplätze (welt_sportplatz.js): dort kein Feld-Fell, nur Rasen
import { SHADER_HEBE } from './boden_detail.js'; // Optik-Update 15.12.2026: dunkle Luftbild-Stellen wie beim Boden aufhellen

const FELD = 5, N = 50; // Kantenlänge eines Felds in Metern, Felder je Kachelkante
// Je Qualitätsstufe: R = bis dahin (Meter) reicht der Bewuchs, n = Zahl der Schichten. minimal: aus.
const STUFE = { niedrig: { R: 80, n: 3 }, mittel: { R: 130, n: 8 }, hoch: { R: 230, n: 16 }, ultra: { R: 400, n: 16 } }; // 08.12.2026 größer (vorher 45 / 110 / 180)
// Wuchshöhe je Art in Metern (Nummern wie in baue_stadt.py: 1 Wiese, 2 Getreide, 3 Raps, 4 Mais, 5 Stoppel)
const HOCH = [0, 0.2, 0.75, 1.2, 2.0, 0.15];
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
		this.schicht = {}; for (const k in STUFE) this.schicht[k] = schichten(STUFE[k].n);
	}
	// Kachel geladen: Bewuchs-Raster auspacken
	lies(t, d) {
		if (!d.feld) return;
		const b = atob(d.feld), a = new Uint8Array(b.length);
		for (let n = 0; n < b.length; n++) a[n] = b.charCodeAt(n);
		t.feld = a; t.feldV = d.feldVersatz || [0, 0];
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
		const w = this.welt, K = w.K, f = t.feld, ex = t.i * K + t.feldV[0], ez = t.j * K + t.feldV[1], M = N + 1;
		let weg = null; // Zellen auf Sportplätzen: Art 0 (kein Gras-Fell auf dem Rasen)
		for (let ze = 0; ze < N; ze++) for (let sp = 0; sp < N; sp++) if ((f[ze * N + sp] >> 4) && imRechteck(ex + (sp + 0.5) * FELD, ez + (ze + 0.5) * FELD)) (weg ||= new Uint8Array(N * N))[ze * N + sp] = 1;
		const art = (sp, ze) => { const o = Math.max(0, Math.min(N - 1, ze)) * N + Math.max(0, Math.min(N - 1, sp)); return weg && weg[o] ? 0 : f[o]; };
		const nummer = new Int32Array(M * M).fill(-1), pos = [], nor = [], uv = [], hoch = [], reihe = [], idx = [];
		let yMin = Infinity, yMax = -Infinity;
		const ecke = (sp, ze) => {
			const o = ze * M + sp;
			if (nummer[o] >= 0) return nummer[o];
			const x = ex + sp * FELD, z = ez + ze * FELD;
			// Höhe und Neigung nur innerhalb der eigenen Kachel abfragen (deren Höhen sind sicher da)
			const hh = (a, b) => w.hoehe(Math.max(t.i * K, Math.min((t.i + 1) * K - 0.01, a)), Math.max(t.j * K, Math.min((t.j + 1) * K - 0.01, b)));
			const y = hh(x, z) - 0.08, nx = (hh(x - 2.5, z) - hh(x + 2.5, z)) / 5, nz = (hh(x, z - 2.5) - hh(x, z + 2.5)) / 5, l = Math.hypot(nx, 1, nz);
			pos.push(x, y, z); nor.push(nx / l, 1 / l, nz / l); uv.push((x - t.i * K) / K, 1 - (z - t.j * K) / K);
			yMin = Math.min(yMin, y); yMax = Math.max(yMax, y);
			hoch.push(Math.min(HOCH[art(sp - 1, ze - 1) >> 4] || 0, HOCH[art(sp, ze - 1) >> 4] || 0, HOCH[art(sp - 1, ze) >> 4] || 0, HOCH[art(sp, ze) >> 4] || 0));
			const wert = art(sp, ze), wi = (wert & 15) * Math.PI / 16;
			reihe.push(Math.cos(wi), Math.sin(wi), (wert >> 4) > 1 ? 1 : 0); // Wiese: keine Reihen
			return nummer[o] = pos.length / 3 - 1;
		};
		for (let ze = 0; ze < N; ze++) for (let sp = 0; sp < N; sp++) {
			if (!(art(sp, ze) >> 4)) continue;
			const a = ecke(sp, ze), b = ecke(sp + 1, ze), c = ecke(sp, ze + 1), d = ecke(sp + 1, ze + 1);
			if (hoch[a] + hoch[b] + hoch[c] + hoch[d] <= 0) continue;
			idx.push(c, b, a, b, c, d); // der letzte Eckpunkt gibt dem Dreieck die Reihenrichtung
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
			sh.uniforms.uHalm = this.U.halm; sh.uniforms.uFeld = this.U.feld; sh.uniforms.uLod = lod;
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
				varying vec3 vWelt; varying vec4 vFeld; varying float vNah; flat varying vec3 vReihe;` + SHADER_HEBE)
				.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
				float fHell = 1.0; vec3 fLuft = vec3(1.0);
				#ifdef USE_MAP
				{
					if (vFeld.z > 0.0 || vFeld.x * vFeld.y < 0.025) discard;
					float fD = distance(vWelt, cameraPosition), fWeg = smoothstep(vFeld.w * 0.7, vFeld.w * 0.95, fD);
					// Fahrgassen und kahle Stellen: dort ist das Luftbild deutlich heller (Erde im Getreide) oder viel dunkler
					// (Gasse im Raps) als das Mittel seiner Umgebung (rund 8 m)
					fLuft = texture2D(map, vMapUv).rgb; vec3 fMittel = textureLod(map, vMapUv, uLod).rgb;
					float fAb = (dot(fLuft, vec3(0.3333)) - dot(fMittel, vec3(0.3333))) / (dot(fMittel, vec3(0.3333)) + 0.004);
					float fBestand = (1.0 - smoothstep(0.25, 0.7, fAb)) * (1.0 - smoothstep(0.38, 0.6, -fAb));
					// Lage im Muster: quer zu den Reihen / längs der Reihen; oben biegt der Wind die Halme
					vec2 q = vec2(dot(vWelt.xz, vec2(-vReihe.y, vReihe.x)), dot(vWelt.xz, vReihe.xy));
					q += vFeld.x * vFeld.x * vFeld.y * 0.1 * vec2(sin(uFeld.y * 1.3 + vWelt.x * 0.21 + vWelt.z * 0.13), cos(uFeld.y * 1.05 + vWelt.z * 0.17 - vWelt.x * 0.09));
					// Halme (fein), Büschel (mittel) und Horste (grob): aus der Nähe einzelne Halme, von weitem bleibt das Relief
					vec4 h1 = texture2D(uHalm, q * vec2(1.7, 1.2)), h2 = texture2D(uHalm, q * vec2(0.21, 0.15) + 0.13), h3 = texture2D(uHalm, q * 0.033 + 0.37);
					float fZeile = (0.5 + 0.5 * cos(q.x * 6.2832 / 0.45)) * (1.0 - smoothstep(12.0, 35.0, fD));
					float fHalm = (0.72 * h1.r + 0.22 * h2.g + 0.16 * h3.r + 0.1 * h3.g + 0.02) * mix(1.0, 0.82 + 0.2 * fZeile, vReihe.z) * fBestand;
					if (fHalm < vFeld.x + fWeg) discard;
					float fSpitze = vFeld.x / max(fHalm, 0.05); // 1 = oberstes Stück dieses Halms
					fHell = mix(1.0, (0.55 + 0.7 * fSpitze * fSpitze + 0.5 * vFeld.x * vFeld.x) * (0.86 + 0.28 * h1.b), vNah); // unten dunkel (Schatten im Bestand), Spitzen hell
				}
				#endif`)
				.replace('#include <map_fragment>', `
					// Dunkle Äcker (frisch gepflügt, Winterbild im Luftbild): Der Bestand wäre sonst fast schwarz und sähe flach aus. Bei dunklem Luftbild färbt er sich
					// zu einem gedeckten Stroh-Oliv (wie der Gerstenacker bei x −3687 / z −3682, den Ole als Vorbild nannte), je dunkler, desto mehr (15.12.2026).
					vec3 fBasis = hebeSchatten(fLuft); float fLum = dot(fBasis, vec3(0.3333));
					float fRoh = dot(fLuft, vec3(0.3333)); // Maß ist das ROHE Luftbild: hebeSchatten hebt die Dunkelheit schon an, danach wirkte die Mischung kaum (Prüfer 15.12.: Äcker blieben blauschwarz)
					fBasis = mix(fBasis, vec3(0.30, 0.27, 0.11) * (0.8 + 0.5 * fLum * 4.0), smoothstep(0.24, 0.08, fRoh) * 0.9 * step(0.5, vReihe.z));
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
