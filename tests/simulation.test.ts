import assert from 'node:assert/strict';
import { test } from 'node:test';
import { levels } from './levels';
import { Clues, draw, mix, players, probabilities, score, seeded } from './players';
import { simulate } from './simulation';

test('等分等概率、平移不变、温度越高越均匀，非法输入报错', () => {
    assert.deepEqual(probabilities([1, 1], 2), [0.5, 0.5]);
    const p = probabilities([0, 20, 40], 10);
    assert.deepEqual(probabilities([10000, 10020, 10040], 10), p);
    assert(Math.abs(p.reduce((a, b) => a + b) - 1) < 1e-12);
    assert(p[2] > p[1] && p[1] > p[0] && p[0] > 0);
    assert(probabilities([0, 20, 40], 30)[2] < p[2]);
    assert.throws(() => probabilities([], 3));
    assert.throws(() => probabilities([NaN], 2));
    assert.throws(() => probabilities([1], 0));
});

test('抽样区间边界和固定种子复现', () => {
    assert.equal(draw([0.25, 0.75], () => 0.249), 0);
    assert.equal(draw([0.25, 0.75], () => 0.25), 1);
    assert.equal(draw([1], () => 0.99), 0);
    const a = seeded(27), b = seeded(27);
    for (let i = 0; i < 100; i++) assert.equal(a(), b());
});

test('三个只看眼前的策略不会偷看连送或后续碟位，规划策略只使用指定深度', () => {
    const c: Clues = { direct: true, finish: true, height: 1, duplicate: false,
        last: false, chain: false, platesInTwo: 2, platesInThree: 1 };
    for (const p of players.slice(0, 3)) {
        assert.equal(score(p, c), score(p, { ...c, chain: true, platesInTwo: 0, platesInThree: 0 }));
    }
    const [, , ordinary, skilled, expert] = players;
    assert.equal(score(skilled, c), score(skilled, { ...c, platesInThree: 0 }));
    assert(score(skilled, c) < score(skilled, { ...c, platesInTwo: 0 }));
    assert(score(expert, c) < score(expert, { ...c, platesInThree: 0 }));
    const store = { ...c, direct: false, finish: false };
    assert(score(ordinary, store) > score(ordinary, { ...store, duplicate: true }));
    assert(score(ordinary, store) > score(ordinary, { ...store, last: true }));
});

test('各组按占比加权，比例可以更换，不混淆等量抽样和人群占比', () => {
    assert.equal(players.reduce((sum, p) => sum + p.share, 0), 100);
    assert.equal(mix([0, 1], [1, 3]), 0.75);
    assert.equal(mix([0, 1], [30, 10]), 0.25);
    assert.throws(() => mix([0, 1], [1]));
    assert.throws(() => mix([0, 1], [0, 0]));
    assert.throws(() => mix([0, 1], [-1, 2]));
});

test('第 4 关对照策略与同种子复跑，不依赖参考路线', () => {
    const { config } = levels[3];
    const r = simulate(config, 1500, 48);
    assert.deepEqual(r, simulate({ ...config, referenceSolution: [999] }, 1500, 48));
    assert.notDeepEqual(r.wins, simulate(config, 1500, 52).wins);
    assert.equal(r.tall, 1);
    assert.equal(r.distinct, 1);
    assert(Math.abs(r.rates[0] - 0.5) < 1e-12);
    assert(r.rates[1] > r.rates[0] && r.rates[2] > r.rates[1]);
    assert.throws(() => simulate(config, 0));
    assert.throws(() => simulate({ ...config, stacks: [] }));
});

for (const { config } of levels) {
    test('第 ' + config.id + ' 关五种策略，固定抽样核对全局面计算', () => {
        const n = 10000;
        const r = simulate(config, n);
        assert.equal(r.rates.length, players.length);
        assert.equal(r.mixed, mix(r.rates));
        assert.equal(r.sampled, mix(r.wins.map(w => w / n)));
        for (const [i, rate] of r.rates.entries()) {
            assert(rate >= 0 && rate <= 1);
            const tolerance = 6 * Math.sqrt(rate * (1 - rate) / n) + 6 / n;
            assert(Math.abs(r.wins[i] / n - rate) <= tolerance, players[i].name);
        }
    });
}
