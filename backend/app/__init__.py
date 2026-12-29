from flask import Flask

from .config import Config
from .api.errors import register_error_handlers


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
    app.register_blueprint(algorithms_bp)
    app.register_blueprint(flows_bp)

    register_error_handlers(app)

    return app
