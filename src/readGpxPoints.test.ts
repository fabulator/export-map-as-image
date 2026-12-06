import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readGpxPoints } from './readGpxPoints';

const gpx = (body: string) =>
    `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1">${body}</gpx>`;

test('reads lat/lon pairs from the first track segment', () => {
    const xml = gpx('<trk><trkseg><trkpt lat="50.1" lon="14.2"></trkpt><trkpt lat="50.3" lon="14.4"></trkpt></trkseg></trk>');

    assert.deepEqual(readGpxPoints(xml), [
        [50.1, 14.2],
        [50.3, 14.4],
    ]);
});

test('returns no points for a GPX without a track', () => {
    assert.deepEqual(readGpxPoints(gpx('')), []);
});
