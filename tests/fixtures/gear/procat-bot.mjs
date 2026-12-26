// What 普洛貓 makes of the !music command, for a character with the talents and ranks of the tests, checked with an answer of it (v20261009).
const reader = (values) => { const n = (field) => Number(values[field]); return { n, sum: (...fields) => fields.reduce((all, f) => all + n(f), 0) }; };

/** The effect of 戰場, 活潑板 and 進行曲 in %. The 2% that a dragon adds to its own song is not raised by the performance. */
export function songsOf(values) {
  const { n, sum } = reader(values);
  const dragon = n('fireDragon') || n('iceDragon') || n('firstDragon') ? 3 : 0;
  const all = 30 + sum('playEffect', 'titleMusic', 'upgradeMusic', 'instrumentMusic', 'leftMusic', 'rightMusic', 'headMusic', 'bodyMusic', 'handMusic', 'footMusic', 'wingMusic', 'farmMusic', 'dollMusic', 'moreMusic', 'wings')
    + 2 * n('cardLovers') + 5 * n('master') + 3 * n('sync') + 2 * n('potion') + 3 * n('smallHorn') + 5 * n('bigHorn');
  const wonder = (less) => 1 + (30 + n('wonderEffect') - less) / 100;
  const instrument = 1 + sum('specialUpgrade', 'quality', 'moreAttack') / 100;
  return [
    20 * ((1 + (all + n('titleBattle') + 3 * n('dress') + 5 * n('seraphHands') + dragon) / 100) * wonder(0) + 0.02 * n('fireDragon')) * instrument,
    20 * ((1 + (all - n('lessVivace') + n('titleVivace') + 3 * n('hat') + dragon) / 100) * wonder(n('lessVivaceWonder')) + 0.02 * n('iceDragon')) * instrument,
    (12 + n('marchSpeed')) * (1 + (all - n('lessMarch') + n('titleMarch') + 3 * n('shoes') + dragon) / 100) * wonder(n('lessMarchWonder')),
  ];
}

/** How long a song lasts. The bot has 30 seconds for the talent, which this character has not. */
export function secondsOf(values, song) {
  const { n, sum } = reader(values);
  const own = { battle: [30, 'battleHold', 'cardChariot'], vivace: [30, 'vivaceHold', 'cardSun'] }[song];
  return own[0] + 5 * n(own[1]) + 300 * n(own[2]) + 180 * n('sync') + 30 * n('master') + 30 * n('wings') + sum('titleTime', 'upgradeTime', 'instrumentTime', 'headTime', 'bodyTime', 'wingTime', 'dollTime', 'moreTime');
}

/** How often 天籟 comes, in %, without the ten times of 同步 10 and without the excellent ones. */
export function perform(values) {
  const { n } = reader(values);
  const ratio = n('wonderRatio') + 2 * n('wings');
  const each = 296 / 30;
  return ratio >= 120 ? 100 : Math.round(((15 + ratio * each) / (296 + ratio * each)) * 1e4) / 100;
}
