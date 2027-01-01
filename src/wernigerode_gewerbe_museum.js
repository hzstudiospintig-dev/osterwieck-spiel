// Wernigerode, Paket C (31.12.2026): Luftfahrtmuseum (Gießerweg 1) nach Commons-Fotos „Luftfahrtmuseum Ansicht“, „Transall C-160 Luftfahrtmuseum Wernigerode 2/3“, „Exponate im Außenbereich“,
// „Fiat G-91“, „An-2 at Luftfahrtmuseum“ (nur angesehen) und dem Luftbild: Eingangsbau (graphitgraue Paneele, schmale hohe Fensterschlitze, Glasfront an der Ostseite, Schriftzug), Halle H1/H2 mit
// Transall C-160 auf dem Dach (Stahlgerüst, Treppe, Wendelrutsche), große weiße Trapezdach-Hallen dahinter, An-2 auf dem Vorfeld, Fiat G.91 und MiG-23 auf Pfählen am Zaun, Kreisel mit Skulptur.
// Die Beschriftung ist abgewandelt (AVIATIK MUSEUM). Alle Maße aus LoD2 (daten/wernigerode_gewerbe.json, orte.luftfahrt).
import * as THREE from 'three';
import { strebe } from './brocken_teile.js';
import { ST, komplex, ohneUeberlapp, rechteck, zuWelt, laterneStab } from './wernigerode_bahn_bau.js';
import { schriftQuad } from './wernigerode_gewerbe_stoffe.js';
import { transall, an2, fiat, mig23 } from './wernigerode_gewerbe_flug.js';

const PI = Math.PI, hy = (x, z) => ST.hy(x, z);
const seite = n => Math.abs(n[2]) > Math.abs(n[0]) ? (n[2] < 0 ? 'N' : 'S') : (n[0] < 0 ? 'W' : 'O');
const sperr = (W, b, nur = null) => { for (const f of b.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: b.oben, top: b.oben }); };

export function museum(W, c, GM, GD, O) {
	const L = O.luftfahrt || [], by = id => L.find(q => q.id === id);
	const eintritt = by('0007dEzl'), hallen = by('0003PkuJ');
	// ---------- Eingangsbau + Halle H1/H2 (0007dEzl): Nordblock graphit, Halle blaugrau, Ostanbau ----------
	if (eintritt) {
		const nordBlock = (cx, cz) => cz < 14067 && cx < 4476.5, ostAnbau = (cx, cz) => cx > 4492 && cz > 14080;
		komplex(GM, GD, eintritt, { dach: 'dachMatt', flach: 'putzGlatt', flachFarbe: 0xdad6c9, traufe: 0x6b6e72,
			wand: I => { let cx = 0, cz = 0; for (const p of I.P) { cx += p[0]; cz += p[2]; } cx /= I.P.length; cz /= I.P.length; const nb = nordBlock(cx, cz), oa = ostAnbau(cx, cz), sd = seite(I.n);
				if (I.L < 2) return null;
				const farbe = nb ? 0x8a9097 : oa ? 0xc4c9ce : 0xb4bcc4;
				return { zonen: [[Infinity, 'kassette', farbe]], fuss: 1.2, basis: I.g, sockel: I.boden ? { h: 0.5, stoff: 'putzGlatt', farbe: 0x5b6066, vor: 0.04 } : null, gesims: { h: 0.45, stoff: 'blech', farbe: nb ? 0x3a3e43 : 0x8d949b, vor: 0.1 },
					oeff: J => { const o = [];
						if (nb && sd === 'O' && J.L > 9) { // Ostseite: dreiteilige Glasfront mit Eingang und Vordach (Foto 1)
							const um = (J.umin + J.umax) / 2; o.push({ u0: um - 3.4, y0: J.ymin + 0.1, w: 6.8, h: 4.3, art: 'fenster', kreuz: 2, rahmen: 0x23282c, tiefe: 0.35, bank: false, dunkel: 0.3 }); }
						else if (nb && sd === 'N' && J.L > 20) { // Nordseite: schmale hohe Fensterschlitze im Rhythmus 3,3 m, dunkle Laibung
							const n = Math.floor((J.L - 2) / 3.3); for (let k = 0; k < n; k++) o.push({ u0: J.umin + (J.L - n * 3.3) / 2 + k * 3.3 + 1.0, y0: J.ymin + 0.9, w: 0.75, h: 3.6, art: 'fenster', kreuz: 0, rahmen: 0x1d2125, tiefe: 0.3, bank: false, dunkel: 0.5, laden: null }); }
						else if (!nb && sd === 'N' && J.L > 40) { // Halle H1: große Schiebetore (Anlieferung, geschlossen) und ein Lichtband oben
							for (const u of [0.22, 0.78]) o.push({ u0: J.umin + J.L * u - 2.2, y0: J.ymin + 0.004, w: 4.4, h: 4.6, art: 'tor', tiefe: 0.3 });
							const nb2 = Math.floor((J.L - 3) / 4); for (let k = 0; k < nb2; k++) o.push({ u0: J.umin + (J.L - nb2 * 4) / 2 + k * 4 + 0.8, y0: J.ymax - 2.0, w: 2.4, h: 0.9, art: 'fenster', kreuz: 0, rahmen: 0x6b727a, tiefe: 0.2, bank: false, dunkel: 0.5 }); }
						else if (!nb && sd === 'O' && J.L > 6 && I.boden) o.push({ u0: (J.umin + J.umax) / 2 - 0.5, y0: J.ymin + 0.004, w: 1.0, h: 2.2, art: 'tuer', tuer: 0x3c4247, rahmen: 0x3c4247, tiefe: 0.2 });
						return ohneUeberlapp(o); },
					fertig: I => {
						// Schriftzug „AVIATIK MUSEUM“ am Nordblock (lange Nordseite und Ostseite), Hallenkennung H1/H2 auf der Halle
						if (nb && sd === 'N' && I.L > 20) { const p = zuWelt(I.A, I.umin + I.L * 0.5, I.ymax - 1.2, 0.04); schriftQuad(GD, 'museum', p[0], p[1], p[2], Math.atan2(I.A.nx, I.A.nz), Math.min(I.L - 4, 17)); }
						if (nb && sd === 'O' && I.L > 9) { const p = zuWelt(I.A, I.umin + I.L * 0.5, I.ymax - 0.9, 0.04); schriftQuad(GD, 'museum', p[0], p[1], p[2], Math.atan2(I.A.nx, I.A.nz), Math.min(I.L - 2, 12)); }
						if (!nb && sd === 'N' && I.L > 40) for (const [n, f] of [['H1', 0.12], ['H2', 0.88]]) { const p = zuWelt(I.A, I.umin + I.L * f, I.ymax - 1.7, 0.04); schriftQuad(GD, n, p[0], p[1], p[2], Math.atan2(I.A.nx, I.A.nz), 2.6, 0xffffff); }
					} };
			} });
		sperr(W, eintritt);
	}
	// ---------- mittlere und südliche Hallen (0003PkuJ): weiße Trapezdächer, blaugraue Wände ----------
	if (hallen) {
		komplex(GM, GD, hallen, { dach: 'zink', dachFarbe: 0xeef0f1, flach: 'putzGlatt', flachFarbe: 0xe2e2dc, traufe: 0x9aa0a6, hochAb: 3,
			wand: I => { if (I.L < 2 || I.H < 0.6) return null; const sd = seite(I.n);
				return { zonen: [[Infinity, 'kassette', 0xa9b2bb]], fuss: 1.2, basis: I.g, sockel: I.boden ? { h: 0.6, stoff: 'putzGlatt', farbe: 0x6a6f74, vor: 0.04 } : null, gesims: { h: 0.35, stoff: 'blech', farbe: 0x8d949b, vor: 0.08 },
					oeff: J => { const o = [];
						if (sd === 'W' && J.L > 14 && I.boden) o.push({ u0: (J.umin + J.umax) / 2 - 3.3, y0: J.ymin + 0.004, w: 6.6, h: 6.0, art: 'tor', tiefe: 0.3 });
						if (sd === 'S' && J.L > 40 && I.boden) { for (const f of [0.18, 0.5, 0.82]) o.push({ u0: J.umin + J.L * f - 2.4, y0: J.ymin + 0.004, w: 4.8, h: 5.0, art: 'tor', tiefe: 0.3 }); o.push({ u0: J.umin + J.L * 0.34 - 0.55, y0: J.ymin + 0.004, w: 1.1, h: 2.2, art: 'tuer', tuer: 0x3c4247, rahmen: 0x3c4247, tiefe: 0.2 }); }
						if ((sd === 'S' || sd === 'N') && J.L > 30 && J.H > 8) { const nb = Math.floor((J.L - 4) / 3); for (let k = 0; k < nb; k++) o.push({ u0: J.umin + (J.L - nb * 3) / 2 + k * 3 + 0.4, y0: J.ymax - 2.3, w: 2.2, h: 1.0, art: 'fenster', kreuz: 0, rahmen: 0x6b727a, tiefe: 0.2, bank: false, dunkel: 0.55 }); }
						return ohneUeberlapp(o); } };
			} });
		sperr(W, hallen);
	}
	for (const b of L.filter(q => ['0003Pkyp', '0003PkqC'].includes(q.id))) {   // Nebengebäude (Ostseite, Wohnhaus): einfach nach Luftbild
		komplex(GM, GD, b, { dach: 'dachMatt', dachFarbe: b.id === '0003Pkyp' ? 0xcfd3d6 : 0x3d4046, flach: 'kies', flachFarbe: 0xdfe1e2, traufe: 0x6b6e72, wand: I => ({ zonen: [[Infinity, 'putz', b.id === '0003Pkyp' ? 0xeceae2 : 0xe0d6c4]], fuss: 1.2, basis: I.g }) }); sperr(W, b);
	}
	// ---------- Transall auf dem Dach (Nase nach Norden), Stützgerüst, Treppe, Rutsche ----------
	{ const x = 4481.5, z = 14079.3, g = eintritt ? eintritt.g : 116.5, roof = g + 8.1, yc = roof + 4.8, klein = ST.klein;
		transall(GD, x, yc, z, PI / 2, klein);
		// Gerüst: Stützen unter Bug, Flächen und Fahrwerksverkleidung auf dem Dach (verzinkt/dunkelgrau)
		const col = 0x5d636a;
		for (const [px, pz, h] of [[x, z - 13.4, 1.6], [x - 8, z - 3, 3.0], [x + 8, z - 3, 3.0], [x - 2.0, z + 3, 2.0], [x + 2.0, z + 3, 2.0], [x - 2.4, z - 2, 2.2], [x + 2.4, z - 2, 2.2]]) { GD.cyl('farbe', px, roof, pz, 0.14, 0.14, yc - roof - h * 0.4, 8, col); GD.box('farbe', px, roof + 0.05, pz, 0.7, 0.1, 0.7, 0, col); }
		for (const sg of [-1, 1]) { strebe(GD, 'farbe', [x + sg * 8, roof + 0.4, z - 3], [x + sg * 6.4, yc + 1.5, z - 2.2], 0.07, 6, col); }
		// Podest rund um die Rumpftür (rechte Seite, Rampenbereich) und Gitterrost auf dem Dach
		GD.box('gitter', x + 3.9, roof + 1.6, z - 1.2, 3.2, 0.08, 4.4, 0, 0x7f868d); GD.box('farbe', x + 3.9, roof + 0.8, z - 1.2, 0.15, 1.6, 0.15, 0, col);
		for (const [a, b2] of [[[x + 2.3, z - 3.4], [x + 5.5, z - 3.4]], [[x + 5.5, z - 3.4], [x + 5.5, z + 1.0]]]) { GD.box('farbe', (a[0] + b2[0]) / 2, roof + 2.2, (a[1] + b2[1]) / 2, Math.abs(b2[0] - a[0]) + 0.08, 0.06, Math.abs(b2[1] - a[1]) + 0.08, 0, 0xa4aab0); GD.box('farbe', (a[0] + b2[0]) / 2, roof + 1.7, (a[1] + b2[1]) / 2, Math.abs(b2[0] - a[0]) + 0.08, 0.05, Math.abs(b2[1] - a[1]) + 0.08, 0, 0xa4aab0); }
		// Treppe: zwei Läufe an der Nordwand der Halle (verzinkter Stahl, Gitterrost-Stufen), Zwischenpodest, oben Brücke aufs Dach (Foto: Commons, Transall im Außengelände)
		const wallZ = 14064.6, sx = 4486.5, g0 = hy(sx + 3, wallZ - 2); treppe(GD, sx, g0, roof, wallZ);
		// Wendelrutsche (Edelstahlrohr, Ø 0,8 m) vom Bug an die Wand: gerade Strecke, dann 1,5 Windungen um einen Pfosten, am Boden ausschwingend
		{ const px = x - 1.6, pz = wallZ - 2.2, yT = yc - 1.2, yB = hy(px, pz) + 0.55, N = 120, pts = [];
			for (let i = 0; i <= N; i++) { const t = i / N; let X, Y, Z;
				if (t < 0.15) { const u = t / 0.15; X = x - 0.2 - 1.4 * u; Y = yT - 0.8 * u * u; Z = z - 13.0 - 0.5 * u - (wallZ - 2.2 - (z - 13.0)) * 0.0; Z = (z - 14.6) + (pz - (z - 14.6)) * u; }
				else { const u = (t - 0.15) / 0.85, a = u * PI * 3.0 + 0.4; X = px + Math.cos(a) * 1.4; Z = pz + Math.sin(a) * 1.4 - 0.3; Y = (yT - 0.8) + (yB - (yT - 0.8)) * Math.pow(u, 0.95); }
				pts.push(new THREE.Vector3(X, Y, Z)); }
			const curve = new THREE.CatmullRomCurve3(pts), tg = new THREE.TubeGeometry(curve, klein ? 50 : 140, 0.38, klein ? 6 : 10, false);
			GD.geo('alu', tg, null, 0xc5c9cd); GD.cyl('farbe', px, hy(px, pz), pz, 0.12, 0.12, yT - hy(px, pz) - 0.6, 8, 0x8d949a);
		}
		W.sperren.kreis(x - 1.6, 14062.4, 2.0, { haus: true, oben: g + 8, top: g + 8 });
	}
	// ---------- Vorfeld und Zaunseite: An-2, Fiat G.91 und MiG-23 auf Pfählen ----------
	{ const klein = ST.klein;
		an2(GD, 4436.0, hy(4436, 14080) + 2.15, 14080.0, 0.5, klein);
		// An-2 steht auf dem Vorfeld nahe der Straße; Räder ~ 0,9 m
		const px = 4516, pz = 14098;
		for (const [dx, dz, h, ny, rl, tf] of [[0, 0, 4.6, 0.34, 0.35, 1], [-1.5, -9, 3.3, 0.22, -0.4, 0]]) { GD.cyl('farbe', px + dx, hy(px + dx, pz + dz) - 0.1, pz + dz, 0.15, 0.15, h + 0.1, 8, 0x6b7076); }
		fiat(GD, px, hy(px, pz) + 5.8, pz, PI * 0.5 + 0.35, 0.34, 0.35, klein);
		mig23(GD, px - 1.5, hy(px - 1.5, pz - 9) + 4.3, pz - 9, PI * 0.5 - 0.2, 0.22, -0.4, klein);
		W.sperren.kreis(px, pz, 1.2, { haus: true, oben: hy(px, pz) + 8, top: hy(px, pz) + 8 }); W.sperren.kreis(px - 1.5, pz - 9, 1.2, { haus: true, oben: hy(px, pz) + 8, top: hy(px, pz) + 8 });
	}
	// ---------- Maschendrahtzaun (1,8 m) an der Ostseite zur Straße und vor dem Nordblock, Kreisel mit Skulptur ----------
	// Außengastronomie vor dem Eingang (Ostseite des Nordblocks): vier Tische mit hellblau-weißen Schirmen
	for (const [dx, dz] of [[4481, 14055.5], [4484.6, 14051.5], [4488.4, 14056.5], [4492, 14052]]) { const y = hy(dx, dz), blau = (dx * 7 | 0) % 2; GD.cyl('farbe', dx, y, dz, 0.03, 0.03, 2.4, 5, 0x9a9a9a); GD.cyl('farbe', dx, y + 2.2, dz, 1.5, 0.05, 0.45, ST.klein ? 6 : 10, blau ? 0x9cc4e6 : 0xf2f1ec); for (const [ax, az] of [[0.9, 0.5], [-0.8, -0.7]]) { GD.cyl('farbe', dx + ax, y, dz + az, 0.3, 0.3, 0.45, 6, 0x5b4a3a); } GD.cyl('farbe', dx, y, dz, 0.45, 0.45, 0.72, 8, 0xe9e6dc); }
	for (const [lx, lz] of [[4452, 14048], [4478, 14048], [4509, 14086]]) laterneStab(GD, lx, hy(lx, lz), lz, 6.2, 0x6f757a, 0, 0.8);
	zaun(GD, [[4518.3, 14084], [4518.6, 14128]], 1.8); zaun(GD, [[4476.5, 14047.2], [4447, 14047.2]], 1.6);
	{ const kx = 4505.7, kz = 14045.7; GD.cyl('gras', kx, hy(kx, kz), kz, 7.0, 6.6, 0.45, 18, 0x7d9a4a);
		for (const [dx, dz, nx, nz, h] of [[-1.4, 0.2, -0.25, 0.1, 7.2], [0.9, -0.8, 0.22, -0.12, 6.0], [1.6, 1.1, 0.18, 0.2, 5.0]]) { const a = [kx + dx, hy(kx, kz) + 0.4, kz + dz], b = [kx + dx + nx * h, hy(kx, kz) + 0.4 + h, kz + dz + nz * h]; strebe(GD, 'alu', a, b, 0.09, 6, 0xaeb4b8);
			GD.tri?.('farbe', [b[0], b[1], b[2]], [b[0] + 1.3, b[1] - 1.0, b[2] + 0.2], [b[0] - 0.2, b[1] - 1.8, b[2] + 0.9], [0, 0], [1, 0], [0, 1], 0xd8d6cc); } }
}
function zaun(GD, pts, h) {
	for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(l / 2.5)), ex = (x1 - x0) / l, ez = (z1 - z0) / l;
		for (let k = 0; k < n; k++) { const a = k / n * l, b = (k + 1) / n * l, ax = x0 + ex * a, az = z0 + ez * a, bx = x0 + ex * b, bz = z0 + ez * b, ya = hy(ax, az), yb = hy(bx, bz);
			GD.vier('gitter', [ax, ya, az], [bx, yb, bz], [bx, yb + h, bz], [ax, ya + h, az], [0, 0], [(b - a), 0], [(b - a), h], [0, h], 0x7d848a); }
		for (let k = 0; k <= n; k++) { const px = x0 + ex * k / n * l, pz = z0 + ez * k / n * l; GD.cyl('farbe', px, hy(px, pz), pz, 0.04, 0.04, h + 0.05, 6, 0x6a7076); }
	}
}

// Treppenanlage: Lauf A (+x) bis zum Zwischenpodest, Lauf B (−x) zurück, oben Podest auf Dachhöhe. Maße: 22 Stufen je Lauf (Steigung ≈ 0,18 m, Auftritt 0,27 m), Breite 1,2 m.
function treppe(GD, x0, g0, roof, zw) {
	const H = (roof - g0) / 2, N = 22, rise = H / N, run = 0.27, Lg = N * run, bw = 1.2, zA = zw - 1.2, zB = zw - 3.0, stahl = 0x8d949a, zink = 0xb4babf, dunkel = 0x5d636a;
	const lauf = (xa, dir, yb, z) => {
		for (let k = 0; k < N; k++) { GD.box('blech', xa + dir * (k + 0.5) * run, yb + (k + 1) * rise - 0.03, z, run, 0.05, bw, 0, 0x9aa1a7); if (!ST.klein && k % 3 === 0) GD.box('farbe', xa + dir * (k + 0.5) * run, yb + (k + 1) * rise - 0.14, z, 0.03, 0.2, bw, 0, dunkel); }
		const xe = xa + dir * Lg, ye = yb + H;
		for (const off of [-bw / 2 - 0.03, bw / 2 + 0.03]) { strebe(GD, 'farbe', [xa, yb + 0.05, z + off], [xe, ye - 0.05, z + off], 0.06, 5, stahl);
			strebe(GD, 'farbe', [xa, yb + 1.0, z + off], [xe, ye + 1.0, z + off], 0.025, 5, zink); strebe(GD, 'farbe', [xa, yb + 0.55, z + off], [xe, ye + 0.55, z + off], 0.018, 4, zink);
			if (!ST.klein) for (let k = 0; k <= N; k += 4) GD.cyl('farbe', xa + dir * k * run, yb + k * rise, z + off, 0.022, 0.022, 1.0, 5, zink); }
	};
	lauf(x0, 1, g0, zA);
	const xl = x0 + Lg, yl = g0 + H;
	GD.box('blech', xl + 0.9, yl - 0.03, (zA + zB) / 2, 1.8, 0.07, zA - zB + bw + 0.1, 0, 0x9aa1a7);                    // Zwischenpodest
	for (const [px, pz] of [[xl + 1.7, zA + 0.55], [xl + 1.7, zB - 0.55], [xl + 0.1, zB - 0.55]]) GD.cyl('farbe', px, hy(px, pz), pz, 0.09, 0.09, yl - hy(px, pz), 6, dunkel);
	for (const [a, b, c, d] of [[xl + 1.8, zB - 0.6, xl + 1.8, zA + 0.6], [xl + 0.0, zB - 0.6, xl + 1.8, zB - 0.6]]) { const l = Math.hypot(c - a, d - b) + 0.04; GD.box('farbe', (a + c) / 2, yl + 1.0, (b + d) / 2, Math.abs(c - a) < 0.1 ? 0.04 : l, 0.04, Math.abs(c - a) < 0.1 ? l : 0.04, 0, zink); GD.box('farbe', (a + c) / 2, yl + 0.5, (b + d) / 2, Math.abs(c - a) < 0.1 ? 0.03 : l, 0.03, Math.abs(c - a) < 0.1 ? l : 0.03, 0, zink); }
	lauf(xl, -1, yl, zB);
	// oben: Brücke zum Dach (Gitterrost) mit Geländer, Tür im Geländer
	const xt = x0, yt = yl + H;
	GD.box('blech', xt - 0.4, yt - 0.03, (zB + zw + 0.6) / 2, 1.8, 0.07, zw + 0.6 - zB + bw, 0, 0x9aa1a7);
	for (const [a, b, c, d] of [[xt - 1.3, zB - 0.6, xt - 1.3, zw + 1.0], [xt - 1.3, zB - 0.6, xt + 0.5, zB - 0.6]]) { const l = Math.hypot(c - a, d - b) + 0.04; GD.box('farbe', (a + c) / 2, yt + 1.0, (b + d) / 2, Math.abs(c - a) < 0.1 ? 0.04 : l, 0.04, Math.abs(c - a) < 0.1 ? l : 0.04, 0, zink); GD.box('farbe', (a + c) / 2, yt + 0.5, (b + d) / 2, Math.abs(c - a) < 0.1 ? 0.03 : l, 0.03, Math.abs(c - a) < 0.1 ? l : 0.03, 0, zink); }
	for (const pz of [zB - 0.55, zw + 0.9]) GD.cyl('farbe', xt - 1.25, hy(xt - 1.25, pz), pz, 0.09, 0.09, yt - hy(xt - 1.25, pz), 6, dunkel);
}