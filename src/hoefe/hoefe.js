// Höfe (14.12.2026, Wunsch Ole): Hof Rimbeck (Oles Eltern) und Hof Badersleben (Richthofstraße 1a) komplett neu – Boden, Gebäude,
// Rasen, Pflanzen nach Oles Fotos, Video und Luftbild (nur als Vorlage, keine Fotos im Spiel). Dazu die Weihnachtsbaumplantage in Rimbeck
// und der Kater in Badersleben mit Minispiel (kater.js). Dieses Modul hängt sich wie der Fallstein als weiteres Teil an die Talwiese
// (deren Steuerung, Hinweise, Handy-Knöpfe und Mehrspieler-Feld „tw“ es mitbenutzt) und in die Welt (Boden, Sperren, Kachel-Aufräumen).
// Gebaut wird ein Hof erst, wenn der Spieler in die Nähe kommt (Schritt für Schritt, ein Schritt je Bild); weit weg ist er ausgeblendet.
import { fuegeSperreHinzu } from '../talwiese/sperre.js';
import { Rimbeck } from './rimbeck.js';
import { Badersleben } from './badersleben.js';

export function starteHoefe(T) {
	if (!T) return null;
	return new Hoefe(T);
}

class Hoefe {
	constructor(T) {
		this.T = T;
		this.hoefe = [new Rimbeck(this), new Badersleben(this)].filter(h => h.gueltig !== false);
		this.rimbeck = this.hoefe.find(h => h.name === 'rimbeck'); this.badersleben = this.hoefe.find(h => h.name === 'badersleben');
		this.kater = this.badersleben?.kater || null;
		this.welteinbau();
		T.teile.push(this);
	}

	// ---------- Welt: Boden, Sperren, Kacheln aufräumen ----------
	welteinbau() {
		const w = this.T.api.welt, hoefe = this.hoefe;
		const boden = w.boden.bind(w), block = w.blockiert.bind(w);
		w.boden = (x, z, y, weit) => { for (const h of hoefe) { const g = h.boden(x, z, y); if (g) return g; } return boden(x, z, y, weit); };
		w.blockiert = (x, z, r = 0.35) => { for (const h of hoefe) { const u = h.blockiert(x, z, r); if (u) return u; } return block(x, z, r); };
		// Sonderbauten: der alte Hof Rimbeck (daten/stadt/sonderbauten.json) weicht dem neuen; vor dem Bau jeder Kachel räumen die Höfe ihr Grundstück
		const S = w.sonder;
		if (S?.jeKachel) {
			for (const [k, liste] of S.jeKachel) S.jeKachel.set(k, liste.filter(b => b.name !== 'hof_rimbeck'));
			// Bäume, Büsche und Luftbild-Autos der Welt auf den Grundstücken weglassen (bereinige() siebt nach den „frei“-Vielecken aller Sonderbauten)
			for (const h of hoefe) { const K = w.K, k = Math.floor(h.mx / K) + ',' + Math.floor(h.mz / K); if (!S.jeKachel.has(k)) S.jeKachel.set(k, []); S.jeKachel.get(k).push({ name: 'hof_' + h.name + '_frei', x: h.mx, z: h.mz, teile: [], frei: h.grund.map(p => p.flat()) }); }
			const alt = S.bereinige.bind(S);
			S.bereinige = (t, d) => { for (const h of hoefe) { try { h.bereinige(t, d); } catch (e) { console.warn('Hof', h.name, e); } } alt(t, d); };
		}
		// Details (aus dem Höhenmodell erkannte Schuppen usw.) auf den Grundstücken weglassen
		const D = w.details;
		if (D?.baue && !D.ohneHoefe) { const alt = D.baue.bind(D); D.baue = (t, o) => alt(t, (o || []).filter(e => !hoefe.some(h => h.inBox(e.x, e.z) && h.aufGrund(e.x, e.z)))); D.ohneHoefe = true; }
		// Zäune, Mauern und Hecken der Welt (daten/zaeune): Linien, die das Grundstück berühren, fallen weg (die Höfe haben eigene)
		w.zaeune?.bereit?.then(() => { for (const [n, L] of w.zaeune.linien) w.zaeune.linien.set(n, L.filter(l => { const p = l[2]; for (let i = 0; i < p.length; i += 2) for (const h of hoefe) if (h.inBox(p[i], p[i + 1]) && h.aufGrund(p[i], p[i + 1])) return false; return true; })); });
		// Bewuchs rund um die Kamera (welt_bewuchs.js, Unterholz) bleibt auf den Grundstücken weg
		for (const h of hoefe) for (const [x, z, r] of h.sperrkreise || []) fuegeSperreHinzu(x, z, r);
	}

	// ---------- Angebote (E / Y / Handy-Knopf), Mehrspieler ----------
	angebot(p) { let best = null; for (const h of this.hoefe) { const a = h.angebot?.(p); if (a && (!best || a.abstand < best.abstand)) best = a; } return best; }
	stand(s) { for (const h of this.hoefe) h.stand?.(s); }

	// ---------- jedes Bild ----------
	update(dt, jetzt) {
		const a = this.T.api, kam = a.camera.position, w = a.welt;
		for (const h of this.hoefe) { const d = h.pflege(kam); h.update?.(dt, jetzt, d); }
		// Fenster, hinter denen abends Licht brennt: folgen den Laternen der Welt
		const St = this.hoefe[0]?.St || this.hoefe[1]?.St;
		if (St) { const an = Math.min(1, Math.max(0, (w.S?.laterne?.emissiveIntensity || 0) / 3.2)); if (an !== this.an) { this.an = an; St.licht.emissiveIntensity = an * 1.3; } }
	}
}
