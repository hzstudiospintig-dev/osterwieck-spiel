// Einstellungen: Menü für Bildqualität und weitere Optionen (Sichtweite, Schatten, Bewuchs, Bildrate, Hilfe, Ton, Kamera).
// Erreichbar im Startbildschirm (Knopf „Einstellungen“), im Spiel über das Schnellmenü (PC Tab, Handy ☰, Controller Menü/Options)
// und am Controller auch im Startbildschirm mit Menü/Options. Bedienung: Maus/Finger antippen · Pfeile (hoch/runter = Zeile,
// links/rechts = Wert, Eingabe = nächster Wert, Esc/Tab = zu) · Controller (Steuerkreuz/linker Stick, A = nächster Wert, B = zu).
// Die Werte merkt der Browser (localStorage). Wirkung bestimmt main.js über `aendere(key, wert)`; hier steht nur Menü und Speicher.
// Die Adresse hat Vorrang: ?q= (Qualität), ?fps=1 (Bildrate), ?bewuchs=aus (Bewuchs) sperren die jeweilige Zeile (für Tests).
import { setzeGruppe } from './ton.js'; // Ton: Lautstärke-Gruppen
const SPEICHER = 'osterwieck-spiel-einstellungen';
const PARAM = new URLSearchParams(location.search);

// key, titel, werte [wert, text], standard, hinweis (fester Text), sperre(k) = Text, wenn die Adresse die Zeile festlegt, info(k) = lebendiger Zusatz
export const OPTIONEN = [
	{ key: 'qualitaet', titel: 'Bildqualität', standard: 'auto', werte: [['auto', 'Auto'], ['minimal', 'Minimal'], ['niedrig', 'Niedrig'], ['mittel', 'Mittel'], ['hoch', 'Hoch'], ['ultra', 'Ultra']],
		hinweis: 'Auto misst kurz deine Grafikkarte, wählt die passende Stufe und regelt herunter, wenn es ruckelt. Auf jeder Stufe ist alles da, nur einfacher gezeichnet. Ultra braucht einen starken PC: alles am schönsten und am weitesten.',
		sperre: k => k.qualitaetFest() ? 'Per Adresse (?q=) festgelegt' : '', fest: k => k.qualitaetFest() ? k.stufeName() : '', info: k => 'Gerade: ' + k.stufeName() },
	{ key: 'hilfe', titel: 'Tastenleiste unten', standard: 'an', werte: [['an', 'Zeigen'], ['aus', 'Ausblenden']], hinweis: 'Die Leiste mit allen Tasten und Befehlen am unteren Rand. Ausgeblendet: „Alle Tasten anzeigen“ im Menü geht weiter.' },
	{ key: 'sichtweite', titel: 'Sichtweite', standard: 'normal', werte: [['kurz', 'Kurz'], ['normal', 'Normal'], ['weit', 'Weit'], ['sehr', 'Sehr weit']],
		hinweis: 'Wie weit die Welt geladen wird. Weit und Sehr weit kosten Leistung und Speicher.', info: k => 'Gerade: ' + k.weit() + ' m' },
	{ key: 'schatten', titel: 'Schatten', standard: 'an', werte: [['an', 'An'], ['aus', 'Aus']], hinweis: 'Aus spart viel Leistung. Nachts gibt es ohnehin keine.' },
	{ key: 'bewuchs', titel: 'Bewuchs (Gras, Büsche nah)', standard: 'an', werte: [['an', 'An'], ['aus', 'Aus']],
		hinweis: 'Je höher die Bildqualität, desto dichter und weiter.', sperre: () => PARAM.get('bewuchs') === 'aus' ? 'Per Adresse (?bewuchs=aus) abgeschaltet' : '', fest: () => PARAM.get('bewuchs') === 'aus' ? 'aus' : '' },
	{ key: 'himmelLeben', titel: 'Vögel und Wolken', standard: 'an', werte: [['an', 'An'], ['aus', 'Aus']], hinweis: 'Ziehende Wolken, Vogelschwärme, Tauben am Markt. Aus spart etwas Leistung.' },
	{ key: 'orteLeben', titel: 'Leben in den Orten', standard: 'an', werte: [['an', 'An'], ['aus', 'Aus']], hinweis: 'Fußgänger, Mülltonnen, Blumenkästen, Briefkästen, Lichterketten (Dezember) und Rauch aus Schornsteinen (Winter). Je höher die Bildqualität, desto mehr. Aus spart etwas Leistung.' },
	{ key: 'wetter', titel: 'Wetter', standard: 'echt', werte: [['echt', 'Echtes Wetter'], ['sonne', 'Sonne'], ['bewoelkt', 'Bewölkt'], ['regen', 'Regen'], ['gewitter', 'Gewitter'], ['nebel', 'Nebel'], ['schnee', 'Schnee'], ['aus', 'Aus']],
		hinweis: 'Echtes Wetter: das aktuelle Wetter von Osterwieck (Open-Meteo), alle 10 Minuten. Sonst stellst du es selbst ein (Schnee legt mit der Zeit Weiß auf Boden und Dächer). Aus: kein Abruf, nichts verändert. Im Mehrspieler gilt das Wetter des Gastgebers.',
		sperre: () => PARAM.get('wetter') ? 'Per Adresse (?wetter=) festgelegt' : '', info: k => k.wetterText?.() || '' },
	{ key: 'tageszeit', titel: 'Tageszeit', standard: 'echt', werte: [['echt', 'Echte Uhr'], ['morgen', 'Morgen'], ['mittag', 'Mittag'], ['abend', 'Abend'], ['nacht', 'Nacht']],
		hinweis: 'Echte Uhr: Sonne und Mond stehen wie draußen in Osterwieck. Sonst bleibt die Uhr auf der gewählten Zeit stehen (Morgen 8:00, Mittag 12:30, Abend 16:00, Nacht 23:30).',
		sperre: () => PARAM.get('zeit') || PARAM.get('zeitraffer') ? 'Per Adresse (?zeit=) festgelegt' : '' },
	{ key: 'fps', titel: 'Bildrate anzeigen', standard: 'aus', werte: [['aus', 'Aus'], ['an', 'An']], sperre: () => PARAM.has('fps') ? 'Per Adresse (?fps=1) an' : '', fest: () => PARAM.has('fps') ? 'an' : '' },
	{ key: 'lautstaerke', titel: 'Lautstärke', standard: '100', werte: [['0', 'Aus'], ['25', '25 %'], ['50', '50 %'], ['75', '75 %'], ['100', '100 %']], hinweis: 'Gesamtlautstärke aller Geräusche (Motor, Umgebung, Effekte).' },
	{ key: 'lautMotor', titel: 'Lautstärke Motor und Reifen', standard: '100', werte: [['0', 'Aus'], ['25', '25 %'], ['50', '50 %'], ['75', '75 %'], ['100', '100 %']], hinweis: 'Motor, Quietschen, Rollen, Fahrtwind, Rotor.' },
	{ key: 'lautUmwelt', titel: 'Lautstärke Umgebung', standard: '100', werte: [['0', 'Aus'], ['25', '25 %'], ['50', '50 %'], ['75', '75 %'], ['100', '100 %']], hinweis: 'Vögel, Grillen, Wind, Stadtrauschen.' },
	{ key: 'lautEffekt', titel: 'Lautstärke Effekte', standard: '100', werte: [['0', 'Aus'], ['25', '25 %'], ['50', '50 %'], ['75', '75 %'], ['100', '100 %']], hinweis: 'Schritte, Landungen, Hupe, Aufprall, Rennen-Töne.' },
	{ key: 'wippen', titel: 'Kamera-Wippen beim Gehen (Ego)', standard: 'leicht', werte: [['leicht', 'Leicht'], ['normal', 'Normal'], ['aus', 'Aus']], hinweis: 'Ganz leichtes Auf und Ab im Takt der Schritte in der Ego-Sicht. Aus, wenn dir davon schwindlig wird (Handy).' },
	{ key: 'kamEmpf', titel: 'Kamera-Empfindlichkeit', standard: 'normal', werte: [['niedrig', 'Niedrig'], ['normal', 'Normal'], ['hoch', 'Hoch'], ['sehr', 'Sehr hoch']], hinweis: 'Maus, Wischen am Handy und rechter Stick.' },
	{ key: 'kamInvY', titel: 'Kamera oben/unten umkehren', standard: 'aus', werte: [['aus', 'Aus'], ['an', 'An']] },
];
export const STANDARDS = Object.fromEntries(OPTIONEN.map(o => [o.key, o.standard]));

// Gespeicherte Werte lesen; unbekannte oder kaputte Einträge fallen auf den Standard zurück
export function ladeWerte() {
	const w = { ...STANDARDS };
	try {
		const alt = JSON.parse(localStorage.getItem(SPEICHER) || 'null');
		if (alt?.wetter === 'schoen') alt.wetter = 'sonne'; // alte Einstellung „Immer schön“
		if (alt && typeof alt === 'object') for (const o of OPTIONEN) if (o.werte.some(v => v[0] === alt[o.key])) w[o.key] = alt[o.key];
	} catch { /* ohne Speicher geht es auch */ }
	return w;
}

// ---------- Ton: Hupe und Aufprall (src/autos.js) hängen direkt am AudioContext. Hier kommt ein Lautstärke-Regler dazwischen,
// ohne autos.js anzufassen: jeder neue AudioContext bekommt als „destination“ einen Gain-Knoten, der erst zum echten Ausgang führt.
const ton = { pegel: Number(ladeWerte().lautstaerke) / 100, regler: new Set() };
const Echt = window.AudioContext || window.webkitAudioContext;
if (Echt && !Echt.mitRegler) {
	const MitRegler = class extends Echt {
		constructor(...a) {
			super(...a);
			try {
				const ausgang = super.destination, g = this.createGain();
				g.gain.value = ton.pegel; g.connect(ausgang); ton.regler.add(g);
				Object.defineProperty(this, 'destination', { value: g });
			} catch { /* ohne Regler läuft der Ton wie bisher */ }
		}
	};
	MitRegler.mitRegler = true;
	window.AudioContext = MitRegler;
}
const GRUPPE = { lautMotor: 'motor', lautUmwelt: 'umwelt', lautEffekt: 'effekt' }; // Einstellung → Ton-Gruppe (ton.js)
{ const w = ladeWerte(); for (const [k, g] of Object.entries(GRUPPE)) setzeGruppe(g, Number(w[k])); }
const setzeLautstaerke = prozent => { ton.pegel = Math.max(0, Math.min(1, prozent / 100)); for (const g of ton.regler) g.gain.value = ton.pegel; };

export function starteEinstellungen({ geraet, aendere, kontext }) {
	const m = { offen: false, wahl: 0, zuZeit: 0, werte: ladeWerte() };
	const neu = (art, klasse, text) => { const e = document.createElement(art); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; return e; };
	const wurzel = neu('div'); wurzel.id = 'sEinst'; wurzel.hidden = true;
	const fenster = neu('div', 'eFenster'); wurzel.appendChild(fenster);
	document.body.appendChild(wurzel);
	let zeilen = []; // { art: 'opt' | 'std' | 'fertig', def, knoepfe, kasten }

	const speichere = () => { try { localStorage.setItem(SPEICHER, JSON.stringify(m.werte)); } catch { /* egal */ } };
	const gesperrt = def => def.sperre?.(kontext) || '';

	// Wert setzen und anwenden (speichern = false beim Programmstart)
	m.setze = (key, wert, speichern = true) => {
		m.werte[key] = wert;
		if (key === 'lautstaerke') setzeLautstaerke(Number(wert));
		if (GRUPPE[key]) setzeGruppe(GRUPPE[key], Number(wert));
		if (speichern) speichere();
		aendere(key, wert);
		if (m.offen) auffrischen();
	};
	// Alles auf die Voreinstellung
	m.standard = () => { for (const o of OPTIONEN) if (!gesperrt(o) && m.werte[o.key] !== o.standard) m.setze(o.key, o.standard); kontext.meldung?.('Einstellungen zurückgesetzt'); };
	m.wechsle = (z, richtung, umlaufen) => {
		if (!z || z.art !== 'opt' || gesperrt(z.def)) return;
		const liste = z.def.werte.map(v => v[0]); let n = liste.indexOf(m.werte[z.def.key]) + richtung;
		if (umlaufen) n = (n + liste.length) % liste.length; else n = Math.max(0, Math.min(liste.length - 1, n));
		if (liste[n] !== m.werte[z.def.key]) m.setze(z.def.key, liste[n]);
	};

	function kopf() {
		const k = neu('div', 'eKopf'); k.appendChild(neu('b', '', 'Einstellungen'));
		const x = neu('button', '', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Schließen'); x.addEventListener('click', () => m.schliesse()); k.appendChild(x);
		return k;
	}
	function baue() {
		fenster.replaceChildren(kopf()); zeilen = [];
		const liste = neu('div', 'eListe'); fenster.appendChild(liste);
		OPTIONEN.forEach(def => {
			const kasten = neu('div', 'eZeile'); kasten.appendChild(neu('span', 'eTitel', def.titel));
			const werte = neu('div', 'eWerte');
			const z = { art: 'opt', def, kasten, knoepfe: [], zusatz: neu('small', 'eZusatz') };
			const nr = zeilen.length;
			for (const [wert, text] of def.werte) {
				const b = neu('button', '', text); b.type = 'button'; b.dataset.wert = wert;
				b.addEventListener('click', () => { m.wahl = nr; if (!gesperrt(def)) m.setze(def.key, wert); else zeige(); });
				werte.appendChild(b); z.knoepfe.push(b);
			}
			kasten.append(werte, z.zusatz); liste.appendChild(kasten); zeilen.push(z);
		});
		const fuss = neu('div', 'eFuss');
		for (const [art, text] of [['std', 'Alles auf Standard'], ['fertig', 'Fertig']]) {
			const b = neu('button', art === 'fertig' ? 'eFertig' : '', text); b.type = 'button';
			const nr = zeilen.length; b.addEventListener('click', () => { m.wahl = nr; m.tue(); });
			fuss.appendChild(b); zeilen.push({ art, kasten: b });
		}
		fenster.appendChild(fuss);
		fenster.appendChild(neu('p', 'eTipp'));
		if (m.wahl >= zeilen.length) m.wahl = 0;
		auffrischen();
	}
	// Markierungen, Zusatztexte und Sperren neu setzen
	function auffrischen() {
		for (const z of zeilen) {
			if (z.art !== 'opt') continue;
			const sp = gesperrt(z.def);
			z.kasten.classList.toggle('gesperrt', !!sp);
			for (const b of z.knoepfe) b.classList.toggle('gewaehlt', b.dataset.wert === (z.def.fest?.(kontext) || m.werte[z.def.key]));
			const teile = [sp || z.def.hinweis || '', z.def.info?.(kontext) || ''].filter(Boolean);
			z.zusatz.textContent = teile.join(' · ');
		}
		const g = geraet(), tipp = fenster.querySelector('.eTipp');
		if (tipp) tipp.textContent = g === 'pad' ? 'Steuerkreuz: Zeile und Wert wählen · A: nächster Wert · B: zu' : g === 'pc' ? 'Pfeile: Zeile und Wert wählen · Eingabe: nächster Wert · Esc: zu' : 'Antippen zum Ändern';
		zeige();
	}
	function zeige() { zeilen.forEach((z, i) => z.kasten.classList.toggle('an', i === m.wahl)); zeilen[m.wahl]?.kasten.scrollIntoView?.({ block: 'nearest' }); }

	m.oeffne = () => {
		if (m.offen) return;
		if (document.pointerLockElement) document.exitPointerLock?.();
		document.activeElement?.blur?.();
		m.offen = true; m.wahl = 0; wurzel.hidden = false; baue();
	};
	m.schliesse = () => { if (!m.offen) return; m.offen = false; wurzel.hidden = true; m.zuZeit = performance.now(); };
	m.schalte = () => { if (m.offen) m.schliesse(); else m.oeffne(); };
	m.zurueck = () => m.schliesse();
	m.tue = () => {
		const z = zeilen[m.wahl]; if (!z) return;
		if (z.art === 'fertig') m.schliesse(); else if (z.art === 'std') m.standard(); else m.wechsle(z, 1, true);
	};
	// Steuerkreuz / Pfeile: hoch/runter wechselt die Zeile, links/rechts den Wert
	m.bewege = (dx, dy) => {
		if (dy) { m.wahl = Math.max(0, Math.min(zeilen.length - 1, m.wahl + dy)); zeige(); }
		else if (dx) m.wechsle(zeilen[m.wahl], dx, false);
	};
	m.taste = code => {
		if (code === 'Escape' || code === 'Tab' || code === 'Backspace') m.zurueck();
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
	wurzel.addEventListener('wheel', e => e.stopPropagation(), { passive: true });
	m.auffrischen = () => { if (m.offen) auffrischen(); };
	return m;
}
