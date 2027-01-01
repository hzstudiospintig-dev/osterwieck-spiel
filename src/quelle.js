// Woher kommen die Kacheln? (30.12.2026, große Karte) Eine GitHub-Pages-Seite darf 1 GB groß sein, die Welt ist größer. Deshalb liegen online die
// neuen Kacheln auf einer zweiten Seite (Repo osterwieck-kacheln). Welche das sind, sagt daten/stadt/index.json im Feld „teil2“:
//   { ab: Stelle in der Kachel-Liste, ab der die zweite Seite gilt, basis: Adresse mit / am Ende, bildEndung, stand }
// Am PC (server.py) fehlt das Feld, dann liegt alles in daten/stadt/. teil2 ändert nur den Ort der Dateien, nie den Inhalt.
let zwei = null, satz = null, endung = 'jpg', gz = false;
const nr = (i, j) => (i + 512) * 1024 + (j + 512);
export function setzeQuelle(index) {
	endung = index.bildEndung || 'jpg'; gz = !!index.gz; zwei = index.teil2 || null; satz = null;
	if (zwei) { satz = new Set(); for (let n = zwei.ab; n < index.kacheln.length; n++) satz.add(nr(index.kacheln[n][0], index.kacheln[n][1])); }
}
const ort = (i, j) => zwei && satz.has(nr(i, j)) ? zwei : null, stand = q => q && q.stand ? '?v=' + q.stand : '';
export const kachelDatei = (i, j) => { const q = ort(i, j); return `${q ? q.basis : 'daten/stadt/'}k_${i}_${j}.json${gz ? '.gz' : ''}${stand(q)}`; };
export const bodenBild = (i, j, klein) => { const q = ort(i, j); return `${q ? q.basis : 'daten/stadt/'}b_${i}_${j}${klein ? '_k' : ''}.${q?.bildEndung || endung}${stand(q)}`; };
