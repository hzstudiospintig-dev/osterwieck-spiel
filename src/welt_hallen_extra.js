// Hallen-System, Zubehör nach Handliste (Paket A, 31.12.2026): Silos und Tanks, Werbepylon, Fahnenmasten, Glasanbau (Gartencenter), Photovoltaik mit Menge und Anordnung.
// Felder: siehe HALLEN_FORMAT.md (Nachtrag Runde 2). Orte als Spielkoordinaten x/z oder relativ zu einer Front (s Seite, u m von der Frontmitte, + = rechts von außen gesehen, d m vor der Wand).
import * as THREE from 'three';
import { quader } from './gebaeude_detail.js';
import { L } from './welt_hallen_stoff.js';
import { F, WEISS } from './welt_hallen_wand.js';

const klemme = (x, a, b) => Math.max(a, Math.min(b, x));
const komp = n => Math.abs(n[0]) >= Math.abs(n[1]) ? (n[0] > 0 ? 'O' : 'W') : (n[1] > 0 ? 'S' : 'N');
const HEX = v => typeof v === 'string' ? parseInt(v, 16) : v;

// Ort eines Zubehörteils: { x, z, nx, nz (Richtung nach außen), rx, rz (rechts von außen gesehen) } oder null
export function ortAn(m, o) {
	const fr = m._fr?.fronten || [];
	const wahl = s => { let b = null; for (const f of fr) if ((s == null || s === '*' || s === 'L' && f.rolle !== 'K' || s === 'K' && f.rolle === 'K' || s === f.rolle || s === komp(f.n)) && (!b || f.L > b.L)) b = f; return b || fr.reduce((a, f) => !a || f.L > a.L ? f : a, null); };
	const f = wahl(o.s); if (!f && o.x == null) return null;
	let nx = 0, nz = 1, rx = 1, rz = 0; if (f) { nx = f.n[0]; nz = f.n[1]; const w = f.stuecke[0].w, sg = w.r[0] * w.n[1] - w.r[1] * w.n[0] >= 0 ? 1 : -1; rx = w.r[0] * sg; rz = w.r[1] * sg; }
	if (o.x != null && o.z != null) return { x: o.x, z: o.z, nx, nz, rx, rz };
	const w0 = f.stuecke[0].w, sx = w0.o[0] + w0.r[0] * (f.L / 2), sz = w0.o[1] + w0.r[1] * (f.L / 2), u = o.u || 0, d = o.d || 0;
	return { x: sx + rx * u + nx * d, z: sz + rz * u + nz * d, nx, nz, rx, rz };
}

// Silos, Tanks, Kessel: Prisma mit 18 Seiten, Haube
function silos(C, m) {
	const H = C.hw;
	for (const s of m.silos || []) {
		const P = ortAn(m, s); if (!P) continue;
		const n = Math.max(1, s.n || 1), r = s.r || 3, h = s.h || 12, art = s.art || 'silo', dx = s.dx ?? (2 * r + 0.6), dz = s.dz ?? 0;
		const l = art === 'tank' ? L.sandwich : art === 'kessel' ? L.beton : L.trapez, f0 = H.tint(l, F(HEX(s.farbe ?? (art === 'tank' ? 0xd9d9d3 : art === 'kessel' ? 0x8a8a86 : 0xb9bcbd)))), SEG = 18;
		for (let k = 0; k < n; k++) {
			const cx = P.x + k * dx, cz = P.z + k * dz, y0 = C.hoehe(cx, cz) - 0.6, y1 = y0 + h + 0.6, ap = y1 + (art === 'tank' ? r * 0.25 : r * 0.5);
			H.setze(l, 0, l === L.trapez ? 2.0 : 6.0, 2.0);
			const pos = i => [cx + Math.cos(i / SEG * 2 * Math.PI) * r, cz + Math.sin(i / SEG * 2 * Math.PI) * r], wrap = 2 * Math.PI * r;
			for (let i = 0; i < SEG; i++) {
				const [ax, az] = pos(i), [bx, bz] = pos(i + 1), t0 = i / SEG * wrap, t1 = (i + 1) / SEG * wrap, na = [Math.cos(i / SEG * 2 * Math.PI), Math.sin(i / SEG * 2 * Math.PI)], nb = [Math.cos((i + 1) / SEG * 2 * Math.PI), Math.sin((i + 1) / SEG * 2 * Math.PI)];
				const e = (x, y, z, nn, u, v) => H.ecke(x, y, z, nn[0], 0, nn[1], u, v, f0, Math.max(0, y - y0 - 0.6));
				H.viereck(e(ax, y0, az, na, t0, 0), e(bx, y0, bz, nb, t1, 0), e(bx, y1, bz, nb, t1, y1 - y0), e(ax, y1, az, na, t0, y1 - y0));
				const q = (x, y, z, nn, u, v) => H.ecke(x, y, z, nn[0], 0.6, nn[1], u, v, f0, 99);
				H.dreieck(q(ax, y1, az, [na[0] * 0.8, na[1] * 0.8], t0, 0), q(bx, y1, bz, [nb[0] * 0.8, nb[1] * 0.8], t1, 0), q(cx, ap, cz, [0, 0], (t0 + t1) / 2, 3));
			}
			if (C.HS >= 1) { const U = [1, 0], N = [0, 1]; quader(C.fein || C.putz, [cx, y0 + 0.6 + 2, cz - r - 0.1], U, N, 0.5, h - 2.4, 0.12, F(0x6d747a), { unten: false }); } // Steigleiter außen
		}
	}
}
// Werbepylon: Pfosten mit beidseitigem Schild
function pylon(C, m) {
	const p = m.pylon; if (!p) return; const P = ortAn(m, p); if (!P) return;
	const h = p.h || 12, b = p.b || 2.2, text = (p.text || '').toUpperCase().slice(0, 14), fz = (p.farbe ?? '1a4fa3').toString().replace('0x', ''), y0 = C.hoehe(P.x, P.z) - 0.3, U = [P.rx, P.rz], N = [P.nx, P.nz];
	quader(C.putz, [P.x, y0, P.z], U, N, 0.5, h - 2.8, 0.5, F(0x6d747a), { unten: false });
	quader(C.putz, [P.x, y0 + h - 3.2, P.z], U, N, b + 0.2, 3.2, 0.34, F(0x2f3438), { unten: false, vorn: false, hinten: false });
	if (!C.schilder || !C.atlas) return; const zl = C.atlas.zelle(text, fz.padStart(6, '0'));
	for (const s of [1, -1]) {
		const nx = P.nx * s, nz = P.nz * s, rx = -P.rz * s * -1, rz = P.rx * s * -1, dd = 0.2, a = C.schilder.n;
		const q = (u, y, tu, tv) => C.schilder.ecke(P.x + P.rx * u * s + nx * dd, y0 + y, P.z + P.rz * u * s + nz * dd, nx, 0, nz, tu, tv, WEISS);
		q(b / 2, h - 3.0, zl.u1, zl.v0); q(-b / 2, h - 3.0, zl.u0, zl.v0); q(-b / 2, h - 0.2, zl.u0, zl.v1); q(b / 2, h - 0.2, zl.u1, zl.v1); C.schilder.viereck(a, a + 1, a + 2, a + 3);
	}
}
// Fahnenmasten
function fahnen(C, m) {
	const f = m.fahnen; if (!f) return; const P = ortAn(m, f); if (!P) return;
	const n = Math.max(1, f.n || 1), dx = f.dx ?? 2.2, dz = f.dz ?? 0, h = f.h || 8, farben = (f.farben || ['d3202a']).map(HEX), U = [P.rx, P.rz], N = [P.nx, P.nz];
	for (let k = 0; k < n; k++) {
		const x = P.x + k * dx, z = P.z + k * dz, y0 = C.hoehe(x, z) - 0.2;
		quader(C.putz, [x, y0, z], U, N, 0.14, h, 0.14, F(0xb9bcbd), { unten: false });
		quader(C.fein || C.putz, [x + P.rx * 0.8, y0 + h - 2.2, z + P.rz * 0.8], U, N, 1.6, 1.0, 0.03, F(farben[k % farben.length]), { unten: false });
	}
}
// Glasanbau (Gartencenter): Wände und Satteldach aus Glas, Rahmen
function anbauGlas(C, m) {
	const a = m.anbau_glas; if (!a) return; const P = ortAn(m, { s: a.s, u: a.u, d: 0 }); if (!P) return;
	const H = C.hw, b = a.b || 14, t = a.t || 8, h = a.h || 3.6, first = h + Math.min(2.4, b * 0.16), rahm = F(HEX(a.farbe ?? 0xdde2e4)), y0 = C.hoehe(P.x, P.z) - 0.1, hw = b / 2;
	const pt = (u, d, y) => [P.x + P.rx * u + P.nx * d, y0 + y, P.z + P.rz * u + P.nz * d];
	const ua = [P.rx, 0, P.rz], na = [P.nx, 0, P.nz], glas = H.tint(L.profilglas, F(0xe4eef0)), ws = H.tint(L.schaufenster, WEISS);
	const wand = (A, B, nn, uu) => { H.poly(L.schaufenster, [pt(A[0], A[1], 0), pt(B[0], B[1], 0), pt(B[0], B[1], h), pt(A[0], A[1], h)], nn, ws, uu, 2.3, 3.0, 5, 99); };
	wand([-hw, t], [hw, t], na, ua);                                                                                       // Vorderseite
	wand([-hw, 0], [-hw, t], [-P.rx, 0, -P.rz], na); wand([hw, t], [hw, 0], [P.rx, 0, P.rz], na);                         // Seiten
	// Giebelflächen (Dreieck über der Vorderseite) und Dach
	H.poly(L.schaufenster, [pt(-hw, t, h), pt(hw, t, h), pt(0, t, first)], na, ws, ua, 2.3, 3.0, 5);
	const nl = [-P.rx * 0.45 + 0, 0.9, -P.rz * 0.45], nr = [P.rx * 0.45, 0.9, P.rz * 0.45], ll = Math.hypot(...nl), lr = Math.hypot(...nr);
	H.poly(L.profilglas, [pt(-hw, 0, h), pt(-hw, t, h), pt(0, t, first), pt(0, 0, first)], nl.map(v => v / ll), glas, na, 1.04, 2.0, 0);
	H.poly(L.profilglas, [pt(hw, t, h), pt(hw, 0, h), pt(0, 0, first), pt(0, t, first)], nr.map(v => v / lr), glas, na, 1.04, 2.0, 0);
	if (C.HS >= 1) { // Rahmen: Eckpfosten, Traufriegel, Sprossen im Raster
		const U = [P.rx, P.rz], N = [P.nx, P.nz], f = C.fein || C.putz;
		for (const u of [-hw, hw]) for (const d of [0.05, t]) quader(f, [P.x + P.rx * u + P.nx * d, y0, P.z + P.rz * u + P.nz * d], U, N, 0.14, h, 0.14, rahm, { unten: false });
		for (let u = -hw + 2.3; u < hw - 0.3; u += 2.3) quader(f, [P.x + P.rx * u + P.nx * t, y0, P.z + P.rz * u + P.nz * t], U, N, 0.07, h, 0.1, rahm, { unten: false });
		quader(f, [P.x + P.nx * t, y0 + h, P.z + P.nz * t], U, N, b + 0.2, 0.14, 0.16, rahm, { unten: false });
	}
}

// ---------- Photovoltaik ----------
// Ebene Fläche in (a, b)-Koordinaten (a entlang, b quer); Reihen mit Modulen 1,0 × 1,75 m. ring = [[a, b], …]
function reihenIn(ring, pitch, tiefe, inset) {
	const aus = [], bs = ring.map(p => p[1]), b0 = Math.min(...bs) + inset, b1 = Math.max(...bs) - inset;
	const schnitt = bb => { const xs = []; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, ay] = ring[i], [bx, by] = ring[j]; if ((ay > bb) !== (by > bb)) xs.push((bx - ax) * (bb - ay) / (by - ay) + ax); } xs.sort((p, q) => p - q); const r = []; for (let k = 0; k + 1 < xs.length; k += 2) r.push([xs[k], xs[k + 1]]); return r; };
	for (let b = b0; b + tiefe <= b1; b += pitch) {
		const A = schnitt(b + 0.02), B = schnitt(b + tiefe - 0.02), M = schnitt(b + tiefe / 2), iv = [];
		for (const x of A) for (const y of B) for (const z of M) { const lo = Math.max(x[0], y[0], z[0]) + inset, hi = Math.min(x[1], y[1], z[1]) - inset; if (hi - lo > 2) iv.push([lo, hi]); }
		if (iv.length) aus.push({ b, iv });
	}
	return aus;
}
export function pvDach(C, h, m, spec, roofs) {
	const H = C.hw, anteil = klemme(spec.anteil ?? 0.5, 0.05, 0.95), ord = spec.anordnung || 'block', neig = (spec.neig ?? (ord === 'block' ? 6 : 10)) * Math.PI / 180, tint = H.tint(L.pv, WEISS);
	const ax = m.hr.achse || [1, 0], flaechen = roofs.slice(0, 3);
	for (const fl of flaechen) {
		const p = fl.p, n = p.length / 3, eben = fl.n[1] > 0.985; let ring, back, up = [0, 1, 0];
		if (eben) { ring = []; for (let i = 0; i < n; i++) ring.push([p[i * 3] * ax[0] + p[i * 3 + 2] * ax[1], -p[i * 3] * ax[1] + p[i * 3 + 2] * ax[0]]); back = (a, b) => [a * ax[0] - b * ax[1], a * ax[1] + b * ax[0]]; }
		else {
			const e = [fl.n[2], 0, -fl.n[0]], el = Math.hypot(e[0], e[2]) || 1; e[0] /= el; e[2] /= el; const sl = [fl.n[1] * e[2] * -1, 0, 0]; // Hangrichtung = n × e
			const s = [fl.n[1] * e[2] - fl.n[2] * e[1], fl.n[2] * e[0] - fl.n[0] * e[2], fl.n[0] * e[1] - fl.n[1] * e[0]];
			ring = []; for (let i = 0; i < n; i++) ring.push([p[i * 3] * e[0] + p[i * 3 + 2] * e[2], p[i * 3] * s[0] + p[i * 3 + 1] * s[1] + p[i * 3 + 2] * s[2]]);
			back = null; fl._pv = { e, s };
		}
		const tiefe = eben ? 1.75 * Math.cos(neig) : 1.75, pitch = eben ? (ord === 'block' ? tiefe + 0.12 : ord === 'ost_west' ? tiefe + 0.15 : tiefe + 1.75 * Math.sin(neig) * 2.0 + 0.3) : 1.8;
		let reihen = reihenIn(ring, pitch, tiefe, eben ? 1.3 : 0.6); if (!reihen.length) continue;
		if (ord === 'block' || !eben) { const k = Math.max(1, Math.round(reihen.length * anteil)), s0 = Math.floor((reihen.length - k) / 2); reihen = reihen.slice(s0, s0 + k); }
		else { let acc = 0; reihen = reihen.filter(() => { acc += anteil; if (acc >= 1) { acc -= 1; return true; } return false; }); }
		let ri = 0;
		for (const r of reihen) for (const [a0, a1] of r.iv) {
			const b0 = r.b, b1 = r.b + tiefe;
			if (eben) {
				const sudRichtung = ax[0] >= 0 ? 1 : -1; // b-Richtung zeigt (−ax1, ax0): z-Anteil = ax0; Süden = +z
				const hochB = sudRichtung > 0 ? -1 : 1, rise = 1.75 * Math.sin(neig), base = fl.p[1] - C.h0 + 0.25, ow = ord === 'ost_west' && ri % 2 ? -1 : 1;
				const yb = bb => { const t = (bb - b0) / tiefe; return base + (ord === 'ost_west' ? (ow > 0 ? t : 1 - t) : (hochB > 0 ? t : 1 - t)) * rise; };
				const P4 = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]) => { const [x, z] = back(a, b); return [x, yb(b), z]; });
				const nrm = ord === 'ost_west' ? [0, Math.cos(neig), 0] : [0, Math.cos(neig), 0];
				const e1 = [P4[1][0] - P4[0][0], P4[1][1] - P4[0][1], P4[1][2] - P4[0][2]], e2 = [P4[3][0] - P4[0][0], P4[3][1] - P4[0][1], P4[3][2] - P4[0][2]];
				let nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const nl = Math.hypot(...nn) || 1; nn = nn.map(v => v / nl); if (nn[1] < 0) nn = nn.map(v => -v);
				const ua = [e1[0], e1[1], e1[2]]; const ul = Math.hypot(...ua) || 1;
				H.poly(L.pv, P4, nn, tint, ua.map(v => v / ul), 1.0, 1.75, 0, 99);
				// Aufständerung: schmaler Streifen unter der hohen Kante (nur zur Optik)
				ri++;
			} else {
				const { e, s } = fl._pv, nn = fl.n, off = 0.12;
				const P4 = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]) => {
					// Punkt auf der Ebene: Ebene durch p0 mit Normale n; Position = p0 + e*(a − p0·e) + s*(b − p0·s)
					const da = a - (p[0] * e[0] + p[2] * e[2]), db = b - (p[0] * s[0] + p[1] * s[1] + p[2] * s[2]);
					return [p[0] + e[0] * da + s[0] * db + nn[0] * off, p[1] - C.h0 + e[1] * da + s[1] * db + nn[1] * off, p[2] + e[2] * da + s[2] * db + nn[2] * off];
				});
				H.poly(L.pv, P4, nn, tint, e, 1.0, 1.75, 0, 99);
			}
		}
	}
}
export function zubehoer(C, h, m) { silos(C, m); pylon(C, m); fahnen(C, m); anbauGlas(C, m); }
