/** One item of FastAPI's request-validation error (`422`): `{ loc, msg, type, … }`. */
interface ValidationErrorItem {
  loc?: (string | number)[];
  msg: string;
}

function isValidationErrorItem(item: unknown): item is ValidationErrorItem {
  return (
    typeof item === 'object' && item !== null && typeof (item as { msg?: unknown }).msg === 'string'
  );
}

/** Where a FastAPI validation error points: which part of the request, then the field path. */
const REQUEST_PARTS = new Set(['body', 'query', 'path', 'header', 'cookie']);

/** `['body', 'rounds', 0, 'score']` → `rounds.0.score`; empty if it names only the request part. */
function fieldName(loc: (string | number)[] = []): string {
  const path = REQUEST_PARTS.has(String(loc[0])) ? loc.slice(1) : loc;
  return path.join('.');
}

/**
 * Turns an API error's `detail` into text for a notification, or `undefined` if it has none.
 *
 * FastAPI sends `detail` as a string for errors the API raises itself, and as a list of
 * `{ loc, msg }` objects for request-validation errors (`422`), e.g.
 * `rounds.0.score: Input should be greater than 0`.
 */
export function formatErrorDetail(detail: unknown): string | undefined {
  if (typeof detail === 'string') {
    return detail.trim() || undefined;
  }
  if (Array.isArray(detail)) {
    const messages = detail.filter(isValidationErrorItem).map((item) => {
      const field = fieldName(item.loc);
      return field ? `${field}: ${item.msg}` : item.msg;
    });
    return messages.length > 0 ? messages.join('; ') : undefined;
  }
  return undefined;
}
