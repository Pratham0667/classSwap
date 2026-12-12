from fastapi.testclient import TestClient

from backend.app.core.csrf import CSRF_COOKIE_NAME


def configure_csrf_client(client: TestClient) -> None:
    """Bootstrap the double-submit CSRF token used by unsafe API requests."""
    response = client.get("/auth/csrf")
    assert response.status_code == 200, f"CSRF bootstrap failed: {response.text}"
    token = client.cookies.get(CSRF_COOKIE_NAME)
    assert token, f"CSRF cookie not found. Response: {response.text}"
    assert response.json()["csrf_token"] == token
    client.headers["X-CSRF-Token"] = token
    client.headers["Origin"] = str(client.base_url).rstrip("/")
