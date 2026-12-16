(() => {
  const root = document.documentElement
  const el = id => document.getElementById(id)
  const lang = el('langToggle'), menu = el('menu'), nav = el('nav')
  const en = () => root.dataset.locale === 'en'
  const t = (zh, english) => en() ? english : zh
  const label = (node, zh, english) => {
    node.title = t(zh, english)
    node.setAttribute('aria-label',node.title)
  }
  const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>'
  const all = selector => [...document.querySelectorAll(selector)]
  const more = document.querySelector('.more')
  const filterBtns = all('.filter-btn')
  const papers = all('.pub-item')
  let filter = 'all', expanded = false
  for (const btn of filterBtns) {
    const category=btn.dataset.filter
    btn.lastElementChild.textContent = papers.filter(p=>p.dataset.cats.split(' ').includes(category)).length
    btn.onclick = () => {
      filter = category
      expanded = false
      listPapers()
    }
  }
  function listPapers() {
    let count=0
    for(const btn of filterBtns) btn.setAttribute('aria-pressed',String(btn.dataset.filter===filter))
    for (const paper of papers) {
      const matches = paper.dataset.cats.split(' ').includes(filter)
      if (matches) count++
      paper.hidden = !matches || (!expanded && count>5)
    }
    more.hidden = count<=5
    more.setAttribute('aria-expanded',String(expanded))
    more.innerHTML = (expanded ? t('收起列表','Show fewer') : t('查看全部 '+count+' 篇','Show all '+count+' papers')) + icon('down')
  }
  more.onclick = () => {
    expanded=!expanded
    listPapers()
    if(!expanded) el('publications').scrollIntoView()
  }
  const navLinks = all('#nav a')
  function setMenu(show) {
    menu.setAttribute('aria-expanded',String(show))
    menu.querySelector('use').setAttribute('href',show?'#i-close':'#i-menu')
    nav.classList.toggle('opened',show)
    label(menu,show?'关闭菜单':'菜单',show?'Close menu':'Menu')
  }
  menu.onclick=()=>setMenu(!nav.classList.contains('opened'))
  document.addEventListener('click', event=>{
    if(!event.composedPath().includes(menu) && nav.classList.contains('opened')) setMenu(false)
  })
  document.addEventListener('keydown', event=>{
    if(event.key==='Escape' && nav.classList.contains('opened')) { setMenu(false); menu.focus() }
  })
  document.addEventListener('focusin', event=>{
    if(nav.classList.contains('opened') && !event.target.closest('header')) setMenu(false)
  })
  function markSection(){
    const atBottom = window.scrollY+innerHeight >= root.scrollHeight-3
    const current = atBottom ? navLinks.at(-1) : navLinks.filter(link=>document.querySelector(link.hash).getBoundingClientRect().top <= 115).at(-1) || navLinks[0]
    for(const link of navLinks){
      if(link===current) link.setAttribute('aria-current','location')
      else link.removeAttribute('aria-current')
    }
  }
  addEventListener('scroll',markSection,{passive:true})
  addEventListener('resize',markSection)
  addEventListener('pageshow',()=>{
    markSection()
    requestAnimationFrame(()=>root.classList.add('navigable'))
  })
  const titles={
    virtual:['H&E → 虚拟 ST / SP','H&E → Virtual ST / SP'],
    immune:['虚拟免疫细胞','Virtual immune cell'],
    knowledge:['AI 构建生物数据库','AI for biodatabases']
  }
  const film=el('showcase')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let onScreen=false
  film.muted=true
  function schedule(){
    if(!onScreen||document.hidden||reduce.matches||document.querySelector('dialog[open]')) film.pause()
    else film.play().catch(()=>{})
  }
  if(reduce.matches) film.autoplay=false
  // Some local preview servers cannot provide the byte ranges Safari requests.
  function recoverMovie(){
    if(film.src.startsWith('blob:'))return
    fetch(film.src).then(r=>{
      if(!r.ok)throw Error('Unavailable movie')
      return r.blob()
    }).then(blob=>{
      film.src=URL.createObjectURL(blob)
      schedule()
    }).catch(()=>{}) // The opening frame stays visible if offline.
  }
  film.addEventListener('error',recoverMovie,{once:true})
  const topInset=document.querySelector('.site-header').offsetHeight
  new IntersectionObserver(([entry])=>{
    onScreen=entry.isIntersecting
    schedule()
  },{rootMargin:'-'+topInset+'px 0px 0px'}).observe(film)
  document.addEventListener('visibilitychange',schedule)
  reduce.addEventListener('change',schedule)
  for(const dialog of all('dialog')) dialog.addEventListener('close',schedule)
  document.addEventListener('pointerdown',schedule,{once:true})
  function setLocale(next) {
    root.dataset.locale=next==='en'?'en':'zh'
    root.lang=t('zh-CN','en')
    try { localStorage.setItem('gaolab_locale',root.dataset.locale) } catch {}
    label(lang,'Switch to English','切换到中文')
    label(el('copy'),'复制邮箱','Copy email')
    film.setAttribute('aria-label',t('组织分层、全队列三维 UMAP 与实验室概念模型','Tissue layers, 3D UMAP of the full cohort and a conceptual laboratory model'))
    all('.close').forEach(node=>label(node,'关闭','Close'))
    el('applyLink').href='mailto:jian_gao@hospital.cqmu.edu.cn?cc=gaojian8977@gmail.com&subject='+encodeURIComponent(t('【应聘岗位-姓名-研究方向】','[Position - Name - Research focus]'))
    setMenu(false)
    listPapers()
    markSection()
  }
  let saved
  try {saved=localStorage.getItem('gaolab_locale')} catch {}
  const query=new URLSearchParams(location.search).get('lang')
  setLocale(['zh','en'].includes(query)?query:saved)
  lang.onclick=()=>{
    const current=navLinks.find(link=>link.hasAttribute('aria-current'))
    setLocale(en()?'zh':'en')
    if(current && location.hash===current.hash) document.querySelector(current.hash).scrollIntoView({behavior:'instant'})
  }
  let copyTimer
  el('copy').onclick=async()=>{
    clearTimeout(copyTimer)
    try {
      await navigator.clipboard.writeText('jian_gao@hospital.cqmu.edu.cn')
      el('copied').textContent=t('已复制','Copied')
      el('copy').innerHTML=icon('check')
    } catch {
      const range=document.createRange()
      range.selectNodeContents(el('applyLink'))
      const s=getSelection()
      s.removeAllRanges(); s.addRange(range)
      el('copied').textContent=t('已选中，请复制','Selected, copy manually')
    }
    copyTimer=setTimeout(()=>{el('copied').textContent='';el('copy').innerHTML=icon('copy')},2500)
  }
  for (const dialog of all('dialog')){
    dialog.querySelector('.close').onclick=()=>dialog.close()
    dialog.addEventListener('click',e=>{
      const r=dialog.getBoundingClientRect()
      if(e.target===dialog && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)) dialog.close()
    })
  }
  const viewer=el('viewer')
  let instance,job=0
  for (const btn of all('[data-scene]')) btn.onclick=async()=>{
    const id=++job, mode=btn.dataset.scene
    el('sceneTitle').textContent=t(...titles[mode])
    el('sceneInfo').replaceChildren()
    el('status').textContent=t('加载三维视图…','Loading 3D view…')
    el('fallback').src='assets/'+mode+'.webp'
    el('fallback').alt=el('sceneTitle').textContent
    viewer.classList.remove('ready')
    viewer.showModal()
    schedule()
    try {
      const {mount}=await import('./scenes/viewer.js')
      if(id!==job) return
      instance=await mount(mode,t,()=>id===job)
    } catch (error) {
      if(id!==job)return
      el('status').textContent=t('三维视图不可用，已显示预览图。','3D unavailable. Showing preview.')
      console.warn(error)
    }
  }
  viewer.addEventListener('close',()=>{
    job++
    instance?.dispose()
    instance=null
    el('fallback').removeAttribute('src')
    el('canvasMount').replaceChildren()
    el('sceneInfo').replaceChildren()
  })
})()
