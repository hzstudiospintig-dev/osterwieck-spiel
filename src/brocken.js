// Brockenkuppe (30.12.2026, Wunsch: „brocken bitte auch richtig geil machen“): der Gipfel des Brocken (1141 m ü. NHN) mit allen Bauten.
// Daten: daten/brocken.json (werkzeug/brocken_erzeuge.py: LoD2, DGM1/DOM1, Luftbild, OpenStreetMap), Aussehen nach Fotos (siehe brocken_teile.js).
// Eingehängt wie Flugplatz/Sonderbauten: Konstruktor hängt boden()/blockiert() der Welt ein, lade() holt die Daten, update() läuft jedes Bild.
//   const brocken = new Brocken(welt, scene); await brocken.lade(); brocken.verbinde(T)   (T.teile.push) – oder update(dt, jetzt) selbst aufrufen
//   brocken.winter = 0…1      Raureif, Eisfahnen (Schnee legt schnee.js automatisch auf alle waagerechten Flächen der Stoffe)
//   brocken.lodIds            Kennungen der LoD2-Häuser, die der Kachelbau weglassen muss (steht auch in daten/brocken.json → lod_ids)
//   brocken.snowboardStart    { x, z, y, richtung: [dx, dz] } am nordwestlichen Plateaurand (Brettständer steht dort)
//   brocken.baumFaktor(x, z, nhn) → { erlaubt, hoehe, dichte } für die Kachelbäume (Baumgrenze, Krüppelfichten)
// Aufbau: Gebäude, Mast, Bahn, Natur sind je ein Gitter je Stoff (wenige Zeichenaufrufe); Findlinge als InstancedMesh-Blöcke; alles baut sich erst, wenn man näher als SICHT kommt.
import * as THREE from 'three';
import { Sperren } from './hoefe/bau.js';
import { Sam } from './brocken_geo.js';
import { brockenStoffe, schildTextur } from './brocken_stoffe.js';
import { bauMast, bauKuppel, bauLod, bauTurm, bauWarteDach, kleinhaus } from './brocken_teile.js';
import { bauFindlinge, bauFelsburg, bauGipfel, bauZaeune, bank, biertisch, wegweiser, tafelGruppe } from './brocken_natur.js';
import { bauGleise, bauBahnsteige, bauPrellbock, bauWeiche, stelleZug } from './brocken_bahn.js';
import { Lichter, Dampf, eisFahne } from './brocken_licht.js';
import { fuegeSperreHinzu, fuegeRechteckHinzu } from './talwiese/sperre.js';

const SICHT = 5200;   // so weit (m) ist der Mast zu sehen, das übrige weniger
// Hauptachse eines Grundrisses (flach [x, z, …]): Mitte, Winkel der Längsachse, Länge a, Breite b
function rechteck(f) {
	let mx = 0, mz = 0; const n = f.length / 2; for (let i = 0; i < f.length; i += 2) { mx += f[i]; mz += f[i + 1]; } mx /= n; mz /= n;
	let sxx = 0, sxz = 0, szz = 0; for (let i = 0; i < f.length; i += 2) { const dx = f[i] - mx, dz = f[i + 1] - mz; sxx += dx * dx; sxz += dx * dz; szz += dz * dz; }
	const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz), c = Math.cos(ang), s = Math.sin(ang); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
	for (let i = 0; i < f.length; i += 2) { const dx = f[i] - mx, dz = f[i + 1] - mz, u = dx * c + dz * s, v = -dx * s + dz * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
	return { winkel: ang, x: mx + c * (u0 + u1) / 2 - s * (v0 + v1) / 2, z: mz + s * (u0 + u1) / 2 + c * (v0 + v1) / 2, ang, c, s, a: u1 - u0, b: v1 - v0 };
}
const imVieleck = (x, z, p) => { let d = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) d = !d; return d; };

export class Brocken {
	constructor(welt, scene, opt = {}) {
		this.welt = welt; this.scene = scene; this.T = null; this.d = null; this.gruppe = null; this.nacht = 0; this.winterWert = 0;
		this.sperren = new Sperren(); this.lodIds = []; this.bereit = false; this.opt = opt; this.kamera = opt.kamera || null;
		const boden = welt.boden.bind(welt), block = welt.blockiert.bind(welt);
		welt.boden = (x, z, y, weit) => this.boden(x, z, y) || boden(x, z, y, weit);
		welt.blockiert = (x, z, r = 0.35, y) => this.blockiert(x, z, r, y) || block(x, z, r, y);
	}
	verbinde(T) { this.T = T; T?.teile?.push(this); }
	async lade(url = 'daten/brocken.json') {
		this.d = await (await fetch(url)).json(); this.lodIds = this.d.lod_ids;
		const g = this.d.gipfel; this.mx = g.x; this.mz = g.z; this.box = [g.x - 440, g.z - 440, g.x + 440, g.z + 440];
		this.sperrenBauen(); this.bewuchsSperren(); this.bereit = true;
	}
	// Bäume, Büsche und Gras der Welt (Kachelbau und Live-Bewuchs rund um die Kamera) lassen Gebäude, Mast, Gleise, Brockenuhr und Vorplätze frei
	bewuchsSperren() {
		const d = this.d, G = 180 / Math.PI;
		for (const b of d.bauten) {
			if (b.art === 'flach') continue; if (b.art === 'mast') { fuegeSperreHinzu(b.x, b.z, 10); continue; }
			for (const f of b.f || []) { const R = rechteck(f); fuegeRechteckHinzu(R.x, R.z, R.a + 5, R.b + 5, -R.ang * G); }
		}
		for (const gl of d.gleise) for (let i = 0; i + 3 < gl.p.length; i += 8) { const x0 = gl.p[i], z0 = gl.p[i + 1], x1 = gl.p[Math.min(gl.p.length - 2, i + 8)], z1 = gl.p[Math.min(gl.p.length - 1, i + 9)], l = Math.hypot(x1 - x0, z1 - z0); if (l < 1 || Math.hypot(x0 - this.mx, z0 - this.mz) > 450) continue; fuegeRechteckHinzu((x0 + x1) / 2, (z0 + z1) / 2, l + 3, 7, -Math.atan2(z1 - z0, x1 - x0) * G); }
		const u = d.flaechen.brockenuhr; if (u) { let sx = 0, sz = 0; for (let i = 0; i < u.length; i += 2) { sx += u[i]; sz += u[i + 1]; } fuegeSperreHinzu(sx / (u.length / 2), sz / (u.length / 2), 23); }
		const bf = d.bauten.find(b => b.art === 'bahnhof'), R = rechteck(bf.f.flat()); fuegeRechteckHinzu(R.x + R.s * (R.b / 2 + 6), R.z - R.c * (R.b / 2 + 6), R.a + 14, 9, -R.ang * G); // Tischreihen vor dem Bahnhof
		const s = d.snowboard; fuegeSperreHinzu(s.x, s.z, 4);
	}
	get snowboardStart() { const s = this.d?.snowboard; return s && { x: s.x, z: s.z, y: s.nhn - this.d.ref.h0, richtung: s.richtung }; }
	get winter() { return this.winterWert; }
	set winter(v) { this.winterWert = Math.max(0, Math.min(1, v)); this.winterSetzen?.(this.winterWert); }

	// ---------- Baumgrenze (für den Kachelbau) ----------
	// nhn = Höhe des Orts ü. NHN. erlaubt = false auf der offenen Gipfelheide (Polygon baumgrenze.frei) und über 1150 m; hoehe/dichte = Faktoren für Baumhöhe und Anzahl
	baumFaktor(x, z, nhn) {
		const b = this.d?.baumgrenze; if (!b) return { erlaubt: true, hoehe: 1, dichte: 1 };
		if (imVieleck(x, z, b.frei)) return { erlaubt: false, hoehe: 0, dichte: 0 };
		const st = b.stufen; if (nhn <= st[0][0]) return { erlaubt: true, hoehe: 1, dichte: 1 };
		for (let i = 1; i < st.length; i++) if (nhn <= st[i][0]) { const t = (nhn - st[i - 1][0]) / (st[i][0] - st[i - 1][0]); return { erlaubt: st[i][2] > 0 || t < 0.5, hoehe: st[i - 1][1] + (st[i][1] - st[i - 1][1]) * t, dichte: st[i - 1][2] + (st[i][2] - st[i - 1][2]) * t }; }
		return { erlaubt: false, hoehe: 0, dichte: 0 };
	}

	// ---------- Kollision ----------
	imKasten(x, z, r = 0) { const b = this.box; return !!b && x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r; }
	boden(x, z, y) { return null; }
	blockiert(x, z, r, y) { if (!this.bereit || !this.imKasten(x, z, 3)) return null; return this.sperren.pruefe(x, z, r); }
	sperrenBauen() {
		const S = this.sperren, d = this.d;
		for (const b of d.bauten) {
			if (b.art === 'mast') { S.kreis(b.x, b.z, 4.4, { haus: true, oben: b.g + 130, top: b.g + 130 }); continue; }
			if (b.art === 'flach') continue;
			for (const f of b.f || []) S.vieleck(f, { haus: true, oben: b.oben, top: b.oben });
		}
		const g = d.gipfel; for (const [dx, dz, r] of [[0, 0, 1.6], [1.6, 0.9, 1.1], [-1.1, 1.3, 0.9], [0.3, -0.6, 0.8]]) S.kreis(g.x + dx, g.z + dz, r, { mauer: true, oben: g.nhn - d.ref.h0 + 2.2, top: g.nhn - d.ref.h0 + 2.2 });
		for (const f of d.felsburgen) S.kreis(f.x, f.z, 2.6 * f.groesse, { mauer: true, oben: 1e4, top: 1e4 });
		for (const s of d.steine) if (Math.min(s[2], s[3]) > 1.9 && s[5] > 0.9) S.kreis(s[0], s[1], Math.min(s[2], s[3]) * 0.36, { mauer: true, oben: 1e4, top: 1e4 }); // große Findlinge
		for (const m of d.mauern) for (let i = 0; i + 3 < m.p.length; i += 2) S.strecke(m.p[i], m.p[i + 1], m.p[i + 2], m.p[i + 3], 0.4, { mauer: true, oben: 1e4, top: 1e4 });
	}

	// ---------- jedes Bild ----------
	update(dt, jetzt) {
		if (!this.bereit) return;
		const kam = this.kamera || this.T?.api?.camera?.position; if (!kam) return;
		const d = Math.hypot(kam.x - this.mx, kam.z - this.mz);
		if (!this.gruppe) { if (d > SICHT || (this.T && this.T.api.zustand() !== 'spiel') || !this.kachelnDa()) return; this.baue(); }
		this.gruppe.visible = d < SICHT; if (!this.gruppe.visible) return;
		this.nah.visible = d < 1700; this.natur.visible = d < 1300; this.findlinge.visible = d < (this.klein ? 450 : 800); if (this.findlinge.visible) { const R = this.klein ? 260 : 520; for (const c of this.findlinge.userData.chunks) c.visible = Math.hypot(kam.x - c.userData.mx, kam.z - c.userData.mz) < R; } this.tafeln.visible = d < 240; this.gleisGruppe.visible = d < 1500; if (this.zug) this.zug.visible = d < 800;
		const an = Math.min(1, Math.max(0, ((this.welt.S?.laterne?.emissiveIntensity ?? this.opt.nachtWert ?? 0) - 0.4) / 1.2));
		if (an !== this.nacht) { this.nacht = an; const S = this.S; S.glas.emissiveIntensity = an * 0.55; S.glasHell.emissiveIntensity = an * 0.7; S.glasFront.emissiveIntensity = an * 0.9; S.lampe.emissiveIntensity = an; }
		this.lichter.update(an, jetzt, d);
		if (d < 700 && this.dampf) { this.dampf.p.visible = true; this.dampf.update(dt, [0.8, -0.6]); } else if (this.dampf) this.dampf.p.visible = false;
		// zwei gedämpfte Strahler am Hoteleingang und am Bahnsteig (nur im Dunkeln und nah)
		if (an > 0.05 && d < 300 && this.T?.licht) for (const l of this.strahler) { l.staerke = l.basis * an; this.T.licht.push(l); }
	}
	// Stehen die Kacheln unter dem Gipfel (Gelände geladen)? Im Test ohne Kacheln der Welt: immer ja.
	kachelnDa() {
		const w = this.welt, K = w.K || 250; if (!w.kacheln || !w.kacheln.size && !w.gibt) return true;
		const g = this.d.gipfel, nr = (i, j) => (i + 512) * 1024 + (j + 512);
		for (const [x, z] of [[g.x - 120, g.z - 120], [g.x + 220, g.z - 120], [g.x - 120, g.z + 150], [g.x + 220, g.z + 150], [g.x, g.z]]) { const i = Math.floor(x / K), j = Math.floor(z / K); if (w.gibt && !w.gibt.has(nr(i, j))) continue; const t = w.kacheln.get(nr(i, j)); if (!t || t.zustand !== 'da' || t.unfertig) return false; }
		return true;
	}

	// ---------- Bau ----------
	baue() {
		const t0 = performance.now(), d = this.d, stufe = this.welt.letzteStufe?.name || 'mittel', klein = this.klein = ['minimal', 'niedrig'].includes(stufe), hy = (x, z) => this.welt.hoehe(x, z);
		const S = this.S = brockenStoffe(this.T?.api?.renderer || this.opt.renderer, klein), G = this.gruppe = new THREE.Group(); G.name = 'brocken';
		const eis = new Sam(S), tafeln = [], sb = new Sam(S), sn = new Sam(S);
		// Mast: eigene Gruppe, von weither sichtbar
		const sm = new Sam(S), mast = d.bauten.find(b => b.art === 'mast'); this.mastInfo = bauMast(sm, mast, eis); this.fern = sm.gruppe('brocken-mast'); G.add(this.fern);
		// Gebäude
		for (const b of d.bauten) {
			if (b.art === 'mast' || b.art === 'flach') continue;
			if (b.f?.length) b.achse = rechteck(b.f.flat()).winkel;
			bauLod(sb, b);
			if (b.art === 'warte') bauWarteDach(sb, b, tafeln);
			const k = d.kuppeln.find(k => k.id === b.id);
			if (b.turm) bauTurm(sb, b.turm, k, eis); else if (b.art === 'haus' && k) bauKuppel(sb, k);
		}
		this.beschriften(tafeln, hy);
		// Bahn
		const sg = new Sam(S), bahn = bauGleise(sg, d, hy, [this.mx + 150, this.mz - 60], klein ? 330 : 440, klein ? 1.5 : 0.9);
		bauBahnsteige(sg, d, bahn.gleise, hy);
		for (const p of bahn.prell) { const g = bahn.gleise.find(q => q.id === p.gl.id), n = g.L.length, a = p.ende === 'b' ? g.L[n - 1] : g.L[0], b = p.ende === 'b' ? g.L[n - 3] : g.L[2]; bauPrellbock(sg, a[0], hy(a[0], a[1]) + 0.13, a[1], Math.atan2(-(a[1] - b[1]), a[0] - b[0])); }
		for (const w of bahn.weichen) bauWeiche(sg, w.x, hy(w.x, w.z) + 0.13, w.z);
		this.bahn = bahn; this.gleisGruppe = sg.gruppe('brocken-gleise'); G.add(this.gleisGruppe);
		const g1 = bahn.gleise.find(g => g.ref === '1'); this.zug = null; if (g1) { this.zug = stelleZug(S, g1, 4); G.add(this.zug); }
		// Natur und Ausstattung
		bauGipfel(S, sn, d, hy, tafeln); bauZaeune(sn, d, hy);
		d.felsburgen.forEach((f, i) => bauFelsburg(S, sn, f, hy, 40 + i * 17));
		this.ausstattung(sn, tafeln, hy);
		this.natur = sn.gruppe('brocken-natur'); G.add(this.natur); this.tafeln = tafelGruppe(tafeln); G.add(this.tafeln);
		this.findlinge = bauFindlinge(S, d.steine, hy, stufe); G.add(this.findlinge);
		this.nah = sb.gruppe('brocken-bauten'); G.add(this.nah);
		// Winter: Raureif auf Tafeln dazu, dann ein Gitter im Stoff `eis`
		for (const t of tafeln) if (!t.flach) { const c = Math.cos(t.ry), s = Math.sin(t.ry); eis.box('eis', t.x, t.y + t.h / 2 + 0.03, t.z, t.w + 0.08, 0.07, 0.12, t.ry); eisFahne(eis, t.x - t.w / 2 * Math.abs(c) - 0.05, t.y + t.h / 2, t.z, 0.35 + t.w * 0.2, 0.05, 0.1); }
		this.eisGruppe = eis.gruppe('brocken-eis', false, false); this.eisGruppe.visible = false; G.add(this.eisGruppe);
		this.winterSetzen = v => { this.S.eis.opacity = Math.min(0.5, v * 0.55); this.S.eisFest.opacity = Math.min(0.95, v * 1.2); this.eisGruppe.visible = v > 0.02; }; this.winterSetzen(this.winterWert);
		// Lichter, Dampf
		this.lichterBauen(hy); G.add(this.lichter.G);
		this.scene.add(G); this.bauMs = performance.now() - t0;
	}
	// Schilder an den Gebäuden (Maße aus dem Grundriss, Text nach Foto: Brockenhotel, Brockenhaus, Bahnhof)
	beschriften(tafeln, hy) {
		const d = this.d, tx = (zeilen, o) => schildTextur(zeilen, o);
		const hotel = d.bauten.find(b => b.art === 'hotel'), t = hotel.turm, c = Math.cos(t.dreh * Math.PI / 180), s = Math.sin(t.dreh * Math.PI / 180), sa = (t.b - 3.0) / 2 + 0.12;
		// Brockenhotel am Turmfuß (Südseite), Lage im Drehrahmen des Turms
		tafeln.push({ x: t.x + s * sa, y: t.y0 + 8.4, z: t.z + c * sa, ry: t.dreh * Math.PI / 180, w: 4.4, h: 0.8, tex: tx([['BROCKENHOTEL', 74]], { grund: '#2a2a2c', schrift: '#f3efe2', rand: '#c7a45a', breite: 512, hoehe: 96 }) });
		const SW = d.bauten.find(b => b.id === '0003uAVX'), bf = d.bauten.find(b => b.art === 'bahnhof'), bh = d.bauten.find(b => b.art === 'haus'), R = rechteck(bf.f.flat());
		// Touristensaal / Brockenherberge an den Flügeln (Lage nach Luftbild geschätzt)
		tafeln.push({ x: -6310, y: SW.g + 6.2, z: 18788.5, ry: 0, w: 3.6, h: 0.6, tex: tx([['Brockenherberge', 58]], { grund: '#e8e2d2', schrift: '#2e2a24', rand: '#6c5030', breite: 512, hoehe: 90 }) });
		tafeln.push({ x: -6286, y: SW.g + 5.0, z: 18748.2, ry: 0, w: 3.2, h: 0.55, tex: tx([['Touristensaal', 58]], { grund: '#e8e2d2', schrift: '#2e2a24', rand: '#6c5030', breite: 512, hoehe: 90 }) });
		const rh = rechteck(bh.f.flat());
		tafeln.push({ x: rh.x + 4, y: bh.g + 4.4, z: bh.f[0] && Math.max(...bh.f.flat().filter((v, i) => i % 2)) + 0.12, ry: 0, w: 4.2, h: 0.9, tex: tx([['BROCKENHAUS', 70], ['Nationalpark Harz', 40]], { grund: '#2f4a3a', schrift: '#f3efe2', rand: '#f3efe2', breite: 512, hoehe: 120 }) });
		// Bahnhofsschild zum Bahnsteig hin (Osten)
		const out = [-R.s, R.c], seite = out[0] > 0 ? 1 : -1;
		tafeln.push({ x: R.x + seite * out[0] * (R.b / 2 + 0.1), y: bf.g + 4.6, z: R.z + seite * out[1] * (R.b / 2 + 0.1), ry: Math.atan2(seite * out[0], seite * out[1]), w: 4.6, h: 0.9, tex: tx([['BROCKEN', 80], ['1125 m ü. NN · HSB', 34]], { grund: '#f1eee2', schrift: '#241f1a', rand: '#241f1a', breite: 512, hoehe: 110 }) });
		// Wegweiser an den Pfadkreuzungen (geschätzt: Brockenstraße, Goetheweg, Eckerlochstieg)
		const sx = this.mx - 28, sz = this.mz + 10;
		tafeln.push({ x: sx, y: hy(sx, sz) + 1.7, z: sz, ry: 0.6, w: 1.0, h: 0.28, tex: tx([['Brockenhaus 0,2 km', 36]], { grund: '#e3b92b', schrift: '#2a2118', rand: '#2a2118', breite: 256, hoehe: 70 }) });
	}
	// Bänke, Biertische, Laternen, Hütte im Brockengarten, Brettständer
	ausstattung(sn, tafeln, hy) {
		const d = this.d, bf = d.bauten.find(b => b.art === 'bahnhof'), R = rechteck(bf.f.flat()); this.bahnhof = R; this.laternen = [];
		for (let k = 0; k < 2; k++) for (let i = 0; i < 11; i++) { const u = (i - 5) * 2.6 + 4, v = -(R.b / 2 + 4.5 + k * 3.4), x = R.x + R.c * u - R.s * v, z = R.z + R.s * u + R.c * v; biertisch(sn, x, hy(x, z), z, -R.ang); }
		const g = d.gipfel; for (let i = 0; i < 5; i++) { const a = 3.4 + i * 0.5, x = g.x + Math.sin(a) * 27, z = g.z - Math.cos(a) * 27; bank(sn, x, hy(x, z), z, a); }
		// Hütte im Brockengarten (Luftbild: blaugraues Dach, ca. 8 × 4,5 m)
		const hx = -6140.4, hz = 18916.6; kleinhaus(sn, hx, hy(hx, hz) - 0.1, hz, 8.0, 4.5, 2.5, -0.45, 'holzdunkel', 'farbe', 0xffffff, 0x64707a);
		// Laternen: Hotelvorplatz und Bahnsteig
		const lamp = (x, z) => { const y = hy(x, z); sn.kiste('schwarz', x, y, z, 0.1, 4.2, 0.1); sn.box('schwarz', x + 0.3, y + 4.2, z, 0.7, 0.06, 0.12); sn.box('lampe', x + 0.6, y + 4.12, z, 0.24, 0.1, 0.18); this.laternen.push([x + 0.6, y + 4.05, z]); };
		const t = d.bauten.find(b => b.art === 'hotel').turm; for (let i = 0; i < 6; i++) lamp(t.x + 13 + i * 6, t.z + 15 + (i % 2) * 1.5);
		const out = [-R.s, R.c], seite = out[0] > 0 ? 1 : -1; for (let i = 0; i < 9; i++) { const u = (i - 4) * 4.4; lamp(R.x + R.c * u + seite * out[0] * (R.b / 2 + 2.6), R.z + R.s * u + seite * out[1] * (R.b / 2 + 2.6)); }
		// Brettständer am Snowboard-Start (nordwestlicher Plateaurand): Holzrahmen mit sechs Brettern, Tafel zum Plateau hin
		if (this.opt.brettstaender !== false) {
		const sbd = d.snowboard, bx = sbd.x, bz = sbd.z, by = hy(bx, bz), ry = Math.atan2(sbd.richtung[0], sbd.richtung[1]), U = [Math.cos(ry), -Math.sin(ry)];
		sn.box('holz', bx, by + 1.0, bz, 3.1, 0.1, 0.1, ry, 0xb89a68); sn.box('holz', bx, by + 0.22, bz, 3.1, 0.08, 0.5, ry, 0xb89a68);
		for (const u of [-1.45, 1.45]) sn.kiste('holz', bx + U[0] * u, by - 0.1, bz + U[1] * u, 0.12, 1.25, 0.12, ry, 0xb89a68);
		[0xd8482b, 0x2a6fc0, 0xf2f1ec, 0x1d1d1f, 0xe8b81c, 0x3a9a5a].forEach((c, i) => { const u = -1.2 + i * 0.48; sn.box('farbe', bx + U[0] * u, by + 0.98, bz + U[1] * u, 0.25, 1.5, 0.04, ry, c, -0.1); });
		tafeln.push({ x: bx, y: by + 2.2, z: bz, ry: ry + Math.PI, w: 1.8, h: 0.5, tex: schildTextur([['SNOWBOARD-START', 52], ['Brocken 1142 m', 40]], { grund: '#1f4f86', schrift: '#f4f1e8', rand: '#f4f1e8', breite: 512, hoehe: 120 }) });
		sn.kiste('holz', bx, by - 0.1, bz, 0.1, 2.3, 0.1, ry, 0xb89a68);
		}
	}
	lichterBauen(hy) {
		const d = this.d, L = this.lichter = new Lichter(this.scene), fest = [], blink = [], warm = this.laternen.slice();
		const m = this.mastInfo; for (const l of m.lichter) { if (l.art === 'blink') blink.push([l.x, l.y, l.z]); else if (l.r > 0) for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2; fest.push([l.x + Math.cos(a) * l.r, l.y, l.z + Math.sin(a) * l.r]); } else fest.push([l.x, l.y, l.z]); }
		for (const k of [0, 1, 2, 3]) { const a = k / 4 * Math.PI * 2; fest.push([d.bauten.find(b => b.art === 'mast').x + Math.cos(a) * 9.8, m.platten[4] + 0.4, d.bauten.find(b => b.art === 'mast').z + Math.sin(a) * 9.8]); }
		L.setze('fest', fest); L.setze('blink', blink); L.setze('warm', warm);
		const t = d.bauten.find(b => b.art === 'hotel').turm;
		this.strahler = [[t.x + 10, t.y0 + 5.5, t.z + 24], [this.bahnhof.x, hy(this.bahnhof.x, this.bahnhof.z) + 5, this.bahnhof.z + 12]].map(([x, y, z]) => ({ p: new THREE.Vector3(x, y, z), farbe: 0xffe2b8, basis: 30, staerke: 0, weit: 26 }));
		// Dampf der Lok: Schlot und Zylinder (Lok steht im Kopf der Gleisgruppe)
		this.dampf = null; const z = this.zug; if (z) {
			const lok = z.children.find(c => c.userData.lok), q = new THREE.Vector3(3.7, 3.8, 0).applyEuler(lok.rotation).add(lok.position), q2 = new THREE.Vector3(2.9, 0.9, 0.8).applyEuler(lok.rotation).add(lok.position);
			this.dampf = new Dampf([{ x: q.x, y: q.y, z: q.z, hoch: 6, rate: 0.12, alpha: 0.32, gross: 1.4 }, { x: q2.x, y: q2.y, z: q2.z, hoch: 1.8, rate: 0.35, alpha: 0.18, gross: 0.7 }]); this.gruppe.add(this.dampf.p);
		}
	}
}
