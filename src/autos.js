// Die Fahrzeuge: sechs Mittelklasse-Pkws (Kombi, Limousine, Kompakter), ohne Markenlogos,
// aus einfachen Formen gebaut. Fahrtrichtung ist +Z. Dazu das Fahrverhalten.
import * as THREE from 'three';
import { baueSchatten } from './figur.js';

// Die sechs Autos im Spiel: Bauform, Lackfarbe, Kennzeichen (HZ = Landkreis Harz).
export const FUHRPARK = [
	{ typ: 'kombi', farbe: 0xb9bec5, name: 'Kombi silber', kz: 'HZ OW 101' },
	{ typ: 'limousine', farbe: 0x15171b, name: 'Limousine schwarz', kz: 'HZ OW 102' },
	{ typ: 'kompakt', farbe: 0xb3261e, name: 'Kompakter rot', kz: 'HZ OW 103' },
	{ typ: 'kombi', farbe: 0x1f3a5f, name: 'Kombi blau', kz: 'HZ OW 104' },
	{ typ: 'limousine', farbe: 0xe9eaec, name: 'Limousine weiß', kz: 'HZ OW 105' },
	{ typ: 'kompakt', farbe: 0x5b6168, name: 'Kompakter grau', kz: 'HZ OW 106' },
];

// Maße je Bauform (Meter): Länge, Radstand, Überhang vorn, wo das Dach hinten endet.
const BAUFORM = {
	kombi: { L: 4.75, vorn: 0.92, hinten: 1.05, haube: 1.3, dachEnde: 0.32, heckFuss: 0.1, heckHoehe: 0.95 },
	limousine: { L: 4.7, vorn: 0.92, hinten: 1.05, haube: 1.35, dachEnde: 1.5, heckFuss: 0.82, heckHoehe: 0.98 },
	kompakt: { L: 4.3, vorn: 0.88, hinten: 0.78, haube: 1.15, dachEnde: 0.6, heckFuss: 0.14, heckHoehe: 0.95 },
};
const BREITE = 1.8, RAD_R = 0.32, SPUR = 0.79;

function kennzeichen(text) {
	const c = document.createElement('canvas'); c.width = 256; c.height = 56;
	const x = c.getContext('2d');
	x.fillStyle = '#f7f7f4'; x.fillRect(0, 0, 256, 56);
	x.fillStyle = '#1b3fa0'; x.fillRect(0, 0, 24, 56);
	x.strokeStyle = '#111'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, 253, 53);
	x.fillStyle = '#111'; x.font = '700 38px "Segoe UI", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
	x.fillText(text, 140, 30, 220);
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
	return new THREE.MeshBasicMaterial({ map: t });
}

// Seitenprofil (z = vorn/hinten, y = hoch) zu einem Körper der Breite b aufziehen.
export function profilKoerper(punkte, b, material, rund = 0.04) {
	const form = new THREE.Shape();
	punkte.forEach((p, i) => {
		if (p.bogen) form.absarc(p.z, p.y, p.r, Math.PI, 0, true); // Radkasten
		else if (i === 0) form.moveTo(p.z, p.y); else form.lineTo(p.z, p.y);
	});
	form.closePath();
	const geo = new THREE.ExtrudeGeometry(form, { depth: b - rund * 2, bevelEnabled: true, bevelThickness: rund, bevelSize: rund, bevelSegments: 3, curveSegments: 12 });
	geo.translate(0, 0, -(b - rund * 2) / 2);
	geo.rotateY(-Math.PI / 2); // Profil-x → Welt-z (Fahrtrichtung)
	return new THREE.Mesh(geo, material);
}

// Baut das 3D-Modell eines Autos. Rückgabe: { gruppe, raeder, vorderraeder, radstand, laenge }
export function baueAuto(spec) {
	const f = BAUFORM[spec.typ];
	const L = f.L, v = L / 2, h = -L / 2;
	const zVorn = v - f.vorn, zHinten = h + f.hinten; // Achsen
	const lack = new THREE.MeshStandardMaterial({ color: spec.farbe, roughness: 0.32, metalness: 0.35 });
	// Getöntes Glas, durchsichtig genug, dass man die Insassen sitzen sieht
	const glas = new THREE.MeshStandardMaterial({ color: 0x0c1116, roughness: 0.12, metalness: 0.6, transparent: true, opacity: 0.6 });
	const schwarz = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.9 });
	const gruppe = new THREE.Group();

	// Unterer Wagenkörper mit Radkästen, Haube und Heck
	const zA = v - f.haube;              // Fuß der Frontscheibe
	const zHeck = h + f.heckFuss;        // Fuß der Heckscheibe / Heckklappe
	const unten = [
		{ z: h + 0.06, y: 0.24 },
		{ z: zHinten - 0.39, y: 0.24 }, { bogen: true, z: zHinten, y: 0.3, r: 0.39 },
		{ z: zVorn - 0.39, y: 0.24 }, { bogen: true, z: zVorn, y: 0.3, r: 0.39 },
		{ z: v - 0.08, y: 0.24 }, { z: v, y: 0.36 }, { z: v, y: 0.6 },
		{ z: v - 0.12, y: 0.76 }, { z: zA, y: 0.95 },
		{ z: zHeck, y: f.heckHoehe }, { z: h + 0.02, y: 0.86 }, { z: h, y: 0.5 }, { z: h, y: 0.36 },
	];
	gruppe.add(profilKoerper(unten, BREITE, lack, 0.06));

	// Fahrgastzelle (dunkles Glas) + lackiertes Dach + Säulen
	const zDachVorn = zA - 0.72, zDachHinten = h + f.dachEnde, dachY = 1.44;
	const zelle = [
		{ z: zHeck + 0.02, y: 0.93 }, { z: zA - 0.02, y: 0.93 },
		{ z: zDachVorn, y: dachY }, { z: zDachHinten, y: dachY },
	];
	const kabine = profilKoerper(zelle, BREITE - 0.22, glas, 0.05);
	// Scheiben nach oben hin einziehen (wie bei echten Autos), sonst wirkt die Kabine wie ein Kasten
	const ecken = kabine.geometry.attributes.position;
	for (let i = 0; i < ecken.count; i++) {
		const t = THREE.MathUtils.clamp((ecken.getY(i) - 0.93) / (dachY - 0.93), 0, 1);
		ecken.setX(i, ecken.getX(i) * (1 - 0.17 * t));
	}
	kabine.geometry.computeVertexNormals();
	gruppe.add(kabine);
	const dachLaenge = zDachVorn - zDachHinten;
	const dach = new THREE.Mesh(new THREE.BoxGeometry((BREITE - 0.22) * 0.83 + 0.04, 0.035, dachLaenge + 0.06), lack);
	dach.position.set(0, dachY + 0.03, (zDachVorn + zDachHinten) / 2); gruppe.add(dach);
	// Mittelsäule und hintere Säule (unterbrechen die Fensterfläche wie beim echten Auto)
	const zMitte = (zA + zHeck) / 2 - 0.05;
	for (const seite of [-1, 1]) {
		// Säulen in Wagenfarbe: Mitte und hinten
		for (const [z, breit] of [[zMitte, 0.1], [zDachHinten + 0.1, 0.16]]) {
			const b = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.54, breit), lack);
			b.position.set(seite * (BREITE - 0.22) / 2 * 0.925, 1.19, z); b.rotation.z = seite * 0.245; gruppe.add(b);
		}
		const spiegel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.07), lack);
		spiegel.position.set(seite * (BREITE / 2 + 0.04), 0.99, zA - 0.12); gruppe.add(spiegel);
		const griff = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.13), schwarz);
		griff.position.set(seite * (BREITE / 2 + 0.005), 0.86, zMitte + 0.5); gruppe.add(griff);
		const griff2 = griff.clone(); griff2.position.z = zMitte - 0.45; gruppe.add(griff2);
	}

	// Innenraum: dunkler Boden auf Höhe der Fensterkante, Sitzlehnen. Plätze: Fahrer (links), Beifahrer, hinten links, rechts, Mitte.
	const innen = new THREE.Mesh(new THREE.BoxGeometry(BREITE - 0.36, 0.02, zA - zHeck - 0.2), schwarz);
	innen.position.set(0, 0.957, (zA + zHeck) / 2); gruppe.add(innen);
	const zSitzVorn = zDachVorn - 0.33, zSitzHinten = zDachVorn - 1.0;
	const sitze = [{ x: 0.37, z: zSitzVorn }, { x: -0.37, z: zSitzVorn }, { x: 0.42, z: zSitzHinten }, { x: -0.42, z: zSitzHinten }, { x: 0, z: zSitzHinten }];
	for (const o of sitze.slice(0, 4)) {
		const lehne = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.07), schwarz);
		lehne.position.set(o.x * (o.z === zSitzHinten ? 0.9 : 1), 1.13, o.z - 0.17); gruppe.add(lehne);
	}

	// Lichter, Kühlergrill, Kennzeichen. Scheinwerfer und Rücklichter leuchten über setzeFahrzeugLicht() (unten).
	const weiss = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3cc, emissiveIntensity: LICHT_AUS.vorn, roughness: 0.2 });
	const rot = new THREE.MeshStandardMaterial({ color: 0xa30d0d, emissive: 0xd01010, emissiveIntensity: LICHT_AUS.hinten, roughness: 0.3 });
	const licht = { vorn: [weiss], hinten: [rot], ort: new THREE.Vector3(0, 0.7, v + 0.15), ziel: new THREE.Vector3(0, -0.6, v + 22) };
	for (const seite of [-1, 1]) {
		const sw = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.08), weiss);
		sw.position.set(seite * 0.6, 0.66, v - 0.07); sw.rotation.x = -0.5; gruppe.add(sw);
		const rl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.06), rot);
		rl.position.set(seite * 0.64, 0.78, h + 0.03); gruppe.add(rl);
	}
	const grill = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.13, 0.05), schwarz);
	grill.position.set(0, 0.64, v - 0.04); grill.rotation.x = -0.5; gruppe.add(grill);
	const luft = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.04), schwarz);
	luft.position.set(0, 0.36, v - 0.005); gruppe.add(luft);
	const kzMat = kennzeichen(spec.kz);
	const kzV = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.11), kzMat); kzV.position.set(0, 0.47, v + 0.012); gruppe.add(kzV);
	const kzH = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.11), kzMat); kzH.position.set(0, 0.6, h - 0.012); kzH.rotation.y = Math.PI; gruppe.add(kzH);

	// Räder (Reifen + Felge). Vorderräder sitzen in einer Lenkgruppe.
	const reifenGeo = new THREE.CylinderGeometry(RAD_R, RAD_R, 0.22, 24); reifenGeo.rotateZ(Math.PI / 2);
	const felgeGeo = new THREE.CylinderGeometry(RAD_R * 0.62, RAD_R * 0.62, 0.235, 14); felgeGeo.rotateZ(Math.PI / 2);
	const felgeMat = new THREE.MeshStandardMaterial({ color: 0xc9cdd2, roughness: 0.35, metalness: 0.7 });
	const speicheGeo = new THREE.BoxGeometry(0.24, RAD_R * 1.15, 0.05);
	const raeder = [], vorderraeder = [];
	for (const [z, vorn] of [[zVorn, true], [zHinten, false]]) for (const seite of [1, -1]) {
		const lenk = new THREE.Group(); lenk.position.set(seite * SPUR, RAD_R, z);
		const rad = new THREE.Group();
		rad.add(new THREE.Mesh(reifenGeo, schwarz), new THREE.Mesh(felgeGeo, felgeMat));
		const s1 = new THREE.Mesh(speicheGeo, schwarz); const s2 = s1.clone(); s2.rotation.x = Math.PI / 2; rad.add(s1, s2);
		lenk.add(rad); gruppe.add(lenk); raeder.push(rad); if (vorn) vorderraeder.push(lenk);
	}

	gruppe.add(baueSchatten(BREITE + 1.0, L + 1.0));
	return { gruppe, raeder, vorderraeder, radstand: zVorn - zHinten, laenge: L, zVorn, zHinten, sitze, licht };
}

// ---------- Fahrzeuglicht (Schnittstelle für Tag und Nacht) ----------
// Jedes Fahrzeug (Auto, Heli) hat fahrzeug.licht = { vorn: [Material], hinten: [Material], ort, ziel }.
// setzeFahrzeugLicht(true) lässt Scheinwerfer und Rücklichter aller Fahrzeuge leuchten (nur das Material glüht,
// das kostet nichts). Ein einziger echter Lichtkegel (SpotLight) hängt am eigenen bzw. nächsten Fahrzeug:
// pflegeFahrzeugLicht() einmal pro Bild. Mehr echte Lichter wären fürs Handy zu teuer.
export const LICHT_AUS = { vorn: 0.15, hinten: 0.12 };   // Glühen der Lampen bei Licht aus
export const LICHT_AN = { vorn: 4, hinten: 2.4, kegel: 900 }; // … bei Licht an; kegel = Stärke des SpotLights (Candela)
const fahrzeuge = new Set();
let lichtAn = false, strahler = null;

function schalte(f, an) {
	for (const m of f.licht.vorn) m.emissiveIntensity = an ? LICHT_AN.vorn : LICHT_AUS.vorn;
	for (const m of f.licht.hinten) m.emissiveIntensity = an ? LICHT_AN.hinten : LICHT_AUS.hinten;
}
export function registriereFahrzeug(f) { fahrzeuge.add(f); schalte(f, lichtAn); }
// Licht aller Fahrzeuge an oder aus. Standard: aus.
export function setzeFahrzeugLicht(an) {
	lichtAn = !!an;
	for (const f of fahrzeuge) schalte(f, lichtAn);
	if (strahler && !lichtAn) strahler.intensity = 0;
}
export function fahrzeugLichtAn() { return lichtAn; }
// Einmal pro Bild: hängt den echten Lichtkegel an dieses Fahrzeug (null = keins in der Nähe).
// Das SpotLight entsteht erst beim ersten Einschalten und bleibt dann in der Szene (Stärke 0 statt entfernen,
// sonst müsste die Grafikkarte bei jedem Wechsel alle Oberflächen neu übersetzen).
export function pflegeFahrzeugLicht(fahrzeug) {
	if (!lichtAn || !fahrzeug) { if (strahler) strahler.intensity = 0; return; }
	if (!strahler) { strahler = new THREE.SpotLight(0xfff2d6, 0, 80, 0.55, 0.6, 1.5); strahler.castShadow = false; }
	if (strahler.parent !== fahrzeug.gruppe) {
		fahrzeug.gruppe.add(strahler, strahler.target);
		strahler.position.copy(fahrzeug.licht.ort); strahler.target.position.copy(fahrzeug.licht.ziel);
	}
	strahler.intensity = LICHT_AN.kegel;
}

const V_MAX = 47;      // m/s ≈ 170 km/h
const V_RUECK = 9;     // m/s rückwärts

// Ein Auto in der Welt: Position, Richtung, Tempo und wer am Steuer sitzt.
export class Auto {
	constructor(index, scene) {
		this.index = index;
		this.spec = FUHRPARK[index];
		this.modell = baueAuto(this.spec);
		this.gruppe = this.modell.gruppe;
		this.gruppe.rotation.order = 'YXZ';
		this.gruppe.visible = false;
		scene.add(this.gruppe);
		this.pos = new THREE.Vector3();
		this.richtung = 0; this.tempo = 0; this.lenkung = 0; this.nick = 0; this.wank = 0;
		this.sitze = this.modell.sitze; this.sitzY = 0.5;      // Sitzplätze im Auto (Hüfthöhe der Sitzenden)
		this.plaetze = this.sitze.map(() => null);             // wer wo sitzt (Spieler-Kennung oder null), Platz 0 = Fahrer
		this.ausstieg = 1.7; this.reichweite = 4.2; this.kamAbstand = 9; this.kamHoehe = 1.3; this.schildHoehe = 2.0;
		this.licht = this.modell.licht;
		registriereFahrzeug(this);
		this.zielPos = null; this.zielQuat = new THREE.Quaternion(); // für ferngesteuerte Autos
		this.schild = null;
	}

	get fahrer() { return this.plaetze[0]; }
	set fahrer(id) { this.plaetze[0] = id || null; }

	stelle(x, y, z, richtung = 0) {
		this.pos.set(x, y, z); this.richtung = richtung; this.tempo = 0; this.nick = 0; this.wank = 0;
		this.zielPos = null; this.uebernimm(); this.gruppe.visible = true;
	}

	uebernimm() {
		this.gruppe.position.copy(this.pos);
		this.gruppe.rotation.set(-this.nick, this.richtung, this.wank);
	}

	// Fahrphysik für das Auto, das der eigene Spieler lenkt.
	// eingabe: { gas: -1..1, lenk: -1..1 (links positiv), bremse: bool }
	fahre(dt, eingabe, welt) {
		const m = this.modell;
		let a = 0;
		if (eingabe.gas > 0) a = this.tempo < -0.3 ? 16 : 7.5 * (1 - Math.max(0, this.tempo) / V_MAX);
		else if (eingabe.gas < 0) a = this.tempo > 0.3 ? -16 : (this.tempo > -V_RUECK ? -4.5 : 0);
		this.tempo += a * dt;
		// Rollwiderstand + Luftwiderstand, Handbremse
		const brems = (0.5 + 0.0009 * this.tempo * this.tempo + (eingabe.bremse ? 20 : 0) + (eingabe.gas === 0 ? 0.9 : 0)) * dt;
		this.tempo = Math.abs(this.tempo) <= brems ? 0 : this.tempo - Math.sign(this.tempo) * brems;

		// Lenkung: bei hohem Tempo weniger Einschlag
		const maxLenk = THREE.MathUtils.lerp(0.58, 0.07, Math.min(1, Math.abs(this.tempo) / 38));
		this.lenkung += (eingabe.lenk * maxLenk - this.lenkung) * Math.min(1, dt * 7);
		const neuRichtung = this.richtung + this.tempo * Math.tan(this.lenkung) / m.radstand * dt;
		const sin = Math.sin(neuRichtung), cos = Math.cos(neuRichtung);
		const nx = this.pos.x + sin * this.tempo * dt, nz = this.pos.z + cos * this.tempo * dt;

		// Boden unter den vier Rädern an der neuen Stelle abtasten
		const hoehe = (zLokal, xLokal) => welt.boden(nx + sin * zLokal + cos * xLokal, nz + cos * zLokal - sin * xLokal, this.pos.y, 60);
		const vl = hoehe(m.zVorn, SPUR), vr = hoehe(m.zVorn, -SPUR), hl = hoehe(m.zHinten, SPUR), hr = hoehe(m.zHinten, -SPUR);
		if (!vl || !vr || !hl || !hr) { this.tempo = 0; this.uebernimm(); return; } // Kachel fehlt: anhalten
		// Hindernis: in Fahrtrichtung steigt der Boden zu steil an (Hauswand, Baum, geparktes Auto)
		const voraus = this.tempo >= 0 ? Math.max(vl.y, vr.y) : Math.max(hl.y, hr.y);
		const stufe = voraus - this.pos.y;
		const nase = welt.boden(nx + sin * Math.sign(this.tempo || 1) * (m.laenge / 2 + 0.2), nz + cos * Math.sign(this.tempo || 1) * (m.laenge / 2 + 0.2), this.pos.y, 60);
		if (stufe > 0.7 || (nase && nase.y - this.pos.y > 1.1)) {
			this.tempo *= -0.18; this.uebernimm(); return;
		}
		// Hauswand oder Baum im Weg? (nur in der Welt mit Hausgrundrissen)
		if (welt.blockiert) {
			const halb = m.laenge / 2 - 0.55;
			for (const zl of [halb, 0, -halb]) if (welt.blockiert(nx + sin * zl, nz + cos * zl, 0.95)) { this.tempo *= -0.18; this.uebernimm(); return; }
		}
		this.richtung = neuRichtung; this.pos.x = nx; this.pos.z = nz;
		const zielY = (vl.y + vr.y + hl.y + hr.y) / 4;
		const zielNick = Math.atan2((vl.y + vr.y - hl.y - hr.y) / 2, m.radstand);
		const zielWank = Math.atan2((vl.y + hl.y - vr.y - hr.y) / 2, SPUR * 2);
		// Sanft nachführen, damit das unruhige Gelände das Auto nicht zittern lässt
		const k = Math.min(1, dt * 9);
		this.pos.y += (zielY - this.pos.y) * (zielY < this.pos.y ? Math.min(1, dt * 6) : k);
		this.nick += (THREE.MathUtils.clamp(zielNick, -0.5, 0.5) - this.nick) * Math.min(1, dt * 6);
		this.wank += (THREE.MathUtils.clamp(zielWank, -0.4, 0.4) - this.wank) * Math.min(1, dt * 6);
		this.uebernimm();
		this.dreheRaeder(dt);
	}

	// Für Autos, die jemand anderes fährt: weich zur gemeldeten Lage gleiten.
	folge(dt) {
		if (!this.zielPos) return;
		const k = Math.min(1, dt * 10);
		this.gruppe.position.lerp(this.zielPos, k);
		this.gruppe.quaternion.slerp(this.zielQuat, k);
		this.pos.copy(this.gruppe.position);
		this.dreheRaeder(dt);
	}

	dreheRaeder(dt) {
		for (const r of this.modell.raeder) r.rotation.x += this.tempo * dt / RAD_R;
		for (const l of this.modell.vorderraeder) l.rotation.y = this.lenkung;
	}

	// Lage als kurze Zahlenliste fürs Netz
	lage() {
		const p = this.gruppe.position, q = this.gruppe.quaternion;
		return { p: [r2(p.x), r2(p.y), r2(p.z)], q: [r4(q.x), r4(q.y), r4(q.z), r4(q.w)], s: r2(this.tempo), l: r2(this.lenkung), d: r4(this.richtung) };
	}

	// Für den Gastgeber: zuletzt gemeldete Lage eines fremd gefahrenen Autos unverändert weitergeben
	lageZiel() {
		if (!this.zielPos) return this.lage();
		const p = this.zielPos, q = this.zielQuat;
		return { p: [r2(p.x), r2(p.y), r2(p.z)], q: [r4(q.x), r4(q.y), r4(q.z), r4(q.w)], s: r2(this.tempo), l: r2(this.lenkung), d: r4(this.richtung) };
	}

	setzeLage(l, sofort = false) {
		if (!this.zielPos) this.zielPos = new THREE.Vector3();
		this.zielPos.set(l.p[0], l.p[1], l.p[2]); this.zielQuat.set(l.q[0], l.q[1], l.q[2], l.q[3]);
		this.tempo = l.s || 0; this.lenkung = l.l || 0; this.richtung = l.d || 0;
		if (sofort || !this.gruppe.visible) {
			this.gruppe.position.copy(this.zielPos); this.gruppe.quaternion.copy(this.zielQuat); this.pos.copy(this.zielPos);
			this.gruppe.visible = true;
		}
	}

	// Nach dem Fahren: Lage aus dem Modell zurück in die Fahrwerte übernehmen
	uebernimmAusModell() {
		this.pos.copy(this.gruppe.position);
		const e = new THREE.Euler().setFromQuaternion(this.gruppe.quaternion, 'YXZ');
		this.richtung = e.y; this.nick = -e.x; this.wank = e.z;
		this.gruppe.rotation.order = 'YXZ';
	}
}

const r2 = v => Math.round(v * 100) / 100;
const r4 = v => Math.round(v * 10000) / 10000;
