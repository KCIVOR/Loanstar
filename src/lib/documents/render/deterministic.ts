/**
 * Normalise a rendered PDF's non-deterministic fields so identical input yields
 * identical bytes — the reproducibility property the signing content-hash relies
 * on. Every substitution is **length-preserving** so the xref byte offsets stay
 * valid without a full rewrite.
 *
 * Handles both renderer engines:
 *   - pdfmake:  trailer `/ID` (random) + `/CreationDate` / `/ModDate` (wall clock)
 *   - Chromium via Gotenberg: the above, plus a version-bearing `/Producer`
 *     ("Skia/PDF mXXX …"), a `/Creator`, and generated accessibility IDs.
 * Accessibility owner links and sorted name-tree entries are retained.
 */
export function makeDeterministic(buf: Buffer): Buffer {
  let s = buf.toString("latin1");

  // 1. Zero the trailer /ID (two equal-length hex strings).
  const idMatch = s.match(/\/ID\s*\[\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*\]/);
  if (idMatch) {
    const [full, id1, id2] = idMatch;
    s = s.replace(
      full,
      full
        .replace(id1, "0".repeat(id1.length))
        .replace(id2, "0".repeat(id2.length)),
    );
  }

  // 2. Pin every embedded PDF date (D:YYYYMMDDHHMMSS...) to a constant. Replacing
  //    only the 14 digits keeps the surrounding structure/length intact.
  s = s.replace(/D:\d{14}/g, "D:20000101000000");

  // 3. Chromium/Skia stamps a version-bearing /Producer and a /Creator in the
  //    Info dict. Replace the *value* in place, padded/truncated to the original
  //    length so byte offsets are untouched. No parens appear in these values.
  s = s.replace(
    /\/Producer\s*\(([^()\\]*)\)/g,
    (_m, val: string) => `/Producer (${sameLength(val, "Loanstar")})`,
  );
  s = s.replace(
    /\/Creator\s*\(([^()\\]*)\)/g,
    (_m, val: string) => `/Creator (${sameLength(val, "Loanstar")})`,
  );

  // Tagged Chromium PDFs can assign different DOM-node IDs to an otherwise
  // identical accessibility tree. Preserve the tree, unique IDs, reference
  // targets and byte lengths; canonicalise only these generated metadata keys.
  // Owner-object order is stable; numeric DOM allocation order is not. Two
  // nodes can exchange numeric IDs between otherwise identical renders.
  const ids = [...new Set(Array.from(s.matchAll(/\/ID\s*\((node\d{8})\)/g), (match) => match[1]))];
  const canonical = new Map(ids.map((id, index) => [id, `node${String(index + 1).padStart(8, "0")}`]));
  if (canonical.size) {
    s = s.replace(/(\/ID\s*\()(node\d{8})(\))/g,
      (_match, prefix: string, id: string, suffix: string) => `${prefix}${canonical.get(id) ?? id}${suffix}`);
    s = s.replace(/\/(?:Names|Limits)\s*\[[\s\S]*?\]/g, (block) =>
      block.replace(/\((node\d{8})\)/g, (_match, id: string) => `(${canonical.get(id) ?? id})`));
    // Name-tree keys must remain sorted and keep pointing to the same owner.
    s = s.replace(/(\/Names\s*\[)([\s\S]*?)(\])/g, (full, prefix: string, body: string, suffix: string) => {
      const entry = /\(node\d{8}\)\s+\d+\s+\d+\s+R/g;
      const entries = body.match(entry);
      if (!entries || body.replace(entry, "").trim()) return full;
      const sorted = [...entries].sort((a, b) => a.slice(0, 14).localeCompare(b.slice(0, 14)));
      let index = 0;
      return prefix + body.replace(entry, () => sorted[index++]) + suffix;
    });
    // Update each leaf's bounds after reordering its keys. The substitution
    // keeps exactly the original byte count, so xref offsets remain valid.
    s = s.replace(/\b\d+\s+\d+\s+obj\b[\s\S]*?endobj/g, (object) => {
      const names = /\/Names\s*\[([\s\S]*?)\]/.exec(object)?.[1];
      const keys = names?.match(/node\d{8}/g);
      if (!keys?.length) return object;
      return object.replace(/(\/Limits\s*\[\s*\()node\d{8}(\)\s*\()node\d{8}(\)\s*\])/, `$1${keys[0]}$2${keys.at(-1)}$3`);
    });
  }

  return Buffer.from(s, "latin1");
}

/** `replacement` padded with spaces / truncated to exactly `original.length`. */
function sameLength(original: string, replacement: string): string {
  if (replacement.length === original.length) return replacement;
  if (replacement.length > original.length) {
    return replacement.slice(0, original.length);
  }
  return replacement + " ".repeat(original.length - replacement.length);
}
