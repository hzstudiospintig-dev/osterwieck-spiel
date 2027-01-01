// Harz-Boden (31.12.2026): Oberfläche des Bodens ab ca. 420 m ü. NHN – Waldboden, Wollreitgras, Bergheide, Granit.
// Wird in den Boden-Shader von welt_amt.js (baueBoden) hinter SHADER_KORN eingehängt (HARZ_KOPF in den Kopf, HARZ_KORN hinter den Körnungsblock).
// Die Fläche kommt aus dem Luftbild der Kachel (rohB = Farbe vor dem Aufhellen) und der echten Hangneigung (aus der Gelände-Fläche):
//   dunkel + grün = Fichtenwald → Nadelstreu, Moos, Heidelbeere · hell und fahl, nicht grün = Totholz-/Kahlfläche → Wollreitgras (strohfarben)
//   Gipfelhochfläche (über ca. 1000 m) → Borstgras und Heide · sehr hell und blass oder steil → Granit mit Flechten.
// Farben (Bildschirm-Werte) nach Fotos: Nationalpark Harz, Brockenurwald, Totholzflächen, Blockhalden (nur angesehen, nichts gespeichert).
// Alles hängt an hw (0 unter 380 m, 1 über 450 m): außerhalb des Harzes bleibt der Boden bit-genau wie vorher. In der Ferne (ab ~400 m) geht die Fläche
// weich in die Luftbildfarbe über (gedämpft, kein Muster).
export const HARZ_HOEHE = { unten: 380, voll: 450 }; // m ü. NHN

export const HARZ_KOPF = `
uniform sampler2D uWald; // Waldmaske der Kachel (44 × 44, R = Waldanteil, G = Nadelanteil), harz.js waldMaske()
uniform vec3 uHarz; // x = h0 (Höhe der Stadtmitte ü. NHN), y = Detailreichweite (m), z = Granit-Detail 0/1
float hzH(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
// Zellrauschen: x = Abstand zum nächsten Punkt, y = zum zweitnächsten (Blockform, Risse)
vec2 hzVor(vec2 p) {
	vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
		vec2 g = vec2(float(x), float(y)), o = vec2(hzH(i + g), hzH(i + g + 57.3)), r = g + o - f; float d = dot(r, r);
		if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
	}
	return sqrt(vec2(d1, d2));
}
vec3 hzL(vec3 c) { return c * c; } // Bildschirm-Farbe → grob linear
`;

export const HARZ_KORN = `
{
	float yN = vWelt.y + uHarz.x, hw = smoothstep(${HARZ_HOEHE.unten}.0, ${HARZ_HOEHE.voll}.0, yN);
	if (hw > 0.0) {
		vec2 p = vWelt.xz;
		vec4 n1 = texture2D(uRausch, p * 1.9), n2 = texture2D(uRausch, p * 0.43 + 0.31), n3 = texture2D(uRausch, p * 0.097 + 0.67), n5 = texture2D(uRausch, p * 0.031 + 0.2);
		vec3 R = rohB, rs = sqrt(max(R, 0.0));
		float Ls = dot(rs, vec3(0.3, 0.55, 0.15)), mx = max(max(rs.r, rs.g), rs.b), sat = (mx - min(min(rs.r, rs.g), rs.b)) / max(mx, 0.01), gr = rs.g / max(rs.r, 0.004);
		float Lm = Ls;
		#ifdef USE_MAP
		Lm = dot(sqrt(max(textureLod(map, vMapUv, 3.0).rgb, 0.0)), vec3(0.3, 0.55, 0.15));
		#endif
		vec3 nrm = normalize(cross(dFdx(vWelt), dFdy(vWelt)));
		float hang = 1.0 - abs(nrm.y);
		float wi = uWinter, hoch = smoothstep(980.0, 1090.0, yN), nah = 1.0 - smoothstep(uHarz.y * 0.5, uHarz.y, dist);
		// Flächen aus Farbe und Hang
		float wald = 1.0 - smoothstep(0.235, 0.33, Lm);
		float fels = clamp(smoothstep(0.52, 0.70, Ls) * (1.0 - smoothstep(0.09, 0.24, sat)) + smoothstep(0.17, 0.4, hang) * 0.9, 0.0, 1.0);
		float offen = (1.0 - wald) * (1.0 - fels);
		float stroh = offen * (1.0 - smoothstep(1.03, 1.17, gr));      // fahl, nicht grün: Totholz-/Kahlfläche
		float grasig = offen - stroh;
		// Detailrauschen
		float gross = n5.g * 0.6 + n3.g * 0.4, mittel = n2.g, fein = n1.r;
		// --- Waldboden (Fotos Ilsetal, Brockenurwald): unten Buchenlaub rotbraun, in der Fichtenzone Nadelstreu, Moos, Heidelbeere
		float buche = 1.0 - smoothstep(620.0, 800.0, yN);
		vec3 streu = mix(vec3(0.27, 0.185, 0.115), vec3(0.37, 0.26, 0.16), fein * 0.7 + 0.3 * n2.b);
		streu = mix(streu, mix(vec3(0.34, 0.22, 0.14), vec3(0.43, 0.3, 0.19), fein), buche * 0.75);
		vec3 moos = mix(vec3(0.12, 0.21, 0.06), vec3(0.2, 0.34, 0.09), n2.r);
		vec3 beere = vec3(0.19, 0.3, 0.09);
		vec3 wb = mix(streu, moos, smoothstep(0.5, 0.74, gross) * 0.7);
		wb = mix(wb, beere, smoothstep(0.55, 0.82, n2.g * 0.6 + n3.r * 0.5) * 0.5 * (1.0 - buche * 0.6));
		wb *= 0.72 + 0.5 * fein;
		wb = mix(wb, vec3(0.14, 0.1, 0.07), smoothstep(0.78, 0.95, n2.a) * 0.5);
		// --- Wollreitgras / dürres Gras auf Totholzflächen: helles, trockenes Beige-Ocker mit braunen Streuflecken (Fotos Ilsetal, Heinrich-Heine-Weg)
		vec3 reit = mix(vec3(0.56, 0.46, 0.29), vec3(0.68, 0.59, 0.4), wi * 0.5 + 0.5 * mittel);
		reit = mix(reit, vec3(0.38, 0.45, 0.2), (1.0 - wi) * smoothstep(0.58, 0.85, gross) * 0.5);
		reit = mix(reit, vec3(0.33, 0.24, 0.15), smoothstep(0.55, 0.85, n2.b) * 0.6);
		reit *= 0.8 + 0.4 * fein;
		// --- Gipfelhochfläche (Fotos Brockenkuppe): trockenes fahles Gras, grau-grüne Flechten über Granitgrus, rostbraunes Heidekraut, viel nackter Fels
		vec3 borst = mix(vec3(0.5, 0.45, 0.31), vec3(0.62, 0.56, 0.4), mittel);
		borst = mix(borst, vec3(0.44, 0.46, 0.38), smoothstep(0.5, 0.75, n3.b * 0.6 + n5.r * 0.5) * 0.75);   // Rentierflechte, Moos über Grus
		borst = mix(borst, vec3(0.47, 0.3, 0.17), smoothstep(0.52, 0.8, gross) * 0.6);                        // Besenheide, rostbraun
		borst = mix(borst, vec3(0.3, 0.38, 0.16), smoothstep(0.76, 0.92, n2.r) * 0.4 * (1.0 - wi));          // Heidelbeere im Sommer
		borst = mix(borst, vec3(0.52, 0.5, 0.45), smoothstep(0.7, 0.85, n1.b) * 0.5);                        // Grus
		borst *= 0.75 + 0.45 * fein;
		vec3 ofl = mix(reit, borst, hoch);
		// --- Granit (Fotos Höchster Punkt, Ilsestein): kühles Blaugrau, helle gelbgrüne Krustenflechten, rostbraune Flecken, rundliche Blöcke mit Fugen
		vec3 gr0 = mix(vec3(0.43, 0.43, 0.42), vec3(0.58, 0.58, 0.56), n1.g * 0.5 + 0.5 * mittel);
		float riss = 0.0, blockT = 0.5;
		if (fels > 0.02 && uHarz.z > 0.5 && dist < uHarz.y * 1.4) {
			vec2 v = hzVor(p * 0.55 + (n3.rg - 0.5) * 0.9), v2 = hzVor(p * 2.2 + 3.7);
			riss = (1.0 - smoothstep(0.01, 0.07, v.y - v.x)) * 0.45 + (1.0 - smoothstep(0.02, 0.09, v2.y - v2.x)) * 0.25;
			blockT = 0.35 + 0.3 * hzH(floor(p * 0.55) + floor(v * 7.0));
		}
		gr0 *= (0.9 + 0.2 * blockT) * (1.0 - riss * 0.5);
		gr0 = mix(gr0, vec3(0.62, 0.64, 0.42), smoothstep(0.55, 0.8, n2.r * 0.5 + n1.b * 0.4 + 0.1 * n3.g) * 0.55); // helle Flechten
		gr0 = mix(gr0, vec3(0.52, 0.36, 0.24), smoothstep(0.72, 0.9, n3.b) * 0.4 * hoch);                          // Rostflechte am Gipfel
		gr0 = mix(gr0, vec3(0.26, 0.34, 0.15), smoothstep(0.7, 0.9, n3.b) * 0.45 * (1.0 - hoch));                  // Moos unten
		// --- zusammensetzen (Bildschirm-Werte → linear)
		float ws = wald, wst = stroh, wgr = grasig, wf = fels, sum = ws + wst + wgr + wf + 0.0001;
		vec3 boden = (wb * ws + ofl * (wst + wgr * 0.35) + mix(borst, ofl, 0.0) * wgr * 0.65 + gr0 * wf) / sum;
		// Hell-Dunkel des Luftbilds bleibt (Bäume, Steine, Totholz im Bild), aber begrenzt
		float rel = clamp(Ls / max(Lm, 0.05), 0.55, 1.7);
		boden *= mix(1.0, rel, 0.55);
		vec3 nahF = hzL(boden);
		// fern: das Luftbild selbst, gedämpft und mit weniger Aufhellung als sonst im Spiel
		vec3 lp = R * vec3(1.0, 1.0, 0.82) * 1.5; { float l = dot(lp, vec3(0.3, 0.55, 0.15)); lp = mix(vec3(l), lp, 0.78); }
		vec3 harz = mix(nahF, lp, smoothstep(uHarz.y * 0.9, uHarz.y * 5.0, dist) * 0.85);
		diffuseColor.rgb = mix(diffuseColor.rgb, harz, hw);
	}
}`;

// Waldboden überall, wo wirklich Wald steht (Baumdichte der Kachel, harz.js waldMaske), nicht nur im Harz (31.12.2026, Wunsch: „unter Bäumen sieht der Boden wie Sand aus“).
// Läuft vor HARZ_KORN: über 380 m übernimmt der Harz-Boden. Laubwald: Buchen-/Eichenlaub, Zweige, Humus, Moos, einzelne grüne Stellen. Nadelwald: Nadelstreu, Moos, Beeren.
// Rasen (hell, grün im Luftbild) und harte Beläge (Maske) bleiben unberührt. Das Luftbild moduliert die Helligkeit; in der Ferne geht es weich ins (gedämpfte) Luftbild über.
export const WALD_KORN = `
{
	vec2 wuv = (vWelt.xz - uOrt) / 250.0;
	if (wuv.x > -0.02 && wuv.y > -0.02 && wuv.x < 1.02 && wuv.y < 1.02 && distance(vWelt, cameraPosition) < uHarz.y * 6.0) {
		vec4 wn2 = texture2D(uRausch, vWelt.xz * 0.43 + 0.31);
		vec2 wm = texture2D(uWald, wuv + (wn2.rg - 0.5) * 0.03).rg; // Rand mit Rauschen verwackelt (±3,7 m)
		float wf0 = wm.r * (1.0 - smoothstep(380.0, 450.0, vWelt.y + uHarz.x));
		if (wf0 > 0.02) {
			vec3 R = rohB, rs = sqrt(max(R, 0.0)); float Ls = dot(rs, vec3(0.3, 0.55, 0.15)), gr = rs.g / max(rs.r, 0.004);
			float rasen = smoothstep(0.34, 0.45, Ls) * smoothstep(1.08, 1.22, gr);
			float hart = smoothstep(0.35, 0.8, texture2D(uMaske, wuv).r);
			float wf = wf0 * (1.0 - rasen) * (1.0 - hart);
			if (wf > 0.01) {
				vec2 p = vWelt.xz; float dist2 = distance(vWelt, cameraPosition);
				vec4 n1 = texture2D(uRausch, p * 1.9), n3 = texture2D(uRausch, p * 0.097 + 0.67), n4 = texture2D(uRausch, p * 5.3 + 0.1);
				float fein = n1.r, gross = n3.g * 0.6 + wn2.g * 0.4, nadel = wm.g, wi = uWinter;
				// Laubwald: Buchen-/Eichenlaub (beige bis rotbraun), dazwischen dunkler Humus, Zweige, Moos, einzelne grüne Stellen
				vec3 laub = mix(vec3(0.26, 0.2, 0.14), vec3(0.38, 0.3, 0.2), fein * 0.7 + 0.3 * wn2.b);
				laub = mix(laub, vec3(0.46, 0.38, 0.26), smoothstep(0.7, 0.9, n1.b) * 0.5);                 // helles trockenes Laub
				laub = mix(laub, vec3(0.11, 0.08, 0.06), smoothstep(0.55, 0.88, wn2.a) * 0.7);              // Humus
				laub = mix(laub, vec3(0.19, 0.3, 0.09), smoothstep(0.58, 0.84, gross) * 0.5);                // Moos
				laub = mix(laub, vec3(0.24, 0.38, 0.12), smoothstep(0.8, 0.93, n3.r) * 0.6 * (1.0 - wi));    // einzelne grüne Stellen (Sommer)
				laub *= 1.0 - 0.45 * smoothstep(0.93, 0.99, n4.b);                                           // Zweige (dunkle Striche)
				// Nadelwald: Nadelstreu, Moos, Beeren
				vec3 nad = mix(vec3(0.25, 0.17, 0.105), vec3(0.34, 0.24, 0.15), fein * 0.7 + 0.3 * wn2.b);
				nad = mix(nad, vec3(0.12, 0.2, 0.06), smoothstep(0.55, 0.8, gross) * 0.6);
				nad = mix(nad, vec3(0.1, 0.07, 0.05), smoothstep(0.7, 0.92, wn2.a) * 0.55);
				vec3 boden = mix(laub, nad, smoothstep(0.3, 0.7, nadel));
				float Lm = Ls;
				#ifdef USE_MAP
				Lm = dot(sqrt(max(textureLod(map, vMapUv, 3.0).rgb, 0.0)), vec3(0.3, 0.55, 0.15));
				#endif
				boden *= 0.72 + 0.5 * fein; boden *= mix(1.0, clamp(Ls / max(Lm, 0.05), 0.6, 1.5), 0.45);
				vec3 nahF = boden * boden;
				vec3 lp = R * vec3(1.0, 1.0, 0.85) * 1.4; { float l = dot(lp, vec3(0.3, 0.55, 0.15)); lp = mix(vec3(l), lp, 0.8); }
				vec3 wc = mix(nahF, lp, smoothstep(uHarz.y * 0.9, uHarz.y * 5.0, dist2) * 0.85);
				diffuseColor.rgb = mix(diffuseColor.rgb, wc, wf);
			}
		}
	}
}`;
