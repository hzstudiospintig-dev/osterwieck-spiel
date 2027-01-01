// Touch-Steuerung fürs Handy: Steuerknüppel unter dem linken Daumen und Knöpfe rechts.
// Das Umsehen (ein Finger rechts wischen) und der Zoom (zwei Finger) laufen in main.js über dieselben
// Zeiger-Ereignisse wie die Maus. Hier steht nur, was es am PC nicht gibt.
const el = id => document.getElementById(id);
const RADIUS = 56;      // so weit lässt sich der Knauf auslenken (Pixel)
const TOTZONE = 0.18;   // kleine Auslenkungen zählen nicht, damit die Figur nicht von allein losläuft

export function starteTouch({ einAus, zumStart, platzWechsel, fahrzeuge, karte, menue, dach, haltung }) {
	const t = { aktiv: false, x: 0, y: 0, rennen: false, bremse: false, hand: false, hoch: false, runter: false, hupe: false, rueck: false, finger: null };
	t.hupen = ms => { t.hupe = true; setTimeout(() => { t.hupe = false; }, ms); }; // Menü-Eintrag „Hupe“: kurz hupen
	const basis = el('knueppel'), knauf = el('knauf');
	let mitteX = 0, mitteY = 0;

	// Schaltet die Handy-Anzeige ein. Passiert automatisch am Handy oder beim ersten Fingertipp.
	t.aktiviere = () => { if (!t.aktiv) { t.aktiv = true; document.body.classList.add('touch'); } };

	function setze(dx, dy) { // dx, dy: Auslenkung von -1 bis 1 (rechts und unten positiv)
		knauf.style.transform = `translate(${dx * RADIUS}px, ${dy * RADIUS}px)`;
		const l = Math.hypot(dx, dy);
		if (l < TOTZONE) { t.x = t.y = 0; return; }
		const f = (l - TOTZONE) / (1 - TOTZONE) / l;
		t.x = dx * f; t.y = dy * f;
	}

	// Ein Finger setzt links unten auf: Dort entsteht der Knüppel. Gibt true zurück, wenn der Finger dem Knüppel gehört.
	t.nimm = e => {
		if (t.finger !== null || e.clientX > innerWidth * 0.45 || e.clientY < innerHeight * 0.22) return false;
		t.finger = e.pointerId; mitteX = e.clientX; mitteY = e.clientY;
		basis.style.left = mitteX + 'px'; basis.style.top = mitteY + 'px'; basis.classList.add('an');
		setze(0, 0);
		return true;
	};
	t.bewege = e => {
		if (e.pointerId !== t.finger) return false;
		let dx = (e.clientX - mitteX) / RADIUS, dy = (e.clientY - mitteY) / RADIUS;
		const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
		setze(dx, dy);
		return true;
	};
	t.loese = e => {
		if (e.pointerId !== t.finger) return false;
		t.finger = null; basis.classList.remove('an'); basis.style.left = basis.style.top = '';
		setze(0, 0);
		return true;
	};

	// Knöpfe: runter = beim Antippen, hoch = beim Loslassen (nur für Knöpfe, die man hält).
	function knopf(id, runter, hoch) {
		const b = el(id);
		b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); t.aktiviere(); runter(b); });
		if (hoch) for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => hoch(b));
		b.addEventListener('contextmenu', e => e.preventDefault());
	}
	knopf('tEin', einAus);
	knopf('tRennen', b => { t.rennen = !t.rennen; b.classList.toggle('an', t.rennen); });               // antippen = an/aus
	knopf('tStart', zumStart);
	knopf('tSpring', () => window.dispatchEvent(new CustomEvent('spring'))); // Klettern: Springen/Klettern zu Fuß (main.js hört auf 'spring')
	knopf('tHocke', () => haltung(1)); knopf('tLiege', () => haltung(2)); // Hocken / Hinlegen, noch einmal = aufstehen
	knopf('tFahrer', platzWechsel);
	knopf('tDach', dach);                                                                                 // Schiebedach auf/zu (Challenger)
	knopf('tKarte', karte);                                                                               // Karte auf/zu
	knopf('tMenue', menue);                                                                               // Schnellmenü mit allen Funktionen
	knopf('tFz', fahrzeuge);                                                                              // Fahrzeug-Menü auf/zu
	const halte = (id, name) => knopf(id, b => { t[name] = true; b.classList.add('an'); }, b => { t[name] = false; b.classList.remove('an'); });
	halte('tBremse', 'bremse'); halte('tHand', 'hand'); // Auto: Fußbremse (alle Räder) und Handbremse (Hinterräder, zum Driften)
	halte('tRueck', 'rueck'); // Rückblick: halten = 180° nach hinten schauen
	halte('tHoch', 'hoch'); halte('tRunter', 'runter'); // Hubschrauber: halten = steigen / sinken

	// Welche Knöpfe gerade passen: zu Fuß „Sprint“, am Steuer „Bremse“ und „Handbremse“, im Heli „Steigen/Sinken“,
	// als Mitfahrer „Fahrer“ (wenn der Fahrersitz frei ist).
	// lage: { drin: im Fahrzeug, nah: Fahrzeug in Reichweite, lenkt: am Steuer, heli, fahrerFrei,
	//         sitz: 'sitzt' = sitzt auf einer Bank, 'frei' = freier Sitzplatz in Reichweite, '' = nichts }
	t.zeige = ({ drin, nah, lenkt, heli, flug, moto, fahrerFrei, sitz, reifen, dach: mitDach, haltung: hl = 0, frei = true }) => {
		el('tEin').textContent = reifen ? 'Ans Ufer' : drin ? 'Aussteigen' : sitz === 'sitzt' ? 'Aufstehen' : sitz === 'frei' && !nah ? 'Hinsetzen' : 'Einsteigen';
		el('tEin').classList.toggle('matt', !drin && !nah && !sitz);
		el('tRennen').hidden = drin; el('tStart').hidden = drin; el('tSpring').hidden = drin;
		el('tHocke').hidden = el('tLiege').hidden = drin || !frei; el('tHocke').classList.toggle('an', hl === 1); el('tLiege').classList.toggle('an', hl === 2);
		el('tBremse').hidden = el('tHand').hidden = !(drin && lenkt && !heli);
		el('tHoch').hidden = !(drin && lenkt && (heli || moto)); el('tRunter').hidden = !(drin && lenkt && heli);
		el('tHoch').textContent = moto ? 'Wheelie' : flug ? 'Schub +' : 'Steigen'; // Motorrad: halten = Vorderrad hochziehen · Flugzeug: Schub mehr/weniger (Knüppel: vor = Nase hoch, zurück = Nase runter, links/rechts = Rollen)
		el('tRunter').textContent = flug ? 'Schub −' : 'Sinken';
		el('tRueck').hidden = !(drin && !heli && !flug); if (el('tRueck').hidden) { t.rueck = false; el('tRueck').classList.remove('an'); }
		el('tFahrer').hidden = !(drin && !lenkt && fahrerFrei);
		el('tDach').hidden = !(drin && lenkt && mitDach);
		el('tFahrer').textContent = heli ? 'Pilot' : 'Fahrer';
		if (!(drin && lenkt && (heli || moto))) { t.hoch = t.runter = false; el('tHoch').classList.remove('an'); el('tRunter').classList.remove('an'); }
		if (!(drin && lenkt && !heli)) { t.bremse = t.hand = false; el('tBremse').classList.remove('an'); el('tHand').classList.remove('an'); }
	};

	// Der Browser soll die Seite nicht selbst zoomen oder verschieben (iPhone: Zwei-Finger-Geste).
	for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, e => e.preventDefault());

	if (matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch')) t.aktiviere();
	return t;
}

// ---------- Controller (Gamepad API): Xbox- und PlayStation-Controller per Bluetooth oder Kabel, am PC und am Handy ----------
// Der Browser meldet einen Controller erst, nachdem darauf eine Taste gedrückt wurde. Die Werte werden einmal pro Bild
// abgefragt (c.lies). Knopf-Nummern der Standardbelegung:
// 0 A/Kreuz · 1 B/Kreis · 2 X/Quadrat · 3 Y/Dreieck · 4 LB/L1 · 5 RB/R1 · 6 LT/L2 · 7 RT/R2 · 8 Ansicht/Share · 9 Menü/Options ·
// 10 L3 (linker Stick gedrückt) · 11 R3 · 12–15 Steuerkreuz hoch/runter/links/rechts · 16 PS/Xbox-Knopf · 17 Touchpad-Klick (PlayStation)
export const KNOPF = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, ANSICHT: 8, MENUE: 9, L3: 10, R3: 11, HOCH: 12, RUNTER: 13, LINKS: 14, RECHTS: 15, TOUCHPAD: 17 };
const STICK_TOT = 0.16;   // Totzone der Sticks: kleine Auslenkungen (ausgeleierter Stick) zählen nicht
const ZUG_TOT = 0.06;     // Totzone der Schultertasten LT/RT

export function starteController({ beiVerbunden, beiGetrennt } = {}) {
	// lx/ly, rx/ry = Sticks von -1 bis 1 (rechts und unten positiv) · lt/rt = Schultertasten 0 bis 1 (analog)
	const c = { verbunden: false, aktiv: false, name: '', lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0 };
	let jetzt = [], vorher = [], seit = [], dauer = [], zeit = 0;
	const stick = (x, y) => { // runde Totzone, danach wieder von 0 bis 1 gestreckt
		const l = Math.hypot(x, y); if (!(l > STICK_TOT)) return [0, 0];
		const f = Math.min(1, (l - STICK_TOT) / (1 - STICK_TOT)) / l;
		return [x * f, y * f];
	};
	const zug = k => { const v = k ? (typeof k.value === 'number' ? k.value : k.pressed ? 1 : 0) : 0; return v > ZUG_TOT ? Math.min(1, (v - ZUG_TOT) / (1 - ZUG_TOT)) : 0; };
	const leer = () => { c.lx = c.ly = c.rx = c.ry = c.lt = c.rt = 0; vorher = jetzt; jetzt = []; };
	function finde() {
		let pads = []; try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch { /* in manchen Rahmen gesperrt */ }
		let bester = null;
		for (const p of pads || []) if (p && p.connected !== false && p.buttons?.length >= 4 && (!bester || (p.mapping === 'standard' && bester.mapping !== 'standard'))) bester = p;
		return bester;
	}
	// Einmal pro Bild: Controller lesen. t = Zeit in ms.
	c.lies = t => {
		const p = finde(); zeit = t;
		if (!p) { if (c.verbunden) { c.verbunden = false; c.ruhe(); leer(); jetzt = []; vorher = []; beiGetrennt?.(); } return; }
		if (!c.verbunden) { c.verbunden = true; c.name = String(p.id || 'Controller'); beiVerbunden?.(c.name); }
		[c.lx, c.ly] = stick(p.axes[0] || 0, p.axes[1] || 0);
		[c.rx, c.ry] = stick(p.axes[2] || 0, p.axes[3] || 0);
		c.lt = zug(p.buttons[6]); c.rt = zug(p.buttons[7]);
		vorher = jetzt; jetzt = p.buttons.map(k => !!(k && (k.pressed || k.value > 0.5)));
		let etwas = !!(c.lx || c.ly || c.rx || c.ry || c.lt || c.rt);
		jetzt.forEach((an, i) => {
			if (an) etwas = true;
			if (an && !vorher[i]) seit[i] = t;
			if (!an && vorher[i]) dauer[i] = t - (seit[i] ?? t);
		});
		// Wer den Controller benutzt, braucht die Touch-Knöpfe nicht: Sie verschwinden, bis wieder ein Finger tippt.
		if (etwas && !c.aktiv) { c.aktiv = true; document.body.classList.add('pad'); }
	};
	c.haelt = i => !!jetzt[i];
	c.gedrueckt = i => !!jetzt[i] && !vorher[i];        // nur in dem Bild, in dem der Knopf heruntergeht
	c.losgelassen = i => !jetzt[i] && !!vorher[i];      // nur in dem Bild, in dem er hochkommt
	c.haltZeit = i => jetzt[i] ? zeit - (seit[i] ?? zeit) : 0; // wie lange er gerade schon gehalten wird (ms), 0 = nicht gedrückt
	c.haltDauer = i => dauer[i] ?? 0;                   // wie lange er vor dem Loslassen gehalten wurde (ms)
	c.ruhe = () => { if (c.aktiv) { c.aktiv = false; document.body.classList.remove('pad'); } }; // Touch oder Tastatur übernimmt wieder
	addEventListener('gamepadconnected', () => c.lies(performance.now()));
	addEventListener('gamepaddisconnected', () => c.lies(performance.now()));
	return c;
}
