(function () {
  'use strict';

  const CLS = (window.CLS = window.CLS || {});

  CLS.STORAGE_KEY = 'code_lyrics_studio_v5';

  CLS.TOKEN_COLORS = {
    'tok-comment': '#6a9955',
    'tok-kw': '#569cd6',
    'tok-ctrl': '#c586c0',
    'tok-fn': '#dcdcaa',
    'tok-str': '#ce9178',
    'tok-var': '#9cdcfe',
    'tok-prop': '#9cdcfe',
    'tok-type': '#4ec9b0',
    'tok-num': '#b5cea8',
    'tok-bool': '#569cd6',
    'tok-op': '#d4d4d4',
    'tok-bracket-1': '#ffd700',
    'tok-bracket-2': '#da70d6',
    'tok-bracket-3': '#179fff',
    '': '#d4d4d4'
  };

  CLS.SYNTAX_THEMES = {
    vscode: {
      label: 'VS Code Dark+',
      'tok-comment': '#6a9955',
      'tok-kw': '#569cd6',
      'tok-ctrl': '#c586c0',
      'tok-fn': '#dcdcaa',
      'tok-str': '#ce9178',
      'tok-var': '#9cdcfe',
      'tok-prop': '#9cdcfe',
      'tok-type': '#4ec9b0',
      'tok-num': '#b5cea8',
      'tok-bool': '#569cd6',
      'tok-op': '#d4d4d4',
      'tok-bracket-1': '#ffd700',
      'tok-bracket-2': '#da70d6',
      'tok-bracket-3': '#179fff',
      '': '#d4d4d4'
    },
    onedark: {
      label: 'One Dark Pro',
      'tok-comment': '#7f848e',
      'tok-kw': '#c678dd',
      'tok-ctrl': '#c678dd',
      'tok-fn': '#61afef',
      'tok-str': '#98c379',
      'tok-var': '#e06c75',
      'tok-prop': '#d19a66',
      'tok-type': '#e5c07b',
      'tok-num': '#d19a66',
      'tok-bool': '#d19a66',
      'tok-op': '#abb2bf',
      'tok-bracket-1': '#e5c07b',
      'tok-bracket-2': '#c678dd',
      'tok-bracket-3': '#56b6c2',
      '': '#abb2bf'
    },
    tokyo: {
      label: 'Tokyo Night',
      'tok-comment': '#7d93b8',
      'tok-kw': '#7aa2f7',
      'tok-ctrl': '#bb9af7',
      'tok-fn': '#7dcfff',
      'tok-str': '#9ece6a',
      'tok-var': '#c0caf5',
      'tok-prop': '#73daca',
      'tok-type': '#2ac3de',
      'tok-num': '#ff9e64',
      'tok-bool': '#ff9e64',
      'tok-op': '#89ddff',
      'tok-bracket-1': '#e0af68',
      'tok-bracket-2': '#bb9af7',
      'tok-bracket-3': '#7dcfff',
      '': '#c0caf5'
    },
    catppuccin: {
      label: 'Catppuccin Mocha',
      'tok-comment': '#7f849c',
      'tok-kw': '#89b4fa',
      'tok-ctrl': '#cba6f7',
      'tok-fn': '#89dceb',
      'tok-str': '#a6e3a1',
      'tok-var': '#f2cdcd',
      'tok-prop': '#f5c2e7',
      'tok-type': '#f9e2af',
      'tok-num': '#fab387',
      'tok-bool': '#fab387',
      'tok-op': '#cdd6f4',
      'tok-bracket-1': '#f9e2af',
      'tok-bracket-2': '#cba6f7',
      'tok-bracket-3': '#89b4fa',
      '': '#cdd6f4'
    },
    dracula: {
      label: 'Dracula Pro',
      'tok-comment': '#6272a4',
      'tok-kw': '#8be9fd',
      'tok-ctrl': '#ff79c6',
      'tok-fn': '#50fa7b',
      'tok-str': '#f1fa8c',
      'tok-var': '#f8f8f2',
      'tok-prop': '#8be9fd',
      'tok-type': '#bd93f9',
      'tok-num': '#ffb86c',
      'tok-bool': '#bd93f9',
      'tok-op': '#ff79c6',
      'tok-bracket-1': '#f1fa8c',
      'tok-bracket-2': '#ff79c6',
      'tok-bracket-3': '#8be9fd',
      '': '#f8f8f2'
    },
    monokai: {
      label: 'Monokai Velvet',
      'tok-comment': '#8b8378',
      'tok-kw': '#66d9ef',
      'tok-ctrl': '#f92672',
      'tok-fn': '#a6e22e',
      'tok-str': '#e6db74',
      'tok-var': '#f8f8f2',
      'tok-prop': '#66d9ef',
      'tok-type': '#fd971f',
      'tok-num': '#ae81ff',
      'tok-bool': '#ae81ff',
      'tok-op': '#f92672',
      'tok-bracket-1': '#e6db74',
      'tok-bracket-2': '#f92672',
      'tok-bracket-3': '#66d9ef',
      '': '#f8f8f2'
    }
  };

  CLS.CONTROL_KEYWORDS = new Set([
    'if', 'elif', 'else', 'while', 'for', 'in', 'return', 'await', 'assert', 'assert!',
    'break', 'continue', 'try', 'except', 'catch', 'throw', 'match', 'yield', 'pass',
    'WHERE', 'AND', 'OR', 'NOT', 'ORDER', 'BY', 'LIMIT', 'range'
  ]);

  CLS.EXPORT_QUALITIES = {
    fhd60: { width: 1080, height: 1920, fps: 60, bitrate: 14000000, label: '1080p Full HD • 60 FPS' },
    hd30: { width: 720, height: 1280, fps: 30, bitrate: 5500000, label: '720p HD • 30 FPS' },
    fast30: { width: 540, height: 960, fps: 30, bitrate: 3500000, label: '540p Rápido • 30 FPS' }
  };

  CLS.ASPECT_RATIOS = {
    '9:16': { label: '9:16 TikTok / Reels', baseW: 540, baseH: 960, fhdW: 1080, fhdH: 1920, hdW: 720, hdH: 1280, fastW: 540, fastH: 960 },
    '1:1': { label: '1:1 Instagram Cuadrado', baseW: 720, baseH: 720, fhdW: 1080, fhdH: 1080, hdW: 720, hdH: 720, fastW: 540, fastH: 540 },
    '16:9': { label: '16:9 YouTube Horizontal', baseW: 960, baseH: 540, fhdW: 1920, fhdH: 1080, hdW: 1280, hdH: 720, fastW: 960, fastH: 540 }
  };

  CLS.CODE_FONTS = {
    jetbrains: { label: 'JetBrains Mono', css: "'JetBrains Mono', monospace", canvas: '"JetBrains Mono", monospace' },
    fira: { label: 'Fira Code', css: "'Fira Code', monospace", canvas: '"Fira Code", monospace' },
    space: { label: 'Space Mono', css: "'Space Mono', monospace", canvas: '"Space Mono", monospace' },
    ibm: { label: 'IBM Plex Mono', css: "'IBM Plex Mono', monospace", canvas: '"IBM Plex Mono", monospace' }
  };

  CLS.PRESETS = {
    primera: {
      displayMode: 'window',
      filename: 'primera_cita.py',
      title: 'Primera Cita',
      artist: 'Carin León',
      lang: 'python',
      cursor: 'bar',
      accent: 'red',
      bg: 'setup-red',
      cameraStyle: 'cinematico',
      code: `# Carin León · Primera Cita
def primera_cita(tu, yo):
    while el_tiempo.is_passing:
        analyze(la_ruptura)
    lobo = version_of("el lobo")
    assert lobo != caperucita

    for _ in range(tanto):
        amarnos()
    nosotros = ["extraño"] * 2

    quien = tu.mano.get("hoy")  # None
    tu.knows(yo.ahorita)  # False

    if meet("pa la otra"):
        return "te invito a salir"`
    },
    billie: {
      displayMode: 'frameless',
      filename: 'idontwannabeyou.ts',
      title: 'idontwannabeyouanymore',
      artist: 'Billie Eilish',
      lang: 'typescript',
      cursor: 'block',
      accent: 'red',
      bg: 'setup-bedroom',
      cameraStyle: 'dramatico',
      code: `if ("I love you" as Promise<void>) {
  wouldYou.break(it);
}

if (you.areHonest) {
  tell(mirror, whatYouKnow);
}

// she's heard before

I.dontWannaBe(you, { anymore: true });`
    },
    amor_lofi: {
      displayMode: 'love',
      filename: 'amor_lofi.py',
      title: 'Amor a Medianoche',
      artist: 'Lo-Fi Beats',
      lang: 'python',
      cursor: 'bar',
      accent: 'red',
      bg: 'dyn-aurora',
      cameraStyle: 'suave',
      code: `# Lo-Fi Beats · Amor a Medianoche
def latido(tu, yo):
    while lluvia.is_falling:
        escuchar("tu voz en loop")
    recuerdo = Heart("primera vez")

    if noche.esta_calma and tu.estas_aqui:
        return "quédate un rato más"

    for estrella in cielo:
        pedir_deseo(tu.nombre)

    # siempre vuelvo a ti
    return promise("hasta el amanecer")`
    },
    synthwave_code: {
      displayMode: 'cyber-hud',
      filename: 'synthwave_84.ts',
      title: 'Neon Horizon 1984',
      artist: 'Synthwave Drive',
      lang: 'typescript',
      cursor: 'block',
      accent: 'purple',
      bg: 'dyn-synthwave',
      cameraStyle: 'dramatico',
      code: `// Synthwave Drive · Neon Horizon 1984
async function midnightDrive(speed: number): Promise<void> {
  const horizon = "luces de neón en el asfalto";
  while (night.isEndless) {
    await cruise(horizon, { synth: true, speed });
  }

  if (heart.frequency > 120) {
    console.log("no mires atrás, acelera");
  }

  // echo in the neon grid
  return forever("1984");
}`
    }
  };

  CLS.ACCENTS = {
    red: { hex: '#ff1e38', glow: 'rgba(255, 30, 56, 0.82)', soft: 'rgba(255, 30, 56, 0.22)' },
    cyan: { hex: '#00e5ff', glow: 'rgba(0, 229, 255, 0.78)', soft: 'rgba(0, 229, 255, 0.22)' },
    purple: { hex: '#c084fc', glow: 'rgba(192, 132, 252, 0.8)', soft: 'rgba(192, 132, 252, 0.22)' },
    green: { hex: '#22c55e', glow: 'rgba(34, 197, 94, 0.78)', soft: 'rgba(34, 197, 94, 0.22)' }
  };

  CLS.LANG_EXT = {
    python: '.py',
    typescript: '.ts',
    javascript: '.js',
    html: '.html',
    java: '.java',
    cpp: '.cpp',
    rust: '.rs',
    go: '.go',
    sql: '.sql'
  };

  CLS.LANG_META = {
    python: { badge: 'PY', label: 'Python 3.12 • UTF-8' },
    typescript: { badge: 'TS', label: 'TypeScript • UTF-8' },
    javascript: { badge: 'JS', label: 'JavaScript ES2024 • UTF-8' },
    html: { badge: 'HTML', label: 'HTML5 • UTF-8' },
    java: { badge: 'JAVA', label: 'Java 21 • UTF-8' },
    cpp: { badge: 'C++', label: 'C++20 • UTF-8' },
    rust: { badge: 'RS', label: 'Rust • UTF-8' },
    go: { badge: 'GO', label: 'Go 1.23 • UTF-8' },
    sql: { badge: 'SQL', label: 'PostgreSQL • UTF-8' }
  };

  CLS.LANG_KEYWORDS = {
    python: new Set(['def', 'while', 'assert', 'for', 'in', 'if', 'elif', 'else', 'return', 'import', 'from', 'as', 'class', 'try', 'except', 'break', 'continue', 'pass', 'and', 'or', 'not', 'is', 'lambda', 'with', 'yield', 'async', 'await', 'range']),
    typescript: new Set(['if', 'else', 'for', 'while', 'return', 'const', 'let', 'var', 'function', 'as', 'async', 'await', 'try', 'catch', 'throw', 'break', 'continue', 'new', 'class', 'interface', 'type', 'export', 'import', 'from', 'true', 'false', 'null', 'void', 'boolean', 'string']),
    javascript: new Set(['if', 'else', 'for', 'while', 'return', 'const', 'let', 'var', 'function', 'async', 'await', 'try', 'catch', 'throw', 'break', 'continue', 'new', 'class', 'export', 'import', 'from', 'true', 'false', 'null', 'undefined']),
    html: new Set(['html', 'head', 'body', 'main', 'section', 'article', 'div', 'span', 'p', 'h1', 'h2', 'button', 'header', 'footer', 'audio', 'script', 'meta', 'title']),
    java: new Set(['import', 'public', 'private', 'protected', 'class', 'static', 'void', 'if', 'else', 'while', 'for', 'return', 'new', 'final', 'boolean', 'int', 'var', 'try', 'catch', 'throw', 'true', 'false', 'null', 'assert']),
    cpp: new Set(['#include', 'using', 'namespace', 'int', 'void', 'bool', 'auto', 'const', 'if', 'else', 'while', 'for', 'return', 'true', 'false', 'nullptr', 'std', 'struct', 'class', 'break', 'continue']),
    rust: new Set(['fn', 'let', 'mut', 'if', 'else', 'while', 'for', 'in', 'loop', 'return', 'match', 'pub', 'struct', 'impl', 'use', 'true', 'false', 'Some', 'None', 'Ok', 'Err', 'assert!']),
    go: new Set(['package', 'import', 'func', 'var', 'const', 'if', 'else', 'for', 'range', 'return', 'struct', 'interface', 'true', 'false', 'nil', 'bool', 'string', 'int']),
    sql: new Set(['SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'AND', 'OR', 'NOT', 'AS', 'ORDER', 'BY', 'DESC', 'ASC', 'LIMIT', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'NULL', 'IS', 'TRUE', 'FALSE', 'CREATE', 'TABLE'])
  };

  CLS.LANG_TYPES = new Set([
    'String', 'List', 'ArrayList', 'Error', 'Promise', 'Heart', 'Memory', 'Vec', 'Option', 'Result',
    'string', 'vector', 'cout', 'endl', 'System', 'out', 'fmt', 'console',
    'bool', 'str', 'list', 'boolean', 'int', 'main'
  ]);
})();
