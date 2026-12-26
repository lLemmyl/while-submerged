// Kleine Grundformen und Farben, aus denen das Boot, die Meridian und ihr Hof gebaut sind
import * as T from '../vendor/three.js';
import { cylinder, part } from './models.js';

export const V = (x, y, z) => new T.Vector3(x, y, z), flat = [Math.PI / 2, 0, 0], side = [0, 0, Math.PI / 2];
export const steel = '#8f9ea4', dark = '#27343c', brass = '#c2913f', orange = '#e8892b', red = '#b8432e', wood = '#7d5a38', cream = '#cfc6b0', rope = '#8d8468';
export const box = (w, h, d, color, at, turn = [0, 0, 0], round = 0.02) => part(new T.RoundedBoxGeometry(w, h, d, Math.min(w, h, d) > 0.2 ? 2 : 1, Math.min(round, w / 3, h / 3, d / 3)), color, { at, turn });
export const ball = (r, color, at, scale = [1, 1, 1]) => part(new T.SphereGeometry(r, 16, 12), color, { at, scale });
export const ring = (r, thick, color, at, turn = [0, 0, 0], arc = Math.PI * 2) => part(new T.TorusGeometry(r, thick, 8, Math.max(12, Math.round(arc * 6)), arc), color, { at, turn });
export const can = (top, bottom, h, color, at, turn = [0, 0, 0], sides = 20) => part(cylinder(top, bottom, h, sides), color, { at, turn });
