// Hallen-Stoffe (31.12.2026, Paket A): maßstäbliche Wand-, Dach- und Öffnungsstrukturen per Code, als Texturfeld (Array) mit Farb- und Normalenbild.
// Jede Lage ist ein kachelbares Stück echter Maße (Trapezblech 0,25 m Rippenabstand, Sandwichpaneel 1 m, Klinker 24 × 7 cm, Waschbetonplatten 0,6 m …); Tore, Fenster, Türen sind
// Einzelbilder (0…1 über die ganze Öffnung). Ein Stoff, ein Zeichenaufruf je Kachel: Lage und Nachtlicht stehen je Ecke in `aA` (Lage, Höhe über Fuß, Lichtklasse).
// Alles wird nur einmal beim Start gerechnet (Ultra 512 Punkte, sonst 256) und steht in HW.ref (Mittelwert der Lage), damit Farben als Ziel (z. B. Klinkerrot) angegeben werden können.
import * as THREE from 'three';

export const L = { trapez: 0, sandwich: 1, platten: 2, klinker: 3, putz: 4, holz: 5, profilglas: 6, well: 7, bitumen: 8, kies: 9, tor: 10, torglas: 11, rolltor: 12, stahlfenster: 13, alufenster: 14, schaufenster: 15, stahltuer: 16, gitter: 17, holztor: 18, beton: 19, pv: 20, anzahl: 21 };
// Periode in Metern [Breite, Höhe] je Lage (Einzelbilder: Maß der Öffnung wird beim Zeichnen gesetzt)
export const PER = [[2, 2], [6, 2], [4.8, 2.4], [1.25, 0.648], [3, 3], [1.2, 3], [1.04, 1], [1.062, 2.5], [1, 4], [2, 2], [1, 1], [1, 1], [1, 0.075], [1, 1], [1, 1], [1, 1], [1, 1], [1, 0.5], [1, 1], [2, 1], [1, 1.75]];

// ---------- Zufall und periodisches Rauschen ----------
const h2 = (x, y, s) => { let h = Math.imul(x * 374761393 + y * 668265263 + s * 1442695041 | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const wr = (a, n) => ((a % n) + n) % n;
function vn(u, v, nu, nv, s) { // periodisches Wertrauschen mit nu × nv Zellen
	const x = u * nu, y = v * nv, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
	const a = h2(wr(xi, nu), wr(yi, nv), s), b = h2(wr(xi + 1, nu), wr(yi, nv), s), c = h2(wr(xi, nu), wr(yi + 1, nv), s), d = h2(wr(xi + 1, nu), wr(yi + 1, nv), s);
	return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fr = x => x - Math.floor(x);
const mix = (a, b, t) => a + (b - a) * t;

// o = [r, g, b, Höhe 0…1, Rauheit, Glas (Nachtlicht)] in sRGB 0…1
let R = 256, PX = 1;
const grau = (o, g, hh, ro) => { o[0] = o[1] = o[2] = g; o[3] = hh; o[4] = ro; o[5] = 0; };
const farbe = (o, r, g, b, hh, ro) => { o[0] = r; o[1] = g; o[2] = b; o[3] = hh; o[4] = ro; o[5] = 0; };

// Fünf Lagen mit Einzelbild-Charakter bekommen die Öffnungsfunktion über (u, v) der ganzen Öffnung.
const F = [];
// 0 Trapezblech senkrecht: 8 Rippen auf 2 m (0,25 m), Rippenkopf schmal, Tal breit
F[L.trapez] = (o, u, v) => {
	const t = fr(u * 8), d = Math.min(t, 1 - t), ir = Math.floor(u * 8 + 0.5), rip = d < 0.07 ? 1 : d < 0.2 ? 1 - (d - 0.07) / 0.13 : 0;
	const links = t < 0.5 ? 1 : -1, hang = d > 0.07 && d < 0.2 ? links * 0.1 : 0, ton = 0.95 + 0.05 * h2(wr(ir, 8), 3, 1);
	const strähne = vn(u, v, 64, 3, 5) * 0.5 + vn(u, v, 24, 2, 9) * 0.5, fleck = vn(u, v, 6, 6, 7);
	let g = (0.8 + 0.07 * rip + hang) * ton * (1 - 0.14 * sm(0.55, 0.95, strähne)) * (0.96 + 0.06 * fleck);
	g *= 1 - 0.08 * (1 - rip) * sm(0.0, 0.3, d); // Tal etwas dunkler
	const schr = Math.abs(fr(v * 2 + 0.25) - 0.5) < 0.012 && d < 0.04 ? 1 : 0; if (schr) g *= 0.55; // Schrauben auf dem Rippenkopf, alle 1 m
	grau(o, g, rip * 0.9, 0.42 + 0.2 * (1 - rip) + 0.15 * strähne);
};
// 1 Sandwichpaneel waagerecht: Platten 1 m hoch, Fuge, Mikroprofil, senkrechte Stöße versetzt alle 6 m
F[L.sandwich] = (o, u, v) => {
	const fv = fr(v * 2), ip = Math.floor(v * 2), dm = Math.min(fv, 1 - fv) * 1.0, versatz = ip % 2 ? 0.5 : 0, du = Math.min(fr(u - versatz), 1 - fr(u - versatz)) * 6;
	let g = 0.86 * (0.985 + 0.03 * h2(ip, Math.floor(fr(u - versatz) * 1.0), 2)), hh = 0.5;
	hh += 0.06 * Math.sin(fv * 1.0 * 2 * Math.PI * 25); // Mikroprofil 4 cm
	if (dm < 0.004) { g *= 0.5; hh = 0; } else if (dm < 0.012) { g *= 0.8; hh = 0.3; }
	if (du < 0.004) { g *= 0.55; hh = 0.1; }
	const str = vn(u, v, 40, 2, 4); g *= 1 - 0.1 * sm(0.5, 0.95, str) * (0.4 + 0.6 * (1 - fv)); g *= 0.97 + 0.05 * vn(u, v, 5, 5, 3);
	grau(o, g, hh, 0.38);
};
// 2 Betonplatten (Waschbeton/Porenbeton): 2,4 m lang, 0,6 m hoch, Stöße versetzt, Zuschlag aus Steinchen
F[L.platten] = (o, u, v) => {
	const r = Math.floor(v * 4), fv = fr(v * 4) * 0.6, off = r % 2 ? 0.25 : 0, uu = fr(u - off), pi = Math.floor(uu * 2), fu = fr(uu * 2) * 2.4;
	const dk = Math.min(fu, 2.4 - fu, fv, 0.6 - fv), ton = 0.93 + 0.12 * h2(r, pi, 7);
	const px = Math.floor(u * R), py = Math.floor(v * R), st = h2(px, py, 11), blob = vn(u, v, 6, 6, 2);
	let g = 0.64 * ton * (0.94 + 0.1 * blob), hh = 0.5 + 0.12 * (st - 0.5);
	if (st > 0.82) { g *= 1.18; hh += 0.18; } else if (st < 0.12) { g *= 0.72; hh -= 0.12; }
	if (dk < 0.008) { g = 0.22; hh = 0; } else if (dk < 0.02) { g *= 0.85; hh -= 0.15; }
	farbe(o, g * 1.02, g * 1.0, g * 0.96, hh, 0.88);
};
// 3 Klinker im Läuferverband: Stein 24 × 7,1 cm, Fuge 1 cm; 5 Steine × 8 Schichten
F[L.klinker] = (o, u, v) => {
	const sch = Math.floor(v * 8), fv = fr(v * 8), off = sch % 2 ? 0.5 : 0, uu = fr(u * 5 - off) , fu = uu * 0.25, f1 = fv * 0.081; // Meter innerhalb Stein + Fuge
	const rand = Math.min(fu, 0.25 - fu, f1, 0.081 - f1), fuge = rand < 0.005 || fu > 0.245 || f1 > 0.076;
	const si = Math.floor(u * 5 - off), tone = h2(wr(si, 5), sch, 13), tone2 = h2(wr(si, 5), sch, 14);
	if (fuge) { const m = 0.7 + 0.08 * h2(Math.floor(u * R), Math.floor(v * R), 3); farbe(o, m, m * 0.97, m * 0.9, 0.15, 0.95); return; }
	const px = h2(Math.floor(u * R), Math.floor(v * R), 5), por = vn(u, v, 48, 24, 8);
	const k = 0.82 + 0.3 * tone, br = 1 + 0.12 * (por - 0.5) + 0.08 * (px - 0.5), kante = sm(0.0, 0.01, rand);
	farbe(o, (0.55 + 0.12 * tone2) * k * br, (0.25 + 0.06 * tone) * k * br, (0.19 + 0.04 * tone2) * k * br, 0.75 + 0.2 * kante + 0.06 * por, 0.9);
	if (tone > 0.93) { o[0] *= 0.6; o[1] *= 0.6; o[2] *= 0.62; } // einzelner Brandstein, dunkel
};
// 4 Kratzputz: feines Korn, weiche Flecken, Kratzspuren; 3 m Periode, großflächig vom Shader überlagert
F[L.putz] = (o, u, v) => {
	const px = Math.floor(u * R), py = Math.floor(v * R), k = h2(px, py, 21), b = vn(u, v, 128, 128, 22), b2 = vn(u, v, 32, 32, 23), fl = vn(u, v, 5, 5, 24) * 0.6 + vn(u, v, 11, 11, 25) * 0.4;
	const kr = vn(u, v, 400, 30, 26); // Kratzer waagerecht
	let g = 0.86 * (0.96 + 0.07 * fl) * (0.97 + 0.04 * b + 0.03 * k); g *= 1 - 0.03 * sm(0.6, 0.9, kr);
	grau(o, g, 0.3 + 0.35 * b + 0.1 * b2 + 0.25 * k - 0.1 * sm(0.6, 0.9, kr), 0.92);
};
// 5 Holzschalung senkrecht (Boden-Deckel): Brett 0,2 m, Deckelleiste 6 cm über der Fuge, Maserung
F[L.holz] = (o, u, v) => {
	const t = fr(u * 6), bi = Math.floor(u * 6 + 0.5), dj = Math.min(t, 1 - t) * 0.2, leiste = dj < 0.03;
	const mas = vn(u, v, 90, 5, 31) * 0.55 + vn(u, v, 200, 22, 32) * 0.3 + vn(u, v, 12, 3, 33) * 0.15, ton = 0.85 + 0.25 * h2(wr(bi, 6), Math.floor(v * 1), 34);
	let g = (0.42 + 0.18 * mas) * ton, hh = leiste ? 0.85 : 0.45;
	if (Math.abs(dj - 0.03) < 0.003) { g *= 0.4; hh = 0.2; } // Schatten an der Leiste
	if (dj < 0.002) g *= 0.8;
	farbe(o, g * 1.06, g * 0.92, g * 0.78, hh + 0.05 * mas, 0.88);
};
// 6 Profilglas (Lichtband): U-Profile 26 cm, helle Alurahmen, innen Licht
F[L.profilglas] = (o, u, v) => {
	const t = fr(u * 4), x = t * 2 - 1, rund = Math.sqrt(Math.max(0, 1 - x * x * 0.92)), d = Math.min(t, 1 - t) * 0.26;
	const innen = 0.55 + 0.2 * Math.sin(v * 6.28 * 2 + u * 3) * 0.3 + 0.25 * rund;
	if (d < 0.012) { farbe(o, 0.62, 0.64, 0.64, 0.9, 0.35); return; }
	farbe(o, (0.66 + 0.1 * innen) * 0.97, (0.76 + 0.08 * innen) * 0.99, (0.72 + 0.08 * innen) * 0.99, 0.4 + 0.5 * rund, 0.2);
	o[5] = 0.45 + 0.4 * rund;
};
// 7 Faserzement-Wellplatte (Dach): Welle 17,7 cm, Überlappung, Moos und Flecken
F[L.well] = (o, u, v) => {
	const w = fr(u * 6), hw = 0.5 - 0.5 * Math.cos(w * 6.2832), fv = fr(v), lap = fv < 0.05 ? 1 : 0;
	const fl = vn(u, v, 9, 6, 41) * 0.5 + vn(u, v, 24, 16, 42) * 0.5, moos = sm(0.6, 0.85, vn(u, v, 7, 5, 43)), dk = vn(u, v, 40, 3, 44);
	let g = 0.58 * (0.88 + 0.25 * fl) * (1 - 0.12 * sm(0.5, 0.95, dk)) * (0.9 + 0.15 * hw), r = g, gg = g * 1.0, b = g * 0.98;
	r = mix(r, 0.34, moos * 0.55); gg = mix(gg, 0.40, moos * 0.55); b = mix(b, 0.25, moos * 0.55);
	if (lap) { r *= 0.8; gg *= 0.8; b *= 0.8; }
	farbe(o, r, gg, b, hw * 0.9 + (lap ? 0.1 : 0), 0.9);
};
// 8 Bitumenbahnen: 1 m breit mit Nahtüberlappung, Sonnenbleiche und Flecken
F[L.bitumen] = (o, u, v) => {
	const lap = Math.min(fr(u), 1 - fr(u)) * 1.0, fl = vn(u, v, 6, 24, 51) * 0.5 + vn(u, v, 17, 40, 52) * 0.5, px = h2(Math.floor(u * R), Math.floor(v * R), 53);
	let g = 0.26 * (0.8 + 0.5 * fl) * (0.96 + 0.08 * px), hh = 0.5;
	if (lap < 0.04) { g *= 1.15; hh = 0.75; } if (lap < 0.012) { g *= 0.6; hh = 0.3; } // Naht
	if (fr(v * 4) < 0.02) { g *= 0.8; hh = 0.4; }
	grau(o, g, hh + 0.05 * px, 0.78);
};
// 9 Kies 16/32: lose Steine
F[L.kies] = (o, u, v) => {
	const N = 56; let best = 9, bi = 0, bj = 0, bd2 = 9;
	const x = u * N, y = v * N, xi = Math.floor(x), yi = Math.floor(y);
	for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
		const cx = xi + i, cy = yi + j, px = cx + 0.2 + 0.6 * h2(wr(cx, N), wr(cy, N), 61), py = cy + 0.2 + 0.6 * h2(wr(cx, N), wr(cy, N), 62), r = 0.3 + 0.25 * h2(wr(cx, N), wr(cy, N), 63);
		const d = Math.hypot(x - px, y - py) / r; if (d < best) { bd2 = best; best = d; bi = wr(cx, N); bj = wr(cy, N); }
	}
	const t = h2(bi, bj, 64), t2 = h2(bi, bj, 65);
	if (best > 1) { grau(o, 0.14, 0.05, 0.95); return; }
	const dome = Math.sqrt(1 - best * best), g = 0.4 + 0.32 * t, w = t2 > 0.8 ? 1 : 0;
	farbe(o, (g + 0.04 * w) * (0.55 + 0.45 * dome), g * (0.55 + 0.45 * dome), (g - 0.04 * w) * (0.55 + 0.45 * dome), dome, 0.9);
};
// 10/11 Sektionaltor: 8 Sektionen, Fugen, Prägung; 11 mit Sichtfenstern in der 6. Sektion
const sektional = (glas) => (o, u, v) => {
	const sek = Math.floor(v * 8), fv = fr(v * 8), kante = Math.min(fv, 1 - fv) * 0.5, seit = Math.min(u, 1 - u) * 4;
	let g = 0.82 * (0.985 + 0.03 * h2(sek, 0, 71)), hh = 0.55;
	if (kante < 0.012) { g *= 0.45; hh = 0.1; } else if (kante < 0.04) { g *= 1.06; hh = 0.7; }
	if (fv > 0.28 && fv < 0.3 || fv > 0.7 && fv < 0.72) { g *= 0.88; hh = 0.45; }
	if (v < 0.012) g *= 0.3; if (seit < 0.03) { g *= 0.4; hh = 0.2; }
	g *= 1 - 0.1 * sm(0.55, 0.95, vn(u, v, 20, 6, 72)) * (1 - v);
	grau(o, g, hh, 0.45);
	if (glas && sek === 5) { const pu = fr(u * 4), pe = Math.min(pu, 1 - pu) * 1; if (pe > 0.06 && fv > 0.2 && fv < 0.82) { farbe(o, 0.12 + 0.1 * (1 - fv), 0.17 + 0.12 * (1 - fv), 0.2 + 0.14 * (1 - fv), 0.2, 0.1); o[5] = 0.7; } }
};
F[L.tor] = sektional(false); F[L.torglas] = sektional(true);
// 12 Rolltor: Lamellen alle 7,5 cm
F[L.rolltor] = (o, u, v) => {
	const t = fr(v), rund = Math.sin(t * Math.PI), g = 0.72 * (0.9 + 0.14 * rund) * (0.97 + 0.05 * h2(Math.floor(v * 1), Math.floor(u * 40), 75));
	grau(o, t < 0.08 || t > 0.94 ? g * 0.5 : g, 0.2 + 0.8 * rund, 0.5);
};
// 13 Stahlsprossenfenster alter Werke: 2 Spalten × 4 Reihen, Stahlrahmen, teils trübes oder fehlendes Glas
F[L.stahlfenster] = (o, u, v) => {
	const sp = Math.floor(u * 2), re = Math.floor(v * 4), fu = fr(u * 2), fv = fr(v * 4);
	const rahmen = u < 0.045 || u > 0.955 || v < 0.03 || v > 0.97, stab = Math.abs(u - 0.5) < 0.014 || Math.abs(fv - 0.0) < 0.018 || fv > 0.982 || (Math.abs(fu - 0.5) < 0.0 && false);
	if (rahmen || stab) { const g = 0.2 + 0.05 * h2(sp, re, 81); farbe(o, g, g * 1.04, g * 1.08, 1, 0.55); return; }
	const t = h2(sp, re, 82), refl = 0.4 * Math.max(0, 1 - Math.abs((fu + fv * 0.8) - 1.0) * 3.5), ti = 1 - v;
	const trub = t > 0.7 ? 0.1 : 0, fehlt = t > 0.96;
	if (fehlt) { farbe(o, 0.04, 0.04, 0.045, 0.1, 0.9); return; }
	farbe(o, 0.1 + 0.1 * ti + refl * 0.5 + trub, 0.15 + 0.12 * ti + refl * 0.55 + trub, 0.19 + 0.14 * ti + refl * 0.6 + trub, 0.2, trub ? 0.35 : 0.1);
	o[5] = trub ? 0.3 : 0.9;
};
// 14 Alu-Fensterband: Rahmen, Kämpfer bei 72 %, spiegelndes Glas; ein Feld 2,5 m
F[L.alufenster] = (o, u, v) => {
	const rahmen = u < 0.02 || u > 0.98 || v < 0.03 || v > 0.97 || Math.abs(v - 0.72) < 0.022 || Math.abs(u - 0.5) < 0.012;
	if (rahmen) { const g = 0.62 + 0.1 * Math.sin(u * 40); grau(o, g * 0.8, 1, 0.35); return; }
	const refl = sm(0.0, 1.0, v) * 0.3 + 0.1 * Math.max(0, 1 - Math.abs(u + v * 0.6 - 0.9) * 4), oben = v > 0.72 ? 0.05 : 0;
	farbe(o, 0.09 + refl * 0.55 + oben, 0.15 + refl * 0.62 + oben, 0.21 + refl * 0.68 + oben, 0.2, 0.08); o[5] = 0.85;
};
// 15 Schaufenster / Verkaufsfront: große Scheiben, Fußleiste, Innenraum mit Regalen und Deckenlicht
F[L.schaufenster] = (o, u, v) => {
	const rahmen = u < 0.016 || u > 0.984 || v > 0.965 || Math.abs(v - 0.86) < 0.012;
	if (rahmen) { grau(o, 0.34, 1, 0.4); return; }
	if (v < 0.07) { grau(o, v < 0.012 ? 0.3 : 0.5, 0.9, 0.5); return; }
	const regal = fr(v * 5.5) < 0.1 && v < 0.78 ? 1 : 0, ware = vn(u, v, 30, 11, 91) * 0.7 + 0.3 * vn(u, v, 7, 5, 92), decke = v > 0.8 && v < 0.86 ? 1 : 0;
	const refl = 0.12 + 0.35 * sm(0.3, 1.0, v) * (0.5 + 0.5 * Math.sin(u * 3 + v * 2)) + 0.12 * Math.max(0, 1 - Math.abs(u + v * 0.7 - 0.8) * 3);
	let r = 0.08 + refl * 0.6, g = 0.11 + refl * 0.66, b = 0.14 + refl * 0.72;
	if (!regal && v < 0.78) { const k = 0.05 + 0.05 * ware; r += k * 1.1; g += k; b += k * 0.8; } else if (regal) { r += 0.07; g += 0.07; b += 0.07; }
	farbe(o, r, g, b, 0.2, 0.07); o[5] = decke ? 1 : regal ? 0.55 : 0.5 + 0.35 * ware;
};
// 16 Stahl-Personentür: Blatt, Rahmen, Drücker, Kantschutz
F[L.stahltuer] = (o, u, v) => {
	const rahmen = u < 0.07 || u > 0.93 || v > 0.965, band = v < 0.1 && u > 0.1 && u < 0.9, griff = Math.abs(u - 0.82) < 0.04 && Math.abs(v - 0.46) < 0.015 || Math.abs(u - 0.86) < 0.012 && Math.abs(v - 0.46) < 0.05;
	if (griff) { grau(o, 0.72, 1, 0.3); return; }
	if (rahmen) { grau(o, 0.55, 0.9, 0.5); return; }
	let g = 0.82 * (0.98 + 0.03 * vn(u, v, 8, 16, 95)); const pan = Math.abs(u - 0.5) < 0.37 && v > 0.12 && v < 0.93 && (Math.abs(u - 0.5) > 0.35 || v < 0.14 || v > 0.9);
	if (pan) g *= 0.75; if (band) g *= 0.7; grau(o, g, 0.55, 0.45);
};
// 17 Lüftungsgitter: schräge Lamellen alle 5 cm (Höhe 0,5 m Periode = 10 Lamellen)
F[L.gitter] = (o, u, v) => {
	const t = fr(v * 10), g = t < 0.2 ? 0.3 : 0.62 + 0.3 * t; grau(o, g, t < 0.2 ? 0.0 : 0.3 + 0.7 * t, 0.5);
};
// 18 Holztor (Schiebetor Landwirtschaft): Bretter 14 cm, Riegel oben, Mitte, unten, Strebe
F[L.holztor] = (o, u, v) => {
	const bi = Math.floor(u * 28), fb = fr(u * 28), riegel = Math.abs(v - 0.1) < 0.035 || Math.abs(v - 0.9) < 0.035 || Math.abs(v - 0.5) < 0.03, strebe = Math.abs((u - 0.06) * 0.95 - (v - 0.1) * 0.95 * 0.0 - (v - 0.1) * 0.0 - (u - 0.06) * 0) < 0 ;
	const diag = Math.abs((v - 0.1) - (u - 0.06) * 1.0) < 0.03 && v > 0.1 && v < 0.9 && u > 0.04 && u < 0.96;
	const ton = 0.85 + 0.25 * h2(bi, 0, 97), mas = vn(u, v, 120, 6, 98), g = (0.42 + 0.18 * mas) * ton;
	let hh = 0.45, k = 1; if (fb < 0.05) { k = 0.45; hh = 0.2; } if (riegel || diag) { hh = 0.85; k *= 0.92; }
	farbe(o, g * 1.05 * k, g * 0.92 * k, g * 0.78 * k, hh + 0.04 * mas, 0.88);
};
// 19 Sichtbeton-Sockel: Schalungsstöße, Poren, Spritzschmutz
F[L.beton] = (o, u, v) => {
	const px = h2(Math.floor(u * R), Math.floor(v * R), 101), fl = vn(u, v, 4, 4, 102) * 0.6 + vn(u, v, 13, 7, 103) * 0.4, fv = fr(v * 2), fu = fr(u * 2);
	let g = 0.58 * (0.88 + 0.26 * fl) * (0.96 + 0.06 * px), hh = 0.5 + 0.1 * px;
	if (fv < 0.012 || fu < 0.008) { g *= 0.7; hh = 0.3; } if (px > 0.992) { g *= 0.55; hh = 0.2; }
	farbe(o, g * 1.0, g * 0.99, g * 0.95, hh, 0.9);
};
// 20 Photovoltaikmodul 1,0 × 1,75 m: 6 × 10 Zellen, Sammelschienen, Alurahmen
F[L.pv] = (o, u, v) => {
	const rahmen = u < 0.025 || u > 0.975 || v < 0.014 || v > 0.986, fu = fr(u * 6), fv = fr(v * 10), zl = Math.min(fu, 1 - fu, fv, 1 - fv);
	if (rahmen) { grau(o, 0.62, 0.9, 0.35); return; }
	if (zl < 0.035) { farbe(o, 0.5, 0.52, 0.56, 0.2, 0.3); return; }
	const bus = Math.abs(fu - 0.33) < 0.012 || Math.abs(fu - 0.66) < 0.012, ton = 0.9 + 0.2 * h2(Math.floor(u * 6), Math.floor(v * 10), 111), refl = 0.07 * Math.max(0, 1 - Math.abs(u + v * 0.5 - 0.9) * 2);
	farbe(o, (0.045 + refl) * ton, (0.06 + refl) * ton, (0.14 + refl * 1.2) * ton, bus ? 0.55 : 0.5, 0.18); if (bus) { o[0] += 0.3; o[1] += 0.3; o[2] += 0.32; }
};

// ---------- Texturfeld bauen ----------
export function baueHallenStoffe(Q = {}, renderer = null) {
	const gross = (Q.haus ?? 0) >= 1 && (Q.korn ?? 100) >= 50;
	R = gross ? 512 : 256; PX = 512 / R;
	const n = R * R, farbD = new Uint8Array(n * 4 * L.anzahl), norm = new Uint8Array(n * 4 * L.anzahl), ref = [], o = [0, 0, 0, 0, 0, 0];
	const hh = new Float32Array(n), glas = new Float32Array(n), srgb = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
	const NS = [5, 9, 7, 8, 5, 6, 5, 9, 6, 8, 6, 6, 7, 6, 6, 6, 6, 8, 5, 5, 4];
	for (let l = 0; l < L.anzahl; l++) {
		const f = F[l], base = l * n * 4; let sr = 0, sg = 0, sb = 0;
		for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) {
			f(o, (x + 0.5) / R, (y + 0.5) / R);
			const i = y * R + x, p = base + i * 4;
			farbD[p] = Math.min(255, Math.max(0, o[0] * 255)); farbD[p + 1] = Math.min(255, Math.max(0, o[1] * 255)); farbD[p + 2] = Math.min(255, Math.max(0, o[2] * 255)); farbD[p + 3] = Math.min(255, Math.max(0, o[4] * 255));
			hh[i] = o[3]; glas[i] = o[5]; sr += srgb(o[0]); sg += srgb(o[1]); sb += srgb(o[2]);
		}
		ref.push(new THREE.Color(sr / n, sg / n, sb / n)); // Mittelwert in linearen Farben (Farbziele werden dadurch geteilt)
		for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) {
			const i = y * R + x, xm = y * R + wr(x - 1, R), xp = y * R + wr(x + 1, R), ym = wr(y - 1, R) * R + x, yp = wr(y + 1, R) * R + x, p = base + i * 4;
			let nx = (hh[xm] - hh[xp]) * NS[l] * PX, ny = (hh[ym] - hh[yp]) * NS[l] * PX * -1, nz = 1; ny = -ny * -1; ny = (hh[ym] - hh[yp]) * NS[l] * PX;
			const k = 1 / Math.hypot(nx, ny, nz); norm[p] = (nx * k * 0.5 + 0.5) * 255; norm[p + 1] = (ny * k * 0.5 + 0.5) * 255; norm[p + 2] = (nz * k * 0.5 + 0.5) * 255; norm[p + 3] = Math.min(255, glas[i] * 255);
		}
	}
	const mk = (d, srgbFarbe) => {
		const t = new THREE.DataArrayTexture(d, R, R, L.anzahl); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 8;
		if (srgbFarbe) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.userData.geteilt = true; return t;
	};
	return { farbe: mk(farbD, true), norm: mk(norm, false), ref, R };
}

// ---------- Sammler für den Hallenstoff: wie Sammler in welt_amt.js, dazu Lage, Höhe über Fuß und Lichtklasse je Ecke ----------
export class HSammler {
	constructor(stoff) { this.st = stoff; this.pos = []; this.norm = []; this.uv = []; this.farbe = []; this.aA = []; this.idx = []; this.n = 0; this.l = 0; this.k = 0; this.tx = 1; this.ty = 1; }
	// Lage setzen: Kachelperiode wird zur Standard-Periode; Einzelbilder geben tx/ty selbst (Meter je Wiederholung)
	setze(l, k = 0, pw = PER[l][0], ph = PER[l][1]) { this.l = l; this.k = k; this.tx = pw; this.ty = ph; return this; }
	// Zielfarbe (z. B. Rot) → Eckenfarbe: durch den Mittelwert der Lage geteilt
	tint(l, c) { const r = this.st.ref[l], t = c.isColor ? c : new THREE.Color(c); const k = 0.62; /* Helligkeit wie die übrigen Hauswände (deren Texturen im Mittel dunkler sind) */ return { r: t.r * k / r.r, g: t.g * k / r.g, b: t.b * k / r.b }; }
	// Ecke mit Weltmaß (um, vm in Metern auf der Wandfläche) – die Periode teilt das Vertexprogramm nicht, sie steckt in den uv
	ecke(x, y, z, nx, ny, nz, um, vm, f, hh = 99) {
		this.pos.push(x, y, z); this.norm.push(nx, ny, nz); this.uv.push(um / this.tx, vm / this.ty); this.farbe.push(f.r, f.g, f.b); this.aA.push(this.l, hh, this.k);
		return this.n++;
	}
	dreieck(a, b, c) { this.idx.push(a, b, c); }
	viereck(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
	// Beliebiges ebenes Vieleck aus Weltpunkten (Normale n, ua = Richtung der Textur-u-Achse), Fächer aus dem ersten Punkt
	poly(l, pts, n, f, ua, tx = PER[l][0], ty = PER[l][1], k = 0, hh = 99) {
		this.setze(l, k, tx, ty); const va = [n[1] * ua[2] - n[2] * ua[1], n[2] * ua[0] - n[0] * ua[2], n[0] * ua[1] - n[1] * ua[0]];
		const ix = pts.map(p => this.ecke(p[0], p[1], p[2], n[0], n[1], n[2], p[0] * ua[0] + p[1] * ua[1] + p[2] * ua[2], p[0] * va[0] + p[1] * va[1] + p[2] * va[2], f, hh));
		for (let i = 1; i < ix.length - 1; i++) this.dreieck(ix[0], ix[i], ix[i + 1]);
	}
	gitter(material, schatten = true, wirft = true) {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.farbe, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(this.aA, 3)); g.setIndex(this.idx);
		const m = new THREE.Mesh(g, material); m.receiveShadow = schatten; m.castShadow = wirft; m.visible = this.idx.length > 0; return m;
	}
}

// ---------- Material: ein Stoff für alle Hallenflächen ----------
export function hallenMaterial(st, Q = {}, umgebung = null, nacht = null) {
	const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMap: umgebung, envMapIntensity: 0.5, side: THREE.DoubleSide });
	m.userData.geteilt = true; m.name = 'hallenStoff';
	const ns = (Q.haus ?? 0) >= 1 ? 1.0 : 0.0; // Normalenbild nur ab Stufe mittel (wie bei den Häusern)
	m.onBeforeCompile = sh => {
		sh.uniforms.tHA = { value: st.farbe }; sh.uniforms.tHN = { value: st.norm }; sh.uniforms.uHN = { value: ns };
		sh.uniforms.uHL = nacht || { value: new THREE.Vector2(0, 0) };
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aA;\nvarying vec3 vA;\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = aA;')
			.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
		sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
			uniform highp sampler2DArray tHA; uniform highp sampler2DArray tHN; uniform float uHN; uniform vec2 uHL; varying vec3 vA; varying vec3 vWp;
			float hH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
			float hV(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hH(i), hH(i + vec2(1.0, 0.0)), f.x), mix(hH(i + vec2(0.0, 1.0)), hH(i + vec2(1.0, 1.0)), f.x), f.y); }
			mat3 hTBN(vec3 eye, vec3 N, vec2 uv) {
				vec3 q0 = dFdx(eye), q1 = dFdy(eye); vec2 st0 = dFdx(uv), st1 = dFdy(uv);
				vec3 q1p = cross(q1, N), q0p = cross(N, q0); vec3 T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y;
				float det = max(dot(T, T), dot(B, B)); float sc = det == 0.0 ? 0.0 : inversesqrt(det); return mat3(T * sc, B * sc, N);
			}`)
			.replace('#include <map_fragment>', `vec4 hT; vec4 hN;
			{
				vec2 g1 = dFdx(vUv0), g2 = dFdy(vUv0); vec3 co = vec3(fract(vUv0), floor(vA.x + 0.5));
				hT = textureGrad(tHA, co, g1, g2); hN = textureGrad(tHN, co, g1, g2);
				diffuseColor.rgb *= hT.rgb;
				// großflächige Abwechslung gegen sichtbare Wiederholung, Spritzwasser unten, Regenstreifen unter Kanten (nur senkrechte Flächen)
				float nb = hV(vWp.xz * 0.23 + vWp.y * 0.11) * 0.6 + hV(vWp.xz * 1.3 + vWp.y * 0.7) * 0.4;
				diffuseColor.rgb *= 0.9 + 0.2 * nb;
				if (abs(vNormal.y) < 0.5 && vA.y < 90.0) {
					float spr = (1.0 - smoothstep(0.0, 0.6, vA.y)) * (0.55 + 0.45 * hV(vUv0 * 6.0)); float ao = 1.0 - smoothstep(0.0, 1.8, vA.y);
					float str = hV(vec2((vWp.x + vWp.z) * 3.1, vWp.y * 0.12)) ; str = smoothstep(0.55, 0.95, str) * smoothstep(0.0, 2.0, vA.y) * 0.18;
					diffuseColor.rgb *= 1.0 - 0.18 * ao - 0.26 * spr - str;
				}
			}`)
			.replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace(/iblIrradiance \+= getIBLIrradiance\([^;]*;/g, '')) // Umgebungsbild nur als Spiegelung: die übrigen Hauswände bekommen auch kein Streulicht daraus (31.12.2026: Wände waren überstrahlt)
			.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * hT.a;')
			.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness + 0.3 * hN.a;')
			.replace('#include <normal_fragment_maps>', '{ vec3 mapN = hN.xyz * 2.0 - 1.0; mapN.xy *= uHN; normal = normalize(hTBN(-vViewPosition, normal, vUv0) * normalize(mapN)); }')
			.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
			if (uHL.x > 0.0 && vA.z > uHL.y && hN.a > 0.02) { vec3 warm = mix(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.82, 0.55), fract(vA.z * 0.37 + floor(vWp.x * 0.3 + vWp.z * 0.7) * 0.41)); totalEmissiveRadiance += warm * uHL.x * hN.a * mix(0.5, 1.1, hV(vWp.xz * 0.5 + vWp.y)); }`);
		// Texturkoordinate (fortlaufend, nicht gefaltet) als eigene Variable
		sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvUv0 = uv;').replace('varying vec3 vWp;', 'varying vec3 vWp;\nvarying vec2 vUv0;');
		sh.fragmentShader = sh.fragmentShader.replace('varying vec3 vWp;', 'varying vec3 vWp;\nvarying vec2 vUv0;');
	};
	m.customProgramCacheKey = () => 'hallenstoff-2';
	return m;
}
