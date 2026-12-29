# PureCCL 并发上传改造建议

## 1. 结论

可以通过修改 `third_party/pureccl` 支持并发上传，**不需要在业务代码中显式添加全局互斥锁或文件锁**。

推荐采用以下无锁提交模型：

> 每次上传使用唯一 staging 目录编译 → 发布到不可变 revision 目录 → 通过 SQLite 短事务分配 `vN` 版本号并写入元数据 → 读取方只访问已提交的数据库记录。

同步由唯一目录、原子移动和 SQLite 事务/唯一约束保证，编译过程不持有数据库写锁。

## 2. 当前实现的问题

主要问题位于 `src/AlgorithmVersionManager.cpp`：

1. **版本号提前计算**
   - 编译前扫描目录计算 `max_version`，得到 `vN`。
   - 两个并发上传同一算法时可能同时算出同一个 `vN`。

2. **编译路径共享**
   - build 目录和二进制路径直接使用 `<algorithm>/<version>`。
   - 并发请求可能写同一个 build 目录、编译日志和二进制文件，互相覆盖。

3. **文件与数据库不是原子提交**
   - 编译、复制源码、写二进制、写 SQLite 分散执行。
   - 一个请求失败或写入冲突时，文件可能已经被另一个请求覆盖。

4. **清理逻辑会误删其他版本**
   - `CleanupBinaryArtifacts()` 会删除 runner、版本目录以及上级算法目录：
     - `.pureccl/bin/algorithms/<name>/<version>/runner`
     - `.pureccl/bin/algorithms/<name>/<version>/`
     - `.pureccl/bin/algorithms/<name>/`
   - 新版本编译失败时，可能把同一算法已有版本的二进制一起删掉。

5. **名称分配存在竞态**
   - 非 update 模式通过检查目录是否存在来决定追加 `(1)`、`(2)` 后缀。
   - 并发上传时可能同时选择同一个最终名称。

`src/SqliteMetadataStore.cpp` 中：

- `SaveVersion()` 已使用 `BEGIN IMMEDIATE` 和 `busy_timeout(5000)`，可以串行化元数据写入。
- 但 SQLite 事务只保护数据库，不能保护上述共享文件路径。
- 版本号来源是文件系统扫描，不在事务内。

## 3. 目标无锁方案

### 3.1 唯一 staging 编译

每次上传先生成唯一 UID，在请求独占的 staging 目录中编译：

```text
.pureccl/staging/<uid>/
├── source/
├── obj/
├── compile.log
└── runner
```

要求：

- 编译日志也放在唯一 staging 目录，不能放在共享的 `<name>/<version>` 路径。
- 编译失败只清理当前 `<uid>` 目录。
- 禁止递归删除 `.pureccl/bin/algorithms/<name>/` 等公共目录。

### 3.2 发布到不可变 revision 目录

编译成功后，将产物移动到以 UID 或 revision 标识的目录：

```text
.pureccl/algorithms/<name>/<revision>/source/<source_file>
.pureccl/bin/algorithms/<name>/<revision>/runner
```

目录以唯一 revision 标识，创建时不会与其他并发上传冲突。

数据库中的 `source_path`、`binary_path` 指向对应 revision。运行算法时仍可校验二进制位于 `.pureccl/bin/algorithms/` 下。

### 3.3 短 SQLite 事务提交版本和元数据

文件就绪后，在一个短事务中完成版本分配和元数据写入：

1. `BEGIN IMMEDIATE`；
2. 查询或创建算法记录；
3. 在事务内查询当前最大版本并计算下一个 `vN`；
4. 确认 UID 唯一并插入版本记录；
5. 提交事务。

如果遇到 `SQLITE_BUSY`、`SQLITE_LOCKED` 或唯一约束冲突：

- 回滚事务；
- 重新查询版本号；
- 重试短事务。

编译耗时操作不能放在这个事务里，数据库写锁只在提交阶段短暂持有。

### 3.4 读取只使用已提交记录

`RunAlgorithm`、版本查询和源码查询必须先通过 SQLite 查询已提交版本，再读取对应 revision 文件。

这样可以保证：

- 源码和二进制来自同一个 revision；
- 未提交的 staging 文件不会被读取；
- 上传失败不影响已存在的版本；
- 并发运行同一版本时，只要每次运行使用独立输出目录即可互不干扰。

### 3.5 修复清理逻辑

- `CleanupBinaryArtifacts()` 只允许删除本次请求的 UID/revision 目录。
- 不应删除 `<name>` 级公共目录。
- staging 残留和未提交 revision 可作为孤儿目录由启动时或定时任务清理。

## 4. 需要修改的文件

### `src/AlgorithmVersionManager.cpp`

- 去掉编译前扫描目录计算 `vN` 的逻辑。
- 为每次上传生成唯一 UID/staging 目录。
- 编译输出和日志全部使用唯一目录。
- 编译成功后移动到唯一 revision 目录。
- 文件就绪后再进入 SQLite 短事务分配版本并写入元数据。
- 数据库事务失败时清理本次 revision 目录。
- 修复 `CleanupBinaryArtifacts()` 的删除范围。
- 同名自动重命名逻辑改为由数据库事务/唯一约束保证冲突安全，或交给上层显式指定算法名处理。

### `src/SqliteMetadataStore.h` / `src/SqliteMetadataStore.cpp`

- 增加“在一个写事务内分配下一个版本号并保存版本记录”的方法，避免版本号在事务外计算。
- 确保算法创建、版本查询、版本插入在同一个 `BEGIN IMMEDIATE` 事务中完成。
- 针对 `SQLITE_BUSY`/`SQLITE_LOCKED`/唯一约束冲突提供重试或明确的冲突返回。
- `RecordRun()` 继续保持独立短事务，运行记录写入不需要与上传共用长锁。

### `src/AlgorithmVersionManager.cpp` 的路径校验

- 适配新的 revision 目录布局。
- 保持二进制路径必须位于 `.pureccl/bin/algorithms/` 下的安全校验。
- 避免把用户输入直接拼入路径。

### `src/main.cpp`

- CLI 参数可以保持兼容；如需要，增加输出字段展示实际 UID/版本和 revision 路径。
- `upload` 失败时仍需将编译日志输出到 stderr 并返回非 0。

### `src/DockerSandbox.cpp`

- 原则上不需要修改，只需要保证传入的 build 目录、日志路径和二进制输出路径都是当前请求的唯一路径。

## 5. 不需要显式加锁的原因

| 并发问题 | 解决机制 |
|---|---|
| 多请求编译互相覆盖 | 每个请求独立 staging 目录 |
| 发布路径冲突 | 唯一 UID/revision 目录 |
| 版本号冲突 | SQLite 写事务内计算版本号 + UNIQUE 约束 |
| 元数据并发写入 | SQLite `BEGIN IMMEDIATE` + `busy_timeout` + 重试 |
| 读到半成品 | 先完成文件发布，再提交数据库记录 |
| 失败误删旧版本 | 清理范围限制在本次 UID/revision |
| 并发运行输出冲突 | 上层每次运行使用唯一输出目录 |

这里的“无锁”是指**不添加应用层全局互斥锁或文件锁**；SQLite 内部仍会对其写事务进行串行化，这是数据库自身的事务机制。

## 6. 适用范围

- 适用于同一台机器上的多线程或多进程 HTTP 服务，使用同一本地 workspace 和 SQLite。
- 如果未来部署到多台机器共享存储，需要额外的分布式存储一致性或集中式元数据服务，不在本方案范围内。

## 7. 建议的验收用例

1. 同一算法名并发上传多个源码，所有版本均成功且版本号不重复。
2. 同一算法名并发上传，其中部分编译失败，失败请求不影响已成功版本和旧版本二进制。
3. 并发上传期间执行查询、源码读取和运行，不出现读到损坏或半成品文件。
4. 同一版本并发运行，各自使用独立输出目录，结果互不覆盖。
5. 强制触发 SQLite 写冲突，验证事务重试和唯一约束处理。
6. 编译失败后检查 `.pureccl/algorithms/` 和 `.pureccl/bin/algorithms/`，确认旧版本完整保留。

## 8. 备选方案

如果暂时不修改 `third_party/pureccl`，也可以由 Flask 后端为每次上传分配独立 workspace：

```text
backend/data/algorithms/<name>/<version>/<revision>/
```

调用 `algo_manager` 时通过 `-w <revision目录>` 隔离每个 revision。这样同样无需修改第三方代码和显式加锁，但每个 revision 内部都会带一套独立的 `.pureccl/` 目录。
