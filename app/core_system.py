# Core logic extracted from user's original module.
# Strictly preserves algorithmic logic: OSM Overpass fetch, graph build, snap-to-edge,
# Floyd–Warshall APSP, service integration, route reconstruction.

import math, time, requests
from typing import Dict, List, Tuple, Optional, Set
from dataclasses import dataclass


from dataclasses import dataclass
from typing import Tuple

@dataclass
class ServicioEmergencia:
    nombre: str
    tipo: str
    coordenadas: Tuple[float,float]
    telefono: str
    especialidad: str = ""
    zona: str = ""
