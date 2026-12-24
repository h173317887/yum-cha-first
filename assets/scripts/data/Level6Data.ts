import { DimSumType, LevelConfig } from './Types';

const CHAR_TO_DIMSUM: Record<string, DimSumType> = {
    虾: 'shrimp_dumpling',
    烧: 'siu_mai',
    包: 'char_siu_bao',
    挞: 'egg_tart',
    骨: 'spare_ribs',
    凤: 'chicken_feet',
};

function parseStack(str: string): DimSumType[] {
    const result: DimSumType[] = [];
    for (const ch of str) {
        const t = CHAR_TO_DIMSUM[ch];
        if (!t) {
            throw new Error(`Unknown dimsum character: ${ch}`);
        }
        result.push(t);
    }
    return result;
}

function parseOrder(tableId: number, str: string): { tableId: number; items: { type: DimSumType; count: number }[] } {
    const counts = new Map<DimSumType, number>();
    const orderOfTypes: DimSumType[] = [];
    for (const ch of str) {
        const t = CHAR_TO_DIMSUM[ch];
        if (!t) {
            throw new Error(`Unknown dimsum character in order #${tableId}: ${ch}`);
        }
        if (!counts.has(t)) {
            orderOfTypes.push(t);
            counts.set(t, 1);
        } else {
            counts.set(t, counts.get(t)! + 1);
        }
    }
    return {
        tableId,
        items: orderOfTypes.map((type) => ({ type, count: counts.get(type)! })),
    };
}

/**
 * 第 6 关 · 早茶正忙（美术与试玩基准关）
 * 初始蒸笼（从顶到底，后排 1~3，前排 4~6）：
 *   1: 虾包骨  2: 烧挞虾  3: 包骨烧
 *   4: 挞虾    5: 虾烧    6: 骨包
 * 依次出场的订单（共 8 桌）：
 *   #1 虾虾烧 / #2 包挞 / #3 虾虾 / #4 烧烧 / #5 包 / #6 骨骨 / #7 骨 / #8 包挞
 * 参考解法（1-based 摞号）：511222 544313 366（15 步，最多占 1 只碟）
 */
export const LEVEL_6_CONFIG: LevelConfig = {
    id: 6,
    version: 1,
    name: '早茶正忙',
    stacks: [
        parseStack('虾包骨'), // 1 · 后排左
        parseStack('烧挞虾'), // 2 · 后排中
        parseStack('包骨烧'), // 3 · 后排右
        parseStack('挞虾'),   // 4 · 前排左
        parseStack('虾烧'),   // 5 · 前排中
        parseStack('骨包'),   // 6 · 前排右
    ],
    orders: [
        parseOrder(1, '虾虾烧'),
        parseOrder(2, '包挞'),
        parseOrder(3, '虾虾'),
        parseOrder(4, '烧烧'),
        parseOrder(5, '包'),
        parseOrder(6, '骨骨'),
        parseOrder(7, '骨'),
        parseOrder(8, '包挞'),
    ],
    maxActiveOrders: 2,
    plateCount: 3,
    referenceSolution: [5, 1, 1, 2, 2, 2, 5, 4, 4, 3, 1, 3, 3, 6, 6],
};
