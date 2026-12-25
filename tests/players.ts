// 权重和人群比例是可替换的假设。只读当前决策允许使用的线索，不读取解法。
export interface Player {
    name: string;
    share: number;
    direct: number;
    finish: number;
    reveal: number;
    height: number;
    duplicate: number;
    last: number;
    singleton: number;
    chain: number;
    depth: 1 | 2 | 3;
    pressure: number;
    temperature: number;
}

// 首发唯一评估基准。能翻出下一层只加一次，不按剩余层数叠加。
// 温度暂取原普通（35）与新手（45）之间的 40，尚未用真人回放校准。
export const casual: Readonly<Player> = {
    name: '休闲', share: 100, direct: 100, finish: 50, reveal: 30, height: 0,
    duplicate: -20, last: -30, singleton: -10, chain: 0, depth: 1, pressure: 0, temperature: 40,
};

export function difficultyBand(rate: number): string {
    if (rate >= 0.95) return '教学';
    if (rate >= 0.80) return '放松';
    if (rate >= 0.60) return '普通';
    if (rate >= 0.40) return '困难';
    if (rate >= 0.20) return '阶段挑战';
    return '低于目标';
}

// 旧五类玩家只用于对照。
export const players: readonly Player[] = [
    { name: '随性', share: 10, direct: 60, finish: 10, reveal: 0, height: 0,
        duplicate: 0, last: 0, singleton: 0, chain: 0, depth: 1, pressure: 0, temperature: 60 },
    { name: '新手', share: 30, direct: 90, finish: 25, reveal: 30, height: 10,
        duplicate: 0, last: 0, singleton: -10, chain: 0, depth: 1, pressure: 0, temperature: 45 },
    { name: '普通', share: 40, direct: 100, finish: 80, reveal: 40, height: 5,
        duplicate: -30, last: -50, singleton: -20, chain: 0, depth: 1, pressure: 0, temperature: 35 },
    { name: '熟练', share: 15, direct: 100, finish: 80, reveal: 30, height: 5,
        duplicate: -30, last: -50, singleton: -20, chain: 60, depth: 2, pressure: 75, temperature: 30 },
    { name: '高手', share: 5, direct: 100, finish: 80, reveal: 20, height: 5,
        duplicate: -30, last: -50, singleton: -15, chain: 60, depth: 3, pressure: 100, temperature: 25 },
];

export interface Clues {
    direct: boolean;
    finish: boolean;
    height: number;
    duplicate: boolean;
    last: boolean;
    chain: boolean;
    platesInTwo: number;
    platesInThree: number;
}

export function score(p: Player, c: Clues): number {
    const plates = p.depth === 3 ? c.platesInThree : p.depth === 2 ? c.platesInTwo : 0;
    return (c.direct ? p.direct : 0)
        + (c.finish ? p.finish : 0)
        + (c.height > 1 ? p.reveal : 0)
        + (c.height - 1) * p.height
        + (c.duplicate ? p.duplicate : 0)
        + (c.last ? p.last : 0)
        + (!c.direct && c.height === 1 ? p.singleton : 0)
        + (c.chain ? p.chain : 0)
        - plates * p.pressure;
}

// 先减去最大分，避免指数溢出。温度越高，选择越接近均匀随机。
export function probabilities(scores: number[], temperature: number): number[] {
    if (!scores.length || !scores.every(Number.isFinite) || !Number.isFinite(temperature) || temperature <= 0) {
        throw new Error('分数必须为非空有限数列，温度必须为有限正数');
    }
    const max = Math.max(...scores);
    const weights = scores.map(x => Math.exp((x - max) / temperature));
    const total = weights.reduce((a, b) => a + b, 0);
    return weights.map(w => w / total);
}

export function draw(probs: readonly number[], random: () => number): number {
    let r = random();
    for (let i = 0; i < probs.length - 1; i++) {
        r -= probs[i];
        if (r < 0) return i;
    }
    return probs.length - 1;
}

// 固定种子，便于复跑同一批模拟。
export function seeded(seed: number) {
    return () => {
        seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function mix(rates: number[], shares = players.map(p => p.share)): number {
    const total = shares.reduce((a, b) => a + b, 0);
    if (rates.length !== shares.length || !(total > 0) || !Number.isFinite(total) || shares.some(v => v < 0)) {
        throw new Error('每种策略须对应一个非负权重，总权重须为正');
    }
    return rates.reduce((sum, rate, i) => sum + rate * shares[i], 0) / total;
}
