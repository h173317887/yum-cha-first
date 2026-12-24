import { ImageAsset, Layers, Node, resources, SpriteFrame } from 'cc';

export function applyUILayer(node: Node): void {
    node.layer = Layers.Enum.UI_2D;
    for (const child of node.children) {
        applyUILayer(child);
    }
}

const PRELOAD_SPRITES: string[] = [
    'bg/tea_stall/spriteFrame',
    'cat/cat_normal/spriteFrame',
    'cat/cat_wink/spriteFrame',
    'cat/cat_happy/spriteFrame',
    'cat/cat_look/spriteFrame',
    'cat/cat_shy/spriteFrame',
    'cat/cat_cheer/spriteFrame',
    'dimsum/steamer/spriteFrame',
    'dimsum/plate/spriteFrame',
    'dimsum/shrimp_dumpling/spriteFrame',
    'dimsum/siu_mai/spriteFrame',
    'dimsum/char_siu_bao/spriteFrame',
    'dimsum/egg_tart/spriteFrame',
    'dimsum/beancurd_roll/spriteFrame',
    'dimsum/chicken_feet/spriteFrame',
    'ui/label_paper/spriteFrame',
    'ui/label_jade/spriteFrame',
    'ui/title_sign/spriteFrame',
    'ui/btn_pause/spriteFrame',
    'ui/btn_undo/spriteFrame',
    'ui/btn_hint/spriteFrame',
    'ui/paw_light/spriteFrame',
    'ui/paw_red/spriteFrame',
    'ui/check/spriteFrame',
];

export class AssetLoader {
    private static cache = new Map<string, SpriteFrame>();

    public static preloadAll(): Promise<void> {
        const tasks = PRELOAD_SPRITES.map(
            (path) =>
                new Promise<void>((resolve) => {
                    if (this.cache.has(path)) {
                        resolve();
                        return;
                    }
                    resources.load(path, SpriteFrame, (err, sf) => {
                        if (!err && sf) {
                            this.cache.set(path, sf);
                            resolve();
                            return;
                        }
                        // Fallback when PNG meta type is "texture" instead of "sprite-frame"
                        const basePath = path.replace(/\/spriteFrame$/, '');
                        resources.load(basePath, ImageAsset, (imgErr, imgAsset) => {
                            if (!imgErr && imgAsset) {
                                const created = SpriteFrame.createWithImage(imgAsset);
                                this.cache.set(path, created);
                            } else {
                                console.warn(`[AssetLoader] Failed to load ${path} / ${basePath}`, imgErr ?? err);
                            }
                            resolve();
                        });
                    });
                })
        );
        return Promise.all(tasks).then(() => undefined);
    }

    public static get(path: string): SpriteFrame | null {
        return this.cache.get(path) ?? null;
    }
}
