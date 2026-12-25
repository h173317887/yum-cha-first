import assert from 'node:assert/strict';
import { DIMSUM_META, DimSumType, LevelConfig } from '../assets/scripts/data/Types';
import { LEVEL_6_CONFIG } from '../assets/scripts/data/Level6Data';

// GDD 0.5 第六章。每摞从顶到底，盘格按 A、B、C、D 排列。
type Row = [id: number, name: string, piles: string, cells: string, tickets: string,
    route: string, minPlates: number, routePeak: number];

const rows: Row[] = [
    [1, '第一桌客', '虾 烧 虾', '', '虾虾烧', '123', 0, 0],
    [2, '街坊来了', '虾包 烧虾 包烧', '', '虾烧 包虾 包烧', '112233', 0, 0],
    [3, '借只碟先', '挞虾 包烧 挞包', '', '虾 烧 挞包 挞包', '112233', 1, 1],
    [4, '满座啦', '挞虾虾 包烧烧 骨 骨', '', '虾烧 虾烧 挞包 骨骨', '31112224', 2, 3],
    [5, '早市小考', '包虾烧 挞虾烧 骨骨包 挞包虾', '', '虾虾 烧烧 包包 挞挞 骨骨 包虾', '111222433344', 2, 2],
    [6, '早茶正忙', '虾包骨 烧挞虾 包骨烧 挞虾 虾烧 骨包', '', '虾虾烧 包挞 虾虾 烧烧 包 骨骨 骨 包挞', '511222544313366', 1, 1],
    [7, '两笼虾饺', '虾骨包 骨包包 烧挞烧 虾挞虾 包骨烧 烧挞虾', '', '包虾 挞挞 包烧 烧虾 烧包 烧包 虾虾 骨骨 挞骨', '153322342464661155', 2, 2],
    [8, '新菜上桌', '挞烧虾烧 虾挞包包 骨凤包凤 骨烧虾烧 凤骨挞虾', '', '烧虾 凤虾 包凤 包挞 骨骨 凤虾 虾包 烧烧 骨挞 烧挞', '25111222334334415455', 2, 2],
    [9, '留一只碟', '包虾骨挞 烧挞烧骨 包凤包挞 凤凤挞骨 虾包虾烧 骨虾烧凤', '', '烧烧 骨包 凤虾 挞包 骨包 包烧 凤烧 骨挞 挞挞 凤凤 虾虾 骨虾', '126142213133555523446646', 3, 3],
    [10, '午市高峰', '挞虾凤包 包骨烧挞 骨骨包虾 凤包烧虾 凤虾骨挞 包骨挞烧', '', '虾烧 凤凤 挞包 骨骨 虾挞 包虾 包包 挞包 挞虾 骨凤 骨烧 骨烧', '112221324133346446655556', 3, 3],
    [11, '新来的拼盘', '虾烧 挞包 骨虾 烧挞', '包挞', '虾包 烧挞 挞骨 虾烧 包挞', 'A1B1232344', 0, 0],
    [12, '任君挑选', '虾烧包 挞骨虾 包挞烧 骨虾包', '虾糕挞糕', '虾烧 糕包 包挞 糕虾 虾虾 挞包 骨骨 烧挞', 'A3B2111D3444223C', 1, 1],
    [13, '街坊加单', '烧虾骨 包烧糕 挞骨包 凤虾烧 包糕虾', '虾糕挞凤', '虾挞 烧骨 虾糕 糕挞 虾烧 虾糕 骨包 包包 凤凤 烧', '1113ABC22244335554D', 2, 2],
    [14, '茶楼满座', '骨虾烧 烧挞骨 包凤包 挞卷虾 凤糕虾 包烧挞', '虾凤糕卷', '卷骨 凤烧 糕包 烧骨 糕包 虾卷 包虾 挞挞 虾凤 虾烧 凤挞', '12535D66C12253344146AB', 2, 2],
    [15, '今日收档', '骨虾糕 包烧凤 挞骨包 凤卷虾 卷烧挞 骨虾烧', '虾包糕挞', '包糕 虾挞 虾虾 虾凤 卷烧 包凤 烧包 烧挞 骨糕 卷骨 挞骨', '23AC4112442B336661555D', 3, 3],
];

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
        id, name, version: 1, maxActiveOrders: 2, plateCount: 3,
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

export const levels = rows.map(fixture);
