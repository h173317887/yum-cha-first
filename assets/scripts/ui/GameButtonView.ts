import { _decorator, Component, Label, Node, Sprite, tween, UIOpacity, Vec3 } from 'cc';

const { ccclass, property } = _decorator;

/**
 * 通用游戏按钮组件（挂载于 GameButton Prefab）。
 * 统一处理点击回调、禁用置灰与轻按缩放反馈，不覆盖编辑器中的位置与尺寸。
 */
@ccclass('GameButtonView')
export class GameButtonView extends Component {
    @property(Sprite)
    public bgSprite: Sprite | null = null;

    @property(Label)
    public titleLabel: Label | null = null;

    @property(UIOpacity)
    public uiOpacity: UIOpacity | null = null;

    @property
    public pressScale = 0.94;

    @property
    public disabledOpacity = 130;

    private baseScale = new Vec3(1, 1, 1);
    private isEnabledState = true;
    private clickHandler: (() => void) | null = null;

    protected onLoad(): void {
        this.baseScale.set(this.node.scale);
        if (!this.uiOpacity) {
            this.uiOpacity = this.getComponent(UIOpacity) ?? this.addComponent(UIOpacity);
        }
        this.node.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
    }

    protected onDestroy(): void {
        this.node.off(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.off(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.node.off(Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
        tween(this.node).stop();
    }

    public setOnClick(handler: (() => void) | null): void {
        this.clickHandler = handler;
    }

    public setEnabled(enabled: boolean): void {
        this.isEnabledState = enabled;
        if (this.uiOpacity) {
            this.uiOpacity.opacity = enabled ? 255 : this.disabledOpacity;
        }
    }

    public setText(text: string): void {
        if (this.titleLabel) {
            this.titleLabel.string = text;
            this.titleLabel.node.active = text.length > 0;
        }
    }

    private onTouchStart(): void {
        if (!this.isEnabledState) return;
        tween(this.node).stop();
        tween(this.node)
            .to(0.06, {
                scale: new Vec3(
                    this.baseScale.x * this.pressScale,
                    this.baseScale.y * this.pressScale,
                    this.baseScale.z
                ),
            })
            .start();
    }

    private onTouchEnd(): void {
        this.restoreScale();
        if (this.clickHandler) {
            this.clickHandler();
        }
    }

    private onTouchCancel(): void {
        this.restoreScale();
    }

    private restoreScale(): void {
        tween(this.node).stop();
        tween(this.node)
            .to(0.08, { scale: this.baseScale.clone() })
            .start();
    }
}
