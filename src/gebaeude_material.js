// Oberflächen der Gebäude (Putz, Fachwerk, Klinker, Bretter, Dachziegel, Fenster) – alles selbst gemalt, nichts geladen.
// Jede Fläche hat ein Farbbild und (ab Stufe mittel) ein daraus gerechnetes Normalenbild, damit Fugen, Balken und
// Ziegelreihen im Streiflicht echte Tiefe bekommen. Gemalt wird je Stufe hoch in doppelter Auflösung.
// Zeichenfunktionen malen zweimal (Farbe, Höhe) mit demselben Zufall: hoch/hell = erhaben, dunkel = vertieft.
import * as THREE from 'three';

function zufall(text) {
	let h = 1779033703;
	for (let i = 0; i < text.length; i++) { h = Math.imul(h ^ text.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
	return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
// Körnung über die ganze Leinwand (in Bildpunkten, unabhängig von der Skalierung des Malens)
function korn(x, staerke, r) {
	const c = x.canvas, w = c.width, h = c.height, bild = x.getImageData(0, 0, w, h), d = bild.data;
	for (let i = 0; i < d.length; i += 4) { const k = (r() - 0.5) * staerke; d[i] += k; d[i + 1] += k; d[i + 2] += k; }
	x.putImageData(bild, 0, 0);
}
const grau = g => { g = Math.max(0, Math.min(255, g | 0)); return `rgb(${g},${g},${g})`; };

// Höhenbild (Graustufen) → Normalenbild; wrap = kachelbar. Vorher eine leichte Weichzeichnung, sonst sind harte Kanten Treppen.
function normalAus(hc, staerke) {
	const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data;
	let g = new Float32Array(w * h);
	for (let i = 0; i < w * h; i++) g[i] = src[i * 4] / 255;
	const b = new Float32Array(w * h);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		const xl = (x + w - 1) % w, xr = (x + 1) % w, yo = ((y + h - 1) % h) * w, yu = ((y + 1) % h) * w, y0 = y * w;
		b[y0 + x] = (g[y0 + x] * 4 + g[y0 + xl] + g[y0 + xr] + g[yo + x] + g[yu + x]) / 8;
	}
	g = b;
	const c = document.createElement('canvas'); c.width = w; c.height = h;
	const x2 = c.getContext('2d'), bild = x2.createImageData(w, h), d = bild.data;
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		const xl = (x + w - 1) % w, xr = (x + 1) % w, yo = ((y + h - 1) % h) * w, yu = ((y + 1) % h) * w, y0 = y * w;
		const dx = (g[y0 + xr] - g[y0 + xl]) * staerke, dy = (g[yu + x] - g[yo + x]) * staerke; // Leinwand-y zeigt nach unten, die Textur-v nach oben
		const l = 1 / Math.hypot(dx, dy, 1), o = (y0 + x) * 4;
		d[o] = (-dx * l * 0.5 + 0.5) * 255; d[o + 1] = (dy * l * 0.5 + 0.5) * 255; d[o + 2] = (l * 0.5 + 0.5) * 255; d[o + 3] = 255;
	}
	x2.putImageData(bild, 0, 0);
	return c;
}

// Malt Farbe und (wenn normal > 0) Höhe; zeichne(x, w, h, H, sk): H = true → Höhenbild, f(farbe, grau) wählt je nach Modus
function paar(R, w, h, zeichne, { sk = 1, normal = 0, farbig = true } = {}) {
	const macheLeinwand = H => {
		const c = document.createElement('canvas'); c.width = w * sk; c.height = h * sk;
		const x = c.getContext('2d'); x.scale(sk, sk); zeichne(x, w, h, H, sk); return c;
	};
	const tex = (c, f) => {
		const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (f) t.colorSpace = THREE.SRGBColorSpace;
		t.anisotropy = R.capabilities.getMaxAnisotropy(); t.userData.geteilt = true; return t;
	};
	const r = { farbe: tex(macheLeinwand(false), farbig), normal: null };
	if (normal > 0) r.normal = tex(normalAus(macheLeinwand(true), normal), false);
	return r;
}
// weich auslaufender Fleck, kachelbar (in alle 9 Nachbarkacheln gezeichnet, wenn er den Rand berührt)
function fleck(x, w, h, px, py, r, rgb, a) {
	for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
		const cx = px + dx, cy = py + dy;
		if (cx + r < 0 || cx - r > w || cy + r < 0 || cy - r > h) continue;
		const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
		x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
	}
}

export function baueHausTexturen(R, hoch) {
	const sk = hoch ? 2 : 1, T = {};

	// ---------- Putz: Rauputz mit Flecken und feinen Rissen ----------
	{
		const p = paar(R, 256, 256, (x, w, h, H, s) => {
			const z = zufall('putz2'), f = (fa, g) => H ? grau(g) : fa;
			x.fillStyle = f('#f3f2ee', 120); x.fillRect(0, 0, w, h);
			for (let i = 0; i < 22; i++) { // große weiche Flecken: Alterung, Putzbahnen, Feuchte
				const px = z() * w, py = z() * h, r = 24 + z() * 56, dunkel = z() < 0.65, a = 0.035 + z() * 0.07;
				if (!H) fleck(x, w, h, px, py, r, dunkel ? '70,60,45' : '255,255,250', a);
			}
			for (let i = 0; i < 1500; i++) { // Rauputz-Körner
				const px = z() * w, py = z() * h, r = 0.6 + z() * 1.2, hell = z() < 0.5, a = 0.2 + z() * 0.35;
				x.fillStyle = H ? grau(hell ? 170 + z() * 70 : 30 + z() * 60) : (hell ? `rgba(255,255,252,${a})` : `rgba(90,80,66,${a * 0.4})`);
				x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
			}
			for (let k = 0; k < 2; k++) { // Haarrisse
				let px = 20 + z() * (w - 40), py = 20 + z() * (h - 40); x.strokeStyle = f('rgba(90,80,66,0.45)', 40); x.lineWidth = 0.7; x.beginPath(); x.moveTo(px, py);
				for (let i = 0; i < 8; i++) { px += (z() - 0.5) * 14; py += z() * 9; x.lineTo(px, py); } x.stroke();
			}
			if (!H) korn(x, 9, z);
		}, { sk, normal: 1.6 });
		T.putz = p.farbe; T.putzN = p.normal;
	}

	// ---------- Fachwerk (26.12.2026 neu, nach dem Straßenbild der Osterwiecker Altstadt): vier Arten, je Haus eine ----------
	// 0 schwarzbraune Balken, geschnitzte Fächer in der Brüstung · 1 rotbraune Balken, schmale Riegel, Schriftband · 2 brauner Balken, Ziegel im Gefach · 3 verwittert graubraun mit Streben · 4 schwarzbraun schlicht mit Riegeln · 5 braun schlicht mit Eckstreben
	// Lage von Ständern, Brüstung, Rähm und Schwelle ist bei allen gleich (Fenster hängen daran)
	const FACHARTEN = [
		{ holz: [50, 40, 31], faecher: 1, strebe: 0 }, { holz: [104, 50, 36], schrift: 1, strebe: 0, riegel: 1 }, { holz: [72, 52, 36], ziegel: 1, strebe: 1 }, { holz: [92, 77, 61], strebe: 2 },
		{ holz: [52, 40, 31], strebe: 0, riegel: 1 }, { holz: [64, 47, 35], strebe: 1, riegel: 1 }, // 31.12.2026: schlichtes Fachwerk ohne Schnitzwerk (Harzrand; auf den Hausfotos dort hat nur etwa jedes dreißigste Fächer)
	];
	T.fachArten = FACHARTEN.map((A, nr) => {
		const p = paar(R, 512, 320, (x, w, h, H, s) => {
			const z = zufall('fw4' + nr), f = (fa, g) => H ? grau(g) : fa, gb = w / 4, hz = (k, a = 1) => `rgba(${A.holz.map(c => Math.max(0, Math.min(255, c * k)) | 0)},${a})`;
			x.fillStyle = f('#f7f5ee', 105); x.fillRect(0, 0, w, h);
			for (let i = 0; i < 26; i++) { const px = z() * w, py = z() * h, r = 24 + z() * 60, a = 0.03 + z() * 0.06, d = z() < 0.7; if (!H) fleck(x, w, h, px, py, r, d ? '96,84,64' : '255,255,250', a); }
			for (let i = 0; i < 1500; i++) { const px = z() * w, py = z() * h, hell = z() < 0.5, g = z(); x.fillStyle = H ? grau(hell ? 128 + g * 40 : 70 + g * 40) : (hell ? 'rgba(255,255,250,0.35)' : 'rgba(90,76,56,0.16)'); x.fillRect(px, py, 1.2, 1.2); }
			if (A.ziegel) { // Backstein im Gefach
				const rh = 8, sb = 26; x.fillStyle = f('#b9ab97', 90); x.fillRect(0, 0, w, h);
				for (let r = 0; r < h / rh; r++) for (let c = -1; c < w / sb + 1; c++) { const t1 = z(), t2 = z(), bx = c * sb + (r % 2 ? sb / 2 : 0); x.fillStyle = f(`rgb(${150 + t1 * 46 | 0},${84 + t1 * 26 + t2 * 14 | 0},${62 + t2 * 22 | 0})`, 128 + t1 * 24); x.fillRect(bx + 0.7, r * rh + 0.7, sb - 1.4, rh - 1.4); }
			}
			const schatten = (x0, y0, bw, bh, senkrecht) => {
				if (H) return; const t = 7;
				if (senkrecht) { for (const [a, b] of [[x0 - t, x0], [x0 + bw + t, x0 + bw]]) { const g = x.createLinearGradient(a, 0, b, 0); g.addColorStop(0, 'rgba(40,28,16,0)'); g.addColorStop(1, 'rgba(40,28,16,0.26)'); x.fillStyle = g; x.fillRect(Math.min(a, b), y0, t, bh); } }
				else { const g = x.createLinearGradient(0, y0 + bh, 0, y0 + bh + t); g.addColorStop(0, 'rgba(40,28,16,0.32)'); g.addColorStop(1, 'rgba(40,28,16,0)'); x.fillStyle = g; x.fillRect(x0, y0 + bh, bw, t); }
			};
			const maser = (x0, y0, bw, bh, senkrecht) => { const n = senkrecht ? bw : bh, L = senkrecht ? bh : bw; for (let i = 0; i < n * 1.1; i++) { const o = z() * n, hell = z() < 0.45, len = L * (0.15 + z() * 0.6), st = z() * (L - len), g = z(); x.fillStyle = H ? grau(g < 0.5 ? 178 : 212) : (hell ? hz(1.5, 0.35) : 'rgba(0,0,0,0.22)'); senkrecht ? x.fillRect(x0 + o, y0 + st, 0.8, len) : x.fillRect(x0 + st, y0 + o, len, 0.8); } };
			const balken = (x0, y0, bw, bh, senkrecht) => {
				const ton = 0.86 + z() * 0.3; schatten(x0, y0, bw, bh, senkrecht); x.fillStyle = f(hz(ton), 200); x.fillRect(x0, y0, bw, bh); maser(x0, y0, bw, bh, senkrecht);
				x.fillStyle = f('rgba(255,240,215,0.16)', 240); senkrecht ? x.fillRect(x0, y0, 1.4, bh) : x.fillRect(x0, y0, bw, 1.4);
				x.fillStyle = f('rgba(0,0,0,0.34)', 130); senkrecht ? x.fillRect(x0 + bw - 1.4, y0, 1.4, bh) : x.fillRect(x0, y0 + bh - 1.4, bw, 1.4);
			};
			const strebe = (x1, y1, x2, y2, b = 11) => {
				if (!H) { x.strokeStyle = 'rgba(40,28,16,0.18)'; x.lineWidth = b + 8; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); }
				x.strokeStyle = f(hz(0.95), 198); x.lineWidth = b; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
				x.strokeStyle = f('rgba(255,240,215,0.14)', 230); x.lineWidth = 1.4; x.beginPath(); x.moveTo(x1 - b / 2 + 1, y1); x.lineTo(x2 - b / 2 + 1, y2); x.stroke();
			};
			const br = h * 0.58, unten = h - 24;
			if (A.strebe === 1) { strebe(8, unten, gb - 8, br); strebe(w - 8, unten, w - gb + 8, br); }
			if (A.strebe === 2) { strebe(10, unten, gb - 14, 24, 13); strebe(w - 10, unten, w - gb + 14, 24, 13); }
			balken(0, A.strebe === 2 ? h * 0.5 : br, gb, 11, false); balken(w - gb, A.strebe === 2 ? h * 0.5 : br, gb, 11, false);
			if (A.riegel) { balken(0, h * 0.3, gb, 9, false); balken(w - gb, h * 0.3, gb, 9, false); }
			balken(gb, br, gb * 2, 12, false);
			if (A.faecher) for (let g = 0; g < 4; g++) { // Fächerrosetten: Halbkreise mit Strahlen auf Brüstungsbohlen
				const x0 = g * gb + 8, bw = gb - 16, y0 = br + 12, bh = unten - y0, mx = x0 + bw / 2, my = unten - 3, ra = Math.min(bw / 2 - 3, bh - 6);
				x.fillStyle = f(hz(1.05), 185); x.fillRect(x0, y0, bw, bh); maser(x0, y0, bw, bh, false);
				for (let k = 0; k < 11; k++) { const a0 = Math.PI + k / 11 * Math.PI, a1 = Math.PI + (k + 0.86) / 11 * Math.PI; x.fillStyle = f(k % 2 ? 'rgb(150,62,44)' : 'rgb(196,160,88)', 232); x.globalAlpha = H ? 1 : 0.72; x.beginPath(); x.moveTo(mx, my); x.arc(mx, my, ra, a0, a1); x.fill(); x.globalAlpha = 1; }
				x.fillStyle = f(hz(0.8), 245); x.beginPath(); x.arc(mx, my, ra * 0.26, Math.PI, 0); x.fill();
			}
			for (let i = 0; i < 4; i++) balken(i * gb - 8, 0, 16, h, true);
			balken(w - 8, 0, 8, h, true);
			balken(0, 0, w, 18, false); balken(0, h - 24, w, 24, false);
			if (A.schrift && !H) { x.fillStyle = 'rgba(222,190,120,0.75)'; let px = 14; while (px < w - 16) { const b = 3 + z() * 4, l = 7 + z() * 3; x.fillRect(px, h - 16, 1.5, l); x.fillRect(px + b, h - 16, 1.5, l); if (z() < 0.6) x.fillRect(px, h - 16 + (z() < 0.5 ? 0 : l / 2), b, 1.4); px += b + 4 + (z() < 0.18 ? 9 : 0); } }
			if (!H) { x.fillStyle = 'rgba(0,0,0,0.20)'; x.fillRect(0, 18, w, 4); }
			if (!H) korn(x, 6, z);
		}, { sk, normal: 2 });
		return { farbe: p.farbe, normal: p.normal, holz: A.holz, ziegel: !!A.ziegel };
	});
	T.fach = T.fachArten[0].farbe; T.fachN = T.fachArten[0].normal;

	// ---------- Klinker: Steine mit Brennunterschieden, helle Fugen, Kanten ----------
	{
		const p = paar(R, 256, 256, (x, w, h, H, s) => {
			const z = zufall('k2'), f = (fa, g) => H ? grau(g) : fa;
			x.fillStyle = f('#cfc8bd', 60); x.fillRect(0, 0, w, h);
			const rh = h / 16, sb = w / 8;
			for (let r = 0; r < 16; r++) for (let c = -1; c < 8; c++) {
				const g = 200 + Math.floor(z() * 55), brand = z() < 0.12, rg = z(), bx = c * sb + (r % 2 ? sb / 2 : 0) + 1, by = r * rh + 1;
				x.fillStyle = f(brand ? `rgb(${g - 55},${g - 66},${g - 72})` : `rgb(${g},${g - 6 - rg * 10},${g - 12 - rg * 16})`, 170 + z() * 30);
				x.fillRect(bx, by, sb - 2, rh - 2);
				x.fillStyle = f('rgba(255,255,255,0.20)', 235); x.fillRect(bx, by, sb - 2, 1);        // obere Kante hell
				x.fillStyle = f('rgba(0,0,0,0.28)', 110); x.fillRect(bx, by + rh - 3, sb - 2, 1);      // untere Kante dunkel
				if (c === 7) { /* Rand schließt über Wiederholung */ }
			}
			if (!H) korn(x, 10, z);
		}, { sk, normal: 1.5 });
		T.klinker = p.farbe; T.klinkerN = p.normal;
	}

	// ---------- Bruchstein (Naturstein, Kalk): unregelmäßige Lagen, helle Steine, dunkle Fugen (Wunsch 15.12.2026: Natursteinhäuser Badersleben/Steintorstraße) ----------
	{
		const p = paar(R, 256, 256, (x, w, h, H, s) => {
			const z = zufall('bruch'), f = (fa, g) => H ? grau(g) : fa;
			x.fillStyle = f('#8f8672', 40); x.fillRect(0, 0, w, h);
			const hell = [[236, 228, 208], [224, 214, 190], [214, 203, 176], [231, 222, 200], [205, 194, 168], [240, 234, 218], [219, 208, 184]];
			const reihen = []; let sum = 0;
			while (sum < h) { const rh = 18 + Math.floor(z() * 16); reihen.push(Math.min(rh, h - sum)); sum += rh; }
			if (reihen.length > 1 && reihen[reihen.length - 1] < 12) reihen[reihen.length - 2] += reihen.pop();
			let y = 0;
			for (const rh of reihen) {
				let xx = -z() * 50;
				while (xx < w) {
					const sw = 30 + Math.floor(z() * 44), c = hell[Math.floor(z() * hell.length)], gap = 2.4 + z() * 1.6, v = 0.93 + z() * 0.1;
					const x0 = xx + gap / 2, y0 = y + gap / 2, bw = sw - gap, bh = rh - gap, r = 2 + z() * 4, ton = z(), fleckig = z() < 0.3, fx = z(), fy = z();
					for (const dx of [0, -w, w]) {
						if (x0 + dx > w || x0 + dx + bw < 0) continue;
						x.fillStyle = f(`rgb(${(c[0] * v) | 0},${(c[1] * v) | 0},${(c[2] * v) | 0})`, 150 + ton * 90);
						x.beginPath(); x.roundRect(x0 + dx, y0, bw, bh, r); x.fill();
						if (!H) {
							const gr = x.createLinearGradient(0, y0, 0, y0 + bh); gr.addColorStop(0, 'rgba(255,255,255,0.25)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(70,52,22,0.22)');
							x.fillStyle = gr; x.beginPath(); x.roundRect(x0 + dx, y0, bw, bh, r); x.fill();
							if (fleckig) { x.fillStyle = 'rgba(160,138,92,0.16)'; x.beginPath(); x.ellipse(x0 + dx + bw * fx, y0 + bh * fy, bw * 0.28, bh * 0.34, 0, 0, 7); x.fill(); }
						}
					}
					xx += sw;
				}
				y += rh;
			}
			if (!H) korn(x, 9, z);
		}, { sk, normal: 2.0 });
		T.bruch = p.farbe; T.bruchN = p.normal;
	}

	// ---------- Bretter: senkrechte Bahnen mit Maserung, Ästen und dunklen Fugen ----------
	{
		const p = paar(R, 256, 256, (x, w, h, H, s) => {
			const z = zufall('b2'), f = (fa, g) => H ? grau(g) : fa;
			x.fillStyle = f('#555', 30); x.fillRect(0, 0, w, h);
			for (let c = 0; c < 8; c++) {
				const g = 212 + Math.floor(z() * 40), x0 = c * 32 + 1;
				x.fillStyle = f(`rgb(${g},${g},${g})`, 190); x.fillRect(x0, 0, 30, h);
				for (let i = 0; i < 16; i++) { const ox = x0 + 2 + z() * 26, st = z() * h, len = 30 + z() * 120; x.fillStyle = H ? grau(z() < 0.5 ? 175 : 205) : (z() < 0.5 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.14)'); x.fillRect(ox, st, 1, len); if (st + len > h) x.fillRect(ox, st - h, 1, len); }
				const ax = x0 + 6 + z() * 18, ay = z() * h, ar = 2 + z() * 2.5; // Ast
				if (z() < 0.55) { x.fillStyle = f('rgba(40,28,16,0.45)', 90); x.beginPath(); x.ellipse(ax, ay, ar * 0.7, ar * 1.3, 0, 0, 7); x.fill(); }
				x.fillStyle = f('rgba(255,255,255,0.22)', 235); x.fillRect(x0, 0, 2, h);
				x.fillStyle = f('rgba(0,0,0,0.42)', 70); x.fillRect(x0 + 28, 0, 3, h);
			}
			if (!H) korn(x, 10, z);
		}, { sk, normal: 1.4 });
		T.bretter = p.farbe; T.brettN = p.normal;
	}

	// ---------- Dach: Tonpfanne (Doppelmulde, gerade Reihen) ----------
	{
		const p = paar(R, 256, 256, (x, w, h, H, s) => {
			const z = zufall('pfanne'), f = (fa, g) => H ? grau(g) : fa;
			const sp = 4, re = 4, sb = w / sp, rh = h / re;
			x.fillStyle = f('#454545', 40); x.fillRect(0, 0, w, h);
			for (let r = re - 1; r >= -1; r--) for (let c = 0; c < sp; c++) {
				const ton = z(), moos = z(), x0 = c * sb, y0 = r * rh, g = 196 + ton * 54 - (moos < 0.1 ? 38 : 0);
				if (!H) { const sg = x.createLinearGradient(0, y0 + rh, 0, y0 + rh + rh * 0.34); sg.addColorStop(0, 'rgba(0,0,0,0.62)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = sg; x.fillRect(x0, y0 + rh, sb, rh * 0.34); }
				const gr = x.createLinearGradient(x0, 0, x0 + sb, 0);
				const q = H ? [150, 230, 190, 120, 200, 150] : [g * 0.86, g * 1.07, g * 0.98, g * 0.78, g * 1.04, g * 0.86];
				[0, 0.2, 0.42, 0.62, 0.84, 1].forEach((st, i) => gr.addColorStop(st, H ? grau(q[i]) : `rgb(${q[i] | 0},${(q[i] * 0.97) | 0},${(q[i] * 0.95) | 0})`));
				x.fillStyle = gr; x.beginPath(); x.roundRect(x0 + 0.6, y0 - rh * 0.4, sb - 1.2, rh * 1.4, [0, 0, 7, 7]); x.fill();
				x.fillStyle = f('rgba(255,255,255,0.22)', 255); x.fillRect(x0 + 2, y0 + rh - 3.4, sb - 4, 1.6);   // helle Lippe
				x.fillStyle = f('rgba(0,0,0,0.42)', 70); x.fillRect(x0 + 2, y0 + rh - 1.6, sb - 4, 1.6);           // dunkle Unterkante
				if (moos < 0.1 && !H) fleck(x, w, h, x0 + sb * (0.3 + z() * 0.4), y0 + rh * 0.5, sb * 0.5, '70,86,40', 0.30); else z();
			}
			x.fillStyle = f('#d8d8d8', 120); x.fillRect(0, 0, 4, 4);   // glatte Ecke (Flachdach ohne Kies)
			if (!H) korn(x, 12, z);
		}, { sk, normal: 2.0 });
		T.dach = p.farbe; T.dachN = p.normal;
	}

	// ---------- Dach: Biberschwanz (Rundschnitt, versetzte Reihen, kräftige Farbunterschiede) ----------
	{
		const p = paar(R, 256, 256, (x, w, h, H, s) => {
			const z = zufall('biber'), f = (fa, g) => H ? grau(g) : fa;
			const sp = 8, re = 8, sb = w / sp, rh = h / re, bw = sb - 1.4, R2 = bw / 2;
			x.fillStyle = f('#383838', 30); x.fillRect(0, 0, w, h);
			for (let r = re - 1; r >= -1; r--) for (let c = -1; c <= sp; c++) {
				const ton = z(), dunkel = z() < 0.12, g = 178 + ton * 74 - (dunkel ? 46 : 0);
				const x0 = c * sb + (((r % 2) + 2) % 2 ? sb / 2 : 0) + 0.7, y0 = r * rh;
				x.save();
				if (!H) { x.shadowColor = 'rgba(0,0,0,0.65)'; x.shadowBlur = 3.2; x.shadowOffsetY = 2.6; }
				const gr = x.createLinearGradient(0, y0 - rh * 0.4, 0, y0 + rh);
				gr.addColorStop(0, H ? grau(205) : `rgb(${(g * 1.07) | 0},${(g * 1.03) | 0},${(g * 0.98) | 0})`); gr.addColorStop(1, H ? grau(150) : `rgb(${(g * 0.82) | 0},${(g * 0.79) | 0},${(g * 0.75) | 0})`);
				x.fillStyle = gr; x.beginPath(); x.moveTo(x0, y0 - rh * 1.3); x.lineTo(x0 + bw, y0 - rh * 1.3); x.lineTo(x0 + bw, y0 + rh - R2); x.arc(x0 + R2, y0 + rh - R2, R2, 0, Math.PI); x.closePath(); x.fill();
				x.restore();
				x.strokeStyle = f('rgba(255,255,255,0.22)', 240); x.lineWidth = 1; x.beginPath(); x.arc(x0 + R2, y0 + rh - R2 - 1.4, R2 - 1.6, 0.25, Math.PI - 0.25); x.stroke();
			}
			x.fillStyle = f('#d8d8d8', 120); x.fillRect(0, 0, 4, 4);
			if (!H) korn(x, 12, z);
		}, { sk, normal: 2.2 });
		T.biber = p.farbe; T.biberN = p.normal;
	}

	// ---------- Dach: Schiefer (dunkle Platten in versetzten Reihen, unregelmäßig) ----------
	{
		const p = paar(R, 256, 256, (x, w, h, H, s) => {
			const z = zufall('schiefer2'), f = (fa, g) => H ? grau(g) : fa;
			const re = 14, sp = 10, rh = h / re, sb = w / sp;
			x.fillStyle = f('#2a2a2a', 25); x.fillRect(0, 0, w, h);
			for (let r = re - 1; r >= -1; r--) for (let c = -1; c <= sp; c++) {
				const g = 200 + Math.floor(z() * 55), br = sb * (0.86 + z() * 0.12), off = (z() - 0.5) * 1.6, helle = z() < 0.08;
				const x0 = c * sb + (((r % 2) + 2) % 2 ? sb / 2 : 0) + off, y0 = r * rh;
				if (!H) { const sg = x.createLinearGradient(0, y0 + rh, 0, y0 + rh + 4); sg.addColorStop(0, 'rgba(0,0,0,0.55)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = sg; x.fillRect(x0, y0 + rh, br, 4); }
				x.fillStyle = f(`rgb(${helle ? g : g - 22},${helle ? g : g - 22},${helle ? g + 4 : g - 18})`, 150 + z() * 60); x.fillRect(x0, y0 - rh * 0.5, br, rh * 1.5);
				x.fillStyle = f('rgba(255,255,255,0.16)', 240); x.fillRect(x0, y0 + rh - 2.6, br, 1.2);
				x.fillStyle = f('rgba(0,0,0,0.4)', 70); x.fillRect(x0, y0 + rh - 1.2, br, 1.2);
			}
			x.fillStyle = f('#d8d8d8', 120); x.fillRect(0, 0, 4, 4);
			if (!H) korn(x, 10, z);
		}, { sk, normal: 1.8 });
		T.schiefer = p.farbe; T.schieferN = p.normal;
	}

	// ---------- Flachdach: Kies und Bitumenbahnen (Bahnen alle 1,25 m, Naht an den Rändern) ----------
	{
		const p = paar(R, 128, 128, (x, w, h, H, s) => {
			const z = zufall('flach'), f = (fa, g) => H ? grau(g) : fa;
			x.fillStyle = f('#a5a29a', 110); x.fillRect(0, 0, w, h);
			for (let i = 0; i < 12; i++) { const px = z() * w, py = z() * h, r = 14 + z() * 30; if (!H) fleck(x, w, h, px, py, r, z() < 0.5 ? '60,56,50' : '255,252,240', 0.10); else { z(); } }
			for (let i = 0; i < 1500; i++) {
				const px = z() * w, py = z() * h, r = 0.5 + z() * 1.1, g = 110 + z() * 120;
				x.fillStyle = H ? grau(g) : `rgb(${g | 0},${(g - 4) | 0},${(g - 12) | 0})`; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
			}
			x.fillStyle = f('rgba(40,40,42,0.5)', 40); x.fillRect(0, 0, 2.2, h); x.fillRect(0, 0, w, 2.2);   // Bahnnähte
		}, { sk: sk * 2, normal: 1.2 });
		T.flach = p.farbe; T.flachN = p.normal;
	}

	// ---------- Fenster und Türen: Atlas 4 × 2 Felder zu je 256 Punkten ----------
	// Zeile 0: Fenster weiß · Fenster Fachwerk · Fenster mit Gardine · Fenster mit halbem Rollladen
	// Zeile 1: Haustür Holz · Garagentor · Haustür weiß · Haustür dunkelgrau
	// Glasfläche immer 22…234 × 22…218 (der Nachtschein in welt_amt.js rechnet damit).
	{
		const p = paar(R, 1024, 512, (x, w, h, H, s) => {
			const z = zufall('oeff2'), f = (fa, g) => H ? grau(g) : fa;
			const rahmenBevel = (ox, oy) => {
				x.fillStyle = f('rgba(255,255,255,0.55)', 255); x.fillRect(ox, oy, 256, 2); x.fillRect(ox, oy, 2, 256);
				x.fillStyle = f('rgba(0,0,0,0.22)', 60); x.fillRect(ox, oy + 254, 256, 2); x.fillRect(ox + 254, oy, 2, 256);
			};
			const fenster = (ox, oy, rahmen, variante) => {
				x.fillStyle = f(rahmen, 190); x.fillRect(ox, oy, 256, 256);
				// Glas: Himmel-Spiegelung oben hell, Zimmer darunter dunkel
				const g = x.createLinearGradient(ox, oy, ox + 256, oy + 256);
				if (H) { x.fillStyle = grau(60); } else { g.addColorStop(0, '#8fa9bd'); g.addColorStop(0.45, '#33475a'); g.addColorStop(1, '#1c2a38'); x.fillStyle = g; }
				x.fillRect(ox + 22, oy + 22, 212, 196);
				if (!H) {
					x.fillStyle = 'rgba(255,255,255,0.16)'; x.beginPath(); x.moveTo(ox + 22, oy + 150); x.lineTo(ox + 150, oy + 22); x.lineTo(ox + 200, oy + 22); x.lineTo(ox + 22, oy + 200); x.fill();
					x.fillStyle = 'rgba(10,14,20,0.3)'; x.fillRect(ox + 22, oy + 150, 212, 68);
				}
				if (variante === 2) { // Gardine: helle Bahnen mit Falten links und rechts
					for (const [a, b] of [[22, 100], [156, 234]]) {
						if (!H) { const cg = x.createLinearGradient(ox + a, 0, ox + b, 0); cg.addColorStop(0, 'rgba(236,230,214,0.85)'); cg.addColorStop(0.5, 'rgba(250,246,234,0.7)'); cg.addColorStop(1, 'rgba(226,220,204,0.84)'); x.fillStyle = cg; x.fillRect(ox + a, oy + 22, b - a, 150); }
						for (let k = 0; k < 7; k++) { x.fillStyle = f('rgba(120,112,92,0.18)', 90); x.fillRect(ox + a + 6 + k * 11, oy + 22, 1.5, 150); }
					}
					x.fillStyle = f('rgba(220,214,198,0.9)', 160); x.fillRect(ox + 22, oy + 22, 212, 12);
				} else if (variante === 3) { // Rollladen halb heruntergelassen
					for (let k = 0; k < 8; k++) { x.fillStyle = f(k % 2 ? '#c9c4b4' : '#bdb8a8', 170); x.fillRect(ox + 22, oy + 22 + k * 11, 212, 10); x.fillStyle = f('rgba(0,0,0,0.3)', 80); x.fillRect(ox + 22, oy + 31 + k * 11, 212, 2); }
				}
				// Kreuz (Kämpfer und Pfosten) mit Fasen
				x.fillStyle = f(rahmen, 205); x.fillRect(ox + 121, oy + 22, 14, 196); x.fillRect(ox + 22, oy + 84, 212, 10);
				x.fillStyle = f('rgba(255,255,255,0.5)', 250); x.fillRect(ox + 121, oy + 22, 2, 196); x.fillRect(ox + 22, oy + 84, 212, 2);
				x.fillStyle = f('rgba(0,0,0,0.25)', 110); x.fillRect(ox + 133, oy + 22, 2, 196); x.fillRect(ox + 22, oy + 92, 212, 2);
				// Laibung: Schatten oben und links im Glasfeld, innere Fase des Rahmens
				if (!H) {
					let lg = x.createLinearGradient(0, oy + 22, 0, oy + 40); lg.addColorStop(0, 'rgba(0,0,0,0.5)'); lg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = lg; x.fillRect(ox + 22, oy + 22, 212, 18);
					lg = x.createLinearGradient(ox + 22, 0, ox + 34, 0); lg.addColorStop(0, 'rgba(0,0,0,0.4)'); lg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = lg; x.fillRect(ox + 22, oy + 22, 12, 196);
				}
				x.strokeStyle = f('rgba(0,0,0,0.35)', 100); x.lineWidth = 1.6; x.strokeRect(ox + 22, oy + 22, 212, 196);
				// Fensterbank (unten), Schatten darüber
				x.fillStyle = f('#bdbab0', 215); x.fillRect(ox, oy + 226, 256, 30); x.fillStyle = f('rgba(0,0,0,0.28)', 70); x.fillRect(ox, oy + 222, 256, 5);
				x.fillStyle = f('rgba(255,255,255,0.4)', 245); x.fillRect(ox, oy + 227, 256, 2);
				rahmenBevel(ox, oy);
			};
			fenster(0, 0, '#f4f4f0', 0); fenster(256, 0, '#efe8d8', 0); fenster(512, 0, '#f1f0ea', 2); fenster(768, 0, '#ece9e0', 3);
			const tuer = (ox, oy, rahmen, blatt, glasTon, griff, weiss) => {
				x.fillStyle = f(rahmen, 150); x.fillRect(ox, oy, 256, 256);
				x.fillStyle = f(blatt, 170); x.fillRect(ox + 20, oy + 16, 216, 240);
				x.fillStyle = f('rgba(0,0,0,0.35)', 80); x.fillRect(ox + 20, oy + 16, 216, 3); x.fillRect(ox + 20, oy + 16, 3, 240);
				const pan = (px, py, pw, ph) => {
					x.fillStyle = f('rgba(0,0,0,0.22)', 90); x.fillRect(ox + px - 2, oy + py - 2, pw + 4, ph + 4);
					x.fillStyle = f(weiss ? '#f2f1ec' : 'rgba(255,255,255,0.0)', 205); x.fillRect(ox + px, oy + py, pw, ph);
					x.fillStyle = f('rgba(255,255,255,0.18)', 240); x.fillRect(ox + px, oy + py, pw, 2); x.fillRect(ox + px, oy + py, 2, ph);
					x.fillStyle = f('rgba(0,0,0,0.3)', 100); x.fillRect(ox + px, oy + py + ph - 2, pw, 2); x.fillRect(ox + px + pw - 2, oy + py, 2, ph);
				};
				pan(44, 300 - 256 + 0, 76, 90); pan(136, 44, 76, 90); pan(44, 152, 168, 84);
				x.fillStyle = f(glasTon, 40); x.fillRect(ox + 52, oy + 52, 60, 74); x.fillRect(ox + 144, oy + 52, 60, 74);
				x.fillStyle = f('rgba(255,255,255,0.14)', 60); x.beginPath(); x.moveTo(ox + 52, oy + 110); x.lineTo(ox + 96, oy + 52); x.lineTo(ox + 112, oy + 52); x.lineTo(ox + 52, oy + 126); x.fill();
				x.fillStyle = f(griff, 235); x.fillRect(ox + 204, oy + 132, 12, 28); x.fillRect(ox + 198, oy + 140, 8, 6);
			};
			tuer(0, 256, '#3c2a1e', '#6b4a30', '#243240', '#d7c27a', false);
			tuer(512, 256, '#e4e2dc', '#f4f3ee', '#2a3a48', '#9aa0a6', true);
			tuer(768, 256, '#3e4044', '#555961', '#202c38', '#cfd3d6', false);
			// Garagentor: Sektionen mit Fasen, Fensterreihe, Griff
			x.fillStyle = f('#d9d9d6', 190); x.fillRect(256, 256, 256, 256);
			for (let i = 0; i < 6; i++) {
				const y = 262 + i * 40; x.fillStyle = f('rgba(255,255,255,0.4)', 240); x.fillRect(262, y, 244, 2);
				x.fillStyle = f('rgba(0,0,0,0.30)', 80); x.fillRect(262, y + 34, 244, 3);
				x.fillStyle = f('rgba(0,0,0,0.10)', 140); x.fillRect(262, y + 6, 244, 26);
			}
			x.fillStyle = f('#222c36', 60); for (let k = 0; k < 4; k++) x.fillRect(272 + k * 58, 276, 50, 22);
			x.fillStyle = f('#8c8c88', 230); x.fillRect(374, 450, 20, 8);
			if (!H) korn(x, 5, z);
		}, { sk, normal: 0 });
		T.oeff = p.farbe;
	}
	return T;
}

// ---------- Schmutz und Schattierung an Wänden: Spritzwasser unten, Abdunklung bis 1,6 m, Fleckigkeit ----------
// Jede Wandecke trägt in `aH` ihre Höhe über dem Wandfuß in Metern (Sammler in welt_amt.js); 99 = nichts.
// balken = { base, lo, hi }: Fachwerk mit eigener Balkenfarbe je Haus (Eckwert aHolz, 0 = Farbe der Textur; 31.12.2026: rote, blaue, grüne und graue Balken nach Fotos).
// Balken erkennt der Shader an der Helligkeit des Texels (unter lo ganz, über hi gar nicht); base = Helligkeit der gemalten Balken, damit Maserung und Kanten bleiben.
export function richteWandSchmutz(m, balken = null) {
	m.onBeforeCompile = sh => {
		if (balken) {
			sh.uniforms.uBalken = { value: new THREE.Vector3(balken.base, balken.lo, balken.hi) };
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aHolz;\nvarying vec3 vHolz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHolz = aHolz;');
			sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHolz;\nuniform vec3 uBalken;')
				.replace('#include <color_fragment>', `float holzM = 0.0, holzK = 1.0;
				#ifdef USE_MAP
				if (vHolz.r + vHolz.g + vHolz.b > 0.001) { float l = dot(texture2D(map, vMapUv).rgb, vec3(0.2126, 0.7152, 0.0722)); holzM = 1.0 - smoothstep(uBalken.y, uBalken.z, l); holzK = clamp(l / uBalken.x, 0.35, 2.2) * dot(diffuseColor.rgb, vec3(0.3333)) / max(dot(texture2D(map, vMapUv).rgb, vec3(0.3333)), 0.001); }
				#endif
				#include <color_fragment>
				diffuseColor.rgb = mix(diffuseColor.rgb, vHolz * holzK, holzM);`);
		}
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aH;\nvarying float vH;')
			.replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = aH;');
		sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;\nfloat hashS(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nfloat rauschS(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hashS(i), hashS(i + vec2(1.0, 0.0)), f.x), mix(hashS(i + vec2(0.0, 1.0)), hashS(i + vec2(1.0, 1.0)), f.x), f.y); }')
			.replace('#include <map_fragment>', `#include <map_fragment>
				#ifdef USE_MAP
				{
					float n = rauschS(vMapUv * 6.0) * 0.6 + rauschS(vMapUv * 17.0) * 0.4;
					float spritz = (1.0 - smoothstep(0.0, 0.65, vH)) * (0.55 + 0.45 * n);
					float ao = 1.0 - smoothstep(0.0, 1.9, vH);
					diffuseColor.rgb *= 1.0 - 0.20 * ao - 0.30 * spritz;
					diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.86, 0.6), 0.22 * spritz * step(0.55, n));
				}
				#endif`);
	};
	m.customProgramCacheKey = () => balken ? 'wand-schmutz-balken' : 'wand-schmutz';
}

// Normalenbilder an- oder abschalten (Stufe mittel und hoch: an); Wirkung sofort
export function setzeHausMaterial(S, T, haus) {
	const an = haus >= 1;
	const liste = [[S.putz, T.putzN, 0.7], [S.fach, T.fachN, 1.0], ...(S.fachArten || []).slice(1).map((m, i) => [m, T.fachArten[i + 1].normal, 1.0]), [S.klinker, T.klinkerN, 0.9], [S.bruch, T.bruchN, 1.0], [S.bretter, T.brettN, 0.8],
		[S.dach, T.dachN, 1.1], [S.biber, T.biberN, 1.0], [S.schiefer, T.schieferN, 0.9], [S.flach, T.flachN, 0.7]];
	for (const [m, n, s] of liste) {
		if (!m || !n) continue;
		if ((m.normalMap !== null) === an) continue;
		m.normalMap = an ? n : null; m.normalScale.set(s, s); m.needsUpdate = true;
	}
}
