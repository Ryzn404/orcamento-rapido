/**
 * The PDF uses the built-in Helvetica, which only has the WinAnsi characters: Latin-1 and a few
 * signs. Any other character would come out as a different letter ("≥" as "e"), so what the user
 * typed is rewritten with characters that exist, or dropped.
 */
const WIN_ANSI = /[\n\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/;

const REPLACEMENTS: Record<string, string> = {
  "≥": ">=",
  "≤": "<=",
  "≠": "<>",
  "≈": "~",
  "→": "->",
  "←": "<-",
  "↔": "<->",
  "⇒": "=>",
  "−": "-",
  "‐": "-",
  "‑": "-",
  "⁄": "/",
  "∕": "/",
  "′": "'",
  "″": '"',
  "Ω": "ohm",
  "μ": "µ",
  "π": "pi",
  "⌀": "Ø",
  "∅": "Ø",
  "№": "Nº",
  "●": "•",
  "▪": "•",
  "■": "•",
  "‣": "•",
  "◦": "•",
  "Ł": "L",
  "ł": "l",
  "Đ": "D",
  "đ": "d",
  "ı": "i",
  "\t": "  ",
};

/** The same text for one character that Helvetica does not have; "" when there is none. */
function rewrite(char: string): string {
  const known = REPLACEMENTS[char];
  if (known !== undefined) return known;
  // "ş" → "s", "₂" → "2", "⅓" → "1/3", "㎡" → "m2"
  return Array.from(char.normalize("NFKD"), (part) => REPLACEMENTS[part] ?? (WIN_ANSI.test(part) ? part : "")).join("");
}

export function toPdfText(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => {
      let dropped = false;
      const written = Array.from(line, (char) => {
        if (WIN_ANSI.test(char)) return char;
        const replacement = rewrite(char);
        if (replacement === "") dropped = true;
        return replacement;
      }).join("");
      return dropped ? written.replace(/ {2,}/g, " ").trim() : written;
    })
    .join("\n");
}

/**
 * Where a word may be cut at the end of a line. The default of react-pdf follows English syllables
 * ("dis-tribuição"); here only a word too long for a line is cut, such as a web address.
 */
export function breakLongWord(word: string, longest = 20): string[] {
  if (word.length <= longest) return [word];
  return word.match(new RegExp(`.{1,${Math.ceil(longest / 2)}}`, "gsu")) ?? [word];
}
