import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyStackClick, createInitialState } from '../assets/scripts/core/GameEngine';
import { LevelConfig } from '../assets/scripts/data/Types';
import { analyze } from './analysis';
import { fixture, levels } from './levels';
import { highestIndices } from './variants';
import { simulate } from './simulation';

test('纯高度、直送优先、同高并列和没有直送时的回退', () => {
    const options = [
        { height: 4, direct: false }, { height: 2, direct: true },
        { height: 1, direct: true }, { height: 2, direct: true },
    ];
    assert.deepEqual(highestIndices(options, false), [0]);
    assert.deepEqual(highestIndices(options, true), [1, 3]);
    assert.deepEqual(highestIndices(options.map(c => ({ ...c, direct: false })), true), [0]);
});

function fixedOrder(config: LevelConfig, deliverFirst: boolean, reverse: boolean, byHeight: boolean) {
    let s = createInitialState(config);
    while (s.status === 'playing') {
        const moves = s.stacks.map((stack, i) => {
            const move = applyStackClick(s, i);
            return { move, height: stack.length, direct: move.events[0]?.kind === 'deliver_from_stack' };
        }).filter(o => o.move.accepted);
        // 所有高度设成 1 即忽略层数，始终点第一个或最后一个合法来源。
        const best = highestIndices(byHeight ? moves : moves.map(m => ({ ...m, height: 1 })), deliverFirst);
        s = moves[best[reverse ? best.length - 1 : 0]].move.state;
    }
    return s.status;
}

test('首发关号与顺序完整', () => {
    assert.deepEqual(levels.map(l => l.config.id), Array.from({ length: 15 }, (_, i) => i + 1));
});

// 只约束本轮试调关。第 9、14 关承担难度过渡，单独设范围。
const targets: Record<number, [minRate: number, maxRate: number, minDecisions: number, maxDecisions: number]> = {
    8: [.55, .85, 1, 3],
    9: [.45, .55, 1, 3],
    10: [.25, .55, 4, 5],
    13: [.55, .85, 1, 3],
    14: [.4, .55, 2, 3],
    15: [.25, .35, 3, 5],
};

for (const { config } of levels) {
    const id = config.id;
    test('第 ' + id + ' 关开局容错、难度与设计质量', () => {
        const a = analyze(config);
        assert(a.firstMoves.every(p => p > 0), '出现一步就无解的开局');
        if (id !== 4) assert.deepEqual(a.lostPairs, [], '前两步已无解');
        const { highest, tall, rate, quality: q } = simulate(config, 1);
        assert(Math.abs(q.two - a.lookahead) < 1e-9, '两步省碟与独立推演不符');
        assert(q.one >= 0 && q.one <= 1 && q.decisions >= 0);
        if (targets[id]) {
            const [low, high, min, max] = targets[id];
            assert(q.failure);
            const challenge = id === 10 || id === 15;
            assert(q.failure.delay <= (challenge ? 2 : 1), '死局反馈太迟');
            assert(q.failure.share <= (challenge ? .4 : .5), '失败过度集中在一步');
            assert(q.gain > 0, '多看一步没有收益');
            assert(q.decisions >= min && q.decisions <= max, '关键选择次数偏离目标');
            if (id === 10) assert(q.failure.late < .1, '至少延迟五步的失败过多');
            assert(rate >= low && rate <= high, '休闲通过率偏离试调目标');
        }
        if (id <= 4 || id === 6 || id === 11) {
            assert(rate >= .8, '教学或缓冲关过难');
            return;
        }
        const ceiling = id === 12 ? .8 : id === 15 ? .15 : .1;
        assert(highest <= ceiling && tall <= ceiling, '高摞策略超过本关上限');
        assert(rate >= .2, '休闲策略通过率过低');
        for (const deliverFirst of [false, true]) {
            for (const reverse of [false, true]) {
                if (id !== 12) assert.equal(fixedOrder(config, deliverFirst, reverse, true), 'stuck');
                assert.equal(fixedOrder(config, deliverFirst, reverse, false), 'stuck');
            }
        }
    });
}

test('旧版收档关保留非零样本，验证两种高摞策略分别计算', () => {
    const old = fixture([15, '收档 0.6', '骨虾糕 包烧凤 挞骨包 凤卷虾 卷烧糕 骨烧挞', '虾包糕挞',
        '包糕 虾挞 虾虾 糕凤 卷烧 包凤 烧包 挞挞 卷糕 骨骨 烧骨', '23AC4112442B133555666D', 3, 3]);
    const result = simulate(old.config, 1);
    assert(Math.abs(result.highest - 29 / 120) < 1e-12);
    assert(Math.abs(result.tall - 5 / 48) < 1e-12);
});

test('固定顺序扫描不应打通半数以上关卡', () => {
    for (const deliverFirst of [false, true]) {
        for (const reverse of [false, true]) {
            const wins = levels.filter(({ config }) =>
                fixedOrder(config, deliverFirst, reverse, false) === 'cleared');
            assert(wins.length <= 7, '固定扫描通过了 ' + wins.map(l => l.config.id).join('、'));
        }
    }
});
