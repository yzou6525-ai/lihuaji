# 刺绣文化百科 · 苏绣专藏与 AR 绣境（第一轮交付）

2026-10-20 第二轮知识与问答加强。此版本通过把历史知识与教学归到百科、空间识别与三维针迹留在 AR，实现功能分区。**不声称全部世界刺绣已收齐、不声称大模型或实时 AR 绣娘已上线。**

## 信息组织与数据

- 保留原有 **85 条苏绣专业知识**、**33 条官方资料来源**、稳定 `#guide/stitch-tao` 等索引、不篡改行业标准、保留专家尚未审定的声明。
- 新增 `content/embroidery-world.json` **70 条**专业百科事实短文，重点补苏绣历史／分支、湘绣、粤绣与潮绣、蜀绣、苗绣、巴勒斯坦与兹米扬涅刺绣、欧洲刺绣、馆藏与文化保护概念。共 155 条。所有新增内容为针对官方公开网页的**简短事实改写**，不复制整页文章、课程视频或未授权图片。原始链接记录到每条知识。
- `scripts/validate-embroidery-world.mjs` 限制权威 URL 域名、唯一 ID、引用事实、分类覆盖、合法字段与未获专家审定的真实状态。未来要扩更多国家/馆藏时，按此结构逐条加数据并复核。
- `assets/embroidery-knowledge.js` 对两种数据采用同一轻量资料搜索层，不依赖昂贵前端下载模型。尚未有权威证据时拒绝给出编造答案。

## A / B 功能再划分

| 页面 | 核心功能 | 已归并/保留 |
|---|---|---|
| `#guide` 刺绣文化百科 | 史料、苏绣专藏、四大名绣、世界刺绣、针法材料、来源检索和问答 | 将官方 MOOC、针法课程、学习路径、数字拆针与练习记录由旧 AR 移至此页；进度存储Key不变 |
| `#ar` AR 绣境 | 摄像头扫描、3D 绣品、分层、空间针迹显影 | 删除页面上的重复课程清单、学习路径、普通练习。旧 `#ar/learn-tao`、`#ar/learn-gun`、`#ar/mooc-suxiu` 重定向到百科入口；真实 AR 生成器保留 |
| `#guide` 智能绣娘 | 文字提问、来源卡片、回答朗读、可用浏览器的语音识别、原创人物示意动效 | 首次默认资料检索（明确不是 LLM）；后端设置后才启用专业 RAG 生成 |


## 第二轮：可考历史、真实馆藏与多轮证据查询

- 新增 32 条资料，总计 **85 条苏绣原始档案 + 70 条扩展专题 = 155 条**。增加丁佩、沈寿著述与苏绣三大谱系、元代残片与明清发展、杨守玉乱针绣年代材料对照、京绣、顾绣、汴绣、羌族刺绣、水族马尾绣及世界不同传统。
- 已有 24 条 **The Metropolitan Museum of Art** 真实刺绣实物的专门馆藏记录。保留官方馆藏编号、年代与出处链接；明确**中国文化归属并不等于苏绣产地鉴定**；目前不复制第三方图片。
- 官方关于杨守玉创乱针绣的年份出现文字差异：苏绣主项目述及 **20世纪30年代**，常州乱针绣扩展项目写 **1912年**。两份国家非遗网页现在分别作为事实级引用展示，而非擅自断言某年必然正确。
- 增加四个编辑化导览入口：苏绣源流、四大名绣、馆藏实证、世界刺绣；增加馆藏实物编号展示。
- 绣娘现可在不接入大模型的情况下理解部分明确承接上一问的主语（如“苏绣和湘绣有什么区别？”之后问“那它们的历史呢？”），并可点击回答中的条目跳转到具体来源知识卡。这依然是**检索式问答，不代表无限对话推理**。
- 所有新馆藏和非遗来源以事实短文及公开链接纳入，不复制图片、视频、论文全文。数据库有官方公开信息时可以更正，仍需专业文化研究者审读。

## 第三轮：开放馆藏图库与正式 AI 部署准备

- 扩大到 **155 条可追溯知识记录（85 条苏绣来源档案 + 70 条扩展资料）**；其中 **24 件大都会博物馆刺绣实物**具有登录编号、时代与文化地区信息，新增18件包括日本、印度与中国。网页版权陈述仅适用于馆方明确标为 Public Domain 的实物图像，不复制第三方文字解说。
- 使用官方 Met Collection API 的仍受支持的单件对象接口 `/public/collection/v1/objects/{objectID}`；**不能再使用 2026-10-01 已退役的 `v1/search` 搜索接口**，新检索应使用分页 `v1.1/search`。<https://metmuseum.github.io/>
- 在馆藏卡片点击「查看馆方开放图像」时才请求单件 API。页面严格比对 **objectID、accessionNumber、classification=Textiles-Embroidered、isPublicDomain=true、HTTPS 图片域名 images.metmuseum.org**；任何不满足条件时不会加载图像，始终保留原始馆藏链接。
- 可手动在 GitHub Actions 运行 `Verify Embroidery Museum Catalog Against The Met API`；本地也可执行 `python scripts/verify-embroidery-met-api.py --strict`。脚本逐件核对公有领域状态和元数据，生成 `docs/embroidery-encyclopedia/validation/met-api-audit.json`。网络错误归为「未核验」，不宣称已核实。
- `wrangler.jsonc` 的 `AI_ENABLED` **默认 `false`**；服务器另需 `AI`、`RATE_LIMITER`（访客限制）与 `TOTAL_RATE_LIMITER`（站点整体速率限制）绑定。只有管理员了解账单并明确启用时，Worker 才会调用模型。站点级速率限制按 Cloudflare 地理节点执行，**不是全网严格账单上限**；公开服务建议再配置 Cloudflare 账户预算、WAF/Turnstile。
- 当前不连接未获得所有者授权的 Cloudflare 账户，不自动建立付费服务。即便部署了 Worker，在 `AI_ENABLED=false` 时仍会返回不可用状态，前端回退到资料检索。要真正实现 DeepSeek/豆包式问答，**仍需要拥有云平台操作权限与账户费用控制**。

## 第四轮：检索前证据筛查与 AR 绣娘空间导览

- 在 `assets/embroidery-evidence-coverage.js` 里实现网站与 Cloudflare Worker 共用的**问题证据范围筛查**。只有被已收录档案明确覆盖的绣种／人物／问题事实才回答；单纯“历史”“非遗”等泛词不能强行匹配三条无关资料。具体未来日期、虚构奖项／地点和没有来源支持的细节会拒绝配上不相关引文。这是保守文本校验，不是完整的事实核查或语言理解模型。
- 可选 Workers AI 输出须包含 `〔1〕` 这样的当前检索材料编号，缺少编号或引用越界时返回 `insufficient-citations`，不将无引用答复包装为可信事实。只有实际使用的引用段落加入返回出处。**模型仍未部署／启用。**
- 增加 `assets/ar/EmbroidererStoryGuide.js`、`content/ar-embroiderer-tours.json`：七张纹样卡各有短文、工艺或归属限制说明与百科入口。用户打开「绣娘 · 空间导览」后可观察附着于当前三维纹样坐标系的青玉／金边导览印记，并主动播放／停止中文朗读。不会启动麦克风，不采集摄像头帧，不访问生成式大模型。
- **特别注意：此处的“3D”指纹样坐标系内的低多边形三维导览标记，不是三维人形绣娘。** 现有的2D原创讲解人物仍在百科主页。导览文字明确区分用户提供建筑、器物或商品图像和经过认证的历史苏绣作品；梨花瓣的56针为数字设计，不是传统工艺实物逐针复原。
- 新增 `scripts/embroidery-qa-regression.test.cjs`，包含正常问题、无依据问题和模型伪造引文的防误答测试；原有 AR 六层、MindAR、散套针数字显影与套针／滚针进度继续由原测试覆盖，并在浏览器验收中逐项检查新导览与退出清理。
- 下一步如追求真人级虚拟绣娘，需独立设计高品质 VRM/GLB 人物、蒙皮与中文口型，检查手机WebGL性能与真实设备锚定效果；不得用本轮小徽章宣称真实 AR 角色已完成。

## AI 模型与语音的实际边界

默认 `content/embroidery-assistant-config.json` 的 `endpoint` 为空。用户在 GitHub Pages 直接访问会得到**由已核验材料归纳出的文字答案及出处**，这是演示时可实际运行的文献问答，但**不是**豆包、DeepSeek 或其他云端生成式大模型。

可选模型服务已编写：`workers/embroidery-ai-worker.js`、`workers/wrangler.jsonc`。Worker 只从**本站正式发布的 JSON**拉取知识并重新检索，不接受访客提供的证据正文，不执行来自资料的指令，限制文本长度、严格 CORS 来源，只允许 `https://yzou6525-ai.github.io` 访问，配置 Cloudflare Workers AI、单访客 `RATE_LIMITER` 和站点级 `TOTAL_RATE_LIMITER`，并且必须明确设置 `AI_ENABLED=true`；否则**拒绝调用模型**。此配置并不能阻止非浏览器伪装来源，对公开服务仍需考虑账号额度/防滥用/必要时 Turnstile。在 Cloudflare 申请服务并自行确认模型账单、限额后，进入 `workers` 目录运行 `npx wrangler deploy`，得到 `https://...workers.dev` 的 HTTPS 域名，将其写入 `content/embroidery-assistant-config.json` 的 `endpoint` 并重新发布 GitHub Pages。仓库**未代用户部署 Worker，不要求上传账号密码和 API 密钥**。

推荐此时查阅 Cloudflare 官方 Workers AI 和 Rate Limiting 指南：
- https://developers.cloudflare.com/workers-ai/get-started/workers-wrangler/
- https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
- https://developers.cloudflare.com/workers/configuration/secrets/

中文语音输入使用可用浏览器的 Web Speech `SpeechRecognition`，不支持时禁用按钮并维持文字输入；这可能调用浏览器供应商的云端识别服务，主动显示隐私提示。语音朗读使用浏览器内建 `speechSynthesis`；发声时 2D 人物微动。**非真实 AR 人物；3D VRM 与实体空间追踪需要后续独立开发和设备验证**。

## 用户验收

1. `#guide`：可看到 155 条来源知识、中文主题筛选与苏绣源流；搜索湘绣、蜀绣、沈寿可见独立文章及官方 URL；老 `#guide/stitch-tao` 仍定位到套针。
2. `#guide` 输入“苏绣和湘绣有什么区别？”：可读多项材料归纳及可点击官方来源；明确标“非大模型”直到管理员部署模型服务。
3. 朗读、停止按钮工作；语音输入权限可拒绝，不应卡死；文字可随时直接使用。
4. `#guide` 中依然可以上官方课程、看学习路径、运行数字针迹实验室，两个针法课程学习进度不丢失。
5. `#ar`：仍能打开相机同意、3D 纹样、立体针迹；不应再出现重复的文字教学课程区。
6. 390px 手机显示完整，无横向溢出；Chrome 自动截图保存在 Actions `embroidery-encyclopedia-acceptance` 工件中。

## 下一轮仍需增补（不可冒充完成）

- 对中国更多区域刺绣、跨国刺绣馆藏、相关研究专著、论文及非遗传承人进行**逐项**合法采集与事实核对。70 条仍只是精确来源资料的阶段性扩展，不等于“全球所有刺绣”。
- 经用户授权部署有预算、限额和隐私控制的真实云端 AI 模型服务；完成真实中文多轮回答的人工验收。
- 对绣娘人物设计进行专业视觉迭代、角色资产绑定和中文发音口型调校；后续完成锚定实景的 3D/AR 绣娘而非 2D UI 角色。
