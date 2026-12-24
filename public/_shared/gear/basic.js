import { raceOf } from './info.js';

const RACE_NAMES = { human: '人類', elf: '精靈', giant: '巨人' };
const ARCANA_COUNT = { human: 10, elf: 9, giant: 9 };
const NO_GRANDMASTER = 255;
// The twelve combat talents. Giants cannot learn the bow, elves the lance.
const COMBAT_TALENTS = [
  { id: 1, name: '近戰' }, { id: 3, name: '弓術', not: 'giant' }, { id: 2, name: '魔法' }, { id: 5, name: '戰鬥鍊金術' },
  { id: 8, name: '人偶' }, { id: 6, name: '武鬥' }, { id: 9, name: '騎槍', not: 'elf' }, { id: 10, name: '祝福' },
  { id: 7, name: '音樂' }, { id: 17, name: '雙槍' }, { id: 18, name: '忍者' }, { id: 19, name: '闇夜鎖鏈' },
];

const thousands = (n) => n.toLocaleString('en-US');

export const titleName = (id, data) => (id ? data.titles[id]?.local_name ?? `#${id}` : '無');

/** Same rules as mogugi's characterInfo.ts. state: 'ok' or 'short' of the goal, on rows that have one. value is '—' when the code does not tell. */
export function basicInfo(gear, data) {
  const { panel, profile } = gear;
  const race = raceOf(gear);
  const { titles, talent, multiClass: multi } = profile ?? {};
  const levels = multi?.classes?.map((c) => data.arcanaLevel(c.exp));
  const current = multi?.classes?.find((c) => c.classId === multi.currentClassId);
  const level = panel?.level > 0 ? panel.level : null;
  const row = (label, value, extra) => ({ label, value: value || '—', ...extra });
  const capped = (label, n, max) => (Number.isFinite(n) ? row(label, `${thousands(n)}/${thousands(max)}`, { state: n >= max ? 'ok' : 'short' }) : row(label, null));
  const title = (id) => titleName(id, data);

  let mastery = row('一代宗師戰鬥才能', null);
  if (race && talent && Object.keys(data.talentTitle).length) {
    const masters = new Set((talent.ownedTitleIds ?? []).map((id) => data.talentTitle[id]).filter((t) => t?.level === 16).map((t) => t.talent));
    const all = COMBAT_TALENTS.filter((t) => t.not !== race);
    const lacking = all.filter((t) => !masters.has(t.id)).map((t) => t.name);
    mastery = row('一代宗師戰鬥才能', `${all.length - lacking.length}/${all.length}`, lacking.length ? { state: 'short', missing: lacking.join('、') } : { state: 'ok' });
  }
  return [
    row('角色名稱', gear.name),
    row('種族', RACE_NAMES[race]),
    row('稱號', titles && title(titles.titleId)),
    row('第二稱號', titles && title(titles.optionTitleId)),
    row('當前秘法', multi && (multi.currentClassId ? data.arcana[multi.currentClassId]?.local_name ?? `#${multi.currentClassId}` : '無')),
    capped('當前秘法等級', current && data.arcanaLevel(current.exp), 50),
    capped('秘法同步等級', current?.arcanaLevel, 10),
    capped('秘法覺醒等級', current && data.awakeningLevel(current.awakeningExp), data.awakeningMax),
    capped('秘法綜合等級', race && levels && !levels.includes(null) ? levels.reduce((n, v) => n + v, 0) : null, ARCANA_COUNT[race] * 50),
    row('當前一代宗師', talent && (talent.grandmasterTalentId === NO_GRANDMASTER ? '無' : data.talents[talent.grandmasterTalentId]?.local_name ?? `#${talent.grandmasterTalentId}`)),
    mastery,
    capped('角色等級', level, 200),
    // A goal, not a limit: characters go past it.
    capped('累積等級', level && panel.cumulatedLevel + level, 40000),
  ];
}
