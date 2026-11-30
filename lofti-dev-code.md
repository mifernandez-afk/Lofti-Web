# Lofti — Código fuente de desarrollo

> Plataforma chilena de arriendo digital. Sitio HTML estático multi-página, sin framework ni build system.
> **Producción (lofti.cl)** sirve `public/index.html` (coming soon) vía Vercel.
> **Desarrollo** son los archivos en raíz — este documento los contiene.

## Restricciones clave
- NO modificar `public/index.html` (coming soon en producción)
- NO modificar `index_single_page_backup.html` (respaldo)
- NO inventar propiedades, precios, testimonios, estadísticas ni funcionalidades
- Fondos blancos obligatorios
- Solo fonts: Newsreader + Geist + Geist Mono
- Solo colores token: burgundy (#6B1518), oliva (#AEA432), celeste (#CEDAFF), crema (#F6F1EA), tinta (#1F1B19)
- Assets canon: SOLO ilustraciones de `img/lofti-editorial/`
- Preservar selectores `.aj-*`, `.v15-*`, tabs, filtros Lista/Mapa, calculadora, `js/site-nav.js`
- NO usar `type="module"` en scripts (usar IIFE)
- Integración Venti: usar NOT_CONFIGURED adapters (nunca simular integración real)
- Documentos legales son modelos referenciales, NO asesoría legal

## Estructura del proyecto
```
├── index.html              (home — 264 líneas)
├── como-funciona.html      (cómo funciona — 175 líneas)
├── companeros.html          (compatibilidad/buscar juntos — 405 líneas)
├── demo.html                (demostración — 445 líneas)
├── precios.html             (precios — 149 líneas)
├── preguntas.html           (FAQ — 254 líneas)
├── respaldo.html            (respaldo/garantía — 143 líneas)
├── vivienda.html            (explorador propiedades — 182 líneas)
├── styles.css               (estilos principales — 1393 líneas)
├── css/leaflet.css          (Leaflet lib CSS — carga dinámica, no incluido aquí)
├── js/                      (scripts compartidos)
│   ├── site-nav.js          (navegación — 109 líneas)
│   ├── analytics.js         (tracking + XSS escape — 13 líneas)
│   ├── hero-gradient.js     (WebGL hero — 74 líneas)
│   ├── faq-animation.js     (FAQ transitions — 21 líneas)
│   ├── role-selector.js     (radio group — 16 líneas)
│   ├── calculator-inline.js (calculadora CLP — 26 líneas)
│   ├── auth-registration.js (auth form — 92 líneas)
│   ├── modal-trap.js        (focus trap — 31 líneas)
│   ├── kyc-modal.js         (KYC verificación — 48 líneas)
│   ├── payment-sim.js       (pago simulado — 19 líneas)
│   ├── property-detail.js   (detalle propiedad — 27 líneas)
│   ├── property-explorer.js (explorador+mapa — 492 líneas)
│   ├── path-cards.js        (cards situaciones — 19 líneas)
│   ├── process-flow.js      (flujo 5 pasos — 124 líneas)
│   ├── pricing.js           (cálculos pricing — 31 líneas)
│   ├── pricing-ui.js        (UI precios — 57 líneas)
│   ├── pricing.test.js      (tests — 88 líneas)
│   ├── arrendar-juntos.js   (compatibilidad — 468 líneas)
│   └── demo-state.js        (estado demo — 122 líneas)
├── server/
│   ├── index.js             (Express app — 67 líneas)
│   ├── lib/prisma.js        (singleton Prisma — 5 líneas)
│   ├── middleware/auth.js    (auth middleware — 16 líneas)
│   └── routes/
│       ├── auth.js          (registro/login — 121 líneas)
│       └── properties.js    (CRUD propiedades — 172 líneas)
├── package.json             (scripts raíz)
├── vercel.json              (deploy config)
└── public/index.html        (coming soon — NO TOCAR)
```

---


## `vercel.json`
```json
{
  "outputDirectory": "public",
  "cleanUrls": true,
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Robots-Tag", "value": "noindex, nofollow" }
      ]
    }
  ]
}
```

## `package.json`
```json
{
  "name": "lofti",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "test": "node --test js/pricing.test.js",
    "dev": "cd server && node --watch index.js",
    "preview": "npx serve . -p 8080"
  }
}
```

## `index.html`
```html
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" type="image/png" href="img/img_0.png">
<title>Lofti Hogar</title>
<meta name="description" content="Encuentra tu próximo hogar y haz que el arriendo funcione.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap"></noscript>
<link rel="stylesheet" href="styles.css">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://tile.openstreetmap.de; connect-src 'self' http://localhost:3000; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'">
</head>
<body>
<a href="#main" class="skip-link">Ir al contenido</a>

<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <symbol id="i-key" viewBox="0 0 256 256"><path d="M216.57,39.43A80,80,0,0,0,83.91,120.78L28.69,176A15.86,15.86,0,0,0,24,187.31V216a16,16,0,0,0,16,16H72a8,8,0,0,0,8-8V208H96a8,8,0,0,0,8-8V184h16a8,8,0,0,0,5.66-2.34l9.56-9.57A79.73,79.73,0,0,0,160,176h.1A80,80,0,0,0,216.57,39.43ZM224,98.1c-1.09,34.09-29.75,61.86-63.89,61.9H160a63.7,63.7,0,0,1-23.65-4.51,8,8,0,0,0-8.84,1.68L116.69,168H96a8,8,0,0,0-8,8v16H72a8,8,0,0,0-8,8v16H40V187.31l58.83-58.82a8,8,0,0,0,1.68-8.84A63.72,63.72,0,0,1,96,95.92c0-34.14,27.81-62.8,61.9-63.89A64,64,0,0,1,224,98.1ZM192,76a12,12,0,1,1-12-12A12,12,0,0,1,192,76Z"/></symbol>
    <symbol id="i-house" viewBox="0 0 256 256"><path d="M219.31,108.68l-80-80a16,16,0,0,0-22.62,0l-80,80A15.87,15.87,0,0,0,32,120v96a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V160h32v56a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V120A15.87,15.87,0,0,0,219.31,108.68ZM208,208H160V152a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8v56H48V120l80-80,80,80Z"/></symbol>
    <symbol id="i-window" viewBox="0 0 256 256"><path d="M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,160H40V56H216V200ZM80,84A12,12,0,1,1,68,72,12,12,0,0,1,80,84Zm40,0a12,12,0,1,1-12-12A12,12,0,0,1,120,84Z"/></symbol>
    <symbol id="i-bed" viewBox="0 0 256 256"><path d="M216,72H32V48a8,8,0,0,0-16,0V208a8,8,0,0,0,16,0V176H240v32a8,8,0,0,0,16,0V112A40,40,0,0,0,216,72ZM32,88h72v72H32Zm88,72V88h96a24,24,0,0,1,24,24v48Z"/></symbol>
    <symbol id="i-sofa" viewBox="0 0 256 256"><path d="M240,106.17V72a16,16,0,0,0-16-16H32A16,16,0,0,0,16,72v34.17A16,16,0,0,0,8,120v48a16,16,0,0,0,16,16h8v16a8,8,0,0,0,16,0V184H208v16a8,8,0,0,0,16,0V184h8a16,16,0,0,0,16-16V120A16,16,0,0,0,240,106.17ZM224,104h-8a16,16,0,0,0-16,16v16H136V72h88ZM120,72v64H56V120a16,16,0,0,0-16-16H32V72Zm112,96H24V120H40v24a8,8,0,0,0,8,8H208a8,8,0,0,0,8-8V120h16Z"/></symbol>
    <symbol id="i-door" viewBox="0 0 256 256"><path d="M232,216H208V40a16,16,0,0,0-16-16H64A16,16,0,0,0,48,40V216H24a8,8,0,0,0,0,16H232a8,8,0,0,0,0-16ZM64,40H192V216H64Zm104,92a12,12,0,1,1-12-12A12,12,0,0,1,168,132Z"/></symbol>
    <symbol id="i-pet" viewBox="0 0 256 256"><path d="M212,80a28,28,0,1,0,28,28A28,28,0,0,0,212,80Zm0,40a12,12,0,1,1,12-12A12,12,0,0,1,212,120ZM72,108a28,28,0,1,0-28,28A28,28,0,0,0,72,108ZM44,120a12,12,0,1,1,12-12A12,12,0,0,1,44,120ZM92,88A28,28,0,1,0,64,60,28,28,0,0,0,92,88Zm0-40A12,12,0,1,1,80,60,12,12,0,0,1,92,48Zm72,40a28,28,0,1,0-28-28A28,28,0,0,0,164,88Zm0-40a12,12,0,1,1-12,12A12,12,0,0,1,164,48Zm23.12,100.86a35.3,35.3,0,0,1-16.87-21.14,44,44,0,0,0-84.5,0A35.25,35.25,0,0,1,69,148.82,40,40,0,0,0,88,224a39.48,39.48,0,0,0,15.52-3.13,64.09,64.09,0,0,1,48.87,0,40,40,0,0,0,34.73-72ZM168,208a24,24,0,0,1-9.45-1.93,80.14,80.14,0,0,0-61.19,0,24,24,0,0,1-20.71-43.26,51.22,51.22,0,0,0,24.46-30.67,28,28,0,0,1,53.78,0,51.27,51.27,0,0,0,24.53,30.71A24,24,0,0,1,168,208Z"/></symbol>
    <symbol id="i-doc" viewBox="0 0 256 256"><path d="M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z"/></symbol>
    <symbol id="i-chat" viewBox="0 0 256 256"><path d="M168,112a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,112Zm-8,24H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Zm72-8A104,104,0,0,1,79.12,219.82L45.07,231.17a16,16,0,0,1-20.24-20.24l11.35-34.05A104,104,0,1,1,232,128Zm-16,0A88,88,0,1,0,51.81,172.06a8,8,0,0,1,.66,6.54L40,216,77.4,203.53a7.85,7.85,0,0,1,2.53-.42,8,8,0,0,1,4,1.08A88,88,0,0,0,216,128Z"/></symbol>
    <symbol id="i-pay" viewBox="0 0 256 256"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm40-68a28,28,0,0,1-28,28h-4v8a8,8,0,0,1-16,0v-8H104a8,8,0,0,1,0-16h36a12,12,0,0,0,0-24H116a28,28,0,0,1,0-56h4V72a8,8,0,0,1,16,0v8h16a8,8,0,0,1,0,16H116a12,12,0,0,0,0,24h24A28,28,0,0,1,168,148Z"/></symbol>
    <symbol id="i-shield" viewBox="0 0 256 256"><path d="M208,40H48A16,16,0,0,0,32,56v56c0,52.72,25.52,84.67,46.93,102.19,23.06,18.86,46,25.26,47,25.53a8,8,0,0,0,4.2,0c1-.27,23.91-6.67,47-25.53C198.48,196.67,224,164.72,224,112V56A16,16,0,0,0,208,40Zm0,72c0,37.07-13.66,67.16-40.6,89.42A129.3,129.3,0,0,1,128,223.62a128.25,128.25,0,0,1-38.92-21.81C61.82,179.51,48,149.3,48,112l0-56,160,0ZM82.34,141.66a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32l-56,56a8,8,0,0,1-11.32,0Z"/></symbol>
    <symbol id="i-contract" viewBox="0 0 256 256"><path d="M232,168H63.86c2.66-5.24,5.33-10.63,8-16.11,15,1.65,32.58-8.78,52.66-31.14,5,13.46,14.45,30.93,30.58,31.25,9.06.18,18.11-5.2,27.42-16.37C189.31,143.75,203.3,152,232,152a8,8,0,0,0,0-16c-30.43,0-39.43-10.45-40-16.11a7.67,7.67,0,0,0-5.46-7.75,8.14,8.14,0,0,0-9.25,3.49c-12.07,18.54-19.38,20.43-21.92,20.37-8.26-.16-16.66-19.52-19.54-33.42a8,8,0,0,0-14.09-3.37C101.54,124.55,88,133.08,79.57,135.29,88.06,116.42,94.4,99.85,98.46,85.9c6.82-23.44,7.32-39.83,1.51-50.1-3-5.38-9.34-11.8-22.06-11.8C61.85,24,49.18,39.18,43.14,65.65c-3.59,15.71-4.18,33.21-1.62,48s7.87,25.55,15.59,31.94c-3.73,7.72-7.53,15.26-11.23,22.41H24a8,8,0,0,0,0,16H37.41c-11.32,21-20.12,35.64-20.26,35.88a8,8,0,1,0,13.71,8.24c.15-.26,11.27-18.79,24.7-44.12H232a8,8,0,0,0,0-16ZM58.74,69.21C62.72,51.74,70.43,40,77.91,40c5.33,0,7.1,1.86,8.13,3.67,3,5.33,6.52,24.19-21.66,86.39C56.12,118.78,53.31,93,58.74,69.21Z"/></symbol>
    <symbol id="i-group" viewBox="0 0 256 256"><path d="M244.8,150.4a8,8,0,0,1-11.2-1.6A51.6,51.6,0,0,0,192,128a8,8,0,0,1-7.37-4.89,8,8,0,0,1,0-6.22A8,8,0,0,1,192,112a24,24,0,1,0-23.24-30,8,8,0,1,1-15.5-4A40,40,0,1,1,219,117.51a67.94,67.94,0,0,1,27.43,21.68A8,8,0,0,1,244.8,150.4ZM190.92,212a8,8,0,1,1-13.84,8,57,57,0,0,0-98.16,0,8,8,0,1,1-13.84-8,72.06,72.06,0,0,1,33.74-29.92,48,48,0,1,1,58.36,0A72.06,72.06,0,0,1,190.92,212ZM128,176a32,32,0,1,0-32-32A32,32,0,0,0,128,176ZM72,120a8,8,0,0,0-8-8A24,24,0,1,1,87.24,82a8,8,0,1,0,15.5-4A40,40,0,1,0,37,117.51,67.94,67.94,0,0,0,9.6,139.19a8,8,0,1,0,12.8,9.61A51.6,51.6,0,0,1,64,128,8,8,0,0,0,72,120Z"/></symbol>
    <symbol id="i-ok" viewBox="0 0 256 256"><path d="M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z"/></symbol>
    <symbol id="i-miss" viewBox="0 0 256 256"><path d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"/></symbol>
    <symbol id="i-warn" viewBox="0 0 256 256"><path d="M236.8,188.09,149.35,36.22h0a24.76,24.76,0,0,0-42.7,0L19.2,188.09a23.51,23.51,0,0,0,0,23.72A24.35,24.35,0,0,0,40.55,224h174.9a24.35,24.35,0,0,0,21.33-12.19A23.51,23.51,0,0,0,236.8,188.09ZM222.93,203.8a8.5,8.5,0,0,1-7.48,4.2H40.55a8.5,8.5,0,0,1-7.48-4.2,7.59,7.59,0,0,1,0-7.72L120.52,44.21a8.75,8.75,0,0,1,15,0l87.45,151.87A7.59,7.59,0,0,1,222.93,203.8ZM120,144V104a8,8,0,0,1,16,0v40a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,180Z"/></symbol>
    <symbol id="i-none" viewBox="0 0 256 256"><path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128Z"/></symbol>
    <symbol id="i-arrow" viewBox="0 0 256 256"><path d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z"/></symbol>
  </defs>
</svg>


<div id="site-header"></div>
<script src="js/site-nav.js?v=13" defer></script>

<main id="main">

  <section class="hero-center" id="top" aria-labelledby="hero-title">
    <div class="shell">
      <p class="hero-center-eyebrow">ARRIENDOS MÁS SIMPLES Y SEGUROS</p>
      <h1 class="hero-center-title" id="hero-title">Todo tu arriendo, en un solo lugar.</h1>
      <p class="hero-center-sub">Encuentra un hogar, busca con quién compartirlo o publica tu propiedad. Lofti reúne la búsqueda y los pasos del arriendo en una experiencia clara.</p>

      <div class="v9-cards v9-cards--3">
        <div class="v9-card">
          <h3>Buscar arriendo</h3>
          <p>Explora departamentos, casas y piezas según tu presupuesto y la comuna donde quieres vivir.</p>
          <a class="btn btn-brand" href="vivienda.html" data-track="hero_buscar">Buscar viviendas</a>
        </div>
        <div class="v9-card">
          <h3>Arrendar juntos</h3>
          <p>Busca con quién compartir un hogar o organiza la búsqueda con alguien que ya conoces.</p>
          <a class="btn btn-brand" href="companeros.html" data-track="hero_juntos">Arrendar juntos</a>
        </div>
        <div class="v9-card">
          <h3>Publicar propiedad</h3>
          <p>Muestra tu propiedad y organiza las postulaciones en un mismo lugar.</p>
          <a class="btn btn-outline-brand" href="demo.html" data-track="hero_publicar">Publicar propiedad</a>
        </div>
      </div>
      <p style="margin:16px 0 0;font:400 .875rem/1.4 var(--sans)"><a href="demo.html" style="color:var(--muted);text-decoration:underline">Ver cómo funciona (demostración)</a></p>
    </div>
    <img class="hero-center-img" src="img/hero-city.webp" alt="Santiago de Chile, skyline con cordillera de los Andes" loading="eager" width="1600" height="500">
  </section>

  <!-- =========================================================
       3. ¿Qué estás buscando?


  <section id="situaciones" aria-labelledby="situaciones-t">
    <div class="shell">
      <div class="sec-head">
        <span class="label">Empieza aquí</span>
        <h2 class="h2" id="situaciones-t">¿Qué necesitas hacer?</h2>
        <p class="lead">Elige una opción y Lofti te muestra el camino. No tienes que decidir todo de una vez.</p>
      </div>
      <div class="paths" role="group" aria-label="Elige tu camino">
        <button type="button" class="path-card" data-path="vivir" aria-expanded="false" aria-controls="sub-vivir">
          <h3>Busco dónde vivir</h3>
          <p>Ver departamentos, precios y requisitos.</p>
          <span class="path-go">Elegir mi situación →</span>
        </button>
        <button type="button" class="path-card" data-path="arrendar" aria-expanded="false" aria-controls="sub-arrendar">
          <h3>Quiero arrendar mi propiedad</h3>
          <p>Publicar, revisar postulantes y cobrar.</p>
          <span class="path-go">Elegir mi situación →</span>
        </button>
      </div>
      <div class="path-sub" id="sub-vivir" hidden>
        <p class="path-sub-t">¿Cómo buscas vivienda?</p>
        <ul class="sits">
          <li>
          <a class="sit-card" href="vivienda.html" data-role="arrendatario" data-track="situacion_busco_pieza">
            <span class="sit-fig"><img src="img/sit-fig.webp" width="531" height="900" alt="Ilustración: buscar una pieza" loading="lazy"></span>
            <div class="sit-body"><h3>Busco una pieza</h3><svg class="i sit-go" aria-hidden="true"><use href="#i-arrow"/></svg><p>Ve hogares que calzan con lo que necesitas y si cumples sus requisitos.</p></div>
          </a>
        </li>
          <li>
          <a class="sit-card" href="companeros.html" data-role="arrendatario" data-track="situacion_busco_roommate">
            <span class="sit-fig"><img src="img/sit-fig_1.webp" width="416" height="900" alt="Ilustración: persona con maleta y celular buscando donde vivir" loading="lazy"></span>
            <div class="sit-body"><h3>Busco roommate para encontrar depto juntos</h3><svg class="i sit-go" aria-hidden="true"><use href="#i-arrow"/></svg><p>Conózcanse primero y después busquen como grupo.</p></div>
          </a>
        </li>
          <li>
          <a class="sit-card" href="companeros.html#amigos" data-role="arrendatario" data-track="situacion_con_amigos">
            <span class="sit-fig crop"><img src="img/sit-fig_2.webp" width="1056" height="833" alt="Ilustración: tres amigos reunidos con laptop planificando" loading="lazy"></span>
            <div class="sit-body"><h3>Busco depto con amigos</h3><svg class="i sit-go" aria-hidden="true"><use href="#i-arrow"/></svg><p>Un grupo, un presupuesto y una sola búsqueda.</p></div>
          </a>
        </li>
        </ul>
      </div>
      <div class="path-sub" id="sub-arrendar" hidden>
        <p class="path-sub-t">¿Qué quieres arrendar?</p>
        <ul class="sits">
          <li>
          <a class="sit-card" href="como-funciona.html#dueños" data-role="dueño" data-track="situacion_arrendar_propiedad">
            <span class="sit-fig"><img src="img/sit-fig_3.webp" width="773" height="900" alt="Ilustración: persona entregando llaves a otra" loading="lazy"></span>
            <div class="sit-body"><h3>Quiero arrendar mi propiedad</h3><svg class="i sit-go" aria-hidden="true"><use href="#i-arrow"/></svg><p>Publica, define tus requisitos y recibe postulantes ordenados.</p></div>
          </a>
        </li>
          <li>
          <a class="sit-card" href="companeros.html" data-role="dueño" data-track="situacion_pieza_libre">
            <span class="sit-fig crop"><img src="img/sit-fig_4.webp" width="1063" height="892" alt="Ilustración: tres roommates en un sofá" loading="lazy"></span>
            <div class="sit-body"><h3>Tengo una pieza libre</h3><svg class="i sit-go" aria-hidden="true"><use href="#i-arrow"/></svg><p>Encuentra a alguien compatible con quienes ya viven ahí.</p></div>
          </a>
        </li>
          <li>
          <a class="sit-card" href="preguntas.html" data-track="situacion_reemplazar_roommate">
            <span class="sit-fig crop"><img src="img/sit-fig_5.webp" width="910" height="900" alt="Ilustración: dos personas empacando cajas de mudanza" loading="lazy"></span>
            <div class="sit-body"><h3>Necesito reemplazar a mi roommate</h3><svg class="i sit-go" aria-hidden="true"><use href="#i-arrow"/></svg><p>Publica la pieza y suma a alguien nuevo al arriendo.</p></div>
          </a>
        </li>
        </ul>
      </div>
    </div>
  </section>

  <!-- =========================================================
       4. Para qué sirve + portal vs Lofti
       ========================================================= -->
  <!-- =========================================================
       OBJETIVO · El problema que resuelve Lofti (Problem Statement)


  <section id="objetivo" class="band" aria-labelledby="objetivo-t">
    <div class="shell">
      <div class="sec-head">
        <span class="label">El objetivo</span>
        <h2 class="h2" id="objetivo-t">La capa de confianza que faltaba en el arriendo.</h2>
        <p class="lead">Un solo problema, una sola promesa: que dos personas arrienden entre sí sin tener que protegerse la una de la otra.</p>
      </div>
      <div class="sol-block">
        <h3 class="sol-statement">Lofti hace el arriendo entre personas simple, seguro y sin drama: es la capa de confianza que verifica a ambas partes, deja el contrato en regla y protege la garantía.</h3>
        <p class="sol-sub">No es un portal de piezas ni una administradora: es la infraestructura que verifica a las dos partes, precalifica, deja el contrato en regla y protege la garantía.</p>
        <div class="sol-cols">
          <div class="sol-col">
            <span class="col-label">Cómo lo resuelve</span>
            <ul class="sol-list">
              <li>Propone verificar identidad y respaldo de <b>ambas partes</b> (cuando el proveedor esté habilitado).</li>
              <li>Facilita la precalificación del arrendatario para reducir trámites.</li>
              <li>Organiza el contrato y la documentación, sin armarlo a mano cada vez.</li>
              <li>Documenta la garantía con reglas claras de entrada y salida.</li>
            </ul>
          </div>
          <div class="sol-col">
            <span class="col-label">Cómo se nota que funciona</span>
            <ul class="sol-list sol-flow">
              <li>Un perfil sano, hoy friccionado, es <b>aceptado y firma</b>.</li>
              <li>Menos tiempo y menos vueltas para cerrar el arriendo.</li>
              <li>Menos vacancia y menos carga de revisión para el dueño.</li>
              <li>La garantía se devuelve con reglas claras, no a criterio de nadie.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- =========================================================
       EXPLORAR · Buscador de propiedades (listado + mapa + filtros)


  <section id="equipo" aria-labelledby="equipo-t">
    <div class="shell">
      <div class="sec-head">
        <span class="label">Detrás de Lofti</span>
        <h2 class="h2" id="equipo-t">Un equipo que vivió el arriendo entre personas.</h2>
      </div>
      <p class="equipo-lead">Lofti nació en Santiago porque arrendar entre personas —una pieza, un depto con amigos— era lento, incierto y lleno de desconfianza. Somos un equipo chileno que decidió ordenar ese proceso: documentación clara, condiciones transparentes y herramientas para que ambas partes avancen con más confianza. Hoy operamos en la Región Metropolitana.</p>
    </div>
  </section>

</main>

<footer>
  <div class="shell">
    <div class="fgrid">
      <div>
        <a class="brand" href="#top" aria-label="Lofti, volver arriba"><img class="logo" src="img/principal.png" alt="Lofti" width="74" height="30"></a>
        <p class="mission">Encontrar hogar debería ser más fácil. Vivir juntos también.</p>
      </div>
      <div><h3 class="label">Navegación</h3><ul><li><a href="como-funciona.html">Qué es Lofti</a></li><li><a href="como-funciona.html#como-funciona">Cómo funciona</a></li><li><a href="companeros.html">Compatibilidad</a></li><li><a href="companeros.html#amigos">Buscar con amigos</a></li><li><a href="como-funciona.html#dueños">Para dueños</a></li><li><a href="precios.html">Precios</a></li><li><a href="preguntas.html">Preguntas</a></li></ul></div>
      <div><h3 class="label">Legal</h3><ul><li>Términos y condiciones <span class="soon">Próximamente</span></li><li>Política de privacidad <span class="soon">Próximamente</span></li><li>Política de pagos y garantía <span class="soon">Próximamente</span></li></ul></div>
      <div><h3 class="label">Contacto</h3><ul><li>soporte@lofti.cl</li><li>WhatsApp +56 9 XXXX XXXX</li><li><a href="https://instagram.com/lofti.cl">Instagram @lofti.cl</a></li></ul></div>
    </div>
    <img class="skyline" src="img/santiago-skyline.webp" alt="Silueta de Santiago con la cordillera de los Andes" loading="lazy" width="1200" height="300">
    <div class="legal"><span>© 2026 Lofti</span><span>Santiago de Chile</span></div>
  </div>
</footer>


<script src="js/analytics.js"></script>
<script src="js/hero-gradient.js"></script>
<script src="js/faq-animation.js"></script>
<script src="js/role-selector.js"></script>
<script src="js/calculator-inline.js"></script>
<script src="js/auth-registration.js"></script>
<script src="js/property-explorer.js"></script>
<script src="js/modal-trap.js"></script>
<div class="kyc-ov" id="kyc-ov" hidden role="dialog" aria-modal="true" aria-labelledby="kyc-h">
  <div class="kyc-modal" style="position:relative">
    <button type="button" class="kyc-x" id="kyc-x" aria-label="Cerrar">✕</button>
    <div class="kyc-head">
      <span class="label">Verificación de identidad</span>
      <span class="kyc-demo">Demostración · no ingreses datos reales</span>
      <h3 id="kyc-h">Verifícate para hablar con el dueño</h3>
      <p id="kyc-sub">Antes de abrir el chat, Lofti verificará tu identidad. El dueño también pasará por verificación. Funcionalidad en desarrollo.</p>
    </div>
    <div class="kyc-body" id="kyc-body"></div>
  </div>
</div>
<script src="js/kyc-modal.js"></script>
<script src="js/payment-sim.js"></script>
<div class="kyc-ov" id="prop-ov" hidden role="dialog" aria-modal="true" aria-labelledby="prop-h">
  <div class="kyc-modal" style="position:relative;overflow:hidden">
    <button type="button" class="kyc-x" id="prop-x" aria-label="Cerrar">✕</button>
    <div id="prop-body"></div>
  </div>
</div>
<script src="js/property-detail.js"></script>
<script src="js/path-cards.js"></script>
<div class="kyc-ov" id="proc-ov" hidden role="dialog" aria-modal="true" aria-labelledby="proc-h">
  <div class="kyc-modal proc-modal" style="position:relative">
    <button type="button" class="kyc-x" id="proc-x" aria-label="Cerrar">✕</button>
    <div class="proc-head">
      <div class="proc-role" id="proc-role"></div>
      <ol class="proc-steps" id="proc-stepbar"></ol>
    </div>
    <div class="proc-body" id="proc-body"></div>
  </div>
</div>
<script src="js/process-flow.js"></script>
</body>
</html>
```

## `como-funciona.html`
```html
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" type="image/png" href="img/img_0.png">
<title>Cómo funciona | Lofti</title>
<meta name="description" content="Paso a paso: verificación, contrato, pagos y arriendo con Lofti.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap"></noscript>
<link rel="stylesheet" href="styles.css">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://tile.openstreetmap.de; connect-src 'self' http://localhost:3000; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'">
</head>
<body>
<a href="#main" class="skip-link">Ir al contenido</a>

<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <symbol id="i-key" viewBox="0 0 256 256"><path d="M216.57,39.43A80,80,0,0,0,83.91,120.78L28.69,176A15.86,15.86,0,0,0,24,187.31V216a16,16,0,0,0,16,16H72a8,8,0,0,0,8-8V208H96a8,8,0,0,0,8-8V184h16a8,8,0,0,0,5.66-2.34l9.56-9.57A79.73,79.73,0,0,0,160,176h.1A80,80,0,0,0,216.57,39.43ZM224,98.1c-1.09,34.09-29.75,61.86-63.89,61.9H160a63.7,63.7,0,0,1-23.65-4.51,8,8,0,0,0-8.84,1.68L116.69,168H96a8,8,0,0,0-8,8v16H72a8,8,0,0,0-8,8v16H40V187.31l58.83-58.82a8,8,0,0,0,1.68-8.84A63.72,63.72,0,0,1,96,95.92c0-34.14,27.81-62.8,61.9-63.89A64,64,0,0,1,224,98.1ZM192,76a12,12,0,1,1-12-12A12,12,0,0,1,192,76Z"/></symbol>
    <symbol id="i-house" viewBox="0 0 256 256"><path d="M219.31,108.68l-80-80a16,16,0,0,0-22.62,0l-80,80A15.87,15.87,0,0,0,32,120v96a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V160h32v56a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V120A15.87,15.87,0,0,0,219.31,108.68ZM208,208H160V152a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8v56H48V120l80-80,80,80Z"/></symbol>
    <symbol id="i-window" viewBox="0 0 256 256"><path d="M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,160H40V56H216V200ZM80,84A12,12,0,1,1,68,72,12,12,0,0,1,80,84Zm40,0a12,12,0,1,1-12-12A12,12,0,0,1,120,84Z"/></symbol>
    <symbol id="i-bed" viewBox="0 0 256 256"><path d="M216,72H32V48a8,8,0,0,0-16,0V208a8,8,0,0,0,16,0V176H240v32a8,8,0,0,0,16,0V112A40,40,0,0,0,216,72ZM32,88h72v72H32Zm88,72V88h96a24,24,0,0,1,24,24v48Z"/></symbol>
    <symbol id="i-sofa" viewBox="0 0 256 256"><path d="M240,106.17V72a16,16,0,0,0-16-16H32A16,16,0,0,0,16,72v34.17A16,16,0,0,0,8,120v48a16,16,0,0,0,16,16h8v16a8,8,0,0,0,16,0V184H208v16a8,8,0,0,0,16,0V184h8a16,16,0,0,0,16-16V120A16,16,0,0,0,240,106.17ZM224,104h-8a16,16,0,0,0-16,16v16H136V72h88ZM120,72v64H56V120a16,16,0,0,0-16-16H32V72Zm112,96H24V120H40v24a8,8,0,0,0,8,8H208a8,8,0,0,0,8-8V120h16Z"/></symbol>
    <symbol id="i-door" viewBox="0 0 256 256"><path d="M232,216H208V40a16,16,0,0,0-16-16H64A16,16,0,0,0,48,40V216H24a8,8,0,0,0,0,16H232a8,8,0,0,0,0-16ZM64,40H192V216H64Zm104,92a12,12,0,1,1-12-12A12,12,0,0,1,168,132Z"/></symbol>
    <symbol id="i-pet" viewBox="0 0 256 256"><path d="M212,80a28,28,0,1,0,28,28A28,28,0,0,0,212,80Zm0,40a12,12,0,1,1,12-12A12,12,0,0,1,212,120ZM72,108a28,28,0,1,0-28,28A28,28,0,0,0,72,108ZM44,120a12,12,0,1,1,12-12A12,12,0,0,1,44,120ZM92,88A28,28,0,1,0,64,60,28,28,0,0,0,92,88Zm0-40A12,12,0,1,1,80,60,12,12,0,0,1,92,48Zm72,40a28,28,0,1,0-28-28A28,28,0,0,0,164,88Zm0-40a12,12,0,1,1-12,12A12,12,0,0,1,164,48Zm23.12,100.86a35.3,35.3,0,0,1-16.87-21.14,44,44,0,0,0-84.5,0A35.25,35.25,0,0,1,69,148.82,40,40,0,0,0,88,224a39.48,39.48,0,0,0,15.52-3.13,64.09,64.09,0,0,1,48.87,0,40,40,0,0,0,34.73-72ZM168,208a24,24,0,0,1-9.45-1.93,80.14,80.14,0,0,0-61.19,0,24,24,0,0,1-20.71-43.26,51.22,51.22,0,0,0,24.46-30.67,28,28,0,0,1,53.78,0,51.27,51.27,0,0,0,24.53,30.71A24,24,0,0,1,168,208Z"/></symbol>
    <symbol id="i-doc" viewBox="0 0 256 256"><path d="M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z"/></symbol>
    <symbol id="i-chat" viewBox="0 0 256 256"><path d="M168,112a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,112Zm-8,24H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Zm72-8A104,104,0,0,1,79.12,219.82L45.07,231.17a16,16,0,0,1-20.24-20.24l11.35-34.05A104,104,0,1,1,232,128Zm-16,0A88,88,0,1,0,51.81,172.06a8,8,0,0,1,.66,6.54L40,216,77.4,203.53a7.85,7.85,0,0,1,2.53-.42,8,8,0,0,1,4,1.08A88,88,0,0,0,216,128Z"/></symbol>
    <symbol id="i-pay" viewBox="0 0 256 256"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm40-68a28,28,0,0,1-28,28h-4v8a8,8,0,0,1-16,0v-8H104a8,8,0,0,1,0-16h36a12,12,0,0,0,0-24H116a28,28,0,0,1,0-56h4V72a8,8,0,0,1,16,0v8h16a8,8,0,0,1,0,16H116a12,12,0,0,0,0,24h24A28,28,0,0,1,168,148Z"/></symbol>
    <symbol id="i-shield" viewBox="0 0 256 256"><path d="M208,40H48A16,16,0,0,0,32,56v56c0,52.72,25.52,84.67,46.93,102.19,23.06,18.86,46,25.26,47,25.53a8,8,0,0,0,4.2,0c1-.27,23.91-6.67,47-25.53C198.48,196.67,224,164.72,224,112V56A16,16,0,0,0,208,40Zm0,72c0,37.07-13.66,67.16-40.6,89.42A129.3,129.3,0,0,1,128,223.62a128.25,128.25,0,0,1-38.92-21.81C61.82,179.51,48,149.3,48,112l0-56,160,0ZM82.34,141.66a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32l-56,56a8,8,0,0,1-11.32,0Z"/></symbol>
    <symbol id="i-contract" viewBox="0 0 256 256"><path d="M232,168H63.86c2.66-5.24,5.33-10.63,8-16.11,15,1.65,32.58-8.78,52.66-31.14,5,13.46,14.45,30.93,30.58,31.25,9.06.18,18.11-5.2,27.42-16.37C189.31,143.75,203.3,152,232,152a8,8,0,0,0,0-16c-30.43,0-39.43-10.45-40-16.11a7.67,7.67,0,0,0-5.46-7.75,8.14,8.14,0,0,0-9.25,3.49c-12.07,18.54-19.38,20.43-21.92,20.37-8.26-.16-16.66-19.52-19.54-33.42a8,8,0,0,0-14.09-3.37C101.54,124.55,88,133.08,79.57,135.29,88.06,116.42,94.4,99.85,98.46,85.9c6.82-23.44,7.32-39.83,1.51-50.1-3-5.38-9.34-11.8-22.06-11.8C61.85,24,49.18,39.18,43.14,65.65c-3.59,15.71-4.18,33.21-1.62,48s7.87,25.55,15.59,31.94c-3.73,7.72-7.53,15.26-11.23,22.41H24a8,8,0,0,0,0,16H37.41c-11.32,21-20.12,35.64-20.26,35.88a8,8,0,1,0,13.71,8.24c.15-.26,11.27-18.79,24.7-44.12H232a8,8,0,0,0,0-16ZM58.74,69.21C62.72,51.74,70.43,40,77.91,40c5.33,0,7.1,1.86,8.13,3.67,3,5.33,6.52,24.19-21.66,86.39C56.12,118.78,53.31,93,58.74,69.21Z"/></symbol>
    <symbol id="i-group" viewBox="0 0 256 256"><path d="M244.8,150.4a8,8,0,0,1-11.2-1.6A51.6,51.6,0,0,0,192,128a8,8,0,0,1-7.37-4.89,8,8,0,0,1,0-6.22A8,8,0,0,1,192,112a24,24,0,1,0-23.24-30,8,8,0,1,1-15.5-4A40,40,0,1,1,219,117.51a67.94,67.94,0,0,1,27.43,21.68A8,8,0,0,1,244.8,150.4ZM190.92,212a8,8,0,1,1-13.84,8,57,57,0,0,0-98.16,0,8,8,0,1,1-13.84-8,72.06,72.06,0,0,1,33.74-29.92,48,48,0,1,1,58.36,0A72.06,72.06,0,0,1,190.92,212ZM128,176a32,32,0,1,0-32-32A32,32,0,0,0,128,176ZM72,120a8,8,0,0,0-8-8A24,24,0,1,1,87.24,82a8,8,0,1,0,15.5-4A40,40,0,1,0,37,117.51,67.94,67.94,0,0,0,9.6,139.19a8,8,0,1,0,12.8,9.61A51.6,51.6,0,0,1,64,128,8,8,0,0,0,72,120Z"/></symbol>
    <symbol id="i-ok" viewBox="0 0 256 256"><path d="M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z"/></symbol>
    <symbol id="i-miss" viewBox="0 0 256 256"><path d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"/></symbol>
    <symbol id="i-warn" viewBox="0 0 256 256"><path d="M236.8,188.09,149.35,36.22h0a24.76,24.76,0,0,0-42.7,0L19.2,188.09a23.51,23.51,0,0,0,0,23.72A24.35,24.35,0,0,0,40.55,224h174.9a24.35,24.35,0,0,0,21.33-12.19A23.51,23.51,0,0,0,236.8,188.09ZM222.93,203.8a8.5,8.5,0,0,1-7.48,4.2H40.55a8.5,8.5,0,0,1-7.48-4.2,7.59,7.59,0,0,1,0-7.72L120.52,44.21a8.75,8.75,0,0,1,15,0l87.45,151.87A7.59,7.59,0,0,1,222.93,203.8ZM120,144V104a8,8,0,0,1,16,0v40a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,180Z"/></symbol>
    <symbol id="i-none" viewBox="0 0 256 256"><path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128Z"/></symbol>
    <symbol id="i-arrow" viewBox="0 0 256 256"><path d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z"/></symbol>
  </defs>
</svg>


<div id="site-header"></div>
<script src="js/site-nav.js?v=13" defer></script>

<main id="main">
  <section class="v9-header shell">
    <p class="label">Paso a paso</p>
    <h1 class="h1">Así funciona un arriendo con Lofti</h1>
    <p class="lead">Conoce los pasos para buscar o publicar una vivienda. Verás qué información se revisa y qué acuerdos se documentan antes de avanzar.</p>
  </section>

  <section class="shell" style="padding-top:0">
    <div class="v9-tabs" role="tablist" aria-label="Tipo de recorrido">
      <button class="v9-tab active" role="tab" aria-selected="true" aria-controls="tab-arrendar" id="btn-arrendar" tabindex="0">Quiero arrendar</button>
      <button class="v9-tab" role="tab" aria-selected="false" aria-controls="tab-publicar" id="btn-publicar" tabindex="-1">Quiero publicar</button>
    </div>
    <script>
    (function(){
      var tabs=document.querySelectorAll('.v9-tabs [role="tab"]');
      var panels=[document.getElementById('tab-arrendar'),document.getElementById('tab-publicar')];
      function activate(t){
        tabs.forEach(function(b,i){b.classList.remove('active');b.setAttribute('aria-selected','false');b.setAttribute('tabindex','-1');panels[i].hidden=true;});
        t.classList.add('active');t.setAttribute('aria-selected','true');t.setAttribute('tabindex','0');t.focus();
        document.getElementById(t.getAttribute('aria-controls')).hidden=false;
      }
      tabs.forEach(function(t){t.addEventListener('click',function(){activate(t);});});
      document.querySelector('.v9-tabs').addEventListener('keydown',function(e){
        var idx=Array.prototype.indexOf.call(tabs,document.activeElement);
        if(idx<0)return;
        if(e.key==='ArrowRight'){e.preventDefault();activate(tabs[(idx+1)%tabs.length]);}
        if(e.key==='ArrowLeft'){e.preventDefault();activate(tabs[(idx-1+tabs.length)%tabs.length]);}
      });
    })();
    </script>

    <div class="v9-layout">
      <div>
        <div id="tab-arrendar" role="tabpanel" aria-labelledby="btn-arrendar">
          <div class="v9-steps">
            <div class="v9-step"><strong>01&ensp;Busca una vivienda</strong><p>Encuentra por comuna, tipo y presupuesto.</p></div>
            <div class="v9-step"><strong>02&ensp;Presenta tu postulación</strong><p>Envía tu perfil y condiciones al propietario.</p></div>
            <div class="v9-step"><strong>03&ensp;Revisa las condiciones</strong><p>Confirma renta, garantía, fecha y reglas.</p></div>
            <div class="v9-step"><strong>04&ensp;Conoce el contrato</strong><p>Revisa el borrador. Ambas partes aceptan antes de continuar.</p></div>
            <div class="v9-step"><strong>05&ensp;Coordina el pago</strong><p>Primer pago a través de Venti, cuando esté habilitado.</p></div>
          </div>
        </div>

        <div id="tab-publicar" role="tabpanel" aria-labelledby="btn-publicar" hidden>
          <div class="v9-steps">
            <div class="v9-step"><strong>01&ensp;Publica tu propiedad</strong><p>Registra fotos, precio y reglas.</p></div>
            <div class="v9-step"><strong>02&ensp;Revisa postulaciones</strong><p>Evalúa perfiles y elige al arrendatario.</p></div>
            <div class="v9-step"><strong>03&ensp;Acuerda las condiciones</strong><p>Confirma condiciones con el arrendatario seleccionado.</p></div>
            <div class="v9-step"><strong>04&ensp;Prepara el contrato</strong><p>Firma cuando el proveedor de firma esté habilitado.</p></div>
            <div class="v9-step"><strong>05&ensp;Coordina el cobro</strong><p>Cobro mensual descontando cargo Lofti y comisión Venti.</p></div>
          </div>
        </div>
      </div>

      <div class="v9-sidebar">
        <div class="v9-card v9-card--active">
          <h3>Probar el recorrido</h3>
          <p>Algunas etapas se muestran a modo de ejemplo mientras se habilitan las integraciones definitivas.</p>
          <a class="btn btn-brand" href="demo.html">Abrir demostración</a>
        </div>
        <div class="v16-illus-inline">
          <img src="img/lofti-editorial/contrato_digital_en_casa.png"
               alt="Persona revisando un contrato digital desde su hogar"
               width="320" height="320" loading="lazy">
        </div>
      </div>
    </div>
  </section>
</main>

<footer>
  <div class="shell">
    <div class="fgrid">
      <div>
        <a class="brand" href="index.html" aria-label="Lofti, volver arriba"><img class="logo" src="img/principal.png" alt="Lofti" width="74" height="30"></a>
        <p class="mission">Encontrar hogar debería ser más fácil. Vivir juntos también.</p>
      </div>
      <div><h3 class="label">Navegación</h3><ul><li><a href="#para-que">Qué es Lofti</a></li><li><a href="#como-funciona">Cómo funciona</a></li><li><a href="companeros.html">Compatibilidad</a></li><li><a href="companeros.html#amigos">Buscar con amigos</a></li><li><a href="#dueños">Para dueños</a></li><li><a href="precios.html">Precios</a></li><li><a href="preguntas.html">Preguntas</a></li></ul></div>
      <div><h3 class="label">Legal</h3><ul><li>Términos y condiciones <span class="soon">Próximamente</span></li><li>Política de privacidad <span class="soon">Próximamente</span></li><li>Política de pagos y garantía <span class="soon">Próximamente</span></li></ul></div>
      <div><h3 class="label">Contacto</h3><ul><li>soporte@lofti.cl</li><li>WhatsApp +56 9 XXXX XXXX</li><li><a href="https://instagram.com/lofti.cl">Instagram @lofti.cl</a></li></ul></div>
    </div>
    <img class="skyline" src="img/santiago-skyline.webp" alt="Silueta de Santiago con la cordillera de los Andes" loading="lazy" width="1200" height="300">
    <div class="legal"><span>© 2026 Lofti</span><span>Santiago de Chile</span></div>
  </div>
</footer>


<script src="js/analytics.js"></script>
<script src="js/hero-gradient.js"></script>
<script src="js/faq-animation.js"></script>
<script src="js/role-selector.js"></script>
<script src="js/calculator-inline.js"></script>
<script src="js/auth-registration.js"></script>
<script src="js/property-explorer.js"></script>
<script src="js/modal-trap.js"></script>
<div class="kyc-ov" id="kyc-ov" hidden role="dialog" aria-modal="true" aria-labelledby="kyc-h">
  <div class="kyc-modal" style="position:relative">
    <button type="button" class="kyc-x" id="kyc-x" aria-label="Cerrar">&#x2715;</button>
    <div class="kyc-head">
      <span class="label">Verificación de identidad</span>
      <span class="kyc-demo">Demostración · no ingreses datos reales</span>
      <h3 id="kyc-h">Verifícate para hablar con el dueño</h3>
      <p id="kyc-sub">Antes de abrir el chat, Lofti verificará tu identidad. El dueño también pasará por verificación. Funcionalidad en desarrollo.</p>
    </div>
    <div class="kyc-body" id="kyc-body"></div>
  </div>
</div>
<script src="js/kyc-modal.js"></script>
<script src="js/payment-sim.js"></script>
<div class="kyc-ov" id="prop-ov" hidden role="dialog" aria-modal="true" aria-labelledby="prop-h">
  <div class="kyc-modal" style="position:relative;overflow:hidden">
    <button type="button" class="kyc-x" id="prop-x" aria-label="Cerrar">&#x2715;</button>
    <div id="prop-body"></div>
  </div>
</div>
<script src="js/property-detail.js"></script>
<script src="js/path-cards.js"></script>
<div class="kyc-ov" id="proc-ov" hidden role="dialog" aria-modal="true" aria-labelledby="proc-h">
  <div class="kyc-modal proc-modal" style="position:relative">
    <button type="button" class="kyc-x" id="proc-x" aria-label="Cerrar">&#x2715;</button>
    <div class="proc-head">
      <div class="proc-role" id="proc-role"></div>
      <ol class="proc-steps" id="proc-stepbar"></ol>
    </div>
    <div class="proc-body" id="proc-body"></div>
  </div>
</div>
<script src="js/process-flow.js"></script>
</body>
</html>
```

## `vivienda.html`
```html
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" type="image/png" href="img/img_0.png">
<title>Vivienda | Lofti</title>
<meta name="description" content="Explora propiedades disponibles en la Región Metropolitana.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap"></noscript>
<link rel="stylesheet" href="styles.css">
<link rel="preload" as="script" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin="anonymous">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://tile.openstreetmap.de; connect-src 'self' http://localhost:3000; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'">
</head>
<body>
<a href="#main" class="skip-link">Ir al contenido</a>

<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <symbol id="i-key" viewBox="0 0 256 256"><path d="M216.57,39.43A80,80,0,0,0,83.91,120.78L28.69,176A15.86,15.86,0,0,0,24,187.31V216a16,16,0,0,0,16,16H72a8,8,0,0,0,8-8V208H96a8,8,0,0,0,8-8V184h16a8,8,0,0,0,5.66-2.34l9.56-9.57A79.73,79.73,0,0,0,160,176h.1A80,80,0,0,0,216.57,39.43ZM224,98.1c-1.09,34.09-29.75,61.86-63.89,61.9H160a63.7,63.7,0,0,1-23.65-4.51,8,8,0,0,0-8.84,1.68L116.69,168H96a8,8,0,0,0-8,8v16H72a8,8,0,0,0-8,8v16H40V187.31l58.83-58.82a8,8,0,0,0,1.68-8.84A63.72,63.72,0,0,1,96,95.92c0-34.14,27.81-62.8,61.9-63.89A64,64,0,0,1,224,98.1ZM192,76a12,12,0,1,1-12-12A12,12,0,0,1,192,76Z"/></symbol>
    <symbol id="i-house" viewBox="0 0 256 256"><path d="M219.31,108.68l-80-80a16,16,0,0,0-22.62,0l-80,80A15.87,15.87,0,0,0,32,120v96a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V160h32v56a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V120A15.87,15.87,0,0,0,219.31,108.68ZM208,208H160V152a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8v56H48V120l80-80,80,80Z"/></symbol>
    <symbol id="i-window" viewBox="0 0 256 256"><path d="M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,160H40V56H216V200ZM80,84A12,12,0,1,1,68,72,12,12,0,0,1,80,84Zm40,0a12,12,0,1,1-12-12A12,12,0,0,1,120,84Z"/></symbol>
    <symbol id="i-bed" viewBox="0 0 256 256"><path d="M216,72H32V48a8,8,0,0,0-16,0V208a8,8,0,0,0,16,0V176H240v32a8,8,0,0,0,16,0V112A40,40,0,0,0,216,72ZM32,88h72v72H32Zm88,72V88h96a24,24,0,0,1,24,24v48Z"/></symbol>
    <symbol id="i-sofa" viewBox="0 0 256 256"><path d="M240,106.17V72a16,16,0,0,0-16-16H32A16,16,0,0,0,16,72v34.17A16,16,0,0,0,8,120v48a16,16,0,0,0,16,16h8v16a8,8,0,0,0,16,0V184H208v16a8,8,0,0,0,16,0V184h8a16,16,0,0,0,16-16V120A16,16,0,0,0,240,106.17ZM224,104h-8a16,16,0,0,0-16,16v16H136V72h88ZM120,72v64H56V120a16,16,0,0,0-16-16H32V72Zm112,96H24V120H40v24a8,8,0,0,0,8,8H208a8,8,0,0,0,8-8V120h16Z"/></symbol>
    <symbol id="i-door" viewBox="0 0 256 256"><path d="M232,216H208V40a16,16,0,0,0-16-16H64A16,16,0,0,0,48,40V216H24a8,8,0,0,0,0,16H232a8,8,0,0,0,0-16ZM64,40H192V216H64Zm104,92a12,12,0,1,1-12-12A12,12,0,0,1,168,132Z"/></symbol>
    <symbol id="i-pet" viewBox="0 0 256 256"><path d="M212,80a28,28,0,1,0,28,28A28,28,0,0,0,212,80Zm0,40a12,12,0,1,1,12-12A12,12,0,0,1,212,120ZM72,108a28,28,0,1,0-28,28A28,28,0,0,0,72,108ZM44,120a12,12,0,1,1,12-12A12,12,0,0,1,44,120ZM92,88A28,28,0,1,0,64,60,28,28,0,0,0,92,88Zm0-40A12,12,0,1,1,80,60,12,12,0,0,1,92,48Zm72,40a28,28,0,1,0-28-28A28,28,0,0,0,164,88Zm0-40a12,12,0,1,1-12,12A12,12,0,0,1,164,48Zm23.12,100.86a35.3,35.3,0,0,1-16.87-21.14,44,44,0,0,0-84.5,0A35.25,35.25,0,0,1,69,148.82,40,40,0,0,0,88,224a39.48,39.48,0,0,0,15.52-3.13,64.09,64.09,0,0,1,48.87,0,40,40,0,0,0,34.73-72ZM168,208a24,24,0,0,1-9.45-1.93,80.14,80.14,0,0,0-61.19,0,24,24,0,0,1-20.71-43.26,51.22,51.22,0,0,0,24.46-30.67,28,28,0,0,1,53.78,0,51.27,51.27,0,0,0,24.53,30.71A24,24,0,0,1,168,208Z"/></symbol>
    <symbol id="i-doc" viewBox="0 0 256 256"><path d="M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z"/></symbol>
    <symbol id="i-chat" viewBox="0 0 256 256"><path d="M168,112a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,112Zm-8,24H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Zm72-8A104,104,0,0,1,79.12,219.82L45.07,231.17a16,16,0,0,1-20.24-20.24l11.35-34.05A104,104,0,1,1,232,128Zm-16,0A88,88,0,1,0,51.81,172.06a8,8,0,0,1,.66,6.54L40,216,77.4,203.53a7.85,7.85,0,0,1,2.53-.42,8,8,0,0,1,4,1.08A88,88,0,0,0,216,128Z"/></symbol>
    <symbol id="i-pay" viewBox="0 0 256 256"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm40-68a28,28,0,0,1-28,28h-4v8a8,8,0,0,1-16,0v-8H104a8,8,0,0,1,0-16h36a12,12,0,0,0,0-24H116a28,28,0,0,1,0-56h4V72a8,8,0,0,1,16,0v8h16a8,8,0,0,1,0,16H116a12,12,0,0,0,0,24h24A28,28,0,0,1,168,148Z"/></symbol>
    <symbol id="i-shield" viewBox="0 0 256 256"><path d="M208,40H48A16,16,0,0,0,32,56v56c0,52.72,25.52,84.67,46.93,102.19,23.06,18.86,46,25.26,47,25.53a8,8,0,0,0,4.2,0c1-.27,23.91-6.67,47-25.53C198.48,196.67,224,164.72,224,112V56A16,16,0,0,0,208,40Zm0,72c0,37.07-13.66,67.16-40.6,89.42A129.3,129.3,0,0,1,128,223.62a128.25,128.25,0,0,1-38.92-21.81C61.82,179.51,48,149.3,48,112l0-56,160,0ZM82.34,141.66a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32l-56,56a8,8,0,0,1-11.32,0Z"/></symbol>
    <symbol id="i-contract" viewBox="0 0 256 256"><path d="M232,168H63.86c2.66-5.24,5.33-10.63,8-16.11,15,1.65,32.58-8.78,52.66-31.14,5,13.46,14.45,30.93,30.58,31.25,9.06.18,18.11-5.2,27.42-16.37C189.31,143.75,203.3,152,232,152a8,8,0,0,0,0-16c-30.43,0-39.43-10.45-40-16.11a7.67,7.67,0,0,0-5.46-7.75,8.14,8.14,0,0,0-9.25,3.49c-12.07,18.54-19.38,20.43-21.92,20.37-8.26-.16-16.66-19.52-19.54-33.42a8,8,0,0,0-14.09-3.37C101.54,124.55,88,133.08,79.57,135.29,88.06,116.42,94.4,99.85,98.46,85.9c6.82-23.44,7.32-39.83,1.51-50.1-3-5.38-9.34-11.8-22.06-11.8C61.85,24,49.18,39.18,43.14,65.65c-3.59,15.71-4.18,33.21-1.62,48s7.87,25.55,15.59,31.94c-3.73,7.72-7.53,15.26-11.23,22.41H24a8,8,0,0,0,0,16H37.41c-11.32,21-20.12,35.64-20.26,35.88a8,8,0,1,0,13.71,8.24c.15-.26,11.27-18.79,24.7-44.12H232a8,8,0,0,0,0-16ZM58.74,69.21C62.72,51.74,70.43,40,77.91,40c5.33,0,7.1,1.86,8.13,3.67,3,5.33,6.52,24.19-21.66,86.39C56.12,118.78,53.31,93,58.74,69.21Z"/></symbol>
    <symbol id="i-group" viewBox="0 0 256 256"><path d="M244.8,150.4a8,8,0,0,1-11.2-1.6A51.6,51.6,0,0,0,192,128a8,8,0,0,1-7.37-4.89,8,8,0,0,1,0-6.22A8,8,0,0,1,192,112a24,24,0,1,0-23.24-30,8,8,0,1,1-15.5-4A40,40,0,1,1,219,117.51a67.94,67.94,0,0,1,27.43,21.68A8,8,0,0,1,244.8,150.4ZM190.92,212a8,8,0,1,1-13.84,8,57,57,0,0,0-98.16,0,8,8,0,1,1-13.84-8,72.06,72.06,0,0,1,33.74-29.92,48,48,0,1,1,58.36,0A72.06,72.06,0,0,1,190.92,212ZM128,176a32,32,0,1,0-32-32A32,32,0,0,0,128,176ZM72,120a8,8,0,0,0-8-8A24,24,0,1,1,87.24,82a8,8,0,1,0,15.5-4A40,40,0,1,0,37,117.51,67.94,67.94,0,0,0,9.6,139.19a8,8,0,1,0,12.8,9.61A51.6,51.6,0,0,1,64,128,8,8,0,0,0,72,120Z"/></symbol>
    <symbol id="i-ok" viewBox="0 0 256 256"><path d="M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z"/></symbol>
    <symbol id="i-miss" viewBox="0 0 256 256"><path d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"/></symbol>
    <symbol id="i-warn" viewBox="0 0 256 256"><path d="M236.8,188.09,149.35,36.22h0a24.76,24.76,0,0,0-42.7,0L19.2,188.09a23.51,23.51,0,0,0,0,23.72A24.35,24.35,0,0,0,40.55,224h174.9a24.35,24.35,0,0,0,21.33-12.19A23.51,23.51,0,0,0,236.8,188.09ZM222.93,203.8a8.5,8.5,0,0,1-7.48,4.2H40.55a8.5,8.5,0,0,1-7.48-4.2,7.59,7.59,0,0,1,0-7.72L120.52,44.21a8.75,8.75,0,0,1,15,0l87.45,151.87A7.59,7.59,0,0,1,222.93,203.8ZM120,144V104a8,8,0,0,1,16,0v40a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,180Z"/></symbol>
    <symbol id="i-none" viewBox="0 0 256 256"><path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128Z"/></symbol>
    <symbol id="i-arrow" viewBox="0 0 256 256"><path d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z"/></symbol>
  </defs>
</svg>


<div id="site-header"></div>
<script src="js/site-nav.js?v=13" defer></script>

<main id="main">

  <section class="v9-header shell">
    <p class="label">Explorar viviendas</p>
    <h1 class="h1" id="explorar-t">Encuentra un lugar para vivir</h1>
    <p class="lead">Busca por comuna, tipo de vivienda y presupuesto. Cambia entre lista y mapa cuando quieras.</p>
  </section>

  <section id="explorar" aria-labelledby="explorar-t">
    <div class="shell">

      <div class="exp-controls">
        <div class="exp-communes" id="exp-communes" role="group" aria-label="Filtrar por comuna"></div>
        <div class="exp-selects">
          <label class="vh" for="exp-tipo">Tipo</label>
          <select class="exp-sel" id="exp-tipo" aria-label="Tipo de propiedad">
            <option value="">Tipo: cualquiera</option>
            <option value="depto">Departamento</option>
            <option value="casa">Casa</option>
            <option value="pieza">Pieza</option>
          </select>
          <label class="vh" for="exp-price">Precio máximo</label>
          <select class="exp-sel" id="exp-price" aria-label="Precio máximo">
            <option value="0">Precio: cualquiera</option>
            <option value="300000">Hasta $300.000</option>
            <option value="450000">Hasta $450.000</option>
            <option value="600000">Hasta $600.000</option>
          </select>
          <label class="vh" for="exp-rooms">Piezas</label>
          <select class="exp-sel" id="exp-rooms" aria-label="Número de piezas">
            <option value="0">Piezas: cualquiera</option>
            <option value="1">1 pieza</option>
            <option value="2">2 piezas</option>
            <option value="3">3+ piezas</option>
          </select>
          <label class="vh" for="exp-bano">Baños</label>
          <select class="exp-sel" id="exp-bano" aria-label="Número de baños">
            <option value="0">Baños: cualquiera</option>
            <option value="1">1 baño</option>
            <option value="2">2+ baños</option>
          </select>
        </div>
        <button type="button" class="exp-filters-clear" id="exp-clear-filters" hidden>Limpiar filtros</button>
      </div>

      <div class="exp-active-chips" id="exp-active-chips" hidden></div>

      <div class="results-bar">
        <p id="exp-count" aria-live="polite"></p>
        <div class="view-switch" role="group" aria-label="Ver viviendas como">
          <button type="button" id="exp-v-list" aria-pressed="true">Lista</button>
          <button type="button" id="exp-v-map" aria-pressed="false">Mapa</button>
        </div>
      </div>

      <section id="exp-list" class="properties-grid" aria-label="Resultados en lista"></section>

      <section id="exp-map-wrap" class="map-layout" aria-label="Resultados en mapa" hidden>
        <aside class="map-results" aria-label="Viviendas visibles en el mapa">
          <div class="map-results__header">
            <h2>Viviendas en esta zona</h2>
            <span id="map-visible-count" aria-live="polite"></span>
          </div>
          <div id="map-results-list" class="map-results__scroll"></div>
        </aside>
        <div class="map-stage">
          <div id="exp-map" role="region" aria-label="Mapa interactivo"></div>
        </div>
      </section>

    </div>
  </section>


</main>

<footer>
  <div class="shell">
    <div class="fgrid">
      <div>
        <a class="brand" href="index.html" aria-label="Lofti, volver arriba"><img class="logo" src="img/principal.png" alt="Lofti" width="74" height="30"></a>
        <p class="mission">Encontrar hogar debería ser más fácil. Vivir juntos también.</p>
      </div>
      <div><h3 class="label">Navegación</h3><ul><li><a href="como-funciona.html">Qué es Lofti</a></li><li><a href="como-funciona.html#como-funciona">Cómo funciona</a></li><li><a href="companeros.html">Compatibilidad</a></li><li><a href="companeros.html#amigos">Buscar con amigos</a></li><li><a href="como-funciona.html#dueños">Para dueños</a></li><li><a href="precios.html">Precios</a></li><li><a href="preguntas.html">Preguntas</a></li></ul></div>
      <div><h3 class="label">Legal</h3><ul><li>Términos y condiciones <span class="soon">Próximamente</span></li><li>Política de privacidad <span class="soon">Próximamente</span></li><li>Política de pagos y garantía <span class="soon">Próximamente</span></li></ul></div>
      <div><h3 class="label">Contacto</h3><ul><li>soporte@lofti.cl</li><li>WhatsApp +56 9 XXXX XXXX</li><li><a href="https://instagram.com/lofti.cl">Instagram @lofti.cl</a></li></ul></div>
    </div>
    <img class="skyline" src="img/santiago-skyline.webp" alt="Silueta de Santiago con la cordillera de los Andes" loading="lazy" width="1200" height="300">
    <div class="legal"><span>© 2026 Lofti</span><span>Santiago de Chile</span></div>
  </div>
</footer>


<script src="js/analytics.js"></script>
<script src="js/hero-gradient.js"></script>
<script src="js/faq-animation.js"></script>
<script src="js/role-selector.js"></script>
<script src="js/calculator-inline.js"></script>
<script src="js/auth-registration.js"></script>
<script src="js/property-explorer.js"></script>
<script src="js/modal-trap.js"></script>
<div class="kyc-ov" id="kyc-ov" hidden role="dialog" aria-modal="true" aria-labelledby="kyc-h">
  <div class="kyc-modal" style="position:relative">
    <button type="button" class="kyc-x" id="kyc-x" aria-label="Cerrar">&#x2715;</button>
    <div class="kyc-head">
      <span class="label">Verificación de identidad</span>
      <span class="kyc-demo">Demostración · no ingreses datos reales</span>
      <h3 id="kyc-h">Verifícate para hablar con el dueño</h3>
      <p id="kyc-sub">Antes de abrir el chat, Lofti verificará tu identidad. El dueño también pasará por verificación. Funcionalidad en desarrollo.</p>
    </div>
    <div class="kyc-body" id="kyc-body"></div>
  </div>
</div>
<script src="js/kyc-modal.js"></script>
<script src="js/payment-sim.js"></script>
<div class="kyc-ov" id="prop-ov" hidden role="dialog" aria-modal="true" aria-labelledby="prop-h">
  <div class="kyc-modal" style="position:relative;overflow:hidden">
    <button type="button" class="kyc-x" id="prop-x" aria-label="Cerrar">&#x2715;</button>
    <div id="prop-body"></div>
  </div>
</div>
<script src="js/property-detail.js"></script>
<script src="js/path-cards.js"></script>
<div class="kyc-ov" id="proc-ov" hidden role="dialog" aria-modal="true" aria-labelledby="proc-h">
  <div class="kyc-modal proc-modal" style="position:relative">
    <button type="button" class="kyc-x" id="proc-x" aria-label="Cerrar">&#x2715;</button>
    <div class="proc-head">
      <div class="proc-role" id="proc-role"></div>
      <ol class="proc-steps" id="proc-stepbar"></ol>
    </div>
    <div class="proc-body" id="proc-body"></div>
  </div>
</div>
<script src="js/process-flow.js"></script>
</body>
</html>
```

## `precios.html`
```html
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" type="image/png" href="img/img_0.png">
<title>Precios | Lofti</title>
<meta name="description" content="Precios transparentes: cuánto cuesta Lofti para arrendatarios y dueños.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap"></noscript>
<link rel="stylesheet" href="styles.css">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://tile.openstreetmap.de; connect-src 'self' http://localhost:3000; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'">
</head>
<body>
<a href="#main" class="skip-link">Ir al contenido</a>

<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <symbol id="i-key" viewBox="0 0 256 256"><path d="M216.57,39.43A80,80,0,0,0,83.91,120.78L28.69,176A15.86,15.86,0,0,0,24,187.31V216a16,16,0,0,0,16,16H72a8,8,0,0,0,8-8V208H96a8,8,0,0,0,8-8V184h16a8,8,0,0,0,5.66-2.34l9.56-9.57A79.73,79.73,0,0,0,160,176h.1A80,80,0,0,0,216.57,39.43ZM224,98.1c-1.09,34.09-29.75,61.86-63.89,61.9H160a63.7,63.7,0,0,1-23.65-4.51,8,8,0,0,0-8.84,1.68L116.69,168H96a8,8,0,0,0-8,8v16H72a8,8,0,0,0-8,8v16H40V187.31l58.83-58.82a8,8,0,0,0,1.68-8.84A63.72,63.72,0,0,1,96,95.92c0-34.14,27.81-62.8,61.9-63.89A64,64,0,0,1,224,98.1ZM192,76a12,12,0,1,1-12-12A12,12,0,0,1,192,76Z"/></symbol>
    <symbol id="i-house" viewBox="0 0 256 256"><path d="M219.31,108.68l-80-80a16,16,0,0,0-22.62,0l-80,80A15.87,15.87,0,0,0,32,120v96a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V160h32v56a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V120A15.87,15.87,0,0,0,219.31,108.68ZM208,208H160V152a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8v56H48V120l80-80,80,80Z"/></symbol>
    <symbol id="i-window" viewBox="0 0 256 256"><path d="M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,160H40V56H216V200ZM80,84A12,12,0,1,1,68,72,12,12,0,0,1,80,84Zm40,0a12,12,0,1,1-12-12A12,12,0,0,1,120,84Z"/></symbol>
    <symbol id="i-bed" viewBox="0 0 256 256"><path d="M216,72H32V48a8,8,0,0,0-16,0V208a8,8,0,0,0,16,0V176H240v32a8,8,0,0,0,16,0V112A40,40,0,0,0,216,72ZM32,88h72v72H32Zm88,72V88h96a24,24,0,0,1,24,24v48Z"/></symbol>
    <symbol id="i-sofa" viewBox="0 0 256 256"><path d="M240,106.17V72a16,16,0,0,0-16-16H32A16,16,0,0,0,16,72v34.17A16,16,0,0,0,8,120v48a16,16,0,0,0,16,16h8v16a8,8,0,0,0,16,0V184H208v16a8,8,0,0,0,16,0V184h8a16,16,0,0,0,16-16V120A16,16,0,0,0,240,106.17ZM224,104h-8a16,16,0,0,0-16,16v16H136V72h88ZM120,72v64H56V120a16,16,0,0,0-16-16H32V72Zm112,96H24V120H40v24a8,8,0,0,0,8,8H208a8,8,0,0,0,8-8V120h16Z"/></symbol>
    <symbol id="i-door" viewBox="0 0 256 256"><path d="M232,216H208V40a16,16,0,0,0-16-16H64A16,16,0,0,0,48,40V216H24a8,8,0,0,0,0,16H232a8,8,0,0,0,0-16ZM64,40H192V216H64Zm104,92a12,12,0,1,1-12-12A12,12,0,0,1,168,132Z"/></symbol>
    <symbol id="i-pet" viewBox="0 0 256 256"><path d="M212,80a28,28,0,1,0,28,28A28,28,0,0,0,212,80Zm0,40a12,12,0,1,1,12-12A12,12,0,0,1,212,120ZM72,108a28,28,0,1,0-28,28A28,28,0,0,0,72,108ZM44,120a12,12,0,1,1,12-12A12,12,0,0,1,44,120ZM92,88A28,28,0,1,0,64,60,28,28,0,0,0,92,88Zm0-40A12,12,0,1,1,80,60,12,12,0,0,1,92,48Zm72,40a28,28,0,1,0-28-28A28,28,0,0,0,164,88Zm0-40a12,12,0,1,1-12,12A12,12,0,0,1,164,48Zm23.12,100.86a35.3,35.3,0,0,1-16.87-21.14,44,44,0,0,0-84.5,0A35.25,35.25,0,0,1,69,148.82,40,40,0,0,0,88,224a39.48,39.48,0,0,0,15.52-3.13,64.09,64.09,0,0,1,48.87,0,40,40,0,0,0,34.73-72ZM168,208a24,24,0,0,1-9.45-1.93,80.14,80.14,0,0,0-61.19,0,24,24,0,0,1-20.71-43.26,51.22,51.22,0,0,0,24.46-30.67,28,28,0,0,1,53.78,0,51.27,51.27,0,0,0,24.53,30.71A24,24,0,0,1,168,208Z"/></symbol>
    <symbol id="i-doc" viewBox="0 0 256 256"><path d="M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z"/></symbol>
    <symbol id="i-chat" viewBox="0 0 256 256"><path d="M168,112a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,112Zm-8,24H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Zm72-8A104,104,0,0,1,79.12,219.82L45.07,231.17a16,16,0,0,1-20.24-20.24l11.35-34.05A104,104,0,1,1,232,128Zm-16,0A88,88,0,1,0,51.81,172.06a8,8,0,0,1,.66,6.54L40,216,77.4,203.53a7.85,7.85,0,0,1,2.53-.42,8,8,0,0,1,4,1.08A88,88,0,0,0,216,128Z"/></symbol>
    <symbol id="i-pay" viewBox="0 0 256 256"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm40-68a28,28,0,0,1-28,28h-4v8a8,8,0,0,1-16,0v-8H104a8,8,0,0,1,0-16h36a12,12,0,0,0,0-24H116a28,28,0,0,1,0-56h4V72a8,8,0,0,1,16,0v8h16a8,8,0,0,1,0,16H116a12,12,0,0,0,0,24h24A28,28,0,0,1,168,148Z"/></symbol>
    <symbol id="i-shield" viewBox="0 0 256 256"><path d="M208,40H48A16,16,0,0,0,32,56v56c0,52.72,25.52,84.67,46.93,102.19,23.06,18.86,46,25.26,47,25.53a8,8,0,0,0,4.2,0c1-.27,23.91-6.67,47-25.53C198.48,196.67,224,164.72,224,112V56A16,16,0,0,0,208,40Zm0,72c0,37.07-13.66,67.16-40.6,89.42A129.3,129.3,0,0,1,128,223.62a128.25,128.25,0,0,1-38.92-21.81C61.82,179.51,48,149.3,48,112l0-56,160,0ZM82.34,141.66a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32l-56,56a8,8,0,0,1-11.32,0Z"/></symbol>
    <symbol id="i-contract" viewBox="0 0 256 256"><path d="M232,168H63.86c2.66-5.24,5.33-10.63,8-16.11,15,1.65,32.58-8.78,52.66-31.14,5,13.46,14.45,30.93,30.58,31.25,9.06.18,18.11-5.2,27.42-16.37C189.31,143.75,203.3,152,232,152a8,8,0,0,0,0-16c-30.43,0-39.43-10.45-40-16.11a7.67,7.67,0,0,0-5.46-7.75,8.14,8.14,0,0,0-9.25,3.49c-12.07,18.54-19.38,20.43-21.92,20.37-8.26-.16-16.66-19.52-19.54-33.42a8,8,0,0,0-14.09-3.37C101.54,124.55,88,133.08,79.57,135.29,88.06,116.42,94.4,99.85,98.46,85.9c6.82-23.44,7.32-39.83,1.51-50.1-3-5.38-9.34-11.8-22.06-11.8C61.85,24,49.18,39.18,43.14,65.65c-3.59,15.71-4.18,33.21-1.62,48s7.87,25.55,15.59,31.94c-3.73,7.72-7.53,15.26-11.23,22.41H24a8,8,0,0,0,0,16H37.41c-11.32,21-20.12,35.64-20.26,35.88a8,8,0,1,0,13.71,8.24c.15-.26,11.27-18.79,24.7-44.12H232a8,8,0,0,0,0-16ZM58.74,69.21C62.72,51.74,70.43,40,77.91,40c5.33,0,7.1,1.86,8.13,3.67,3,5.33,6.52,24.19-21.66,86.39C56.12,118.78,53.31,93,58.74,69.21Z"/></symbol>
    <symbol id="i-group" viewBox="0 0 256 256"><path d="M244.8,150.4a8,8,0,0,1-11.2-1.6A51.6,51.6,0,0,0,192,128a8,8,0,0,1-7.37-4.89,8,8,0,0,1,0-6.22A8,8,0,0,1,192,112a24,24,0,1,0-23.24-30,8,8,0,1,1-15.5-4A40,40,0,1,1,219,117.51a67.94,67.94,0,0,1,27.43,21.68A8,8,0,0,1,244.8,150.4ZM190.92,212a8,8,0,1,1-13.84,8,57,57,0,0,0-98.16,0,8,8,0,1,1-13.84-8,72.06,72.06,0,0,1,33.74-29.92,48,48,0,1,1,58.36,0A72.06,72.06,0,0,1,190.92,212ZM128,176a32,32,0,1,0-32-32A32,32,0,0,0,128,176ZM72,120a8,8,0,0,0-8-8A24,24,0,1,1,87.24,82a8,8,0,1,0,15.5-4A40,40,0,1,0,37,117.51,67.94,67.94,0,0,0,9.6,139.19a8,8,0,1,0,12.8,9.61A51.6,51.6,0,0,1,64,128,8,8,0,0,0,72,120Z"/></symbol>
    <symbol id="i-ok" viewBox="0 0 256 256"><path d="M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z"/></symbol>
    <symbol id="i-miss" viewBox="0 0 256 256"><path d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"/></symbol>
    <symbol id="i-warn" viewBox="0 0 256 256"><path d="M236.8,188.09,149.35,36.22h0a24.76,24.76,0,0,0-42.7,0L19.2,188.09a23.51,23.51,0,0,0,0,23.72A24.35,24.35,0,0,0,40.55,224h174.9a24.35,24.35,0,0,0,21.33-12.19A23.51,23.51,0,0,0,236.8,188.09ZM222.93,203.8a8.5,8.5,0,0,1-7.48,4.2H40.55a8.5,8.5,0,0,1-7.48-4.2,7.59,7.59,0,0,1,0-7.72L120.52,44.21a8.75,8.75,0,0,1,15,0l87.45,151.87A7.59,7.59,0,0,1,222.93,203.8ZM120,144V104a8,8,0,0,1,16,0v40a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,180Z"/></symbol>
    <symbol id="i-none" viewBox="0 0 256 256"><path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128Z"/></symbol>
    <symbol id="i-arrow" viewBox="0 0 256 256"><path d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z"/></symbol>
  </defs>
</svg>


<div id="site-header"></div>
<script src="js/site-nav.js?v=13" defer></script>

<main id="main">
  <section class="v9-header shell">
    <p class="label">Calculadora</p>
    <h1 class="h1">Precios claros desde el comienzo.</h1>
    <p class="lead">Consulta el cargo de Lofti y cómo se calcula el monto para cada parte. Cambia el valor del arriendo para ver el desglose.</p>
  </section>

  <section class="shell" style="padding-top:0">
    <div class="v9-cards" style="margin-top:0">
      <div class="v9-card">
        <h3>Tarifa Lofti</h3>
        <div style="display:grid;gap:12px;font-size:.9375rem;color:var(--muted)">
          <p><strong style="color:var(--ink)">Para quien arrienda</strong><br>$10.000 CLP/mes, cobrado junto con la renta.</p>
          <p><strong style="color:var(--ink)">Para quien publica</strong><br>$10.000 CLP/mes, descontado de la renta recibida.</p>
          <p style="font-size:.875rem;border-top:1px dashed var(--line);padding-top:12px">Tarifa fija por contrato activo. No depende del monto de la renta.</p>
        </div>
      </div>
      <div class="v9-card v9-card--active">
        <h3>Calcula tu arriendo</h3>
        <form onsubmit="return false" style="display:grid;gap:16px">
          <div>
            <label for="renta" style="display:block;font:500 .875rem/1.3 var(--sans);margin-bottom:6px">Renta mensual (CLP)</label>
            <input type="text" id="renta" inputmode="numeric" value="600.000" autocomplete="off" style="width:100%;padding:12px 16px;border:1px solid var(--line);border-radius:8px;font:400 1.125rem/1.3 var(--mono);background:var(--surface)">
            <p id="renta-err" role="alert" style="color:var(--danger);font-size:.8125rem;min-height:1.2em;margin-top:4px"></p>
          </div>
          <fieldset style="border:none;padding:0;margin:0;display:flex;gap:16px">
            <legend class="sr-only">Medio de pago</legend>
            <label style="display:flex;align-items:center;gap:6px;font-size:.9375rem;cursor:pointer"><input type="radio" name="method" value="debit" checked> Débito (1,30%+IVA)</label>
            <label style="display:flex;align-items:center;gap:6px;font-size:.9375rem;cursor:pointer"><input type="radio" name="method" value="credit"> Crédito (1,60%+IVA)</label>
          </fieldset>
        </form>
        <div aria-live="polite" style="display:grid;gap:8px;padding-top:16px;border-top:1px solid var(--line)">
          <div style="display:flex;justify-content:space-between;font-size:.9375rem"><span>Pago mensual del arrendatario</span><strong id="o1" class="mono">$610.000</strong></div>
          <div style="display:flex;justify-content:space-between;font-size:.9375rem;color:var(--muted)"><span>Cargo Lofti arrendatario</span><span class="mono">$10.000</span></div>
          <div style="display:flex;justify-content:space-between;font-size:.9375rem;color:var(--muted)"><span>Cargo Lofti propietario</span><span class="mono">$10.000</span></div>
          <div style="display:flex;justify-content:space-between;font-size:.9375rem;color:var(--muted)"><span>Costo pasarela Venti (referencial)</span><strong id="o-venti" class="mono">$9.282</strong></div>
          <div style="display:flex;justify-content:space-between;font-size:1.0625rem;padding-top:8px;border-top:1px dashed var(--line)"><span><strong>Neto estimado al propietario</strong></span><strong id="o2" class="mono" style="color:var(--brand)">$580.718</strong></div>
          <p style="font-size:.8125rem;color:var(--muted);margin-top:8px">Comisión Venti es referencial (sobre renta, confirmar base y condiciones reales). Lofti no cobra ni retiene comisión Venti. Los gastos comunes y servicios básicos se pagan aparte.</p>
        </div>
      </div>
    </div>
  </section>
</main>

<footer>
  <div class="shell">
    <div class="fgrid">
      <div>
        <a class="brand" href="index.html" aria-label="Lofti, volver arriba"><img class="logo" src="img/principal.png" alt="Lofti" width="74" height="30"></a>
        <p class="mission">Encontrar hogar debería ser más fácil. Vivir juntos también.</p>
      </div>
      <div><h3 class="label">Navegación</h3><ul><li><a href="como-funciona.html">Qué es Lofti</a></li><li><a href="como-funciona.html#como-funciona">Cómo funciona</a></li><li><a href="companeros.html">Compatibilidad</a></li><li><a href="companeros.html#amigos">Buscar con amigos</a></li><li><a href="como-funciona.html#dueños">Para dueños</a></li><li><a href="#precios">Precios</a></li><li><a href="preguntas.html">Preguntas</a></li></ul></div>
      <div><h3 class="label">Legal</h3><ul><li>Términos y condiciones <span class="soon">Próximamente</span></li><li>Política de privacidad <span class="soon">Próximamente</span></li><li>Política de pagos y garantía <span class="soon">Próximamente</span></li></ul></div>
      <div><h3 class="label">Contacto</h3><ul><li>soporte@lofti.cl</li><li>WhatsApp +56 9 XXXX XXXX</li><li><a href="https://instagram.com/lofti.cl">Instagram @lofti.cl</a></li></ul></div>
    </div>
    <img class="skyline" src="img/santiago-skyline.webp" alt="Silueta de Santiago con la cordillera de los Andes" loading="lazy" width="1200" height="300">
    <div class="legal"><span>© 2026 Lofti</span><span>Santiago de Chile</span></div>
  </div>
</footer>


<script src="js/analytics.js"></script>
<script src="js/hero-gradient.js"></script>
<script src="js/faq-animation.js"></script>
<script src="js/role-selector.js"></script>
<script src="js/auth-registration.js"></script>
<script src="js/property-explorer.js"></script>
<script src="js/modal-trap.js"></script>
<div class="kyc-ov" id="kyc-ov" hidden role="dialog" aria-modal="true" aria-labelledby="kyc-h">
  <div class="kyc-modal" style="position:relative">
    <button type="button" class="kyc-x" id="kyc-x" aria-label="Cerrar">&#x2715;</button>
    <div class="kyc-head">
      <span class="label">Verificación de identidad</span>
      <span class="kyc-demo">Demostración · no ingreses datos reales</span>
      <h3 id="kyc-h">Verifícate para hablar con el dueño</h3>
      <p id="kyc-sub">Antes de abrir el chat, Lofti verificará tu identidad. El dueño también pasará por verificación. Funcionalidad en desarrollo.</p>
    </div>
    <div class="kyc-body" id="kyc-body"></div>
  </div>
</div>
<script src="js/kyc-modal.js"></script>
<script src="js/payment-sim.js"></script>
<div class="kyc-ov" id="prop-ov" hidden role="dialog" aria-modal="true" aria-labelledby="prop-h">
  <div class="kyc-modal" style="position:relative;overflow:hidden">
    <button type="button" class="kyc-x" id="prop-x" aria-label="Cerrar">&#x2715;</button>
    <div id="prop-body"></div>
  </div>
</div>
<script src="js/property-detail.js"></script>
<script src="js/path-cards.js"></script>
<div class="kyc-ov" id="proc-ov" hidden role="dialog" aria-modal="true" aria-labelledby="proc-h">
  <div class="kyc-modal proc-modal" style="position:relative">
    <button type="button" class="kyc-x" id="proc-x" aria-label="Cerrar">&#x2715;</button>
    <div class="proc-head">
      <div class="proc-role" id="proc-role"></div>
      <ol class="proc-steps" id="proc-stepbar"></ol>
    </div>
    <div class="proc-body" id="proc-body"></div>
  </div>
</div>
<script src="js/process-flow.js"></script>
<script type="module" src="js/pricing-ui.js"></script>
</body>
</html>
```

## `respaldo.html`
```html
﻿<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" type="image/png" href="img/img_0.png">
<title>Respaldo | Lofti</title>
<meta name="description" content="Contrato digital, condiciones documentadas, pagos con Venti y privacidad.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap"></noscript>
<link rel="stylesheet" href="styles.css">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://tile.openstreetmap.de; connect-src 'self' http://localhost:3000; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'">
</head>
<body>
<a href="#main" class="skip-link">Ir al contenido</a>

<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <symbol id="i-key" viewBox="0 0 256 256"><path d="M216.57,39.43A80,80,0,0,0,83.91,120.78L28.69,176A15.86,15.86,0,0,0,24,187.31V216a16,16,0,0,0,16,16H72a8,8,0,0,0,8-8V208H96a8,8,0,0,0,8-8V184h16a8,8,0,0,0,5.66-2.34l9.56-9.57A79.73,79.73,0,0,0,160,176h.1A80,80,0,0,0,216.57,39.43ZM224,98.1c-1.09,34.09-29.75,61.86-63.89,61.9H160a63.7,63.7,0,0,1-23.65-4.51,8,8,0,0,0-8.84,1.68L116.69,168H96a8,8,0,0,0-8,8v16H72a8,8,0,0,0-8,8v16H40V187.31l58.83-58.82a8,8,0,0,0,1.68-8.84A63.72,63.72,0,0,1,96,95.92c0-34.14,27.81-62.8,61.9-63.89A64,64,0,0,1,224,98.1ZM192,76a12,12,0,1,1-12-12A12,12,0,0,1,192,76Z"/></symbol>
    <symbol id="i-house" viewBox="0 0 256 256"><path d="M219.31,108.68l-80-80a16,16,0,0,0-22.62,0l-80,80A15.87,15.87,0,0,0,32,120v96a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V160h32v56a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V120A15.87,15.87,0,0,0,219.31,108.68ZM208,208H160V152a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8v56H48V120l80-80,80,80Z"/></symbol>
    <symbol id="i-window" viewBox="0 0 256 256"><path d="M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,160H40V56H216V200ZM80,84A12,12,0,1,1,68,72,12,12,0,0,1,80,84Zm40,0a12,12,0,1,1-12-12A12,12,0,0,1,120,84Z"/></symbol>
    <symbol id="i-bed" viewBox="0 0 256 256"><path d="M216,72H32V48a8,8,0,0,0-16,0V208a8,8,0,0,0,16,0V176H240v32a8,8,0,0,0,16,0V112A40,40,0,0,0,216,72ZM32,88h72v72H32Zm88,72V88h96a24,24,0,0,1,24,24v48Z"/></symbol>
    <symbol id="i-sofa" viewBox="0 0 256 256"><path d="M240,106.17V72a16,16,0,0,0-16-16H32A16,16,0,0,0,16,72v34.17A16,16,0,0,0,8,120v48a16,16,0,0,0,16,16h8v16a8,8,0,0,0,16,0V184H208v16a8,8,0,0,0,16,0V184h8a16,16,0,0,0,16-16V120A16,16,0,0,0,240,106.17ZM224,104h-8a16,16,0,0,0-16,16v16H136V72h88ZM120,72v64H56V120a16,16,0,0,0-16-16H32V72Zm112,96H24V120H40v24a8,8,0,0,0,8,8H208a8,8,0,0,0,8-8V120h16Z"/></symbol>
    <symbol id="i-door" viewBox="0 0 256 256"><path d="M232,216H208V40a16,16,0,0,0-16-16H64A16,16,0,0,0,48,40V216H24a8,8,0,0,0,0,16H232a8,8,0,0,0,0-16ZM64,40H192V216H64Zm104,92a12,12,0,1,1-12-12A12,12,0,0,1,168,132Z"/></symbol>
    <symbol id="i-pet" viewBox="0 0 256 256"><path d="M212,80a28,28,0,1,0,28,28A28,28,0,0,0,212,80Zm0,40a12,12,0,1,1,12-12A12,12,0,0,1,212,120ZM72,108a28,28,0,1,0-28,28A28,28,0,0,0,72,108ZM44,120a12,12,0,1,1,12-12A12,12,0,0,1,44,120ZM92,88A28,28,0,1,0,64,60,28,28,0,0,0,92,88Zm0-40A12,12,0,1,1,80,60,12,12,0,0,1,92,48Zm72,40a28,28,0,1,0-28-28A28,28,0,0,0,164,88Zm0-40a12,12,0,1,1-12,12A12,12,0,0,1,164,48Zm23.12,100.86a35.3,35.3,0,0,1-16.87-21.14,44,44,0,0,0-84.5,0A35.25,35.25,0,0,1,69,148.82,40,40,0,0,0,88,224a39.48,39.48,0,0,0,15.52-3.13,64.09,64.09,0,0,1,48.87,0,40,40,0,0,0,34.73-72ZM168,208a24,24,0,0,1-9.45-1.93,80.14,80.14,0,0,0-61.19,0,24,24,0,0,1-20.71-43.26,51.22,51.22,0,0,0,24.46-30.67,28,28,0,0,1,53.78,0,51.27,51.27,0,0,0,24.53,30.71A24,24,0,0,1,168,208Z"/></symbol>
    <symbol id="i-doc" viewBox="0 0 256 256"><path d="M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z"/></symbol>
    <symbol id="i-chat" viewBox="0 0 256 256"><path d="M168,112a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,112Zm-8,24H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Zm72-8A104,104,0,0,1,79.12,219.82L45.07,231.17a16,16,0,0,1-20.24-20.24l11.35-34.05A104,104,0,1,1,232,128Zm-16,0A88,88,0,1,0,51.81,172.06a8,8,0,0,1,.66,6.54L40,216,77.4,203.53a7.85,7.85,0,0,1,2.53-.42,8,8,0,0,1,4,1.08A88,88,0,0,0,216,128Z"/></symbol>
    <symbol id="i-pay" viewBox="0 0 256 256"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm40-68a28,28,0,0,1-28,28h-4v8a8,8,0,0,1-16,0v-8H104a8,8,0,0,1,0-16h36a12,12,0,0,0,0-24H116a28,28,0,0,1,0-56h4V72a8,8,0,0,1,16,0v8h16a8,8,0,0,1,0,16H116a12,12,0,0,0,0,24h24A28,28,0,0,1,168,148Z"/></symbol>
    <symbol id="i-shield" viewBox="0 0 256 256"><path d="M208,40H48A16,16,0,0,0,32,56v56c0,52.72,25.52,84.67,46.93,102.19,23.06,18.86,46,25.26,47,25.53a8,8,0,0,0,4.2,0c1-.27,23.91-6.67,47-25.53C198.48,196.67,224,164.72,224,112V56A16,16,0,0,0,208,40Zm0,72c0,37.07-13.66,67.16-40.6,89.42A129.3,129.3,0,0,1,128,223.62a128.25,128.25,0,0,1-38.92-21.81C61.82,179.51,48,149.3,48,112l0-56,160,0ZM82.34,141.66a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32l-56,56a8,8,0,0,1-11.32,0Z"/></symbol>
    <symbol id="i-contract" viewBox="0 0 256 256"><path d="M232,168H63.86c2.66-5.24,5.33-10.63,8-16.11,15,1.65,32.58-8.78,52.66-31.14,5,13.46,14.45,30.93,30.58,31.25,9.06.18,18.11-5.2,27.42-16.37C189.31,143.75,203.3,152,232,152a8,8,0,0,0,0-16c-30.43,0-39.43-10.45-40-16.11a7.67,7.67,0,0,0-5.46-7.75,8.14,8.14,0,0,0-9.25,3.49c-12.07,18.54-19.38,20.43-21.92,20.37-8.26-.16-16.66-19.52-19.54-33.42a8,8,0,0,0-14.09-3.37C101.54,124.55,88,133.08,79.57,135.29,88.06,116.42,94.4,99.85,98.46,85.9c6.82-23.44,7.32-39.83,1.51-50.1-3-5.38-9.34-11.8-22.06-11.8C61.85,24,49.18,39.18,43.14,65.65c-3.59,15.71-4.18,33.21-1.62,48s7.87,25.55,15.59,31.94c-3.73,7.72-7.53,15.26-11.23,22.41H24a8,8,0,0,0,0,16H37.41c-11.32,21-20.12,35.64-20.26,35.88a8,8,0,1,0,13.71,8.24c.15-.26,11.27-18.79,24.7-44.12H232a8,8,0,0,0,0-16ZM58.74,69.21C62.72,51.74,70.43,40,77.91,40c5.33,0,7.1,1.86,8.13,3.67,3,5.33,6.52,24.19-21.66,86.39C56.12,118.78,53.31,93,58.74,69.21Z"/></symbol>
    <symbol id="i-group" viewBox="0 0 256 256"><path d="M244.8,150.4a8,8,0,0,1-11.2-1.6A51.6,51.6,0,0,0,192,128a8,8,0,0,1-7.37-4.89,8,8,0,0,1,0-6.22A8,8,0,0,1,192,112a24,24,0,1,0-23.24-30,8,8,0,1,1-15.5-4A40,40,0,1,1,219,117.51a67.94,67.94,0,0,1,27.43,21.68A8,8,0,0,1,244.8,150.4ZM190.92,212a8,8,0,1,1-13.84,8,57,57,0,0,0-98.16,0,8,8,0,1,1-13.84-8,72.06,72.06,0,0,1,33.74-29.92,48,48,0,1,1,58.36,0A72.06,72.06,0,0,1,190.92,212ZM128,176a32,32,0,1,0-32-32A32,32,0,0,0,128,176ZM72,120a8,8,0,0,0-8-8A24,24,0,1,1,87.24,82a8,8,0,1,0,15.5-4A40,40,0,1,0,37,117.51,67.94,67.94,0,0,0,9.6,139.19a8,8,0,1,0,12.8,9.61A51.6,51.6,0,0,1,64,128,8,8,0,0,0,72,120Z"/></symbol>
    <symbol id="i-ok" viewBox="0 0 256 256"><path d="M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z"/></symbol>
    <symbol id="i-miss" viewBox="0 0 256 256"><path d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"/></symbol>
    <symbol id="i-warn" viewBox="0 0 256 256"><path d="M236.8,188.09,149.35,36.22h0a24.76,24.76,0,0,0-42.7,0L19.2,188.09a23.51,23.51,0,0,0,0,23.72A24.35,24.35,0,0,0,40.55,224h174.9a24.35,24.35,0,0,0,21.33-12.19A23.51,23.51,0,0,0,236.8,188.09ZM222.93,203.8a8.5,8.5,0,0,1-7.48,4.2H40.55a8.5,8.5,0,0,1-7.48-4.2,7.59,7.59,0,0,1,0-7.72L120.52,44.21a8.75,8.75,0,0,1,15,0l87.45,151.87A7.59,7.59,0,0,1,222.93,203.8ZM120,144V104a8,8,0,0,1,16,0v40a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,180Z"/></symbol>
    <symbol id="i-none" viewBox="0 0 256 256"><path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128Z"/></symbol>
    <symbol id="i-arrow" viewBox="0 0 256 256"><path d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z"/></symbol>
  </defs>
</svg>


<div id="site-header"></div>
<script src="js/site-nav.js?v=13" defer></script>

<main id="main">
  <section class="v9-header shell">
    <p class="label">Confianza</p>
    <h1 class="h1">Acuerdos claros para ambas partes.</h1>
    <p class="lead">Antes de arrendar, es importante saber con quién estás tratando, qué se acordó y dónde quedan los documentos.</p>
  </section>

  <section class="shell" style="padding-top:0">
    <div class="lofti-editorial" style="margin-bottom:clamp(32px,5vw,56px)">
      <div class="lofti-editorial__copy">
        <div class="v9-cards v9-cards--3" style="grid-template-columns:1fr">
          <div class="v9-card">
            <h3>Verificación</h3>
            <p>Conoce qué antecedentes se solicitan y con qué finalidad. Cada persona decide qué autoriza compartir.</p>
            <a class="btn btn-outline-brand" href="#verificacion">Ver detalles</a>
          </div>
          <div class="v9-card v9-card--active">
            <h3>Contrato digital</h3>
            <p>Revisa las condiciones acordadas y conserva una copia. Los requisitos y la forma de firma dependen del documento y de las normas aplicables.</p>
            <a class="btn btn-brand" href="#contrato">Ver detalles</a>
          </div>
          <div class="v9-card">
            <h3>Pagos</h3>
            <p>Cuando el servicio esté habilitado, el medio de pago se identificará antes de confirmar la operación. Lofti no retiene garantías.</p>
            <a class="btn btn-outline-brand" href="#pagos">Ver detalles</a>
          </div>
        </div>
      </div>
      <div class="lofti-editorial__visual">
        <img src="img/lofti-editorial/contrato_digital_en_casa.png"
             alt="Persona revisando un contrato digital desde su hogar"
             width="1122" height="1402" loading="lazy">
      </div>
    </div>
  </section>
</main>

<footer>
  <div class="shell">
    <div class="fgrid">
      <div>
        <a class="brand" href="index.html" aria-label="Lofti, volver arriba"><img class="logo" src="img/principal.png" alt="Lofti" width="74" height="30"></a>
        <p class="mission">Encontrar hogar debería ser más fácil. Vivir juntos también.</p>
      </div>
      <div><h3 class="label">Navegación</h3><ul><li><a href="como-funciona.html">Qué es Lofti</a></li><li><a href="como-funciona.html#como-funciona">Cómo funciona</a></li><li><a href="companeros.html">Compatibilidad</a></li><li><a href="companeros.html#amigos">Buscar con amigos</a></li><li><a href="como-funciona.html#dueños">Para dueños</a></li><li><a href="precios.html">Precios</a></li><li><a href="preguntas.html">Preguntas</a></li></ul></div>
      <div><h3 class="label">Legal</h3><ul><li>Términos y condiciones <span class="soon">Próximamente</span></li><li>Política de privacidad <span class="soon">Próximamente</span></li><li>Política de pagos y garantía <span class="soon">Próximamente</span></li></ul></div>
      <div><h3 class="label">Contacto</h3><ul><li>soporte@lofti.cl</li><li>WhatsApp +56 9 XXXX XXXX</li><li><a href="https://instagram.com/lofti.cl">Instagram @lofti.cl</a></li></ul></div>
    </div>
    <img class="skyline" src="img/santiago-skyline.webp" alt="Silueta de Santiago con la cordillera de los Andes" loading="lazy" width="1200" height="300">
    <div class="legal"><span>© 2026 Lofti</span><span>Santiago de Chile</span></div>
  </div>
</footer>


<script src="js/analytics.js"></script>
<script src="js/hero-gradient.js"></script>
<script src="js/faq-animation.js"></script>
<script src="js/role-selector.js"></script>
<script src="js/calculator-inline.js"></script>
<script src="js/auth-registration.js"></script>
<script src="js/property-explorer.js"></script>
<script src="js/modal-trap.js"></script>
<div class="kyc-ov" id="kyc-ov" hidden role="dialog" aria-modal="true" aria-labelledby="kyc-h">
  <div class="kyc-modal" style="position:relative">
    <button type="button" class="kyc-x" id="kyc-x" aria-label="Cerrar">&#x2715;</button>
    <div class="kyc-head">
      <span class="label">Verificación de identidad</span>
      <span class="kyc-demo">Demostración · no ingreses datos reales</span>
      <h3 id="kyc-h">Verifícate para hablar con el dueño</h3>
      <p id="kyc-sub">Antes de abrir el chat, Lofti verificará tu identidad. El dueño también pasará por verificación. Funcionalidad en desarrollo.</p>
    </div>
    <div class="kyc-body" id="kyc-body"></div>
  </div>
</div>
<script src="js/kyc-modal.js"></script>
<script src="js/payment-sim.js"></script>
<div class="kyc-ov" id="prop-ov" hidden role="dialog" aria-modal="true" aria-labelledby="prop-h">
  <div class="kyc-modal" style="position:relative;overflow:hidden">
    <button type="button" class="kyc-x" id="prop-x" aria-label="Cerrar">&#x2715;</button>
    <div id="prop-body"></div>
  </div>
</div>
<script src="js/property-detail.js"></script>
<script src="js/path-cards.js"></script>
<div class="kyc-ov" id="proc-ov" hidden role="dialog" aria-modal="true" aria-labelledby="proc-h">
  <div class="kyc-modal proc-modal" style="position:relative">
    <button type="button" class="kyc-x" id="proc-x" aria-label="Cerrar">&#x2715;</button>
    <div class="proc-head">
      <div class="proc-role" id="proc-role"></div>
      <ol class="proc-steps" id="proc-stepbar"></ol>
    </div>
    <div class="proc-body" id="proc-body"></div>
  </div>
</div>
<script src="js/process-flow.js"></script>
<p class="shell" style="margin-top:24px;font:400 .8125rem/1.5 var(--sans);color:var(--muted);max-width:60ch">Los procesos que aparecen como demostración no reemplazan firmas, pagos ni verificaciones reales.</p>
</body>
</html>
```

## `preguntas.html`
```html
﻿<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" type="image/png" href="img/img_0.png">
<title>Preguntas | Lofti</title>
<meta name="description" content="Preguntas frecuentes sobre Lofti y cómo registrarte.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap"></noscript>
<link rel="stylesheet" href="styles.css">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://tile.openstreetmap.de; connect-src 'self' http://localhost:3000; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'">
</head>
<body>
<a href="#main" class="skip-link">Ir al contenido</a>

<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <symbol id="i-key" viewBox="0 0 256 256"><path d="M216.57,39.43A80,80,0,0,0,83.91,120.78L28.69,176A15.86,15.86,0,0,0,24,187.31V216a16,16,0,0,0,16,16H72a8,8,0,0,0,8-8V208H96a8,8,0,0,0,8-8V184h16a8,8,0,0,0,5.66-2.34l9.56-9.57A79.73,79.73,0,0,0,160,176h.1A80,80,0,0,0,216.57,39.43ZM224,98.1c-1.09,34.09-29.75,61.86-63.89,61.9H160a63.7,63.7,0,0,1-23.65-4.51,8,8,0,0,0-8.84,1.68L116.69,168H96a8,8,0,0,0-8,8v16H72a8,8,0,0,0-8,8v16H40V187.31l58.83-58.82a8,8,0,0,0,1.68-8.84A63.72,63.72,0,0,1,96,95.92c0-34.14,27.81-62.8,61.9-63.89A64,64,0,0,1,224,98.1ZM192,76a12,12,0,1,1-12-12A12,12,0,0,1,192,76Z"/></symbol>
    <symbol id="i-house" viewBox="0 0 256 256"><path d="M219.31,108.68l-80-80a16,16,0,0,0-22.62,0l-80,80A15.87,15.87,0,0,0,32,120v96a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V160h32v56a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V120A15.87,15.87,0,0,0,219.31,108.68ZM208,208H160V152a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8v56H48V120l80-80,80,80Z"/></symbol>
    <symbol id="i-window" viewBox="0 0 256 256"><path d="M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,160H40V56H216V200ZM80,84A12,12,0,1,1,68,72,12,12,0,0,1,80,84Zm40,0a12,12,0,1,1-12-12A12,12,0,0,1,120,84Z"/></symbol>
    <symbol id="i-bed" viewBox="0 0 256 256"><path d="M216,72H32V48a8,8,0,0,0-16,0V208a8,8,0,0,0,16,0V176H240v32a8,8,0,0,0,16,0V112A40,40,0,0,0,216,72ZM32,88h72v72H32Zm88,72V88h96a24,24,0,0,1,24,24v48Z"/></symbol>
    <symbol id="i-sofa" viewBox="0 0 256 256"><path d="M240,106.17V72a16,16,0,0,0-16-16H32A16,16,0,0,0,16,72v34.17A16,16,0,0,0,8,120v48a16,16,0,0,0,16,16h8v16a8,8,0,0,0,16,0V184H208v16a8,8,0,0,0,16,0V184h8a16,16,0,0,0,16-16V120A16,16,0,0,0,240,106.17ZM224,104h-8a16,16,0,0,0-16,16v16H136V72h88ZM120,72v64H56V120a16,16,0,0,0-16-16H32V72Zm112,96H24V120H40v24a8,8,0,0,0,8,8H208a8,8,0,0,0,8-8V120h16Z"/></symbol>
    <symbol id="i-door" viewBox="0 0 256 256"><path d="M232,216H208V40a16,16,0,0,0-16-16H64A16,16,0,0,0,48,40V216H24a8,8,0,0,0,0,16H232a8,8,0,0,0,0-16ZM64,40H192V216H64Zm104,92a12,12,0,1,1-12-12A12,12,0,0,1,168,132Z"/></symbol>
    <symbol id="i-pet" viewBox="0 0 256 256"><path d="M212,80a28,28,0,1,0,28,28A28,28,0,0,0,212,80Zm0,40a12,12,0,1,1,12-12A12,12,0,0,1,212,120ZM72,108a28,28,0,1,0-28,28A28,28,0,0,0,72,108ZM44,120a12,12,0,1,1,12-12A12,12,0,0,1,44,120ZM92,88A28,28,0,1,0,64,60,28,28,0,0,0,92,88Zm0-40A12,12,0,1,1,80,60,12,12,0,0,1,92,48Zm72,40a28,28,0,1,0-28-28A28,28,0,0,0,164,88Zm0-40a12,12,0,1,1-12,12A12,12,0,0,1,164,48Zm23.12,100.86a35.3,35.3,0,0,1-16.87-21.14,44,44,0,0,0-84.5,0A35.25,35.25,0,0,1,69,148.82,40,40,0,0,0,88,224a39.48,39.48,0,0,0,15.52-3.13,64.09,64.09,0,0,1,48.87,0,40,40,0,0,0,34.73-72ZM168,208a24,24,0,0,1-9.45-1.93,80.14,80.14,0,0,0-61.19,0,24,24,0,0,1-20.71-43.26,51.22,51.22,0,0,0,24.46-30.67,28,28,0,0,1,53.78,0,51.27,51.27,0,0,0,24.53,30.71A24,24,0,0,1,168,208Z"/></symbol>
    <symbol id="i-doc" viewBox="0 0 256 256"><path d="M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z"/></symbol>
    <symbol id="i-chat" viewBox="0 0 256 256"><path d="M168,112a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,112Zm-8,24H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Zm72-8A104,104,0,0,1,79.12,219.82L45.07,231.17a16,16,0,0,1-20.24-20.24l11.35-34.05A104,104,0,1,1,232,128Zm-16,0A88,88,0,1,0,51.81,172.06a8,8,0,0,1,.66,6.54L40,216,77.4,203.53a7.85,7.85,0,0,1,2.53-.42,8,8,0,0,1,4,1.08A88,88,0,0,0,216,128Z"/></symbol>
    <symbol id="i-pay" viewBox="0 0 256 256"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm40-68a28,28,0,0,1-28,28h-4v8a8,8,0,0,1-16,0v-8H104a8,8,0,0,1,0-16h36a12,12,0,0,0,0-24H116a28,28,0,0,1,0-56h4V72a8,8,0,0,1,16,0v8h16a8,8,0,0,1,0,16H116a12,12,0,0,0,0,24h24A28,28,0,0,1,168,148Z"/></symbol>
    <symbol id="i-shield" viewBox="0 0 256 256"><path d="M208,40H48A16,16,0,0,0,32,56v56c0,52.72,25.52,84.67,46.93,102.19,23.06,18.86,46,25.26,47,25.53a8,8,0,0,0,4.2,0c1-.27,23.91-6.67,47-25.53C198.48,196.67,224,164.72,224,112V56A16,16,0,0,0,208,40Zm0,72c0,37.07-13.66,67.16-40.6,89.42A129.3,129.3,0,0,1,128,223.62a128.25,128.25,0,0,1-38.92-21.81C61.82,179.51,48,149.3,48,112l0-56,160,0ZM82.34,141.66a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32l-56,56a8,8,0,0,1-11.32,0Z"/></symbol>
    <symbol id="i-contract" viewBox="0 0 256 256"><path d="M232,168H63.86c2.66-5.24,5.33-10.63,8-16.11,15,1.65,32.58-8.78,52.66-31.14,5,13.46,14.45,30.93,30.58,31.25,9.06.18,18.11-5.2,27.42-16.37C189.31,143.75,203.3,152,232,152a8,8,0,0,0,0-16c-30.43,0-39.43-10.45-40-16.11a7.67,7.67,0,0,0-5.46-7.75,8.14,8.14,0,0,0-9.25,3.49c-12.07,18.54-19.38,20.43-21.92,20.37-8.26-.16-16.66-19.52-19.54-33.42a8,8,0,0,0-14.09-3.37C101.54,124.55,88,133.08,79.57,135.29,88.06,116.42,94.4,99.85,98.46,85.9c6.82-23.44,7.32-39.83,1.51-50.1-3-5.38-9.34-11.8-22.06-11.8C61.85,24,49.18,39.18,43.14,65.65c-3.59,15.71-4.18,33.21-1.62,48s7.87,25.55,15.59,31.94c-3.73,7.72-7.53,15.26-11.23,22.41H24a8,8,0,0,0,0,16H37.41c-11.32,21-20.12,35.64-20.26,35.88a8,8,0,1,0,13.71,8.24c.15-.26,11.27-18.79,24.7-44.12H232a8,8,0,0,0,0-16ZM58.74,69.21C62.72,51.74,70.43,40,77.91,40c5.33,0,7.1,1.86,8.13,3.67,3,5.33,6.52,24.19-21.66,86.39C56.12,118.78,53.31,93,58.74,69.21Z"/></symbol>
    <symbol id="i-group" viewBox="0 0 256 256"><path d="M244.8,150.4a8,8,0,0,1-11.2-1.6A51.6,51.6,0,0,0,192,128a8,8,0,0,1-7.37-4.89,8,8,0,0,1,0-6.22A8,8,0,0,1,192,112a24,24,0,1,0-23.24-30,8,8,0,1,1-15.5-4A40,40,0,1,1,219,117.51a67.94,67.94,0,0,1,27.43,21.68A8,8,0,0,1,244.8,150.4ZM190.92,212a8,8,0,1,1-13.84,8,57,57,0,0,0-98.16,0,8,8,0,1,1-13.84-8,72.06,72.06,0,0,1,33.74-29.92,48,48,0,1,1,58.36,0A72.06,72.06,0,0,1,190.92,212ZM128,176a32,32,0,1,0-32-32A32,32,0,0,0,128,176ZM72,120a8,8,0,0,0-8-8A24,24,0,1,1,87.24,82a8,8,0,1,0,15.5-4A40,40,0,1,0,37,117.51,67.94,67.94,0,0,0,9.6,139.19a8,8,0,1,0,12.8,9.61A51.6,51.6,0,0,1,64,128,8,8,0,0,0,72,120Z"/></symbol>
    <symbol id="i-ok" viewBox="0 0 256 256"><path d="M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z"/></symbol>
    <symbol id="i-miss" viewBox="0 0 256 256"><path d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"/></symbol>
    <symbol id="i-warn" viewBox="0 0 256 256"><path d="M236.8,188.09,149.35,36.22h0a24.76,24.76,0,0,0-42.7,0L19.2,188.09a23.51,23.51,0,0,0,0,23.72A24.35,24.35,0,0,0,40.55,224h174.9a24.35,24.35,0,0,0,21.33-12.19A23.51,23.51,0,0,0,236.8,188.09ZM222.93,203.8a8.5,8.5,0,0,1-7.48,4.2H40.55a8.5,8.5,0,0,1-7.48-4.2,7.59,7.59,0,0,1,0-7.72L120.52,44.21a8.75,8.75,0,0,1,15,0l87.45,151.87A7.59,7.59,0,0,1,222.93,203.8ZM120,144V104a8,8,0,0,1,16,0v40a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,180Z"/></symbol>
    <symbol id="i-none" viewBox="0 0 256 256"><path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128Z"/></symbol>
    <symbol id="i-arrow" viewBox="0 0 256 256"><path d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z"/></symbol>
  </defs>
</svg>


<div id="site-header"></div>
<script src="js/site-nav.js?v=13" defer></script>

<main id="main">
  <section class="v9-header shell">
    <p class="label">Ayuda</p>
    <h1 class="h1">Resolvemos tus dudas.</h1>
    <p class="lead">Encuentra respuestas sobre búsquedas, contratos, pagos y convivencia. Si necesitas más detalle, abre cada pregunta.</p>
  </section>

  <section class="shell" style="padding-top:0">
    <div class="faq-legal" id="faq-list">

      <details>
        <summary>¿Cómo puedo postular a una vivienda?</summary>
        <div class="faq-body">
          <p>Explora las viviendas disponibles en la sección de búsqueda. Cuando encuentres una que te interese, haz clic en «Postular» y completa tu perfil con los datos solicitados. El propietario revisará tu postulación y te responderá a través de la plataforma.</p>
        </div>
      </details>

      <details>
        <summary>¿Cuánto cuesta usar Lofti?</summary>
        <div class="faq-body">
          <p>Lofti cobra $10.000 CLP mensuales al arrendatario y $10.000 CLP mensuales al arrendador por cada contrato activo. La comisión de Venti (pasarela de pago) es un cargo separado que paga el propietario: 1,30 %+IVA para débito o 1,60 %+IVA para crédito, calculado sobre la renta. Lofti no retiene ni custodia fondos de garantía.</p>
        </div>
      </details>

      <details>
        <summary>¿Cómo se procesan los pagos?</summary>
        <div class="faq-body">
          <p>Los pagos se procesarán a través de Venti, una pasarela de pago independiente. Lofti no procesa pagos directamente ni retiene fondos. La integración con Venti estará habilitada cuando se cuente con contrato y credenciales validadas. Mientras tanto, la demostración simula el flujo sin realizar cobros reales.</p>
        </div>
      </details>

      <details>
        <summary>¿Tengo que subir mis documentos en cada postulación?</summary>
        <div class="faq-body">
          <p class="faq-brief">La propuesta de Lofti es que puedas aportar tus antecedentes una vez y reutilizarlos en distintas postulaciones, siempre que estén vigentes y tú autorices cada uso.</p>
          <p class="faq-sub">Qué resguarda tu información</p>
          <p>La plataforma debe informar qué documentos solicita, para qué finalidad, quién puede consultarlos, durante cuánto tiempo se almacenan y cómo puedes ejercer tus derechos. Documentos financieros o de identidad no deben mostrarse públicamente.</p>
          <p class="faq-sub">Base legal</p>
          <p><a href="https://www.bcn.cl/leychile/Navegar?dt=open&idLey=19628" target="_blank" rel="noopener noreferrer">Ley N.º 19.628 sobre protección de la vida privada</a> (vigente al 30-11-2026). <a href="https://www.bcn.cl/leychile/Navegar/imprimir?idNorma=1209272" target="_blank" rel="noopener noreferrer">Ley N.º 21.719</a> (nueva regulación, entrada en vigor 01-12-2026).</p>
          <p class="faq-disclaimer">Información general sobre normativa chilena; las obligaciones concretas dependen del contrato y de la ley aplicable.</p>
        </div>
      </details>

      <details>
        <summary>¿El propietario puede ver todos mis documentos?</summary>
        <div class="faq-body">
          <p class="faq-brief">La idea es que el propietario vea únicamente los antecedentes necesarios para evaluar tu postulación, no una carpeta indiscriminada de documentos personales.</p>
          <p class="faq-sub">Cómo funciona</p>
          <p>La información compartida debe limitarse a lo informado y autorizado, con controles de acceso. Un resumen como «ingresos revisados» debe mostrarse solo si la revisión realmente ocurrió; si no existe, se señala «verificación pendiente». Antes de compartir archivos completos se debe informar al titular y habilitar la autorización correspondiente.</p>
          <p class="faq-sub">Base legal</p>
          <p><a href="https://www.bcn.cl/leychile/Navegar?dt=open&idLey=19628" target="_blank" rel="noopener noreferrer">Ley N.º 19.628</a>. <a href="https://www.bcn.cl/leychile/Navegar/imprimir?idNorma=1209272" target="_blank" rel="noopener noreferrer">Ley N.º 21.719, entrada en vigor 01-12-2026</a>.</p>
          <p class="faq-disclaimer">Información general sobre normativa chilena; las obligaciones concretas dependen del contrato y de la ley aplicable.</p>
        </div>
      </details>

      <details>
        <summary>¿Quién recibe y cómo se resguarda la garantía?</summary>
        <div class="faq-body">
          <p class="faq-brief">La garantía se paga directamente al propietario o a quien las partes acuerden; Lofti no recibe, custodia ni retiene esos fondos.</p>
          <p class="faq-sub">Acuerdo digital propuesto</p>
          <p>Lofti contempla documentar un Acuerdo de Resguardo de Garantía que identifique monto, destinatario, comprobante de pago, estado inicial del inmueble, plazo y modalidad de devolución, causales de descuento y evidencia justificativa. Es una constancia contractual: no impide por sí sola usar el dinero ni garantiza su devolución.</p>
          <p class="faq-sub">Cómo protege</p>
          <p>Para el arrendatario, facilita acreditar entrega y condiciones de devolución; para el propietario, documenta daños, incumplimientos u obligaciones justificables conforme a lo pactado y la ley. La devolución y controversias siguen dependiendo del contrato y vías legales correspondientes.</p>
          <p class="faq-sub">Base legal</p>
          <p><a href="https://www.bcn.cl/leychile/navegar?idNorma=172986&idParte=8719492" target="_blank" rel="noopener noreferrer">Código Civil, arts. 1545 y 1546</a>; <a href="https://www.bcn.cl/leychile/navegar?i=29526" target="_blank" rel="noopener noreferrer">Ley N.º 18.101, arrendamientos urbanos</a>; <a href="https://www.bcn.cl/leychile/Navegar?idNorma=196640&r=1" target="_blank" rel="noopener noreferrer">Ley N.º 19.799, documentos y firma electrónica</a>.</p>
          <p class="faq-disclaimer">Información general sobre normativa chilena; las obligaciones concretas dependen del contrato y de la ley aplicable.</p>
        </div>
      </details>

      <details>
        <summary>¿Qué sucede si una persona no paga el arriendo?</summary>
        <div class="faq-body">
          <p class="faq-brief">El atraso puede generar obligaciones y consecuencias previstas en el contrato y la ley; la plataforma no puede declarar un cobro ejecutado ni un desalojo automático.</p>
          <p class="faq-sub">Qué puede hacer Lofti</p>
          <p>Mostrar el vencimiento, registrar comprobantes, avisar de atrasos y facilitar antecedentes, solo si esos componentes están implementados. El propietario conserva las acciones legales que correspondan. La Ley 18.101 regula, entre otros, procedimientos para perseguir rentas impagas y restitución del inmueble. Ningún botón de la plataforma reemplaza una resolución judicial.</p>
          <p class="faq-sub">Base legal</p>
          <p><a href="https://www.bcn.cl/leychile/navegar?i=29526" target="_blank" rel="noopener noreferrer">Ley N.º 18.101, procedimiento monitorio (arts. 18-A y siguientes)</a>; <a href="https://www.bcn.cl/leychile/navegar?idNorma=172986" target="_blank" rel="noopener noreferrer">Código Civil, obligaciones del arrendatario</a>.</p>
          <p class="faq-disclaimer">Información general sobre normativa chilena; las obligaciones concretas dependen del contrato y de la ley aplicable.</p>
        </div>
      </details>

      <details>
        <summary>¿Cómo termina un contrato de arriendo?</summary>
        <div class="faq-body">
          <p class="faq-brief">Depende del tipo de contrato, su duración, las causales y las normas legales aplicables. No siempre basta con dar el aviso indicado en una cláusula.</p>
          <p class="faq-sub">Qué revisar</p>
          <p>Plazo fijo o indefinido, avisos, posibilidad de término anticipado, incumplimiento, restitución, acta de salida, cuentas pendientes e inventario. Cuando existan desacuerdos, la terminación o restitución puede requerir procedimiento judicial. La plataforma puede ayudar a documentar el proceso; no puede darlo por concluido unilateralmente.</p>
          <p class="faq-sub">Base legal</p>
          <p><a href="https://www.bcn.cl/leychile/navegar?i=29526" target="_blank" rel="noopener noreferrer">Ley N.º 18.101, reglas sobre terminación y restitución</a>; <a href="https://www.bcn.cl/leychile/navegar?idNorma=172986" target="_blank" rel="noopener noreferrer">Código Civil, reglas del arrendamiento</a>.</p>
          <p class="faq-disclaimer">Información general sobre normativa chilena; las obligaciones concretas dependen del contrato y de la ley aplicable.</p>
        </div>
      </details>

      <details>
        <summary>¿Qué pasa si una persona que arrienda conmigo se va antes?</summary>
        <div class="faq-body">
          <p class="faq-brief">Depende de quiénes firmaron, la modalidad jurídica acordada y si existe responsabilidad conjunta o separada; tener documentos individuales no garantiza por sí mismo que la salida de uno libere automáticamente a los demás.</p>
          <p class="faq-sub">Propuesta Lofti</p>
          <p>Cuando dos personas buscan un departamento juntas, el diseño contempla un expediente compartido y obligaciones individuales documentadas; la viabilidad de contratos independientes por habitación o cuotas de renta requiere validación jurídica y acuerdo del propietario. Deben aclararse expresamente renta total, uso de espacios, garantía, reemplazo, solidaridad si la hubiere y salida anticipada. Antes de implementar contratos individuales como garantía de separación de responsabilidades, se requiere revisión de abogado chileno.</p>
          <p class="faq-sub">Base legal</p>
          <p><a href="https://www.bcn.cl/leychile/navegar?idNorma=172986&idParte=8719492" target="_blank" rel="noopener noreferrer">Código Civil, fuerza obligatoria del contrato, art. 1545</a>; <a href="https://www.bcn.cl/leychile/navegar?i=29526" target="_blank" rel="noopener noreferrer">Ley N.º 18.101</a>.</p>
          <p class="faq-disclaimer">Información general sobre normativa chilena; las obligaciones concretas dependen del contrato y de la ley aplicable.</p>
        </div>
      </details>

      <details>
        <summary>¿Qué validez tiene la firma electrónica?</summary>
        <div class="faq-body">
          <p class="faq-brief">La legislación chilena reconoce efectos jurídicos a documentos y contratos suscritos electrónicamente, con excepciones y reglas probatorias según el tipo de firma y acto.</p>
          <p class="faq-sub">Detalle</p>
          <p>El artículo 3 de la Ley 19.799 establece el principio de equivalencia de los actos firmados electrónicamente respecto de documentos en papel, con excepciones. No significa que cualquier clic sea suficiente para todo contrato. Para arriendos urbanos, el artículo 20 de la Ley 18.101 contempla autorización de las firmas por notario en contratos que consten por escrito, y exige revisar títulos que habiliten al arrendador. La firma electrónica avanzada aún no está integrada en Lofti; la aceptación digital actual registra la voluntad de las partes, pero no reemplaza la intervención notarial cuando sea requerida.</p>
          <p class="faq-sub">Base legal</p>
          <p><a href="https://www.bcn.cl/leychile/Navegar?idNorma=196640&r=1" target="_blank" rel="noopener noreferrer">Ley N.º 19.799, arts. 3 y 5</a>; <a href="https://www.bcn.cl/leychile/navegar?i=29526" target="_blank" rel="noopener noreferrer">Ley N.º 18.101, art. 20</a>.</p>
          <p class="faq-disclaimer">Información general sobre normativa chilena; las obligaciones concretas dependen del contrato y de la ley aplicable.</p>
        </div>
      </details>

      <details>
        <summary>¿Qué ocurre si Lofti deja de funcionar o la plataforma se cae?</summary>
        <div class="faq-body">
          <p class="faq-brief">Las obligaciones de un contrato válido no desaparecen simplemente porque una plataforma deje de funcionar. Sin embargo, la posibilidad de acceder a contratos, firmas y comprobantes depende de cómo se hayan generado y respaldado.</p>
          <p class="faq-sub">Qué debería ofrecer Lofti</p>
          <p>Copias descargables, entrega a cada parte, registro verificable, exportación de antecedentes y plan de continuidad. Solo se puede afirmar que cada usuario recibe copia firmada, o que Venti guarda comprobantes descargables, si ello está implementado y contractualmente confirmado. La garantía pagada directamente continúa bajo la responsabilidad de quien la recibió, según las condiciones pactadas.</p>
          <p class="faq-sub">Base legal</p>
          <p><a href="https://www.bcn.cl/leychile/navegar?idNorma=172986&idParte=8719492" target="_blank" rel="noopener noreferrer">Código Civil, art. 1545</a>; <a href="https://www.bcn.cl/leychile/Navegar?idNorma=196640&r=1" target="_blank" rel="noopener noreferrer">Ley N.º 19.799</a>; <a href="https://www.bcn.cl/leychile/Navegar?dt=open&idLey=19628" target="_blank" rel="noopener noreferrer">Ley N.º 19.628 sobre datos personales</a>.</p>
          <p class="faq-disclaimer">Información general sobre normativa chilena; las obligaciones concretas dependen del contrato y de la ley aplicable.</p>
        </div>
      </details>

      <details>
        <summary>¿Lofti verifica la propiedad y quién puede arrendarla?</summary>
        <div class="faq-body">
          <p class="faq-brief">Es importante acreditar que quien ofrece una vivienda está habilitado para arrendarla. Actualmente este proceso de verificación no está implementado en la plataforma.</p>
          <p class="faq-sub">Proceso propuesto</p>
          <p>Solicitar antecedentes pertinentes, contrastar identidad y facultades del arrendador, documentar resultados y advertir limitaciones. La titularidad del inmueble y la facultad de arrendar no son siempre equivalentes; podría tratarse de propietario, representante o persona autorizada. El artículo 20 de la Ley 18.101 impone al notario solicitar los títulos habilitantes para autorizar firmas de contratos escritos regidos por dicha ley.</p>
          <p class="faq-sub">Base legal</p>
          <p><a href="https://www.bcn.cl/leychile/navegar?i=29526" target="_blank" rel="noopener noreferrer">Ley N.º 18.101, art. 20</a>; <a href="https://www.bcn.cl/leychile/navegar?idNorma=172986" target="_blank" rel="noopener noreferrer">Código Civil, reglas sobre arrendamiento</a>.</p>
          <p class="faq-disclaimer">Información general sobre normativa chilena; las obligaciones concretas dependen del contrato y de la ley aplicable.</p>
        </div>
      </details>

    </div>
  </section>
</main>

<!-- =========================================================
     16. Footer
-->

<footer>
  <div class="shell">
    <div class="fgrid">
      <div>
        <a class="brand" href="index.html" aria-label="Lofti, volver arriba"><img class="logo" src="img/principal.png" alt="Lofti" width="74" height="30"></a>
        <p class="mission">Encontrar hogar debería ser más fácil. Vivir juntos también.</p>
      </div>
      <div><h3 class="label">Navegación</h3><ul><li><a href="como-funciona.html">Qué es Lofti</a></li><li><a href="como-funciona.html#como-funciona">Cómo funciona</a></li><li><a href="companeros.html">Compatibilidad</a></li><li><a href="companeros.html#amigos">Buscar con amigos</a></li><li><a href="como-funciona.html#dueños">Para dueños</a></li><li><a href="precios.html">Precios</a></li><li><a href="#preguntas">Preguntas</a></li></ul></div>
      <div><h3 class="label">Legal</h3><ul><li>Términos y condiciones <span class="soon">Próximamente</span></li><li>Política de privacidad <span class="soon">Próximamente</span></li><li>Política de pagos y garantía <span class="soon">Próximamente</span></li></ul></div>
      <div><h3 class="label">Contacto</h3><ul><li>soporte@lofti.cl</li><li>WhatsApp +56 9 XXXX XXXX</li><li><a href="https://instagram.com/lofti.cl">Instagram @lofti.cl</a></li></ul></div>
    </div>
    <img class="skyline" src="img/santiago-skyline.webp" alt="Silueta de Santiago con la cordillera de los Andes" loading="lazy" width="1200" height="300">
    <div class="legal"><span>© 2026 Lofti</span><span>Santiago de Chile</span></div>
  </div>
</footer>


<script src="js/analytics.js"></script>
<script src="js/hero-gradient.js"></script>
<script src="js/faq-animation.js"></script>
<script src="js/role-selector.js"></script>
<script src="js/calculator-inline.js"></script>
<script src="js/auth-registration.js"></script>
<script src="js/property-explorer.js"></script>
<script src="js/modal-trap.js"></script>
<div class="kyc-ov" id="kyc-ov" hidden role="dialog" aria-modal="true" aria-labelledby="kyc-h">
  <div class="kyc-modal" style="position:relative">
    <button type="button" class="kyc-x" id="kyc-x" aria-label="Cerrar">&#x2715;</button>
    <div class="kyc-head">
      <span class="label">Verificación de identidad</span>
      <span class="kyc-demo">Demostración · no ingreses datos reales</span>
      <h3 id="kyc-h">Verifícate para hablar con el dueño</h3>
      <p id="kyc-sub">Antes de abrir el chat, Lofti verificará tu identidad. El dueño también pasará por verificación. Funcionalidad en desarrollo.</p>
    </div>
    <div class="kyc-body" id="kyc-body"></div>
  </div>
</div>
<script src="js/kyc-modal.js"></script>
<script src="js/payment-sim.js"></script>
<div class="kyc-ov" id="prop-ov" hidden role="dialog" aria-modal="true" aria-labelledby="prop-h">
  <div class="kyc-modal" style="position:relative;overflow:hidden">
    <button type="button" class="kyc-x" id="prop-x" aria-label="Cerrar">&#x2715;</button>
    <div id="prop-body"></div>
  </div>
</div>
<script src="js/property-detail.js"></script>
<script src="js/path-cards.js"></script>
<div class="kyc-ov" id="proc-ov" hidden role="dialog" aria-modal="true" aria-labelledby="proc-h">
  <div class="kyc-modal proc-modal" style="position:relative">
    <button type="button" class="kyc-x" id="proc-x" aria-label="Cerrar">&#x2715;</button>
    <div class="proc-head">
      <div class="proc-role" id="proc-role"></div>
      <ol class="proc-steps" id="proc-stepbar"></ol>
    </div>
    <div class="proc-body" id="proc-body"></div>
  </div>
</div>
<script src="js/process-flow.js"></script>
</body>
</html>
```

## `companeros.html`
```html
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" type="image/png" href="img/img_0.png">
<title>Arrendar juntos | Lofti</title>
<meta name="description" content="Encuentra una persona compatible para compartir arriendo o invita a alguien que ya conoces.">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://tile.openstreetmap.de; connect-src 'self' http://localhost:3000; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap"></noscript>
<link rel="stylesheet" href="styles.css">
</head>
<body>
<a href="#main" class="skip-link">Ir al contenido</a>
<div id="site-header"></div>
<script src="js/site-nav.js?v=13" defer></script>

<main id="main">

  <!-- ─── Hero: Arrendar juntos ─── -->
  <section class="aj-hero lofti-editorial shell" aria-labelledby="juntos-title">
    <div class="lofti-editorial__copy">
      <span class="label">UN HOGAR PARA COMPARTIR</span>
      <h1 class="h1" id="juntos-title">¿Buscas arrendar con alguien?</h1>
      <p class="aj-hero-sub">No necesitan pensar igual para vivir bien. Lofti te ayuda a explorar hábitos, expectativas y temas que conviene conversar antes de compartir un hogar. También puedes buscar vivienda con alguien que ya conoces.</p>

      <div class="aj-paths">
        <button type="button" class="aj-path-card" id="path-find" aria-expanded="false">
          <div class="aj-path-icon">
            <svg width="40" height="40" viewBox="0 0 256 256" fill="none"><use href="#i-group"/></svg>
          </div>
          <h2>Quiero encontrar con quién arrendar</h2>
          <p>Responde algunas preguntas sobre tu forma de vivir y explora conexiones que tengan sentido para ti.</p>
          <span class="btn btn-brand">Comenzar encuesta</span>
        </button>

        <button type="button" class="aj-path-card" id="path-invite" aria-expanded="false">
          <div class="aj-path-icon">
            <svg width="40" height="40" viewBox="0 0 256 256" fill="none"><use href="#i-chat"/></svg>
          </div>
          <h2>Ya tengo con quién arrendar</h2>
          <p>Invita a esa persona y organicen juntos la búsqueda y postulación.</p>
          <span class="btn btn-outline-brand">Invitar a alguien</span>
        </button>
      </div>
    </div>
    <div class="lofti-editorial__visual">
      <img src="img/lofti-editorial/colaboracion_tablet.png"
           alt="Dos personas conversan frente a una tablet"
           width="1122" height="1402" decoding="async">
    </div>
  </section>

  <!-- ─── V15: ¿Ser parecidos es suficiente? ─── -->
  <section class="v15-scenarios shell" aria-labelledby="v15-scenarios-title">
    <span class="label">CONVIVENCIA</span>
    <h2 class="h2" id="v15-scenarios-title">Parecidos no siempre significa compatibles</h2>
    <p class="v15-scenarios-intro">Compartir intereses puede acercarlos, pero la convivencia también depende de horarios, limpieza, visitas y la forma en que resuelven desacuerdos.</p>

    <div class="v15-tabs" role="tablist" aria-label="Ejemplos de convivencia">
      <button role="tab" id="sc-tab-0" aria-controls="sc-panel-0" aria-selected="true" tabindex="0" data-index="0" class="v15-tab v15-tab--active">Gustos compartidos</button>
      <button role="tab" id="sc-tab-1" aria-controls="sc-panel-1" aria-selected="false" tabindex="-1" data-index="1" class="v15-tab">Diferencias que funcionan</button>
      <button role="tab" id="sc-tab-2" aria-controls="sc-panel-2" aria-selected="false" tabindex="-1" data-index="2" class="v15-tab">Expectativas</button>
    </div>

    <div class="v15-panel" id="sc-panel-0" role="tabpanel" aria-labelledby="sc-tab-0" tabindex="0">
      <div class="v15-panel-situation">
        <div class="v15-panel-icon">
          <svg width="32" height="32" viewBox="0 0 256 256" fill="none"><path d="M212.92,25.69a8,8,0,0,0-6.86-1.45l-128,32A8,8,0,0,0,72,64V174.08A36,36,0,1,0,88,204V70.25l112-28v99.83A36,36,0,1,0,216,172V32A8,8,0,0,0,212.92,25.69ZM52,224a20,20,0,1,1,20-20A20,20,0,0,1,52,224Zm128-32a20,20,0,1,1,20-20A20,20,0,0,1,180,192Z" fill="currentColor"/></svg>
        </div>
        <p class="v15-panel-shared">A ambos les gusta la música.</p>
      </div>
      <p class="v15-panel-conflict">Una persona necesita silencio para estudiar de noche y la otra suele escuchar música hasta tarde.</p>
      <p class="v15-panel-insight"><strong>Tienen un interés en común, pero necesitan conversar sobre horarios y ruido.</strong></p>
    </div>

    <div class="v15-panel" id="sc-panel-1" role="tabpanel" aria-labelledby="sc-tab-1" tabindex="0" hidden>
      <div class="v15-panel-situation">
        <div class="v15-panel-icon">
          <svg width="32" height="32" viewBox="0 0 256 256" fill="none"><path d="M80,56V24a8,8,0,0,1,16,0V56a8,8,0,0,1-16,0Zm40,8a8,8,0,0,0,8-8V24a8,8,0,0,0-16,0V56A8,8,0,0,0,120,64Zm32,0a8,8,0,0,0,8-8V24a8,8,0,0,0-16,0V56A8,8,0,0,0,152,64Zm96,56v8a40,40,0,0,1-37.51,39.91,96.59,96.59,0,0,1-27,40.09H208a8,8,0,0,1,0,16H48a8,8,0,0,1,0-16H72.54a96.59,96.59,0,0,1-27-40.09A40,40,0,0,1,8,128v-8a8,8,0,0,1,16,0v8a24,24,0,0,0,20.37,23.7,96.79,96.79,0,0,1-.37-8.7V96a8,8,0,0,1,8-8H208a8,8,0,0,1,8,8v48a96.79,96.79,0,0,1-.37,8.7A24,24,0,0,0,236,128v-8a8,8,0,0,1,16,0Z" fill="currentColor"/></svg>
        </div>
        <p class="v15-panel-shared">A una persona le gusta cocinar; a la otra no tanto.</p>
      </div>
      <p class="v15-panel-conflict">Ambas se sienten cómodas con una distribución distinta de las tareas.</p>
      <p class="v15-panel-insight"><strong>Ser diferentes puede funcionar si existen acuerdos claros y responsabilidades equilibradas.</strong></p>
    </div>

    <div class="v15-panel" id="sc-panel-2" role="tabpanel" aria-labelledby="sc-tab-2" tabindex="0" hidden>
      <div class="v15-panel-situation">
        <div class="v15-panel-icon">
          <svg width="32" height="32" viewBox="0 0 256 256" fill="none"><path d="M232,48H24A8,8,0,0,0,16,56V200a8,8,0,0,0,8,8H232a8,8,0,0,0,8-8V56A8,8,0,0,0,232,48ZM120,176H48V80h72Zm64,0H136V80h48ZM208,176h-8V80h8Z" fill="currentColor"/></svg>
        </div>
        <p class="v15-panel-shared">A ambas les importa que el departamento esté limpio.</p>
      </div>
      <p class="v15-panel-conflict">Una espera limpiar todos los días; la otra considera suficiente una vez por semana.</p>
      <p class="v15-panel-insight"><strong>Compartir un valor general no siempre significa tener las mismas expectativas.</strong></p>
    </div>

    <p class="v15-scenarios-disclaimer">La encuesta ofrece información para conversar y decidir. No garantiza que dos personas sean compatibles.</p>
  </section>

  <!-- ─── V15: Seis dimensiones ─── -->
  <section class="v15-dimensions shell">
    <h2 class="h2">Lo que compartimos importa. Lo que acordamos, también.</h2>
    <div class="v15-dim-grid">
      <div class="v15-dim-card">
        <div class="v15-dim-icon"><svg width="28" height="28" viewBox="0 0 256 256" fill="none"><path d="M200,75.64V40a16,16,0,0,0-16-16H72A16,16,0,0,0,56,40V76a16.07,16.07,0,0,0,6.4,12.8L114.67,128,62.4,167.2A16.07,16.07,0,0,0,56,180v36a16,16,0,0,0,16,16H184a16,16,0,0,0,16-16V180.36a16.09,16.09,0,0,0-6.35-12.77L141.27,128l52.38-39.59A16.09,16.09,0,0,0,200,75.64Z" fill="currentColor"/></svg></div>
        <h3>Horarios</h3>
        <p>Cuándo descansas, trabajas y necesitas tranquilidad.</p>
      </div>
      <div class="v15-dim-card">
        <div class="v15-dim-icon"><svg width="28" height="28" viewBox="0 0 256 256" fill="none"><path d="M240,208H224V96a16,16,0,0,0-16-16H168a16,16,0,0,0-16,16v112H120V40A16,16,0,0,0,104,24H48A16,16,0,0,0,32,40V208H16a8,8,0,0,0,0,16H240a8,8,0,0,0,0-16Z" fill="currentColor"/></svg></div>
        <h3>Limpieza y orden</h3>
        <p>Cómo organizas limpieza, objetos y espacios compartidos.</p>
      </div>
      <div class="v15-dim-card">
        <div class="v15-dim-icon"><svg width="28" height="28" viewBox="0 0 256 256" fill="none"><path d="M168,112a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,112Zm-8,24H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Zm72-8A104,104,0,0,1,79.12,219.82L45.07,231.17a16,16,0,0,1-20.24-20.24l11.35-34.05A104,104,0,1,1,232,128Z" fill="currentColor"/></svg></div>
        <h3>Comunicación</h3>
        <p>Cómo conversas, estableces límites y enfrentas desacuerdos.</p>
      </div>
      <div class="v15-dim-card">
        <div class="v15-dim-icon"><svg width="28" height="28" viewBox="0 0 256 256" fill="none"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm45.66-109.66a8,8,0,0,1,0,11.32l-40,40a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L128,140.69l34.34-34.35A8,8,0,0,1,173.66,106.34Z" fill="currentColor"/></svg></div>
        <h3>Acuerdos del hogar</h3>
        <p>Qué es importante para ti y qué puedes negociar.</p>
      </div>
      <div class="v15-dim-card">
        <div class="v15-dim-icon"><svg width="28" height="28" viewBox="0 0 256 256" fill="none"><path d="M244.8,150.4a8,8,0,0,1-11.2-1.6A51.6,51.6,0,0,0,192,128a8,8,0,0,1-7.37-4.89,8,8,0,0,1,0-6.22A8,8,0,0,1,192,112a24,24,0,1,0-23.24-30,8,8,0,1,1-15.5-4A40,40,0,1,1,219,117.51a67.94,67.94,0,0,1,27.43,21.68A8,8,0,0,1,244.8,150.4ZM190.92,212a8,8,0,1,1-13.84,8,57,57,0,0,0-98.16,0,8,8,0,1,1-13.84-8,72.06,72.06,0,0,1,33.74-29.92,48,48,0,1,1,58.36,0A72.06,72.06,0,0,1,190.92,212Z" fill="currentColor"/></svg></div>
        <h3>Visitas y espacio personal</h3>
        <p>Visitas, tiempo compartido y privacidad.</p>
      </div>
      <div class="v15-dim-card">
        <div class="v15-dim-icon"><svg width="28" height="28" viewBox="0 0 256 256" fill="none"><path d="M178,40c-20.65,0-38.73,8.88-50,23.89C116.73,48.88,98.65,40,78,40a62.07,62.07,0,0,0-62,62c0,70,103.79,126.66,108.21,129a8,8,0,0,0,7.58,0C136.21,228.66,240,172,240,102A62.07,62.07,0,0,0,178,40Z" fill="currentColor"/></svg></div>
        <h3>Intereses</h3>
        <p>Afinidades que pueden acercarlos, sin definir por sí solas la convivencia.</p>
      </div>
    </div>
  </section>

  <!-- ─── V15: Metodología ─── -->
  <section class="v15-method shell">
    <h2 class="h2">Una forma más consciente de elegir con quién vivir.</h2>
    <div class="v15-method-body">
      <p>La investigación sobre convivencia sugiere que la similitud de personalidad, por sí sola, no explica toda la calidad de una relación entre compañeros de hogar. También importan los hábitos cotidianos, las expectativas recíprocas y la manera de resolver diferencias.</p>
      <p>Por eso, Lofti busca ayudarte a reconocer coincidencias, diferencias y temas importantes para conversar antes de tomar una decisión. No prometemos una convivencia perfecta ni presentamos nuestras recomendaciones como una predicción científicamente validada.</p>
    </div>
    <details class="v15-biblio">
      <summary>Fuentes y limitaciones</summary>
      <div class="v15-biblio-body">
        <ul>
          <li>Wetzel, Schwartz y Vasu (1979). <em>Roommate Compatibility: Is There an Ideal Relationship?</em>, Journal of Applied Social Psychology, 9(5), 432–445. Distingue correspondencia con expectativas de similitud objetiva; muestra pequeña y antigua.</li>
          <li>Kurtz y Sherker (2003). <em>Relationship Quality, Trait Similarity, and Self–Other Agreement on Personality Ratings in College Roommates</em>, Journal of Personality, 71(1), 21–48. Matiza la asociación directa entre similitud de rasgos y calidad de relación.</li>
          <li>Pradyumna (2024). <em>The Science of Cohabitation: A Study on Roommate Compatibility Using Machine Learning</em>, Dublin Business School. Enfoque multidimensional exploratorio; sin precisión predictiva replicada para Chile.</li>
          <li>Shekhawat et al. (2016). <em>Usability Test of Personality Type within a Roommate Matching Website: A Case Study</em>, Journal of International Technology and Information Management, 25(1). Referencia a diseño de cuestionarios y hábitos.</li>
          <li>Nota metodológica Lofti: sistema de reglas diádicas de similitud, complementariedad y restricciones, sin score global. No equivale a tecnología validada en producción.</li>
        </ul>
        <p class="v15-biblio-note">La metodología de Lofti se inspira en estas fuentes pero no replica sus resultados. Las recomendaciones son orientativas y no constituyen una evaluación psicológica ni predicen la calidad de la convivencia.</p>
      </div>
    </details>
  </section>

  <!-- ─── V15: Proceso en 3 pasos ─── -->
  <section class="v15-steps shell">
    <h2 class="h2">Conoce mejor antes de compartir</h2>
    <div class="v15-steps-grid">
      <div class="v15-step">
        <div class="v15-step-num">1</div>
        <h3>Cuéntanos sobre ti</h3>
        <p>Responde preguntas sobre tus hábitos y lo que esperas de la convivencia.</p>
      </div>
      <div class="v15-step-arrow" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 256 256" fill="none"><path d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69l-58.35-58.34a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z" fill="currentColor"/></svg>
      </div>
      <div class="v15-step">
        <div class="v15-step-num">2</div>
        <h3>Explora conexiones</h3>
        <p>Revisa coincidencias, diferencias y temas para conversar.</p>
      </div>
      <div class="v15-step-arrow" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 256 256" fill="none"><path d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69l-58.35-58.34a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z" fill="currentColor"/></svg>
      </div>
      <div class="v15-step">
        <div class="v15-step-num">3</div>
        <h3>Decidan juntos</h3>
        <p>Conversen, busquen vivienda y organicen una postulación compartida.</p>
      </div>
    </div>
  </section>

  <!-- ─── V15: FAQ convivencia ─── -->
  <section class="v15-faq shell">
    <h2 class="h2">Preguntas sobre convivencia</h2>
    <div class="faq-legal">
      <details>
        <summary>¿Cómo sabe Lofti con quién puedo convivir?</summary>
        <div class="faq-body">
          <p class="faq-brief">Lofti no predice la convivencia. Compara respuestas sobre hábitos, expectativas y formas de comunicación usando reglas basadas en similitud, complementariedad y restricciones, por dimensión. Muestra coincidencias y diferencias para conversar, no un puntaje de compatibilidad.</p>
        </div>
      </details>
      <details>
        <summary>¿Son científicamente validados los resultados?</summary>
        <div class="faq-body">
          <p class="faq-brief">La metodología se inspira en investigación académica sobre convivencia entre pares, pero no replica estudios validados para la población chilena. Los resultados son orientativos.</p>
        </div>
      </details>
      <details>
        <summary>¿Qué pasa si tengo preguntas legales sobre el arriendo?</summary>
        <div class="faq-body">
          <p class="faq-brief">Revisa nuestra <a href="preguntas.html">sección de preguntas frecuentes</a> con respuestas legales detalladas y enlaces a la Biblioteca del Congreso Nacional.</p>
        </div>
      </details>
    </div>
  </section>

  <!-- ─── V19: CTA cierre ─── -->
  <section class="lofti-cta shell" aria-labelledby="cta-juntos">
    <div class="lofti-cta__visual">
      <img src="img/lofti-editorial/mudanza_en_armonia.png"
           alt="Dos personas organizan cajas de mudanza"
           width="1122" height="1402" loading="lazy">
    </div>
    <div class="lofti-cta__copy">
      <h2 class="h2" id="cta-juntos">¿Listos para buscar hogar?</h2>
      <p>Encuentra alguien con quien arrendar o invita a la persona con quien ya quieres hacerlo.</p>
      <div class="lofti-cta__actions">
        <button type="button" class="btn btn-brand" id="cta-find">Comenzar encuesta</button>
        <button type="button" class="btn btn-outline-brand" id="cta-invite">Invitar a alguien</button>
      </div>
    </div>
  </section>

  <!-- ─── Path A: Survey flow (7 steps) ─── -->
  <section class="aj-survey shell" id="survey-section" hidden>
    <div class="aj-survey-header">
      <button type="button" class="aj-back" id="survey-back" aria-label="Volver">&larr; Volver</button>
      <h2 class="h2">Encuesta de convivencia</h2>
      <p class="aj-survey-desc">Responde con honestidad. No hay respuestas correctas ni incorrectas. Tus respuestas son privadas y solo se usan para encontrar coincidencias.</p>
    </div>

    <!-- Progress bar -->
    <div class="aj-progress">
      <div class="aj-progress-bar" id="survey-bar" style="width:0%"></div>
    </div>
    <div class="aj-steps" id="survey-steps"></div>

    <!-- Survey panels -->
    <div class="aj-panel" id="survey-panel"></div>

    <!-- Navigation -->
    <div class="aj-survey-nav">
      <button type="button" class="btn btn-ghost-nav" id="survey-prev" disabled>Atrás</button>
      <button type="button" class="btn btn-ghost-nav" id="survey-save">Guardar y seguir después</button>
      <button type="button" class="btn btn-brand" id="survey-next">Continuar</button>
    </div>
  </section>

  <!-- ─── Results: Compatibility ─── -->
  <section class="aj-results shell" id="results-section" hidden>
    <button type="button" class="aj-back" id="results-back" aria-label="Volver">&larr; Volver</button>
    <h2 class="h2">Resultados de convivencia</h2>
    <p class="aj-results-desc">Estos resultados muestran coincidencias y diferencias por tema, no un puntaje global. Son orientativos y no predicen el resultado de la convivencia.</p>
    <span class="kyc-demo">Demostración</span>

    <div class="aj-match-cards" id="match-cards"></div>

    <div class="aj-results-actions">
      <button type="button" class="btn btn-brand" id="results-contact">Solicitar contacto</button>
      <button type="button" class="btn btn-ghost-nav" id="results-search">Buscar vivienda juntos</button>
    </div>
  </section>

  <!-- ─── Path B: Invite flow ─── -->
  <section class="aj-invite shell" id="invite-section" hidden>
    <button type="button" class="aj-back" id="invite-back" aria-label="Volver">&larr; Volver</button>
    <h2 class="h2">Invita a tu compañero o compañera</h2>
    <p>Envía un enlace para que se una a tu grupo de búsqueda. Cada persona mantiene sus datos privados.</p>
    <span class="kyc-demo">Demostración</span>

    <div class="aj-invite-form">
      <label for="invite-name">Nombre</label>
      <input type="text" id="invite-name" placeholder="Nombre de tu compañero/a" autocomplete="off">
      <label for="invite-email">Correo electrónico</label>
      <input type="email" id="invite-email" placeholder="correo@ejemplo.cl" autocomplete="off">
      <button type="button" class="btn btn-brand" id="invite-send">Enviar invitación</button>
      <p class="aj-invite-note">En la versión real se enviará un enlace temporal seguro. No se comparten datos sensibles en la invitación.</p>
    </div>

    <div class="aj-invite-status" id="invite-status" hidden>
      <div class="aj-invite-pending">
        <span class="label">Invitación enviada</span>
        <p id="invite-msg"></p>
        <div class="aj-invite-members" id="invite-members"></div>
        <button type="button" class="btn btn-brand" id="invite-sim-accept">Simular aceptación (demo)</button>
      </div>
    </div>

    <!-- Joint search -->
    <div class="aj-joint" id="joint-section" hidden>
      <h3>Búsqueda compartida</h3>
      <p>Definan presupuesto y preferencias. Ambos ven las mismas viviendas.</p>
      <div class="aj-joint-config">
        <div class="aj-joint-field">
          <label for="joint-budget">Presupuesto máximo conjunto</label>
          <input type="text" id="joint-budget" placeholder="Ej: 800.000" autocomplete="off">
        </div>
        <div class="aj-joint-field">
          <label for="joint-comuna">Comuna preferida</label>
          <select id="joint-comuna">
            <option value="">Todas</option>
            <option>Providencia</option>
            <option>Ñuñoa</option>
            <option>Santiago</option>
            <option>Las Condes</option>
            <option>Macul</option>
          </select>
        </div>
      </div>
      <button type="button" class="btn btn-brand" id="joint-search">Buscar viviendas</button>
      <p class="aj-joint-note">Al encontrar una vivienda, podrán postular juntos. Cada persona tiene su contrato individual.</p>
    </div>
  </section>

  <!-- ─── Joint rental demo ─── -->
  <section class="aj-rental shell" id="rental-section" hidden>
    <button type="button" class="aj-back" id="rental-back" aria-label="Volver">&larr; Volver</button>
    <h2 class="h2">Postulación conjunta</h2>
    <p>Cada integrante tiene su contrato individual. El propietario aprueba a ambos.</p>
    <span class="kyc-demo">Demostración</span>

    <div class="aj-rental-group" id="rental-group"></div>

    <div class="aj-rental-contracts" id="rental-contracts"></div>

    <div class="aj-cohabitation" id="cohabitation-section" hidden>
      <h3>Acuerdo de convivencia <span class="aj-optional">(opcional)</span></h3>
      <p>Acuerden temas del día a día. No es un contrato legal. Pueden dejar temas sin resolver y retomarlos.</p>
      <div class="aj-cohab-topics" id="cohab-topics"></div>
      <button type="button" class="btn btn-ghost-nav" id="cohab-confirm">Confirmar acuerdos (demo)</button>
    </div>
  </section>

</main>

<!-- SVG symbols -->
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <symbol id="i-group" viewBox="0 0 256 256"><path d="M244.8,150.4a8,8,0,0,1-11.2-1.6A51.6,51.6,0,0,0,192,128a8,8,0,0,1-7.37-4.89,8,8,0,0,1,0-6.22A8,8,0,0,1,192,112a24,24,0,1,0-23.24-30,8,8,0,1,1-15.5-4A40,40,0,1,1,219,117.51a67.94,67.94,0,0,1,27.43,21.68A8,8,0,0,1,244.8,150.4ZM190.92,212a8,8,0,1,1-13.84,8,57,57,0,0,0-98.16,0,8,8,0,1,1-13.84-8,72.06,72.06,0,0,1,33.74-29.92,48,48,0,1,1,58.36,0A72.06,72.06,0,0,1,190.92,212ZM128,176a32,32,0,1,0-32-32A32,32,0,0,0,128,176ZM72,120a8,8,0,0,0-8-8A24,24,0,1,1,87.24,82a8,8,0,1,0,15.5-4A40,40,0,1,0,37,117.51,67.94,67.94,0,0,0,9.6,139.19a8,8,0,1,0,12.8,9.61A51.6,51.6,0,0,1,64,128,8,8,0,0,0,72,120Z" fill="currentColor"/></symbol>
    <symbol id="i-chat" viewBox="0 0 256 256"><path d="M168,112a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,112Zm-8,24H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Zm72-8A104,104,0,0,1,79.12,219.82L45.07,231.17a16,16,0,0,1-20.24-20.24l11.35-34.05A104,104,0,1,1,232,128Zm-16,0A88,88,0,1,0,51.81,172.06a8,8,0,0,1,.66,6.54L40,216,77.4,203.53a7.85,7.85,0,0,1,2.53-.42,8,8,0,0,1,4,1.08A88,88,0,0,0,216,128Z" fill="currentColor"/></symbol>
    <symbol id="i-ok-circle" viewBox="0 0 256 256"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm45.66-109.66a8,8,0,0,1,0,11.32l-40,40a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L128,140.69l34.34-34.35A8,8,0,0,1,173.66,106.34Z" fill="currentColor"/></symbol>
  </defs>
</svg>

<footer>
  <div class="shell">
    <div class="fgrid">
      <div>
        <a class="brand" href="index.html" aria-label="Lofti, volver arriba"><img class="logo" src="img/principal.png" alt="Lofti" width="74" height="30"></a>
        <p class="mission">Encontrar hogar debería ser más fácil. Vivir juntos también.</p>
      </div>
      <div><h3 class="label">Navegación</h3><ul><li><a href="como-funciona.html">Qué es Lofti</a></li><li><a href="como-funciona.html#como-funciona">Cómo funciona</a></li><li><a href="companeros.html">Arrendar juntos</a></li><li><a href="precios.html">Precios</a></li><li><a href="preguntas.html">Preguntas</a></li></ul></div>
      <div><h3 class="label">Legal</h3><ul><li>Términos y condiciones <span class="soon">Próximamente</span></li><li>Política de privacidad <span class="soon">Próximamente</span></li><li>Política de pagos y garantía <span class="soon">Próximamente</span></li></ul></div>
      <div><h3 class="label">Contacto</h3><ul><li>soporte@lofti.cl</li><li>WhatsApp +56 9 XXXX XXXX</li><li><a href="https://instagram.com/lofti.cl">Instagram @lofti.cl</a></li></ul></div>
    </div>
    <img class="skyline" src="img/santiago-skyline.webp" alt="Silueta de Santiago con la cordillera de los Andes" loading="lazy" width="1200" height="300">
    <div class="legal"><span>© 2026 Lofti</span><span>Santiago de Chile</span></div>
  </div>
</footer>

<script src="js/arrendar-juntos.js" defer></script>
<script defer>
(function(){
  var tabs = document.querySelectorAll('.v15-tab');
  var panels = document.querySelectorAll('.v15-panel');
  if (!tabs.length) return;
  function activate(idx) {
    tabs.forEach(function(t, i) {
      var on = i === idx;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      t.classList.toggle('v15-tab--active', on);
    });
    panels.forEach(function(p, i) { p.hidden = i !== idx; });
  }
  tabs.forEach(function(t) {
    t.addEventListener('click', function() { activate(Number(t.dataset.index)); });
    t.addEventListener('keydown', function(e) {
      var idx = Number(t.dataset.index);
      if (e.key === 'ArrowRight') { e.preventDefault(); var n = (idx + 1) % tabs.length; activate(n); tabs[n].focus(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); var n = (idx - 1 + tabs.length) % tabs.length; activate(n); tabs[n].focus(); }
      if (e.key === 'Home') { e.preventDefault(); activate(0); tabs[0].focus(); }
      if (e.key === 'End') { e.preventDefault(); activate(tabs.length - 1); tabs[tabs.length - 1].focus(); }
    });
  });
  var ctaFind = document.getElementById('cta-find');
  var ctaInvite = document.getElementById('cta-invite');
  var pathFind = document.getElementById('path-find');
  var pathInvite = document.getElementById('path-invite');
  if (ctaFind && pathFind) ctaFind.addEventListener('click', function() { pathFind.click(); pathFind.scrollIntoView({behavior:'smooth', block:'center'}); });
  if (ctaInvite && pathInvite) ctaInvite.addEventListener('click', function() { pathInvite.click(); pathInvite.scrollIntoView({behavior:'smooth', block:'center'}); });
})();
</script>
</body>
</html>
```

## `demo.html`
```html
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" type="image/png" href="img/img_0.png">
<title>Demostración | Lofti</title>
<meta name="description" content="Recorrido de demostración del proceso de arriendo en Lofti.">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://tile.openstreetmap.de; connect-src 'self' http://localhost:3000; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap"></noscript>
<link rel="stylesheet" href="styles.css">
</head>
<body>
<a href="#main" class="skip-link">Ir al contenido</a>

<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <symbol id="i-ok" viewBox="0 0 256 256"><path d="M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z"/></symbol>
    <symbol id="i-arrow" viewBox="0 0 256 256"><path d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z"/></symbol>
  </defs>
</svg>

<div id="site-header"></div>
<script src="js/site-nav.js?v=13" defer></script>

<main id="main">

  <section class="demo-banner" role="note" aria-label="Modo demostración">
    <strong>DEMO</strong>
    <span>Recorrido ilustrativo. No se firma ningún contrato ni se realizan pagos reales.</span>
    <button type="button" class="btn btn-ghost btn-sm" id="reset-demo">Reiniciar demostración</button>
  </section>

  <section class="band" aria-labelledby="demo-title">
    <div class="shell">
      <div class="sec-head">
        <span class="label">MODO DEMOSTRACIÓN</span>
        <h1 class="h1" id="demo-title">Prueba cómo funciona Lofti.</h1>
        <p class="lead">Un ejemplo guiado, sin efectos legales ni transacciones reales.</p>
      </div>

      <div class="demo-role-pick" id="role-pick">
        <p style="font:500 1rem/1.4 var(--sans);margin:0 0 12px">¿Desde qué perspectiva quieres empezar?</p>
        <div style="display:flex;gap:12px;flex-wrap:wrap">
          <button type="button" class="btn btn-brand btn-lg" data-role="arrendatario" id="pick-arr">Soy arrendatario</button>
          <button type="button" class="btn btn-ghost btn-lg" data-role="propietario" id="pick-own">Soy propietario</button>
        </div>
      </div>

      <div id="demo-body" style="display:none">
        <div class="v9-stepper" id="demo-stepper"></div>
        <div class="v9-card" id="demo-panel"></div>
        <div style="margin-top:16px;display:flex;gap:12px;flex-wrap:wrap" id="demo-actions"></div>
        <p class="demo-switch-role" id="switch-role" style="margin-top:24px"></p>
      </div>
    </div>
  </section>

</main>

<footer>
  <div class="shell">
    <div class="fgrid">
      <div>
        <a class="brand" href="index.html" aria-label="Lofti, volver arriba"><img class="logo" src="img/principal.png" alt="Lofti" width="74" height="30"></a>
        <p class="mission">Encontrar hogar debería ser más fácil. Vivir juntos también.</p>
      </div>
      <div><h3 class="label">Navegación</h3><ul><li><a href="como-funciona.html">Qué es Lofti</a></li><li><a href="como-funciona.html#como-funciona">Cómo funciona</a></li><li><a href="vivienda.html">Ver propiedades</a></li><li><a href="precios.html">Precios</a></li><li><a href="preguntas.html">Preguntas</a></li></ul></div>
      <div><h3 class="label">Legal</h3><ul><li>Términos y condiciones <span class="soon">Próximamente</span></li><li>Política de privacidad <span class="soon">Próximamente</span></li></ul></div>
      <div><h3 class="label">Contacto</h3><ul><li>soporte@lofti.cl</li><li>WhatsApp +56 9 XXXX XXXX</li><li><a href="https://instagram.com/lofti.cl">Instagram @lofti.cl</a></li></ul></div>
    </div>
    <div class="legal"><span>© 2026 Lofti</span><span>Santiago de Chile</span></div>
  </div>
</footer>

<script src="js/demo-state.js"></script>
<script>
(function() {
  var esc = window._esc || function(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); };
  var fmt = function(n) { return '$' + Math.round(n).toLocaleString('es-CL'); };
  var state = LOFTI_DEMO.load();

  var STEPS_ARR = [
    { key: 'buscar', label: '1. Buscar' },
    { key: 'postular', label: '2. Postular' },
    { key: 'acuerdo', label: '3. Acuerdo' },
    { key: 'contrato', label: '4. Contrato' },
    { key: 'pago', label: '5. Pago' }
  ];
  var STEPS_OWN = [
    { key: 'publicar', label: '1. Publicar' },
    { key: 'postulantes', label: '2. Postulantes' },
    { key: 'acuerdo', label: '3. Acuerdo' },
    { key: 'contrato', label: '4. Contrato' },
    { key: 'cobro', label: '5. Cobro' }
  ];

  var currentStep = 0;
  var body = document.getElementById('demo-body');
  var stepper = document.getElementById('demo-stepper');
  var panel = document.getElementById('demo-panel');
  var actions = document.getElementById('demo-actions');
  var switchRole = document.getElementById('switch-role');

  function steps() { return state.role === 'arrendatario' ? STEPS_ARR : STEPS_OWN; }

  function renderStepper() {
    var s = steps();
    stepper.innerHTML = s.map(function(st, i) {
      var cls = i === currentStep ? 'v9-stepper-step active' : (i < currentStep ? 'v9-stepper-step done' : 'v9-stepper-step');
      return '<span class="' + cls + '">' + esc(st.label) + '</span>';
    }).join('');
  }

  function renderSwitch() {
    var other = state.role === 'arrendatario' ? 'propietario' : 'arrendatario';
    switchRole.innerHTML = '<button type="button" class="btn btn-ghost btn-sm" id="btn-switch">Cambiar a vista ' + esc(other) + '</button>';
    document.getElementById('btn-switch').onclick = function() {
      state.role = other;
      LOFTI_DEMO.save(state);
      currentStep = 0;
      render();
    };
  }

  function render() {
    renderStepper();
    renderSwitch();
    var s = steps();
    var key = s[currentStep].key;
    if (key === 'buscar') renderBuscar();
    else if (key === 'postular') renderPostular();
    else if (key === 'publicar') renderPublicar();
    else if (key === 'postulantes') renderPostulantes();
    else if (key === 'acuerdo') renderAcuerdo();
    else if (key === 'contrato') renderContrato();
    else if (key === 'pago' || key === 'cobro') renderPago();
  }

  function nav(label, onclick) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-brand btn-lg';
    btn.textContent = label;
    btn.onclick = onclick;
    return btn;
  }

  function navGhost(label, onclick) {
    var btn = nav(label, onclick);
    btn.className = 'btn btn-ghost btn-lg';
    return btn;
  }

  function renderBuscar() {
    var p = state.property;
    panel.innerHTML = '<div class="v9-card">'
      + '<span class="demo-badge">DEMO</span>'
      + '<h3 style="font:500 1.25rem/1.3 var(--display);margin:0">' + esc(p.title) + '</h3>'
      + '<p style="font:400 .875rem/1.4 var(--sans);color:var(--muted);margin:4px 0 0">' + esc(p.commune) + ' · ' + p.area + ' m² · ' + esc(p.description) + '</p>'
      + '<p style="font:600 1.125rem/1.3 var(--sans);margin:12px 0 0">' + fmt(p.rent) + '<small style="font-weight:400;color:var(--muted)"> /mes</small></p>'
      + '<p style="font:400 .8125rem/1.4 var(--sans);color:var(--muted);margin:8px 0 0">+ ' + fmt(10000) + ' cargo Lofti arrendatario = <b>' + fmt(p.rent + 10000) + '</b> total mensual</p>'
      + '</div>';
    actions.innerHTML = '';
    actions.appendChild(nav('Postular a esta vivienda', function() { currentStep = 1; render(); }));
  }

  function renderPostular() {
    panel.innerHTML = '<div class="v9-card">'
      + '<span class="demo-badge">DEMO</span>'
      + '<h3 style="font:500 1.125rem/1.3 var(--display);margin:0">Datos para tu postulación</h3>'
      + '<div style="margin:12px 0">'
      + '<label class="demo-label">Nombre (demo)</label>'
      + '<input class="demo-input" value="Persona Demo A" readonly>'
      + '<label class="demo-label" style="margin-top:8px">Fecha de entrada deseada</label>'
      + '<input class="demo-input" value="' + esc(state.property.available) + '" readonly>'
      + '<label class="demo-label" style="margin-top:8px">Mensaje al propietario</label>'
      + '<textarea class="demo-input" rows="2" readonly>Hola, me interesa la pieza. Tengo referencias disponibles.</textarea>'
      + '</div>'
      + '<p style="font:400 .8125rem/1.4 var(--sans);color:var(--muted)">En un arriendo real, aquí se adjuntarían documentos. Esta es una demostración.</p>'
      + '</div>';
    actions.innerHTML = '';
    actions.appendChild(nav('Enviar postulación de ejemplo', function() {
      state.application.status = 'app_sent';
      LOFTI_DEMO.save(state);
      panel.innerHTML = '<div class="v9-card">'
        + '<span class="demo-badge">DEMO</span>'
        + '<div style="text-align:center;padding:24px 0">'
        + '<div style="font-size:2rem;margin-bottom:8px">✓</div>'
        + '<b style="font:600 1rem/1.3 var(--sans)">Tu postulación de demostración fue enviada</b>'
        + '<p style="font:400 .875rem/1.4 var(--sans);color:var(--muted);margin:8px 0 0">Estado: En revisión</p>'
        + '</div></div>';
      actions.innerHTML = '';
      actions.appendChild(nav('Continuar al acuerdo', function() { currentStep = 2; render(); }));
    }));
    actions.appendChild(navGhost('Volver', function() { currentStep = 0; render(); }));
  }

  function renderPublicar() {
    var p = state.property;
    panel.innerHTML = '<div class="v9-card">'
      + '<span class="demo-badge">DEMO</span>'
      + '<h3 style="font:500 1.125rem/1.3 var(--display);margin:0">Tu publicación de ejemplo</h3>'
      + '<div style="margin:12px 0">'
      + '<label class="demo-label">Tipo</label>'
      + '<input class="demo-input" value="Pieza en vivienda compartida" readonly>'
      + '<label class="demo-label" style="margin-top:8px">Título</label>'
      + '<input class="demo-input" value="' + esc(p.title) + '" readonly>'
      + '<label class="demo-label" style="margin-top:8px">Comuna</label>'
      + '<input class="demo-input" value="' + esc(p.commune) + '" readonly>'
      + '<label class="demo-label" style="margin-top:8px">Renta mensual</label>'
      + '<input class="demo-input" value="' + fmt(p.rent) + '" readonly>'
      + '<label class="demo-label" style="margin-top:8px">Descripción</label>'
      + '<textarea class="demo-input" rows="2" readonly>' + esc(p.description) + '</textarea>'
      + '</div>'
      + '<p style="font:400 .8125rem/1.4 var(--sans);color:var(--muted)">En un arriendo real, aquí se subirían fotos y detalles adicionales.</p>'
      + '</div>';
    actions.innerHTML = '';
    actions.appendChild(nav('Publicar ejemplo (demo)', function() {
      state.property.status = 'published';
      LOFTI_DEMO.save(state);
      currentStep = 1;
      render();
    }));
  }

  function renderPostulantes() {
    panel.innerHTML = '<div class="v9-card">'
      + '<span class="demo-badge">DEMO</span>'
      + '<h3 style="font:500 1.125rem/1.3 var(--display);margin:0">Postulaciones recibidas</h3>'
      + '<div style="margin:12px 0;padding:12px;border:1px solid var(--line);border-radius:8px">'
      + '<div style="display:flex;justify-content:space-between;align-items:center">'
      + '<div><b style="font:500 .9375rem/1.3 var(--sans)">Persona Demo A</b>'
      + '<p style="font:400 .8125rem/1.4 var(--sans);color:var(--muted);margin:2px 0 0">Entrada: ' + esc(state.property.available) + '</p></div>'
      + '<span style="font:500 .75rem/1 var(--mono);padding:4px 8px;background:var(--home);border-radius:4px">En revisión</span>'
      + '</div>'
      + '</div>'
      + '</div>';
    actions.innerHTML = '';
    actions.appendChild(nav('Aceptar postulación (demo)', function() {
      state.application.status = 'app_accepted';
      LOFTI_DEMO.save(state);
      currentStep = 2;
      render();
    }));
    actions.appendChild(navGhost('Rechazar (demo)', function() {
      state.application.status = 'app_rejected';
      LOFTI_DEMO.save(state);
      panel.innerHTML = '<div class="v9-card"><span class="demo-badge">DEMO</span><p style="font:400 .875rem/1.4 var(--sans);margin:0">Postulación rechazada. En un arriendo real, el postulante recibiría una notificación.</p></div>';
      actions.innerHTML = '';
      actions.appendChild(navGhost('Reiniciar demo', function() { resetDemo(); }));
    }));
  }

  function renderAcuerdo() {
    var a = state.agreement;
    panel.innerHTML = '<div class="v9-card">'
      + '<span class="demo-badge">DEMO</span>'
      + '<h3 style="font:500 1.125rem/1.3 var(--display);margin:0">Condiciones del arriendo</h3>'
      + '<div style="margin:12px 0">'
      + '<div class="demo-row"><span>Renta mensual</span><b>' + fmt(a.rent) + '</b></div>'
      + '<div class="demo-row"><span>Garantía (entre partes)</span><b>' + fmt(a.deposit) + '</b></div>'
      + '<div class="demo-row"><span>Inicio</span><b>' + esc(a.startDate) + '</b></div>'
      + '<div class="demo-row"><span>Duración</span><b>' + a.duration + ' meses</b></div>'
      + '</div>'
      + '<p style="font:400 .8125rem/1.4 var(--sans);color:var(--muted)">La garantía se acuerda y paga directamente entre las partes. Lofti no la cobra ni retiene.</p>'
      + '</div>';
    actions.innerHTML = '';
    actions.appendChild(nav('Confirmar condiciones (demo)', function() {
      state.agreement.status = 'agreement_confirmed';
      LOFTI_DEMO.save(state);
      currentStep = 3;
      render();
    }));
    actions.appendChild(navGhost('Volver', function() { currentStep = Math.max(0, currentStep - 1); render(); }));
  }

  function renderContrato() {
    var c = state.contract;
    var a = state.agreement;
    var tenantDone = !!c.tenantAcceptedAt;
    var landlordDone = !!c.landlordAcceptedAt;
    var bothDone = tenantDone && landlordDone;

    panel.innerHTML = '<div class="v9-card">'
      + '<span class="demo-badge">DEMO</span>'
      + '<h3 style="font:500 1.125rem/1.3 var(--display);margin:0">Borrador del contrato</h3>'
      + '<p style="font:400 .8125rem/1.4 var(--sans);color:var(--warning);margin:8px 0">Documento ilustrativo; requiere revisión legal antes de utilizarse en un arriendo real.</p>'
      + '<div style="margin:12px 0;padding:12px;background:var(--surface);border-radius:8px;font:400 .875rem/1.5 var(--sans)">'
      + '<p><b>CONTRATO DE ARRIENDO DE EJEMPLO</b> (Revisión ' + a.revision + ')</p>'
      + '<p>Propiedad: ' + esc(state.property.title) + '</p>'
      + '<p>Renta: ' + fmt(a.rent) + '/mes · Inicio: ' + esc(a.startDate) + ' · Duración: ' + a.duration + ' meses</p>'
      + '<p>Garantía: ' + fmt(a.deposit) + ' (se acuerda y paga entre las partes)</p>'
      + '<p>Cargo Lofti: $10.000/mes arrendatario + $10.000/mes arrendador</p>'
      + '</div>'
      + '<div style="display:flex;gap:12px;margin:12px 0">'
      + '<div class="demo-sign-card"><b>Arrendatario</b><span class="demo-sign-status ' + (tenantDone ? 'ok' : '') + '">' + (tenantDone ? '✓ Aceptado' : 'Pendiente') + '</span></div>'
      + '<div class="demo-sign-card"><b>Propietario</b><span class="demo-sign-status ' + (landlordDone ? 'ok' : '') + '">' + (landlordDone ? '✓ Aceptado' : 'Pendiente') + '</span></div>'
      + '</div>'
      + (bothDone ? '<p style="font:500 .875rem/1.3 var(--sans);color:var(--success)">Ambas partes confirmaron el borrador (demostración). <b>SIN VALIDEZ DE FIRMA.</b></p>' : '')
      + '</div>';

    actions.innerHTML = '';
    if (!bothDone) {
      var myRole = state.role;
      var myDone = myRole === 'arrendatario' ? tenantDone : landlordDone;
      if (!myDone) {
        actions.appendChild(nav('Aceptar borrador como ' + (myRole === 'arrendatario' ? 'arrendatario' : 'propietario') + ' (demo)', function() {
          if (myRole === 'arrendatario') c.tenantAcceptedAt = new Date().toISOString();
          else c.landlordAcceptedAt = new Date().toISOString();
          LOFTI_DEMO.save(state);
          render();
        }));
      }
      var otherDone = myRole === 'arrendatario' ? landlordDone : tenantDone;
      if (!otherDone && myDone) {
        var otherRole = myRole === 'arrendatario' ? 'propietario' : 'arrendatario';
        actions.appendChild(nav('Simular aceptación del ' + otherRole + ' (demo)', function() {
          if (otherRole === 'arrendatario') c.tenantAcceptedAt = new Date().toISOString();
          else c.landlordAcceptedAt = new Date().toISOString();
          LOFTI_DEMO.save(state);
          render();
        }));
      }
    } else {
      actions.appendChild(nav('Ir al pago demo', function() { currentStep = 4; render(); }));
    }
    actions.appendChild(navGhost('Volver', function() { currentStep = 2; render(); }));
  }

  function renderPago() {
    var rent = state.agreement.rent;
    var method = state.payment.method || 'debit';
    var rates = { debit: 0.013, credit: 0.016 };
    var venti = Math.round(rent * rates[method] * 1.19);
    var isArr = state.role === 'arrendatario';

    var desglose = '<div class="v9-card">'
      + '<span class="demo-badge">DEMO</span>'
      + '<h3 style="font:500 1.125rem/1.3 var(--display);margin:0">Revisa el detalle antes de pagar</h3>'
      + '<p style="font:400 .8125rem/1.4 var(--sans);color:var(--warning);margin:8px 0">Simulación: no se solicitarán datos de tarjeta ni se realizará un cobro.</p>';

    if (isArr) {
      desglose += '<div style="margin:12px 0">'
        + '<div class="demo-row"><span>Renta (primer mes)</span><b>' + fmt(rent) + '</b></div>'
        + '<div class="demo-row sub"><span>Cargo Lofti arrendatario</span><span>' + fmt(10000) + '</span></div>'
        + '<div class="demo-row total"><span>Total a pagar</span><b>' + fmt(rent + 10000) + '</b></div>'
        + '<div class="demo-row sub"><span>Garantía (entre partes, fuera de Lofti)</span><span>' + fmt(state.agreement.deposit) + '</span></div>'
        + '</div>';
    } else {
      desglose += '<div style="margin:12px 0">'
        + '<div class="demo-row"><span>Renta</span><b>' + fmt(rent) + '</b></div>'
        + '<div class="demo-row sub"><span>Descuento Lofti propietario</span><span>-' + fmt(10000) + '</span></div>'
        + '<div class="demo-row sub"><span>Comisión Venti estimada (' + (method === 'debit' ? 'débito' : 'crédito') + ')</span><span>-' + fmt(venti) + '</span></div>'
        + '<div class="demo-row total"><span>Neto estimado al propietario</span><b>' + fmt(rent - 10000 - venti) + '</b></div>'
        + '</div>'
        + '<p style="font:400 .75rem/1.3 var(--sans);color:var(--muted)">Estimación sujeta a contrato y base de cálculo confirmada con Venti.</p>';
    }
    desglose += '</div>';

    if (state.payment.simulatedReceiptId) {
      panel.innerHTML = '<div class="v9-card">'
        + '<span class="demo-badge">DEMO</span>'
        + '<div style="text-align:center;padding:24px 0">'
        + '<div style="font-size:2rem;margin-bottom:8px">✓</div>'
        + '<b style="font:600 1rem/1.3 var(--sans)">Pago simulado aprobado</b>'
        + '<p style="font:400 .875rem/1.4 var(--sans);color:var(--muted);margin:8px 0 0">ID: ' + esc(state.payment.simulatedReceiptId) + '</p>'
        + '<p style="font:400 .8125rem/1.4 var(--sans);color:var(--warning);margin:8px 0 0">No acredita transferencia ni pago real.</p>'
        + '</div></div>';
      actions.innerHTML = '';
      actions.appendChild(navGhost('Reiniciar demostración', function() { resetDemo(); }));
      return;
    }

    panel.innerHTML = desglose;
    actions.innerHTML = '';

    var simBtn = nav('Simular pago (demo)', function() {
      panel.innerHTML = '<div class="v9-card">'
        + '<span class="demo-badge">DEMO</span>'
        + '<h3 style="font:500 1.125rem/1.3 var(--display);margin:0">Simulador de pago — no es Venti</h3>'
        + '<p style="font:400 .875rem/1.4 var(--sans);color:var(--muted);margin:8px 0">Selecciona el resultado de la simulación:</p>'
        + '<div style="display:flex;gap:12px;flex-wrap:wrap;margin:16px 0" id="sim-opts"></div>'
        + '</div>';
      var opts = document.getElementById('sim-opts');

      var approved = nav('Simular pago aprobado', function() {
        state.payment.status = 'payment_approved';
        state.payment.simulatedReceiptId = state.id + '-R1';
        state.payment.paidAt = new Date().toISOString();
        LOFTI_DEMO.save(state);
        render();
      });
      approved.className = 'btn btn-brand btn-lg';

      var rejected = navGhost('Simular pago rechazado', function() {
        state.payment.status = 'payment_rejected';
        LOFTI_DEMO.save(state);
        panel.innerHTML = '<div class="v9-card"><span class="demo-badge">DEMO</span>'
          + '<p style="font:400 .875rem/1.4 var(--sans);margin:0">No se completó el pago de demostración. Puedes reintentar.</p></div>';
        actions.innerHTML = '';
        actions.appendChild(nav('Reintentar', function() { state.payment.status = 'payment_pending'; LOFTI_DEMO.save(state); render(); }));
      });

      var cancel = navGhost('Cancelar', function() { render(); });

      opts.appendChild(approved);
      opts.appendChild(rejected);
      opts.appendChild(cancel);
      actions.innerHTML = '';
    });
    actions.appendChild(simBtn);
    actions.appendChild(navGhost('Volver', function() { currentStep = 3; render(); }));
  }

  function resetDemo() {
    state = LOFTI_DEMO.reset();
    currentStep = 0;
    body.style.display = 'none';
    document.getElementById('role-pick').style.display = '';
  }

  function startDemo(role) {
    state.role = role;
    LOFTI_DEMO.save(state);
    document.getElementById('role-pick').style.display = 'none';
    body.style.display = '';
    currentStep = 0;
    render();
  }

  document.getElementById('pick-arr').onclick = function() { startDemo('arrendatario'); };
  document.getElementById('pick-own').onclick = function() { startDemo('propietario'); };
  document.getElementById('reset-demo').onclick = resetDemo;

  if (state && state.role && (state.application.status !== 'app_draft' || state.property.status !== 'draft')) {
    startDemo(state.role);
  }
})();
</script>
</body>
</html>
```

## `styles.css`
```css
/* =========================================================
   Lofti — landing "Superpower"
   Humana por fuera, estructurada por dentro.
   Tipografía: Newsreader (títulos) · Geist (texto/UI) · Geist Mono (labels, datos)
   ========================================================= */

/* ---------- Tokens ---------- */
:root {
  color-scheme: light;
  /* Paleta semántica */
  --brand: #6B1518;       --brand-soft: #F2CBCC;  --brand-tint: #F8EDEC;
  --match: #AEA432;       --match-soft: #EFEBC4;
  --home: #CEDAFF;        --home-soft: #EEF2FF;
  --people: #E8A87C;      --people-soft: #F8E3D3;
  --surface: #F6F1EA;     --paper: #FFFFFF;
  --ink: #1F1B19;         --ink-2: #3D3632;       --muted: #5C5349;
  --line: #E6DED4;        --line-strong: #D5CABD;
  --success: #3F6B2A;     --warning: #A45A12;     --danger: #A3261E;
  /* Canvas punteado */
  --canvas: #EFE8DE;      --dot: #D6CCBF;
  /* Nav */
  --nav: #1F1B19;         --nav-ink: #F6F1EA;
  --nav-height: 76px;     --nav-max-width: 1240px; --nav-gap: clamp(12px,1.6vw,26px);
  /* Tipos */
  --display: 'Newsreader', 'Iowan Old Style', Georgia, serif;
  --sans: 'Geist', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
  --mono: 'Geist Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace;
  /* Forma */
  --r-sm: 6px; --r: 8px; --r-lg: 12px;
  --action-radius: 12px;
  --action-height: 44px;
  --shadow: 0 1px 2px rgba(31,27,25,.06);
  --gutter: clamp(16px, 4vw, 40px);
  /* Movimiento: resortes muestreados en linear(). Respuesta 0.35 s, sin rebote */
  --spring: linear(0, 0.08, 0.24, 0.408, 0.557, 0.677, 0.769, 0.837, 0.887, 0.922, 0.947, 0.964, 0.976, 0.984, 0.989, 0.993, 0.995, 0.997, 0.998, 0.999, 1);
  --spring-t: .5s;
  --press: .97;
  --press-wide: .985;
  --press-t: 100ms;
  /* Salida de superficies que se cierran: mismo recorrido que la entrada, sin rebote */
  --fade-t: .18s;
}
@supports not (transition-timing-function: linear(0, 1)) {
  :root { --spring: cubic-bezier(.25, 1, .5, 1); }
}

/* ---------- Base ---------- */
* { box-sizing: border-box; }
html { scroll-behavior: smooth; scroll-padding-top: 88px; }
body { margin: 0; background: #fff; color: var(--ink); font: 400 16px/1.55 var(--sans); font-optical-sizing: auto; -webkit-font-smoothing: antialiased; }
h1, h2, h3, h4 { margin: 0; font-weight: 400; text-wrap: balance; }
p { margin: 0; text-wrap: pretty; }
a { color: inherit; }
img { max-width: 100%; height: auto; }
button { font: inherit; cursor: pointer; }
a, button, summary, label, input, [role="radio"] { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
:focus-visible { outline: 2px solid var(--brand); outline-offset: 3px; border-radius: 4px; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.skip-link { position: fixed; top: -100%; left: 16px; z-index: 999; padding: 12px 16px; background: var(--brand); color: #fff; font: 600 14px var(--sans); text-decoration: none; border-radius: 0 0 var(--r) var(--r); }
.skip-link:focus { top: 0; }
.shell { max-width: 1200px; margin: 0 auto; padding-inline: var(--gutter); }
.num { font-variant-numeric: tabular-nums; }
.mono { font: 400 .9rem/1.45 var(--mono); font-variant-numeric: tabular-nums; }
.muted { color: var(--muted); }
.i { width: 1em; height: 1em; fill: currentColor; flex: none; display: inline-block; vertical-align: -.125em; }

/* ---------- Tipografía editorial ---------- */
.label { display: inline-flex; align-items: center; gap: 8px; font: 600 .74rem/1.3 var(--sans); letter-spacing: .1em; text-transform: uppercase; color: var(--muted); }
.h1 { font-family: var(--display); font-size: clamp(1.75rem, 3.5vw, 2.5rem); line-height: 1.02; letter-spacing: -0.025em; }
.h2 { font-family: var(--display); font-size: clamp(2rem, 3.8vw, 3rem); line-height: 1.08; letter-spacing: -0.02em; }
.h3 { font: 500 1.25rem/1.3 var(--sans); letter-spacing: -0.01em; }
.lead { font-size: clamp(1rem, 1.4vw, 1.0625rem); line-height: 1.55; color: var(--ink-2); max-width: 60ch; }
.small { font-size: .875rem; line-height: 1.5; }
.pull { font: 400 clamp(1.4rem, 2.4vw, 1.9rem)/1.2 var(--display); letter-spacing: -.012em; max-width: 30ch; text-wrap: balance; }
.sec-head { display: grid; gap: 14px; margin-bottom: clamp(32px, 4vw, 48px); max-width: 720px; }
.sec-head.center { margin-inline: auto; text-align: center; justify-items: center; }
/* Frases en serif que funcionan como títulos: equilibradas, sin palabras huérfanas */
.q, .match-verdict, .verdict p, .mission, .friends-fig figcaption, .hero-figure figcaption, .sub-h { text-wrap: balance; }
/* Cifras y numerales en mono siempre tabulares, para que columnas y montos se alineen */
.label, .tag, .n, .when, .chip, .state, .nego-tag, .tl .d, .counts b, .shared b, .bills-split b, .item .mono, .price { font-variant-numeric: tabular-nums; }

/* ---------- Estados (símbolo + texto, nunca solo color) ---------- */
.state { display: inline-flex; align-items: center; gap: 6px; font: 500 .75rem/1.2 var(--mono); letter-spacing: .02em; white-space: nowrap; }
.state .i { width: 15px; height: 15px; }
.state.ok { color: var(--success); }
.state.miss { color: var(--danger); }
.state.warn { color: var(--warning); }
.state.none { color: var(--muted); }
/* Próximamente: funcionalidad aún no operativa */
.soon { display: inline-flex; align-items: center; font: 500 .6875rem/1 var(--mono); letter-spacing: .08em; text-transform: uppercase; color: var(--muted); border: 1px dashed var(--line-strong); border-radius: 4px; padding: 4px 6px; white-space: nowrap; vertical-align: middle; }

/* ---------- Botones ---------- */
.btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: var(--action-height); padding: 0 20px; border-radius: var(--action-radius); border: 1px solid transparent; font: 500 .9375rem/1 var(--sans); text-decoration: none; white-space: nowrap; }
.btn-brand { background: var(--brand); color: #fff; }
.btn-brand:hover { background: #5A1114; }
.btn-paper { background: var(--paper); color: var(--brand); }
.btn-paper:hover { background: var(--surface); }
.btn-ghost { background: transparent; color: var(--ink); border-color: var(--line-strong); }
.btn-ghost:hover { border-color: var(--ink); }
.btn-ghost-light { background: transparent; color: #fff; border-color: rgba(255,255,255,.5); }
.btn-ghost-light:hover { border-color: #fff; background: rgba(255,255,255,.08); }
.btn-sm { min-height: 38px; padding: 0 14px; font-size: .9rem; }
.btn-lg { min-height: 52px; padding: 0 24px; }
.link-arrow { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; color: var(--brand); font-weight: 500; font-size: .9375rem; text-decoration: none; }
.link-arrow:hover { text-decoration: underline; text-underline-offset: 3px; }
/* Enlaces a la demo de la app (se abren en otra pestaña). */
.app-links { display: flex; flex-wrap: wrap; gap: 0 20px; margin: 4px 0 0; }
/* Botón seguido de un enlace secundario: separación constante */
.btn + .link-arrow { margin-left: 16px; }

/* Respuesta al presionar: en pointer-down (100 ms); al soltar vuelve con el resorte.
   Todo lo que se puede tocar responde igual; los enlaces de texto escalan desde su borde izquierdo. */
.btn, .nav-links a, .mnav a, .brand, .menu-btn, .role, .sit-card, .link-arrow, .fgrid ul a {
  transition: transform var(--spring-t) var(--spring), opacity .15s ease, background-color .15s ease, border-color .15s ease, color .15s ease;
}
.link-arrow, .fgrid ul a, .mnav a:not(.btn) { transform-origin: left center; }
.btn:active, .nav-links a:active, .mnav a:active, .brand:active, .menu-btn:active, .role:active, .link-arrow:active, .fgrid ul a:active {
  transform: scale(var(--press)); transition: transform var(--press-t) ease-out, opacity .15s ease, background-color .15s ease, border-color .15s ease, color .15s ease;
}
/* Superficies anchas: escala menor para no "viajar" */
.sit-card:active, .role:active { transform: scale(var(--press-wide)); transition: transform var(--press-t) ease-out, border-color .15s ease; }
/* Botones compactos: el área táctil llega a 44 px sin cambiar su tamaño visual */
.btn-sm { position: relative; }
.btn-sm::before { content: ""; position: absolute; inset: -3px -2px; }

/* ---------- Tarjetas sobrias ---------- */
.card { background: var(--paper); border: 1px solid var(--line); border-radius: var(--r-lg); padding: clamp(18px, 2.4vw, 24px); box-shadow: var(--shadow); }
.card-h { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px 12px; flex-wrap: wrap; padding-bottom: 14px; margin-bottom: 4px; border-bottom: 1px solid var(--line); }
.card-h b { display: block; font-weight: 500; font-size: 1rem; }
.card-h small { color: var(--muted); font-size: .9rem; }
.row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 16px; align-items: center; padding: 12px 0; border-bottom: 1px dashed var(--line); font-size: .9375rem; }
.row:last-child { border-bottom: 0; }
.row small { display: block; color: var(--muted); font-size: .9rem; margin-top: 1px; }
.row .mono { white-space: nowrap; }
.ico { width: 40px; height: 40px; border-radius: var(--r); display: grid; place-items: center; flex: none; background: var(--surface); color: var(--ink); }
.ico .i { width: 22px; height: 22px; }
.av { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; flex: none; background: var(--surface); color: var(--ink-2); font: 500 .75rem/1 var(--mono); }

/* ---------- Canvas punteado (solo compatibilidad, amigos, contrato) ---------- */
.canvas { background-color: var(--canvas); background-image: radial-gradient(58% 48% at 12% 8%, rgba(107,21,24,.055), transparent 72%), radial-gradient(52% 44% at 94% 22%, rgba(176,168,64,.07), transparent 72%), radial-gradient(70% 62% at 55% 108%, rgba(200,149,106,.07), transparent 72%); }
/* Conectores discontinuos */
.dash-v { width: 0; height: 24px; margin: 0 auto; border-left: 1.25px dashed var(--muted); }

/* ---------- Secciones ---------- */
section { padding: clamp(64px, 8vw, 104px) 0; }
.band + .band { border-top: 1px solid var(--line); }
.canvas + .band, .band + .canvas { border-top: 0; }

/* =========================================================
   1. Nav oscura flotante
   ========================================================= */
.nav { position: sticky; top: env(safe-area-inset-top, 0px); z-index: 30; padding: 12px var(--gutter) 0; }
.nav-bar { position: relative; max-width: calc(1200px - 2 * var(--gutter)); margin: 0 auto; background: var(--paper); color: var(--ink); border: 1px solid var(--line); border-radius: var(--r-lg); display: flex; align-items: center; gap: 8px; min-height: 56px; padding: 6px 8px 6px 16px; box-shadow: 0 8px 24px -18px rgba(31,27,25,.28); }
.brand { display: inline-flex; align-items: center; min-height: 44px; margin-right: 12px; border-radius: 6px; text-decoration: none; }
.logo { display: block; width: auto; height: 24px; }
.nav-links { display: flex; gap: 2px; flex: 1; justify-content: center; }
.nav-links a { display: inline-flex; align-items: center; min-height: 44px; color: var(--ink); text-decoration: none; font-size: .9rem; font-weight: 500; letter-spacing: .005em; padding: 0 10px; border-radius: 6px; opacity: .88; }
.nav-links a:hover { opacity: 1; background: rgba(31,27,25,.05); }
.nav-cta { display: flex; gap: 6px; margin-left: auto; }
/* Barra blanca: botón secundario en tinta. */
.btn-ghost-nav { background: transparent; color: var(--ink); border-color: var(--line); }
.btn-ghost-nav:hover { border-color: var(--ink); background: rgba(31,27,25,.04); }
.menu-btn { display: none; margin-left: auto; min-height: var(--action-height); padding: 0 14px; border-radius: var(--action-radius); border: 1px solid var(--line); background: transparent; color: var(--ink); font-weight: 500; font-size: .875rem; }
.menu-btn[aria-expanded="true"] { background: rgba(31,27,25,.06); border-color: var(--line-strong); }
.mnav { display: none; }
@media (max-width: 1100px) {
  .nav-links, .nav-cta { display: none; }
  .menu-btn { display: inline-flex; align-items: center; }
  .mnav { position: absolute; top: calc(100% + 8px); left: 0; right: 0; display: grid; gap: 2px; padding: 8px; background: var(--paper); border: 1px solid var(--line); border-radius: var(--r-lg); max-height: calc(100dvh - 96px); overflow-y: auto; overscroll-behavior: contain; box-shadow: 0 16px 32px -20px rgba(31,27,25,.35);
    opacity: 0; transform: translateY(-6px) scale(.98); transform-origin: calc(100% - 40px) 0; visibility: hidden; pointer-events: none;
    transition: opacity .18s ease, transform var(--spring-t) var(--spring), visibility 0s linear var(--spring-t); }
  .mnav[data-open="true"] { opacity: 1; transform: none; visibility: visible; pointer-events: auto; transition: opacity .16s ease, transform var(--spring-t) var(--spring), visibility 0s; }
  .mnav a { text-decoration: none; font-weight: 500; }
  /* Solo los enlaces de texto: los botones conservan su color y forma de píldora, como en la barra */
  .mnav a:not(.btn) { color: var(--ink); padding: 12px; border-radius: 6px; transform-origin: left center; }
  .mnav a:not(.btn):hover { background: rgba(31,27,25,.05); }
  .mnav .mnav-cta { display: grid; grid-template-columns: 1fr; gap: 8px; margin-top: 6px; padding-top: 10px; border-top: 1px solid var(--line); }
  .mnav .mnav-cta a { padding: 0 14px; }
}

/* =========================================================
   2. Hero
   ========================================================= */
.hero { padding: 16px 0 0; }
.hero-panel--old { position: relative; overflow: hidden; isolation: isolate; border-radius: var(--r-lg); color: #fff; background: #2a3a28 linear-gradient(130deg, #AEA432 0%, #7a9a6a 40%, #CEDAFF 100%); }
.hero-bg { position: absolute; inset: 0; width: 100%; height: 100%; z-index: -2; display: block; }
.hero-shade { position: absolute; inset: 0; z-index: -1; background: radial-gradient(ellipse 70% 80% at 50% 50%, rgba(20,30,20,.52) 0%, rgba(20,30,20,.30) 55%, rgba(20,30,20,.08) 100%); }
.hero-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(24px, 4vw, 56px); align-items: center; padding: clamp(40px, 6vw, 72px) clamp(24px, 5vw, 64px); min-height: min(70vh, 560px); }
.hero-copy { display: grid; gap: 20px; max-width: 760px; margin-inline: auto; justify-items: center; text-align: center; }
.hero h1 { color: #fff; text-shadow: 0 2px 24px rgba(30,6,4,.3); }
.hero .sub { font-size: clamp(1rem, 1.4vw, 1.125rem); color: rgba(255,255,255,.88); max-width: 52ch; margin-inline: auto; }
.hero-ctas { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 4px; justify-content: center; }
/* Recorrido del hero: 4 pasos en columnas iguales sobre una línea fina. */
.hero-path { list-style: none; margin: 10px 0 0; padding: 18px 0 0; border-top: 1px solid rgba(255,255,255,.22); display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); width: min(100%, 500px); }
.hero-path li { position: relative; display: grid; gap: 6px; padding-inline: 6px; justify-items: center; font-size: .9375rem; font-weight: 500; line-height: 1.2; letter-spacing: -.005em; color: #fff; }
.hero-path li::before { content: ""; position: absolute; top: -19px; left: 50%; transform: translateX(-50%); width: 24px; height: 2px; border-radius: 2px; background: rgba(255,255,255,.9); }
.hero-path .n { font: 500 .6875rem/1 var(--mono); letter-spacing: .08em; color: rgba(255,255,255,.62); }
.hero-figure { margin: 0; justify-self: end; width: min(100%, 360px); background: var(--paper); color: var(--ink); border-radius: var(--r-lg); padding: 24px 24px 18px; display: grid; gap: 14px; }
.hero-figure img { display: block; width: 100%; max-width: 320px; margin: 0 auto; }
.hero-figure figcaption { font: 400 1.0625rem/1.3 var(--display); letter-spacing: -.005em; color: var(--ink); padding-top: 12px; border-top: 1px dashed var(--line-strong); text-wrap: balance; }
@media (max-width: 860px) {
  .hero-grid { grid-template-columns: minmax(0, 1fr); min-height: 0; }
  .hero-shade { background: linear-gradient(180deg, rgba(20,30,20,.6) 0%, rgba(20,30,20,.4) 60%, rgba(20,30,20,.15)); }
  .hero-figure { justify-self: start; width: min(100%, 340px); padding: 18px 18px 14px; }
  .hero-figure img { max-width: 220px; }
}
@media (max-width: 520px) {
  .hero-ctas .btn { flex: 1 1 100%; }
  .hero-path { max-width: none; }
  .hero-path li { font-size: .875rem; padding-inline: 2px; }
}

/* =========================================================
   3. ¿Qué estás buscando?  (protagonista: burdeo)
   ========================================================= */
.sits { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.sit-card { height: 100%; display: grid; grid-template-rows: auto 1fr; gap: 0; text-decoration: none; color: inherit; background: var(--paper); border: 1px solid var(--line); border-radius: var(--r-lg); overflow: hidden; box-shadow: var(--shadow); }
/* Elevación al pasar el mouse (solo dispositivos con hover): la tarjeta sube 2 px con el resorte
   y una sombra suave aparece por opacidad en una capa aparte (no se anima box-shadow). */
.sits > li { position: relative; isolation: isolate; }
.sits > li::after { content: ""; position: absolute; inset: 0; z-index: -1; border-radius: var(--r-lg); box-shadow: 0 14px 28px -20px rgba(31,27,25,.4); opacity: 0; pointer-events: none; transition: opacity .2s ease, transform var(--spring-t) var(--spring); }
@media (hover: hover) and (pointer: fine) {
  .sit-card:hover { border-color: var(--line-strong); transform: translateY(-2px); }
  .sits > li:hover::after { opacity: 1; transform: translateY(-2px); }
  .sit-card:hover .sit-go { transform: translateX(3px); }
}
.sit-fig { position: relative; height: 132px; background: var(--paper); display: flex; align-items: flex-end; justify-content: center; overflow: hidden; }
.sit-fig img { display: block; height: 124px; width: auto; max-width: none; }
.sit-fig.photo img { width: 100%; height: 100%; object-fit: cover; }
.sit-fig.crop img { height: 190px; margin-bottom: -60px; }
.sit-fig .ico { align-self: center; width: 56px; height: 56px; background: var(--paper); color: var(--brand); }
.sit-fig .ico .i { width: 28px; height: 28px; }
.sit-body { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 12px; align-items: start; padding: 16px 18px 18px; }
.sit-body h3 { font: 500 1.0625rem/1.3 var(--sans); letter-spacing: -.01em; }
.sit-body p { grid-column: 1 / -1; color: var(--muted); font-size: .875rem; }
.sit-go { color: var(--brand); width: 20px; height: 20px; margin-top: 2px; transition: transform var(--spring-t) var(--spring); }
@media (max-width: 960px) { .sits { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 560px) {
  .sits { grid-template-columns: minmax(0, 1fr); }
  .sit-card { grid-template-rows: none; grid-template-columns: 104px minmax(0, 1fr); }
  .sit-fig { height: auto; min-height: 112px; }
  .sit-fig img { height: 100px; }
  .sit-fig.crop img { height: 150px; margin-bottom: -46px; }
  .sit-fig .ico { width: 48px; height: 48px; }
}


/* =========================================================
   15. Registro
   ========================================================= */
.signup { background: var(--paper); border: 1px solid var(--line); border-radius: var(--r-lg); padding: clamp(24px, 5vw, 56px); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(24px, 4vw, 48px); align-items: center; }
.signup .lead { margin-top: 12px; }
.role-select { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 14px; }
.role { position: relative; text-align: left; display: grid; gap: 4px; align-content: start; min-height: 72px; padding: 14px 42px 14px 14px; border-radius: var(--r); border: 1px solid var(--line-strong); background: var(--paper); color: var(--ink); }
.role b { font: 600 .74rem/1.3 var(--sans); letter-spacing: .1em; text-transform: uppercase; }
.role span { font-size: .875rem; color: var(--muted); }
@media (hover: hover) { .role:hover { border-color: var(--ink-2); } }
.role[aria-checked="true"] { border-color: var(--brand); background: var(--brand-tint); box-shadow: inset 0 0 0 1px var(--brand); }
.role[aria-checked="true"] b { color: var(--brand); }
/* Indicador de radio (estado visible también sin color): anillo fijo + punto que entra con el resorte */
.role::before, .role::after { content: ""; position: absolute; border-radius: 50%; }
.role::before { top: 14px; right: 14px; width: 18px; height: 18px; border: 1.5px solid var(--line-strong); background: var(--paper); transition: border-color .15s ease; }
.role::after { top: 18px; right: 18px; width: 10px; height: 10px; background: var(--brand); transform: scale(0); opacity: 0; transition: transform var(--spring-t) var(--spring), opacity .15s ease; }
.role[aria-checked="true"]::before { border-color: var(--brand); }
.role[aria-checked="true"]::after { transform: scale(1); opacity: 1; }
.auth-buttons { display: grid; gap: 10px; }
.auth-btn { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 50px; border-radius: var(--r); border: 1px solid var(--line-strong); background: var(--paper); color: var(--ink); font: 500 .9375rem/1 var(--sans); padding: 0 18px; cursor: pointer; transition: background .15s, box-shadow .15s; }
.auth-btn:hover { background: var(--surface); box-shadow: 0 2px 8px rgba(31,27,25,.08); }
.auth-btn svg { flex: none; }
.auth-sep { display: flex; align-items: center; gap: 12px; color: var(--muted); font: 400 .8125rem/1 var(--sans); }
.auth-sep::before, .auth-sep::after { content: ""; flex: 1; height: 1px; background: var(--line-strong); }
.auth-email { border-style: dashed; color: var(--ink-2); }
.auth-email-form { display: grid; gap: 10px; }
.auth-email-form[hidden] { display: none; }
.auth-email-form input[type="text"], .auth-email-form input[type="email"], .auth-email-form input[type="password"] { min-height: 48px; border-radius: var(--r); border: 1px solid var(--line-strong); background: var(--paper); color: var(--ink); font: 400 .9375rem/1 var(--sans); padding: 0 16px; }
.auth-email-form input:focus { outline: 2px solid var(--brand); outline-offset: -1px; }
.auth-toggle { background: none; border: none; color: var(--muted); font: 400 .8125rem/1 var(--sans); cursor: pointer; padding: 4px 0; text-align: center; }
.auth-toggle:hover { color: var(--ink); }
.auth-err { color: #c0392b; font: 400 .8125rem/1.4 var(--sans); margin: 0; text-align: center; }
.done { padding: 16px; border-radius: var(--r); background: var(--match-soft); color: var(--ink); font-size: .9375rem; transform-origin: left top; transition: opacity var(--fade-t) ease, transform var(--spring-t) var(--spring); }
.done:focus { outline: none; }
.done:focus-visible { outline: 2px solid var(--brand); outline-offset: 3px; }
/* El mensaje de éxito aparece donde estaba el formulario, desde su mismo lugar */
@starting-style { .done { opacity: 0; transform: translateY(4px); } }
@media (max-width: 860px) { .signup { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 460px) { .role-select { grid-template-columns: minmax(0, 1fr); } }

/* =========================================================
   16. Footer editorial
   ========================================================= */
footer { padding: clamp(56px, 7vw, 80px) 0 36px; border-top: 1px solid var(--line); background: var(--paper); }
.fgrid { display: grid; grid-template-columns: minmax(0, 1.5fr) repeat(3, minmax(0, 1fr)); gap: 28px; }
.fgrid .logo { height: 30px; }
.mission { font: 400 clamp(1.4rem, 2.2vw, 1.75rem)/1.2 var(--display); letter-spacing: -.012em; max-width: 22ch; margin-top: 16px; }
.fgrid h3 { margin-bottom: 12px; }
.fgrid ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 0; font-size: .875rem; color: var(--ink-2); }
.fgrid li { min-height: 40px; display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; }
.fgrid li:has(.soon) { padding-block: 6px; }
.fgrid a { text-decoration: none; color: var(--ink-2); display: inline-flex; align-items: center; min-height: 40px; }
.fgrid a:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; }
/* Silueta de Santiago en lugar de la línea divisoria. En pantallas angostas se recorta a los costados y conserva el centro. */
.skyline { display: block; width: 100%; height: auto; margin-top: 24px; max-height: 100px; object-fit: cover; opacity: 0.45; }
.legal { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-top: 0; padding-top: 14px; border-top: 1px solid #C8956A; font-size: .9rem; color: var(--muted); }
@media (max-width: 860px) { .fgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .fgrid > div:first-child { grid-column: 1 / -1; } }
@media (max-width: 420px) { .fgrid { grid-template-columns: minmax(0, 1fr); } }

/* ---------- Movimiento reducido: sin escala ni desplazamiento; fundidos cortos ---------- */
@media (prefers-reduced-motion: reduce) {
  :root { --press: 1; --spring: ease; --spring-t: .18s; }
  html { scroll-behavior: auto; }
  /* Presionar: se atenúa en lugar de escalar */
  .btn:active, .nav-links a:active, .mnav a:active, .brand:active, .menu-btn:active, .role:active, .link-arrow:active, .sit-card:active, .faq summary:active, .fgrid ul a:active { transform: none; opacity: .72; }
  /* Sin elevación ni desplazamientos: solo fundidos */
  .sit-card:hover, .sits > li:hover::after, .sit-card:hover .sit-go { transform: none !important; }
  .mnav, .mnav[data-open="true"] { transform: none !important; }
  .faq .ans, .faq details[data-state] .ans { transform: none !important; }
  .faq .plus { transition: background-color .18s ease, color .18s ease, border-color .18s ease; }
  .role::after { transform: none; }
  .done { transform: none; }
  @starting-style { .done { transform: none; } .faq details[open] .ans { transform: none; } }
}

/* ---------- Más contraste ---------- */
@media (prefers-contrast: more) {
  :root { --muted: #4A423C; --ink-2: #2A2420; --line: #A99E92; --line-strong: #7D7268; }
  .hero-shade { background: rgba(26,8,6,.78); }
  .nav-links a { opacity: 1; }
  :focus-visible { outline-width: 3px; outline-offset: 2px; }
  /* Bordes sólidos y definidos */
  .lane-portal, .lane-portal .steps-h li.end, .appl.is-miss, .variant, .soon { border-style: solid; }
  .row, .explain li, .req-row, .item { border-bottom-style: solid; }
  .plan li, .person dl div, .tl li + li, .verif li, .appl .checks { border-top-style: solid; }
  .nav-bar, .mnav, .card, .sit-card, .plan, .lane, .person, .appl, .nego, .phase, .receipt, .signup, .role, .auth-btn { border-color: var(--line-strong); }
  .btn-ghost-light { border-color: #fff; }
  .calc input { border-color: rgba(255,255,255,.6); }
  .plan.calc .label, .calc label, .calc .field span, .calc .note, .calc .out .big dd small { color: #EFE9E2; }
  .calc .out dt, .how .lead-card .n, .how .lead-card p, .verif small { color: #F2ECE5; }
  .hero .sub, .hero-path .n { color: #fff; }
}

.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}
  #objetivo .obj-cols{display:grid;grid-template-columns:1fr 1fr;gap:20px}
  #objetivo .obj-card{border-radius:var(--r-lg);padding:24px;border:1px solid var(--line)}
  #objetivo .obj-problem{background:var(--brand-tint);border-color:var(--brand-soft)}
  #objetivo .obj-solution{background:#EEF4EA;border-color:#CADBC0}
  #objetivo .obj-problem .label{color:var(--brand)}
  #objetivo .obj-solution .label{color:var(--success)}
  #objetivo .obj-lead{font:400 15px/1.55 var(--sans);color:var(--ink-2);margin:10px 0 16px}
  #objetivo .obj-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
  #objetivo .obj-list li{font:400 14px/1.5 var(--sans);color:var(--ink-2);padding-left:20px;position:relative}
  #objetivo .obj-list li::before{content:"—";position:absolute;left:0;color:var(--brand)}
  #objetivo .obj-check li::before{content:"✓";color:var(--success);font-weight:700}
  #objetivo .obj-list b{color:var(--ink)}
  #explorar .exp-controls{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:18px}
  #explorar .exp-communes{display:flex;flex-wrap:wrap;gap:8px}
  #explorar .exp-chip{font:500 14px/1 var(--sans);color:var(--ink-2);background:var(--paper);border:1px solid var(--line-strong);border-radius:999px;padding:13px 15px;cursor:pointer;transition:all .15s}
  #explorar .exp-chip[aria-pressed="true"]{background:var(--brand);color:#fff;border-color:var(--brand)}
  #explorar .exp-selects{display:flex;gap:10px;flex-wrap:wrap}
  #explorar select.exp-sel{font:500 14px var(--sans);color:var(--ink);background:var(--paper);border:1px solid var(--line-strong);border-radius:var(--r);padding:10px 12px;cursor:pointer}
  #explorar .exp-toggle{display:flex;background:var(--paper);border:1px solid var(--line-strong);border-radius:var(--r);padding:3px;margin-left:auto}
  #explorar .exp-toggle button{font:600 14px var(--sans);color:var(--ink-2);background:transparent;border:none;border-radius:6px;padding:13px 18px;cursor:pointer;transition:all .15s}
  #explorar .exp-toggle button[aria-pressed="true"]{background:var(--brand);color:#fff}
  #explorar .exp-count{font:500 14px var(--sans);color:var(--muted);margin:0 0 14px}
  #explorar .exp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:18px}
  #explorar .exp-card{background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);overflow:hidden;cursor:pointer;transition:transform .15s,box-shadow .15s;text-align:left;padding:0;font:inherit}
  #explorar .exp-card:hover{transform:translateY(-2px);box-shadow:0 6px 20px rgba(31,27,25,.1)}
  #explorar .exp-photo{height:148px;position:relative;display:flex;align-items:flex-start;justify-content:space-between;padding:10px;overflow:hidden}
  #explorar .exp-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  #explorar .exp-badge,#explorar .exp-tag{position:relative;z-index:1}
  #explorar .exp-badge{font:600 12px var(--sans);background:rgba(255,255,255,.92);color:var(--brand);border-radius:999px;padding:4px 10px}
  #explorar .exp-tag{font:500 12px var(--sans);background:rgba(31,27,25,.55);color:#fff;border-radius:999px;padding:4px 10px}
  #explorar .exp-body{padding:14px 16px}
  #explorar .exp-body h3{font:600 15px var(--sans);color:var(--ink);margin:0 0 3px}
  #explorar .exp-meta{font:400 14px var(--sans);color:var(--muted);margin:0 0 10px}
  #explorar .exp-price{font:600 18px var(--mono);color:var(--brand)}
  #explorar .exp-price span{font:400 12px var(--sans);color:var(--muted)}
  #explorar .exp-mapwrap{display:grid;grid-template-columns:1fr;gap:18px;align-items:start}
  #explorar .exp-mapwrap.has-active{grid-template-columns:1fr 300px}
  #explorar .exp-map{position:relative;height:calc(100vh - 200px);min-height:500px;border-radius:var(--r-lg);overflow:hidden;border:1px solid var(--line)}
  #explorar .exp-map::before{content:"";position:absolute;inset:0;background-image:linear-gradient(var(--line) 1px,transparent 1px),linear-gradient(90deg,var(--line) 1px,transparent 1px);background-size:46px 46px;opacity:.4}
  #explorar .exp-pin{position:absolute;transform:translate(-50%,-100%);background:var(--brand);color:#fff;border:2px solid #fff;border-radius:999px;padding:6px 11px;font:700 14px var(--mono);cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.22);white-space:nowrap;transition:transform .12s}
  #explorar .exp-pin[aria-pressed="true"]{background:var(--ink);z-index:5;transform:translate(-50%,-100%) scale(1.06)}
  #explorar .exp-zone{position:absolute;transform:translate(-50%,-50%);font:600 11px var(--sans);letter-spacing:.04em;text-transform:uppercase;color:var(--muted);pointer-events:none}
  #explorar .exp-detail-card{background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);overflow:hidden;cursor:pointer;box-shadow:var(--shadow)}
  #explorar .exp-empty{text-align:center;padding:48px 20px;color:var(--muted);font:400 14px var(--sans);grid-column:1/-1}
  @media(max-width:720px){#explorar .exp-mapwrap.has-active{grid-template-columns:1fr}#explorar .exp-toggle{margin-left:0}}

#modelo-contrato .modelo{background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);margin:0 0 24px;overflow:hidden}
  #modelo-contrato .modelo>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px;font:600 15px var(--sans);color:var(--ink)}
  #modelo-contrato .modelo>summary::-webkit-details-marker{display:none}
  #modelo-contrato .modelo[open]>summary{border-bottom:1px solid var(--line)}
  #modelo-contrato .modelo[open]>summary .i{transform:rotate(90deg)}
  #modelo-contrato .modelo-doc{padding:22px 24px;font:400 14px/1.6 var(--sans);color:var(--ink-2)}
  #modelo-contrato .modelo-ttl{font:600 15px var(--mono);letter-spacing:.04em;color:var(--ink);text-align:center;margin:0 0 14px}
  #modelo-contrato .modelo-intro{margin:0 0 14px}
  #modelo-contrato .modelo-cl{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:11px}
  #modelo-contrato .modelo-cl b{color:var(--ink)}
  #modelo-contrato .modelo-foot{margin:16px 0 0;padding-top:14px;border-top:1px solid var(--line);color:var(--muted);font-size:14px}
  #modelo-contrato .legal>.label{display:block;margin:0 0 12px;color:var(--brand)}
  #modelo-contrato .legal-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}
  #modelo-contrato .legal-card{background:var(--brand-tint);border:1px solid var(--brand-soft);border-radius:var(--r-lg);padding:18px 20px}
  #modelo-contrato .legal-card h3{font:600 15px var(--sans);color:var(--brand);margin:0 0 8px}
  #modelo-contrato .legal-card p{font:400 14px/1.55 var(--sans);color:var(--ink-2);margin:0}
  #modelo-contrato .legal-card b{color:var(--ink)}
  #modelo-contrato .legal-note{font:400 14px var(--sans);color:var(--muted);margin:14px 0 0}
  #pagos .pay-wrap{display:grid;grid-template-columns:1.2fr .9fr;gap:22px;align-items:start}
  #pagos .pay-flow{display:flex;flex-direction:column;gap:14px}
  #pagos .pay-node{background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);padding:16px 18px;display:flex;flex-direction:column;gap:3px;transition:border-color .3s,box-shadow .3s}
  #pagos .pay-node b{font:600 15px var(--sans);color:var(--ink)}
  #pagos .pay-node small{font:400 14px var(--sans);color:var(--muted)}
  #pagos .pay-ico{font:600 12px var(--mono);color:var(--brand);background:var(--brand-soft);border-radius:999px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;margin-bottom:4px}
  #pagos .pay-node.on{border-color:var(--brand);box-shadow:0 4px 16px rgba(107,21,24,.12)}
  #pagos .pay-node.done .pay-ico{background:var(--success);color:#fff}
  #pagos .pay-arrow{color:var(--line-strong);text-align:center;font-size:18px}
  #pagos .pay-card{background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);padding:22px}
  #pagos .pay-row{display:flex;justify-content:space-between;align-items:baseline;font:500 14px var(--sans);color:var(--ink);padding:6px 0}
  #pagos .pay-row.sub{color:var(--muted);font-weight:400;font-size:14px}
  #pagos .pay-row.total{font:600 16px var(--sans)}
  #pagos .pay-row.total .mono{color:var(--brand);font-size:18px}
  #pagos .pay-divider{height:1px;background:var(--line);margin:8px 0}
  #pagos .pay-status{font:600 14px var(--sans);text-align:center;border-radius:999px;padding:8px;margin:12px 0 14px;background:var(--surface);color:var(--muted)}
  #pagos .pay-status[data-state="proc"]{background:var(--match-soft);color:#6B6410}
  #pagos .pay-status[data-state="done"]{background:#EAF2E5;color:var(--success)}
  #pagos .pay-note{display:flex;gap:10px;align-items:flex-start;margin:14px 0 0;font:400 14px/1.5 var(--sans);color:var(--ink-2);background:var(--surface);border-radius:var(--r);padding:12px 14px}
  #pagos .pay-note .i{flex:0 0 auto;color:var(--brand);margin-top:2px}
  /* KYC modal */
  .kyc-ov{position:fixed;inset:0;background:rgba(31,27,25,.5);z-index:400;display:flex;align-items:center;justify-content:center;padding:16px}
  .kyc-ov[hidden]{display:none}
  .kyc-modal{background:var(--paper);border-radius:var(--r-lg);width:460px;max-width:100%;max-height:90vh;overflow:auto;box-shadow:0 24px 70px rgba(0,0,0,.3)}
  .kyc-head{padding:22px 24px 16px;border-bottom:1px solid var(--line)}
  .kyc-head .label{color:var(--brand)}
  .kyc-head h3{font:600 19px var(--sans);color:var(--ink);margin:6px 0 4px}
  .kyc-head p{font:400 14px/1.5 var(--sans);color:var(--muted);margin:0}
  .kyc-modal > .kyc-x{position:absolute;top:14px;right:14px;background:var(--surface);border:none;border-radius:8px;width:34px;height:34px;font-size:16px;cursor:pointer;color:var(--ink-2);z-index:1}
  .kyc-body{padding:20px 24px 24px}
  .kyc-steps{list-style:none;margin:0 0 18px;padding:0;display:flex;flex-direction:column;gap:12px}
  .kyc-step{display:flex;gap:12px;align-items:flex-start;padding:14px;border:1px solid var(--line);border-radius:var(--r);background:var(--surface);opacity:.55;transition:opacity .25s}
  .kyc-step.active{opacity:1;border-color:var(--brand-soft);background:var(--brand-tint)}
  .kyc-step.ok{opacity:1;border-color:#CADBC0;background:#EEF4EA}
  .kyc-dot{flex:0 0 auto;width:26px;height:26px;border-radius:999px;background:var(--paper);border:1px solid var(--line-strong);display:flex;align-items:center;justify-content:center;font:600 12px var(--mono);color:var(--muted)}
  .kyc-step.active .kyc-dot{background:var(--brand);border-color:var(--brand);color:#fff}
  .kyc-step.ok .kyc-dot{background:var(--success);border-color:var(--success);color:#fff}
  .kyc-step b{font:600 14px var(--sans);color:var(--ink);display:block;margin-bottom:2px}
  .kyc-step small{font:400 14px/1.45 var(--sans);color:var(--muted)}
  .kyc-bar{height:4px;background:var(--line);border-radius:999px;overflow:hidden;margin:8px 0 0}
  .kyc-bar i{display:block;height:100%;width:0;background:var(--brand);transition:width .5s linear}
  .kyc-done{text-align:center;padding:8px 0 4px}
  .kyc-done .kyc-check{width:48px;height:48px;border-radius:999px;background:var(--success);color:#fff;display:flex;align-items:center;justify-content:center;font-size:24px;margin:0 auto 12px}
  @media(max-width:720px){#pagos .pay-wrap{grid-template-columns:1fr}#pagos .pay-flow{flex-direction:column}}
  #pagos .venti-strip{margin-top:22px;background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);padding:20px 22px}
  #pagos .venti-head{display:flex;flex-direction:column;gap:2px;margin-bottom:14px}
  #pagos .venti-head b{font:600 15px var(--sans);color:var(--ink)}
  #pagos .venti-head span{font:400 14px var(--sans);color:var(--muted)}
  #pagos .venti-feats{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}
  #pagos .venti-feats li{position:relative;padding-left:20px;font:400 14px/1.45 var(--sans);color:var(--ink-2)}
  #pagos .venti-feats li::before{content:"✓";position:absolute;left:0;color:var(--success);font-weight:700}
  #metodologia .logic-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;margin-bottom:28px}
  #metodologia .logic-card{background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);padding:20px 22px;border-top:3px solid var(--line-strong)}
  #metodologia .logic-card.lc-r{border-top-color:var(--brand)}
  #metodologia .logic-card.lc-s{border-top-color:var(--match)}
  #metodologia .logic-card.lc-c{border-top-color:var(--people)}
  #metodologia .logic-tag{font:600 11px var(--sans);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
  #metodologia .logic-card h3{font:600 16px var(--sans);color:var(--ink);margin:6px 0 8px}
  #metodologia .logic-card p{font:400 14px/1.55 var(--sans);color:var(--ink-2);margin:0}
  #metodologia .modules>.label{display:block;margin:0 0 12px;color:var(--brand)}
  #metodologia .module-chips{list-style:none;margin:0 0 14px;padding:0;display:flex;flex-wrap:wrap;gap:8px}
  #metodologia .module-chips li{font:500 14px var(--sans);color:var(--ink-2);background:var(--paper);border:1px solid var(--line-strong);border-radius:999px;padding:8px 14px}
  #metodologia .module-note{font:400 14px/1.55 var(--sans);color:var(--muted);margin:0;max-width:70ch}
  #facts .facts-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;margin-bottom:26px}
  #facts .fact{background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);padding:20px 22px}
  #facts .fact-n{display:block;font:600 24px var(--display);color:var(--brand);margin-bottom:8px;font-variant-numeric:tabular-nums}
  #facts .fact p{font:400 14px/1.55 var(--sans);color:var(--ink-2);margin:0 0 10px}
  #facts .fact cite{font:500 12px var(--sans);font-style:normal;color:var(--muted)}
  #facts .checklist{background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);padding:22px 24px}
  #facts .checklist>.label{display:block;margin:0 0 14px;color:var(--brand)}
  #facts .check-list{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}
  #facts .check-list li{position:relative;padding-left:22px;font:400 14px/1.45 var(--sans);color:var(--ink-2)}
  #facts .check-list li::before{content:"";position:absolute;left:0;top:6px;width:10px;height:10px;border:2px solid var(--brand);border-radius:3px}
  /* --- polish: objetivo --- */
  #objetivo .obj-card{padding:26px 28px;border-radius:14px}
  #objetivo .obj-problem{background:var(--brand-tint);border-color:#E6CFCF}
  #objetivo .obj-solution{background:#EEF4EA;border-color:#CFE0C4}
  #objetivo .obj-card>.label{letter-spacing:.1em}
  #objetivo .obj-lead{font:400 15.5px/1.6 var(--sans);margin:12px 0 18px}
  #objetivo .obj-list li{font-size:14.5px;line-height:1.55}
  #objetivo .obj-list li::before{top:1px}
  /* --- polish: metodología --- */
  #metodologia .logic-card{padding:24px 24px 22px;border-radius:14px;border-top-width:4px;box-shadow:var(--shadow)}
  #metodologia .logic-tag{display:inline-block;margin-bottom:8px;padding:3px 10px;border-radius:999px;background:var(--surface)}
  #metodologia .logic-card.lc-r .logic-tag{color:var(--brand)}
  #metodologia .logic-card.lc-s .logic-tag{color:#6B6410;background:var(--match-soft)}
  #metodologia .logic-card.lc-c .logic-tag{color:var(--cobre-text,#8B5A2B)}
  #metodologia .logic-card h3{font:600 17px var(--sans);margin:2px 0 8px}
  #metodologia .logic-card p{font-size:14px;line-height:1.6}
  #metodologia .module-chips li{padding:9px 15px}
  /* --- polish: facts claim-led --- */
  #facts .fact{padding:24px 24px 20px;border-radius:14px;display:flex;flex-direction:column;gap:8px}
  #facts .fact-claim{font:500 17px/1.3 var(--display);color:var(--ink);margin:0}
  #facts .fact-sup{font:400 14px/1.55 var(--sans);color:var(--muted);margin:0}
  #facts .fact cite{margin-top:auto;padding-top:4px;font:500 12px var(--sans);font-style:normal;color:var(--brand)}
  #facts .fact-stat{background:var(--brand);border-color:var(--brand)}
  #facts .fact-stat .fact-claim{color:#fff}
  #facts .fact-stat .fact-sup{color:rgba(255,255,255,.82)}
  #facts .fact-stat cite{color:rgba(255,255,255,.7)}
  #facts .stat-row{display:flex;gap:18px;margin-bottom:4px}
  #facts .stat{display:flex;flex-direction:column;font:500 11px var(--sans);color:rgba(255,255,255,.75);letter-spacing:.04em;text-transform:uppercase}
  #facts .stat b{font:600 26px var(--display);color:#fff;line-height:1;margin-bottom:2px;font-variant-numeric:tabular-nums}
  #facts .checklist{border-radius:14px}
  /* --- polish: pagos --- */
  #pagos .pay-node{border-radius:14px;padding:18px 20px}
  #pagos .pay-card{border-radius:14px;padding:24px}
  #pagos .venti-strip{border-radius:14px}
  /* --- objetivo: problema + solución (estilo Problem Statement) --- */
  #objetivo .obj-problem-row{margin-bottom:24px}
  #objetivo .obj-problem-row>.label{color:var(--brand);letter-spacing:.1em}
  #objetivo .obj-problem-row .obj-lead{font:400 15.5px/1.6 var(--sans);color:var(--ink-2);margin:8px 0 0;max-width:72ch}
  #objetivo .symptoms{list-style:none;margin:16px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}
  #objetivo .symptoms li{background:var(--brand-tint);border:1px solid #E6CFCF;border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:3px}
  #objetivo .symptoms b{font:600 14px var(--sans);color:var(--brand)}
  #objetivo .symptoms span{font:400 12.5px/1.45 var(--sans);color:var(--ink-2)}
  #objetivo .sol-block{background:#EDF3E9;border:1px solid #CFE0C4;border-left:4px solid var(--success);border-radius:14px;padding:30px 32px}
  #objetivo .sol-label{color:var(--success);letter-spacing:.1em}
  #objetivo .sol-statement{font:500 23px/1.32 var(--display);color:var(--ink);margin:10px 0 12px;max-width:46ch;text-wrap:balance}
  #objetivo .sol-sub{font:400 14.5px/1.6 var(--sans);color:var(--ink-2);margin:0 0 24px;max-width:74ch}
  #objetivo .sol-cols{display:grid;grid-template-columns:1fr 1fr;gap:30px}
  #objetivo .col-label{display:block;font:600 12px var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--success);margin-bottom:14px;padding-bottom:8px;border-bottom:1px solid #CFE0C4}
  #objetivo .sol-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:11px}
  #objetivo .sol-list li{font:400 14px/1.5 var(--sans);color:var(--ink-2);padding-left:24px;position:relative}
  #objetivo .sol-list li::before{content:"✓";position:absolute;left:0;color:var(--success);font-weight:700}
  #objetivo .sol-flow li::before{content:"→"}
  #objetivo .sol-list b{color:var(--ink)}
  @media(max-width:640px){#objetivo .sol-cols{grid-template-columns:1fr;gap:22px}}
  /* metodología: glosario editorial (reemplaza tarjetas) */
  #metodologia .logic-defs{display:grid;grid-template-columns:repeat(3,1fr);column-gap:38px;row-gap:26px;margin-bottom:32px}
  #metodologia .logic-def{padding-top:16px;border-top:1px solid var(--line-strong)}
  #metodologia .logic-def h3{font:500 24px/1.1 var(--display);margin:0 0 3px}
  #metodologia .logic-def.lc-r h3{color:var(--brand)}
  #metodologia .logic-def.lc-s h3{color:#857B1C}
  #metodologia .logic-def.lc-c h3{color:#A8632E}
  #metodologia .logic-role{font:600 11px var(--sans);letter-spacing:.11em;text-transform:uppercase;color:var(--muted);margin:0 0 12px}
  #metodologia .logic-desc{font:400 14px/1.6 var(--sans);color:var(--ink-2);margin:0}
  @media(max-width:680px){#metodologia .logic-defs{grid-template-columns:1fr;row-gap:0}#metodologia .logic-def{padding:18px 0}}
  .mnav .mnav-group{font:600 11px var(--sans);letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin:16px 0 2px;padding:0 12px}
  .mnav .mnav-group:first-child{margin-top:0}
  #preguntas .faq-help{margin-top:22px;background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:22px 24px}
  #preguntas .faq-help>p{font:500 16px var(--sans);color:var(--ink);margin:0 0 14px}
  #preguntas .faq-help-ch{display:flex;flex-wrap:wrap;align-items:center;gap:12px}
  #preguntas .faq-help-ch span{font:400 15px/1.5 var(--sans);color:var(--ink-2)}
  #preguntas .faq-help-ch b{color:var(--ink)}
  #preguntas .faq-help-h{font:400 14px var(--sans);color:var(--muted);margin:12px 0 0}
  #equipo .equipo-lead{font:400 17px/1.6 var(--sans);color:var(--ink-2);max-width:70ch;margin:0}
  .kyc-head .kyc-demo{display:inline-block;margin-top:6px;font:600 11px var(--sans);letter-spacing:.04em;color:var(--warning);background:#FBEEDD;border-radius:999px;padding:3px 10px}
  #pagos .pay-demo{display:inline-block;margin-bottom:12px;font:600 11px var(--sans);letter-spacing:.05em;text-transform:uppercase;color:var(--warning);background:#FBEEDD;border-radius:999px;padding:4px 10px}


#explorar .exp-map::before{display:none}
  #explorar .exp-map .leaflet-container{font-family:var(--sans)}
  #explorar .exp-map .leaflet-control-attribution{font-size:10px}
  #explorar .map-price-pin{background:transparent;border:0}
  #explorar .map-price-pin span{display:block;background:#6B1518;color:#fff;border:0;border-radius:8px;padding:5px 10px;box-shadow:0 2px 10px rgba(107,21,24,.3);font:600 11px/1.2 var(--mono);white-space:nowrap;text-align:center;transition:transform .15s,box-shadow .15s;position:relative}
  #explorar .map-price-pin span::after{content:'';position:absolute;bottom:-6px;left:50%;transform:translateX(-50%);border-left:6px solid transparent;border-right:6px solid transparent;border-top:6px solid #6B1518}
  #explorar .map-price-pin.active span{transform:scale(1.12);box-shadow:0 4px 16px rgba(107,21,24,.35)}
  #explorar .map-ctrl{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 12px}
  #explorar .map-ctrl[hidden]{display:none!important}
  #explorar .map-ctrl .map-actions{display:flex;gap:8px;flex-wrap:wrap}
  #explorar .map-ctrl button{background:white;border:1px solid var(--line-strong);border-radius:999px;padding:8px 12px;font:500 12px var(--sans);color:var(--ink);cursor:pointer}
  #explorar .map-ctrl button:hover{border-color:var(--brand)}
  #explorar .map-ctrl .map-note{font:400 12px var(--sans);color:var(--muted)}
  @media(max-width:720px){#explorar .exp-map{height:440px}}

#explorar .exp-total{font:500 12.5px var(--sans);color:var(--muted);margin:2px 0 0}
  #prop-body .prop-photo img{width:100%;height:210px;object-fit:cover;display:block}
  #prop-body .prop-info{padding:18px 24px 24px}
  #prop-body .prop-info>.kyc-demo{display:inline-block;margin-bottom:8px}
  #prop-body h3{font:600 20px var(--display);color:var(--ink);margin:0 0 4px}
  #prop-body .prop-meta{font:400 14px var(--sans);color:var(--muted);margin:0 0 12px}
  #prop-body .prop-price{font:400 15px var(--sans);color:var(--ink-2);margin-bottom:14px}
  #prop-body .prop-price b{font:600 24px var(--mono);color:var(--brand)}
  #prop-body .prop-price span{font:400 13px var(--sans);color:var(--muted)}
  #prop-body .prop-note{font:400 14px/1.5 var(--sans);color:var(--ink-2);background:var(--surface);border-radius:10px;padding:12px 14px;margin:0 0 16px}
  #prop-body .prop-actions{display:flex;gap:10px;flex-wrap:wrap}
  #prop-body .prop-actions .btn{flex:1 1 auto}
  #prop-body .prop-visit-done{font:500 14px var(--sans);color:#3F6B2A;margin:12px 0 0}

#situaciones .paths{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:4px}
  #situaciones .path-card{text-align:left;background:var(--paper);border:1px solid var(--line-strong);border-radius:16px;padding:24px 26px;cursor:pointer;transition:border-color .15s,box-shadow .15s;font:inherit}
  #situaciones .path-card:hover{border-color:var(--brand);box-shadow:0 6px 20px rgba(31,27,25,.08)}
  #situaciones .path-card[aria-expanded="true"]{border-color:var(--brand);background:var(--brand-tint)}
  #situaciones .path-card h3{font:500 22px var(--display);color:var(--ink);margin:0 0 6px}
  #situaciones .path-card p{font:400 15px var(--sans);color:var(--muted);margin:0 0 14px}
  #situaciones .path-go{font:600 14px var(--sans);color:var(--brand)}
  #situaciones .path-sub{margin-top:22px}
  #situaciones .path-sub[hidden]{display:none}
  #situaciones .path-sub-t{font:600 12px var(--sans);letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:0 0 14px}
  @media(max-width:680px){#situaciones .paths{grid-template-columns:1fr}}

#explorar .exp-map .leaflet-container{background:var(--surface)}
  #explorar .map-fallback{position:absolute;left:12px;right:12px;bottom:12px;z-index:500;background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:10px 13px;font:400 13px/1.45 var(--sans);color:var(--ink-2);box-shadow:0 2px 10px rgba(0,0,0,.12)}

.proc-modal{width:580px;max-width:100%}
  .proc-head{padding:18px 24px 12px;border-bottom:1px solid var(--line)}
  .proc-role{display:flex;gap:4px;background:var(--surface);border-radius:999px;padding:3px;width:fit-content;margin-bottom:14px}
  .proc-role button{border:none;background:transparent;border-radius:999px;padding:6px 14px;font:600 12px var(--sans);color:var(--ink-2);cursor:pointer}
  .proc-role button[aria-pressed="true"]{background:var(--brand);color:#fff}
  .proc-steps{list-style:none;display:flex;gap:6px;margin:0;padding:0}
  .proc-steps li{flex:1;font:600 10px var(--sans);letter-spacing:.03em;text-transform:uppercase;color:var(--muted);text-align:center;padding-bottom:8px;border-bottom:2px solid var(--line)}
  .proc-steps li.active{color:var(--brand);border-bottom-color:var(--brand)}
  .proc-steps li.done{color:var(--success);border-bottom-color:var(--success)}
  .proc-body{padding:20px 24px 24px;max-height:62vh;overflow:auto}
  .chat-who{font:600 12px var(--sans);color:var(--muted);margin:0 0 8px}
  .chat{display:flex;flex-direction:column;gap:8px;margin-bottom:16px}
  .bubble{max-width:82%;padding:9px 13px;border-radius:14px;font:400 14px/1.4 var(--sans)}
  .bubble.other{align-self:flex-start;background:var(--surface);color:var(--ink);border-bottom-left-radius:4px}
  .bubble.me{align-self:flex-end;background:var(--brand);color:#fff;border-bottom-right-radius:4px}
  .proc-actions{display:flex;gap:10px;flex-wrap:wrap}
  .proc-actions .btn{flex:1 1 auto}
  .proc-note{font:400 13px/1.5 var(--sans);color:var(--muted);background:var(--surface);border-radius:10px;padding:12px 14px;margin:0 0 14px}
  .nego-row{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border:1px solid var(--line);border-radius:10px;margin-bottom:8px;font:400 14px var(--sans);color:var(--ink-2)}
  .nego-row b{font:600 16px var(--mono);color:var(--brand)}
  .nego-row.agreed{border-color:var(--brand);background:var(--brand-tint)}
  .proc-contract{border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin-bottom:16px;background:var(--paper)}
  .proc-contract h4{font:600 14px var(--mono);letter-spacing:.03em;text-align:center;margin:0 0 12px;color:var(--ink)}
  .proc-contract p{font:400 13px/1.55 var(--sans);color:var(--ink-2);margin:0 0 7px}
  .proc-contract mark{background:var(--brand-tint);color:var(--brand);font-weight:600;padding:0 3px;border-radius:3px}
  .sign-row{display:flex;gap:12px;margin-bottom:16px}
  .sign-card{flex:1;border:1px solid var(--line);border-radius:10px;padding:14px;text-align:center;transition:all .2s}
  .sign-card.signed{border-color:var(--success);background:#EAF2E5}
  .sign-card b{display:block;font:600 13px var(--sans);color:var(--ink);margin-bottom:6px}
  .sign-card .st{font:500 12px var(--sans);color:var(--muted)}
  .sign-card.signed .st{color:var(--success)}
  .pay2-row{display:flex;justify-content:space-between;font:500 14px var(--sans);color:var(--ink);padding:5px 0}
  .pay2-row.sub{color:var(--muted);font-weight:400;font-size:13px}
  .pay2-row.total{font:600 16px var(--sans);border-top:1px solid var(--line);margin-top:6px;padding-top:10px}
  .pay2-row.total b{color:var(--brand)}
  .proc-back{border:none;background:none;font:500 13px var(--sans);color:var(--muted);cursor:pointer;padding:0;margin:0 0 12px}
  .proc-back:hover{color:var(--ink)}
  .proc-steps li.done{cursor:pointer}
  .proc-steps li.done:hover{color:var(--brand)}
  .proc-done{text-align:center;padding:8px 0}
  .proc-done .big{width:52px;height:52px;border-radius:50%;background:var(--success);color:#fff;display:flex;align-items:center;justify-content:center;font-size:26px;margin:0 auto 12px}
  @media(max-width:520px){.sign-row{flex-direction:column}}

/* --- Multi-page nav active state --- */
.nav-links a[aria-current="page"] {
  opacity: 1;
  border-bottom: 2px solid var(--brand);
  padding-bottom: 2px;
}

/* --- Hero centrado (solo inicio) --- */
.hero-center {
  padding: clamp(24px, 4vw, 48px) 0 0;
  text-align: center;
}
.hero-center-eyebrow {
  font: 600 .74rem/1.3 var(--sans);
  letter-spacing: .12em;
  text-transform: uppercase;
  color: var(--brand);
  margin: 0 0 12px;
}
.hero-center-title {
  font: 500 clamp(2.2rem, 4.5vw, 3.6rem)/1.08 var(--display);
  color: var(--ink);
  margin: 0 auto 16px;
  letter-spacing: -.025em;
  max-width: 20ch;
  text-wrap: balance;
}
.hero-center-sub {
  font: 400 clamp(.93rem, 1.15vw, 1.05rem)/1.6 var(--sans);
  color: var(--muted);
  max-width: 700px;
  margin: 0 auto;
}
.hero-center-img {
  display: block;
  width: 100%;
  height: auto;
  margin-top: -320px;
  position: relative;
  z-index: 1;
}

/* --- Hero action cards --- */
.hero-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  max-width: 820px;
  margin: 32px auto 0;
  position: relative;
  z-index: 2;
}
.hero-action-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 24px;
  background: rgba(255,255,255,.92);
  backdrop-filter: blur(12px);
  border: 1px solid var(--line);
  border-radius: 16px;
  box-shadow: 0 4px 24px rgba(31,27,25,.08);
  text-decoration: none;
  color: var(--ink);
  transition: box-shadow .2s, transform .15s;
}
.hero-action-card:hover {
  box-shadow: 0 8px 32px rgba(31,27,25,.14);
  transform: translateY(-2px);
}
.hero-action-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: #fdf5f5;
  color: var(--brand);
  flex-shrink: 0;
}
.hero-action-text {
  flex: 1;
  min-width: 0;
}
.hero-action-text strong {
  display: block;
  font: 600 .95rem/1.3 var(--sans);
  color: var(--ink);
  margin-bottom: 4px;
}
.hero-action-text span {
  font: 400 .82rem/1.5 var(--sans);
  color: var(--muted);
}
.hero-action-arrow {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--brand);
  color: #fff;
  flex-shrink: 0;
  transition: background .15s;
}
.hero-action-card:hover .hero-action-arrow {
  background: #501012;
}

/* --- Hero responsive --- */
@media (max-width: 700px) {
  .hero-actions { grid-template-columns: 1fr; gap: 12px; }
  .hero-action-card { padding: 16px 18px; }
}

/* --- Demo components (V8) --- */
.demo-banner { display: flex; gap: 1rem; flex-wrap: wrap; align-items: center; padding: 1rem 1.25rem; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; color: var(--ink); margin: 16px auto; max-width: calc(var(--nav-max-width, 1240px) - 40px); }
.demo-banner strong { color: var(--brand); font: 600 .875rem/1 var(--mono); letter-spacing: .05em; }
.demo-banner span { flex: 1; font: 400 .875rem/1.4 var(--sans); }
.demo-badge { display: inline-block; font: 600 .6875rem/1 var(--mono); color: var(--brand); background: var(--brand-tint); padding: 3px 8px; border-radius: 4px; letter-spacing: .05em; margin-bottom: 8px; }
.demo-card { padding: 20px; border: 1px solid var(--line); border-radius: 12px; background: var(--paper); }
.demo-stepper { display: flex; gap: 4px; flex-wrap: wrap; margin-bottom: 24px; }
.demo-step { font: 500 .8125rem/1 var(--sans); padding: 8px 14px; border-radius: 20px; background: var(--surface); color: var(--muted); }
.demo-step.active { background: var(--brand); color: #fff; }
.demo-step.done { background: var(--brand-soft); color: var(--brand); }
.demo-panel { margin-bottom: 16px; }
.demo-row { display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--line); font: 400 .875rem/1.3 var(--sans); }
.demo-row.sub { color: var(--muted); font-size: .8125rem; }
.demo-row.total { border-top: 2px solid var(--ink); border-bottom: none; font-weight: 600; padding-top: 10px; }
.demo-label { display: block; font: 500 .8125rem/1.3 var(--sans); color: var(--muted); margin: 0; }
.demo-input { width: 100%; box-sizing: border-box; font: 400 .875rem/1.4 var(--sans); padding: 8px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); color: var(--ink); margin-top: 4px; }
.demo-input:read-only { opacity: .7; cursor: default; }
.demo-sign-card { flex: 1; padding: 12px; border: 1px solid var(--line); border-radius: 8px; text-align: center; font: 400 .875rem/1.3 var(--sans); }
.demo-sign-card b { display: block; margin-bottom: 4px; }
.demo-sign-status { font: 500 .8125rem/1 var(--mono); color: var(--muted); }
.demo-sign-status.ok { color: var(--success); }
.demo-role-pick { margin: 24px 0; }
.demo-switch-role { font: 400 .8125rem/1.3 var(--sans); color: var(--muted); }
@media (max-width: 700px) {
  .demo-banner { flex-direction: column; align-items: stretch; margin: 12px 16px; }
  .demo-stepper { gap: 2px; }
  .demo-step { font-size: .75rem; padding: 6px 10px; }
}

/* ---------- V10 tokens ---------- */
:root {
  --page-white: #FFFFFF;
  --line-soft: #E9E6E3;
  --text-muted: #6D6865;
  --hover-soft: #FAF9F8;
}

/* ---------- V10 page white background ---------- */
body { background: var(--page-white); }

/* ---------- V10 results bar ---------- */
.results-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
  flex-wrap: wrap;
}
.results-bar #exp-count {
  font: 500 14px var(--sans);
  color: var(--text-muted);
  margin: 0;
}

/* ---------- V10 view switch pill ---------- */
.view-switch {
  display: flex;
  background: var(--page-white);
  border: 1px solid var(--line-soft);
  border-radius: var(--r);
  padding: 3px;
}
.view-switch button {
  font: 600 14px var(--sans);
  color: var(--text-muted);
  background: transparent;
  border: none;
  border-radius: 6px;
  padding: 10px 18px;
  cursor: pointer;
  transition: all .15s;
}
.view-switch button[aria-pressed="true"] {
  background: var(--brand);
  color: #fff;
}

/* ---------- V10 properties grid (list mode) ---------- */
.properties-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}
@media (max-width: 1024px) { .properties-grid { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 640px)  { .properties-grid { grid-template-columns: 1fr; } }

/* ---------- V10 map layout ---------- */
.map-layout {
  display: grid;
  grid-template-columns: 1fr 380px;
  gap: 0;
  height: calc(100vh - 260px);
  min-height: 540px;
  border: 1px solid var(--line-soft);
  border-radius: var(--r-lg);
  overflow: hidden;
  box-shadow: 0 2px 16px rgba(31,27,25,.06);
}
.map-layout[hidden] { display: none; }

.map-results {
  display: flex;
  flex-direction: column;
  border-left: 1px solid var(--line-soft);
  background: var(--page-white);
  overflow: hidden;
  order: 2;
}
.map-results__header {
  padding: 16px 18px 12px;
  border-bottom: 1px solid var(--line-soft);
}
.map-results__header h2 {
  font: 600 15px var(--sans);
  color: var(--ink);
  margin: 0 0 2px;
}
.map-results__header span {
  font: 400 13px var(--sans);
  color: var(--text-muted);
}
.map-results__scroll {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.map-results__empty {
  text-align: center;
  padding: 32px 16px;
  color: var(--text-muted);
  font: 400 14px var(--sans);
}

/* Sidebar card: horizontal with thumbnail */
.map-sidebar-card {
  display: grid;
  grid-template-columns: 130px 1fr;
  gap: 0;
  border: 1px solid var(--line-soft);
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  background: var(--page-white);
  transition: border-color .15s, box-shadow .15s;
}
.map-sidebar-card:hover,
.map-sidebar-card.active {
  border-color: var(--brand);
  box-shadow: 0 2px 8px rgba(107,21,24,.1);
}
.map-sidebar-card .sb-photo {
  width: 130px;
  height: 100%;
  min-height: 100px;
  object-fit: cover;
}
.map-sidebar-card .sb-body {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.map-sidebar-card .sb-title {
  font: 600 13px/1.3 var(--sans);
  color: var(--ink);
}
.map-sidebar-card .sb-meta {
  font: 400 11px/1.3 var(--sans);
  color: var(--text-muted);
}
.map-sidebar-card .sb-price {
  font: 700 15px/1.2 var(--mono);
  color: var(--brand);
  margin-top: auto;
}

.map-stage {
  position: relative;
  order: 1;
}
.map-stage #exp-map {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

/* ---------- V10 filter bar enhancements ---------- */
.exp-filters-clear {
  font: 500 13px var(--sans);
  color: var(--brand);
  background: none;
  border: none;
  cursor: pointer;
  padding: 8px 4px;
  text-decoration: underline;
  transition: opacity .15s;
}
.exp-filters-clear[hidden] { display: none; }
.exp-active-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.exp-active-chips[hidden] { display: none; }
.exp-active-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font: 500 13px var(--sans);
  color: var(--brand);
  background: var(--brand-tint);
  border: 1px solid var(--brand-soft);
  border-radius: 999px;
  padding: 5px 10px;
  cursor: pointer;
}
.exp-active-chip:hover {
  background: var(--brand-soft);
}

/* V10 card white with soft border */
#explorar .exp-card {
  border-color: var(--line-soft);
  background: var(--page-white);
}
#explorar .exp-card:hover {
  background: var(--hover-soft);
}

/* V10 mobile map layout */
@media (max-width: 768px) {
  .map-layout {
    grid-template-columns: 1fr;
    grid-template-rows: 1fr auto;
    height: calc(100vh - 200px);
  }
  .map-results {
    border-left: none;
    border-top: 1px solid var(--line-soft);
    max-height: 220px;
    order: 2;
  }
  .map-stage { order: 1; min-height: 300px; }
  .map-results__scroll {
    flex-direction: row;
    overflow-x: auto;
    overflow-y: hidden;
    gap: 10px;
    padding: 10px;
  }
  .map-sidebar-card {
    min-width: 260px;
    flex-shrink: 0;
  }
}

/* ---------- V9 Card System ---------- */
.btn-outline-brand { background: transparent; color: var(--brand); border: 2px solid var(--brand); }
.btn-outline-brand:hover { background: var(--brand); color: #fff; }

/* V19 button hierarchy aliases */
.btn-primary { display: inline-flex; align-items: center; justify-content: center; min-height: var(--action-height); gap: .5rem; padding: 0 18px; border: 1px solid var(--brand); border-radius: var(--action-radius); background: var(--brand); color: #fff; font: 600 .9375rem/1.2 var(--sans); text-decoration: none; cursor: pointer; }
.btn-primary:hover { background: #571015; border-color: #571015; }
.btn-secondary { display: inline-flex; align-items: center; justify-content: center; min-height: var(--action-height); padding: 0 18px; border: 1px solid var(--line-strong); border-radius: var(--action-radius); background: #fff; color: var(--brand); cursor: pointer; font: 600 .9375rem/1.2 var(--sans); text-decoration: none; }
.btn-secondary:hover { border-color: var(--brand); background: #faf7f6; }
.btn-tertiary { background: none; border: 0; border-radius: 0; padding: 8px 0; color: var(--brand); font: 600 .9375rem/1.2 var(--sans); text-decoration: underline; text-decoration-color: transparent; text-underline-offset: 4px; cursor: pointer; }
.btn-tertiary:hover { text-decoration-color: currentColor; }
.btn-primary:focus-visible, .btn-secondary:focus-visible, .btn-tertiary:focus-visible { outline: 3px solid var(--brand); outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .btn-primary, .btn-secondary, .btn-tertiary, .btn { transition: none; } }

.nav-links a.active, .nav-links a[aria-current="page"] { opacity: 1; color: var(--brand); }

/* V9 page header pattern: eyebrow + h1 + subtitle */
.v9-header { padding: clamp(32px, 4vw, 48px) 0 clamp(20px, 3vw, 32px); }
.v9-header .label { color: var(--brand); margin-bottom: 12px; }
.v9-header .h1 { margin-bottom: 16px; }
.v9-header .lead { max-width: 56ch; }

/* V9 two-column card grid */
.v9-cards { display: grid; grid-template-columns: repeat(2, 1fr); gap: clamp(20px, 3vw, 32px); margin-top: clamp(32px, 4vw, 48px); }
.v9-cards--3 { grid-template-columns: repeat(3, 1fr); }
@media (max-width: 768px) {
  .v9-cards, .v9-cards--3 { grid-template-columns: 1fr; }
}

/* V9 card: rounded border, generous padding */
.v9-card { background: var(--page-white); border: 1px solid var(--line-soft); border-radius: 16px; padding: clamp(24px, 3vw, 40px); display: flex; flex-direction: column; gap: 16px; }
.v9-card--active { border-color: var(--brand); border-width: 2px; }
.v9-card h3 { font: 500 clamp(1.25rem, 2vw, 1.5rem)/1.2 var(--sans); letter-spacing: -0.01em; }
.v9-card p { color: var(--muted); font-size: .9375rem; line-height: 1.55; }
.v9-card ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; color: var(--muted); font-size: .9375rem; }
.v9-card .btn { margin-top: auto; align-self: flex-start; min-height: 38px; padding: 0 16px; font-size: .8125rem; }

/* Hero cards: compact and centered */
.hero-center .v9-card { padding: clamp(18px, 2.5vw, 28px); gap: 10px; text-align: center; align-items: center; }
.hero-center .v9-card .btn { align-self: center; }

/* V9 step items */
.v9-steps { display: grid; gap: 8px; }
.v9-step { background: var(--page-white); border: 1px solid var(--line-soft); border-radius: 12px; padding: 20px 24px; }
.v9-step strong { font: 500 1.125rem/1.3 var(--sans); }
.v9-step p { color: var(--muted); font-size: .9375rem; margin-top: 4px; }

/* V9 tabs */
.v9-tabs { display: inline-flex; gap: 0; background: var(--surface); border-radius: 8px; padding: 4px; margin-bottom: clamp(24px, 3vw, 40px); }
.v9-tab { padding: 10px 20px; border-radius: 6px; border: none; background: transparent; font: 500 .9375rem/1 var(--sans); color: var(--muted); cursor: pointer; }
.v9-tab.active { background: var(--paper); color: var(--brand); box-shadow: var(--shadow); }

/* V9 accordion FAQ */
.v9-faq { display: grid; gap: 8px; }
.v9-faq-item { background: var(--page-white); border: 1px solid var(--line-soft); border-radius: 12px; overflow: hidden; }
.v9-faq-btn { width: 100%; display: flex; justify-content: space-between; align-items: center; padding: 20px 24px; border: none; background: none; font: 500 1rem/1.4 var(--sans); color: var(--ink); text-align: left; cursor: pointer; gap: 16px; }
.v9-faq-btn::after { content: '+'; font-size: 1.25rem; color: var(--brand); flex: none; transition: transform .2s ease; }
.v9-faq-btn[aria-expanded="true"]::after { content: '\2212'; }
.v9-faq-panel { padding: 0 24px 20px; color: var(--ink-2); font-size: .9375rem; line-height: 1.6; }
.v9-faq-panel[hidden] { display: none; }

/* V14 FAQ details accordion */
.faq-legal { display: grid; gap: 8px; }
.faq-legal details { background: var(--page-white, #fff); border: 1px solid var(--line-soft, #e9e6e3); border-radius: 12px; overflow: hidden; }
.faq-legal summary { display: flex; justify-content: space-between; align-items: center; padding: 20px 24px; font: 500 1rem/1.4 var(--sans); color: var(--ink); cursor: pointer; list-style: none; gap: 16px; }
.faq-legal summary::-webkit-details-marker { display: none; }
.faq-legal summary::marker { display: none; content: ''; }
.faq-legal summary::after { content: '+'; font-size: 1.25rem; color: var(--brand); flex: none; transition: transform .2s ease; }
.faq-legal details[open] > summary::after { content: '\2212'; }
.faq-legal .faq-body { padding: 0 24px 24px; color: var(--ink); font: 400 .9375rem/1.7 var(--sans); }
.faq-legal .faq-body p { margin: 0 0 12px; }
.faq-legal .faq-body p:last-child { margin-bottom: 0; }
.faq-legal .faq-brief { font-weight: 500; color: var(--ink); }
.faq-legal .faq-sub { font: 500 .8125rem/1.3 var(--mono); color: var(--brand); letter-spacing: .04em; text-transform: uppercase; margin: 16px 0 6px; }
.faq-legal .faq-sub:first-of-type { margin-top: 12px; }
.faq-legal .faq-body a { color: var(--brand); text-decoration: underline; text-underline-offset: 2px; }
.faq-legal .faq-body a:hover { color: var(--ink); }
.faq-legal .faq-disclaimer { font: 400 .8125rem/1.5 var(--sans); color: var(--text-muted, #6d6865); border-top: 1px solid var(--line-soft, #e9e6e3); margin-top: 16px; padding-top: 12px; }

/* V9 demo stepper (tab-style) */
.v9-stepper { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: clamp(24px, 3vw, 32px); }
.v9-stepper-step { padding: 12px 20px; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); font: 500 .9375rem/1 var(--sans); color: var(--muted); cursor: default; flex: 1; min-width: 120px; text-align: center; }
.v9-stepper-step.active { background: var(--brand); color: #fff; border-color: var(--brand); }
.v9-stepper-step.done { color: var(--success); border-color: var(--success); }

/* V9 layout: content + sidebar */
.v9-layout { display: grid; grid-template-columns: 1fr 380px; gap: clamp(24px, 3vw, 40px); align-items: start; }
@media (max-width: 900px) { .v9-layout { grid-template-columns: 1fr; } }

/* ═══════════════════════════════════════════════
   V13 — Arrendar juntos
   ═══════════════════════════════════════════════ */

/* Hero */
.aj-hero { padding-top: clamp(48px, 6vw, 80px); padding-bottom: clamp(32px, 4vw, 56px); }
.aj-hero .label { margin-bottom: 12px; }
.aj-hero .h1 { margin-bottom: 16px; }
.aj-hero-sub { max-width: 640px; margin: 0 0 40px; font: 400 1.0625rem/1.6 var(--sans); color: var(--text-muted, #6d6865); }

/* Two-path cards */
.aj-paths { display: grid; grid-template-columns: repeat(2, 1fr); gap: 24px; max-width: 800px; margin: 0 auto; }
.aj-path-card { background: var(--page-white, #fff); border: 1px solid var(--line-soft, #e9e6e3); border-radius: 16px; padding: clamp(24px, 3vw, 36px); display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; cursor: pointer; transition: border-color .15s, box-shadow .15s; }
.aj-path-card:hover { border-color: var(--brand); box-shadow: 0 4px 20px rgba(107,21,24,.08); }
.aj-path-icon { width: 56px; height: 56px; border-radius: 50%; background: #F8F8F7; display: flex; align-items: center; justify-content: center; color: var(--brand); }
.aj-path-card h2 { font: 500 1.125rem/1.3 var(--sans); color: var(--ink); margin: 0; }
.aj-path-card p { font: 400 .9375rem/1.5 var(--sans); color: var(--text-muted, #6d6865); margin: 0; }
.aj-path-card .btn { margin-top: auto; pointer-events: none; }
@media (max-width: 600px) { .aj-paths { grid-template-columns: 1fr; } }

/* Back button */
.aj-back { background: none; border: none; font: 500 .9375rem/1 var(--sans); color: var(--brand); cursor: pointer; padding: 8px 0; margin-bottom: 16px; }
.aj-back:hover { text-decoration: underline; }

/* Survey */
.aj-survey-header { margin-bottom: 24px; }
.aj-survey-desc { font: 400 .9375rem/1.5 var(--sans); color: var(--text-muted, #6d6865); max-width: 640px; }

.aj-progress { height: 4px; background: #E9E2DE; border-radius: 2px; margin-bottom: 16px; overflow: hidden; }
.aj-progress-bar { height: 100%; background: var(--brand); border-radius: 2px; transition: width .3s ease; }

.aj-steps { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 32px; }
.aj-step { padding: 8px 14px; border-radius: 20px; font: 500 .8125rem/1 var(--sans); color: var(--text-muted, #6d6865); background: #F8F8F7; border: 1px solid #E9E2DE; white-space: nowrap; }
.aj-step.active { background: var(--brand); color: #fff; border-color: var(--brand); }
.aj-step.done { color: var(--brand); border-color: var(--brand); background: #fff; }

.aj-panel { background: var(--page-white, #fff); border: 1px solid var(--line-soft, #e9e6e3); border-radius: 16px; padding: clamp(24px, 3vw, 36px); margin-bottom: 24px; }
.aj-panel-title { font: 500 1.25rem/1.3 var(--display); color: var(--ink); margin: 0 0 24px; }

.aj-q { margin-bottom: 24px; }
.aj-q label, .aj-q-label { display: block; font: 500 .9375rem/1.4 var(--sans); color: var(--ink); margin-bottom: 8px; }
.aj-q input[type="text"],
.aj-q input[type="email"],
.aj-q select { width: 100%; padding: 10px 14px; border: 1px solid #E9E2DE; border-radius: 8px; font: 400 .9375rem/1.4 var(--sans); color: var(--ink); background: #fff; }
.aj-q input:focus, .aj-q select:focus { outline: 2px solid var(--brand); outline-offset: 1px; border-color: var(--brand); }
.aj-q-info { background: #F8F8F7; border-radius: 12px; padding: 20px; margin-bottom: 24px; }
.aj-q-info p { font: 400 .9375rem/1.6 var(--sans); color: var(--ink); margin: 0; }

/* Likert scale */
.aj-likert { display: flex; gap: 6px; flex-wrap: wrap; }
.aj-likert-btn { flex: 1; min-width: 60px; padding: 10px 4px; border: 1px solid #E9E2DE; border-radius: 8px; background: #fff; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 4px; transition: border-color .15s, background .15s; }
.aj-likert-btn:hover { border-color: var(--brand); }
.aj-likert-btn.selected { background: var(--brand); border-color: var(--brand); color: #fff; }
.aj-likert-num { font: 600 .875rem/1 var(--mono); }
.aj-likert-label { font: 400 .6875rem/1.2 var(--sans); text-align: center; }
@media (max-width: 600px) {
  .aj-likert { gap: 3px; }
  .aj-likert-btn { min-width: 0; flex: 1 1 0; padding: 10px 2px; }
  .aj-likert-label { display: none; }
}

/* Multi-select */
.aj-multi { display: flex; flex-direction: column; gap: 8px; }
.aj-check { display: flex; align-items: center; gap: 8px; font: 400 .9375rem/1.4 var(--sans); color: var(--ink); cursor: pointer; padding: 8px 12px; border: 1px solid #E9E2DE; border-radius: 8px; transition: border-color .15s; }
.aj-check:hover { border-color: var(--brand); }
.aj-check input { accent-color: var(--brand); width: 18px; height: 18px; }

/* Survey nav */
.aj-survey-nav { display: flex; gap: 12px; flex-wrap: wrap; justify-content: flex-end; }
@media (max-width: 600px) { .aj-survey-nav { flex-direction: column; } .aj-survey-nav .btn { width: 100%; } }

/* Results */
.aj-results { padding-top: clamp(32px, 4vw, 48px); }
.aj-results-desc { font: 400 .9375rem/1.5 var(--sans); color: var(--text-muted, #6d6865); max-width: 640px; margin-bottom: 24px; }

.aj-match-cards { display: grid; gap: 16px; margin: 24px 0; }

.aj-result-card { border: 1px solid #E9E2DE; border-radius: 12px; padding: 20px 24px; background: #fff; }
.aj-result-header { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; flex-wrap: wrap; }
.aj-result-header h4 { font: 500 1rem/1.3 var(--sans); color: var(--ink); margin: 0; }
.aj-result-status { font: 600 .75rem/1 var(--mono); padding: 4px 10px; border-radius: 20px; text-transform: uppercase; letter-spacing: .03em; white-space: nowrap; }
.aj-result-card p { font: 400 .9375rem/1.5 var(--sans); color: var(--text-muted, #6d6865); margin: 0; }

.aj-match .aj-result-status { background: #E8F5E9; color: #2E7D32; }
.aj-talk .aj-result-status { background: #FFF8E1; color: #F57F17; }
.aj-alert .aj-result-status { background: #FFEBEE; color: #C62828; }
.aj-pending .aj-result-status { background: #F5F5F5; color: #757575; }

.aj-match { border-left: 3px solid #4CAF50; }
.aj-talk { border-left: 3px solid #FFC107; }
.aj-alert { border-left: 3px solid #E53935; }
.aj-pending { border-left: 3px solid #BDBDBD; }

.aj-results-actions { display: flex; gap: 12px; flex-wrap: wrap; }

/* Invite */
.aj-invite { padding-top: clamp(32px, 4vw, 48px); }
.aj-invite-form { max-width: 440px; display: flex; flex-direction: column; gap: 12px; margin: 24px 0; }
.aj-invite-form label { font: 500 .875rem/1 var(--sans); color: var(--ink); }
.aj-invite-form input { padding: 10px 14px; border: 1px solid #E9E2DE; border-radius: 8px; font: 400 .9375rem/1.4 var(--sans); color: var(--ink); }
.aj-invite-form input:focus { outline: 2px solid var(--brand); outline-offset: 1px; }
.aj-invite-note { font: 400 .8125rem/1.4 var(--sans); color: var(--text-muted, #6d6865); }

.aj-invite-status { margin-top: 24px; }
.aj-member { display: flex; align-items: center; gap: 8px; padding: 10px 0; font: 400 .9375rem/1.4 var(--sans); color: var(--ink); }
.aj-member-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
.aj-member-you { background: #4CAF50; }
.aj-member-pending { background: #FFC107; }
.aj-member-tag { font: 500 .75rem/1 var(--mono); padding: 3px 8px; border-radius: 12px; background: #E8F5E9; color: #2E7D32; }
.aj-member-tag.pending { background: #FFF8E1; color: #F57F17; }

/* Joint search */
.aj-joint { margin-top: 32px; padding-top: 24px; border-top: 1px solid #E9E2DE; }
.aj-joint h3 { font: 500 1.125rem/1.3 var(--sans); color: var(--ink); margin: 0 0 8px; }
.aj-joint-config { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 16px 0; }
@media (max-width: 600px) { .aj-joint-config { grid-template-columns: 1fr; } }
.aj-joint-field label { display: block; font: 500 .875rem/1 var(--sans); color: var(--ink); margin-bottom: 6px; }
.aj-joint-field input, .aj-joint-field select { width: 100%; padding: 10px 14px; border: 1px solid #E9E2DE; border-radius: 8px; font: 400 .9375rem/1.4 var(--sans); }
.aj-joint-note { font: 400 .8125rem/1.4 var(--sans); color: var(--text-muted, #6d6865); margin-top: 12px; }

/* Rental */
.aj-rental { padding-top: clamp(32px, 4vw, 48px); }
.aj-rental-members { display: flex; gap: 16px; flex-wrap: wrap; margin: 16px 0; }
.aj-rental-member { background: #F8F8F7; border: 1px solid #E9E2DE; border-radius: 12px; padding: 16px 20px; display: flex; flex-direction: column; gap: 6px; flex: 1; min-width: 200px; }
.aj-rental-member b { font: 600 .9375rem/1 var(--sans); color: var(--ink); }
.aj-rental-total { font: 600 1rem/1.4 var(--sans); color: var(--brand); margin: 8px 0 16px; }

.aj-contracts-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin: 20px 0; }
@media (max-width: 600px) { .aj-contracts-grid { grid-template-columns: 1fr; } }
.aj-contract-card { background: #fff; border: 1px solid #E9E2DE; border-radius: 12px; padding: 24px; }
.aj-contract-card h4 { font: 500 1rem/1.3 var(--sans); color: var(--ink); margin: 0 0 16px; }
.aj-contract-dl { margin: 0 0 16px; }
.aj-contract-dl dt { font: 500 .8125rem/1 var(--mono); color: var(--text-muted, #6d6865); margin-top: 10px; text-transform: uppercase; letter-spacing: .04em; }
.aj-contract-dl dd { font: 400 .9375rem/1.4 var(--sans); color: var(--ink); margin: 2px 0 0; }
.aj-contract-note { font: 400 .8125rem/1.5 var(--sans); color: var(--text-muted, #6d6865); margin: 16px 0; border-left: 3px solid #FFC107; padding-left: 12px; }

/* Cohabitation agreement */
.aj-cohabitation { margin-top: 32px; padding-top: 24px; border-top: 1px solid #E9E2DE; }
.aj-cohabitation h3 { font: 500 1.125rem/1.3 var(--sans); color: var(--ink); margin: 0 0 8px; }
.aj-optional { font: 400 .8125rem/1 var(--sans); color: var(--text-muted, #6d6865); }
.aj-cohab-topics { display: grid; gap: 16px; margin: 20px 0; }
.aj-cohab-topic { background: #F8F8F7; border-radius: 12px; padding: 20px; }
.aj-cohab-topic h4 { font: 500 .9375rem/1.3 var(--sans); color: var(--ink); margin: 0 0 6px; }
.aj-cohab-topic p { font: 400 .875rem/1.4 var(--sans); color: var(--text-muted, #6d6865); margin: 0 0 10px; }
.aj-cohab-topic textarea { width: 100%; padding: 10px 14px; border: 1px solid #E9E2DE; border-radius: 8px; font: 400 .875rem/1.4 var(--sans); color: var(--ink); resize: vertical; }

/* ========= V15 — Arrendar juntos: secciones editoriales ========= */
.v15-scenarios,
.v15-dimensions,
.v15-method,
.v15-steps,
.v15-faq,
.v15-cta { padding: clamp(48px, 6vw, 80px) 0; text-align: center; }

/* Shared typography */
.v15-scenarios .h2,
.v15-dimensions .h2,
.v15-method .h2,
.v15-steps .h2,
.v15-faq .h2,
.v15-cta .h2 { font: 400 clamp(1.5rem, 2.2vw, 2rem)/1.2 var(--display); color: var(--ink); margin: 0 auto 12px; max-width: 680px; }
.v15-scenarios .label { display: block; margin-bottom: 12px; }

/* Scenarios tabs */
.v15-scenarios-intro { font: 400 1rem/1.6 var(--sans); color: var(--muted); max-width: 560px; margin: 0 auto 32px; }
.v15-tabs { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin-bottom: 24px; }
.v15-tab { background: #fff; border: 1px solid #E9E2DE; border-radius: 24px; padding: 10px 20px; font: 500 .875rem/1 var(--sans); color: var(--ink); cursor: pointer; transition: background .15s, border-color .15s, color .15s; }
.v15-tab:focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
.v15-tab--active { background: var(--brand); color: #fff; border-color: var(--brand); }

/* Scenario panel */
.v15-panel { background: #F8F8F7; border: 1px solid #E9E2DE; border-radius: 16px; padding: clamp(24px, 4vw, 40px); max-width: 640px; margin: 0 auto; text-align: left; }
.v15-panel[hidden] { display: none; }
.v15-panel-situation { display: flex; align-items: flex-start; gap: 16px; margin-bottom: 16px; }
.v15-panel-icon { flex: none; width: 48px; height: 48px; background: var(--brand-tint); border-radius: 12px; display: grid; place-items: center; color: var(--brand); }
.v15-panel-shared { font: 500 1rem/1.5 var(--sans); color: var(--ink); margin: 0; align-self: center; }
.v15-panel-conflict { font: 400 .9375rem/1.6 var(--sans); color: var(--muted); margin: 0 0 16px; padding-left: 64px; }
.v15-panel-insight { font: 400 .9375rem/1.6 var(--sans); color: var(--ink); margin: 0; padding: 16px 0 0; border-top: 1px solid #E9E2DE; }
.v15-scenarios-disclaimer { font: 400 .8125rem/1.5 var(--sans); color: var(--text-muted, #6d6865); margin-top: 20px; }

/* Dimension cards */
.v15-dim-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 32px; text-align: left; }
.v15-dim-card { background: #fff; border: 1px solid #E9E2DE; border-radius: 16px; padding: 24px; }
.v15-dim-icon { width: 44px; height: 44px; background: var(--brand-tint); border-radius: 10px; display: grid; place-items: center; color: var(--brand); margin-bottom: 14px; }
.v15-dim-card h3 { font: 500 1rem/1.3 var(--sans); color: var(--ink); margin: 0 0 6px; }
.v15-dim-card p { font: 400 .875rem/1.5 var(--sans); color: var(--muted); margin: 0; }

/* Methodology */
.v15-method-body { max-width: 640px; margin: 0 auto 32px; text-align: left; }
.v15-method-body p { font: 400 1rem/1.7 var(--sans); color: var(--ink); margin: 0 0 16px; }
.v15-biblio { max-width: 640px; margin: 0 auto; background: #F8F8F7; border: 1px solid #E9E2DE; border-radius: 12px; text-align: left; }
.v15-biblio summary { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; font: 500 .9375rem/1.4 var(--sans); color: var(--ink); cursor: pointer; list-style: none; }
.v15-biblio summary::-webkit-details-marker { display: none; }
.v15-biblio summary::marker { display: none; content: ''; }
.v15-biblio summary::after { content: '+'; font-size: 1.125rem; color: var(--brand); flex: none; }
.v15-biblio[open] > summary::after { content: '\2212'; }
.v15-biblio-body { padding: 0 20px 20px; }
.v15-biblio-body ul { padding-left: 20px; margin: 0 0 16px; }
.v15-biblio-body li { font: 400 .875rem/1.6 var(--sans); color: var(--ink); margin-bottom: 10px; }
.v15-biblio-body li em { font-style: italic; }
.v15-biblio-note { font: 400 .8125rem/1.5 var(--sans); color: var(--text-muted, #6d6865); border-top: 1px solid #E9E2DE; margin-top: 8px; padding-top: 12px; }

/* 3-step process */
.v15-steps-grid { display: flex; align-items: flex-start; justify-content: center; gap: 12px; margin-top: 40px; flex-wrap: wrap; }
.v15-step { flex: 0 1 240px; text-align: center; }
.v15-step-num { width: 48px; height: 48px; border: 2px solid var(--brand); border-radius: 50%; display: inline-grid; place-items: center; font: 600 1.125rem/1 var(--sans); color: var(--brand); margin-bottom: 16px; }
.v15-step h3 { font: 500 1rem/1.3 var(--sans); color: var(--ink); margin: 0 0 6px; }
.v15-step p { font: 400 .875rem/1.5 var(--sans); color: var(--muted); margin: 0; }
.v15-step-arrow { flex: none; align-self: center; color: #E9E2DE; margin-top: -20px; }

/* FAQ */
.v15-faq .faq-legal { max-width: 640px; margin: 24px auto 0; text-align: left; }

/* CTA cierre */
.v15-cta p { font: 400 1rem/1.6 var(--sans); color: var(--muted); max-width: 480px; margin: 0 auto 24px; }
.v15-cta-buttons { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }

/* ── V16: Ilustraciones editoriales ── */
.v16-illus { text-align: center; padding: clamp(24px, 4vw, 48px) 0 0; }
.v16-illus-img { display: block; margin: 0 auto; max-width: 100%; height: auto; }
.v16-illus-img:not(.v16-illus-cta) { max-width: 420px; width: 60%; }
.v16-illus-cta { max-width: 280px; width: 50%; margin-bottom: 24px; }
.v16-cf-illus { text-align: center; padding: 16px 0; }
.v16-cf-caption { font: 400 .875rem/1.5 var(--sans); color: var(--muted); margin-top: 8px; text-align: center; }
.v16-illus-pair { display: flex; gap: clamp(24px, 4vw, 48px); align-items: center; justify-content: center; flex-wrap: wrap; }
.v16-illus-pair .v16-illus-img { max-width: 300px; width: 100%; }
.v16-illus-inline { text-align: center; }
.v16-illus-inline img { max-width: 180px; width: 100%; height: auto; border-radius: 12px; }
.v16-illus-inline p { font: 400 .8125rem/1.5 var(--sans); color: var(--muted); margin-top: 6px; }
.v9-sidebar { display: flex; flex-direction: column; gap: 20px; }

/* V19 editorial composition */
.lofti-editorial { display: grid; grid-template-columns: minmax(0, 1.12fr) minmax(220px, .88fr); gap: clamp(24px, 5vw, 72px); align-items: center; }
.lofti-editorial__copy { min-width: 0; max-width: 660px; }
.lofti-editorial__copy p { max-width: 60ch; }
.lofti-editorial__visual { min-width: 0; display: grid; place-items: center; background: transparent; }
.lofti-editorial__visual img { display: block; width: min(100%, 340px); max-height: 360px; height: auto; object-fit: contain; }
@media (max-width: 760px) {
  .lofti-editorial { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .lofti-editorial__visual img { width: min(72vw, 260px); }
}

/* V19 CTA with single narrative unit */
.lofti-cta { display: grid; grid-template-columns: minmax(180px, .8fr) minmax(0, 1.2fr); gap: clamp(20px, 5vw, 64px); align-items: center; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); padding-block: clamp(32px, 5vw, 64px); }
.lofti-cta__visual img { display: block; max-width: 280px; width: 100%; height: auto; object-fit: contain; }
.lofti-cta__copy { min-width: 0; }
.lofti-cta__copy .h2 { margin-bottom: 12px; }
.lofti-cta__copy p { max-width: 50ch; margin-bottom: 20px; color: var(--muted); }
.lofti-cta__actions { display: flex; gap: 12px; flex-wrap: wrap; }
@media (max-width: 760px) {
  .lofti-cta { grid-template-columns: minmax(0, 1fr); }
  .lofti-cta__visual { order: 2; }
  .lofti-cta__visual img { max-width: 230px; margin-inline: auto; }
}

/* ── V15 responsive ── */
@media (max-width: 900px) {
  .v15-dim-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 600px) {
  .v15-dim-grid { grid-template-columns: 1fr; }
  .v15-panel-conflict { padding-left: 0; }
  .v15-step-arrow { display: none; }
  .v15-steps-grid { flex-direction: column; align-items: center; }
  .v15-tab { padding: 8px 16px; font-size: .8125rem; }
}

/* ── V17 demo banner + badge ── */
.demo-banner {
  background: #FFF3CD; color: #856404; border: 1px solid #FFEEBA;
  border-radius: 8px; padding: 10px 16px; margin-bottom: 16px;
  font: 400 .875rem/1.5 var(--sans); text-align: center;
}
.exp-badge--demo {
  background: #856404; color: #fff; font-size: .6875rem;
  padding: 2px 8px; border-radius: 4px; position: absolute;
  top: 8px; right: 8px; z-index: 2;
}
.sb-demo {
  font: 400 .6875rem/1 var(--sans); color: #856404;
  background: #FFF3CD; padding: 1px 6px; border-radius: 3px;
  vertical-align: middle;
}
```

## `js/site-nav.js`
```js
(() => {
  const NAV_LINKS = [
    { href: 'vivienda.html', label: 'Viviendas' },
    { href: 'como-funciona.html', label: 'Cómo funciona' },
    { href: 'companeros.html', label: 'Arrendar juntos' },
    { href: 'respaldo.html', label: 'Respaldo' },
    { href: 'precios.html', label: 'Precios' },
    { href: 'preguntas.html', label: 'Preguntas' }
  ];

  const MOBILE_GROUPS = [
    { title: 'Explorar', items: [
      { href: 'vivienda.html', label: 'Ver propiedades' },
      { href: 'companeros.html', label: 'Arrendar juntos' },
      { href: 'index.html#situaciones', label: 'Qué estás buscando' }
    ]},
    { title: 'Cómo funciona', items: [
      { href: 'como-funciona.html', label: 'Paso a paso' },
      { href: 'como-funciona.html#dueños', label: 'Para dueños' }
    ]},
    { title: 'Ayuda y confianza', items: [
      { href: 'respaldo.html', label: 'Respaldo' },
      { href: 'precios.html', label: 'Precios' },
      { href: 'preguntas.html', label: 'Preguntas' }
    ]}
  ];

  var current = location.pathname.split('/').pop() || 'index.html';
  var container = document.getElementById('site-header');
  if (!container) return;

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function(k) {
      if (k === 'className') node.className = attrs[k];
      else if (k === 'textContent') node.textContent = attrs[k];
      else if (k === 'ariaLabel') node.setAttribute('aria-label', attrs[k]);
      else if (k === 'ariaCurrent') node.setAttribute('aria-current', attrs[k]);
      else if (k === 'ariaExpanded') node.setAttribute('aria-expanded', attrs[k]);
      else if (k === 'ariaControls') node.setAttribute('aria-controls', attrs[k]);
      else node.setAttribute(k, attrs[k]);
    });
    if (children) children.forEach(function(c) {
      if (typeof c === 'string') node.appendChild(document.createTextNode(c));
      else if (c) node.appendChild(c);
    });
    return node;
  }

  function navLink(href, label) {
    var attrs = { href: href };
    if (href === current || (current === 'index.html' && href === 'index.html')) {
      attrs.ariaCurrent = 'page';
      attrs.className = 'active';
    }
    return el('a', attrs, [label]);
  }

  // Desktop nav links
  var navLinksDiv = el('div', { className: 'nav-links' });
  NAV_LINKS.forEach(function(lk) { navLinksDiv.appendChild(navLink(lk.href, lk.label)); });

  // Desktop CTA
  var navCta = el('div', { className: 'nav-cta' }, [
    el('a', { className: 'btn btn-outline-brand btn-sm', href: 'preguntas.html#ingresar', 'data-track': 'nav_ingresar' }, ['Ingresar'])
  ]);

  // Menu button
  var menuBtn = el('button', { className: 'menu-btn', type: 'button', id: 'menu', ariaExpanded: 'false', ariaControls: 'mnav' }, ['Menú']);

  // Mobile nav
  var mnav = el('div', { className: 'mnav', id: 'mnav', 'data-open': 'false' });
  mnav.appendChild(navLink('index.html', 'Inicio'));
  MOBILE_GROUPS.forEach(function(g) {
    mnav.appendChild(el('p', { className: 'mnav-group' }, [g.title]));
    g.items.forEach(function(it) { mnav.appendChild(el('a', { href: it.href }, [it.label])); });
  });
  var mnavCta = el('div', { className: 'mnav-cta' }, [
    el('a', { className: 'btn btn-outline-brand', href: 'preguntas.html#ingresar', 'data-track': 'menu_ingresar' }, ['Ingresar'])
  ]);
  mnav.appendChild(mnavCta);

  // Logo
  var logoImg = el('img', { className: 'logo', src: 'img/principal.png', alt: 'Lofti', width: '59', height: '24' });
  var logoLink = el('a', { className: 'brand', href: 'index.html', ariaLabel: 'Lofti, inicio' }, [logoImg]);

  // Build nav bar
  var navBar = el('nav', { className: 'nav-bar', ariaLabel: 'Principal' }, [logoLink, navLinksDiv, navCta, menuBtn, mnav]);

  // Build header
  var header = el('header', { className: 'nav' }, [navBar]);
  container.appendChild(header);

  // Menu toggle logic
  function setMenu(open) {
    mnav.dataset.open = String(open);
    menuBtn.setAttribute('aria-expanded', String(open));
  }
  menuBtn.addEventListener('click', function() { setMenu(mnav.dataset.open !== 'true'); });
  mnav.addEventListener('click', function(e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && mnav.dataset.open === 'true') { setMenu(false); menuBtn.focus(); }
  });
  document.addEventListener('pointerdown', function(e) {
    if (mnav.dataset.open === 'true' && !e.target.closest('#mnav, #menu')) setMenu(false);
  });
  var wide = matchMedia('(min-width: 1101px)');
  if (wide.addEventListener) wide.addEventListener('change', function() { if (wide.matches) setMenu(false); });
})();
```

## `js/analytics.js`
```js
window._esc=function(s){if(typeof s!=='string')return s;return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');};
(function () {
  window.dataLayer = window.dataLayer || [];
  var track = function(event, props) { window.dataLayer.push(Object.assign({ event: event }, props || {})); };
  window._loftiTrack = track;
  document.addEventListener('click', function(e) { var el = e.target.closest('[data-track]'); if (el) track('cta_click', { id: el.dataset.track, role: el.dataset.role || null }); });
  var last = 'top';
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function(es) { es.forEach(function(en) { if (en.isIntersecting && en.target.id) { last = en.target.id; track('section_view', { id: en.target.id }); } }); }, { threshold: .35 });
    document.querySelectorAll('main section[id]').forEach(function(s) { io.observe(s); });
  }
  addEventListener('pagehide', function() { track('page_exit', { last_section: last }); });
})();
```

## `js/hero-gradient.js`
```js
(function heroGradient() {
  var canvas = document.getElementById('hero-bg');
  var gl = canvas && canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  if (!gl) return;
  var vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var fs = 'precision highp float;\n'
    + 'uniform vec2 uRes;uniform float uTime;\n'
    + 'const vec3 C1=vec3(0.682,0.643,0.196);const vec3 C2=vec3(0.808,0.855,1.0);const vec3 C3=vec3(0.808,0.855,1.0);\n'
    + 'const float STRENGTH=1.7,DENSITY=1.1,FREQ=5.5,BRIGHT=1.3,REFL=0.1;\n'
    + 'vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}\n'
    + 'vec4 perm(vec4 x){return mod289(((x*34.)+1.)*x);}vec4 tis(vec4 r){return 1.79284291400159-0.85373472095314*r;}\n'
    + 'float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);\n'
    + 'vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;\n'
    + 'vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;\n'
    + 'i=mod289(i);vec4 p=perm(perm(perm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));\n'
    + 'float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);\n'
    + 'vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);\n'
    + 'vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;\n'
    + 'vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);\n'
    + 'vec4 nr=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=nr.x;p1*=nr.y;p2*=nr.z;p3*=nr.w;\n'
    + 'vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;\n'
    + 'return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}\n'
    + 'float height(vec2 q,float t){\n'
    + '  float n=snoise(vec3(q*DENSITY*0.38,t));\n'
    + '  return n*STRENGTH*0.11+sin(q.x*FREQ*0.16+n*1.6+t*1.5)*0.06;}\n'
    + 'void main(){\n'
    + '  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;\n'
    + '  float a=radians(50.);mat2 rz=mat2(cos(a),-sin(a),sin(a),cos(a));\n'
    + '  vec2 q=rz*(uv*3.36)+vec2(1.4,0.)+vec2(0.,uv.x*0.17);\n'
    + '  float t=uTime*0.6;\n'
    + '  float h=height(q,t);\n'
    + '  float e=0.02;vec3 nrm=normalize(vec3(-(height(q+vec2(e,0.),t)-h)/e,-(height(q+vec2(0.,e),t)-h)/e,2.2));\n'
    + '  float g=q.y*0.34+h;\n'
    + '  vec3 col=mix(C1,C2,smoothstep(-0.75,0.12,g));\n'
    + '  col=mix(col,C3,smoothstep(0.18,0.95,g));\n'
    + '  vec3 L=normalize(vec3(-0.4,0.6,0.8));\n'
    + '  float diff=0.72+0.38*max(dot(nrm,L),0.);\n'
    + '  float spec=pow(max(dot(reflect(-L,nrm),vec3(0.,0.,1.)),0.),24.)*REFL*3.;\n'
    + '  col=col*diff*BRIGHT+spec;\n'
    + '  gl_FragColor=vec4(clamp(col,0.,1.),1.);}';
  var sh = function(type, src) { var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
  var v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return;
  var prog = gl.createProgram(); gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var uRes = gl.getUniformLocation(prog, 'uRes'), uTime = gl.getUniformLocation(prog, 'uTime');
  var PD = 0.8;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var resize = function() {
    var w = Math.max(1, Math.round(canvas.clientWidth * PD)), h = Math.max(1, Math.round(canvas.clientHeight * PD));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  };
  var visible = true, lastFrame = 0, t0 = performance.now(), raf = 0;
  var frame = function(now) {
    raf = 0;
    if (now - lastFrame >= 33) {
      lastFrame = now; resize();
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, reduce.matches ? 12.0 : (now - t0) / 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (visible && !reduce.matches && !document.hidden) raf = requestAnimationFrame(frame);
  };
  var kick = function() { if (!raf) raf = requestAnimationFrame(frame); };
  if ('IntersectionObserver' in window) new IntersectionObserver(function(entries) { visible = entries[0].isIntersecting; if (visible) kick(); }).observe(canvas);
  document.addEventListener('visibilitychange', kick);
  if (reduce.addEventListener) reduce.addEventListener('change', kick);
  addEventListener('resize', function() { lastFrame = 0; kick(); });
  kick();
})();
```

## `js/faq-animation.js`
```js
(function() {
  var motionOK = matchMedia('(prefers-reduced-motion: no-preference)');
  document.querySelectorAll('.faq details').forEach(function(d) {
    var sum = d.querySelector('summary'), ans = d.querySelector('.ans');
    if (!sum || !ans) return;
    var timer = 0;
    var finishClose = function() { clearTimeout(timer); if (d.dataset.state === 'closing') { d.removeAttribute('data-state'); d.open = false; } };
    ans.addEventListener('transitionend', function(e) { if (e.target === ans && e.propertyName === 'opacity') finishClose(); });
    sum.addEventListener('click', function(e) {
      if (d.dataset.state === 'closing') { e.preventDefault(); clearTimeout(timer); d.removeAttribute('data-state'); return; }
      if (!d.open) {
        d.dataset.state = 'opening';
        requestAnimationFrame(function() { void ans.offsetWidth; d.removeAttribute('data-state'); });
        return;
      }
      e.preventDefault();
      d.dataset.state = 'closing';
      timer = setTimeout(finishClose, motionOK.matches ? 320 : 240);
    });
  });
})();
```

## `js/role-selector.js`
```js
(function() {
  var roles = Array.prototype.slice.call(document.querySelectorAll('.role-select [role="radio"]'));
  if (!roles.length) return;
  var setRole = function(v) { roles.forEach(function(b) { var on = b.dataset.value === v; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }); };
  window._loftiSetRole = setRole;
  roles.forEach(function(b, i) {
    b.addEventListener('click', function() { setRole(b.dataset.value); });
    b.addEventListener('keydown', function(e) {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      var n = roles[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : roles.length - 1)) % roles.length];
      setRole(n.dataset.value); n.focus();
    });
  });
  document.querySelectorAll('a[data-role]').forEach(function(a) { a.addEventListener('click', function() { setRole(a.dataset.role); }); });
})();
```

## `js/calculator-inline.js`
```js
(function() {
  var fmt = function(n) { return '$' + Math.round(n).toLocaleString('es-CL'); };
  var renta = document.getElementById('renta'), err = document.getElementById('renta-err');
  var outs = ['o1', 'o2'].map(function(id) { return document.getElementById(id); });
  if (!renta || !outs[0]) return;
  var outBox = outs[0].closest('.out');
  var check = function(n) { return !n ? 'Ingresa la renta en pesos, por ejemplo 600.000.' : (n < 50000 || n > 5000000) ? 'Usa una renta entre $50.000 y $5.000.000.' : ''; };
  var read = function() { return Number(renta.value.replace(/\D/g, '')); };
  var showErr = function(msg) {
    if (msg) { if (err.textContent !== msg) err.textContent = msg; renta.setAttribute('aria-invalid', 'true'); }
    else { err.textContent = ''; renta.removeAttribute('aria-invalid'); }
  };
  var upd = function(commit) {
    var n = read(), msg = check(n);
    if (!msg) { outs.forEach(function(o) { o.textContent = fmt(10000); }); outBox.dataset.stale = 'false'; showErr(''); return true; }
    outBox.dataset.stale = 'true';
    if (commit) { outs.forEach(function(o) { o.textContent = '—'; }); showErr(msg); }
    else if (renta.getAttribute('aria-invalid') === 'true') showErr(msg);
    return false;
  };
  var commit = function() { if (upd(true)) renta.value = read().toLocaleString('es-CL'); };
  renta.addEventListener('input', function() { upd(false); });
  renta.addEventListener('blur', commit);
  renta.addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
  upd(true);
})();
```

## `js/auth-registration.js`
```js
(function() {
  var track = window._loftiTrack || function() {};
  var API_AUTH = ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? (window.location.port === '3000' ? '' : 'http://localhost:3000')
    : '') + '/api/auth';
  var authBox = document.getElementById('auth-buttons'), done = document.getElementById('done');
  if (!authBox) return;
  var roles = Array.prototype.slice.call(document.querySelectorAll('.role-select [role="radio"]'));
  var roleLabel = { arrendatario: 'alguien que busca dónde vivir', 'dueño': 'alguien que quiere arrendar su propiedad' };
  var providerLabel = { google: 'Google', apple: 'Apple', email: 'correo electrónico' };

  var emailForm = document.createElement('div');
  emailForm.className = 'auth-email-form';
  emailForm.hidden = true;
  emailForm.innerHTML = '<label class="vh" for="auth-name">Nombre</label>'
    + '<input type="text" id="auth-name" placeholder="Tu nombre" autocomplete="name">'
    + '<label class="vh" for="auth-email">Correo electrónico</label>'
    + '<input type="email" id="auth-email" placeholder="tu@correo.cl" autocomplete="email">'
    + '<label class="vh" for="auth-pass">Contraseña</label>'
    + '<input type="password" id="auth-pass" placeholder="Contraseña (mín. 8 caracteres)" autocomplete="new-password" minlength="8">'
    + '<button type="button" class="btn btn-brand" id="auth-submit">Crear cuenta</button>'
    + '<button type="button" class="auth-toggle" id="auth-toggle">¿Ya tienes cuenta? Ingresar</button>'
    + '<p class="auth-err" id="auth-err" role="alert" hidden></p>';
  authBox.parentNode.insertBefore(emailForm, done);

  var isLogin = window.location.hash === '#ingresar';
  var toggleBtn = emailForm.querySelector('#auth-toggle');
  var submitBtn = emailForm.querySelector('#auth-submit');
  var nameInput = emailForm.querySelector('#auth-name');

  function syncLoginUI() {
    submitBtn.textContent = isLogin ? 'Ingresar' : 'Crear cuenta';
    toggleBtn.textContent = isLogin ? '¿No tienes cuenta? Crear una' : '¿Ya tienes cuenta? Ingresar';
    nameInput.hidden = isLogin;
    nameInput.previousElementSibling.hidden = isLogin;
    emailForm.querySelector('#auth-err').hidden = true;
  }

  if (isLogin) { authBox.hidden = true; emailForm.hidden = false; syncLoginUI(); }

  toggleBtn.addEventListener('click', function() {
    isLogin = !isLogin;
    syncLoginUI();
  });

  submitBtn.addEventListener('click', async function() {
    var email = emailForm.querySelector('#auth-email').value.trim();
    var pass = emailForm.querySelector('#auth-pass').value;
    var name = nameInput.value.trim();
    var errEl = emailForm.querySelector('#auth-err');
    var role = (roles.find(function(b) { return b.getAttribute('aria-checked') === 'true'; }) || roles[0] || {}).dataset && (roles.find(function(b) { return b.getAttribute('aria-checked') === 'true'; }) || roles[0]).dataset.value || 'arrendatario';

    if (!email || !pass || (!isLogin && !name)) {
      errEl.textContent = 'Completa todos los campos'; errEl.hidden = false; return;
    }

    submitBtn.disabled = true; submitBtn.textContent = isLogin ? 'Ingresando...' : 'Creando cuenta...';
    try {
      var endpoint = isLogin ? '/login' : '/register';
      var body = isLogin ? { email: email, password: pass } : { email: email, password: pass, name: name, role: role };
      var r = await fetch(API_AUTH + endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(body)
      });
      var data = await r.json();
      if (!r.ok) { errEl.textContent = data.error || 'Error'; errEl.hidden = false; return; }
      track('signup', { role: data.role, provider: 'email' });
      emailForm.hidden = true; authBox.hidden = true; done.hidden = false; done.setAttribute('tabindex', '-1');
      done.textContent = '¡Bienvenido, ' + data.name + '! Cuenta creada como ' + (roleLabel[data.role] || data.role) + '.';
      done.focus({ preventScroll: true });
    } catch (e) {
      errEl.textContent = 'No se pudo conectar al servidor. ¿Está corriendo en localhost:3000?'; errEl.hidden = false;
    } finally {
      submitBtn.disabled = false; submitBtn.textContent = isLogin ? 'Ingresar' : 'Crear cuenta';
    }
  });

  authBox.addEventListener('click', function(e) {
    var btn = e.target.closest('.auth-btn');
    if (!btn) return;
    var provider = btn.dataset.provider;
    if (provider === 'email') {
      authBox.hidden = true; emailForm.hidden = false;
      emailForm.querySelector('#auth-email').focus();
      return;
    }
    var role = (roles.find(function(b) { return b.getAttribute('aria-checked') === 'true'; }) || roles[0] || {}).dataset && (roles.find(function(b) { return b.getAttribute('aria-checked') === 'true'; }) || roles[0]).dataset.value || 'arrendatario';
    track('signup', { role: role, provider: provider });
    authBox.hidden = true; done.hidden = false; done.setAttribute('tabindex', '-1');
    done.textContent = 'Listo — en la app real iniciarías sesión con ' + (providerLabel[provider] || provider) + ' como ' + (roleLabel[role] || role) + '. Esta es una versión de prueba.';
    done.focus({ preventScroll: true });
  });
})();
```

## `js/modal-trap.js`
```js
window._modalTrap=(function(){
  var SEL='a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  var stack=[];
  function open(ov,focusEl){
    var prev=document.activeElement;
    stack.push({ov:ov,prev:prev});
    document.querySelectorAll('body > :not([aria-hidden])').forEach(function(el){
      if(el!==ov&&el.tagName!=='SCRIPT'&&el.tagName!=='LINK'&&el.tagName!=='STYLE'){el.setAttribute('data-inert','');el.setAttribute('aria-hidden','true');el.setAttribute('inert','');}
    });
    ov.hidden=false;
    var target=focusEl||ov.querySelector(SEL);
    if(target)target.focus();
    ov._trapHandler=function(e){
      if(e.key!=='Tab')return;
      var nodes=Array.prototype.slice.call(ov.querySelectorAll(SEL)).filter(function(n){return n.offsetParent!==null;});
      if(!nodes.length)return;
      var first=nodes[0],last=nodes[nodes.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    };
    document.addEventListener('keydown',ov._trapHandler);
  }
  function close(ov){
    document.removeEventListener('keydown',ov._trapHandler);
    ov.hidden=true;
    document.querySelectorAll('[data-inert]').forEach(function(el){el.removeAttribute('data-inert');el.removeAttribute('aria-hidden');el.removeAttribute('inert');});
    var entry=stack.pop();
    if(entry&&entry.prev&&entry.prev.focus)entry.prev.focus();
  }
  return{open:open,close:close};
})();
```

## `js/kyc-modal.js`
```js
(function(){
  var ov=document.getElementById('kyc-ov'), body=document.getElementById('kyc-body'), sub=document.getElementById('kyc-sub');
  if(!ov||!body) return;
  var STEPS=[
    {k:'id', t:'Identidad', d:'Validamos tu cédula y una selfie (o ClaveÚnica). Confirmamos que eres tú.'},
    {k:'ant', t:'Antecedentes', d:'Revisión de DICOM, deudas y demandas. Solo el resultado se comparte, no tus documentos.'},
    {k:'pre', t:'Precalificación', d:'Comparamos tu ingreso declarado con la renta para mostrarte si cumples el perfil.'}
  ];
  function close(){ window._modalTrap.close(ov); body.innerHTML=''; document.removeEventListener('keydown', onKey); }
  function onKey(e){ if(e.key==='Escape') close(); }
  document.getElementById('kyc-x').addEventListener('click', close);
  ov.addEventListener('click', function(e){ if(e.target===ov) close(); });

  window.openKYC=function(prop){
    var i=0;
    if(sub) sub.textContent='Para hablar con el dueño de "'+(prop&&prop.titulo?prop.titulo:'esta propiedad')+'", Lofti verificará tu identidad. El dueño también pasará por verificación (funcionalidad en desarrollo).';
    window._modalTrap.open(ov, document.getElementById('kyc-x')); document.addEventListener('keydown', onKey);
    renderStep();

    function renderStep(){
      if(i>=STEPS.length){ renderDone(); return; }
      var html='<ol class="kyc-steps">';
      STEPS.forEach(function(st,idx){
        var cls = idx<i?'ok':(idx===i?'active':'');
        var mark = idx<i?'✓':(idx+1);
        html+='<li class="kyc-step '+cls+'"><span class="kyc-dot">'+mark+'</span><div><b>'+st.t+'</b><small>'+st.d+'</small>'+(idx===i?'<div class="kyc-bar"><i id="kyc-fill"></i></div>':'')+'</div></li>';
      });
      html+='</ol>';
      html+='<button type="button" class="btn btn-brand btn-lg" id="kyc-next" style="width:100%">Verificar '+STEPS[i].t.toLowerCase()+'</button>';
      body.innerHTML=html;
      document.getElementById('kyc-next').addEventListener('click', runStep);
    }
    function runStep(){
      var btn=document.getElementById('kyc-next'); btn.disabled=true; btn.textContent='Verificando…';
      var fill=document.getElementById('kyc-fill'); if(fill){ requestAnimationFrame(function(){ fill.style.width='100%'; }); }
      setTimeout(function(){ i++; renderStep(); }, 900);
    }
    function renderDone(){
      body.innerHTML='<div class="kyc-done"><div class="kyc-check">✓</div>'
        +'<b style="font:600 17px var(--sans);color:var(--ink)">Verificado (demo)</b>'
        +'<p style="font:400 14px/1.5 var(--sans);color:var(--muted);margin:8px 0 18px">Simulación de verificación de identidad. En producción, este paso requiere un proveedor KYC habilitado.</p></div>'
        +'<button type="button" class="btn btn-brand btn-lg" id="kyc-to-proc" style="width:100%">Continuar: chatear y acordar</button>'
        +'<button type="button" class="btn btn-ghost" id="kyc-close2" style="width:100%;margin-top:10px">Cerrar</button>';
      document.getElementById('kyc-close2').addEventListener('click', close);
      var toProc=document.getElementById('kyc-to-proc'); if(toProc)toProc.addEventListener('click', function(){ close(); if(window.openProceso) window.openProceso('inquilino'); });
    }
  };
})();
```

## `js/payment-sim.js`
```js
(function(){
  var btn=document.getElementById('pay-btn'); if(!btn) return;
  var st=document.getElementById('pay-status'), rc=document.getElementById('pay-receipt');
  var nodes=['pn-inq','pn-lofti','pn-arr'].map(function(id){return document.getElementById(id);});
  btn.addEventListener('click', function(){
    btn.disabled=true; rc.hidden=true;
    nodes.forEach(function(n){ n.classList.remove('on','done'); });
    st.dataset.state='proc'; st.textContent='Procesando pago…';
    var k=0;
    var t=setInterval(function(){
      if(k>0) nodes[k-1].classList.add('done');
      if(k<nodes.length){ nodes[k].classList.add('on'); k++; return; }
      clearInterval(t);
      nodes[2].classList.remove('on'); nodes[2].classList.add('done');
      st.dataset.state='done'; st.textContent='✓ Pago simulado (demo)';
      rc.hidden=false; btn.disabled=false; btn.textContent='Simular otro pago';
    }, 700);
  });
})();
```

## `js/property-detail.js`
```js
(function(){
  var ov=document.getElementById('prop-ov'), body=document.getElementById('prop-body');
  if(!ov) return;
  var fmt=function(n){return '$'+Math.round(n).toLocaleString('es-CL');};
  function close(){window._modalTrap.close(ov);body.innerHTML='';document.removeEventListener('keydown',onKey);}
  function onKey(e){if(e.key==='Escape')close();}
  document.getElementById('prop-x').addEventListener('click',close);
  ov.addEventListener('click',function(e){if(e.target===ov)close();});
  var esc=window._esc;
  window.openProp=function(d){
    var img=(window.LOFTI_IMG&&window.LOFTI_IMG(d))||'';
    body.innerHTML=
      '<div class="prop-photo">'+(img?('<img src="'+img+'" alt="'+esc(d.titulo)+'">'):'')+'</div>'
      +'<div class="prop-info">'
      +'<span class="kyc-demo">Ejemplo</span>'
      +'<h3 id="prop-h">'+esc(d.titulo)+'</h3>'
      +'<p class="prop-meta">'+esc(d.comuna)+' · '+esc(d.m2)+' m² · '+esc(d.bano)+' · '+d.piezas+(d.piezas>1?' piezas':' pieza')+'</p>'
      +'<div class="prop-price"><b>'+fmt(d.precio)+'</b> /mes<br><span>Total con Lofti: '+fmt(d.precio+10000)+'/mes</span></div>'
      +'<p class="prop-note">Puedes mirar la propiedad sin registrarte. Para agendar una visita o hablar con el dueño, será necesario verificar tu identidad (en desarrollo).</p>'
      +'<div class="prop-actions"><button type="button" class="btn btn-ghost-nav" id="prop-visit">Agendar visita</button><button type="button" class="btn btn-brand" id="prop-contact">Contactar al dueño</button></div>'
      +'<p class="prop-visit-done" id="prop-visit-done" hidden>Listo (ejemplo): te contactaríamos para coordinar la visita.</p>'
      +'</div>';
    window._modalTrap.open(ov, document.getElementById('prop-x'));document.addEventListener('keydown',onKey);
    document.getElementById('prop-visit').addEventListener('click',function(){document.getElementById('prop-visit-done').hidden=false;});
    document.getElementById('prop-contact').addEventListener('click',function(){close();if(window.openKYC)window.openKYC(d);});
  };
})();
```

## `js/property-explorer.js`
```js
/**
 * Lofti V10 — Property Explorer
 * List/Map view with sidebar, moveend viewport filtering, pin-card sync.
 */
(function () {
  'use strict';

  var ZONES = {
    'Las Condes': { x: 74, y: 26 }, 'Providencia': { x: 54, y: 42 },
    'Ñuñoa': { x: 58, y: 60 }, 'Santiago': { x: 36, y: 54 }, 'Macul': { x: 62, y: 76 }
  };
  var TINT = {
    'Las Condes': 'var(--home)', 'Providencia': 'var(--people-soft)',
    'Ñuñoa': 'var(--match-soft)', 'Santiago': 'var(--brand-soft)', 'Macul': 'var(--home-soft)'
  };
  var IMGS = ['img/ejemplo__requisitos_de_una_pie.webp', 'img/card.webp', 'img/ejemplo_de_publicaci_n.webp', 'img/img_15.webp'];
  var API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? (window.location.port === '3000' ? '' : 'http://localhost:3000')
    : '';
  var DATA = [];
  var TIPO_LABEL = { depto: 'Departamento', casa: 'Casa', pieza: 'Pieza' };
  var COMUNAS = ['Providencia', 'Ñuñoa', 'Santiago', 'Las Condes', 'Macul'];
  var STORAGE_KEY = 'lofti.propertyView';

  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return '$' + Math.round(n).toLocaleString('es-CL'); };
  var fmtK = function (n) { return '$' + Math.round(n / 1000) + 'K'; };
  var esc = window._esc || function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };

  var state = {
    comuna: null,
    maxPrice: 0,
    rooms: 0,
    tipo: '',
    banos: 0,
    view: 'list',
    active: null
  };

  var leafletMap = null, markerLayer = null, markers = {}, mapReady = false;
  var leafletCenter = [-33.4489, -70.6293];
  var leafletLoading = false;
  var isPanningTo = false;
  var moveendTimer = null;

  function geo(d) { return [Number(d.lat), Number(d.lng)]; }

  function savedView() {
    try { return localStorage.getItem(STORAGE_KEY) || 'list'; } catch (e) { return 'list'; }
  }
  function saveView(v) {
    try { localStorage.setItem(STORAGE_KEY, v); } catch (e) { /* noop */ }
  }

  function mapProp(p) {
    return {
      id: p.id, titulo: p.title, comuna: p.comuna, tipo: p.type, precio: p.price,
      piezas: p.rooms, m2: p.area || 0,
      bano: p.bathrooms === 1 ? '1 baño' : p.bathrooms + ' baños',
      banos: p.bathrooms, lat: p.lat, lng: p.lng, desc: p.description,
      ownerName: p.owner ? p.owner.name : '', ownerVerified: p.owner ? p.owner.verified : false
    };
  }

  function loadProperties() {
    fetch(API_BASE + '/api/properties').then(function (r) { return r.json(); }).then(function (d) {
      DATA = d.items.map(mapProp);
      render();
    }).catch(function () {
      DATA = [
        { id: 1, titulo: 'Departamento luminoso en Providencia', comuna: 'Providencia', tipo: 'depto', precio: 420000, piezas: 2, m2: 48, bano: '1 baño', banos: 1, lat: -33.432, lng: -70.614, demo: true },
        { id: 2, titulo: 'Departamento en Ñuñoa, cerca del metro', comuna: 'Ñuñoa', tipo: 'depto', precio: 380000, piezas: 2, m2: 52, bano: '1 baño', banos: 1, lat: -33.456, lng: -70.598, demo: true },
        { id: 3, titulo: 'Casa familiar en Las Condes', comuna: 'Las Condes', tipo: 'casa', precio: 590000, piezas: 3, m2: 74, bano: '2 baños', banos: 2, lat: -33.414, lng: -70.575, demo: true },
        { id: 4, titulo: 'Studio en Santiago Centro', comuna: 'Santiago', tipo: 'depto', precio: 270000, piezas: 1, m2: 34, bano: '1 baño', banos: 1, lat: -33.446, lng: -70.656, demo: true },
        { id: 5, titulo: 'Casa con terraza en Macul', comuna: 'Macul', tipo: 'casa', precio: 450000, piezas: 3, m2: 68, bano: '2 baños', banos: 2, lat: -33.489, lng: -70.599, demo: true },
        { id: 6, titulo: 'Pieza luminosa en Providencia', comuna: 'Providencia', tipo: 'pieza', precio: 330000, piezas: 1, m2: 16, bano: 'baño compartido', banos: 1, lat: -33.429, lng: -70.610, demo: true },
        { id: 7, titulo: 'Pieza amplia en Ñuñoa', comuna: 'Ñuñoa', tipo: 'pieza', precio: 260000, piezas: 1, m2: 14, bano: 'baño privado', banos: 1, lat: -33.453, lng: -70.601, demo: true },
        { id: 8, titulo: 'Departamento en Santiago, buen metro', comuna: 'Santiago', tipo: 'depto', precio: 340000, piezas: 2, m2: 50, bano: '1 baño', banos: 1, lat: -33.449, lng: -70.651, demo: true }
      ];
      showDemoBanner();
      render();
    });
  }

  // --- Pure filter ---
  function filtered() {
    return DATA.filter(function (d) {
      if (state.comuna && d.comuna !== state.comuna) return false;
      if (state.maxPrice && d.precio > state.maxPrice) return false;
      if (state.tipo && d.tipo !== state.tipo) return false;
      if (state.banos === 1 && d.banos !== 1) return false;
      if (state.banos === 2 && d.banos < 2) return false;
      if (state.rooms === 3 && d.piezas < 3) return false;
      if (state.rooms && state.rooms < 3 && d.piezas !== state.rooms) return false;
      return true;
    });
  }

  // --- Viewport filter for map sidebar ---
  function propertiesInBounds(list) {
    if (!mapReady || !leafletMap) return list;
    var bounds = leafletMap.getBounds();
    return list.filter(function (d) {
      return bounds.contains(L.latLng(d.lat, d.lng));
    });
  }

  // --- Card HTML ---
  window.LOFTI_IMG = function (d) { return IMGS[(d.id - 1) % IMGS.length]; };

  function showDemoBanner() {
    var grid = $('exp-list');
    if (!grid) return;
    var wrap = grid.parentElement;
    if (wrap && !wrap.querySelector('.demo-banner')) {
      var b = document.createElement('div');
      b.className = 'demo-banner';
      b.setAttribute('role', 'status');
      b.textContent = 'Datos de demostración — las viviendas, precios y ubicaciones son ficticios.';
      wrap.insertBefore(b, wrap.firstChild);
    }
  }

  function cardHTML(d) {
    var demoBadge = d.demo ? '<span class="exp-badge exp-badge--demo">Demo</span>' : '';
    return '<div class="exp-photo" style="background:' + TINT[d.comuna] + '">'
      + '<img class="exp-img" src="' + IMGS[(d.id - 1) % IMGS.length] + '" alt="' + esc(d.titulo) + '" loading="lazy">'
      + '<span class="exp-badge">Ejemplo</span>' + demoBadge
      + '<span class="exp-tag">' + d.piezas + (d.piezas > 1 ? ' piezas' : ' pieza') + '</span>'
      + '</div>'
      + '<div class="exp-body"><h3>' + esc(d.titulo) + '</h3>'
      + '<p class="exp-meta">' + esc(TIPO_LABEL[d.tipo] || '') + ' · ' + esc(d.comuna) + ' · ' + esc(d.m2) + ' m² · ' + esc(d.bano) + '</p>'
      + '<div class="exp-price">' + fmt(d.precio) + ' <span>/mes</span></div>'
      + '<p class="exp-total">Total con Lofti: ' + fmt(d.precio + 10000) + '/mes</p></div>';
  }

  // --- Leaflet ---
  function loadLeaflet(callback) {
    if (window.L) { callback(); return; }
    if (leafletLoading) {
      var id = setInterval(function () { if (window.L) { clearInterval(id); callback(); } }, 50);
      return;
    }
    leafletLoading = true;
    if (!document.querySelector('link[href="css/leaflet.css"]')) {
      var lk = document.createElement('link');
      lk.rel = 'stylesheet'; lk.href = 'css/leaflet.css';
      document.head.appendChild(lk);
    }
    var s = document.createElement('script');
    s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    s.integrity = 'sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH';
    s.crossOrigin = 'anonymous';
    s.onload = callback;
    s.onerror = function () {
      leafletLoading = false;
      var el = $('exp-map');
      if (el) el.textContent = 'No se pudo cargar el mapa. Revisa tu conexión a Internet.';
    };
    document.head.appendChild(s);
  }

  function initMap() {
    if (mapReady) return;
    leafletMap = L.map('exp-map', { scrollWheelZoom: false, zoomControl: true }).setView(leafletCenter, 12);
    var tl = L.tileLayer('https://tile.openstreetmap.de/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> '
    }).addTo(leafletMap);

    var note = document.createElement('div');
    note.className = 'map-fallback';
    note.hidden = true;
    note.textContent = 'El mapa de calles se carga en el sitio web publicado. En esta vista previa se muestran solo las ubicaciones.';
    document.getElementById('exp-map').appendChild(note);
    tl.on('tileerror', function () { note.hidden = false; });

    markerLayer = L.layerGroup().addTo(leafletMap);
    mapReady = true;

    // Debounced moveend for viewport filtering
    leafletMap.on('moveend', function () {
      if (isPanningTo) { isPanningTo = false; }
      clearTimeout(moveendTimer);
      moveendTimer = setTimeout(function () {
        renderMapSidebar();
      }, 200);
    });
  }

  function ensureMap() {
    if (mapReady) return;
    loadLeaflet(function () {
      initMap();
      syncMap(filtered());
      fitPoints();
      setTimeout(renderMapSidebar, 300);
    });
  }

  function fitPoints() {
    if (!mapReady) return;
    var list = filtered();
    if (!list.length) { leafletMap.setView(leafletCenter, 12); renderMapSidebar(); return; }
    leafletMap.fitBounds(L.latLngBounds(list.map(geo)).pad(.4), { maxZoom: 13, animate: false });
  }

  function syncMap(list) {
    if (!mapReady) { ensureMap(); return; }
    markerLayer.clearLayers();
    markers = {};
    list.forEach(function (d) {
      var sel = state.active === d.id;
      var icon = L.divIcon({
        html: '<span>' + fmtK(d.precio) + '</span>',
        className: 'map-price-pin' + (sel ? ' active' : ''),
        iconSize: [75, 34], iconAnchor: [37, 17]
      });
      var mk = L.marker(geo(d), { icon: icon, title: d.titulo, keyboard: true, alt: d.titulo }).addTo(markerLayer);
      mk.on('click', function () {
        state.active = d.id;
        renderMapSidebar();
        highlightSidebarCard(d.id);
        scrollSidebarToCard(d.id);
      });
      markers[d.id] = mk;
    });
    setTimeout(function () { leafletMap.invalidateSize(); }, 0);
  }

  // --- Sidebar card HTML (horizontal: photo left, details right) ---
  function sidebarCardHTML(d) {
    var demoTag = d.demo ? ' <span class="sb-demo">(demo)</span>' : '';
    return '<img class="sb-photo" src="' + IMGS[(d.id - 1) % IMGS.length] + '" alt="' + esc(d.titulo) + '" loading="lazy">'
      + '<div class="sb-body">'
      + '<span class="sb-title">' + esc(d.titulo) + demoTag + '</span>'
      + '<span class="sb-meta">' + d.piezas + ' dorm · ' + esc(d.bano) + ' · ' + d.m2 + ' m²</span>'
      + '<span class="sb-price">' + fmt(d.precio) + ' /mes</span>'
      + '</div>';
  }

  // --- Map sidebar rendering ---
  function renderMapSidebar() {
    var sidebar = $('map-results-list');
    var countEl = $('map-visible-count');
    if (!sidebar) return;

    var allFiltered = filtered();
    var visible = propertiesInBounds(allFiltered);

    if (countEl) {
      countEl.textContent = visible.length + (visible.length === 1 ? ' vivienda visible' : ' viviendas visibles');
    }

    sidebar.innerHTML = '';
    if (visible.length === 0) {
      sidebar.innerHTML = '<p class="map-results__empty">No hay viviendas en esta zona del mapa. Mueve el mapa o ajusta los filtros.</p>';
      return;
    }

    visible.forEach(function (d) {
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'map-sidebar-card';
      el.setAttribute('data-id', d.id);
      if (state.active === d.id) el.classList.add('active');
      el.innerHTML = sidebarCardHTML(d);
      el.__lofti = d;
      el.addEventListener('click', function () {
        state.active = d.id;
        isPanningTo = true;
        leafletMap.panTo(geo(d), { animate: true });
        highlightSidebarCard(d.id);
        updatePinStyles();
        if (window.openProp) window.openProp(this.__lofti);
      });
      sidebar.appendChild(el);
    });
  }

  function highlightSidebarCard(id) {
    var sidebar = $('map-results-list');
    if (!sidebar) return;
    var cards = sidebar.querySelectorAll('.map-sidebar-card');
    cards.forEach(function (c) {
      c.classList.toggle('active', c.getAttribute('data-id') == id);
    });
    updatePinStyles();
  }

  function scrollSidebarToCard(id) {
    var scroll = $('map-results-list');
    if (!scroll) return;
    var card = scroll.querySelector('[data-id="' + id + '"]');
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function updatePinStyles() {
    Object.keys(markers).forEach(function (id) {
      var mk = markers[id];
      var el = mk.getElement();
      if (!el) return;
      var pin = el.querySelector('.map-price-pin') || el;
      if (Number(id) === state.active) {
        pin.classList.add('active');
      } else {
        pin.classList.remove('active');
      }
    });
  }

  // --- Active filter chips ---
  function renderChips() {
    var container = $('exp-active-chips');
    if (!container) return;
    container.innerHTML = '';
    var hasFilter = false;

    if (state.comuna) {
      hasFilter = true;
      container.appendChild(makeChip(state.comuna, function () { state.comuna = null; syncComunaChips(); }));
    }
    if (state.tipo) {
      hasFilter = true;
      container.appendChild(makeChip(TIPO_LABEL[state.tipo], function () { state.tipo = ''; $('exp-tipo').value = ''; }));
    }
    if (state.maxPrice) {
      hasFilter = true;
      container.appendChild(makeChip('Hasta ' + fmt(state.maxPrice), function () { state.maxPrice = 0; $('exp-price').value = '0'; }));
    }
    if (state.rooms) {
      hasFilter = true;
      var label = state.rooms >= 3 ? '3+ piezas' : state.rooms + (state.rooms === 1 ? ' pieza' : ' piezas');
      container.appendChild(makeChip(label, function () { state.rooms = 0; $('exp-rooms').value = '0'; }));
    }
    if (state.banos) {
      hasFilter = true;
      var blabel = state.banos >= 2 ? '2+ baños' : '1 baño';
      container.appendChild(makeChip(blabel, function () { state.banos = 0; $('exp-bano').value = '0'; }));
    }

    container.hidden = !hasFilter;
    var clearBtn = $('exp-clear-filters');
    if (clearBtn) clearBtn.hidden = !hasFilter;
  }

  function makeChip(text, onRemove) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'exp-active-chip';
    btn.innerHTML = esc(text) + ' <svg width="12" height="12" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-miss"/></svg>';
    btn.addEventListener('click', function () {
      onRemove();
      state.active = null;
      render();
    });
    return btn;
  }

  function clearAllFilters() {
    state.comuna = null;
    state.maxPrice = 0;
    state.rooms = 0;
    state.tipo = '';
    state.banos = 0;
    state.active = null;
    syncComunaChips();
    $('exp-tipo').value = '';
    $('exp-price').value = '0';
    $('exp-rooms').value = '0';
    $('exp-bano').value = '0';
    render();
  }

  function syncComunaChips() {
    var cc = $('exp-communes');
    if (!cc) return;
    Array.prototype.forEach.call(cc.children, function (ch) {
      ch.setAttribute('aria-pressed', ch.textContent === state.comuna ? 'true' : 'false');
    });
  }

  // --- View switching ---
  function setView(v) {
    state.view = v;
    saveView(v);
    $('exp-v-list').setAttribute('aria-pressed', v === 'list' ? 'true' : 'false');
    $('exp-v-map').setAttribute('aria-pressed', v === 'map' ? 'true' : 'false');
    $('exp-list').hidden = v !== 'list';
    $('exp-map-wrap').hidden = v !== 'map';
    render();
    if (v === 'map') {
      setTimeout(function () {
        ensureMap();
        if (mapReady) {
          leafletMap.invalidateSize();
          fitPoints();
          renderMapSidebar();
        }
      }, 80);
    }
  }

  // --- Main render ---
  function render() {
    var list = filtered();
    var countEl = $('exp-count');
    if (countEl) {
      countEl.textContent = list.length + (list.length === 1 ? ' propiedad' : ' propiedades') + (state.comuna ? (' en ' + state.comuna) : '');
    }

    renderChips();

    // List view
    var grid = $('exp-list');
    if (grid && state.view === 'list') {
      grid.innerHTML = '';
      if (list.length === 0) {
        grid.innerHTML = '<p class="exp-empty">Sin resultados. Prueba con otra comuna, más piezas o un precio mayor.</p>';
      }
      list.forEach(function (d) {
        var el = document.createElement('button');
        el.type = 'button';
        el.className = 'exp-card';
        el.innerHTML = cardHTML(d);
        el.__lofti = d;
        el.addEventListener('click', function () { if (window.openProp) window.openProp(this.__lofti); });
        grid.appendChild(el);
      });
    }

    // Map view: sync markers + sidebar
    if (state.view === 'map' && mapReady) {
      syncMap(list);
      renderMapSidebar();
    }
  }

  // --- Init ---
  function init() {
    var cc = $('exp-communes');
    if (!cc) return;

    // Comuna chips
    COMUNAS.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'exp-chip';
      b.textContent = c;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () {
        state.comuna = (state.comuna === c) ? null : c;
        syncComunaChips();
        state.active = null;
        render();
      });
      cc.appendChild(b);
    });

    // Filter controls
    $('exp-tipo').addEventListener('change', function (e) { state.tipo = e.target.value; state.active = null; render(); });
    $('exp-price').addEventListener('change', function (e) { state.maxPrice = +e.target.value; state.active = null; render(); });
    $('exp-rooms').addEventListener('change', function (e) { state.rooms = +e.target.value; state.active = null; render(); });
    $('exp-bano').addEventListener('change', function (e) { state.banos = +e.target.value; state.active = null; render(); });

    // View switch
    $('exp-v-list').addEventListener('click', function () { setView('list'); });
    $('exp-v-map').addEventListener('click', function () { setView('map'); });

    // Clear filters
    var clearBtn = $('exp-clear-filters');
    if (clearBtn) clearBtn.addEventListener('click', clearAllFilters);

    // Restore saved view preference
    var preferred = savedView();
    setView(preferred);
    loadProperties();

    // Preload Leaflet so map switch is instant
    loadLeaflet(function () {});
  }

  // Idempotent: only init once
  if (!window.__loftiExplorerReady) {
    window.__loftiExplorerReady = true;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})();
```

## `js/path-cards.js`
```js
(function(){
  var cards=document.querySelectorAll('#situaciones .path-card');
  if(!cards.length)return;
  function openPath(name,card){
    document.querySelectorAll('#situaciones .path-card').forEach(function(c){c.setAttribute('aria-expanded', c===card?'true':'false');});
    var v=document.getElementById('sub-vivir'), a=document.getElementById('sub-arrendar');
    if(v) v.hidden=name!=='vivir';
    if(a) a.hidden=name!=='arrendar';
    var sub=document.getElementById('sub-'+name);
    if(sub)setTimeout(function(){sub.scrollIntoView({behavior:'smooth',block:'nearest'});},60);
  }
  cards.forEach(function(c){
    c.addEventListener('click',function(){
      var open=c.getAttribute('aria-expanded')==='true';
      if(open){c.setAttribute('aria-expanded','false');var el=document.getElementById('sub-'+c.dataset.path);if(el)el.hidden=true;}
      else openPath(c.dataset.path,c);
    });
  });
})();
```

## `js/process-flow.js`
```js
(function(){
  var ov=document.getElementById('proc-ov'); if(!ov) return;
  var body=document.getElementById('proc-body'), bar=document.getElementById('proc-stepbar'), roleBox=document.getElementById('proc-role');
  var STEPS=['Chat','Acuerdo','Contrato','Firma','Pago'];
  var fmt=function(n){return '$'+Math.round(n).toLocaleString('es-CL');};
  var S={role:'inquilino',step:0,agreed:600000,signMe:false,signOther:false};
  function close(){window._modalTrap.close(ov);document.removeEventListener('keydown',onKey);}
  function onKey(e){if(e.key==='Escape')close();}
  document.getElementById('proc-x').addEventListener('click',close);
  ov.addEventListener('click',function(e){if(e.target===ov)close();});
  window.openProceso=function(role){S={role:role||'inquilino',step:0,agreed:600000,signMe:false,signOther:false};window._modalTrap.open(ov, document.getElementById('proc-x'));document.addEventListener('keydown',onKey);draw();};
  var de=document.getElementById('demo-proceso'); if(de)de.addEventListener('click',function(){window.openProceso('inquilino');});

  function go(n){S.step=n;S.signMe=false;S.signOther=false;draw();}
  function roleBar(){
    roleBox.innerHTML='<button type="button" aria-pressed="'+(S.role==='inquilino')+'">Ver como inquilino</button><button type="button" aria-pressed="'+(S.role==='dueño')+'">Ver como dueño</button>';
    roleBox.children[0].onclick=function(){window.openProceso('inquilino');};
    roleBox.children[1].onclick=function(){window.openProceso('dueño');};
  }
  function stepBar(){
    bar.innerHTML=STEPS.map(function(t,i){var c=i<S.step?'done':(i===S.step?'active':'');return '<li class="'+c+'"'+(i<S.step?' tabindex="0" role="button" aria-label="Volver a '+t+'" data-step="'+i+'"':'')+'>'+t+'</li>';}).join('');
    bar.querySelectorAll('[data-step]').forEach(function(li){li.onclick=function(){go(Number(li.dataset.step));};li.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();go(Number(li.dataset.step));}};});
  }
  function draw(){
    roleBar();stepBar();[chat,acuerdo,contrato,firma,pago][S.step]();
    if(S.step>0){
      var bk=document.createElement('button');bk.type='button';bk.className='proc-back';bk.textContent='← '+STEPS[S.step-1];
      bk.onclick=function(){go(S.step-1);};
      body.insertBefore(bk,body.firstChild);
    }
  }

  function chat(){
    var inq=S.role==='inquilino';
    var other=inq?'Valentina (dueña)':'Laura (inquilina)';
    var msgs=inq?[['other','¡Hola! Vi tu interés en el depto de Providencia 🙂'],['me','Hola, ¿sigue disponible desde el 1 de octubre?'],['other','Sí, disponible. La renta publicada es $600.000.']]
                :[['other','¡Hola! Me interesa tu depto en Providencia.'],['me','¡Hola! Sí, disponible desde el 1 de octubre 🙂'],['other','Genial. ¿La renta es $600.000?'],['me','Exacto, $600.000.']];
    body.innerHTML='<p class="chat-who">Chat con '+other+'</p><div class="chat">'+msgs.map(function(m){return '<div class="bubble '+m[0]+'">'+m[1]+'</div>';}).join('')+'</div>'
      +'<p class="proc-note">Así conversan las partes dentro de Lofti, una vez que ambas identidades estén verificadas (en desarrollo). Cuando quieran avanzar, proponen las condiciones del arriendo.</p>'
      +'<div class="proc-actions"><button type="button" class="btn btn-brand btn-lg" id="p-next" style="width:100%">Proponer condiciones del arriendo</button></div>';
    document.getElementById('p-next').onclick=function(){go(1);};
  }

  function acuerdo(){
    var inq=S.role==='inquilino';
    body.innerHTML='<p class="proc-note">Cada oferta y contraoferta queda registrada. Cuando ambas partes aceptan, Lofti genera el contrato.</p>'
      +'<div class="nego-row"><span>'+(inq?'Oferta de la dueña':'Tu oferta (dueño)')+'</span><b>'+fmt(600000)+'</b></div>'
      +'<div class="proc-actions" id="p-acts"></div>';
    var acts=document.getElementById('p-acts');
    if(inq){
      acts.innerHTML='<button type="button" class="btn btn-ghost-nav" id="p-counter">Contraofertar '+fmt(570000)+'</button><button type="button" class="btn btn-brand" id="p-accept">Aceptar '+fmt(600000)+'</button>';
      document.getElementById('p-accept').onclick=function(){S.agreed=600000;go(2);};
      document.getElementById('p-counter').onclick=function(){
        acts.insertAdjacentHTML('beforebegin','<div class="nego-row"><span>Tu contraoferta</span><b>'+fmt(570000)+'</b></div><div class="nego-row agreed"><span>La dueña acepta en</span><b>'+fmt(580000)+'</b></div>');
        acts.innerHTML='<button type="button" class="btn btn-brand btn-lg" id="p-accept2" style="width:100%">Aceptar '+fmt(580000)+' y generar contrato</button>';
        document.getElementById('p-accept2').onclick=function(){S.agreed=580000;go(2);};
      };
    } else {
      acts.insertAdjacentHTML('beforebegin','<div class="nego-row"><span>Contraoferta del inquilino</span><b>'+fmt(570000)+'</b></div>');
      acts.innerHTML='<button type="button" class="btn btn-ghost-nav" id="p-propose">Proponer '+fmt(580000)+'</button><button type="button" class="btn btn-brand" id="p-accept">Aceptar '+fmt(570000)+'</button>';
      document.getElementById('p-accept').onclick=function(){S.agreed=570000;go(2);};
      document.getElementById('p-propose').onclick=function(){
        acts.insertAdjacentHTML('beforebegin','<div class="nego-row"><span>Tu propuesta</span><b>'+fmt(580000)+'</b></div><div class="nego-row agreed"><span>El inquilino acepta</span><b>'+fmt(580000)+'</b></div>');
        acts.innerHTML='<button type="button" class="btn btn-brand btn-lg" id="p-accept2" style="width:100%">Generar contrato</button>';
        document.getElementById('p-accept2').onclick=function(){S.agreed=580000;go(2);};
      };
    }
  }

  function contrato(){
    body.innerHTML='<div class="proc-contract"><h4>CONTRATO DE ARRIENDO</h4>'
      +'<p><b>Primero.</b> Se da en arriendo el departamento en Providencia, para uso habitacional.</p>'
      +'<p><b>Renta.</b> <mark>'+fmt(S.agreed)+'</mark> mensual, pagadera por mes anticipado dentro de los primeros 5 días.</p>'
      +'<p><b>Plazo.</b> 12 meses, renovable automáticamente.</p>'
      +'<p><b>Garantía.</b> <mark>'+fmt(S.agreed)+'</mark> (un mes), acordada entre las partes según contrato.</p>'
      +'<p><b>Firma.</b> Firma electrónica simple (Ley 19.799) — proveedor pendiente de integración.</p></div>'
      +'<div class="proc-actions"><button type="button" class="btn btn-brand btn-lg" id="p-next" style="width:100%">Revisar y firmar</button></div>';
    document.getElementById('p-next').onclick=function(){go(3);};
  }

  function firma(){
    var inq=S.role==='inquilino';
    var youLabel=inq?'Tú (inquilino)':'Tú (dueño)';
    var otherLabel=inq?'Valentina (dueña)':'Laura (inquilina)';
    function card(lbl,signed){return '<div class="sign-card'+(signed?' signed':'')+'"><b>'+lbl+'</b><span class="st">'+(signed?'✓ Firmado':'Pendiente')+'</span></div>';}
    function paint(){
      body.innerHTML='<p class="proc-note">Ambas partes firman con <b>firma simple</b>. Cuando firman las dos, el contrato queda activo.</p>'
        +'<div class="sign-row">'+card(youLabel,S.signMe)+card(otherLabel,S.signOther)+'</div>'
        +'<div class="proc-actions" id="p-acts"></div>';
      var acts=document.getElementById('p-acts');
      if(!S.signMe){acts.innerHTML='<button type="button" class="btn btn-brand btn-lg" id="p-sign" style="width:100%">Firmar con firma simple</button>';document.getElementById('p-sign').onclick=function(){S.signMe=true;paint();};}
      else if(!S.signOther){acts.innerHTML='<p class="proc-note" style="margin:0">Esperando la firma de la otra parte…</p><button type="button" class="btn btn-ghost btn-lg" id="p-sim-sign" style="width:100%;margin-top:8px">Simular firma de la otra parte (demo)</button>';document.getElementById('p-sim-sign').onclick=function(){S.signOther=true;paint();};}
      else{acts.innerHTML='<div class="proc-done"><div class="big">✓</div><b style="font:600 16px var(--sans);color:var(--ink)">¡Contrato activo!</b></div><button type="button" class="btn btn-brand btn-lg" id="p-next" style="width:100%">Ir al primer pago</button>';document.getElementById('p-next').onclick=function(){go(4);};}
    }
    paint();
  }

  function pago(){
    var inq=S.role==='inquilino';
    var cargo=10000;
    function done(msg){
      body.innerHTML='<div class="proc-done"><div class="big">✓</div><b style="font:600 17px var(--sans);color:var(--ink)">Proceso completo</b><p style="font:400 14px/1.5 var(--sans);color:var(--muted);margin:10px 0 0">'+msg+'</p></div>'
        +'<p class="proc-note">En la app real, todo esto queda guardado en «Mi arriendo»: contrato, pagos y comprobantes, para ambas partes.</p>'
        +'<button type="button" class="btn btn-ghost btn-lg" id="p-close" style="width:100%">Cerrar</button>';
      S.step=4;stepBar();document.getElementById('p-close').onclick=close;
    }
    if(inq){
      body.innerHTML='<div style="margin-bottom:14px">'
        +'<div class="pay2-row"><span>Renta (primer mes)</span><b class="mono">'+fmt(S.agreed)+'</b></div>'
        +'<div class="pay2-row sub"><span>Cargo Lofti ($10.000)</span><span>'+fmt(cargo)+'</span></div>'
        +'<div class="pay2-row sub"><span>Garantía (acordada entre partes)</span><span>'+fmt(S.agreed)+'</span></div>'
        +'<div class="pay2-row total"><span>Total a pagar</span><b>'+fmt(S.agreed+cargo+S.agreed)+'</b></div></div>'
        +'<div class="proc-actions" id="p-acts"><button type="button" class="btn btn-brand btn-lg" id="p-pay" style="width:100%">Pagar con Venti</button></div>';
      document.getElementById('p-pay').onclick=function(){document.getElementById('p-acts').innerHTML='<p class="proc-note" style="margin:0">Simulando pago con Venti…</p>';setTimeout(function(){done('Pago simulado. Integración con Venti pendiente de configuración. Este es un entorno de demostración.');},1200);};
    } else {
      body.innerHTML='<p class="proc-note">El inquilino paga el primer mes dentro de Lofti. Venti procesa y te abona a tu cuenta.</p>'
        +'<div style="margin-bottom:14px"><div class="pay2-row"><span>Renta</span><b class="mono">'+fmt(S.agreed)+'</b></div>'
        +'<div class="pay2-row sub"><span>Cargo Lofti ($10.000) (dueño)</span><span>−'+fmt(cargo)+'</span></div>'
        +'<div class="pay2-row total"><span>Abono a tu cuenta</span><b>'+fmt(S.agreed-cargo)+'</b></div></div>'
        +'<div class="proc-actions" id="p-acts"><button type="button" class="btn btn-brand btn-lg" id="p-pay" style="width:100%">Simular recepción del pago</button></div>';
      document.getElementById('p-pay').onclick=function(){document.getElementById('p-acts').innerHTML='<p class="proc-note" style="margin:0">Procesando…</p>';setTimeout(function(){done('Integración con Venti pendiente de configuración. Este es un entorno de demostración.');},900);};
    }
  }
})();
```

## `js/pricing.js`
```js
/**
 * Lofti pricing calculations — CLP $10.000 fixed fee per party.
 * Venti commission is separate (charged to landlord by Venti, not Lofti revenue).
 * IVA treatment of Lofti fees pending tax confirmation — exposed as warning.
 */
function quoteMonthly(opts) {
  var rentClp = opts.rentClp;
  var method = opts.method;
  var tenantFeeClp = opts.tenantFeeClp != null ? opts.tenantFeeClp : 10000;
  var landlordFeeClp = opts.landlordFeeClp != null ? opts.landlordFeeClp : 10000;
  var vat = opts.vat != null ? opts.vat : 0.19;
  var debitRate = opts.debitRate != null ? opts.debitRate : 0.013;
  var creditRate = opts.creditRate != null ? opts.creditRate : 0.016;

  if (!Number.isSafeInteger(rentClp) || rentClp <= 0)
    throw new Error('La renta debe ser un entero positivo en CLP');
  if (method !== 'debit' && method !== 'credit')
    throw new Error('Medio de pago inválido');
  var rate = method === 'debit' ? debitRate : creditRate;
  var ventiFeeClp = Math.round(rentClp * rate * (1 + vat));
  return {
    tenantTotalClp: rentClp + tenantFeeClp,
    ownerNetClp: rentClp - landlordFeeClp - ventiFeeClp,
    ventiFeeClp: ventiFeeClp,
    loftiFeeTotalClp: tenantFeeClp + landlordFeeClp,
    warnings: ['Ejemplo: comisión Venti calculada sobre renta; confirmar base y condiciones reales',
               'Revisar si los cargos de Lofti incluyen IVA antes de usar como ingresos contables']
  };
}
if (typeof window !== 'undefined') window.quoteMonthly = quoteMonthly;
export { quoteMonthly };
```

## `js/pricing-ui.js`
```js
import { quoteMonthly } from './pricing.js';
/* Pricing calculator UI */
(function() {
  var fmt = function(n) { return '$' + Math.round(n).toLocaleString('es-CL'); };
  var input = document.getElementById('renta');
  var outTenant = document.getElementById('o1');
  var outOwner = document.getElementById('o2');
  var outVenti = document.getElementById('o-venti');
  var errEl = document.getElementById('renta-err');

  if (!input || !outTenant) return;

  function readRent() {
    return Number(input.value.replace(/[^\d]/g, ''));
  }

  function update(commit) {
    var rent = readRent();
    var checked = document.querySelector('input[name="method"]:checked');
    var method = checked ? checked.value : 'debit';
    try {
      if (!Number.isSafeInteger(rent) || rent < 50000 || rent > 5000000) {
        throw new Error(!rent ? 'Ingresa la renta en pesos, por ejemplo 600.000.'
          : 'Usa una renta entre $50.000 y $5.000.000.');
      }
      var q = quoteMonthly({ rentClp: rent, method: method });
      outTenant.textContent = fmt(q.tenantTotalClp);
      if (outVenti) outVenti.textContent = fmt(q.ventiFeeClp);
      outOwner.textContent = fmt(q.ownerNetClp);
      errEl.textContent = '';
      input.removeAttribute('aria-invalid');
      return true;
    } catch (e) {
      [outTenant, outOwner, outVenti].forEach(function(o) { if (o) o.textContent = '—'; });
      if (commit) {
        errEl.textContent = e.message;
        input.setAttribute('aria-invalid', 'true');
      } else if (input.getAttribute('aria-invalid') === 'true') {
        errEl.textContent = e.message;
      }
      return false;
    }
  }

  var commitFn = function() {
    if (update(true)) input.value = readRent().toLocaleString('es-CL');
  };
  input.addEventListener('input', function() { update(false); });
  input.addEventListener('blur', commitFn);
  input.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') { e.preventDefault(); commitFn(); }
  });
  document.querySelectorAll('input[name="method"]').forEach(function(r) {
    r.addEventListener('change', function() { update(true); });
  });
  update(true);
})();
```

## `js/pricing.test.js`
```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteMonthly } from './pricing.js';

test('débito $600.000', () => {
  const q = quoteMonthly({ rentClp: 600000, method: 'debit' });
  assert.equal(q.ventiFeeClp, 9282);
  assert.equal(q.ownerNetClp, 580718);
  assert.equal(q.tenantTotalClp, 610000);
  assert.equal(q.loftiFeeTotalClp, 20000);
});

test('crédito $600.000', () => {
  const q = quoteMonthly({ rentClp: 600000, method: 'credit' });
  assert.equal(q.ventiFeeClp, 11424);
  assert.equal(q.ownerNetClp, 578576);
  assert.equal(q.tenantTotalClp, 610000);
  assert.equal(q.loftiFeeTotalClp, 20000);
});

test('renta mínima $50.000 débito', () => {
  const q = quoteMonthly({ rentClp: 50000, method: 'debit' });
  assert.equal(q.tenantTotalClp, 60000);
  assert.equal(q.ventiFeeClp, Math.round(50000 * 0.013 * 1.19));
});

test('renta negativa lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: -100, method: 'debit' }),
    { message: 'La renta debe ser un entero positivo en CLP' });
});

test('renta cero lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: 0, method: 'debit' }),
    { message: 'La renta debe ser un entero positivo en CLP' });
});

test('método inválido lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: 600000, method: 'cash' }),
    { message: 'Medio de pago inválido' });
});

test('renta decimal lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: 600000.5, method: 'debit' }),
    { message: 'La renta debe ser un entero positivo en CLP' });
});

test('warnings present', () => {
  const q = quoteMonthly({ rentClp: 600000, method: 'debit' });
  assert.equal(q.warnings.length, 2);
});

test('débito $700.000', () => {
  const q = quoteMonthly({ rentClp: 700000, method: 'debit' });
  assert.equal(q.ventiFeeClp, Math.round(700000 * 0.013 * 1.19));
  assert.equal(q.tenantTotalClp, 710000);
  assert.equal(q.ownerNetClp, 700000 - 10000 - q.ventiFeeClp);
  assert.equal(q.loftiFeeTotalClp, 20000);
});

test('crédito $700.000', () => {
  const q = quoteMonthly({ rentClp: 700000, method: 'credit' });
  assert.equal(q.ventiFeeClp, Math.round(700000 * 0.016 * 1.19));
  assert.equal(q.tenantTotalClp, 710000);
  assert.equal(q.ownerNetClp, 700000 - 10000 - q.ventiFeeClp);
});

test('renta máxima razonable $5.000.000 débito', () => {
  const q = quoteMonthly({ rentClp: 5000000, method: 'debit' });
  assert.equal(q.tenantTotalClp, 5010000);
  assert.ok(q.ventiFeeClp > 0);
  assert.ok(q.ownerNetClp < 5000000);
});

test('custom fee overrides', () => {
  const q = quoteMonthly({ rentClp: 600000, method: 'debit', tenantFeeClp: 15000, landlordFeeClp: 12000 });
  assert.equal(q.tenantTotalClp, 615000);
  assert.equal(q.loftiFeeTotalClp, 27000);
});

test('Infinity lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: Infinity, method: 'debit' }),
    { message: 'La renta debe ser un entero positivo en CLP' });
});

test('NaN lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: NaN, method: 'debit' }),
    { message: 'La renta debe ser un entero positivo en CLP' });
});
```

## `js/arrendar-juntos.js`
```js
(function(){
  var esc = window._esc || function(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); };

  /* ─── Survey Definition (based on TIPI + methodology PDFs) ─── */
  var MODULES = [
    { id:'intro', title:'Introducción', short:'Intro' },
    { id:'personalidad', title:'Personalidad', short:'Personalidad' },
    { id:'habitos', title:'Hábitos', short:'Hábitos' },
    { id:'intereses', title:'Intereses y tiempo libre', short:'Intereses' },
    { id:'valores', title:'Valores de convivencia', short:'Valores' },
    { id:'sociabilidad', title:'Sociabilidad', short:'Sociabilidad' },
    { id:'conflictos', title:'Manejo de conflictos', short:'Conflictos' }
  ];

  var QUESTIONS = {
    intro: [
      { id:'consent', type:'info', text:'Esta encuesta explora tus hábitos y expectativas de convivencia. No hay respuestas correctas ni incorrectas. Tus respuestas son privadas: solo se comparten coincidencias y diferencias, nunca tus respuestas exactas. Puedes saltar preguntas sensibles.' },
      { id:'name_display', type:'text', label:'¿Con qué nombre te gustaría aparecer?', placeholder:'Nombre o apodo', required:true },
      { id:'age_range', type:'select', label:'Rango de edad', options:['18-24','25-30','31-35','36-40','41+'], required:false }
    ],
    personalidad: [
      { id:'tipi_1', type:'likert7', label:'Me veo como alguien extrovertido/a, entusiasta', reversed:false, dimension:'extraversion' },
      { id:'tipi_2', type:'likert7', label:'Me veo como alguien crítico/a, conflictivo/a', reversed:true, dimension:'agradabilidad' },
      { id:'tipi_3', type:'likert7', label:'Me veo como alguien confiable, disciplinado/a', reversed:false, dimension:'responsabilidad' },
      { id:'tipi_4', type:'likert7', label:'Me veo como alguien ansioso/a, que se altera fácilmente', reversed:true, dimension:'estabilidad' },
      { id:'tipi_5', type:'likert7', label:'Me veo como alguien abierto/a a nuevas experiencias, creativo/a', reversed:false, dimension:'apertura' },
      { id:'tipi_6', type:'likert7', label:'Me veo como alguien reservado/a, callado/a', reversed:true, dimension:'extraversion' },
      { id:'tipi_7', type:'likert7', label:'Me veo como alguien comprensivo/a, cálido/a', reversed:false, dimension:'agradabilidad' },
      { id:'tipi_8', type:'likert7', label:'Me veo como alguien desorganizado/a, descuidado/a', reversed:true, dimension:'responsabilidad' },
      { id:'tipi_9', type:'likert7', label:'Me veo como alguien calmado/a, emocionalmente estable', reversed:false, dimension:'estabilidad' },
      { id:'tipi_10', type:'likert7', label:'Me veo como alguien convencional, poco creativo/a', reversed:true, dimension:'apertura' }
    ],
    habitos: [
      { id:'hab_sleep', type:'select', label:'¿A qué hora sueles acostarte?', options:['Antes de las 22:00','Entre 22:00 y 00:00','Después de medianoche','Variable / sin horario fijo'] },
      { id:'hab_wake', type:'select', label:'¿A qué hora sueles levantarte?', options:['Antes de las 7:00','Entre 7:00 y 9:00','Después de las 9:00','Variable'] },
      { id:'hab_clean', type:'likert7', label:'¿Qué tan importante es para ti mantener los espacios comunes ordenados?' },
      { id:'hab_clean_freq', type:'select', label:'¿Con qué frecuencia limpias espacios comunes?', options:['Todos los días','Cada 2-3 días','Una vez a la semana','Menos de una vez a la semana'] },
      { id:'hab_noise', type:'likert7', label:'¿Qué tanto te molesta el ruido en tu hogar?' },
      { id:'hab_cooking', type:'select', label:'¿Cómo prefieres el uso de la cocina?', options:['Cocino seguido y me gusta compartir','Cocino seguido pero uso mis cosas','Cocino poco, más delivery o fuera','Indiferente'] },
      { id:'hab_smoking', type:'select', label:'¿Fumas?', options:['No fumo','Fumo fuera de la casa','Fumo dentro de la casa','Prefiero no responder'], sentinel:true }
    ],
    intereses: [
      { id:'int_social', type:'likert7', label:'¿Qué tan seguido invitas personas a tu hogar?' },
      { id:'int_pets', type:'select', label:'¿Tienes o planeas tener mascota?', options:['No tengo ni planeo','Tengo mascota(s)','Planeo tener pronto','Indiferente'] },
      { id:'int_pets_type', type:'text', label:'Si tienes mascota, ¿de qué tipo?', placeholder:'Ej: gato, perro pequeño', conditional:'int_pets:Tengo mascota(s)' },
      { id:'int_weekend', type:'multi', label:'¿Qué haces en tu tiempo libre? (puedes elegir varias)', options:['Estar en casa tranquilo/a','Salir con amigos','Deporte o ejercicio','Música o instrumentos','Trabajo o estudio en casa','Otro'] },
      { id:'int_music', type:'likert7', label:'¿Qué tan seguido escuchas música o ves series en volumen alto?' }
    ],
    valores: [
      { id:'val_space', type:'likert7', label:'¿Qué tan importante es para ti tener espacios propios (privacidad)?' },
      { id:'val_share', type:'likert7', label:'¿Qué tan dispuesto/a estás a compartir alimentos y productos de uso común?' },
      { id:'val_bills', type:'select', label:'¿Cómo prefieres dividir los gastos comunes?', options:['Partes iguales siempre','Proporcional al uso','Lo conversamos cada mes','Indiferente'] },
      { id:'val_visits', type:'select', label:'¿Cómo prefieres manejar las visitas o estadías de otras personas?', options:['Siempre avisar antes','Avisar solo si se quedan a dormir','Libertad total','Prefiero que no haya visitas frecuentes'] },
      { id:'val_overnight', type:'select', label:'¿Cómo te sientes respecto a que una pareja se quede a dormir frecuentemente?', options:['Sin problema','Avisar con anticipación','Preferiría que fuera ocasional','Me incomoda'] }
    ],
    sociabilidad: [
      { id:'soc_interact', type:'likert7', label:'¿Qué tan seguido te gustaría interactuar con tu compañero/a de depto?' },
      { id:'soc_meals', type:'select', label:'¿Te gustaría compartir comidas?', options:['Sí, seguido','A veces','Prefiero comer por mi cuenta','Indiferente'] },
      { id:'soc_common', type:'likert7', label:'¿Qué tan importante es para ti pasar tiempo en los espacios comunes del hogar?' },
      { id:'soc_alone', type:'likert7', label:'¿Qué tanto necesitas tiempo a solas en tu hogar?' }
    ],
    conflictos: [
      { id:'con_style', type:'select', label:'Cuando hay un desacuerdo en la convivencia, ¿cómo prefieres resolverlo?', options:['Conversarlo directamente al momento','Esperar un rato y luego conversar','Escribir un mensaje','Prefiero evitar el tema'] },
      { id:'con_tolerance', type:'likert7', label:'¿Qué tan tolerante eres con hábitos distintos a los tuyos?' },
      { id:'con_dealbreaker', type:'multi', label:'¿Hay algo que consideres condición indispensable? (puedes elegir varias)', options:['No fumar dentro de la casa','No tener mascotas','Respetar horarios de silencio','Limpieza regular de espacios comunes','Avisar antes de traer visitas','Ninguna condición indispensable'] },
      { id:'con_comment', type:'text', label:'¿Algo más que quieras mencionar sobre tu forma de convivir?', placeholder:'Opcional', required:false }
    ]
  };

  var LIKERT_LABELS = ['Muy en desacuerdo','En desacuerdo','Algo en desacuerdo','Ni de acuerdo ni en desacuerdo','Algo de acuerdo','De acuerdo','Muy de acuerdo'];

  /* ─── State ─── */
  var answers = {};
  var currentModule = 0;
  var heroEl = document.querySelector('.aj-hero');
  var surveySection = document.getElementById('survey-section');
  var resultsSection = document.getElementById('results-section');
  var inviteSection = document.getElementById('invite-section');
  var rentalSection = document.getElementById('rental-section');

  function hideAll(){
    heroEl.hidden = true;
    surveySection.hidden = true;
    resultsSection.hidden = true;
    inviteSection.hidden = true;
    rentalSection.hidden = true;
  }
  function showHero(){
    heroEl.hidden = false;
    surveySection.hidden = true;
    resultsSection.hidden = true;
    inviteSection.hidden = true;
    rentalSection.hidden = true;
    window.scrollTo(0,0);
  }

  /* ─── Path buttons ─── */
  var pathFind = document.getElementById('path-find');
  var pathInvite = document.getElementById('path-invite');

  if(pathFind) pathFind.addEventListener('click', function(){
    hideAll();
    surveySection.hidden = false;
    currentModule = 0;
    renderSurvey();
    window.scrollTo(0,0);
  });
  if(pathInvite) pathInvite.addEventListener('click', function(){
    hideAll();
    inviteSection.hidden = false;
    window.scrollTo(0,0);
  });

  /* ─── Survey rendering ─── */
  var stepsEl = document.getElementById('survey-steps');
  var panelEl = document.getElementById('survey-panel');
  var barEl = document.getElementById('survey-bar');
  var prevBtn = document.getElementById('survey-prev');
  var nextBtn = document.getElementById('survey-next');
  var saveBtn = document.getElementById('survey-save');
  var backBtn = document.getElementById('survey-back');

  if(backBtn) backBtn.addEventListener('click', showHero);
  if(prevBtn) prevBtn.addEventListener('click', function(){
    if(currentModule > 0){ currentModule--; renderSurvey(); }
  });
  if(nextBtn) nextBtn.addEventListener('click', function(){
    saveCurrentAnswers();
    if(currentModule < MODULES.length - 1){
      currentModule++;
      renderSurvey();
      window.scrollTo(0, surveySection.offsetTop - 20);
    } else {
      showResults();
    }
  });
  if(saveBtn) saveBtn.addEventListener('click', function(){
    saveCurrentAnswers();
    alert('Respuestas guardadas (demostración). En la versión real se guardarían en tu cuenta.');
  });

  function renderSurvey(){
    var pct = Math.round((currentModule / MODULES.length) * 100);
    barEl.style.width = pct + '%';

    stepsEl.innerHTML = MODULES.map(function(m, i){
      var cls = i < currentModule ? 'aj-step done' : (i === currentModule ? 'aj-step active' : 'aj-step');
      return '<div class="' + cls + '">' + m.short + '</div>';
    }).join('');

    var mod = MODULES[currentModule];
    var qs = QUESTIONS[mod.id] || [];
    var html = '<h3 class="aj-panel-title">' + esc(mod.title) + '</h3>';

    qs.forEach(function(q){
      if(q.conditional){
        var parts = q.conditional.split(':');
        if(answers[parts[0]] !== parts[1]) return;
      }
      html += renderQuestion(q);
    });

    panelEl.innerHTML = html;
    prevBtn.disabled = currentModule === 0;
    nextBtn.textContent = currentModule === MODULES.length - 1 ? 'Ver resultados' : 'Continuar';

    // Restore answers
    panelEl.querySelectorAll('[data-qid]').forEach(function(el){
      var qid = el.dataset.qid;
      if(answers[qid] !== undefined){
        if(el.tagName === 'INPUT' && el.type === 'text') el.value = answers[qid];
        else if(el.tagName === 'INPUT' && el.type === 'email') el.value = answers[qid];
        else if(el.tagName === 'SELECT') el.value = answers[qid];
      }
    });

    // Restore likert
    panelEl.querySelectorAll('.aj-likert').forEach(function(group){
      var qid = group.dataset.qid;
      if(answers[qid] !== undefined){
        var btns = group.querySelectorAll('button');
        btns.forEach(function(b){ b.classList.toggle('selected', Number(b.dataset.val) === answers[qid]); });
      }
    });

    // Restore multi
    panelEl.querySelectorAll('.aj-multi').forEach(function(group){
      var qid = group.dataset.qid;
      if(answers[qid] && Array.isArray(answers[qid])){
        group.querySelectorAll('label input').forEach(function(cb){
          cb.checked = answers[qid].indexOf(cb.value) !== -1;
        });
      }
    });

    // Likert click handlers
    panelEl.querySelectorAll('.aj-likert').forEach(function(group){
      group.addEventListener('click', function(e){
        var btn = e.target.closest('button');
        if(!btn) return;
        group.querySelectorAll('button').forEach(function(b){ b.classList.remove('selected'); });
        btn.classList.add('selected');
        answers[group.dataset.qid] = Number(btn.dataset.val);
      });
    });
  }

  function renderQuestion(q){
    var html = '';
    if(q.type === 'info'){
      return '<div class="aj-q-info"><p>' + esc(q.text) + '</p></div>';
    }
    if(q.type === 'text'){
      html += '<div class="aj-q"><label for="q-' + q.id + '">' + esc(q.label) + '</label>';
      html += '<input type="text" id="q-' + q.id + '" data-qid="' + q.id + '" placeholder="' + esc(q.placeholder || '') + '"' + (q.required ? ' required' : '') + '>';
      html += '</div>';
      return html;
    }
    if(q.type === 'select'){
      html += '<div class="aj-q"><label for="q-' + q.id + '">' + esc(q.label) + '</label>';
      html += '<select id="q-' + q.id + '" data-qid="' + q.id + '"><option value="">Seleccionar...</option>';
      q.options.forEach(function(o){ html += '<option value="' + esc(o) + '">' + esc(o) + '</option>'; });
      if(q.sentinel) html += '<option value="75">Indiferente</option><option value="99">Prefiero no responder</option>';
      html += '</select></div>';
      return html;
    }
    if(q.type === 'likert7'){
      html += '<div class="aj-q"><p class="aj-q-label">' + esc(q.label) + '</p>';
      html += '<div class="aj-likert" data-qid="' + q.id + '">';
      LIKERT_LABELS.forEach(function(l, i){
        html += '<button type="button" class="aj-likert-btn" data-val="' + (i+1) + '" title="' + esc(l) + '"><span class="aj-likert-num">' + (i+1) + '</span><span class="aj-likert-label">' + esc(l) + '</span></button>';
      });
      html += '</div></div>';
      return html;
    }
    if(q.type === 'multi'){
      html += '<div class="aj-q"><p class="aj-q-label">' + esc(q.label) + '</p>';
      html += '<div class="aj-multi" data-qid="' + q.id + '">';
      q.options.forEach(function(o){
        html += '<label class="aj-check"><input type="checkbox" value="' + esc(o) + '"> ' + esc(o) + '</label>';
      });
      html += '</div></div>';
      return html;
    }
    return '';
  }

  function saveCurrentAnswers(){
    panelEl.querySelectorAll('[data-qid]').forEach(function(el){
      var qid = el.dataset.qid;
      if(el.tagName === 'INPUT' && (el.type === 'text' || el.type === 'email')){
        if(el.value.trim()) answers[qid] = el.value.trim();
      } else if(el.tagName === 'SELECT'){
        if(el.value) answers[qid] = el.value;
      }
    });
    panelEl.querySelectorAll('.aj-multi').forEach(function(group){
      var qid = group.dataset.qid;
      var vals = [];
      group.querySelectorAll('input:checked').forEach(function(cb){ vals.push(cb.value); });
      if(vals.length) answers[qid] = vals;
    });
  }

  /* ─── Matching results (demo) ─── */
  var DEMO_RESULTS = [
    { dimension:'Hábitos de sueño', status:'coincidencia', icon:'match', explanation:'Ambos prefieren acostarse entre 22:00 y medianoche y levantarse temprano.' },
    { dimension:'Limpieza y orden', status:'diferencia_para_conversar', icon:'talk', explanation:'Tienen expectativas distintas sobre la frecuencia de limpieza. Conviene conversarlo antes.' },
    { dimension:'Ruido y espacios comunes', status:'coincidencia', icon:'match', explanation:'Ambos valoran un nivel moderado de silencio y respetan los horarios.' },
    { dimension:'Mascotas', status:'condicion_importante', icon:'alert', explanation:'Una persona tiene mascota y la otra indicó que prefiere vivir sin mascotas. Es importante conversar esto.' },
    { dimension:'Sociabilidad', status:'coincidencia', icon:'match', explanation:'Nivel similar de sociabilidad y frecuencia de visitas.' },
    { dimension:'Manejo de conflictos', status:'diferencia_para_conversar', icon:'talk', explanation:'Prefieren estilos distintos para resolver desacuerdos. Recomendamos conversar sobre cómo abordarían situaciones de tensión.' },
    { dimension:'Personalidad (Big Five)', status:'datos_insuficientes', icon:'pending', explanation:'No se completaron todas las preguntas de personalidad. No es posible evaluar esta dimensión.' }
  ];

  var STATUS_LABEL = {
    coincidencia: 'Coincidencia',
    diferencia_para_conversar: 'Para conversar',
    condicion_importante: 'Condición importante',
    datos_insuficientes: 'Datos insuficientes'
  };
  var STATUS_CLASS = {
    coincidencia: 'aj-match',
    diferencia_para_conversar: 'aj-talk',
    condicion_importante: 'aj-alert',
    datos_insuficientes: 'aj-pending'
  };

  function showResults(){
    hideAll();
    resultsSection.hidden = false;
    window.scrollTo(0,0);
    var cardsEl = document.getElementById('match-cards');
    cardsEl.innerHTML = DEMO_RESULTS.map(function(r){
      return '<div class="aj-result-card ' + STATUS_CLASS[r.status] + '">'
        + '<div class="aj-result-header">'
        + '<span class="aj-result-status">' + esc(STATUS_LABEL[r.status]) + '</span>'
        + '<h4>' + esc(r.dimension) + '</h4>'
        + '</div>'
        + '<p>' + esc(r.explanation) + '</p>'
        + '</div>';
    }).join('');
  }

  var resultsBack = document.getElementById('results-back');
  if(resultsBack) resultsBack.addEventListener('click', showHero);

  var resultsContact = document.getElementById('results-contact');
  if(resultsContact) resultsContact.addEventListener('click', function(){
    alert('Solicitud de contacto enviada (demostración). La otra persona debe aceptar para compartir datos.');
  });

  var resultsSearch = document.getElementById('results-search');
  if(resultsSearch) resultsSearch.addEventListener('click', function(){
    hideAll();
    rentalSection.hidden = false;
    renderRental();
    window.scrollTo(0,0);
  });

  /* ─── Invite flow ─── */
  var inviteBack = document.getElementById('invite-back');
  if(inviteBack) inviteBack.addEventListener('click', showHero);

  var inviteSend = document.getElementById('invite-send');
  if(inviteSend) inviteSend.addEventListener('click', function(){
    var name = document.getElementById('invite-name').value.trim();
    var email = document.getElementById('invite-email').value.trim();
    if(!name || !email){
      alert('Completa nombre y correo.');
      return;
    }
    document.querySelector('.aj-invite-form').hidden = true;
    var status = document.getElementById('invite-status');
    status.hidden = false;
    document.getElementById('invite-msg').textContent = 'Se envió una invitación a ' + name + ' (' + email + ').';
    document.getElementById('invite-members').innerHTML =
      '<div class="aj-member"><span class="aj-member-dot aj-member-you"></span> Tú <span class="aj-member-tag">Conectado</span></div>'
      + '<div class="aj-member"><span class="aj-member-dot aj-member-pending"></span> ' + esc(name) + ' <span class="aj-member-tag pending">Pendiente</span></div>';
  });

  var simAccept = document.getElementById('invite-sim-accept');
  if(simAccept) simAccept.addEventListener('click', function(){
    var dots = document.querySelectorAll('.aj-member-pending');
    dots.forEach(function(d){ d.classList.remove('aj-member-pending'); d.classList.add('aj-member-you'); });
    var tags = document.querySelectorAll('.aj-member-tag.pending');
    tags.forEach(function(t){ t.textContent = 'Conectado'; t.classList.remove('pending'); });
    simAccept.hidden = true;
    document.getElementById('joint-section').hidden = false;
  });

  var jointSearch = document.getElementById('joint-search');
  if(jointSearch) jointSearch.addEventListener('click', function(){
    hideAll();
    rentalSection.hidden = false;
    renderRental();
    window.scrollTo(0,0);
  });

  /* ─── Joint rental demo ─── */
  var rentalBack = document.getElementById('rental-back');
  if(rentalBack) rentalBack.addEventListener('click', showHero);

  function renderRental(){
    var groupEl = document.getElementById('rental-group');
    groupEl.innerHTML =
      '<h3>Grupo de búsqueda</h3>'
      + '<div class="aj-rental-members">'
      + '<div class="aj-rental-member"><b>Tú</b><span class="aj-member-tag">Presupuesto: $400.000</span><span class="aj-member-tag">Autorizado</span></div>'
      + '<div class="aj-rental-member"><b>Compañero/a</b><span class="aj-member-tag">Presupuesto: $350.000</span><span class="aj-member-tag">Autorizado</span></div>'
      + '</div>'
      + '<p class="aj-rental-total">Presupuesto conjunto: $750.000/mes</p>'
      + '<button type="button" class="btn btn-brand" id="rental-view-props">Ver propiedades disponibles</button>';

    document.getElementById('rental-view-props').addEventListener('click', function(){
      renderContracts();
    });

    var contractsEl = document.getElementById('rental-contracts');
    contractsEl.innerHTML = '';
    document.getElementById('cohabitation-section').hidden = true;
  }

  function renderContracts(){
    var contractsEl = document.getElementById('rental-contracts');
    contractsEl.innerHTML =
      '<h3>Contratos individuales</h3>'
      + '<p>Cada persona tiene su propio contrato con el propietario. Esta es una demostración.</p>'
      + '<span class="kyc-demo">Demostración</span>'
      + '<div class="aj-contracts-grid">'
      + '<div class="aj-contract-card">'
      + '<h4>Contrato — Persona 1 (tú)</h4>'
      + '<dl class="aj-contract-dl">'
      + '<dt>Propiedad</dt><dd>Depto. en Providencia</dd>'
      + '<dt>Renta individual</dt><dd>$400.000/mes</dd>'
      + '<dt>Plazo</dt><dd>12 meses</dd>'
      + '<dt>Fecha inicio</dt><dd>1 de enero 2027</dd>'
      + '</dl>'
      + '<button type="button" class="btn btn-outline-brand aj-contract-btn">Simular revisión de contrato</button>'
      + '</div>'
      + '<div class="aj-contract-card">'
      + '<h4>Contrato — Persona 2</h4>'
      + '<dl class="aj-contract-dl">'
      + '<dt>Propiedad</dt><dd>Depto. en Providencia</dd>'
      + '<dt>Renta individual</dt><dd>$350.000/mes</dd>'
      + '<dt>Plazo</dt><dd>12 meses</dd>'
      + '<dt>Fecha inicio</dt><dd>1 de enero 2027</dd>'
      + '</dl>'
      + '<button type="button" class="btn btn-outline-brand aj-contract-btn">Simular revisión de contrato</button>'
      + '</div>'
      + '</div>'
      + '<p class="aj-contract-note">La viabilidad de contratos individuales, la responsabilidad sobre la renta total y la salida anticipada de un coarrendatario requieren revisión legal y consentimiento del propietario. Lofti no custodia garantías.</p>'
      + '<button type="button" class="btn btn-brand" id="rental-to-cohab">Opcional: acuerdo de convivencia</button>';

    contractsEl.querySelectorAll('.aj-contract-btn').forEach(function(btn){
      btn.addEventListener('click', function(){
        btn.textContent = 'Confirmar en demostración';
        btn.classList.remove('btn-outline-brand');
        btn.classList.add('btn-brand');
        btn.addEventListener('click', function(){
          btn.disabled = true;
          btn.textContent = 'Revisado (demo)';
        }, {once:true});
      }, {once:true});
    });

    document.getElementById('rental-to-cohab').addEventListener('click', function(){
      document.getElementById('cohabitation-section').hidden = false;
      renderCohabitation();
      document.getElementById('cohabitation-section').scrollIntoView({behavior:'smooth'});
    });
  }

  /* ─── Cohabitation agreement ─── */
  var COHAB_TOPICS = [
    { id:'clean', title:'Limpieza', question:'¿Cómo van a organizar la limpieza de espacios comunes?' },
    { id:'visits', title:'Visitas', question:'¿Qué acuerdos tendrán sobre visitas y personas que se queden a dormir?' },
    { id:'spaces', title:'Espacios comunes', question:'¿Cómo van a usar la cocina, el baño y el living?' },
    { id:'bills', title:'Cuentas compartidas', question:'¿Cómo van a dividir las cuentas de servicios básicos?' },
    { id:'schedule', title:'Horarios', question:'¿Hay horarios de silencio o uso de espacios que quieran acordar?' },
    { id:'pets', title:'Mascotas', question:'¿Hay acuerdos sobre mascotas en el hogar?' },
    { id:'disagreements', title:'Desacuerdos', question:'¿Cómo van a resolver desacuerdos de convivencia?' }
  ];

  function renderCohabitation(){
    var topicsEl = document.getElementById('cohab-topics');
    topicsEl.innerHTML = COHAB_TOPICS.map(function(t){
      return '<div class="aj-cohab-topic">'
        + '<h4>' + esc(t.title) + '</h4>'
        + '<p>' + esc(t.question) + '</p>'
        + '<textarea data-topic="' + t.id + '" placeholder="Escriban su acuerdo aquí o dejen en blanco para retomarlo después" rows="2"></textarea>'
        + '</div>';
    }).join('');

    var confirmBtn = document.getElementById('cohab-confirm');
    confirmBtn.addEventListener('click', function(){
      var filled = 0;
      topicsEl.querySelectorAll('textarea').forEach(function(ta){
        if(ta.value.trim()) filled++;
      });
      confirmBtn.textContent = 'Acuerdos registrados (' + filled + '/' + COHAB_TOPICS.length + ' temas) — demo';
      confirmBtn.disabled = true;
    }, {once:true});
  }

  // Initialize: show hero
  if(heroEl) heroEl.hidden = false;
})();
```

## `js/demo-state.js`
```js
var LOFTI_DEMO = (function() {
  var STORAGE_KEY = 'lofti.demo.v1';

  var TRANSITIONS = {
    'draft':           ['published'],
    'published':       ['paused', 'closed'],
    'paused':          ['published', 'closed'],
    'closed':          [],
    'app_draft':       ['app_sent'],
    'app_sent':        ['app_reviewing'],
    'app_reviewing':   ['app_accepted', 'app_rejected', 'app_info_requested'],
    'app_info_requested': ['app_reviewing'],
    'app_accepted':    ['agreement_pending'],
    'app_rejected':    [],
    'agreement_pending': ['agreement_confirmed'],
    'agreement_confirmed': ['contract_draft'],
    'contract_draft':  ['contract_review'],
    'contract_review': ['contract_changes_requested', 'contract_tenant_accepted'],
    'contract_changes_requested': ['contract_draft'],
    'contract_tenant_accepted': ['contract_both_accepted'],
    'contract_both_accepted': ['payment_pending'],
    'payment_pending': ['payment_approved', 'payment_rejected'],
    'payment_approved': ['active'],
    'payment_rejected': ['payment_pending'],
    'active':          []
  };

  function defaultState() {
    return {
      version: 1,
      id: 'DEMO-' + String(Date.now()).slice(-6),
      role: 'arrendatario',
      property: {
        type: 'room',
        title: 'Pieza amoblada en Ñuñoa',
        commune: 'Ñuñoa',
        rent: 280000,
        rooms: 1,
        area: 14,
        description: 'Pieza amoblada con cama, escritorio y closet. Baño compartido con 1 residente. Cocina completa, WiFi incluido.',
        available: '2026-12-01',
        status: 'draft'
      },
      application: { status: 'app_draft' },
      agreement: {
        status: 'agreement_pending',
        rent: 280000,
        deposit: 280000,
        startDate: '2026-12-01',
        duration: 12,
        revision: 0,
        tenantAcceptedAt: null,
        landlordAcceptedAt: null
      },
      contract: {
        status: 'contract_draft',
        tenantAcceptedAt: null,
        landlordAcceptedAt: null
      },
      payment: {
        status: 'payment_pending',
        method: 'debit',
        simulatedReceiptId: null,
        paidAt: null
      }
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.version === 1) return s;
      }
    } catch(e) {}
    return defaultState();
  }

  function save(state) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch(e) {}
  }

  function reset() {
    try { localStorage.removeItem(STORAGE_KEY); } catch(e) {}
    return defaultState();
  }

  function canTransition(from, to) {
    var allowed = TRANSITIONS[from];
    return allowed && allowed.indexOf(to) !== -1;
  }

  function transition(state, field, newStatus) {
    var current = state[field] && state[field].status;
    if (!canTransition(current, newStatus)) {
      return { ok: false, error: 'Transición no permitida: ' + current + ' a ' + newStatus };
    }
    state[field].status = newStatus;
    save(state);
    return { ok: true, state: state };
  }

  function invalidateAcceptances(state) {
    state.contract.tenantAcceptedAt = null;
    state.contract.landlordAcceptedAt = null;
    state.contract.status = 'contract_draft';
    state.agreement.revision = (state.agreement.revision || 0) + 1;
    save(state);
  }

  return {
    load: load,
    save: save,
    reset: reset,
    defaultState: defaultState,
    canTransition: canTransition,
    transition: transition,
    invalidateAcceptances: invalidateAcceptances,
    TRANSITIONS: TRANSITIONS
  };
})();
```

## `server/index.js`
```js
import express from 'express';
import session from 'express-session';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import authRoutes from './routes/auth.js';
import propertyRoutes from './routes/properties.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const SESSION_SECRET = process.env.SESSION_SECRET || (IS_PROD ? null : 'lofti-dev-secret');
if (!SESSION_SECRET) {
  console.error('SESSION_SECRET required in production. Set it in .env');
  process.exit(1);
}

const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || 'http://localhost:8081,http://localhost:3000,http://127.0.0.1:8081').split(',');

app.use(express.json({ limit: '1mb' }));
app.use(cors({
  origin: ALLOWED_ORIGINS,
  credentials: true
}));

// TODO: MemoryStore pierde sesiones al reiniciar y no escala a multiples procesos.
// Antes de produccion, reemplazar por connect-pg-simple, connect-redis u otro store persistente.
app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  name: 'lofti.sid',
  cookie: {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { error: 'Demasiados intentos. Espera 15 minutos.' } });
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

const BLOCKED_PATHS = /^\/(\.env|\.git|server|prisma|node_modules|docs|.*\.db|.*\.sqlite|index_single_page_backup\.html)/i;
app.use((req, res, next) => {
  if (BLOCKED_PATHS.test(req.path)) return res.status(404).end();
  next();
});
app.use(express.static(join(__dirname, '..'), {
  index: 'index.html',
  dotfiles: 'deny'
}));

app.use('/api/auth', authRoutes);
app.use('/api/properties', propertyRoutes);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Lofti server running on http://localhost:${PORT}`);
});
```

## `server/lib/prisma.js`
```js
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default prisma;
```

## `server/middleware/auth.js`
```js
export function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'No autenticado' });
  }
  next();
}

export function requireOwner(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'No autenticado' });
  }
  if (req.session.role !== 'dueño') {
    return res.status(403).json({ error: 'Solo dueños pueden realizar esta acción' });
  }
  next();
}
```

## `server/routes/auth.js`
```js
import { Router } from 'express';
import bcrypt from 'bcrypt';
import prisma from '../lib/prisma.js';

const router = Router();
const SALT_ROUNDS = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/register', async (req, res) => {
  try {
    const { email, password, name, role } = req.body;

    if (!email || !password || !name || !role) {
      return res.status(400).json({ error: 'Faltan campos obligatorios' });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'Email inválido' });
    }
    if (!['arrendatario', 'dueño'].includes(role)) {
      return res.status(400).json({ error: 'Rol inválido' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Contraseña debe tener al menos 8 caracteres' });
    }

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      return res.status(409).json({ error: 'Email ya registrado' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await prisma.user.create({
      data: { email, passwordHash, name, role }
    });

    req.session.userId = user.id;
    req.session.role = user.role;

    res.status(201).json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      verified: user.verified
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email y contraseña requeridos' });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ error: 'Error interno' });
      req.session.userId = user.id;
      req.session.role = user.role;
      res.json({
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        verified: user.verified
      });
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Error al cerrar sesión' });
    }
    res.clearCookie('lofti.sid');
    res.json({ ok: true });
  });
});

router.get('/me', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      select: { id: true, email: true, name: true, role: true, verified: true, createdAt: true }
    });

    if (!user) {
      req.session.destroy(() => {});
      return res.status(401).json({ error: 'Usuario no encontrado' });
    }

    res.json(user);
  } catch (err) {
    console.error('Me error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;
```

## `server/routes/properties.js`
```js
import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth, requireOwner } from '../middleware/auth.js';

const router = Router();
const PAGE_SIZE = 12;

const VALID_TYPES = ['departamento', 'casa', 'pieza', 'estudio'];
const VALID_COMUNAS = [
  'Santiago', 'Providencia', 'Las Condes', 'Ñuñoa', 'La Florida',
  'Macul', 'San Miguel', 'Maipú', 'Puente Alto', 'La Reina',
  'Vitacura', 'Lo Barnechea', 'Peñalolén', 'Recoleta', 'Independencia',
  'Estación Central', 'San Joaquín', 'La Cisterna', 'San Bernardo',
  'Huechuraba', 'Quilicura', 'Cerrillos', 'Lo Prado', 'Quinta Normal'
];

router.get('/', async (req, res) => {
  try {
    const { comuna, tipo, precioMax, piezas, page = '1' } = req.query;
    const where = { available: true };

    if (comuna) where.comuna = comuna;
    if (tipo) where.type = tipo;
    if (precioMax && Number(precioMax) > 0) where.price = { lte: Number(precioMax) };
    if (piezas && Number(piezas) > 0) where.rooms = { gte: Number(piezas) };

    const skip = (Math.max(1, Number(page)) - 1) * PAGE_SIZE;

    const [properties, total] = await Promise.all([
      prisma.property.findMany({
        where,
        include: { owner: { select: { name: true, verified: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: PAGE_SIZE
      }),
      prisma.property.count({ where })
    ]);

    const items = properties.map(p => ({
      ...p,
      photos: (() => { try { return JSON.parse(p.photos); } catch { return []; } })()
    }));

    res.json({
      items,
      total,
      page: Number(page),
      pages: Math.ceil(total / PAGE_SIZE)
    });
  } catch (err) {
    console.error('List properties error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const property = await prisma.property.findUnique({
      where: { id: Number(req.params.id) },
      include: { owner: { select: { name: true, verified: true } } }
    });

    if (!property) {
      return res.status(404).json({ error: 'Propiedad no encontrada' });
    }

    res.json({ ...property, photos: JSON.parse(property.photos) });
  } catch (err) {
    console.error('Get property error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.post('/', requireOwner, async (req, res) => {
  try {
    const { title, address, comuna, type, price, rooms, bathrooms, area, description, lat, lng } = req.body;

    if (!title || !address || !comuna || !type || !price || !rooms || bathrooms == null) {
      return res.status(400).json({ error: 'Faltan campos obligatorios' });
    }
    if (typeof title !== 'string' || title.length > 200) {
      return res.status(400).json({ error: 'Título inválido (máx 200 caracteres)' });
    }
    if (typeof address !== 'string' || address.length > 300) {
      return res.status(400).json({ error: 'Dirección inválida (máx 300 caracteres)' });
    }
    if (!VALID_COMUNAS.includes(comuna)) {
      return res.status(400).json({ error: 'Comuna no válida' });
    }
    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({ error: 'Tipo debe ser: ' + VALID_TYPES.join(', ') });
    }
    if (!Number.isFinite(Number(price)) || Number(price) <= 0 || Number(price) > 50000000) {
      return res.status(400).json({ error: 'Precio debe ser positivo y razonable' });
    }
    if (!Number.isInteger(Number(rooms)) || Number(rooms) < 1 || Number(rooms) > 20) {
      return res.status(400).json({ error: 'Piezas debe ser entero entre 1 y 20' });
    }
    if (description && (typeof description !== 'string' || description.length > 2000)) {
      return res.status(400).json({ error: 'Descripción máx 2000 caracteres' });
    }

    const property = await prisma.property.create({
      data: {
        title, address, comuna, type,
        price: Number(price),
        rooms: Number(rooms),
        bathrooms: Number(bathrooms),
        area: area ? Number(area) : null,
        description: description || null,
        lat: lat ? Number(lat) : null,
        lng: lng ? Number(lng) : null,
        ownerId: req.session.userId
      }
    });

    res.status(201).json({ ...property, photos: JSON.parse(property.photos) });
  } catch (err) {
    console.error('Create property error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.put('/:id', requireOwner, async (req, res) => {
  try {
    const property = await prisma.property.findUnique({ where: { id: Number(req.params.id) } });
    if (!property) return res.status(404).json({ error: 'No encontrada' });
    if (property.ownerId !== req.session.userId) return res.status(403).json({ error: 'No autorizado' });

    const { title, address, comuna, type, price, rooms, bathrooms, area, description, available, lat, lng } = req.body;

    const updated = await prisma.property.update({
      where: { id: property.id },
      data: {
        ...(title && { title }),
        ...(address && { address }),
        ...(comuna && { comuna }),
        ...(type && { type }),
        ...(price && { price: Number(price) }),
        ...(rooms && { rooms: Number(rooms) }),
        ...(bathrooms != null && { bathrooms: Number(bathrooms) }),
        ...(area !== undefined && { area: area ? Number(area) : null }),
        ...(description !== undefined && { description }),
        ...(available !== undefined && { available }),
        ...(lat !== undefined && { lat: lat ? Number(lat) : null }),
        ...(lng !== undefined && { lng: lng ? Number(lng) : null })
      }
    });

    res.json({ ...updated, photos: JSON.parse(updated.photos) });
  } catch (err) {
    console.error('Update property error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.delete('/:id', requireOwner, async (req, res) => {
  try {
    const property = await prisma.property.findUnique({ where: { id: Number(req.params.id) } });
    if (!property) return res.status(404).json({ error: 'No encontrada' });
    if (property.ownerId !== req.session.userId) return res.status(403).json({ error: 'No autorizado' });

    await prisma.property.delete({ where: { id: property.id } });
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete property error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;
```
