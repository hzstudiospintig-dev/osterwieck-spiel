// Shader vorwärmen (29.12.2026, Wunsch: „wenn man spawnt und das erste mal in ein auto einsteigt … hängt es immer einige sekunden“).
// Ursache: Die Grafikkarte übersetzt jedes Zeichenprogramm erst, wenn es zum ersten Mal gebraucht wird, und three.js wartet dabei auf jedes einzeln. Das erste Bild
// nach dem Ladebildschirm stand deshalb rund 6 Sekunden. Jetzt werden alle Programme auf einmal bestellt (der Treiber übersetzt sie nebeneinander), und
// der Ladebildschirm bleibt, bis die ersten Bilder wirklich flüssig kommen.
export class Vorwaermer {
	constructor(renderer, optik) { this.r = renderer; this.optik = optik; this.stand = 'zu'; this.seit = 0; this.glatt = 0; this.n = 0; this.bilder = []; }
	// Alle Materialien unter ding bestellen. Die Programme hängen vom Zielpuffer ab (Nachbild: eigener HDR-Puffer), deshalb wird er vorher gesetzt.
	bestelle(ding, camera, szene = null) {
		const r = this.r, alt = r.getRenderTarget();
		r.setRenderTarget(this.optik.zielpuffer()); try { r.compile(ding, camera, szene); } catch (e) { console.warn('Vorwärmen:', e); } r.setRenderTarget(alt);
	}
	offen() { let n = 0; for (const p of this.r.info.programs) if (!p.isReady()) n++; return n; }
	// Einmal je Bild vor dem Zeichnen. Rückgabe: true = jetzt zeichnen. fertig() wird einmal gerufen, wenn der Ladebildschirm weg darf.
	// spiel = Spieler ist abgesetzt · ruhig = Umgebung steht (Kacheln, Aral-Halle)
	bild(jetzt, dt, scene, camera, { spiel, geladen, ruhig, fertig }) {
		if (this.stand === 'frei') return true;
		if (!geladen) return false; // Welt wird noch gebaut: nichts zeichnen, die Zeit gehört dem Bauen
		if (this.stand === 'zu') { this.bestelle(scene, camera); this.stand = 'erste'; return false; }
		if (!spiel) return false;
		if (!this.seit) this.seit = jetzt;
		const lang = jetzt - this.seit > 9000; // Notbremse: nie länger als 9 s zusätzlich warten
		if (this.stand === 'erste') { if (!ruhig && !(jetzt - this.seit > 5000)) return false; this.bestelle(scene, camera); this.stand = 'zweite'; return false; }
		if (this.stand === 'zweite') { if (this.offen() && !lang) return false; this.stand = 'probe'; this.sammleBilder(scene); return false; } // erst die Bilder häppchenweise laden (31.12.2026: sonst 135 Mio. Bildpunkte in einem einzigen Bild, knapp 1 s Arbeit für eine sehr schnelle Karte)
		// Probebilder hinter dem Ladebildschirm: Texturen und Puffer wandern dabei auf die Grafikkarte
		{ const t0 = performance.now(); while (this.bilder.length && performance.now() - t0 < 25) try { this.r.initTexture(this.bilder.pop()); } catch { /* Bild noch nicht geladen */ } }
		if (this.bilder.length && !lang) return false;
		this.n++; this.glatt = dt < 0.034 ? this.glatt + 1 : 0;
		if (this.glatt >= 4 || this.n >= 40 || lang) { this.stand = 'frei'; fertig(); }
		return true;
	}
	// Große Bilder aller sichtbaren Dinge schon hinter dem Ladebildschirm auf die Grafikkarte legen (sonst je 50 ms Ruckler, wenn man sich das erste Mal umdreht)
	sammleBilder(scene) {
		const S = new Set(), nimm = t => { if (t?.isTexture && !t.isRenderTargetTexture && !t.isDepthTexture && !t.isCubeTexture && t.image && (t.image.width || 0) >= 512) S.add(t); };
		scene.traverseVisible(o => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { for (const k in m) nimm(m[k]); if (m.uniforms) for (const k in m.uniforms) nimm(m.uniforms[k]?.value); } });
		this.bilder = [...S];
	}
	// Alles, was im Spiel neu in die Szene kommt (Fahrzeuge, Kacheln, Tiere, Requisiten): erst zeigen, wenn seine Programme fertig sind
	// (höchstens 1,5 s), statt das Bild anzuhalten. Hängt an scene.add/remove, damit auch Neues automatisch dabei ist.
	bewache(scene, camera) {
		const add = scene.add, remove = scene.remove, wartet = new Set();
		scene.remove = (...d) => { for (const o of d) wartet.delete(o); return remove.apply(scene, d); };
		scene.add = (...d) => {
			add.apply(scene, d); if (this.stand !== 'frei') return scene;
			for (const o of d) {
				if (!o || o.isLight || o.isCamera || wartet.has(o)) continue;
				this.bestelle(o, camera, scene); if (!this.offen()) continue;
				remove.call(scene, o); wartet.add(o); o.removeFromParent = () => { wartet.delete(o); delete o.removeFromParent; o.parent?.remove(o); return o; }; // während des Wartens entfernt = bleibt weg
			 const t0 = performance.now();
				const warte = () => { if (!wartet.has(o)) { delete o.removeFromParent; return; } if (o.parent) { wartet.delete(o); delete o.removeFromParent; return; } if (this.offen() && performance.now() - t0 < 1500) setTimeout(warte, 15); else { wartet.delete(o); delete o.removeFromParent; add.call(scene, o); } };
				setTimeout(warte, 15);
			}
			return scene;
		};
	}
}
