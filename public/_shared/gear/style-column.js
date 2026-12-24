// The number of a style as columns of the source table, like withCritCap(): what it counts comes from the style, so the two always agree.
const round = (v) => Math.round(v * 100) / 100;

/**
 * { groups, columns, note }. groups: copies of the groups of sourceTable() with stats[key] and sum[key]. Without a column in the style they are as they were.
 * style.column: { key, after, label, unit, note, parts: [{ value, group, row, name }] }. row: what the row of the source has, such as { pocket } or
 * { label }; the first that fits gets the value, and a source without a row gets one at the end of group.
 */
export function withStyleColumn(groups, style) {
  if (!style?.column) return { groups, columns: [], note: '' };
  const { key, parts, note, ...column } = style.column;
  const out = groups.map((g) => ({ ...g, rows: g.rows.map((r) => ({ ...r, stats: { ...r.stats } })), sum: { ...g.sum } }));
  let total = 0;
  for (const { value, group: id, row: want, name } of parts.filter((p) => p.value)) {
    const fits = (r) => Object.entries(want).every(([k, v]) => r[k] === v);
    const group = out.find((g) => (!id || g.id === id) && g.rows.some(fits)) ?? out.find((g) => g.id === (id ?? 'armour'));
    let row = group.rows.find(fits);
    if (!row) group.rows.push(row = { label: '', name, ...want, stats: {} });
    row.stats[key] = round((row.stats[key] ?? 0) + value);
    row.noFigure = false; // it has one now
    group.sum[key] = round((group.sum[key] ?? 0) + value);
    total += value;
  }
  return { groups: out, columns: [{ key, ...column, value: round(total) }], note };
}
