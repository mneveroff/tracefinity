"""Tests for per-cutout depth override in stl_generator_manifold."""
from app.models.schemas import BinParams
from app.services.stl_generator_manifold import _resolve_pocket_depth


class TestResolvePocketDepth:
    def test_no_override_uses_global(self):
        bp = BinParams(cutout_depth=20)
        assert _resolve_pocket_depth(None, bp, max_depth=100) == 20.0

    def test_override_takes_precedence(self):
        bp = BinParams(cutout_depth=20)
        assert _resolve_pocket_depth(8, bp, max_depth=100) == 8.0

    def test_override_clamped_to_min(self):
        bp = BinParams(cutout_depth=20)
        assert _resolve_pocket_depth(2, bp, max_depth=100) == 5.0

    def test_override_clamped_to_max(self):
        bp = BinParams(cutout_depth=20)
        assert _resolve_pocket_depth(150, bp, max_depth=100) == 100.0

    def test_global_clamped_to_max(self):
        bp = BinParams(cutout_depth=200)
        assert _resolve_pocket_depth(None, bp, max_depth=50) == 50.0

    def test_insert_height_added_to_global(self):
        bp = BinParams(cutout_depth=20, insert_enabled=True, insert_height=2.5)
        assert _resolve_pocket_depth(None, bp, max_depth=100) == 22.5

    def test_insert_height_added_to_override(self):
        bp = BinParams(cutout_depth=20, insert_enabled=True, insert_height=2.5)
        assert _resolve_pocket_depth(10, bp, max_depth=100) == 12.5

    def test_insert_disabled_ignores_insert_height(self):
        bp = BinParams(cutout_depth=20, insert_enabled=False, insert_height=5.0)
        assert _resolve_pocket_depth(None, bp, max_depth=100) == 20.0

    def test_zero_override_is_clamped_to_min(self):
        bp = BinParams(cutout_depth=20)
        assert _resolve_pocket_depth(0, bp, max_depth=100) == 5.0


def test_recessed_labels_follow_individual_pocket_floors(tmp_path):
    import numpy as np
    import pytest
    import trimesh

    from app.models.schemas import GenerateRequest, TextLabel
    from app.services.polygon_scaler import ScaledPolygon
    from app.services.stl_generator_manifold import ManifoldSTLGenerator

    pockets = [
        ScaledPolygon(str(x), [(x-14, 7), (x+14, 7), (x+14, 35), (x-14, 35)],
                      "slot", depth_override=depth)
        for x, depth in [(21, None), (63, 12), (105, 24)]
    ]
    cfg = GenerateRequest(
        grid_x=4, grid_y=1, height_units=6, cutout_depth=20,
        stacking_lip=False, magnets=False,
        text_labels=[TextLabel(id=str(x), x=x, y=21, text="H", font_size=8,
                               emboss=False, depth=0.8) for x in (21, 63, 105, 147)],
    )
    path = tmp_path / "labels.stl"
    ManifoldSTLGenerator().generate_bin(pockets, cfg, str(path))
    mesh = trimesh.load_mesh(path)
    assert mesh.is_volume
    for x, floor in [(21, 22), (63, 30), (105, 18), (147, 42)]:
        v = mesh.vertices
        letters = v[(abs(v[:, 0] - (x - 84)) < 6) & (abs(v[:, 1]) < 6) & (v[:, 2] > 10)]
        assert np.min(letters[:, 2]) == pytest.approx(floor - 0.8)
        assert np.max(letters[:, 2]) == pytest.approx(floor)
