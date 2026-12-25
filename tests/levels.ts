import assert from 'node:assert/strict';
import { DIMSUM_META, DimSumType, LevelConfig } from '../assets/scripts/data/Types';
import { LEVEL_6_CONFIG } from '../assets/scripts/data/Level6Data';
import { LEVEL_LAYOUTS, LevelLayout } from '../assets/scripts/data/LevelLayouts';

type Answer = [route: string, minPlates: number, routePeak: number];
type Row = [...LevelLayout, ...Answer];

// 参考解和容量仅供验收，策略只能拿到关卡配置。
const answers: Record<number, Answer> = {
    1: ['123', 0, 0],
    2: ['112233', 0, 0],
    3: ['112233', 1, 1],
    4: ['31112224', 2, 3],
    5: ['111224432334', 2, 2],
    6: ['511222544313366', 1, 1],
    7: ['134411554566633222', 2, 2],
    8: ['25122153313444412355', 2, 2],
    9: ['233251336511255244414666', 3, 3],
    10: ['112221326163336655554444', 3, 3],
    11: ['A1B1223344', 0, 0],
    12: ['11B331DA12242C44', 1, 1],
    13: ['111ABC4D22244353355', 2, 2],
    14: ['24D33A12216663B415554C', 2, 2],
    15: ['23AC4112442B133555666D', 3, 3],
};

const foods = new Map(Object.values(DIMSUM_META).map(m => [m.shortChar, m.type]));
// 只在试算里补充两种占位标识，正式引擎的品类校验还没有覆盖它们。
for (const [ch, token] of [['糕', 'test_cake'], ['卷', 'test_roll']]) {
    if (!foods.has(ch)) foods.set(ch, token as DimSumType);
}

export function food(ch: string): DimSumType {
    const token = foods.get(ch);
    assert(token, '未识别的点心 ' + ch);
    return token;
}

export function fixture([id, name, piles, cells, tickets, route, minPlates, routePeak]: Row) {
    const stacks = piles.split(' ');
    const keys = '123456'.slice(0, stacks.length) + 'ABCD'.slice(0, cells.length);
    // 每个盘格只能取一次，按独立的单层摞推演，取走后保留空位。
    const sources = [...stacks, ...cells];
    const orders = tickets.split(' ');
    assert.deepEqual([...sources.join('')].sort(), [...orders.join('')].sort(), name);
    assert.equal(route.length, sources.join('').length);
    const config: LevelConfig = {
        id, name, version: id === 6 ? 2 : 1, maxActiveOrders: 2, plateCount: 3,
        stacks: sources.map(s => [...s].map(food)),
        orders: orders.map((s, i) => ({
            tableId: i + 1,
            items: [...new Set(s)].map(ch => ({
                type: food(ch), count: [...s].filter(c => c === ch).length,
            })),
        })),
    };
    if (id === 6) {
        assert.deepEqual(LEVEL_6_CONFIG, { ...config, referenceSolution: [...route].map(Number) });
    }
    return { config: id === 6 ? LEVEL_6_CONFIG : config, keys, route, minPlates, routePeak, cells };
}

export const levels = LEVEL_LAYOUTS.map(row => fixture([...row, ...answers[row[0]]]));
