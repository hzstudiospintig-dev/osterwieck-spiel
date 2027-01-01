// Sonderbauten Bad Harzburg (Paket B, 31.12.2026): Bahnhof, Lutherkirche, Wandelhalle, Schloss Bündheim, Kurzentrum, Canossasäule, Burgruine, Seilbahn-Stationen, Hotels …
// Dieselbe Technik wie die Sonderbauten der Altstadt (welt_sonderbauten.js), eigene Datei daten/sonderbauten_ni_b.json (erzeugt von werkzeug/sonderbauten_ni_b.py).
// Detailstufen: Teile mit "d": 1 fehlen auf minimal/niedrig, "d": 2 zusätzlich auf mittel; Fenster werden auf minimal/niedrig vereinfacht (nur Glas + Rahmen).
// Gebäude in der Datei sind vollständig (nichts fehlt auf der niedrigsten Stufe, nur einfacher). Eingehängt über harzburg_bauten.js.
import { Sonderbauten } from './welt_sonderbauten.js';

export class SonderbautenNiB extends Sonderbauten {
	async lade(url = 'daten/sonderbauten_ni_b.json') {
		try {
			const antwort = await fetch(url);
			if (!antwort.ok) return;
			this.daten = await antwort.json();
		} catch (e) { console.warn('Sonderbauten Bad Harzburg', e); return; }
		const d = this.daten, K = this.welt.K;
		this.aus = new Set(d.aus || []); this.anders = d.anders || {};
		for (const b of d.bauten || []) {
			const k = Math.floor(b.x / K) + ',' + Math.floor(b.z / K);
			if (!this.jeKachel.has(k)) this.jeKachel.set(k, []);
			this.jeKachel.get(k).push(b);
		}
		this.baueStoffe();
	}

	// Freiflächen auch dann sieben, wenn die Altstadt-Sonderbauten die Kachel schon bereinigt haben (wie SonderbautenOrte)
	bereinige(t, d) {
		if (!this.daten) return;
		const schon = d.sonderDazu;
		d.sonderDazu = false;
		super.bereinige(t, d);
		d.sonderDazu = schon || d.sonderDazu;
	}

	stufe() { return this.welt.letzteStufe?.name || 'mittel'; }

	// Je nach Grafikstufe Teile weglassen (d) bzw. vereinfachen
	*baueTeile(t, b, nachgeholt = false) {
		const stufe = this.stufe(), klein = stufe === 'minimal' || stufe === 'niedrig', maxD = klein ? 0 : stufe === 'mittel' ? 1 : 2;
		const teile = b.teile.filter(q => (q.d || 0) <= maxD).map(q => {
			if (klein && q.art === 'fenster') { const { gw, sp, qu, bk, ld, bl, ...r } = q; return r; }
			return q;
		});
		yield* super.baueTeile(t, { ...b, teile }, nachgeholt);
	}
}
