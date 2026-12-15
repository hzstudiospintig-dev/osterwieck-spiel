// Fallschirmsprung (15.12.2026, Auftrag 9, Wunsch Ole): aus Hubschrauber oder Flugzeug abspringen (E in der Luft, ab 30 m über Grund),
// Freifall mit Luftwiderstand (Endgeschwindigkeit ~200 km/h, mit W/S/A/D etwas „tracken“), Schirm öffnen mit Leertaste / Controller A /
// Sprung-Knopf (sonst öffnet er von selbst 80 m über Grund), Gleitschirm lenkbar: A/D drehen, W schneller (sinkt mehr), S bremsen
// (kurz vor dem Boden S = Landung abfangen). Sinken unter dem Schirm ~5 m/s, Vorwärts ~9 m/s. Landung mit zu viel Tempo = Stolpern.
// Mehrspieler: hängt sich als Teil an die Talwiese (Feld tw.fsch = [Phase 1 Freifall / 2 Schirm, Richtung]); Mitspieler sehen Schirm und Haltung.
import * as THREE from 'three';

const G = 9.81, V_END = 55, K_FREI = G / (V_END * V_END);   // Freifall: a = g − k·|v|·v → Endgeschwindigkeit 55 m/s ≈ 200 km/h
const SINK = 5, VOR = 9, OEFFNEN = 1.8, AUTO_OEFFNEN = 80, MIN_HOEHE = 30;

// Gleitschirm (Ram-Air): 9 Zellen im Bogen, rot/weiß/gelb, Leinen zum Gurt. Ursprung = Gurt am Rücken der Figur.
function baueSchirm() {
	const g = new THREE.Group(), dach = new THREE.Group(); dach.position.y = 5.2; g.add(dach);
	const farben = [0xd9302c, 0xf2efe6, 0xf2b705, 0xd9302c, 0xf2efe6, 0xd9302c, 0xf2b705, 0xf2efe6, 0xd9302c];
	const R = 8.5, N = 9, pkte = [];
	for (let i = 0; i < N; i++) {
		const th = (i - (N - 1) / 2) / ((N - 1) / 2) * 0.5, x = Math.sin(th) * R, y = Math.cos(th) * R - R;
		const zelle = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.42, 3.1), new THREE.MeshStandardMaterial({ color: farben[i], roughness: 0.8, side: THREE.DoubleSide }));
		zelle.position.set(x, y, 0); zelle.rotation.z = -th; zelle.castShadow = true; dach.add(zelle);
		for (const zz of [-1.2, 0, 1.2]) pkte.push(new THREE.Vector3(x - Math.sin(th) * 0.2, y + 5.2 - Math.cos(th) * 0.2, zz));
	}
	const pos = []; for (const p of pkte) pos.push(p.x < 0 ? -0.22 : 0.22, 0, 0.05, p.x, p.y, p.z);
	const leinen = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.LineBasicMaterial({ color: 0x333333, transparent: true, opacity: 0.7 }));
	g.add(leinen);
	// Steuerleinen-Griffe und Gurtzeug-Packsack
	const sack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.18), new THREE.MeshStandardMaterial({ color: 0x222a33, roughness: 0.9 })); sack.position.set(0, -0.2, -0.18); g.add(sack);
	return { gruppe: g, dach };
}
// nur der Packsack auf dem Rücken (Freifall)
function bauePack() { const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.22), new THREE.MeshStandardMaterial({ color: 0x222a33, roughness: 0.9 })); return m; }

export class Fallschirm {
	// api: { scene, ich, kam, grund, steuer, kurzTipp, landen(tempo), andere }
	constructor(api) {
		this.api = api; this.phase = 0; // 0 aus, 1 Freifall, 2 Schirm
		this.v = new THREE.Vector3(); this.t = 0; this.auf = 0;
		this.schirm = baueSchirm(); this.schirm.gruppe.visible = false; api.scene.add(this.schirm.gruppe);
		this.pack = bauePack(); this.pack.visible = false; api.scene.add(this.pack);
		this.fremd = new Map(); // Kennung → Schirm eines Mitspielers
	}
	get aktiv() { return this.phase > 0; }
	ueberGrund(x, y, z) { const g = this.api.grund.boden(x, z, y, 60); return g ? y - g.y : 1e9; }
	kannSpringen(a) { return a && a.istHeli && !a.amBoden && this.ueberGrund(a.pos.x, a.pos.y, a.pos.z) > MIN_HOEHE; }
	// nach dem Aussteigen aus dem Fluggerät a: Startort und -tempo übernehmen
	starte(a) {
		const { ich } = this.api, s = Math.sin(a.richtung || 0), c = Math.cos(a.richtung || 0);
		ich.pos.set(a.pos.x + c * 1.6, a.pos.y - 0.8, a.pos.z - s * 1.6);
		this.v.set(a.vx || s * (a.fahrt || 0), Math.min(0, a.vy || 0), a.vz || c * (a.fahrt || 0));
		ich.vy = 0; ich.amBoden = false; ich.blick = a.richtung || 0;
		this.phase = 1; this.t = 0; this.auf = 0;
		this.api.kurzTipp('Freifall! Leertaste / A: Schirm öffnen · W/A/S/D lenken', 3200);
	}
	oeffne() {
		if (this.phase !== 1 || this.t < 0.6) return this.phase > 0;
		this.phase = 2; this.auf = 0; this.api.kam.neig = Math.min(this.api.kam.neig, 0.05); this.api.kurzTipp('Schirm offen: A/D drehen · W schneller · S bremsen (kurz vor dem Boden: Landung abfangen)', 3600);
		return true;
	}
	rueckZoom() { if (this.zoom0 !== undefined) { this.api.kam.zoom = this.zoom0; this.zoom0 = undefined; } }
	abbrechen() { if (!this.phase) return; this.rueckZoom(); this.phase = 0; this.v.set(0, 0, 0); const fg = this.api.ich.figur?.gruppe; if (fg) { fg.rotation.x = 0; fg.rotation.z = 0; } this.schirm.gruppe.visible = false; this.pack.visible = false; }
	stand(s) { if (this.phase) s.fsch = [this.phase, Math.round(this.api.ich.blick * 100) / 100]; }

	// jedes Bild, solange aktiv (statt Laufen)
	steuere(dt) {
		const { ich, kam, grund, steuer } = this.api, st = steuer(), v = this.v;
		this.t += dt;
		const hoch = this.ueberGrund(ich.pos.x, ich.pos.y, ich.pos.z);
		if (this.phase === 1) {
			if (hoch < AUTO_OEFFNEN && this.t > 0.6) { this.phase = 2; this.auf = 0; this.api.kurzTipp('Schirm automatisch geöffnet', 1800); }
			// Tracking: Körperhaltung schiebt bis ~14 m/s waagerecht in Blickrichtung der Kamera
			const s = Math.sin(kam.gier), c = Math.cos(kam.gier), zx = (s * st.vor + c * st.quer) * 14, zz = (c * st.vor - s * st.quer) * 14;
			v.x += (zx - v.x) * Math.min(1, dt * 0.6); v.z += (zz - v.z) * Math.min(1, dt * 0.6);
			const sp = v.length(); v.y += (-G - K_FREI * sp * v.y) * dt;
			if (st.vor || st.quer) ich.blick += Math.atan2(Math.sin(Math.atan2(zx, zz) - ich.blick), Math.cos(Math.atan2(zx, zz) - ich.blick)) * Math.min(1, dt * 3);
		} else {
			// Kamera unter dem Schirm (15.12.2026): weiter weg und leicht von unten, damit man Schirm (8,5 m breit, 5 m über dem Kopf) und Figur zusammen im Bild hat
			if (this.zoom0 === undefined) this.zoom0 = kam.zoom;
			kam.zoom += (2.5 - kam.zoom) * Math.min(1, dt * 1.4); kam.neig += (-0.03 - kam.neig) * Math.min(1, dt * 1.5);
			this.auf = Math.min(1, this.auf + dt / OEFFNEN);
			const lenk = st.quer, bremse = Math.max(0, -st.vor), gas = Math.max(0, st.vor);
			ich.blick -= lenk * (0.9 + gas * 0.5) * dt;
			const vorSoll = VOR * (1 + gas * 0.45 - bremse * 0.55), sinkSoll = -SINK * (1 + gas * 0.6 - bremse * 0.35 - (hoch < 4 ? bremse * 0.45 : 0)) - Math.abs(lenk) * 1.2;
			const k = Math.min(1, dt * (0.6 + this.auf * 2.2)); // beim Öffnen bremst der Schirm in ~2 s vom Freifall herunter
			v.x += (Math.sin(ich.blick) * vorSoll - v.x) * k; v.z += (Math.cos(ich.blick) * vorSoll - v.z) * k; v.y += (sinkSoll - v.y) * k;
		}
		const nx = ich.pos.x + v.x * dt, nz = ich.pos.z + v.z * dt, ny = ich.pos.y + v.y * dt;
		if (hoch < 6 && grund.blockiert?.(nx, nz, 0.4)) { v.x *= -0.2; v.z *= -0.2; } else { ich.pos.x = nx; ich.pos.z = nz; }
		ich.pos.y = ny;
		const g = grund.boden(ich.pos.x, ich.pos.z, ich.pos.y + 0.5, 60);
		if (g && ich.pos.y <= g.y) { ich.pos.y = g.y; this.lande(Math.hypot(v.x * 0.6, v.y, v.z * 0.6)); return; } // waagrechtes Tempo zählt weniger (Prüfer 15.12.: normale Landung galt sonst als hart)
		// Figur: Freifall bäuchlings, unter dem Schirm aufrecht mit leichtem Pendeln
		const fg = ich.figur.gruppe; fg.position.copy(ich.pos); fg.rotation.order = 'YXZ'; fg.rotation.y = ich.blick;
		fg.rotation.x = this.phase === 1 ? 1.35 : Math.sin(this.t * 1.7) * 0.06 * (1 - this.auf * 0.5);
		fg.rotation.z = this.phase === 2 ? -st.quer * 0.25 : 0;
		ich.figur.bewege(dt, 0); ich.tempo = 0;
		this.zeige(this.schirm, this.pack, ich.pos, ich.blick, this.phase, this.auf, fg.rotation.x);
	}
	lande(tempo) {
		const { ich } = this.api, fg = ich.figur.gruppe;
		this.rueckZoom(); this.phase = 0; this.v.set(0, 0, 0); ich.vy = 0; ich.amBoden = true;
		fg.rotation.x = 0; fg.rotation.z = 0; this.schirm.gruppe.visible = false; this.pack.visible = false;
		const hart = tempo > 9;
		this.api.kurzTipp(tempo > 30 ? 'Aua – Landung ohne Schirm. Nichts passiert, aber das war knapp.' : hart ? 'Harte Landung!' : 'Sauber gelandet.', 2200);
		this.api.landen?.(tempo);
	}
	zeige(s, pack, p, blick, phase, auf, kipp) {
		pack.visible = phase === 1; s.gruppe.visible = phase === 2;
		if (phase === 1) { const sx = Math.sin(blick), sz = Math.cos(blick), lang = Math.sin(kipp) * 1.15, hoch = Math.cos(kipp) * 1.15 + Math.sin(kipp) * 0.24; pack.position.set(p.x + sx * (lang - Math.cos(kipp) * 0.24), p.y + hoch, p.z + sz * (lang - Math.cos(kipp) * 0.24)); pack.rotation.set(kipp, blick, 0, 'YXZ'); } // auf dem Rücken (Figur kippt um die Füße)
		if (phase === 2) {
			s.gruppe.position.set(p.x, p.y + 1.35, p.z); s.gruppe.rotation.set(0, blick, 0);
			const a = THREE.MathUtils.smootherstep(auf, 0, 1); s.dach.scale.set(0.15 + 0.85 * a, 0.4 + 0.6 * a, 0.5 + 0.5 * a); s.dach.position.y = 2.5 + 2.7 * a;
		}
	}
	// Mitspieler mit Schirm (nach bewegeAndere: Haltung setzen)
	update() {
		const T = this.api.talwiese;
		if (!T) return;
		const gesehen = new Set();
		for (const s of this.api.andere.values()) {
			const f = T.twVon(s)?.fsch; if (!Array.isArray(f) || !s.figur) continue;
			gesehen.add(s.id);
			let m = this.fremd.get(s.id);
			if (!m) { m = { schirm: baueSchirm(), pack: bauePack(), auf: 0 }; this.api.scene.add(m.schirm.gruppe, m.pack); this.fremd.set(s.id, m); }
			m.auf = f[0] === 2 ? Math.min(1, m.auf + 0.016 / OEFFNEN) : 0;
			const fg = s.figur.gruppe; fg.rotation.order = 'YXZ'; fg.rotation.x = f[0] === 1 ? 1.35 : 0;
			this.zeige(m.schirm, m.pack, s.pos, f[1], f[0], m.auf, fg.rotation.x);
		}
		for (const [id, m] of this.fremd) if (!gesehen.has(id)) { m.schirm.gruppe.visible = false; m.pack.visible = false; m.auf = 0; }
	}
}
