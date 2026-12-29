"""One-off import of a city's date spots from Overture Maps Places into a seed migration.

Usage (network access to overturemaps-us-west-2.s3.amazonaws.com):
  pip install pyarrow fsspec aiohttp
  python3 -I scripts/spots/import_overture.py [--city lagos|abuja|port-harcourt] [--from city.parquet]
Writes the city's seed migration (see CITIES). Places: Overture Maps Foundation,
licence CDLA Permissive 2.0 (attribution shown on the map).
"""
import argparse, math, os, re, sys, urllib.request

sys.path.insert(0, os.path.dirname(__file__))
from kinds import kind_for, sittable  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RELEASE = "2026-11-18.0"
BUCKET = "https://overturemaps-us-west-2.s3.amazonaws.com"
MIN_CONFIDENCE = 0.7
MAX_KM = 3.0
MIGRATIONS = os.path.join(ROOT, "supabase", "migrations")
# city id: (bbox as lng min/max, lat min/max; seed migration written; heading line)
CITIES = {
    "lagos": ((3.10, 3.75, 6.38, 6.72), "20261204000002_spots_seed.sql", "Phase 6A, task 2: Lagos"),
    "abuja": ((7.00, 7.62, 8.85, 9.20), "20261210000002_spots_abuja.sql", "Phase 7B, task 2: Abuja"),
    "port-harcourt": ((6.88, 7.18, 4.70, 4.95), "20261210000003_spots_port_harcourt.sql", "Phase 7B, task 2: Port Harcourt"),
}
BBOX = CITIES["lagos"][0]


def areas(city):
    """The city's neighbourhood centres, read from the migrations that define them."""
    if city == "lagos":
        sql = open(os.path.join(MIGRATIONS, "20261130000001_areas_travel.sql")).read()
        return [(n, float(a), float(b)) for n, a, b in re.findall(r"\('([^']+)', (\d+\.\d+), (\d+\.\d+), '(?:island|mainland)'\)", sql)]
    sql = open(os.path.join(MIGRATIONS, "20261210000001_cities_data.sql")).read()
    return [(n, float(a), float(b)) for c, n, a, b in re.findall(r"\('([a-z-]+)', '([^']+)', (\d+\.\d+), (\d+\.\d+)\)", sql) if c == city]


def km(lat1, lng1, lat2, lng2):
    x = math.radians(lng2 - lng1) * math.cos(math.radians((lat1 + lat2) / 2))
    return 6371 * math.hypot(x, math.radians(lat2 - lat1))


def read_lagos(cached):
    import pyarrow.parquet as pq
    if cached:
        return pq.read_table(cached)
    import fsspec, pyarrow as pa, pyarrow.compute as pc
    prefix = f"release/{RELEASE}/theme=places/type=place/"
    keys = re.findall(r"<Key>([^<]+\.parquet)</Key>", urllib.request.urlopen(f"{BUCKET}/?list-type=2&prefix={prefix}").read().decode())
    fs = fsspec.filesystem("https", client_kwargs={"trust_env": True})
    x0, x1, y0, y1 = BBOX
    parts = []
    for key in keys:
        f = pq.ParquetFile(fs.open(f"{BUCKET}/{key}", block_size=2**20))
        md = f.metadata
        names = [md.schema.column(i).path for i in range(md.num_columns)]
        ix = {n: names.index(n) for n in ("bbox.xmin", "bbox.ymin", "bbox.xmax", "bbox.ymax")}
        groups = []
        for g in range(md.num_row_groups):
            s = {n: md.row_group(g).column(i).statistics for n, i in ix.items()}
            if all(v is not None and v.has_min_max for v in s.values()) and not (
                s["bbox.xmax"].max < x0 or s["bbox.xmin"].min > x1 or s["bbox.ymax"].max < y0 or s["bbox.ymin"].min > y1):
                groups.append(g)
        if groups:
            t = f.read_row_groups(groups)
            bb = t.column("bbox").combine_chunks()
            x, y = pc.struct_field(bb, "xmin"), pc.struct_field(bb, "ymin")
            parts.append(t.filter(pc.and_(pc.and_(pc.greater_equal(x, x0), pc.less_equal(x, x1)),
                                          pc.and_(pc.greater_equal(y, y0), pc.less_equal(y, y1)))))
    return pa.concat_tables(parts)


def q(s):
    return "null" if s is None else "'" + s.replace("'", "''") + "'"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--city", choices=sorted(CITIES), default="lagos")
    ap.add_argument("--from", dest="cached")
    ap.add_argument("--only", help="keep only this kind (e.g. hotel), appended to --out")
    ap.add_argument("--out", help="write here instead of the city's seed migration (appends with --only)")
    args = ap.parse_args()
    global BBOX
    BBOX, out_name, heading = CITIES[args.city]
    out_path = os.path.join(MIGRATIONS, args.out or out_name)
    known = areas(args.city)
    rows, seen, near = [], set(), {}
    for r in read_lagos(args.cached).to_pylist():
        conf, status = r.get("confidence") or 0, r.get("operating_status")
        name = ((r.get("names") or {}).get("primary") or "").strip()
        kind = kind_for(r.get("basic_category"), r.get("taxonomy"))
        if args.only and kind != args.only:
            continue
        if conf < MIN_CONFIDENCE or status not in (None, "open") or not kind or not sittable(name, kind) or len(name) > 120:
            continue
        lat, lng = r["bbox"]["ymin"], r["bbox"]["xmin"]
        area, dist = min(((n, km(lat, lng, a, b)) for n, a, b in known), key=lambda t: t[1])
        if dist > MAX_KM or r["id"] in seen:
            continue
        # The same place listed twice (same name and area, within ~150 m): keep the first.
        twin = (area, name.lower())
        if any(km(lat, lng, a, b) < 0.15 for a, b in near.get(twin, [])):
            continue
        near.setdefault(twin, []).append((lat, lng))
        seen.add(r["id"])
        addr = (r.get("addresses") or [{}])[0].get("freeform") if r.get("addresses") else None
        rows.append(f"({q(name)}, '{kind}', {q(addr[:200] if addr else None)}, {q(area)}, {lat:.5f}, {lng:.5f}, {q(r['id'])})")
    rows.sort()
    with open(out_path, "a" if args.only else "w") as out:
        if args.only:
            heading = f"{heading.split(': ')[-1]} ({args.only})"
        out.write(f"-- {heading} date spots imported from Overture Maps Places (release {RELEASE}).\n"
                  "-- Places: Overture Maps Foundation, licence CDLA Permissive 2.0. Generated by\n"
                  f"-- scripts/spots/import_overture.py: confidence >= {MIN_CONFIDENCE}, open, a suggestable kind, within\n"
                  f"-- {MAX_KM:g} km of an Amor neighbourhood centre. {len(rows)} spots. Re-run the script to regenerate.\n\n"
                  "insert into public.spots (name, kind, address, area_id, lat, lng, source, source_id)\n"
                  "select v.name, v.kind, v.address, a.id, v.lat, v.lng, 'overture', v.source_id\n"
                  "from (values\n  " + ",\n  ".join(rows) + "\n) as v (name, kind, address, area, lat, lng, source_id)\n"
                  f"join public.areas a on a.city_id = '{args.city}' and a.name = v.area\n"
                  "on conflict (source_id) do nothing;\n")
    print(len(rows), "spots ->", out_path)


if __name__ == "__main__":
    main()
