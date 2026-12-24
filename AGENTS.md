# 《饮茶先啦》项目开发规范（AGENTS.md）

## 技术栈与运行环境

- **引擎**：Cocos Creator 3.8.8
- **语言**：TypeScript
- **编辑器自动化**：Funplay Cocos MCP
- **目标平台**：微信小游戏（2D 竖屏，设计分辨率 `750 × 1334`）

---

## 一、核心架构原则

采用 **编辑器可视化搭建 + Prefab 组件化 + 数据驱动** 的架构：

1. **可视化优先**：所有静态 UI 必须能够在 Cocos Creator 场景编辑器中直接查看、选中、拖动、调整尺寸和修改属性。
2. **禁止全量动态建页面**：禁止将整个游戏页面通过 TypeScript 在运行时动态 `new Node()` 拼接创建。
3. **禁止硬编码样式与布局**：禁止为了方便开发，将所有 UI 的位置、尺寸、颜色、字体、描边等硬编码在 `GameController.ts` 或布局常量文件中。
4. **编辑器与 MCP 优先**：优先通过 Funplay Cocos MCP 操作编辑器创建节点、配置组件、绑定资源、创建预制体并保存场景；不要把 `.scene`、`.prefab`、`.meta` 当作普通文本手动修改。

---

## 二、静态节点、Prefab 与 TypeScript 职责划分

### 1. 编辑器静态节点（场景直接搭建）

以下内容直接在 `GameScene.scene` 中作为静态节点搭建，可在编辑器中直观调整：

- 游戏背景（茶楼背景）
- 顶部关卡标题（翡翠关卡牌 + 文本）
- 暂停按钮
- 橘猫店主
- 茶馆招牌（「饮茶先啦」）
- 订单区域及两个订单落点（`OrderSlot_0`、`OrderSlot_1`）
- 绿色托盘（出餐台容器）
- 六个蒸笼落点（`StackSlot_0` ~ `StackSlot_5`，后排 0~2，前排 3~5）
- 三个备餐盘（`ReserveSlot_0` ~ `ReserveSlot_2`，复用 `ReserveSlot` Prefab）
- 撤回按钮、提示按钮（复用 `GameButton` Prefab 或独立静态按钮节点）
- 特效容器（`EffectsLayer` / 飞行点心与特效挂载层）
- 弹窗容器（`PopupLayer` / 查后单、长按看下层、暂停、卡住、过关与轻提示）

### 2. 独立 Prefab（`assets/prefabs/`）

重复出现、具有独立状态或需要动态生成的元素，优先制作成独立 Prefab 复用：

- `OrderTicket.prefab`：单张订单票据（纸底、桌号、菜品列表项、浅/红猫爪印、预瞄高亮框）
- `Steamer.prefab`：单个蒸笼（竹笼底图、底部落影、点心挂载点）
- `FoodItem.prefab`：单个点心（点心图标与状态表现，可复用于蒸笼、备餐盘、飞行动画、订单项）
- `SteamerStack.prefab`：蒸笼堆叠（空摞笼印、层容器、提示星光、点击热区与交互组件）
- `ReserveSlot.prefab`：单个备餐盘（蓝边白瓷碟、预瞄高亮圈、点心落点）
- `GameButton.prefab`：通用游戏按钮（底图/图标、文字、缩放/置灰反馈）

### 3. TypeScript 逻辑职责

以下内容由 TypeScript 负责：

- 游戏规则与合法性校验
- 关卡数据与配置解析
- 状态管理与历史栈（撤回）
- 订单更新与补单队列
- 蒸笼生成、堆叠渲染与点击/长按交互
- 动画与特效调度
- 存档与用户偏好设置
- 音效控制

---

## 三、代码职责划分

保持已有合理的代码结构，避免不必要的重写和过度设计：

- **`assets/scripts/core/GameEngine.ts`**（及 `HintSolver.ts`、`SaveManager.ts`）：纯游戏逻辑与状态演算，**不依赖 Cocos API**。
- **`assets/scripts/data/`**（`Types.ts`、`Level6Data.ts` 等）：纯数据结构与关卡配置。
- **`GameController.ts`**（`@ccclass` 组件）：协调 `GameEngine` 与各个视图组件，处理输入流程、存档与弹窗触发，**不承担具体 UI 绘制与节点搭建**。
- **`OrderTicketView.ts`**（`@ccclass` 组件，挂载于 `OrderTicket` Prefab）：负责单张订单的内容展示、数量更新、完成打勾、红爪盖印及滑入状态变化。
- **`StackView.ts`**（`@ccclass` 组件，挂载于 `SteamerStack` Prefab）：负责单摞蒸笼的堆叠展示、点击/抬笼/滑开取消/长按看下层交互与提示星光。
- **`ReserveSlotView.ts`**（`@ccclass` 组件，挂载于 `ReserveSlot` Prefab）：负责单个备餐盘的点心展示、弹跳反馈与预瞄高亮。
- **`AnimationController.ts`**（`@ccclass` 组件）：负责跨组件动画与特效调度（如点心/蒸笼抛物线飞行、连送节奏、备餐盘满载轻晃、撤回交叉淡入等）。
- **`CatView.ts`**（`@ccclass` 组件，挂载于场景中的橘猫店主节点）：负责呼吸、眨眼及局中表情切换，精灵帧通过 `@property` 绑定。
- **`OverlayPanels.ts`**（`@ccclass` 组件，挂载于弹窗容器）：管理弹窗与浮层显示，弹窗模板优先可视化搭建/Prefab 化，避免大段手写 `Graphics` 拼界面。

### 组件绑定规范

- 通过 `@property` 暴露需要编辑器绑定的节点、Prefab、SpriteFrame 和可调参数（如动画时长、堆叠层高步进等）。
- 避免大量使用硬编码节点路径（`find(...)` / `getChildByPath(...)`）查找组件。
- 避免使用单个超大类管理整个游戏。

---

## 四、重要约束

1. **不覆盖编辑器布局**：编辑器中调整好的静态节点位置、尺寸、锚点、颜色、字体，运行游戏后不得被代码覆盖（例如抖动/复位动画必须基于节点当前初始坐标，而非硬编码常量）。
2. **逻辑与坐标解耦**：游戏逻辑（`GameEngine`、`HintSolver`）不得依赖任何具体 UI 坐标。
3. **落点驱动动态元素**：动态生成的订单、蒸笼堆叠、飞行起点/终点及长按预览位置，均由编辑器中的落点节点（及其世界坐标）决定。
4. **美术、布局、逻辑解耦**：美术资源、场景布局、游戏规则相互独立，更换美术或微调版式无需改写逻辑代码。
5. **MCP 优先**：修改场景、创建 Prefab 与绑定属性优先使用 Funplay Cocos MCP 和 Cocos 编辑器 API，变更后须回读验证并保存。
6. **资产与逻辑保护**：保留已有合理的游戏逻辑（`core/`、`data/`）和全部美术资产（`assets/resources/`）。
7. **避免过度设计**：不引入当前项目不需要的重型框架、状态管理库或抽象层。
