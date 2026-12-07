"""Tests for matcher.settings: fail-fast validation of the matcher's environment."""

from __future__ import annotations

import traceback
from pathlib import Path

import pytest

from matcher.settings import MIN_SECRET_LENGTH, SettingsError, load_settings

# Test value only: long enough to pass, and easy to spot in a message.
VALID_SECRET = "test-matcher-secret-0123456789abcdef"
VARIABLES = ("MATCHER_SHARED_SECRET", "MATCHER_PORT", "MATCHER_LOG_LEVEL")


@pytest.fixture(autouse=True)
def clean_env(monkeypatch: pytest.MonkeyPatch) -> None:
    """Start every test without any MATCHER_ variable from the real environment."""
    for name in VARIABLES:
        monkeypatch.delenv(name, raising=False)


def set_env(monkeypatch: pytest.MonkeyPatch, **values: str) -> None:
    for name, value in values.items():
        monkeypatch.setenv(name, value)


def load_error() -> SettingsError:
    with pytest.raises(SettingsError) as info:
        load_settings(env_file=None)
    return info.value


def test_valid_input(monkeypatch: pytest.MonkeyPatch) -> None:
    set_env(
        monkeypatch,
        MATCHER_SHARED_SECRET=VALID_SECRET,
        MATCHER_PORT="8100",
        MATCHER_LOG_LEVEL="warning",
    )
    settings = load_settings(env_file=None)
    assert settings.shared_secret.get_secret_value() == VALID_SECRET
    assert settings.port == 8100
    assert settings.log_level == "warning"


def test_defaults(monkeypatch: pytest.MonkeyPatch) -> None:
    set_env(monkeypatch, MATCHER_SHARED_SECRET=VALID_SECRET)
    settings = load_settings(env_file=None)
    assert settings.port == 8000
    assert settings.log_level == "info"


def test_log_level_is_case_insensitive(monkeypatch: pytest.MonkeyPatch) -> None:
    set_env(monkeypatch, MATCHER_SHARED_SECRET=VALID_SECRET, MATCHER_LOG_LEVEL="DEBUG")
    assert load_settings(env_file=None).log_level == "debug"


def test_reads_the_env_file(tmp_path: Path) -> None:
    env_file = tmp_path / ".env"
    env_file.write_text(f"MATCHER_SHARED_SECRET={VALID_SECRET}\nMATCHER_PORT=8200\n")
    settings = load_settings(env_file=env_file)
    assert settings.port == 8200


def test_missing_shared_secret() -> None:
    error = load_error()
    assert error.problems == [("MATCHER_SHARED_SECRET", "is missing (required)")]
    assert "MATCHER_SHARED_SECRET: is missing (required)" in str(error)


def test_empty_shared_secret_counts_as_missing(monkeypatch: pytest.MonkeyPatch) -> None:
    set_env(monkeypatch, MATCHER_SHARED_SECRET="")
    assert load_error().problems == [("MATCHER_SHARED_SECRET", "is missing (required)")]


def test_too_short_shared_secret(monkeypatch: pytest.MonkeyPatch) -> None:
    set_env(monkeypatch, MATCHER_SHARED_SECRET="x" * (MIN_SECRET_LENGTH - 1))
    assert load_error().problems == [
        ("MATCHER_SHARED_SECRET", f"must be at least {MIN_SECRET_LENGTH} characters long")
    ]


def test_secret_of_exactly_the_minimum_length(monkeypatch: pytest.MonkeyPatch) -> None:
    set_env(monkeypatch, MATCHER_SHARED_SECRET="x" * MIN_SECRET_LENGTH)
    load_settings(env_file=None)


@pytest.mark.parametrize("value", ["abc", "0", "70000", "80.5"])
def test_invalid_port(monkeypatch: pytest.MonkeyPatch, value: str) -> None:
    set_env(monkeypatch, MATCHER_SHARED_SECRET=VALID_SECRET, MATCHER_PORT=value)
    assert load_error().problems == [("MATCHER_PORT", "must be a whole number from 1 to 65535")]


def test_invalid_log_level(monkeypatch: pytest.MonkeyPatch) -> None:
    set_env(monkeypatch, MATCHER_SHARED_SECRET=VALID_SECRET, MATCHER_LOG_LEVEL="verbose")
    error = load_error()
    assert [name for name, _ in error.problems] == ["MATCHER_LOG_LEVEL"]


def test_lists_every_invalid_variable_in_one_error(monkeypatch: pytest.MonkeyPatch) -> None:
    set_env(monkeypatch, MATCHER_PORT="abc", MATCHER_LOG_LEVEL="verbose")
    error = load_error()
    assert [name for name, _ in error.problems] == list(VARIABLES)
    assert str(error).startswith("Invalid matcher settings")


def test_names_the_variables_but_never_prints_values(monkeypatch: pytest.MonkeyPatch) -> None:
    short_secret = "short-secret-value-xyz"
    set_env(
        monkeypatch,
        MATCHER_SHARED_SECRET=short_secret,
        MATCHER_PORT="port-value-xyz",
        MATCHER_LOG_LEVEL="level-value-xyz",
    )
    error = load_error()
    # The whole traceback, as it would be printed at startup.
    printed = "".join(traceback.format_exception(error))
    for name in VARIABLES:
        assert name in printed
    for value in (short_secret, "port-value-xyz", "level-value-xyz"):
        assert value not in printed
        assert value not in repr(error.problems)


def test_secret_is_hidden_in_repr(monkeypatch: pytest.MonkeyPatch) -> None:
    set_env(monkeypatch, MATCHER_SHARED_SECRET=VALID_SECRET)
    assert VALID_SECRET not in repr(load_settings(env_file=None))
