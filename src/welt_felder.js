// Bewuchs auf den Feldern in 3D: Getreide, Raps, Mais, Stoppeln in Reihen, Wiese als hohes Gras.
// Was wo wächst, in welche Richtung die Reihen laufen und welche Farbe der Bestand hat, hat werkzeug/baue_stadt.py
// aus dem Luftbild und OSM gelesen (bewuchs_raster) und je Kachel abgelegt: Feld "feld" = 50 × 50 Felder zu 5 m,
// erst 2500 Bytes (Art · 16 + Reihenrichtung in 16 Schritten zu 11,25°), dahinter 2500 Farben zu 16 Bit (5-6-5).
// Gezeichnet wird nur rund um die Stelle vor der Kamera, alles in EINEM Zeichenaufruf (ein Vorrat an Pflanzenstücken,
// der mit der Kamera wandert). Zum Rand des Umkreises werden die Pflanzen flacher, dahinter bleibt das Luftbild –
// die Farbe ist dieselbe, deshalb fällt der Übergang auch aus dem Hubschrauber kaum auf.
// Auf den Stufen minimal und niedrig ist der Bewuchs aus.
import * as THREE from 'three';

const FELD = 5, N = 50; // Kantenlänge eines Felds in Metern, Felder je Kachelkante
// Umkreis in Metern und höchste Zahl an Pflanzenstücken je Qualitätsstufe
const STUFE = { mittel: { R: 22, zahl: 2600 }, hoch: { R: 40, zahl: 8000 } };
// Je Art: hoch = Wuchshöhe von–bis (m), reihe = Abstand der Reihen, lang = Abstand der Stücke in der Reihe,
// ton = Farbe, die zum (auf Äckern sehr dunklen) Luftbild dazukommt: frisches Grün, Rapsgelb, Stroh. Zum Rand des
// Umkreises geht die Farbe in die reine Luftbildfarbe über.
const ARTEN = [
	null,
	{ name: 'Wiese', hoch: [0.3, 0.55], reihe: 0.8, lang: 0.85, ton: [0.09, 0.15, 0.04], wild: true },
	{ name: 'Getreide', hoch: [0.5, 0.68], reihe: 0.6, lang: 1.3, ton: [0.07, 0.15, 0.03] },
	{ name: 'Raps', hoch: [1.15, 1.45], reihe: 0.7, lang: 1.3, ton: [0.17, 0.16, 0.0] },
	{ name: 'Mais', hoch: [1.8, 2.3], reihe: 0.75, lang: 1.0, ton: [0.05, 0.13, 0.02] },
	{ name: 'Stoppel', hoch: [0.12, 0.2], reihe: 0.5, lang: 1.4, ton: [0.16, 0.13, 0.06] },
];
const OBEN = new THREE.Vector3(0, 1, 0);
// fester Zufallswert 0…1 aus zwei ganzen Zahlen (dieselbe Pflanze steht immer an derselben Stelle)
function streu(a, b, k) { const s = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); }

export class Felder {
	constructor(welt) {
		this.welt = welt; this.ort = new THREE.Vector3(1e9, 0, 1e9); this.blick = new THREE.Vector3();
		// Bild eines Pflanzenstücks: unten dicht, oben einzelne Halme (hell auf durchsichtigem Grund; die Farbe kommt je Stück dazu)
		const c = document.createElement('canvas'); c.width = 128; c.height = 64;
		const g = c.getContext('2d');
		for (let n = 0; n < 70; n++) {
			const x = streu(n, 1, 1) * 128, h = 64 * (0.4 + streu(n, 2, 1) * 0.6), neig = (streu(n, 3, 1) - 0.5) * 9, grau = 228 + Math.floor(streu(n, 4, 1) * 27);
			g.strokeStyle = `rgb(${grau},${grau},${grau})`; g.lineWidth = 2.5 + streu(n, 5, 1) * 2.5;
			g.beginPath(); g.moveTo(x, 64); g.lineTo(x + neig, 64 - h); g.stroke();
		}
		g.fillStyle = 'rgb(240,240,240)'; g.fillRect(0, 52, 128, 12); // unten geschlossen: aus der Ferne bleibt ein voller Bestand
		const bild = new THREE.CanvasTexture(c); bild.colorSpace = THREE.SRGBColorSpace; bild.wrapS = THREE.RepeatWrapping;
		// Form eines Stücks: eine Fläche längs der Reihe, eine quer dazu; unten dunkler (Schatten im Bestand), Normalen nach oben
		// (gleichmäßig hell, von beiden Seiten sichtbar – jede Fläche ist dafür in beiden Drehrichtungen eingetragen)
		const geo = new THREE.BufferGeometry(), p = [], uv = [], nrm = [], col = [], idx = [];
		const flaeche = (x0, z0, x1, z1, u0, u1) => {
			const o = p.length / 3;
			p.push(x0, 0, z0, x1, 0, z1, x1, 1, z1, x0, 1, z0); uv.push(u0, 0, u1, 0, u1, 1, u0, 1);
			for (let n = 0; n < 4; n++) nrm.push(0, 1, 0);
			col.push(0.8, 0.85, 0.77, 0.8, 0.85, 0.77, 1, 1, 1, 1, 1, 1);
			idx.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 2, o + 1, o, o + 3, o + 2);
		};
		flaeche(-0.5, 0, 0.5, 0, 0, 1); flaeche(0.12, -0.5, 0.12, 0.5, 0.2, 0.75);
		geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
		geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
		this.max = STUFE.hoch.zahl;
		this.netz = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ map: bild, alphaTest: 0.45, vertexColors: true }), this.max);
		this.netz.count = 0; this.netz.visible = false; this.netz.frustumCulled = false; this.netz.receiveShadow = true; this.netz.castShadow = false;
		this.netz.name = 'felder'; welt.scene.add(this.netz);
		this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._o = new THREE.Vector3(); this._s = new THREE.Vector3(); this._f = new THREE.Color();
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
	// jedes Bild: neu füllen, wenn die Kamera ein Stück weiter ist oder sich Kacheln/Stufe geändert haben (alt)
	update(kam, alt) {
		const w = this.welt, Q = STUFE[w.letzteStufe?.name];
		if (!Q) { if (this.netz.visible) { this.netz.count = 0; this.netz.visible = false; } return; }
		const hoch = kam.y - w.hoehe(kam.x, kam.z);
		w.camera.getWorldDirection(this.blick); this.blick.y = 0;
		if (this.blick.lengthSq() > 1e-6) this.blick.normalize();
		// Mitte des Umkreises: ein Stück vor der Kamera, aus der Höhe (Hubschrauber) weiter vorn – dort schaut man hin
		const vor = Q.R * 0.55 + THREE.MathUtils.clamp(hoch - 3, 0, 60) * 0.8;
		const gx = kam.x + this.blick.x * vor, gz = kam.z + this.blick.z * vor;
		if (!alt && Math.hypot(gx - this.ort.x, gz - this.ort.z) < Q.R * 0.1) return;
		this.ort.set(gx, 0, gz);
		if (hoch > 110) { this.netz.count = 0; this.netz.visible = false; return; }
		this.fuelle(gx, gz, Q);
	}
	fuelle(gx, gz, Q) {
		const w = this.welt, K = w.K, R = Q.R, netz = this.netz, max = Math.min(Q.zahl, this.max);
		const m = this._m, q = this._q, ort = this._o, mass = this._s, farbe = this._f;
		let n = 0;
		const i0 = Math.floor((gx - R) / K), i1 = Math.floor((gx + R) / K), j0 = Math.floor((gz - R) / K), j1 = Math.floor((gz + R) / K);
		for (let i = i0; i <= i1 && n < max; i++) for (let j = j0; j <= j1 && n < max; j++) {
			const t = w.kacheln.get((i + 512) * 1024 + (j + 512));
			if (!t || t.zustand !== 'da' || !t.feld) continue;
			const ex = i * K + t.feldV[0], ez = j * K + t.feldV[1]; // Ecke des Rasters in der Welt
			const s0 = Math.max(0, Math.floor((gx - R - ex) / FELD)), s1 = Math.min(N - 1, Math.floor((gx + R - ex) / FELD));
			const z0 = Math.max(0, Math.floor((gz - R - ez) / FELD)), z1 = Math.min(N - 1, Math.floor((gz + R - ez) / FELD));
			for (let ze = z0; ze <= z1 && n < max; ze++) for (let sp = s0; sp <= s1 && n < max; sp++) {
				const wert = t.feld[ze * N + sp], A = ARTEN[wert >> 4];
				if (!A) continue;
				const x0 = ex + sp * FELD, zz0 = ez + ze * FELD;
				if (Math.hypot(Math.max(x0 - gx, 0, gx - x0 - FELD), Math.max(zz0 - gz, 0, gz - zz0 - FELD)) > R) continue;
				const f16 = t.feld[N * N + (ze * N + sp) * 2] | (t.feld[N * N + (ze * N + sp) * 2 + 1] << 8);
				const fr = (f16 >> 11) / 31, fg = ((f16 >> 5) & 63) / 63, fb = (f16 & 31) / 31;
				// Reihen: Richtung (rx, rz), quer dazu (qx, qz). Die Reihen liegen auf einem Gitter über die ganze Welt, damit sie
				// von Feld zu Feld und von Kachel zu Kachel durchlaufen.
				const wi = (wert & 15) * Math.PI / 16, rx = Math.cos(wi), rz = Math.sin(wi), qx = -rz, qz = rx;
				let ka = Infinity, kb = -Infinity, ma = Infinity, mb = -Infinity;
				for (let e = 0; e < 4; e++) {
					const cx = x0 + (e & 1) * FELD, cz = zz0 + (e >> 1) * FELD, a = cx * qx + cz * qz, b = cx * rx + cz * rz;
					ka = Math.min(ka, a); kb = Math.max(kb, a); ma = Math.min(ma, b); mb = Math.max(mb, b);
				}
				for (let k = Math.ceil(ka / A.reihe); k <= kb / A.reihe && n < max; k++) {
					const versatz = streu(k, wert & 15, 1);
					for (let l = Math.ceil(ma / A.lang - versatz); l <= mb / A.lang - versatz && n < max; l++) {
						let a = k * A.reihe, b = (l + versatz) * A.lang;
						if (A.wild) { a += (streu(k, l, 2) - 0.5) * A.reihe; b += (streu(k, l, 3) - 0.5) * A.lang; }
						const x = a * qx + b * rx, z = a * qz + b * rz;
						if (x < x0 || x >= x0 + FELD || z < zz0 || z >= zz0 + FELD) continue;
						const dd = Math.hypot(x - gx, z - gz);
						if (dd > R) continue;
						const nah = 1 - Math.pow(dd / R, 2.5), h = (A.hoch[0] + streu(k, l, 4) * (A.hoch[1] - A.hoch[0])) * nah;
						if (h < 0.05) continue;
						q.setFromAxisAngle(OBEN, A.wild ? streu(k, l, 5) * Math.PI : -wi);
						m.compose(ort.set(x, w.hoehe(x, z) - 0.04, z), q, mass.set(A.lang * 1.12, h, A.reihe * 0.95));
						netz.setMatrixAt(n, m);
						const hell = 1.14 + streu(k, l, 6) * 0.16, ab = 1 - 0.22 * nah;
						netz.setColorAt(n, farbe.setRGB(Math.min(1, (fr * ab + A.ton[0] * nah) * hell), Math.min(1, (fg * ab + A.ton[1] * nah) * hell), Math.min(1, (fb * ab + A.ton[2] * nah) * hell), THREE.SRGBColorSpace));
						n++;
					}
				}
			}
		}
		netz.count = n; netz.visible = n > 0; netz.instanceMatrix.needsUpdate = true; if (netz.instanceColor) netz.instanceColor.needsUpdate = true;
	}
}
