"""Compatibility entry point; the scheduled updater lives in scripts/."""
from pathlib import Path
import runpy

runpy.run_path(str(Path(__file__).resolve().parent / "scripts" / "fetch_stats.py"), run_name="__main__")
