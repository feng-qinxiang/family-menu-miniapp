# 家庭点菜小程序 · UI 设计规范

> 适用范围：`miniapp/` 全部页面与组件。配套：[DESIGN.md](../DESIGN.md)（产品决策）
>
> 颜色、字号、圆角、间距的取值和用途只在 `miniapp/app.wxss` 的 token 注释里写（深色值另见 `theme.json`）。
> 能被机器查的规则都在 `miniapp/test/static-check.js` 和 `interaction-audit.js` 里，报错会说该换成什么；这里只留机器判断不了的。

## 一、整体感觉

- 奶油纸底、深墨字、番茄红只点睛（全站约 4%），金和墨绿做辅色。
- 卡片白底、小圆角、细描边；阴影只给弹窗、浮钮、下拉这类真浮起来的东西。
- 头像一律「文字 + 品牌色」，不用菜图或占位图当头像、当家庭标识。
- 底部导航固定 5 个 tab（唯一来源 `utils/tabs.js`），二级页用 `nav-bar` 返回。

## 二、取舍规则（截图评审后定）

1. **按钮三级**：主 `.btn-pop`（红色实心，**每屏最多一个**）／次 `.btn-ghost`（白底细描边）／文字 `.btn-text`（「查看全部 ›」这类去处）。不拿深棕实心按钮当第二个主按钮。
2. **一页一个标题**：二级页只留 nav-bar 标题，正文不再重复「眉题 + 大标题 + 副标题」；Tab 页一个大标题 + 至多一行说明。
3. **不重复入口**：同一页里同一去处只出现一次；底部导航已有的不在页内再画一遍。
4. **空态分大小**：整页空用 `state-empty` 默认，页内一块空着用 `size="compact"`；零值统计（三个 0）不放大展示。
5. **图标**：功能入口用 `assets/icons/lucide/*.svg` 线性图标；单字方块只用于人名头像。
6. **顶部避让**：右上角自定义按钮离微信胶囊至少 24rpx，或者干脆移走。
7. **有照片的详情页，菜名压在照片底部**（同首页大图）；没照片时放回图下面。
8. **hero 标题三档**（`--fs-hero-xl/lg/sm`）按页面类型选，不按心情。
9. 文案说中文、说人话；品牌名 VIP / FAMILY MENU 可保留英文。

## 三、用哪个组件

- 二级页顶部 `nav-bar`；底部弹层 `state-sheet`（自带滚动锁）；确认弹窗 `state-dialog`（normal/warn/danger）；轻提示 `state-toast`；全屏加载 `state-loading`。
- 空态一律 `state-empty`；菜谱卡 `recipe-card`；区块标题 `section-head`。
- 数据页三态齐全：骨架 → 内容或空态 → 失败（offline 空态 + 重试）。失败至少给 toast、错误态和重试入口，不静默吞掉。
- 可点的地方热区不小于 `var(--tap-min)`（交互体检只报告不拦）；图片角上的删除钮至少 56rpx。
- 自己写的弹窗遮罩要 `catchtouchmove` 锁住背后滚动（`state-sheet` / `state-dialog` 已自带）。
- `data` 里不放 Map / Set：setData 会把它们变成空对象。

## 四、动效

| 场景 | 用法 |
|------|------|
| 页面入场 | 根区块挂 `g-fade-up` + `g-d1..g-d8` 阶梯延迟 |
| 点按反馈 | `tap-scale` |
| 骨架屏 | `.skeleton` + `.shimmer` |
| 数字变化 | `utils/count-up.js`（600ms cubic-out） |
| 状态切换 | 点赞 / 收藏 / 点菜成功的图标挂 `g-pop`，挂在「已选中」状态上 |
| 进度条 | 填充条挂 `g-grow-x` |
| 内容替换 | 同一位置换内容要重播入场时，用单项列表按 id 做 key（参考首页「换一道」） |

滚动浮现、视差用 `IntersectionObserver`（列表渲染完再建，onUnload 时 disconnect）；小程序里没有 GSAP。

## 五、改完怎么验

1. 跑 CI 里的全部检查（`.github/workflows/miniapp-ci.yml`；本机 node 用 `~/.local/opt/node22/bin/node`）。
2. 模拟器切深色，看五个主页面 + 菜谱详情 + 做菜模式。
3. 设置 → 字体大小 → 大，看 hero 标题、横滑 chip、统计卡有没有溢出。
