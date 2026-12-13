(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});

  function slugifyIdentifier(text, style) {
    const cleaned = text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 3);

    if (cleaned.length === 0) return 'mi_cancion';
    if (style === 'camel') {
      return cleaned.map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join('');
    }
    if (style === 'pascal') {
      return cleaned.map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join('');
    }
    return cleaned.map(w => w.toLowerCase()).join('_');
  }

  function escapeDoubleQuotes(str) {
    return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  function escapeSingleQuotesSql(str) {
    return str.replace(/'/g, "''");
  }

  function classifyLyricLine(line) {
    const lower = line.toLowerCase();
    if (line.includes('?') || line.includes('¿')) return 'question';
    if (/^(si |if )/.test(lower)) return 'conditional';
    if (/(mientras|cuando|siempre|otra vez|tiempo|while|when|always|forever)/.test(lower)) return 'loop';
    if (/(no |nunca|jamás|jamas|sin ti|don't|never|cannot)/.test(lower)) return 'negation';
    if (line.length <= 20) return 'short';
    return 'statement';
  }

  // Returns { code: string, lineToLyricIdx: Array<number|null> }
  function convertLyricsToCodeDetailed(rawText, lang, title, artist) {
    const safeTitle = (title || 'Mi Cancion').trim();
    const safeArtist = (artist || '').trim();
    const headerLabel = safeArtist ? `${safeArtist} · ${safeTitle}` : safeTitle;
    const rawLines = String(rawText || '').replace(/\r\n/g, '\n').split('\n').map(l => l.trim());
    const nonEmpty = rawLines.filter(Boolean);

    if (nonEmpty.length === 0) {
      const fallback = lang === 'python'
        ? '# Pega una letra para convertir'
        : lang === 'sql'
          ? '-- Pega una letra para convertir'
          : lang === 'html'
            ? '<!-- Pega una letra para convertir -->'
            : '// Pega una letra para convertir';
      return { code: fallback, lineToLyricIdx: [null] };
    }

    const fnSnake = slugifyIdentifier(safeTitle, 'snake');
    const fnCamel = slugifyIdentifier(safeTitle, 'camel');
    const clsPascal = slugifyIdentifier(safeTitle, 'pascal');
    const out = [];
    const lineToLyricIdx = [];

    const pushCode = (str, lyricIdx) => {
      out.push(str);
      lineToLyricIdx.push(typeof lyricIdx === 'number' ? lyricIdx : null);
    };

    // Track index among non-empty verses so it aligns 1:1 with state.syncedVerses
    let verseIdx = -1;
    const lastNonEmptyIdx = rawLines.reduce((acc, l, i) => (l ? i : acc), -1);

    if (lang === 'python') {
      pushCode(`# ${headerLabel}`, null);
      pushCode(`def ${fnSnake}(sentir: bool = True) -> str:`, null);
      pushCode(`    memoria: list[str] = []`, null);
      rawLines.forEach((raw, idx) => {
        if (!raw) { pushCode('', null); return; }
        verseIdx++;
        const q = escapeDoubleQuotes(raw);
        const kind = classifyLyricLine(raw);
        const isLast = idx === lastNonEmptyIdx;
        if (isLast) pushCode(`    return "${q}"`, verseIdx);
        else if (kind === 'conditional') {
          pushCode(`    if sentir:`, null);
          pushCode(`        print("${q}")`, verseIdx);
        } else if (kind === 'question') pushCode(`    duda: str | None = None  # ${raw}`, verseIdx);
        else if (kind === 'loop') {
          pushCode(`    for _ in range(1):`, null);
          pushCode(`        memoria.append("${q}")`, verseIdx);
        } else if (kind === 'negation') pushCode(`    assert True, "${q}"`, verseIdx);
        else if (kind === 'short') pushCode(`    # ${raw}`, verseIdx);
        else pushCode(`    memoria.append("${q}")`, verseIdx);
      });
    } else if (lang === 'typescript') {
      pushCode(`// ${headerLabel}`, null);
      pushCode(`export async function ${fnCamel}(sentir: boolean = true): Promise<string> {`, null);
      pushCode(`  const memoria: string[] = [];`, null);
      rawLines.forEach((raw, idx) => {
        if (!raw) { pushCode('', null); return; }
        verseIdx++;
        const q = escapeDoubleQuotes(raw);
        const kind = classifyLyricLine(raw);
        const isLast = idx === lastNonEmptyIdx;
        if (isLast) pushCode(`  return "${q}";`, verseIdx);
        else if (kind === 'conditional') {
          pushCode(`  if (sentir) {`, null);
          pushCode(`    console.log("${q}");`, verseIdx);
          pushCode(`  }`, null);
        } else if (kind === 'question') pushCode(`  const duda: string | null = null; // ${raw}`, verseIdx);
        else if (kind === 'loop') {
          pushCode(`  for (let i = 0; i < 1; i++) {`, null);
          pushCode(`    memoria.push("${q}");`, verseIdx);
          pushCode(`  }`, null);
        } else if (kind === 'negation') pushCode(`  if (!sentir) throw new Error("${q}");`, verseIdx);
        else if (kind === 'short') pushCode(`  // ${raw}`, verseIdx);
        else pushCode(`  memoria.push("${q}");`, verseIdx);
      });
      pushCode(`}`, null);
    } else if (lang === 'javascript') {
      pushCode(`// ${headerLabel}`, null);
      pushCode(`export function ${fnCamel}(sentir = true) {`, null);
      pushCode(`  const memoria = [];`, null);
      rawLines.forEach((raw, idx) => {
        if (!raw) { pushCode('', null); return; }
        verseIdx++;
        const q = escapeDoubleQuotes(raw);
        const kind = classifyLyricLine(raw);
        const isLast = idx === lastNonEmptyIdx;
        if (isLast) pushCode(`  return "${q}";`, verseIdx);
        else if (kind === 'conditional') {
          pushCode(`  if (sentir) {`, null);
          pushCode(`    console.log("${q}");`, verseIdx);
          pushCode(`  }`, null);
        } else if (kind === 'question') pushCode(`  const duda = null; // ${raw}`, verseIdx);
        else if (kind === 'loop') {
          pushCode(`  for (let i = 0; i < 1; i++) {`, null);
          pushCode(`    memoria.push("${q}");`, verseIdx);
          pushCode(`  }`, null);
        } else if (kind === 'negation') pushCode(`  if (!sentir) console.warn("${q}");`, verseIdx);
        else if (kind === 'short') pushCode(`  // ${raw}`, verseIdx);
        else pushCode(`  memoria.push("${q}");`, verseIdx);
      });
      pushCode(`}`, null);
    } else if (lang === 'html') {
      pushCode(`<html lang="es">`, null);
      pushCode(`  <body class="lyrics-stage dark">`, null);
      pushCode(`    <main id="${fnSnake}" class="track-view">`, null);
      pushCode(`      <!-- ${headerLabel} -->`, null);
      pushCode(`      <section class="verses-flow">`, null);
      rawLines.forEach((raw, idx) => {
        if (!raw) { pushCode('', null); return; }
        verseIdx++;
        const q = escapeDoubleQuotes(raw);
        const kind = classifyLyricLine(raw);
        const isLast = idx === lastNonEmptyIdx;
        if (isLast) {
          pushCode(`        <footer class="outro-line">`, null);
          pushCode(`          <p data-final="true">${raw}</p>`, verseIdx);
          pushCode(`        </footer>`, null);
        } else if (kind === 'conditional') {
          pushCode(`        <div class="condition-block" data-active="true">`, null);
          pushCode(`          <span class="verso">${raw}</span>`, verseIdx);
          pushCode(`        </div>`, null);
        } else if (kind === 'question') {
          pushCode(`        <p class="question" title="${q}">${raw}</p>`, verseIdx);
        } else if (kind === 'short') {
          pushCode(`        <!-- ${raw} -->`, verseIdx);
        } else {
          pushCode(`        <p class="lyric" data-verso="${idx + 1}">${raw}</p>`, verseIdx);
        }
      });
      pushCode(`      </section>`, null);
      pushCode(`    </main>`, null);
      pushCode(`  </body>`, null);
      pushCode(`</html>`, null);
    } else if (lang === 'java') {
      pushCode(`// ${headerLabel}`, null);
      pushCode(`import java.util.*;`, null);
      pushCode(`public class ${clsPascal} {`, null);
      pushCode(`    public static void main(String[] args) {`, null);
      pushCode(`        List<String> historia = new ArrayList<>();`, null);
      pushCode(`        boolean sentir = true;`, null);
      rawLines.forEach((raw, idx) => {
        if (!raw) { pushCode('', null); return; }
        verseIdx++;
        const q = escapeDoubleQuotes(raw);
        const kind = classifyLyricLine(raw);
        const isLast = idx === lastNonEmptyIdx;
        if (isLast) pushCode(`        System.out.println("${q}");`, verseIdx);
        else if (kind === 'conditional') {
          pushCode(`        if (sentir) {`, null);
          pushCode(`            System.out.println("${q}");`, verseIdx);
          pushCode(`        }`, null);
        } else if (kind === 'question') pushCode(`        String duda = null; // ${raw}`, verseIdx);
        else if (kind === 'loop') {
          pushCode(`        for (int i = 0; i < 1; i++) {`, null);
          pushCode(`            historia.add("${q}");`, verseIdx);
          pushCode(`        }`, null);
        } else if (kind === 'negation') pushCode(`        assert sentir : "${q}";`, verseIdx);
        else if (kind === 'short') pushCode(`        // ${raw}`, verseIdx);
        else pushCode(`        historia.add("${q}");`, verseIdx);
      });
      pushCode(`    }`, null);
      pushCode(`}`, null);
    } else if (lang === 'cpp') {
      pushCode(`// ${headerLabel}`, null);
      pushCode(`#include <iostream>`, null);
      pushCode(`#include <string>`, null);
      pushCode(`#include <vector>`, null);
      pushCode(`int main() {`, null);
      pushCode(`    std::vector<std::string> memoria;`, null);
      pushCode(`    bool sentir = true;`, null);
      rawLines.forEach((raw, idx) => {
        if (!raw) { pushCode('', null); return; }
        verseIdx++;
        const q = escapeDoubleQuotes(raw);
        const kind = classifyLyricLine(raw);
        const isLast = idx === lastNonEmptyIdx;
        if (isLast) pushCode(`    std::cout << "${q}" << std::endl;`, verseIdx);
        else if (kind === 'conditional') {
          pushCode(`    if (sentir) {`, null);
          pushCode(`        std::cout << "${q}" << std::endl;`, verseIdx);
          pushCode(`    }`, null);
        } else if (kind === 'question') pushCode(`    const char* duda = nullptr; // ${raw}`, verseIdx);
        else if (kind === 'loop') {
          pushCode(`    for (int i = 0; i < 1; ++i) {`, null);
          pushCode(`        memoria.push_back("${q}");`, verseIdx);
          pushCode(`    }`, null);
        } else if (kind === 'negation') pushCode(`    if (!sentir) return 1; // ${raw}`, verseIdx);
        else if (kind === 'short') pushCode(`    // ${raw}`, verseIdx);
        else pushCode(`    memoria.push_back("${q}");`, verseIdx);
      });
      pushCode(`    return 0;`, null);
      pushCode(`}`, null);
    } else if (lang === 'rust') {
      pushCode(`// ${headerLabel}`, null);
      pushCode(`fn ${fnSnake}(sentir: bool) -> Option<&'static str> {`, null);
      pushCode(`    let mut memoria: Vec<&'static str> = Vec::new();`, null);
      rawLines.forEach((raw, idx) => {
        if (!raw) { pushCode('', null); return; }
        verseIdx++;
        const q = escapeDoubleQuotes(raw);
        const kind = classifyLyricLine(raw);
        const isLast = idx === lastNonEmptyIdx;
        if (isLast) pushCode(`    Some("${q}")`, verseIdx);
        else if (kind === 'conditional') {
          pushCode(`    if sentir {`, null);
          pushCode(`        println!("${q}");`, verseIdx);
          pushCode(`    }`, null);
        } else if (kind === 'question') pushCode(`    let _duda: Option<&str> = None; // ${raw}`, verseIdx);
        else if (kind === 'loop') {
          pushCode(`    for _ in 0..1 {`, null);
          pushCode(`        memoria.push("${q}");`, verseIdx);
          pushCode(`    }`, null);
        } else if (kind === 'negation') pushCode(`    assert!(sentir, "${q}");`, verseIdx);
        else if (kind === 'short') pushCode(`    // ${raw}`, verseIdx);
        else pushCode(`    memoria.push("${q}");`, verseIdx);
      });
      pushCode(`}`, null);
    } else if (lang === 'go') {
      pushCode(`// ${headerLabel}`, null);
      pushCode(`package main`, null);
      pushCode(`import "fmt"`, null);
      pushCode(`func ${fnCamel}(sentir bool) string {`, null);
      pushCode(`    memoria := []string{}`, null);
      rawLines.forEach((raw, idx) => {
        if (!raw) { pushCode('', null); return; }
        verseIdx++;
        const q = escapeDoubleQuotes(raw);
        const kind = classifyLyricLine(raw);
        const isLast = idx === lastNonEmptyIdx;
        if (isLast) pushCode(`    return "${q}"`, verseIdx);
        else if (kind === 'conditional') {
          pushCode(`    if sentir {`, null);
          pushCode(`        fmt.Println("${q}")`, verseIdx);
          pushCode(`    }`, null);
        } else if (kind === 'question') pushCode(`    var _duda *string = nil // ${raw}`, verseIdx);
        else if (kind === 'loop') {
          pushCode(`    for i := 0; i < 1; i++ {`, null);
          pushCode(`        memoria = append(memoria, "${q}")`, verseIdx);
          pushCode(`    }`, null);
        } else if (kind === 'negation') pushCode(`    if !sentir { return "${q}" }`, verseIdx);
        else if (kind === 'short') pushCode(`    // ${raw}`, verseIdx);
        else pushCode(`    memoria = append(memoria, "${q}")`, verseIdx);
      });
      pushCode(`}`, null);
    } else if (lang === 'sql') {
      pushCode(`-- ${headerLabel}`, null);
      pushCode(`SELECT verso, sentimiento`, null);
      pushCode(`FROM ${fnSnake}`, null);
      let whereAdded = false;
      rawLines.forEach((raw, idx) => {
        if (!raw) return;
        verseIdx++;
        const q = escapeSingleQuotesSql(raw);
        const kind = classifyLyricLine(raw);
        const isLast = idx === lastNonEmptyIdx;
        if (!whereAdded) { pushCode(`WHERE momento = '${q}'`, verseIdx); whereAdded = true; }
        else if (isLast) pushCode(`ORDER BY id DESC LIMIT 1; -- ${raw}`, verseIdx);
        else if (kind === 'negation') pushCode(`  AND NOT olvido = '${q}'`, verseIdx);
        else if (kind === 'question') pushCode(`  AND respuesta IS NULL -- ${raw}`, verseIdx);
        else pushCode(`  AND verso_${idx + 1} = '${q}'`, verseIdx);
      });
    }

    return {
      code: out.join('\n'),
      lineToLyricIdx
    };
  }

  function convertLyricsToCode(rawText, lang, title, artist) {
    return convertLyricsToCodeDetailed(rawText, lang, title, artist).code;
  }

  CLS.slugifyIdentifier = slugifyIdentifier;
  CLS.classifyLyricLine = classifyLyricLine;
  CLS.convertLyricsToCode = convertLyricsToCode;
  CLS.convertLyricsToCodeDetailed = convertLyricsToCodeDetailed;
})();
