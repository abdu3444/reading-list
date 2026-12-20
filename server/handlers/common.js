// handlers/common.js - small checks shared by the route handlers
import { HttpError } from '../middleware/errors.js';

export function checkBody(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'body must be a JSON object');
  }
}

// copies only the listed fields: "id", "_id", timestamps and unknown fields are ignored
export function pick(body, fields) {
  const out = {};
  for (const f of fields) if (Object.hasOwn(body, f)) out[f] = body[f];
  return out;
}
