// Gewässer im Harz (31.12.2026, Etappe 5 Wasser): Ufersteine, Findlinge in Stromschnellen, Kiesbänke an Innenkurven und Schilf an ruhigen Stücken
// entlang Oker, Ilse, Ecker und Radau. Das Wasser selbst zeichnet weiter die Welt (daten/stadt, welt_amt.js bergbach()); dieses Modul legt nur Ufer-Zubehör daneben.
// Daten: daten/gewaesser_harz.json (werkzeug/gewaesser_harz_erzeuge.py: OSM-Linien + DGM1, alle 4 m ein Punkt mit Höhe, Gefälle in % und Kurve in Grad).
// Einhängen (nur Aufruf, keine Änderung an fremden Dateien): const gh = new GewaesserHarz(welt, scene); await gh.lade(); gh.verbinde(T)  (T.teile.push) – oder update(dt, jetzt) selbst rufen.
// Aufbau: Gebiete zu 200 m; erst wenn die Kachel darunter geladen ist und die Kamera näher als RADIUS ist, entsteht das Gebiet (3 Zeichenaufrufe: Steine, Kies, Schilf);
// zufällig, aber aus der Gebietsnummer berechnet – alle Mitspieler sehen dasselbe. Es bewegt sich nichts. Höchstens MAXG Gebiete gleichzeitig sichtbar.
import * as THREE from 'three';
import { zufall } from './hoefe/bau.js';
import { fuegeSperreHinzu } from './talwiese/sperre.js';
import { felsGeo } from './eckertalsperre_bau.js';

const ZELLE = 200, MAXG = 7;
const nr = (i, j) => (i + 512) * 1024 + (j + 512);
// Alle Kacheln unter dem Kasten (x0..x1, z0..z1) samt 8 m Rand geladen? Sonst liefert welt.hoehe() dort das grobe Fernraster und Dinge schweben (Fehler 31.12., Ilse −4862/18258).
// Kacheln, die es im Spielgebiet gar nicht gibt, zählen als vorhanden.
export function kachelnDa(w, x0, z0, x1, z1) {
	const K = w.K || 250; if (!w.kacheln) return true;
	for (let i = Math.floor((x0 - 8) / K); i <= Math.floor((x1 + 8) / K); i++) for (let j = Math.floor((z0 - 8) / K); j <= Math.floor((z1 + 8) / K); j++) {
		const k = nr(i, j); if (w.gibt && !w.gibt.has(k)) continue; const t = w.kacheln.get(k); if (!t || t.zustand !== 'da' || t.unfertig) return false;
	}
	return true;
}
let GEO = null, MAT = null;
// Harzkies von oben: dicht liegende runde Steine in Grau, Braun und Rostrot über dunklem Sand (kachelbar, 2 m je Bild)
function kiesBild() {
	const n = 512, k = document.createElement('canvas'); k.width = k.height = n; const x = k.getContext('2d'), r = zufall(377); x.fillStyle = '#4d463b'; x.fillRect(0, 0, n, n);
	const T = [[122, 116, 106], [98, 93, 86], [138, 128, 112], [112, 92, 78], [84, 82, 80], [150, 143, 130]];
	for (let i = 0; i < 1500; i++) {
		const px = r() * n, pz = r() * n, g = i < 500 ? 3 + r() * 4 : 4 + r() * r() * 15, h = g * (0.6 + r() * 0.35), d = r() * 3.14, c = T[r() * T.length | 0], f = 0.75 + r() * 0.4;
		for (const ox of [-n, 0, n]) for (const oz of [-n, 0, n]) { const cx = px + ox, cz = pz + oz; if (cx < -30 || cx > n + 30 || cz < -30 || cz > n + 30) continue;
			x.fillStyle = 'rgba(20,17,13,0.6)'; x.beginPath(); x.ellipse(cx + 1.5, cz + 2, g + 0.8, h + 0.8, d, 0, 6.3); x.fill();
			x.fillStyle = `rgb(${c[0] * f | 0},${c[1] * f | 0},${c[2] * f | 0})`; x.beginPath(); x.ellipse(cx, cz, g, h, d, 0, 6.3); x.fill();
			x.fillStyle = 'rgba(255,250,240,0.13)'; x.beginPath(); x.ellipse(cx - g * 0.2, cz - h * 0.25, g * 0.55, h * 0.5, d, 0, 6.3); x.fill(); }
	}
	const t = new THREE.CanvasTexture(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// Liste [x, z, halbe Länge, halbe Breite, Laufrichtung x, z, Helligkeit] → ein Gitter je Gebiet: Ellipsen mit unruhigem Rand, Höhe Punkt für Punkt aus dem Gelände
function kiesGitter(liste, hy, mat) {
	const P = [], C = [], U = [], I = [], RI = 4, SE = 18;
	for (const [x, z, a, b, tx, tz, t] of liste) {
		const o = P.length / 3, lege = (u, v, al) => { const px = x + tx * u - tz * v, pz = z + tz * u + tx * v; P.push(px, hy(px, pz) + 0.04, pz); U.push(px / 2, pz / 2); C.push(t, t * 0.97, t * 0.92, al); };
		lege(0, 0, 1);
		for (let q = 1; q <= RI; q++) for (let s = 0; s < SE; s++) { const an = s / SE * 6.2832, f = q / RI * (1 + 0.16 * Math.sin(an * 3 + x) + 0.1 * Math.sin(an * 5 + z)); lege(Math.cos(an) * a * f, Math.sin(an) * b * f, q === RI ? 0 : q === RI - 1 ? 0.75 : 1); }
		for (let s = 0; s < SE; s++) { const s2 = (s + 1) % SE; I.push(o, o + 1 + s2, o + 1 + s); for (let q = 0; q < RI - 1; q++) { const e = o + 1 + q * SE; I.push(e + s, e + s2, e + SE + s, e + SE + s, e + s2, e + SE + s2); } }
	}
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
	const m = new THREE.Mesh(g, mat); m.name = 'kiesbank'; m.receiveShadow = true; m.renderOrder = 1; return m;
}
function material() {
	if (MAT) return MAT;
	if (!GEO) { GEO = { stein: felsGeo(11), schilf: null }; }
	// Schilf: zwei gekreuzte Flächen mit gemalten Halmen (Alpha), trocken-gelbbraun wie im Winterbild des Harzvorlands
	const k = document.createElement('canvas'); k.width = 128; k.height = 256; const x = k.getContext('2d'); const r = zufall(901);
	for (let i = 0; i < 46; i++) { const px = 8 + r() * 112, h = 120 + r() * 130, w = 1.4 + r() * 2.2, c = 120 + r() * 70 | 0; x.strokeStyle = `rgb(${c + 40},${c + 12},${c - 50})`; x.lineWidth = w; x.beginPath(); x.moveTo(px, 256); x.quadraticCurveTo(px + (r() - 0.5) * 30, 256 - h * 0.6, px + (r() - 0.5) * 40, 256 - h); x.stroke(); }
	const tex = new THREE.CanvasTexture(k); tex.colorSpace = THREE.SRGBColorSpace;
	const q = new THREE.PlaneGeometry(1, 1); q.translate(0, 0.5, 0); const q2 = q.clone().rotateY(Math.PI / 2);
	const g = new THREE.BufferGeometry(); const P = [], U = [], I = []; let o = 0;
	for (const s of [q, q2]) { const p = s.attributes.position, u = s.attributes.uv; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); U.push(u.getX(i), u.getY(i)); } for (const a of s.index.array) I.push(a + o); o += p.count; }
	g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); GEO.schilf = g;
	MAT = {
		stein: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0 }),
		kies: new THREE.MeshStandardMaterial({ map: kiesBild(), vertexColors: true, transparent: true, depthWrite: false, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
		schilf: new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, metalness: 0 }),
	};
	return MAT;
}

export const uferStoffe = () => { const m = material(); return { M: m, GEO }; }; // gemeinsam mit seen_gross.js genutzt

let LSTOFF = null;
function laufStoffe(welt) {
	if (LSTOFF) return LSTOFF;
	const k = document.createElement('canvas'); k.width = 64; k.height = 4; const x = k.getContext('2d'), g = x.createLinearGradient(0, 0, 64, 0);
	g.addColorStop(0, '#000'); g.addColorStop(0.22, '#bbb'); g.addColorStop(0.4, '#fff'); g.addColorStop(0.6, '#fff'); g.addColorStop(0.78, '#bbb'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 4);
	const a = new THREE.CanvasTexture(k); a.wrapS = a.wrapT = THREE.ClampToEdgeWrapping;
	const wasser = new THREE.MeshStandardMaterial({ color: 0x142524, roughness: 0.06, metalness: 0, alphaMap: a, transparent: true, side: THREE.DoubleSide, depthWrite: false, envMap: welt.umgebung || null, envMapIntensity: 0.22, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); wasser.userData.keinSchnee = true;
	const ufer = new THREE.MeshStandardMaterial({ color: 0x2c261d, roughness: 1, alphaMap: a, transparent: true, side: THREE.DoubleSide, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
	return LSTOFF = { wasser, ufer };
}

export class GewaesserHarz {
	constructor(welt, scene, opt = {}) { this.welt = welt; this.scene = scene; this.opt = opt; this.T = null; this.D = null; this.bereit = false; this.gebiete = new Map(); this.gruppe = new THREE.Group(); this.gruppe.name = 'gewaesser-harz'; this.kamera = opt.kamera || null; scene.add(this.gruppe); this.reihe = []; }
	verbinde(T) { this.T = T; T?.teile?.push(this); }
	async lade(url = 'daten/gewaesser_harz.json') {
		this.D = await (await fetch(url)).json(); const idx = this.idx = new Map();
		this.D.laeufe.forEach((l, li) => { for (let i = 0; i < l.h.length; i++) { const key = Math.floor(l.p[i * 2] / ZELLE) + ',' + Math.floor(l.p[i * 2 + 1] / ZELLE); let a = idx.get(key); if (!a) idx.set(key, a = []); a.push(li, i); } });
		this.fehlMesh = new Map(); this.bereit = true;
	}
	get winter() { return 0; } set winter(v) { /* Schnee legt schnee.js selbst auf die Steine */ }
	update(dt, jetzt) {
		if (!this.bereit) return;
		const kam = this.kamera || this.T?.api?.camera?.position; if (!kam) return; if (this.T && this.T.api.zustand() !== 'spiel') return;
		const klein = ['minimal', 'niedrig'].includes(this.welt.letzteStufe?.name || 'mittel'), R = klein ? 130 : 260, ci = Math.floor(kam.x / ZELLE), cj = Math.floor(kam.z / ZELLE), n = Math.ceil(R / ZELLE);
		const sichtbar = [];
		for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
			const key = i + ',' + j; if (!this.idx.has(key)) continue;
			const mx = (i + 0.5) * ZELLE, mz = (j + 0.5) * ZELLE, d = Math.hypot(kam.x - mx, kam.z - mz) - ZELLE * 0.7; if (d > R) continue;
			sichtbar.push([d, key, mx, mz]);
		}
		sichtbar.sort((a, b) => a[0] - b[0]); const nutze = new Set(sichtbar.slice(0, MAXG).map(s => s[1])); let gebaut = 0;
		for (const [, key, mx, mz] of sichtbar.slice(0, MAXG)) {
			let g = this.gebiete.get(key);
			if (!g && gebaut < 1 && kachelnDa(this.welt, mx - ZELLE / 2 - 8, mz - ZELLE / 2 - 8, mx + ZELLE / 2 + 8, mz + ZELLE / 2 + 8)) { g = this.baue(key, klein); gebaut++; }
			if (g) g.visible = true;
		}
		for (const [key, g] of this.gebiete) if (!nutze.has(key)) g.visible = false;
		// fehlende Läufe (Kachelbau lässt sie weg, OSM kennt sie): als Bach nachzeichnen, sobald die Kachel dort geladen ist
		if (this.welt.S?.wasser) (this.D.fehlt || []).forEach((f, fi) => { if (this.fehlMesh.has(fi)) return; const m = Math.floor(f.h.length / 2), x = f.p[m * 2], z = f.p[m * 2 + 1]; if (Math.hypot(kam.x - x, kam.z - z) > 320 || !this.laufKacheln(f)) return; this.fehlMesh.set(fi, this.baueLauf(f)); });
		// weit entfernte Gebiete freigeben (Speicher)
		if (this.gebiete.size > 26) for (const [key, g] of this.gebiete) { if (!g.visible && this.gebiete.size > 20) { this.gruppe.remove(g); g.traverse(o => o.dispose?.()); this.gebiete.delete(key); } }
	}
	// Bachband auf dem Gelände: dunkles, klares Wasser (kein Himmelblau), Rand läuft über eine Alpha-Karte weich aus, darunter ein feuchter Uferstreifen;
	// Höhe = Gelände in der Bachmitte + 5 cm (Band bleibt eben quer zum Lauf). Neu aufgebaute Bäume/Gras/Büsche der Welt lassen das Band frei (Sperrkreise); Bäume, die der Kachelbau schon gesetzt hat, bleiben (nicht entfernbar).
	baueLauf(f) {
		const w = this.welt, n = f.h.length, G = new THREE.Group(); G.name = 'lauf-' + f.n; const LS = laufStoffe(w);
		const band = (breite, y0, stoff, name) => {
			const V = [], U = [], I = [], us = [0, 0.3, 0.7, 1];
			for (let i = 0; i < n; i++) {
				const x = f.p[i * 2], z = f.p[i * 2 + 1], a = Math.max(0, i - 1), c = Math.min(n - 1, i + 1), dx = f.p[c * 2] - f.p[a * 2], dz = f.p[c * 2 + 1] - f.p[a * 2 + 1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, hw = breite / 2 * Math.min(1, 0.3 + Math.min(i, n - 1 - i) * 0.2), y = w.hoehe(x, z) + y0;
				for (const u of us) { const o = (u - 0.5) * 2 * hw; V.push(x + nx * o, y, z + nz * o); U.push(u, i * 4 / 3); }
				if (i) { const k = (i - 1) * 4; for (let q = 0; q < 3; q++) I.push(k + q, k + 4 + q, k + 1 + q, k + 1 + q, k + 4 + q, k + 5 + q); }
			}
			const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
			const m = new THREE.Mesh(g, stoff); m.name = name; m.renderOrder = 2; G.add(m);
		};
		band(f.b + 2.2, 0.035, LS.ufer, 'lauf-ufer'); band(f.b, 0.06, LS.wasser, 'lauf-wasser');
		for (let i = 0; i < n; i += 2) fuegeSperreHinzu(f.p[i * 2], f.p[i * 2 + 1], f.b / 2 + 1.1);
		this.gruppe.add(G); return G;
	}
	laufKacheln(f) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < f.p.length; i += 2) { x0 = Math.min(x0, f.p[i]); x1 = Math.max(x1, f.p[i]); z0 = Math.min(z0, f.p[i + 1]); z1 = Math.max(z1, f.p[i + 1]); } return kachelnDa(this.welt, x0, z0, x1, z1); }
	kachelDa(x, z) { const w = this.welt, K = w.K || 250; if (!w.kacheln) return true; const t = w.kacheln.get(nr(Math.floor(x / K), Math.floor(z / K))); return !!t && t.zustand === 'da' && !t.unfertig; }
	baue(key, klein) {
		const M = material(), D = this.D, w = this.welt, [ci, cj] = key.split(',').map(Number), r = zufall(ci * 7919 + cj * 104729 + 31), G = new THREE.Group(); G.name = 'gewaesser-' + key;
		const L = { stein: [], kies: [], schilf: [] }, liste = this.idx.get(key), hy = (x, z) => w.hoehe(x, z);
		const dichte = klein ? 0.5 : 1;
		for (let a = 0; a < liste.length; a += 2) {
			const lauf = D.laeufe[liste[a]], i = liste[a + 1]; if (i % 2 || i < 1 || i >= lauf.h.length - 1) continue;
			const x = lauf.p[i * 2], z = lauf.p[i * 2 + 1], dx = lauf.p[(i + 1) * 2] - lauf.p[(i - 1) * 2], dz = lauf.p[(i + 1) * 2 + 1] - lauf.p[(i - 1) * 2 + 1], l = Math.hypot(dx, dz) || 1, tx = dx / l, tz = dz / l, nx = -tz, nz = tx;
			const s = lauf.s[i], kv = lauf.k[i], b = lauf.b, hn = lauf.h[i], steil = Math.min(1, s / 7), ok = Math.abs(kv) > 7;
			// Ufersteine beidseitig; größer und mehr, wo es steil ist
			for (const sg of [-1, 1]) {
				const n = (r() < 0.55 + 0.4 * steil ? 1 : 0) + (r() < 0.25 + 0.4 * steil ? 1 : 0); if (!n) continue;
				for (let q = 0; q < n * dichte + (dichte < 1 && r() < 0.5 ? 1 : 0); q++) {
					const off = b / 2 + 0.1 + r() * 1.2, al = (r() - 0.5) * 6, px = x + nx * sg * off + tx * al, pz = z + nz * sg * off + tz * al, g = (0.22 + r() * r() * 0.55) * (0.75 + 0.9 * steil) * (b < 4 ? 0.75 : 1);
					L.stein.push([px, hy(px, pz) + g * 0.18 - 0.05, pz, g * (1.0 + r() * 0.4), g * (0.55 + r() * 0.3), g * (0.9 + r() * 0.5), r() * 6.28, 0.36 + r() * 0.3]);
				}
			}
			// Findlinge im Wasser in Stromschnellen
			if (s > 3.5 && r() < 0.8 * dichte) { for (let q = 0; q < 1 + (r() < 0.5); q++) { const off = (r() - 0.5) * b * 0.7, px = x + nx * off, pz = z + nz * off, g = 0.35 + r() * 0.5; L.stein.push([px, hy(px, pz) + g * 0.12, pz, g * 1.1, g * 0.75, g, r() * 6.28, 0.3 + r() * 0.25]); } }
			// Kiesbank an der Innenseite einer Kurve
			if (ok && s < 4 && r() < 0.5) { const sg = kv > 0 ? 1 : -1, off = b / 2 + 0.5, px = x + nx * sg * off, pz = z + nz * sg * off, ln = 4 + r() * 5, br = 1.4 + r() * 1.8; L.kies.push([px, pz, ln / 2, br / 2 + 0.3, tx, tz, 0.62 + r() * 0.2]);
				for (let q = 0; q < 14 * dichte; q++) { const an = r() * 6.283, rd = Math.sqrt(r()) * 0.95, u = Math.cos(an) * rd * ln / 2, v = Math.sin(an) * rd * (br / 2 + 0.3), ex = px + tx * u + nx * v, ez = pz + tz * u + nz * v, g = 0.05 + r() * r() * 0.13; L.stein.push([ex, hy(ex, ez) + g * 0.15, ez, g * 1.3, g * 0.7, g, r() * 6.28, 0.45 + r() * 0.45]); } }
			// Schilf an ruhigen Stücken im Flachland
			if (s < 1.6 && hn < 200 && r() < 0.35 * dichte) { for (const sg of [-1, 1]) if (r() < 0.6) { const off = b / 2 + 0.5 + r() * 1.4, px = x + nx * sg * off + (r() - 0.5) * 4, pz = z + nz * sg * off + (r() - 0.5) * 4, h = 1.3 + r() * 1.0; L.schilf.push([px, hy(px, pz) - 0.05, pz, 1.1 + r() * 0.7, h, 1.1 + r() * 0.7, r() * 3.14, 0.6 + r() * 0.3]); } }
		}
		if (w.ilse?.bereit) { L.stein = L.stein.filter(p => !w.ilse.nass(p[0], p[2], p[3] * 0.8)); L.schilf = L.schilf.filter(p => !w.ilse.nass(p[0], p[2], 0.3)); } // Fahrrinne für den Gummireifen bleibt frei (ilse.js)
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
		if (L.kies.length) G.add(kiesGitter(L.kies, hy, M.kies)); // Kiesbänke liegen auf dem Gelände und laufen am Rand aus (vorher ein flacher heller Brocken, der über dem Hang schwebte, 31.12.2026)
		for (const art of ['stein', 'schilf']) {
			const arr = L[art]; if (!arr.length) continue;
			const mesh = new THREE.InstancedMesh(GEO[art], M[art], arr.length);
			arr.forEach((p, i) => {
				e.set(art === 'stein' ? (r() - 0.5) * 0.8 : 0, p[6], art === 'stein' ? (r() - 0.5) * 0.8 : 0); q.setFromEuler(e); v.set(p[0], p[1], p[2]); sc.set(p[3], p[4], p[5]); m.compose(v, q, sc); mesh.setMatrixAt(i, m);
				const t = p[7]; if (art === 'schilf') c.setRGB(0.9 + r() * 0.1, 0.88, 0.8); else c.setRGB(t * 0.55, t * 0.54, t * 0.48); mesh.setColorAt(i, c);
			});
			mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = true; mesh.computeBoundingSphere(); G.add(mesh);
		}
		this.gebiete.set(key, G); this.gruppe.add(G); return G;
	}
}
