import assert from 'node:assert/strict';
import { applyStackClick, createInitialState, getUsedPlateCount, serializeStateKey } from '../assets/scripts/core/GameEngine';
import { GameState, LevelConfig } from '../assets/scripts/data/Types';

interface Odds {
    random: number;
    direct: number;
    lookahead: number;
    nextPlates: number;
}

const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// 每次取餐都会减少一份库存，状态图无环。每个局面只计算一次，按动作等概率加权。
export function analyze(config: LevelConfig) {
    const cache = new Map<string, Odds>();
    const firstMoves: number[] = [];
    const lostPairs: [number, number][] = [];

    function visit(s: GameState, first = -1): Odds {
        if (s.status === 'cleared') return { random: 1, direct: 1, lookahead: 1, nextPlates: 0 };
        if (s.status === 'stuck') return { random: 0, direct: 0, lookahead: 0, nextPlates: Infinity };
        assert.equal(s.status, 'playing', s.errorMessage);
        const key = serializeStateKey(s);
        const known = cache.get(key);
        if (known) return known;

        const choices = [];
        for (let i = 0; i < s.stacks.length; i++) {
            const move = applyStackClick(s, i);
            if (!move.accepted) continue;
            const child = visit(move.state, s.moveCount === 0 ? i : first);
            // 随机策略给每条合法路线非零概率，结果为零说明已无通关后续。
            if (s.moveCount === 1 && child.random === 0) lostPairs.push([first, i]);
            if (s.moveCount === 0) firstMoves.push(child.random);
            choices.push({
                child,
                direct: move.events[0].kind === 'deliver_from_stack',
                plates: move.state.status === 'stuck' ? Infinity : getUsedPlateCount(move.state),
            });
        }
        assert(choices.length > 0);
        const direct = choices.filter(c => c.direct);
        // 比较各首选再走一步后最少会占几只碟。下次决策重新计算，不锁定第二步。
        const best = Math.min(...choices.map(c => c.child.nextPlates));
        const preferred = choices.filter(c => c.child.nextPlates === best);
        const result = {
            random: average(choices.map(c => c.child.random)),
            direct: average((direct.length ? direct : choices).map(c => c.child.direct)),
            lookahead: average(preferred.map(c => c.child.lookahead)),
            nextPlates: Math.min(...choices.map(c => c.plates)),
        };
        cache.set(key, result);
        return result;
    }

    const odds = visit(createInitialState(config));
    return { ...odds, firstMoves, lostPairs };
}
