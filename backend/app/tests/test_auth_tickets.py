import sys
import tempfile
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from test_api import test_compass_and_unicare_direct_handlers  # noqa: E402


def run_suite():
    with tempfile.TemporaryDirectory() as tmp:
        test_compass_and_unicare_direct_handlers(Path(tmp))


if __name__ == "__main__":
    run_suite()
    print("app/tests/test_auth_tickets.py PASSED!")
