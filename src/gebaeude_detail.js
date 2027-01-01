// Feine Bauteile der Häuser als Geometrie: Fensterbänke und -rahmen mit Tiefe, Fensterläden, Türstufen, Gesimse,
// Dachrinnen, Stirnbretter, Ortgänge, Firstkappen, Schornsteine, Attika, Fallrohre. Alles geht in EIN Gitter je Kachel
// (`det`, ein Sammler aus welt_amt.js), das nur in der Nähe der Kamera gezeichnet wird (Q.hausNah). Voll ausgebaut ab Stufe mittel.
// 29.12.2026 (Wunsch: auf niedrigen Stufen darf nichts fehlen): Minimal und Niedrig bekommen dieselben Teile grob (`grob`: weniger Flächen, keine Rahmen), direkt im Wandgitter
// der Kachel, also ohne eigenen Zeichenaufruf. Schornsteine und Gaubenwände stehen auf allen Stufen im Wandgitter und verschwinden nicht mehr in der Ferne.
// Jeder Aufruf bekommt Weltpunkte [x, y, z] (y schon ohne h0), Richtungen als [x, z] (horizontal, Länge 1).

const sh = (f, k) => ({ r: Math.min(1, f.r * k), g: Math.min(1, f.g * k), b: Math.min(1, f.b * k) });

// UV für die Putz-Textur: Wände (n waagerecht) laufen entlang ihrer Richtung, Flächen mit n nach oben/unten in x/z – nie entartet (Normalenbild braucht das)
function uv(p, n) {
	if (Math.abs(n[1]) > 0.7) return [p[0] * 0.5, p[2] * 0.5];
	const l = Math.hypot(n[0], n[2]) || 1;
	return [(p[0] * -n[2] + p[2] * n[0]) / l * 0.5, p[1] * 0.5];
}
// Viereck aus vier Punkten, Vorderseite = Seite, in die `n` zeigt (die Reihenfolge der Punkte ist egal)
export function viereck(det, a, b, c, d, n, f) {
	const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
	const vor = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] >= 0;
	const i = [a, b, c, d].map(p => { const t = uv(p, n); return det.ecke(p[0], p[1], p[2], n[0], n[1], n[2], t[0], t[1], f); });
	if (vor) det.viereck(i[0], i[1], i[2], i[3]); else det.viereck(i[0], i[3], i[2], i[1]);
}
function dreieck(det, a, b, c, n, f) {
	const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
	const vor = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] >= 0;
	const i = [a, b, c].map(p => { const t = uv(p, n); return det.ecke(p[0], p[1], p[2], n[0], n[1], n[2], t[0], t[1], f); });
	if (vor) det.dreieck(i[0], i[1], i[2]); else det.dreieck(i[0], i[2], i[1]);
}

// Quader: P = Mitte der Unterseite an der Wand-/Auflagefläche, U = Richtung der Breite (w), N = Richtung nach außen (Tiefe d ab P),
// h nach oben. o: oben/links/rechts/unten/vorn = false lässt die Fläche weg.
export function quader(det, P, U, N, w, h, d, f, o = {}) {
	const hw = w / 2, [px, py, pz] = P, un = [-U[0], 0, -U[1]], ur = [U[0], 0, U[1]], nn = [N[0], 0, N[1]];
	const q = (a, b, c) => [px + U[0] * a + N[0] * c, py + b, pz + U[1] * a + N[1] * c];
	if (o.vorn !== false) viereck(det, q(-hw, 0, d), q(hw, 0, d), q(hw, h, d), q(-hw, h, d), nn, sh(f, 1));
	if (o.oben !== false) viereck(det, q(-hw, h, 0), q(hw, h, 0), q(hw, h, d), q(-hw, h, d), [0, 1, 0], sh(f, 1.14));
	if (o.links !== false) viereck(det, q(-hw, 0, 0), q(-hw, 0, d), q(-hw, h, d), q(-hw, h, 0), un, sh(f, 0.82));
	if (o.rechts !== false) viereck(det, q(hw, 0, 0), q(hw, 0, d), q(hw, h, d), q(hw, h, 0), ur, sh(f, 0.82));
	if (o.unten) viereck(det, q(-hw, 0, 0), q(hw, 0, 0), q(hw, 0, d), q(-hw, 0, d), [0, -1, 0], sh(f, 0.55));
	if (o.hinten) viereck(det, q(-hw, 0, 0), q(hw, 0, 0), q(hw, h, 0), q(-hw, h, 0), [-N[0], 0, -N[1]], sh(f, 0.9));
}

// ---------- Wandteile ----------
// Rahmen um eine Öffnung (links, rechts, oben) mit Laibung: 3 Frontstreifen, 3 Laibungsflächen innen, 3 Außenflächen = 9 Vierecke.
// P = Mitte der Unterkante auf der Wand, b/hh = Öffnung, t = Rahmenbreite, d = Tiefe vor der Wand, d0 = Tiefe der Scheibe (dahinter nichts sichtbar).
function rahmenRing(det, P, U, N, b, hh, t, d, d0, f) {
	const q = (a, y, c) => [P[0] + U[0] * a + N[0] * c, P[1] + y, P[2] + U[1] * a + N[1] * c];
	const nn = [N[0], 0, N[1]], ul = [-U[0], 0, -U[1]], ur = [U[0], 0, U[1]], ib = b / 2, ob = b / 2 + t, ih = hh, oh = hh + t;
	viereck(det, q(-ob, 0, d), q(-ib, 0, d), q(-ib, oh, d), q(-ob, oh, d), nn, f);               // Front links
	viereck(det, q(ib, 0, d), q(ob, 0, d), q(ob, oh, d), q(ib, oh, d), nn, f);                    // Front rechts
	viereck(det, q(-ib, ih, d), q(ib, ih, d), q(ib, oh, d), q(-ib, oh, d), nn, sh(f, 1.04));     // Front oben
	viereck(det, q(-ib, 0, d0), q(-ib, 0, d), q(-ib, ih, d), q(-ib, ih, d0), ur, sh(f, 0.74));   // Laibung links (zeigt nach rechts)
	viereck(det, q(ib, 0, d0), q(ib, 0, d), q(ib, ih, d), q(ib, ih, d0), ul, sh(f, 0.74));       // Laibung rechts
	viereck(det, q(-ib, ih, d0), q(ib, ih, d0), q(ib, ih, d), q(-ib, ih, d), [0, -1, 0], sh(f, 0.6)); // Laibung oben (zeigt nach unten)
	viereck(det, q(-ob, 0, 0), q(-ob, 0, d), q(-ob, oh, d), q(-ob, oh, 0), ul, sh(f, 0.82));      // Außenseite links
	viereck(det, q(ob, 0, 0), q(ob, 0, d), q(ob, oh, d), q(ob, oh, 0), ur, sh(f, 0.82));          // Außenseite rechts
	viereck(det, q(-ob, oh, 0), q(ob, oh, 0), q(ob, oh, d), q(-ob, oh, d), [0, 1, 0], sh(f, 1.14)); // Oberseite
}
// Fensterbank unter einem Fenster, bei `rahmen` (Stufe hoch) dazu ein vorstehender Rahmen mit Laibung und Läden.
// P = Fensterunterkante auf der Wand in der Mitte, b/hh = Breite/Höhe der Öffnung (ohne Rahmen).
export function fensterTeile(det, P, U, N, b, hh, farben, rahmen, laeden, grob) {
	if (!grob) quader(det, [P[0], P[1] - 0.05, P[2]], U, N, b + 0.2, 0.065, 0.14, farben.bank, { unten: false });
	if (rahmen) rahmenRing(det, P, U, N, b, hh, 0.075, 0.1, 0.045, farben.rahmen);
	if (laeden && farben.laden) { // Fensterläden, offen an die Wand geklappt
		const lw = Math.min(0.5, b * 0.46), t = 0.075;
		for (const s of [-1, 1]) quader(det, [P[0] + U[0] * s * (b / 2 + t + 0.03 + lw / 2), P[1], P[2] + U[1] * s * (b / 2 + t + 0.03 + lw / 2)], U, N, lw, hh + t, grob ? 0.05 : 0.035, farben.laden, { unten: false, oben: false, links: !grob, rechts: !grob });
	}
}
// Haustür: Stufe davor, bei `rahmen` ein Gewände (Stein)
export function tuerTeile(det, P, U, N, b, hh, farben, rahmen, grob) {
	quader(det, [P[0], P[1] - 0.3, P[2]], U, N, b + 0.5, 0.47, 0.48, farben.stufe, { unten: false, links: !grob, rechts: !grob });
	if (rahmen) rahmenRing(det, P, U, N, b, hh, 0.1, 0.11, 0.045, farben.gewaende);
}
// Band über die ganze Wandbreite (Sockelkante, Geschossgesims)
export function band(det, P, U, N, breite, h, d, f) { quader(det, P, U, N, breite, h, d, f, { unten: true, links: false, rechts: false }); }

// ---------- Dach ----------
const Z11 = !/[?&]z11=aus/.test(location.search); // Testschalter ?z11=aus: Fixes von Auftrag 11 (Z-Fighting) aus, zum Vergleichen
const rund = v => Math.round(v * 20); // 5-cm-Raster
const schluessel = (a, b) => { const A = rund(a[0]) + ',' + rund(a[1]) + ',' + rund(a[2]), B = rund(b[0]) + ',' + rund(b[1]) + ',' + rund(b[2]); return A < B ? A + '|' + B : B + '|' + A; };

// Sammelt Ränder aller Dachflächen des Hauses (Kanten, die nur ein Dreieck der Fläche nutzt) und baut daraus
// Rinne + Stirnbrett (Traufe), Ortgangbrett, Firstkappe, Attika; liefert die Firste für den Schornstein.
// h0 = Höhen-Nullpunkt der Welt, o = { farben: {rinne, brett, first, attika}, attika: boolean, fall: boolean }
export function dachTeile(det, haus, h0, o) {
	const kanten = [], zaehler = new Map(), firste = [];
	for (const fl of haus.d) {
		const p = fl.p, t = fl.t, n = fl.n, eben = n[1] > 0.985;
		const v = i => [p[i * 3], p[i * 3 + 1] - h0, p[i * 3 + 2]];
		const nutz = new Map();
		for (let i = 0; i < t.length; i += 3) for (let e = 0; e < 3; e++) {
			const a = t[i + e], b = t[i + (e + 1) % 3], c = t[i + (e + 2) % 3], id = a < b ? a + '_' + b : b + '_' + a;
			const m = nutz.get(id); if (m) m.n++; else nutz.set(id, { a, b, c, n: 1 });
		}
		let ymin = Infinity, ymax = -Infinity;
		for (let i = 0; i < p.length; i += 3) { ymin = Math.min(ymin, p[i + 1] - h0); ymax = Math.max(ymax, p[i + 1] - h0); }
		for (const m of nutz.values()) {
			if (m.n > 1) continue;
			const a = v(m.a), b = v(m.b), c = v(m.c), k = schluessel(a, b);
			zaehler.set(k, (zaehler.get(k) || 0) + 1);
			kanten.push({ a, b, c, k, n, eben, ymin, ymax, fl });
		}
	}
	// Naht mitten im Dach (01.01.2027): Amtliche Dächer bestehen oft aus mehreren Stücken, deren Ecken nicht genau zusammenpassen. Die Kante sieht dann frei aus, obwohl 25 cm dahinter
	// dieselbe Dachfläche weitergeht. Dort gehört kein Giebelbrett, keine Rinne und keine Attika hin (helle Striche quer über dem Dach, betraf rund jedes fünfte Haus).
	const flaechen = haus.d.filter(f => f.n[1] > 0.1).map(f => {
		let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
		for (let i = 0; i < f.p.length; i += 3) { x0 = Math.min(x0, f.p[i]); x1 = Math.max(x1, f.p[i]); z0 = Math.min(z0, f.p[i + 2]); z1 = Math.max(z1, f.p[i + 2]); }
		return { f, x0, x1, z0, z1 };
	});
	const hoeheIn = (f, x, z) => f.p[1] - (f.n[0] * (x - f.p[0]) + f.n[2] * (z - f.p[2])) / f.n[1];
	const liegtIn = (f, x, z) => {
		const p = f.p, t = f.t;
		for (let i = 0; i < t.length; i += 3) {
			const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3;
			const d1 = (x - p[b]) * (p[a + 2] - p[b + 2]) - (p[a] - p[b]) * (z - p[b + 2]), d2 = (x - p[c]) * (p[b + 2] - p[c + 2]) - (p[b] - p[c]) * (z - p[c + 2]), d3 = (x - p[a]) * (p[c + 2] - p[a + 2]) - (p[c] - p[a]) * (z - p[a + 2]);
			if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) return true;
		}
		return false;
	};
	const naht = (e, ox, oz) => {
		if (flaechen.length < 2 || e.fl.n[1] <= 0.1) return false;
		let treffer = 0;
		for (const u of [0.2, 0.5, 0.8]) {
			const x = e.a[0] + (e.b[0] - e.a[0]) * u + ox * 0.25, z = e.a[2] + (e.b[2] - e.a[2]) * u + oz * 0.25, y = hoeheIn(e.fl, x, z);
			for (const g of flaechen) if (g.f !== e.fl && x >= g.x0 && x <= g.x1 && z >= g.z0 && z <= g.z1 && Math.abs(hoeheIn(g.f, x, z) - y) < 0.3 && liegtIn(g.f, x, z)) { treffer++; break; }
		}
		return treffer >= 2;
	};
	let ersteTraufe = null;
	// Z-Fighting (Auftrag 11): Stirnbretter und Ortgangbretter liegen 3 cm vor der Dachkante. Die Kante sitzt oft 3 cm hinter der Wandebene (LoD2-Dach etwas kleiner als der Grundriss):
	// dann läge das Brett genau in der Wandebene und flackerte mit ihr; ebenso zwei Bretter auf fast derselben Kante (zwei Dachflächen mit verschieden langen freien Kanten).
	// Darum wird der Abstand (3, 5,5, 8, 10,5 cm) so gewählt, dass keine Wand dieses Hauses und kein früher gelegtes Brett in derselben Ebene liegt.
	const walls = Z11 ? (haus.w || []).filter(w => !w.ni && w.p && w.p.length >= 6).map(w => {
		const rl = Math.hypot(w.r[0], w.r[1]) || 1, nl = Math.hypot(w.n[0], w.n[1]) || 1; let u0 = 1e9, u1 = -1e9, y0 = 1e9, y1 = -1e9;
		for (let i = 0; i < w.p.length; i += 2) { u0 = Math.min(u0, w.p[i]); u1 = Math.max(u1, w.p[i]); y0 = Math.min(y0, w.p[i + 1]); y1 = Math.max(y1, w.p[i + 1]); }
		return { ox: w.o[0], oz: w.o[1], rx: w.r[0] / rl, rz: w.r[1] / rl, nx: w.n[0] / nl, nz: w.n[1] / nl, u0, u1, y0: y0 - h0, y1: y1 - h0 };
	}) : [];
	const platziert = [];
	const bretAbstand = (a, b, ox, oz, hoeheUnten) => {
		const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, ux = (b[0] - a[0]) / l, uz = (b[2] - a[2]) / l, ya = Math.min(a[1], b[1]) - hoeheUnten, yb = Math.max(a[1], b[1]);
		let wahl = 0.03;
		for (const off of [0.03, 0.055, 0.08, 0.105]) {
			const px = a[0] + ox * off, pz = a[2] + oz * off; let frei = true;
			for (const W of walls) {
				if (W.nx * ox + W.nz * oz < 0.99 || Math.abs(W.rx * ux + W.rz * uz) < 0.998) continue; // nur Wände mit gleicher Blickrichtung, parallel
				if (Math.abs((px - W.ox) * W.nx + (pz - W.oz) * W.nz) > 0.012 || yb < W.y0 - 0.05 || ya > W.y1 + 0.05) continue;
				const s0 = W.rx * (a[0] - W.ox) + W.rz * (a[2] - W.oz), s1 = W.rx * (b[0] - W.ox) + W.rz * (b[2] - W.oz);
				if (Math.max(s0, s1) < W.u0 - 0.05 || Math.min(s0, s1) > W.u1 + 0.05) continue;
				frei = false; break;
			}
			if (frei) for (const P of platziert) {
				if (P.ox * ox + P.oz * oz < 0.99 || Math.abs((px - P.px) * P.ox + (pz - P.pz) * P.oz) > 0.012 || yb < P.ya - 0.02 || ya > P.yb + 0.02) continue;
				const sa = (a[0] - P.ax) * P.ux + (a[2] - P.az) * P.uz, sb = (b[0] - P.ax) * P.ux + (b[2] - P.az) * P.uz;
				if (Math.max(sa, sb) < 0.05 || Math.min(sa, sb) > P.l - 0.05) continue;
				frei = false; break;
			}
			wahl = off; if (frei) break;
		}
		platziert.push({ ax: a[0], az: a[2], ux, uz, l, ox, oz, px: a[0] + ox * wahl, pz: a[2] + oz * wahl, ya, yb });
		return wahl;
	};
	const gelegt = new Set(); // Z-Fighting (Auftrag 11): zwei Dachflächen mit derselben freien Kante (Doppel, Anbau in einer Ebene) bekommen nur ein Brett, sonst liegen zwei Bretter 1,2 cm übereinander
	const kante10 = (a, b) => { const q = v => Math.round(v * 10); const A = q(a[0]) + ',' + q(a[1]) + ',' + q(a[2]), B = q(b[0]) + ',' + q(b[1]) + ',' + q(b[2]); return A < B ? A + '|' + B : B + '|' + A; };
	for (const e of kanten) {
		const { a, b } = e, dx = b[0] - a[0], dz = b[2] - a[2], dy = b[1] - a[1], l = Math.hypot(dx, dz);
		if (l < 1.0) continue;
		const ux = l > 1e-4 ? dx / l : 1, uz = l > 1e-4 ? dz / l : 0;
		let ox = uz, oz = -ux; // nach außen: weg vom dritten Punkt des Dreiecks
		if ((e.c[0] - a[0]) * ox + (e.c[2] - a[2]) * oz > 0) { ox = -ox; oz = -oz; }
		const geteilt = zaehler.get(e.k) > 1, waage = Math.abs(dy) < 0.06;
		if (!geteilt && naht(e, ox, oz)) continue;
		if (e.eben) { // Flachdach: Rand = Attika
			if (!o.attika || geteilt || l < 1.2) continue;
			if (o.grob) { quader(det, [(a[0] + b[0]) / 2 - ox * 0.185, Math.min(a[1], b[1]), (a[2] + b[2]) / 2 - oz * 0.185], [ux, uz], [ox, oz], l, 0.4, 0.2, o.farben.attika, { links: false, rechts: false }); continue; }
			quader(det, [(a[0] + b[0]) / 2 - ox * (Z11 ? 0.185 : 0.2), Math.min(a[1], b[1]), (a[2] + b[2]) / 2 - oz * (Z11 ? 0.185 : 0.2)], [ux, uz], [ox, oz], l, 0.4, 0.2, o.farben.attika, { unten: false, links: false, rechts: false, hinten: true });
			continue;
		}
		if (geteilt) {
			// Jede gemeinsame Kante kommt einmal je Dachfläche vor: eine Firstkappe nur einmal bauen (sonst liegen zwei gleiche Kappen mit anderer Triangulierung übereinander = Flackern)
			if (waage && a[1] > e.ymax - 0.12 && l > 1.5) { const kf = kante10(a, b); if (!Z11 || !gelegt.has('F' + kf)) { gelegt.add('F' + kf); firste.push({ a, b, l, ux, uz, n: e.n }); } }
			continue;
		}
		const k10 = kante10(a, b); if (gelegt.has(k10)) continue; gelegt.add(k10);
		if (waage && a[1] < e.ymin + 0.12 && l > 0.8) { // Traufe: Stirnbrett, Rinne
			if (o.grob) { quader(det, [(a[0] + b[0]) / 2 + ox * 0.03, (a[1] + b[1]) / 2 - 0.2, (a[2] + b[2]) / 2 + oz * 0.03], [ux, uz], [ox, oz], l, 0.14, 0.13, o.farben.rinne, { links: false, rechts: false }); continue; }
			const ab = Z11 ? bretAbstand(a, b, ox, oz, 0.17) : 0.03; const y = (a[1] + b[1]) / 2;
			viereck(det, [a[0] + ox * ab, a[1], a[2] + oz * ab], [b[0] + ox * ab, b[1], b[2] + oz * ab], [b[0] + ox * ab, b[1] - 0.17, b[2] + oz * ab], [a[0] + ox * ab, a[1] - 0.17, a[2] + oz * ab], [ox, 0, oz], o.farben.brett);
			quader(det, [(a[0] + b[0]) / 2 + ox * 0.045, y - 0.2, (a[2] + b[2]) / 2 + oz * 0.045], [ux, uz], [ox, oz], l, 0.1, 0.13, o.farben.rinne, { unten: false });
			if (!ersteTraufe || l > ersteTraufe.l) ersteTraufe = { a, b, l, ux, uz, ox, oz, y };
		} else if (!waage && l > 0.8 && !o.grob) { // Ortgang: Brett entlang der schrägen Kante
			const ab = Z11 ? bretAbstand(a, b, ox, oz, 0.2) : 0.03;
			viereck(det, [a[0] + ox * ab, a[1], a[2] + oz * ab], [b[0] + ox * ab, b[1], b[2] + oz * ab], [b[0] + ox * ab, b[1] - 0.2, b[2] + oz * ab], [a[0] + ox * ab, a[1] - 0.2, a[2] + oz * ab], [ox, 0, oz], o.farben.brett);
		}
	}
	// Firstkappen: kleines Dreikant-Prisma, 17 cm je Seite
	for (const f of firste) {
		const hn = Math.sqrt(Math.max(0, 1 - f.n[1] * f.n[1])), tan = hn / Math.max(0.2, f.n[1]), sx = -f.uz, sz = f.ux, hw = 0.17;
		const y = (f.a[1] + f.b[1]) / 2, yb = y - hw * tan - 0.02, ya = y + 0.12;
		// Die Endflächen der Kappe lägen genau in der Giebelwand-Ebene (First endet bündig an der Wand): 2,5 cm kürzer, dann flackert die Stirn nicht mit der Wand
		const k = Z11 ? 0.025 : 0, A0 = [f.a[0] + f.ux * k, f.a[1], f.a[2] + f.uz * k], B0 = [f.b[0] - f.ux * k, f.b[1], f.b[2] - f.uz * k];
		const P = (pt, s, yy) => [pt[0] + sx * s, yy, pt[2] + sz * s];
		const aL = P(A0, hw, yb), bL = P(B0, hw, yb), aR = P(A0, -hw, yb), bR = P(B0, -hw, yb), aT = P(A0, 0, ya), bT = P(B0, 0, ya);
		viereck(det, aL, bL, bT, aT, [sx * 0.7, 0.7, sz * 0.7], o.farben.first);
		viereck(det, aR, bR, bT, aT, [-sx * 0.7, 0.7, -sz * 0.7], o.farben.first);
		if (o.grob) continue;
		dreieck(det, aL, aR, aT, [-f.ux, 0, -f.uz], o.farben.first);
		dreieck(det, bL, bR, bT, [f.ux, 0, f.uz], o.farben.first);
	}
	return { firste, traufe: ersteTraufe };
}

// Schornstein auf dem längsten First: Mauerwerk mit Abdeckplatte
// Merkt die Lage jedes Schornsteins (x, y über Schlot relativ zu welt.h0, z) für den Winter-Rauch in leben.js
export const KAMINE = new Map();
export function schornstein(det, first, t, farbe, platte) {
	const y = (first.a[1] + first.b[1]) / 2, px = first.a[0] + (first.b[0] - first.a[0]) * t, pz = first.a[2] + (first.b[2] - first.a[2]) * t;
	KAMINE.set(Math.round(px * 2) + ',' + Math.round(pz * 2), [px, y + 1.05, pz]);
	const U = [first.ux, first.uz], N = [-first.uz, first.ux], w = 0.56, d = 0.56;
	quader(det, [px - N[0] * d / 2, y - 0.9, pz - N[1] * d / 2], U, N, w, 1.0 + 0.95, d, farbe, { oben: false, unten: false });
	quader(det, [px - N[0] * 0.37, y + 0.95, pz - N[1] * 0.37], U, N, 0.74, 0.08, 0.74, platte, { unten: true });
}
// Fallrohr von der Rinne bis zum Boden an einem Ende der längsten Traufe
export function fallrohr(det, tr, grundY, f) {
	if (!tr) return;
	const oben = tr.y - 0.25, hoeh = oben - grundY; if (hoeh < 1) return;
	const s = tr.l > 3 ? 0.35 : 0.15;
	quader(det, [tr.a[0] + tr.ux * s - tr.ox * 0.22, grundY, tr.a[2] + tr.uz * s - tr.oz * 0.22], [tr.ux, tr.uz], [tr.ox, tr.oz], 0.09, hoeh, 0.09, f, { oben: false, unten: false });
}

// ---------- Schleppgauben (26.12.2026) ----------
// Reihe kleiner Fenstergauben auf den steilen Dachflächen eines Hauses. dach/oeff = Sammler für Dachziegel und Fensterbilder, det = Feinteile.
// Je Fläche: D = waagerecht hangabwärts, U = längs der Traufe; die Gaube steht senkrecht auf der Dachfläche, ihr Dach läuft flacher zurück, bis es die Fläche trifft.
export function gauben({ mauer, det, dach, oeff, h, h0, dachFarbe, wand, rahmen, seite, z }) {
	const b = 1.05 + z() * 0.35, hoch = 1.05 + z() * 0.2, abst = b + 1.3 + z() * 1.2;
	const flaechen = h.d.filter(f => f.n[1] > 0.42 && f.n[1] < 0.83).sort((p, q) => q.p.length && p.p.length ? groesse(q) - groesse(p) : 0).slice(0, 2);
	for (const fl of flaechen) {
		const wl = Math.hypot(fl.n[0], fl.n[2]), D = [fl.n[0] / wl, fl.n[2] / wl], U = [-D[1], D[0]], steil = wl / fl.n[1], P = [];
		for (let i = 0; i < fl.p.length; i += 3) P.push([fl.p[i] * U[0] + fl.p[i + 2] * U[1], fl.p[i + 1] - h0, fl.p[i] * D[0] + fl.p[i + 2] * D[1]]);
		const y0 = Math.min(...P.map(p => p[1])), y1 = Math.max(...P.map(p => p[1])), p0 = P[0], aussen = y => p0[2] - (y - p0[1]) / steil; // Lage (hangabwärts) der Dachfläche in Höhe y
		const tiefe = hoch / (steil - 0.32), yF = y0 + 0.75, yH = yF + tiefe * steil; if (steil < 0.75 || yH > y1 - 0.35) continue;
		const drin = (u, y) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [au, ay] = P[i], [bu, by] = P[j]; if ((ay > y) !== (by > y) && u < (bu - au) * (y - ay) / (by - ay) + au) d = !d; } return d; };
		const us = P.map(p => p[0]), u0 = Math.min(...us), u1 = Math.max(...us), n = Math.min(7, Math.floor((u1 - u0 - 1.4) / abst)); if (n < 1) continue;
		const vorn = aussen(yF), hinten = vorn - tiefe, welt = (u, y, d) => [U[0] * u + D[0] * d, y, U[1] * u + D[1] * d], nn = [D[0], 0, D[1]];
		for (let k = 0; k < n; k++) {
			const m = (u0 + u1) / 2 + (k - (n - 1) / 2) * abst, l = m - b / 2, r = m + b / 2, yO = yF + hoch;
			if (![l - 0.25, r + 0.25].every(u => drin(u, yF - 0.1) && drin(u, yH + 0.2))) continue;
			viereck(mauer, welt(l, yF - 0.05, vorn), welt(r, yF - 0.05, vorn), welt(r, yO, vorn), welt(l, yO, vorn), nn, wand);
			for (const [u, s] of [[l, -1], [r, 1]]) dreieck(mauer, welt(u, yF - 0.05, vorn), welt(u, yO, vorn), welt(u, yH, hinten), [U[0] * s, 0, U[1] * s], seite);
			// Dach der Gaube mit Überstand vorn und an den Seiten
			const uw = 0.14, vw = 0.2, yV = yO - vw * 0.32 + 0.03, nl = Math.hypot(0.32, 1), N = [D[0] * 0.32 / nl, 1 / nl, D[1] * 0.32 / nl], e = (u, y, d, tu, tv) => { const p = welt(u, y, d); return dach.ecke(p[0], p[1], p[2], N[0], N[1], N[2], tu, tv, dachFarbe); };
			const a = e(l - uw, yV, vorn + vw, 0, 0), c = e(r + uw, yV, vorn + vw, (b + 2 * uw) / 1.25, 0), g = e(r + uw, yH + 0.03, hinten, (b + 2 * uw) / 1.25, (tiefe + vw) / 1.25), i = e(l - uw, yH + 0.03, hinten, 0, (tiefe + vw) / 1.25);
			// Vorderseite nach oben: Vorzeichen aus der Lage von U und D
			if ((U[1] * -D[0] - U[0] * -D[1]) < 0) dach.viereck(a, c, g, i); else dach.viereck(a, i, g, c);
			viereck(mauer, welt(l - uw, yV - 0.09, vorn + vw), welt(r + uw, yV - 0.09, vorn + vw), welt(r + uw, yV, vorn + vw), welt(l - uw, yV, vorn + vw), nn, rahmen); // Stirnbrett
			// Fenster
			const fb = b - 0.34, fh = hoch - 0.36, t = 0.04, w = { r: 0.95, g: 0.95, b: 0.95 }, o = (u, y, tu, tv) => { const p = welt(u, y, vorn + t); return oeff.ecke(p[0], p[1], p[2], nn[0], 0, nn[2], tu, tv, w); };
			const q = [o(m - fb / 2, yF + 0.12, 0.252, 0.504), o(m + fb / 2, yF + 0.12, 0.498, 0.504), o(m + fb / 2, yF + 0.12 + fh, 0.498, 0.996), o(m - fb / 2, yF + 0.12 + fh, 0.252, 0.996)];
			if ((U[0] * nn[2] - U[1] * nn[0]) > 0) oeff.viereck(q[0], q[1], q[2], q[3]); else oeff.viereck(q[1], q[0], q[3], q[2]);
			if (!det) continue; const W = welt(m, yF + 0.12, vorn); rahmenRing(det, W, U, D, fb, fh, 0.06, 0.09, 0.04, rahmen); quader(det, [W[0], W[1] - 0.05, W[2]], U, D, fb + 0.16, 0.055, 0.12, rahmen, { unten: false });
		}
	}
}
const groesse = f => { let a = 0; for (let i = 0; i < f.t.length; i += 3) { const p = k => [f.p[f.t[i + k] * 3], f.p[f.t[i + k] * 3 + 1], f.p[f.t[i + k] * 3 + 2]], A = p(0), B = p(1), C = p(2), u = B.map((v, n) => v - A[n]), w = C.map((v, n) => v - A[n]); a += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; } return a; };
