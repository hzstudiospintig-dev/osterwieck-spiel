// Fallstein: die Freunde auf „Wolke 7“ – sieben ganz verschiedene Leute (und ein Hund), die einfach zusammen chillen.
// Alle frei erfunden. Sie sitzen ums Feuer, spielen Gitarre, würfeln, liegen in der Hängematte, reden in kurzen Sprechblasen,
// lachen miteinander und reichen in der Runde einen Joint weiter (die Runde selbst steuert spiele.js).
// Figuren aus figur.js (wie die Spieler), Haltungen über figur.gelenke wie in talwiese/pose.js.
import * as THREE from 'three';
import { baueFigur } from '../figur.js';
import * as P from '../talwiese/pose.js';
import { ORTE } from './insel.js';
import { stoff, kiste, walze } from './werkzeug.js';

const V3 = THREE.Vector3, satz = (o, x, y = 0, z = 0) => { o.rotation.x = x; o.rotation.y = y; o.rotation.z = z; };
const [TX, TZ] = ORTE.tonne, [FX, FZ] = ORTE.feuer;
const zumFeuer = (x, z) => Math.atan2(FX - x, FZ - z);

// Wer, wie, wo. platz: x, z, Blickrichtung, Sitzhöhe · ab = ab welcher Menge (Bildstufe) die Figur dabei ist
const LEUTE = [
	{ id: 'tariq', name: 'Tariq', farbe: '#e0a030', ab: 0, platz: [ORTE.sofa[0][0], ORTE.sofa[0][1], 0, 0.44], tut: 'gitarre',
		look: { groesse: '185', statur: 'sportlich', haut: 'dunkel', frisur: 'dreads', haar: 'schwarz', bart: 'kinnbart', oberteil: 'hawaii', oberteilFarbe: 'tuerkis', hose: 'shorts', hosenFarbe: 'beige', schuhe: 'barfuss', hals: 'kette', handgelenk: 'armband', zubehoerFarbe: 'gelb' },
		spruch: ['Ich kann genau drei Akkorde. Aber die mit Gefühl.', 'Wünsch dir was – solange es mit A-Moll geht.', 'Hier oben klingt sogar meine Gitarre gestimmt.'] },
	{ id: 'kim', name: 'Kim', farbe: '#e85fa8', ab: 0, platz: [ORTE.sofa[2][0], ORTE.sofa[2][1], 0, 0.44], tut: 'runde',
		look: { groesse: '170', statur: 'schmal', haut: 'blass', frisur: 'bob', haar: 'pink', brille: 'rund', oberteil: 'hoodie', oberteilFarbe: 'lila', hose: 'baggy', hosenFarbe: 'schwarz', schuhe: 'hightop', schuhFarbe: 'weiss', kopfhoerer: 'hals', augenFarbe: 'gruen' },
		spruch: ['Ich hab die Lichterketten aufgehängt. Alle. Allein. Frag nicht.', 'Wenn du die Flasche drehst und sie zeigt auf mich: Ich sag nichts.', 'Bleib ruhig. Hier oben hat noch nie jemand auf die Uhr geguckt.'] },
	{ id: 'hotte', name: 'Opa Hotte', farbe: '#b8c0c8', ab: 0, platz: [-2.55, 2.4, Math.PI / 2, 0.47], tut: 'pfeife',
		look: { groesse: '175', statur: 'mollig', haut: 'hell', frisur: 'halbglatze', haar: 'weiss', bart: 'langbart', brille: 'brille', hut: 'schieber', hutFarbe: 'braun', oberteil: 'weste', oberteilFarbe: 'oliv', oberteilFarbe2: 'beige', hose: 'chino', hosenFarbe: 'braun', schuhe: 'halbschuh', schuhFarbe: 'braun' },
		spruch: ['Ich komm seit vierzig Jahren hier hoch. Die Leiter war früher kürzer.', 'Früher haben wir da unten Kartoffeln geklaut. Heute klau ich nur noch Zeit.', 'Setz dich, Junge. Der Brocken läuft nicht weg.'] },
	{ id: 'bernd', name: 'Bernd', farbe: '#7fb069', ab: 0, platz: [2.6, 2.4, -Math.PI / 2, 0.49], tut: 'runde',
		look: { groesse: '190', statur: 'kraeftig', haut: 'gebraeunt', frisur: 'kurz', haar: 'dunkelbraun', bart: 'vollbart', hut: 'beanie', hutFarbe: 'gruen', oberteil: 'hemd', oberteilFarbe: 'rot', hose: 'cargo', hosenFarbe: 'oliv', schuhe: 'boots', schuhFarbe: 'braun', handgelenk: 'uhr' },
		spruch: ['Mücke bellt nur, wenn jemand die Chips versteckt.', 'Ich bin eigentlich nur wegen der Aussicht hier. Und wegen der Chips.', 'Wirf mal einen Stein auf den hinteren Gong. Schafft keiner. Na gut, Kim schon.'] },
	{ id: 'wolke', name: 'Dr. Wolke', farbe: '#9fd8ff', ab: 0.2, platz: null, tut: 'liegen',
		look: { groesse: '180', statur: 'mollig', haut: 'sonnenbrand', frisur: 'glatze', bart: 'schnauzer', haar: 'kupfer', brille: 'sonnenbrille', oberteil: 'bademantel', oberteilFarbe: 'hellblau', hose: 'boxer', hosenFarbe: 'gelb', schuhe: 'sandalen' },
		spruch: ['Ich liege hier beruflich.', 'Die Insel schwebt, weil keiner nachfragt. Also frag nicht.', 'Pssst. Ich zähle Sterne. Bin bei vier.'] },
	{ id: 'mai', name: 'Mai', farbe: '#ff8a6a', ab: 0.4, platz: [TX - 0.72, TZ, Math.PI / 2, 0.44], tut: 'wuerfeln',
		look: { groesse: '170', statur: 'normal', haut: 'mittel', frisur: 'pferdeschwanz', haar: 'schwarz', oberteil: 'trainingsjacke', oberteilFarbe: 'rot', oberteilFarbe2: 'weiss', hose: 'jogging', hosenFarbe: 'anthrazit', schuhe: 'laufschuh', schuhFarbe: 'gelb', augenFarbe: 'dunkel' },
		spruch: ['Ich hab noch nie beim Würfeln verloren. Also heute.', 'Willst du Dart spielen? Die Scheibe hängt gerade. Glaub ich.', 'Lasse schuldet mir inzwischen ungefähr dreihundert Runden Abwasch.'] },
	{ id: 'lasse', name: 'Lasse', farbe: '#6ab0ff', ab: 0.4, platz: [TX + 0.72, TZ, -Math.PI / 2, 0.44], tut: 'wuerfeln',
		look: { groesse: '195', statur: 'schlaks', haut: 'hell', frisur: 'vokuhila', haar: 'blond', bart: 'stoppel', hut: 'caprueck', hutFarbe: 'orange', oberteil: 'trikot', oberteilFarbe: 'gelb', oberteilFarbe2: 'navy', hose: 'bermuda', hosenFarbe: 'jeans', schuhe: 'latschen', hals: 'silber' },
		spruch: ['Das sind gezinkte Würfel. Meine eigenen, aber trotzdem.', 'Ich bin zwei Meter groß und hab trotzdem Höhenangst. Läuft.', 'Nicht runtergucken. Also ich. Du kannst ruhig.'] },
];
// Gespräche: [wer, Text, 'lach' = danach lachen alle]
const SZENEN = [
	[['kim', 'Wer hat eigentlich die Insel hier hochgehängt?'], ['hotte', 'Die war schon da. Ich hab nur die Leiter drangestellt.'], ['bernd', 'Und ich die Chips.', 'lach']],
	[['tariq', 'Neues Lied. Heißt „Leiter ohne Ende“.'], ['kim', 'Hat das auch ein Ende?'], ['tariq', 'Nein.', 'lach']],
	[['bernd', 'Mücke hat heute einen Schmetterling verfolgt.'], ['kim', 'Und?'], ['bernd', 'Der Schmetterling hat gewonnen.', 'lach']],
	[['hotte', 'Da hinten, das Lichtermeer – das ist Osterwieck.'], ['kim', 'Und das große Dunkle dahinter?'], ['hotte', 'Der Harz. Und obendrauf der Brocken, der alte Angeber.']],
	[['kim', 'Tariq, spiel mal was Fröhliches.'], ['tariq', 'Das WAR fröhlich.'], ['hotte', 'Für A-Moll schon.', 'lach']],
	[['bernd', 'Wer hat die letzten Chips gegessen?'], ['hotte', 'Der Hund.'], ['bernd', 'Der Hund kann keine Tüte aufmachen.'], ['hotte', 'Dann war es ein sehr geschickter Hund.', 'lach']],
	[['kim', 'Ich könnte hier ewig sitzen.'], ['hotte', 'Mach ich seit vierzig Jahren.'], ['tariq', 'Sieht man dir gar nicht an.', 'lach']],
	[['tariq', 'Weiß eigentlich jemand, wie spät es ist?'], ['kim', 'Hier oben? Gemütlich nach halb.'], ['bernd', 'Passt.']],
	[['hotte', 'Der Rauchring-Rekord liegt bei sieben am Stück.'], ['kim', 'Von dir?'], ['hotte', 'Von meiner Pfeife. Ich hab nur festgehalten.', 'lach']],
	[['bernd', 'Unten im Dorf glaubt mir keiner, dass es das hier gibt.'], ['kim', 'Gut so.'], ['tariq', 'Nur für Freunde.']],
	[['mai', 'Sechser-Pasch!'], ['lasse', 'Das war eine Fünf und ein Krümel.'], ['mai', 'Krümel zählen.', 'lach']],
	[['lasse', 'Noch eine Runde?'], ['mai', 'Du hast schon wieder verloren.'], ['lasse', 'Eben. Noch eine Runde.']],
	[['wolke', 'Hat jemand meine Sonnenbrille gesehen?'], ['kim', 'Du hast sie auf.'], ['wolke', 'Ah. Deshalb ist es so dunkel.', 'lach']],
	[['wolke', 'Ich hab eine Theorie, warum die Insel schwebt.'], ['hotte', 'Jetzt bin ich gespannt.'], ['wolke', 'Sie hat einfach keine Lust runterzukommen.'], ['bernd', 'Kann ich verstehen.', 'lach']],
	[['kim', 'Sternschnuppe!'], ['bernd', 'Das war ein Glühwürmchen.'], ['kim', 'Ich wünsch mir trotzdem was.']],
	[['tariq', 'Wenn der Wind richtig steht, hört man unten die Kirchenglocken.'], ['hotte', 'Und wenn er falsch steht, hört man Lasse beim Würfeln fluchen.', 'lach']],
];

function baueGitarre() {
	const g = new THREE.Group(), decke = stoff(0xc98a3c, 0.5), dunkel = stoff(0x3a2a1c, 0.7);
	g.add(walze(0.19, 0.19, 0.09, decke, 0, 0, 0, 16).rotateX(Math.PI / 2), walze(0.145, 0.145, 0.09, decke, 0.22, 0, 0, 14).rotateX(Math.PI / 2), walze(0.05, 0.05, 0.092, dunkel, 0.08, 0, 0, 10).rotateX(Math.PI / 2));
	g.add(kiste(0.5, 0.045, 0.03, dunkel, 0.58, 0, 0.02), kiste(0.13, 0.065, 0.025, dunkel, 0.89, 0, 0.02));
	return g;
}
function baueHund() {
	const g = new THREE.Group(), fell = stoff(0x8a6a4a, 1), hell = stoff(0xd9c4a0, 1), nase = stoff(0x1a1614, 0.6);
	g.add(kiste(0.62, 0.26, 0.3, fell, 0, 0.15, 0), kiste(0.3, 0.1, 0.1, hell, 0.42, 0.05, 0.1), kiste(0.3, 0.1, 0.1, hell, 0.42, 0.05, -0.1), kiste(0.25, 0.09, 0.1, fell, -0.3, 0.05, 0.17));
	const kopf = new THREE.Group(); kopf.add(kiste(0.24, 0.2, 0.24, fell, 0, 0, 0), kiste(0.14, 0.1, 0.14, hell, 0.17, -0.04, 0), kiste(0.04, 0.04, 0.05, nase, 0.25, -0.01, 0), kiste(0.05, 0.14, 0.09, stoff(0x5d4530, 1), -0.03, 0.02, 0.14), kiste(0.05, 0.14, 0.09, stoff(0x5d4530, 1), -0.03, 0.02, -0.14));
	kopf.position.set(0.38, 0.2, 0); g.add(kopf);
	const schwanz = new THREE.Group(); schwanz.add(kiste(0.3, 0.05, 0.05, fell, -0.15, 0, 0)); schwanz.position.set(-0.3, 0.24, 0); schwanz.rotation.z = -0.5; g.add(schwanz);
	g.traverse(o => { if (o.isMesh) o.castShadow = true; });
	return { gruppe: g, kopf, schwanz };
}

export class Freunde {
	// F = Fallstein (für Weltkoordinaten), insel = Modell aus insel.js, menge = Dosis der Bildstufe (0.1 … 1.6)
	constructor(F, insel, menge) {
		this.F = F; this.insel = insel; const G = insel.gruppe, fein = menge >= 1;
		this.leute = LEUTE.filter(l => menge >= l.ab).map(l => {
			const figur = baueFigur(l.look, { fein }), n = { ...l, figur, rauch: 0, rauchZiel: 0, lach: 0, dreh: 0, drehZiel: 0, t0: Math.random() * 9 };
			figur.gruppe.traverse(o => { if (o.isMesh) o.castShadow = fein; });
			G.add(figur.gruppe);
			if (l.platz) {
				const [x, z, ri, hoch] = l.platz, k = figur.groesse / 1.8;
				figur.gruppe.position.set(x - Math.sin(ri) * 0.1, hoch - 0.835 * k, z - Math.cos(ri) * 0.1); figur.gruppe.rotation.y = ri;
			}
			return n;
		});
		this.nach = Object.fromEntries(this.leute.map(n => [n.id, n]));
		// Gitarre an Tariqs Oberkörper, Pfeife in Hottes Hand
		const t = this.nach.tariq; if (t) { this.gitarre = baueGitarre(); this.gitarre.position.set(-0.05, 0.3, 0.2); this.gitarre.rotation.set(0.15, 0, 0.42); t.figur.gelenke.ober.add(this.gitarre); }
		const h = this.nach.hotte; if (h) { const pf = new THREE.Group(), br = stoff(0x4a2f1c, 0.6); pf.add(walze(0.008, 0.008, 0.11, br, 0, 0, 0.045, 6).rotateX(Math.PI / 2), walze(0.02, 0.016, 0.04, br, 0, 0.012, 0.1, 8)); pf.position.set(0, -0.3, 0.03); P.rechteHand(h.figur).add(pf); this.pfeife = pf; }
		// Dr. Wolke liegt in der ersten Hängematte
		const w = this.nach.wolke; if (w) { const li = insel.matten[0].h; li.setzeBelastung?.(1); P.legeIn(w.figur, { x: li.liege.x, y: li.liege.y, z: li.liege.z, richtung: li.liege.richtung }, new V3()); this.belegt = 0; }
		// Mücke, der Hund, neben Bernd am Feuer
		this.hund = baueHund(); this.hund.gruppe.position.set(2.1, 0, 3.95); this.hund.gruppe.rotation.y = 2.3; G.add(this.hund.gruppe); this.wedel = 0;
		insel.sperren.push({ x: 2.1, z: 3.95, r: 0.3 });
		this.blasen = new Map(); this.szene = null; this.pause = 4; this.strum = 0;
	}

	// Kopf und rechte Hand einer Figur in Weltkoordinaten
	kopf(n, out = new V3()) { const f = n.figur; f.gruppe.updateWorldMatrix(true, false); f.augeLokal(out, 0.02, 0); return f.gruppe.localToWorld(out); }
	hand(n, out = new V3()) { const h = P.rechteHand(n.figur); h.updateWorldMatrix(true, false); return h.localToWorld(out.set(0, -0.3, 0.02)); }

	// ---------- Sprechblasen ----------
	sag(id, text, dauer = 3.4) {
		const n = typeof id === 'string' ? (id === 'hund' ? { id: 'hund', name: 'Mücke', farbe: '#c9a06a' } : this.nach[id]) : id; if (!n) return;
		let b = this.blasen.get(n.id);
		if (!b) {
			const c = document.createElement('canvas'); c.width = 512; c.height = 176;
			const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
			const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false })); s.renderOrder = 20; s.scale.set(1.7, 0.585, 1);
			this.insel.gruppe.add(s); b = { c, tex, s, t: 0 }; this.blasen.set(n.id, b);
		}
		const x = b.c.getContext('2d'); x.clearRect(0, 0, 512, 176);
		// Zeilen umbrechen (höchstens drei)
		x.font = '600 30px system-ui, sans-serif'; const zeilen = []; let zeile = '';
		for (const wort of text.split(' ')) { const probe = zeile ? zeile + ' ' + wort : wort; if (x.measureText(probe).width > 470 && zeile) { zeilen.push(zeile); zeile = wort; } else zeile = probe; }
		zeilen.push(zeile); const hoch = 50 + zeilen.length * 36, oben = 176 - hoch - 4;
		x.fillStyle = 'rgba(16,20,28,.86)'; x.beginPath(); x.roundRect(4, oben, 504, hoch, 18); x.fill(); x.strokeStyle = n.farbe; x.lineWidth = 3; x.stroke();
		x.fillStyle = n.farbe; x.font = '700 24px system-ui, sans-serif'; x.fillText(n.name, 20, oben + 30);
		x.fillStyle = '#f2f4f8'; x.font = '600 30px system-ui, sans-serif'; zeilen.slice(0, 3).forEach((z, i) => x.fillText(z, 20, oben + 66 + i * 36));
		b.tex.needsUpdate = true; b.t = dauer; b.s.visible = true;
	}
	lache(staerke = 1) { for (const n of this.leute) if (n.tut !== 'liegen' || staerke > 1) n.lach = 1.1 * staerke; this.F.klang?.lachen(); }
	// E bei einem Freund: ein Spruch
	angebot(p) { // p = Ort im Inselmaß
		let best = null;
		for (const n of this.leute) { const g = n.figur.gruppe.position, d = Math.hypot(p.x - g.x, p.z - g.z); if (d < 1.9 && (!best || d < best.abstand)) best = { abstand: d + 0.6, text: 'Mit ' + n.name + ' reden', tue: () => { this.sag(n, n.spruch[Math.floor(Math.random() * n.spruch.length)], 4.2); this.pause = Math.max(this.pause, 5); this.szene = null; } }; }
		const h = this.hund.gruppe.position, dh = Math.hypot(p.x - h.x, p.z - h.z);
		if (dh < 1.5 && (!best || dh < best.abstand)) best = { abstand: dh + 0.3, text: 'Mücke streicheln', tue: () => { this.wedel = 4; this.sag('hund', ['*wedelt wie verrückt*', '*legt den Kopf auf deinen Fuß*', 'Wuff.'][Math.floor(Math.random() * 3)], 2.6); this.F.klang?.wuff(); } };
		return best;
	}

	update(dt, t) {
		// Gespräche: alle paar Sekunden eine Szene, Zeile für Zeile
		if (this.szene) {
			const s = this.szene; s.t -= dt;
			if (s.t <= 0) {
				const z = s.zeilen[s.i++];
				if (!z) { this.szene = null; this.pause = 6 + Math.random() * 7; }
				else { this.sag(z[0], z[1]); s.t = 2.2 + z[1].length * 0.045; if (z[2] === 'lach') setTimeout(() => this.lache(), 900); for (const n of this.leute) if (n.platz && n.id !== z[0] && this.nach[z[0]]?.platz) n.drehZiel = THREE.MathUtils.clamp(Math.atan2(this.nach[z[0]].platz[0] - n.platz[0], this.nach[z[0]].platz[1] - n.platz[1]) - n.platz[2], -1.2, 1.2) * 0.5; }
			}
		} else if ((this.pause -= dt) <= 0) {
			const moeglich = SZENEN.filter(s => s !== this.letzte && s.every(z => this.nach[z[0]]));
			this.letzte = moeglich[Math.floor(Math.random() * moeglich.length)]; this.szene = { zeilen: this.letzte, i: 0, t: 0 };
		}
		// Haltung jeder Figur
		for (const n of this.leute) {
			const f = n.figur, G = f.gelenke, u = t + n.t0;
			n.rauch += (n.rauchZiel - n.rauch) * Math.min(1, dt * 5); n.lach = Math.max(0, n.lach - dt); n.dreh += (n.drehZiel - n.dreh) * Math.min(1, dt * 3);
			if (n.tut === 'liegen') { P.liegen(f, 0, 0, 0); continue; }
			f.sitzeAuf(1, 1);
			const lach = n.lach > 0 ? Math.sin(u * 19) * 0.05 * Math.min(1, n.lach * 2) : 0;
			satz(G.ober, -0.07 + Math.sin(u * 0.9) * 0.02 + lach - (n.lach > 0 ? 0.08 : 0), n.dreh);
			for (const a of G.arme) {
				const rechts = a.seite < 0;
				if (n.tut === 'gitarre') { // linke Hand am Hals, rechte schlägt die Saiten
					const sp = this.spielt ? Math.sin(u * 7.6) * 0.16 : 0;
					if (rechts) { satz(a.schulter, -0.5, 0, -0.1); satz(a.ellbogen, -1.45 + sp); } else { satz(a.schulter, -0.75, 0, 0.5); satz(a.ellbogen, -1.5); }
				} else if (n.tut === 'pfeife' && rechts) { const p = 0.55 + 0.45 * Math.max(n.rauch, Math.sin(u * 0.35) > 0.8 ? 1 : 0); satz(a.schulter, -0.75 * p, 0, 0.5 * p); satz(a.ellbogen, -2.2 * p); }
				else if (n.tut === 'wuerfeln' && rechts) { const w = Math.max(0, Math.sin(u * 0.7 + (n.id === 'mai' ? 0 : 2.2))) ** 6; satz(a.schulter, -0.7 - 0.5 * w, 0, 0.15); satz(a.ellbogen, -0.9 + 0.5 * w + Math.sin(u * 22) * 0.12 * w); }
				else if (rechts && n.rauch > 0.02) { satz(a.schulter, -0.5 - 0.3 * n.rauch, 0, 0.5 * n.rauch); satz(a.ellbogen, -0.7 - 1.55 * n.rauch); }
				if (n.lach > 0 && !rechts && n.tut !== 'gitarre') { satz(a.schulter, -0.5 - 0.25 * Math.abs(Math.sin(u * 9)), 0, 0); }
			}
		}
		// Würfel hüpfen, wenn gerade geworfen wird
		if (this.nach.mai) { const w = Math.max(0, Math.sin((t + this.nach.mai.t0) * 0.7)) ** 6, w2 = Math.max(0, Math.sin((t + this.nach.lasse.t0) * 0.7 + 2.2)) ** 6, h = Math.max(w, w2); this.insel.wuerfel.forEach((o, i) => { o.position.y = 0.81 + Math.abs(Math.sin(t * 14 + i)) * 0.07 * h; if (h > 0.3) o.rotation.set(t * 9 + i, t * 7, 0); }); }
		// Hund: atmen, Schwanz wedeln, ab und zu den Kopf heben
		this.wedel = Math.max(0, this.wedel - dt);
		this.hund.schwanz.rotation.y = Math.sin(t * (this.wedel > 0 ? 16 : 3.5)) * (this.wedel > 0 ? 0.7 : 0.25);
		this.hund.kopf.position.y = 0.2 + (this.wedel > 0 ? 0.08 : Math.max(0, Math.sin(t * 0.23)) ** 8 * 0.07);
		this.hund.gruppe.scale.y = 1 + Math.sin(t * 1.6) * 0.02;
		// Sprechblasen über den Köpfen
		for (const [id, b] of this.blasen) {
			if (b.t <= 0) continue;
			b.t -= dt; if (b.t <= 0) { b.s.visible = false; continue; }
			const p = id === 'hund' ? this.hund.gruppe.getWorldPosition(new V3()).setY(this.hund.gruppe.getWorldPosition(new V3()).y + 0.5) : this.kopf(this.nach[id]);
			this.insel.gruppe.worldToLocal(p); b.s.position.set(p.x, p.y + 0.55, p.z); b.s.material.opacity = Math.min(1, b.t * 3);
		}
	}
}
