// Schuppen, Garagen, Container und kleine Hallen, die nur das Höhenmodell kennt (daten/details, Art „schuppen“), mit Gesicht statt glatter Kästen (31.12.2026).
// Umriss, Höhe und Dachfarbe sind gemessen; Bauart, Wandfarbe, Tore und Fenster sind geschätzt (nach Größe und fester Streuung aus der Lage, deshalb bei allen Mitspielern gleich).
// Alles Flächen mit Punktfarbe im Gitter der Kachel, kein eigener Zeichenaufruf. fein = false (niedrige Stufen): ohne Brettfugen und Blechrippen, Tore/Türen/Fenster bleiben.
const GRAD = Math.PI / 180;
const HOLZ = ['#7b5c40', '#8a6a49', '#6b523d', '#947552', '#5d4a39', '#80705c', '#6f3f30', '#51614f'], PUTZ = ['#d6cebd', '#cbc2b0', '#c5beb0', '#b9ae9c', '#dcd6c9', '#c9bca2'], BLECH = ['#9aa2a6', '#87929a', '#b4b8b6', '#6f8290', '#8c9b8a', '#c6c6bf'];
const KISTE = ['#2f5673', '#7a3b2c', '#4c6a4e', '#8b8f90', '#a5642c', '#37474f'], TOR = ['#e4e3dd', '#cfd1cf', '#8c9196', '#6e4f38', '#7d8a86', '#d9d2c2'];
const GLAS = '#3a4a57', RAHMEN = '#ecebe5';
const streu = (x, z, n) => { const s = Math.sin(x * 12.9898 + z * 78.233 + n * 37.719) * 43758.5453; return s - Math.floor(s); };
const dunkler = (f, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(f.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');

// S = Sammler, kasten = Kastenbauer aus welt_details.js, o = Eintrag, w = Welt, wege = Punktlisten der Straßen dieser Kachel. Gibt den Grundriss (Kollision) zurück.
export function bauSchuppen(S, kasten, o, w, wege, fein) {
	const fuss = w.hoehe(o.x, o.z), tief = fuss - 0.6, y1 = fuss + o.hw, a = o.dr * GRAD, ex = Math.cos(a), ez = -Math.sin(a), qx = Math.sin(a), qz = Math.cos(a), hl = o.l / 2, hb = o.b / 2;
	const r = n => streu(o.x, o.z, n), aus = (L, n) => L[Math.floor(r(n) * L.length) % L.length], lang = Math.max(o.l, o.b), kurz = Math.min(o.l, o.b), fl = o.l * o.b, flach = !(o.hf > 0.2);
	let art = 'putz';
	if (flach && lang > 5.4 && lang < 13 && kurz > 2 && kurz < 3.2 && o.hw > 2.1 && o.hw < 3.3) art = 'kiste';
	else if (o.hw >= 3.4 && fl >= 60 || fl > 220) art = 'halle';
	else if (kurz >= 4.4 && kurz < 8 && o.hw < 3.5 && (lang > 8.5 || r(1) < 0.45)) art = 'garage';
	else if (fl < 28 ? r(1) < 0.85 : r(1) < 0.4) art = 'holz';
	const wand = art === 'kiste' ? aus(KISTE, 2) : art === 'halle' ? aus(BLECH, 2) : art === 'holz' ? aus(HOLZ, 2) : aus(PUTZ, 2);
	const ring = kasten(S, o.x, o.z, tief, y1, o.l, o.b, o.dr, wand, art === 'kiste' ? dunkler(wand, 0.9) : o.fd, o.hf, o.b > 5 ? 0.3 : 0.15);
	// Seiten: 0/1 = Längsseiten (+q/−q), 2/3 = Stirnseiten (+e/−e); u läuft längs der Seite, 0 = Mitte
	const halb = s => (s < 2 ? hl : hb), ort = (s, u, vor) => { const v = s % 2 ? -1 : 1; return s < 2 ? [o.x + ex * u + qx * v * (hb + vor), o.z + ez * u + qz * v * (hb + vor)] : [o.x + ex * v * (hl + vor) + qx * u, o.z + ez * v * (hl + vor) + qz * u]; };
	const nach = s => { const v = s % 2 ? -1 : 1; return s < 2 ? [qx * v, 0, qz * v] : [ex * v, 0, ez * v]; };
	const an = (s, u0, u1, ya, yb, farbe, vor = 0.02) => { if (yb <= ya) return; const [ax, az] = ort(s, u0, vor), [bx, bz] = ort(s, u1, vor); S.viereck([ax, ya, az], [bx, ya, bz], [bx, yb, bz], [ax, yb, az], farbe, nach(s)); };
	const unten = (s, u) => { const [x, z] = ort(s, u, 0.4); return Math.max(tief, Math.min(y1 - 1.2, w.hoehe(x, z))); };     // Boden vor der Öffnung
	// Vorderseite = Seite, deren Mitte der nächsten Straße am nächsten liegt; Garagen und Hallen öffnen sich zur langen Seite, Container zur kurzen
	const wahl = (art === 'kiste' ? o.l > o.b : art !== 'holz' && o.l < o.b) ? [2, 3] : [0, 1]; let front = wahl[r(3) < 0.5 ? 0 : 1], best = Infinity;
	for (const s of wahl) { const [x, z] = ort(s, 0, 1); for (const p of wege) for (let i = 0; i < p.length; i += 2) { const d = (p[i] - x) ** 2 + (p[i + 1] - z) ** 2; if (d < best) { best = d; front = s; } } }
	const fenster = (s, u, y, b, h) => { an(s, u - b / 2 - 0.07, u + b / 2 + 0.07, y - 0.07, y + h + 0.07, RAHMEN, 0.03); an(s, u - b / 2, u + b / 2, y, y + h, GLAS, 0.045); if (b > 0.7) an(s, u - 0.025, u + 0.025, y, y + h, RAHMEN, 0.055); };
	const tuer = (s, u, b, h, farbe) => { const y = unten(s, u), yb = Math.min(y + h, y1 - 0.08); an(s, u - b / 2 - 0.08, u + b / 2 + 0.08, y - 0.3, yb + 0.08, dunkler(farbe, 0.65), 0.03); an(s, u - b / 2, u + b / 2, y - 0.3, yb, farbe, 0.045); an(s, u + b / 2 - 0.16, u + b / 2 - 0.08, y + 0.95, y + 1.05, '#2b2c2d', 0.06); };
	const tor = (s, u, b, h, farbe) => { const y = unten(s, u), yb = Math.min(y + h, y1 - 0.15); an(s, u - b / 2 - 0.1, u + b / 2 + 0.1, y - 0.3, yb + 0.1, dunkler(farbe, 0.6), 0.03); an(s, u - b / 2, u + b / 2, y - 0.3, yb, farbe, 0.045); for (let k = 1; k < 5; k++) an(s, u - b / 2, u + b / 2, y + (yb - y) * k / 5 - 0.012, y + (yb - y) * k / 5 + 0.012, dunkler(farbe, 0.72), 0.055); };
	const fugen = (weite, breite, farbe) => { if (!fein) return; for (let s = 0; s < 4; s++) { const h = halb(s), n = Math.min(90, Math.round(2 * h / weite)); for (let k = 1; k < n; k++) { const u = -h + 2 * h * k / n; an(s, u - breite / 2, u + breite / 2, tief, y1, farbe, 0.012); } } };
	const sockel = (h, farbe) => { for (let s = 0; s < 4; s++) an(s, -halb(s) - 0.02, halb(s) + 0.02, tief, fuss + h, farbe, 0.02); };
	const blende = farbe => { if (flach) for (let s = 0; s < 4; s++) an(s, -halb(s) - 0.05, halb(s) + 0.05, y1 - 0.18, y1 + 0.06, farbe, 0.05); };
	const H = halb(front), hinten = front ^ 1, quer = front < 2 ? 2 : 0;
	if (art === 'kiste') {
		fugen(0.32, 0.12, dunkler(wand, 0.78)); an(front, -H + 0.06, -0.02, fuss + 0.12, y1 - 0.12, dunkler(wand, 1.08), 0.03); an(front, 0.02, H - 0.06, fuss + 0.12, y1 - 0.12, dunkler(wand, 1.08), 0.03);
		for (const u of [-0.7, -0.35, 0.35, 0.7]) an(front, u * H - 0.03, u * H + 0.03, fuss + 0.1, y1 - 0.1, '#b9bcbc', 0.06);
	} else if (art === 'holz') {
		fugen(0.24, 0.022, dunkler(wand, 0.6)); for (let s = 0; s < 4; s++) for (const v of [-1, 1]) an(s, v * halb(s) - 0.07, v * halb(s) + 0.07, tief, y1, dunkler(wand, 0.8), 0.025);
		const u = (r(4) - 0.5) * Math.max(0, 2 * H - 1.8), doppelt = fl > 24 && H > 1.6; tuer(front, u, doppelt ? 1.9 : 0.9, 1.95, dunkler(wand, 1.18)); if (doppelt) an(front, u - 0.015, u + 0.015, unten(front, u), Math.min(unten(front, u) + 1.95, y1 - 0.08), dunkler(wand, 0.6), 0.06);
		if (halb(quer) > 0.9 && o.hw > 1.9) fenster(quer + (r(5) < 0.5 ? 1 : 0), 0, fuss + 1.1, 0.7, 0.55);
	} else if (art === 'garage') {
		sockel(0.3, dunkler(wand, 0.72)); blende(dunkler(wand, 0.6)); const n = Math.max(1, Math.floor(2 * H / 2.95)), f = aus(TOR, 6), bunt = r(7) < 0.4;
		for (let k = 0; k < n; k++) tor(front, -H + 2 * H * (k + 0.5) / n, Math.min(2.45, 2 * H / n - 0.35), 2.1, bunt ? TOR[Math.floor(streu(o.x + k, o.z, 8) * TOR.length)] : f);
		if (fein && n > 1) for (let k = 1; k < n; k++) { const u = -H + 2 * H * k / n; an(front, u - 0.015, u + 0.015, fuss, y1, dunkler(wand, 0.75), 0.025); }
	} else if (art === 'halle') {
		fugen(0.5, 0.06, dunkler(wand, 0.86)); sockel(0.45, '#a3a19a'); blende(dunkler(wand, 0.62));
		const th = Math.min(4, o.hw - 0.7), tb = Math.min(4, 2 * H - 1.6), n = Math.max(1, Math.min(6, Math.floor(2 * H / 11))), f = aus(TOR, 6);
		if (tb > 1.8) for (let k = 0; k < n; k++) tor(front, -H + 2 * H * (k + 0.5) / n, tb, th, f);
		if (H > 4) tuer(front, H - 1.2, 0.95, 2.05, '#6d747a');
		for (const s of [hinten, quer, quer + 1]) { const h = halb(s), m = Math.min(14, Math.floor(2 * h / 3.4)); if (o.hw > 3) for (let k = 0; k < m; k++) fenster(s, -h + 2 * h * (k + 0.5) / m, y1 - 1.5, 1.8, 0.8); }
		for (const v of [-1, 1]) for (const s of [front, hinten]) an(s, v * (halb(s) - 0.35) - 0.05, v * (halb(s) - 0.35) + 0.05, fuss, y1, '#8d9396', 0.09);
	} else {
		sockel(0.35, dunkler(wand, 0.7)); blende(dunkler(wand, 0.6)); const u = (r(4) - 0.5) * Math.max(0, 2 * H - 2.4); tuer(front, u, 0.95, 2.0, aus(['#6b4c36', '#8c9196', '#e0ddd4', '#4e5f52'], 6));
		for (const s of [front, hinten, quer]) { const h = halb(s), m = Math.min(5, Math.floor(2 * h / 2.6)); for (let k = 0; k < m; k++) { const v = -h + 2 * h * (k + 0.5) / m; if (s === front && Math.abs(v - u) < 1.25) continue; fenster(s, v, fuss + Math.max(0.7, Math.min(1.05, o.hw - 1.3)), 0.9, Math.min(0.9, o.hw - 1.25)); } }
	}
	return ring;
}
