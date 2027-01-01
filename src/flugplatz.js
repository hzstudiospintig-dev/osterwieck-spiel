// Flugplatz Osterwieck (28.12.2026, Wunsch): kleine Start- und Landebahn auf dem Acker neben dem Hubschrauber-Landeplatz.
// Erfunden (in echt ist dort nur Feld). Lage nach Luftbild und Geländemodell: Bahn, Rollweg und Vorfeld liegen ganz auf dem Acker,
// kein Weg, kein Haus, kein Graben wird überbaut. 800 × 20 m Asphalt = üblich für kleine Verkehrslandeplätze (Sportflugzeuge bis kleine Turboprops).
// Richtung 132°/312° → Kennzahlen 13 und 31. Gefälle der Bahn 0,3 % (folgt dem Gelände, die Mulden sind eingeebnet).
// Zwei Achsenkreuze (rahmen aus hoefe/hof.js): B = Bahn (u längs nach Südosten, v quer nach Südwesten), V = Vorfeld (parallel zum Heliplatz).
// Benutzbar: Tafeln am Vorfeld (E) stellen ein Flugzeug auf einen freien Stellplatz; das Fahrzeug-Menü (V) nimmt am Vorfeld dieselben Plätze.
// Licht nur im Dunkeln: Randfeuer weiß, Schwellen grün/rot je nach Blickseite, Rollweg blau, Gleitwinkel-Anzeige (PAPI). Bewusst kleiner und
// blasser als die roten Lichter am Windpark. Alles hängt nur von Ort und Uhr ab, deshalb sehen alle Mitspieler dasselbe ohne Netzdaten.
import * as THREE from 'three';
import { rahmen, imVieleck, huelle } from './hoefe/hof.js';
import { Sperren } from './hoefe/bau.js';
import { fuegeRechteckHinzu } from './talwiese/sperre.js';
import { B as BELAG } from './fahrzeuge/untergrund.js';

const LANG = 800, BREIT = 20, HL = LANG / 2, HB = BREIT / 2;
const B = rahmen(-1291, -759, -41.8), V = rahmen(-935, -372, -28.12);
export const BAHN = { mitte: [-1291, -759], ecken: [[-HL, -HB], [HL, -HB], [HL, HB], [-HL, HB]].map(p => B(...p)), vorfeld: [[-35, -20], [35, -20], [35, 20], [-35, 20]].map(p => V(...p)), ort: [-940, -372] };
const PFEIL = 18, LERCHE = 19; // Fahrzeug-Arten (flugzeug.js)
const SICHT = 4500;            // so weit (m) wird der Platz gezeichnet

// ---------- Höhen (Spielmeter) ----------
const yBahn = (x, z) => -7.16 + 0.00307 * B.zurueck(x, z)[0];
const yFeld = (x, z) => -5.22 + 0.0055 * V.zurueck(x, z)[0];
const RA = B(384, 4), RE = V(-22, -16), RL = Math.hypot(RE[0] - RA[0], RE[1] - RA[1]), RX = (RE[0] - RA[0]) / RL, RZ = (RE[1] - RA[1]) / RL; // Rollweg: von der Bahn zum Vorfeld
const rollT = (x, z) => (x - RA[0]) * RX + (z - RA[1]) * RZ, rollQ = (x, z) => -(x - RA[0]) * RZ + (z - RA[1]) * RX;
const ROLL = (t, q) => [RA[0] + RX * t - RZ * q, RA[1] + RZ * t + RX * q];
const yRoll = (x, z) => { const k = Math.min(1, Math.max(0, rollT(x, z) / RL)); return yBahn(...RA) * (1 - k) + yFeld(...RE) * k; };

// Flächen: [Vieleck, Höhe]. Reihenfolge = Rang (die erste gilt)
const flaeche = (F, p, y) => { const w = p.map(q => F(...q)); return { p: w, box: huelle(w), y }; };
const ASPHALT = [
	flaeche(B, [[-HL, -HB], [HL, -HB], [HL, HB], [-HL, HB]], yBahn),
	flaeche(V, [[-35, -20], [35, -20], [35, 20], [-35, 20]], yFeld),
	flaeche(V, [[-58, -10], [-35, -10], [-35, 10], [-58, 10]], yFeld),               // Hallenboden und Zufahrt
	flaeche(V, [[35, 15.5], [77, 18.5], [77, 22.5], [35, 19.5]], yFeld),              // Weg zum Heliplatz
	flaeche(ROLL, [[0, -14], [16, -5.25], [RL - 14, -5.25], [RL, -13], [RL, 13], [RL - 14, 5.25], [16, 5.25], [0, 14]], yRoll),
];
const RASEN = [
	flaeche(B, [[-HL - 30, -30], [HL + 30, -30], [HL + 30, 30], [-HL - 30, 30]], yBahn),
	flaeche(V, [[-64, -26], [42, -26], [42, 34], [-64, 34]], yFeld),
	flaeche(ROLL, [[0, -14], [RL, -14], [RL, 14], [0, 14]], yRoll),
];
const treffer = (liste, x, z) => { for (const f of liste) { const b = f.box; if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && imVieleck(x, z, f.p)) return f; } return null; };
// Bereiche, in denen das Gelände eingeebnet wird: Abstand (m) des Punkts vom Rechteck und Sollhöhe
const ausser = (a, lo, hi) => Math.max(lo - a, 0, a - hi);
const EBENEN = [
	(x, z) => { const [u, v] = B.zurueck(x, z); return [Math.hypot(ausser(u, -HL - 32, HL + 32), ausser(v, -32, 32)), yBahn(x, z)]; },
	(x, z) => { const [u, v] = V.zurueck(x, z); return [Math.hypot(ausser(u, -66, 44), ausser(v, -28, 36)), yFeld(x, z)]; },
	(x, z) => [Math.hypot(ausser(rollT(x, z), 0, RL), ausser(rollQ(x, z), -16, 16)), yRoll(x, z)],
	(x, z) => { const [u, v] = V.zurueck(x, z); return [Math.hypot(ausser(u, 35, 74), ausser(v, 14, 24)), yFeld(x, z)]; },
];
const RAND = 14, BOX = huelle([...RASEN.flatMap(f => f.p), V(77, 22)]);
const imKasten = (x, z, r = 0) => x > BOX[0] - r && x < BOX[2] + r && z > BOX[1] - r && z < BOX[3] + r;
function sollHoehe(x, z, natur) { // eingeebnetes Gelände, 10 cm unter dem Rasen; am Rand weich in die alte Höhe
	let g = 0, s = 0, m = 0;
	for (const f of EBENEN) { const [d, y] = f(x, z); if (d >= RAND) continue; const k = 1 - d / RAND, w = k * k * (3 - 2 * k); g += w * w; s += w * w * y; m = Math.max(m, w); }
	return m ? natur * (1 - m) + (s / g - 0.1) * m : natur;
}

// Bewuchs weglassen (Bäume, Büsche, Halme): l längs, b quer, Drehung wie rahmen()
fuegeRechteckHinzu(-1291, -759, LANG + 64, 64, -41.8);
{ const [x, z] = V(-11, 4); fuegeRechteckHinzu(x, z, 110, 64, -28.12); }
{ const [x, z] = V(56, 19); fuegeRechteckHinzu(x, z, 44, 9, -28.12); }
{ const [x, z] = ROLL(RL / 2, 0); fuegeRechteckHinzu(x, z, RL, 32, Math.atan2(-RZ, RX) * 180 / Math.PI); }

// ---------- Gebäude (Rahmen V) ----------
const HALLE = { u0: -58, u1: -36, v0: -9, v1: 9, hoch: 5.4, first: 7.4 }, TURM = { u: 14, v: 26.5, l: 9, b: 6.5, hoch: 3.1, kanzel: 6.4 };
const PLAETZE = [[-10, 1], [8, 1], [25, 1]].map(([u, v]) => { const [x, z] = V(u, v); return { x, z, r: Math.atan2(-V.q[0], -V.q[1]) }; }); // Stellplätze, Nase zum Rollweg
const TAFELN = [[-7, 17.5, PFEIL, 'Pfeil P1'], [3, 17.5, LERCHE, 'Lerche L2']].map(([u, v, art, name]) => { const [x, z] = V(u, v); return { x, z, art, name, u, v }; });
const SACK = B(300, 36);

export class Flugplatz {
	// Muss vor welt.lade() entstehen: Die Kacheln werden schon mit eingeebnetem Gelände gebaut.
	constructor(welt, scene) {
		this.welt = welt; this.scene = scene; this.T = null; this.gruppe = null; this.nacht = null; this.zaehler = 0;
		this.sperren = new Sperren();
		const alt = welt.baueBoden.bind(welt), boden = welt.boden.bind(welt), block = welt.blockiert.bind(welt);
		welt.baueBoden = (t, ...r) => { if (!t.flugplatz) { t.flugplatz = true; try { this.forme(t); } catch (e) { console.warn('Flugplatz: Gelände', e); } } return alt(t, ...r); };
		welt.boden = (x, z, y, weit) => this.boden(x, z, y) || boden(x, z, y, weit);
		welt.blockiert = (x, z, r = 0.35, y) => this.blockiert(x, z, r, y) || block(x, z, r, y);
		this.sperrenBauen();
	}
	verbinde(T) { this.T = T; T?.teile.push(this); }

	// ---------- Welt ----------
	forme(t) {
		const K = this.welt.K, x0 = t.i * K, z0 = t.j * K; if (x0 > BOX[2] + RAND || x0 + K < BOX[0] - RAND || z0 > BOX[3] + RAND || z0 + K < BOX[1] - RAND) return;
		const sch = this.welt.index.schritt, n = this.welt.nH;
		if (t.h) for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const x = x0 + a * sch, z = z0 + b * sch, o = b * n + a, h = t.h[o] / 100, s = sollHoehe(x, z, h); if (s !== h) t.h[o] = Math.round(s * 100); }
		if (t.feld) { const N = Math.round(Math.sqrt(t.feld.length)), [vx, vz] = t.feldV || [0, 0], c = K / N; for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const x = x0 + vx + (a + 0.5) * c, z = z0 + vz + (b + 0.5) * c; if (imKasten(x, z) && EBENEN.some(f => f(x, z)[0] < 1)) t.feld[b * N + a] = 0; } } // keine Feldfrucht
	}
	dach(x, z) { // Dachhöhe über (x, z) oder null
		const [u, v] = V.zurueck(x, z), y = yFeld(x, z), H = HALLE, T = TURM;
		if (u > H.u0 && u < H.u1 && v > H.v0 && v < H.v1) return y + H.first - (H.first - H.hoch) * Math.abs(v) / H.v1;
		if (Math.abs(u - T.u) < T.l / 2 && Math.abs(v - T.v) < T.b / 2) return y + (u > T.u ? T.kanzel : T.hoch);
		return null;
	}
	boden(x, z, y) {
		if (!imKasten(x, z)) return null;
		if (y !== undefined && y !== 0) { const d = this.dach(x, z); if (d !== null && y > d - 0.7) return { y: d, b: BELAG.ASPHALT }; }
		const a = treffer(ASPHALT, x, z); if (a) return { y: a.y(x, z) + 0.03, b: BELAG.ASPHALT };
		const r = treffer(RASEN, x, z); return r ? { y: r.y(x, z), b: BELAG.WIESE } : null;
	}
	blockiert(x, z, r, y) {
		if (!imKasten(x, z, 3)) return null;
		if (y !== undefined && y !== 0) { const d = this.dach(x, z); if (d !== null && y > d - 0.7) return null; }
		return this.sperren.pruefe(x, z, r);
	}
	sperrenBauen() {
		const w = (u0, v0, u1, v1, hoch) => { const [x, z] = V((u0 + u1) / 2, (v0 + v1) / 2); this.sperren.kasten(x, z, Math.abs(u1 - u0) / 2, Math.abs(v1 - v0) / 2, V.dreh, { haus: true, oben: yFeld(x, z) + hoch, top: yFeld(x, z) + hoch }); };
		const H = HALLE, T = TURM;
		w(H.u0, H.v0, H.u1, H.v0 + 0.3, H.hoch); w(H.u0, H.v1 - 0.3, H.u1, H.v1, H.hoch); w(H.u0, H.v0, H.u0 + 0.3, H.v1, H.first); // vorn offen
		w(T.u - T.l / 2, T.v - T.b / 2, T.u + T.l / 2, T.v + T.b / 2, T.kanzel);
		for (const t of TAFELN) this.sperren.kreis(t.x, t.z, 0.25, { mauer: true, oben: yFeld(t.x, t.z) + 1.5, top: yFeld(t.x, t.z) + 1.5 });
		this.sperren.kreis(SACK[0], SACK[1], 0.15, { mauer: true, oben: yBahn(...SACK) + 6, top: yBahn(...SACK) + 6 });
	}

	// ---------- Flugzeuge holen ----------
	nah(p) { const [u, v] = V.zurueck(p.x, p.z); return Math.abs(u) < 48 && v > -30 && v < 36; }
	// Freier Stellplatz für ein Flugzeug, wenn p am Vorfeld steht (sonst null)
	stellplatz(p, autos) {
		if (!this.nah(p)) return null;
		for (const s of PLAETZE) if (!autos.some(a => a.gruppe.visible && Math.hypot(a.pos.x - s.x, a.pos.z - s.z) < 10)) return { x: s.x, y: yFeld(s.x, s.z) + 0.03, z: s.z, r: s.r };
		return null;
	}
	angebot(p) {
		let best = null; for (const t of TAFELN) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < 2.2 && (!best || d < best.abstand)) best = { abstand: d, text: 'Flugzeug holen: ' + t.name, tue: () => this.T.api.holeFlugzeug?.(t.art) }; }
		return best;
	}

	// ---------- jedes Bild ----------
	update(dt, jetzt) {
		const kam = this.T.api.camera.position, [u, v] = B.zurueck(kam.x, kam.z), d = Math.hypot(ausser(u, -HL, HL + 160), ausser(v, -30, 60), kam.y + 6);
		if (!this.gruppe) { if (d > SICHT || this.T.api.zustand() !== 'spiel') return; this.baue(); }
		this.gruppe.visible = d < SICHT; if (!this.gruppe.visible) return;
		// Aus der Ferne liegen die Schichten etwas weiter auseinander, sonst flimmern sie im Tiefenpuffer
		const heb = Math.max(0, d - 60); this.rasen.position.y = heb * 0.0006; this.asphalt.position.y = heb * 0.0009; this.striche.position.y = heb * 0.0012;
		this.klein.visible = d < 250;
		this.sack.rotation.y = 0.6 + Math.sin(jetzt / 900) * 0.18 + Math.sin(jetzt / 370) * 0.05; // wie am Heliplatz
		const an = Math.min(1, Math.max(0, ((this.welt.S?.laterne?.emissiveIntensity || 0) - 0.4) / 1.2)), L = this.punkte;
		L.visible = an > 0.02; this.glas.emissiveIntensity = an * 0.55; this.lampen.material.emissiveIntensity = an * 0.2;
		if (!L.visible) return;
		if (d < 260) for (const l of this.strahler) { l.staerke = l.basis * an; this.T.licht.push(l); } // zwei gedämpfte Strahler am Vorfeld
		L.material.opacity = 0.72 * an * Math.max(0, 1 - Math.max(0, d - 1200) / 3000); // in der Ferne blasser
		if (this.zaehler++ % 6) return;
		// Schwellen: von außen grün, von der Bahn aus rot · PAPI: weiß = zu hoch, rot = zu tief (3°)
		const c = L.geometry.attributes.color, setze = (i, r, g, b) => c.setXYZ(i, r, g, b);
		for (const s of this.schwellen) { const aussen = s.ende * u > HL; for (const i of s.i) aussen ? setze(i, 0.25, 1, 0.4) : setze(i, 1, 0.16, 0.1); }
		for (const p of this.papi) { const vorn = -p.ende * (u - p.u) * -1, w = Math.atan2(kam.y - p.y, Math.max(1, vorn)) * 180 / Math.PI; p.i.forEach((i, k) => vorn <= 0 ? setze(i, 0, 0, 0) : w > 2.5 + k * 0.33 ? setze(i, 1, 0.96, 0.85) : setze(i, 1, 0.12, 0.08)); }
		c.needsUpdate = true;
	}

	// ---------- Bau ----------
	baue() {
		const G = this.gruppe = new THREE.Group(); G.name = 'flugplatz';
		const bild = (g, malen) => { const c = document.createElement('canvas'); c.width = c.height = g; malen(c.getContext('2d'), g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
		let saat = 7; const zf = () => (saat = (saat * 16807) % 2147483647) / 2147483647;
		const korn = (grund, hell, dunkel, n) => (x, g) => { x.fillStyle = grund; x.fillRect(0, 0, g, g); for (let i = 0; i < n; i++) { x.fillStyle = zf() < 0.5 ? hell : dunkel; const r = 1 + zf() * 2; x.fillRect(zf() * g, zf() * g, r, r); } };
		const flach = (liste, hoch, kachel) => { // Vielecke als liegende Flächen, Muster in Weltmetern
			const p = [], n = [], uv = [], idx = [];
			for (const f of liste) { const o = p.length / 3; for (const [x, z] of f.p) { p.push(x, f.y(x, z) + hoch, z); n.push(0, 1, 0); uv.push(x / kachel, z / kachel); } for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(f.p.map(q => new THREE.Vector2(q[0], q[1])), [])) { const A = f.p[a], Bq = f.p[b], C = f.p[c], k = (Bq[0] - A[0]) * (C[1] - A[1]) - (Bq[1] - A[1]) * (C[0] - A[0]); idx.push(o + a, ...(k > 0 ? [o + c, o + b] : [o + b, o + c])); } }
			const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
		};
		const lege = (geo, stoff, schatten = false) => { const m = new THREE.Mesh(geo, stoff); m.receiveShadow = true; m.castShadow = schatten; G.add(m); return m; };
		// Rasen: gemäht, mit hellen und dunklen Bahnen vom Mäher
		this.rasen = lege(flach(RASEN, 0, 9), new THREE.MeshStandardMaterial({ roughness: 1, map: bild(256, (x, g) => { korn('#5f7340', 'rgba(150,170,95,.35)', 'rgba(40,58,24,.35)', 9000)(x, g); x.fillStyle = 'rgba(255,255,210,.05)'; x.fillRect(0, 0, g / 2, g); }) }));
		this.asphalt = lege(flach(ASPHALT, 0.03, 6), new THREE.MeshStandardMaterial({ roughness: 0.95, map: bild(256, korn('#54565a', 'rgba(190,190,190,.16)', 'rgba(20,20,22,.22)', 7000)) }));
		this.asphalt.renderOrder = 1;
		// Striche
		const S = [], G1 = [], q = (liste, F, y, u0, v0, u1, v1) => liste.push(flaeche(F, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], y));
		for (let u = -HL + 62; u < HL - 62; u += 50) q(S, B, yBahn, u, -0.23, u + 30, 0.23);                                  // Mittellinie 30 m Strich, 20 m Lücke
		for (const s of [-1, 1]) q(S, B, yBahn, -HL, s * 9.55 - 0.15, HL, s * 9.55 + 0.15);                                   // Randstreifen
		for (const e of [-1, 1]) {                                                                                         // Schwellenstreifen und Kennzahl
			for (let k = 0; k < 6; k++) { const v = (k - 2.5) * 3; q(S, B, yBahn, Math.min(e * (HL - 6), e * (HL - 30)), v - 0.9, Math.max(e * (HL - 6), e * (HL - 30)), v + 0.9); }
			const ziffer = (z, rechts) => { // z = Ziffer; h nach oben (Flugrichtung), r nach rechts des Anfliegenden
				const F = (r, h) => B(e * (HL - 38 - h), -e * (r + rechts)), k = (r0, h0, r1, h1) => S.push(flaeche(F, [[r0, h0], [r1, h0], [r1, h1], [r0, h1]], yBahn));
				if (z === 1) return k(-0.4, 0, 0.4, 9); k(0.7, 0, 1.5, 9); for (const h of [0, 4.1, 8.2]) k(-1.5, h, 0.7, h + 0.8);
			};
			(e < 0 ? [1, 3] : [3, 1]).forEach((z, n) => ziffer(z, n ? 2.1 : -2.1));
		}
		const gelb = flaeche(ROLL, [[4, -0.08], [RL - 2, -0.08], [RL - 2, 0.08], [4, 0.08]], yRoll); G1.push(gelb);             // Rollleitlinie
		q(G1, V, yFeld, -22, -14.6, 25, -14.45); for (const [u] of [[-10], [8], [25]]) { q(G1, V, yFeld, u - 0.08, -14.5, u + 0.08, 4); q(G1, V, yFeld, u - 1.6, 4, u + 1.6, 4.16); }
		for (const s of [-1, 1]) q(G1, V, yFeld, -35, s * 19.6 - 0.08, 35, s * 19.6 + 0.08);
		const weiss = flach(S, 0.045, 5), gelbG = flach(G1, 0.045, 5), nW = weiss.attributes.position.count, nG = gelbG.attributes.position.count, farb = [];
		for (let i = 0; i < nW; i++) farb.push(0.84, 0.84, 0.8); for (let i = 0; i < nG; i++) farb.push(0.85, 0.6, 0.06);
		const strich = new THREE.BufferGeometry(); for (const [a, g] of [['position', 3], ['normal', 3], ['uv', 2]]) strich.setAttribute(a, new THREE.Float32BufferAttribute([...weiss.attributes[a].array, ...gelbG.attributes[a].array], g));
		strich.setAttribute('color', new THREE.Float32BufferAttribute(farb, 3)); strich.setIndex([...weiss.index.array, ...[...gelbG.index.array].map(i => i + nW)]);
		this.striche = lege(strich, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })); this.striche.renderOrder = 2; this.asphalt.material.userData.nass = this.striche.material.userData.nass = 'strasse';
		this.klein = new THREE.Group(); G.add(this.klein);
		this.bauten(lege); this.lichter();
		this.scene.add(G);
	}
	bauten(lege) {
		const p = [], n = [], f = [], gp = [], gn = [], c = new THREE.Color();
		const viereck = (P, N, a, b, d, e, farbe) => { const A = new THREE.Vector3(...a), u = new THREE.Vector3(...b).sub(A), w = new THREE.Vector3(...e).sub(A), k = u.cross(w).normalize(); for (const q of [a, b, d, a, d, e]) { P.push(...q); N.push(k.x, k.y, k.z); if (farbe !== undefined) { c.set(farbe); f.push(c.r, c.g, c.b); } } };
		const O = (u, v, y) => { const [x, z] = V(u, v); return [x, yFeld(x, z) + y, z]; };
		const kiste = (u0, v0, u1, v1, y0, y1, farbe, P = p, N = n) => { // Kasten im Rahmen V, Unterseite nur, wenn er in der Luft hängt
			const a = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
			for (let i = 0; i < 4; i++) { const [q, r] = [a[i], a[(i + 1) % 4]]; viereck(P, N, O(...r, y0), O(...q, y0), O(...q, y1), O(...r, y1), farbe); }
			viereck(P, N, O(u0, v0, y1), O(u0, v1, y1), O(u1, v1, y1), O(u1, v0, y1), farbe);
			if (y0 > 2) viereck(P, N, O(u0, v0, y0), O(u1, v0, y0), O(u1, v1, y0), O(u0, v1, y0), farbe); // Unterseite von Dächern
		};
		const H = HALLE, T = TURM, blech = 0xb9c0c4, dachF = 0x5b6468, tor = 0x2f5f8f;
		// Halle: Trapezblech, vorn offen (Schiebetore stehen seitlich), innen begehbar
		kiste(H.u0, H.v0, H.u1, H.v0 + 0.3, -0.3, H.hoch, blech); kiste(H.u0, H.v1 - 0.3, H.u1, H.v1, -0.3, H.hoch, blech); kiste(H.u0, H.v0, H.u0 + 0.3, H.v1, -0.3, H.hoch, blech);
		for (let u = H.u0 + 1; u < H.u1; u += 1) for (const [v0, v1] of [[H.v0 - 0.05, H.v0], [H.v1, H.v1 + 0.05]]) kiste(u, v0, u + 0.35, v1, -0.3, H.hoch - 0.1, 0xa7afb4);
		for (const s of [-1, 1]) { // Dachhälften, oben und unten sichtbar
			const v = s * (H.v1 + 0.4), a = O(H.u0 - 0.4, v, H.hoch - 0.05), b = O(H.u1 + 0.6, v, H.hoch - 0.05), d = O(H.u1 + 0.6, 0, H.first), e = O(H.u0 - 0.4, 0, H.first), tief = q => [q[0], q[1] - 0.16, q[2]];
			if (s > 0) { viereck(p, n, a, b, d, e, dachF); viereck(p, n, tief(b), tief(a), tief(e), tief(d), 0x8d9498); } else { viereck(p, n, b, a, e, d, dachF); viereck(p, n, tief(a), tief(b), tief(d), tief(e), 0x8d9498); }
			viereck(p, n, tief(a), tief(b), b, a, dachF); viereck(p, n, tief(b), tief(a), a, b, dachF);
			for (const u of [H.u0 + 0.02, H.u1 - 0.3]) { const g = [O(u, s * H.v1, H.hoch - 0.1), O(u, 0, H.hoch - 0.1), O(u, 0, H.first - 0.15)]; for (const o of [[0, 1, 2], [2, 1, 0]]) { const [q, r, t] = o.map(i => g[i]); viereck(p, n, q, r, t, t, blech); } } // Giebel
		}
		kiste(H.u1 - 0.55, H.v0 + 0.3, H.u1 - 0.4, H.v0 + 2.2, 0, H.hoch - 0.3, tor); kiste(H.u1 - 0.55, H.v1 - 2.2, H.u1 - 0.4, H.v1 - 0.3, 0, H.hoch - 0.3, tor);
		for (const u of [-54, -47, -40]) kiste(u - 0.12, H.v0 + 0.3, u + 0.12, H.v1 - 0.3, H.hoch - 0.35, H.hoch - 0.1, 0x8a4a34); // Binder
		kiste(H.u0 + 0.5, -7.5, H.u0 + 1.3, -3, 0, 0.95, 0x7a5a3c); kiste(H.u0 + 0.5, 2, H.u0 + 1.2, 4, 0, 1.9, 0xb03328); // Werkbank, Schrank
		// Flugleitung: flacher Bau mit Kanzel
		const u0 = T.u - T.l / 2, u1 = T.u + T.l / 2, v0 = T.v - T.b / 2, v1 = T.v + T.b / 2, m = T.u;
		kiste(u0, v0, u1, v1, -0.3, T.hoch, 0xe4e1d6); kiste(u0 - 0.2, v0 - 0.2, u1 + 0.2, v1 + 0.2, T.hoch, T.hoch + 0.22, 0x4b5257); kiste(m, v0 + 0.8, u1, v1 - 0.8, T.hoch + 0.22, T.hoch + 1.1, 0xe4e1d6); kiste(m - 0.4, v0 + 0.4, u1 + 0.4, v1 - 0.4, T.kanzel - 0.2, T.kanzel, 0x4b5257);
		for (const [a, b] of [[m + 0.06, v0 + 0.86], [u1 - 0.06, v0 + 0.86], [m + 0.06, v1 - 0.86], [u1 - 0.06, v1 - 0.86]]) kiste(a - 0.06, b - 0.06, a + 0.06, b + 0.06, T.hoch + 1.1, T.kanzel - 0.2, 0x3b4146);
		kiste(m + 0.1, v0 + 0.9, u1 - 0.1, v1 - 0.9, T.hoch + 1.1, T.kanzel - 0.2, undefined, gp, gn); // Glas rundum
		kiste(u0 + 0.7, v0 - 0.04, u0 + 1.7, v0, 0, 2.1, 0x2f5f8f); for (const u of [u0 + 2.4, u0 + 6.6]) kiste(u, v0 - 0.03, u + 1.6, v0, 0.95, 2.15, undefined, gp, gn);
		for (const t of TAFELN) { kiste(t.u - 0.05, t.v - 0.05, t.u + 0.05, t.v + 0.05, 0, 0.9, 0x4b5257); }
		const geo = (P, N, F) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); if (F) g.setAttribute('color', new THREE.Float32BufferAttribute(F, 3)); return g; };
		lege(geo(p, n, f), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), true);
		this.glas = new THREE.MeshStandardMaterial({ color: 0x3a4a55, roughness: 0.12, metalness: 0.3, emissive: 0xffd9a0, emissiveIntensity: 0 }); lege(geo(gp, gn), this.glas);
		// Schilder
		const schild = (u, v, y, b, h, zeilen, grund = '#1f4f86') => {
			const k = document.createElement('canvas'); k.width = 512; k.height = Math.round(512 * h / b); const x = k.getContext('2d'); x.fillStyle = grund; x.fillRect(0, 0, 512, k.height); x.strokeStyle = '#fff'; x.lineWidth = 8; x.strokeRect(8, 8, 496, k.height - 16);
			x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; zeilen.forEach(([t, g], i) => { x.font = `700 ${g}px system-ui,sans-serif`; x.fillText(t, 256, k.height * (i + 0.5 + 0.12 * (zeilen.length > 1 ? 1 - i * 2 : 0)) / zeilen.length, 470); });
			const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
			const s = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide })); s.position.set(...O(u, v, y)); s.rotation.y = V.dreh * Math.PI / 180 + Math.PI; this.klein.add(s); return s;
		};
		schild(T.u - 0.2, v0 - 0.07, 2.62, 7.6, 0.72, [['FLUGPLATZ OSTERWIECK', 44]]);
		for (const t of TAFELN) { const s = schild(t.u, t.v - 0.09, 1.2, 1.25, 0.78, [[t.name, 92], ['Flugzeug holen', 52]]); s.rotation.x = -0.12; }
		// Windsack an der Bahn
		const [sx, sz] = SACK, sy = yBahn(sx, sz), mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 6, 8), new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.6 })); mast.position.set(sx, sy + 3, sz); this.klein.add(mast);
		const kn = document.createElement('canvas'); kn.width = 80; kn.height = 4; const kx = kn.getContext('2d'); for (let i = 0; i < 5; i++) { kx.fillStyle = i % 2 ? '#f4f4f0' : '#f26a1b'; kx.fillRect(i * 16, 0, 16, 4); }
		const st = new THREE.CanvasTexture(kn); st.colorSpace = THREE.SRGBColorSpace; const sg = new THREE.CylinderGeometry(0.5, 0.2, 3.2, 14, 1, true); sg.rotateZ(Math.PI / 2); sg.translate(1.6, 0, 0);
		const uv = sg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getY(i), uv.getX(i));
		this.sack = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: st, roughness: 0.9, side: THREE.DoubleSide })); this.sack.position.set(sx, sy + 5.8, sz); this.sack.rotation.z = -0.2; this.klein.add(this.sack);
	}
	lichter() {
		const pos = [], col = [], koerper = []; this.schwellen = []; this.papi = [];
		const lampe = (F, u, v, y, r, g, b, hoch = 0.32) => { const [x, z] = F(u, v), h = y(x, z); pos.push(x, h + hoch + 0.06, z); col.push(r, g, b); koerper.push([x, h, z, hoch, r, g, b]); return pos.length / 3 - 1; };
		for (let u = -HL + 40; u <= HL - 40; u += 60) for (const s of [-1, 1]) lampe(B, u, s * (HB + 1.5), yBahn, 1, 0.93, 0.76);                 // Randfeuer alle 60 m
		for (const e of [-1, 1]) {
			this.schwellen.push({ ende: e, i: [-9, -5.4, -1.8, 1.8, 5.4, 9].map(v => lampe(B, e * (HL + 1), v, yBahn, 1, 0.2, 0.1, 0.12)) });
			const u = e * (HL - 130), i = [0, 1, 2, 3].map(k => lampe(B, u, e * (HB + 6 + k * 3), yBahn, 1, 0.2, 0.1, 0.5)); // links der Anflugrichtung; äußere Lampe = kleinster Winkel zuletzt
			this.papi.push({ ende: e, u, i: i.reverse(), y: yBahn(...B(u, 0)) + 0.5 });
		}
		for (let t = 20; t < RL - 12; t += 22) for (const s of [-1, 1]) lampe(ROLL, t, s * 6.4, yRoll, 0.25, 0.45, 1);                            // Rollweg blau
		for (const [u, v] of [[-34, -21], [-12, -21], [12, -21], [35.5, -21], [36, 0], [36, 13]]) lampe(V, u, v, yFeld, 0.25, 0.45, 1);
		const k = document.createElement('canvas'); k.width = k.height = 32; const x = k.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
		const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
		this.punkte = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(k), vertexColors: true, size: 5, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, opacity: 0 })); this.punkte.renderOrder = 5; this.punkte.visible = false; this.gruppe.add(this.punkte);
		const netz = this.lampen = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 1, 8).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, emissive: 0x8a8370, emissiveIntensity: 0 }), koerper.length), m = new THREE.Matrix4(), c = new THREE.Color();
		koerper.forEach(([a, h, b, hoch, r, g, bl], i) => { netz.setMatrixAt(i, m.makeScale(1, hoch, 1).setPosition(a, h, b)); netz.setColorAt(i, c.setRGB(0.35 + r * 0.6, 0.35 + g * 0.6, 0.35 + bl * 0.6)); });
		netz.frustumCulled = false; this.klein.add(netz);
		this.strahler = [[TURM.u - 6, 19, 5.2, 34, 30], [HALLE.u1 + 4, 0, 5, 30, 26]].map(([u, v, h, basis, weit]) => { const [x, z] = V(u, v); return { p: new THREE.Vector3(x, yFeld(x, z) + h, z), farbe: 0xffe2b8, basis, staerke: 0, weit }; });
	}
}
