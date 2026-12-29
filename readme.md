# PureCCLService

![C++](https://img.shields.io/badge/C%2B%2B-17%2B-orange)
![Docker](https://img.shields.io/badge/Docker-24.04-red)
![License](https://img.shields.io/badge/License-Apache%202.0-blue)
![React](https://img.shields.io/badge/React-19-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)
![Vite](https://img.shields.io/badge/Vite-7-646cff)

本项目基于 [PureCCL](https://github.com/LiX1nyue/PureCCL) 与 [CCLFlowsChecker](https://github.com/LiX1nyue/CCLFlowsChecker)，
提供一套简洁的前后端：在图形化界面中上传/管理单文件 C++ 算法与 `input.json`，运行算法生成 flowCSV 流矩阵，
调用 checker 校验并下载结果。

- `./start.sh`：启动后端 + 完整前端（`frontend/`，React + Vite 开发服务器，默认 `http://127.0.0.1:5173`）
- `./frontend-minimal/start.sh`：启动后端 + 极简前端（`frontend-minimal/`）

## 快速开始

### 前置条件

| 依赖 | 说明 |
|---|---|
| Git | 需要初始化子模块 `third_party/pureccl`、`third_party/cclflowschecker` |
| Conda | 用于 Python 后端环境 `pure_ccl_service`（`environment.yml`，Python 3.13 + Flask） |
| Node.js | `^20.19` 或 `>=22.12`（Vite 7 要求）；可用 `conda install -c conda-forge nodejs=22` 安装 |
| g++ | 用于按需编译 `algo_manager` 与 `cclflows-check` |
| Docker | 上传/运行算法时需要，且需本地已有 PureCCL 镜像（见下方“构建 PureCCL 镜像”） |

### 1. 克隆仓库（含子模块）

```bash
git clone --recursive <仓库地址> PureCCLService
cd PureCCLService
```

已经普通克隆的，补执行一次：

```bash
git submodule update --init --recursive
```

### 2. 准备环境

```bash
# Python 后端环境（环境名：pure_ccl_service）
conda env create -f environment.yml

# 若机器上还没有 Node.js / npm
conda install -c conda-forge nodejs=22
```

`start.sh` 会自动定位 conda 环境 `pure_ccl_service`（无需手动 `conda activate`），
也可用 `PYTHON` 环境变量指定解释器。

### 3. 构建 PureCCL 镜像（首次使用前）

上传/运行算法依赖 Docker 沙箱镜像 `pureccl-compile:ubuntu24.04` 与 `pureccl-run:ubuntu24.04`：

```bash
cd third_party/pureccl && ./docker/build.sh && cd ../..
```

仅启动界面、浏览已有数据时不需要 Docker。

### 4. 启动

```bash
./start.sh
```

脚本会自动完成：

1. 定位 conda 环境 `pure_ccl_service` 中的 Python（缺少 Flask 时自动安装依赖）；
2. 按需编译 `third_party/pureccl/.pureccl/bin/algo_manager` 与 `third_party/cclflowschecker/build/cclflows-check`；
3. `frontend/node_modules` 不存在时自动执行 `npm ci`；
4. 启动后端（`http://127.0.0.1:5000`）与前端开发服务器（`http://127.0.0.1:5173`）。

打开终端打印的地址即可使用：

```text
前端: http://127.0.0.1:5173/?api=http://127.0.0.1:5000
后端 API: http://127.0.0.1:5000
```

按 `Ctrl+C` 同时停止前后端。

### 可选：端口与极简前端

```bash
# 换端口启动（避免多实例冲突）
BACKEND_PORT=5001 FRONTEND_PORT=5174 ./start.sh

# 使用极简前端
./frontend-minimal/start.sh

# 只开发前端（需先单独启动后端）
cd frontend && npm install && npm run dev
```

## 环境

- Python 后端使用 conda 环境 `pure_ccl_service`（`environment.yml`，Python 3.13 + Flask），
  `start.sh` 会自动定位该环境，无需手动激活；也可用 `PYTHON` 环境变量覆盖。
  重建环境：`conda env create -f environment.yml`（或 `conda activate pure_ccl_service`）。
- 前端使用 `frontend/` 下的 Node 工具链（Node ^20.19 或 >=22.12，可 `conda install -c conda-forge nodejs=22`）。
- 运行期数据位于 `backend/data/`（`app.db`、`algorithms/`、`inputs/`、`flows/`、`tmp/`），
  已被 `.gitignore` 忽略，不同克隆目录之间的数据互不共享。

## 页面与流程

- **主线流程** `/workflow/:step`：右侧 5 步流程条（上传算法 → 上传 input.json → 生成 flowCSV → 检验 flowCSV → 下载 flowCSV），
  列表仅展示本次流程上传/生成的资源，支持“重置流程”。
- **生成流矩阵** `/generate`：选择已有算法与 `input.json` 运行，并查看/检查/下载流文件。
- **检验算法流** `/check`：选择任意已生成的算法流（flowCSV）调用 checker 检验并查看结果。
- **算法库 / input.json / flowCSV**：全局资源管理页面。

接口与流程说明见 `接口文档.md`，设计文档见 `软件设计文档.md`，前端细节见 `frontend/README.md`。
