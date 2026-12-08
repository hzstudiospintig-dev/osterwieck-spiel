// Feine Bauteile der Häuser als Geometrie: Fensterbänke und -rahmen mit Tiefe, Fensterläden, Türstufen, Gesimse,
// Dachrinnen, Stirnbretter, Ortgänge, Firstkappen, Schornsteine, Attika, Fallrohre. Alles geht in EIN Gitter je Kachel
// (`det`, ein Sammler aus welt_amt.js), das nur in der Nähe der Kamera gezeichnet wird (Q.hausNah). Nur ab Stufe mittel.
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
export function fensterTeile(det, P, U, N, b, hh, farben, rahmen, laeden) {
	quader(det, [P[0], P[1] - 0.05, P[2]], U, N, b + 0.2, 0.065, 0.14, farben.bank, { unten: false });
	if (!rahmen) return;
	rahmenRing(det, P, U, N, b, hh, 0.075, 0.1, 0.045, farben.rahmen);
	if (laeden && farben.laden) { // Fensterläden, offen an die Wand geklappt
		const lw = Math.min(0.5, b * 0.46), t = 0.075;
		for (const s of [-1, 1]) quader(det, [P[0] + U[0] * s * (b / 2 + t + 0.03 + lw / 2), P[1], P[2] + U[1] * s * (b / 2 + t + 0.03 + lw / 2)], U, N, lw, hh + t, 0.035, farben.laden, { unten: false, oben: false });
	}
}
// Haustür: Stufe davor, bei `rahmen` ein Gewände (Stein)
export function tuerTeile(det, P, U, N, b, hh, farben, rahmen) {
	quader(det, [P[0], P[1] - 0.3, P[2]], U, N, b + 0.5, 0.47, 0.48, farben.stufe, { unten: false });
	if (rahmen) rahmenRing(det, P, U, N, b, hh, 0.1, 0.11, 0.045, farben.gewaende);
}
// Band über die ganze Wandbreite (Sockelkante, Geschossgesims)
export function band(det, P, U, N, breite, h, d, f) { quader(det, P, U, N, breite, h, d, f, { unten: true, links: false, rechts: false }); }

// ---------- Dach ----------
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
			kanten.push({ a, b, c, k, n, eben, ymin, ymax });
		}
	}
	let ersteTraufe = null;
	for (const e of kanten) {
		const { a, b } = e, dx = b[0] - a[0], dz = b[2] - a[2], dy = b[1] - a[1], l = Math.hypot(dx, dz);
		if (l < 1.0) continue;
		const ux = l > 1e-4 ? dx / l : 1, uz = l > 1e-4 ? dz / l : 0;
		let ox = uz, oz = -ux; // nach außen: weg vom dritten Punkt des Dreiecks
		if ((e.c[0] - a[0]) * ox + (e.c[2] - a[2]) * oz > 0) { ox = -ox; oz = -oz; }
		const geteilt = zaehler.get(e.k) > 1, waage = Math.abs(dy) < 0.06;
		if (e.eben) { // Flachdach: Rand = Attika
			if (!o.attika || geteilt || l < 1.2) continue;
			quader(det, [(a[0] + b[0]) / 2 - ox * 0.2, Math.min(a[1], b[1]), (a[2] + b[2]) / 2 - oz * 0.2], [ux, uz], [ox, oz], l, 0.4, 0.2, o.farben.attika, { unten: false, links: false, rechts: false, hinten: true });
			continue;
		}
		if (geteilt) {
			if (waage && a[1] > e.ymax - 0.12 && l > 1.5) firste.push({ a, b, l, ux, uz, n: e.n });
			continue;
		}
		if (waage && a[1] < e.ymin + 0.12 && l > 0.8) { // Traufe: Stirnbrett, Rinne
			const y = (a[1] + b[1]) / 2;
			viereck(det, [a[0] + ox * 0.012, a[1], a[2] + oz * 0.012], [b[0] + ox * 0.012, b[1], b[2] + oz * 0.012], [b[0] + ox * 0.012, b[1] - 0.17, b[2] + oz * 0.012], [a[0] + ox * 0.012, a[1] - 0.17, a[2] + oz * 0.012], [ox, 0, oz], o.farben.brett);
			quader(det, [(a[0] + b[0]) / 2 + ox * 0.015, y - 0.2, (a[2] + b[2]) / 2 + oz * 0.015], [ux, uz], [ox, oz], l, 0.1, 0.13, o.farben.rinne, { unten: false });
			if (!ersteTraufe || l > ersteTraufe.l) ersteTraufe = { a, b, l, ux, uz, ox, oz, y };
		} else if (!waage && l > 0.8) { // Ortgang: Brett entlang der schrägen Kante
			viereck(det, [a[0] + ox * 0.012, a[1], a[2] + oz * 0.012], [b[0] + ox * 0.012, b[1], b[2] + oz * 0.012], [b[0] + ox * 0.012, b[1] - 0.2, b[2] + oz * 0.012], [a[0] + ox * 0.012, a[1] - 0.2, a[2] + oz * 0.012], [ox, 0, oz], o.farben.brett);
		}
	}
	// Firstkappen: kleines Dreikant-Prisma, 17 cm je Seite
	for (const f of firste) {
		const hn = Math.sqrt(Math.max(0, 1 - f.n[1] * f.n[1])), tan = hn / Math.max(0.2, f.n[1]), sx = -f.uz, sz = f.ux, hw = 0.17;
		const y = (f.a[1] + f.b[1]) / 2, yb = y - hw * tan - 0.02, ya = y + 0.12;
		const P = (pt, s, yy) => [pt[0] + sx * s, yy, pt[2] + sz * s];
		const aL = P(f.a, hw, yb), bL = P(f.b, hw, yb), aR = P(f.a, -hw, yb), bR = P(f.b, -hw, yb), aT = P(f.a, 0, ya), bT = P(f.b, 0, ya);
		viereck(det, aL, bL, bT, aT, [sx * 0.7, 0.7, sz * 0.7], o.farben.first);
		viereck(det, aR, bR, bT, aT, [-sx * 0.7, 0.7, -sz * 0.7], o.farben.first);
		dreieck(det, aL, aR, aT, [-f.ux, 0, -f.uz], o.farben.first);
		dreieck(det, bL, bR, bT, [f.ux, 0, f.uz], o.farben.first);
	}
	return { firste, traufe: ersteTraufe };
}

// Schornstein auf dem längsten First: Mauerwerk mit Abdeckplatte
export function schornstein(det, first, t, farbe, platte) {
	const y = (first.a[1] + first.b[1]) / 2, px = first.a[0] + (first.b[0] - first.a[0]) * t, pz = first.a[2] + (first.b[2] - first.a[2]) * t;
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
