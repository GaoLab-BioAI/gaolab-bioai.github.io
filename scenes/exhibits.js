// Use the same models as the detailed views. The card timelines run independently.
import * as T from '../assets/vendor/three.module.min.js'
import {buildVirtual} from './virtual.js'
import {buildKnowledge} from './knowledge.js'
import {buildImmune} from './immune.js'

const models={
  virtual:{build:buildVirtual,eye:[0,0,10],height:8.1},
  knowledge:{build:buildKnowledge,eye:[2,4.3,10],height:8.85},
  immune:{build:buildImmune,eye:[6,4.8,8],height:8}
}
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const active=new Set(), views=new Map()
const {sin,cos,PI}=Math

function setup(node){
  const mode=node.dataset.model
  const {build,eye,height}=models[mode]
  const canvas=document.createElement('canvas')
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
  if(!context) return
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
  const model=build(T)
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-5,5,4,-4,.1,60)
  camera.position.set(...eye)
  camera.lookAt(0,0,0)
  const sun=new T.DirectionalLight(0xfffbf4,2.05)
  sun.position.set(4,9,6)
  const rim=new T.DirectionalLight(0xc1f5ff,1.2)
  rim.position.set(-5,3,-4)
  scene.add(new T.HemisphereLight(0xffffff,0xc4dee8,1.85),sun,rim,model.group)
  function resize(){
    const w=node.clientWidth,h=node.clientHeight
    if(!w||!h)return
    const units=Math.max(height/h,10.1/w)
    camera.left=-(camera.right=w*units/2)
    camera.bottom=-(camera.top=h*units/2)
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(2,Math.max(1.5,devicePixelRatio)))
    renderer.setSize(w,h,false)
  }
  resize()
  const sizes=new ResizeObserver(resize)
  sizes.observe(node)
  let x=0,dx=0,y=0,dy=0,elapsed=0,highlight=null
  node.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return
    const rect=node.getBoundingClientRect()
    dx=(e.clientX-rect.left)/rect.width-.5
    dy=(e.clientY-rect.top)/rect.height-.5
  })
  node.addEventListener('pointerleave',()=>{dx=dy=0})
  node.append(canvas)
  canvas.addEventListener('webglcontextlost',()=>{
    sizes.disconnect()
    canvas.remove()
    node.classList.remove('running')
    useVideo(node)
    schedule()
  })
  return dt=>{
    if(context.isContextLost())return
    const t=elapsed+=dt
    x+=(dx-x)*.14
    y+=(dy-y)*.14
    if(mode==='virtual'){
      // Change maps while the entire histology section is visible.
      const phase=(t+1.1)/4.4
      model.setMode(Math.floor(phase)%2?'sp':'st')
      model.update(t,T.MathUtils.clamp(.5+.55*cos(phase*PI*2),0,1))
      model.group.rotation.set(-.1+y*.32,.12*sin(2*PI*t/8.8)+x*.45,-.032)
    }else if(mode==='knowledge'){
      const index=[null,null,0,1,2,null][Math.floor(t/1.1)%6]
      if(index!==highlight){highlight=index;model.highlight(index)}
      model.group.rotation.set(y*.36,.56*sin(2*PI*t/6.6)+x*.66,0)
      model.update(t)
    }else{
      model.group.rotation.set(.13*sin(4*PI*t/9.4)+y*.44,.54*sin(2*PI*t/9.4)+x*.76,0)
      model.update(t,.5+.5*sin(4*PI*t/9.4))
    }
    renderer.render(scene,camera)
    if(!node.classList.contains('running'))node.classList.add('running')
  }
}

// Only fetch pre-rendered loops when WebGL is unavailable.
const clips=new Map()
function useVideo(node){
  if(clips.has(node))return
  views.set(node,null)
  const video=document.createElement('video')
  video.muted=video.loop=video.playsInline=video.disablePictureInPicture=true
  video.src='assets/'+node.dataset.model+'.mp4'
  video.addEventListener('playing',()=>node.classList.add('running'),{once:true})
  node.append(video)
  clips.set(node,video)
}
let frame,last=0
function draw(now){
  frame=requestAnimationFrame(draw)
  if(now-last<39)return
  const dt=Math.min(.1,(now-last)/1000)
  last=now
  for(const node of active){
    if(!views.has(node)){
      try{views.set(node,setup(node))}
      catch(error){console.warn(error);views.set(node,null)}
      // Stagger shader compilation on small devices.
      if(views.get(node))views.get(node)(0)
      else{useVideo(node);schedule()}
      break
    }
    views.get(node)?.(dt)
  }
}
function schedule(){
  const paused=reduce.matches||document.hidden||document.querySelector('dialog[open]')||!active.size
  for(const [node,clip] of clips){
    if(paused||!active.has(node))clip.pause()
    else if(clip.paused)clip.play().catch(()=>{})
  }
  if(paused||[...active].every(node=>clips.has(node))){
    cancelAnimationFrame(frame)
    frame=0
  }else if(!frame){
    last=performance.now()
    frame=requestAnimationFrame(draw)
  }
}
const observer=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(isIntersecting)active.add(target)
    else active.delete(target)
  }
  schedule()
},{rootMargin:'-'+document.querySelector('.site-header').offsetHeight+'px 0px 0px'})
document.querySelectorAll('.simulation').forEach(node=>observer.observe(node))
document.addEventListener('visibilitychange',schedule)
document.addEventListener('pointerdown',schedule,{once:true})
reduce.addEventListener('change',schedule)
const dialogs=new MutationObserver(schedule)
document.querySelectorAll('dialog').forEach(node=>dialogs.observe(node,{attributeFilter:['open']}))
