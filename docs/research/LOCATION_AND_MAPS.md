# Location, maps and date spots: research (2026-11-29)

> Owner's request: make Amor location based. People should be more likely to be shown members near them, and date spots should be suggested in their area. Find every free resource that makes this possible, check it's plausible, and decide where it fits in the plan.

## Verdict: plausible, and it can be done with free tools

Amor already asks everyone for their **area** (onboarding step 3). That is enough to build all of this without tracking anyone's live location, which the spec rules out ("live location of any kind" is out of scope) and which is the main way dating apps leak where people live (see Privacy below).

The one thing that makes Lagos different: **distance in kilometres means little; travel time means everything.** Lekki to Ikeja is about 25 km and can take 30 minutes or 2 hours, and crossing between Island and Mainland is the big divide. So "near you" should mean **"a short trip away"**, measured in minutes between areas, not a GPS radius.

## The design in one picture

```
 You pick your area ──► areas table (centre point, Island/Mainland side)
                           │
   area-to-area travel times (minutes, worked out once, refreshed occasionally)
                           │
   Discover deck: people in your area and short trips away come first;
   filter "up to 30 / 45 / 60 / 90 min away"; cards say "Yaba · ~25 min away"
                           │
   Date spots: venues table (point, area, category, price band, vibe)
   suggested in your area, or "halfway" spots that are fair to both of you
                           │
   Map: MapLibre + free tiles; pins for date spots only, never for people
```

## 1. "People near you" (matching)

| Piece | How | Cost |
|---|---|---|
| Area centre points and Island/Mainland side | Add a centre point (lat/lng) and a `side` to each area. Taken once from OpenStreetMap or drawn by hand; 23 areas today. | Free |
| Area-to-area travel times | A 23×23 table of typical drive minutes. Worked out **once** (then refreshed now and then), never per user or per swipe. Options below. | Free |
| Deck ordering and filter | SQL joins each candidate's area to the viewer's area through the travel-time table: same area first, then shortest trips; a "how far will you go" filter in minutes (30/45/60/90). Nobody is hidden for being far, just shown later (unless the filter excludes them). | Free (Postgres) |
| What cards show | Area name plus a rounded trip time ("Yaba · ~25 min away"), never a distance in metres. | Free |

**Working out travel times (free options):**
- **OSRM** (open source routing, OpenStreetMap roads): run it once on our own machine with the free Nigeria road extract (Geofabrik). No limits, no API key. The public demo server forbids heavy use and can be withdrawn at any time, so it's only fine for a one-off test. ([OSRM usage policy](https://github.com/Project-OSRM/osrm-backend/wiki/API%20Usage%20Policy))
- **openrouteservice** free plan: a 23×23 matrix is a single request (limit 3,500 pairs per request; 500 matrix requests a day on the free plan). Self-hosting removes the limits. ([plans](https://openrouteservice.org/plans/), [restrictions](https://openrouteservice.org/restrictions/))
- Both give **empty-road** times. Lagos rush hour is far slower (news reports and commuter estimates put Mainland → Island at well over an hour at peak; no rigorous study found). So we either apply a rush-hour multiplier and a bridge-crossing penalty, or use one paid-tier call that knows traffic (Google's Routes API matrix; a one-off 529-pair table falls inside Google's free monthly allowance since March 2025). ([Google billing changes](https://developers.google.com/maps/billing-and-pricing/march-2025), [FAQ](https://developers.google.com/maps/billing-and-pricing/faq))

**Making it better:** 23 areas is coarse ("Mainland (other)" covers millions of people). For good "near you" matching, the area list should grow to roughly 50–80 neighbourhoods. GRID3's free Nigeria ward and LGA boundaries (CC BY-SA) can help draw them, but they're operational, not official, and Lagos coverage needs checking. ([GRID3 wards v3](https://ciesin.columbia.edu/news/nigeria-operational-wards-v30-now-available), [GRID3 Nigeria data](https://grid3.org/?p=9343)) **[Needs your approval: the new area list]**

## 2. Date spots in your area

| Piece | How | Cost |
|---|---|---|
| Venues table | Name, point (PostGIS `geography`), area, category (café, restaurant, lounge, art/gallery, cinema, beach, park, rooftop…), price band (₦–₦₦₦₦), vibe tags, public and well-lit (safety), opening hours, source and licence. | Free |
| Where venue data comes from | Imported once from open datasets, then **curated by the venue-admin role** (already in the spec), so only good, safe, public first-date spots are suggested. | Free |
| "Near you" | Spots in your area, or a short trip away. | Free |
| **"Halfway spots"** (new idea) | For a match in Yaba and one in Lekki, suggest spots where neither person travels much longer than the other: minimise the longer of the two trips, using the travel-time table. | Free |
| Fits the date booking already planned | Phase 6 already finds times you're both free; this adds *where*. | Free |

**Free venue data sources:**
- **Foursquare Open Source Places**: 100M+ places worldwide, Apache 2.0, with 1,000+ categories. Delivery changed in 2026 (gated download on Hugging Face, PMTiles on S3). ([announcement](https://foursquare.com/resources/blog/products/foursquare-open-source-places-a-new-foundational-dataset-for-the-geospatial-community/), [access](https://docs.foursquare.com/data-products/docs/access-fsq-os-places), [Hugging Face](https://huggingface.co/datasets/foursquare/fsq-os-places))
- **Overture Maps Places**: free monthly downloads, CDLA Permissive 2.0 / Apache 2.0, no share-alike obligations. ([Places guide](https://docs.overturemaps.org/guides/places), [download](https://registry.opendata.aws/overture/))
- **OpenStreetMap** (via Overpass or a Geofabrik extract): free, but the public Overpass server is for light use (about 10,000 queries/day; heavy or commercial use should self-host), and OSM's ODbL licence has share-alike rules for databases built from it, so an OSM-derived venue list would have to stay openly licensed. ([Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API), [OSM licence FAQ](https://osmfoundation.org/wiki/Licence_and_Legal_FAQ))
- **Google Places** (not free beyond a monthly allowance): best Lagos coverage, but per-request billing and strict rules on storing its data make it a poor base for our own venue list. Useful only for an occasional "check this place still exists".
- **Lagos coverage, measured 2026-12-02 (Overture release 2026-11-18.0, Lagos box 3.10–3.75 E, 6.38–6.72 N):** about 65,700 places, of which about 3,300 are date-spot kinds and about 1,000 are higher-confidence (confidence ≥ 0.7): restaurants ~480, bars and lounges ~230, cafés ~40, cinemas/galleries/museums/theatres ~90, parks and beaches ~65, malls ~90. After dropping registered-business names (catering, services, ventures…) and places more than 3 km from an Amor neighbourhood, **934 spots** were imported. OpenStreetMap and Foursquare couldn't be reached from the build machine and weren't measured; Overture alone is enough to start, with the venue admin curating.

## 3. The map itself

| Piece | Choice | Why |
|---|---|---|
| Map library | **MapLibre GL JS** | Free, open source, fast vector maps on phones and PCs. |
| Map tiles (start) | **OpenFreeMap** | Free, no API key, no request limits on the public instance; attribution required ("© OpenMapTiles, data from OpenStreetMap"). Provided as-is and funded by donations, so we keep a fallback. ([OpenFreeMap](https://openfreemap.org), [terms](https://openfreemap.org/tos/)) |
| Map tiles (fallback / own) | **Protomaps PMTiles**, self-hosted | Cut a Lagos-only file from the free daily planet build with one command (`pmtiles extract … --bbox`), store it in Supabase Storage, serve it as one file. No server, no API key, no third party. Custom styling in Amor's sunset colours. ([Protomaps getting started](https://docs.protomaps.com/guide/getting-started), [Supabase + Protomaps](https://supabase.com/blog/self-host-maps-storage-protomaps)) |
| What is shown | Date-spot pins, your area, a halfway marker | **Never people.** No member is ever a dot on a map. |
| Geocoding (turning addresses into points) | Not needed for members (they pick an area). Venues come with coordinates from the datasets. If ever needed: Geoapify free plan (allows commercial use with attribution, 5 requests/second) or Nominatim (light use only). ([Geoapify pricing](https://geoapify.com/pricing)) | Free |
| Distance maths in the database | **PostGIS** (Supabase supports it): `ST_DWithin` on `geography` points, in metres, index-accelerated. ([ST_DWithin](https://postgis.net/docs/ST_DWithin.html)) | Free |

## 4. Privacy and safety (why area-based is the right call)

- Researchers have repeatedly pinpointed dating-app users from the distances the apps show, by measuring from three places ("trilateration"). In 2024, KU Leuven located users of Badoo, Bumble, Grindr, happn, Hinge and Hily to within a few metres; Hornet users were found even with distance hidden. ([KU Leuven via TechCrunch](https://techcrunch.com/2024/07/31/bumble-and-hinge-allowed-stalkers-to-pinpoint-users-locations-down-to-2-meters-researchers-say), [Check Point](https://research.checkpoint.com/2024/the-illusion-of-privacy-geolocation-risks-in-modern-dating-apps/), [original 2016 paper](https://arxiv.org/pdf/1604.07850))
- Amor avoids this by design: we only know the **area you chose**, so the most anyone can learn is "this person picked Yaba", which they can already see on the profile. Trip times are between area centres and rounded, so moving around can't narrow anyone down.
- No GPS is stored. If we ever offer "use my location to suggest my area", it runs once, on the phone, picks the nearest area, and the coordinates are thrown away. **[Needs your approval]**
- Event check-ins stay code-based with no coordinates (already in the spec).
- New threat-model entry: **T-23 Location inference** (trilateration, area spoofing to reach people elsewhere). Mitigations: area-level only, rounded trip times, no people on maps, area changes limited (e.g. once a week) and logged.

## 5. Where it goes in the plan

| When | What | Why then |
|---|---|---|
| **Phase 3** (Discover deck), new task 0 | Area centres, Island/Mainland side, area-to-area travel-time table; deck ordering by trip time; "how far will you go" filter; "~25 min away" on cards; finer area list | The deck is where "near you" matters, and its ordering is being built then. Doing it now (Phase 2) would add data nothing uses yet. |
| **Phase 6** (Real life) | Venue data count and import, venues table with PostGIS, curation by the venue admin, spots in your area and halfway spots, the map (MapLibre + OpenFreeMap, Protomaps as fallback) | Date booking and venue suggestions are already Phase 6; the map is only needed once there are date spots to show. |
| **Phase 7** (Grow) | Same tables for Abuja and Port Harcourt (new areas, centres, travel times, venues) | The design is per city, so new cities are mostly data. |
| **Phase 2 wrap-up** (now) | Threat-model entry T-21, and this research doc | Costs nothing and records the decision. |

## 6. Costs

Everything above is free: MapLibre, OpenFreeMap, Protomaps, PostGIS, OSRM or openrouteservice for the one-off travel times, and the open venue datasets. The only optional spend is one traffic-aware travel-time table from Google, which fits inside Google's free monthly allowance if done once.

## Decisions (owner, 2026-11-29): yes to all four
1. **Area list grows** from 23 to about 50–80 Lagos neighbourhoods (list to be drafted for approval in Phase 3).
2. **"Use my location once to suggest my area"** is offered as an option; it runs on the phone, picks the nearest area, and the coordinates are never stored or sent.
3. ~~Default "how far will you go": 45 minutes~~ **Changed 2026-11-30:** no distance filter. Closeness isn't a separate feature; it shapes the deck order so people near you come up more often, and everyone in your city can still appear.
4. **Cards show trip times** ("Yaba · ~25 min away"), rounded, between area centres.
