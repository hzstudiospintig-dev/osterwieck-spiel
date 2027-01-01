// Wernigerode Altstadt (31.12.2026): Einzelbauten nach Foto (Paket D2) – Fahrer. Jedes Haus: Wände aus dem Grundriss (daten/wernigerode_altstadt.json → einzel), je Wand ein Stil aus
// wernigerode_altstadt_einzel_daten.js (Geschosse, Balkenbild, Fenster, Erdgeschoss), Dach aus den LoD2-Dachflächen (Deckung, Rinnen, Schornsteine), Gauben, Erker, Türme.
import { hash } from './wernigerode_altstadt_bau.js';
import { Wand, geschoss } from './wernigerode_altstadt_wand.js';
import { pts, nrm, dachBau } from './wernigerode_altstadt_teile.js';
import { SPEC } from './wernigerode_altstadt_einzel_daten.js';

// ---------- Wand mit Stil ----------
export function wandBau(W, stil, ctx) {
	const eg0 = stil.sockel ?? 0, tr = W.tmin; let v = 0;
	if (stil.sockel) { W.fuell('stein', stil.sockelFarbe ?? 0xb8ad94, 0, stil.sockel); if (!W.klein && stil.sockelLeiste !== false) { const sp = W.span(stil.sockel + 0.01); if (sp) W.F.box('stein', sp[0], sp[1], stil.sockel - 0.1, stil.sockel + 0.03, 0, 0.1, stil.sockelFarbe ?? 0xb8ad94); } v = stil.sockel; }
	const stock = stil.stock || [], tot = stock.reduce((s, k) => s + (k.h || 0), 0), avail = tr - eg0, fak = tot > 0 ? avail / tot : 1;
	const vs = [];
	const fw = Math.min(1.3, Math.max(0.8, fak));
	const skal = f => { if (!f) return f; const g = o => ({ ...o, ...(o.sill != null ? { sill: o.sill * fw } : {}), ...(o.h != null ? { h: o.h * fw } : {}) }); return { ...g(f), ...(f.pos ? { pos: f.pos.map(g) } : {}) }; };
	for (let i = 0; i < stock.length; i++) { const st = stock[i], v0 = v, v1 = i === stock.length - 1 ? tr : v0 + st.h * fak; v = v1; vs.push([v0, v1]);
		if (v1 - v0 < 0.4) continue; if (v0 >= W.tmax) break;
		const sx = stil.stockAnpassen === false ? st : { ...st, fen: skal(st.fen) };
		if (st.eg && st.egNur) { st.eg(W, v0, v1, ctx); continue; }
		geschoss(W, sx, v0, v1, ctx); if (st.eg) st.eg(W, v0, v1, ctx); }
	// Giebel über der Traufe
	if (W.tmax - tr > 0.5 && stil.giebel) { const gs = stil.giebel; geschoss(W, gs, tr, W.tmax, ctx); }
	else if (W.tmax - tr > 0.5) { const s2 = stock[stock.length - 1] || {}; geschoss(W, { ...s2, krag: 0, fen: null }, tr, W.tmax, ctx); }
	if (stil.nach) stil.nach(W, vs, ctx);
	return vs;
}

// ---------- Haus ----------
function bauHaus(sam, H, sp, o, fern) {
	const flaeche = P => { let a = 0; for (let i = 1; i + 1 < P.length; i++) { const A = P[0], B = P[i], C = P[i + 1], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2]; a += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; } return a; };
	const faces = H.d.map(d => { const P = pts(d); return { P, n: nrm(P), y0: P[0][1], area: flaeche(P) }; });
	const ws = H.w.map((w, i) => ({ w, i })).sort((a, b) => b.w.L - a.w.L), ctx = { H, sp, o, faces, wands: [] };
	const wands = []; let nF = 0;
	for (const { w, i } of ws) {
		const W = new Wand(sam, w, H.g, o.klein || fern); W.idx = i; ctx.wands.push(W);
		const rolle = sp.zu ? sp.zu(w, i, nF, H, Math.min(...w.t.map(q => q[1]))) : (w.fr && w.L >= 4 ? (nF === 0 ? 'A' : 'B') : (w.fr ? 'C' : 'D')); if (w.fr && w.L >= 4) nF++;
		const stil = sp.stile[rolle] || sp.stile.D || sp.stile.A; W.rolle = rolle; wands.push(W);
		if (fern) { W.fuell(stil.fern?.[0] ?? 'gefach', stil.fern?.[1] ?? (stil.stock?.[stil.stock.length - 1]?.gefach ?? 0xe0d4b8), 0, 99); continue; }
		try { wandBau(W, stil, ctx); } catch (e) { console.error('Einzelbau Wand', H.name, i, e); }
	}
	// Dach
	const dach = sp.dach || {}; dachBau(sam, faces, { ...dach, g: H.g, fern, waende: H.w });
	if (!fern && sp.nach) try { sp.nach(sam, H, ctx); } catch (e) { console.error('Einzelbau nach', H.name, e); }
	return ctx;
}
export const WERTE = [];   // Prüfliste je Haus: Wände, Fenster, Türen
export function* baueEinzel(W, nah, fern, DAT, hy, o) {
	WERTE.length = 0; W.altstadtEinzel = WERTE; if (!DAT.einzel) return;
	for (const [key, H] of Object.entries(DAT.einzel)) {
		const sp = SPEC[key]; if (!sp) continue;
		try { const z0 = nah.z; const c = bauHaus(nah, H, sp, { ...o, fern: false }, false); WERTE.push({ haus: key, name: H.name, dreiecke: Math.round((nah.z - z0) / 3), waende: H.w.length, fenster: c.wands.reduce((s, w) => s + w.fenN, 0), tueren: c.wands.reduce((s, w) => s + w.tueN, 0) }); bauHaus(fern, H, sp, { ...o, klein: true, fern: true }, true); } catch (e) { console.error('Einzelbau', key, e); }
		for (const f of H.f) if (f.length >= 6) W.sperren.vieleck(f, { haus: true, oben: H.oben, top: H.oben });
		yield;
	}
}
