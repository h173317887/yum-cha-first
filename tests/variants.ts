import { LevelConfig } from '../assets/scripts/data/Types';

// 仅供测试。用设计稿编号表示一次互换，摞号和从顶向下的层号均从 1 开始。
type Swap = [pileA: number, layerA: number, pileB: number, layerB: number];
const swaps = new Map<number, Swap>([
    [7, [2, 3, 3, 3]], // 两摞底层交换包、烧，保留 1 和 4 号顶层虾饺的选择
    [8, [3, 1, 3, 4]], // 凤爪上移，排骨下移
    [9, [4, 1, 5, 1]], // 顶层虾饺改为从第 4 摞拿
    [10, [3, 1, 4, 1]], // 交换骨、凤，保留前五步连送
    [15, [6, 1, 6, 2]], // 第 6 摞先虾后骨
]);

export function candidate(config: LevelConfig): LevelConfig | undefined {
    const swap = swaps.get(config.id);
    if (!swap) return undefined;
    const [i, j, k, l] = swap;
    const stacks = config.stacks.map(s => s.slice());
    const a = stacks[i - 1], b = stacks[k - 1];
    if (!a?.[j - 1] || !b?.[l - 1] || a[j - 1] === b[l - 1]) {
        throw new Error('请重新核对第 ' + config.id + ' 关的候选位置');
    }
    [a[j - 1], b[l - 1]] = [b[l - 1], a[j - 1]];
    return { ...config, stacks };
}
