# 梨花季 · 世界艺术与文化配色 · 来源说明

2026-10-20，按用户确认的“世界艺术家 + 艺术风格 + 各国家/文化地区纹样”方向扩展东方色谱。

## 资料定义

1. **世界纹样取色**：读取 `content/patterns.json` 中现有的 1,088 份目录记录；仅选图片实际在仓库、且逐条标注 Cleveland Museum of Art CC0 或 The Met Public Domain 的记录。按原作品编号去重。从各馆藏作品数字图像取六个颜色，不把美国博物馆馆藏误称为美国来源，也不把目录的广域文化区划冒充具体国家。
2. **画家作品取色**：从公开官方 API 验证 `isPublicDomain` / `is_public_domain` 为真、可用图像地址和画家姓名，再下载缩小版图像、计算颜色。许可失败、无图像或请求被拒绝的作品跳过；无图片绝不捏造色值。
3. **艺术风格灵感色**：24套由梨花季编排的原创六色搭配，如“莫兰迪式”低饱和、印象派/后印象派式、浮世绘、装饰艺术和不同文化纹样灵感。它们**不是**任何具名画家的某件作品实测色，也没有获得相关画家遗产管理机构背书。

## 权威数据与开放图片来源

- Cleveland Museum of Art Open Access https://www.clevelandart.org/open-access — 只读取本库已有 CC0 标记且真实存在的图片。
- The Metropolitan Museum of Art Open Access https://www.metmuseum.org/about-the-met/policies-and-documents/open-access — 官网对象 API 的 `isPublicDomain` 和图片URL，过滤空图像。
- The Art Institute of Chicago API https://api.artic.edu/docs/ — 取 `is_public_domain` 和 `image_id`；IIIF仅使用已获开放标记的图片。
- 已有一批 **100 件 CMA CC0 馆藏作品**的色谱存放在 `content/color-atlas-museum.json`。本次对其原作编号去重，保留原有六色方案不修改。
- 第三方 MIT 色谱数据的署名和许可保留在 `docs/color-atlas/SOURCES.md`。

## 数据文件和自动化

- `scripts/build-world-color-atlas.py`：单机可复现的来源审计、色彩取样和艺术风格原创预设生成工具。
- `docs/color-atlas/world-source-audit.json`：逐条列出 1,088 份目录的许可证、广域地区、是否有本地图像、是否可作为取色来源。
- `content/color-atlas-world.json`：原作品信息、所在馆、画家、创作时间（馆方提供时）、来源 URL、授权和六色值。
- `assets/world-palette-presets.js`：为故事纹样生成器提供新的数字六色方案。
- `assets/color-atlas/artworks/...`：从 API 核验且允许复用的艺术作品 WebP 小图。图片对应其来源原件，而非AI虚构作品。
- `.github/workflows/build-world-color-atlas.yml`：自动化构建、来源校验、生成数据并回写到 GitHub。

## 不得混淆的边界

**莫兰迪艺术作品≠莫兰迪式原创配色。** 画家的姓名或艺术风格名不构成图片自由转载许可；尤其对于较晚去世的画家，不能把尚在版权期的画作直接放入图库。站内“莫兰迪式”明确标成“原创数字风格灵感”，没有作品图片或官方实测色的声称。

**画家国籍≠作品产地≠博物馆所在地。** 页面明确标明数据来源的“文化地区”或者画家国籍，不对旧目录缺失的国家字段进行强行推断。

**电子图片样色≠文物原色≠真丝绣线色号。** 六色结果来自压缩数码图像的 RGB 色块，不能当作颜料/纤维物理测色或者工艺施工配方。

**所有新增方案带来源。** 真实艺术品必须展示原作链接、馆方名称和真实许可证；原创风格提案明确标注“本站原创”。如官方接口不可达，脚本会记录失败并跳过，不会用其他作者作品假冒官方开源。

## 复核方式

```bash
python -m pip install "Pillow>=10,<12"
python scripts/build-world-color-atlas.py
npm test
npm run build
```

画家源可能随接口访问状态变化。页面和自动测试以**实际下载成功并生成的素材**为准，不承诺每件候选作品都已入库。不得将某个作品被搜索到、甚至画家作品处于公共领域，误读为“馆方图像已明确开放使用”。
