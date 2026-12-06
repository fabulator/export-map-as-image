import fs from 'fs';
import { getImage } from './getImage';
import { getGpxFile } from './getGpxFile';
import { readGpxPoints } from './readGpxPoints';

(async () => {
    const [, , activityId, width, height, urlTemplate, file] = process.argv;

    const gpxFile = await getGpxFile(activityId.split(','));

    const points = readGpxPoints(fs.readFileSync(gpxFile, 'utf-8'));

    const image = await getImage(points, { width: Number(width), height: Number(height) }, urlTemplate);

    fs.writeFileSync(file, image as unknown as string);
})();
