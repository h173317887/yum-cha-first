import {
    ActionEvent,
    ALL_DIMSUM_TYPES,
    DimSumType,
    GameState,
    GameStatus,
    LevelConfig,
    MoveResult,
    OrderTicket,
    PreviewTarget,
} from '../data/Types';

function cloneTicket(ticket: OrderTicket): OrderTicket {
    return {
        tableId: ticket.tableId,
        items: ticket.items.map((it) => ({ ...it })),
    };
}

export function cloneState(state: GameState): GameState {
    return {
        levelId: state.levelId,
        levelVersion: state.levelVersion,
        stacks: state.stacks.map((s) => s.slice()),
        activeOrders: state.activeOrders.map(cloneTicket),
        nextOrderIndex: state.nextOrderIndex,
        allOrders: state.allOrders.map(cloneTicket),
        plates: state.plates.slice(),
        maxActiveOrders: state.maxActiveOrders,
        moveCount: state.moveCount,
        maxPlatesUsed: state.maxPlatesUsed,
        completedTables: state.completedTables,
        status: state.status,
        errorMessage: state.errorMessage,
    };
}

/**
 * 校验同品类供需守恒：剩余笼数 + 暂存份数 === 当前欠单份数 + 后续欠单份数
 */
export function verifySupplyDemandInvariant(state: GameState): { valid: boolean; detail?: string } {
    const supply: Record<DimSumType, number> = {
        shrimp_dumpling: 0,
        siu_mai: 0,
        char_siu_bao: 0,
        egg_tart: 0,
        spare_ribs: 0,
        chicken_feet: 0,
    };
    const demand: Record<DimSumType, number> = {
        shrimp_dumpling: 0,
        siu_mai: 0,
        char_siu_bao: 0,
        egg_tart: 0,
        spare_ribs: 0,
        chicken_feet: 0,
    };

    for (const stack of state.stacks) {
        for (const d of stack) {
            supply[d]++;
        }
    }
    for (const p of state.plates) {
        if (p !== null) {
            supply[p]++;
        }
    }
    for (const order of state.activeOrders) {
        for (const it of order.items) {
            demand[it.type] += Math.max(0, it.required - it.delivered);
        }
    }
    for (let i = state.nextOrderIndex; i < state.allOrders.length; i++) {
        for (const it of state.allOrders[i].items) {
            demand[it.type] += Math.max(0, it.required - it.delivered);
        }
    }

    for (const t of ALL_DIMSUM_TYPES) {
        if (supply[t] !== demand[t]) {
            return {
                valid: false,
                detail: `关卡 #${state.levelId} 数据异常：${t} 供应(${supply[t]})与需求(${demand[t]})不一致`,
            };
        }
    }
    return { valid: true };
}

export function createInitialState(config: LevelConfig): GameState {
    const allOrders: OrderTicket[] = config.orders.map((o) => ({
        tableId: o.tableId,
        items: o.items.map((it) => ({
            type: it.type,
            required: it.count,
            delivered: 0,
        })),
    }));

    const activeCount = Math.min(config.maxActiveOrders, allOrders.length);
    const activeOrders = allOrders.slice(0, activeCount).map(cloneTicket);
    const plates: (DimSumType | null)[] = new Array(config.plateCount).fill(null);

    const state: GameState = {
        levelId: config.id,
        levelVersion: config.version,
        stacks: config.stacks.map((s) => s.slice()),
        activeOrders,
        nextOrderIndex: activeCount,
        allOrders,
        plates,
        maxActiveOrders: config.maxActiveOrders,
        moveCount: 0,
        maxPlatesUsed: 0,
        completedTables: 0,
        status: 'playing',
    };

    const check = verifySupplyDemandInvariant(state);
    if (!check.valid) {
        state.status = 'error';
        state.errorMessage = check.detail;
        return state;
    }

    state.status = evaluateStatus(state);
    return state;
}

/**
 * 找到需要该点心、且票号（tableId）最小的当前有效订单。
 */
function findMatchingOrder(
    activeOrders: OrderTicket[],
    dimsum: DimSumType
): { slotIndex: number; itemIndex: number; tableId: number } | null {
    let best: { slotIndex: number; itemIndex: number; tableId: number } | null = null;
    for (let s = 0; s < activeOrders.length; s++) {
        const order = activeOrders[s];
        for (let i = 0; i < order.items.length; i++) {
            const item = order.items[i];
            if (item.type === dimsum && item.delivered < item.required) {
                if (!best || order.tableId < best.tableId) {
                    best = { slotIndex: s, itemIndex: i, tableId: order.tableId };
                }
                break;
            }
        }
    }
    return best;
}

function isOrderComplete(order: OrderTicket): boolean {
    return order.items.every((it) => it.delivered >= it.required);
}

export function getEmptyPlateCount(state: GameState): number {
    let count = 0;
    for (const p of state.plates) {
        if (p === null) count++;
    }
    return count;
}

export function getUsedPlateCount(state: GameState): number {
    return state.plates.length - getEmptyPlateCount(state);
}

/**
 * 预览按下某一摞顶笼时的去向（直送某桌 / 暂存某碟 / 空间不足）。
 */
export function previewStackClick(state: GameState, stackIndex: number): PreviewTarget {
    if (state.status !== 'playing') return { kind: 'blocked' };
    const stack = state.stacks[stackIndex];
    if (!stack || stack.length === 0) return { kind: 'blocked' };

    const top = stack[0];
    const match = findMatchingOrder(state.activeOrders, top);
    if (match) {
        return { kind: 'order', tableId: match.tableId, slotIndex: match.slotIndex };
    }

    const emptyPlate = state.plates.indexOf(null);
    if (emptyPlate !== -1) {
        return { kind: 'plate', plateIndex: emptyPlate };
    }

    return { kind: 'blocked' };
}

/**
 * 严格按第三章第 3 节顺序判定本轮结算后的局面状态。
 */
export function evaluateStatus(state: GameState): GameStatus {
    const check = verifySupplyDemandInvariant(state);
    if (!check.valid) {
        state.errorMessage = check.detail;
        return 'error';
    }

    const allStacksEmpty = state.stacks.every((s) => s.length === 0);
    const allPlatesEmpty = state.plates.every((p) => p === null);
    const allOrdersDone = state.activeOrders.length === 0 && state.nextOrderIndex >= state.allOrders.length;

    // 1. 当前单、待上单、所有蒸笼和备餐碟都空了，过关。
    if (allOrdersDone && allStacksEmpty && allPlatesEmpty) {
        return 'cleared';
    }

    // 2. 任意一摞的顶层能直接上桌，继续玩（即使三只碟全满）。
    for (const stack of state.stacks) {
        if (stack.length > 0 && findMatchingOrder(state.activeOrders, stack[0]) !== null) {
            return 'playing';
        }
    }

    // 3. 还有可取的蒸笼和空碟，继续玩。
    const hasNonEmptyStack = !allStacksEmpty;
    const hasEmptyPlate = state.plates.some((p) => p === null);
    if (hasNonEmptyStack && hasEmptyPlate) {
        return 'playing';
    }

    // 4. 有订单未完成，三只碟已满，所有非空摞的顶层都无法直送 -> 暂时上不了菜。
    if (!allOrdersDone && !hasEmptyPlate) {
        return 'stuck';
    }

    // 5. 其他异常状态（如蒸笼已空但订单未完成）
    state.errorMessage = `关卡 #${state.levelId} 出现不可达状态`;
    return 'error';
}

/**
 * 执行一次有效点击：纯函数，不修改原 state，返回结算后的新状态及有序事件列表。
 */
export function applyStackClick(state: GameState, stackIndex: number): MoveResult {
    if (state.status !== 'playing') {
        return {
            accepted: false,
            reason: 'not_playing',
            events: [],
            state,
            autoDeliveredCount: 0,
            completedOrdersInTurn: 0,
        };
    }

    const srcStack = state.stacks[stackIndex];
    if (!srcStack || srcStack.length === 0) {
        return {
            accepted: false,
            reason: 'empty_stack',
            events: [],
            state,
            autoDeliveredCount: 0,
            completedOrdersInTurn: 0,
        };
    }

    const top = srcStack[0];
    const directMatch = findMatchingOrder(state.activeOrders, top);
    const emptyPlateIdx = directMatch ? -1 : state.plates.indexOf(null);

    // 暂时没人要且没空碟：不取走，不记步，不产生撤回记录
    if (!directMatch && emptyPlateIdx === -1) {
        return {
            accepted: false,
            reason: 'plates_full',
            events: [],
            state,
            autoDeliveredCount: 0,
            completedOrdersInTurn: 0,
        };
    }

    const next = cloneState(state);
    const events: ActionEvent[] = [];
    let autoDeliveredCount = 0;
    let completedOrdersInTurn = 0;

    // 取出顶层一笼
    const taken = next.stacks[stackIndex].shift()!;
    next.moveCount++;

    if (directMatch) {
        const order = next.activeOrders[directMatch.slotIndex];
        const item = order.items[directMatch.itemIndex];
        item.delivered++;
        events.push({
            kind: 'deliver_from_stack',
            stackIndex,
            dimsum: taken,
            tableId: order.tableId,
            itemIndex: directMatch.itemIndex,
            remaining: item.required - item.delivered,
        });
    } else {
        next.plates[emptyPlateIdx] = taken;
        const used = getUsedPlateCount(next);
        if (used > next.maxPlatesUsed) {
            next.maxPlatesUsed = used;
        }
        events.push({
            kind: 'store_to_plate',
            stackIndex,
            dimsum: taken,
            plateIndex: emptyPlateIdx,
        });
    }

    // 处理整桌配齐 -> 撤单靠左 -> 补入新单 -> 从最左碟重新检查自动连送
    let progress = true;
    while (progress) {
        progress = false;

        // 先检查是否有已配齐的订单
        const doneSlot = next.activeOrders.findIndex(isOrderComplete);
        if (doneSlot !== -1) {
            const doneOrder = next.activeOrders[doneSlot];
            events.push({
                kind: 'order_complete',
                tableId: doneOrder.tableId,
                slotIndex: doneSlot,
            });
            next.activeOrders.splice(doneSlot, 1);
            next.completedTables++;
            completedOrdersInTurn++;

            // 补入下一单（放右侧空位）
            if (next.nextOrderIndex < next.allOrders.length && next.activeOrders.length < next.maxActiveOrders) {
                const dealt = cloneTicket(next.allOrders[next.nextOrderIndex]);
                next.nextOrderIndex++;
                next.activeOrders.push(dealt);
                events.push({
                    kind: 'order_deal',
                    ticket: cloneTicket(dealt),
                    slotIndex: next.activeOrders.length - 1,
                });
            }

            // 补单后重新循环，检查备餐碟自动出餐
            progress = true;
            continue;
        }

        // 从左向右扫描备餐碟，找第一只能自动出餐的碟，按票号优先交付
        for (let p = 0; p < next.plates.length; p++) {
            const plateItem = next.plates[p];
            if (plateItem === null) continue;

            const plateMatch = findMatchingOrder(next.activeOrders, plateItem);
            if (plateMatch) {
                next.plates[p] = null;
                const order = next.activeOrders[plateMatch.slotIndex];
                const item = order.items[plateMatch.itemIndex];
                item.delivered++;
                autoDeliveredCount++;

                events.push({
                    kind: 'deliver_from_plate',
                    plateIndex: p,
                    dimsum: plateItem,
                    tableId: order.tableId,
                    itemIndex: plateMatch.itemIndex,
                    remaining: item.required - item.delivered,
                });

                // 每次交付后回到外层循环：若配齐则先补单，再从最左碟重新检查
                progress = true;
                break;
            }
        }
    }

    next.status = evaluateStatus(next);

    return {
        accepted: true,
        events,
        state: next,
        autoDeliveredCount,
        completedOrdersInTurn,
    };
}

/**
 * 供求解器去重的紧凑局面键：仅包含蒸笼次序、各碟位置与内容、当前票剩余与后续票位置。
 */
export function serializeStateKey(state: GameState): string {
    const stacksKey = state.stacks.map((s) => s.join(',')).join('|');
    const platesKey = state.plates.map((p) => (p === null ? '_' : p)).join(',');
    const ordersKey = state.activeOrders
        .map((o) => `${o.tableId}:${o.items.map((it) => it.required - it.delivered).join('.')}`)
        .join(';');
    return `${stacksKey}#${platesKey}#${ordersKey}#${state.nextOrderIndex}`;
}
