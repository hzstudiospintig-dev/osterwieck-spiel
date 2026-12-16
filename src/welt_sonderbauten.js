// Markante Bauten nach echten Vorbildern (Aral-Tankstelle, EDEKA-Neubau, Profi-Baumarkt …), die im amtlichen
// Gebäudemodell fehlen oder dort nur ein grauer Klotz sind. Die Beschreibung steht in daten/stadt/sonderbauten.json
// (Lage aus OpenStreetMap/LoD2/Luftbild, Gestalt aus Straßenfotos abgeleitet, Quellen: werkzeug/sonderbauten_quellen.md).
// Auch Schilder und Farbbänder an Märkten, die im Gebäudemodell stehen (Netto, Aldi, Rossmann, KiK, alter EDEKA), und ein Zaun.
// Dazu ein ganzer Hof (Hof Rimbeck): Häuser mit Satteldach, Hecken, Pflaster, Bäume und fest geparkte Autos.
// Alle Zeichen und Schilder sind hier selbst gemalt (einfache Flächen und Schrift), es werden keine Logo-Dateien
// und keine Fotos geladen. Je Bau entsteht ein Gitter (ein Zeichenaufruf), dazu höchstens eins für Bodenflächen
// und eins für den Lichtschein bei Nacht. Zusammenstöße laufen über welt.blockiert() (Einträge in welt.zellen).
// Nachts leuchten Schilder, Fensterbänder und die Unterseite des Tankdachs: Der Leuchtwert folgt den Laternen
// (tageszeit.js stellt deren Glühen, hier wird es nur abgelesen).
import * as THREE from 'three';
import { entzerreFlaechen } from './welt_entzerren.js'; // Z-Fighting: Flächen in derselben Ebene staffeln (Auftrag 11)

const GRAD = Math.PI / 180;

// Liegt (x, z) im Vieleck p = [x0, z0, x1, z1, …]?
function imVieleck(x, z, p) {
	let drin = false;
	for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
		const ax = p[i], az = p[i + 1], bx = p[j], bz = p[j + 1];
		if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) drin = !drin;
	}
	return drin;
}
// Umlaufsinn eines Vielecks (Vorzeichen der Fläche)
function flaeche(p) { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a / 2; }

// Datum des Spielers (Berliner Zeit) als [Monat, Tag]; Testschalter ?datum=24.12.2026 oder 2026-12-24 wie in tageszeit.js
function spielDatum() {
	const p = new URLSearchParams(location.search).get('datum') || '', e = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(p.trim()), d = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(p.trim());
	if (e) return [+e[2], +e[1]]; if (d) return [+d[2], +d[3]];
	const t = {}; for (const q of new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', month: 'numeric', day: 'numeric' }).formatToParts(new Date())) t[q.type] = +q.value;
	return [t.month, t.day];
}
// Liegt [Monat, Tag] zwischen von und bis (einschließlich)? Auch über den Jahreswechsel (von 1.12. bis 6.1.).
function imZeitraum(h, von, bis) {
	const w = x => x[0] * 100 + x[1], x = w(h), a = w(von), z = w(bis);
	return a <= z ? x >= a && x <= z : x >= a || x <= z;
}

// Sammelt Flächen: Ort, Richtung, Bildstelle, Farbe und Leuchtfarbe (rgb + Anteil des Schildbilds) je Ecke.
class Bauer {
	constructor() { this.pos = []; this.norm = []; this.uv = []; this.farbe = []; this.glut = []; this.idx = []; this.n = 0; this.c = new THREE.Color(); this.fl = []; }  // fl: Flächen (Anfangsecke, Eckenzahl, Normale) für entzerreFlaechen()
	// Viereck a-b-c-d (Ecken als [x, y, z]); die Richtung ergibt sich aus der Reihenfolge, „nach“ dreht sie bei Bedarf um.
	viereck(a, b, c, d, farbe, { glut = null, uv = null, nach = null } = {}) {
		const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
		let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
		let ecken = [a, b, c, d], bild = uv;
		if (nach && nx * nach[0] + ny * nach[1] + nz * nach[2] < 0) { ecken = [b, a, d, c]; if (uv) bild = [uv[1], uv[0], uv[3], uv[2]]; nx = -nx; ny = -ny; nz = -nz; }
		const f = this.c.set(farbe), g = glut || [0, 0, 0, 0], o = this.n;
		for (let i = 0; i < 4; i++) {
			this.pos.push(ecken[i][0], ecken[i][1], ecken[i][2]); this.norm.push(nx, ny, nz);
			this.uv.push(bild ? bild[i][0] : 0.004, bild ? bild[i][1] : 0.996); this.farbe.push(f.r, f.g, f.b); this.glut.push(g[0], g[1], g[2], g[3] || 0);
		}
		this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3); this.n += 4; this.fl.push({ o, k: 4, n: [nx, ny, nz] });
	}
	dreieck(a, b, c, farbe, glut = null, nach = null, uv = null) {
		const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
		let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
		let ecken = [a, b, c], bild = uv;
		if (nach && nx * nach[0] + ny * nach[1] + nz * nach[2] < 0) { ecken = [a, c, b]; if (uv) bild = [uv[0], uv[2], uv[1]]; nx = -nx; ny = -ny; nz = -nz; }
		const f = this.c.set(farbe), g = glut || [0, 0, 0, 0], o = this.n;
		for (let i = 0; i < 3; i++) { this.pos.push(...ecken[i]); this.norm.push(nx, ny, nz); this.uv.push(bild ? bild[i][0] : 0.004, bild ? bild[i][1] : 0.996); this.farbe.push(f.r, f.g, f.b); this.glut.push(g[0], g[1], g[2], g[3] || 0); }
		this.idx.push(o, o + 1, o + 2); this.n += 3; this.fl.push({ o, k: 3, n: [nx, ny, nz] });
	}
	gitter(stoff) {
		if (!this.n) return null;
		entzerreFlaechen(this.fl, this.pos); // Z-Fighting: Flächen in einer Ebene um 1,8 cm staffeln (welt_entzerren.js)
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
		g.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.farbe, 3));
		g.setAttribute('glut', new THREE.Float32BufferAttribute(this.glut, 4));
		g.setIndex(this.idx); g.computeBoundingSphere();
		return new THREE.Mesh(g, stoff);
	}
}

export class Sonderbauten {
	constructor(welt) { this.welt = welt; this.daten = null; this.leucht = { value: 0 }; this.jeKachel = new Map(); this.stellen = new Map(); }

	// Lädt die Beschreibung und malt alle Schilder auf ein gemeinsames Bild. Fehlt die Datei, bleibt die Welt wie sie ist.
	async lade() {
		try {
			const antwort = await fetch('daten/stadt/sonderbauten.json');
			if (!antwort.ok) return;
			this.daten = await antwort.json();
		} catch (e) { console.warn('Sonderbauten', e); return; }
		const d = this.daten, K = this.welt.K;
		this.aus = new Set(d.aus || []); this.anders = d.anders || {};
		const heute = spielDatum();
		for (const b of d.bauten || []) {
			if (b.saison && !imZeitraum(heute, b.saison.von, b.saison.bis)) continue; // z. B. Weihnachtsbaum nur 1. Dezember bis 6. Januar
			const k = Math.floor(b.x / K) + ',' + Math.floor(b.z / K);
			if (!this.jeKachel.has(k)) this.jeKachel.set(k, []);
			this.jeKachel.get(k).push(b);
		}
		this.baueStoffe();
	}

	baueStoffe() {
		// Schilderbild: links oben ein weißes Feld für alle einfarbigen Flächen, darunter die Schilder
		// Größe und Maßstab des Schilderbilds: 1024 × 2048 bei doppelter Auflösung; reicht das nicht (viele Märkte, Banken …), 2048 × 2048 und
		// bei Bedarf kleinerer Maßstab (15.12.2026, vorher „Schilderbild voll“)
		const passt = (B, BH, m) => { let px = 24, py = 0, zeile = 0; const g = new Set(); for (const b of this.daten.bauten || []) for (const t of b.teile) { if (t.art !== 'schild' || !t.bild) continue; const s = JSON.stringify(t.bild); if (g.has(s)) continue; g.add(s); const w = Math.round(t.bild.b * m), h = Math.round(t.bild.h * m); if (px + w + 8 > B) { px = 0; py += zeile + 8; zeile = 0; } if (py + h > BH) return false; px += w + 8; zeile = Math.max(zeile, h); } return true; };
		const wahl = [[1024, 2048, 2], [2048, 2048, 2], [2048, 2048, 1.5], [2048, 2048, 1.25], [2048, 2048, 1]].find(a => passt(...a)) || [2048, 2048, 1];
		const B = wahl[0], BH = wahl[1], MASS = wahl[2], c = document.createElement('canvas'); c.width = B; c.height = BH;
		const x = c.getContext('2d'); x.clearRect(0, 0, B, BH); x.fillStyle = '#fff'; x.fillRect(0, 0, 16, 16);
		let px = 24, py = 0, zeile = 0;
		for (const b of this.daten.bauten || []) for (const t of b.teile) {
			if (t.art !== 'schild' || !t.bild) continue;
			const s = JSON.stringify(t.bild);
			if (this.stellen.has(s)) continue;
			const w = Math.round(t.bild.b * MASS), h = Math.round(t.bild.h * MASS); // doppelte Auflösung, damit die Schrift von nah lesbar bleibt
			if (px + w + 8 > B) { px = 0; py += zeile + 8; zeile = 0; }
			if (py + h > BH) { console.warn('Sonderbauten: Schilderbild voll'); continue; }
			this.maleSchild(x, px, py, w, h, t.bild);
			this.stellen.set(s, [(px + 1) / B, 1 - (py + h - 1) / BH, (px + w - 1) / B, 1 - (py + 1) / BH]); // u0, v0 (unten), u1, v1 (oben)
			px += w + 8; zeile = Math.max(zeile, h);
		}
		const bild = new THREE.CanvasTexture(c); bild.colorSpace = THREE.SRGBColorSpace; bild.anisotropy = this.welt.renderer.capabilities.getMaxAnisotropy(); bild.userData.geteilt = true;
		const leucht = this.leucht;
		const stoff = new THREE.MeshStandardMaterial({ map: bild, vertexColors: true, roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide, alphaTest: 0.5 });
		stoff.userData.geteilt = true;
		// Leuchten bei Nacht: je Ecke eine Leuchtfarbe (rgb); a = 1: das Schildbild färbt das Licht, a = 2: Fläche ist
		// auch tags leicht aufgehellt (Unterseite des Tankdachs, die sonst nur das dunkle Bodenlicht abbekommt)
		stoff.onBeforeCompile = sh => {
			sh.uniforms.uLeucht = leucht;
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 glut;\nvarying vec4 vGlut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlut = glut;');
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLeucht;\nvarying vec4 vGlut;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
				#ifdef USE_MAP
				totalEmissiveRadiance += max(uLeucht, step(1.5, vGlut.a) * 0.22) * vGlut.rgb * mix(vec3(1.0), sampledDiffuseColor.rgb, vGlut.a * step(vGlut.a, 1.5));
				#endif`);
		};
		stoff.customProgramCacheKey = () => 'sonderbau';
		// Bodenflächen (Parkplatz, Linien): liegen knapp über dem Gelände
		const flach = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
		flach.userData.geteilt = true;
		// Lichtschein am Boden unter beleuchteten Dächern (nur nachts sichtbar, wird aufaddiert)
		const k = document.createElement('canvas'); k.width = k.height = 64;
		const y = k.getContext('2d'), g = y.createRadialGradient(32, 32, 0, 32, 32, 32);
		g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.75)'); g.addColorStop(0.8, 'rgba(255,255,255,0.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
		y.fillStyle = '#000'; y.fillRect(0, 0, 64, 64); y.fillStyle = g; y.fillRect(0, 0, 64, 64);
		const scheinBild = new THREE.CanvasTexture(k); scheinBild.colorSpace = THREE.SRGBColorSpace; scheinBild.userData.geteilt = true;
		const schein = new THREE.MeshBasicMaterial({ map: scheinBild, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7, fog: false, visible: false });
		schein.userData.geteilt = true;
		// Bodenflächen mit gemaltem Muster (Kopfsteinpflaster, Betonplatten mit Grasfugen): kleine Bilder, die sich wiederholen
		const muster = (male) => {
			const m = document.createElement('canvas'); m.width = m.height = 128; male(m.getContext('2d'));
			const b = new THREE.CanvasTexture(m); b.colorSpace = THREE.SRGBColorSpace; b.wrapS = b.wrapT = THREE.RepeatWrapping; b.anisotropy = 4; b.userData.geteilt = true;
			const st = new THREE.MeshStandardMaterial({ map: b, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
			st.userData.geteilt = true; return st;
		};
		const zufall = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
		const kopf = muster(x => { // Steine in versetzten Reihen, dunkle Fugen (Bild = 2 m)
			x.fillStyle = '#55554f'; x.fillRect(0, 0, 128, 128);
			for (let r = 0; r < 8; r++) for (let k = -1; k < 8; k++) {
				const h = 150 + Math.round(zufall(r * 8 + ((k + 8) % 8)) * 70);
				x.fillStyle = `rgb(${h},${h},${h - 6})`; x.beginPath(); x.roundRect(k * 16 + (r % 2) * 8 + 1.5, r * 16 + 1.5, 13, 13, 3.5); x.fill();
			}
		});
		const platten = muster(x => { // Betonplatten 2 × 1 m im Verband, Gras in den Fugen (Bild = 4 m)
			x.fillStyle = '#6e8250'; x.fillRect(0, 0, 128, 128);
			for (let r = 0; r < 4; r++) for (let k = -1; k < 2; k++) {
				const h = 196 + Math.round(zufall(r * 2 + ((k + 2) % 2) + 40) * 26);
				x.fillStyle = `rgb(${h},${h - 3},${h - 10})`; x.fillRect(k * 64 + (r % 2) * 32 + 1.5, r * 32 + 1.5, 61, 29);
			}
		});
		const hofplatten = muster(x => { // große Betonplatten 3 × 2 m im Verband, schmale dunkle Fugen, fleckig (Bild = 6 m)
			x.fillStyle = '#5c5b57'; x.fillRect(0, 0, 128, 128);
			for (let r = 0; r < 3; r++) for (let k = -1; k < 3; k++) {
				const h = 168 + Math.round(zufall(r * 3 + ((k + 3) % 3) + 70) * 30), z = k * 64 + (r % 2) * 32 + 1.2, y0 = r * 42.67 + 1.2;
				x.fillStyle = `rgb(${h},${h - 2},${h - 8})`; x.fillRect(z, y0, 61.6, 40.3);
				x.fillStyle = `rgba(110,100,86,${0.1 + zufall(r * 5 + k + 90) * 0.12})`; x.fillRect(z + 4, y0 + 6, 30 + zufall(k + r) * 20, 14);
			}
		});
		this.S = { stoff, flach, schein, kopf, platten, hofplatten };
		this.musterMass = { kopf: 2, platten: 4, hofplatten: 6 };
	}

	// Ein Schild malen: Grundfläche (Rechteck oder Raute), Streifen, Schriftzeilen, einfache Bildzeichen (Auto, Haus).
	maleSchild(x, px, py, w, h, b) {
		x.save(); x.translate(px, py);
		x.fillStyle = b.grund || '#fff';
		if (b.form === 'raute') { x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w, h / 2); x.lineTo(w / 2, h); x.lineTo(0, h / 2); x.closePath(); x.fill(); } else x.fillRect(0, 0, w, h);
		if (b.rahmen) { x.strokeStyle = b.rahmen; x.lineWidth = w * 0.035; x.strokeRect(w * 0.04, w * 0.04, w * 0.92, h - w * 0.08); }
		for (const s of b.streifen || []) { x.fillStyle = s.f; x.fillRect(0, s.y * h, w, s.h * h); }
		for (const r of b.felder || []) { x.fillStyle = r.f; x.fillRect(r.x * w, r.y * h, r.b * w, r.h * h); } // farbige Felder (Anteile der Schildgröße)
		for (const l of b.linien || []) { // Linienzüge, z. B. ein gezeichneter Buchstabe
			x.strokeStyle = l.f; x.lineWidth = (l.d || 0.05) * w; x.lineJoin = 'miter'; x.lineCap = 'butt'; x.beginPath();
			for (let i = 0; i < l.p.length; i += 2) i ? x.lineTo(l.p[i] * w, l.p[i + 1] * h) : x.moveTo(l.p[i] * w, l.p[i + 1] * h);
			x.stroke();
		}
		if (b.auto) { // einfaches Auto von vorn (Waschanlage)
			x.fillStyle = '#fff'; const m = w / 2, o = h * 0.2, r = w * 0.03;
			x.beginPath(); x.roundRect(m - w * 0.2, o, w * 0.4, h * 0.2, r); x.fill(); x.beginPath(); x.roundRect(m - w * 0.3, o + h * 0.16, w * 0.6, h * 0.22, r); x.fill();
			x.fillRect(m - w * 0.27, o + h * 0.36, w * 0.12, h * 0.07); x.fillRect(m + w * 0.15, o + h * 0.36, w * 0.12, h * 0.07);
			x.fillStyle = b.grund; x.fillRect(m - w * 0.16, o + h * 0.035, w * 0.32, h * 0.11); x.fillRect(m - w * 0.24, o + h * 0.23, w * 0.1, h * 0.05); x.fillRect(m + w * 0.14, o + h * 0.23, w * 0.1, h * 0.05);
		}
		if (b.haus) { // einfaches Haus mit Dach (Baumarkt)
			x.fillStyle = b.haus; const m = w * 0.17, o = h * 0.16, s = h * 0.5;
			x.beginPath(); x.moveTo(m, o); x.lineTo(m + s * 0.55, o + s * 0.45); x.lineTo(m + s * 0.4, o + s * 0.45); x.lineTo(m + s * 0.4, o + s); x.lineTo(m - s * 0.4, o + s); x.lineTo(m - s * 0.4, o + s * 0.45); x.lineTo(m - s * 0.55, o + s * 0.45); x.closePath(); x.fill();
			x.fillStyle = b.grund; x.fillRect(m - s * 0.13, o + s * 0.55, s * 0.26, s * 0.45);
		}
		x.textAlign = 'center'; x.textBaseline = 'middle';
		for (const z of b.zeilen || []) {
			x.font = `${z.schraeg ? 'italic ' : ''}bold ${Math.round(z.g * h)}px Arial, Helvetica, sans-serif`;
			const breit = Math.min(x.measureText(z.t).width, w * 0.9), mx = (z.x ?? 0.5) * w, my = z.y * h;
			if (z.feld) { x.fillStyle = z.feld; x.fillRect(w * 0.07, my - z.g * h * 0.68, w * 0.86, z.g * h * 1.36); }
			x.fillStyle = z.f; x.fillText(z.t, mx, my, w * 0.9);
			void breit;
		}
		x.restore();
	}

	// Vor dem Bau einer Kachel: ersetzte Häuser ausblenden, Hausfarben/-arten überschreiben und Bäume, Büsche und
	// geparkte Autos aus den Flächen der Sonderbauten nehmen (z. B. Baukran und Baufahrzeuge der EDEKA-Baustelle).
	bereinige(t, d) {
		if (!this.daten) return;
		if (d.haeuser && (this.aus.size || Object.keys(this.anders).length)) {
			d.haeuser = d.haeuser.filter(h => !this.aus.has(h.id));
			for (const h of d.haeuser) {
				const a = this.anders[h.id]; if (!a) continue;
				const { weg, ...felder } = a; Object.assign(h, felder);
				// weg = Grundriss-Vielecke (z. B. Kirchturm samt LoD2-Nadelhelm): Wände und Dachflächen, deren Mitte darin liegt,
				// werden nicht gebaut; der Rest des Hauses (Kirchenschiff) bleibt. Der Ersatz steht als Sonderbau in den Daten.
				if (weg) {
					const drin = (x, z) => weg.some(p => imVieleck(x, z, p));
					h.w = h.w.filter(w => !drin(w.o[0] + w.r[0] * w.b / 2 - w.n[0] * 0.05, w.o[1] + w.r[1] * w.b / 2 - w.n[1] * 0.05));
					h.d = h.d.filter(fl => { let x = 0, z = 0; const n = fl.p.length / 3; for (let i = 0; i < fl.p.length; i += 3) { x += fl.p[i] / n; z += fl.p[i + 2] / n; } return !drin(x, z); });
				}
			}
		}
		const K = this.welt.K, x0 = t.i * K, z0 = t.j * K, frei = [];
		for (const liste of this.jeKachel.values()) for (const b of liste) for (const p of b.frei || []) frei.push(p);
		const eigen = () => { // fest geparkte Autos und gesetzte Bäume der Sonderbauten dieser Kachel (einmal je Kachel)
			if (d.sonderDazu) return; d.sonderDazu = true;
			for (const b of this.jeKachel.get(t.i + ',' + t.j) || []) {
				for (const a of b.autos || []) (d.autos = d.autos || []).push(Math.round((a.x - x0) * 10), Math.round((a.z - z0) * 10), a.dreh, a.l, a.b, a.form || 0, parseInt(a.f.slice(1), 16));
				for (const a of b.baeume || []) (d.baeume = d.baeume || []).push(Math.round((a[0] - x0) * 10), Math.round((a[1] - z0) * 10), Math.round(a[2] * 10), Math.round(a[3] * 10), a[4] || 0);
			}
		};
		if (!frei.length) { eigen(); return; }
		const drin = (x, z) => frei.some(p => imVieleck(x, z, p));
		const siebe = (liste, breite, teiler) => {
			if (!liste || !liste.length || typeof liste[0] !== 'number') return liste;
			const neu = [];
			for (let n = 0; n < liste.length; n += breite) if (!drin(x0 + liste[n] / teiler, z0 + liste[n + 1] / teiler)) for (let k = 0; k < breite; k++) neu.push(liste[n + k]);
			return neu;
		};
		if (!d.sonderDazu) { d.autos = siebe(d.autos, 7, 10); d.baeume = siebe(d.baeume, 5, 10); d.buesche = siebe(d.buesche, 3, 10); }
		eigen();
	}

	// Beim Bau einer Kachel: alle Sonderbauten, deren Ankerpunkt in ihr liegt.
	baueKachel(t) {
		const liste = this.jeKachel.get(t.i + ',' + t.j);
		if (!liste && !this.offen?.length || !this.S) return;
		for (const b of liste || []) this.baue(t, b);
		// Bodenflächen, die auf noch nicht gebaute Nachbarkacheln reichen, warten auf deren Fahrbahnhöhen (16.12.2026)
		if (this.offen?.length) this.offen = this.offen.filter(o => {
			if (o.t.weg) return false;
			if (!this.flaecheBereit(o.teil)) return true;
			this.baue(o.t, { ...o.b, teile: [o.teil] }, true); return false;
		});
	}
	// Stehen alle Kacheln unter einer Bodenfläche (teil.p) schon mit Wegen (Untergrund-Raster fgY)? Sonst kennt welt.boden() dort die Fahrbahn nicht.
	flaecheBereit(teil) {
		const w = this.welt, K = w.K, p = teil.p; if (!w.kacheln) return true;
		let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
		for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
		for (let i = Math.floor(x0 / K); i <= Math.floor(x1 / K); i++) for (let j = Math.floor(z0 / K); j <= Math.floor(z1 / K); j++) {
			const k = w.kacheln.get((i + 512) * 1024 + (j + 512)); if (!k || !k.fgY) return false;
		}
		return true;
	}

	baue(t, b, nachgeholt = false) {
		const w = this.welt, fest = new Bauer(), flach = new Bauer(), schein = new Bauer(), gemustert = { kopf: new Bauer(), platten: new Bauer(), hofplatten: new Bauer() };
		const grund = b.g != null ? b.g - w.h0 : w.hoehe(b.x, b.z) + (b.hoch || 0);
		const fuss = (teil, x, z) => (teil.gel ? w.hoehe(x, z) : grund) + (teil.y || 0);
		const glut = (g, voll = 0) => g == null ? null : typeof g === 'number' ? [g, g, g, voll] : [g[0] * (g[3] ?? 1), g[1] * (g[3] ?? 1), g[2] * (g[3] ?? 1), 0];
		const sperre = (ring, oben) => {
			let box = [Infinity, Infinity, -Infinity, -Infinity];
			for (let i = 0; i < ring.length; i += 2) { box[0] = Math.min(box[0], ring[i]); box[1] = Math.min(box[1], ring[i + 1]); box[2] = Math.max(box[2], ring[i]); box[3] = Math.max(box[3], ring[i + 1]); }
			const eintrag = { f: [ring], box, oben, kachel: t.nr, sonderbau: b.name };
			for (let cx = Math.floor((box[0] - 2) / 20); cx <= Math.floor((box[2] + 2) / 20); cx++) for (let cz = Math.floor((box[1] - 2) / 20); cz <= Math.floor((box[3] + 2) / 20); cz++) {
				const k = cx + ',' + cz; if (!w.zellen.has(k)) w.zellen.set(k, []); w.zellen.get(k).push(eintrag); t.zellen.add(k);
			}
		};
		// Kasten: Mitte (x, z), Länge l längs der Drehrichtung, Breite b quer, Höhe h ab y
		const kasten = (x, z, y, l, br, h, dreh, farbe, g, gu) => {
			const a = dreh * GRAD, lx = Math.cos(a) * l / 2, lz = -Math.sin(a) * l / 2, qx = Math.sin(a) * br / 2, qz = Math.cos(a) * br / 2;
			const e = [[x - lx - qx, z - lz - qz], [x + lx - qx, z + lz - qz], [x + lx + qx, z + lz + qz], [x - lx + qx, z - lz + qz]];
			for (let i = 0; i < 4; i++) {
				const p = e[i], q = e[(i + 1) % 4], n = [(p[0] + q[0]) / 2 - x, 0, (p[1] + q[1]) / 2 - z];
				fest.viereck([p[0], y, p[1]], [q[0], y, q[1]], [q[0], y + h, q[1]], [p[0], y + h, p[1]], farbe, { glut: g, nach: n });
			}
			fest.viereck([e[0][0], y + h, e[0][1]], [e[1][0], y + h, e[1][1]], [e[2][0], y + h, e[2][1]], [e[3][0], y + h, e[3][1]], farbe, { glut: g, nach: [0, 1, 0] });
			fest.viereck([e[0][0], y, e[0][1]], [e[1][0], y, e[1][1]], [e[2][0], y, e[2][1]], [e[3][0], y, e[3][1]], farbe, { glut: gu || g, nach: [0, -1, 0] });
			return e.flat();
		};
		for (const teil of b.teile) {
			if (!nachgeholt && teil.art === 'platz' && !this.flaecheBereit(teil)) { (this.offen ||= []).push({ t, b, teil }); continue; }
			const f = teil.f || '#cccccc', g = glut(teil.g);
			if (teil.art === 'kasten') {
				// tag = 1: leuchtet auch tags leicht (Hallenlicht, Innenwände der Tuning-Halle; Farbe = Leuchtfarbe g bzw. gu), sonst nur nachts
				const gu = glut(teil.gu); if (teil.tag) { if (g) g[3] = 2; if (gu) gu[3] = 2; }
				const y = fuss(teil, teil.x, teil.z), ring = kasten(teil.x, teil.z, y, teil.l, teil.b, teil.h, teil.dreh || 0, f, g, gu);
				if (teil.block) sperre(ring, y + teil.h + 0.5);
			} else if (teil.art === 'block') { // unsichtbare Sperre (z. B. unter einer Tafel)
				const a = (teil.dreh || 0) * GRAD, lx = Math.cos(a) * teil.l / 2, lz = -Math.sin(a) * teil.l / 2, qx = Math.sin(a) * teil.b / 2, qz = Math.cos(a) * teil.b / 2, x = teil.x, z = teil.z;
				sperre([x - lx - qx, z - lz - qz, x + lx - qx, z + lz - qz, x + lx + qx, z + lz + qz, x - lx + qx, z - lz + qz], w.hoehe(x, z) + (teil.h || 2));
			} else if (teil.art === 'zyl') {
				// Säule (stehend) oder Tank (liegend, Achse in Drehrichtung „liegend“)
				const n = teil.seiten || 10, r = teil.r, y = fuss(teil, teil.x, teil.z), liegt = teil.liegend != null;
				const a = (teil.liegend || 0) * GRAD, lx = Math.cos(a), lz = -Math.sin(a), qx = Math.sin(a), qz = Math.cos(a);
				const punkt = (k, s) => { // k = Winkelschritt, s = 0/1 Anfang/Ende der Achse
					const rr = s && teil.ro != null ? teil.ro : r, wk = k / n * Math.PI * 2 + (teil.dreh || 0) * GRAD, c = Math.cos(wk) * rr, d = Math.sin(wk) * rr; // ro = Radius oben (Kegel)
					if (!liegt) return [teil.x + c, y + s * teil.h, teil.z + d];
					const u = (s - 0.5) * teil.h; return [teil.x + lx * u + qx * c, y + d, teil.z + lz * u + qz * c];
				};
				const mitte = s => liegt ? [teil.x + lx * (s - 0.5) * teil.h, y, teil.z + lz * (s - 0.5) * teil.h] : [teil.x, y + s * teil.h, teil.z];
				for (let k = 0; k < n; k++) {
					const p0 = punkt(k, 0), p1 = punkt(k + 1, 0), q0 = punkt(k, 1), q1 = punkt(k + 1, 1), m0 = mitte(0), m1 = mitte(1), m = mitte(0.5);
					const pm = [(p0[0] + q1[0]) / 2, (p0[1] + q1[1]) / 2, (p0[2] + q1[2]) / 2];
					fest.viereck(p0, p1, q1, q0, f, { glut: g, nach: [pm[0] - m[0], pm[1] - m[1], pm[2] - m[2]] });
					if (liegt || teil.deckel) { fest.dreieck(m0, p0, p1, f, g, [m0[0] - m[0], m0[1] - m[1], m0[2] - m[2]]); fest.dreieck(m1, q0, q1, f, g, [m1[0] - m[0], m1[1] - m[1], m1[2] - m[2]]); }
				}
				if (teil.block) { const ring = []; for (let k = 0; k < 6; k++) ring.push(teil.x + Math.cos(k / 6 * Math.PI * 2) * Math.max(r, 0.12), teil.z + Math.sin(k / 6 * Math.PI * 2) * Math.max(r, 0.12)); sperre(ring, y + teil.h + 0.5); }
			} else if (teil.art === 'haus') {
				// Haus mit Satteldach: Mitte (x, z), Länge l längs der Drehrichtung (= First), Breite b, Traufe tr und First fi (Höhen ab y).
				// fw = Wandfarben je Seite (v0/v1 = Giebelwand bei −l/2 / +l/2, s0/s1 = Längswand bei −b/2 / +b/2), fg = Giebeldreiecke [v0, v1],
				// fd = Dach, fo = Ortgang und Traufkante, ue/ug = Dachüberstand an Traufe/Giebel
				const a = (teil.dreh || 0) * GRAD, L = [Math.cos(a), -Math.sin(a)], Q = [Math.sin(a), Math.cos(a)], y0 = fuss(teil, teil.x, teil.z);
				const unten = y0 - (teil.tief ?? 0.8), tr = y0 + teil.tr, fi = y0 + teil.fi, hl = teil.l / 2, hb = teil.b / 2, fw = teil.fw || {};
				const P = (u, v, y) => [teil.x + L[0] * u + Q[0] * v, y, teil.z + L[1] * u + Q[1] * v];
				for (const s of [-1, 1]) {
					fest.viereck(P(-hl, s * hb, unten), P(hl, s * hb, unten), P(hl, s * hb, tr), P(-hl, s * hb, tr), fw[s < 0 ? 's0' : 's1'] || f, { nach: [Q[0] * s, 0, Q[1] * s] });
					const c = fw[s < 0 ? 'v0' : 'v1'] || f, cg = (teil.fg || [])[s < 0 ? 0 : 1] || c, n = [L[0] * s, 0, L[1] * s];
					fest.viereck(P(s * hl, -hb, unten), P(s * hl, hb, unten), P(s * hl, hb, tr), P(s * hl, -hb, tr), c, { nach: n });
					fest.dreieck(P(s * hl, -hb, tr), P(s * hl, hb, tr), P(s * hl, 0, fi), cg, null, n);
				}
				const ue = teil.ue ?? 0.35, ug = teil.ug ?? 0.25, st = (fi - tr) / hb, fd = teil.fd || '#a3492f', fo = teil.fo || '#5a5d60', dick = 0.16, hu = 0.03;
				for (const s of [-1, 1]) {
					const ty = tr - ue * st + hu, tv = s * (hb + ue), nach = [Q[0] * s * st, 1, Q[1] * s * st];
					fest.viereck(P(-hl - ug, tv, ty), P(hl + ug, tv, ty), P(hl + ug, 0, fi + hu), P(-hl - ug, 0, fi + hu), fd, { nach });
					fest.viereck(P(-hl - ug, tv, ty - dick), P(hl + ug, tv, ty - dick), P(hl + ug, 0, fi + hu - dick), P(-hl - ug, 0, fi + hu - dick), teil.fu || '#d9d4c8', { nach: [-nach[0], -1, -nach[2]] });
					fest.viereck(P(-hl - ug, tv, ty - dick), P(hl + ug, tv, ty - dick), P(hl + ug, tv, ty), P(-hl - ug, tv, ty), fo, { nach: [Q[0] * s, 0, Q[1] * s] }); // Traufkante
					for (const e of [-1, 1]) fest.viereck(P(e * (hl + ug), tv, ty - dick), P(e * (hl + ug), 0, fi + hu - dick), P(e * (hl + ug), 0, fi + hu), P(e * (hl + ug), tv, ty), fo, { nach: [L[0] * e, 0, L[1] * e] }); // Ortgang
				}
				if (teil.block) sperre([...P(-hl, -hb, 0), ...P(hl, -hb, 0), ...P(hl, hb, 0), ...P(-hl, hb, 0)].filter((_, i) => i % 3 !== 1), fi + 2);
			} else if (teil.art === 'viereck') {
				// freie Fläche aus vier Ecken [x, y, z] (y ab Bau-Grund), z. B. Solarfeld oder Dachfenster auf einer Dachfläche
				const e = teil.e.map(p => [p[0], grund + p[1], p[2]]);
				fest.viereck(e[0], e[1], e[2], e[3], f, { glut: g, nach: teil.nach || [0, 1, 0] });
			} else if (teil.art === 'kugel') {
				// Kugel oder Ei (Busch, Baumkrone, Schirm): Mitte in Höhe y über dem Boden, Radius r, Höhen-Radius ry
				const n = teil.seiten || 8, m = 5, r = teil.r, ry = teil.ry ?? r, yM = fuss(teil, teil.x, teil.z);
				const pk = (i, j) => { const wi = i / n * Math.PI * 2, wj = (j / m - 0.5) * Math.PI, c = Math.cos(wj) * r; return [teil.x + Math.cos(wi) * c, yM + Math.sin(wj) * ry, teil.z + Math.sin(wi) * c]; };
				for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
					const p0 = pk(i, j), p1 = pk(i + 1, j), p2 = pk(i + 1, j + 1), p3 = pk(i, j + 1), mi = pk(i + 0.5, j + 0.5), nach = [mi[0] - teil.x, (mi[1] - yM) * r / ry, mi[2] - teil.z];
					if (j === 0) fest.dreieck(p0, p2, p3, f, g, nach); else if (j === m - 1) fest.dreieck(p0, p1, p3, f, g, nach); else fest.viereck(p0, p1, p2, p3, f, { glut: g, nach });
				}
				if (teil.block) { const ring = []; for (let k = 0; k < 6; k++) ring.push(teil.x + Math.cos(k / 6 * Math.PI * 2) * r * 0.8, teil.z + Math.sin(k / 6 * Math.PI * 2) * r * 0.8); sperre(ring, yM + ry + 0.5); }
			} else if (teil.art === 'prisma') {
				// Grundriss p als Klotz von y bis y + h: Seiten f, Deckel fo, Unterseite fu (leuchtet mit gu)
				const p = teil.p, y = grund + (teil.y || 0), unten = y - (teil.tief || 0), oben = y + teil.h, n = p.length / 2;
				let mx = 0, mz = 0; for (let i = 0; i < p.length; i += 2) { mx += p[i] / n; mz += p[i + 1] / n; }
				const rechts = flaeche(p) > 0 ? 1 : -1;
				for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
					const dx = p[i] - p[j], dz = p[i + 1] - p[j + 1];
					fest.viereck([p[j], unten, p[j + 1]], [p[i], unten, p[i + 1]], [p[i], oben, p[i + 1]], [p[j], oben, p[j + 1]], f, { glut: g, nach: [dz * rechts, 0, -dx * rechts] });
				}
				const ecken = []; for (let i = 0; i < p.length; i += 2) ecken.push(new THREE.Vector2(p[i], p[i + 1]));
				const gu = glut(teil.gu); if (gu && teil.tag) gu[3] = 2;
				for (const d of THREE.ShapeUtils.triangulateShape(ecken, [])) {
					const e = d.map(k => ecken[k]);
					fest.dreieck([e[0].x, oben, e[0].y], [e[1].x, oben, e[1].y], [e[2].x, oben, e[2].y], teil.fo || f, null, [0, 1, 0]);
					if (teil.fu) fest.dreieck([e[0].x, y, e[0].y], [e[1].x, y, e[1].y], [e[2].x, y, e[2].y], teil.fu, gu, [0, -1, 0]);
				}
				if (teil.block) sperre(p, oben + 4);
			} else if (teil.art === 'band') {
				// senkrechter Streifen entlang einer Linie (vor einer Wand): ab > 0 = links der Laufrichtung, aussen = vom Grundriss weg
				const p = teil.p, y = grund + (teil.y || 0);
				let ab = teil.ab || 0;
				if (teil.aussen) ab = Math.abs(ab) * (flaeche(p.slice(0, -2)) > 0 ? 1 : -1);
				for (let i = 0; i < p.length - 2; i += 2) {
					const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l, vl = teil.aussen ? Math.abs(ab) : 0; // an Ecken leicht verlängern, damit keine Lücke klafft
					const ax = p[i] + nx * ab - dx / l * vl, az = p[i + 1] + nz * ab - dz / l * vl, bx = p[i + 2] + nx * ab + dx / l * vl, bz = p[i + 3] + nz * ab + dz / l * vl;
					fest.viereck([ax, y, az], [bx, y, bz], [bx, y + teil.h, bz], [ax, y + teil.h, az], f, { glut: g, nach: [nx * Math.sign(ab || 1), 0, nz * Math.sign(ab || 1)] });
				}
			} else if (teil.art === 'zaun') {
				// niedriger Stabzaun entlang einer Linie, dem Gelände folgend: Pfosten, zwei Holme, senkrechte Stäbe; jedes Stück sperrt
				// (masche = Maschenweite in m: Maschendraht statt Stäben; fp = Farbe der Pfosten; latte = Breite der Stäbe in m (Staketenzaun);
				// sockel = Farbe eines niedrigen Betonstreifens am Fuß; pfosten = Pfostenbreite in m)
				const p = teil.p, h = teil.h || 0.95, feld = teil.feld || 2.5, stab = teil.stab || 0.14, fp = teil.fp || f, la = (teil.latte || 0.024) / 2, pf = teil.pfosten || 0.07;
				for (let i = 0; i < p.length - 2; i += 2) {
					const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz) || 1, ex = dx / l, ez = dz / l, n = Math.max(1, Math.round(l / feld));
					const ort = s => { const x = p[i] + ex * s, z = p[i + 1] + ez * s; return [x, w.hoehe(x, z), z]; };
					const nach = [ez, 0, -ex], dreh = Math.atan2(-ez, ex) / GRAD;
					let hoch = -Infinity;
					for (let k = 0; k <= n; k++) { const a = ort(l * k / n); hoch = Math.max(hoch, a[1]); kasten(a[0], a[2], a[1], pf, pf, h + 0.06, dreh, fp, null, null); }
					for (let k = 0; k < n; k++) {
						const a = ort(l * k / n), b2 = ort(l * (k + 1) / n);
						if (teil.sockel) fest.viereck([a[0], a[1] - 0.05, a[2]], [b2[0], b2[1] - 0.05, b2[2]], [b2[0], b2[1] + 0.16, b2[2]], [a[0], a[1] + 0.16, a[2]], teil.sockel, { nach });
						for (const [u, d] of [[h - 0.06, 0.05], [0.1, 0.05]]) fest.viereck([a[0], a[1] + u, a[2]], [b2[0], b2[1] + u, b2[2]], [b2[0], b2[1] + u + d, b2[2]], [a[0], a[1] + u + d, a[2]], f, { nach });
						if (teil.masche) { // Maschendraht: schräge Drähte in beide Richtungen (Maschenweite teil.masche) statt senkrechter Stäbe
							const lf = l / n, u0 = 0.12, hh = h - 0.2, mw = teil.masche, dr = 0.008;
							const pu = (s, y) => [a[0] + (b2[0] - a[0]) * s / lf, a[1] + (b2[1] - a[1]) * s / lf + y, a[2] + (b2[2] - a[2]) * s / lf];
							for (const ri of [1, -1]) for (let c = -Math.ceil(hh / mw) * mw; c < lf; c += mw) {
								// Draht von (c, unten) nach (c + hh, oben), auf das Feld zugeschnitten; ri = −1 spiegelt längs
								const s0 = Math.max(c, 0), s1 = Math.min(c + hh, lf); if (s1 - s0 < 0.02) continue;
								const y0 = u0 + (s0 - c), y1 = u0 + (s1 - c), f0 = ri > 0 ? s0 : lf - s0, f1 = ri > 0 ? s1 : lf - s1;
								const p0 = pu(f0, y0), p1 = pu(f1, y1);
								fest.viereck([p0[0], p0[1] - dr, p0[2]], [p1[0], p1[1] - dr, p1[2]], [p1[0], p1[1] + dr, p1[2]], [p0[0], p0[1] + dr, p0[2]], f, { nach });
							}
							continue;
						}
						const m = Math.max(1, Math.round(l / n / stab));
						for (let j = 1; j < m; j++) {
							const t0 = j / m, x = a[0] + (b2[0] - a[0]) * t0, y = a[1] + (b2[1] - a[1]) * t0, z = a[2] + (b2[2] - a[2]) * t0;
							fest.viereck([x - ex * la, y + 0.1, z - ez * la], [x + ex * la, y + 0.1, z + ez * la], [x + ex * la, y + h - 0.02, z + ez * la], [x - ex * la, y + h - 0.02, z - ez * la], f, { nach });
						}
					}
					const qx = ez * 0.08, qz = -ex * 0.08;
					sperre([p[i] - qx, p[i + 1] - qz, p[i + 2] - qx, p[i + 3] - qz, p[i + 2] + qx, p[i + 3] + qz, p[i] + qx, p[i + 1] + qz], hoch + h + 0.3);
				}
			} else if (teil.art === 'schild') {
				// Schildfläche: Breite b längs der Drehrichtung, sichtbar von vorn (seite 1), hinten (-1) oder beiden (0)
				const st = this.stellen.get(JSON.stringify(teil.bild)); if (!st) continue;
				const a = (teil.dreh || 0) * GRAD, lx = Math.cos(a) * teil.b / 2, lz = -Math.sin(a) * teil.b / 2, qx = Math.sin(a), qz = Math.cos(a), y = fuss(teil, teil.x, teil.z);
				const gl = glut(teil.g ?? 1, 1), [u0, v0, u1, v1] = st, d = 0.025;
				for (const s of [1, -1]) {
					if (teil.seite && teil.seite !== s) continue;
					const ox = teil.x + qx * d * s, oz = teil.z + qz * d * s;
					// von vorn gesehen ist links = -längs (vorn), von hinten gesehen links = +längs
					const L = [ox - lx * s, oz - lz * s], R = [ox + lx * s, oz + lz * s];
					fest.viereck([L[0], y, L[1]], [R[0], y, R[1]], [R[0], y + teil.h, R[1]], [L[0], y + teil.h, L[1]], '#ffffff', { glut: gl, uv: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], nach: [qx * s, 0, qz * s] });
				}
			} else if (teil.art === 'platz') {
				// Bodenfläche, dem Gelände angeschmiegt: Vieleck in Dreiecke teilen, lange Kanten weiter halbieren
				const ecken = []; for (let i = 0; i < teil.p.length; i += 2) ecken.push(new THREE.Vector2(teil.p[i], teil.p[i + 1]));
				let dreiecke = THREE.ShapeUtils.triangulateShape(ecken, []).map(d => d.map(k => [ecken[k].x, ecken[k].y]));
				for (let runde = 0; runde < 12; runde++) {
					const neu = []; let geteilt = false;
					for (const d of dreiecke) {
						let lang = 0, wo = 0;
						for (let k = 0; k < 3; k++) { const l = Math.hypot(d[k][0] - d[(k + 1) % 3][0], d[k][1] - d[(k + 1) % 3][1]); if (l > lang) { lang = l; wo = k; } }
						if (lang <= 2) { neu.push(d); continue; } // 16.12.: 2 m statt 5 m, damit die Fläche der Straßenwölbung folgt
						const p = d[wo], q = d[(wo + 1) % 3], r = d[(wo + 2) % 3], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
						neu.push([p, m, r], [m, q, r]); geteilt = true;
					}
					dreiecke = neu; if (!geteilt) break;
				}
				const hoch = teil.y ?? 0.06, ziel = gemustert[teil.muster] || flach, mass = this.musterMass[teil.muster] || 1; // muster: kopf | platten
				const md = (teil.mdreh || 0) * GRAD, mc = Math.cos(md), ms = Math.sin(md); // Muster längs der Drehrichtung ausrichten
				// Höhe = sichtbare Oberfläche: auf Fahrbahn/Gehweg deren Höhe (welt.boden, Untergrund-Raster), sonst Gelände. Vorher nur Gelände:
				// auf geneigten Straßen tauchte die Fläche schräg durch das Pflaster (Ole 16.12., Steintorstraße Badersleben).
				const oben = (x, z) => Math.max(w.hoehe(x, z), w.boden ? w.boden(x, z).y : -Infinity);
				for (const d of dreiecke) ziel.dreieck(...d.map(p => [p[0], oben(p[0], p[1]) + hoch, p[1]]), f, null, [0, 1, 0], d.map(p => [(p[0] * mc - p[1] * ms) / mass, (p[0] * ms + p[1] * mc) / mass]));
			} else if (teil.art === 'parkreihe') {
				// Stellplatzlinien: n Plätze nebeneinander längs der Drehrichtung, Tiefe quer dazu (doppelt = beidseitig einer Mittellinie)
				const a = (teil.dreh || 0) * GRAD, lx = Math.cos(a), lz = -Math.sin(a), qx = Math.sin(a), qz = Math.cos(a), br = teil.breite || 2.6, tief = teil.tiefe || 5, st = 0.07;
				const strich = (x0, z0, x1, z1) => {
					const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = dz / l * st, nz = -dx / l * st, h = (x, z) => (w.boden ? w.boden(x, z).y : w.hoehe(x, z) - 0.08) + 0.025; // 16.12.: auf der sichtbaren Oberfläche (Fahrbahn bzw. Gelände 8 cm unter den Höhenwerten); vorher 18 cm darüber → schwebende Balken (Lubos)
					flach.viereck([x0 - nx, h(x0, z0), z0 - nz], [x0 + nx, h(x0, z0), z0 + nz], [x1 + nx, h(x1, z1), z1 + nz], [x1 - nx, h(x1, z1), z1 - nz], f, { nach: [0, 1, 0] });
				};
				const v0 = teil.doppelt ? -tief : 0;
				for (let k = 0; k <= teil.n; k++) { const x = teil.x + lx * br * k, z = teil.z + lz * br * k; strich(x + qx * v0, z + qz * v0, x + qx * tief, z + qz * tief); }
				for (let k = 0; k < teil.n; k++) { const x = teil.x + lx * br * k, z = teil.z + lz * br * k; if (teil.doppelt) strich(x, z, x + lx * br, z + lz * br); }
			} else if (teil.art === 'licht') {
				// Lichtschein am Boden (nachts): weiches Rechteck, dem Gelände grob angepasst
				const a = (teil.dreh || 0) * GRAD, lx = Math.cos(a) * teil.l / 2, lz = -Math.sin(a) * teil.l / 2, qx = Math.sin(a) * teil.b / 2, qz = Math.cos(a) * teil.b / 2, x = teil.x, z = teil.z, N = 4;
				const ort = (u, v) => { const px = x + lx * u + qx * v, pz = z + lz * u + qz * v; return [px, w.hoehe(px, pz) + 0.12, pz]; };
				for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
					const u0 = i / N * 2 - 1, u1 = (i + 1) / N * 2 - 1, v0 = j / N * 2 - 1, v1 = (j + 1) / N * 2 - 1;
					schein.viereck(ort(u0, v0), ort(u1, v0), ort(u1, v1), ort(u0, v1), f, { uv: [[i / N, j / N], [(i + 1) / N, j / N], [(i + 1) / N, (j + 1) / N], [i / N, (j + 1) / N]], nach: [0, 1, 0] });
				}
			}
		}
		const haus = fest.gitter(this.S.stoff);
		if (haus) { haus.castShadow = true; haus.receiveShadow = true; haus.name = 'sonderbau-' + b.name; t.gruppe.add(haus); }
		const boden = flach.gitter(this.S.flach);
		if (boden) { boden.receiveShadow = true; boden.name = 'sonderboden-' + b.name; t.gruppe.add(boden); }
		for (const art in gemustert) { const m = gemustert[art].gitter(this.S[art]); if (m) { m.receiveShadow = true; m.name = 'sonderboden-' + art + '-' + b.name; t.gruppe.add(m); } }
		const licht = schein.gitter(this.S.schein);
		if (licht) { licht.renderOrder = 2; licht.name = 'sonderlicht-' + b.name; t.gruppe.add(licht); }
	}

	// Einmal pro Bild: Leuchtwert von den Laternen ablesen (0 = Tag, 1 = Nacht)
	update() {
		if (!this.S) return;
		const an = THREE.MathUtils.clamp((this.welt.S?.laterne?.emissiveIntensity || 0) / 3.2, 0, 1);
		if (an === this.an) return;
		this.an = an; this.leucht.value = an * 1.5;
		this.S.schein.visible = an > 0; this.S.schein.opacity = 0.6 * an;
	}
}
