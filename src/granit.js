// Granit im Harz (30.12.2026): gemeinsamer Stoff für Blöcke im Wald, in Bächen (harz.js) und die Findlinge auf der Brockenkuppe (brocken_natur.js).
// Aussehen nach Commons-Fotos: kühlgraues, körniges Gestein, helle Krustenflechten, dunkle Risse, im Wald und am Wasser Moos auf den Kuppen.
export function granitShader(fels, fein) {
	const okt = fein ? 1 : 0;
	// Granit aus der Nähe: körniges Gestein, Krustenflechten, Risse und Moos nur auf den Kuppen und in Mulden (vorher glatt wie Seife). Der Moosanteil steckt in der Instanzfarbe (setzeFels).
	fels.onBeforeCompile = sh => {
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFP; varying vec3 vFN; varying float vMoos;')
			.replace('#include <begin_vertex>', `#include <begin_vertex>
			vMoos = 0.0; vFP = position; vFN = normal;
			#ifdef USE_INSTANCING
				vFP = mat3(instanceMatrix) * position + fract(instanceMatrix[3].xyz * 0.137) * 40.0; vFN = mat3(instanceMatrix) * normal;
			#endif
			#ifdef USE_INSTANCING_COLOR
				vMoos = clamp((1.0 - instanceColor.b / instanceColor.g - 0.03 - max(0.0, instanceColor.r / instanceColor.g - 1.04) * 0.8) / 0.32, 0.0, 1.0);
			#endif`);
		sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
			varying vec3 vFP; varying vec3 vFN; varying float vMoos; float gFelsM = 0.0;
			float fH(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
			float fN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
				return mix(mix(mix(fH(i), fH(i + vec3(1, 0, 0)), f.x), mix(fH(i + vec3(0, 1, 0)), fH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(fH(i + vec3(0, 0, 1)), fH(i + vec3(1, 0, 1)), f.x), mix(fH(i + vec3(0, 1, 1)), fH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
			.replace('#include <color_fragment>', `#include <color_fragment>
			float fd = length(vViewPosition), fnah = 1.0 - smoothstep(25.0, 70.0, fd); vec3 fn3 = normalize(vFN);
			float fg = fN(vFP * 2.3), fm = fN(vFP * 6.1 + 4.0), fk = ${okt ? 'fnah > 0.0 ? fN(vFP * 34.0) : 0.5' : '0.5'};
			float fHell = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
			vec3 gestein = vec3(1.02, 1.0, 0.96) * fHell * (0.62 + 0.5 * fg + 0.3 * (fm - 0.5) + 0.34 * (fk - 0.5) * fnah);
			float riss = smoothstep(0.05, 0.0, abs(fN(vFP * vec3(1.7, 2.6, 1.7) + 9.0) - 0.5)) * fnah; gestein *= 1.0 - 0.45 * riss;
			gestein = mix(gestein, vec3(0.42, 0.44, 0.33) * (0.7 + 0.6 * fm), smoothstep(0.6, 0.72, fN(vFP * 4.3 + 21.0)) * 0.55 * clamp(fn3.y + 0.5, 0.0, 1.0)); // Krustenflechten
			gFelsM = vMoos * smoothstep(0.62 - 0.4 * vMoos, 0.86 - 0.3 * vMoos, clamp(fn3.y * 0.62 + 0.18, 0.0, 1.0) + 0.55 * (fg - 0.5) + 0.35 * (fm - 0.5));
			vec3 moosF = mix(vec3(0.035, 0.06, 0.014), vec3(0.13, 0.19, 0.04), clamp(0.55 * fm + 0.6 * fk - 0.1, 0.0, 1.0));
			diffuseColor.rgb = mix(gestein, moosF, gFelsM);`)
			.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
			if (fnah > 0.0) { // Körnung und Moospolster als Unebenheit (Ableitung der Höhe im Bild)
				float hu = fm * 0.05 + ${okt ? 'fk * mix(0.008, 0.02, gFelsM)' : '0.0'} - riss * 0.03 + gFelsM * 0.03;
				vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition), r1 = cross(dpy, normal), r2 = cross(normal, dpx); float de = dot(dpx, r1);
				vec3 gr = sign(de) * (dFdx(hu) * r1 + dFdy(hu) * r2); normal = normalize(mix(normal, normalize(max(abs(de), 1e-7) * normal - gr), fnah * 0.85));
			}`);
	};
	fels.customProgramCacheKey = () => 'harz-granit' + okt;
}
