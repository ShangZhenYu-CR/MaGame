import type { MananSide } from './manan-grapple';

// Lantern glass position per roll painting, with a common 64,121 floor anchor.
type RollSockets=Record<'brace'|'tuck'|'land'|'rise',readonly [number,number]>;
export const rollSockets:Record<MananSide,RollSockets>={
 south:{brace:[39,105],tuck:[49,94],land:[36,99],rise:[34,89]},
 north:{brace:[99,103],tuck:[86,85],land:[97,93],rise:[93,89]},
 east:{brace:[41,104],tuck:[56,88],land:[52,106],rise:[51,92]},
 west:{brace:[55,92],tuck:[64,86],land:[66,94],rise:[56,81]},
};
