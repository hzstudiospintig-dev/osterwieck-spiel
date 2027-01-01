// High-Sicht (18.12.2026, Wunsch): Nach dem Rauchen (Bauset-Joint, Runde und Hängematten auf Wolke 7, Hängematten-Wäldchen der Talwiese)
// werden die Farben satter, Lichter leuchten stärker, ein weicher Rand und ein ganz leichter Farbschimmer – man merkt es, ohne dass es nervt.
// Nur lokal (nichts im Netz). Stärke 0…1 wächst mit jedem Zug (zug(dauer)), hält kurz und klingt über ca. 5–9 Minuten ab.
// Je Bildqualität:
//   hoch/ultra (Nachbild an): Sättigung, Kontrast, Vignette im Endschritt von nachbild.js; Ultra zusätzlich mehr Bloom (niedrigere Schwelle).
//   minimal/niedrig/mittel (kein Nachbild, Handy): nur ein CSS-Farbfilter auf der Leinwand (Sättigung, Helligkeit, Farbschimmer) und ein
//     Vignetten-Div darüber – kein zusätzlicher Zeichendurchgang in WebGL. Bei Stärke 0 ist alles aus (Filter leer, Div versteckt).
// Prüfen: window.spiel.high (stufe setzen: spiel.high.setze(0.8)) oder Adresse ?high=0.8 (bleibt fest).
const weich = t => t * t * (3 - 2 * t);

export class High {
	constructor({ renderer, optik }) {
		this.renderer = renderer; this.optik = optik; this.stufe = 0; this.halt = 0; this.t = 0; this.basis = null; this.filter = '';
		const d = document.createElement('div');
		d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;opacity:0;display:none;background:radial-gradient(ellipse at center, rgba(0,0,0,0) 48%, rgba(150,70,220,.32) 85%, rgba(70,200,190,.42) 100%);mix-blend-mode:screen';
		document.body.appendChild(d); this.rand = d;
		const q = Number(new URLSearchParams(location.search).get('high')); if (q > 0) { this.setze(q); this.halt = 1e9; } // Prüfschalter ?high=0.8: fest high (Bilder, Handy-Messung)
	}
	// ein Zug: dauer in s (ca. 0,5…3); zuViel = gehustet (etwas mehr)
	zug(dauer = 1.5, zuViel = false) { this.stufe = Math.min(1, this.stufe + 0.06 + Math.min(3.2, dauer) * 0.045 + (zuViel ? 0.05 : 0)); this.halt = 45; }
	setze(w) { this.stufe = Math.max(0, Math.min(1, w)); this.halt = 45; }
	update(dt) {
		this.t += dt;
		if (this.halt > 0) this.halt -= dt;
		else if (this.stufe > 0) this.stufe = Math.max(0, this.stufe - dt * Math.max(0.0012, this.stufe * 0.004)); // von 1: ca. 9 min, von 0,4: ca. 5 min
		const e = weich(Math.min(1, this.stufe / 0.8)) * 0.85 + 0.15 * Math.min(1, this.stufe); // spürbar ab den ersten Zügen, voll ab ca. 6–8 Zügen
		const nb = this.optik?.nachbild, an = nb && nb.modus !== 'aus';
		// Nachbild-Werte (hoch/ultra): Grundwerte merken, solange nicht high, und darauf aufschlagen
		if (an) {
			const u = nb.endeMat.uniforms, E = nb.einst;
			if (!this.basis || this.basis.modus !== nb.modus || e < 0.001) this.basis = { modus: nb.modus, sat: u.uSat.value, kon: u.uKontrast.value, vig: u.uVig.value, bloom: E.bloom, schwelle: E.schwelle };
			const b = this.basis;
			u.uSat.value = b.sat + 0.5 * e; u.uKontrast.value = b.kon + 0.05 * e; u.uVig.value = b.vig + 0.1 * e;
			if (nb.modus === 'voll') { E.bloom = b.bloom + 0.32 * e; E.schwelle = b.schwelle * (1 - 0.45 * e); }
		}
		// CSS-Filter: auf allen Stufen ein leichter Farbschimmer; ohne Nachbild auch Sättigung und Helligkeit (billig, auch am Handy)
		const c = this.renderer.domElement;
		let f = '';
		if (e > 0.004) {
			const schimmer = Math.sin(this.t * 0.35) * 5 * e;
			f = (an ? '' : `saturate(${(1 + 0.75 * e).toFixed(3)}) brightness(${(1 + 0.12 * e).toFixed(3)}) `) + `hue-rotate(${schimmer.toFixed(1)}deg)`;
		}
		if (f !== this.filter) { this.filter = f; c.style.filter = f; }
		const op = an ? e * 0.4 : e * 0.6; // farbiger, leicht leuchtender Rand (screen), dunkelt nicht ab
		if (op > 0.005) { this.rand.style.display = 'block'; this.rand.style.opacity = op.toFixed(3); } else if (this.rand.style.display !== 'none') this.rand.style.display = 'none';
	}
}
