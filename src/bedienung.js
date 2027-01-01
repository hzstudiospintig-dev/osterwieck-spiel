// Bedienung: Schnellmenü (jede Funktion auf jedem Gerät erreichbar) und die Funktionstabelle PC / Handy / Controller.
// Öffnen: PC Tab · Handy ☰-Knopf oben rechts · Controller Menü/Options. Auswählen: Maus/Finger, Pfeile + Eingabe, Steuerkreuz + A.
// Die Einträge (`eintraege`) liefert main.js, weil nur dort Licht, Kamera, Rennen usw. erreichbar sind.
const el = id => document.getElementById(id);

// Funktion → [PC, Handy, Controller]. Das Hilfefenster zeigt nur die Spalte des erkannten Geräts. Auch in LIESMICH.md als Tabelle.
export const FUNKTIONEN = [
	['Laufen / Fahren / Lenken', 'W A S D', 'Steuerknüppel links', 'Linker Stick (Auto: Gas RT, Bremse LT)'],
	['Umsehen', 'Maus (Klick fängt sie, Esc gibt frei), Pfeile links/rechts', 'rechts wischen', 'Rechter Stick'],
	['Kamera näher / weiter', 'Mausrad', 'zwei Finger', 'Steuerkreuz links / rechts'],
	['Kamera-Stufe (nah … Ego)', 'C', 'Menü → Kamera', 'Ansicht / Share kurz'],
	['Kamera hinter die Figur zurück', 'von selbst beim Laufen', 'von selbst beim Laufen', 'B oder R3'],
	['Sprinten', 'Shift', 'Knopf Sprint', 'L3 (zu Fuß)'],
	['Springen / Klettern', 'Leertaste', 'Knopf Springen', 'A oder X'],
	['Ein- / Aussteigen, Hinsetzen', 'E', 'Knopf rechts (Einsteigen …)', 'Y'],
	['Auf die Ladefläche (Pickup)', 'E hinter der Kabine', 'Knopf rechts, hinter der Kabine', 'Y hinter der Kabine'],
	['Fahrer- / Pilotensitz (als Mitfahrer)', 'F', 'Knopf Fahrer / Pilot', 'X'],
	['Handbremse / Driften', 'Leertaste', 'Knopf Handbremse', 'A oder RB'],
	['Hupe', 'H', 'Menü → Hupe', 'L3 (im Fahrzeug)'],
	['Schiebedach auf / zu (Challenger)', 'O', 'Knopf Dach', 'Menü → Schiebedach'],
	['Hocken (nochmal = aufstehen)', 'X', 'Knopf Hocken', 'B (zu Fuß)'],
	['Hinlegen und kriechen (nochmal = aufstehen)', 'Y (neben X)', 'Knopf Liegen', 'B länger drücken'],
	['Rückblick (nach hinten schauen, halten)', 'B', 'Knopf Blick zurück', 'R3 (im Fahrzeug)'],
	['Fahrzeuglicht', 'L', 'Menü → Licht', 'Steuerkreuz hoch'],
	['Waffenrad (auch Taschenlampe)', 'Q halten', 'Knopf Waffe halten', 'Steuerkreuz links (kurz halten) + rechter Stick'],
	['Fernglas (im Waffenrad wählen): anlegen', 'rechte Maustaste halten oder Linksklick (an/aus)', 'Knopf Fernglas (antippen)', 'LT halten'],
	['Fernglas: zoomen', 'Mausrad · + / − · Bild hoch/runter', 'Schieber rechts · zwei Finger', 'RT näher · RB weiter · Steuerkreuz hoch/runter'],
	['Wetter und Tageszeit einstellen', 'Tab → Einstellungen → Wetter / Tageszeit', 'Menü → Einstellungen → Wetter / Tageszeit', 'Menü → Einstellungen → Wetter / Tageszeit'],
	['Schießen / Taschenlampe an/aus', 'Linksklick', 'Knopf Feuer / An/Aus', 'RT'],
	['Hubschrauber steigen / sinken', 'Leertaste / Shift', 'Knöpfe Steigen / Sinken', 'RT / LT'],
	['Flugzeug: Schub mehr / weniger (am Boden: bremsen)', 'Leertaste / Shift', 'Knöpfe Schub + / Schub −', 'RT / LT'],
	['Flugzeug: Nase hoch / runter, Rollen', 'W / S, A / D', 'Knüppel vor / zurück, links / rechts', 'Linker Stick'],
	['Flugzeug: Seitenruder', 'Z / X (deutsche Tastatur: Y / X)', 'automatisch in der Kurve', 'LB / RB'],
	['Motorrad: Wheelie', 'Pfeil runter oder S + Gas', 'Knopf Wheelie (halten)', 'Linker Stick zurück + Gas'],
	['Zurück zum Startpunkt', 'R', 'Knopf ↺ oben rechts', 'Ansicht / Share 1 s halten'],
	['Fahrzeug holen', 'V', 'Auto-Knopf oben rechts', 'Steuerkreuz runter'],
	['Tuning (auf der Tuning-Stelle)', 'T', 'Auto-Knopf oben rechts', 'Steuerkreuz runter'],
	['Rennen / Drift starten, abbrechen', 'G (am Startbogen, im Rennen)', 'Knopf „Rennen / Drift“ am Bogen · Menü', 'X am Startbogen (Abbrechen: X halten) · Menü'],
	['Art und Strecke wählen', 'Pfeile links/rechts (Art), 1 / 2 / 3', 'antippen', 'LB/RB oder Steuerkreuz links/rechts (Art), hoch/runter (Strecke), A mit allen, Y allein, B zu'],
	['Einladung zum Rennen annehmen', 'J', 'Knopf „Mitmachen“', 'Y'],
	['Karte', 'M', 'Karten-Knopf oben rechts', 'LB'],
	['Schnellmenü (alle Funktionen)', 'Tab', '☰-Knopf oben rechts', 'Menü / Options'],
	['Einstellungen (Qualität, Sichtweite, Ton …)', 'Tab → Einstellungen · Startbildschirm: Knopf', 'Menü → Einstellungen · Startbildschirm: Knopf', 'Menü / Options → Einstellungen (auch im Startbildschirm)'],
	['Startbildschirm bedienen', 'Maus', 'antippen', 'Steuerkreuz/Stick wählen · A drücken · LB/RB Reiter · rechter Stick dreht die Figur'],
	['Tastenleiste unten aus/an', 'Tab → Tastenleiste · Einstellungen', 'Menü → Tastenleiste · Einstellungen', 'Menü → Tastenleiste · Einstellungen'],
	['Spiel beenden', 'Tab → Spiel beenden · Startbildschirm', 'Menü → Spiel beenden', 'Menü → Spiel beenden · Startbildschirm'],
	['Mehrspieler: Einladungslink', 'Knopf oben links', 'Knopf oben links (Teilen)', 'Menü → Link'],
];
const SPALTE = { pc: 1, handy: 2, pad: 3 };
const NAME = { pc: 'PC (Tastatur und Maus)', handy: 'Handy', pad: 'Controller' };

export function starteBedienung({ eintraege, geraet }) {
	const m = { offen: false, wahl: 0, hilfe: false };
	const wurzel = document.createElement('div'); wurzel.id = 'sMenue'; wurzel.hidden = true;
	const fenster = document.createElement('div'); fenster.className = 'sFenster'; wurzel.appendChild(fenster);
	document.body.appendChild(wurzel);
	let knoepfe = [], liste = [];

	const kopf = text => { const k = document.createElement('div'); k.className = 'sKopf'; const b = document.createElement('b'); b.textContent = text; k.appendChild(b);
		const x = document.createElement('button'); x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', 'Schließen'); x.addEventListener('click', m.schliesse); k.appendChild(x); return k; };

	function baue() {
		fenster.replaceChildren();
		if (m.hilfe) {
			const g = geraet(), s = SPALTE[g];
			fenster.append(kopf('Bedienung · ' + NAME[g]));
			const t = document.createElement('div'); t.className = 'sTabelle';
			for (const z of FUNKTIONEN) { const a = document.createElement('span'); a.textContent = z[0]; const b = document.createElement('b'); b.textContent = z[s]; t.append(a, b); }
			fenster.appendChild(t);
			const zu = document.createElement('button'); zu.type = 'button'; zu.className = 'sZurueck'; zu.textContent = 'Zurück zum Menü'; zu.addEventListener('click', () => { m.hilfe = false; baue(); }); fenster.appendChild(zu);
			knoepfe = [zu]; m.wahl = 0; zeige(); return;
		}
		liste = eintraege();
		const g = geraet();
		fenster.append(kopf('Menü'));
		const gitter = document.createElement('div'); gitter.className = 'sGitter'; fenster.appendChild(gitter);
		knoepfe = liste.map((e, i) => {
			const b = document.createElement('button'); b.type = 'button'; b.className = 'sEintrag'; b.disabled = false;
			const t = document.createElement('span'); t.textContent = e.text(); b.appendChild(t);
			const taste = e.tasten?.[g]; if (taste) { const k = document.createElement('i'); k.textContent = taste; b.appendChild(k); }
			const grund = e.grund?.(); if (grund) { b.classList.add('matt'); const s = document.createElement('small'); s.textContent = grund; b.appendChild(s); }
			b.addEventListener('click', () => { m.wahl = i; m.tue(); });
			gitter.appendChild(b); return b;
		});
		const fuss = document.createElement('div'); fuss.className = 'sFuss';
		const h = document.createElement('button'); h.type = 'button'; h.textContent = 'Alle Tasten anzeigen'; h.addEventListener('click', () => { m.hilfe = true; baue(); });
		h.className = 'sEintrag sAlle'; fuss.appendChild(h); fenster.appendChild(fuss);
		knoepfe.push(h); // auch mit Steuerkreuz/Pfeilen erreichbar (letzter Eintrag)
		if (m.wahl >= knoepfe.length) m.wahl = 0;
		zeige();
	}
	function zeige() { knoepfe.forEach((b, i) => b.classList.toggle('an', i === m.wahl)); knoepfe[m.wahl]?.scrollIntoView?.({ block: 'nearest' }); }

	m.oeffne = () => { if (m.offen) return; if (document.pointerLockElement) document.exitPointerLock?.(); m.offen = true; m.hilfe = false; wurzel.hidden = false; baue(); };
	m.schliesse = () => { if (!m.offen) return; m.offen = false; wurzel.hidden = true; m.zuZeit = performance.now(); };
	m.schalte = () => { if (m.offen) m.schliesse(); else m.oeffne(); };
	m.zuZeit = 0;
	m.zurueck = () => { if (m.hilfe) { m.hilfe = false; baue(); } else m.schliesse(); }; // B / Esc: erst aus der Hilfe, dann zu
	m.tue = () => {
		if (m.hilfe) { m.hilfe = false; baue(); return; }
		if (m.wahl === liste.length) { m.hilfe = true; baue(); return; } // „Alle Tasten anzeigen“
		const e = liste[m.wahl]; if (!e) return;
		if (e.grund?.()) { const g = e.grund(); m.schliesse(); e.beiGrund?.(g); return; }
		m.schliesse(); e.tue();
	};
	m.bewege = (dx, dy) => {
		if (m.hilfe || !knoepfe.length) return;
		const oben = knoepfe[0].offsetTop, sp = Math.max(1, knoepfe.filter(b => b.offsetTop === oben && b.parentElement === knoepfe[0].parentElement).length);
		let n = m.wahl + dx + dy * sp;
		if (dy > 0 && m.wahl < liste.length && n >= liste.length) n = liste.length; // unter der letzten Zeile: „Alle Tasten anzeigen“
		else if (dy < 0 && m.wahl === liste.length) n = liste.length - 1;
		else if (dy && n >= knoepfe.length && Math.floor(m.wahl / sp) < Math.floor((knoepfe.length - 1) / sp)) n = knoepfe.length - 1;
		if (n < 0 || n >= knoepfe.length) return;
		m.wahl = n; zeige();
	};
	m.taste = code => {
		if (code === 'Escape' || code === 'Tab') m.zurueck();
		else if (code === 'ArrowLeft') m.bewege(-1, 0);
		else if (code === 'ArrowRight') m.bewege(1, 0);
		else if (code === 'ArrowUp') m.bewege(0, -1);
		else if (code === 'ArrowDown') m.bewege(0, 1);
		else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') m.tue();
		else return false;
		return true;
	};
	wurzel.addEventListener('pointerdown', e => { if (e.target === wurzel) m.schliesse(); });
	wurzel.addEventListener('contextmenu', e => e.preventDefault());
	return m;
}
