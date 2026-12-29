"""Which Overture places become Amor date spots, and as what kind (run: python3 -I -m pytest scripts/spots)."""
import os, sys

sys.path.insert(0, os.path.dirname(__file__))
from kinds import kind_for, sittable  # noqa: E402


def tax(*hierarchy):
    return {"primary": hierarchy[-1], "hierarchy": list(hierarchy)}


def test_date_spot_kinds():
    cases = {
        "cafe": "cafe", "coffee_shop": "cafe", "restaurant": "restaurant", "casual_eatery": "eatery",
        "fast_food_restaurant": "eatery", "bar": "bar", "lounge": "lounge", "movie_theater": "cinema",
        "art_gallery": "gallery", "museum": "gallery", "theatre_venue": "theatre",
        "performing_arts_venue": "theatre", "park": "park", "beach": "beach", "shopping_mall": "mall",
    }
    for category, kind in cases.items():
        assert kind_for(category, None) == kind, category


def test_never_a_first_date_spot():
    for category in ["christian_place_of_worship", "religious_organization",
                     "night_club", "parking", None]:
        assert kind_for(category, None) is None, category


def test_grills_from_the_taxonomy():
    assert kind_for("restaurant", tax("food_and_drink", "restaurant", "bar_and_grill_restaurant")) == "grill"
    assert kind_for("restaurant", tax("food_and_drink", "restaurant", "barbecue_restaurant")) == "grill"
    assert kind_for("restaurant", tax("food_and_drink", "restaurant")) == "restaurant"


def test_businesses_that_are_not_places_to_sit():
    assert not sittable("Kome's Kitchen Catering Services")
    assert not sittable("Ajowa Varieties Enterprises")
    assert not sittable("Bukky Foods Ventures Nig Ltd")
    assert sittable("Mathes Grills & Cocktail")
    assert sittable("Terra Kulture")


def test_never_hotels_homes_or_places_of_worship():
    for name in ["Aerol Hotel", "Eko Hotel Roundabout", "House 20 Guest House", "St Michael's Anglican Church",
                 "Yolo apartment and lounge", "Ikoyi Suites", "Palm Lodge", "Central Mosque", "Holy Chapel",
                 "Sunset Motel", "Lekki Apartments"]:
        assert not sittable(name), name
    assert sittable("Crossroads")
    assert sittable("Suya Spot")


def test_hotels_are_their_own_kind():
    # Owner, 2026-12-23: hotels on the date map, as hotels.
    assert kind_for("hotel", None) == "hotel"
    assert kind_for("resort", None) == "hotel"


def test_hotel_names():
    assert sittable("Eko Hotels and Suites", "hotel")
    assert sittable("Transcorp Hilton Abuja", "hotel")
    # Not really hotels: short stays and rooms by the hour.
    for name in ["Sunrise Guest House", "Cozy Motel", "Lekki Short Let Apartments", "Backpackers Hostel"]:
        assert not sittable(name, "hotel"), name
    # Other kinds still never take a hotel's name.
    assert not sittable("Eko Hotel Bar", "bar")


def test_hotel_names_must_look_like_hotels():
    # Overture files some offices and guest houses as hotels.
    assert not sittable("AECC Study Abroad Consultants in Lagos", "hotel")
    assert not sittable("A1guesthouse & Bar", "hotel")
    for name in ["Radisson Blu Anchorage", "Lagos Oriental Hotel", "AXOR Suites Hotel", "La Campagne Tropicana Beach Resort", "Four Points by Sheraton"]:
        assert sittable(name, "hotel"), name


def test_room_listings_are_not_places():
    assert not sittable("BOSS HOTELS SUITES - Standard Double Room", "hotel")
    assert not sittable("Royal Hotel Deluxe King Bedroom", "hotel")
