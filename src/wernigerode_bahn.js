// Wernigerode, Paket „bahn“ (31.12.2026): Westerntorturm mit Durchgang, HSB-Bahnhof Westerntor, HSB-Betriebswerk (Lokschuppen, Werkstatt, Stellwerk, Drehscheibe, Kohlenbansen),
// Bahnhof Wernigerode (Empfangsgebäude, Vorplatz, Bushaltebuchten) und die drei Kirchen (wernigerode_bahn_kirchen.js).
// Form und Maße aus den LoD2-Wänden/-Dächern (daten/wernigerode.json), Aussehen nach Commons-Fotos (nur angesehen, Quellen: stand_wr_bahn.md). Tabs, Kommentare deutsch.
// Aufbau: M (Masse: Wände mit echten Öffnungen und Laibungen, Dächer) → c.fern (sichtbar bis 9 km), D (Details: Glas, Rahmen, Türen, Schilder, Lampen) → c.nah.
// Bewegtes (Uhren, Dampf) rechnet nur aus Date.now() → für alle Mitspieler gleich.
import * as THREE from 'three';
import { Sam, wandAchsen, newell, imVieleck2, baueDach } from './brocken_geo.js';
import { brockenStoffe, schildTextur } from './brocken_stoffe.js';
import { pflasterGeo } from './wernigerode_teile.js';
import { bahnStoffe, uhrenAktualisieren, SamA } from './wernigerode_bahn_stoffe.js';
import { bauLok, bauWagen, posAuf, laenge, glatt } from './brocken_bahn.js';
import kirchen from './wernigerode_bahn_kirchen.js';
import { wand, rechteck, ST, imPoly2 } from './wernigerode_bahn_bau.js';
import { hsbBahnhof, dampfUpdate, dampfMesh } from './wernigerode_bahn_hsb.js';
import { lokeinsatzstelle, bwWesterntor, hsbBahnsteigUndSignale, bwUpdate, WT_IDS } from './wernigerode_bahn_bw.js';
import { dbBahnhof } from './wernigerode_bahn_db.js';
import { dampflokwerkstatt, DLW_OSM_ID } from './wernigerode_bahn_dlw.js';
import { busbahnhof } from './wernigerode_bahn_bus.js';
import { gleishalle, HALLE_IDS } from './wernigerode_bahn_halle.js';
import { bahnuebergaenge } from './wernigerode_bahn_quer.js';

const G = 180 / Math.PI, PI = Math.PI;
const IDS_TOR = '0003Qyds';

// ============================================================ Westerntorturm ============================================================
// Nach Commons-Fotos „Wernigerode - Westerntorturm 01“, „Stadttor Wernigerode“, „Near the westerntor“: Bruchstein rotbraun-grau, Rundbogendurchgang,
// mittig ein kleines Spitzbogenfenster, darüber zwei Schießscharten; oben ein vorkragendes Schiefergeschoss mit vier Eck-Spitztürmchen,
// darauf die schlanke achtseitige Schieferspitze mit goldener Kugel und Wetterfahne. Efeu an der Süd-/Ostseite, Mauerreste am Turm.
function westerntor(W, c, M, D) {
	const S = ST.S, b = W.d.bauten.find(q => q.id === IDS_TOR); if (!b) return;
	const R = rechteck(b.f[0]), g = b.g, hy = c.hoehe, ringe = b.f.filter(f => f.length >= 6);
	const oben = b.oben - g, ytop = 141.8 - g;   // Steinkörper bis 141.8 m ü. NHN (LoD2), darüber Schiefergeschoss und Spitze
	const loc = (u, v) => [R.x + u * R.c - v * R.s, R.z + u * R.s + v * R.c];
	// Anstrahlung nachts: Stein und Schiefer leuchten am Fuß warm und blenden nach oben aus
	S.bruchRotTor = S.anstrahl('bruchRot', g + 6, g + 34); S.schieferTor = S.anstrahl('schieferHell', g + 14, g + 38);
	// --- Körper aus den vier LoD2-Wänden, mit Durchgang und Fensterchen
	for (const w of b.w) {
		let P = []; for (let i = 0; i < w.length; i += 3) P.push([w[i], w[i + 1], w[i + 2]]);
		if (Math.max(...P.map(p => p[1])) > g + 25) continue;               // Helmdreiecke ersetzt die eigene Spitze
		const n = newell(P), hn = Math.hypot(n[0], n[2]); let cx = 0, cz = 0; for (const p of P) { cx += p[0]; cz += p[2]; } cx /= P.length; cz /= P.length;
		if (hn > 0.3 && ringe.some(r => imPoly2(cx + n[0] / hn * 0.25, cz + n[2] / hn * 0.25, r))) P = P.slice().reverse();
		wand(M, D, P, {
			zonen: [[Infinity, 'bruchRotTor', 0xffffff]], fuss: 1.6, basis: g,
			oeff: I => {
				const lang = I.L > 7.5, um = (I.umin + I.umax) / 2, o = [];
				if (lang) {
					o.push({ u0: um - 1.95, y0: I.ymin + 0.004, w: 3.9, h: 4.4, bogen: 'rund', tiefe: 3.3, art: 'durchgang', kein: 'boden' });
					o.push({ u0: um - 0.3, y0: I.ymin + 7.6, w: 0.62, h: 1.7, bogen: 'spitz', tiefe: 0.9, art: 'luke', glas: 'glasC' });
					o.push({ u0: um - 0.45, y0: I.ymin + 14.4, w: 0.22, h: 0.85, tiefe: 0.7, art: 'luke' }); o.push({ u0: um + 0.4, y0: I.ymin + 16.6, w: 0.22, h: 0.85, tiefe: 0.7, art: 'luke' });
				} else {
					o.push({ u0: um - 0.12, y0: I.ymin + 10.5, w: 0.24, h: 0.9, tiefe: 0.7, art: 'luke' }); o.push({ u0: um - 0.28, y0: I.ymin + 7.2, w: 0.56, h: 1.3, bogen: 'spitz', tiefe: 0.8, art: 'luke', glas: 'glasC' });
					o.push({ u0: um - 0.12, y0: I.ymin + 15.6, w: 0.24, h: 0.9, tiefe: 0.7, art: 'luke' });
				}
				return o;
			},
		});
	}
	// Gesims unter dem Schiefergeschoss und Kragsteine
	const a2 = R.a / 2, b2 = R.b / 2;
	for (const [lu, lv, du, dv] of [[0, b2 + 0.08, R.a + 0.3, 0.34], [0, -b2 - 0.08, R.a + 0.3, 0.34], [a2 + 0.08, 0, 0.34, R.b + 0.3], [-a2 - 0.08, 0, 0.34, R.b + 0.3]]) { const [x, z] = loc(lu, lv); M.box('sandstein', x, g + ytop - 0.18, z, du, 0.36, dv, -R.ang, 0xd8d0c0); }
	// Schiefergeschoss (kragt 0,3 m vor), vier Fenster, vier Eck-Spitztürmchen
	const sh = 4.1, y1 = g + ytop;
	{ const [x, z] = loc(0, 0); M.box('schieferTor', x, y1 + sh / 2 + 0.02, z, R.a + 0.55, sh, R.b + 0.55, -R.ang, 0xffffff); }
	{ const [x, z] = loc(0, 0); M.box('schieferTor', x, y1 - 0.0, z, R.a + 0.6, 0.12, R.b + 0.6, -R.ang, 0x9a9a9a); }
	for (const [lu, lv, rot] of [[0, b2 + 0.3, 0], [0, -b2 - 0.3, PI], [a2 + 0.3, 0, -PI / 2], [-a2 - 0.3, 0, PI / 2]]) {
		const [x, z] = loc(lu, lv), ry = -R.ang + rot, nx = Math.sin(ry), nz = Math.cos(ry);
		D.box('farbe', x + nx * 0.02, y1 + 2.1, z + nz * 0.02, 0.8, 0.8, 0.07, ry, 0x2e2a26);
		D.box('farbe', x + nx * 0.04, y1 + 2.1, z + nz * 0.04, 0.6, 0.6, 0.05, ry, 0x151719);
	}
	for (const [lu, lv] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
		const [x, z] = loc(lu * (a2 - 0.25), lv * (b2 - 0.25));
		M.box('schieferTor', x, y1 + sh + 0.6, z, 1.35, 1.2, 1.35, -R.ang, 0xffffff);
		M.cyl('schieferTor', x, y1 + sh + 1.2, z, 0.98, 0.03, 2.9, 4, 0xffffff, false, PI / 4 - R.ang);
		D.kugel('farbe', x, y1 + sh + 4.15, z, 0.1, 8, 0xd7b24a);
	}
	// achtseitige Spitze mit leichtem Knick (unten steiler Sockel), goldene Kugel, Stange und Wetterfahne
	const [sx, sz] = loc(0, 0), yb = y1 + sh;
	M.cyl('schieferTor', sx, yb, sz, 3.05, 2.35, 3.6, 8, 0xffffff, false, PI / 8 - R.ang);
	M.cyl('schieferTor', sx, yb + 3.55, sz, 2.35, 0.12, 12.0, 8, 0xffffff, false, PI / 8 - R.ang);
	for (let k = 0; k < 8; k++) { const a = PI / 8 - R.ang + k * PI / 4 + PI / 8; D.box('farbe', sx + Math.sin(a) * 1.2, yb + 3.3, sz + Math.cos(a) * 1.2, 0.04, 9.6, 0.05, a, 0x24262b, 0, 0); }
	D.kugel('farbe', sx, yb + 15.75, sz, 0.3, 14, 0xd7b24a, 1);
	D.cyl('farbe', sx, yb + 15.9, sz, 0.035, 0.02, 2.1, 6, 0x303236);
	D.box('farbe', sx + 0.28, yb + 17.5, sz, 0.6, 0.34, 0.025, -R.ang + 0.6, 0x1a1b1d); D.kugel('farbe', sx, yb + 17.95, sz, 0.07, 6, 0xd7b24a);
	// Efeu: Ost- und Südseite (Flecken, Alpha), nach Foto
	const efeu = (lu, lv, rot, ub, y0, bw, bh, dz = 0.07) => {
		const ry = -R.ang + rot, ex = Math.cos(ry), ez = -Math.sin(ry), nx = Math.sin(ry), nz = Math.cos(ry), mk = u => { const [x, z] = loc(lu, lv); return [x + ex * u + nx * dz, z + ez * u + nz * dz]; };
		if (mk(ub)[1] < mk(-ub)[1]) ub = -ub;                                   // Efeu wächst an der Südseite (größeres z)
		const [x, z] = mk(0), y = g + y0, P = (u, v) => [x + ex * (ub + u), y + v, z + ez * (ub + u)]; const Q = (u, v) => { const p = P(u, v); p[0] += nx * dz; p[2] += nz * dz; return p; };
		D.vier('efeu', Q(-bw / 2, 0), Q(bw / 2, 0), Q(bw / 2, bh), Q(-bw / 2, bh), [0, 0], [1, 0], [1, 1], [0, 1], 0xffffff); };
	const ostV = loc(0, 1)[0] > loc(0, -1)[0] ? 1 : -1, suedU = loc(1, 0)[1] > loc(-1, 0)[1] ? 1 : -1;
	efeu(0, ostV * b2, ostV > 0 ? 0 : PI, 3.0, 0.2, 3.0, 9.0); efeu(0, ostV * b2, ostV > 0 ? 0 : PI, 3.4, 0.0, 2.2, 4.5, 0.09);
	efeu(suedU * a2, 0, suedU > 0 ? -PI / 2 : PI / 2, 1.5, 0.0, 4.4, 8.5); efeu(suedU * a2, 0, suedU > 0 ? -PI / 2 : PI / 2, 2.2, 0.0, 3.0, 5.0, 0.09);
	// Mauerreste (Bruchstein mit Efeu) an der Süd- und Nordseite, geschätzt nach den Fotos
	const stub = (lu, len, hoeh) => {
		const dir = lu > 0 ? 1 : -1, a0 = loc(dir * (a2 - 0.3), 0), a1 = loc(dir * (a2 + len), 0); const L = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]), n = Math.ceil(L / 2.5);
		for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, tm = (t0 + t1) / 2, x = a0[0] + (a1[0] - a0[0]) * tm, z = a0[1] + (a1[1] - a0[1]) * tm, l = L / n + 0.04, yb2 = hy(x, z), top = Math.max(yb2 + hoeh - 0.6 * tm, yb2 + 2.0);
			M.box('bruchRot', x, (top + yb2 - 1.2) / 2, z, l, top - yb2 + 1.2, 0.95, -R.ang, 0xe8e0d4); M.box('sandstein', x, top + 0.09, z, l, 0.18, 1.15, -R.ang, 0xc9c0ae); }
		W.sperren.strecke(a0[0], a0[1], a1[0], a1[1], 0.5, { haus: true, oben: g + hoeh, top: g + hoeh });
		const mid = [(a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2], ryS = Math.atan2(a1[0] - a0[0], a1[1] - a0[1]);
		for (const side of [-1, 1]) { const nx = Math.cos(ryS) * side, nz = -Math.sin(ryS) * side, ex = Math.sin(ryS), ez = Math.cos(ryS), y = hy(mid[0], mid[1]) + 0.3, bw = L * 0.55, bh = Math.min(hoeh - 0.5, 3.6), dz = 0.52;
			const P = (u, v) => [mid[0] + ex * u + nx * dz, y + v, mid[1] + ez * u + nz * dz]; D.vier('efeu', P(-bw / 2, 0), P(bw / 2, 0), P(bw / 2, bh), P(-bw / 2, bh), side > 0 ? [0, 0] : [1, 0], side > 0 ? [1, 0] : [0, 0], side > 0 ? [1, 1] : [0, 1], side > 0 ? [0, 1] : [1, 1], 0xffffff); }
	};
	stub(suedU, 13, 4.6); stub(-suedU, 6.5, 4.2);
	// Pflaster im Durchgang und davor (Kopfstein, Fahrbahn und Gehweg führen durch)
	{ const p = []; for (const [u, v] of [[-1.95, -b2 - 3.5], [1.95, -b2 - 3.5], [1.95, b2 + 3.5], [-1.95, b2 + 3.5]]) p.push(...loc(u, v)); const geo = pflasterGeo(p, null, hy, 0.045); D.geo('kopf', geo, null, 0xe8e4dc); }
	// Kollision: die beiden Pfeiler seitlich des Durchgangs, Durchgang selbst frei
	const tb = 1.95, hl = (R.a - 3.9) / 4;
	for (const s of [-1, 1]) W.sperren.kasten(R.x + R.c * s * (tb + hl), R.z + R.s * s * (tb + hl), hl, R.b / 2, -R.ang * G, { haus: true, oben: b.oben, top: b.oben });
	// Strahler am Fuß (nachts): vier kleine Scheinwerferkästen auf dem Pflaster
	for (const [lu, lv] of [[-a2 - 1.6, b2 + 2.2], [a2 + 1.6, b2 + 2.2], [-a2 - 1.6, -b2 - 2.2], [a2 + 1.6, -b2 - 2.2]]) { const [x, z] = loc(lu, lv); D.box('farbe', x, hy(x, z) + 0.12, z, 0.35, 0.22, 0.3, -R.ang, 0x2b2d30); D.box('lampeA', x, hy(x, z) + 0.26, z, 0.26, 0.04, 0.22, -R.ang, 0xffffff); }
}

// ============================================================ Teil-Schnittstelle ============================================================
const teile = [kirchen];
export default {
	ids: [...WT_IDS, ...HALLE_IDS, IDS_TOR, '0003PAZo', '0003Qfgm', '00072W19', '0003PAPp', '0003Qfgf', '0003Qflb', '0003Qfic', '0003Qflc', '0003Qfl9', '0003PAQd', ...kirchen.ids],
	*baue(W, c) {   // Generator: gibt nach jedem Abschnitt ab (Bau in Häppchen, siehe wernigerode.js)
		const t0 = performance.now(), S = ST.S = bahnStoffe(W.opt.renderer || W.T?.api?.renderer, c.klein, { ...brockenStoffe(W.opt.renderer || W.T?.api?.renderer, c.klein), ...W.S });
		S.leuchten.length = 0; W.S.schotter.side = THREE.DoubleSide; W.S.schwelle.side = THREE.DoubleSide;   // Gleisbett des Gemeinschaftsbaus: von oben sichtbar machen (Windung der Bänder)
		ST.W = W; ST.c = c; ST.hy = c.hoehe; ST.klein = c.klein; ST.D = null; ST.platten = []; ST.puffs = null; ST.dampf = []; ST.dampfMesh = null; ST.lichter = []; ST.sperren = W.sperren;
		const M = new SamA(S), D = new SamA(S); ST.M = M; ST.D = D;
		const setze = () => { ST.S = S; ST.W = W; ST.c = c; ST.hy = c.hoehe; ST.klein = c.klein; ST.M = M; ST.D = D; ST.sperren = W.sperren; };   // zwischen den Abschnitten bauen andere Gebiete (setzen ST um)
		W.bahnFenster = ST.fenster = {};
		try { westerntor(W, c, M, D); } catch (e) { console.error('bahn Westerntor', e); } yield; setze();
		try { hsbBahnhof(W, c, M, D); } catch (e) { console.error('bahn HSB-Bahnhof', e); } yield; setze();
		try { lokeinsatzstelle(W, c, M, D); } catch (e) { console.error('bahn Lokeinsatzstelle', e); } yield; setze();
		try { bwWesterntor(W, c, M, D); } catch (e) { console.error('bahn Bw Westerntor', e); } yield; setze();
		try { hsbBahnsteigUndSignale(W, c, M, D); } catch (e) { console.error('bahn Bahnsteig/Signale', e); } yield; setze();
		try { dbBahnhof(W, c, M, D); } catch (e) { console.error('bahn Bahnhof', e); } yield; setze();
		try { dampflokwerkstatt(W, c, M, D); } catch (e) { console.error('bahn Dampflokwerkstatt', e); } yield; setze();
		try { busbahnhof(W, c, M, D); } catch (e) { console.error('bahn Busbahnhof', e); } yield; setze();
		try { gleishalle(W, c, M, D); } catch (e) { console.error('bahn Gleishalle', e); } yield; setze();
		try { bahnuebergaenge(W, c, M, D); } catch (e) { console.error('bahn Bahnübergänge', e); } yield; setze();
		try { kirchen.baue(W, c, M, D); } catch (e) { console.error('bahn Kirchen', e); } yield; setze();
		c.fern.add(M.gruppe('bahn-masse')); c.nah.add(D.gruppe('bahn-detail'));
		if (ST.dampf.length && !ST.dampfMesh) ST.dampfMesh = dampfMesh(ST.dampf.length);
		if (ST.dampfMesh) c.nah.add(ST.dampfMesh);
		ST.bauMs = performance.now() - t0;
	},
	update(W, dt, jetzt) {
		const S = ST.S; if (!S) return; const n = W.nacht || 0;
		S.glasK.emissiveIntensity = n * 0.7; S.glasA.emissiveIntensity = n * 0.95; S.glasB.emissiveIntensity = n * 0.55;
		S.lampeA.emissiveIntensity = n * 1.7; S.pfuetze.opacity = n * 1.0; S.uhr.emissiveIntensity = n * 0.4;
		for (const m of S.leuchten) m.emissiveIntensity = n * 0.3;
		uhrenAktualisieren(S, Date.now()); bwUpdate(Date.now());
		kirchen.update?.(W, dt, jetzt);
		if (ST.dampfMesh) dampfUpdate(Date.now());
	},
	boden(W, x, z, y) {
		for (const p of ST.platten) { if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue; if (imPoly2(x, z, p.r)) return { y: ST.hy(x, z) + p.h, b: 6 }; }
		return null;
	},
};

