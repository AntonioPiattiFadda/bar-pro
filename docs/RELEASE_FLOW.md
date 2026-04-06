# Cómo publicar y descargar una nueva versión del instalador

## Repositorio de releases

Las releases se publican en:
`https://github.com/AntonioPiattiFadda/market-store-releases`

> Este repo es **separado** del repo de código. Solo contiene los binarios publicados por `electron-builder`.

---

## 1. Publicar una nueva versión

### Requisitos
- Variable de entorno `GH_TOKEN` con un Personal Access Token con permisos `repo`.
- Versión actualizada en `package.json` (ej: `"version": "0.1.6"`).

### Pasos

```bash
# 1. Actualizar la versión en package.json
# 2. Compilar y publicar
GH_TOKEN=tu_token npm run build
```

`electron-builder` compila el instalador y lo sube automáticamente como **GitHub Release** con el tag `v{version}`.

Los archivos que se suben son:
- `market-store-{version}-setup.exe` — instalador NSIS para Windows
- `latest.yml` — metadata que usa `electron-updater` para detectar actualizaciones

---

## 2. Cómo el frontend descarga la actualización

El flujo es completamente automático vía `electron-updater`:

```
App arranca
    ↓
main.ts llama autoUpdater.checkForUpdates()
    ↓
electron-updater descarga latest.yml del repo de releases en GitHub
    ↓
Si version en latest.yml > version actual → emite "update-available"
    ↓
main.ts envía IPC "updater:update-available" al renderer (con { version })
    ↓
UpdateAvailableDialog abre y muestra progreso de descarga
    ↓
electron-updater descarga el .exe en background, emite "download-progress"
    ↓
Cuando termina → emite "update-downloaded"
    ↓
Usuario hace clic "Instalar ahora" → main.ts llama autoUpdater.quitAndInstall()
```

### IPC channels involucrados

| Canal | Dirección | Dato |
|---|---|---|
| `updater:update-available` | main → renderer | `{ version: string }` |
| `updater:download-progress` | main → renderer | `{ percent: number }` |
| `updater:update-downloaded` | main → renderer | — |
| `updater:install-now` | renderer → main | — |

### Componente del frontend

`src/components/UpdateAvailableDialog.tsx` — escucha los eventos vía `window.updater` (expuesto en el preload) y muestra el diálogo con barra de progreso.

---

## 3. Descarga manual del instalador

Para instalar manualmente sin usar el auto-updater:

1. Ir a `https://github.com/AntonioPiattiFadda/market-store-releases/releases`
2. Entrar a la release más reciente
3. Descargar `market-store-{version}-setup.exe`
4. Ejecutar el instalador

---

## 4. Descargar programáticamente la última versión

La URL del último instalador sigue este patrón predecible de GitHub Releases:

```
https://github.com/AntonioPiattiFadda/market-store-releases/releases/latest/download/market-store-{version}-setup.exe
```

Para obtener la versión más reciente sin conocerla de antemano, usar la API de GitHub:

```ts
const res = await fetch(
  "https://api.github.com/repos/AntonioPiattiFadda/market-store-releases/releases/latest"
);
const data = await res.json();
const version = data.tag_name; // ej: "v0.1.6"
const downloadUrl = data.assets.find(a => a.name.endsWith(".exe"))?.browser_download_url;
```

O directamente redirigir al último `.exe`:
```
https://github.com/AntonioPiattiFadda/market-store-releases/releases/latest/download/market-store-setup.exe
```
(funciona si el nombre del asset es fijo, sin versión en el nombre)
