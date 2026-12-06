// node miniapp/test/cook-finish.test.js · 真实 Page 方法 + 最小 wx/API 替身，无网络/数据库写入。
const assert = require('assert');
const api = require('../utils/api');
let definition;
global.Page = (page) => { definition = page; };
require('../pkg-extra/cook-mode/index');
delete global.Page;

function setup() {
  const calls = { sheets: [], saves: [], menus: [], redirects: [], toasts: [] };
  const storage = new Map([
    ['cook_progress_2', { i: 1, total: 2 }],
    ['cook_timers_2', { 1: { total: 60, baseLeft: 60, running: false } }]
  ]);
  global.wx = {
    showActionSheet: (opts) => calls.sheets.push(opts),
    removeStorageSync: (key) => storage.delete(key),
    showToast: (opts) => calls.toasts.push(opts.title),
    redirectTo: (opts) => { calls.redirects.push(opts.url); opts.fail(); }
  };
  api.addCookHistory = async (payload) => { calls.saves.push(payload); return { pantryDeducted: 2 }; };
  api.updateMenuItemStatus = async (...args) => { calls.menus.push(args); };
  const page = {
    ...definition,
    data: { ...structuredClone(definition.data), recipeId: '2', current: 1, total: 2 },
    _recipe: { title: '红烧肉', servings: 4 },
    _servings: 8,
    _menuItemId: '9',
    _slots: { 1: { total: 60, baseAt: Date.now(), baseLeft: 60, running: true } },
    setData(patch) { Object.assign(this.data, patch); }
  };
  return { page, calls, storage };
}

(async () => {
  // 评分面板打开、请求未回包期间，连续点完成都只保存一次；成功后跳转失败也不再写入。
  {
    const { page, calls, storage } = setup();
    let completeSave;
    api.addCookHistory = (payload) => {
      calls.saves.push(payload);
      return new Promise((resolve) => { completeSave = resolve; });
    };
    const finish = page.onFinish();
    await page.onFinish();
    assert.strictEqual(calls.sheets.length, 1, '连点不能开第二个评分面板');
    assert.strictEqual(page.data.finishing, true);
    assert.strictEqual(storage.size, 2, '评分前不能先清续做状态');
    assert.strictEqual(calls.menus.length, 0, '记录保存前不能先上桌');
    calls.sheets[0].success({ tapIndex: 1 });
    await Promise.resolve();
    await page.onFinish();
    assert.strictEqual(calls.saves.length, 1, '请求在途时不能再提交');
    completeSave({ pantryDeducted: 2 });
    await finish;
    assert.deepStrictEqual(calls.saves, [{ recipeId: '2', remark: '', score: 4, servings: 8, completionId: 'menu-9' }]);
    assert.deepStrictEqual(calls.menus, [['9', 'done']]);
    assert.strictEqual(storage.size, 0, '保存成功才清状态');
    assert.strictEqual(page.data.finished, true);
    assert.strictEqual(page.data.finishing, false);
    assert.strictEqual(page.data.running, false, '跳转失败留在原页时计时显示也必须清掉');
    assert.ok(calls.toasts.includes('已记录 · 冰箱扣了 2 项'));
    assert.ok(calls.redirects[0].startsWith('/pkg-extra/cook-log/index?recipeId=2'));
    page.gotoStep(0);
    assert.strictEqual(page.data.current, 1, '已完成时不再写回续做进度');
    await page.onFinish();
    assert.strictEqual(calls.redirects.length, 2, '跳转失败可以重试查看记录');
    assert.strictEqual(calls.saves.length, 1, '跳转失败后的点击不能再次扣库存');
    assert.strictEqual(calls.sheets.length, 1);
  }

  // 明确保存失败：留在本页、不清进度/计时、不标记上桌，并释放在途锁。
  {
    const { page, calls, storage } = setup();
    api.addCookHistory = async () => { throw new Error('save rejected'); };
    const finish = page.onFinish();
    calls.sheets[0].fail({ errMsg: 'showActionSheet:fail cancel' });
    await finish;
    assert.strictEqual(storage.size, 2);
    assert.strictEqual(page._slots[1].running, true);
    assert.strictEqual(page.data.finished, false);
    assert.strictEqual(page.data.finishing, false);
    assert.strictEqual(calls.menus.length, 0);
    assert.strictEqual(calls.redirects.length, 0);
    assert.ok(calls.toasts.includes('保存未确认，请先查看做菜记录'));
    api.addCookHistory = async (payload) => { calls.saves.push(payload); return {}; };
    const retry = page.onFinish();
    assert.strictEqual(calls.sheets.length, 1, '未确认的同一次完成必须复用原评分与份数');
    await retry;
    assert.deepStrictEqual(calls.saves, [{ recipeId: '2', remark: '', servings: 8, completionId: 'menu-9' }], '先不评分不应伪造星级');
  }

  // 取消评分仍按原约定记录一次；菜单状态失败不把成功的历史记录当作失败重试。
  {
    const { page, calls } = setup();
    api.updateMenuItemStatus = async () => { throw new Error('menu unavailable'); };
    const warnings = [];
    const originalWarn = console.warn;
    console.warn = (...args) => warnings.push(args);
    try {
      const finish = page.onFinish();
      calls.sheets[0].fail({ errMsg: 'showActionSheet:fail cancel' });
      await finish;
    } finally {
      console.warn = originalWarn;
    }
    assert.strictEqual(warnings.length, 1, '菜单同步失败须留日志');
    assert.deepStrictEqual(calls.saves, [{ recipeId: '2', remark: '', servings: 8, completionId: 'menu-9' }]);
    assert.ok(calls.toasts.includes('已记录，上桌状态未同步'));
    assert.strictEqual(page.data.finished, true);
    await page.onFinish();
    assert.strictEqual(calls.saves.length, 1, '菜单同步失败不能再次写做菜记录');
  }

  // 大字档位：做菜模式原来直接写 this.data.fontScale、不经 setData，开了大字这一屏照样小字。
  {
    const fontScale = require('../utils/font-scale');
    const { page } = setup();
    const store = new Map([['font_scale', 'lg'], ['cook_dots_hint_seen', true]]);
    global.wx = {
      getStorageSync: (key) => store.get(key),
      setStorageSync: (key, value) => store.set(key, value),
      getWindowInfo: () => ({ statusBarHeight: 20, windowWidth: 375 }),
      getMenuButtonBoundingClientRect: () => ({ left: 280 })
    };
    const patches = [];
    page.setData = function (patch) { patches.push(patch); Object.assign(this.data, patch); };
    page.loadDetail = () => {};
    page.onLoad({ recipeId: '2' });
    assert.ok(patches.some((p) => p.fontScale === 'lg'), '档位必须经 setData 送到界面');
    store.set('font_scale', 'huge');
    assert.strictEqual(fontScale.getFontScale(), 'normal', '认不得的档位按标准字号');
    global.wx.getStorageSync = () => { throw new Error('storage unavailable'); };
    assert.strictEqual(fontScale.getFontScale(), 'normal');
    global.wx.getStorageSync = (key) => store.get(key);
    assert.strictEqual(fontScale.setFontScale('lg'), 'lg');
    assert.strictEqual(store.get('font_scale'), 'lg');
    const target = { data: { fontScale: 'lg' }, setData() { throw new Error('档位没变不该 setData'); } };
    fontScale.syncFontScale(target);
  }

  console.log('cook-finish.test: 全部断言通过 ✔');
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
