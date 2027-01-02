// Feiner Innenraum für die Ego-Sicht (12.12.2026). Alles entsteht im Code, passend zur Hülle des Modells (karosserie.js):
// Armaturenbrett mit Instrumenten (Drehzahlmesser und Tacho mit echten Nadeln), Lenkrad (Kranz, Speichen, Prallplatte mit
// abgewandeltem Emblem – dreht sich mit dem Lenkeinschlag), Mittelkonsole mit Schalthebel, Sitze, Türverkleidungen,
// Innenspiegel, Sonnenblenden, A-Säulen und Dachhimmel.
// Sparsam: Der Innenraum wird erst gebaut, wenn der eigene Spieler in der Ego-Sicht in einem Auto sitzt, und nur für dieses
// Auto gezeigt (4 Zeichenaufrufe: fester Teil, Lenkrad, Instrumentenbild, Nadeln). Die Geometrie teilen sich alle Autos eines
// Modells. Solange er sichtbar ist, blendet das Auto seinen einfachen Innenraum (Teil des Gitters „trim“) aus.
// Maße wie im Baukasten: s = Abstand von der vorderen Stoßstange nach hinten, y = Höhe über der Straße, x = links positiv.
import * as THREE from 'three';
import { Sammler, linie, szeneHell } from './karosserie.js';
import { zeichneEmblem } from './embleme.js';

const C = {
	armatur: 0x1b1c1f, armaturHell: 0x2a2c30, blende: 0x08090a, zier: 0x8a8e94, himmel: 0x7f7c76, saeule: 0x716e69, blendeSonne: 0x777470,
	tuer: 0x1f2124, tuerStoff: 0x303237, sitz: 0x24262a, sitzMitte: 0x35373c, boden: 0x111213, leder: 0x131416, chrom: 0xc4c8cd,
	anzeige: 0x12324a, spiegel: 0x8ea2b4, knauf: 0x2c2e32,
};
const UEBERSETZUNG = 3;   // Lenkrad dreht so viel weiter als die Vorderräder (echt wären es ca. 15; so bleiben die Hände am Kranz)
const ARM = [0.29, 0.305], BEIN = [0.42, 0.5]; // Knochenlängen der Figur (figur.js) bei 1,80 m

let material = null, nadelMat = null;
const streu = { value: 0.3 }; // Streulicht im Innenraum (Anteil der Eigenfarbe, der immer leuchtet): ersetzt das Licht, das durch die Scheiben hereinfällt
const lager = new Map(), bilder = new Map();

// Kasten mit weich gerundeten Kanten und glatter Schattierung (Polster). g = [x, y, z], rund = 0 … 1
function polsterGeo(g, rund = 0.5) {
	const geo = new THREE.BoxGeometry(g[0], g[1], g[2], 2, 2, 2).toNonIndexed(), P = geo.attributes.position, N = geo.attributes.normal;
	for (let i = 0; i < P.count; i++) {
		const u = [P.getX(i) / (g[0] / 2), P.getY(i) / (g[1] / 2), P.getZ(i) / (g[2] / 2)];
		const aussen = u.filter(v => Math.abs(v) > 0.99).length, f = aussen === 3 ? 1 - 0.2 * rund : aussen === 2 ? 1 - 0.08 * rund : 1;
		P.setXYZ(i, P.getX(i) * f, P.getY(i) * f, P.getZ(i) * f);
		const n = u.map((v, q) => Math.sign(v) * Math.abs(v) ** 3 / g[q]), l = Math.hypot(n[0], n[1], n[2]) || 1;
		N.setXYZ(i, n[0] / l, n[1] / l, n[2] / l);
	}
	return geo;
}

// Instrumentenbild: links Drehzahlmesser, rechts Tacho (bis „skala“ km/h), dazwischen eine kleine Anzeige
function instrumentenBild(skala, rpmMax) {
	const key = skala + '|' + rpmMax;
	if (bilder.has(key)) return bilder.get(key);
	const c = document.createElement('canvas'); c.width = 512; c.height = 216;
	const x = c.getContext('2d');
	x.fillStyle = '#060708'; x.fillRect(0, 0, 512, 216);
	const uhr = (mx, bis, schritt, klein, rot, einheit, teiler) => {
		const my = 110, R = 96;
		const v = x.createRadialGradient(mx, my, R * 0.2, mx, my, R); v.addColorStop(0, '#15171a'); v.addColorStop(1, '#0b0c0e');
		x.fillStyle = v; x.beginPath(); x.arc(mx, my, R, 0, Math.PI * 2); x.fill();
		x.strokeStyle = '#5d6168'; x.lineWidth = 3; x.beginPath(); x.arc(mx, my, R, 0, Math.PI * 2); x.stroke();
		const w = wert => (225 - 270 * wert / bis) * Math.PI / 180;
		if (rot !== null) { x.strokeStyle = '#d0281c'; x.lineWidth = 7; x.beginPath(); x.arc(mx, my, R - 9, -w(bis), -w(rot), true); x.stroke(); }
		x.textAlign = 'center'; x.textBaseline = 'middle';
		for (let t = 0; t <= bis + 1e-6; t += klein) {
			const gross = Math.abs(t / schritt - Math.round(t / schritt)) < 1e-6, a = w(t), co = Math.cos(a), si = -Math.sin(a);
			x.strokeStyle = gross ? '#f2f3f4' : '#9a9da2'; x.lineWidth = gross ? 3.2 : 1.6;
			x.beginPath(); x.moveTo(mx + co * (R - 5), my + si * (R - 5)); x.lineTo(mx + co * (R - (gross ? 19 : 12)), my + si * (R - (gross ? 19 : 12))); x.stroke();
			if (gross) { x.fillStyle = '#eef0f2'; x.font = '600 ' + (bis / schritt > 9 ? 14 : 17) + 'px "Segoe UI", system-ui, sans-serif'; x.fillText(String(Math.round(t / teiler)), mx + co * (R - 33), my + si * (R - 33)); }
		}
		x.fillStyle = '#8f9399'; x.font = '12px "Segoe UI", system-ui, sans-serif'; x.fillText(einheit, mx, my + 44);
		x.fillStyle = '#1d1f22'; x.beginPath(); x.arc(mx, my, 13, 0, Math.PI * 2); x.fill();
	};
	const rpmBis = Math.ceil(rpmMax / 1000 + 0.6) * 1000;
	uhr(130, rpmBis, 1000, 500, rpmMax, '1/min × 1000', 1000);
	uhr(382, skala, skala > 280 ? 40 : 20, skala > 280 ? 20 : 10, null, 'km/h', 1);
	// Mitte: kleine Anzeige (Tankbalken, Außentemperatur angedeutet)
	x.fillStyle = '#0d1a24'; x.fillRect(232, 78, 48, 64);
	x.fillStyle = '#7fc4ea'; x.font = '600 15px "Segoe UI", system-ui, sans-serif'; x.textAlign = 'center'; x.fillText('D', 256, 94);
	for (let i = 0; i < 6; i++) { x.fillStyle = i < 4 ? '#bfe1f4' : '#27404f'; x.fillRect(238 + i * 6.2, 112, 4.6, 12); }
	x.fillStyle = '#5c8ea9'; x.font = '10px "Segoe UI", system-ui, sans-serif'; x.fillText('8 °C', 256, 134);
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	bilder.set(key, t);
	return t;
}

// Geometrie des Innenraums für ein Modell (einmal je Modell)
function berechne(M, F) {
	const { ring, fO, fS, fB, Z, schnitte, lenkrad: LR, sI1 } = F;
	const S = new Sammler();
	const hy = M.sitzY ?? 0.5, sV = M.sitzVorn, sH = M.sitzHinten, zwei = sH - sV < 0.3;
	const sW0 = M.frontscheibe[0], yC = fO(sW0), yBoden = Math.max(0.14, hy - 0.27), yM = LR.y - 0.1;
	const P = (x, y, s) => [x, y, Z(s)];
	// Verkleidung: Querschnitt der Hülle, um d nach innen gerückt (zur Mitte des Fahrgastraums hin)
	const nachInnen = (q, d = M.innenAb ?? 0.028) => { const dx = q[0], dy = q[1] - yM, l = Math.hypot(dx, dy) || 1, f = Math.max(0, l - d) / l; return [dx * f, yM + dy * f]; };
	const schnitt = s => ring(s).map(q => nachInnen(q));
	// Lichte halbe Breite des Innenraums an der Stelle s in Höhe y
	const weite = (s, y) => {
		const r = schnitt(s);
		for (let j = 4; j < 12; j++) if (y >= r[j][1] && y <= r[j + 1][1]) return r[j][0] + (r[j + 1][0] - r[j][0]) * (y - r[j][1]) / Math.max(1e-6, r[j + 1][1] - r[j][1]);
		return y < r[4][1] ? r[4][0] - Math.min(0.06, (r[4][1] - y) * 0.2) : 0;
	};
	const kasten = (farbe, g, ort, o = {}) => {
		const geo = o.rund !== undefined ? polsterGeo(g, o.rund) : new THREE.BoxGeometry(g[0], g[1], g[2]);
		if (o.rx) geo.rotateX(o.rx); if (o.ry) geo.rotateY(o.ry); if (o.rz) geo.rotateZ(o.rz);
		geo.translate(ort[0], ort[1], Z(ort[2]));
		S.farbe(farbe).geo(geo, o.spiegeln ?? false);
	};

	// ---------- Dachhimmel, Säulen, Türverkleidung (folgen der Hülle) ----------
	const st = schnitte.filter(s => s >= sW0 - 0.001 && s <= sI1 + 0.001);
	const R = st.map(schnitt);
	const Nq = R.map(r => r.map((q, j) => { // Normale im Querschnitt, zeigt in den Innenraum
		const a = r[Math.max(0, j - 1)], b = r[Math.min(12, j + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
		return [-ty / l, tx / l, 0];
	}));
	const fen = M.fenster.map(f => ({ u: linie(f.u), o: linie(f.o), s0: f.u[0][0], s1: f.u[f.u.length - 1][0] }));
	const zw = (s, b) => s > b[0] && s < b[1];
	for (let i = 0; i < st.length - 1; i++) {
		const sa = st[i], sb = st[i + 1], sm = (sa + sb) / 2, za = Z(sa), zb = Z(sb);
		const stueck = (farbe, a0, a1, b0, b1, n0, n1) => S.farbe(farbe).flaeche([a0[0], a0[1], za], [b0[0], b0[1], zb], [b1[0], b1[1], zb], [a1[0], a1[1], za], n0, n0, n1, n1, true);
		for (let j = 3; j < 12; j++) {
			if (M.blech && j >= 7 && sm < M.frontscheibe[1] + 0.16 && (j > 7 || !fen.some(q => sm > q.s0 && sm < q.s1))) continue; // neue Hülle (blech.js) bringt ihre A-Säulen selbst mit
			if ((j >= 10 && zw(sm, M.frontscheibe)) || (j >= 11 && zw(sm, M.heckscheibe))) continue;
			if (j === 11 && M.schiebedach && zw(sm, M.schiebedach)) continue; // Schiebedach: Himmel offen
			const a0 = R[i][j], a1 = R[i][j + 1], b0 = R[i + 1][j], b1 = R[i + 1][j + 1], n0 = Nq[i][j], n1 = Nq[i][j + 1];
			if (j === 7 && zw(sm, M.band)) { // Fensterband: Brüstung, Fenster (offen), Rahmen
				const f = fen.find(q => sm > q.s0 && sm < q.s1);
				const auf = (p0, p1, t) => [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t];
				if (!f || (f.o(sa) - f.u(sa) < 0.01 && f.o(sb) - f.u(sb) < 0.01)) { stueck(C.saeule, a0, a1, b0, b1, n0, n1); continue; }
				const uM = M.blech ? f.u((f.s0 + f.s1) / 2) + 0.03 : 2, ua = Math.min(uM, f.u(sa)), ub = Math.min(uM, f.u(sb)), oa = Math.max(ua, f.o(sa)), ob = Math.max(ub, f.o(sb));
				stueck(C.tuer, a0, auf(a0, a1, ua), b0, auf(b0, b1, ub), n0, n0);
				if (!M.blech || sm > M.frontscheibe[1] + 0.16) stueck(C.saeule, auf(a0, a1, oa), a1, auf(b0, b1, ob), b1, n1, n1);
				continue;
			}
			stueck(j < 5 ? C.tuer : j < 7 ? C.tuerStoff : j < 10 ? C.saeule : C.himmel, a0, a1, b0, b1, n0, n1);
		}
	}
	// Boden, Hutablage bzw. Wand hinter den Sitzen
	const sD = sV - 0.7, yT = yC - 0.03;                       // sD = Kante des Armaturenbretts zum Fahrer, yT = seine Oberseite
	const wB = fB((sV + sH) / 2) - 0.07, sWand = zwei ? sV + 0.48 : sH + 0.42, yAblage = Math.min(fS(sWand), fS(sI1)) - 0.05;
	S.farbe(C.boden).platt(P(wB, yBoden, sD - 0.4), P(-wB, yBoden, sD - 0.4), P(-wB, yBoden, sWand), P(wB, yBoden, sWand), [0, 1, 0]);
	// Spalt zwischen Boden und Türverkleidung sowie vorn neben dem Armaturenbrett schließen (sonst scheint dort der Lack durch)
	{
		const rand = s => { const r = schnitt(s), y = Math.max(yBoden, r[3][1]); return [y > yBoden ? r[3][0] : weite(s, yBoden) + 0.01, y]; };
		const kanten = [sD - 0.42, ...schnitte.filter(s => s > sD - 0.42 && s < sWand), sWand], hin = sW0 + 0.03;
		for (let i = 0; i < kanten.length - 1; i++) {
			const a = kanten[i], b = kanten[i + 1], ra = rand(a), rb = rand(b), za = Z(a), zb = Z(b), n = [-0.7, 0.7, 0];
			S.farbe(C.boden).flaeche([wB, yBoden, za], [wB, yBoden, zb], [rb[0], rb[1], zb], [ra[0], ra[1], za], n, n, n, n, true);
			if (a >= hin) continue; // davor beginnt die Türverkleidung erst an der Scheibe: Seitenwand bis unter das Armaturenbrett
			const e = Math.min(b, hin), re = rand(e), ze = Z(e), m = [-1, 0, 0], hoch = (s, r) => { const y = Math.max(r[1], Math.min(yT - 0.05, fO(s) - 0.06)); return [weite(s, y), y]; };
			const oa = hoch(a, ra), oe = hoch(e, re);
			S.farbe(C.tuer).flaeche([ra[0], ra[1], za], [re[0], re[1], ze], [oe[0], oe[1], ze], [oa[0], oa[1], za], m, m, m, m, true);
		}
	}
	S.farbe(C.tuer).platt(P(wB, yBoden, sWand), P(-wB, yBoden, sWand), P(-wB, yAblage, sWand), P(wB, yAblage, sWand), [0, 0, 1]);
	if (sI1 - sWand > 0.08) S.farbe(0x17181a).platt(P(wB, yAblage, sWand), P(-wB, yAblage, sWand), P(-wB, yAblage, sI1), P(wB, yAblage, sI1), [0, 1, 0]);

	// Radkästen innen abdecken (sonst sieht man von innen die Räder)
	{
		const Ra = M.radR + (M.radluft ?? 0.045) + 0.03;
		for (const achse of [M.vorn, M.vorn + M.radstand]) {
			if (achse + Ra < sD - 0.4 || achse - Ra > sI1) continue;
			const x0 = M.spur - (M.reifenBreite ?? 0.225) / 2 - 0.05, x1 = fB(achse) - 0.03, s0 = Math.max(achse - Ra, sD - 0.4), s1 = Math.min(achse + Ra, sI1), yo = M.radR + Ra;
			kasten(C.tuer, [x1 - x0, yo - yBoden, s1 - s0], [(x0 + x1) / 2, (yo + yBoden) / 2, (s0 + s1) / 2], { spiegeln: true });
		}
	}

	// ---------- Armaturenbrett: Profil (s, y) über die ganze Breite ----------
	const profil = [[sW0 - 0.03, yC - 0.055], [sD - 0.07, yT], [sD, yT - 0.022], [sD - 0.035, yT - 0.055], [sD + 0.02, yT - 0.2], [sD - 0.05, yT - 0.3], [sD - 0.15, yT - 0.36], [sD - 0.3, yBoden + 0.25], [sD - 0.38, yBoden]];
	const profilFarbe = [C.armatur, C.armatur, C.blende, C.armaturHell, C.armatur, C.boden, C.boden, C.boden];
	{
		const teile = [];
		for (let i = 0; i < profil.length - 1; i++) { const n = i === 0 ? 4 : 1; for (let q = 0; q < n; q++) teile.push([profil[i].map((v, c) => v + (profil[i + 1][c] - v) * q / n), profil[i].map((v, c) => v + (profil[i + 1][c] - v) * (q + 1) / n), profilFarbe[i]]); }
		for (const [a, b, farbe] of teile) {
			const wa = Math.max(0.2, weite(a[0], a[1]) - 0.012), wb = Math.max(0.2, weite(b[0], b[1]) - 0.012);
			S.farbe(farbe).platt(P(wa, a[1], a[0]), P(-wa, a[1], a[0]), P(-wb, b[1], b[0]), P(wb, b[1], b[0]), [0, 0.6, -1]);
		}
	}
	// Stelle auf der Vorderseite des Armaturenbretts in Höhe y (etwas davor)
	const sVorn = (y, vor = 0.004) => {
		for (let i = 2; i < 5; i++) { const a = profil[i], b = profil[i + 1]; if (y <= a[1] && y >= b[1]) return a[0] + (b[0] - a[0]) * (a[1] - y) / (a[1] - b[1]) + vor; }
		return profil[4][0] + vor;
	};
	const schild = (farbe, x0, x1, y0, y1, vor = 0.004) => S.farbe(farbe).platt(P(x0, y0, sVorn(y0, vor)), P(x1, y0, sVorn(y0, vor)), P(x1, y1, sVorn(y1, vor)), P(x0, y1, sVorn(y1, vor)), [0, 0.4, -1]);
	const fx = LR.x;                                            // Fahrerseite (links)
	// Instrumentenhutze über den Anzeigen
	{
		const b = 0.2, v0 = [sD - 0.17, yT + 0.002], v1 = [sD - 0.02, yT + 0.03], v2 = [sD + 0.04, yT + 0.016], v3 = [sD + 0.03, yT - 0.004];
		for (const [a, c, farbe] of [[v0, v1, C.armatur], [v1, v2, C.armatur], [v2, v3, C.blende]]) for (const [x0, x1] of [[fx - b, fx - b * 0.55], [fx - b * 0.55, fx + b * 0.55], [fx + b * 0.55, fx + b]]) {
			const runter = x => Math.abs(x - fx) > b * 0.9 ? 0.028 : 0; // die Hutze läuft seitlich rund aus
			S.farbe(farbe).platt(P(x0, a[1] - runter(x0), a[0]), P(x1, a[1] - runter(x1), a[0]), P(x1, c[1] - runter(x1), c[0]), P(x0, c[1] - runter(x0), c[0]), [0, 1, -0.4]);
		}
		S.farbe(C.blende).platt(P(fx - b * 0.95, v3[1], v3[0]), P(fx + b * 0.95, v3[1], v3[0]), P(fx + b * 0.95, yT - 0.01, sD - 0.012), P(fx - b * 0.95, yT - 0.01, sD - 0.012), [0, -1, -0.3]); // 16.12.: kurze Lippe, verdeckte sonst die obere Hälfte der Uhren
	}
	// Anzeigen-Rahmen, Luftdüsen, Bildschirm, Zierleiste, Klimabedienung, Handschuhfach
	const yG = yT - 0.103;                                    // Mitte der Instrumente (16.12.: 1,5 cm höher, über der Lenkradnabe)
	// Eigenes Cockpit (M.cockpit, z. B. challenger_cockpit.js): Mittelteil, Konsole, Lenkrad und Instrumentenbild kommen vom Modell
	const CP = M.cockpit, W = { S, P, C, kasten, schild, sVorn, polsterGeo, sD, yT, fx, yG, hy, sV, yBoden, profil };
	schild(C.blende, fx - 0.17, fx + 0.17, yG - 0.07, yG + 0.068, 0.002);
	if (CP) CP.armatur(W); else {
	for (const xm of [fx + 0.27, -fx - 0.27]) { schild(C.blende, xm - 0.06, xm + 0.06, yT - 0.115, yT - 0.06); for (let i = 0; i < 3; i++) schild(0x26282b, xm - 0.054, xm + 0.054, yT - 0.106 + i * 0.016, yT - 0.1 + i * 0.016, 0.006); }
	schild(C.blende, -0.135, 0.135, yT - 0.165, yT - 0.045); schild(C.anzeige, -0.122, 0.122, yT - 0.155, yT - 0.055, 0.006);
	for (let i = 0; i < 4; i++) schild(i % 2 ? 0x2f6f96 : 0x1f4d6b, -0.108 + i * 0.056, -0.064 + i * 0.056, yT - 0.143, yT - 0.103, 0.0075); // Kacheln auf dem Bildschirm
	schild(0x3a5a70, -0.108, 0.108, yT - 0.085, yT - 0.068, 0.0075);
	schild(C.zier, -fx - 0.4, -0.16, yT - 0.132, yT - 0.118); schild(C.zier, 0.16, fx - 0.19, yT - 0.132, yT - 0.118); schild(C.zier, fx + 0.19, fx + 0.4, yT - 0.132, yT - 0.118);
	schild(C.blende, -0.115, 0.115, yT - 0.198, yT - 0.172);
	for (const xk of [-0.075, 0, 0.075]) schild(C.zier, xk - 0.014, xk + 0.014, yT - 0.196, yT - 0.174, 0.007);
	}
	S.farbe(0x0c0d0e); for (const [x0, x1, y0, y1] of [[-fx - 0.21, -fx + 0.19, yT - 0.165, yT - 0.16], [-fx - 0.21, -fx + 0.19, yT - 0.285, yT - 0.28]]) {
		const sA = y => { for (let i = 3; i < 6; i++) { const a = profil[i], b2 = profil[i + 1]; if (y <= a[1] && y >= b2[1]) return a[0] + (b2[0] - a[0]) * (a[1] - y) / (a[1] - b2[1]) + 0.003; } return profil[5][0]; };
		S.platt(P(x0, y0, sA(y0)), P(x1, y0, sA(y0)), P(x1, y1, sA(y1)), P(x0, y1, sA(y1)), [0, 0.3, -1]);
	}

	// ---------- Mittelkonsole mit Schalthebel, Handbremse, Armlehne ----------
	if (CP) CP.konsole(W); else {
		const yK = Math.max(yBoden + 0.12, Math.min(hy + 0.07, yT - 0.42)), hb = 0.1;
		const oben = [[sD - 0.03, yT - 0.27], [sV - 0.48, yK + 0.02], [sV - 0.42, yK], [sV - 0.06, yK], [sV - 0.02, yK + 0.07], [sV + 0.32, yK + 0.07], [sV + 0.34, yBoden]];
		for (let i = 0; i < oben.length - 1; i++) {
			const a = oben[i], b = oben[i + 1];
			S.farbe(i === 1 || i === 2 ? C.blende : i >= 4 ? C.leder : C.armatur).platt(P(hb, a[1], a[0]), P(-hb, a[1], a[0]), P(-hb, b[1], b[0]), P(hb, b[1], b[0]), [0, 1, -0.3]);
			S.farbe(C.armatur).platt(P(hb, a[1], a[0]), P(hb, b[1], b[0]), P(hb, yBoden, b[0]), P(hb, yBoden, a[0]), [1, 0, 0], true);
		}
		// Schaltsack (Pyramidenstumpf) und Knauf
		const sS = sV - 0.3, y0 = yK, y1 = yK + 0.075;
		for (let i = 0; i < 4; i++) {
			const e = q => { const w = (q + 0.5) * Math.PI / 2; return [Math.cos(w), Math.sin(w)]; }, a = e(i), b = e(i + 1);
			S.farbe(C.leder).platt(P(a[0] * 0.05, y0, sS + a[1] * 0.06), P(b[0] * 0.05, y0, sS + b[1] * 0.06), P(b[0] * 0.014, y1, sS + b[1] * 0.014), P(a[0] * 0.014, y1, sS + a[1] * 0.014), [a[0] + b[0], 0.6, -(a[1] + b[1])]);
		}
		const knauf = new THREE.SphereGeometry(0.027, 8, 6); knauf.scale(1, 1.15, 1.1); knauf.translate(0, y1 + 0.022, Z(sS));
		S.farbe(C.knauf).geo(knauf);
		kasten(C.chrom, [0.03, 0.004, 0.034], [0, y1 + 0.051, sS]);
		kasten(C.leder, [0.034, 0.03, 0.19], [-0.045, yK + 0.035, sV - 0.12], { rx: -0.16, rund: 0.6 });   // Handbremshebel
		for (const sB of [sV - 0.39, sV - 0.47]) { const b = new THREE.CylinderGeometry(0.034, 0.034, 0.004, 10); b.translate(0.045 - (sB < sV - 0.4 ? 0.09 : 0), yK + 0.004 + (sB < sV - 0.4 ? 0.012 : 0), Z(sB)); S.farbe(0x050506).geo(b); } // Becherhalter
	}

	// ---------- Sitze ----------
	const ySitz = Math.max(yBoden + 0.05, hy - 0.09);
	const sitz = (x, s, breit = 0.5) => {
		kasten(C.sitz, [breit, 0.12, 0.5], [x, ySitz - 0.06, s - 0.09], { rund: 0.9, rx: 0.06 });
		kasten(C.sitzMitte, [breit * 0.56, 0.03, 0.4], [x, ySitz - 0.008, s - 0.1], { rund: 0.9, rx: 0.06 });
		kasten(C.sitz, [breit * 0.95, 0.62, 0.11], [x, ySitz + 0.31, s + 0.25], { rund: 0.9, rx: -0.2 });
		kasten(C.sitzMitte, [breit * 0.54, 0.46, 0.03], [x, ySitz + 0.3, s + 0.196], { rund: 0.9, rx: -0.2 });
		kasten(C.sitz, [0.25, 0.17, 0.09], [x, ySitz + 0.725, s + 0.335], { rund: 1, rx: -0.1 });
		for (const v of [-0.06, 0.06]) kasten(0x6f7378, [0.008, 0.1, 0.008], [x + v, ySitz + 0.62, s + 0.325], { rx: -0.15 }); // Kopfstützen-Stangen
	};
	sitz(fx, sV); sitz(-fx, sV);
	if (!zwei) { // Rückbank mit zwei Kopfstützen
		const b = Math.min(1.3, (fB(sH) - 0.12) * 2);
		kasten(C.sitz, [b, 0.12, 0.5], [0, ySitz - 0.06, sH - 0.09], { rund: 0.7, rx: 0.06 });
		kasten(C.sitz, [b, 0.58, 0.11], [0, ySitz + 0.29, sH + 0.25], { rund: 0.7, rx: -0.22 });
		for (const x of [0.4, -0.4]) { kasten(C.sitzMitte, [0.3, 0.42, 0.03], [x, ySitz + 0.29, sH + 0.196], { rund: 0.9, rx: -0.22 }); kasten(C.sitz, [0.24, 0.13, 0.09], [x, ySitz + 0.64, sH + 0.335], { rund: 1, rx: -0.1 }); }
	}

	// ---------- Türen: Armlehne, Türöffner, Fensterschalter ----------
	{
		const ya = Math.min(LR.y - 0.18, fS(sV) - 0.2), xa = weite(sV - 0.15, ya);
		kasten(C.tuer, [0.075, 0.045, 0.6], [xa - 0.03, ya, sV - 0.12], { spiegeln: true, rund: 0.7 });
		kasten(C.blende, [0.05, 0.006, 0.16], [xa - 0.03, ya + 0.024, sV - 0.26], { spiegeln: true });
		kasten(C.chrom, [0.012, 0.022, 0.11], [weite(sV - 0.42, ya + 0.1) - 0.008, ya + 0.1, sV - 0.42], { spiegeln: true });
		kasten(0x0a0a0b, [0.02, 0.1, 0.17], [weite(sV - 0.55, ya - 0.12) - 0.012, ya - 0.12, sV - 0.55], { spiegeln: true }); // Lautsprecher
	}

	// ---------- Innenspiegel und Sonnenblenden ----------
	{
		const sS = M.frontscheibe[1] - 0.13, yD = fO(sS);
		kasten(C.armatur, [0.022, 0.085, 0.022], [0, yD - 0.06, sS + 0.01]);
		kasten(C.armatur, [0.23, 0.066, 0.022], [0.012, yD - 0.115, sS + 0.03], { ry: -0.2, rund: 0.6 });
		kasten(C.spiegel, [0.205, 0.046, 0.004], [0.0145, yD - 0.115, sS + 0.0425], { ry: -0.2 });
		const sB = M.frontscheibe[1] + 0.035, steig = Math.atan((fO(sB + 0.08) - fO(sB - 0.08)) / 0.16);
		for (const x of [fx, -fx]) kasten(C.blendeSonne, [0.4, 0.012, 0.15], [x, fO(sB) - 0.042, sB], { rx: steig, rund: 0.5 });
	}

	// ---------- Lenksäule mit Hebeln (fest), Lenkrad (dreht) ----------
	const nx = [-1, 0, 0], hoch = [0, Math.cos(LR.neig), Math.sin(LR.neig)], zumFahrer = [0, Math.sin(LR.neig), -Math.cos(LR.neig)];
	const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(...nx), new THREE.Vector3(...hoch), new THREE.Vector3(...zumFahrer)).setPosition(LR.x, LR.y, Z(LR.s));
	{
		const saeule = new THREE.CylinderGeometry(0.04, 0.05, 0.3, 8); saeule.rotateX(Math.PI / 2); saeule.translate(0, 0, -0.18); saeule.applyMatrix4(basis);
		S.farbe(C.armatur).geo(saeule);
		for (const v of [-1, 1]) { const hebel = new THREE.BoxGeometry(0.15, 0.014, 0.016); hebel.rotateZ(v * 0.22); hebel.translate(v * 0.115, 0.018, -0.075); hebel.applyMatrix4(basis); S.farbe(C.blende).geo(hebel); }
	}
	const L = new Sammler();
	if (CP) CP.lenkrad(L, LR, W); else {
		const kranz = new THREE.TorusGeometry(LR.r, 0.0165, 8, 30); kranz.scale(1, 1, 1.15);
		L.farbe(C.leder).geo(kranz);
		// Griffmulden bei 10 und 2 Uhr angedeutet (hellere Nähte), Markierung bei 12 Uhr
		const marke = new THREE.TorusGeometry(LR.r, 0.0172, 6, 3, 0.07); marke.rotateZ(Math.PI / 2 - 0.035); marke.scale(1, 1, 1.15); L.farbe(0x9a2018).geo(marke);
		const speiche = (g, ort, rz = 0, farbe = 0x1d1e21) => { const q = polsterGeo(g, 0.8); if (rz) q.rotateZ(rz); q.translate(...ort); L.farbe(farbe).geo(q); };
		speiche([0.125, 0.04, 0.018], [-0.118, -0.006, -0.02], 0.06); speiche([0.125, 0.04, 0.018], [0.118, -0.006, -0.02], -0.06);
		speiche([0.045, 0.125, 0.018], [0, -0.116, -0.02]);
		for (const v of [-1, 1]) speiche([0.05, 0.022, 0.006], [v * 0.105, -0.004, -0.008], -v * 0.06, 0x3a3c41); // Tastenfelder
		speiche([0.03, 0.006, 0.02], [0, -0.165, -0.012], 0, C.zier);   // Zierspange unten
		speiche([0.15, 0.092, 0.05], [0, -0.022, -0.03], 0, 0x202124);   // Prallplatte (16.12.: flacher und tiefer, Instrumente frei)
		if (!(M.marke && zeichneEmblem(M.marke, [0, -0.004, -0.004], [0, 0, 1], { chrom: L, trim: L }, 0.4))) {
			const ringE = new THREE.TorusGeometry(0.02, 0.003, 4, 16); ringE.translate(0, -0.004, -0.003); L.farbe(C.chrom).geo(ringE);
		}
	}
	// Instrumentenbild: Ebene auf der Vorderseite des Armaturenbretts, zum Fahrer geneigt
	// 16.12.: vor die vorderste Stelle des Bretts im ganzen Höhenbereich der Scheibe (vorher steckte die obere Hälfte hinter der Brettkante)
	let sMaxG = -Infinity; for (let k = 0; k <= 8; k++) sMaxG = Math.max(sMaxG, sVorn(yG - 0.064 + k * 0.016, 0));
	const neigG = Math.atan2(0.055, 0.145), sG = sMaxG + 0.008;
	const basisG = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, Math.cos(neigG), Math.sin(neigG)), new THREE.Vector3(0, Math.sin(neigG), -Math.cos(neigG))).setPosition(fx, yG, Z(sG));
	const bildB = CP?.bildB || 0.3, bildGeo = new THREE.PlaneGeometry(bildB, bildB * 216 / 512);
	return { fest: S.fertig(), dreiecke: S.dreiecke + L.dreiecke + 6, lenkrad: L.fertig(), basis, basisG, bildGeo, bildB, yBoden, hy };
}

// Zwei Knochen (Längen a, b) erreichen den Abstand d: Beugung im Zwischengelenk
const beugung = (a, b, d) => Math.PI - Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
const hilfM = new THREE.Matrix4(), hilfV = new THREE.Vector3();

// Innenraum für ein gebautes Auto (modell = Rückgabe von baueKarosserie). o = { vmax: km/h laut Datenblatt, rpmMax, rpmLeer, gaenge }
const radZiele = [0, 1].map(() => ({ p: new THREE.Vector3(), daumen: new THREE.Vector3(), hinten: new THREE.Vector3() }));

export function baueInnenraum(modell, o = {}) {
	const I = modell.intern, M = I.M;
	if (!lager.has(M.name)) lager.set(M.name, berechne(M, I.form));
	const G = lager.get(M.name), LR = I.form.lenkrad;
	if (!material) {
		material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide });
		material.onBeforeCompile = sh => {
			sh.uniforms.uStreu = streu;
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uStreu;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uStreu;');
		};
		material.customProgramCacheKey = () => 'auto-innenraum';
	}
	nadelMat ||= new THREE.MeshBasicMaterial({ color: 0xff4a1f, side: THREE.DoubleSide, toneMapped: false });
	const CP = M.cockpit, vmax = o.vmax || 220, skala = CP?.skala || (vmax > 255 ? 340 : 260), rpmMax = o.rpmMax || 6000, rpmLeer = o.rpmLeer || 850, gaenge = o.gaenge || 6;
	const rpmBis = CP?.rpmBis || Math.ceil(rpmMax / 1000 + 0.6) * 1000;
	const gruppe = new THREE.Group(); gruppe.name = 'innenraum'; gruppe.visible = false;
	const fest = new THREE.Mesh(G.fest, material); fest.name = 'innen_fest'; gruppe.add(fest);
	const lenkAchse = new THREE.Group(); lenkAchse.matrixAutoUpdate = false; lenkAchse.matrix.copy(G.basis); gruppe.add(lenkAchse);
	const lenkrad = new THREE.Mesh(G.lenkrad, material); lenkrad.name = 'lenkrad'; lenkAchse.add(lenkrad);
	const anzeige = new THREE.Group(); anzeige.matrixAutoUpdate = false; anzeige.matrix.copy(G.basisG); gruppe.add(anzeige);
	const bild = new THREE.Mesh(G.bildGeo, new THREE.MeshBasicMaterial({ map: CP ? CP.bild() : instrumentenBild(skala, rpmMax), toneMapped: false })); bild.name = 'instrumente'; anzeige.add(bild);
	const nadelGeo = new THREE.BufferGeometry(), nadelP = new Float32Array(36);
	nadelGeo.setAttribute('position', new THREE.BufferAttribute(nadelP, 3)); nadelGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.2);
	const nadeln = new THREE.Mesh(nadelGeo, nadelMat); nadeln.name = 'nadeln'; anzeige.add(nadeln);
	for (const m of [fest, lenkrad, bild, nadeln]) m.userData.keinSchatten = true;
	const massstab = G.bildB / 512, uhrR = 96 * massstab;
	const setzeNadel = (nr, mx, wert) => { // wert 0 … 1 über 270°
		const w = (225 - 270 * THREE.MathUtils.clamp(wert, 0, 1.02)) * Math.PI / 180, c = Math.cos(w), s = Math.sin(w), l = uhrR * 0.84, h = 0.0028, r = -uhrR * 0.16, z = 0.003;
		const e = [[mx + c * r - s * h, s * r + c * h], [mx + c * r + s * h, s * r - c * h], [mx + c * l + s * h * 0.35, s * l - c * h * 0.35], [mx + c * l - s * h * 0.35, s * l + c * h * 0.35]];
		const my = (108 - 110) * massstab; let q = nr * 18;
		for (const i of [0, 1, 2, 0, 2, 3]) { nadelP[q++] = e[i][0]; nadelP[q++] = e[i][1] + my; nadelP[q++] = z; }
	};
	const mxRpm = (130 - 256) * massstab, mxTacho = (382 - 256) * massstab;
	let winkel = 0, rpm = rpmLeer, gang = 0, zuletzt = -1e9, an = false, trimVoll = null, trimOhne = null;
	setzeNadel(0, mxRpm, rpm / rpmBis); setzeNadel(1, mxTacho, 0);
	// Anteile der Höchstgeschwindigkeit je Gang (wie der Motorton, ton_fahrzeug.js – hier nur für die Nadel)
	const stufen = CP?.stufen || (gaenge >= 7 ? [0.14, 0.24, 0.36, 0.5, 0.66, 0.84, 1.18] : [0.16, 0.28, 0.43, 0.6, 0.8, 1.18]);

	const innen = {
		gruppe, dreiecke: G.dreiecke,
		get sichtbar() { return an; },
		schalte(ein) {
			if (an === ein) return; an = ein; gruppe.visible = ein;
			// Einfachen Innenraum des Nahmodells ausblenden: gleiches Gitter, nur kürzerer Zeichenbereich (keine Kopie der Daten)
			const trim = I.aufbau.trim;
			if (trim) {
				if (!trimVoll) {
					trimVoll = trim.geometry; const n = trimVoll.userData.ohneInnen;
					if (n) { trimOhne = new THREE.BufferGeometry(); for (const k in trimVoll.attributes) trimOhne.setAttribute(k, trimVoll.attributes[k]); trimOhne.boundingSphere = trimVoll.boundingSphere; trimOhne.setDrawRange(0, n); }
				}
				if (trimOhne) trim.geometry = ein ? trimOhne : trimVoll;
			}
		},
		// Einmal pro Bild, solange der eigene Spieler in der Ego-Sicht in diesem Auto sitzt. figur = eigene Figur, platz = Sitz (0 = Fahrer)
		pflege(auto, dt, figur, platz) {
			zuletzt = performance.now();
			innen.schalte(true);
			streu.value = 0.02 + 0.2 * szeneHell();
			gruppe.position.y = I.aufbau.lack ? I.aufbau.lack.position.y : 0; // Tieferlegung (Tuning)
			// Lenkrad folgt dem Lenkeinschlag (links = gegen den Uhrzeigersinn, vom Fahrer gesehen)
			winkel += ((auto.lenkung || 0) * UEBERSETZUNG - winkel) * Math.min(1, dt * 16);
			lenkrad.rotation.z = winkel;
			// Nadeln: Tacho nach Tempo, Drehzahl aus Tempo und Gang (mit etwas Trägheit)
			const v = Math.abs(auto.fahrt ?? auto.tempo ?? 0) * 3.6, gas = auto.fahrer ? (auto.gasTon || 0) : 0;
			const grenze = 0.5 + 0.38 * gas; let g = 0;
			while (g < stufen.length - 1 && v > vmax * stufen[g] * grenze) g++;
			if (g > gang || v < vmax * stufen[Math.max(0, gang - 1)] * grenze * 0.85) gang = g;
			const imGang = rpmLeer + (rpmMax - rpmLeer) * Math.min(1.03, v / (vmax * stufen[gang]));
			const ziel = Math.max(imGang, rpmLeer + gas * rpmMax * 0.5 * Math.max(0, 1 - v / 22));
			if (auto.drehzahl) rpm += (auto.drehzahl - rpm) * (1 - Math.exp(-dt * 18)); // Auto mit gerechnetem Getriebe (challenger.js): echte Drehzahl
			else rpm += (ziel - rpm) * (1 - Math.exp(-dt * (ziel > rpm ? 8 : 4)));
			setzeNadel(0, mxRpm, rpm / rpmBis); setzeNadel(1, mxTacho, v / skala);
			nadelGeo.attributes.position.needsUpdate = true;
			if (figur && figur.gruppe.parent === auto.gruppe) innen.haltung(auto, figur, platz);
		},
		// Beine angewinkelt im Fußraum (eigene Figur und alle Mitfahrer, sonst fehlen sie neben einem)
		beine(figur, platz) {
			const ge = figur.gelenke, k = figur.groesse / 1.8; if (!ge) return;
			const vorn = platz < 2, weit = vorn ? 0.78 : 0.42, tief = Math.min(-0.02, G.yBoden + 0.07 - G.hy);
			const d = Math.min(Math.hypot(weit, tief) / k, BEIN[0] + BEIN[1] - 0.004), psi = Math.atan2(weit, -tief);
			const A = Math.acos(THREE.MathUtils.clamp((BEIN[0] ** 2 + d * d - BEIN[1] ** 2) / (2 * BEIN[0] * d), -1, 1));
			for (const b of ge.beine || []) { b.huefte.visible = true; b.huefte.rotation.x = -(psi + A); b.knie.rotation.x = beugung(BEIN[0], BEIN[1], d); b.fuss.rotation.x = 0.3; }
		},
		// Haltung der eigenen Figur: Beine angewinkelt im Fußraum, am Steuer die Hände am Lenkradkranz (bei 9 und 3 Uhr, drehen mit)
		haltung(auto, figur, platz) {
			const ge = figur.gelenke; if (!ge) return; innen.beine(figur, platz);
			if (platz !== 0) return;
			if (figur.greifeRad) { // neue Figur (figur.js): Fäuste umgreifen den Kranz bei 9 und 3 Uhr, Daumen oben, drehen mit
				const w = THREE.MathUtils.clamp(winkel, -1.15, 1.15), r = LR.r, g = figur.gruppe; // Hände höchstens 65° mit, sonst kreuzen die Arme vor dem Gesicht
				g.updateMatrix(); hilfM.copy(g.matrix).invert();
				figur.greifeRad([1, -1].map((seite, i) => {
					const z = radZiele[i];
					z.p.set(-seite * r * Math.cos(w), -seite * r * Math.sin(w), 0).applyMatrix4(G.basis); z.p.y += gruppe.position.y; z.p.applyMatrix4(hilfM);
					z.daumen.set(-Math.sin(w), Math.cos(w), 0).transformDirection(G.basis).transformDirection(hilfM);
					z.hinten.set(0, -0.12, 1).transformDirection(G.basis).transformDirection(hilfM);
					return z;
				}));
				return;
			}
			for (const a of ge.arme || []) {
				const sch = a.schulter, eltern = sch.parent; if (!eltern) continue;
				// Ziel am Kranz in Fahrzeug-Koordinaten …
				const w = winkel, r = LR.r;
				hilfV.set(-a.seite * r * 0.9 * Math.cos(w), -a.seite * r * 0.9 * Math.sin(w), 0.05).applyMatrix4(G.basis); hilfV.y += gruppe.position.y;
				// … in das Koordinatensystem der Schulter umrechnen
				hilfM.identity(); const kette = [];
				for (let q = eltern; q && q !== auto.gruppe; q = q.parent) { q.updateMatrix(); kette.push(q); }
				for (let i = kette.length - 1; i >= 0; i--) hilfM.multiply(kette[i].matrix);
				hilfV.applyMatrix4(hilfM.invert()).sub(sch.position);
				const lang = hilfV.length(), dd = Math.min(lang, ARM[0] + ARM[1] - 0.004); if (lang > 1e-6) hilfV.multiplyScalar(dd / lang);
				const beta = beugung(ARM[0], ARM[1], dd), y0 = -(ARM[0] + ARM[1] * Math.cos(beta)), z0 = ARM[1] * Math.sin(beta);
				const gamma = Math.asin(THREE.MathUtils.clamp(hilfV.x / -y0, -1, 1));
				const alpha = Math.atan2(hilfV.z, hilfV.y) - Math.atan2(z0, y0 * Math.cos(gamma));
				sch.rotation.set(alpha, 0, gamma); a.ellbogen.rotation.x = -beta;
			}
		},
		raeume() { innen.schalte(false); gruppe.removeFromParent(); nadelGeo.dispose(); bild.material.dispose(); trimOhne?.dispose(); },
	};
	// Wird die Ego-Sicht verlassen (kein pflege() mehr), blendet sich der Innenraum beim nächsten Zeichnen selbst wieder aus.
	fest.onBeforeRender = () => { if (an && performance.now() - zuletzt > 250) innen.schalte(false); };
	modell.gruppe.add(gruppe);
	return innen;
}
