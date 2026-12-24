import { _decorator, Component, Game, game, instantiate, Label, Node, Prefab } from 'cc';
import {
    applyStackClick,
    cloneState,
    createInitialState,
    getEmptyPlateCount,
    previewStackClick,
} from '../core/GameEngine';
import { solveHint } from '../core/HintSolver';
import {
    clearLevelSession,
    loadLevelSession,
    loadPreferences,
    saveLevelSession,
    savePreferences,
} from '../core/SaveManager';
import { LEVEL_6_CONFIG } from '../data/Level6Data';
import { GameState, HistoryEntry, UserPreferences } from '../data/Types';
import { AnimationController } from './AnimationController';
import { AssetLoader } from './AssetLoader';
import { CatView } from './CatView';
import { GameButtonView } from './GameButtonView';
import { OrderTicketView } from './OrderTicketView';
import { OverlayPanels } from './OverlayPanels';
import { ReserveSlotView } from './ReserveSlotView';
import { StackView } from './StackView';

const { ccclass, property } = _decorator;

/**
 * 《饮茶先啦》游戏主控组件。
 * 协调纯逻辑层（GameEngine / HintSolver / SaveManager）与场景/Prefab 视图组件，
 * 不承担任何静态 UI 节点创建或坐标硬编码。
 */
@ccclass('GameController')
export class GameController extends Component {
    @property(Label)
    public levelLabel: Label | null = null;

    @property(CatView)
    public catView: CatView | null = null;

    @property([Node])
    public orderSlots: Node[] = [];

    @property([Node])
    public stackSlots: Node[] = [];

    @property([ReserveSlotView])
    public reserveSlots: ReserveSlotView[] = [];

    @property(GameButtonView)
    public btnPause: GameButtonView | null = null;

    @property(GameButtonView)
    public btnUndo: GameButtonView | null = null;

    @property(GameButtonView)
    public btnHint: GameButtonView | null = null;

    @property(AnimationController)
    public animationController: AnimationController | null = null;

    @property(OverlayPanels)
    public overlays: OverlayPanels | null = null;

    @property(Prefab)
    public orderTicketPrefab: Prefab | null = null;

    @property(Prefab)
    public steamerStackPrefab: Prefab | null = null;

    private state!: GameState;
    private history: HistoryEntry[] = [];
    private prefs: UserPreferences = loadPreferences();
    private isAnimating = false;

    private orderViews: OrderTicketView[] = [];
    private stackViews: StackView[] = [];

    protected async start(): Promise<void> {
        await AssetLoader.preloadAll();

        if (this.levelLabel) {
            this.levelLabel.string = `第 ${LEVEL_6_CONFIG.id} 关`;
        }

        this.bindStaticControls();
        this.mountDynamicSlotViews();
        this.loadOrInitLevel();

        this.catView?.setReduceMotion(this.prefs.reduceMotion);
        this.catView?.playEntryGreeting();

        // 切后台时保存当前已结算盘面
        game.on(Game.EVENT_HIDE, this.onAppHide, this);
    }

    protected onDestroy(): void {
        game.off(Game.EVENT_HIDE, this.onAppHide, this);
    }

    private onAppHide(): void {
        if (this.state) {
            saveLevelSession(this.state, this.history);
        }
    }

    private bindStaticControls(): void {
        this.btnPause?.setOnClick(() => {
            if (this.isAnimating) return;
            this.overlays?.showPauseModal(this.prefs);
        });

        this.btnUndo?.setOnClick(() => this.onUndoClicked());
        this.btnHint?.setOnClick(() => this.onHintClicked());

        this.overlays?.setCallbacks({
            onResume: () => {},
            onRestart: () => this.restartLevel(),
            onUndo: () => this.onUndoClicked(),
            onToggleReduceMotion: () => {
                this.prefs.reduceMotion = !this.prefs.reduceMotion;
                savePreferences(this.prefs);
                this.catView?.setReduceMotion(this.prefs.reduceMotion);
                this.overlays?.showPauseModal(this.prefs);
            },
            onToggleTapPeek: () => {
                this.prefs.peekModeTap = !this.prefs.peekModeTap;
                savePreferences(this.prefs);
                this.overlays?.showPauseModal(this.prefs);
            },
            onCloseModal: () => {},
        });
    }

    /**
     * 在编辑器摆放好的 OrderSlot / StackSlot 落点下挂载对应 Prefab 视图（若编辑器内已放置实例则直接复用）。
     */
    private mountDynamicSlotViews(): void {
        this.orderViews = [];
        for (let i = 0; i < this.orderSlots.length; i++) {
            const slotNode = this.orderSlots[i];
            if (!slotNode) continue;

            let view = slotNode.getComponentInChildren(OrderTicketView);
            if (!view && this.orderTicketPrefab) {
                const instance = instantiate(this.orderTicketPrefab);
                instance.name = `OrderTicket_${i}`;
                instance.setParent(slotNode);
                instance.setPosition(0, 0, 0);
                view = instance.getComponent(OrderTicketView);
            }

            if (view) {
                view.setOnTap(() => {
                    if (!this.canInteract()) return;
                    this.overlays?.showUpcomingOrders(this.state);
                });
                this.orderViews.push(view);
            }
        }

        this.stackViews = [];
        for (let i = 0; i < this.stackSlots.length; i++) {
            const slotNode = this.stackSlots[i];
            if (!slotNode) continue;

            let view = slotNode.getComponentInChildren(StackView);
            if (!view && this.steamerStackPrefab) {
                const instance = instantiate(this.steamerStackPrefab);
                instance.name = `SteamerStack_${i}`;
                instance.setParent(slotNode);
                instance.setPosition(0, 0, 0);
                view = instance.getComponent(StackView);
            }

            if (view) {
                view.init(i, {
                    canInteract: () => this.canInteract(),
                    isTapPeekMode: () => this.prefs.peekModeTap,
                    isReduceMotion: () => this.prefs.reduceMotion,
                    onPressStart: (idx) => this.onStackPressStart(idx),
                    onPressCancel: () => this.clearTargetHighlights(),
                    onLongPressPeek: (idx) => {
                        const anchorWorld = this.stackViews[idx]?.getBaseWorldPos() ?? slotNode.worldPosition.clone();
                        this.overlays?.showPeekStack(
                            idx,
                            this.state.stacks[idx],
                            anchorWorld,
                            this.prefs.peekModeTap
                        );
                    },
                    onLongPressEnd: () => {
                        this.overlays?.hidePeekStack();
                    },
                    onCommitClick: (idx) => {
                        void this.onStackClicked(idx);
                    },
                });
                this.stackViews.push(view);
            }
        }
    }

    private loadOrInitLevel(): void {
        const saved = loadLevelSession(LEVEL_6_CONFIG.id, LEVEL_6_CONFIG.version);
        if (saved && saved.state && saved.state.status === 'playing') {
            this.state = saved.state;
            this.history = saved.history ?? [];
        } else {
            this.state = createInitialState(LEVEL_6_CONFIG);
            this.history = [];
        }

        this.renderFullState();

        if (this.state.status === 'error') {
            this.overlays?.showToast(this.state.errorMessage ?? '关卡数据异常', 3500);
        }
    }

    private restartLevel(): void {
        this.isAnimating = false;
        this.animationController?.clearEffects();
        clearLevelSession(LEVEL_6_CONFIG.id);
        this.state = createInitialState(LEVEL_6_CONFIG);
        this.history = [];
        this.catView?.resetToNormal();
        this.renderFullState();
    }

    private canInteract(): boolean {
        return !this.isAnimating && !(this.overlays?.isModalOpen() ?? false) && this.state?.status === 'playing';
    }

    private onStackPressStart(stackIndex: number): void {
        this.clearTargetHighlights();
        const target = previewStackClick(this.state, stackIndex);
        if (target.kind === 'order') {
            this.orderViews[target.slotIndex]?.setHighlighted(true);
        } else if (target.kind === 'plate') {
            this.reserveSlots[target.plateIndex]?.setHighlighted(true);
        }
    }

    private clearTargetHighlights(): void {
        for (const ov of this.orderViews) {
            ov.setHighlighted(false);
        }
        for (const slot of this.reserveSlots) {
            slot?.setHighlighted(false);
        }
    }

    private async onStackClicked(stackIndex: number): Promise<void> {
        if (!this.canInteract()) return;

        for (const sv of this.stackViews) sv.clearHintSparkle();

        const prevSnapshot = cloneState(this.state);
        const prevEmptyPlates = getEmptyPlateCount(prevSnapshot);
        const result = applyStackClick(this.state, stackIndex);

        if (!result.accepted) {
            if (result.reason === 'plates_full') {
                this.animationController?.playReserveFullShake(this.prefs.reduceMotion);
            }
            return;
        }

        // 先提交权威状态与存档，避免动画中途切后台导致重复发菜
        this.history.push({ clickedStackIndex: stackIndex, prevState: prevSnapshot });
        this.state = result.state;
        saveLevelSession(this.state, this.history);

        this.isAnimating = true;
        if (this.animationController) {
            await this.animationController.playTurnEvents(prevSnapshot, result.events, {
                orderViews: this.orderViews,
                stackViews: this.stackViews,
                reserveSlots: this.reserveSlots,
                reduceMotion: this.prefs.reduceMotion,
            });
        }
        this.renderFullState();
        this.isAnimating = false;

        // 橘猫表情优先级：过关/卡住 > 连单/完成 > 只剩一只空碟
        const nowEmptyPlates = getEmptyPlateCount(this.state);
        if (this.state.status === 'cleared') {
            this.catView?.reactCleared();
            setTimeout(() => {
                this.overlays?.showClearedModal(this.state);
            }, this.prefs.reduceMotion ? 120 : 380);
        } else if (this.state.status === 'stuck') {
            this.catView?.reactStuck();
            setTimeout(() => {
                this.overlays?.showStuckModal(this.history.length > 0);
            }, this.prefs.reduceMotion ? 120 : 320);
        } else if (result.completedOrdersInTurn >= 2 || result.autoDeliveredCount > 0) {
            this.catView?.reactHappy(1600);
        } else if (result.completedOrdersInTurn === 1) {
            this.catView?.reactHappy(1100);
        } else if (prevEmptyPlates > 1 && nowEmptyPlates === 1) {
            this.catView?.reactLook(1500);
        }
    }

    private onUndoClicked(): void {
        if (this.isAnimating || (this.overlays?.isModalOpen() ?? false)) return;
        if (this.history.length === 0) {
            this.overlays?.showToast('已经是开局盘面啦', 1400);
            return;
        }

        const entry = this.history.pop()!;
        this.state = cloneState(entry.prevState);
        saveLevelSession(this.state, this.history);

        for (const sv of this.stackViews) sv.clearHintSparkle();
        this.catView?.resetToNormal();
        this.renderFullState();
        this.animationController?.playUndoFade(this.prefs.reduceMotion);
    }

    private onHintClicked(): void {
        if (!this.canInteract()) return;

        for (const sv of this.stackViews) sv.clearHintSparkle();
        const hint = solveHint(this.state);

        if (hint.status === 'found') {
            this.catView?.reactLook(2000);
            this.stackViews[hint.stackIndex]?.showHintSparkle();
        } else if (hint.status === 'unsolvable') {
            this.overlays?.showToast('当前局面无解，建议撤回一步试试', 2400);
        } else {
            this.overlays?.showToast('暂时没有提示', 2000);
        }
    }

    private renderFullState(): void {
        this.clearTargetHighlights();

        for (let i = 0; i < this.orderViews.length; i++) {
            this.orderViews[i].render(this.state.activeOrders[i] ?? null);
        }

        for (let i = 0; i < this.stackViews.length; i++) {
            this.stackViews[i].render(this.state.stacks[i] ?? []);
        }

        for (let i = 0; i < this.reserveSlots.length; i++) {
            this.reserveSlots[i]?.setFood(this.state.plates[i] ?? null, false);
        }

        this.btnUndo?.setEnabled(this.history.length > 0);
    }
}
