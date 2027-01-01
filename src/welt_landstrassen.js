// Bundes-, Landes- und Kreisstraßen außerorts (31.12.2026): Leitpfosten, gelbe Pfeilwegweiser an Kreuzungen, Leitplanken am Hang, Kurventafeln.
// Daten: daten/strasse/landstrassen.json je Kachel "i_j" (werkzeug/landstrassen_erzeuge.py; blockweise nachlaufbar). Mittel- und Randlinien zeichnet welt_amt.js schon, hier nichts doppelt.
// Alles ist statisch (aus den Daten, für alle Mitspieler gleich) und je Kachel ein bis wenige Zeichenaufrufe: Leitpfosten, Leitplanken und Kurventafeln als InstancedMesh,
// jeder Wegweiser ein Mesh (Tafeln, Rückseiten und Pfosten in einer Geometrie). Auf jeder Grafikstufe gleich vorhanden (nur die Kachelweite der Stufe entscheidet).
// Einbau (welt_amt.js): import, `this.landstrassen = new Landstrassen(this); await this.landstrassen.lade();` und `() => this.landstrassen?.baueKachel(t)` in der Teile-Liste von bauAblauf.
import * as THREE from 'three';

const C = h => new THREE.Color(h);
const FARBE = { weiss: C(0xf0f0ea), schwarz: C(0x1b1c1e), reflex: C(0xf6f1cf), plank: C(0xc9ccce), pfosten: C(0x80848a) };

// ---------- kleine Geometrie-Bauer ----------
class Netz {
	constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; this.n = 0; }
	ecke(x, y, z, nx, ny, nz, u, v, c) { this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.uv.push(u, v); this.col.push(c.r, c.g, c.b); return this.n++; }
	// Viereck P[0..3] (beliebiger Umlaufsinn), Vorderseite zeigt nach (nx, ny, nz)
	vier(P, nx, ny, nz, uvs, c) {
		const ax = P[1][0] - P[0][0], ay = P[1][1] - P[0][1], az = P[1][2] - P[0][2], bx = P[2][0] - P[0][0], by = P[2][1] - P[0][1], bz = P[2][2] - P[0][2];
		const dot = (ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz;
		const o = dot >= 0 ? [0, 1, 2, 3] : [0, 3, 2, 1];
		const i = o.map(k => this.ecke(P[k][0], P[k][1], P[k][2], nx, ny, nz, uvs[k][0], uvs[k][1], c));
		this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
	}
	// Kasten in lokalen Achsen (u = Richtung, r = rechts), Mitte (x, z), Halbmaße l (längs) b (quer), y0..y1
	kasten(x, z, ux, uz, l, b, y0, y1, c, uv = [0, 0]) {
		const rx = -uz, rz = ux, E = (a, s, y) => [x + ux * a * l + rx * s * b, y, z + uz * a * l + rz * s * b], U = [[uv[0], uv[1]], [uv[0], uv[1]], [uv[0], uv[1]], [uv[0], uv[1]]];
		this.vier([E(-1, -1, y1), E(1, -1, y1), E(1, 1, y1), E(-1, 1, y1)], 0, 1, 0, U, c);
		this.vier([E(-1, 1, y0), E(1, 1, y0), E(1, 1, y1), E(-1, 1, y1)], rx, 0, rz, U, c);
		this.vier([E(-1, -1, y0), E(1, -1, y0), E(1, -1, y1), E(-1, -1, y1)], -rx, 0, -rz, U, c);
		this.vier([E(1, -1, y0), E(1, 1, y0), E(1, 1, y1), E(1, -1, y1)], ux, 0, uz, U, c);
		this.vier([E(-1, -1, y0), E(-1, 1, y0), E(-1, 1, y1), E(-1, -1, y1)], -ux, 0, -uz, U, c);
	}
	geo() {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setIndex(this.idx);
		return g;
	}
}

export class Landstrassen {
	constructor(welt) { this.welt = welt; this.bereit = false; this.k = {}; this.texte = new Map(); }

	async lade() {
		try {
			const a = await fetch('daten/strasse/landstrassen.json'); if (!a.ok) return;
			this.k = (await a.json()).k || {};
		} catch (e) { console.warn('Landstraßen', e); return; }
		this.baueSperren();
		// Leitplanken und Wegweiser-Pfosten halten Autos auf (gleiches Muster wie die Leitplanken der Autobahn); Leitpfosten bleiben umfahrbar.
		// blockiert() wird in die Kette von welt.blockiert eingehängt (vor allen schon eingehängten Prüfungen).
		const alt = this.welt.blockiert.bind(this.welt);
		this.welt.blockiert = (x, z, r = 0.35, y) => this.blockiert(x, z, r, y) || alt(x, z, r, y);
		this.bereit = true;
	}

	// ---------- Kollision ----------
	baueSperren() {
		const ZELL = 16, zk = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096); this.zk = zk; this.sperrZ = new Map();
		const trage = s => { for (let cx = Math.floor((Math.min(s.ax, s.bx) - 2) / ZELL); cx <= Math.floor((Math.max(s.ax, s.bx) + 2) / ZELL); cx++) for (let cz = Math.floor((Math.min(s.az, s.bz) - 2) / ZELL); cz <= Math.floor((Math.max(s.az, s.bz) + 2) / ZELL); cz++) { const k = zk(cx, cz); let l = this.sperrZ.get(k); if (!l) this.sperrZ.set(k, l = []); l.push(s); } };
		for (const d of Object.values(this.k)) {
			for (const [ax, az, bx, bz] of d.lp || []) trage({ ax, az, bx, bz, r: 0.22, top: 0.85 });
			for (const w of d.ws || []) { const a = w.a / 100, nx = Math.cos(a), nz = Math.sin(a); trage({ ax: w.x - nx * 0.06, az: w.z - nz * 0.06, bx: w.x - nx * 0.06, bz: w.z - nz * 0.06, r: 0.1, top: 3.5 }); }
		}
	}
	// Hindernis wie ein Zaun ({ zaun, top, art … }); y = Höhe des Fragenden: nur Hindernisse auf seiner Ebene (Brücke darüber/darunter zählen nicht)
	blockiert(x, z, r, y) {
		const l = this.sperrZ?.get(this.zk(Math.floor(x / 16), Math.floor(z / 16))); if (!l) return null;
		const g = this.welt.hoehe(x, z);
		if (y !== undefined && y !== null && Math.abs(y - g) > 3.2) return null;
		for (const s of l) {
			const dx = s.bx - s.ax, dz = s.bz - s.az, f = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
			if (Math.hypot(x - s.ax - dx * f, z - s.az - dz * f) - s.r < r) { const top = g + s.top; return { zaun: true, top, oben: top, art: 'l', seg: { um: false }, umfahrbar: false }; }
		}
		return null;
	}

	stoffe() {
		if (this.M) return this.M;
		const mk = (Mat, o) => { const m = new Mat(o); m.userData.geteilt = true; return m; };
		this.M = {
			teil: mk(THREE.MeshLambertMaterial, { vertexColors: true }),
			tafel: mk(THREE.MeshLambertMaterial, { vertexColors: true, side: THREE.DoubleSide }),
		};
		// Vorlagen (eine Geometrie je Art, geteilt von allen Kacheln)
		// Leitpfosten (Zeichen 620): 12-cm-Körper, 1 m hoch, Längsachse = Straßenrichtung (lokal x), Straße liegt bei lokal −z. Schwarzes Band fällt zur Fahrbahn hin ab.
		// Stirnseite −x (zeigt dem Verkehr, für den der Pfosten rechts steht): ein hochkant stehender rechteckiger Reflektor; Stirnseite +x (links vom Verkehr der Gegenrichtung): zwei runde Reflektoren übereinander.
		// Rechte Pfosten stehen mit der Wegrichtung, linke um 180° gedreht (so trägt jeder Pfosten beide Seiten richtig).
		const P = new Netz(), band = FARBE.schwarz;
		P.kasten(0, 0, 1, 0, 0.06, 0.06, 0, 1.0, FARBE.weiss);
		const zb = z => 0.60 + (z + 0.06) / 0.12 * 0.10;                          // Unterkante des Bandes bei Querlage z: fällt zur Fahrbahn (−z) ab
		for (const sd of [-1, 1]) { const x = sd * 0.0605;
			P.vier([[x, zb(-0.06), -0.06], [x, zb(0.06), 0.06], [x, zb(0.06) + 0.16, 0.06], [x, zb(-0.06) + 0.16, -0.06]], sd, 0, 0, [[0, 0], [0, 0], [0, 0], [0, 0]], band); }
		P.vier([[-0.0612, 0.67, -0.02], [-0.0612, 0.67, 0.02], [-0.0612, 0.79, 0.02], [-0.0612, 0.79, -0.02]], -1, 0, 0, [[0, 0], [0, 0], [0, 0], [0, 0]], FARBE.reflex);
		for (const cy of [0.775, 0.685]) { // zwei runde Reflektoren (Achteck)
			const m = P.ecke(0.0612, cy, 0, 1, 0, 0, 0, 0, FARBE.reflex), r = [];
			for (let k = 0; k < 8; k++) r.push(P.ecke(0.0612, cy + Math.sin(k * Math.PI / 4) * 0.022, Math.cos(k * Math.PI / 4) * 0.022, 1, 0, 0, 0, 0, FARBE.reflex));
			for (let k = 0; k < 8; k++) P.idx.push(m, r[k], r[(k + 1) % 8]);
		}
		this.G = { pf: P.geo() };
		const L = new Netz(); // Leitplanke: 4 m Stück längs lokal x (Mitte), Pfosten am Anfang
		L.kasten(0, 0, 1, 0, 2.0, 0.035, 0.52, 0.84, FARBE.plank);
		L.kasten(-2.0, 0, 1, 0, 0.05, 0.05, -0.2, 0.86, FARBE.pfosten);
		this.G.lp = L.geo();
		const T = new Netz(); // Kurventafel 1,5 × 0,5 m mit Pfosten; Fläche in der lokalen xy-Ebene, Vorderseite +z (Tafel selbst: Textur)
		this.G.kt = T;
		return this.M;
	}

	// Kurventafel-Textur: rote Winkelpfeile auf Weiß mit rotem Rand (Richtungstafel in Kurven, Zeichen 625)
	kurvenTextur() {
		if (this.kt) return this.kt;
		const c = document.createElement('canvas'); c.width = 384; c.height = 128; const g = c.getContext('2d');
		g.fillStyle = '#f4f4ef'; g.fillRect(0, 0, 384, 128); g.strokeStyle = '#c4121f'; g.lineWidth = 8; g.strokeRect(4, 4, 376, 120);
		g.fillStyle = '#c4121f';
		for (let k = 0; k < 3; k++) { const x = 70 + k * 90; g.beginPath(); g.moveTo(x, 22); g.lineTo(x + 52, 64); g.lineTo(x, 106); g.lineTo(x + 20, 106); g.lineTo(x + 72, 64); g.lineTo(x + 20, 22); g.closePath(); g.fill(); }
		const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.userData.geteilt = true;
		const mat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }); mat.userData.geteilt = true;
		// Geometrie: Tafel 1,5 × 0,5 m, Unterkante 0,9 m; hinten zwei Pfosten (UV in den weißen Rand reicht, Pfosten bleiben hell – nur Platzhalter, Farbe über die Tafelfarbe)
		const N = new Netz(), w = 0.75, h0 = 0.9, h1 = 1.4;
		N.vier([[-w, h0, 0], [w, h0, 0], [w, h1, 0], [-w, h1, 0]], 0, 0, 1, [[0, 0], [1, 0], [1, 1], [0, 1]], FARBE.weiss);
		this.kt = { mat, geo: N.geo() };
		const S = new Netz(); // Pfosten (mit Vertexfarbe, eigenes Material)
		for (const sx of [-0.55, 0.55]) S.kasten(sx, -0.05, 1, 0, 0.04, 0.04, -0.3, h0 + 0.05, FARBE.pfosten);
		this.kt.pfosten = S.geo();
		return this.kt;
	}

	// Pfeilwegweiser-Textur: je Brett 512 × 128 px (112 hoch + 16 Luft), unten links ein graues Feld für Rückseiten und Pfosten
	wegweiserTextur(bretter) {
		const key = JSON.stringify(bretter); if (this.texte.has(key)) return this.texte.get(key);
		const n = bretter.length, W = 640, H = 128 * n, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
		const GELB = '#f5c000', FONT = '"DIN Alternate","Arial Narrow",Arial,sans-serif';
		g.fillStyle = '#7d8084'; g.fillRect(0, H - 8, 8, 8);
		bretter.forEach(([ziel, km, ref, pfeil], i) => {
			const y0 = i * 128 + 6, y1 = y0 + 104, mx = (y0 + y1) / 2, tip = 62;
			g.beginPath();
			if (pfeil > 0) { g.moveTo(8, y0); g.lineTo(W - 8 - tip, y0); g.lineTo(W - 8, mx); g.lineTo(W - 8 - tip, y1); g.lineTo(8, y1); }
			else { g.moveTo(W - 8, y0); g.lineTo(8 + tip, y0); g.lineTo(8, mx); g.lineTo(8 + tip, y1); g.lineTo(W - 8, y1); }
			g.closePath(); g.fillStyle = GELB; g.fill(); g.lineWidth = 6; g.strokeStyle = '#141414'; g.lineJoin = 'round'; g.stroke();
			let x0 = pfeil > 0 ? 22 : 8 + tip + 14; const x1 = pfeil > 0 ? W - 8 - tip - 14 : W - 22;
			g.fillStyle = '#141414'; g.textBaseline = 'middle';
			if (/^B\s*\d/.test(ref)) { // nur Bundesstraßen tragen eine Nummer (gelbes Schild, schwarze Ziffern); L- und K-Nummern stehen nicht auf Wegweisern
				g.fillStyle = GELB; g.fillRect(x0, mx - 33, 104, 66); g.lineWidth = 5; g.strokeStyle = '#141414'; g.strokeRect(x0 + 2.5, mx - 30.5, 99, 61);
				g.fillStyle = '#141414'; g.font = `bold 44px ${FONT}`; g.textAlign = 'center'; g.fillText(ref.replace(/\s+/g, ' '), x0 + 52, mx + 3); x0 += 120;
			}
			g.textAlign = 'right'; g.font = `bold 62px ${FONT}`; g.fillText(km, x1, mx + 3);
			const kmB = g.measureText(km).width; let px = 64; g.textAlign = 'left';
			g.font = `bold ${px}px ${FONT}`; while (g.measureText(ziel).width > x1 - kmB - 26 - x0 && px > 24) { px -= 2; g.font = `bold ${px}px ${FONT}`; }
			g.fillText(ziel, x0, mx + 3);
		});
		const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.userData.geteilt = true;
		const mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5 }); mat.userData.geteilt = true;
		const aus = { mat, n }; this.texte.set(key, aus); return aus;
	}

	baueKachel(t) {
		const d = this.bereit && this.k[t.i + '_' + t.j]; if (!d) return;
		const M = this.stoffe(), W = this.welt, g = t.gruppe, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1);
		// Leitpfosten
		if (d.pf?.length) {
			const im = new THREE.InstancedMesh(this.G.pf, M.teil, d.pf.length);
			d.pf.forEach(([x, z, a], n) => { q.setFromAxisAngle(UP, -a / 100); m4.compose(p3.set(x, W.hoehe(x, z), z), q, s3); im.setMatrixAt(n, m4); });
			im.castShadow = false; im.receiveShadow = false; im.userData.ls = 1; im.computeBoundingSphere(); g.add(im);
		}
		// Leitplanken am Hang: Stücke zwischen zwei Datenpunkten (ca. 4 m), Länge über die x-Skalierung
		if (d.lp?.length) {
			const im = new THREE.InstancedMesh(this.G.lp, M.teil, d.lp.length);
			d.lp.forEach(([ax, az, bx, bz], n) => {
				const l = Math.hypot(bx - ax, bz - az) || 4, mx = (ax + bx) / 2, mz = (az + bz) / 2, y = (W.hoehe(ax, az) + W.hoehe(bx, bz)) / 2;
				q.setFromAxisAngle(UP, -Math.atan2(bz - az, bx - ax)); m4.compose(p3.set(mx, y, mz), q, s3.set(l / 4, 1, 1)); im.setMatrixAt(n, m4);
			});
			s3.set(1, 1, 1); im.userData.ls = 1; im.computeBoundingSphere(); g.add(im);
		}
		// Kurventafeln: Tafel blickt zur Fahrbahn; Pfeilrichtung (±1) über die Spiegelung
		if (d.kt?.length) {
			const K = this.kurvenTextur(), tafel = new THREE.InstancedMesh(K.geo, K.mat, d.kt.length), pf = new THREE.InstancedMesh(K.pfosten, M.teil, d.kt.length);
			d.kt.forEach(([x, z, a, sinn], n) => {
				q.setFromAxisAngle(UP, Math.PI / 2 - a / 100); const y = W.hoehe(x, z); // lokal +z → Blickrichtung (cos a, sin a)
				m4.compose(p3.set(x, y, z), q, s3.set(sinn < 0 ? -1 : 1, 1, 1)); tafel.setMatrixAt(n, m4);
				m4.compose(p3.set(x, y, z), q, s3.set(1, 1, 1)); pf.setMatrixAt(n, m4);
			});
			s3.set(1, 1, 1); tafel.userData.ls = pf.userData.ls = 1; tafel.computeBoundingSphere(); pf.computeBoundingSphere(); g.add(tafel, pf);
		}
		// Wegweiser
		for (const s of d.ws || []) this.baueWegweiser(g, s);
	}

	baueWegweiser(g, s) {
		const W = this.welt, T = this.wegweiserTextur(s.b), a = s.a / 100, nx = Math.cos(a), nz = Math.sin(a), tx = nz, tz = -nx, n = s.b.length; // t = rechts vom Betrachter (Tafel blickt nach (nx, nz))
		const y0 = W.hoehe(s.x, s.z), BW = 2.1, BH = 0.352, DY = 0.43, unten = y0 + 1.5, N = new Netz();
		const gv = 4 / (128 * n), grau = [0.004, gv]; // UV im grauen Feld (unten links)
		const ecke = (u, h, y) => [s.x + tx * u + nx * h, y, s.z + tz * u + nz * h];
		for (let i = 0; i < n; i++) {
			const yt = unten + (n - 1 - i) * DY + BH + 0.02, yb = yt - BH, v1 = 1 - (i * 128 + 6) / (128 * n), v0 = 1 - (i * 128 + 110) / (128 * n);
			N.vier([ecke(-BW / 2, 0, yb), ecke(BW / 2, 0, yb), ecke(BW / 2, 0, yt), ecke(-BW / 2, 0, yt)], nx, 0, nz, [[0.0125, v0], [0.9875, v0], [0.9875, v1], [0.0125, v1]], FARBE.weiss);
			// Rückseite: graue Fläche, etwas kleiner als die Tafel
			N.vier([ecke(-BW / 2 + 0.03, -0.012, yb + 0.02), ecke(BW / 2 - 0.03, -0.012, yb + 0.02), ecke(BW / 2 - 0.03, -0.012, yt - 0.02), ecke(-BW / 2 + 0.03, -0.012, yt - 0.02)], -nx, 0, -nz, [grau, grau, grau, grau], FARBE.weiss);
		}
		const yo = unten + (n - 1) * DY + BH + 0.1;
		N.kasten(s.x - nx * 0.06, s.z - nz * 0.06, nx, nz, 0.045, 0.045, y0 - 0.3, yo, FARBE.weiss, grau);
		const m = new THREE.Mesh(N.geo(), T.mat); m.castShadow = false; m.receiveShadow = false; m.userData.ls = 1; g.add(m);
	}
}
