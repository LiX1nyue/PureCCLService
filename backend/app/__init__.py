from pathlib import Path

from flask import Flask, send_from_directory

from .config import Config
from .api.errors import register_error_handlers

_FRONTEND_DIR = Path(__file__).resolve().parents[2] / "frontend-minimal"


def create_app(config_object=Config):
    app = Flask(__name__)
    app.config.from_object(config_object)

    from .repositories.db import init_db
    from .utils.storage import ensure_runtime_dirs

    ensure_runtime_dirs(app)
    with app.app_context():
        init_db()

    from .api.algorithms import bp as algorithms_bp
    from .api.flows import bp as flows_bp
    from .api.inputs import bp as inputs_bp
    app.register_blueprint(algorithms_bp)
    app.register_blueprint(inputs_bp)
    app.register_blueprint(flows_bp)

    register_error_handlers(app)

    @app.after_request
    def add_cors_headers(response):
        response.headers.setdefault("Access-Control-Allow-Origin", "*")
        response.headers.setdefault("Access-Control-Allow-Headers", "Content-Type")
        response.headers.setdefault("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        return response

    @app.get("/")
    def index():
        return send_from_directory(_FRONTEND_DIR, "index.html")

    return app
