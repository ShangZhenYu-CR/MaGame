# MaNanTree ATELIER IV · 马楠星穹树

参考 `MochiTree ATELIER IV` 暗夜香槟金视觉与交互风格打造的 3D 互动展示网站，将原版黄色奶龙全面替换为你的 5 款马楠 3D 模型（支持全员混搭与单款聚焦切换），开箱即用部署到 **GitHub Pages**。

## 文件结构

```text
├── index.html          # 主页面（纯静态，无需打包构建）
├── .nojekyll           # 禁用 GitHub Pages Jekyll 解析，确保资源直出
└── models/
    ├── moren_manan.glb     # 默认马楠
    ├── duanqun_manan.glb   # 桌宠马楠-短裙版
    ├── qipao_manan.glb     # 桌宠马楠-旗袍版
    ├── wujing_manan.glb    # 武警马楠-低姿版
    └── pony_manan.glb      # 小马宝莉马楠
```

> 说明：已将原模型中 8K 超大贴图无损重采样至 1024px 网页高清规格（总体积由 37MB 优化至约 3.1MB），在保持清晰度的同时大幅提升 GitHub Pages 加载速度并避免手机浏览器显存溢出。

## 部署到 GitHub Pages 步骤

1. 在 GitHub 上新建一个公开仓库（例如 `manan-tree`）。
2. 将压缩包解压后的全部文件（`index.html`、`.nojekyll` 和 `models/` 文件夹）上传到仓库根目录并提交（Commit）。
3. 进入仓库的 **Settings → Pages**。
4. 在 **Build and deployment → Source** 选择 **Deploy from a branch**，分支选择 `main`、目录选择 `/ (root)`，点击 **Save**。
5. 等待 1~2 分钟，访问 `https://<你的GitHub用户名>.github.io/manan-tree/` 即可打开展示。
