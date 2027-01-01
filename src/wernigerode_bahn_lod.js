// Wernigerode, Paket „bahn“: gemeinsame Daten – LoD2-Hüllen und OSM-Umrisse der Betriebswerke, Werkstätten, Busbahnhof (daten/wernigerode_bahn_lod.json, werkzeug/wr_bahn_lod.py)
// und Kreuzungen Straße/Gleis (daten/wernigerode_bahn_quer.json, werkzeug/wr_bahn_quer.py). Fehlen die Dateien, baut das Paket diese Teile nicht.
let LOD = null, QUER = null;
try { LOD = await (await fetch('daten/wernigerode_bahn_lod.json')).json(); } catch (e) { console.warn('wernigerode_bahn_lod.json fehlt', e.message); }
try { QUER = await (await fetch('daten/wernigerode_bahn_quer.json')).json(); } catch (e) { /* optional */ }
export { LOD, QUER };
export const lodHaus = id => { if (!LOD) return null; for (const l of Object.values(LOD.orte)) { const b = l.find(q => q.id === id); if (b) return b; } return null; };
export const osmRing = name => LOD?.osm?.[name]?.p || null;
export const lodIds = () => LOD ? Object.values(LOD.orte).flat().map(b => b.id) : [];
