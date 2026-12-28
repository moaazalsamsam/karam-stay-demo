# Offline cartography

## Governorate boundaries

The simplified polygons in `syria.geojson` come from [geoBoundaries gbOpen for Syria](https://www.geoboundaries.org/api/current/gbOpen/SYR/ADM1/), dataset SYR-ADM1-8384693. The source is the [United Nations Cartographic Section and United Nations Office for the Coordination of Humanitarian Affairs, OCHA ROSC](https://data.humdata.org/dataset/syrian-arab-republic-administrative-boundaries-populated-places), 2017, under [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). See `source.json` for the exact snapshot. Changes include topology-preserving simplification, coordinate rounding and removal of unused metadata.

## Streets and landscape

The derived map data in `atlas.json`, the r, s and b packs, named landmarks and the guest locality references is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and distributed under the [Open Database License, ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The source is [Geofabrik's Syria extract](https://download.geofabrik.de/asia/syria/syria-261224.osm.pbf), 24 December 2026. Streets, water, parks and built-up areas are filtered, simplified and projected to Web Mercator. Some labels are omitted or translated. The viewer uses whole gzip streams in base64 JSON. See the project README for the extraction and decoding steps.

The maps indicate approximate areas for a demonstration. They are unsuitable for navigation and imply no endorsement by the data providers.

## Locality checks

The audit in `tools/location-reference.json` uses OSM administrative relations and residential ways from the same extract. Subdistrict containment in Rif Dimashq and Daraa is cross-checked against the [Syria Subdistrict ADM3 layer](https://services5.arcgis.com/sxdRt5qE3k7Eu13c/arcgis/rest/services/Syria_Subdistrict_ADM3/FeatureServer/0). The second Damascus reference is the [Damascus neighbourhood layer](https://www.arcgis.com/home/item.html?id=0c1ac506b0944309927da6e5f2ece759). The Aleppo checks use the [Aleppo neighbourhood polygons](https://services5.arcgis.com/sxdRt5qE3k7Eu13c/arcgis/rest/services/Aleppo_Neighborhoods_Shapefiles/FeatureServer/0) and [Aleppo Projects neighbourhoods](https://services.arcgis.com/xBXBZdMPLYBteFkx/ArcGIS/rest/services/Aleppo_Projects/FeatureServer/12). The 2016 layers are historical and the Aleppo sources share similar linework. These are QA references outside the site. For informal names, local feature references and enclosing administrative units have weaker precision than matching neighbourhood boundaries.

## Surrounding geography

The backdrop in `context.json` is derived from public-domain [Natural Earth 1:10m physical data](https://www.naturalearthdata.com/downloads/10m-physical-vectors/) and [country boundaries](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/). We clip and simplify the land and islands, lakes, river centre lines and neighbouring borders. We drop Syria’s Natural Earth boundaries. The UNCS/OCHA shapes above still define the Syrian outline, including the Golan in Quneitra. The source URLs, checksums and transformation are in `tools/surroundings.py`.
