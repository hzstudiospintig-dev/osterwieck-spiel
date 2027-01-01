// Wernigerode, „Mc Donaldo’s“: was man tun kann (31.12.2026) – am Tresen Burger, Pommes, Cola, Eis, Salat und Latte holen (alles in der Hand, für alle sichtbar), am Kiosk bestellen, im Drive-in
// am Bestellpunkt halten (Menü wird aufgenommen), an Fenster 1 zahlen (nur ein Hinweis, kein Geld), an Fenster 2 das Essen bekommen, automatische Schiebetüren am Eingang und zur Terrasse. Hinsetzen an Tischen und Bänken: Taste E (Sitzplätze stehen in Z.sitze).
// Fahrer brauchen keine Taste: Anhalten genügt (Taste E würde im Auto aussteigen). Kein Geldsystem.
import * as THREE from 'three';
import { kurzVon, autoLokal, tempoVon, leutePos, W } from './wernigerode_treff_leben.js';

const MENUES = [['Burger-Menü', W.BURGER], ['Pommes-Box', W.POMMES], ['Cola und Eis', W.COLA], ['Eis-Becher', W.EIS], ['Salat', W.SALAT], ['Latte', W.LATTE]];

export function mcLeben(Z, M, info) {
	const api = Z.api, essen = Z.wr.essen, teil = { info, name: 'mc' }, dyn = new THREE.Group(); dyn.name = 'mc-dyn';
	// ---------- Schiebetüren (Eingang NO, Terrassentür des Cafés): je zwei Flügel, innen vor der Wand
	const tglas = new THREE.MeshStandardMaterial({ color: 0x9fc0cc, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }), rahm = new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.6 });
	const tueren = info.tueren.map(t => ({ ...t, auf: 0, mitte: M.xz(t.u, t.v), fluegel: [-1, 1].map(s => {
		const g = new THREE.Group(), b = 0.95, glas = new THREE.Mesh(new THREE.BoxGeometry(b, 2.4, 0.03), tglas); glas.position.y = 1.22; g.add(glas);
		for (const [w, h, x, y] of [[0.06, 2.42, -b / 2 + 0.03, 1.22], [0.06, 2.42, b / 2 - 0.03, 1.22], [b, 0.08, 0, 2.39], [b, 0.1, 0, 0.07]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), rahm); r.position.set(x, y, 0); g.add(r); }
		g.rotation.y = M.ry + (t.achse === 'v' ? Math.PI / 2 : 0); dyn.add(g); return { g, s, b };
	}) }));
	// ---------- Drive-in (nur der Fahrer des eigenen Autos, ohne Taste)
	const d = { ph: 0, halt: 0, t: 0, wahl: 0, weg: 0 };
	const zahlen = info.fenster.find(f => f.name === 'zahlen'), ausgabe = info.fenster.find(f => f.name === 'ausgabe'), saeule = info.saeule;
	// ---------- Angebote
	let bestellt = 0;
	teil.angebot = p => {
		if (p.y > M.g + 1.6) return null; let best = null;
		const wahl = (abst, text, tue) => { if (!best || abst < best.abstand) best = { abstand: abst, text, tue, kurz: kurzVon(text) }; };
		const [u, v] = M.zurueck(p.x, p.z);
		for (const t of info.theke) { const dd = Math.hypot(p.x - t.x, p.z - t.z); const typ = { burger: W.BURGER, pommes: W.POMMES, getraenk: W.COLA, eis: W.EIS, salat: W.SALAT, kaffee: W.LATTE }[t.typ]; if (dd < 1.5 && essen.ware?.typ !== typ) wahl(dd, ['', '', '', '', 'Burger holen', 'Pommes holen', 'Cola holen', 'Eis holen', 'Salat holen', 'Latte holen'][typ] + (bestellt ? ' (Bestellung ' + bestellt + ')' : ''), () => { essen.nimm(typ); bestellt = 0; }); }
		for (const k of info.kioske) { const x = M.xz(k.u, k.v)[0], z = M.xz(k.u, k.v)[1], dd = Math.hypot(p.x - x, p.z - z); if (dd < 1.6) wahl(dd, 'Am Kiosk bestellen', () => { bestellt = 20 + Math.floor(Date.now() / 7000) % 80; api.kurzTipp('Bestellung ' + bestellt + ' aufgenommen. Gleich am Tresen abholen.', 2600); }); }
		void u; void v; return best;
	};
	// ---------- jedes Bild
	teil.hinzu = grp => { grp.add(dyn); };
	teil.update = (dt, jetzt, dist) => {
		dyn.visible = dist < 250; if (dist > 250) return;
		// Türen: auf, wenn jemand nah davor ist
		for (const t of tueren) {
			let nah = false; for (const q of leutePos(api)) if (Math.hypot(q.x - t.mitte[0], q.z - t.mitte[1]) < 3.0 && q.y < M.g + 2.2) { nah = true; break; }
			t.auf += ((nah ? 1 : 0) - t.auf) * Math.min(1, dt * 4);
			for (const f of t.fluegel) { const l = f.s * f.b * (0.5 + t.auf * 0.96), [x, z] = t.achse === 'v' ? M.xz(t.u, t.v + l) : M.xz(t.u + l, t.v); f.g.position.set(x, M.g + 0.13, z); }
		}
		// Drive-in
		const ich = api.ich, a = ich.imAuto >= 0 && ich.sitz === 0 ? api.fz?.(ich.imAuto) : null;
		if (!a || a.istHeli || a.istFlugzeug || a.istFlug) { d.ph = 0; d.halt = 0; return; }
		const [u, v] = M.zurueck(a.pos.x, a.pos.z); if (v < -6 || v > 12 || u < -40 || u > 36) { d.ph = 0; d.halt = 0; d.weg = 0; return; }          // außerhalb der Drive-in-Spur (sie läuft an der Südwestseite): von vorn
		const ruhig = tempoVon(a) < 0.7;
		if (d.ph === 0) {
			const dd = Math.hypot(a.pos.x - saeule.x, a.pos.z - saeule.z); d.halt = ruhig && dd < 3.4 ? d.halt + dt : 0;
			if (d.halt > 1.0) { d.wahl = Math.floor((Date.now() / 20000) % MENUES.length); d.ph = 1; d.halt = 0; api.kurzTipp('Willkommen bei Mc Donaldo’s! Bestellt: ' + MENUES[d.wahl][0] + '. Bitte zu Fenster 1 vorfahren.', 3600); }
		} else if (d.ph === 1 || d.ph === 2) {
			if (d.ph === 1) { const dz = Math.hypot(a.pos.x - zahlen.x, a.pos.z - zahlen.z); d.zhalt = ruhig && dz < 3.2 ? (d.zhalt || 0) + dt : 0; if (d.zhalt > 1.0) { d.ph = 2; d.zhalt = 0; api.kurzTipp('Danke! Dein Essen gibt es an Fenster 2.', 2800); } }
			const dd = Math.hypot(a.pos.x - ausgabe.x, a.pos.z - ausgabe.z); d.halt = ruhig && dd < 3.4 ? d.halt + dt : 0;
			if (d.halt > 1.3) { d.ph = 3; d.weg = 0; d.halt = 0; essen.nimm(MENUES[d.wahl][1]); api.kurzTipp('Bitte schön, dein Menü. Guten Appetit! (Beim Aussteigen in der Hand.)', 3400); }
		} else if (d.ph === 3) { d.weg += dt; if (u > 30 || d.weg > 40) { d.ph = 0; d.weg = 0; } }
		void autoLokal;
	};
	return teil;
}
