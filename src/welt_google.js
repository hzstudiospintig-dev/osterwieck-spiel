// Die Google-Fassung der Welt (Luftbild-Scan). Nur noch zum Vergleich: Adresse mit ?welt=google öffnen.
// Lädt Googles 3D-Kacheln rund um Osterwieck und tastet den Boden ab.
import * as THREE from 'three';
import { TilesRenderer, WGS84_ELLIPSOID } from '3d-tiles-renderer';
import { GoogleCloudAuthPlugin, ReorientationPlugin, GLTFExtensionsPlugin, TilesFadePlugin } from '3d-tiles-renderer/plugins';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// Mittelpunkt der Spielwelt (Osterwieck, Kreuzung an der Ilse). Dieser Punkt liegt bei x=0, z=0.
export const MITTE = { lat: 51.9672, lon: 10.7128, hoehe: 165 };
export const RADIUS_M = 10000; // Spielfeld: 10 km um die Mitte

const RUNTER = new THREE.Vector3(0, -1, 0);

export class Welt {
	constructor(scene, camera, renderer, schluessel) {
		this.camera = camera;
		this.renderer = renderer;
		this.radius = RADIUS_M;

		const tiles = new TilesRenderer();
		// Anmeldung bei Google mit dem Schlüssel; die Sitzung wird automatisch erneuert.
		tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: schluessel, autoRefreshToken: true }));
		// Die Kacheln sind komprimiert (Draco); der Entpacker kommt von Google.
		const draco = new DRACOLoader();
		draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
		tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));
		// Weiches Überblenden, wenn schärfere Kacheln nachladen.
		tiles.registerPlugin(new TilesFadePlugin());
		// Dreht die Erdkugel so, dass Osterwieck im Ursprung liegt und "oben" die Y-Achse ist.
		tiles.registerPlugin(new ReorientationPlugin({
			lat: MITTE.lat * THREE.MathUtils.DEG2RAD,
			lon: MITTE.lon * THREE.MathUtils.DEG2RAD,
			height: MITTE.hoehe,
		}));
		// Schärfe: kleiner = schärfer, kostet aber Speicher. 12 ist in Bodennähe schon die feinste Stufe.
		tiles.errorTarget = 12;
		// Speicher für geladene Kacheln. Ist er voll, lädt nichts Schärferes mehr nach.
		tiles.lruCache.minBytesSize = 0.6e9;
		tiles.lruCache.maxBytesSize = 0.9e9;
		tiles.setCamera(camera);
		tiles.setResolutionFromRenderer(camera, renderer);
		scene.add(tiles.group);
		this.tiles = tiles;

		this.strahl = new THREE.Raycaster();
		this.strahl.firstHitOnly = true; // nur der erste Treffer zählt: schneller
		this._start = new THREE.Vector3();
		this._ruhigSeit = 0;
	}

	// Einmal pro Bild aufrufen: entscheidet, welche Kacheln sichtbar sind und nachgeladen werden.
	update() {
		this.camera.updateMatrixWorld();
		this.tiles.setResolutionFromRenderer(this.camera, this.renderer);
		this.tiles.update();
	}

	// Höhe der Oberfläche an der Stelle (x, z). Der Strahl fällt von oben herab.
	// Rückgabe: { y } oder null, wenn dort (noch) keine Kachel geladen ist.
	boden(x, z, bezugY = 0, hoch = 120) {
		this._start.set(x, bezugY + hoch, z);
		this.strahl.set(this._start, RUNTER);
		this.strahl.far = hoch + 600;
		const treffer = this.strahl.intersectObject(this.tiles.group, true);
		if (!treffer.length) return null;
		return { y: treffer[0].point.y };
	}

	// Wird gerade noch geladen?
	laedt() {
		const s = this.tiles.stats || {};
		return (s.downloading || 0) + (s.parsing || 0) > 0;
	}

	// true, sobald unter (x, z) Boden da ist und eine Weile nichts mehr nachlädt.
	bereit(x, z, jetzt) {
		if (this.laedt() || !this.boden(x, z, 0, 3000)) { this._ruhigSeit = jetzt; return false; }
		return jetzt - this._ruhigSeit > 900;
	}

	// Quellenangabe der gerade sichtbaren Kacheln (muss laut Google angezeigt werden).
	quellen() {
		try {
			return this.tiles.getAttributions().filter(a => a.type === 'string').map(a => a.value).join(' · ');
		} catch { return ''; }
	}

	// Rechnet eine Position im Spiel in Breiten-/Längengrad um (für Anzeige und Tests).
	zuLatLon(pos) {
		const inv = this.tiles.group.matrixWorld.clone().invert();
		const v = pos.clone().applyMatrix4(inv);
		const res = {};
		WGS84_ELLIPSOID.getPositionToCartographic(v, res);
		return { lat: res.lat * THREE.MathUtils.RAD2DEG, lon: res.lon * THREE.MathUtils.RAD2DEG, hoehe: res.height };
	}

	// Sucht rund um (cx, cz) freie, ebene Stellplätze, die an das Straßennetz angebunden sind.
	// Vorgehen: Höhenraster abtasten → zusammenhängende befahrbare Fläche finden (Nachbarn mit
	// kleinem Höhenunterschied) → daraus Stellen nehmen, die ringsum frei und eben sind.
	sucheFlaechen(cx, cz, anzahl, radius = 100, schritt = 4, abstand = 7) {
		const n = Math.floor(radius / schritt) * 2 + 1;
		const h = new Float32Array(n * n).fill(NaN);
		const halb = (n - 1) / 2;
		for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
			const t = this.boden(cx + (i - halb) * schritt, cz + (j - halb) * schritt, 0, 3000);
			if (t) h[j * n + i] = t.y;
		}
		// Zusammenhängende Gebiete markieren (Stufe zwischen Nachbarn unter 0,6 m = befahrbar).
		const gebiet = new Int32Array(n * n).fill(-1);
		const groesse = [];
		for (let s = 0; s < n * n; s++) {
			if (gebiet[s] !== -1 || Number.isNaN(h[s])) continue;
			const id = groesse.length; let anz = 0; const stapel = [s]; gebiet[s] = id;
			while (stapel.length) {
				const c = stapel.pop(); anz++;
				const ci = c % n, cj = (c - ci) / n;
				for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
					const ni = ci + di, nj = cj + dj;
					if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
					const k = nj * n + ni;
					if (gebiet[k] !== -1 || Number.isNaN(h[k]) || Math.abs(h[k] - h[c]) > 0.6) continue;
					gebiet[k] = id; stapel.push(k);
				}
			}
			groesse.push(anz);
		}
		if (!groesse.length) return [];
		const groesstes = groesse.indexOf(Math.max(...groesse));
		// Kandidaten: alle 8 Nachbarn im selben Gebiet und fast gleich hoch (ebene, offene Stelle).
		const kandidaten = [];
		for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
			const c = j * n + i;
			if (gebiet[c] !== groesstes) continue;
			let ok = true;
			for (let dj = -1; dj <= 1 && ok; dj++) for (let di = -1; di <= 1; di++) {
				const k = (j + dj) * n + (i + di);
				if (gebiet[k] !== groesstes || Math.abs(h[k] - h[c]) > 0.35) { ok = false; break; }
			}
			if (ok) {
				const x = cx + (i - halb) * schritt, z = cz + (j - halb) * schritt;
				kandidaten.push({ x, y: h[c], z, d: Math.hypot(x - cx, z - cz) });
			}
		}
		kandidaten.sort((a, b) => a.d - b.d);
		const wahl = [];
		for (const k of kandidaten) {
			if (wahl.every(w => Math.hypot(w.x - k.x, w.z - k.z) >= abstand)) wahl.push(k);
			if (wahl.length >= anzahl) break;
		}
		return wahl;
	}
}
