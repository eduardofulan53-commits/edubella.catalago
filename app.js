'use strict';
const $=id=>document.getElementById(id);
const seed=window.EDUBELLA_SEED;
const clone=o=>JSON.parse(JSON.stringify(o));
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const priceText=p=>p===null||p===undefined?'Preço a confirmar':Number(p).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const allowedImage=s=>typeof s==='string'&&(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)||s==='assets/banner.jpg'||s==='assets/banner.webp'||s==='assets/banner.png')?s:'';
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
async function persist(){try{const db=await openDB();await new Promise((res,rej)=>{const tx=db.transaction('catalog','readwrite');tx.objectStore('catalog').put(clone(state),'data');tx.oncomplete=res;tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error)});return true}catch{try{localStorage.setItem('edubella-demo-v1',JSON.stringify(state));return true}catch{toast('A alteração está na sessão atual, mas o navegador não conseguiu salvá-la. Exporte um backup.');return false}}}
function toast(msg){clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,4200)}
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
function productsFiltered(){return state.products.filter(p=>p.active&&(category==='Todos'||category==='Novidades'&&p.new||p.category===category)&&(!query||normalize(p.name+' '+p.id).includes(normalize(query))))}
function renderCategories(){const list=['Todos','Novidades',...state.categories];if(!list.includes(category))category='Todos';$('categoryBar').replaceChildren(...list.map(c=>{let b=document.createElement('button');b.className='pill'+(category===c?' active':'');b.textContent=c;b.dataset.category=c;b.setAttribute('aria-pressed',category===c?'true':'false');return b}));$('navCatalog').classList.toggle('active',category!=='Novidades');$('navNew').classList.toggle('active',category==='Novidades')}
function renderCatalog(){
 renderCategories();const all=productsFiltered();
 $('catalogHeading').textContent=category==='Todos'?'Todos os produtos':category;
 $('catalogCount').textContent=all.length+' '+(all.length===1?'modelo':'modelos')+(query?' encontrados':'');
 $('clearSearch').hidden=!query;
 $('emptyCatalog').hidden=all.length!==0;
 $('productGrid').innerHTML=all.slice(0,shown).map(p=>'<article class="product-card"><button class="product-photo" data-product="'+esc(p.id)+'" aria-label="Ampliar imagem de '+esc(p.name)+'">'+photoMarkup(p)+(p.new?'<span class="product-label">Novidade</span>':'')+'<span class="zoom-indicator" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg></span></button><div class="product-meta"><h3 class="product-name">'+esc(niceName(p.name))+'</h3>'+priceMarkup(p)+'<div class="color-row" aria-label="Cores disponíveis">'+swatches(p.colors)+'</div>'+sizesMarkup(p.sizes)+'</div></article>').join('');
 $('loadMore').hidden=shown>=all.length;$('shownCount').textContent=all.length?'Exibindo '+Math.min(shown,all.length)+' de '+all.length+' modelos':'';
}
function setCategory(c,scroll=true){category=c;shown=24;renderCatalog();const button=$('categoryBar').querySelector('.active');button?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'});if(scroll)$('catalogSection').scrollIntoView({behavior:'smooth',block:'start'})}
function clearFilters(){query='';$('catalogSearch').value='';setCategory('Todos')}
function openProduct(id){let p=state.products.find(p=>p.id===id);if(!p)return;$('detailCategory').textContent=p.category;$('detailName').textContent=niceName(p.name);$('detailImage').innerHTML=p.image?'<img class="detail-photo" src="'+esc(p.image)+'" alt="'+esc(p.name)+'">':'<div class="detail-placeholder">'+makePlaceholder()+'</div>';$('detailPrice').innerHTML=priceMarkup(p);$('detailColors').innerHTML='<div class="color-row">'+swatches(p.colors,true)+'</div>';$('detailSizes').innerHTML=sizesMarkup(p.sizes);$('productDialog').showModal()}
function showCatalog(){ $('adminView').hidden=true;$('catalogView').hidden=false;$('footerAdmin').hidden=false;renderHero();renderCatalog();window.scrollTo({top:0,behavior:'instant'})}
function showAdmin(){ $('catalogView').hidden=true;$('adminView').hidden=false;$('searchStrip').hidden=true;$('footerAdmin').hidden=true;adminShown=50;renderAdmin();setTab('products');window.scrollTo({top:0,behavior:'instant'})}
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
function setTab(t){activeTab=t;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));document.querySelectorAll('.admin-panel').forEach(p=>p.hidden=p.id!=='panel-'+t);if(t==='banner')populateBanner();if(t==='categories')renderCategoryList()}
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
async function changed(msg){let ok=await persist();renderCatalog();renderAdmin();if(ok&&msg)toast(msg)}
function populateBanner(){let b=state.banner;$('bannerEyebrow').value=b.eyebrow;$('bannerTitle').value=b.title;$('bannerDescription').value=b.description;$('bannerFile').value='';bannerImage=b.image||'';renderBannerPreview()}
function renderBannerPreview(){$('bannerPreview').style.backgroundImage='url("'+(allowedImage(bannerImage)||'assets/banner.webp')+'")'}
function sanitize(data){
 if(!data||!Array.isArray(data.products)||!Array.isArray(data.categories)||!data.banner||data.products.length>10000||data.categories.length>200)throw Error('Arquivo de catálogo inválido.');
 const cats=[...new Set(data.categories.map(c=>String(c).trim().slice(0,50)).filter(c=>c&&c!=='Todos'&&c!=='Novidades'))];if(!cats.length)throw Error('Nenhuma categoria válida.');
 let ids=new Set();let prods=data.products.map(p=>{let id=String(p.id??'').trim().slice(0,50),name=String(p.name??'').trim().slice(0,120);if(!id||!name||ids.has(id)||!cats.includes(p.category))throw Error('Há produtos com código duplicado, nome ou categoria inválida.');ids.add(id);let price=p.price===null||p.price===''?null:Number(p.price);if(price!==null&&(!Number.isFinite(price)||price<0))throw Error('Preço inválido.');return {id,name,category:p.category,price,active:p.active!==false,new:p.new===true,image:allowedImage(p.image),sizes:cleanSizes(p.sizes),colors:Array.isArray(p.colors)?p.colors.filter(c=>c&&/^#[0-9a-fA-F]{6}$/.test(c.hex)).slice(0,40).map(c=>({hex:c.hex,name:String(c.name||c.hex).slice(0,30)})):[]}});
 return {products:prods,categories:cats,banner:{eyebrow:String(data.banner.eyebrow||seed.banner.eyebrow).slice(0,60),title:String(data.banner.title||seed.banner.title).slice(0,100),description:String(data.banner.description||seed.banner.description).slice(0,220),image:allowedImage(data.banner.image)}}
}
function bind(){
 $('categoryBar').addEventListener('click',e=>{let b=e.target.closest('[data-category]');if(b)setCategory(b.dataset.category)});
 $('productGrid').addEventListener('click',e=>{let b=e.target.closest('[data-product]');if(b)openProduct(b.dataset.product)});
 $('exploreBtn').onclick=()=>$('catalogSection').scrollIntoView({behavior:'smooth'});$('navCatalog').onclick=()=>{nav('catalog');setCategory('Todos',false)};$('navNew').onclick=()=>{nav('catalog');setCategory('Novidades',false)};
 $('searchToggle').onclick=()=>{if(!$('adminView').hidden)nav('catalog');$('searchStrip').hidden=!$('searchStrip').hidden;if(!$('searchStrip').hidden)$('catalogSearch').focus()};$('searchClose').onclick=()=>{$('searchStrip').hidden=true};$('catalogSearch').oninput=e=>{query=e.target.value;shown=24;renderCatalog()};$('clearSearch').onclick=()=>{query='';$('catalogSearch').value='';shown=24;renderCatalog()};$('loadMore').onclick=()=>{shown+=24;renderCatalog()};$('resetFilters').onclick=clearFilters;
 $('adminOpen').onclick=$('footerAdmin').onclick=()=>nav('admin');$('backCatalog').onclick=()=>nav('catalog');window.addEventListener('hashchange',()=>location.hash==='#admin'?showAdmin():showCatalog());
 document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$ (b.dataset.close).close());$('cancelEdit').onclick=()=>$('editDialog').close();
 for(let dlg of [$('productDialog'),$('editDialog')])dlg.addEventListener('click',e=>{if(e.target===dlg){let r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}});
 $('addProduct').onclick=()=>showEdit(null);$('adminMore').onclick=()=>{adminShown+=50;renderAdminTable()};for(let id of ['adminSearch','adminCategory','adminStatus'])$(id).addEventListener(id==='adminSearch'?'input':'change',()=>{adminShown=50;renderAdminTable()});
 document.querySelector('.admin-tabs').addEventListener('click',e=>{let t=e.target.closest('[data-tab]');if(t)setTab(t.dataset.tab)});
 $('adminTable').addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;let {edit,toggle,delete:del}=b.dataset;if(edit)showEdit(edit);if(toggle){let p=state.products.find(x=>x.id===toggle);if(p){p.active=!p.active;changed(p.active?'Produto exibido no catálogo.':'Produto ocultado.')}}if(del){let p=state.products.find(x=>x.id===del);if(p)askConfirm('Excluir produto?','O produto '+niceName(p.name)+' será removido desta demonstração.',()=>{state.products=state.products.filter(x=>x.id!==del);return changed('Produto excluído.')})}});
 $('productFile').onchange=async e=>{try{let image=await fileToImage(e.target.files[0]);if(image){editPhoto=image;renderEditPhoto()}}catch(err){toast(err.message)}};
 $('removePhoto').onclick=()=>{editPhoto='';$('productFile').value='';renderEditPhoto()};
 $('addColor').onclick=()=>{let hex=$('colorPicker').value,name=$('colorName').value.trim()||hex.toUpperCase();if(editColors.some(c=>c.hex.toLowerCase()===hex.toLowerCase()))return toast('Essa cor já foi adicionada.');if(editColors.length>=40)return toast('Limite de 40 cores.');editColors.push({hex,name});$('colorName').value='';renderEditColors()};
 $('editColors').addEventListener('click',e=>{let b=e.target.closest('[data-remove-color]');if(b){editColors.splice(Number(b.dataset.removeColor),1);renderEditColors()}});
 $('sizePresets').addEventListener('click',e=>{let b=e.target.closest('[data-size]');if(b)toggleSize(b.dataset.size)});
 $('editSizes').addEventListener('click',e=>{let b=e.target.closest('[data-remove-size]');if(b)toggleSize(b.dataset.removeSize)});
 $('addSize').onclick=addCustomSize;
 $('sizeName').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();addCustomSize()}};
 $('productForm').onsubmit=async e=>{e.preventDefault();let id=$('productCode').value.trim(),name=$('productName').value.trim(),cat=$('productCategory').value,price=$('productPrice').value===''?null:Number($('productPrice').value);if(!id||!name||!state.categories.includes(cat))return toast('Preencha nome, código e categoria.');if(state.products.some(p=>p.id===id&&p.id!==editingId))return toast('Esse código já está cadastrado.');if(price!==null&&(!Number.isFinite(price)||price<0))return toast('Preço inválido.');let p={id,name,category:cat,price,colors:clone(editColors),sizes:orderedSizes(editSizes),image:editPhoto,active:$('productActive').checked,new:$('productNew').checked},idx=state.products.findIndex(p=>p.id===editingId);if(idx>=0)state.products[idx]=p;else state.products.unshift(p);$('editDialog').close();await changed('Produto salvo.')};
 $('categoryForm').onsubmit=async e=>{e.preventDefault();let value=$('categoryName').value.trim();if(!value||['todos','novidades',...state.categories.map(normalize)].includes(normalize(value)))return toast('Essa categoria já existe ou é reservada.');state.categories.push(value);$('categoryName').value='';await changed('Categoria adicionada.')};
 $('categoryList').addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;let {rename,removeCat}=b.dataset;if(rename){let val=prompt('Novo nome da categoria:',rename)?.trim();if(!val||val===rename)return;if(val.length>50||['todos','novidades',...state.categories.filter(c=>c!==rename).map(normalize)].includes(normalize(val)))return toast('Nome inválido ou já utilizado.');state.categories=state.categories.map(c=>c===rename?val:c);state.products.forEach(p=>{if(p.category===rename)p.category=val});if(category===rename)category=val;changed('Categoria renomeada.')}if(removeCat&&!state.products.some(p=>p.category===removeCat))askConfirm('Excluir categoria?','A categoria '+removeCat+' será removida.',()=>{state.categories=state.categories.filter(c=>c!==removeCat);return changed('Categoria excluída.')})});
 $('bannerFile').onchange=async e=>{try{let img=await fileToImage(e.target.files[0]);if(img){bannerImage=img;renderBannerPreview()}}catch(err){toast(err.message)}};
 $('removeBannerImage').onclick=()=>{bannerImage='';$('bannerFile').value='';renderBannerPreview()};
 $('bannerForm').onsubmit=async e=>{e.preventDefault();state.banner={eyebrow:$('bannerEyebrow').value.trim(),title:$('bannerTitle').value.trim(),description:$('bannerDescription').value.trim(),image:bannerImage};renderHero();await changed('Banner salvo.')};
 $('exportData').onclick=()=>{let url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));let a=document.createElement('a');a.href=url;a.download='edubella-catalogo-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Backup exportado.')};
 $('importData').onchange=async e=>{let file=e.target.files[0];e.target.value='';if(!file)return;try{let imported=sanitize(JSON.parse(await file.text()));askConfirm('Importar catálogo?','Esta ação substitui o catálogo local atual por '+imported.products.length+' modelos.',()=>{state=imported;category='Todos';return changed('Catálogo importado.')})}catch(err){toast(err.message||'Arquivo inválido.')}};
 $('resetData').onclick=()=>askConfirm('Restaurar demonstração?','Todos os dados e fotografias locais adicionados serão removidos. Exporte um backup antes, se necessário.',()=>{state=clone(seed);category='Todos';return changed('Demonstração restaurada.')});
 $('confirmCancel').onclick=()=>{$('confirmDialog').close();confirmAction=null};$('confirmYes').onclick=async()=>{let fn=confirmAction;confirmAction=null;$('confirmDialog').close();if(fn)await fn()};
}
async function init(){
 bind();let saved=await readStore();if(!saved){try{saved=JSON.parse(localStorage.getItem('edubella-demo-v1')||'null')}catch{}}if(saved){try{state=sanitize(saved)}catch{toast('O catálogo salvo não pôde ser carregado. Exibindo a versão inicial.')}}renderHero();renderCatalog();if(location.hash==='#admin')showAdmin();
 if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('sw.js').catch(()=>{});
}
init();
