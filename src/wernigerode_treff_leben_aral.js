// Wernigerode, Aral: was man tun kann (31.12.2026) – tanken (Zapfpistole an die Tankklappe, Anzeige zählt Liter), SB-Wäsche (Hochdruck, Schaum, Spülen, Wachs: Lanze, Strahl und Schaum am Auto), Staubsauger,
// Shop (Kaffee, Bockwurst, Limo, Muffin), automatische Schiebetür. Alles läuft nach Zeitstempeln im Netzfeld (tw.wt): jeder Mitspieler sieht dasselbe. Kein Geldsystem: die Euro-Anzeige ist nur Zierde.
import * as THREE from 'three';
import { kurzVon, Anzeigen, Spray, Dauerton, autoBei, autoWelt, autoLokal, jungeStarts, naeheZu, leutePos, W } from './wernigerode_treff_leben.js';

const PREIS = [1.859, 1.859, 1.749];                 // E10, E5, Diesel (Zierde)
const LS = 3.4;                                      // Liter je Sekunde (schneller als echt)
const PROGRAMME = ['aus', 'Hochdruck: Vorwäsche', 'Aktivschaum', 'Spülen', 'Wachs'], PDAUER = [0, 9, 9, 9, 7];
const summe = k => { let a = 0; for (let i = 1; i <= k; i++) a += PDAUER[i]; return a; };
const literVon = start => 24 + (Math.floor(start / 1000) % 29);
const dauerZ = start => literVon(start) / LS + 3.0;
const stufe = (w, jetzt) => { const t = (jetzt - w[0]) / 1000; for (let k = 1; k <= 4; k++) if (t < summe(k)) return k; return 0; };

export function aralLeben(Z, A, info) {
	const api = Z.api, T = Z.T, st = info.stationen, essen = Z.wr.essen, teil = { info, name: 'aral' };
	// ---------- Anzeigen der Zapfsäulen (Zahlen auf einem Bild, ein Zeichenaufruf)
	const anz = new Anzeigen(st.map(e => { const [x, z] = A.xz(e.u, e.v + e.s * 0.2475), [nx, nz] = A.r(0, e.s); return { x, z, y: A.g + 1.83, nx, nz, b: 0.38, h: 0.24 }; }));
	const spray = new Spray(900); spray.bodenY = A.g + 0.05; teil.anz = anz; teil.spray = spray;
	const dyn = new THREE.Group(); dyn.name = 'aral-dyn'; dyn.add(anz.mesh, spray.punkte);
	// ---------- Zapfpistole + Schlauch je Säule (bei Bedarf)
	const dueseMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6 }), schlMat = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.9 }), gruenMat = new THREE.MeshStandardMaterial({ color: 0x2a8f3c, roughness: 0.5 });
	const duesen = new Map();
	const holeDuese = i => {
		let d = duesen.get(i); if (d) return d;
		const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, 0.04), dueseMat));
		const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.26, 6), dueseMat); sp.rotation.x = Math.PI / 2; sp.position.set(0, 0.05, 0.12); g.add(sp);
		const gr = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.04, 0.06), gruenMat); gr.position.y = 0.06; g.add(gr);
		const schl = new THREE.Mesh(new THREE.BufferGeometry(), schlMat); schl.frustumCulled = false; dyn.add(g, schl); d = { g, schl, fest: false }; duesen.set(i, d); return d;
	};
	const schlauch = (d, a, b) => {
		const m = new THREE.Vector3((a.x + b.x) / 2, Math.min(a.y, b.y) - 0.4, (a.z + b.z) / 2);
		const c = new THREE.CatmullRomCurve3([a, new THREE.Vector3().lerpVectors(a, m, 0.7), m, new THREE.Vector3().lerpVectors(m, b, 0.5), b]);
		d.schl.geometry.dispose(); d.schl.geometry = new THREE.TubeGeometry(c, 14, 0.016, 5, false);
	};
	let eigeneZ = [], eigeneW = [], eigeneS = [];
	const ZSTAND = () => jungeStarts(T, eigeneZ, 'z'), WSTAND = () => jungeStarts(T, eigeneW, 'w'), SSTAND = () => jungeStarts(T, eigeneS, 's');
	const auto = new Map();                                // Säule → Auto an der Säule (beim Start gemerkt)
	const autoAn = e => autoBei(api, e.x + A.r(0, e.s)[0] * 2.2, e.z + A.r(0, e.s)[1] * 2.2, 3.8);
	// ---------- Waschboxen (SB): Lanze am Bedienpfosten, Strahl, Schaum
	const boxen = info.waschbox.map(b => { const [x, z] = A.xz(b.u, b.v + 1.4), [tx, tz] = A.xz(b.u + b.w / 2 - 0.9, b.v - 3.0 + 0.9); return { ...b, x, z, tx, tz, auto: null, letzt: 0, ton: new Dauerton('weiss', 'bandpass', 3200, 0.6, 0.22) }; });
	const schaumTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(205,220,236,${0.35 + Math.random() * 0.4})`; x.beginPath(); x.arc(Math.random() * 128, Math.random() * 128, 6 + Math.random() * 14, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 3); return t; })();
	const lanzeMat = new THREE.MeshStandardMaterial({ color: 0xc9cdd2, metalness: 0.6, roughness: 0.4 });
	for (const b of boxen) {
		const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshStandardMaterial({ map: schaumTex, roughness: 0.95, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.name = 'aral-schaum'; dyn.add(m); b.schaum = m;
		const l = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), lanzeMat); l.visible = false; dyn.add(l); b.lanze = l;
	}
	// ---------- Staubsauger
	const sauger = info.saugerStellen.map((s, i) => { const [x, z] = A.xz(s.u, s.v + 0.9); return { ...s, x, z, i, ton: new Dauerton('braun', 'lowpass', 520, 0.7, 0.3) }; });
	// ---------- Schiebetür des Shops (zwei Flügel, gleiten nach außen)
	const tur = info.shop.tuer, tglas = new THREE.MeshStandardMaterial({ color: 0x9fc0cc, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }), trahmen = new THREE.MeshStandardMaterial({ color: 0xdfe3e5, roughness: 0.5 });
	const fluegel = [-1, 1].map(s => {
		const g = new THREE.Group(), b = (tur[1] - tur[0]) / 2; const glas = new THREE.Mesh(new THREE.BoxGeometry(b, 2.15, 0.03), tglas); glas.position.y = 1.12; g.add(glas);
		g.rotation.y = A.ry; dyn.add(g); return { g, s, b, x0: (tur[0] + tur[1]) / 2 + s * b / 2 };
	});
	let auf = 0;
	// ---------- Angebote (E / Y / Handy-Knopf)
	teil.angebot = p => {
		if (p.y > A.g + 1.6) return null; let best = null; const jetzt = Date.now();
		const wahl = (d, text, tue) => { if (!best || d < best.abstand) best = { abstand: d, text, tue, vorrang: true, kurz: kurzVon(text) }; };
		const Zs = ZSTAND(), Ws = WSTAND(), Ss = SSTAND();
		for (const e of st) {
			const d = Math.hypot(p.x - e.x, p.z - e.z); if (d > 1.9) continue; const s = Zs.get(e.i), laeuft = !!s && jetzt - s[0] < dauerZ(s[0]) * 1000;
			wahl(d, laeuft ? 'Zapfpistole zurückhängen' : 'Tanken (Zapfsäule ' + (e.i + 1) + ')', () => {
				eigeneZ = eigeneZ.filter(q => q[0] !== e.i);
				if (laeuft) { eigeneZ.push([e.i, Date.now() - 600000, 0]); return; }
				if (!autoAn(e)) { api.kurzTipp('Erst ein Auto an die Zapfsäule stellen.', 2200); return; }
				eigeneZ.push([e.i, Date.now(), 0]); T.ton?.zisch?.(0.05, 0.6);
			});
		}
		for (const b of boxen) {
			const d = Math.hypot(p.x - b.tx, p.z - b.tz); if (d > 1.9) continue; const w = Ws.get(b.i), prog = w ? stufe(w, jetzt) : 0;
			wahl(d, prog ? (prog >= 4 ? 'Waschprogramm beenden' : 'Programm: ' + PROGRAMME[prog] + ' → weiter') : 'SB-Wäsche starten (Hochdruck)', () => {
				if (!prog && !autoBei(api, b.x, b.z, 3.6)) { api.kurzTipp('Erst ein Auto in die Waschbox stellen.', 2200); return; }
				eigeneW = eigeneW.filter(q => q[0] !== b.i); const ms = Date.now();
				eigeneW.push([b.i, !prog ? ms : prog >= 4 ? ms - 600000 : ms - summe(prog) * 1000 + 50, 0]); T.ton?.zisch?.(0.05, 0.5);
			});
		}
		for (const s of sauger) {
			const d = Math.hypot(p.x - s.x, p.z - s.z); if (d > 1.7) continue; const m = Ss.get(s.i), an = !!m && jetzt - m[0] < 25000;
			wahl(d, an ? 'Staubsauger aus' : 'Staubsauger an', () => { eigeneS = eigeneS.filter(q => q[0] !== s.i); eigeneS.push([s.i, an ? Date.now() - 600000 : Date.now(), 0]); });
		}
		const sh = info.shop, [u, v] = A.zurueck(p.x, p.z);
		if (u > sh.u0 && u < sh.u1 && v > sh.v0 && v < sh.v1 + 0.6) {
			const pt = (uu, vv, typ) => { const d = Math.hypot(u - uu, v - vv); if (d < 1.5 && essen.ware?.typ !== typ) wahl(d, ['Kaffee holen', 'Bockwurst holen', 'Limo nehmen', 'Muffin holen'][typ], () => essen.nimm(typ)); };
			pt(-5.0, -11.5, W.KAFFEE); pt(-2.4, -11.6, W.WURST); pt(0.5, -19.0, W.LIMO); pt(3.0, -11.5, W.MUFFIN);
		}
		return best;
	};
	// ---------- Netz: eigene Zeitstempel (höchstens 150 s alt) an alle
	teil.stand = s => {
		const jetzt = Date.now(), jung = l => l.filter(q => jetzt - q[1] < 150000);
		eigeneZ = jung(eigeneZ); eigeneW = jung(eigeneW); eigeneS = jung(eigeneS);
		if (eigeneZ.length || eigeneW.length || eigeneS.length) s.wt = { ...(s.wt || {}), z: eigeneZ, w: eigeneW, s: eigeneS };
	};
	// ---------- jedes Bild
	const v3 = new THREE.Vector3(), halter = new THREE.Vector3(), ziel = new THREE.Vector3(), spitze = new THREE.Vector3(), fuss = new THREE.Vector3();
	teil.hinzu = grp => { grp.add(dyn); };
	teil.update = (dt, jetzt, d) => {
		dyn.visible = d < 200; if (d > 200) return;
		const ms = Date.now(), kam = api.camera.position, Zs = ZSTAND(), Ws = WSTAND(), Ss = SSTAND();
		for (const e of st) {
			const s = Zs.get(e.i), d2 = duesen.get(e.i);
			if (!s || ms - s[0] > dauerZ(s[0]) * 1000 + 25000) { anz.setze(e.i, 0, 0); if (d2) { d2.g.visible = false; d2.schl.visible = false; } auto.delete(e.i); continue; }
			const dn = holeDuese(e.i), t = (ms - s[0]) / 1000, L = literVon(s[0]), lt = Math.max(0, Math.min(L, (t - 1.2) * LS)), tg = dauerZ(s[0]);
			anz.setze(e.i, lt * PREIS[(e.i >> 1) % 3], lt);
			if (t < 1.5 || !auto.get(e.i)) auto.set(e.i, autoAn(e));
			const a = auto.get(e.i), aktiv = t > 0 && t < tg - 0.5;
			const [hx, hz] = A.xz(e.u + 0.3, e.v + e.s * 0.12); halter.set(hx, A.g + 1.0, hz);
			let k = 0;
			if (aktiv && a && Math.hypot(a.pos.x - e.x, a.pos.z - e.z) < 6.5) {
				k = Math.min(1, t / 1.0, (tg - 0.5 - t) / 1.0 + 0.0001);
				const [lx] = autoLokal(a, e.x, e.z), [fx, fz] = autoWelt(a, lx >= 0 ? 0.88 : -0.88, -1.35); ziel.set(fx, a.pos.y + 0.95, fz); ziel.lerpVectors(halter, ziel, Math.max(0, k));
			} else ziel.copy(halter);
			dn.g.visible = dn.schl.visible = true; dn.g.position.copy(ziel); const [ox, oz] = A.r(0, e.s);
			dn.g.lookAt(ziel.x + (a && k > 0 ? e.x - a.pos.x : ox) * 0.3, ziel.y - 0.3, ziel.z + (a && k > 0 ? e.z - a.pos.z : oz) * 0.3);
			const key = ziel.x.toFixed(2) + ziel.y.toFixed(2) + ziel.z.toFixed(2); if (dn.key !== key) { schlauch(dn, halter, ziel); dn.key = key; }
		}
		// Waschboxen
		for (const b of boxen) {
			const w = Ws.get(b.i), prog = w ? stufe(w, ms) : 0, a = autoBei(api, b.x, b.z, 3.6); b.schaum.visible = false; b.lanze.visible = false;
			if (b.letzt > 0 && !prog && b.auto && Math.hypot(kam.x - b.x, kam.z - b.z) < 25) api.kurzTipp('Das Auto ist sauber und glänzt.', 2200);
			b.letzt = prog; b.auto = prog ? a : null;
			if (!prog || !a) { b.ton.update(0); continue; }
			const t = (ms - w[0]) / 1000, lauf = t - summe(prog - 1), cx = a.pos.x, cz = a.pos.z, cy = a.pos.y;
			const [qx, qz] = autoWelt(a, Math.sin(t * 1.3) * 1.0, Math.sin(t * 0.9 + 1) * 1.8); spitze.set(qx, cy + 0.9 + Math.sin(t * 2) * 0.2, qz); fuss.set(b.tx, A.g + 1.1, b.tz);
			b.lanze.visible = true; b.lanze.position.lerpVectors(fuss, spitze, 0.5); b.lanze.lookAt(spitze); b.lanze.rotateX(Math.PI / 2); b.lanze.scale.set(1, fuss.distanceTo(spitze), 1);
			const [r, gr, bl] = prog === 2 ? [0.95, 0.97, 1] : prog === 4 ? [1, 0.93, 0.75] : [0.75, 0.88, 1], n = prog === 2 ? 6 : 4;
			for (let i = 0; i < n; i++) { const sp = 3.0 + Math.random() * 1.4, dx = qx - fuss.x, dz = qz - fuss.z, dl = Math.hypot(dx, dz) || 1; spray.emit(fuss.x + dx / dl * 0.5, fuss.y, fuss.z + dz / dl * 0.5, dx / dl * sp + (Math.random() - 0.5) * 0.5, 1.2 + Math.random(), dz / dl * sp + (Math.random() - 0.5) * 0.5, 0.6 + Math.random() * 0.4, r, gr, bl, prog === 2 ? 0.2 : 0.1); }
			for (let i = 0; i < 2; i++) spray.emit(qx + (Math.random() - 0.5) * 0.7, cy + 1.2, qz + (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 1.5, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5, 0.6, r, gr, bl, 0.07);
			const sc = b.schaum, op = prog === 2 ? Math.min(0.92, lauf / 4) : prog === 3 ? Math.max(0, 0.92 - lauf / 7) : 0;
			sc.position.set(cx, cy + 0.78, cz); sc.rotation.y = a.richtung; sc.scale.set(0.98, 0.6, 2.4); sc.material.opacity = op; sc.visible = op > 0.02;
			if (prog === 4 && Math.random() < 0.3) spray.emit(cx + (Math.random() - 0.5) * 1.5, cy + 1.3, cz + (Math.random() - 0.5) * 3, 0, 0.3, 0, 0.9, 1, 1, 0.8, 0.06);
			b.ton.update(naeheZu(kam, b.x, b.z, 38), prog === 2 ? 2000 : 3400);
		}
		for (const s of sauger) { const m = Ss.get(s.i); s.ton.update(m && ms - m[0] < 25000 ? naeheZu(kam, s.x, s.z, 30) : 0); }
		spray.update(dt); void v3;
		// Schiebetür: auf, wenn jemand nah vor oder in der Tür ist
		const ts = A.xz((tur[0] + tur[1]) / 2, info.shop.fv); let nah = false; for (const q of leutePos(api)) if (Math.hypot(q.x - ts[0], q.z - ts[1]) < 3.0 && q.y < A.g + 2.2) { nah = true; break; }
		auf += ((nah ? 1 : 0) - auf) * Math.min(1, dt * 4);
		for (const f of fluegel) { const [x, z] = A.xz(f.x0 + f.s * auf * f.b * 0.96, info.shop.fv + 0.02); f.g.position.set(x, A.g + 0.06, z); }
	};
	return teil;
}
