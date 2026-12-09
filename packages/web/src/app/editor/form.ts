/**
 * M3a 表单 DOM：按 FormSpec 生成控件、读取值、显示错误。纯字符串/容器函数。
 */
import type { FormField, FormSpec } from "./schema";

const esc = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function options(field: FormField, value: string): string {
  return (field.options ?? [])
    .map((o) => `<option value="${esc(o.value)}"${o.value === value ? " selected" : ""}>${esc(o.label)}</option>`)
    .join("");
}

export function fieldHtml(field: FormField): string {
  const value = field.value == null ? "" : String(field.value);
  const req = field.required ? " required" : "";
  let control: string;
  if (field.type === "select") {
    control = `<select name="${esc(field.name)}"${req}>${options(field, value)}</select>`;
  } else if (field.type === "textarea" || field.type === "tags") {
    control = `<textarea name="${esc(field.name)}" rows="2"${req}>${esc(value)}</textarea>`;
  } else {
    control = `<input name="${esc(field.name)}" type="text" value="${esc(value)}"${
      field.type === "readonly" ? " readonly" : ""
    }${req}>`;
  }
  return `<label class="cvn-field" data-field="${esc(field.name)}"><span>${esc(field.label)}${field.required ? " *" : ""}</span>${control}<small class="cvn-field-error"></small></label>`;
}

export function formHtml(spec: FormSpec): string {
  return spec.fields.map(fieldHtml).join("\n");
}

export function readValues(form: HTMLElement): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("[name]").forEach((el) => {
    out[el.name] = el.value;
  });
  return out;
}

export function showErrors(form: HTMLElement, errors: Record<string, string>): void {
  form.querySelectorAll<HTMLElement>(".cvn-field").forEach((label) => {
    const key = label.getAttribute("data-field") ?? "";
    const slot = label.querySelector<HTMLElement>(".cvn-field-error");
    if (slot) slot.textContent = errors[key] ?? "";
    label.classList.toggle("has-error", Boolean(errors[key]));
  });
}

export function dialogHtml(title: string): string {
  return (
    `<div class="cvn-editor-backdrop"><div class="cvn-editor-dialog" role="dialog" aria-label="${esc(title)}">` +
    `<header><strong class="cvn-dialog-title">${esc(title)}</strong><button type="button" class="cvn-dialog-close" title="关闭">×</button></header>` +
    `<div class="cvn-dialog-kind"><label>实体类型 <select class="cvn-entity-kind">` +
    `<option value="element">element</option><option value="relation">relation</option>` +
    `<option value="frame">frame</option><option value="label">label</option>` +
    `</select></label></div>` +
    `<form class="cvn-editor-form"></form>` +
    `<footer><span class="cvn-dialog-error"></span>` +
    `<button type="button" class="cvn-delete-btn">删除</button>` +
    `<button type="button" class="cvn-cancel-btn">取消</button>` +
    `<button type="button" class="cvn-save-btn">保存</button></footer>` +
    `</div></div>`
  );
}

export const EDITOR_CSS =
  ".cvn-editor-bar{position:fixed;right:12px;top:12px;z-index:100;display:flex;gap:6px;align-items:center;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:6px 8px;font:12px system-ui;box-shadow:0 4px 16px rgba(15,23,42,.12)}" +
  ".cvn-editor-bar button{border:1px solid #cbd5e1;background:#f8fafc;border-radius:5px;padding:3px 7px;cursor:pointer}" +
  ".cvn-editor-bar button.on{background:#dbeafe;border-color:#93c5fd}" +
  ".cvn-editor-bar .cvn-pending{color:#64748b}" +
  ".cvn-editor-backdrop{position:fixed;inset:0;background:rgba(15,23,42,.25);z-index:200;display:flex;align-items:flex-start;justify-content:center;padding-top:8vh}" +
  ".cvn-editor-dialog{width:420px;max-height:80vh;overflow:auto;background:#fff;border-radius:10px;box-shadow:0 16px 48px rgba(15,23,42,.3);font:13px system-ui;color:#0f172a}" +
  ".cvn-editor-dialog header{display:flex;justify-content:space-between;padding:10px 12px;border-bottom:1px solid #e2e8f0}" +
  ".cvn-editor-dialog header button{border:0;background:none;font-size:18px;cursor:pointer}" +
  ".cvn-dialog-kind{padding:8px 12px;border-bottom:1px solid #e2e8f0}" +
  ".cvn-editor-form{padding:8px 12px;display:grid;gap:8px}" +
  ".cvn-field{display:grid;gap:3px}" +
  ".cvn-field>span{color:#475569;font-size:12px}" +
  ".cvn-field input,.cvn-field select,.cvn-field textarea{width:100%;box-sizing:border-box;padding:4px 6px;border:1px solid #cbd5e1;border-radius:5px;font:inherit}" +
  ".cvn-field.has-error input,.cvn-field.has-error select,.cvn-field.has-error textarea{border-color:#dc2626}" +
  ".cvn-field-error{color:#dc2626;min-height:12px}" +
  ".cvn-editor-dialog footer{display:flex;gap:8px;align-items:center;justify-content:flex-end;padding:10px 12px;border-top:1px solid #e2e8f0}" +
  ".cvn-editor-dialog footer span{flex:1;color:#dc2626}" +
  ".cvn-editor-dialog footer button{border:1px solid #cbd5e1;background:#f8fafc;border-radius:5px;padding:4px 10px;cursor:pointer}" +
  ".cvn-editor-dialog .cvn-save-btn{background:#2563eb;border-color:#2563eb;color:#fff}" +
  ".cvn-export{width:100%;box-sizing:border-box;font:11px ui-monospace,monospace;height:160px}";
