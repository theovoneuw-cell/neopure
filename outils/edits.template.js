/* Contenus de la maquette + éditeur (?edit). Les données viennent de pages/edits-data.json au build. */
/* Back-office de la maquette : réservé aux éditeurs du lien (Axel, Charlène).
   - Textes et titres : clic sur un texte → édition sur place (Entrée valide, Échap annule).
   - Photos et vidéos : clic sur un visuel → choix d'un fichier, envoyé dans l'artifact (assets).
   Les modifications sont deux tables partagées (db : edits/texts et edits/media), clé = contenu d'origine,
   appliquées à chaque ouverture pour tous les visiteurs connectés. « Tout remettre » revient à l'original. */
(function(){
  var TM={}, MM={}, CM={}, DC=null, ASSETS=null, DT=null, DM=null, on=false, ed=null, edOrig=null, sel=null, q=Promise.resolve();
  var INL=/^(B|I|EM|STRONG|SPAN|BR|SMALL|SUP|SUB|U|MARK)$/, SKIP=/^(SCRIPT|STYLE|SVG|VIDEO|IMG|INPUT|TEXTAREA|SELECT|OPTION|IFRAME|CANVAS|TEMPLATE)$/;
  var MEDIA='img,video,source,[style*="url("],[data-bo-nobg]';

  // ---------- utilitaires
  function norm(h){return (h||'').replace(/\s+/g,' ').trim()}
  function key(v){if(!v)return null;try{var p=new URL(v,location.href).pathname,i=p.lastIndexOf('/assets/');return i<0?null:p.slice(i+8)}catch(e){return null}}
  function bgUrl(el){var m=/url\((["']?)([^"')]+)\1\)/.exec(el.getAttribute('style')||'');return m?m[2]:null}
  function okUrl(u){return typeof u==='string'&&/^(https:\/\/|\/_blob\/|assets\/edits\/)/.test(u)}
  function clean(html){ // seules les balises de mise en forme simples passent
    var t=document.createElement('template');t.innerHTML=html;
    (function walk(n){
      Array.prototype.slice.call(n.childNodes).forEach(function(c){
        if(c.nodeType===3)return;
        if(c.nodeType!==1||!INL.test(c.tagName)){
          if(c.nodeType===1&&/^(DIV|P)$/.test(c.tagName)&&c.previousSibling){n.insertBefore(document.createElement('br'),c)}
          if(c.nodeType===1){walk(c);while(c.firstChild)n.insertBefore(c.firstChild,c)}
          n.removeChild(c);return;
        }
        var k=(c.getAttribute('class')||'').split(/\s+/).filter(function(x){return /^[a-z][\w-]{0,30}$/i.test(x)&&!/^bo-/.test(x)}).join(' ');
        Array.prototype.slice.call(c.attributes).forEach(function(a){c.removeAttribute(a.name)});
        if(k)c.setAttribute('class',k);
        walk(c);
      });
    })(t.content);
    // Chrome insère des espaces insécables en tapant : ils bloquent les retours à la ligne et décalent le texte
    return norm(t.innerHTML.replace(/&nbsp;|\u00a0/g,' ')).replace(/ ?(<br>) ?/g,'$1').replace(/(<br>)+$/,'');
  }
  function textual(el){ // un bloc de texte : du texte, et seulement des enfants « en ligne »
    if(!el||el.nodeType!==1||SKIP.test(el.tagName)||el.isContentEditable&&el!==ed)return false;
    if(el.closest('.np-pub,.bo-bar,.demo,.bo-btn'))return false;
     // services : modifiés par la fenêtre « Expertises » (un lien ne se laisse pas éditer proprement)
     // conteneur flex/grid : le texte saisi sauterait de place
    if(el.querySelector('img,video,picture,svg,[style*="url("]'))return false; // une carte avec visuel n'est pas un texte
    var has=false;
    for(var c=el.firstChild;c;c=c.nextSibling){
      if(c.nodeType===3){if(/\S/.test(c.data))has=true}
      else if(c.nodeType===1){if(!INL.test(c.tagName))return false;if(/\S/.test(c.textContent))has=true}
    }
    return has;
  }
  function block(el){ // remonte jusqu'au plus grand bloc de texte
    var best=null;
    for(var i=0;el&&el!==document.body&&i<8;i++,el=el.parentElement){if(textual(el))best=el;else if(best)break}
    return best;
  }

  // ---------- application des modifications (observateur coupé pendant nos propres écritures)
  var obs=new MutationObserver(onMut), OBS={subtree:true,childList:true,attributes:true,attributeFilter:['src','style','poster']};
  function quiet(fn){obs.disconnect();try{fn()}finally{obs.observe(document.body,OBS)}}
  function ent(k){return k&&MM[k]||null}
  function fixAttr(el,a,kind){ // remplacement de même nature (photo par photo, vidéo par vidéo)
    var img=a!=='bg',cur=img?el.getAttribute(a):bgUrl(el);if(!cur)return;
    var o=el.getAttribute('data-bo-o-'+a);
    if(o!==null&&cur!==el.getAttribute('data-bo-r-'+a))o=null; // la page a changé le visuel elle-même
    var base=o!==null?o:cur,e=ent(key(base)),want=e&&e.t===kind?LOC(e.u):base;
    if(want!==cur){if(img)el.setAttribute(a,want);else el.style.backgroundImage='url("'+want+'")'}
    if(want!==base){el.setAttribute('data-bo-o-'+a,base);el.setAttribute('data-bo-r-'+a,img?want:bgUrl(el))}
    else{el.removeAttribute('data-bo-o-'+a);el.removeAttribute('data-bo-r-'+a)}
    if(el.tagName==='SOURCE'&&want!==cur&&el.parentNode&&el.parentNode.load)el.parentNode.load();
  }
  var CP=['position','top','right','bottom','left','width','height','max-width','max-height','object-fit','object-position','border-radius','z-index','aspect-ratio','margin','grid-area','flex'];
  function swapIn(el,type,url,mode){ // remplacement de nature différente : on pose l'autre élément à la place
    url=LOC(url);var tag=type==='video'?'VIDEO':'IMG',s=el.__boSwap;
    if(s&&s.tagName!==tag){s.remove();s=null}
    if(!s){
      s=document.createElement(tag.toLowerCase());s.className='bo-swap';s.setAttribute('aria-hidden','true');s.alt='';
      if(tag==='VIDEO'){s.muted=true;s.loop=true;s.autoplay=true;s.playsInline=true;s.setAttribute('muted','');s.setAttribute('playsinline','');s.setAttribute('autoplay','');s.setAttribute('loop','')}
      if(mode==='child'){
        if(getComputedStyle(el).position==='static')el.style.position='relative';
        s.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit;pointer-events:none;display:block';
        el.insertBefore(s,el.firstChild);el.setAttribute('data-bo-nobg','');
      }else{
        var cs=getComputedStyle(el),css='display:block;object-fit:cover;opacity:1;visibility:visible;';
        CP.forEach(function(p){var v=cs.getPropertyValue(p);if(v&&v!=='auto'&&v!=='none'&&v!=='normal')css+=p+':'+v+';'});
        if(cs.position==='absolute'||cs.position==='fixed')css+='width:'+(el.style.width||'100%')+';height:'+(el.style.height||'100%')+';';
        s.style.cssText=css;el.parentNode.insertBefore(s,el.nextSibling);el.setAttribute('data-bo-hide','');
        if(el.tagName==='VIDEO'&&el.pause)el.pause();
      }
      el.__boSwap=s;
    }
    if(s.getAttribute('src')!==url){s.setAttribute('src',url);if(tag==='VIDEO'&&s.play)s.play().catch(function(){})}
  }
  function swapOut(el){
    if(el.__boSwap){el.__boSwap.remove();el.__boSwap=null}
    if(el.hasAttribute('data-bo-hide')){el.removeAttribute('data-bo-hide');if(el.tagName==='VIDEO'&&el.autoplay&&el.play)el.play().catch(function(){})}
    el.removeAttribute('data-bo-nobg');
  }
  function vsrc(v){var s=v.querySelector('source[src]');return s?(s.getAttribute('data-bo-o-src')||s.getAttribute('src')):(v.getAttribute('data-bo-o-src')||v.getAttribute('src'))}
  function fixMedia(el){
    if(el.classList&&el.classList.contains('bo-swap'))return;
    if(el.closest&&el.closest('.wk'))return; // cartes Réalisations : gérées par le panneau de carte
    var t=el.tagName,e;
    if(t==='IMG'){
      e=ent(key(el.getAttribute('data-bo-o-src')||el.getAttribute('src')));
      if(e&&e.t==='video')swapIn(el,'video',e.u,'replace');else swapOut(el);
      fixAttr(el,'src','image');
    }else if(t==='SOURCE'){fixAttr(el,'src','video');if(el.parentNode&&el.parentNode.tagName==='VIDEO')fixMedia(el.parentNode)}
    else if(t==='VIDEO'){
      e=ent(key(vsrc(el)));
      var hov=!!(el.closest('.im')&&el.closest('.im').querySelector('img:not(.bo-swap)'));
      if(e&&e.t==='image'&&hov){swapOut(el);el.setAttribute('data-bo-hide','');if(el.pause)el.pause()} // vidéo de survol remplacée par une photo : on garde la photo de la carte
      else if(e&&e.t==='image')swapIn(el,'image',e.u,'replace');else swapOut(el);
      if(el.hasAttribute('src'))fixAttr(el,'src','video');if(el.hasAttribute('poster'))fixAttr(el,'poster','image');
    }
    if(/url\(/.test(el.getAttribute('style')||'')||el.hasAttribute('data-bo-nobg')){
      e=ent(key(el.getAttribute('data-bo-o-bg')||bgUrl(el)));
      if(e&&e.t==='video')swapIn(el,'video',e.u,'child');else if(t!=='IMG'&&t!=='VIDEO')swapOut(el);
      fixAttr(el,'bg','image');
    }
  }
  function fixText(el){
    if(el===ed||(ed&&ed.contains(el)))return;
    var o=el.getAttribute('data-bo-t');
    if(o!==null){
      var v=TM[norm(o)];
      if(v!==undefined){if(norm(el.innerHTML)!==v)el.innerHTML=v}
      else{el.innerHTML=o;el.removeAttribute('data-bo-t')}
    }else if(textual(el)){
      var w=TM[norm(el.innerHTML)];
      if(w!==undefined){el.setAttribute('data-bo-t',el.innerHTML);el.innerHTML=w}
    }
  }
  function scan(root){
    if(root.nodeType!==1)return;
    if(root.matches(MEDIA))fixMedia(root);
    root.querySelectorAll(MEDIA).forEach(fixMedia);
    if(root.hasAttribute('data-bo-t')||textual(root))fixText(root);
    root.querySelectorAll('*').forEach(function(e){if(e.hasAttribute('data-bo-t')||textual(e))fixText(e)});
  }
  function all(){quiet(function(){scan(document.body)})}
  function onMut(ms){
    quiet(function(){
      ms.forEach(function(m){
        if(ed&&ed.contains(m.target))return;
        if(m.type==='attributes'){fixMedia(m.target);return}
        m.addedNodes.forEach(function(n){if(n.nodeType===1)scan(n)});
        var t=m.target;if(t.nodeType===1&&(t.hasAttribute('data-bo-t')||textual(t)))fixText(t);
      });
    });
  }

  // ---------- interface
  var css=document.createElement('style');
  css.textContent='body.bo-on .bo-hov{outline:2px dashed #35F2F2!important;outline-offset:2px;cursor:pointer!important}'+
  'body.bo-on .bo-hov.bo-m{outline-style:solid;outline-width:3px;outline-offset:-3px;cursor:copy!important}'+
  '[contenteditable].bo-ed{outline:2px solid #35F2F2!important;outline-offset:3px;cursor:text!important;caret-color:#35F2F2}'+
  'body.bo-on .rail-t{animation-play-state:paused!important}'+
  '.bo-bar{position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:2147483000;display:none;align-items:center;gap:8px 10px;flex-wrap:wrap;justify-content:center;width:max-content;max-width:calc(100vw - 24px);'+
  'background:rgba(14,10,18,.94);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border:1px solid rgba(53,242,242,.5);border-radius:16px;padding:10px 14px;font:500 13px G,-apple-system,sans-serif;color:#f3eef6;box-shadow:0 10px 40px rgba(0,0,0,.5)}'+
  'body.bo-on .bo-bar{display:flex}.bo-bar b{color:#35F2F2;font-weight:600}.bo-bar small{color:#a49aac;font-size:12px}'+
  '.bo-bar button{font:500 12px G,-apple-system,sans-serif;color:#f3eef6;background:rgba(243,238,246,.06);border:1px solid rgba(243,238,246,.25);border-radius:999px;padding:7px 12px;cursor:pointer}'+
  '.bo-pn{position:fixed;inset:0;z-index:2147483100;display:flex;align-items:center;justify-content:center;background:rgba(6,4,8,.6);font:500 13px G,-apple-system,sans-serif;color:#f3eef6}'+
  '.bo-pn>div{width:min(460px,calc(100vw - 24px));max-height:calc(100vh - 40px);overflow:auto;background:#151019;border:1px solid rgba(53,242,242,.45);border-radius:18px;padding:20px 22px;box-shadow:0 20px 60px rgba(0,0,0,.6)}'+
  '.bo-pn h3{margin:0 0 4px;font-size:17px;font-weight:700}.bo-pn h4{margin:18px 0 8px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#a49aac;font-weight:600}'+
  '.bo-pn .bo-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.bo-pn .bo-pv{width:90px;height:120px;border-radius:8px;object-fit:cover;background:#0e0a12;border:1px solid rgba(243,238,246,.15);flex:none}'+
  '.bo-pn .bo-pv.bo-wide{width:200px;height:112px}.bo-pn .bo-grid{display:flex;gap:8px;flex-wrap:wrap}.bo-pn .bo-th{position:relative}.bo-pn .bo-th img{width:64px;height:86px;object-fit:cover;border-radius:6px;display:block}'+
  '.bo-pn .bo-th button{position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;padding:0;font-size:13px;line-height:1;background:#0e0a12}'+
  '.bo-pn button,.bo-pn label.bo-f{font:500 12px G,-apple-system,sans-serif;color:#f3eef6;background:rgba(243,238,246,.06);border:1px solid rgba(243,238,246,.25);border-radius:999px;padding:7px 12px;cursor:pointer}'+
  '.bo-pn label.bo-f{position:relative;overflow:hidden;display:inline-flex;background:#35F2F2;color:#0e0a12;border-color:#35F2F2;font-weight:600}'+
  '.bo-pn label.bo-f input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:0}'+
  '.bo-pn .bo-seg{display:inline-flex;border:1px solid rgba(243,238,246,.25);border-radius:999px;overflow:hidden}.bo-pn .bo-seg button{border:0;border-radius:0;background:none}.bo-pn .bo-seg button.bo-on{background:#f3eef6;color:#0e0a12}'+
  '.bo-pn .bo-ft{display:flex;justify-content:space-between;gap:8px;margin-top:22px}.bo-pn .bo-st{color:#35F2F2;font-size:12px;min-height:16px;margin-top:10px}.bo-pn .bo-mu{color:#a49aac;font-size:12px}'+
  '[data-bo-hide]{display:none!important}[data-bo-nobg]{background-image:none!important}'+
  '.bo-bar button.pri{background:#35F2F2;color:#0e0a12;border-color:#35F2F2}.bo-bar [hidden]{display:none!important}'+
  '.bo-btn.bo-solo{position:fixed;right:12px;top:78px;z-index:2147483000;font:500 12px G,-apple-system,sans-serif;color:#0e0a12;background:#35F2F2;border:0;border-radius:999px;padding:9px 14px;cursor:pointer}';
  var bar=document.createElement('div');bar.className='bo-bar';bar.setAttribute('role','toolbar');
  bar.innerHTML='<b>Back-office</b><span class="bo-msg"></span>'+
    '<button type="button" class="pri bo-ok" hidden>Valider</button><button type="button" class="bo-cancel" hidden>Annuler</button>'+
    
    '<button type="button" class="bo-undo" hidden>Remettre l’original</button>'+
    '<button type="button" class="bo-av" hidden>Avis Google</button><button type="button" class="bo-sv" hidden>Expertises</button><button type="button" class="bo-reset">Tout remettre</button><button type="button" class="bo-quit">Terminer</button><small class="bo-st"></small>';
  function $(s){return bar.querySelector(s)}
  function show(s,v){$(s).hidden=!v}
  function st(t){$('.bo-st').textContent=t||''}
  function count(){var n=Object.keys(TM).length+Object.keys(MM).length+Object.keys(CM).length;return n?n+' modification'+(n>1?'s':''):''}
  function idle(){
    $('.bo-msg').textContent='Clique sur un texte, une photo ou une vidéo.';
    ['.bo-ok','.bo-cancel','.bo-undo'].forEach(function(s){show(s,false)});
    sel=null;st(count());
  }

  // enregistrement : une écriture à la fois par document
  function save(which){
    var doc=which==='t'?DT:which==='c'?DC:DM,src=which==='t'?TM:which==='c'?CM:MM;
    var data=which==='c'?{m:Object.keys(CM).map(function(k){var c=CM[k];return {k:k,thumb:c.thumb||'',mode:c.mode,video:c.video||'',photos:c.photos||[]}})}
      :{m:Object.keys(src).map(function(k){var v=src[k];return typeof v==='object'?[k,v.u,v.t]:[k,v]})};
    st('Enregistrement…');
    q=q.then(function(){return doc.set(data)}).then(function(){st('Enregistré · '+count())},function(e){st('Échec de l’enregistrement ('+(e&&e.code||'erreur')+')')});
    return q;
  }

  // ----- textes
  function startText(el,x,y){
    stopText(false);
    ed=el;edOrig=el.getAttribute('data-bo-t');if(edOrig===null)edOrig=el.innerHTML;
    el.setAttribute('contenteditable','true');el.classList.add('bo-ed');el.focus();
    try{var r=document.caretRangeFromPoint&&document.caretRangeFromPoint(x,y);if(r&&el.contains(r.startContainer)){var s=getSelection();s.removeAllRanges();s.addRange(r)}}catch(e){}
    $('.bo-msg').textContent='Entrée : valider · Échap : annuler';
    show('.bo-ok',true);show('.bo-cancel',true);show('.bo-undo',el.hasAttribute('data-bo-t'));
  }
  function stopText(keep){
    if(!ed)return;
    var el=ed,o=edOrig,k=norm(o),v=clean(el.innerHTML);
    ed=null;el.removeAttribute('contenteditable');el.classList.remove('bo-ed');
    if(keep&&v!==norm(o)&&v!==TM[k]){
      if(!v){quiet(function(){el.innerHTML=TM[k]!==undefined?TM[k]:o});idle();return}
      quiet(function(){if(!el.hasAttribute('data-bo-t'))el.setAttribute('data-bo-t',o)});
      TM[k]=v;all();save('t');
    }else{quiet(function(){el.innerHTML=TM[k]!==undefined?TM[k]:o;if(TM[k]===undefined)el.removeAttribute('data-bo-t')})}
    idle();
  }
  function undoText(){
    if(!ed)return;var k=norm(edOrig),el=ed;ed=null;el.removeAttribute('contenteditable');el.classList.remove('bo-ed');
    if(TM[k]!==undefined){delete TM[k];all();save('t')}else quiet(function(){el.innerHTML=edOrig});
    idle();
  }

  // ----- visuels
  function mediaOf(el){
    for(var i=0;el&&el!==document.body&&i<6;i++,el=el.parentElement){
      if(el.closest('.np-pub,.bo-bar,.demo,.bo-btn'))return null;
      if(el.classList.contains('bo-swap')){ // visuel déjà remplacé par l'autre nature : on remonte à l'emplacement d'origine
        var o=el.previousElementSibling&&el.previousElementSibling.__boSwap===el?el.previousElementSibling:el.parentNode;
        if(o.tagName==='IMG')return {el:o,a:'src',kind:'image'};
        if(o.tagName==='VIDEO')return vidOf(o);
        return {el:o,a:'bg',kind:'image'};
      }
      if(el.tagName==='IMG'&&key(el.getAttribute('data-bo-o-src')||el.getAttribute('src')))return {el:el,a:'src',kind:'image'};
      if(el.tagName==='VIDEO')return vidOf(el);
      if(/url\(/.test(el.getAttribute('style')||'')&&key(el.getAttribute('data-bo-o-bg')||bgUrl(el)))return {el:el,a:'bg',kind:'image'};
      var c=el.querySelector&&el.querySelector(':scope > img, :scope > .im > img, :scope > video:not(.bo-swap), :scope > .bo-swap');
      if(c)return c.classList.contains('bo-swap')?mediaOf(c):c.tagName==='VIDEO'?vidOf(c):{el:c,a:'src',kind:'image'};
    }
    return null;
  }
  function mediaAt(t,x,y){ // visuel sous un calque transparent (ex. le fond du héros sous le bloc de texte)
    var m=mediaOf(t);if(m)return m;
    var l=document.elementsFromPoint?document.elementsFromPoint(x,y):[];
    for(var i=0;i<l.length;i++){var e=l[i];if(e.closest('.np-pub,.bo-bar,.demo,.bo-btn,.bo-pn'))continue;
      if(e.tagName==='IMG'||e.tagName==='VIDEO'||/url\(/.test(e.getAttribute('style')||'')){m=mediaOf(e);if(m)return m}}
    return null;
  }
  function vidOf(v){
    if(v.hasAttribute('src')&&key(v.getAttribute('data-bo-o-src')||v.getAttribute('src')))return {el:v,a:'src',kind:'video'};
    var s=v.querySelector('source[src]');if(s&&key(s.getAttribute('data-bo-o-src')||s.getAttribute('src')))return {el:s,a:'src',kind:'video'};
    return null;
  }
  function origOf(m){var o=m.el.getAttribute('data-bo-o-'+m.a);return o!==null?o:(m.a==='bg'?bgUrl(m.el):m.el.getAttribute(m.a))}
  // ----- panneau d'import
  var pn=null;
  function closePanel(){if(pn){pn.remove();pn=null}}
  function panel(title,sub){
    closePanel();stopText(true);
    pn=document.createElement('div');pn.className='bo-pn';pn.setAttribute('role','dialog');pn.setAttribute('aria-label',title);
    var box=document.createElement('div');pn.appendChild(box);
    var h=document.createElement('h3');h.textContent=title;box.appendChild(h);
    if(sub){var m=document.createElement('p');m.className='bo-mu';m.style.margin='0';m.textContent=sub;box.appendChild(m)}
    pn.addEventListener('click',function(e){if(e.target===pn)closePanel()});
    document.body.appendChild(pn);return box;
  }
  function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e}
  function fileBtn(label,accept,multiple,cb){
    var l=el('label','bo-f'),sp=el('span','',label),i=document.createElement('input');i.type='file';i.accept=accept;if(multiple)i.multiple=true;
    i.onclick=function(){i.value=''};i.onchange=function(){if(i.files&&i.files.length)cb(Array.prototype.slice.call(i.files))};
    l.appendChild(sp);l.appendChild(i);return l;
  }
  function preview(u,t,cls){
    var p;if(t==='video'){p=document.createElement('video');p.muted=true;p.loop=true;p.autoplay=true;p.playsInline=true;p.setAttribute('muted','')}else{p=document.createElement('img');p.alt=''}
    p.className='bo-pv'+(cls?' bo-'+cls:'');if(u)p.src=LOC(u);return p;
  }
  function shrink(f){ // photo redimensionnée (2400 px max, JPEG) avant l'envoi : les originaux font souvent plus de 20 Mo
    if(!/^image\/(jpeg|png|webp|heic|heif)$/.test(f.type)||f.size<1.5*1024*1024&&f.type!=='image/heic')return Promise.resolve(f);
    return new Promise(function(res){
      var u=URL.createObjectURL(f),im=new Image();
      im.onload=function(){
        var r=Math.min(1,2400/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
        c.width=Math.round(im.naturalWidth*r);c.height=Math.round(im.naturalHeight*r);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
        URL.revokeObjectURL(u);c.toBlob(function(b){res(b?new File([b],f.name.replace(/\.\w+$/,'')+'.jpg',{type:'image/jpeg'}):f)},'image/jpeg',.85);
      };
      im.onerror=function(){URL.revokeObjectURL(u);res(f)};im.src=u;
    });
  }
  function upload(files,stEl){ // envoie un ou plusieurs fichiers, renvoie leurs adresses
    var big=files.filter(function(f){return /^video\//.test(f.type)&&f.size>20*1024*1024});
    if(big.length){stEl.textContent='Vidéo trop lourde (20 Mo max) : '+big[0].name+'. Exporte-la plus légère (1080p, quelques secondes).';return Promise.reject({code:'size'})}
    stEl.textContent=files.length>1?'Envoi de '+files.length+' fichiers…':'Envoi…';
    return files.reduce(function(pr,f){return pr.then(function(acc){return shrink(f).then(function(x){if(x.size>20*1024*1024)throw {code:'trop lourd (20 Mo max)'};return ASSETS.upload(x)}).then(function(a){if(!okUrl(a.url))throw {code:'url'};acc.push({u:a.url,t:/^video\//.test(f.type)?'video':'image'});return acc})})},Promise.resolve([]))
      .then(function(r){stEl.textContent='Enregistré';return r},function(e){stEl.textContent='Envoi impossible ('+(e&&(e.code||e.message))+')';throw e});
  }

  // carte Réalisations : miniature + survol (vidéo, photos ou rien)
  function cardKey(w){return w.getAttribute('href')}
  function cardOrig(w){
    if(!w.hasAttribute('data-bo-o-card')){
      var img=w.querySelector('.im img');
      w.setAttribute('data-bo-o-card',JSON.stringify({thumb:w.getAttribute('data-thumb')||img.getAttribute('src'),v:w.getAttribute('data-v')||'',imgs:w.getAttribute('data-imgs')||''}));
    }
    return JSON.parse(w.getAttribute('data-bo-o-card'));
  }
  function cardState(w){
    var o=cardOrig(w),c=CM[cardKey(w)];if(c)return JSON.parse(JSON.stringify(c));
    var L=o.imgs.split(',').filter(Boolean);
    return {thumb:o.thumb,mode:o.v?'video':(L.length>1?'photos':'none'),video:o.v,photos:L.filter(function(x){return x!==o.thumb})};
  }
  function applyCard(w){
    var o=cardOrig(w),c=CM[cardKey(w)],th,v='',imgs='';
    if(c){th=c.thumb||o.thumb;if(c.mode==='video')v=c.video||'';if(c.mode==='photos')imgs=[th].concat(c.photos||[]).join(',')}
    else{th=o.thumb;v=o.v;imgs=o.imgs}
    th=LOC(th);v=LOC(v);imgs=imgs.split(',').map(LOC).join(',');
    w.setAttribute('data-thumb',th);
    if(v)w.setAttribute('data-v',v);else w.removeAttribute('data-v');
    if(imgs)w.setAttribute('data-imgs',imgs);else w.removeAttribute('data-imgs');
    w.dispatchEvent(new Event('bo:card'));
  }
  function applyCards(){quiet(function(){document.querySelectorAll('.wk[href]').forEach(applyCard)})}
  function openCard(w){
    var name=(w.querySelector('.cap')&&w.querySelector('.cap').firstChild.textContent||'').trim();
    var s=cardState(w),box=panel('Carte · '+name,'Les changements sont enregistrés tout de suite.'),stEl=el('div','bo-st');
    function commit(){CM[cardKey(w)]=s;applyCards();save('c');draw()}
    var body=el('div');box.appendChild(body);
    function draw(){
      body.innerHTML='';
      body.appendChild(el('h4','','Miniature'));
      var r1=el('div','bo-row');r1.appendChild(preview(s.thumb,'image'));
      r1.appendChild(fileBtn('Changer la miniature','image/*',false,function(f){upload(f,stEl).then(function(a){s.thumb=a[0].u;commit()})}));
      body.appendChild(r1);
      body.appendChild(el('h4','','Au survol'));
      var seg=el('div','bo-seg');
      [['video','Vidéo'],['photos','Photos qui défilent'],['none','Rien']].forEach(function(m){
        var b=el('button',s.mode===m[0]?'bo-on':'',m[1]);b.type='button';b.onclick=function(){s.mode=m[0];commit()};seg.appendChild(b)});
      body.appendChild(seg);
      if(s.mode==='video'){
        var r2=el('div','bo-row');r2.style.marginTop='12px';
        if(s.video)r2.appendChild(preview(s.video,'video'));else r2.appendChild(el('span','bo-mu','Aucune vidéo pour l’instant.'));
        r2.appendChild(fileBtn(s.video?'Changer la vidéo':'Importer une vidéo','video/*',false,function(f){upload(f,stEl).then(function(a){s.video=a[0].u;commit()})}));
        body.appendChild(r2);
      }else if(s.mode==='photos'){
        var g=el('div','bo-grid');g.style.marginTop='12px';
        var t0=el('div','bo-th');t0.appendChild(preview(s.thumb,'image'));t0.title='La miniature ouvre le diaporama';g.appendChild(t0);
        (s.photos||[]).forEach(function(u,i){
          var t=el('div','bo-th');t.appendChild(preview(u,'image'));var x=el('button','','×');x.type='button';x.title='Retirer';
          x.onclick=function(){s.photos.splice(i,1);commit()};t.appendChild(x);g.appendChild(t)});
        body.appendChild(g);
        var r3=el('div','bo-row');r3.style.marginTop='10px';
        r3.appendChild(fileBtn('Ajouter des photos','image/*',true,function(f){upload(f,stEl).then(function(a){s.photos=(s.photos||[]).concat(a.map(function(x){return x.u}));commit()})}));
        r3.appendChild(el('span','bo-mu',(1+(s.photos||[]).length)+' photo'+((s.photos||[]).length?'s':'')+' dans le diaporama'));
        body.appendChild(r3);
      }
      body.appendChild(stEl);
      var ft=el('div','bo-ft'),rb=el('button','','Remettre l’original'),cb=el('button','','Fermer');rb.type=cb.type='button';
      rb.disabled=!CM[cardKey(w)];rb.onclick=function(){delete CM[cardKey(w)];applyCards();save('c');s=cardState(w);draw()};
      cb.onclick=closePanel;cb.style.background='#f3eef6';cb.style.color='#0e0a12';ft.appendChild(rb);ft.appendChild(cb);body.appendChild(ft);
    }
    draw();
  }

  // visuel seul (photo, image de fond, vidéo) : remplacement par photo ou vidéo, miniature des vidéos
  function openMedia(m){
    var k=key(origOf(m));if(!k)return;
    var vel=m.el.tagName==='SOURCE'?m.el.parentNode:m.el,isV=vel.tagName==='VIDEO';
    var box=panel(isV?'Vidéo':'Photo',k.split('/').pop()),stEl=el('div','bo-st'),body=el('div');box.appendChild(body);
    function draw(){
      body.innerHTML='';
      var e=MM[k],cur=e?e:{u:origOf(m),t:m.kind};
      body.appendChild(el('h4','',isV?'Vidéo affichée':'Photo affichée'));
      var r1=el('div','bo-row');r1.appendChild(preview(cur.u,cur.t,'wide'));
      r1.appendChild(fileBtn('Remplacer (photo ou vidéo)','image/*,video/*',false,function(f){upload(f,stEl).then(function(a){MM[k]=a[0];all();save('m');draw()})}));
      body.appendChild(r1);
      var pa=isV&&(vel.getAttribute('data-bo-o-poster')||vel.getAttribute('poster')),pk=pa&&key(pa);
      if(pk&&(!e||e.t==='video')){
        body.appendChild(el('h4','','Miniature (avant lecture)'));
        var r2=el('div','bo-row');r2.appendChild(preview(MM[pk]?MM[pk].u:pa,'image','wide'));
        r2.appendChild(fileBtn('Changer la miniature','image/*',false,function(f){upload(f,stEl).then(function(a){MM[pk]=a[0];all();save('m');draw()})}));
        if(MM[pk]){var rp=el('button','','Miniature d’origine');rp.type='button';rp.onclick=function(){delete MM[pk];all();save('m');draw()};r2.appendChild(rp)}
        body.appendChild(r2);
      }
      body.appendChild(stEl);
      var ft=el('div','bo-ft'),rb=el('button','','Remettre l’original'),cb=el('button','','Fermer');rb.type=cb.type='button';
      rb.disabled=!MM[k];rb.onclick=function(){delete MM[k];all();save('m');draw()};
      cb.onclick=closePanel;cb.style.background='#f3eef6';cb.style.color='#0e0a12';ft.appendChild(rb);ft.appendChild(cb);body.appendChild(ft);
    }
    draw();
  }

  // ----- événements (sur window, en capture : avant les écouteurs de la page)
  ['pointerdown','mousedown','touchstart','click','dblclick'].forEach(function(t){
    window.addEventListener(t,function(e){
      if(!on||!e.target.closest||e.target.closest('.np-pub,.bo-bar,.bo-btn,.demo,.bo-pn'))return;
      if(ed&&ed.contains(e.target)){e.stopPropagation();return} // laisser placer le curseur
      e.stopPropagation();e.preventDefault();
      if(t!=='click')return;
      var w=e.target.closest('.wk[href]');if(w&&e.target.closest('.im')){openCard(w);return}
      var tx=block(e.target);
      if(tx){startText(tx,e.clientX,e.clientY);return}
      var m=mediaAt(e.target,e.clientX,e.clientY);if(m)openMedia(m);
    },{capture:true,passive:false});
  });
  window.addEventListener('keydown',function(e){
    if(!on)return;
    if(ed){
      e.stopPropagation();
      if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();stopText(true)}
      else if(e.key==='Escape'){e.preventDefault();stopText(false)}
      return;
    }
    if(e.key==='Escape'){if(pn)closePanel();else setOn(false)}
  },true);
  document.addEventListener('paste',function(e){
    if(!ed||!ed.contains(e.target))return;e.preventDefault();
    var t=(e.clipboardData||window.clipboardData).getData('text/plain');document.execCommand('insertText',false,t);
  },true);
  var hov=null;
  window.addEventListener('mouseover',function(e){
    if(!on)return;if(hov)hov.classList.remove('bo-hov','bo-m');hov=null;
    if(!e.target.closest||e.target.closest('.np-pub,.bo-bar,.bo-btn,.demo,.bo-pn')||ed&&ed.contains(e.target))return;
    var ci=e.target.closest('.wk[href] .im'),tx=ci?null:block(e.target),m=tx||ci?null:mediaAt(e.target,e.clientX,e.clientY);
    hov=tx||ci||(m&&(m.el.tagName==='SOURCE'?m.el.parentNode:m.el));if(hov){hov.classList.add('bo-hov');if(!tx)hov.classList.add('bo-m')}
  },true);
  $('.bo-ok').onclick=function(){stopText(true)};

  // ----- fenêtre « Avis Google » : modifier tous les avis, y compris ceux hors écran
  function setT(e,v){
    var o=e.getAttribute('data-bo-t');if(o===null)o=e.innerHTML;var k=norm(o);v=clean(v);
    if(!v||v===norm(o)){if(TM[k]!==undefined){delete TM[k];quiet(function(){e.innerHTML=o;e.removeAttribute('data-bo-t')})}return}
    if(v===TM[k])return;
    quiet(function(){if(!e.hasAttribute('data-bo-t'))e.setAttribute('data-bo-t',o)});TM[k]=v;
  }
  function openAvis(){
    var cards=[].slice.call(document.querySelectorAll('#avis .rc')).filter(function(c){return !c.closest('[aria-hidden="true"]')});
    var box=panel('Avis Google','Modifie le texte, le nom ou la mention de chaque avis, puis Enregistrer.');
    box.parentNode.firstChild.style.width='min(640px,calc(100vw - 24px))';
    var rows=[];
    cards.forEach(function(c,i){
      var p=c.querySelector('p'),fc=c.querySelector('figcaption'),b=fc&&fc.querySelector('b');
      if(!p||!fc)return;
      var nm=b?b.textContent:'',role=fc.textContent.replace(nm,'').replace(/^\s*·\s*/,'');
      box.appendChild(el('h4','','Avis '+(i+1)));
      var ta=document.createElement('textarea');ta.value=p.textContent;ta.rows=4;
      ta.style.cssText='width:100%;box-sizing:border-box;font:500 14px/1.45 G,-apple-system,sans-serif;color:#f3eef6;background:#0e0a12;border:1px solid rgba(243,238,246,.25);border-radius:10px;padding:10px 12px;resize:vertical';
      box.appendChild(ta);
      var r=el('div','bo-row');r.style.marginTop='8px';
      function inp(v,ph,w){var x=document.createElement('input');x.value=v;x.placeholder=ph;x.style.cssText='flex:'+w+';min-width:0;font:500 13px G,-apple-system,sans-serif;color:#f3eef6;background:#0e0a12;border:1px solid rgba(243,238,246,.25);border-radius:999px;padding:8px 12px';return x}
      var n=inp(nm,'Nom',1),ro=inp(role,'Mention (ex. Les Halles Éphémères)',2);r.appendChild(n);r.appendChild(ro);box.appendChild(r);
      rows.push({p:p,fc:fc,ta:ta,n:n,ro:ro});
    });
    var ft=el('div','bo-ft'),cancel=el('button','','Fermer'),ok=el('button','','Enregistrer');ok.style.cssText='background:#35F2F2;color:#0e0a12;border-color:#35F2F2;font-weight:600';
    cancel.onclick=closePanel;
    ok.onclick=function(){
      function esc(t){return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
      rows.forEach(function(x){
        setT(x.p,esc(x.ta.value.trim()));
        var nmv=x.n.value.trim(),rl=x.ro.value.trim();
        setT(x.fc,'<b>'+esc(nmv)+'</b>'+(rl?' · '+esc(rl):''));
      });
      all();save('t');closePanel();
    };
    ft.appendChild(cancel);ft.appendChild(ok);box.appendChild(ft);
  }
  if(document.getElementById('avis')){show('.bo-av',true)}$('.bo-av').onclick=openAvis;

  // ----- fenêtre « Expertises » : titres et descriptions des services
  function openSv(){
    var items=[].slice.call(document.querySelectorAll('.sv')).filter(function(a){return !a.closest('[aria-hidden="true"]')});
    var box=panel('Expertises','Modifie le titre et la description de chaque service, puis Enregistrer.');
    box.parentNode.firstChild.style.width='min(640px,calc(100vw - 24px))';
    var rows=[],lastCol=null;
    items.forEach(function(a,i){
      var t=a.querySelector('.sn-t'),d=a.querySelector('.sd');if(!t)return;
      var col=a.parentNode.querySelector('h3'),cn=col?col.firstElementChild.textContent:'';
      box.appendChild(el('h4','',(cn&&cn!==lastCol?cn+' · ':'')+'Service '+(i%4+1)));lastCol=cn;
      function inp(v,ph){var x=document.createElement('input');x.value=v;x.placeholder=ph;x.style.cssText='width:100%;box-sizing:border-box;margin-bottom:6px;font:600 14px G,-apple-system,sans-serif;color:#f3eef6;background:#0e0a12;border:1px solid rgba(243,238,246,.25);border-radius:10px;padding:9px 12px';return x}
      var ti=inp(t.textContent,'Titre');box.appendChild(ti);
      var de=document.createElement('textarea');de.value=d?d.textContent:'';de.rows=2;
      de.style.cssText='width:100%;box-sizing:border-box;font:500 14px/1.45 G,-apple-system,sans-serif;color:#f3eef6;background:#0e0a12;border:1px solid rgba(243,238,246,.25);border-radius:10px;padding:9px 12px;resize:vertical';
      box.appendChild(de);rows.push({t:t,d:d,ti:ti,de:de});
    });
    var ft=el('div','bo-ft'),cancel=el('button','','Fermer'),ok=el('button','','Enregistrer');ok.style.cssText='background:#35F2F2;color:#0e0a12;border-color:#35F2F2;font-weight:600';
    cancel.onclick=closePanel;
    ok.onclick=function(){
      function esc(x){return x.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
      rows.forEach(function(x){setT(x.t,esc(x.ti.value.trim()));if(x.d)setT(x.d,esc(x.de.value.trim()))});
      all();save('t');closePanel();
    };
    ft.appendChild(cancel);ft.appendChild(ok);box.appendChild(ft);
  }
  if(document.querySelector('.sv')){show('.bo-sv',true)}$('.bo-sv').onclick=openSv;
  $('.bo-cancel').onclick=function(){stopText(false)};
  $('.bo-undo').onclick=function(){
    if(ed){undoText();return}
  };
  $('.bo-reset').onclick=function(){
    if(!Object.keys(TM).length&&!Object.keys(MM).length&&!Object.keys(CM).length)return;
    if(!confirm('Remettre tous les textes, photos et vidéos d’origine ?'))return;
    stopText(false);TM={};MM={};CM={};all();applyCards();save('t');save('m');save('c');idle();
  };
  $('.bo-quit').onclick=function(){setOn(false)};
  function setOn(v){
    if(!v){stopText(true);closePanel()}
    on=v;document.body.classList.toggle('bo-on',v);if(hov){hov.classList.remove('bo-hov','bo-m');hov=null}
    if(v)idle();
    var b=document.querySelector('.bo-btn');if(b)b.textContent=v?'Quitter le back-office':'Back-office';
  }
  function addButton(){
    var b=document.createElement('button');b.type='button';b.className='bo-btn';b.textContent='Back-office';
    b.onclick=function(){setOn(!on)};
    var demo=document.getElementById('demo');
    if(demo&&getComputedStyle(demo).display!=='none')demo.appendChild(b);else{b.classList.add('bo-solo');document.body.appendChild(b)}
  }

  // ---------- capacités : lecture pour tous les visiteurs connectés, écriture réservée aux éditeurs
  obs.observe(document.body,OBS);
  document.head.appendChild(css);
  var DATA=__DATA__;
  var LOCAL={};function LOC(u){return LOCAL[u]||u}
  var REPO='theovoneuw-cell/neopure',FILE='pages/edits-data.json';
  function loadData(d){
    var u=function(x){return typeof x==='string'&&(okUrl(x)||/^assets\/[\w\/.\-]+$/.test(x))?x:''};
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
  function readJson(file){return gh(file+'?ref=main&t='+Date.now()).then(function(r){if(r.status===404)return null;if(!r.ok)throw {code:'lecture GitHub '+r.status};return r.json()}).then(function(j){return j&&{sha:j.sha,data:JSON.parse(decodeURIComponent(escape(atob(j.content.replace(/\n/g,'')))))}})}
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
    fr.onload=function(){var name='assets/edits/'+Date.now().toString(36)+'-'+f.name.replace(/[^\w.\-]/g,'_');
      gh(name,{method:'PUT',body:JSON.stringify({message:'Ajout média '+f.name,content:String(fr.result).split(',')[1],branch:'main'})})
      .then(function(r){if(!r.ok)throw {code:'envoi GitHub '+r.status};LOCAL[name]=URL.createObjectURL(f);res({url:name})}).catch(rej)};
    fr.readAsDataURL(f)})}};
  readJson(FILE).then(function(pub){pubObj=pub.data;return readJson(DRAFT)}).then(function(dr){draftObj=dr?dr.data:JSON.parse(JSON.stringify(pubObj));loadData(draftObj);document.body.appendChild(bar);addButton();addPubUi()},function(e){alert('Éditeur indisponible : '+(e&&e.code||'erreur'))});
})();
