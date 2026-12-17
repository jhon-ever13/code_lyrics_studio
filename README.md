# Code Lyrics Studio Pro

**Code Lyrics Studio Pro** es un estudio web modular (HTML + CSS + JavaScript + servidor Node.js sin dependencias) diseñado para crear videos musicales virales en formato **9:16**, **1:1** y **16:9** (**TikTok, Instagram Reels, YouTube Shorts, Feed y YouTube Horizontal**) donde la letra de cualquier canción se anima como código fuente real, con estética de **Visual Studio Code**, cámara 3D con física de resorte, onda de audio interactiva, biblioteca multiproyecto, tarjeta de gancho intro (2s), exportación automática hasta **Full HD @ 60 FPS** y captura de portadas HD en **PNG**.

---

## Características Principales

### 1. Sintaxis Real en 9 Lenguajes + Estética Visual Studio Code
- **Conversor semántico real (`js/converter.js`):** Transforma cualquier letra en código válido e idiomático para **9 lenguajes**:
  - `Python 3.12 (.py)`, `TypeScript (.ts)`, `JavaScript (.js)`, `HTML5 (.html)`, `Java 21 (.java)`, `C++20 (.cpp)`, `Rust (.rs)`, `Go 1.23 (.go)` y `PostgreSQL / SQL (.sql)`.
- **Resaltado fiel a VS Code (`js/tokenizer.js`):** Diferencia palabras de control (`tok-ctrl`), declaraciones (`tok-kw`), tipos (`tok-type`), funciones (`tok-fn`), variables (`tok-var`), propiedades (`tok-prop`), cadenas (`tok-str`), números (`tok-num`), booleanos (`tok-bool`), comentarios en cursiva (`tok-comment`) y **paréntesis/llaves arcoíris en 3 niveles**.
- **6 paletas de sintaxis en vivo:** *VS Code Dark+* (por defecto), *One Dark Pro*, *Tokyo Night*, *Catppuccin Mocha*, *Dracula Pro* y *Monokai Velvet*.
- **Sticky Scroll + Guías de indentación:** Fija automáticamente hasta 3 bloques padres activos en la parte superior del editor y dibuja guías verticales de indentación en todos los lenguajes (vista previa y exportación).

### 2. Seis Modos de Ventana Virales y 3 Estilos de Cursor
- **🪟 macOS (`window`):** Ventana clásica de cristal esmerilado con semáforo, pestaña de archivo y reproductor inferior con carátula real girando en vinilo.
- **🎬 Flotante (`frameless`):** Código flotante sin bordes con desvanecimiento suave superior/inferior.
- **💘 Amor (`love`):** Cristal aterciopelado rosa-vino, corazones latiendo (`♥ ♡ ♥`), cinta con onda ECG cardíaca animada, atmósfera automática de corazones luminosos flotantes y chispas de corazones al teclear.
- **🏝️ Dynamic (`dynamic-island`):** Tarjeta de cristal tipo iOS con cápsula *Dynamic Island* superior, punto neón pulsante y mini ecualizador animado.
- **💾 Retro 98 (`retro98`):** Estética nostálgica Y2K / Windows 98 con marco biselado, barra degradada azul y consola CRT con *scanlines*.
- **🔮 Cyber HUD (`cyber-hud`):** Terminal futurista con retículas neón en las esquinas y cuadrícula táctica.
- **Estilos de cursor:** *Barra neón (`|`)*, *Bloque neón (`█`)* y **🏎️ Mario Kart (Turbo)** con llama animada y chispas de colores.

### 3. Cámara 3D con Física de Resorte y 6 Controles Rápidos
- **Motor 3D amortiguado (`js/camera.js`):** Física de resorte independiente de FPS en 7 ejes (`tx`, `ty`, `tz`, `scale`, `rotX`, `rotY`, `rotZ`), balanceo tipo *gimbal*, micro-impulsos al cambiar de verso, *parallax* interactivo con el puntero y reflejo especular de estudio sobre el cristal.
- **6 botones de acción inmediata bajo el escenario:**
  - `📍 Mitad`: Mantiene la línea activa centrada verticalmente.
  - `🎯 Seguir`: Seguimiento 3D cinematográfico sobre el cursor.
  - `✨ Enfoque`: Atenúa limpiamente las líneas inactivas sin perder nitidez.
  - `💥 Beat`: Ondas de choque expansivas, aberración cromática RGB y golpe de cámara al ritmo de los graves.
  - `🌈 Prisma`: Borde holográfico multicolor RGB animado alrededor de la ventana.
  - `🎤 Karaoke`: Subtítulo flotante cinético superior con la letra limpia iluminándose palabra por palabra.

### 4. Fondos Dinámicos en Vivo, Partículas 3D y Google AI Studio (Veo)
- **4 fondos dinámicos generativos a 60 FPS (`js/fx.js`):** **🌌 Aurora Dinámica**, **🌆 Synthwave 3D Grid**, **🪐 Nebulosa Reactor** y **🎵 Onda Espectro Live** (reactivos al espectro real del audio).
- **Setups LED y media personalizada:** 4 fondos embebidos de setups nocturnos, degradados CSS, carga de fotos/videos locales con desenfoque (`0–10 px`) y bucle **🎵 Pulso al Ritmo (Bass)**.
- **6 estilos de partículas cinematográficas flotantes:** *✨ Bokeh + Estrellas*, *💘 Corazones + Destellos*, *🔥 Brasas + Chispas*, *🌧️ Lluvia Neón*, *❄️ Nieve Estelar* y *💚 Glifos de Código*.
- **Google AI Studio (Veo):** Genera fondos en bucle o anima tus fotos directamente en 9:16 desde la app (`js/ai-bg.js`).

### 5. Importación de YouTube, Selector de Minuto `mm:ss`, Auto-Coro y Detección de 6 Géneros + BPM
- **Servidor local integrado ([server.js](server.js)):** Provee `/api/yt-info` y `/api/yt-audio` (con soporte HTTP `Range` para búsqueda instantánea) usando `yt-dlp` o APIs de respaldo, con *fallback* automático al iframe sincronizado de YouTube (`enablejsapi=1`).
- **Selector de minuto / fragmento (`mm:ss`) + Auto-Coro:** Elige el fragmento exacto (`Desde` → `Hasta` en formato `mm:ss`), fija el inicio al vuelo con **📍 Desde ahora**, salta automáticamente al clímax/coro con **🔥 Ir al coro** (combinando repetición de versos y pico de energía del audio), aplica duraciones rápidas (`+30s`, `+45s`, `+60s`, `Completo`) o arrastra los tiradores de inicio/fin sobre la onda interactiva.
- **Auto-detector musical de 6 géneros y BPM (`js/waveform.js` + `js/sync.js`):** Analiza el audio PCM en el navegador (BPM, energía, fuerza de pulso y densidad de ataques), metadatos de la pista y cadencia de los versos para adaptarse automáticamente a **6 perfiles musicales**:
  - **🌹 Balada / Acústica / Romántica**, **🎺 Cumbia / Salsa / Huayno / Bachata**, **🎵 Pop / Rock / Indie**, **🔥 Reggaetón / Urbano / Dembow**, **🎧 Electrónica / EDM / House** y **⚡ Rap / Trap / Hip-Hop**.
- **Sincronización anclada a la voz (`js/sync.js`):**
  - Emparejamiento inteligente en **LRCLIB** por proximidad de duración, soporte para `[offset:±ms]` y protección ante solos instrumentales largos.
  - **Anclaje vocal:** Escribe prefijos de código (`memoria.append("`, `if sentir:`) justo antes del instante cantado para que la primera palabra caiga exacta con la voz, con curvas de escritura propias de cada género.
  - **Ajuste fino en vivo:** Barra de **Offset global** (`-5s` a `+5s` con botones `±0.1s` / `±0.5s`), botón `▶` por verso para saltar directo a ese segundo, micro-ajustes `±0.2s` y *Tap-to-Sync*.

### 6. Exportación Multi-Formato 1080p60 (MP4 / WebM), Intro de Gancho y Portada PNG HD
- **Multi-Formato nativo (`9:16`, `1:1`, `16:9`):** Cambia al instante entre **9:16 TikTok/Reels**, **1:1 Instagram Cuadrado** y **16:9 YouTube Horizontal** tanto en el escenario en vivo como en la exportación Full HD / HD / Rápida.
- **Tipografías de Código y Tamaño en Vivo:** Elige entre **JetBrains Mono**, **Fira Code**, **Space Mono** e **IBM Plex Mono**, y ajusta el tamaño del código (`10–16 px`) en tiempo real.
- **Tarjeta Intro de Gancho (2s):** Presenta el título, artista, lenguaje y vinilo/carátula girando con cristal esmerilado durante los primeros 2 segundos de reproducción (en vista previa y renderizado directo en Canvas).
- **Captura de Portada HD en PNG (`📸 PNG`):** Descarga en 1 clic una miniatura/portada Full HD del fotograma actual en el formato activo.
- **8 Packs de Estilos Virales en 1 Clic:** Incluye los nuevos presets **💘 Amor Viral**, **🌌 Aurora Lo-Fi** y **💾 Retro 98** junto a *Madrugada*, *LED Rojo*, *Cyber Neón*, *Matrix Dev* y *Minimal*.
- Renderiza en Canvas 2D hasta **60 FPS (14 Mbps)** con desvanecimiento vertical suave (*edge fade*), chispas al teclear, carátula girando en vinilo, grano cinematográfico sutil, reflejo de cristal y audio mezclado mediante `Web Audio API` + `MediaRecorder`.

### 7. Biblioteca Multiproyecto, Subtítulos (.LRC / .SRT / .JSON) y Onda de Audio Interactiva
- **Biblioteca Multiproyecto (`js/projects.js`):** Guarda, carga, duplica y elimina múltiples proyectos completos en `localStorage` con toda la letra, tiempos, tema, tipografía, formato y efectos.
- **Importar / Exportar `.LRC`, `.SRT` y `.JSON`:** Importa archivos `.lrc` directamente a la línea de tiempo, exporta subtítulos sincronizados en **`.lrc`** o **`.srt`** para editores externos, y respalda o comparte proyectos enteros en **`.json`**.
- **Onda de Audio Interactiva (`js/waveform.js`):** Visualiza la forma de onda del audio en el editor de sincronización con región activa resaltada, marcadores de versos y *scrubbing* directo con clic o arrastre sobre el cabezal.

---

## Instalación y Ejecución Local

Requiere **Node.js 18+** (no requiere `npm install`, cero dependencias externas):

```bash
npm run dev
```

Abre en tu navegador: **http://localhost:8080**

*(Opcional: si tienes [`yt-dlp`](https://github.com/yt-dlp/yt-dlp) instalado en tu `PATH`, el servidor local extraerá el audio directo de YouTube para mezclarlo en el video exportado).*

---

## Estructura del Proyecto

```text
code_lyrics_studio/
├── server.js          # Servidor HTTP estático + proxy /api/yt-info y /api/yt-audio (Range)
├── package.json       # Scripts npm run dev / npm start
├── index.html         # Interfaz principal y escenario 9:16
├── css/
│   └── styles.css     # Temas VS Code, 6 modos de ventana, Prisma RGB, Karaoke y animaciones
├── js/
│   ├── assets.js      # Imágenes base64 embebidas de setups LED
│   ├── config.js      # Paletas de sintaxis, 9 lenguajes, calidades de exportación y presets
│   ├── state.js       # Registro del DOM, estado reactivo y persistencia en localStorage
│   ├── converter.js   # Conversor semántico a 9 lenguajes con sintaxis real
│   ├── tokenizer.js   # Tokenizador léxico, HTML5, Sticky Scroll y guías de indentación
│   ├── sync.js        # Parser LRC ([offset]), perfiles de ritmo, intro suave y anclaje vocal
│   ├── api.js         # YouTube import, iTunes Blob, LRCLIB con scoring por duración y carátulas
│   ├── ai-bg.js       # Integración con Google AI Studio (Veo) para fondos en bucle 9:16
│   ├── fx.js          # Web Audio Analyser, 4 fondos dinámicos, 6 estilos de partículas y ondas Beat
│   ├── exporter.js    # Motor de exportación Canvas 1080p60 multi-formato + captura PNG HD
│   ├── camera.js      # Cámara 3D con física de resorte, Intro Hook Card, Karaoke y reloj de audio
│   ├── projects.js    # Biblioteca multiproyecto (localStorage) e importar/exportar .JSON / .LRC / .SRT
│   ├── waveform.js    # Decodificador de onda de audio interactiva y scrubbing en Canvas
│   └── app.js         # Controlador de eventos, formatos, tipografía, packs virales y editor de versos
└── README.md          # Documentación del proyecto
```

---

## Atajos de Teclado

| Tecla | Acción |
| :--- | :--- |
| `Espacio` | Reproducir / Pausar la animación (con cuenta regresiva 3-2-1 en *Pantalla Limpia*). |
| `Enter` | Lanzar el siguiente verso manualmente en modo **Avanzar cada línea al ritmo**. |
| `Esc` | Salir del modo **Pantalla Limpia**. |
