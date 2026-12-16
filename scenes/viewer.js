import * as T from '../assets/vendor/three.module.min.js'

const el = id => document.getElementById(id)
const load = {
  knowledge: async () => (await import('./knowledge.js')).buildKnowledge(T),
  immune: async () => (await import('./immune.js')).buildImmune(T),
  virtual: async () => (await import('./virtual.js')).buildVirtual(T)
}
const clamp=T.MathUtils.clamp
let renderer

function release(root){
  const assets = new Set()
  root.traverse(obj=>{
    if(obj.isInstancedMesh) assets.add(obj)
    if(obj.geometry) assets.add(obj.geometry)
    if(obj.material) for(const m of [obj.material].flat()){
      assets.add(m)
      for (const value of Object.values(m)) if (value?.isTexture) assets.add(value)
    }
  })
  for(const asset of assets) asset.dispose()
}

export async function mount(mode,t,current) {
  const viewer=el('viewer'), mount=el('canvasMount'), info=el('sceneInfo')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  viewer.dataset.view=mode
  const flat=mode==='virtual'
  const description = {
    virtual: [
      t('在研 · 模拟切片与图谱','In progress · Simulated tissue and maps'),
      t('能否从常规 H&E 病理切片预测 RNA 和蛋白质在组织中的分布？我们正在开发虚拟空间转录组（ST）和空间蛋白组（SP）模型。','Can a routine H&E slide predict where RNA and proteins occur in tissue? We are developing models for virtual spatial transcriptomics (ST) and spatial proteomics (SP).')
    ],
    knowledge: [
      t('在研 · 建库流程示意','In progress · Illustrative workflow'),
      t('我们在研究如何让 AI 从论文中提取研究对象、实验条件和发现，并把每条记录连回原始证据。选择一个主题，查看来自本组论文的手工示例。','We are studying how AI can extract study subjects, conditions and findings from papers while preserving links to the evidence. Choose a topic to explore a hand-curated example from our papers.')
    ],
    immune: [
      t('在研 · 细胞响应示意','In progress · Illustrative response'),
      t('免疫细胞遇到不同刺激后，哪些基因和功能会发生变化？我们正在研究如何用单细胞数据预测这些响应。','Which genes and functions change when immune cells encounter different stimuli? We are studying how to predict these responses from single-cell data.')
    ]
  }[mode]
  function element(parent,tag,text,klass){
    const child=document.createElement(tag)
    if(text!==undefined)child.textContent=text
    if(klass)child.className=klass
    parent.append(child)
    return child
  }
  function link(parent,txt,url){
    const item=element(parent,'a',txt)
    item.href=url
    item.target='_blank'
    item.rel='noopener'
    return item
  }
  element(info,'p',description[0],'note')
  element(info,'p',description[1])
  if(!renderer || renderer.getContext().isContextLost()){
    const surface=document.createElement('canvas')
    const context=surface.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
    if(!context)throw Error('WebGL 2 unavailable')
    renderer=new T.WebGLRenderer({canvas:surface,context,alpha:true,antialias:true})
  }
  const obj=await load[mode]()
  if(!current()){release(obj.group);return}
  const canvas=renderer.domElement
  mount.append(canvas)
  const scene=new T.Scene()
  const sun=new T.DirectionalLight(0xfffbf4,2.05)
  sun.position.set(4,9,6)
  const rim=new T.DirectionalLight(0xc1f5ff,1.2)
  rim.position.set(-5,3,-4)
  scene.add(new T.HemisphereLight(0xffffff,0xc4dee8,1.85),sun,rim,obj.group)
  const camera=new T.OrthographicCamera(-5,5,4,-4,.1,80)
  const initial=new T.Spherical().setFromVector3(new T.Vector3(...({
    virtual:[0,0,10],knowledge:[2,4.8,10],immune:[6,4.8,8]
  })[mode]))
  const orbit=initial.clone()
  const controller=new AbortController()
  const listen=(node,type,handler)=>node.addEventListener(type,handler,{signal:controller.signal})
  const tool=name=>viewer.querySelector('[data-tool="'+name+'"]')
  const play=tool('play')
  function name(button,text){
    button.title=text
    button.setAttribute('aria-label',text)
  }
  let value=flat ? .48 : .5, target=value, frame, start=performance.now(), elapsed=0, last=start
  let running=!reduced, animation=0, smoothStart=reduced?0:1
  let rotation=false
  let slider, updateSelection, setMap, map='st'
  function render(){
    camera.position.setFromSpherical(orbit)
    camera.lookAt(0,0,0)
    camera.updateMatrixWorld()
    obj.update?.(elapsed,value)
    renderer.render(scene,camera)
  }
  function resize(){
    const w=mount.clientWidth,h=mount.clientHeight
    if(!w||!h)return
    const pad=h<415?47:67
    const factor=Math.max(10/w,8/(h-pad))
    camera.left=-w*factor/2
    camera.right=w*factor/2
    camera.top=(h-pad)*factor/2
    camera.bottom=camera.top-h*factor
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio,2))
    renderer.setSize(w,h,false)
    render()
  }
  const ro=new ResizeObserver(resize)
  const syncPlay=()=>{
    play.setAttribute('aria-pressed',String(running))
    play.querySelector('use').setAttribute('href',running?'#i-pause':'#i-play')
    name(play,running?t('暂停动画','Pause animation'):t('播放动画','Play animation'))
  }
  function run(next){
    running=next
    rotation=running && !flat
    syncPlay()
    wake()
  }
  function zoom(factor){
    camera.zoom=clamp(camera.zoom*factor,.58,3.5)
    camera.updateProjectionMatrix()
    wake()
  }
  function reset(){
    orbit.copy(initial)
    camera.zoom=1
    camera.updateProjectionMatrix()
    value=target=flat ? .48 : .5
    elapsed=0
    if(slider) slider.value=100*value
    updateSelection?.(mode==='knowledge'?0:null)
    setMap?.('st')
    run(false)
    render()
  }
  function tick(now) {
    frame=0
    if(!current()||document.hidden)return
    const dt=clamp((now-last)/1000,0,.065)
    last=now
    if(running){
      elapsed+=dt
      if(rotation)orbit.theta+=dt*.135
      if(flat){
        animation+=dt
        value=target=.5+.47*Math.sin(animation*1.5)
        slider.value=value*100
      }
    }
    if(smoothStart){
      const k=Math.min(1,Math.max(0,(now-start)/950))
      if(mode==='immune') value=target*k
      if(mode==='virtual') value=.95+(target-.95)*(1-(1-k)**3)
      if(k===1)smoothStart=0
    }else if(Math.abs(target-value)>.0002) value+=(target-value)*(reduced?1:Math.min(1,dt*9))
    else value=target
    render()
    if(running || smoothStart || target!==value)wake()
  }
  function wake(){
    if(!frame && current())frame=requestAnimationFrame(tick)
  }
  function handleInput(next) {
    smoothStart=0
    if(flat && running) run(false)
    value=target=clamp(next,0,1)
    if(slider)slider.value=100*value
    wake()
  }
  function range(title,left,right){
    const label=element(info,'label',undefined,'control-group')
    const ends=element(label,'span',undefined,'marks')
    element(ends,'span',left)
    const output=element(ends,'span',right)
    slider=element(label,'input')
    slider.type='range'
    slider.min=0
    slider.max=100
    slider.step=1
    slider.value=value*100
    slider.setAttribute('aria-label',title)
    slider.oninput=()=>handleInput(slider.value/100)
    return output
  }
  function choices(choices,onSelect,vertical=false) {
    const wrap=element(info,'div',undefined,vertical?'choices category':'choices')
    const buttons=choices.map(({txt,key,color})=>{
      const btn=element(wrap,'button')
      if(color)element(btn,'span',undefined,'swatch').style.backgroundColor=color
      btn.append(txt)
      btn.onclick=()=>onSelect(key)
      return {btn,key}
    })
    return sel=>buttons.forEach(({btn,key})=>btn.setAttribute('aria-pressed',String(key===sel)))
  }
  if(flat){
    const buttons=choices([{txt:t('空间转录组 ST','Transcriptome · ST'),key:'st'},{txt:t('空间蛋白组 SP','Proteome · SP'),key:'sp'}],k=>setMap(k))
    const right=range(t('图谱分界','Split position'),'H&E','ST')
    setMap=k=>{
      buttons(k)
      map=k
      right.textContent=t('虚拟 ','Virtual ')+map.toUpperCase()
      obj.setMode(k)
      wake()
    }
    setMap('st')
    element(info,'p',t('拖动图中白线进行对照。两侧均为程序绘制的示意图。','Drag the white line to compare the two simulated views.'),'hint')
  }
  if(mode==='knowledge'){
    const entries=[
      [t('肺腺癌','Lung adenocarcinoma'),t('肥大细胞增多与 CCR2⁺ 细胞毒性 T 细胞富集及较好预后相关。','Greater mast cell abundance was associated with more CCR2⁺ cytotoxic T cells and better prognosis.'),'Cancer Research · 2023','10.1158/0008-5472.CAN-22-3140'],
      [t('小细胞肺癌','Small cell lung cancer'),t('空间多组学分析识别出与临床结局相关的 MT² 免疫生态位。','Spatial profiling identified the MT² immune niche associated with clinical outcomes.'),'Cancer Cell · 2025','10.1016/j.ccell.2025.01.012'],
      [t('食管鳞癌','Esophageal squamous cell carcinoma'),t('研究者结合基因组和转录组，在 203 例患者中识别出三种预后亚型。','Genomic and transcriptomic analyses identified three prognostic subtypes in a cohort of 203 patients.'),'STTT · 2025','10.1038/s41392-025-02306-8']
    ]
    const buttons=choices(entries.map(([txt],i)=>({txt,key:i,color:obj.colors[i]})),i=>updateSelection(i),true)
    const evidence=element(info,'div',undefined,'evidence')
    evidence.setAttribute('aria-live','polite')
    updateSelection=i=>{
      buttons(i)
      obj.highlight(i)
      evidence.replaceChildren()
      element(evidence,'span',entries[i][1])
      link(evidence,entries[i][2]+' ↗','https://doi.org/'+entries[i][3])
      wake()
    }
    updateSelection(0)
  }
  if(mode==='immune'){
    range(t('模拟刺激','Simulated stimulus'),t('静息','Resting'),t('增强刺激','Stronger stimulus'))
    element(info,'p',t('拖动滑块，观察膜表面的信号如何向细胞核传递。亮度仅用于示意。','Move the slider to trace a signal from the membrane to the nucleus. Brightness is illustrative.'),'hint')
  }
  if(!flat)element(info,'p',t('拖动旋转 · 双指或滚轮缩放','Drag to rotate · Pinch or scroll to zoom'),'hint')
  const join=element(info,'a',t('查看岗位  →','View openings  →'),'join-link')
  join.href='#positions'
  join.onclick=()=>viewer.close()
  name(tool('zoomIn'),t('放大','Zoom in'))
  name(tool('zoomOut'),t('缩小','Zoom out'))
  name(tool('reset'),t('重置视图','Reset view'))
  listen(tool('zoomIn'),'click',()=>zoom(1.22))
  listen(tool('zoomOut'),'click',()=>zoom(1/1.22))
  listen(tool('reset'),'click',reset)
  listen(play,'click',()=>{
    smoothStart=0
    if(flat)animation=Math.asin(clamp((value-.5)/.47,-1,1))/1.5
    run(!running)
  })
  mount.setAttribute('aria-label',flat?t('左右方向键移动分界线','Arrow keys move the divider'):t('方向键旋转模型，加减键缩放','Rotate with arrow keys, zoom with plus or minus'))
  mount.style.cursor=flat?'ew-resize':'grab'
  const pointers=new Map()
  const ray=new T.Raycaster()
  function rayAt(e){
    const r=mount.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height),camera)
  }
  function split(e) {
    rayAt(e)
    handleInput(ray.ray.origin.x/9.1+.5)
  }
  function distance(){
    const [a,b]=[...pointers.values()]
    return Math.hypot(a.x-b.x,a.y-b.y)
  }
  function drag(dx,dy){
    rotation=false
    orbit.theta-=dx*.009
    orbit.phi=clamp(orbit.phi-dy*.009,.04,Math.PI-.04)
    wake()
  }
  let moved=false
  listen(mount,'pointerdown',e=>{
    if(e.button!==0)return
    mount.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(pointers.size===1){
      moved=false
      if(flat)split(e)
    } else moved=true
  })
  listen(mount,'pointermove',e=>{
    const p=pointers.get(e.pointerId)
    if(!p)return
    const before=pointers.size===2?distance():0
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    if(!moved && Math.hypot(dx,dy)<3)return
    moved=true
    p.x=e.clientX
    p.y=e.clientY
    if(before)zoom(distance()/before)
    else if(flat)split(e)
    else drag(dx,dy)
  })
  listen(mount,'pointerup',e=>{
    if(!moved && pointers.has(e.pointerId) && mode==='knowledge'){
      rayAt(e)
      const hit=ray.intersectObject(obj.group,true).find(h=>h.object.userData.category!==undefined)
      if(hit){
        const key=hit.object.userData.category
        updateSelection(key)
      }
    }
    pointers.delete(e.pointerId)
  })
  listen(mount,'lostpointercapture',e=>pointers.delete(e.pointerId))
  listen(mount,'wheel',e=>{e.preventDefault();zoom(Math.exp(-.0015*e.deltaY))})
  listen(mount,'keydown',e=>{
    const keys={ArrowUp:[0,15],ArrowDown:[0,-15],ArrowLeft:[-15,0],ArrowRight:[15,0]}
    if(keys[e.key]){
      const [dx,dy]=keys[e.key]
      if(flat)handleInput(value+(dx+dy)/300)
      else drag(dx,dy)
    }else if(e.key==='+'||e.key==='=') zoom(1.2)
    else if(e.key==='-') zoom(1/1.2)
    else if(e.key==='Home') reset()
    else return
    e.preventDefault()
  })
  listen(document,'visibilitychange',()=>{if(!document.hidden)wake()})
  listen(canvas,'webglcontextlost',()=>{
    viewer.classList.remove('ready')
    el('status').textContent=t('三维视图已中断，显示预览图。','3D interrupted. Showing preview.')
    run(false)
  })
  info.closest('.scene-panel').scrollTop=0
  viewer.querySelector('.scene-layout').scrollTop=0
  syncPlay()
  resize()
  ro.observe(mount)
  start=last=performance.now()
  viewer.classList.add('ready')
  wake()
  return {dispose(){
    controller.abort()
    ro.disconnect()
    cancelAnimationFrame(frame)
    release(obj.group)
    renderer.renderLists.dispose()
  }}
}
