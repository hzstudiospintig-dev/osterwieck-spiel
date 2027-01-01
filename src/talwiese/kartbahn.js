// HZ Untergrund: Kartbahn in der Nordhalle (lokale Hallen-Koordinaten, Boden y = 0). Nur Rechnen, kein three.js:
// Mittellinie als geschlossene Kurve durch feste Punkte, daraus Ränder, Banden (Strecken für die Fahrzeug-Kollision),
// Start/Ziel-Linie und Rundenzähler. halle.js zeichnet die Bahn, fahrzeuge_unten.js fährt und stoppt die Zeit.
export const KARTHALLE = { x0: -60, z0: 56, x1: 60, z1: 140, decke: 11 };
export const HALB = 3.6;          // halbe Fahrbahnbreite
const BANDE = HALB + 0.35;        // Abstand der Banden von der Mittellinie
// Fahrtrichtung: Startgerade nach +x, dann links herum (von oben gesehen gegen den Uhrzeigersinn)
const PUNKTE = [[-32, 72], [-4, 71.6], [30, 72], [46, 75.5], [53, 87], [47, 99], [31, 104], [16, 98], [7, 88], [-5, 85], [-15, 93], [-13, 106], [0, 114], [20, 116], [38, 114.5], [50, 116.5], [54.5, 124.5], [49, 131.5], [34, 133], [-30, 133], [-47, 128.5], [-54, 112], [-54, 92], [-50.5, 80.5], [-43, 73.6]];
const JE = 11;                    // Stützstellen je Abschnitt
// Boxengasse: Lücke in der äußeren Bande an der Startgeraden (vom Fahrerlager her)
// 15.12.2026 (Nachbesserung): Die Lücke lag bei x −37…−27, die Karts und Golfkarts stehen aber bei x −24…−8 und fuhren geradeaus gegen die Bande (hingen bei z ≈ 66,5 fest).
// Jetzt ist die Bande vor dem ganzen Fahrerlager offen (x −38…−6): jedes Fahrzeug fährt aus der Boxengasse direkt auf die Bahn.
const LUECKE = [-38, 66, -6, 70];

function kurve(p0, p1, p2, p3, t) { // Catmull-Rom
	const t2 = t * t, t3 = t2 * t;
	return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function baue() {
	const n = PUNKTE.length, mitte = [];
	for (let i = 0; i < n; i++) {
		const a = PUNKTE[(i + n - 1) % n], b = PUNKTE[i], c = PUNKTE[(i + 1) % n], d = PUNKTE[(i + 2) % n];
		for (let k = 0; k < JE; k++) mitte.push([kurve(a[0], b[0], c[0], d[0], k / JE), kurve(a[1], b[1], c[1], d[1], k / JE)]);
	}
	const N = mitte.length, quer = [], links = [], rechts = [], bLinks = [], bRechts = [], kruemmung = [];
	for (let i = 0; i < N; i++) {
		const a = mitte[(i + N - 1) % N], b = mitte[(i + 1) % N], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
		const q = [-dz / l, dx / l]; quer.push(q); // zeigt nach rechts der Fahrtrichtung … (dx, dz) um 90° gedreht
		const m = mitte[i];
		links.push([m[0] - q[0] * HALB, m[1] - q[1] * HALB]); rechts.push([m[0] + q[0] * HALB, m[1] + q[1] * HALB]);
		bLinks.push([m[0] - q[0] * BANDE, m[1] - q[1] * BANDE]); bRechts.push([m[0] + q[0] * BANDE, m[1] + q[1] * BANDE]);
	}
	for (let i = 0; i < N; i++) { // Richtungsänderung je Meter (Vorzeichen: + = Kurve zur q-Seite)
		const a = mitte[(i + N - 1) % N], m = mitte[i], b = mitte[(i + 1) % N];
		const w = Math.atan2((m[0] - a[0]) * (b[1] - m[1]) - (m[1] - a[1]) * (b[0] - m[0]), (m[0] - a[0]) * (b[0] - m[0]) + (m[1] - a[1]) * (b[1] - m[1]));
		kruemmung.push(w / (Math.hypot(b[0] - m[0], b[1] - m[1]) || 1));
	}
	// Banden als Strecken [ax, az, bx, bz]; die Lücke der Boxengasse bleibt offen
	const banden = [];
	for (const B of [bLinks, bRechts]) for (let i = 0; i < N; i++) {
		const a = B[i], b = B[(i + 1) % N], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
		if (mx > LUECKE[0] && mx < LUECKE[2] && mz > LUECKE[1] && mz < LUECKE[3]) continue;
		banden.push([a[0], a[1], b[0], b[1]]);
	}
	// Start/Ziel: Stützstelle auf der Startgeraden bei x ≈ −2 (15.12.: war −18; die Startbrücke stand mit ihren Pfosten genau vor den Karts aus dem Fahrerlager)
	let start = 0, best = 1e9;
	for (let i = 0; i < N; i++) { const d = Math.hypot(mitte[i][0] + 2, mitte[i][1] - 72); if (d < best) { best = d; start = i; } }
	let laenge = 0; for (let i = 0; i < N; i++) { const a = mitte[i], b = mitte[(i + 1) % N]; laenge += Math.hypot(b[0] - a[0], b[1] - a[1]); }
	return { mitte, quer, links, rechts, bLinks, bRechts, kruemmung, banden, start, N, laenge, luecke: LUECKE };
}
export const STRECKE = baue();

// nächste Stützstelle zur Lage (x, z): { i, abstand }
export function naechste(x, z) {
	const M = STRECKE.mitte; let i = 0, best = 1e18;
	for (let k = 0; k < M.length; k++) { const d = (M[k][0] - x) ** 2 + (M[k][1] - z) ** 2; if (d < best) { best = d; i = k; } }
	return { i, abstand: Math.sqrt(best) };
}

// Kreis (x, z, r) gegen die Banden: null = frei, sonst { nx, nz, tiefe } (Normale von der Bande weg zum Kreis)
export function bandeTrifft(x, z, r) {
	if (z < KARTHALLE.z0 + 6 || z > KARTHALLE.z1) return null;
	let aus = null;
	for (const b of STRECKE.banden) {
		const dx = b[2] - b[0], dz = b[3] - b[1], t = Math.max(0, Math.min(1, ((x - b[0]) * dx + (z - b[1]) * dz) / (dx * dx + dz * dz || 1)));
		const px = x - b[0] - dx * t, pz = z - b[1] - dz * t, d = Math.hypot(px, pz);
		if (d < r + 0.18 && (!aus || r + 0.18 - d > aus.tiefe)) aus = { nx: px / (d || 1), nz: pz / (d || 1), tiefe: r + 0.18 - d };
	}
	return aus;
}

// Rundenzähler für ein Kart: jedes Bild rufen. Rückgabe: null oder { runde: Sekunden } wenn gerade eine Runde fertig wurde.
export class Rundenuhr {
	constructor() { this.zuruecksetzen(); }
	zuruecksetzen() { this.laeuft = false; this.zeit = 0; this.tor = 0; this.alt = -1; this.letzte = 0; }
	schritt(x, z, dt) {
		const S = STRECKE, n = naechste(x, z);
		if (n.abstand > HALB + 1.2) { this.alt = -1; if (this.laeuft) this.zeit += dt; return null; }
		const rel = (n.i - S.start + S.N) % S.N, alt = this.alt; this.alt = rel;
		if (this.laeuft) this.zeit += dt;
		// drei Zwischentore in Reihenfolge, damit Abkürzen und Rückwärtsfahren nicht zählen
		const viertel = Math.floor(rel / (S.N / 4));
		if (this.laeuft && viertel === this.tor + 1 && rel - S.N / 4 * viertel < S.N / 8) this.tor = viertel;
		if (alt < 0) return null;
		const ueberLinie = alt > S.N * 0.85 && rel < S.N * 0.15;
		if (!ueberLinie) return null;
		if (this.laeuft && this.tor >= 3) { const runde = this.zeit; this.letzte = runde; this.zeit = 0; this.tor = 0; return { runde }; }
		this.laeuft = true; this.zeit = 0; this.tor = 0;
		return { start: true };
	}
}
export const zeitText = s => Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60).toFixed(2);
