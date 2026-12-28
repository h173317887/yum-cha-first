import { highestIndices } from './variants';
import assert from 'node:assert/strict';
import { applyStackClick, createInitialState, getUsedPlateCount, serializeStateKey } from '../assets/scripts/core/GameEngine';
import { GameState, LevelConfig } from '../assets/scripts/data/Types';
import { casual, Clues, Player, draw, mix, players, probabilities, score, seeded } from './players';

interface Position {
    next: Position[];
    probs: number[][];
    rates: number[];
    canWin: boolean;
    saveOne: number;
    saveTwo: number;
    minOne: number;
    minTwo: number;
    highest: number;
    tall: number;
    distinct: number;
}

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

// 先算各局面最多往前看两步的碟位信息，再计算各策略的选择概率。
// 后续通关率仅供统计，不参与选动作。缓存只属于当前关卡。
function build(config: LevelConfig, profiles: readonly Player[]) {
    const memo = new Map<string, Position>();
    const dead = config.plateCount + 3;
    function terminal(win: number, pressure: number): Position {
        return { next: [], probs: [], rates: profiles.map(() => win), minOne: pressure,
            minTwo: pressure, canWin: !!win, saveOne: win, saveTwo: win, highest: win, tall: win, distinct: win };
    }
    const cleared = terminal(1, 0);
    const stuck = terminal(0, dead);

    function visit(state: GameState): Position {
        if (state.status === 'cleared') return cleared;
        if (state.status === 'stuck') return stuck;
        assert.equal(state.status, 'playing', state.errorMessage);
        const key = serializeStateKey(state);
        const cached = memo.get(key);
        if (cached) return cached;
        const next: Position[] = [];
        const clues: Clues[] = [];
        const pressure: number[] = [];
        for (const [i, stack] of state.stacks.entries()) {
            const result = applyStackClick(state, i);
            if (!result.accepted) continue;
            const child = visit(result.state);
            const direct = result.events[0].kind === 'deliver_from_stack';
            const used = getUsedPlateCount(result.state);
            pressure.push(child === stuck ? dead : used);
            next.push(child);
            clues.push({
                direct, height: stack.length,
                finish: result.completedOrdersInTurn > 0,
                duplicate: !direct && state.plates.includes(stack[0]),
                last: !direct && used === config.plateCount,
                chain: result.autoDeliveredCount > 0,
                platesInTwo: child.minOne,
                platesInThree: child.minTwo,
            });
        }
        assert(next.length > 0);
        const probs = profiles.map(p => probabilities(clues.map(c => score(p, c)), p.temperature));
        const rates = probs.map((dist, j) => {
            if (next.every(node => node.rates[j] === 1)) return 1;
            return Math.min(1, dist.reduce((sum, p, i) => sum + p * next[i].rates[j], 0));
        });

        // 两种机械策略独立计算，同高的每个可点击位置等概率。
        const highest = highestIndices(clues, false);
        const directThenHigh = highestIndices(clues, true);
        const unique = next.filter((_, i) => !clues[i].duplicate);
        // 两种省碟策略只比较结算后的碟数。并列时按合法来源等概率选，每步重新规划。
        const minOne = Math.min(...pressure);
        const minTwo = Math.min(...next.map(c => c.minOne));
        const node: Position = {
            next, probs, rates, minOne, minTwo,
            canWin: next.some(c => c.canWin),
            saveOne: mean(next.filter((_, i) => pressure[i] === minOne).map(c => c.saveOne)),
            saveTwo: mean(next.filter(c => c.minOne === minTwo).map(c => c.saveTwo)),
            highest: mean(highest.map(i => next[i].highest)),
            tall: mean(directThenHigh.map(i => next[i].tall)),
            distinct: mean((unique.length ? unique : next).map(c => c.distinct)),
        };
        memo.set(key, node);
        return node;
    }
    return visit(createInitialState(config));
}

// 逆向验解只给统计使用。正向按休闲概率汇合相同局面，区分到达时已无解的步数。
function quality(root: Position) {
    assert(root.canWin, '初始局面无解');
    let layer = new Map([[root, [1]]]);
    let decisions = 0, losses = 0, delay = 0, late = 0;
    const firstLoss: number[] = [];
    while (layer.size) {
        const next = new Map<Position, number[]>();
        let lost = 0;
        for (const [node, ages] of layer) {
            if (node.canWin && node.next.some(c => !c.canWin)) {
                // 仅计入经过该选择且最终通关的概率质量。
                decisions += ages[0] * node.rates[0];
            }
            node.next.forEach((child, i) => {
                const prob = node.probs[0][i];
                if (node.canWin && !child.canWin) lost += ages[0] * prob;
                if (!child.next.length && child.canWin) return;
                const target = next.get(child) ?? [];
                ages.forEach((mass, age) => {
                    const elapsed = node.canWin ? 0 : age + 1;
                    const weight = mass * prob;
                    if (!child.next.length) {
                        losses += weight;
                        delay += elapsed * weight;
                        if (elapsed >= 5) late += weight;
                    } else {
                        target[elapsed] = (target[elapsed] ?? 0) + weight;
                    }
                });
                if (child.next.length) next.set(child, target);
            });
        }
        firstLoss.push(lost);
        layer = next;
    }
    assert(Math.abs(losses + root.rates[0] - 1) < 1e-9);
    assert(Math.abs(firstLoss.reduce((a, b) => a + b, 0) - losses) < 1e-9);
    const peak = Math.max(...firstLoss);
    return {
        one: root.saveOne, two: root.saveTwo, gain: root.saveTwo - root.saveOne,
        decisions: decisions / root.rates[0],
        failure: losses ? {
            delay: delay / losses, late: late / losses,
            step: firstLoss.indexOf(peak) + 1, share: peak / losses,
        } : null,
    };
}

function run(config: LevelConfig, profiles: readonly Player[], trials: number, seed: number) {
    if (!Number.isSafeInteger(trials) || trials < 1 || !Number.isSafeInteger(seed)) {
        throw new Error('模拟局数须为正整数，种子须为整数');
    }
    const root = build(config, profiles);
    const wins = profiles.map((_, j) => {
        const random = seeded(seed + config.id * 101 + j);
        let count = 0;
        for (let round = 0; round < trials; round++) {
            let node = root;
            while (node.next.length) node = node.next[draw(node.probs[j], random)];
            count += node.rates[j];
        }
        return count;
    });
    return { root, wins };
}

export function simulate(config: LevelConfig, trials = 10000, seed = 20261225) {
    const { root: r, wins } = run(config, [casual], trials, seed);
    return { rate: r.rates[0], wins: wins[0], sampled: wins[0] / trials,
        highest: r.highest, tall: r.tall, distinct: r.distinct, quality: quality(r) };
}

export function comparePlayers(config: LevelConfig, trials = 10000, seed = 20261225) {
    const { root, wins } = run(config, players, trials, seed);
    const { rates, highest, tall, distinct } = root;
    return { wins, rates, highest, tall, distinct, mixed: mix(rates), sampled: mix(wins.map(n => n / trials)) };
}
