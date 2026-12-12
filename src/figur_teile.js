// Einzelteile der Spielfigur: Stoffmuster, Gesicht, Frisuren, Bart, Brille, Kopfbedeckung, Hände, Schuhe, Kostüme.
// Alles aus einfachen Formen, passend zur Grundfigur in figur.js. Kopf-Teile sitzen im Kopf-Mittelpunkt
// (Schädel-Radius 0,108 m, Gesicht zeigt nach +Z).
// Stand 12.12.2026: mehr Detail und mehr Auswahl; die vielen Einzelteile fasst verschmelze() am Ende je Gelenk zusammen.
import * as THREE from 'three';

// Material-Lager: Solange eine Figur gebaut wird, liefert mat() für gleiche Farbe/Rauheit dasselbe Material (wichtig fürs Zusammenfassen).
let lager = null;
export function lagerAn() { lager = new Map(); }
export function lagerAus() { lager = null; }
function ausLager(name, baue) {
	if (!lager) return baue();
	if (!lager.has(name)) lager.set(name, baue());
	return lager.get(name);
}
export function mat(farbe, rau = 0.85) { return ausLager('m|' + farbe + '|' + rau, () => new THREE.MeshStandardMaterial({ color: farbe, roughness: rau, metalness: 0 })); }
// Besondere Materialien (Glas, beidseitig sichtbarer Stoff): bleiben beim Zusammenfassen eigene Teile
export function sonderMat(name, werte) { return ausLager('s|' + name, () => new THREE.MeshStandardMaterial({ metalness: 0, ...werte })); }
export function kapsel(radius, laenge, material, rund = 3, seiten = 10) { return new THREE.Mesh(new THREE.CapsuleGeometry(radius, laenge, rund, seiten), material); }
export const kugel = (r, material, b = 10, h = 8) => new THREE.Mesh(new THREE.SphereGeometry(r, b, h), material);
export const kiste = (x, y, z, material) => new THREE.Mesh(new THREE.BoxGeometry(x, y, z), material);
export const rohr = (rOben, rUnten, hoch, material, seiten = 12, offen = false) => new THREE.Mesh(new THREE.CylinderGeometry(rOben, rUnten, hoch, seiten, 1, offen), material);
export const setz = (m, x, y, z) => { m.position.set(x, y, z); return m; };
// Schlauch entlang einer Punktreihe (Kette, Rucksackgurt, Kordel)
export function band(punkte, radius, material, stuecke = 12, seiten = 4) {
	return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte.map(p => new THREE.Vector3(p[0], p[1], p[2]))), stuecke, radius, seiten, false), material);
}
// Nach dem Verformen: Normalen neu rechnen und an der Naht (doppelte Punkte) angleichen, sonst sieht man dort eine Kante
export function glaette(geo) {
	geo.computeVertexNormals();
	const p = geo.attributes.position, n = geo.attributes.normal, summe = new Map();
	const name = i => Math.round(p.getX(i) * 2e4) + '|' + Math.round(p.getY(i) * 2e4) + '|' + Math.round(p.getZ(i) * 2e4);
	for (let i = 0; i < p.count; i++) { const k = name(i), s = summe.get(k) || [0, 0, 0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); summe.set(k, s); }
	for (let i = 0; i < p.count; i++) { const s = summe.get(name(i)), l = Math.hypot(s[0], s[1], s[2]) || 1; n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l); }
	return geo;
}

// ---------- Zusammenfassen ----------
// Jede Figur besteht aus vielen kleinen Formen. Damit 6 Figuren auch am Handy flüssig laufen, werden alle Formen, die fest an
// einem Gelenk hängen, zu wenigen Teilen verschmolzen: einfarbige Flächen zu einem Teil mit Punktfarben (matt bzw. glänzend),
// gemusterte und besondere Materialien je Material zu einem Teil. Gelenke sind Gruppen mit userData.gelenk; Teile mit
// userData.fest bleiben einzeln (z. B. der Rumpf, der beim Atmen skaliert wird).
const MATT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
const GLANZ = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0 });
const einfarbig = m => m.isMeshStandardMaterial && !m.map && m.metalness === 0 && !m.transparent && m.side === THREE.FrontSide && !m.vertexColors;
const hatGelenk = o => { let ja = false; o.traverse(c => { if (c !== o && (c.userData.gelenk || c.userData.fest)) ja = true; }); return ja; };

export function verschmelze(gelenk) {
	const teile = [];
	const sammle = (o, bisher) => {
		o.updateMatrix();
		const rel = bisher ? bisher.clone().multiply(o.matrix) : o.matrix.clone();
		if (o.isMesh) teile.push({ mesh: o, rel });
		for (const c of o.children) sammle(c, rel);
	};
	for (const c of [...gelenk.children]) {
		if (c.userData.gelenk) { verschmelze(c); continue; }
		if (c.userData.fest || hatGelenk(c)) continue;
		sammle(c, null); gelenk.remove(c);
	}
	const toepfe = new Map(); // Material → Teile
	for (const t of teile) {
		const m = t.mesh.material, ziel = einfarbig(m) ? (m.roughness < 0.62 ? GLANZ : MATT) : m;
		if (!toepfe.has(ziel)) toepfe.set(ziel, []);
		toepfe.get(ziel).push(t);
	}
	const v = new THREE.Vector3(), nm = new THREE.Matrix3();
	for (const [material, liste] of toepfe) {
		let punkte = 0, ecken = 0;
		for (const t of liste) { const g = t.mesh.geometry; punkte += g.attributes.position.count; ecken += g.index ? g.index.count : g.attributes.position.count; }
		const pos = new Float32Array(punkte * 3), nor = new Float32Array(punkte * 3), uv = new Float32Array(punkte * 2);
		const bunt = material === MATT || material === GLANZ, farbe = bunt ? new Float32Array(punkte * 3) : null;
		const index = punkte > 65535 ? new Uint32Array(ecken) : new Uint16Array(ecken);
		let p0 = 0, i0 = 0;
		for (const t of liste) {
			const g = t.mesh.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, c = t.mesh.material.color;
			nm.getNormalMatrix(t.rel);
			for (let i = 0; i < P.count; i++) {
				const k = p0 + i;
				v.fromBufferAttribute(P, i).applyMatrix4(t.rel); pos[k * 3] = v.x; pos[k * 3 + 1] = v.y; pos[k * 3 + 2] = v.z;
				if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[k * 3] = v.x; nor[k * 3 + 1] = v.y; nor[k * 3 + 2] = v.z; }
				if (U) { uv[k * 2] = U.getX(i); uv[k * 2 + 1] = U.getY(i); }
				if (farbe) { farbe[k * 3] = c.r; farbe[k * 3 + 1] = c.g; farbe[k * 3 + 2] = c.b; }
			}
			if (g.index) for (let i = 0; i < g.index.count; i++) index[i0 + i] = g.index.getX(i) + p0;
			else for (let i = 0; i < P.count; i++) index[i0 + i] = i + p0;
			p0 += P.count; i0 += g.index ? g.index.count : P.count;
		}
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
		geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
		if (farbe) geo.setAttribute('color', new THREE.BufferAttribute(farbe, 3));
		geo.setIndex(new THREE.BufferAttribute(index, 1));
		gelenk.add(new THREE.Mesh(geo, material));
	}
}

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

function male(art, farbe, haut, schlicht, zweitFarbe) {
	const c = document.createElement('canvas'); c.width = c.height = G;
	const x = c.getContext('2d');
	x.fillStyle = css(farbe); x.fillRect(0, 0, G, G);
	const band = (v0, v1, stil) => { x.fillStyle = stil; x.fillRect(0, vy(v1), G, vy(v0) - vy(v1)); };
	const leiste = (breite, stil) => { if (schlicht) return; x.fillStyle = stil; x.fillRect(0, 0, breite, G); x.fillRect(G - breite, 0, breite, G); }; // vorn Mitte
	const dunkel = css(toene(farbe, 0.6)), hell = css(toene(farbe, 1.35));
	// Zweitfarbe; ist sie der Hauptfarbe zu ähnlich, nimmt das Muster Weiß bzw. Schwarz (sonst sähe man die Streifen nicht)
	const hsl = new THREE.Color(farbe).getHSL({});
	const nah = (a, b) => { const A = new THREE.Color(a), B = new THREE.Color(b); return Math.abs(A.r - B.r) + Math.abs(A.g - B.g) + Math.abs(A.b - B.b) < 0.12; };
	const zweit = zweitFarbe == null || nah(zweitFarbe, farbe) ? (hsl.l > 0.75 ? '#1d1e22' : '#f4f4f1') : css(zweitFarbe);
	const kante = (s, u) => (s > 0 ? u * G : G - u * G); // u = Abstand von der vorderen Mitte, s = Seite
	const linie = (x0, y0, x1, y1, stil, breit = 3) => { x.strokeStyle = stil; x.lineWidth = breit; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); };
	if (art === 'jacke') {
		band(0, 0.3, dunkel);
		leiste(3, '#b9bcc2'); // Reißverschluss
		x.strokeStyle = dunkel; x.lineWidth = 3; // schräge Taschen
		for (const s of [1, -1]) { x.beginPath(); x.moveTo(G / 2 + s * (G / 2 - 22), vy(0.5)); x.lineTo(G / 2 + s * (G / 2 - 34), vy(0.36)); x.stroke(); }
	} else if (art === 'trikot') {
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
	} else if (art === 'lederjacke') {
		for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(255,255,255,0.05)'; x.fillRect(i * 29 + 6, 0, 7, G); } // matter Glanz
		band(0.3, 0.355, dunkel); // Bund
		if (!schlicht) {
			for (const s of [1, -1]) { // Revers
				x.fillStyle = dunkel; x.beginPath(); x.moveTo(kante(s, 0), vy(0.93)); x.lineTo(kante(s, 0.1), vy(0.86)); x.lineTo(kante(s, 0.012), vy(0.6)); x.lineTo(kante(s, 0), vy(0.6)); x.fill();
				linie(kante(s, 0.1), vy(0.86), kante(s, 0.012), vy(0.6), hell, 2);
				linie(kante(s, 0.13), vy(0.5), kante(s, 0.19), vy(0.42), '#b9bcc2', 3); // Reißverschluss-Tasche
			}
			linie(kante(1, 0.012), vy(0.62), kante(1, 0.035), vy(0.36), '#c9ccd2', 3); // schräger Reißverschluss
		}
	} else if (art === 'weste') {
		for (let v = 0.36; v < 0.92; v += 0.052) { band(v, v + 0.008, 'rgba(0,0,0,0.28)'); band(v - 0.01, v, 'rgba(255,255,255,0.10)'); } // Steppnähte
		band(0.3, 0.345, dunkel);
		leiste(3, '#b9bcc2');
	} else if (art === 'hemduni') {
		leiste(5, hell);
		x.fillStyle = hsl.l > 0.6 ? '#5a5f68' : '#e8e8e4'; for (let i = 0; i < 9; i++) { x.fillRect(0, i * 22 + 40, 3, 4); x.fillRect(G - 3, i * 22 + 40, 3, 4); }
		if (!schlicht) { x.strokeStyle = dunkel; x.lineWidth = 2; x.strokeRect(kante(-1, 0.16), vy(0.66), 0.085 * G, 0.075 * G); } // Brusttasche
	} else if (art === 'polo') {
		if (!schlicht) {
			x.fillStyle = hell; x.fillRect(0, vy(0.9), 5, vy(0.64) - vy(0.9)); x.fillRect(G - 5, vy(0.9), 5, vy(0.64) - vy(0.9)); // kurze Knopfleiste
			x.fillStyle = zweit; for (const v of [0.82, 0.74, 0.67]) { x.fillRect(0, vy(v), 3, 4); x.fillRect(G - 3, vy(v), 3, 4); }
		}
		band(0.3, 0.34, zweit);
	} else if (art === 'sakko') {
		if (!schlicht) {
			for (const s of [1, -1]) {
				x.fillStyle = '#f1f1ec'; x.beginPath(); x.moveTo(kante(s, 0), vy(0.93)); x.lineTo(kante(s, 0.08), vy(0.93)); x.lineTo(kante(s, 0), vy(0.5)); x.fill(); // Hemd im Ausschnitt
				x.fillStyle = zweit; x.fillRect(Math.min(kante(s, 0), kante(s, 0.016)), vy(0.9), 0.016 * G, vy(0.6) - vy(0.9)); // Krawatte
				x.fillStyle = dunkel; x.beginPath(); x.moveTo(kante(s, 0.085), vy(0.93)); x.lineTo(kante(s, 0.13), vy(0.8)); x.lineTo(kante(s, 0.065), vy(0.74)); x.lineTo(kante(s, 0.004), vy(0.5)); x.lineTo(kante(s, 0.075), vy(0.9)); x.fill(); // Revers
				linie(kante(s, 0.12), vy(0.44), kante(s, 0.2), vy(0.44), dunkel, 3); // Taschenklappe
			}
			x.fillStyle = '#16171a'; for (const v of [0.45, 0.38]) { x.fillRect(4, vy(v), 5, 5); } // Knöpfe
			linie(0, vy(0.5), 0, vy(0), dunkel, 3); linie(G, vy(0.5), G, vy(0), dunkel, 3);
		}
	} else if (art === 'trainingsjacke') {
		band(0.3, 0.35, zweit);
		x.fillStyle = zweit; for (const u of [0.25, 0.75]) { x.fillRect(u * G - 9, 0, 5, vy(0.35)); x.fillRect(u * G + 4, 0, 5, vy(0.35)); } // Streifen an den Seiten
		leiste(3, '#d9dde0');
	} else if (art === 'punkte') { // Boxershorts
		x.fillStyle = new THREE.Color(farbe).getHSL({}).l > 0.75 ? '#d2343f' : '#ffffff';
		for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { x.beginPath(); x.arc(i * 43 + (j % 2 ? 32 : 11), j * 43 + 20, 8, 0, 7); x.fill(); }
	}
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
	return t;
}

// Material mit Muster. haut nur für Muster, die Haut zeigen (Bademantel, Unterhemd).
// schlicht = nur das Flächenmuster, ohne Knopfleiste und Ausschnitt (für Ärmel und Bauch).
const ZWEIT = ['trikot', 'polo', 'sakko', 'trainingsjacke'];
export function musterMat(art, farbe, haut = 0, schlicht = false, rau = 0.95, zweit = null) {
	const name = art + '|' + farbe + '|' + (art === 'bademantel' || art === 'unterhemd' ? haut : 0) + (schlicht ? '|s' : '') + (ZWEIT.includes(art) ? '|' + zweit : '');
	if (!musterLager.has(name)) musterLager.set(name, male(art, farbe, haut, schlicht, zweit));
	return ausLager('muster|' + name + '|' + rau, () => new THREE.MeshStandardMaterial({ map: musterLager.get(name), roughness: rau, metalness: 0 }));
}

// ---------- Kopf und Gesicht ----------
// Schädel: Kugel, zum Kinn hin etwas schmaler. sx = Kopfbreite (Faktor)
export function baueSchaedel(haut, sx) {
	const geo = new THREE.SphereGeometry(0.108, 18, 14), p = geo.attributes.position;
	for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) p.setX(i, p.getX(i) * (1 - 0.16 * (y / 0.108) ** 2)); }
	const m = new THREE.Mesh(glaette(geo), haut); m.scale.set(sx, 1.14, 1.0);
	return m;
}

// Gesicht: Augen (Weiß, Iris, Pupille, Lid), Brauen, Nase, Mund, Ohren. fein = mit Lidern, Nasenflügeln, Unterlippe, Ohrmuschel.
// bartVoll: Der Mund sitzt weiter vorn, damit er aus dem Vollbart schaut.
export function baueGesicht(kopf, { haut, hautFarbe, haarFarbe, augenFarbe, sx, fein, bartVoll }) {
	const weiss = mat(0xf3f1ec, 0.4), iris = mat(augenFarbe, 0.4), pupille = mat(0x121316, 0.4);
	const braue = mat(toene(haarFarbe, 0.72), 0.9), mund = mat(mische(hautFarbe, 0x4f1a1a, 0.62), 0.7), lippe = mat(mische(hautFarbe, 0xb04a4a, 0.38), 0.7);
	const schatten = mat(toene(hautFarbe, 0.82), 0.8), lid = mat(toene(hautFarbe, 0.93), 0.75);
	for (const s of [1, -1]) {
		const x = s * 0.038;
		const w = kugel(0.015, weiss, 8, 6); w.scale.set(1.08, 0.66, 0.5); kopf.add(setz(w, x, 0.012, 0.0935));
		const i = kugel(0.0078, iris, 8, 5); i.scale.z = 0.45; kopf.add(setz(i, x, 0.011, 0.0985));
		const pu = kugel(0.0038, pupille, 6, 4); pu.scale.z = 0.7; kopf.add(setz(pu, x, 0.011, 0.1003));
		if (fein) {
			const l = new THREE.Mesh(new THREE.SphereGeometry(0.0158, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.4), lid);
			l.scale.set(1.1, 0.7, 0.62); kopf.add(setz(l, x, 0.012, 0.0935));
		}
		const b = kiste(0.03, 0.0055, 0.006, braue); b.rotation.set(0, s * 0.38, s * -0.12); kopf.add(setz(b, s * 0.039, 0.037, 0.0955));
		const ohr = kugel(0.022, haut, 8, 6); ohr.scale.set(0.42, 1, 0.72); ohr.rotation.y = s * 0.25; kopf.add(setz(ohr, s * 0.106 * sx, 0, -0.004));
		if (fein) { const o = kugel(0.013, schatten, 6, 4); o.scale.set(0.4, 1, 0.7); kopf.add(setz(o, s * (0.106 * sx + 0.0066), 0, -0.001)); }
	}
	const ruecken = kugel(0.011, haut, 8, 6); ruecken.scale.set(0.8, 2.0, 0.9); kopf.add(setz(ruecken, 0, 0.004, 0.1));
	const spitze = kugel(0.0135, haut, 8, 6); kopf.add(setz(spitze, 0, -0.014, 0.108));
	if (fein) for (const s of [1, -1]) kopf.add(setz(kugel(0.0075, haut, 6, 4), s * 0.011, -0.019, 0.102));
	const zm = bartVoll ? 0.106 : 0.097;
	const m = kugel(0.02, mund, 8, 4); m.scale.set(1, 0.16, 0.3); kopf.add(setz(m, 0, -0.052, zm));
	if (fein) { const u = kugel(0.014, lippe, 8, 4); u.scale.set(1, 0.24, 0.32); kopf.add(setz(u, 0, -0.0575, zm - 0.0005)); }
}

// ---------- Frisur ----------
// sx = Kopfbreite (Faktor), deckt = eine Kopfbedeckung sitzt darüber (dann bleibt nur, was unten herausschaut)
// Rückgabe: hohes Teil (Iro-Kamm) oder nichts.
export function baueFrisur(kopf, art, haar, stoppel, sx, deckt) {
	const kappe = (r, anteil, neig, material = haar) => {
		const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI * anteil), material);
		m.scale.set(sx * 1.01, 1.15, 1.03); m.rotation.x = neig; m.position.y = 0.012; kopf.add(m); return m;
	};
	const pony = () => {
		const p = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 6, 0, Math.PI, 0, Math.PI * 0.32), haar);
		p.rotation.set(0.95, -Math.PI / 2, 0); p.scale.set(1, 0.9, 1.02); p.position.set(0, 0.035, 0.02); kopf.add(p);
	};
	const nacken = (r, lang, y, breit) => { // Haare, die hinten herunterhängen
		const n = kapsel(r, lang, haar); n.scale.set(breit * sx, 1, 0.5); n.position.set(0, y, -0.072); kopf.add(n);
	};
	const klecks = (r, x, y, z, bx = 1, by = 1, bz = 1, b = 8, h = 6) => { const k = kugel(r, haar, b, h); k.scale.set(bx, by, bz); kopf.add(setz(k, x, y, z)); return k; };
	const straehnen = (lang) => { for (const s of [1, -1]) { const str = kapsel(0.03, lang, haar, 2, 8); str.scale.set(0.6, 1, 1.3); str.position.set(s * 0.101 * sx, -0.02 - lang / 2 + 0.025, -0.012); kopf.add(str); } };
	const schwanz = () => { // Pferdeschwanz
		klecks(0.03, 0, 0.075, -0.112);
		const t = kapsel(0.026, 0.13, haar, 2, 8); t.rotation.x = 0.3; kopf.add(setz(t, 0, -0.01, -0.145));
	};
	const zoepfe = (unten) => { // Dreads: dünne Stränge rund um den Hinterkopf
		for (let i = 0; i < 13; i++) {
			const a = Math.PI * (0.08 + (i / 12) * 0.84) + Math.PI; // hinten herum, von Ohr zu Ohr
			const lang = 0.13 + (i % 3) * 0.025, d = rohr(0.011, 0.008, lang, haar, 5);
			const x = Math.cos(a) * 0.104 * sx, z = Math.sin(a) * 0.1;
			d.rotation.set(z < 0 ? -0.12 : 0, 0, x * 0.9); kopf.add(setz(d, x * 1.04, unten - lang / 2, z * 1.04 - 0.004));
		}
	};
	if (art === 'glatze') return null;
	if (deckt) { // unter Cap, Mütze, Hut: kurzer Ansatz, lange Haare schauen hinten heraus
		kappe(0.1105, 0.5, -0.32, art === 'undercut' || art === 'iro' || art === 'buzz' ? stoppel : haar);
		if (art === 'lang') nacken(0.095, 0.16, -0.1, 1.12);
		if (art === 'bob') nacken(0.098, 0.06, -0.05, 1.15);
		if (art === 'vokuhila') nacken(0.07, 0.14, -0.11, 1.1);
		if (art === 'pferdeschwanz') schwanz();
		if (art === 'dreads') zoepfe(0.02);
		return null;
	}
	if (art === 'kurz') { kappe(0.1108, 0.5, -0.3); klecks(0.09, 0, 0.078, -0.004, 0.86 * sx, 0.5, 1.0, 12, 6); }
	else if (art === 'buzz') kappe(0.1094, 0.5, -0.28, stoppel);
	else if (art === 'seitenscheitel') {
		kappe(0.1135, 0.5, -0.3);
		const w = klecks(0.06, 0.018, 0.092, 0.04, 1.5 * sx, 0.5, 1.0, 10, 6); w.rotation.z = -0.3;
		klecks(0.05, -0.05 * sx, 0.085, 0.0, 0.7, 0.5, 1.5);
	} else if (art === 'tolle') {
		kappe(0.1115, 0.5, -0.3);
		klecks(0.05, 0, 0.118, 0.055, 1.15 * sx, 0.85, 0.95, 10, 6);
		klecks(0.055, 0, 0.108, -0.01, 1.05 * sx, 0.6, 1.4, 10, 6);
	} else if (art === 'stachel') {
		kappe(0.111, 0.5, -0.3);
		for (const [t, n] of [[0.0, 1], [0.4, 5], [0.78, 8]]) for (let i = 0; i < n; i++) {
			const a = (i / n) * Math.PI * 2 + t * 3, st = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 5), haar);
			const x = Math.sin(t) * Math.cos(a), z = Math.sin(t) * Math.sin(a) - 0.1, y = Math.cos(t);
			if (t > 0.7 && z > 0.35) continue; // Stirn frei
			st.position.set(x * 0.115 * sx, 0.012 + y * 0.135, z * 0.115); st.rotation.set(z * 0.9, 0, -x * 0.9); kopf.add(st);
		}
	} else if (art === 'lang') {
		kappe(0.117, 0.52, -0.32); pony(); nacken(0.095, 0.16, -0.1, 1.12); straehnen(0.13);
	} else if (art === 'bob') {
		kappe(0.118, 0.54, -0.34); pony(); nacken(0.1, 0.07, -0.045, 1.16); straehnen(0.07);
	} else if (art === 'pferdeschwanz') { kappe(0.113, 0.55, -0.38); schwanz(); }
	else if (art === 'locken') {
		kappe(0.113, 0.5, -0.32);
		const geo = new THREE.SphereGeometry(0.04, 6, 4);
		const ringe = [[0.02, 1], [0.55, 6], [1.05, 9], [1.5, 10]];
		for (const [t, n] of ringe) for (let i = 0; i < n; i++) {
			const a = (i / n) * Math.PI * 2 + t * 2, z = Math.sin(t) * Math.sin(a);
			if (t > 1.2 && z > 0.05) continue; // Gesicht frei lassen
			if (t > 0.9 && z > 0.75) continue;
			const l = new THREE.Mesh(geo, haar); const gr = 0.85 + ((i * 7 + n) % 5) * 0.07; l.scale.setScalar(gr);
			l.position.set(Math.sin(t) * Math.cos(a) * 0.105 * sx, 0.012 + Math.cos(t) * 0.125, z * 0.105 - 0.008); kopf.add(l);
		}
	} else if (art === 'afro') {
		const neig = -0.4, r = 0.146;
		kappe(r, 0.5, neig);
		for (let i = 0; i < 12; i++) { // Wulst am unteren Rand, damit man nicht in die Haube schaut
			const a = (i / 12) * Math.PI * 2, x = Math.cos(a) * 0.122 * sx, z0 = Math.sin(a) * 0.124;
			klecks(z0 > 0.06 ? 0.03 : 0.04, x, 0.012 - z0 * Math.sin(neig), z0 * Math.cos(neig), 1, 1, 1, 6, 4);
		}
	} else if (art === 'dreads') { kappe(0.115, 0.5, -0.3); zoepfe(0.07); klecks(0.07, 0, 0.09, -0.01, 1.2 * sx, 0.5, 1.3); }
	else if (art === 'undercut') {
		kappe(0.1105, 0.55, -0.3, stoppel);
		const oben = kugel(0.1, haar, 12, 8); oben.scale.set(0.74 * sx, 0.42, 1.1); oben.rotation.x = -0.12; oben.position.set(0, 0.096, -0.004); kopf.add(oben);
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
	else if (art === 'dutt') { kappe(0.113, 0.56, -0.38); klecks(0.043, 0, 0.118, -0.082); }
	else if (art === 'halbglatze') { // Haarkranz von Ohr zu Ohr
		const m = new THREE.Mesh(new THREE.SphereGeometry(0.1118, 14, 4, Math.PI * 0.94, Math.PI * 1.12, Math.PI * 0.3, Math.PI * 0.3), haar);
		m.scale.set(sx * 1.01, 1.14, 1.02); kopf.add(m);
	} else if (art === 'topf') kappe(0.119, 0.42, -0.06);
	else { kappe(0.116, 0.52, -0.32); pony(); klecks(0.06, 0.01, 0.1, 0.02, 1.25 * sx, 0.45, 1.2); } // mittelkurz
	return null;
}

// ---------- Bart ----------
export function baueBart(kopf, art, haar, stoppel, sx) {
	if (art === 'keiner') return;
	const flaeche = (r, material) => { // Wangen und Kinn
		const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 5, Math.PI * 0.08, Math.PI * 0.84, Math.PI * 0.6, Math.PI * 0.34), material);
		m.scale.set(sx, 1.14, 1); kopf.add(m);
	};
	const schnauzer = () => {
		for (const s of [1, -1]) {
			const b = kapsel(0.0105, 0.03, haar, 2, 6); b.position.set(s * 0.021, -0.043, 0.103); b.rotation.z = -s * (Math.PI / 2 + 0.35); kopf.add(b);
		}
	};
	if (art === 'stoppel') flaeche(0.1092, stoppel);
	else if (art === 'schnauzer') schnauzer();
	else if (art === 'kinnbart') {
		schnauzer();
		const kinn = kugel(0.03, haar, 8, 6); kinn.scale.set(1.0, 1.15, 0.8); kopf.add(setz(kinn, 0, -0.097, 0.064));
	} else if (art === 'koteletten') {
		for (const s of [1, -1]) { const k = kugel(0.03, haar, 6, 5); k.scale.set(0.25, 1.4, 0.55); kopf.add(setz(k, s * 0.0965 * sx, -0.035, 0.03)); }
	} else if (art === 'vollbart' || art === 'langbart') {
		flaeche(0.1135, haar); schnauzer();
		const kinn = kugel(0.055, haar); kinn.scale.set(1.2 * sx, 0.95, 0.8); kinn.position.set(0, -0.098, 0.055); kopf.add(kinn);
		if (art === 'langbart') {
			const lang = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.2, 8), haar); lang.rotation.x = Math.PI - 0.12; lang.scale.set(1.1 * sx, 1, 0.7);
			kopf.add(setz(lang, 0, -0.19, 0.062));
		}
	} else if (art === 'zwirbel') {
		schnauzer();
		for (const s of [1, -1]) {
			const z = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.004, 4, 8, Math.PI * 1.3), haar);
			z.rotation.set(0, s > 0 ? 0 : Math.PI, -0.6); kopf.add(setz(z, s * 0.048, -0.031, 0.097));
		}
	}
}

// ---------- Brille ----------
export function baueBrille(kopf, art, sx) {
	if (art === 'keine') return;
	const kb = 0.108 * sx + 0.003, z = 0.109;
	const glas = () => sonderMat('glas', { color: 0x0c0d10, roughness: 0.15, metalness: 0.4 });
	const buegel = (gestell, dick = 0.004) => { for (const s of [1, -1]) kopf.add(setz(kiste(dick, 0.006, 0.105, gestell), s * kb, 0.02, 0.05)); };
	const steg = (gestell, y = 0.034, dick = 0.005) => kopf.add(setz(kiste(kb * 2, dick, dick, gestell), 0, y, z - 0.006));
	const linse = (s, bx, bz, y = 0.012) => { const g = rohr(0.027, 0.027, 0.006, glas(), 12); g.rotation.x = Math.PI / 2; g.scale.set(bx, 1, bz); kopf.add(setz(g, s * 0.041, y, z + 0.002)); };
	if (art === 'brille') {
		const gestell = mat(0x22242a, 0.5); buegel(gestell); steg(gestell);
		for (const s of [1, -1]) kopf.add(setz(new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0035, 5, 14), gestell), s * 0.04, 0.012, z));
	} else if (art === 'rund') {
		const gold = mat(0xd9ad45, 0.35); buegel(gold, 0.0025);
		kopf.add(setz(kiste(0.03, 0.003, 0.003, gold), 0, 0.016, z));
		for (const s of [1, -1]) {
			kopf.add(setz(new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0022, 4, 16), gold), s * 0.038, 0.012, z));
			kopf.add(setz(kiste(kb - 0.058, 0.003, 0.003, gold), s * (0.06 + (kb - 0.06) / 2), 0.014, z - 0.004));
		}
	} else if (art === 'horn') {
		const gestell = mat(0x3a2416, 0.45); buegel(gestell, 0.005); steg(gestell, 0.03, 0.006);
		for (const s of [1, -1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0055, 4, 4), gestell); r.rotation.z = Math.PI / 4; r.scale.set(1.18, 0.95, 1); kopf.add(setz(r, s * 0.041, 0.011, z)); }
	} else if (art === 'sonnenbrille') {
		const gestell = mat(0x22242a, 0.5); buegel(gestell);
		kopf.add(setz(kiste(kb * 2, 0.007, 0.006, gestell), 0, 0.034, z - 0.004));
		for (const s of [1, -1]) linse(s, 1.2, 1);
	} else if (art === 'pilot') {
		const gold = mat(0xd9ad45, 0.35); buegel(gold, 0.0025);
		kopf.add(setz(kiste(kb * 2, 0.003, 0.004, gold), 0, 0.034, z - 0.006)); kopf.add(setz(kiste(0.03, 0.003, 0.003, gold), 0, 0.024, z + 0.002));
		for (const s of [1, -1]) linse(s, 1.22, 1.18, 0.006);
	} else if (art === 'ski') {
		const gurt = rohr(0.1135, 0.1135, 0.034, mat(0x22242a, 0.9), 16, true); gurt.scale.set(sx, 1, 1.03); kopf.add(setz(gurt, 0, 0.014, 0));
		const rahmen = new THREE.Mesh(new THREE.SphereGeometry(0.1145, 12, 3, Math.PI * 0.17, Math.PI * 0.66, Math.PI * 0.36, Math.PI * 0.24), mat(0xf4f4f1, 0.5));
		rahmen.scale.set(sx, 1.14, 1.02); kopf.add(rahmen);
		const scheibe = new THREE.Mesh(new THREE.SphereGeometry(0.1165, 12, 3, Math.PI * 0.2, Math.PI * 0.6, Math.PI * 0.385, Math.PI * 0.19), sonderMat('skiglas', { color: 0xe8791c, roughness: 0.12, metalness: 0.5 }));
		scheibe.scale.set(sx, 1.14, 1.02); kopf.add(scheibe);
	} else if (art === 'monokel') {
		const gold = mat(0xd9ad45, 0.35);
		kopf.add(setz(new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.003, 5, 16), gold), -0.04, 0.012, z - 0.003));
		const kette = rohr(0.0015, 0.0015, 0.11, gold, 4); kette.rotation.z = -0.2; kopf.add(setz(kette, -0.073, -0.04, z - 0.012));
	} else { // 3D-Brille aus Pappe
		const gestell = mat(0xf4f4f1, 0.5); buegel(gestell);
		kopf.add(setz(kiste(kb * 2, 0.05, 0.006, gestell), 0, 0.012, z + 0.001));
		kopf.add(setz(kiste(0.055, 0.032, 0.008, mat(0xd62b2b, 0.3)), -0.041, 0.012, z + 0.002));
		kopf.add(setz(kiste(0.055, 0.032, 0.008, mat(0x1fb5d6, 0.3)), 0.041, 0.012, z + 0.002));
	}
}

// ---------- Kopfbedeckung ----------
// Rückgabe: der Hut, wenn er hoch hinausragt (Partyhut, Zylinder, Krone, Kochmütze), sonst nichts.
export function baueHut(kopf, art, farbe, sx) {
	if (art === 'keiner') return null;
	const stoff = mat(farbe, 0.9), dunkel = mat(toene(farbe, 0.75), 0.9), g = new THREE.Group(); kopf.add(g);
	const halb = (r, b = 16, h = 7, anteil = 0.5, material = stoff) => new THREE.Mesh(new THREE.SphereGeometry(r, b, h, 0, Math.PI * 2, 0, Math.PI * anteil), material);
	const schirm = (r = 0.085, zVor = 0.125, y = 0.03) => { const s = kugel(r, mat(toene(farbe, 0.8), 0.8), 10, 5); s.scale.set(1, 0.07, 1.05); s.rotation.x = 0.12; g.add(setz(s, 0, y, zVor)); };
	if (art === 'cap' || art === 'caprueck') {
		const dom = halb(0.119, 16, 7); dom.scale.set(sx * 1.01, 1.08, 1.04); dom.position.y = 0.022; g.add(dom);
		schirm();
		g.add(setz(kugel(0.012, stoff, 6, 4), 0, 0.152, 0));
		g.rotation.x = -0.14;
		if (art === 'caprueck') { g.rotation.set(0.2, Math.PI, 0); g.position.y = 0.004; }
	} else if (art === 'muetze' || art === 'beanie') {
		const hoch = art === 'muetze' ? 1.22 : 1.12;
		const dom = halb(0.12, 16, 8, 0.55); dom.scale.set(sx * 1.01, hoch, 1.05); g.add(dom);
		const rand = new THREE.Mesh(new THREE.TorusGeometry(0.117, 0.017, 5, 18), mat(toene(farbe, 0.8), 0.95));
		rand.rotation.x = Math.PI / 2; rand.scale.set(sx * 1.01, 1.05, 1.4); g.add(setz(rand, 0, -0.012, 0));
		if (art === 'muetze') g.add(setz(kugel(0.03, mat(toene(farbe, 1.5), 1), 8, 6), 0, 0.165, 0));
		g.rotation.x = -0.27; g.position.y = 0.014;
	} else if (art === 'bucket') {
		g.add(setz(rohr(0.092, 0.113, 0.085, stoff, 16), 0, 0.105, 0));
		g.add(setz(rohr(0.113, 0.168, 0.04, stoff, 16), 0, 0.048, 0));
		g.add(setz(rohr(0.1145, 0.1145, 0.014, mat(toene(farbe, 0.7), 0.9), 16), 0, 0.072, 0));
		g.scale.x = sx / 0.95; g.rotation.x = -0.1;
	} else if (art === 'schieber') {
		const dom = halb(0.12, 16, 6); dom.scale.set(sx * 1.04, 0.72, 1.16); g.add(setz(dom, 0, 0.034, 0.012));
		const rand = rohr(0.1195, 0.118, 0.02, dunkel, 16, true); rand.scale.set(sx * 1.04, 1, 1.12); g.add(setz(rand, 0, 0.026, 0.008));
		schirm(0.07, 0.122, 0.03);
		g.rotation.x = -0.16;
	} else if (art === 'hut' || art === 'cowboy') {
		const cowboy = art === 'cowboy', r = cowboy ? 0.205 : 0.168;
		const geo = new THREE.CylinderGeometry(r, r, 0.008, 20);
		if (cowboy) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 1.5 * p.getX(i) ** 2); geo.computeVertexNormals(); }
		const krempe = new THREE.Mesh(geo, stoff); krempe.scale.z = 1.1; g.add(setz(krempe, 0, 0.068, 0));
		const krone = rohr(0.086, 0.104, cowboy ? 0.115 : 0.1, stoff, 16); krone.scale.z = 1.1; g.add(setz(krone, 0, cowboy ? 0.128 : 0.12, 0));
		const hutband = rohr(0.1045, 0.1065, 0.022, cowboy ? mat(0x3a2416, 0.8) : dunkel, 16, true); hutband.scale.z = 1.1; g.add(setz(hutband, 0, 0.084, 0));
		g.scale.x = sx / 0.95; g.rotation.x = -0.1;
	} else if (art === 'stirnband') {
		const b = rohr(0.1135, 0.1135, 0.032, stoff, 16, true); b.scale.set(sx, 1, 1.04); g.add(setz(b, 0, 0.05, 0));
		g.rotation.x = -0.2;
	} else if (art === 'bauhelm') {
		const dom = halb(0.126, 16, 7); dom.scale.set(sx * 1.02, 1.0, 1.08); g.add(setz(dom, 0, 0.03, 0));
		const grat = halb(0.129, 10, 5); grat.scale.set(0.14, 1.03, 1.07); g.add(setz(grat, 0, 0.03, 0));
		const rand = rohr(0.127, 0.134, 0.012, stoff, 16); rand.scale.set(sx * 1.02, 1, 1.08); g.add(setz(rand, 0, 0.032, 0));
		schirm(0.08, 0.125, 0.03);
		g.rotation.x = -0.12;
	} else if (art === 'krone') {
		const gold = sonderMat('krone', { color: 0xe2b43a, roughness: 0.35, side: THREE.DoubleSide });
		g.add(setz(rohr(0.1, 0.094, 0.05, gold, 12, true), 0, 0, 0));
		for (let i = 0; i < 6; i++) {
			const a = (i / 6) * Math.PI * 2, z = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 4), mat(0xe2b43a, 0.35));
			g.add(setz(z, Math.cos(a) * 0.098, 0.045, Math.sin(a) * 0.098));
			g.add(setz(kugel(0.009, mat(i % 2 ? 0xc8262e : 0x2f7fd6, 0.3), 6, 4), Math.cos(a + 0.52) * 0.099, 0.0, Math.sin(a + 0.52) * 0.099));
		}
		g.scale.x = sx / 0.95; g.position.set(0, 0.107, -0.005); g.rotation.x = -0.08;
	} else if (art === 'kochmuetze') {
		const weiss = mat(0xf7f7f2, 0.9);
		g.add(setz(rohr(0.104, 0.104, 0.1, weiss, 14), 0, 0.125, 0));
		const puff = kugel(0.13, weiss, 12, 8); puff.scale.set(1, 0.48, 1); g.add(setz(puff, 0, 0.19, 0));
		g.scale.x = sx / 0.95; g.rotation.x = -0.08;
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
	return ['partyhut', 'schief', 'krone', 'kochmuetze'].includes(art) ? g : null;
}

// ---------- Hand ----------
// Hängt am Ellbogen-Gelenk (Hand bei y = −0,305). seite: 1 = links. fein = einzelne Finger, sonst ein Block.
export function baueHand(ellbogen, seite, haut, fein) {
	const flaeche = kugel(0.04, haut, 8, 6); flaeche.scale.set(0.55, 1.0, 0.95); ellbogen.add(setz(flaeche, 0, -0.3, 0));
	const beuge = -seite * 0.28; // Finger leicht zum Körper hin gekrümmt
	if (fein) {
		for (let i = 0; i < 4; i++) {
			const lang = i === 0 || i === 3 ? 0.044 : 0.052, fi = rohr(0.0088, 0.0075, lang, haut, 5);
			fi.rotation.z = beuge; ellbogen.add(setz(fi, -seite * 0.006, -0.332 - lang / 2 + 0.006, -0.025 + i * 0.0165));
		}
	} else {
		const block = kiste(0.019, 0.05, 0.064, haut); block.rotation.z = beuge; ellbogen.add(setz(block, -seite * 0.006, -0.35, 0));
	}
	const daumen = rohr(0.0098, 0.0085, 0.042, haut, 5); daumen.rotation.set(-0.55, 0, beuge * 0.6); ellbogen.add(setz(daumen, -seite * 0.012, -0.318, 0.04));
}

// ---------- Schuhe ----------
// Ursprung am Boden unter dem Knöchel, Fußspitze nach +Z. farbe = gewählte Schuhfarbe (Sneaker, High-Tops, Laufschuhe, Boots, Lederschuhe).
export function baueSchuh(art, haut, farbe = 0xf1f1ec, fein = true) {
	const g = new THREE.Group();
	const fuss = (material, hoch = 0, r = 0.05) => {
		const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, 0.16, 3, 10), material);
		o.rotation.x = Math.PI / 2; o.scale.set(1, 1, 0.78); o.position.set(0, 0.066 + hoch, 0.055); g.add(o);
	};
	const sohle = (f, hoch = 0, dick = 0.028) => { const s = rohr(0.054, 0.056, dick, mat(f), 12); s.scale.z = 2.62; g.add(setz(s, 0, dick / 2 + hoch, 0.055)); }; // ovale Sohle
	const hell = new THREE.Color(farbe).getHSL({}).l > 0.7;
	const zweit = hell ? toene(farbe, 0.8) : 0xf1f1ee; // Sohle, Kappe, Schnürung: hell bei dunklem Schuh, etwas dunkler bei hellem
	const socke = () => g.add(setz(rohr(0.047, 0.045, 0.07, mat(0xf4f4f1, 1), 8), 0, 0.125, -0.005));
	const schnuerung = (f, hoch = 0) => {
		if (!fein) { g.add(setz(kiste(0.05, 0.006, 0.09, mat(f)), 0, 0.106 + hoch, 0.08)); return; }
		for (let i = 0; i < 4; i++) g.add(setz(kiste(0.052, 0.007, 0.012, mat(f)), 0, 0.107 + hoch - i * 0.003, 0.045 + i * 0.024));
	};
	const kappe = (f, hoch = 0) => { const k = kugel(0.051, mat(f, 0.6), 8, 6); k.scale.set(1.0, 0.7, 0.9); g.add(setz(k, 0, 0.06 + hoch, 0.142)); };
	if (art === 'fussball') {
		const hoch = 0.018; // Stollen heben den Schuh an
		sohle(0x111111, hoch); fuss(mat(0xff5a1f, 0.7), hoch);
		const stollen = mat(0xe8e8e8, 0.4), schwarz = mat(0x111111);
		for (const [x, z] of [[-0.03, -0.05], [0.03, -0.05], [-0.03, 0.06], [0.03, 0.06], [-0.03, 0.15], [0.03, 0.15]]) g.add(setz(rohr(0.011, 0.008, 0.018, stollen, 5), x, 0.009, z));
		for (const seite of [-1, 1]) for (let i = 0; i < 3; i++) { // drei schwarze Streifen an der Seite
			const streif = kiste(0.004, 0.05, 0.014, schwarz); streif.rotation.x = -0.4; g.add(setz(streif, seite * 0.05, 0.075 + hoch, 0.03 + i * 0.03));
		}
		socke();
	} else if (art === 'boots') {
		const leder = mat(farbe, 0.75), dunkel = hell ? 0x8a7a5c : 0x1a1614;
		sohle(dunkel, 0, 0.034); g.add(setz(kiste(0.104, 0.016, 0.09, mat(dunkel)), 0, 0.008, -0.04)); fuss(leder, 0.006, 0.053);
		g.add(setz(rohr(0.053, 0.052, 0.15, leder, 10), 0, 0.165, -0.005));
		g.add(setz(rohr(0.055, 0.055, 0.02, mat(toene(farbe, 0.7), 0.8), 10), 0, 0.235, -0.005));
		schnuerung(dunkel, 0.007);
		if (fein) for (let i = 0; i < 3; i++) g.add(setz(kiste(0.04, 0.008, 0.008, mat(dunkel)), 0, 0.15 + i * 0.03, 0.05));
	} else if (art === 'gummi') {
		const gummi = mat(0xe8c62e, 0.35);
		sohle(0xc9a81c, 0, 0.034); fuss(gummi, 0.006, 0.053);
		g.add(setz(rohr(0.066, 0.055, 0.27, gummi, 10), 0, 0.225, -0.005));
		g.add(setz(rohr(0.069, 0.069, 0.02, mat(0xc9a81c, 0.4), 10), 0, 0.36, -0.005));
	} else if (art === 'sandalen') { // Tennissocken in Sandalen
		const sock = mat(0xf4f4f1, 1), riemen = mat(0x5a3d22, 0.8);
		sohle(0x5a3d22, 0, 0.022); fuss(sock, -0.004, 0.046);
		g.add(setz(rohr(0.046, 0.044, 0.2, sock, 8), 0, 0.2, -0.005));
		g.add(setz(rohr(0.0475, 0.0475, 0.014, mat(0xc8262e), 8), 0, 0.275, -0.005));
		g.add(setz(rohr(0.0475, 0.0475, 0.014, mat(0x23408f), 8), 0, 0.252, -0.005));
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
	} else if (art === 'barfuss') {
		fuss(haut, -0.03, 0.044);
		if (fein) for (let i = 0; i < 5; i++) g.add(setz(kugel(i === 0 ? 0.014 : 0.0105, haut, 6, 4), 0.032 - i * 0.0165, 0.016, 0.178 - i * 0.007));
	} else if (art === 'halbschuh') {
		const leder = mat(farbe, 0.35), dunkel = hell ? 0x8a7a5c : 0x141210;
		sohle(dunkel, 0, 0.016); g.add(setz(kiste(0.1, 0.02, 0.08, mat(dunkel)), 0, 0.01, -0.045)); fuss(leder, -0.008, 0.047);
		g.add(setz(kiste(0.04, 0.005, 0.05, mat(toene(farbe, 0.7), 0.4)), 0, 0.096, 0.07));
	} else if (art === 'laufschuh') {
		sohle(0xf4f4f1, 0, 0.04); g.add(setz(kiste(0.107, 0.012, 0.2, mat(0x32d4a4, 0.6)), 0, 0.02, 0.02)); // dicke Sohle mit Farbstreifen
		fuss(mat(farbe, 0.8), 0.012); schnuerung(zweit, 0.012);
		if (fein) for (const s of [1, -1]) { const st = kiste(0.004, 0.018, 0.085, mat(0x32d4a4, 0.6)); st.rotation.x = -0.45; g.add(setz(st, s * 0.05, 0.085, 0.045)); }
		g.add(setz(kiste(0.05, 0.04, 0.012, mat(toene(farbe, 0.75))), 0, 0.105, -0.078));
		socke();
	} else { // Sneaker und High-Tops
		const hoch = art === 'hightop';
		sohle(hell ? 0xd9d9d4 : 0xf1f1ee); fuss(mat(farbe, 0.7)); kappe(hoch ? 0xf1f1ee : zweit); schnuerung(zweit);
		g.add(setz(kiste(0.056, 0.03, 0.012, mat(toene(farbe, 0.75))), 0, 0.097, -0.074)); // Fersenlasche
		if (fein) for (const s of [1, -1]) { const st = kiste(0.004, 0.016, 0.075, mat(zweit)); st.rotation.x = -0.5; g.add(setz(st, s * 0.05, 0.072, 0.04)); }
		if (hoch) {
			g.add(setz(rohr(0.052, 0.051, 0.1, mat(farbe, 0.7), 10), 0, 0.14, -0.005));
			g.add(setz(rohr(0.0535, 0.0535, 0.014, mat(zweit), 10), 0, 0.19, -0.005));
			if (fein) for (let i = 0; i < 2; i++) g.add(setz(kiste(0.04, 0.007, 0.008, mat(zweit)), 0, 0.13 + i * 0.03, 0.05));
		} else socke();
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
