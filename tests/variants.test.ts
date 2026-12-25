import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyStackClick, createInitialState } from '../assets/scripts/core/GameEngine';
import { solveHint } from '../assets/scripts/core/HintSolver';
import { levels } from './levels';
import { candidate } from './variants';

for (const { config, route, keys, minPlates, routePeak } of levels) {
    const original = structuredClone(config);
    const variant = candidate(config);
    if (!variant) continue;
    test('第 ' + config.id + ' 关候选只换两个位置，保留最少碟数和原路线', () => {
        assert.deepEqual(config, original);
        assert.deepEqual(variant.orders, config.orders);
        const before = config.stacks.flat();
        const after = variant.stacks.flat();
        assert.equal(after.filter((item, i) => item !== before[i]).length, 2);
        assert.deepEqual(after.sort(), before.sort());
        assert.deepEqual(variant.stacks.map(s => s.length), config.stacks.map(s => s.length));
        for (const plateCount of [minPlates - 1, minPlates]) {
            const hint = solveHint(createInitialState({ ...variant, plateCount }));
            assert.equal(hint.status, plateCount === minPlates ? 'found' : 'unsolvable');
        }
        function replay(path: string) {
            let s = createInitialState(variant!);
            let peak = 0;
            for (const key of path) {
                const r = applyStackClick(s, keys.indexOf(key));
                assert(r.accepted);
                s = r.state;
                peak = Math.max(peak, r.autoDeliveredCount);
                if (s.levelId === 10 && s.moveCount === 5) assert.equal(r.autoDeliveredCount, 3);
            }
            assert.equal(s.status, 'cleared');
            assert.equal(s.maxPlatesUsed, routePeak);
            return peak;
        }
        const peak = replay(route);
        if (config.id === 15) {
            assert.equal(peak, 2);
            assert.equal(replay('111222366A35345B5644CD'), 3);
        }
    });
}
