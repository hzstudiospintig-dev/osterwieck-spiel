// Wernigerode, Treffpunkt: Leute in den Innenräumen (31.12.2026) – Verkäufer hinter dem Tresen des Aral-Shops, Kundschaft, Personal und Gäste im Restaurant (an Tischen, in der Schlange).
// Dieselben Figuren wie die Spieler (figur.js), Aussehen aus festem Zufall (bei allen Mitspielern gleich). Gebaut wird erst, wenn man nahe an dem Gebäude ist (je Gebäude einmal);
// in niedrigen Stufen etwa die Hälfte. Sitzende bleiben in der Sitzhaltung, Stehende atmen (bewege).
import * as THREE from 'three';
import { baueFigur } from './figur.js';
import { zufallsLook } from './figur_optionen.js';
import { rahmen } from './hoefe/hof.js';
import { AX, AZ, ADREH } from './wernigerode_treff_aral.js';
import { MX, MZ, MDREH } from './wernigerode_treff_mc.js';

const festLook = (i, extra = {}) => { const mr = Math.random; let sd = 3917 + i * 6151; Math.random = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; try { return { ...zufallsLook(), hut: 'keiner', brille: 'keine', bart: 'keiner', ruecken: 'keiner', kostuem: 'keins', ...extra }; } finally { Math.random = mr; } };

export function baueInnenLeute(Z) {
	const api = Z.api, FA = rahmen(AX, AZ, ADREH), FM = rahmen(MX, MZ, MDREH), teil = { name: 'innenleute' }, grp = new THREE.Group(); grp.name = 'wr-innenleute';
	const gy = (F, u, v) => { const [x, z] = F(u, v); return [x, z]; };
	// u, v im Rahmen; blick = Richtung (u, v) in der der Blick geht; sitz = Sitzhöhe über dem Boden oder 0
	const A = (u, v, bu, bv, extra, sitz = 0) => ({ F: FA, u, v, bu, bv, extra, sitz, g: 'aral' }), M = (u, v, bu, bv, extra, sitz = 0) => ({ F: FM, u, v, bu, bv, extra, sitz, g: 'mc' });
	const aralStaff = { oberteil: 'polo', oberteilFarbe: 'navy', hut: 'cap', hutFarbe: 'navy', hose: 'chino', hosenFarbe: 'anthrazit' }, mcStaff = { oberteil: 'polo', oberteilFarbe: 'rot', hut: 'cap', hutFarbe: 'schwarz', hose: 'chino', hosenFarbe: 'schwarz' };
	const LISTE = [
		A(5.6, -13.75, 0, 1, aralStaff), A(5.0, -11.4, 0, -1), A(-1.8, -11.2, 1, 0), A(-5.1, -16.8, 1, 0),
		M(1.0, 2.85, 0, -1, mcStaff), M(2.7, 4.9, 0, 1, mcStaff), M(0.6, 0.75, 0, 1), M(0.6, -0.1, 0, 1), M(0.2, -2.02, 0, -1, {}, 0.46), M(0.2, -3.58, 0, 1, {}, 0.46), M(3.3, -2.02, 0, -1, {}, 0.46), M(-6.0, 0.58, 0, -1, {}, 0.46), M(-7.6, 4.9, 0, 1, mcStaff), M(5.2, 2.85, 0, -1, mcStaff), M(13.2, 4.3, 0, -1, mcStaff), M(16.2, 3.38, 0, -1, {}, 0.46), M(20.0, -3.98, 0.68, 0.73, {}, 0.3), M(19.9, 5.28, 0, -1, {}, 0.3),
	];
	const gebaut = { aral: false, mc: false }, figs = [], offen = []; // offen: je Bild eine Figur bauen (alle auf einmal: spürbarer Ruckler)
	const Fz = { aral: [FA(0, -14), 34], mc: [FM(4, 0), 40] };
	const bau = g => { gebaut[g] = true; LISTE.forEach((e, i) => { if (e.g !== g || (Z.klein && i % 2)) return; offen.push(() => { const O = e.F, [x, z] = O(e.u, e.v), [wx, wz] = [O.l[0] * e.bu + O.q[0] * e.bv, O.l[1] * e.bu + O.q[1] * e.bv];
		const f = baueFigur(festLook(i, e.extra), { fein: !Z.klein }); f.gruppe.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
		const y = Z.hy(x, z) + (g === 'aral' ? Z.wr.teile.find(t => t.name === 'aral')?.info.g - Z.hy(x, z) + 0.13 : Z.wr.teile.find(t => t.name === 'mc')?.info.g - Z.hy(x, z) + 0.13);
		f.gruppe.position.set(x, y, z); f.gruppe.rotation.y = Math.atan2(wx, wz); if (e.sitz) { f.sitze(false); f.gruppe.position.y = y + e.sitz - 0.835 * f.groesse / 1.8; f.sitzeBank(); }
		grp.add(f.gruppe); figs.push({ f, x, z, sitzt: !!e.sitz, g }); }); }); };
	teil.hinzu = alle => { alle.add(grp); };
	teil.update = (dt, jetzt, d) => {
		const kam = api.camera.position; let da = false;
		for (const g of ['aral', 'mc']) { const [c, r] = Fz[g], dd = Math.hypot(kam.x - c[0], kam.z - c[1]); if (dd < r) { da = true; if (!gebaut[g]) { try { bau(g); } catch (e) { console.error('Treff Innenleute', e); gebaut[g] = true; } } } }
		if (offen.length) try { offen.shift()(); } catch (e) { console.error('Treff Innenleute', e); offen.length = 0; }
		grp.visible = d < 80 && (gebaut.aral || gebaut.mc);
		if (grp.visible) for (const e of figs) { const dd = Math.hypot(kam.x - e.x, kam.z - e.z); e.f.gruppe.visible = dd < 45; if (!e.sitzt && dd < 18) e.f.bewege(dt, 0); }
		void da;
	};
	return teil;
}
