# PureCCLService 前端

面向《接口文档.md》的完整前端：React 19 + TypeScript 5.9 + Vite 7 + React Router 7。
极简参考实现仍在 `../frontend-minimal/`。

## 运行

最简单的方式是在仓库根目录执行 `./start.sh`：同时启动后端（`http://127.0.0.1:5000`）和本前端开发服务器（`http://127.0.0.1:5173`），缺少 `node_modules` 时会自动安装依赖。
旧的极简前端启动脚本保留在 `frontend-minimal/start.sh`。

也可以单独启动前端：

```bash
cd frontend
npm install
npm run dev        # http://127.0.0.1:5173
```

其他脚本：

```bash
npm run typecheck  # tsc --noEmit
npm run build      # tsc --noEmit && vite build，产物在 dist/
npm run preview    # 预览构建产物（http://127.0.0.1:4173）
```

后端默认运行在 `http://127.0.0.1:5000`。后端已开启 CORS，前端直接跨域调用，不需要 Vite 代理。

### 后端地址

按以下优先级解析（见 `src/api/base.ts`）：

1. 查询参数：`http://127.0.0.1:5173/?api=http://127.0.0.1:5000`
2. 环境变量：`VITE_API_BASE`（可复制 `.env.example` 为 `.env.local` 修改）
3. 默认值：`http://127.0.0.1:5000`

## 页面

| 路由 | 说明 |
|---|---|
| `/workflow/:step` | **主线流程页**：左侧当前步骤内容，右侧固定 5 步流程条（含「重置流程」） |
| `/generate` | **生成流矩阵页**：选择已有算法与 input.json 运行生成 flowCSV，并查看、检查与下载 |
| `/check` | **检验算法流页**：选择任意已生成的算法流（flowCSV）调用 checker 检验，可查看内容 |
| `/algorithms` | 算法库：上传/覆盖版本、查看与下载源码 |
| `/inputs` | input.json：上传/覆盖、查看、下载、示例模板 |
| `/flows` | flowCSV：查看、检查、下载 |

`/` 与 `/workflow` 会重定向到步骤 1。

### 主线流程（5 步）

1. **上传算法**：`POST /api/algorithms`，失败时展示 `detail.compile_log`。
2. **上传 input.json**：`POST /api/inputs`，上传前本地预检扩展名与 JSON 对象。
3. **生成 flowCSV**：`POST /api/algorithms/{name}/versions/{version}/run`，运行中禁用重复提交并显示已用时。
4. **检验 flowCSV**：`GET /api/flows/{name}/check`，按 `data.passed` 展示通过/未通过，`check_info` 用等宽面板展示。
5. **下载 flowCSV**：`GET /api/flows/{name}/download`，直接用链接下载（无论单 op 还是多 op，均为 `.zip`）。

右侧流程条实时标识每个步骤的状态（进行中 / 已完成 / 待完成）与总进度，步骤之间可自由跳转，
选择与进度在步骤切换时保持。从资源页点“用于运行”会带参数跳到步骤 3。

主线流程中的算法 / input.json / flowCSV 列表**只展示本次流程上传或生成的资源**，不列出数据库里的全部文件；
历史资源可通过顶部“算法库 / input.json / flowCSV”页面查看。流程条上的「重置流程」与最后一步的
「重置流程，再来一次」会清空本次流程的进度、列表、检查结果与当前选择，但不会删除后端已上传的文件。

## 目录结构

```
src/
├── api/            # 接口封装：base（地址解析）、client（fetch/错误）、errors（错误展示结构）、各资源接口
├── components/     # 通用组件：布局、卡片、表单、表格、弹窗、错误面板、流程条相关
├── context/        # 三个列表接口的共享数据（算法 / input.json / flowCSV）
├── hooks/          # useAsyncAction（防重复提交）、useTextViewer、useElapsed
├── pages/          # 资源页 + workflow/（主线流程页、流程条、5 个步骤组件）
├── styles/app.css  # 全局样式（无第三方 UI 库）
└── utils/          # 命名校验、格式化、示例模板等
```

## 实现要点

- **不自动重试**：编译（最长 300s）与运行（最长 1800s）都是同步长请求，`useAsyncAction` 用 ref 拦截并发调用，只在用户点击时发一次请求。
- **错误展示**：`ApiError` 保留 HTTP 状态码与 `detail`，`ErrorPanel` 按状态码给出提示，并分别展示 `detail.errors`、`detail.compile_log`、`detail.log`。
- **下载**：统一用 `<a href>` 直接访问后端，不依赖 `Content-Disposition`（CORS 未暴露该响应头）。
- **检查结果**：检查未通过时后端仍返回 HTTP 200，前端以 `passed` 字段判断。
- **命名规则**：算法名、版本号、流文件名在前端先按 `[A-Za-z0-9._-]+`（≤128，非 `.`/`..`）校验，再交给后端。
