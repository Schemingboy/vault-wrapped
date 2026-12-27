# Vault Wrapped · 你的笔记年报

Turn an Obsidian vault or Markdown folder into a personal, interactive year in review. English and 中文 included.

**[Open Vault Wrapped](https://schemingboy.github.io/vault-wrapped/)** · [Download the standalone HTML](https://github.com/Schemingboy/vault-wrapped/raw/refs/heads/main/docs/index.html)

![A fictional vault shown as a field of colored dots across folders](preview.jpg)

## 试一试

打开网站，点「体验示例」看虚构笔记生成的年报。选择自己的文件夹前，可以展开「读取范围与隐私设置」，排除目录或指定日记、词卡、剪藏目录。

- 在浏览器本地分析，免注册，无统计脚本。点「下载离线版」后可断网打开。
- 切换年份，点日期、目录或方点查看笔记，沿着白点追踪同一篇笔记。
- 导出卡片和无声短片只包含年份和汇总数字。**私人 HTML 包含所有年份的文件名、相对路径、标签和链接关系，请勿公开。**
- 以创建属性、文件名日期、修改时间的顺序确定年份。搬家或同步可能改变修改时间，可排除仅靠修改时间的记录。
- 建议使用新版桌面 Chrome 或 Edge。若手机无法选目录，可在隐私设置中选多个文件，部分目录统计会缺失。

## Try it

1. Choose **Try a demo** for a fictional vault, or select your notes folder. Some browsers call this “upload”. Processing runs locally.
2. Pick a year. Click a dot to follow a note, or a calendar square to browse a day. Use the chapter menu or arrow keys to navigate.
3. Save a PNG, a silent video, or a private interactive copy. Use **Offline HTML** on the start screen for a clean app you can share.

## Privacy and counting

- No account, analytics, dependencies or app server. GitHub Pages handles the initial page request. For a fully offline session, save the HTML and open it locally.
- The app scans UTF-8 Markdown. It skips hidden paths, archive, template and system folders and notes whose frontmatter contains a sensitive or scope key. Exclude private directories before choosing a folder. Pattern matching cannot guarantee detection of every secret.
- Properties-only mode skips body analysis. Attachments are counted by file extension and size. Markdown files over 8 MiB are counted using metadata only.
- Dates come from creation properties or date, then filenames, then local file modification time. Days measure dated notes. Counts include imported text and retained files only.
- Common Markdown and wiki links are resolved locally. Ambiguous short names and unsupported syntax may be omitted. Link counts deduplicate source and destination pairs. Large charts can sample dots while totals use the full selection.
- PNG and video use aggregate values only. **Private HTML exports contain metadata across years. Keep them private.**
- Video export requires browser recording support and uses MP4 or WebM. Desktop Chromium is recommended.

## Build

Use Node.js 22 or newer. No package installation is required.

```sh
node build.mjs
node --test tests/core.test.mjs
```

Edit files in `src/`, rebuild, and open `docs/index.html` or serve the `docs/` directory on a static host.

[MIT](LICENSE) · Inspired by [State of Obsidian 2026](https://obsidian.md/2026/). This is an independent project.
