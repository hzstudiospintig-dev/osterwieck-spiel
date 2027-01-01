// Sonderbauten Paket B Wernigerode (31.12.2026): öffentliche Großbauten (Neues Rathaus, Klinikum, Hochschule, Schulen, Hallen, Behörden …).
// Dieselbe Technik wie Paket H (welt_sonderbauten_ni_h.js). Wände und Dächer kommen exakt aus dem amtlichen Gebäudemodell (LoD2, mit Gebäudeteilen).
// Daten: Übersicht daten/orte/sonderbauten_wr_oeff.json (aus, anders, Schilder, Liste; klein, wird beim Start geholt) und je Kachel (250 m)
// daten/orte/wr_oeff/<i>_<j>.json (Bauten; werden erst geholt, wenn die Kachel gebaut wird). Erzeugt von werkzeug/sonderbauten_wr_oeff.py.
//
// Einhängen in src/welt_amt.js (wie SonderbautenNiH, Schnittstelle unverändert):
//   import { SonderbautenWrOeff } from './welt_sonderbauten_wr_oeff.js';
//   Welt.lade():            this.sonderWr = new SonderbautenWrOeff(this); await this.sonderWr.lade();     (nach sonder3)
//   Welt.update():          this.sonderWr?.update();                                                       (nach sonder3)
//   baueSchritt() case 0:   this.sonderWr?.bereinige(t, d);                                                (nach sonder3.bereinige, vor dem yield)
//   baueSchritt() default:  () => this.sonderWr?.baueSchritte(t),                                          (in der Teile-Liste nach sonder3)
import { Sonderbauten } from './welt_sonderbauten.js';

export class SonderbautenWrOeff extends Sonderbauten {
	// Übersicht holen (aus, anders, Schilder); die Bauten selbst kommen je Kachel. Fehlt die Datei, bleibt alles, wie es ist.
	async lade() {
		try {
			const antwort = await fetch('daten/orte/sonderbauten_wr_oeff.json');
			if (!antwort.ok) return;
			this.index = await antwort.json();
		} catch (e) { console.warn('Sonderbauten WR öff', e); return; }
		const d = this.index, K = this.welt.K;
		this.aus = new Set(d.aus || []); this.anders = d.anders || {};
		this.kacheln = new Map(Object.keys(d.kacheln || {}).map(k => [k.replace('_', ','), k])); // "i,j" → Dateiname "i_j"
		this.geholt = new Map();                                                                 // "i,j" → Promise
		// baueStoffe() malt alle Schilder auf ein Bild: dafür eine Scheinliste mit allen Schildern (die Bauten selbst werden daraus nicht gebaut)
		this.daten = { bauten: [{ name: 'schilder', teile: (d.schilder || []).map(bild => ({ art: 'schild', bild })) }], aus: d.aus, anders: d.anders };
		this.baueStoffe();
		// Die Details-Datei (welt_details.js) zeichnet an Türmen, die der LoD2 als glatten Zylinder kennt (Bergfriede), „Gasbehälter“-Zylinder mit Kuppel; wo ein Bau
		// hier das Haus ersetzt (aus), fliegen diese Objekte (Feld hid) vor dem Bau heraus.
		const det = this.welt.details;
		if (det && det.baue && !det._ohneWrOeff) {
			det._ohneWrOeff = true; const orig = det.baue.bind(det), aus = this.aus;
			det.baue = (t, o, ...r) => orig(t, Array.isArray(o) ? o.filter(x => !(x && x.hid && aus.has(x.hid))) : o, ...r);
		}
	}

	// Holt die Bauten einer Kachel (einmal) und trägt sie in jeKachel ein.
	holeKachel(k) {
		if (!this.kacheln?.has(k)) return null;
		if (!this.geholt.has(k)) this.geholt.set(k, fetch('daten/orte/wr_oeff/' + this.kacheln.get(k) + '.json').then(r => r.json()).then(d => { this.jeKachel.set(k, d.bauten || []); return true; }).catch(e => { console.warn('WR öff Kachel', k, e); this.jeKachel.set(k, []); return false; }));
		return this.geholt.get(k);
	}
	// Alle Kacheln auf einmal (nur für die Testseite)
	async holeAlle() { await Promise.all([...(this.kacheln?.keys() || [])].map(k => this.holeKachel(k))); }

	// Freiflächen der Bauten (b.frei) nehmen Luftbild-Autos, Bäume und Büsche heraus; die Altstadt-Sonderbauten haben die Kachel schon bereinigt (d.sonderDazu).
	bereinige(t, d) {
		if (!this.daten) return;
		this.holeKachel(t.i + ',' + t.j);                                                        // Abruf schon jetzt anstoßen, bis zum Bau ist er meist da
		const schon = d.sonderDazu;
		d.sonderDazu = false;
		super.bereinige(t, d);
		d.sonderDazu = schon || d.sonderDazu;
	}

	*baueSchritte(t) {
		const k = t.i + ',' + t.j, p = this.holeKachel(k);
		if (p) { let fertig = false; p.then(() => { fertig = true; }); while (!fertig) yield; }  // warten (je Bild ein Schritt), bis die Datei da ist
		yield* super.baueSchritte(t);
	}
}
