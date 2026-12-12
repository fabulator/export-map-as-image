import { Map } from 'leaflet';
import { importLeaflet } from './importLeaflet';

export const generateImageFromMap = async (map: Map, output?: { height: number; width: number }): Promise<Buffer> => {
    const { leafletImage } = await importLeaflet();

    return new Promise((resolve, reject) => {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-expect-error
        // eslint-disable-next-line promise/prefer-await-to-callbacks
        leafletImage(map, (err?: Error, canvas: HTMLCanvasElement) => {
            if (err) {
                reject(err);
                return;
            }

            // leaflet-image returns a jsdom canvas, so the resized copy has to be one too.
            let result = canvas;

            if (output && (output.width !== canvas.width || output.height !== canvas.height)) {
                result = document.createElement('canvas');
                result.width = output.width;
                result.height = output.height;
                const context = result.getContext('2d');
                context?.drawImage(canvas, 0, 0, output.width, output.height);
            }

            const data = result.toDataURL('image/png').replace(/^data:image\/\w+;base64,/, '');
            resolve(Buffer.from(data, 'base64'));
        });
    });
};
