import { _decorator, Component, instantiate, Node, Prefab, tween, UIOpacity, Vec3 } from 'cc';
import { ActionEvent, DimSumType, GameState, OrderTicket } from '../data/Types';
import { applyUILayer } from './AssetLoader';
import { FoodItemView } from './FoodItemView';
import { OrderTicketView } from './OrderTicketView';
import { ReserveSlotView } from './ReserveSlotView';
import { StackView } from './StackView';
import { SteamerView } from './SteamerView';

const { ccclass, property } = _decorator;

export interface TurnAnimationContext {
    orderViews: OrderTicketView[];
    stackViews: StackView[];
    reserveSlots: ReserveSlotView[];
    reduceMotion: boolean;
}

/**
 * 跨组件动画与特效调度器。
 * 负责点心/蒸笼抛物线飞行、连送节奏、备餐盘满载轻晃与撤回交叉淡入；
 * 所有起终点均读取场景中落点/视图节点的实时世界坐标，不写死任何静态坐标。
 */
@ccclass('AnimationController')
export class AnimationController extends Component {
    @property(Node)
    public effectsLayer: Node | null = null;

    @property(Node)
    public boardLayer: Node | null = null;

    @property(Node)
    public reserveTrayNode: Node | null = null;

    @property(Prefab)
    public steamerPrefab: Prefab | null = null;

    @property(Prefab)
    public foodItemPrefab: Prefab | null = null;

    @property
    public flyToOrderDuration = 0.22;

    @property
    public flyToPlateDuration = 0.20;

    @property
    public autoChainStagger = 0.08;

    @property
    public undoFadeDuration = 0.15;

    @property
    public arcHeight = 90;

    private reserveTrayRestPos = new Vec3();
    private reserveTrayRestCaptured = false;

    protected onLoad(): void {
        this.captureReserveRestPos();
    }

    public clearEffects(): void {
        if (this.effectsLayer) {
            this.effectsLayer.removeAllChildren();
        }
    }

    /**
     * 按确定性事件队列播放一次点击对应的出餐、暂存、盖印、换票与自动连送动画。
     */
    public async playTurnEvents(
        prevState: GameState,
        events: ActionEvent[],
        ctx: TurnAnimationContext
    ): Promise<void> {
        const reduce = ctx.reduceMotion;

        const visualOrders: OrderTicket[] = prevState.activeOrders.map((o) => ({
            tableId: o.tableId,
            items: o.items.map((it) => ({ ...it })),
        }));
        const visualStacks = prevState.stacks.map((s) => s.slice());
        const visualPlates = prevState.plates.slice();

        for (let i = 0; i < events.length; i++) {
            const ev = events[i];

            if (ev.kind === 'deliver_from_stack') {
                const stackView = ctx.stackViews[ev.stackIndex];
                if (!stackView) continue;

                const startPos = stackView.getTopWorldPos();
                visualStacks[ev.stackIndex].shift();
                stackView.render(visualStacks[ev.stackIndex]);

                const slotIdx = visualOrders.findIndex((o) => o.tableId === ev.tableId);
                const targetPos =
                    slotIdx !== -1 && ctx.orderViews[slotIdx]
                        ? ctx.orderViews[slotIdx].getItemWorldPos(ev.itemIndex)
                        : ctx.orderViews[0]?.node.worldPosition.clone() ?? startPos;

                await this.playFlyArc(ev.dimsum, startPos, targetPos, this.flyToOrderDuration, true, reduce);

                if (slotIdx !== -1 && ctx.orderViews[slotIdx]) {
                    const it = visualOrders[slotIdx].items[ev.itemIndex];
                    it.delivered = it.required - ev.remaining;
                    ctx.orderViews[slotIdx].updateItemRemaining(ev.itemIndex, ev.remaining, reduce);
                }
            } else if (ev.kind === 'store_to_plate') {
                const stackView = ctx.stackViews[ev.stackIndex];
                const reserveSlot = ctx.reserveSlots[ev.plateIndex];
                if (!stackView || !reserveSlot) continue;

                const startPos = stackView.getTopWorldPos();
                visualStacks[ev.stackIndex].shift();
                stackView.render(visualStacks[ev.stackIndex]);

                const targetPos = reserveSlot.getFoodWorldPos();
                await this.playFlyArc(ev.dimsum, startPos, targetPos, this.flyToPlateDuration, false, reduce);

                visualPlates[ev.plateIndex] = ev.dimsum;
                reserveSlot.setFood(ev.dimsum, !reduce);
            } else if (ev.kind === 'order_complete') {
                const slotIdx = visualOrders.findIndex((o) => o.tableId === ev.tableId);
                if (slotIdx !== -1 && ctx.orderViews[slotIdx]) {
                    await ctx.orderViews[slotIdx].playRedStamp(reduce);
                    visualOrders.splice(slotIdx, 1);
                    for (let k = 0; k < ctx.orderViews.length; k++) {
                        ctx.orderViews[k].render(visualOrders[k] ?? null);
                    }
                }
            } else if (ev.kind === 'order_deal') {
                const copy: OrderTicket = {
                    tableId: ev.ticket.tableId,
                    items: ev.ticket.items.map((it) => ({ ...it })),
                };
                visualOrders.push(copy);
                const slot = visualOrders.length - 1;
                if (ctx.orderViews[slot]) {
                    ctx.orderViews[slot].render(copy);
                    await ctx.orderViews[slot].playSlideIn(reduce);
                }
            } else if (ev.kind === 'deliver_from_plate') {
                if (!reduce) {
                    await this.delay(this.autoChainStagger * 1000);
                }
                const reserveSlot = ctx.reserveSlots[ev.plateIndex];
                if (!reserveSlot) continue;

                const startPos = reserveSlot.getFoodWorldPos();
                visualPlates[ev.plateIndex] = null;
                reserveSlot.setFood(null, false);

                const slotIdx = visualOrders.findIndex((o) => o.tableId === ev.tableId);
                const targetPos =
                    slotIdx !== -1 && ctx.orderViews[slotIdx]
                        ? ctx.orderViews[slotIdx].getItemWorldPos(ev.itemIndex)
                        : ctx.orderViews[0]?.node.worldPosition.clone() ?? startPos;

                await this.playFlyArc(ev.dimsum, startPos, targetPos, this.flyToPlateDuration, false, reduce);

                if (slotIdx !== -1 && ctx.orderViews[slotIdx]) {
                    const it = visualOrders[slotIdx].items[ev.itemIndex];
                    it.delivered = it.required - ev.remaining;
                    ctx.orderViews[slotIdx].updateItemRemaining(ev.itemIndex, ev.remaining, reduce);
                }
            }
        }
    }

    /**
     * 飞行短弧动画：送往订单时带竹笼整体缩入小图（表达一笼一份），落碟时仅飞点心。
     */
    public playFlyArc(
        dimsum: DimSumType,
        startWorld: Vec3,
        endWorld: Vec3,
        duration: number,
        withSteamer: boolean,
        reduceMotion: boolean
    ): Promise<void> {
        if (reduceMotion || !this.effectsLayer) {
            return this.delay(45);
        }

        let flyNode: Node | null = null;
        if (withSteamer && this.steamerPrefab) {
            flyNode = instantiate(this.steamerPrefab);
            flyNode.setScale(0.85, 0.85, 1);
            const steamerView = flyNode.getComponent(SteamerView);
            if (steamerView) {
                steamerView.configure(dimsum, { showShadow: false, showFood: true });
            }
        } else if (this.foodItemPrefab) {
            flyNode = instantiate(this.foodItemPrefab);
            flyNode.setScale(0.9, 0.9, 1);
            const foodView = flyNode.getComponent(FoodItemView);
            if (foodView) {
                foodView.setDimSum(dimsum);
            }
        }

        if (!flyNode) {
            return this.delay(45);
        }

        flyNode.name = 'FlyingDimSum';
        flyNode.setParent(this.effectsLayer);
        flyNode.setWorldPosition(startWorld);
        applyUILayer(flyNode);

        const ctrl = new Vec3(
            (startWorld.x + endWorld.x) * 0.5,
            Math.max(startWorld.y, endWorld.y) + this.arcHeight,
            0
        );
        const startScale = flyNode.scale.x;
        const endScale = withSteamer ? 0.42 : 0.86;
        const stateObj = { t: 0 };

        return new Promise((resolve) => {
            tween(stateObj)
                .to(
                    duration,
                    { t: 1 },
                    {
                        easing: 'quadOut',
                        onUpdate: () => {
                            if (!flyNode || !flyNode.isValid) return;
                            const t = stateObj.t;
                            const omt = 1 - t;
                            const x = omt * omt * startWorld.x + 2 * omt * t * ctrl.x + t * t * endWorld.x;
                            const y = omt * omt * startWorld.y + 2 * omt * t * ctrl.y + t * t * endWorld.y;
                            flyNode.setWorldPosition(x, y, 0);
                            const sc = startScale + (endScale - startScale) * t;
                            flyNode.setScale(sc, sc, 1);
                        },
                    }
                )
                .call(() => {
                    if (flyNode && flyNode.isValid) {
                        flyNode.destroy();
                    }
                    resolve();
                })
                .start();
        });
    }

    /**
     * 三碟全满且点到不可直送的笼时，基于备餐区当前初始位置短促轻晃一次。
     */
    public playReserveFullShake(reduceMotion: boolean): void {
        if (reduceMotion || !this.reserveTrayNode) return;
        this.captureReserveRestPos();
        tween(this.reserveTrayNode).stop();
        const bx = this.reserveTrayRestPos.x;
        const by = this.reserveTrayRestPos.y;
        const bz = this.reserveTrayRestPos.z;
        tween(this.reserveTrayNode)
            .to(0.04, { position: new Vec3(bx - 10, by, bz) })
            .to(0.04, { position: new Vec3(bx + 10, by, bz) })
            .to(0.04, { position: new Vec3(bx - 6, by, bz) })
            .to(0.04, { position: new Vec3(bx, by, bz) })
            .start();
    }

    /**
     * 撤回时的棋盘交叉淡入效果。
     */
    public playUndoFade(reduceMotion: boolean): void {
        if (reduceMotion || !this.boardLayer) return;
        const op = this.boardLayer.getComponent(UIOpacity) ?? this.boardLayer.addComponent(UIOpacity);
        tween(op).stop();
        op.opacity = 165;
        tween(op).to(this.undoFadeDuration, { opacity: 255 }).start();
    }

    private captureReserveRestPos(): void {
        if (this.reserveTrayRestCaptured || !this.reserveTrayNode) return;
        this.reserveTrayRestPos.set(this.reserveTrayNode.position);
        this.reserveTrayRestCaptured = true;
    }

    private delay(ms: number): Promise<void> {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
}
