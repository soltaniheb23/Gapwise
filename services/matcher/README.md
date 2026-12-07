# gapwise-matcher

The Python FastAPI matcher service of Gapwise: it suggests the top controls for a finding with a similarity score ([ADR-004](../../docs/decisions/ADR-004-matcher-service.md)).

**Status: placeholder.** This folder sets up the Python project, ruff, pytest and the settings validation. The FastAPI app, the `/match` contract and its tests come in **GRC-9 "Matcher service skeleton (FastAPI)"**. It is not part of the pnpm workspace.

## Set up and check

Requires Python 3.12 or newer and pip 25.1 or newer (for `--group`).

```bash
cd services/matcher
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
python -m pip install --upgrade pip
python -m pip install -e . --group dev  # the project (pydantic-settings), ruff and pytest
ruff check .
ruff format --check .
pytest
```

## Settings

Copy [`.env.example`](.env.example) to `.env`; every variable has a comment. [`src/matcher/settings.py`](src/matcher/settings.py) validates them with pydantic-settings: `load_settings()` returns the settings, or raises one `SettingsError` that names every missing or invalid variable (never its value). GRC-9 calls it at startup, so the matcher refuses to start with bad settings.
