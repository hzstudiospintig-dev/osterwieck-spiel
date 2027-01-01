// Maulwurfsalarm: baut die Riesenhalle „Stollen 7“ aus der Karte (karte.js). Alles Feste steckt in vier Geometrien (Boden/Wände/Decke,
// Einrichtung, Schilder, Ausbau) = vier Zeichenaufrufe, zusammen unter 20 000 Dreiecke. Beweglich sind nur die Marken über Stationen und
// Schalttafeln, das Tor der Einfahrt und die Wichtel.
import * as THREE from 'three';
import { Bau, baueStoff, toene, EBENE } from './stoff.js';
import * as K from './karte.js';

const WAND_UNTEN = 0x565c66, WAND_OBEN = 0x767d88, DECKE = 0x30343b, GANG_BODEN = 0x5a5f66, GANG_STREIF = 0x9a9fa6, LAMPE = 0xfff1cc, HOLZ = 0x6e5236;
const ART_FARBE = { frequenz: 0x5ad0ff, code: 0x9be07a, kurbel: 0xffb04a, ventile: 0x7ad6c8, leitungen: 0xff7a7a, druck: 0xc9a0ff, folge: 0xffe066, warten: 0x6aa8ff, sortieren: 0xe8c9a0, packen: 0xd9a066 };

const G = { kasten: new THREE.BoxGeometry(1, 1, 1), zyl: new THREE.CylinderGeometry(1, 1, 1, 14), halb: new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), okta: new THREE.OctahedronGeometry(1) };
const bodenFarbe = (cx, cz) => { const n = K.raumNrBei(cx, cz); return n >= 0 ? K.RAEUME[n].boden : K.zelleBei(cx, cz) === 2 ? 0x7d7340 : GANG_BODEN; };
const streifFarbe = (cx, cz) => { const n = K.raumNrBei(cx, cz); return n >= 0 ? K.RAEUME[n].streif : GANG_STREIF; };

// Boden, Decke, Wände: aus dem Zellenraster, gleiche Nachbarn zu langen Flächen zusammengefasst
function baueGrund() {
	const b = new Bau();
	for (let z = 0; z < K.T; z++) for (let x = 0; x < K.B;) {
		if (!K.zelleBei(x, z)) { x++; continue; }
		const f = bodenFarbe(x, z), h = K.hoeheBei(x, z), x0 = x;
		while (x < K.B && K.zelleBei(x, z) && bodenFarbe(x, z) === f && K.hoeheBei(x, z) === h) x++;
		b.viereck([x0, 0, z + 1], [x, 0, z + 1], [x, 0, z], [x0, 0, z], [0, 1, 0], f);
		b.viereck([x0, h, z], [x, h, z], [x, h, z + 1], [x0, h, z + 1], [0, -1, 0], DECKE);
	}
	// Wand an der Kante einer Bodenzelle zum Nachbarn (dx, dz): ganz (Fels dahinter) oder nur der Sturz über einem niedrigeren Durchgang
	const spanne = (cx, cz, dx, dz) => {
		if (!K.zelleBei(cx, cz)) return null;
		const h = K.hoeheBei(cx, cz);
		if (!K.zelleBei(cx + dx, cz + dz)) return [0, h, streifFarbe(cx, cz)];
		const hn = K.hoeheBei(cx + dx, cz + dz); return hn < h ? [hn, h, 0] : null;
	};
	const flaeche = (a0, a1, fest, quer, vor, y0, y1, farbe) => { // quer = Wand läuft entlang x; vor = zeigt in +Richtung
		if (quer) { if (vor) b.viereck([a0, y0, fest], [a1, y0, fest], [a1, y1, fest], [a0, y1, fest], [0, 0, 1], farbe); else b.viereck([a1, y0, fest], [a0, y0, fest], [a0, y1, fest], [a1, y1, fest], [0, 0, -1], farbe); }
		else if (vor) b.viereck([fest, y0, a1], [fest, y0, a0], [fest, y1, a0], [fest, y1, a1], [1, 0, 0], farbe); else b.viereck([fest, y0, a0], [fest, y0, a1], [fest, y1, a1], [fest, y1, a0], [-1, 0, 0], farbe);
	};
	const wand = (a0, a1, fest, quer, vor, s) => {
		if (s[0] > 0) { flaeche(a0, a1, fest, quer, vor, s[0], s[1], WAND_OBEN); return; }
		flaeche(a0, a1, fest, quer, vor, 0, 0.9, WAND_UNTEN); flaeche(a0, a1, fest, quer, vor, 0.9, 1.15, s[2]); flaeche(a0, a1, fest, quer, vor, 1.15, s[1], WAND_OBEN);
	};
	const gleich = (p, q) => !!p && !!q && p[0] === q[0] && p[1] === q[1] && p[2] === q[2];
	for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
		const quer = dz !== 0, n1 = quer ? K.T : K.B, n2 = quer ? K.B : K.T;
		for (let i = 0; i < n1; i++) for (let j = 0; j < n2;) {
			const s = quer ? spanne(j, i, dx, dz) : spanne(i, j, dx, dz);
			if (!s) { j++; continue; }
			const j0 = j; while (j < n2 && gleich(s, quer ? spanne(j, i, dx, dz) : spanne(i, j, dx, dz))) j++;
			wand(j0, j, i + (dx + dz > 0 ? 1 : 0), quer, dx + dz < 0, s);
		}
	}
	return b;
}

// Ausbau: Deckenlampen, Türstöcke (Holzrahmen) in den Gängen, Rohre, Gleise – nur Schmuck, sperrt nicht
function baueAusbau() {
	const b = new Bau();
	const lampe = (x, z, h, lx, lz) => { b.viereck([x - lx, h - 0.03, z - lz], [x + lx, h - 0.03, z - lz], [x + lx, h - 0.03, z + lz], [x - lx, h - 0.03, z + lz], [0, 1, 0], LAMPE); b.kasten(x - lx - 0.06, h - 0.1, z - lz - 0.06, x + lx + 0.06, h - 0.035, z + lz + 0.06, 0x22252b, 'u'); };
	for (const r of K.RAEUME) { const [x0, z0, x1, z1] = r.r; for (let x = x0 + 3; x < x1 - 1; x += 6) for (let z = z0 + 3; z < z1 - 1; z += 5) lampe(x, z, r.h, 1.1, 0.22); }
	for (const g of K.GAENGE) {
		const [x0, z0, x1, z1] = g.r, lang = x1 - x0 >= z1 - z0, L = lang ? x1 - x0 : z1 - z0, br = lang ? z1 - z0 : x1 - x0, m = lang ? (z0 + z1) / 2 : (x0 + x1) / 2;
		for (let s = 2; s < L; s += 8) { const a = (lang ? x0 : z0) + s; if (lang) lampe(a, m, K.GANG_H, 0.6, 0.14); else lampe(m, a, K.GANG_H, 0.14, 0.6); }
		// Türstöcke: zwei Stempel und eine Kappe alle 4 m (nur wo kein Raum und kein kreuzender Gang den Rahmen durchschneidet)
		for (let s = 1; s < L; s += 4) {
			const a = (lang ? x0 : z0) + s, p0 = lang ? z0 : x0, p1 = p0 + br;
			const zelle = (q, dq) => lang ? K.zelleBei(Math.floor(a), q + dq) : K.zelleBei(q + dq, Math.floor(a));
			if (zelle(p0, -1) || zelle(p1 - 1, 1) || (lang ? K.raumNrBei(Math.floor(a), p0) : K.raumNrBei(p0, Math.floor(a))) >= 0) continue;
			const k = (u0, u1, y0, y1) => lang ? b.kasten(a - 0.09, y0, u0, a + 0.09, y1, u1, HOLZ, 'u') : b.kasten(u0, y0, a - 0.09, u1, y1, a + 0.09, HOLZ, 'u');
			k(p0, p0 + 0.16, 0, K.GANG_H - 0.18); k(p1 - 0.16, p1, 0, K.GANG_H - 0.18); k(p0, p1, K.GANG_H - 0.18, K.GANG_H);
		}
		// Rohr unter der Decke der vier langen Strecken
		if (L > 30) { if (lang) b.kasten(x0, K.GANG_H - 0.42, z0 + 0.2, x1, K.GANG_H - 0.3, z0 + 0.32, 0x7a4a2a, ''); else b.kasten(x0 + 0.2, K.GANG_H - 0.42, z0, x0 + 0.32, K.GANG_H - 0.3, z1, 0x7a4a2a, ''); }
	}
	// Gleise im Lorenbahnhof und hinaus bis zur Südstrecke
	for (const x of [51.5, 52.5, 63, 64]) b.kasten(x - 0.04, 0, 64, x + 0.04, 0.07, 77, 0x8a8f96, 'u');
	for (let z = 64.5; z < 77; z += 0.9) { b.kasten(51.2, 0, z, 52.8, 0.04, z + 0.18, HOLZ, 'u'); b.kasten(62.7, 0, z, 64.3, 0.04, z + 0.18, HOLZ, 'u'); }
	return b;
}

// Einrichtung: Kisten, Maschinen, Tanks, Stationen, Schalttafeln, Schachtklappen, Glocke, Bedienpunkte der Einfahrt
function baueEinrichtung() {
	const b = new Bau();
	for (const [x0, z0, x1, z1, h, f, art] of K.KISTEN) {
		const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
		if (art === 'tisch' || art === 'bank' || art === 'pult') { // Platte auf Beinen bzw. Sockel
			b.kasten(x0, h - 0.08, z0, x1, h, z1, f, ''); b.kasten(x0 + 0.1, 0, z0 + 0.1, x1 - 0.1, h - 0.08, z1 - 0.1, toene(f, -0.35), 'ou');
			if (art === 'pult') for (let x = x0 + 0.6; x < x1 - 0.5; x += 1.4) b.teil(G.kasten, 0x5ad0ff, x + 0.35, h + 0.28, mz, -0.35, 0, 0, 1.0, 0.5, 0.05);
			if (art === 'tisch') { b.teil(G.zyl, 0x7ad6c8, mx - 0.6, h + 0.14, mz, 0, 0, 0, 0.09, 0.28, 0.09); b.teil(G.kasten, 0x30343a, mx + 0.5, h + 0.1, mz, 0, 0.3, 0, 0.4, 0.2, 0.3); }
		} else if (art === 'bett') { b.kasten(x0, 0.35, z0, x1, h, z1, f, ''); b.kasten(x0, 0, z0, x1, 0.35, z1, 0x8a8f96, 'ou'); b.kasten(x0 + 0.2, h, z0 + 0.1, x1 - 0.2, h + 0.12, z0 + 0.6, 0xffffff, 'u'); }
		else if (art === 'lore') { // Kipplore: Mulde auf Fahrgestell mit Rädern, Erzhaufen
			b.kasten(x0 + 0.1, 0.45, z0, x1 - 0.1, h, z1, f, 'o'); b.kasten(x0 + 0.3, 0.2, z0 + 0.2, x1 - 0.3, 0.45, z1 - 0.2, 0x2c2f36, 'o');
			for (const z of [z0 + 0.5, z1 - 0.5]) for (const x of [x0 + 0.25, x1 - 0.25]) b.teil(G.zyl, 0x2c2f36, x, 0.22, z, 0, 0, Math.PI / 2, 0.22, 0.1, 0.22);
			b.teil(G.halb, 0x8a7f72, mx, h - 0.1, mz, 0, 0, 0, (x1 - x0) / 2 - 0.2, 0.4, (z1 - z0) / 2 - 0.1);
		} else if (art === 'generator') { // Maschinenblock mit Warnstreifen, Lüftungsgitter und Schornstein
			b.kasten(x0, 0, z0, x1, h, z1, f); b.kasten(x0 - 0.03, 0.9, z0 - 0.03, x1 + 0.03, 1.1, z1 + 0.03, 0xf0c81e, 'ou');
			b.teil(G.zyl, 0x3a3d44, mx, h + 0.5, mz, 0, 0, 0, 0.35, 1.0, 0.35); b.kasten(x0 + 0.4, 1.4, z0 - 0.04, x1 - 0.4, 2.0, z0, 0x2c2f36, ''); b.kasten(x0 + 0.4, 1.4, z1, x1 - 0.4, 2.0, z1 + 0.04, 0x2c2f36, '');
		} else if (art === 'luefter') { // Lüftergehäuse mit Rad
			b.kasten(x0, 0, z0, x1, h, z1, f); b.teil(G.zyl, 0x2c2f36, mx, 1.9, z1 + 0.03, Math.PI / 2, 0, 0, 1.4, 0.08, 1.4);
			for (let i = 0; i < 6; i++) b.teil(G.kasten, 0xc9d2d8, mx, 1.9, z1 + 0.09, 0, 0, i * Math.PI / 6, 2.6, 0.2, 0.03);
		} else if (art === 'spind') { b.kasten(x0, 0, z0, x1, h, z1, f); for (let z = z0 + 1; z < z1; z += 1) b.kasten(x1, 0.1, z - 0.02, x1 + 0.02, h - 0.1, z + 0.02, 0x2c2f36, ''); }
		else if (art === 'korb') { // Förderkorb: Gitterkäfig mit gelbem Rahmen
			b.kasten(x0, 0, z0, x1, 0.12, z1, 0x3a3d44, 'u'); b.kasten(x0, h - 0.15, z0, x1, h, z1, 0xf0c81e, '');
			for (let z = z0; z <= z1 + 0.01; z += 0.5) b.kasten(x0 - 0.02, 0.12, z - 0.03, x0 + 0.04, h - 0.15, z + 0.03, f, 'ou');
			for (let x = x0; x <= x1 + 0.01; x += 0.5) for (const z of [z0, z1]) b.kasten(x - 0.03, 0.12, z - 0.03, x + 0.03, h - 0.15, z + 0.03, f, 'ou');
			b.kasten(x0 + 0.3, 0.12, z0 + 0.3, x1 - 0.1, h - 0.15, z1 - 0.3, 0x1c1e22, 'ou');
		} else if (art === 'fass') { for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [0, 0.45]]) { b.teil(G.zyl, f, mx + dx, h / 2, mz + dz, 0, 0, 0, 0.42, h, 0.42); b.teil(G.zyl, 0x2c2f36, mx + dx, h * 0.7, mz + dz, 0, 0, 0, 0.435, 0.06, 0.435); } }
		else { b.kasten(x0, 0, z0, x1, h, z1, f); b.kasten(x0 - 0.02, h * 0.45, z0 - 0.02, x1 + 0.02, h * 0.55, z1 + 0.02, toene(f, -0.4), 'ou'); } // Kiste mit Band
	}
	for (const [x, z, r, h, f, art] of K.SAEULEN) {
		if (art === 'tisch') { b.teil(G.zyl, f, x, h - 0.05, z, 0, 0, 0, r, 0.1, r); b.teil(G.zyl, toene(f, -0.4), x, (h - 0.1) / 2, z, 0, 0, 0, 0.35, h - 0.1, 0.35); }
		else { b.teil(G.zyl, f, x, h / 2, z, 0, 0, 0, r, h, r); b.teil(G.halb, f, x, h, z, 0, 0, 0, r, 0.5, r); b.teil(G.zyl, 0xd9dee2, x, 1.2, z, 0, 0, 0, r + 0.03, 0.12, r + 0.03); }
	}
	// Alarmglocke auf dem Tisch: Messingglocke über rotem Sockel
	b.teil(G.zyl, 0xb0201c, K.GLOCKE.x, 1.02, K.GLOCKE.z, 0, 0, 0, 0.42, 0.14, 0.42).teil(G.halb, 0xf2c230, K.GLOCKE.x, 1.09, K.GLOCKE.z, 0, 0, 0, 0.3, 0.34, 0.3).teil(G.zyl, 0x30343a, K.GLOCKE.x, 1.46, K.GLOCKE.z, 0, 0, 0, 0.05, 0.08, 0.05);
	// Gerät an der Wand: Kasten, Drehung r, v = Versatz nach vorn (zur Raumseite)
	const anWand = (s, f, br, y, h, t, v = 0, kipp = 0) => b.teil(G.kasten, f, s.x + Math.sin(s.r) * (v - 0.5 + t / 2), y, s.z + Math.cos(s.r) * (v - 0.5 + t / 2), kipp, s.r, 0, br, h, t);
	for (const s of K.STATIONEN) { // Pult mit schrägem Bildschirm in der Farbe des Minispiels
		anWand(s, 0x3d424b, 1.0, 0.45, 0.9, 0.5); anWand(s, 0x23262c, 1.0, 1.35, 0.9, 0.12);
		anWand(s, ART_FARBE[s.art] || 0xffffff, 0.8, 1.38, 0.62, 0.04, 0.12); anWand(s, 0x23262c, 0.9, 0.94, 0.08, 0.34, 0.24, -0.5);
	}
	for (const sab of Object.values(K.SABOTAGEN)) for (const t of sab.tafeln) { // Schaltschrank: rot mit gelbem Warnstreifen
		anWand(t, 0xa0241e, 0.9, 1.0, 1.7, 0.3); anWand(t, 0xf0c81e, 0.9, 1.5, 0.14, 0.02, 0.3); anWand(t, 0x23262c, 0.6, 0.95, 0.6, 0.02, 0.3);
	}
	for (const s of K.SCHAECHTE) { // Schachtklappe: Rahmen und Gitterstäbe im Boden
		b.kasten(s.x - 0.65, 0, s.z - 0.65, s.x + 0.65, 0.05, s.z + 0.65, 0x23262c, 'u');
		for (let i = -2; i <= 2; i++) b.kasten(s.x - 0.55, 0.05, s.z + i * 0.24 - 0.05, s.x + 0.55, 0.075, s.z + i * 0.24 + 0.05, 0x8a8f96, 'u');
	}
	// Einfahrt: Spiegel an der Garderobe, Starttafel
	b.teil(G.kasten, 0xbfe4f2, 93.32, 1.3, 8, 0, 0, 0, 0.03, 1.6, 1.2);
	anWand(K.LOBBY.tafel, 0x23262c, 2.4, 1.6, 1.5, 0.1); anWand(K.LOBBY.tafel, 0x49d07a, 2.2, 1.6, 1.3, 0.02, 0.1);
	return b;
}

// Schilder: Raumnamen über jeder Tür (zur Gangseite) und als Würfel unter der Decke in der Raummitte. Ein Bild für alle Namen.
function baueSchilder() {
	const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d');
	x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 34px system-ui, "Segoe UI", sans-serif';
	K.RAEUME.forEach((r, i) => {
		const u = (i % 4) * 256, v = Math.floor(i / 4) * 64;
		x.fillStyle = '#14171c'; x.fillRect(u, v, 256, 64); x.fillStyle = '#' + r.streif.toString(16).padStart(6, '0'); x.fillRect(u, v + 54, 256, 10); x.fillRect(u, v, 256, 4);
		x.fillStyle = '#ffffff'; x.fillText(r.name, u + 128, v + 30, 240);
	});
	const bild = new THREE.CanvasTexture(c); bild.colorSpace = THREE.SRGBColorSpace; bild.anisotropy = 4;
	const b = new Bau(), uvVon = i => { const u = (i % 4) / 4, v = 1 - Math.floor(i / 4) / 4; return [u, v - 0.25, u + 0.25, v]; };
	K.RAEUME.forEach((r, i) => {
		const [x0, z0, x1, z1] = r.r, uv = uvVon(i), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, y0 = Math.min(r.h - 1.1, 3.1), y1 = y0 + 0.6, w = 1.2;
		// Würfel in der Raummitte: vier Seiten
		b.viereck([mx - w, y0, mz + w], [mx + w, y0, mz + w], [mx + w, y1, mz + w], [mx - w, y1, mz + w], [0, 1, 0], 0xffffff, uv);
		b.viereck([mx + w, y0, mz - w], [mx - w, y0, mz - w], [mx - w, y1, mz - w], [mx + w, y1, mz - w], [0, 1, 0], 0xffffff, uv);
		b.viereck([mx + w, y0, mz + w], [mx + w, y0, mz - w], [mx + w, y1, mz - w], [mx + w, y1, mz + w], [0, 1, 0], 0xffffff, uv);
		b.viereck([mx - w, y0, mz - w], [mx - w, y0, mz + w], [mx - w, y1, mz + w], [mx - w, y1, mz - w], [0, 1, 0], 0xffffff, uv);
		// über jeder Tür (Kante Raumzelle ↔ Gangzelle), Schrift zur Gangseite
		const tuer = (fest, a0, a1, quer, vor) => { // vor: Gang liegt in +Richtung
			const m = (a0 + a1) / 2, d = vor ? 0.04 : -0.04, ya = K.GANG_H - 0.62, yb = K.GANG_H - 0.12, h = Math.min(0.95, (a1 - a0) / 2);
			if (quer) { if (vor) b.viereck([m - h, ya, fest + d], [m + h, ya, fest + d], [m + h, yb, fest + d], [m - h, yb, fest + d], [0, 1, 0], 0xffffff, uv); else b.viereck([m + h, ya, fest + d], [m - h, ya, fest + d], [m - h, yb, fest + d], [m + h, yb, fest + d], [0, 1, 0], 0xffffff, uv); }
			else if (vor) b.viereck([fest + d, ya, m + h], [fest + d, ya, m - h], [fest + d, yb, m - h], [fest + d, yb, m + h], [0, 1, 0], 0xffffff, uv); else b.viereck([fest + d, ya, m - h], [fest + d, ya, m + h], [fest + d, yb, m + h], [fest + d, yb, m - h], [0, 1, 0], 0xffffff, uv);
		};
		const gang = (cx, cz) => K.zelleBei(cx, cz) && K.raumNrBei(cx, cz) < 0;
		for (const [zz, dz] of [[z0, -1], [z1 - 1, 1]]) for (let cx = x0; cx < x1;) { if (!gang(cx, zz + dz)) { cx++; continue; } const a = cx; while (cx < x1 && gang(cx, zz + dz)) cx++; tuer(dz > 0 ? z1 : z0, a, cx, true, dz > 0); }
		for (const [xx, dx] of [[x0, -1], [x1 - 1, 1]]) for (let cz = z0; cz < z1;) { if (!gang(xx + dx, cz)) { cz++; continue; } const a = cz; while (cz < z1 && gang(xx + dx, cz)) cz++; tuer(dx > 0 ? x1 : x0, a, cz, false, dx > 0); }
	});
	return { bau: b, bild };
}

// ort = Vector3: Ecke (0, 0, 0) der Karte in der Welt. Rückgabe: Gruppe, Marken, Tor, Zahlen.
export function baueHalle(ort) {
	const gruppe = new THREE.Group(); gruppe.name = 'maulwurf-halle'; gruppe.position.copy(ort);
	const grund = baueGrund(), ausbau = baueAusbau(), einr = baueEinrichtung(), schild = baueSchilder();
	const stoffGrund = baueStoff({ muster: true }), stoff = baueStoff(), stoffSchild = baueStoff({ bild: schild.bild });
	gruppe.add(grund.netz(stoffGrund), ausbau.netz(stoff), einr.netz(stoff), schild.bau.netz(stoffSchild));
	// Marken: schwebende Rauten über den Stationen (gelb = meine Aufgabe) und Schalttafeln (rot = Sabotage reparieren)
	const raute = farbe => { const bb = new Bau(); bb.teil(G.okta, farbe, 0, 0, 0, 0, 0, 0, 0.2, 0.32, 0.2); return bb.fertig(); };
	const gelb = raute(0xffd21e), rot = raute(0xff3a2a), gruen = raute(0x49d07a);
	const marke = (geo, p) => { const m = new THREE.Mesh(geo, stoff); m.layers.set(EBENE); m.position.set(p.x, 2.25, p.z); m.visible = false; gruppe.add(m); return m; };
	const marken = K.STATIONEN.map(s => marke(gelb, K.davor(s, 0.25)));
	const tafelMarken = {}; for (const [n, sab] of Object.entries(K.SABOTAGEN)) tafelMarken[n] = sab.tafeln.map(t => marke(rot, K.davor(t, 0.25)));
	const lobbyMarken = Object.values(K.LOBBY).map(p => marke(gruen, K.davor(p, 0.25)));
	const glockenMarke = marke(rot, K.GLOCKE); glockenMarke.position.y = 2.0;
	// Tor der Einfahrt: Gitter in der Schleuse, nur in der Runde zu sehen
	const t = new Bau(); for (let x = 100.1; x < 102; x += 0.3) t.kasten(x - 0.04, 0, 19.5, x + 0.04, K.GANG_H, 19.58, 0xf0c81e, 'ou');
	for (const y of [0.5, 1.5, 2.5]) t.kasten(100, y - 0.05, 19.48, 102, y + 0.05, 19.6, 0x30343a, '');
	const tor = t.netz(stoff); tor.visible = false; gruppe.add(tor);
	gruppe.updateMatrixWorld(true);
	return { gruppe, marken, tafelMarken, lobbyMarken, glockenMarke, tor, dreiecke: grund.dreiecke + ausbau.dreiecke + einr.dreiecke + schild.bau.dreiecke };
}
