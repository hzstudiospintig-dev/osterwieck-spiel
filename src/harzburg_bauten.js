// Bad Harzburg: besondere Bauten (Paket B, 31.12.2026) – ein Einhängepunkt für alles:
//   - Sonderbauten nach Foto (Bahnhof, Lutherkirche, Wandelhalle, Schloss Bündheim, Kurzentrum, Canossasäule, Burgruine, Seilbahn-Stationen, Hotels): sonderbauten_ni_b.js
//   - Burgberg-Seilbahn mit fahrenden Kabinen (Lage aus Date.now(), alle Mitspieler sehen dasselbe): burgbergbahn.js
//   - Baumwipfelpfad: Turm, Steg auf Stahlstützen, begehbar: baumwipfelpfad.js
// Einhängen in src/welt_amt.js (Stand 31.12.2026):
//   import { HarzburgBauten } from './harzburg_bauten.js';
//   Welt.lade():            this.sonderB = new HarzburgBauten(this); await this.sonderB.lade();        (nach this.sonder2)
//   Welt.update():          this.sonderB?.update();                                                    (nach this.sonder2?.update())
//   bauAblauf() case 0:     this.sonderB?.bereinige(t, d);                                             (nach this.sonder2?.bereinige)
//   bauAblauf() Teile:      () => this.sonderB?.baueSchritte(t),                                       (nach sonder2.baueSchritte)
import { SonderbautenNiB } from './sonderbauten_ni_b.js';
import { Burgbergbahn } from './burgbergbahn.js';
import { Baumwipfelpfad } from './baumwipfelpfad.js';

export class HarzburgBauten {
	constructor(welt) {
		this.welt = welt; this.teile = [];
		this.sonder = new SonderbautenNiB(welt);
	}
	async lade() {
		await this.sonder.lade();
		const sb = this.sonder.daten?.seilbahn;
		const bp = this.sonder.daten?.baumwipfelpfad;
		if (bp) { try { this.pfad = new Baumwipfelpfad(this.welt, bp); this.teile.push(this.pfad); } catch (e) { console.warn('Baumwipfelpfad', e); } }
		if (sb) { try { this.bahn = new Burgbergbahn(this.welt, sb); this.teile.push(this.bahn); } catch (e) { console.warn('Burgbergbahn', e); } }
	}
	update() { this.sonder.update(); for (const t of this.teile) t.update?.(); }
	bereinige(t, d) { this.sonder.bereinige(t, d); }
	*baueSchritte(t) { yield* this.sonder.baueSchritte(t); }
}
