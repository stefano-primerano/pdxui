import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import { createTheme } from '../src/engine/index';

// A theme may restyle a component's default look, never its semantic variants.
//
// The colour of a success, warning or danger variant is information: a quota about to run out or an
// import that failed. `pragmatic` and `pragmatic-gold` painted every `.pdx-progress-bar` with the
// primary, and the rule, being a theme rule, beat the component's `[variant="…"]` rules: the three
// bars of the "Color variants" demo came out in the primary, and nothing turned red. The Pragmatic
// language of the theme engine wrote the same rule into every theme it generates.
//
// Measured in Chromium for every shipped theme and for a theme the engine generates in each
// language: a bar with a semantic variant is painted with that variant's own colour token.

const HARNESS = '/demo/test-harness.html';
const THEMES = readdirSync(fileURLToPath(new URL('../src/themes/', import.meta.url)))
    .filter((f) => f.endsWith('.css'))
    .map((f) => f.replace(/\.css$/, ''));
const VARIANTS = ['success', 'warning', 'danger'] as const;

type Painted = Record<string, { bar: string; token: string }>;

function measure(theme: string): Painted {
    document.documentElement.setAttribute('pdx-theme', theme);
    const track = document.createElement('div');
    track.className = 'pdx-progress';
    document.body.append(track);
    const out: Painted = {};
    for (const v of ['success', 'warning', 'danger']) {
        const bar = document.createElement('div');
        bar.className = 'pdx-progress-bar';
        bar.setAttribute('variant', v);
        track.append(bar);
        const probe = document.createElement('div');
        probe.style.background = `var(--pdx-color-${v})`;
        document.body.append(probe);
        out[v] = { bar: getComputedStyle(bar).backgroundColor, token: getComputedStyle(probe).backgroundColor };
        bar.remove();
        probe.remove();
    }
    track.remove();
    return out;
}

for (const theme of THEMES) {
    test(`${theme}: a progress bar's semantic variants keep their own colour`, async ({ page }) => {
        await page.goto(HARNESS);
        const painted = await page.evaluate(measure, theme);
        for (const v of VARIANTS) {
            expect(painted[v].bar, `${theme}: variant="${v}" is painted with another colour than --pdx-color-${v}`)
                .toBe(painted[v].token);
        }
    });
}

test('a theme the engine generates in the Pragmatic language keeps the semantic variants too', async ({ page }) => {
    const css = createTheme({ name: 'variants-probe', brandColor: '#b45309', language: 'pragmatic' }).toCSS();
    await page.goto(HARNESS);
    await page.addStyleTag({ content: css });
    const painted = await page.evaluate(measure, 'variants-probe');
    for (const v of VARIANTS) {
        expect(painted[v].bar, `generated pragmatic theme: variant="${v}" is painted with another colour`)
            .toBe(painted[v].token);
    }
});
