/**
 * F13/IC-1 新增浏览器原语（真实 CDP 输入）：滚轮、键盘按住/抬起、鼠标拖拽。
 * 由 run.mjs 的 switch 调用；保持 run.mjs 行数预算（L12）。
 */
export async function wheelAt(page, step) {
  const box = await page.locator(step.selector).first().boundingBox({ timeout: 8000 });
  if (!box) throw new Error("无法取得元素位置: " + step.selector);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 2 });
  await page.mouse.wheel(0, step.deltaY ?? -100);
}

export async function keyDown(page, step) {
  await page.keyboard.down(step.key);
}

export async function keyUp(page, step) {
  await page.keyboard.up(step.key);
}

/** 真实鼠标拖拽：selector 优先取元素中心；否则用 x/y 起点；dx/dy 为屏幕像素位移。 */
export async function mouseDrag(page, step) {
  let sx = step.x;
  let sy = step.y;
  if (step.selector) {
    const box = await page.locator(step.selector).first().boundingBox({ timeout: 8000 });
    if (!box) throw new Error("无法取得元素位置: " + step.selector);
    sx = box.x + box.width / 2;
    sy = box.y + box.height / 2;
  }
  if (!Number.isFinite(sx) || !Number.isFinite(sy)) throw new Error("mouseDrag 需要 selector 或 x/y");
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx + (step.dx ?? 0), sy + (step.dy ?? 0), { steps: step.steps ?? 8 });
  await page.mouse.up();
}
