import uvicorn
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'app'))

if __name__ == "__main__":
    port = int(os.environ.get("ZAMUNDA_PORT", 8000))
    host = os.environ.get("ZAMUNDA_HOST", "127.0.0.1")
    uvicorn.run("main:app", host=host, port=port, reload=False)
