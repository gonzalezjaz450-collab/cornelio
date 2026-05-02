# CINEMAX — Cinema, curated.

Página web de una sola página, estilo Netflix pero con identidad propia: estética cinematográfica oscura, paleta carmesí + azul medianoche, tipografía editorial.

## 📁 Estructura

```
proyecto/
├── index.html
├── styles.css
├── script.js
├── imagenes/
│   ├── imagen1.jpg
│   ├── imagen2.jpg
│   └── ...   (sin límite — se detectan automáticamente)
└── videos/
    ├── video1.mp4
    ├── video2.mp4
    └── ...   (sin límite — se detectan automáticamente)
```

## 🎬 Cómo funciona

1. Coloca tus imágenes en `imagenes/` con nombres `imagen1.ext`, `imagen2.ext`, etc.
2. Coloca tus videos en `videos/` con nombres `video1.ext`, `video2.ext`, etc.
3. **Sirve el sitio con un servidor HTTP** (no abras `file://` directamente):
   ```bash
   # Opción 1: Python
   python3 -m http.server 8000

   # Opción 2: Node
   npx serve .

   # Opción 3: VS Code → Live Server
   ```
4. Abre `http://localhost:8000`

## 🔧 Configuración

Abre `script.js` y edita el bloque `CONFIG` al inicio:

```js
const CONFIG = {
  FACEBOOK_URL: 'https://www.facebook.com/TU_PAGINA', // ← cambia esto
  // ...
};
```

## ✨ Características

- **Detección automática** de cuántas imágenes y videos hay (1 a 60). Soporta `.jpg .jpeg .png .webp .avif` y `.mp4 .webm .mov`.
- **Hero cinematográfico** con video de fondo difuminado, glow de color y entrada animada por líneas.
- **Cartelera de 4 filas** con navegación lateral, cards 2:3, hover 3D, lazy-load.
- **Cinta de videos** con preview automático de 5 segundos al pasar el cursor.
- **Lightbox de imágenes** con navegación (← →), swipe en móvil, ESC para cerrar, link a Facebook.
- **Reproductor fullscreen** custom con barra de progreso, atajos de teclado (espacio, M, F, ← →), HUD que se oculta al estar inactivo.
- **Cursor custom** con blend-mode difference (solo desktop).
- **Grain de película** sutil, glow ambiental, marquee tipográfico, indicador de progreso de scroll.
- **Responsive real** desde 320px hasta 4K, con `clamp()` y breakpoints específicos.
- **Accesibilidad**: soporta `prefers-reduced-motion`, roles ARIA, navegación por teclado.

## 🎨 Paleta

- Negro azulado profundo (`#050507` → `#1c1c26`)
- Carmesí cinematográfico (`#b31231` / `#e31b3d`)
- Azul medianoche eléctrico (`#2046cc` / `#4d7bff`)
- Acento dorado mínimo (`#c9a35c`)

## ⌨️ Atajos del reproductor

- `Espacio` — Play/Pause
- `M` — Silenciar
- `F` — Pantalla completa
- `← →` — Retroceder/Adelantar 5s
- `Esc` — Cerrar
