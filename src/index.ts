import { fork } from 'child_process';
import crypto from 'crypto';
import { config } from 'dotenv';
import fastify from 'fastify';
import fs from 'fs';
import path from 'path';
import { pino } from 'pino';
import { ApiScope } from 'strava-api-handler';
import { createExportQueue, QueueFullError } from './exportQueue';
import { getGpxFile } from './getGpxFile';
import { STYLE_VERSION } from './routeStyle';
import { api, tokenService } from './services';

config();

if (!process.env.STRAVA_RETURN_URL || !process.env.CACHE_DIRECTORY) {
    throw new Error('Invalid .env variables.');
}

const logger = pino();

// @ts-expect-error Tohle řešit nebudu
export const app = fastify({ logger, maxParamLength: 200 });

// Each export is a separate node process with jsdom, Leaflet and canvas (~100 MB),
// so only a few may run at once and none may run for ever.
const exportQueue = createExportQueue({
    concurrency: Number(process.env.MAX_CONCURRENT_EXPORTS) || 2,
    maxQueued: Number(process.env.MAX_QUEUED_EXPORTS) || 20,
});
const EXPORT_TIMEOUT_MS = Number(process.env.EXPORT_TIMEOUT_MS) || 90000;

const runExport = (args: string[]) =>
    new Promise<void>((resolve) => {
        const child = fork(path.resolve(__dirname, './exportImage.js'), args);

        const timeout = setTimeout(() => {
            logger.error({ args }, `Map export timed out after ${EXPORT_TIMEOUT_MS} ms, killing it`);
            child.kill('SIGKILL');
        }, EXPORT_TIMEOUT_MS);

        child.on('error', (error) => {
            logger.error(error);
        });

        child.on('exit', (code, signal) => {
            clearTimeout(timeout);
            if (code !== 0) {
                logger.error({ args, code, signal }, 'Map export failed');
            }
            resolve();
        });
    });

app.get<{ Params: { activityId: string; height: string; width: string }; Querystring: { urlTemplate?: string } }>('/export/:activityId', {
    handler: async (request, reply) => {
        const { activityId } = request.params;

        const file = await getGpxFile(activityId);

        reply.header('Content-Disposition', 'attachment; filename=export.gpx');
        reply.header('Content-Type', 'application/gpx+xml');

        return fs.readFileSync(file);
    },
});

app.get<{ Params: { activityId: string; height: string; width: string }; Querystring: { urlTemplate?: string } }>(
    '/activity/:activityId/width/:width/height/:height.png',
    {
        handler: async (request, reply) => {
            const token = await tokenService.get();
            if (token) {
                api.setAccessToken(token.access_token);
            }

            const { activityId, height, width } = request.params;
            const urlTemplate = request.query.urlTemplate || process.env.TEMPLATE;

            const cacheKey = crypto
                .createHash('md5')
                .update(`${activityId}${height}${width}${urlTemplate || ''}v${STYLE_VERSION}`)
                .digest('hex');

            const file = path.resolve(process.env.CACHE_DIRECTORY as string, `${cacheKey}.png`);

            if (fs.existsSync(file)) {
                reply.header('Content-Type', 'image/png');
                return fs.readFileSync(file);
            }

            try {
                await exportQueue.run(cacheKey, () => runExport([activityId, width, height, urlTemplate || '', file]));
            } catch (error) {
                if (error instanceof QueueFullError) {
                    request.log.warn(exportQueue.stats(), error.message);
                    reply.header('Retry-After', '30');
                    reply.code(503);
                    return error.message;
                }
                throw error;
            }

            if (fs.existsSync(file)) {
                reply.header('Content-Type', 'image/png');
                return fs.readFileSync(file);
            }

            throw new Error('Export failed');
        },
    },
);

app.get('/strava/login', {
    handler: () => api.getLoginUrl(process.env.STRAVA_RETURN_URL as string, [ApiScope.ACTIVITY_READ_ALL]),
});

app.get<{ Querystring: { code: string } }>('/strava/authorize', {
    handler: async (request) => {
        const { code } = request.query;

        const stravaToken = await api.requestAccessToken(code);

        const token = {
            ...stravaToken,
            expireDate: new Date(stravaToken.expires_at * 1000).toISOString(),
        };

        await tokenService.set(token);

        return token.athlete.id;
    },
});

(async () => {
    await app.listen({ port: Number(process.env.PORT) || 3005, host: '0.0.0.0' });
})();

const close = async (signal: string) => {
    logger.info(`${signal} signal received.`);

    if (signal === 'SIGINT') {
        process.exit(0);
    }

    await app.close();

    process.exit(0);
};

process.on('SIGTERM', close);
process.on('SIGINT', close);
