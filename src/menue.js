// Start-Menü: Name eingeben, Charakter auswählen, Vorschau der Figur.
import * as THREE from 'three';
import { OPTIONEN, STANDARD_LOOK, pruefeLook, baueFigur } from './figur.js';

const SPEICHER = 'osterwieck-spiel-profil';

export function starteMenue({ beiEroeffnen, beiBeitreten }) {
	const el = id => document.getElementById(id);
	let profil = { name: '', look: { ...STANDARD_LOOK } };
	try { // letzte Auswahl merken (nur in diesem Browser)
		const alt = JSON.parse(localStorage.getItem(SPEICHER) || 'null');
		if (alt) profil = { name: String(alt.name || '').slice(0, 16), look: pruefeLook(alt.look) };
	} catch { /* ohne Speicher geht es auch */ }
	el('name').value = profil.name;

	// Kleine 3D-Vorschau der Figur
	const canvas = el('vorschau');
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
	renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
	renderer.setSize(300, 440, false);
	const scene = new THREE.Scene();
	scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2.0));
	const sonne = new THREE.DirectionalLight(0xffffff, 1.8); sonne.position.set(1.5, 3, 2.5); scene.add(sonne);
	const camera = new THREE.PerspectiveCamera(30, 300 / 440, 0.1, 20);
	camera.position.set(0, 1.05, 4.4); camera.lookAt(0, 0.93, 0);
	let figur = null, dreh = 0.5;
	function neueFigur() {
		if (figur) scene.remove(figur.gruppe);
		figur = baueFigur(profil.look); scene.add(figur.gruppe);
	}
	neueFigur();
	let laeuft = true, zuletzt = performance.now();
	(function bild(jetzt) {
		if (!laeuft) return;
		requestAnimationFrame(bild);
		const dt = Math.min(0.05, (jetzt - zuletzt) / 1000 || 0); zuletzt = jetzt;
		dreh += dt * 0.6; figur.gruppe.rotation.y = dreh; figur.bewege(dt, 0);
		renderer.render(scene, camera);
	})(zuletzt);

	// Auswahlknöpfe aus der erlaubten Liste bauen
	for (const feld of document.querySelectorAll('.wahl')) {
		const key = feld.dataset.key;
		for (const [wert, text] of OPTIONEN[key]) {
			const b = document.createElement('button');
			b.type = 'button'; b.textContent = text; b.dataset.wert = wert;
			b.classList.toggle('an', profil.look[key] === wert);
			b.addEventListener('click', () => {
				profil.look[key] = wert;
				for (const g of feld.children) g.classList.toggle('an', g === b);
				neueFigur();
			});
			feld.appendChild(b);
		}
	}

	const hinweis = text => { el('menueHinweis').textContent = text || ''; };
	function lies() {
		profil.name = el('name').value.trim().slice(0, 16) || 'Spieler';
		try { localStorage.setItem(SPEICHER, JSON.stringify(profil)); } catch { /* egal */ }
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
		laeuft = false; renderer.dispose();
		el('menue').hidden = true; el('menue').style.display = 'none';
	}
	return { hinweis };
}
