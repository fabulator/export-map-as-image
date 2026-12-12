export class QueueFullError extends Error {
    constructor() {
        super('Too many map exports are waiting');
    }
}

type Options = {
    // How many jobs run at the same time.
    concurrency: number;
    // How many jobs may wait for a free slot; more are refused with QueueFullError.
    maxQueued: number;
};

// Runs at most `concurrency` jobs at once and shares one run between calls with the same key,
// so a burst of requests for the same uncached image starts a single export.
export const createExportQueue = ({ concurrency, maxQueued }: Options) => {
    let running = 0;
    const waiting: (() => void)[] = [];
    const inFlight = new Map<string, Promise<unknown>>();

    const acquire = async () => {
        if (running < concurrency) {
            running += 1;
            return;
        }

        if (waiting.length >= maxQueued) {
            throw new QueueFullError();
        }

        // The slot is handed over by release(), so `running` stays the same.
        await new Promise<void>((resolve) => {
            waiting.push(resolve);
        });
    };

    const release = () => {
        const next = waiting.shift();

        if (next) {
            next();
        } else {
            running -= 1;
        }
    };

    const run = <T>(key: string, job: () => Promise<T>): Promise<T> => {
        const existing = inFlight.get(key);
        if (existing) {
            return existing as Promise<T>;
        }

        const promise = (async () => {
            await acquire();
            try {
                return await job();
            } finally {
                release();
            }
        })();

        inFlight.set(key, promise);

        // eslint-disable-next-line promise/prefer-await-to-then,promise/catch-or-return
        promise.then(
            () => inFlight.delete(key),
            () => inFlight.delete(key),
        );

        return promise;
    };

    return {
        run,
        stats: () => ({ running, waiting: waiting.length }),
    };
};
