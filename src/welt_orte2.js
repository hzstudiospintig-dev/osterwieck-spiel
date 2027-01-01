// Sonderbauten der neuen Orte Dardesheim und Badersleben (Großauftrag 14.12.2026, Paket C): Ortsschilder, Fassadenschilder an Gaststätten, Läden, Rathaus,
// Schule, Kirchen, Feuerwehr usw., dazu nachgebaute Türme/Kirchen, wo sie vorliegen. Dieselbe Technik wie die Sonderbauten der Altstadt (welt_sonderbauten.js),
// aber eigene Datei (daten/stadt/sonderbauten_orte.json, erzeugt von werkzeug/orte2_erzeuge.py), damit beide Bestände unabhängig gepflegt werden.
//
// Einhängen in src/welt_amt.js (Stand 14.12.2026):
//   import { SonderbautenOrte } from './welt_orte2.js';
//   Welt.lade():            this.sonder2 = new SonderbautenOrte(this); await this.sonder2.lade();
//   Welt.update():          this.sonder2?.update();
//   baueSchritt() case 0:   this.sonder2?.bereinige(t, d);     (neben this.sonder?.bereinige)
//   baueSchritt() default:  this.sonder2?.baueKachel(t);       (neben this.sonder?.baueKachel)
import { Sonderbauten } from './welt_sonderbauten.js';

export class SonderbautenOrte extends Sonderbauten {
	// Wie Sonderbauten.lade(), nur mit der Datei der Orte. Fehlt sie, bleibt alles, wie es ist.
	async lade() {
		try {
			const antwort = await fetch('daten/stadt/sonderbauten_orte.json');
			if (!antwort.ok) return;
			this.daten = await antwort.json();
		} catch (e) { console.warn('Sonderbauten Orte', e); return; }
		const d = this.daten, K = this.welt.K;
		this.aus = new Set(d.aus || []); this.anders = d.anders || {};
		for (const b of d.bauten || []) {
			if (b.name?.startsWith('ortsschild_')) continue; // die Ortsschilder aller Orte baut seit 15.12.2026 welt_ortsschilder.js (daten/strasse/ortsschilder.json)
			const k = Math.floor(b.x / K) + ',' + Math.floor(b.z / K);
			if (!this.jeKachel.has(k)) this.jeKachel.set(k, []);
			this.jeKachel.get(k).push(b);
		}
		this.baueStoffe();
	}

	// Die Sonderbauten der Altstadt haben die Kachel schon bereinigt und d.sonderDazu gesetzt; damit auch die Freiflächen der Orte
	// (b.frei: z. B. Durchfahrt Sudentor, Gefallenendenkmal) Luftbild-Autos, Bäume und Büsche herausnehmen, läuft das Sieben hier noch einmal.
	bereinige(t, d) {
		if (!this.daten) return;
		const schon = d.sonderDazu;
		d.sonderDazu = false;
		super.bereinige(t, d);
		d.sonderDazu = schon || d.sonderDazu;
	}
}
