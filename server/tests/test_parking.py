"""The parked cars: read from files, drawn in map units, and said beside a crossing."""
import json

from app.geometry import Frame
from app.models import ThinkIn
from app.parking import box, cars_at, parking_of
from app.think import think
from tests.conftest import NOFIM
from tests.test_think import ground, place

F = Frame(1000, 1000)


def test_a_school_that_was_not_looked_at_is_not_a_street_without_cars(tmp_path):
    assert cars_at("1", tmp_path) is None and parking_of("1", F, tmp_path).photo is None
    (tmp_path / "2.json").write_text(json.dumps({"photo": 2026, "parked": []}))
    assert parking_of("2", F, tmp_path).photo == 2026
    (tmp_path / "3.json").write_text("{broken")
    assert cars_at("3", tmp_path) is None
    assert cars_at("../2", tmp_path) is None


def test_a_car_is_four_corners_inside_the_frame(tmp_path):
    (tmp_path / "2.json").write_text(json.dumps({"photo": 2026, "parked": [[1000, 1000, 4.5, 1.8, 0.3, 4], [5000, 1000, 4.5, 1.8, 0, 3]]}))
    cars = parking_of("2", F, tmp_path).cars
    assert len(cars) == 1 and len(cars[0]) == 4
    assert abs(box(0, 0, 4.5, 1.8, 0.3).area - 8.1) < 1e-6


def test_cars_beside_a_crossing_are_a_reason_and_far_ones_are_not():
    spot = ground(place("crossing", "c", 900, 1000))
    said = lambda: [w for p in think(spot, ThinkIn(count=12)).picks if p.place.kind == "crossing" for w in p.why if "חונות" in w]
    spot.cars = [box(850, 1000, 4.5, 1.8, 0)]
    assert not said()
    spot.cars = [box(908, 1004, 4.5, 1.8, 0)]
    assert said()


def test_through_the_api(api):
    assert api.get("/api/schools/0/parking").status_code == 404
    assert api.get(f"/api/schools/{NOFIM}/parking").status_code == 200
