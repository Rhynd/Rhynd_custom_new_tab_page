import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { rgbToHsl, hexToHsl, paletteFor } from '../script/theme.js';

describe('theme colour math', () => {
    it('converts RGB and hex to HSL accurately', () => {
        assert.deepEqual(rgbToHsl(0, 0, 0), [0, 0, 0]);
        assert.deepEqual(rgbToHsl(255, 255, 255), [0, 0, 1]);
        assert.deepEqual(rgbToHsl(255, 0, 0), [0, 1, 0.5]);
        assert.deepEqual(rgbToHsl(0, 255, 0), [120, 1, 0.5]);
        assert.deepEqual(rgbToHsl(0, 0, 255), [240, 1, 0.5]);
        assert.deepEqual(hexToHsl('#ff0000'), [0, 1, 0.5]);
    });

    it('derives all theme variables and clamps primary accent lightness', () => {
        const darkInput = paletteFor([200, 0.8, 0.1]);
        const brightInput = paletteFor([200, 0.8, 0.95]);
        const expectedVars = [
            '--primary-accent',
            '--secondary-accent',
            '--surface-color',
            '--hover-color',
            '--sub-hover-color',
            '--text-color-light'
        ];
        assert.deepEqual(Object.keys(darkInput), expectedVars);
        assert.equal(darkInput['--primary-accent'], 'hsl(200 80% 55%)');
        assert.equal(brightInput['--primary-accent'], 'hsl(200 80% 75%)');
    });
});
