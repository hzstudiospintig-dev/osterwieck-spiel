// Cockpit des Challenger (28.12.2026), nach Fotos: zwei Rundinstrumente mit rotem Ring (links Drehzahl, rechts Tacho bis 180 mph),
// Anzeige dazwischen, graubraune Metallblende mit Bildschirm und zwei Luftdüsen, Mittelkonsole in derselben Farbe mit Knopffeldern,
// Handschaltung mit gebürstetem Metallknauf im Ledersack, drei Pedale, unten abgeflachtes Lenkrad mit Metallspange.
// innenraum.js ruft die Teile auf (Modellfeld cockpit); W = Werkzeuge und Maße von dort.
import * as THREE from 'three';

const METALL = 0x6f655e, CHROM = 0xc9ccd0, LEDER = 0x141517, NAHT = 0x8d9096, SCHWARZ = 0x08090a, KNOPF = 0x202225;
const MPH = 1.609344;

let textur = null;
function bild() { // Instrumente: 512 × 216, Uhren bei x = 130 und 382, Radius 96, Zeiger über 270° (wie in innenraum.js)
	if (textur) return textur;
	const c = document.createElement('canvas'); c.width = 1024; c.height = 432;
	const x = c.getContext('2d'); x.scale(2, 2);
	const g = x.createLinearGradient(0, 0, 0, 216); g.addColorStop(0, '#0b0c10'); g.addColorStop(1, '#050506'); x.fillStyle = g; x.fillRect(0, 0, 512, 216);
	// Anzeige in der Mitte
	const a = x.createLinearGradient(0, 45, 0, 165); a.addColorStop(0, '#3d466e'); a.addColorStop(0.55, '#262c4a'); a.addColorStop(1, '#10131f');
	x.fillStyle = a; x.fillRect(196, 45, 120, 122); x.strokeStyle = '#5b648c'; x.lineWidth = 0.6;
	for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(256 + (i - 4) * 9, 128); x.lineTo(256 + (i - 4) * 17, 167); x.stroke(); }
	x.fillStyle = '#eef1ff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 24px "Segoe UI", system-ui, sans-serif'; x.fillText('392', 256, 84);
	x.font = '600 10px "Segoe UI", system-ui, sans-serif'; x.fillText('6,4 l  V8', 256, 106); x.fillStyle = '#aeb6d8'; x.fillText('8 °C', 256, 154);
	const uhr = (mx, bis, schritt, klein, rotAb, ende, text, teiler) => {
		const my = 110, R = 96, w = v => (225 - 270 * v / bis) * Math.PI / 180;
		x.fillStyle = '#17090b'; x.beginPath(); x.arc(mx, my, R, 0, 7); x.fill();
		const v = x.createRadialGradient(mx, my, R * 0.45, mx, my, R); v.addColorStop(0, '#140608'); v.addColorStop(0.6, '#54141b'); v.addColorStop(1, '#b32a35');
		x.fillStyle = v; x.beginPath(); x.arc(mx, my, R - 3, 0, 7); x.fill();
		for (const [r, b, f] of [[R - 2, 3, '#2b2d31'], [R - 6, 2.4, '#ff4a50'], [R - 11, 1, '#e8aeb1']]) { x.strokeStyle = f; x.lineWidth = b; x.beginPath(); x.arc(mx, my, r, 0, 7); x.stroke(); }
		for (let t = 0; t <= ende + 1e-6; t += klein) {
			const gross = Math.abs(t / schritt - Math.round(t / schritt)) < 1e-6, co = Math.cos(w(t)), si = -Math.sin(w(t)), rot = rotAb && t >= rotAb - 1e-6;
			x.strokeStyle = rot ? '#ff3b3f' : '#ffffff'; x.lineWidth = gross ? 3 : 1.6;
			x.beginPath(); x.moveTo(mx + co * 47, my + si * 47); x.lineTo(mx + co * (gross ? 58 : 54), my + si * (gross ? 58 : 54)); x.stroke();
			if (!gross) continue;
			x.fillStyle = rot ? '#ff5a5e' : '#ffffff'; x.font = '800 ' + (ende > 20 ? 14 : 21) + 'px "Arial Narrow", "Roboto Condensed", "Segoe UI", system-ui, sans-serif';
			x.save(); x.translate(mx + co * 72, my + si * 72); x.rotate(Math.PI / 2 - w(t)); x.fillText(String(t / teiler), 0, 0); x.restore();
		}
		x.fillStyle = '#0a0a0b'; x.beginPath(); x.arc(mx, my, 42, 0, 7); x.fill(); // Wabengitter in der Mitte
		x.fillStyle = '#26221f'; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const px = i * 6 + (j & 1) * 3, py = j * 5.4; if (Math.hypot(px, py) < 38) { x.beginPath(); x.arc(mx + px, my + py, 2, 0, 7); x.fill(); } }
		x.fillStyle = '#ffffff'; x.font = '700 9px "Segoe UI", system-ui, sans-serif'; x.fillText(text, mx, my + 74);
	};
	uhr(130, 7000, 1000, 250, 6000, 7000, 'U/min ×1000', 1000);
	uhr(382, 200, 20, 5, 0, 180, 'MPH', 1);
	textur = new THREE.CanvasTexture(c); textur.colorSpace = THREE.SRGBColorSpace; textur.anisotropy = 4;
	return textur;
}

// Rohr entlang einer geschlossenen Linie (Lenkradkranz)
function kranzGeo(punkte, r) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'catmullrom', 0.4), 40, r, 7, true); }

export const COCKPIT = {
	bild, bildB: 0.33, skala: 200 * MPH, rpmBis: 7000,
	armatur({ S, P, sVorn, yT, fx, kasten, sD, yBoden }) {
		// Platten auf einer gemeinsamen Ebene: Das Armaturenbrett ist gewölbt, große und kleine Schilder lägen sonst ineinander
		const ebene = (y0, y1) => { const s0 = sVorn(y0, 0), s1 = sVorn(y1, 0); return (farbe, xa, xb, ya, yb, vor) => { const s = y => s0 + (s1 - s0) * (y - y0) / (y1 - y0) + vor; S.farbe(farbe).platt(P(xa, ya, s(ya)), P(xb, ya, s(ya)), P(xb, yb, s(yb)), P(xa, yb, s(yb)), [0, 0.4, -1]); }; };
		// Metallblende mit Chromrand: vom Lenkrad bis über die Mitte, darin Bildschirm und zwei Düsen
		const x0 = -0.2, x1 = fx - 0.172, yo = yT - 0.034, yu = yT - 0.19, schild = ebene(yu, yo);
		schild(CHROM, x0 - 0.006, x1, yu - 0.005, yo + 0.005, 0.003); schild(METALL, x0, x1, yu, yo, 0.005);
		for (const [a, b] of [[x0 + 0.018, x0 + 0.075], [x1 - 0.068, x1 - 0.016]]) {
			schild(SCHWARZ, a - 0.004, b + 0.004, yu + 0.018, yo - 0.012, 0.0065);
			for (let i = 0; i < 7; i++) schild(0x2b2d31, a, b, yu + 0.026 + i * 0.0155, yu + 0.031 + i * 0.0155, 0.009);
		}
		const b0 = x0 + 0.09, b1 = x1 - 0.083; // Bildschirm
		schild(SCHWARZ, b0 - 0.005, b1 + 0.005, yu + 0.02, yo - 0.014, 0.0065); schild(0x1b2029, b0, b1, yu + 0.025, yo - 0.019, 0.008);
		schild(0x39506a, b0, b1, yo - 0.03, yo - 0.019, 0.0095); schild(0x5a1a14, b0 + 0.045, b1 - 0.02, yu + 0.066, yo - 0.045, 0.0095); schild(0x9fb4c8, b0 + 0.012, b0 + 0.036, yu + 0.07, yo - 0.048, 0.0095);
		for (let i = 0; i < 5; i++) schild(i === 1 ? 0xd2571d : 0x3b4754, b0 + 0.004 + i * (b1 - b0 - 0.008) / 5, b0 + (i + 1) * (b1 - b0 - 0.008) / 5, yu + 0.028, yu + 0.043, 0.0095);
		const aussen = ebene(yT - 0.14, yT - 0.05);
		for (const xm of [fx + 0.26, -fx - 0.3]) { aussen(CHROM, xm - 0.05, xm + 0.05, yT - 0.14, yT - 0.05, 0.004); aussen(SCHWARZ, xm - 0.046, xm + 0.046, yT - 0.136, yT - 0.054, 0.006); for (let i = 0; i < 4; i++) aussen(0x2b2d31, xm - 0.042, xm + 0.042, yT - 0.128 + i * 0.018, yT - 0.122 + i * 0.018, 0.009); }
		schild(NAHT, -fx - 0.42, x0 - 0.02, yT - 0.029, yT - 0.0275, 0.004); // Ziernaht auf der Beifahrerseite
		// Pedale: Kupplung, Bremse, Gas (Metall mit Gummipunkten)
		const pedal = (x, b, h, y, s) => {
			kasten(0xa9adb2, [b, h, 0.012], [x, y, s], { rx: 0.5 }); kasten(0x1a1b1d, [0.014, 0.2, 0.014], [x, y + 0.11, s - 0.035], { rx: -0.2 });
			for (const u of [-0.28, 0, 0.28]) for (const v of [-0.3, 0, 0.3]) kasten(0x101113, [0.007, 0.007, 0.004], [x + u * b, y + v * h * 0.88, s + 0.008 - v * h * 0.48], { rx: 0.5 });
		};
		const yp = yBoden + 0.15, sp = sD - 0.13;
		pedal(fx + 0.11, 0.06, 0.055, yp, sp); pedal(fx + 0.005, 0.07, 0.055, yp, sp); pedal(fx - 0.115, 0.045, 0.1, yp - 0.02, sp - 0.02);
	},
	konsole({ S, P, kasten, yT, sD, sV, hy, yBoden, C }) {
		const yK = Math.max(yBoden + 0.12, Math.min(hy + 0.09, yT - 0.36)), hb = 0.115;
		const oben = [[sD + 0.0, yT - 0.225], [sD + 0.2, yK + 0.055], [sV - 0.44, yK + 0.02], [sV - 0.12, yK], [sV - 0.06, yK + 0.06], [sV + 0.32, yK + 0.06], [sV + 0.34, yBoden]];
		for (let i = 0; i < oben.length - 1; i++) {
			const a = oben[i], b = oben[i + 1], blank = i < 3;
			S.farbe(blank ? METALL : LEDER).platt(P(hb, a[1], a[0]), P(-hb, a[1], a[0]), P(-hb, b[1], b[0]), P(hb, b[1], b[0]), [0, 1, -0.3]);
			S.farbe(C.armatur).platt(P(hb, a[1], a[0]), P(hb, b[1], b[0]), P(hb, yBoden, b[0]), P(hb, yBoden, a[0]), [1, 0, 0], true);
			if (blank) for (const v of [-1, 1]) S.farbe(CHROM).platt(P(v * (hb + 0.004), a[1] + 0.003, a[0]), P(v * (hb - 0.006), a[1] + 0.004, a[0]), P(v * (hb - 0.006), b[1] + 0.004, b[0]), P(v * (hb + 0.004), b[1] + 0.003, b[0]), [0, 1, -0.3]);
		}
		// Knopffelder und Drehregler auf der Schräge
		const auf = (farbe, x0, x1, t0, t1, h = 0.004) => { const [a, b] = oben, q = (x, t) => P(x, a[1] + (b[1] - a[1]) * t + h, a[0] + (b[0] - a[0]) * t - h * 0.4); S.farbe(farbe).platt(q(x0, t0), q(x1, t0), q(x1, t1), q(x0, t1), [0, 1, -0.6]); };
		for (const [t0, t1] of [[0.12, 0.4], [0.5, 0.78]]) { auf(SCHWARZ, -0.075, 0.075, t0, t1); for (let i = 0; i < 4; i++) for (const r of [0, 1]) auf(KNOPF, -0.07 + i * 0.036, -0.038 + i * 0.036, t0 + 0.02 + r * (t1 - t0) / 2, t0 + (r + 1) * (t1 - t0) / 2 - 0.01, 0.006); }
		auf(0xc23018, -0.01, 0.008, 0.15, 0.24, 0.0075); // Warnblinker
		for (const [x, t] of [[-0.09, 0.26], [0.09, 0.26], [0, 0.64]]) { const [a, b] = oben, k = new THREE.CylinderGeometry(0.02, 0.022, 0.018, 12), w = Math.atan2(a[1] - b[1], b[0] - a[0]); k.rotateX(-w); k.translate(...P(x, a[1] + (b[1] - a[1]) * t + 0.012, a[0] + (b[0] - a[0]) * t - 0.004)); S.farbe(0x2a2c2f).geo(k); }
		// Schalthebel: Ledersack, Stange, gebürsteter Metallknauf
		const sS = sV - 0.3, y0 = yK + 0.012, y1 = y0 + 0.07;
		kasten(0x0d0e0f, [0.15, 0.012, 0.2], [0, y0, sS], { rund: 0.8 });
		for (let i = 0; i < 8; i++) { const e = q => [Math.cos(q * Math.PI / 4), Math.sin(q * Math.PI / 4)], a = e(i), b = e(i + 1); S.farbe(i % 2 ? 0x1a1b1d : LEDER).platt(P(a[0] * 0.06, y0, sS + a[1] * 0.08), P(b[0] * 0.06, y0, sS + b[1] * 0.08), P(b[0] * 0.016, y1, sS + b[1] * 0.016), P(a[0] * 0.016, y1, sS + a[1] * 0.016), [a[0] + b[0], 0.6, -(a[1] + b[1])]); }
		const dreh = (farbe, r0, r1, h, y) => { const k = new THREE.CylinderGeometry(r1, r0, h, 12); k.translate(0, y + h / 2, Z(P, sS)); S.farbe(farbe).geo(k); };
		dreh(0x8e9297, 0.008, 0.008, 0.05, y1 - 0.01); dreh(0x9da1a6, 0.02, 0.02, 0.006, y1 + 0.036); dreh(0xb4b8bd, 0.0165, 0.0245, 0.05, y1 + 0.042); dreh(0xc6cace, 0.0245, 0.021, 0.022, y1 + 0.092); dreh(0xd7dadd, 0.021, 0.008, 0.01, y1 + 0.114);
		for (const sB of [sV - 0.1]) for (const x of [-0.045, 0.045]) { const b = new THREE.CylinderGeometry(0.036, 0.036, 0.004, 12); b.translate(...P(x, yK + 0.012, sB - 0.03)); S.farbe(0x050506).geo(b); } // Becherhalter
	},
	lenkrad(L, LR, { polsterGeo }) {
		const r = LR.r, flach = -r * 0.8, linie = [];
		for (let i = 0; i < 28; i++) { const w = i / 28 * Math.PI * 2, y = r * Math.sin(w); linie.push([r * Math.cos(w), y < flach ? flach - (flach - y) * 0.25 : y]); }
		L.farbe(LEDER).geo(kranzGeo(linie, 0.0175));
		const teil = (g, ort, rz = 0, farbe = 0x1b1c1f, rund = 0.8) => { const q = polsterGeo(g, rund); if (rz) q.rotateZ(rz); q.translate(...ort); L.farbe(farbe).geo(q); };
		for (const v of [-1, 1]) {
			teil([0.018, 0.09, 0.037], [v * (r - 0.0005), 0.035, 0], v * 0.2, 0x0c0d0e);                                             // gelochtes Leder an den Griffen
			teil([0.11, 0.075, 0.02], [v * 0.115, -0.02, -0.018], v * -0.06, 0x17181a); teil([0.052, 0.045, 0.006], [v * 0.115, -0.006, -0.006], v * -0.06, 0x2c2e31); teil([0.045, 0.014, 0.006], [v * 0.112, -0.043, -0.006], v * -0.06, 0x2c2e31); // Speichen mit Tasten
			teil([0.022, 0.085, 0.014], [v * 0.05, -0.108, -0.01], v * 0.35, 0x7d7a74, 0.4);                                             // Metallspange, seitlich
		}
		teil([0.095, 0.024, 0.014], [0, -0.146, -0.006], 0, 0x8b8882, 0.5);                                                     // Metallspange, unten
		teil([0.155, 0.125, 0.05], [0, -0.022, -0.026], 0, 0x1d1e20, 1); teil([0.122, 0.092, 0.02], [0, -0.022, -0.004], 0, 0x0a0a0b, 1); teil([0.116, 0.086, 0.021], [0, -0.022, -0.0035], 0, 0x222326, 1); // Prallplatte mit glänzendem Rand
		teil([0.07, 0.013, 0.003], [0, 0.002, 0.0075], 0, SCHWARZ, 0.2); teil([0.046, 0.0035, 0.003], [0.008, 0.002, 0.009], 0, CHROM, 0.2); // schlichte Zierleiste (kein Markenzeichen)
	},
};
const Z = (P, s) => P(0, 0, s)[2];
