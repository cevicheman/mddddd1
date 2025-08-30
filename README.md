# Emergency Routes Guayaquil (Web)

Este proyecto empaqueta tu **misma lógica** (Overpass OSM + snap + **Floyd–Warshall** + ranking y reconstrucción de ruta) en un backend FastAPI con un frontend Leaflet.

## Estructura
- `app/core_system.py` — lógica extraída (mismo algoritmo).
- `app/main.py` — API FastAPI y servidor de frontend.
- `frontend/` — interfaz web (Leaflet + JS).
- `requirements.txt`, `Procfile` — despliegue (Heroku/Render/Railway/etc.).

## Uso local
```bash
pip install -r requirements.txt
uvicorn app.main:app --reload
```
Visita: http://localhost:8000

1. Clic en **Preparar red** (descarga OSM, procesa y corre Floyd–Warshall).
2. Selecciona origen (referencia) o usa lat/lon o **Usar mi ubicación** (estática).
3. Elige el **tipo de servicio** y presiona **Buscar**.

## Despliegue
- Heroku / Render / Railway: sube este folder y usa el `Procfile`.
- Asegúrate de permitir tráfico saliente a `https://overpass-api.de/api/interpreter` (usado por el backend).

## Nota sobre performance
Floyd–Warshall es O(n^3). El bbox por defecto es Ceibos+ESPOL para mantenerlo manejable. Si amplías el área, el tiempo y memoria crecerán. La API precalcula una vez por despliegue o cuando pulses **Preparar red**.

## Geolocalización / seguimiento en tiempo real (no implementado aquí)
- **Sí es posible**: usa el API del navegador `navigator.geolocation.watchPosition` para recibir actualizaciones de lat/lon en tiempo real.
- En cada actualización, envía una petición a `/api/buscar` con la nueva posición como `origin_lat/origin_lon`.
- La **lógica NO cambia**: solo se actualiza el **origen** dinámicamente y se redibuja la ruta. Opcionalmente podrías cachear el nodo más cercano para optimizar.
- Tecnologías:
  - Frontend: `watchPosition` + Leaflet para mover el marcador y redibujar polilíneas.
  - Backend: **no cambia**; ya acepta cualquier origen (lat/lon).

Ejemplo de pseudocódigo frontend para seguimiento:
```js
const watchId = navigator.geolocation.watchPosition((pos)=>{ 
  const { latitude, longitude } = pos.coords;
  setOrigin(latitude, longitude);
  buscar(); // vuelve a pedir resultados con la nueva posición
}, console.error, { enableHighAccuracy: true });
// Para detener: navigator.geolocation.clearWatch(watchId);
```
