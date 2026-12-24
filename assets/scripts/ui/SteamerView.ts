import { _decorator, Color, Component, Graphics, Node, Sprite, Vec3 } from 'cc';
import { DimSumType } from '../data/Types';
import { FoodItemView } from './FoodItemView';

const { ccclass, property } = _decorator;

export interface SteamerRenderOptions {
    showShadow: boolean;
    showFood: boolean;
    dimmedFood?: boolean;
    foodScale?: number;
}

/**
 * 单个蒸笼视图组件（挂载于 Steamer Prefab）。
 * 包含底层落影、竹笼底图与点心挂载点，供 SteamerStack 与飞行动画复用。
 */
@ccclass('SteamerView')
export class SteamerView extends Component {
    @property(Node)
    public baseShadowNode: Node | null = null;

    @property(Sprite)
    public steamerSprite: Sprite | null = null;

    @property(FoodItemView)
    public foodItem: FoodItemView | null = null;

    private foodBaseScale = new Vec3(1, 1, 1);
    private baseScaleCaptured = false;

    protected onLoad(): void {
        this.ensureShadowGraphic();
        this.captureFoodBaseScale();
    }

    public configure(dimsum: DimSumType | null, options: SteamerRenderOptions): void {
        this.ensureShadowGraphic();
        this.captureFoodBaseScale();

        if (this.baseShadowNode) {
            this.baseShadowNode.active = options.showShadow;
        }

        if (!this.foodItem) return;

        if (!options.showFood || !dimsum) {
            this.foodItem.setDimSum(null);
            return;
        }

        this.foodItem.setDimSum(dimsum);
        const scaleFactor = options.foodScale ?? 1;
        this.foodItem.node.setScale(
            this.foodBaseScale.x * scaleFactor,
            this.foodBaseScale.y * scaleFactor,
            this.foodBaseScale.z
        );

        if (options.dimmedFood) {
            this.foodItem.setTint(new Color(235, 225, 210, 255));
        } else {
            this.foodItem.resetTint();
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

    private ensureShadowGraphic(): void {
        if (!this.baseShadowNode) return;
        const g = this.baseShadowNode.getComponent(Graphics);
        if (!g) return;
        g.clear();
        g.fillColor = new Color(18, 66, 52, 85);
        g.ellipse(4, -36, 80, 44);
        g.fill();
    }
}
