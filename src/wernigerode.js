// Wernigerode (30.12.2026): Wahrzeichen der Stadt als Sonderbauten nach LoD2-Form – Schloss auf dem Agnesberg, Rathaus mit den zwei Erkertürmen,
// Westerntorturm (begehbarer Torbogen), Kirchen (Sylvestri, Liebfrauen, Johannis), Bahnhof und HSB-Gleise, dazu Markt/Platz-Pflaster, Wohltäterbrunnen und Außensitzplätze.
// Daten: daten/wernigerode.json (werkzeug/wernigerode_erzeuge.py: LoD2, OSM). Die übrigen Altstadthäuser baut weiter der Kachelbau; ihre Hausart/Farben
// stehen in daten/orte/wernigerode_haeuser.json (Einbau: siehe stand_wernigerode.md / Bericht).
// Eingehängt wie Brocken: Konstruktor hängt boden()/blockiert() der Welt ein, lade() holt die Daten, update() läuft jedes Bild.
//   const wr = new Wernigerode(welt, scene); await wr.lade(); wr.verbinde(T)   (T.teile.push) – oder update(dt, jetzt) selbst aufrufen
//   wr.lodIds    Kennungen der LoD2-Häuser, die der Kachelbau weglassen muss (steht auch in daten/wernigerode.json → lod_ids)
// Aufbau: Fern = alle Wahrzeichen ohne Feinteile (Silhouette von Schloss und Kirchtürmen bleibt bis 9 km sichtbar), Nah = Fenster, Zinnen, Plätze, Gleise, Tische.
import * as THREE from 'three';
import { Sperren } from './hoefe/bau.js';
import { Sam } from './brocken_geo.js';
import { wernigerodeStoffe } from './wernigerode_stoffe.js';
import { bauLod, bauBrunnen, bauTisch, pflasterGeo, bauGleis, bauTorbogen, bauRathausDetails } from './wernigerode_teile.js';
import { HoeheBild, hoeheVon, abstandKasten, imKasten, entsorge, arbeite, stufenZaehler, stufeName, KLEIN, nachtWert } from './wernigerode_gebiete.js';

// Von Hand gebaute Teile (31.12.2026), jeder in eigener Datei: export default { ids: [LoD2-Kennungen, die der Teil ganz übernimmt], baue(W, c), update?(W, dt, jetzt), boden?(W, x, z, y) }
//   W = dieses Objekt (W.d Daten, W.S Stoffe, W.sperren Kollision, W.klein), c = { welt, scene, hoehe, stufe, klein, fern, nah } mit fern/nah = THREE.Group (fern bis 9 km, nah bis ~900 m vom Stadtrand)
const TEILE = { schloss: () => import('./wernigerode_schloss.js'), altstadt: () => import('./wernigerode_altstadt.js'), bahn: () => import('./wernigerode_bahn.js') };
const G = 180 / Math.PI;
const imVieleck = (x, z, p) => { let d = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) d = !d; return d; };
// Hauptachse eines Grundrisses (flach [x, z, …]): Mitte, Winkel der Längsachse, Länge a, Breite b
export function rechteck(f) {
	let mx = 0, mz = 0; const n = f.length / 2; for (let i = 0; i < f.length; i += 2) { mx += f[i]; mz += f[i + 1]; } mx /= n; mz /= n;
	let sxx = 0, sxz = 0, szz = 0; for (let i = 0; i < f.length; i += 2) { const dx = f[i] - mx, dz = f[i + 1] - mz; sxx += dx * dx; sxz += dx * dz; szz += dz * dz; }
	const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz), c = Math.cos(ang), s = Math.sin(ang); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
	for (let i = 0; i < f.length; i += 2) { const dx = f[i] - mx, dz = f[i + 1] - mz, u = dx * c + dz * s, v = -dx * s + dz * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
	return { winkel: ang, x: mx + c * (u0 + u1) / 2 - s * (v0 + v1) / 2, z: mz + s * (u0 + u1) / 2 + c * (v0 + v1) / 2, ang, c, s, a: u1 - u0, b: v1 - v0 };
}

// Stadtkern (Schloss, Altstadt, Bahn): baut seit 31.12. NICHT mehr erst, wenn die Kacheln der Mitte geladen sind, sondern wenn man näher als die Sichtweite der Grafikstufe an den Kasten kommt
// (daten/wernigerode_gebiete.json → gebiete.kern); die Höhen kommen aus dem eigenen Höhenbild (wernigerode_hoehe_kern.bin), solange die Kachel nicht da ist. Der Bau läuft in Häppchen
// (Generator, Zeitbudget je Bild) und wird entsorgt, wenn man weit weg ist; der Stufenwechsel baut neu.
export class Wernigerode {
	constructor(welt, scene, opt = {}) {
		this.welt = welt; this.scene = scene; this.T = null; this.d = null; this.gruppe = null; this.nacht = 0; this.opt = opt; this.kamera = opt.kamera || null;
		this.sperren = new Sperren(); this.lodIds = []; this.bereit = false; this.zustand = 'leer'; this.gen = null; this.stufeStand = 0; this.bauMs = 0; this.bauLangsterMs = 0; this.bauBilder = 0; this.bild = null; this.G = null;
		const boden = welt.boden.bind(welt), block = welt.blockiert.bind(welt);
		this.bodenAlt = boden;   // Boden der Welt ohne die Teile (Kachelgelände mit Straßen): Teile legen ihre Flächen darauf und liefern dieselbe Höhe wie die Darstellung (Schloss 31.12.)
		welt.boden = (x, z, y, weit) => this.boden(x, z, y) || boden(x, z, y, weit);
		welt.blockiert = (x, z, r = 0.35, y) => this.blockiert(x, z, r, y) || block(x, z, r, y);
	}
	verbinde(T) { this.T = T; T?.teile?.push(this); }
	async lade(url = 'daten/wernigerode.json') {
		this.d = await (await fetch(url)).json(); this.lodIds = this.d.lod_ids; const b = this.d.box; this.box = b;
		this.mx = this.d.mitte.x; this.mz = this.d.mitte.z;
		try { const g = await (await fetch('daten/wernigerode_gebiete.json')).json(); this.G = g.gebiete.kern; } catch (e) { console.warn('wernigerode_gebiete.json fehlt', e.message); }
		this.G ||= { box: [4200, 13650, 6200, 15250], sicht: { ultra: 9000, hoch: 7000, mittel: 5000, niedrig: 3000, minimal: 2000 }, nah: { ultra: 1500, hoch: 1300, mittel: 1000, niedrig: 700, minimal: 500 }, hoehe: 'daten/wernigerode_hoehe_kern.bin' };
		this.box = this.G.box; this.bild = new HoeheBild(this.G.hoehe);
		this.hoehe = hoeheVon(this.welt);
		this.teile = []; this.eigen = new Set(); // Kennungen, die ein Teil selbst baut (Form und Kollision)
		for (const [name, hol] of Object.entries(TEILE)) { if (this.opt.nur && !this.opt.nur.includes(name)) continue; try { const t = (await hol()).default; this.teile.push(t); for (const id of t.ids || []) this.eigen.add(id); } catch (e) { console.warn('Wernigerode-Teil fehlt:', name, e.message); } }
		this.bereit = true;
	}
	// ---------- Kollision (nur gebaut, nur im Kasten) ----------
	imKasten(x, z, r = 0) { return imKasten(x, z, this.box, r); }
	boden(x, z, y) { if (this.zustand !== 'da' || !this.imKasten(x, z, 3)) return null; for (const t of this.teile) { const b = t.boden?.(this, x, z, y); if (b) return b; } return null; }
	blockiert(x, z, r, y) { if (this.zustand === 'leer' || !(this.imKasten(x, z, 3) || imKasten(x, z, this.d.box, 3))) return null; return this.sperren.pruefe(x, z, r); }   // Sperren reichen bis zum Datenkasten (daten/wernigerode.json box), nicht nur bis zum Kerngebiet: Villen am Zimmerberg liegen außerhalb
	sperrenBauen() {
		const S = this.sperren;
		for (const b of this.d.bauten) {
			if (this.eigen.has(b.id)) continue;
			if (b.tor) { // Westerntor: nur die beiden Pfeiler seitlich des Durchgangs sperren
				const R = rechteck(b.f[0]), tb = b.tor.breite / 2, hl = (R.a - b.tor.breite) / 4, dreh = -R.ang * G;
				for (const s of [-1, 1]) S.kasten(R.x + R.c * s * (tb + hl), R.z + R.s * s * (tb + hl), hl, R.b / 2, dreh, { haus: true, oben: b.oben, top: b.oben });
				continue;
			}
			for (const f of b.f || []) if (f.length >= 6) S.vieleck(f, { haus: true, oben: b.oben, top: b.oben });
		}
	}
	// ---------- jedes Bild ----------
	update(dt, jetzt) {
		if (!this.bereit) return;
		const kam = this.kamera || this.T?.api?.camera?.position; if (!kam) return;
		const stufe = stufeName(this.welt), z = stufenZaehler(this.welt), G = this.G;
		if (z !== this.stufeStand) { this.stufeStand = z; if (this.zustand !== 'leer') this.freigeben(); }   // Stufenwechsel: neu bauen
		const d = abstandKasten(kam.x, kam.z, this.box), sicht = G.sicht[stufe] ?? G.sicht.mittel, nah = G.nah[stufe] ?? G.nah.mittel;
		if (this.zustand === 'leer') {
			if (d > sicht || (this.T && this.T.api.zustand() !== 'spiel')) return;
			if (this.bild.zustand === 'leer') this.bild.lade(); if (this.bild.zustand === 'laedt') return;   // ohne Höhenbild (fehlt) baut es mit welt.hoehe
			this.start(stufe);
		}
		if (this.zustand === 'baut') {
			const t0 = performance.now(), r = arbeite(this.gen, KLEIN.has(stufe) ? 3 : 5); this.bauBilder++; this.bauLangsterMs = Math.max(this.bauLangsterMs, performance.now() - t0);
			if (r.fertig) { this.zustand = 'da'; this.gen = null; this.bauMs = performance.now() - this.bauStart; } else return;
		}
		if (this.zustand !== 'da') return;
		if (d > sicht * 1.3) { this.freigeben(); return; }
		this.gruppe.visible = true; this.nah.visible = d < nah;
		const an = nachtWert(this.welt, this.opt);
		if (an !== this.nacht) { this.nacht = an; this.S.glas.emissiveIntensity = an * 0.6; }
		for (const t of this.teile) t.update?.(this, dt, jetzt);
	}
	freigeben() {
		if (this.gruppe) { entsorge(this.gruppe); this.gruppe = null; this.fern = this.nah = null; }
		this.gen = null; this.zustand = 'leer'; this.sperren = new Sperren();
	}
	// ---------- Bau in Häppchen ----------
	start(stufe) {
		this.bauStart = performance.now(); this.bauLangsterMs = 0; this.bauBilder = 0; this.klein = KLEIN.has(stufe);
		this.sperren = new Sperren(); this.sperrenBauen(); this.zustand = 'baut'; this.gen = this.bauAblauf(stufe);
	}
	*bauAblauf(stufe) {
		const d = this.d, klein = this.klein, hy = this.hoehe;
		const S = this.S = wernigerodeStoffe(this.T?.api?.renderer || this.opt.renderer, klein), Gr = new THREE.Group(); Gr.name = 'wernigerode'; Gr.visible = false;
		const fern = new Sam(S), nah = new Sam(S);
		let n = 0; for (const b of d.bauten) { if (this.eigen.has(b.id)) continue; bauLod(fern, b, nah, b.f || []); if (b.id === '0003Qy79') bauRathausDetails(nah, b, hy); if (b.tor) bauTorbogen(fern, rechteck(b.f[0]), b.g, b.tor.breite, b.tor.hoehe); if (++n % 10 === 0) yield; }
		this.fern = fern.gruppe('wernigerode-fern'); Gr.add(this.fern); yield;
		// Wohltäterbrunnen
		if (!this.opt.nur && !this.teile.some(t => t.brunnen)) for (const br of d.brunnen) if (br.art === 'wohltaeter') bauBrunnen(nah, br.x, hy(br.x, br.z), br.z);
		// Gleise (Normalspur und Meterspur der HSB); auf Straßen bündig (Rillenschiene): strasse() liefert die sichtbare Straßenhöhe (Belag Asphalt/Kopfstein/Pflaster/Platten) oder null
		const strasse = (x, z) => { const q = this.welt.boden(x, z); return q && (q.b === 1 || q.b === 2 || q.b === 3 || q.b === 6) ? q.y : null; };
		if (!this.welt.bahnnetz?.bereit) for (const g of d.gleise) { const P = [];   // sonst zeichnet welt.bahnnetz (welt_bahnnetz.js) diese Gleise wie alle anderen
			 for (let i = 0; i < g.p.length; i += 2) P.push([g.p[i], g.p[i + 1]]); if (P.length > 1) bauGleis(nah, P, g.spur >= 1400 ? 1.435 : 1.0, hy, strasse, (x, z) => this.welt.bahnnetz?.deckY(x, z) ?? null); yield; } yield;
		// Außensitzplätze: nur dort, wo OSM sie verzeichnet und die Stelle auf einem Platz liegt
		this.tische = 0;
		for (const a of d.aussen) {
			for (const p of d.plaetze) {
				if (!imVieleck(a.x, a.z, p.p)) continue;
				for (let k = 0; k < 2; k++) { const x = a.x + (k ? 1.5 : -1.2), z = a.z + (k ? 1.1 : 0.9); if (!imVieleck(x, z, p.p) || this.welt.blockiert?.(x, z, 0.6)) continue; bauTisch(nah, x, hy(x, z), z, (k + a.x) % 3, [0xb8442d, 0xe8e2d0, 0x2f6a3a][(Math.abs(Math.round(a.x)) + k) % 3]); this.tische++; }
			}
		}
		this.nah = nah.gruppe('wernigerode-nah'); Gr.add(this.nah); yield;
		// Pflasterflächen der Plätze
		const pg = new THREE.Group(); pg.name = 'wernigerode-plaetze';
		for (const p of d.plaetze) { if (this.teile.some(k => k.ersetzt?.includes(p.name))) continue; const g = pflasterGeo(p.p, p.l, hy, 0.05), n = g.attributes.position.count, c = new Float32Array(n * 3), pos = g.attributes.position; for (let i = 0; i < n; i++) { const x = pos.getX(i), z = pos.getZ(i), v = 0.8 + 0.2 * (0.5 + 0.5 * Math.sin(x * 0.21 + Math.sin(z * 0.17) * 2) * Math.cos(z * 0.23 + Math.sin(x * 0.13) * 2)); c[i * 3] = v; c[i * 3 + 1] = v; c[i * 3 + 2] = v * 0.98; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const uv = g.attributes.uv, m = S[p.belag].userData.mass; for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) / m[0], uv.getY(i) / m[1]); const mesh = new THREE.Mesh(g, S[p.belag]); mesh.receiveShadow = true; mesh.name = 'platz-' + p.name; pg.add(mesh); }
		if (!this.teile.some(t => t.plaetze)) this.nah.add(pg); yield;
		this.teileMs = [];
		for (const t of this.teile) {
			let t0 = performance.now(); const c = { welt: this.welt, scene: this.scene, hoehe: hy, stufe, klein, fern: this.fern, nah: this.nah };
			try { const r = t.baue(this, c); if (r && typeof r.next === 'function') { for (;;) { const q = r.next(); if (q.done) break; this.teileMs.push(Math.round(performance.now() - t0)); yield; t0 = performance.now(); } } } catch (e) { console.error('Wernigerode-Teil:', e); }   // Teile dürfen Generatoren sein (yield zwischen Abschnitten)
			this.teileMs.push(Math.round(performance.now() - t0)); yield;
		}
		this.gruppe = Gr; this.scene.add(Gr);
	}
}
