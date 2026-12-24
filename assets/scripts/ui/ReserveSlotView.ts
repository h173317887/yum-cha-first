import { _decorator, Color, Component, Graphics, Node, Sprite, tween, Vec3 } from 'cc';
import { DimSumType } from '../data/Types';
import { FoodItemView } from './FoodItemView';

const { ccclass, property } = _decorator;

/**
 * 单个备餐盘视图组件（挂载于 ReserveSlot Prefab）。
 * 负责展示暂存点心、落碟弹跳与预瞄高亮，位置由编辑器中的备餐盘节点决定。
 */
@ccclass('ReserveSlotView')
export class ReserveSlotView extends Component {
    @property(Sprite)
    public plateSprite: Sprite | null = null;

    @property(Node)
    public highlightNode: Node | null = null;

    @property(FoodItemView)
    public foodItem: FoodItemView | null = null;

    private foodBaseScale = new Vec3(1, 1, 1);
    private baseScaleCaptured = false;

    protected onLoad(): void {
        this.ensureHighlightGraphic();
        this.captureFoodBaseScale();
        this.setHighlighted(false);
        this.setFood(null, false);
    }

    public setFood(dimsum: DimSumType | null, bounce = false): void {
        this.captureFoodBaseScale();
        if (!this.foodItem) return;

        if (!dimsum) {
            tween(this.foodItem.node).stop();
            this.foodItem.setDimSum(null);
            return;
        }

        this.foodItem.setDimSum(dimsum);
        this.foodItem.resetTint();
        tween(this.foodItem.node).stop();
        this.foodItem.node.setScale(this.foodBaseScale);

        if (bounce) {
            tween(this.foodItem.node)
                .to(0.06, {
                    scale: new Vec3(
                        this.foodBaseScale.x * 1.12,
                        this.foodBaseScale.y * 0.9,
                        this.foodBaseScale.z
                    ),
                })
                .to(0.09, { scale: this.foodBaseScale.clone() })
                .start();
        }
    }

    public setHighlighted(active: boolean): void {
        if (this.highlightNode) {
            this.highlightNode.active = active;
        }
    }

    public getFoodWorldPos(): Vec3 {
        if (this.foodItem) {
            return this.foodItem.node.worldPosition.clone();
        }
        return this.node.worldPosition.clone();
    }

    private captureFoodBaseScale(): void {
        if (this.baseScaleCaptured || !this.foodItem) return;
        this.foodBaseScale.set(this.foodItem.node.scale);
        this.baseScaleCaptured = true;
    }

    private ensureHighlightGraphic(): void {
        if (!this.highlightNode) return;
        const g = this.highlightNode.getComponent(Graphics);
        if (!g) return;
        g.clear();
        g.strokeColor = new Color(236, 118, 54, 240);
        g.lineWidth = 5;
        g.ellipse(0, 0, 72, 54);
        g.stroke();
    }
}
