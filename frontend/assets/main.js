async function apiJSON(path, options){
  const res = await fetch(path, options);
  let data = null;
  try { data = await res.json(); } catch (e) { /* fallthrough */ }
  if (!res.ok) {
    const msg = (data && (data.detail || data.message)) ? (data.detail || data.message) : `HTTP ${res.status}`;
    throw new Error(`${path} → ${msg}`);
  }
  return data;
}

const api = (path, options) => apiJSON(path, options);

let map, originMarker;
let routeLayers = [];

function setupMap() {
  map = L.map('map').setView([-2.170, -79.940], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);
}

function clearRoutes() {
  routeLayers.forEach(layer => map.removeLayer(layer));
  routeLayers = [];
}

function drawRoute(coords) {
  const latlngs = coords.map(c => [c[0], c[1]]);
  const poly = L.polyline(latlngs).addTo(map);
  routeLayers.push(poly);
  map.fitBounds(poly.getBounds(), {padding: [20,20]});
}

function setOrigin(lat, lon) {
  if (originMarker) map.removeLayer(originMarker);
  originMarker = L.marker([lat, lon]).addTo(map).bindPopup("Origen").openPopup();
}

async function loadOptions() {
  try {
    const ubic = await api('/api/ubicaciones');
    const tipos = await api('/api/tipos_servicio');

    const selOrigen = document.getElementById('selOrigen');
    const arrU = Array.isArray(ubic) ? ubic : [];
    selOrigen.innerHTML = '<option value="">—</option>' + arrU.map(u => `<option>${u}</option>`).join('');

    const selTipo = document.getElementById('selTipo');
    const arrT = Array.isArray(tipos) ? tipos : [];
    selTipo.innerHTML = arrT.map(t => `<option>${t}</option>`).join('');
  } catch (e) {
    console.error(e);
    alert("No se pudieron cargar opciones: " + e.message + "\\nPrimero verifica que el backend esté sano y que /api/tipos_servicio y /api/ubicaciones respondan 200.");
  }
}

async function initNetwork() {
  const btn = document.getElementById('btnInit');
  btn.disabled = true; btn.textContent = 'Preparando...';
  try {
    const res = await api('/api/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ solo_ceibos: true })
    });
    alert(`Listo: ${res.num_nodos} nodos, ${res.num_aristas} aristas`);
  } catch (e) {
    console.error(e);
    alert('Error preparando la red: ' + e.message);
  } finally {
    btn.disabled = false; btn.textContent = 'Preparar red';
  }
}

async function buscar() {
  clearRoutes();
  const originName = document.getElementById('selOrigen').value || null;
  const lat = document.getElementById('lat').value ? parseFloat(document.getElementById('lat').value) : null;
  const lon = document.getElementById('lon').value ? parseFloat(document.getElementById('lon').value) : null;
  const tipo = document.getElementById('selTipo').value;
  const k = parseInt(document.getElementById('txtK').value || '3', 10);

  try {
    const payload = { origin_name: originName, origin_lat: lat, origin_lon: lon, tipo_servicio: tipo, k };
    const res = await api('/api/buscar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    setOrigin(res.origen[0], res.origen[1]);

    const cont = document.getElementById('results');
    cont.innerHTML = '';
    res.resultados.forEach((r) => {
      drawRoute(r.ruta_coordenadas);
      const el = document.createElement('div');
      el.className = 'result-item';
      el.innerHTML = `
        <div><span class="pill">${r.servicio.tipo}</span><strong>${r.servicio.nombre}</strong></div>
        <div>Distancia: ${r.distancia_km.toFixed(2)} km · Tiempo aprox: ${r.tiempo_min.toFixed(1)} min</div>
        <div>Tel: ${r.servicio.telefono} ${r.servicio.especialidad ? '· ' + r.servicio.especialidad : ''} ${r.servicio.zona ? '· ' + r.servicio.zona : ''}</div>
      `;
      cont.appendChild(el);
    });
  } catch (e) {
    console.error(e);
    alert("Error buscando rutas: " + e.message + "\\nRecuerda ejecutar 'Preparar red' primero.");
  }
}

function useGPS() {
  if (!navigator.geolocation) {
    alert('Geolocalización no soportada');
    return;
  }
  navigator.geolocation.getCurrentPosition((pos)=>{
    const { latitude, longitude } = pos.coords;
    document.getElementById('lat').value = latitude.toFixed(6);
    document.getElementById('lon').value = longitude.toFixed(6);
    setOrigin(latitude, longitude);
    alert('Ubicación establecida (estática). Para seguimiento en tiempo real se puede usar watchPosition.');
  }, (err)=>{
    alert('No se pudo obtener ubicación');
  }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
}

document.addEventListener('DOMContentLoaded', async ()=>{
  setupMap();
  await loadOptions();
  document.getElementById('btnInit').addEventListener('click', initNetwork);
  document.getElementById('btnBuscar').addEventListener('click', buscar);
  document.getElementById('btnGPS').addEventListener('click', useGPS);
});