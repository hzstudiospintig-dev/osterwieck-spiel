// Sonderbauten Paket H (31.12.2026): Hornburg (Burg, Kirche, Rathaus, Dammtor, Markthaus), Vienenburg (Burg, Bahnhof, Kirche),
// Kloster Wöltingerode, Kirche Schladen. Dieselbe Technik wie die Sonderbauten der Altstadt (welt_sonderbauten.js), eigene Datei
// daten/orte/sonderbauten_ni_h.json (erzeugt von werkzeug/sonderbauten_ni_h.py), damit der Bestand unabhängig gepflegt wird.
//
// Einhängen in src/welt_amt.js (wie SonderbautenOrte aus welt_orte2.js):
//   import { SonderbautenNiH } from './welt_sonderbauten_ni_h.js';
//   Welt.lade():            this.sonder3 = new SonderbautenNiH(this); await this.sonder3.lade();     (nach sonder2)
//   Welt.update():          this.sonder3?.update();                                                  (nach sonder2)
//   baueSchritt() case 0:   this.sonder3?.bereinige(t, d);                                           (nach sonder2.bereinige, vor dem yield)
//   baueSchritt() default:  () => this.sonder3?.baueSchritte(t),                                     (in der Teile-Liste nach sonder2)
import { Sonderbauten } from './welt_sonderbauten.js';

export class SonderbautenNiH extends Sonderbauten {
	// Wie Sonderbauten.lade(), nur mit der Datei dieses Pakets. Fehlt sie, bleibt alles, wie es ist.
	async lade() {
		try {
			const antwort = await fetch('daten/orte/sonderbauten_ni_h.json');
			if (!antwort.ok) return;
			this.daten = await antwort.json();
		} catch (e) { console.warn('Sonderbauten NI H', e); return; }
		const d = this.daten, K = this.welt.K;
		this.aus = new Set(d.aus || []); this.anders = d.anders || {};
		for (const b of d.bauten || []) {
			const k = Math.floor(b.x / K) + ',' + Math.floor(b.z / K);
			if (!this.jeKachel.has(k)) this.jeKachel.set(k, []);
			this.jeKachel.get(k).push(b);
		}
		this.baueStoffe();
		// Die Details-Datei (welt_details.js) zeichnet an Türmen, die der LoD2 als glatten Zylinder kennt (Bergfriede), „Gasbehälter“-Zylinder mit Kuppel; wo ein Bau
		// hier das Haus ersetzt (aus), fliegen diese Objekte (Feld hid) vor dem Bau heraus.
		const det = this.welt.details;
		if (det && det.baue && !det._ohneNiH) {
			det._ohneNiH = true; const orig = det.baue.bind(det), aus = this.aus;
			det.baue = (t, o, ...r) => orig(t, Array.isArray(o) ? o.filter(x => !(x && x.hid && aus.has(x.hid))) : o, ...r);
		}
	}

	// Freiflächen der Bauten (b.frei) nehmen Luftbild-Autos, Bäume und Büsche heraus; die Altstadt-Sonderbauten haben die Kachel schon bereinigt (d.sonderDazu).
	bereinige(t, d) {
		if (!this.daten) return;
		const schon = d.sonderDazu;
		d.sonderDazu = false;
		super.bereinige(t, d);
		d.sonderDazu = schon || d.sonderDazu;
	}
}
