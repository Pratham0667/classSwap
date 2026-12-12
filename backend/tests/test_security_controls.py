
import re

from cryptography.fernet import Fernet
from fastapi import FastAPI
from fastapi.testclient import TestClient
import pytest

from backend.app.config import Settings, settings
from backend.app.main import api_docs_urls, app


def _production_settings(**overrides: str | bool) -> Settings:
    config: dict[str, object] = {
        "_env_file": None,
        "environment": "production",
        "debug": False,
        "jwt_secret_key": "sufficiently-long-random-production-key-value",
        "cookie_secure": True,
        "app_base_url": "https://classswap.example",
        "smtp_host": "smtp.example",
        "totp_encryption_key": Fernet.generate_key().decode("ascii"),
        "allowed_hosts": "classswap.example",
        "database_url": (
            "postgresql+psycopg://app:password@database:5432/classswap?sslmode=require"
        ),
    }

    aliases = {
        "ENV": "environment",
        "DEBUG": "debug",
        "JWT_SECRET_KEY": "jwt_secret_key",
        "COOKIE_SECURE": "cookie_secure",
        "APP_BASE_URL": "app_base_url",
        "SMTP_HOST": "smtp_host",
        "TOTP_ENCRYPTION_KEY": "totp_encryption_key",
        "ALLOWED_HOSTS": "allowed_hosts",
        "DATABASE_URL": "database_url",
        "LOG_LEVEL": "log_level",
        "CORS_ALLOWED_ORIGINS": "cors_allowed_origins",
        "AUTH_COOKIE_NAME": "auth_cookie_name",
    }

    for key, value in overrides.items():
        config[aliases.get(key, key.lower())] = value

    return Settings(**config)

def test_api_security_headers_and_csp_are_present() -> None:
    with TestClient(app, base_url="https://testserver") as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}

    csp = response.headers["content-security-policy"]
    assert "default-src 'self'" in csp
    assert "script-src 'self'" in csp
    assert "style-src 'self'" in csp
    assert "'unsafe-inline'" not in csp
    assert "'unsafe-eval'" not in csp
    assert "object-src 'none'" in csp
    assert "base-uri 'self'" in csp
    assert "frame-ancestors 'none'" in csp

    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert response.headers["permissions-policy"] == (
        "camera=(), microphone=(), geolocation=()"
    )
    assert response.headers["cross-origin-opener-policy"] == "same-origin"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers.get("x-request-id")
    assert "server" not in response.headers


def test_csp_nonce_is_unique_per_response() -> None:
    with TestClient(app, base_url="https://testserver") as client:
        first = client.get("/health")
        second = client.get("/health")

    first_csp = first.headers["content-security-policy"]
    second_csp = second.headers["content-security-policy"]

    first_nonce = re.search(r"'nonce-([^']+)'", first_csp)
    second_nonce = re.search(r"'nonce-([^']+)'", second_csp)

    assert first_nonce is not None
    assert second_nonce is not None
    assert first_nonce.group(1) != second_nonce.group(1)


def test_authenticated_responses_are_not_cached() -> None:
    with TestClient(app, base_url="https://testserver") as client:
        response = client.get(
            "/health",
            headers={"Cookie": "__Host-classswap_session=invalid"},
        )

    assert response.headers["cache-control"] == "no-store"


def test_production_responses_include_hsts(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "environment", "production")

    with TestClient(app, base_url="https://testserver") as client:
        response = client.get("/health")

    assert response.headers["strict-transport-security"] == (
        "max-age=31536000; includeSubDomains"
    )


def test_unknown_cors_origin_is_rejected() -> None:
    with TestClient(app, base_url="https://testserver") as client:
        response = client.options(
            "/health",
            headers={
                "Origin": "https://attacker.example",
                "Access-Control-Request-Method": "GET",
            },
        )

    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers


def test_untrusted_host_is_rejected() -> None:
    with TestClient(app, base_url="https://testserver") as client:
        response = client.get("/health", headers={"Host": "attacker.example"})

    assert response.status_code == 400


def test_production_settings_require_hardened_transport_and_database() -> None:
    with pytest.raises(ValueError, match="PostgreSQL"):
        _production_settings(DATABASE_URL="sqlite:///unsafe.db")

    with pytest.raises(ValueError, match="DEBUG=false"):
        _production_settings(DEBUG=True)

    with pytest.raises(ValueError, match="LOG_LEVEL"):
        _production_settings(LOG_LEVEL="DEBUG")

    with pytest.raises(ValueError, match="wildcard"):
        Settings(
            _env_file=None,
            ENV="development",
            CORS_ALLOWED_ORIGINS="*",
        )


def test_production_disables_api_documentation() -> None:
    production_app = FastAPI(**api_docs_urls("production"))

    with TestClient(production_app) as client:
        assert client.get("/docs").status_code == 404
        assert client.get("/redoc").status_code == 404
        assert client.get("/openapi.json").status_code == 404


def test_production_database_requires_ssl_and_non_local_host() -> None:
    with pytest.raises(ValueError, match="sslmode=require"):
        _production_settings(
            DATABASE_URL="postgresql+psycopg://app:password@database/classswap"
        )

    with pytest.raises(ValueError, match="ALLOWED_HOSTS"):
        _production_settings(ALLOWED_HOSTS="localhost,127.0.0.1")
