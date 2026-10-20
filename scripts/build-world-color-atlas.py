"""Audit every catalog entry, then build world/cultural/artist color references.

This script only processes explicitly licensed local pictures and verified public-domain
museum API records. Digital swatches are original algorithmic samples, not official
museum colors, historical pigments, nor physical silk-thread color codes.

Repeatable Python 3.12+ / Pillow. Inaccessible art is skipped, never fabricated.
"""
from __future__ import annotations
import collections
import hashlib
import io
import json
import math
import os
import re
import time
import urllib.error
import urllib.request
from pathlib import Path
from PIL import Image, ImageOps
from world_artist_expansion import expand_cma_artists, CANDIDATES
from world_style_expansion import expand_styles, BASE as GLOBAL_STYLE_BASES

ROOT=Path(__file__).resolve().parents[1]
PATTERNS=ROOT/'content/patterns.json'
EXISTING=ROOT/'content/color-atlas-museum.json'
OUTPUT=ROOT/'content/color-atlas-world.json'
MODULE=ROOT/'assets/world-palette-presets.js'
AUDIT=ROOT/'docs/color-atlas/world-source-audit.json'
ART_DIR=ROOT/'assets/color-atlas/artworks'
MET_CLOUD_SNAPSHOT=ROOT/'docs/cloud-library/met-api-snapshot.json'
UA='LihuajiPaletteResearch/1.0 (open access provenance, 2026)'
MET_IDS=[436528,436530,436525,436534,436527,437122,437125,437127,438008]
AIC_IDS=[16568]
CMA_MONET_ACCESSIONS=['1916.1044','1960.81','1953.155','1958.39','1947.196']
WORLD_SOURCE='world-pattern'
ARTIST_SOURCE='artist-open-access'
STYLE_SOURCE='art-style-original'

def read_json(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))

def h(rgb):
    return '#'+''.join('%02X'%min(255,max(0,int(v))) for v in rgb)

def distance(a,b):
    return math.sqrt(sum((x-y)**2 for x,y in zip(a,b)))

def image_colors(file):
    with Image.open(file) as opened:
        im=ImageOps.exif_transpose(opened)
        im.thumbnail((180,180))
        if 'A' in im.getbands() or 'transparency' in im.info:
            out=Image.new('RGBA',im.size,'white')
            out.alpha_composite(im.convert('RGBA'))
            im=out.convert('RGB')
        else:
            im=im.convert('RGB')
        palimg=im.quantize(colors=32,method=Image.Quantize.MEDIANCUT)
        palette=palimg.getpalette()
        counts=palimg.getcolors() or []
    ranked=[]
    for n,index in counts:
        rgb=tuple(palette[index*3:index*3+3])
        lum=sum(rgb)/3
        chroma=max(rgb)-min(rgb)
        if (lum>246 and chroma<12) or lum<8:
            continue
        ranked.append((n*(1.0+min(.5,chroma/310)),rgb))
    ranked.sort(key=lambda q:(-q[0],q[1]))
    chosen=[]
    for _,rgb in ranked:
        if all(distance(rgb,c)>43 for c in chosen):
            chosen.append(rgb)
        if len(chosen)>=6:
            break
    # A monochrome or low-saturation historical textile may have fewer than six
    # distant colors. Use additional ACTUALLY PRESENT digital image colors with
    # progressively smaller distance, without inventing a swatch.
    for min_distance in (32,24,16,9,3,0):
        if len(chosen)>=6:
            break
        for _,rgb in ranked:
            if len(chosen)>=6:
                break
            if all(distance(rgb,c)>min_distance for c in chosen):
                chosen.append(rgb)
    return [h(c) for c in chosen] if len(chosen)==6 else []

def safe_local_image(p):
    # Curated Met cloud items have a WebP preview in a subfolder. Extract
    # from the original licensed JPG, not the reduced preview.
    image=p.get('image') if p.get('batch')=='met-cloud-curated-v1' else (p.get('thumbnail') or p.get('image'))
    if isinstance(image,str) and image.startswith('./'):
        image=image[2:]
    if not isinstance(image,str) or image.startswith('/') or not re.fullmatch(r'assets/patterns/[a-zA-Z0-9_.-]+\.(?:jpg|jpeg|png|webp)',image):
        return None
    full=ROOT/image
    if not full.is_file():
        return None
    # The Met cloud set is curated in pairs, but uses one immutable source
    # image per museum object. Verify the imported file against its recorded hash.
    if p.get('batch')=='met-cloud-curated-v1':
        checksum=p.get('thumbnailSha256') if image==p.get('thumbnail') else p.get('imageSha256')
        if not checksum or hashlib.sha256(full.read_bytes()).hexdigest()!=checksum:
            return None
    return image

def licensed(p):
    li=str(p.get('license') or '').upper()
    src=str(p.get('source') or '')
    platform=str(p.get('sourcePlatform') or '')
    if li=='CC0' and ('克利夫兰' in src or 'Cleveland' in src) and str(p.get('sourceUrl','')).startswith('https://'):
        return 'CMA-CC0'
    if platform=='The Met' and p.get('publicDomain') is True and 'PUBLIC DOMAIN' in li and str(p.get('sourceUrl','')).startswith('https://www.metmuseum.org/'):
        return 'TheMet-PublicDomain'
    return None

def normalized_key(p,right):
    if right=='TheMet-PublicDomain':
        return 'MET:'+str(p.get('museumObjectId') or p.get('id'))
    if right=='CMA-CC0':
        return 'CMA:'+str(p.get('accession') or p.get('id'))
    return 'ORIGINAL:'+str(p.get('id'))

def audit_and_cultural():
    data=read_json(PATTERNS)
    met_snapshot={str(o.get('objectID')):o for o in read_json(MET_CLOUD_SNAPSHOT)}
    previous=read_json(EXISTING)['schemes']
    existing_workids={str(s.get('artwork',{}).get('workId')) for s in previous}
    tally=collections.Counter()
    origins=collections.Counter()
    source_types=collections.Counter()
    selected={}
    audit=[]
    for p in data:
        right=licensed(p)
        if p.get('batch')=='met-cloud-curated-v1':
            source=met_snapshot.get(str(p.get('museumObjectId'))) or {}
            if not (source.get('isPublicDomain') is True
                    and source.get('objectURL')==p.get('sourceUrl')
                    and (source.get('primaryImageSmall') or source.get('primaryImage'))==p.get('imageUrl')):
                right=None
        img=safe_local_image(p)
        group=str(p.get('region') or '未标明文化地区')
        country=str(p.get('country') or '').strip()
        origins[group]+=1
        source_types[str(p.get('sourcePlatform') or p.get('source') or '来源未注明')]+=1
        if not img:
            state='no-local-image'
        elif not right:
            state='rights-not-verified-for-palette'
        else:
            state='explicit-open-license'
        tally[state]+=1
        audit.append({'id':p.get('id'),'region':group,'country':country,'source':str(p.get('source') or p.get('sourcePlatform') or ''),
                      'rights':str(p.get('license') or ''),'status':state,'artworkKey':normalized_key(p,right) if right else None})
        if state!='explicit-open-license':
            continue
        key=normalized_key(p,right)
        if key not in selected:
            selected[key]=(p,img,right,group,country)
    AUDIT.parent.mkdir(parents=True,exist_ok=True)
    AUDIT.write_text(json.dumps({'version':'2026-10-20','totalCatalogRecords':len(data),
        'notes':['地区字段是旧图案库的宽泛文化分类，不自动等同独立国家、现代国籍或馆藏机构所在地。',
                 '仅当本地图片存在并且该条明确为 Cleveland CC0 / The Met 公有领域时才会计算配色。',
                 '相同 The Met museumObjectId 只取一次；云纹精选目录50条对应25件对象，先核对导入时 API 快照与图像 SHA-256，严禁以50条冒充50幅作品；已有100套 CMA 配色不重复纳入。',
                 '未获明确许可的图像一律跳过，不能将版权不确定等同于公共领域。'],
        'statuses':dict(tally),'regions':dict(origins),'sources':dict(source_types),
        'eligibleUniqueWorks':len(selected),'entries':audit},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    results=[];failures=collections.Counter()
    for key,(p,img,right,group,country) in sorted(selected.items()):
        if right=='CMA-CC0' and str(p.get('id')) in existing_workids:
            failures['already-covered-cma-100']+=1
            continue
        shades=image_colors(ROOT/img)
        if len(shades)!=6:
            failures['not-six-distinct-colors']+=1
            continue
        workid=str(p.get('museumObjectId') if right=='TheMet-PublicDomain' else p.get('id'))
        idtext=re.sub(r'[^A-Za-z0-9-]','-',key)
        title=str(p.get('originalTitle') or p.get('title') or p.get('id'))
        source_url=str(p.get('sourceUrl'))
        origin=country if country else group
        work={'institution':'The Metropolitan Museum of Art' if right=='TheMet-PublicDomain' else 'Cleveland Museum of Art',
              'workId':workid,'accession':p.get('accession') or p.get('museumObjectId') or '',
              'catalogPatternId':p.get('id') if right=='TheMet-PublicDomain' else p.get('id'),
              'title':title,'url':source_url,'imagePath':img,
              'license':'Public Domain / museum Open Access' if right=='TheMet-PublicDomain' else 'CC0',
              'rightsPolicy':'https://www.metmuseum.org/about-the-met/policies-and-documents/open-access' if right=='TheMet-PublicDomain' else 'https://www.clevelandart.org/open-access',
              'derivation':'Six digital color samples computed from repository-local museum preview; not institution-approved physical colors.',
              'sampleScope':'whole-original-object-image',
              'validation': 'The Met snapshot isPublicDomain + SHA-256 local image verification' if right=='TheMet-PublicDomain' else 'CMA CC0 + local image verification'}
        results.append({'id':'world-'+idtext,'name':str(p.get('title') or title)[:34]+' · 馆藏取色','colors':shades,
            'source':WORLD_SOURCE,'sourceUrl':source_url,'license':work['license'],
            'region':group,'country':country,'cultureLabel':origin,'artist':'',
            'artwork':work,
            'description':'由馆藏开放数字图像计算取色；文化分类以现有馆藏目录为参考，不作为国家或历史染料鉴定。'})
    print('AUDIT',json.dumps({'catalog':len(data),'statuses':dict(tally),'uniqueEligible':len(selected),'newPatternSchemes':len(results),'skips':dict(failures)},ensure_ascii=False))
    return results,{'catalog':len(data),'statuses':dict(tally),'regions':dict(origins),'eligibleUniqueWorks':len(selected),'sourceTypes':dict(source_types),'newCulturalSchemeCount':len(results),'exclusions':dict(failures)}

def get_json(url):
    req=urllib.request.Request(url,headers={'User-Agent':UA,'Accept':'application/json'})
    with urllib.request.urlopen(req,timeout=18) as r:
        return json.loads(r.read(2500000))

def get_image(url):
    if not url.startswith(('https://images.metmuseum.org/','https://www.artic.edu/iiif/2/','https://openaccess-cdn.clevelandart.org/')):
        raise ValueError('Untrusted museum asset host')
    req=urllib.request.Request(url,headers={'User-Agent':UA,'Accept':'image/*'})
    with urllib.request.urlopen(req,timeout=25) as r:
        return r.read(10000000)

def save_verified_image(raw,prefix):
    with Image.open(io.BytesIO(raw)) as image:
        im=ImageOps.exif_transpose(image)
        im.thumbnail((620,620))
        im=im.convert('RGB')
        if min(im.size)<160:
            raise ValueError('Source image too small')
        ART_DIR.mkdir(parents=True,exist_ok=True)
        output=ART_DIR/(prefix+'.webp')
        im.save(output,'WEBP',quality=82,method=6)
        return output.relative_to(ROOT).as_posix(),hashlib.sha256(output.read_bytes()).hexdigest()

def artist_works():
    worklist=[];omitted=[]
    for object_id in MET_IDS:
        url=f'https://collectionapi.metmuseum.org/public/collection/v1/objects/{object_id}'
        try:
            p=get_json(url)
            artist=str(p.get('artistDisplayName',''))
            if not p.get('isPublicDomain') or not p.get('primaryImageSmall') or not any(a.lower() in artist.lower() for a in ['Monet','van Gogh']):
                omitted.append({'institution':'The Met','id':object_id,'reason':'not-public-domain-or-no-image-or-artist-mismatch'});continue
            asset=p['primaryImageSmall']
            if not asset.startswith('https://images.metmuseum.org/'):
                raise ValueError('unexpected image host')
            img,digest=save_verified_image(get_image(asset),'met-'+str(object_id))
            colors=image_colors(ROOT/img)
            if len(colors)!=6:
                omitted.append({'institution':'The Met','id':object_id,'reason':'not-six-colors'});continue
            is_monet='monet' in artist.lower()
            worklist.append({'id':'artist-met-'+str(object_id),'name':('莫奈' if is_monet else '梵高')+' · '+str(p.get('title'))[:32],
                'colors':colors,'source':ARTIST_SOURCE,'sourceUrl':p['objectURL'],'license':'The Met Open Access / Public Domain',
                'artist':'Claude Monet' if is_monet else 'Vincent van Gogh',
                'country':'法国' if is_monet else '荷兰','region':'欧洲绘画','cultureLabel':'法国绘画' if is_monet else '荷兰绘画',
                'description':'基于大都会艺术博物馆标记为公共领域的作品图像取色，非馆方官方色卡。',
                'artwork':{'institution':'The Metropolitan Museum of Art','workId':str(object_id),'accession':p.get('accessionNumber'),
                    'title':p.get('title'),'url':p['objectURL'],'imagePath':img,'imageSha256':digest,
                    'license':'Public Domain','rightsPolicy':'https://www.metmuseum.org/about-the-met/policies-and-documents/open-access',
                    'date':p.get('objectDate'),'artistName':artist,'derivation':'Pillow computed six sRGB samples of the CC0/Public Domain artwork image'}})
        except Exception as e:
            omitted.append({'institution':'The Met','id':object_id,'reason':type(e).__name__+': '+str(e)[:130]})
        time.sleep(.3)
    for object_id in AIC_IDS:
        try:
            data=get_json('https://api.artic.edu/api/v1/artworks/'+str(object_id)+'?fields=id,title,artist_display,is_public_domain,image_id,date_display,place_of_origin,credit_line')
            art=data.get('data') or {}
            artist=str(art.get('artist_display') or '')
            if not art.get('is_public_domain') or not art.get('image_id') or 'Monet' not in artist:
                omitted.append({'institution':'Art Institute of Chicago','id':object_id,'reason':'no-public-domain-image-or-artist-mismatch'});continue
            base=data.get('config',{}).get('iiif_url') or 'https://www.artic.edu/iiif/2'
            if not base.startswith('https://www.artic.edu/iiif/2'):
                raise ValueError('unexpected IIIF host')
            asset=base.rstrip('/')+'/'+art['image_id']+'/full/620,/0/default.jpg'
            image_path,digest=save_verified_image(get_image(asset),'aic-'+str(object_id))
            colors=image_colors(ROOT/image_path)
            if len(colors)!=6:
                omitted.append({'institution':'Art Institute of Chicago','id':object_id,'reason':'not-six-colors'});continue
            url='https://www.artic.edu/artworks/'+str(object_id)
            worklist.append({'id':'artist-aic-'+str(object_id),'name':'莫奈 · '+str(art.get('title'))[:32],
                'colors':colors,'source':ARTIST_SOURCE,'sourceUrl':url,'license':'AIC Public Domain (API checked)',
                'artist':'Claude Monet','country':'法国','region':'欧洲绘画','cultureLabel':'法国绘画',
                'description':'基于芝加哥艺术博物馆官方 API 明确标记为公有领域的作品图像取色，非馆方官方色卡。',
                'artwork':{'institution':'Art Institute of Chicago','workId':str(object_id),'accession':object_id,
                    'title':art['title'],'url':url,'imagePath':image_path,'imageSha256':digest,
                    'license':'Public Domain','rightsPolicy':'https://www.artic.edu/image-licensing',
                    'date':art.get('date_display'),'artistName':artist,'derivation':'Pillow computed six sRGB samples of original open IIIF image'}})
        except Exception as e:
            omitted.append({'institution':'Art Institute of Chicago','id':object_id,'reason':type(e).__name__+': '+str(e)[:130]})
        time.sleep(.3)
    for accession in CMA_MONET_ACCESSIONS:
        try:
            p=get_json('https://openaccess-api.clevelandart.org/api/artworks/'+accession).get('data') or {}
            creator=' ; '.join(str(c.get('description') or '') for c in p.get('creators',[]))
            if p.get('share_license_status')!='CC0' or 'Claude Monet' not in creator:
                omitted.append({'institution':'Cleveland Museum of Art','id':accession,'reason':'not CC0 or wrong artist'});continue
            asset=(p.get('images') or {}).get('web',{}).get('url','')
            if not asset.startswith('https://openaccess-cdn.clevelandart.org/'):
                omitted.append({'institution':'Cleveland Museum of Art','id':accession,'reason':'no verified CDN image'});continue
            image_path,digest=save_verified_image(get_image(asset),'cma-monet-'+accession.replace('.','-'))
            colors=image_colors(ROOT/image_path)
            if len(colors)!=6:
                omitted.append({'institution':'Cleveland Museum of Art','id':accession,'reason':'less than six sampled colors'});continue
            title=str(p.get('title') or accession)
            museum_url='https://www.clevelandart.org/art/'+accession
            worklist.append({'id':'artist-cma-monet-'+accession.replace('.','-'),'name':'莫奈 · '+title[:32],
                'colors':colors,'source':ARTIST_SOURCE,'sourceUrl':museum_url,'license':'Cleveland Museum of Art CC0 (API checked)',
                'artist':'Claude Monet','country':'法国','region':'欧洲绘画','cultureLabel':'法国绘画',
                'description':'源自克利夫兰艺术博物馆逐件确认 CC0 的莫奈作品数字图像；非画家实物颜料或官方认证色卡。',
                'artwork':{'institution':'Cleveland Museum of Art','workId':str(p.get('id') or accession),'accession':p.get('accession_number') or accession,
                    'title':title,'url':museum_url,'imagePath':image_path,'imageSha256':digest,'license':'CC0',
                    'rightsPolicy':'https://www.clevelandart.org/open-access','date':p.get('creation_date'),
                    'artistName':'Claude Monet','derivation':'Digital RGB samples from CMA CC0 artwork photo; not physical artwork pigments'}})
        except Exception as e:
            omitted.append({'institution':'Cleveland Museum of Art','id':accession,'reason':type(e).__name__+': '+str(e)[:130]})
        time.sleep(.3)
    # Network outages must not erase already API-verified artwork and on-disk
    # image pairs. Preserve only provenanced entries with matching file hashes.
    if OUTPUT.is_file():
        prior=read_json(OUTPUT).get('schemes',[])
        current={s['id'] for s in worklist}
        for entry in prior:
            # Dedicated expansion worker owns artist-cma-expanded-* records.
            # Never restore them in the legacy painter source block, or a
            # second build double-counts 64 valid paintings.
            if (entry.get('source')!=ARTIST_SOURCE
                or entry.get('id') in current
                or str(entry.get('id','')).startswith('artist-cma-expanded-')):
                continue
            art=entry.get('artwork') or {}
            local=art.get('imagePath','')
            if not isinstance(local,str) or not re.fullmatch(r'assets/color-atlas/artworks/[A-Za-z0-9_.-]+\.webp',local):
                continue
            image=ROOT/local
            if (not image.is_file() or
                hashlib.sha256(image.read_bytes()).hexdigest()!=art.get('imageSha256') or
                art.get('license') not in ('CC0','Public Domain') or
                not str(art.get('rightsPolicy','')).startswith('https://')):
                continue
            worklist.append(entry)
            omitted.append({'institution':art.get('institution'),'id':art.get('workId'),'reason':'Reused previously verified local image and provenance after API failure'})
    print('ARTISTS',json.dumps({'verified':len(worklist),'missed':omitted},ensure_ascii=False))
    return worklist,omitted

# These are explicitly contemporary proposals by Lihuaji, not swatches from paintings.
STYLE_BASES=[
 ('莫兰迪式 · 雾灰陶罐','莫兰迪式（原创）',['#C6BFB2','#AAA79D','#8E988E','#D6CAC0','#A49A91','#777F78']),
 ('莫兰迪式 · 雾蓝静物','莫兰迪式（原创）',['#D7D4C8','#ACBCC0','#879EA3','#C2B7AF','#B2AAA0','#647981']),
 ('莫兰迪式 · 暖砂影子','莫兰迪式（原创）',['#DBD1C4','#C3ADA0','#B99B91','#8B8578','#B4B7A2','#727773']),
 ('莫兰迪式 · 旧玫瑰','莫兰迪式（原创）',['#E0D5CC','#CBAEA7','#B98F90','#A9ADA1','#8E9999','#79726F']),
 ('莫兰迪式 · 鼠尾草','莫兰迪式（原创）',['#E1DCCD','#C2C5B0','#A7B49E','#9B9890','#867F77','#67726A']),
 ('莫兰迪式 · 静谧紫灰','莫兰迪式（原创）',['#DBD5D5','#C0B4BC','#AC9FAF','#989B9E','#B7B7A6','#777885']),
 ('印象派灵感 · 水光绿蓝','印象派灵感（原创）',['#E8E6C6','#BACFBA','#86B4AD','#648CA1','#B5A8BD','#D2AABC']),
 ('印象派灵感 · 午后花园','印象派灵感（原创）',['#F3E2B6','#D6C781','#92AC79','#6C91A6','#C2B4CE','#E1A89C']),
 ('印象派灵感 · 湖岸倒影','印象派灵感（原创）',['#EEE1D4','#B7D3CF','#77A5B8','#778E9A','#ACB4D0','#D1B0AA']),
 ('印象派灵感 · 夏日草地','印象派灵感（原创）',['#FFF0C2','#D7D4A6','#99B9A8','#5F94A4','#BC9DAF','#EAC1AA']),
 ('后印象派灵感 · 蓝与金','后印象派灵感（原创）',['#F2CA47','#DB982E','#B36B2C','#264F87','#3B72A2','#F2E8C5']),
 ('后印象派灵感 · 黄夜群星','后印象派灵感（原创）',['#ECD763','#E4AA3B','#A36F42','#1F4378','#476DA2','#A2ADC8']),
 ('后印象派灵感 · 花田','后印象派灵感（原创）',['#E0BC39','#C87E35','#B2504D','#558C69','#426D9F','#F0D7A2']),
 ('后印象派灵感 · 暖橙天空','后印象派灵感（原创）',['#F1D484','#ED994F','#BB664B','#5D799C','#3A577E','#D7CFBB']),
 ('浮世绘灵感 · 靛蓝与朱','日本木版画灵感（原创）',['#F0E2C2','#D5B48C','#415D87','#243F6D','#B84D42','#E1C47C']),
 ('浮世绘灵感 · 山海','日本木版画灵感（原创）',['#E5D8B5','#A7C1C0','#5D92A5','#37627E','#CE7652','#E9B56E']),
 ('浮世绘灵感 · 夜樱','日本木版画灵感（原创）',['#EDE4DA','#D4AEAA','#B96B74','#384F67','#243F4E','#A8AA98']),
 ('装饰艺术灵感 · 墨金翡翠','装饰艺术灵感（原创）',['#132C2D','#286D64','#8FBA9D','#D4B36B','#F5E7C8','#704C47']),
 ('装饰艺术灵感 · 青铜玻璃','装饰艺术灵感（原创）',['#123D47','#427B80','#A0B6AB','#B99B66','#E7DBC3','#6F544E']),
 ('波斯织锦灵感 · 钴蓝金红','波斯纹样灵感（原创）',['#163C69','#335F87','#D8B86C','#A94C49','#C77857','#F1DFBC']),
 ('波斯织锦灵感 · 石榴蔓草','波斯纹样灵感（原创）',['#243D60','#B34752','#C9815E','#BCA66E','#607D66','#E3D9B5']),
 ('印度织物灵感 · 茜红松绿','南亚织物灵感（原创）',['#B84256','#E0A44B','#D6CF80','#1A7D77','#506185','#F0DABB']),
 ('地中海陶艺灵感 · 蓝赭','地中海陶艺灵感（原创）',['#F3E3C8','#B3C7C4','#567E9D','#315978','#B46F4F','#D1A96E']),
 ('北欧自然灵感 · 冷杉暮色','北欧自然色灵感（原创）',['#D5DBD1','#ADB9AD','#7C998E','#4D6C67','#55627B','#C6AB91'])
]
def style_schemes():
    out=[]
    for i,(name,style,hexes) in enumerate(STYLE_BASES):
        assert len(hexes)==6 and all(re.fullmatch('#[A-Fa-f0-9]{6}',v) for v in hexes)
        out.append({'id':'style-original-'+str(i+1),'name':name,
            'colors':[c.upper() for c in hexes],'source':STYLE_SOURCE,'sourceUrl':'https://github.com/yzou6525-ai/lihuaji/blob/main/docs/color-atlas/WORLD-SOURCES.md',
            'license':'Original Lihuaji editorial palette proposal','styleFamily':style,'artist':'','region':'跨文化现代设计',
            'cultureLabel':'灵感式原创配色','country':'',
            'description':'梨花季原创数字搭配，参考艺术流派或审美特征；不是相关艺术家作品取样，也不代表官方认证色。'})
    return out

def main():
    cultural,audit=audit_and_cultural()
    artist,errors=artist_works()
    styles=style_schemes()
    previous={s['id']:s for s in read_json(OUTPUT).get('schemes',[])} if OUTPUT.exists() else {}
    expanded_artists,discovery_errors=expand_cma_artists(
        get_json,get_image,save_verified_image,image_colors,ROOT,
        already_ids={str(s.get('artwork',{}).get('workId')) for s in artist})
    # Transient official API outages must not delete previously verified images.
    expanded_ids={s['id'] for s in expanded_artists}
    for row in previous.values():
        if not str(row.get('id','')).startswith('artist-cma-expanded-') or row['id'] in expanded_ids:
            continue
        art=row.get('artwork') or {}
        local=str(art.get('imagePath') or '')
        path=ROOT/local
        if (re.fullmatch(r'assets/color-atlas/artworks/cma-expanded-[0-9]+[.]webp',local)
            and path.is_file()
            and art.get('license')=='CC0'
            and art.get('imageSha256')==hashlib.sha256(path.read_bytes()).hexdigest()):
            expanded_artists.append(row)
    expanded_artists.sort(key=lambda s:(s['artist'],s['id']))
    new_styles=expand_styles(len(styles))
    # Preserve every existing numeric palette index. New additions are appended.
    schemes=artist+cultural+styles+expanded_artists+new_styles
    artist_all=artist+expanded_artists
    styles_all=styles+new_styles
    allids=[x['id'] for x in schemes]
    assert len(allids)==len(set(allids))
    assert all(len(x['colors'])==6 for x in schemes)
    # Global motif discovery is linked to A/B by explicitly broad cultural
    # neighborhoods. These are editorial browsing suggestions, not an
    # assertion that any artist painted this motif or belongs to this period.
    culture_countries={
        '中国传统':('中国',),'东亚邻邦':('日本','韩国'),
        '南亚织绣':('印度',),'波斯与西亚':('伊朗','土耳其'),
        '埃及与地中海':('埃及','希腊','意大利'),
        '东南亚织绣':('印度尼西亚','越南','柬埔寨','泰国'),
        '欧洲与其他传统':('意大利','法国','荷兰','英国','德国','西班牙','奥地利','挪威'),
        '中亚与丝路':('伊朗','中国'),
        '藏地与喜马拉雅':('中国','印度')
    }
    connections=[]
    for region,countries in culture_countries.items():
        related_artists=sorted({s['artist'] for s in artist_all
            if s.get('country') in countries})
        related_styles=[s['id'] for s in styles_all
            if any(country in str(s.get('culturalContext') or '')
                   for country in countries)]
        connections.append({
            'region':region,'artistNames':related_artists,
            'styleIds':related_styles,'cultureCount':sum(1 for x in cultural if x['region']==region),
            'notice':'当代跨文化浏览索引；不构成作品作者、流派、创作年代或历史影响关系的鉴定。'
        })
    regional={x['region']:x for x in connections}
    for scheme in cultural:
        link=regional.get(scheme.get('region'))
        if link:
            scheme['relatedArtistNames']=link['artistNames']
            scheme['relatedStyleIds']=link['styleIds']
            scheme['crossLinkNote']='按文化地区的当代编辑性推荐，不是馆方的作者或风格归属。'
    colors=[]
    for scheme in schemes:
        for i,color in enumerate(scheme['colors']):
            colors.append({'id':scheme['id']+'-'+str(i+1),'name':scheme['name'][:27]+' · '+str(i+1),
                'hex':color,'group':scheme.get('cultureLabel') or scheme.get('region') or '',
                'source':scheme['source'],'sourceUrl':scheme['sourceUrl'],
                'license':scheme['license'],'schemeId':scheme['id'],'region':scheme.get('region',''),
                'country':scheme.get('country',''),'artist':scheme.get('artist','')})
    result={'version':'2026-10-20','notice':'世界文化馆藏和艺术家方案来自逐件确认公有领域或 CC0 的图像；配色由梨花季算法提取。艺术风格提案是原创搭配，不是画家作品的原色证据。屏幕RGB不等于真实绣线色号。',
        'stats':{'schemeCount':len(schemes),'culturalSchemes':len(cultural),'artistSchemes':len(artist_all),'originalStyleSchemes':len(styles_all),'artistCount':len({s['artist'] for s in artist_all}),
           'colorEntries':len(colors),'uniqueHex':len({x['hex'] for x in colors})},
        'artistAcquisition':{'attemptedMetIds':MET_IDS,'attemptedAicIds':AIC_IDS,'attemptedCmaMonet':CMA_MONET_ACCESSIONS,'cmaDiscoveryCandidates':len(CANDIDATES),'newVerifiedArtistWorks':len(expanded_artists),'skipped':errors+discovery_errors},
        'auditSummary':audit,
        'culturalDiscovery':{'type':'editorial-regional-browsing','regions':connections,'sourceOfTruth':'Existing museum artifact and official artist image data','notice':'地域层级的探索推荐不是画家作者归属、文物国籍或历史影响关系鉴定'},
        'sources':[{'name':'The Met Open Access','url':'https://www.metmuseum.org/about-the-met/policies-and-documents/open-access'},
                   {'name':'Art Institute of Chicago API','url':'https://api.artic.edu/docs/'},
                   {'name':'Cleveland Museum of Art Open Access','url':'https://www.clevelandart.org/open-access'}],
        'schemes':schemes,'colors':colors}
    OUTPUT.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    # A/B/C hand-off: human-verifiable per-artist national and period coverage,
    # art style breadth, and cultural motif browsing counts.
    roster=[]
    for key in sorted({s['artist'] for s in artist_all}):
        artworks=[s for s in artist_all if s['artist']==key]
        first=artworks[0]
        roster.append({
            'name':key,'label':first.get('artistLabel') or key,
            'country':first.get('artistCountry') or first.get('country') or '未注明',
            'era':first.get('era') or '以逐件馆藏创作时间为准',
            'style':first.get('styleFamily') or '馆藏作品',
            'workCount':len(artworks),
            'examples':[{'title':s['artwork'].get('title'), 'url':s['sourceUrl'],
                'license':s['artwork'].get('license'),'imagePath':s['artwork'].get('imagePath')}
                for s in artworks[:2]]
        })
    countries=collections.Counter(p['country'] for p in roster)
    eras=collections.Counter(p['era'] for p in roster)
    historical_styles=collections.Counter(p['style'] for p in roster)
    style_regions=collections.Counter(s.get('culturalContext') or '未特别标注' for s in styles_all)
    coverage={'generatedAt':'2026-10-20','method':'Derived from verified artwork references and separately labeled editorial country/style indexing',
        'notice':'画家国家和艺术风格分类用于本项目导航，具体作品版权、作者与年代以每件馆方记录为准。',
        'artists':roster,'countryGroups':dict(countries),'eraGroups':dict(eras),
        'artistStyleGroups':dict(historical_styles),'styleCulturalGroups':dict(style_regions),
        'stylePaletteCount':len(styles_all),'culturalMotifCount':len(cultural),
        'culturalRegions':connections,
        'manualReview':'Review visual variety, original picture condition and exact creator roles individually before labeling professional artistic approval'}
    (ROOT/'docs/color-atlas/artist-world-coverage.json').write_text(
        json.dumps(coverage,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('ARTIST-COVERAGE',json.dumps({'artists':len(roster),
        'countries':dict(countries),'eras':dict(eras),
        'styles':dict(historical_styles)},ensure_ascii=False))
    rows=[{'name':x['name'],'colors':x['colors'],'source':'Open image digital extraction' if x['source']!=STYLE_SOURCE else 'Original editorial art-inspired palette'} for x in schemes]
    MODULE.write_text('// Generated by scripts/build-world-color-atlas.py. Do not edit manually.\n'
                      '// Licensed-source artwork sampling + original, NON-official artist-style proposals.\n'
                      'export const worldPalettes = '+json.dumps(rows,ensure_ascii=False,indent=1)+';\n',encoding='utf-8')
    print('WORLD-ATLAS',json.dumps(result['stats'],ensure_ascii=False))
    if len(cultural)<80:
        raise RuntimeError('Too few verified new cultural artwork palettes: '+str(len(cultural)))
    if len(styles)!=24 or len(new_styles)!=len(GLOBAL_STYLE_BASES):
        raise RuntimeError('Style palette count mismatch')
    if len({s['artist'] for s in artist_all})<12:
        raise RuntimeError('Too few individually verified real painters for worldwide artist index')
    if len({s.get('country') for s in artist_all if s.get('country')})<5:
        raise RuntimeError('Insufficient national variety for worldwide artist index')
if __name__=='__main__':
    main()
