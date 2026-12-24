import pytest

from app.geometry import Frame, clusters, label_rotation, middle_member


def test_the_school_point_is_the_centre_of_the_frame():
    frame = Frame(179096.35, 661254.68)
    assert frame.to_map(179096.35, 661254.68) == pytest.approx([2442, 1807], abs=0.1)
    assert (frame.width, frame.height) == (4884.0, 3614.2)


def test_north_is_up_and_squashed():
    frame = Frame(1000, 2000)
    assert frame.to_map(1000 - 330, 2000 + 330) == [0, 0]
    assert frame.to_map(1000 + 330, 2000 - 330) == [frame.width, frame.height]
    assert frame.to_map(1100, 2000)[0] - frame.to_map(1000, 2000)[0] == pytest.approx(740)
    assert frame.to_map(1000, 2000)[1] - frame.to_map(1000, 2100)[1] == pytest.approx(740 * 0.74)


def test_points_chain_into_groups():
    groups = clusters([(0, 0), (5, 0), (10, 0), (40, 0)], 6)
    assert sorted(map(sorted, groups)) == [[0, 1, 2], [3]]
    assert middle_member([(0, 0), (5, 0), (10, 0)]) == 1


def test_a_label_never_reads_upside_down():
    assert label_rotation([0, 0], [10, 10]) == 45
    assert label_rotation([10, 10], [0, 0]) == 45
    assert label_rotation([0, 0], [-10, 10]) == -45
