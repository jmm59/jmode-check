# jmode-check

Strict JSON checker for model output streams. It reads a JSONL file one record at a time and reports the first offending byte instead of the last parser complaint.

```console
$ node --experimental-strip-types src/cli.ts runs/eval-0042.jsonl
runs/eval-0042.jsonl:17:214: byte 5813: unexpected character "\n"
```

## Quick start

```console
git clone https://github.com/jmm59/jmode-check
cd jmode-check
node --experimental-strip-types src/cli.ts runs/eval-0042.jsonl --json
```

No install step and no dependencies: Node 22 or newer with type stripping enabled.

## How it works

Each non-empty line goes through the recursive-descent scanner in `src/scan.ts`. The scanner tracks a character index, so a failure returns the position of the bad byte rather than a generic message.

- `line` and `column` are 1-based and counted in characters
- `byte` is the UTF-8 offset inside the line, which drifts from `column` once non-ASCII text appears
- `reason` names the offending character, or reports an unexpected end of line

Blank lines and a trailing `\r` are skipped, so CRLF exports and padded files both work.

## Options

| Flag | Effect |
| --- | --- |
| `--fix-newlines` | Escape raw control characters inside strings, rewrite the file, then check it |
| `--json` | Print one JSON object instead of the `file:line:column` diagnostic |
| `--help` | Print usage and exit 0 |

## Output

Default mode writes one diagnostic to stderr and nothing to stdout:

```console
$ node --experimental-strip-types src/cli.ts runs/eval-0042.jsonl
runs/eval-0042.jsonl:17:214: byte 5813: unexpected character "\n"
```

With `--json` the same failure becomes:

```json
{"ok":false,"file":"runs/eval-0042.jsonl","line":17,"column":214,"byte":5813,"reason":"unexpected character \"\\n\""}
```

## Fixing raw newlines

Some runtimes emit multi-line strings. `--fix-newlines` walks the file, escapes raw `\n`, `\r`, and `\t` inside string literals, rewrites the file in place, and prints how many characters changed. Running it twice changes nothing.

## Exit codes

- `0` every record parsed
- `1` a record failed to parse
- `2` bad arguments or an unreadable file

## Development

```console
node --experimental-strip-types --test tests/
```

Tests cover the scanner, the argument parser, and the in-place rewrite using temp files.

## Limitations

Duplicate keys are accepted, matching `JSON.parse`. A single very large line is held in memory. MIT licensed.
