// Snowboard-Strecke Brocken → Ilsenburg (30.12.2026): Streckendaten (daten/skistrecke.json, gerechnet von werkzeug/snowboard_strecke.py) und alles, was an der
// Strecke steht: Brettständer am Gipfel, Schilder und Stangen, Steinblöcke, Zielplatz mit Bogen, Haltestellen des Brocken-Shuttles, dazu das Schneeband auf der Strecke
// (wird nach unten dünner), Streckenabfrage (nächster Punkt, Breite, Schneelage) und Zeitmessung (Tore). Das Fahren selbst steht in fahrzeuge/snowboard.js.
// Gelände und Objekte: Höhen kommen aus welt.hoehe (Kacheln, solange sie fehlen aus dem groben Raster) und werden alle ~1 s für alles in 600 m Umkreis neu geholt.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { schneeBandSetzen, WINTER, glatt, rauschen, ladeFeld } from './schnee.js';
import { blockForm } from './harz_formen.js';

const H0 = 118.53;
const ZELLE = 32;
export const BRETT_FARBEN = [
	{ name: 'Gletscherblau', a: '#1f6fb5', b: '#e9f3fb', muster: 'welle' },
	{ name: 'Tannengrün', a: '#1d5a3a', b: '#e8d9a8', muster: 'streifen' },
	{ name: 'Signalrot', a: '#c4222b', b: '#16181c', muster: 'zacken' },
	{ name: 'Sonnengelb', a: '#f0b21a', b: '#2b2f36', muster: 'punkte' },
	{ name: 'Nachtschwarz', a: '#1b1d22', b: '#c9a24a', muster: 'streifen' },
	{ name: 'Holz natur', a: '#c79b62', b: '#5a3b1e', muster: 'maserung' },
];

// Textur der Brettoberseite je Farbe (Canvas, 128 × 512), geteilt von Ständer, Fahrer und Mitspielern
const brettTex = [];
export function brettTextur(i) {
	if (brettTex[i]) return brettTex[i];
	const F = BRETT_FARBEN[i % BRETT_FARBEN.length], c = document.createElement('canvas'); c.width = 128; c.height = 512;
	const g = c.getContext('2d'); g.fillStyle = F.a; g.fillRect(0, 0, 128, 512);
	g.fillStyle = F.b; g.strokeStyle = F.b; g.lineWidth = 6;
	if (F.muster === 'welle') { for (let k = 0; k < 6; k++) { g.beginPath(); for (let y = 0; y <= 512; y += 8) g.lineTo(64 + Math.sin(y * 0.03 + k) * (28 - k * 3) + (k - 3) * 10, y); g.globalAlpha = 0.35 + k * 0.1; g.stroke(); } g.globalAlpha = 1; }
	else if (F.muster === 'streifen') { g.fillRect(18, 0, 10, 512); g.fillRect(100, 0, 10, 512); g.fillRect(0, 150, 128, 12); g.fillRect(0, 350, 128, 12); }
	else if (F.muster === 'zacken') { g.beginPath(); for (let y = 0; y < 512; y += 32) { g.lineTo(y % 64 ? 20 : 108, y); } g.lineTo(64, 512); g.lineTo(128, 512); g.lineTo(128, 0); g.lineTo(0, 0); g.closePath(); g.globalAlpha = 0.9; g.fill(); g.globalAlpha = 1; }
	else if (F.muster === 'punkte') { for (let k = 0; k < 40; k++) { g.beginPath(); g.arc(14 + (k * 53) % 100, 20 + (k * 37) % 480, 5 + (k % 4) * 2, 0, 7); g.fill(); } }
	else { for (let k = 0; k < 40; k++) { g.globalAlpha = 0.25; g.beginPath(); g.moveTo(10 + (k * 29) % 108, 0); g.bezierCurveTo(10 + (k * 29) % 108 + 14, 170, 10 + (k * 29) % 108 - 14, 340, 10 + (k * 29) % 108, 512); g.lineWidth = 2; g.stroke(); } g.globalAlpha = 1; }
	g.fillStyle = 'rgba(255,255,255,.85)'; g.font = 'bold 30px system-ui'; g.save(); g.translate(64, 256); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.fillText('HZ BROCKEN', 0, 10); g.restore();
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; brettTex[i] = t; return t;
}

const klemme = (v, a, b) => (v < a ? a : v > b ? b : v);
const weich = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export class Strecke {
	constructor(d) {
		this.d = d; this.laenge = d.laenge;
		const mach = (pkt, name, von = 0) => {
			const n = pkt.length, x = new Float32Array(n), z = new Float32Array(n), y = new Float32Array(n), b = new Float32Array(n), f = new Uint8Array(n), s = new Float32Array(n);
			for (let i = 0; i < n; i++) { x[i] = pkt[i][0]; z[i] = pkt[i][1]; y[i] = pkt[i][2]; b[i] = pkt[i][3]; f[i] = pkt[i][4] || 0; if (i) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]); }
			return { name, n, x, z, y, b, f, s };
		};
		this.linien = [mach(d.punkte, 'haupt')];
		for (const v of d.varianten || []) this.linien.push(Object.assign(mach(v.punkte, v.name), { von: v.von, bis: v.bis }));
		this.gitter = new Map();
		this.linien.forEach((L, li) => { for (let i = 0; i < L.n; i++) { const k = Math.floor(L.x[i] / ZELLE) * 100000 + Math.floor(L.z[i] / ZELLE); let a = this.gitter.get(k); if (!a) this.gitter.set(k, a = []); a.push(li, i); } });
		this.steine = (d.steine || []).map(([x, z, r, rot]) => ({ x, z, r, rot }));
		this.steinGitter = new Map();
		for (const st of this.steine) { const k = Math.floor(st.x / ZELLE) * 100000 + Math.floor(st.z / ZELLE); let a = this.steinGitter.get(k); if (!a) this.steinGitter.set(k, a = []); a.push(st); }
		this.tragen = d.tragen || []; this.spruenge = d.spruenge || [];
		this.kicker = (d.kicker || []).map(k => ({ ...k, c: Math.cos(k.dir), s: Math.sin(k.dir) }));
		this.start = d.start; this.ziel = d.ziel; this.gipfel = d.gipfel;
		// Tore für die Zeitmessung: 7 Zwischentore + Ziel auf der Hauptlinie (nicht dort, wo eine Variante abzweigt)
		const H = this.linien[0], sperr = (this.linien.slice(1)).map(v => [H.s[Math.min(H.n - 1, v.von)] - 30, H.s[Math.min(H.n - 1, v.bis)] + 30]);
		this.tore = [];
		for (let k = 1; k <= 7; k++) { let s = this.laenge * k / 8; for (let t = 0; t < 40 && sperr.some(([a, b]) => s >= a && s <= b); t++) s += 12; this.tore.push(this.punktBei(s)); }
		this.tore.push({ x: this.ziel.x, z: this.ziel.z, s: this.laenge });
		this._nahe = { x: 1e9, z: 1e9, r: null, t: -1 };
	}
	punktBei(s, li = 0) {
		const L = this.linien[li]; let i = 0; s = klemme(s, 0, L.s[L.n - 1]); while (i < L.n - 2 && L.s[i + 1] < s) i++;
		const t = (s - L.s[i]) / Math.max(1e-6, L.s[i + 1] - L.s[i]);
		return { x: L.x[i] + (L.x[i + 1] - L.x[i]) * t, z: L.z[i] + (L.z[i + 1] - L.z[i]) * t, y: L.y[i] + (L.y[i + 1] - L.y[i]) * t, b: L.b[i], i, s };
	}
	// Nächster Streckenpunkt: { li, i, d (Abstand), q (seitlich, links +), s (Weg auf der Linie), b (Breite), y (Höhe, Spielhöhe), f (Flags), dx, dz (Fahrtrichtung) } oder null (weiter als maxD)
	nahe(x, z, maxD = 60) {
		const c = this._nahe;
		if (Math.abs(c.x - x) < 0.5 && Math.abs(c.z - z) < 0.5 && c.maxD === maxD) return c.r;
		let best = null, bd = maxD * maxD; const r = Math.ceil(maxD / ZELLE), cx = Math.floor(x / ZELLE), cz = Math.floor(z / ZELLE);
		for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
			const arr = this.gitter.get((cx + a) * 100000 + cz + b); if (!arr) continue;
			for (let k = 0; k < arr.length; k += 2) {
				const L = this.linien[arr[k]], i = arr[k + 1], dx = L.x[i] - x, dz = L.z[i] - z, dd = dx * dx + dz * dz;
				if (dd < bd) { bd = dd; best = [arr[k], i]; }
			}
		}
		let res = null;
		if (best) {
			const L = this.linien[best[0]]; let i = best[1];
			// Lot auf die beiden angrenzenden Strecken
			let bq = 1e18, bt = 0, bi = i;
			for (const j of [i - 1, i]) {
				if (j < 0 || j >= L.n - 1) continue;
				const ax = L.x[j], az = L.z[j], ex = L.x[j + 1] - ax, ez = L.z[j + 1] - az, l2 = ex * ex + ez * ez, t = klemme(((x - ax) * ex + (z - az) * ez) / l2, 0, 1), px = ax + ex * t - x, pz = az + ez * t - z, q = px * px + pz * pz;
				if (q < bq) { bq = q; bt = t; bi = j; }
			}
			const j = bi, ex = L.x[j + 1] - L.x[j], ez = L.z[j + 1] - L.z[j], l = Math.hypot(ex, ez) || 1, px = L.x[j] + ex * bt, pz = L.z[j] + ez * bt;
			res = { li: best[0], i: j, d: Math.sqrt(bq), q: ((x - px) * (-ez / l) + (z - pz) * (ex / l)) * -1, s: L.s[j] + bt * l, b: L.b[j] + (L.b[j + 1] - L.b[j]) * bt, y: L.y[j] + (L.y[j + 1] - L.y[j]) * bt, f: L.f[j], dx: ex / l, dz: ez / l };
		}
		c.x = x; c.z = z; c.maxD = maxD; c.r = res; return res;
	}
	// Liegt (s auf der Hauptlinie) in einem „tragen“-Stück? → [s0, s1, art] oder null; ab = Vorlauf in m
	tragenBei(s, ab = 0) { for (const t of this.tragen) if (s >= t[0] - ab && s <= t[1]) return t; return null; }
	// Schneedicke des Bands 0…1 je Höhe ü. NHN: oben gepflegt, unten dünner, am Ziel fast weg. Im Sommer: Kunstschnee, überall gleich dick.
	banddicke(yN, sRel) {
		if (WINTER.w < 0.5) return 0.9 * (1 - 0.55 * weich(0.9, 1, sRel));
		return (0.38 + 0.62 * weich(330, 580, yN)) * (yN > 286 ? 1 : weich(268, 286, yN));
	}
	// Schneelage durch das Band (0…1) an einer Stelle (Spielkoordinaten); gleiche Formel für Physik und Bild
	bandLage(x, z) {
		const n = this.nahe(x, z, 28); if (!n) return 0;
		const winter = WINTER.w >= 0.5, hb = (winter ? n.b : Math.min(n.b, 9)) * 0.5;
		const rand = hb * (0.92 + 0.14 * (rauschen(n.s * 0.09, n.li * 3.1) - 0.5) * 2);
		const quer = 1 - weich(rand - 1.2, rand + 1.2, Math.abs(n.q));
		if (quer <= 0) return 0;
		const L = this.linien[n.li], sRel = n.li === 0 ? n.s / this.laenge : 0.5;
		const dk = this.banddicke(n.y + H0, sRel), d = dk * (winter ? 0.65 + 0.95 * rauschen(n.s * 0.07 + 7, n.li * 5.3 + 2.2) : 1); // dünn = Lücken: Flecken von rund 15 m Länge
		return klemme(d, 0, 1) * quer;
	}
	// Zusatzhöhe der Kicker (Schneerampen) an (x, z): steigt über L m weich an und bricht an der Kante ab
	kickerH(x, z) {
		for (const k of this.kicker) {
			const dx = x - k.x, dz = z - k.z; if (dx * dx + dz * dz > 100) continue;
			const u = dx * k.s + dz * k.c, v = dx * k.c - dz * k.s; if (u < 0 || u > k.L || Math.abs(v) > k.B / 2 + 0.8) continue;
			return k.H * Math.pow(u / k.L, 1.7) * (1 - weich(k.B / 2 - 0.6, k.B / 2 + 0.8, Math.abs(v)));
		}
		return 0;
	}
	// Steinblock im Umkreis r um (x, z)? → { x, z, r } oder null
	steinNah(x, z, r) {
		const cx = Math.floor(x / ZELLE), cz = Math.floor(z / ZELLE);
		for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const arr = this.steinGitter.get((cx + a) * 100000 + cz + b); if (arr) for (const st of arr) { const rr = st.r * 0.85 + r; if ((st.x - x) ** 2 + (st.z - z) ** 2 < rr * rr) return st; } }
		return null;
	}
	// Sprung in der Nähe (Kante vorn)? (für Hinweise)
	sprungVorn(x, z, dx, dz, weit = 40) {
		for (const s of this.spruenge) { const vx = s.x - x, vz = s.z - z, l = Math.hypot(vx, vz); if (l < weit && l > 4 && (vx * dx + vz * dz) / l > 0.8) return s; }
		return null;
	}
}

// ---------- Schilder (Texturatlas) ----------
const SCHILD_B = 256, SCHILD_H = 64;
function schildAtlas(texte) {
	const sp = 4, zeilen = Math.ceil(texte.length / sp), c = document.createElement('canvas'); c.width = SCHILD_B * sp; c.height = SCHILD_H * Math.max(1, zeilen);
	const g = c.getContext('2d');
	texte.forEach((t, k) => {
		const x = (k % sp) * SCHILD_B, y = Math.floor(k / sp) * SCHILD_H;
		const art = t.art; let grund = '#6a4a2c', schrift = '#f3ead2', rand = '#3b2915';
		if (art === 'tragen') { grund = '#e2851a'; schrift = '#1c1408'; rand = '#5c3a0a'; }
		else if (art === 'an') { grund = '#2f7d46'; schrift = '#f3ead2'; rand = '#173f23'; }
		else if (art === 'koenner') { grund = '#17181b'; schrift = '#f3ead2'; rand = '#e8e0cc'; }
		else if (art === 'ziel') { grund = '#b0262b'; schrift = '#fff'; rand = '#3b0f12'; }
		else if (art === 'start') { grund = '#1f6fb5'; schrift = '#fff'; rand = '#0e2e4b'; }
		g.fillStyle = rand; g.fillRect(x, y, SCHILD_B, SCHILD_H); g.fillStyle = grund; g.fillRect(x + 4, y + 4, SCHILD_B - 8, SCHILD_H - 8);
		if (art === 'km' || art === 'start' || art === 'ziel') { g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; for (let r = 12; r < SCHILD_H - 6; r += 9) { g.beginPath(); g.moveTo(x + 6, y + r); g.lineTo(x + SCHILD_B - 6, y + r + 1.5); g.stroke(); } } // Holzmaserung
		g.fillStyle = schrift; g.textAlign = 'center'; g.textBaseline = 'middle';
		let txt = t.text; if (art === 'pfeil') txt = (t.dreh === 'l' ? '← ' : '') + t.text + (t.dreh === 'r' ? ' →' : '');
		let px = 30; g.font = `bold ${px}px system-ui,sans-serif`; while (g.measureText(txt).width > SCHILD_B - 24 && px > 14) { px -= 2; g.font = `bold ${px}px system-ui,sans-serif`; }
		g.fillText(txt, x + SCHILD_B / 2, y + SCHILD_H / 2 + 2);
	});
	const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
	return { tex, spalten: sp, zeilen: Math.max(1, zeilen), b: c.width, h: c.height };
}

// ---------- Brett (gemeinsames Modell für Ständer, Fahrer, Mitspieler) ----------
// Länge 1,58 m, Breite 0,26 m (Taille 0,24), Twin-Tip: beide Enden hochgebogen. Ursprung = Brettmitte auf der Standfläche, Nase = +Z.
export function baueBrettGeo() {
	const N = 24, W = 6, pos = [], uv = [], idx = [], L = 1.58;
	for (let i = 0; i <= N; i++) {
		const t = i / N, z = (t - 0.5) * L, e = Math.abs(t - 0.5) * 2;
		const halb = 0.118 + 0.011 * e * e; // Taille eng (23,6 cm), Enden breit (26 cm)
		const hoch = Math.max(0, e - 0.72) / 0.28; const y = 0.02 + hoch * hoch * 0.075; // Aufbiegung an den Enden
		for (let j = 0; j <= W; j++) {
			const u = j / W - 0.5; pos.push(u * 2 * halb, y, z); uv.push(j / W, t);
		}
	}
	const dick = 0.016, n = pos.length / 3;
	const oben = new Float32Array(pos), unten = new Float32Array(pos.length); for (let k = 0; k < n; k++) { unten[k * 3] = pos[k * 3]; unten[k * 3 + 1] = pos[k * 3 + 1] - dick; unten[k * 3 + 2] = pos[k * 3 + 2]; }
	const gO = new THREE.BufferGeometry(); gO.setAttribute('position', new THREE.BufferAttribute(oben, 3)); gO.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
	for (let i = 0; i < N; i++) for (let j = 0; j < W; j++) { const a = i * (W + 1) + j, b = a + 1, c = a + W + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
	gO.setIndex(idx); gO.computeVertexNormals();
	const gU = new THREE.BufferGeometry(); gU.setAttribute('position', new THREE.BufferAttribute(unten, 3)); gU.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gU.setIndex(idx.slice().reverse().map((_, k, a) => a[k])); gU.computeVertexNormals();
	return { oben: gO, unten: gU };
}
let brettGeo = null, brettTeile = null;
const brettStoff = [];
// Gruppe mit Brett (Oberseite bunt, Unterseite weiß), Bindungen (Schalen, Fersenbügel) und Gurten. i = Farbe 0…5. Vier Netze je Brett, Geometrie geteilt.
export function baueBrett(i) {
	if (!brettGeo) {
		brettGeo = baueBrettGeo();
		const kasten = (b, h, t, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(b, h, t); g.rotateX(rx); g.translate(x, y, z); return g; };
		const bind = [], riem = [];
		for (const zz of [0.28, -0.28]) {
			bind.push(kasten(0.2, 0.025, 0.2, 0, 0.034, zz), kasten(0.19, 0.12, 0.03, 0, 0.095, zz - 0.09, -0.18));
			riem.push(kasten(0.21, 0.02, 0.07, 0, 0.07, zz + 0.04), kasten(0.21, 0.02, 0.07, 0, 0.06, zz + 0.1));
		}
		brettTeile = { bind: mergeGeometries(bind), riem: mergeGeometries(riem) };
		brettStoff.unten = new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.5, side: THREE.DoubleSide }); brettStoff.bindung = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.6 }); brettStoff.riemen = new THREE.MeshStandardMaterial({ color: 0xd8d8d0, roughness: 0.7 });
		for (const m of [brettStoff.unten, brettStoff.bindung, brettStoff.riemen]) userDataKeinSchnee(m);
	}
	if (!brettStoff[i]) { brettStoff[i] = new THREE.MeshStandardMaterial({ map: brettTextur(i), roughness: 0.38, metalness: 0.05 }); userDataKeinSchnee(brettStoff[i]); }
	const g = new THREE.Group();
	const o = new THREE.Mesh(brettGeo.oben, brettStoff[i]), u = new THREE.Mesh(brettGeo.unten, brettStoff.unten); o.castShadow = true;
	g.add(o, u, new THREE.Mesh(brettTeile.bind, brettStoff.bindung), new THREE.Mesh(brettTeile.riem, brettStoff.riemen));
	return g;
}
function userDataKeinSchnee(m) { m.userData.keinSchnee = true; }

// ---------- Welt an der Strecke ----------
const HOLZ = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.9 }), HOLZ_HELL = new THREE.MeshStandardMaterial({ color: 0x8a6a40, roughness: 0.9 });
const STANGE = new THREE.MeshStandardMaterial({ color: 0xd8581c, roughness: 0.7 });
export class StreckeWelt {
	// api: { scene, welt, camera, hoehe(x,z) }
	constructor(api, strecke) {
		this.api = api; this.S = strecke; this.scene = api.scene; this.gruppe = new THREE.Group(); this.gruppe.name = 'skistrecke'; this.scene.add(this.gruppe);
		this.zeit = 0; this.platz = [];       // feste Orte mit Höhen-Nachführung: { obj, x, z, dy }
		this.stand = null; this.ziel = null; this.shuttle = [];
		this.baueSchilder(); this.baueStangen(); this.baueSteine(); this.baueBand(); this.baueOrte();
		schneeBandSetzen((x, z) => this.S.bandLage(x, z));
		ladeFeld(strecke.d.feld); // Pistenschnee im Shader aus dem Streckenfeld; das alte Bandnetz bleibt aus (nur Wälle, Kicker, Tore, Fahnen sind Netze)
		this.bandMesh.material.visible = false;
	}
	hoehe(x, z) { return this.api.welt.hoehe(x, z); }
	// sichtbare Fläche (Straßen und Pflaster liegen über dem Gelände): für Band, Wälle und Kicker
	ofl(x, z) { const h = this.api.welt.hoehe(x, z), g = this.api.welt.boden?.(x, z, h + 1.2, 3); return g && g.y > h ? g.y : h; }
	setzeAuf(obj, x, z, dy = 0) { obj.position.set(x, this.hoehe(x, z) + dy, z); this.platz.push({ obj, x, z, dy, y: obj.position.y }); this.gruppe.add(obj); return obj; }
	// ----- Schilder -----
	baueSchilder() {
		const S = this.S, liste = [...S.d.schilder];
		const sa = (x, z, dir, text, art, dreh) => liste.push({ x, z, dir, text, art, dreh, s: 0 });
		// Start- und Zielschild
		const st = S.start, zi = S.ziel;
		sa(st.x + 5, st.z - 14, Math.PI, 'Start: Brocken → Ilsenburg ' + (S.laenge / 1000).toFixed(1).replace('.', ',') + ' km', 'start');
		sa(zi.x + 6, zi.z + 4, 0, 'ZIEL Ilsenburg · Zeit gestoppt', 'ziel');
		this.schilder = liste; this.atlas = schildAtlas(liste);
		this.schildMat = new THREE.MeshStandardMaterial({ map: this.atlas.tex, roughness: 0.85 }); this.schildMat.userData.keinSchnee = true;
		this.schildMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.schildMat); this.schildMesh.castShadow = true; this.schildMesh.frustumCulled = false; this.gruppe.add(this.schildMesh);
		this.pfahlMesh = new THREE.Mesh(new THREE.BufferGeometry(), HOLZ); this.pfahlMesh.castShadow = true; this.pfahlMesh.frustumCulled = false; this.gruppe.add(this.pfahlMesh);
		this.schildHoehe = new Float32Array(liste.length).fill(NaN); this.schildSig = '';
	}
	aktualisiereSchilder(cx, cz) {
		const R = 520, nah = []; this.schilder.forEach((s, k) => { if ((s.x - cx) ** 2 + (s.z - cz) ** 2 < R * R) nah.push(k); });
		let sig = ''; for (const k of nah) { const s = this.schilder[k]; const y = this.hoehe(s.x, s.z); if (!(Math.abs(y - this.schildHoehe[k]) < 0.05)) this.schildHoehe[k] = y; sig += k + ':' + y.toFixed(1) + ','; }
		if (sig === this.schildSig) return; this.schildSig = sig;
		const pf = [], pl = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
		const A = this.atlas;
		for (const k of nah) {
			const s = this.schilder[k], y = this.schildHoehe[k], breit = s.art === 'km' || s.art === 'start' || s.art === 'ziel' ? 1.15 : 0.95, hoch = 0.3;
			const f = new THREE.BoxGeometry(0.1, 2.0, 0.1); m.compose(p.set(s.x, y + 0.85, s.z), q.setFromEuler(e.set(0, s.dir, 0)), sc); f.applyMatrix4(m); pf.push(f);
			const pg = new THREE.BoxGeometry(breit, hoch, 0.05), uv = pg.attributes.uv, col = k % A.spalten, row = Math.floor(k / A.spalten);
			// Atlas-Zelle auf allen Flächen, die Vorderseite (+Z) liest man richtig herum
			for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + uv.getX(i)) / A.spalten, 1 - (row + 1 - uv.getY(i)) / A.zeilen);
			m.compose(p.set(s.x, y + 1.65, s.z), q.setFromEuler(e.set(0, s.dir + Math.PI, 0)), sc); pg.applyMatrix4(m); pl.push(pg);
			if (s.art === 'start' || s.art === 'ziel') { const f2 = new THREE.BoxGeometry(0.1, 2.0, 0.1); m.compose(p.set(s.x + Math.cos(s.dir) * 0.9 * 1.0, y + 0.85, s.z - Math.sin(s.dir) * 0.9), q.identity(), sc); f2.applyMatrix4(m); pf.push(f2); }
		}
		this.schildMesh.geometry.dispose(); this.pfahlMesh.geometry.dispose();
		this.schildMesh.geometry = pl.length ? mergeGeometries(pl) : new THREE.BufferGeometry(); this.pfahlMesh.geometry = pf.length ? mergeGeometries(pf) : new THREE.BufferGeometry();
		for (const g of [...pl, ...pf]) g.dispose();
	}
	// ----- Pistenstangen (orange Spitze), je ~45 m an beiden Rändern der Hauptlinie -----
	baueStangen() {
		const L = this.S.linien[0], liste = []; let s = 20;
		while (s < this.S.laenge - 45) {
			const p = this.S.punktBei(s), k = Math.min(L.n - 2, p.i), ex = L.x[k + 1] - L.x[k], ez = L.z[k + 1] - L.z[k], l = Math.hypot(ex, ez) || 1, nx = -ez / l, nz = ex / l;
			const seite = liste.length % 2 ? 1 : -1, halb = p.b / 2 + 0.8; liste.push({ x: p.x + nx * seite * halb, z: p.z + nz * seite * halb });
			s += 42;
		}
		this.stangen = liste;
		const g = new THREE.CylinderGeometry(0.03, 0.03, 2.6, 5); g.translate(0, 1.0, 0);
		this.stangenMesh = new THREE.InstancedMesh(g, STANGE, 80); this.stangenMesh.count = 0; this.stangenMesh.frustumCulled = false; this.stangenMesh.castShadow = false; this.gruppe.add(this.stangenMesh);
		STANGE.userData.keinSchnee = true;
		this.stangenSig = '';
	}
	aktualisiereStangen(cx, cz) {
		const R = 380, m = new THREE.Matrix4(); let n = 0, sig = '';
		for (const s of this.stangen) { if ((s.x - cx) ** 2 + (s.z - cz) ** 2 > R * R || n >= 80) continue; const y = this.hoehe(s.x, s.z); m.makeTranslation(s.x, y - 0.15, s.z); this.stangenMesh.setMatrixAt(n++, m); sig += y.toFixed(1); }
		if (sig === this.stangenSig) return; this.stangenSig = sig; this.stangenMesh.count = n; this.stangenMesh.instanceMatrix.needsUpdate = true;
	}
	// ----- Steinblöcke: gerundete Granit-„Wollsäcke“ (harz_formen.js blockForm), 3 Formen; der Schnee legt sich per Shader als Haube auf die Oberseiten -----
	baueSteine() {
		const stoff = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
		this.steinMesh = [0, 1, 2].map(k => { const m = new THREE.InstancedMesh(blockForm(31 + k * 7, 2, 1.0 + 0.25 * k, 0.62 + 0.1 * k, k === 2 ? 0.5 : 0), stoff, 60); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; this.gruppe.add(m); return m; });
		this.steinSig = '';
	}
	aktualisiereSteine(cx, cz) {
		const R = 300, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), n = [0, 0, 0]; let sig = '';
		for (const s of this.S.steine) {
			if ((s.x - cx) ** 2 + (s.z - cz) ** 2 > R * R) continue; const k = Math.floor(Math.abs(s.rot * 7)) % 3; if (n[k] >= 60) continue; const y = this.hoehe(s.x, s.z);
			sc.set(s.r * 0.9, s.r * 0.8, s.r * (0.85 + 0.2 * Math.sin(s.rot * 3))); m.compose(p.set(s.x, y + s.r * 0.08, s.z), q.setFromEuler(e.set(0.1 * Math.sin(s.rot * 5), s.rot, 0.12 * Math.sin(s.rot))), sc); this.steinMesh[k].setMatrixAt(n[k]++, m); sig += y.toFixed(1);
		}
		if (sig === this.steinSig) return; this.steinSig = sig;
		this.steinMesh.forEach((mm, k) => { mm.count = n[k]; mm.instanceMatrix.needsUpdate = true; });
	}
	// ----- Kicker: Schneerampen mit Kante vorn (Physik: Strecke.kickerH, hier das Bild) -----
	baueKicker() {
		this.kickMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x4c5662 })); this.kickMesh.frustumCulled = false; this.kickMesh.receiveShadow = true; this.kickMesh.castShadow = true; this.gruppe.add(this.kickMesh); this.kickSig = '';
	}
	aktualisiereKicker(cx, cz) {
		const NU = 9, NV = 9, pos = [], idx = []; let sig = '';
		for (const k of this.S.kicker) {
			if ((k.x - cx) ** 2 + (k.z - cz) ** 2 > 450 * 450) continue; const o = pos.length / 3;
			for (let a = 0; a <= NU - 1; a++) for (let b = 0; b < NV; b++) {
				const u = a / (NU - 1) * k.L, v = (b / (NV - 1) - 0.5) * (k.B + 1.6), x = k.x + k.s * u + k.c * v, z = k.z + k.c * u - k.s * v, y = this.ofl(x, z) + this.S.kickerH(x, z) + 0.03;
				pos.push(x, y, z); sig += y.toFixed(1);
			}
			for (let a = 0; a < NU - 1; a++) for (let b = 0; b < NV - 1; b++) { const i0 = o + a * NV + b; idx.push(i0, i0 + 1, i0 + NV, i0 + 1, i0 + NV + 1, i0 + NV); }
		}
		if (sig === this.kickSig) return; this.kickSig = sig;
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); this.kickMesh.geometry.dispose(); this.kickMesh.geometry = g;
	}
	// ----- Schneeband auf der Strecke: Rillen einer präparierten Piste mit weichen Wellen, Schneewälle an den Rändern (höher außen in Kurven), Dicke = Deckkraft -----
	baueBand() {
		const MAXS = 3 * 130, Q = 9, nV = MAXS * Q;
		const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nV * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nV * 4), 4)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nV * 2), 2));
		const nn = new Float32Array(nV * 3); for (let i = 0; i < nV; i++) nn[i * 3 + 1] = 1; geo.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
		const idx = []; for (let s = 0; s < MAXS - 1; s++) for (let j = 0; j < Q - 1; j++) { const a = s * Q + j, b = a + 1, c = a + Q, d = c + 1; idx.push(a, b, c, b, d, c); }
		geo.setIndex(idx);
		const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#f3f6fb'; g.fillRect(0, 0, 128, 256);
		// weiche Längswellen (nahtlos: ganze Perioden), bläuliche Täler
		for (let k = 0; k < 7; k++) { const x0 = 9 + k * 18 + (k % 2) * 4, amp = 2 + (k % 3), per = 1 + (k % 2); const gr = g.createLinearGradient(x0 - 9, 0, x0 + 9, 0); gr.addColorStop(0, 'rgba(150,175,208,0)'); gr.addColorStop(0.5, 'rgba(150,175,208,.30)'); gr.addColorStop(1, 'rgba(150,175,208,0)'); g.fillStyle = gr; g.beginPath(); for (let y = 0; y <= 256; y += 8) g.lineTo(x0 + 9 + Math.sin(y / 256 * Math.PI * 2 * per + k) * amp, y); for (let y = 256; y >= 0; y -= 8) g.lineTo(x0 - 9 + Math.sin(y / 256 * Math.PI * 2 * per + k) * amp, y); g.closePath(); g.fill(); }
		// feine Rillen der Pistenraupe
		g.strokeStyle = 'rgba(120,150,190,.33)'; g.lineWidth = 1.1; for (let x = 2; x < 128; x += 3.4) { g.beginPath(); for (let y = 0; y <= 256; y += 16) g.lineTo(x + Math.sin(y / 256 * Math.PI * 2 + x) * 0.9, y); g.stroke(); }
		g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 1; for (let x = 3.7; x < 128; x += 3.4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
		for (let k = 0; k < 70; k++) { g.fillStyle = `rgba(255,255,255,${0.35 + (k % 4) * 0.1})`; g.fillRect((k * 37) % 128, (k * 59) % 256, 2, 1); }
		const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
		const mat = new THREE.MeshLambertMaterial({ map: tx, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
		mat.userData.keinSchnee = true;
		this.bandMesh = new THREE.Mesh(geo, mat); this.bandMesh.renderOrder = 2; this.bandMesh.frustumCulled = false; this.bandMesh.receiveShadow = true; this.gruppe.add(this.bandMesh);
		this.bandSig = ''; this.bandQ = Q; this.bandMax = MAXS;
		// Schneewälle: je Seite 5 Punkte je Querschnitt
		const W = 5, nW = MAXS * 2 * W, wg = new THREE.BufferGeometry();
		wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nW * 3), 3)); wg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nW * 4), 4)); wg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nW * 2), 2));
		const wi = []; for (let side = 0; side < 2; side++) for (let s = 0; s < MAXS - 1; s++) for (let j = 0; j < W - 1; j++) { const a = (side * MAXS + s) * W + j, b = a + 1, c = a + W, d = c + 1; wi.push(a, b, c, b, d, c); }
		wg.setIndex(wi);
		const wm = new THREE.MeshLambertMaterial({ map: tx, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }); wm.userData.keinSchnee = true;
		this.wallMesh = new THREE.Mesh(wg, wm); this.wallMesh.renderOrder = 2; this.wallMesh.frustumCulled = false; this.wallMesh.receiveShadow = true; this.wallMesh.castShadow = false; this.gruppe.add(this.wallMesh); this.wallW = W;
		this.baueKicker();
	}
	aktualisiereBand(cx, cz) {
		const S = this.S, Q = this.bandQ, pos = this.bandMesh.geometry.attributes.position, col = this.bandMesh.geometry.attributes.color, uv = this.bandMesh.geometry.attributes.uv;
		const W = this.wallW, wpos = this.wallMesh.geometry.attributes.position, wcol = this.wallMesh.geometry.attributes.color, wuv = this.wallMesh.geometry.attributes.uv, MAXS = this.bandMax;
		let n = 0, nw = 0; const stuecke = [];
		S.linien.forEach((L, li) => {
			let von = -1, bis = -1;
			for (let i = 0; i < L.n; i++) { const d2 = (L.x[i] - cx) ** 2 + (L.z[i] - cz) ** 2; if (d2 < 380 * 380) { if (von < 0) von = i; bis = i; } }
			if (von >= 0) stuecke.push([li, von, bis]);
		});
		const total = stuecke.reduce((a, [, v, b]) => a + b - v + 1, 0);
		if (total === 0) { if (this.bandMesh.visible) this.bandMesh.visible = this.wallMesh.visible = false; return; }
		this.bandMesh.visible = this.wallMesh.visible = true;
		const schritt = Math.max(1, Math.ceil(total / (MAXS - 4))), winter = WINTER.w >= 0.5;
		const wandAus = []; // je Querschnitt der Wälle: [Linie, Index, ...]
		for (const [li, von, bis] of stuecke) {
			const L = S.linien[li];
			for (let i = von; i <= bis && n < MAXS - 1; i += schritt) {
				const i0 = Math.max(0, i - 1), i1 = Math.min(L.n - 1, i + 1), ex = L.x[i1] - L.x[i0], ez = L.z[i1] - L.z[i0], l = Math.hypot(ex, ez) || 1, nx = -ez / l, nz = ex / l;
				const halb = (winter ? L.b[i] : Math.min(L.b[i], 9)) * 0.5, sRel = li === 0 ? L.s[i] / S.laenge : 0.5;
				const dicke = S.banddicke(L.y[i] + H0, sRel) * (winter ? 0.65 + 0.95 * rauschen(L.s[i] * 0.07 + 7, li * 5.3 + 2.2) : 1), dk = klemme(dicke, 0, 1);
				for (let j = 0; j < Q; j++) {
					const t = j / (Q - 1) * 2 - 1, br = halb * (0.96 + 0.1 * (rauschen(L.s[i] * 0.09, li * 3.1) - 0.5)) + 1.6, off = t * br, x = L.x[i] + nx * off, z = L.z[i] + nz * off, k = n * Q + j;
					pos.setXYZ(k, x, this.ofl(x, z) + 0.045, z);
					const rand = 1 - weich(0.55, 1.0, Math.abs(t)), a = dk * rand; col.setXYZW(k, 1, 1, 1, a > 0.01 ? a : 0); uv.setXY(k, t * 0.5 + 0.5, L.s[i] / 5);
				}
				// Wälle links/rechts: Höhe 0,12 m, außen in Kurven bis 0,55 m (Anlieger); verschwinden mit der Schneedicke
				const j0 = Math.max(0, i - 3), j1 = Math.min(L.n - 1, i + 3), f1x = L.x[i] - L.x[j0], f1z = L.z[i] - L.z[j0], f2x = L.x[j1] - L.x[i], f2z = L.z[j1] - L.z[i];
				const dreh = (f1x * f2z - f1z * f2x) / ((Math.hypot(f1x, f1z) * Math.hypot(f2x, f2z)) || 1), innen = (f2x - f1x) * nx + (f2z - f1z) * nz > 0 ? 1 : -1, kurv = Math.min(1, Math.abs(dreh) * 6);
				for (let side = 0; side < 2; side++) {
					const sg = side ? 1 : -1, aussen = sg === -innen, hW = (0.12 + (aussen ? kurv * 0.45 : 0)) * (winter ? 1 : 0.8), a = klemme(dk * 1.2 - 0.1, 0, 1);
					for (let j = 0; j < W; j++) {
						const f = j / (W - 1), prof = [0, 0.8, 1, 0.65, 0][j], off = sg * (halb + 0.3 + f * 2.6), x = L.x[i] + nx * off, z = L.z[i] + nz * off, k = (side * MAXS + nw) * W + j;
						wpos.setXYZ(k, x, this.ofl(x, z) + 0.03 + hW * prof, z); wcol.setXYZW(k, 1, 1, 1, a * [0.0, 0.95, 1, 0.9, 0][j]); wuv.setXY(k, f, L.s[i] / 5);
					}
				}
				nw++; n++;
			}
			// Trennung zwischen Linien: ein unsichtbarer Streifen (gleiche Punkte, Deckkraft 0)
			if (n < MAXS - 1) { for (let j = 0; j < Q; j++) { const k = n * Q + j, k0 = (n - 1) * Q + j; pos.setXYZ(k, pos.getX(k0), pos.getY(k0), pos.getZ(k0)); col.setXYZW(k, 1, 1, 1, 0); uv.setXY(k, 0, 0); }
				for (let side = 0; side < 2; side++) for (let j = 0; j < W; j++) { const k = (side * MAXS + nw) * W + j, k0 = (side * MAXS + nw - 1) * W + j; wpos.setXYZ(k, wpos.getX(k0), wpos.getY(k0), wpos.getZ(k0)); wcol.setXYZW(k, 1, 1, 1, 0); wuv.setXY(k, 0, 0); }
				nw++; n++; }
		}
		for (let k = n * Q; k < MAXS * Q && k < n * Q + Q * 2; k++) { pos.setXYZ(k, 0, -1e4, 0); col.setW(k, 0); }
		pos.needsUpdate = col.needsUpdate = uv.needsUpdate = true; this.bandMesh.geometry.setDrawRange(0, Math.max(0, n - 1) * (Q - 1) * 6);
		for (let side = 0; side < 2; side++) for (let q = nw; q < MAXS; q++) for (let j = 0; j < W; j++) wcol.setW((side * MAXS + q) * W + j, 0); // nicht belegte Querschnitte unsichtbar
		wpos.needsUpdate = wcol.needsUpdate = wuv.needsUpdate = true;
		// Wall-Indizes: Seite 0 zuerst (MAXS-1 Streifen × (W-1) × 12 Indizes), Seite 1 danach – Zeichenbereich beider Seiten gleich lang halten
		const proSeite = (MAXS - 1) * (W - 1) * 6; this.wallMesh.geometry.setDrawRange(0, 2 * proSeite);
		this.wallMesh.geometry.computeVertexNormals();
	}
	// ----- Orte: Brettständer, Zielplatz, Haltestellen -----
	baueOrte() {
		const S = this.S, st = S.start;
		// Brettständer am Gipfel (Nordseite des Plateaus, kurz vor dem Start), Holzgestell mit sechs Brettern
		const stand = new THREE.Group(); const bretter = [];
		const holz = (b, h, t, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), HOLZ); m.position.set(x, y, z); m.castShadow = true; stand.add(m); return m; };
		holz(3.9, 0.12, 0.45, 0, 0.1, 0); holz(0.14, 1.9, 0.14, -1.85, 0.95, 0.16); holz(0.14, 1.9, 0.14, 1.85, 0.95, 0.16); holz(3.9, 0.12, 0.14, 0, 1.85, 0.16); holz(3.9, 0.1, 0.1, 0, 0.45, -0.18);
		const dach = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.1, 1.2), HOLZ_HELL); dach.position.set(0, 2.0, 0.2); dach.rotation.x = -0.12; dach.castShadow = true; stand.add(dach);
		for (let i = 0; i < BRETT_FARBEN.length; i++) { const b = baueBrett(i); b.position.set(-1.55 + i * 0.62, 0.17 + 0.79, 0.02); b.rotation.order = 'YXZ'; b.rotation.set(-Math.PI / 2 + 0.12, Math.PI, 0); stand.add(b); bretter.push(b); }
		const dirT = Math.atan2(S.d.punkte[8][0] - st.x, S.d.punkte[8][1] - st.z);
		stand.rotation.y = dirT + Math.PI / 2;          // Front schaut zur Abfahrt hin gesehen von der Seite
		this.stand = { x: st.x - Math.sin(dirT) * 2 + Math.cos(dirT) * 8, z: st.z - Math.cos(dirT) * 2 - Math.sin(dirT) * 8, bretter, gruppe: stand, dir: dirT };
		this.setzeAuf(stand, this.stand.x, this.stand.z, 0.02);
		// Zielplatz: Bogen mit Banner, Zeitnahme-Pfosten, Bank
		const z = S.ziel, ziel = new THREE.Group();
		const pf = (x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.2, 0.22), HOLZ); m.position.set(x, 2.1, 0); m.castShadow = true; ziel.add(m); };
		pf(-6.4); pf(6.4);
		const quer = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.9, 0.18), new THREE.MeshStandardMaterial({ map: this.bannerTextur('ZIEL · ILSENBURG', '#b0262b'), roughness: 0.8 })); quer.material.userData.keinSchnee = true; quer.position.set(0, 4.0, 0); ziel.add(quer);
		const zl = Math.atan2(z.x - S.linien[0].x[S.linien[0].n - 4], z.z - S.linien[0].z[S.linien[0].n - 4]);
		ziel.rotation.y = zl; this.ziel = { x: z.x, z: z.z, gruppe: ziel }; this.setzeAuf(ziel, z.x, z.z, 0);
		// Startbogen
		const sb = new THREE.Group(); const pf2 = (x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.6, 0.22), HOLZ); m.position.set(x, 1.8, 0); m.castShadow = true; sb.add(m); }; pf2(-5); pf2(5);
		const sq = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.8, 0.18), new THREE.MeshStandardMaterial({ map: this.bannerTextur('START · BROCKEN 1141 m', '#1f6fb5'), roughness: 0.8 })); sq.material.userData.keinSchnee = true; sq.position.set(0, 3.4, 0); sb.add(sq);
		const p20 = S.punktBei(26); sb.rotation.y = Math.atan2(p20.x - st.x, p20.z - st.z); this.startBogen = { x: p20.x, z: p20.z, dir: sb.rotation.y }; this.setzeAuf(sb, p20.x, p20.z, 0);
		// Haltestellen des Brocken-Shuttles (Pistenraupe): am Ziel und in Ilsenburg; Fahrt zum Gipfel per Aktionstaste
		const haltestelle = (x, z, text) => {
			const h = new THREE.Group(), pfahl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), HOLZ); pfahl.position.y = 1.3; h.add(pfahl);
			const t = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.05), new THREE.MeshStandardMaterial({ map: this.bannerTextur(text, '#2f7d46'), roughness: 0.8 })); t.material.userData.keinSchnee = true; t.position.set(0, 2.35, 0.06); h.add(t);
			const bank = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.4), HOLZ_HELL); bank.position.set(1.3, 0.5, 0); h.add(bank); const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.36), HOLZ); b1.position.set(0.6, 0.25, 0); h.add(b1); const b2 = b1.clone(); b2.position.x = 2.0; h.add(b2);
			// kleine Pistenraupe daneben (Kasten, Raupenbänder, Schild)
			const rp = new THREE.Group(), kab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 2.2), new THREE.MeshStandardMaterial({ color: 0xc8312a, roughness: 0.6 })); kab.position.y = 1.4; rp.add(kab);
			for (const s of [-1, 1]) { const band = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.7, 0.6), new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.9 })); band.position.set(0, 0.45, s * 1.25); rp.add(band); }
			const gl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 2.25), new THREE.MeshStandardMaterial({ color: 0x1b2a38, roughness: 0.2, metalness: 0.3 })); gl.position.set(0.5, 1.7, 0); rp.add(gl); rp.position.set(-4.5, 0, -1.5); rp.rotation.y = 0.2; h.add(rp);
			h.rotation.y = 0.4; return this.setzeAuf(h, x, z, 0);
		};
		const zl2 = Math.atan2(z.z - S.linien[0].z[S.linien[0].n - 4], 0);
		this.shuttle.push({ x: z.x - 12 * Math.cos(zl), z: z.z + 12 * Math.sin(zl), name: 'Brocken-Shuttle (Ziel)', grp: haltestelle(z.x - 12 * Math.cos(zl), z.z + 12 * Math.sin(zl), 'Shuttle Brocken') });
		this.shuttle.push({ x: -2318, z: 11870, name: 'Brocken-Shuttle (Ilsenburg)', grp: haltestelle(-2318, 11870, 'Shuttle Brocken') });
		// Haltestelle am Gipfel (Rückfahrt von oben ist nicht nötig); Hinweisschild am Brettständer
		const kl = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 0.05), new THREE.MeshStandardMaterial({ map: this.bannerTextur('Snowboard-Strecke', '#6a4a2c'), roughness: 0.85 })); kl.material.userData.keinSchnee = true; kl.position.set(0, 2.35, 0.55); stand.add(kl);
	}
	bannerTextur(text, farbe) {
		const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
		g.fillStyle = farbe; g.fillRect(0, 0, 512, 96); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 4; g.strokeRect(5, 5, 502, 86);
		g.fillStyle = '#fff'; g.font = 'bold 42px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = 42; while (g.measureText(text).width > 480 && px > 14) { px -= 2; g.font = `bold ${px}px system-ui,sans-serif`; }
		g.fillText(text, 256, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
	}
	// Brett vom Ständer: Nummer des nächsten Bretts im Umkreis r (Welt) oder -1
	naechstesBrett(px, pz, r = 2.6) {
		const st = this.stand; let best = -1, bd = r * r;
		st.bretter.forEach((b, i) => { if (!b.visible) return; const w = b.getWorldPosition(new THREE.Vector3()), d = (w.x - px) ** 2 + (w.z - pz) ** 2; if (d < bd) { bd = d; best = i; } });
		return best;
	}
	standBrett(i, sichtbar) { const b = this.stand.bretter[i]; if (b) b.visible = sichtbar; }
	// jedes Bild (leichte Arbeit: alles Teure nur alle 0,7–1 s)
	update(dt, kam) {
		this.zeit += dt; this.t1 = (this.t1 || 0) - dt; this.t2 = (this.t2 || 0) - dt;
		if (this.t1 <= 0) {
			this.t1 = 1.0; const cx = kam.x, cz = kam.z;
			for (const p of this.platz) { const nah = (p.x - cx) ** 2 + (p.z - cz) ** 2 < 700 * 700; p.obj.visible = nah; if (nah) { const y = this.hoehe(p.x, p.z) + p.dy; if (Math.abs(y - p.y) > 0.03) { p.y = y; p.obj.position.y = y; } } }
			this.aktualisiereSchilder(cx, cz); this.aktualisiereStangen(cx, cz); this.aktualisiereSteine(cx, cz); this.aktualisiereKicker(cx, cz);
		}
		if (this.t2 <= 0) { this.t2 = 0.6; this.aktualisiereBand(kam.x, kam.z); }
	}
}
