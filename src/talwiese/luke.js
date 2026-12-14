// HZ Untergrund: Hangar-Schacht und Bodenluke (14.12.2026, Wunsch Ole). Über dem Hangar (ausbau.js) führt ein 18 × 18 m großer
// Schacht senkrecht nach oben und endet in einer zweiteiligen Schiebeluke auf der Wiese nordwestlich des Teichs (rund 60 m von
// der Sitzecke, 25 m neben dem Feldweg, freie Fläche). Hubschrauber fliegen durch den offenen Schacht hinauf und hinunter.
// - Die Luke öffnet von selbst, wenn ein besetzter Hubschrauber mit laufendem Rotor über ihr schwebt oder im Hangar steht, und
//   schließt wieder, wenn der Schacht frei ist. Von Hand: Pult im Hangar und Säule oben am Lukenrand (E), Feld tw.lk im Netz.
// - Sie öffnet nicht, solange jemand auf ihr steht; offen sperrt eine Lichtschranke den Rand (niemand fällt hinein).
// - Welt: das Gelände wird im Bereich der Anlage ausgeschnitten (Dreiecke der Bodenkachel) und durch eine eigene Fläche mit
//   demselben Luftbild ersetzt (Betonkragen, Böschung). Boden, Decke, Wände und Sicht regelt diese Klasse (über talwiese.js).
// - Der Gastgeber stellt auf den zwei Stellplätzen im Hangar Hubschrauber bereit, sobald jemand in der Nähe ist (api.hangar).
import * as THREE from 'three';
import { Sammler, L, rgb } from './halle.js';
import { HANGAR, LUKE } from './ausbau.js';
import { dreheY } from './talwiese.js';
import { nachAbstand } from './ton.js';

const V3 = THREE.Vector3, HALLE_Y = -41, PI = Math.PI;
const HALB = LUKE.halb, KRAGEN = 1.6, HANG = 3.2, DECK = 3.8, KR = HALB + KRAGEN, HA = KR + HANG, RAND = HA + DECK; // Zonen ab Schachtmitte (Kästchenabstand)
const SPIEL = 3.6;        // so weit darf die Mitte eines Hubschraubers im Schacht von der Achse abweichen (Rotor 5,1 m, Schacht halb 9 m)
const TUER_TIEF = 0.3;    // die Lukenflügel liegen etwas tiefer als der Betonkragen
const ZAUN_HOCH = 2.4;    // Lichtschranke am Rand der offenen Luke (höher als die Kletterhöhe)
const DAUER = 5;          // Sekunden zum Öffnen
const SCHACHT_AB = HALLE_Y + HANGAR.h - 2.9; // ab dieser Höhe (Fahrzeug-Unterkante) steckt ein Hubschrauber im Schacht
const WAND = { wand: true, oben: 1e9 };

function lukenBild() { // Oberseite beider Flügel als ein Bild (links/rechts je eine Hälfte)
	const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
	g.fillStyle = '#2b2e31'; g.fillRect(0, 0, 512, 512);
	for (let i = 0; i < 2400; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},0.05)`; g.fillRect(Math.random() * 512, Math.random() * 512, 3, 3); }
	g.strokeStyle = '#1b1d1f'; g.lineWidth = 3; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * 85.3); g.lineTo(512, i * 85.3); g.stroke(); }
	g.strokeStyle = '#e0b020'; g.lineWidth = 14; g.beginPath(); g.arc(256, 256, 170, 0, 7); g.stroke();
	g.fillStyle = '#e8e6e0'; g.fillRect(186, 160, 32, 192); g.fillRect(294, 160, 32, 192); g.fillRect(186, 240, 140, 32);
	// Warnstreifen an der Fuge in der Mitte und am Rand
	for (let y = -20; y < 532; y += 28) { g.fillStyle = '#e0b020'; g.beginPath(); g.moveTo(244, y); g.lineTo(268, y + 14); g.lineTo(268, y + 28); g.lineTo(244, y + 14); g.fill(); }
	g.fillStyle = '#0c0c0d'; g.fillRect(254, 0, 4, 512);
	g.strokeStyle = '#e0b020'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 500);
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class Luke {
	constructor(T) {
		this.T = T; const U = this.U = T.unterwelt;
		this.offen = 0; this.ziel = 0; this.maschine = 0; this.Y = null; this.bereit = false;
		this.wunschBis = 0;          // von Hand: bis zu diesem Zeitpunkt (performance.now) offen halten
		this.gesperrtTipp = 0; this.pruefZeit = 0; this.bereitgestellt = [];
		const m = U.inWelt(LUKE.x, 0, LUKE.z); this.cx = m.x; this.cz = m.z;
		this.cos = Math.cos(U.theta); this.sin = Math.sin(U.theta);
		// Säule oben am Lukenrand (Schacht-Koordinaten) zum Öffnen von Hand
		this.saeule = { sx: HALB + 0.8, sz: -5 };
		this.aussenY = null;
	}
	// Welt → Schacht-Koordinaten (Mitte der Luke = 0/0, Achsen wie die Halle)
	lok(x, z) { const dx = x - this.cx, dz = z - this.cz; return [dx * this.cos - dz * this.sin, dx * this.sin + dz * this.cos]; }
	welt(sx, sz, y = 0) { const [x, z] = dreheY(this.U.theta, sx, sz); return new V3(this.cx + x, y, this.cz + z); }
	nah(x, z) { const dx = x - this.cx, dz = z - this.cz; return dx * dx + dz * dz < RAND * RAND * 2.1; }
	get YD() { return this.Y - TUER_TIEF; } // Oberseite der geschlossenen Flügel

	// ---------- Bau (sobald das Gelände dort geladen ist) ----------
	kacheln() { // alle Bodenkacheln, die die Anlage berührt
		const w = this.T.api.welt, K = w.K || 250, aus = new Map();
		for (const a of [-RAND, 0, RAND]) for (const b of [-RAND, 0, RAND]) { const p = this.welt(a, b), i = Math.floor(p.x / K), j = Math.floor(p.z / K), nr = (i + 512) * 1024 + (j + 512); aus.set(nr, w.kacheln?.get(nr)); }
		return aus;
	}
	versucheBau() {
		const ka = this.kacheln(); for (const t of ka.values()) if (!t || t.zustand !== 'da' || !t.boden) return;
		const w = this.T.api.welt, hoch = (sx, sz) => { const p = this.welt(sx, sz); return w.hoehe(p.x, p.z); };
		// Höhe der Anlage: Mitte zwischen tiefstem und höchstem Gelände unter dem Betonkragen
		let lo = Infinity, hi = -Infinity; for (let a = -KR; a <= KR; a += KR / 3) for (let b = -KR; b <= KR; b += KR / 3) { const h = hoch(a, b); lo = Math.min(lo, h); hi = Math.max(hi, h); }
		this.Y = Math.round(((lo + hi) / 2 + 0.25) * 100) / 100;
		let tief = Infinity; for (let a = -RAND; a <= RAND; a += RAND / 4) for (let b = -RAND; b <= RAND; b += RAND / 4) tief = Math.min(tief, hoch(a, b));
		this.senk = Math.max(0.7, this.Y - tief + 0.5); // so tief sinken die Flügel, bevor sie zur Seite gleiten (unter das tiefste Gelände ringsum)
		this.baueOben(ka); this.baueSchacht(); this.bereit = true;
	}
	// Höhe der eigenen Geländefläche an einem Punkt außerhalb des Schachts (Schacht-Koordinaten)
	flaeche(sx, sz, gel) {
		const d = Math.max(Math.abs(sx), Math.abs(sz));
		if (d <= KR) return this.Y;
		if (d >= HA) return gel;
		const t = (d - KR) / HANG, k = t * t * (3 - 2 * t); return this.Y + (gel - this.Y) * k;
	}
	baueOben(ka) {
		const T = this.T, w = T.api.welt, K = w.K || 250, Y = this.Y;
		const g = this.oben = new THREE.Group(); g.name = 'luke'; g.position.set(this.cx, 0, this.cz); g.rotation.y = this.U.theta; T.gruppe.add(g);
		// 1) Geländefläche mit dem Luftbild der Kachel (je Kachel ein Gitter): Deckstreifen folgt dem Gelände, Böschung, bis zum Kragen
		const c = [-RAND, -16.3, -15, -HA, -12.7, -11.6, -KR, -7.1, -3.5, 0, 3.5, 7.1, KR, 11.6, 12.7, HA, 15, 16.3, RAND], n = c.length;
		const jeKachel = new Map();
		for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
			if (i >= 6 && i < 12 && j >= 6 && j < 12) continue; // innerhalb des Kragens
			const m = this.welt((c[i] + c[i + 1]) / 2, (c[j] + c[j + 1]) / 2), ti = Math.floor(m.x / K), tj = Math.floor(m.z / K), nr = (ti + 512) * 1024 + (tj + 512);
			if (!jeKachel.has(nr)) jeKachel.set(nr, { ti, tj, pos: [], uv: [], idx: [] });
			const e = jeKachel.get(nr), basis = e.pos.length / 3;
			for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) {
				const p = this.welt(c[a], c[b]), gel = w.hoehe(p.x, p.z), d = Math.max(Math.abs(c[a]), Math.abs(c[b]));
				e.pos.push(c[a], this.flaeche(c[a], c[b], gel) + (d > KR ? 0.07 : 0), c[b]);
				e.uv.push((p.x - ti * K) / K, 1 - (p.z - tj * K) / K);
			}
			e.idx.push(basis, basis + 2, basis + 1, basis, basis + 3, basis + 2);
		}
		this.flaechen = [];
		for (const [nr, e] of jeKachel) {
			const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(e.pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(e.uv, 2)); geo.setIndex(e.idx); geo.computeVertexNormals();
			const me = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x747a55, roughness: 1, side: THREE.DoubleSide })); me.receiveShadow = true; g.add(me);
			this.flaechen.push({ nr, me });
		}
		// 2) Betonkragen um die Öffnung, Innenkante bis unter die Flügel, gelbe Kante, Randlampen
		const stoffe = { beton: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), leucht: new THREE.MeshBasicMaterial({ vertexColors: true }), blink: new THREE.MeshBasicMaterial({ vertexColors: true }) };
		this.blink = stoffe.blink;
		const s = new Sammler(), B = 0x74786a; // verwitterter Beton mit Grünstich (fügt sich in die Wiese ein)
		for (const [x0, z0, x1, z1] of [[-KR, -KR, KR, -HALB], [-KR, HALB, KR, KR], [-KR, -HALB, -HALB, HALB], [HALB, -HALB, KR, HALB]]) s.q('beton', B, x0, Y - 0.9, z0, x1, Y, z1);
		for (const [x0, z0, x1, z1] of [[-HALB - 0.16, -HALB - 0.16, HALB + 0.16, -HALB - 0.04], [-HALB - 0.16, HALB + 0.04, HALB + 0.16, HALB + 0.16], [-HALB - 0.16, -HALB, -HALB - 0.04, HALB], [HALB + 0.04, -HALB, HALB + 0.16, HALB]]) s.q('beton', 0xe0b020, x0, Y + 0.002, z0, x1, Y + 0.012, z1);
		for (const a of [-1, 1]) for (const b of [-1, 1]) { s.zyl('beton', 0x2b2e31, a * (HALB + 0.8), Y + 0.14, b * (HALB + 0.8), 0.1, 0.13, 0.28, 10); s.kugel('blink', L(0xff5a30, 2.2), a * (HALB + 0.8), Y + 0.3, b * (HALB + 0.8), 0.09, 1, 1, 1, 8); }
		// Säule zum Öffnen von Hand
		const q = this.saeule; s.box('beton', 0x1a1b1d, q.sx, Y + 0.55, q.sz, 0.3, 1.1, 0.3); s.box('leucht', L(0xffd9b0, 2.2), q.sx, Y + 1.12, q.sz, 0.24, 0.03, 0.24);
		// Grasrand (Nachbesserung 14.12.): der äußere Kragen ist überwachsen – grüne, unregelmäßige Erdkante und Grasbüschel ringsum,
		// innen bleibt ein schmaler Betonstreifen mit gelber Kante sichtbar (die Luke bleibt gut zu erkennen)
		let zz = 11; const zf = () => (zz = (zz * 16807) % 2147483647) / 2147483647;
		for (let i = 0; i < 44; i++) { const k = i % 4, t = (Math.floor(i / 4) + zf()) / 11 * 2 - 1, a = t * KR, b = KR - 0.35 - zf() * 0.5, br = 1.6 + zf() * 1.8, tf = 0.5 + zf() * 0.45;
			const [x, z, bx, bz] = k === 0 ? [a, -b, br, tf] : k === 1 ? [a, b, br, tf] : k === 2 ? [-b, a, tf, br] : [b, a, tf, br];
			s.box('beton', [0x47552f, 0x52602f, 0x3f4d2c][i % 3], x, Y + 0.012 + (i % 5) * 0.002, z, bx, 0.03, bz, 0, zf() * 0.5 - 0.25, 0); }
		s.baue(g, stoffe);
		{ const n = this.T.api.welt.letzteStufe?.name === 'minimal' ? 110 : 320, bu = new THREE.InstancedMesh(new THREE.ConeGeometry(0.045, 0.3, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
			for (let i = 0; i < n; i++) { const t = zf() * 2 - 1, d = KR - 0.9 + zf() * 2.6, k = i % 4, sx = k < 2 ? t * (KR + 1.4) : (k === 2 ? -d : d), sz = k < 2 ? (k ? d : -d) : t * (KR + 1.4), p = this.welt(sx, sz), dd = Math.max(Math.abs(sx), Math.abs(sz));
				const y = this.flaeche(sx, sz, w.hoehe(p.x, p.z)) + (dd > KR ? 0.07 : 0), gr = 0.5 + zf() * 0.7;
				m.compose(new V3(sx, y + 0.2 * gr, sz), q.setFromEuler(e.set((zf() - 0.5) * 0.5, zf() * 6.3, (zf() - 0.5) * 0.5)), new V3(gr * (1 + zf()), gr, gr * (1 + zf()))); bu.setMatrixAt(i, m); bu.setColorAt(i, c.setHSL(0.23 + zf() * 0.06, 0.35 + zf() * 0.15, 0.1 + zf() * 0.08)); }
			bu.receiveShadow = true; g.add(bu); }
		// 3) Lukenflügel: zwei Stahlplatten, die unter den Kragen gleiten; Oberseite mit Landekreis
		const bild = lukenBild(), stahl = new THREE.MeshStandardMaterial({ color: 0x24272a, roughness: 0.6, metalness: 0.4 }), deck = new THREE.MeshStandardMaterial({ map: bild, roughness: 0.75, metalness: 0.2 });
		this.fluegel = [-1, 1].map(seite => {
			const f = new THREE.Group(), platte = new THREE.Mesh(new THREE.BoxGeometry(HALB, 0.28, HALB * 2), stahl); platte.position.y = -0.14; f.add(platte);
			const og = new THREE.PlaneGeometry(HALB, HALB * 2).rotateX(-PI / 2), uv = og.attributes.uv; // Bildhälfte: links u 0…0,5, rechts 0,5…1
			for (let i = 0; i < uv.count; i++) uv.setX(i, seite < 0 ? uv.getX(i) * 0.5 : 0.5 + uv.getX(i) * 0.5);
			const ob = new THREE.Mesh(og, deck); ob.position.y = 0.004; ob.receiveShadow = true; f.add(ob);
			for (const z of [-HALB + 1.5, 0, HALB - 1.5]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(HALB, 0.3, 0.4), stahl); tr.position.set(0, -0.42, z); f.add(tr); } // Träger an der Unterseite
			f.position.set(seite * HALB / 2, Y - TUER_TIEF, 0); f.userData.seite = seite; g.add(f); return f;
		});
		// 4) Lichtschranke am Rand (nur sichtbar, solange die Luke nicht ganz zu ist)
		const zg = new THREE.Group(), zm = new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
		for (const [x, z, r] of [[0, -HALB - 0.05, 0], [0, HALB + 0.05, 0], [-HALB - 0.05, 0, PI / 2], [HALB + 0.05, 0, PI / 2]]) {
			const p = new THREE.Mesh(new THREE.PlaneGeometry(HALB * 2 + 0.1, ZAUN_HOCH), zm); p.position.set(x, Y + ZAUN_HOCH / 2, z); p.rotation.y = r; zg.add(p);
			for (const h of [0.5, 1.2, 1.9]) { const l = new THREE.Mesh(new THREE.BoxGeometry(HALB * 2 + 0.1, 0.025, 0.025), new THREE.MeshBasicMaterial({ color: 0xff4030 })); l.position.set(x, Y + h, z); l.rotation.y = r; zg.add(l); }
		}
		zg.visible = false; g.add(zg); this.zaun = zg;
	}
	// Schachtwände im Hallen-Gitter (von der Hangardecke bis unter die Flügel): Beton, Lichtlinien, Ringträger, Tiefenmarken
	baueSchacht() {
		const U = this.U, H = U.halle, s = new Sammler(), g = new THREE.Group(); g.name = 'halle_schacht';
		const x0 = LUKE.x - HALB, x1 = LUKE.x + HALB, z0 = LUKE.z - HALB, z1 = LUKE.z + HALB, y0 = HANGAR.h, y1 = this.Y - HALLE_Y - 0.5, W = 0x9a9da1;
		s.wandX('wand', W, x0, z0, z1, y0, y1, 1); s.wandX('wand', W, x1, z0, z1, y0, y1, -1); s.wandZ('wand', W, z0, x0, x1, y0, y1, 1); s.wandZ('wand', W, z1, x0, x1, y0, y1, -1);
		for (const [x, z] of [[x0 + 0.06, z0 + 0.06], [x1 - 0.06, z0 + 0.06], [x0 + 0.06, z1 - 0.06], [x1 - 0.06, z1 - 0.06]]) s.box('leucht', L(0xfff6ea, 2.2), x, (y0 + y1) / 2, z, 0.1, y1 - y0, 0.1);
		for (let y = y0 + 6; y < y1 - 2; y += 8) {
			s.q('metall', 0x1a1b1d, x0, y - 0.2, z0, x1, y + 0.2, z0 + 0.3); s.q('metall', 0x1a1b1d, x0, y - 0.2, z1 - 0.3, x1, y + 0.2, z1); s.q('metall', 0x1a1b1d, x0, y - 0.2, z0, x0 + 0.3, y + 0.2, z1); s.q('metall', 0x1a1b1d, x1 - 0.3, y - 0.2, z0, x1, y + 0.2, z1);
			s.box('blinkC', L(0xffd9b0, 2.4), LUKE.x, y, z0 + 0.32, 3, 0.08, 0.02); s.box('blinkC', L(0xffd9b0, 2.4), LUKE.x, y, z1 - 0.32, 3, 0.08, 0.02);
			s.tafel('schild2', H.stoffe.atlas2.feld('− ' + Math.round(y1 - y) + ' m', 48), L(0xffffff, 1.4), [x0 + 0.33, y + 0.9, LUKE.z], [0, 0, -1], [0, 1, 0], 0.6);
		}
		s.baue(g, H.stoffe); g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
		H.stoffe.atlas2.tex.needsUpdate = true; // neue Schrift (Tiefenmarken) ins Bild übernehmen
		H.gruppe.add(g); this.schacht = g;
	}
	// Dreiecke der Bodenkachel im Bereich der Anlage wegnehmen (nach jedem Neuaufbau des Kachelbodens erneut)
	schneide() {
		for (const t of this.kacheln().values()) {
			const geo = t?.boden?.geometry; if (!geo || geo === t.lukeGeo || !geo.index) continue;
			t.lukeGeo = geo;
			const p = geo.attributes.position.array, ix = geo.index.array, R = RAND - 0.02; let da = false;
			const drin = k => { const [sx, sz] = this.lok(p[k * 3], p[k * 3 + 2]); return Math.abs(sx) < R && Math.abs(sz) < R; };
			for (let k = 0; k < ix.length; k += 3) if (ix[k] !== ix[k + 1] && drin(ix[k]) && drin(ix[k + 1]) && drin(ix[k + 2])) { ix[k + 1] = ix[k + 2] = ix[k]; da = true; }
			if (da) geo.index.needsUpdate = true;
		}
		// Luftbild der Kachel auf die eigene Fläche legen (kommt etwas später als die Kachel selbst)
		const w = this.T.api.welt;
		for (const f of this.flaechen) { const bild = w.kacheln?.get(f.nr)?.boden?.material?.map; if (bild && f.me.material.map !== bild) { f.me.material.map = bild; f.me.material.color.set(0xffffff); f.me.material.needsUpdate = true; } }
	}

	// ---------- Boden, Decke, Wände, Sicht (über talwiese.js in die Welt eingehängt) ----------
	// undefined = nicht zuständig
	boden(x, z, y) {
		if (!this.bereit || !this.nah(x, z)) return undefined;
		const [sx, sz] = this.lok(x, z), d = Math.max(Math.abs(sx), Math.abs(sz));
		if (d >= RAND) return undefined;
		const oben = y === undefined || y === 0 || y > this.Y - 1.2; // y = 0 heißt bei vielen Aufrufern „von oben“ (zurück zum Start, Landeplatz)
		if (d < HALB) {
			if (!oben) return { y: HALLE_Y, b: 1 };                          // im Schacht: Hangarboden
			if (this.offen >= 0.98 && d < SPIEL) return { y: HALLE_Y, b: 1 }; // offene Luke: hindurch
			return { y: this.YD, b: 1 };                                    // geschlossene Flügel tragen
		}
		if (!oben && y < this.Y - 6) return undefined;                      // tief im Schacht/Hangar: der Fels ringsum ist Sache der Halle
		return { y: this.flaeche(sx, sz, this.T.api.welt.hoehe(x, z)), b: d < KR ? 1 : 7 };
	}
	// Decke über einem Fluggerät an (x, z) in Höhe y (Welt); undefined = keine
	decke(x, z, y) {
		if (y === undefined) return undefined;
		if (this.bereit && y < this.Y - 0.5 && this.nah(x, z)) { // unter der Luke: die Flügel sind die Decke, bis sie ganz offen sind
			const [sx, sz] = this.lok(x, z); if (Math.max(Math.abs(sx), Math.abs(sz)) < SPIEL) return this.offen >= 0.98 ? undefined : this.YD - 0.75;
		}
		if (y > -1.5 || !this.U.nah(x, z)) return undefined;
		const [lx, lz] = this.U.lokal(x, z);
		let h = -1; for (const r of this.U.halle.raeume) if (lx >= r[0] && lx <= r[2] && lz >= r[1] && lz <= r[3]) h = Math.max(h, r[4]);
		return h < 0 ? undefined : HALLE_Y + h;
	}
	// Hindernis für jemanden in Höhe y? undefined = nicht zuständig
	blockiert(x, z, r, y) {
		if (!this.bereit || !this.nah(x, z)) return undefined;
		const [sx, sz] = this.lok(x, z), d = Math.max(Math.abs(sx), Math.abs(sz));
		if (y > SCHACHT_AB && y < this.Y - 1.2 && d < HALB + 1.5) return d > SPIEL ? WAND : null; // im Schacht: Wände (die Mitte des Hubschraubers bleibt nahe der Achse)
		if (this.offen > 0.02 && y > this.Y - 1.4 && y < this.Y + 1.7 && d > HALB - 0.45 && d < HALB + 0.5) return this.schranke || (this.schranke = { mauer: [0, 0, 0, 0, this.Y + ZAUN_HOCH], oben: this.Y + ZAUN_HOCH, luke: true });
		return undefined;
	}
	// Kamera-Punkt im Schacht frei? undefined = nicht zuständig
	sicht(x, y, z) {
		if (!this.bereit || y > this.Y + 0.6 || y < HALLE_Y + HANGAR.h - 0.6 || !this.nah(x, z)) return undefined;
		const [sx, sz] = this.lok(x, z), d = Math.max(Math.abs(sx), Math.abs(sz));
		if (d < HALB - 0.35) return y < this.YD - 0.4 ? false : undefined;     // im Schacht frei
		if (d >= RAND) return undefined;
		return y < this.flaeche(sx, sz, this.T.api.welt.hoehe(x, z)) - 0.2 ? true : undefined; // Fels und Erde neben dem Schacht
	}
	imSchacht(p) { if (!this.bereit || p.y > this.Y - 0.6 || p.y < HALLE_Y + HANGAR.h - 1 || !this.nah(p.x, p.z)) return false; const [sx, sz] = this.lok(p.x, p.z); return Math.abs(sx) < HALB && Math.abs(sz) < HALB; }
	// Soll die Halle gezeichnet werden, obwohl die Kamera über Tage ist? (Blick durch die offene Luke)
	zeigtHalle(kam) { return this.bereit && this.offen > 0.02 && kam.y > -3 && Math.hypot(kam.x - this.cx, kam.z - this.cz) < 140; }

	// ---------- Steuerung der Luke ----------
	// Fluggeräte, die die Luke brauchen bzw. im Schacht stecken; wer oder was auf den Flügeln steht
	lage() {
		const a = this.T.api, Y = this.Y, U = this.U; let wunsch = false, imSchacht = false, belegt = false;
		for (const f of a.autos || []) {
			if (!f.gruppe?.visible) continue;
			const p = f.gruppe.position, [sx, sz] = this.lok(p.x, p.z), d = Math.max(Math.abs(sx), Math.abs(sz));
			if (f.istHeli && !f.istFlugzeug && f.plaetze?.[0] && f.rotor > 0.5) {
				if (p.y > Y - 1.5 && p.y < Y + 45 && Math.hypot(sx, sz) < 14 && !f.amBoden) wunsch = true;           // schwebt über der Luke (oder taucht gerade ein)
				if (p.y <= Y - 1.5 && p.y > HALLE_Y - 1) { const [lx, lz] = U.lokal(p.x, p.z); if (lx > HANGAR.x0 && lx < HANGAR.x1 && lz > HANGAR.z0 && lz < HANGAR.z1) wunsch = true; } // im Hangar mit laufendem Rotor
			}
			if (d < HALB + 1 && p.y > HALLE_Y + HANGAR.h - 4 && p.y < Y - 0.8) imSchacht = true;
			if (d < HALB + 1.5 && Math.abs(p.y - this.YD) < 0.8 && (f.amBoden ?? true)) belegt = true;
		}
		const leute = [a.ich.imAuto < 0 ? a.ich.pos : null, ...[...a.andere.values()].filter(s => s.da && s.imAuto < 0).map(s => s.pos)];
		for (const p of leute) { if (!p) continue; const [sx, sz] = this.lok(p.x, p.z); if (Math.max(Math.abs(sx), Math.abs(sz)) < HALB + 0.2 && Math.abs(p.y - this.YD) < 1.2) belegt = true; }
		let hand = performance.now() < this.wunschBis;
		for (const s of a.andere.values()) if (this.T.twVon(s)?.lk === 1) hand = true;
		return { wunsch: wunsch || hand, imSchacht, belegt, hand };
	}
	schalte() { // Pult / Säule
		const an = performance.now() < this.wunschBis;
		this.wunschBis = an ? 0 : performance.now() + 60000;
		this.T.ton.klick(); this.T.api.kurzTipp(an ? 'Luke schließt, sobald der Schacht frei ist.' : this.lage().belegt && this.offen < 0.02 ? 'Die Luke ist blockiert – erst die Fläche räumen.' : 'Die Luke öffnet (60 Sekunden).', 2600);
	}
	angebot(p) {
		if (!this.bereit) return null;
		if (p.y < -15) { // Pult im Hangar
			const q = this.U.inWelt(HANGAR.pult.x, 0, HANGAR.pult.z), d = Math.hypot(p.x - q.x, p.z - q.z);
			return d < 2.2 && Math.abs(p.y - q.y) < 1.5 ? { abstand: d, text: 'Lukensteuerung: ' + (this.offen > 0.5 ? 'schließen' : 'öffnen'), tue: () => this.schalte() } : null;
		}
		const q = this.welt(this.saeule.sx, this.saeule.sz), d = Math.hypot(p.x - q.x, p.z - q.z);
		return d < 2 && Math.abs(p.y - this.Y) < 1.5 ? { abstand: d, text: 'Luke ' + (this.offen > 0.5 ? 'schließen' : 'öffnen'), tue: () => this.schalte() } : null;
	}
	stand(s) { if (performance.now() < this.wunschBis) s.lk = 1; }

	// Gastgeber: Hubschrauber auf die Stellplätze stellen, solange Leute im oder am Hangar sind
	stelleBereit(jetzt) {
		const a = this.T.api, hg = a.hangar; if (!hg || !a.allein?.()) return;
		const U = this.U, imHangar = p => { if (p.y > HALLE_Y + 20) return false; const [lx, lz] = U.lokal(p.x, p.z); return lx > HANGAR.x0 - 14 && lx < HANGAR.x1 + 14 && lz > HANGAR.z0 - 6 && lz < HANGAR.z1 + 12; };
		if (![a.ich.pos, ...[...a.andere.values()].filter(s => s.da).map(s => s.pos)].some(imHangar)) return;
		HANGAR.plaetze.forEach((pl, i) => {
			const art = hg.arten[i], ort = U.inWelt(pl.x, 0, pl.z), da = (a.autos || []).find(f => f.gespawnt && f.besitzer === 'hangar' && f.art === art);
			if (da) { if (da.plaetze.every(x => x === null) && Math.hypot(da.pos.x - ort.x, da.pos.z - ort.z) < 8) da.genutzt = jetzt; return; } // steht auf seinem Platz: nicht wegräumen
			if ((a.autos || []).some(f => f.gruppe?.visible && Math.abs(f.pos.y - ort.y) < 6 && Math.hypot(f.pos.x - ort.x, f.pos.z - ort.z) < 8)) return; // Platz belegt
			hg.stelle(art, { x: ort.x, y: ort.y, z: ort.z, r: U.theta + pl.r });
		});
	}

	update(dt, jetzt) {
		const T = this.T, kam = T.api.camera.position;
		if (!this.bereit) { if (this.nah(kam.x, kam.z) || Math.hypot(kam.x - this.cx, kam.z - this.cz) < 400) this.versucheBau(); if (!this.bereit) return; }
		if (jetzt - this.pruefZeit > 500) { this.pruefZeit = jetzt; this.schneide(); this.zustand = this.lage(); if (!(this.zaehler = ((this.zaehler || 0) + 1) % 4)) this.stelleBereit(jetzt); }
		const L0 = this.zustand || { wunsch: false, imSchacht: false, belegt: false };
		// Ziel: öffnen auf Wunsch (nicht, solange jemand darauf steht); offen bleiben, solange etwas im Schacht ist
		let ziel = this.ziel;
		if (L0.wunsch && (this.offen > 0.02 || !L0.belegt)) ziel = 1; else if (!L0.wunsch && !L0.imSchacht) ziel = 0;
		if (L0.wunsch && L0.belegt && this.offen < 0.02 && jetzt - this.gesperrtTipp > 6000 && T.api.ich.pos.distanceTo(new V3(this.cx, this.Y, this.cz)) < 40) { this.gesperrtTipp = jetzt; T.api.kurzTipp('Luke blockiert: Jemand steht darauf.', 2500); }
		if (ziel !== this.ziel) { this.ziel = ziel; const l = nachAbstand(kam.distanceTo(new V3(this.cx, this.Y, this.cz)), 90); if (l > 0.02) { T.ton.klonk(0.8 * l); T.ton.zisch(0.6 * l, 1.5); } }
		const alt = this.offen;
		this.offen = THREE.MathUtils.clamp(this.offen + Math.sign(this.ziel - this.offen) * dt / DAUER, 0, 1);
		const faehrt = this.offen !== alt;
		this.maschine = faehrt ? nachAbstand(kam.distanceTo(new V3(this.cx, this.Y, this.cz)), 70) : 0;
		if (faehrt && (this.offen === 0 || this.offen === 1)) { const l = nachAbstand(kam.distanceTo(new V3(this.cx, this.Y, this.cz)), 90); if (l > 0.02) T.ton.klonk(l); }
		// Flügel gleiten unter den Kragen (erst 6 cm absenken, dann zur Seite)
		const a = this.offen;
		const a1 = Math.min(1, a / 0.2), a2 = Math.max(0, (a - 0.2) / 0.8), gl = a2 * a2 * (3 - 2 * a2);
		for (const f of this.fluegel) { f.position.x = f.userData.seite * (HALB / 2 + gl * (HALB - 0.9)); f.scale.x = 1 - gl * 0.24; f.position.y = this.Y - TUER_TIEF - a1 * a1 * (3 - 2 * a1) * this.senk; } // Flügel: erst absenken, dann zur Seite (und zusammenschieben)
		this.zaun.visible = a > 0.02; this.blink.color.setScalar(faehrt || a > 0.02 ? (Math.sin(jetzt / 160) > 0 ? 1 : 0.12) : T.dunkel() ? 0.5 : 0.15);
		// Außenfläche der Welt (liegt auf Galeriehöhe) unter den Hangarboden legen, solange man von oben in die offene Luke schauen kann
		const w = T.api.welt, vonOben = this.zeigtHalle(kam);
		if (w?.aussen) { if (this.aussenY === null) this.aussenY = w.aussen.position.y; w.aussen.position.y = vonOben ? Math.min(this.aussenY, HALLE_Y - 3) : this.aussenY; }
	}
}
