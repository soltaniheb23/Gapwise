"""Settings of the matcher service, validated with pydantic-settings at startup (fail fast).

GRC-9 calls ``load_settings()`` once, before the FastAPI app starts. If a variable is
missing or invalid, ``load_settings`` raises one ``SettingsError`` that names every bad
variable, and the service does not start. Messages never contain values, because some
are secrets.

Every variable is documented in services/matcher/.env.example.
"""

from __future__ import annotations

from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, ValidationError, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_PREFIX = "MATCHER_"
MIN_SECRET_LENGTH = 32
LOG_LEVELS = ("debug", "info", "warning", "error", "critical")

LogLevel = Literal["debug", "info", "warning", "error", "critical"]

# What is wrong with an invalid (not missing) variable, per field. Written here so the
# message never depends on, or repeats, the value that was given.
_PROBLEMS = {
    "shared_secret": f"must be at least {MIN_SECRET_LENGTH} characters long",
    "port": "must be a whole number from 1 to 65535",
    "log_level": "must be one of " + ", ".join(LOG_LEVELS),
}


class Settings(BaseSettings):
    """The matcher's configuration. Each field is read from ``MATCHER_<FIELD NAME>``."""

    model_config = SettingsConfigDict(
        env_prefix=ENV_PREFIX,
        # An empty value (MATCHER_SHARED_SECRET=) counts as missing.
        env_ignore_empty=True,
        # Other variables in the environment or the .env file are ignored.
        extra="ignore",
    )

    # MATCHER_SHARED_SECRET: required. SecretStr hides the value in repr() and logs.
    shared_secret: SecretStr = Field(min_length=MIN_SECRET_LENGTH)
    # MATCHER_PORT: optional, default 8000.
    port: int = Field(default=8000, ge=1, le=65535)
    # MATCHER_LOG_LEVEL: optional, default info. Case does not matter.
    log_level: LogLevel = "info"

    @field_validator("log_level", mode="before")
    @classmethod
    def _lowercase_log_level(cls, value: object) -> object:
        return value.strip().lower() if isinstance(value, str) else value


class SettingsError(ValueError):
    """Raised by ``load_settings`` when one or more variables are missing or invalid."""

    def __init__(self, problems: list[tuple[str, str]]) -> None:
        self.problems = problems
        lines = [
            "Invalid matcher settings. Fix these variables (see services/matcher/.env.example):",
            *(f"  - {variable}: {problem}" for variable, problem in problems),
        ]
        super().__init__("\n".join(lines))


def env_name(field: str) -> str:
    """Environment variable name of a settings field, for example ``MATCHER_PORT``."""
    return f"{ENV_PREFIX}{field.upper()}"


def load_settings(env_file: str | Path | None = ".env") -> Settings:
    """Read and validate the settings from the environment and ``env_file``.

    Environment variables win over the file. Pass ``env_file=None`` to read only the
    environment (as in tests and in the container).

    Raises:
        SettingsError: listing every missing or invalid variable by name, without values.
    """
    try:
        return Settings(_env_file=env_file)  # type: ignore[call-arg]
    except ValidationError as exc:
        problems: dict[str, str] = {}
        for error in exc.errors(include_input=False, include_url=False, include_context=False):
            field = str(error["loc"][0]) if error["loc"] else "(unknown)"
            name = env_name(field)
            if name in problems:
                continue
            if error["type"] == "missing":
                problems[name] = "is missing (required)"
            else:
                problems[name] = _PROBLEMS.get(field, "is invalid")
        order = [env_name(field) for field in Settings.model_fields]
        ordered = sorted(
            problems.items(),
            key=lambda item: order.index(item[0]) if item[0] in order else len(order),
        )
        # "from None": pydantic's own message contains the input values (secrets),
        # so it must not be chained into the traceback.
        raise SettingsError(ordered) from None
