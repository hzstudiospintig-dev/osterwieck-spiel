// Einzelteile der Spielfigur: Stoffmuster, Frisuren, Bart, Brille, Kopfbedeckung, Schuhe, Kostüme.
// Alles aus einfachen Formen, passend zur Grundfigur in figur.js. Kopf-Teile sitzen im Kopf-Mittelpunkt
// (Schädel-Radius 0,108 m, Gesicht zeigt nach +Z).
import * as THREE from 'three';

export function mat(farbe, rau = 0.85) { return new THREE.MeshStandardMaterial({ color: farbe, roughness: rau, metalness: 0 }); }
export function kapsel(radius, laenge, material) { return new THREE.Mesh(new THREE.CapsuleGeometry(radius, laenge, 4, 12), material); }
const kugel = (r, material, b = 10, h = 8) => new THREE.Mesh(new THREE.SphereGeometry(r, b, h), material);
const kiste = (x, y, z, material) => new THREE.Mesh(new THREE.BoxGeometry(x, y, z), material);
const rohr = (rOben, rUnten, hoch, material, seiten = 12, offen = false) => new THREE.Mesh(new THREE.CylinderGeometry(rOben, rUnten, hoch, seiten, 1, offen), material);
const setz = (m, x, y, z) => { m.position.set(x, y, z); return m; };

// Farbe heller (f > 1) oder dunkler (f < 1) machen
export function toene(farbe, f) {
	const c = new THREE.Color(farbe);
	if (f <= 1) c.multiplyScalar(f); else c.lerp(new THREE.Color(0xffffff), f - 1);
	return c.getHex();
}
export function mische(a, b, anteil) { return new THREE.Color(a).lerp(new THREE.Color(b), anteil).getHex(); }
const css = farbe => '#' + new THREE.Color(farbe).getHexString();

// ---------- Stoffmuster (kleine gemalte Bilder, je Art und Farbe nur einmal erzeugt) ----------
// Das Bild liegt einmal rund um den Rumpf: linker und rechter Bildrand = vorn Mitte, Bildmitte = Rücken.
// Höhe: v = 0 unten, 1 oben; der gerade Teil des Rumpfs liegt bei v 0,33 … 0,67 (Schulter ≈ 0,78).
const musterLager = new Map();
const G = 256;
const vy = v => (1 - v) * G; // v → Bildzeile

function male(art, farbe, haut, schlicht) {
	const c = document.createElement('canvas'); c.width = c.height = G;
	const x = c.getContext('2d');
	x.fillStyle = css(farbe); x.fillRect(0, 0, G, G);
	const band = (v0, v1, stil) => { x.fillStyle = stil; x.fillRect(0, vy(v1), G, vy(v0) - vy(v1)); };
	const leiste = (breite, stil) => { if (schlicht) return; x.fillStyle = stil; x.fillRect(0, 0, breite, G); x.fillRect(G - breite, 0, breite, G); }; // vorn Mitte
	const dunkel = css(toene(farbe, 0.6)), hell = css(toene(farbe, 1.35));
	if (art === 'jacke') {
		band(0, 0.3, dunkel);
		leiste(3, '#b9bcc2'); // Reißverschluss
		x.strokeStyle = dunkel; x.lineWidth = 3; // schräge Taschen
		for (const s of [1, -1]) { x.beginPath(); x.moveTo(G / 2 + s * (G / 2 - 22), vy(0.5)); x.lineTo(G / 2 + s * (G / 2 - 34), vy(0.36)); x.stroke(); }
	} else if (art === 'trikot') {
		const zweit = new THREE.Color(farbe).getHSL({}).l > 0.75 ? '#1d1e22' : '#f4f4f1';
		x.fillStyle = zweit;
		for (let i = 0; i < 8; i++) x.fillRect(i * 32 + 8, 0, 16, G); // Längsstreifen
		x.fillStyle = css(farbe); x.fillRect(G / 2 - 34, vy(0.72), 68, vy(0.5) - vy(0.72)); // Feld für die Rückennummer
		x.fillStyle = zweit; x.font = '700 50px system-ui, "Segoe UI", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
		x.fillText('10', G / 2, vy(0.61) + 2);
	} else if (art === 'hemd') {
		for (let i = 0; i < 8; i++) {
			x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(i * 32 + 10, 0, 12, G); x.fillRect(0, i * 32 + 10, G, 12);
			x.fillStyle = 'rgba(255,255,255,0.3)'; x.fillRect(i * 32 + 28, 0, 2, G); x.fillRect(0, i * 32 + 28, G, 2);
		}
		leiste(5, hell);
		x.fillStyle = '#2a2c33'; for (let i = 0; i < 9; i++) { x.fillRect(0, i * 22 + 40, 3, 4); x.fillRect(G - 3, i * 22 + 40, 3, 4); }
	} else if (art === 'bademantel') {
		x.fillStyle = 'rgba(255,255,255,0.10)'; for (let i = 0; i < 500; i++) x.fillRect((i * 97) % G, (i * 57) % G, 2, 2); // Frottee
		for (const s of schlicht ? [] : [1, -1]) { // offener Ausschnitt mit Schalkragen
			const kante = u => (s > 0 ? u * G : G - u * G);
			x.fillStyle = css(haut); x.beginPath(); x.moveTo(kante(0), vy(0.9)); x.lineTo(kante(0.075), vy(0.9)); x.lineTo(kante(0), vy(0.47)); x.fill();
			x.strokeStyle = hell; x.lineWidth = 9; x.beginPath(); x.moveTo(kante(0.085), vy(0.92)); x.lineTo(kante(0.004), vy(0.45)); x.stroke();
		}
		if (!schlicht) band(0.395, 0.445, dunkel); // Gürtel
	} else if (art === 'warnweste') {
		const silber = '#d9dde0';
		band(0.345, 0.39, silber); band(0.46, 0.505, silber);
		x.fillStyle = silber; for (const u of [0.1, 0.4, 0.6, 0.9]) x.fillRect(u * G - 6, 0, 12, vy(0.505));
		leiste(2, '#5d6a10');
	} else if (art === 'hawaii') {
		let saat = 7; const zufall = () => (saat = (saat * 16807) % 2147483647) / 2147483647;
		for (let i = 0; i < 26; i++) {
			const mx = zufall() * G, my = zufall() * G, r = 9 + zufall() * 6, ton = ['#ffffff', '#ffd94a', '#ff7fb0', '#fff3c4'][i % 4];
			for (const dx of [-G, 0, G]) { // am Bildrand umlaufend
				x.fillStyle = '#2f9a55'; x.beginPath(); x.ellipse(mx + dx + r, my + r, r * 1.1, r * 0.4, 0.7, 0, 7); x.fill();
				x.fillStyle = ton;
				for (let b = 0; b < 5; b++) { const w = b * 1.2566 + i; x.beginPath(); x.ellipse(mx + dx + Math.cos(w) * r * 0.55, my + Math.sin(w) * r * 0.55, r * 0.5, r * 0.3, w, 0, 7); x.fill(); }
				x.fillStyle = '#e0502a'; x.beginPath(); x.arc(mx + dx, my, r * 0.22, 0, 7); x.fill();
			}
		}
		leiste(3, hell);
	} else if (art === 'unterhemd') {
		x.fillStyle = 'rgba(0,0,0,0.09)'; for (let i = 0; i < G; i += 6) x.fillRect(i, 0, 2, G); // Feinripp
		if (!schlicht) { // tiefer Ausschnitt vorn und hinten, oben nur die Träger über den Schultern
			x.fillStyle = css(haut);
			x.fillRect(0, 0, 0.1 * G, vy(0.72)); x.fillRect(0.9 * G, 0, 0.1 * G, vy(0.72)); x.fillRect(0.4 * G, 0, 0.2 * G, vy(0.77));
			x.fillRect(0, 0, G, vy(0.86));
			x.fillStyle = css(farbe); for (const u of [0.25, 0.75]) x.fillRect((u - 0.06) * G, 0, 0.12 * G, vy(0.8));
		}
	} else if (art === 'punkte') { // Boxershorts
		x.fillStyle = new THREE.Color(farbe).getHSL({}).l > 0.75 ? '#d2343f' : '#ffffff';
		for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { x.beginPath(); x.arc(i * 43 + (j % 2 ? 32 : 11), j * 43 + 20, 8, 0, 7); x.fill(); }
	}
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
	return t;
}

// Material mit Muster. haut nur für Muster, die Haut zeigen (Bademantel, Unterhemd).
// schlicht = nur das Flächenmuster, ohne Knopfleiste und Ausschnitt (für Ärmel und Bauch).
export function musterMat(art, farbe, haut = 0, schlicht = false, rau = 0.95) {
	const name = art + '|' + farbe + '|' + (art === 'bademantel' || art === 'unterhemd' ? haut : 0) + (schlicht ? '|s' : '');
	if (!musterLager.has(name)) musterLager.set(name, male(art, farbe, haut, schlicht));
	return new THREE.MeshStandardMaterial({ map: musterLager.get(name), roughness: rau, metalness: 0 });
}

// ---------- Frisur ----------
// sx = Kopfbreite (Faktor), deckt = eine Kopfbedeckung sitzt darüber (dann bleibt nur, was unten herausschaut)
// Rückgabe: hohes Teil (Iro-Kamm) oder nichts.
export function baueFrisur(kopf, art, haar, stoppel, sx, deckt) {
	const kappe = (r, anteil, neig, material = haar) => {
		const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI * anteil), material);
		m.scale.set(sx * 1.01, 1.15, 1.03); m.rotation.x = neig; m.position.y = 0.012; kopf.add(m); return m;
	};
	const pony = () => {
		const p = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 8, 0, Math.PI, 0, Math.PI * 0.32), haar);
		p.rotation.set(0.95, -Math.PI / 2, 0); p.scale.set(1, 0.9, 1.02); p.position.set(0, 0.035, 0.02); kopf.add(p);
	};
	const nacken = (r, lang, y, breit) => { // Haare, die hinten herunterhängen
		const n = kapsel(r, lang, haar); n.scale.set(breit * sx, 1, 0.5); n.position.set(0, y, -0.072); kopf.add(n);
	};
	if (art === 'glatze') return null;
	if (deckt) { // unter Cap, Mütze, Bucket Hat: kurzer Ansatz, lange Haare schauen hinten heraus
		kappe(0.1105, 0.5, -0.32, art === 'undercut' || art === 'iro' ? stoppel : haar);
		if (art === 'lang') nacken(0.095, 0.16, -0.1, 1.12);
		if (art === 'vokuhila') nacken(0.07, 0.14, -0.11, 1.1);
		return null;
	}
	if (art === 'kurz') kappe(0.1108, 0.5, -0.3);
	else if (art === 'lang') {
		kappe(0.117, 0.52, -0.32); pony(); nacken(0.095, 0.16, -0.1, 1.12);
		for (const s of [1, -1]) { const str = kapsel(0.03, 0.13, haar); str.scale.set(0.6, 1, 1.3); str.position.set(s * 0.101 * sx, -0.06, -0.012); kopf.add(str); }
	} else if (art === 'locken') {
		kappe(0.113, 0.5, -0.32);
		const geo = new THREE.SphereGeometry(0.04, 7, 5);
		const ringe = [[0.02, 1], [0.55, 6], [1.05, 9], [1.5, 10]];
		for (const [t, n] of ringe) for (let i = 0; i < n; i++) {
			const a = (i / n) * Math.PI * 2 + t * 2, z = Math.sin(t) * Math.sin(a);
			if (t > 1.2 && z > 0.05) continue; // Gesicht frei lassen
			if (t > 0.9 && z > 0.75) continue;
			const l = new THREE.Mesh(geo, haar); const gr = 0.85 + ((i * 7 + n) % 5) * 0.07; l.scale.setScalar(gr);
			l.position.set(Math.sin(t) * Math.cos(a) * 0.105 * sx, 0.012 + Math.cos(t) * 0.125, z * 0.105 - 0.008); kopf.add(l);
		}
	} else if (art === 'undercut') {
		kappe(0.1105, 0.55, -0.3, stoppel);
		const oben = kugel(0.1, haar, 14, 10); oben.scale.set(0.74 * sx, 0.42, 1.1); oben.rotation.x = -0.12; oben.position.set(0, 0.096, -0.004); kopf.add(oben);
	} else if (art === 'iro') {
		kappe(0.1105, 0.55, -0.3, stoppel);
		const kamm = new THREE.Group(); kopf.add(kamm);
		for (let i = 0; i < 7; i++) {
			const t = -0.6 + i * 0.4; // Winkel vom Scheitel nach hinten
			const z = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.13, 6), haar); z.scale.set(0.55, 1, 1.25);
			z.position.set(0, 0.012 + Math.cos(t) * 0.15, -Math.sin(t) * 0.135); z.rotation.x = -t; kamm.add(z);
		}
		return kamm; // ragt hoch hinaus: wird im Auto versteckt
	} else if (art === 'vokuhila') { kappe(0.114, 0.5, -0.32); pony(); nacken(0.072, 0.15, -0.115, 1.15); }
	else if (art === 'dutt') { kappe(0.113, 0.56, -0.38); kopf.add(setz(kugel(0.043, haar), 0, 0.118, -0.082)); }
	else { kappe(0.116, 0.52, -0.32); pony(); } // mittelkurz
	return null;
}

// ---------- Bart ----------
export function baueBart(kopf, art, haar, stoppel, sx) {
	if (art === 'keiner') return;
	const flaeche = (r, material) => { // Wangen und Kinn
		const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 6, Math.PI * 0.08, Math.PI * 0.84, Math.PI * 0.6, Math.PI * 0.34), material);
		m.scale.set(sx, 1.14, 1); kopf.add(m);
	};
	const schnauzer = () => {
		for (const s of [1, -1]) {
			const b = kapsel(0.0105, 0.03, haar); b.position.set(s * 0.021, -0.043, 0.103); b.rotation.z = -s * (Math.PI / 2 + 0.35); kopf.add(b);
		}
	};
	if (art === 'stoppel') flaeche(0.1092, stoppel);
	else if (art === 'schnauzer') schnauzer();
	else if (art === 'vollbart') {
		flaeche(0.1135, haar); schnauzer();
		const kinn = kugel(0.055, haar); kinn.scale.set(1.2 * sx, 0.95, 0.8); kinn.position.set(0, -0.098, 0.055); kopf.add(kinn);
	}
}

// ---------- Brille ----------
export function baueBrille(kopf, art, sx) {
	if (art === 'keine') return;
	const weiss = art === 'dreid';
	const gestell = mat(weiss ? 0xf4f4f1 : 0x22242a, 0.5), kb = 0.108 * sx + 0.003, z = 0.109;
	for (const s of [1, -1]) kopf.add(setz(kiste(0.004, 0.006, 0.105, gestell), s * kb, 0.02, 0.05)); // Bügel
	if (art === 'brille') {
		kopf.add(setz(kiste(kb * 2, 0.005, 0.005, gestell), 0, 0.034, z - 0.006));
		for (const s of [1, -1]) kopf.add(setz(new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0035, 6, 16), gestell), s * 0.04, 0.012, z));
	} else if (art === 'sonnenbrille') {
		const glas = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.15, metalness: 0.4 });
		kopf.add(setz(kiste(kb * 2, 0.007, 0.006, gestell), 0, 0.034, z - 0.004));
		for (const s of [1, -1]) { const g = rohr(0.027, 0.027, 0.006, glas, 14); g.rotation.x = Math.PI / 2; g.scale.x = 1.2; kopf.add(setz(g, s * 0.041, 0.012, z + 0.002)); }
	} else { // 3D-Brille aus Pappe
		kopf.add(setz(kiste(kb * 2, 0.05, 0.006, gestell), 0, 0.012, z + 0.001));
		kopf.add(setz(kiste(0.055, 0.032, 0.008, mat(0xd62b2b, 0.3)), -0.041, 0.012, z + 0.002));
		kopf.add(setz(kiste(0.055, 0.032, 0.008, mat(0x1fb5d6, 0.3)), 0.041, 0.012, z + 0.002));
	}
}

// ---------- Kopfbedeckung ----------
// Rückgabe: der Hut, wenn er hoch hinausragt (Partyhut, Zylinder), sonst nichts.
export function baueHut(kopf, art, farbe, sx) {
	if (art === 'keiner') return null;
	const stoff = mat(farbe, 0.9), g = new THREE.Group(); kopf.add(g);
	if (art === 'cap' || art === 'caprueck') {
		const dom = new THREE.Mesh(new THREE.SphereGeometry(0.119, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), stoff);
		dom.scale.set(sx * 1.01, 1.08, 1.04); dom.position.y = 0.022; g.add(dom);
		const schirm = kugel(0.085, mat(toene(farbe, 0.8), 0.8), 12, 6); schirm.scale.set(1, 0.07, 1.05); schirm.rotation.x = 0.12; g.add(setz(schirm, 0, 0.03, 0.125));
		g.add(setz(kugel(0.012, stoff, 6, 4), 0, 0.152, 0));
		g.rotation.x = -0.14;
		if (art === 'caprueck') { g.rotation.set(0.2, Math.PI, 0); g.position.y = 0.004; }
	} else if (art === 'muetze') {
		const dom = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 9, 0, Math.PI * 2, 0, Math.PI * 0.55), stoff);
		dom.scale.set(sx * 1.01, 1.22, 1.05); g.add(dom);
		const rand = new THREE.Mesh(new THREE.TorusGeometry(0.117, 0.017, 6, 20), mat(toene(farbe, 0.8), 0.95));
		rand.rotation.x = Math.PI / 2; rand.scale.set(sx * 1.01, 1.05, 1.4); g.add(setz(rand, 0, -0.012, 0));
		g.add(setz(kugel(0.03, mat(toene(farbe, 1.5), 1), 8, 6), 0, 0.165, 0));
		g.rotation.x = -0.27; g.position.y = 0.014;
	} else if (art === 'bucket') {
		g.add(setz(rohr(0.092, 0.113, 0.085, stoff, 16), 0, 0.105, 0));
		g.add(setz(rohr(0.113, 0.168, 0.04, stoff, 16), 0, 0.048, 0));
		g.add(setz(rohr(0.1145, 0.1145, 0.014, mat(toene(farbe, 0.7), 0.9), 16), 0, 0.072, 0));
		g.scale.x = sx / 0.95; g.rotation.x = -0.1;
	} else if (art === 'partyhut') {
		const kegel = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.2, 14), mat(farbe, 0.6)); g.add(setz(kegel, 0, 0.1, 0));
		const streif = mat(0xf4f4f1, 0.6);
		for (const [y, r] of [[0.02, 0.058], [0.085, 0.038], [0.15, 0.018]]) g.add(setz(rohr(r - 0.0095, r + 0.0095, 0.03, streif, 14), 0, y + 0.004, 0));
		g.add(setz(kugel(0.022, mat(0xffd94a, 0.7), 8, 6), 0, 0.205, 0));
		g.position.set(0.03, 0.105, 0.01); g.rotation.z = -0.3;
	} else if (art === 'schief') { // Zylinder, rutscht gerade vom Kopf
		g.add(setz(rohr(0.125, 0.125, 0.012, stoff, 18), 0, 0, 0));
		g.add(setz(rohr(0.08, 0.074, 0.15, stoff, 16), 0, 0.078, 0));
		g.add(setz(rohr(0.077, 0.076, 0.03, mat(toene(farbe, 1.6), 0.7), 16), 0, 0.024, 0));
		g.position.set(-0.045, 0.105, -0.01); g.rotation.set(-0.12, 0, 0.42);
	}
	return art === 'partyhut' || art === 'schief' ? g : null;
}

// ---------- Schuhe ----------
// Ursprung am Boden unter dem Knöchel, Fußspitze nach +Z.
export function baueSchuh(art, haut) {
	const g = new THREE.Group();
	const fuss = (material, hoch = 0, r = 0.05) => {
		const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, 0.16, 4, 10), material);
		o.rotation.x = Math.PI / 2; o.scale.set(1, 1, 0.78); o.position.set(0, 0.066 + hoch, 0.055); g.add(o);
	};
	const sohle = (farbe, hoch = 0, dick = 0.028) => g.add(setz(kiste(0.105, dick, 0.285, mat(farbe)), 0, dick / 2 + hoch, 0.055));
	if (art === 'fussball') {
		const hoch = 0.018; // Stollen heben den Schuh an
		sohle(0x111111, hoch); fuss(mat(0xff5a1f, 0.7), hoch);
		const stollen = mat(0xe8e8e8, 0.4), schwarz = mat(0x111111);
		for (const [x, z] of [[-0.03, -0.05], [0.03, -0.05], [-0.03, 0.06], [0.03, 0.06], [-0.03, 0.15], [0.03, 0.15]]) g.add(setz(rohr(0.011, 0.008, 0.018, stollen, 6), x, 0.009, z));
		for (const seite of [-1, 1]) for (let i = 0; i < 3; i++) { // drei schwarze Streifen an der Seite
			const streif = kiste(0.004, 0.05, 0.014, schwarz); streif.rotation.x = -0.4; g.add(setz(streif, seite * 0.05, 0.075 + hoch, 0.03 + i * 0.03));
		}
	} else if (art === 'stiefel' || art === 'gummi') {
		const gummi = art === 'gummi', leder = mat(gummi ? 0xe8c62e : 0x6b4a2c, gummi ? 0.35 : 0.8);
		sohle(gummi ? 0xc9a81c : 0x2a211a, 0, 0.034); fuss(leder, 0.006, 0.053);
		const hoch = gummi ? 0.27 : 0.15;
		g.add(setz(rohr(gummi ? 0.066 : 0.058, 0.055, hoch, leder, 12), 0, 0.09 + hoch / 2, -0.005));
		if (gummi) g.add(setz(rohr(0.069, 0.069, 0.02, mat(0xc9a81c, 0.4), 12), 0, 0.09 + hoch, -0.005));
		else g.add(setz(kiste(0.05, 0.006, 0.09, mat(0x2a211a)), 0, 0.113, 0.085));
	} else if (art === 'sandalen') { // Tennissocken in Sandalen
		const socke = mat(0xf4f4f1, 1), riemen = mat(0x5a3d22, 0.8);
		sohle(0x5a3d22, 0, 0.022); fuss(socke, -0.004, 0.046);
		g.add(setz(rohr(0.046, 0.044, 0.2, socke, 10), 0, 0.2, -0.005));
		g.add(setz(rohr(0.0475, 0.0475, 0.014, mat(0xc8262e), 10), 0, 0.275, -0.005));
		g.add(setz(rohr(0.0475, 0.0475, 0.014, mat(0x23408f), 10), 0, 0.252, -0.005));
		for (const [z, breit] of [[0.0, 0.1], [0.125, 0.104]]) {
			g.add(setz(kiste(breit, 0.012, 0.03, riemen), 0, 0.108, z));
			for (const s of [1, -1]) g.add(setz(kiste(0.008, 0.09, 0.03, riemen), s * (breit / 2), 0.065, z));
		}
	} else if (art === 'latschen') { // Badelatschen, barfuß
		const blau = mat(0x1b2a55, 0.7), weiss = mat(0xf4f4f1, 0.7);
		sohle(0x1b2a55, 0, 0.024); fuss(haut, -0.006, 0.043);
		g.add(setz(kiste(0.102, 0.012, 0.075, blau), 0, 0.103, 0.095));
		for (const s of [1, -1]) g.add(setz(kiste(0.008, 0.085, 0.075, blau), s * 0.05, 0.062, 0.095));
		for (let i = 0; i < 3; i++) g.add(setz(kiste(0.09, 0.004, 0.012, weiss), 0, 0.111, 0.073 + i * 0.022));
	} else { // Sneaker
		const oben = art === 'weiss' ? 0xf4f4f1 : art === 'rot' ? 0xc8262e : 0x17181b;
		sohle(art === 'weiss' ? 0xd9d9d4 : 0xf1f1ee); fuss(mat(oben, 0.7));
		g.add(setz(kiste(0.05, 0.006, 0.09, mat(art === 'weiss' ? 0xcfcfca : art === 'rot' ? 0xf4f4f1 : 0x3a3b40)), 0, 0.106, 0.08)); // Schnürung
	}
	return g;
}

// ---------- Kostüme ----------
export const KOSTUEM = {
	banane: { farbe: 0xf2d43a, beine: null },     // Beine: gewählte Hose bleibt
	dino: { farbe: 0x5fa044, beine: 0x5fa044 },  // Ganzkörper: auch die Beine
};

// Bananenschale um Rumpf und Kopf (Maße absolut, Füße bei y = 0).
// Rückgabe: { schale, vor } – die Schale (wird im Auto gestaucht) und wie weit das Gesicht nach vorn muss.
export function baueBanane(innen, breit, bauch) {
	const ziel = new THREE.Group(); innen.add(ziel);
	const gelb = mat(KOSTUEM.banane.farbe, 0.7), braun = mat(0x5e4220, 0.9);
	const profil = [[0, 0.7], [0.06, 0.715], [0.17, 0.82], [0.212, 1.0], [0.22, 1.2], [0.2, 1.4], [0.17, 1.58], [0.14, 1.72], [0.1, 1.84], [0.055, 1.94], [0.028, 2.0], [0.022, 2.06]]
		.map(([r, y]) => new THREE.Vector2(r, y));
	const geo = new THREE.LatheGeometry(profil, 14);
	const tief = 0.85 * (bauch ? 1.25 : 1), biege = y => -0.2 * (y - 1.2) ** 2; // Banane ist krumm: oben und unten nach hinten
	const p = geo.attributes.position;
	for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * breit, p.getY(i), p.getZ(i) * tief + biege(p.getY(i)));
	geo.computeVertexNormals();
	ziel.add(new THREE.Mesh(geo, gelb));
	ziel.add(setz(rohr(0.022, 0.026, 0.05, braun, 8), 0, 2.075, biege(2.075)));
	ziel.add(setz(kugel(0.045, braun, 8, 6), 0, 0.715, biege(0.715)));
	return { schale: ziel, vor: Math.max(0, 0.14 * tief + biege(1.655) - 0.078) };
}

// Dino-Einteiler: Kapuze mit Schnauze, Zähnen und Augen, Rückenzacken, Bauchfleck, Schwanz. Rückgabe: Schwanz (wird im Sitzen versteckt).
export function baueDino(ziel, kopf, sx, breit, vorn, hinten) {
	const gruen = mat(KOSTUEM.dino.farbe, 0.9), hell = mat(0xdcd690, 0.9), zacke = mat(0xe07a1f, 0.8), weiss = mat(0xf7f7f2, 0.5), schwarz = mat(0x111111, 0.4);
	const kapuze = new THREE.Mesh(new THREE.SphereGeometry(0.124, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), gruen);
	kapuze.scale.set(sx * 1.02, 1.15, 1.06); kapuze.rotation.x = -0.5; kapuze.position.y = 0.01; kopf.add(kapuze);
	const schnauze = kugel(0.075, gruen, 12, 8); schnauze.scale.set(1, 0.5, 1.05); kopf.add(setz(schnauze, 0, 0.118, 0.085));
	for (const x of [-0.045, -0.015, 0.015, 0.045]) {
		const zahn = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.028, 5), weiss); zahn.rotation.x = Math.PI; kopf.add(setz(zahn, x, 0.083, 0.14 - Math.abs(x) * 0.35));
	}
	for (const s of [1, -1]) {
		kopf.add(setz(kugel(0.022, weiss, 8, 6), s * 0.045, 0.158, 0.06));
		kopf.add(setz(kugel(0.01, schwarz, 6, 4), s * 0.047, 0.162, 0.079));
	}
	for (let i = 0; i < 3; i++) { // Zacken über den Hinterkopf
		const t = 0.15 + i * 0.6, z = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.07, 5), zacke);
		z.position.set(0, 0.01 + Math.cos(t) * 0.16, -Math.sin(t) * 0.15); z.rotation.x = -t; kopf.add(z);
	}
	for (const y of [1.38, 1.26, 1.14, 1.02]) { // Zacken den Rücken hinunter
		const z = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.075, 5), zacke); z.rotation.x = -Math.PI / 2; ziel.add(setz(z, 0, y, -hinten(y) - 0.03));
	}
	const fleck = kugel(0.12, hell, 12, 8); fleck.scale.set(breit, 1.45, 0.25); ziel.add(setz(fleck, 0, 1.17, vorn(1.17) - 0.012));
	const schwanz = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.5, 10), gruen);
	const w = Math.PI / 2 + 0.4; schwanz.rotation.x = -w;
	schwanz.position.set(0, 0.99 + Math.cos(w) * 0.25, -0.08 - Math.sin(w) * 0.25); ziel.add(schwanz);
	return schwanz;
}
