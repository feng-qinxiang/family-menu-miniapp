// 大字模式档位的唯一出入口：设置页写，各页面和自定义 TabBar 读。
// 档位只存在 storage 的 font_scale 一处（清缓存、退出登录都特意保留它），不另存 globalData，
// 免得两份值走散。页面根节点按 data.fontScale 挂 .font-lg，所以读到的值必须经 setData 才会生效。
const FONT_SCALE_KEY = 'font_scale';

function getFontScale() {
  try { return wx.getStorageSync(FONT_SCALE_KEY) === 'lg' ? 'lg' : 'normal'; } catch (e) { return 'normal'; }
}

function setFontScale(scale) {
  const next = scale === 'lg' ? 'lg' : 'normal';
  try { wx.setStorageSync(FONT_SCALE_KEY, next); } catch (e) { /* 存储失败：本页照常切换，下次进页按旧档位 */ }
  return next;
}

// tab 页在 onShow 调（从设置页切回来要立即生效），其余页面在 onLoad 调：
// 设置页只能从「我的」进，打开它时栈里只有 tab 页，非 tab 页一定是之后重新加载的。
function syncFontScale(page) {
  const fontScale = getFontScale();
  if (fontScale !== page.data.fontScale) page.setData({ fontScale });
}

module.exports = { FONT_SCALE_KEY, getFontScale, setFontScale, syncFontScale };
