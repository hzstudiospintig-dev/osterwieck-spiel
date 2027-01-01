// Wandkontakt für Auto und Motorrad (Wunsch 12.12.2026): an Hauswänden, Mauern und Bäumen nicht mehr abrupt zurückfedern, sondern schleifen.
// Die Wand-Normale wird durch Abtasten rund um die Kontaktstelle geschätzt (Hausgrundrisse haben beliebige Richtungen).
// Aufprallwinkel k = Anteil der Geschwindigkeit senkrecht auf die Wand (0 = streifen, 1 = frontal):
//   - der Anteil in die Wand hinein fällt weg, der Anteil entlang der Wand bleibt (mit Reibung, die mit k wächst),
//   - erst bei steilem Aufprall (k groß) gibt es einen kleinen Rückprall.
// Rückgabe null = keine Normale gefunden (ganz eingeklemmt) → der Aufrufer nimmt den alten Stoß.

// Normale (zeigt von der Wand weg) an (px, pz): fest(x, z) = steht dort etwas Festes?
export function wandNormale(fest, px, pz, ring = 1.15) {
	let sx = 0, sz = 0, n = 0;
	for (let k = 0; k < 32; k++) {
		const a = k * Math.PI / 16, ox = Math.cos(a), oz = Math.sin(a);
		if (fest(px + ox * ring, pz + oz * ring)) { sx += ox; sz += oz; n++; }
	}
	const l = Math.hypot(sx, sz);
	if (!n || n === 32 || l < 1e-4) return null;
	return [-sx / l, -sz / l];
}

// o = { dt, px, pz (alte Lage), nx, nz (gewünschte Lage), psi (neue Richtung), psiAlt, u, v (längs/quer in m/s),
//       kontakt: [x, z], fest(x, z), trifft(x, z, psi) → steht das Fahrzeug dort an der Wand? }
export function gleite(o) {
	const n = wandNormale(o.fest, o.kontakt[0], o.kontakt[1]);
	if (!n) return null;
	const s = Math.sin(o.psi), c = Math.cos(o.psi);
	let wx = s * o.u + c * o.v, wz = c * o.u - s * o.v;            // Geschwindigkeit in Weltrichtung
	const tempo = Math.hypot(wx, wz), vn = wx * n[0] + wz * n[1];
	const k = tempo > 0.01 ? Math.max(0, -vn) / tempo : 0;           // 0 streifen … 1 frontal
	if (vn < 0) { wx -= n[0] * vn; wz -= n[1] * vn; }                // Anteil in die Wand hinein weg
	const rest = Math.max(0, 1 - 0.25 * k - 0.45 * k ** 4) * (1 - 0.5 * (o.dt || 0.016)); // Reibung nach Winkel (10° ≈ 4 %, 30° ≈ 15 %, 45° ≈ 29 %, 60° ≈ 47 %) + leichtes Schleifen je Sekunde
	wx *= rest; wz *= rest;
	// flach: das Fahrzeug richtet sich an der Wand aus (sonst drückt es jedes Bild wieder hinein); steil: keine Ausrichtung
	let psiNeu = o.psi;
	const tl = Math.hypot(wx, wz), ausr = k < 0.75 ? 1 : Math.max(0, (0.95 - k) / 0.2);
	if (tl > 0.5 && ausr > 0) {
		const vorw = o.u >= 0 ? 1 : -1, psiT = Math.atan2(wx * vorw, wz * vorw);
		let d = psiT - o.psi; d = Math.atan2(Math.sin(d), Math.cos(d));
		if (Math.abs(d) < 1.2) psiNeu = o.psi + d * ausr;
	}
	if (vn < 0 && k > 0.55) { const prall = -vn * 0.22 * (k - 0.55) / 0.45; wx += n[0] * prall; wz += n[1] * prall; } // nur steil: etwas zurück
	// Lage: die Bewegung entlang der Wand ausführen, ein Hauch von der Wand weg
	let dx = o.nx - o.px, dz = o.nz - o.pz; const dn = dx * n[0] + dz * n[1];
	if (dn < 0) { dx -= n[0] * dn; dz -= n[1] * dn; }
	// Lage suchen: erst mit Ausrichtung, dann ohne, dann alte Richtung; jeweils bis 0,5 m von der Wand weg schieben, bis nichts mehr steckt
	const bx = o.px + dx, bz = o.pz + dz;
	let x = o.px, z = o.pz, psi = o.psiAlt, gefunden = false;
	for (const p of [psiNeu, o.psi, o.psiAlt]) {
		for (let k = 0; k <= 10 && !gefunden; k++) { const ax = bx + n[0] * 0.05 * k, az = bz + n[1] * 0.05 * k; if (!o.trifft(ax, az, p)) { x = ax; z = az; psi = p; gefunden = true; } }
		if (gefunden) break;
	}
	const s2 = Math.sin(psi), c2 = Math.cos(psi);
	return { x, z, psi, u: s2 * wx + c2 * wz, v: c2 * wx - s2 * wz, k, tempo };
}
