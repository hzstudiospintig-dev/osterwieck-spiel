// Talwiese: die geheime Unterwelt. In der Nordwest-Ecke des Teichs (Richtung Lütgenrode) liegt ein zugewachsener Beton-Durchlass
// unter dem Feldweg – in Wahrheit eine Schleuse. Nur mit dem Boot: Gitter fährt hoch, das Boot gleitet hinein, der Schacht senkt
// das Wasser samt Boot 36 m tief ab (Boots-Aufzug, dabei frei umsehen). Unten rudert man selbst durch den Tunnel bis in die Halle (halle.js).
// Zurück: selbst durch den Tunnel in den Schacht rudern und dort stillhalten (das Wasser steigt), oder mit dem Glas-Aufzug zum Pumpenhäuschen.
// 12.12.: Durchlass kleiner und eingewachsen (Erdwall, Büsche), daneben der kleine Metallsteg wie an der echten Talwiese (Fotos von Ole).
// Lage: alles hängt am Durchlass (daten/talwiese.json). Schacht 14 m hinter dem Durchlass (Wasser oben bei y = -6), Tunnel 40 m
// Richtung Nordwest auf y = -42 (Wasser), Halle dahinter (Boden y = -41, 120 × 64 m, Decke 16 m).
import * as THREE from 'three';
import * as M from './modelle.js';
import { baueHalle } from './halle.js';
import { dreheY, zurueckY, winkelDiff } from './talwiese.js';
import { TUNNEL_B, TUNNEL_KANAL } from './modelle.js';
import { bandeTrifft } from './kartbahn.js';

const V3 = THREE.Vector3;
const SCHACHT_OBEN = -6, TIEFE = 36, TUNNEL = 40, HALLE_Y = -41, WASSER_UNTEN = SCHACHT_OBEN - TIEFE; // -42
const glatt = t => t * t * (3 - 2 * t);

export class Unterwelt {
	constructor(T) {
		this.T = T; const d = T.d.durchlass;
		this.r = d.r; this.D0 = new V3(d.x, T.W, d.z);
		this.NO = new V3(-Math.sin(d.r), 0, -Math.cos(d.r)); // vom Teich weg (Nordwest)
		this.S = this.D0.clone().addScaledVector(this.NO, 14);
		this.T0 = this.S.clone().addScaledVector(this.NO, 7);
		this.theta = Math.atan2(Math.cos(d.r), -Math.sin(d.r));
		this.H = this.T0.clone().addScaledVector(this.NO, TUNNEL + 60);
		this.beckenY = WASSER_UNTEN; this.maschine = 0;
		this.unten = false;
	}
	async baue() {
		const T = this.T, d = T.d;
		// Oberfläche: Durchlass und Pumpenhaus
		// 12.12.: Durchlass kleiner und flacher (kein „Bunker“ mehr): Öffnung 2,9 m breit, 1,4 m hoch, Krone 1,8 m über dem Wasser
		this.durchlass = M.baueDurchlass(); this.durchlass.gruppe.position.set(d.durchlass.x, T.W, d.durchlass.z); this.durchlass.gruppe.rotation.y = this.r; this.durchlass.gruppe.scale.set(0.8, 0.68, 1); T.gruppe.add(this.durchlass.gruppe);
		this.gitter = 0; this.gitterZiel = 0;
		for (const [lx, hx] of [[-1.95, 0.5], [1.95, 0.5]]) { const [ox, oz] = dreheY(this.r, lx, -0.6); T.blocker.push({ x: d.durchlass.x + ox, z: d.durchlass.z + oz, r: this.r, hx, hz: 0.9, obj: { mauer: [0, 0, 0, 0, T.W + 1.8], oben: T.W + 1.8 } }); }
		this.baueSteg(d.durchlass); this.baueGruetze(d.durchlass);
		this.getarnt = false; // Erdwall entsteht, sobald das Gelände dort geladen ist (update)
		const p = d.pumpenhaus;
		this.pumpe = M.bauePumpenhaus(); this.pumpe.gruppe.position.set(p.x, p.y, p.z); this.pumpe.gruppe.rotation.y = p.r; T.gruppe.add(this.pumpe.gruppe);
		// Fundament: das Häuschen steht seit 12.12. an der Uferkante, zur Wasserseite reicht der Betonsockel bis unter den Wasserspiegel
		const fund = new THREE.Mesh(new THREE.BoxGeometry(2.86, 2.2, 2.86).translate(0, -1.1, 0), new THREE.MeshStandardMaterial({ color: 0x8d8b80, roughness: 0.95 }));
		fund.receiveShadow = true; this.pumpe.gruppe.add(fund);
		T.blocker.push({ x: p.x, z: p.z, r: p.r, hx: 1.35, hz: 1.35, obj: { haus: true, oben: p.y + 2.8 } });
		// 14.12. (Ole steckte beim Rauskommen im Stegeländer): Austrittspunkt vor der Tür nur dort, wo kein Blocker (Geländer, Wall) ist
		const frei = (x, z) => !T.blocker.some(b => { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.r), s = Math.sin(b.r); return Math.abs(dx * c - dz * s) < b.hx + 0.4 && Math.abs(dx * s + dz * c) < b.hz + 0.4; });
		let vor = null;
		for (const [vx, vz] of [[0, 2.1], [-0.6, 2.1], [0.6, 2.1], [-1, 1.9], [0, 2.6], [-0.9, 2.6], [0.9, 2.6], [-1.4, 2.2], [0, 3.2], [-1.4, 3]]) { const [ox, oz] = dreheY(p.r, vx, vz); if (frei(p.x + ox, p.z + oz)) { vor = [ox, oz]; break; } }
		const [tx, tz] = vor || dreheY(p.r, 0, 2.1); this.pumpeVor = new V3(p.x + tx, p.y, p.z + tz); this.pumpeR = p.r;
		// unter Tage
		const u = this.gruppe = new THREE.Group(); u.name = 'unterwelt'; T.api.scene.add(u); u.visible = false;
		this.schacht = M.baueSchleusenkammer(); this.schacht.gruppe.position.set(this.S.x, SCHACHT_OBEN, this.S.z); this.schacht.gruppe.rotation.y = this.r; u.add(this.schacht.gruppe);
		this.schacht.setzeTiefe(0);
		this.tunnel = M.baueTunnel(TUNNEL); this.tunnel.gruppe.position.set(this.T0.x, WASSER_UNTEN, this.T0.z); this.tunnel.gruppe.rotation.y = this.r; u.add(this.tunnel.gruppe);
		this.halle = baueHalle(); this.halle.gruppe.position.set(this.H.x, HALLE_Y, this.H.z); this.halle.gruppe.rotation.y = this.theta; u.add(this.halle.gruppe);
		this.halle.gruppe.updateMatrixWorld(true);
		// Lichter der Halle in Weltkoordinaten
		this.hallenLichter = (this.halle.lichter || []).map(([x, y, z, farbe, staerke, weit]) => ({ p: this.inWelt(x, y, z), farbe, staerke, weit: weit || 25 }));
		// begehbare Flächen und Sperren der Halle (lokal)
		this.boeden = this.halle.boeden || [];
		this.kollision = this.halle.kollision || []; // samt Hafenbecken (nicht hineinlaufen), siehe halle.js
	}
	// Tarnung der Schleuse (12.12.): Erdwall mit Gras und Büschen hinter der Betonwand, vom Feldweg sieht man nur eine grüne Böschung;
	// die Betonfront mit Gitter und Weidenvorhang ist nur vom Wasser aus zu erkennen. Lokal: +z zum Wasser, −z zum Land (Feldweg).
	geladen(x, z) { const w = this.T.api.welt, K = w.K || 250, i = Math.floor(x / K), j = Math.floor(z / K); return w.kacheln?.get((i + 512) * 1024 + (j + 512))?.zustand === 'da'; }
	tarne(dl) {
		const T = this.T, W = T.W, top = W + 2.0, NX = 14, NZ = 10, pos = [], farbe = [], idx = [], c = new THREE.Color();
		const profil = (lx, lz) => { // Höhe des Walls über dem Wasser: oben flach, zu allen Seiten abfallend
			const hinten = THREE.MathUtils.clamp((lz + 4.4) / 3.2, 0, 1), seite = THREE.MathUtils.clamp((4.6 - Math.abs(lx)) / 1.7, 0, 1);
			return W - 1 + (top - W + 1) * Math.min(hinten, seite) ** 0.8;
		};
		for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
			const lx = -4.6 + 9.2 * i / NX, lz = -4.4 + 3.9 * j / NZ, [ox, oz] = dreheY(this.r, lx, lz), x = dl.x + ox, z = dl.z + oz;
			const y = Math.max(T.hoehe(x, z) - 0.04, profil(lx, lz)), n = Math.sin(x * 1.7) * Math.sin(z * 2.3);
			pos.push(x, y, z); c.setHex(0x55663a).lerp(new THREE.Color(0x6f7a3f), 0.5 + 0.5 * n); farbe.push(c.r, c.g, c.b);
			if (i < NX && j < NZ) { const a = j * (NX + 1) + i; idx.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2); }
		}
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(farbe, 3)); g.setIndex(idx); g.computeVertexNormals();
		const wall = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })); wall.receiveShadow = true; T.gruppe.add(wall);
		// Büsche auf und neben dem Wall (Richtung Feldweg dichter): je Busch drei, vier unregelmäßige Ballen, hellere und dunklere Grüntöne
		const busch = new THREE.IcosahedronGeometry(1, 2), bp = busch.attributes.position;
		for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), n = 1 + 0.16 * Math.sin(x * 5.1 + y * 3.7) * Math.sin(z * 4.3 - x * 2.2); bp.setXYZ(i, x * n, y * n * 0.8, z * n); }
		busch.computeVertexNormals();
		const stoff = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
		const orte = [[-3.6, -2.2, 1], [-1.9, -3.1, 1.1], [0, -2.6, 0.95], [1.8, -3.2, 1.1], [3.5, -2.1, 1], [-2.8, -0.9, 0.8], [2.9, -0.8, 0.8], [-0.9, -1.3, 0.75], [0.9, -1.5, 0.75], [-4.4, -0.4, 0.85], [4.5, -0.3, 0.85]];
		const ballen = []; let zz = 1;
		const zf = () => { zz = (zz * 16807) % 2147483647; return zz / 2147483647; };
		for (const [lx, lz, s] of orte) for (let k = 0; k < 4; k++) ballen.push([lx + (zf() - 0.5) * 1.3 * s, lz + (zf() - 0.5) * 1.0 * s, s * (0.42 + zf() * 0.3)]);
		const b = new THREE.InstancedMesh(busch, stoff, ballen.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
		ballen.forEach(([lx, lz, s], i) => {
			const [ox, oz] = dreheY(this.r, lx, lz), x = dl.x + ox, z = dl.z + oz, y = Math.max(T.hoehe(x, z), profil(lx, lz));
			m.compose(new V3(x, y + s * 0.55, z), q.setFromEuler(e.set(zf() * 0.4, zf() * 6.3, 0)), new V3(s * 1.1, s, s * 1.05)); b.setMatrixAt(i, m);
			b.setColorAt(i, new THREE.Color().setHSL(0.22 + zf() * 0.06, 0.42 + zf() * 0.15, 0.2 + zf() * 0.1));
		});
		b.castShadow = true; b.receiveShadow = true; T.gruppe.add(b);
	}
	// Steg wie an der echten Talwiese (Fotos von Ole, 12.12.): kleiner Metallsteg auf Stelzen mit Gitterrost und Geländer, ragt nur etwas in
	// den Teich, neben dem Durchlass auf der Baumseite. Begehbar (stegBoden), das Geländer hält einen auf (Blocker).
	baueSteg(dl) {
		const T = this.T, W = T.W, L = 2.8, B = 1.3, Y = W + 0.75, lx0 = 4.7, lz0 = -0.6; // Steg lokal: x lx0 ± B/2, z lz0 … lz0 + L
		const g = new THREE.Group(); g.position.set(dl.x, 0, dl.z); g.rotation.y = this.r; T.gruppe.add(g);
		const stahl = new THREE.MeshStandardMaterial({ color: 0x3b3f3c, roughness: 0.6, metalness: 0.55 }), rost = new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.85, metalness: 0.3 });
		const rohr = (a, b, rad, stoff) => { const v = new V3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, v.length(), 7), stoff); m.position.copy(a).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), v.normalize()); m.castShadow = true; g.add(m); };
		const P = (x, y, z) => new V3(lx0 + x, y, lz0 + z);
		// Rost: Gitter als Textur (Streifen), Rahmen aus Winkelstahl
		const c = document.createElement('canvas'); c.width = c.height = 64; const k = c.getContext('2d'); k.fillStyle = '#2c2f2d'; k.fillRect(0, 0, 64, 64); k.fillStyle = '#6d6f68'; for (let i = 0; i < 64; i += 8) { k.fillRect(i, 0, 3, 64); k.fillRect(0, i, 64, 2); }
		const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(B * 3, L * 3); tex.colorSpace = THREE.SRGBColorSpace;
		const rost2 = new THREE.Mesh(new THREE.BoxGeometry(B, 0.05, L), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, metalness: 0.4 })); rost2.position.copy(P(0, Y, L / 2)); rost2.castShadow = rost2.receiveShadow = true; g.add(rost2);
		for (const sx of [-B / 2, B / 2]) rohr(P(sx, Y - 0.04, 0), P(sx, Y - 0.04, L), 0.035, stahl);
		// Stelzen bis in den Schlamm, Querstreben
		for (const z of [0.15, L / 2, L - 0.1]) for (const sx of [-B / 2 + 0.05, B / 2 - 0.05]) rohr(P(sx, W - 1.4, z), P(sx, Y, z), 0.04, rost);
		for (const z of [0.15, L - 0.1]) rohr(P(-B / 2 + 0.05, W + 0.1, z), P(B / 2 - 0.05, Y - 0.1, z), 0.018, rost);
		// Geländer: Pfosten, Handlauf, Knieleiste an drei Seiten (zur Landseite offen)
		const gl = [[-B / 2, 0.05], [-B / 2, L], [B / 2, L], [B / 2, 0.05]];
		for (const [x, z] of gl) rohr(P(x, Y, z), P(x, Y + 1.0, z), 0.024, stahl);
		for (let i = 0; i < 3; i++) { const [x0, z0] = gl[i], [x1, z1] = gl[i + 1]; for (const h of [1.0, 0.5]) rohr(P(x0, Y + h, z0), P(x1, Y + h, z1), 0.02, stahl); }
		this.steg = { lx0, lz0, L, B, Y };
		for (const [x, z, hx, hz] of [[-B / 2, L / 2, 0.06, L / 2], [B / 2, L / 2, 0.06, L / 2], [0, L, B / 2, 0.06]]) { // Geländer als Sperre
			const [ox, oz] = dreheY(this.r, lx0 + x, lz0 + z); T.blocker.push({ x: dl.x + ox, z: dl.z + oz, r: this.r, hx, hz, obj: { mauer: [0, 0, 0, 0, Y + 1], oben: Y + 1 } });
		}
	}
	stegBoden(x, z, y) {
		const s = this.steg; if (!s || y === undefined || y < s.Y - 0.9) return null;
		const [lx, lz] = zurueckY(this.r, x - this.D0.x, z - this.D0.z);
		return Math.abs(lx - s.lx0) < s.B / 2 && lz > s.lz0 - 0.3 && lz < s.lz0 + s.L ? { y: s.Y + 0.025, b: 1 } : null;
	}
	// Wasserlinsen (Entengrütze) in der Ecke vor Durchlass und Steg (Foto 6): grüne Punkte auf dem Wasser, nach außen ausdünnend
	baueGruetze(dl) {
		const c = document.createElement('canvas'); c.width = c.height = 512; const k = c.getContext('2d');
		let zz = 5; const zf = () => (zz = (zz * 16807) % 2147483647) / 2147483647;
		for (let i = 0; i < 9000; i++) {
			const w = zf() * 6.283, d = Math.sqrt(zf()) * 250, dicht = 1 - d / 250;
			if (zf() > dicht * 1.25) continue;
			k.fillStyle = `hsl(${78 + zf() * 18}, ${45 + zf() * 20}%, ${28 + zf() * 18}%)`;
			k.beginPath(); k.arc(256 + Math.cos(w) * d, 256 + Math.sin(w) * d, 1.2 + zf() * 2.2, 0, 7); k.fill();
		}
		const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
		const m = new THREE.Mesh(new THREE.CircleGeometry(9, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.25, roughness: 0.9, depthWrite: false }));
		const [ox, oz] = dreheY(this.r, 0.8, 5.5); m.position.set(dl.x + ox, this.T.W + 0.015, dl.z + oz); m.renderOrder = 3; m.receiveShadow = true;
		this.T.gruppe.add(m);
	}
	// ---------- Koordinaten ----------
	inWelt(lx, ly, lz) { const [x, z] = dreheY(this.theta, lx, lz); return new V3(this.H.x + x, HALLE_Y + ly, this.H.z + z); }
	lokal(x, z) { return zurueckY(this.theta, x - this.H.x, z - this.H.z); }
	schachtLokal(x, z) { return zurueckY(this.r, x - this.S.x, z - this.S.z); }
	schachtWelt(lx, lz) { const [x, z] = dreheY(this.r, lx, lz); return new V3(this.S.x + x, 0, this.S.z + z); }
	tunnelLokal(x, z) { return zurueckY(this.r, x - this.T0.x, z - this.T0.z); }
	inHalle(p) { if (p.y > HALLE_Y + 17 || p.y < HALLE_Y - 4) return false; const [lx, lz] = this.lokal(p.x, p.z); return this.halle.imRaum(lx, lz, 0.5); } // alle Räume der Halle (Zentrale, Gänge, Kartbahn, Stunthalle …)
	inSchacht(p) { if (p.y > SCHACHT_OBEN + 5 || p.y < WASSER_UNTEN - 3) return false; const [lx, lz] = this.schachtLokal(p.x, p.z); return Math.abs(lx) < 3.3 && Math.abs(lz) < 7.3; }
	inTunnel(p) { if (p.y > WASSER_UNTEN + 7 || p.y < WASSER_UNTEN - 3) return false; const [lx, lz] = this.tunnelLokal(p.x, p.z); return Math.abs(lx) < TUNNEL_B + 0.3 && lz < 0.6 && lz > -TUNNEL - 0.6; }
	// Nur in der Nähe der Anlage gilt die Unterwelt. Fix 14.12.: Gelände westlich der Stadt liegt unter Welthöhe −1,5 / −12 m;
	// dort hielt die Sichtprüfung jeden Punkt für Fels (Kamera klebte am Kopf) und blockiert() sperrte alles.
	nah(x, z) { return Math.hypot(x - this.H.x, z - this.H.z) < 400; }
	unterTage(p) { return p.y < -4 && this.nah(p.x, p.z) && (this.inHalle(p) || this.inSchacht(p) || this.inTunnel(p) || !!this.T.luke?.imSchacht(p)); } // 14.12.: auch der Schacht zur Bodenluke
	// Wasser unter Tage, auf dem das Boot fährt: Schacht (unten), Tunnel, Hafenbecken der Halle
	wasserUnten(x, z, rand = 0) {
		if (this.imBecken(x, z, rand)) return true;
		const [sx, sz] = this.schachtLokal(x, z); if (Math.abs(sx) < 2.45 - rand && sz > -7.6 && sz < 6.3 - rand) return true;
		const [tx, tz] = this.tunnelLokal(x, z); if (Math.abs(tx) < 2.3 - rand && tz < 0.8 && tz > -TUNNEL - 1.2) return true;
		const [hx, hz] = this.lokal(x, z); return hx > -61.5 && hx < -58 && Math.abs(hz) < 2.3 - rand; // Übergang Tunnel → Becken
	}
	imSchachtUnten(x, z) { const [sx, sz] = this.schachtLokal(x, z); return Math.abs(sx) < 2.6 && sz > -4.6 && sz < 6.4; }
	imBecken(x, z, rand = 0) { const [lx, lz] = this.lokal(x, z); return lx > -59.6 + rand && lx < -34.4 - rand && Math.abs(lz) < (lx < -50 ? 2.4 : 4.4) - rand; } // vorne (am Portal) schmal: Stege links und rechts
	// Tunnel zwischen Schleusenkammer und Halle (samt Wänden), ohne die Kammer selbst
	imTunnelRaum(x, z) { const [tx, tz] = this.tunnelLokal(x, z); return Math.abs(tx) < TUNNEL_B + 0.6 && tz < 0.6 && tz > -TUNNEL; }
	// zu Fuß im Wasser unter Tage (Kanal, Kammer, Becken)?
	imWasser(p) { return p.y < WASSER_UNTEN + 0.45 && p.y > WASSER_UNTEN - 3 && this.wasserUnten(p.x, p.z, -0.3); }
	// nächste trockene, freie Stelle (Fahrweg, Steg, Kai) im Umkreis: zum Aussteigen aus dem Boot und zum Herausklettern
	trockenBei(x, z, weit = 12) {
		const frei = (px, pz) => {
			if (this.wasserUnten(px, pz, -0.45)) return null;
			const g = this.boden(px, pz, HALLE_Y + 0.3); if (!g || Math.abs(g.y - HALLE_Y) > 0.3) return null;
			const ich = this.T.api.ich, alt = ich.pos.y; ich.pos.y = HALLE_Y; // Prüfen wie jemand, der dort steht (nicht im Wasser)
			const b = this.blockiert(px, pz, 0.45); ich.pos.y = alt;
			return b ? null : { x: px, y: g.y, z: pz };
		};
		for (let d = 0.8; d <= weit; d += 0.4) for (let k = 0; k < 24; k++) { const w = k / 24 * Math.PI * 2, p = frei(x + Math.sin(w) * d, z + Math.cos(w) * d); if (p) return p; }
		return null;
	}

	// ---------- Boden, Kollision, Sicht (main.js über talwiese.js) ----------
	boden(x, z, y) {
		if (y === undefined || y > -1.5 || !this.nah(x, z)) return null;
		const p = { x, y, z };
		if (this.inSchacht(p)) return { y: WASSER_UNTEN, b: 1 }; // Schleusenkammer: nur Wasser
		if (this.imTunnelRaum(x, z)) { const [tx] = this.tunnelLokal(x, z); return { y: Math.abs(tx) < TUNNEL_KANAL ? WASSER_UNTEN : HALLE_Y, b: 1 }; } // Tunnel: Kanal (Wasser) und Fahrwege auf Hallenhöhe
		if (y > -12) return null;
		const [lx, lz] = this.lokal(x, z);
		const best = this.halle.bodenLokal(lx, lz, y - HALLE_Y); // Räume, Becken, Gruben, Rampen, Podeste: halle.js
		if (best === null) return null;
		return { y: HALLE_Y + best, b: 1 };
	}
	// y (14.12.): Höhe dessen, der fragt (Hubschrauber im Hangar, auch die abgestellten); ohne y zählt wie bisher die eigene Figur
	blockiert(x, z, r, y) {
		const ich = this.T.api.ich, eigen = y === undefined, py = eigen ? ich.pos.y : y;
		if (py > -12 || !(eigen ? this.nah(ich.pos.x, ich.pos.z) : this.nah(x, z))) return undefined;
		const nass = eigen && this.imWasser(ich.pos);
		// Nachbesserung 14.12.: geholte Welt-Fahrzeuge (V-Menü) dürfen nicht ins Labor, in die Spielhalle, die Ball-Arena und auf die Kartbahn
		// (dieselben Fahrverbot-Zonen wie beim Fuhrpark, dazu Arena und Kartbahn-Halle); r ≥ 1 ohne eigenen Modus = Probe für einen Stellplatz
		// 15.12.2026 (Ole): keine Fahrverbotszonen mehr – alle Fahrzeuge kommen in alle Hallen. Nur die Banden der Kartbahn gelten auch für geholte Welt-Fahrzeuge.
		if (eigen && ich.imAuto >= 0) { const [vx, vz] = this.lokal(x, z); if (bandeTrifft(vx, vz, Math.min(r, 0.9))) return WAND; }
		if (this.imTunnelRaum(x, z)) { // Tunnel: Wände, Stirnwand an der Schleuse, Kanalkante
			const [tx, tz] = this.tunnelLokal(x, z), ax = Math.abs(tx);
			if (ax > TUNNEL_B - r) return WAND;
			if (ax >= TUNNEL_KANAL && tz > -r - 0.05) return WAND; // Stirnwand neben dem Tor
			if (!nass && ax < TUNNEL_KANAL + r * 0.6) return WAND; // nicht ins Wasser laufen oder fahren
			return null;
		}
		const [lx, lz] = this.lokal(x, z);
		if (lx < -58 && lx > -60.6 && Math.abs(lz) < TUNNEL_B + 1) { // Portal zum Tunnel: Seitenwände, sonst nur die Beckenkanten
			if (Math.abs(lz) > TUNNEL_B - r) return WAND;
			if (!nass && Math.abs(lz) < TUNNEL_KANAL + r * 0.6) return WAND;
			if (lx <= -60) return null;
		} else if (!this.raumFrei(lx, lz, r + (r < 0.5 ? 0.4 : 0.15))) return this.halle.imRaum(lx, lz, 2) ? WAND : (this.inSchacht(ich.pos) || this.inTunnel(ich.pos) ? null : WAND);
		const fy = py - HALLE_Y;
		for (const k of this.kollision) {
			if (lx < k[0] - r || lx > k[2] + r || lz < k[1] - r || lz > k[3] + r) continue;
			const unter = k[5] ?? 0;
			if (nass && k.becken) continue; // im Becken: Kante hält nicht fest
			if (unter < fy + 1.7 && k[4] > fy + 0.36) return WAND;
		}
		// abgestellte Fahrzeuge (Karts, Golfkarts, Buggys, Stapler …) sind für Figuren zu Fuß und geholte Welt-Fahrzeuge fest; wer selbst im Fuhrpark-Fahrzeug sitzt, rammt sie (fahrzeuge_unten.js)
		if (eigen && (!this.T.modus || ich.imAuto >= 0)) { const F = this.T.spiele?.fuhrpark; const b = F?.blockiert(lx, lz, r, fy); if (b) return WAND; }
		return null;
	}
	autoVerbot() { return false; } // 15.12.2026: gibt es nicht mehr
	// Steht ein Körper mit Radius m (Mitte lx/lz) ganz in den Räumen? Mitte und acht Punkte im Abstand m müssen in irgendeinem Raum liegen
	// (ein Abstand zur Wand je Raum ließ an jeder Tür einen schmalen Spalt, Fahrzeuge blieben dort unsichtbar hängen).
	raumFrei(lx, lz, m) {
		const h = this.halle;
		if (!h.imRaum(lx, lz)) return false;
		const d = m * 0.7071;
		return h.imRaum(lx + m, lz) && h.imRaum(lx - m, lz) && h.imRaum(lx, lz + m) && h.imRaum(lx, lz - m) && h.imRaum(lx + d, lz + d) && h.imRaum(lx - d, lz + d) && h.imRaum(lx + d, lz - d) && h.imRaum(lx - d, lz - d);
	}
	sicht(x, y, z) {
		if (y > -1.5 || !this.nah(x, z)) return undefined;
		const p = new V3(x, y, z);
		if (this.inHalle(p)) { const [lx, lz] = this.lokal(x, z), ly = y - HALLE_Y; return !this.halle.sichtFrei(lx, ly, lz); }
		if (this.inSchacht(p)) { const [lx, lz] = this.schachtLokal(x, z); return !(Math.abs(lx) < 2.8 && Math.abs(lz) < 6.8 && y < SCHACHT_OBEN + 3.6); }
		if (this.inTunnel(p)) { const [lx] = this.tunnelLokal(x, z); return !(Math.abs(lx) < TUNNEL_B - 0.4 && y < WASSER_UNTEN + 5.5); }
		return true;
	}
	wasserTon(kam) { return this.inSchacht(kam) || this.inTunnel(kam) ? 1 : this.inHalle(kam) ? 0.35 : 0; }

	// ---------- Boot an Schleuse und Tunnelportal ----------
	pruefeBoot(boot, dt = 0.016) {
		if (boot.fahrt) return;
		const bug = new V3(boot.pos.x + Math.sin(boot.r) * boot.halbe, 0, boot.pos.z + Math.cos(boot.r) * boot.halbe);
		if (boot.ort === 'teich') { // erst ganz nah: Gitter hebt sich; Auslösen erst, wenn der Bug im Durchlass steckt
			const [lx, lz] = zurueckY(this.r, bug.x - this.D0.x, bug.z - this.D0.z), hinein = Math.cos(winkelDiff(boot.r, this.r + Math.PI));
			this.gitterZiel = (Math.abs(lx) < 2 && lz < 3.2 && lz > -2 && hinein > 0.5) || (Math.abs(lx) < 1.3 && lz < 0.6) ? 1 : 0; // steckt der Bug schon im Durchlass, bleibt das Gitter oben (sonst klemmt das Boot)
			if (this.gitterZiel && this.gitter > 0.85 && lz < -0.6 && Math.abs(lx) < 0.9 && hinein > 0.6 && boot.v > 0.1) this.starteRunter(boot);
		} else if (boot.ort === 'halle') { // im Schacht stillhalten: das Wasser steigt
			if (!this.imSchachtUnten(boot.pos.x, boot.pos.z)) boot.warDraussen = true; // erst nach einem Ausflug in den Tunnel wieder nach oben
			const drin = boot.warDraussen && this.imSchachtUnten(boot.pos.x, boot.pos.z) && this.imSchachtUnten(bug.x, bug.z) && Math.abs(boot.v) < 0.45;
			boot.schachtZeit = drin ? (boot.schachtZeit || 0) + dt : 0;
			if (boot.schachtZeit > 1.6) { boot.schachtZeit = 0; boot.warDraussen = false; this.starteRauf(boot); }
		}
	}
	// Fahrrinne im Durchlass (12.12. abends): Teich-Wasser endet vor der Betonfront; bei offenem Gitter darf das Boot 3 m hinein, damit der Bug die Schleuse auslöst
	durchfahrt(x, z) {
		if (this.gitter < 0.5) return false;
		const [lx, lz] = zurueckY(this.r, x - this.D0.x, z - this.D0.z);
		return Math.abs(lx) < 1.1 && lz > -3 && lz < 2.5;
	}
	bootHinweis(boot) {
		if (boot.ort === 'teich') { const [lx, lz] = zurueckY(this.r, boot.pos.x - this.D0.x, boot.pos.z - this.D0.z); if (Math.abs(lx) < 3 && lz > -1 && lz < 6) return this.gitter > 0.5 ? 'Das Gitter hebt sich … ganz hinein rudern' : 'Ein alter, zugewachsener Durchlass …'; }
		if (boot.ort === 'halle') {
			if (this.imSchachtUnten(boot.pos.x, boot.pos.z)) return boot.warDraussen ? 'Im Schacht stillhalten: die Schleuse hebt dich nach oben' : 'Das Tor ist offen · W: durch den Tunnel in die Halle';
			const [tx, tz] = this.tunnelLokal(boot.pos.x, boot.pos.z); if (Math.abs(tx) < 3 && tz < 1 && tz > -TUNNEL - 1) return 'Tunnel · vorwärts in die Halle, zurück zur Schleuse';
			const [lx] = this.lokal(boot.pos.x, boot.pos.z); if (lx < -48) return 'Zurück nach oben: durch den Tunnel in den Schacht rudern'; if (lx > -42) return 'Am Steg anlegen und aussteigen (E) · Aufzug nach oben';
		}
		return '';
	}
	starteRunter(boot) {
		const T = this.T;
		boot.fahrt = { art: 'runter', t: 0, text: '' }; boot.v = 0.8; boot.w = 0;
		T.ton.zisch(0.6, 1.4);
		T.blende(true, 0.55, () => {
			const p = this.schachtWelt(0, 3.6);
			boot.stellAuf(p.x, SCHACHT_OBEN, p.z, this.r + Math.PI, 'fahrt'); boot.fahrt.t = 0; boot.fahrt.phase = 'schacht';
			this.schacht.setzeTiefe(0);
			T.blende(false, 0.8);
		});
		boot.fahrt.phase = 'einfahrt';
	}
	starteRauf(boot) {
		const T = this.T;
		boot.fahrt = { art: 'rauf', t: 0, phase: 'heben', text: 'Die Schleuse schließt … das Wasser steigt', x0: boot.pos.x, z0: boot.pos.z, r0: boot.r }; boot.ort = 'fahrt'; boot.v = 0; boot.w = 0;
		this.schacht.setzeTiefe(1); T.ton.klonk(1);
	}
	// läuft beim Ruderer jedes Bild, solange boot.fahrt gesetzt ist
	fahre(boot, dt) {
		const T = this.T, f = boot.fahrt; f.t += dt;
		const setze = (p, r) => { boot.pos.copy(p); if (r !== undefined) boot.r = r; };
		if (f.art === 'runter') {
			if (f.phase === 'einfahrt') { // vor der Blende: weiter in den Durchlass hinein
				boot.pos.x += Math.sin(boot.r) * 1.2 * dt; boot.pos.z += Math.cos(boot.r) * 1.2 * dt; return;
			}
			if (f.phase === 'schacht') {
				const lz = 3.6 - 1.6 * glatt(Math.min(1, f.t / 2.2)), p = this.schachtWelt(0, lz);
				let tiefe = 0;
				if (f.t > 2.2 && !f.zu) { f.zu = true; T.ton.klonk(0.9); f.text = 'Die Schleuse schließt … das Wasser sinkt'; }
				if (f.t > 3) { tiefe = glatt(Math.min(1, (f.t - 3) / 9)); this.maschine = tiefe < 1 ? 1 : 0; }
				this.schacht.setzeTiefe(tiefe);
				setze(p.setY(SCHACHT_OBEN - TIEFE * tiefe), this.r + Math.PI); boot.v = 0;
				if (f.t > 12.4) { // unten: Tor offen, ab hier rudert man selbst
					boot.fahrt = null; boot.ort = 'halle'; boot.v = 0; boot.warDraussen = false; this.maschine = 0; T.ton.klonk(1); T.ton.zisch(0.7, 1.6);
					T.api.kurzTipp('Das Tor ist offen. Rudere durch den Tunnel.', 3500);
				}
				return;
			}
		}
		if (f.phase === 'heben') {
			const [sx, sz] = this.schachtLokal(f.x0, f.z0), a = glatt(Math.min(1, f.t / 2)), p = this.schachtWelt(sx * (1 - a), sz + (1.5 - sz) * a); // in die Mitte gleiten
			const tiefe = 1 - glatt(Math.min(1, Math.max(0, f.t - 1.5) / 9));
			this.maschine = tiefe > 0 && f.t > 1.5 ? 1 : 0;
			this.schacht.setzeTiefe(tiefe); setze(p.setY(SCHACHT_OBEN - TIEFE * tiefe), f.r0 + winkelDiff(this.r, f.r0) * a);
			if (f.t > 10.5 && !f.raus) {
				f.raus = true; this.maschine = 0; T.ton.zisch(0.5, 1.2);
				T.blende(true, 0.6, () => {
					const [ox, oz] = dreheY(this.r, 0, 2.6);
					boot.stellAuf(this.D0.x + ox, T.W, this.D0.z + oz, this.r, 'teich'); boot.v = 1.1; boot.fahrt = null; this.gitter = 1; this.gitterZiel = 0;
					T.blende(false, 0.8);
				});
			}
		}
	}

	// ---------- Aufzug (Halle → Pumpenhäuschen) und Pumpenhaus-Tür ----------
	angebot(p) {
		if (p.y < -15) {
			const a = this.inWelt(this.halle.aufzug.x, 0, this.halle.aufzug.z), d = Math.hypot(p.x - a.x, p.z - a.z);
			if (d < 2.4 && Math.abs(p.y - a.y) < 1.5) return { abstand: d, text: 'Aufzug nach oben', tue: () => this.fahreAufzug() };
			return null;
		}
		const d = Math.hypot(p.x - this.pumpeVor.x, p.z - this.pumpeVor.z);
		if (d < 1.6) return { abstand: d, text: 'Stahltür', tue: () => this.T.api.kurzTipp('Abgeschlossen. „Betreten verboten – Pumpwerk“. Komisch, die Tür ist nagelneu …', 3800) };
		return null;
	}
	fahreAufzug() {
		const T = this.T;
		T.setzeModus({ art: 'aufzug', von: this, t: 0 });
		T.ton.ding(); T.ton.zisch(0.4, 1);
		T.blende(true, 0.9, () => {
			const ich = T.api.ich;
			ich.pos.copy(this.pumpeVor); ich.blick = T.api.kam.gier = this.pumpeR; ich.vy = 0;
			T.modus = null; T.ton.ding();
			T.api.kurzTipp('Das Pumpenhäuschen. Niemand hat etwas gesehen.', 3200);
			T.blende(false, 1);
		});
	}
	steuere(dt) { const ich = this.T.api.ich; ich.tempo = 0; ich.figur.gruppe.position.copy(ich.pos); ich.figur.bewege(dt, 0); }
	tipp() { return 'Aufzug fährt …'; }

	// ---------- Licht unter Tage ----------
	licht(kam) {
		const T = this.T, unten = this.unterTage(kam), a = T.api;
		if (unten) {
			a.sonne.intensity = 0; a.sonne.castShadow = false;
			a.himmelLicht.color.set(0xfff3e6); a.himmelLicht.groundColor.set(0x4a4744); // warmweißes Grundlicht (Halle: dunkles Holz, Schwarz, Sichtbeton)
			a.himmelLicht.intensity = this.inHalle(kam) ? 1.3 : 0.85; // Tunnel und Kammer etwas heller (12.12. abends: Fahrwege sichtbar)
			if (a.scene.fog) { a.scene.fog.color.set(0x0a0e14); }
		} else if (this.unten) { // gerade wieder oben: Tageslicht sofort neu rechnen
			a.tageszeit()?.update(performance.now(), null, true);
			a.welt.qualitaet?.(a.welt.letzteStufe);
		}
		// 12.12.: die weite Außenfläche der Welt (welt_amt.js, olivgrün, liegt 3 m unter dem tiefsten Gelände ≈ Galeriehöhe) schnitt als
		// „Zwischenboden“ durch die Halle und verdeckte den Galerieboden: unter Tage ausblenden
		if (a.welt?.aussen) a.welt.aussen.visible = !(unten || (a.ich && this.unterTage(a.ich.pos)));
		this.unten = unten;
	}

	update(dt, jetzt) {
		const T = this.T, kam = T.api.camera.position, t = T.zeit;
		// Nie stecken bleiben (Ole 12.12.): wer zu Fuß ins Wasser gerät (Kanal, Kammer, Becken), klettert nach kurzer Zeit am nächsten Weg heraus
		const ich = T.api.ich;
		if (ich && ich.imAuto < 0 && !T.lenkt() && this.imWasser(ich.pos)) {
			this.nass = (this.nass || 0) + dt;
			if (this.nass > 0.9) { this.nass = 0; const z = this.trockenBei(ich.pos.x, ich.pos.z, 16); if (z) { ich.pos.set(z.x, z.y, z.z); ich.vy = 0; T.api.kurzTipp('Aus dem Wasser geklettert.'); } }
		} else this.nass = 0;
		if (!this.getarnt && this.geladen(T.d.durchlass.x, T.d.durchlass.z)) { this.getarnt = true; this.tarne(T.d.durchlass); }
		const unten = this.unterTage(kam) || (T.modus?.art === 'boot' && T.modus.von.fahrt?.phase === 'schacht');
		const vonOben = !unten && !!T.luke?.zeigtHalle(kam); // 14.12.: Blick von oben durch die offene Bodenluke in den Hangar
		this.gruppe.visible = unten || kam.y < -3 || vonOben;
		// Oberflächen-Gruppen unter Tage ausblenden (spart Zeichnen)
		for (const g of [T.natur.gruppe, T.wald.gruppe, T.sitzecke.gruppe]) g.visible = !unten;
		// Durchlass-Gitter
		this.gitter += (this.gitterZiel - this.gitter) * Math.min(1, dt * 1.2);
		this.durchlass.oeffne(this.gitter);
		// Fahrt des Bootes (nur beim Ruderer)
		const boot = T.boot; // meins, sonst eins auf Fahrt
		for (const b of T.boote) if (b.fahrt && T.modus?.von === b && T.modus.sitz === 0) this.fahre(b, dt);
		if (this.gruppe.visible) {
			{ const [kx, kz] = this.lokal(kam.x, kam.z); this.halle.update?.(t, dt, kx, kz, T.api.welt.letzteStufe?.name === 'ultra'); } // nur nahe Bereiche zeichnen, Extras auf Ultra
			if (vonOben) for (const b of this.halle.bereiche) if (b.name !== 'hangar') b.g.visible = false; // von oben sieht man nur den Hangar
			this.schacht.update?.(t, dt);
			if (!boot.fahrt && !(boot.fremd)) this.schacht.setzeTiefe(boot.ort === 'halle' ? 1 : 0);
			if (this.inHalle(kam)) for (const l of this.hallenLichter) T.licht.push(l);
			else if (this.inSchacht(kam) || this.inTunnel(kam)) T.licht.push({ p: boot.pos.clone().setY(boot.pos.y + 3.2), farbe: 0x9fe8ff, staerke: 14, weit: 16 }, { p: kam.clone(), farbe: 0xffffff, staerke: 3, weit: 8 });
		}
		// Gegenüber: Fahrt eines Mitspielers → Schacht mitbewegen (Tiefe aus der Höhe des Bootes)
		if (boot.fremd && boot.ort === 'fahrt' && this.inSchacht(boot.pos)) this.schacht.setzeTiefe(THREE.MathUtils.clamp((SCHACHT_OBEN - boot.pos.y) / TIEFE, 0, 1));
	}
	stand() { }
}
const WAND = { wand: true };
