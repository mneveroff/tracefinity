from pathlib import Path

from app.models.schemas import GenerateRequest
from app.services.stl_generator_manifold import ManifoldSTLGenerator


def test_raise_lip_is_ignored_when_stacking_lip_disabled(tmp_path: Path):
    config = GenerateRequest(
        grid_x=2,
        grid_y=1,
        height_units=4,
        magnets=False,
        stacking_lip=False,
        rim_units=0,
        bed_size=0,
    )
    generator = ManifoldSTLGenerator()

    standard_body, _ = generator.generate_bin([], config, str(tmp_path / "standard.stl"))
    stale_rim_body, _ = generator.generate_bin([], config.model_copy(update={"rim_units": 3}), str(tmp_path / "stale_rim.stl"))

    assert stale_rim_body.volume() == standard_body.volume()


def test_rounded_cutouts_open_both_ends_and_flare_at_lip(tmp_path):
    import numpy as np
    import pytest
    import trimesh

    generator = ManifoldSTLGenerator()
    for size, half_width in [(2, 21), (4, 32)]:
        cfg = GenerateRequest(grid_x=size, grid_y=5, height_units=12, rim_units=6,
                              magnets=False, rounded_end_cutouts=True)
        path = tmp_path / f"ends-{size}.stl"
        generator.generate_bin([], cfg, str(path))
        mesh = trimesh.load_mesh(path)
        assert mesh.is_volume
        assert mesh.bounds[1, 2] == pytest.approx(130.4)
        # The end wall stays closed below the scoop. Both side rails span
        # the full depth, including the eased transition to the top.
        def section(z):
            return mesh.section(plane_origin=[0, 0, z], plane_normal=[0, 0, 1])

        assert all(np.ptp(loop[:, 0]) > 2 * half_width for loop in section(92).discrete)
        # A full-width pocket should meet both rails without a step.
        inner = min(section(92).discrete, key=lambda loop: np.ptp(loop[:, 0]))
        for side in [-1, 1]:
            rail = inner[np.isclose(inner[:, 0], side * (size * 21 - 2.85)), 1]
            assert np.ptp(rail) > 195
        for z in [123, 123.4, 126.9, 130.3]:
            cut = section(z)
            assert len(cut.discrete) == 2
            for path_points in cut.discrete:
                assert np.ptp(path_points[:, 1]) == pytest.approx(209.5, abs=.04)
            # R7 tangent to the straight opening and the top edge.
            flare = 7 - np.sqrt(49 - max(0, z - 123.4) ** 2)
            for sign in [-1, 1]:
                end = cut.vertices[cut.vertices[:, 1] * sign > 104.7, 0]
                assert min(abs(end)) == pytest.approx(half_width + flare, abs=.08)


def test_rounded_end_option_needs_full_raised_rim(tmp_path):
    generator = ManifoldSTLGenerator()
    for options in [dict(rim_units=0), dict(rim_units=3, stacking_lip=False),
                    dict(rim_units=3, partial_bins=True, partial_bins_values=[True, False, True, True])]:
        config = GenerateRequest(**options)
        assert not config.rounded_end_cutouts
        plain, _ = generator.generate_bin([], config, str(tmp_path / "plain.stl"))
        enabled = config.model_copy(update={"rounded_end_cutouts": True})
        other, _ = generator.generate_bin([], enabled, str(tmp_path / "other.stl"))
        assert plain.volume() == other.volume()
