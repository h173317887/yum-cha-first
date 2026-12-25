// 输入仅含合法点击。盘格按单层计，序号沿用输入顺序。
type Choice = { height: number; direct: boolean };

export function highestIndices(choices: Choice[], deliverFirst: boolean): number[] {
    const requireDirect = deliverFirst && choices.some(c => c.direct);
    let height = 0;
    const indices: number[] = [];
    choices.forEach((c, i) => {
        if ((requireDirect && !c.direct) || c.height < height) return;
        if (c.height > height) {
            indices.length = 0;
            height = c.height;
        }
        indices.push(i);
    });
    return indices;
}
