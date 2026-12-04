// Die Spielfigur: aus einfachen Formen gebaut, damit jede Auswahl im Menü sichtbar wird.
// Blickrichtung der Figur ist +Z. Maße in Metern, Grundfigur ist 1,80 m groß.
import * as THREE from 'three';

// Erlaubte Auswahl (genau Oles Vorgabe vom 29.11.2026). Erster Wert = Voreinstellung.
export const OPTIONEN = {
	groesse: [['175', '175 cm'], ['180', '180 cm'], ['185', '185 cm'], ['190', '190 cm']],
	haar: [['hellbraun', 'Hellbraun'], ['blond', 'Blond']],
	statur: [['normal', 'Normal'], ['mollig', 'Mollig']],
	oberteil: [['pullover', 'Pullover'], ['hoodie', 'Hoodie']],
	hose: [['jeans', 'Lockere Jeans'], ['jogging', 'Jogginghose']],
	schuhe: [['weiss', 'Weiße Sneaker'], ['schwarz', 'Schwarze Sneaker'], ['fussball', 'Fußballschuhe']],
};
export const STANDARD_LOOK = { groesse: '180', haar: 'hellbraun', statur: 'normal', oberteil: 'pullover', hose: 'jeans', schuhe: 'weiss' };

// Sorgt dafür, dass nur erlaubte Werte ankommen (auch bei Daten von Mitspielern).
export function pruefeLook(look) {
	const sauber = {};
	for (const key of Object.keys(OPTIONEN)) {
		const erlaubt = OPTIONEN[key].map(o => o[0]);
		sauber[key] = erlaubt.includes(String(look?.[key])) ? String(look[key]) : STANDARD_LOOK[key];
	}
	return sauber;
}

const FARBEN = {
	haut: 0xf0c7a5,
	haar: { hellbraun: 0x9a7045, blond: 0xe6c97a },
	pullover: 0x2f5d50, hoodie: 0x8d939c,
	jeans: 0x3d5f8f, jogging: 0x2a2c33,
};

function mat(farbe, rau = 0.85) { return new THREE.MeshStandardMaterial({ color: farbe, roughness: rau, metalness: 0 }); }
function kapsel(radius, laenge, material) {
	const m = new THREE.Mesh(new THREE.CapsuleGeometry(radius, laenge, 4, 12), material);
	return m;
}

function baueSchuh(art) {
	const g = new THREE.Group();
	const oben = art === 'weiss' ? 0xf4f4f1 : art === 'schwarz' ? 0x17181b : 0xff5a1f;
	const sohle = art === 'weiss' ? 0xd9d9d4 : art === 'schwarz' ? 0xf1f1ee : 0x111111;
	const hoch = art === 'fussball' ? 0.018 : 0; // Stollen heben den Schuh an
	const s = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.028, 0.285), mat(sohle));
	s.position.set(0, 0.014 + hoch, 0.055);
	const o = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.16, 4, 10), mat(oben, 0.7));
	o.rotation.x = Math.PI / 2; o.scale.set(1, 1, 0.78);
	o.position.set(0, 0.066 + hoch, 0.055);
	g.add(s, o);
	if (art === 'fussball') {
		const stollen = mat(0xe8e8e8, 0.4);
		for (const [x, z] of [[-0.03, -0.05], [0.03, -0.05], [-0.03, 0.06], [0.03, 0.06], [-0.03, 0.15], [0.03, 0.15]]) {
			const st = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.008, 0.018, 8), stollen);
			st.position.set(x, 0.009, z); g.add(st);
		}
		// drei schwarze Streifen an der Seite
		for (const seite of [-1, 1]) for (let i = 0; i < 3; i++) {
			const streif = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.05, 0.014), mat(0x111111));
			streif.position.set(seite * 0.05, 0.075 + hoch, 0.03 + i * 0.03); streif.rotation.x = -0.4; g.add(streif);
		}
	} else {
		// Schnürung
		const band = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.006, 0.09), mat(art === 'weiss' ? 0xcfcfca : 0x3a3b40));
		band.position.set(0, 0.106, 0.08); g.add(band);
	}
	return g;
}

// Baut eine Figur nach der Auswahl. Rückgabe: { gruppe, bewege(dt, tempo), groesse }
export function baueFigur(lookRoh) {
	const look = pruefeLook(lookRoh);
	const mollig = look.statur === 'mollig';
	const dick = mollig ? 1.2 : 1;          // Arme und Beine kräftiger
	const breit = mollig ? 1.28 : 1;        // Rumpf breiter
	const haut = mat(FARBEN.haut, 0.75);
	const oberteil = mat(FARBEN[look.oberteil], 0.95);
	const hose = mat(FARBEN[look.hose], look.hose === 'jeans' ? 0.9 : 0.97);
	const haar = mat(FARBEN.haar[look.haar], 0.9);

	const innen = new THREE.Group(); // wird auf die Körpergröße skaliert

	// Becken + Rumpf
	const becken = kapsel(0.135, 0.09, hose);
	becken.rotation.z = Math.PI / 2; becken.scale.set(1, breit, 0.8 * (mollig ? 1.25 : 1));
	becken.position.y = 0.94;
	const rumpf = kapsel(0.165, 0.27, oberteil);
	rumpf.scale.set(1.12 * breit, 1, 0.72 * (mollig ? 1.3 : 1));
	rumpf.position.y = 1.2;
	innen.add(becken, rumpf);
	if (mollig) {
		const bauch = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), oberteil);
		bauch.scale.set(1.2, 1.25, 0.8); bauch.position.set(0, 1.13, 0.05); innen.add(bauch);
	}
	// Saum unten am Oberteil
	const saum = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.168, 0.05, 20), oberteil);
	saum.scale.set(1.12 * breit, 1, 0.74 * (mollig ? 1.42 : 1)); saum.position.y = 0.99; innen.add(saum);

	// Hals + Kopf
	const hals = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 12), haut);
	hals.position.y = 1.5; innen.add(hals);
	const kopf = new THREE.Group(); kopf.position.y = 1.655; innen.add(kopf);
	const schaedel = new THREE.Mesh(new THREE.SphereGeometry(0.108, 20, 16), haut);
	schaedel.scale.set(mollig ? 1.04 : 0.95, 1.14, 1.0); kopf.add(schaedel);
	// Mittelkurze Frisur: Kappe über Oberkopf und Hinterkopf + kurzer Pony
	const kappe = new THREE.Mesh(new THREE.SphereGeometry(0.116, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), haar);
	kappe.scale.set(mollig ? 1.04 : 0.96, 1.15, 1.03); kappe.rotation.x = -0.32; kappe.position.y = 0.012; kopf.add(kappe);
	const pony = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 8, 0, Math.PI, 0, Math.PI * 0.32), haar);
	pony.rotation.set(0.95, -Math.PI / 2, 0); pony.scale.set(1, 0.9, 1.02); pony.position.set(0, 0.035, 0.02); kopf.add(pony);
	const auge = mat(0x2a2f38, 0.4);
	for (const x of [-0.038, 0.038]) {
		const a = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 8, 8), auge); a.position.set(x, 0.012, 0.098); kopf.add(a);
		const ohr = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), haut); ohr.scale.set(0.5, 1, 0.8);
		ohr.position.set(Math.sign(x) * 0.103, 0.0, 0.0); kopf.add(ohr);
	}
	const nase = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), haut); nase.scale.set(0.9, 1.2, 1); nase.position.set(0, -0.012, 0.106); kopf.add(nase);

	// Kragen (Pullover) oder Kapuze, Tasche und Kordeln (Hoodie)
	if (look.oberteil === 'pullover') {
		const kragen = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.017, 8, 20), oberteil);
		kragen.rotation.x = Math.PI / 2; kragen.position.y = 1.475; innen.add(kragen);
	} else {
		const kapuze = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), oberteil);
		kapuze.scale.set(1.1, 0.8, 0.75); kapuze.position.set(0, 1.5, -0.085); innen.add(kapuze);
		const rand = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 8, 20), oberteil);
		rand.rotation.x = Math.PI / 2 - 0.25; rand.position.set(0, 1.475, 0.005); innen.add(rand);
		const tasche = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.03), mat(0x7f858e, 0.95));
		tasche.position.set(0, 1.07, (mollig ? 0.2 : 0.118)); innen.add(tasche);
		const kordel = mat(0xf2f2f2, 0.8);
		for (const x of [-0.03, 0.03]) {
			const k = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.13, 6), kordel);
			k.position.set(x, 1.39, (mollig ? 0.165 : 0.122)); innen.add(k);
		}
	}

	// Arme: Schulter → Ellenbogen → Hand
	const arme = [];
	for (const seite of [1, -1]) { // 1 = links (+X), -1 = rechts
		const schulter = new THREE.Group(); schulter.position.set(seite * 0.215 * breit, 1.42, 0);
		const ober = kapsel(0.05 * dick, 0.2, oberteil); ober.position.y = -0.145; schulter.add(ober);
		const ellbogen = new THREE.Group(); ellbogen.position.y = -0.29; schulter.add(ellbogen);
		const unter = kapsel(0.043 * dick, 0.19, oberteil); unter.position.y = -0.13; ellbogen.add(unter);
		const buendchen = new THREE.Mesh(new THREE.CylinderGeometry(0.047 * dick, 0.045 * dick, 0.035, 12), oberteil);
		buendchen.position.y = -0.25; ellbogen.add(buendchen);
		const hand = new THREE.Mesh(new THREE.SphereGeometry(0.043, 10, 8), haut); hand.scale.set(0.8, 1.15, 1);
		hand.position.y = -0.305; ellbogen.add(hand);
		schulter.rotation.z = seite * 0.07; // Arme leicht abgespreizt
		innen.add(schulter); arme.push({ schulter, ellbogen, seite });
	}

	// Beine: Hüfte → Knie → Fuß
	const beine = [];
	const jeans = look.hose === 'jeans';
	for (const seite of [1, -1]) {
		const huefte = new THREE.Group(); huefte.position.set(seite * 0.092 * (mollig ? 1.12 : 1), 0.92, 0);
		const ober = kapsel(0.078 * dick, 0.3, hose); ober.position.y = -0.21; huefte.add(ober);
		const knie = new THREE.Group(); knie.position.y = -0.42; huefte.add(knie);
		// Lockere Jeans: gerades, weites Bein. Jogginghose: läuft zum Bündchen hin schmal zu.
		const unterGeo = jeans
			? new THREE.CylinderGeometry(0.076 * dick, 0.078 * dick, 0.4, 12)
			: new THREE.CylinderGeometry(0.074 * dick, 0.056 * dick, 0.36, 12);
		const unter = new THREE.Mesh(unterGeo, hose); unter.position.y = jeans ? -0.2 : -0.18; knie.add(unter);
		const knieKugel = new THREE.Mesh(new THREE.SphereGeometry(0.077 * dick, 12, 8), hose); knie.add(knieKugel);
		if (!jeans) {
			const bund = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * dick, 0.05 * dick, 0.05, 12), mat(0x1c1d22, 0.98));
			bund.position.y = -0.375; knie.add(bund);
			const streif = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.34, 0.03), mat(0xe9e9e9, 0.9));
			streif.position.set(seite * 0.07 * dick, -0.17, 0); streif.rotation.z = seite * -0.05; knie.add(streif);
		}
		const fuss = new THREE.Group(); fuss.position.y = -0.5; knie.add(fuss);
		fuss.add(baueSchuh(look.schuhe));
		innen.add(huefte); beine.push({ huefte, knie, fuss, seite });
	}

	// Oberkörper (alles außer den Beinen) in eine eigene Gruppe mit Drehpunkt an der Hüfte: So kann er sich beim
	// Hinsetzen vorbeugen, ohne dass die Beine mitkippen.
	const ober = new THREE.Group(); ober.position.y = 0.93;
	for (const teil of [...innen.children]) if (!beine.some(b => b.huefte === teil)) { teil.position.y -= 0.93; ober.add(teil); }
	innen.add(ober);

	// Auf die gewählte Körpergröße bringen (Grundfigur 1,80 m).
	const groesse = Number(look.groesse) / 100;
	innen.scale.setScalar(groesse / 1.8);
	const gruppe = new THREE.Group(); gruppe.add(innen);

	let phase = 0, ruhe = Math.random() * 6;
	// Bewegt Arme und Beine. tempo = Geschwindigkeit in m/s (0 = stehen).
	function bewege(dt, tempo) {
		const laeuft = tempo > 0.15;
		ruhe += dt;
		if (laeuft) phase += dt * (3.2 + tempo * 1.35);
		const kraft = laeuft ? Math.min(1, 0.45 + tempo / 7) : 0;
		const ziel = (teil, achse, wert, flink = 14) => { teil.rotation[achse] += (wert - teil.rotation[achse]) * Math.min(1, dt * flink); };
		ziel(ober, 'x', 0);
		for (const b of beine) {
			const p = phase + (b.seite > 0 ? 0 : Math.PI);
			ziel(b.huefte, 'x', -Math.sin(p) * 0.62 * kraft);
			ziel(b.knie, 'x', Math.max(0, Math.sin(p - 1.9)) * 1.25 * kraft + (laeuft ? 0.08 : 0));
			ziel(b.fuss, 'x', laeuft ? Math.sin(p) * 0.25 * kraft : 0);
		}
		for (const a of arme) {
			const p = phase + (a.seite > 0 ? Math.PI : 0);
			ziel(a.schulter, 'x', laeuft ? -Math.sin(p) * 0.7 * kraft : Math.sin(ruhe * 1.1 + a.seite) * 0.03);
			ziel(a.ellbogen, 'x', laeuft ? -(0.35 + kraft * 0.75 + Math.sin(p) * 0.2) : -0.12);
		}
		innen.position.y = laeuft ? Math.abs(Math.sin(phase)) * 0.035 * kraft * (groesse / 1.8) : 0;
		innen.rotation.x = laeuft ? Math.min(0.16, tempo * 0.02) : 0; // leichte Vorlage beim Rennen
		rumpf.scale.y = 1 + (laeuft ? 0 : Math.sin(ruhe * 1.6) * 0.008); // Atmen im Stand
	}

	// Sitzhaltung im Fahrzeug: Beine weg (stecken in der Karosserie), Arme nach vorn; am Steuer höher.
	// Die Füße der Figur liegen bei y = 0, die Hüfte bei 0,92 × (Körpergröße / 1,80).
	function sitze(an, lenkt = false) {
		for (const b of beine) { b.huefte.visible = !an; b.huefte.rotation.x = b.knie.rotation.x = b.fuss.rotation.x = 0; }
		innen.position.y = 0; innen.rotation.x = 0; ober.rotation.x = 0;
		for (const a of arme) {
			a.schulter.rotation.x = an ? (lenkt ? -1.1 : -0.4) : 0;
			a.ellbogen.rotation.x = an ? (lenkt ? -0.4 : -1.0) : -0.12;
		}
	}

	// Sitzhaltung auf einer Bank, stufenlos: g = 0 (steht) bis 1 (sitzt). Oberschenkel gehen nach vorn in die Waagerechte,
	// Unterschenkel bleiben senkrecht, die Hände legen sich auf die Oberschenkel. Unterwegs (Hocke) beugt sich der
	// Oberkörper vor, im Sitzen lehnt er leicht zurück. Die Höhe der Figur setzt main.js (Hüfte sinkt um eine Oberschenkellänge).
	function sitzeAuf(g, dt = 1) {
		const flink = Math.min(1, dt * 22), w = g * Math.PI / 2;
		const ziel = (teil, wert) => { teil.rotation.x += (wert - teil.rotation.x) * flink; };
		for (const b of beine) { ziel(b.huefte, -w); ziel(b.knie, w); ziel(b.fuss, 0); }
		for (const a of arme) { ziel(a.schulter, -0.5 * g); ziel(a.ellbogen, -0.12 - 0.6 * g); }
		ziel(ober, Math.sin(Math.PI * g) * 0.5 - 0.07 * g);
		innen.position.y = 0; innen.rotation.x = 0;
	}

	return { gruppe, bewege, sitze, sitzeAuf, groesse, look };
}

// Namensschild über dem Kopf (für Mitspieler).
export function baueSchild(text) {
	const c = document.createElement('canvas'); c.width = 512; c.height = 96;
	const x = c.getContext('2d');
	x.font = '600 52px system-ui, "Segoe UI", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
	const breite = Math.min(500, x.measureText(text).width + 44);
	x.fillStyle = 'rgba(15,18,23,0.72)';
	x.beginPath(); x.roundRect((512 - breite) / 2, 8, breite, 80, 22); x.fill();
	x.fillStyle = '#ffffff'; x.fillText(text, 256, 50, 470);
	const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
	s.scale.set(1.5, 0.28, 1); s.renderOrder = 10;
	return s;
}

// Weicher Schatten-Fleck unter Figuren und Autos (die Google-Kacheln nehmen keine echten Schatten an).
let schattenTex = null;
export function baueSchatten(breite, laenge) {
	if (!schattenTex) {
		const c = document.createElement('canvas'); c.width = c.height = 128;
		const x = c.getContext('2d');
		const g = x.createRadialGradient(64, 64, 6, 64, 64, 62);
		g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.6, 'rgba(0,0,0,0.32)'); g.addColorStop(1, 'rgba(0,0,0,0)');
		x.fillStyle = g; x.fillRect(0, 0, 128, 128);
		schattenTex = new THREE.CanvasTexture(c);
	}
	const m = new THREE.Mesh(new THREE.PlaneGeometry(breite, laenge),
		new THREE.MeshBasicMaterial({ map: schattenTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
	m.rotation.x = -Math.PI / 2; m.position.y = 0.04; m.renderOrder = 1;
	m.userData.fleck = true; // wird ausgeblendet, wenn die Welt echte Schatten wirft
	return m;
}
