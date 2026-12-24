// Which gear the equipment grid and the details show. Nothing else of the page follows it.
import { numbersOf, sameItem } from './candidates.js';
import { weaponPockets } from './sources.js';

/** An off hand can be in either pocket of its weapon set, so the choice goes to the one that is filled. */
function filledPocket(selected, gear, weaponSet) {
  const has = (pocket) => (gear.items ?? []).some((e) => e.pocket === pocket && e.item);
  const offs = weaponPockets(weaponSet).slice(1);
  const pocket = Number(/^p:(\d+)$/.exec(selected)?.[1]);
  const other = offs.includes(pocket) && !has(pocket) ? offs.find(has) : undefined;
  return other === undefined ? selected : `p:${other}`;
}

/** A condition of an item that is not worn has no box: what is switched off belongs to the items that are. */
const settled = (gear, own) => (detail) => ({ ...detail, sections: detail.sections.map((s) => ({ ...s, rows: s.rows.map((r) => (r.check && !sameItem(r.check, own, gear)
  ? { label: r.text, value: '', note: '代碼看不出是否符合，當作符合' } : r)) })) });

/**
 * { sets: [{ value: '' for what is worn, text }], empty when there is no other gear, index: null for what is worn, name, gear, table, unmet, uncertain, lacks,
 * selected, settle: what the details still need }. ui.detailSet: the number of a set, -1 for the own gear; the one in use, or one that is not there, is what is worn.
 */
export function lookedAt({ gear, table, unmet, ui, candidates, options }) {
  const { weaponSet, detailSet } = ui;
  const first = candidates.filter((c) => c.weaponSet === 'I');
  const active = first.find((c) => c.from.active);
  const others = first.filter((c) => !c.from.worn);
  const text = ({ from }) => [from.name, from.weapon || '空手'].join('・');
  const sets = others.length ? [{ value: '', text: active ? `目前穿著（${active.from.name}，使用中）` : '目前穿著' }, ...others.map((c) => ({ value: c.index, text: text(c) }))] : [];
  const chosen = detailSet === null || detailSet === undefined ? undefined : candidates.find((c) => c.index === detailSet && !c.from.worn && c.weaponSet === weaponSet);
  const worn = { sets, index: null, name: '目前穿著', gear, table, unmet, uncertain: [], lacks: [], settle: (d) => d };
  if (!chosen) return { ...worn, selected: filledPocket(ui.selected, gear, weaponSet) };
  const numbers = numbersOf(chosen, options);
  const { name, uncertain, lacks } = chosen.from;
  return { sets, index: chosen.index, name, gear: chosen.gear, table: numbers.sources(), unmet: numbers.unmet, uncertain, lacks, selected: filledPocket(ui.selected, chosen.gear, weaponSet), settle: settled(chosen.gear, gear) };
}
