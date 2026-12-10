/* ===== Настройки ===== */
const ADMIN_CODE = "shifr2026";     // ← свой код поменяйте здесь
const PAGE = 10;                    // статей на странице за раз
const KEY  = "shifr_posts";

/* ===== Категории =====
   Чтобы добавить новую категорию:
   1) добавьте строку сюда (slug, title, file);
   2) скопируйте любой crypto.html в <file>.html и поменяйте в нём PAGE_CATEGORY/PAGE_TITLE. */
const CATEGORIES = [
  {slug:"crypto",  title:"Криптография", file:"crypto.html"},
  {slug:"tools",   title:"Инструменты",  file:"tools.html"},
  {slug:"privacy", title:"Приватность",  file:"privacy.html"}
];

const PAGE_CATEGORY = window.PAGE_CATEGORY || null;      // null = главная (все статьи)
const PAGE_TITLE    = window.PAGE_TITLE || "Все статьи";

let admin=false, editId=null, shown=PAGE, posts=null;

const SEED=[
  {id:"p1",category:"crypto",title:"Добро пожаловать в shifr.journal",tags:["начало"],
   ts:Date.now(),date:new Date().toLocaleDateString("ru-RU"),
   excerpt:"Нажмите «Админ», введите код и напишите первую статью.",
   body:"Это стартовая статья.\n\nНажмите «Админ», введите код и выберите категорию при написании. Чтобы опубликовать для всех — скачайте posts.json и добавьте в репозиторий."}
];

/* ===== Хранилище ===== */
function load(){ try{return JSON.parse(localStorage.getItem(KEY))||null}catch(e){return null} }
function save(a){ localStorage.setItem(KEY, JSON.stringify(a)) }
function esc(s){return (s||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
function bodyHTML(t){ return (t||"").split(/\n\s*\n/).map(p=>`<p>${esc(p).replace(/\n/g,"<br>")}</p>`).join("") }
function catTitle(slug){ const c=CATEGORIES.find(x=>x.slug===slug); return c?c.title:slug }
function autoExcerpt(p){
  if(p.excerpt && p.excerpt.trim()) return p.excerpt.trim();
  const first=(p.body||"").split(/\n\s*\n/)[0].replace(/\n/g," ");
  return first.length>180 ? first.slice(0,180).replace(/\s+\S*$/,"")+"…" : first;
}

/* ===== Каркас страницы ===== */
function scaffold(){
  const nav = `<a href="index.html" class="${PAGE_CATEGORY?'':'active'}">Все</a>` +
    CATEGORIES.map(c=>`<a href="${c.file}" class="${PAGE_CATEGORY===c.slug?'active':''}">${c.title}</a>`).join("");
  const opts = CATEGORIES.map(c=>`<option value="${c.slug}">${c.title}</option>`).join("");
  document.body.innerHTML=`
  <header><div class="bar">
    <div class="logo" id="logo"><b>shifr</b>.journal</div>
    <nav class="nav">${nav}</nav>
    <button class="btn" id="themeBtn" aria-label="Тема">🌙</button>
    <button class="btn" id="adminBtn">Админ</button>
  </div></header>
  <div class="toolbar" id="toolbar" style="display:none">
    <button class="btn primary" id="newBtn">✎ Новая статья</button>
    <button class="btn" id="exportBtn">⬇ Скачать posts.json</button>
    <button class="btn" id="importBtn">⬆ Импорт posts.json</button>
    <button class="btn" id="reloadBtn">↻ Загрузить из posts.json</button>
    <input type="file" id="importFile" accept=".json">
  </div>
  <main id="view"></main>
  <section class="panel" id="editor">
    <h3 id="editorTitle">Новая статья</h3>
    <div class="field"><label>Категория</label><select id="fCat">${opts}</select></div>
    <div class="field"><label>Заголовок</label><input id="fTitle" placeholder="Заголовок статьи"></div>
    <div class="field"><label>Теги (через запятую)</label><input id="fTags" placeholder="ключ, подпись"></div>
    <div class="field"><label>Краткое описание (для списка; пусто — возьмётся начало текста)</label><input id="fExcerpt"></div>
    <div class="field"><label>Текст (пустая строка = новый абзац)</label><textarea id="fBody"></textarea></div>
    <div class="actions"><button class="btn primary" id="saveBtn">Сохранить</button><button class="btn" id="cancelBtn">Отмена</button></div>
    <div class="preview"><div class="lbl">Предпросмотр:</div><div class="card article" id="prev" style="border-style:dashed"></div></div>
  </section>
  <footer>Чтобы статьи увидели все — «Скачать posts.json» и добавьте файл в репозиторий. Без сторонних сервисов.</footer>`;
  wire();
}

/* ===== Данные и маршрут ===== */
function filtered(){ return (PAGE_CATEGORY? posts.filter(p=>p.category===PAGE_CATEGORY):posts).slice().sort((a,b)=>b.ts-a.ts) }

function route(){
  closeEditor();
  const id=location.hash.replace(/^#/,"");
  const p=id?posts.find(x=>x.id===id):null;
  if(p){ renderArticle(p); document.getElementById("toolbar").style.display="none"; }
  else { renderList(); document.getElementById("toolbar").style.display=admin?"flex":"none"; }
  window.scrollTo(0,0);
}

function renderList(){
  const v=document.getElementById("view");
  const list=filtered();
  let html = PAGE_CATEGORY?`<div class="page-title">Категория: ${esc(PAGE_TITLE)}</div>`:"";
  if(!list.length){ v.innerHTML=html+`<div class="empty">Пока нет статей.</div>`; return; }
  v.innerHTML=html;
  list.slice(0,shown).forEach(p=>{
    const el=document.createElement("article"); el.className="card";
    el.innerHTML=`
      <div class="meta"><span class="avatar">S</span> shifr · ${p.date}<span class="cat-badge">${esc(catTitle(p.category))}</span></div>
      <h2 class="ptitle"><a href="#${p.id}">${esc(p.title)}</a></h2>
      <div class="excerpt">${esc(autoExcerpt(p))}</div>
      ${p.tags&&p.tags.length?`<div class="tags">${p.tags.map(t=>`<span>#${esc(t)}</span>`).join("")}</div>`:""}
      ${admin?`<div class="adminrow"><button class="btn" data-edit="${p.id}">✎ Редактировать</button><button class="btn danger" data-del="${p.id}">🗑 Удалить</button></div>`:""}`;
    v.appendChild(el);
  });
  if(list.length>shown){
    const b=document.createElement("button"); b.className="btn more"; b.textContent="Показать ещё";
    b.onclick=()=>{ shown+=PAGE; renderList(); }; v.appendChild(b);
  }
}

function renderArticle(p){
  document.getElementById("view").innerHTML=`
    <button class="back" id="backBtn">← Назад</button>
    <article class="card article">
      <div class="meta"><span class="avatar">S</span> shifr · ${p.date}<span class="cat-badge">${esc(catTitle(p.category))}</span></div>
      <h1>${esc(p.title)}</h1>
      <div class="body">${bodyHTML(p.body)}</div>
      ${p.tags&&p.tags.length?`<div class="tags">${p.tags.map(t=>`<span>#${esc(t)}</span>`).join("")}</div>`:""}
      ${admin?`<div class="adminrow"><button class="btn" data-edit="${p.id}">✎ Редактировать</button><button class="btn danger" data-del="${p.id}">🗑 Удалить</button></div>`:""}
    </article>`;
  document.getElementById("backBtn").onclick=()=>{ location.hash=""; };
}

/* ===== Редактор ===== */
function openEditor(p){
  editId=p?p.id:null;
  document.getElementById("editorTitle").textContent=p?"Редактировать статью":"Новая статья";
  document.getElementById("fCat").value=p?p.category:(PAGE_CATEGORY||CATEGORIES[0].slug);
  document.getElementById("fTitle").value=p?p.title:"";
  document.getElementById("fTags").value=p?(p.tags||[]).join(", "):"";
  document.getElementById("fExcerpt").value=p?(p.excerpt||""):"";
  document.getElementById("fBody").value=p?p.body:"";
  document.getElementById("editor").classList.add("open");
  updatePreview();
  window.scrollTo({top:document.getElementById("editor").offsetTop-20,behavior:"smooth"});
  document.getElementById("fTitle").focus();
}
function closeEditor(){ const e=document.getElementById("editor"); if(e) e.classList.remove("open"); editId=null; }
function updatePreview(){
  const t=document.getElementById("fTitle").value||"Заголовок";
  const tags=document.getElementById("fTags").value.split(",").map(s=>s.trim()).filter(Boolean);
  const b=document.getElementById("fBody").value||"Текст…";
  const cat=document.getElementById("fCat").value;
  document.getElementById("prev").innerHTML=`
    <div class="meta"><span class="avatar">S</span> shifr · ${new Date().toLocaleDateString("ru-RU")}<span class="cat-badge">${esc(catTitle(cat))}</span></div>
    <h1>${esc(t)}</h1><div class="body">${bodyHTML(b)}</div>
    ${tags.length?`<div class="tags">${tags.map(x=>`<span>#${esc(x)}</span>`).join("")}</div>`:""}`;
}

/* ===== События ===== */
function wire(){
  document.getElementById("adminBtn").onclick=()=>{
    if(!admin){ const c=prompt("Код администратора:"); if(c!==ADMIN_CODE){ if(c!==null) alert("Неверный код"); return; }
      admin=true; document.getElementById("adminBtn").textContent="Выйти"; }
    else { admin=false; closeEditor(); document.getElementById("adminBtn").textContent="Админ"; }
    route();
  };
  document.getElementById("logo").onclick=()=>{ location.href="index.html"; };
  document.getElementById("newBtn").onclick=()=>openEditor(null);
  document.getElementById("cancelBtn").onclick=closeEditor;
  ["fTitle","fTags","fExcerpt","fBody","fCat"].forEach(id=>{
    const el=document.getElementById(id); el.addEventListener("input",updatePreview); el.addEventListener("change",updatePreview);
  });
  document.getElementById("saveBtn").onclick=()=>{
    const title=document.getElementById("fTitle").value.trim();
    const body=document.getElementById("fBody").value.trim();
    if(!title||!body){ alert("Заполните заголовок и текст"); return; }
    const tags=document.getElementById("fTags").value.split(",").map(s=>s.trim()).filter(Boolean);
    const excerpt=document.getElementById("fExcerpt").value.trim();
    const category=document.getElementById("fCat").value;
    if(editId){ const p=posts.find(x=>x.id===editId); Object.assign(p,{title,body,tags,excerpt,category}); }
    else { posts.push({id:"p"+Date.now(),category,title,body,tags,excerpt,ts:Date.now(),date:new Date().toLocaleDateString("ru-RU")}); }
    save(posts); closeEditor(); shown=PAGE; location.hash=""; route();
  };
  document.addEventListener("click",e=>{
    const ed=e.target.closest("[data-edit]"); if(ed){ openEditor(posts.find(x=>x.id===ed.dataset.edit)); return; }
    const dl=e.target.closest("[data-del]"); if(dl && confirm("Удалить статью?")){ posts=posts.filter(x=>x.id!==dl.dataset.del); save(posts); location.hash=""; route(); }
  });
  document.getElementById("exportBtn").onclick=()=>{
    const blob=new Blob([JSON.stringify(posts,null,2)],{type:"application/json"});
    const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="posts.json"; a.click();
  };
  document.getElementById("importBtn").onclick=()=>document.getElementById("importFile").click();
  document.getElementById("importFile").onchange=ev=>{
    const f=ev.target.files[0]; if(!f) return; const r=new FileReader();
    r.onload=()=>{ try{ posts=JSON.parse(r.result); save(posts); shown=PAGE; location.hash=""; route(); alert("Загружено"); }catch(e){ alert("Ошибка файла"); } };
    r.readAsText(f);
  };
  document.getElementById("reloadBtn").onclick=async()=>{
    if(!confirm("Заменить статьи версией из posts.json в репозитории?")) return;
    try{ const r=await fetch("posts.json",{cache:"no-store"}); if(r.ok){ posts=await r.json(); save(posts); shown=PAGE; location.hash=""; route(); alert("Обновлено"); } else alert("posts.json не найден"); }catch(e){ alert("Не удалось загрузить"); }
  };
  const tb=document.getElementById("themeBtn");
  if(localStorage.getItem("theme")==="dark"){document.documentElement.dataset.theme="dark";tb.textContent="☀️";}
  tb.onclick=()=>{ const d=document.documentElement.dataset.theme!=="dark"; document.documentElement.dataset.theme=d?"dark":""; tb.textContent=d?"☀️":"🌙"; localStorage.setItem("theme",d?"dark":"light"); };
}

/* ===== Старт ===== */
async function init(){
  posts=load();
  if(!posts){ try{ const r=await fetch("posts.json",{cache:"no-store"}); if(r.ok) posts=await r.json(); }catch(e){} if(!posts) posts=SEED.slice(); save(posts); }
  scaffold();
  window.addEventListener("hashchange",route);
  route();
}
init();
