// Fahrbahn-Freihaltung für Kollisionskästen (31.12.2026, Abnahme: Kollisionskästen von Orts-Modulen und Sonderbauten lagen auf Straßen: Wernigerode 3365/13363–3376/13412,
// Westerntor, Schloss; Bahnhof Bad Harzburg, Rathaus Hornburg, Total Ilsenburg, Jugendherberge, Parkhaus Altstadt, Musik-Internat).
// Zentral statt je Modul: Kollisionsraster der Module (hoefe/bau.js Sperren.pruefe) und Sonderbau-/Sitz-Einträge der Kacheln (welt_amt.js blockiert) fragen offen(x, z):
// Liegt der Prüfpunkt im Fahrstreifen einer befahrbaren Straße (Abstand zur Achse ≤ halbe Breite − 0,6 m, Straße ≥ 3,4 m breit, keine Grundstückszufahrt, keine Brücke/Tunnel-Röhre),
// zählt ein Haus-/Sonderbau-Kasten dort nicht als Hindernis: der Teil des Kastens auf der Fahrbahn ist praktisch weggeschnitten, Stücke neben der Fahrbahn bleiben fest.
// Steht ein gezeichnetes Gebäude wirklich auf der Straße, steht es auf der Liste des Berichts (Koordinaten), nicht hier.
const K = 250, FAHR = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'trunk']);
const nr = (i, j) => (i + 512) * 1024 + (j + 512);
export const FAHRBAHN = {
	w: null, // die Welt (setzt Tunnel beim Anlegen)
	offen(x, z) {
		const w = this.w; if (!w?.kacheln) return false;
		const ci = Math.floor(x / K), cj = Math.floor(z / K);
		for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
			const t = w.kacheln.get(nr(ci + a, cj + b)); if (!t?.wege) continue;
			for (const s of t.wege) {
				if (!FAHR.has(s.k) || s.b < 3.0 || s.zu || s.br || !s.p) continue; // Durchfahrten (tun) zählen mit: Tunnel-Röhren sind aus den Kacheln entfernt (welt_tunnel.js)
				const hb = s.b / 2 - 0.6, p = s.p;
				for (let i = 0; i < p.length - 2; i += 2) {
					const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az;
					if (x < Math.min(ax, ax + dx) - hb || x > Math.max(ax, ax + dx) + hb || z < Math.min(az, az + dz) - hb || z > Math.max(az, az + dz) + hb) continue;
					const f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
					if (Math.hypot(x - ax - dx * f, z - az - dz * f) <= hb) return true;
				}
			}
		}
		return false;
	},
};
