// What the pages of one calculator need of the game data to have numbers.
import { rank } from './fake.mjs';

export const calcRows = {
  arcana: [{ class_id: 2, local_name: '聖詠者' }, { class_id: 7, local_name: '幻變槍手' }],
  arcana_level: [{ class_id: 2, arcana_level: 10, var1: 10, var5: 7, description: '' }],
  skill_rank: [
    rank(30006, 15, { var1: 78, var2: 5, var3: 91 }), rank(30008, 15, { var1: 205, var9: 227 }), rank(59000, 15, { var1: 800, var2: 7 }), rank(59001, 15, { var1: 500, var2: 3 }),
    rank(59009, 15, { var6: 180000, var11: 0.005, var12: 0.001, var15: 500 }), rank(10006, 15, { var5: 10, var6: 30 }),
    rank(53101, 15, { var3: 300000, var5: 20, var6: 20, var7: 11 }), rank(53103, 15, { var3: 300000, var5: 11, var6: 11, var7: 11, var8: 20, var9: 20 }), rank(53106, 15, { var3: 300000, var5: 10, var6: 9 })],
};
