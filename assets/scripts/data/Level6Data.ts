import { LEVEL_LAYOUTS } from './LevelLayouts';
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

// 美术与试玩基准关。保留顶层与前四步换单，版本 2 调整底层和后单。
const [id, name, piles, , tickets] = LEVEL_LAYOUTS[5];
export const LEVEL_6_CONFIG: LevelConfig = {
    id,
    version: 2,
    name,
    stacks: piles.split(' ').map(parseStack),
    orders: tickets.split(' ').map((ticket, i) => parseOrder(i + 1, ticket)),
    maxActiveOrders: 2,
    plateCount: 3,
    referenceSolution: [5, 1, 1, 2, 2, 2, 5, 4, 4, 3, 1, 3, 3, 6, 6],
};
