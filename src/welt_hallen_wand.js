// Hallen-System, Zeichnen einer Wand (Paket A, 31.12.2026): Felder einer Front (Tor, Tür, Fenster, Band, Glas, Gitter, Raster) mit Rahmen, Leuchten, Pollern, Nummern.
// Eine Front = mehrere in einer Linie liegende Wandstücke eines Hauses (welt_hallen.js plant sie); jedes Stück zeichnet nur seine eigenen Felder, Maße im Stück (u von 0 bis b).
// Flächen (Wände, Tore, Fenster, Glas) im Hallenstoff `c.H` (welt_hallen_stoff.js), Feinteile (Rahmen, Pfosten, Poller, Leuchten) im Detailgitter `c.fein` (nur nah sichtbar).
import * as THREE from 'three';
import { quader } from './gebaeude_detail.js';
import { L, PER } from './welt_hallen_stoff.js';

export const F = hex => new THREE.Color(typeof hex === 'string' ? parseInt(hex, 16) : hex);
const WEISS = { r: 1, g: 1, b: 1 }, STAHL = 0x6d747a, DUNKEL = 0x2f3438, ALU = 0xb9bcbd, BETON = 0xa7a8a3;
const wahl = (z, l) => l[Math.floor(z() * l.length)];

// Punkt auf dem Stück: u entlang, y Höhe über dem Wandfuß, d vor der Wand
const Pt = (c, u, y, d) => [c.ox + c.rx * u + c.nx * d, c.y0 + y, c.oz + c.rz * u + c.nz * d];
export const tintL = (c, l, hex) => c.H.tint(l, F(hex));

// Wandparalleles Viereck in Lage l. Kachel: Muster läuft mit der Front weiter (c.sf), Höhe ab Fuß. Einzelbild (o.el): 0…1 über die Öffnung, o.units = Wiederholungen quer.
export function Q(c, l, ua, ub, ya, yb, d, f, o = {}) {
	if (ub - ua < 0.02 || yb - ya < 0.02) return;
	const H = c.H, el = !!o.el, tx = el ? (ub - ua) / (o.units || 1) : (o.pw || PER[l][0]), ty = el ? (yb - ya) / (o.vunits || 1) : (o.ph || PER[l][1]);
	H.setze(l, o.k || 0, tx, ty);
	const e = (u, y) => {
		const um = el ? (c.sg > 0 ? u - ua : ub - u) : u + c.sf, vm = el ? y - ya : y - (o.v0 || 0), P = Pt(c, u, y, d + 0.03);
		return H.ecke(P[0], P[1], P[2], c.nx, 0, c.nz, um, vm, f, el ? 99 : Math.max(0, y));
	};
	H.viereck(e(ub, ya), e(ua, ya), e(ua, yb), e(ub, yb));
}
// Senkrechtes Viereck quer zur Wand (Seite eines Vorsprungs): bei u, von Tiefe d0 bis d1, Normale ±r
function seite(c, l, u, ya, yb, d0, d1, vor, f) {
	const H = c.H; H.setze(l, 0); const nx = c.rx * vor, nz = c.rz * vor;
	const e = (d, y) => { const P = Pt(c, u, y, d); return H.ecke(P[0], P[1], P[2], nx, 0, nz, d, y, f, y); };
	H.viereck(e(d0, ya), e(d1, ya), e(d1, yb), e(d0, yb));
}
// Waagerechtes Viereck (Oberseite eines Vorsprungs): u von ua bis ub, Tiefe d0 bis d1, Höhe y
function platte(c, l, ua, ub, y, d0, d1, f, nach = 1) {
	const H = c.H; H.setze(l, 0); const e = (u, d) => { const P = Pt(c, u, y, d); return H.ecke(P[0], P[1], P[2], 0, nach, 0, u + c.sf, d, f, 99); };
	H.viereck(e(ua, d0), e(ub, d0), e(ub, d1), e(ua, d1));
}
// Zarge/Rahmen als Kasten
const kasten = (c, u, y, w, h, d, f, o = {}) => { if (c.HS >= 1 || true) quader(c.fein, Pt(c, u, y, 0), [c.rx, c.rz], [c.nx, c.nz], w, h, d, f, { unten: false, ...o }); };

// Lampe: Gehäuse und leuchtende Scheibe (Nachtlicht Klasse 5)
function leuchte(c, u, y, d = 0.12) {
	if (c.HS >= 1) kasten(c, u, y, 0.36, 0.16, 0.2, F(0x8d9193));
	Q(c, L.profilglas, u - 0.15, u + 0.15, y + 0.03, y + 0.13, 0.205, WEISS, { el: true, k: 5, units: 1 });
}
// Zeichen auf dem Schilderatlas (Nummern, Hallenschilder): Platte mit Text, Farbe als „rrggbb“
function plakette(c, text, farbe, u, y, bw, bh, d = 0.1) {
	const C = c.C; if (!C.schilder || !C.atlas) return;
	const zl = C.atlas.zelle(text, farbe), S = C.schilder, a = S.n;
	const sw = c.sg > 0 ? -1 : 1; for (const [uu, yy, tu, tv] of [[u + sw * bw / 2, y, zl.u0, zl.v0], [u - sw * bw / 2, y, zl.u1, zl.v0], [u - sw * bw / 2, y + bh, zl.u1, zl.v1], [u + sw * bw / 2, y + bh, zl.u0, zl.v1]]) { const P = Pt(c, uu, yy, d); S.ecke(P[0], P[1], P[2], c.nx, 0, c.nz, tu, tv, WEISS); }
	S.viereck(a, a + 1, a + 2, a + 3);
}

// ---------- Tor ----------
function tor(c, fd, o) {
	const um = (fd.a + fd.b) / 2, w = Math.min(o.b || 4, fd.b - fd.a - 0.5), dock = o.art === 'rampe', ya = dock ? 1.15 : 0, yb = ya + Math.min(o.h || 4, c.hoch - ya - 0.45);
	if (w < 1.6 || yb - ya < 1.8) return false;
	const ua = um - w / 2, ub = um + w / 2, f = F(o.farbe ?? 0xd0d3d4);
	const art = o.art === 'roll' ? L.rolltor : o.art === 'schieb' && o.holz ? L.holztor : (o.glas && !dock ? L.torglas : L.tor);
	const t = c.H.tint(art, f);
	if (art === L.rolltor) Q(c, art, ua, ub, ya, yb, 0.06, t, { v0: ya, pw: 1 }); else Q(c, art, ua, ub, ya, yb, 0.06, t, { el: true });
	const rw = dock ? 0.2 : 0.14, rf = F(dock ? 0x2a2e31 : 0x8a8e90);
	kasten(c, ua - rw / 2, ya - (dock ? 0.05 : 0), rw, yb - ya + rw, dock ? 0.25 : 0.12, rf); kasten(c, ub + rw / 2, ya - (dock ? 0.05 : 0), rw, yb - ya + rw, dock ? 0.25 : 0.12, rf); kasten(c, um, yb, w + rw * 2, rw, dock ? 0.25 : 0.12, rf);
	if (dock) { // Rampe vor dem Tor: Betonkörper (nur so breit wie das Tor mit Rand), Prellbock
		const rb = w + 1.2; platte(c, L.beton, um - rb / 2, um + rb / 2, ya, 0.0, 2.6, F(BETON)); Q(c, L.beton, um - rb / 2, um + rb / 2, 0, ya, 2.6, F(BETON), {});
		seite(c, L.beton, um - rb / 2, 0, ya, 0, 2.6, -1, F(BETON)); seite(c, L.beton, um + rb / 2, 0, ya, 0, 2.6, 1, F(BETON));
	}
	if (o.art === 'schieb' && !o.holz) kasten(c, um, yb + 0.05, w * 2 + 0.3, 0.09, 0.16, F(STAHL));
	leuchte(c, um, yb + rw + 0.35);
	if (!dock && c.HS >= 1 && !o.keinPoller) for (const s of [-1, 1]) kasten(c, um + s * (w / 2 + 0.7), 0, 0.17, 1.0, 0.17, F(c.z() < 0.5 ? 0xd9b800 : 0xb23a2a), { unten: false });
	if (o.nr) { const nb = 0.5; plakette(c, String(o.nr), 'f2f2ee', um, yb + rw + 0.62, nb, 0.4, 0.09); }
	return true;
}
// ---------- Tür ----------
function tuer(c, fd, o = {}) {
	const um = (fd.a + fd.b) / 2 + (o.versatz || 0), w = 1.0, ua = um - w / 2, ub = um + w / 2, f = F(o.farbe ?? wahl(c.z, [0xe2e3df, 0xb9bcbd, 0x4a4f54, 0x3d5f43, 0x2f4f74]));
	Q(c, L.stahltuer, ua, ub, 0, 2.1, 0.07, c.H.tint(L.stahltuer, f), { el: true });
	kasten(c, ua - 0.06, 0, 0.12, 2.2, 0.12, F(0x7c8083)); kasten(c, ub + 0.06, 0, 0.12, 2.2, 0.12, F(0x7c8083)); kasten(c, um, 2.1, w + 0.24, 0.12, 0.12, F(0x7c8083));
	kasten(c, um, 0, w + 0.6, 0.14, 0.8, F(BETON), {});
	leuchte(c, um, 2.45);
	if (o.dach) kasten(c, um, 2.75, w + 1.4, 0.1, 1.1, F(0x7c8083), {});
	return true;
}
// ---------- Fenster, Band, Raster, Glas ----------
function fenster(c, fd, o) {
	const ua = fd.a + o.rand, ub = fd.b - o.rand, ya = o.y0, yb = Math.min(o.y1, c.hoch - 0.4);
	if (ub - ua < 0.8 || yb - ya < 0.5) return false;
	const l = o.layer, units = Math.max(1, Math.round((ub - ua) / (o.unit || 2.4))), k = o.k ?? c.lk();
	Q(c, l, ua, ub, ya, yb, 0.05, WEISS, { el: true, units, k, vunits: o.vunits || 1 });
	if (c.HS >= 1) { kasten(c, (ua + ub) / 2, ya - 0.07, ub - ua + 0.14, 0.07, 0.12, F(o.bank ?? 0xb9b2a4)); if (o.sturz) kasten(c, (ua + ub) / 2, yb, ub - ua + 0.2, 0.2, 0.1, F(0x5d5a55)); }
	return true;
}
function glas(c, fd, o) {
	const ua = fd.a, ub = fd.b, ya = 0.0, yb = Math.min(o.h1 || 3.5, c.hoch - 0.5), units = Math.max(1, Math.round((ub - ua) / 2.3));
	if (yb < 2.2) return false;
	Q(c, L.schaufenster, ua + 0.05, ub - 0.05, ya + 0.12, yb, 0.06, WEISS, { el: true, units, k: 5 });
	if (c.HS >= 1) for (let i = 0; i <= units; i++) { const u = ua + 0.05 + i * (ub - ua - 0.1) / units; kasten(c, u, ya, 0.1, yb - ya, 0.13, F(o.rahmen ?? 0x4a4f54)); }
	kasten(c, (ua + ub) / 2, yb - 0.02, ub - ua + 0.02, 0.22, 0.16, F(o.rahmen ?? 0x4a4f54)); kasten(c, (ua + ub) / 2, 0, ub - ua + 0.02, 0.14, 0.16, F(BETON));
	return true;
}
function eingang(c, fd, o) { // Verkaufseingang: zwei Glasflügel in dunklem Rahmen, Leuchtkasten darüber
	const um = (fd.a + fd.b) / 2, w = Math.min(2.6, fd.b - fd.a - 0.3), ua = um - w / 2, ub = um + w / 2, yb = Math.min(2.5, c.hoch - 0.6);
	Q(c, L.schaufenster, ua, ub, 0.04, yb, 0.09, WEISS, { el: true, units: 2, k: 5 });
	for (const u of [ua, um, ub]) kasten(c, u, 0, 0.14, yb + 0.1, 0.16, F(0x2c3034)); kasten(c, um, yb, w + 0.14, 0.14, 0.16, F(0x2c3034));
	kasten(c, um, 0, w + 0.5, 0.12, 0.9, F(BETON), {});
	return true;
}
function raster(c, fd) { // Büro/Verwaltung: Fensterachsen je Geschoss
	const w = fd.b - fd.a, ges = Math.max(1, Math.round(c.hoch / 3.1)), gh = c.hoch / ges, n = w > 6.2 ? 2 : 1;
	for (let s = 0; s < ges; s++) for (let i = 0; i < n; i++) {
		const um = fd.a + w * (n === 1 ? 0.5 : (i + 0.5) / n), bw = Math.min(1.9, w / n - 0.9), ya = s * gh + 0.9, yb = ya + Math.min(1.45, gh - 1.2);
		if (bw < 0.9) continue; Q(c, L.alufenster, um - bw / 2, um + bw / 2, ya, yb, 0.05, WEISS, { el: true, units: Math.max(1, Math.round(bw / 1.4)), k: c.lk() });
		if (c.HS >= 1) kasten(c, um, ya - 0.06, bw + 0.16, 0.06, 0.14, F(0xb9b2a4));
	}
	return true;
}
function gitter(c, fd, o = {}) {
	const um = (fd.a + fd.b) / 2, w = Math.min(1.6, fd.b - fd.a - 0.8), h = 0.9, y = Math.min(c.hoch - 1.6, o.y ?? c.hoch - 1.9);
	if (w < 0.7 || y < 2.0) return false;
	Q(c, L.gitter, um - w / 2, um + w / 2, y, y + h, 0.05, c.H.tint(L.gitter, F(0xb9bcbd)), { pw: 1, ph: 0.5 }); kasten(c, um, y - 0.06, w + 0.14, 0.07, 0.1, F(STAHL)); kasten(c, um, y + h, w + 0.14, 0.07, 0.1, F(STAHL));
	return true;
}
// Klinkerpfeiler (Vorlage) aus Klinkerstoff: Front und zwei Seiten
function pfeiler(c, u, w, hoch, d, f, l = L.klinker) {
	Q(c, l, u - w / 2, u + w / 2, 0, hoch, d, f); seite(c, l, u - w / 2, 0, hoch, 0, d, -1, f); seite(c, l, u + w / 2, 0, hoch, 0, d, 1, f);
	platte(c, L.beton, u - w / 2 - 0.03, u + w / 2 + 0.03, hoch, 0, d + 0.05, F(BETON));
}

// ---------- ein Wandstück zeichnen ----------
// c: Zeichenkontext (siehe zeichneStueck in welt_hallen.js), g: Stück der Front (felder, sf, f), m: Merkmale
export function felderZeichnen(c0, g, m) {
	for (const fd of g.felder) {
		const k = fd.k; if (!k || k === 'zu') continue;
		const o = fd.o || {}, y = o.hof || 0;
		const c = y ? Object.assign(Object.create(c0), { y0: c0.y0 + y, hoch: c0.hoch - y }) : c0; // Öffnung samt Rampe, Pollern, Leuchte auf Höhe des Hofs (welt_hallen.js, hang)
		if (y && (k === 'tor' || k === 'glas')) kasten(c, (fd.a + fd.b) / 2, -0.7, k === 'glas' ? fd.b - fd.a : Math.min(o.b || 4, fd.b - fd.a - 0.5) + 0.5, 0.72, 0.3, F(BETON)); // Betonschwelle: schließt bei schrägem Hof die Fuge
		switch (k) {
			case 'tor': tor(c, fd, o); break;
			case 'tuer': tuer(c, fd, o); break;
			case 'fenster': fenster(c, fd, o); break;
			case 'band': fenster(c, fd, o); break;
			case 'glas': glas(c, fd, o); break;
			case 'eingang': eingang(c, fd, o); break;
			case 'raster': raster(c, fd); break;
			case 'gitter': gitter(c, fd, o); break;
			case 'pfeilerfeld': { // Werkhalle alt: Fenster zwischen Pfeilern
				const w = fd.b - fd.a, d0 = Math.max(0, fd.dy || 0), frei = c.hoch - d0; if (frei < 3.6) break; const rows = frei >= 8.2 ? 2 : 1, gh = (frei - 1.4 - 1.6) / rows; // d0: am Hang liegt der Boden höher als die Wandunterkante
				for (let r = 0; r < rows; r++) fenster(c, fd, { rand: 0.5, y0: d0 + 1.7 + r * (gh + 0.0), y1: d0 + 1.7 + r * gh + gh - (rows > 1 && r === 0 ? 0.45 : 0.1), layer: L.stahlfenster, unit: 1.5, sturz: true, vunits: 1, bank: 0x7a746c });
				break;
			}
		}
	}
}
export { Pt, Q as quadQ, pfeiler, plakette, kasten, leuchte, platte, seite, tor, tuer, fenster, glas, eingang, raster, gitter, WEISS, STAHL, DUNKEL, ALU, BETON, wahl };
