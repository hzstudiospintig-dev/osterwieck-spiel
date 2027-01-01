// Embleme im GTA-Stil: erinnern an die echten Marken, sind aber klar abgewandelt (das Spiel ist öffentlich, echte Logos sind
// geschützte Marken – deshalb absichtlich NICHT originalgetreu). Jedes Emblem ist winzige Geometrie (Torus-Bögen, flache
// Scheiben, Balken), die in die Sammler „chrom“ und „trim“ der Nah-Stufe wandert: kein zusätzlicher Zeichenaufruf,
// im Fernmodell gar nicht vorhanden.
//   audi  : vier Ringe, jeder nur zu 3/4 geschlossen (Lücke oben rechts), weiter auseinander als das Original
//   vw    : Chromring, innen nur ein einzelnes „W“ (kein V darüber)
//   bmw   : Plakette in vier Teilen, schwarz/silber statt blau/weiß, um 45° gedreht, ohne Schriftring
//   seat  : eckiges „S“ aus drei versetzten Balken, ohne Rahmen
//   skoda : Ring mit Pfeil nach oben rechts und einem abgesetzten Flügelstrich
//   fornace : (Sportwagen rot) gelbes Wappen, nur ein roter Schrägbalken statt Pferd, unten abgerundet, oben gerade
//   taurino : (Sportwagen gelbgrün) schwarzes Fünfeck, innen zwei goldene Winkel statt Stier
//   pfeiler : (Sportwagen silber) runde goldene Plakette, schwarze Mitte mit Mittelstrich und zwei Schrägstrichen statt Wappentier
//   varg  : (Motorrad) Raute mit Querbalken – siehe moto.js, nur die Maße stehen hier nicht
// Die Bauteile werden in einer Ebene gezeichnet (a = nach rechts vom Betrachter aus, b = nach oben, h = Höhe über der Hülle)
// und dann auf den Treffer der Hülle gelegt (Ort + Normale).
import * as THREE from 'three';

const SILBER = 0xdfe3e8, SCHWARZ = 0x0b0c0e, DUNKEL = 0x121417;

// Gemeinsame Torus-Geometrien: gleiche Maße = ein Objekt (Cache), je Einbau wird nur eine Kopie bewegt
const TORI = new Map();
function torus(R, tube, arc, start, seg) {
	const key = [R, tube, arc, start, seg].join('|');
	let g = TORI.get(key);
	if (!g) {
		g = new THREE.TorusGeometry(R, tube, 4, seg, arc).toNonIndexed();
		g.rotateZ(start); // der Bogen beginnt bei „start“ (Bogenmaß, gegen den Uhrzeigersinn, 0 = rechts)
		TORI.set(key, g);
	}
	return g.clone();
}

// Ebene (a, b, h) → Welt. p = Treffer auf der Hülle, n = Normale; oben = Hochachse des Wagens
function ebene(p, n) {
	const nv = new THREE.Vector3(...n).normalize(), oben = new THREE.Vector3(0, 1, 0);
	oben.addScaledVector(nv, -oben.dot(nv)).normalize();
	const r = new THREE.Vector3().crossVectors(oben, nv).normalize(), u = new THREE.Vector3().crossVectors(nv, r);
	const P = new THREE.Vector3(...p);
	return {
		n: [nv.x, nv.y, nv.z],
		pkt: (a, b, h = 0) => [P.x + r.x * a + u.x * b + nv.x * h, P.y + r.y * a + u.y * b + nv.y * h, P.z + r.z * a + u.z * b + nv.z * h],
		matrix: (a, b, h = 0, dreh = 0) => new THREE.Matrix4().makeBasis(r, u, nv).setPosition(P.x + r.x * a + u.x * b + nv.x * h, P.y + r.y * a + u.y * b + nv.y * h, P.z + r.z * a + u.z * b + nv.z * h)
			.multiply(new THREE.Matrix4().makeRotationZ(dreh)),
	};
}

// Zeichenwerkzeug für ein Emblem. z = { chrom, trim } (die Sammler der Nah-Stufe), m = Maßstab
function werkzeug(E, z, m) {
	const w = {
		// Bogen (Torus): Mitte (a, b), Radius R, Dicke tube, Bogenlänge arc, Beginn start
		bogen(zielName, farbe, a, b, h, R, tube, arc = Math.PI * 2, start = 0) {
			const g = torus(R * m, tube * m, arc, start, arc < Math.PI * 2 ? 14 : 20);
			g.applyMatrix4(E.matrix(a * m, b * m, h * m));
			z[zielName].farbe(farbe).geo(g);
		},
		// Ebenes Vieleck (Eckpunkte gegen den Uhrzeigersinn oder umgekehrt, wird geordnet) als Fächer
		vieleck(zielName, farbe, pts, h) {
			let F = 0; for (let i = 0; i < pts.length; i++) { const q = pts[(i + 1) % pts.length]; F += pts[i][0] * q[1] - q[0] * pts[i][1]; }
			const l = F < 0 ? pts.slice().reverse() : pts, s = z[zielName].farbe(farbe);
			for (let i = 1; i < l.length - 1; i++) for (const q of [l[0], l[i], l[i + 1]]) s.ecke(E.pkt(q[0] * m, q[1] * m, h * m), E.n);
		},
		scheibe(zielName, farbe, a, b, h, R, n = 18) {
			const pts = []; for (let i = 0; i < n; i++) pts.push([a + R * Math.cos(i / n * Math.PI * 2), b + R * Math.sin(i / n * Math.PI * 2)]);
			w.vieleck(zielName, farbe, pts, h);
		},
		// Ausschnitt einer Scheibe (Tortenstück) von w0 bis w1
		torte(zielName, farbe, a, b, h, R, w0, w1, n = 8) {
			const pts = [[a, b]]; for (let i = 0; i <= n; i++) { const t = w0 + (w1 - w0) * i / n; pts.push([a + R * Math.cos(t), b + R * Math.sin(t)]); }
			w.vieleck(zielName, farbe, pts, h);
		},
		// Dicker Linienzug aus lauter Balken (Ecken überlappen leicht, damit keine Lücken bleiben)
		strich(zielName, farbe, pkt, breit, h) {
			for (let i = 0; i < pkt.length - 1; i++) {
				const [x0, y0] = pkt[i], [x1, y1] = pkt[i + 1], dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, ex = ux * breit / 2, ey = uy * breit / 2, nx = -uy * breit / 2, ny = ux * breit / 2;
				w.vieleck(zielName, farbe, [[x0 - ex + nx, y0 - ey + ny], [x1 + ex + nx, y1 + ey + ny], [x1 + ex - nx, y1 + ey - ny], [x0 - ex - nx, y0 - ey - ny]], h);
			}
		},
	};
	return w;
}

const W = Math.PI;
// Die Embleme. Maße in Metern bei Maßstab 1 (vorn). Jedes zeichnet nur flache Teile bis etwa 8 mm Höhe.
const EMBLEME = {
	audi(w) {
		// vier Ringe, jeder offen (Lücke 90° oben rechts), Abstand 0,043 statt der echten knapp 0,037
		for (let i = 0; i < 4; i++) w.bogen('chrom', SILBER, (i - 1.5) * 0.043, 0, 0.003, 0.0235, 0.0042, W * 1.5, W / 2);
	},
	vw(w) {
		w.bogen('chrom', SILBER, 0, 0, 0.003, 0.040, 0.0045);                         // Ring
		w.scheibe('trim', DUNKEL, 0, 0, 0.001, 0.039);                                // dunkler Grund
		w.strich('chrom', SILBER, [[-0.025, 0.021], [-0.0125, -0.018], [0, 0.004], [0.0125, -0.018], [0.025, 0.021]], 0.0085, 0.004); // einzelnes W, kein V darüber
	},
	bmw(w) {
		// vier Viertel um 45° gedreht, schwarz/silber, dünner Ring, kein Schriftring
		for (let i = 0; i < 4; i++) w.torte(i % 2 ? 'chrom' : 'trim', i % 2 ? 0xc3c8ce : SCHWARZ, 0, 0, 0.002, 0.034, W / 4 + i * W / 2, W * 0.75 + i * W / 2, 7);
		w.bogen('chrom', SILBER, 0, 0, 0.003, 0.0355, 0.0035);
	},
	seat(w) {
		// eckiges S: Balken oben (nach rechts versetzt), Diagonale, Balken unten (nach links versetzt)
		w.strich('chrom', SILBER, [[0.032, 0.026], [-0.016, 0.026], [0.016, -0.026], [-0.032, -0.026]], 0.0125, 0.003);
	},
	skoda(w) {
		w.bogen('chrom', SILBER, 0, 0, 0.003, 0.036, 0.0038);
		w.scheibe('trim', DUNKEL, 0, 0, 0.001, 0.035);
		// Pfeil nach oben rechts (Schaft + Spitze) und ein abgesetzter Flügelstrich darunter
		const c = Math.cos(0.7), s = Math.sin(0.7), dr = (a, b) => [a * c - b * s, a * s + b * c];
		w.vieleck('chrom', SILBER, [dr(-0.026, -0.0035), dr(0.006, -0.0035), dr(0.006, 0.0035), dr(-0.026, 0.0035)], 0.004);
		w.vieleck('chrom', SILBER, [dr(0.004, -0.0125), dr(0.03, 0), dr(0.004, 0.0125)], 0.004);
		w.strich('chrom', SILBER, [[-0.026, -0.018], [0.004, -0.012], [0.02, -0.003]], 0.005, 0.004);
	},
	fornace(w) {
		// Wappen: oben gerade, unten rund; gelber Grund, roter Schrägbalken (kein Pferd, keine Schrift)
		const pts = [[-0.03, 0.04], [0.03, 0.04]]; for (let i = 0; i <= 8; i++) { const t = i / 8 * W; pts.push([0.03 * Math.cos(t), -0.01 - 0.05 * Math.sin(t)]); }
		w.vieleck('trim', SCHWARZ, pts.map(([a, b]) => [a * 1.12, b * 1.12 - 0.002]), 0.001);
		w.vieleck('chrom', 0xe3b91c, pts, 0.003);
		w.strich('trim', 0xb3141a, [[-0.02, -0.032], [0.02, 0.026]], 0.011, 0.005);
	},
	taurino(w) {
		// Fünfeck mit Spitze unten; zwei goldene Winkel (nicht der Stier)
		const f = [[-0.034, 0.036], [0.034, 0.036], [0.034, -0.008], [0, -0.05], [-0.034, -0.008]];
		w.vieleck('chrom', 0xcaa23a, f.map(([a, b]) => [a * 1.1, b * 1.1 - 0.002]), 0.001);
		w.vieleck('trim', SCHWARZ, f, 0.003);
		w.strich('chrom', 0xd9b24a, [[-0.022, 0.012], [0, 0.028], [0.022, 0.012]], 0.007, 0.005);
		w.strich('chrom', 0xd9b24a, [[-0.022, -0.012], [0, 0.004], [0.022, -0.012]], 0.007, 0.005);
	},
	pfeiler(w) {
		// Runde Plakette: goldener Ring, dunkle Mitte, senkrechter Strich und zwei Schrägen (kein Pferd, keine Geweihe)
		w.bogen('chrom', 0xcfa63b, 0, 0, 0.003, 0.038, 0.0055);
		w.scheibe('trim', SCHWARZ, 0, 0, 0.001, 0.037);
		w.strich('chrom', 0xcfa63b, [[0, -0.022], [0, 0.024]], 0.006, 0.004);
		w.strich('chrom', 0xcfa63b, [[-0.022, 0.018], [-0.008, -0.012]], 0.006, 0.004);
		w.strich('chrom', 0xcfa63b, [[0.022, 0.018], [0.008, -0.012]], 0.006, 0.004);
	},
	kompass(w) {
		// Geländewagen (29.12.2026): Ring mit schräger Kompassnadel, halb silber, halb rot (kein Stern)
		w.bogen('chrom', SILBER, 0, 0, 0.003, 0.046, 0.0045);
		w.scheibe('trim', DUNKEL, 0, 0, 0.001, 0.045);
		w.vieleck('chrom', SILBER, [[0.011, -0.011], [0.027, 0.027], [-0.011, 0.011]], 0.005);
		w.vieleck('trim', 0xa81a1a, [[0.011, -0.011], [-0.011, 0.011], [-0.027, -0.027]], 0.005);
	},
	gipfel(w) {
		// Pickup (29.12.2026): breites Schild mit zwei Berggipfeln (kein Widderkopf)
		const f = [[-0.062, 0.05], [0.062, 0.05], [0.056, -0.018], [0, -0.058], [-0.056, -0.018]];
		w.vieleck('chrom', SILBER, f.map(([a, b]) => [a * 1.12, b * 1.12]), 0.001);
		w.vieleck('trim', SCHWARZ, f, 0.003);
		w.vieleck('chrom', SILBER, [[-0.044, -0.014], [-0.014, 0.034], [0.012, -0.014]], 0.005);
		w.vieleck('chrom', 0xb4b9bf, [[0.004, -0.014], [0.024, 0.02], [0.045, -0.014]], 0.006);
	},
};
// Höhe der Fläche über der Hülle: so weit nach außen, dass das Emblem über Grill und Heckklappe liegt
export const EMBLEM_VERSATZ = 0.016;
export const EMBLEM_NAMEN = Object.keys(EMBLEME);

// Zeichnet das Emblem „marke“ auf die Hülle (Treffer p mit Normale n). z = { chrom, trim } der Nah-Stufe, m = Maßstab
export function zeichneEmblem(marke, p, n, z, m = 1) {
	const f = EMBLEME[marke]; if (!f) return false;
	f(werkzeug(ebene(p, n), z, m));
	return true;
}
