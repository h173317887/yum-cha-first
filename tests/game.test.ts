import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { applyStackClick, createInitialState, previewStackClick } from '../assets/scripts/core/GameEngine';
import { solveHint } from '../assets/scripts/core/HintSolver';
import { clearLevelSession, loadLevelSession, saveLevelSession } from '../assets/scripts/core/SaveManager';
import { GameState } from '../assets/scripts/data/Types';
import { analyze } from './analysis';
import { fixture, food, levels } from './levels';

function play(id: number, path: string) {
    const { config, keys } = levels[id - 1];
    let state = createInitialState(config);
    for (const key of path) {
        const result = applyStackClick(state, keys.indexOf(key));
        assert(result.accepted, id + ' 关第 ' + (state.moveCount + 1) + ' 步 ' + key);
        state = result.state;
    }
    return state;
}

function checkCleared(s: GameState, steps: number) {
    assert.equal(s.status, 'cleared');
    assert.equal(s.moveCount, steps);
    assert.equal(s.completedTables, s.allOrders.length);
    assert.equal(s.nextOrderIndex, s.allOrders.length);
    assert.equal(s.activeOrders.length, 0);
    assert.equal(s.stacks.flat().length, 0);
    assert(s.plates.every(p => p === null));
}

for (const { config, keys, minPlates, route, routePeak, cells } of levels) {
    test(config.id + ' ' + config.name + (cells ? '（拼盘推演）' : '') + ' 参考路线、最少占碟和提示回放', () => {
        const end = play(config.id, route);
        checkCleared(end, route.length);
        assert.equal(end.maxPlatesUsed, routePeak);
        for (let plateCount = 0; plateCount <= 3; plateCount++) {
            const start = createInitialState({ ...config, plateCount });
            const hint = solveHint(start);
            if (plateCount < minPlates) {
                assert.equal(hint.status, 'unsolvable');
                continue;
            }
            assert(hint.status === 'found', '容量 ' + plateCount + ' 求解结果 ' + hint.status);
            assert.equal(hint.stackIndex, hint.solutionPath[0]);
            let s = start;
            for (const index of hint.solutionPath) {
                assert(keys[index]);
                const move = applyStackClick(s, index);
                assert(move.accepted);
                s = move.state;
            }
            checkCleared(s, route.length);
        }
    });
}

test('开局拦截缺菜或同数量错菜，空摞点击不记步', () => {
    for (const replacement of [[], [food('烧')]]) {
        const bad = structuredClone(levels[0].config);
        bad.stacks[0] = replacement;
        assert.equal(createInitialState(bad).status, 'error');
    }
    const s = play(1, '1');
    assert.equal(s.activeOrders[0].items[0].delivered, 1);
    const r = applyStackClick(s, 0);
    assert.equal(r.reason, 'empty_stack');
    assert.equal(r.state.moveCount, 1);
    assert.deepEqual(r.events, []);
});

test('第 4 关同菜按票号分配，满碟仍可直送，连送不改变上一步快照', () => {
    const s = play(4, '311');
    assert.deepEqual(s.activeOrders.map(t => t.items[0].delivered), [1, 0]);
    const before = play(4, '31112');
    assert.deepEqual(before.plates, [...'骨挞包'].map(food));
    assert.equal(before.status, 'playing');
    const snapshot = structuredClone(before);
    const blocked = applyStackClick(before, 3);
    assert.equal(blocked.reason, 'plates_full');
    assert.equal(blocked.accepted, false);
    assert.deepEqual(blocked.state, snapshot);
    assert.deepEqual(blocked.events, []);
    const r = applyStackClick(before, 1);
    assert.equal(r.autoDeliveredCount, 3);
    assert.equal(r.completedOrdersInTurn, 2);
    assert.deepEqual(r.events.filter(e => e.kind === 'deliver_from_plate').map(e => e.plateIndex), [1, 2, 0]);
    assert.deepEqual(r.state.plates, [null, null, null]);
    assert.deepEqual(r.state.activeOrders.map(t => t.tableId), [2, 4]);
    assert.deepEqual(before, snapshot);
    assert.deepEqual(applyStackClick(snapshot, 1), r);
});

test('第 4 关区分暂时可走但已无解、当场卡住和搜索超时', () => {
    const doomed = play(4, '34');
    assert.equal(doomed.status, 'playing');
    assert.equal(solveHint(doomed).status, 'unsolvable');
    assert.equal(play(4, '34111').status, 'stuck');
    assert.equal(solveHint(play(4, ''), 0).status, 'timeout');
    const { config } = fixture([0, '多压两层', '挞挞虾虾 包包烧烧 骨 骨', '',
        '虾烧 虾烧 挞包 挞包 骨骨', '1111222234', 4, 4]);
    assert.equal(solveHint(createInitialState(config)).status, 'unsolvable');
    assert.equal(solveHint(createInitialState({ ...config, plateCount: 4 })).status, 'found');
});

test('第 6 关前四步换单，第 10 关第五步连送三份', () => {
    assert.deepEqual(play(6, '5').stacks[4], [food('烧')]);
    assert.equal(play(6, '511').completedTables, 0);
    const s = play(6, '5112');
    assert.equal(s.completedTables, 1);
    assert.deepEqual(s.activeOrders.map(t => t.tableId), [2, 3]);
    assert.equal(applyStackClick(play(10, '1122'), 1).autoDeliveredCount, 3);
});

test('存档恢复连送后的局面与历史，忽略旧版本，清档后不能续玩', () => {
    const data = new Map<string, string>();
    const storage = {
        setItem: (k: string, v: string) => data.set(k, v),
        getItem: (k: string) => data.get(k) ?? null,
        removeItem: (k: string) => data.delete(k),
    };
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'sys');
    Object.defineProperty(globalThis, 'sys', { configurable: true, value: { localStorage: storage } });
    try {
        const s = play(4, '311122');
        const history = [{ clickedStackIndex: 1, prevState: play(4, '31112') }];
        saveLevelSession(s, history);
        const saved = loadLevelSession(4, s.levelVersion);
        assert(saved);
        // JSON 不保存值为 undefined 的可选字段。另用恢复后的状态走完本局。
        assert.deepEqual(saved.state, JSON.parse(JSON.stringify(s)));
        assert.deepEqual(saved.history, JSON.parse(JSON.stringify(history)));
        const entry = saved.history[0];
        assert.deepEqual(applyStackClick(entry.prevState, entry.clickedStackIndex).state, s);
        const next = applyStackClick(saved.state, 1);
        checkCleared(applyStackClick(next.state, 3).state, 8);
        assert.equal(loadLevelSession(4, s.levelVersion + 1), null);
        clearLevelSession(4);
        assert.equal(loadLevelSession(4, s.levelVersion), null);
    } finally {
        if (previous) Object.defineProperty(globalThis, 'sys', previous);
        else Reflect.deleteProperty(globalThis, 'sys');
    }
});

test('第 15 关逐步对照美术回放和三个满碟场景，另验三份连送路线', () => {
    const replay = JSON.parse(readFileSync('../art/level15/level15-replay.json', 'utf8'));
    const { keys, route } = levels[14];
    assert.equal(replay.inputOrder, keys);
    assert.equal(replay.route, route);
    assert.equal(replay.turns.length, route.length);
    const legal = (s: GameState) => [...keys].filter((_, i) => previewStackClick(s, i).kind !== 'blocked').join('');
    const reserve = (s: string[]) => s.map(ch => ch === '-' ? null : food(ch));
    let state = play(15, '');
    assert.deepEqual(state.stacks, replay.initial.map((pile: string) => [...pile].map(food)));
    assert.deepEqual(state.allOrders.map(t => t.items.flatMap(it => Array(it.required).fill(it.type))),
        replay.orders.map((ticket: string) => [...ticket].map(food)));
    let peak = 0;
    for (const [i, row] of replay.turns.entries()) {
        assert.equal(row.step, i + 1);
        assert.equal(row.tap, route[i]);
        const move = applyStackClick(state, keys.indexOf(row.tap));
        assert(move.accepted);
        if (i === 9) {
            assert.equal(move.autoDeliveredCount, 2);
            assert.deepEqual(move.events.filter(e => e.kind === 'deliver_from_plate')
                .map(e => e.plateIndex), [1, 2]);
        }
        peak = Math.max(peak, move.autoDeliveredCount);
        state = move.state;
        assert.deepEqual(state.stacks, [...row.stacks, ...row.cells].map(s => [...s].map(food)));
        assert.deepEqual(state.plates, reserve(row.reserve));
        assert.equal(legal(state), row.legal);
        assert.deepEqual(state.activeOrders.map(t => [t.tableId, t.items.flatMap(it =>
            Array(it.required - it.delivered).fill(it.type))]),
            row.active.map(([id, owed]: [number, string]) => [id, [...owed].map(food)]));
    }
    assert.equal(peak, 2);
    for (const name of ['full', 'cellOnly', 'stuck']) {
        const row = replay.checks[name];
        const s = play(15, row.sequence);
        assert.equal(s.status, name === 'stuck' ? 'stuck' : 'playing');
        if (name === 'cellOnly') assert.equal(legal(s), 'AC');
        assert.equal(legal(s), row.legal);
        assert.deepEqual(s.plates, reserve(row.reserve));
    }
    state = play(15, '');
    peak = 0;
    for (const key of '111222333555AC6B6D4446') {
        const move = applyStackClick(state, keys.indexOf(key));
        assert(move.accepted);
        state = move.state;
        peak = Math.max(peak, move.autoDeliveredCount);
    }
    checkCleared(state, 22);
    assert.equal(peak, 3);
});

test('第 4 关按每步等概率计算，首步都有解，看两步能避开死局', () => {
    const result = analyze(levels[3].config);
    assert.equal(result.firstMoves.filter(p => p > 0).length, 4);
    assert(Math.abs(result.random - 0.5) < 1e-10);
    assert(Math.abs(result.direct - 0.5) < 1e-10);
    assert.deepEqual(result.lostPairs, [[2, 3], [3, 2]]);
    assert.equal(result.lookahead, 1);
});

for (const [id, prefix, stack, cell] of [[13, '234ACD', '4', 'B'], [14, '5C', '5', 'D']] as const) {
    test('第 ' + id + ' 关同菜都能直送，先揭笼才能保留解法', () => {
        const s = play(id, prefix);
        const index = (key: string) => levels[id - 1].keys.indexOf(key);
        assert.equal(s.stacks[index(stack)][0], s.stacks[index(cell)][0]);
        for (const key of [stack, cell]) {
            assert.equal(previewStackClick(s, index(key)).kind, 'order');
        }
        assert.equal(solveHint(play(id, prefix + stack)).status, 'found');
        assert.equal(solveHint(play(id, prefix + cell)).status, 'unsolvable');
    });
}

test('收档关第八步有两种取法能露出马拉糕并保留解法', () => {
    const s = play(15, '234AC66');
    const { keys } = levels[14];
    const winning = [...keys].filter((_, i) => {
        const r = applyStackClick(s, i);
        if (!r.accepted) return false;
        const hint = solveHint(r.state);
        assert.notEqual(hint.status, 'timeout');
        return hint.status === 'found';
    });
    assert.deepEqual(winning, ['2', '3']);
    for (const key of winning) assert.equal(play(15, '234AC66' + key).stacks[keys.indexOf(key)][0], food('糕'));
});

test('第 10 关旧版延迟五步的失败路线，在第 13 步仍有解', () => {
    const s = play(10, '1123564555662');
    assert.equal(solveHint(s).status, 'found');
});

test('第 8 关仅剩一碟时，两摞排骨下方的点心影响后续', () => {
    assert.equal(solveHint(play(8, '113')).status, 'unsolvable');
    assert.equal(solveHint(play(8, '114')).status, 'found');
});
