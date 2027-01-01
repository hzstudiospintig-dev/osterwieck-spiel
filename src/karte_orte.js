// Orte auf der Karte (28.12.2026, Wunsch). DAUERREGEL: Jeder neue Ort, an dem man etwas machen kann, kommt sofort als Zeile hier hinein.
// Nur Orte, an denen man wirklich etwas tun kann (keine Sehenswürdigkeiten, keine privaten Höfe).
//   name  Text auf der Karte · x, z  Spielkoordinaten · art  Zeichen (siehe ZEICHEN) · farbe  Kreisfarbe
//   ab    ab diesem Zoom (Bildpunkte je Meter) erscheint das Zeichen, 0 = immer · nameAb  ab diesem Zoom steht der Name dabei
//   klein geheimer Ort: nur ein winziger Punkt, erst ganz nah herangezoomt (stärkster Zoom der Karte ist 1,8)
// Reihenfolge = Vorrang, wenn sich zwei Namen überdecken würden. Startbogen, Rennstrecken und Ilse-Einstiege zeichnet karte.js selbst.
export const ORTE = [
	{ name: 'Aral Chill', x: -886.4, z: -130.3, art: 'tasse', farbe: '#0b5fc4' },                       // Lobby, Startpunkt, Café (src/aral)
	{ name: 'Tuningwerkstatt Osterwieck', x: -861.0, z: -134.0, art: 'schluessel', farbe: '#d8232a' },  // Tuning-Stelle im Autohaus
	{ name: 'Flugplatz', x: -940, z: -372, art: 'flugzeug', farbe: '#2f8f5b' },                         // Flugzeuge und Hubschrauber (src/flugplatz.js)
	{ name: 'Ruderboote', x: -4444.6, z: -1012.9, art: 'boot', farbe: '#2b86a8' },
	{ name: 'Freibad Osterwieck', x: 703, z: 225, art: 'wellen', farbe: '#1d9fc9', nameAb: 0.09 },
	...[['Freibad Schauen', 589, 2768], ['Ilsestrandbad Wasserleben', 2522, 5510], ['Freibad Hessen', 4843, -5395], ['Freibad Zilly', 8027, 2369], ['Bad am Spring Badersleben', 11748, -1854], ['Ludwigsbad Ilsenburg', -2332, 11863]]
		.map(([name, x, z]) => ({ name, x, z, art: 'wellen', farbe: '#1d9fc9', nameAb: 0.09 })), // schwimmen, rutschen (src/welt_pools.js)
	// Fußballplätze mit Ball (src/fussball.js)
	...[['Osterwieck', -478.9, -262.7], ['Osterwieck', -652.3, -285.9], ['', -3183, -287.8], ['', -3547, 7701.2], ['', -4365.1, -5223.3], ['', -5570.1, -3261.5], ['', -6044.5, 4502.9], ['', -1193.9, 11406.1], ['', -1322, 11597.9], ['', -2173.2, 11261],
		['', 2688.1, 4875.6], ['', 2780.8, 1421.2], ['', 2768.2, 1311.9], ['', 4674, -1645.4], ['', 425.2, 7785], ['', 7984, 2493.5], ['', 8596.6, -1486.8], ['', 12135.3, -2795], ['', 14909.3, -2553.3], ['', 2040.8, 7209.5], ['', 2052.7, 7339]]
		.map(([, x, z]) => ({ name: 'Fußball', x, z, art: 'ball', farbe: '#3c8f3a', ab: 0.03, nameAb: 0.16 })),
	// Snowboard-Strecke Brocken → Ilsenburg (30.12.2026, src/fahrzeuge/snowboard.js): Brettständer am Gipfel, Ziel mit Shuttle in Ilsetal, Shuttle in Ilsenburg
	{ name: 'Snowboard Brocken (Start)', x: -6291, z: 18852, art: 'brett', farbe: '#1f6fb5' },
	{ name: 'Snowboard Ziel Ilsetal', x: -2336, z: 12250, art: 'brett', farbe: '#b0262b', nameAb: 0.04 },
	{ name: 'Zuckerfabrik Schladen (Werksrundgang)', x: -11626, z: -5845, art: 'fabrik', farbe: '#2b4f94', nameAb: 0.04 }, // Rundgang mit Tafeln (src/zuckerfabrik.js)
	// Treffpunkt Wernigerode, Dornbergsweg (31.12.2026, src/wernigerode_treff.js): tanken, Auto waschen, Drive-in, abends Autotreffen
	{ name: 'Aral Wernigerode', x: 5608.7, z: 12565.9, art: 'tasse', farbe: '#0b5fc4', nameAb: 0.04 },
	{ name: 'Mc Donaldo’s Wernigerode', x: 5672.4, z: 12668.3, art: 'tasse', farbe: '#c8102e', nameAb: 0.04 },
	{ name: 'Radauwasserfall', x: -10532, z: 11925, art: 'wellen', farbe: '#1d9fc9', nameAb: 0.05 },
	{ name: 'Baumwipfelpfad Bad Harzburg', x: -10049, z: 11046, art: 'baum', farbe: '#2f7d46', nameAb: 0.05 },
	{ name: 'Brocken-Shuttle Ilsenburg', x: -2318, z: 11870, art: 'brett', farbe: '#2f7d46', nameAb: 0.09 },
	// Bahnhöfe: einsteigen und mitfahren (src/welt_bahnnetz_fahrt.js), rot = Triebwagen, dunkelrot = Dampfzug der Schmalspurbahn
	...[['Bf Hochschule Harz', 3995, 15592, 1], ['Bf Steinerne Renne', 1334, 16704, 1], ['Bf Hasserode', 2505, 16310, 1], ['Bf Ilsenburg', -1795, 10947, 0], ['Bf Westerntor', 5001, 14690, 1], ['Bf Elmowerk', 4266, 14183, 0], ['Bf Darlingerode', 1722, 13108, 0], ['Bf Wernigerode', 5572, 13999, 0], ['Bf Bad Harzburg', -10724, 8991, 0], ['Bf Stapelburg', -2660, 7528, 0], ['Bf Heudeber-Danstedt', 10720, 6686, 0], ['Bf Vienenburg', -10302, 1567, 0], ['Bf Schladen', -11306, -5864, 0], ['Bf Börßum', -10126, -10200, 0]]
		.map(([name, x, z, dampf]) => ({ name, x, z, art: 'zug', farbe: dampf ? '#8c1f1a' : '#d2402f', nameAb: 0.07 })),
	// Geheim: nur ganz nah sichtbar (Wunsch: „so dass man ganz nah ranzoomen muss“)
	{ name: 'Basis', x: -4470.9, z: -1018.6, klein: true, ab: 1.2 },        // Untergrund-Basis, Eingang durch die Schleuse
	{ name: 'Chillspot', x: -4961, z: -4442, klein: true, ab: 1.2 },         // Dreieckshütte am Fallstein, Leiter zu „Wolke 7“
];

// Zeichen in einem Kreis mit Radius 1 (g ist schon verschoben und vergrößert), weiß
const ZEICHEN = {
	tasse(g) { g.fillRect(-0.45, -0.3, 0.7, 0.65); g.lineWidth = 0.13; g.beginPath(); g.arc(0.27, 0, 0.2, -1.4, 1.4); g.stroke(); g.fillRect(-0.55, 0.42, 0.95, 0.11); },
	schluessel(g) { g.save(); g.rotate(0.78); g.fillRect(-0.12, -0.25, 0.24, 0.9); g.beginPath(); g.arc(0, -0.35, 0.33, -0.95, Math.PI + 0.95); g.lineTo(0, -0.33); g.fill(); g.restore(); },
	flugzeug(g) { g.beginPath(); g.moveTo(0, -0.68); g.lineTo(0.12, -0.2); g.lineTo(0.66, 0.1); g.lineTo(0.66, 0.24); g.lineTo(0.11, 0.12); g.lineTo(0.08, 0.42); g.lineTo(0.26, 0.6); g.lineTo(-0.26, 0.6); g.lineTo(-0.08, 0.42); g.lineTo(-0.11, 0.12); g.lineTo(-0.66, 0.24); g.lineTo(-0.66, 0.1); g.lineTo(-0.12, -0.2); g.closePath(); g.fill(); },
	boot(g) { g.beginPath(); g.moveTo(-0.62, 0.05); g.lineTo(0.62, 0.05); g.lineTo(0.38, 0.45); g.lineTo(-0.38, 0.45); g.closePath(); g.fill(); g.lineWidth = 0.12; g.beginPath(); g.moveTo(-0.5, -0.5); g.lineTo(0.15, 0.3); g.moveTo(0.5, -0.5); g.lineTo(-0.15, 0.3); g.stroke(); },
	brett(g) { g.save(); g.rotate(-0.7); g.beginPath(); g.moveTo(-0.62, 0); g.quadraticCurveTo(-0.62, -0.2, -0.4, -0.2); g.lineTo(0.4, -0.2); g.quadraticCurveTo(0.62, -0.2, 0.62, 0); g.quadraticCurveTo(0.62, 0.2, 0.4, 0.2); g.lineTo(-0.4, 0.2); g.quadraticCurveTo(-0.62, 0.2, -0.62, 0); g.fill(); g.fillStyle = '#1f6fb5'; g.fillRect(-0.3, -0.07, 0.14, 0.14); g.fillRect(0.16, -0.07, 0.14, 0.14); g.restore(); },
	fabrik(g) { g.beginPath(); g.moveTo(-0.6, 0.45); g.lineTo(-0.6, -0.1); g.lineTo(-0.25, -0.32); g.lineTo(-0.25, -0.1); g.lineTo(0.1, -0.32); g.lineTo(0.1, -0.1); g.lineTo(0.28, -0.1); g.lineTo(0.32, -0.62); g.lineTo(0.5, -0.62); g.lineTo(0.58, 0.45); g.closePath(); g.fill(); },
	baum(g) { g.beginPath(); g.moveTo(0, -0.68); g.lineTo(0.5, 0.3); g.lineTo(-0.5, 0.3); g.closePath(); g.fill(); g.fillRect(-0.09, 0.3, 0.18, 0.34); },
	wellen(g) { g.lineWidth = 0.16; for (const y of [-0.3, 0.05, 0.4]) { g.beginPath(); g.moveTo(-0.6, y); g.quadraticCurveTo(-0.3, y - 0.32, 0, y); g.quadraticCurveTo(0.3, y + 0.32, 0.6, y); g.stroke(); } },
	zug(g) { g.beginPath(); g.moveTo(-0.38, -0.55); g.lineTo(0.38, -0.55); g.lineTo(0.42, 0.3); g.lineTo(-0.42, 0.3); g.closePath(); g.moveTo(-0.27, -0.4); g.lineTo(-0.27, -0.08); g.lineTo(0.27, -0.08); g.lineTo(0.27, -0.4); g.closePath(); g.fill('evenodd'); g.lineWidth = 0.13; g.beginPath(); g.moveTo(-0.22, 0.34); g.lineTo(-0.42, 0.62); g.moveTo(0.22, 0.34); g.lineTo(0.42, 0.62); g.stroke(); },
	ball(g) { g.beginPath(); g.arc(0, 0, 0.55, 0, 7); g.fill(); g.fillStyle = '#222'; g.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.5708; g.lineTo(Math.cos(a) * 0.24, Math.sin(a) * 0.24); } g.fill(); },
};

// belegt = Liste schon vergebener Textkästen [x0, y0, x1, y1]; frei gibt true zurück und merkt sich den Kasten
const frei = (belegt, k) => { if (belegt.some(b => k[0] < b[2] && k[2] > b[0] && k[1] < b[3] && k[3] > b[1])) return false; belegt.push(k); return true; };

// Zeichnet alle Orte. aufX/aufY: Spielmeter → Bildpunkte, mass: Bildpunkte je Meter, B/H: Bildgröße
export function zeichneOrte(g, { aufX, aufY, mass, B, H, belegt = [] }) {
	const da = []; g.save(); g.textBaseline = 'alphabetic';
	for (const o of ORTE) { const x = aufX(o.x), y = aufY(o.z); if (mass >= (o.ab || 0) && x > -120 && y > -40 && x < B + 120 && y < H + 40) da.push([o, x, y, o.klein ? 2 : o.ab ? 8 : 12]); }
	for (const [, x, y, r] of da) belegt.push([x - r, y - r, x + r, y + r]);
	for (let i = da.length - 1; i >= 0; i--) { // Wichtiges zuletzt = oben
		const [o, x, y, r] = da[i];
		if (o.klein) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill(); continue; }
		g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = o.farbe; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
		g.save(); g.translate(x, y); g.scale(r, r); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = 'round'; ZEICHEN[o.art]?.(g); g.restore();
	}
	g.lineJoin = 'round';
	for (const [o, x, y, r] of da) {
		if (mass < (o.nameAb || 0)) continue;
		const gr = o.klein ? 9 : 13; g.font = `600 ${gr}px system-ui,sans-serif`; const b = g.measureText(o.name).width, h = gr;
		for (const [ax, ay] of [[-b / 2, -r - 5], [r + 5, h * 0.35], [-b / 2, r + h + 2], [-b - r - 5, h * 0.35]]) { // oben, rechts, unten, links
			if (!frei(belegt, [x + ax - 2, y + ay - h, x + ax + b + 2, y + ay + 3])) continue;
			g.textAlign = 'left'; g.lineWidth = o.klein ? 2 : 4; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(o.name, x + ax, y + ay); g.fillStyle = o.klein ? 'rgba(255,255,255,.8)' : '#fff'; g.fillText(o.name, x + ax, y + ay); break;
		}
	}
	g.restore();
}
