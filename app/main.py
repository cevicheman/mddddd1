from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from typing import Optional
from pathlib import Path
import traceback

app = FastAPI(title="Emergency Routes Guayaquil - Web API (Monolith)", version="1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Lazy system init for stability
SYSTEM = None
def get_system():
    global SYSTEM
    if SYSTEM is None:
        try:
            from .core_system import SistemaRutasEmergenciaGuayaquil
            SYSTEM = SistemaRutasEmergenciaGuayaquil()
        except Exception as e:
            traceback.print_exc()
            raise HTTPException(status_code=500, detail=f"Error inicializando el sistema: {e}")
    return SYSTEM

class InitRequest(BaseModel):
    solo_ceibos: bool = Field(default=True, description="Usar bbox Ceibos+ESPOL")

class SearchRequest(BaseModel):
    origin_name: Optional[str] = None
    origin_lat: Optional[float] = None
    origin_lon: Optional[float] = None
    tipo_servicio: str
    k: int = 3

@app.get("/api/health")
def health():
    return {"status": "ok"}

@app.get("/api/tipos_servicio")
def tipos_servicio():
    sys = get_system()
    return list(sys.servicios_emergencia.keys())

@app.get("/api/ubicaciones")
def ubicaciones():
    sys = get_system()
    return list(sys.ubicaciones_referencia.keys())

@app.post("/api/init")
def init(req: InitRequest):
    sys = get_system()
    if not sys.cargar_red_vial(solo_ceibos=req.solo_ceibos):
        raise HTTPException(status_code=500, detail="No se pudo cargar la red vial")
    if not sys.preparar_floyd_warshall():
        raise HTTPException(status_code=500, detail="No se pudo preparar Floyd-Warshall")
    return {
        "message": "Red cargada y Floyd–Warshall preparado",
        "num_nodos": len(sys.red_vial["nodos"]),
        "num_aristas": len(sys.red_vial["aristas"]),
    }

@app.post("/api/buscar")
def buscar(req: SearchRequest):
    sys = get_system()
    if not sys.fw_preparado:
        raise HTTPException(status_code=400, detail="Inicialice primero con /api/init")
    if req.origin_name:
        coords = sys.buscar_ubicacion(req.origin_name)
        if not coords:
            raise HTTPException(status_code=404, detail="Ubicación no encontrada")
    elif req.origin_lat is not None and req.origin_lon is not None:
        coords = (req.origin_lat, req.origin_lon)
    else:
        raise HTTPException(status_code=400, detail="Proporcione origin_name o (origin_lat, origin_lon)")
    results = sys.encontrar_servicios_cercanos(coords, req.tipo_servicio, req.k)
    out = []
    for r in results:
        serv = r["servicio"]
        out.append({
            "servicio": {
                "nombre": serv.nombre,
                "tipo": serv.tipo,
                "coordenadas": serv.coordenadas,
                "telefono": serv.telefono,
                "especialidad": getattr(serv, "especialidad", ""),
                "zona": getattr(serv, "zona", ""),
            },
            "distancia_km": r["distancia_km"],
            "tiempo_min": r["tiempo_min"],
            "ruta_coordenadas": r["ruta_coordenadas"],
            "ruta_nodos": r["ruta_nodos"],
        })
    return {"origen": coords, "tipo_servicio": req.tipo_servicio, "resultados": out}

# Serve frontend (static) from ../frontend relative to this file
FRONTEND_DIR = (Path(__file__).resolve().parent / "../frontend").resolve()
app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="static")
