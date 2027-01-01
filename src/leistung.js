// Voreinstellung der Bildqualität (29.12.2026, Wunsch: auf dem starken PC maximal, auf iPad oder Laptop gut spielbar „mit reduzierter Grafik oder Voreinstellung“).
// 1. miss(renderer): kurze Messung der Grafikkarte beim Öffnen der Seite (rund 0,2 s, danach 30 Tage gemerkt): eine kleine Probeszene (viele Bildpunkte und viele Dreiecke) wird
//    mehrfach gezeichnet und ausgelesen. Ergebnis = Zeit im Verhältnis zur eingebauten Grafik des Mess-PCs (1 = genauso schnell, 0.5 = doppelt so schnell).
// 2. waehle(): höchste Stufe, deren geschätzte Bildzeit für das Gerät (samt Bildschirmgröße) flüssig bleibt.
// 3. Absturzschutz: Beendet der Browser die Seite mitten im Spiel (Safari lädt bei vollem Speicher einfach neu) oder verliert er die Grafik, startet das Spiel eine Stufe tiefer.
import * as THREE from 'three';

const SPEICHER = 'osterwieck-spiel-leistung', LAUF = 'osterwieck-spiel-lauf', STAND = 1, TAG = 864e5;
const lies = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const merke = (k, w) => { try { if (w === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(w)); } catch { /* ohne Speicher wird eben jedes Mal gemessen */ } };

// Bezugswerte: Zeit der Probeszene auf der eingebauten Grafik (Radeon, 2 Recheneinheiten, Mess-PC 29.12.2026), Millisekunden je Durchgang
const BEZUG = { flaeche: 7.55, form: 0.4 };
// Bildzeit je Stufe auf derselben Grafik, in Millisekunden: fest (Dreiecke, Schatten) + je Million Bildpunkte. minimal bis mittel gemessen mit werkzeug/messe_last.py (ipad schwach), hoch und ultra aus den Werten der RX 7900 XTX umgerechnet.
const KOSTEN = { minimal: [7, 12], niedrig: [9, 14], mittel: [16, 20], hoch: [35, 30], ultra: [70, 62] };
const ZIEL = 15; // Millisekunden je Bild (60 Bilder/s mit etwas Luft)

function gpuName(gl) {
	try { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { return '?'; }
}
// Probeszene: Fläche = 12 halbdurchsichtige Schichten über das ganze Bild (halbdurchsichtig, weil Apple-Chips verdeckte Flächen sonst überspringen) · Form = 240 000 kleine Dreiecke
function probe(renderer) {
	const G = 768, ziel = new THREE.WebGLRenderTarget(G, G, { depthBuffer: true }), kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10); kam.position.z = 5;
	const d = new Uint8Array(64 * 64 * 4); for (let i = 0; i < d.length; i++) d[i] = 100 + (i * 73 % 97);
	const bild = new THREE.DataTexture(d, 64, 64); bild.wrapS = bild.wrapT = THREE.RepeatWrapping; bild.repeat.set(9, 9); bild.needsUpdate = true;
	const stoff = new THREE.MeshStandardMaterial({ map: bild, normalMap: bild, transparent: true, opacity: 0.3, depthTest: false, depthWrite: false });
	const einfach = new THREE.MeshLambertMaterial();
	const platte = new THREE.PlaneGeometry(2, 2), kugel = new THREE.SphereGeometry(0.02, 20, 13); // 480 Dreiecke
	const bau = f => { const s = new THREE.Scene(), l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(1, 1, 2); s.add(l, new THREE.HemisphereLight(0xffffff, 0x888888, 1)); f(s); return s; };
	const flaeche = bau(s => { const m = new THREE.InstancedMesh(platte, stoff, 12), M = new THREE.Matrix4(); for (let i = 0; i < 12; i++) m.setMatrixAt(i, M.makeTranslation(0, 0, i * 0.1)); m.frustumCulled = false; s.add(m); });
	const form = bau(s => { const m = new THREE.InstancedMesh(kugel, einfach, 500), M = new THREE.Matrix4(); for (let i = 0; i < 500; i++) m.setMatrixAt(i, M.makeTranslation((i % 25) / 12.5 - 0.96, Math.floor(i / 25) / 10 - 0.95, 0)); m.frustumCulled = false; s.add(m); });
	const alt = renderer.getRenderTarget(), S = renderer.shadowMap.autoUpdate, punkt = new Uint8Array(4); renderer.shadowMap.autoUpdate = false;
	const lauf = (szene, n) => { // n-mal zeichnen, dann einen Bildpunkt auslesen: erst dann ist die Grafikkarte wirklich fertig
		const t0 = performance.now(); renderer.setRenderTarget(ziel);
		for (let i = 0; i < n; i++) renderer.render(szene, kam);
		renderer.readRenderTargetPixels(ziel, 0, 0, 1, 1, punkt); return performance.now() - t0;
	};
	const zeit = szene => {
		lauf(szene, 1); lauf(szene, 2); let n = 2, t = lauf(szene, n); // erster Lauf übersetzt das Programm
		while (t < 14 && n < 256) { n *= 2; t = lauf(szene, n); } // schnelle Karten brauchen mehr Durchgänge, sonst misst man nur den Aufruf
		return Math.min(t, lauf(szene, n), n > 64 ? 1e9 : lauf(szene, n)) / n;
	};
	try { return { flaeche: zeit(flaeche), form: zeit(form) }; }
	finally { renderer.setRenderTarget(alt); renderer.shadowMap.autoUpdate = S; ziel.dispose(); bild.dispose(); stoff.dispose(); einfach.dispose(); platte.dispose(); kugel.dispose(); }
}
// Messung holen oder machen: { flaeche, form, gpu }
export function miss(renderer, neu = false) {
	const gpu = gpuName(renderer.getContext()), alt = lies(SPEICHER);
	if (!neu && alt && alt.stand === STAND && alt.gpu === gpu && Date.now() - alt.t < 30 * TAG) return alt;
	try { const p = probe(renderer), e = { stand: STAND, gpu, t: Date.now(), ...p }; merke(SPEICHER, e); return e; } catch (f) { console.warn('Leistungsmessung:', f); return null; }
}
// Geschätzte Bildzeit einer Stufe auf diesem Gerät · pixel = Bildpunkte, die das Spiel auf dieser Stufe zeichnet
export const schaetze = (m, name, pixel) => KOSTEN[name][0] * (0.4 * m.form / BEZUG.form + 0.6 * m.flaeche / BEZUG.flaeche) + KOSTEN[name][1] * pixel / 1e6 * m.flaeche / BEZUG.flaeche;
// Höchste flüssige Stufe zwischen 0 und hoechste. pixel(i) = Bildpunkte auf Stufe i
export function waehle(m, stufen, pixel, hoechste) {
	for (let i = hoechste; i > 0; i--) if (schaetze(m, stufen[i].name, pixel(i)) <= ZIEL) return i;
	return 0;
}

// ---------- Absturzschutz ----------
// Während des Spiels steht im Browser ein Merker „läuft“. Beim normalen Verlassen oder im Hintergrund wird er gelöscht. Steht er beim nächsten Öffnen noch da, ist die Seite abgestürzt.
export const schutz = {
	name: '', an: false,
	// Beim Öffnen: null oder { stufe } = Name der Stufe, auf der die Seite abgestürzt ist (gilt drei Tage, danach darf das Gerät es wieder versuchen).
	// Am PC zählt nur die verlorene Grafik, nicht ein abgewürgter Browser
	absturz(handy) {
		const l = lies(LAUF); if (!l) return null;
		if (l.laeuft && handy) { const e = { stufe: l.stufe, t: Date.now() }; merke(LAUF, { ab: e }); return e; }
		if (l.ab && Date.now() - l.ab.t < 3 * TAG) return l.ab;
		return null;
	},
	starte(name) { this.name = name; this.an = true; this.setze(); },
	setze() { if (this.an) { const l = lies(LAUF); merke(LAUF, { ...l, laeuft: !document.hidden, stufe: this.name }); } },
	ende() { if (this.an) { const l = lies(LAUF); merke(LAUF, l?.ab || l?.aus ? { ab: l.ab, aus: l.aus } : null); } },
	stufe(name) { this.name = name; this.setze(); },
	vergiss() { merke(LAUF, null); }, // Spieler wählt die Stufe selbst: dann gilt seine Wahl
	// Grafik verloren: Speicher voll oder der Grafiktreiber hat kurz ausgesetzt (am PC mit AMD-Treiber gemessen, 31.12.2026). Am PC bleibt die Stufe beim ersten Mal, erst ein
	// zweiter Aussetzer binnen 30 Minuten senkt sie. Handy und iPad: sofort eine Stufe tiefer (dort ist es immer der Speicher). Antwort: true = es geht eine Stufe tiefer weiter
	verloren(handy) {
		const jetzt = Date.now(), l = lies(LAUF), aus = [...(l?.aus || []), jetzt].filter(t => jetzt - t < 30 * 60000), tiefer = handy || aus.length > 1;
		merke(LAUF, tiefer ? { ab: { stufe: this.name, t: jetzt } } : { ab: l?.ab, aus }); this.an = false; return tiefer;
	},
};
addEventListener('pagehide', () => schutz.ende());
document.addEventListener('visibilitychange', () => { if (document.hidden) schutz.ende(); else schutz.setze(); });
