// Zuckerfabrik Schladen (Nordzucker-Werk), 30.12.2026: das ganze Werk mit Silos, Schornstein, Türmen, Hallen, Plätzen, Absetzteichen, Gleisen.
// Daten: daten/zuckerfabrik.json (werkzeug/zuckerfabrik_erzeuge.py: LoD2 Niedersachsen, DGM1/DOM1, Luftbild-Auswertung, OpenStreetMap), Aussehen nach Fotos (siehe zuckerfabrik_teile.js).
// Eingehängt wie Brocken/Flugplatz: Konstruktor hängt blockiert() der Welt ein, lade() holt die Daten, update() läuft jedes Bild.
//   const zf = new Zuckerfabrik(welt, scene); await zf.lade(); zf.verbinde(T)   (T.teile.push) – oder update(dt, jetzt) selbst aufrufen
//   zf.lodIds         Kennungen der LoD2-Häuser, die der Kachelbau weglassen muss (steht auch in daten/zuckerfabrik.json → lod_ids)
//   zf.kampagne       true in der Rübenkampagne (etwa 3. September bis Mitte Februar): Dampf, Rübenlaster, Rübenmieten; sonst steht das Werk still
//   zf.winter         0…1 (Raureif) – Schnee legt schnee.js automatisch auf die waagerechten Flächen der Stoffe
// Aufbau: je Stoff ein Gitter (wenige Zeichenaufrufe): `fern` (Silos, Schornstein, Türme, grobe Baukörper, Dampf: von weither), `nah` (Fassaden mit Fenstern, Dachaufbauten, Gleise, Zaun, Laternen).
import * as THREE from 'three';
import { Sperren, zufall } from './hoefe/bau.js';
import { Sam, baueWand, baueDach } from './brocken_geo.js';
import { Lichter } from './brocken_licht.js';
import { fabrikStoffe, vereinfache } from './zuckerfabrik_stoffe.js';
import { stufe, klinkerGliederung, fassade, bauBeckenRund, bauBeckenRechteck, bauSilo, bauAufzugturm, bauSchlot, bauExtraktion, bauSchraegband, bauKalkofen, bauTank, bauGestell, bauRohrbruecke, balken, strebe, ring, leiter, gelaenderStrecke } from './zuckerfabrik_teile.js';
import { fuegeRechteckHinzu } from './talwiese/sperre.js';
import { schildTextur } from './brocken_stoffe.js';
import { strassenBauen, hofdetails, fahrradstaender, container, paletten, rohrstapel, radlader, kehrmaschine, pfoertner, ruebenmiete, ruebenInstanzen, lichtflecken, eingangsdach, setzeKlein, bodenRaster, reifenspuren, pfuetzenFlicken, lichtkegel } from './zuckerfabrik_detail.js';
import { lkwBauen, samTeile } from './zuckerfabrik_fahrzeuge.js';
import { wandAchsen } from './brocken_geo.js';

const SICHT = 7500, NAH = 1100, GRAD = 180 / Math.PI;
const imVieleck = (x, z, p) => { let d = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) d = !d; return d; };
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
// Wandstile (Foto: orangeroter Klinker mit Fensterbändern, beige Trapezblech mit Glasstreifen, weiße Wellblech-Türme, Beton)
const STILE = {
	klinker: { zonenKlein: [[1.1, 'beton'], [Infinity, 'klinkerF']], zonen: [[1.1, 'beton'], [Infinity, 'klinker']], fenster: { etage: 5.4, bruestung: 1.8, fuss0: 1.8, w: 2.1, h: 3.1, abstand: 4.6, rand: 1.2, obenFrei: 0.9, sprossen: 2 }, grob: 0xa6573f },
	trapez: { zonenKlein: [[Infinity, 'trapezF']], zonen: [[Infinity, 'trapez']], fenster: { etage: 6.0, bruestung: 2.0, fuss0: 2.0, w: 1.0, h: 3.6, abstand: 5.4, rand: 1.6, obenFrei: 1.0, rahmen: 'rahmenDunkel', glas: 'glasHell' }, grob: 0xb8a47e },
	weiss: { zonen: [[Infinity, 'weissblech']], fenster: null, grob: 0xe3e3de },
	beton: { zonenKlein: [[Infinity, 'betonF']], zonen: [[Infinity, 'beton']], fenster: { etage: 4.2, bruestung: 2.6, fuss0: 2.6, w: 1.4, h: 1.0, abstand: 6.0, rand: 1.6, obenFrei: 0.8, rahmen: 'rahmenDunkel' }, grob: 0x8f8d86 },
};
// Rechteck-Hauptachse (flach [x, z, …])
function rechteck(f) {
	let mx = 0, mz = 0; const n = f.length / 2; for (let i = 0; i < f.length; i += 2) { mx += f[i]; mz += f[i + 1]; } mx /= n; mz /= n;
	let sxx = 0, sxz = 0, szz = 0; for (let i = 0; i < f.length; i += 2) { const dx = f[i] - mx, dz = f[i + 1] - mz; sxx += dx * dx; sxz += dx * dz; szz += dz * dz; }
	const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz), c = Math.cos(ang), s = Math.sin(ang); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
	for (let i = 0; i < f.length; i += 2) { const dx = f[i] - mx, dz = f[i + 1] - mz, u = dx * c + dz * s, v = -dx * s + dz * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
	return { x: mx + c * (u0 + u1) / 2 - s * (v0 + v1) / 2, z: mz + s * (u0 + u1) / 2 + c * (v0 + v1) / 2, ang, a: u1 - u0, b: v1 - v0 };
}
const flaecheRing = f => { let s = 0; for (let i = 0; i < f.length; i += 2) { const j = (i + 2) % f.length; s += f[i] * f[j + 1] - f[j] * f[i + 1]; } return Math.abs(s) / 2; };
const ringe = f => (f || []).map(r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i], r[i + 1]]); return o; });

// ---------- Dampffahne: Billboards (InstancedBufferGeometry), je Quelle n Teilchen ----------
class Fahne {
	constructor(quellen) {
		this.q = quellen; this.n = quellen.reduce((s, q) => s + q.n, 0); this.t = 0;
		const g = new THREE.InstancedBufferGeometry(); const pl = new THREE.PlaneGeometry(1, 1); g.index = pl.index; g.setAttribute('position', pl.attributes.position); g.setAttribute('uv', pl.attributes.uv);
		this.off = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 3), 3); this.sk = new THREE.InstancedBufferAttribute(new Float32Array(this.n), 1); this.al = new THREE.InstancedBufferAttribute(new Float32Array(this.n), 1);
		g.setAttribute('off', this.off); g.setAttribute('sk', this.sk); g.setAttribute('al', this.al); g.instanceCount = this.n;
		// bauschiges Wölkchen: viele überlappende Lappen, weicher Rand, innen etwas dichter (Foto Kalkofen/Schornstein: dicke weiße Dampfballen)
		const k = document.createElement('canvas'); k.width = k.height = 128; const x = k.getContext('2d');
		for (let i = 0; i < 16; i++) { const a = i * 2.399, rr0 = 20 + (i % 5) * 4, px = 64 + Math.cos(a) * (6 + i * 2.4), py = 64 + Math.sin(a) * (6 + i * 2.4), gr = x.createRadialGradient(px, py, 0, px, py, rr0); gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(0.55, 'rgba(255,255,255,.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); }
		const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace;
		this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: t }, licht: { value: new THREE.Color(0xf4f4f2) }, an: { value: 0 }, y0: { value: 0 } },
			vertexShader: 'attribute vec3 off; attribute float sk; attribute float al; uniform float y0; varying vec2 vUv; varying float vA; varying float vH; void main(){ vUv = uv; vA = al; vH = off.y - y0; vec4 mv = modelViewMatrix * vec4(off, 1.0); mv.xy += position.xy * sk; gl_Position = projectionMatrix * mv; }',
			fragmentShader: 'uniform sampler2D map; uniform vec3 licht; uniform float an; varying vec2 vUv; varying float vA; varying float vH; void main(){ vec4 c = texture2D(map, vUv); vec3 col = mix(licht, vec3(1.0, 0.74, 0.46) * 0.85, an * smoothstep(90.0, 6.0, vH)); gl_FragColor = vec4(col, min(1.0, c.a * 1.5) * vA); }' });
		this.m.userData.keinSchnee = true; this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
	}
	update(dt, wind, staerke = 1) {
		this.t += dt; const O = this.off, K = this.sk, A = this.al; let i = 0;
		for (const q of this.q) for (let j = 0; j < q.n; j++, i++) {
			const l = (this.t * q.rate + j / q.n + q.ph) % 1, hoch = q.hoch * Math.pow(l, 0.8) / (0.6 + staerke * 0.4), drift = (q.drift * l * l + l * q.drift * 0.15) * staerke;
			O.setXYZ(i, q.x + wind[0] * drift + Math.sin(j * 12.9 + this.t * 0.3) * q.gross * 0.3 * l, q.y + hoch, q.z + wind[1] * drift + Math.cos(j * 7.7 + this.t * 0.25) * q.gross * 0.3 * l);
			K.setX(i, q.gross * (0.45 + l * 2.1)); A.setX(i, q.alpha * Math.min(1, l * 5) * (1 - l) * (1 - l * 0.3));
		}
		O.needsUpdate = K.needsUpdate = A.needsUpdate = true;
	}
}

export class Zuckerfabrik {
	constructor(welt, scene, opt = {}) {
		this.welt = welt; this.scene = scene; this.T = null; this.d = null; this.gruppe = null; this.nacht = 0; this.winterWert = 0;
		this.sperren = new Sperren(); this.lodIds = []; this.bereit = false; this.opt = opt; this.kamera = opt.kamera || null;
		const block = welt.blockiert.bind(welt);
		welt.blockiert = (x, z, r = 0.35, y) => this.blockiert(x, z, r, y) || block(x, z, r, y);
		const dt = opt.datum ? new Date(opt.datum) : new Date(), m = dt.getMonth() + 1, t = dt.getDate();
		this.kampagne = opt.kampagne ?? (m >= 9 ? (m > 9 || t >= 3) : (m === 1 || (m === 2 && t <= 14)));   // Nordzucker Schladen: Start 03.09.2025, Ende 14.02.2024
	}
	verbinde(T) { this.T = T; T?.teile?.push(this); }
	async lade(url = 'daten/zuckerfabrik.json') {
		this.d = await (await fetch(url)).json(); this.lodIds = this.d.lod_ids;
		const w = this.d.werk; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of w) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
		this.box = [x0 - 20, z0 - 20, x1 + 20, z1 + 20]; this.boxKol = this.box.slice(); for (const k of this.d.klaeranlage || []) { this.boxKol[0] = Math.min(this.boxKol[0], k.x - k.r - 5); this.boxKol[1] = Math.min(this.boxKol[1], k.z - k.r - 5); this.boxKol[2] = Math.max(this.boxKol[2], k.x + k.r + 5); this.boxKol[3] = Math.max(this.boxKol[3], k.z + k.r + 5); } this.mx = (x0 + x1) / 2; this.mz = (z0 + z1) / 2;
		this.werk = w.flat(); this.gates = this.tore();
		this.sperrenBauen(); this.bewuchsSperren(); this.bereit = true;
	}
	get winter() { return this.winterWert; }
	set winter(v) { this.winterWert = Math.max(0, Math.min(1, v)); this.winterSetzen?.(this.winterWert); }

	// ---------- Tore: dort, wo eine Straße die Werksgrenze quert (plus Haupttor Bahnhofstraße 13, Lage geschätzt) ----------
	tore() {
		const W = this.d.werk, t = [[-11634, -5839, 'Haupttor']];
		for (const s of this.d.strassen) for (let i = 0; i + 1 < s.p.length; i++) {
			const a = s.p[i], b = s.p[i + 1];
			for (let k = 0; k < W.length - 1; k++) {
				const c = W[k], e = W[k + 1], r = [b[0] - a[0], b[1] - a[1]], q = [e[0] - c[0], e[1] - c[1]], den = r[0] * q[1] - r[1] * q[0]; if (Math.abs(den) < 1e-6) continue;
				const u = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den, v = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
				if (u >= 0 && u <= 1 && v >= 0 && v <= 1) t.push([a[0] + r[0] * u, a[1] + r[1] * u, s.name || 'Tor']);
			}
		}
		for (const s of this.d.strassen) for (const k of [0, s.p.length - 1]) { // Straße endet am Zaun
			const p = s.p[k]; let best = 1e9; for (let i = 0; i < W.length - 1; i++) { const c = W[i], e = W[i + 1], dx = e[0] - c[0], dz = e[1] - c[1], l2 = dx * dx + dz * dz, u = Math.max(0, Math.min(1, ((p[0] - c[0]) * dx + (p[1] - c[1]) * dz) / l2)); best = Math.min(best, Math.hypot(p[0] - c[0] - dx * u, p[1] - c[1] - dz * u)); }
			if (best < 9) t.push([p[0], p[1], s.name || 'Tor']);
		}
		return t;
	}
	nahTor(x, z, r) { for (const g of this.gates) if (Math.hypot(x - g[0], z - g[1]) < r) return true; return false; }

	// ---------- Bäume/Büsche der Welt: im Werk keine ----------
	bewuchsSperren() {
		const b = this.box; fuegeRechteckHinzu((b[0] + b[2]) / 2 + 8, (b[1] + b[3]) / 2, b[2] - b[0] - 36, b[3] - b[1] - 30, 0);
		for (const bt of this.d.bauten) for (const f of bt.f || []) { const R = rechteck(f); fuegeRechteckHinzu(R.x, R.z, R.a + 6, R.b + 6, -R.ang * GRAD); }
	}

	// ---------- Kollision ----------
	imKasten(x, z, r = 0) { const b = this.boxKol || this.box; return !!b && x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r; }
	blockiert(x, z, r, y) { if (!this.bereit || !this.imKasten(x, z, 3)) return null; return this.sperren.pruefe(x, z, r); }
	sperrenBauen() {
		const S = this.sperren, d = this.d, kfg = { mauer: true, oben: 1e4, top: 1e4 };
		for (const b of d.bauten) {
			if (b.art === 'rund' || b.art === 'silo') { S.kreis(b.x, b.z, b.r + 0.3, { haus: true, oben: b.oben, top: b.oben }); continue; }
			if (b.art === 'schlot') { S.kreis(b.x, b.z, 3.9, { haus: true, oben: b.oben, top: b.oben }); continue; }
			if (b.art === 'extraktion') { S.kreis(b.x, b.z, 6.4, { haus: true, oben: b.g + 39, top: b.g + 39 }); continue; }
			if (b.art === 'kalkofen') { S.kreis(b.x, b.z, 3.3, { haus: true, oben: b.oben, top: b.oben }); continue; }
			for (const f of b.f || []) S.vieleck(f, { haus: true, oben: b.oben, top: b.oben });
		}
		for (const kb of d.klaeranlage || []) S.kreis(kb.x, kb.z, kb.r + 0.4, kfg);
		for (const bk of d.becken) { if (bk.art === 'rund') S.kreis(bk.x, bk.z, bk.r + 0.4, kfg); else S.vieleck([bk.x0, bk.z0, bk.x1, bk.z0, bk.x1, bk.z1, bk.x0, bk.z1], kfg); }
		for (const p of d.flaechen.wasser) S.vieleck(p.r, kfg);                                                    // Absetzteiche: tiefes Wasser, Damm
		// Zaun: Strecken der Werksgrenze, außer an den Toren (Tore ≥ 12 m breit, ohne Querbalken)
		const W = d.werk;
		for (let i = 0; i + 1 < W.length; i++) {
			const a = W[i], b = W[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 4);
			for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, mx = a[0] + (b[0] - a[0]) * (t0 + t1) / 2, mz = a[1] + (b[1] - a[1]) * (t0 + t1) / 2; if (this.nahTor(mx, mz, 11)) continue; if (this.zaunFrei(mx, mz)) continue; S.strecke(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0, a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1, 0.12, kfg); }
		}
	}
	// Zaun fehlt dort, wo ein Gebäude oder die Oker-Böschung die Grenze bildet bzw. die Fläche ans Bahnhofsgelände/Feld grenzt – hier: nur an Gebäudewänden
	zaunFrei(x, z) { for (const b of this.d.bauten) for (const f of b.f || []) if (this.nahAnRing(x, z, f, 1.5)) return true; return false; }
	nahAnRing(x, z, f, r) { for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) { const dx = f[i] - f[j], dz = f[i + 1] - f[j + 1], l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - f[j]) * dx + (z - f[j + 1]) * dz) / l2)); if (Math.hypot(x - f[j] - dx * u, z - f[j + 1] - dz * u) < r) return true; } return false; }

	// ---------- jedes Bild ----------
	update(dt, jetzt) {
		if (!this.bereit) return;
		const kam = this.kamera || this.T?.api?.camera?.position; if (!kam) return;
		const d = Math.hypot(kam.x - this.mx, kam.z - this.mz);
		if (!this.gruppe) { if (d > SICHT || (this.T && this.T.api.zustand() !== 'spiel') || !this.kachelnDa()) return; this.baue(); }
		this.gruppe.visible = d < SICHT; if (!this.gruppe.visible) return;
		const nah = d < NAH; this.nah.visible = nah; this.tafelGruppe.visible = d < 450; this.schlamm.visible = this.kampagne && d < 700; if (this.fahrzeuge) this.fahrzeuge.visible = nah; this.rundgangAnzeige(kam); this.grob.visible = !nah; this.boden.visible = d < 1800; this.zaunGruppe.visible = d < 600; this.gleisGruppe.visible = d < 900;
		if (this.lkwG) this.lkwG.visible = nah && this.kampagne;
		if (nah && this.kampagne) { this.fahren(dt); this.lkwSchieben(dt); }
		const an = Math.min(1, Math.max(0, ((this.welt.S?.laterne?.emissiveIntensity ?? this.opt.nachtWert ?? 0) - 0.4) / 1.2));
		if (an !== this.nacht) { this.nacht = an; const S = this.S; S.glas.emissiveIntensity = an * 1.5; S.glasHell.emissiveIntensity = an * 1.6; S.lichtkegel.opacity = an * 0.85; this.kegel.visible = an > 0.02 && d < 900; this.fahne.m.uniforms.an.value = an; S.lampe.emissiveIntensity = an; this.lichtfleckMesh.material.opacity = an * 0.7; this.lichtfleckMesh.visible = an > 0.02 && d < 900; for (const k of ['silo', 'weissblech']) { S[k].emissive.setHex(0x8e8e84); S[k].emissiveIntensity = an * 0.5; } for (const k of ['klinker', 'klinkerF', 'trapez', 'trapezF']) { S[k].emissive.setHex(0x70492f); S[k].emissiveIntensity = an * 0.55; } for (const k of ['putz', 'beton', 'betonF', 'gleitbeton']) { S[k].emissive.setHex(0x6a665a); S[k].emissiveIntensity = an * 0.4; } for (const k of ['platz', 'platten', 'asphalt', 'kies']) { S[k].emissive.setHex(0x3e382f); S[k].emissiveIntensity = an * 0.22; } for (const k of ['rueben']) { S[k].emissive.setHex(0x4a3a2a); S[k].emissiveIntensity = an * 0.5; } if (S.ruebeInst) { S.ruebeInst.emissive.setHex(0x4a3a2a); S.ruebeInst.emissiveIntensity = an * 0.5; } S.metall.emissive.setHex(0x4a4a46); S.metall.emissiveIntensity = an * 0.45; S.gras.emissive.setHex(0x2a361e); S.gras.emissiveIntensity = an * 0.3; this.fahne.m.uniforms.licht.value.setScalar(0.96 - an * 0.72); }
		this.lichter.update(an, jetzt, d);
		if (this.kampagne && d < 6500) { this.fahne.mesh.visible = true; this.windLesen(); this.fahne.update(dt, this.wind, this.windF); } else this.fahne.mesh.visible = false;
		this.rueben.visible = this.kampagne && d < 1800;
	}
	kachelnDa() {
		const w = this.welt, K = w.K || 250; if (!w.kacheln || !w.kacheln.size && !w.gibt) return true;
		const nr = (i, j) => (i + 512) * 1024 + (j + 512);
		for (const [x, z] of [[this.mx - 100, this.mz - 60], [this.mx + 100, this.mz - 60], [this.mx - 100, this.mz + 100], [this.mx + 100, this.mz + 100], [this.mx, this.mz]]) { const i = Math.floor(x / K), j = Math.floor(z / K); if (w.gibt && !w.gibt.has(nr(i, j))) continue; const t = w.kacheln.get(nr(i, j)); if (!t || t.zustand !== 'da' || t.unfertig) return false; }
		return true;
	}

	// ---------- Bau ----------
	baue() {
		const t0 = performance.now(), d = this.d, stufeName = this.welt.letzteStufe?.name || 'mittel', klein = this.klein = ['minimal', 'niedrig'].includes(stufeName), _k = (stufe.klein = klein), _k2 = setzeKlein(klein), hy = this.hy = (x, z) => this.welt.hoehe(x, z);
		const S = this.S = fabrikStoffe(this.T?.api?.renderer || this.opt.renderer, klein), G = this.gruppe = new THREE.Group(); G.name = 'zuckerfabrik';
		// Gelände der Welt (Kachelhöhen) liegt bis ca. 1 m anders als der LoD2-Gebäudefuß: Bauwerke auf das Weltgelände setzen (verschieben, nie verzerren)
		for (const b of d.bauten) {
			if (b.dyFertig) continue; b.dyFertig = true; const f = b.f?.[0]; const cx = b.x ?? (f ? f.filter((_, i) => i % 2 === 0).reduce((a, c) => a + c, 0) / (f.length / 2) : 0), cz = b.z ?? (f ? f.filter((_, i) => i % 2 === 1).reduce((a, c) => a + c, 0) / (f.length / 2) : 0);
			let dy = hy(cx, cz) - b.g; if (!isFinite(dy) || Math.abs(dy) > 2.5) dy = 0; if (Math.abs(dy) < 0.02) continue;
			b.g += dy; b.oben += dy; for (const arr of [b.w, b.d]) if (arr) for (const q of arr) for (let i = 1; i < q.length; i += 3) q[i] += dy;
		}
		this.sperren = new Sperren(); this.sperrenBauen();   // Kollision mit den auf das Weltgelände verschobenen Höhen (begehbare Dächer: `oben`)
		const schP = this.schSam = new Sam(S), fern = new Sam(S), nah = new Sam(S), grob = new Sam(S), bo = new Sam(S), gl = new Sam(S), zn = new Sam(S);
		if (klein) for (const sm of [fern, nah, gl, zn]) { // kleine Stufen: Rundkörper mit halb so vielen Seiten (gleiche Teile, nur gröber)
			const c0 = sm.cyl.bind(sm), r0 = sm.rohr.bind(sm), k0 = sm.kugel.bind(sm), h = n => Math.max(6, Math.round(n / 2));
			sm.cyl = (m, cx, y0, cz, rU, rO, hh, seg = 12, ...a) => c0(m, cx, y0, cz, rU, rO, hh, h(seg), ...a); sm.rohr = (m, cx, cy, cz, rU, rO, hh, ach = 'y', seg = 12, ...a) => r0(m, cx, cy, cz, rU, rO, hh, ach, h(seg), ...a); sm.kugel = (m, cx, cy, cz, r, seg = 24, ...a) => k0(m, cx, cy, cz, r, h(seg), ...a);
		}
		this.lichtPunkte = { fest: [], blink: [], warm: [] };
		// Sonderbauten (immer sichtbar, weit)
		const rnd = zufall(4711), info = {};
		const DBG = this.dbgTris = {}, mk = (k, sm, z0) => { DBG[k] = (DBG[k] || 0) + Math.round((sm.z - z0) / 3); };
		for (const b of d.bauten) {
			const zf0 = fern.z;
			if (b.art === 'silo') { bauSilo(fern, b, S, b.x > -11450); schP.cyl('farbe', b.x, b.g, b.z, b.r, b.r, b.wand + 3, 12); }
			else if (b.art === 'aufzugturm') { bauAufzugturm(fern, b); schP.kiste('farbe', b.x, b.g, b.z, Math.max(5.5, b.w_), b.h, Math.max(5.5, b.d_)); }
			else if (b.art === 'schlot') { info.schlot = bauSchlot(fern, b, d.dom_hoehe[b.id] || 80); schP.cyl('farbe', b.x, b.g, b.z, 3.4, 2.0, (d.dom_hoehe[b.id] || 80) - 1, 8); }
			else if (b.art === 'extraktion') { info.extr = bauExtraktion(fern, b, hy); schP.cyl('farbe', b.x, b.g, b.z, 6, 6, 39, 14); }
			else if (b.art === 'kalkofen') { info.kalk = bauKalkofen(fern, b); schP.cyl('farbe', b.x, b.g, b.z, 2.2, 2.2, b.h, 8); }
			else if (b.art === 'rund') { bauTank(fern, b, S, !klein); schP.cyl('farbe', b.x, b.g, b.z, b.r, b.r, Math.max(b.wand, b.h), 10); }
			if (b.art) mk('fern:' + b.art, fern, zf0);
		}
		let zn0 = nah.z;
		// Gebäude: nah mit Fenstern/Dachaufbauten, grob als Baukörper (ab NAH sichtbar)
		for (const b of d.bauten) if (b.w && !b.art) this.haus(nah, grob, b, klein);
		mk('nah:häuser', nah, zn0); zn0 = nah.z; const zfb = fern.z;
		// Schrägbänder, Rohrbrücken (geschätzt nach Luftbild und Fotos)
		const sch = d.bauten.find(b => b.art === 'schlot'), ex = d.bauten.find(b => b.art === 'extraktion'), si = d.bauten.find(b => b.id === '0000b6Ei');
		if (sch && ex) bauSchraegband(fern, [sch.x - 7, sch.g + 3, sch.z + 5], [ex.x + 5, ex.g + 35, ex.z + 1], hy, 2.4, true);   // Foto Panorama: Schrägband vom Schornsteinfuß zum Turmkopf
		if (si) bauSchraegband(fern, [-11556, si.g + 6, -5927], [si.x - 9, si.g + 46, si.z + 15], hy, 2.2, true);                    // Luftbild: langes Schrägband zum Siloscheitel
		bauSchraegband(nah, [-11585, -20.5, -6224], [-11596, -20.5, -6154], hy, 2.6, true);                                          // Rübenannahme: lange Bandbrücke (Luftbild)
		mk('schräg', nah, zn0); mk('schräg-fern', fern, zfb); zn0 = nah.z;
		// Rohrtrassen (Lage geschätzt nach Luftbild und Panorama: Leitungen zwischen Silos, Kesselhaus, Kristallisation und Extraktion)
		const W = this.lichtPunkte.warm;
		bauRohrbruecke(nah, [[-11562, -6032], [-11520, -6032], [-11470, -6032], [-11420, -6030]], -16.2, 6, hy, undefined, W, !klein);
		bauRohrbruecke(nah, [[-11610, -5960], [-11610, -5930], [-11560, -5925]], -17, 5, hy, undefined, W, !klein);
		bauRohrbruecke(nah, [[-11640, -5896], [-11580, -5896], [-11520, -5892], [-11470, -5890]], -16.5, 8, hy, undefined, W, !klein);
		bauRohrbruecke(nah, [[-11500, -5990], [-11500, -6028]], -17.5, 4, hy, undefined, W, !klein);
		bauRohrbruecke(nah, [[-11662, -6150], [-11662, -6100], [-11662, -6046]], -18.2, 5, hy, undefined, W, !klein);
		bauRohrbruecke(nah, [[-11500, -6050], [-11520, -6020], [-11560, -6020]], -17.6, 4, hy, undefined, W, !klein);
		mk('rohrbrücken', nah, zn0); zn0 = nah.z;
		this.lampen(nah, hy); mk('lampen', nah, zn0); zn0 = nah.z; this.requisiten(nah, hy, rnd); mk('requisiten', nah, zn0); zn0 = nah.z;
		// Boden: Plätze, Teiche, Kalk, Gleise, Zaun
		this.bodenBauen(bo, hy, nah); this.gleiseBauen(gl, hy, klein); this.zaunBauen(zn, hy); this.beckenBauen(fern, nah, hy); this.torBauen(nah, hy); this.rundgangBauen(hy); mk('boden+becken+tor', nah, zn0);
		// Fahne/Lichter
		this.lichterBauen(info, d, hy); this.fahneBauen(info, d, hy);
		for (const sm of [fern, nah, bo, zn, gl]) vereinfache(sm, S);
		this.fern = fern.gruppe('zf-fern', false); this.schatten = schP.gruppe('zf-schatten', true, false); { const un = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }); this.schatten.children.forEach(m => { m.material = un; m.castShadow = true; m.renderOrder = -1; }); } G.add(this.schatten); this.nah = nah.gruppe('zf-nah', false); this.grob = grob.gruppe('zf-grob', false); this.boden = bo.gruppe('zf-boden', false, true); this.gleisGruppe = gl.gruppe('zf-gleise', false); this.zaunGruppe = zn.gruppe('zf-zaun', false);
		for (const g of [this.fern, this.nah, this.grob, this.boden, this.gleisGruppe, this.zaunGruppe]) G.add(g);
		this.ruebenBauen(hy); G.add(this.rueben); this.tafelnFertig(); G.add(this.tafelGruppe); G.add(this.schlamm); this.lichtBauen(hy); G.add(this.lichtfleckMesh); this.lastwagenBauen(hy); G.add(this.fahne.mesh, this.lichter.G);
		this.winterSetzen = v => { this.S.eis.opacity = Math.min(0.5, v * 0.55); }; this.winterSetzen(this.winterWert);
		this.scene.add(G); this.bauMs = performance.now() - t0;
	}
	// ---------- ein LoD2-Haus ----------
	haus(nah, grob, b, klein) {
		const rnd = zufall(hash(b.id)), S = this.S, R = ringe(b.f), flaeche = (b.f || []).reduce((s, f) => s + flaecheRing(f), 0), tint = this.dachTon(b.farbe);
		if (b.stil === 'gestell') { bauGestell(nah, b.f[0], b.g, b.oben, rnd, this.lichtPunkte.warm); bauGestell(grob, b.f[0], b.g, b.oben, zufall(7)); return; }
		const stilFest = b.stil === 'orient' ? null : STILE[b.stil] ? b.stil : 'trapez', r = b.raster || {};
		const stilWand = P => { // Seitenregel (Fotos West/Panorama): West beige Blech, Nord/Süd Klinker, Ost weiß
			if (stilFest) return stilFest; const A = wandAchsen(P); if (!A) return 'klinker'; return A.nx < -0.55 ? 'trapez' : A.nx > 0.55 ? 'weiss' : 'klinker';
		};
		b.w.forEach((w, i) => {
			const P = []; for (let k = 0; k < w.length; k += 3) P.push([w[k], w[k + 1], w[k + 2]]);
			const name = stilWand(P), st0 = STILE[name], st = { ...st0, fenster: st0.fenster && name === 'klinker' && r.abstand ? { ...st0.fenster, etage: r.etage || st0.fenster.etage, abstand: r.abstand, w: r.w || st0.fenster.w, h: r.h || st0.fenster.h } : st0.fenster };
			this.zz = nah.z; baueWand(nah, P, { zonen: klein && st.zonenKlein ? st.zonenKlein : st.zonen, fuss: 0.8, fenster: klein ? null : st.fenster, farbe: 0xffffff, basis: b.g });
			baueWand(grob, P, { zonen: [[Infinity, 'farbe']], fuss: 0.5, farbe: st.grob, basis: b.g }); baueWand(this.schSam, P, { zonen: [[Infinity, 'farbe']], fuss: 0.3, farbe: 0, basis: b.g });
			this.dbgTris.hWand = (this.dbgTris.hWand || 0) + (nah.z - this.zz) / 3; this.zz = nah.z; fassade(nah, P, zufall(hash(b.id + i)), b.h > 14, this.lichtPunkte.warm, b.tore && i === 0);
				this.dbgTris.hFassade = (this.dbgTris.hFassade || 0) + (nah.z - this.zz) / 3; this.zz = nah.z; if (name === 'klinker') klinkerGliederung(nah, P, klein ? null : st.fenster, zufall(hash(b.id + 'k' + i)));
		});
		this.dbgTris.hGliederung = (this.dbgTris.hGliederung || 0) + (nah.z - this.zz) / 3; this.zz = nah.z; const hell = b.farbe != null && ((b.farbe >> 16 & 255) + (b.farbe >> 8 & 255) + (b.farbe & 255)) / 3 > 150;
		for (const dd of b.d) {
			const P = []; for (let k = 0; k < dd.length; k += 3) P.push([dd[k], dd[k + 1], dd[k + 2]]);
			baueDach(nah, P, hell ? 'dachHell' : 'dach', tint); baueDach(grob, P, 'farbe2', b.farbe != null ? this.dachTon(b.farbe, true) : 0x6a6d70); baueDach(this.schSam, P, 'farbe2', 0);
		}
		this.dbgTris.hDach = (this.dbgTris.hDach || 0) + (nah.z - this.zz) / 3; this.zz = nah.z; // Attika (Flachdach) und Dachaufbauten (Lüfter, Klimageräte, Treppenhaus)
		if (b.flach) R.forEach((ring0, ri) => {
			let ymax = -1e9; for (const dd of b.d) for (let k = 1; k < dd.length; k += 3) ymax = Math.max(ymax, dd[k]); const y = b.d.length ? ymax : b.oben;
			for (let i = 0; i < ring0.length; i++) { const a = ring0[i], c = ring0[(i + 1) % ring0.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < (klein ? 3 : 0.5)) continue; nah.box('beton', (a[0] + c[0]) / 2, y + 0.3, (a[1] + c[1]) / 2, l, 0.6, 0.35, Math.atan2(-(c[1] - a[1]), c[0] - a[0])); }
			const fl = flaecheRing(b.f[ri]), n = Math.min(klein ? 4 : 8, Math.floor(fl / 200) + (fl > 60 ? 1 : 0)), f = b.f[ri], R2 = rechteck(f);
			for (let k = 0; k < n; k++) {
				const px = R2.x + (rnd() - 0.5) * R2.a * 0.7 * Math.cos(R2.ang) - (rnd() - 0.5) * R2.b * 0.7 * Math.sin(R2.ang), pz = R2.z + (rnd() - 0.5) * R2.a * 0.7 * Math.sin(R2.ang) + (rnd() - 0.5) * R2.b * 0.7 * Math.cos(R2.ang);
				if (!imVieleck(px, pz, f)) continue; const t = rnd();
				if (t < 0.3) nah.kiste('stahlHell', px, y, pz, 2.6 + rnd() * 3, 1.3 + rnd() * 1.2, 1.8 + rnd() * 2, rnd() * 3);
				else if (t < 0.5) { nah.cyl('rohr', px, y, pz, 0.5, 0.45, 1.2 + rnd() * 2.5, 10); nah.cyl('stahlDunkel', px, y + 1.2 + rnd() * 2.5, pz, 0.6, 0.6, 0.12, 10); }
				else if (t < 0.72) { const a = rnd() * 3; nah.kiste('weiss', px, y, pz, 3.4, 1.5, 1.7, a); for (const dx of [-0.85, 0.85]) { nah.cyl('schwarz', px + Math.cos(a) * dx, y + 1.5, pz - Math.sin(a) * dx, 0.62, 0.62, 0.06, 14); } } // Klimagerät mit zwei Lüftern
				else { nah.kiste('beton', px, y, pz, 3.2, 2.7, 3.2, rnd()); nah.box('rahmenDunkel', px, y + 1.2, pz + 1.62, 1.0, 2.1, 0.06); }
			}
		});
	}
	dachTon(farbe, voll = false) { if (farbe == null) return 0xffffff; const r = farbe >> 16 & 255, g = farbe >> 8 & 255, b = farbe & 255, l = (r + g + b) / 3 || 1; if (voll) return (Math.min(255, r * 0.85) << 16) | (Math.min(255, g * 0.85) << 8) | Math.min(255, b * 0.85); const k = 0.55; const mix = c => Math.max(0, Math.min(255, 255 * (1 - k) + c / l * 255 * k)); return (mix(r) << 16) | (mix(g) << 8) | mix(b); }
	// ---------- Boden: befestigte Plätze, Teiche, Kalk ----------
	flaecheDreiecke(sam, mat, poly, hy, dy, farbe = 0xffffff, mass = 6, hoebe = null) {
		const ring0 = []; for (let i = 0; i < poly.r.length; i += 2) ring0.push(new THREE.Vector2(poly.r[i], poly.r[i + 1]));
		const holes = (poly.l || []).map(h => { const o = []; for (let i = 0; i < h.length; i += 2) o.push(new THREE.Vector2(h[i], h[i + 1])); return o; });
		const tris = THREE.ShapeUtils.triangulateShape(ring0, holes), alle = ring0.concat(...holes);
		const Y = v => (hoebe ? hoebe(v) : 0) + hy(v.x, v.y) + dy;
		for (const [a, b, c] of tris) { const A = alle[a], B = alle[b], C = alle[c], n = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x); const P = n > 0 ? [A, C, B] : [A, B, C]; sam.tri(mat, [P[0].x, Y(P[0]), P[0].y], [P[1].x, Y(P[1]), P[1].y], [P[2].x, Y(P[2]), P[2].y], [P[0].x, P[0].y], [P[1].x, P[1].y], [P[2].x, P[2].y], farbe); }
	}
	bodenBauen(bo, hy, nah) {
		const d = this.d, F = d.flaechen;
		const fl = r => { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return Math.abs(a) / 2; };
		// Belag aus dem Luftbild-Raster (Beton/Kies/Rasen, 2-m-Zellen, jede Zelle in kleine Vierecke geteilt, die das Weltgelände abtasten); ohne Raster alter Weg
		const raster = this.bodenKlasse = bodenRaster(bo, d.boden_raster, hy, this.klein);
		if (!raster) for (const p of F.fest) this.flaecheDreiecke(bo, 'platz', p, hy, 0.07);
		const linien = this.linien = strassenBauen(bo, d, hy, this.gates);
		hofdetails(bo, nah, d, hy, rechteck, linien, zufall(5), null);
		if (raster) { const bx = [this.box[0] + 20, this.box[1] + 20, this.box[2] - 20, this.box[3] - 20], r5 = zufall(77); reifenspuren(bo, hy, raster.klasse, r5, this.klein ? 14 : 30, bx); pfuetzenFlicken(bo, hy, raster.klasse, r5, this.klein ? 16 : 34, this.klein ? 16 : 36, bx); }
		for (const p of F.wasser) {
			this.flaecheDreiecke(bo, 'teich', p, hy, -0.35);
			// Damm: Erdwall um den Teich
			const r = p.r, pts = []; for (let i = 0; i < r.length; i += 2) pts.push([r[i], hy(r[i], r[i + 1]) + 0.05, r[i + 1]]); pts.push(pts[0]);
			let sgn = 1; { let s = 0; for (let i = 0; i + 1 < pts.length; i++) s += pts[i][0] * pts[i + 1][2] - pts[i + 1][0] * pts[i][2]; sgn = s > 0 ? 1 : -1; }
			bo.band('farbe2', pts, [[-1.2 * sgn, -0.05], [-0.4 * sgn, 0.55], [0.4 * sgn, 0.6], [1.6 * sgn, 0.0]], 0x6b5c46);
		}
		for (const p of F.kalk) { // Kalkhalden: flacher Hügel (Mitte 1,6 m hoch)
			const r = p.r; let cx = 0, cz = 0; const n = r.length / 2; for (let i = 0; i < r.length; i += 2) { cx += r[i]; cz += r[i + 1]; } cx /= n; cz /= n;
			for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, A = [r[i], hy(r[i], r[i + 1]) + 0.1, r[i + 1]], B = [r[j], hy(r[j], r[j + 1]) + 0.1, r[j + 1]], C = [cx, hy(cx, cz) + 1.5, cz], nn = (B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]); const P = nn > 0 ? [A, C, B] : [A, B, C]; bo.tri('kalk', P[0], P[1], P[2], [P[0][0], P[0][2]], [P[1][0], P[1][2]], [P[2][0], P[2][2]]); }
		}
	}
	// ---------- Gleise: Schotterbett, Schwellen, Schienen (OSM) ----------
	gleiseBauen(gl, hy, klein) {
		for (const g of this.d.gleise) {
			if (g.art !== 'rail' || g.id === 56324446 || g.id === 126266850) continue;   // Hauptstrecke Braunschweig–Bad Harzburg zeichnet die Welt selbst
			const P = g.p.filter(p => this.imKasten(p[0], p[1], 40)); if (P.length < 2) continue;
			// verdichten
			const pts = []; for (let i = 0; i + 1 < g.p.length; i++) { const a = g.p[i], b = g.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 5)); for (let k = 0; k < n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; if (this.imKasten(x, z, 60)) pts.push([x, hy(x, z) + 0.12, z]); } }
			if (pts.length < 2) continue;
			gl.band('schotter', pts, [[-2.0, -0.05], [-1.4, 0.18], [1.4, 0.18], [2.0, -0.05]], 0xb0aca4, false, 2);
			for (const s of [-0.7175, 0.7175]) gl.band('rail', pts, [[s - 0.04, 0.16], [s - 0.04, 0.32], [s + 0.04, 0.32], [s + 0.04, 0.16]], 0xffffff);
			if (!klein || true) for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / (klein ? 5 : 1.2))); for (let k = 0; k < n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t; gl.box('schwelle', x, a[1] + (b[1] - a[1]) * t + 0.2, z, 2.6, 0.12, 0.24, Math.atan2(-(b[2] - a[2]), b[0] - a[0]) + Math.PI / 2); } }
		}
	}
	// ---------- Zaun (Maschendraht 2 m, Betonpfosten, Stacheldraht), an den Toren offen ----------
	zaunBauen(zn, hy) {
		const W = this.d.werk, dicht = this.klein ? 6 : 3;
		for (let i = 0; i + 1 < W.length; i++) {
			const a = W[i], b = W[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / dicht));
			for (let k = 0; k < n; k++) {
				const t0 = k / n, t1 = (k + 1) / n, x0 = a[0] + (b[0] - a[0]) * t0, z0 = a[1] + (b[1] - a[1]) * t0, x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
				if (this.nahTor(mx, mz, 11) || this.zaunFrei(mx, mz)) continue;
				if (mz > -5900) { // Bahnhofstraße (Foto Street View 2022): rostbraun lackierte Stahlstäbe, ca. 1,6 m, Pfosten und Riegel
					const h0 = hy(x0, z0); zn.kiste('zaunBraun', x0, h0, z0, 0.14, 1.9, 0.14); balken(zn, 'zaunBraun', [x0, h0 + 1.55, z0], [x1, hy(x1, z1) + 1.55, z1], 0.07, 0.07); balken(zn, 'zaunBraun', [x0, h0 + 0.25, z0], [x1, hy(x1, z1) + 0.25, z1], 0.07, 0.07);
					const nb = Math.round(Math.hypot(x1 - x0, z1 - z0) / (this.klein ? 1.6 : 0.4)); for (let q = 1; q < nb; q++) { const t = q / nb, bx = x0 + (x1 - x0) * t, bz = z0 + (z1 - z0) * t; zn.kiste('zaunBraun', bx, hy(bx, bz) + 0.05, bz, 0.025, 1.55, 0.025); } continue;
				}
				const y0 = hy(mx, mz); zn.kiste('zaun', x0, hy(x0, z0), z0, 0.1, 2.3, 0.1);
				balken(zn, 'zaun', [x0, hy(x0, z0) + 2.0, z0], [x1, hy(x1, z1) + 2.0, z1], 0.03, 0.04); balken(zn, 'zaun', [x0, hy(x0, z0) + 0.3, z0], [x1, hy(x1, z1) + 0.3, z1], 0.03, 0.04); balken(zn, 'maschen', [x0, hy(x0, z0) + 1.15, z0], [x1, hy(x1, z1) + 1.15, z1], 0.015, 1.7, 0xffffff);
			}
		}
	}
	// ---------- Beleuchtung: Lichtmasten am Werksplatz und an den Wegen ----------
	lampen(nah, hy) {
		const F = this.d.flaechen.fest, mast = (x, z, hoch) => { const y = hy(x, z); nah.kiste('stahlDunkel', x, y, z, 0.28, hoch, 0.28); nah.box('stahlDunkel', x, y + hoch, z, 2.4, 0.12, 0.5, 0.7); for (const s of [-1, 1]) nah.box('lampe', x + s * 0.9 * Math.cos(0.7), y + hoch - 0.12, z - s * 0.9 * Math.sin(0.7), 0.7, 0.16, 0.4, 0.7); this.lichtPunkte.warm.push([x, y + hoch - 0.2, z]); (this.maste ||= []).push([x, z, hoch]); };
		const rnd = zufall(99); let n = 0;
		for (let gx = this.box[0]; gx < this.box[2]; gx += 36) for (let gz = this.box[1]; gz < this.box[3]; gz += 36) {
			const x = gx + (rnd() - 0.5) * 8, z = gz + (rnd() - 0.5) * 8; if (n > (this.klein ? 40 : 70)) break;
			if (!F.some(p => imVieleck(x, z, p.r) && !(p.l || []).some(h => imVieleck(x, z, h)))) continue; if (this.sperren.pruefe(x, z, 3)) continue; mast(x, z, 11 + rnd() * 3); n++;
		}
	}
	lichterBauen(info, d, hy) {
		const L = this.lichter = new Lichter(this.scene), fest = [], blink = [];
		const s = d.bauten.find(b => b.art === 'schlot'), P = this.lichtPunkte;
		if (info.schlot) { const y = info.schlot.gipfel + 0.3, yg = info.schlot.galerie + 1.2; for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2; fest.push([s.x + Math.cos(a) * 2.3, y, s.z + Math.sin(a) * 2.3]); fest.push([s.x + Math.cos(a) * info.schlot.rGalerie, yg, s.z + Math.sin(a) * info.schlot.rGalerie]); } blink.push([s.x, y + 0.8, s.z]); }
		const at = d.bauten.find(b => b.art === 'aufzugturm'); if (at) for (const [dx, dz] of [[-3.5, -3.5], [3.5, 3.5]]) fest.push([at.x + dx, at.g + at.h + 5, at.z + dz]);
		if (info.extr) fest.push([info.extr.kopf[0] + 4, info.extr.kopf[1] + 5, info.extr.kopf[2] + 4], [info.extr.kopf[0] - 4, info.extr.kopf[1] + 5, info.extr.kopf[2] - 4]);
		if (info.kalk) P.warm.push(info.kalk.kopf, [info.kalk.kopf[0] + 2, info.kalk.kopf[1] - 8, info.kalk.kopf[2]]);
		for (const b of d.bauten) if (b.art === 'silo') for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.5; P.warm.push([b.x + Math.cos(a) * (b.r - 1), b.g + b.wand + 2.2, b.z + Math.sin(a) * (b.r - 1)]); }
		L.setze('fest', fest); L.setze('blink', blink); L.setze('warm', P.warm);
	}
	fahneBauen(info, d, hy) {
		const s = d.bauten.find(b => b.art === 'schlot'), q = [], f = this.klein ? 0.55 : 1, dpf = (x, y, z, o) => q.push({ x, y, z, ph: Math.random(), ...o, n: Math.max(4, Math.round(o.n * f)) });
		// Schornstein: mächtige Fahne (Foto Bahnhof/Panorama), Kalkofen: schlanke Fahne, Extraktionsturm-Kopf, Brüdenaustritte auf Dächern (Lage geschätzt)
		if (info.schlot) { dpf(s.x, info.schlot.gipfel, s.z, { n: 70, rate: 0.04, hoch: 120, drift: 300, alpha: 0.75, gross: 22 }); dpf(s.x, info.schlot.gipfel, s.z, { n: 30, rate: 0.06, hoch: 60, drift: 160, alpha: 0.6, gross: 14 }); }
		if (info.kalk) dpf(info.kalk.kopf[0], info.kalk.kopf[1], info.kalk.kopf[2], { n: 34, rate: 0.06, hoch: 70, drift: 150, alpha: 0.6, gross: 10 });
		if (info.extr) dpf(info.extr.kopf[0] + 2, info.extr.kopf[1] + 4.5, info.extr.kopf[2], { n: 24, rate: 0.07, hoch: 45, drift: 120, alpha: 0.5, gross: 9 });
		for (const [x, z, y] of [[-11540, -5962, 14], [-11500, -5925, 10], [-11646, -6000, 15], [-11580, -6010, 12], [-11620, -5920, 16], [-11470, -5955, 9]]) dpf(x, hy(x, z) + y, z, { n: 20, rate: 0.08, hoch: 36, drift: 80, alpha: 0.5, gross: 7 });
		this.fahne = new Fahne(q); this.fahne.m.uniforms.y0.value = hy(this.mx, this.mz); this.wind = [0.9, 0.3]; this.windF = 1;
	}
	// Spielwetter (src/wetter.js, nur gelesen): Windrichtung (Grad, aus der der Wind kommt) und Geschwindigkeit (m/s)
	windLesen() {
		const k = this.opt.wetter?.() ?? (typeof window !== 'undefined' ? window.spiel?.wetter?.k : null); if (!k) return;
		const wr = (k.wr ?? 270) * Math.PI / 180; this.wind[0] = -Math.sin(wr); this.wind[1] = Math.cos(wr); this.windF = Math.max(0.35, Math.min(2.4, 0.4 + (k.wind ?? 3) / 4));
	}
	// ---------- Becken (Eindicker mit Räumerbrücke, Absetzbecken) ----------
	beckenBauen(fern, nah, hy) {
		for (const b of this.d.klaeranlage || []) bauBeckenRund(nah, b.x, b.z, b.r, hy(b.x, b.z));   // Kläranlage Schladen (OSM, 5 runde Becken)
		for (const b of this.d.becken) { if (b.art === 'rund') bauBeckenRund(b.r > 15 ? fern : nah, b.x, b.z, b.r, hy(b.x, b.z)); else bauBeckenRechteck(nah, b, hy((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)); }
	}
	// ---------- Tore (offen: Schranken hochgestellt), Waagen, Waagenhaus, Schilder ----------
	torBauen(nah, hy) {
		const T = this.tafelGruppe = new THREE.Group(); T.name = 'zf-tafeln';
		const tafel = (...a) => this.tafel(...a);
		const W = this.d.werk; const kante = (x, z) => { let best = 1e9, e = [1, 0]; for (let i = 0; i + 1 < W.length; i++) { const c = W[i], d = W[i + 1], dx = d[0] - c[0], dz = d[1] - c[1], l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - c[0]) * dx + (z - c[1]) * dz) / l2)), dist = Math.hypot(x - c[0] - dx * u, z - c[1] - dz * u); if (dist < best) { best = dist; const l = Math.sqrt(l2); e = [dx / l, dz / l]; } } return e; };
		for (const g of this.gates) {
			const e = kante(g[0], g[1]), n = [-e[1], e[0]], y = hy(g[0], g[1]);
			for (const s of [-1, 1]) { const px = g[0] + e[0] * 6.5 * s, pz = g[1] + e[1] * 6.5 * s; nah.kiste('beton', px, y, pz, 0.7, 2.8, 0.7, Math.atan2(-e[1], e[0])); nah.box('lampe', px, y + 2.5, pz, 0.2, 0.2, 0.2); }
			// Schranke offen (steil hochgestellt), rot-weiß
			const bx = g[0] - e[0] * 6.5, bz = g[1] - e[1] * 6.5; for (let k = 0; k < 6; k++) { const t = (k + 0.5) / 6 * 5.5; nah.box('farbe', bx + e[0] * t * 0.35, y + 1.1 + t * 0.85, bz + e[1] * t * 0.35, 0.95, 0.12, 0.1, Math.atan2(-e[1], e[0]), k % 2 ? 0xffffff : 0xc02a1f, 0, 1.0); }
			nah.kiste('stahlDunkel', bx - e[0] * 0.6, y, bz - e[1] * 0.6, 0.35, 1.1, 0.35);
		}
		const hg = this.gates[0], ek = kante(hg[0], hg[1]);
		tafel(hg[0] - ek[0] * 6.6, hy(hg[0], hg[1]) + 3.4, hg[1] - ek[1] * 6.6 + 0.4, 0, 4.2, 1.1, [['NORDSÜSS', 56], ['Zuckerfabrik Schladen', 30]], { grund: '#f1f1ec', schrift: '#1f3a78', rand: '#3f9a45', breite: 512, hoehe: 140 });
		for (const g of this.gates.slice(1, 6)) { const y = hy(g[0], g[1]); tafel(g[0] + 8.5, y + 2.2, g[1] + 0.3, 0, 1.3, 0.8, [['Werksgelände', 34], ['Zutritt nur mit Anmeldung', 22]], { grund: '#1f4f86', schrift: '#f4f1e8', rand: '#f4f1e8', breite: 256, hoehe: 128 }); }
		// Nordtor (Rübenannahme): Wegweiser Waage + Tempo 15
		const gN = this.gates.find(g => g[1] < -6200 && g[0] < -11560);
		if (gN) { const y = hy(gN[0], gN[1]); tafel(gN[0] + 9, y + 3.0, gN[1] + 0.4, Math.PI, 2.4, 1.0, [['Rübenannahme', 36], ['Waage ▶', 40]], { grund: '#e3b92b', schrift: '#241f1a', rand: '#241f1a', breite: 384, hoehe: 160 }); tafel(gN[0] - 9, y + 2.4, gN[1] + 0.4, Math.PI, 0.8, 0.8, [['15', 120]], { grund: '#f4f1e8', schrift: '#17181a', rand: '#c02a1f', breite: 128, hoehe: 128 }); }
		// Waagen: Stahlplattform im Boden mit Randwinkel, Waagenhaus (gelb) mit Fensterband
		for (const w of this.d.waagen) { const y = hy(w.x, w.z); nah.kiste('beton', w.x, y, w.z, w.b, 0.28, w.l); nah.kiste('stahl', w.x, y + 0.28, w.z, w.b - 0.3, 0.05, w.l - 0.4); }
		const wx = this.d.waagen[0].x + 17, wz = this.d.waagen[0].z - 4, wy = hy(wx, wz);
		nah.kiste('farbe', wx, wy, wz, 4.2, 2.7, 3.0, 0, 0xc6cf2a); for (let q = 0; q < 5; q++) nah.box('farbe', wx - 2.13, wy + 1.55, wz - 1.2 + q * 0.6, 0.04, 0.9, 0.5, 0, 0xe8e8d8);   // Foto Waschhaus: Kabine gelbgrün, Rolladenlamellen nah.kiste('stahlDunkel', wx, wy + 2.7, wz, 4.6, 0.2, 3.4); nah.box('glasHell', wx - 2.12, wy + 1.55, wz, 0.05, 1.0, 2.4); nah.box('glasHell', wx, wy + 1.55, wz + 1.52, 3.0, 1.0, 0.05);
	}
	// ---------- Requisiten: Container, Paletten, Rohrstapel, Fahrradständer, Pförtnerhaus, Kehrmaschine (Lagen geschätzt nach Luftbild-Plätzen) ----------
	frei(x, z, r = 4) { return imVieleck(x, z, this.werk) && !this.sperren.pruefe(x, z, r) && !this.d.flaechen.wasser.some(p => imVieleck(x, z, p.r)) && !this.d.becken.some(b => b.art === 'rund' ? Math.hypot(x - b.x, z - b.z) < b.r + r : (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r)); }
	requisiten(nah, hy, rnd) {
		const F = this.d.flaechen.fest, platz = [], fcol = [0x3b6fb0, 0x5d7f6a, 0xb0b4b6, 0xc9702a, 0x3b6fb0, 0x8a2f2a];
		for (let t = 0; t < 4000 && platz.length < 40; t++) { const x = this.box[0] + 25 + rnd() * (this.box[2] - this.box[0] - 50), z = this.box[1] + 25 + rnd() * (this.box[3] - this.box[1] - 50); if (this.frei(x, z, 9) && F.some(p => imVieleck(x, z, p.r)) && !this.d.strassen.some(r => r.p.some(q => Math.hypot(q[0] - x, q[1] - z) < 14))) platz.push([x, z]); }
		platz.slice(0, 7).forEach(([x, z], i) => container(nah, x, z, hy, rnd() * 0.3 + (i % 2) * Math.PI / 2, fcol[i % fcol.length]));
		platz.slice(7, this.klein ? 9 : 11).forEach(([x, z]) => paletten(nah, x, z, hy, rnd() * 3, rnd));
		platz.slice(11, 13).forEach(([x, z]) => rohrstapel(nah, x, z, hy, rnd() * 3));
		const hg = this.gates[0]; eingangsdach(nah, hg[0] - 10, hg[1] - 9, hy, 0); pfoertner(nah, hg[0] + 11, hg[1] - 5, hy, 0); fahrradstaender(nah, hg[0] + 16, hg[1] - 3.5, hy, 0); fahrradstaender(nah, hg[0] - 14, hg[1] - 4, hy, 0);
		const k = new Sam(this.S); kehrmaschine(k, -11545, -6175, hy, 0.6, this.klein); radlader(k, -11405, -6228, hy, Math.PI, 0.3, this.klein); radlader(k, -11594, -5915, hy, 2.4, 0.1, this.klein);
		vereinfache(k, this.S); this.fahrzeuge = k.gruppe('zf-gerät');
		// Absperrgitter und Stapel Betonplatten am Platzrand, Müllcontainer (grün) an den Gebäuden: Lage geschätzt
		for (let i = 0; i < 6 && i + 13 < platz.length; i++) { const [x, z] = platz[13 + i], y = hy(x, z); nah.kiste('gruen', x, y, z, 1.4, 1.1, 1.0, rnd() * 3); nah.kiste('stahlDunkel', x, y + 1.1, z, 1.5, 0.08, 1.1, 0); }
	}
	// ---------- Licht: Lichtflecken auf dem Boden (Flutlicht), angestrahlte Silos ----------
	lichtBauen(hy) {
		const o = [];
		for (const m of this.maste || []) o.push([m[0], m[1], 24, 0.95, true]);
		for (const b of this.d.bauten) if (b.art === 'silo') for (let k = 0; k < 4; k++) { const a = k * 1.6 + 0.2; o.push([b.x + Math.cos(a) * (b.r + 5), b.z + Math.sin(a) * (b.r + 5), 22, 0.9, false]); }
		for (const g of this.gates) o.push([g[0], g[1] - 3, 12, 0.5, true]);
		for (const w of this.lichtPunkte.warm.filter((_, i) => i % 7 === 0)) { const gz = hy(w[0], w[2]); if (w[1] - gz < 16) o.push([w[0], w[2], 8, 0.38, true]); }
		const kg = (this.maste || []).map(m => [m[0], m[1], m[2], 10, [1.0, 0.74, 0.36]]); for (const g of this.gates) kg.push([g[0], g[1] - 3, 4.5, 6, [1.0, 0.74, 0.36]]); for (const w of this.lichtPunkte.warm.filter((_, i) => i % 5 === 0)) { const gz = hy(w[0], w[2]); if (w[1] - gz < 22) kg.push([w[0], w[2], w[1] - gz + 0.2, 4.5, [1.0, 0.72, 0.34]]); }
		this.kegel = lichtkegel(this.S, kg, this.d.bauten.filter(b => b.art === 'silo').map(b => ({ x: b.x, z: b.z, r: b.r, g: b.g, wand: b.wand, winkel: [0.3, 2.2, 4.2] })), hy); this.kegel.visible = false; this.kegel.name = 'zf-lichtkegel'; this.gruppe.add(this.kegel);
		this.lichtfleckMesh = lichtflecken(this.S, o, hy); this.lichtfleckMesh.visible = false; this.lichtfleckMesh.name = 'zf-lichtflecken';
	}
	// ---------- Kampagne: Rübenmieten (erkennbare Rüben, angeschnittene Ostseite) und Rübenlaster (kippen am Wendepunkt) ----------
	ruebenBauen(hy) {
		const sam = new Sam(this.S), rnd = zufall(31), inst = [], ult = !this.klein;
		const MIETEN = [[-11450, -6228, 82, 17, 5.2], [-11450, -6203, 82, 16, 5.0], [-11447, -6178, 74, 16, 4.6]];
		for (const [cx, cz, l, br, h] of MIETEN) ruebenmiete(sam, inst, cx, cz, l, br, h, hy, rnd, ult ? 450 : 100);
		this.rueben = sam.gruppe('zf-rueben'); this.rueben.add(ruebenInstanzen(inst, this.S)); this.rueben.visible = false;
		if (this.fahrzeuge) this.gruppe.add(this.fahrzeuge);
		const kfg = { mauer: true, oben: 1e4, top: 1e4 };
		if (this.kampagne) for (const [cx, cz, l, br] of MIETEN) this.sperren.kasten(cx, cz, l / 2 - 1, br / 2 - 1, 0, kfg);
		// Schlammspuren (nur Kampagne): Erde von den Rädern entlang der Zufahrt und vor den Mieten
		const sl = new Sam(this.S);
		for (const L of this.linien || []) { const P = L.filter(p => this.imKasten(p[0], p[1], 5)).map(p => [p[0], hy(p[0], p[1]) + 0.1, p[1]]); if (P.length > 1) sl.band('spur', P, [[-2.7, 0], [2.7, 0]], 0x7a5a38, false, 5); }   // Erde von den Reifen entlang der Zufahrt (weiche Doppelspur)
		for (const [cx, cz, l, br] of MIETEN) for (let i = 0; i < 7; i++) for (const [x, z, w, d] of [[cx + (i - 3) * l / 7, cz + br / 2 + 3 + (i % 2), 11, 7], [cx + (i - 3) * l / 7 + 3, cz - br / 2 - 3, 9, 6]]) { const a = 0.15 * i, c = Math.cos(a), sn = Math.sin(a), q = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => { const X = x + (c * u - sn * v) / 2, Z = z + (sn * u + c * v) / 2; return [X, hy(X, Z) + 0.1, Z]; }); sl.vier('spur', q[0], q[3], q[2], q[1], [0, 0], [0, 1], [1, 1], [1, 0], 0x7a5a38); }
		this.schlamm = sl.gruppe('zf-schlamm', false, true); this.schlamm.visible = false;
	}
	lastwagenBauen(hy) {
		this.lastwagen = [];
		const roads = this.d.strassen.filter(s => s.name === 'Zur Zuckerfabrik'); if (!roads.length) return;
		const pfad = []; for (const r of roads) for (const p of r.p) pfad.push(p);
		const ein = [-11435, -6460]; pfad.sort((a, b) => Math.hypot(a[0] - ein[0], a[1] - ein[1]) - Math.hypot(b[0] - ein[0], b[1] - ein[1]));
		const dicht = []; for (let i = 0; i + 1 < pfad.length; i++) { const a = pfad[i], b = pfad[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 4)); for (let k = 0; k < n; k++) dicht.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
		dicht.push(pfad[pfad.length - 1]); this.strecke = dicht; this.streckeL = dicht.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - dicht[i - 1][0], p[1] - dicht[i - 1][1]) : 0), 0);
		// Rübenzug (zuckerfabrik_fahrzeuge.js): ein Modell, sechs Instanzen (Zugmaschine mit Fahrgestell + Kippmulde mit Ladung, Drehpunkt hinten); wenige Zeichenaufrufe
		const N = this.klein ? 3 : 4, farben = [0x2f5f9a, 0xc4a02a, 0x8a2a24, 0x3b7a43, 0x6a6e72, 0xe8e8e4], m = lkwBauen(this.S, this.klein, 5), zt = samTeile(m.zug, 'zf-lkw'), kt = samTeile(m.kipp, 'zf-lkw-kipp'), lt = samTeile(m.last, 'zf-lkw-last');
		this.lkwG = new THREE.Group(); this.lkwG.name = 'zf-lkw'; this.lkwZug = []; this.lkwKipp = []; this.lkwLast = []; this.lkwDreh = m.dreh;
		const mach = (t, liste, farbeFn) => { const im = new THREE.InstancedMesh(t.geo, t.mat, N); im.name = t.name; im.frustumCulled = false; im.castShadow = !t.mat.transparent; im.receiveShadow = true; for (let i = 0; i < N; i++) { im.setMatrixAt(i, new THREE.Matrix4()); if (t.mat === this.S.farbe && liste !== this.lkwLast) im.setColorAt(i, new THREE.Color(farbeFn(i))); } this.lkwG.add(im); liste.push(im); };
		for (const t of zt) mach(t, this.lkwZug, i => farben[i % farben.length]); for (const t of kt) mach(t, this.lkwKipp, i => [0xe4e4e0, 0xd4d6d6, 0xc8ccd0][i % 3]); for (const t of lt) mach(t, this.lkwLast, () => 0xffffff);
		this.lkwG.visible = false; this.gruppe.add(this.lkwG);
		for (let k = 0; k < N; k++) this.lastwagen.push({ t: k / N, v: 5.5 + (k % 3) * 0.6, pause: 0, kipp: 0, x: 0, z: 0, ry: 0, nick: 0, y: 0, voll: true });
	}
	fahren(dt) {
		const P = this.strecke, L = this.streckeL; if (!P) return;
		for (const w of this.lastwagen) {
			if (w.pause > 0) { w.pause -= dt; const t = 9 - w.pause; w.kipp = t < 3 ? t / 3 : t < 6 ? 1 : Math.max(0, 1 - (t - 6) / 3); w.voll = w.kipp < 0.75; if (w.pause > 0) { this.lkwSetzen(); continue; } }
			const t0 = w.t; w.t = (w.t + dt * w.v / (L * 2)) % 1; if (t0 < 0.5 && w.t >= 0.5) { w.pause = 9; w.t = 0.5; }
			if (w.t < 0.01) w.voll = true;
			const s = (w.t < 0.5 ? w.t * 2 : 2 - w.t * 2) * L, rueck = w.t >= 0.5; let acc = 0, i = 0;
			for (; i + 1 < P.length; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); if (acc + l >= s) break; acc += l; }
			const a = P[Math.min(i, P.length - 2)], b = P[Math.min(i + 1, P.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (s - acc) / l, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u;
			const dx = (b[0] - a[0]) / l * (rueck ? -1 : 1), dz = (b[1] - a[1]) / l * (rueck ? -1 : 1), qx = -dz * 1.6, qz = dx * 1.6;
			w.x = x + qx; w.z = z + qz; w.ry = Math.atan2(-dz, dx); w.y = this.hy(w.x, w.z); w.nick = Math.atan2(this.hy(w.x + dx * 4, w.z + dz * 4) - this.hy(w.x - dx * 6, w.z - dz * 6), 10);
		}
		this.lkwSetzen();
	}
	// Kollision (Runde 4): Die Züge laufen nach der Uhr und können nicht anhalten. Gerät eine Figur in den Umriss eines Zuges, wird sie sanft (bis 9 m/s) zur nächsten Seite geschoben,
	// bis sie 0,5 m frei steht – nie eingeklemmt, nie plötzlicher Sprung. Jeder Spieler schiebt nur sich selbst; die Züge sind bei allen gleich (Uhrzeit).
	lkwSchieben(dt) {
		const ich = this.T?.api?.ich, p = ich?.pos; if (!p || !this.lastwagen) return;
		for (const w of this.lastwagen) {
			const dx = p.x - w.x, dz = p.z - w.z, c = Math.cos(w.ry), s = Math.sin(w.ry), u = dx * c - dz * s, v = dx * s + dz * c;   // u = längs (vorn +), v = quer
			if (u < -11.4 || u > 5.0 || Math.abs(v) > 1.9 || p.y > w.y + 4.4) continue;
			const sg = v >= 0 ? 1 : -1, need = 1.9 - Math.abs(v), st = Math.min(need, 9 * dt + 0.01); p.x += s * sg * st; p.z += c * sg * st;
		}
	}
	// Matrizen der Rübenzug-Instanzen (aus der Uhr/Strecke berechnet → für alle gleich): Zug = Ort + Gieren + Nicken; Mulde = Drehpunkt hinten, Kippwinkel
	lkwSetzen() {
		const M = this.mLkw ||= new THREE.Matrix4(), M2 = this.mLkw2 ||= new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), dr = this.lkwDreh;
		this.lastwagen.forEach((w, i) => {
			e.set(0, w.ry, w.nick, 'YXZ'); q.setFromEuler(e); M.compose(v.set(w.x, w.y, w.z), q, one);
			for (const im of this.lkwZug) { im.setMatrixAt(i, M); im.instanceMatrix.needsUpdate = true; }
			const k = new THREE.Matrix4().makeTranslation(dr[0], dr[1], dr[2]).multiply(new THREE.Matrix4().makeRotationZ(w.kipp * 0.62));
			M2.copy(M).multiply(k); const weg = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001), M3 = M2.clone().multiply(weg);
			for (const im of this.lkwKipp) { im.setMatrixAt(i, M2); im.instanceMatrix.needsUpdate = true; }
			for (const im of this.lkwLast) { im.setMatrixAt(i, w.voll ? M2 : M3); im.instanceMatrix.needsUpdate = true; }
		});
	}
	// ---------- Werksrundgang: sechs Infotafeln (Rübe → Zucker). Tafeln sind für alle gleich (feste Weltobjekte); der Text erscheint von selbst, wenn man in der Nähe ist (ohne Tasten, mit Touch/Controller lesbar) ----------
	rundgangBauen(hy) {
		this.stationen = [
			{ x: -11626, z: -5845, t: 'Werksrundgang · Start am Haupttor', k: 'Von der Rübe zum Zucker', text: 'Willkommen in der Zuckerfabrik Schladen (im Spiel „Nordsüß“). In der Kampagne von Anfang September bis Januar/Februar laufen hier Tag und Nacht Rübenlaster, Dampf und Maschinen. Sechs Tafeln folgen dem Weg der Rübe: von der Annahme im Norden bis zu den Zuckersilos im Osten. Vorsicht: Lastzüge fahren nach festem Takt auf der Zufahrt.' },
			{ x: -11590, z: -6250, t: 'Station 1 · Rübenannahme', k: 'Rüben kommen an', text: 'Zuckerrüben enthalten rund 17 % Zucker. Laster und Traktoren fahren über die Waage, danach werden die Rüben abgeladen oder mit Wasser in die Anlage gespült. Das Werk Schladen verarbeitet rund 10.500 Tonnen Rüben am Tag, in der Kampagne von Anfang September bis Januar/Februar.' },
			{ x: -11615, z: -6095, t: 'Station 2 · Wäsche und Schnitzel', k: 'Waschen und Schneiden', text: 'Steine, Blätter und Erde werden abgewaschen. Danach zerschneiden Messer die Rüben zu fingerdünnen Streifen, den Schnitzeln. So kann das Wasser später möglichst viel Zucker herauslösen.' },
			{ x: -11672, z: -5955, t: 'Station 3 · Extraktionsturm', k: 'Zucker herauslösen', text: 'Im Turm fließen die Schnitzel von oben nach unten, heißes Wasser (etwa 70 °C) von unten nach oben. So wandert der Zucker ins Wasser: der Rohsaft. Der neue Turm (2026) ist 39 m hoch, 12 m breit und fasst 2.100 m³. Die ausgelaugten Schnitzel werden gepresst und als Tierfutter verwendet.' },
			{ x: -11588, z: -5885, t: 'Station 4 · Kalkofen und Saftreinigung', k: 'Saft reinigen', text: 'Der Kalkofen brennt Kalkstein zu Branntkalk und Kohlendioxid. Kalkmilch und CO₂ binden im Rohsaft die Nichtzucker-Stoffe, sie fallen als Schlamm aus. Daraus entsteht Carbokalk, ein Dünger für Felder.' },
			{ x: -11545, z: -5935, t: 'Station 5 · Eindampfen und Kristallisieren', k: 'Sirup und Kristalle', text: 'Verdampfer entziehen dem dünnen Saft Wasser, es bleibt Dicksaft (etwa zwei Drittel Zucker). Im Vakuum wachsen daraus Zuckerkristalle, Zentrifugen schleudern sie vom Restsirup (Melasse) ab. Dampfwolken über dem Werk sind meist reiner Wasserdampf.' },
			{ x: -11447, z: -6040, t: 'Station 6 · Zuckersilos und Schornstein', k: 'Lagern und Verladen', text: 'Der getrocknete, gekühlte Zucker lagert in den beiden Silos (je rund 37 m breit und 53 m hoch). Aus etwa 7 kg Rüben wird 1 kg Zucker. Der Backsteinschornstein (rund 80 m) leitet die Abgase der Dampfkessel ab.' }];
		for (const [i, st] of this.stationen.entries()) {
			const y = hy(st.x, st.z), c = this.S;
			this.tafel(st.x, y + 2.3, st.z, 0, 3.4, 1.6, [[st.t.split(' · ')[0], 38], [st.k, 50], ['(näher kommen zum Lesen)', 24]], { grund: '#1f4f86', schrift: '#f4f1e8', rand: '#e3b92b', breite: 640, hoehe: 300 });
			for (const sx of [-1.5, 1.5]) this.tafelSam.kiste('stahlDunkel', st.x + sx, y, st.z, 0.16, 2.3, 0.16);
		}
	}
	tafel(x, y, z, ry, w, h, zeilen, o) { (this.tafelListe ||= []).push({ x, y, z, ry, w, h, zeilen, o }); (this.tafelSam ||= new Sam(this.S)).box('stahlDunkel', x, y, z - 0.03 * Math.cos(ry), w + 0.06, h + 0.06, 0.04, ry); }
	// alle Tafeln: Schriftbilder in EINEN Atlas (ein Zeichenaufruf), Rahmen und Pfosten in einem Sammelgitter
	tafelnFertig() {
		const L = this.tafelListe || [], T = this.tafelGruppe, AW = 2048; let px = 0, py = 0, rh = 0; const plan = [];
		for (const t of L) { const tx = schildTextur(t.zeilen, t.o), c = tx.image; if (px + c.width > AW) { px = 0; py += rh; rh = 0; } plan.push([t, c, px, py]); px += c.width; rh = Math.max(rh, c.height); }
		const AH = Math.max(64, py + rh), atlas = document.createElement('canvas'); atlas.width = AW; atlas.height = AH; const x = atlas.getContext('2d'); for (const [, c, ax, ay] of plan) x.drawImage(c, ax, ay);
		const tex = new THREE.CanvasTexture(atlas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = this.klein ? 2 : 8; const pos = [], uv = [], idx = []; let n = 0;
		for (const [t, c, ax, ay] of plan) {
			const u0 = ax / AW, u1 = (ax + c.width) / AW, v0 = 1 - (ay + c.height) / AH, v1 = 1 - ay / AH, co = Math.cos(t.ry), si = Math.sin(t.ry);
			for (const [qx, qy, u, v] of [[-t.w / 2, -t.h / 2, u0, v0], [t.w / 2, -t.h / 2, u1, v0], [t.w / 2, t.h / 2, u1, v1], [-t.w / 2, t.h / 2, u0, v1]]) { pos.push(t.x + qx * co, t.y + qy, t.z - qx * si); uv.push(u, v); }
			idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
		}
		if (n) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 })); m.name = 'zf-tafel-bilder'; T.add(m); }
		if (this.tafelSam) { vereinfache(this.tafelSam, this.S); T.add(this.tafelSam.gruppe('zf-tafel-rahmen')); }
	}
	rundgangAnzeige(kam) {
		if (!this.stationen) return; let best = null, bd = 9;
		for (const st of this.stationen) { const d = Math.hypot(kam.x - st.x, kam.z - st.z); if (d < bd) { bd = d; best = st; } }
		if (typeof document === 'undefined') return;
		if (!this.panel) {
			const p = this.panel = document.createElement('div'); p.id = 'zf-info'; p.style.cssText = 'position:fixed;left:50%;bottom:14%;transform:translateX(-50%);max-width:min(92vw,720px);padding:14px 18px;background:rgba(18,30,52,.86);color:#f4f1e8;font:16px/1.35 system-ui,Arial,sans-serif;border-radius:12px;border:2px solid #e3b92b;z-index:30;pointer-events:none;display:none';
			p.innerHTML = '<b style="display:block;font-size:19px;margin-bottom:6px"></b><span></span>'; document.body.appendChild(p);
		}
		if (best?.t !== this.panelTitel) { this.panelTitel = best?.t; if (best) { this.panel.firstChild.textContent = best.t; this.panel.lastChild.textContent = best.text; } this.panel.style.display = best ? 'block' : 'none'; }
	}
}
