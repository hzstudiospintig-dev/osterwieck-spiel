// Mehrspieler: Die Browser verbinden sich direkt miteinander (WebRTC über die freie Bibliothek PeerJS).
// Einer eröffnet das Spiel (Gastgeber), die anderen treten mit dem Code bei. Der Gastgeber
// sammelt alle Positionen und verteilt sie an alle. Es läuft kein eigener Server.
const PRAEFIX = 'osterwieck-spiel-';
export const MAX_SPIELER = 6;

async function ladePeer() {
	const mod = await import('https://esm.sh/peerjs@1.5.5');
	return mod.Peer || mod.default?.Peer || mod.default;
}

export function neuerCode() {
	const zeichen = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // ohne leicht verwechselbare Zeichen
	return Array.from({ length: 5 }, () => zeichen[Math.floor(Math.random() * zeichen.length)]).join('');
}

// Testweg ohne Internet: Mit ?lokal=1 in der Adresse reden zwei Fenster DESSELBEN Browsers
// direkt miteinander (BroadcastChannel). Nur zum Prüfen der Spiellogik auf einem PC.
const LOKAL = new URLSearchParams(location.search).has('lokal');

export class Netz {
	constructor() {
		this.peer = null; this.istGastgeber = false; this.code = '';
		this.leitungen = new Map();   // Gastgeber: Kennung → Verbindung
		this.zumGastgeber = null;     // Mitspieler: Verbindung zum Gastgeber
		this.meineId = 'gastgeber';
		this.beiNachricht = () => {}; this.beiAustritt = () => {}; this.beiTrennung = () => {};
	}

	// Gastgeber: Spiel unter einem Code eröffnen.
	async eroeffne(code) {
		this.istGastgeber = true; this.code = code; this.meineId = 'gastgeber';
		if (LOKAL) return this.lokalStart(code);
		const Peer = await ladePeer();
		await new Promise((ok, fehler) => {
			const peer = new Peer(PRAEFIX + code.toLowerCase());
			this.peer = peer;
			const zeit = setTimeout(() => fehler(new Error('Zeitüberschreitung')), 12000);
			peer.on('open', () => { clearTimeout(zeit); ok(); });
			peer.on('error', e => { clearTimeout(zeit); fehler(e); });
			peer.on('connection', leitung => {
				const id = leitung.peer;
				leitung.on('open', () => { this.leitungen.set(id, leitung); });
				leitung.on('data', daten => this.beiNachricht(id, daten));
				leitung.on('close', () => { if (this.leitungen.delete(id)) this.beiAustritt(id); });
				leitung.on('error', () => { if (this.leitungen.delete(id)) this.beiAustritt(id); });
			});
		});
	}

	// Mitspieler: einem Spiel mit Code beitreten.
	async tritt(code) {
		this.istGastgeber = false; this.code = code;
		// Wiederverbinden: alte Verbindung sauber schließen, damit sie keine Meldungen mehr auslöst
		const altPeer = this.peer; this.zumGastgeber = null;
		try { altPeer?.destroy?.(); } catch { /* egal */ }
		if (LOKAL) { this.meineId = 'lokal-' + Math.random().toString(36).slice(2, 8); return this.lokalStart(code); }
		const Peer = await ladePeer();
		await new Promise((ok, fehler) => {
			const peer = new Peer();
			this.peer = peer;
			// Ein falscher Code meldet sich sofort (peer-unavailable, unten). Läuft dagegen die Zeit ab,
			// gibt es das Spiel, aber die Direktverbindung zwischen den beiden Geräten kommt nicht durch.
			const zeit = setTimeout(() => fehler(new Error('Verbindung kam nicht zustande. Das Netz (Mobilfunk, Firmen-WLAN) lässt die Direktverbindung nicht durch. Im WLAN noch einmal versuchen.')), 15000);
			peer.on('error', e => {
				clearTimeout(zeit);
				fehler(new Error(e.type === 'peer-unavailable' ? 'Kein Spiel mit diesem Code gefunden.' : 'Verbindung fehlgeschlagen (' + (e.type || e.message) + ').'));
			});
			peer.on('open', id => {
				this.meineId = id;
				const leitung = peer.connect(PRAEFIX + code.toLowerCase(), { reliable: true, serialization: 'json' });
				this.zumGastgeber = leitung;
				leitung.on('open', () => { clearTimeout(zeit); ok(); });
				leitung.on('data', daten => this.beiNachricht('gastgeber', daten));
				leitung.on('close', () => { if (this.zumGastgeber === leitung) this.beiTrennung(); });
				leitung.on('error', () => { if (this.zumGastgeber === leitung) this.beiTrennung(); });
			});
		});
	}

	// Lokaler Testweg: jede Nachricht trägt Absender und Empfänger.
	lokalStart(code) {
		this.kanal?.close(); // Wiederverbinden im Testweg: alter Kanal zu
		const kanal = new BroadcastChannel(PRAEFIX + code.toLowerCase()); this.kanal = kanal;
		this.peer = { lokal: true };
		const leitung = an => ({ open: true, send: daten => kanal.postMessage({ von: this.meineId, an, daten }), close() { this.open = false; } });
		if (!this.istGastgeber) this.zumGastgeber = leitung('gastgeber');
		kanal.onmessage = ev => {
			const { von, an, daten } = ev.data || {};
			if (an !== this.meineId) return;
			if (this.istGastgeber) {
				if (daten === '_tschuess') { if (this.leitungen.delete(von)) this.beiAustritt(von); return; }
				if (!this.leitungen.has(von)) this.leitungen.set(von, leitung(von));
				this.beiNachricht(von, daten);
			} else this.beiNachricht('gastgeber', daten);
		};
		addEventListener('pagehide', () => { if (!this.istGastgeber) kanal.postMessage({ von: this.meineId, an: 'gastgeber', daten: '_tschuess' }); });
	}

	// Mitspieler → Gastgeber
	sende(daten) { if (this.zumGastgeber?.open) this.zumGastgeber.send(daten); }
	// Gastgeber → ein Mitspieler
	sendeAn(id, daten) { const l = this.leitungen.get(id); if (l?.open) l.send(daten); }
	// Gastgeber → alle
	rundruf(daten) { for (const l of this.leitungen.values()) if (l.open) l.send(daten); }
	trenne(id) { const l = this.leitungen.get(id); if (l) setTimeout(() => l.close(), 300); }
	get aktiv() { return !!this.peer; }
}
