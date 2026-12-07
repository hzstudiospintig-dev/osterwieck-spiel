// Fahrzeug-Menü: Liste aller Fahrzeuge mit Vorschaubild. Antippen/Anklicken holt das Fahrzeug neben den Spieler.
// Bedienung: Maus und Finger direkt · Tastatur: Pfeile, Eingabe, Ziffern 1–9, X = „direkt einsteigen“, Esc/V = zu ·
// Controller: siehe bedieneController() in main.js. Das Holen selbst (freie Stelle, Netz) steht in main.js.
const el = id => document.getElementById(id);

// arten = [{ art, name, unter }] (art = Nummer des Fahrzeugs im Netz, fehlt sie, gilt die Listenposition) in der Reihenfolge der Fahrzeug-Arten · bild(art) → Leinwand mit dem Vorschaubild ·
// beiWahl(art, einsteigen) holt das Fahrzeug · beiOeffnen() → Infozeile (Text) oder false = jetzt nicht öffnen
export function starteAuswahl({ arten, bild, beiWahl, beiOeffnen }) {
	const m = { offen: false, wahl: 0, einsteigen: true, zuZeit: 0 };
	const feld = el('fzMenue'), liste = el('fzListe'), schalter = el('fzEin');
	let bilderDa = false;

	const karten = arten.map((a, i) => {
		const k = document.createElement('button');
		k.type = 'button'; k.className = 'fzKarte';
		const b = document.createElement('span'); b.className = 'fzBild';
		const nr = document.createElement('i'); nr.textContent = i + 1;
		const n = document.createElement('b'); n.textContent = a.name;
		const u = document.createElement('small'); u.textContent = a.unter;
		k.append(b, nr, n, u);
		k.addEventListener('click', () => { m.wahl = i; m.hole(); });
		k.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { m.wahl = i; zeige(); } });
		liste.appendChild(k);
		return k;
	});
	const zeige = () => {
		karten.forEach((k, i) => k.classList.toggle('an', i === m.wahl));
		schalter.textContent = 'Direkt einsteigen: ' + (m.einsteigen ? 'an' : 'aus');
		schalter.classList.toggle('an', m.einsteigen);
	};

	m.oeffne = () => {
		if (m.offen) return;
		const info = beiOeffnen ? beiOeffnen() : '';
		if (info === false) return;
		el('fzInfo').textContent = info || '';
		// Vorschaubilder entstehen beim ersten Öffnen (dann stehen die Fahrzeuge in der Welt)
		if (!bilderDa) {
			bilderDa = true;
			karten.forEach((k, i) => { try { const c = bild?.(arten[i].art ?? i); if (c) k.firstChild.appendChild(c); } catch (e) { console.warn('Vorschaubild fehlt:', e); } });
		}
		m.offen = true; feld.hidden = false; zeige();
		karten[m.wahl].scrollIntoView({ block: 'nearest' });
	};
	m.schliesse = () => { if (!m.offen) return; m.offen = false; feld.hidden = true; m.zuZeit = performance.now(); };
	m.schalte = () => { if (m.offen) m.schliesse(); else m.oeffne(); };
	m.schalteEin = () => { m.einsteigen = !m.einsteigen; zeige(); };
	// Das gewählte Fahrzeug holen; danach schließt das Menü.
	m.hole = () => { if (!m.offen) return; const art = arten[m.wahl].art ?? m.wahl; m.schliesse(); beiWahl(art, m.einsteigen); };
	// Auswahl verschieben (dx, dy = -1, 0, 1). Die Spaltenzahl ergibt sich aus der Anzeige (Handy hochkant: weniger Spalten).
	m.bewege = (dx, dy) => {
		const oben = karten[0].offsetTop, spalten = Math.max(1, karten.filter(k => k.offsetTop === oben).length);
		let neu = m.wahl + dx + dy * spalten;
		if (dy && neu >= karten.length && Math.floor(m.wahl / spalten) < Math.floor((karten.length - 1) / spalten)) neu = karten.length - 1; // letzte Zeile ist kürzer
		if (neu < 0 || neu >= karten.length) return;
		m.wahl = neu; zeige();
		karten[neu].scrollIntoView({ block: 'nearest' });
	};
	// Tastatur bei offenem Menü. Rückgabe true = Taste gehörte dem Menü.
	m.taste = code => {
		if (code === 'Escape') m.schliesse();
		else if (code === 'ArrowLeft') m.bewege(-1, 0);
		else if (code === 'ArrowRight') m.bewege(1, 0);
		else if (code === 'ArrowUp') m.bewege(0, -1);
		else if (code === 'ArrowDown') m.bewege(0, 1);
		else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') m.hole();
		else if (code === 'KeyX') m.schalteEin();
		else if (/^(Digit|Numpad)[1-9]$/.test(code) && +code.slice(-1) <= karten.length) { m.wahl = +code.slice(-1) - 1; m.hole(); }
		else return false;
		return true;
	};

	schalter.addEventListener('click', m.schalteEin);
	el('fzZu').addEventListener('click', m.schliesse);
	feld.addEventListener('pointerdown', e => { if (e.target === feld) m.schliesse(); }); // daneben getippt = schließen
	feld.addEventListener('contextmenu', e => e.preventDefault());
	return m;
}
