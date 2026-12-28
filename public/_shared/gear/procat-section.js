// The form of a command of 普洛貓: first what the player has to fill in, then what is automatic, by the sections of the template.
import { chevron } from './gains-section.js';
import { esc } from './html.js';
import { shown } from './detail.js';

export const OWN = '要自己填';
/** Whether a field has no automatic number. A typed one does not count, so a field stays in its place while it is typed in. */
export const isOwn = (field, { procat, auto }) => procat.FIELDS[field].from !== 'fixed' && !auto[field];
export const foldOpen = (ui, title) => ui.fieldFolds[title] ?? title === OWN;

/** Fields the code should have told but did not. */
const isAsked = (field, { procat: { FIELDS }, auto }) => !auto[field] && (FIELDS[field].ask || FIELDS[field].from === 'auto');
/** Whether a typed number changes nothing, so the field is as good as untouched. What is asked for counts even when it is the default: it is confirmed then. */
export function isUntouched(field, value, model) {
  const { procat, auto } = model;
  if (!procat || !Object.hasOwn(procat.FIELDS, field) || isAsked(field, model)) return false;
  return value === Number(auto[field]?.value ?? procat.FIELDS[field].default);
}

function control(field, { procat: { LABELS, SWITCHES, CHOICES }, values }) {
  const value = Number(values[field]);
  const [id, name] = [`id="gear-field-${field}" data-field="${field}"`, `aria-label="${esc(LABELS[field])}"`];
  if (CHOICES[field]) return `<select ${id} ${name}>${CHOICES[field].map(([text, v]) => `<option value="${v}"${v === value ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select>`;
  // Another number, from the code or typed for an older page, must stay in sight.
  if (SWITCHES.has(field) && (value === 0 || value === 1)) return `<input type="checkbox" ${id}${value ? ' checked' : ''} ${name}>`;
  return `<input type="number" inputmode="decimal" step="any" ${id} value="${esc(values[field])}" ${name}>`;
}

const UNDO = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6h6.5a3.5 3.5 0 0 1 0 7H6M3 6l3-3M3 6l3 3"/></svg>';

export function fieldsSection(model, ui) {
  const { gear, procat, auto } = model;
  if (!procat) return '';
  const { FIELDS, LABELS, GROUPS, SWITCHES, CHOICES } = procat;
  const balanceCap = gear.panel?.limits?.balance;
  const hints = { balance: Number.isFinite(balanceCap) ? `多數角色會到上限 ${shown(80 + balanceCap)}` : '' };
  const isMine = (f) => ui.manual[f] !== undefined;
  const wordOf = (f, value) => CHOICES[f]?.find(([, v]) => v === Number(value))?.[0] ?? (SWITCHES.has(f) ? (Number(value) ? '勾選' : '不勾') : value);
  const cell = (f) => {
    const mine = isMine(f);
    const was = auto[f] ? `${wordOf(f, auto[f].value)}（${auto[f].detail}）` : wordOf(f, FIELDS[f].default);
    const hint = auto[f] && !mine ? '' : hints[f];
    const label = `<label for="gear-field-${f}"${auto[f] && !mine ? ` title="${esc(auto[f].detail)}"` : ''}><span>${esc(LABELS[f])}</span>${!mine && isAsked(f, model) ? '<small class="g-warn">請自填</small>' : ''}${hint ? `<small>${esc(hint)}</small>` : ''}</label>`;
    return `<div class="g-field${mine ? ' g-mine' : ''}" data-cell="${f}">${label}<button type="button" class="g-reset" data-reset="${f}" aria-label="還原${esc(LABELS[f])}" title="${esc(`還原成 ${was}`)}"${mine ? '' : ' hidden'}>${UNDO}</button>${control(f, model)}</div>`;
  };
  const cells = (fields) => `<div class="g-fields">${fields.map(cell).join('')}</div>`;
  const group = (title, fields, body) => {
    if (!fields.length) return '';
    const open = foldOpen(ui, title);
    const changed = fields.filter(isMine).length;
    const told = [!open && `${fields.length} 項`, changed && `改了 ${changed} 項`].filter(Boolean).join('，');
    return `<section class="g-fieldgroup"><h3><button type="button" class="g-gainfold" data-fieldfold="${title}" aria-expanded="${open}">${chevron(1)}<span>${title}</span></button><span data-live>${told && `<small>${told}</small>`}</span></h3>${open ? body() : ''}</section>`;
  };
  const split = GROUPS.map(({ title, fields }) => ({ title, own: fields.filter((f) => isOwn(f, model)), rest: fields.filter((f) => !isOwn(f, model)) }));
  const own = split.filter((g) => g.own.length);
  const titles = [...(own.length ? [OWN] : []), ...split.filter((g) => g.rest.length).map((g) => g.title)];
  const all = titles.every((t) => foldOpen(ui, t));
  const { canTry, untold } = model;
  const gears = [['now', '現在的裝備'], ['after', ui.calc ? '修改後的裝備' : '提升效益修改後']].map(([id, name]) => `<button type="button" class="btn line" data-tried="${id}" aria-pressed="${ui.tried === (id === 'after')}">${name}</button>`).join('');
  const which = canTry ? `<div class="g-gaintabs" role="group" aria-label="指令用哪個裝備">${gears}</div>${untold.length ? `<small class="g-warn g-untold">指令沒有對應欄位，未完整帶入：${esc(untold.join('、'))}</small>` : ''}` : '';
  return `<div class="g-bar">${which}<button type="button" class="btn line" data-act="fields-${all ? 'close' : 'open'}-all">${all ? '全部收合' : '全部展開'}</button></div>
    <div class="g-fieldgroups">${group(OWN, own.flatMap((g) => g.own), () => own.map((g) => `<h4>${g.title}</h4>${cells(g.own)}`).join(''))}${split.map((g) => group(g.title, g.rest, () => cells(g.rest))).join('')}</div>`;
}
/** ui.fieldFolds with all groups open or folded. */
export const foldAll = ({ procat }, open) => Object.fromEntries([OWN, ...procat.GROUPS.map((g) => g.title)].map((t) => [t, open]));
