/**
 * Inserts `code` right after `anchor` (one of three's `#include <...>` lines) in a shader source.
 * Throws when the anchor is missing, so a three upgrade that renames a chunk fails loudly instead
 * of silently dropping the code.
 */
export function inject(source: string, anchor: string, code: string): string {
  if (!source.includes(anchor)) throw new Error(`Shader anchor not found: ${anchor}`);
  return source.replace(anchor, `${anchor}\n${code}`);
}
