import {
    _decorator,
    Color,
    Component,
    Graphics,
    instantiate,
    Label,
    Node,
    Prefab,
    Sprite,
    tween,
    UIOpacity,
    UITransform,
    Vec3,
} from 'cc';
import { DIMSUM_META, DimSumType, GameState, UserPreferences } from '../data/Types';
import { applyUILayer, AssetLoader } from './AssetLoader';
import { FoodItemView } from './FoodItemView';

const { ccclass, property } = _decorator;

export interface OverlayCallbacks {
    onResume: () => void;
    onRestart: () => void;
    onUndo: () => void;
    onToggleReduceMotion: () => void;
    onToggleTapPeek: () => void;
    onCloseModal: () => void;
}

/**
 * 弹窗与浮层管理组件（挂载于场景中的 PopupLayer 节点）。
 * 管理长按看下层、查后单、暂停、卡住重试、过关结算与轻提示，位置基于场景容器与真实落点世界坐标。
 */
@ccclass('OverlayPanels')
export class OverlayPanels extends Component {
    @property(Node)
    public peekNode: Node | null = null;

    @property(Node)
    public modalLayer: Node | null = null;

    @property(Node)
    public toastNode: Node | null = null;

    @property(Label)
    public toastLabel: Label | null = null;

    @property(Prefab)
    public foodItemPrefab: Prefab | null = null;

    private toastTimer: ReturnType<typeof setTimeout> | null = null;
    private callbacks: OverlayCallbacks | null = null;
    private modalOpen = false;

    protected onLoad(): void {
        this.ensureToastGraphic();
        if (this.peekNode) this.peekNode.active = false;
        if (this.modalLayer) this.modalLayer.active = false;
        if (this.toastNode) this.toastNode.active = false;
    }

    protected onDestroy(): void {
        if (this.toastTimer !== null) {
            clearTimeout(this.toastTimer);
            this.toastTimer = null;
        }
    }

    public setCallbacks(callbacks: OverlayCallbacks): void {
        this.callbacks = callbacks;
    }

    public isModalOpen(): boolean {
        return this.modalOpen;
    }

    public showToast(message: string, durationMs = 2000): void {
        if (!this.toastNode || !this.toastLabel) return;
        if (this.toastTimer !== null) {
            clearTimeout(this.toastTimer);
            this.toastTimer = null;
        }
        this.ensureToastGraphic();
        this.toastLabel.string = message;
        this.toastNode.active = true;
        const op = this.toastNode.getComponent(UIOpacity) ?? this.toastNode.addComponent(UIOpacity);
        tween(op).stop();
        op.opacity = 255;

        this.toastTimer = setTimeout(() => {
            tween(op)
                .to(0.25, { opacity: 0 })
                .call(() => {
                    if (this.toastNode) this.toastNode.active = false;
                })
                .start();
            this.toastTimer = null;
        }, durationMs);
    }

    /**
     * 长按看下层：基于蒸笼落点的实时世界坐标在空闲侧展开该摞的完整次序，最上层标「可取」。
     */
    public showPeekStack(
        stackIndex: number,
        items: DimSumType[],
        anchorWorldPos: Vec3,
        closeOnTapOutside = false
    ): void {
        if (!this.peekNode) return;
        this.peekNode.removeAllChildren();
        if (items.length === 0) {
            this.peekNode.active = false;
            return;
        }

        if (closeOnTapOutside) {
            const bg = this.createBackdrop(this.peekNode, 60, () => this.hidePeekStack());
            bg.name = 'PeekBackdrop';
        }

        const rootTf = this.getComponent(UITransform);
        const localAnchor = rootTf
            ? rootTf.convertToNodeSpaceAR(anchorWorldPos)
            : new Vec3(0, 0, 0);

        // 自动避让屏幕边缘：右侧摞放左边，其余放右边
        const panelX = localAnchor.x > 100 ? localAnchor.x - 190 : localAnchor.x + 190;
        const rowH = 66;
        const panelW = 212;
        const panelH = items.length * rowH + 54;
        const clampedY = Math.max(-320 + panelH * 0.5, Math.min(280 - panelH * 0.5, localAnchor.y + 40));

        const card = new Node('PeekCard');
        card.setParent(this.peekNode);
        card.setPosition(panelX, clampedY, 0);

        const g = card.addComponent(Graphics);
        g.fillColor = new Color(255, 248, 232, 248);
        g.strokeColor = new Color(166, 114, 66, 255);
        g.lineWidth = 4;
        g.roundRect(-panelW * 0.5, -panelH * 0.5, panelW, panelH, 16);
        g.fill();
        g.stroke();

        this.addLabel(card, `第 ${stackIndex + 1} 摞（顶→底）`, 0, panelH * 0.5 - 24, 22, new Color(138, 76, 36, 255), true);

        items.forEach((dimsum, idx) => {
            const y = panelH * 0.5 - 72 - idx * rowH;
            this.createFoodIcon(card, dimsum, -64, y, 54);

            const nameText = DIMSUM_META[dimsum].name;
            this.addLabel(card, nameText, 8, y + (idx === 0 ? 10 : 0), 24, new Color(72, 42, 22, 255), idx === 0);

            if (idx === 0) {
                this.addLabel(card, '可取', 10, y - 16, 18, new Color(46, 138, 86, 255), true);
            }
        });

        this.peekNode.active = true;
        applyUILayer(this.peekNode);
    }

    public hidePeekStack(): void {
        if (!this.peekNode) return;
        this.peekNode.active = false;
        this.peekNode.removeAllChildren();
    }

    /**
     * 查后单弹窗：按票号列出当前及后续全部订单，标明正在接菜的两桌。
     */
    public showUpcomingOrders(state: GameState): void {
        this.openModalShell('查后单 · 全部点菜单', 620, 780, (card) => {
            const activeIds = new Set(state.activeOrders.map((o) => o.tableId));
            const remainingOrders = [
                ...state.activeOrders,
                ...state.allOrders.slice(state.nextOrderIndex),
            ];

            let y = 270;
            const rowH = 74;
            for (const ticket of remainingOrders) {
                const isActive = activeIds.has(ticket.tableId);
                const row = new Node(`Row_${ticket.tableId}`);
                row.setParent(card);
                row.setPosition(0, y, 0);

                const rg = row.addComponent(Graphics);
                rg.fillColor = isActive ? new Color(255, 240, 210, 255) : new Color(246, 238, 224, 255);
                rg.strokeColor = isActive ? new Color(224, 118, 56, 255) : new Color(204, 184, 158, 255);
                rg.lineWidth = isActive ? 3 : 2;
                rg.roundRect(-268, -30, 536, 60, 12);
                rg.fill();
                rg.stroke();

                this.addLabel(row, `#${ticket.tableId}`, -224, 0, 26, new Color(188, 56, 36, 255), true);

                ticket.items.forEach((it, idx) => {
                    const rem = Math.max(0, it.required - it.delivered);
                    const x = -115 + idx * 165;
                    this.createFoodIcon(row, it.type, x - 24, 0, 46);

                    const text = rem > 0 ? `${DIMSUM_META[it.type].name}×${rem}` : `${DIMSUM_META[it.type].name}✓`;
                    this.addLabel(row, text, x + 46, 0, 22, new Color(76, 46, 26, 255), false);
                });

                if (isActive) {
                    this.addLabel(row, '接菜中', 218, 0, 20, new Color(46, 138, 86, 255), true);
                }

                y -= rowH;
                if (y < -270) break;
            }

            this.createButton(card, '返回台面', 0, -330, 220, 62, new Color(62, 148, 114, 255), () => {
                this.closeModal();
            });
        });
    }

    /**
     * 暂停弹窗：继续、重开、点按看下层开关、减少动态效果开关。
     */
    public showPauseModal(prefs: UserPreferences): void {
        this.openModalShell('暂停营业', 540, 520, (card) => {
            this.createButton(card, '继续出餐', 0, 120, 320, 68, new Color(62, 148, 114, 255), () => {
                this.closeModal();
                this.callbacks?.onResume();
            });

            this.createButton(card, '重新开局', 0, 34, 320, 68, new Color(218, 124, 54, 255), () => {
                this.closeModal();
                this.callbacks?.onRestart();
            });

            const peekText = prefs.peekModeTap ? '看下层：点按展开（开）' : '看下层：长按展开';
            this.createButton(card, peekText, 0, -56, 360, 62, new Color(134, 108, 82, 255), () => {
                this.callbacks?.onToggleTapPeek();
            });

            const motionText = prefs.reduceMotion ? '减少动态效果：已开启' : '减少动态效果：已关闭';
            this.createButton(card, motionText, 0, -138, 360, 62, new Color(134, 108, 82, 255), () => {
                this.callbacks?.onToggleReduceMotion();
            });
        });
    }

    /**
     * 无合法动作弹窗（暂时上不了菜）：提供免费撤回与重开。
     */
    public showStuckModal(canUndo: boolean): void {
        this.openModalShell('暂时上不了菜', 540, 390, (card) => {
            this.addLabel(card, '三只碟都满咗，顶笼暂时都上唔到桌。', 0, 64, 25, new Color(102, 58, 30, 255), false);
            this.addLabel(card, '可以免费撤回上一步，或者重新开局再试！', 0, 22, 22, new Color(136, 94, 62, 255), false);

            if (canUndo) {
                this.createButton(card, '撤回一步', -116, -90, 200, 68, new Color(62, 148, 114, 255), () => {
                    this.closeModal();
                    this.callbacks?.onUndo();
                });
            }

            this.createButton(
                card,
                '重新开局',
                canUndo ? 116 : 0,
                -90,
                200,
                68,
                new Color(218, 104, 54, 255),
                () => {
                    this.closeModal();
                    this.callbacks?.onRestart();
                }
            );
        });
    }

    /**
     * 过关结算弹窗：显示完成桌数、最多同时占碟数与重玩按钮。
     */
    public showClearedModal(state: GameState): void {
        this.openModalShell('唔该晒 · 早市收档！', 560, 440, (card) => {
            this.addLabel(card, `第 ${state.levelId} 关 · 早茶正忙`, 0, 96, 26, new Color(176, 86, 36, 255), true);
            this.addLabel(card, `完成桌数：${state.completedTables} 桌`, 0, 34, 28, new Color(72, 42, 22, 255), true);
            this.addLabel(card, `最多同时占碟：${state.maxPlatesUsed} 只`, 0, -14, 26, new Color(72, 42, 22, 255), false);
            this.addLabel(card, `手动取笼：${state.moveCount} 步`, 0, -56, 22, new Color(130, 92, 64, 255), false);

            this.createButton(card, '再玩一局', 0, -138, 260, 70, new Color(62, 148, 114, 255), () => {
                this.closeModal();
                this.callbacks?.onRestart();
            });
        });
    }

    public closeModal(): void {
        this.modalOpen = false;
        if (this.modalLayer) {
            this.modalLayer.active = false;
            this.modalLayer.removeAllChildren();
        }
        this.callbacks?.onCloseModal();
    }

    private ensureToastGraphic(): void {
        if (!this.toastNode) return;
        const g = this.toastNode.getComponent(Graphics);
        if (!g) return;
        const tf = this.toastNode.getComponent(UITransform);
        const w = tf ? tf.width : 480;
        const h = tf ? tf.height : 64;
        g.clear();
        g.fillColor = new Color(68, 40, 24, 232);
        g.roundRect(-w * 0.5, -h * 0.5, w, h, 24);
        g.fill();
    }

    private createFoodIcon(parent: Node, dimsum: DimSumType, x: number, y: number, size: number): void {
        if (this.foodItemPrefab) {
            const foodNode = instantiate(this.foodItemPrefab);
            foodNode.setParent(parent);
            foodNode.setPosition(x, y, 0);
            const tf = foodNode.getComponent(UITransform) ?? foodNode.addComponent(UITransform);
            tf.setContentSize(size, size);
            const iconChild = foodNode.getChildByName('Icon');
            if (iconChild) {
                const icTf = iconChild.getComponent(UITransform);
                if (icTf) icTf.setContentSize(size, size);
            }
            const foodView = foodNode.getComponent(FoodItemView);
            if (foodView) {
                foodView.setDimSum(dimsum);
                return;
            }
        }
        const icon = new Node('Icon');
        icon.setParent(parent);
        icon.setPosition(x, y, 0);
        const iTf = icon.addComponent(UITransform);
        iTf.setContentSize(size, size);
        const sp = icon.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        const sf = AssetLoader.get(DIMSUM_META[dimsum].spritePath);
        if (sf) sp.spriteFrame = sf;
    }

    private openModalShell(title: string, w: number, h: number, buildBody: (card: Node) => void): void {
        if (!this.modalLayer) return;
        this.hidePeekStack();
        this.modalLayer.removeAllChildren();
        this.modalLayer.active = true;
        this.modalOpen = true;

        this.createBackdrop(this.modalLayer, 145, () => {
            this.closeModal();
        });

        const card = new Node('ModalCard');
        card.setParent(this.modalLayer);
        const tf = card.addComponent(UITransform);
        tf.setContentSize(w, h);
        card.on(Node.EventType.TOUCH_END, (e: any) => {
            e.propagationStopped = true;
        });

        const g = card.addComponent(Graphics);
        g.fillColor = new Color(255, 248, 232, 255);
        g.strokeColor = new Color(172, 112, 60, 255);
        g.lineWidth = 6;
        g.roundRect(-w * 0.5, -h * 0.5, w, h, 24);
        g.fill();
        g.stroke();

        this.addLabel(card, title, 0, h * 0.5 - 48, 32, new Color(118, 54, 24, 255), true);
        buildBody(card);
        applyUILayer(this.modalLayer);
    }

    private createBackdrop(parent: Node, alpha: number, onTap: () => void): Node {
        const rootTf = this.getComponent(UITransform);
        const bgW = (rootTf ? rootTf.width : 750) + 200;
        const bgH = (rootTf ? rootTf.height : 1334) + 200;
        const bg = new Node('Backdrop');
        bg.setParent(parent);
        const tf = bg.addComponent(UITransform);
        tf.setContentSize(bgW, bgH);
        const g = bg.addComponent(Graphics);
        g.fillColor = new Color(24, 16, 10, alpha);
        g.rect(-bgW * 0.5, -bgH * 0.5, bgW, bgH);
        g.fill();
        bg.on(Node.EventType.TOUCH_END, () => onTap());
        return bg;
    }

    private createButton(
        parent: Node,
        text: string,
        x: number,
        y: number,
        w: number,
        h: number,
        bgColor: Color,
        onClick: () => void
    ): Node {
        const btn = new Node(`Btn_${text}`);
        btn.setParent(parent);
        btn.setPosition(x, y, 0);
        const tf = btn.addComponent(UITransform);
        tf.setContentSize(w, h);

        const g = btn.addComponent(Graphics);
        g.fillColor = bgColor;
        g.roundRect(-w * 0.5, -h * 0.5, w, h, 16);
        g.fill();

        this.addLabel(btn, text, 0, 0, 26, new Color(255, 252, 244, 255), true);

        btn.on(Node.EventType.TOUCH_END, (e: any) => {
            e.propagationStopped = true;
            onClick();
        });
        return btn;
    }

    private addLabel(
        parent: Node,
        text: string,
        x: number,
        y: number,
        fontSize: number,
        color: Color,
        bold: boolean
    ): Label {
        const n = new Node('Label');
        n.setParent(parent);
        n.setPosition(x, y, 0);
        const tf = n.addComponent(UITransform);
        tf.setContentSize(520, fontSize + 16);
        const lbl = n.addComponent(Label);
        lbl.string = text;
        lbl.fontSize = fontSize;
        lbl.lineHeight = fontSize + 8;
        lbl.color = color;
        lbl.isBold = bold;
        return lbl;
    }
}
