import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCasingWeight, getEndpoints, getMarkerRadius, getPadding, getRouteWeight, shouldMergeEndpoints } from './routeStyle';

test('route weight scales with width and is clamped', () => {
    assert.equal(getRouteWeight(400), 3);
    assert.equal(getRouteWeight(768), 4);
    assert.equal(getRouteWeight(1136), 6);
    assert.equal(getRouteWeight(3000), 6);
});

test('casing and marker grow with route weight', () => {
    assert.equal(getCasingWeight(4), 6);
    assert.equal(getMarkerRadius(4), 6);
});

test('padding is 8 % of the shorter side', () => {
    assert.equal(getPadding(400, 300), 24);
    assert.equal(getPadding(1136, 518), 41);
});

test('endpoints need at least two points', () => {
    assert.equal(getEndpoints([]), undefined);
    assert.equal(getEndpoints([[50, 14]]), undefined);
    assert.deepEqual(
        getEndpoints([
            [50, 14],
            [51, 15],
            [52, 16],
        ]),
        { finish: [52, 16], start: [50, 14] },
    );
});

test('endpoints closer than two radii are merged', () => {
    assert.equal(shouldMergeEndpoints({ x: 0, y: 0 }, { x: 5, y: 5 }, 6), true);
    assert.equal(shouldMergeEndpoints({ x: 0, y: 0 }, { x: 30, y: 0 }, 6), false);
});
