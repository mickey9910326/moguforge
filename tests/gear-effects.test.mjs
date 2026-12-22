import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseParams, parseFarmText } from '../public/_shared/gear/effects.js';

test('params become stats; names without a column stay raw', () => {
  assert.deepEqual(parseParams(': : SetParamOnEquip(LifeMax, +270);\n : : SetParamOnEquip(critical_damage_bonus, 10); : : SetParamOnEquip(musicbuff_duration, +5);'), [
    { stat: 'life', value: 270 }, { stat: 'critDamage', value: 10 }, { raw: 'musicbuff_duration +5' }]);
  assert.deepEqual(parseParams(': : SetParamOnEquip(Str, -7);: : AddBonusOnAlchemy(alchemy_water, +15);: : AddBonusOnAlchemy(synthesis, 5);'), [
    { stat: 'str', value: -7 }, { stat: 'alchemyWater', value: 15 }, { raw: 'synthesis 5' }]);
  assert.deepEqual(parseParams(undefined), []);
});

test('a param behind a condition is not counted', () => {
  assert.deepEqual(parseParams('IsNight() : : SetParamOnEquip(Str, +7);'), [{ raw: 'IsNight() : : SetParamOnEquip(Str, +7)' }]);
});

test('farm text: colon, space, percent and several stats', () => {
  assert.deepEqual(parseFarmText('模型.\\n[*最大傷害:+20,額外傷害值:+2%]\\n(人形模偶)'), [
    { stat: 'attackMax', value: 20 }, { stat: 'extraDamage', value: 2 }]);
  assert.deepEqual(parseFarmText('提升.\\n[*耐力 +15]\\n(無法重複套用)'), [{ stat: 'stamina', value: 15 }]);
  assert.deepEqual(parseFarmText('[*生命值: +60, 魔力 : +30]'), [{ stat: 'life', value: 60 }, { stat: 'mana', value: 30 }]);
  assert.deepEqual(parseFarmText('可設置於浪漫農場的畫架.'), []);
});

test('farm text without a plus sign', () => {
  assert.deepEqual(parseFarmText('[*最大攻擊力 +3, 魔法攻擊力 +3, 額外傷害 1%]\\n(可和一般)'), [{ stat: 'attackMax', value: 3 }, { stat: 'magicAttack', value: 3 }, { stat: 'extraDamage', value: 1 }]);
  assert.deepEqual(parseFarmText('[*額外傷害值: 1%]'), [{ stat: 'extraDamage', value: 1 }]);
});

test('an unknown farm label is kept, not dropped', () => {
  assert.deepEqual(parseFarmText('[*神秘力量:+3,移動速度:+1%]'), [{ raw: '神秘力量 +3' }, { raw: '移動速度 +1%' }]);
});

test('aliases used by titles; wound rate is not damage', () => {
  assert.deepEqual(parseParams(': :SetParamOnEquip(magicdefence, +30);: : SetParamOnEquip(magicprotect, 15);: : SetParamonEquip(criticaldamage, +1);: : SetParamOnEquip(bonusdamage, +1);: : SetParamOnEquip(Rate, +2);: : SetParamOnEquip(wAttMax, +5);'), [
    { stat: 'magicDefense', value: 30 }, { stat: 'magicProtection', value: 15 }, { stat: 'critDamage', value: 1 }, { stat: 'extraDamage', value: 1 }, { stat: 'balance', value: 2 }, { raw: 'wAttMax +5' }]);
});

test('arcana conditions count only for the current arcana', () => {
  const text = ': IsMultiClassUsing(2) : SetParamOnEquip(ManaMax, +150);';
  assert.deepEqual(parseParams(text, { classId: 2 }), [{ stat: 'mana', value: 150 }]);
  assert.deepEqual(parseParams(text, { classId: 7 }), []);
  assert.deepEqual(parseParams(text), [{ raw: ': IsMultiClassUsing(2) : SetParamOnEquip(ManaMax, +150)' }]);
});
