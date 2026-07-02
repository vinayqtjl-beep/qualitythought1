import React, { useRef } from "react";

export interface CodeLintError {
  line: number;
  message: string;
}

/**
 * Lightweight, dependency-free Python syntax checker. It is not a full parser —
 * it catches the most common mistakes students make while typing:
 *  - Unbalanced/unclosed parentheses, square brackets, and curly braces
 *  - Missing ':' at the end of control-flow / def / class statements
 * Runs on every keystroke so errors surface immediately, with the offending line number.
 */
export function lintPythonCode(code: string): CodeLintError[] {
  const errors: CodeLintError[] = [];
  const lines = code.split("\n");

  const stack: { char: string; line: number }[] = [];
  const closerToOpener: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  const openers = new Set(["(", "[", "{"]);
  const controlKeywordRegex = /^(def|if|elif|else|for|while|try|except|finally|with|class)\b/;

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    // Strip comments (rough heuristic: ignore text after # that isn't inside quotes)
    const codePart = rawLine.split("#")[0];

    for (const ch of codePart) {
      if (openers.has(ch)) {
        stack.push({ char: ch, line: lineNum });
      } else if (ch === ")" || ch === "]" || ch === "}") {
        const expectedOpener = closerToOpener[ch];
        const top = stack.pop();
        if (!top || top.char !== expectedOpener) {
          errors.push({ line: lineNum, message: `SyntaxError: unmatched '${ch}'` });
        }
      }
    }

    const trimmed = codePart.trim();
    if (
      trimmed.length > 0 &&
      controlKeywordRegex.test(trimmed) &&
      !trimmed.endsWith(":") &&
      !trimmed.endsWith("\\") &&
      !trimmed.endsWith(",")
    ) {
      const keyword = trimmed.split(/\s|\(/)[0];
      errors.push({ line: lineNum, message: `SyntaxError: expected ':' at end of '${keyword}' statement` });
    }
  });

  // Any brackets still open at end of file were never closed
  stack.forEach((s) => {
    errors.push({ line: s.line, message: `SyntaxError: '${s.char}' was never closed` });
  });

  return errors.sort((a, b) => a.line - b.line);
}

interface CodeEditorWithLineNumbersProps {
  value: string;
  onChange: (val: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  rows?: number;
  placeholder?: string;
  textareaClassName?: string;
  showErrors?: boolean;
  /** When true, the editor fills its parent's flex height instead of using a fixed `rows` count. */
  fillHeight?: boolean;
}

export default function CodeEditorWithLineNumbers({
  value,
  onChange,
  onKeyDown,
  rows = 8,
  placeholder,
  textareaClassName = "",
  showErrors = true,
  fillHeight = false
}: CodeEditorWithLineNumbersProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const lineCount = (value.match(/\n/g)?.length || 0) + 1;
  const errors = showErrors ? lintPythonCode(value) : [];
  const errorLinesMap = new Map<number, string>();
  errors.forEach((e) => {
    if (!errorLinesMap.has(e.line)) errorLinesMap.set(e.line, e.message);
  });

  const syncScroll = () => {
    if (textareaRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  return (
    <div className={fillHeight ? "flex-1 min-h-0 flex flex-col space-y-1.5" : "space-y-1.5"}>
      <div
        className={`flex rounded-lg overflow-hidden border border-slate-700/50 bg-slate-900 ${
          fillHeight ? "flex-1 min-h-0" : ""
        }`}
      >
        <div
          ref={gutterRef}
          className={`select-none text-right pr-2 pl-3 py-4 text-slate-500 font-mono text-xs leading-relaxed shrink-0 ${
            fillHeight ? "overflow-y-auto" : "overflow-hidden"
          }`}
          style={{ minWidth: "3rem" }}
        >
          {Array.from({ length: lineCount }, (_, i) => (
            <div key={i} className={errorLinesMap.has(i + 1) ? "text-rose-400 font-bold" : ""}>
              {i + 1}
            </div>
          ))}
        </div>
        <textarea
          ref={textareaRef}
          rows={fillHeight ? undefined : rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          onScroll={syncScroll}
          placeholder={placeholder}
          spellCheck={false}
          className={`flex-1 bg-slate-900 text-emerald-350 font-mono text-xs py-4 pl-3 pr-4 outline-none leading-relaxed border-none focus:ring-1 focus:ring-indigo-400 ${
            fillHeight ? "resize-none overflow-y-auto" : "resize-y"
          } ${textareaClassName}`}
        />
      </div>
      {showErrors && errors.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-2 space-y-0.5 max-h-24 overflow-y-auto shrink-0">
          {errors.slice(0, 6).map((err, i) => (
            <div key={i} className="text-[10px] font-mono text-rose-700">
              Line {err.line}: {err.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
