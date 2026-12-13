(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});

  const OPEN_BRACKETS = new Set(['(', '{', '[']);
  const CLOSE_BRACKETS = new Set([')', '}', ']']);
  const BOOL_LITERALS = new Set(['True', 'False', 'None', 'true', 'false', 'null', 'nullptr', 'nil', 'undefined', 'NULL', 'void']);

  function tokenizeHtmlLine(line) {
    const tokens = [];
    let i = 0;
    let inTag = false;
    while (i < line.length) {
      if (line.startsWith('<!--', i)) {
        const end = line.indexOf('-->', i + 4);
        const stop = end === -1 ? line.length : end + 3;
        tokens.push({ text: line.slice(i, stop), cls: 'tok-comment' });
        i = stop;
        continue;
      }
      if (line[i] === '<') {
        inTag = true;
        const isClose = line[i + 1] === '/';
        const openTok = isClose ? '</' : '<';
        tokens.push({ text: openTok, cls: 'tok-op' });
        i += openTok.length;
        let j = i;
        while (j < line.length && /[A-Za-z0-9_-]/.test(line[j])) j++;
        if (j > i) {
          tokens.push({ text: line.slice(i, j), cls: 'tok-kw' });
          i = j;
        }
        continue;
      }
      if (inTag) {
        if (line.startsWith('/>', i)) {
          tokens.push({ text: '/>', cls: 'tok-op' });
          i += 2;
          inTag = false;
          continue;
        }
        if (line[i] === '>') {
          tokens.push({ text: '>', cls: 'tok-op' });
          i++;
          inTag = false;
          continue;
        }
        if (line[i] === '"' || line[i] === "'") {
          const quote = line[i];
          let j = i + 1;
          while (j < line.length && line[j] !== quote) j++;
          if (j < line.length) j++;
          tokens.push({ text: line.slice(i, j), cls: 'tok-str' });
          i = j;
          continue;
        }
        if (/[A-Za-z_-]/.test(line[i])) {
          let j = i;
          while (j < line.length && /[A-Za-z0-9_:-]/.test(line[j])) j++;
          tokens.push({ text: line.slice(i, j), cls: 'tok-var' });
          i = j;
          continue;
        }
        tokens.push({ text: line[i], cls: line[i] === '=' ? 'tok-op' : '' });
        i++;
        continue;
      }
      let j = i;
      while (j < line.length && line[j] !== '<') j++;
      tokens.push({ text: line.slice(i, j), cls: '' });
      i = j;
    }
    return tokens;
  }

  function tokenizeLine(line, lang) {
    if (lang === 'html') return tokenizeHtmlLine(line);
    const keywords = CLS.LANG_KEYWORDS[lang] || CLS.LANG_KEYWORDS.python;
    const ctrlKeywords = CLS.CONTROL_KEYWORDS || new Set();
    const commentPrefix = lang === 'python' ? '#' : lang === 'sql' ? '--' : '//';
    const tokens = [];
    let i = 0;
    let bracketDepth = 0;

    while (i < line.length) {
      if (lang === 'cpp' && line.startsWith('#include', i)) {
        tokens.push({ text: '#include', cls: 'tok-ctrl' });
        i += 8;
        continue;
      }
      if (line.startsWith(commentPrefix, i)) {
        tokens.push({ text: line.slice(i), cls: 'tok-comment' });
        break;
      }
      if (line[i] === '"' || line[i] === "'") {
        const quote = line[i];
        let j = i + 1;
        while (j < line.length && line[j] !== quote) {
          if (line[j] === '\\' && j + 1 < line.length) j++;
          j++;
        }
        if (j < line.length) j++;
        tokens.push({ text: line.slice(i, j), cls: 'tok-str' });
        i = j;
        continue;
      }
      if (lang === 'cpp' && line[i] === '<' && line.indexOf('>', i) > i && line.slice(0, i).includes('#include')) {
        const end = line.indexOf('>', i) + 1;
        tokens.push({ text: line.slice(i, end), cls: 'tok-str' });
        i = end;
        continue;
      }
      if (/[0-9]/.test(line[i]) && (i === 0 || !/[A-Za-z0-9_áéíóúñÁÉÍÓÚÑ]/.test(line[i - 1]))) {
        let j = i;
        while (j < line.length && /[0-9.]/.test(line[j])) j++;
        tokens.push({ text: line.slice(i, j), cls: 'tok-num' });
        i = j;
        continue;
      }
      if (/[A-Za-z_áéíóúñÁÉÍÓÚÑ]/.test(line[i])) {
        let j = i;
        while (j < line.length && /[A-Za-z0-9_áéíóúñÁÉÍÓÚÑ!]/.test(line[j])) j++;
        const word = line.slice(i, j);
        const prevChar = i > 0 ? line[i - 1] : '';
        const nextChar = j < line.length ? line[j] : '';
        let cls = 'tok-var';

        if (BOOL_LITERALS.has(word)) {
          cls = 'tok-bool';
        } else if (ctrlKeywords.has(word) || (lang === 'sql' && ctrlKeywords.has(word.toUpperCase()))) {
          cls = 'tok-ctrl';
        } else if (keywords.has(word) || (lang === 'sql' && keywords.has(word.toUpperCase()))) {
          cls = 'tok-kw';
        } else if (CLS.LANG_TYPES.has(word)) {
          cls = 'tok-type';
        } else if (nextChar === '(' || word.endsWith('!')) {
          cls = 'tok-fn';
        } else if (prevChar === '.' || nextChar === ':') {
          cls = 'tok-prop';
        } else if (/^[A-Z]/.test(word) && word.length > 1) {
          cls = 'tok-type';
        }

        tokens.push({ text: word, cls });
        i = j;
        continue;
      }

      if (OPEN_BRACKETS.has(line[i])) {
        const bCls = 'tok-bracket-' + ((bracketDepth % 3) + 1);
        bracketDepth++;
        tokens.push({ text: line[i], cls: bCls });
        i++;
        continue;
      }

      if (CLOSE_BRACKETS.has(line[i])) {
        bracketDepth = Math.max(0, bracketDepth - 1);
        const bCls = 'tok-bracket-' + ((bracketDepth % 3) + 1);
        tokens.push({ text: line[i], cls: bCls });
        i++;
        continue;
      }

      tokens.push({ text: line[i], cls: 'tok-op' });
      i++;
    }
    return tokens;
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderTokensPartial(tokens, maxChars) {
    let html = '';
    let remaining = maxChars;
    for (let t = 0; t < tokens.length && remaining > 0; t++) {
      const tok = tokens[t];
      const slice = tok.text.slice(0, remaining);
      remaining -= slice.length;
      html += tok.cls ? '<span class="' + tok.cls + '">' + escapeHtml(slice) + '</span>' : escapeHtml(slice);
    }
    return html;
  }

  function parseSource() {
    const raw = CLS.dom.codeInput.value.replace(/\r\n/g, '\n');
    const lang = CLS.dom.langSelect.value;
    CLS.state.lines = raw.split('\n');
    CLS.state.tokenizedLines = CLS.state.lines.map(l => tokenizeLine(l, lang));
    CLS.state.totalChars = CLS.state.lines.reduce((acc, l) => acc + l.length, 0);
  }

  function getIndentUnit(lang) {
    if (lang === 'typescript' || lang === 'javascript' || lang === 'html' || lang === 'sql') return 2;
    return 4;
  }

  function getLeadingSpaces(line) {
    const m = String(line || '').match(/^(\s*)/);
    if (!m) return 0;
    return m[1].replace(/\t/g, '    ').length;
  }

  function isScopeHeaderLine(line, lang) {
    const t = String(line || '').trim();
    if (!t) return false;
    if (lang === 'html') {
      return /^<[a-zA-Z][\w-]*(?:\s[^>]*)?>$/.test(t) && !t.startsWith('</') && !t.endsWith('/>');
    }
    if (lang === 'python') {
      return /:\s*(#.*)?$/.test(t) && /^(def|class|if|elif|else|for|while|with|try|except|async\s+def)\b/.test(t);
    }
    if (lang === 'sql') {
      return /^(SELECT|FROM|WHERE)\b/i.test(t);
    }
    return /\{\s*(\/\/.*)?$/.test(t);
  }

  // Computes VS Code-style sticky scroll parent scope headers for the active line
  function computeStickyScopes(lines, currentLine, lang, maxScopes) {
    const cap = maxScopes || 3;
    if (!Array.isArray(lines) || currentLine < 3) return [];
    let refIndent = getLeadingSpaces(lines[currentLine]);
    if (String(lines[currentLine] || '').trim() === '') {
      for (let k = currentLine - 1; k >= 0; k--) {
        if (String(lines[k] || '').trim() !== '') {
          refIndent = getLeadingSpaces(lines[k]);
          break;
        }
      }
    }

    const scopes = [];
    let minIndent = refIndent;
    for (let i = currentLine - 1; i >= 0; i--) {
      const text = lines[i];
      if (!text || !text.trim()) continue;
      const ind = getLeadingSpaces(text);
      if (ind < minIndent && isScopeHeaderLine(text, lang)) {
        scopes.unshift({ lineIdx: i, indent: ind, text });
        minIndent = ind;
        if (minIndent === 0) break;
      }
    }
    return scopes.slice(-cap);
  }

  CLS.tokenizeLine = tokenizeLine;
  CLS.getIndentUnit = getIndentUnit;
  CLS.getLeadingSpaces = getLeadingSpaces;
  CLS.computeStickyScopes = computeStickyScopes;
  CLS.escapeHtml = escapeHtml;
  CLS.renderTokensPartial = renderTokensPartial;
  CLS.parseSource = parseSource;
})();
