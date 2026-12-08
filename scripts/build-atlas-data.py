# /// script
# requires-python = ">=3.10"
# dependencies = ["Pillow>=10,<13", "mapbox-vector-tile>=2.2,<3", "pyproj>=3.6,<4", "pyshp>=2.3,<3"]
# ///
"""Regenerate the atlas assets with `uv run scripts/build-atlas-data.py`.

Elevations are adapted from GSI DEM10B (height in centimetres, sea/no data
encoded as 0x800000). Shorelines follow that mask. Regional water polygons
and road centerlines are clipped and simplified from GSI vector tiles.
Neighborhood buildings use representative GSI footprints and illustrative
heights by GSI class. The roof heights are not survey measurements.

Sources: https://maps.gsi.go.jp/development/ichiran.html#dem
         https://github.com/gsi-cyberjapan/gsimaps-vector-experiment
Terms:   https://www.gsi.go.jp/ENGLISH/page_e30286.html
"""
import argparse
import concurrent.futures
import io
import json
import math
import random
import zipfile
from pathlib import Path
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from PIL import Image, ImageDraw
import shapefile
from pyproj import Transformer
from shapely.ops import polygonize, transform
import mapbox_vector_tile
from shapely import get_parts, line_merge, union_all
from shapely.geometry import LineString, Point, Polygon, box, shape

OUTPUT = Path(__file__).resolve().parents[1] / "public" / "atlas-data"
TILES = Path(tempfile.gettempdir()) / "winter-japan-gsi-tiles"
NO_DATA = -32768
# west, south, east, north, columns, rows, GSI tile level
REGIONS = {
    "japan": (128.4, 30.15, 146.05, 45.68, 321, 345, 7),
    "tokyo": (139.46, 35.47, 140.45, 35.96, 161, 121, 10),
    "yomase": (138.255, 36.692, 138.520, 36.876, 141, 121, 11),
}


def fetch(url):
    for attempt in range(3):
        try:
            request = Request(url, headers={"User-Agent": "JapanWinterItinerary/1.0 (offline terrain preparation)"})
            with urlopen(request, timeout=40) as response:
                return response.read()
        except (HTTPError, URLError, TimeoutError) as exc:
            if getattr(exc, "code", None) == 404 or attempt == 2:
                raise
            time.sleep(2 ** attempt)


def tile(key):
    zoom, x, y = key
    path = TILES / f"{zoom}-{x}-{y}.png"
    if not path.exists():
        url = f"https://cyberjapandata.gsi.go.jp/xyz/dem_png/{zoom}/{x}/{y}.png"
        try:
            path.write_bytes(fetch(url))
        except HTTPError as exc:
            if exc.code == 404:  # No tile for the open ocean.
                return key, None
            raise
    image = Image.open(io.BytesIO(path.read_bytes())).convert("RGB")
    return key, image.load()


def grid(bounds):
    west, south, east, north, cols, rows, zoom = bounds
    world = 256 * 2 ** zoom
    lon = [west + (east - west) * c / (cols - 1) for c in range(cols)]
    lat = [north - (north - south) * r / (rows - 1) for r in range(rows)]
    xs = [int((v + 180) * world / 360) for v in lon]
    ys = [int((1 - math.asinh(math.tan(math.radians(v))) / math.pi) * world / 2) for v in lat]
    keys = {(zoom, x // 256, y // 256) for x in xs for y in ys}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        tiles = dict(pool.map(tile, sorted(keys)))

    heights = []
    for y in ys:
        for x in xs:
            pixels = tiles[zoom, x // 256, y // 256]
            if pixels is None:
                heights.append(NO_DATA)
                continue
            r, g, b = pixels[x % 256, y % 256]
            encoded = (r << 16) | (g << 8) | b
            # GSI's signed 24-bit centimetre encoding reserves 0x800000 for no data.
            if encoded == 0x800000:
                height = NO_DATA
            else:
                height = round((encoded if encoded < 0x800000 else encoded - 0x1000000) / 100)
            heights.append(height)
    return dict(west=west, south=south, east=east, north=north, cols=cols, rows=rows, heights=heights)


def tile_position(lon, lat, zoom):
    n = 2 ** zoom
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def vector_tile(zoom, x, y):
    path = TILES / f"vector-{zoom}-{x}-{y}.pbf"
    if not path.exists():
        url = f"https://cyberjapandata.gsi.go.jp/xyz/experimental_bvmap/{zoom}/{x}/{y}.pbf"
        path.write_bytes(fetch(url))
    # GSI vector tile coordinates are in 4096ths of a tile.
    # Decode y increasing southward, then invert the Web Mercator projection.
    def project(px, py):
        lon = (x + px / 4096) / (2 ** zoom) * 360 - 180
        t = math.pi * (1 - 2 * (y + py / 4096) / (2 ** zoom))
        return lon, math.degrees(math.atan(math.sinh(t)))

    return mapbox_vector_tile.decode(
        path.read_bytes(), default_options={"y_coord_down": True, "transformer": project}
    )


def regional_features(bounds, zoom=10):
    west, south, east, north = bounds[:4]
    x0, y0 = tile_position(west, north, zoom)
    x1, y1 = tile_position(east, south, zoom)
    clip = box(west, south, east, north)
    roads, water = [], []
    for x in range(int(x0), int(x1) + 1):
        for y in range(int(y0), int(y1) + 1):
            layers = vector_tile(zoom, x, y)
            for layer_name, target in [("road", roads), ("waterarea", water)]:
                layer = layers.get(layer_name)
                if not layer:
                    continue
                assert layer["extent"] == 4096
                for feature in layer["features"]:
                    if layer_name == "road" and feature["properties"].get("rdCtg") not in (0, 1):
                        continue
                    geom = shape(feature["geometry"])
                    if not geom.is_valid:
                        geom = geom.buffer(0)
                    piece = geom.intersection(clip)
                    if not piece.is_empty:
                        target.append(piece)
    # Merge tile cuts; simplify to tens of metres for this regional display.
    merged_roads = line_merge(union_all(roads)).simplify(0.0003)
    merged_water = union_all(water).simplify(0.00018)
    def points(line):
        return [[round(x, 5), round(y, 5)] for x, y in line.coords]
    return {
        "roads": [points(line) for line in get_parts(merged_roads)
                  if line.geom_type == "LineString" and line.length > 0.001],
        "water": [[points(polygon.exterior), *(points(ring) for ring in polygon.interiors)]
                  for polygon in get_parts(merged_water)
                  if polygon.geom_type == "Polygon" and polygon.area > 0.0000015],
    }


# Extraction windows around neighborhoods and public destinations. These locate
# collections of existing mapped buildings, not the doors of private lodgings.
CLUSTERS = {
    "tokyo": [
        (139.8193, 35.7243), (139.7976, 35.7176), (139.8107, 35.7101),
        (139.7898, 35.6491), (139.7408, 35.6628), (139.7955, 35.7137),
        (139.5704, 35.6962),
    ],
    "yomase": [
        (138.4342, 36.7842), (138.4564, 36.7840), (138.493, 36.718),
        (138.4628, 36.7329), (138.2897, 36.8525),
    ],
}


def neighborhood_buildings(region):
    # The GSI buildings layer has footprint and class, but no measured height.
    # Give ordinary, reinforced, and high-rise buildings modest class heights.
    heights = {3101: 7, 3102: 14, 3103: 45}
    centers = CLUSTERS[region]
    zoom = 14 if region == "tokyo" else 16
    radius_m = 1050 if region == "tokyo" else 620
    spacing_m = 112 if region == "tokyo" else 65
    metres_lon = 111320 * math.cos(math.radians(centers[0][1]))
    tile_keys = set()
    for lon, lat in centers:
        dx, dy = radius_m / metres_lon, radius_m / 111100
        left, top = tile_position(lon - dx, lat + dy, zoom)
        right, bottom = tile_position(lon + dx, lat - dy, zoom)
        tile_keys.update((x, y) for x in range(int(left), int(right) + 1)
                         for y in range(int(top), int(bottom) + 1))

    # Keep a representative large footprint per display cell. This preserves
    # the street orientations while the larger district view stays readable.
    selected = {}
    for x, y in sorted(tile_keys):
        layer = vector_tile(zoom, x, y).get("building", {})
        for feature in layer.get("features", []):
            height = heights.get(feature["properties"].get("ftCode"))
            if not height or feature["geometry"]["type"] != "Polygon":
                continue
            polygon = shape(feature["geometry"])
            if polygon.is_empty or not polygon.is_valid:
                continue
            lon, lat = polygon.centroid.coords[0]
            if all(math.hypot((lon - cx) * metres_lon, (lat - cy) * 111100) > radius_m
                   for cx, cy in centers):
                continue
            # Keep each buffered tile feature in its centroid’s owning tile.
            tx, ty = tile_position(lon, lat, zoom)
            if (int(tx), int(ty)) != (x, y):
                continue
            cell = (math.floor(lon * metres_lon / spacing_m), math.floor(lat * 111100 / spacing_m))
            area = polygon.area * metres_lon * 111100
            if area < 35 or (cell in selected and area <= selected[cell][0]):
                continue
            ring = [[round(lng, 5), round(la, 5)] for lng, la in
                    polygon.simplify(0.000024).exterior.coords[:-1]]
            if len({tuple(p) for p in ring}) >= 3:
                selected[cell] = (area, {"height": height, "ring": ring})
    buildings = [selected[cell][1] for cell in sorted(selected)]
    return [b for b in buildings if Polygon(b["ring"]).is_valid]


TOKYO_BOARD = (139.55, 35.525, 139.90, 35.756)


def tokyo_gardens(water):
    """Adapted from Tokyo Metropolitan Government's Green Open Data (CC BY).
    https://catalog.data.metro.tokyo.lg.jp/dataset/t000008d2000000024
    Individual trees are illustrative samples inside public park polygons.
    """
    path = TILES / "tokyo-green-parks.zip"
    if not path.exists():
        path.write_bytes(fetch("https://data.storage.data.metro.tokyo.lg.jp/toshiseibi/01_kouenryokuchi.zip"))
    to_japan = Transformer.from_crs(4326, 6677, always_xy=True).transform
    to_lonlat = Transformer.from_crs(6677, 4326, always_xy=True).transform
    board = transform(to_japan, box(*TOKYO_BOARD))
    regions = []
    with zipfile.ZipFile(path) as archive:
        for entry in archive.namelist():
            if not entry.endswith(".shp") or not ("01_都市公園/" in entry or entry.endswith(("国民公園.shp", "海上公園(開園区域).shp", "庭園.shp"))):
                continue
            reader = shapefile.Reader(shp=io.BytesIO(archive.read(entry)))
            for feature in reader.iterShapes(bbox=board.bounds):
                geom = shape(feature.__geo_interface__).buffer(0).intersection(board)
                if geom.area > 16000:
                    regions.append(geom)
    wet = union_all([Polygon(p[0], p[1:]).buffer(0) for p in water])
    rng = random.Random(2812)
    parks, trees = [], []
    for poly in get_parts(union_all(regions).simplify(14)):
        if not isinstance(poly, Polygon) or poly.area < 16000:
            continue
        garden = transform(to_lonlat, poly)
        parks.append([[[round(x,5),round(y,5)] for x,y in ring.coords]
                      for ring in [garden.exterior, *garden.interiors]])
        count = min(42, max(1, round(poly.area / 11500)))
        xx, yy, xx1, yy1 = garden.bounds
        accepted = 0
        for _ in range(count * 20):
            x, y = rng.uniform(xx,xx1),rng.uniform(yy,yy1)
            pt = Point(x, y)
            if garden.contains(pt) and not wet.contains(pt):
                trees.append([round(x,5),round(y,5)])
                accepted += 1
                if accepted == count:
                    break
    return {"parks": parks, "trees": trees}


def tokyo_blocks(existing, roads):
    """Thin generalized GSI building outlines to one representative per 600 m cell."""
    west, south, east, north = TOKYO_BOARD
    zoom = 13
    left, top = tile_position(west, north, zoom)
    right, bottom = tile_position(east, south, zoom)
    cells = {}
    paper = Image.new("RGB", (1900, 1543), "#c5dacd")
    ink = ImageDraw.Draw(paper)
    def pixels(line):
        return [(int((a-west)/(east-west)*paper.width), int((north-b)/(north-south)*paper.height)) for a,b in line]
    # Color real districts enclosed by the road network. Land-use colors are
    # illustrative. Lightly print the surveyed footprint/rail layer over them.
    boundary = box(*TOKYO_BOARD)
    lines = [boundary.boundary]
    lines.extend(LineString(line).intersection(boundary) for line in roads if len(line) >= 2)
    rng = random.Random(1893)
    colors = ["#c6dacd", "#d1dfd8", "#bfd4c5", "#d4e1d0", "#c5d9d3", "#ccddd3"]
    for parcel in polygonize(union_all(lines)):
        if boundary.covers(parcel.representative_point()):
            ink.polygon(pixels(parcel.exterior.coords), fill=rng.choice(colors))
    def cell(lon, lat):
        return (int(lon * 90500 / 600), int(lat * 111100 / 600))
    covered = {cell(*Polygon(b["ring"]).centroid.coords[0]) for b in existing}
    for x in range(int(left), int(right)+1):
        for y in range(int(top), int(bottom)+1):
            layers = vector_tile(zoom, x, y)
            for feature in layers.get("railway",{}).get("features",[]):
                geometry = feature["geometry"]
                if geometry["type"] in ("LineString", "MultiLineString"):
                    paths = [geometry["coordinates"]] if geometry["type"] == "LineString" else geometry["coordinates"]
                    for path in paths:
                        ink.line(pixels(path),fill="#a4bcb6",width=1)
            layer = layers.get("building", {})
            for f in layer.get("features", []):
                if f["geometry"]["type"] != "Polygon":
                    continue
                geom = shape(f["geometry"])
                if not geom.is_valid or geom.is_empty:
                    continue
                ink.polygon(pixels(geom.exterior.coords), fill=rng.choice(("#a5bab2","#aebfb8","#b9c9bd")))
                lon,lat = geom.centroid.coords[0]
                key = cell(lon,lat)
                if key in covered or not (west < lon < east and south < lat < north):
                    continue
                area = geom.area
                if key in cells and area <= cells[key][0]:
                    continue
                ring = [[round(a,5),round(b,5)] for a,b in geom.simplify(0.00004).exterior.coords[:-1]]
                if len(ring) >= 3 and Polygon(ring).is_valid:
                    height = 45 if f["properties"].get("ftCode") == 3103 else 14
                    cells[key] = (area, {"height":height,"ring":ring,"district":True})
    paper.save(OUTPUT / "tokyo-blocks.webp", quality=83, method=5)
    return [cells[key][1] for key in sorted(cells)]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--region", choices=REGIONS, help="Refresh a single region")
    region = parser.parse_args().region
    OUTPUT.mkdir(parents=True, exist_ok=True)
    TILES.mkdir(parents=True, exist_ok=True)
    for name in ([region] if region else REGIONS):
        bounds = REGIONS[name]
        data = grid(bounds)
        if name != "japan":
            data.update(regional_features(bounds))
            data["buildings"] = neighborhood_buildings(name)
        if name == "tokyo":
            data.update(tokyo_gardens(data["water"]))
            data["buildings"].extend(tokyo_blocks(data["buildings"], data["roads"]))
        assert max(data["heights"]) > 10, f"Empty terrain for {name}"
        (OUTPUT / f"{name}.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
        print(f"{name}: {len(data['heights'])} samples, maximum {max(data['heights'])} m", flush=True)
