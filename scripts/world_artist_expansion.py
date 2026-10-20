"""Enlarge the *verified artwork* section without inventing artists or licenses.

A candidate is not an exhibit. Only exact credited creators with API CC0,
official museum image, successfully downloaded pixels and SHA256 are included.
Uses the Cleveland Museum of Art official Open Access API and CDN.
"""
from __future__ import annotations
import hashlib
import re
import time
import urllib.parse

# (English canonical name, search string, credited-name aliases, Chinese label,
# artist's cultural/national context, art-historical grouping, broad time period)
# These are curatorial discovery candidates, not automatically included artists.
CANDIDATES=[
 ('Katsushika Hokusai','Hokusai',('Hokusai',),'葛饰北斋','日本','日本浮世绘','江户时代'),
 ('Utagawa Hiroshige','Hiroshige',('Hiroshige',),'歌川广重','日本','日本浮世绘','江户时代'),
 ('Kitagawa Utamaro','Utamaro',('Utamaro',),'喜多川歌麿','日本','日本浮世绘','江户时代'),
 ('Utagawa Kuniyoshi','Kuniyoshi',('Kuniyoshi',),'歌川国芳','日本','日本浮世绘','江户时代'),
 ('Ogata Korin','Ogata Korin',('Ogata Korin','Kōrin','Korin'),'尾形光琳','日本','琳派','江户时代'),
 ('Shen Zhou','Shen Zhou',('Shen Zhou',),'沈周','中国','中国文人画','明代'),
 ('Wen Zhengming','Wen Zhengming',('Wen Zhengming','Wen Cheng-ming'),'文徵明','中国','中国文人画','明代'),
 ('Dong Qichang','Dong Qichang',('Dong Qichang',),'董其昌','中国','中国文人画','明代'),
 ('Shitao','Shitao',('Shitao','Shih-t\u2019ao'),'石涛','中国','中国文人画','清代'),
 ('Albrecht Durer','Albrecht Durer',('Albrecht Dürer','Albrecht Durer','Dürer'),'阿尔布雷希特·丢勒','德国','北方文艺复兴','文艺复兴'),
 ('Lucas Cranach the Elder','Lucas Cranach',('Lucas Cranach',),'老卢卡斯·克拉纳赫','德国','北方文艺复兴','文艺复兴'),
 ('Rembrandt van Rijn','Rembrandt',('Rembrandt',),'伦勃朗','荷兰','荷兰黄金时代','17世纪'),
 ('Jan van Goyen','Jan van Goyen',('Jan van Goyen',),'扬·范·霍延','荷兰','荷兰黄金时代','17世纪'),
 ('Johannes Vermeer','Vermeer',('Vermeer',),'约翰内斯·维米尔','荷兰','荷兰黄金时代','17世纪'),
 ('Francisco Goya','Goya',('Goya',),'弗朗西斯科·戈雅','西班牙','浪漫主义','18—19世纪'),
 ('Diego Velazquez','Velazquez',('Velázquez','Velazquez',),'迭戈·委拉斯开兹','西班牙','巴洛克','17世纪'),
 ('Pablo Picasso','Picasso',('Pablo Picasso',),'巴勃罗·毕加索','西班牙','现代艺术','20世纪初'),
 ('J. M. W. Turner','Turner',('Turner',),'J. M. W. 特纳','英国','浪漫主义','19世纪'),
 ('John Constable','John Constable',('John Constable',),'约翰·康斯特布尔','英国','浪漫主义','19世纪'),
 ('William Blake','William Blake',('William Blake',),'威廉·布莱克','英国','浪漫主义','18—19世纪'),
 ('William Morris','William Morris',('William Morris',),'威廉·莫里斯','英国','工艺美术运动','19世纪'),
 ('Edgar Degas','Edgar Degas',('Edgar Degas','Degas',),'埃德加·德加','法国','印象派','19世纪'),
 ('Pierre-Auguste Renoir','Renoir',('Renoir',),'皮埃尔-奥古斯特·雷诺阿','法国','印象派','19世纪'),
 ('Paul Cezanne','Cezanne',('Cézanne','Cezanne',),'保罗·塞尚','法国','后印象派','19世纪末'),
 ('Paul Gauguin','Gauguin',('Paul Gauguin',),'保罗·高更','法国','后印象派','19世纪末'),
 ('Henri de Toulouse-Lautrec','Toulouse-Lautrec',('Toulouse-Lautrec',),'亨利·德·图卢兹-洛特雷克','法国','后印象派','19世纪末'),
 ('Camille Pissarro','Pissarro',('Pissarro',),'卡米耶·毕沙罗','法国','印象派','19世纪'),
 ('Mary Cassatt','Mary Cassatt',('Mary Cassatt',),'玛丽·卡萨特','美国','印象派','19世纪'),
 ('Winslow Homer','Winslow Homer',('Winslow Homer',),'温斯洛·霍默','美国','美国现实主义','19世纪'),
 ('John Singer Sargent','John Singer Sargent',('John Singer Sargent',),'约翰·辛格·萨金特','美国','肖像与现实主义','19—20世纪'),
 ('James McNeill Whistler','Whistler',('Whistler',),'詹姆斯·惠斯勒','美国','唯美主义','19世纪'),
 ('Gustav Klimt','Gustav Klimt',('Klimt',),'古斯塔夫·克里姆特','奥地利','维也纳分离派','19—20世纪'),
 ('Edvard Munch','Edvard Munch',('Edvard Munch',),'爱德华·蒙克','挪威','表现主义','19—20世纪'),
 ('Jose Guadalupe Posada','Posada',('Posada',),'何塞·瓜达卢佩·波萨达','墨西哥','墨西哥版画','19—20世纪'),
 ('Raja Ravi Varma','Ravi Varma',('Ravi Varma',),'拉贾·拉维·瓦尔玛','印度','印度近代绘画','19世纪'),
 ('Riza Abbasi','Riza Abbasi',('Riza Abbasi','Reza Abbasi','Riza-i Abbasi'),'礼萨·阿巴西','伊朗','萨法维细密画','17世纪'),
 ('Osman Hamdi Bey','Osman Hamdi',('Osman Hamdi',),'奥斯曼·哈姆迪·贝','土耳其','奥斯曼近代绘画','19世纪'),
]
def _match_creator(record,aliases):
    creators=record.get('creators') or []
    for creator in creators:
        name=str(creator.get('description') or '').strip()
        if re.search(r'^(after|copy after|follower of|school of|in the manner of|attributed to|workshop of)\b',name,re.I):
            continue
        for alias in aliases:
            if re.search(r'(?<![A-Za-z])'+re.escape(alias)+r'(?![A-Za-z])',name,re.I):
                return name
    return ''

def expand_cma_artists(get_json,get_image,save_verified_image,image_colors,root,already_ids=()):
    results=[];missed=[];used=set(already_ids)
    for canonical,query,aliases,label,country,style,era in CANDIDATES:
        found=0;total=0
        api='https://openaccess-api.clevelandart.org/api/artworks/?'+urllib.parse.urlencode(
            {'q':query,'cc0':'','has_image':1,'limit':35})
        try:
            matches=get_json(api).get('data') or []
        except Exception as error:
            missed.append({'artist':canonical,'reason':'museum search API: '+str(error)[:110]})
            continue
        for rec in matches:
            if found>=2:break
            if rec.get('share_license_status')!='CC0':continue
            attribution=_match_creator(rec,aliases)
            if not attribution:continue
            identifier=str(rec.get('id') or '')
            if not identifier or identifier in used:continue
            url=((rec.get('images') or {}).get('web') or {}).get('url') or ''
            if not url.startswith('https://openaccess-cdn.clevelandart.org/'):continue
            accession=str(rec.get('accession_number') or identifier)
            try:
                image_path,digest=save_verified_image(get_image(url),'cma-expanded-'+identifier)
                sampled=image_colors(root/image_path)
                if len(sampled)!=6:continue
            except Exception as error:
                missed.append({'artist':canonical,'id':identifier,'reason':'image processing: '+str(error)[:100]})
                continue
            title=str(rec.get('title') or accession)
            link='https://www.clevelandart.org/art/'+accession
            results.append({
                'id':'artist-cma-expanded-'+identifier,
                'name':label+' · '+title[:44],
                'colors':sampled,'source':'artist-open-access','sourceUrl':link,
                'license':'Cleveland Museum of Art CC0 (API checked)',
                'artist':canonical,'artistLabel':label,'country':country,
                'artistCountry':country,'region':'世界画家作品','cultureLabel':country+' · '+style,
                'styleFamily':style,'era':era,
                'description':'由克利夫兰艺术博物馆 CC0 原作数字图像取样，画家与创作年代以馆方原始记录为准；国家、风格分组为本站编辑性索引。',
                'artwork':{
                    'institution':'Cleveland Museum of Art','workId':identifier,
                    'accession':accession,'title':title,'url':link,
                    'imagePath':image_path,'imageSha256':digest,
                    'license':'CC0','rightsPolicy':'https://www.clevelandart.org/open-access',
                    'date':rec.get('creation_date'),'artistName':attribution,
                    'derivation':'Six sRGB color samples from an explicitly CC0 original image; editorial style grouping only',
                    'sampleScope':'whole-original-object-image'
                }
            })
            used.add(identifier);found+=1
        total+=found
        if found==0:missed.append({'artist':canonical,'reason':'No exact-credited CC0 image found in museum search'})
        time.sleep(.12)
    return results,missed
