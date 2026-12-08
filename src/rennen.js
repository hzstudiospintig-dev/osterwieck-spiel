// Rennmodus (Zeitfahren, seit 07.12.2026): Startbogen am Markt in Osterwieck, drei Rundkurse aus Checkpoints auf echten Straßen
// (Daten: rennen_strecken.js), Countdown, Rundenzeiten, Bestenliste (lokal im Browser + im Mehrspieler per Nachricht „rz“ an die
// anderen Spieler der Runde, kein Server). Gefahren wird nur mit den drei Sportwagen (fahrzeuge/sportwagen.js), ohne Leistungs-Tuning (fair).
// Bedienung: am Startbogen G oder Knopf „Rennen starten“ → Strecke wählen (Taste 1–3 oder antippen) · im Rennen G oder „Abbrechen“.
import * as THREE from 'three';
import { STRECKEN_DATEN, STRECKEN_VERSION } from './rennen_strecken.js';
import { SPORTWAGEN, SPORT_ART0 } from './fahrzeuge/sportwagen.js';
import { rennenTon } from './ton.js'; // Ton

const SPEICHER = 'osterwieck-spiel-rennen-v' + STRECKEN_VERSION; // neue Streckenführung = neuer Schlüssel; die alten Zeiten (…-v1) bleiben unberührt im Speicher, zählen aber nicht mehr
const TORWEITE = 17;      // so nah (m, in der Draufsicht) muss das Auto an den Checkpoint heran
const STARTWEITE = 28;    // so nah am Startbogen erscheint „Rennen starten“
const ZAEHLEN = 3.2;      // Sekunden Countdown (3 – 2 – 1 – LOS)
export const STRECKEN = [
	{ id: 'a', name: 'Altstadt-Runde', text: 'nur durch Osterwieck', runden: 2 },
	{ id: 'b', name: 'Osterwieck und Umland', text: 'über die Dörfer im Westen', runden: 1 },
	{ id: 'c', name: 'Ganz woanders', text: 'Ilsenburg und Landstraßen im Süden', runden: 1, weg: true },
].map(s => ({ ...s, ...STRECKEN_DATEN[s.id], punkte: STRECKEN_DATEN[s.id].punkte }));

const zeitText = ms => { if (!(ms >= 0)) return '–'; const m = Math.floor(ms / 60000), s = (ms % 60000) / 1000; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };

// ---------- Bestenliste ----------
function ladeLokal() { try { const d = JSON.parse(localStorage.getItem(SPEICHER) || 'null'); return d && typeof d === 'object' ? d : {}; } catch { return {}; } }
function speichereLokal(d) { try { localStorage.setItem(SPEICHER, JSON.stringify(d)); } catch { /* ohne Speicher geht es auch */ } }

export function starteRennen(ctx) {
	const { scene, camera, ich, fz, grund, netz, allein, kurzTipp, tasten } = ctx;
	let wahlNr = 0; // Controller/Tastatur: markierte Strecke im Menü
	const R = { phase: 'aus', s: null, auto: null, cp: 1, runde: 0, t0: 0, tRunde: 0, runden: [], zaehlStart: 0, ort: null };
	const lokal = ladeLokal();                    // { a: [{n,z,a,d}], b: [], c: [] } – nur meine Zeiten
	const fremd = { a: [], b: [], c: [] };        // Zeiten der anderen (nur in dieser Runde, kommen übers Netz)
	const el = (art, klasse, text) => { const e = document.createElement(art); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; return e; };
	const slot = () => Math.abs([...String(ich.id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) % 6;

	function bestenListe(id) { // je Name die beste Zeit, sortiert
		const alle = [...(lokal[id] || []), ...(fremd[id] || [])], best = new Map();
		for (const e of alle) { const alt = best.get(e.n); if (!alt || e.z < alt.z) best.set(e.n, e); }
		return [...best.values()].sort((a, b) => a.z - b.z);
	}
	const meineBeste = id => (lokal[id] || []).reduce((m, e) => Math.min(m, e.z), Infinity);

	// ---------- Netz ----------
	const eintragOk = e => e && typeof e.n === 'string' && Number.isFinite(+e.z) && e.z > 5000 && e.z < 3600000 && Number.isInteger(+e.a);
	function mischeEin(l) { // l = { a: [...], b: [...], c: [...] } → true, wenn etwas Neues dabei war
		let neu = false;
		for (const id of ['a', 'b', 'c']) for (const e of Array.isArray(l?.[id]) ? l[id].slice(0, 12) : []) {
			if (!eintragOk(e)) continue;
			const k = { n: String(e.n).slice(0, 16), z: Math.round(+e.z), a: +e.a, d: +e.d || 0 };
			if (k.n === ich.name && (lokal[id] || []).some(x => x.z === k.z)) continue;
			if (fremd[id].some(x => x.n === k.n && x.z === k.z)) continue;
			fremd[id].push(k); neu = true;
			if (fremd[id].length > 60) fremd[id].sort((x, y) => x.z - y.z).length = 40;
		}
		return neu;
	}
	const alsNachricht = () => ({ t: 'rz', v: STRECKEN_VERSION, l: { a: bestenListe('a').slice(0, 8), b: bestenListe('b').slice(0, 8), c: bestenListe('c').slice(0, 8) } });
	const sendeMeine = () => ({ t: 'rz', v: STRECKEN_VERSION, l: { a: (lokal.a || []).slice(0, 5), b: (lokal.b || []).slice(0, 5), c: (lokal.c || []).slice(0, 5) } });
	let letzteAnzahl = -1, gesendet = false;
	// Nachricht „rz“: Gastgeber gibt Neues an alle weiter, Mitspieler übernehmen nur
	function empfange(m) { if (m?.v !== STRECKEN_VERSION) return; /* Zeiten von alten Strecken (ohne/andere Version) zählen nicht */ if (mischeEin(m?.l) && netz.istGastgeber && netz.aktiv) netz.rundruf(alsNachricht()); if (R.phase === 'wahl') zeichneMenue(); }
	function teile(eintrag, id) {
		if (!netz.aktiv || (!netz.istGastgeber && !netz.zumGastgeber)) return;
		if (netz.istGastgeber) netz.rundruf(alsNachricht()); else netz.sende({ t: 'rz', v: STRECKEN_VERSION, l: { [id]: [eintrag] } });
	}

	// ---------- Welt: Startbogen, Tor, Pfeil ----------
	const gruppe = new THREE.Group(); scene.add(gruppe);
	const mat = (farbe, o = 1) => new THREE.MeshBasicMaterial({ color: farbe, transparent: o < 1, opacity: o, depthWrite: o >= 1, side: THREE.DoubleSide, fog: false });
	const bogen = new THREE.Group(); gruppe.add(bogen);
	{ // Zielfahne: Schachbrett
		const c = document.createElement('canvas'); c.width = 128; c.height = 16; const x = c.getContext('2d');
		for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4'; x.fillRect(i * 8, j * 8, 8, 8); }
		const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
		const brueckeMat = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
		const mast = new THREE.BoxGeometry(0.45, 6.2, 0.45), balken = new THREE.BoxGeometry(11.5, 1.1, 0.4);
		const rot = mat(0xd8232a), m1 = new THREE.Mesh(mast, rot), m2 = new THREE.Mesh(mast, rot), b = new THREE.Mesh(balken, brueckeMat);
		m1.position.set(-5.4, 3.1, 0); m2.position.set(5.4, 3.1, 0); b.position.set(0, 6.0, 0);
		const linie = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 0.7), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
		linie.rotation.x = -Math.PI / 2; linie.position.y = 0.07;
		bogen.add(m1, m2, b, linie);
		bogen.userData.mast = [m1, m2];
	}
	const tor = [0, 1].map(i => {
		const g = new THREE.Group();
		const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 6, 20), mat(i ? 0xffc83a : 0x35ff9a, i ? 0.55 : 0.95));
		const strahl = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 30, 12, 1, true), mat(i ? 0xffc83a : 0x35ff9a, i ? 0.1 : 0.2));
		strahl.rotation.x = Math.PI / 2; strahl.position.y = 0; strahl.scale.set(1, 1, 1);
		g.add(ring, strahl); g.visible = false; gruppe.add(g); return { g, ring, strahl };
	});
	function setzeTor(i, p, nr) { // p = Punkt [x, z, richtung, breite] oder null
		const t = tor[i];
		if (!p) { t.g.visible = false; return; }
		const b = grund.boden(p[0], p[1], 0, 3000);
		if (!b) { t.g.visible = false; return; }
		const r = Math.min(8.5, Math.max(4.2, p[3] / 2 + 2.2));
		t.g.position.set(p[0], b.y + r * 0.55, p[1]); t.g.rotation.set(0, p[2], 0);
		t.ring.scale.set(r, r * 0.8, r); t.strahl.scale.set(r * 0.9, r * 0.9, 1);
		t.strahl.position.y = 14; t.strahl.rotation.x = 0; t.strahl.scale.set(r * 0.9, 1, r * 0.9);
		t.g.visible = true;
	}
	function setzeBogen(punkt) { // Bogen an den Startpunkt der Strecke
		const b = grund.boden(punkt[0], punkt[1], 0, 3000);
		bogen.position.set(punkt[0], b ? b.y : 0, punkt[1]); bogen.rotation.y = punkt[2]; bogen.userData.y = !!b;
		const weite = Math.max(5.2, punkt[3] / 2 + 2.4); bogen.userData.mast.forEach((m, i) => { m.position.x = (i ? 1 : -1) * weite; });
		bogen.children[2].scale.x = weite / 5.4;
	}
	const MARKT = STRECKEN[0].punkte[0]; setzeBogen(MARKT);

	// ---------- Oberfläche ----------
	const stil = el('style'); stil.textContent = `
.rnKnopf{position:fixed;left:50%;bottom:21%;transform:translateX(-50%);z-index:30;padding:12px 22px;border-radius:26px;border:2px solid #fff;background:#d8232a;color:#fff;font:700 17px system-ui,sans-serif;touch-action:none;box-shadow:0 2px 10px #0008}
.rnKnopf[hidden],.rnBox[hidden],.rnZahl[hidden],.rnPfeil[hidden],.rnAbbruch[hidden],.rnMenue[hidden]{display:none}
.rnBox{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:30;min-width:210px;padding:6px 14px;border-radius:12px;background:#000a;color:#fff;font:600 15px/1.35 system-ui,sans-serif;text-align:center;pointer-events:none}
.rnBox b{font-size:22px;font-variant-numeric:tabular-nums}
.rnZahl{position:fixed;left:0;right:0;top:28%;z-index:31;text-align:center;font:800 min(26vw,150px)/1 system-ui,sans-serif;color:#fff;text-shadow:0 3px 14px #000;pointer-events:none}
.rnPfeil{position:fixed;left:50%;top:92px;margin-left:-26px;width:52px;height:52px;z-index:30;pointer-events:none;transition:transform .05s}
.rnPfeil:before{content:'';position:absolute;left:8px;top:2px;border:18px solid transparent;border-bottom:40px solid #35ff9a;border-top:0;filter:drop-shadow(0 1px 3px #000)}
.rnPfeil span{position:absolute;left:-20px;right:-20px;top:50px;text-align:center;color:#fff;font:700 13px system-ui,sans-serif;text-shadow:0 1px 3px #000}
.rnAbbruch{position:fixed;right:10px;top:150px;z-index:30;padding:8px 14px;border-radius:18px;border:2px solid #fff;background:#000b;color:#fff;font:700 14px system-ui,sans-serif;touch-action:none}
.rnMenue{position:fixed;inset:0;z-index:40;background:#000b;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif}
.rnMenue>div{width:min(560px,94vw);max-height:92vh;overflow:auto;background:#1b1d22;color:#fff;border-radius:14px;padding:14px 16px}
.rnMenue h2{margin:0 0 4px;font-size:20px}.rnMenue p{margin:2px 0 8px;color:#bbb;font-size:13px}
.rnStr{border:1px solid #444;border-radius:10px;padding:8px 10px;margin:8px 0;background:#262930}
.rnStr button{float:right;margin-left:8px;padding:8px 14px;border-radius:16px;border:0;background:#d8232a;color:#fff;font:700 14px system-ui,sans-serif;touch-action:manipulation}
.rnStr button:disabled{background:#555;color:#999}
.rnStr.sel{outline:3px solid #ffb02e;background:#33363e}
.rnStr ol{margin:4px 0 0;padding-left:22px;font-size:13px;color:#ddd}.rnStr small{color:#aaa}
.rnZu{margin-top:6px;padding:8px 16px;border-radius:16px;border:1px solid #777;background:#333;color:#fff;font:600 14px system-ui,sans-serif}
.rnWarn{color:#ffb74d;font-size:13px;margin:4px 0}`;
	document.head.appendChild(stil);
	const knopf = el('button', 'rnKnopf', 'Rennen starten (G)'); knopf.type = 'button'; knopf.hidden = true;
	const box = el('div', 'rnBox'); box.hidden = true;
	const zahl = el('div', 'rnZahl'); zahl.hidden = true;
	const pfeil = el('div', 'rnPfeil'); pfeil.hidden = true; const pfeilText = el('span'); pfeil.appendChild(pfeilText);
	const abbruch = el('button', 'rnAbbruch', 'Abbrechen (G)'); abbruch.type = 'button'; abbruch.hidden = true;
	const menue = el('div', 'rnMenue'); menue.hidden = true;
	document.body.append(knopf, box, zahl, pfeil, abbruch, menue);
	for (const e of [knopf, abbruch, menue]) for (const art of ['pointerdown', 'pointerup', 'mousedown', 'touchstart']) e.addEventListener(art, ev => ev.stopPropagation());
	knopf.addEventListener('click', () => oeffne());
	abbruch.addEventListener('click', () => beende('Rennen abgebrochen.'));
	menue.addEventListener('contextmenu', e => e.preventDefault());

	// Darf dieses Fahrzeug fahren? → null = ja, sonst der Grund
	function pruefeAuto() {
		const a = fz(ich.imAuto);
		if (!a || ich.sitz !== 0) return 'Setz dich in einen Sportwagen (Fahrzeug-Menü V: Fornace 8, Taurino Mantis oder Pfeiler RS).';
		if (!a.istSport) return 'Nur die drei Sportwagen sind im Rennen erlaubt (Fahrzeug-Menü V).';
		if (a.tw.grip !== 1 || a.tw.brems !== 1 || a.fahr.leistung !== a.fahrSerie.leistung || a.fahr.anfahr !== a.fahrSerie.anfahr || a.fahr.vEnde !== a.fahrSerie.vEnde) return 'Leistungs-Tuning ist im Rennen nicht erlaubt (Motor, Bremsen, Fahrwerk, Tieferlegung auf Serie).';
		return null;
	}
	function oeffne() {
		if (R.phase !== 'aus' && R.phase !== 'fertig') return;
		R.phase = 'wahl'; if (document.pointerLockElement) document.exitPointerLock?.();
		zeichneMenue();
	}
	function schliesseMenue() { if (R.phase === 'wahl' || R.phase === 'fertig') { R.phase = 'aus'; menue.hidden = true; zurueckZumMarkt(); } }
	function zeichneMenue() {
		menue.hidden = false; menue.replaceChildren();
		const k = el('div'); menue.appendChild(k);
		k.append(el('h2', '', 'Rennen: Zeitfahren'), el('p', '', 'Nur Sportwagen, ohne Leistungs-Tuning. Checkpoints der Reihe nach durchfahren, die Zeit läuft nach dem Countdown. Strecke wählen (1, 2, 3) · Esc schließt.'));
		const grund1 = pruefeAuto(); if (grund1) k.appendChild(el('div', 'rnWarn', grund1));
		STRECKEN.forEach((s, i) => {
			const b = el('div', 'rnStr' + (i === wahlNr ? ' sel' : '')), t = el('button', '', 'Start ' + (i + 1)); t.type = 'button'; t.disabled = !!grund1;
			t.addEventListener('click', () => starte(i));
			const lang = (s.laenge / 1000).toFixed(1).replace('.', ',') + ' km';
			b.append(t, el('b', '', s.name), el('br'), el('small', '', s.text + ' · ' + s.runden + (s.runden > 1 ? ' Runden' : ' Runde') + ' · ' + lang + ' je Runde' + (s.weg ? ' · du wirst hingesetzt und danach zurück an den Markt' : '')));
			const l = bestenListe(s.id).slice(0, 5), o = el('ol');
			if (!l.length) b.appendChild(el('div', '', 'Noch keine Zeit.'));
			for (const e of l) o.appendChild(el('li', '', zeitText(e.z) + '  ' + e.n + (SPORTWAGEN[e.a - SPORT_ART0] ? ' (' + SPORTWAGEN[e.a - SPORT_ART0].name.split(' ')[0] + ')' : '')));
			if (l.length) b.appendChild(o);
			k.appendChild(b);
		});
		const zu = el('button', 'rnZu', 'Schließen'); zu.type = 'button'; zu.addEventListener('click', schliesseMenue); k.appendChild(zu);
		k.appendChild(el('p', 'rnPadTipp', ctx.padAktiv() ? 'Steuerkreuz hoch/runter wählen · A starten · B schließen' : ''));
	}

	// ---------- Ablauf ----------
	function stelleAnLinie(a, punkt, versatz = true) {
		const idx = slot(), seite = versatz ? (idx % 3 - 1) * 2.4 : 0, zurueck = versatz ? Math.floor(idx / 3) * 7 + 3 : 0, r = punkt[2];
		const x = punkt[0] + Math.cos(r) * seite - Math.sin(r) * zurueck, z = punkt[1] - Math.sin(r) * seite - Math.cos(r) * zurueck;
		const g = grund.boden(x, z, 0, 3000); if (!g) return false;
		a.stelle(x, g.y, z, r); ich.pos.copy(a.pos); return true;
	}
	function starte(i) {
		const grund1 = pruefeAuto(); if (grund1) { zeichneMenue(); return; }
		const s = STRECKEN[i], a = fz(ich.imAuto);
		R.s = s; R.auto = a; R.cp = 1; R.runde = 0; R.runden = []; R.phase = 'sucht'; R.sucheSeit = performance.now(); R.anzeigeCp = 0;
		menue.hidden = true; abbruch.hidden = false; knopf.hidden = true;
		setzeBogen(s.punkte[0]);
	}
	function beginneZaehlen(jetzt) { R.phase = 'zaehlt'; R.zaehlStart = jetzt; R.zn = null; setzeTor(0, R.s.punkte[1], 1); setzeTor(1, R.s.punkte[Math.min(2, R.s.punkte.length - 1)], 2); }
	function zurueckZumMarkt() {
		const a = R.auto; setzeBogen(MARKT);
		if (!a || ich.imAuto !== a.id || !R.s?.weg) return;
		if (stelleAnLinie(a, [MARKT[0], MARKT[1], MARKT[2] + Math.PI, MARKT[3]], true)) { a.tempo = 0; } // hinter den Bogen, mit der Nase zum Markt
	}
	function beende(text) {
		const war = R.phase !== 'aus' && R.phase !== 'wahl' && R.phase !== 'fertig';
		for (const t of tor) t.g.visible = false;
		abbruch.hidden = true; box.hidden = true; zahl.hidden = true; pfeil.hidden = true;
		if (R.phase === 'fertig') return;
		R.phase = 'aus';
		if (war) { kurzTipp(text, 2500); zurueckZumMarkt(); }
	}
	function ziel(jetzt) {
		rennenTon('ziel'); // Ton
		const gesamt = jetzt - R.t0, s = R.s, id = s.id;
		const eintrag = { n: ich.name || 'Spieler', z: Math.round(gesamt), a: R.auto?.art ?? SPORT_ART0, d: Date.now() };
		const vorher = meineBeste(id);
		(lokal[id] = lokal[id] || []).push(eintrag); lokal[id].sort((x, y) => x.z - y.z); lokal[id].length = Math.min(lokal[id].length, 10); speichereLokal(lokal);
		teile(eintrag, id);
		const platz = bestenListe(id).findIndex(e => e.n === eintrag.n && e.z === eintrag.z) + 1;
		R.phase = 'fertig'; for (const t of tor) t.g.visible = false; abbruch.hidden = true; box.hidden = true; pfeil.hidden = true;
		menue.hidden = false; menue.replaceChildren();
		const k = el('div'); menue.appendChild(k);
		k.append(el('h2', '', 'Ziel: ' + zeitText(gesamt)), el('p', '', s.name + (gesamt < vorher ? ' · NEUE BESTZEIT' : ' · Bestzeit ' + zeitText(vorher)) + (platz ? ' · Platz ' + platz + ' der Liste' : '')));
		R.runden.forEach((r, n) => k.appendChild(el('div', '', 'Runde ' + (n + 1) + ': ' + zeitText(r))));
		const o = el('ol'); for (const e of bestenListe(id).slice(0, 5)) o.appendChild(el('li', '', zeitText(e.z) + '  ' + e.n)); k.appendChild(o);
		const nochmal = el('button', 'rnZu', 'Nochmal'); nochmal.type = 'button'; nochmal.addEventListener('click', nochmalFahren);
		const zu = el('button', 'rnZu', 'Schließen'); zu.type = 'button'; zu.addEventListener('click', () => { R.phase = 'aus'; menue.hidden = true; zurueckZumMarkt(); });
		k.append(nochmal, document.createTextNode(' '), zu);
	}

	function nochmalFahren() { R.phase = 'aus'; menue.hidden = true; zurueckZumMarkt(); oeffne(); }
	// Controller: Steuerkreuz hoch/runter wählt die Strecke, A startet (bzw. „Nochmal“ nach dem Ziel), B schließt
	function padBewege(dy) { if (R.phase !== 'wahl') return; wahlNr = (wahlNr + dy + STRECKEN.length) % STRECKEN.length; zeichneMenue(); }
	function padOk() { if (R.phase === 'wahl') starte(wahlNr); else if (R.phase === 'fertig') nochmalFahren(); }
	function padZu() { schliesseMenue(); }
	// X im Sportwagen am Startbogen: Menü auf. Im Rennen nur anzeigen, dass man halten muss (Abbrechen: padAbbruch). true = X gehörte dem Rennen.
	function padKnopf() {
		if (R.phase === 'aus' && nahAmStart()) { oeffne(); return true; }
		if (R.phase === 'sucht' || R.phase === 'zaehlt' || R.phase === 'lauf') { kurzTipp('X halten: Rennen abbrechen', 1500); return true; }
		return false;
	}
	function padAbbruch() { if (R.phase === 'sucht' || R.phase === 'zaehlt' || R.phase === 'lauf') beende('Rennen abgebrochen.'); }
	// Menü-Eintrag „Rennen“ (Handy, Controller): wie Taste G
	function umschalte() {
		if (R.phase === 'aus' && !nahAmStart()) { kurzTipp('Erst zum Startbogen am Markt fahren (auf der Karte markiert).', 3000); return false; }
		return taste('KeyG');
	}
	function taste(code) { // von main.js bei jedem Tastendruck: true = Taste gehörte dem Rennen
		if (code === 'KeyG') {
			if (R.phase === 'aus') { const nah = nahAmStart(); if (nah) oeffne(); return nah; } // (vorher: nach oeffne() war nahAmStart() falsch → main.js schloss das Menü sofort wieder)
			if (R.phase === 'wahl' || R.phase === 'fertig') { schliesseMenue(); return true; }
			beende('Rennen abgebrochen.'); return true;
		}
		if (R.phase === 'wahl') {
			if (code === 'Escape') { schliesseMenue(); return true; }
			const m = /^(Digit|Numpad)([1-3])$/.exec(code); if (m) { starte(+m[2] - 1); return true; }
			return true;
		}
		if (R.phase === 'fertig' && code === 'Escape') { schliesseMenue(); return true; }
		return false;
	}
	const nahAmStart = () => R.phase === 'aus' && Math.hypot(ich.pos.x - MARKT[0], ich.pos.z - MARKT[1]) < STARTWEITE;

	// Einmal pro Bild (nach der Fahrt des eigenen Autos)
	function update(dt, jetzt) {
		// Mehrspieler: Zeiten teilen (neue Mitspieler bekommen die Liste vom Gastgeber, Mitspieler schicken ihre beim Beitritt)
		if (netz.aktiv) {
			if (netz.istGastgeber) { if (andereAnzahl() !== letzteAnzahl) { letzteAnzahl = andereAnzahl(); if (letzteAnzahl > 0) netz.rundruf(alsNachricht()); } }
			else if (!gesendet && netz.zumGastgeber?.open) { gesendet = true; netz.sende(sendeMeine()); }
		}
		const nah = Math.hypot(ich.pos.x - MARKT[0], ich.pos.z - MARKT[1]);
		if (R.phase === 'aus' || R.phase === 'wahl' || R.phase === 'fertig') {
			if (bogen.userData.y === false && nah < 600) setzeBogen(MARKT); // Kachel kam erst später: Höhe nachholen
			bogen.visible = nah < 700 || R.phase !== 'aus';
			knopf.hidden = !(R.phase === 'aus' && nah < STARTWEITE);
			if (!knopf.hidden) knopf.textContent = (ich.imAuto >= 0 && fz(ich.imAuto)?.istSport ? 'Rennen starten' : 'Rennen (Sportwagen nötig)') + ctx.tasteText();
			return;
		}
		const a = R.auto;
		if (!a || ich.imAuto !== a.id || ich.sitz !== 0) { beende('Rennen abgebrochen (du bist ausgestiegen).'); return; }
		knopf.hidden = true; abbruch.hidden = false; abbruch.textContent = 'Abbrechen' + ctx.abbruchText(); bogen.visible = true;
		const P = R.s.punkte;
		if (R.phase === 'sucht') { // zum Start setzen und warten, bis die Straße dort geladen ist
			const p0 = P[0]; stelleAnLinie(a, p0); a.tempo = 0;
			if (ctx.bereit(p0[0], p0[1])) { setzeBogen(p0); beginneZaehlen(jetzt); }
			else { zahl.hidden = false; zahl.textContent = '…'; if (jetzt - R.sucheSeit > 25000) { beende('Start nicht geladen. Rennen abgebrochen.'); return; } }
			if (R.phase === 'sucht') return;
		}
		if (R.phase === 'zaehlt') {
			stelleAnLinie(a, P[0]); a.tempo = 0; // das Auto steht bis zum Start
			const t = (jetzt - R.zaehlStart) / 1000, n = Math.ceil(ZAEHLEN - t - 0.2);
			zahl.hidden = false; zahl.textContent = n > 0 ? String(n) : 'LOS!';
			if (n !== R.zn) { R.zn = n; rennenTon(n > 0 ? 'zaehl' : 'los'); } // Ton: Countdown-Piep
			if (t >= ZAEHLEN) { R.phase = 'lauf'; R.t0 = R.tRunde = jetzt; setzeTor(0, P[1], 1); setzeTor(1, P[Math.min(2, P.length - 1)], 2); setTimeout(() => { if (R.phase === 'lauf') zahl.hidden = true; }, 700); }
			else zeigeBox(jetzt, 0);
			return;
		}
		// Rennen läuft
		const ziel0 = R.cp >= P.length ? P[0] : P[R.cp];
		const dx = a.pos.x - ziel0[0], dz = a.pos.z - ziel0[1];
		if (Math.hypot(dx, dz) < TORWEITE) {
			R.cp++; if (R.cp <= P.length) rennenTon('cp'); // Ton: Checkpoint
			if (R.cp > P.length) { // Start/Ziel erreicht: Runde zu Ende
				R.runden.push(jetzt - R.tRunde); R.tRunde = jetzt; R.runde++;
				if (R.runde >= R.s.runden) { ziel(jetzt); return; }
				R.cp = 1; rennenTon('runde'); kurzTipp('Runde ' + R.runde + ': ' + zeitText(R.runden[R.runden.length - 1]), 2500);
			}
		}
		const aktuell = R.cp >= P.length ? P[0] : P[R.cp], danach = R.cp >= P.length ? null : (R.cp + 1 >= P.length ? P[0] : P[R.cp + 1]);
		setzeTor(0, aktuell, 1); setzeTor(1, danach, 2);
		// Pfeil: Richtung zum nächsten Checkpoint relativ zur Kamera
		const fw = new THREE.Vector3(); camera.getWorldDirection(fw);
		const w = Math.atan2(aktuell[0] - a.pos.x, aktuell[1] - a.pos.z) - Math.atan2(fw.x, fw.z);
		pfeil.hidden = false; pfeil.style.transform = 'rotate(' + (-w) + 'rad)';
		const d = Math.hypot(aktuell[0] - a.pos.x, aktuell[1] - a.pos.z); pfeilText.textContent = Math.round(d) + ' m';
		pfeilText.style.transform = 'rotate(' + w + 'rad)';
		zeigeBox(jetzt, 1);
	}
	function zeigeBox(jetzt, lauf) {
		const P = R.s.punkte; box.hidden = false;
		const tg = lauf ? jetzt - R.t0 : 0, tr = lauf ? jetzt - R.tRunde : 0;
		const best = meineBeste(R.s.id);
		box.replaceChildren(el('div', '', R.s.name + ' · Runde ' + Math.min(R.runde + 1, R.s.runden) + '/' + R.s.runden + ' · Tor ' + Math.min(R.cp, P.length) + '/' + P.length));
		const b = el('b', '', zeitText(tg)); box.appendChild(b);
		box.appendChild(el('div', '', 'Runde ' + zeitText(tr) + (isFinite(best) ? ' · Bestzeit ' + zeitText(best) : '') + (R.runden.length ? ' · letzte ' + zeitText(R.runden[R.runden.length - 1]) : '')));
	}
	const andereAnzahl = () => ctx.andereAnzahl();

	return { update, taste, padBewege, padOk, padZu, padKnopf, padAbbruch, umschalte, nahAmStart: () => nahAmStart(), get laeuft() { return R.phase === 'sucht' || R.phase === 'zaehlt' || R.phase === 'lauf'; }, empfange, get aktiv() { return R.phase !== 'aus'; }, get menueOffen() { return R.phase === 'wahl' || R.phase === 'fertig'; }, oeffne, beende, state: R, STRECKEN, bestenListe, lokal, MARKT };
}
