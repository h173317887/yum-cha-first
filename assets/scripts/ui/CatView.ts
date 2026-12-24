import { _decorator, Component, Sprite, SpriteFrame, tween, Vec3 } from 'cc';
import { AssetLoader } from './AssetLoader';

const { ccclass, property } = _decorator;

export type CatMood = 'normal' | 'wink' | 'happy' | 'look' | 'shy' | 'cheer';

const MOOD_SPRITE_PATHS: Record<CatMood, string> = {
    normal: 'cat/cat_normal/spriteFrame',
    wink: 'cat/cat_wink/spriteFrame',
    happy: 'cat/cat_happy/spriteFrame',
    look: 'cat/cat_look/spriteFrame',
    shy: 'cat/cat_shy/spriteFrame',
    cheer: 'cat/cat_cheer/spriteFrame',
};

/**
 * 橘猫店主表现组件（挂载于场景中的 CatOwner 节点）。
 * 负责呼吸、随机眨眼及局中表情优先级控制，不修改编辑器中的节点位置与尺寸。
 */
@ccclass('CatView')
export class CatView extends Component {
    @property(Sprite)
    public catSprite: Sprite | null = null;

    @property(SpriteFrame)
    public normalSf: SpriteFrame | null = null;

    @property(SpriteFrame)
    public winkSf: SpriteFrame | null = null;

    @property(SpriteFrame)
    public happySf: SpriteFrame | null = null;

    @property(SpriteFrame)
    public lookSf: SpriteFrame | null = null;

    @property(SpriteFrame)
    public shySf: SpriteFrame | null = null;

    @property(SpriteFrame)
    public cheerSf: SpriteFrame | null = null;

    private baseScale = new Vec3(1, 1, 1);
    private currentMood: CatMood = 'normal';
    private lockedMood: CatMood | null = null;
    private reduceMotion = false;
    private blinkTimer: ReturnType<typeof setTimeout> | null = null;
    private revertTimer: ReturnType<typeof setTimeout> | null = null;

    protected onLoad(): void {
        this.baseScale.set(this.node.scale);
        if (!this.catSprite) {
            this.catSprite = this.getComponent(Sprite);
        }
        this.applySprite('normal');
    }

    protected onDestroy(): void {
        this.clearTimers();
        tween(this.node).stop();
    }

    public setReduceMotion(reduce: boolean): void {
        this.reduceMotion = reduce;
        tween(this.node).stop();
        this.node.setScale(this.baseScale);
        this.clearTimers();
        if (!reduce) {
            this.startBreathing();
            this.scheduleNextBlink();
        }
    }

    public playEntryGreeting(): void {
        this.lockedMood = null;
        if (this.reduceMotion) {
            this.applySprite('normal');
            return;
        }
        this.setTemporaryMood('wink', 550);
        this.startBreathing();
        this.scheduleNextBlink();
    }

    public reactCleared(): void {
        this.clearRevertTimer();
        this.lockedMood = 'cheer';
        this.applySprite('cheer');
        if (!this.reduceMotion) {
            tween(this.node).stop();
            tween(this.node)
                .to(0.12, {
                    scale: new Vec3(this.baseScale.x * 1.08, this.baseScale.y * 1.08, this.baseScale.z),
                })
                .to(0.16, { scale: this.baseScale.clone() })
                .start();
        }
    }

    public reactStuck(): void {
        this.clearRevertTimer();
        this.lockedMood = 'shy';
        this.applySprite('shy');
    }

    public reactHappy(durationMs = 1500): void {
        if (this.lockedMood) return;
        this.setTemporaryMood('happy', durationMs);
    }

    public reactLook(durationMs = 1600): void {
        if (this.lockedMood) return;
        this.setTemporaryMood('look', durationMs);
    }

    public resetToNormal(): void {
        this.lockedMood = null;
        this.clearRevertTimer();
        this.applySprite('normal');
    }

    private setTemporaryMood(mood: CatMood, durationMs: number): void {
        this.clearRevertTimer();
        this.applySprite(mood);
        this.revertTimer = setTimeout(() => {
            this.revertTimer = null;
            if (!this.lockedMood) {
                this.applySprite('normal');
            }
        }, durationMs);
    }

    private getMoodSpriteFrame(mood: CatMood): SpriteFrame | null {
        switch (mood) {
            case 'normal':
                return this.normalSf ?? AssetLoader.get(MOOD_SPRITE_PATHS.normal);
            case 'wink':
                return this.winkSf ?? AssetLoader.get(MOOD_SPRITE_PATHS.wink);
            case 'happy':
                return this.happySf ?? AssetLoader.get(MOOD_SPRITE_PATHS.happy);
            case 'look':
                return this.lookSf ?? AssetLoader.get(MOOD_SPRITE_PATHS.look);
            case 'shy':
                return this.shySf ?? AssetLoader.get(MOOD_SPRITE_PATHS.shy);
            case 'cheer':
                return this.cheerSf ?? AssetLoader.get(MOOD_SPRITE_PATHS.cheer);
        }
    }

    private applySprite(mood: CatMood): void {
        this.currentMood = mood;
        const sprite = this.catSprite ?? this.getComponent(Sprite);
        if (!sprite) return;
        const sf = this.getMoodSpriteFrame(mood);
        if (sf) {
            sprite.spriteFrame = sf;
        }
    }

    private startBreathing(): void {
        tween(this.node).stop();
        if (this.reduceMotion) return;
        tween(this.node)
            .repeatForever(
                tween()
                    .to(1.4, {
                        scale: new Vec3(
                            this.baseScale.x * 1.015,
                            this.baseScale.y * 0.988,
                            this.baseScale.z
                        ),
                    })
                    .to(1.4, { scale: this.baseScale.clone() })
            )
            .start();
    }

    private scheduleNextBlink(): void {
        this.clearBlinkTimer();
        if (this.reduceMotion) return;
        const delay = 3200 + Math.floor(Math.random() * 3200);
        this.blinkTimer = setTimeout(() => {
            if (!this.lockedMood && this.currentMood === 'normal') {
                this.setTemporaryMood('wink', 220);
            }
            this.scheduleNextBlink();
        }, delay);
    }

    private clearBlinkTimer(): void {
        if (this.blinkTimer !== null) {
            clearTimeout(this.blinkTimer);
            this.blinkTimer = null;
        }
    }

    private clearRevertTimer(): void {
        if (this.revertTimer !== null) {
            clearTimeout(this.revertTimer);
            this.revertTimer = null;
        }
    }

    private clearTimers(): void {
        this.clearBlinkTimer();
        this.clearRevertTimer();
    }
}
