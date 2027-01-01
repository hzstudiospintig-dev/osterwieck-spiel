// Ortsschilder überall (G3, Wunsch 15.12.2026: „Ortsschilder überall einfügen, einfach ganz simpel, da wo die in echt auch wären … manchmal sind wir ein bisschen lost
// und da wäre so ein kleines Ortsschild, was man so lesen kann, wenn man davor steht, schon praktisch“).
// Daten: daten/strasse/ortsschilder.json (werkzeug/ortsschilder_erzeuge.py): je Eingang eines Ortes zwei Schilder (rechts für den, der hineinfährt, und gegenüber),
// Lage aus OSM-Knoten city_limit, sonst an der Grenze der Bebauung an jeder Straße in den Ort. Ein Schild ist beidseitig: Vorderseite (zum Hineinfahrenden) = gelbe
// Ortstafel mit Ortsname und Landkreis, Rückseite (zum Hinausfahrenden) = dieselbe Tafel durchgestrichen (Ortsausgang).
// Leistung: ein Schrift-Atlas (alle Orte, beide Seiten, 256 × 128 je Feld; auf minimal/niedrig 160 × 80), je Kachel EIN Gitter (Tafeln und Pfosten zusammen), ein Material für alle.
// Kollision: nur die beiden Pfosten (als Stämme der Kachel, t.staemme), sonst nichts.
import * as THREE from 'three';

const SPALTEN = 8;
const GELB = '#f7d31c';

export class Ortsschilder {
	constructor(welt) { this.welt = welt; this.bereit = false; this.jeKachel = new Map(); }
	async lade() {
		try {
			const a = await fetch('daten/strasse/ortsschilder.json'); if (!a.ok) return;
			this.daten = await a.json();
		} catch (e) { console.warn('Ortsschilder', e); return; }
		// Rückseiten (Zeichen 311, Ortsausgang): je Paar (Ort, Folgeort) ein Atlas-Feld hinter den Vorderseiten (Feld n = Vorderseite des Ortes n)
		this.paare = new Map(); const nOrte = this.daten.orte.length;
		for (const s of this.daten.s) { const kk = s[4] + '|' + (s[6] ?? -1); if (!this.paare.has(kk)) this.paare.set(kk, nOrte + this.paare.size); }
		for (const s of this.daten.s) {
			const k = Math.floor(s[0] / this.welt.K) + ',' + Math.floor(s[1] / this.welt.K);
			let l = this.jeKachel.get(k); if (!l) this.jeKachel.set(k, l = []); l.push(s);
		}
		this.bereit = true;
	}
	// Atlas: Feld 2n = Vorderseite des Ortes n, 2n+1 = Rückseite (durchgestrichen), letztes Feld = Stahlgrau (Pfosten)
	baueAtlas() {
		if (this.mat) return this.mat;
		const klein = ['minimal', 'niedrig'].includes(this.welt.letzteStufe?.name), W = klein ? 160 : 256, H = W / 2;
		const felder = this.daten.orte.length + this.paare.size + 1, zeilen = Math.ceil(felder / SPALTEN);
		const c = document.createElement('canvas'); c.width = SPALTEN * W; c.height = zeilen * H; const g = c.getContext('2d');
		const text = (t, x, y, px, fett = true) => { let q = px; g.font = `${fett ? '700 ' : '500 '}${q}px "Arial Narrow","DIN Alternate","Helvetica Neue",Arial,sans-serif`; while (g.measureText(t).width > W - 34 * (W / 256) && q > 8) { q -= 1; g.font = `${fett ? '700 ' : '500 '}${q}px "Arial Narrow","DIN Alternate","Helvetica Neue",Arial,sans-serif`; } g.fillText(t, x, y); };
		const zeichne = (f, name, zeile2, seite) => {
			const x0 = (f % SPALTEN) * W, y0 = Math.floor(f / SPALTEN) * H, u = W / 256;
			g.save(); g.translate(x0, y0); g.beginPath(); g.rect(0, 0, W, H); g.clip();
			g.fillStyle = GELB; g.fillRect(0, 0, W, H);
			g.strokeStyle = '#111'; g.lineWidth = 9 * u; g.strokeRect(5 * u, 5 * u, W - 10 * u, H - 10 * u);
			g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
			text(name, W / 2, H * 0.43, 62 * u);
			text(zeile2, W / 2, H * 0.80, 21 * u, false);
			if (seite) { // Rückseite: schwarzer Schrägbalken (Ortsausgang)
				g.fillStyle = '#111'; g.beginPath(); g.moveTo(8 * u, H - 6 * u); g.lineTo(26 * u, H - 6 * u); g.lineTo(W - 8 * u, 6 * u); g.lineTo(W - 26 * u, 6 * u); g.closePath(); g.fill();
			}
			g.restore();
		};
		this.daten.orte.forEach(([name, kreis], n) => zeichne(n, name, kreis, 0));
		for (const [kk, f] of this.paare) { const [o, fo] = kk.split('|').map(Number); zeichne(f, this.daten.orte[o][0], fo >= 0 ? 'weiter: ' + this.daten.folge[fo] : this.daten.orte[o][1], 1); }
		const f = felder - 1, x0 = (f % SPALTEN) * W, y0 = Math.floor(f / SPALTEN) * H; g.fillStyle = '#6d7278'; g.fillRect(x0, y0, W, H);
		const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = klein ? 2 : 8; tex.userData.geteilt = true;
		// Nachts (Wunsch 15.12.2026: „nachts aus der Nähe schwer lesbar“): Eine echte Ortstafel ist rückstrahlend, hier leuchtet sie schwach selbst (emissive = dieselbe Tafel,
		// Stärke nacht(k) von tageszeit.js), damit sie auch ohne Scheinwerfer lesbar ist; zugleich sinkt die Grundhelligkeit (color), damit der Scheinwerfer
		// (SpotLight, nah sehr stark) die gelbe Fläche nicht weiß überstrahlt und die schwarze Schrift Kontrast behält.
		this.mat = new THREE.MeshStandardMaterial({ map: tex, color: 0xcfcfcf, roughness: 0.85, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 });
		this.mat.userData.geteilt = true;
		this.nacht(this.k || 0);
		this.zeilen = zeilen; this.felder = felder;
		return this.mat;
	}
	// k = 0 (Tag) … 1 (tiefe Nacht), gestellt von tageszeit.js: Selbstleuchten rauf, Grundhelligkeit runter (siehe baueAtlas)
	nacht(k) {
		this.k = k;
		if (!this.mat) return;
		this.mat.emissiveIntensity = 0.42 * k;
		const g = 0.81 * (1 - 0.4 * k); this.mat.color.setRGB(g, g, g);
	}
	uvFeld(f) { const sp = f % SPALTEN, ze = Math.floor(f / SPALTEN); return [sp / SPALTEN, 1 - (ze + 1) / this.zeilen, (sp + 1) / SPALTEN, 1 - ze / this.zeilen]; }
	baueKachel(t) {
		if (!this.bereit) return;
		const liste = this.jeKachel.get(t.i + ',' + t.j); if (!liste || !liste.length) return;
		const mat = this.baueAtlas(), pos = [], nor = [], uv = [], idx = [];
		let n = 0;
		const ecke = (x, y, z, nx, ny, nz, u, v) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(u, v); return n++; };
		// Fläche aus vier Punkten (Umlauf so, dass die Normale (nx, ny, nz) vorn liegt), Bild u0 v0 … u1 v1 über die Ecken LO, RO, RU, LU
		const flaeche = (P, nx, ny, nz, bild) => {
			const [u0, v0, u1, v1] = bild, U = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
			const ax = P[1][0] - P[0][0], ay = P[1][1] - P[0][1], az = P[1][2] - P[0][2], bx = P[2][0] - P[0][0], by = P[2][1] - P[0][1], bz = P[2][2] - P[0][2];
			const dot = (ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz;
			const o = dot >= 0 ? [0, 1, 2, 3] : [0, 3, 2, 1];
			const i = o.map(k => ecke(P[k][0], P[k][1], P[k][2], nx, ny, nz, U[k][0], U[k][1]));
			idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
		};
		const stahl = this.uvFeld(this.felder - 1), sm = [(stahl[0] + stahl[2]) / 2, (stahl[1] + stahl[3]) / 2];
		const kasten = (x, z, dx, dz, hl, hb, y0, y1) => { // Pfosten (Stahlgrau)
			const rx = -dz, rz = dx, E = (a, s, y) => [x + dx * a * hl + rx * s * hb, y, z + dz * a * hl + rz * s * hb], bild = [sm[0], sm[1], sm[0], sm[1]];
			flaeche([E(-1, -1, y1), E(1, -1, y1), E(1, 1, y1), E(-1, 1, y1)], 0, 1, 0, bild);
			flaeche([E(-1, 1, y0), E(1, 1, y0), E(1, 1, y1), E(-1, 1, y1)], rx, 0, rz, bild);
			flaeche([E(-1, -1, y0), E(1, -1, y0), E(1, -1, y1), E(-1, -1, y1)], -rx, 0, -rz, bild);
			flaeche([E(1, -1, y0), E(1, 1, y0), E(1, 1, y1), E(1, -1, y1)], dx, 0, dz, bild);
			flaeche([E(-1, -1, y0), E(-1, 1, y0), E(-1, 1, y1), E(-1, -1, y1)], -dx, 0, -dz, bild);
		};
		const BR = 1.3, HO = 0.65;                                   // Tafel in Metern (echte Ortstafel ca. 1,0 × 0,5 – etwas größer, damit man sie aus der Nähe gut liest)
		for (const [x, z, dxm, dzm, ort, seite, folge] of liste) {
			const dx = dxm / 1000, dz = dzm / 1000, rx = -dz, rz = dx, boden = this.welt.hoehe(x, z), y1 = boden + 1.55 + HO, y0 = boden + 1.55, hw = BR / 2;
			// Vorderseite (Normale −d, zeigt zum Hineinfahrenden), Rückseite (Normale +d, zeigt zum Hinausfahrenden); LO = links oben aus Sicht des Betrachters
			const vorn = [[x - rx * hw - dx * 0.025, y1, z - rz * hw - dz * 0.025], [x + rx * hw - dx * 0.025, y1, z + rz * hw - dz * 0.025], [x + rx * hw - dx * 0.025, y0, z + rz * hw - dz * 0.025], [x - rx * hw - dx * 0.025, y0, z - rz * hw - dz * 0.025]];
			const hinten = [[x + rx * hw + dx * 0.025, y1, z + rz * hw + dz * 0.025], [x - rx * hw + dx * 0.025, y1, z - rz * hw + dz * 0.025], [x - rx * hw + dx * 0.025, y0, z - rz * hw + dz * 0.025], [x + rx * hw + dx * 0.025, y0, z + rz * hw + dz * 0.025]];
			flaeche(vorn, -dx, 0, -dz, this.uvFeld(ort)); flaeche(hinten, dx, 0, dz, this.uvFeld(this.paare.get(ort + '|' + (folge ?? -1))));
			for (const o of [-1, 1]) {
				const px = x + rx * (hw - 0.09) * o, pz = z + rz * (hw - 0.09) * o, fuss = this.welt.hoehe(px, pz) - 0.3;
				kasten(px, pz, dx, dz, 0.035, 0.035, fuss, y1 + 0.08);
				t.staemme.push([px, pz]); // Pfosten als Hindernis (wie ein Stamm)
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
		const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; t.gruppe.add(m);
	}
}
