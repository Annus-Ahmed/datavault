/** Escape every punctuation character; MongoDB regex has no unicode flag. */
export function literalSearch(value: string) {
  return [...value]
    .map((char) => (/\w|\s/.test(char) ? char : String.fromCharCode(92) + char))
    .join("");
}
