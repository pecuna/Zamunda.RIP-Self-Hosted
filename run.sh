#!/bin/bash
cd "$(dirname "$0")"
export ZAMUNDA_HOST=${ZAMUNDA_HOST:-127.0.0.1}
export ZAMUNDA_PORT=${ZAMUNDA_PORT:-8000}
python3 run.py
