'use strict';
const $=id=>document.getElementById(id);
const cloud=window.OnlineCatalog;
const seed={categories:[],products:[],banner:{}};
const clone=o=>JSON.parse(JSON.stringify(o));
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const priceText=p=>p===null||p===undefined?'Preço a confirmar':Number(p).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const allowedImage=s=>typeof s==='string'&&(cloud.imagePath(s)||/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)||s==='assets/banner.jpg'||s==='assets/banner.webp'||s==='assets/banner.png')?s:'';
const makePlaceholder=()=>'<div class="photo-placeholder"><img src="assets/logo.png" alt=""><span>Foto em preparação</span></div>';
let state=clone(seed), category='Todos', query='', shown=24, adminShown=50, activeTab='products', editingId=null, editPhoto='', editColors=[], editSizes=[], bannerImage='', confirmAction=null, toastTimer;
let dbPromise;
function openDB(){
 if(!dbPromise)dbPromise=new Promise((res,rej)=>{
  if(!window.indexedDB){rej(Error('IndexedDB indisponível'));return}
  let r=indexedDB.open('edubella-demo-v1',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('catalog');
  r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);
 });
 return dbPromise;
}
async function readStore(){try{const db=await openDB();return await new Promise((res,rej)=>{const r=db.transaction('catalog','readonly').objectStore('catalog').get('data');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}catch{return null}}
function toast(msg){clearTimeout(toastTimer);(document.querySelector('dialog[open]')||document.body).append($('toast'));$('toast').textContent=msg;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,4200)}
function niceName(s){return String(s).toLocaleLowerCase('pt-BR').replace(/(^|\s)(\p{L})/gu,(m,a,b)=>a+b.toLocaleUpperCase('pt-BR')).replace(/\b(ref|rf|bc|ls)\b/gi,x=>x.toUpperCase())}
function swatches(colors,detail=false){if(!colors?.length)return '<span class="colors-pending">Cores a cadastrar</span>';return colors.map(c=>'<span class="color-dot" style="background:'+esc(c.hex)+'" title="'+esc(c.name)+'" aria-label="'+esc(c.name)+'"></span>'+(detail?'<span style="font-size:12px;margin-right:6px">'+esc(c.name)+'</span>':'')).join('')}
const SIZE_PRESETS=['PP','P','M','G','GG','XG','36','38','40','42','44','46','48','50','52','54','56','58','60'];
function cleanSize(v){return typeof v==='string'?v.trim().toLocaleUpperCase('pt-BR').replace(/\s+/g,' ').slice(0,20):''}
function cleanSizes(values){return Array.isArray(values)?[...new Set(values.map(cleanSize).filter(Boolean))].slice(0,40):[]}
function orderedSizes(values){return cleanSizes(values).sort((a,b)=>{let x=SIZE_PRESETS.indexOf(a),y=SIZE_PRESETS.indexOf(b);return x!==-1&&y!==-1?x-y:x!==-1?-1:y!==-1?1:a.localeCompare(b,'pt-BR',{numeric:true})})}
function sizesMarkup(sizes){let list=orderedSizes(sizes);return list.length?'<div class="size-row" aria-label="Tamanhos disponíveis">'+list.map(s=>'<span class="size-chip">'+esc(s)+'</span>').join('')+'</div>':'<span class="sizes-pending">Tamanhos a cadastrar</span>'}
function priceMarkup(p){return '<p class="price'+(p.price==null?' pending':'')+'">'+esc(priceText(p.price))+'</p>'}
function photoMarkup(p){return p.image?'<img loading="lazy" src="'+esc(p.image)+'" alt="'+esc(p.name)+'">':makePlaceholder()}
function renderHero(){
 const b=state.banner;
 $('heroEyebrow').textContent=b.eyebrow;$('heroTitle').textContent=b.title;$('heroDescription').textContent=b.description;
 const src=allowedImage(b.image)||'assets/banner.webp'; const art=$('heroArt');
 // Built-in decorative artwork is optional; when absent, CSS textile backdrop remains.
 const image=new Image(); image.onload=()=>{art.style.backgroundImage='url("'+src+'")';art.classList.add('has-photo')}; image.onerror=()=>{art.style.backgroundImage='';art.classList.remove('has-photo')};image.src=src;
}
const searchName=v=>normalize(v).replace(/dool/g,'doll');
function productsFiltered(){return state.products.filter(p=>p.active&&(category==='Todos'||category==='Novidades'&&p.new||p.category===category)&&(!query||searchName(p.name+' '+p.id).includes(searchName(query))))}
function renderCategories(){const list=['Todos','Novidades',...state.categories];if(!list.includes(category))category='Todos';$('categoryBar').replaceChildren(...list.map(c=>{let b=document.createElement('button');b.className='pill'+(category===c?' active':'');b.textContent=c;b.dataset.category=c;b.setAttribute('aria-pressed',category===c?'true':'false');return b}));$('navCatalog').classList.toggle('active',category!=='Novidades');$('navNew').classList.toggle('active',category==='Novidades')}
function renderCatalog(){
 renderCategories();const all=productsFiltered();
 $('catalogHeading').textContent=category==='Todos'?'Todos os produtos':category;
 $('catalogCount').textContent=all.length+' '+(all.length===1?'modelo':'modelos')+(query?(all.length===1?' encontrado':' encontrados'):'');
 $('clearSearch').hidden=!query;
 $('emptyCatalog').hidden=all.length!==0;
 $('productGrid').innerHTML=all.slice(0,shown).map(p=>'<article class="product-card"><button class="product-photo" data-product="'+esc(p.id)+'" aria-label="Ampliar imagem de '+esc(p.name)+'">'+photoMarkup(p)+(p.new?'<span class="product-label">Novidade</span>':'')+'<span class="zoom-indicator" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg></span></button><div class="product-meta"><h3 class="product-name">'+esc(niceName(p.name))+'</h3>'+priceMarkup(p)+'<div class="color-row" aria-label="Cores disponíveis">'+swatches(p.colors)+'</div>'+sizesMarkup(p.sizes)+'</div></article>').join('');
 $('loadMore').hidden=shown>=all.length;$('shownCount').textContent=all.length?'Exibindo '+Math.min(shown,all.length)+' de '+all.length+' modelos':'';
}
function setCategory(c,scroll=true){category=c;shown=24;renderCatalog();const button=$('categoryBar').querySelector('.active');button?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'});if(scroll)$('catalogSection').scrollIntoView({behavior:'smooth',block:'start'})}
function clearFilters(){query='';$('catalogSearch').value='';setCategory('Todos')}
let photoRequest;
function clearPhoto(){
 photoRequest?.abort();
 photoRequest=null;
 const link=$('downloadPhoto');
 if(link.protocol==='blob:'){
  const old=link.href;
  setTimeout(()=>URL.revokeObjectURL(old),60000)
 }
 link.removeAttribute('href');
 $('sharePhoto').onclick=null;
 $('sharePhoto').hidden=$('photoTools').hidden=true;
 $('photoHint').textContent=''
}
async function preparePhoto(p){
 clearPhoto();
 if(!p.image)return;
 const request=photoRequest=new AbortController();
 const link=$('downloadPhoto'),share=$('sharePhoto'),hint=$('photoHint');
 $('photoTools').hidden=false;
 const name='Edubella-'+(normalize(p.name).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'produto');
 const ext=p.image.split('.').pop();
 link.download=name+'.'+ext;
 link.href=p.image+'?download='+encodeURIComponent(link.download);
 const timer=setTimeout(()=>request.abort(),15000);
 try{
  const res=await fetch(p.image,{signal:request.signal});
  if(!res.ok)throw Error();
  const blob=await res.blob();
  if(request!==photoRequest)return;
  if(!blob.size||!/^image\/(jpeg|webp|png)$/i.test(blob.type))throw Error();
  link.download=name+'.'+(blob.type==='image/jpeg'?'jpg':blob.type.slice(6));
  link.href=URL.createObjectURL(blob);
  if(navigator.share&&navigator.canShare&&window.File){
   const file=new File([blob],link.download,{type:blob.type});
   const payload={files:[file]};
   if(!navigator.canShare(payload))return;
   share.hidden=false;
   share.onclick=async()=>{
    try{await navigator.share(payload)}
    catch(err){if(photoRequest===request&&err.name!=='AbortError')hint.textContent='Baixe a foto e envie o arquivo pelo aplicativo de sua preferência.'}
   }
  }
 }catch{
  if(request===photoRequest)hint.textContent='Se o download não iniciar, toque e segure a foto para salvá-la.'
 }finally{clearTimeout(timer)}
}
$('productDialog').addEventListener('close',()=>{if(!$('productDialog').open)clearPhoto()});
function openProduct(id){let p=state.products.find(p=>p.id===id);if(!p)return;$('detailCategory').textContent=p.category;$('detailName').textContent=niceName(p.name);$('detailImage').innerHTML=p.image?'<img class="detail-photo" src="'+esc(p.image)+'" alt="'+esc(p.name)+'">':'<div class="detail-placeholder">'+makePlaceholder()+'</div>';$('detailPrice').innerHTML=priceMarkup(p);$('detailColors').innerHTML='<div class="color-row">'+swatches(p.colors,true)+'</div>';$('detailSizes').innerHTML=sizesMarkup(p.sizes);preparePhoto(p);$('productDialog').showModal();$('productDialog').scrollTop=0}
function showCatalog(){ $('adminView').hidden=true;$('catalogView').hidden=false;$('adminOpen').hidden=!(cloud.authorized&&adminLoaded);renderHero();renderCatalog();window.scrollTo({top:0,behavior:'instant'})}
function showAdmin(){
 if(!cloud.authorized||!adminLoaded){if(!$('login').open)$('login').showModal();return} $('catalogView').hidden=true;$('adminView').hidden=false;$('searchStrip').hidden=true;$('adminOpen').hidden=true;adminShown=50;renderAdmin();setTab('products');registrations.check();window.scrollTo({top:0,behavior:'instant'})}
function nav(to){if(to==='admin'){if(location.hash!=='#admin')location.hash='admin';else showAdmin()}else{if(location.hash==='#admin')location.hash='catalogo';else showCatalog()}}
function catOptions(){return state.categories.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('')}
function renderStats(){
 let values=[['Modelos cadastrados',state.products.length],['Visíveis no catálogo',state.products.filter(p=>p.active).length],['Fotos cadastradas',state.products.filter(p=>p.image).length],['Preços a confirmar',state.products.filter(p=>p.price==null).length]];
 $('adminStats').innerHTML=values.map(v=>'<div class="stat"><span>'+esc(v[0])+'</span><strong>'+v[1]+'</strong></div>').join('')
}
function filterAdmin(){const search=normalize($('adminSearch').value),cat=$('adminCategory').value,status=$('adminStatus').value;return state.products.filter(p=>(!search||normalize(p.name+' '+p.id).includes(search))&&(!cat||p.category===cat)&&(!status||status==='active'&&p.active||status==='inactive'&&!p.active||status==='missing'&&!p.image))}
function renderAdminTable(){
 const count=filterAdmin();$('adminTable').innerHTML=count.slice(0,adminShown).map(p=>'<tr><td><div class="table-product">'+(p.image?'<img class="thumb" src="'+esc(p.image)+'" alt="">':'<span class="thumb">—</span>')+'<div><strong>'+esc(niceName(p.name))+'</strong><small>Ref. '+esc(p.id)+'</small></div></div></td><td>'+esc(p.category)+'</td><td>'+esc(priceText(p.price))+'</td><td><div class="color-row">'+swatches(p.colors)+'</div></td><td>'+sizesMarkup(p.sizes)+'</td><td><span class="status-pill'+(!p.active?' inactive':'')+'">'+(p.active?'Ativo':'Oculto')+'</span></td><td><div class="table-actions"><button data-edit="'+esc(p.id)+'">Editar</button><button data-toggle="'+esc(p.id)+'">'+(p.active?'Ocultar':'Exibir')+'</button><button data-delete="'+esc(p.id)+'" class="delete">Excluir</button></div></td></tr>').join('')||( '<tr><td colspan="7">Nenhum produto encontrado.</td></tr>');
 $('adminMore').hidden=adminShown>=count.length;$('adminCount').textContent='Exibindo '+Math.min(adminShown,count.length)+' de '+count.length+' produtos';
}
function renderAdmin(){
 renderStats();let cat=$('adminCategory').value;$('adminCategory').innerHTML='<option value="">Todas as categorias</option>'+catOptions();if(state.categories.includes(cat))$('adminCategory').value=cat;
 renderAdminTable();renderCategoryList();
}
function setTab(t){activeTab=t;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));document.querySelectorAll('.admin-panel').forEach(p=>p.hidden=p.id!=='panel-'+t);if(t==='people')registrations.load();if(t==='banner')populateBanner();if(t==='categories')renderCategoryList()}
function renderCategoryList(){
 $('categoryList').innerHTML=state.categories.map(c=>{let n=state.products.filter(p=>p.category===c).length;return '<div class="category-item"><div><strong>'+esc(c)+'</strong> <span>('+n+' modelos)</span></div><div class="table-actions"><button data-rename="'+esc(c)+'">Renomear</button><button class="delete" data-remove-cat="'+esc(c)+'" '+(n?'disabled title="Mova os produtos antes de excluir"':'')+'>Excluir</button></div></div>'}).join('')
}
function showEdit(id){
 editingId=id;let p=id?state.products.find(p=>p.id===id):null;if(id&&!p)return;editPhoto=p?.image||'';editColors=clone(p?.colors||[]);editSizes=cleanSizes(p?.sizes);$('sizeName').value='';
 $('editTitle').textContent=p?'Editar produto':'Novo produto';$('productName').value=p?.name||'';$('productCode').value=p?.id||'';$('productPrice').value=p?.price??'';$('productCategory').innerHTML=catOptions();$('productCategory').value=p?.category||state.categories[0]||'';$('productActive').checked=p?.active??true;$('productNew').checked=p?.new??false;$('colorName').value='';$('productFile').value='';renderEditPhoto();renderEditColors();renderEditSizes();$('editDialog').showModal()
}
function renderEditPhoto(){$('editImage').innerHTML=editPhoto?'<img src="'+esc(editPhoto)+'" alt="Prévia da fotografia">':makePlaceholder()}
function renderEditColors(){$('editColors').innerHTML=editColors.map((c,i)=>'<span class="edit-color"><span class="color-dot" style="background:'+esc(c.hex)+'"></span>'+esc(c.name)+'<button type="button" data-remove-color="'+i+'" aria-label="Remover '+esc(c.name)+'">×</button></span>').join('')||'<span class="muted">Nenhuma cor cadastrada</span>'}
function renderEditSizes(){
 $('sizePresets').innerHTML=SIZE_PRESETS.map(s=>'<button type="button" class="size-option'+(editSizes.includes(s)?' selected':'')+'" data-size="'+esc(s)+'" aria-pressed="'+editSizes.includes(s)+'">'+esc(s)+'</button>').join('');
 const custom=orderedSizes(editSizes).filter(s=>!SIZE_PRESETS.includes(s));
 $('editSizes').innerHTML=custom.map(s=>'<span class="edit-color">'+esc(s)+'<button type="button" data-remove-size="'+esc(s)+'" aria-label="Remover '+esc(s)+'">×</button></span>').join('')||(!editSizes.length?'<span class="muted">Nenhum tamanho cadastrado</span>':'');
}
function toggleSize(s){s=cleanSize(s);if(!s)return;if(editSizes.includes(s)){editSizes=editSizes.filter(x=>x!==s)}else{if(editSizes.length>=40)return toast('Limite de 40 tamanhos.');editSizes.push(s)}renderEditSizes()}
function addCustomSize(){let s=cleanSize($('sizeName').value);if(!s)return;if(!editSizes.includes(s)){if(editSizes.length>=40)return toast('Limite de 40 tamanhos.');editSizes.push(s)}$('sizeName').value='';renderEditSizes()}
function fileToImage(file){return new Promise((res,rej)=>{if(!file)return res('');if(!['image/jpeg','image/png','image/webp'].includes(file.type))return rej(new Error('Escolha uma imagem JPG, PNG ou WebP.'));if(file.size>10*1024*1024)return rej(new Error('Limite de 10 MB por imagem.'));let r=new FileReader();r.onerror=()=>rej(Error('Não foi possível abrir a imagem.'));r.onload=()=>{let image=new Image();image.onload=()=>res(r.result);image.onerror=()=>rej(Error('Imagem inválida.'));image.src=r.result};r.readAsDataURL(file)})}
function askConfirm(title,message,action){$('confirmTitle').textContent=title;$('confirmMessage').textContent=message;confirmAction=action;$('confirmDialog').showModal()}
let adminLoaded=false,busy=false,loadId=0;
async function refresh(privileged){
 const n=++loadId;
 const data=await cloud.load(privileged);
 if(n!==loadId)return false;
 state=data;adminLoaded=privileged;
 $('loading').hidden=true;renderHero();renderCatalog();if(privileged)renderAdmin();return true
}
async function save(fn,msg,after){
 if(busy)return;
 busy=true;let done=false;
 const submit=$('productForm').querySelector('[type=submit]');submit.disabled=true;
 try{await fn();done=true;after?.();await refresh(true);toast(msg)}
 catch(e){let message=done?'Salvo. Recarregue para ver os dados atualizados.':e.message;
 if($('editDialog').open)alert(message);else toast(message)}
 finally{busy=false;submit.disabled=false}
}
function populateBanner(){let b=state.banner;$('bannerEyebrow').value=b.eyebrow;$('bannerTitle').value=b.title;$('bannerDescription').value=b.description;$('bannerFile').value='';bannerImage=b.image||'';renderBannerPreview()}
function renderBannerPreview(){$('bannerPreview').style.backgroundImage='url("'+(allowedImage(bannerImage)||'assets/banner.webp')+'")'}
function bind(){
 $('categoryBar').addEventListener('click',e=>{let b=e.target.closest('[data-category]');if(b)setCategory(b.dataset.category)});
 $('productGrid').addEventListener('click',e=>{let b=e.target.closest('[data-product]');if(b)openProduct(b.dataset.product)});
 $('exploreBtn').onclick=()=>$('catalogSection').scrollIntoView({behavior:'smooth'});$('navCatalog').onclick=()=>{nav('catalog');setCategory('Todos',false)};$('navNew').onclick=()=>{nav('catalog');setCategory('Novidades',false)};
 $('searchToggle').onclick=()=>{if(!$('adminView').hidden)nav('catalog');$('searchStrip').hidden=!$('searchStrip').hidden;if(!$('searchStrip').hidden)$('catalogSearch').focus()};$('searchClose').onclick=()=>{$('searchStrip').hidden=true};$('catalogSearch').oninput=e=>{query=e.target.value;shown=24;renderCatalog()};$('clearSearch').onclick=()=>{query='';$('catalogSearch').value='';shown=24;renderCatalog()};$('loadMore').onclick=()=>{shown+=24;renderCatalog()};$('resetFilters').onclick=clearFilters;
 $('adminOpen').onclick=()=>nav('admin');$('backCatalog').onclick=()=>nav('catalog');window.addEventListener('hashchange',()=>location.hash==='#admin'?showAdmin():showCatalog());
 document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$ (b.dataset.close).close());$('cancelEdit').onclick=()=>$('editDialog').close();
 for(let dlg of [$('productDialog'),$('editDialog')])dlg.addEventListener('click',e=>{if(e.target===dlg){let r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}});
 $('addProduct').onclick=()=>showEdit(null);$('adminMore').onclick=()=>{adminShown+=50;renderAdminTable()};for(let id of ['adminSearch','adminCategory','adminStatus'])$(id).addEventListener(id==='adminSearch'?'input':'change',()=>{adminShown=50;renderAdminTable()});
 document.querySelector('.admin-tabs').addEventListener('click',e=>{let t=e.target.closest('[data-tab]');if(t)setTab(t.dataset.tab)});
 $('adminTable').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 const {edit,toggle,delete:del}=b.dataset,p=state.products.find(x=>x.id===(edit||toggle||del));if(!p)return;
 if(edit)showEdit(edit);
 if(toggle)save(()=>cloud.toggleProduct(p),'Visibilidade atualizada.');
 if(del)askConfirm('Excluir produto?',p.name+' será removido do catálogo.',()=>save(()=>cloud.deleteProduct(p),'Produto excluído.'));
 };
 $('productFile').onchange=async e=>{try{let image=await fileToImage(e.target.files[0]);if(image){editPhoto=image;renderEditPhoto()}}catch(err){toast(err.message)}};
 $('removePhoto').onclick=()=>{editPhoto='';$('productFile').value='';renderEditPhoto()};
 $('addColor').onclick=()=>{let hex=$('colorPicker').value,name=$('colorName').value.trim()||hex.toUpperCase();if(editColors.some(c=>c.hex.toLowerCase()===hex.toLowerCase()))return toast('Essa cor já foi adicionada.');if(editColors.length>=40)return toast('Limite de 40 cores.');editColors.push({hex,name});$('colorName').value='';renderEditColors()};
 $('editColors').addEventListener('click',e=>{let b=e.target.closest('[data-remove-color]');if(b){editColors.splice(Number(b.dataset.removeColor),1);renderEditColors()}});
 $('sizePresets').addEventListener('click',e=>{let b=e.target.closest('[data-size]');if(b)toggleSize(b.dataset.size)});
 $('editSizes').addEventListener('click',e=>{let b=e.target.closest('[data-remove-size]');if(b)toggleSize(b.dataset.removeSize)});
 $('addSize').onclick=addCustomSize;
 $('sizeName').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();addCustomSize()}};
 $('productForm').onsubmit=async e=>{e.preventDefault();let id=$('productCode').value.trim(),name=$('productName').value.trim(),cat=$('productCategory').value,price=$('productPrice').value===''?null:Number($('productPrice').value);if(!id||!name||!state.categories.includes(cat))return toast('Preencha nome, código e categoria.');if(state.products.some(p=>p.id===id&&p.id!==editingId))return toast('Esse código já está cadastrado.');if(price!==null&&(!Number.isFinite(price)||price<0))return toast('Preço inválido.');let p={id,name,category:cat,price,colors:clone(editColors),sizes:orderedSizes(editSizes),image:editPhoto,active:$('productActive').checked,new:$('productNew').checked};const old=state.products.find(x=>x.id===editingId);
 await save(()=>cloud.saveProduct(p,old,Math.min(0,...state.products.map(x=>x.position))-1),'Produto salvo.',()=>$('editDialog').close())};
 $('categoryForm').onsubmit=async e=>{e.preventDefault();let value=$('categoryName').value.trim();if(!value||['todos','novidades',...state.categories.map(normalize)].includes(normalize(value)))return toast('Essa categoria já existe ou é reservada.');await save(()=>cloud.createCategory(value,Math.max(0,...state.categoryRows.map(x=>x.position))+1),'Categoria adicionada.',()=>$('categoryName').value='')};
 $('categoryList').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 const {rename,removeCat}=b.dataset,c=state.categoryRows.find(x=>x.name===(rename||removeCat));if(!c)return;
 if(rename){const val=prompt('Novo nome da categoria:',rename)?.trim();if(!val||val===rename)return;
 if(val.length>50||['todos','novidades',...state.categories.map(normalize)].includes(normalize(val)))return toast('Nome inválido ou já utilizado.');
 save(()=>cloud.renameCategory(c,val),'Categoria renomeada.')}
 if(removeCat)askConfirm('Excluir categoria?',removeCat,()=>save(()=>cloud.deleteCategory(c),'Categoria excluída.'))
 };
 $('bannerFile').onchange=async e=>{try{let img=await fileToImage(e.target.files[0]);if(img){bannerImage=img;renderBannerPreview()}}catch(err){toast(err.message)}};
 $('removeBannerImage').onclick=()=>{bannerImage='';$('bannerFile').value='';renderBannerPreview()};
 $('bannerForm').onsubmit=async e=>{e.preventDefault();const banner={eyebrow:$('bannerEyebrow').value.trim(),title:$('bannerTitle').value.trim(),description:$('bannerDescription').value.trim(),image:bannerImage};await save(()=>cloud.saveBanner(banner,state.banner),'Banner salvo.');populateBanner()};
 async function exportCatalog(local){
 let data=state;
 if(local){data=await readStore();if(!data)try{data=JSON.parse(localStorage.getItem('edubella-demo-v1'))}catch{}if(!data)return toast('Nenhuma edição local neste navegador.')}
 let url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));let a=document.createElement('a');a.href=url;a.download=local?'edubella-local.json':'edubella-catalogo-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Backup exportado.')};
 $('exportData').onclick=()=>exportCatalog(false);
 $('exportLocal').onclick=()=>exportCatalog(true);
 $('login').onclose=()=>{$('password').value='';$('loginError').textContent='';if(!adminLoaded)nav('catalog')};
 $('loginForm').onsubmit=async e=>{
 e.preventDefault();const btn=e.currentTarget.querySelector('.primary-button');btn.disabled=true;$('loginError').textContent='Entrando…';
 try{await cloud.login($('email').value.trim(),$('password').value);if(!$('login').open){await cloud.logout();return}
 if(await refresh(true)){if(!$('login').open){location.reload();return}$('login').close();showAdmin()}}
 catch(err){$('loginError').textContent=err.status===400?'Confira o e-mail e a senha.':err.message}
 finally{btn.disabled=false;$('password').value=''}
 };
 $('logout').onclick=()=>{cloud.logout();location.replace(location.pathname)};
 $('confirmCancel').onclick=()=>{$('confirmDialog').close();confirmAction=null};$('confirmYes').onclick=async()=>{let fn=confirmAction;confirmAction=null;$('confirmDialog').close();if(fn)await fn()};
}
async function init(){
 bind();
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
 try{await refresh(false)}catch{$('loading').innerHTML='Não foi possível carregar o catálogo. <button class="text-button" id="retry">Tentar novamente</button>';$('retry').onclick=()=>location.reload()}
 if(location.hash==='#admin')showAdmin();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!cloud.authorized&&!$('login').open)refresh(false).catch(()=>{})});
}
'use strict';
const registrations=(()=>{
 const byId=id=>document.getElementById(id);
 const team=['Alessandro Fulan','Marcia Ferreira','Jorge Ramos','Elton','Bárbara Fulan','Eduardo Fulan'];
 const labels={seller:'Revendedora',candidate:'Interessada'};
 const key=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 let rows=[];
 const group=(list,field)=>{const m=new Map();for(const row of list){let name=row[field].trim(),k=key(name);if(!m.has(k))m.set(k,{name,count:0});m.get(k).count++}return [...m.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'pt-BR'))};
 function draw(){
 const sellers=rows.filter(r=>r.kind==='seller'),cities=group(rows,'city');
 byId('regStats').innerHTML=[['Cadastros',rows.length],['Revendedoras',sellers.length],['Interessadas',rows.length-sellers.length],['Cidades',cities.length]].map(([l,n])=>'<div class="stat"><span>'+l+'</span><strong>'+n+'</strong></div>').join('');
 const line=(s,n)=>'<div class="regLine"><span>'+esc(s)+'</span><strong>'+n+'</strong></div>';
 byId('regTeam').innerHTML=team.map(t=>line(t,sellers.filter(r=>r.promoter===t).length)).join('');
 byId('regCities').innerHTML=cities.map(c=>line(c.name,c.count)).join('')||'<p class="muted">Nenhuma cidade cadastrada.</p>';
 filter();
 }
 function filter(){
 const k=byId('regKind').value,q=key(byId('regSearch').value);
 const list=rows.filter(r=>(!k||r.kind===k||((k==='pending'&&r.decision==='pending')||(k==='unread'&&!r.reviewed_notice)))&&key([r.first_name,r.last_name,r.email,r.city,r.promoter].join(' ')).includes(q));
 byId('regList').innerHTML=list.map(r=>'<div class="regLine"><div><strong>'+esc(r.first_name+' '+r.last_name)+'</strong><br>'+esc(r.email)+'<br>'+esc(phone(r.phone))+'<br>'+esc(r.city)+(r.promoter?' · '+esc(r.promoter):'')+'</div><span>'+labels[r.kind]+(r.kind==='candidate'?'<small>'+({pending:'Pendente',approved:'Aprovada',declined:'Desaprovada'})[r.decision]+'</small>'+(!r.reviewed_notice?'<button class="text-button" data-ack="'+esc(r.id)+'">Marcar como lida</button>':''):sellerDecision(r))+'</span></div>').join('')||'<p class="muted">'+(rows.length?'Nenhum resultado.':'Ainda não há cadastros.')+'</p>';
 }
 async function load(){
 if(!cloud.authorized)return;
 byId('regInfo').textContent='Consultando cadastros…';
 try{const result=await cloud.registrations();if(!cloud.authorized)return;rows=result;draw();notice(rows.filter(r=>!r.reviewed_notice).length);byId('regInfo').textContent=''}
 catch{byId('regInfo').textContent='Não foi possível atualizar. Tente novamente.'}
 }
 function phone(v){
 let n=v.replace(/\D/g,'');if(n.startsWith('55')&&n.length>=12)n=n.slice(2);
 n=n.slice(0,11);if(n.length<3)return n;
 const number=n.slice(2);
 return '('+n.slice(0,2)+') '+(number.length<=4?number:number.slice(0,-4)+'-'+number.slice(-4))
 }
 byId('regPhone').oninput=e=>{e.target.value=phone(e.target.value)};
 const noticeButton=byId('regAlerts');
 function notice(n){noticeButton.hidden=!n;noticeButton.textContent=n===1?'1 novo cadastro · Ver':n+' novos cadastros · Ver'}
 noticeButton.onclick=()=>{byId('regKind').value='unread';byId('regSearch').value='';setTab('people');byId('regList').scrollIntoView({block:'center'})};
 byId('regList').onclick=async e=>{
 const action=e.target.closest('[data-review]');
 if(action){
 const approve=action.dataset.review==='yes',id=action.dataset.id,r=rows.find(row=>row.id===id);
 if(!r||!confirm((approve?'Aprovar':'Desaprovar')+' o cadastro de '+r.first_name+' '+r.last_name+'?'))return;
 action.disabled=true;
 try{if(!await cloud.review(id,approve))toast('Verifique se o cadastro já foi analisado.');await load()}catch{action.disabled=false;toast('Falha ao salvar decisão.')}return;
 }
 const btn=e.target.closest('[data-ack]');if(!btn)return;
 btn.disabled=true;
 try{await cloud.acknowledge(btn.dataset.ack);await load()}catch{btn.disabled=false;toast('Não foi possível marcar como lida.')}
 };
 async function check(){
 if(document.hidden||!cloud.authorized||byId('adminView').hidden)return;
 try{const list=await cloud.unread();if(cloud.authorized)notice(list.length)}catch{noticeButton.hidden=false;noticeButton.textContent='Avisos indisponíveis · Consultar cadastros'}
 }
 setInterval(check,60000);document.addEventListener('visibilitychange',check);
 const dialog=byId('regPreview'),form=byId('regForm');
 function select(kind){
 form.reset();form.hidden=!kind;byId('chooseKind').hidden=!!kind;byId('regResult').textContent='';
 byId('regTitle').textContent=kind==='seller'?'Já sou revendedora':kind==='candidate'?'Quero ser revendedora':'Qual é o seu perfil?';
 for(const el of form.querySelectorAll('[data-profile]')){el.hidden=el.dataset.profile!==kind;el.disabled=el.hidden}
 }
 byId('regPromoter').append(...team.map(t=>new Option(t,t)));
 byId('regShow').onclick=()=>{select('');dialog.showModal()};
 byId('regClose').onclick=()=>dialog.close();dialog.onclose=()=>select('');
 byId('chooseSeller').onclick=()=>select('seller');byId('chooseCandidate').onclick=()=>select('candidate');
 byId('regBack').onclick=()=>select('');
 for(const [id,len] of [['regCpf',11],['regCep',8]])byId(id).oninput=e=>{
 const v=e.target.value.replace(/\D/g,'').slice(0,len);
 e.target.value=len===8?v.replace(/^(\d{5})(\d+)/,'$1-$2'):v.replace(/^(\d{3})(\d)/,'$1.$2').replace(/^(\d{3}\.\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d{1,2})$/,(m,a,b)=>v.length>9?a+'-'+b:m)
 };
 form.onsubmit=e=>{e.preventDefault();form.reset();byId('regResult').textContent='Teste concluído. Nenhum dado foi enviado.'};
 byId('regKind').onchange=filter;byId('regSearch').oninput=filter;byId('regReload').onclick=load;
 return {load,check}
})();
function sellerDecision(r){
 if(r.decision!=='pending')return '<small>'+(r.decision==='approved'?'Aprovada':'Desaprovada')+'</small>';
 return '<small>Pendente</small><button class="primary-button" data-review="yes" data-id="'+esc(r.id)+'">Aprovar</button> <button class="text-button" data-review="no" data-id="'+esc(r.id)+'">Desaprovar</button>'
}
function invitation(){
 const match=location.hash.match(/^#convite=([a-f0-9-]{36})$/i);if(!match)return;
 const code=match[1],box=$('inviteBox'),form=$('inviteForm'),msg=$('inviteMsg'),start=$('inviteStart'),go=$('igo'),check=$('icheck');
 box.hidden=false;$('salesLink').hidden=true;$('iprom').innerHTML=$('regPromoter').innerHTML;
 let timer,busy=false;
 async function request(details=null){
 if(busy)return;busy=true;clearTimeout(timer);check.disabled=$('isend').disabled=true;$('ierror').textContent='';
 try{
 const result=await cloud.invite(code,details);
 if(result==='error'){$('ierror').textContent='Confira os dados. Se já enviou uma solicitação, fale com a Edubella.';return}
 form.hidden=true;form.reset();start.hidden=result!=='ready';go.hidden=result!=='approved';check.hidden=result!=='pending';
 $('salesLink').hidden=go.hidden;
 msg.textContent=({ready:'Envie seu cadastro para a equipe da Edubella.',pending:'Cadastro recebido. Aguarde a aprovação da Edubella. Você pode voltar pelo mesmo link.',approved:'Cadastro aprovado! Agora você pode registrar suas vendas.',declined:'Cadastro não aprovado. Fale com a equipe da Edubella.',invalid:'Este convite expirou ou é inválido.'})[result]||'Confira o convite.';
 if(result==='pending')timer=setTimeout(()=>{if(!document.hidden)request()},20000)
 }catch{if(!form.hidden)$('ierror').textContent='Falha de conexão. Tente novamente.';else{msg.textContent='Não foi possível consultar o convite.';check.hidden=false}}
 finally{busy=false;check.disabled=$('isend').disabled=false}
 }
 start.onclick=()=>{start.hidden=true;form.hidden=false;$('ifirst').focus()};
 form.onsubmit=e=>{e.preventDefault();let phone=$('itel').value.replace(/[^0-9]/g,'');if(phone.startsWith('55')&&phone.length>=12)phone=phone.slice(2);
 if(!/^[1-9][0-9]{9,10}$/.test(phone)){$('ierror').textContent='Informe o telefone com DDD.';return}
 request({first_name:$('ifirst').value.trim(),last_name:$('ilast').value.trim(),city:$('icity').value.trim(),email:$('imail').value.trim(),phone,promoter:$('iprom').value})};
 check.onclick=()=>request();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!check.hidden&&form.hidden)request()});request()
}
init();invitation();
