import re, os, html
V3='/Users/axel/Projects/neopure-maquettes/v3'
ROOT='/Users/axel/Projects/neopure-studio'
OUT=ROOT+'/pages'
BLOBS='/private/tmp/claude-501/s/666899717418/scratchpad/blobs'
os.makedirs(OUT,exist_ok=True)
KEY='de041b10-0e6f-4af2-9778-652bf8a60ac8'
IG='https://www.instagram.com/neopure_com/'; WA='https://wa.me/33611670705'; TEL='tel:+33611670705'; MAIL='mailto:neopurecom@gmail.com'

SEO='''<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Neopure — Agence com' &amp; événementiel à Montpellier</title>
<meta name="description" content="Agence de communication et d'événementiel à Montpellier : réseaux sociaux, photo &amp; vidéo, sites web, DJ, team building. Réserve un appel gratuit.">
<meta name="author" content="Neopure"><meta name="robots" content="index, follow"><meta name="theme-color" content="#0e0a12">
<link rel="canonical" href="https://neopure-studio.fr/">
<meta property="og:type" content="website"><meta property="og:locale" content="fr_FR"><meta property="og:site_name" content="Neopure">
<meta property="og:title" content="Neopure — Agence de communication &amp; événementiel à Montpellier">
<meta property="og:description" content="La Com' &amp; L'Event : on fait briller ta marque sur les réseaux et on orchestre tes événements de A à Z.">
<meta property="og:url" content="https://neopure-studio.fr/">
<meta property="og:image" content="https://neopure-studio.fr/assets/brand/og-neopure-com.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="assets/brand/Logo_N_Degrade_SF.png"><link rel="apple-touch-icon" href="assets/brand/Logo_N_Degrade_SF.png">
'''
LD=open('/Users/axel/Projects/neopure-studio/archive/ancien-index.njk',encoding='utf-8').read()
a=LD.find('<script type="application/ld+json">'); b=LD.find('</script>',a)+9
LDJSON=LD[a:b]

def split(s):
    i=s.find('<body>')
    head=s[len('<!doctype html><html><head>') if s.startswith('<!doctype html><html><head>') else s.find('<head>')+6:i] if i>0 else ''
    return s

def strip_head_seo(s):
    s=re.sub(r'<meta charset=[^>]*>|<meta charset="utf-8">','',s)
    s=re.sub(r'<meta name="?viewport"?[^>]*>','',s)
    s=re.sub(r'<title>[^<]*</title>','',s)
    return s

def common(s):
    # back-office + outils de présentation
    s=re.sub(r'<script>\s*/\* Back-office de la maquette.*?</script>','',s,flags=re.S)
    k=s.find('<div class="demo"')
    if k>=0:
        e=s.find('<script',k); s=s[:k]+s[e:]
    s=re.sub(r"<script>\s*\(function\(\)\{var b=document\.getElementById\('demo-m'\).*?</script>",'',s,flags=re.S)
    assert 'id="demo"' not in s and 'Back-office' not in s and 'claude.use' not in s, 'reste de l\'outillage'
    return s

def skeleton(s,title_extra=None):
    s=strip_head_seo(s)
    # fragment : tout ce qui précède <body> est la tête
    if s.startswith('<!doctype html><html><head>'):
        i=s.find('<body>'); head=s[len('<!doctype html><html><head>'):i]; body=s[i+6:]
    else:
        i=s.find('<head>'); j=s.find('</head>'); k=s.find('<body>')
        head=s[i+6:j]; body=s[k+6:]
        body=body.replace('</body></html>','')
    body=body.replace('</body>','').replace('</html>','')
    return head,body

# ---------- accueil ----------
s=open(V3+'/index.html',encoding='utf-8').read()
s=common(s)
# liens réels
def rep(old,new,cnt=1):
    global s
    assert s.count(old)>=1,old
    s=s.replace(old,new)
rep('<a href="#" aria-label="Instagram">',f'<a href="{IG}" target="_blank" rel="noopener" aria-label="Instagram">')
rep('<a href="#" aria-label="WhatsApp">',f'<a href="{WA}" target="_blank" rel="noopener" aria-label="WhatsApp">')
rep('<a href="#"><small>Rendez-vous</small>','<a href="https://tr.ee/_5jvWVf3BX" target="_blank" rel="noopener"><small>Rendez-vous</small>')
rep('<a href="#"><small>WhatsApp</small>06 11 67 07 05',f'<a href="{WA}" target="_blank" rel="noopener"><small>WhatsApp</small>06 11 67 07 05')
rep('<a href="#"><small>E-mail</small><span class="fx">contact@neopure-studio.fr</span>',f'<a href="{MAIL}"><small>E-mail</small><span>neopurecom@gmail.com</span>')
rep('<a href="#">Instagram',f'<a href="{IG}" target="_blank" rel="noopener">Instagram')
rep('<a href="#">WhatsApp</a><a href="#">06 11 67 07 05',f'<a href="{WA}" target="_blank" rel="noopener">WhatsApp</a><a href="{TEL}">06 11 67 07 05')
rep('<a href="#">Mentions légales</a><a href="#">Confidentialité</a><a href="#">CGV</a>','<a href="legales.html#mentions">Mentions légales</a><a href="legales.html#confidentialite">Confidentialité</a><a href="legales.html#cgv">CGV</a><a href="legales.html#cookies">Cookies</a>')
rep('<div class="mbar"><a href="#">Appeler</a><a href="#">WhatsApp</a>',f'<div class="mbar"><a href="{TEL}">Appeler</a><a href="{WA}" target="_blank" rel="noopener">WhatsApp</a>')

# formulaire : envoi réel (Web3Forms, repli Formsubmit)
old="""      var bt=fm.querySelector('.btn');bt.disabled=true;bt.firstChild?bt.firstChild.nodeValue='Envoi':bt.textContent='Envoi';
      setTimeout(function(){fm.hidden=true;fd.hidden=false;fd.focus({preventScroll:true})},700);});}"""
assert old in s
new="""      var bt=fm.querySelector('.btn');bt.disabled=true;var lab=bt.textContent;bt.textContent='Envoi…';
      var needs=[].filter.call(fm.querySelectorAll('.chips button[aria-pressed="true"]'),function(x){return 1}).map(function(x){return x.textContent.trim()}).join(', ');
      var v=function(n){var el=fm.querySelector('[name="'+n+'"]');return el?el.value.trim():''};
      var data={nom:v('nom'),email:v('email'),entreprise:v('entreprise'),telephone:v('tel'),besoin:needs,message:v('message')};
      var fa=new FormData();fa.append('access_key','%KEY%');fa.append('subject','Nouveau message depuis le site Neopure');fa.append('from_name','Site Neopure');
      Object.keys(data).forEach(function(k){if(data[k])fa.append(k,data[k])});
      function okShow(){fm.hidden=true;fd.hidden=false;fd.focus({preventScroll:true})}
      function fail(){bt.disabled=false;bt.textContent=lab;var er=document.getElementById('f-err');if(!er){er=document.createElement('p');er.id='f-err';er.setAttribute('role','alert');er.style.cssText='color:#ff9db0;font-size:14px;margin:12px 0 0';fm.appendChild(er)}er.innerHTML='Oups, l\\u2019envoi a échoué. Écris-nous à <a href="mailto:neopurecom@gmail.com" style="text-decoration:underline">neopurecom@gmail.com</a> ou sur WhatsApp.'}
      fetch('https://api.web3forms.com/submit',{method:'POST',headers:{Accept:'application/json'},body:fa}).then(function(r){return r.json()}).then(function(d){if(!d.success)throw 0;okShow()})
      .catch(function(){var fb=new FormData();Object.keys(data).forEach(function(k){if(data[k])fb.append(k,data[k])});fb.append('_subject','Nouveau message depuis le site Neopure');fb.append('_captcha','false');
        return fetch('https://formsubmit.co/ajax/neopurecom@gmail.com',{method:'POST',headers:{Accept:'application/json'},body:fb}).then(function(r){return r.json().catch(function(){return {}}).then(function(d){if(!r.ok||String(d.success)==='false')throw 0;okShow()})})})
      .catch(fail);});}""".replace('%KEY%',KEY)
s=s.replace(old,new)
head,body=skeleton(s)
doc=f'<!doctype html>\n<html lang="fr"><head>\n{SEO}{LDJSON}\n{head}</head><body>\n{body}\n</body></html>\n'
open(OUT+'/index.html','w',encoding='utf-8').write(doc)

# ---------- étude de cas ----------
t=open(V3+'/etude-de-cas.html',encoding='utf-8').read()
t=common(t)
t=t.replace('<div class="mbar"><a href="#">Appeler</a><a href="#">WhatsApp</a>',f'<div class="mbar"><a href="{TEL}">Appeler</a><a href="{WA}" target="_blank" rel="noopener">WhatsApp</a>')
head,body=skeleton(t)
seo2=SEO.replace('<link rel="canonical" href="https://neopure-studio.fr/">','<link rel="canonical" href="https://neopure-studio.fr/etude-de-cas.html">').replace('<title>Neopure — Agence com\' &amp; événementiel à Montpellier</title>','<title>Nos réalisations — Neopure</title>')
doc=f'<!doctype html>\n<html lang="fr"><head>\n{seo2}{head}</head><body>\n{body}\n</body></html>\n'
open(OUT+'/etude-de-cas.html','w',encoding='utf-8').write(doc)
print('ok')


# ---------- modifications faites dans le back-office de la maquette ----------
import json, hashlib, shutil
D=json.load(open(ROOT+'/outils/edits_data.json',encoding='utf-8'))
os.makedirs(ROOT+'/assets/edits',exist_ok=True)
def local(u):
    if not (isinstance(u,str) and u.startswith('/_blob/')): return u
    bid=u.split('/')[-1]; src=BLOBS+'/'+bid
    h=hashlib.sha1(open(src,'rb').read()).hexdigest()[:10]
    ext='mp4' if b'ftyp' in open(src,'rb').read(16) else 'jpg'
    dst='assets/edits/%s.%s'%(h,ext)
    if not os.path.exists(ROOT+'/'+dst): shutil.copy(src,ROOT+'/'+dst)
    return dst
for c in D['cards']:
    c['thumb']=local(c['thumb']); c['video']=local(c['video']); c['photos']=[local(x) for x in c['photos']]
for m in D['media']: m[1]=local(m[1])
bo=open(V3+'/bo.js',encoding='utf-8').read()
i=bo.find("  obs.observe(document.body,OBS);\n  if(!window.claude")
assert i>0
head_js=bo[:i]
for frag in ["    if(el.closest('.sv'))return false;","var dp=getComputedStyle(el).display;if(el!==ed&&/flex|grid/.test(dp))return false;"]:
    j=head_js.find(frag); assert j>=0,frag
    k=head_js.find('\n',j) if frag.startswith('    if') else j+len(frag)
    head_js=head_js[:j]+head_js[k:]
bo=head_js+bo[i:]
i=len(head_js)
tail="""  obs.observe(document.body,OBS);
  document.head.appendChild(css);
  var DATA=%s;
  var u=function(x){return typeof x==='string'?x:''};
  DATA.cards.forEach(function(c){CM[c.k]={thumb:u(c.thumb),mode:c.mode,video:u(c.video),photos:c.photos.map(u).filter(Boolean)}});
  DATA.texts.forEach(function(p){TM[norm(p[0])]=clean(p[1])});
  DATA.media.forEach(function(p){MM[p[0]]={u:p[1],t:p[2]==='video'?'video':'image'}});
  applyCards();all();window.npEdits=all;
})();
""" % json.dumps({'cards':D['cards'],'texts':D['texts'],'media':D['media']},ensure_ascii=False)
js='/* Contenus validés dans la maquette (textes, photos, vidéos, cartes Réalisations) : appliqués sur les pages. */\n'+bo[:i]+tail
open(OUT+'/edits.js','w',encoding='utf-8').write(js)
for f in ['index.html','etude-de-cas.html']:
    t=open(OUT+'/'+f,encoding='utf-8').read()
    old='if(k<1)requestAnimationFrame(f)})(t0)}'
    if old in t: t=t.replace(old,'if(k<1)requestAnimationFrame(f);else if(window.npEdits)window.npEdits()})(t0)}')
    t=t.replace('</body></html>','<script src="edits.js?v=20261203"></script>\n</body></html>')
    open(OUT+'/'+f,'w',encoding='utf-8').write(t)
print('edits ok')
