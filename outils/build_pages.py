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
# compteur « 01 — 09 » retiré
rep('<style id="echelle-typo">','<style id="tm-lisible">.tm{isolation:isolate}.tm::before{content:"";position:absolute;z-index:-1;inset:-90px -70px -60px;pointer-events:none;background:radial-gradient(ellipse at 50% 62%,rgba(10,6,16,.82) 0%,rgba(10,6,16,.6) 45%,rgba(10,6,16,0) 75%)}.tm h3,.tm .role,.tm p{text-shadow:0 1px 14px rgba(8,4,14,.7)}.tm .role{color:#c9a8f5}.tm p{color:#f1eaf6!important}</style><style id="echelle-typo">')
rep("pn.innerHTML='<b>'+String(i+1).padStart(2,'0')+'</b> — '+String(ps.length).padStart(2,'0')+' &nbsp; '+ps[i].dataset.name;","pn.textContent=ps[i].dataset.name;")
rep('<span id="pnum"><b>01</b> — 09 &nbsp; Ouverture</span>','<span id="pnum">Ouverture</span>')
# présentation d'Axel
rep("Derrière la caméra, au montage vidéo et au code pour votre site internet. Il rend la stratégie visible !","DJ depuis plus de 10 ans, l’événementiel, il le côtoie et le connaît. Derrière la caméra, au montage vidéo et au code de ton site internet, il rend la stratégie visible !")
# « Voir nos réalisations » -> page de toutes les fiches ; la flèche du panneau aussi
rep('<a class="btn" href="#realisations">Voir nos réalisations</a>','<a class="btn" href="realisations.html">Voir nos réalisations</a>')
rep('<a class="arrow" href="etude-de-cas.html?p=1">Nos projets</a>','<a class="arrow" href="realisations.html">Toutes nos réalisations</a>')
# parcours : les avis juste après les résultats
a=s.find('<section class="p p6" id="avis"'); b=s.find('</section>',a)+len('</section>')
assert a>0
blk=s[a:b]; s=s[:a]+s[b:]
k=s.find('<section class="p p3" id="expertises"'); assert k>0
s=s[:k]+blk+'\n\n    '+s[k:]
# pas de pop-up
import re as _re
s,_n=_re.subn(r'<div class="pop" id="pop".*?</div>\n','',s,count=1,flags=_re.S)
assert _n==1
s=s.replace("if(!seen)setTimeout(popShow,5*60*1000);","")
head,body=skeleton(s)
doc=f'<!doctype html>\n<html lang="fr"><head>\n{SEO}{LDJSON}\n{head}</head><body>\n{body}\n</body></html>\n'
open(OUT+'/index.html','w',encoding='utf-8').write(doc)

# ---------- étude de cas ----------
t=open(V3+'/etude-de-cas.html',encoding='utf-8').read()
t=common(t)
old="nums:[['2','éditions','mai et octobre 2026'],['+…','visiteurs','chiffre à fournir'],['+…','de vues','chiffre à fournir']],"
assert old in t
t=t.replace(old,"nums:[['2','éditions','mai et octobre 2026']],")
t=t.replace('<div class="mbar"><a href="#">Appeler</a><a href="#">WhatsApp</a>',f'<div class="mbar"><a href="{TEL}">Appeler</a><a href="{WA}" target="_blank" rel="noopener">WhatsApp</a>')
# fiches : en-tête plus compact (le contenu suit tout de suite) et bloc d'action en violet (comme la Méthode)
FICHE_CSS='''.cta{margin:16px 12px;border-radius:28px;background:radial-gradient(110% 95% at 88% 8%,#5a2a8a 0%,#33175a 42%,#1b0e30 100%);--ln:rgba(243,238,246,.22);--mu:#cdbcdd}
.cta .lab{color:#e3d5ee}
footer{border-top:0}
.hx+.gal{padding-top:72px}
@media (max-width:760px){.hx+.gal{padding-top:44px}}
/* sans chiffres clés : le récit (besoin / action / résultat) prend leur place dans l'en-tête */
.hx .story.in-hero{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:32px;padding:0;border:0}
.hx .story.in-hero>div{padding:18px 20px;border-radius:12px;background:rgba(20,14,26,.55);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid rgba(243,238,246,.12)}
.hx .story.in-hero .lab{margin:0 0 8px}
.hx .story.in-hero h2{font-size:15px;line-height:1.4;font-weight:500;margin:0}
@media (max-width:760px){.hx .story.in-hero{grid-template-columns:1fr;gap:8px;margin-top:24px}.hx .story.in-hero>div{padding:14px 16px}.hx .story.in-hero h2{font-size:14px}}
'''
old_story="$('story').innerHTML=d.story.map(function(x){return '<div class=\"rv\"><p class=\"lab\">'+x[0]+'</p><h2>'+x[1]+'</h2></div>'}).join('');"
assert old_story in t
t=t.replace(old_story,old_story+"if(!d.nums.length){var sy=$('story');sy.className='story in-hero';$('nums').parentNode.appendChild(sy)}",1)
assert '</style><style id="vague3"></style></head>' in t
t=t.replace('</style><style id="vague3"></style></head>',FICHE_CSS+'</style><style id="vague3"></style></head>',1)
# la barre « Réalisations » des pages projet mène à la liste ; lien « tous les projets » dans le sélecteur
t=t.replace('<a class="on" href="./#realisations" aria-current="page">Réalisations</a>','<a class="on" href="realisations.html" aria-current="page">Réalisations</a>')
assert '<span class="lab">Projets</span>' in t
t=t.replace('<span class="lab">Projets</span>','<a class="all" href="realisations.html">← Tous les projets</a>')
head,body=skeleton(t)
seo2=SEO.replace('<link rel="canonical" href="https://neopure-studio.fr/">','<link rel="canonical" href="https://neopure-studio.fr/etude-de-cas.html">').replace('<title>Neopure — Agence com\' &amp; événementiel à Montpellier</title>','<title>Nos réalisations — Neopure</title>')
doc=f'<!doctype html>\n<html lang="fr"><head>\n{seo2}{head}</head><body>\n{body}\n</body></html>\n'
open(OUT+'/etude-de-cas.html','w',encoding='utf-8').write(doc)

# ---------- page « Toutes nos réalisations » (même gabarit que les fiches) ----------
r=doc
r=r.replace('<title>Nos réalisations — Neopure</title>','<title>Nos réalisations — Neopure, agence com\' &amp; événementiel à Montpellier</title>')
r=r.replace('https://neopure-studio.fr/etude-de-cas.html','https://neopure-studio.fr/realisations.html')
r=r.replace('<meta name="description" content="Agence de communication et d\'événementiel à Montpellier : réseaux sociaux, photo &amp; vidéo, sites web, DJ, team building. Réserve un appel gratuit.">','<meta name="description" content="Toutes les réalisations de Neopure : restaurants, loisirs, hôtellerie, événementiel. Découvre les projets et les résultats obtenus pour nos clients à Montpellier et dans le sud.">')
a=r.find('<main>'); b=r.find('</main>')+len('</main>')
MAIN='''<main>
  <section class="w lst" aria-label="Toutes nos réalisations">
    <nav class="back" aria-label="Retour"><a href="./">← Retour au site</a><span>/</span><b>Réalisations</b></nav>
    <p class="lab rv">Nos réalisations</p>
    <h1 class="disp rv">Des projets,<br><em class="gr">des résultats</em><i class="dt"></i></h1>
    <p class="lead rv">Choisis un projet pour voir ce qu'on a fait, et ce que ça a changé pour nos clients.</p>
    <div class="others"><div class="row" id="others"></div></div>
  </section>
</main>'''
r=r[:a]+MAIN+r[b:]
# script : remplace le rendu d'une fiche par le rendu de la liste
i0=r.find("var i=Math.max(0,Math.min(P.length-1")
i1=r.find("var io=new IntersectionObserver")
assert i0>0 and i1>i0
LISTJS="""var $=function(id){return document.getElementById(id)};
document.title='Nos réalisations — Neopure';
var th=function(x){return x.media.poster||x.media.img};
$('others').innerHTML=P.map(function(x){return '<a class="oc rv" data-name="'+x.client+'" data-slug="'+x.slug+'" href="etude-de-cas.html?p='+x.slug+'"><span class="thw"><span class="th" style="background-image:url('+th(x)+')"></span></span><span class="tx"><span><span class="lab">'+x.cat.replace('Nos résultats · ','')+'</span><span class="disp" style="display:block">'+x.title.replace('<br>',' ')+'</span></span><span class="arrow">Voir le projet</span></span></a>'}).join('');
"""
r=r[:i0]+LISTJS+r[i1:]
# styles propres à la liste
r=r.replace('</style><style id="vague3"></style></head>','''.lst{padding-top:32px;padding-bottom:64px}
.lst .back{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--mu);margin-bottom:28px}
.lst .back a{display:inline-flex;align-items:center;padding:7px 14px;border:1px solid var(--ln);border-radius:999px;color:var(--tx);font-weight:500;transition:border-color .3s}
.lst .back a:hover{border-color:rgba(243,238,246,.5)}
.lst .back b{color:var(--tx);font-weight:500}
.lst .disp{font-size:44px;line-height:1.05;margin:10px 0 0}
.lst .lead{max-width:520px;margin-top:14px;font-size:16px}
.lst .others{border:0;padding:36px 0 0}
.lst .others .row{grid-template-columns:repeat(3,1fr);gap:36px 24px;margin-top:0}
.lst .oc .tx{display:block;padding-top:14px}
.lst .oc .disp{font-size:26px;margin-top:6px}
.lst .oc .arrow{display:inline-block;margin-top:12px;white-space:nowrap}
.pick a.all{color:var(--tx);border-color:rgba(243,238,246,.3);padding:6px 16px;margin-right:10px}
@media (max-width:1100px){.lst .others .row{grid-template-columns:repeat(2,1fr)}}
@media (max-width:760px){.lst{padding-top:20px;padding-bottom:48px}.lst .disp{font-size:34px}.lst .oc .disp{font-size:24px}.lst .others .row{grid-template-columns:1fr;gap:28px}}
</style><style id="vague3"></style></head>''',1)
# la barre : « Réalisations » est la page courante ; le logo et « Accueil » ramènent au site
open(OUT+'/realisations.html','w',encoding='utf-8').write(r)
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
src=bo[:i]
def sub(old,new):
    global src
    assert src.count(old)==1,old
    src=src.replace(old,new)
# textes dans .sv (expertises) et conteneurs flex/grid : appliqués aussi au chargement
sub("    if(el.closest('.sv'))return false;","    ")
sub("var dp=getComputedStyle(el).display;if(el!==ed&&/flex|grid/.test(dp))return false;","")
# le bouton « Mettre en ligne » n'est pas un élément éditable
src=src.replace("closest('.bo-bar,","closest('.np-pub,.bo-bar,")
# accepte les fichiers du site, et affiche les nouveaux fichiers tout de suite (avant le redéploiement)
sub("/^(https:\\/\\/|\\/_blob\\/)/.test(u)","/^(https:\\/\\/|\\/_blob\\/|assets\\/edits\\/)/.test(u)")
sub("want=e&&e.t===kind?e.u:base;","want=e&&e.t===kind?LOC(e.u):base;")
sub("var tag=type==='video'?'VIDEO':'IMG',s=el.__boSwap;","url=LOC(url);var tag=type==='video'?'VIDEO':'IMG',s=el.__boSwap;")
sub("    w.setAttribute('data-thumb',th);","    th=LOC(th);v=LOC(v);imgs=imgs.split(',').map(LOC).join(',');\n    w.setAttribute('data-thumb',th);")
sub("if(u)p.src=u;","if(u)p.src=LOC(u);")
tail="""  obs.observe(document.body,OBS);
  document.head.appendChild(css);
  var DATA=__DATA__;
  var LOCAL={};function LOC(u){return LOCAL[u]||u}
  var REPO='theovoneuw-cell/neopure',FILE='pages/edits-data.json';
  function loadData(d){
    var u=function(x){return typeof x==='string'&&(okUrl(x)||/^assets\\/[\\w\\/.\\-]+$/.test(x))?x:''};
    CM={};TM={};MM={};
    (d.cards||[]).forEach(function(c){CM[c.k]={thumb:u(c.thumb),mode:c.mode,video:u(c.video),photos:(c.photos||[]).map(u).filter(Boolean)}});
    (d.texts||[]).forEach(function(p){if(p&&typeof p[0]==='string'&&typeof p[1]==='string')TM[norm(p[0])]=clean(p[1])});
    (d.media||[]).forEach(function(p){if(p&&typeof p[0]==='string'&&okUrl(p[1]))MM[p[0]]={u:p[1],t:p[2]==='video'?'video':'image'}});
    applyCards();all();
  }
  loadData(DATA);window.npEdits=all;window.npData=DATA;
  /* Éditeur : réservé à l'adresse ?edit (puis mémorisé sur cet ordinateur ; ?edit=0 pour le quitter). */
  var EDIT=false;try{
    if(/[?&]edit=0(&|$)/.test(location.search))localStorage.removeItem('npEdit');
    else if(/[?&]edit(=1)?(&|$)/.test(location.search))localStorage.setItem('npEdit','1');
    EDIT=localStorage.getItem('npEdit')==='1';
  }catch(e){}
  if(!EDIT)return;
  function tok(){var t=null;try{t=localStorage.getItem('npGh')}catch(e){}
    if(!t){t=(prompt('Éditeur Neopure : colle ton jeton d’accès GitHub (une seule fois sur cet ordinateur).')||'').trim();if(t)try{localStorage.setItem('npGh',t)}catch(e){}}
    return t}
  function gh(path,opt){opt=opt||{};var t=tok();if(!t)return Promise.reject({code:'pas de jeton'});
    opt.headers={Authorization:'Bearer '+t,Accept:'application/vnd.github+json'};
    return fetch('https://api.github.com/repos/'+REPO+'/contents/'+path,opt).then(function(r){
      if(r.status===401||r.status===403){try{localStorage.removeItem('npGh')}catch(e){}throw {code:'jeton refusé'}}
      return r})}
  function b64(s){return btoa(unescape(encodeURIComponent(s)))}
  var DRAFT='brouillon/edits-draft.json',pubObj=null,draftObj=null,pubBtn=null,disBtn=null,pubMsg=null;
  function readJson(file){return gh(file+'?ref=main&t='+Date.now()).then(function(r){if(r.status===404)return null;if(!r.ok)throw {code:'lecture GitHub '+r.status};return r.json()}).then(function(j){return j&&{sha:j.sha,data:JSON.parse(decodeURIComponent(escape(atob(j.content.replace(/\\n/g,'')))))}})}
  function putJson(file,obj,sha,msg){var body={message:msg,content:b64(JSON.stringify(obj,null,1)),branch:'main'};if(sha)body.sha=sha;
    return gh(file,{method:'PUT',body:JSON.stringify(body)}).then(function(r){if(!r.ok)throw {code:'écriture GitHub '+r.status}})}
  function pending(){return JSON.stringify(draftObj)!==JSON.stringify(pubObj)}
  function refreshPub(msg){if(!pubBtn)return;var n=pending();pubBtn.disabled=!n;disBtn.disabled=!n;pubBtn.textContent=n?'Mettre en ligne':'Rien à publier';pubMsg.textContent=msg||(n?'Modifications en attente (visibles seulement par toi)':'')}
  /* Les modifications vont d'abord dans un brouillon ; « Mettre en ligne » les publie. */
  function store(key){return {set:function(d){return readJson(DRAFT).then(function(cur){var o=cur?cur.data:JSON.parse(JSON.stringify(pubObj));o[key]=d.m;
      return putJson(DRAFT,o,cur&&cur.sha,'Brouillon depuis le site ('+key+')').then(function(){draftObj=o;refreshPub()})})}}}
  function publish(){if(!pending()||!confirm('Mettre en ligne les modifications ? Elles seront visibles sur le site dans environ 1 minute.'))return;
    pubBtn.disabled=true;pubMsg.textContent='Mise en ligne…';
    readJson(FILE).then(function(cur){return putJson(FILE,draftObj,cur&&cur.sha,'Mise en ligne depuis l’éditeur')}).then(function(){pubObj=JSON.parse(JSON.stringify(draftObj));refreshPub('Mis en ligne ✓ Visible dans environ 1 minute (jusqu’à 10 min selon le cache).')},function(e){pubMsg.textContent='Échec de la mise en ligne ('+(e&&e.code||'erreur')+')';pubBtn.disabled=false})}
  function discard(){if(!pending()||!confirm('Abandonner les modifications en attente et revenir à la version en ligne ?'))return;
    readJson(DRAFT).then(function(cur){return cur?putJson(DRAFT,pubObj,cur.sha,'Brouillon abandonné'):null}).then(function(){draftObj=JSON.parse(JSON.stringify(pubObj));loadData(draftObj);refreshPub('Brouillon abandonné.')},function(e){pubMsg.textContent='Échec ('+(e&&e.code||'erreur')+')'})}
  function addPubUi(){
    var w=document.createElement('div');w.style.cssText='position:fixed;left:24px;bottom:24px;z-index:2147483200;display:flex;gap:8px;align-items:center;flex-wrap:wrap;font:500 12px G,-apple-system,sans-serif;color:#f3eef6';
    function mk(t,bg,fg){var b=document.createElement('button');b.type='button';b.textContent=t;b.style.cssText='font:600 13px G,-apple-system,sans-serif;border:1px solid rgba(243,238,246,.3);border-radius:999px;padding:10px 16px;cursor:pointer;background:'+bg+';color:'+fg;b.addEventListener('mouseenter',function(){if(!b.disabled)b.style.opacity='.85'});b.addEventListener('mouseleave',function(){b.style.opacity='1'});return b}
    pubBtn=mk('Rien à publier','#35F2F2','#0e0a12');disBtn=mk('Abandonner','rgba(21,16,25,.9)','#f3eef6');pubMsg=document.createElement('span');pubMsg.style.cssText='background:rgba(21,16,25,.9);border-radius:999px;padding:8px 12px';
    pubBtn.onclick=publish;disBtn.onclick=discard;
    var st0=document.createElement('style');st0.textContent='.np-pub button:disabled{opacity:.4;cursor:default}';document.head.appendChild(st0);w.className='np-pub';
    w.appendChild(pubBtn);w.appendChild(disBtn);w.appendChild(pubMsg);document.body.appendChild(w);refreshPub()}
  DT=store('texts');DM=store('media');DC=store('cards');
  ASSETS={upload:function(f){return new Promise(function(res,rej){var fr=new FileReader();fr.onerror=function(){rej({code:'lecture du fichier'})};
    fr.onload=function(){var name='assets/edits/'+Date.now().toString(36)+'-'+f.name.replace(/[^\\w.\\-]/g,'_');
      gh(name,{method:'PUT',body:JSON.stringify({message:'Ajout média '+f.name,content:String(fr.result).split(',')[1],branch:'main'})})
      .then(function(r){if(!r.ok)throw {code:'envoi GitHub '+r.status};LOCAL[name]=URL.createObjectURL(f);res({url:name})}).catch(rej)};
    fr.readAsDataURL(f)})}};
  readJson(FILE).then(function(pub){pubObj=pub.data;return readJson(DRAFT)}).then(function(dr){draftObj=dr?dr.data:JSON.parse(JSON.stringify(pubObj));loadData(draftObj);document.body.appendChild(bar);addButton();addPubUi()},function(e){alert('Éditeur indisponible : '+(e&&e.code||'erreur'))});
})();
"""
open(ROOT+'/outils/edits.template.js','w',encoding='utf-8').write('/* Contenus de la maquette + éditeur (?edit). Les données viennent de pages/edits-data.json au build. */\n'+src+tail)
dj=OUT+'/edits-data.json'
if not os.path.exists(dj):
    json.dump({'cards':D['cards'],'texts':D['texts'],'media':D['media']},open(dj,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
for f in ['index.html','etude-de-cas.html','realisations.html']:
    t=open(OUT+'/'+f,encoding='utf-8').read()
    old='if(k<1)requestAnimationFrame(f)})(t0)}'
    if old in t: t=t.replace(old,'if(k<1)requestAnimationFrame(f);else if(window.npEdits)window.npEdits()})(t0)}')
    extra=''
    if f=='realisations.html': extra='<script>(function(){var c=(window.npData&&window.npData.cards)||[];c.forEach(function(x){var m=/p=(\\d+)/.exec(x.k);if(!m||!x.thumb)return;var el=document.querySelector(\'.oc[data-slug="\'+m[1]+\'"] .th\');if(el)el.style.backgroundImage=\'url("\'+x.thumb+\'")\'})})()</script>'
    t=t.replace('</body></html>','<script src="edits.js?v=20261203"></script>\n'+extra+'\n</body></html>')
    open(OUT+'/'+f,'w',encoding='utf-8').write(t)
print('edits ok')
