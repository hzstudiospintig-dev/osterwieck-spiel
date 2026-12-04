// Start-Menü: Name eingeben, Charakter in Reitern zusammenstellen, drehbare Vorschau der Figur.
import * as THREE from 'three';
import { OPTIONEN, STANDARD_LOOK, pruefeLook, baueFigur } from './figur.js';
import { MENUE, zufallsLook } from './figur_optionen.js';

const SPEICHER = 'osterwieck-spiel-profil';

export function starteMenue({ beiEroeffnen, beiBeitreten }) {
	const el = id => document.getElementById(id);
	const neu = (art, klasse, text) => { const e = document.createElement(art); if (klasse) e.className = klasse; if (text) e.textContent = text; return e; };
	// Eigene Styles der Charakter-Auswahl nachladen
	const stil = neu('link'); stil.rel = 'stylesheet'; stil.href = 'stil_menue.css'; document.head.appendChild(stil);

	let profil = { name: '', look: { ...STANDARD_LOOK } };
	try { // letzte Auswahl merken (nur in diesem Browser); alte Profile ohne die neuen Felder bekommen die Voreinstellung
		const alt = JSON.parse(localStorage.getItem(SPEICHER) || 'null');
		if (alt) profil = { name: String(alt.name || '').slice(0, 16), look: pruefeLook(alt.look) };
	} catch { /* ohne Speicher geht es auch */ }
	el('name').value = profil.name;
	const speichere = () => { try { localStorage.setItem(SPEICHER, JSON.stringify(profil)); } catch { /* egal */ } };

	// Kleine 3D-Vorschau der Figur
	const canvas = el('vorschau');
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
	renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
	renderer.setSize(300, 440, false);
	const scene = new THREE.Scene();
	scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2.0));
	const sonne = new THREE.DirectionalLight(0xffffff, 1.8); sonne.position.set(1.5, 3, 2.5); scene.add(sonne);
	const camera = new THREE.PerspectiveCamera(30, 300 / 440, 0.1, 20);
	camera.position.set(0, 1.1, 4.7); camera.lookAt(0, 1.0, 0);
	let figur = null, dreh = 0.5, selbstDrehen = true;
	function raeume(objekt) { // Speicher der alten Figur freigeben (Muster-Bilder bleiben, die werden geteilt)
		objekt.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
	}
	function neueFigur() {
		if (figur) { scene.remove(figur.gruppe); raeume(figur.gruppe); }
		figur = baueFigur(profil.look); scene.add(figur.gruppe);
	}
	neueFigur();
	let laeuft = true, zuletzt = performance.now();
	(function bild(jetzt) {
		if (!laeuft) return;
		requestAnimationFrame(bild);
		const dt = Math.min(0.05, (jetzt - zuletzt) / 1000 || 0); zuletzt = jetzt;
		if (selbstDrehen) dreh += dt * 0.6;
		figur.gruppe.rotation.y = dreh; figur.bewege(dt, 0);
		renderer.render(scene, camera);
	})(zuletzt);

	// Figur mit Finger oder Maus drehen (danach bleibt sie stehen, wie man sie hingedreht hat)
	let zieht = null;
	canvas.addEventListener('pointerdown', e => { zieht = { id: e.pointerId, x: e.clientX }; selbstDrehen = false; try { canvas.setPointerCapture(e.pointerId); } catch { /* egal */ } });
	canvas.addEventListener('pointermove', e => { if (!zieht || e.pointerId !== zieht.id) return; dreh += (e.clientX - zieht.x) * 0.014; zieht.x = e.clientX; });
	for (const art of ['pointerup', 'pointercancel']) canvas.addEventListener(art, () => { zieht = null; });

	// Reiter und Auswahlknöpfe aus der erlaubten Liste bauen. Die alten festen Felder aus index.html werden ersetzt.
	const felder = document.querySelector('#menue .felder');
	for (const alt of felder.querySelectorAll('.feld')) if (alt.querySelector('.wahl')) alt.hidden = true;
	const tabs = neu('div', 'mTabs'), seiten = neu('div', 'mSeiten');
	felder.append(tabs, seiten);
	const zeilen = []; // { def, feld, knoepfe }
	let offen = 0;
	MENUE.forEach((reiter, nr) => {
		const tab = neu('button', '', reiter.titel); tab.type = 'button';
		tab.addEventListener('click', () => { offen = nr; zeige(); });
		tabs.appendChild(tab);
		const seite = neu('div', 'mSeite'); seiten.appendChild(seite);
		let hatWitz = false;
		for (const def of reiter.felder) {
			const feld = neu('div', 'feld', def.titel), wahl = neu('div', 'wahl' + (def.farbe ? ' mFarben' : ''));
			for (const [wert, text, info] of OPTIONEN[def.key]) {
				const b = neu('button', info?.witz ? 'mWitz' : '', def.farbe ? '' : text); b.type = 'button'; b.dataset.wert = wert;
				if (def.farbe) { b.style.background = '#' + info.farbe.toString(16).padStart(6, '0'); b.title = text; b.setAttribute('aria-label', text); }
				if (info?.witz) hatWitz = true;
				b.addEventListener('click', () => { profil.look[def.key] = wert; uebernimm(); });
				wahl.appendChild(b);
			}
			feld.appendChild(wahl); seite.appendChild(feld);
			zeilen.push({ def, feld, wahl });
		}
		if (hatWitz) { const p = neu('p', 'mLegende'); p.append(neu('i'), 'gestrichelt = für alle, die verpeilt aussehen wollen'); seite.appendChild(p); }
	});
	// Zeigt den offenen Reiter und markiert die aktuelle Auswahl
	function zeige() {
		[...tabs.children].forEach((t, nr) => t.classList.toggle('an', nr === offen));
		[...seiten.children].forEach((s, nr) => { s.hidden = nr !== offen; });
		for (const z of zeilen) {
			z.feld.hidden = OPTIONEN[z.def.key].length < 2 || (z.def.nur ? !z.def.nur(profil.look) : false);
			for (const b of z.wahl.children) b.classList.toggle('an', b.dataset.wert === profil.look[z.def.key]);
		}
	}
	function uebernimm() { profil.look = pruefeLook(profil.look); zeige(); neueFigur(); speichere(); }
	zeige();

	// Knöpfe an der Vorschau: Zufall und „Verpeilt“ (Zufall mit den witzigen Sachen)
	const rahmen = canvas.parentElement;
	const knoepfe = neu('div', 'mKnoepfe');
	for (const [text, verpeilt] of [['Zufall', false], ['Verpeilt', true]]) {
		const b = neu('button', '', text); b.type = 'button';
		b.addEventListener('click', () => { profil.look = zufallsLook(verpeilt); uebernimm(); });
		knoepfe.appendChild(b);
	}
	rahmen.append(neu('div', 'mDrehTipp', 'Ziehen = drehen'), knoepfe);

	const hinweis = text => { el('menueHinweis').textContent = text || ''; };
	function lies() {
		profil.name = el('name').value.trim().slice(0, 16) || 'Spieler';
		speichere();
		return { name: profil.name, look: pruefeLook(profil.look) };
	}
	const sperre = an => { el('eroeffnen').disabled = an; el('beitreten').disabled = an; };

	// Einladungslink (?raum=CODE) füllt den Code vor
	const raum = new URLSearchParams(location.search).get('raum');
	if (raum) { el('code').value = raum.toUpperCase().slice(0, 5); hinweis('Du wurdest eingeladen. Charakter wählen und auf „Beitreten“ klicken.'); }

	el('eroeffnen').addEventListener('click', async () => {
		sperre(true); hinweis('Spiel wird eröffnet …');
		try { await beiEroeffnen(lies()); schliesse(); } catch (e) { hinweis(e.message || String(e)); sperre(false); }
	});
	el('beitreten').addEventListener('click', async () => {
		const code = el('code').value.trim().toUpperCase();
		if (code.length !== 5) { hinweis('Bitte den 5-stelligen Code eingeben.'); return; }
		sperre(true); hinweis('Verbinde …');
		try { await beiBeitreten(lies(), code); schliesse(); } catch (e) { hinweis(e.message || String(e)); sperre(false); }
	});

	function schliesse() {
		laeuft = false; raeume(figur.gruppe); renderer.dispose();
		el('menue').hidden = true; el('menue').style.display = 'none';
	}
	return { hinweis };
}
