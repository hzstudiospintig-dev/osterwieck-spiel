// Karte (Taste M, Karten-Knopf am Handy, LB am Controller): Vollbild-Draufsicht auf die ganze Spielwelt.
// Bild: daten/karte/karte.jpg (gebaut von werkzeug/baue_karte.py aus den kleinen Luftbild-Kacheln, Norden oben, Maßstab in karte.json).
// Weit hineingezoomt lädt die Karte zusätzlich die Luftbild-Kacheln b_<i>_<j>_k.jpg (je 250 m) nach, dann wird es schärfer.
// Gezeigt werden: du (Pfeil mit Blickrichtung), Mitspieler (Punkte mit Namen), Orte zum Mitmachen (karte_orte.js), Landebahn, Startbogen am Markt, die Rennstrecken.
// Bedienung: Ziehen/Finger = verschieben · Mausrad/zwei Finger/+ − = zoomen · M/Esc = zu · Controller: linker Stick verschieben,
// RT/LT oder Steuerkreuz hoch/runter zoomen, A = auf mich, Y = ganze Karte, B/LB = zu (siehe bedieneController in main.js).
import { zeichneOrte } from './karte_orte.js'; // Ortsliste: neue Orte dort eintragen
import { BAHN } from './flugplatz.js';
import { bodenBild } from './quelle.js';
const el = id => document.getElementById(id);
const FARBEN = { a: '#35ff9a', b: '#ffc83a', c: '#5ab0ff', d: '#ff5ad1', e: '#ff8a3a', f: '#b98aff' }; // d–f: Driftstrecken
const DETAIL_AB = 0.42;       // ab so vielen Bildpunkten je Meter kommen die Nah-Kacheln dazu
const MITTE_AB = 0.09;        // darunter reicht die Übersicht (10 m je Bildpunkt); dazwischen die 2-km-Bilder der Fernwelt (2 m je Bildpunkt)
const MAX_MASS = 1.8;         // stärkster Zoom (Bildpunkte je Meter); die Nah-Kacheln haben ca. 2,05
const PARALLEL = 6;           // so viele Kacheln gleichzeitig laden
const BEHALTEN = 220;         // so viele Nah-Kacheln bleiben im Speicher

export function starteKarte({ ich, fz, andere, rennen, kurzTipp }) {
	const k = { offen: false, folgen: true, zuZeit: 0 };
	let meta = null, bild = null, laedt = null;
	const kacheln = new Map();       // "i_j" → { img, ok }
	let unterwegs = 0, cx = 0, cz = 0, mass = 0.45, B = 0, H = 0, ctx = null, laufId = 0;

	// ---------- Oberfläche ----------
	const wurzel = document.createElement('div'); wurzel.id = 'karte'; wurzel.hidden = true;
	const leinwand = document.createElement('canvas'); wurzel.appendChild(leinwand);
	const leiste = document.createElement('div'); leiste.className = 'kaLeiste';
	const knopf = (text, titel, tue) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.title = titel; b.setAttribute('aria-label', titel); b.addEventListener('click', tue); leiste.appendChild(b); return b; };
	knopf('Auf mich', 'Karte auf meine Position', () => k.mitte());
	knopf('Ganze Karte', 'ganze Karte zeigen', () => k.ganz());
	knopf('+', 'hineinzoomen', () => k.zoomen(1.5));
	knopf('−', 'herauszoomen', () => k.zoomen(1 / 1.5));
	knopf('✕', 'Karte schließen', () => k.schliesse());
	const hinweis = document.createElement('div'); hinweis.className = 'kaHinweis';
	const legende = document.createElement('div'); legende.className = 'kaLegende';
	wurzel.append(leiste, hinweis, legende);
	document.body.appendChild(wurzel);
	legende.innerHTML = '<span><i style="background:#ff4d3d"></i>du</span><span><i style="background:#4da3ff"></i>Mitspieler</span><span><i style="background:#fff;border:2px solid #d8232a"></i>Startbogen (Rennen)</span>'
		+ '<span><i class="li" style="background:' + FARBEN.a + '"></i>Strecke a</span><span><i class="li" style="background:' + FARBEN.b + '"></i>b</span><span><i class="li" style="background:' + FARBEN.c + '"></i>c</span><span><i class="li" style="background:' + FARBEN.d + '"></i>Drift d, e, f</span><span><i style="background:#0b5fc4"></i>Orte zum Mitmachen</span><small class="kaMaus">Ziehen: verschieben · Rad: zoomen · M/Esc: zu</small>';
	wurzel.addEventListener('contextmenu', e => e.preventDefault());

	// ---------- Daten laden ----------
	function ladeKarte() {
		if (laedt) return laedt;
		laedt = fetch('daten/karte/karte.json').then(r => r.json()).then(m => new Promise((ja, nein) => {
			meta = m; meta.da = new Set(m.kacheln.map(([i, j]) => i + '_' + j));
			const b = new Image(); b.onload = () => { bild = b; ja(); }; b.onerror = () => nein(new Error('karte.jpg fehlt'));
			b.src = 'daten/karte/karte.jpg';
		})).catch(e => { laedt = null; console.warn('Karte:', e); hinweis.textContent = 'Karte konnte nicht geladen werden.'; });
		return laedt;
	}
	// Mittelstufe: Luftbild-Blöcke der Fernwelt (2 × 2 km), höchstens 48 im Speicher
	const bloecke = new Map(); let fernListe = null;
	function block(i, j) {
		if (!fernListe) { fernListe = new Set(); fetch('daten/fern/index.json').then(r => r.json()).then(d => { for (const [a, b] of d.bloecke) fernListe.add(a + '_' + b); fernListe.b = d.block; }).catch(() => {}); return null; }
		const n = i + '_' + j; let t = bloecke.get(n); if (t) { bloecke.delete(n); bloecke.set(n, t); return t.ok ? t.img : null; }
		if (unterwegs >= PARALLEL || !fernListe.has(n)) return null;
		t = { img: new Image(), ok: false }; bloecke.set(n, t); unterwegs++;
		t.img.onload = () => { // am Kartenrand: Felder ohne Kachel sind im Bild nur grün gefüllt → ausschneiden
			unterwegs--; const leer = []; for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) if (!meta.da.has((i * 8 + a) + '_' + (j * 8 + b))) leer.push([a, b]);
			if (leer.length) { const c = document.createElement('canvas'), s = t.img.width / 8; c.width = c.height = t.img.width; const x = c.getContext('2d'); x.drawImage(t.img, 0, 0); for (const [a, b] of leer) x.clearRect(a * s, b * s, s, s); t.img = c; }
			t.ok = true;
		}; t.img.onerror = () => { unterwegs--; }; t.img.src = `daten/fern/${n}.jpg`;
		if (bloecke.size > 48) bloecke.delete(bloecke.keys().next().value);
		return null;
	}
	function kachel(i, j) { // Nah-Kachel holen (lädt im Hintergrund); null = noch nicht da
		const n = i + '_' + j; let t = kacheln.get(n);
		if (t) return t.ok ? t.img : null;
		if (unterwegs >= PARALLEL || !meta.da.has(n)) return null;
		t = { img: new Image(), ok: false }; kacheln.set(n, t); unterwegs++;
		t.img.onload = () => { t.ok = true; unterwegs--; }; t.img.onerror = () => { unterwegs--; };
		t.img.src = bodenBild(i, j, true);
		if (kacheln.size > BEHALTEN) { for (const [kn, kt] of kacheln) { if (kacheln.size <= BEHALTEN * 0.8) break; if (kt.ok) kacheln.delete(kn); } }
		return null;
	}

	// ---------- Ansicht ----------
	const welt = { b: () => meta.breite * meta.mpp, h: () => meta.hoehe * meta.mpp };
	const minMass = () => Math.min(B / welt.b(), H / welt.h()) * 0.98;
	const begrenze = () => {
		mass = Math.max(minMass(), Math.min(MAX_MASS, mass));
		const x0 = meta.x0, x1 = meta.x0 + welt.b(), z0 = meta.z0, z1 = meta.z0 + welt.h();
		cx = Math.max(x0, Math.min(x1, cx)); cz = Math.max(z0, Math.min(z1, cz));
	};
	const aufX = x => B / 2 + (x - cx) * mass, aufY = z => H / 2 + (z - cz) * mass;
	const heading = () => { const a = fz(ich.imAuto); return a && typeof a.richtung === 'number' ? a.richtung : ich.blick; };
	k.zoomen = (f, px = B / 2, py = H / 2) => { // um einen Bildschirmpunkt herum zoomen
		if (!meta) return;
		const wx = cx + (px - B / 2) / mass, wz = cz + (py - H / 2) / mass;
		mass = Math.max(minMass(), Math.min(MAX_MASS, mass * f));
		cx = wx - (px - B / 2) / mass; cz = wz - (py - H / 2) / mass; begrenze();
	};
	k.verschiebe = (dx, dz) => { k.folgen = false; cx += dx / mass; cz += dz / mass; if (meta) begrenze(); }; // dx, dz in Bildschirmpunkten
	k.mitte = () => { k.folgen = true; if (meta) { mass = Math.max(mass, 0.4); cx = ich.pos.x; cz = ich.pos.z; begrenze(); } };
	k.ganz = () => { k.folgen = false; if (meta) { mass = minMass(); cx = meta.x0 + welt.b() / 2; cz = meta.z0 + welt.h() / 2; begrenze(); } };

	// ---------- Zeichnen ----------
	function pfeil(g, x, y, winkel, farbe, gross) {
		g.save(); g.translate(x, y); g.rotate(Math.PI - winkel);
		const s = gross ? 15 : 10;
		g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.8); g.lineTo(0, s * 0.35); g.lineTo(-s * 0.72, s * 0.8); g.closePath();
		g.fillStyle = farbe; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke(); g.restore();
	}
	function beschrifte(g, text, x, y) {
		g.font = '600 13px system-ui,sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.75)';
		g.strokeText(text, x, y); g.fillStyle = '#fff'; g.fillText(text, x, y);
	}
	function zeichne() {
		if (!meta || !bild) { ctx.fillStyle = '#101820'; ctx.fillRect(0, 0, B, H); ctx.fillStyle = '#fff'; ctx.font = '16px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Karte lädt …', B / 2, H / 2); return; }
		const g = ctx, d = window.devicePixelRatio || 1;
		g.setTransform(d, 0, 0, d, 0, 0);
		if (k.folgen) { cx = ich.pos.x; cz = ich.pos.z; begrenze(); }
		g.fillStyle = '#161c22'; g.fillRect(0, 0, B, H);
		g.imageSmoothingQuality = 'high';
		g.drawImage(bild, aufX(meta.x0), aufY(meta.z0), welt.b() * mass, welt.h() * mass);
		if (mass >= MITTE_AB) { // 2-km-Bilder über die Übersicht legen
			const F = 2000, i0 = Math.floor((cx - B / 2 / mass) / F), i1 = Math.floor((cx + B / 2 / mass) / F), j0 = Math.floor((cz - H / 2 / mass) / F), j1 = Math.floor((cz + H / 2 / mass) / F);
			if ((i1 - i0 + 1) * (j1 - j0 + 1) <= 90) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const t = block(i, j); if (t) g.drawImage(t, aufX(i * F), aufY(j * F), F * mass + 0.6, F * mass + 0.6); }
		}
		if (mass >= DETAIL_AB) { // Nah-Kacheln über die Übersicht legen
			const K = meta.kachel, i0 = Math.floor((cx - B / 2 / mass) / K), i1 = Math.floor((cx + B / 2 / mass) / K);
			const j0 = Math.floor((cz - H / 2 / mass) / K), j1 = Math.floor((cz + H / 2 / mass) / K);
			if ((i1 - i0 + 1) * (j1 - j0 + 1) <= 160) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
				const t = kachel(i, j); if (t) g.drawImage(t, aufX(i * K), aufY(j * K), K * mass + 0.6, K * mass + 0.6);
			}
		}
		// Raster: alle Kilometer ein feiner Strich, damit man Entfernungen schätzen kann
		g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1; g.beginPath();
		const km = 1000, xa = Math.floor((cx - B / 2 / mass) / km) * km, xe = cx + B / 2 / mass, za = Math.floor((cz - H / 2 / mass) / km) * km, ze = cz + H / 2 / mass;
		for (let x = xa; x <= xe; x += km) { g.moveTo(Math.round(aufX(x)) + .5, 0); g.lineTo(Math.round(aufX(x)) + .5, H); }
		for (let z = za; z <= ze; z += km) { g.moveTo(0, Math.round(aufY(z)) + .5); g.lineTo(B, Math.round(aufY(z)) + .5); }
		g.stroke();
		// Landebahn und Vorfeld (stehen nicht im Luftbild)
		for (const p of [BAHN.ecken, BAHN.vorfeld]) { g.beginPath(); p.forEach(([x, z], n) => n ? g.lineTo(aufX(x), aufY(z)) : g.moveTo(aufX(x), aufY(z))); g.closePath(); g.fillStyle = '#5b5e63'; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke(); }
		// Rennstrecken und Startbogen
		const r = rennen(), belegt = []; // belegt: Textkästen, damit sich Namen nicht überdecken
		if (r) {
			const aktiv = r.state?.phase && r.state.phase !== 'aus' ? r.state.s?.id : null;
			for (const s of r.STRECKEN) {
				g.beginPath(); const L = s.linie; // Straßenlinie der Strecke (x,z,x,z,…); ohne sie die Checkpoints verbinden
				if (L) for (let i = 0; i < L.length; i += 2) i ? g.lineTo(aufX(L[i]), aufY(L[i + 1])) : g.moveTo(aufX(L[i]), aufY(L[i + 1]));
				else s.punkte.forEach((p, n) => n ? g.lineTo(aufX(p[0]), aufY(p[1])) : g.moveTo(aufX(p[0]), aufY(p[1])));
				g.closePath(); g.lineJoin = 'round';
				g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = aktiv === s.id ? 8 : 5; g.stroke();
				g.strokeStyle = FARBEN[s.id] || '#fff'; g.lineWidth = aktiv === s.id ? 5 : 2.5; g.globalAlpha = aktiv && aktiv !== s.id ? 0.35 : 0.95; g.stroke(); g.globalAlpha = 1;
			}
			const m = r.MARKT, sx = aufX(m[0]), sy = aufY(m[1]);
			g.beginPath(); g.arc(sx, sy, 9, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#d8232a'; g.stroke();
			beschrifte(g, 'Startbogen', sx, sy - 16); belegt.push([sx - 40, sy - 30, sx + 40, sy + 10]);
			const t = r.state?.phase === 'lauf' && r.state.s ? r.state.s.punkte[Math.min(r.state.cp, r.state.s.punkte.length - 1)] : null; // nächster Checkpoint
			if (t) { g.beginPath(); g.arc(aufX(t[0]), aufY(t[1]), 8, 0, 7); g.fillStyle = '#35ff9a'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#000'; g.stroke(); }
		}
		// Ilse mit den Einstiegen fürs Gummireifen-Treiben (ilse.js)
		const il = window.spiel?.ilse;
		if (il) {
			const I = il.I; g.beginPath(); for (let i = 0; i < I.n; i += 6) i ? g.lineTo(aufX(I.x[i]), aufY(I.z[i])) : g.moveTo(aufX(I.x[i]), aufY(I.z[i]));
			g.lineJoin = 'round'; g.strokeStyle = 'rgba(70,170,240,.9)'; g.lineWidth = Math.max(2, Math.min(6, 6 * mass)); g.stroke();
			for (const e of il.plaetze) { const l = I.ort(e.s), x = aufX(l.x), y = aufY(l.z); if (x < -30 || y < -30 || x > B + 30 || y > H + 30) continue; g.beginPath(); g.arc(x, y, 6, 0, 7); g.lineWidth = 4; g.strokeStyle = '#15161a'; g.stroke(); g.lineWidth = 1.5; g.strokeStyle = '#ffc400'; g.stroke(); if (mass > 0.05 || e.s < 60) { beschrifte(g, e.s < 60 ? 'Ilse-Start (Gummireifen)' : 'Ilse-Einstieg', x, y - 13); belegt.push([x - 80, y - 27, x + 80, y + 7]); } }
		}
		zeichneOrte(g, { aufX, aufY, mass, B, H, belegt });
		// Mitspieler und ich
		for (const s of andere.values()) {
			if (s.haltung) continue; // hockt oder liegt: verrät die Karte nicht (Verstecken spielen, 29.12.2026)
			const x = aufX(s.pos.x), y = aufY(s.pos.z);
			if (x < -30 || y < -30 || x > B + 30 || y > H + 30) continue;
			g.beginPath(); g.arc(x, y, 7, 0, 7); g.fillStyle = '#4da3ff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
			beschrifte(g, s.name || '', x, y - 12);
		}
		const sx = ich.start ? aufX(ich.start.x) : null; if (sx !== null) { g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(sx - 4, aufY(ich.start.z) - 4, 8, 8); }
		pfeil(g, aufX(ich.pos.x), aufY(ich.pos.z), heading(), '#ff4d3d', true);
		// Maßstab
		const nice = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000]; let m = nice[0]; for (const n of nice) if (n * mass <= 140) m = n;
		g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(12, H - 34, m * mass + 20, 22); g.fillStyle = '#fff'; g.fillRect(22, H - 19, m * mass, 3);
		g.font = '12px system-ui,sans-serif'; g.textAlign = 'left'; g.fillText(m >= 1000 ? m / 1000 + ' km' : m + ' m', 22, H - 23);
		g.textAlign = 'right'; g.fillText('N ↑', B - 12, H - 20);
		const mx = Math.round(ich.pos.x), mz = Math.round(ich.pos.z);
		hinweis.textContent = `Du bei x ${mx} / z ${mz} · ${k.folgen ? 'Karte folgt dir' : 'frei verschoben (Auf mich = zurück)'}`;
	}
	function groesse() {
		const d = window.devicePixelRatio || 1; B = innerWidth; H = innerHeight;
		leinwand.width = Math.round(B * d); leinwand.height = Math.round(H * d); leinwand.style.width = B + 'px'; leinwand.style.height = H + 'px';
		ctx = leinwand.getContext('2d'); if (meta) begrenze();
	}
	addEventListener('resize', () => { if (k.offen) groesse(); });
	function lauf(id) { if (!k.offen || id !== laufId) return; zeichne(); requestAnimationFrame(() => lauf(id)); }

	// ---------- Öffnen und Schließen ----------
	k.oeffne = () => {
		if (k.offen) return;
		if (document.pointerLockElement) document.exitPointerLock?.();
		k.offen = true; document.body.classList.add('karteAuf'); wurzel.hidden = false; groesse(); k.folgen = true; hinweis.textContent = '';
		if (meta) k.mitte(); else { cx = ich.pos.x; cz = ich.pos.z; }
		ladeKarte().then(() => { if (k.offen) { groesse(); k.mitte(); } });
		const id = ++laufId; requestAnimationFrame(() => lauf(id));
	};
	k.schliesse = () => { if (!k.offen) return; k.offen = false; document.body.classList.remove('karteAuf'); wurzel.hidden = true; laufId++; k.zuZeit = performance.now(); };
	k.schalte = () => { if (k.offen) k.schliesse(); else k.oeffne(); };
	k.taste = code => { // Tastatur bei offener Karte: true = Taste gehörte der Karte
		if (code === 'KeyM' || code === 'Escape') k.schliesse();
		else if (code === 'Equal' || code === 'NumpadAdd' || code === 'PageUp') k.zoomen(1.4);
		else if (code === 'Minus' || code === 'NumpadSubtract' || code === 'PageDown') k.zoomen(1 / 1.4);
		else if (code === 'Home' || code === 'Enter' || code === 'Space') k.mitte();
		else if (code === 'End') k.ganz();
		else if (code === 'ArrowLeft') k.verschiebe(-60, 0);
		else if (code === 'ArrowRight') k.verschiebe(60, 0);
		else if (code === 'ArrowUp') k.verschiebe(0, -60);
		else if (code === 'ArrowDown') k.verschiebe(0, 60);
		else return false;
		return true;
	};

	// ---------- Maus und Finger ----------
	const zeiger = new Map(); let kneif = 0;
	leinwand.addEventListener('pointerdown', e => { try { leinwand.setPointerCapture(e.pointerId); } catch { /* egal */ } zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY }); kneif = 0; });
	leinwand.addEventListener('pointermove', e => {
		const p = zeiger.get(e.pointerId); if (!p || !meta) return;
		if (zeiger.size === 1) k.verschiebe(-(e.clientX - p.x), -(e.clientY - p.y));
		p.x = e.clientX; p.y = e.clientY;
		if (zeiger.size === 2) {
			const [a, b] = [...zeiger.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
			if (kneif > 0 && d > 0) { k.folgen = false; k.zoomen(d / kneif, (a.x + b.x) / 2, (a.y + b.y) / 2); }
			kneif = d;
		}
	});
	for (const n of ['pointerup', 'pointercancel']) leinwand.addEventListener(n, e => { zeiger.delete(e.pointerId); kneif = 0; });
	leinwand.addEventListener('wheel', e => { e.preventDefault(); k.folgen = false; k.zoomen(e.deltaY < 0 ? 1.25 : 1 / 1.25, e.clientX, e.clientY); }, { passive: false });
	leinwand.addEventListener('dblclick', () => k.mitte());
	return k;
}
