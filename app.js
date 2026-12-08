let catalogData;let activeGallery=[];let activeIndex=0;
const $=id=>document.getElementById(id);
const rub=n=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0}).format(n||0);
async function loadArchiveCatalog(){
 const archiveUrl='./ZLATAHAUS_user_images_integrated%20(3).zip';
 const response=await fetch(archiveUrl,{cache:'no-store'});
 if(!response.ok)throw new Error('Не удалось загрузить архив с фотографиями: '+response.status);
 if(!window.JSZip)throw new Error('Не загрузилась библиотека распаковки фотографий');
 const zip=await JSZip.loadAsync(await response.arrayBuffer());
 const catalogFile=zip.file('--main/catalog.json');
 if(!catalogFile)throw new Error('В архиве не найден каталог изображений');
 catalogData=JSON.parse(await catalogFile.async('string'));
 const paths=new Set();
 catalogData.categories.forEach(cat=>{if(cat.cover)paths.add(cat.cover);(cat.images||[]).forEach(im=>im.src&&paths.add(im.src));});
 (catalogData.portfolio||[]).forEach(im=>im.src&&paths.add(im.src));
 const urls={};
 for(const path of paths){
  const entry=zip.file('--main/'+path);
  if(!entry)throw new Error('В архиве отсутствует файл '+path);
  const blob=await entry.async('blob');
  urls[path]=URL.createObjectURL(new Blob([blob],{type:'image/webp'}));
 }
 catalogData.categories.forEach(cat=>{cat.cover=urls[cat.cover];(cat.images||[]).forEach(im=>im.src=urls[im.src]);});
 (catalogData.portfolio||[]).forEach(im=>im.src=urls[im.src]);
}
async function init(){
 try{await loadArchiveCatalog();}
 catch(err){
  console.error('Архив ZLATAHAUS не загружен:',err);
  try{const response=await fetch('catalog.json');if(!response.ok)throw new Error('catalog.json не загружен');catalogData=await response.json();}
  catch(fallbackError){console.error(fallbackError);$('categoryGrid').innerHTML='<p>Не удалось загрузить каталог. Обновите страницу позднее.</p>';return;}
 }
 renderCategories();renderPortfolio();renderMaterials();renderExtras();wireUI();$('year').textContent=new Date().getFullYear();updateDeliveryCost();
}
function renderCategories(){
 $('categoryGrid').innerHTML=catalogData.categories.map((cat,i)=>`<button class="category-card" type="button" data-category="${cat.id}" aria-expanded="false" style="animation-delay:${i*.08}s"><img src="${cat.cover}" alt="${cat.title}" loading="lazy"><span class="open-mark">＋</span><span class="cat-copy"><b>${cat.title}</b><small>${cat.subtitle}</small></span></button>`).join('');
 $('categoryGrid').querySelectorAll('[data-category]').forEach(btn=>btn.addEventListener('click',()=>openGallery(btn.dataset.category,btn)));
}
function openGallery(id,button){
 const cat=catalogData.categories.find(x=>x.id===id);if(!cat)return;
 document.querySelectorAll('.category-card').forEach(x=>x.setAttribute('aria-expanded',String(x===button)));
 const galleryImages=(cat.images||[]).filter((im,i,all)=>im.src&&all.findIndex(x=>x.src===im.src)===i);$('galleryTitle').textContent=cat.title;$('galleryGrid').innerHTML=galleryImages.map((im,i)=>`<button class="gallery-item gallery-open" type="button" data-lightbox="${i}" aria-label="Открыть фотографию: ${im.caption}"><img src="${im.src}" alt="${im.alt}" loading="lazy"><span class="gallery-zoom" aria-hidden="true">＋</span><span class="gallery-caption">${im.caption}</span></button>`).join('');
 activeGallery=galleryImages;$('galleryPanel').hidden=false;$('galleryPanel').scrollIntoView({behavior:'smooth',block:'nearest'});
 $('galleryGrid').querySelectorAll('[data-lightbox]').forEach(btn=>btn.addEventListener('click',()=>showLightbox(+btn.dataset.lightbox)));
}
function renderPortfolio(){
 const items=(catalogData.portfolio||[]).filter((im,i,all)=>im.src&&all.findIndex(x=>x.src===im.src)===i);
 $('worksGrid').innerHTML=items.map((im,i)=>`<button class="work-card" type="button" data-work-index="${i}" aria-label="Открыть: ${im.category} — ${im.caption}"><img src="${im.src}" alt="${im.alt}" loading="lazy"><span class="work-zoom">＋</span><span class="work-caption"><small>${im.category}</small><b>${im.caption}</b></span></button>`).join('');
 $('worksGrid').querySelectorAll('[data-work-index]').forEach(btn=>btn.addEventListener('click',()=>{activeGallery=items;showLightbox(+btn.dataset.workIndex)}));
}
function renderMaterials(){
 $('body').innerHTML='<option value="">Нужна консультация</option>'+catalogData.bodyMaterials.map((m,i)=>`<option value="${i}">${m.name}</option>`).join('');
 $('body').addEventListener('change',()=>{
   const mat=catalogData.bodyMaterials[+$('body').value];$('bodyColor').innerHTML='<option value="">Выберите оттенок</option>';
   $('swatchPalette').innerHTML='';$('colorHint').textContent=mat?'Выберите оттенок в палитре или списке.':'Выберите материал, затем оттенок.';
   if(!mat)return;
   mat.colors.forEach((c,i)=>{
    const option=document.createElement('option');option.value=c.name;option.textContent=c.name;$('bodyColor').append(option);
    const b=document.createElement('button');b.type='button';b.className='color-choice';b.innerHTML=`<i style="--swatch:${c.hex}"></i>${c.name}`;b.setAttribute('aria-pressed','false');
    b.addEventListener('click',()=>{ $('bodyColor').value=c.name;document.querySelectorAll('.color-choice').forEach(x=>x.setAttribute('aria-pressed','false'));b.setAttribute('aria-pressed','true');});$('swatchPalette').append(b);
   });
 });
 $('bodyColor').addEventListener('change',()=>document.querySelectorAll('.color-choice').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent.trim()===$('bodyColor').value))));
}
function renderExtras(){
 $('extrasList').innerHTML=catalogData.extras.map(item=>`<div class="extra-row"><label class="extra-name"><input type="checkbox" data-extra="${item.id}"><span>${item.name}</span></label><div class="stepper" data-stepper="${item.id}"><button type="button" data-delta="-1" aria-label="Уменьшить количество">−</button><output>0</output><button type="button" data-delta="1" aria-label="Увеличить количество">＋</button></div></div>`).join('');
 $('extrasList').querySelectorAll('.extra-row').forEach(row=>{
  const check=row.querySelector('input[type=checkbox]'),out=row.querySelector('output');
  row.querySelectorAll('[data-delta]').forEach(btn=>btn.addEventListener('click',()=>{
   let n=Math.max(0,Math.min(99,+out.textContent+(+btn.dataset.delta)));out.textContent=n;check.checked=n>0;
  }));
  check.addEventListener('change',()=>{if(check.checked&&+out.textContent===0)out.textContent=1;if(!check.checked)out.textContent=0;});
 });
}
function updateDeliveryCost(){
 const liftType=$('lift').value;const floor=Math.max(0,+$('floor').value||0);const sections=Math.max(1,+$('deliverySections').value||1);
 const rate=liftType==='Без лифта'?500:(liftType==='Лифт'?200:0);
 $('deliveryCost').textContent=rub(floor*rate*sections);
}
function getValue(id){return $(id)?.value?.trim()||'';}
function wireUI(){
 const kind=$('kind'),dresserFields=$('dresserFields');
 const syncDresserFields=()=>{if(dresserFields)dresserFields.hidden=kind.value!=='Тумба / комод';};
 kind.addEventListener('change',syncDresserFields);syncDresserFields();
 $('sendToCalculator')?.addEventListener('click',()=>{
  const selectedMaterial=$('body').value;
  const extras={};
  document.querySelectorAll('.extra-row').forEach(row=>{
   const id=row.querySelector('input[type="checkbox"]')?.dataset.extra;
   const count=+(row.querySelector('output')?.textContent||0);
   if(id&&count)extras[id]=count;
  });
  const data={kind:getValue('kind'),room:getValue('room'),width:+getValue('width')||0,height:+getValue('height')||0,depth:+getValue('depth')||0,qty:+getValue('qty')||1,body:selectedMaterial?catalogData.bodyMaterials[+selectedMaterial].name:'ЛДСП Egger / Kronospan',bodyColor:getValue('bodyColor'),front:getValue('front')||'ЛДСП',drawers:+getValue('dresserDrawers')||extras.drawers||0,runner:getValue('dresserRunner')||'Стандартные',shelves:+getValue('dresserShelves')||extras.shelves||0,handles:+getValue('dresserHandles')||0,extras,deliveryPlace:document.querySelector('input[name="deliveryPlace"]:checked')?.value||'Не указано',lift:getValue('lift')||'Лифт',floor:+getValue('floor')||0,deliverySections:+getValue('deliverySections')||1,install:getValue('install')||'Пока не знаю',address:getValue('address')};
  if(!data.kind){$('calculatorTransferStatus').textContent='Сначала выберите тип мебели.';return;}
  if(!data.width||!data.height||!data.depth){$('calculatorTransferStatus').textContent='Укажите ширину, высоту и глубину изделия в миллиметрах.';return;}
  localStorage.setItem('zlatahausFurnitureEstimate',JSON.stringify(data));
  $('calculatorTransferStatus').textContent='Параметры сохранены. Открываем смету с рассчитанными модулями и комплектующими…';
  window.location.href='calculator.html?from=request';
 });

 $('closeGallery').addEventListener('click',()=>{$('galleryPanel').hidden=true;document.querySelectorAll('.category-card').forEach(x=>x.setAttribute('aria-expanded','false'));});
 ['lift','floor','deliverySections'].forEach(id=>$(id).addEventListener('input',updateDeliveryCost));
 document.querySelector('.menu-toggle')?.addEventListener('click',()=>{const nav=document.querySelector('.mobile-links');nav.hidden=!nav.hidden;document.querySelector('.menu-toggle').setAttribute('aria-expanded',String(!nav.hidden));});
 $('lightboxClose').addEventListener('click',hideLightbox);$('lightboxPrev').addEventListener('click',()=>showLightbox((activeIndex-1+activeGallery.length)%activeGallery.length));$('lightboxNext').addEventListener('click',()=>showLightbox((activeIndex+1)%activeGallery.length));
 $('lightbox').addEventListener('click',e=>{if(e.target===$('lightbox'))hideLightbox();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')hideLightbox();if(!$('lightbox').hidden&&e.key==='ArrowRight')showLightbox((activeIndex+1)%activeGallery.length);if(!$('lightbox').hidden&&e.key==='ArrowLeft')showLightbox((activeIndex-1+activeGallery.length)%activeGallery.length);});
 $('estimateForm').addEventListener('submit',submitForm);
}
function showLightbox(i){activeIndex=i;const item=activeGallery[i];$('lightboxImage').src=item.src;$('lightboxImage').alt=item.alt;$('lightboxCaption').textContent=item.caption;$('lightbox').hidden=false;document.body.style.overflow='hidden';}
function hideLightbox(){$('lightbox').hidden=true;document.body.style.overflow='';}
function submitForm(e){
 e.preventDefault();if(!$('estimateForm').reportValidity())return;
 const get=id=>$(id).value.trim();
 const selectedExtras=[...document.querySelectorAll('.extra-row')].map(row=>{const check=row.querySelector('input[type=checkbox]');return check.checked?`${check.parentElement.innerText.trim()}: ${row.querySelector('output').textContent}`:null;}).filter(Boolean);
 const place=document.querySelector('input[name="deliveryPlace"]:checked')?.value||'Не указано';
 const liftType=get('lift');const deliveryRate=liftType==='Без лифта'?500:(liftType==='Лифт'?200:0);const deliveryCharge=Math.max(0,+get('floor')||0)*deliveryRate*Math.max(1,+get('deliverySections')||1);
 const color=get('bodyColor');
 const rows=[
 ['Тип мебели',get('kind')],['Помещение',get('room')],['Габариты, мм',`Ширина ${get('width')||'не указана'} × Высота ${get('height')||'не указана'} × Глубина ${get('depth')||'не указана'}`],
 ['Количество изделий / секций',get('qty')],['Материал корпуса',get('body')?catalogData.bodyMaterials[+get('body')].name:'Нужна консультация'],['Цвет корпуса',color],['Фасады',get('front')],['Дополнительная комплектация',selectedExtras.join('; ')||'Не выбрана'],
 ['Доставка',place],['Подъём',get('lift')],['Этаж',get('floor')],['Количество секций для подъёма',get('deliverySections')],['Стоимость подъёма по тарифу',rub(deliveryCharge)],['Сборка / монтаж',get('install')],['Адрес',get('address')],['Бюджет',get('budget')],['Комментарий',get('details')],['Имя',get('name')],['Телефон',get('phone')],['Email',get('email')]
 ];
 const body='Заявка на предварительный расчёт ZLATAHAUS\n\n'+rows.filter(x=>x[1]).map(x=>x[0]+': '+x[1]).join('\n')+'\n\nПрошу связаться для уточнения данных и подготовки сметы.';
 const subject='Заявка на расчёт мебели — '+get('kind');
 $('formStatus').textContent='Подготовлено письмо с параметрами проекта. Откроется почтовое приложение.';
 window.location.href='mailto:Zlata2015@gmail.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}
document.addEventListener('DOMContentLoaded',init);

function initScrollMotion(){
 const targets=document.querySelectorAll('.trust-strip,.projects-section .section-head,.category-card,.manifesto-grid,.services,.process-grid,.estimate-grid,.estimate-breakdown,.closing-content,.contact-grid');
 if(!('IntersectionObserver' in window)){targets.forEach(el=>el.classList.add('is-visible'));return;}
 const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target);}});},{threshold:.12,rootMargin:'0px 0px -35px 0px'});
 targets.forEach((el,i)=>{el.classList.add('scroll-reveal');if(el.classList.contains('category-card'))el.style.transitionDelay=(i%4)*90+'ms';observer.observe(el);});
}
document.addEventListener('DOMContentLoaded',initScrollMotion);
