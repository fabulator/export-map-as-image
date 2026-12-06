// Local preview: render a map from a GPX file without Strava.
// Usage: node renderGpx.js <gpxPath> <width> <height> <urlTemplate> <outPng>
import fs from 'fs';
import { getImage } from './getImage';
import { readGpxPoints } from './readGpxPoints';

(async () => {
    const [, , gpxPath, width, height, urlTemplate, outFile] = process.argv;

    const points = readGpxPoints(fs.readFileSync(gpxPath, 'utf-8'));

    const image = await getImage(points, { width: Number(width), height: Number(height) }, urlTemplate);

    fs.writeFileSync(outFile, image);
})();
