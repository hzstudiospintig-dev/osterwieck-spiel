// Kirchen und Klostertürme nach echten Ansichten (01.01.2027): dieselbe Technik wie die Sonderbauten (welt_sonderbauten.js), eigene Datei
// daten/orte/kirchen.json (erzeugt von werkzeug/kirchen_gestalten.py). Das Kirchenschiff bleibt amtliches 3D-Gebäude und bekommt Stoff und Farben (anders),
// der Turm steht als Sonderbau: Schaft, Helm, Schallöffnungen, Uhr, Bekrönung.
// Einhängen in src/welt_amt.js wie SonderbautenNiH: lade() nach sonder3, update(), bereinige(t, d) und baueSchritte(t).
import { Sonderbauten } from './welt_sonderbauten.js';

export class Kirchen extends Sonderbauten {
	async lade() {
		try {
			const antwort = await fetch('daten/orte/kirchen.json');
			if (!antwort.ok) return;
			this.daten = await antwort.json();
		} catch (e) { console.warn('Kirchen', e); return; }
		const d = this.daten, K = this.welt.K;
		this.aus = new Set(d.aus || []); this.anders = d.anders || {};
		for (const b of d.bauten || []) {
			const k = Math.floor(b.x / K) + ',' + Math.floor(b.z / K);
			if (!this.jeKachel.has(k)) this.jeKachel.set(k, []);
			this.jeKachel.get(k).push(b);
		}
		this.baueStoffe();
	}

	bereinige(t, d) { // die anderen Sonderbauten haben die Kachel schon bereinigt (d.sonderDazu)
		if (!this.daten) return;
		const schon = d.sonderDazu;
		d.sonderDazu = false;
		super.bereinige(t, d);
		d.sonderDazu = schon || d.sonderDazu;
	}
}
