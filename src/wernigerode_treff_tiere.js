// Wernigerode, Treffpunkt: Leben (31.12.2026) – Tauben tagsüber (picken auf Terrasse und Tankstellenhof, fliegen auf, wenn jemand nah kommt) und Insekten nachts um die Mastlampen.
// Alles läuft nach der Uhrzeit (Date.now) mit festen Zufallswerten: alle Mitspieler sehen dieselben Tauben und denselben Schwarm (nur das Auffliegen richtet sich nach dem Spieler in der Nähe).
// Je Art ein Zeichenaufruf (InstancedMesh bzw. Points), keine eigenen Lichter.
import * as THREE from 'three';
import { rahmen } from './hoefe/hof.js';
import { AX, AZ, ADREH } from './wernigerode_treff_aral.js';
import { MX, MZ, MDREH } from './wernigerode_treff_mc.js';

const zuf = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const N_TAUBEN = 9;

export function baueTiere(Z) {
	const api = Z.api, FA = rahmen(AX, AZ, ADREH), FM = rahmen(MX, MZ, MDREH), R = zuf(4242), teil = { name: 'tiere' };
	// ---------- Tauben: Heimplätze auf Pflaster (Terrasse Mc Donaldo’s, Hof und Beet der Tankstelle)
	const heime = [FM(-3, -8.9), FM(18.6, -1.0), FM(21.4, -2.2), FM(8.5, -8.8), FM(18.9, 2.8), FA(-8, 14.5), FA(-1, 15.8), FA(7, 13.2), FA(14, 15)];
	const tiere = Array.from({ length: N_TAUBEN }, (_, i) => ({ hx: heime[i][0], hz: heime[i][1], ph: R() * 100, r: 0.8 + R() * 1.4, v: 0.25 + R() * 0.25, flucht: 0, fx: 0, fz: 0, ax: 0, az: 0, y0: null, farbe: [0x8a919b, 0x7b828c, 0x9aa0a8, 0x6f7681][i % 4] }));
	const kiMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
	const koerper = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), kiMat, N_TAUBEN), kopf = new THREE.InstancedMesh(new THREE.SphereGeometry(0.042, 7, 5), kiMat, N_TAUBEN),
		schnabel = new THREE.InstancedMesh(new THREE.ConeGeometry(0.012, 0.035, 5).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd8b080, roughness: 0.7 }), N_TAUBEN),
		fluegel = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.008, 0.11).translate(0.1, 0, 0), kiMat, N_TAUBEN * 2);
	for (const m of [koerper, kopf, schnabel, fluegel]) { m.frustumCulled = false; m.castShadow = false; m.name = 'wr-tauben'; }
	const c = new THREE.Color(); tiere.forEach((t, i) => { c.setHex(t.farbe); koerper.setColorAt(i, c); kopf.setColorAt(i, c.clone().multiplyScalar(0.8).lerp(new THREE.Color(0x4a6a78), i % 2 ? 0.3 : 0.1)); fluegel.setColorAt(i * 2, c.clone().multiplyScalar(0.85)); fluegel.setColorAt(i * 2 + 1, c.clone().multiplyScalar(0.85)); });
	const grp = new THREE.Group(); grp.name = 'wr-tiere'; grp.add(koerper, kopf, schnabel, fluegel);
	// ---------- Insekten um die Mastlampen (nachts), Punkte mit weichem Licht
	const lampen = Z.lichter.filter(l => l.y > 4.5 && l.staerke >= 10).map(l => ({ x: l.x, y: l.y, z: l.z })), NI = Math.min(160, lampen.length * 8), samen = Array.from({ length: NI }, () => ({ a: R() * 6.28, b: R() * 6.28, r: 0.25 + R() * 0.6, w: 1.5 + R() * 3, w2: 1 + R() * 2.5, l: 0 }));
	samen.forEach((s, i) => { s.l = i % Math.max(1, lampen.length); });
	const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NI * 3), 3));
	const tex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(cv); })();
	const pm = new THREE.PointsMaterial({ size: 0.07, map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }), punkte = new THREE.Points(pg, pm); punkte.frustumCulled = false; punkte.name = 'wr-insekten'; grp.add(punkte);
	const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1), sk = new THREE.Vector3(1, 0.8, 1.45);
	let erster = true;
	teil.hinzu = alle => { alle.add(grp); };
	teil.update = (dt, jetzt, d) => {
		const nacht = Z.wr.nacht, tag = nacht < 0.5; grp.visible = d < 160;
		if (!grp.visible) return;
		const t = Date.now() / 1000, kam = api.camera.position, leute = [kam]; for (const o of api.andere?.values?.() || []) if (o.pos) leute.push(o.pos);
		koerper.visible = kopf.visible = schnabel.visible = fluegel.visible = tag;
		if (tag) {
			if (erster) { erster = false; for (const k of tiere) k.y0 = (Z.wr.boden(k.hx, k.hz, 200)?.y ?? Z.hy(k.hx, k.hz) + 0.05); }
			tiere.forEach((k, i) => {
				const tt = t * k.v + k.ph, wx = Math.sin(tt * 0.7) * k.r + Math.sin(tt * 1.9) * 0.3, wz = Math.cos(tt * 0.55) * k.r + Math.cos(tt * 2.3) * 0.25;
				let x = k.hx + wx, z = k.hz + wz, y = k.y0, dir = Math.atan2(Math.cos(tt * 0.7) * 0.7 * k.r, -Math.sin(tt * 0.55) * 0.55 * k.r), pick = Math.max(0, Math.sin(t * 1.3 + k.ph * 3)) ** 3, flug = 0;
				// jemand zu nah: auffliegen, kurz im Bogen davon, dann nach einer Weile zurück
				let nah = false; for (const q2 of leute) if (Math.hypot(q2.x - x, q2.z - z) < 3.2 && q2.y < k.y0 + 3) { nah = true; k.ax = x - q2.x; k.az = z - q2.z; break; }
				if (nah && k.flucht <= 0) { k.flucht = 0.0001; const l = Math.hypot(k.ax, k.az) || 1; k.fx = k.ax / l * 9; k.fz = k.az / l * 9; k.start = t; }
				if (k.flucht > 0) { const u = t - k.start; if (u > 9) k.flucht = 0; else { k.flucht = u; const f = Math.min(1, u / 2.2), z2 = u > 6 ? 1 - Math.min(1, (u - 6) / 3) : 1; x += k.fx * f * z2; z += k.fz * f * z2; y += Math.sin(Math.min(1, u / 2.2) * Math.PI) * 2.2 * (u < 4 ? 1 : z2); flug = u < 2.6 || u > 6.2 ? 1 : 0; dir = Math.atan2(k.fx, k.fz); pick = 0; } }
				const ph = flug ? Math.sin(t * 26 + i) : 0;
				e.set(flug ? -0.35 : 0.12 * pick, dir, 0); q.setFromEuler(e); mx.compose(p.set(x, y + 0.11 + (flug ? 0 : 0), z), q, sk); koerper.setMatrixAt(i, mx);
				const fw = Math.sin(dir), fc = Math.cos(dir), kz = 0.13 - pick * 0.09, ky = 0.19 - pick * 0.15;
				mx.compose(p.set(x + fw * kz, y + ky, z + fc * kz), q, s1); kopf.setMatrixAt(i, mx);
				mx.compose(p.set(x + fw * (kz + 0.045), y + ky - 0.005, z + fc * (kz + 0.045)), q, s1); schnabel.setMatrixAt(i, mx);
				for (const sd of [-1, 1]) { e.set(0, dir + (sd < 0 ? Math.PI : 0), flug ? ph * 0.9 * sd * (sd < 0 ? -1 : 1) * 0.9 : -0.25); q.setFromEuler(e); const sc = flug ? 1 : 0.55; mx.compose(p.set(x + fc * 0.09 * sd, y + 0.15, z - fw * 0.09 * sd), q, s1.clone().setScalar(sc)); fluegel.setMatrixAt(i * 2 + (sd > 0 ? 1 : 0), mx); }
			});
			for (const m of [koerper, kopf, schnabel, fluegel]) m.instanceMatrix.needsUpdate = true;
			koerper.instanceColor.needsUpdate = kopf.instanceColor.needsUpdate = fluegel.instanceColor.needsUpdate = true;
		}
		// Insekten
		const an = nacht > 0.5 && NI > 0; punkte.visible = an; pm.opacity = Math.min(1, (nacht - 0.5) * 2) * 0.9;
		if (an) { const pa = pg.attributes.position.array; samen.forEach((s, i) => { const l = lampen[s.l], tt = t * s.w + s.a; pa[i * 3] = l.x + Math.cos(tt) * s.r * (0.6 + 0.4 * Math.sin(t * s.w2 + s.b)); pa[i * 3 + 1] = l.y - 0.2 + Math.sin(t * s.w2 * 1.3 + s.b) * 0.45; pa[i * 3 + 2] = l.z + Math.sin(tt) * s.r * (0.6 + 0.4 * Math.cos(t * s.w2 + s.b)); }); pg.attributes.position.needsUpdate = true; }
	};
	return teil;
}
