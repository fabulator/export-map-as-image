import https from 'https';

import { Image as CanvasImage } from 'canvas';

// A tile server that stops answering must not keep the export process alive forever.
const DOWNLOAD_TIMEOUT_MS = Number(process.env.TILE_TIMEOUT_MS) || 15000;
const MAX_REDIRECTS = 3;

const downloadImage = (src: string, redirects = 0): Promise<Buffer> => {
    return new Promise((resolve, reject) => {
        const request = https.get(src, { timeout: DOWNLOAD_TIMEOUT_MS }, (res) => {
            const status = res.statusCode || 0;

            if (status >= 300 && status < 400 && res.headers.location && redirects < MAX_REDIRECTS) {
                res.resume();
                resolve(downloadImage(new URL(res.headers.location, src).toString(), redirects + 1));
                return;
            }

            if (status !== 200) {
                res.resume();
                reject(new Error(`Tile ${src} answered ${status}`));
                return;
            }

            const data: Uint8Array[] = [];

            res.on('data', (chunk) => {
                data.push(chunk);
            });

            res.on('end', () => {
                resolve(Buffer.concat(data));
            });

            res.on('error', reject);
        });

        request.on('timeout', () => {
            request.destroy(new Error(`Tile ${src} timed out after ${DOWNLOAD_TIMEOUT_MS} ms`));
        });

        request.on('error', reject);
    });
};

// Minimal stand-in for the browser Image that leaflet-image uses to load tiles.
export class Image {
    crossOrigin = '';

    onload?: (this: CanvasImage) => void;

    onerror?: (event: { target: unknown }) => void;

    set src(url: string) {
        this.load(url);
    }

    private async load(url: string) {
        try {
            const image = new CanvasImage();
            image.src = await downloadImage(url);
            this.onload?.apply(image);
        } catch (error) {
            // Without this leaflet-image waits for the tile forever; on error it draws an empty tile.
            console.error(error instanceof Error ? error.message : error);
            this.onerror?.({ target: this });
        }
    }
}
