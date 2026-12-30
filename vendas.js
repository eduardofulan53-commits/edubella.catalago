'use strict';
const $=id=>document.getElementById(id), money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function cents(s){
 s=String(s).trim().replace(/^R\$\s*/,'');
 if(/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s))s=s.replaceAll('.','');
 if(!/^\d{1,7}([.,]\d{1,2})?$/.test(s))return null;
 const [a,b='']=s.split(/[.,]/);return Number(a)*100+Number(b.padEnd(2,'0'))
}
function calc(total,paid){
 const rate=total>100000?40:total>50000?35:30;
 const commission=Math.round(total*rate/100),due=total-commission;
 return {total,rate,commission,due,paid,open:total-paid,available:Math.max(0,paid-due),short:Math.max(0,due-paid)}
}
const sum=items=>items.reduce((t,i)=>t+i.qty*i.unit,0);
const stats=records=>calc(records.reduce((t,r)=>t+sum(r.items),0),records.reduce((t,r)=>t+r.paid,0));
const today=()=>{let d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const fmt=d=>d.split('-').reverse().join('/');
const key='edubella.sales.v1';
let saved=null,data={sales:[],archive:[]},products=[],cart=[],mode='single',edit=-1,blocked=false;
function warn(s){$('message').textContent=s}
function stop(){blocked=true;warn('Não foi possível ler os dados ou outra aba alterou as vendas. Recarregue a página antes de salvar.');$('save').disabled=true}
function commit(next){
 try{
 if(blocked||localStorage.getItem(key)!==saved){stop();return false}
 const value=JSON.stringify(next);localStorage.setItem(key,value);saved=value;data=next;return true
 }catch{alert('Não foi possível salvar. Confira o espaço e as permissões deste navegador.');return false}
}
function summary(records){
 const s=stats(records);
 return '<div><span>Total vendido</span><strong>'+money(s.total)+'</strong></div><div><span>Comissão · '+s.rate+'%</span><strong>'+money(s.commission)+'</strong></div><div><span>Para a Edubella</span><strong>'+money(s.due)+'</strong></div><div class="balance"><div><span>Já recebido</span><b>'+money(s.paid)+'</b></div><div><span>A receber</span><b>'+money(s.open)+'</b></div><div><span>Disponível agora</span><b>'+money(s.available)+'</b></div></div>'+(s.short?'<small style="color:white;grid-column:1/-1">Faltam receber '+money(s.short)+' para cobrir o repasse.</small>':'')
}
function record(r,i,active){
 const open=sum(r.items)-r.paid;
 const who=r.customer?esc(r.customer)+' · ':'';
 const status=open?'<span class="owed">A receber '+money(open)+'</span>':'<span>Pago</span>';
 return '<details class="record"><summary>'+who+esc(fmt(r.date))+' · '+(r.mode==='batch'?'Caderno':'Venda')+' · '+money(sum(r.items))+status+'</summary>'+r.items.map(p=>'<div>'+p.qty+' × '+esc(p.name)+' · '+money(p.unit*p.qty)+'</div>').join('')+'<small>Recebido '+money(r.paid)+' · A receber '+money(sum(r.items)-r.paid)+'</small>'+(active?'<div class="buttons"><button class="link" data-edit="'+i+'">Editar / receber</button><button class="link delete" data-del="'+i+'">Excluir</button></div>':'')+'</details>'
}
function historyList(){
 const term=norm($('lookup').value);
 const matches=data.sales.map((r,i)=>{
  if(!norm(r.customer||'').includes(term)||($('pendingOnly').checked&&sum(r.items)<=r.paid))return '';
  return record(r,i,true)
 }).reverse().join('');
 $('records').innerHTML=matches||'<p class="hint">'+(data.sales.length?'Nenhuma venda corresponde à busca neste período.':'Nenhuma venda registrada neste período.')+'</p>'
}
function render(){
 $('totals').innerHTML=summary(data.sales);
 $('historyTools').hidden=!data.sales.length;
 historyList();
 $('archive').innerHTML=data.archive.map(a=>'<details><summary>Período encerrado em '+esc(fmt(a.date))+' · '+money(stats(a.sales).total)+'</summary><div class="heroSales">'+summary(a.sales)+'</div>'+a.sales.map((r,i)=>record(r,i,false)).join('')+'</details>').join('');
 $('closePeriod').disabled=!data.sales.length;$('download').disabled=!data.sales.length&&!data.archive.length
}
function showProducts(){
 const q=norm($('search').value).replace(/dool/g,'doll'),cat=$('category').value;
 const list=products.filter(p=>(!cat||cat===p.category)&&norm(p.name+' '+p.id).replace(/dool/g,'doll').includes(q));
 $('count').textContent=list.length+' produto'+(list.length===1?'':'s');
 $('options').innerHTML=list.map(p=>'<button class="pick" data-pick="'+esc(p.id)+'">'+(p.image?'<img alt="" loading="lazy" src="'+esc(p.image)+'">':'')+'<span>'+esc(p.name)+'<small>Ref. '+esc(p.id)+' · '+(p.price==null?'Informe o preço':money(Math.round(p.price*100)))+'</small></span><b>+</b></button>').join('')||'<p class="hint">Nenhum produto encontrado.</p>';
 $('options').scrollTop=0
}
function setMode(m){
 mode=m;const one=m==='single';
 $('single').setAttribute('aria-pressed',one);$('batch').setAttribute('aria-pressed',!one);
 $('help').textContent=one?'Adicione as peças de uma venda.':'Some as quantidades já vendidas de cada produto. Inclua somente o que ainda não registrou aqui.';
 $('dateLabel').firstChild.textContent=one?'Data da venda':'Data de referência';
 $('title').textContent=edit>=0?'Editar lançamento':one?'Registrar venda':'Lançar do caderno';
 $('save').textContent=edit>=0?'Salvar alterações':one?'Registrar venda':'Registrar lote';$('cancel').hidden=edit<0
}
function items(){return cart.map(p=>({id:p.id,name:p.name,unit:cents(p.price),qty:Number(p.qty)}))}
function recalc(){
 const rows=items(),invalid=rows.some(p=>!p.unit||!Number.isInteger(p.qty)||p.qty<1||p.qty>9999),total=sum(rows),base=stats(data.sales.filter((_,i)=>i!==edit)).total;
 $('cartJump').textContent='Ver itens ('+rows.reduce((t,p)=>t+(Number.isInteger(p.qty)?p.qty:0),0)+') ↓';
 $('subtotal').textContent=invalid?'—':money(total);
 $('error').textContent=invalid?'Informe preços positivos e quantidades de 1 a 9.999.':base+total>9999999999?'Confira o valor informado.':'';
 const s=calc(base+total,0);
 $('preview').textContent=rows.length&&!$('error').textContent?'Comissão do período após salvar · '+s.rate+'% · '+money(s.commission):'';
 $('save').disabled=blocked||!rows.length||!!$('error').textContent;
 return total
}
function drawCart(){
 $('cart').innerHTML=cart.map((p,i)=>'<div class="item"><div class="line"><b>'+esc(p.name)+'</b><button class="link delete" data-remove="'+i+'">Remover</button></div><div class="line"><div class="steps"><button data-minus="'+i+'" aria-label="Diminuir quantidade">−</button><input aria-label="Quantidade" inputmode="numeric" type="number" min="1" max="9999" data-qty="'+i+'" value="'+esc(p.qty)+'"><button data-plus="'+i+'" aria-label="Aumentar quantidade">+</button></div><label>Preço unitário (R$)<input inputmode="decimal" data-price="'+i+'" placeholder="0,00" value="'+esc(p.price)+'"></label></div></div>').join('')||'<p class="hint">Toque em + para adicionar uma peça.</p>';
 recalc()
}
function reset(){
 cart=[];edit=-1;$('customer').value='';$('date').value=today();$('payment').value='';$('paid').value='';$('amountLabel').hidden=true;setMode(mode);drawCart()
}
function jump(id){$(id).scrollIntoView({block:'start',behavior:'smooth'})}
function decimal(n){return (n/100).toFixed(2).replace('.',',')}
function bind(){
 $('lookup').oninput=$('pendingOnly').onchange=historyList;
 $('paid').oninput=()=>recalc();
 $('search').oninput=$('category').onchange=showProducts;
 $('single').onclick=()=>setMode('single');$('batch').onclick=()=>setMode('batch');
 $('cartJump').onclick=()=>jump('cartPanel');
 $('options').onclick=e=>{
 const b=e.target.closest('[data-pick]');if(!b)return;
 const p=products.find(p=>p.id===b.dataset.pick),line=cart.find(x=>x.id===p.id);
 if(line)line.qty=Math.min(9999,Number(line.qty)+1);else cart.push({id:p.id,name:p.name,qty:1,price:p.price==null?'':decimal(Math.round(p.price*100))});
 drawCart();b.querySelector('b').textContent='✓';setTimeout(()=>b.querySelector('b').textContent='+',650);
 if(p.price==null)jump('cartPanel')
 };
 $('cart').oninput=e=>{const d=e.target.dataset;if('qty'in d)cart[d.qty].qty=e.target.value;if('price'in d)cart[d.price].price=e.target.value;recalc()};
 $('cart').onclick=e=>{const d=e.target.dataset;if('remove'in d)cart.splice(+d.remove,1);else if('plus'in d)cart[d.plus].qty=Math.min(9999,Number(cart[d.plus].qty)+1);else if('minus'in d)cart[d.minus].qty=Math.max(1,Number(cart[d.minus].qty)-1);else return;drawCart()};
 $('payment').onchange=()=>{$('amountLabel').hidden=$('payment').value!=='partial';recalc()};
 $('clear').onclick=$('cancel').onclick=()=>{if(!cart.length||confirm('Descartar este lançamento sem salvar?'))reset()};
 $('save').onclick=()=>{
 const total=recalc(),pay=$('payment').value,date=$('date').value;if($('save').disabled)return;
 const paid=pay==='full'?total:pay==='none'?0:cents($('paid').value);
 if(!date||date.length!==10||date>today())return $('error').textContent='Confira a data do lançamento.';
 if(!pay)return $('error').textContent='Selecione como a cliente pagou.';
 if(paid===null||pay==='partial'&&(paid<=0||paid>=total))return $('error').textContent='Confira o pagamento. O valor parcial deve ficar entre zero e o subtotal.';
 const sales=data.sales.slice();sales[edit<0?sales.length:edit]={date,items:items(),paid,mode,customer:$('customer').value.trim().slice(0,80)};
 if(!commit({...data,sales}))return;
 warn(edit<0?'Lançamento salvo.':'Lançamento atualizado.');reset();$('lookup').value='';$('pendingOnly').checked=false;render();$('search').value='';$('category').value='';if(products.length)showProducts();jump('totals')
 };
 $('records').onclick=e=>{
 const d=e.target.dataset;if(!('edit'in d||'del'in d))return;
 if(edit>=0||cart.length)return alert('Salve ou limpe o lançamento em andamento primeiro.');
 if('del'in d){if(confirm('Excluir este lançamento e recalcular o período?')&&commit({...data,sales:data.sales.filter((_,i)=>i!==+d.del)})){render();warn('Lançamento excluído.')}return}
 edit=+d.edit;const r=data.sales[edit];cart=r.items.map(i=>({...i,price:decimal(i.unit)}));$('customer').value=r.customer||'';setMode(r.mode);drawCart();$('date').value=r.date;$('paid').value=decimal(r.paid);$('payment').value=r.paid===sum(r.items)?'full':r.paid?'partial':'none';$('payment').onchange();jump('cartPanel')
 };
 $('closePeriod').onclick=()=>{
 if(cart.length||edit>=0)return alert('Conclua o lançamento em andamento primeiro.');
 if(!data.sales.length)return;
 const due=stats(data.sales).open;
 if(confirm((due?'Ainda há '+money(due)+' a receber. ':'')+'Encerrar o período? As vendas vão para o histórico somente para consulta, e a calculadora começa do zero.')&&commit({sales:[],archive:[{date:today(),sales:data.sales},...data.archive]})){reset();$('lookup').value='';$('pendingOnly').checked=false;render();warn('Período encerrado.');jump('totals')}
 };
 $('download').onclick=()=>{
 const report=[{sales:data.sales},...data.archive].map(a=>{
 const s=stats(a.sales);return [a.date?'Encerrado em '+fmt(a.date):'Período aberto','Vendido '+money(s.total),'Comissão '+s.rate+'% '+money(s.commission),'Edubella '+money(s.due),'Recebido '+money(s.paid),'A receber '+money(s.open),...a.sales.map(r=>'\n'+(r.customer?'Cliente: '+r.customer+' · ':'')+fmt(r.date)+' · '+(r.mode==='batch'?'Caderno':'Venda')+' · '+money(sum(r.items))+' · Recebido '+money(r.paid)+' · A receber '+money(sum(r.items)-r.paid)+'\n'+r.items.map(p=>p.id+' '+p.name+' · '+p.qty+' x '+money(p.unit)).join('\n'))].join('\n')
 }).join('\n\n-----------------\n\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeffEdubella · Vendas\n'+report],{type:'text/plain;charset=utf-8'}));a.download='Vendas-Edubella-'+today()+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 };
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null)stop()})
}
async function start(){
 bind();reset();
 try{saved=localStorage.getItem(key);if(saved)data=JSON.parse(saved);render()}catch{stop()}
 try{const result=await OnlineCatalog.load(false);products=result.products.filter(p=>p.active);for(const c of result.categories)$('category').append(new Option(c,c));showProducts()}
 catch{$('count').textContent='Catálogo indisponível.';$('options').innerHTML='<a href="./vendas.html">Recarregar produtos</a>'}
}
start();
