// Brockenbahn (31.12.2026): Streckendaten und Pose auf der Linie. Gemeinsame Anlaufstelle für Strecke, Zug, Fahrplan, Ton und Gipfelbahnhof
// (brocken_bahn.js fragt hier die Höhenlinie ab, damit Gleis und Zug im Bahnhof dieselbe Höhe haben).
// Daten: daten/brockenbahn.json (werkzeug/brockenbahn_erzeuge.py). s = Bogenlänge in Metern ab Streckenanfang (Kartenrand), Anstieg = wachsendes s.
export const BB = { d: null, n: 0, ds: 2, X: null, Z: null, Y: null, K: null, laenge: 0, bereit: false };

export function setzeDaten(d) {
	BB.d = d; BB.n = d.n; BB.ds = d.ds; BB.X = Float32Array.from(d.x); BB.Z = Float32Array.from(d.z); BB.Y = Float32Array.from(d.y); BB.K = Float32Array.from(d.kruemmung); BB.laenge = d.laenge; BB.bereit = true;
	// Richtung je Stützpunkt (zentrale Differenz), für gleichmäßigen Kurvenverlauf bei der Zwischenwertbildung
	const n = BB.n; BB.TX = new Float32Array(n); BB.TZ = new Float32Array(n);
	for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = BB.X[b] - BB.X[a], dz = BB.Z[b] - BB.Z[a], l = Math.hypot(dx, dz) || 1; BB.TX[i] = dx / l; BB.TZ[i] = dz / l; }
}
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;
// Pose bei Bogenlänge s: Lage, Höhe der Gleisachse (Schotteroberkante), Blickrichtung (tx, tz), Steigung (dy/dl), Krümmung (1/m, + = Rechtskurve von oben gesehen mit z nach unten)
export function pose(s, o = {}) {
	const f = klemme(s / BB.ds, 0, BB.n - 1.0001), i = Math.floor(f), t = f - i, j = i + 1;
	o.x = BB.X[i] + (BB.X[j] - BB.X[i]) * t; o.z = BB.Z[i] + (BB.Z[j] - BB.Z[i]) * t; o.y = BB.Y[i] + (BB.Y[j] - BB.Y[i]) * t;
	let tx = BB.TX[i] + (BB.TX[j] - BB.TX[i]) * t, tz = BB.TZ[i] + (BB.TZ[j] - BB.TZ[i]) * t; const l = Math.hypot(tx, tz) || 1; o.tx = tx / l; o.tz = tz / l;
	o.steig = (BB.Y[j] - BB.Y[i]) / BB.ds; o.kr = BB.K[i] + (BB.K[j] - BB.K[i]) * t; o.s = s;
	return o;
}
// Nächster Streckenpunkt zu (x, z): { s, abstand, quer } (quer > 0 = links der Fahrtrichtung bei s wachsend, wie Sam.band: x − tz·q, z + tx·q)
export function naechster(x, z, von = 0, bis = BB.laenge) {
	let best = 1e18, bi = 0; const a = Math.max(0, Math.floor(von / BB.ds)), b = Math.min(BB.n - 1, Math.ceil(bis / BB.ds));
	for (let i = a; i <= b; i++) { const d = (BB.X[i] - x) ** 2 + (BB.Z[i] - z) ** 2; if (d < best) { best = d; bi = i; } }
	// Feinsuche zwischen den Nachbarn
	let s = bi * BB.ds, bs = s, bd = best;
	for (const w of [-1, -0.5, 0.5, 1]) { const ss = klemme(s + w * BB.ds, 0, BB.laenge), p = pose(ss), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bs = ss; } }
	const p = pose(bs); return { s: bs, abstand: Math.sqrt(bd), quer: -(x - p.x) * p.tz + (z - p.z) * p.tx, p };
}
