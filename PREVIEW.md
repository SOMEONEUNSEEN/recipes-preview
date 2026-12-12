# Recipes 在线预览

这里是 [SOMEONEUNSEEN/recipes-preview](https://github.com/SOMEONEUNSEEN/recipes-preview)，保留了 [上游 main](https://github.com/vllm-project/recipes/tree/main) 的提交历史。向上游提交 PR 时继续使用 [SOMEONEUNSEEN/recipes](https://github.com/SOMEONEUNSEEN/recipes)。两个仓库的部署互相独立。

## 首次连接 Vercel

1. 登录 [Vercel 新建项目页](https://vercel.com/new)，从 **Import Git Repository** 选择 `SOMEONEUNSEEN/recipes-preview`。如果列表里没有该仓库，在 Vercel 的 GitHub App 设置中授予它访问该仓库的权限。
2. 确认框架为 **Next.js**，项目根目录为 `./`，Production Branch 为 `main`。保留默认的 Output Directory 和系统环境变量。点击 **Deploy**，等状态变为 **Ready**。
3. 打开 **Visit**，检查首页、`/browse` 和 `/models.json`。生产域名以项目实际分配的地址为准。预览地址可在 **Deployments** 按分支和提交查找。

[vercel.json](vercel.json) 使用 `pnpm install --frozen-lockfile` 和 `pnpm run build`。[package.json](package.json) 指定 Node.js 22.x 和 pnpm 10.24.0。保留 Next.js 服务端渲染，支持按参数返回 Markdown 和 JSON。站点通过 `X-Robots-Tag: noindex` 请求搜索引擎跳过索引。

默认无需配置个人令牌、Vercel 密钥或上游发布凭据。生产站优先使用 `VERCEL_PROJECT_PRODUCTION_URL`，预览站使用 `VERCEL_URL`。如需覆盖生产域名，仅在 Production 设置 `NEXT_PUBLIC_SITE_URL`，填入带 `https://` 且无尾斜杠的地址，然后重新部署。参见 [Vercel 系统环境变量](https://vercel.com/docs/environment-variables/system-environment-variables)。

## 选择预览方式

| 想看什么 | 操作 | 去哪里看 |
| --- | --- | --- |
| 本仓默认版本 | 推送到 `main` | Vercel 的 Production 域名 |
| 渲染器或页面改动 | 从本仓 `main` 创建分支，提交改动后推送到本仓 | Deployments 中对应分支的 Preview |
| 上游某个 Ascend PR | 手动运行下方的 Action | `preview/vllm-ascend-pr-<编号>` 对应的 Preview |

分支地址随同一分支的部署更新。要固定评审版本，可分享特定部署的地址。如果访问者需要登录，可用 [Vercel Share](https://vercel.com/docs/deployments/sharing-deployments) 分享该次预览。分支推送、外部 fork 的授权规则见 [Vercel Git 集成](https://vercel.com/docs/git)。

### 手动预览 Ascend PR

打开 [Preview Ascend PR](https://github.com/SOMEONEUNSEEN/recipes-preview/actions/workflows/preview-prs.yml)，点击 **Run workflow**，选择 `main`，输入一个处于 Open 状态的 [vllm-ascend 配方 PR](https://github.com/vllm-project/vllm-ascend/pulls?q=is%3Apr+is%3Aopen+label%3Arecipe) 编号。也可以使用 GitHub CLI，示例中的 `25649` 可替换为其他编号。

```bash
gh workflow run preview-prs.yml --repo SOMEONEUNSEEN/recipes-preview --ref main -f pr=25649
```

工作流从本仓 `main` 生成专用分支，将 `sources.lock.json` 的 `latest.vllm-ascend` 固定到该 PR 的 head，其他来源保留原有版本。它只读取上游 PR 的元数据，构建时只使用其 `recipes/` 内容。不会向上游 PR 写评论。

- **更新** · PR 或本仓渲染器更新后，再次运行相同编号。工作流会重建同名分支，请把手写改动保存在其他分支。已关闭的 PR 会被拒绝。
- **核验** · Action 摘要给出 Ascend SHA、渲染器提交和预览提交。在 Vercel 找到该预览提交，等到 **Ready**。打开部署地址下的 `/preview.json`，检查 `repo`、`pr`、`sha` 与目标 PR 一致。页面顶部也会显示 PR 和短 SHA。
- **示例** · 对 [#25649](https://github.com/vllm-project/vllm-ascend/pull/25649)，打开 `/deepseek-ai/DeepSeek-V4.1-Flash?hardware=ascend_910b`，可用 `/deepseek-ai/DeepSeek-V4.1-Flash.json?hardware=ascend_910b` 核对所选硬件。
- **排查** · Action 成功只说明分支已推送。首次关联 Vercel 前生成的分支可重新运行一次。若仍无部署，检查项目连接的仓库、GitHub App 权限、提交状态和 Vercel 构建日志。

## 更新上游

此仓关闭了上游的定时扫描和自动写入。更新页面或渲染器时，在这个预览仓的干净工作目录里运行以下命令。首次克隆后若没有名为 `upstream` 的远端，先执行 `git remote add upstream https://github.com/vllm-project/recipes.git`。

```bash
git switch main
git pull --ff-only origin main
git fetch upstream main
git merge --no-ff --no-commit upstream/main
git diff --cached --stat
```

检查本仓工作流仍为手动触发，保留 Vercel 配置并解决冲突。若有合并内容，执行 `git commit -s -m "chore: sync upstream recipes"` 和 `git push origin main`。如果只需刷新远端配方，可在 `main` 上手动运行 [Bump recipe sources](https://github.com/SOMEONEUNSEEN/recipes-preview/actions/workflows/bump-sources.yml)。它会在内容发生变化且校验通过时更新主分支的锁文件。
