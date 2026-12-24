import {
    _decorator,
    Color,
    Component,
    EventTouch,
    Graphics,
    instantiate,
    Node,
    Prefab,
    tween,
    UIOpacity,
    UITransform,
    Vec2,
    Vec3,
} from 'cc';
import { DimSumType } from '../data/Types';
import { applyUILayer } from './AssetLoader';
import { SteamerView } from './SteamerView';

const { ccclass, property } = _decorator;

export interface StackCallbacks {
    canInteract: () => boolean;
    isTapPeekMode: () => boolean;
    isReduceMotion: () => boolean;
    onPressStart: (stackIndex: number) => void;
    onPressCancel: (stackIndex: number) => void;
    onLongPressPeek: (stackIndex: number) => void;
    onLongPressEnd: () => void;
    onCommitClick: (stackIndex: number) => void;
}

/**
 * 单摞蒸笼视图组件（挂载于 SteamerStack Prefab）。
 * 位置完全由场景中的 StackSlot 落点节点决定，内部通过 Steamer Prefab 从底向上逐层堆叠，
 * 支持轻点抬笼、滑开取消、长按展开下层与提示星光。
 */
@ccclass('StackView')
export class StackView extends Component {
    @property(Node)
    public emptyMark: Node | null = null;

    @property(Node)
    public layersRoot: Node | null = null;

    @property(Node)
    public hintSparkle: Node | null = null;

    @property(Prefab)
    public steamerPrefab: Prefab | null = null;

    @property
    public steamerSize = 186;

    @property
    public layerStepY = 50;

    @property
    public pressLiftY = 16;

    @property
    public pressLiftDuration = 0.08;

    @property
    public longPressDuration = 0.35;

    public stackIndex = 0;

    private hitArea: UITransform | null = null;
    private topSteamerView: SteamerView | null = null;
    private topLayerNode: Node | null = null;
    private topLayerRestY = 0;
    private items: DimSumType[] = [];

    private callbacks: StackCallbacks | null = null;
    private isPressing = false;
    private isCancelled = false;
    private isPeeking = false;
    private longPressTimer: ReturnType<typeof setTimeout> | null = null;

    protected onLoad(): void {
        this.hitArea = this.getComponent(UITransform) ?? this.addComponent(UITransform);
        this.ensureEmptyMarkGraphic();
        this.ensureHintSparkleGraphic();
        if (this.hintSparkle) {
            this.hintSparkle.active = false;
        }
        this.bindTouchEvents();
    }

    protected onDestroy(): void {
        this.clearLongPressTimer();
        this.unbindTouchEvents();
    }

    public init(stackIndex: number, callbacks: StackCallbacks): void {
        this.stackIndex = stackIndex;
        this.callbacks = callbacks;
    }

    public render(stack: DimSumType[]): void {
        this.items = stack.slice();
        this.cancelPressInternal(false);
        this.topLayerNode = null;
        this.topSteamerView = null;

        if (this.layersRoot) {
            this.layersRoot.removeAllChildren();
        }

        if (stack.length === 0) {
            if (this.emptyMark) this.emptyMark.active = true;
            if (this.hintSparkle) this.hintSparkle.active = false;
            return;
        }

        if (this.emptyMark) this.emptyMark.active = false;
        const count = stack.length;

        if (this.layersRoot && this.steamerPrefab) {
            // 严格从底向上绘制（stack[count-1] 最底，stack[0] 最顶）
            for (let depth = count - 1; depth >= 0; depth--) {
                const levelFromBottom = count - 1 - depth;
                const y = levelFromBottom * this.layerStepY;
                const dimsum = stack[depth];
                const isTop = depth === 0;
                const isSecond = depth === 1;

                const layerNode = instantiate(this.steamerPrefab);
                layerNode.name = `Layer_${depth}`;
                layerNode.setParent(this.layersRoot);
                layerNode.setPosition(0, y, 0);

                const steamerView = layerNode.getComponent(SteamerView);
                if (steamerView) {
                    steamerView.configure(dimsum, {
                        showShadow: levelFromBottom === 0,
                        showFood: isTop || isSecond,
                        dimmedFood: isSecond,
                        foodScale: isSecond ? 0.94 : 1,
                    });
                }

                if (isTop) {
                    this.topLayerNode = layerNode;
                    this.topSteamerView = steamerView;
                    this.topLayerRestY = y;
                }
            }
        }

        // 更新点击热区高度，贴合当前摞高，避免点前排侧壁误触后排
        if (this.hitArea) {
            const topEdge = (count - 1) * this.layerStepY + this.steamerSize * 0.5;
            const bottomEdge = -this.steamerSize * 0.45;
            this.hitArea.setContentSize(this.steamerSize * 0.94, topEdge - bottomEdge);
            this.hitArea.setAnchorPoint(0.5, -bottomEdge / (topEdge - bottomEdge));
        }

        applyUILayer(this.node);
    }

    public getTopWorldPos(): Vec3 {
        if (this.topSteamerView) {
            return this.topSteamerView.getFoodWorldPos();
        }
        if (this.topLayerNode) {
            return this.topLayerNode.worldPosition.clone();
        }
        return this.node.worldPosition.clone();
    }

    public getBaseWorldPos(): Vec3 {
        return this.node.worldPosition.clone();
    }

    public showHintSparkle(): void {
        if (this.items.length === 0 || !this.hintSparkle) return;
        this.hintSparkle.active = true;
        this.hintSparkle.setPosition(0, this.topLayerRestY + 26, 0);
        const op = this.hintSparkle.getComponent(UIOpacity) ?? this.hintSparkle.addComponent(UIOpacity);
        tween(op).stop();
        op.opacity = 255;

        if (this.callbacks?.isReduceMotion()) {
            tween(op)
                .delay(2.2)
                .to(0.25, { opacity: 0 })
                .call(() => {
                    if (this.hintSparkle) this.hintSparkle.active = false;
                })
                .start();
            return;
        }

        tween(op)
            .to(0.35, { opacity: 120 })
            .to(0.35, { opacity: 255 })
            .to(0.35, { opacity: 120 })
            .to(0.35, { opacity: 255 })
            .delay(0.6)
            .to(0.35, { opacity: 0 })
            .call(() => {
                if (this.hintSparkle) this.hintSparkle.active = false;
            })
            .start();
    }

    public clearHintSparkle(): void {
        if (!this.hintSparkle) return;
        const op = this.hintSparkle.getComponent(UIOpacity);
        if (op) tween(op).stop();
        this.hintSparkle.active = false;
    }

    private bindTouchEvents(): void {
        this.node.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.on(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        this.node.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
    }

    private unbindTouchEvents(): void {
        this.node.off(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.off(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        this.node.off(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.node.off(Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
    }

    private onTouchStart(event: EventTouch): void {
        if (this.items.length === 0 || !this.callbacks || !this.callbacks.canInteract()) return;

        // 无障碍点按查看模式：轻点直接展开下层
        if (this.callbacks.isTapPeekMode()) {
            this.callbacks.onLongPressPeek(this.stackIndex);
            return;
        }

        this.isPressing = true;
        this.isCancelled = false;
        this.isPeeking = false;

        this.animateLift(true);
        this.callbacks.onPressStart(this.stackIndex);

        this.clearLongPressTimer();
        this.longPressTimer = setTimeout(() => {
            if (!this.isPressing || this.isCancelled) return;
            this.isPeeking = true;
            this.animateLift(false);
            this.callbacks?.onPressCancel(this.stackIndex);
            this.callbacks?.onLongPressPeek(this.stackIndex);
        }, this.longPressDuration * 1000);

        event.propagationStopped = true;
    }

    private onTouchMove(event: EventTouch): void {
        if (!this.isPressing || this.isCancelled || this.isPeeking) return;
        const uiLoc = event.getUILocation();
        if (!this.isPointInside(uiLoc)) {
            this.isCancelled = true;
            this.clearLongPressTimer();
            this.animateLift(false);
            this.callbacks?.onPressCancel(this.stackIndex);
        }
    }

    private onTouchEnd(): void {
        if (!this.isPressing) return;
        this.clearLongPressTimer();
        const wasPeeking = this.isPeeking;
        const wasCancelled = this.isCancelled;
        this.isPressing = false;
        this.isCancelled = false;
        this.isPeeking = false;

        if (wasPeeking) {
            this.callbacks?.onLongPressEnd();
            return;
        }

        this.animateLift(false);
        this.callbacks?.onPressCancel(this.stackIndex);

        if (!wasCancelled && this.callbacks?.canInteract()) {
            this.callbacks.onCommitClick(this.stackIndex);
        }
    }

    private onTouchCancel(): void {
        this.cancelPressInternal(true);
    }

    private cancelPressInternal(notify: boolean): void {
        this.clearLongPressTimer();
        const wasPeeking = this.isPeeking;
        const wasPressing = this.isPressing;
        this.isPressing = false;
        this.isCancelled = false;
        this.isPeeking = false;

        if (wasPressing) {
            this.animateLift(false);
            if (notify && this.callbacks) {
                if (wasPeeking) {
                    this.callbacks.onLongPressEnd();
                } else {
                    this.callbacks.onPressCancel(this.stackIndex);
                }
            }
        }
    }

    private animateLift(up: boolean): void {
        if (!this.topLayerNode) return;
        tween(this.topLayerNode).stop();
        const targetY = up ? this.topLayerRestY + this.pressLiftY : this.topLayerRestY;
        const dur = this.callbacks?.isReduceMotion() ? 0.01 : this.pressLiftDuration;
        tween(this.topLayerNode)
            .to(dur, { position: new Vec3(0, targetY, 0) })
            .start();
    }

    private isPointInside(uiPos: Vec2): boolean {
        if (!this.hitArea) return false;
        const local = this.hitArea.convertToNodeSpaceAR(new Vec3(uiPos.x, uiPos.y, 0));
        const w = this.hitArea.width * 0.55;
        const hDown = -this.hitArea.height * this.hitArea.anchorY - 12;
        const hUp = this.hitArea.height * (1 - this.hitArea.anchorY) + 12;
        return local.x >= -w && local.x <= w && local.y >= hDown && local.y <= hUp;
    }

    private ensureEmptyMarkGraphic(): void {
        if (!this.emptyMark) return;
        const g = this.emptyMark.getComponent(Graphics);
        if (!g) return;
        g.clear();
        g.strokeColor = new Color(26, 98, 78, 70);
        g.fillColor = new Color(26, 98, 78, 28);
        g.lineWidth = 4;
        g.ellipse(0, -14, 72, 46);
        g.fill();
        g.stroke();
    }

    private ensureHintSparkleGraphic(): void {
        if (!this.hintSparkle) return;
        const g = this.hintSparkle.getComponent(Graphics);
        if (!g) return;
        g.clear();
        g.strokeColor = new Color(255, 232, 130, 230);
        g.lineWidth = 5;
        g.ellipse(0, -10, 96, 62);
        g.stroke();

        const drawStar = (cx: number, cy: number, r: number) => {
            g.fillColor = new Color(255, 248, 190, 255);
            g.moveTo(cx, cy + r);
            g.lineTo(cx + r * 0.3, cy + r * 0.3);
            g.lineTo(cx + r, cy);
            g.lineTo(cx + r * 0.3, cy - r * 0.3);
            g.lineTo(cx, cy - r);
            g.lineTo(cx - r * 0.3, cy - r * 0.3);
            g.lineTo(cx - r, cy);
            g.lineTo(cx - r * 0.3, cy + r * 0.3);
            g.close();
            g.fill();
        };
        drawStar(-62, 34, 18);
        drawStar(66, 26, 14);
    }

    private clearLongPressTimer(): void {
        if (this.longPressTimer !== null) {
            clearTimeout(this.longPressTimer);
            this.longPressTimer = null;
        }
    }
}
