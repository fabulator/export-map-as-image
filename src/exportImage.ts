import fs from 'fs';
import { getImage } from './getImage';
import { getGpxFile } from './getGpxFile';
import { readGpxPoints } from './readGpxPoints';

const exportImage = async () => {
    const [, , activityId, width, height, urlTemplate, file] = process.argv;

    const gpxFile = await getGpxFile(activityId.split(','));

    const points = readGpxPoints(fs.readFileSync(gpxFile, 'utf-8'));

    const image = await getImage(points, { width: Number(width), height: Number(height) }, urlTemplate || undefined);

    // Write next to the target and rename, so a killed export never leaves a half-written PNG in the cache.
    const tmpFile = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, image);
    fs.renameSync(tmpFile, file);
};

(async () => {
    try {
        await exportImage();
    } catch (error) {
        console.error(error);
        process.exit(1);
    }

    // Open sockets or timers must not keep this process around once the image is written.
    process.exit(0);
})();
