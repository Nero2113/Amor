"""How Overture place categories map to Amor's spot kinds (None: never suggested for a date)."""
import re

KINDS = {
    "cafe": "cafe", "coffee_shop": "cafe", "tea_room": "cafe",
    "restaurant": "restaurant",
    "casual_eatery": "eatery", "fast_food_restaurant": "eatery", "food_court": "eatery",
    "bar": "bar", "pub": "bar", "cocktail_bar": "bar", "wine_bar": "bar",
    "lounge": "lounge",
    "movie_theater": "cinema", "cinema": "cinema",
    "art_gallery": "gallery", "museum": "gallery",
    "theatre_venue": "theatre", "performing_arts_venue": "theatre",
    "park": "park", "beach": "beach",
    "shopping_mall": "mall",
    # Owner, 2026-12-23: hotels on the date map, as their own kind.
    "hotel": "hotel", "resort": "hotel",
}
GRILL = ("grill", "barbecue", "bbq", "suya")
# Registered business names that are rarely somewhere to sit down with a date.
NOT_A_PLACE = re.compile(r"\b(catering|services?|enterprises?|ventures?|nig(eria)? ltd|limited|ltd|wholesale|supplies|suppliers|distributors?)\b", re.I)
# Never a first-date spot: hotels and homes, places of worship, and road junctions named as places.
NOT_PUBLIC = re.compile(r"\b(hotels?|suites?|guest ?houses?|apartments?|motels?|lodges?|inn|hostels?|churche?s?|mosques?|chapels?|cathedrals?|ministr(y|ies)|parish|roundabouts?|junction)\b", re.I)


def kind_for(basic_category, taxonomy):
    kind = KINDS.get(basic_category or "")
    if kind in ("restaurant", "eatery") and taxonomy:
        words = " ".join([taxonomy.get("primary") or ""] + list(taxonomy.get("hierarchy") or []))
        if any(g in words for g in GRILL):
            return "grill"
    return kind


# For hotels themselves: short stays and rooms by the hour aren't hotels.
NOT_A_HOTEL = re.compile(r"(guest ?houses?|motels?|hostels?|short[- ]?lets?|apartments?|\blodges?\b|\binn\b|\b(bed)?rooms?\b|\bdouble\b|\bking\b|churche?s?|mosques?|chapels?|cathedrals?|ministr(y|ies)|parish|roundabouts?|junction)", re.I)
# A hotel's name says so (Overture also files offices and shops as hotels).
LOOKS_LIKE_A_HOTEL = re.compile(r"\b(hotels?|suites|resorts?|hilton|sheraton|radisson|marriott|intercontinental|novotel|ibis|best western|golden tulip|protea|transcorp|continental)\b", re.I)


def sittable(name, kind=None):
    if not name or NOT_A_PLACE.search(name):
        return False
    if kind == "hotel":
        return bool(LOOKS_LIKE_A_HOTEL.search(name)) and not NOT_A_HOTEL.search(name)
    return not NOT_PUBLIC.search(name)
