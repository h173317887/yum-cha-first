import { GameState } from '../data/Types';
import { applyStackClick, previewStackClick, serializeStateKey } from './GameEngine';

export type HintResult =
    | { status: 'found'; stackIndex: number; solutionPath: number[] }
    | { status: 'unsolvable' }
    | { status: 'timeout' };

/**
 * 基于当前真实局面的 DFS 求解器（严格按第三章规则，绝不随机猜测）。
 * 找到通关后续时返回推荐的第一步（0-based stackIndex）。
 */
export function solveHint(initialState: GameState, maxNodes = 50000): HintResult {
    if (initialState.status === 'cleared') {
        return { status: 'unsolvable' };
    }
    if (initialState.status !== 'playing') {
        return { status: 'unsolvable' };
    }

    const visited = new Set<string>();
    let visitedCount = 0;
    let timedOut = false;

    function getOrderedCandidateStacks(state: GameState): number[] {
        const direct: number[] = [];
        const store: number[] = [];

        for (let i = 0; i < state.stacks.length; i++) {
            if (state.stacks[i].length === 0) continue;
            const preview = previewStackClick(state, i);
            if (preview.kind === 'order') {
                direct.push(i);
            } else if (preview.kind === 'plate') {
                store.push(i);
            }
        }
        return direct.concat(store);
    }

    function dfs(state: GameState, path: number[]): number[] | null {
        if (state.status === 'cleared') {
            return path;
        }
        if (state.status !== 'playing') {
            return null;
        }
        if (visitedCount >= maxNodes) {
            timedOut = true;
            return null;
        }

        const key = serializeStateKey(state);
        if (visited.has(key)) {
            return null;
        }
        visited.add(key);
        visitedCount++;

        const candidates = getOrderedCandidateStacks(state);
        for (const idx of candidates) {
            const res = applyStackClick(state, idx);
            if (!res.accepted) continue;

            const found = dfs(res.state, path.concat(idx));
            if (found) {
                return found;
            }
            if (timedOut) {
                return null;
            }
        }
        return null;
    }

    const solution = dfs(initialState, []);
    if (solution && solution.length > 0) {
        return { status: 'found', stackIndex: solution[0], solutionPath: solution };
    }
    if (timedOut) {
        return { status: 'timeout' };
    }
    return { status: 'unsolvable' };
}
