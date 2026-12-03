/**
 * Conversion between pdf units and screen (css px) coordinates of the canvas.
 * screen = pdf × z + (x, y), with S.view = {z, x, y}.
 * @module canvas/view
 */
import { S } from '../state.js';

/** pdf units → screen px */
export const toS = p => [p[0] * S.view.z + S.view.x, p[1] * S.view.z + S.view.y];

/** screen px → pdf units */
export const toP = (sx, sy) => [(sx - S.view.x) / S.view.z, (sy - S.view.y) / S.view.z];
