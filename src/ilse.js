// Die Ilse (26.12.2026, Wunsch: „mit einem Gummireifen auf die Ilse setzen und dann einfach überall über die Städte und Dörfer vorbeischwimmen“).
// Ein durchgehender Fluss von oben am Brocken durch das Ilsetal (Ilsefälle) über Ilsenburg, Veckenstedt, Wasserleben, Berßel, Osterwieck, Hoppenstedt und Hornburg bis kurz vor die Oker
// (44,4 km, 881 → 83 m; daten/ilse/ilse.json aus werkzeug/ilse_erzeuge.py, verlängert 01.01.2027 mit werkzeug/ilse_verlaengern.py).
// Ilse (Welt): gräbt beim Laden der Kachel das Bett ins Höhenraster, räumt Hindernisse aus dem Wasser und zeichnet das fließende Wasser. Brücken: welt_bruecken.js (fl = 1).
// Reifen (Spiel): Teil der Talwiese-Steuerung. E am Ufer = Reifen aufs Wasser; die Strömung trägt, W paddeln, S bremsen, A/D seitlich, Shift schnelle Strömung, E ans Ufer.
// Mehrspieler: tw.ir = [Drehung] beim Treiben, die Lage steht in der Figur; jeder Mitspieler sieht Reifen und Haltung.
import { NASS_LAGE } from './wetter.js';
import * as THREE from 'three';
import * as P from './talwiese/pose.js';
import { B as BEL } from './fahrzeuge/untergrund.js';

const K = 250, N = 101, SCH = 2.5, TIEF = 0.55, ZELL = 32;
function geo(pos, nor, col, uv, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; }
const zk = (a, b) => (a + 4096) * 8192 + (b + 4096), klemme = (v, a, b) => Math.max(a, Math.min(b, v));

export class Ilse {
	constructor(welt) { this.welt = welt; this.bereit = false; this.zellen = new Map(); this.stoff = null; }
	async lade() {
		let d; try { const a = await fetch('daten/ilse/ilse.json'); if (!a.ok) return; d = await a.json(); } catch (e) { console.warn('Ilse', e); return; }
		const n = this.n = d.y.length; this.d = d; this.x = new Float32Array(n); this.z = new Float32Array(n); this.y = Float32Array.from(d.y); this.b = Float32Array.from(d.b); this.nx = new Float32Array(n); this.nz = new Float32Array(n); this.s = new Float32Array(n); this.gef = new Float32Array(n);
		for (let i = 0; i < n; i++) { this.x[i] = d.p[2 * i]; this.z[i] = d.p[2 * i + 1]; }
		for (let i = 0; i < n; i++) {
			const a = Math.max(0, i - 1), c = Math.min(n - 1, i + 1), dx = this.x[c] - this.x[a], dz = this.z[c] - this.z[a], l = Math.hypot(dx, dz) || 1; this.nx[i] = -dz / l; this.nz[i] = dx / l; // n = rechts in Fließrichtung
			if (i) this.s[i] = this.s[i - 1] + Math.hypot(this.x[i] - this.x[i - 1], this.z[i] - this.z[i - 1]);
		}
		for (let i = 0; i < n; i++) { const a = Math.max(0, i - 3), c = Math.min(n - 1, i + 3); this.gef[i] = Math.max(0, (this.y[a] - this.y[c]) / (this.s[c] - this.s[a])); }
		for (let i = 0; i < n - 1; i++) { const k = zk(Math.floor(this.x[i] / ZELL), Math.floor(this.z[i] / ZELL)); let l = this.zellen.get(k); if (!l) this.zellen.set(k, l = []); l.push(i); }
		this.hausWeg = new Set(d.haus_weg); this.rohr = d.rohr; this.orte = d.orte; this.damm = d.damm || {}; this.bereit = true;
	}
	imRohr(i) { return i >= this.rohr[0] && i <= this.rohr[1]; }
	// nächste Stelle der Mittellinie: { i, f, ab, o (seitlich, + = rechts), y, b } oder null
	naechste(x, z, rand = 12) {
		const cx = Math.floor(x / ZELL), cz = Math.floor(z / ZELL); let best = null;
		for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
			const l = this.zellen.get(zk(cx + a, cz + c)); if (!l) continue;
			for (const i of l) {
				const dx = this.x[i + 1] - this.x[i], dz = this.z[i + 1] - this.z[i], f = klemme(((x - this.x[i]) * dx + (z - this.z[i]) * dz) / (dx * dx + dz * dz || 1), 0, 1), qx = x - this.x[i] - dx * f, qz = z - this.z[i] - dz * f, ab = Math.hypot(qx, qz);
				if (ab < rand && (!best || ab < best.ab)) best = { i, f, ab, qx, qz };
			}
		}
		if (best) { const { i, f } = best; best.o = best.qx * this.nx[i] + best.qz * this.nz[i]; best.y = this.y[i] + (this.y[i + 1] - this.y[i]) * f; best.b = this.b[i] + (this.b[i + 1] - this.b[i]) * f; }
		return best;
	}
	nass(x, z, r) { if (!this.bereit) return false; const q = this.naechste(x, z, 9); return !!q && !this.imRohr(q.i) && q.ab < q.b / 2 + r; } // im offenen Fluss (plus Rand r)
	ort(s, o = 0) { // Punktnummer (mit Nachkomma) + seitlicher Versatz → Lage und Fließrichtung
		const i = klemme(Math.floor(s), 0, this.n - 2), f = klemme(s - i, 0, 1), m = (A) => A[i] + (A[i + 1] - A[i]) * f, nx = m(this.nx), nz = m(this.nz), l = Math.hypot(nx, nz) || 1;
		return { x: m(this.x) + nx / l * o, z: m(this.z) + nz / l * o, y: m(this.y), b: m(this.b), nx: nx / l, nz: nz / l, r: Math.atan2(nz / l, -nx / l), gef: m(this.gef) };
	}

	// Die Kacheln zeichnen die Ilse nach OSM, die Strecke liegt in der tiefsten Rinne (bis 12 m daneben): Stücke, die nah und parallel laufen, fallen weg, Zuflüsse bleiben (01.01.2027)
	ohneDoppel(g) {
		const [a, c] = this.d.teile || [0, this.n], n = g.p.length / 2, weg = new Uint8Array(n); let m = 0;
		for (let k = 0; k < n; k++) {
			const q = this.naechste(g.p[2 * k], g.p[2 * k + 1], 14); if (!q || (q.i >= a && q.i < c)) continue;
			const e = Math.max(0, k - 1), f = Math.min(n - 1, k + 1), dx = g.p[2 * f] - g.p[2 * e], dz = g.p[2 * f + 1] - g.p[2 * e + 1], l = Math.hypot(dx, dz) || 1;
			if (q.ab < q.b / 2 + 0.5 || Math.abs(dx * this.nz[q.i] - dz * this.nx[q.i]) / l > 0.6) { weg[k] = 1; m++; }
		}
		if (!m) return [g];
		const aus = []; let k = 0;
		while (k < n) { if (weg[k]) { k++; continue; } let e = k; while (e < n && !weg[e]) e++; if (e - k >= 3) { const s = Math.max(0, k - 1), t = { ...g }; for (const f in g) if (Array.isArray(g[f])) { const je = g[f].length / n; if (Number.isInteger(je)) t[f] = g[f].slice(s * je, e * je); } aus.push(t); } k = e; }
		return aus;
	}

	// ---------- Kachel laden: Bett graben, Wasser frei räumen (vor dem Bau, nach Brücken/Autobahn/Freibädern) ----------
	kachelDaten(t, d) {
		if (!this.bereit || !t.h) return;
		const x0 = t.i * K, z0 = t.j * K, rand = 14; let da = false;
		for (let i = 0; i < this.n && !da; i++) da = this.x[i] > x0 - rand && this.x[i] < x0 + K + rand && this.z[i] > z0 - rand && this.z[i] < z0 + K + rand;
		if (!da) return; t.fluss = true;
		// Rasterpunkte im Bett tiefer als der Wasserspiegel, das Ufer daneben mindestens 12 cm darüber. Über dem Tunnel bleibt die begehbare Höhe (t.h),
		// nur das gezeichnete Gelände (t.hBild) bekommt den Graben; der Deckel darüber hat genau die alten Höhen (baueTunnel).
		const h = t.h; let hb = null;
		const nahW = []; for (const w of d.wege || []) if (w.p && !w.tun) for (let k = 0; k < w.p.length - 2; k += 2) if (this.naechste((w.p[k] + w.p[k + 2]) / 2, (w.p[k + 1] + w.p[k + 3]) / 2, 24) || this.naechste(w.p[k], w.p[k + 1], 24) || this.naechste(w.p[k + 2], w.p[k + 3], 24)) nahW.push([w.p[k], w.p[k + 1], w.p[k + 2], w.p[k + 3], w.b / 2 + 2]);
		const amWeg = (x, z) => nahW.some(([ax, az, bx, bz, r]) => { const dx = bx - ax, dz = bz - az, f = klemme(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - ax - dx * f, z - az - dz * f) < r; }); // Wege am Ufer behalten ihre Höhe
		for (let c = 0; c < N; c++) for (let a = 0; a < N; a++) {
			const q = this.naechste(x0 + a * SCH, z0 + c * SCH, 9); if (!q) continue; const e = q.ab - q.b / 2, o = c * N + a;
			if (this.imRohr(q.i)) { if (e < 3) { hb ||= h.slice(); hb[o] = Math.round((q.y - TIEF) * 100); } continue; }
			if (e > 0.5 && e < 4.6 && amWeg(x0 + a * SCH, z0 + c * SCH)) continue;
			if (e < 2) h[o] = Math.min(h[o], Math.round((q.y - TIEF + Math.max(0, e - 0.4) * 0.35) * 100));
			if (e >= 2 && e < 4.6) h[o] = Math.max(h[o], Math.round((q.y + 0.12) * 100));
		}
		if (hb) { for (let o = 0; o < N * N; o++) { const q = this.naechste(x0 + (o % N) * SCH, z0 + Math.floor(o / N) * SCH, 9); if (!(q && this.imRohr(q.i) && q.ab - q.b / 2 < 3)) hb[o] = h[o]; } t.hBild = hb; }
		const nass = (x, z, r) => this.nass(x, z, r);
		const sieb = (liste, breite, r) => { if (!liste?.length || typeof liste[0] !== 'number') return liste; const neu = []; for (let n = 0; n < liste.length; n += breite) if (!nass(x0 + liste[n] / 10, z0 + liste[n + 1] / 10, r)) for (let k = 0; k < breite; k++) neu.push(liste[n + k]); return neu; };
		d.baeume = sieb(d.baeume, 5, 0.9); d.buesche = sieb(d.buesche, 3, 1.3); d.autos = sieb(d.autos, 7, 2);
		if (d.sitze?.length) d.sitze = d.sitze.filter(s => !nass(s[0], s[1], 0.8));
		if (d.laternen?.length) { d.laternen = d.laternen.filter(p => !nass(p[0], p[2], 0.6)); t.laternen = d.laternen; }
		if (d.zaeune?.length) d.zaeune = d.zaeune.flatMap(zn => { // Mauern und Zäune enden am Ufer
			if (!zn.p.some((_, k) => k % 2 === 0 && this.naechste(zn.p[k], zn.p[k + 1], 30))) return [zn];
			const aus = []; let lauf = [], weg = false; const ab = () => { if (lauf.length > 2) aus.push({ ...zn, p: lauf }); lauf = []; };
			for (let k = 0; k < zn.p.length - 2; k += 2) { const ax = zn.p[k], az = zn.p[k + 1], dx = zn.p[k + 2] - ax, dz = zn.p[k + 3] - az, m = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.4)); for (let q = k ? 1 : 0; q <= m; q++) { const x = ax + dx * q / m, z = az + dz * q / m; if (nass(x, z, 0.5)) { weg = true; if (lauf.length) ab(); } else { if (q > 1 && q < m && lauf.length > 2) lauf.splice(-2); lauf.push(x, z); } } }
			ab(); return weg ? aus : [zn];
		});
		if (d.haeuser?.length) d.haeuser = d.haeuser.filter(e => !this.hausWeg.has(e.id));
		if (d.wasser?.length) d.wasser = d.wasser.flatMap(g => this.ohneDoppel(g)); // neue Abschnitte: gezeichneter Bach neben der Strecke
		if (d.wasser?.length) d.wasser = d.wasser.filter(g => { if (!(g.b >= 4)) return true; let n = 0; for (let i = 0; i < g.p.length; i += 2) if (nass(g.p[i], g.p[i + 1], 4)) n++; return n < g.p.length / 4; }); // die alten Ilse-Stücke
		if (t.fest) { const v = t.grasV || [0, 0]; for (let c = 0; c < 125; c++) for (let a = 0; a < 125; a++) { const o = c * 125 + a; if (((t.fest[o >> 3] >> (7 - (o & 7))) & 1) && nass(x0 + v[0] + a * 2 + 1, z0 + v[1] + c * 2 + 1, 4.5)) t.fest[o >> 3] &= ~(1 << (7 - (o & 7))); } } // Böschung ist kein Asphalt
		if (t.gras) { const v = t.grasV || [0, 0]; for (let c = 0; c < 125; c++) for (let a = 0; a < 125; a++) if (t.gras[c * 125 + a] && nass(x0 + v[0] + a * 2 + 1, z0 + v[1] + c * 2 + 1, 0.8)) t.gras[c * 125 + a] = 0; }
	}

	// ---------- Wasser zeichnen ----------
	material() {
		if (this.stoff) return this.stoff;
		const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 256); let sd = 4711; const zu = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
		for (let k = 0; k < 150; k++) { const x = zu() * 128, y = zu() * 256, l = 14 + zu() * 60, br = 1 + zu() * 3.5; g.fillStyle = `rgba(255,255,255,${0.15 + zu() * 0.4})`; for (const oy of [-256, 0, 256]) for (const ox of [-128, 0, 128]) { g.beginPath(); g.ellipse(x + ox, y + oy, br, l / 2, 0, 0, 6.3); g.fill(); } } // Strömungsschlieren, nahtlos
		const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4;
		const W = this.welt.S.wasser, zeit = this.zeit = { value: 0 }, licht = { value: 1 };
		const m = this.stoff = new THREE.MeshStandardMaterial({ color: 0x33463a, roughness: 0.2, metalness: 0, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, envMap: W?.envMap || null, envMapIntensity: 0.05,
			blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }); // Farbe wie gewohnt; der Alphakanal bleibt fast 0 = spiegelt auf Ultra (nachbild.js)
		m.userData.geteilt = true; m.userData.keinSchnee = true; m.name = 'ilse';
		m.onBeforeCompile = sh => {
			sh.uniforms.uZeit = zeit; sh.uniforms.uSchlier = { value: tex }; sh.uniforms.uLicht = licht;
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fluss; varying vec2 vFluss;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFluss = fluss;');
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFluss; uniform float uZeit; uniform sampler2D uSchlier;')
				.replace('#include <color_fragment>', `
				float schaum = vColor.r, ferne = 1.0 - smoothstep(60.0, 220.0, length(vViewPosition));
				float s1 = texture2D(uSchlier, vec2(vFluss.x * 0.36, vFluss.y * 0.15 - uZeit * 0.30)).r, s2 = texture2D(uSchlier, vec2(vFluss.x * 0.55 + 0.4, vFluss.y * 0.22 - uZeit * 0.52)).r;
				float welle = s1 * 0.6 + s2 * 0.6, w = smoothstep(0.78 - schaum * 0.42, 1.12 - schaum * 0.42, welle) * (0.07 + schaum * 0.68) * ferne;
				float rand = smoothstep(0.55, 1.0, vColor.g);
				// klares, flaches Bachwasser: von oben sieht man das braune Kiesbett, flach geschaut spiegelt es (26.12.2026, vorher blau)
				float steil = clamp(abs(dot(normalize(vViewPosition), normalize(vNormal))), 0.0, 1.0), kies = texture2D(uSchlier, vFluss * vec2(1.7, 1.1)).r;
				diffuseColor.rgb = mix(vec3(0.07, 0.085, 0.06), mix(vec3(0.085, 0.075, 0.042), vec3(0.2, 0.17, 0.105), kies), smoothstep(0.08, 0.6, steil));
				diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(0.12, 0.11, 0.07), rand * 0.6), vec3(0.62, 0.68, 0.66), w * 0.8);
				diffuseColor.rgb *= 0.82 + welle * 0.4 * ferne; diffuseColor.a = mix(diffuseColor.a, 0.55, rand * (1.0 - w));`)
				.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
				normal = normalize(normal + (vec3(s1 - 0.35, 0.0, s2 - 0.35)) * 0.10 * ferne);`);
		};
		m.customProgramCacheKey = () => 'ilse-2';
		return m;
	}
	baueKachel(t) {
		if (!this.bereit) return;
		const x0 = t.i * K, z0 = t.j * K, pos = [], nor = [], col = [], flu = [], idx = []; let letzt = -2;
		const Q = [-1, -0.45, 0.45, 1];
		const reihe = i => { const hb = this.b[i] / 2 + 0.75, sch = klemme((this.gef[i] - 0.009) * 16, 0, 0.85); for (const q of Q) { pos.push(this.x[i] + this.nx[i] * q * hb, this.y[i], this.z[i] + this.nz[i] * q * hb); nor.push(0, 1, 0); col.push(sch, Math.abs(q) > 0.9 ? 1 : 0, 0); flu.push(q * hb, this.s[i]); } };
		for (let i = 0; i < this.n - 1; i++) {
			const mx = (this.x[i] + this.x[i + 1]) / 2, mz = (this.z[i] + this.z[i + 1]) / 2; if (mx < x0 || mx >= x0 + K || mz < z0 || mz >= z0 + K) continue;
			if (letzt !== i - 1) reihe(i); reihe(i + 1); letzt = i; const o = pos.length / 3 - 8;
			for (let k = 0; k < 3; k++) idx.push(o + k, o + k + 1, o + k + 4, o + k + 1, o + k + 5, o + k + 4);
		}
		if (!idx.length) return;
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('fluss', new THREE.Float32BufferAttribute(flu, 2)); g.setIndex(idx);
		const m = new THREE.Mesh(g, this.material()); m.name = 'ilse-wasser'; m.receiveShadow = true;
		m.onBeforeRender = (r, s, k, geo, mat) => { mat.blending = NASS_LAGE.alpha.value ? THREE.CustomBlending : THREE.NormalBlending; }; // Alpha als Spiegelstärke nur auf Ultra; direkt auf dem Bildschirm würde das Wasser sonst durchsichtig
		 m.renderOrder = 2; t.gruppe.add(m);
		this.baueUfer(t, x0, z0); if (t.hBild) this.baueTunnel(t, x0, z0);
	}
	// Kiesstreifen an beiden Ufern: verdeckt die Treppchen, wo das 2,5-m-Gelände das Wasser schneidet. Folgt dem Gelände (Reihe alle 2 m) und läuft nach außen weich aus;
	// auf Wegen ist er durchsichtig (01.01.2027, vorher gezackte Dreiecke an steilen Böschungen)
	baueUfer(t, x0, z0) {
		const w = this.welt, S = w.S, pos = [], nor = [], col = [], uv = [], idx = [], R = [-0.7, 0.3, 0.95, 1.8, 2.7, 3.7, 4.8], DK = [1, 1, 1, 1, 0.9, 0.5, 0], n = R.length; let letzt = -2, steil = 0;
		const boden = (x, z) => { const fx = x / SCH, fz = z / SCH, ax = Math.floor(fx) * SCH, az = Math.floor(fz) * SCH, e = 0.02, a = w.hoehe(ax + e, az + e), b = w.hoehe(ax + SCH - e, az + e), c = w.hoehe(ax + e, az + SCH - e), d = w.hoehe(ax + SCH - e, az + SCH - e); steil = Math.max(Math.abs(a - d), Math.abs(b - c)) / 3.5; return w.hoehe(x, z) + Math.abs(a + d - b - c) * 0.25; }; // höchstens so weit liegt das Dreieck über der glatten Höhe
		const weg = (x, z) => { const cx = Math.floor((x - x0) / 1.25), cz = Math.floor((z - z0) / 1.25), B = cx >= 0 && cz >= 0 && cx < 201 && cz < 201 && t.fgB ? t.fgB[cz * 201 + cx] : 0; return B > 0 && B < 7; };
		const reihe = s => { const l = this.ort(s), i = Math.round(s * 2), sm = this.s[Math.floor(s)] + (s % 1) * ((this.s[Math.floor(s) + 1] ?? this.s[Math.floor(s)]) - this.s[Math.floor(s)]); for (const sg of [-1, 1]) R.forEach((e, k) => {
			const o = sg * (l.b / 2 + e), x = l.x + l.nx * o, z = l.z + l.nz * o, y = l.y, v = 0.62 + 0.3 * ((i * 7 + k * 5) % 9) / 9 - (k < 3 ? 0.22 : 0), g = boden(x, z), frei = k > 3 && steil < 0.4 && weg(x, z); // steil = Böschung, auch wenn das Wegraster dort noch Asphalt meldet
			pos.push(x, k < 4 ? Math.max(y + [-0.5, -0.2, 0.1, 0.16][k], g + 0.04) : g + (frei ? -0.15 : 0.05), z); nor.push(-l.nx * sg * 0.3, 0.95, -l.nz * sg * 0.3); col.push(v * 0.62, v * 0.58, v * 0.46, frei ? 0 : DK[k]); uv.push(e * 0.5, sm * 0.5);
		}); };
		for (let i = 0; i < this.n - 1; i++) {
			const mx = (this.x[i] + this.x[i + 1]) / 2, mz = (this.z[i] + this.z[i + 1]) / 2; if (mx < x0 || mx >= x0 + K || mz < z0 || mz >= z0 + K || this.imRohr(i) || this.imRohr(i + 1)) continue;
			if (letzt !== i - 1) reihe(i); letzt = i;
			for (const h of [0.5, 1]) { reihe(Math.min(i + h, this.n - 1.001)); const o = pos.length / 3 - 4 * n; for (const q of [0, n]) for (let k = 0; k < n - 1; k++) { const a = o + q + k, c = a + 2 * n; if (q) idx.push(a, a + 1, c, a + 1, c + 1, c); else idx.push(a, c, a + 1, a + 1, c, c + 1); } }
		}
		if (!idx.length) return; const g = geo(pos, nor, null, uv, idx); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.computeVertexNormals(); { const N = g.attributes.normal; for (let k = 0; k < N.count; k++) if (N.getY(k) < 0) N.setXYZ(k, -N.getX(k), -N.getY(k), -N.getZ(k)); }
		this.uferStoff ||= Object.assign(new THREE.MeshStandardMaterial({ map: S.schotter?.map || null, vertexColors: true, transparent: true, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), { name: 'ilse-ufer' }); this.uferStoff.userData.geteilt = true;
		const m = new THREE.Mesh(g, this.uferStoff); m.receiveShadow = true; m.renderOrder = 1; m.name = 'ilse-ufer'; t.gruppe.add(m);
	}
	// Tunnel unter dem Werksgelände Ilsenburg: Deckel in alter Geländeform, Röhre mit Lampen, Portale aus Bruchstein
	baueTunnel(t, x0, z0) {
		const h = t.h, hb = t.hBild, pos = [], nor = [], uv = [], idx = [];
		for (let c = 0; c < N - 1; c++) for (let a = 0; a < N - 1; a++) {
			const E = [[a, c], [a + 1, c], [a, c + 1], [a + 1, c + 1]]; if (!E.some(([p, q]) => hb[q * N + p] !== h[q * N + p])) continue;
			if (E.some(([p, q]) => { const l = this.naechste(x0 + p * SCH, z0 + q * SCH, 14); return !l || l.i < this.rohr[0] || l.i > this.rohr[1]; })) continue;
			const o = pos.length / 3; for (const [p, q] of E) { pos.push(x0 + p * SCH, h[q * N + p] / 100 - 0.08, z0 + q * SCH); nor.push(0, 1, 0); uv.push(p / (N - 1), 1 - q / (N - 1)); } idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
		}
		if (idx.length && t.boden) { const m = new THREE.Mesh(geo(pos, nor, null, uv, idx), t.boden.material); m.receiveShadow = m.castShadow = true; m.name = 'ilse-deckel'; t.gruppe.add(m); }
		const M = this.tunnelStoff ||= { wand: new THREE.MeshStandardMaterial({ map: this.welt.S.bruch?.map || null, vertexColors: true, roughness: 1, side: THREE.DoubleSide }), lampe: new THREE.MeshBasicMaterial({ color: 0xffd9a0 }) }; M.wand.userData.geteilt = M.lampe.userData.geteilt = true;
		const P = [], Nn = [], C = [], U = [], I = [], L = []; const ecke = (x, y, z, nx, ny, nz, v, u, w) => { P.push(x, y, z); Nn.push(nx, ny, nz); C.push(v, v * 0.96, v * 0.9); U.push(u, w); return P.length / 3 - 1; };
		const quer = [[-3.3, -0.8], [-3.3, 1.9], [-2.1, 2.9], [2.1, 2.9], [3.3, 1.9], [3.3, -0.8]], dr = (mx, mz) => mx >= x0 && mx < x0 + K && mz >= z0 && mz < z0 + K;
		for (let i = this.rohr[0]; i < this.rohr[1]; i++) {
			if (!dr((this.x[i] + this.x[i + 1]) / 2, (this.z[i] + this.z[i + 1]) / 2)) continue;
			for (let k = 0; k < quer.length - 1; k++) {
				const [o1, y1] = quer[k], [o2, y2] = quer[k + 1], l = Math.hypot(o2 - o1, y2 - y1), no = (y2 - y1) / l * (1), ny = -(o2 - o1) / l;
				const e = (j, o, y) => ecke(this.x[j] + this.nx[j] * o, this.y[j] + y, this.z[j] + this.nz[j] * o, this.nx[j] * no, ny, this.nz[j] * no, i % 4 === 0 || i % 4 === 3 ? 0.62 : 0.4, this.s[j] / 3, (k + (o === o2 && y === y2 ? 1 : 0)) * 0.8);
				const a = e(i, o1, y1), b = e(i, o2, y2), c = e(i + 1, o1, y1), d = e(i + 1, o2, y2); I.push(a, b, c, b, d, c);
			}
			if (i % 4 === 0) L.push([this.x[i], this.y[i] + 2.82, this.z[i], Math.atan2(-this.nz[i], this.nx[i])]);
		}
		for (const [i, sg] of [[this.rohr[0], -1], [this.rohr[1], 1]]) { // Portalwand mit Öffnung, oben der Geländeform nach
			if (!dr(this.x[i], this.z[i])) continue; const tx = this.nz[i] * sg, tz = -this.nx[i] * sg, y = this.y[i];
			const S = [-8, -6.5, -5, -3.3, -2.1, 0, 2.1, 3.3, 5, 6.5, 8], unten = o => { const a = Math.abs(o); return a >= 3.3 ? 1.9 : a <= 2.1 ? 2.9 : 1.9 + (3.3 - a) / 1.2; }, oben = o => { let g = -99; for (const d of [0, 2, 4]) g = Math.max(g, this.welt.hoehe(this.x[i] + this.nx[i] * o - tx * d, this.z[i] + this.nz[i] * o - tz * d)); return Math.max(y + 3.6, g + 0.35); };
			const v = (o, hy, d) => ecke(this.x[i] + this.nx[i] * o + tx * d, hy, this.z[i] + this.nz[i] * o + tz * d, tx, 0, tz, 0.8, o / 3, hy / 3);
			for (let k = 0; k < S.length - 1; k++) { const a = S[k], b = S[k + 1], voll = Math.abs(a + b) / 2 > 3.3, ua = voll ? y - 1.2 : y + unten(a), ub = voll ? y - 1.2 : y + unten(b), oa = oben(a), ob = oben(b); for (const d of [0.12, -0.5]) { const A = v(a, ua, d), B = v(b, ub, d), D = v(b, ob, d), E = v(a, oa, d); I.push(A, B, D, A, D, E); } const A = v(a, oa, 0.12), B = v(b, ob, 0.12), D = v(b, ob, -0.5), E = v(a, oa, -0.5); I.push(A, B, D, A, D, E); }
		}
		if (I.length) { const m = new THREE.Mesh(geo(P, Nn, C, U, I), M.wand); m.receiveShadow = m.castShadow = true; m.name = 'ilse-tunnel'; t.gruppe.add(m); }
		if (L.length) { const m = new THREE.InstancedMesh(this.lampeG ||= new THREE.BoxGeometry(0.9, 0.08, 0.16), M.lampe, L.length), q = new THREE.Object3D(); L.forEach((l, k) => { q.position.set(l[0], l[1], l[2]); q.rotation.y = l[3]; q.updateMatrix(); m.setMatrixAt(k, q.matrix); }); m.name = 'ilse-lampen'; t.gruppe.add(m); }
	}
	imTunnel(x, y, z) { const q = this.naechste(x, z, 5); return !!q && this.imRohr(q.i) && y < q.y + 3.2; }
	update(dt) { if (this.zeit) this.zeit.value = (this.zeit.value + dt) % 1000; }
	strom(s) { const g = this.ort(s).gef; return klemme(1.5 + 3.4 * Math.sqrt(g * 50), 1.6, g > 0.05 ? 8 : 6.5); } // m/s, im Wildwasser oben schneller
}

// ---------- der Gummireifen ----------
let RG = null;
function baueReifen(farbe = 0xffc400) {
	RG ||= { torus: new THREE.TorusGeometry(0.47, 0.19, 12, 28).rotateX(Math.PI / 2), band: new THREE.TorusGeometry(0.47, 0.196, 8, 5, 0.42).rotateX(Math.PI / 2), ventil: new THREE.CylinderGeometry(0.012, 0.012, 0.07, 6).rotateZ(Math.PI / 2).translate(0.27, 0.03, 0), gummi: new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.55 }), metall: new THREE.MeshStandardMaterial({ color: 0xb9a35a, roughness: 0.4, metalness: 0.7 }) };
	const g = new THREE.Group(), f = new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.6 }), r = new THREE.Mesh(RG.torus, RG.gummi); r.castShadow = true; g.add(r, new THREE.Mesh(RG.ventil, RG.metall));
	for (const m of [RG.gummi, RG.metall, f]) m.userData.keinSchnee = true; // der Reifen ist nass, da bleibt kein Schnee liegen
	for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(RG.band, f); b.rotation.y = k * Math.PI / 2; g.add(b); }
	g.name = 'gummireifen'; return g;
}
const FARBEN = [0xffc400, 0xe5483a, 0x2f8fe0, 0x3fb65a, 0xf07ab8, 0xf2f2ee];
const LEHNE = -1.02; // Oberkörper zurückgelehnt, Beine über dem Reifenrand
export function starteIlse(T) { const w = T?.api.welt; if (!w?.ilse?.bereit) return null; const r = new Reifen(T, w.ilse); T.teile.push(r); return r; }

class Reifen {
	constructor(T, I) {
		this.T = T; this.I = I; this.m = baueReifen(FARBEN[0]); this.m.visible = false; T.api.scene.add(this.m); this.fremde = new Map(); this.stationen = null; this.s = 0; this.o = 0; this.v = 0; this.vo = 0; this.dreh = 0; this.w = 0; this.zeit = 0; this.tafelT = 0;
		const w = T.api.welt, sicht = w.sichtBlockiert.bind(w), Br = w.bruecken; // Kamera: unter einer Brücke bzw. im Tunnel nicht durch das Deck schauen
		w.sichtBlockiert = (x, y, z) => { if (this.T.modus?.von === this && I.imTunnel(x, y - 0.6, z)) { const q = I.naechste(x, z, 5); return y > q.y + 2.65 || q.ab > 3; } if (this.T.modus?.von === this && Br?.bereit) { const q = Br.naechste(x, z, 0.5); if (q?.s.u.fl) { const u = q.s.u, dy = u.y[q.s.i] + (u.y[q.s.i + 1] - u.y[q.s.i]) * q.f; if (y > dy - (u.dicke || 0.35) - 0.2 && y < dy + 2.5) return true; } } return sicht(x, y, z); };
		// Einstiege: ganz oben und an jedem Ort
		this.plaetze = [[14, 'Start oben am Brocken'], ...I.orte].map(([s, name]) => ({ s, name }));
	}
	// ---------- Einsteigen ----------
	angebot(p) {
		const T = this.T; if (T.modus) return null;
		for (const e of this.plaetze) if (e.pos && e.s > 60 && Math.hypot(p.x - e.pos.x, p.z - e.pos.z) < 1.7 && Math.abs(p.y - e.pos.y) < 2) return { abstand: 0.5, text: 'Shuttle zum Ilse-Start oben am Brocken', tue: () => this.shuttle() };
		const q = this.I.naechste(p.x, p.z, 8); if (!q || q.ab > q.b / 2 + 1.6 || p.y > q.y + 1.6 || p.y < q.y - 1.5 || this.I.imRohr(q.i) || q.i > this.I.n - 40) return null;
		return { abstand: Math.max(0.6, q.ab - q.b / 2 + 1), text: 'Mit dem Gummireifen auf die Ilse', tue: () => this.los(q.i + q.f, klemme(q.o, -q.b / 2 + 0.8, q.b / 2 - 0.8)) };
	}
	los(s, o = 0) {
		const T = this.T, ich = T.api.ich, l = this.I.ort(s, o); this.s = this.s0 = s; this.o = o; this.v = 0.5; this.vo = 0; this.w = 0.3; this.dreh = l.r;
		T.setzeModus({ art: 'reifen', von: this, egoVorher: T.api.kam.ego }); T.api.kam.gier = l.r; T.ton.platsch(0.8); ich.vy = 0; if (T.api.welt.bruecken) T.api.welt.bruecken.unten = true;
	}
	shuttle() {
		const T = this.T, I = this.I, ich = T.api.ich, e = this.plaetze[0];
		T.blende(true, 0.5, () => { const l = I.ort(e.s, I.ort(e.s).b / 2 + 1.2); ich.pos.set(l.x, Math.max(T.api.welt.hoehe(l.x, l.z), l.y) + 0.8, l.z); ich.vy = 0; T.api.kam.gier = l.r; const t0 = performance.now(); const warte = () => { const da = T.api.welt.bereit(l.x, l.z); ich.pos.set(l.x, Math.max(T.api.welt.hoehe(l.x, l.z), l.y) + 0.3, l.z); ich.vy = 0; if (da || performance.now() - t0 > 12000) { T.blende(false, 0.8); T.api.kurzTipp('Ilse-Start: ans Wasser gehen und in den Reifen steigen.'); } else setTimeout(warte, 60); }; warte(); });
	}
	// ---------- Treiben ----------
	steuere(dt) {
		const T = this.T, I = this.I, ich = T.api.ich, f = ich.figur, st = T.api.steuer(); this.zeit += dt;
		const l = I.ort(this.s, 0), strom = I.strom(this.s), frei = l.b / 2 - 0.62;
		if (!T.api.welt.bereit(l.x, l.z)) this.v *= Math.max(0, 1 - dt * 3); // Kacheln laden noch: kurz warten
		else { const ziel = st.vor < -0.1 ? strom * 0.25 : strom + Math.max(0, st.vor) * 2.2 + (st.rennen ? 9 : 0); this.v += (ziel - this.v) * Math.min(1, dt * (ziel > this.v ? 0.9 : 1.4)); }
		// seitlich: Paddeln, in der Kurve nach außen, dazu etwas Wirbel
		const v = I.ort(this.s + 2.5), kr = Math.atan2(Math.sin(v.r - l.r), Math.cos(v.r - l.r)) / 10;
		this.vo += (-st.quer * 3.2 + kr * this.v * this.v * 0.55 + Math.sin(this.zeit * 0.7 + this.s * 0.31) * 0.22 - this.vo * 1.5) * dt; this.o += this.vo * dt; this.w += (-st.quer * -0.9 + Math.sin(this.zeit * 0.23) * 0.12 - this.w * 0.55) * dt;
		if (Math.abs(this.o) > frei) { const h = Math.abs(this.vo); this.o = Math.sign(this.o) * frei; this.vo *= -0.35; this.w += Math.sign(this.o) * this.v * 0.18; if (h > 0.5) T.ton.platsch(Math.min(0.7, h * 0.3)); } // Ufer: abprallen und drehen
		for (const e of this.fremde.values()) if (e.da) { const dx = l.x + l.nx * this.o - e.g.position.x, dz = l.z + l.nz * this.o - e.g.position.z, a = Math.hypot(dx, dz); if (a < 1.3 && a > 0.01) { this.vo += (dx * l.nx + dz * l.nz) / a * dt * 6; this.w += dt * 1.5; } } // Reifen an Reifen
		this.dreh += this.w * dt; const seg = Math.max(1, I.s[Math.min(I.n - 1, Math.floor(this.s) + 1)] - I.s[Math.floor(this.s)]); this.s += this.v * dt / seg;
		if (this.s > I.n - 14) { T.api.kurzTipp('Geschafft: Gleich fließt die Ilse in die Oker, hier endet unsere Karte. Getrieben: ' + this.km() + ' km'); T.beende(); return; }
		this.setze(this.m, this.dreh);
		const g = this.m.position, gr = f.groesse / 1.8, r = this.dreh, hu = 0.95 * gr, vor = Math.sin(LEHNE) * hu; // Hüfte in die Mitte des Reifens
		ich.blick = r; ich.pos.set(g.x - Math.sin(r) * vor, g.y + 0.16 - Math.cos(LEHNE) * hu, g.z - Math.cos(r) * vor); ich.vy = 0; ich.amBoden = true; ich.tempo = 0;
		f.gruppe.position.copy(ich.pos); f.gruppe.rotation.order = 'YXZ'; f.gruppe.rotation.y = r; f.gruppe.rotation.x = LEHNE; P.liegen(f);
		const kam = T.api.kam; if (performance.now() - (kam.mausZeit || 0) > 2500) { const zi = I.ort(this.s + 3).r; kam.gier += Math.atan2(Math.sin(zi - kam.gier), Math.cos(zi - kam.gier)) * Math.min(1, dt * 1.1); } // Kamera schaut von selbst flussab
		this.tafelT -= dt; if (this.tafelT <= 0) { this.tafelT = 0.3; this.zeige(); }
	}
	setze(m, r) { const l = this.I.ort(this.s, this.o), t = this.zeit, wild = klemme(l.gef * 14, 0.15, 1); m.visible = true; m.position.set(l.x, l.y + 0.05 + Math.sin(t * 2.1) * 0.03 * (1 + wild), l.z); m.rotation.set(Math.sin(t * 1.7) * 0.05 * (0.5 + wild) , r, Math.sin(t * 1.3 + 1) * 0.05 * (0.5 + wild), 'YXZ'); }
	km() { return ((this.I.s[Math.floor(this.s)] - this.I.s[Math.floor(this.s0)]) / 1000).toFixed(1).replace('.', ','); }
	zeige() {
		const I = this.I, n = I.orte.find(o => o[0] > this.s + 5), weit = n ? (I.s[n[0]] - I.s[Math.floor(this.s)]) / 1000 : (I.s[I.n - 1] - I.s[Math.floor(this.s)]) / 1000;
		this.T.zeigeTafel('<b>Ilse</b><br>' + this.km() + ' km getrieben · ' + Math.round(this.v * 3.6) + ' km/h<br>' + (I.imRohr(this.s) ? 'Tunnel unter dem Werksgelände' : (n ? n[1] : 'Ende der Karte') + ' in ' + weit.toFixed(1).replace('.', ',') + ' km'));
	}
	ausstieg() {
		const I = this.I, g = this.T.api.grund; if (I.imRohr(this.s)) return null;
		for (const ds of [0, 1, -1, 2, -2, 3]) for (const e of [1.2, 2, 3, 4.5]) for (const sg of this.o >= 0 ? [1, -1] : [-1, 1]) {
			const m = I.ort(this.s + ds), l = I.ort(this.s + ds, sg * (m.b / 2 + e)), b = g.boden(l.x, l.z, l.y + 1.2, 60); if (!b || b.y < l.y - 0.05 || b.y > l.y + 2.6 || g.blockiert(l.x, l.z, 0.4)) continue;
			return { x: l.x, y: b.y, z: l.z };
		}
		return null;
	}
	einAus(m) { const z = this.ausstieg(); if (!z) { this.T.api.kurzTipp(this.I.imRohr(this.s) ? 'Im Tunnel kommst du nicht ans Ufer.' : 'Hier ist das Ufer zu steil, ein Stück weiter treiben.'); return; } this.T.modus = null; this.verlassen(m, false, z); }
	verlassen(m, hart = false, ziel = null) {
		const T = this.T, ich = T.api.ich; P.aufrichten(ich.figur); this.m.visible = false; T.zeigeTafel(null); if (T.api.welt.bruecken) T.api.welt.bruecken.unten = false; T.api.kam.ego = m.egoVorher;
		if (hart && ich.imAuto >= 0) return; const l = this.I.ort(this.s, this.o); ziel ||= this.ausstieg() || { x: l.x, y: l.y + 0.2, z: l.z }; ich.pos.set(ziel.x, ziel.y, ziel.z); ich.vy = 0; ich.amBoden = true; ich.tempo = 0;
	}
	tipp(m, geraet) { return geraet === 'handy' ? 'Knüppel: paddeln und lenken' : geraet === 'pad' ? 'Stick: paddeln/lenken · Y: ans Ufer' : 'W: paddeln · S: bremsen · A/D: lenken · Shift: schnelle Strömung · E: ans Ufer'; }
	get egoSenk() { return 0.16; } // Blick leicht nach unten: Füße und Reifenrand sind in der Ich-Ansicht im Bild
	kamZiel() { const p = this.m.position, eng = this.I.imRohr(this.s) || this.I.imRohr(this.s - 2); return { ziel: new THREE.Vector3(p.x, p.y + 0.75, p.z), abstand: eng ? 2.6 : 4.8 }; }
	ego(m, auge) { const f = this.T.api.ich.figur; f.kopfAus(true); f.gruppe.visible = true; f.gruppe.updateWorldMatrix(true, false); f.augeLokal(auge, 0.1, 0.03); f.gruppe.localToWorld(auge); auge.y += 0.14; return true; } // Kopf etwas angehoben, sonst klebt der Blick auf dem Wasser
	stand(s) { if (this.T.modus?.von === this) s.ir = [Math.round(this.dreh * 100) / 100]; }

	// ---------- jedes Bild ----------
	update(dt) {
		const T = this.T, kam = T.api.camera.position; this.I.update(dt);
		const q = this.I.naechste(kam.x, kam.z, 30); T.ilseTon = q ? klemme(1 - (Math.hypot(q.ab, kam.y - q.y) - 3) / 24, 0, 1) * (0.35 + klemme(this.I.gef[q.i] * 25, 0, 0.65)) : 0;
		for (const e of this.fremde.values()) e.da = false;
		for (const s of T.api.andere.values()) {
			const tw = T.twVon(s), an = Array.isArray(tw?.ir) && Number.isFinite(tw.ir[0]) && !(s.imAuto >= 0) && s.figur; let e = this.fremde.get(s.id);
			if (!an) continue;
			if (!e) { e = { g: baueReifen(FARBEN[1 + (this.fremde.size % (FARBEN.length - 1))]), figur: s.figur }; T.api.scene.add(e.g); this.fremde.set(s.id, e); }
			e.da = true; e.figur = s.figur; const f = s.figur, r = tw.ir[0], hu = 0.95 * f.groesse / 1.8, vor = Math.sin(LEHNE) * hu; f.gruppe.rotation.order = 'YXZ'; f.gruppe.rotation.y = r; f.gruppe.rotation.x = LEHNE; P.liegen(f);
			const p = f.gruppe.position; e.g.visible = true; e.g.position.set(p.x + Math.sin(r) * vor, p.y - 0.16 + Math.cos(LEHNE) * hu, p.z + Math.cos(r) * vor); e.g.rotation.y = r;
		}
		for (const [id, e] of this.fremde) if (!e.da && e.g.visible) { e.g.visible = false; if (e.figur?.gruppe) P.aufrichten(e.figur); }
		this.station(kam);
	}
	busch(p) { for (const t of this.T.api.welt.kacheln.values()) { const L = t.buschListe; if (!L || Math.abs((t.i + 0.5) * K - p.x) > 130 || Math.abs((t.j + 0.5) * K - p.z) > 130) continue; for (let k = 0; k < L.length; k += 11) if (Math.abs(L[k] - p.x) < 2.6 && Math.abs(L[k + 2] - p.z) < 2.6) return true; } return false; }
	// Schild und Reifenstapel an den Einstiegen, erst gebaut, wenn man in die Nähe kommt
	station(kam) {
		for (const e of this.plaetze) {
			const l = this.I.ort(e.s), d = Math.hypot(l.x - kam.x, l.z - kam.z); if (e.g) { e.g.visible = d < 260; continue; } if (d > 220 || !this.T.api.welt.bereit(l.x, l.z)) continue;
			const w = this.T.api.welt; let ort = null;
			for (const ds of [0, 2, -2, 5, -5, 9, -9, 14, 20]) { for (const a of [2.4, 3.4]) for (const sg of [1, -1]) { const m = this.I.ort(e.s + ds), p = this.I.ort(e.s + ds, sg * (m.b / 2 + a)), h = w.boden(p.x, p.z, p.y + 3).y; if (!ort && h > p.y && h < p.y + 2.2 && !w.blockiert(p.x, p.z, 2.2) && !this.busch(p) && (w.boden(p.x, p.z, p.y + 3).b ?? 9) !== BEL.ASPHALT) ort = { ...p, y: h, sg }; } if (ort) break; }
			const g = e.g = new THREE.Group(); g.name = 'ilse-einstieg'; this.T.api.scene.add(g); if (!ort) continue; e.pos = ort;
			const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#1f5d86'; x.fillRect(0, 0, 512, 256); x.strokeStyle = '#fff'; x.lineWidth = 10; x.strokeRect(12, 12, 488, 232); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'bold 64px system-ui,sans-serif'; x.fillText('Ilse-Treiben', 256, 92); x.font = '40px system-ui,sans-serif'; x.fillText(e.name, 256, 154, 470); x.font = '30px system-ui,sans-serif'; x.fillText('mit dem Gummireifen', 256, 208);
			const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const holz = new THREE.MeshStandardMaterial({ color: 0x6b4d33, roughness: 0.9 });
			const tafel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 0.05), [holz, holz, holz, holz, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.7 }), holz]); tafel.position.y = 1.65; const pf = [-0.6, 0.6].map(q => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.3, 0.09), holz); p.position.set(q, 0.85, -0.07); return p; });
			g.add(tafel, ...pf); for (let k = 0; k < 3; k++) { const r = baueReifen(FARBEN[k]); r.position.set(1.5, 0.16 + k * 0.33, 0.1); r.rotation.y = k; g.add(r); }
			g.position.set(ort.x, ort.y, ort.z); g.rotation.y = Math.atan2(ort.nx * ort.sg, ort.nz * ort.sg); // Schild schaut vom Wasser weg zum Weg
		}
	}
}
