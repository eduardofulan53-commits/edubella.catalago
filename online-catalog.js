'use strict';
window.OnlineCatalog = (() => {
 const config=window.EDUBELLA_BACKEND||{};
 const url=String(config.url||'').replace(/\/$/,'');
 const key=String(config.key||'');
 const ready=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)&&(key.startsWith('sb_publishable_')||key.startsWith('eyJ'));
 const bucket='edubella-catalog';
 let session=null, admin=false, refreshPromise=null;
 function imageURL(path){return typeof path==='string'&&/^(products|banner)\/[0-9a-f-]+\.(jpg|png|webp)$/.test(path)?url+'/storage/v1/object/public/'+bucket+'/'+path:''}
 function imagePath(src){const prefix=url+'/storage/v1/object/public/'+bucket+'/';if(typeof src!=='string'||!src.startsWith(prefix))return '';const p=src.slice(prefix.length);return imageURL(p)===src?p:''}
 async function api(path,{method='GET',body,headers={},token=null}={}){
  if(!ready)throw new Error('O banco de dados ainda não está configurado.');
  const h={apikey:key,...headers};
  if(token)h.Authorization='Bearer '+token;
  if(body!==undefined&&!(body instanceof Blob)){h['Content-Type']='application/json';body=JSON.stringify(body)}
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),30000);
  try{
   const response=await fetch(url+path,{method,headers:h,body,cache:'no-store',redirect:'error',signal:ctrl.signal});
   let value=null;try{value=await response.json()}catch{}
   if(!response.ok){const e=new Error(response.status===401?'Acesso expirado ou credenciais inválidas.':response.status===403?'Ação não autorizada.':response.status===409?'O cadastro está em uso ou já existe.':response.status===429?'Muitas tentativas. Aguarde alguns instantes.':'Não foi possível concluir a solicitação.');e.status=response.status;e.code=value?.code;throw e}
   return value;
  }catch(e){if(e.name==='AbortError')throw new Error('A conexão demorou demais. Confira a internet.');throw e}
  finally{clearTimeout(timer)}
 }
 function setSession(v){if(!v?.access_token||!v?.refresh_token)throw new Error('Sessão inválida.');session={access:v.access_token,refresh:v.refresh_token,expires:Date.now()+Number(v.expires_in||3600)*1000}}
 async function token(){
  if(!session)throw new Error('Entre novamente na administração.');
  if(Date.now()<session.expires-60000)return session.access;
  if(!refreshPromise)refreshPromise=(async()=>{try{let v=await api('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh}});setSession(v);return session.access}catch(e){session=null;admin=false;throw e}finally{refreshPromise=null}})();
  return refreshPromise;
 }
 async function read(table,query='',privileged=false){return api('/rest/v1/'+table+'?'+query,{token:privileged?await token():null})}
 async function readPages(table,query,privileged){let result=[];for(let off=0;;off+=500){const rows=await read(table,query+'&limit=500&offset='+off,privileged);if(!Array.isArray(rows))throw new Error('Resposta de catálogo inválida.');result.push(...rows);if(rows.length<500)break;if(off>=50000)throw new Error('O catálogo excede o limite desta versão.')}return result}
 async function login(email,password){
  admin=false;session=null;
  let v;
  try{v=await api('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});setSession(v);const a=await read('edubella_admins','select=user_id&limit=1',true);if(!a?.length)throw new Error('Esta conta não tem permissão de administração.');admin=true}
  catch(e){await logout();throw e}
 }
 async function logout(){const s=session;session=null;admin=false;if(s){try{await api('/auth/v1/logout',{method:'POST',token:s.access})}catch{}}}
 async function load(privileged=false){
  if(privileged&&!admin)throw new Error('Entre com uma conta autorizada.');
  const [products,categories,banners]=await Promise.all([
   readPages('edubella_products','select=*&order=position.asc,id.asc'+(privileged?'':'&active=eq.true'),privileged),
   readPages('edubella_categories','select=*&order=position.asc,name.asc',privileged),
   read('edubella_banner','select=*&id=eq.1',privileged)
  ]);
  if(!banners?.[0])throw new Error('Configuração do catálogo não encontrada.');
  return {products:products.map(p=>({...p,image:imageURL(p.image_path)})),categories:categories.map(c=>c.name),categoryRows:categories,banner:{...banners[0],image:imageURL(banners[0].image_path)}};
 }
 function filters(name,value,revision){const f=new URLSearchParams();f.set(name,'eq.'+value);if(revision!==undefined)f.set('revision','eq.'+revision);return f.toString()}
 async function mutate(table,method,query,body){
  if(!admin)throw new Error('Entre com uma conta autorizada.');
  const result=await api('/rest/v1/'+table+(query?'?'+query:''),{method,body,headers:{Prefer:'return=representation'},token:await token()});
  if(!Array.isArray(result)||result.length!==1)throw new Error('O cadastro foi alterado por outra pessoa ou não está mais disponível. Atualize e tente novamente.');
  return result[0];
 }
 async function upload(src,folder){
  if(!src)return '';
  const existing=imagePath(src);if(existing&&existing.startsWith(folder+'/'))return existing;
  if(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src))throw new Error('Imagem inválida.');
  const blob=await (await fetch(src)).blob(), ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[blob.type];
  if(!ext||blob.size>10485760)throw new Error('Imagem inválida ou maior que 10 MB.');
  const path=folder+'/'+crypto.randomUUID()+'.'+ext;
  await api('/storage/v1/object/'+bucket+'/'+path,{method:'POST',body:blob,headers:{'Content-Type':blob.type,'x-upsert':'false'},token:await token()});
  return path;
 }
 async function saveProduct(product,old,position){
  const payload={id:product.id,name:product.name,category:product.category,price:product.price,colors:product.colors,sizes:product.sizes,active:product.active,new:product.new,image_path:await upload(product.image,'products')};
  if(old)return mutate('edubella_products','PATCH',filters('id',old.id,old.revision),payload);
  return mutate('edubella_products','POST','',{...payload,position});
 }
 return {ready,invite:(invite,details)=>api('/rest/v1/rpc/edubella_pilot_request',{method:'POST',body:{invite,details}}),review:async(rid,approve)=>api('/rest/v1/rpc/edubella_pilot_review',{method:'POST',body:{rid,approve},token:await token()}),unread:()=>readPages('edubella_registrations','select=id&reviewed_notice=eq.false&order=created_at.desc,id.asc',true),
 acknowledge:id=>mutate('edubella_registrations','PATCH',filters('id',id),{reviewed_notice:true}),registrations:()=>readPages('edubella_registrations','select=id,first_name,last_name,kind,city,email,promoter,phone,decision,reviewed_notice&order=created_at.desc,id.asc',true),get authorized(){return admin},imagePath,imageURL,login,logout,load,saveProduct,
  toggleProduct:p=>mutate('edubella_products','PATCH',filters('id',p.id,p.revision),{active:!p.active}),
  deleteProduct:p=>mutate('edubella_products','DELETE',filters('id',p.id,p.revision)),
  createCategory:(name,position)=>mutate('edubella_categories','POST','',{name,position}),
  renameCategory:(c,name)=>mutate('edubella_categories','PATCH',filters('name',c.name,c.revision),{name}),
  deleteCategory:c=>mutate('edubella_categories','DELETE',filters('name',c.name,c.revision)),
  saveBanner:async (b,old)=>mutate('edubella_banner','PATCH',filters('id',1,old.revision),{eyebrow:b.eyebrow,title:b.title,description:b.description,image_path:await upload(b.image,'banner')})
 };
})();
