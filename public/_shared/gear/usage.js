import { arcanaOf } from './arcana/index.js';

/**
 * Tells Umami which arcana was opened: gear-own for a code of the player, gear-example for a sample, gear-shared for the link of someone, each arcana once per page load.
 * Only a name of our own list is sent. The code holds the character, and its class id can be anything.
 * tracker: finds the Umami script, which an ad blocker may have stopped.
 */
export function createUsage(tracker = () => globalThis.umami) {
  const sent = new Set();
  /** from: own, example or shared. */
  return (gear, from) => {
    const id = gear?.profile?.multiClass?.currentClassId;
    const arcana = arcanaOf(id).name ?? (id ? '其他' : '無');
    const event = `gear-${from}`;
    const key = `${event} ${arcana}`;
    if (sent.has(key)) return;
    try {
      const umami = tracker();
      if (!umami) return;
      sent.add(key);
      Promise.resolve(umami.track(event, { arcana })).catch(() => {});
    } catch { /* counting must not break the page */ }
  };
}
