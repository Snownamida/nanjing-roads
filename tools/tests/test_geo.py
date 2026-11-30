from nanjing_data.geo import area_centroid, assemble_rings, flatten, point_in_ring, project, rdp, ORIGIN


def test_project_origin_is_zero():
    assert project({'lon': ORIGIN[0], 'lat': ORIGIN[1]}) == (0, 0)
    x, y = project({'lon': ORIGIN[0] + 0.01, 'lat': ORIGIN[1] + 0.01})
    assert x > 0 and y < 0  # east is +x, north is −y (canvas orientation)


def test_rdp_drops_collinear_points_and_keeps_corners():
    assert rdp([(0, 0), (5, 0.1), (10, 0)], 1) == [(0, 0), (10, 0)]
    assert rdp([(0, 0), (5, 5), (10, 0)], 1) == [(0, 0), (5, 5), (10, 0)]


def test_rdp_keeps_closed_rings_open_to_area():
    square = [(0, 0), (10, 0), (10, 10), (0, 10), (0, 0)]
    out = rdp(square, 1)
    assert out[0] == out[-1] and abs(area_centroid(out)[0]) == 100


def test_assemble_rings_joins_reversed_segments():
    a = [(0, 0), (10, 0)]
    b = [(10, 10), (10, 0)]          # reversed
    c = [(10, 10), (0, 10), (0, 0)]
    (ring,) = assemble_rings([a, b, c])
    assert ring[0] == ring[-1] and len(ring) == 5


def test_area_centroid_and_point_in_ring():
    sq = [(0, 0), (4, 0), (4, 4), (0, 4)]
    a, cx, cy = area_centroid(sq)
    assert abs(a) == 16 and (cx, cy) == (2, 2)
    assert point_in_ring((1, 1), sq) and not point_in_ring((5, 1), sq)


def test_flatten():
    assert flatten([(1, 2), (3, 4)]) == [1, 2, 3, 4]
