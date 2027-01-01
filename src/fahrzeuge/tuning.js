// Tuning-Halle am Autohaus Osterwieck (Spawn bei der Aral): Man fährt mit dem Auto durch das Tor auf die Tuning-Stelle, dann geht die
// Tuning-Ansicht auf. Lage von Stelle und Tor steht in daten/stadt/sonderbauten.json (Bau „autohaus“, stellen.tuning / stellen.tor);
// gebaut wird die Halle selbst seit 28.12.2026 in src/aral/ (Raum C). Hier: Regeln, was ein Tuning sein darf, die Wirkung auf die Fahrphysik,
// die Garage-Stelle (Auslöser, Hallenwände für die Kamera), das Menü im Stil des Charakter-Editors und die Vorschau-Kamera.
// Das Umbauen des 3D-Modells steht in karosserie.js (tuneKarosserie), das Anwenden auf ein Auto in autos.js (Auto.setzeTuning).
import * as THREE from 'three';
import { katalog, leistungsfaktor } from './tuningkatalog.js';

const el = id => document.getElementById(id);

// Freier Raum um die Tuning-Stelle (Decke 3,9 m), gemessen von ihrer Mitte aus: u = seitlich (nach Osten), w = in Fahrtrichtung (nach Süden).
// Aus den Innenwänden des Raums C in src/aral/halle.js, Südseite bis zur Werkbank; die Kamera hält 0,4 m Abstand.
const HALLE = { u0: -7.3, u1: 12.6, w0: -4.9, w1: 4.6, decke: 3.9, rand: 0.4 };

// ---------- Was man einstellen kann ----------
// Im Netz und im Speicher steht je Auto nur ein kleines Objekt mit Nummern (nur das, was nicht Serie ist):
// l = Lack (-1 = Serie, sonst Platz in LACKE) · c = freie Lackfarbe (RGB als Zahl, -1 = keine; gilt vor l) · m = Lackart (0 Glanz, 1 Matt, 2 Metallic, 3 Perleffekt)
// f = Felgenfarbe (-1 = Serie, sonst Platz in FELGEN) · fd = Felgendesign (0 Serie … 4) · fz = Felgengröße (-1 Serie, 0…4 = 16…20 Zoll)
// g = Scheiben (0 hell, 1 Serie, 2 dunkel, 3 schwarz) · h = Tieferlegung (0…3) · s = Heckflügel (0 aus, 1 Flügel, 2 Lippe, 3 GT) · ap = Auspuff (0 Serie, 1 Doppel, 2 Sport)
// n = Neon (0 = aus) · k = Kennzeichen ('' = Serie)
// mo = Motor (0…3 = Stufe 1…4) · tb = Turbo (0/1) · ge = Getriebe (0 Serie, 1 Sport, 2 Renn) · br = Bremsen (0 Serie, 1 Sport, 2 Renn) · fw = Fahrwerk (0 Serie, 1 Sport, 2 Komfort)
// Seit 28.12.2026 (Angebot je Auto steht in tuningkatalog.js): rf = Reifen (0 Serie, 1 Sport, 2 Semi-Slicks) · bf = Bremssattel-Farbe (0 = Serie) ·
// lp = Frontlippe, sw = Schweller (0 aus, 1 schwarz, 2 Wagenfarbe, 3 Edelstahl) · df = Diffusor (0 aus, 1 schwarz, 2 Edelstahl) ·
// st = Streifen (0 aus, 1 doppelt, 2 breit, 3 seitlich) · sf = Streifenfarbe. Neue Werte in alten Feldern: fd 5…10, fz 5…7, h 4 (höher), s 4, ap 3…5, fw 3.
// Alte Speicherstände bleiben gültig: Fehlende Felder heißen Serie. Nummern nie umsortieren, nur hinten anfügen.
export const LACKE = [
	['Schwarz', 0x0b0c0e], ['Weiß', 0xe8e9ea], ['Silber', 0xa9adb3], ['Nardograu', 0x7e858a], ['Anthrazit', 0x3a3e44],
	['Rot', 0xa81c17], ['Orange', 0xd9650f], ['Gelb', 0xe2b70f], ['Grün', 0x1d7a3a], ['Neongrün', 0x7ed321],
	['Türkis', 0x13a3a0], ['Blau', 0x1648a8], ['Hellblau', 0x4b9be0], ['Lila', 0x6a2aa8], ['Pink', 0xd43a8c], ['Braun', 0x5a3a22],
];
// Die ersten neun Plätze wie früher (alte Speicherstände!), dann neu: Gunmetal und „Wagenfarbe“ (Farbe 0 = folgt dem Lack)
export const FELGEN = [
	['Schwarz', 0x121314], ['Anthrazit', 0x4a4e54], ['Silber', 0xc9cdd2], ['Weiß', 0xf0f1f2], ['Gold', 0xc9a13a],
	['Bronze', 0x8a5a2c], ['Rot', 0xc0201a], ['Blau', 0x1d55c4], ['Neongrün', 0x86e02a], ['Gunmetal', 0x5b6068], ['Wagenfarbe', 0],
];
const FELGE_WAGEN = FELGEN.length - 1;
const FELGEN_REIHE = [-1, 2, 0, 9, 4, FELGE_WAGEN, 1, 3, 5, 6, 7, 8]; // Reihenfolge im Menü: die beliebtesten zuerst
export const NEONS = [
	['Weiß', 0xdfe8ff], ['Rot', 0xff2a2a], ['Orange', 0xff8a1a], ['Gelb', 0xffe21a], ['Grün', 0x2aff5a],
	['Türkis', 0x1affe6], ['Blau', 0x2a6aff], ['Lila', 0xa23aff], ['Pink', 0xff3ac8],
];
const SCHEIBEN = ['Hell', 'Serie', 'Dunkel', 'Schwarz'];
export const TIEFER = [0, 0.03, 0.055, 0.08, -0.03];   // Meter (letzter Platz: höher statt tiefer)
const TIEFER_NAME = ['Serie', '−30 mm', '−55 mm', '−80 mm', '+30 mm'], TIEFER_GRIP = [0, 1, 2, 3, -1];
const ZOLL = [16, 17, 18, 19, 20, 21, 22, 15];
const DESIGNS = 10;
export const SATTEL = [['Rot', 0xb8140f], ['Gelb', 0xe0b60d], ['Blau', 0x1550b5], ['Grün', 0x5fae1b], ['Orange', 0xd9560c], ['Silber', 0xb9bdc2], ['Schwarz', 0x17181a], ['Gold', 0xb58a2c]];
export const STREIFEN = [['Schwarz', 0x0c0d0f], ['Weiß', 0xe9eaea], ['Rot', 0xa81410], ['Blau', 0x1348a8], ['Orange', 0xd9560c], ['Gold', 0xb58a2c], ['Silber', 0xa9adb3], ['Neongrün', 0x7ed321]];
const SERIE = { l: -1, c: -1, m: 0, f: -1, fd: 0, fz: -1, g: 1, h: 0, s: 0, ap: 0, n: 0, k: '', mo: 0, tb: 0, ge: 0, br: 0, fw: 0, rf: 0, bf: 0, lp: 0, sw: 0, df: 0, st: 0, sf: 0 };
// Fertige Kennzeichen zum Durchschalten (Controller, Pfeiltasten); frei tippen geht im Textfeld
const KZ_LISTE = ['', 'HZ O 1', 'HZ OW 1', 'OW TUNE', 'HZ GTA 6', 'DRIFT', 'HZ RACE', 'OW 2026', 'TIEF'];

// Kennzeichen: fiktiv, höchstens 8 Zeichen, nur Buchstaben, Ziffern, Leerzeichen und Bindestrich.
// Gesperrt sind Kürzel, die es auch auf echten Kennzeichen nicht gibt, und Schimpfwörter. Gesperrt → '' (= Serie).
const KURZ = ['HJ', 'KZ', 'NS', 'SA', 'SS', 'SD', 'AH', 'HH', '18', '88', 'NSU', 'IS', 'KKK'];
const LANG = ['NAZI', 'HITLER', 'HEIL', 'SIEG', 'FUCK', 'FCK', 'FICK', 'SEX', 'ARSCH', 'FOTZE', 'HURE', 'NUTTE', 'WIXX', 'WICHS', 'PENIS', 'TITTE', 'NIGG', 'NEGER', 'JUDE', 'SCHWUL', 'BITCH', 'PORN', 'KACK', 'SCHEIS', 'PISS', 'SPAST', 'MONGO', 'AFD', 'NSDAP', 'ACAB'];
export function kzRoh(text) { // beim Tippen: nur die erlaubten Zeichen, Leerzeichen am Ende bleibt erst einmal stehen
	return String(text ?? '').toUpperCase().replace(/[^A-ZÄÖÜ0-9 -]/g, '').replace(/\s+/g, ' ').replace(/^ /, '').slice(0, 8);
}
export function pruefeKennzeichen(text) {
	const t = kzRoh(text).trim(), nur = t.replace(/[ -]/g, '');
	if (!nur || LANG.some(w => nur.includes(w)) || t.split(/[ -]+/).some(teil => KURZ.includes(teil))) return '';
	return t;
}

// Macht aus beliebigen Daten (Netz, Speicher) ein gültiges Tuning. Rückgabe null = alles Serie, sonst nur die Felder, die nicht Serie sind.
export function pruefeTuning(roh) {
	if (!roh || typeof roh !== 'object') return null;
	const ganz = (v, von, bis, sonst) => Number.isInteger(v) && v >= von && v <= bis ? v : sonst;
	const t = { l: ganz(roh.l, -1, LACKE.length - 1, -1), c: ganz(roh.c, -1, 0xffffff, -1), m: ganz(roh.m === true ? 1 : roh.m, 0, 3, 0),
		f: ganz(roh.f, -1, FELGEN.length - 1, -1), fd: ganz(roh.fd, 0, DESIGNS, 0), fz: ganz(roh.fz, -1, ZOLL.length - 1, -1), g: ganz(roh.g, 0, 3, 1),
		h: ganz(roh.h, 0, TIEFER.length - 1, 0), s: ganz(roh.s === true ? 1 : roh.s, 0, 4, 0), ap: ganz(roh.ap, 0, 5, 0), n: ganz(roh.n, 0, NEONS.length, 0),
		k: typeof roh.k === 'string' ? pruefeKennzeichen(roh.k) : '', mo: ganz(roh.mo, 0, 3, 0), tb: roh.tb ? 1 : 0, ge: ganz(roh.ge, 0, 2, 0), br: ganz(roh.br, 0, 2, 0), fw: ganz(roh.fw, 0, 3, 0),
		rf: ganz(roh.rf, 0, 2, 0), bf: ganz(roh.bf, 0, SATTEL.length, 0), lp: ganz(roh.lp, 0, 3, 0), sw: ganz(roh.sw, 0, 3, 0), df: ganz(roh.df, 0, 2, 0), st: ganz(roh.st, 0, 3, 0), sf: ganz(roh.sf, 0, STREIFEN.length - 1, 0) };
	const aus = {}; let anders = false;
	for (const key in SERIE) if (t[key] !== SERIE[key]) { aus[key] = t[key]; anders = true; }
	return anders ? aus : null;
}

// Nummern → Werte für den Umbau des Modells (karosserie.js)
export function tuningWerte(t) {
	t = { ...SERIE, ...t };
	return { lack: t.c >= 0 ? t.c : t.l >= 0 ? LACKE[t.l][1] : null, art: t.m, glas: t.g, tief: TIEFER[t.h], spoiler: t.s, auspuff: t.ap, neon: t.n > 0 ? NEONS[t.n - 1][1] : 0,
		lippe: t.lp, schweller: t.sw, diffusor: t.df, streifen: { form: t.st, farbe: STREIFEN[t.sf][1] }, sattel: { farbe: t.bf > 0 ? SATTEL[t.bf - 1][1] : t.br === 2 ? SATTEL[0][1] : 0, gross: t.br === 2 ? 1 : 0 }, // große Bremse: ab Werk rote Sättel
		felge: { farbe: t.f >= 0 && t.f !== FELGE_WAGEN ? FELGEN[t.f][1] : null, wagen: t.f === FELGE_WAGEN, design: t.fd, zoll: t.fz >= 0 ? ZOLL[t.fz] : 0 } };
}

// Wirkung aufs Fahren (autos.js, Auto.fahrwerte): Faktoren gegenüber dem Serienauto.
// kw = Leistung · null100 = Faktor auf die Zeit 0–100 (kleiner = schneller) · vmax = Höchsttempo · zug = Grenze der Zugkraft (mehr Leistung
// darf auch mehr Kraft auf die Straße bringen) · brems · grip = Seitenhalt · wank/nick = Neigung des Aufbaus in Kurven / beim Gasgeben und Bremsen.
// Die Motorleistung kommt je Auto aus dem Katalog (PS der Stufe plus Aufladung).
const GETRIEBE = [[1, 1], [0.95, 0.985], [0.9, 0.96]];   // [0–100-Zeit, Höchsttempo]: kürzere Übersetzung beschleunigt besser, begrenzt aber das Ende
const BREMSE = [1, 1.12, 1.25];
const FAHRWERK = [{ grip: 1, wank: 1, nick: 1 }, { grip: 1.05, wank: 0.6, nick: 0.7 }, { grip: 0.97, wank: 1.4, nick: 1.3 }, { grip: 1.07, wank: 0.45, nick: 0.55 }];
const REIFEN = [[1, 1], [1.04, 1.04], [1.09, 1.08]];     // [Seitenhalt, Bremse]
export function wirkung(t, spec) {
	t = { ...SERIE, ...t };
	const kw = leistungsfaktor(katalog(spec), t.mo, t.tb), rf = REIFEN[t.rf], tief = TIEFER_GRIP[t.h], ge = GETRIEBE[t.ge], fw = FAHRWERK[t.fw];
	return { kw, null100: Math.pow(kw, -0.8) * ge[0], vmax: Math.pow(kw, 1 / 3) * ge[1], zug: Math.min(1.25, Math.sqrt(kw)) * rf[0], brems: BREMSE[t.br] * rf[1],
		grip: fw.grip * rf[0] * (1 + 0.012 * tief), wank: fw.wank * (1 - 0.08 * tief), nick: fw.nick };
}

// Vorlage: Das zuletzt eingestellte Tuning merkt sich der Browser je Automodell; dasselbe Modell kommt beim nächsten Holen wieder so.
// Bis 27.12.2026 gab es eine Vorlage für alle Autos (SPEICHER_ALT). Sie gilt weiter für Modelle, die seitdem nicht in der Werkstatt waren,
// aber ohne Kennzeichen: Das gehört zu einem Auto und soll nicht auf allen kleben.
const SPEICHER = 'osterwieck-tuning-2', SPEICHER_ALT = 'osterwieck-tuning';
const lies = name => { try { const d = JSON.parse(localStorage.getItem(name) || 'null'); return d && typeof d === 'object' ? d : null; } catch { return null; } };
export function ladeVorlage(modell) {
	const alle = lies(SPEICHER);
	if (alle && Object.hasOwn(alle, modell)) return pruefeTuning(alle[modell]); // auch „alles Serie“ (0) ist gemerkt
	const alt = lies(SPEICHER_ALT); return alt ? pruefeTuning({ ...alt, k: '' }) : null;
}
export function merkeVorlage(modell, t) {
	if (!modell) return;
	try { localStorage.setItem(SPEICHER, JSON.stringify({ ...lies(SPEICHER), [modell]: t || 0 })); } catch { /* Speicher gesperrt (privates Fenster): dann eben ohne Vorlage */ }
}

// ---------- Die Tuning-Stelle in der Halle ----------
// Kein eigenes Bild: Die Halle samt blauer Fläche mit gelb-schwarzem Rand baut src/aral/innen.js.
// Hier steht nur, wo die Stelle liegt (Auslöser) und wo die Hallenwände sind (Vorschau-Kamera, Verfolgerkamera).
let dieGarage = null;
export class Garage {
	// daten = geladene sonderbauten.json (welt.sonder.daten). Fehlt der Bau „autohaus“, bleibt die Garage aus (da = false).
	constructor(daten) {
		dieGarage = this;
		const bau = (daten?.bauten || []).find(b => b.name === 'autohaus'), st = bau?.stellen?.tuning;
		this.da = !!(st && Array.isArray(st.richtung));
		if (!this.da) return;
		const l = Math.hypot(st.richtung[0], st.richtung[1]) || 1;
		this.x = st.x; this.z = st.z; this.rx = st.richtung[0] / l; this.rz = st.richtung[1] / l; // (rx, rz) = Fahrtrichtung beim Hineinfahren
		this.halbL = st.halbL; this.halbB = st.halbB; this.tor = bau.stellen.tor || null;
	}
	// Ort relativ zur Mitte der Stelle: w = in Fahrtrichtung (Halle: nach hinten), u = seitlich
	lokal(x, z) { const dx = x - this.x, dz = z - this.z; return { w: dx * this.rx + dz * this.rz, u: dx * this.rz - dz * this.rx }; }
	// Liegt (x, z) auf der Stelle? rand = so viel größer (Meter)
	drin(x, z, rand = 0) {
		if (!this.da) return false;
		const p = this.lokal(x, z);
		return Math.abs(p.w) <= this.halbL + rand && Math.abs(p.u) <= this.halbB + rand;
	}
	// Liegt (x, z) in der Halle (innerhalb der Wände, ohne Rand = genau drinnen)?
	inHalle(x, z, rand = 0) {
		if (!this.da) return false;
		const p = this.lokal(x, z);
		return p.u > HALLE.u0 - rand && p.u < HALLE.u1 + rand && p.w > HALLE.w0 - rand && p.w < HALLE.w1 + rand;
	}
	// Wie weit darf die Kamera von (x, z) aus in Richtung (dx, dz) (Einheitsvektor), ohne in eine Hallenwand zu geraten? (Meter, mit Abstand)
	freiBis(x, z, dx, dz) {
		const p = this.lokal(x, z), du = dx * this.rz - dz * this.rx, dw = dx * this.rx + dz * this.rz, r = HALLE.rand;
		let t = 1e9;
		if (du > 1e-5) t = Math.min(t, (HALLE.u1 - r - p.u) / du); else if (du < -1e-5) t = Math.min(t, (HALLE.u0 + r - p.u) / du);
		if (dw > 1e-5) t = Math.min(t, (HALLE.w1 - r - p.w) / dw); else if (dw < -1e-5) t = Math.min(t, (HALLE.w0 + r - p.w) / dw);
		return Math.max(0.5, t);
	}
}

// ---------- Das Menü ----------
// Fünf Reiter (Leistung, Felgen, Lack, Teile, Optik); was darin steht, kommt je Auto aus dem Katalog (macheZeilen). Zeilen: hoch/runter wählt die Zeile, links/rechts den Wert,
// Q/E bzw. LB/RB den Reiter; Maus und Finger tippen die Felder direkt an. Regler (Farbton usw.) sind echte Schieberegler.
// beiAenderung(tuning oder null) nach jeder Änderung · beiZu() nach dem Schließen · scene = Szene für das Werkstatt-Licht
export function starteTuning({ beiAenderung, beiZu, scene }) {
	const m = { offen: false, zeile: 0, tab: 0, kat: katalog(null), t: { ...SERIE }, zuZeit: 0, fw: null, hsv: { h: 210, s: 60, v: 60 } };
	const feld = el('tuMenue'), liste = el('tuListe'), reiter = el('tuTabs'), werteFeld = el('tuWerte'), kz = document.createElement('input');
	const hex = v => '#' + v.toString(16).padStart(6, '0');
	const farben = (namen, erster) => [{ w: erster[0], text: erster[1] }, ...namen.map((f, i) => ({ w: i + erster[0] + 1, farbe: hex(f[1]), name: f[0] }))];
	const texte = namen => namen.map((text, w) => ({ w, text }));
	const TABS = ['Leistung', 'Felgen', 'Lack', 'Teile', 'Optik'];
	// Zeilen eines Autos. auch = jetziges Tuning: Steckt darin etwas, das der Katalog nicht (mehr) anbietet, bekommt es trotzdem ein Feld.
	const macheZeilen = (kat, auch) => {
		const stufen = kat.mo.map(([text, ps], w) => ({ w, text: text + ' · ' + ps + ' PS' }));
		const paare = (liste, key, namen) => { const o = [{ w: 0, text: key === 'fd' || key === 'ap' ? 'Serie' : 'Aus' }, ...liste.map(([w, text]) => ({ w, text }))]; if (!o.some(e => e.w === auch[key])) o.push({ w: auch[key], text: namen[auch[key]] || 'Eigenes' }); return o; };
		const zoll = kat.zoll.map(z => ({ w: ZOLL.indexOf(z), text: z + '"' })); if (auch.fz >= 0 && !zoll.some(o => o.w === auch.fz)) zoll.push({ w: auch.fz, text: ZOLL[auch.fz] + '"' });
		const hoehe = TIEFER_NAME.map((text, w) => ({ w, text })).filter(o => o.w === auch.h || (o.w === 4 ? kat.hoch : o.w <= kat.tief));
		if (hoehe.at(-1).w === 4) hoehe.unshift(hoehe.pop()); // höher steht links von Serie
		return [
			{ tab: 0, key: 'mo', name: 'Motor', werte: stufen },
			{ tab: 0, key: 'tb', name: 'Aufladung', werte: [{ w: 0, text: 'Serie' }, { w: 1, text: kat.tb[0] + ' · +' + kat.tb[1] + ' PS' }] },
			{ tab: 0, key: 'ge', name: 'Getriebe', werte: texte(kat.ge) },
			{ tab: 0, key: 'br', name: 'Bremsen', werte: texte(kat.br) },
			{ tab: 0, key: 'rf', name: 'Reifen', werte: texte(['Serie', 'Sportreifen', 'Semi-Slicks']) },
			{ tab: 0, key: 'fw', name: 'Fahrwerk', werte: texte(kat.fw) },
			{ tab: 1, key: 'fd', name: 'Design', werte: paare(kat.rad, 'fd', ['', '5-Speichen', 'Vielspeichen', 'Doppelspeichen', 'Tiefbett']) },
			{ tab: 1, key: 'fz', name: 'Größe', werte: [{ w: -1, text: 'Serie' }, ...zoll] },
			{ tab: 1, key: 'f', name: 'Farbe', werte: FELGEN_REIHE.map(i => i < 0 ? { w: -1, text: 'Serie' } : i === FELGE_WAGEN ? { w: i, text: 'Wagenfarbe' } : { w: i, farbe: hex(FELGEN[i][1]), name: FELGEN[i][0] }) },
			{ tab: 1, key: 'bf', name: 'Bremssättel', werte: farben(SATTEL, [0, 'Serie']) },
			...(kat.werk.length ? [{ tab: 2, key: 'w', name: 'Farben ab Werk', werte: [{ w: -1, text: 'Serie' }, ...kat.werk.map(([name, c, metall]) => ({ w: c, farbe: hex(c), name, metall }))] }] : []),
			{ tab: 2, key: 'l', name: 'Folierung', werte: farben(LACKE, [-1, 'Aus']) },
			{ tab: 2, regler: 'h', name: 'Farbton frei', max: 360, schritt: 5 },
			{ tab: 2, regler: 's', name: 'Sättigung', max: 100, schritt: 5 },
			{ tab: 2, regler: 'v', name: 'Helligkeit', max: 100, schritt: 5 },
			{ tab: 2, key: 'm', name: 'Lackart', werte: texte(['Glanz', 'Matt', 'Metallic', 'Perleffekt']) },
			{ tab: 2, key: 'st', name: 'Streifen', werte: texte(['Aus', 'Doppelt', 'Breit', 'Seitlich']) },
			{ tab: 2, key: 'sf', name: 'Streifenfarbe', werte: STREIFEN.map(([name, c], w) => ({ w, farbe: hex(c), name })) },
			{ tab: 3, key: 'lp', name: 'Frontlippe', werte: texte(kat.lippe) },
			{ tab: 3, key: 'sw', name: 'Schweller', werte: texte(kat.schweller) },
			{ tab: 3, key: 'df', name: 'Diffusor', werte: texte(kat.diffusor) },
			{ tab: 3, key: 's', name: 'Heck', werte: paare(kat.s, 's', ['', 'Flügel', 'Lippe', 'GT-Flügel']) },
			{ tab: 3, key: 'ap', name: 'Auspuff', werte: paare(kat.ap, 'ap', ['', 'Doppelrohr', 'Sport']) },
			{ tab: 3, key: 'h', name: kat.hoch ? 'Höhe' : 'Tiefer', werte: hoehe },
			{ tab: 4, key: 'g', name: 'Scheiben', werte: texte(SCHEIBEN) },
			{ tab: 4, key: 'n', name: 'Neon', werte: farben(NEONS, [0, 'Aus']) },
			{ tab: 4, key: 'k', name: 'Kennzeichen', werte: null },
		].filter(z => !z.werte || z.werte.length > 1); // was dieses Auto nicht hat, steht nicht in der Liste
	};
	let ZEILEN = macheZeilen(m.kat, m.t);
	const sichtbar = () => ZEILEN.map((z, i) => i).filter(i => ZEILEN[i].tab === m.tab && (ZEILEN[i].key !== 'sf' || m.t.st));
	const melde = () => beiAenderung(pruefeTuning(m.t));
	const setze = (key, wert) => {
		if (key === 'w') { m.t.c = wert; m.t.l = -1; m.t.m = wert >= 0 && m.kat.werk.find(w => w[1] === wert)?.[2] ? 2 : 0; holeHsv(); zeige(); melde(); return; } // Werksfarbe: freie Farbe plus passende Lackart
		m.t[key] = wert; if (key === 'l') { m.t.c = -1; holeHsv(); } zeige(); melde();
	};
	const wertVon = key => key === 'w' ? (m.t.l >= 0 ? -2 : m.t.c) : m.t[key]; // -2 = Folierung, keine Werksfarbe

	// Farbe frei: Regler Farbton/Sättigung/Helligkeit → RGB-Zahl (Feld c)
	const hsvZuRgb = (h, s, v) => { // h 0…360, s und v 0…100
		s /= 100; v /= 100; const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
		return (Math.round(f(5) * 255) << 16) | (Math.round(f(3) * 255) << 8) | Math.round(f(1) * 255);
	};
	const rgbZuHsv = c => {
		const r = (c >> 16 & 255) / 255, g = (c >> 8 & 255) / 255, b = (c & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
		let h = d === 0 ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
		return { h: Math.round(h * 60 / 5) * 5 % 360, s: Math.round((mx === 0 ? 0 : d / mx) * 100 / 5) * 5, v: Math.round(mx * 100 / 5) * 5 };
	};
	const holeHsv = () => { const c = m.t.c >= 0 ? m.t.c : m.t.l >= 0 ? LACKE[m.t.l][1] : null; if (c !== null) m.hsv = rgbZuHsv(c); };
	const setzeHsv = (k, wert) => { m.hsv[k] = wert; m.t.c = hsvZuRgb(m.hsv.h, m.hsv.s, m.hsv.v); m.t.l = -1; zeige(); melde(); };

	// Reiter
	TABS.forEach((name, i) => {
		const b = document.createElement('button'); b.type = 'button'; b.textContent = name;
		b.addEventListener('click', () => { m.tab = i; m.zeile = sichtbar()[0]; zeige(); });
		reiter.appendChild(b);
	});
	const baueZeilen = () => { liste.replaceChildren(); ZEILEN.forEach((z, i) => {
		const reihe = document.createElement('div'); reihe.className = 'tuZeile';
		const name = document.createElement('span'); name.className = 'tuName'; name.textContent = z.name;
		const wahl = document.createElement('div'); wahl.className = 'tuWahl';
		reihe.append(name, wahl); z.reihe = reihe; z.farbig = !!z.werte?.some(o => o.farbe);
		reihe.addEventListener('pointerdown', () => { m.zeile = i; zeige(); });
		if (z.regler) { // Schieberegler
			const r = document.createElement('input'); r.type = 'range'; r.min = z.regler === 'v' ? 5 : 0; r.max = z.max; r.step = z.schritt; r.className = 'tuRegler';
			r.setAttribute('aria-label', z.name);
			if (z.regler === 'h') r.style.background = 'linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)';
			r.addEventListener('input', () => { m.zeile = i; setzeHsv(z.regler, +r.value); });
			r.addEventListener('change', () => r.blur()); r.addEventListener('pointerup', () => r.blur());
			r.addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); r.blur(); } e.stopPropagation(); });
			z.regl = r; wahl.appendChild(r);
		} else if (z.werte) z.chips = z.werte.map(o => {
			const b = document.createElement('button'); b.type = 'button'; b.className = 'tuChip';
			if (o.farbe) { b.classList.add('farbe'); b.style.background = o.farbe; b.title = o.name; b.setAttribute('aria-label', o.name); } else b.textContent = o.text;
			b.addEventListener('click', () => { m.zeile = i; setze(z.key, o.w); });
			wahl.appendChild(b); return b;
		});
		else { // Kennzeichen: Textfeld und zwei Knöpfe zum Durchschalten der fertigen Vorschläge
			kz.id = 'tuKz'; kz.maxLength = 8; kz.placeholder = 'Serie'; kz.autocomplete = 'off'; kz.spellcheck = false; kz.setAttribute('aria-label', 'Kennzeichen, höchstens 8 Zeichen');
			if (!kz.dataset.fertig) { kz.dataset.fertig = '1';
			kz.addEventListener('input', () => { kz.value = kzRoh(kz.value); m.t.k = pruefeKennzeichen(kz.value); melde(); });
			kz.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); kz.blur(); } e.stopPropagation(); });
			kz.addEventListener('blur', () => { kz.value = m.t.k; }); }
			for (const [text, d] of [['‹', -1], ['›', 1]]) {
				const b = document.createElement('button'); b.type = 'button'; b.className = 'tuChip'; b.textContent = text; b.setAttribute('aria-label', d < 0 ? 'voriger Vorschlag' : 'nächster Vorschlag');
				b.addEventListener('click', () => { m.zeile = i; naechstesKz(d); });
				if (d < 0) wahl.append(b, kz); else wahl.append(b);
			}
		}
		liste.appendChild(reihe);
	}); };
	baueZeilen();
	const naechstesKz = d => {
		const i = KZ_LISTE.indexOf(m.t.k), n = KZ_LISTE.length;
		kz.blur(); setze('k', KZ_LISTE[((i < 0 ? (d > 0 ? 0 : 1) : i) + d + n) % n]);
	};

	// Werte vorher → nachher (Reiter Leistung): PS, 0–100, Höchsttempo, Bremsweg, Kurvengrip
	const zahl = (v, n) => v.toFixed(n).replace('.', ',');
	const zeigeWerte = () => {
		werteFeld.hidden = m.tab !== 0 || !m.fw;
		if (werteFeld.hidden) return;
		const a = m.fw(null), b = m.fw(pruefeTuning(m.t));
		if (!a || !b) { werteFeld.hidden = true; return; }
		const zeilen = [['Leistung', Math.round(a.ps) + ' PS', Math.round(b.ps) + ' PS', b.ps > a.ps], ['0–100 km/h', zahl(a.null100, 1) + ' s', zahl(b.null100, 1) + ' s', b.null100 < a.null100],
			['Höchsttempo', Math.round(a.vmax) + ' km/h', Math.round(b.vmax) + ' km/h', b.vmax > a.vmax], ['Bremsweg aus 100', Math.round(a.brems) + ' m', Math.round(b.brems) + ' m', b.brems < a.brems],
			['Kurvengrip', zahl(a.grip, 2) + ' g', zahl(b.grip, 2) + ' g', b.grip > a.grip]];
		werteFeld.replaceChildren(...zeilen.map(([n, v0, v1, besser]) => {
			const z = document.createElement('div'); z.className = 'tuWert';
			const gleich = v0 === v1, h = document.createElement('b'); h.textContent = gleich ? v0 : v0 + ' → ' + v1;
			if (!gleich) h.className = besser ? 'besser' : 'schlechter';
			const l = document.createElement('span'); l.textContent = n; z.append(l, h); return z;
		}));
	};
	function zeige() {
		reiter.childNodes.forEach((b, i) => b.classList.toggle('an', i === m.tab));
		if (ZEILEN[m.zeile].tab !== m.tab) m.zeile = sichtbar()[0];
		ZEILEN.forEach((z, i) => {
			z.reihe.hidden = z.tab !== m.tab;
			z.reihe.classList.toggle('an', i === m.zeile);
			if (z.chips) z.chips.forEach((b, j) => b.classList.toggle('an', z.werte[j].w === wertVon(z.key) && !(z.key === 'l' && m.t.c >= 0))); // freie Lackfarbe: kein Feld der Palette markiert
			if (z.regl && document.activeElement !== z.regl) z.regl.value = m.hsv[z.regler];
			if (z.farbig) { const o = z.werte.find((o, j) => z.chips[j].classList.contains('an')); z.reihe.firstChild.textContent = z.name + (o?.name ? ' · ' + o.name : ''); } // Name der gewählten Farbe (am Handy gibt es keinen Mauszeiger-Hinweis)
			if (z.key === 'sf') z.reihe.hidden ||= !m.t.st; // Farbe erst, wenn Streifen gewählt sind
			if (z.regler) z.reihe.classList.toggle('frei', m.t.c >= 0);
		});
		if (document.activeElement !== kz) kz.value = m.t.k;
		zeigeWerte();
		if (m.offen) ZEILEN[m.zeile].reihe.scrollIntoView({ block: 'nearest' });
	}

	// spec = Datenblatt des Autos (Name, Modell für den Katalog) · tuning = sein jetziges Tuning (oder null) · fahrwerte = Funktion t → Fahrwerte fürs Anzeigefeld (autos.js, Auto.fahrwerte)
	m.oeffne = (spec, tuning, fahrwerte) => {
		if (m.offen) return;
		m.t = { ...SERIE, ...(pruefeTuning(tuning) || null) }; m.kat = katalog(spec); ZEILEN = macheZeilen(m.kat, m.t); baueZeilen(); m.tab = 0; m.zeile = 0; m.fw = fahrwerte || null;
		m.hsv = { h: 210, s: 60, v: 60 }; holeHsv();
		el('tuAuto').textContent = spec?.name || '';
		m.offen = true; feld.hidden = false; zeige();
	};
	m.schliesse = () => { if (!m.offen) return; kz.blur(); m.offen = false; feld.hidden = true; m.zuZeit = performance.now(); vorschauEnde(); beiZu?.(); };
	m.wechsleTab = d => { m.tab = (m.tab + d + TABS.length) % TABS.length; m.zeile = sichtbar()[0]; zeige(); };

	// ---------- Vorschau: Solange das Menü offen ist, zeigt die Kamera das Auto in der Halle von der Seite, im freien Bereich neben dem Menü ----------
	// winkel = Blickwinkel um das Auto (0 = genau von vorn, ±1,57 = von der Seite) · neig = Blick von oben · Das Auto dreht sich nicht von selbst.
	const hilfV = new THREE.Vector3();
	const WINKEL0 = -1.25, NEIG0 = 0.12;
	const v = { winkel: WINKEL0, neig: NEIG0, kamera: null, alt: null, frei: null, freiZeit: -1e9, lichter: [] };
	// Werkstatt-Licht: drei Lampen, die immer in der Szene bleiben (Stärke 0 statt entfernen, sonst baut three.js alle
	// Materialien neu). [Farbe, Stärke in Candela, seitlicher Winkel zur Kamera, Abstand, Höhe]
	const LAMPEN = [[0xffffff, 26, 0.55, 3.6, 2.9], [0xbfd8ff, 10, -1.9, 3.2, 1.6], [0xfff1dc, 10, 3.1, 2.4, 2.4]];
	if (scene) for (const l of LAMPEN) { const licht = new THREE.PointLight(l[0], 0, 20, 2); licht.castShadow = false; scene.add(licht); v.lichter.push(licht); }
	// Größtes freies Rechteck neben dem Menü (aus dem DOM gemessen): Hochformat = darüber, Querformat/PC = links daneben
	const freierBereich = jetzt => {
		if (v.frei && jetzt - v.freiZeit < 250 && v.frei.W === innerWidth && v.frei.H === innerHeight) return v.frei;
		const W = innerWidth, H = innerHeight, r = feld.getBoundingClientRect();
		let b = { x: 0, y: 0, w: W, h: H };
		if (r.width > 0) {
			b = { w: 0, h: 0 };
			for (const k of [{ x: 0, y: 0, w: W, h: r.top }, { x: 0, y: 0, w: r.left, h: H }, { x: r.right, y: 0, w: W - r.right, h: H }, { x: 0, y: r.bottom, w: W, h: H - r.bottom }])
				if (k.w * k.h > b.w * b.h) b = k;
			if (b.w < 60 || b.h < 60) b = { x: 0, y: 0, w: W, h: H };
		}
		v.frei = { ...b, W, H }; v.freiZeit = jetzt;
		return v.frei;
	};
	// Einmal pro Bild statt der Verfolgerkamera (main.js): a = das Auto.
	// Die Kamera kreist um das Auto, bleibt aber in der Halle: Der Abstand wird bis 0,4 m vor die Wand begrenzt (und unter die Decke),
	// dafür weitet sich der Blickwinkel, damit das Auto weiter ins Bild passt. Die Wände stehen so nie zwischen Kamera und Auto.
	m.kamera = (camera, a, dt, jetzt) => {
		if (!v.kamera) { v.kamera = camera; v.alt = { fov: camera.fov, near: camera.near }; v.winkel = WINKEL0; v.neig = NEIG0; v.frei = null; }
		const b = freierBereich(jetzt), FOV0 = 30, f0 = b.H / 2 / Math.tan(FOV0 * Math.PI / 360); // f = Brennweite in Bildpunkten
		const M = a.modell, r = Math.hypot(M.laenge, M.breite) / 2, hoch = M.hoehe / 2 + 0.25 + r * Math.sin(v.neig);
		let d = Math.max(r * f0 / (0.43 * b.w), hoch * f0 / (0.31 * b.h)); // so weit weg, dass das Auto in den freien Bereich passt (bei 30° Blickwinkel)
		const g = a.richtung + v.winkel, cn = Math.cos(v.neig), sn = Math.sin(v.neig), zx = a.pos.x, zy = a.pos.y + M.hoehe * 0.45, zz = a.pos.z;
		const inHalle = dieGarage?.inHalle(zx, zz);
		if (inHalle) d = Math.min(d, dieGarage.freiBis(zx, zz, Math.sin(g), Math.cos(g)) / cn, sn > 0.02 ? (a.pos.y + HALLE.decke - 0.4 - zy) / sn : 1e9);
		d = Math.max(d, r + 0.6);
		camera.position.set(zx + Math.sin(g) * cn * d, zy + sn * d, zz + Math.cos(g) * cn * d);
		camera.lookAt(zx, zy, zz);
		camera.updateMatrixWorld();
		// Blickwinkel: der kleinste, bei dem alle acht Ecken des Autos mit 6 % Rand im freien Bereich neben dem Menü liegen (Suche in 9 Schritten).
		// Bildmitte in die Mitte des freien Bereichs schieben (setViewOffset).
		const ecken = v.ecken || (v.ecken = Array.from({ length: 8 }, () => new THREE.Vector3()));
		a.gruppe.updateMatrixWorld();
		for (let i = 0; i < 8; i++) ecken[i].set(i & 1 ? M.breite / 2 : -M.breite / 2, i & 2 ? M.hoehe : 0, i & 4 ? M.laenge / 2 : -M.laenge / 2).applyMatrix4(a.gruppe.matrixWorld);
		const setzeFov = fov => { camera.fov = fov; camera.setViewOffset(b.W, b.H, b.W / 2 - (b.x + b.w / 2), b.H / 2 - (b.y + b.h / 2), b.W, b.H); camera.updateMatrixWorld(); };
		const passt = fov => {
			setzeFov(fov);
			for (const e of ecken) {
				const p = hilfV.copy(e).project(camera), px = (p.x * 0.5 + 0.5) * b.W, py = (0.5 - p.y * 0.5) * b.H;
				if (p.z > 1 || px < b.x + b.w * 0.06 || px > b.x + b.w * 0.94 || py < b.y + b.h * 0.06 || py > b.y + b.h * 0.94) return false;
			}
			return true;
		};
		let lo = 20, hi = 80;
		if (passt(lo)) hi = lo; else { for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2; if (passt(mid)) hi = mid; else lo = mid; } }
		setzeFov(hi);
		const FOV = hi, unten = FOV * Math.PI / 360 // halber Blickwinkel nach unten, bodenTiefe = (zy - a.pos.y + sn * d) / Math.sin(v.neig + unten) * Math.cos(unten);
		camera.near = inHalle ? 0.25 : Math.max(0.4, Math.min(d - r - 0.8, bodenTiefe * 0.94)); // draußen: alles zwischen Kamera und Auto wegschneiden, aber den Boden am unteren Rand lassen
		camera.updateProjectionMatrix();
		LAMPEN.forEach((l, i) => { const licht = v.lichter[i]; if (!licht) return; licht.intensity = l[1]; licht.position.set(zx + Math.sin(g + l[2]) * l[3], a.pos.y + l[4], zz + Math.cos(g + l[2]) * l[3]); });
	};
	// Von Hand drehen (Ziehen, rechter Stick, Pfeiltasten): dw = um das Auto, dn = höher/tiefer (Bogenmaß)
	m.drehe = (dw, dn) => { v.winkel += dw; v.neig = Math.max(0.03, Math.min(1.1, v.neig + dn)); };
	function vorschauEnde() {
		for (const licht of v.lichter) licht.intensity = 0;
		if (!v.kamera) return;
		v.kamera.fov = v.alt.fov; v.kamera.near = v.alt.near; v.kamera.clearViewOffset(); // clearViewOffset rechnet die Projektion neu
		v.kamera = null;
	}
	// Auswahl verschieben: dy = Zeile, dx = Wert in der Zeile
	m.bewege = (dx, dy) => {
		if (dy) { const s = sichtbar(), i = s.indexOf(m.zeile); m.zeile = s[Math.max(0, Math.min(s.length - 1, i + dy))]; zeige(); }
		if (!dx) return;
		const z = ZEILEN[m.zeile];
		if (z.regler) { const neu = Math.max(z.regler === 'v' ? 5 : 0, Math.min(z.max, m.hsv[z.regler] + dx * z.schritt)); if (neu !== m.hsv[z.regler]) setzeHsv(z.regler, neu); return; }
		if (!z.werte) { naechstesKz(dx); return; }
		const i = z.werte.findIndex(o => o.w === wertVon(z.key)), neu = Math.max(0, Math.min(z.werte.length - 1, i + dx));
		if (neu !== i) setze(z.key, z.werte[neu].w);
	};
	m.serie = () => { m.t = { ...SERIE }; zeige(); melde(); };
	// Tastatur bei offenem Menü. Rückgabe true = Taste gehörte dem Menü.
	m.taste = (code, shift = false) => {
		if (code === 'Escape' || code === 'Enter' || code === 'NumpadEnter' || code === 'KeyT') m.schliesse();
		else if (shift && (code === 'ArrowLeft' || code === 'ArrowRight')) m.drehe(code === 'ArrowLeft' ? 0.1 : -0.1, 0); // Umschalt + Pfeil: Auto drehen
		else if (shift && (code === 'ArrowUp' || code === 'ArrowDown')) m.drehe(0, code === 'ArrowUp' ? -0.06 : 0.06);
		else if (code === 'ArrowLeft') m.bewege(-1, 0);
		else if (code === 'ArrowRight') m.bewege(1, 0);
		else if (code === 'ArrowUp') m.bewege(0, -1);
		else if (code === 'ArrowDown') m.bewege(0, 1);
		else if (code === 'KeyQ' || code === 'PageUp') m.wechsleTab(-1);
		else if (code === 'KeyE' || code === 'PageDown' || code === 'Tab') m.wechsleTab(1);
		else if (code === 'KeyA' || code === 'KeyD') m.drehe(code === 'KeyA' ? 0.12 : -0.12, 0); // Auto drehen von Hand
		else return false;
		return true;
	};
	el('tuZu').addEventListener('click', m.schliesse);
	el('tuFertig').addEventListener('click', m.schliesse);
	el('tuSerie').addEventListener('click', m.serie);
	feld.addEventListener('contextmenu', e => e.preventDefault());
	return m;
}
