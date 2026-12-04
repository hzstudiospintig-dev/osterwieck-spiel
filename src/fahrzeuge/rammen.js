// Rammen: Fahrzeuge stoßen sich gegenseitig weg, Figuren laufen nicht durch Fahrzeuge.
// Jedes Fahrzeug ist in der Draufsicht ein gedrehtes Rechteck (f.kasten). Stecken zwei ineinander, werden sie
// getrennt und tauschen einen Stoß aus (Impuls nach Masse, mit Drehung, wenn der Treffer neben der Mitte sitzt).
// Mehrspieler: Jeder Fahrer rechnet nur sein eigenes Auto. Trifft er ein fremdes, wendet er seinen Teil des Stoßes
// sofort an und schickt den Gegenstoß an den, der das andere Auto rechnet (dessen Fahrer; leere Autos: Gastgeber).
// Ein Hubschrauber am Boden ist ein festes Hindernis.
const PRALL = 0.28;   // so viel vom Aufprall-Tempo federt zurück (0 = gar nichts, 1 = alles)
const REIB = 0.35;    // Reibung Blech an Blech (erzeugt Drehung beim Streifen)
const SPERRE = 300;   // ms: so lange zählt ein Stoß mit demselben Fahrzeug nicht doppelt (eigener und gemeldeter)

// Rechteck eines Fahrzeugs: Mitte, Richtung (sin/cos), halbe Länge und Breite
export function rechteck(f, r = {}) {
	const k = f.kasten, s = Math.sin(f.richtung), c = Math.cos(f.richtung);
	r.s = s; r.c = c; r.hl = k.hl; r.hb = k.hb; r.x = f.pos.x + s * k.vz; r.z = f.pos.z + c * k.vz;
	return r;
}
const ecken = R => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [R.x + R.s * R.hl * a + R.c * R.hb * b, R.z + R.c * R.hl * a - R.s * R.hb * b]);
const drin = (R, p, rand = 0.02) => Math.abs((p[0] - R.x) * R.s + (p[1] - R.z) * R.c) <= R.hl + rand && Math.abs((p[0] - R.x) * R.c - (p[1] - R.z) * R.s) <= R.hb + rand;

// Überlappen zwei Rechtecke? → null oder { nx, nz (Richtung, in die A hinausmuss), tiefe, px, pz (Berührpunkt) }
export function ueberlappe(A, B) {
	const dx = A.x - B.x, dz = A.z - B.z, weit = Math.hypot(A.hl, A.hb) + Math.hypot(B.hl, B.hb);
	if (dx * dx + dz * dz > weit * weit) return null;
	let tiefe = Infinity, nx = 0, nz = 0;
	for (const [ax, az] of [[A.s, A.c], [A.c, -A.s], [B.s, B.c], [B.c, -B.s]]) { // Trennachsen: längs und quer beider Fahrzeuge
		const ra = A.hl * Math.abs(ax * A.s + az * A.c) + A.hb * Math.abs(ax * A.c - az * A.s);
		const rb = B.hl * Math.abs(ax * B.s + az * B.c) + B.hb * Math.abs(ax * B.c - az * B.s);
		const d = dx * ax + dz * az, o = ra + rb - Math.abs(d);
		if (o <= 0) return null;
		if (o < tiefe) { tiefe = o; const v = d < 0 ? -1 : 1; nx = ax * v; nz = az * v; }
	}
	// Berührpunkt: Mittel der Ecken, die im anderen Rechteck stecken; sonst die beiden Ecken, die am weitesten hineinragen
	const eA = ecken(A), eB = ecken(B), innen = [...eA.filter(p => drin(B, p)), ...eB.filter(p => drin(A, p))];
	if (!innen.length) {
		innen.push(eA.reduce((a, b) => a[0] * nx + a[1] * nz < b[0] * nx + b[1] * nz ? a : b), eB.reduce((a, b) => a[0] * nx + a[1] * nz > b[0] * nx + b[1] * nz ? a : b));
	}
	let px = 0, pz = 0; for (const p of innen) { px += p[0]; pz += p[1]; }
	return { nx, nz, tiefe, px: px / innen.length, pz: pz / innen.length };
}

// Kreis (Figur) gegen Rechteck → null oder { nx, nz (vom Fahrzeug weg), tiefe }
export function kreisTreffer(x, z, r, R) {
	const dx = x - R.x, dz = z - R.z, lz = dx * R.s + dz * R.c, lx = dx * R.c - dz * R.s;
	const cx = Math.max(-R.hb, Math.min(R.hb, lx)), cz = Math.max(-R.hl, Math.min(R.hl, lz));
	let ax, az, tiefe;
	if (cx === lx && cz === lz) { // Mittelpunkt steckt im Fahrzeug: zur nächsten Kante hinaus
		const rx = R.hb - Math.abs(lx), rz = R.hl - Math.abs(lz);
		if (rx < rz) { ax = lx < 0 ? -1 : 1; az = 0; tiefe = rx + r; } else { ax = 0; az = lz < 0 ? -1 : 1; tiefe = rz + r; }
	} else {
		const d = Math.hypot(lx - cx, lz - cz); if (d >= r) return null;
		ax = (lx - cx) / d; az = (lz - cz) / d; tiefe = r - d;
	}
	return { nx: R.c * ax + R.s * az, nz: -R.s * ax + R.c * az, tiefe };
}

// Stoß zwischen zwei Körpern (aus f.bewegung) am Berührpunkt k. → Impuls auf A { x, z } oder null (sie entfernen sich schon)
function impuls(A, B, k) {
	const rax = k.px - A.x, raz = k.pz - A.z, rbx = k.px - B.x, rbz = k.pz - B.z;
	// Geschwindigkeit der beiden Körper am Berührpunkt (Fahrt plus Drehung)
	const rvx = A.vx + A.w * raz - (B.vx + B.w * rbz), rvz = A.vz - A.w * rax - (B.vz - B.w * rbx);
	const vn = rvx * k.nx + rvz * k.nz;
	if (vn >= -0.02) return null;
	const hebel = (rx, rz, x, z) => rz * x - rx * z;
	const kA = hebel(rax, raz, k.nx, k.nz), kB = hebel(rbx, rbz, k.nx, k.nz);
	const j = -(1 + PRALL) * vn / (A.im + B.im + kA * kA * A.iI + kB * kB * B.iI);
	// Reibung quer zur Stoßrichtung, höchstens REIB mal Stoß
	const tx = -k.nz, tz = k.nx, tA = hebel(rax, raz, tx, tz), tB = hebel(rbx, rbz, tx, tz);
	const jt = Math.max(-REIB * j, Math.min(REIB * j, -(rvx * tx + rvz * tz) / (A.im + B.im + tA * tA * A.iI + tB * tB * B.iI)));
	return { x: j * k.nx + jt * tx, z: j * k.nz + jt * tz };
}

// autos = Liste aller Fahrzeuge · grund = Boden/Hindernisse der Welt · schiebtLeere() = rechne ich die leeren Fahrzeuge?
// (Gastgeber oder allein) · sende(kennung, nachricht) = Gegenstoß an den, der dieses Fahrzeug rechnet ·
// beiTreffer(staerke) = Kamera wackeln, Ton (staerke = Tempoänderung in m/s)
export function starteRammen({ autos, grund, schiebtLeere, sende, beiTreffer }) {
	const lokal = new Map(), fremd = new Map(), offen = new Map(); // je Fahrzeug-Kennung: letzter eigener / gemeldeter Stoß (ms), noch zu sendende Stöße
	const RA = {}, RB = {}, KA = {}, KB = {}, FEST = { x: 0, z: 0, vx: 0, vz: 0, w: 0, im: 0, iI: 0 };
	let letzterVersand = 0, letzterTon = 0;
	const hoeheOk = (a, b) => Math.abs(a.pos.y - b.pos.y) < 2.2;
	const treffer = (a, staerke, jetzt) => { if (staerke > 0.8 && jetzt - letzterTon > 140) { letzterTon = jetzt; beiTreffer?.(staerke); } };
	const merke = (b, J, k, von) => { // Gegenstoß für ein Fahrzeug, das jemand anderes rechnet: sammeln, gebündelt senden
		const o = offen.get(b.id) || { jx: 0, jz: 0, px: k.px, pz: k.pz, v: von };
		o.jx -= J.x; o.jz -= J.z; o.px = k.px; o.pz = k.pz; offen.set(b.id, o);
	};
	const r = { lokal, fremd };

	// Einmal pro Bild für das Auto, das ich fahre (nach a.fahre): gegen alle anderen Fahrzeuge prüfen.
	r.fahrer = (a, jetzt) => {
		if (a.istHeli) return;
		for (const b of autos) {
			if (b === a || !b.gruppe.visible || !hoeheOk(a, b) || (b.istHeli && !b.amBoden)) continue;
			const k = ueberlappe(rechteck(a, RA), rechteck(b, RB)); if (!k) continue;
			const fest = !!b.istHeli, fern = !fest && !!b.fahrer, meins = !fest && !fern && schiebtLeere();
			// Vermutung von vorhin prüfen: Ist das fremde Auto nach 150 ms kaum vom Fleck gekommen (es steht selbst an einer
			// Wand), gilt wieder seine gemeldete Bewegung – sonst schöbe ich endlos dagegen, ohne langsamer zu werden.
			const ah = b.ahnung;
			if (ah && jetzt < ah.bis && jetzt - ah.seit > 150 && Math.hypot(b.pos.x - ah.x0, b.pos.z - ah.z0) < 0.35 * Math.hypot(ah.vx, ah.vz) * (jetzt - ah.seit) / 1000) b.ahnung = null;
			const A = a.bewegung(jetzt, KA); let B = FEST;
			if (fest) { FEST.x = k.px; FEST.z = k.pz; } else B = b.bewegung(jetzt, KB);
			// Hat mir der andere Fahrer diesen Stoß gerade schon gemeldet, rechne ich ihn nicht noch einmal selbst
			const J = fern && jetzt - (fremd.get(b.id) || 0) < SPERRE ? null : impuls(A, B, k);
			if (J) {
				a.stoss(J.x, J.z, k.px, k.pz, jetzt);
				if (meins) b.stoss(-J.x, -J.z, k.px, k.pz, jetzt);
				else if (!fest) {
					merke(b, J, k, a.id); if (fern) lokal.set(b.id, jetzt);
					// Bis die Meldung des anderen kommt: so bewegt er sich vermutlich (sonst gäbe es im nächsten Bild noch einen Stoß)
					const hx = k.px - B.x, hz = k.pz - B.z;
					const alt = b.ahnung && jetzt < b.ahnung.bis ? b.ahnung : null;
					b.ahnung = { vx: B.vx - J.x * B.im, vz: B.vz - J.z * B.im, w: B.w - (hz * J.x - hx * J.z) * B.iI, bis: jetzt + 350, seit: alt ? alt.seit : jetzt, x0: alt ? alt.x0 : b.pos.x, z0: alt ? alt.z0 : b.pos.z };
				}
				treffer(a, Math.hypot(J.x, J.z) / a.masse, jetzt);
			}
			// Trennen: Leere Autos, die ich rechne, weichen nach Masse mit aus; sonst rücke nur ich hinaus
			const t = k.tiefe + 0.01, teil = meins ? a.masse / (a.masse + b.masse) : 0;
			if (teil && !b.verschiebe(-k.nx * t * teil, -k.nz * t * teil, grund)) a.verschiebe(k.nx * t, k.nz * t, grund);
			else a.verschiebe(k.nx * t * (1 - teil), k.nz * t * (1 - teil), grund);
		}
	};

	// Einmal pro Bild beim Gastgeber (oder allein): leere Autos, die nach einem Stoß rutschen, weiterbewegen.
	// Sie stoßen auch andere leere Autos an und prallen am stehenden Hubschrauber ab. Besetzte Autos regelt deren Fahrer.
	r.leere = (dt, jetzt) => {
		for (const e of autos) {
			if (e.istHeli || !e.schiebe(dt, grund)) continue;
			for (const b of autos) {
				if (b === e || !b.gruppe.visible || !hoeheOk(e, b) || (b.istHeli ? !b.amBoden : !!b.fahrer)) continue;
				const k = ueberlappe(rechteck(e, RA), rechteck(b, RB)); if (!k) continue;
				const A = e.bewegung(jetzt, KA); let B = FEST;
				if (b.istHeli) { FEST.x = k.px; FEST.z = k.pz; } else B = b.bewegung(jetzt, KB);
				const J = impuls(A, B, k);
				if (J) { e.stoss(J.x, J.z, k.px, k.pz, jetzt); if (!b.istHeli) b.stoss(-J.x, -J.z, k.px, k.pz, jetzt); }
				const t = k.tiefe + 0.01, teil = b.istHeli ? 0 : 0.5;
				if (teil) b.verschiebe(-k.nx * t * teil, -k.nz * t * teil, grund);
				e.verschiebe(k.nx * t * (1 - teil), k.nz * t * (1 - teil), grund);
			}
		}
	};

	// Gesammelte Gegenstöße verschicken (höchstens alle 50 ms)
	r.sende = jetzt => {
		if (!offen.size || jetzt - letzterVersand < 50) return;
		letzterVersand = jetzt;
		for (const [id, o] of offen) sende(id, { t: 'st', i: id, v: o.v, j: [Math.round(o.jx), Math.round(o.jz)], p: [Math.round(o.px * 100) / 100, Math.round(o.pz * 100) / 100] });
		offen.clear();
	};

	// Ein gemeldeter Stoß für das Fahrzeug a (m = Nachricht 'st'). selbst = ich fahre a; sonst ist a ein leeres Auto, das ich rechne.
	r.empfange = (a, m, jetzt, selbst) => {
		if (!a || a.istHeli || !Array.isArray(m.j) || !Array.isArray(m.p)) return;
		const [jx, jz] = m.j, [px, pz] = m.p, l = Math.hypot(jx, jz);
		if (![jx, jz, px, pz].every(Number.isFinite) || !(l > 0) || Math.hypot(px - a.pos.x, pz - a.pos.z) > 9) return;
		if (selbst) { if (jetzt - (lokal.get(m.v) || 0) < SPERRE) return; fremd.set(m.v, jetzt); } // den Stoß habe ich schon selbst gerechnet
		const f = Math.min(1, 70000 / l); // Obergrenze: ein schweres Auto mit vollem Tempo
		a.stoss(jx * f, jz * f, px, pz, jetzt);
		if (selbst) treffer(a, l * f / a.masse, jetzt);
	};

	// Figur (Kreis mit Radius rad an x, z, Fußhöhe y) gegen alle Fahrzeuge. → tiefster Treffer
	// { nx, nz, tiefe, f: Fahrzeug, an: Tempo des Fahrzeugs auf die Figur zu (m/s), vx, vz } oder null
	r.figur = (x, y, z, rad, jetzt) => {
		let bester = null;
		for (const f of autos) {
			if (!f.gruppe.visible || (f.istHeli && !f.amBoden)) continue;
			if (Math.abs(f.pos.x - x) > 8 || Math.abs(f.pos.z - z) > 8 || y < f.pos.y - 2 || y > f.pos.y + (f.istHeli ? 2.1 : f.modell.hoehe - 0.2)) continue;
			const k = kreisTreffer(x, z, rad, rechteck(f, RB));
			if (k && (!bester || k.tiefe > bester.tiefe)) { bester = k; k.f = f; }
		}
		if (bester && jetzt !== undefined) {
			const f = bester.f; let vx = 0, vz = 0;
			if (!f.istHeli) { const B = f.bewegung(jetzt, KB), hx = x - B.x, hz = z - B.z; vx = B.vx + B.w * hz; vz = B.vz - B.w * hx; }
			bester.vx = vx; bester.vz = vz; bester.an = vx * bester.nx + vz * bester.nz;
		}
		return bester;
	};
	// Darf die Figur von (x0, z0) nach (x1, z1)? Nein, wenn sie dort (tiefer) in einem Fahrzeug stünde.
	r.figurFrei = (x0, z0, x1, z1, y, rad) => {
		const neu = r.figur(x1, y, z1, rad); if (!neu) return true;
		const alt = kreisTreffer(x0, z0, rad, rechteck(neu.f, RB));
		return !!alt && neu.tiefe < alt.tiefe; // steckt schon drin und läuft hinaus
	};
	return r;
}
