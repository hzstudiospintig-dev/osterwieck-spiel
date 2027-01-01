// Schloss Wernigerode (31.12.2026): von Hand gebaut nach Commons-Fotos (Quellenliste: stand_wr_schloss.md). Teil von wernigerode.js (TEILE.schloss).
// Maße und Lage: die 22 LoD2-Teile (daten/wernigerode.json, stil "schloss"/"schloss_turm"); darüber Hausteinrahmen, Gesimse, Fenstergruppen, Gauben,
// Schornsteine, Erker, Zinnenkranz, Spitzhelme; Innenhof mit Hofplatten und Freitreppe; Terrasse mit Kies, Brüstung, Kanonen, Becken, Wachhaus;
// Torhaus (West, aus OSM), Torpassage (Ost, begehbar), Ringmauer mit Zinnen; Nacht: Sandstein angestrahlt, Fenster einzeln warm.
// Aufbau: fern = Wände + Dächer der LoD2-Teile (Silhouette bis 9 km), nah = alles Feine (höchstens ~25 Zeichenaufrufe).
// Kollision: W.sperren (Wände = LoD2-Grundrisse, Terrassenbrüstung, Torhauspfeiler), Torpassage per Ausnahme im Gitter, Treppen/Durchgänge über boden().
import * as THREE from 'three';
import { Sam, wandAchsen, newell, imVieleck2, baueDach } from './brocken_geo.js';
import { schlossStoffe, schlossNacht } from './wernigerode_schloss_stoffe.js';
import * as T from './wernigerode_schloss_teile.js';

const IDS = ['0003RCGW', '0003RCFa', '0003RCGz', '0003RCFj', '0003RCGL', '0003RCGC', '0003RCGa', '0003RCGB', '0003RCGD', '0003RCFf', '0003RCGV', '0003RCFl', '0003RCGU', '0003RCG9', '0003RCEW', '0003RCFb', '0003RCEV', '0003RCGA', '0003RCGT', '00000Gnt', '00000Gnu', '00000Ekp'];
// Teile, die nicht aus LoD2-Wänden gebaut werden (Zylinder-Platzhalter des Gebäudemodells; der Turm CFb enthält den echten Hauptturm)
const ERSATZ = new Set(['00000Gnt', '00000Gnu', '0003RCGT']);
const R = a => a * Math.PI / 180;

// ---------- feste Orte (aus OSM und DGM) ----------
const HOF_DY = 0.09;                       // Hofplatten über dem Gelände (Plätze des Kachelbaus liegen 0,05 m darüber)
const HOF_NIVEAU = 233.9;                 // Hofpflaster (DGM)
const RUNDTURM = { x: 5965.2, z: 15071.0, r: 3.5, y0: 216.6, y1: 236.3 };   // CGT
const BECKEN = { x: 5964.4, z: 15089.6 };                                   // Rundbecken im Rasenkreis (OSM-Pfadschleife)
const KANONEN = [[5983, 15101, 2.2], [5988, 15097, 2.0], [5977, 15094, 2.8], [5991, 15103, 1.9], [5981, 15107, 2.4]];
const WACHHAUS = { x: 5972.2, z: 15106.2 };
const TORHAUS = { x: 5928.6, z: 15048.4, rich: Math.atan2(-4.6, 9.6) };     // Durchgang Am Schloß (OSM building_passage), Achse nach Osten
const PASSAGE = { sx: 6042.4, sz: 15057.8, dx: -0.622, dz: 0.782, L: 13.74, breit: 3.6, hoch: 3.9 };   // Torpassage in den Hof: Start an der Außenwand, Länge bis zur Hofwand (OSM building_passage, LoD2-Wände)
const HOFTREPPE = { x0: 6007, z0: 15060.2, x1: 6010.2, z1: 15057.8, b: 3.2 };            // 9 Stufen (OSM steps)
const LATERNEN = [[6014, 15067], [6027, 15076], [6005, 15057], [6033, 15060.6], [5990, 15096], [6004, 15101], [5976, 15099], [5963, 15093]];
const AUFGAENGE = [[5954.4, 15089], [5959.3, 15075.5], [5978.5, 15103.8], [5991, 15097], [5976, 15105.5], [5967.5, 15111]];   // Treppen/Wege auf die Terrasse (OSM)
const BAENKE = [[5972, 15097, 0.9], [5969, 15101, 1.0], [6008, 15099, 3.7], [5984, 15090, 0.5]];
const STUETZ = [[[5928, 15070], [5933, 15078], [5941, 15088], [5947.3, 15094.5], [5948, 15094], [5957, 15103], [5956, 15105], [5963, 15114], [5973, 15111]], [[6000.4, 15098.5], [6009, 15103], [6016, 15106]]];   // OSM retaining_wall

const ST = { treppen: [], passage: null, terrasse: null, hof: null, hofWaende: [], zaeune: [], fahnen: [], terrWaende: [] };
const STEIN_T = 0xf6ecd8, FW_AB = 0.32;     // Grundton aller Steinwände (Türme wie Hauptwand); Auskragung des Fachwerks (m)
const TREPPE_M = [6021.4, 15079.6], TREPPE_N = [-0.07, -1];   // Hofwand mit der großen Freitreppe (Foto 13/14; Lage geschätzt): Südwand des Hofs, 10 m von der Torpassage, damit Autos am Treppenfuß (3,6 m Lücke zur Gebäudeecke) in den Hof und wieder hinaus kommen

// ---------- Geometrie-Helfer (wie wernigerode_teile.js, hier lokal) ----------
const flaeche2 = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const schneideY = (p, h, unten) => { const aus = [], ok = q => unten ? q[1] <= h : q[1] >= h; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], oa = ok(a), ob = ok(b); if (oa) aus.push(a); if (oa !== ob) { const t = (h - a[1]) / (b[1] - a[1]); aus.push([a[0] + (b[0] - a[0]) * t, h]); } } return aus; };
const dedup = p => p.filter((q, i) => { const r = p[(i + 1) % p.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-4; });
const imV = (x, z, f) => { let d = false; for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) if ((f[i + 1] > z) !== (f[j + 1] > z) && x < (f[j] - f[i]) * (z - f[i + 1]) / (f[j + 1] - f[i + 1]) + f[i]) d = !d; return d; };
const pts3 = a => Array.from({ length: a.length / 3 }, (_, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]);

// Eine Wand (Weltvieleck P) in Zonen schneiden und flächig bauen (Weltmeter-uv)
function wandFlaechen(F, A, poly, zonen, basis, fuss) {
	let ymin = 1e9, ymax = -1e9, umin = 1e9, umax = -1e9;
	for (const p of poly) { ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); umin = Math.min(umin, p[0]); umax = Math.max(umax, p[0]); }
	const flachQ = (q, stoff, farbe, zab = 0) => { const V = q.map(p => new THREE.Vector2(p[0], p[1])); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(V, [])) { const pa = q[a], pb = q[b], pc = q[c]; F.tri(stoff, T.zuWelt(A, pa[0], pa[1], zab), T.zuWelt(A, pb[0], pb[1], zab), T.zuWelt(A, pc[0], pc[1], zab), [pa[0], pa[1]], [pb[0], pb[1]], [pc[0], pc[1]], farbe); } };
	let ydn = ymin;
	for (const [hoch, stoff, farbe, zab = 0] of zonen) {
		const yup = Math.min(ymax, basis + hoch); if (yup - ydn < 0.02) { if (yup >= ymax) break; continue; }
		let q = schneideY(poly, yup, true); q = dedup(schneideY(q, ydn, false)); ydn = yup; if (q.length >= 3) flachQ(q, stoff, farbe, zab); if (yup >= ymax) break;
	}
	if (fuss) for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (a[1] < ymin + 0.05 && b[1] < ymin + 0.05 && Math.abs(a[0] - b[0]) > 0.05) { const s = a[0] < b[0] ? [a, b] : [b, a]; flachQ([[s[0][0], ymin - fuss], [s[1][0], ymin - fuss], [s[1][0], ymin], [s[0][0], ymin]], zonen[0][1], zonen[0][2]); } }
	return { ymin, ymax, umin, umax };
}

// Fläche des Schlosses (Höhe yy) oder – wenn eine Straße des Kachelbaus höher darüber liegt und sichtbar ist – deren Boden
function hoeher(W, x, z, y, yy) { const a = W.bodenAlt?.(x, z, y); return a && a.y > yy && a.b < 7 && a.y < yy + 0.4 ? a : { y: yy, b: 3 }; }

export default {
	ids: IDS,
	ersetzt: ['Schlosshof'],      // Hofbelag baut dieser Teil (Filter in wernigerode.js)
	*baue(W, c) {   // Generator: yield nach jedem Teil (kein langer Einzelschritt)
		const klein = c.klein, hy = c.hoehe, S = ST.S = schlossStoffe(W, klein);
		const F = new Sam(S), N = new Sam(S), d = W.d, mine = d.bauten.filter(b => IDS.includes(b.id));
		const hof = d.plaetze.find(p => p.name === 'Schlosshof'), hofP = hof ? hof.p : null; ST.hof = hofP;
		ST.treppen = []; ST.trenn = trennwaende(mine);
		const stat = { gauben: 0, schorn: 0, fenster: 0, reiter: 0, efeu: 0 };
		ST.hofWaende = []; ST.zaeune = []; ST.fahnen = []; ST.terrWaende = [];
		// ===== LoD2-Gebäude =====
		for (const b of mine) {
			if (ERSATZ.has(b.id)) continue;
			const ringe = b.f || [], klasse = b.id === '0003RCGU' ? 'terrasse' : b.id === '0003RCGV' ? 'ring' : 'haus';
			let wi = 0;
			for (const w of b.w) {
				wi++;
				let P = pts3(w); const n = newell(P); let cx = 0, cz = 0; for (const p of P) { cx += p[0]; cz += p[2]; } cx /= P.length; cz /= P.length;
				const hn = Math.hypot(n[0], n[2]);
				if (hn > 0.3) { // zeigt die Normale nach innen (Außenseite liegt im Gebäude), Wand umdrehen
					const o = 0.9, inP = ringe.some(r => imV(cx + n[0] / hn * o, cz + n[2] / hn * o, r)), inM = ringe.some(r => imV(cx - n[0] / hn * o, cz - n[2] / hn * o, r));
					let flip;
					if (inP !== inM) flip = inP;
					else if (ringe.length <= 8 && klasse === 'haus') flip = n[0] * (cx - b.m[0]) + n[2] * (cz - b.m[1]) < 0;   // Dachüberstand verwischt die Grundrisse: vom Gebäudemittelpunkt weg
					else flip = false;
					if (hofP) { const hP = imV(cx + n[0] / hn * 1.4, cz + n[2] / hn * 1.4, hofP), hM = imV(cx - n[0] / hn * 1.4, cz - n[2] / hn * 1.4, hofP); if (hM && !hP) flip = true; else if (hP && !hM) flip = false; } // Hofseite: zum Hof
					if (flip) P = P.slice().reverse();
				}
				if (Math.abs(n[1]) < 0.045 && ST.trenn.has(b.id + '#' + (wi - 1))) { stat.innen = (stat.innen || 0) + 1; continue; }   // Trennwand zwischen zwei Gebäudeteilen: unsichtbar, ihre Fenster lagen sonst 7 cm hinter der Außenwand (Geisterlinien durch Schattenwurf)
				if (Math.abs(n[1]) >= 0.045) { baueDach(F, P, 'sSchiefer', 0xffffff); continue; }   // Turmhelm / steiles Dach, im Modell als Wand geführt
				wandBauen(F, N, P, b, klasse, wi, hofP, hy, klein, stat);
			}
			// Dächer
			let ri = 0;
			for (const dd of b.d) {
				const P = pts3(dd), n = newell(P); ri++;
				if (Math.abs(n[1]) > 0.96) { // Flachdach: Terrasse (baut terrasse()) oder Plattform
					if (klasse === 'terrasse' && P.length > 20) continue;
					baueDach(F, P, klasse === 'terrasse' ? 'sQuader' : 'sPlatte', klasse === 'terrasse' ? 0xd0c09a : 0x9a948a);
				} else { baueDach(F, P, klasse === 'terrasse' ? 'sQuader' : 'sSchiefer', klasse === 'terrasse' ? 0xd0c09a : 0xffffff); if (klasse === 'haus' || klasse === 'ring') dachDetails(N, P, n, b, ri, stat, klein); }
			}
			yield;
		}
		// ===== besondere Bauteile =====
		hauptturmKrone(N);
		rundturm(F, N, klein); yield;
		kirchenschmuck(N); yield;
		hof_(F, N, hy, klein, hofP); yield;
		grosseTreppe(N, hy, klein); yield;
		terrassenPortal(N, hy, klein); yield;
		terrasse(F, N, W, mine, hy, klein); yield;
		torhaus(F, N, hy, klein); yield;
		passage(F, N, hy, klein, W); yield;
		strassenzeug(F, N, W, hy); yield;
		// Felsteppich über dem Steilhang (boeschung) entfällt seit 01.01.2027: zeigte einzelne grüne Mauerflicken im Gras; der heutige Bodenshader zeichnet den Hang selbst sauber
		stuetzmauern(F, N, hy); yield;
		ringmauerZinnen(N, mine); yield;
		// ===== zusammenfügen =====
		const gf = F.gruppe('schloss-fern'); yield; const gn = N.gruppe('schloss-nah'); yield;
		c.nah.add(fahnenMesh(S));
		c.fern.add(gf); c.nah.add(gn); ST.gruppen = [gf, gn]; ST.W = W; ST.stat = stat; W.schlossST = ST;
		sperrenBauen(W, mine, hy);
		this.meldung = stat;
	},
	update(W, dt, jetzt) { if (ST.S) schlossNacht(ST.S, W.nacht || 0); fahnenBewegen(); },
	boden(W, x, z, y) {
		const P = ST.passage; if (P) { const dx = x - P.ax, dz = z - P.az, u = dx * P.dx + dz * P.dz, v = -dx * P.dz + dz * P.dx; if (u > -0.3 && u < P.L + 0.3 && Math.abs(v) < P.hb) return hoeher(W, x, z, y, P.yA + (P.yB - P.yA) * Math.min(1, Math.max(0, (u + 0.0) / P.L)) + 0.03); }
		const H = ST.torhaus; if (H) { const dx = x - H.x, dz = z - H.z, u = dx * H.ax + dz * H.az, v = dx * H.px + dz * H.pz; if (Math.abs(u) < H.L / 2 + 0.2 && Math.abs(v) < 2.1) return hoeher(W, x, z, y, ST.torhausY + 0.03); }
		for (const t of ST.treppen) { // Stufen als begehbare Fläche (Stufenhöhe über Lauflänge)
			const dx = x - t.x0, dz = z - t.z0, u = dx * t.ux + dz * t.uz, v = -dx * t.uz + dz * t.ux;
			if (u < -0.05 || u > t.L + 0.05 || Math.abs(v) > t.b / 2) continue;
			const i = Math.min(t.n - 1, Math.max(0, Math.floor(u / t.L * t.n))), yy = t.yF + (i + 1) * (t.yK - t.yF) / t.n;
			if (y !== undefined && y !== 0 && y < yy - 1.2) continue; if (y !== undefined && y !== 0 && y > yy + 2.5) continue;
			return { y: yy, b: 3 };
		}
		// Hofplatten und Terrassenkies: Boden = sichtbare Fläche (eine Höhe für Darstellung und Physik); höher liegende Straßen/Wege des Kachelbaus gehen vor
		const hy = W.hoehe;
		if (ST.hofGross && imV(x, z, ST.hofGross)) { const yy = hy(x, z) + ST.hofDy; if (y === undefined || y === 0 || (y > yy - 1.5 && y < yy + 3)) { const a = W.bodenAlt?.(x, z, y); return a && a.y > yy && a.b < 7 ? a : { y: yy, b: 3 }; } }
		const TE = ST.terrasse; if (TE && imV(x, z, TE.ring)) { const yy = Math.max(hy(x, z), TE.y - 0.3) + 0.05; if (y === undefined || y === 0 || (y > yy - 1.5 && y < yy + 3)) { const a = W.bodenAlt?.(x, z, y); return a && a.y > yy && a.b < 7 ? a : { y: yy, b: 4 }; } }
		return null;
	},
};

// Durchgang (Torpassage) in eine Wand schneiden: Rundbogenöffnung an der Stelle, wo die Passagenachse die Wandebene kreuzt
function passageKerbe(poly, A, ymin, umin, umax, hy) {
	const p = PASSAGE, dn = p.dx * A.nx + p.dz * A.nz; if (Math.abs(dn) < 0.3) return poly;
	const t = ((A.ox - p.sx) * A.nx + (A.oz - p.sz) * A.nz) / dn; if (t < -0.6 || t > p.L + 0.6) return poly;
	const x = p.sx + p.dx * t, z = p.sz + p.dz * t, uc = (x - A.ox) * A.ex + (z - A.oz) * A.ez, bb = p.breit / 2 / Math.abs(dn), fl = hy(x, z);
	if (uc - bb < umin + 0.1 || uc + bb > umax - 0.1) return poly;
	const h = p.hoch + Math.max(0, fl - ymin), r = bb, n = 10, bog = [];
	for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; bog.push([uc - Math.cos(a) * r, ymin + h - r + Math.sin(a) * r]); }
	for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (Math.abs(a[1] - ymin) < 0.05 && Math.abs(b[1] - ymin) < 0.05 && a[0] < uc - bb && b[0] > uc + bb) { poly.splice(i + 1, 0, [uc - bb, ymin], ...bog, [uc + bb, ymin]); break; } }
	return poly;
}

// Trennwände: zwei senkrechte Wände in derselben Ebene mit entgegengesetzter Normale, die sich überdecken (Naht zwischen zwei Gebäudeteilen). Die niedrigere (bei gleicher Höhe die zweite)
// ist innen und wird nicht gebaut; ihre Fenster lagen 7 cm hinter der Außenwand und gaben durch den Schattenwurf Geisterlinien (31.12.2026).
function trennwaende(mine) {
	const W = [];
	for (const b of mine) { if (ERSATZ.has(b.id)) continue; b.w.forEach((w, wi) => {
		const P = pts3(w), n = newell(P), hn = Math.hypot(n[0], n[2]); if (hn < 0.3 || Math.abs(n[1]) > 0.3) return;
		const nx = n[0] / hn, nz = n[2] / hn; let u0 = 1e9, u1 = -1e9, y0 = 1e9, y1 = -1e9, d = 0; const ex = -nz, ez = nx;
		for (const p of P) { const u = p[0] * ex + p[2] * ez; u0 = Math.min(u0, u); u1 = Math.max(u1, u); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); d += p[0] * nx + p[2] * nz; }
		W.push({ b, wi, nx, nz, d: d / P.length, u0, u1, y0, y1, ex, ez });
	}); }
	const weg = new Set();
	for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) {
		const a = W[i], c = W[j]; if (a.nx * c.nx + a.nz * c.nz > -0.99 || Math.abs(a.d + c.d) > 0.08) continue;
		const ua0 = a.u0, ua1 = a.u1, uc0 = c.ex * a.ex + c.ez * a.ez < 0 ? -c.u1 : c.u0, uc1 = c.ex * a.ex + c.ez * a.ez < 0 ? -c.u0 : c.u1;   // c in den u-Achsen von a (parallel, evtl. gespiegelt)
		const ou = Math.min(ua1, uc1 + 0) - Math.max(ua0, uc0), oy = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0);
		// u-Achsen liegen verschoben (Ursprung 0): nur grob, deshalb zusätzlich Mittelpunktsabstand
		if (oy < 0.5) continue;
		const ma = (a.u0 + a.u1) / 2, mc = c.ex * a.ex + c.ez * a.ez > 0 ? (c.u0 + c.u1) / 2 : -(c.u0 + c.u1) / 2;
		if (Math.abs(ma - mc) > ((a.u1 - a.u0) + (c.u1 - c.u0)) / 2 * 0.5) continue;
		const fa = (a.u1 - a.u0) * (a.y1 - a.y0), fc = (c.u1 - c.u0) * (c.y1 - c.y0), kl = fa <= fc ? a : c;
		weg.add(kl.b.id + '#' + kl.wi);
	}
	return weg;
}

// ---------- eine Wand ----------
function wandBauen(F, N, P, b, klasse, wi, hofP, hy, klein, stat) {
	const A = wandAchsen(P); if (!A) return;
	let poly = P.map(p => [(p[0] - A.ox) * A.ex + (p[2] - A.oz) * A.ez, p[1]]); if (flaeche2(poly) < 0) poly.reverse();
	let ymin = 1e9, ymax = -1e9, umin = 1e9, umax = -1e9; for (const p of poly) { ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); umin = Math.min(umin, p[0]); umax = Math.max(umax, p[0]); }
	if (umax - umin < 0.25 || ymax - ymin < 0.25) return;
	poly = passageKerbe(poly, A, ymin, umin, umax, hy);
	const h = T.hash(parseInt(b.id.slice(-3), 36), wi), hoeheGes = ymax - ymin, mitte = T.zuWelt(A, (umin + umax) / 2, ymin, 1.6);
	const imHof = hofP && imV(mitte[0], mitte[2], hofP) && ymin > HOF_NIVEAU - 3;
	let zonen;
	const zumB = [BECKEN.x - mitte[0], BECKEN.z - mitte[2]], zL = Math.hypot(zumB[0], zumB[1]) || 1, zumM = [5280 - mitte[0], 14760 - mitte[2]], mL = Math.hypot(zumM[0], zumM[1]) || 1;
	const nh = Math.hypot(A.nx, A.nz) || 1, terr = !imHof && klasse === 'haus' && hoeheGes > 9 && (A.nx * zumB[0] + A.nz * zumB[1]) / (nh * zL) > 0.55 && zL < 90;                 // Terrassenseite (Foto „Südfassade“)
	const stadt = !imHof && klasse === 'haus' && hoeheGes > 9 && (A.nx * zumM[0] + A.nz * zumM[1]) / (nh * mL) > 0.6 && !terr;                                   // Stadtseite (Foto „Stadtansicht“)
	if (terr) ST.terrWaende.push({ A, umin, umax, ymin, ymax, poly });
	const nahTreppe = imHof && Math.hypot(mitte[0] - TREPPE_M[0], mitte[2] - TREPPE_M[1]) < 8;     // Wand mit dem Portal der großen Freitreppe bleibt Stein
	if (klasse === 'terrasse') zonen = [[Infinity, 'sBruch', 0xf4e6d0]];
	else if (klasse === 'ring') zonen = [[Infinity, 'sBruch', 0xffffff]];
	else if (imHof && ymax > 262) zonen = [[Infinity, 'sBruch', STEIN_T]];                                                       // Hauptturm: derselbe Stein wie die Hauptwand
	else if (imHof && !nahTreppe && hoeheGes > 8 && ymax < 255 && umax - umin > 3.0 && h < 0.9) zonen = [[4.6, 'sBruch', STEIN_T], [Infinity, 'fach1', 0xe8d49c, FW_AB]];  // Hofseite: Sockel Stein, Obergeschoss Fachwerk, vorkragend (Fotos 12–15)
	else if (imHof) zonen = [[Infinity, 'sBruch', STEIN_T]];
	else if (hoeheGes > 8 && h > 0.78) zonen = [[hoeheGes - 3.3, 'sBruch', STEIN_T], [Infinity, 'holz', 0xa88460]];             // Holzverkleidung unter der Traufe (Fotos 03/04)
	else zonen = [[Infinity, 'sBruch', stadt ? 0xe0d8c6 : h < 0.16 ? 0xdcd4c2 : h < 0.3 ? 0xe9cdb0 : STEIN_T]];   // Fotos: grau-beiger Bruchstein (Stadtseite, Westflügel), rotbrauner Quader (Risalit), sonst warm ocker
	const fw = zonen.length > 1 && zonen[1][1] === 'fach1', A2 = fw ? { ...A, ox: A.ox + A.nx * FW_AB, oz: A.oz + A.nz * FW_AB } : A;
	if (imHof) ST.hofWaende.push({ A, umin, umax, ymin, ymax });
	// Fundament bis unter das Gelände (am Hang bis 30 m): tiefster Geländepunkt an den Wandenden und in der Mitte
	let tief = 1e9; for (const u of [umin, (umin + umax) / 2, umax]) { const q = T.zuWelt(A, u, 0, 0.6); tief = Math.min(tief, hy(q[0], q[2])); }
	wandFlaechen(F, A, poly, zonen, ymin, Math.min(30, Math.max(1.5, ymin - tief + 1.0)));
	// Gesims oben (nur waagerechte Oberkante) und Sockel
	if (klasse !== 'ring') for (let i = 0; i < poly.length; i++) {
		const a = poly[i], c = poly[(i + 1) % poly.length];
		if (Math.abs(a[1] - c[1]) < 0.03 && a[1] > ymax - 0.05 && Math.abs(a[0] - c[0]) > 1.2) {
			const um = (a[0] + c[0]) / 2, len = Math.abs(a[0] - c[0]);
			if (fw) T.wk(N, A, 'sHolz', um, a[1] - 0.17, FW_AB + 0.1, len + 0.2, 0.32, 0.72, 0x4a1e18);                         // Rähm mit Dachvorsprung
			else T.wk(N, A, 'sQuader', um, a[1] - 0.14, 0.22, len + 0.14, 0.28, 0.5, 0xe8dcc0);
			T.wq(N, A, 'sFleck', um - len / 2, a[1] - 1.9, um + len / 2, a[1] - 0.3, 0.02 + (fw ? FW_AB : 0), 0xffffff, [[0, 0], [1, 0], [1, 1], [0, 1]]);   // Traufschatten/Regenspur
		}
		if (Math.abs(a[1] - c[1]) < 0.03 && a[1] < ymin + 0.05 && Math.abs(a[0] - c[0]) > 1.2 && klasse === 'haus') T.wk(N, A, 'sQuader', (a[0] + c[0]) / 2, a[1] + 0.3, 0.1, Math.abs(a[0] - c[0]) + 0.1, 0.6, 0.22, 0xd8c8a6);
	}
	if (fw) fachwerkRahmen(N, A, poly, ymin, ymax, umin, umax, ymin + 4.6);
	if (klasse === 'haus' && !fw && umax - umin > 3 && hoeheGes > 3.5) for (const u of [umin + 0.28, umax - 0.28]) {   // Eckquader
		let top = ymin; for (let y = ymax; y > ymin + 2; y -= 0.25) if (imVieleck2(u, y, poly)) { top = y; break; }
		if (top > ymin + 3) T.wk(N, A, 'sQuader', u, (ymin + top) / 2, 0.04, 0.42, top - ymin, 0.09, 0xd9cbab);
	}
	if (klasse === 'terrasse' || klasse === 'ring') return;   // Ringmauer-Zinnen: ringmauerZinnen()
	// Schlosskirche (neugotisch): hohe Spitzbogenfenster zwischen Strebepfeilern statt Fensterreihen (Fotos 10/11)
	const mw = T.zuWelt(A, (umin + umax) / 2, ymin, 0);
	if (!imHof && mw[0] > 6002 && mw[0] < 6042 && mw[2] > 15032 && mw[2] < 15058 && ymax > 244 && ymax < 262 && umax - umin > 4) { kirchWand(N, A, poly, ymin, ymax, umin, umax, klein, stat, wi); return; }
	// Holzgalerie (Fachwerk-Saalbau im Hof): auskragende Brüstung aus rotbraunem Holz auf Konsolen
	if (fw) galerie(N, A2, poly, ymin, ymax, umin, umax, ymin + 4.6 + 3.1);
	// Fenster
	// Geschosshöhe nach Foto: Außenfassaden 4 Geschosse à ~4 m mit hohen Fenstern; Hof dichter
	const Rg = (terr || stadt) ? { etage: 4.1, w: 1.15, h: 2.15, abstand: 3.0, rand: 1.2, obenFrei: 1.0, reihen: 4, rund: stadt } : { etage: imHof ? 3.2 : 3.6, w: 1.05, h: 1.85, abstand: imHof ? 2.5 : 3.1, rand: 1.3, obenFrei: 1.15, reihen: 5 };
	fensterRegel(N, A, poly, ymin, ymax, Rg, h, imHof, klein, stat, parseInt(b.id.slice(-3), 36) + wi, fw ? { yS: ymin + 4.6, A2 } : null);
	// Efeu an Hofwänden aus Stein (Fotos 12–15) und Fallrohre aus Kupfer an Ecken
	if (imHof && !fw && !nahTreppe && umax - umin > 4 && h > 0.5 && h < 0.8 && stat.efeu < 6) { T.efeu(N, A, umin + 0.4, umax - 0.4, Math.max(ymin, HOF_NIVEAU) + 0.1, 6.0, wi * 31 + 7, 0.75); stat.efeu++; }
	if (klasse === 'haus' && hoeheGes > 7 && h > 0.35 && h < 0.5) { const p = T.zuWelt(A, umin + 0.3, ymin + 0.2, 0.1); T.fallrohr(N, p[0], p[1], ymax - 0.6, p[2]); }
	// Portale im Hof (Erdgeschoss, ab 6 m Breite, nur wenn die Wand bis zum Hofniveau reicht)
	if (imHof && umax - umin > 6 && ymin < HOF_NIVEAU + 1.2 && h > 0.35 && h < 0.75) {
		const u0 = umin + (umax - umin) * (0.3 + 0.4 * T.hash(wi, 3)), y0 = Math.max(ymin, HOF_NIVEAU) + 0.02;
		if (imVieleck2(u0, y0 + 0.5, poly) && imVieleck2(u0 + 1.4, y0 + 2.5, poly)) T.portal(N, A, u0, y0, 1.5, 2.6, { art: h < 0.55 ? 's' : 'r', klein, lampe: true, stufen: 2, wappen: h > 0.5 });
	}
	// Erker (Fachwerk auf Steinkonsole) an hohen Außenwänden
	if (!imHof && hoeheGes > 12 && umax - umin > 6 && h > 0.84) { const u = umin + (umax - umin) * 0.5, y = ymax - 7.2, p = T.zuWelt(A, u, y, 0); if (imVieleck2(u, y, poly) && imVieleck2(u, y + 3.5, poly)) T.erker(N, p[0], p[1], p[2], A.nx, A.nz); }
}

function kirchWand(N, A, poly, ymin, ymax, umin, umax, klein, stat, wi) {
	const L = umax - umin, n = Math.max(1, Math.floor(L / 4.2)), ab = L / n, y0 = ymin + 5.2, hh = Math.min(6.4, ymax - y0 - 3.2);
	for (let i = 0; i < n; i++) {
		const um = umin + ab * (i + 0.5), w = 1.5;
		if (hh > 2.5 && [[um - w, y0], [um + w, y0], [um, y0 + hh + 0.5]].every(q => imVieleck2(q[0], q[1], poly))) { T.fenster(N, A, um - w / 2, y0, w, hh, { art: 's', glas: (i + wi) % 4 ? 'sFenster' : 'sFensterW', klein }); stat.fenster++; }
		if (i > 0) { const ub = umin + ab * i, hb = (ymax - ymin) * 0.78; T.wk(N, A, 'sQuader', ub, ymin + hb / 2, 0.45, 0.8, hb, 0.9, 0xe2d6b8); T.wk(N, A, 'sQuader', ub, ymin + hb + 0.4, 0.38, 0.9, 0.8, 0.8, 0xe8dcc0); } // Strebepfeiler mit Abdeckung
	}
}
// Galerie: Brüstungsband und Konsolen
function galerie(N, A, poly, ymin, ymax, umin, umax, y) {
	if (y > ymax - 2.5) return; const L = umax - umin; if (L < 4) return;
	if (!imVieleck2(umin + 1, y + 0.5, poly) || !imVieleck2(umax - 1, y + 0.5, poly)) return;
	T.wk(N, A, 'sHolz', (umin + umax) / 2, y, 0.5, L - 0.4, 0.16, 1.0, 0x6a2e24);
	T.wk(N, A, 'fach1', (umin + umax) / 2, y + 0.55, 0.95, L - 0.4, 0.95, 0.07, 0xc98a6a);
	T.wk(N, A, 'sHolz', (umin + umax) / 2, y + 1.06, 0.95, L - 0.3, 0.09, 0.14, 0x5a2620);
	for (let u = umin + 1; u < umax - 0.5; u += 2.2) T.wk(N, A, 'sHolz', u, y - 0.4, 0.3, 0.2, 0.8, 0.5, 0x5a2620);
}

function fensterRegel(N, A, poly, ymin, ymax, Rg, h, imHof, klein, stat, saat, fw = null) {
	const w = Rg.w, hh = Rg.h, ab = Rg.abstand, rand = Rg.rand, et = Rg.etage;
	const umin = Math.min(...poly.map(p => p[0])), umax = Math.max(...poly.map(p => p[0]));
	const nU = Math.floor((umax - umin - 2 * rand + (ab - w)) / ab); if (nU < 1) return;
	const off = (umax - umin - ((nU - 1) * ab + w)) / 2;
	let unterste = 0; for (let k = 0; k < Rg.reihen; k++) { if (ymax - Rg.obenFrei - hh - k * et < ymin + 1.1) break; unterste = k; }
	for (let k = 0; k < Rg.reihen; k++) {
		const y0 = ymax - Rg.obenFrei - hh - k * et; if (y0 < ymin + 1.1) break;
		for (let i = 0; i < nU; i++) {
			const u0 = umin + off + i * ab, u1 = u0 + w, x = T.hash(saat, k, i);
			if (![[u0 - 0.35, y0 - 0.2], [u1 + 0.35, y0 - 0.2], [u1 + 0.35, y0 + hh + 0.4], [u0 - 0.35, y0 + hh + 0.4]].every(q => imVieleck2(q[0], q[1], poly))) continue;
			const nacht = x < 0.15 ? 'sFensterW' : x < 0.21 ? 'sFensterK' : 'sFenster';
			const zw = imHof || x > 0.8;
			const imFw = fw && y0 > fw.yS + 0.1;          // Fenster im vorkragenden Fachwerk: Holzrahmen auf der Auskragung
			T.fenster(N, imFw ? fw.A2 : A, u0, y0, zw ? w + 0.45 : w, hh, { art: Rg.rund && k === unterste && k > 0 ? 'b' : zw ? 'z' : (k === 0 && x > 0.55 && x < 0.66 && !imFw ? 's' : 'r'), glas: nacht, klein, laden: x > 0.88 && !imHof, verdachung: k === 1 && x > 0.5 && !imFw, rahmen: imFw ? 0x6a2e24 : undefined });
			stat.fenster++;
		}
	}
}

// ---------- Dächer: Gauben, Schornsteine ----------
function dachDetails(N, P, n, b, ri, stat, klein) {
	const tilt = Math.acos(Math.min(1, n[1])); if (tilt < 0.6 || tilt > 1.25) return;
	const hn = Math.hypot(n[0], n[2]); if (hn < 0.2) return; const dx = n[0] / hn, dz = n[2] / hn, ex = -dz, ez = dx; // dx,dz: Fallrichtung
	const plan = P.flatMap(p => [p[0], p[2]]);
	const S = P.map(p => p[0] * dx + p[2] * dz), E = P.map(p => p[0] * ex + p[2] * ez); const s0 = Math.min(...S), s1 = Math.max(...S), e0 = Math.min(...E), e1 = Math.max(...E);
	if (s1 - s0 < 4.5 || e1 - e0 < 3.4) return;
	const yAt = (x, z) => P[0][1] - (n[0] * (x - P[0][0]) + n[2] * (z - P[0][2])) / n[1];
	const hb = T.hash(parseInt(b.id.slice(-3), 36), ri, 7);
	if (stat.gauben < 120) {
		const sf = s1 - (s1 - s0) * 0.32; let anz = 0;
		for (let e = e0 + 1.6; e < e1 - 1.4 && anz < 4; e += 4.0) {
			const x = dx * sf + ex * e, z = dz * sf + ez * e;
			if ([[0, 0], [0.9, 0], [-0.9, 0], [0, -1.6], [0.9, -1.4], [-0.9, -1.4]].every(([a, c]) => imV(x + ex * a - dx * c, z + ez * a - dz * c, plan))) { T.gaube(N, x, yAt(x, z), z, dx, dz, tilt, { spitze: hb > 0.5, glas: T.hash(e, ri) < 0.2 ? 'sFensterW' : 'sFenster' }); anz++; stat.gauben++; }
		}
	}
	if (stat.reiter < 3 && s1 - s0 > 6 && e1 - e0 > 10 && hb > 0.45 && tilt < 1.2) {   // Dachreiter auf dem First großer Dächer (Foto Agnesberg)
		const sf = s0 + 0.6, e = (e0 + e1) / 2, x = dx * sf + ex * e, z = dz * sf + ez * e; if (imV(x, z, plan)) { T.dachreiter(N, x, yAt(x, z) - 0.1, z, Math.atan2(dx, dz)); stat.reiter++; }
	}
	if (hb < 0.55 && stat.schorn < 40 && s1 - s0 > 5) { // Schornstein knapp unterm First
		const sf = s0 + (s1 - s0) * 0.18, e = (e0 + e1) / 2 + (hb - 0.3) * (e1 - e0) * 0.5, x = dx * sf + ex * e, z = dz * sf + ez * e;
		if (imV(x, z, plan)) { T.schornstein(N, x, yAt(x, z) - 0.2, z, 2.2, 0.95); stat.schorn++; }
	}
}

// ---------- Hauptturm: Zinnenkranz mit Eckerker (Plattform 268,4 m, Polygon aus LoD2) ----------
function hauptturmKrone(N) {
	const ring = [[6032.0, 15066.1], [6033.2, 15065.1], [6028.6, 15059.1], [6027.8, 15060.0], [6026.7, 15059.1], [6022.1, 15062.7], [6021.0, 15063.5], [6023.7, 15066.7], [6025.0, 15068.3], [6026.1, 15068.3], [6029.0, 15068.4], [6032.0, 15066.1]];
	T.zinnen(N, ring, 268.4, { takt: 1.35, hoch: 1.0, dicke: 0.7, farbe: 0xdccfae });
	// Bogenfries (Konsolen) unter der Krone
	for (let i = 0; i < ring.length - 1; i++) { const [ax, az] = ring[i], [bx, bz] = ring[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 1) continue; const n = Math.round(L / 0.8), ry = Math.atan2(-(bz - az), bx - ax); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; N.box('sQuader', ax + (bx - ax) * u, 267.9, az + (bz - az) * u, L / n * 0.75, 0.6, 0.9, ry, 0xe0d2b0); } }
	// Runder Eckerker (Nordwest-Ecke) mit Schieferkegel
	N.cyl('sQuader', 6021.3, 262.4, 15063.2, 1.5, 1.5, 6.0, 12, 0xd8caa8); N.cyl('sQuader', 6021.3, 261.6, 15063.2, 0.6, 1.7, 0.9, 12, 0xd0c29e); T.helm(N, 6021.3, 268.4, 15063.2, 1.9, 5.2, 12, { dreh: 0 });
	T.spitzenSchmuck(N, 6027.0, 281.4, 15063.8, 0.16, 1.4, false); ST.fahnen.push({ x: 6027.0, y: 282.3, z: 15063.8, laenge: 1.3, hoch: 0.7 });   // Spitze mit Kugel und Wetterfahne
	// Turmuhr zum Hof (blaugrünes Blatt, goldener Rand) an der Südwestseite des Turms
	N.rohr('sGold', 6024.6, 258.0, 15066.3, 1.0, 1.0, 0.18, 'z', 24); N.rohr('sFensterK', 6024.6, 258.0, 15066.5, 0.85, 0.85, 0.06, 'z', 24);
}

// ---------- Rundturm (West) nach Foto: Bruchstein, Bogenfries, kragender Aufsatz, Schieferkegel mit Kupferkante ----------
function rundturm(F, N, klein) {
	const { x, z, r, y0, y1 } = RUNDTURM;
	F.cyl('sBruch', x, y0 - 1.0, z, r + 0.15, r, y1 - y0 + 1.0, klein ? 14 : 24, 0xffffff);
	const e = (a, l) => [x + Math.cos(a) * l, z + Math.sin(a) * l];
	for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, q = e(a, r + 0.05); N.box('sQuader', q[0], y1 - 0.55, q[1], 0.5, 0.9, 0.5, -a + Math.PI / 2, 0xe6dabc); } // Konsolen
	for (let k = 0; k < 3; k++) { const a = R(200 + k * 55), q = e(a, r); T.fenster(N, { ox: q[0], oz: q[1], ex: -Math.sin(a), ez: Math.cos(a), nx: Math.cos(a), nz: Math.sin(a) }, -0.35, y0 + 4 + k * 5.2, 0.7, 1.2, { glas: k === 1 ? 'sFensterW' : 'sFenster', art: 'r', klein }); }
	N.cyl('sBruch', x, y1, z, r + 0.55, r + 0.65, 2.4, klein ? 14 : 24, STEIN_T);                                    // kragender Aufsatz (gleicher Stein wie die Wände)
	N.cyl('sKupfer', x, y1 + 2.4, z, r + 0.6, r + 0.62, 0.14, 24, 0xffffff);
	T.helm(N, x, y1 + 2.5, z, r + 1.4, 9.0, klein ? 14 : 24, { dreh: 0, fahne: false }); ST.fahnen.push({ x, y: y1 + 2.5 + 9.0 + 1.3, z, pole: 0, laenge: 1.5, hoch: 0.8 });
}

// ---------- Schlosskirche: Flèche (Kupfer türkis) am Dachreiter + Fialen an den Giebeln (Foto 10/11) ----------
function kirchenschmuck(N) {
	const rx = 6027.6, rz = 15052.2, ry = 259.4;   // Dachfirst der Kirche (LoD2: 259,4 m)
	N.box('sSchiefer', rx, ry + 0.6, rz, 1.8, 1.5, 1.8, 0.6, 0x4a4f58);
	N.cyl('sKupfer', rx, ry + 1.2, rz, 1.5, 0.9, 1.4, 8, 0x8fd0b8, false, 0.4);
	N.cyl('sKupfer', rx, ry + 2.6, rz, 0.95, 0.02, 14.0, 8, 0x8fd0b8, false, 0.4);
	T.spitzenSchmuck(N, rx, ry + 16.4, rz, 0.2, 2.2, false); ST.fahnen.push({ x: rx, y: ry + 18.0, z: rz, laenge: 1.1, hoch: 0.6 });
	for (const [fx, fz, fy] of [[6031.5, 15047.5, 259.4], [6023.9, 15056.7, 259.4], [6030.3, 15041.1, 248.2], [6020.0, 15053.5, 248.2]]) { N.box('sQuader', fx, fy + 0.8, fz, 0.75, 1.6, 0.75, 0.6, 0xdccfae); N.cyl('sQuader', fx, fy + 1.6, fz, 0.5, 0.02, 2.0, 4, 0xdccfae, false, Math.PI / 4); N.kugel('sQuader', fx, fy + 3.7, fz, 0.1, 8, 0xdccfae); }
}

// ---------- Innenhof ----------
function hof_(F, N, hy, klein, hofP) {
	if (!hofP) return;
	// Hofplatten: Gelände folgt, 4 cm über dem Standardpflaster der Plätze (verdeckt es); boden() liefert dieselbe Höhe
	const ring = []; for (let i = 0; i < hofP.length; i += 2) ring.push(new THREE.Vector2(hofP[i], hofP[i + 1]));
	const cx = ring.reduce((s, p) => s + p.x, 0) / ring.length, cz = ring.reduce((s, p) => s + p.y, 0) / ring.length;
	const gross = ring.map(p => new THREE.Vector2(p.x + (p.x - cx) * 0.02, p.y + (p.y - cz) * 0.02));
	ST.hofGross = gross.flatMap(q => [q.x, q.y]); ST.hofDy = HOF_DY;
	flaecheAufGelaende(F, gross, 'sPflaster', hy, HOF_DY, 1, 0xffffff);
	// Freitreppe nach OSM (9 Stufen, Balustrade mit Kugeln)
	const t = HOFTREPPE, y0 = hy(t.x0, t.z0), n = Math.max(2, Math.round(1.62 / 0.17)); T.treppe(N, t.x0, t.z0, t.x1, t.z1, t.b, y0, y0 + 1.62, { farbe: 0xe6d9bc });
	const L = Math.hypot(t.x1 - t.x0, t.z1 - t.z0); ST.treppen.push({ x0: t.x0, z0: t.z0, ux: (t.x1 - t.x0) / L, uz: (t.z1 - t.z0) / L, L, b: t.b, yF: y0, yK: y0 + 1.62, n });
	for (const [x, z, ry] of [[6030.4, 15073.6, 2.2], [6011.5, 15074.8, 3.5], [6003.2, 15056.8, 0.9]]) T.bank(N, x, hy(x, z), z, ry);
	// Auf den Fotos nur Pflanzkübel mit roten Blumen und Efeu am Treppenturm: Kübel im Hof
	for (const [x, z] of [[6004.4, 15058.9], [6012.8, 15061.6], [6016.5, 15067.8], [6015.8, 15075.5]]) { const y = hy(x, z); N.cyl('sQuader', x, y, z, 0.36, 0.3, 0.5, 10, 0xb89a74); N.kugel('sBlatt', x, y + 0.62, z, 0.3, 8, 0xffffff, 0.8); for (let k = 0; k < 6; k++) N.kugel('farbe', x + Math.cos(k * 1.1) * 0.2, y + 0.82 + (k % 2) * 0.06, z + Math.sin(k * 1.1) * 0.2, 0.055, 6, 0xc62b2b); }
}
// Fläche (Vieleck) als Gitter, auf das Gelände gelegt, uv in Metern
function flaecheAufGelaende(Sa, ring, mat, hy, dy, schritt, farbe) {
	let r = ring.slice(); if (THREE.ShapeUtils.isClockWise(r)) r.reverse(); const tris = THREE.ShapeUtils.triangulateShape(r, []);
	const rec = (a, b, c, t) => {
		const ab = a.distanceTo(b), bc = b.distanceTo(c), ca = c.distanceTo(a), m = Math.max(ab, bc, ca);
		if (m > 2.6 && t < 7) { const mid = (p, q) => new THREE.Vector2((p.x + q.x) / 2, (p.y + q.y) / 2); if (m === ab) { const d = mid(a, b); rec(a, d, c, t + 1); rec(d, b, c, t + 1); } else if (m === bc) { const d = mid(b, c); rec(a, b, d, t + 1); rec(a, d, c, t + 1); } else { const d = mid(c, a); rec(a, b, d, t + 1); rec(d, b, c, t + 1); } return; }
		const P = q => [q.x, hy(q.x, q.y) + dy, q.y], pa = P(a), pb = P(b), pc = P(c), k = (pb[0] - pa[0]) * (pc[2] - pa[2]) - (pb[2] - pa[2]) * (pc[0] - pa[0]);
		if (k > 0) Sa.tri(mat, pa, pc, pb, [pa[0], pa[2]], [pc[0], pc[2]], [pb[0], pb[2]], farbe); else Sa.tri(mat, pa, pb, pc, [pa[0], pa[2]], [pb[0], pb[2]], [pc[0], pc[2]], farbe);
	};
	for (const [a, b, c] of tris) rec(r[a], r[b], r[c], 0);
}

// ---------- Terrasse (Substruktion CGU: Fläche 225,0 m) ----------
function terrasse(F, N, W, mine, hy, klein) {
	const cgu = mine.find(b => b.id === '0003RCGU'); if (!cgu) return;
	const big = cgu.d.map(pts3).find(p => p.length > 20); if (!big) return;
	let ring = []; for (const p of big) { const l = ring[ring.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[2] - l[1]) > 0.5) ring.push([p[0], p[2]]); }
	const Y = big[0][1];
	ST.terrasse = { ring: ring.flat(), y: Y };
	const V = ring.map(p => new THREE.Vector2(p[0], p[1]));
	const ty = (x, z) => Math.max(hy(x, z), Y - 0.3);                   // Gelände der Plattform (DGM ≈ Y)
	flaecheAufGelaende(F, V, 'sKies', ty, 0.05, 1, 0xffffff);
	// helle Plattenstreifen (Wege) wie im Foto: zwei parallele Bänder von der Treppe zum Becken
	const strip = (x0, z0, x1, z1, b) => { const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, ry = Math.atan2(-dz, dx); N.box('sPlatte', (x0 + x1) / 2, ty((x0 + x1) / 2, (z0 + z1) / 2) + 0.07, (z0 + z1) / 2, L, 0.06, b, ry, 0xc8c4b8); };
	strip(5992, 15094, 5972, 15090, 1.3); strip(5992, 15097, 5972, 15093.4, 1.3);
	// Rasenkreis mit Kopfsteinring und Becken
	const yb = ty(BECKEN.x, BECKEN.z);
	N.cyl('kopf', BECKEN.x, yb + 0.03, BECKEN.z, 6.7, 6.7, 0.07, 28, 0xffffff); N.cyl('sGras', BECKEN.x, yb + 0.06, BECKEN.z, 5.5, 5.5, 0.08, 28, 0xffffff);
	T.becken(N, BECKEN.x, yb + 0.1, BECKEN.z, 3.3);
	for (const [x, z, ry] of KANONEN) T.kanone(N, x, ty(x, z) + 0.06, z, ry);
	T.wachhaus(N, WACHHAUS.x, hy(WACHHAUS.x, WACHHAUS.z) - 0.2, WACHHAUS.z);
	for (const [x, z, ry] of BAENKE) T.bank(N, x, ty(x, z), z, ry);
	// Brüstung (Foto Terrasse): helle Sandsteinwand ~1 m mit Deckplatte, dazu Pfeiler alle ~6 m; nur dort, wo es nach außen abfällt, mit Lücken an den Aufgängen
	const fl = flaeche2(ring), pr = [];
	for (let i = 0; i < ring.length; i++) {
		const a = ring[i], c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 1.2) continue;
		const dx = (c[0] - a[0]) / L, dz = (c[1] - a[1]) / L, nx = fl > 0 ? dz : -dz, nz = fl > 0 ? -dx : dx; // nach außen
		const mx = (a[0] + c[0]) / 2 + nx * 2.2, mz = (a[1] + c[1]) / 2 + nz * 2.2;
		if (hy(mx, mz) > Y - 2.5) continue;                 // anschließendes Gebäude/Gelände: keine Brüstung
		const ry = Math.atan2(-dz, dx);
		const offen = t => { const x = a[0] + dx * t, z = a[1] + dz * t; return AUFGAENGE.some(([ox, oz]) => Math.hypot(x - ox, z - oz) < 2.3); };
		const teile = []; let von = null;
		for (let t = 0; t <= L + 0.001; t += 0.25) { if (!offen(Math.min(t, L))) { if (von === null) von = t; } else if (von !== null) { teile.push([von, t]); von = null; } }
		if (von !== null) teile.push([von, L]);
		for (const [t0, t1] of teile) {
			const l = t1 - t0; if (l < 0.4) continue; const x0 = a[0] + dx * t0, z0 = a[1] + dz * t0, x1 = a[0] + dx * t1, z1 = a[1] + dz * t1, mx0 = (x0 + x1) / 2, mz0 = (z0 + z1) / 2;
			N.box('sQuader', mx0, Y + 0.5, mz0, l + 0.04, 1.0, 0.5, ry, 0xddd0b0); N.box('sQuader', mx0, Y + 1.04, mz0, l + 0.06, 0.1, 0.66, ry, 0xe8dcc0);
			const np = Math.floor(l / 6) + 1; for (let k = 0; k <= np; k++) { const u = k / np; N.box('sQuader', x0 + (x1 - x0) * u, Y + 0.72, z0 + (z1 - z0) * u, 0.6, 1.45, 0.6, ry, 0xe0d4b6); }
			pr.push([x0, z0, x1, z1]);
		}
	}
	ST.parapet = pr;
}

// ---------- Torhaus West (aus OSM: Durchgang Am Schloß); Maße geschätzt ----------
function torhaus(F, N, hy, klein) {
	const { x, z, rich } = TORHAUS, y = hy(x, z);
	const ax = Math.cos(rich), az = Math.sin(rich), px = -az, pz = ax;    // Weg- und Querrichtung
	const L = 7.5, H = 7.4;
	// zwei Pfeiler-Blöcke mit Durchfahrt 4,2 m (Auto 1,9 m + Spielraum; vorher 3,4 m: Auto blieb hängen)
	for (const s of [-1, 1]) { const o = s * (2.1 + 2.3); F.box('sBruch', x + px * o, y + H / 2 - 0.5, z + pz * o, 4.6, H + 1, L, Math.atan2(ax, az), 0xf0dcc0); }
	F.box('sBruch', x, y + 4.2 + (H - 4.2) / 2, z, 4.3, H - 4.2, L, Math.atan2(ax, az), 0xf0dcc0);       // Brücke über dem Bogen
	F.cyl('sSchiefer', x, y + H, z, 6.8, 0.1, 4.2, 4, 0xffffff, false, Math.atan2(ax, az) + Math.PI / 4);   // Walmdach
	N.cyl('sKupfer', x, y + H + 4.1, z, 0.1, 0.1, 0.3, 6); T.spitzenSchmuck(N, x, y + H + 4.2, z, 0.2, 1.2, false); ST.fahnen.push({ x, y: y + H + 4.9, z, laenge: 1.0, hoch: 0.55 });
	// Bogen und Fallgitter, beide Seiten
	for (const s of [-1, 1]) { const bx = x + ax * s * (L / 2), bz = z + az * s * (L / 2); torbogen(N, bx, y, bz, Math.atan2(ax, az), 4.2, 3.9, s); }
	tunnelInnen(F, N, x - ax * L / 2, z - az * L / 2, x + ax * L / 2, z + az * L / 2, 4.2, 3.9, y, hy);
	for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const wx = x + ax * s * (L / 2 + 0.05) + px * (-1.6 + k * 1.6), wz = z + az * s * (L / 2 + 0.05) + pz * (-1.6 + k * 1.6); N.box('sEisen', wx, y + 2.6, wz, 0.05, 2.4, 0.05, 0, 0xffffff); }
	ST.torhaus = { x, z, ax, az, px, pz, L }; ST.torhausY = y;
}
// Steinbogen (Rundbogen aus Keilsteinen, ocker und rot gemischt) mit Gewändepfosten und Wappen; (x, y, z) Mitte unten, ry = Achse (Blickrichtung des Tors), s = Seite
function torbogen(N, x, y, z, ry, breite, hoehe, s) {
	const cs = Math.cos(ry), sn = Math.sin(ry), hb = breite / 2, spr = hoehe - hb, ab = 0.12 * s;
	const W = (lx, ly, lz) => [x + cs * lx + sn * (lz + ab), y + ly, z - sn * lx + cs * (lz + ab)];
	for (const k of [-1, 1]) { const p = W(k * (hb + 0.22), spr / 2, 0.0); N.box('sQuader', p[0], p[1], p[2], 0.44, spr, 0.7, ry, k > 0 ? 0xd88e68 : 0xe2c79a); }
	{ const p = W(0, hoehe + 1.15, 0.05); T.wappenWelt(N, p[0], p[1], p[2], s > 0 ? ry : ry + Math.PI, 1.2); }
	const n = 11;
	for (let i = 0; i < n; i++) { const t = Math.PI * (i + 0.5) / n, lx = Math.cos(t) * (hb + 0.22), ly = spr + Math.sin(t) * (hb + 0.22), p = W(lx, ly, 0); N.box('sQuader', p[0], p[1], p[2], 0.48, 0.46, 0.7, ry, i % 2 ? 0xd88e68 : 0xe6cd9e, 0, t - Math.PI / 2); }
}
// Tunnel (Boden Kopfstein dunkel, Wände und Tonnengewölbe nach innen gerichtet)
function tunnelInnen(F, N, ax, az, bx, bz, breite, hoehe, y, hy, y2 = y) {
	const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, px = -dz, pz = dx, hb = breite / 2, spr = hoehe - hb, n = 8;
	const Q = (u, v, h) => [ax + dx * u + px * v, y + (y2 - y) * u / L + h, az + dz * u + pz * v];   // Boden steigt vom Eingang (y) zum Ausgang (y2)
	// Boden
	N.vier('kopf', Q(0, -hb, 0.03), Q(0, hb, 0.03), Q(L, hb, 0.03), Q(L, -hb, 0.03), [0, 0], [breite, 0], [breite, L], [0, L], 0xffffff);
	// Wände (Normale nach innen) und Gewölbe
	const prof = [[-hb, 0], [-hb, spr]]; for (let i = 1; i < n; i++) { const t = Math.PI * i / n; prof.push([-Math.cos(t) * hb, spr + Math.sin(t) * hb]); } prof.push([hb, spr], [hb, 0]);
	for (let i = 0; i < prof.length - 1; i++) { const a = prof[i], b = prof[i + 1]; N.vier('sBruch', Q(0, a[0], a[1]), Q(0, b[0], b[1]), Q(L, b[0], b[1]), Q(L, a[0], a[1]), [0, a[1]], [0, b[1]], [L, b[1]], [L, a[1]], 0xcdb89a); }
}

// ---------- Torpassage (Ost) in den Hof ----------
function passage(F, N, hy, klein, W) {
	const p = PASSAGE, ry = Math.atan2(p.dx, p.dz);
	const ax = p.sx - p.dx * 0.7, az = p.sz - p.dz * 0.7, bx = p.sx + p.dx * (p.L + 0.7), bz = p.sz + p.dz * (p.L + 0.7);
	const yA = hy(ax, az), yB = hy(bx, bz);   // Boden folgt dem Gelände von der Außenseite (tiefer) zum Hof: keine Stufe am Eingang
	tunnelInnen(F, N, ax, az, bx, bz, p.breit, p.hoch, yA, hy, yB);
	for (const [x, z, s] of [[p.sx - p.dx * 0.05, p.sz - p.dz * 0.05, -1], [p.sx + p.dx * (p.L + 0.05), p.sz + p.dz * (p.L + 0.05), 1]]) torbogen(N, x, s < 0 ? yA : yB, z, ry, p.breit, p.hoch, s);
	ST.passage = { ax, az, dx: p.dx, dz: p.dz, L: p.L + 1.4, hb: p.breit / 2, yA, yB }; ST.passageY = yA;
	for (const [x, z] of [[p.sx + p.dz * 2.8 + p.dx * 0.4, p.sz - p.dx * 2.8 + p.dz * 0.4], [p.sx + p.dx * p.L - p.dz * 2.8 - p.dx * 0.4, p.sz + p.dz * p.L + p.dx * 2.8 - p.dz * 0.4]]) T.laterne(N, x, hy(x, z), z, 2.3);
}

// ---------- Straßenzeug: Laternen, Weg-Pflaster um das Schloss ----------
function strassenzeug(F, N, W, hy) {
	for (const [x, z] of LATERNEN) { T.laterne(N, x, hy(x, z), z, 2.7); const r = 3.4, y = hy(x, z) + 0.2; N.vier('sLicht', [x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r], [0, 0], [1, 0], [1, 1], [0, 1], 0xffffff); }   // Lichtpfütze nachts
	// Zufahrt Am Schloß: baut der Kachelbau aus OSM (pedestrian/living_street, Fahrbahn mit eigener Höhe über dem Gelände, lege() in welt_amt.js). Ein zweites Kopfsteinband hier lag 3 cm über dem Gelände,
	// aber bis 0,8 m unter bzw. gleichauf (1 cm) mit der Fahrbahn: Flimmern (z-Fighting) und eine zweite Fläche unter der Straße (31.12.2026 entfernt, Boden/Physik = welt.boden der Fahrbahn).
}

// ---------- Stützmauern des Schlossbergs (OSM retaining_wall), Bruchstein, Deckplatte ----------
// Alle 1,5 m am Gelände abgetastet (01.01.2027): Wo es quer oder längs mehrere Meter springt, steht schon die Bastion bzw. Ringmauer; dort kletterte das Mauerband sonst schräg bis zur Terrasse hinauf.
function stuetzLaeufe(hy) {
	const L = [];
	for (const w of STUETZ) {
		let lauf = [], alt = null; const ab = () => { if (lauf.length > 2) { for (let q = 0; q < 3; q++) { const h = lauf.map(p => p[1]); lauf.forEach((p, k) => { p[1] = (h[Math.max(0, k - 1)] + h[k] + h[Math.min(h.length - 1, k + 1)]) / 3; }); } L.push(lauf); } lauf = []; alt = null; }; // Krone geglättet, sonst wellig
		for (let i = 0; i + 1 < w.length; i++) {
			const [x0, z0] = w[i], [x1, z1] = w[i + 1], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.5));
			for (let k = i ? 1 : 0; k <= n; k++) {
				const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n, H = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => hy(x + a, z + b)), hi = Math.max(...H), lo = Math.min(...H);
				if (hi - lo > 3.2) { ab(); continue; }
				if (alt !== null && Math.abs(hi - alt) > 1.3) ab();
				lauf.push([x, hi + 0.1, z]); alt = hi;
			}
		}
		ab();
	}
	return L;
}
function stuetzmauern(F, N, hy) {
	for (const P of stuetzLaeufe(hy)) {
		F.band('sBruch', P, [[-0.35, -4], [-0.35, 0.95], [0.35, 0.95], [0.35, -4]], 0xe8d8b8, true, 3.6);
		N.band('sQuader', P, [[-0.46, 0.92], [-0.46, 1.04], [0.46, 1.04], [0.46, 0.92]], 0xe6dabc, true, 2.4);
	}
}

// ---------- Ringmauer (CGV): Zinnen entlang der Oberkante ----------
function ringmauerZinnen(N, mine) {
	const b = mine.find(x => x.id === '0003RCGV'); if (!b) return;
	for (const w of b.w) {
		const P = pts3(w), n = newell(P); if (Math.abs(n[1]) > 0.3) continue; const ymax = Math.max(...P.map(p => p[1])), top = P.filter(p => p[1] > ymax - 0.05); if (top.length < 2) continue;
		top.sort((a, c) => (a[0] - c[0]) || (a[2] - c[2])); const a = top[0], c = top[top.length - 1]; if (Math.hypot(c[0] - a[0], c[2] - a[2]) < 2) continue;
		T.zinnen(N, [[a[0], a[2]], [c[0], c[2]]], ymax, { takt: 1.5, hoch: 0.9, dicke: 0.6, farbe: 0xdccfae });
	}
}

// ---------- Kollision ----------
function sperrenBauen(W, mine, hy) {
	const S = W.sperren;
	for (const b of mine) {
		if (ERSATZ.has(b.id) || b.id === '0003RCGU') continue;
		for (const f of b.f || []) if (f.length >= 6) S.vieleck(f, { haus: true, oben: b.oben, top: b.oben });
	}
	const R0 = RUNDTURM; S.kreis(R0.x, R0.z, R0.r + 0.2, { haus: true, oben: R0.y1, top: R0.y1 });
	// Stützmauern (1 m, überkletterbar), Terrassenbrüstung (unübersteigbar, damit man nicht abstürzt)
	for (const P of stuetzLaeufe(hy)) for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], top = Math.max(a[1], b[1]) + 0.95; S.strecke(a[0], a[2], b[0], b[2], 0.45, { zaun: true, art: 'm', top, oben: top }); }
	for (const [ax, az, bx, bz] of ST.parapet || []) S.strecke(ax, az, bx, bz, 0.3, { mauer: true, oben: 1e4, top: 1e4 });
	if (ST.terrasse) S.kreis(BECKEN.x, BECKEN.z, 3.6, { sitz: 'haus', oben: ST.terrasse.y + 0.9, top: ST.terrasse.y + 0.9 });
	const wh = WACHHAUS; S.kasten(wh.x, wh.z, 1.4, 1.4, 0, { haus: true, oben: 230, top: 230 });
	if (ST.terrasse) for (const [x, z] of KANONEN) S.kreis(x, z, 0.6, { sitz: 'haus', oben: ST.terrasse.y + 1.0, top: ST.terrasse.y + 1.0 });
	for (const [ax, az, bx, bz, top] of ST.zaeune) S.strecke(ax, az, bx, bz, 0.2, { zaun: true, art: 'm', top, oben: top });
	// Torhaus West: zwei Pfeiler
	const t = ST.torhaus; if (t) for (const s of [-1, 1]) { const o = s * 4.4; S.kasten(t.x + t.px * o, t.z + t.pz * o, t.L / 2, 2.3, Math.atan2(-t.az, t.ax) * 180 / Math.PI, { haus: true, oben: 240, top: 240 }); }
	// Torpassage Ost: Ausnahme im Gitter (die LoD2-Grundrisse überdecken den Durchgang)
	const P = ST.passage; if (P && !S._passage) {
		S._passage = true; const p0 = S.pruefe.bind(S);
		S.pruefe = (x, z, r) => { const dx = x - P.ax, dz = z - P.az, u = dx * P.dx + dz * P.dz, v = -dx * P.dz + dz * P.dx; if (u > -0.3 && u < P.L + 1.2 && Math.abs(v) < P.hb - r * 0.7) return null; return p0(x, z, r); };
	}
}

// ---------- Fachwerk der Hofseite: Schwelle auf Balkenköpfen und Knaggen, Eckständer, Auskragung (Fotos 12–15) ----------
function fachwerkRahmen(N, A, poly, ymin, ymax, umin, umax, yS) {
	const L = umax - umin, um = (umin + umax) / 2, ab = FW_AB, dunkel = 0x4a1e18;
	T.wk(N, A, 'sHolz', um, yS + 0.04, ab - 0.02, L + 0.1, 0.3, 0.68, dunkel);                                                  // Schwelle, kragt vor
	for (let u = umin + 0.45; u < umax - 0.2; u += 0.95) T.wk(N, A, 'sHolz', u, yS - 0.24, ab * 0.5 - 0.02, 0.2, 0.36, ab + 0.12, dunkel);   // Balkenköpfe
	for (let u = umin + 1.3; u < umax - 0.7; u += 2.5) T.wk(N, A, 'sQuader', u, yS - 0.6, 0.13, 0.3, 0.7, 0.26, 0xdccfae);                       // Steinkonsolen unter der Auskragung
	for (const u of [umin + 0.17, umax - 0.17]) {                                                                                  // Eckständer
		let top = yS + 2; for (let y = ymax; y > yS + 1; y -= 0.25) if (imVieleck2(u, y, poly)) { top = y; break; }
		T.wk(N, A, 'sHolz', u, (yS + top) / 2, ab / 2 + 0.02, 0.36, top - yS, ab + 0.12, dunkel);
	}
}

// ---------- große Freitreppe im Hof (Fotos 13/14): 17 Stufen auf 3,4 m Breite, Podest an der Hofwand, Balustrade mit Kugeln, Steinlöwen am Fuß, Portal ----------
function grosseTreppe(N, hy, klein) {
	let best = null;
	for (const w of ST.hofWaende) { const m = T.zuWelt(w.A, (w.umin + w.umax) / 2, 0, 0), d = Math.hypot(m[0] - TREPPE_M[0], m[2] - TREPPE_M[1]); if (d < 8 && w.umax - w.umin > 4 && w.A.nx * TREPPE_N[0] + w.A.nz * TREPPE_N[1] > 0.95 && (!best || d < best.d)) best = { ...w, d }; }
	if (!best) { ST.treppeFehlt = true; return; }
	const A = best.A, uc = (best.umin + best.umax) / 2, P = (u, ab) => T.zuWelt(A, uc + u, 0, ab), ry = Math.atan2(A.nx, A.nz);
	const fuss = P(0, 7.0), kopf = P(0, 2.0), yg = hy(fuss[0], fuss[2]), n = 17, yL = yg + n * 0.17, hb = 1.9;
	T.treppe(N, fuss[0], fuss[2], kopf[0], kopf[2], 3.4, yg, yL, { farbe: 0xe6d9bc });
	ST.treppen.push({ x0: fuss[0], z0: fuss[2], ux: -A.nx, uz: -A.nz, L: 5.0, b: 3.4, yF: yg, yK: yL, n });
	const lt = P(0, 2.0); ST.treppen.push({ x0: lt[0], z0: lt[2], ux: -A.nx, uz: -A.nz, L: 2.3, b: 3.8, yF: yL, yK: yL, n: 1 });   // Podest
	const c = P(0, 0.85), H = yL - yg + 0.5; N.box('sQuader', c[0], yL - H / 2, c[2], hb * 2, H, 2.3, ry, 0xe6d9bc);                      // Podestblock
	N.box('sQuader', c[0], yL + 0.02, c[2], hb * 2 + 0.1, 0.06, 2.4, ry, 0xf0e6d0);
	for (const s of [-1, 1]) {                                                                                                             // Brüstung am Podest und Sperren
		const a = P(s * (hb - 0.17), 2.0), b2 = P(s * (hb - 0.17), -0.1), m = [(a[0] + b2[0]) / 2, (a[2] + b2[2]) / 2];
		N.box('sQuader', m[0], yL + 0.5, m[1], 0.34, 1.0, 2.1, ry, 0xe6d9bc); N.box('sQuader', m[0], yL + 1.05, m[1], 0.46, 0.1, 2.2, ry, 0xf0e6d0);
		const f0 = P(s * 1.9, 7.0), f1 = P(s * 1.9, 0); ST.zaeune.push([f0[0], f0[2], f1[0], f1[2], yL + 1.0]);
		const sk = P(s * 2.4, 7.3); T.skulptur(N, sk[0], hy(sk[0], sk[2]), sk[2], ry);                                                      // Löwe am Fuß
	}
	const lp = P(hb + 0.5, 1.2); T.laterne(N, lp[0], yL, lp[2], 2.2);
	T.portal(N, A, uc - 0.9, yL + 0.02, 1.8, 3.0, { art: 's', stufen: 0, klein, wappen: true });
}

// ---------- Fahnen: Wetterfahnen und Spitzenfahnen wehen nach der Uhrzeit (gleich für alle Mitspieler) ----------
function fahnenMesh(S) {
	const n = ST.fahnen.length, pos = new Float32Array(n * 14 * 3), col = new Float32Array(n * 14 * 3), idx = [], r = new THREE.Color(0xb3262e), w = new THREE.Color(0xf0eee6);
	for (let i = 0; i < n; i++) for (let j = 0; j < 7; j++) {
		const b = i * 14 + j * 2; col.set([r.r, r.g, r.b], b * 3); col.set([w.r, w.g, w.b], (b + 1) * 3);
		if (j < 6) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
	}
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
	const m = new THREE.Mesh(g, S.sFahne); m.name = 'schloss-fahnen'; m.frustumCulled = false; ST.fahnenMesh = m; fahnenBewegen(); return m;
}
function fahnenBewegen() {
	const M = ST.fahnenMesh; if (!M) return; const t = Date.now(), pos = M.geometry.attributes.position;
	ST.fahnen.forEach((f, i) => {
		const a = 0.9 + 0.8 * Math.sin(t / 31000 + i * 1.7), dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
		for (let j = 0; j < 7; j++) {
			const s = j / 6, wv = Math.sin(t / 330 - s * 5 + i) * 0.16 * s * f.laenge, x = f.x + dx * s * f.laenge + px * wv, z = f.z + dz * s * f.laenge + pz * wv, hg = -0.08 * s * f.hoch * (1 + Math.sin(t / 800 + i));
			pos.setXYZ(i * 14 + j * 2, x, f.y + f.hoch + hg, z); pos.setXYZ(i * 14 + j * 2 + 1, x, f.y + hg, z);
		}
	});
	pos.needsUpdate = true;
}

// ---------- Portal der Terrassenseite: neugotisches Spitzbogenportal in der breitesten Wand zum Becken (Foto „Südfassade“) ----------
function terrassenPortal(N, hy, klein) {
	let best = null; for (const w of ST.terrWaende) { const L = w.umax - w.umin; if (L > 8 && (!best || L > best.umax - best.umin)) best = w; }
	if (!best) { ST.portalFehlt = true; return; }
	const A = best.A, uc = (best.umin + best.umax) / 2, m = T.zuWelt(A, uc, 0, 0), y0 = Math.max(best.ymin, hy(m[0], m[2]), (ST.terrasse?.y ?? 225) - 0.3) + 0.02;
	if (!imVieleck2(uc, y0 + 1, best.poly) || !imVieleck2(uc, y0 + 5, best.poly)) return;
	T.portal(N, A, uc - 1.1, y0, 2.2, 4.0, { art: 's', stufen: 3, klein, wappen: true });
	for (const s of [-1, 1]) T.fenster(N, A, uc + s * 3.1 - 0.55, y0 + 1.3, 1.1, 2.2, { art: 's', glas: 'sFenster', klein });   // Spitzbogenfenster neben dem Portal
}
