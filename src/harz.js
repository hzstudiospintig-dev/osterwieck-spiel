// Harz (31.12.2026): Natur ab ca. 420 m ü. NHN – Brocken, Ilsetal, Totholzflächen. Der Boden-Shader steht in harz_boden.js, die Formen in harz_formen.js.
// Hier: (1) Flächenraster je Kachel aus dem Luftbild (Wald / Stroh / Gras-Heide / Fels, 2-m-Zellen), gleiche Schwellen wie der Shader;
// (2) Nahbewuchs rund um die Kamera (Wollreitgras, Heidelbeere, Farn, Heidekraut, Jungfichten) – ein Zeichenaufruf je Art, nach außen dünner;
// (3) je Kachel fest: Granit (Wollsackblöcke, Blockhalden, Klippen, mit Kollision wie Bänke/Mauern: Zellen in welt.zellen), Totholz (liegende Stämme, Stümpfe, Wurzelteller).
// Nichts davon steht auf Wegen/Flächen (t.fgB), im Ilse-Wasser, in Häusern oder auf der Skistrecke (daten/skistrecke.json, Feld korridor). Außerhalb des Harzes (unter ~380 m) passiert nichts.
// Menge und Reichweite je Stufe: Q.hz (1 = Ultra … 0,2 = minimal); ?harz=aus schaltet alles ab.
import * as THREE from 'three';
import { SAISON, GRUEN } from './boden_detail.js';
import { LOCH_GLSL, lochAn } from './fahrzeugloch.js';
import { sperrt } from './talwiese/sperre.js';
import { Bach } from './harz_bach.js';
import { streu, reitForm, beereForm, farnForm, heideForm, blockForm, klippeForm, stammForm, stumpfForm, wurzelForm } from './harz_formen.js';
import { granitShader } from './granit.js';

const nr = (i, j) => (i + 512) * 1024 + (j + 512);
const WALD_AUS = typeof location !== 'undefined' && new URLSearchParams(location.search).get('wald') === 'aus'; // ?wald=aus: Waldboden aus (Vergleich)
const AUS = typeof location !== 'undefined' && new URLSearchParams(location.search).get('harz') === 'aus';
const GRENZE_N = 380;           // ab dieser Höhe (m ü. NHN) beginnt der Harz für diese Datei
const N2 = 125, ZELLE = 2;      // Flächenraster: 125 × 125 Zellen zu 2 m
const WALD = 0, STROH = 1, GRAS = 2, FELS = 3;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const OBEN = new THREE.Vector3(0, 1, 0);

export class Harz {
	constructor(welt) {
		this.w = welt; this.korr = null; this.gebaut = false; this.ort = new THREE.Vector3(1e9, 0, 1e9); this.alt = true; this.zuletzt = -1e9; this.takt = 0;
		this.F = 0.5; this.kachelListe = new Set(); this.bach = new Bach(welt); this.tZ = performance.now();
		fetch('daten/skistrecke.json').then(a => a.ok ? a.json() : null).then(d => this.setzeKorridor(d)).catch(() => {}); // fehlertolerant: fehlt die Datei, gibt es keinen Korridor
	}
	// Skistrecke: Linien [x, z, Breite]; frei bleibt Breite/2 + Rand. Raster 40 m für schnelle Abfrage.
	setzeKorridor(d) {
		try {
			const lin = d?.korridor?.linien, rand = (d?.korridor?.rand ?? 3) + 1.5; if (!Array.isArray(lin)) return;
			const zellen = new Map(), segs = [];
			for (const L of lin) { const P = L.pkt || L.punkte; if (!Array.isArray(P)) continue; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; if (![a[0], a[1], b[0], b[1]].every(Number.isFinite)) continue; const r = Math.max(a[2] || 8, b[2] || 8) / 2 + rand, s = [a[0], a[1], b[0], b[1], r], n = segs.push(s) - 1; for (let cx = Math.floor((Math.min(a[0], b[0]) - r) / 40); cx <= Math.floor((Math.max(a[0], b[0]) + r) / 40); cx++) for (let cz = Math.floor((Math.min(a[1], b[1]) - r) / 40); cz <= Math.floor((Math.max(a[1], b[1]) + r) / 40); cz++) { const k = cx * 100003 + cz; (zellen.get(k) || zellen.set(k, []).get(k)).push(n); } } }
			this.korr = { zellen, segs };
		} catch (e) { this.korr = null; }
	}
	imKorridor(x, z, extra = 0) {
		const K = this.korr; if (!K) return false;
		const l = K.zellen.get(Math.floor(x / 40) * 100003 + Math.floor(z / 40)); if (!l) return false;
		for (const n of l) {
			const s = K.segs[n], dx = s[2] - s[0], dz = s[3] - s[1], f = Math.min(1, Math.max(0, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1)));
			if (Math.hypot(x - s[0] - dx * f, z - s[1] - dz * f) < s[4] + extra) return true;
		}
		return false;
	}

	// ---------- Flächenraster aus dem Luftbild (aufgerufen, sobald das Bodenbild der Kachel da ist) ----------
	klassen(t, bild) {
		if (AUS || t.hzK || !t.h) return; t.hzGeprueft = true; if (!bild?.image) return;
		const w = this.w; let hmax = -1e9; for (let n = 0; n < t.h.length; n += 7) hmax = Math.max(hmax, t.h[n]);
		if (hmax / 100 + w.h0 < GRENZE_N) return; // Kachel liegt ganz unterhalb des Harzes
		try {
			const c = document.createElement('canvas'); c.width = c.height = N2; const x = c.getContext('2d', { willReadFrequently: true });
			x.imageSmoothingQuality = 'high'; if (typeof ImageBitmap !== 'undefined' && bild.image instanceof ImageBitmap) { x.translate(0, N2); x.scale(1, -1); } // Bitmap ist gewendet geladen (Süden oben)
			x.drawImage(bild.image, 0, 0, N2, N2);
			const d = x.getImageData(0, 0, N2, N2).data, K = new Uint8Array(N2 * N2), Hg = new Float32Array(N2 * N2);
			const n = w.nH, hh = (a, b) => t.h[Math.max(0, Math.min(n - 1, b)) * n + Math.max(0, Math.min(n - 1, a))] / 100;
			for (let r = 0; r < N2; r++) for (let q = 0; q < N2; q++) {
				const o = (r * N2 + q) * 4, R = d[o] / 255, G = d[o + 1] / 255, B = d[o + 2] / 255, Ls = R * 0.3 + G * 0.55 + B * 0.15, mx = Math.max(R, G, B), sat = (mx - Math.min(R, G, B)) / Math.max(mx, 0.01), gr = G / Math.max(R, 0.004);
				const a = Math.round((q + 0.5) * ZELLE / 2.5), b = Math.round((r + 0.5) * ZELLE / 2.5), sx = (hh(a - 1, b) - hh(a + 1, b)) / 5, sz = (hh(a, b - 1) - hh(a, b + 1)) / 5, hang = 1 - 1 / Math.hypot(sx, 1, sz);
				Hg[r * N2 + q] = hang;
				const wald = 1 - smooth(0.235, 0.33, Ls), fels = Math.min(1, smooth(0.52, 0.7, Ls) * (1 - smooth(0.09, 0.24, sat)) + smooth(0.17, 0.4, hang) * 0.9), offen = (1 - wald) * (1 - fels), stroh = offen * (1 - smooth(1.03, 1.17, gr)), gras = offen - stroh;
				K[r * N2 + q] = fels > 0.5 ? FELS : wald >= stroh && wald >= gras ? WALD : stroh >= gras ? STROH : GRAS;
			}
			t.hzK = K; t.hzH = Hg;
		} catch (e) { /* Bild nicht lesbar: ohne Raster kein Bewuchs auf dieser Kachel */ }
	}
	klasse(t, x, z) { // Fläche an (x, z) oder -1
		const K = t?.hzK; if (!K) return -1;
		const q = Math.floor((x - t.i * this.w.K) / ZELLE), r = Math.floor((z - t.j * this.w.K) / ZELLE); return q < 0 || r < 0 || q >= N2 || r >= N2 ? -1 : K[r * N2 + q];
	}
	hang(t, x, z) { const H = t?.hzH; if (!H) return 0; const q = Math.floor((x - t.i * this.w.K) / ZELLE), r = Math.floor((z - t.j * this.w.K) / ZELLE); return q < 0 || r < 0 || q >= N2 || r >= N2 ? 0 : H[r * N2 + q]; }
	// frei für Bewuchs/Steine? (kein Weg/Fläche, kein Wasser, kein Haus, nicht auf der Skistrecke)
	frei(t, x, z, strenger = false) {
		const w = this.w, K = w.K;
		if (t.fgB) { const cx = Math.floor((x - t.i * K) / 1.25), cz = Math.floor((z - t.j * K) / 1.25); if (cx >= 0 && cz >= 0 && cx < 201 && cz < 201 && t.fgB[cz * 201 + cx]) return false; }
		if (this.imKorridor(x, z, strenger ? 2 : 0)) return false;
		if (sperrt(x, z)) return false;
		if (w.ilse?.bereit && w.ilse.nass(x, z, strenger ? 1.8 : 0.6)) return false;
		if (t.zellen.size && w.blockiert(x, z, strenger ? 1.2 : 0.3)) return false;
		return true;
	}

	// ---------- Waldmaske (Waldboden im ganzen Spielgebiet) ----------
	// Aus den Baumkronen der Kachel (Höhe ≥ 5 m): 44 × 44 Zellen (5,7 m), Dichte im 3 × 3-Block (≈ 12 m Umkreis); ab etwa 4 Bäumen im Umkreis weich Wald, Einzelbäume, Alleen und Gärten bleiben darunter.
	// Zellen mit Rasen (Gras-Raster der Kachel) zählen weniger (Parks). Nachbarkacheln zählen am Rand mit; wird eine Kachel gebaut, bekommen ihre fertigen Nachbarn eine neue Maske.
	// Textur RG8 44 × 44 = 3,8 kB: R Waldanteil, G Nadelanteil.
	waldMaske(t, d) {
		if (WALD_AUS || !t.bodenU) return;
		const roh = d.baeume; if (!roh || !roh.length || typeof roh[0] !== 'number') return;
		const n = roh.length / 5, P = new Float32Array(n * 3); let m = 0;
		for (let k = 0; k < n; k++) { if (roh[k * 5 + 2] < 50) continue; P[m * 3] = roh[k * 5] / 10; P[m * 3 + 1] = roh[k * 5 + 1] / 10; P[m * 3 + 2] = roh[k * 5 + 4] >= 1 ? 1 : 0; m++; }
		t.waldPkt = P.slice(0, m * 3); this.baueWaldTex(t);
		// fertige Nachbarn bekommen ihre Maske neu (Randzellen), höchstens 1 je Aufruf, damit eine Kachel nie mehr als ca. 0,5 ms kostet
		const W = this.waldWartend ||= new Set();
		for (const [a, b] of [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) { const nb = this.w.kacheln.get(nr(t.i + a, t.j + b)); if (nb?.waldTex) W.add(nb); }
		for (const nb of W) { W.delete(nb); if (!nb.weg && nb.waldTex) { this.baueWaldTex(nb); break; } }
	}
	baueWaldTex(t) {
		const G = 44, K = this.w.K, c = K / G, B = G + 4, cnt = new Float32Array(B * B), nad = new Float32Array(B * B), GW = [0.25, 0.7, 1.1, 0.7, 0.25]; // zwei Zellen Rand ringsum: gezählt wird über die Kachelgrenze, mit weichem 5 × 5-Gewicht (Summe 9 wie vorher 3 × 3), sonst sind Lichtungen Kästchen; gleiche Rechnung in werkzeug/naht_ausgleichen.py
		const add = (P, ox, oz) => { for (let k = 0; k < P.length; k += 3) { const x = P[k] + ox, z = P[k + 1] + oz; if (x < -2 * c || z < -2 * c || x >= K + 2 * c || z >= K + 2 * c) continue; const i = Math.floor(x / c), j = Math.floor(z / c); if (i < -2 || j < -2 || i > G + 1 || j > G + 1) continue; const o = (j + 2) * B + i + 2; cnt[o]++; nad[o] += P[k + 2]; } };
		add(t.waldPkt, 0, 0);
		for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) { const nb = this.w.kacheln.get(nr(t.i + a, t.j + b)); if (nb?.waldPkt) add(nb.waldPkt, a * K, b * K); }
		let tex = t.waldTex, D;
		if (!tex) { D = new Uint8Array(G * G * 2); tex = t.waldTex = new THREE.DataTexture(D, G, G, THREE.RGFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; t.bodenU.wald.value = tex; } else D = tex.image.data;
		const gv = t.grasV || [0, 0], wd = q => q?.waldPkt ? smooth(60, 180, q.waldPkt.length / 3) : null, eigen = wd(t), nbD = {};
		for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) nbD[a + ',' + b] = wd(this.w.kacheln.get(nr(t.i + a, t.j + b))) ?? eigen; // Schwelle der Nachbarn: an der gemeinsamen Kante gilt das Mittel, sonst steht dort eine gerade Linie im Boden (01.01.2027)
		// Waldkachel (viele Bäume ≥ 5 m): Schwelle niedriger, weil die Kacheldaten nur etwa jeden dritten Baum enthalten; in Ortskacheln streng
		for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
			let s = 0, q = 0; for (let b = 0; b < 5; b++) for (let a = 0; a < 5; a++) { const o = (j + b) * B + i + a, g = GW[a] * GW[b]; if (cnt[o]) { s += cnt[o] * g; q += nad[o] * g; } }
			let dicht = eigen; const zug = (n, k) => { if (k < 14) dicht += (nbD[n] - eigen) * 0.5 * (1 - (k + 0.5) / 14); }; zug('-1,0', i); zug('1,0', G - 1 - i); zug('0,-1', j); zug('0,1', G - 1 - j); dicht = Math.min(1, Math.max(0, dicht));
			let w = smooth(0.8 - 0.5 * dicht, 2.4 - 0.9 * dicht, s);
			if (w > 0 && t.gras) { // Rasen in der Zelle (3 × 3 Rasterfelder zu 2 m)
				const sp = Math.floor(((i + 0.5) * c - gv[0]) / 2), ze = Math.floor(((j + 0.5) * c - gv[1]) / 2); let g = 0, z = 0;
				for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = sp + a, y = ze + b; if (x < 0 || y < 0 || x >= 125 || y >= 125) continue; z++; if (t.gras[y * 125 + x]) g++; }
				if (z) w *= 1 - Math.min(1, 1.6 * g / z);
			}
			D[(j * G + i) * 2] = Math.round(w * 255); D[(j * G + i) * 2 + 1] = s > 0 ? Math.round(255 * q / s) : 0;
		}
		tex.needsUpdate = true;
	}

	// ---------- Material ----------
	baueStoffe() {
		const w = this.w, U = this.U = { uKam: w.U.kam, uZeit: w.U.zeit, uR: { value: 40 } };
		const pflanze = this.pflanze = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
		pflanze.onBeforeCompile = sh => {
			Object.assign(sh.uniforms, U); lochAn(sh);
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uKam; uniform float uZeit, uR;' + LOCH_GLSL)
				.replace('#include <begin_vertex>', `#include <begin_vertex>
				{ vec3 fo = instanceMatrix[3].xyz; float d = distance(fo.xz, uKam.xz), k = 1.0 - smoothstep(uR * 0.6, uR * 0.98, d); transformed *= mix(0.0, 1.0, k);
				float s = position.y * position.y * k, ph = fo.x * 0.6 + fo.z * 0.43 + position.x * 2.0; transformed.x += s * (0.07 * sin(uZeit * 1.3 + ph) + 0.025 * sin(uZeit * 3.9 + ph * 3.1)); transformed.z += s * 0.05 * cos(uZeit * 1.1 + ph * 1.3);
				{ vec4 lw = instanceMatrix * vec4(transformed, 1.0); float lb = lochBoden(lw.xz, 0.15); if (lw.y > lb) transformed.y -= (lw.y - lb) / max(instanceMatrix[1][1], 0.001); } }`)
				.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal;').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalize((viewMatrix * vec4(normalize(objectNormal), 0.0)).xyz);');
			sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;');
		};
		pflanze.customProgramCacheKey = () => 'harz-pflanze'; pflanze.userData.geteilt = true;
		const fels = this.fels = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }); fels.userData.geteilt = true;
		granitShader(fels, (w.Q.hz ?? 0.5) > 0.7);
		const holz = this.holz = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }); holz.userData.geteilt = true;
		const dt = this.detail = (w.Q.hz ?? 0.5) > 0.7 ? 2 : 1;
		const G = g => { g.userData.geteilt = true; return g; };
		this.formen = {
			block: [G(blockForm(1, dt, 1.05, 0.7)), G(blockForm(2, dt, 1.25, 0.5)), G(blockForm(3, dt, 0.85, 0.92, 1)), G(blockForm(4, dt, 1.1, 0.62, 0.6))],
			klippe: [G(klippeForm(1, dt)), G(klippeForm(2, dt))], stamm: G(stammForm()), stumpf: G(stumpfForm()), wurzel: G(wurzelForm()),
		};
		this.pflForm = { reit: reitForm(), beere: beereForm(), farn: farnForm(), heide: heideForm() };
	}
	// ---------- Nahbewuchs rund um die Kamera ----------
	bauen() {
		const w = this.w, F = this.F = Math.min(1.1, Math.max(0.15, w.Q.hz ?? 0.5)); if (!this.pflanze) this.baueStoffe();
		const klein = F < 0.5;
		// Arten: Rasterabstand s (m), Reichweite R (m), Höchstzahl, Wahrscheinlichkeit je Fläche [Wald, Stroh, Gras, Fels]
		const art = (name, geo, s, R, max, p) => {
			max = Math.max(200, Math.round(max * F)); const m = new THREE.InstancedMesh(geo, this.pflanze, max);
			m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.visible = false; m.name = 'harz-' + name; m.setColorAt(0, new THREE.Color(1, 1, 1));
			m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); w.scene.add(m);
			return { name, m, max, s: s * (klein ? 1.35 : 1), R: R * (0.55 + 0.45 * Math.min(1, F)), p, n: 0, mat: new Float32Array(max * 16), farbe: new Float32Array(max * 3) };
		};
		this.arten = {
			reit: art('reit', this.pflForm.reit, 0.5, 46, 9000, [0.14, 1, 0.8, 0]),
			beere: art('beere', this.pflForm.beere, 0.46, 24, 7500, [0.9, 0.3, 0.42, 0]),
			farn: art('farn', this.pflForm.farn, 1.25, 34, 2600, [0.5, 0.04, 0, 0]),
			heide: art('heide', this.pflForm.heide, 0.65, 36, 4500, [0.0, 0.3, 1, 0.05]),
		};
		this.U.uR.value = 40;
		this.gebaut = true; this.alt = true;
	}
	abbauen() { if (!this.arten) return; for (const k in this.arten) { const m = this.arten[k].m; this.w.scene.remove(m); m.dispose(); } this.arten = null; this.gebaut = false; this.alt = true; this.lauf = null; if (this.jung) { for (const j of this.jung) { this.w.scene.remove(j.m); j.m.dispose(); } this.jung = null; } }
	zeige(an) { if (!this.arten) return; for (const k in this.arten) { const a = this.arten[k]; a.m.visible = an && a.m.count > 0; } if (this.jung) for (const j of this.jung) j.m.visible = an && j.m.count > 0; }

	update(kam) {
		const w = this.w;
		for (const nb of this.waldWartend || []) { this.waldWartend.delete(nb); if (!nb.weg && nb.waldTex) { this.baueWaldTex(nb); break; } } // offene Nachbarn: einer je Bild, auch wenn keine Kachel mehr lädt
		if (AUS || !w.geladen || !w.baumArten) return;
		this.takt++; { const jetzt = performance.now(); this.bach.update(Math.min(0.1, (jetzt - this.tZ) / 1000)); this.tZ = jetzt; }
		const gy = w.hoehe(kam.x, kam.z), yN = gy + w.h0;
		if (yN < GRENZE_N - 40 || kam.y - gy > 50) { if (this.gebaut) this.zeige(false); this.alt = true; this.lauf = null; this.sichtbarKacheln(kam); return; }
		if (this.gebaut && this.F !== Math.min(1.1, Math.max(0.15, w.Q.hz ?? 0.5))) this.abbauen();
		if (!this.gebaut) this.bauen();
		this.sichtbarKacheln(kam);
		const jetzt = performance.now();
		if (this.lauf) { // läuft noch: wenige Millisekunden weiterrechnen
			const bis = jetzt + 2.2; let e; do e = this.lauf.next(); while (!e.done && performance.now() < bis);
			if (e.done) this.lauf = null; return;
		}
		if (!this.alt && Math.hypot(kam.x - this.ort.x, kam.z - this.ort.z) < Math.max(3, Math.min(9, (this.tempo || 0) * 0.25)) && jetzt - this.zuletzt < 5000) { this.zeige(true); return; }
		this.tempo = Math.hypot(kam.x - this.ort.x, kam.z - this.ort.z) / Math.max(0.05, (jetzt - this.zuletzt) / 1000);
		this.lauf = this.fuelle(kam.x, kam.z); if (this.alt) { this.tempo = 0; for (const _ of this.lauf); this.lauf = null; }
		this.alt = false; this.zuletzt = jetzt; this.ort.set(kam.x, 0, kam.z);
	}
	// Kacheln mit Granit/Totholz nur in der Nähe zeichnen (Reichweite je Stufe)
	sichtbarKacheln(kam) {
		if (this.takt % 20 !== 0) return;
		const R = 230 + 650 * Math.min(1, this.F), w = this.w, K = w.K;
		for (const t of this.kachelListe) {
			if (t.weg) { this.kachelListe.delete(t); continue; }
			const d = Math.hypot((t.i + 0.5) * K - kam.x, (t.j + 0.5) * K - kam.z) - 125, an = d < R + (t.hzAn ? 60 : 0); t.hzAn = an;
			for (const m of t.hzMeshes || []) m.visible = an;
		}
	}

	*fuelle(cx, cz) {
		const w = this.w, K = w.K, A = this.arten, c = new THREE.Color();
		for (const k in A) A[k].n = 0;
		let t = null, ti = 1e9, tj = 1e9;
		const kachel = (x, z) => { const i = Math.floor(x / K), j = Math.floor(z / K); if (i !== ti || j !== tj) { ti = i; tj = j; t = w.kacheln.get(nr(i, j)); if (t && (t.zustand !== 'da' || t.unfertig || !t.hzK)) t = null; } return t; };
		const lege = (a, x, y, z, yaw, sx, sy, sz, r, g, b) => {
			if (a.n >= a.max) return; const n = a.n++, o = n * 16, co = Math.cos(yaw), si = Math.sin(yaw), M = a.mat;
			M[o] = sx * co; M[o + 1] = 0; M[o + 2] = -sx * si; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = sy; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = sz * si; M[o + 9] = 0; M[o + 10] = sz * co; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
			a.farbe[n * 3] = r; a.farbe[n * 3 + 1] = g; a.farbe[n * 3 + 2] = b;
		};
		const gruenA = (GRUEN - 0.35) / 0.65; // 0 Winter … 1 Sommer
		for (const k in A) {
			const a = A[k], R = a.R, s = a.s;
			for (let ia = Math.floor((cx - R) / s); ia <= Math.floor((cx + R) / s); ia++) {
				for (let ib = Math.floor((cz - R) / s); ib <= Math.floor((cz + R) / s) && a.n < a.max; ib++) {
					const x = (ia + 0.1 + streu(ia, ib, 1) * 0.8) * s, z = (ib + 0.1 + streu(ia, ib, 2) * 0.8) * s, d = Math.hypot(x - cx, z - cz); if (d > R) continue;
					const u = d / R; if (streu(ia, ib, 3) > 1 - u * u * u) continue; // nach außen dünner
					const tk = kachel(x, z); if (!tk) continue;
					const kl = this.klasse(tk, x, z); if (kl < 0) continue;
					let p = a.p[kl]; if (!p) continue;
					const y0 = w.hoehe(x, z), yN = y0 + w.h0; if (yN < GRENZE_N + 20) continue;
					const gross = streu(Math.floor(x / 9), Math.floor(z / 9), 11); // Flecken: Art steht in Gruppen
					const hz = (k === 'farn' ? smooth(0.35, 0.7, gross) : k === 'reit' ? 0.55 + 0.9 * gross : k === 'beere' ? 0.5 + gross : 1);
					p *= Math.min(1.4, hz); if (k === 'heide' && yN < 960) p *= smooth(760, 960, yN) * 0.4;
					if (k === 'reit' && kl === WALD) p *= 1 - smooth(0.3, 0.8, gross) * 0.8; if (k === 'beere' && yN > 1080) p *= 0.5; // Gipfelhochfläche: weniger Strauch
					if (streu(ia, ib, 4) > p) continue;
					if (!this.frei(tk, x, z)) continue;
					const hang = this.hang(tk, x, z); if (hang > 0.3 && k !== 'farn') continue; // steiler Fels: nichts
					const yaw = streu(ia, ib, 5) * 6.2832, e = 0.8 + streu(ia, ib, 6) * 0.45;
					if (k === 'reit') { // Wollreitgras: strohfarben, im Sommer grüne Horste; auf der Gipfelhochfläche niedriger (Borstgras)
						const grn = Math.min(1, gruenA * (0.15 + 0.7 * streu(ia, ib, 7))), hoeh = (yN > 1050 ? 0.5 + 0.2 * smooth(1050, 950, yN) : 1) * e * (kl === STROH ? 1.1 : 0.85);
						c.setRGB(0.86 + 0.12 * streu(ia, ib, 8) - 0.3 * grn, 0.76 + 0.1 * streu(ia, ib, 9) - 0.08 * grn, 0.5 + 0.08 * streu(ia, ib, 10) - 0.14 * grn, THREE.SRGBColorSpace);
						lege(a, x, y0 - 0.03, z, yaw, hoeh * 1.1, hoeh * (0.85 + 0.3 * streu(ia, ib, 12)), hoeh * 1.1, c.r, c.g, c.b);
					} else if (k === 'beere') {
						c.setRGB(0.78 + 0.3 * streu(ia, ib, 8), 0.82 + 0.25 * streu(ia, ib, 9), 0.7 + 0.2 * streu(ia, ib, 10), THREE.SRGBColorSpace); const q = (0.34 + 0.3 * streu(ia, ib, 12)) * (yN > 1050 ? 0.7 : 1), wi = 1 - gruenA; // Form ist 40 cm hoch bei 0,4 (vorher in voller Größe gesetzt: Sträucher über 1 m)
						c.r *= 1 + 0.55 * wi; c.g *= 1 - 0.12 * wi; // im Winter rötlich-braune Restblätter
						lege(a, x, y0 - 0.02, z, yaw, q, q * (0.8 + 0.3 * streu(ia, ib, 13)), q, c.r, c.g, c.b);
					} else if (k === 'farn') {
						const q = 0.5 + 0.55 * streu(ia, ib, 12); c.setRGB(0.8 + 0.25 * streu(ia, ib, 8) + 0.1 * (1 - gruenA), 0.85 + 0.2 * streu(ia, ib, 9) - 0.15 * (1 - gruenA), 0.65 + 0.2 * streu(ia, ib, 10), THREE.SRGBColorSpace);
						lege(a, x, y0 - 0.02, z, yaw, q, q * 0.9, q, c.r, c.g, c.b);
					} else { // Heide: im Sommer violett, im Winter graubraun
						const q = 0.35 + 0.45 * streu(ia, ib, 12); c.setRGB(1.0, 0.8 + 0.1 * streu(ia, ib, 9), 0.55 + 0.2 * streu(ia, ib, 10), THREE.SRGBColorSpace);
						lege(a, x, y0 - 0.02, z, yaw, q, q * 0.7, q, c.r, c.g, c.b);
					}
				}
				if (!(ia & 7)) yield;
			}
			// fertig: in die Instanzfelder kopieren und hochladen
			a.m.instanceMatrix.array.set(a.mat.subarray(0, a.n * 16)); a.m.instanceColor.array.set(a.farbe.subarray(0, a.n * 3)); a.m.count = a.n;
			a.m.instanceMatrix.needsUpdate = true; a.m.instanceColor.needsUpdate = true; a.m.visible = a.n > 0; yield;
		}
		yield* this.fuelleJung(cx, cz, kachel);
	}
	// Jungfichten (kleine Fichten 0,4–2,2 m) aus den Baummodellen der Welt: in Lücken, auf Totholzflächen und an der Waldgrenze
	*fuelleJung(cx, cz, kachel) {
		const w = this.w, K = w.K, F = this.F, arten = (w.fichtenArten || w.nadelArten).slice(0, 2); if (!arten.length || !w.baumArten) return;
		if (!this.jung) {
			this.jung = []; const max = Math.round(900 * F) + 120;
			for (const v of arten) for (const teil of w.baumArten[v].teile) {
				const mat = teil.mat.clone(); mat.onBeforeCompile = () => {}; mat.customProgramCacheKey = () => 'harz-jung' + (teil.blatt ? 'b' : 's'); mat.userData.geteilt = true;
				const m = new THREE.InstancedMesh(teil.geo, mat, max); m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.visible = false; m.name = 'harz-jung'; m.setColorAt(0, new THREE.Color(1, 1, 1)); w.scene.add(m);
				this.jung.push({ m, art: v, blatt: !!teil.blatt, max, n: 0 });
			}
		}
		const R = 70 * (0.55 + 0.45 * Math.min(1, F)), s = 3.3, q = new THREE.Quaternion(), M = new THREE.Matrix4(), o = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color(), pro = new Map();
		for (const j of this.jung) { j.n = 0; if (!pro.has(j.art)) pro.set(j.art, []); pro.get(j.art).push(j); }
		const zahl = new Map(arten.map(v => [v, 0]));
		for (let ia = Math.floor((cx - R) / s); ia <= Math.floor((cx + R) / s); ia++) {
			for (let ib = Math.floor((cz - R) / s); ib <= Math.floor((cz + R) / s); ib++) {
				const x = (ia + 0.1 + streu(ia, ib, 21) * 0.8) * s, z = (ib + 0.1 + streu(ia, ib, 22) * 0.8) * s, d = Math.hypot(x - cx, z - cz); if (d > R) continue;
				if (streu(ia, ib, 23) > 1 - (d / R) ** 2) continue;
				const tk = kachel(x, z); if (!tk) continue; const kl = this.klasse(tk, x, z); if (kl < 0) continue;
				const y0 = w.hoehe(x, z), yN = y0 + w.h0; if (yN < GRENZE_N + 30) continue;
				const gross = streu(Math.floor(x / 14), Math.floor(z / 14), 24), p = [0.2, 0.75, 0.4, 0][kl] * (0.4 + 1.2 * gross) * (yN > 1060 ? 0.5 : 1); if (streu(ia, ib, 25) > p) continue;
				if (this.hang(tk, x, z) > 0.3 || !this.frei(tk, x, z, true)) continue;
				const v = arten[Math.floor(streu(ia, ib, 26) * arten.length)], list = pro.get(v), h = 0.45 + 1.9 * Math.pow(streu(ia, ib, 27), 1.7), b = h * (0.32 + 0.1 * streu(ia, ib, 28)) * (w.baumArten[v].breite ? 1 / w.baumArten[v].breite * 0.3 : 1);
				for (const j of list) {
					if (j.n >= j.max) continue; q.setFromAxisAngle(OBEN, streu(ia, ib, 29) * 6.2832); M.compose(o.set(x, y0 - 0.1, z), q, sc.set(b * 1.9, h, b * 1.9)); j.m.setMatrixAt(j.n, M);
					j.m.setColorAt(j.n, j.blatt ? c.setRGB(0.27 + 0.08 * streu(ia, ib, 30), 0.35 + 0.08 * streu(ia, ib, 31), 0.3) : c.setRGB(1, 1, 1)); j.n++;
				}
			}
			if (!(ia & 3)) yield;
		}
		for (const j of this.jung) { j.m.count = j.n; j.m.instanceMatrix.needsUpdate = true; if (j.m.instanceColor) j.m.instanceColor.needsUpdate = true; j.m.visible = j.n > 0; }
	}

	// ---------- je Kachel fest: Granit, Totholz ----------
	*baueKachel(t) {
		if (AUS) return;
		for (let k = 0; k < 400 && !t.hzGeprueft && !t.weg; k++) yield; // Luftbild noch unterwegs: kurz warten
		const hatK = !!t.hzK; if (!this.w.baumArten || (!hatK && !this.bach.hatKachel(t))) return;
		const w = this.w, K = w.K, x0 = t.i * K, z0 = t.j * K, F = Math.min(1.1, Math.max(0.15, w.Q.hz ?? 0.5)); if (!this.pflanze) this.baueStoffe();
		const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), o = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color(), e = new THREE.Euler();
		const stein = [[], [], [], []], klippe = [[], []], stamm = [], stumpf = [], wurz = [], sammlung = { stein, klippe, stamm, stumpf, wurz };
		const eintragFels = (x, z, r, oben) => { // Sperrfläche: Achteck, wie Bank/Wartehäuschen (welt_amt.js baueSitze); sitz != 'haus' → man klettert bis 2,2 m hinauf
			const ring = []; for (let k = 0; k < 8; k++) ring.push(x + Math.cos(k * 0.7854 + 0.39) * r, z + Math.sin(k * 0.7854 + 0.39) * r);
			const box = [x - r, z - r, x + r, z + r], eintrag = { f: [ring], box, oben, kachel: t.nr, sitz: 'fels' };
			for (let cx = Math.floor((box[0] - 2) / 20); cx <= Math.floor((box[2] + 2) / 20); cx++) for (let cz = Math.floor((box[1] - 2) / 20); cz <= Math.floor((box[3] + 2) / 20); cz++) { const key = cx + ',' + cz; if (!w.zellen.has(key)) w.zellen.set(key, []); w.zellen.get(key).push(eintrag); t.zellen.add(key); }
		};
		const maxStein = Math.round(1500 * F), maxTot = Math.round(260 * F); let nSt = 0, nTot = 0;
		// --- Granit: 4-m-Raster ---
		for (let cb = 0; hatK && cb < 62; cb++) {
			for (let ca = 0; ca < 62 && nSt < maxStein; ca++) {
				const x = x0 + (ca + 0.1 + 0.8 * streu(t.nr, cb * 100 + ca, 40)) * 4, z = z0 + (cb + 0.1 + 0.8 * streu(t.nr, cb * 100 + ca, 41)) * 4;
				const kl = this.klasse(t, x, z), hang = this.hang(t, x, z), y0 = w.hoehe(x, z), yN = y0 + w.h0; if (kl < 0 || yN < GRENZE_N + 40) continue;
				let p = [0.012, 0.03, 0.1, 0.6][kl] + Math.max(0, hang - 0.1) * 2.2; if (yN > 1040 && kl === GRAS) p += 0.07 + 0.08 * smooth(1040, 1120, yN);
				p *= (0.45 + 1.4 * streu(Math.floor(x / 23), Math.floor(z / 23), 42)) * F * (0.35 + 0.65 * smooth(450, 900, yN)); if (streu(t.nr, cb * 100 + ca, 43) > p) continue;
				if (!this.frei(t, x, z, true)) continue;
				const dicht = kl === FELS || hang > 0.2, n = dicht ? 2 + Math.floor(streu(t.nr, cb * 100 + ca, 44) * 6) : 1, grosse = (kl === FELS || hang > 0.3) && streu(t.nr, cb * 100 + ca, 45) < 0.14 && yN > 520;
				if (grosse) { const k = Math.floor(streu(t.nr, ca * 77 + cb, 46) * 2), r = 1.1 + streu(t.nr, ca * 77 + cb, 47) * 1.1; this.setzeFels(t, klippe[k], x, z, r, 1, 0.9 + 0.3 * streu(ca, cb, 48), 0.9 + 0.3 * streu(ca, cb, 49), streu(ca, cb, 50) * 6.2832, eintragFels, 1.6); nSt += 8; continue; }
				for (let b = 0; b < n && nSt < maxStein; b++) {
					const a = streu(t.nr + b, cb * 100 + ca, 51) * 6.2832, d = b ? 0.8 + streu(t.nr + b, cb * 100 + ca, 52) * (dicht ? 4.5 : 2) : 0, bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d;
					if (b && !this.frei(t, bx, bz, true)) continue;
					const lg = streu(t.nr + b, ca * 31 + cb, 53), r = (0.3 + 1.0 * lg * lg + (yN > 1000 ? 0.15 : 0)) * (b ? 0.8 : 1) * (kl === GRAS || kl === FELS ? 1.1 : 0.85);
					this.setzeFels(t, stein[Math.floor(streu(t.nr + b, ca * 31 + cb, 54) * 4)], bx, bz, r, 0.8 + 0.5 * streu(t.nr + b, ca, 55), 0.7 + 0.5 * streu(t.nr + b, cb, 56), 0.8 + 0.5 * streu(t.nr + b, ca + cb, 57), streu(t.nr + b, ca * 9 + cb, 58) * 6.2832, eintragFels, 0.55); nSt++;
				}
			}
			if (!(cb & 7)) yield;
		}
		// --- Totholz: um stehende tote Fichten (Art 2) und auf Strohflächen ---
		const B = t.baeume, tot = new Set(w.totArten || []);
		const lege = (x, z, h, bild) => { // ein umgestürzter Stamm samt Wurzelteller / Stumpf
			const a = streu(Math.round(x * 10), Math.round(z * 10), 60) * 6.2832, l = Math.min(9, Math.max(2.5, h * (0.45 + 0.4 * streu(Math.round(x), Math.round(z), 61)))), r = 0.1 + l * 0.022 * (0.7 + 0.6 * streu(Math.round(z), Math.round(x), 62));
			const dx = Math.cos(a), dz = Math.sin(a), x1 = x + dx * l, z1 = z + dz * l; if (!this.frei(t, x, z, true) || !this.frei(t, x1, z1) || !this.frei(t, (x + x1) / 2, (z + z1) / 2)) return;
			const g0 = w.hoehe(x, z), g1 = w.hoehe(x1, z1), g2 = w.hoehe((x + x1) / 2, (z + z1) / 2), gm = Math.min(g0, g1, g2 + 0.05), tilt = Math.max(-0.45, Math.min(0.45, (g1 - g0) / l));
			const dir = new THREE.Vector3(dx, tilt, dz).normalize(); q.setFromUnitVectors(OBEN, dir); m4.compose(o.set(x, Math.max(g0 - 0.1, gm) + r * 0.55, z), q, sc.set(r, l, r)); stamm.push(m4.clone(), 0.75 + 0.35 * streu(Math.round(x), Math.round(z), 63));
			nTot++;
			if (bild) { const s = 0.55 + r * 2.6; q.setFromAxisAngle(OBEN, Math.atan2(-dx, -dz)); m4.compose(o.set(x - dx * 0.1, g0 - 0.2 * s, z - dz * 0.1), q, sc.set(s, s, s)); wurz.push(m4.clone(), 0.8 + 0.3 * streu(Math.round(z), Math.round(x), 64)); }
		};
		if (hatK && B && tot.size) for (let n = 0; n < B.length / 10 && nTot < maxTot; n++) {
			const o10 = n * 10; if (!tot.has(B[o10 + 6])) continue; const x = B[o10], z = B[o10 + 2], h = B[o10 + 3], r = streu(Math.round(x * 3), Math.round(z * 3), 65);
			if (r < 0.1 * F) lege(x + (r * 10 - 0.5) * 4, z + (streu(n, 1, 66) - 0.5) * 4, h, streu(n, 2, 66) < 0.5);
			else if (r < 0.22 * F + 0.1 * F) { const sx = x + (streu(n, 3, 66) - 0.5) * 6, sz = z + (streu(n, 4, 66) - 0.5) * 6; if (this.frei(t, sx, sz, true)) { const rr = 0.14 + 0.28 * streu(n, 5, 66); q.setFromAxisAngle(OBEN, streu(n, 6, 66) * 6.2832); m4.compose(o.set(sx, w.hoehe(sx, sz) - 0.06, sz), q, sc.set(rr, 0.35 + 1.1 * streu(n, 7, 66), rr)); stumpf.push(m4.clone(), 0.8 + 0.3 * streu(n, 8, 66)); } }
			if (!(n & 63)) yield;
		}
		for (let cb = 0; hatK && cb < 50 && nTot < maxTot; cb++) for (let ca = 0; ca < 50; ca++) { // Strohflächen: einzelne Windwürfe und Stümpfe
			const x = x0 + (ca + streu(t.nr, cb * 100 + ca, 67)) * 5, z = z0 + (cb + streu(t.nr, cb * 100 + ca, 68)) * 5; if (this.klasse(t, x, z) !== STROH) continue;
			const p = streu(t.nr, cb * 100 + ca, 69); if (p < 0.028 * F) lege(x, z, 18, p < 0.01 * F);
			else if (p < 0.05 * F) { if (!this.frei(t, x, z, true)) continue; const rr = 0.14 + 0.26 * streu(ca, cb, 70); q.setFromAxisAngle(OBEN, streu(ca, cb, 71) * 6.2832); m4.compose(o.set(x, w.hoehe(x, z) - 0.06, z), q, sc.set(rr, 0.3 + 1.2 * streu(ca, cb, 72), rr)); stumpf.push(m4.clone(), 0.8 + 0.3 * streu(ca, cb, 73)); }
			if (!(ca & 31) && !(cb & 3)) yield;
		}
		// --- Ilse im Ilsetal: Wasserband, Blöcke im Wasser und am Ufer ---
		const bm = this.bach.baue(t), meshes = t.hzMeshes = [];
		if (bm) {
			meshes.push(...bm.meshes);
			for (const i of bm.punkte) {
				const g = this.bach.gefaelle(i), lam = 0.45 + 2.0 * smooth(0.04, 0.22, g), n = Math.floor(lam + streu(i, 5, 91)), b = this.bach.b[i];
				for (let k = 0; k < n && nSt < maxStein * 1.5; k++) {
					const off = (streu(i, k + 6, 91) - 0.5) * b * 1.7, along = (streu(i, k + 9, 91) - 0.5) * 4, bi = Math.max(0, i - 1), bc = Math.min(this.bach.n - 1, i + 1), dx = this.bach.x[bc] - this.bach.x[bi], dz = this.bach.z[bc] - this.bach.z[bi], l = Math.hypot(dx, dz) || 1;
					const bx = this.bach.x[i] + (-dz / l) * off + (dx / l) * along, bz = this.bach.z[i] + (dx / l) * off + (dz / l) * along;
					if (Math.floor((bx - x0) / K) !== 0 || Math.floor((bz - z0) / K) !== 0 || !this.frei(t, bx, bz, false)) continue;
					const lg = streu(i, k + 12, 91), r = (0.5 + 1.5 * lg * lg + (g > 0.12 ? 0.45 : 0)) * 0.95;
					if (this.w.bruecken?.naechste?.(bx, bz, r + 0.4)) continue; // kein Fels, der durch ein Brückendeck ragt (01.01.2027)
					if (this.w.ilse?.bereit && this.w.ilse.nass(bx, bz, r * 0.75)) continue; // Fahrrinne für den Gummireifen bleibt frei (01.01.2027)
					this.setzeFels(t, stein[Math.floor(streu(i, k + 15, 91) * 4)], bx, bz, r, 0.85 + 0.4 * streu(i, k, 92), 0.7 + 0.5 * streu(i, k, 93), 0.85 + 0.4 * streu(i, k, 94), streu(i, k, 95) * 6.2832, eintragFels, 0.55, true); nSt++;
				}
			}
		}
		// --- Meshes ---
		const F2 = this.formen, wirft = (w.Q.haus || 0) >= 2;
		const mach = (geo, mat, liste, name, schatten) => {
			const n = liste.length / 2; if (!n) return; const im = new THREE.InstancedMesh(geo, mat, n);
			for (let k = 0; k < n; k++) { im.setMatrixAt(k, liste[k * 2]); const h = liste[k * 2 + 1]; im.setColorAt(k, Array.isArray(h) ? c.setRGB(h[0], h[1], h[2]) : c.setRGB(h, h, h * 0.98)); }
			im.name = name; im.castShadow = !!schatten && wirft; im.receiveShadow = true; im.computeBoundingSphere(); w.ziel.add(im); meshes.push(im);
		};
		stein.forEach((l, k) => mach(F2.block[k], this.fels, l, 'harz-granit', false)); // kleine Blöcke werfen keinen Schatten (spart den Schattenpass, kaum sichtbar) klippe.forEach((l, k) => mach(F2.klippe[k], this.fels, l, 'harz-klippe', true));
		mach(F2.stamm, this.holz, stamm, 'harz-totholz', false); mach(F2.stumpf, this.holz, stumpf, 'harz-stumpf', false); mach(F2.wurzel, this.holz, wurz, 'harz-wurzel', false);
		t.hzAn = true; this.kachelListe.add(t); t.hzZahl = { stein: nSt, tot: nTot };
		void sammlung; void e;
	}
	// Block/Klippe eintragen: Lage am Boden (tiefster Punkt unter dem Block), Neigung leicht mit dem Hang, Kollision ab 0,6 m Radius
	setzeFels(t, liste, x, z, r, bx, by, bz, yaw, eintragFels, kollAb, wasser = false) {
		const w = this.w, g = [w.hoehe(x, z), w.hoehe(x + r * 0.7, z), w.hoehe(x - r * 0.7, z), w.hoehe(x, z + r * 0.7), w.hoehe(x, z - r * 0.7)], gm = Math.min(...g), gx = (g[1] - g[2]) / (1.4 * r), gz = (g[3] - g[4]) / (1.4 * r);
		const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan(-gz) * 0.5 + (streu(Math.round(x), Math.round(z), 74) - 0.5) * 0.25, yaw, Math.atan(gx) * 0.5 + (streu(Math.round(z), Math.round(x), 75) - 0.5) * 0.25, 'YXZ'));
		const m = new THREE.Matrix4().compose(new THREE.Vector3(x, gm + r * by * 0.1 + 0.02, z), q, new THREE.Vector3(r * bx, r * by, r * bz));
		// Farbton nach Fotos: im Laub-/Fichtenwald und am Bach dick bemoost (leuchtend grün auf den Kuppen), am Gipfel warm graubraun mit rostfarbener Krustenflechte
		const yN = gm + w.h0, h = 0.86 + 0.28 * streu(Math.round(x * 3), Math.round(z * 3), 76), moos = Math.min(1, (1 - smooth(700, 920, yN)) * (0.3 + 0.7 * streu(Math.round(x), Math.round(z * 2), 77)) + (wasser ? 0.55 : 0)), warm = smooth(900, 1080, yN) * 0.8;
		liste.push(m, [h * (1.04 - 0.16 * moos + 0.1 * warm), h * (1 + 0.04 * moos - 0.04 * warm), h * (0.97 - 0.3 * moos - 0.12 * warm)]);
		if (r >= kollAb * 0.5 + 0.1 && r * Math.max(bx, bz) >= 0.55) eintragFels(x, z, r * Math.max(bx, bz) * 0.8, gm + r * by * 0.85);
	}
}
