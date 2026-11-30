import re
from pathlib import Path

from nanjing_data.categories import CATS, NAME2CAT, NOTES, canonical, classify

ROOT = Path(__file__).resolve().parents[2]


def test_classify_respects_area_boxes():
    assert classify('湖南路', 118.770, 32.071) == 'prov'
    assert classify('长江路', 118.779, 32.046) == 'memo'
    assert classify('长江路', 118.671, 32.144) is None   # same name in 浦口 is not the 1930 国府路
    assert classify('不存在路', 118.78, 32.05) is None


def test_combined_osm_name_maps_to_糖坊廊():
    assert canonical('璇子巷 糖坊廊 长乐街') == '糖坊廊'
    assert classify('璇子巷 糖坊廊 长乐街', 118.78, 32.02) == 'craft'


def test_every_road_is_in_exactly_one_category():
    names = [n for _, (_, members) in CATS.items() for n in members.split()]
    assert len(names) == len(set(names)), 'a road name is listed in two categories'
    assert len(NAME2CAT) == len(names)


def test_notes_only_for_known_roads():
    unknown = set(NOTES) - set(NAME2CAT)
    # a few notes describe roads kept out of the groups on purpose (建宁路) or outside the 颐和 box (昆仑路, 天山路)
    assert unknown <= {'建宁路', '昆仑路', '天山路'}, unknown


def test_category_ids_match_the_frontend():
    ts = (ROOT / 'src/config/categories.ts').read_text(encoding='utf-8')
    front = set(re.findall(r"\{ id: '([a-z0-9]+)'", ts))
    assert front == set(CATS), f'only in build: {set(CATS) - front}; only in page: {front - set(CATS)}'
