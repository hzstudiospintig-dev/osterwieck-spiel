// Eckertalsperre (31.12.2026, Etappe 5 Wasser; Wunsch: „alles präzise auch mit Naturorten wie Seen und Flüsse und Felder und Berge gut darstellen“):
// Gewichtsstaumauer im Okertal-/Eckertal (Harz, Grenze Niedersachsen / Sachsen-Anhalt) mit Krone, Brüstungen, Schieberhaus, Pfeilerrippen, Kraftwerkhaus, Überlaufbecken,
// dazu der Stausee mit freiliegendem Steinrand. Daten: daten/eckertalsperre.json (werkzeug/eckertalsperre_erzeuge.py: DGM1/DOM1), Aussehen nach Fotos (siehe eckertalsperre_bau.js).
// Eingehängt wie Brocken/Flugplatz: Konstruktor hängt boden()/blockiert() der Welt ein, lade() holt die Daten, update() läuft jedes Bild.
//   const talsperre = new Eckertalsperre(welt, scene); await talsperre.lade(); talsperre.verbinde(T)   (T.teile.push) – oder update(dt, jetzt) selbst aufrufen
//   talsperre.mitte   { x, z } Mitte der Krone (Karte, Sprungpunkt)      talsperre.kronenStart  { x, z, y } Einstieg am Ostende der Krone
// Die Mauer sitzt auf ihren eigenen Höhendaten (alle Maße im Rahmen der Mauer): fehlende Kacheln im Osten (Sachsen-Anhalt) ändern daran nichts, der See liegt auf dem gemessenen Spiegel.
// Zeichnen: Mauer+Haus+Fuß = 1 Gitter je Stoff, Uferband, Seefläche (Stoff der Welt: S.wasser), Ufersteine als Instanzen je 160-m-Gebiet. Bewegtes gibt es nicht (Wellen kommen aus dem Weltstoff).
import * as THREE from 'three';
import { Sperren } from './hoefe/bau.js';
import { Sam } from './brocken_geo.js';
import { talsperreStoffe } from './eckertalsperre_stoffe.js';
import { rahmen, M, bauMauer, bauSchieberhaus, bauFuss, bauSchranke, seeGeometrie, bauUfer, ufersteine } from './eckertalsperre_bau.js';
import { fuegeSperreHinzu, fuegeRechteckHinzu } from './talwiese/sperre.js';
import { B as BEL } from './fahrzeuge/untergrund.js';

const SICHT = 3200;   // so weit (m) ist die Mauer zu sehen
const GRAD = 180 / Math.PI;

export class Eckertalsperre {
	constructor(welt, scene, opt = {}) {
		this.welt = welt; this.scene = scene; this.T = null; this.D = null; this.F = null; this.gruppe = null; this.opt = opt; this.kamera = opt.kamera || null; this.bereit = false; this.doppelt = false; this.zuletztPruefung = -1e9;
		this.hoch = new Sperren(); this.tief = new Sperren(); this.see = new Sperren(8);
		const boden = welt.boden.bind(welt), block = welt.blockiert.bind(welt);
		welt.boden = (x, z, y, weit) => this.boden(x, z, y) || boden(x, z, y, weit);
		welt.blockiert = (x, z, r = 0.35, y) => this.blockiert(x, z, r, y) || block(x, z, r, y);
	}
	verbinde(T) { this.T = T; T?.teile?.push(this); }
	async lade(url = 'daten/eckertalsperre.json') {
		this.D = await (await fetch(url)).json(); const D = this.D, m = D.mauer; this.F = rahmen(D);
		const F = this.F, mt = (M.t0 + M.t1) / 2, c = F.p(mt, 3, m.kroneNhn); this.mitte = { x: c[0], z: c[2] };
		const k0 = F.p(M.t0 + 4, (M.dW0 + M.dW1) / 2, m.kroneNhn - M.hP); this.kronenStart = { x: k0[0], z: k0[2], y: k0[1] };
		// Kollisions-Kasten (Mauer + Fuß) und See-Kasten
		const R = 150; this.box = [c[0] - R, c[2] - R, c[0] + R, c[2] + R];
		let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const q of D.see.ring) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } this.seeBox = [x0, z0, x1, z1];
		this.sperrenBauen(); this.sperrKreise(); this.bereit = true;
	}
	get winter() { return 0; } set winter(v) { /* Schnee legt schnee.js selbst auf alle Flächen */ }

	// ---------- Kollision ----------
	// Brüstungen, Schieberhaus (nur wer oben auf der Krone steht: y fehlt oder liegt über dem Weg − 3 m), Mauerkörper/Fuß (wer unten steht), See (alle)
	sperrenBauen() {
		const F = this.F, D = this.D, m = D.mauer, W = m.kronenbreite, dr = F.RY * GRAD, w = (t, d) => { const p = F.p(t, d, 0); return [p[0], p[2]]; };
		const kasten = (S, t0, t1, d0, d1, obj) => { const c = w((t0 + t1) / 2, (d0 + d1) / 2); S.kasten(c[0], c[1], (t1 - t0) / 2, (d1 - d0) / 2, dr, obj); };
		const brue = { mauer: true, oben: m.kroneNhn - D.h0, top: m.kroneNhn - D.h0 }, haus = { haus: true, oben: m.kroneNhn - D.h0 + 5, top: m.kroneNhn - D.h0 + 5 }, koerper = { haus: true, oben: m.kroneNhn - D.h0 - 3, top: m.kroneNhn - D.h0 - 3 };
		const hs = m.haeuser.schieberhaus, gA = hs.t0 - 0.4, gB = hs.t1 + 0.4;
		kasten(this.hoch, M.t0, gA, -0.1, M.dW0, brue); kasten(this.hoch, gB, M.t1, -0.1, M.dW0, brue); kasten(this.hoch, M.t0, M.tor[0], M.dW1, W + 0.1, brue); kasten(this.hoch, M.tor[1], M.t1, M.dW1, W + 0.1, brue);
		{ const h = m.haeuser.schieberhaus; kasten(this.hoch, h.t0, h.t1, h.d0, Math.min(h.d1, 0.55), haus); }
				kasten(this.hoch, M.t0 - 1.2, M.t0, -0.2, W + 0.2, brue); kasten(this.hoch, M.t1, M.t1 + 1.2, -0.2, W + 0.2, brue);
		// Mauerkörper: Luftseite (Böschung) als Vieleck bis zum Fuß; wer unten steht, kommt nicht hinauf
		const S = m.schnitte, ring = []; const dK = W + 0.25, k = m.neigungLuft;
		const fl = []; for (const s of S) { if (s[0] < 2 || s[0] > 222) continue; fl.push(s); }
		for (const s of fl) { const p = w(s[0], W + 0.4); ring.push(p[0], p[1]); }
		for (let i = fl.length - 1; i >= 0; i--) { const s = fl[i], yF = Math.min(m.kopfUntenNhn, s[4]) - 0.9, d = dK + (m.kopfUntenNhn - yF) * k, p = w(s[0], d + 0.2); ring.push(p[0], p[1]); }
		this.tief.vieleck(ring, koerper);
		const hk = m.haeuser.kraftwerk, tc = 84, rb = 4.6, dF = hk.d0, d1 = hk.d1;
		kasten(this.tief, hk.t0, hk.t1, hk.d0, hk.d1, haus);                                                            // Kraftwerkhaus
		for (const sg of [-1, 1]) kasten(this.tief, tc + sg * rb - 0.3, tc + sg * rb + 0.3, d1 + 0.3, d1 + 50, { mauer: true, oben: 1e4, top: 1e4 }); // Rinne
		kasten(this.tief, 55.2, 56, hk.d0 - 0.2, hk.d1 + 8.8, { mauer: true, oben: 1e4, top: 1e4 }); kasten(this.tief, 55.2, hk.t0 - 0.6, hk.d1 + 8, hk.d1 + 8.8, { mauer: true, oben: 1e4, top: 1e4 });
		// See: wer ins Wasser will, bleibt am Ufer (der Seegrund ist im Höhenmodell eine Ebene, keine Schwimmfläche)
		const r = []; for (const q of D.see.ring) r.push(q[0], q[1]); this.see.vieleck(r, { wasser: true, oben: 1e4, top: 1e4 });
	}
	// Bäume und Gras der Welt lassen Krone, Fuß und Mauerumfeld frei
	sperrKreise() {
		const F = this.F, c = F.p(115, 3, 0); for (let t = 0; t <= 230; t += 18) { const p = F.p(t, 3, 0); fuegeSperreHinzu(p[0], p[2], 9); }
		const fz = F.p(70, 40, 0); fuegeSperreHinzu(fz[0], fz[2], 16); const fz2 = F.p(86, 60, 0); fuegeSperreHinzu(fz2[0], fz2[2], 12);
		const R = F.p(84.5, 45, 0); fuegeRechteckHinzu(R[0], R[2], 52, 26, -F.RY * GRAD);
	}
	imKasten(x, z, r = 0) { const b = this.box; return x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r; }
	imSeeKasten(x, z, r = 0) { const b = this.seeBox; return x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r; }
	// Weg der Krone (Asphalt) und Steg über der Rinne; Deck zählt nur, wenn es höchstens 2 m über y liegt (wie Brücken)
	boden(x, z, y) {
		if (!this.bereit || !this.imKasten(x, z, 3)) return null;
		const F = this.F, [t, d] = F.tr(x, z), m = this.D.mauer, yD = m.kroneNhn - M.hP - this.D.h0;
		if (t > M.t0 && t < M.t1 && d > M.dW0 - 0.05 && d < M.dW1 + 0.05) { if (y === undefined || (y > yD - 3 && yD <= y + 2)) return { y: yD, b: BEL.ASPHALT }; return null; }
		return null;
	}
	blockiert(x, z, r, y) {
		if (!this.bereit) return null;
		if (this.imSeeKasten(x, z, 2)) { const o = this.see.pruefe(x, z, r); if (o) return o; }
		if (!this.imKasten(x, z, 3)) return null;
		const hoch = y === undefined ? null : y > this.D.mauer.kroneNhn - M.hP - this.D.h0 - 3;
		if (hoch !== false) { const o = this.hoch.pruefe(x, z, r); if (o) return o; }
		if (hoch !== true) { const o = this.tief.pruefe(x, z, r); if (o) return o; }
		return null;
	}

	// ---------- jedes Bild ----------
	update(dt, jetzt) {
		if (!this.bereit) return;
		const kam = this.kamera || this.T?.api?.camera?.position; if (!kam) return;
		const d = Math.hypot(kam.x - this.mitte.x, kam.z - this.mitte.z);
		if (!this.gruppe) { if (d > SICHT || (this.T && this.T.api.zustand() !== 'spiel') || !this.welt.S?.wasser || !this.kachelnDa()) return; this.baue(); }
		this.gruppe.visible = d < SICHT + 1200; if (!this.gruppe.visible) return;
		// Die Kachel k_-35_59 enthält den OSM-Teich der Talsperre auf der Höhe des tiefsten Uferpunkts (553,8 m ü. NHN): das liegt UNTER dem Gelände (Höhenmodell = Seespiegel 554,8 m) und ist unsichtbar.
		// Deshalb zeichnet dieses Modul den See immer. Soll später die Kachel den See zeichnen: opt.seeKachel = true (dann bleibt unserer weg, nie doppelt).
		if (this.opt.seeKachel && jetzt - this.zuletztPruefung > 2) { this.zuletztPruefung = jetzt; const dop = this.welt.gibtEs?.(this.seeKachel[0], this.seeKachel[1]) === true; if (dop !== this.doppelt) { this.doppelt = dop; this.seeMesh.visible = !dop; } }
		this.nah.visible = d < 800; this.steine.visible = d < (this.klein ? 700 : 1400);
		if (this.steine.visible) { const R = this.klein ? 200 : 420; for (const c of this.steine.userData.chunks) c.visible = Math.hypot(kam.x - c.userData.mx, kam.z - c.userData.mz) < R; }
	}
	// Stehen die Kacheln um die Mauer (Gelände geladen)?
	kachelnDa() {
		const w = this.welt, K = w.K || 250; if (!w.kacheln || !w.kacheln.size && !w.gibt) return true;
		const nr = (i, j) => (i + 512) * 1024 + (j + 512), c = this.mitte;
		for (const [x, z] of [[c.x - 60, c.z - 60], [c.x + 60, c.z + 60], [c.x, c.z]]) { const i = Math.floor(x / K), j = Math.floor(z / K); if (w.gibt && !w.gibt.has(nr(i, j))) continue; const t = w.kacheln.get(nr(i, j)); if (!t || t.zustand !== 'da' || t.unfertig) return false; }
		return true;
	}

	// ---------- Bau ----------
	baue() {
		const t0 = performance.now(), D = this.D, F = this.F, stufe = this.welt.letzteStufe?.name || 'mittel', klein = this.klein = ['minimal', 'niedrig'].includes(stufe);
		const S = this.S = talsperreStoffe(this.T?.api?.renderer || this.opt.renderer, klein), G = this.gruppe = new THREE.Group(); G.name = 'eckertalsperre';
		const sam = new Sam(S); bauMauer(sam, F, D, S); bauSchieberhaus(sam, F, D); bauSchranke(sam, F, D); bauFuss(sam, F, D);
		this.nah = sam.gruppe('talsperre-mauer'); G.add(this.nah);
		const su = new Sam(S); bauUfer(su, D); this.ufer = su.gruppe('talsperre-ufer', false, true); G.add(this.ufer);
		this.seeMesh = new THREE.Mesh(seeGeometrie(D, F), this.welt.S.wasser); this.seeMesh.name = 'talsperre-see'; this.seeMesh.frustumCulled = false; this.seeMesh.receiveShadow = false; G.add(this.seeMesh);
		this.steine = ufersteine(D, F, S, klein); G.add(this.steine);
		let sx = 0, sz = 0; for (const q of D.see.ring) { sx += q[0]; sz += q[1]; } const K = this.welt.K || 250; this.seeKachel = [Math.floor(sx / D.see.ring.length / K), Math.floor(sz / D.see.ring.length / K)];
		this.scene.add(G); this.bauMs = performance.now() - t0;
	}
}
