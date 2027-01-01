// Rennmodus (seit 07.12.2026, erweitert 12.12.2026): Startbogen am Markt in Osterwieck. Drei Arten:
//   · Zeitfahren   – Rundkurse a/b/c auf echten Straßen, Checkpoints der Reihe nach, Zeit zählt (Sportwagen ohne Leistungs-Tuning)
//   · Rennen       – dieselben Strecken gegeneinander, bis zu 6 Spieler, gleicher Start, Platzierung live (wer zuerst im Ziel ist, gewinnt)
//   · Drift        – drei kurvige Strecken d/e/f, Punkte NUR fürs Querfahren (Winkel × Tempo × Kette). Die Tore zeigen nur den Weg,
//                    sie bringen keine Punkte. Gefahren wird mit den Driftwagen (fahrzeuge/driftwagen.js).
// Alle drei Arten gehen allein oder mit allen Mitspielern (Einladung → Mitmachen → gemeinsamer Start, Ergebnisliste).
// Hat man nicht das passende Auto, bekommt man es am Start hingestellt (auch zu Fuß, nur mit Controller bedienbar).
// Daten der Strecken: rennen_strecken.js (werkzeug/baue_rennstrecken.py). Bestenliste lokal + per Nachricht „rz“ an die Mitspieler.
// Netz der Gruppe: Nachricht „rg“ (a = einl · dabei · raus · los · bereit · start · st · ziel · ende), der Gastgeber reicht sie an alle weiter.
import * as THREE from 'three';
import { STRECKEN_DATEN, STRECKEN_VERSION } from './rennen_strecken.js';
import { SPORTWAGEN, SPORT_ART0 } from './fahrzeuge/sportwagen.js';
import { DRIFTWAGEN, DRIFT_ART0 } from './fahrzeuge/driftwagen.js';
import { rennenTon } from './ton.js'; // Ton

const SPEICHER = 'osterwieck-spiel-rennen-v' + STRECKEN_VERSION; // neue Streckenführung = neuer Schlüssel
const TORWEITE = 17;      // so nah (m, in der Draufsicht) muss das Auto an den Checkpoint heran
const STARTWEITE = 28;    // so nah am Startbogen erscheint „Rennen starten“
const ZAEHLEN = 3.2;      // Sekunden Countdown (3 – 2 – 1 – LOS)
const MAX_GRUPPE = 6;
// Drift-Wertung: ab DRIFT.winkel Grad Querstellung und DRIFT.tempo km/h zählt es. Punkte je Sekunde = km/h × Winkelanteil × Kette.
// Die Kette wächst alle 1,5 s Drift um 0,5 (bis ×5) und wird gutgeschrieben, wenn man 1,2 s nicht mehr quer steht. Wandkontakt: Kette weg.
export const DRIFT = { winkel: 12, tempo: 25, kette: 5, pause: 1.2 };
const MODI = [
	{ id: 'zeit', name: 'Zeitfahren', text: 'Checkpoints der Reihe nach, die Zeit zählt. Sportwagen ohne Leistungs-Tuning.' },
	{ id: 'rennen', name: 'Rennen', text: 'Gegeneinander, bis zu 6 Spieler, gleicher Start. Wer zuerst im Ziel ist, gewinnt.' },
	{ id: 'drift', name: 'Drift', text: 'Punkte nur fürs Querfahren: Winkel × Tempo × Kette. Wand = Kette weg. Die Tore zeigen nur den Weg.' },
];
const ROH = [
	{ id: 'a', name: 'Altstadt-Runde', text: 'nur durch Osterwieck', runden: 2 },
	{ id: 'b', name: 'Osterwieck und Umland', text: 'über die Dörfer im Westen', runden: 1 },
	{ id: 'c', name: 'Ganz woanders', text: 'Ilsenburg und Landstraßen im Süden', runden: 1 },
	{ id: 'd', name: 'Altstadt-Drift', text: 'enge Ecken in Osterwieck', runden: 2, drift: true },
	{ id: 'e', name: 'West-Drift', text: 'Wohnstraßen im Westen von Osterwieck', runden: 1, drift: true },
	{ id: 'f', name: 'Ilsenburg-Drift', text: 'kurvige Wohnstraßen in Ilsenburg', runden: 2, drift: true },
];
const MARKT0 = STRECKEN_DATEN.a.punkte[0];
export const STRECKEN = ROH.map(s => {
	const d = STRECKEN_DATEN[s.id];
	return { ...s, ...d, punkte: d.punkte, weg: Math.hypot(d.punkte[0][0] - MARKT0[0], d.punkte[0][1] - MARKT0[1]) > 30 }; // weg = Start liegt nicht am Markt: man wird hingesetzt
});
const streckenFuer = modus => STRECKEN.filter(s => !!s.drift === (modus === 'drift'));
const zeitText = ms => { if (!(ms >= 0)) return '–'; const m = Math.floor(ms / 60000), s = (ms % 60000) / 1000; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
const punktText = p => Math.round(p).toLocaleString('de-DE');
const modusVon = id => MODI.find(m => m.id === id) || MODI[0];

function ladeLokal() { try { const d = JSON.parse(localStorage.getItem(SPEICHER) || 'null'); return d && typeof d === 'object' ? d : {}; } catch { return {}; } }
function speichereLokal(d) { try { localStorage.setItem(SPEICHER, JSON.stringify(d)); } catch { /* ohne Speicher geht es auch */ } }

// Startaufstellung: zwei nebeneinander, Reihen 7 m versetzt, allein: Mitte. Die Reihen folgen der Straße rückwärts (sonst stünden die hinteren im Garten);
// verstellte Plätze (Zaun, Haus, geparktes Auto) werden übersprungen. Alle Mitspieler rechnen auf derselben Welt, also mit demselben Ergebnis.
export function startPlatz(s, slot, grund) {
	const p0 = s.punkte[0], L = s.linie, n = L.length / 2, r0 = p0[2], vorwaerts = [Math.sin(r0), Math.cos(r0)];
	const auf = d => { // Stelle d Meter hinter der Startlinie: [x, z, Fahrtrichtung]
		let x = p0[0], z = p0[1], rest = d;
		for (let k = 1; k < n; k++) {
			const m = (n - k) % n, ex = L[m * 2] - x, ez = L[m * 2 + 1] - z, l = Math.hypot(ex, ez); if (l < 0.05) continue;
			if (k < 3 && d === rest && (ex * vorwaerts[0] + ez * vorwaerts[1]) / l > 0.4) break;       // die Strecke kommt auf derselben Straße zurück (Wendestrecke): gerade nach hinten
			if (rest <= l) return [x + ex / l * rest, z + ez / l * rest, Math.atan2(-ex, -ez)];
			rest -= l; x = L[m * 2]; z = L[m * 2 + 1];
		}
		return [p0[0] - vorwaerts[0] * d, p0[1] - vorwaerts[1] * d, r0];
	};
	const frei = p => { const g = grund.boden(p.x, p.z, 0, 3000); if (!g) return true; for (const l of [1.7, 0, -1.7]) if (grund.blockiert?.(p.x + Math.sin(p.r) * l, p.z + Math.cos(p.r) * l, 0.95, g.y)) return false; return true; };
	const platz = (d, seite) => { const [x, z, r] = auf(d); return { x: x + Math.cos(r) * seite, z: z - Math.sin(r) * seite, r }; };
	const breit = Math.min(2.2, Math.max(1.5, p0[3] / 2 - 1)); let nr = 0;
	if (slot < 0) { for (let d = 3; d < 20; d += 2) { const p = platz(d, 0); if (frei(p)) return p; } return platz(3, 0); }
	for (let d = 3; d < 90; d += 7) for (const seite of [-breit, breit]) { const p = platz(d, seite); if (frei(p) && nr++ === slot) return p; }
	return platz(3 + Math.floor(slot / 2) * 7, (slot % 2 ? 1 : -1) * breit);
}

export function starteRennen(ctx) {
	const { scene, camera, ich, fz, grund, netz, kurzTipp } = ctx;
	let modusNr = 0, wahlNr = 0;
	const R = { phase: 'aus', modus: 'zeit', s: null, auto: null, cp: 1, runde: 0, t0: 0, tRunde: 0, runden: [], zaehlStart: 0, gruppe: null, einladung: null,
		drift: null, geholt: 0, startDa: false, bereitGesendet: false };
	const lokal = ladeLokal();                    // { a: [{n,z,a,d}], … } – meine Ergebnisse (Drift: z = Punkte)
	const fremd = Object.fromEntries(STRECKEN.map(s => [s.id, []]));
	const el = (art, klasse, text) => { const e = document.createElement(art); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; return e; };
	const istDrift = id => !!STRECKEN.find(s => s.id === id)?.drift;

	// ---------- Bestenliste ----------
	function bestenListe(id) { // je Name das beste Ergebnis (Zeit: kleinste, Drift: meiste Punkte)
		const alle = [...(lokal[id] || []), ...(fremd[id] || [])], best = new Map(), d = istDrift(id), besser = (a, b) => d ? a.z > b.z : a.z < b.z;
		for (const e of alle) { const alt = best.get(e.n); if (!alt || besser(e, alt)) best.set(e.n, e); }
		return [...best.values()].sort((a, b) => d ? b.z - a.z : a.z - b.z);
	}
	const meineBeste = id => (lokal[id] || []).reduce((m, e) => istDrift(id) ? Math.max(m, e.z) : Math.min(m, e.z), istDrift(id) ? -Infinity : Infinity);
	const ergebnisText = (id, z) => istDrift(id) ? punktText(z) + ' Pkt.' : zeitText(z);
	const wagenName = art => (SPORTWAGEN[art - SPORT_ART0] || DRIFTWAGEN[art - DRIFT_ART0])?.name.split(' ')[0] || '';

	// ---------- Netz: Bestenliste („rz“) ----------
	const eintragOk = (e, id) => e && typeof e.n === 'string' && Number.isFinite(+e.z) && (istDrift(id) ? e.z > 0 && e.z < 1e8 : e.z > 5000 && e.z < 3600000) && Number.isInteger(+e.a);
	function mischeEin(l) {
		let neu = false;
		for (const s of STRECKEN) for (const e of Array.isArray(l?.[s.id]) ? l[s.id].slice(0, 12) : []) {
			const id = s.id; if (!eintragOk(e, id)) continue;
			const k = { n: String(e.n).slice(0, 16), z: Math.round(+e.z), a: +e.a, d: +e.d || 0 };
			if (k.n === ich.name && (lokal[id] || []).some(x => x.z === k.z)) continue;
			if (fremd[id].some(x => x.n === k.n && x.z === k.z)) continue;
			fremd[id].push(k); neu = true;
			if (fremd[id].length > 60) { const d = istDrift(id); fremd[id].sort((x, y) => d ? y.z - x.z : x.z - y.z).length = 40; }
		}
		return neu;
	}
	const alsNachricht = () => ({ t: 'rz', v: STRECKEN_VERSION, l: Object.fromEntries(STRECKEN.map(s => [s.id, bestenListe(s.id).slice(0, 8)])) });
	const sendeMeine = () => ({ t: 'rz', v: STRECKEN_VERSION, l: Object.fromEntries(STRECKEN.map(s => [s.id, (lokal[s.id] || []).slice(0, 5)])) });
	let letzteAnzahl = -1, gesendet = false;
	function empfange(m) { if (m?.v !== STRECKEN_VERSION) return; if (mischeEin(m?.l) && netz.istGastgeber && netz.aktiv) netz.rundruf(alsNachricht()); if (R.phase === 'wahl') zeichneMenue(); }
	function teile(eintrag, id) {
		if (!netz.aktiv || (!netz.istGastgeber && !netz.zumGastgeber)) return;
		if (netz.istGastgeber) netz.rundruf(alsNachricht()); else netz.sende({ t: 'rz', v: STRECKEN_VERSION, l: { [id]: [eintrag] } });
	}

	// ---------- Netz: Gruppe („rg“) ----------
	const mitSpielern = () => netz.aktiv && ctx.andereAnzahl() > 0;
	function sendeRg(m) {
		const n = { t: 'rg', v: STRECKEN_VERSION, von: ich.id, ...m };
		if (!netz.aktiv) return;
		if (netz.istGastgeber) netz.rundruf(n); else netz.sende(n);
	}
	// Gastgeber: Nachricht eines Mitspielers an alle weiterreichen; alle: selbst auswerten
	function netzGruppe(m, weiter) {
		if (!m || m.t !== 'rg' || m.v !== STRECKEN_VERSION || typeof m.von !== 'string' || m.von === ich.id) return;
		if (weiter && netz.istGastgeber) netz.rundruf(m);
		const G = R.gruppe, name = typeof m.n === 'string' ? m.n.slice(0, 16) : 'Spieler';
		if (m.a === 'einl') { // Einladung
			if (R.phase === 'aus' || R.phase === 'fertig') zeigeEinladung({ g: String(m.g), s: m.s, modus: m.m, leiter: m.von, n: name, bis: performance.now() + 45000 });
			return;
		}
		if (R.einladung && m.g === R.einladung.g && (m.a === 'ende' || m.a === 'los')) { if (m.a === 'ende') schliesseEinladung(); else { schliesseEinladung(); kurzTipp(R.einladung?.n + ' ist losgefahren.', 2000); } }
		if (!G || m.g !== G.g) return;
		if (m.a === 'dabei' && G.leiter === ich.id && R.phase === 'lobby' && G.teil.size < MAX_GRUPPE) { G.teil.set(m.von, { n: name }); sendeLobby(); zeichneLobby(); rennenTon('cp'); }
		else if (m.a === 'lobby' && G.leiter !== ich.id && Array.isArray(m.l)) { G.teil = new Map(m.l.slice(0, MAX_GRUPPE).filter(e => Array.isArray(e)).map(([id, n]) => [String(id), { n: String(n).slice(0, 16) }])); zeichneLobby(); }
		else if (m.a === 'raus') { G.teil.delete(m.von); if (G.leiter === ich.id && R.phase === 'lobby') sendeLobby(); if (m.von === G.leiter && R.phase === 'lobby') { beende('Rennen abgesagt.'); return; } zeichneLobby(); }
		else if (m.a === 'los' && G.leiter === m.von && R.phase === 'lobby' && Array.isArray(m.l)) { G.liste = m.l.map(String).slice(0, MAX_GRUPPE); if (!G.liste.includes(ich.id)) { beende('Rennen ohne dich gestartet.'); return; } losFahren(); }
		else if (m.a === 'bereit' && G.leiter === ich.id) { G.bereit.add(m.von); pruefeStart(); }
		else if (m.a === 'start' && G.leiter === m.von) { R.startDa = true; if (R.phase === 'sucht' && R.bereitGesendet) beginneZaehlen(performance.now()); }
		else if (m.a === 'st') { const t = G.teil.get(m.von); if (t && Number.isFinite(+m.f)) { t.f = +m.f; t.p = +m.p || 0; } }
		else if (m.a === 'ziel') { const t = G.teil.get(m.von); if (t && Number.isFinite(+m.z)) { t.ziel = +m.z; t.p = +m.p || 0; if (R.phase === 'warten') zeigeGruppenErgebnis(false); else kurzTipp(t.n + ' ist im Ziel' + (R.modus === 'drift' ? ' (' + punktText(t.p) + ' Pkt.)' : ': ' + zeitText(t.ziel)), 2200); } }
		else if (m.a === 'ende' && G.leiter === m.von) { if (R.phase === 'lobby') beende('Rennen abgesagt.'); }
	}
	function sendeLobby() { const G = R.gruppe; if (G?.leiter === ich.id) sendeRg({ a: 'lobby', g: G.g, l: [...G.teil].map(([id, t]) => [id, t.n]) }); }

	// ---------- Welt: Startbogen, Tore ----------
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
		g.add(ring, strahl); g.visible = false; gruppe.add(g); return { g, ring, strahl };
	});
	function setzeTor(i, p) {
		const t = tor[i];
		if (!p) { t.g.visible = false; return; }
		const b = grund.boden(p[0], p[1], 0, 3000);
		if (!b) { t.g.visible = false; return; }
		const r = Math.min(8.5, Math.max(4.2, p[3] / 2 + 2.2));
		t.g.position.set(p[0], b.y + r * 0.55, p[1]); t.g.rotation.set(0, p[2], 0);
		t.ring.scale.set(r, r * 0.8, r);
		t.strahl.position.y = 14; t.strahl.rotation.x = 0; t.strahl.scale.set(r * 0.9, 1, r * 0.9);
		t.g.visible = true;
	}
	function setzeBogen(punkt) {
		const b = grund.boden(punkt[0], punkt[1], 0, 3000);
		bogen.position.set(punkt[0], b ? b.y : 0, punkt[1]); bogen.rotation.y = punkt[2]; bogen.userData.y = !!b;
		const weite = Math.max(5.2, punkt[3] / 2 + 2.4); bogen.userData.mast.forEach((m, i) => { m.position.x = (i ? 1 : -1) * weite; });
		bogen.children[2].scale.x = weite / 5.4;
	}
	const MARKT = MARKT0; setzeBogen(MARKT);

	// ---------- Oberfläche ----------
	const stil = el('style'); stil.textContent = `
.rnKnopf{position:fixed;left:50%;bottom:21%;transform:translateX(-50%);z-index:30;padding:12px 22px;border-radius:26px;border:2px solid #fff;background:#d8232a;color:#fff;font:700 17px system-ui,sans-serif;touch-action:none;box-shadow:0 2px 10px #0008}
.rnKnopf[hidden],.rnBox[hidden],.rnZahl[hidden],.rnPfeil[hidden],.rnAbbruch[hidden],.rnMenue[hidden],.rnEinl[hidden],.rnLobby[hidden],.rnDrift[hidden]{display:none}
.rnBox{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:30;min-width:210px;padding:6px 14px;border-radius:12px;background:#000a;color:#fff;font:600 15px/1.35 system-ui,sans-serif;text-align:center;pointer-events:none}
.rnBox b{font-size:22px;font-variant-numeric:tabular-nums}.rnBox .rnPl{font-size:13px;opacity:.85}
.rnDrift{position:fixed;right:14px;top:38%;z-index:30;padding:8px 14px;border-radius:12px;background:#000a;color:#fff;font:700 15px/1.3 system-ui,sans-serif;text-align:right;pointer-events:none;min-width:150px}
.rnDrift b{display:block;font-size:30px;color:#ffb02e;font-variant-numeric:tabular-nums}.rnDrift i{font-style:normal;color:#35ff9a}.rnDrift .weg{color:#ff5a4d}
.rnZahl{position:fixed;left:0;right:0;top:28%;z-index:31;text-align:center;font:800 min(26vw,150px)/1 system-ui,sans-serif;color:#fff;text-shadow:0 3px 14px #000;pointer-events:none}
.rnPfeil{position:fixed;left:50%;top:92px;margin-left:-26px;width:52px;height:52px;z-index:30;pointer-events:none;transition:transform .05s}
.rnPfeil:before{content:'';position:absolute;left:8px;top:2px;border:18px solid transparent;border-bottom:40px solid #35ff9a;border-top:0;filter:drop-shadow(0 1px 3px #000)}
.rnPfeil span{position:absolute;left:-20px;right:-20px;top:50px;text-align:center;color:#fff;font:700 13px system-ui,sans-serif;text-shadow:0 1px 3px #000}
.rnAbbruch{position:fixed;right:10px;top:150px;z-index:30;padding:8px 14px;border-radius:18px;border:2px solid #fff;background:#000b;color:#fff;font:700 14px system-ui,sans-serif;touch-action:none}
.rnEinl,.rnLobby{position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:35;width:min(460px,92vw);padding:10px 14px;border-radius:12px;background:#1b1d22ee;color:#fff;font:600 14px/1.4 system-ui,sans-serif;box-shadow:0 2px 14px #000a;text-align:center}
.rnEinl button,.rnLobby button{margin:6px 4px 0;padding:8px 16px;border-radius:16px;border:0;background:#d8232a;color:#fff;font:700 14px system-ui,sans-serif}
.rnEinl button.zw,.rnLobby button.zw{background:#444}
.rnMenue{position:fixed;inset:0;z-index:40;background:#000b;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif}
.rnMenue>div{width:min(580px,94vw);max-height:92vh;overflow:auto;background:#1b1d22;color:#fff;border-radius:14px;padding:14px 16px}
.rnMenue h2{margin:0 0 4px;font-size:20px}.rnMenue p{margin:2px 0 8px;color:#bbb;font-size:13px}
.rnModi{display:flex;gap:6px;margin:6px 0 4px}.rnModi button{flex:1;padding:8px 6px;border-radius:12px;border:1px solid #555;background:#2a2d34;color:#ddd;font:700 14px system-ui,sans-serif}
.rnModi button.an{background:#d8232a;color:#fff;border-color:#fff}
.rnStr{border:1px solid #444;border-radius:10px;padding:8px 10px;margin:8px 0;background:#262930}
.rnStr button{float:right;margin-left:8px;padding:8px 14px;border-radius:16px;border:0;background:#d8232a;color:#fff;font:700 14px system-ui,sans-serif;touch-action:manipulation}
.rnStr button.zw{background:#3a5fd8}
.rnStr.sel{outline:3px solid #ffb02e;background:#33363e}
.rnStr ol{margin:4px 0 0;padding-left:22px;font-size:13px;color:#ddd}.rnStr small{color:#aaa}
.rnZu{margin-top:6px;padding:8px 16px;border-radius:16px;border:1px solid #777;background:#333;color:#fff;font:600 14px system-ui,sans-serif}
.rnTab{width:100%;border-collapse:collapse;margin:6px 0;font-size:14px}.rnTab td{padding:3px 6px;border-bottom:1px solid #333}.rnTab tr.ich td{color:#ffb02e;font-weight:700}
.rnWarn{color:#ffb74d;font-size:13px;margin:4px 0}`;
	document.head.appendChild(stil);
	const knopf = el('button', 'rnKnopf', 'Rennen starten (G)'); knopf.type = 'button'; knopf.hidden = true;
	const box = el('div', 'rnBox'); box.hidden = true;
	const driftBox = el('div', 'rnDrift'); driftBox.hidden = true;
	const zahl = el('div', 'rnZahl'); zahl.hidden = true;
	const pfeil = el('div', 'rnPfeil'); pfeil.hidden = true; const pfeilText = el('span'); pfeil.appendChild(pfeilText);
	const abbruch = el('button', 'rnAbbruch', 'Abbrechen (G)'); abbruch.type = 'button'; abbruch.hidden = true;
	const menue = el('div', 'rnMenue'); menue.hidden = true;
	const einl = el('div', 'rnEinl'); einl.hidden = true;
	const lobby = el('div', 'rnLobby'); lobby.hidden = true;
	document.body.append(knopf, box, driftBox, zahl, pfeil, abbruch, menue, einl, lobby);
	for (const e of [knopf, abbruch, menue, einl, lobby]) for (const art of ['pointerdown', 'pointerup', 'mousedown', 'touchstart']) e.addEventListener(art, ev => ev.stopPropagation());
	knopf.addEventListener('click', () => oeffne());
	abbruch.addEventListener('click', () => beende('Rennen abgebrochen.'));
	menue.addEventListener('contextmenu', e => e.preventDefault());

	// ---------- Auto ----------
	// Passt das Auto zur Art? (Zeitfahren/Rennen: Sportwagen ohne Leistungs-Tuning · Drift: Driftwagen)
	function passt(a, modus = R.modus) {
		if (!a || ich.sitz !== 0) return false;
		if (modus === 'drift') return !!a.istDrift;
		return !!a.istSport && a.tw.grip === 1 && a.tw.brems === 1 && a.fahr.leistung === a.fahrSerie.leistung && a.fahr.anfahr === a.fahrSerie.anfahr && a.fahr.vEnde === a.fahrSerie.vEnde;
	}
	const wunschArt = (modus, slot) => modus === 'drift' ? DRIFT_ART0 + slot % DRIFTWAGEN.length : SPORT_ART0 + slot % SPORTWAGEN.length;

	// ---------- Menü ----------
	function oeffne() {
		if (R.phase !== 'aus' && R.phase !== 'fertig') return;
		schliesseEinladung(); R.phase = 'wahl'; if (document.pointerLockElement) document.exitPointerLock?.();
		zeichneMenue();
	}
	function schliesseMenue() { if (R.phase === 'wahl' || R.phase === 'fertig') { R.phase = 'aus'; menue.hidden = true; zurueckZumMarkt(); } }
	function zeichneMenue() {
		menue.hidden = false; menue.replaceChildren();
		const M = MODI[modusNr], liste = streckenFuer(M.id); wahlNr = Math.min(wahlNr, liste.length - 1);
		const k = el('div'); menue.appendChild(k);
		k.append(el('h2', '', 'Rennen und Drift'));
		const modi = el('div', 'rnModi');
		MODI.forEach((m, i) => { const b = el('button', i === modusNr ? 'an' : '', m.name); b.type = 'button'; b.addEventListener('click', () => { modusNr = i; zeichneMenue(); }); modi.appendChild(b); });
		k.append(modi, el('p', '', M.text));
		const andere = mitSpielern();
		const a = fz(ich.imAuto);
		if (!passt(a, M.id)) k.appendChild(el('div', 'rnWarn', M.id === 'drift' ? 'Du bekommst am Start einen Driftwagen.' : 'Du bekommst am Start einen Sportwagen (ohne Tuning).'));
		if (M.id === 'rennen' && !andere) k.appendChild(el('div', 'rnWarn', 'Noch keine Mitspieler da: Du fährst allein (wie Zeitfahren).'));
		liste.forEach((s, i) => {
			const b = el('div', 'rnStr' + (i === wahlNr ? ' sel' : ''));
			if (andere) { const t2 = el('button', 'zw', 'Allein'); t2.type = 'button'; t2.addEventListener('click', () => starte(s, false)); b.appendChild(t2); }
			const t = el('button', '', andere ? 'Mit allen' : 'Start ' + (i + 1)); t.type = 'button'; t.addEventListener('click', () => starte(s, andere)); b.appendChild(t);
			const lang = (s.laenge / 1000).toFixed(1).replace('.', ',') + ' km';
			b.append(el('b', '', s.name), el('br'), el('small', '', s.text + ' · ' + s.runden + (s.runden > 1 ? ' Runden' : ' Runde') + ' · ' + lang + ' je Runde' + (s.weg ? ' · du wirst zum Start gesetzt' : '')));
			const l = bestenListe(s.id).slice(0, 5), o = el('ol');
			if (!l.length) b.appendChild(el('div', '', s.drift ? 'Noch keine Punkte.' : 'Noch keine Zeit.'));
			for (const e of l) o.appendChild(el('li', '', ergebnisText(s.id, e.z) + '  ' + e.n + (wagenName(e.a) ? ' (' + wagenName(e.a) + ')' : '')));
			if (l.length) b.appendChild(o);
			k.appendChild(b);
		});
		const zu = el('button', 'rnZu', 'Schließen'); zu.type = 'button'; zu.addEventListener('click', schliesseMenue); k.appendChild(zu);
		k.appendChild(el('p', '', ctx.padAktiv() ? 'LB/RB oder Steuerkreuz links/rechts: Art · hoch/runter: Strecke · A: ' + (andere ? 'mit allen' : 'starten') + (andere ? ' · Y: allein' : '') + ' · B: schließen'
			: 'Pfeil links/rechts: Art · 1–3: Strecke starten · Esc schließt'));
	}

	// ---------- Einladung (die anderen) ----------
	function zeigeEinladung(e) {
		R.einladung = e; const s = STRECKEN.find(x => x.id === e.s); if (!s) return;
		einl.hidden = false; einl.replaceChildren(el('div', '', e.n + ' lädt ein: ' + modusVon(e.modus).name + ' · ' + s.name));
		const ja = el('button', '', 'Mitmachen' + (ctx.padAktiv() ? ' (Y)' : ctx.handy() ? '' : ' (J)')); ja.type = 'button'; ja.addEventListener('click', annehmen);
		const nein = el('button', 'zw', 'Nein'); nein.type = 'button'; nein.addEventListener('click', schliesseEinladung);
		einl.append(ja, nein); rennenTon('zaehl');
	}
	function schliesseEinladung() { R.einladung = null; einl.hidden = true; }
	function annehmen() {
		const e = R.einladung; if (!e || (R.phase !== 'aus' && R.phase !== 'fertig')) return false;
		schliesseEinladung(); menue.hidden = true;
		R.modus = e.modus; R.s = STRECKEN.find(x => x.id === e.s);
		R.gruppe = { g: e.g, leiter: e.leiter, teil: new Map([[e.leiter, { n: e.n }], [ich.id, { n: ich.name || 'Spieler' }]]), liste: [], bereit: new Set() };
		R.phase = 'lobby'; sendeRg({ a: 'dabei', g: e.g, n: ich.name || 'Spieler' }); zeichneLobby();
		return true;
	}

	// ---------- Lobby ----------
	function zeichneLobby() {
		const G = R.gruppe; if (!G || R.phase !== 'lobby') { lobby.hidden = true; return; }
		const leiter = G.leiter === ich.id;
		lobby.hidden = false; lobby.replaceChildren(el('div', '', modusVon(R.modus).name + ' · ' + R.s.name + ' · ' + G.teil.size + '/' + MAX_GRUPPE + ' dabei'));
		lobby.appendChild(el('div', '', [...G.teil.values()].map(t => t.n).join(', ')));
		if (leiter) {
			const los = el('button', '', 'Los' + (ctx.padAktiv() ? ' (A)' : ctx.handy() ? '' : ' (Enter)')); los.type = 'button'; los.addEventListener('click', gruppeLos);
			const ab = el('button', 'zw', 'Absagen' + (ctx.padAktiv() ? ' (B)' : ctx.handy() ? '' : ' (Esc)')); ab.type = 'button'; ab.addEventListener('click', () => beende('Rennen abgesagt.'));
			lobby.append(los, ab);
		} else {
			lobby.appendChild(el('div', '', 'Warte auf den Start …'));
			const ab = el('button', 'zw', 'Raus' + (ctx.padAktiv() ? ' (B)' : ctx.handy() ? '' : ' (Esc)')); ab.type = 'button'; ab.addEventListener('click', () => beende('Du bist raus.')); lobby.appendChild(ab);
		}
	}
	function gruppeLos() {
		const G = R.gruppe; if (!G || G.leiter !== ich.id || R.phase !== 'lobby') return;
		G.liste = [...G.teil.keys()]; sendeRg({ a: 'los', g: G.g, l: G.liste }); losFahren();
		G.losZeit = performance.now();
	}
	function pruefeStart() {
		const G = R.gruppe; if (!G || G.leiter !== ich.id || G.gestartet) return;
		const alle = G.liste.every(id => G.bereit.has(id) || !G.teil.has(id));
		if (alle || (G.losZeit && performance.now() - G.losZeit > 30000 && G.bereit.has(ich.id))) {
			G.gestartet = true; sendeRg({ a: 'start', g: G.g }); R.startDa = true;
			if (R.phase === 'sucht' && R.bereitGesendet) beginneZaehlen(performance.now());
		}
	}

	// ---------- Ablauf ----------
	const meinSlot = () => R.gruppe ? Math.max(0, R.gruppe.liste.indexOf(ich.id)) : -1;
	function stelleAnLinie(a, s, slot) {
		const p = startPlatz(s, slot, grund), g = grund.boden(p.x, p.z, 0, 3000); if (!g) return false;
		a.stelle(p.x, g.y, p.z, p.r); ich.pos.copy(a.pos); return true;
	}
	function starte(s, gemeinsam) {
		R.modus = MODI[modusNr].id; R.s = s; menue.hidden = true;
		if (gemeinsam && mitSpielern()) { // Einladung an alle, Lobby auf
			R.gruppe = { g: ich.id + ':' + Date.now().toString(36), leiter: ich.id, teil: new Map([[ich.id, { n: ich.name || 'Spieler' }]]), liste: [], bereit: new Set() };
			R.phase = 'lobby'; sendeRg({ a: 'einl', g: R.gruppe.g, s: s.id, m: R.modus, n: ich.name || 'Spieler' }); zeichneLobby();
			kurzTipp('Einladung verschickt. Starte, sobald alle dabei sind.', 3000);
			return;
		}
		R.gruppe = null; losFahren();
	}
	function losFahren() {
		R.auto = null; R.cp = 1; R.runde = 0; R.runden = []; R.phase = 'sucht'; R.sucheSeit = performance.now(); R.geholt = 0; R.startDa = !R.gruppe; R.bereitGesendet = false;
		R.drift = R.modus === 'drift' ? { punkte: 0, kette: 0, mult: 1, zeit: 0, pause: 0, stand: 0, weg: 0, max: 0 } : null;
		lobby.hidden = true; menue.hidden = true; abbruch.hidden = false; knopf.hidden = true; schliesseEinladung();
		setzeBogen(R.s.punkte[0]);
	}
	function beginneZaehlen(jetzt) { R.phase = 'zaehlt'; R.zaehlStart = jetzt; R.zn = null; setzeTor(0, R.s.punkte[1]); setzeTor(1, R.s.punkte[Math.min(2, R.s.punkte.length - 1)]); }
	function zurueckZumMarkt() {
		const a = R.auto; setzeBogen(MARKT);
		if (!a || ich.imAuto !== a.id || !R.s?.weg) return;
		if (stelleAnLinie(a, STRECKEN[0], 2)) a.tempo = 0;
	}
	function aufraeumen() {
		for (const t of tor) t.g.visible = false;
		abbruch.hidden = true; box.hidden = true; zahl.hidden = true; pfeil.hidden = true; driftBox.hidden = true; lobby.hidden = true;
	}
	function beende(text) {
		const war = ['sucht', 'zaehlt', 'lauf', 'lobby', 'warten'].includes(R.phase);
		if (R.gruppe && war) sendeRg({ a: R.gruppe.leiter === ich.id && R.phase === 'lobby' ? 'ende' : 'raus', g: R.gruppe.g });
		aufraeumen();
		if (R.phase === 'fertig' || R.phase === 'wahl') { menue.hidden = true; }
		R.phase = 'aus'; R.gruppe = null;
		if (war) { kurzTipp(text, 2500); zurueckZumMarkt(); }
	}

	// ---------- Drift-Wertung ----------
	function stoss(staerke = 1) { // Wandkontakt (main.js meldet es): laufende Kette ist weg
		const D = R.drift; if (!D || R.phase !== 'lauf' || staerke < 0.15 || D.kette <= 0) return;
		D.weg = 1.2; D.verloren = Math.round(D.kette * D.mult); D.kette = 0; D.mult = 1; D.zeit = 0; rennenTon('runde');
	}
	function wertungDrift(dt, a) {
		const D = R.drift, u = a._u ?? a.tempo, v = a.quer || 0, kmh = Math.hypot(u, v) * 3.6;
		const winkel = u > 0.5 ? Math.atan2(Math.abs(v), u) * 180 / Math.PI : 0;
		D.winkel = winkel; D.weg = Math.max(0, D.weg - dt);
		if (winkel >= DRIFT.winkel && winkel < 100 && kmh >= DRIFT.tempo && !a.luft) {
			D.zeit += dt; D.pause = 0;
			D.mult = Math.min(DRIFT.kette, 1 + Math.floor(D.zeit / 1.5) * 0.5);
			D.kette += dt * kmh * Math.min(1, winkel / 45);
		} else if (D.kette > 0) {
			D.pause += dt;
			if (D.pause > DRIFT.pause) { const plus = Math.round(D.kette * D.mult); D.punkte += plus; D.max = Math.max(D.max, plus); D.letzte = plus; D.zeigeT = 1.6; D.kette = 0; D.mult = 1; D.zeit = 0; if (plus > 200) rennenTon('cp'); }
		} else { D.zeit = 0; D.mult = 1; }
		D.zeigeT = Math.max(0, (D.zeigeT || 0) - dt);
		driftBox.hidden = false;
		const kette = D.kette > 0 ? '<i>+' + punktText(D.kette) + ' ×' + D.mult.toFixed(1).replace('.', ',') + '</i>' : D.weg > 0 ? '<span class="weg">Wand! −' + punktText(D.verloren || 0) + '</span>' : D.zeigeT > 0 ? '<i>+' + punktText(D.letzte) + '</i>' : '&nbsp;';
		driftBox.innerHTML = 'Drift-Punkte<b>' + punktText(D.punkte) + '</b>' + kette + '<div style="font-size:12px;opacity:.8">' + Math.round(winkel) + '° · ' + Math.round(kmh) + ' km/h</div>';
	}

	// ---------- Ziel ----------
	function ziel(jetzt) {
		rennenTon('ziel');
		const gesamt = jetzt - R.t0, s = R.s, id = s.id, D = R.drift;
		if (D && D.kette > 0) { D.punkte += Math.round(D.kette * D.mult); D.kette = 0; } // laufende Kette zählt noch
		const wert = D ? Math.round(D.punkte) : Math.round(gesamt);
		const eintrag = { n: ich.name || 'Spieler', z: wert, a: R.auto?.art ?? SPORT_ART0, d: Date.now() };
		const vorher = meineBeste(id);
		if (!D || wert > 0) {
			(lokal[id] = lokal[id] || []).push(eintrag); lokal[id].sort((x, y) => D ? y.z - x.z : x.z - y.z); lokal[id].length = Math.min(lokal[id].length, 10); speichereLokal(lokal);
			teile(eintrag, id);
		}
		R.ergebnis = { gesamt, wert, vorher, neu: D ? wert > vorher : gesamt < vorher };
		for (const t of tor) t.g.visible = false; abbruch.hidden = true; box.hidden = true; pfeil.hidden = true; driftBox.hidden = true;
		if (R.gruppe) {
			const G = R.gruppe, t = G.teil.get(ich.id); if (t) { t.ziel = gesamt; t.p = wert; }
			sendeRg({ a: 'ziel', g: G.g, z: Math.round(gesamt), p: D ? wert : 0 });
			R.phase = 'warten'; R.wartenSeit = jetzt; zeigeGruppenErgebnis(false);
			return;
		}
		zeigeErgebnis();
	}
	function zeigeErgebnis() {
		const s = R.s, id = s.id, E = R.ergebnis, D = R.drift;
		R.phase = 'fertig'; menue.hidden = false; menue.replaceChildren();
		const k = el('div'); menue.appendChild(k);
		k.append(el('h2', '', D ? 'Drift: ' + punktText(E.wert) + ' Punkte' : 'Ziel: ' + zeitText(E.gesamt)),
			el('p', '', s.name + (E.neu ? ' · NEUER REKORD' : isFinite(E.vorher) ? ' · Bestwert ' + ergebnisText(id, E.vorher) : '') + (D ? ' · Zeit ' + zeitText(E.gesamt) + ' · bester Drift ' + punktText(D.max) : '')));
		if (!D) R.runden.forEach((r, n) => k.appendChild(el('div', '', 'Runde ' + (n + 1) + ': ' + zeitText(r))));
		const o = el('ol'); for (const e of bestenListe(id).slice(0, 5)) o.appendChild(el('li', '', ergebnisText(id, e.z) + '  ' + e.n)); k.appendChild(o);
		const nochmal = el('button', 'rnZu', 'Nochmal' + (ctx.padAktiv() ? ' (A)' : '')); nochmal.type = 'button'; nochmal.addEventListener('click', nochmalFahren);
		const zu = el('button', 'rnZu', 'Schließen' + (ctx.padAktiv() ? ' (B)' : '')); zu.type = 'button'; zu.addEventListener('click', () => { R.phase = 'aus'; menue.hidden = true; zurueckZumMarkt(); });
		k.append(nochmal, document.createTextNode(' '), zu);
	}
	// Gruppe: Ergebnisliste (fertig = alle im Ziel oder Wartezeit um)
	function rangliste() {
		const G = R.gruppe, drift = R.modus === 'drift';
		const l = G.liste.filter(id => G.teil.has(id)).map(id => ({ id, ...G.teil.get(id) }));
		return l.sort((a, b) => {
			if (drift) return (b.ziel !== undefined) - (a.ziel !== undefined) || (b.p || 0) - (a.p || 0);
			if (a.ziel !== undefined || b.ziel !== undefined) return a.ziel === undefined ? 1 : b.ziel === undefined ? -1 : a.ziel - b.ziel;
			return (b.f || 0) - (a.f || 0);
		});
	}
	function zeigeGruppenErgebnis(fertig) {
		const G = R.gruppe; if (!G) return;
		const drift = R.modus === 'drift', l = rangliste(), alle = l.every(t => t.ziel !== undefined);
		if (alle) fertig = true;
		menue.hidden = false; menue.replaceChildren();
		const k = el('div'); menue.appendChild(k);
		const meinPlatz = l.findIndex(t => t.id === ich.id) + 1;
		k.append(el('h2', '', (fertig ? 'Ergebnis' : 'Im Ziel') + ' · Platz ' + meinPlatz + ' von ' + l.length), el('p', '', modusVon(R.modus).name + ' · ' + R.s.name + (fertig ? '' : ' · warte auf die anderen …')));
		const tab = el('table', 'rnTab');
		l.forEach((t, i) => {
			const tr = el('tr', t.id === ich.id ? 'ich' : '');
			tr.append(el('td', '', String(i + 1) + '.'), el('td', '', t.n), el('td', '', t.ziel === undefined ? 'fährt noch' : drift ? punktText(t.p) + ' Pkt.' : zeitText(t.ziel)));
			tab.appendChild(tr);
		});
		k.appendChild(tab);
		if (fertig) {
			R.phase = 'fertig';
			const zu = el('button', 'rnZu', 'Schließen' + (ctx.padAktiv() ? ' (B)' : '')); zu.type = 'button'; zu.addEventListener('click', () => { R.phase = 'aus'; menue.hidden = true; R.gruppe = null; zurueckZumMarkt(); });
			k.append(zu);
		} else k.appendChild(el('p', '', 'Weiter fahren geht nicht mehr, du stehst im Ziel. B: ohne Warten schließen'));
	}

	function nochmalFahren() { R.phase = 'aus'; menue.hidden = true; R.gruppe = null; zurueckZumMarkt(); oeffne(); }
	// Controller: Steuerkreuz hoch/runter wählt die Strecke, links/rechts (LB/RB) die Art, A startet (mit allen), Y allein, B schließt
	function padBewege(dy) { if (R.phase !== 'wahl') return; const n = streckenFuer(MODI[modusNr].id).length; wahlNr = (wahlNr + dy + n) % n; zeichneMenue(); }
	function padSeite(dx) { if (R.phase !== 'wahl') return; modusNr = (modusNr + dx + MODI.length) % MODI.length; zeichneMenue(); }
	function padOk() {
		if (R.phase === 'wahl') starte(streckenFuer(MODI[modusNr].id)[wahlNr], mitSpielern());
		else if (R.phase === 'fertig' && !R.gruppe) nochmalFahren();
		else if (R.phase === 'lobby') gruppeLos();
	}
	function padY() { if (R.phase === 'wahl') { starte(streckenFuer(MODI[modusNr].id)[wahlNr], false); return true; } if (R.einladung) return annehmen(); return false; }
	function padZu() {
		if (R.phase === 'lobby') { beende(R.gruppe?.leiter === ich.id ? 'Rennen abgesagt.' : 'Du bist raus.'); return; }
		if (R.phase === 'warten') { R.phase = 'fertig'; R.gruppe = null; menue.hidden = true; R.phase = 'aus'; zurueckZumMarkt(); return; }
		if (R.phase === 'fertig') { R.phase = 'aus'; menue.hidden = true; R.gruppe = null; zurueckZumMarkt(); return; }
		schliesseMenue();
	}
	function padKnopf() {
		if (R.phase === 'aus' && nahAmStart()) { oeffne(); return true; }
		if (['sucht', 'zaehlt', 'lauf'].includes(R.phase)) { kurzTipp('X halten: Rennen abbrechen', 1500); return true; }
		return false;
	}
	function padAbbruch() { if (['sucht', 'zaehlt', 'lauf'].includes(R.phase)) beende('Rennen abgebrochen.'); }
	function umschalte() {
		if (R.phase === 'aus' && !nahAmStart()) { kurzTipp('Erst zum Startbogen am Markt fahren (auf der Karte markiert).', 3000); return false; }
		return taste('KeyG');
	}
	function taste(code) { // von main.js bei jedem Tastendruck: true = Taste gehörte dem Rennen
		if (code === 'KeyJ' && R.einladung) return annehmen();
		if (R.phase === 'lobby') {
			if (code === 'Enter' && R.gruppe?.leiter === ich.id) { gruppeLos(); return true; }
			if (code === 'Escape' || code === 'KeyG') { padZu(); return true; }
			return false;
		}
		if (code === 'KeyG') {
			if (R.phase === 'aus') { const nah = nahAmStart(); if (nah) oeffne(); return nah; }
			if (R.phase === 'wahl' || R.phase === 'fertig' || R.phase === 'warten') { padZu(); return true; }
			beende('Rennen abgebrochen.'); return true;
		}
		if (R.phase === 'wahl') {
			if (code === 'Escape') { schliesseMenue(); return true; }
			if (code === 'ArrowLeft' || code === 'ArrowRight') { padSeite(code === 'ArrowLeft' ? -1 : 1); return true; }
			if (code === 'ArrowUp' || code === 'ArrowDown') { padBewege(code === 'ArrowUp' ? -1 : 1); return true; }
			if (code === 'Enter') { padOk(); return true; }
			const m = /^(Digit|Numpad)([1-3])$/.exec(code); if (m) { const s = streckenFuer(MODI[modusNr].id)[+m[2] - 1]; if (s) starte(s, mitSpielern()); return true; }
			return true;
		}
		if ((R.phase === 'fertig' || R.phase === 'warten') && code === 'Escape') { padZu(); return true; }
		return false;
	}
	const nahAmStart = () => R.phase === 'aus' && Math.hypot(ich.pos.x - MARKT[0], ich.pos.z - MARKT[1]) < STARTWEITE;

	// ---------- Einmal pro Bild (nach der Fahrt des eigenen Autos) ----------
	let stTakt = 0;
	function update(dt, jetzt) {
		if (netz.aktiv) {
			if (netz.istGastgeber) { if (ctx.andereAnzahl() !== letzteAnzahl) { letzteAnzahl = ctx.andereAnzahl(); if (letzteAnzahl > 0) netz.rundruf(alsNachricht()); } }
			else if (!gesendet && netz.zumGastgeber?.open) { gesendet = true; netz.sende(sendeMeine()); }
		}
		if (R.einladung && jetzt > R.einladung.bis) schliesseEinladung();
		const nah = Math.hypot(ich.pos.x - MARKT[0], ich.pos.z - MARKT[1]);
		if (R.phase === 'warten') { if (jetzt - R.wartenSeit > 120000) zeigeGruppenErgebnis(true); else if (R.auto) R.auto.tempo = 0; return; }
		if (R.phase === 'aus' || R.phase === 'wahl' || R.phase === 'fertig' || R.phase === 'lobby') {
			if (bogen.userData.y === false && nah < 600) setzeBogen(MARKT);
			bogen.visible = nah < 700 || R.phase !== 'aus';
			knopf.hidden = !(R.phase === 'aus' && nah < STARTWEITE);
			if (!knopf.hidden) knopf.textContent = 'Rennen / Drift' + ctx.tasteText();
			return;
		}
		knopf.hidden = true; abbruch.hidden = false; abbruch.textContent = 'Abbrechen' + ctx.abbruchText(); bogen.visible = true;
		const P = R.s.punkte;
		if (R.phase === 'sucht') { // passendes Auto besorgen, an den Start setzen, warten bis die Straße dort geladen ist
			const p0 = P[0], slot = meinSlot(), a0 = fz(ich.imAuto);
			const geladen = ctx.bereit(p0[0], p0[1]);
			if (passt(a0)) {
				R.auto = a0; stelleAnLinie(a0, R.s, slot); a0.tempo = 0;
				if (geladen) {
					setzeBogen(p0);
					if (!R.bereitGesendet) { R.bereitGesendet = true; if (R.gruppe) { if (R.gruppe.leiter === ich.id) { R.gruppe.bereit.add(ich.id); pruefeStart(); } else sendeRg({ a: 'bereit', g: R.gruppe.g }); } }
					if (R.startDa) beginneZaehlen(jetzt);
					else { zahl.hidden = false; zahl.textContent = '…'; box.hidden = false; box.replaceChildren(el('div', '', 'Warte auf die anderen …')); }
				}
			} else {
				const pl = startPlatz(R.s, slot, grund);
				if (!R.geholt || jetzt - R.geholt > 7000) {
					if (ich.imAuto >= 0) ctx.steigeAus();
					ctx.setzeAuf({ x: pl.x - Math.cos(pl.r) * 4, z: pl.z + Math.sin(pl.r) * 4 }); // zu Fuß neben den Startplatz (dort kommt das Auto hin)
					if (geladen && ctx.holeAuto(wunschArt(R.modus, Math.max(0, slot)))) R.geholt = jetzt;
				}
			}
			if (R.phase === 'sucht') {
				if (!geladen || !passt(a0)) { zahl.hidden = false; zahl.textContent = '…'; }
				if (jetzt - R.sucheSeit > 40000) { beende('Start nicht geladen. Rennen abgebrochen.'); return; }
				return;
			}
		}
		const a = R.auto;
		if (!a || ich.imAuto !== a.id || ich.sitz !== 0) { beende('Rennen abgebrochen (du bist ausgestiegen).'); return; }
		if (R.phase === 'zaehlt') {
			stelleAnLinie(a, R.s, meinSlot()); a.tempo = 0;
			const t = (jetzt - R.zaehlStart) / 1000, n = Math.ceil(ZAEHLEN - t - 0.2);
			zahl.hidden = false; zahl.textContent = n > 0 ? String(n) : 'LOS!';
			if (n !== R.zn) { R.zn = n; rennenTon(n > 0 ? 'zaehl' : 'los'); }
			if (t >= ZAEHLEN) { R.phase = 'lauf'; R.t0 = R.tRunde = jetzt; setzeTor(0, P[1]); setzeTor(1, P[Math.min(2, P.length - 1)]); setTimeout(() => { if (R.phase === 'lauf') zahl.hidden = true; }, 700); }
			else zeigeBox(jetzt, 0);
			return;
		}
		// Rennen läuft
		const ziel0 = R.cp >= P.length ? P[0] : P[R.cp];
		if (Math.hypot(a.pos.x - ziel0[0], a.pos.z - ziel0[1]) < TORWEITE) {
			R.cp++; if (R.cp <= P.length && !R.drift) rennenTon('cp');
			if (R.cp > P.length) {
				R.runden.push(jetzt - R.tRunde); R.tRunde = jetzt; R.runde++;
				if (R.runde >= R.s.runden) { ziel(jetzt); return; }
				R.cp = 1; rennenTon('runde'); kurzTipp('Runde ' + R.runde + ': ' + zeitText(R.runden[R.runden.length - 1]), 2500);
			}
		}
		const aktuell = R.cp >= P.length ? P[0] : P[R.cp], danach = R.cp >= P.length ? null : (R.cp + 1 >= P.length ? P[0] : P[R.cp + 1]);
		setzeTor(0, aktuell); setzeTor(1, danach);
		const fw = new THREE.Vector3(); camera.getWorldDirection(fw);
		const w = Math.atan2(aktuell[0] - a.pos.x, aktuell[1] - a.pos.z) - Math.atan2(fw.x, fw.z);
		pfeil.hidden = false; pfeil.style.transform = 'rotate(' + (-w) + 'rad)';
		const d = Math.hypot(aktuell[0] - a.pos.x, aktuell[1] - a.pos.z); pfeilText.textContent = Math.round(d) + ' m';
		pfeilText.style.transform = 'rotate(' + w + 'rad)';
		if (R.drift) wertungDrift(dt, a);
		// Gruppe: Fortschritt melden (Runde, Tor, Abstand) für die Platzierung
		if (R.gruppe) {
			const f = R.runde * 1000 + R.cp - Math.min(0.99, d / 1000), t = R.gruppe.teil.get(ich.id); if (t) { t.f = f; t.p = R.drift?.punkte || 0; }
			stTakt -= dt; if (stTakt <= 0) { stTakt = 0.5; sendeRg({ a: 'st', g: R.gruppe.g, f: Math.round(f * 1000) / 1000, p: Math.round(R.drift?.punkte || 0) }); }
		}
		zeigeBox(jetzt, 1);
	}
	function zeigeBox(jetzt, lauf) {
		const P = R.s.punkte; box.hidden = false;
		const tg = lauf ? jetzt - R.t0 : 0, tr = lauf ? jetzt - R.tRunde : 0;
		const best = meineBeste(R.s.id);
		box.replaceChildren(el('div', '', modusVon(R.modus).name + ' · ' + R.s.name + ' · Runde ' + Math.min(R.runde + 1, R.s.runden) + '/' + R.s.runden + ' · Tor ' + Math.min(R.cp, P.length) + '/' + P.length));
		box.appendChild(el('b', '', zeitText(tg)));
		if (R.gruppe && R.gruppe.liste.length > 1) {
			const l = rangliste(), platz = l.findIndex(t => t.id === ich.id) + 1;
			box.appendChild(el('div', 'rnPl', 'Platz ' + platz + '/' + l.length + ' · ' + l.slice(0, 3).map((t, i) => (i + 1) + '. ' + t.n + (R.modus === 'drift' ? ' ' + punktText(t.p || 0) : '')).join('  ')));
		} else box.appendChild(el('div', '', 'Runde ' + zeitText(tr) + (isFinite(best) && best > 0 ? ' · Bestwert ' + ergebnisText(R.s.id, best) : '') + (R.runden.length ? ' · letzte ' + zeitText(R.runden[R.runden.length - 1]) : '')));
	}

	return { update, taste, padBewege, padSeite, padOk, padY, padZu, padKnopf, padAbbruch, umschalte, stoss, netzGruppe, annehmen,
		nahAmStart: () => nahAmStart(), get laeuft() { return ['sucht', 'zaehlt', 'lauf'].includes(R.phase); }, empfange,
		get aktiv() { return R.phase !== 'aus'; }, get menueOffen() { return ['wahl', 'fertig', 'warten'].includes(R.phase) || (R.phase === 'lobby' && R.gruppe?.leiter === ich.id); },
		get einladung() { return R.einladung; }, get lobbyOffen() { return R.phase === 'lobby'; },
		oeffne, beende, state: R, STRECKEN, bestenListe, lokal, MARKT };
}
