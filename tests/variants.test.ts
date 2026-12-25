import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyStackClick, createInitialState } from '../assets/scripts/core/GameEngine';
import { LevelConfig } from '../assets/scripts/data/Types';
import { analyze } from './analysis';
import { levels } from './levels';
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

for (const { config } of levels) {
    const id = config.id;
    test('第 ' + id + ' 关开局容错、休闲难度和两种机械策略', () => {
        const a = analyze(config);
        assert(a.firstMoves.every(p => p > 0), '出现一步就无解的开局');
        if (id !== 4) assert.deepEqual(a.lostPairs, [], '前两步已无解');
        const { highest, tall, rate } = simulate(config, 1);
        if (id <= 4 || id === 6 || id === 11) {
            assert(rate >= .8, '教学或缓冲关过难');
            return;
        }
        const ceiling = id === 12 ? .8 : id === 15 ? .3 : .1;
        assert(highest <= ceiling && tall <= ceiling, '高摞策略超过本关上限');
        assert(rate >= .2, '休闲策略通过率过低');
        for (const deliverFirst of [false, true]) {
            for (const reverse of [false, true]) {
                if (id !== 12) assert.equal(fixedOrder(config, deliverFirst, reverse, true), 'stuck');
                if (id !== 15) assert.equal(fixedOrder(config, deliverFirst, reverse, false), 'stuck');
            }
        }
    });
}

test('收档关同高等概率，纯高度与先交单的通过率分别计算', () => {
    const result = simulate(levels[14].config, 1);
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
