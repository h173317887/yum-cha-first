export type DimSumType =
    | 'shrimp_dumpling'
    | 'siu_mai'
    | 'char_siu_bao'
    | 'egg_tart'
    | 'spare_ribs'
    | 'chicken_feet';

export interface DimSumMeta {
    type: DimSumType;
    name: string;
    shortChar: string;
    spritePath: string;
}

export const DIMSUM_META: Record<DimSumType, DimSumMeta> = {
    shrimp_dumpling: {
        type: 'shrimp_dumpling',
        name: '虾饺',
        shortChar: '虾',
        spritePath: 'dimsum/shrimp_dumpling/spriteFrame',
    },
    siu_mai: {
        type: 'siu_mai',
        name: '烧卖',
        shortChar: '烧',
        spritePath: 'dimsum/siu_mai/spriteFrame',
    },
    char_siu_bao: {
        type: 'char_siu_bao',
        name: '叉烧包',
        shortChar: '包',
        spritePath: 'dimsum/char_siu_bao/spriteFrame',
    },
    egg_tart: {
        type: 'egg_tart',
        name: '蛋挞',
        shortChar: '挞',
        spritePath: 'dimsum/egg_tart/spriteFrame',
    },
    spare_ribs: {
        type: 'spare_ribs',
        name: '排骨',
        shortChar: '骨',
        // Existing sprite asset in assets/dimsum/ for spare ribs
        spritePath: 'dimsum/beancurd_roll/spriteFrame',
    },
    chicken_feet: {
        type: 'chicken_feet',
        name: '凤爪',
        shortChar: '凤',
        spritePath: 'dimsum/chicken_feet/spriteFrame',
    },
};

export const ALL_DIMSUM_TYPES: DimSumType[] = [
    'shrimp_dumpling',
    'siu_mai',
    'char_siu_bao',
    'egg_tart',
    'spare_ribs',
    'chicken_feet',
];

export interface OrderItem {
    type: DimSumType;
    required: number;
    delivered: number;
}

export interface OrderTicket {
    tableId: number;
    items: OrderItem[];
}

export interface LevelOrderConfig {
    tableId: number;
    items: { type: DimSumType; count: number }[];
}

export interface LevelConfig {
    id: number;
    version: number;
    name: string;
    /** Each stack is ordered from TOP (index 0) to BOTTOM (last index). */
    stacks: DimSumType[][];
    orders: LevelOrderConfig[];
    maxActiveOrders: number;
    plateCount: number;
    /** Optional 1-based stack click sequence for automated verification. */
    referenceSolution?: number[];
}

export type GameStatus = 'playing' | 'cleared' | 'stuck' | 'error';

export interface GameState {
    levelId: number;
    levelVersion: number;
    /** Each stack is ordered from TOP (index 0) to BOTTOM (last index). */
    stacks: DimSumType[][];
    /** Currently active order tickets (max 2, index 0 is left slot, index 1 is right slot). */
    activeOrders: OrderTicket[];
    /** Index into allOrders for the next ticket to be dealt. */
    nextOrderIndex: number;
    /** Full immutable sequence of all order tickets for this level. */
    allOrders: OrderTicket[];
    /** Staging plates (length 3), null means empty. */
    plates: (DimSumType | null)[];
    maxActiveOrders: number;
    moveCount: number;
    maxPlatesUsed: number;
    completedTables: number;
    status: GameStatus;
    errorMessage?: string;
}

export type ActionEvent =
    | {
          kind: 'deliver_from_stack';
          stackIndex: number;
          dimsum: DimSumType;
          tableId: number;
          itemIndex: number;
          remaining: number;
      }
    | {
          kind: 'store_to_plate';
          stackIndex: number;
          dimsum: DimSumType;
          plateIndex: number;
      }
    | {
          kind: 'order_complete';
          tableId: number;
          slotIndex: number;
      }
    | {
          kind: 'order_deal';
          ticket: OrderTicket;
          slotIndex: number;
      }
    | {
          kind: 'deliver_from_plate';
          plateIndex: number;
          dimsum: DimSumType;
          tableId: number;
          itemIndex: number;
          remaining: number;
      };

export interface MoveResult {
    accepted: boolean;
    reason?: 'empty_stack' | 'plates_full' | 'not_playing';
    events: ActionEvent[];
    state: GameState;
    autoDeliveredCount: number;
    completedOrdersInTurn: number;
}

export type PreviewTarget =
    | { kind: 'order'; tableId: number; slotIndex: number }
    | { kind: 'plate'; plateIndex: number }
    | { kind: 'blocked' };

export interface HistoryEntry {
    clickedStackIndex: number;
    prevState: GameState;
}

export interface UserPreferences {
    reduceMotion: boolean;
    soundEnabled: boolean;
    peekModeTap: boolean;
}
