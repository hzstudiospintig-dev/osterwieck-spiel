// Die scharfe Spielwelt aus Amtsdaten, in Kacheln zu 250 m, die beim Laufen und Fahren nachgeladen werden:
// Häuser aus dem amtlichen 3D-Gebäudemodell (echte Lage, Höhe, Dachform, Dachfarbe aus dem Luftbild),
// Gelände aus dem amtlichen Höhenmodell, Boden aus dem amtlichen Luftbild, Straßen, Wasser und Bäume
// aus OpenStreetMap. Fassaden, Fenster und Dachziegel werden erzeugt. Daten baut werkzeug/baue_stadt.py.
// Koordinaten: x = Osten, y = Höhe, z = Süden. Ursprung = Kreuzung an der Ilse.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

// ---------- kleine Helfer ----------
// Zufall, der für dasselbe Haus immer gleich ausfällt (damit alle Mitspieler dieselbe Stadt sehen).
function zufall(text) {
	let h = 1779033703;
	for (let i = 0; i < text.length; i++) { h = Math.imul(h ^ text.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
	return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

// Sammelt viele Flächen zu einem einzigen Gitter (schnell zu zeichnen).
class Sammler {
	constructor() { this.pos = []; this.norm = []; this.uv = []; this.farbe = []; this.idx = []; this.n = 0; }
	ecke(x, y, z, nx, ny, nz, u, v, f) {
		this.pos.push(x, y, z); this.norm.push(nx, ny, nz); this.uv.push(u, v); this.farbe.push(f.r, f.g, f.b);
		return this.n++;
	}
	dreieck(a, b, c) { this.idx.push(a, b, c); }
	viereck(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
	gitter(material, schatten = true, wirft = false) {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
		g.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.farbe, 3));
		g.setIndex(this.idx);
		const m = new THREE.Mesh(g, material); m.receiveShadow = schatten; m.castShadow = wirft;
		m.visible = this.idx.length > 0; // leere Gitter kosten sonst unnötig Zeichenaufrufe
		return m;
	}
}

// Malt ein Muster auf eine kleine Leinwand und macht daraus eine kachelbare Oberfläche.
const musterLager = new Map();
function muster(breite, hoehe, male, renderer) {
	const marke = breite + 'x' + hoehe + male.toString();
	if (musterLager.has(marke)) return musterLager.get(marke);
	const t = maleMuster(breite, hoehe, male, renderer); t.userData.geteilt = true;
	musterLager.set(marke, t);
	return t;
}
function maleMuster(breite, hoehe, male, renderer) {
	const c = document.createElement('canvas'); c.width = breite; c.height = hoehe;
	male(c.getContext('2d'), breite, hoehe);
	const t = new THREE.CanvasTexture(c);
	t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = renderer.capabilities.getMaxAnisotropy();
	return t;
}
function koerne(x, w, h, staerke, r = zufall('korn')) {
	const bild = x.getImageData(0, 0, w, h), d = bild.data;
	for (let i = 0; i < d.length; i += 4) { const k = (r() - 0.5) * staerke; d[i] += k; d[i + 1] += k; d[i + 2] += k; }
	x.putImageData(bild, 0, 0);
}

const F = hex => new THREE.Color(hex);
const PUTZ = [0xf2efe6, 0xe9e1cf, 0xf0e3b8, 0xd9d6cf, 0xe8cfc4, 0xcfd8cc, 0xdcc9a8, 0xf4f1ea, 0xc9c4b8, 0xe6d7b0].map(F);
const GEFACH = [0xf3efe4, 0xf0e6c8, 0xe7d3a1, 0xf5f2ea].map(F);
const DACH = [0xa8452f, 0xb5523a, 0x9a3c2a, 0xbb5a3c, 0x7a4a38, 0x5a5350, 0x444446, 0xa64a33].map(F);
const WEISS = F(0xffffff);

const nr = (i, j) => (i + 512) * 1024 + (j + 512); // Kachel-Nummer aus Spalte und Zeile

export class Welt {
	constructor(scene, camera, renderer, { sonne, himmelLicht } = {}) {
		this.scene = scene; this.camera = camera; this.renderer = renderer; this.sonne = sonne; this.himmelLicht = himmelLicht;
		this.geladen = false; this.echteSchatten = true; this.radius = 430;
		this.h0 = 0; this.K = 250; this.zellen = new Map();
		this.kacheln = new Map();      // Kachel-Nummer → { i, j, zustand, gruppe, h, staemme, wege, zellen }
		this.bauSchlange = [];         // geladene Kacheln, die noch gebaut werden müssen (eine pro Bild)
		this.unterwegs = 0; this.weit = 650; this.fein = true; this.letztePflege = 0;
		this.ziel = scene; this.akt = null;
		this._ziel = new THREE.Vector3();
	}

	async lade() {
		const antwort = await fetch('daten/stadt/index.json');
		if (!antwort.ok) throw new Error('Weltdaten fehlen (daten/stadt/index.json).');
		const d = await antwort.json();
		this.index = d; this.K = d.kachel; this.h0 = d.h0; this.radius = d.halb - 30; this.quellenText = d.quellen;
		this.nK = d.halb / d.kachel;
		this.baueLicht();
		// weite Fläche außen herum, damit der Rand nicht ins Leere fällt
		const aussen = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000), new THREE.MeshStandardMaterial({ color: 0x6f8752, roughness: 1 }));
		aussen.rotation.x = -Math.PI / 2; aussen.position.y = Math.min(...d.grob.h) / 100 - 3; aussen.receiveShadow = true; this.scene.add(aussen);
		// die Kacheln rund um die Mitte müssen stehen, bevor es losgeht
		this.pflege(0, 0, true);
		await new Promise(fertig => { const warte = () => { this.pflege(0, 0, true); this.baueNaechste(); if (this.bereit(0, 0)) fertig(); else setTimeout(warte, 30); }; warte(); });
		this.geladen = true;
	}

	// ---------- Schnittstelle zum Spiel ----------
	update() {
		if (!this.sonne || !this.index) return;
		// Kacheln rund um die Kamera nachladen, weit entfernte wieder abbauen
		this.pflege(this.camera.position.x, this.camera.position.z);
		this.baueNaechste();
		// Der Schattenbereich wandert mit der Kamera mit.
		this.camera.getWorldDirection(this._ziel).multiplyScalar(40).add(this.camera.position);
		const s = 1.0; // auf ganze Meter runden, damit die Schatten nicht flimmern
		this._ziel.set(Math.round(this._ziel.x / s) * s, 0, Math.round(this._ziel.z / s) * s);
		this._ziel.y = this.boden(this._ziel.x, this._ziel.z).y;
		this.sonne.target.position.copy(this._ziel);
		this.sonne.position.copy(this._ziel).addScaledVector(this.sonnenRichtung, 320);
		this.sonne.target.updateMatrixWorld();
	}
	// Bildqualität umstellen (Stufen stehen in main.js): Schatten, Sichtweite (= wie weit Kacheln geladen werden), Bodenbild-Schärfe.
	qualitaet(q) {
		const s = this.sonne;
		if (s) {
			s.castShadow = q.schatten > 0;
			if (q.schatten > 0) {
				if (s.shadow.mapSize.x !== q.schatten) { s.shadow.mapSize.set(q.schatten, q.schatten); s.shadow.map?.dispose(); s.shadow.map = null; }
				const k = s.shadow.camera; k.left = -q.feld; k.right = q.feld; k.top = q.feld; k.bottom = -q.feld; k.updateProjectionMatrix();
			}
		}
		this.weit = q.weit; this.fein = q.schatten >= 2048;
		if (this.scene.fog) { this.scene.fog.far = q.weit * 1.05; this.scene.fog.near = q.weit * 0.45; }
	}

	// ---------- Kacheln laden, bauen, abbauen ----------
	gibtEs(i, j) { return i >= -this.nK && i < this.nK && j >= -this.nK && j < this.nK; }
	pflege(px, pz, sofort = false) {
		const jetzt = performance.now();
		if (!sofort && jetzt - this.letztePflege < 300) return;
		this.letztePflege = jetzt;
		const K = this.K, ci = Math.floor(px / K), cj = Math.floor(pz / K), reich = Math.ceil(this.weit / K);
		const wunsch = [];
		for (let i = ci - reich; i <= ci + reich; i++) for (let j = cj - reich; j <= cj + reich; j++) {
			if (!this.gibtEs(i, j)) continue;
			const d = Math.hypot((i + 0.5) * K - px, (j + 0.5) * K - pz);
			if (d <= this.weit + K * 0.5 && !this.kacheln.has(nr(i, j))) wunsch.push({ i, j, d });
		}
		wunsch.sort((a, b) => a.d - b.d);
		for (const w of wunsch) { if (this.unterwegs >= 4) break; this.hole(w.i, w.j); }
		for (const t of [...this.kacheln.values()]) {
			if (t.zustand !== 'da') continue;
			if (Math.hypot((t.i + 0.5) * K - px, (t.j + 0.5) * K - pz) > this.weit + K * 1.6) this.entferne(t);
		}
	}
	async hole(i, j) {
		const t = { i, j, nr: nr(i, j), zustand: 'laedt', gruppe: null, h: null, staemme: [], wege: [], zellen: new Set() };
		this.kacheln.set(t.nr, t); this.unterwegs++;
		try {
			const antwort = await fetch(`daten/stadt/k_${i}_${j}.json`);
			if (!antwort.ok) throw new Error('Kachel fehlt');
			t.daten = await antwort.json(); t.h = t.daten.h; t.wege = t.daten.wege;
			t.zustand = 'daten'; this.bauSchlange.push(t);
		} catch (e) { console.warn('Kachel', i, j, e); this.kacheln.delete(t.nr); }
		this.unterwegs--;
	}
	// Baut höchstens eine Kachel pro Aufruf, die nächste zur Kamera zuerst (damit das Bild nicht stockt).
	baueNaechste() {
		if (!this.bauSchlange.length) return;
		const K = this.K, px = this.geladen ? this.camera.position.x : 0, pz = this.geladen ? this.camera.position.z : 0;
		let best = 0, nah = Infinity;
		this.bauSchlange.forEach((t, n) => { const d = Math.hypot((t.i + 0.5) * K - px, (t.j + 0.5) * K - pz); if (d < nah) { nah = d; best = n; } });
		const t = this.bauSchlange.splice(best, 1)[0], d = t.daten;
		t.gruppe = new THREE.Group(); this.ziel = t.gruppe; this.akt = t;
		t.zustand = 'da'; // ab jetzt liefert boden() die genauen Höhen dieser Kachel
		this.baueBoden(t);
		this.baueHaeuser(d.haeuser);
		this.baueWege({ wege: d.wege, wasser: d.wasser, zaeune: d.zaeune, flaechen: [] });
		this.baueGruen({ baeume: d.baeume, flaechen: [] });
		this.scene.add(t.gruppe);
		t.daten = null; this.ziel = this.scene; this.akt = null;
	}
	entferne(t) {
		this.scene.remove(t.gruppe);
		t.gruppe.traverse(o => {
			if (!o.isMesh) return;
			o.geometry.dispose();
			if (o.material.map && !o.material.map.userData.geteilt) o.material.map.dispose();
			o.material.dispose();
		});
		for (const k of t.zellen) { const rest = this.zellen.get(k)?.filter(e => e.kachel !== t.nr); if (rest?.length) this.zellen.set(k, rest); else this.zellen.delete(k); }
		this.kacheln.delete(t.nr);
	}

	// Geländehöhe: aus der geladenen Kachel (alle 5 m ein Wert), sonst aus dem groben Raster (alle 50 m).
	hoehe(x, z) {
		const K = this.K, i = Math.floor(x / K), j = Math.floor(z / K), t = this.kacheln.get(nr(i, j));
		if (t && t.zustand === 'da') {
			const sch = this.index.schritt, n = K / sch + 1, h = t.h;
			const fx = Math.min((x - i * K) / sch, n - 1.001), fz = Math.min((z - j * K) / sch, n - 1.001);
			const a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, o = b * n + a;
			return ((h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + n] * (1 - u) + h[o + n + 1] * u) * v) / 100;
		}
		const g = this.index.grob, n = g.n, h = g.h, halb = this.index.halb;
		const fx = THREE.MathUtils.clamp((x + halb) / g.schritt, 0, n - 1.001), fz = THREE.MathUtils.clamp((z + halb) / g.schritt, 0, n - 1.001);
		const a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, o = b * n + a;
		return ((h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + n] * (1 - u) + h[o + n + 1] * u) * v) / 100;
	}
	boden(x, z) { return { y: this.hoehe(x, z) }; }
	// Stehen die Kachel an dieser Stelle und ihre acht Nachbarn?
	bereit(x = 0, z = 0) {
		if (!this.index) return false;
		const ci = Math.floor(x / this.K), cj = Math.floor(z / this.K);
		for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
			if (this.gibtEs(i, j) && this.kacheln.get(nr(i, j))?.zustand !== 'da') return false;
		}
		return true;
	}
	laedt() { return !this.geladen || this.unterwegs > 0 || this.bauSchlange.length > 0; }
	quellen() { return this.quellenText || ''; }

	// Steht an (x, z) ein Haus oder ein Baumstamm im Weg? r = Abstand, den man halten muss.
	blockiert(x, z, r = 0.35) {
		const zelle = this.zellen.get(Math.floor(x / 20) + ',' + Math.floor(z / 20));
		if (zelle) for (const haus of zelle) {
			if (x < haus.box[0] - r || x > haus.box[2] + r || z < haus.box[1] - r || z > haus.box[3] + r) continue;
			for (const ring of haus.f) {
				let drin = false;
				for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
					const ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1];
					if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) drin = !drin;
					// Abstand zur Kante
					const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
					const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
					if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r) return haus;
				}
				if (drin) return haus;
			}
		}
		const hier = this.kacheln.get(nr(Math.floor(x / this.K), Math.floor(z / this.K)));
		if (hier) for (const s of hier.staemme) if (Math.abs(s[0] - x) < 1.5 && Math.abs(s[1] - z) < 1.5 && Math.hypot(s[0] - x, s[1] - z) < r + 0.3) return s;
		return null;
	}
	// Verdeckt ein Haus die Sicht auf diesen Punkt? (für die Kamera)
	sichtBlockiert(x, y, z) {
		const haus = this.blockiert(x, z, 0.25);
		return !!haus && (!haus.oben || y < haus.oben);
	}

	// Stellplätze am Straßenrand nahe der Mitte: [{x, y, z, richtung}]. Erst Autos, dann Startpunkte für Spieler.
	stellplaetze(anzahl) {
		const kandidaten = [];
		const wege = []; for (const t of this.kacheln.values()) if (t.zustand === 'da') wege.push(...t.wege);
		for (const w of wege) {
			if (!['residential', 'unclassified', 'service', 'living_street'].includes(w.k) || w.b < 3) continue;
			const p = w.p;
			for (let i = 0; i < p.length - 2; i += 2) {
				const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz);
				if (l < 9 || Math.hypot(p[i], p[i + 1]) > 320) continue;
				for (let s = 5; s < l - 4; s += 8) {
					const rx = -dz / l, rz = dx / l; // quer zur Straße
					const seite = (kandidaten.length % 2) ? 1 : -1;
					const x = p[i] + dx / l * s + rx * seite * (w.b / 2 - 1.05), z = p[i + 1] + dz / l * s + rz * seite * (w.b / 2 - 1.05);
					const d = Math.hypot(x, z);
					if (d < 22 || d > 260 || this.blockiert(x, z, 2.4)) continue;
					kandidaten.push({ x, z, d, richtung: Math.atan2(dx * -seite, dz * -seite), fuss: [x + rx * seite * 2.2, z + rz * seite * 2.2] });
				}
			}
		}
		kandidaten.sort((a, b) => a.d - b.d);
		const wahl = [];
		for (const k of kandidaten) {
			if (wahl.every(w => Math.hypot(w.x - k.x, w.z - k.z) >= 9)) wahl.push(k);
			if (wahl.length >= anzahl) break;
		}
		return wahl.map(k => ({ x: k.x, y: this.boden(k.x, k.z).y, z: k.z, richtung: k.richtung }));
	}
	sucheFlaechen(cx, cz, anzahl) { return this.stellplaetze(anzahl); }
	zuLatLon(pos) { // grobe Umrechnung für Anzeige/Tests
		const m = this.index.mitte;
		return { lat: m.lat - pos.z / 111320, lon: m.lon + pos.x / (111320 * Math.cos(m.lat * Math.PI / 180)) };
	}

	// ---------- Licht, Himmel, Schatten ----------
	baueLicht() {
		const r = this.renderer, s = this.sonne;
		r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
		r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.62;
		this.sonnenRichtung = new THREE.Vector3(-0.55, 0.62, 0.42).normalize(); // Nachmittagssonne aus Südwest
		if (s) {
			s.intensity = 3.4; s.color.set(0xfff1dc); s.castShadow = true;
			s.shadow.mapSize.set(4096, 4096);
			const k = s.shadow.camera; k.left = -150; k.right = 150; k.top = 150; k.bottom = -150; k.near = 10; k.far = 700; k.updateProjectionMatrix();
			s.shadow.bias = -0.0003; s.shadow.normalBias = 0.35;
			this.scene.add(s.target);
		}
		if (this.himmelLicht) { this.himmelLicht.intensity = 1.25; this.himmelLicht.color.set(0xcfe2ff); this.himmelLicht.groundColor.set(0x8a8468); }
		const himmel = new Sky(); himmel.scale.setScalar(25000);
		const u = himmel.material.uniforms;
		u.turbidity.value = 4.5; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.8;
		u.sunPosition.value.copy(this.sonnenRichtung);
		this.scene.add(himmel);
		this.scene.background = null;
		this.scene.fog = new THREE.Fog(0xbfd3e4, this.weit * 0.45, this.weit * 1.05);
	}

	// ---------- Boden: Gelände der Kachel, darauf das Luftbild ----------
	baueBoden(t) {
		const K = this.K, sch = this.index.schritt, n = K / sch + 1, x0 = t.i * K, z0 = t.j * K;
		const pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), idx = [];
		for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
			const o = b * n + a;
			pos[o * 3] = x0 + a * sch; pos[o * 3 + 1] = t.h[o] / 100 - 0.08; pos[o * 3 + 2] = z0 + b * sch;
			uv[o * 2] = a / (n - 1); uv[o * 2 + 1] = 1 - b / (n - 1);   // Bild oben = Norden
		}
		for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) { const o = b * n + a; idx.push(o, o + n, o + 1, o + 1, o + n, o + n + 1); }
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
		g.computeVertexNormals();
		const mat = new THREE.MeshStandardMaterial({ color: 0x6f8752, roughness: 1 });
		new THREE.TextureLoader().load(`daten/stadt/b_${t.i}_${t.j}${this.fein ? '' : '_k'}.jpg`, bild => {
			if (!this.kacheln.has(t.nr)) { bild.dispose(); return; } // Kachel ist schon wieder weg
			bild.colorSpace = THREE.SRGBColorSpace; bild.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
			mat.map = bild; mat.color.set(0xffffff); mat.needsUpdate = true;
		});
		const m = new THREE.Mesh(g, mat); m.receiveShadow = true;
		this.ziel.add(m);
	}

	// ---------- Häuser ----------
	baueHaeuser(haeuser) {
		const R = this.renderer;
		const putzTex = muster(256, 256, (x, w, h) => { x.fillStyle = '#f4f4f2'; x.fillRect(0, 0, w, h); koerne(x, w, h, 16); }, R);
		// Fachwerk: eine Kachel = 4 Gefache breit (ca. 4,8 m), ein Stockwerk hoch. Balken dunkelbraun.
		const fachTex = muster(512, 320, (x, w, h) => {
			x.fillStyle = '#f6f3ea'; x.fillRect(0, 0, w, h); koerne(x, w, h, 10);
			const balken = '#4a3324', gb = w / 4;
			x.fillStyle = balken;
			x.fillRect(0, 0, w, 22); x.fillRect(0, h - 26, w, 26);                 // Rähm oben, Schwelle unten
			for (let i = 0; i < 4; i++) x.fillRect(i * gb - 9, 0, 18, h);           // Ständer
			x.fillRect(w - 9, 0, 9, h);
			x.fillRect(gb, h * 0.58, gb * 2, 14);                                   // Brüstungsriegel unter den Fenstern
			x.strokeStyle = balken; x.lineWidth = 15;                              // Streben in den äußeren Gefachen
			x.beginPath(); x.moveTo(12, h - 26); x.lineTo(gb - 12, 22); x.stroke();
			x.beginPath(); x.moveTo(w - 12, h - 26); x.lineTo(w - gb + 12, 22); x.stroke();
			x.fillRect(0, h * 0.5, gb, 12); x.fillRect(w - gb, h * 0.5, gb, 12);
		}, R);
		const dachTex = muster(256, 256, (x, w, h) => {
			x.fillStyle = '#e9e9e9'; x.fillRect(0, 0, w, h);
			const reihen = 4, spalten = 5, rh = h / reihen, sb = w / spalten;
			for (let r = 0; r < reihen; r++) for (let c = -1; c <= spalten; c++) {
				const vx = c * sb + (r % 2 ? sb / 2 : 0), y = r * rh;
				const g = x.createLinearGradient(0, y, 0, y + rh); g.addColorStop(0, '#c9c9c9'); g.addColorStop(0.75, '#f3f3f3'); g.addColorStop(1, '#9d9d9d');
				x.fillStyle = g; x.beginPath(); x.roundRect(vx + 1.5, y, sb - 3, rh - 1, [0, 0, 12, 12]); x.fill();
			}
			koerne(x, w, h, 18);
		}, R);
		// Fenster und Türen: ein Bild mit vier Feldern (Fenster weiß, Fenster Fachwerk, Haustür, Garagentor)
		const oeffTex = muster(512, 512, (x) => {
			const fenster = (ox, oy, rahmen) => {
				x.fillStyle = rahmen; x.fillRect(ox, oy, 256, 256);
				const g = x.createLinearGradient(ox, oy, ox + 256, oy + 256); g.addColorStop(0, '#8fa9bd'); g.addColorStop(0.45, '#33475a'); g.addColorStop(1, '#1c2a38');
				x.fillStyle = g; x.fillRect(ox + 22, oy + 22, 212, 196);
				x.fillStyle = 'rgba(255,255,255,0.16)'; x.beginPath(); x.moveTo(ox + 22, oy + 150); x.lineTo(ox + 150, oy + 22); x.lineTo(ox + 200, oy + 22); x.lineTo(ox + 22, oy + 200); x.fill();
				x.fillStyle = rahmen; x.fillRect(ox + 121, oy + 22, 14, 196); x.fillRect(ox + 22, oy + 84, 212, 10);
				x.fillStyle = '#b9b6ad'; x.fillRect(ox, oy + 226, 256, 30); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(ox, oy + 222, 256, 5);
			};
			fenster(0, 0, '#f4f4f0'); fenster(256, 0, '#efe8d8');
			// Haustür
			x.fillStyle = '#3c2a1e'; x.fillRect(0, 256, 256, 256); x.fillStyle = '#6b4a30'; x.fillRect(20, 272, 216, 240);
			x.fillStyle = '#573a25'; x.fillRect(44, 300, 76, 90); x.fillRect(136, 300, 76, 90); x.fillRect(44, 408, 168, 84);
			x.fillStyle = '#243240'; x.fillRect(52, 308, 60, 74); x.fillRect(144, 308, 60, 74);
			x.fillStyle = '#d7c27a'; x.fillRect(206, 392, 14, 26);
			// Garagentor
			x.fillStyle = '#d9d9d6'; x.fillRect(256, 256, 256, 256); x.fillStyle = '#bdbdb9';
			for (let i = 0; i < 6; i++) x.fillRect(266, 270 + i * 40, 236, 4);
			x.fillStyle = '#8c8c88'; x.fillRect(374, 420, 20, 8);
		}, R);

		const putz = new Sammler(), fach = new Sammler(), dach = new Sammler(), oeff = new Sammler(), sockel = new Sammler();
		const sockelFarbe = F(0x77736c);
		for (const h of haeuser) {
			const z = zufall(h.id), klein = h.a < 28, garage = h.a < 48 && h.h < 3.6;
			const altstadt = Math.hypot(h.m[0], h.m[1] + 240) < 340;
			const istFach = !klein && !garage && h.a < 280 && h.h < 9.8 && z() < (altstadt ? 0.55 : 0.07);
			const wandFarbe = istFach ? GEFACH[Math.floor(z() * GEFACH.length)] : (klein || garage ? PUTZ[3 + Math.floor(z() * 3)] : PUTZ[Math.floor(z() * PUTZ.length)]);
			const zufallsDach = h.a > 600 ? F(0x6d6d70) : DACH[Math.floor(z() * DACH.length)];
			// echte Dachfarbe aus dem Luftbild, etwas aufgehellt (das Ziegelmuster dunkelt ab)
			const dachFarbe = h.c ? new THREE.Color().setRGB(h.c[0] / 255, h.c[1] / 255, h.c[2] / 255, THREE.SRGBColorSpace).multiplyScalar(1.25) : zufallsDach;
			const ziel = istFach ? fach : putz;
			// die längste Wand bekommt die Haustür bzw. das Garagentor
			let laengste = null; for (const w of h.w) if (w.e - w.u > 1.9 && (!laengste || w.b > laengste.b)) laengste = w;
			if (garage) { laengste = null; for (const w of h.w) if (w.e - w.u > 1.9 && w.b > 2.5 && (!laengste || w.b < laengste.b)) laengste = w; }

			for (const w of h.w) {
				const ox = w.o[0], oz = w.o[1], rx = w.r[0], rz = w.r[1], nx = w.n[0], nz = w.n[1];
				const hoch = Math.max(0.1, w.e - w.u), breit = Math.max(0.01, w.b);
				const stock = Math.max(1, Math.round(hoch / 2.75)), stockH = hoch / stock;
				const kacheln = Math.max(1, Math.round(breit / 4.8));
				const basis = ziel.n;
				for (let i = 0; i < w.p.length; i += 2) {
					const u = w.p[i], y = w.p[i + 1], unten = y - w.u < 0.02;
					const tu = istFach ? u / breit * kacheln : u / 2.5, tv = istFach ? (y - w.u) / stockH : (y - w.u) / 2.5;
					ziel.ecke(ox + rx * u, y - this.h0 - (unten ? 1.5 : 0), oz + rz * u, nx, 0, nz, tu, tv, wandFarbe);
				}
				for (let i = 0; i < w.t.length; i += 3) ziel.dreieck(basis + w.t[i], basis + w.t[i + 1], basis + w.t[i + 2]);
				if (klein || hoch < 2.1 || breit < 1.5) continue;

				// Öffnungen liegen 4 cm vor der Wand
				const vor = 0.045, y0 = w.u - this.h0;
				// Liegt der Punkt (u, y über Wandfuß) wirklich auf der Wandfläche? (Giebel und schräge Wände)
				const aufWand = (u, y) => {
					let drin = false; const yy = y + w.u;
					for (let i = 0, j = w.p.length - 2; i < w.p.length; j = i, i += 2) {
						const au = w.p[i], ay = w.p[i + 1], bu = w.p[j], by = w.p[j + 1];
						if ((ay > yy) !== (by > yy) && u < (bu - au) * (yy - ay) / (by - ay) + au) drin = !drin;
					}
					return drin;
				};
				const feld = (uMitte, yUnten, b, hh, spalte, zeile) => {
					const u0 = uMitte - b / 2, u1 = uMitte + b / 2, tx = spalte * 0.5, ty = 1 - zeile * 0.5;
					const rand = 0.12; // Öffnung nur setzen, wenn sie samt Rand ganz auf der Wand liegt
					if (!aufWand(u0 - rand, yUnten + 0.05) || !aufWand(u1 + rand, yUnten + 0.05) || !aufWand(u0 - rand, yUnten + hh + rand) || !aufWand(u1 + rand, yUnten + hh + rand)) return;
					const p = (u, y, tu, tv) => oeff.ecke(ox + rx * u + nx * vor, y0 + y, oz + rz * u + nz * vor, nx, 0, nz, tu, tv, WEISS);
					// Reihenfolge so, dass die Vorderseite nach außen zeigt
					oeff.viereck(p(u1, yUnten, tx + 0.004, ty - 0.496), p(u0, yUnten, tx + 0.496, ty - 0.496), p(u0, yUnten + hh, tx + 0.496, ty - 0.004), p(u1, yUnten + hh, tx + 0.004, ty - 0.004));
				};
				if (garage) { if (w === laengste) feld(breit / 2, 0, Math.min(2.5, breit - 0.5), Math.min(2.1, hoch - 0.2), 1, 1); continue; }
				if (!istFach && breit > 1.2) { // dunkler Sockel
					const p = (u, y) => sockel.ecke(ox + rx * u + nx * 0.02, y0 + y, oz + rz * u + nz * 0.02, nx, 0, nz, u / 2, y / 2, sockelFarbe);
					sockel.viereck(p(breit, -1.5), p(0, -1.5), p(0, 0.45), p(breit, 0.45));
				}
				const gefach = breit / (kacheln * 4);
				const plaetze = istFach ? Math.floor(breit / gefach + 0.01) : Math.max(1, Math.round(breit / 2.7));
				const platzB = breit / plaetze;
				const tuerPlatz = w === laengste ? Math.floor(plaetze / 2) : -1;
				for (let s = 0; s < stock; s++) for (let k = 0; k < plaetze; k++) {
					if (istFach && (k % 4 === 0 || k % 4 === 3)) { if (!(s === 0 && k === tuerPlatz)) continue; } // Gefache mit Strebe bleiben zu
					const mitte = (k + 0.5) * platzB;
					if (s === 0 && k === tuerPlatz) { feld(mitte, 0, Math.min(1.05, platzB - 0.2), Math.min(2.1, stockH - 0.25), 0, 1); continue; }
					if (!istFach && z() < 0.1) continue; // hin und wieder eine Lücke
					const fb = istFach ? Math.min(0.82, platzB - 0.3) : Math.min(1.1, platzB - 0.7), fh = Math.min(istFach ? 1.05 : 1.35, stockH - 1.25);
					if (fb < 0.45 || fh < 0.5) continue;
					feld(mitte, s * stockH + (istFach ? stockH * 0.44 : 0.95), fb, fh, istFach ? 1 : 0, 0);
				}
			}
			for (const fl of h.d) {
				const basis = dach.n, eben = fl.n[1] > 0.985, farbe = eben && !h.c ? F(0x8a8a8c) : dachFarbe;
				for (let i = 0, j = 0; i < fl.p.length; i += 3, j += 2) dach.ecke(fl.p[i], fl.p[i + 1] - this.h0, fl.p[i + 2], fl.n[0], fl.n[1], fl.n[2], fl.uv[j] / 1.25, fl.uv[j + 1] / 1.25, farbe);
				for (let i = 0; i < fl.t.length; i += 3) dach.dreieck(basis + fl.t[i], basis + fl.t[i + 1], basis + fl.t[i + 2]);
			}
			// für Zusammenstöße und Kamera vormerken
			let box = [Infinity, Infinity, -Infinity, -Infinity];
			for (const ring of h.f) for (let i = 0; i < ring.length; i += 2) { box[0] = Math.min(box[0], ring[i]); box[1] = Math.min(box[1], ring[i + 1]); box[2] = Math.max(box[2], ring[i]); box[3] = Math.max(box[3], ring[i + 1]); }
			const eintrag = { f: h.f, box, oben: h.g - this.h0 + h.h + 4, kachel: this.akt.nr };
			for (let cx = Math.floor((box[0] - 2) / 20); cx <= Math.floor((box[2] + 2) / 20); cx++) for (let cz = Math.floor((box[1] - 2) / 20); cz <= Math.floor((box[3] + 2) / 20); cz++) {
				const k = cx + ',' + cz; if (!this.zellen.has(k)) this.zellen.set(k, []); this.zellen.get(k).push(eintrag); this.akt.zellen.add(k);
			}
		}
		const M = THREE.MeshStandardMaterial;
		this.ziel.add(
			putz.gitter(new M({ map: putzTex, vertexColors: true, roughness: 0.95 }), true, true),
			fach.gitter(new M({ map: fachTex, vertexColors: true, roughness: 0.9 }), true, true),
			dach.gitter(new M({ map: dachTex, vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), true, true),
			sockel.gitter(new M({ map: putzTex, vertexColors: true, roughness: 1 }), true, false),
			oeff.gitter(new M({ map: oeffTex, vertexColors: true, roughness: 0.25, metalness: 0.1 }), true, false),
		);
	}

	// ---------- Straßen, Wege, Wasser, Flächen ----------
	// Legt ein Band der Breite b entlang einer Linie aufs Gelände.
	// ys (optional): feste Höhe je Punkt der Linie statt Geländehöhe (Wasser läuft unter Brücken hindurch).
	// aussen (optional): Breite des Gehweg-Bands darunter; die Fahrbahn liegt dann genau in dessen Ebene.
	band(s, p, b, hoch, farbe, kachel = 3, ys = null, aussen = b) {
		const pkt = [];
		for (let i = 0; i < p.length - 2; i += 2) { // lange Stücke unterteilen, damit das Band dem Gelände folgt
			const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], teile = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 4));
			for (let t = 0; t < teile; t++) pkt.push([p[i] + dx * t / teile, p[i + 1] + dz * t / teile, ys ? ys[i / 2] + (ys[i / 2 + 1] - ys[i / 2]) * t / teile : 0]);
		}
		pkt.push([p[p.length - 2], p[p.length - 1], ys ? ys[ys.length - 1] : 0]);
		let weg = 0, vorher = -1;
		for (let i = 0; i < pkt.length; i++) {
			const a = pkt[Math.max(0, i - 1)], c = pkt[Math.min(pkt.length - 1, i + 1)];
			let dx = c[0] - a[0], dz = c[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
			if (i) weg += Math.hypot(pkt[i][0] - pkt[i - 1][0], pkt[i][1] - pkt[i - 1][1]);
			const lx = pkt[i][0] - dz * b / 2, lz = pkt[i][1] + dx * b / 2, rx = pkt[i][0] + dz * b / 2, rz = pkt[i][1] - dx * b / 2;
			// Mitte und Ränder einzeln aufs Gelände legen; am Hang gilt die höhere Seite, damit nichts im Boden versinkt
			const ym = ys ? pkt[i][2] : this.boden(pkt[i][0], pkt[i][1]).y; let yl = ym, yr = ym;
			if (!ys) { // Höhe an den Außenrändern messen (nie tiefer als die Mitte), dazwischen gerade verbinden
				const al = Math.max(this.boden(pkt[i][0] - dz * aussen / 2, pkt[i][1] + dx * aussen / 2).y, ym), ar = Math.max(this.boden(pkt[i][0] + dz * aussen / 2, pkt[i][1] - dx * aussen / 2).y, ym), f = (aussen - b) / (2 * aussen);
				yl = al + (ar - al) * f; yr = ar + (al - ar) * f;
			}
			const li = s.ecke(lx, yl + hoch + 0.05, lz, 0, 1, 0, 0, weg / kachel, farbe), re = s.ecke(rx, yr + hoch + 0.05, rz, 0, 1, 0, b / kachel, weg / kachel, farbe);
			if (vorher >= 0) s.idx.push(vorher, li, vorher + 1, vorher + 1, li, re);
			vorher = li;
		}
	}

	baueWege(d) {
		const R = this.renderer, M = THREE.MeshStandardMaterial;
		const asphaltTex = muster(256, 256, (x, w, h) => { x.fillStyle = '#4b4d50'; x.fillRect(0, 0, w, h); const z = zufall('a'); for (let i = 0; i < 900; i++) { x.fillStyle = z() > 0.5 ? '#5a5c5f' : '#3f4144'; x.fillRect(z() * w, z() * h, 2, 2); } koerne(x, w, h, 20); }, R);
		const pflasterTex = muster(256, 256, (x, w, h) => {
			x.fillStyle = '#8f8c86'; x.fillRect(0, 0, w, h); const z = zufall('p');
			for (let r = 0; r < 8; r++) for (let c = -1; c < 8; c++) { const g = 150 + Math.floor(z() * 45); x.fillStyle = `rgb(${g},${g - 3},${g - 9})`; x.fillRect(c * 32 + (r % 2 ? 16 : 0) + 1.5, r * 32 + 1.5, 29, 29); }
			koerne(x, w, h, 14);
		}, R);
		const kiesTex = muster(128, 128, (x, w, h) => { x.fillStyle = '#b3a58a'; x.fillRect(0, 0, w, h); koerne(x, w, h, 34); }, R);
		const asphalt = new Sammler(), pflaster = new Sammler(), kies = new Sammler(), strich = new Sammler(), wasser = new Sammler(), flaeche = new Sammler();
		const weiss = F(0xffffff), grau = F(0xd8d8d8);
		const fahr = ['secondary', 'tertiary', 'primary', 'residential', 'living_street', 'unclassified'];
		let nr = 0;
		for (const w of d.wege) {
			const eps = (nr++ % 40) * 0.0006; // winzig unterschiedliche Höhe gegen Flimmern an Kreuzungen
			if (fahr.includes(w.k)) {
				if (w.k !== 'unclassified') this.band(pflaster, w.p, w.b + 3.4, -0.05 + eps, grau, 2); // Gehweg beidseitig
				this.band(asphalt, w.p, w.b, 0.0 + eps, weiss, 4, null, w.k !== 'unclassified' ? w.b + 3.4 : w.b);
				if (w.k === 'secondary' || w.k === 'primary' || w.k === 'tertiary') this.leitlinie(strich, w.p);
			} else if (w.k === 'service') this.band(asphalt, w.p, w.b, -0.02 + eps, F(0xd0d0d0), 4);
			else if (w.k === 'pedestrian') this.band(pflaster, w.p, w.b, -0.01 + eps, weiss, 2);
			else if (w.k === 'track') this.band(kies, w.p, w.b, -0.03 + eps, F(0xd9c8a8), 2);
			else this.band(w.o === 'asphalt' ? asphalt : kies, w.p, w.b, -0.03 + eps, w.o === 'asphalt' ? F(0xc8c8c8) : weiss, 2);
		}
		for (const g of d.wasser) this.band(wasser, g.p, g.b, -0.06, weiss, 4, g.y);
		const farben = { wiese: 0x6f9a48, garten: 0x7aa052, feld: 0xb9a56a, wald: 0x47703a, sport: 0x4f9a4a, sand: 0xd8c89a, wasser: 0x3d6f7a };
		for (const f of d.flaechen) {
			const fest = f.k === 'parkplatz' || f.k === 'pflaster';
			const ziel = f.k === 'parkplatz' ? asphalt : f.k === 'pflaster' ? pflaster : f.k === 'wasser' ? wasser : flaeche;
			const farbe = fest ? (f.k === 'parkplatz' ? F(0xcfcfcf) : weiss) : f.k === 'wasser' ? weiss : F(farben[f.k] || 0x6f9a48);
			const basis = ziel.n, hoch = fest ? -0.04 : -0.075;
			for (let i = 0; i < f.p.length; i += 2) ziel.ecke(f.p[i], this.boden(f.p[i], f.p[i + 1]).y + hoch, f.p[i + 1], 0, 1, 0, f.p[i] / 3, f.p[i + 1] / 3, farbe);
			for (let i = 0; i < f.t.length; i += 3) ziel.dreieck(basis + f.t[i], basis + f.t[i + 1], basis + f.t[i + 2]);
		}
		const flach = (tex, extra = {}) => new M({ map: tex, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra });
		this.ziel.add(
			flaeche.gitter(new M({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })),
			pflaster.gitter(flach(pflasterTex)), kies.gitter(flach(kiesTex)), asphalt.gitter(flach(asphaltTex)),
			strich.gitter(new M({ color: 0xf2f2ee, roughness: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })),
			wasser.gitter(new M({ color: 0x3f6f78, roughness: 0.12, metalness: 0.25, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })),
		);
		// Hecken, Mauern, Zäune
		const mauer = new Sammler();
		for (const zn of d.zaeune) {
			const [b, hh, farbe] = zn.k === 'hedge' ? [0.8, 1.3, F(0x3f6b34)] : zn.k === 'wall' ? [0.3, 1.6, F(0xa8a39a)] : [0.07, 1.2, F(0x6a5a48)];
			for (let i = 0; i < zn.p.length - 2; i += 2) {
				const ax = zn.p[i], az = zn.p[i + 1], bx = zn.p[i + 2], bz = zn.p[i + 3], l = Math.hypot(bx - ax, bz - az) || 1;
				const qx = -(bz - az) / l * b / 2, qz = (bx - ax) / l * b / 2, ya = this.boden(ax, az).y, yb = this.boden(bx, bz).y;
				for (const [sx, sz, n] of [[qx, qz, 1], [-qx, -qz, -1]]) {
					const e = (x, y, z) => mauer.ecke(x + sx, y, z + sz, n * qx * 2 / b, 0, n * qz * 2 / b, 0, 0, farbe);
					mauer.viereck(e(ax, ya - 0.3, az), e(bx, yb - 0.3, bz), e(bx, yb + hh, bz), e(ax, ya + hh, az));
				}
				const o = (x, y, z, sx, sz) => mauer.ecke(x + sx, y, z + sz, 0, 1, 0, 0, 0, farbe);
				mauer.viereck(o(ax, ya + hh, az, qx, qz), o(bx, yb + hh, bz, qx, qz), o(bx, yb + hh, bz, -qx, -qz), o(ax, ya + hh, az, -qx, -qz));
			}
		}
		this.ziel.add(mauer.gitter(new M({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), true, true));
	}

	// Unterbrochene Mittellinie (innerorts 3 m Strich, 6 m Lücke)
	leitlinie(s, p) {
		let rest = 0; const weiss = WEISS;
		for (let i = 0; i < p.length - 2; i += 2) {
			const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
			for (let t = rest; t < l - 3; t += 9) {
				const q = (tt, seite) => { const x = ax + ux * tt - uz * 0.06 * seite, z = az + uz * tt + ux * 0.06 * seite; return s.ecke(x, this.boden(x, z).y + 0.03, z, 0, 1, 0, 0, 0, weiss); };
				s.viereck(q(t, 1), q(t + 3, 1), q(t + 3, -1), q(t, -1));
			}
			rest = (9 - ((l - rest) % 9)) % 9;
		}
	}

	// ---------- Bäume ----------
	baueGruen(d) {
		const orte = d.baeume.map(b => [b[0], b[1]]);
		const z = zufall('wald');
		for (const f of d.flaechen) { // Wald und Gärten locker mit Bäumen füllen
			const dichte = f.k === 'wald' ? 1 / 70 : f.k === 'garten' ? 1 / 260 : f.k === 'wiese' ? 1 / 900 : 0;
			if (!dichte) continue;
			for (let i = 0; i < f.t.length; i += 3) {
				const a = f.t[i] * 2, b = f.t[i + 1] * 2, c = f.t[i + 2] * 2;
				const ax = f.p[a], az = f.p[a + 1], bx = f.p[b], bz = f.p[b + 1], cx = f.p[c], cz = f.p[c + 1];
				const anzahl = Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) / 2 * dichte;
				for (let k = 0; k < Math.floor(anzahl + z()); k++) {
					let u = z(), v = z(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
					orte.push([ax + (bx - ax) * u + (cx - ax) * v, az + (bz - az) * u + (cz - az) * v]);
				}
			}
		}
		const frei = orte.filter(o => !this.blockiert(o[0], o[1], 1.2));
		const stammGeo = new THREE.CylinderGeometry(0.16, 0.24, 1, 7); stammGeo.translate(0, 0.5, 0);
		const kroneGeo = new THREE.IcosahedronGeometry(1, 1);
		const kp = kroneGeo.attributes.position, zk = zufall('krone');
		for (let i = 0; i < kp.count; i++) { const f = 0.85 + zk() * 0.3; kp.setXYZ(i, kp.getX(i) * f, kp.getY(i) * f, kp.getZ(i) * f); }
		kroneGeo.computeVertexNormals();
		const staemme = new THREE.InstancedMesh(stammGeo, new THREE.MeshStandardMaterial({ color: 0x5b4634, roughness: 1 }), frei.length);
		const kronen = new THREE.InstancedMesh(kroneGeo, new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), frei.length * 2);
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), farbe = new THREE.Color();
		frei.forEach((o, i) => {
			const y = this.boden(o[0], o[1]).y, hoch = 5 + z() * 6, breit = 2.2 + z() * 1.8, stamm = hoch * 0.42;
			m.compose(new THREE.Vector3(o[0], y - 0.2, o[1]), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), z() * 6), new THREE.Vector3(1 + z() * 0.6, stamm + 0.4, 1 + z() * 0.6));
			staemme.setMatrixAt(i, m);
			for (let k = 0; k < 2; k++) {
				const b = breit * (k ? 0.72 : 1);
				m.compose(new THREE.Vector3(o[0] + (z() - 0.5) * 0.8, y + stamm + (hoch - stamm) * (k ? 0.72 : 0.38), o[1] + (z() - 0.5) * 0.8), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), z() * 6), new THREE.Vector3(b, (hoch - stamm) * (k ? 0.42 : 0.55), b));
				kronen.setMatrixAt(i * 2 + k, m);
				kronen.setColorAt(i * 2 + k, farbe.setHSL(0.26 + z() * 0.07, 0.42 + z() * 0.15, 0.24 + z() * 0.1));
			}
			this.akt.staemme.push(o);
		});
		staemme.castShadow = kronen.castShadow = true; staemme.receiveShadow = kronen.receiveShadow = true;
		this.ziel.add(staemme, kronen);
	}
}
