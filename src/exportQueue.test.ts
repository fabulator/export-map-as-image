import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createExportQueue, QueueFullError } from './exportQueue';

const deferred = () => {
    let release!: () => void;
    const promise = new Promise<void>((resolve) => {
        release = resolve;
    });
    return { promise, resolve: release };
};

test('runs at most `concurrency` jobs at once', async () => {
    const queue = createExportQueue({ concurrency: 2, maxQueued: 10 });
    const gates = [deferred(), deferred(), deferred()];
    let active = 0;
    let maxActive = 0;

    const jobs = gates.map((gate, i) =>
        queue.run(`k${i}`, async () => {
            active += 1;
            maxActive = Math.max(maxActive, active);
            await gate.promise;
            active -= 1;
            return i;
        }),
    );

    await new Promise((resolve) => {
        setImmediate(resolve);
    });
    assert.deepEqual(queue.stats(), { running: 2, waiting: 1 });

    gates.forEach((gate) => gate.resolve());
    assert.deepEqual(await Promise.all(jobs), [0, 1, 2]);
    assert.equal(maxActive, 2);
    assert.deepEqual(queue.stats(), { running: 0, waiting: 0 });
});

test('shares one run between calls with the same key', async () => {
    const queue = createExportQueue({ concurrency: 1, maxQueued: 10 });
    let calls = 0;

    const results = await Promise.all(
        [1, 2, 3].map(() =>
            queue.run('same', () => {
                calls += 1;
                return Promise.resolve(calls);
            }),
        ),
    );

    assert.deepEqual(results, [1, 1, 1]);
    assert.equal(calls, 1);
});

test('refuses jobs when the waiting list is full', async () => {
    const queue = createExportQueue({ concurrency: 1, maxQueued: 1 });
    const gate = deferred();

    const first = queue.run('a', () => gate.promise);
    const second = queue.run('b', () => Promise.resolve());
    await assert.rejects(
        queue.run('c', () => Promise.resolve()),
        QueueFullError,
    );

    gate.resolve();
    await Promise.all([first, second]);
    assert.deepEqual(queue.stats(), { running: 0, waiting: 0 });
});

test('frees the slot when a job fails', async () => {
    const queue = createExportQueue({ concurrency: 1, maxQueued: 1 });

    await assert.rejects(queue.run('a', () => Promise.reject(new Error('boom'))));
    assert.equal(await queue.run('a', () => Promise.resolve('again')), 'again');
});
