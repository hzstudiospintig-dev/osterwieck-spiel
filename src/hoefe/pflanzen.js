// Höfe: Pflanzen aus dem Code – Laubklumpen (Büsche, Kronen, Stauden), Bäume, Thuja-Hecken, Säulen-Eibe, Tannen (viele gleiche
// Formen mit einem Zeichenaufruf), Blumen, Gemüsereihen. Alles mit Eckfarben (unten dunkler, oben heller), ohne Bilder.
import * as THREE from 'three';
import { zufall, rausch, GRAD } from './bau.js';

const _a = new THREE.Color(), _b = new THREE.Color(), _f = new THREE.Color();
const IKO = [new THREE.IcosahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 1), new THREE.IcosahedronGeometry(1, 2)];

// Verbeulte Kugel in den Laub-Sammler: Mitte (x, y, z), Halbachsen rx/ry/rz, Farbe unten f1 → oben f2; fein = 0/1/2
export function klumpen(B, x, y, z, rx, ry, rz, f1, f2, saat = 1, fein = 1, beule = 0.22) {
	const S = B.s('laub'), g = IKO[fein], p = g.attributes.position, basis = S.z; _a.set(f1); _b.set(f2);
	const ohneIndex = !g.index, n = p.count;
	for (let i = 0; i < n; i++) {
		const px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
		const k = 1 + beule * (Math.sin(px * 3.1 + saat) * Math.sin(py * 2.7 + saat * 1.7) + 0.6 * Math.sin(pz * 4.3 - px * 2.2 + saat * 0.6));
		const t = Math.min(1, Math.max(0, py * 0.5 + 0.5 + (rausch(px * 3 + saat, pz * 3) - 0.5) * 0.5));
		_f.copy(_a).lerp(_b, t);
		S.ecke([x + px * k * rx, y + py * k * ry, z + pz * k * rz], [px, py * 0.6 + 0.4, pz], [0, 0], _f);
	}
	if (ohneIndex) for (let i = 0; i < n; i += 3) S.i.push(basis + i, basis + i + 1, basis + i + 2);
	else { const ix = g.index; for (let i = 0; i < ix.count; i++) S.i.push(basis + ix.getX(i)); }
}

// Laubbaum: Stamm + Krone aus mehreren Klumpen. o = { h, r, stamm, f1, f2, saat, fein, bluete (Farbe der Blüten-Tupfer), kahl, sperre }
export function baum(B, x, z, y, o) {
	const r = zufall(o.saat || Math.round(x * 13 + z * 7)), h = o.h, kr = o.r, sh = o.stammH ?? h * 0.42, sr = o.stammR ?? Math.max(0.06, h * 0.022);
	B.zyl('farbe', x, z, y - 0.1, sr * 1.25, sr * 0.8, sh + 0.2, 6, o.stamm || '#5a4a3a', { deckel: 0 });
	const n = o.klumpen ?? 4;
	for (let i = 0; i < n; i++) {
		const w = r() * 6.283, d = i ? kr * (0.25 + r() * 0.35) : 0, rr = kr * (i ? 0.55 + r() * 0.25 : 0.8);
		klumpen(B, x + Math.cos(w) * d, y + sh + (h - sh) * (i ? 0.3 + r() * 0.45 : 0.55), z + Math.sin(w) * d, rr, rr * (0.75 + r() * 0.2) * (h - sh) / (kr * 1.6), rr, o.f1 || '#3d6b2c', o.f2 || '#7fa64a', r() * 50, o.fein ?? 1, 0.26);
		// Äste, die aus dem Stamm in die Krone laufen
		if (i && o.aeste !== 0) B.balken('farbe', [x, y + sh * 0.85, z], [x + Math.cos(w) * d, y + sh + (h - sh) * 0.35, z + Math.sin(w) * d], sr * 0.7, sr * 0.7, o.stamm || '#5a4a3a');
	}
	if (o.bluete) { // Blütentupfer als kleine helle Klumpen auf der Krone
		for (let i = 0; i < (o.blueten ?? 26); i++) { const w = r() * 6.283, e = Math.acos(r() * 1.6 - 0.6), rr = kr * 0.95; klumpen(B, x + Math.cos(w) * Math.sin(e) * rr, y + sh + (h - sh) * 0.5 + Math.cos(e) * rr * 0.75, z + Math.sin(w) * Math.sin(e) * rr, 0.22 + r() * 0.2, 0.18, 0.22 + r() * 0.2, o.bluete, '#ffffff', r() * 9, 0, 0.1); }
	}
	if (o.sperre !== 0) B.sperren.kreis(x, z, Math.max(0.14, sr), { zaun: true, top: y + h, oben: y + h, baum: true });
}

// Säulen-Eibe / Lebensbaum: hohe, schmale, dunkle Säule aus zwei, drei gestapelten Klumpen
export function saeule(B, x, z, y, h, r, f1 = '#1f3a22', f2 = '#3b6238', saat = 3, fein = 1) {
	klumpen(B, x, y + h * 0.3, z, r * 1.02, h * 0.34, r * 1.02, f1, f2, saat, fein, 0.12);
	klumpen(B, x + r * 0.08, y + h * 0.62, z - r * 0.06, r * 0.92, h * 0.36, r * 0.92, f1, f2, saat + 4, fein, 0.14);
	klumpen(B, x - r * 0.05, y + h * 0.86, z + r * 0.05, r * 0.6, h * 0.18, r * 0.6, f1, f2, saat + 9, fein, 0.12);
	B.sperren.kreis(x, z, r * 0.7, { zaun: true, top: y + h, oben: y + h, baum: true });
}

// Thuja-Hecke entlang einer Linie [[x, z], …]: dichte Wand mit leicht welliger Oberkante, dem Boden folgend; sperrt
export function hecke(B, punkte, hoehe, h, dick, o = {}) {
	const S = B.s('hecke'), f1 = new THREE.Color(o.f1 || '#ffffff'), f2 = new THREE.Color(o.f2 || '#93a68c')   /* Eckfarben tönen nur das Heckenbild (oben hell, unten schattig) */, f = new THREE.Color(), r = zufall(o.saat || 11);
	for (let k = 0; k < punkte.length - 1; k++) {
		const [ax, az] = punkte[k], [bx, bz] = punkte[k + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 1.1)), ex = (bx - ax) / l, ez = (bz - az) / l, qx = ez * dick / 2, qz = -ex * dick / 2;
		let alt = null;
		for (let i = 0; i <= n; i++) {
			const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, g = hoehe(x, z) - 0.1, hh = h + (r() - 0.5) * 0.16, bau = 1 + (r() - 0.5) * 0.12, u = (k * 7 + l * i / n) / 2;
			const jetzt = { u, p: [[x - qx * bau, g, z - qz * bau], [x - qx * bau * 1.04, g + hh * 0.55, z - qz * bau * 1.04], [x - qx * 0.82, g + hh, z - qz * 0.82], [x + qx * 0.82, g + hh, z + qz * 0.82], [x + qx * bau * 1.04, g + hh * 0.55, z + qz * bau * 1.04], [x + qx * bau, g, z + qz * bau]], hh };
			if (alt) for (let s = 0; s < 5; s++) {
				const nrm = s < 2 ? [-qx, 0.2, -qz] : s === 2 ? [0, 1, 0] : [qx, 0.2, qz], vv = [0, 0.55, 1, 1.25, 1.7, 2.25];
				const e = [[alt.p[s], alt.u, vv[s]], [jetzt.p[s], jetzt.u, vv[s]], [jetzt.p[s + 1], jetzt.u, vv[s + 1]], [alt.p[s + 1], alt.u, vv[s + 1]]].map(([p, uu, v]) => { f.copy(f2).lerp(f1, Math.min(1, (p[1] - g) / h * 0.9 + rausch(p[0] * 0.8, p[2] * 0.8) * 0.4)); return S.ecke(p, nrm, [uu, v * h / 2], f); });
				// Reihenfolge der Ecken zur gewünschten Außenrichtung passend (sonst erscheint die Fläche von außen dunkel)
				const A = S.p, ux = A[e[1] * 3] - A[e[0] * 3], uy = A[e[1] * 3 + 1] - A[e[0] * 3 + 1], uz = A[e[1] * 3 + 2] - A[e[0] * 3 + 2], vx = A[e[2] * 3] - A[e[0] * 3], vy = A[e[2] * 3 + 1] - A[e[0] * 3 + 1], vz = A[e[2] * 3 + 2] - A[e[0] * 3 + 2];
				if ((uy * vz - uz * vy) * nrm[0] + (uz * vx - ux * vz) * nrm[1] + (ux * vy - uy * vx) * nrm[2] >= 0) S.i.push(e[0], e[1], e[2], e[0], e[2], e[3]); else S.i.push(e[0], e[2], e[1], e[0], e[3], e[2]);
			}
			alt = jetzt;
		}
		// Stirnflächen an den Enden
		for (const [x, z, s] of [[ax, az, -1], [bx, bz, 1]]) { const g = hoehe(x, z) - 0.1; S.vier([x - qx, g, z - qz], [x + qx, g, z + qz], [x + qx * 0.82, g + h, z + qz * 0.82], [x - qx * 0.82, g + h, z - qz * 0.82], [0, 0], [dick / 2, 0], [dick / 2, h / 2], [0, h / 2], f1, [ex * s, 0, ez * s]); }
		B.sperren.strecke(ax, az, bx, bz, dick / 2 - 0.08, { zaun: true, top: hoehe((ax + bx) / 2, (az + bz) / 2) + h, oben: hoehe((ax + bx) / 2, (az + bz) / 2) + h, hecke: true });
	}
}

// Tannen-Form für viele gleiche Bäume (Höhe 1, Radius 1; wird je Baum skaliert): Astkränze als gestufte, gezackte Kegel –
// unten breit, nach oben enger; jede Stufe überlappt die nächste, die Astspitzen sind heller und hängen leicht
export function tannenForm(stufen = 4, seiten = 7, unterseiten = 2) {   // unterseiten: 0 = nur die unterste Stufe, 1 = jede zweite, 2 = alle
	const p = [], c = [], n = [], idx = [], dunkel = new THREE.Color('#16301f'), mittel = new THREE.Color('#2b5a38'), hell = new THREE.Color('#4d8a55'), f = new THREE.Color();
	const ecke = (x, y, z, t, nx, ny, nz) => { if (t < 0.5) f.copy(dunkel).lerp(mittel, t * 2); else f.copy(mittel).lerp(hell, t * 2 - 2 * 0.5); p.push(x, y, z); c.push(f.r, f.g, f.b); n.push(nx, ny, nz); return p.length / 3 - 1; };
	for (let s = 0; s < stufen; s++) {
		const a = s / stufen, y0 = 0.1 + 0.86 * Math.pow(a, 0.92), hoehe = 0.86 / stufen * (stufen > 4 ? 2.2 : 1.8), y1 = Math.min(1, y0 + hoehe), r0 = Math.pow(1 - a, 0.8) * (1 - 0.06 * (s % 2)), spitze = ecke(0, y1, 0, 0.55, 0, 1, 0);
		const ring = []; for (let k = 0; k < seiten * 2; k++) { const w = (k + (s % 2) * 0.9) / (seiten * 2) * 6.2832, aussen = k % 2 === 0, rr = r0 * (aussen ? 1 : 0.62); ring.push(ecke(Math.cos(w) * rr, y0 - (aussen ? 0.035 * (1 - a) : -0.01), Math.sin(w) * rr, aussen ? 1 : 0.2, Math.cos(w) * 0.75, 0.66, Math.sin(w) * 0.75)); }
		const mitte = ecke(0, y0 + 0.03, 0, 0, 0, -1, 0), m = ring.length;
		for (let k = 0; k < m; k++) { idx.push(spitze, ring[(k + 1) % m], ring[k]); if (s === 0 || unterseiten === 2 || (unterseiten === 1 && s % 2 === 0)) idx.push(mitte, ring[k], ring[(k + 1) % m]); }
	}
	// Stammstück
	const braun = new THREE.Color('#4a3a2c'); for (let k = 0; k < 3; k++) { const w0 = k / 3 * 6.2832, w1 = (k + 1) / 3 * 6.2832, o = p.length / 3; for (const [w, y] of [[w0, 0], [w1, 0], [w1, 0.16], [w0, 0.16]]) { p.push(Math.cos(w) * 0.07, y, Math.sin(w) * 0.07); c.push(braun.r, braun.g, braun.b); n.push(Math.cos(w), 0, Math.sin(w)); } idx.push(o, o + 2, o + 1, o, o + 3, o + 2); }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(idx); g.userData.geteilt = true;
	return g;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _o = new THREE.Vector3(), _s = new THREE.Vector3(), OBEN = new THREE.Vector3(0, 1, 0);
// Viele Tannen als ein Gitter: liste = [{ x, y, z, h, r, dreh, ton }] (ton = Farbstich 0..1: blaugrün … gelbgrün)
export function tannen(form, stoff, liste, schatten = false) {
	const m = new THREE.InstancedMesh(form, stoff, Math.max(1, liste.length)), f = new THREE.Color();
	liste.forEach((t, i) => { _m.compose(_o.set(t.x, t.y, t.z), _q.setFromAxisAngle(OBEN, t.dreh || 0), _s.set(t.r, t.h, t.r)); m.setMatrixAt(i, _m); f.setHSL(0.36 - (t.ton ?? 0.5) * 0.1, 0.25 + (t.ton ?? 0.5) * 0.2, 0.5 + (t.hell ?? 0.5) * 0.3); m.setColorAt(i, f); });
	m.count = liste.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
	m.castShadow = schatten; m.receiveShadow = true; m.computeBoundingSphere(); m.computeBoundingBox();
	return m;
}

// Blumen/Stauden: niedriger grüner Klumpen mit farbigen Tupfern
export function staude(B, x, z, y, r, h, f1, f2, blueten = null, saat = 1, zahl = 6) {
	klumpen(B, x, y + h * 0.45, z, r, h * 0.6, r, f1, f2, saat, 0, 0.3);
	if (blueten) { const q = zufall(saat * 91 + 7); for (let i = 0; i < zahl; i++) { const w = q() * 6.283, d = q() * r * 0.8; klumpen(B, x + Math.cos(w) * d, y + h * (0.75 + q() * 0.35), z + Math.sin(w) * d, 0.07 + q() * 0.05, 0.06, 0.07 + q() * 0.05, blueten, '#ffffff', q() * 9, 0, 0.05); } }
}
// Blumentopf (Terrakotta) mit Pflanze
export function topf(B, x, z, y, r, h, pflanze = '#4c8a3c', blueten = null, farbe = '#b5673f') {
	B.zyl('farbe', x, z, y, r * 0.72, r, h, 8, farbe, { oben: '#3b2c22' });
	staude(B, x, z, y + h * 0.85, r * 1.15, r * 1.5, '#2f5a2a', pflanze, blueten, Math.round(x * 31 + z * 17));
}
// Pflanzreihe (Erdbeeren, Kartoffeln …): kleine Klumpen entlang einer Strecke
export function reihe(B, ax, az, bx, bz, hoehe, abstand, r, h, f1, f2, saat = 5, rot = 0) {
	const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.floor(l / abstand)), q = zufall(saat);
	for (let i = 0; i <= n; i++) { if (q() < 0.06) continue; const x = ax + (bx - ax) * i / n + (q() - 0.5) * 0.12, z = az + (bz - az) * i / n + (q() - 0.5) * 0.12, rr = r * (0.75 + q() * 0.5), y = hoehe(x, z); klumpen(B, x, y + h * 0.4, z, rr, h * (0.5 + q() * 0.3), rr, f1, f2, q() * 40, 0, 0.35); if (rot && q() < rot) klumpen(B, x + (q() - 0.5) * rr, y + 0.06, z + (q() - 0.5) * rr, 0.035, 0.035, 0.035, '#b3261e', '#e0483a', 1, 0, 0); }
}
export { GRAD };
