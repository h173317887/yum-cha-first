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
    SpriteFrame,
    tween,
    UIOpacity,
    UITransform,
    Vec3,
} from 'cc';
import { DIMSUM_META, OrderTicket } from '../data/Types';
import { applyUILayer, AssetLoader } from './AssetLoader';
import { FoodItemView } from './FoodItemView';

const { ccclass, property } = _decorator;

interface OrderItemEntry {
    root: Node;
    countLabel: Label;
    foodItem: FoodItemView | null;
    iconSprite: Sprite | null;
    steamerSprite: Sprite;
    checkNode: Node;
}

/**
 * 单张点菜单视图组件（挂载于 OrderTicket Prefab）。
 * 负责展示桌号、菜品剩余数、完成打勾、预瞄高亮、红爪盖印与滑入动画。
 */
@ccclass('OrderTicketView')
export class OrderTicketView extends Component {
    @property(Node)
    public contentRoot: Node | null = null;

    @property(Label)
    public tableLabel: Label | null = null;

    @property(Node)
    public itemsRoot: Node | null = null;

    @property(Node)
    public pawLightNode: Node | null = null;

    @property(Node)
    public pawRedNode: Node | null = null;

    @property(Node)
    public highlightNode: Node | null = null;

    @property(UIOpacity)
    public uiOpacity: UIOpacity | null = null;

    @property(Prefab)
    public foodItemPrefab: Prefab | null = null;

    @property(SpriteFrame)
    public miniSteamerSf: SpriteFrame | null = null;

    @property(SpriteFrame)
    public checkSf: SpriteFrame | null = null;

    @property
    public redStampDuration = 0.12;

    @property
    public slideInDuration = 0.18;

    private itemNodes: OrderItemEntry[] = [];
    private ticket: OrderTicket | null = null;
    private onTapHandler: (() => void) | null = null;

    protected onLoad(): void {
        if (!this.uiOpacity) {
            this.uiOpacity = this.getComponent(UIOpacity) ?? this.addComponent(UIOpacity);
        }
        this.ensureHighlightGraphic();
        this.setHighlighted(false);
        if (this.pawRedNode) {
            this.pawRedNode.active = false;
        }
        this.node.on(Node.EventType.TOUCH_END, this.handleTap, this);
    }

    protected onDestroy(): void {
        this.node.off(Node.EventType.TOUCH_END, this.handleTap, this);
    }

    public setOnTap(handler: (() => void) | null): void {
        this.onTapHandler = handler;
    }

    public getTableId(): number | null {
        return this.ticket ? this.ticket.tableId : null;
    }

    public render(ticket: OrderTicket | null): void {
        this.ticket = ticket;
        this.setHighlighted(false);

        if (this.pawRedNode) {
            tween(this.pawRedNode).stop();
            this.pawRedNode.active = false;
            this.pawRedNode.setScale(1, 1, 1);
        }

        if (!ticket) {
            this.node.active = false;
            return;
        }

        this.node.active = true;
        if (this.uiOpacity) {
            tween(this.uiOpacity).stop();
            this.uiOpacity.opacity = 255;
        }
        if (this.contentRoot) {
            tween(this.contentRoot).stop();
            this.contentRoot.setPosition(0, 0, 0);
            this.contentRoot.setScale(1, 1, 1);
        }

        if (this.tableLabel) {
            this.tableLabel.string = `#${ticket.tableId}`;
        }

        if (!this.itemsRoot) return;
        this.itemsRoot.removeAllChildren();
        this.itemNodes = [];

        const count = ticket.items.length;
        const startX = count === 1 ? 10 : -36;
        const stepX = 112;

        ticket.items.forEach((item, idx) => {
            const root = new Node(`Item_${idx}`);
            root.setParent(this.itemsRoot!);
            root.setPosition(startX + idx * stepX, 0, 0);

            // 迷你竹笼底托（表达“一笼一份”）
            const miniSteamer = new Node('MiniSteamer');
            miniSteamer.setParent(root);
            miniSteamer.setPosition(-16, -2, 0);
            const msTf = miniSteamer.addComponent(UITransform);
            msTf.setContentSize(64, 64);
            const msSprite = miniSteamer.addComponent(Sprite);
            msSprite.sizeMode = Sprite.SizeMode.CUSTOM;
            const msSf = this.miniSteamerSf ?? AssetLoader.get('dimsum/steamer/spriteFrame');
            if (msSf) msSprite.spriteFrame = msSf;

            // 点心图标（优先复用 FoodItem Prefab）
            let foodItem: FoodItemView | null = null;
            let iconSprite: Sprite | null = null;
            if (this.foodItemPrefab) {
                const foodNode = instantiate(this.foodItemPrefab);
                foodNode.setParent(root);
                foodNode.setPosition(-16, 4, 0);
                const fTf = foodNode.getComponent(UITransform) ?? foodNode.addComponent(UITransform);
                fTf.setContentSize(46, 46);
                const iconChild = foodNode.getChildByName('Icon');
                if (iconChild) {
                    const icTf = iconChild.getComponent(UITransform);
                    if (icTf) icTf.setContentSize(46, 46);
                }
                foodItem = foodNode.getComponent(FoodItemView);
                if (foodItem) {
                    foodItem.setDimSum(item.type);
                    iconSprite = foodItem.iconSprite;
                }
            } else {
                const iconNode = new Node('Icon');
                iconNode.setParent(root);
                iconNode.setPosition(-16, 4, 0);
                const iTf = iconNode.addComponent(UITransform);
                iTf.setContentSize(46, 46);
                iconSprite = iconNode.addComponent(Sprite);
                iconSprite.sizeMode = Sprite.SizeMode.CUSTOM;
                const foodSf = AssetLoader.get(DIMSUM_META[item.type].spritePath);
                if (foodSf) iconSprite.spriteFrame = foodSf;
            }

            // 剩余份数
            const remaining = Math.max(0, item.required - item.delivered);
            const cntNode = new Node('Count');
            cntNode.setParent(root);
            cntNode.setPosition(28, -2, 0);
            const cntTf = cntNode.addComponent(UITransform);
            cntTf.setContentSize(44, 40);
            const countLabel = cntNode.addComponent(Label);
            countLabel.fontSize = 28;
            countLabel.lineHeight = 32;
            countLabel.isBold = true;
            countLabel.color = new Color(92, 48, 22, 255);
            countLabel.string = remaining > 0 ? `×${remaining}` : '';

            // 已齐打勾
            const checkNode = new Node('Check');
            checkNode.setParent(root);
            checkNode.setPosition(24, -2, 0);
            const ckTf = checkNode.addComponent(UITransform);
            ckTf.setContentSize(44, 44);
            const ckSprite = checkNode.addComponent(Sprite);
            ckSprite.sizeMode = Sprite.SizeMode.CUSTOM;
            const ckSf = this.checkSf ?? AssetLoader.get('ui/check/spriteFrame');
            if (ckSf) ckSprite.spriteFrame = ckSf;

            const isDone = remaining === 0;
            checkNode.active = isDone;
            if (isDone) {
                const doneColor = new Color(185, 180, 175, 190);
                if (foodItem) {
                    foodItem.setTint(doneColor);
                } else if (iconSprite) {
                    iconSprite.color = doneColor;
                }
                msSprite.color = new Color(200, 195, 190, 190);
            }

            this.itemNodes.push({
                root,
                countLabel,
                foodItem,
                iconSprite,
                steamerSprite: msSprite,
                checkNode,
            });
        });

        applyUILayer(this.node);
    }

    public setHighlighted(active: boolean): void {
        if (this.highlightNode) {
            this.highlightNode.active = active;
        }
    }

    public getItemWorldPos(itemIndex: number): Vec3 {
        const entry = this.itemNodes[itemIndex];
        if (entry) {
            return entry.root.worldPosition.clone();
        }
        return this.node.worldPosition.clone();
    }

    public updateItemRemaining(itemIndex: number, remaining: number, reduceMotion: boolean): void {
        const entry = this.itemNodes[itemIndex];
        if (!entry) return;
        const done = remaining <= 0;
        entry.countLabel.string = done ? '' : `×${remaining}`;
        entry.checkNode.active = done;
        if (done) {
            const doneColor = new Color(185, 180, 175, 190);
            if (entry.foodItem) {
                entry.foodItem.setTint(doneColor);
            } else if (entry.iconSprite) {
                entry.iconSprite.color = doneColor;
            }
            entry.steamerSprite.color = new Color(200, 195, 190, 190);
        }
        if (!reduceMotion) {
            tween(entry.root)
                .to(0.05, { scale: new Vec3(1.18, 1.18, 1) })
                .to(0.06, { scale: new Vec3(1, 1, 1) })
                .start();
        }
    }

    public playRedStamp(reduceMotion: boolean): Promise<void> {
        if (!this.pawRedNode) return Promise.resolve();
        this.pawRedNode.active = true;
        if (reduceMotion) {
            this.pawRedNode.setScale(1, 1, 1);
            return new Promise((r) => setTimeout(r, 90));
        }
        this.pawRedNode.setScale(1.75, 1.75, 1);
        return new Promise((resolve) => {
            tween(this.pawRedNode!)
                .to(this.redStampDuration, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' })
                .delay(0.1)
                .call(() => resolve())
                .start();
        });
    }

    public playSlideIn(reduceMotion: boolean): Promise<void> {
        if (reduceMotion || !this.contentRoot || !this.uiOpacity) return Promise.resolve();
        this.contentRoot.setPosition(90, 0, 0);
        this.uiOpacity.opacity = 0;
        return new Promise((resolve) => {
            tween(this.contentRoot!)
                .to(this.slideInDuration, { position: new Vec3(0, 0, 0) }, { easing: 'quadOut' })
                .start();
            tween(this.uiOpacity!)
                .to(this.slideInDuration, { opacity: 255 })
                .call(() => resolve())
                .start();
        });
    }

    private handleTap(): void {
        if (this.ticket && this.onTapHandler) {
            this.onTapHandler();
        }
    }

    private ensureHighlightGraphic(): void {
        if (!this.highlightNode) return;
        const g = this.highlightNode.getComponent(Graphics);
        if (!g) return;
        const tf = this.getComponent(UITransform);
        const w = tf ? tf.width : 334;
        const h = tf ? tf.height : 120;
        g.clear();
        g.strokeColor = new Color(236, 112, 52, 245);
        g.lineWidth = 5;
        g.roundRect(-w * 0.48, -h * 0.44, w * 0.96, h * 0.88, 14);
        g.stroke();
    }
}
