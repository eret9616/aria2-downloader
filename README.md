# Aria2 Downloader

一个极简的 Chrome 扩展：检测到浏览器触发下载时，**保留 Chrome 原本的下载行为不变**，同时弹一个小窗显示对应的 `aria2c` 命令，自动复制到剪贴板，方便直接在终端粘贴执行。

适合：

- 想用 aria2 多线程下载替代 Chrome 单线程下载器
- 需要带上登录态 Cookie / Referer / UA 的资源（网盘、私有镜像、需鉴权的下载链接）

## 功能

- 监听 `chrome.downloads.onCreated`，**不取消** Chrome 原本的下载（保留浏览器原有行为，需要时用弹窗里的「停掉 Chrome 下载」按钮手动中止）
- 自动拼接 `aria2c` 命令，带上：
  - 当前域名下的 Cookie（拼成 `Cookie:` header）
  - Referer
  - 当前浏览器的 User-Agent
  - 推荐的多线程参数 `-x 16 -s 16 -k 1M --continue=true`
  - 文件名 `-o`
- 自动复制到剪贴板，同时显示在独立小窗内可手动编辑
- 保留最近 30 条历史（存在 `chrome.storage.session`，关闭浏览器即清空）
- 弹窗右上角提供「开启/关闭拦截」开关：关闭后扩展完全不介入下载，浏览器按原生行为处理

## 安装

1. 克隆或下载本仓库到本地任意目录
2. Chrome 打开 `chrome://extensions/`
3. 右上角开启 **开发者模式**
4. 点 **加载已解压的扩展程序**，选中本仓库目录
5. 触发任意下载，即会弹窗显示命令

> 由于使用了 `cookies` + `<all_urls>` 权限，扩展不会上架 Chrome Web Store，仅以开发者模式自加载使用。

## 生成的命令示例

```bash
aria2c -x 16 -s 16 -k 1M --continue=true -o 'ubuntu-24.04.iso' \
  --referer='https://releases.ubuntu.com/24.04/' \
  --user-agent='Mozilla/5.0 (X11; Linux x86_64) ...' \
  --header='Cookie: session=abc; token=xyz' \
  'https://releases.ubuntu.com/24.04/ubuntu-24.04-desktop-amd64.iso'
```

## 安装 aria2

```bash
# Debian / Ubuntu
sudo apt install aria2

# macOS
brew install aria2

# Arch
sudo pacman -S aria2
```

## 文件结构

```
aria2-downloader/
├── manifest.json   # MV3 配置
├── background.js   # service worker：监听下载 + 拼命令
├── popup.html      # 弹窗 UI
└── popup.js        # 自动复制 + 历史 + 手动停止 Chrome 下载按钮
```

## 资源占用

- 基于 Manifest V3 service worker，**事件驱动**，约 30 秒空闲后自动休眠
- 不联网，不写硬盘，所有逻辑本地完成
- 工作时仅在下载触发那一瞬间运行十几毫秒

## 已知限制

- Chrome 的 `onCreated` 在下载已创建后才触发，扩展无法实现 0 字节拦截
- `blob:` / `data:` / `file:` / `chrome:` 等协议会被跳过

## License

MIT
