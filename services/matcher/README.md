# gapwise-matcher

The Python FastAPI matcher service of Gapwise: it suggests the top controls for a finding with a similarity score ([ADR-004](../../docs/decisions/ADR-004-matcher-service.md)).

**Status: placeholder.** This folder only sets up the Python project, ruff and pytest. The FastAPI app, the `/match` contract and the tests come in **GRC-9 "Matcher service skeleton (FastAPI)"**. It is not part of the pnpm workspace.

## Set up and check

Requires Python 3.12 or newer and pip 25.1 or newer (for `--group`).

```bash
cd services/matcher
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
python -m pip install --upgrade pip
python -m pip install --group dev  # installs ruff and pytest
ruff check .
ruff format --check .
```
