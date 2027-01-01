// Vögel (seit 08.12.2026): Schwärme (Krähen, Stare, Bussarde) kreisen tagsüber über dem Land, Tauben am Markt fliegen auf, wenn man nahekommt.
// Alles ist billig gebaut: je ein einziger Draw-Call (InstancedBufferGeometry, 8 Dreiecke je Vogel).
// Schwärme: die Bahn rechnet komplett der Vertex-Shader aus der Uhrzeit (kein Rechnen im Programm, kein Speicher je Bild).
// Die Schwarm-Mitten liegen fest in der Welt und wiederholen sich im Raster um den Spieler (so sind immer Vögel in der Nähe,
// egal wohin man fährt); die Höhe misst sich am Boden unter der Kamera. Flügelschlag: Vertex-Shader, mit Gleitphasen dazwischen.
// Tauben: wenige Tiere am Markt von Osterwieck, CPU-gesteuert (höchstens 14): sitzen, fliegen auf, kreisen kurz und landen wieder.
import * as THREE from 'three';

// Grundform eines Vogels in Einheiten: Flügelspannweite -1 bis +1 in x, Nase zeigt nach +z, y = oben.
function vogelForm() {
	const v = [], dreieck = (...p) => v.push(...p);
	for (const s of [-1, 1]) { // beide Flügel
		dreieck(0, 0, 0.15, s * 1.0, 0, -0.2, s * 0.45, 0, -0.35);
		dreieck(0, 0, 0.15, s * 0.45, 0, -0.35, 0, 0, -0.35);
	}
	dreieck(0, 0, 0.55, -0.1, 0, 0.05, 0.1, 0, 0.05);     // Kopf und Rumpf
	dreieck(-0.1, 0, 0.05, 0, 0, -0.65, 0.1, 0, 0.05);
	dreieck(0, 0, 0.3, 0, 0.14, -0.2, 0, 0, -0.55);        // Kiel von der Seite
	return new Float32Array(v);
}
const FORM = vogelForm();

// Wie weit sich ein Schwarm vom Spieler entfernen darf, bis er auf der anderen Seite wieder erscheint (halbe Rasterbreite)
const RASTER = 380;
const WEITE = 750; // ab hier schrumpfen Vögel auf null

const QUALITAET = {            // Vögel je Stufe: Schwarm-Vögel, Tauben
	minimal: { vogel: 8, tauben: 4 },   // halbiert 08.12.2026 (Wunsch: zu viele)
	niedrig: { vogel: 12, tauben: 4 },
	mittel: { vogel: 28, tauben: 8 },
	hoch: { vogel: 48, tauben: 14 },
};
const MAX_VOEGEL = 96, MAX_TAUBEN = 14;

function zufallsfolge(saat) { let s = saat >>> 0; return () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) | 0; s ^= s >>> 13; return (s >>> 0) / 4294967296; }; }

export class Voegel {
	// welt: braucht boden(x, z).y · stufe(): Name der Bildqualität
	constructor({ scene, welt, stufe = () => 'hoch' }) {
		this.scene = scene; this.welt = welt; this.stufe = stufe;
		this.zeit = 0; this.bodenY = 0; this.bodenZiel = 0; this.bodenAlt = -1e9; this.letzteStufe = '';
		this.sicht = 1; this.an = true;
		this.baueSchwaerme(); this.baueTauben();
	}

	// ---------- Schwärme ----------
	baueSchwaerme() {
		const zufall = zufallsfolge(20261208), N = MAX_VOEGEL;
		const g = new THREE.InstancedBufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(FORM, 3));
		const A = new Float32Array(N * 4), B = new Float32Array(N * 4), C = new Float32Array(N * 2);
		let i = 0;
		while (i < N) {
			// Schwarm: Mitte irgendwo im Raster, Radius der Kreisbahn, Höhe, Drehrichtung und -tempo; 3 bis 10 Vögel
			const groesse = Math.min(N - i, 3 + Math.floor(zufall() * 8)), cx = (zufall() * 2 - 1) * RASTER, cz = (zufall() * 2 - 1) * RASTER;
			const radius = 35 + zufall() * 70, hoehe = 25 + zufall() * 45, richtung = zufall() < 0.5 ? -1 : 1;
			const tempo = (7 + zufall() * 5) / radius * richtung, schlag = 3 + zufall() * 2.5, groesse2 = 2.3 + zufall() * 1.0; // Spannweite in m: bewusst größer als echte Krähen (ca. 1 m), damit sie auch auf kleinen Bildschirmen auffallen
			const phase0 = zufall() * 6.283;
			for (let k = 0; k < groesse; k++, i++) {
				A.set([cx, cz, radius * (0.85 + zufall() * 0.3), hoehe + (zufall() - 0.5) * 14], i * 4);
				B.set([tempo * (0.96 + zufall() * 0.08), phase0 + (zufall() - 0.5) * 0.5, groesse2 * (0.75 + zufall() * 0.5), schlag * (0.85 + zufall() * 0.3)], i * 4);
				C.set([zufall() * 6.283, zufall() * 6.283], i * 2);
			}
		}
		g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4));
		g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4));
		g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 2));
		g.instanceCount = N;
		this.u = { uZeit: { value: 0 }, uKam: { value: new THREE.Vector3() }, uBoden: { value: 0 }, uSicht: { value: 1 } };
		const m = new THREE.MeshBasicMaterial({ color: 0x15161a, side: THREE.DoubleSide, transparent: true });
		m.onBeforeCompile = sh => {
			Object.assign(sh.uniforms, this.u);
			sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
				attribute vec4 aA; attribute vec4 aB; attribute vec2 aC;
				uniform float uZeit; uniform vec3 uKam; uniform float uBoden; uniform float uSicht;`)
				.replace('#include <begin_vertex>', `
				const float R = ${RASTER.toFixed(1)};
				vec2 mitte = uKam.xz + mod(aA.xy - uKam.xz + R, 2.0 * R) - R;
				float ang = aB.y + aB.x * uZeit;
				vec2 o = vec2(cos(ang), sin(ang));
				float rad = aA.z * (1.0 + 0.15 * sin(uZeit * 0.13 + aC.x));
				vec3 P = vec3(mitte.x + o.x * rad, uBoden + aA.w + 5.0 * sin(ang * 2.0 + aC.x), mitte.y + o.y * rad);
				float s = sign(aB.x);
				vec2 dir = s * vec2(-o.y, o.x);
				float yaw = atan(dir.x, dir.y), roll = 0.5 * s;
				float flug = smoothstep(-0.4, 0.4, sin(uZeit * 0.23 + aC.y * 3.0)); // Schlagphase oder Gleiten
				float bend = sin(uZeit * 6.2831 * aB.w + aC.y) * mix(0.1, 0.95, flug);
				vec3 L = position;
				float w = abs(L.x);
				L.y += (bend * 0.65 + 0.07) * w * w;
				L.x *= 1.0 - 0.22 * abs(bend) * w;
				float sc = aB.z * 0.5 * uSicht * (1.0 - smoothstep(${(WEITE * 0.8).toFixed(1)}, ${WEITE.toFixed(1)}, distance(P, uKam)));
				L *= sc;
				L = vec3(L.x * cos(roll) - L.y * sin(roll), L.x * sin(roll) + L.y * cos(roll), L.z);
				vec3 transformed = P + vec3(L.x * cos(yaw) + L.z * sin(yaw), L.y, -L.x * sin(yaw) + L.z * cos(yaw));`);
		};
		this.schwarm = new THREE.Mesh(g, m); this.schwarm.frustumCulled = false; this.schwarm.renderOrder = 5;
		this.scene.add(this.schwarm);
	}

	// ---------- Tauben am Markt ----------
	baueTauben() {
		const zufall = zufallsfolge(7751), N = MAX_TAUBEN;
		this.HEIMAT = { x: -248, z: -318 }; // Markt von Osterwieck (Startbogen des Rennens liegt hier)
		this.tauben = [];
		for (let i = 0; i < N; i++) {
			const w = zufall() * 6.283, d = 2 + Math.sqrt(zufall()) * 9;
			this.tauben.push({ x: 0, z: 0, wx: Math.cos(w) * d, wz: Math.sin(w) * d, y: 0, zustand: 'sitz', t: 0, dauer: 0, yaw: zufall() * 6.283, bahnR: 14 + zufall() * 14, bahnW: zufall() * 6.283, richtung: zufall() < 0.5 ? -1 : 1, hoehe: 9 + zufall() * 12, schlag: zufall() * 6.283, groesse: 0.9 + zufall() * 0.2, px: 0, py: 0, pz: 0, ruhe: zufall() * 3 });
		}
		const g = new THREE.InstancedBufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(FORM, 3));
		this.tP = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); // x, y, z, Blickrichtung
		this.tF = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage); // Flügelphase, Flügel offen (0 = angelegt), Größe
		g.setAttribute('aP', this.tP); g.setAttribute('aF', this.tF);
		g.instanceCount = 0;
		const m = new THREE.MeshBasicMaterial({ color: 0x8a909c, side: THREE.DoubleSide, transparent: true });
		m.onBeforeCompile = sh => {
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aP; attribute vec3 aF;')
				.replace('#include <begin_vertex>', `
				float bend = sin(aF.x) * aF.y;
				vec3 L = position;
				float w = abs(L.x);
				L.y += (bend * 0.7 + 0.05 * aF.y) * w * w;
				L.x *= (0.45 + 0.55 * aF.y) * (1.0 - 0.22 * abs(bend) * w);
				L.y *= 1.0 + 2.5 * (1.0 - aF.y); // sitzend: plustert sich auf, damit man sie am Boden sieht
				L *= aF.z * 0.4; // Taube: ca. 0,8 m Spannweite (etwas größer als echt, damit man sie sieht)
				float yaw = aP.w;
				vec3 transformed = aP.xyz + vec3(L.x * cos(yaw) + L.z * sin(yaw), L.y + 0.04, -L.x * sin(yaw) + L.z * cos(yaw));`);
		};
		this.taubenMesh = new THREE.Mesh(g, m); this.taubenMesh.frustumCulled = false; this.taubenMesh.renderOrder = 5;
		this.scene.add(this.taubenMesh);
		this.taubenBoden = -1e9; this.platziert = false;
	}
	// Sitzplätze suchen, sobald die Kacheln am Markt stehen: gepflasterte Stelle ohne Haus, Auto oder Baum (welt.blockiert), dort eine Gruppe
	platziere() {
		const w = this.welt, H = this.HEIMAT; if (!w?.bereit?.(H.x, H.z)) return false;
		const frei = (x, z) => { const b = w.boden(x, z).b; return [1, 2, 3, 6].includes(b) && !w.blockiert(x, z, 1.2); };
		const zufall = zufallsfolge(99), kandidat = [];
		for (let i = 0; i < 600 && kandidat.length < 1; i++) { const x = H.x + (zufall() * 2 - 1) * 45, z = H.z + (zufall() * 2 - 1) * 45; if (frei(x, z)) kandidat.push({ x, z }); }
		const c = kandidat[0] || { x: H.x, z: H.z }; this.mitte = c;
		for (const p of this.tauben) {
			let x = c.x + p.wx, z = c.z + p.wz;
			for (let k = 0; k < 12 && !frei(x, z); k++) { x = c.x + (zufall() * 2 - 1) * 8; z = c.z + (zufall() * 2 - 1) * 8; }
			if (!frei(x, z)) { x = c.x; z = c.z; }
			p.x = x; p.z = z; p.y = 0;
		}
		this.platziert = true; return true;
	}

	// Gerade sichtbare Tauben (Hilfe für Tests)
	get taubenAktiv() { return this.taubenMesh.geometry.instanceCount; }

	setzeAn(an) { this.an = !!an; this.schwarm.visible = this.an && this.sicht > 0.01; this.taubenMesh.visible = this.an && this.sicht > 0.01; }

	// kamera = Kamera, ort = Standort des Spielers (oder null), dt in s, sonnenHoehe in Grad
	update(jetztBild, dt, kamera, ort, sonnenHoehe) {
		const q = QUALITAET[this.stufe()] || QUALITAET.hoch;
		// Tageslicht: ab Sonnenhöhe 0° sind die Vögel noch da, bis -5° schwinden sie (Nacht: keine Vögel)
		const t = Math.min(1, Math.max(0, (sonnenHoehe + 5) / 5)); this.sicht = t * t * (3 - 2 * t);
		const sichtbar = this.an && this.sicht > 0.01;
		this.schwarm.visible = sichtbar; this.taubenMesh.visible = sichtbar;
		if (!sichtbar) return;
		this.zeit += dt; this.u.uZeit.value = this.zeit % 100000;
		this.schwarm.material.opacity = this.taubenMesh.material.opacity = this.sicht;
		this.schwarm.geometry.instanceCount = q.vogel;
		this.u.uKam.value.copy(kamera.position);
		// Bodenhöhe unter der Kamera (alle 1,5 s, weich nachgeführt), danach richtet sich die Flughöhe
		if (jetztBild - this.bodenAlt > 1500) { this.bodenAlt = jetztBild; try { const y = this.welt?.boden?.(kamera.position.x, kamera.position.z)?.y; if (Number.isFinite(y)) this.bodenZiel = y; } catch { /* ohne Boden bleibt die alte Höhe */ } }
		this.bodenY += (this.bodenZiel - this.bodenY) * Math.min(1, dt * 0.8);
		this.u.uBoden.value = this.bodenY;
		this.pflegeTauben(jetztBild, dt, ort, q.tauben);
	}

	pflegeTauben(jetztBild, dt, ort, zahl) {
		const g = this.taubenMesh.geometry, H = this.mitte || this.HEIMAT;
		const nah = ort && Math.hypot(ort.x - H.x, ort.z - H.z) < 140;
		if (!nah || !zahl || (!this.platziert && !this.platziere())) { g.instanceCount = 0; return; }
		g.instanceCount = zahl;
		const bodenNeu = jetztBild - this.taubenBoden > 2000; if (bodenNeu) this.taubenBoden = jetztBild;
		const P = this.tP.array, F = this.tF.array;
		for (let i = 0; i < zahl; i++) {
			const p = this.tauben[i];
			if (bodenNeu || !p.y) { const y = this.welt?.boden?.(p.x, p.z)?.y; if (Number.isFinite(y)) p.y = y; }
			const abstand = ort ? Math.hypot(ort.x - p.x, ort.z - p.z) : 99;
			let x = p.x, y = p.y, z = p.z, offen = 0;
			if (p.zustand === 'sitz') {
				p.ruhe -= dt;
				// Aufscheuchen: Spieler näher als 6 m (Auto und Heli dürfen etwas weiter weg sein, weil sie schneller kommen)
				if (abstand < 6 + Math.min(10, (ort.tempo || 0) * 0.5) && p.ruhe < 0) this.scheuche(p, ort);
				p.schlag += dt * 0.5; // pickt: leichtes Wippen kommt nur aus dem Ton der Phase, sonst bleibt sie still
			} else {
				p.t += dt; offen = 1;
				const aufstieg = Math.min(1, p.t / 2.5), landen = p.t > p.dauer - 3 ? Math.min(1, (p.t - (p.dauer - 3)) / 3) : 0;
				const w = p.bahnW + p.richtung * (p.t * 7 / p.bahnR);
				const bx = H.x + Math.cos(w) * p.bahnR, bz = H.z + Math.sin(w) * p.bahnR;
				const hoch = p.y + p.hoehe * (aufstieg * aufstieg * (3 - 2 * aufstieg)) * (1 - landen * landen * (3 - 2 * landen));
				const mixA = aufstieg * aufstieg * (3 - 2 * aufstieg), mixL = landen * landen * (3 - 2 * landen);
				x = (p.x + (bx - p.x) * mixA) * (1 - mixL) + p.x * mixL; z = (p.z + (bz - p.z) * mixA) * (1 - mixL) + p.z * mixL; y = hoch;
				// Blickrichtung aus der Bewegung
				const dx = x - p.px, dz = z - p.pz; if (dx * dx + dz * dz > 1e-6) p.yaw = Math.atan2(dx, dz);
				p.schlag += dt * 6.2831 * 7; if (landen > 0.7) offen = 1 - (landen - 0.7) / 0.3 * 0.7; // beim Aufsetzen Flügel langsam anlegen
				if (p.t >= p.dauer) { p.zustand = 'sitz'; p.ruhe = 4 + Math.random() * 3; }
			}
			p.px = x; p.pz = z;
			P.set([x, y, z, p.yaw], i * 4); F.set([p.schlag, offen, p.groesse], i * 3);
		}
		this.tP.needsUpdate = this.tF.needsUpdate = true;
	}
	// Eine Taube und ihre Nachbarn auffliegen lassen (Flucht von der Person weg, danach kurzes Kreisen am Markt)
	scheuche(auf, ort) {
		for (const p of this.tauben) {
			if (p.zustand !== 'sitz' || Math.hypot(p.x - auf.x, p.z - auf.z) > 16) continue;
			p.zustand = 'flug'; p.t = -Math.random() * 0.5; p.dauer = 16 + Math.random() * 14;
			const weg = Math.atan2(p.z - ort.z, p.x - ort.x); p.bahnW = weg - 0.2; p.yaw = Math.atan2(Math.sin(weg), Math.cos(weg));
			p.px = p.x; p.pz = p.z;
		}
	}
}
