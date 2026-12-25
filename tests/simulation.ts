import { highestIndices } from './variants';
import assert from 'node:assert/strict';
import { applyStackClick, createInitialState, getUsedPlateCount, serializeStateKey } from '../assets/scripts/core/GameEngine';
import { GameState, LevelConfig } from '../assets/scripts/data/Types';
import { casual, Clues, Player, draw, mix, players, probabilities, score, seeded } from './players';

interface Position {
    next: Position[];
    probs: number[][];
    rates: number[];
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
            minTwo: pressure, highest: win, tall: win, distinct: win };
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
        let minOne = dead;
        for (const [i, stack] of state.stacks.entries()) {
            const result = applyStackClick(state, i);
            if (!result.accepted) continue;
            const child = visit(result.state);
            const direct = result.events[0].kind === 'deliver_from_stack';
            const used = getUsedPlateCount(result.state);
            if (child !== stuck) minOne = Math.min(minOne, used);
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
        const node = {
            next, probs, rates, minOne, minTwo: Math.min(...next.map(c => c.minOne)),
            highest: mean(highest.map(i => next[i].highest)),
            tall: mean(directThenHigh.map(i => next[i].tall)),
            distinct: mean((unique.length ? unique : next).map(c => c.distinct)),
        };
        memo.set(key, node);
        return node;
    }
    return visit(createInitialState(config));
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
    return { wins, rates: root.rates, highest: root.highest, tall: root.tall, distinct: root.distinct };
}

export function simulate(config: LevelConfig, trials = 10000, seed = 20261225) {
    const r = run(config, [casual], trials, seed);
    return { rate: r.rates[0], wins: r.wins[0], sampled: r.wins[0] / trials,
        highest: r.highest, tall: r.tall, distinct: r.distinct };
}

export function comparePlayers(config: LevelConfig, trials = 10000, seed = 20261225) {
    const r = run(config, players, trials, seed);
    return { ...r, mixed: mix(r.rates), sampled: mix(r.wins.map(n => n / trials)) };
}
