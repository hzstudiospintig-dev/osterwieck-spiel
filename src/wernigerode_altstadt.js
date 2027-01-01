// Wernigerode Altstadt (31.12.2026): Paket „altstadt“ – Rathaus (Haupthaus + Anbauten), Marktplatz (Pflaster, Wohltäterbrunnen, Möbel), die bekannten Fachwerkhäuser
// (Krummelsches Haus, Kleinstes Haus, Schiefes Haus, Café Wien, Gadenstedtsches Haus, Krellsche Schmiede, Gothisches Haus) und die Fußgängerzone Breite Straße/Westernstraße.
// Schnittstelle wie in src/wernigerode.js beschrieben: ids (LoD2-Kennungen, die dieser Teil ganz übernimmt), brunnen/plaetze (übernimmt Brunnen und Platzpflaster), baue(W, c), update(W, dt, jetzt), boden(W, x, z, y).
// Daten: daten/wernigerode.json (Rathaus über W.d.bauten), daten/wernigerode_altstadt.json (Häuser, werkzeug/wernigerode_altstadt_erzeuge.py).
import * as THREE from 'three';
import { Sam } from './brocken_geo.js';
import { altstadtStoffe, altstadtNacht } from './wernigerode_altstadt_stoffe.js';
import { baueRathaus, baueAnbau, treppeHoehe, RH } from './wernigerode_altstadt_rathaus.js';
import { baueMarkt } from './wernigerode_altstadt_markt.js';
import { ladenNacht, ladenReset } from './wernigerode_altstadt_laeden.js';
import { zusatzLichter } from './tageszeit.js';
import { baueHaeuser } from './wernigerode_altstadt_haeuser.js';
import { baueZone, istMarkttag } from './wernigerode_altstadt_zone.js';
import { baueEinzel } from './wernigerode_altstadt_einzel.js';

const DAT = await (await fetch('daten/wernigerode_altstadt.json')).json();
const RATHAUS = ['0003Qy79', '0003Qyg4', '0003QyfJ'];
let S = null, Gr = null, POOL = null, LAEDEN = [], SPAET = null, STRASSE = [];   // SPAET: Straßenraum-Teile (Markt, Läden, Möbel) werden erst gebaut, wenn die Kacheln stehen (Höhen = gezeichneter Belag)
const nrK = (i, j) => (i + 512) * 1024 + (j + 512);
const ZI = [19, 23], ZJ = [57, 60];   // Kacheln der Altstadtzone
function kachelDa(welt, i, j) { const t = welt.kacheln?.get(nrK(i, j)); return !!t && t.zustand === 'da' && !!t.fgY; }
// Zelle (Kachel) ist baubereit, wenn sie und ihre Nachbarn im Zonenbereich stehen (Höhen = gezeichneter Belag samt Straßenraum-Fläche)
function zelleBereit(welt, i, j) { for (let a = Math.max(ZI[0], i - 1); a <= Math.min(ZI[1], i + 1); a++) for (let b = Math.max(ZJ[0], j - 1); b <= Math.min(ZJ[1], j + 1); b++) if (!kachelDa(welt, a, b)) return false; return true; }
function lichtPfuetzen(L, klein) {
	if (!L.length) return null;
	const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,205,140,1)'); g.addColorStop(0.5, 'rgba(255,175,95,0.5)'); g.addColorStop(1, 'rgba(255,150,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
	const t = new THREE.CanvasTexture(c), P = [], U = [], I = [], r = 5.6; L.forEach(([lx, ly, lz], i) => { P.push(lx - r, ly + 0.09, lz - r, lx + r, ly + 0.09, lz - r, lx + r, ly + 0.09, lz + r, lx - r, ly + 0.09, lz + r); U.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2); });
	const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g2.setIndex(I);
	const m = new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.frustumCulled = false; m.renderOrder = 10; m.name = 'altstadt-licht'; return m;
}

export default {
	ids: [...RATHAUS, ...DAT.lod_ids], brunnen: true, plaetze: true, daten: DAT,
	*baue(W, c) {   // Generator: yield zwischen den Teilen, damit kein Bild lange hängt
		const t0 = performance.now(), { hoehe: hy, klein } = c, d = W.d, opt = { klein, hy, ultra: c.stufe === 'ultra' };
		S = altstadtStoffe(W.T?.api?.renderer || W.opt.renderer, klein); W.SA = S; yield;
		const nah = new Sam(S), fern = new Sam(S); nah.klein = klein; fern.klein = true;
		const b0 = d.bauten.find(b => b.id === RATHAUS[0]);
		// Rathaus: nah mit allen Feinteilen, fern nur Körper
		const zt = { }; zt.start = nah.z; baueRathaus(nah, b0.g, { klein, hy, detail: true }); zt.rathaus = nah.z; yield; baueRathaus(fern, b0.g, { klein, hy, detail: false });
		for (const id of RATHAUS.slice(1)) { const b = d.bauten.find(x => x.id === id); if (b) { baueAnbau(nah, b, hy, { klein, detail: true }); baueAnbau(fern, b, hy, { klein, detail: false }); } }
		zt.anbau = nah.z; yield; baueHaeuser(W, nah, fern, DAT, hy, opt); zt.haeuser = nah.z; yield; const ez = new Sam(S); ez.klein = klein; yield* baueEinzel(W, ez, fern, DAT, hy, opt); { const gE = ez.gruppe('altstadt-einzel'); c.nah.add(gE); } yield; W.altstadtTris = Object.fromEntries(Object.entries(zt).map(([k, v]) => [k, Math.round(v / 3)]));
		POOL = lichtPfuetzen(nah.lichter || [], klein); if (POOL) c.nah.add(POOL); yield;
		LAEDEN = []; STRASSE = []; W.schirmGruppen = []; W.markttage = []; ladenReset(); for (let i = zusatzLichter.length - 1; i >= 0; i--) if (zusatzLichter[i].quelle === 'altstadt') zusatzLichter.splice(i, 1);
		const zellen = []; for (let i = ZI[0]; i <= ZI[1]; i++) for (let j = ZJ[0]; j <= ZJ[1]; j++) zellen.push([i, j]); W.altstadtZone = {};
		SPAET = { W, c, opt, d, hy, zellen, gen: null, fertig: 0 };
		const gN = nah.gruppe('altstadt-nah'); yield; const gF = fern.gruppe('altstadt-fern'); c.nah.add(gN); c.fern.add(gF); Gr = { nah: gN, fern: gF };
		// Kollision: Grundrisse der Rathausbauten, Treppen-Brüstung
		for (const id of RATHAUS) { const b = d.bauten.find(x => x.id === id); for (const f of b?.f || []) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben }); }
		W.sperren.strecke(RH.xc - 6.6, RH.zf - 2.42, RH.xc + 6.6, RH.zf - 2.42, 0.14, { mauer: true, oben: b0.g + 4.4, top: b0.g + 4.4 });
		W.altstadtMs = performance.now() - t0;
	},
	*strasse(W, c, opt, zi, zj) {   // Nachbau je Kachel (Generator, im update mit Zeitbudget): Markt, Läden, Möbel auf dem gezeichneten Belag
		const welt = W.welt, ba = W.bodenAlt, hyB = (x, z) => ba(x, z).y, sp = new Sam(S); sp.klein = opt.klein; sp.lichter = [];
		const so = new Sam(S), sz = new Sam(S); so.klein = sz.klein = opt.klein; W.schirmSam = { so, sz };   // Schirme: offen / geschlossen (bei Regen)
		const t0 = performance.now(); yield;
		if (zi === 21 && zj === 59) { baueMarkt(W, sp, hyB, opt); yield; }   // Marktplatz mit Brunnen liegt in Kachel 21/59
		const lz = opt.klein ? sp : new Sam(S); lz.klein = opt.klein; const mx = (zi + 0.5) * 250, mz = (zj + 0.5) * 250;   // kleine Stufen: ein Gitter je Stoff für alles (weniger Zeichenaufrufe)
		yield* baueZone(W, sp, hyB, opt, lz, zi, zj); yield;
		if (sp.z) { const gS = sp.gruppe('altstadt-strasse'); c.nah.add(gS); } yield;
		if (sp.poolMesh) c.nah.add(sp.poolMesh);
		if (so.z) { const a = so.gruppe('altstadt-schirme-offen'), b = sz.gruppe('altstadt-schirme-zu'); c.nah.add(a, b); (W.schirmGruppen ||= []).push([a, b]); }
		if (lz !== sp && lz.z) { const gL = lz.gruppe('altstadt-laeden'); gL.userData.mx = mx; gL.userData.mz = mz; c.nah.add(gL); LAEDEN.push(gL); }
		const lp = lichtPfuetzen(sp.lichter || [], opt.klein); if (lp) { c.nah.add(lp); STRASSE.push(lp); }
		W.altstadtStrasseMs = (W.altstadtStrasseMs || 0) + performance.now() - t0; const T = W.altstadtStrasseTris ||= { alles: 0 }; T.alles += Math.round((sp.z + (lz !== sp ? lz.z : 0)) / 3);
	},
	update(W, dt, jetzt) {
		if (SPAET) {
			const kam0 = W.kamera || W.T?.api?.camera?.position;
			if (!SPAET.gen && SPAET.zellen.length) {   // nächste baubereite Zelle, nächste zur Kamera zuerst
				const z = SPAET.zellen.filter(([i, j]) => zelleBereit(W.welt, i, j)).sort((a, b) => kam0 ? Math.hypot((a[0] + 0.5) * 250 - kam0.x, (a[1] + 0.5) * 250 - kam0.z) - Math.hypot((b[0] + 0.5) * 250 - kam0.x, (b[1] + 0.5) * 250 - kam0.z) : 0)[0];
				if (z) { SPAET.zellen = SPAET.zellen.filter(q => q !== z); SPAET.gen = this.strasse(W, SPAET.c, SPAET.opt, z[0], z[1]); }
			}
			if (SPAET.gen) { const t0 = performance.now(); let r; do { r = SPAET.gen.next(); } while (!r.done && performance.now() - t0 < 4); if (r.done) { SPAET.gen = null; SPAET.fertig++; if (!SPAET.zellen.length) SPAET = null; } }
		}
		const kam = W.kamera || W.T?.api?.camera?.position; if (kam) for (const g of LAEDEN) g.visible = Math.hypot(kam.x - g.userData.mx, kam.z - g.userData.mz) < 640;   // Läden (eine Gruppe) nur in der Nähe der Altstadt
		if (Gr) Gr.fern.visible = !W.nah.visible;   // Fern-Körper nur, wenn die Feinteile aus sind (sonst fechten doppelte Wände)
		if (S) { altstadtNacht(S, W.nacht || 0); ladenNacht(S, W.nacht || 0, W.welt); { const reg = (typeof window !== 'undefined' && window.spiel?.wetter?.k?.regen > 0.15) || false; for (const [a, b] of W.schirmGruppen || []) { if (a.visible === reg) a.visible = !reg; if (b.visible !== reg) b.visible = reg; } }
		if (W.markttage?.length) { const m = istMarkttag(W.welt); for (const g of W.markttage) if (g.visible !== m) g.visible = m; } } if (POOL) POOL.material.opacity = (W.nacht || 0) * 1.0; for (const p of STRASSE) p.material.opacity = (W.nacht || 0) * 1.0; },
	boden(W, x, z, y) {
		const h = treppeHoehe(x, z); if (h == null) return null;
		const b0 = W.d.bauten.find(b => b.id === RATHAUS[0]); return { y: b0.g + h, b: 3 };
	},
};
