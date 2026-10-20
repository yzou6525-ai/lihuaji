"""Editor-created six-color schemes with curator vocabulary and museum references.

Reference URLs are contextual art-history reading, NOT sources of sampled colors,
not claims of endorsement, and not evidence of exact colors of a period.
"""
import re

# Name, region/country cultural context, historical period, editor taxonomy,
# six deliberately curated digital sRGB design colors.
BASE=[
 ('宋画 · 溪山青岚','中国','宋元','水墨山水','#E6E5DB #B7C7BC #7D9E91 #4E7772 #344D4A #BCA98A'),
 ('唐彩 · 石窟云霞','中国','唐代','东方壁画','#D9B97F #AE684C #C78550 #8F9B8C #4F7182 #EFE0BD'),
 ('明式 · 青花白瓷','中国','明代','陶瓷与釉色','#F4EFE2 #BECFD1 #7E9DAA #476B8C #244769 #C7B692'),
 ('清织 · 缂丝霞光','中国','清代','织锦纹样','#EDDAC2 #D69E8E #AF6571 #A982A0 #668477 #4B5B63'),
 ('江户 · 海天木版','日本','江户时代','浮世绘','#EBDCB9 #B2CED0 #6A9AA7 #386782 #263D5C #C56E4D'),
 ('琳派 · 金箔秋草','日本','江户时代','琳派','#EEDBB0 #D6B767 #A8853A #67816F #314D47 #B36C58'),
 ('和风 · 侘寂苔庭','日本','跨时代审美','日式自然','#E1DDD0 #BDB9A9 #8D9986 #657365 #494C46 #B19678'),
 ('朝鲜民画 · 朱青','韩国','朝鲜王朝','民画','#F1E4C5 #D7B481 #B86D59 #426B7B #3B665A #6B5371'),
 ('丹青纹彩 · 丹青','韩国','朝鲜王朝','建筑彩绘','#E8D7A7 #D5A552 #BE554B #358184 #365A73 #6B7853'),
 ('莫卧儿 · 绢本花苑','印度','16—18世纪','宫廷细密画','#F5E5CF #D5AC78 #AC705D #638C75 #415C83 #D29A9E'),
 ('拉杰普特 · 日落宫殿','印度','17—19世纪','印度宫廷画','#E8C184 #DB8256 #B84E52 #8B516B #476988 #EEE1C3'),
 ('卡拉姆卡里 · 天然染','印度','传统纺织','纺织印染','#E6D0A9 #B68A57 #A85543 #654B51 #536D5D #CBAE86'),
 ('萨法维 · 宝石细密','伊朗','16—17世纪','波斯细密画','#E6C984 #B38F42 #5A8290 #2F5B78 #9C5562 #EFE3CF'),
 ('伊斯法罕 · 蓝釉星穹','伊朗','17世纪','伊斯兰装饰','#F0E4D2 #B6D4CA #77B4C1 #327C9F #245278 #D2AF6A'),
 ('伊兹尼克 · 蓝红陶绘','土耳其','16世纪','伊斯兰陶瓷','#EFE5D7 #B7CBD0 #5A91A8 #2C567C #BD5A4A #6B8E63'),
 ('奥斯曼 · 丝绒石榴','土耳其','16—18世纪','织锦纹样','#E8D9B2 #C69C56 #B34E57 #7E4864 #355B57 #E6B9A3'),
 ('摩洛哥 · 泽利吉','摩洛哥','跨时代传统','几何镶嵌','#F1E5CD #D0C09D #A87D5C #377C83 #2D566B #C26D4F'),
 ('阿拉伯 · 马赛克花窗','西亚与北非','跨时代传统','几何镶嵌','#E9DEC9 #D6BB87 #AB8558 #709C94 #467D87 #3D5C68'),
 ('肯特织纹 · 赤金绿','加纳','传统与现代','西非织物','#F4D77B #D5A32E #AA513F #366756 #265474 #ECE1B9'),
 ('阿丁克拉 · 靛土记号','加纳','传统与现代','西非纹样','#E9DAC6 #BEA78D #8C6954 #49585D #2E4E62 #BF7E59'),
 ('约鲁巴 · 阿迪雷靛染','尼日利亚','传统与现代','西非染织','#E3E7DA #B9C6CC #839EBC #526F94 #29476A #D5C39A'),
 ('埃塞俄比亚 · 抄本红金','埃塞俄比亚','中世纪至近世','非洲手抄本','#E9D6AF #CEAD5F #B45F43 #7E514A #406C68 #6C7890'),
 ('埃及 · 沙壁蓝金','埃及','古埃及','古代壁画','#E8D29E #C6A464 #AD7852 #6B9A9D #2C728A #655D4D'),
 ('拜占庭 · 金石圣像','东地中海','中世纪','宗教镶嵌','#EAD7A3 #C9A350 #A37B43 #805B5A #4E6476 #D6C3AC'),
 ('古希腊 · 黑绘陶纹','希腊','古代','古典陶绘','#DAB889 #BA845E #8F523D #4A3935 #E5D4BC #917D68'),
 ('文艺复兴 · 壁画肌理','意大利','15—16世纪','文艺复兴','#EBD9BB #C7B397 #B88365 #9B6C60 #738878 #53656C'),
 ('巴洛克 · 暮金明暗','意大利与欧洲','17世纪','巴洛克','#E1C48B #AC814B #784B34 #3E4249 #263946 #C8A47C'),
 ('洛可可 · 粉壁花间','法国','18世纪','洛可可','#F4E7D8 #DABAB9 #BFA2BD #A8BFC0 #819D98 #D9BA81'),
 ('荷兰画派 · 金褐窗光','荷兰','17世纪','荷兰黄金时代','#D5B585 #AF8358 #795943 #41494A #273C41 #9B8F76'),
 ('浪漫主义 · 苍云光晕','英国与欧洲','19世纪','浪漫主义','#E5D9C1 #AEBCC1 #82959F #596779 #394958 #BCA07B'),
 ('工艺美术 · 蔓藤织印','英国','19世纪','工艺美术运动','#DFD5B8 #9EAF8B #667D5E #426657 #A66850 #4D5757'),
 ('新艺术 · 鸢尾曲线','法国与比利时','19—20世纪','新艺术运动','#E9E1C8 #B4C5AC #73978C #637B92 #A889AB #C5A071'),
 ('分离派 · 金叶几何','奥地利','19—20世纪','维也纳分离派','#F1E3BF #D9BD72 #AE914B #6A775F #354B4A #B58D6C'),
 ('包豪斯 · 原色构成','德国','20世纪','包豪斯','#F0E9D5 #D5BA4E #B74A43 #355E92 #24394E #8B938B'),
 ('风格派 · 几何秩序','荷兰','20世纪','风格派','#F6F3E9 #E3D8C8 #CC4438 #2F6695 #E2B431 #252E36'),
 ('构成主义 · 斜切红黑','俄罗斯','20世纪','构成主义','#E4DDD0 #BC4C3D #922F33 #303A41 #596A6A #D8AE68'),
 ('装饰艺术 · 镶金孔雀','跨文化','20世纪','装饰艺术','#172F35 #285D62 #68958B #C5A968 #F0DFBB #915D50'),
 ('塔拉韦拉 · 蓝黄陶片','墨西哥','16世纪起','拉美陶艺','#EEE1C5 #E0B860 #D37B4A #487F96 #2C5775 #9B7961'),
 ('奥托米 · 绚彩花鸟','墨西哥','传统与现代','拉美刺绣','#F7E7CC #D59F6C #CE5964 #668D72 #4D75A3 #C1A15C'),
 ('安第斯 · 山脉织毯','秘鲁与安第斯','传统与现代','南美纺织','#E2C69D #A26B4A #B34D4F #4C6E65 #497485 #D3AE65'),
 ('爪哇 · 蜡染蓝棕','印度尼西亚','传统与现代','东南亚蜡染','#E5D6B8 #B79E75 #98764D #625A52 #506C7C #2F505A'),
 ('东湖版画 · 民俗朱黄','越南','传统','东南亚版画','#F0E6C6 #DDC062 #B9644D #437871 #456D88 #C8A788'),
 ('高棉 · 寺宇暖砂','柬埔寨','高棉时期','东南亚艺术','#E3C9A4 #C69E6E #9A744C #786650 #4E7A70 #B87559'),
 ('班加隆 · 五彩瓷绘','泰国','19世纪起','东南亚陶绘','#F1E4CD #DBBE71 #B95C50 #5D8B76 #396B8A #705B78'),
 ('现代北欧 · 雪松留白','北欧','20世纪','北欧现代设计','#F0EEE5 #C8D2CC #9DAFA3 #77968F #5A7178 #BDAB96'),
]
# Readings are historical vocabulary, not reproduction or official palette endorsement.
MUSEUM={
 '东亚':'https://www.vam.ac.uk/collections/japan',
 '纺织':'https://www.vam.ac.uk/collections/textiles',
 '南亚':'https://www.vam.ac.uk/collections/south-asia',
 '全球':'https://www.metmuseum.org/essays/timeline-of-art-history',
 '分类':'https://www.getty.edu/publications/categories-description-works-art/categories/object-architecture-group/5/'
}
def expand_styles(start=24):
    output=[]
    for i,(name,country,era,category,six) in enumerate(BASE,start+1):
        shades=[c.upper() for c in six.split()]
        if len(shades)!=6 or not all(re.fullmatch(r'#[A-Fa-f0-9]{6}',h) for h in shades):
            raise ValueError('Invalid original style color: '+name)
        ref=(MUSEUM['东亚'] if country=='日本' else
             MUSEUM['南亚'] if country=='印度' else
             MUSEUM['纺织'] if category in ('织锦纹样','西非织物','西非染织','拉美刺绣','南美纺织','东南亚蜡染') else MUSEUM['全球'])
        output.append({'id':'style-original-'+str(i),'name':name,
            'colors':shades,'source':'art-style-original',
            'sourceUrl':'https://github.com/yzou6525-ai/lihuaji/blob/main/docs/color-atlas/WORLD-SOURCES.md',
            'referenceUrl':ref,'license':'Original Lihuaji editorial palette proposal',
            'styleFamily':category+'（原创）','styleCategory':category,
            'artist':'','country':'','culturalContext':country,'era':era,
            'region':'跨文化现代设计','cultureLabel':country+' · '+era,
            'description':'梨花季设计师创作的六色灵感提案；名称指向历史或文化设计语境，不是该时期文物的实测色、官方色卡或原创时代的复原。'})
    return output
