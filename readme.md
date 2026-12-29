# PureCCLService

本项目基于 PureCCL 项目，实现了一套简洁的前后端。可从图形化界面运行。

- `./start.sh`：启动后端 + 复杂前端（`frontend/`，React + Vite 开发服务器，默认 `http://127.0.0.1:5173`）
- `./frontend-minimal/start.sh`：启动后端 + 极简前端（`frontend-minimal/`）

## 环境

- Python 后端使用 conda 环境 `pure_ccl_service`（`environment.yml`，Python 3.13 + Flask），
  `start.sh` 会自动定位该环境，无需手动激活；也可用 `PYTHON` 环境变量覆盖。
  重建环境：`conda env create -f environment.yml`（或 `conda activate pure_ccl_service`）。
- 前端使用 `frontend/` 下的 Node 工具链（Node ^20.19 或 >=22.12，可 `conda install -c conda-forge nodejs=22`）。

接口与流程说明见 `接口文档.md`。
