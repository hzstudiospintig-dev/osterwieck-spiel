# Fremdmaterial und Lizenzen

Stand 04.12.2026. Die Programm-Bibliotheken werden beim Spielen direkt aus dem Netz geladen. Die Weltdaten (Gebäude, Gelände, Luftbild, OpenStreetMap) liegen umgewandelt als Kacheln im öffentlichen Repo der Spielseite.

| Was | Version | Lizenz | Quelle |
|---|---|---|---|
| three.js (3D-Darstellung) | 0.187.0 | MIT | https://github.com/mrdoob/three.js |
| 3d-tiles-renderer (lädt 3D-Kacheln), NASA-AMMOS | 0.5.4 | Apache-2.0 | https://github.com/NASA-AMMOS/3DTilesRendererJS |
| PeerJS (Verbindung zwischen Browsern) | 1.5.5 | MIT | https://github.com/peers/peerjs |
| Draco-Entpacker (von Google gehostet) | 1.5.7 | Apache-2.0 | https://github.com/google/draco |
| Photorealistic 3D Tiles (die Welt) | – | Google Maps Platform, Map Tiles API: nur Anzeige, nichts speichern, Quellenangabe Pflicht | https://developers.google.com/maps/documentation/tile/policies |
| 3D-Gebäudemodell LoD2 Osterwieck (Hausformen, Dächer) | Stand 10/2025 | Datenlizenz Deutschland – Namensnennung 2.0, Vermerk „© GeoBasis-DE / LVermGeo ST“ | https://geodatenportal.sachsen-anhalt.de |
| Geländemodell DGM1 (Höhen, ein Wert je Meter) | Abruf 29.11.2026 | Datenlizenz Deutschland – Namensnennung 2.0, Vermerk „© GeoBasis-DE / LVermGeo ST“ | https://geodatenportal.sachsen-anhalt.de |
| Luftbild DOP20 (Boden, Dachfarben) | Abruf 29.11.2026 | Datenlizenz Deutschland – Namensnennung 2.0, Vermerk „© GeoBasis-DE / LVermGeo ST“ | https://geodatenportal.sachsen-anhalt.de |
| Oberflächenmodell DOM1 (Höhe von Bäumen und Büschen: Oberfläche minus Gelände; im Spiel stecken nur die daraus gemessenen Baumstandorte, Höhen und Kronenbreiten) | Abruf 04.12.2026, Dienst `ows_WCS_ST_DOM1` | Datenlizenz Deutschland – Namensnennung 2.0, Vermerk „© GeoBasis-DE / LVermGeo ST“ | https://www.lvermgeo.sachsen-anhalt.de/de/gdp-dom-bdom-lsa.html |
| OpenStreetMap (Straßen, Beläge, Wasser, Flächen, einzelne Bäume, Hausnummern, Gebäudearten, Laternen) | Abruf 29.11.2026, Zusatz 04.12.2026 | ODbL, Vermerk „© OpenStreetMap-Mitwirkende“ | https://www.openstreetmap.org/copyright |
| Baummodelle „Textured Stylized Trees – May 2020“ von Quaternius (im Spiel: Tree_1, Tree_2, Tree_4, Tree_7, Birch_2, Pine_1, Pine_4, Pine_5 samt Rinden- und Blattbildern, umgewandelt nach `daten/stadt/modelle/baeume.glb`, Bilder auf 256 Bildpunkte verkleinert) | Download 04.12.2026 (itch.io, 11,4 MB) | CC0 1.0 (gemeinfrei, keine Namensnennung nötig); `License.txt` liegt dem Paket bei und wurde gelesen | https://quaternius.itch.io/textured-lowpoly-trees |
| Wikipedia „Liste der Kulturdenkmale in Osterwieck“ (nur als Nachschlagewerk beim Bauen: Adresse, Koordinate und Art je Denkmal → welches Haus Fachwerk bekommt; Text und Bilder der Liste sind nicht im Spiel) | Abruf 04.12.2026 | Text CC BY-SA 4.0; übernommen werden nur Fakten | https://de.wikipedia.org/wiki/Liste_der_Kulturdenkmale_in_Osterwieck |
| Mapillary-Straßenfotos (nur abgeleitete Fassadenfarben je Haus und Laternen-Standorte; die Fotos selbst bleiben lokal und werden nicht weitergegeben) | Abruf 04.12.2026 | Fotos CC BY-SA 4.0 (Mapillary-Bedingungen Abschnitt 3b); über die API bezogene Daten: Quelle „Mapillary“ sichtbar nennen (Abschnitt 11) | https://www.mapillary.com/terms |

Die beiden Vermerke stehen im Spiel unten rechts. Fassaden, Fenster, Dachziegel, Bodenbeläge, Grasbüschel, Büsche und Laternenmasten sind im Code erzeugt. Der glTF-Lader für die Baummodelle gehört zu three.js (MIT).

Figuren und Autos sind selbst im Code gebaut (keine fremden 3D-Modelle, keine Markenlogos). Einzige fremde 3D-Modelle sind die Bäume (siehe Tabelle).
