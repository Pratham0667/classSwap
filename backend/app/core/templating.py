from pathlib import Path

from jinja2 import Environment, FileSystemLoader
from starlette.templating import Jinja2Templates


# Updated to load templates from frontend/templates/
TEMPLATE_DIRECTORY = Path(__file__).resolve().parents[3] / "frontend" / "templates"
templates = Jinja2Templates(
    env=Environment(
        loader=FileSystemLoader(str(TEMPLATE_DIRECTORY)),
        autoescape=True,
    )
)