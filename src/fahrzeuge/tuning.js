// Mini-Tuning-Garage am Autohaus Osterwieck (neben der Aral): leuchtende Bodenfläche, Tuning-Menü und die Regeln
// dafür, was ein Tuning sein darf. Das Umbauen des 3D-Modells steht in karosserie.js (tuneKarosserie), das Anwenden
// auf ein Auto in autos.js (Auto.setzeTuning), Auslösen und Netz in main.js.
import * as THREE from 'three';

const el = id => document.getElementById(id);

// Lage der Tuning-Fläche: freier Platz auf dem Hof des Autohauses, 24 m östlich der Zapfsäulen, 12 m vor der
// Autohaus-Tafel. drehung wie bei Fahrzeugen (lange Seite zeigt nach sin/cos), halbL/halbB = halbe Länge/Breite.
export const TUNING_ORT = { x: -874.5, z: -148.2, drehung: Math.PI / 2, halbL: 4.5, halbB: 3.2 };

// ---------- Was man einstellen kann ----------
// Im Netz und im Speicher steht je Auto nur ein kleines Objekt mit Nummern:
// l = Lack (-1 = Serie, sonst Platz in LACKE) · m = 1 matt · f = Felgen (-1 = Serie) · g = Scheiben (0 hell, 1 Serie,
// 2 dunkel, 3 schwarz) · h = Tieferlegung (0, 1, 2) · s = 1 Spoiler · n = Neon (0 = aus) · k = Kennzeichen ('' = Serie)
export const LACKE = [
	['Schwarz', 0x0b0c0e], ['Weiß', 0xe8e9ea], ['Silber', 0xa9adb3], ['Nardograu', 0x7e858a], ['Anthrazit', 0x3a3e44],
	['Rot', 0xa81c17], ['Orange', 0xd9650f], ['Gelb', 0xe2b70f], ['Grün', 0x1d7a3a], ['Neongrün', 0x7ed321],
	['Türkis', 0x13a3a0], ['Blau', 0x1648a8], ['Hellblau', 0x4b9be0], ['Lila', 0x6a2aa8], ['Pink', 0xd43a8c], ['Braun', 0x5a3a22],
];
export const FELGEN = [
	['Schwarz', 0x121314], ['Anthrazit', 0x4a4e54], ['Silber', 0xc9cdd2], ['Weiß', 0xf0f1f2], ['Gold', 0xc9a13a],
	['Bronze', 0x8a5a2c], ['Rot', 0xc0201a], ['Blau', 0x1d55c4], ['Neongrün', 0x86e02a],
];
export const NEONS = [
	['Weiß', 0xdfe8ff], ['Rot', 0xff2a2a], ['Orange', 0xff8a1a], ['Gelb', 0xffe21a], ['Grün', 0x2aff5a],
	['Türkis', 0x1affe6], ['Blau', 0x2a6aff], ['Lila', 0xa23aff], ['Pink', 0xff3ac8],
];
const SCHEIBEN = ['Hell', 'Serie', 'Dunkel', 'Schwarz'];
export const TIEFER = [0, 0.03, 0.055];   // Meter
const TIEFER_NAME = ['Serie', '−30 mm', '−55 mm'];
const SERIE = { l: -1, m: 0, f: -1, g: 1, h: 0, s: 0, n: 0, k: '' };
// Fertige Kennzeichen zum Durchschalten (Controller, Pfeiltasten); frei tippen geht im Textfeld
const KZ_LISTE = ['', 'HZ OW 1', 'OW TUNE', 'HZ GTA 6', 'DRIFT', 'OLE 1', 'HZ RACE', 'OW 2026', 'TIEF'];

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

// Macht aus beliebigen Daten (Netz, Speicher) ein gültiges Tuning. Rückgabe null = alles Serie.
export function pruefeTuning(roh) {
	if (!roh || typeof roh !== 'object') return null;
	const ganz = (v, von, bis, sonst) => Number.isInteger(v) && v >= von && v <= bis ? v : sonst;
	const t = { l: ganz(roh.l, -1, LACKE.length - 1, -1), m: roh.m ? 1 : 0, f: ganz(roh.f, -1, FELGEN.length - 1, -1), g: ganz(roh.g, 0, 3, 1),
		h: ganz(roh.h, 0, TIEFER.length - 1, 0), s: roh.s ? 1 : 0, n: ganz(roh.n, 0, NEONS.length, 0), k: typeof roh.k === 'string' ? pruefeKennzeichen(roh.k) : '' };
	for (const key in SERIE) if (t[key] !== SERIE[key]) return t;
	return null;
}

// Nummern → Werte für den Umbau des Modells (karosserie.js)
export function tuningWerte(t) {
	t = t || SERIE;
	return { lack: t.l >= 0 ? LACKE[t.l][1] : null, matt: !!t.m, felge: t.f >= 0 ? FELGEN[t.f][1] : null, glas: t.g, tief: TIEFER[t.h], spoiler: !!t.s, neon: t.n > 0 ? NEONS[t.n - 1][1] : 0 };
}

// Vorlage: Das zuletzt eingestellte Tuning merkt sich der Browser; geholte Autos des Spielers bekommen es gleich mit.
const SPEICHER = 'osterwieck-tuning';
export function ladeVorlage() {
	try { return pruefeTuning(JSON.parse(localStorage.getItem(SPEICHER) || 'null')); } catch { return null; }
}
export function merkeVorlage(t) {
	try { if (t) localStorage.setItem(SPEICHER, JSON.stringify(t)); else localStorage.removeItem(SPEICHER); } catch { /* Speicher gesperrt (privates Fenster): dann eben ohne Vorlage */ }
}

// ---------- Die Fläche in der Welt ----------
let dieGarage = null;               // die eine Garage der Welt: Ihre Tafel wird für die Vorschau im Menü ausgeblendet
export class Garage {
	constructor(scene) {
		dieGarage = this;
		const O = TUNING_ORT, B = O.halbB * 2, L = O.halbL * 2;
		this.sin = Math.sin(O.drehung); this.cos = Math.cos(O.drehung);
		this.gruppe = new THREE.Group();
		this.gruppe.position.set(O.x, 0, O.z); this.gruppe.rotation.y = O.drehung; this.gruppe.visible = false;
		this.zuletzt = -1e9; this.y = null;

		// Bodenfläche: dunkler Grund, leuchtender Rahmen, Pfeile und der Schriftzug (von beiden Enden lesbar)
		const c = document.createElement('canvas'); c.width = 512; c.height = 720;
		const x = c.getContext('2d');
		x.fillStyle = 'rgba(10,14,22,0.82)'; x.fillRect(0, 0, 512, 720);
		x.shadowColor = '#19e6ff'; x.shadowBlur = 26; x.strokeStyle = '#3df0ff'; x.lineWidth = 14; x.strokeRect(22, 22, 468, 676);
		x.shadowColor = '#ff2bd6'; x.strokeStyle = '#ff5be0'; x.lineWidth = 5; x.strokeRect(48, 48, 416, 624);
		const schrift = () => {
			x.font = '900 104px "Segoe UI", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
			x.shadowColor = '#19e6ff'; x.shadowBlur = 30; x.fillStyle = '#eaffff'; x.fillText('TUNING', 0, 0, 380);
			x.shadowColor = '#ff2bd6'; x.strokeStyle = '#ff5be0'; x.lineWidth = 9; x.lineJoin = 'round';
			for (const dy of [84, 124]) { x.beginPath(); x.moveTo(-70, dy); x.lineTo(0, dy - 34); x.lineTo(70, dy); x.stroke(); } // Pfeile zur Mitte
		};
		x.save(); x.translate(256, 560); schrift(); x.restore();
		x.save(); x.translate(256, 160); x.rotate(Math.PI); schrift(); x.restore();
		const bild = new THREE.CanvasTexture(c); bild.colorSpace = THREE.SRGBColorSpace; bild.anisotropy = 8;
		const geo = new THREE.PlaneGeometry(B, L, 6, 8); geo.rotateX(-Math.PI / 2);
		this.flaeche = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: bild, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
		this.flaeche.renderOrder = 1; this.flaeche.userData.keinSchatten = true; this.flaeche.frustumCulled = false;
		this.gruppe.add(this.flaeche);

		// Leuchttafel an der Längsseite (zur Straße hin lesbar, Rückseite ebenso) auf zwei dünnen Pfosten
		const t = document.createElement('canvas'); t.width = 512; t.height = 128;
		const y = t.getContext('2d');
		y.fillStyle = '#0a0e16'; y.fillRect(0, 0, 512, 128);
		y.shadowColor = '#ff2bd6'; y.shadowBlur = 16; y.strokeStyle = '#ff5be0'; y.lineWidth = 6; y.strokeRect(8, 8, 496, 112);
		y.font = '900 74px "Segoe UI", system-ui, sans-serif'; y.textAlign = 'center'; y.textBaseline = 'middle';
		y.shadowColor = '#19e6ff'; y.shadowBlur = 22; y.fillStyle = '#eaffff'; y.fillText('TUNING', 256, 54, 440);
		y.shadowBlur = 0; y.font = '600 22px "Segoe UI", system-ui, sans-serif'; y.fillStyle = '#9fdcff'; y.fillText('Autohaus Osterwieck · einfach hineinfahren', 256, 104, 470);
		const tafelBild = new THREE.CanvasTexture(t); tafelBild.colorSpace = THREE.SRGBColorSpace; tafelBild.anisotropy = 8;
		const tafelMat = new THREE.MeshBasicMaterial({ map: tafelBild, toneMapped: false });
		const pfosten = new THREE.MeshStandardMaterial({ color: 0x2a2e36, roughness: 0.6, metalness: 0.4 });
		this.tafel = new THREE.Group(); this.tafel.position.set(-O.halbB - 0.7, 0, 0);
		for (const seite of [1, -1]) {
			const p = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), tafelMat);
			p.rotation.y = seite * Math.PI / 2; p.position.set(seite * 0.04, 3.25, 0); p.userData.keinSchatten = true; this.tafel.add(p);
			const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 8), pfosten); m.position.set(0, 1.8, seite * 2.5); this.tafel.add(m);
		}
		this.gruppe.add(this.tafel);
		// Vier kleine Leuchten an den Ecken
		this.lampen = new THREE.MeshBasicMaterial({ color: 0x3df0ff, toneMapped: false });
		this.ecken = [];
		for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
			const l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.3, 8), this.lampen); l.position.set(a * O.halbB, 0.15, b * O.halbL);
			l.userData.keinSchatten = true; this.gruppe.add(l); this.ecken.push(l);
		}
		scene.add(this.gruppe);
	}

	// Liegt (x, z) auf der Fläche? rand = so viel größer (Meter)
	drin(x, z, rand = 0) {
		const dx = x - TUNING_ORT.x, dz = z - TUNING_ORT.z;
		return Math.abs(dx * this.cos - dz * this.sin) <= TUNING_ORT.halbB + rand && Math.abs(dx * this.sin + dz * this.cos) <= TUNING_ORT.halbL + rand;
	}

	// Einmal pro Bild: Die Fläche schmiegt sich an den Boden (wird nachgestellt, sobald die Kachel geladen ist) und pulsiert.
	update(jetzt, welt) {
		if (jetzt - this.zuletzt > (this.y === null ? 500 : 4000)) {
			this.zuletzt = jetzt;
			const O = TUNING_ORT, mitte = welt.boden(O.x, O.z, 0, 3000);
			if (mitte) {
				this.y = mitte.y; this.gruppe.position.y = mitte.y; this.gruppe.visible = true;
				const hoehe = (lx, lz) => { const g = welt.boden(O.x + lx * this.cos + lz * this.sin, O.z - lx * this.sin + lz * this.cos, mitte.y, 60); return (g ? g.y : mitte.y) - mitte.y; };
				const p = this.flaeche.geometry.attributes.position;
				for (let i = 0; i < p.count; i++) p.setY(i, hoehe(p.getX(i), p.getZ(i)) + 0.05);
				p.needsUpdate = true;
				for (const l of this.ecken) l.position.y = hoehe(l.position.x, l.position.z) + 0.15;
				this.tafel.position.y = hoehe(this.tafel.position.x, 0);
			}
		}
		const hell = 0.8 + 0.2 * Math.sin(jetzt / 420);
		this.flaeche.material.color.setScalar(hell); this.lampen.color.setRGB(0.24 * hell, 0.94 * hell, hell);
	}
}

// ---------- Das Menü ----------
// Zeilen: hoch/runter wählt die Zeile, links/rechts den Wert; Maus und Finger tippen die Felder direkt an.
// beiAenderung(tuning oder null) nach jeder Änderung · beiZu() nach dem Schließen · scene = Szene für das Werkstatt-Licht
export function starteTuning({ beiAenderung, beiZu, scene }) {
	const m = { offen: false, zeile: 0, t: { ...SERIE }, zuZeit: 0 };
	const feld = el('tuMenue'), liste = el('tuListe'), kz = document.createElement('input');
	const hex = v => '#' + v.toString(16).padStart(6, '0');
	const farben = (namen, erster) => [{ w: erster[0], text: erster[1] }, ...namen.map((f, i) => ({ w: i + erster[0] + 1, farbe: hex(f[1]), name: f[0] }))];
	const texte = namen => namen.map((text, w) => ({ w, text }));
	const ZEILEN = [
		{ key: 'l', name: 'Lack', werte: farben(LACKE, [-1, 'Serie']) },
		{ key: 'm', name: 'Lack-Art', werte: texte(['Glanz', 'Matt']) },
		{ key: 'f', name: 'Felgen', werte: farben(FELGEN, [-1, 'Serie']) },
		{ key: 'g', name: 'Scheiben', werte: texte(SCHEIBEN) },
		{ key: 'h', name: 'Tiefer', werte: texte(TIEFER_NAME) },
		{ key: 's', name: 'Spoiler', werte: texte(['Aus', 'An']) },
		{ key: 'n', name: 'Neon', werte: farben(NEONS, [0, 'Aus']) },
		{ key: 'k', name: 'Kennzeichen', werte: null },
	];
	const melde = () => beiAenderung(pruefeTuning(m.t));
	const setze = (key, wert) => { m.t[key] = wert; zeige(); melde(); };

	ZEILEN.forEach((z, i) => {
		const reihe = document.createElement('div'); reihe.className = 'tuZeile';
		const name = document.createElement('span'); name.className = 'tuName'; name.textContent = z.name;
		const wahl = document.createElement('div'); wahl.className = 'tuWahl';
		reihe.append(name, wahl); z.reihe = reihe;
		reihe.addEventListener('pointerdown', () => { m.zeile = i; zeige(); });
		if (z.werte) z.chips = z.werte.map(o => {
			const b = document.createElement('button'); b.type = 'button'; b.className = 'tuChip';
			if (o.farbe) { b.classList.add('farbe'); b.style.background = o.farbe; b.title = o.name; b.setAttribute('aria-label', o.name); } else b.textContent = o.text;
			b.addEventListener('click', () => { m.zeile = i; setze(z.key, o.w); });
			wahl.appendChild(b); return b;
		});
		else { // Kennzeichen: Textfeld und zwei Knöpfe zum Durchschalten der fertigen Vorschläge
			kz.id = 'tuKz'; kz.maxLength = 8; kz.placeholder = 'Serie'; kz.autocomplete = 'off'; kz.spellcheck = false; kz.setAttribute('aria-label', 'Kennzeichen, höchstens 8 Zeichen');
			kz.addEventListener('input', () => { kz.value = kzRoh(kz.value); m.t.k = pruefeKennzeichen(kz.value); melde(); });
			kz.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); kz.blur(); } e.stopPropagation(); });
			kz.addEventListener('blur', () => { kz.value = m.t.k; });
			for (const [text, d] of [['‹', -1], ['›', 1]]) {
				const b = document.createElement('button'); b.type = 'button'; b.className = 'tuChip'; b.textContent = text; b.setAttribute('aria-label', d < 0 ? 'voriger Vorschlag' : 'nächster Vorschlag');
				b.addEventListener('click', () => { m.zeile = i; naechstesKz(d); });
				if (d < 0) wahl.append(b, kz); else wahl.append(b);
			}
		}
		liste.appendChild(reihe);
	});
	const naechstesKz = d => {
		const i = KZ_LISTE.indexOf(m.t.k), n = KZ_LISTE.length;
		kz.blur(); setze('k', KZ_LISTE[((i < 0 ? (d > 0 ? 0 : 1) : i) + d + n) % n]);
	};
	function zeige() {
		ZEILEN.forEach((z, i) => {
			z.reihe.classList.toggle('an', i === m.zeile);
			if (z.chips) z.chips.forEach((b, j) => b.classList.toggle('an', z.werte[j].w === m.t[z.key]));
		});
		if (document.activeElement !== kz) kz.value = m.t.k;
		if (m.offen) ZEILEN[m.zeile].reihe.scrollIntoView({ block: 'nearest' });
	}

	// name = Name des Autos · tuning = sein jetziges Tuning (oder null)
	m.oeffne = (name, tuning) => {
		if (m.offen) return;
		m.t = { ...SERIE, ...(pruefeTuning(tuning) || null) }; m.zeile = 0;
		el('tuAuto').textContent = name || '';
		m.offen = true; feld.hidden = false; zeige();
	};
	m.schliesse = () => { if (!m.offen) return; kz.blur(); m.offen = false; feld.hidden = true; m.zuZeit = performance.now(); vorschauEnde(); beiZu?.(); };

	// ---------- Vorschau: Solange das Menü offen ist, zeigt die Kamera das Auto im freien Bereich neben/über dem Menü ----------
	// winkel = Blickwinkel um das Auto (0 = genau von vorn) · neig = Blick von oben · griff = wann zuletzt von Hand gedreht
	const v = { winkel: 0.7, neig: 0.32, griff: 0, kamera: null, alt: null, frei: null, freiZeit: -1e9, lichter: [] };
	// Werkstatt-Licht: drei Lampen, die immer in der Szene bleiben (Stärke 0 statt entfernen, sonst baut three.js alle
	// Materialien neu). [Farbe, Stärke in Candela, seitlicher Winkel zur Kamera, Abstand, Höhe]
	const LAMPEN = [[0xffffff, 170, 0.55, 6, 7], [0xbfd8ff, 60, -1.9, 5, 3], [0xfff1dc, 60, 3.1, 1.2, 5.5]];
	if (scene) for (const l of LAMPEN) { const licht = new THREE.PointLight(l[0], 0, 30, 2); licht.castShadow = false; scene.add(licht); v.lichter.push(licht); }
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
	// Einmal pro Bild statt der Verfolgerkamera (main.js): a = das Auto
	m.kamera = (camera, a, dt, jetzt) => {
		if (!v.kamera) { v.kamera = camera; v.alt = { fov: camera.fov, near: camera.near }; v.winkel = 0.7; v.neig = 0.32; v.griff = 0; v.frei = null; }
		if (jetzt - v.griff > 2500) v.winkel += dt * 0.22; // dreht langsam von selbst weiter
		const b = freierBereich(jetzt), FOV = 30, f = b.H / 2 / Math.tan(FOV * Math.PI / 360); // f = Brennweite in Bildpunkten
		const M = a.modell, r = Math.hypot(M.laenge, M.breite) / 2, hoch = M.hoehe / 2 + 0.25 + r * Math.sin(v.neig);
		const d = Math.max(r * f / (0.43 * b.w), hoch * f / (0.31 * b.h)); // so weit weg, dass das Auto in den freien Bereich passt
		const g = a.richtung + v.winkel, cn = Math.cos(v.neig), zx = a.pos.x, zy = a.pos.y + M.hoehe * 0.45, zz = a.pos.z;
		camera.position.set(zx + Math.sin(g) * cn * d, zy + Math.sin(v.neig) * d, zz + Math.cos(g) * cn * d);
		camera.lookAt(zx, zy, zz);
		// Bildmitte in die Mitte des freien Bereichs schieben; alles zwischen Kamera und Auto (Nachbarautos, Tafel) wegschneiden,
		// aber nur so viel, dass der Boden am unteren Rand des freien Bereichs noch zu sehen ist (bodenTiefe)
		const unten = Math.atan(b.h / 2 / f), bodenTiefe = (zy - a.pos.y + Math.sin(v.neig) * d) / Math.sin(v.neig + unten) * Math.cos(unten);
		camera.fov = FOV; camera.near = Math.max(0.4, Math.min(d - r - 0.8, bodenTiefe * 0.94));
		camera.setViewOffset(b.W, b.H, b.W / 2 - (b.x + b.w / 2), b.H / 2 - (b.y + b.h / 2), b.W, b.H);
		if (dieGarage) dieGarage.tafel.visible = false; // die Leuchttafel stünde sonst mitten im Bild
		LAMPEN.forEach((l, i) => { const licht = v.lichter[i]; if (!licht) return; licht.intensity = l[1]; licht.position.set(zx + Math.sin(g + l[2]) * l[3], a.pos.y + l[4], zz + Math.cos(g + l[2]) * l[3]); });
	};
	// Von Hand drehen (Ziehen, rechter Stick): dw = um das Auto, dn = höher/tiefer (Bogenmaß)
	m.drehe = (dw, dn) => { v.winkel += dw; v.neig = Math.max(0.03, Math.min(1.1, v.neig + dn)); v.griff = performance.now(); };
	function vorschauEnde() {
		for (const licht of v.lichter) licht.intensity = 0;
		if (dieGarage) dieGarage.tafel.visible = true;
		if (!v.kamera) return;
		v.kamera.fov = v.alt.fov; v.kamera.near = v.alt.near; v.kamera.clearViewOffset(); // clearViewOffset rechnet die Projektion neu
		v.kamera = null;
	}
	// Auswahl verschieben: dy = Zeile, dx = Wert in der Zeile
	m.bewege = (dx, dy) => {
		if (dy) { m.zeile = Math.max(0, Math.min(ZEILEN.length - 1, m.zeile + dy)); zeige(); }
		if (!dx) return;
		const z = ZEILEN[m.zeile];
		if (!z.werte) { naechstesKz(dx); return; }
		const i = z.werte.findIndex(o => o.w === m.t[z.key]), neu = Math.max(0, Math.min(z.werte.length - 1, i + dx));
		if (neu !== i) setze(z.key, z.werte[neu].w);
	};
	m.serie = () => { m.t = { ...SERIE }; zeige(); melde(); };
	// Tastatur bei offenem Menü. Rückgabe true = Taste gehörte dem Menü.
	m.taste = code => {
		if (code === 'Escape' || code === 'Enter' || code === 'NumpadEnter' || code === 'KeyT') m.schliesse();
		else if (code === 'ArrowLeft') m.bewege(-1, 0);
		else if (code === 'ArrowRight') m.bewege(1, 0);
		else if (code === 'ArrowUp') m.bewege(0, -1);
		else if (code === 'ArrowDown') m.bewege(0, 1);
		else return false;
		return true;
	};
	el('tuZu').addEventListener('click', m.schliesse);
	el('tuFertig').addEventListener('click', m.schliesse);
	el('tuSerie').addEventListener('click', m.serie);
	feld.addEventListener('contextmenu', e => e.preventDefault());
	return m;
}
