from flask import Flask

from .config import Config
from .api.errors import register_error_handlers


def create_app(config_object=Config):
    app = Flask(__name__)
    app.config.from_object(config_object)

    from .api.algorithms import bp as algorithms_bp
    from .api.flows import bp as flows_bp
    app.register_blueprint(algorithms_bp)
    app.register_blueprint(flows_bp)

    register_error_handlers(app)

    # 后续可在这里调用存储/数据库初始化：
    # init_storage(app)
    # init_db(app)

    return app