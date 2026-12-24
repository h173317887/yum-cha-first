import { _decorator, Color, Component, Sprite, SpriteFrame } from 'cc';
import { DIMSUM_META, DimSumType } from '../data/Types';
import { AssetLoader } from './AssetLoader';

const { ccclass, property } = _decorator;

/**
 * 单个点心视图组件（挂载于 FoodItem Prefab）。
 * 负责展示点心精灵帧及灰态/高亮着色，可复用于蒸笼、备餐盘、飞行动画与弹窗。
 */
@ccclass('FoodItemView')
export class FoodItemView extends Component {
    @property(Sprite)
    public iconSprite: Sprite | null = null;

    @property(SpriteFrame)
    public shrimpDumplingSf: SpriteFrame | null = null;

    @property(SpriteFrame)
    public siuMaiSf: SpriteFrame | null = null;

    @property(SpriteFrame)
    public charSiuBaoSf: SpriteFrame | null = null;

    @property(SpriteFrame)
    public eggTartSf: SpriteFrame | null = null;

    @property(SpriteFrame)
    public spareRibsSf: SpriteFrame | null = null;

    @property(SpriteFrame)
    public chickenFeetSf: SpriteFrame | null = null;

    private currentType: DimSumType | null = null;

    public setDimSum(type: DimSumType | null): void {
        this.currentType = type;
        if (!type) {
            this.node.active = false;
            return;
        }
        this.node.active = true;
        const sprite = this.iconSprite ?? this.getComponentInChildren(Sprite);
        if (!sprite) return;
        const sf = this.getSpriteFrame(type);
        if (sf) {
            sprite.spriteFrame = sf;
        }
    }

    public getDimSum(): DimSumType | null {
        return this.currentType;
    }

    public setTint(color: Color): void {
        const sprite = this.iconSprite ?? this.getComponentInChildren(Sprite);
        if (sprite) {
            sprite.color = color;
        }
    }

    public resetTint(): void {
        this.setTint(Color.WHITE);
    }

    public getSpriteFrame(type: DimSumType): SpriteFrame | null {
        switch (type) {
            case 'shrimp_dumpling':
                return this.shrimpDumplingSf ?? AssetLoader.get(DIMSUM_META[type].spritePath);
            case 'siu_mai':
                return this.siuMaiSf ?? AssetLoader.get(DIMSUM_META[type].spritePath);
            case 'char_siu_bao':
                return this.charSiuBaoSf ?? AssetLoader.get(DIMSUM_META[type].spritePath);
            case 'egg_tart':
                return this.eggTartSf ?? AssetLoader.get(DIMSUM_META[type].spritePath);
            case 'spare_ribs':
                return this.spareRibsSf ?? AssetLoader.get(DIMSUM_META[type].spritePath);
            case 'chicken_feet':
                return this.chickenFeetSf ?? AssetLoader.get(DIMSUM_META[type].spritePath);
        }
    }
}
