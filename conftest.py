import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "03-Backend"))
sys.path.insert(0, str(ROOT / "04-Agent"))
