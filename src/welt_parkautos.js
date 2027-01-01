// Geparkte Autos aus dem Luftbild: Lage, Größe, Drehung und Lackfarbe hat werkzeug/autos_luftbild.py gemessen,
// werkzeug/baue_stadt.py legt sie je Kachel ab (Feld "autos": je Auto 7 Zahlen, siehe baueKachel).
// Gezeichnet wird in zwei Stufen, damit es am Handy läuft:
//   fern  = je Kachel ein einziges Gitter mit sehr einfachen Autos (zwei Kästen), ein Zeichenaufruf
//   nah   = rund um die Kamera die schöneren Modelle (Kombi, Limousine, Kompakter, Lieferwagen, Lkw-Kasten) aus
//           einem festen Vorrat, je Bauform ein Zeichenaufruf – nur auf den Stufen mittel und hoch
// Seit 12.12.2026 gibt es für Pkw eine dritte, feine Stufe: Die nächsten Autos (je nach Qualität 14 bis 80 Stück im Umkreis von
// 45 bis 90 m, siehe feinGrenze) haben die runde Hülle der spielbaren Autos (karosserie.js, parkGitter: gleiche Form, aber sparsam,
// rund 3000 Dreiecke) statt aufgezogener Kästen; je Bauform gibt es mehrere Modelle (VARIANTEN). Lack und Scheiben der Nah-Stufe
// spiegeln das kleine Himmelsbild der Autos.
// Die Autos leuchten nachts nicht (keine Lichter, kein Glühen). Zusammenstöße laufen über welt.blockiert():
// Jedes Auto wird wie ein kleiner Hausgrundriss in das Gitter der Welt eingetragen.
import * as THREE from 'three';
import { parkGitter, spiegelMaterial } from './fahrzeuge/karosserie.js';
import { MODELLE } from './fahrzeuge/modelle.js';

const OBEN = new THREE.Vector3(0, 1, 0);
// Bauformen: Länge, Breite (Meter) des Modells; das gemessene Auto wird darauf gestreckt (in Grenzen).
const FORM = [
	{ name: 'kompakt', L: 4.2, B: 1.78, haube: 1.05, dachEnde: 0.5, heckFuss: 0.12, heckHoehe: 0.95, dachY: 1.46 },
	{ name: 'limousine', L: 4.7, B: 1.8, haube: 1.35, dachEnde: 1.45, heckFuss: 0.8, heckHoehe: 0.98, dachY: 1.43 },
	{ name: 'kombi', L: 4.75, B: 1.8, haube: 1.3, dachEnde: 0.3, heckFuss: 0.1, heckHoehe: 0.95, dachY: 1.45 },
	{ name: 'lieferwagen', L: 5.4, B: 2.0 },
	{ name: 'kasten', L: 8.0, B: 2.5 },
];
// Modelle je Pkw-Bauform (Namen aus fahrzeuge/modelle.js); welches ein Auto bekommt, hängt an seiner Lage (bleibt also immer gleich)
const VARIANTEN = [['golf8', 'golf7'], ['e90'], ['passatb7', 'leonst', 'a4allroad']];
const DUNKEL = 0x16181b, GLAS = 0x1b232a, HELL = 0xdedfd8, ROT = 0x7e1512, FELGE = 0x9da2a8, PLANE = 0xd8d6cc;

// Sammelt einfache Körper zu einem Gitter. lack = 1: Diese Flächen nehmen die Lackfarbe des einzelnen Autos an.
class Bau {
	constructor() { this.p = []; this.n = []; this.c = []; this.l = []; this.farbe = new THREE.Color(); }
	dazu(geo, hex, lack = 0) {
		const g = geo.index ? geo.toNonIndexed() : geo;
		this.farbe.set(hex);
		this.p.push(...g.attributes.position.array); this.n.push(...g.attributes.normal.array);
		for (let i = 0; i < g.attributes.position.count; i++) { this.c.push(this.farbe.r, this.farbe.g, this.farbe.b); this.l.push(lack); }
		return this;
	}
	kasten(b, h, l, x, y, z, hex, lack = 0) { return this.dazu(new THREE.BoxGeometry(b, h, l).translate(x, y, z), hex, lack); }
	// Seitenprofil (Punkte [z, y]) über die Breite b aufziehen; oben auf (1 - schmal) einziehen (für die Scheiben)
	profil(punkte, b, hex, lack = 0, schmal = 0, yUnten = 0, yOben = 1) {
		const form = new THREE.Shape();
		punkte.forEach(([z, y], i) => { if (i) form.lineTo(z, y); else form.moveTo(z, y); });
		form.closePath();
		const g = new THREE.ExtrudeGeometry(form, { depth: b, bevelEnabled: false });
		g.translate(0, 0, -b / 2); g.rotateY(-Math.PI / 2);
		if (schmal) {
			const e = g.attributes.position;
			for (let i = 0; i < e.count; i++) e.setX(i, e.getX(i) * (1 - schmal * THREE.MathUtils.clamp((e.getY(i) - yUnten) / (yOben - yUnten), 0, 1)));
			g.computeVertexNormals();
		}
		return this.dazu(g, hex, lack);
	}
	raeder(achsen, spur, r = 0.32) {
		for (const z of achsen) for (const s of [-1, 1]) {
			this.dazu(new THREE.CylinderGeometry(r, r, 0.2, 10).rotateZ(Math.PI / 2).translate(s * spur, r, z), DUNKEL);
			this.dazu(new THREE.CircleGeometry(r * 0.6, 8).rotateY(s * Math.PI / 2).translate(s * (spur + 0.105), r, z), FELGE);
		}
		return this;
	}
	gitter() {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aLack', new THREE.Float32BufferAttribute(this.l, 1));
		g.userData.geteilt = true; g.computeBoundingSphere();
		return g;
	}
}

// Schönes Modell eines Pkw (Fahrtrichtung +Z, steht auf y = 0), im Stil der spielbaren Autos, aber mit wenigen Dreiecken.
function bauePkw(f) {
	const b = new Bau(), v = f.L / 2, h = -f.L / 2, zA = v - f.haube, zHeck = h + f.heckFuss, B = f.B;
	b.profil([[h + 0.05, 0.24], [v - 0.08, 0.24], [v, 0.38], [v, 0.6], [v - 0.12, 0.76], [zA, 0.95], [zHeck, f.heckHoehe], [h + 0.02, 0.86], [h, 0.5], [h, 0.36]], B, 0xffffff, 1);
	const zDv = zA - 0.72, zDh = h + f.dachEnde, bk = B - 0.2;
	b.profil([[zHeck + 0.02, 0.93], [zA - 0.02, 0.93], [zDv, f.dachY], [zDh, f.dachY]], bk, GLAS, 0, 0.17, 0.93, f.dachY);
	b.kasten(bk * 0.83 + 0.04, 0.04, zDv - zDh + 0.06, 0, f.dachY + 0.02, (zDv + zDh) / 2, 0xffffff, 1);
	const zM = (zA + zHeck) / 2 - 0.05;
	for (const s of [-1, 1]) {
		for (const [z, breit] of [[zM, 0.1], [zDh + 0.1, 0.16]]) b.dazu(new THREE.BoxGeometry(0.035, 0.55, breit).rotateZ(s * 0.245).translate(s * bk / 2 * 0.925, 1.19, z), 0xffffff, 1);
		b.kasten(0.14, 0.09, 0.07, s * (B / 2 + 0.04), 0.99, zA - 0.12, 0xffffff, 1);
		b.kasten(0.4, 0.11, 0.05, s * 0.58, 0.64, v - 0.03, HELL);
		b.kasten(0.36, 0.13, 0.05, s * 0.62, 0.78, h + 0.015, ROT);
	}
	b.kasten(0.75, 0.12, 0.04, 0, 0.5, v, DUNKEL); b.kasten(1.3, 0.1, 0.04, 0, 0.34, v - 0.02, DUNKEL);
	b.kasten(B - 0.3, 0.2, f.L - 0.5, 0, 0.16, 0, DUNKEL); // dunkler Unterboden: Das Auto wirkt auch ohne Schatten aufgesetzt
	b.raeder([v - 0.9, h + 0.95], B / 2 - 0.11);
	return b.gitter();
}
function baueLieferwagen(f) {
	const b = new Bau(), v = f.L / 2, h = -f.L / 2, B = f.B, hoch = 2.25;
	b.profil([[h, 0.3], [v - 0.05, 0.3], [v, 0.45], [v, 0.85], [v - 0.55, 1.15], [v - 1.25, hoch - 0.12], [v - 1.5, hoch], [h + 0.05, hoch], [h, hoch - 0.1]], B, 0xffffff, 1);
	b.dazu(new THREE.BoxGeometry(B - 0.24, 0.02, 0.98).rotateX(-0.93).translate(0, 1.56, v - 0.9), GLAS);
	for (const s of [-1, 1]) {
		b.kasten(0.02, 0.5, 0.75, s * (B / 2 + 0.005), 1.5, v - 1.75, GLAS);
		b.kasten(0.16, 0.2, 0.08, s * (B / 2 + 0.07), 1.35, v - 1.25, DUNKEL);
		b.kasten(0.34, 0.14, 0.05, s * 0.72, 0.72, v - 0.02, HELL);
		b.kasten(0.12, 0.4, 0.04, s * (B / 2 - 0.1), 1.0, h, ROT);
	}
	b.kasten(B - 0.1, 0.22, 0.06, 0, 0.42, v, DUNKEL); b.kasten(B - 0.3, 0.22, f.L - 0.5, 0, 0.19, 0, DUNKEL);
	b.raeder([v - 1.0, h + 1.2], B / 2 - 0.11, 0.35);
	return b.gitter();
}
function baueKasten(f) { // Lkw: Fahrerhaus in dunklem Grau, Kofferaufbau in der gemessenen Farbe
	const b = new Bau(), v = f.L / 2, h = -f.L / 2, B = f.B;
	b.kasten(B, 2.35, f.L - 2.2, 0, 2.2, -1.05, 0xffffff, 1);
	b.kasten(B - 0.1, 1.9, 1.9, 0, 1.55, v - 0.95, 0x8d9296);
	b.kasten(B - 0.24, 0.75, 0.03, 0, 1.95, v, GLAS);
	for (const s of [-1, 1]) { b.kasten(0.02, 0.6, 0.9, s * (B / 2 - 0.04), 1.95, v - 0.75, GLAS); b.kasten(0.3, 0.14, 0.05, s * 0.85, 0.85, v, HELL); b.kasten(0.14, 0.3, 0.04, s * (B / 2 - 0.15), 0.95, h, ROT); }
	b.kasten(B - 0.5, 0.5, f.L - 0.4, 0, 0.72, 0, DUNKEL);
	b.raeder([v - 1.2, h + 1.6, h + 2.7], B / 2 - 0.14, 0.48);
	return b.gitter();
}
// Sehr einfache Fassung für die Ferne und für schwache Geräte: Wagenkörper + Scheiben + Dach + Räder, Maße 1 × 1 (wird je Auto gestreckt).
function baueEinfach(kasten) {
	const b = new Bau();
	if (kasten) { b.kasten(1, 1.9, 1, 0, 1.25, 0, 0xffffff, 1); b.kasten(0.92, 0.5, 1.004, 0, 1.6, 0, GLAS); b.kasten(0.94, 0.3, 0.98, 0, 0.15, 0, DUNKEL); }
	else { // Pkw (seit 12.12.2026 mit Seitenlinie statt zwei Kästen): schräge Haube und Scheiben, eingezogene Kabine, vier Räder – rund 190 Dreiecke
		b.profil([[-0.5, 0.36], [-0.49, 0.26], [0.485, 0.26], [0.5, 0.4], [0.5, 0.6], [0.47, 0.76], [0.24, 0.94], [-0.45, 0.95], [-0.5, 0.84]], 1, 0xffffff, 1);
		b.profil([[-0.44, 0.93], [0.23, 0.93], [0.07, 1.43], [-0.33, 1.43]], 0.9, GLAS, 0, 0.17, 0.93, 1.43);
		b.kasten(0.72, 0.035, 0.38, 0, 1.44, -0.13, 0xffffff, 1);
		b.kasten(0.9, 0.2, 0.9, 0, 0.17, 0, DUNKEL);
		for (const z of [0.3, -0.29]) for (const s of [-1, 1]) b.dazu(new THREE.CylinderGeometry(1, 1, 1, 8).rotateZ(Math.PI / 2).scale(0.11, 0.32, 0.072).translate(s * 0.45, 0.32, z), DUNKEL);
	}
	return b.gitter();
}

export class ParkAutos {
	constructor(welt) {
		this.welt = welt; this.ort = new THREE.Vector3(1e9, 0, 1e9);
		this.nah = { value: 0 }; // Umkreis, in dem die schönen Modelle stehen (die einfachen blenden sich dort aus)
		// Lackfarbe je Auto: Nur Flächen mit aLack = 1 nehmen sie an, Scheiben, Reifen und Leuchten behalten ihre Farbe.
		const flick = fern => sh => {
			sh.uniforms.uKam = welt.U.kam; sh.uniforms.uAutoNah = this.nah;
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLack;\nuniform vec3 uKam;\nuniform float uAutoNah;')
				.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb = mix(color.rgb, vColor.rgb, clamp(aLack, 0.0, 1.0));\n#endif')
				.replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 fuss = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); if (distance(fuss.xz, uKam.xz) ${fern ? '<' : '>='} uAutoNah) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`);
		};
		this.stoffFern = new THREE.MeshLambertMaterial({ vertexColors: true });
		this.stoffFern.onBeforeCompile = flick(true); this.stoffFern.customProgramCacheKey = () => 'parkauto-fern'; this.stoffFern.userData.geteilt = true;
		this.stoffNah = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12 });
		// Nah-Stufe: Glanz je Fläche (aLack: 1 = Lack glänzt, -1 = Scheibe spiegelt, 0 = matt wie Reifen und Kunststoff), dazu das Himmelsbild der Autos
		const flickNah = flick(false);
		this.stoffNah.onBeforeCompile = sh => {
			flickNah(sh);
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLack;').replace('#include <color_vertex>', '#include <color_vertex>\nvLack = aLack;');
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLack;')
				.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vLack > 0.5 ? 0.3 : vLack < -0.5 ? 0.07 : 0.6;')
				.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vLack > 0.5 ? 0.3 : vLack < -0.5 ? 0.65 : 0.12;');
		};
		this.stoffNah.customProgramCacheKey = () => 'parkauto-nah2'; this.stoffNah.userData.geteilt = true;
		spiegelMaterial(this.stoffNah, 0.8);
		this.einfach = [baueEinfach(false), baueEinfach(true)];
		this.vorrat = null; // entsteht erst, wenn die Stufe schöne Modelle zulässt (spart am Handy Speicher)
	}
	baueVorrat() {
		// Plätze im Vorrat: 0 … 2 = einfache Pkw je Bauform (aufgezogenes Profil), 3 = Lieferwagen, 4 = Lkw-Kasten, ab 5 die feinen Pkw
		// mit runder Hülle (this.platz[Bauform] = Plätze ihrer Varianten).
		const pkw = (typ, v) => { try { const g = parkGitter(MODELLE[VARIANTEN[typ][v]], FORM[typ].L, FORM[typ].B); g.userData.geteilt = true; return g; } catch (e) { console.warn('Parkauto', VARIANTEN[typ][v], e); return bauePkw(FORM[typ]); } };
		// Je Bauform entsteht die erste Variante sofort (je ca. 40 ms), die weiteren nacheinander im Hintergrund; bis dahin steht dort die erste.
		const geos = [bauePkw(FORM[0]), bauePkw(FORM[1]), bauePkw(FORM[2]), baueLieferwagen(FORM[3]), baueKasten(FORM[4])], spaeter = [];
		this.platz = VARIANTEN.map((liste, typ) => { let erste = null; return liste.map((name, v) => { if (v === 0) erste = pkw(typ, 0); else spaeter.push([geos.length, typ, v]); return geos.push(erste) - 1; }); });
		const naechste = () => { const q = spaeter.shift(); if (!q) return; this.vorrat[q[0]].geometry = pkw(q[1], q[2]); setTimeout(naechste, 350); };
		setTimeout(naechste, 1200);
		this.vorrat = geos.map((g, n) => {
			const m = new THREE.InstancedMesh(g, this.stoffNah, n === 3 || n === 4 ? 50 : n < 3 ? 160 : 80);
			m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
			this.welt.scene.add(m); return m;
		});
	}

	// Autos einer Kachel: daten = je Auto [x, z (Dezimeter ab Kachelecke), Fahrtrichtung (Grad), Länge, Breite (cm), Bauform, Lack (0xRRGGBB)]
	baueKachel(t, daten) {
		const anzahl = daten ? Math.floor(daten.length / 7) : 0;
		if (!anzahl) return;
		const w = this.welt, K = w.K, x0 = t.i * K, z0 = t.j * K;
		const A = t.parkautos = new Float32Array(anzahl * 12); // x, y, z, Richtung, Nick, Wank, Maß quer, Maß längs, Bauform, r, g, b
		const farbe = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), ort = new THREE.Vector3(), mass = new THREE.Vector3();
		const zahl = [0, 0];
		for (let n = 0; n < anzahl; n++) zahl[daten[n * 7 + 5] >= 3 ? 1 : 0]++;
		const fern = zahl.map((z, k) => z ? new THREE.InstancedMesh(this.einfach[k], this.stoffFern, z) : null), nr = [0, 0];
		for (let n = 0; n < anzahl; n++) {
			const o = n * 7, x = x0 + daten[o] / 10, z = z0 + daten[o + 1] / 10, richtung = daten[o + 2] * Math.PI / 180;
			const L = daten[o + 3] / 100, B = daten[o + 4] / 100, typ = Math.min(4, daten[o + 5]), f = FORM[typ];
			const sin = Math.sin(richtung), cos = Math.cos(richtung), hl = L / 2 - 0.5, hb = B / 2 - 0.2;
			// Boden unter Bug, Heck und den Seiten: Das Auto steht geneigt wie das Gelände
			const h = (px, pz) => { const g = w.bodenRoh(px, pz); return Math.max(w.hoehe(px, pz) - 0.08, (w.sonder?.belagBei(px, pz, g) || g).y); }; // sichtbarer Boden samt Pflaster (vorher das rohe Gelände: Räder 3 cm im Belag oder 6 cm darüber)
			const vorn = h(x + sin * hl, z + cos * hl), hinten = h(x - sin * hl, z - cos * hl);
			const links = h(x + cos * hb, z - sin * hb), rechts = h(x - cos * hb, z + sin * hb);
			const y = (vorn + hinten + links + rechts) / 4;
			const nick = THREE.MathUtils.clamp(Math.atan2(vorn - hinten, hl * 2), -0.35, 0.35), wank = THREE.MathUtils.clamp(Math.atan2(links - rechts, hb * 2), -0.3, 0.3);
			farbe.setHex(daten[o + 6], THREE.SRGBColorSpace);
			// schönes Modell: nur maßvoll strecken, damit Räder rund bleiben; Lkw-Kasten folgt der gemessenen Länge
			const sx = typ === 4 ? THREE.MathUtils.clamp(B / f.B, 0.85, 1.1) : THREE.MathUtils.clamp(B / f.B, 0.92, 1.08);
			const sz = typ === 4 ? THREE.MathUtils.clamp(L / f.L, 0.8, 1.55) : THREE.MathUtils.clamp(L / f.L, 0.88, 1.12);
			A.set([x, y, z, richtung, nick, wank, sx, sz, typ, farbe.r, farbe.g, farbe.b], n * 12);
			const k = typ >= 3 ? 1 : 0;
			q.setFromEuler(e.set(-nick, richtung, wank));
			m.compose(ort.set(x, y, z), q, mass.set(f.B * sx, typ === 4 ? 1.35 : 1, f.L * sz));
			fern[k].setMatrixAt(nr[k], m); fern[k].setColorAt(nr[k], farbe); nr[k]++;
			// Zusammenstöße: Grundriss des Autos wie ein Haus eintragen (welt.blockiert, Kamera-Sicht)
			const a = f.L * sz / 2, c = f.B * sx / 2, ring = [];
			for (const [u, s] of [[a, c], [a, -c], [-a, -c], [-a, c]]) ring.push(x + sin * u + cos * s, z + cos * u - sin * s);
			const box = [Math.min(ring[0], ring[2], ring[4], ring[6]), Math.min(ring[1], ring[3], ring[5], ring[7]), Math.max(ring[0], ring[2], ring[4], ring[6]), Math.max(ring[1], ring[3], ring[5], ring[7])];
			const eintrag = { f: [ring], box, oben: y + (typ === 4 ? 3.4 : typ === 3 ? 2.3 : 1.5), kachel: t.nr, auto: true };
			for (let cx = Math.floor((box[0] - 2) / 20); cx <= Math.floor((box[2] + 2) / 20); cx++) for (let cz = Math.floor((box[1] - 2) / 20); cz <= Math.floor((box[3] + 2) / 20); cz++) {
				const key = cx + ',' + cz; if (!w.zellen.has(key)) w.zellen.set(key, []); w.zellen.get(key).push(eintrag); t.zellen.add(key);
			}
		}
		t.autosFern = fern.filter(Boolean);
		for (const g of t.autosFern) {
			g.castShadow = false; g.receiveShadow = true; g.instanceMatrix.needsUpdate = true; g.instanceColor.needsUpdate = true; g.computeBoundingSphere();
			t.gruppe.add(g);
		}
		this.alt = true;
	}

	// Einmal pro Bild: die nächsten Autos als schöne Modelle hinstellen (wie bei den Bäumen), der Rest bleibt einfach.
	update(kam) {
		const Q = this.welt.Q;
		if (!this.alt && Math.hypot(kam.x - this.ort.x, kam.z - this.ort.z) < 4) return;
		this.ort.copy(kam); this.alt = false;
		let nah = Q.autoNah || 0;
		if (nah > 0 && !this.vorrat) this.baueVorrat();
		if (!this.vorrat) { this.nah.value = 0; return; }
		const zaehler = this.vorrat.map(() => 0);
		if (nah > 0) {
			const w = this.welt, K = w.K, reich = nah + 5, treffer = [];
			for (let i = Math.floor((kam.x - reich) / K); i <= Math.floor((kam.x + reich) / K); i++) for (let j = Math.floor((kam.z - reich) / K); j <= Math.floor((kam.z + reich) / K); j++) {
				const t = w.kacheln.get((i + 512) * 1024 + (j + 512)); if (!t || t.zustand !== 'da' || !t.parkautos) continue;
				const A = t.parkautos;
				for (let o = 0; o < A.length; o += 12) { const dd = Math.hypot(A[o] - kam.x, A[o + 2] - kam.z); if (dd < reich) treffer.push({ A, o, dd }); }
			}
			treffer.sort((a, b) => a.dd - b.dd);
			const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), ort = new THREE.Vector3(), mass = new THREE.Vector3(), farbe = new THREE.Color();
			// Feine Pkw (runde Hülle): nur die nächsten, je nach Qualitätsstufe (mittel 14 Stück bis 45 m, hoch 36 bis 60 m, ultra 80 bis 90 m)
			const feinZahl = Q.autoZahl > 200 ? 80 : Q.autoZahl > 100 ? 36 : 14, feinWeit = Q.autoZahl > 200 ? 90 : Q.autoZahl > 100 ? 60 : 45;
			let n = 0, fein = 0;
			for (const { A, o, dd } of treffer) {
				let typ = A[o + 8];
				if (typ < 3 && dd < feinWeit && fein < feinZahl) { // naher Pkw: feines Modell, welches hängt an der Lage (bleibt also gleich)
					const liste = this.platz[typ], platz = liste[(Math.abs(Math.round(A[o] * 3.1 + A[o + 2] * 7.3)) >>> 0) % liste.length];
					if (zaehler[platz] < this.vorrat[platz].instanceMatrix.count) { typ = platz; fein++; }
				}
				const teil = this.vorrat[typ], k = zaehler[typ];
				if (n >= Q.autoZahl || k >= teil.instanceMatrix.count) { nah = Math.min(nah, Math.max(0, dd - 5)); break; } // Vorrat voll: Umkreis schrumpft
				q.setFromEuler(e.set(-A[o + 4], A[o + 3], A[o + 5]));
				m.compose(ort.set(A[o], A[o + 1], A[o + 2]), q, mass.set(A[o + 6], 1, A[o + 7]));
				teil.setMatrixAt(k, m); teil.setColorAt(k, farbe.setRGB(A[o + 9], A[o + 10], A[o + 11]));
				zaehler[typ]++; n++;
			}
		}
		this.nah.value = nah;
		this.vorrat.forEach((teil, v) => { teil.count = zaehler[v]; teil.visible = zaehler[v] > 0; teil.castShadow = (Q.autoNah || 0) > 0; teil.instanceMatrix.needsUpdate = true; if (teil.instanceColor) teil.instanceColor.needsUpdate = true; });
	}
}
