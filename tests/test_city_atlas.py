"""Verify the shared drawing kit against the actual episode without browser or speech calls."""
import subprocess
import unittest
from pathlib import Path


class CityAtlas(unittest.TestCase):
    def test_shared_layers(self):
        subprocess.run(['node', '--input-type=module', '-e', """
            import assert from 'node:assert/strict';
            import {cairo, lettering} from './episodes/cairo-name/animation.mjs';
            globalThis.window = {};
            await import('./engine/city-atlas.js');
            const atlas = window.CityAtlas;
            assert.notEqual(atlas.town(12, 13), atlas.town(12, 13, {fortified:true}));
            const draw = time => {
                const args = {sceneId:'north', time, atlas};
                return cairo(args) + lettering(args);
            };
            const late = draw(9.3);
            assert.match(late, /القاهرة الفاطمية/);
            assert.match(late, /الفسطاط/);
            assert.doesNotMatch(late, /undefined|NaN|Infinity/);
            assert.notEqual(draw(3), late);
            assert.equal(draw(9.3), late);
        """], cwd=Path(__file__).resolve().parents[1], check=True)
