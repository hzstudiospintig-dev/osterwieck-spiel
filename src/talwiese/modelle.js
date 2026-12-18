// Talwiese: alle Modelle für den Waldteich (Sitzecke mit Lagerfeuer, Ruderboot, Hängematten, Lichterketten, Enten, Bewuchs)
// und für die geheime Schleuse (Durchlass, Schleusenkammer, Bootstunnel, Pumpenhaus).
// Maße in Metern, Boden y = 0, Blickrichtung +Z. Texturen entstehen nur per Canvas, keine Fremddateien, keine Lichter.
// Je Modell wenige Zeichenaufrufe: Teile werden je Stoff zusammengeführt, Stoffe und Bilder liegen einmal im Lager.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI, TAU = PI * 2;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const klemme = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mische = (a, b, f) => a + (b - a) * f;
const weich = (a, b, v) => { const t = klemme((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mixF = (a, b, f) => new THREE.Color(a).lerp(new THREE.Color(b), klemme(f));
// fester Zufall (gleiche Saat = gleiches Modell)
function zufall(saat) {
	let s = saat >>> 0;
	return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Lager: jedes Bild, jeder Stoff, jede Grundform nur einmal
const lager = new Map();
const einmal = (k, f) => { if (!lager.has(k)) lager.set(k, f()); return lager.get(k); };
// gemeinsame Wind-Zeit für Schilf, Gras und hängende Zweige
const wind = { value: 0 };

// ───────────────────────── Bilder (Canvas) ─────────────────────────
function bild(name, w, h, male, { wdh = true, farbe = true } = {}) {
	return einmal('bild:' + name, () => {
		const c = document.createElement('canvas'); c.width = w; c.height = h;
		let saat = 7; for (const z of name) saat = saat * 31 + z.charCodeAt(0);
		male(c.getContext('2d'), w, h, zufall(saat));
		const t = new THREE.CanvasTexture(c);
		if (farbe) t.colorSpace = THREE.SRGBColorSpace;
		if (wdh) t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.anisotropy = 4;
		return t;
	});
}
// viele kleine Flecken: Körnung
function koerne(x, w, h, r, n, farben, a0, a1, g0, g1) {
	for (let i = 0; i < n; i++) {
		x.globalAlpha = a0 + r() * (a1 - a0); x.fillStyle = farben[(r() * farben.length) | 0];
		const g = g0 + r() * (g1 - g0); x.beginPath(); x.ellipse(r() * w, r() * h, g, g * (0.5 + r()), r() * PI, 0, TAU); x.fill();
	}
	x.globalAlpha = 1;
}
const B = {
	// Holz: Maserung läuft waagerecht (u), hell gehalten, die Farbe kommt über die Eckenfarben
	holz: () => bild('holz', 512, 512, (x, w, h, r) => {
		x.fillStyle = '#ab9c88'; x.fillRect(0, 0, w, h);
		for (let i = 0; i < 1100; i++) {
			const y = r() * h, l = 60 + r() * 320, x0 = r() * w;
			x.strokeStyle = r() < 0.45 ? `rgba(225,205,170,${0.05 + r() * 0.1})` : `rgba(52,34,18,${0.05 + r() * 0.17})`;
			x.lineWidth = 0.6 + r() * 2.4;
			for (const v of [0, -w]) { x.beginPath(); x.moveTo(x0 + v, y); x.bezierCurveTo(x0 + v + l / 3, y + (r() - 0.5) * 7, x0 + v + l * 2 / 3, y + (r() - 0.5) * 7, x0 + v + l, y + (r() - 0.5) * 5); x.stroke(); }
		}
		for (let i = 0; i < 6; i++) { // Äste
			const ax = 30 + r() * (w - 60), ay = 20 + r() * (h - 40);
			for (let k = 5; k > 0; k--) { x.strokeStyle = `rgba(45,28,14,${0.12 + 0.06 * k})`; x.lineWidth = 1.5; x.beginPath(); x.ellipse(ax, ay, k * 4.5, k * 2.6, 0, 0, TAU); x.stroke(); }
			x.fillStyle = 'rgba(40,24,12,0.7)'; x.beginPath(); x.ellipse(ax, ay, 4, 2.6, 0, 0, TAU); x.fill();
		}
		for (let i = 0; i < 14; i++) { const y = r() * h, x0 = r() * w; x.strokeStyle = 'rgba(25,16,8,0.55)'; x.lineWidth = 1; x.beginPath(); x.moveTo(x0, y); x.lineTo(x0 + 40 + r() * 120, y + (r() - 0.5) * 3); x.stroke(); } // Risse
		koerne(x, w, h, r, 60, ['#a9aaa4', '#8d918a'], 0.03, 0.1, 10, 40); // grau verwittert
	}),
	// eine Bootsplanke: Maserung längs, unten Schattenkante der Überlappung, Nietenreihe
	planke: () => bild('planke', 512, 128, (x, w, h, r) => {
		x.fillStyle = '#a98155'; x.fillRect(0, 0, w, h);
		for (let i = 0; i < 260; i++) {
			const y = r() * h, x0 = r() * w, l = 80 + r() * 300;
			x.strokeStyle = r() < 0.5 ? `rgba(220,180,125,${0.06 + r() * 0.1})` : `rgba(60,34,14,${0.06 + r() * 0.16})`; x.lineWidth = 0.6 + r() * 2;
			for (const v of [0, -w]) { x.beginPath(); x.moveTo(x0 + v, y); x.lineTo(x0 + v + l, y + (r() - 0.5) * 5); x.stroke(); }
		}
		let g = x.createLinearGradient(0, h, 0, h - 26); g.addColorStop(0, 'rgba(20,10,4,0.75)'); g.addColorStop(1, 'rgba(20,10,4,0)'); x.fillStyle = g; x.fillRect(0, h - 26, w, 26);
		g = x.createLinearGradient(0, 0, 0, 14); g.addColorStop(0, 'rgba(255,235,200,0.25)'); g.addColorStop(1, 'rgba(255,235,200,0)'); x.fillStyle = g; x.fillRect(0, 0, w, 14);
		for (let i = 0; i < 8; i++) { x.fillStyle = 'rgba(45,38,32,0.8)'; x.beginPath(); x.arc(32 + i * 64, h - 34, 2.6, 0, TAU); x.fill(); x.fillStyle = 'rgba(210,190,160,0.5)'; x.beginPath(); x.arc(31.4 + i * 64, h - 34.6, 1, 0, TAU); x.fill(); }
	}),
	// Stein, Moos, Erde: neutrale Körnung
	rauh: () => bild('rauh', 256, 256, (x, w, h, r) => {
		x.fillStyle = '#c9c9c6'; x.fillRect(0, 0, w, h);
		koerne(x, w, h, r, 900, ['#ffffff', '#7c7c78', '#a5a59f', '#5e5e5a'], 0.08, 0.3, 1, 7);
		koerne(x, w, h, r, 40, ['#8a8a85', '#e6e6e2'], 0.05, 0.15, 12, 40);
	}),
	beton: () => bild('beton', 512, 512, (x, w, h, r) => {
		x.fillStyle = '#9b9a93'; x.fillRect(0, 0, w, h);
		koerne(x, w, h, r, 70, ['#7f7e78', '#b3b2aa', '#6e6f69'], 0.06, 0.2, 20, 80);
		koerne(x, w, h, r, 2600, ['#c8c7bf', '#6a6a65', '#8a8982'], 0.1, 0.35, 0.6, 2.4);
		for (let y = 0; y < h; y += 64) { x.fillStyle = 'rgba(40,40,36,0.22)'; x.fillRect(0, y + r() * 2, w, 1.6); x.fillStyle = 'rgba(230,230,220,0.1)'; x.fillRect(0, y + 3, w, 1.2); } // Schalbretter
		for (let i = 0; i < 26; i++) { // Laufspuren: dunkel (Wasser) und weiß (Kalk)
			const x0 = r() * w, y0 = r() * h * 0.6, l = 80 + r() * 260, b = 3 + r() * 14, kalk = r() < 0.4;
			const g = x.createLinearGradient(0, y0, 0, y0 + l); g.addColorStop(0, kalk ? 'rgba(235,235,225,0.42)' : 'rgba(34,36,30,0.42)'); g.addColorStop(1, kalk ? 'rgba(235,235,225,0)' : 'rgba(34,36,30,0)');
			x.fillStyle = g; x.fillRect(x0, y0, b, l);
		}
		for (let i = 0; i < 5; i++) { let px = r() * w, py = r() * h; x.strokeStyle = 'rgba(25,25,22,0.6)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 9; k++) { px += (r() - 0.5) * 30; py += 8 + r() * 22; x.lineTo(px, py); } x.stroke(); } // Risse
		koerne(x, w, h, r, 26, ['#55663a', '#3f5230', '#6b7a3f'], 0.08, 0.22, 10, 34); // Algen
	}),
	backstein: () => bild('backstein', 512, 512, (x, w, h, r) => {
		x.fillStyle = '#8f897c'; x.fillRect(0, 0, w, h);
		const zh = h / 12, sb = w / 4, f = ['#8a4632', '#7c3e2c', '#95503a', '#6f3829', '#9a5a42', '#5c3026', '#84493a'];
		for (let z = 0; z < 12; z++) for (let s = -1; s < 4; s++) {
			const x0 = s * sb + (z % 2 ? sb / 2 : 0) + 3, y0 = z * zh + 3;
			x.fillStyle = f[(r() * f.length) | 0]; x.fillRect(x0, y0, sb - 6, zh - 6);
			x.fillStyle = `rgba(0,0,0,${r() * 0.18})`; x.fillRect(x0, y0 + zh - 12, sb - 6, 6);
			x.fillStyle = `rgba(255,220,190,${r() * 0.12})`; x.fillRect(x0, y0, sb - 6, 4);
		}
		koerne(x, w, h, r, 1800, ['#3a2a22', '#c9a58c', '#6a5a50'], 0.06, 0.22, 0.6, 2.2);
		koerne(x, w, h, r, 22, ['#2c2a26', '#d8d4c4', '#4a5a34'], 0.05, 0.16, 16, 60);
	}),
	blech: () => bild('blech', 256, 256, (x, w, h, r) => { // Wellblech: 8 Wellen je Bild
		for (let px = 0; px < w; px++) { const s = Math.sin(px / w * TAU * 8), v = 112 + s * 46; x.fillStyle = `rgb(${v | 0},${(v + 3) | 0},${(v + 6) | 0})`; x.fillRect(px, 0, 1, h); }
		koerne(x, w, h, r, 120, ['#6b3d22', '#84502a', '#4a2c1c'], 0.1, 0.4, 2, 14);
		koerne(x, w, h, r, 600, ['#30302e', '#d0d0cc'], 0.05, 0.2, 0.6, 2);
	}),
	rost: () => bild('rost', 256, 256, (x, w, h, r) => {
		x.fillStyle = '#b08f7c'; x.fillRect(0, 0, w, h);
		koerne(x, w, h, r, 500, ['#e0b08c', '#6e4a3a', '#8a5a3c', '#f0d0b0', '#4a3228'], 0.1, 0.4, 1.5, 10);
		koerne(x, w, h, r, 1500, ['#3a2620', '#f4dcc4'], 0.08, 0.3, 0.5, 1.8);
	}),
	stahl: () => bild('stahl', 512, 512, (x, w, h, r) => { // Stahlplatten (2 × 2 Platten je Bild), Nähte, Nieten
		x.fillStyle = '#aab0b6'; x.fillRect(0, 0, w, h);
		koerne(x, w, h, r, 50, ['#8d949b', '#c1c7cc'], 0.05, 0.15, 20, 70);
		for (let i = 0; i < 180; i++) { const x0 = r() * w, y0 = r() * h; x.fillStyle = `rgba(${r() < 0.5 ? '20,24,28' : '225,232,238'},${0.04 + r() * 0.08})`; x.fillRect(x0, y0, 1 + r() * 2, 30 + r() * 150); }
		for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
			const x0 = i * 256, y0 = j * 256;
			x.strokeStyle = 'rgba(15,18,22,0.85)'; x.lineWidth = 3; x.strokeRect(x0 + 1.5, y0 + 1.5, 253, 253);
			x.strokeStyle = 'rgba(235,240,245,0.28)'; x.lineWidth = 1.5; x.strokeRect(x0 + 5, y0 + 5, 246, 246);
			for (let k = 0; k < 8; k++) for (const [nx, ny] of [[x0 + 16 + k * 32, y0 + 13], [x0 + 16 + k * 32, y0 + 243], [x0 + 13, y0 + 16 + k * 32], [x0 + 243, y0 + 16 + k * 32]]) {
				x.fillStyle = 'rgba(20,24,28,0.75)'; x.beginPath(); x.arc(nx, ny, 3, 0, TAU); x.fill(); x.fillStyle = 'rgba(240,245,250,0.55)'; x.beginPath(); x.arc(nx - 0.8, ny - 0.8, 1.2, 0, TAU); x.fill();
			}
		}
	}),
	warn: () => bild('warn', 128, 128, (x, w, h) => { // gelb-schwarze Warnstreifen
		x.fillStyle = '#e8b417'; x.fillRect(0, 0, w, h); x.fillStyle = '#17171a';
		for (let i = -2; i < 4; i++) { x.beginPath(); x.moveTo(i * 64, h); x.lineTo(i * 64 + 32, h); x.lineTo(i * 64 + 32 + h, 0); x.lineTo(i * 64 + h, 0); x.fill(); }
	}),
	stoff: () => bild('stoff', 256, 256, (x, w, h, r) => { // bunt gestreifte Hängematte: Streifen laufen längs (v), Farbe wechselt quer (u)
		const f = ['#c8442e', '#e58a2b', '#f0cf5a', '#f4ead2', '#2f9a8f', '#2d5f9a', '#f4ead2', '#d9603a', '#f0cf5a', '#2f9a8f', '#c8442e', '#f4ead2', '#2d5f9a', '#e58a2b'];
		const b = [26, 12, 18, 8, 26, 20, 8, 14, 22, 12, 26, 10, 20, 34]; let px = 0;
		for (let i = 0; i < f.length; i++) { x.fillStyle = f[i]; x.fillRect(px, 0, b[i], h); px += b[i]; }
		for (let y = 0; y < h; y += 2) { x.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.07})`; x.fillRect(0, y, w, 1); } // Webstruktur
		for (let px2 = 0; px2 < w; px2 += 3) { x.fillStyle = `rgba(255,255,255,${r() * 0.06})`; x.fillRect(px2, 0, 1, h); }
	}),
	// Laub-Atlas: linke Hälfte hängende Weidenzweige (oben angewachsen), rechte Hälfte Efeu
	laub: () => bild('laub', 512, 512, (x, w, h, r) => {
		x.clearRect(0, 0, w, h);
		x.save(); x.beginPath(); x.rect(0, 0, 254, h); x.clip();
		for (let s = 0; s < 5; s++) {
			let px = 26 + s * 51 + (r() - 0.5) * 14; const ende = h * (0.72 + r() * 0.28), pfad = [];
			for (let y = 0; y < ende; y += 6) { px += (r() - 0.5) * 2.6; pfad.push([px + Math.sin(y * 0.02 + s) * 5, y]); }
			x.strokeStyle = '#4a4a26'; x.lineWidth = 2; x.beginPath(); pfad.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke();
			pfad.forEach(([a, b], i) => {
				if (i % 2) return; const seite = (i / 2) % 2 ? 1 : -1, l = 15 + r() * 10, wi = seite * (0.35 + r() * 0.5);
				x.save(); x.translate(a, b); x.rotate(wi); x.fillStyle = `hsl(${72 + r() * 30},${38 + r() * 20}%,${28 + r() * 22}%)`;
				x.beginPath(); x.ellipse(0, l / 2, 2.6 + r() * 1.4, l / 2, 0, 0, TAU); x.fill();
				x.strokeStyle = 'rgba(210,225,150,0.35)'; x.lineWidth = 0.7; x.beginPath(); x.moveTo(0, 1); x.lineTo(0, l - 2); x.stroke(); x.restore();
			});
		}
		x.restore(); x.save(); x.beginPath(); x.rect(258, 0, 254, h); x.clip();
		for (let i = 0; i < 9; i++) { let px = 270 + r() * 230, py = h; x.strokeStyle = '#3a2f1e'; x.lineWidth = 2.2; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 14; k++) { px += (r() - 0.5) * 50; py -= 20 + r() * 30; x.lineTo(px, py); } x.stroke(); }
		for (let i = 0; i < 330; i++) {
			const px = 276 + r() * 220, py = 14 + r() * (h - 28), g = 9 + r() * 10;
			x.save(); x.translate(px, py); x.rotate((r() - 0.5) * 2.4); x.fillStyle = `hsl(${95 + r() * 40},${35 + r() * 25}%,${20 + r() * 20}%)`;
			x.beginPath(); x.moveTo(0, -g * 0.2); x.bezierCurveTo(g * 0.9, -g * 1.1, g * 1.5, -g * 0.1, g * 0.55, g * 0.35); x.bezierCurveTo(g * 0.5, g * 0.9, g * 0.1, g * 1.1, 0, g * 1.35);
			x.bezierCurveTo(-g * 0.1, g * 1.1, -g * 0.5, g * 0.9, -g * 0.55, g * 0.35); x.bezierCurveTo(-g * 1.5, -g * 0.1, -g * 0.9, -g * 1.1, 0, -g * 0.2); x.fill();
			x.strokeStyle = 'rgba(190,215,150,0.3)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(0, -g * 0.1); x.lineTo(0, g * 1.2); x.moveTo(0, g * 0.2); x.lineTo(g * 0.6, -g * 0.3); x.moveTo(0, g * 0.2); x.lineTo(-g * 0.6, -g * 0.3); x.stroke(); x.restore();
		}
		x.restore();
	}, { wdh: false }),
	farn: () => bild('farn', 128, 256, (x, w, h, r) => { // ein Farnwedel: unten der Stiel, oben die Spitze
		x.clearRect(0, 0, w, h); x.strokeStyle = '#3d5a24'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(64, h); x.lineTo(64, 8); x.stroke();
		for (let y = h - 26; y > 10; y -= 8.5) {
			const t = 1 - y / h, l = 54 * Math.pow(1 - t, 0.8) * (0.55 + 0.45 * Math.sin(Math.min(1, t * 3.2) * PI / 2)) + 5;
			for (const s of [-1, 1]) { x.save(); x.translate(64, y); x.rotate(s * (1.15 + t * 0.2)); x.fillStyle = `hsl(${96 + r() * 18},${42 + r() * 14}%,${32 + r() * 14}%)`; x.beginPath(); x.ellipse(0, -l / 2, 3.6, l / 2, 0, 0, TAU); x.fill(); x.restore(); }
		}
	}, { wdh: false }),
	weich: () => bild('weich', 128, 128, (x, w) => { // weicher runder Fleck (Rauch, Schein)
		const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.55)'); g.addColorStop(0.7, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(255,255,255,0)');
		x.fillStyle = g; x.fillRect(0, 0, w, w);
	}, { wdh: false }),
	wolke: () => bild('wolke', 128, 128, (x, w, h, r) => { // unregelmäßiger Rauchballen
		for (let i = 0; i < 22; i++) { const px = 64 + (r() - 0.5) * 52, py = 64 + (r() - 0.5) * 52, g0 = 16 + r() * 20, g = x.createRadialGradient(px, py, 0, px, py, g0); g.addColorStop(0, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
	}, { wdh: false }),
	glut: () => bild('glut', 128, 128, (x, w, h, r) => {
		x.fillStyle = '#0a0503'; x.fillRect(0, 0, w, h);
		koerne(x, w, h, r, 130, ['#ff7a1a', '#ff3b0a', '#ffb347', '#c2260a'], 0.35, 0.95, 2, 9);
		koerne(x, w, h, r, 90, ['#050302'], 0.4, 0.9, 2, 8);
	}),
	seerose: () => bild('seerose', 256, 256, (x, w, h, r) => {
		const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, '#5d8a3c'); g.addColorStop(0.75, '#3f6e2e'); g.addColorStop(1, '#6f8f3a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
		for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; x.strokeStyle = 'rgba(190,215,130,0.38)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(a) * 126, 128 + Math.sin(a) * 126); x.stroke(); }
		koerne(x, w, h, r, 90, ['#2c4f22', '#87a850', '#6a5a2a'], 0.08, 0.25, 2, 9);
	}, { wdh: false }),
	kielwelle: () => bild('kielwelle', 128, 128, (x, w, h) => { // Bugwelle: Spitze unten in der Mitte, zwei Arme nach oben außen
		x.clearRect(0, 0, w, h); x.lineCap = 'round';
		for (const [b, a] of [[16, 0.1], [9, 0.22], [4, 0.5]]) for (const s of [-1, 1]) {
			const g = x.createLinearGradient(0, h - 8, 0, 6); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
			x.strokeStyle = g; x.lineWidth = b; x.beginPath(); x.moveTo(64, h - 12); x.quadraticCurveTo(64 + s * 22, h - 60, 64 + s * 50, 10); x.stroke();
		}
	}, { wdh: false }),
	lack: () => bild('lack', 256, 512, (x, w, h, r) => { // gestrichene Stahltür: graugrün, Rost an Kanten und unten
		x.fillStyle = '#56665e'; x.fillRect(0, 0, w, h);
		koerne(x, w, h, r, 40, ['#4a5a52', '#627268'], 0.1, 0.25, 20, 60);
		for (let i = 0; i < 240; i++) { const unten = r() < 0.6, px = r() * w, py = unten ? h - r() * r() * 190 : r() * h, g0 = 1.5 + r() * (unten ? 12 : 5); x.globalAlpha = 0.25 + r() * 0.6; x.fillStyle = ['#7a4526', '#5c3018', '#96592e'][(r() * 3) | 0]; x.beginPath(); x.ellipse(px, py, g0, g0 * (0.6 + r()), r() * PI, 0, TAU); x.fill(); }
		x.globalAlpha = 1;
		for (let i = 0; i < 16; i++) { const px = r() * w, py = r() * h * 0.7, g = x.createLinearGradient(0, py, 0, py + 120); g.addColorStop(0, 'rgba(96,52,26,0.45)'); g.addColorStop(1, 'rgba(96,52,26,0)'); x.fillStyle = g; x.fillRect(px, py, 2 + r() * 5, 120); }
		x.strokeStyle = 'rgba(20,26,22,0.6)'; x.lineWidth = 3; x.strokeRect(18, 22, w - 36, h / 2 - 34); x.strokeRect(18, h / 2 + 12, w - 36, h / 2 - 34); // Sicken
		x.strokeStyle = 'rgba(190,205,195,0.22)'; x.lineWidth = 1.5; x.strokeRect(21, 25, w - 36, h / 2 - 34); x.strokeRect(21, h / 2 + 15, w - 36, h / 2 - 34);
	}, { wdh: false }),
	schild: () => bild('schild', 512, 360, (x, w, h, r) => {
		x.fillStyle = '#e9e5d8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#b3261e'; x.lineWidth = 14; x.strokeRect(12, 12, w - 24, h - 24);
		x.fillStyle = '#1b1b1b'; x.beginPath(); x.arc(256, 74, 9, 0, TAU); x.fill(); x.fillRect(249, 86, 14, 30); x.fillRect(244, 114, 8, 22); x.fillRect(260, 114, 8, 22); // Männchen
		x.strokeStyle = '#b3261e'; x.lineWidth = 12; x.beginPath(); x.arc(256, 96, 50, 0, TAU); x.stroke(); x.beginPath(); x.moveTo(221, 61); x.lineTo(291, 131); x.stroke();
		x.fillStyle = '#1b1b1b'; x.textAlign = 'center'; x.font = '700 58px "Arial Narrow", Arial, sans-serif'; x.fillText('Betreten verboten!', 256, 222, 440);
		x.font = '600 30px Arial, sans-serif'; x.fillText('Pumpstation · Lebensgefahr', 256, 272, 440);
		x.font = '400 22px Arial, sans-serif'; x.fillText('Eltern haften für ihre Kinder', 256, 312, 440);
		koerne(x, w, h, r, 70, ['#6b4a2a', '#8a6a3a', '#3a3a34'], 0.06, 0.3, 2, 16);
		for (const [px, py] of [[30, 30], [w - 30, 30], [30, h - 30], [w - 30, h - 30]]) { x.fillStyle = '#6a6a66'; x.beginPath(); x.arc(px, py, 7, 0, TAU); x.fill(); x.fillStyle = 'rgba(110,60,30,0.6)'; x.fillRect(px - 2, py + 5, 4, 26); }
	}, { wdh: false }),
	// Wasser: Normalenbild aus überlagerten Wellen (nahtlos)
	wasserN: () => bild('wasserN', 256, 256, (x, w, h) => {
		const d = x.createImageData(w, h), H = (u, v) => Math.sin(u * TAU * 3 + Math.sin(v * TAU * 2) * 1.3) * 0.5 + Math.sin(v * TAU * 5 + Math.cos(u * TAU * 2) * 1.1) * 0.3 + Math.sin((u + v) * TAU * 9) * 0.12 + Math.sin((u * 2 - v) * TAU * 7) * 0.1;
		for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
			const u = px / w, v = py / h, e = 1 / w, dx = (H(u + e, v) - H(u - e, v)) * 9, dy = (H(u, v + e) - H(u, v - e)) * 9, l = Math.hypot(dx, dy, 1), i = (py * w + px) * 4;
			d.data[i] = (-dx / l * 0.5 + 0.5) * 255; d.data[i + 1] = (-dy / l * 0.5 + 0.5) * 255; d.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; d.data[i + 3] = 255;
		}
		x.putImageData(d, 0, 0);
	}, { farbe: false }),
};

// ───────────────────────── Stoffe (Materialien) ─────────────────────────
// Glimmen: täuscht Licht von Leuchtbändern vor (ohne echte Lichter). code rechnet aus vOrtL (Ort im Modell) die Farbe „glimm“.
function mitGlimmen(m, code, name) {
	m.onBeforeCompile = sh => {
		sh.vertexShader = 'varying vec3 vOrtL;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOrtL = position;');
		sh.fragmentShader = 'varying vec3 vOrtL;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec3 glimm = vec3(0.0);\n' + code + '\ntotalEmissiveRadiance += diffuseColor.rgb * glimm; }');
	};
	m.customProgramCacheKey = () => 'glimm:' + name;
	return m;
}
// Wind: wiegt Halme (Gewicht wächst mit der Höhe) bzw. hängende Zweige (Gewicht wächst nach unten, nur linke Atlas-Hälfte)
function mitWind(m, staerke, haengt = false) {
	m.onBeforeCompile = sh => {
		sh.uniforms.uWind = wind;
		sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
		{
			#ifdef USE_INSTANCING
				vec3 wo = instanceMatrix[3].xyz;
			#else
				vec3 wo = vec3(position.x * 1.7, 0.0, position.z * 1.7);
			#endif
			float wh = ${haengt ? '(1.0 - uv.y) * step(uv.x, 0.5) * 1.6' : 'max(position.y, 0.0)'};
			float wa = sin(uWind * 1.3 + wo.x * 0.9 + wo.z * 0.6) + 0.45 * sin(uWind * 2.7 + wo.x * 2.3 - wo.z * 1.1);
			float wb = cos(uWind * 1.1 + wo.z * 0.8 - wo.x * 0.4);
			transformed.x += wa * wh * wh * ${staerke.toFixed(4)};
			transformed.z += wb * wh * wh * ${(staerke * 0.6).toFixed(4)};
		}`);
	};
	m.customProgramCacheKey = () => 'wind:' + staerke + haengt;
	return m;
}
const RING_GLIMMEN = `float ru = mod(vOrtL.y, 4.0);
	glimm = vec3(1.0, 0.97, 0.92) * (exp(-ru * 1.1) * 1.5 + exp(-(4.0 - ru) * 6.0) * 0.25 + 0.04) * step(vOrtL.y, -7.0);
	glimm += vec3(1.0, 0.95, 0.86) * exp(-abs(vOrtL.y - 2.9) * 0.55) * 0.45;`;
const TUNNEL_GLIMMEN = `float ld = abs(mod(vOrtL.z + 6.0, 6.0) - 3.0);
	glimm = vec3(0.8, 0.93, 1.0) * (exp(-ld * 0.5) * (0.35 + 0.65 * smoothstep(-1.0, 6.0, vOrtL.y)) + 0.06);
	glimm += vec3(1.0, 0.96, 0.9) * exp(-length(vec2(vOrtL.x - 2.5, vOrtL.y - 0.7)) * 1.6) * 0.6;`;
const S = {
	holz: () => einmal('s:holz', () => new THREE.MeshStandardMaterial({ map: B.holz(), vertexColors: true, roughness: 0.93 })),
	rumpf: () => einmal('s:rumpf', () => new THREE.MeshStandardMaterial({ map: B.planke(), vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })),
	rauh: () => einmal('s:rauh', () => new THREE.MeshStandardMaterial({ map: B.rauh(), vertexColors: true, roughness: 1 })),
	metall: () => einmal('s:metall', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.65 })),
	beton: () => einmal('s:beton', () => new THREE.MeshStandardMaterial({ map: B.beton(), vertexColors: true, roughness: 0.9 })),
	backstein: () => einmal('s:backstein', () => new THREE.MeshStandardMaterial({ map: B.backstein(), vertexColors: true, roughness: 0.95 })),
	blech: () => einmal('s:blech', () => new THREE.MeshStandardMaterial({ map: B.blech(), vertexColors: true, roughness: 0.6, metalness: 0.45 })),
	lack: () => einmal('s:lack', () => new THREE.MeshStandardMaterial({ map: B.lack(), vertexColors: true, roughness: 0.7, metalness: 0.3 })),
	laub: () => einmal('s:laub', () => mitWind(new THREE.MeshStandardMaterial({ map: B.laub(), vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }), 0.09, true)),
	stoff: () => einmal('s:stoff', () => new THREE.MeshStandardMaterial({ map: B.stoff(), roughness: 0.95, side: THREE.DoubleSide })),
	seil: () => einmal('s:seil', () => new THREE.MeshStandardMaterial({ color: 0xb9a47c, roughness: 1 })),
	ente: () => einmal('s:ente', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 })),
	halm: () => einmal('s:halm', () => mitWind(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), 0.085)),
	farn: () => einmal('s:farn', () => mitWind(new THREE.MeshStandardMaterial({ map: B.farn(), vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }), 0.11)),
	seerose: () => einmal('s:seerose', () => new THREE.MeshStandardMaterial({ map: B.seerose(), roughness: 0.45, side: THREE.DoubleSide })),
	bluete: () => einmal('s:bluete', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })),
	wasser: () => einmal('s:wasser', () => new THREE.MeshStandardMaterial({ color: 0x12303a, roughness: 0.12, metalness: 0.1, normalMap: B.wasserN(), normalScale: new THREE.Vector2(0.4, 0.4), transparent: true, opacity: 0.92 })),
	dunkel: () => einmal('s:dunkel', () => new THREE.MeshStandardMaterial({ map: B.beton(), vertexColors: true, roughness: 0.35 })),
	neon: () => einmal('s:neon', () => new THREE.MeshBasicMaterial({ vertexColors: true })),
	warn: () => einmal('s:warn', () => new THREE.MeshStandardMaterial({ map: B.warn(), emissiveMap: B.warn(), emissive: 0xffffff, emissiveIntensity: 0.22, roughness: 0.7 })),
	schachtBeton: () => einmal('s:schachtBeton', () => mitGlimmen(new THREE.MeshStandardMaterial({ map: B.beton(), vertexColors: true, roughness: 0.55 }), RING_GLIMMEN, 'ring')),
	schachtStahl: () => einmal('s:schachtStahl', () => mitGlimmen(new THREE.MeshStandardMaterial({ map: B.holz(), vertexColors: true, roughness: 0.55, metalness: 0 }), RING_GLIMMEN, 'ring')), // seit 12.12.: dunkles Holz (Stil der Halle)
	schachtMetall: () => einmal('s:schachtMetall', () => mitGlimmen(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.4 }), RING_GLIMMEN, 'ring')),
	tunnel: () => einmal('s:tunnel', () => mitGlimmen(new THREE.MeshStandardMaterial({ map: B.beton(), vertexColors: true, roughness: 0.6 }), TUNNEL_GLIMMEN, 'tunnel')),
	tunnelMetall: () => einmal('s:tunnelMetall', () => mitGlimmen(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6 }), TUNNEL_GLIMMEN, 'tunnel')),
};

// ───────────────────────── Formen-Helfer ─────────────────────────
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _f = new THREE.Color(), _v = V3(), _w = V3();
const vek = p => p.isVector3 ? p : V3(p[0], p[1], p[2]);
// Eckenfarbe setzen: feste Farbe oder Funktion (x, y, z, i) → Farbe
function faerbe(g, f) {
	const p = g.attributes.position, n = p.count, a = new Float32Array(n * 3);
	for (let i = 0; i < n; i++) {
		const c = typeof f === 'function' ? f(p.getX(i), p.getY(i), p.getZ(i), i) : f;
		if (c.isColor) _f.copy(c); else _f.set(c);
		a[i * 3] = _f.r; a[i * 3 + 1] = _f.g; a[i * 3 + 2] = _f.b;
	}
	g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
	return g;
}
// Bildkoordinaten aus dem Ort in Metern (je nach Flächenrichtung), mass = Meter je Bild
function weltUV(g, mass) {
	const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
	for (let i = 0; i < p.count; i++) {
		const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
		if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) / mass, p.getZ(i) / mass);
		else if (ax >= az) uv.setXY(i, p.getZ(i) / mass, p.getY(i) / mass);
		else uv.setXY(i, p.getX(i) / mass, p.getY(i) / mass);
	}
}
const tauscheUV = (g, su, sv) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * su, uv.getX(i) * sv); return g; };
// Teil: Form an ihren Platz bringen (p Ort, r Drehung, s Größe), einfärben (f), fertig zum Zusammenführen
function teil(geo, { p = [0, 0, 0], r = [0, 0, 0], s = 1, f = 0xffffff, uv = 0 } = {}) {
	const g = geo.index ? geo.toNonIndexed() : geo.clone();
	const sk = typeof s === 'number' ? [s, s, s] : s;
	g.applyMatrix4(_m.compose(V3(p[0], p[1], p[2]), _q.setFromEuler(_e.set(r[0], r[1], r[2])), V3(sk[0], sk[1], sk[2])));
	if (!g.attributes.normal) g.computeVertexNormals();
	if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
	if (uv) weltUV(g, uv);
	if (f !== null) faerbe(g, f); // f = null: vorhandene Eckenfarben behalten
	for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
	return g;
}
// Teile zu einem Gitter zusammenführen
function netz(teile, stoff, schatten = true) {
	const m = new THREE.Mesh(mergeGeometries(teile), stoff);
	m.castShadow = schatten; m.receiveShadow = true;
	return m;
}
// Kasten von Ecke zu Ecke; raster > 0 unterteilt (für weiche Farbverläufe)
function kiste(x0, y0, z0, x1, y1, z1, raster = 0) {
	const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0, n = v => raster ? Math.max(1, Math.round(v / raster)) : 1;
	return new THREE.BoxGeometry(sx, sy, sz, n(sx), n(sy), n(sz)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}
// Viereck aus vier Ecken, zeigt in Richtung „nach“
function viereck(a, b, c, d, nach) {
	const n = _v.subVectors(vek(b), vek(a)).cross(_w.subVectors(vek(d), vek(a))).normalize().clone();
	let P = [a, b, c, d];
	if (n.dot(vek(nach)) < 0) { P = [a, d, c, b]; n.negate(); }
	const g = new THREE.BufferGeometry(), pos = [], nor = [];
	for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(P[i][0], P[i][1], P[i][2]); nor.push(n.x, n.y, n.z); }
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
	g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2));
	return g;
}
// runder Stamm (Achse y), Maserung längs
const stamm = (rOben, rUnten, lang, seiten = 10) => tauscheUV(new THREE.CylinderGeometry(rOben, rUnten, lang, seiten, 1), lang, Math.max(0.25, rUnten * TAU));
// halbierter Stamm entlang x: Schnittfläche oben (y = 0), Rundung unten
function halbStamm(rad, lang) {
	const z = tauscheUV(new THREE.CylinderGeometry(rad, rad, lang, 12, 1, false, 0, PI), lang, rad * PI);
	const f = tauscheUV(new THREE.PlaneGeometry(rad * 2, lang).rotateY(-PI / 2), lang, rad * 2);
	return mergeGeometries([z, f]).rotateZ(-PI / 2);
}
// Stab zwischen zwei Punkten (r0 bei a, r1 bei b)
function stab(a, b, r0, r1 = r0, seiten = 6) {
	const A = vek(a), d = vek(b).clone().sub(A), l = d.length(), g = stamm(r1, r0, l, seiten);
	d.normalize();
	g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d));
	return g.translate(A.x + d.x * l / 2, A.y + d.y * l / 2, A.z + d.z * l / 2);
}
// Rohr durch Punkte
function rohr(punkte, r, seiten = 6, uvLang = 1, teile = 0) {
	const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte.map(p => vek(p).clone()), false, 'centripetal'), teile || punkte.length * 3, r, seiten, false), uv = g.attributes.uv;
	for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvLang, uv.getY(i) * 0.3);
	return g;
}
// unregelmäßiger Brocken (Stein, Moospolster, Glut)
function knolle(detail = 1, rauh = 0.25, saat = 1) {
	const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
	for (let i = 0; i < p.count; i++) {
		const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
		const d = 1 + rauh * (Math.sin(x * 2.3 + saat) * Math.sin(y * 2.9 + saat * 1.7) * Math.sin(z * 2.1 + saat * 0.6) + 0.5 * Math.sin(x * 5.1 + y * 4.3 + z * 4.7 + saat * 2.3));
		p.setXYZ(i, x * d, y * d, z * d);
	}
	g.computeVertexNormals();
	const n = g.attributes.normal;
	for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i).normalize().multiplyScalar(0.72).add(_w.fromBufferAttribute(n, i).multiplyScalar(0.28)).normalize(); n.setXYZ(i, _v.x, _v.y, _v.z); }
	return g;
}
// schreibt einen Stab als Dreiecke in Felder (für Formen, die sich später noch bewegen: Seile)
function schreibeStab(P, N, o, a, b, r, seiten) {
	const d = _v.subVectors(b, a).normalize().clone(), u = (Math.abs(d.y) < 0.95 ? V3(0, 1, 0) : V3(1, 0, 0)).cross(d).normalize(), w = d.clone().cross(u);
	const ecke = (k, e) => { const wi = k / seiten * TAU, cx = Math.cos(wi), sx = Math.sin(wi), nx = u.x * cx + w.x * sx, ny = u.y * cx + w.y * sx, nz = u.z * cx + w.z * sx; P[o] = e.x + nx * r; P[o + 1] = e.y + ny * r; P[o + 2] = e.z + nz * r; N[o] = nx; N[o + 1] = ny; N[o + 2] = nz; o += 3; };
	for (let k = 0; k < seiten; k++) { ecke(k, a); ecke(k + 1, a); ecke(k + 1, b); ecke(k, a); ecke(k + 1, b); ecke(k, b); }
	return o;
}

// Wolken: viele weiche, zur Kamera gedrehte Flecken in einem Zeichenaufruf (Rauch, Funken, Lichtschein)
class Wolken {
	constructor(max, { additiv = false, karte = B.weich(), farbe = 0xffffff } = {}) {
		const g = new THREE.InstancedBufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
		g.setIndex([0, 1, 2, 0, 2, 3]);
		this.ort = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
		this.daten = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); // Größe, Deckkraft, Drehung, Helligkeit
		g.setAttribute('aOrt', this.ort); g.setAttribute('aDaten', this.daten); g.instanceCount = 0;
		this.max = max; this.geo = g;
		const nebel = !additiv;
		this.stoff = new THREE.ShaderMaterial({
			uniforms: { ...(nebel ? THREE.UniformsUtils.clone(THREE.UniformsLib.fog) : {}), uKarte: { value: karte }, uFarbe: { value: new THREE.Color(farbe) } },
			vertexShader: `attribute vec3 aOrt; attribute vec4 aDaten; varying vec2 vUv; varying vec2 vDeck;
				#include <fog_pars_vertex>
				void main() {
					vUv = uv; vDeck = aDaten.yw;
					float c = cos(aDaten.z), s = sin(aDaten.z);
					vec4 mvPosition = modelViewMatrix * vec4(aOrt, 1.0);
					mvPosition.xy += vec2(position.x * c - position.y * s, position.x * s + position.y * c) * aDaten.x;
					gl_Position = projectionMatrix * mvPosition;
					#include <fog_vertex>
				}`,
			fragmentShader: `uniform sampler2D uKarte; uniform vec3 uFarbe; varying vec2 vUv; varying vec2 vDeck;
				#include <fog_pars_fragment>
				void main() {
					gl_FragColor = vec4(uFarbe * vDeck.y, texture2D(uKarte, vUv).a * vDeck.x);
					#include <tonemapping_fragment>
					#include <colorspace_fragment>
					#include <fog_fragment>
				}`,
			transparent: true, depthWrite: false, fog: nebel, blending: additiv ? THREE.AdditiveBlending : THREE.NormalBlending,
		});
		this.netz = new THREE.Mesh(g, this.stoff); this.netz.frustumCulled = false; this.netz.renderOrder = 3;
	}
	setze(i, x, y, z, groesse, deck, dreh = 0, hell = 1) { this.ort.setXYZ(i, x, y, z); this.daten.setXYZW(i, groesse, deck, dreh, hell); }
	fertig(n) { this.geo.instanceCount = n; this.ort.needsUpdate = true; this.daten.needsUpdate = true; }
}

// ───────────────────────── 1. Bank ─────────────────────────
// Rustikale Bank aus halbierten Stämmen. Sitzfläche oben bei y = 0.46, x −0.95…0.95, z −0.22…0.22, Lehne hinten (−z).
export function baueBank() {
	const gruppe = new THREE.Group(), r = zufall(11), holz = [], moos = [];
	const braun = () => { const c = mixF(0xd2cabd, 0xa39c90, r()); return (x, y) => c.clone().lerp(_f.set(0x5d6248), weich(0.22, 0, y) * 0.55); }; // unten feucht und grünlich
	// Sitz: zwei halbe Stämme, Schnittfläche oben
	holz.push(teil(halbStamm(0.108, 1.9), { p: [0, 0.46, 0.111], s: [1, 0.78, 1], f: braun() }));
	holz.push(teil(halbStamm(0.108, 1.86), { p: [-0.02, 0.458, -0.111], s: [1, 0.74, 1], f: braun() }));
	// Lehne: zwei halbe Stämme, Schnittfläche nach vorn, leicht nach hinten geneigt
	const neig = 0.17, lz = y => -0.3 - neig * y;
	holz.push(teil(halbStamm(0.1, 1.9), { p: [0, 0.665, lz(0.665) + 0.035], r: [PI / 2 - neig, 0, 0], s: [1, 0.6, 1], f: braun() }));
	holz.push(teil(halbStamm(0.092, 1.84), { p: [0.02, 0.88, lz(0.88) + 0.035], r: [PI / 2 - neig, 0, 0.012], s: [1, 0.6, 1], f: braun() }));
	for (const s of [-1, 1]) {
		const x = s * 0.68;
		holz.push(teil(stamm(0.074, 0.088, 0.4), { p: [x, 0.2, 0.11], r: [0, r() * 3, 0], f: braun() })); // Stumpf vorn
		holz.push(teil(stab([x, 0, lz(0) - 0.03], [x, 1.0, lz(1.0) - 0.03], 0.066, 0.052, 9), { f: braun() })); // Pfosten hinten trägt die Lehne
		holz.push(teil(stab([x, 0.335, -0.36], [x, 0.335, 0.2], 0.05, 0.046, 8), { f: braun() })); // Querholz unter dem Sitz
		holz.push(teil(stab([x + s * 0.05, 0.03, 0.2], [x, 0.3, -0.33], 0.03, 0.03, 6), { f: braun() })); // schräge Strebe
		for (const [mx, mz, g] of [[x, 0.11, 0.15], [x, lz(0) - 0.03, 0.12], [x + s * 0.1, 0.0, 0.08]])
			moos.push(teil(knolle(1, 0.3, r() * 40), { p: [mx + (r() - 0.5) * 0.04, 0.012, mz + (r() - 0.5) * 0.04], s: [g * (1 + r() * 0.4), 0.035 + r() * 0.03, g * (1 + r() * 0.4)], f: mixF(0x4f6a2c, 0x76893a, r()) }));
	}
	// Moospolster auf Lehne und Sitzende
	for (const [mx, my, mz, g] of [[-0.82, 0.462, -0.12, 0.07], [0.6, 0.955, lz(0.955) + 0.02, 0.06], [0.86, 0.462, 0.14, 0.05], [-0.3, 0.957, lz(0.957) + 0.02, 0.045]])
		moos.push(teil(knolle(1, 0.3, r() * 40), { p: [mx, my, mz], s: [g * 1.5, 0.014, g], f: mixF(0x4f6a2c, 0x76893a, r()) }));
	gruppe.add(netz(holz, S.holz()), netz(moos, S.rauh(), false));
	return { gruppe };
}

// ───────────────────────── 2. Feuerstelle ─────────────────────────
const FLAMME_V = `attribute float aSaat; uniform float uZeit; varying vec2 vUv; varying float vSaat;
	void main() {
		vUv = uv; vSaat = aSaat;
		vec3 p = position;
		p.x += sin(uZeit * 3.1 + aSaat * 40.0 + p.y * 5.0) * 0.035 * uv.y;
		p.z += cos(uZeit * 2.3 + aSaat * 23.0 + p.y * 4.0) * 0.035 * uv.y;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
	}`;
const FLAMME_F = `uniform float uZeit; uniform float uStaerke; varying vec2 vUv; varying float vSaat;
	float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
	float rausch(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
	float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * rausch(p); p *= 2.03; a *= 0.5; } return s; }
	void main() {
		float x = vUv.x * 2.0 - 1.0, y = vUv.y;
		float n = fbm(vec2(x * 2.2 + vSaat * 17.0, y * 3.0 - uZeit * 2.4 + vSaat * 9.0));
		float n2 = fbm(vec2(x * 4.5 - vSaat * 11.0, y * 6.0 - uZeit * 4.2));
		x += (n2 - 0.5) * 0.55 * y;                                    // Züngeln
		float hoch = y / (0.3 + 0.7 * uStaerke);
		float breit = 0.62 * (1.0 - pow(clamp(hoch, 0.0, 1.0), 0.8)) + 0.02;   // unten breit, oben spitz
		float form = 1.0 - smoothstep(breit * 0.35, breit, abs(x));
		float k = form * smoothstep(0.0, 0.45, n * 1.5 - hoch * 0.95 + 0.2) * smoothstep(0.0, 0.07, y) * smoothstep(0.0, 0.06, uStaerke);
		vec3 f = mix(vec3(0.85, 0.12, 0.02), vec3(1.0, 0.45, 0.07), smoothstep(0.1, 0.5, k));
		f = mix(f, vec3(1.0, 0.86, 0.45), smoothstep(0.55, 0.95, k) * (1.0 - hoch * 0.6));
		gl_FragColor = vec4(f * k * 1.5, k);
		#include <tonemapping_fragment>
		#include <colorspace_fragment>
	}`;
const flammenForm = () => einmal('g:flammen', () => {
	const t = [];
	const eins = (b, h, w, x, z, saat) => { const g = new THREE.PlaneGeometry(b, h, 1, 5).translate(0, h / 2, 0).rotateY(w).translate(x, 0, z); g.setAttribute('aSaat', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(saat), 1)); t.push(g); };
	eins(0.66, 1.0, 0, 0, 0, 0.11); eins(0.66, 1.0, PI / 3, 0, 0, 0.47); eins(0.66, 1.0, -PI / 3, 0, 0, 0.83);
	eins(0.42, 0.62, PI / 2, 0.09, 0.05, 0.29); eins(0.42, 0.62, 0.35, -0.08, -0.07, 0.65); eins(0.4, 0.55, -0.9, 0.02, 0.1, 0.93);
	return mergeGeometries(t);
});
// Lagerfeuer im Steinkreis. update(t, dt, staerke): staerke 0 = nur Glut, 1 = volles Feuer. lichtPunkt = Platz für ein PointLight.
export function baueFeuerstelle(groesse = 1) {
	const gruppe = new THREE.Group(), innen = new THREE.Group(), r = zufall(23), G = groesse;
	innen.scale.setScalar(G); gruppe.add(innen);
	const steine = [], n = 11;
	for (let i = 0; i < n; i++) {
		const w = i / n * TAU + (r() - 0.5) * 0.22, rad = 0.4 + (r() - 0.5) * 0.06, s = 0.085 + r() * 0.045, c = mixF(0x98958e, 0x62605a, r());
		steine.push(teil(knolle(2, 0.2, i * 7.3), { p: [Math.cos(w) * rad, s * 0.5, Math.sin(w) * rad], r: [r() * 0.5, r() * TAU, r() * 0.5], s: [s * (1.05 + r() * 0.45), s * (0.7 + r() * 0.3), s * (0.9 + r() * 0.4)], f: (x, y, z) => c.clone().lerp(_f.set(0x1d1a18), weich(0.42, 0.25, Math.hypot(x, z)) * 0.7) })); // innen verrußt
	}
	for (let i = 0; i < 5; i++) { const w = r() * TAU, s = 0.03 + r() * 0.025; steine.push(teil(knolle(1, 0.25, i * 3.1 + 50), { p: [Math.cos(w) * (0.5 + r() * 0.12), s * 0.4, Math.sin(w) * (0.5 + r() * 0.12)], s: [s * 1.3, s * 0.7, s], f: mixF(0x8a8780, 0x5d5a55, r()) })); }
	steine.push(teil(new THREE.CircleGeometry(0.39, 16), { p: [0, 0.012, 0], r: [-PI / 2, 0, 0], f: (x, y, z) => mixF(0x2b2826, 0x4a4743, Math.hypot(x, z) / 0.39) })); // Asche
	innen.add(netz(steine, S.rauh(), false));
	// Scheite: Tipi + zwei liegende
	const holz = [], kohle = (x, y, z) => mixF(0xb8ae9e, 0x0f0c0a, weich(0.3, 0.1, Math.hypot(x, z)) * 0.9 + weich(0.12, 0.3, y) * 0.5);
	for (let i = 0; i < 6; i++) {
		const w = i / 6 * TAU + r() * 0.4, rad = 0.25 + r() * 0.04;
		holz.push(teil(stab([Math.cos(w) * rad, 0.03, Math.sin(w) * rad], [Math.cos(w + 2.7) * 0.05, 0.31 + r() * 0.09, Math.sin(w + 2.7) * 0.05], 0.036 + r() * 0.012, 0.03, 7), { f: kohle }));
	}
	holz.push(teil(stab([-0.22, 0.045, 0.1], [0.2, 0.05, -0.08], 0.042, 0.04, 7), { f: kohle }), teil(stab([0.05, 0.05, -0.22], [-0.06, 0.06, 0.2], 0.04, 0.036, 7), { f: kohle }));
	innen.add(netz(holz, S.holz(), false));
	// Glut
	const glutTeile = [];
	for (let i = 0; i < 9; i++) { const w = r() * TAU, rad = r() * 0.17, s = 0.035 + r() * 0.03; glutTeile.push(teil(knolle(1, 0.3, i * 5.7), { p: [Math.cos(w) * rad, 0.025 + r() * 0.035, Math.sin(w) * rad], s: [s * 1.3, s * 0.8, s] })); }
	const glutStoff = new THREE.MeshStandardMaterial({ color: 0x1a0f0a, emissive: 0xff5a1e, emissiveMap: B.glut(), emissiveIntensity: 2, roughness: 1 });
	innen.add(netz(glutTeile, glutStoff, false));
	// Flammen
	const flammStoff = new THREE.ShaderMaterial({ uniforms: { uZeit: { value: 0 }, uStaerke: { value: 1 } }, vertexShader: FLAMME_V, fragmentShader: FLAMME_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
	const flammen = new THREE.Mesh(flammenForm(), flammStoff); flammen.position.y = 0.04; flammen.renderOrder = 2; innen.add(flammen);
	// Funken und Rauch
	const NF = 16, funken = new Wolken(NF, { additiv: true, farbe: 0xffa040 }), F = [];
	for (let i = 0; i < NF; i++) F.push({ leben: 0, alter: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
	const NR = 7, rauch = new Wolken(NR, { karte: B.wolke(), farbe: 0x8a8c90 });
	innen.add(funken.netz, rauch.netz);
	let offen = 0;
	function update(t, dt = 0.016, staerke = 1) {
		const s = klemme(staerke), flack = 0.8 + 0.2 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + 0.1 * Math.sin(t * 23);
		flammStoff.uniforms.uZeit.value = t; flammStoff.uniforms.uStaerke.value = s; flammen.visible = s > 0.02;
		glutStoff.emissiveIntensity = (1.1 + 1.6 * s) * flack + 0.25 * Math.sin(t * 1.7);
		// Funken: steigen in Kringeln auf und verglühen
		offen += dt * (0.8 + 7 * s);
		for (const f of F) {
			if (f.alter >= f.leben) { if (offen < 1) continue; offen -= 1; f.alter = 0; f.leben = 0.9 + Math.random() * 1.3; const w = Math.random() * TAU, rad = Math.random() * 0.12; f.x = Math.cos(w) * rad; f.z = Math.sin(w) * rad; f.y = 0.15 + Math.random() * 0.25; f.vx = (Math.random() - 0.5) * 0.3; f.vz = (Math.random() - 0.5) * 0.3; f.vy = 0.7 + Math.random() * 0.9; }
			f.alter += dt; f.x += (f.vx + Math.sin(t * 6 + f.leben * 30) * 0.25) * dt; f.z += (f.vz + Math.cos(t * 5 + f.leben * 20) * 0.25) * dt; f.y += f.vy * dt; f.vy *= 1 - 0.5 * dt;
		}
		offen = Math.min(offen, 2);
		F.forEach((f, i) => { const k = f.alter < f.leben ? 1 - f.alter / f.leben : 0; funken.setze(i, f.x, f.y, f.z, 0.035 * G * (0.5 + k), k > 0 ? 0.9 : 0, 0, 0.4 + k); });
		funken.fertig(NF);
		for (let i = 0; i < NR; i++) {
			const a = (t * 0.16 + i / NR) % 1, w = i * 2.4;
			rauch.setze(i, Math.sin(w + a * 3) * 0.18 * a + a * a * 0.35, 0.45 + 0.5 * s + a * 2.6, Math.cos(w * 1.3 + a * 2) * 0.18 * a, (0.35 + a * 1.1) * G, Math.sin(PI * a) * (0.1 + 0.12 * s), w + a * 1.5, 0.75);
		}
		rauch.fertig(NR);
	}
	update(0, 0.016, 1);
	return { gruppe, update, lichtPunkt: V3(0, 0.4 * G, 0) };
}

// ───────────────────────── 3. Ruderboot ─────────────────────────
// Geklinkertes Holzboot, Bug nach +Z, y = 0 ist die Wasserlinie. ruder[0] = links (+X, Backbord), ruder[1] = rechts (−X).
export function baueRuderboot() {
	const gruppe = new THREE.Group(), L = 3.6, BR = 1.3, NT = 26, PL = 6, r = zufall(31);
	const zVon = t => -L / 2 + t * (L - 0.1);
	const hb = t => BR / 2 * (t < 0.42 ? 0.7 + 0.3 * Math.sin(t / 0.42 * PI / 2) : Math.pow(Math.max(0, Math.cos((t - 0.42) / 0.58 * PI / 2)), 0.62));
	const kiel = t => -0.25 + 0.05 * Math.pow(Math.max(0, 1 - t / 0.3), 2) + 0.27 * Math.pow(Math.max(0, (t - 0.55) / 0.45), 2.2);
	const bord = t => 0.44 + 0.14 * t * t * t + 0.04 * (1 - t) * (1 - t);
	// Punkt auf der Bordwand: t längs (0 Heck … 1 Bug), s vom Kiel (0) zur Oberkante (1), aus = nach außen versetzt (Klinker)
	const ort = (t, s, seite = 1, aus = 0) => { const k = kiel(t), o = bord(t); return [seite * (hb(t) * Math.pow(s, 0.5) + aus), k + (o - k) * Math.pow(s, 1.5) - aus * 0.5, zVon(t) + 0.1 * s * weich(0.6, 1, t)]; };
	const xBei = (t, y) => hb(t) * Math.pow(klemme((y - kiel(t)) / (bord(t) - kiel(t))), 1 / 3); // halbe Innenbreite in Höhe y
	const tVon = z => (z + L / 2) / (L - 0.1);
	// Rumpf: je Seite sechs überlappende Planken
	const rumpf = [];
	for (const seite of [1, -1]) for (let k = 0; k < PL; k++) {
		const pos = [], uv = [], idx = [], ton = k === PL - 1 ? new THREE.Color(0x86b090) : mixF(0xe6ddd0, 0xb8ad9c, r());
		for (let i = 0; i <= NT; i++) {
			const t = i / NT;
			pos.push(...ort(t, k / PL, seite, k ? 0.013 : 0), ...ort(t, (k + 1) / PL, seite, 0)); uv.push(t * 3.6, 0, t * 3.6, 1);
			if (i < NT) { const a = i * 2, b = a + 2, c = a + 3, d = a + 1; seite > 0 ? idx.push(a, d, c, a, c, b) : idx.push(a, c, d, a, b, c); }
		}
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
		rumpf.push(teil(g, { f: ton }));
	}
	{ // Spiegel (Heckbrett)
		const pos = [], uv = [], idx = [], NS = 12;
		for (let j = 0; j <= NS; j++) { const p = ort(0, j / NS); pos.push(-p[0], p[1], p[2], p[0], p[1], p[2]); uv.push(-p[0], p[1] * 4, p[0], p[1] * 4); if (j < NS) { const a = j * 2; idx.push(a, a + 2, a + 3, a, a + 3, a + 1); } }
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
		rumpf.push(teil(g, { f: 0xc8bcaa }));
	}
	const rumpfNetz = netz(rumpf, S.rumpf()); gruppe.add(rumpfNetz);
	// Holzteile: Dollbord, Kiel und Steven, Spanten, Bodenbretter, Duchten
	const holz = [], dunkel = () => mixF(0xa89c8a, 0x847868, r()), hell = () => mixF(0xe0d8ca, 0xc4baa8, r());
	for (const seite of [1, -1]) {
		const pkt = []; for (let i = 0; i <= 16; i++) { const p = ort(i / 16, 1, seite); pkt.push([p[0] + seite * 0.008, p[1] + 0.012, p[2]]); }
		holz.push(teil(rohr(pkt, 0.027, 6, 3.7, 40), { f: dunkel() }));
		const leiste = []; for (let i = 0; i <= 16; i++) { const p = ort(i / 16, 0.86, seite, 0.02); leiste.push(p); } // Scheuerleiste
		holz.push(teil(rohr(leiste, 0.014, 5, 3.7, 40), { f: 0x6e6456 }));
	}
	{
		const pkt = []; for (let i = 0; i <= 12; i++) pkt.push([0, kiel(i / 12) - 0.02, zVon(i / 12)]);
		for (const s of [0.3, 0.55, 0.8, 1]) { const p = ort(1, s); pkt.push([0, p[1], p[2] + 0.025]); }
		pkt.push([0, bord(1) + 0.09, zVon(1) + 0.125]);
		holz.push(teil(rohr(pkt, 0.032, 6, 4, 50), { s: [0.6, 1, 1], f: 0x857a6a }));
	}
	for (const t of [0.1, 0.21, 0.32, 0.43, 0.54, 0.65, 0.76, 0.87]) {
		const pkt = [];
		for (const s of [1, 0.8, 0.6, 0.42, 0.26, 0.12, 0.03]) { const p = ort(t, s, -1); pkt.push([p[0] * 0.972, p[1] + 0.014, p[2]]); }
		for (const s of [0.03, 0.12, 0.26, 0.42, 0.6, 0.8, 1]) { const p = ort(t, s, 1); pkt.push([p[0] * 0.972, p[1] + 0.014, p[2]]); }
		holz.push(teil(rohr(pkt, 0.017, 4, 2, 36), { f: dunkel() }));
	}
	for (let i = -2; i <= 2; i++) holz.push(teil(kiste(i * 0.115 - 0.054, -0.15, -1.3, i * 0.115 + 0.054, -0.13, 0.62), { f: hell(), uv: 1 }));
	const ducht = (z, y, tiefe) => { const w = xBei(tVon(z), y) - 0.012; holz.push(teil(kiste(-w, y - 0.032, z - tiefe / 2, w, y, z + tiefe / 2), { f: hell(), uv: 1 })); for (const s of [-1, 1]) holz.push(teil(kiste(s * w - 0.03, y - 0.1, z - 0.03, s * w + 0.03, y - 0.03, z + 0.03), { f: dunkel(), uv: 1 })); };
	const SITZ = 0.235;
	ducht(0.15, SITZ, 0.26); ducht(-1.5, SITZ, 0.46); ducht(1.08, 0.3, 0.2);
	holz.push(teil(kiste(-0.02, -0.14, 0.13, 0.02, SITZ - 0.03, 0.17), { f: dunkel(), uv: 1 })); // Stütze unter der Ruderducht
	// Dollen
	const metall = [], DZ = -0.2, dt = tVon(DZ), dx = hb(dt) + 0.012, dy = bord(dt) + 0.04;
	for (const s of [-1, 1]) {
		holz.push(teil(kiste(s * dx - 0.035, dy - 0.03, DZ - 0.11, s * dx + 0.035, dy + 0.005, DZ + 0.11), { f: dunkel(), uv: 1 }));
		metall.push(teil(stab([s * dx, dy, DZ], [s * dx, dy + 0.035, DZ], 0.009), { f: 0x55595c }));
		for (const v of [-1, 1]) metall.push(teil(stab([s * dx, dy + 0.03, DZ + v * 0.008], [s * dx, dy + 0.095, DZ + v * 0.036], 0.007), { f: 0x55595c }));
		metall.push(teil(stab([s * dx, dy + 0.035, DZ - 0.012], [s * dx, dy + 0.035, DZ + 0.012], 0.009), { f: 0x55595c }));
	}
	metall.push(teil(new THREE.TorusGeometry(0.035, 0.007, 5, 10), { p: [0, bord(1) - 0.02, zVon(1) + 0.14], r: [0.3, 0, 0], f: 0x6a5a4c })); // Ring am Bug
	gruppe.add(netz(holz, S.holz()), netz(metall, S.metall()));
	// Ruder: liegen in den Dollen; Schaft entlang +X der Ruder-Gruppe, Blatt außen
	const ruderForm = einmal('g:ruder', () => mergeGeometries([
		teil(stamm(0.02, 0.017, 2.0, 8), { p: [0.45, 0, 0], r: [0, 0, -PI / 2], f: 0xddd4c4 }),
		teil(stamm(0.0175, 0.0175, 0.17, 8), { p: [-0.47, 0, 0], r: [0, 0, -PI / 2], f: 0x8a7e6e }),
		teil(stamm(0.027, 0.027, 0.15, 8), { p: [0, 0, 0], r: [0, 0, -PI / 2], f: 0x3f3229 }),
		teil(new THREE.CylinderGeometry(0.078, 0.026, 0.66, 10, 3), { p: [1.62, 0, 0], r: [0, 0, -PI / 2], s: [1, 1, 0.13], f: (x) => mixF(0xddd4c4, 0xb0a694, weich(1.3, 1.95, x)) }),
	]));
	const ruder = [];
	for (const s of [1, -1]) {
		const halter = new THREE.Group(); halter.position.set(s * dx, dy + 0.05, DZ); halter.scale.x = s;
		const o = new THREE.Group(); o.rotation.order = 'YZX';
		const m = new THREE.Mesh(ruderForm, S.holz()); m.castShadow = true; o.add(m); halter.add(o); gruppe.add(halter); ruder.push(o);
	}
	// phase: 0 = Blätter vorn eintauchen, 0…π durchziehen, π…2π ausheben und flach vorbringen. kraft 0 = Ruder ruhen schräg nach hinten.
	function rudere(phase, kraft = 1) {
		const k = klemme(kraft * 3), nass = weich(-0.15, 0.4, Math.sin(phase)), A = 0.4 + 0.22 * klemme(kraft);
		const gier = mische(1.2, -A * Math.cos(phase), k), neig = mische(0.05, mische(-0.12, -0.375, nass), k), roll = mische(PI / 2, (1 - nass) * PI / 2, k);
		for (const o of ruder) o.rotation.set(roll, gier, neig);
	}
	rudere(0, 0);
	// Wassermaske: unsichtbarer Deckel in Bordhöhe, schreibt nur Tiefe → durchsichtiges Wasser wird im Boot nicht gezeichnet
	{
		const pos = [], idx = [];
		for (let i = 0; i <= NT; i++) { const p = ort(i / NT, 1); pos.push(-p[0], p[1] - 0.01, p[2], p[0], p[1] - 0.01, p[2]); if (i < NT) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
		var wasserMaske = new THREE.Mesh(g, einmal('s:maske', () => new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })));
		wasserMaske.renderOrder = 1; gruppe.add(wasserMaske);
	}
	gruppe.traverse(o => { if (o.isMesh && o !== wasserMaske) o.castShadow = true; });
	const sitze = [{ x: 0, y: SITZ, z: 0.15, richtung: PI }, { x: 0, y: SITZ, z: -1.5, richtung: 0 }];
	return { gruppe, ruder, rudere, sitze, laenge: L, breite: BR, wasserMaske };
}

// ───────────────────────── 4. Hängematte ─────────────────────────
// a, b = Aufhängepunkte (am besten Stamm-Mitte in Aufhängehöhe) in Eltern-Koordinaten; die Gruppe bleibt bei 0.
export function baueHaengematte(a, b, durchhang = 0.9) {
	const gruppe = new THREE.Group(), ab = b.clone().sub(a), D = ab.length(), quer = V3(-ab.z, 0, ab.x);
	if (quer.lengthSq() < 1e-6) quer.set(1, 0, 0); quer.normalize();
	const flach = V3(ab.x, 0, ab.z).normalize();
	const LS = Math.min(2.3, D * 0.68), u0 = 0.5 - LS / D / 2, u1 = 1 - u0, uR0 = u0 * 0.55, uR1 = 1 - uR0;
	const NU = 26, NV = 8, BREIT = 1.25, SCHLAUFE = 0.17, NS = 10;
	let last = 0;
	const mitte = (u, z) => z.copy(a).addScaledVector(ab, u).setY(a.y + ab.y * u - durchhang * (1 + 0.14 * last) * 4 * u * (1 - u) - 0.13 * last * Math.exp(-(((u - 0.5) / 0.2) ** 2)));
	const tuch = (u, v, z) => { // v −1…1 quer
		const w = BREIT / 2 * (1 - 0.14 * last) * (0.16 + 0.84 * Math.pow(Math.sin(PI * klemme((u - u0) / (u1 - u0))), 0.45));
		mitte(u, z).addScaledVector(quer, v * w * (1 - 0.18 * v * v)); z.y += v * v * w * (0.32 + 0.35 * last); // Ränder hochgezogen
		return z;
	};
	// Stoff
	const stoffGeo = new THREE.BufferGeometry(), sp = new Float32Array((NU + 1) * (NV + 1) * 3), suv = [], sidx = [];
	for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { suv.push(j / NV, i / NU * 2.5); if (i < NU && j < NV) { const p = i * (NV + 1) + j, q = p + NV + 1; sidx.push(p, q, p + 1, p + 1, q, q + 1); } }
	stoffGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); stoffGeo.setAttribute('uv', new THREE.Float32BufferAttribute(suv, 2)); stoffGeo.setIndex(sidx);
	// Seile: 2 Tragseile, je Ende NV+1 Schnüre, 2 Schlaufen um die Stämme
	const zahl = (2 * 6 + 2 * (NV + 1) * 3 + 2 * NS * 5) * 18, rp = new Float32Array(zahl), rn = new Float32Array(zahl), seilGeo = new THREE.BufferGeometry();
	seilGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3)); seilGeo.setAttribute('normal', new THREE.BufferAttribute(rn, 3));
	const p0 = V3(), p1 = V3(), ring = V3();
	const liege = { x: 0, y: 0, z: 0, richtung: 0, neigung: 0 }, kopfEnde = V3(), kopfBeiB = b.y >= a.y;
	function forme() {
		let k = 0;
		for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { tuch(mische(u0, u1, i / NU), j / NV * 2 - 1, p0); sp[k++] = p0.x; sp[k++] = p0.y; sp[k++] = p0.z; }
		stoffGeo.attributes.position.needsUpdate = true; stoffGeo.computeVertexNormals(); stoffGeo.computeBoundingSphere();
		let o = 0;
		for (const [e, uR, uT, s] of [[a, uR0, u0, 1], [b, uR1, u1, -1]]) {
			mitte(uR, ring); p0.copy(e).addScaledVector(flach, s * SCHLAUFE);
			o = schreibeStab(rp, rn, o, p0, ring, 0.011, 6);
			for (let j = 0; j <= NV; j++) o = schreibeStab(rp, rn, o, ring, tuch(uT, j / NV * 2 - 1, p1), 0.0035, 3);
			for (let i = 0; i < NS; i++) { const w0 = i / NS * TAU, w1 = (i + 1) / NS * TAU; p0.set(e.x + Math.cos(w0) * SCHLAUFE, e.y + Math.sin(w0 * 2) * 0.01, e.z + Math.sin(w0) * SCHLAUFE); p1.set(e.x + Math.cos(w1) * SCHLAUFE, e.y + Math.sin(w1 * 2) * 0.01, e.z + Math.sin(w1) * SCHLAUFE); o = schreibeStab(rp, rn, o, p0, p1, 0.011, 5); }
		}
		seilGeo.attributes.position.needsUpdate = true; seilGeo.attributes.normal.needsUpdate = true; seilGeo.computeBoundingSphere();
		tuch(0.5, 0, p0); liege.x = p0.x; liege.y = p0.y; liege.z = p0.z;
		tuch(kopfBeiB ? u1 : u0, 0, kopfEnde); tuch(kopfBeiB ? u0 : u1, 0, p1);
		liege.richtung = Math.atan2(kopfEnde.x - p1.x, kopfEnde.z - p1.z); liege.neigung = Math.atan2(kopfEnde.y - p1.y, Math.hypot(kopfEnde.x - p1.x, kopfEnde.z - p1.z));
	}
	forme();
	const stoff = new THREE.Mesh(stoffGeo, S.stoff()), seile = new THREE.Mesh(seilGeo, S.seil());
	stoff.castShadow = seile.castShadow = true; stoff.receiveShadow = true;
	gruppe.add(stoff, seile);
	// liege und kopfEnde werden bei setzeBelastung mitgeführt (gleiche Objekte, neue Werte)
	return { gruppe, liege, kopfEnde, setzeBelastung(f) { last = klemme(f); forme(); } };
}

// ───────────────────────── 5. Lichterkette ─────────────────────────
export function baueLichterkette(punkte, anzahl = 30, farbe = 0xffd28a) {
	const gruppe = new THREE.Group(), pfad = [], TEILE = 12;
	for (let i = 0; i < punkte.length - 1; i++) {
		const p = punkte[i], q = punkte[i + 1], hang = 0.07 * p.distanceTo(q) + 0.05;
		for (let k = i ? 1 : 0; k <= TEILE; k++) { const u = k / TEILE; pfad.push(p.clone().lerp(q, u).setY(mische(p.y, q.y, u) - hang * 4 * u * (1 - u))); }
	}
	const n = pfad.length - 1, P = new Float32Array(n * 4 * 18), N = new Float32Array(n * 4 * 18), lang = [0];
	let o = 0;
	for (let i = 0; i < n; i++) { o = schreibeStab(P, N, o, pfad[i], pfad[i + 1], 0.006, 4); lang.push(lang[i] + pfad[i].distanceTo(pfad[i + 1])); }
	const kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.BufferAttribute(P, 3)); kg.setAttribute('normal', new THREE.BufferAttribute(N, 3));
	gruppe.add(new THREE.Mesh(kg, einmal('s:kabel', () => new THREE.MeshStandardMaterial({ color: 0x1b2018, roughness: 0.8 }))));
	// Birnchen
	const birnen = new THREE.InstancedMesh(einmal('g:birne', () => new THREE.SphereGeometry(0.021, 8, 6).scale(1, 1.3, 1)), einmal('s:birne' + farbe, () => {
		const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: farbe, emissiveIntensity: 4, roughness: 0.4 });
		m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n\ttotalEmissiveRadiance *= vColor.rgb;\n#endif'); };
		m.customProgramCacheKey = () => 'birne';
		return m;
	}), anzahl);
	const schein = new Wolken(anzahl, { additiv: true, farbe }), orte = [], c = new THREE.Color();
	for (let k = 0, i = 0; k < anzahl; k++) {
		const ziel = (k + 0.5) / anzahl * lang[n];
		while (i < n - 1 && lang[i + 1] < ziel) i++;
		const p = pfad[i].clone().lerp(pfad[i + 1], (ziel - lang[i]) / Math.max(1e-6, lang[i + 1] - lang[i])); p.y -= 0.04;
		orte.push(p); birnen.setMatrixAt(k, _m.makeTranslation(p.x, p.y, p.z)); birnen.setColorAt(k, c.setScalar(1));
	}
	birnen.instanceMatrix.needsUpdate = true; gruppe.add(birnen, schein.netz);
	function update(t) {
		for (let k = 0; k < anzahl; k++) {
			let f = 0.88 + 0.09 * Math.sin(t * 2.3 + k * 1.7) + 0.04 * Math.sin(t * 13 + k * 9.1);
			if (k % 11 === 4) f *= Math.sin(t * 27 + k) * Math.sin(t * 3.1) > 0.55 ? 0.35 : 1; // ein Wackelkontakt
			birnen.setColorAt(k, c.setScalar(f)); const p = orte[k]; schein.setze(k, p.x, p.y, p.z, 0.34, 0.5 * f, 0, 1);
		}
		birnen.instanceColor.needsUpdate = true; schein.fertig(anzahl);
	}
	update(0);
	return { gruppe, update };
}

// ───────────────────────── 6. Ente ─────────────────────────
// Stockente, schwimmt: y = 0 ist die Wasserlinie. tempo 0…1 = wie schnell sie gerade schwimmt.
// gans = Kanadagans (12.12., Fotos von Ole): graubrauner Rumpf, helle Brust, langer schwarzer Hals, weißer Kinnfleck; gut doppelt so groß
export function baueEnte(erpel = true, gans = false) {
	const gruppe = new THREE.Group(), innen = new THREE.Group(), r = zufall(gans ? 47 : erpel ? 41 : 43), kreuz = Math.random() * 10;
	if (gans) gruppe.scale.setScalar(2.15);
	gruppe.add(innen);
	// Rumpf aus einer verformten Kugel; Farben nach Lage auf der Einheitskugel
	const kg = new THREE.SphereGeometry(1, 22, 14), p = kg.attributes.position, einheit = [];
	for (let i = 0; i < p.count; i++) {
		let x = p.getX(i), y = p.getY(i), z = p.getZ(i); einheit.push([x, y, z]);
		const heck = Math.max(0, (-z - 0.3) / 0.7), brust = Math.max(0, (z - 0.4) / 0.6);
		x *= (1 - 0.72 * heck * heck) * (1 - 0.3 * brust * brust); y = y * (1 - 0.62 * heck) * (y > 0 ? 0.85 : 1) + heck * heck * 0.62 + brust * 0.12;
		p.setXYZ(i, x * 0.105, y * 0.085 + 0.032, z * 0.2 - heck * 0.03);
	}
	kg.computeVertexNormals();
	const farbeRumpf = (X, Y, Z, i) => {
		const [x, y, z] = einheit[i], sprenkel = Math.sin(x * 23 + z * 31) * Math.sin(y * 29 + z * 17);
		if (gans) {
			if (z < -0.8) return y > 0.1 ? 0x1a1816 : 0xeeeae2; // Schwanz schwarz, Unterschwanz weiß
			if (z > 0.3 && y < 0.3) return mixF(0xd8cfc0, 0xc4b8a4, r()); // helle Brust
			if (y > 0.35) return mixF(0x6e5e4c, 0x5a4b3c, klemme(0.5 + sprenkel * 1.2)); // Flügel mit Schuppenmuster
			return mixF(0x8a7a66, 0x75664f, r() * 0.6 + sprenkel * 0.3);
		}
		if (Math.abs(x) > 0.55 && z > -0.55 && z < -0.12 && y > 0.05 && y < 0.55) return z > -0.2 || z < -0.47 ? 0xe8e6e0 : 0x2a4f9e; // Flügelspiegel
		if (erpel) {
			if (z < -0.8) return y > 0.2 ? 0x1d1b1a : 0xe6e3da; // Bürzel schwarz, Schwanz weiß
			if (z > 0.4 && y < 0.75) return mixF(0x5f3526, 0x4a281c, r());
			if (y > 0.5) return mixF(0x77695a, 0x5f5346, r());
			return mixF(0xc2beb4, 0xa9a59b, r() * 0.6 + sprenkel * 0.2);
		}
		return mixF(y < -0.2 ? 0xb39c78 : 0x94744d, 0x4b3524, klemme(sprenkel * 1.6 + r() * 0.45 - 0.1));
	};
	const rumpf = [teil(faerbe(kg, farbeRumpf), { f: null })];
	for (const s of [-1, 1]) rumpf.push(teil(new THREE.ConeGeometry(0.03, 0.07, 5), { p: [s * 0.04, -0.075, -0.05], r: [-1.9, 0, 0], s: [1, 1, 0.3], f: gans ? 0x1a1a1a : 0xe07a1f })); // Füße
	innen.add(netz(rumpf, S.ente(), false));
	// Kopf mit Hals, nickt um den Halsansatz
	const kopf = new THREE.Group(); kopf.position.set(0, 0.085, 0.12); innen.add(kopf);
	if (gans) { // langer schwarzer Hals: Kopf sitzt höher, Hals als eigenes Rohr
		kopf.position.set(0, 0.2, 0.16);
		innen.add(netz([teil(stab([0, 0.06, 0.1], [0, 0.2, 0.17], 0.026, 0.018, 9), { f: 0x161514 })], S.ente(), false));
	}
	const kf = gans ? (x, y, z) => (y < 0.1 && y > 0.07 && z < 0.07 ? 0xf2f0ea : 0x141312) : erpel ? (x, y, z) => mixF(0x1c4f36, 0x2f7350, weich(0.07, 0.14, y) * 0.8 + x * 3) : (x, y) => mixF(0x8a6b48, 0x4b3524, weich(0.11, 0.15, y) * 0.8 + r() * 0.3);
	const kt = [
		teil(stab([0, -0.02, -0.01], [0, 0.085, 0.038], gans ? 0.02 : 0.034, gans ? 0.018 : 0.026, 9), { f: (x, y, z) => gans ? 0x161514 : erpel ? (y > 0.022 ? 0x1c4f36 : 0x5a3323) : mixF(0x94744d, 0x6a5038, r()) }),
		teil(new THREE.SphereGeometry(1, 14, 10), { p: [0, 0.105, 0.05], s: [0.039, 0.04, 0.05], f: kf }),
		teil(new THREE.CylinderGeometry(0.011, 0.02, 0.062, 8), { p: [0, 0.094, 0.115], r: [PI / 2, 0, 0], s: [1, 1, 0.42], f: gans ? 0x151515 : erpel ? 0xd6b53a : 0xb8762c }),
	];
	if (gans) for (const s of [-1, 1]) kt.push(teil(new THREE.SphereGeometry(1, 8, 6), { p: [s * 0.03, 0.09, 0.04], s: [0.012, 0.022, 0.03], f: 0xf4f2ec })); // weißer Kinnfleck
	if (erpel && !gans) kt.push(teil(new THREE.CylinderGeometry(0.0305, 0.033, 0.012, 10), { p: [0, 0.018, 0.008], r: [0.42, 0, 0], f: 0xeeece6 })); // weißer Halsring
	for (const s of [-1, 1]) kt.push(teil(new THREE.SphereGeometry(0.0062, 6, 5), { p: [s * 0.03, 0.114, 0.072], f: 0x0a0a0a }));
	kopf.add(netz(kt, S.ente(), false));
	// Bugwelle
	const welleStoff = new THREE.MeshBasicMaterial({ map: B.kielwelle(), transparent: true, opacity: 0, depthWrite: false, color: 0xcfe2e8 });
	const welle = new THREE.Mesh(einmal('g:welle', () => new THREE.PlaneGeometry(0.75, 1.0).rotateX(-PI / 2).translate(0, 0.006, -0.28)), welleStoff); welle.renderOrder = 2; gruppe.add(welle);
	function update(t, dt = 0.016, tempo = 0) {
		const v = klemme(tempo), tt = t + kreuz;
		innen.position.y = Math.sin(tt * 1.7) * 0.006; innen.rotation.z = Math.sin(tt * 1.1) * 0.035; innen.rotation.x = Math.sin(tt * 1.9) * 0.02 - v * 0.03;
		kopf.rotation.x = Math.sin(tt * (1.2 + 7 * v)) * (0.04 + 0.1 * v) + Math.max(0, Math.sin(tt * 0.37) - 0.93) * 6 * (1 - v); // nickt beim Schwimmen, gründelt ab und zu
		kopf.rotation.y = Math.sin(tt * 0.6) * 0.25 * (1 - v);
		welleStoff.opacity = v * 0.7; welle.visible = v > 0.02; welle.scale.set(0.8 + 0.5 * v, 1, 0.75 + 0.5 * v + 0.05 * Math.sin(tt * 5));
	}
	update(0);
	return { gruppe, update };
}

// ───────────────────────── 7. Joint ─────────────────────────
// Liegt entlang +Z, Mundstück bei z = 0, Glut am dicken Ende.
export function baueJoint() {
	const gruppe = new THREE.Group(), LANG = 0.09, r = zufall(53);
	const knick = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = Math.max(0, z - 0.046); p.setY(i, p.getY(i) - k * 0.1 - k * k * 0.8); } g.computeVertexNormals(); return g; };
	const papier = new THREE.CylinderGeometry(0.0066, 0.0037, 0.066, 12, 8, true).rotateX(PI / 2).translate(0, 0, 0.053), pp = papier.attributes.position;
	for (let i = 0; i < pp.count; i++) { const z = pp.getZ(i), w = 1 + 0.05 * Math.sin(z * 900 + Math.atan2(pp.getY(i), pp.getX(i)) * 3) + 0.03 * Math.sin(z * 2300); pp.setXY(i, pp.getX(i) * w, pp.getY(i) * w); }
	const t = [
		teil(knick(papier), { f: (x, y, z) => mixF(0xf1eee6, 0x4a3a2c, weich(0.078, 0.087, z) * 0.9).lerp(_f.set(0xd8d2c2), Math.abs(Math.sin(z * 700 + x * 900)) * 0.25) }),
		teil(new THREE.CylinderGeometry(0.0037, 0.0035, 0.021, 12, 1).rotateX(PI / 2).translate(0, 0, 0.0105), { f: (x, y, z) => z < 0.0005 ? mixF(0x7a6248, 0xc9a877, Math.abs(Math.sin(Math.atan2(y, x) * 3 + Math.hypot(x, y) * 2600))) : 0xc9a877 }),
	];
	gruppe.add(netz(t, einmal('s:papier', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })), false));
	const glutStoff = new THREE.MeshStandardMaterial({ color: 0x3a3632, emissive: 0xff5a14, emissiveMap: B.glut(), emissiveIntensity: 0.4, roughness: 1 });
	const glut = new THREE.Mesh(knick(new THREE.SphereGeometry(0.0064, 8, 6).scale(1, 1, 0.55).translate(0, 0, 0.0862)), glutStoff); gruppe.add(glut);
	// 18.12.2026: Glühen um die Glut (von außen auf ein paar Meter zu erkennen) und graue Asche-Spitze
	const asche = new THREE.Mesh(knick(new THREE.SphereGeometry(0.0058, 8, 5).scale(1, 1, 0.4).translate(0, 0, 0.0895)), einmal('s:asche', () => new THREE.MeshStandardMaterial({ color: 0x8a8682, roughness: 1 }))); gruppe.add(asche);
	const glanzStoff = new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
	const glanz = new THREE.Mesh(einmal('g:jointglanz', () => new THREE.SphereGeometry(0.011, 8, 6)), glanzStoff); glanz.position.set(0, -0.004, 0.086); glanz.renderOrder = 4; gruppe.add(glanz);
	return { gruppe, laenge: LANG, setzeGlut(f) { const k = klemme(f); glutStoff.emissiveIntensity = 0.25 + 5 * k; glutStoff.color.set(0x3a3632).lerp(_f.set(0x5a1c08), k); glanzStoff.opacity = 0.18 + 0.55 * k; glanz.scale.setScalar(0.8 + 0.6 * k); } };
}

// ───────────────────────── 8. Rauch ─────────────────────────
// Rauchwolken in Weltkoordinaten. stoss(ort, richtung, menge, staerke) bläst Ballen aus, update(dt) lässt sie steigen und vergehen.
export function baueRauch(max = 60) {
	const gruppe = new THREE.Group(), w = new Wolken(max, { karte: B.wolke(), farbe: 0xc4c6c8 }), T = [];
	for (let i = 0; i < max; i++) T.push({ alter: 1, leben: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g0: 0, g1: 0, deck: 0, dreh: 0, dv: 0 });
	gruppe.add(w.netz);
	let naechster = 0;
	const d = V3();
	function stoss(ort, richtung, menge = 6, staerke = 1) {
		d.copy(richtung); if (d.lengthSq() > 1e-8) d.normalize();
		for (let i = 0; i < menge; i++) {
			const p = T[naechster]; naechster = (naechster + 1) % max;
			const tempo = (0.35 + Math.random() * 0.75) * staerke, streu = 0.16 * staerke;
			p.alter = -i * 0.035; p.leben = 2.2 + Math.random() * 2.2 + staerke * 0.6;
			p.x = ort.x; p.y = ort.y; p.z = ort.z;
			p.vx = d.x * tempo + (Math.random() - 0.5) * streu; p.vy = d.y * tempo + (Math.random() - 0.5) * streu; p.vz = d.z * tempo + (Math.random() - 0.5) * streu;
			p.g0 = 0.04 + Math.random() * 0.04; p.g1 = (0.35 + Math.random() * 0.4) * (0.6 + 0.4 * staerke); p.deck = (0.3 + Math.random() * 0.2) * Math.min(1.3, 0.5 + 0.5 * staerke);
			p.dreh = Math.random() * TAU; p.dv = (Math.random() - 0.5) * 0.8;
		}
	}
	function update(dt) {
		T.forEach((p, i) => {
			if (p.alter >= p.leben) { w.setze(i, 0, -999, 0, 0, 0); return; }
			p.alter += dt;
			if (p.alter < 0) { w.setze(i, 0, -999, 0, 0, 0); return; } // wartet noch auf seinen Einsatz
			const brems = Math.exp(-1.7 * dt); p.vx *= brems; p.vz *= brems; p.vy = p.vy * brems + 0.16 * dt; // bremst ab, steigt langsam
			p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.dreh += p.dv * dt;
			const k = p.alter / p.leben;
			w.setze(i, p.x, p.y, p.z, mische(p.g0, p.g1, 1 - Math.pow(1 - k, 2.2)), p.deck * weich(0, 0.08, k) * Math.pow(1 - k, 1.3), p.dreh, 1);
		});
		w.fertig(max);
	}
	return { gruppe, stoss, update, farbe: w.stoff.uniforms.uFarbe.value };
}

// ───────────────────────── 9.–11. Bewuchs ─────────────────────────
// schmales, spitz zulaufendes Blatt: unten bei y0 angewachsen, neigt sich in Richtung wy nach außen
function blatt(b, h, y0, wy, neig, teile = 5) {
	const g = new THREE.PlaneGeometry(b, h, 1, teile).translate(0, h / 2, 0), p = g.attributes.position;
	for (let i = 0; i < p.count; i++) { const y = Math.max(0, p.getY(i) / h); p.setX(i, p.getX(i) * (1 - 0.9 * Math.pow(y, 1.6))); p.setZ(i, neig * h * y * y); }
	g.computeVertexNormals();
	return g.rotateY(wy).translate(0, y0, 0);
}
const _s = V3(), _p = V3(), _e2 = new THREE.Euler();
const setzeInstanz = (netz, i, x, y, z, rx, ry, rz, sx, sy, sz) => netz.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e2.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)));

// Schilfgürtel: je Punkt {x, y, z, dichte 0…1} ein Büschel aus 10–25 Halmen und ein paar Rohrkolben. Zwei Zeichenaufrufe.
export function baueSchilf(punkte) {
	const gruppe = new THREE.Group(), r = zufall(61);
	const halmForm = einmal('g:halm', () => { const f = (x, y) => mixF(0x4f5c28, 0xa3ad58, y); return mergeGeometries([teil(blatt(0.022, 1, 0, 0, 0.1, 6), { f }), teil(blatt(0.03, 0.4, 0.28, 0.9, 0.85, 4), { f }), teil(blatt(0.028, 0.38, 0.5, -2.2, 0.8, 4), { f }), teil(blatt(0.024, 0.32, 0.68, 2.7, 0.7, 4), { f })]); });
	const kolbenForm = einmal('g:kolben', () => mergeGeometries([teil(stab([0, 0, 0], [0, 1, 0], 0.006, 0.003, 4), { f: (x, y) => mixF(0x5d6a30, 0x8a8a48, y) }), teil(new THREE.CylinderGeometry(0.015, 0.016, 0.13, 7), { p: [0, 0.84, 0], f: 0x3d2414 })]));
	const H = [], K = [];
	for (const p of punkte) {
		const dichte = klemme(p.dichte ?? 0.6), n = Math.round(10 + 15 * dichte), nk = Math.round(r() * 3 * (0.4 + dichte));
		for (let i = 0; i < n + nk; i++) { const w = r() * TAU, d = Math.sqrt(r()) * (0.22 + 0.2 * dichte); (i < n ? H : K).push([p.x + Math.cos(w) * d, p.y ?? 0, p.z + Math.sin(w) * d]); }
	}
	const halme = new THREE.InstancedMesh(halmForm, S.halm(), H.length), kolben = new THREE.InstancedMesh(kolbenForm, S.halm(), Math.max(1, K.length)), c = new THREE.Color();
	H.forEach(([x, y, z], i) => { const h = 1.2 + r() * 1.0, b = 0.8 + r() * 0.6; setzeInstanz(halme, i, x, y - 0.03, z, (r() - 0.5) * 0.22, r() * TAU, (r() - 0.5) * 0.22, b, h, b); halme.setColorAt(i, r() < 0.18 ? c.set(0xd8c684) : c.setScalar(0.75 + r() * 0.35)); });
	K.forEach(([x, y, z], i) => { const h = 1.35 + r() * 0.65; setzeInstanz(kolben, i, x, y - 0.03, z, (r() - 0.5) * 0.12, r() * TAU, (r() - 0.5) * 0.12, 1.15, h, 1.15); kolben.setColorAt(i, c.setScalar(0.85 + r() * 0.3)); });
	kolben.count = K.length;
	gruppe.add(halme, kolben);
	return { gruppe, update(t) { wind.value = t; } };
}

// Seerosen: punkte {x, y, z, r}. r ≤ 0.4 = ein einzelnes Blatt mit diesem Radius, r > 0.4 = ein Teppich aus Blättern in diesem Umkreis.
export function baueSeerosen(punkte) {
	const gruppe = new THREE.Group(), r = zufall(71), BL = [];
	for (const p of punkte) {
		const R = p.r ?? 0.15;
		if (R <= 0.4) BL.push([p.x, p.y ?? 0, p.z, R]);
		else for (let i = 0, n = Math.round(R * R * 6) + 2; i < n; i++) { const w = r() * TAU, d = Math.sqrt(r()) * R; BL.push([p.x + Math.cos(w) * d, p.y ?? 0, p.z + Math.sin(w) * d, 0.09 + r() * 0.11]); }
	}
	const blaetter = new THREE.InstancedMesh(einmal('g:seerose', () => new THREE.CircleGeometry(1, 18, 0.13, TAU - 0.26).rotateX(-PI / 2)), S.seerose(), BL.length), c = new THREE.Color(), BT = [];
	BL.forEach(([x, y, z, R], i) => {
		setzeInstanz(blaetter, i, x, y + 0.006 + (i % 7) * 0.0012, z, (r() - 0.5) * 0.04, r() * TAU, (r() - 0.5) * 0.04, R, 1, R);
		blaetter.setColorAt(i, r() < 0.15 ? c.set(0xc9a27c) : c.setScalar(0.72 + r() * 0.3));
		if (r() < 0.24) BT.push([x + (r() - 0.5) * R, y, z + (r() - 0.5) * R]);
	});
	const bluetenForm = einmal('g:bluete', () => {
		const t = [], bl = (h, b, kipp, w) => { const g = new THREE.PlaneGeometry(b, h, 1, 3).translate(0, h / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h; p.setX(i, p.getX(i) * Math.sin(PI * (0.15 + 0.8 * y)) * (1 - 0.3 * y)); p.setZ(i, -0.25 * h * y * y); } g.computeVertexNormals(); return g.rotateX(kipp).translate(0, 0.012, 0.012).rotateY(w); };
		for (let i = 0; i < 10; i++) t.push(teil(bl(0.085, 0.036, 1.15, i / 10 * TAU), { f: (x, y) => mixF(0xf2f0ea, 0xffffff, y * 8) }));
		for (let i = 0; i < 8; i++) t.push(teil(bl(0.07, 0.03, 0.7, (i + 0.5) / 8 * TAU), { f: 0xffffff }));
		for (let i = 0; i < 6; i++) t.push(teil(bl(0.05, 0.024, 0.3, i / 6 * TAU), { f: 0xfffdf2 }));
		t.push(teil(new THREE.SphereGeometry(0.016, 8, 5), { p: [0, 0.022, 0], s: [1, 0.8, 1], f: 0xf0b820 }));
		return mergeGeometries(t);
	});
	const blueten = new THREE.InstancedMesh(bluetenForm, S.bluete(), Math.max(1, BT.length));
	BT.forEach(([x, y, z], i) => { const s = 0.9 + r() * 0.6; setzeInstanz(blueten, i, x, y + 0.012, z, 0, r() * TAU, 0, s, s, s); blueten.setColorAt(i, r() < 0.4 ? c.set(0xf7b6cc) : c.set(0xffffff)); });
	blueten.count = BT.length;
	gruppe.add(blaetter, blueten);
	return { gruppe };
}

// Ufergras: punkte {x, y, z, art: 'gras' | 'farn' | 'blume'}; je Art ein Zeichenaufruf.
export function baueGras(punkte) {
	const gruppe = new THREE.Group(), r = zufall(79), c = new THREE.Color();
	const FORM = {
		gras: () => einmal('g:gras', () => { const q = zufall(5), t = [], f = (x, y) => mixF(0x567a2c, 0x9cb450, y * 2.1); for (let i = 0; i < 16; i++) { const w = q() * TAU, d = q() * 0.09; t.push(teil(blatt(0.016 + q() * 0.01, 0.25 + q() * 0.3, 0, w, 0.25 + q() * 0.7, 4), { p: [Math.sin(w) * d, 0, Math.cos(w) * d], f })); } return mergeGeometries(t); }),
		farn: () => einmal('g:farnform', () => {
			const q = zufall(6), t = [];
			for (let i = 0; i < 7; i++) {
				const h = 0.55 + q() * 0.25, g = new THREE.PlaneGeometry(0.24, h, 1, 6).translate(0, h / 2, 0), p = g.attributes.position;
				for (let k = 0; k < p.count; k++) { const y = p.getY(k) / h; p.setY(k, h * (y - 0.32 * y * y)); p.setZ(k, h * 0.8 * y * y + Math.abs(p.getX(k)) * -0.25); }
				g.computeVertexNormals(); t.push(teil(g.rotateX(0.3 + q() * 0.25).rotateY(i / 7 * TAU + q() * 0.5), { f: mixF(0xffffff, 0xb8c8a0, q()) }));
			}
			return mergeGeometries(t);
		}),
		blume: () => einmal('g:blume', () => {
			const q = zufall(8), t = [];
			for (let i = 0; i < 4; i++) {
				const w = q() * TAU, d = 0.02 + q() * 0.05, h = 0.26 + q() * 0.2, kopf = [Math.sin(w) * (d + 0.06), h, Math.cos(w) * (d + 0.06)];
				t.push(teil(stab([Math.sin(w) * d, 0, Math.cos(w) * d], kopf, 0.0045, 0.003, 4), { f: 0x3f6a2a }));
				t.push(teil(blatt(0.018, 0.14, 0, w + 2, 0.7, 3), { p: [Math.sin(w) * d, 0, Math.cos(w) * d], f: 0x47742e }));
				const kipp = [-PI / 2 + 0.5 * Math.cos(w), 0, -0.5 * Math.sin(w)];
				for (let k = 0; k < 8; k++) t.push(teil(new THREE.CircleGeometry(1, 6).scale(0.0085, 0.02, 1).translate(0, 0.024, 0).rotateZ(k / 8 * TAU), { p: kopf, r: kipp, f: 0xffffff }));
				t.push(teil(new THREE.SphereGeometry(0.0095, 6, 4), { p: [kopf[0], kopf[1] + 0.003, kopf[2]], f: 0xe0a010 }));
			}
			return mergeGeometries(t);
		}),
	};
	const STOFF = { gras: S.halm, farn: S.farn, blume: S.halm }, TON = [0xffffff, 0xfff0a0, 0xdcc0ff, 0xffc4d4, 0xffffff, 0xffd9a0];
	for (const art of ['gras', 'farn', 'blume']) {
		const P = punkte.filter(p => (p.art ?? 'gras') === art); if (!P.length) continue;
		const netzI = new THREE.InstancedMesh(FORM[art](), STOFF[art](), P.length);
		P.forEach((p, i) => {
			const s = art === 'gras' ? 0.55 + r() * 0.55 : 0.75 + r() * 0.45;
			setzeInstanz(netzI, i, p.x, (p.y ?? 0) - 0.01, p.z, 0, r() * TAU, 0, s, s * (0.85 + r() * 0.3), s);
			netzI.setColorAt(i, art === 'blume' ? c.set(TON[(r() * TON.length) | 0]) : c.setScalar(0.78 + r() * 0.32));
		});
		gruppe.add(netzI);
	}
	return { gruppe, update(t) { wind.value = t; } };
}

// Laub-Atlas: Ausschnitt wählen (links Weidenzweige, rechts Efeu)
const atlas = (g, links) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, links ? 0.004 + uv.getX(i) * 0.488 : 0.51 + uv.getX(i) * 0.486); return g; };
// Rechteck h0…h1 × y0…y1 mit einem rechteckigen Loch → bis zu vier Rest-Rechtecke
function mitLoch(h0, h1, y0, y1, L) {
	if (!L) return [[h0, h1, y0, y1]];
	return [[h0, L[0], y0, y1], [L[1], h1, y0, y1], [L[0], L[1], y0, L[2]], [L[0], L[1], L[3], y1]].filter(q => q[1] - q[0] > 1e-3 && q[3] - q[2] > 1e-3);
}

// ───────────────────────── 12. Durchlass ─────────────────────────
// Getarnte Schleuse: alter Beton-Durchlass, Öffnung 3.6 × 2.6 m (x −1.8…1.8, y −0.5…2.1) zeigt nach +Z, Stirnfläche bei z = 0.
// gitter = rostiges Gitter in der Öffnung, oeffne(f) fährt es nach oben in den Schlitz im Sturz.
export function baueDurchlass() {
	const gruppe = new THREE.Group(), r = zufall(83);
	const X0 = -1.8, X1 = 1.8, Y0 = -0.5, Y1 = 2.1, OBEN = 2.6, UNTEN = -1.0, DICK = 0.6, GZ = -0.26;
	const moosig = (x, y, z) => { const n = 0.5 + 0.5 * Math.sin(x * 2.3 + y * 1.1) * Math.sin(x * 0.9 - y * 3.1 + z * 2); return mixF(0xdad8ce, 0x51642c, klemme(weich(0.75, -0.1, y) * 0.9 + weich(2.2, 2.75, y) * 0.6 + (n - 0.5) * 0.55) * 0.82).multiplyScalar(0.78 + 0.22 * n); };
	const beton = [], T = g => beton.push(teil(g, { uv: 3, f: moosig }));
	T(kiste(-3, UNTEN, -DICK, X0, OBEN, 0, 0.45)); T(kiste(X1, UNTEN, -DICK, 3, OBEN, 0, 0.45));
	T(kiste(X0, Y1, -0.19, X1, OBEN, 0, 0.45)); T(kiste(X0, Y1, -DICK, X1, OBEN, -0.33, 0.45)); // Sturz, dazwischen der Schlitz für das Gitter
	T(kiste(X0, UNTEN, -DICK, X1, Y0, 0, 0.45)); // Schwelle
	T(kiste(-3.12, OBEN, -DICK - 0.06, 3.12, OBEN + 0.16, 0.1, 0.45)); // Abdeckplatte
	for (const s of [-1, 1]) { // Flügelwände: schräg nach vorn außen, fallen ab
		const g = new THREE.BoxGeometry(2.6, 1, 0.4, 6, 7, 1).translate(1.3, 0.5, s > 0 ? -0.2 : 0.2), p = g.attributes.position;
		for (let i = 0; i < p.count; i++) p.setY(i, UNTEN + p.getY(i) * (OBEN - UNTEN) * (1 - 0.55 * p.getX(i) / 2.6));
		g.computeVertexNormals();
		beton.push(teil(g, { p: [s * 3, 0, 0], r: [0, s > 0 ? -0.6 : PI + 0.6, 0], uv: 3, f: moosig }));
		beton.push(teil(kiste(s * X1 - 0.05, Y0, GZ - 0.07, s * X1 + 0.05, Y1, GZ + 0.07), { f: 0x4a382c })); // Führungsschiene
	}
	gruppe.add(netz(beton, S.beton()));
	// Gitter
	const stangen = [], rostF = () => mixF(0xa8623a, 0x5a3424, r());
	for (let x = X0 + 0.15; x < X1; x += 0.3) stangen.push(teil(stamm(0.026, 0.026, Y1 - Y0, 7), { p: [x, (Y0 + Y1) / 2, GZ], f: rostF() }));
	for (const y of [Y0 + 0.05, 0.42, 1.25, Y1 - 0.05]) stangen.push(teil(kiste(X0, y - 0.04, GZ - 0.022, X1, y + 0.04, GZ + 0.022), { f: rostF(), uv: 1 }));
	const hub = { value: 0 }, gStoff = new THREE.MeshStandardMaterial({ map: B.rost(), vertexColors: true, roughness: 0.95, metalness: 0.25 });
	gStoff.onBeforeCompile = sh => { // was im Schlitz verschwindet, wird nicht gezeichnet
		sh.uniforms.uHub = hub;
		sh.vertexShader = 'uniform float uHub; varying float vGitterY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGitterY = position.y + uHub;');
		sh.fragmentShader = 'varying float vGitterY;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (vGitterY > ${Y1.toFixed(2)}) discard;`);
	};
	gStoff.customProgramCacheKey = () => 'gitter';
	const gitter = netz(stangen, gStoff); gruppe.add(gitter);
	// Tunnelstutzen: 4 m tief, innen dunkel und feucht
	const innen = [], fD = (x, y, z) => mixF(0x4a4e48, 0x030404, weich(-0.6, -4.2, z));
	for (let z = -DICK; z > -DICK - 3.99; z -= 1) {
		innen.push(teil(viereck([X0, Y0, z], [X1, Y0, z], [X1, Y0, z - 1], [X0, Y0, z - 1], [0, 1, 0]), { uv: 3, f: fD }), teil(viereck([X0, Y1, z], [X1, Y1, z], [X1, Y1, z - 1], [X0, Y1, z - 1], [0, -1, 0]), { uv: 3, f: fD }));
		for (const s of [-1, 1]) innen.push(teil(viereck([s * X1, Y0, z], [s * X1, Y1, z], [s * X1, Y1, z - 1], [s * X1, Y0, z - 1], [-s, 0, 0]), { uv: 3, f: fD }));
	}
	innen.push(teil(viereck([X0, Y0, -DICK - 4], [X1, Y0, -DICK - 4], [X1, Y1, -DICK - 4], [X0, Y1, -DICK - 4], [0, 0, 1]), { f: 0x000000 }));
	gruppe.add(netz(innen, S.dunkel(), false));
	// Vorhang aus Weidenzweigen vor der Öffnung, Efeu an der Wand
	const laub = [];
	for (let i = 0; i < 30; i++) {
		const x = -3 + (i + r()) / 30 * 6, mitte = Math.abs(x) < 2.1, lang = (mitte ? 2.7 : 1.7) + r() * 0.75;
		laub.push(teil(atlas(new THREE.PlaneGeometry(0.66, lang, 1, 6), true), { p: [x, OBEN + 0.22 - lang / 2, 0.14 + (i % 3) * 0.14 + r() * 0.08], r: [0, (r() - 0.5) * 0.7, 0], f: mixF(0xffffff, 0x9aac84, r()) }));
	}
	for (let i = 0; i < 16; i++) {
		const oben = i < 7, g = 0.9 + r() * 0.5, x = oben ? -3 + r() * 6 : (r() < 0.5 ? -1 : 1) * (1.95 + r() * 0.95);
		laub.push(teil(atlas(new THREE.PlaneGeometry(g, g), false), { p: [x, oben ? OBEN + 0.1 - g * 0.3 : 0.4 + r() * 1.8, 0.03 + i * 0.004 + (oben ? 0.09 : 0)], r: [oben ? 0.12 : 0, 0, (r() - 0.5) * 0.8], f: mixF(0xffffff, 0x8fa27c, r()) }));
	}
	gruppe.add(netz(laub, S.laub(), false));
	return { gruppe, gitter, oeffne(f) { hub.value = gitter.position.y = klemme(f) * (Y1 - Y0 + 0.04); }, update(t) { wind.value = t; } };
}

// ───────────────────────── 13. Schleusenkammer ─────────────────────────
// Schacht von innen: x −3…3, z −7…7, y −40…+4. Wasser und Becken fahren mit setzeTiefe(0…1) von y = 0 auf y = −36.
// Unten bei z = −7 das offene Rolltor (5 × 5 m) zum Tunnel; oben bei z = +7 die Einfahrt vom Durchlass (abschaltbar: { einfahrt: false }).
export function baueSchleusenkammer({ einfahrt = true } = {}) {
	const gruppe = new THREE.Group(), r = zufall(97), GRENZE = -8, BODEN = -40, DECKE = 4, TIEF = -36;
	const beton = [], stahl = [], metall = [], neon = [], warn = [];
	// Stil der Halle (12.12.): Anthrazit oben, dunkles Holz unten, schwarze Einbauten, nur indirektes weißes Licht
	const fBeton = (x, y, z) => mixF(0x5c5a56, 0x3a3936, klemme(weich(1, -8, y) * 0.6 + 0.2 * Math.sin(x * 1.3 + z * 0.9 + y * 0.7)));
	const fStahl = (x, y) => mixF(0x6e4c34, 0x4a3122, klemme(0.5 + 0.5 * Math.sin(y * 0.9 + x * 0.3)));
	const fMetall = basis => () => basis;
	// Wand in Streifen von 4 m Höhe: oben Beton, unten Stahl; ort(h, y) → Punkt, loch = [h0, h1, y0, y1]
	const wand = (ort, h0, h1, nach, loch) => {
		for (const [y0, y1, liste, f, mass] of [[GRENZE, DECKE, beton, fBeton, 3], [BODEN, GRENZE, stahl, fStahl, 4]]) {
			const L = loch && loch[3] > y0 && loch[2] < y1 ? [loch[0], loch[1], Math.max(loch[2], y0), Math.min(loch[3], y1)] : null;
			for (const [a, b, c, d] of mitLoch(h0, h1, y0, y1, L)) for (let y = c; y < d - 1e-6; y += 4) { const ye = Math.min(d, y + 4); liste.push(teil(viereck(ort(a, y), ort(b, y), ort(b, ye), ort(a, ye), nach), { uv: mass, f })); }
		}
	};
	wand((h, y) => [-3, y, h], -7, 7, [1, 0, 0]); wand((h, y) => [3, y, h], -7, 7, [-1, 0, 0]);
	wand((h, y) => [h, y, 7], -3, 3, [0, 0, -1], einfahrt ? [-1.8, 1.8, -0.5, 2.1] : null);
	wand((h, y) => [h, y, -7], -3, 3, [0, 0, 1], [-2.5, 2.5, TIEF - 1.5, TIEF + 5]);
	beton.push(teil(viereck([-3, DECKE, -7], [3, DECKE, -7], [3, DECKE, 7], [-3, DECKE, 7], [0, -1, 0]), { uv: 3, f: fBeton }));
	for (const z of [-4.5, -1.5, 1.5, 4.5]) beton.push(teil(kiste(-3, DECKE - 0.35, z - 0.18, 3, DECKE, z + 0.18), { uv: 3, f: fBeton })); // Deckenbalken
	stahl.push(teil(viereck([-3, BODEN, -7], [3, BODEN, -7], [3, BODEN, 7], [-3, BODEN, 7], [0, 1, 0]), { uv: 4, f: fStahl }));
	// Lichtfugen alle 4 m: schwarzes Sims, darauf ein verdecktes weißes Band, das die Wand nach oben anstrahlt (wie die Vouten der Halle)
	const WEISS = new THREE.Color(1.55, 1.5, 1.42), WARM = new THREE.Color(1.6, 1.5, 1.35), SIMS = 0x0b0b0c;
	for (let y = GRENZE; y >= TIEF; y -= 4) {
		const tor = y <= TIEF + 5 && y >= TIEF - 1.5;
		for (const s of [-1, 1]) { metall.push(teil(kiste(s * 2.86 - 0.08, y - 0.1, -6.86, s * 2.86 + 0.08, y + 0.02, 6.86), { f: SIMS })); neon.push(teil(kiste(s * 2.9 - 0.03, y + 0.02, -6.84, s * 2.9 + 0.03, y + 0.035, 6.84), { f: WEISS })); }
		metall.push(teil(kiste(-2.86, y - 0.1, 6.78, 2.86, y + 0.02, 6.94), { f: SIMS })); neon.push(teil(kiste(-2.84, y + 0.02, 6.86, 2.84, y + 0.035, 6.92), { f: WEISS }));
		if (!tor) { metall.push(teil(kiste(-2.86, y - 0.1, -6.94, 2.86, y + 0.02, -6.78), { f: SIMS })); neon.push(teil(kiste(-2.84, y + 0.02, -6.92, 2.84, y + 0.035, -6.86), { f: WEISS })); }
	}
	for (const s of [-1, 1]) {
		neon.push(teil(kiste(s * 2.58 - 0.03, TIEF, -6.99, s * 2.58 + 0.03, TIEF + 5, -6.93), { f: WEISS })); // Torrahmen leuchtet
		for (const z of [-3.5, 3.5]) { neon.push(teil(kiste(s * 2.97 - 0.05, 2.8, z - 0.22, s * 2.97 + 0.05, 2.98, z + 0.22), { f: WARM })); metall.push(teil(kiste(s * 2.97 - 0.07, 2.76, z - 0.26, s * 2.97 + 0.07, 3.02, z + 0.26), { f: 0x141416 })); }
	}
	neon.push(teil(kiste(-2.6, TIEF + 5, -6.99, 2.6, TIEF + 5.06, -6.93), { f: WEISS }));
	// Übergang Anthrazit → Holz und Torrahmen: schwarze Blenden statt Warnstreifen
	for (const s of [-1, 1]) {
		metall.push(teil(kiste(s * 2.975 - 0.02, GRENZE - 0.5, -7, s * 2.975 + 0.02, GRENZE - 0.12, 7), { f: SIMS }), teil(kiste(-3, GRENZE - 0.5, s * 6.975 - 0.02, 3, GRENZE - 0.12, s * 6.975 + 0.02), { f: SIMS }));
		metall.push(teil(kiste(s * 2.72 - 0.11, TIEF - 1.5, -6.995, s * 2.72 + 0.11, TIEF + 5.3, -6.95), { f: SIMS }));
	}
	metall.push(teil(kiste(-2.6, TIEF + 5.08, -6.995, 2.6, TIEF + 5.3, -6.95), { f: SIMS }));
	// Einbauten: Leiter, Rohre, Kabeltrasse, Führungsschienen, Rolltor
	const fL = fMetall(0x26272a);
	for (const z of [2.78, 3.24]) metall.push(teil(kiste(-2.9, BODEN, z - 0.022, -2.86, DECKE - 0.4, z + 0.022), { f: fL }));
	for (let y = BODEN + 0.3; y < DECKE - 0.5; y += 0.33) metall.push(teil(kiste(-2.895, y - 0.013, 2.8, -2.865, y + 0.013, 3.22), { f: fL }));
	for (let y = BODEN + 1; y < DECKE - 0.5; y += 2.5) for (const z of [2.78, 3.24]) metall.push(teil(kiste(-3, y, z - 0.015, -2.88, y + 0.03, z + 0.015), { f: fL }));
	for (const [x, z, rad, farbe] of [[2.68, 6.62, 0.15, 0x1c1d1f], [2.3, 6.78, 0.09, 0x2a2b2e], [2.05, 6.86, 0.055, 0x3a3c40]]) {
		metall.push(teil(stamm(rad, rad, DECKE - BODEN, 10), { p: [x, (DECKE + BODEN) / 2, z], f: fMetall(farbe) }));
		for (let y = BODEN + 2; y < DECKE; y += 4) metall.push(teil(stamm(rad + 0.04, rad + 0.04, 0.09, 10), { p: [x, y, z], f: fMetall(0x0c0c0d) }));
	}
	metall.push(teil(kiste(2.92, BODEN, -2.55, 2.98, DECKE, -1.85), { f: fMetall(0x111214) }));
	[0x101112, 0x101112, 0x1e1f21, 0x17181a, 0x232427, 0x101112].forEach((farbe, i) => metall.push(teil(kiste(2.87, BODEN, -2.47 + i * 0.1, 2.92, DECKE, -2.42 + i * 0.1), { f: farbe })));
	for (let y = BODEN + 1; y < DECKE; y += 3) metall.push(teil(kiste(2.85, y, -2.56, 2.93, y + 0.05, -1.84), { f: fMetall(0x1a1b1d) }));
	for (const sx of [-1, 1]) for (const z of [-4.6, 4.6]) metall.push(teil(kiste(sx * 2.93 - 0.06, BODEN, z - 0.1, sx * 2.93 + 0.06, DECKE, z + 0.1), { f: fMetall(0x141517) }));
	metall.push(teil(kiste(-2.9, TIEF + 5.3, -6.99, 2.9, TIEF + 6.1, -6.45), { f: 0x141517 })); // Kasten des Rolltors
	for (let k = 0; k < 4; k++) metall.push(teil(kiste(-2.5, TIEF + 5.3 - 0.13 * (k + 1), -6.97 + k * 0.004, 2.5, TIEF + 5.29 - 0.13 * k, -6.94), { f: k % 2 ? 0x1e1f22 : 0x26282b }));
	metall.push(teil(kiste(-2.1, DECKE - 0.06, 6.15, 2.1, DECKE - 0.01, 6.7), { f: 0x030303 })); // Schlitz in der Decke
	gruppe.add(netz(beton, S.schachtBeton(), false), netz(stahl, S.schachtStahl(), false), netz(metall, S.schachtMetall(), false), netz(neon, S.neon(), false));
	// Becken: Wasser + Schwimmstege links und rechts, fährt mit
	const becken = new THREE.Group(); gruppe.add(becken);
	const wg = new THREE.PlaneGeometry(5.96, 13.96).rotateX(-PI / 2), wuv = wg.attributes.uv, wp = wg.attributes.position;
	for (let i = 0; i < wuv.count; i++) wuv.setXY(i, wp.getX(i) / 4, wp.getZ(i) / 4);
	const wasser = new THREE.Mesh(wg, S.wasser()); wasser.renderOrder = 2; becken.add(wasser);
	const steg = [], kante = [];
	for (const s of [-1, 1]) {
		steg.push(teil(kiste(s * 2.84 - 0.14, -0.35, -6.95, s * 2.84 + 0.14, 0.09, 6.95), { f: 0x16171a }));
		for (let z = -6; z <= 6; z += 3) steg.push(teil(kiste(s * 2.72 - 0.05, -0.2, z - 0.2, s * 2.72 + 0.05, 0.14, z + 0.2), { f: 0x0d0d0e })); // Fender
		kante.push(teil(kiste(s * 2.7 - 0.012, 0.02, -6.9, s * 2.7 + 0.012, 0.035, 6.9), { f: new THREE.Color(0.9, 0.88, 0.84) }));
	}
	steg.push(teil(kiste(-2.99, -1.75, -6.99, 2.99, -1.6, 6.99), { f: 0x0c1114 })); // Beckenboden: kein Blick durchs Wasser in den Schacht
	becken.add(netz(steg, S.metall(), false), netz(kante, S.neon(), false));
	// Tropfen
	const NT = 18, tropfen = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.18, 0.014), einmal('s:tropfen', () => new THREE.MeshBasicMaterial({ color: 0xa6d8f0, transparent: true, opacity: 0.6, depthWrite: false })), NT), TR = [];
	tropfen.frustumCulled = false; tropfen.renderOrder = 3; gruppe.add(tropfen);
	const neu = (d, sofort) => { const anWand = r() < 0.7; d.x = anWand ? (r() < 0.5 ? -1 : 1) * (2.8 - r() * 0.25) : (r() - 0.5) * 5; d.z = (r() - 0.5) * 13; d.y = sofort ? becken.position.y + r() * 20 : Math.min(DECKE - 0.4, becken.position.y + 5 + r() * 16); d.v = 0; d.warte = r() * 2.5; };
	for (let i = 0; i < NT; i++) { const d = {}; neu(d, true); TR.push(d); }
	function update(t, dt = 0.016) {
		TR.forEach((d, i) => {
			if (d.warte > 0) d.warte -= dt; else { d.v = Math.min(16, d.v + 9.8 * dt); d.y -= d.v * dt; if (d.y < becken.position.y) neu(d, false); }
			tropfen.setMatrixAt(i, _m.makeScale(1, d.warte > 0 ? 0.25 : 0.4 + d.v * 0.12, 1).setPosition(d.x, d.y, d.z));
		});
		tropfen.instanceMatrix.needsUpdate = true;
		B.wasserN().offset.set(t * 0.012, t * 0.019);
	}
	update(0, 0);
	return { gruppe, update, setzeTiefe(f) { becken.position.y = TIEF * klemme(f); }, becken };
}

// ───────────────────────── 14. Tunnel ─────────────────────────
// Bootstunnel entlang −Z (z = 0 … −laenge), Wasserspiegel y = 0. 12.12. abends neu (Ole: Schleuse und Halle ein Raum, nirgends
// stecken bleiben): 12 m breit wie das Hallenportal – Kanal x −2.5…2.5 in der Mitte, links und rechts je 3,5 m Fahrweg auf
// Hallenbodenhöhe (y = 1), Wände bei x = ±6, Gewölbe bis 5,9 m. Bei z = 0 Stirnwand mit dem Tor zur Schleusenkammer (x ±2.5, bis y = 5).
export const TUNNEL_B = 6, TUNNEL_KANAL = 2.5, TUNNEL_WEG = 1;
export function baueTunnel(laenge) {
	const gruppe = new THREE.Group(), L = Math.max(6, laenge), huelle = [], B = TUNNEL_B, K = TUNNEL_KANAL, W = TUNNEL_WEG, WAND = 3.8, SCHEITEL = 5.9;
	const prof = [[-K, -1.5], [-K, W], [-B, W], [-B, WAND]];
	for (let i = 1; i < 12; i++) { const w = PI - i / 12 * PI; prof.push([Math.cos(w) * B, WAND + Math.sin(w) * (SCHEITEL - WAND)]); }
	prof.push([B, WAND], [B, W], [K, W], [K, -1.5], [-K, -1.5]);
	const fT = (x, y) => mixF(0x55534f, 0x2e2d2b, weich(1.3, -0.3, y) * 0.85); // Anthrazit (Stil der Halle)
	for (let i = 0; i < prof.length - 1; i++) {
		const [x0, y0] = prof[i], [x1, y1] = prof[i + 1];
		huelle.push(teil(viereck([x0, y0, 0], [x1, y1, 0], [x1, y1, -L], [x0, y0, -L], [-(x0 + x1) / 2, 2.6 - (y0 + y1) / 2, 0]), { uv: 3, f: fT }));
	}
	// Stirnwand zur Schleusenkammer mit Toröffnung (Kanal bis y = 5)
	for (const [x0, x1, y0, y1] of [[-B, -K, -1.5, SCHEITEL], [K, B, -1.5, SCHEITEL], [-K, K, 5, SCHEITEL]]) huelle.push(teil(viereck([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], [0, 0, -1]), { uv: 3, f: fT }));
	gruppe.add(netz(huelle, S.tunnel(), false));
	// Fahrwege: dunkler Belag mit hellem Randstreifen am Kanal und Leitlinie
	const weg = [];
	for (const s of [-1, 1]) {
		weg.push(teil(kiste(s > 0 ? K : -B, W, -L, s > 0 ? B : -K, W + 0.02, 0), { f: 0x2b2c2f }));
		weg.push(teil(kiste(s * (K + 0.06) - 0.06, W + 0.02, -L, s * (K + 0.06) + 0.06, W + 0.035, 0), { f: new THREE.Color(0.92, 0.9, 0.86) })); // Kante zum Wasser
		weg.push(teil(kiste(s * 4.25 - 0.05, W + 0.02, -L, s * 4.25 + 0.05, W + 0.03, 0), { f: 0x8a8c90 })); // Leitlinie
	}
	gruppe.add(netz(weg, S.tunnelMetall(), false));
	const wg = new THREE.PlaneGeometry(2 * K, L).rotateX(-PI / 2).translate(0, 0, -L / 2), wuv = wg.attributes.uv, wp = wg.attributes.position;
	for (let i = 0; i < wuv.count; i++) wuv.setXY(i, wp.getX(i) / 4, wp.getZ(i) / 4);
	const wasser = new THREE.Mesh(wg, S.wasser()); wasser.renderOrder = 2; gruppe.add(wasser);
	// Spanten alle 6 m im Gewölbe, Wandpfeiler bis zum Weg
	const spantForm = einmal('g:spant12', () => {
		const t = [], grau = 0x151618;
		for (const s of [-1, 1]) t.push(teil(kiste(s * B - 0.2, W, -0.16, s * B + 0.2, WAND, 0.16), { f: grau }));
		for (let i = 0; i < 12; i++) { const w0 = PI - i / 12 * PI, w1 = PI - (i + 1) / 12 * PI; t.push(teil(stab([Math.cos(w0) * (B - 0.12), WAND + Math.sin(w0) * (SCHEITEL - WAND - 0.12), 0], [Math.cos(w1) * (B - 0.12), WAND + Math.sin(w1) * (SCHEITEL - WAND - 0.12), 0], 0.17, 0.17, 4), { f: grau })); }
		return mergeGeometries(t);
	});
	const nS = Math.floor(L / 6), spanten = new THREE.InstancedMesh(spantForm, S.tunnelMetall(), nS);
	for (let k = 0; k < nS; k++) spanten.setMatrixAt(k, _m.makeTranslation(0, 0, -3 - 6 * k));
	gruppe.add(spanten);
	// Leuchten: Deckenleisten alle 6 m, Lichtleisten an beiden Wänden über dem Weg alle 3 m
	const nD = Math.floor((L - 3) / 6) + 1, nL = Math.floor((L - 1.5) / 3) + 1, c = new THREE.Color();
	const leuchten = new THREE.InstancedMesh(einmal('g:leuchte', () => faerbe(new THREE.BoxGeometry(1, 1, 1), 0xffffff)), S.neon(), nD + 2 * nL);
	for (let k = 0; k < nD; k++) { leuchten.setMatrixAt(k, _m.makeScale(0.4, 0.07, 2.6).setPosition(0, SCHEITEL - 0.08, -3 - 6 * k)); leuchten.setColorAt(k, c.setRGB(1.6, 1.8, 2.0)); }
	for (const [j, s] of [[0, -1], [1, 1]]) for (let k = 0; k < nL; k++) { const i = nD + j * nL + k; leuchten.setMatrixAt(i, _m.makeScale(0.05, 0.06, 1.8).setPosition(s * (B - 0.03), W + 0.5, -1.5 - 3 * k)); leuchten.setColorAt(i, c.setRGB(1.3, 1.26, 1.18)); }
	gruppe.add(leuchten);
	// Rohre und Kabeltrasse an der linken Wand, hoch über dem Weg
	const lang = [], laengs = (x, y, rad, farbe) => lang.push(teil(stamm(rad, rad, L, 8), { p: [x, y, -L / 2], r: [PI / 2, 0, 0], f: farbe }));
	laengs(-B + 0.2, 3.2, 0.13, 0x1c1d1f); laengs(-B + 0.18, 3.55, 0.08, 0x2a2b2e); laengs(-B + 0.16, 3.72, 0.045, 0x3a3c40);
	lang.push(teil(kiste(B - 0.1, 3.4, -L, B - 0.02, 3.95, 0), { f: 0x141517 }));
	[0x101112, 0x1e1f21, 0x101112, 0x232427, 0x101112].forEach((farbe, i) => lang.push(teil(kiste(B - 0.16, 3.45 + i * 0.1, -L, B - 0.1, 3.51 + i * 0.1, 0), { f: farbe })));
	gruppe.add(netz(lang, S.tunnelMetall(), false));
	return { gruppe };
}

// ───────────────────────── 15. Pumpenhaus ─────────────────────────
// Altes Backsteinhäuschen 2.5 × 2.5 m, First 2.62 m, Stahltür nach +Z. tuer = Gruppe am Scharnier (rotation.y = −1.5 öffnet nach außen).
export function bauePumpenhaus() {
	const gruppe = new THREE.Group(), r = zufall(101), H = 1.25, TR = 2.2, FIRST = 2.62;
	const fZiegel = (x, y, z) => mixF(0xffffff, 0x66705a, klemme(weich(0.9, 0.1, y) * 0.6 + weich(1.8, 2.3, y) * 0.2)).multiplyScalar(0.84 + 0.16 * Math.sin(x * 3.1 + z * 2.3 + y * 4.7));
	const ziegel = [teil(kiste(-H, 0.15, -H, H, TR, H, 0.4), { uv: 1, f: fZiegel })];
	for (const s of [-1, 1]) { // Giebeldreiecke
		const g = new THREE.BufferGeometry(), e = s > 0 ? [-H, TR, H, H, TR, H, 0, FIRST, H] : [H, TR, -H, -H, TR, -H, 0, FIRST, -H];
		g.setAttribute('position', new THREE.Float32BufferAttribute(e, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, s, 0, 0, s, 0, 0, s], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2));
		ziegel.push(teil(g, { uv: 1, f: fZiegel }));
	}
	const sockel = [teil(kiste(-H - 0.06, 0, -H - 0.06, H + 0.06, 0.15, H + 0.06, 0.5), { uv: 3, f: (x, y, z) => mixF(0xd0cec4, 0x5f6e48, 0.3 + 0.3 * Math.sin(x * 4 + z * 3)) }), teil(kiste(-0.62, 0, H, 0.62, 0.1, H + 0.42), { uv: 3, f: 0xb8b6ac }), teil(kiste(-0.56, 2.1, H - 0.02, 0.56, 2.26, H + 0.03), { uv: 3, f: 0xc4c2b8 })];
	// Blechdach
	const dach = [], wi = Math.atan2(FIRST - TR, H), sl = (H + 0.2) / Math.cos(wi);
	for (const s of [-1, 1]) dach.push(teil(tauscheUV(new THREE.BoxGeometry(sl, 0.035, 2.9, 1, 1, 6), 2.9 / 0.6, sl / 0.6), { p: [s * (H + 0.2) / 2, FIRST + 0.035 - (H + 0.2) / 2 * Math.tan(wi), 0], r: [0, 0, -s * wi], f: (x, y, z) => mixF(0xffffff, 0xb07850, klemme(0.35 + 0.4 * Math.sin(z * 2.3 + x * 1.7) + weich(TR + 0.1, TR - 0.1, y) * 0.4)) }));
	dach.push(teil(stab([0, FIRST + 0.05, -1.47], [0, FIRST + 0.05, 1.47], 0.055, 0.055, 6), { f: 0x8a8a86 }));
	// Stahlteile: Türrahmen, dunkle Öffnung, Fenster mit Gitter, Lüftung, Lampe, Fallrohr
	const metall = [];
	metall.push(teil(kiste(-0.45, 0.15, H, 0.45, 2.1, H + 0.006), { f: 0x020202 }));
	for (const s of [-1, 1]) metall.push(teil(kiste(s * 0.485 - 0.035, 0.15, H, s * 0.485 + 0.035, 2.135, H + 0.05), { f: 0x39443e }));
	metall.push(teil(kiste(-0.52, 2.1, H, 0.52, 2.17, H + 0.05), { f: 0x39443e }));
	metall.push(teil(kiste(H, 1.35, -0.3, H + 0.006, 1.8, 0.3), { f: 0x030405 }), teil(kiste(H, 1.3, -0.35, H + 0.04, 1.35, 0.35), { f: 0x8a8880 }));
	for (let z = -0.2; z < 0.25; z += 0.133) metall.push(teil(stab([H + 0.02, 1.35, z], [H + 0.02, 1.8, z], 0.009), { f: 0x4a3024 }));
	metall.push(teil(kiste(-H - 0.02, 0.4, -0.28, -H, 0.72, 0.28), { f: 0x3a3e3c }));
	for (let y = 0.44; y < 0.7; y += 0.055) metall.push(teil(kiste(-H - 0.035, y, -0.26, -H - 0.015, y + 0.02, 0.26), { r: [0, 0, 0], f: 0x6a6e6a }));
	metall.push(teil(kiste(-0.05, 2.28, H, 0.05, 2.34, H + 0.16), { f: 0x2f3330 }), teil(new THREE.ConeGeometry(0.11, 0.08, 10, 1, true), { p: [0, 2.27, H + 0.16], f: 0x3d4a42 }), teil(new THREE.SphereGeometry(0.035, 8, 6), { p: [0, 2.235, H + 0.16], f: 0xcfc8a8 }));
	metall.push(teil(stamm(0.035, 0.035, TR - 0.1, 8), { p: [H + 0.045, (TR + 0.1) / 2, -H + 0.12], f: 0x59625a }), teil(stab([H + 0.045, TR, -H + 0.12], [H + 0.2, TR + 0.02, -H + 0.12], 0.035, 0.035, 8), { f: 0x59625a }));
	gruppe.add(netz(ziegel, S.backstein()), netz(sockel, S.beton()), netz(dach, S.blech()), netz(metall, S.metall()));
	// Tür (dreht um das linke Scharnier) mit Schild
	const tuer = new THREE.Group(); tuer.position.set(-0.45, 0.15, H + 0.03); gruppe.add(tuer);
	const tt = [teil(kiste(0, 0, -0.02, 0.9, 1.95, 0.02))];
	tt.push(teil(kiste(0.77, 0.93, 0.02, 0.83, 1.09, 0.035), { f: 0x2a2c2a }), teil(kiste(0.66, 1.03, 0.045, 0.82, 1.06, 0.065), { f: 0x202220 }), teil(kiste(0.8, 1.03, 0.03, 0.82, 1.06, 0.05), { f: 0x202220 }));
	for (const y of [0.3, 1.65]) tt.push(teil(stamm(0.015, 0.015, 0.13, 8), { p: [0.005, y, 0.028], f: 0x303430 }));
	tt.push(teil(kiste(0.84, 1.2, 0.02, 0.9, 1.26, 0.04), { f: 0x8a7a3a })); // Vorhängeschloss
	const blatt2 = netz(tt, S.lack()); tuer.add(blatt2);
	const schild = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.324), einmal('s:schild', () => new THREE.MeshStandardMaterial({ map: B.schild(), roughness: 0.6, metalness: 0.2 })));
	schild.position.set(0.45, 1.47, 0.023); tuer.add(schild);
	// Efeu an der linken vorderen Ecke und über die Dachkante
	const laub = [];
	for (let i = 0; i < 9; i++) { const g = 0.75 + r() * 0.45; laub.push(teil(atlas(new THREE.PlaneGeometry(g, g), false), { p: [-H + 0.05 + r() * 0.5 - (i > 6 ? 0.2 : 0), 0.3 + i * 0.26 + r() * 0.1, H + 0.03 + i * 0.004], r: [0, 0, (r() - 0.5) * 0.9], f: mixF(0xffffff, 0x8fa27c, r()) })); }
	for (let i = 0; i < 12; i++) { const g = 0.75 + r() * 0.5; laub.push(teil(atlas(new THREE.PlaneGeometry(g, g), false), { p: [-H - 0.03 - i * 0.004, 0.3 + r() * 1.9, H - 0.2 - r() * 1.7], r: [0, -PI / 2, (r() - 0.5) * 0.9], f: mixF(0xffffff, 0x8fa27c, r()) })); }
	gruppe.add(netz(laub, S.laub(), false));
	return { gruppe, tuer };
}
