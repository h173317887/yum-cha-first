import assert from 'node:assert/strict';
import { test } from 'node:test';
import { levels } from './levels';
import { casual, difficultyBand, Clues, draw, mix, players, probabilities, score, seeded } from './players';
import { comparePlayers, simulate } from './simulation';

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
    const r = comparePlayers(config, 1500, 48);
    assert.deepEqual(r, comparePlayers({ ...config, referenceSolution: [999] }, 1500, 48));
    assert.notDeepEqual(r.wins, comparePlayers(config, 1500, 52).wins);
    assert.equal(r.tall, 1);
    assert.equal(r.distinct, 1);
    assert(Math.abs(r.rates[0] - 0.5) < 1e-12);
    assert(r.rates[1] > r.rates[0] && r.rates[2] > r.rates[1]);
    assert.throws(() => comparePlayers(config, 0));
    assert.throws(() => comparePlayers({ ...config, stacks: [] }));
});

for (const { config } of levels) {
    test('第 ' + config.id + ' 关五种策略，固定抽样核对全局面计算', () => {
        const n = 10000;
        const r = comparePlayers(config, n);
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

test('休闲基准只用六项偏好，揭开下层只加一次', () => {
    const c: Clues = { direct: true, finish: false, height: 1, duplicate: false,
        last: false, chain: false, platesInTwo: 2, platesInThree: 1 };
    assert.equal(casual.temperature, 40);
    assert.equal(score(casual, c), 100);
    assert.equal(score(casual, { ...c, finish: true }), 150);
    for (const height of [2, 3, 4]) {
        assert.equal(score(casual, { ...c, height, chain: true, platesInTwo: 0, platesInThree: 0 }), 130);
    }
    const store = { ...c, direct: false };
    assert.equal(score(casual, store), -10);
    assert.equal(score(casual, { ...store, duplicate: true }), -30);
    assert.equal(score(casual, { ...store, last: true }), -40);
    assert.equal(score(casual, { ...store, height: 2, last: true, duplicate: true }), -20);
});

test('首发分档使用原始概率，边界取较容易一档', () => {
    assert.deepEqual([1, .95, .8, .6, .4, .2, .19999].map(difficultyBand),
        ['教学', '教学', '放松', '普通', '困难', '阶段挑战', '低于目标']);
});

test('休闲策略的第 4 关解法、种子复现和错误输入', () => {
    const { config } = levels[3];
    const result = simulate(config);
    assert.deepEqual(result, simulate({ ...config, referenceSolution: [999] }));
    assert.equal(Math.round(result.rate * 1000), 872);
    assert.throws(() => simulate(config, 0));
    assert.throws(() => simulate({ ...config, stacks: [] }));
});

for (const { config } of levels) {
    test('首发基准第 ' + config.id + ' 关单一策略抽样核对全局面概率', () => {
        const n = 10000;
        const { rate, sampled, wins } = simulate(config, n);
        assert(rate > 0 && rate <= 1);
        assert.equal(sampled, wins / n);
        assert(Math.abs(sampled - rate) <= 6 * Math.sqrt(rate * (1 - rate) / n) + 6 / n);
    });
}

test('无失败时不报告延迟，教学关没有关键分支', () => {
    const q = simulate(levels[0].config, 1).quality;
    assert.deepEqual(q, { one: 1, two: 1, gain: 0, decisions: 0, failure: null });
});

test('第 4 关按成功和失败分别归一化，统计首次无解与实际卡住的间隔', () => {
    const q = simulate(levels[3].config, 1).quality;
    assert(Math.abs(q.gain - 1 / 6) < 1e-9);
    assert.equal(q.decisions.toFixed(3), '1.277');
    assert(q.failure);
    assert.equal(q.failure.step, 5);
    assert.equal(q.failure.share.toFixed(3), '0.727');
    assert.equal(q.failure.delay.toFixed(3), '0.714');
    assert.equal(q.failure.late, 0);
});
