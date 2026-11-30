import type { MananSide } from './manan-grapple';

// [Raised fist x/y, lamp x/y] in 128px coordinates after removing the 32px top extension.
export const spinSockets:Record<MananSide,readonly [number,number,number,number]>={
 south:[80,-9,39,85],
 north:[52,-4,89,81],
 east:[70,-5,56,87],
 west:[71,-8,55,80],
};
