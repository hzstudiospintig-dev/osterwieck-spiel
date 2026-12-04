// Touch-Steuerung fürs Handy: Steuerknüppel unter dem linken Daumen und Knöpfe rechts.
// Das Umsehen (ein Finger rechts wischen) und der Zoom (zwei Finger) laufen in main.js über dieselben
// Zeiger-Ereignisse wie die Maus. Hier steht nur, was es am PC nicht gibt.
const el = id => document.getElementById(id);
const RADIUS = 56;      // so weit lässt sich der Knauf auslenken (Pixel)
const TOTZONE = 0.18;   // kleine Auslenkungen zählen nicht, damit die Figur nicht von allein losläuft

export function starteTouch({ einAus, zumStart, platzWechsel }) {
	const t = { aktiv: false, x: 0, y: 0, rennen: false, bremse: false, hoch: false, runter: false, finger: null };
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
	knopf('tBremse', b => { t.bremse = true; b.classList.add('an'); }, b => { t.bremse = false; b.classList.remove('an'); }); // halten
	knopf('tStart', zumStart);
	knopf('tFahrer', platzWechsel);
	const halte = (id, name) => knopf(id, b => { t[name] = true; b.classList.add('an'); }, b => { t[name] = false; b.classList.remove('an'); });
	halte('tHoch', 'hoch'); halte('tRunter', 'runter'); // Hubschrauber: halten = steigen / sinken

	// Welche Knöpfe gerade passen: zu Fuß „Rennen“, am Steuer „Bremse“, im Heli „Steigen/Sinken“,
	// als Mitfahrer „Fahrer“ (wenn der Fahrersitz frei ist).
	// lage: { drin: im Fahrzeug, nah: Fahrzeug in Reichweite, lenkt: am Steuer, heli, fahrerFrei }
	t.zeige = ({ drin, nah, lenkt, heli, fahrerFrei }) => {
		el('tEin').textContent = drin ? 'Aussteigen' : 'Einsteigen';
		el('tEin').classList.toggle('matt', !drin && !nah);
		el('tRennen').hidden = drin; el('tStart').hidden = drin;
		el('tBremse').hidden = !(drin && lenkt && !heli);
		el('tHoch').hidden = el('tRunter').hidden = !(drin && lenkt && heli);
		el('tFahrer').hidden = !(drin && !lenkt && fahrerFrei);
		el('tFahrer').textContent = heli ? 'Pilot' : 'Fahrer';
		if (!(drin && lenkt && heli)) { t.hoch = t.runter = false; el('tHoch').classList.remove('an'); el('tRunter').classList.remove('an'); }
		if (!(drin && lenkt && !heli)) { t.bremse = false; el('tBremse').classList.remove('an'); }
	};

	// Der Browser soll die Seite nicht selbst zoomen oder verschieben (iPhone: Zwei-Finger-Geste).
	for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, e => e.preventDefault());

	if (matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch')) t.aktiviere();
	return t;
}
