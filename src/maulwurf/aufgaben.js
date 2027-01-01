// Maulwurfsalarm: die Minispiele an den Stationen und Schalttafeln. Jedes besteht nur aus Knöpfen: So gehen sie mit Maus, Finger,
// Tastatur (Pfeile + Eingabe) und Controller (Steuerkreuz + A) gleich. oeffneAufgabe() baut das Spiel in ein Feld und ruft fertig(),
// sobald es gelöst ist. Rückgabe: { schliesse() } räumt Zeitgeber ab. Fehler kosten nur Zeit – und Zeit ist hier gefährlich.
const zufall = n => Math.floor(Math.random() * n);
const misch = l => { for (let i = l.length - 1; i > 0; i--) { const j = zufall(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
function el(tag, klasse, text, eltern) { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text !== undefined && text !== null) e.textContent = text; if (eltern) eltern.appendChild(e); return e; }
const knopf = (eltern, text, klasse, tue) => { const b = el('button', 'mwK ' + (klasse || ''), text, eltern); b.type = 'button'; b.addEventListener('click', () => tue(b)); return b; };

export const ANLEITUNG = {
	leitungen: 'Links eine Leitung wählen, rechts das Ende mit derselben Farbe.',
	folge: 'Die Lampen blinken in einer Reihenfolge. Danach in derselben Reihenfolge drücken.',
	ventile: 'Die Ventile der Reihe nach drücken: 1, 2, 3 …',
	sortieren: 'Jedes Stück in die richtige Kiste werfen.',
	druck: 'Drücken, wenn der Zeiger im grünen Feld steht. Dreimal.',
	warten: 'Starten und warten, bis die Anzeige voll ist. Nicht weggehen!',
	kurbel: 'Schnell kurbeln, bis die Anzeige voll ist.',
	frequenz: 'Den Zeiger genau auf die Marke stellen, dann einrasten.',
	code: 'Den Code vom Zettel eintippen.',
	packen: 'Alle Teile einpacken.',
	licht: 'Alle Sicherungen wieder einschalten.',
};

const SPIELE = {
	leitungen(feld, fertig) {
		const farben = misch([['#e5484d', 'Rot'], ['#3b82f6', 'Blau'], ['#eab308', 'Gelb'], ['#22c55e', 'Grün']]), rechts = misch(farben.slice());
		const raster = el('div', 'mwLeit', null, feld), L = el('div', 'mwSpalte', null, raster), R = el('div', 'mwSpalte', null, raster);
		let gewaehlt = null, offen = 4;
		const links = farben.map(([hex, name]) => { const b = knopf(L, name, 'mwDraht', () => { links.forEach(q => q.classList.remove('an')); gewaehlt = { hex, b }; b.classList.add('an'); }); b.style.borderColor = b.style.color = hex; return b; });
		rechts.forEach(([hex, name]) => { const b = knopf(R, name, 'mwDraht', () => {
			if (!gewaehlt) return;
			if (gewaehlt.hex !== hex) { b.classList.add('falsch'); setTimeout(() => b.classList.remove('falsch'), 300); return; }
			for (const q of [b, gewaehlt.b]) { q.disabled = true; q.style.background = hex; q.style.color = '#111'; q.classList.remove('an'); }
			gewaehlt = null; if (--offen === 0) fertig();
		}); b.style.borderColor = b.style.color = hex; });
	},
	folge(feld, fertig) {
		const reihe = Array.from({ length: 4 }, () => zufall(4)), farben = ['#e5484d', '#3b82f6', '#eab308', '#22c55e'];
		const raster = el('div', 'mwGitter4', null, feld), info = el('div', 'mwInfo', 'Zuschauen …', feld), zeit = [];
		let stelle = -1; // -1 = Vorführung läuft
		const lampen = farben.map((hex, i) => { const b = knopf(raster, '', 'mwLampe', () => {
			if (stelle < 0) return;
			blitz(i, 200);
			if (reihe[stelle] !== i) { info.textContent = 'Falsch – noch einmal zuschauen …'; stelle = -1; zeit.push(setTimeout(zeige, 900)); return; }
			if (++stelle >= reihe.length) { stelle = -1; fertig(); } else info.textContent = 'Weiter: ' + stelle + ' von ' + reihe.length;
		}); b.style.setProperty('--f', hex); b.setAttribute('aria-label', 'Lampe ' + (i + 1)); return b; });
		const blitz = (i, ms) => { lampen[i].classList.add('an'); zeit.push(setTimeout(() => lampen[i].classList.remove('an'), ms)); };
		function zeige() { info.textContent = 'Zuschauen …'; reihe.forEach((i, n) => zeit.push(setTimeout(() => blitz(i, 420), 300 + n * 650))); zeit.push(setTimeout(() => { stelle = 0; info.textContent = 'Jetzt du!'; }, 300 + reihe.length * 650)); }
		zeige();
		const neu = knopf(feld, 'Noch einmal zeigen', 'mwKlein', () => { if (stelle >= 0) { stelle = -1; zeige(); } });
		return { schliesse() { zeit.forEach(clearTimeout); neu.disabled = true; } };
	},
	ventile(feld, fertig) {
		const raster = el('div', 'mwGitter4', null, feld); let naechste = 1; const alle = [];
		for (const n of misch([1, 2, 3, 4, 5, 6, 7, 8])) alle.push(knopf(raster, String(n), 'mwVentil', b => {
			if (n !== naechste) { b.classList.add('falsch'); setTimeout(() => b.classList.remove('falsch'), 300); naechste = 1; alle.forEach(q => { q.disabled = false; q.classList.remove('gut'); }); return; }
			b.disabled = true; b.classList.add('gut'); if (++naechste > 8) fertig();
		}));
	},
	sortieren(feld, fertig) {
		const sorten = [['Kupfer', '#d97706'], ['Eisen', '#9ca3af'], ['Kohle', '#1f2937']], stuecke = Array.from({ length: 6 }, () => zufall(3));
		const brocken = el('div', 'mwBrocken', null, feld), info = el('div', 'mwInfo', '', feld), zeile = el('div', 'mwZeile', null, feld); let i = 0;
		const zeige = () => { brocken.textContent = sorten[stuecke[i]][0]; brocken.style.background = sorten[stuecke[i]][1]; info.textContent = 'Stück ' + (i + 1) + ' von ' + stuecke.length; };
		sorten.forEach(([name, hex], n) => { const b = knopf(zeile, 'Kiste ' + name, 'mwKiste', () => {
			if (n !== stuecke[i]) { b.classList.add('falsch'); setTimeout(() => b.classList.remove('falsch'), 300); return; }
			if (++i >= stuecke.length) { brocken.textContent = '✓'; fertig(); } else zeige();
		}); b.style.borderColor = hex; });
		zeige();
	},
	druck(feld, fertig) {
		const leiste = el('div', 'mwLeiste', null, feld), gruen = el('div', 'mwGruen', null, leiste), zeiger = el('div', 'mwZeiger', null, leiste), info = el('div', 'mwInfo', 'Treffer: 0 von 3', feld);
		let t = Math.random() * 3, treffer = 0, von = 0.3 + Math.random() * 0.4, aus = false;
		const setze = () => { gruen.style.left = (von * 100) + '%'; gruen.style.width = '18%'; }; setze();
		const lage = () => 0.5 + 0.5 * Math.sin(t * 2.6);
		const takt = setInterval(() => { if (aus) return; t += 0.03; zeiger.style.left = 'calc(' + (lage() * 100) + '% - 3px)'; }, 30);
		knopf(feld, 'Ablassen!', 'mwGross', () => {
			const p = lage();
			if (p >= von && p <= von + 0.18) { treffer++; info.textContent = 'Treffer: ' + treffer + ' von 3'; if (treffer >= 3) { aus = true; fertig(); } else { von = 0.1 + Math.random() * 0.7; setze(); } }
			else { info.textContent = 'Daneben! Treffer: ' + treffer + ' von 3'; }
		});
		return { schliesse() { clearInterval(takt); } };
	},
	warten(feld, fertig, opt) {
		const leiste = el('div', 'mwLeiste', null, feld), balken = el('div', 'mwBalken', null, leiste), info = el('div', 'mwInfo', 'Bereit.', feld), dauer = opt.dauer || 8;
		let t = -1, takt = null;
		knopf(feld, 'Starten', 'mwGross', b => {
			if (t >= 0) return; t = 0; b.disabled = true; info.textContent = 'Läuft … bleib an der Station.';
			takt = setInterval(() => { t += 0.1; balken.style.width = Math.min(100, t / dauer * 100) + '%'; if (t >= dauer) { clearInterval(takt); info.textContent = 'Fertig.'; fertig(); } }, 100);
		});
		return { schliesse() { clearInterval(takt); } };
	},
	kurbel(feld, fertig) {
		const leiste = el('div', 'mwLeiste', null, feld), balken = el('div', 'mwBalken', null, leiste), rad = el('div', 'mwRad', '✱', feld); let wert = 0, aus = false, dreh = 0;
		const takt = setInterval(() => { if (aus) return; wert = Math.max(0, wert - 0.006); balken.style.width = (wert * 100) + '%'; }, 100);
		knopf(feld, 'Kurbeln!', 'mwGross', () => { if (aus) return; wert += 0.085; dreh += 40; rad.style.transform = 'rotate(' + dreh + 'deg)'; balken.style.width = Math.min(100, wert * 100) + '%'; if (wert >= 1) { aus = true; fertig(); } });
		return { schliesse() { clearInterval(takt); } };
	},
	frequenz(feld, fertig) {
		const ziel = 10 + zufall(81); let wert = ziel; while (Math.abs(wert - ziel) < 12) wert = zufall(101);
		const leiste = el('div', 'mwLeiste mwSkala', null, feld), marke = el('div', 'mwMarke', null, leiste), zeiger = el('div', 'mwZeiger', null, leiste), info = el('div', 'mwInfo', '', feld), zeile = el('div', 'mwZeile', null, feld);
		marke.style.left = 'calc(' + ziel + '% - 2px)';
		const zeige = () => { zeiger.style.left = 'calc(' + wert + '% - 3px)'; info.textContent = 'Zeiger ' + wert + ' · Marke ' + ziel; };
		for (const d of [-10, -1, 1, 10]) knopf(zeile, (d > 0 ? '+' : '−') + Math.abs(d), 'mwSchritt', () => { wert = Math.max(0, Math.min(100, wert + d)); zeige(); });
		knopf(feld, 'Einrasten', 'mwGross', b => { if (wert === ziel) fertig(); else { b.classList.add('falsch'); setTimeout(() => b.classList.remove('falsch'), 300); } });
		zeige();
	},
	code(feld, fertig, opt) {
		const stellen = opt.stellen || 4, code = Array.from({ length: stellen }, () => zufall(10)).join('');
		el('div', 'mwZettel', 'Code: ' + code, feld); const anzeige = el('div', 'mwEingabe', '', feld), tasten = el('div', 'mwTasten', null, feld); let ein = '';
		const zeige = () => { anzeige.textContent = ein.padEnd(stellen, '·'); };
		for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) knopf(tasten, String(n), 'mwZiffer', () => tippe(String(n)));
		knopf(tasten, 'C', 'mwZiffer', () => { ein = ''; zeige(); }); knopf(tasten, '0', 'mwZiffer', () => tippe('0')); el('span', null, '', tasten);
		function tippe(z) { if (ein.length >= stellen) return; ein += z; zeige(); if (ein.length === stellen) { if (ein === code) fertig(); else { anzeige.classList.add('falsch'); setTimeout(() => { anzeige.classList.remove('falsch'); ein = ''; zeige(); }, 450); } } }
		zeige();
		return { ziffer: tippe }; // Zifferntasten der Tastatur
	},
	packen(feld, fertig) {
		const zeile = el('div', 'mwZeile', null, feld); let offen = 3;
		for (const name of misch(['Probe', 'Etikett', 'Polster'])) knopf(zeile, name + ' einpacken', 'mwKiste', b => { b.disabled = true; b.textContent = name + ' ✓'; if (--offen === 0) fertig(); });
	},
	licht(feld, fertig) {
		const zeile = el('div', 'mwZeile', null, feld), an = Array.from({ length: 5 }, () => Math.random() < 0.3); if (an.every(Boolean)) an[0] = false;
		an.forEach((v, i) => { const b = knopf(zeile, '', 'mwSchalter', () => { an[i] = !an[i]; b.classList.toggle('an', an[i]); b.textContent = an[i] ? 'AN' : 'AUS'; if (an.every(Boolean)) fertig(); }); b.classList.toggle('an', v); b.textContent = v ? 'AN' : 'AUS'; });
	},
};

// art = Name des Minispiels, feld = Element, fertig = Rückruf (genau einmal), opt = { dauer, stellen }
export function oeffneAufgabe(art, feld, fertig, opt = {}) {
	let erledigt = false;
	const einmal = () => { if (erledigt) return; erledigt = true; feld.classList.add('mwGeschafft'); for (const b of feld.querySelectorAll('button')) b.disabled = true; fertig(); };
	el('div', 'mwAnleitung', ANLEITUNG[art] || '', feld);
	const s = (SPIELE[art] || SPIELE.packen)(feld, einmal, opt) || {};
	return { schliesse() { s.schliesse?.(); }, ziffer: z => s.ziffer?.(z), get erledigt() { return erledigt; } };
}
export const ARTEN = Object.keys(SPIELE);
