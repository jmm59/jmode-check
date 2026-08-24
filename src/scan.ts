import { Buffer } from "node:buffer";

const NUMBER_RE = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;

export interface LineReport {
  line: number;
  byte: number;
  column: number;
  reason: string;
}

function isWs(ch: string | undefined): boolean {
  return ch === " " || ch === "\t" || ch === "\n" || ch === "\r";
}

export class JsonScanner {
  private src: string;
  private i: number;

  constructor(src: string) {
    this.src = src;
    this.i = 0;
  }

  scan(): number | null {
    this.skipWs();
    if (this.i >= this.src.length) return this.i;
    const failed = this.value();
    if (failed !== null) return failed;
    this.skipWs();
    if (this.i !== this.src.length) return this.i;
    return null;
  }

  private skipWs(): void {
    while (this.i < this.src.length && isWs(this.src[this.i])) this.i += 1;
  }

  private value(): number | null {
    const ch = this.src[this.i];
    if (ch === undefined) return this.i;
    if (ch === "{") return this.object();
    if (ch === "[") return this.array();
    if (ch === '"') return this.string();
    if (ch === "t") return this.literal("true");
    if (ch === "f") return this.literal("false");
    if (ch === "n") return this.literal("null");
    return this.number();
  }

  private literal(word: string): number | null {
    if (this.src.startsWith(word, this.i)) {
      this.i += word.length;
      return null;
    }
    return this.i;
  }

  private number(): number | null {
    NUMBER_RE.lastIndex = this.i;
    const match = NUMBER_RE.exec(this.src);
    if (match === null || match.index !== this.i) return this.i;
    this.i += match[0].length;
    return null;
  }

  private string(): number | null {
    this.i += 1;
    while (this.i < this.src.length) {
      const ch = this.src[this.i];
      if (ch === '"') {
        this.i += 1;
        return null;
      }
      if (ch === "\\") {
        const next = this.src[this.i + 1];
        if (next === undefined) return this.i;
        if (next === "u") {
          const hex = this.src.slice(this.i + 2, this.i + 6);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) return this.i;
          this.i += 6;
          continue;
        }
        if (!'"\\/bfnrt'.includes(next)) return this.i;
        this.i += 2;
        continue;
      }
      if (ch.charCodeAt(0) < 0x20) return this.i;
      this.i += 1;
    }
    return this.i;
  }

  private array(): number | null {
    this.i += 1;
    this.skipWs();
    if (this.src[this.i] === "]") {
      this.i += 1;
      return null;
    }
    for (;;) {
      this.skipWs();
      const failed = this.value();
      if (failed !== null) return failed;
      this.skipWs();
      const ch = this.src[this.i];
      if (ch === ",") {
        this.i += 1;
        continue;
      }
      if (ch === "]") {
        this.i += 1;
        return null;
      }
      return this.i;
    }
  }

  private object(): number | null {
    this.i += 1;
    this.skipWs();
    if (this.src[this.i] === "}") {
      this.i += 1;
      return null;
    }
    for (;;) {
      this.skipWs();
      if (this.src[this.i] !== '"') return this.i;
      const key = this.string();
      if (key !== null) return key;
      this.skipWs();
      if (this.src[this.i] !== ":") return this.i;
      this.i += 1;
      this.skipWs();
      const failed = this.value();
      if (failed !== null) return failed;
      this.skipWs();
      const ch = this.src[this.i];
      if (ch === ",") {
        this.i += 1;
        continue;
      }
      if (ch === "}") {
        this.i += 1;
        return null;
      }
      return this.i;
    }
  }
}

export function scanText(text: string): number | null {
  return new JsonScanner(text).scan();
}

export function checkLine(raw: string, line: number): LineReport | null {
  const at = scanText(raw);
  if (at === null) return null;
  const ch = raw[at];
  const reason = ch === undefined ? "unexpected end of line" : `unexpected character ${JSON.stringify(ch)}`;
  return {
    line,
    byte: Buffer.byteLength(raw.slice(0, at), "utf8"),
    column: at + 1,
    reason,
  };
}

export function checkStream(text: string): LineReport | null {
  const lines = text.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index].endsWith("\r") ? lines[index].slice(0, -1) : lines[index];
    if (raw.trim() === "") continue;
    const report = checkLine(raw, index + 1);
    if (report !== null) return report;
  }
  return null;
}

export function fixRawNewlines(text: string): { text: string; fixes: number } {
  let out = "";
  let inString = false;
  let escaped = false;
  let fixes = 0;
  for (const ch of text) {
    if (!inString) {
      if (ch === '"') inString = true;
      out += ch;
      continue;
    }
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      out += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = false;
      out += ch;
      continue;
    }
    if (ch === "\n") {
      out += "\\n";
      fixes += 1;
      continue;
    }
    if (ch === "\r") {
      out += "\\r";
      fixes += 1;
      continue;
    }
    if (ch === "\t") {
      out += "\\t";
      fixes += 1;
      continue;
    }
    out += ch;
  }
  return { text: out, fixes };
}
