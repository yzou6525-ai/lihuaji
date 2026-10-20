# 《梨花季》世界纹样增补 · 第一批 / 2026-10-20

## 不破坏原有数据

- `content/patterns.json` 的 **1,088 条**原记录、图片及压缩缩略图**没有改写**。
- 本批在 `content/world-motifs.json` 独立收录 **30 件**馆藏母版实物，用大都会博物馆 **30 个不同 objectID** 标识，并在 `#library` 顶部增设独立展区。
- 客户端使用 `sourceUrl`、`sourceApiUrl` 和 `museumObjectId` 进行**原作级去重**；不把同件作品的两张照片或不同配色重复算成新纹样。本批的30件是馆藏**原作参考**，不代表全部已经裁切出可生产的独立纹样矢量稿。
- 每件同时附有原始馆藏标题、中文编辑检索名、文化原产区域、年代、装饰元素、出处、审定状态和吉祥意义边界。地区指制作文化，不是博物馆所在国家。

## 本批覆盖

| 文化区域 | 记录数 | 文化与内容 |
|---|---:|---|
| 东亚邻邦 | 4 | 日本江户松鹤纹、小袖、鹤团纹、朝鲜王朝官阶胸背 |\n| 东南亚 | 3 | 泰国漆金装饰、柬埔寨或泰国莲花形铜饰 |
| 南亚 | 1 | 印度古吉拉特制造、埃及出土的花叶印花纺织物 |\n| 中亚 | 1 | 乌兹别克斯坦布哈拉苏扎尼花盘卷草刺绣 |
| 波斯与西亚 | 4 | 伊朗建筑陶砖星纹与卷草纹、伊兹尼克花鸟陶器 |
| 埃及与地中海 | 6 | 古埃及法昂斯花饰、希腊棕榈叶与古典石刻 |
| 欧洲 | 3 | 意大利威尼斯／西西里／托斯卡纳中世纪丝织 |\n| 非洲 | 1 | 加纳阿散蒂-阿肯肯特礼仪织纹 |
| 美洲 | 7 | 美国星形拼布与绗缝边饰、秘鲁奇穆和帕拉卡斯实物 |

馆藏数据来源：https://www.metmuseum.org/art/collection/search/
开放获取政策：https://www.metmuseum.org/hubs/open-access
原作 API 文档：https://metmuseum.github.io/

## 图像与文化敏感性

- 优先使用有明确 CC0 / Public Domain 身份的真实原作。只有点击到可见纹样卡时，才从**官方 Met 对象 API**核对 `objectID`、`isPublicDomain===true` 和官方 `images.metmuseum.org` 缩略图域名。不能确认即展示文字和馆方链接，**不转载未授权图片**。
- “松鹤吉祥符号”由馆方**原题明示**；其他项目按装饰纹样、宫廷身份标志、文化图像等具体语境标注，不自动翻译成中国式“吉祥寓意”。地区文化中的祭仪、宗教、族群图案等**不等于公众任意商业改编许可**。
- 展示馆藏整件实物／缩略图参考，不承诺提取的纹样是可直接投产的 SVG 或苏绣工艺版。实际商业图案化需另行做文化含义及知识产权审核。
- 图片由浏览器请求馆方 CDN，GitHub 项目**未批量复制馆藏 JPEG 文件**；若 CDN/API 因地区、网络或访问策略不可用，保留永久作品页链接。

## 下一批权威来源与导入流程

1. **东亚及东南亚**：The Met、Cleveland、AIC，及各国国家博物馆官方藏品库（需逐条确认许可，特别关注爪哇蜡染、和服、韩半岛纹样）。
2. **波斯与西亚、中亚、埃及**：The Met Islamic Art、Cleveland、AIC、官方陶砖／织物藏品。避免把伊朗／土耳其各类八角星归为同一寓意。
3. **欧洲**：AIC 具 `is_public_domain=true` 的艺术／设计藏品、The Met 欧洲纺织与装饰艺术、Cleveland 的 CC0 图片，优先选择重复纹饰、单元清楚的织物与建筑装饰。
4. **美洲与非洲**：The Met、Cleveland、Smithsonian 官方开放藏品；涉及秘鲁传统文化、美国原住民或非洲社群的**仪式与受限制图案**，优先做文化研究，不能因为对象网页开放就断言文化使用无限制。
5. 候选必须经历：真实对象编号 → 文化原产地 → 年代/材料 → **原作级和图像哈希去重** → 单件图像授权 → 足够高的图案清晰度 → 由编辑复核/文化敏感性判断 → 小幅预览与应用练习。

潜在机构 API：
- The Met: `/public/collection/v1.1/search` 与 `/public/collection/v1/objects/{id}`；2026年10月旧版 `v1/search` 已退役。
- Cleveland Museum of Art: https://openaccess-api.clevelandart.org/ 与 https://www.clevelandart.org/open-access ，校验 `share_license_status=CC0` 与具体图片。
- Art Institute of Chicago: https://api.artic.edu/docs/ ，查询 `is_public_domain=true`、图像 `image_id` 并使用 IIIF 授权政策。

**不要不审查就把 API 搜索的一切结果批量入库**。本批是第一阶段 30 件逐一指向官方实物记录。要从 1,088 稳健扩展到几千份，下一步应持续建立人工审核候选批次、来源许可清单、图像压缩与质量审查。没有核验的数据库结果不应计入已发布总量。

## 验收

`npm test` + `npm run build`，再执行 `node scripts/world-motifs-acceptance.cjs`。浏览器验收检查九个地区、原1088条筛选不丢、馆方图片许可拒绝机制及390px手机布局。CI GitHub Actions 上传可复核截图。
