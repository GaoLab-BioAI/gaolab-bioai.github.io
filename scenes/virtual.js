// A synthetic section shared by all three views. No patient images or model predictions.
const W = 1400, H = 1000
const { sin, cos, sqrt, atan2, PI, max, min } = Math
const clamp = n => min(1, max(0, n))

function canvas(w, h) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el.getContext('2d')
}

function paintSection() {
  let seed = 41735
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
  const wiggle = () => random() - .5
  const scale = 1.4
  const make = () => {
    const ctx = canvas(W * scale, H * scale)
    ctx.scale(scale, scale)
    return ctx
  }
  const he = make(), sp = make(), st = make()

  // The last parameter sets the size of each opening; zero gives a solid nest.
  const structures = [
    [55,40,176,90,.25,.38],[242,12,74,61,-.5,.18],[411,82,127,95,-.2,.48],
    [564,-24,135,61,-.9,.14],[839,57,178,112,-.35,.55],[1046,-9,100,75,1,0],
    [1210,77,163,108,.4,.32],[1410,48,88,149,0,.3],
    [-5,293,89,183,.4,.52],[210,265,137,126,.85,.55],[358,225,88,86,-.6,.36],
    [582,256,148,79,-.6,.24],[766,322,163,97,.86,.54],
    [994,261,148,99,-.87,.48],[1156,338,80,62,-.4,0],[1334,288,145,73,-.6,.25],
    [42,550,168,85,-.63,0],[235,519,119,89,.8,.4],[397,487,178,91,-1.17,.52],
    [605,476,80,93,-.68,.22],[760,601,167,103,-.31,.54],[1026,498,127,82,.65,.18],
    [1232,538,140,129,-.6,.56],[1414,473,81,70,.3,0],
    [-17,738,100,85,0,.2],[157,690,98,74,-.23,0],[302,817,135,116,-.61,.54],
    [477,740,101,56,-.46,0],[609,805,152,88,.5,.34],
    [868,839,161,97,-.63,.42],[1072,733,148,73,.92,0],
    [1326,810,176,128,.42,.53],[74,923,144,77,.63,.16],[369,1015,132,67,.7,.25],
    [682,1051,150,117,-.13,.44],[972,995,100,67,-.46,0],[1137,919,84,85,-.4,.51]
  ].map(([x,y,a,b,r,lumen]) => ({x,y,a,b,c:cos(r),s:sin(r),lumen}))

  // Displace an analytic field at three spatial scales. Sampling the shared field
  // keeps collagen, gland borders, nuclei, and expression spots in register.
  const w = W/2, h = H/2, n = w*h
  const edge = new Float32Array(n), open = new Float32Array(n)
  const region = new Float32Array(n), immune = new Float32Array(n)
  const at = (x,y) => min(h-1,max(0,y/2|0))*w + min(w-1,max(0,x/2|0))
  const pigment = canvas(w,h)
  const pixels = pigment.createImageData(w,h)
  for (let j=0; j<h; j++) for (let i=0; i<w; i++) {
    const k = j*w+i, x=i*2, y=j*2
    const a = sin(.023*x+.017*y+sin(.019*y)), b = cos(.022*y-.018*x+cos(.027*x))
    const u = x + 23*a + 10*cos(.046*y + sin(.048*x)) + 4*sin(.108*x + .082*y) + 1.6*sin(.27*y-.12*x)
    const v = y + 22*b + 10*sin(.045*x + cos(.044*y)) + 4*cos(.085*x - .114*y) + 1.9*cos(.26*x+.09*y)
    let outer = 4, inner = 4
    for (const g of structures) {
      const dx=u-g.x, dy=v-g.y
      if (Math.abs(dx)>262 || Math.abs(dy)>262) continue
      const p=(dx*g.c+dy*g.s)/g.a, q=(dy*g.c-dx*g.s)/g.b
      const dist=sqrt(p*p+q*q)
      outer=min(outer,dist)
      if (g.lumen) inner=min(inner,dist-g.lumen+.05*a-.03*b)
    }
    const ridge=sin(.083*x + .062*y + 1.7*a + 2*b)
    const fuzz = .019*wiggle()+.013*ridge
    const l=clamp(.5-(inner+fuzz)*18), e=clamp(.5+(1-outer+fuzz)*12)*(1-l)
    edge[k]=outer
    open[k]=l
    region[k]=e
    immune[k]=clamp(.41+.37*sin(.009*x-.013*y+1.4*b)+.27*cos(.021*y+.012*x)+.23*a)
    const dye = .58+.15*a+.11*b+.08*ridge+.27*wiggle()
    const clear = clamp((outer-1.1)*2)*(.4+.35*ridge)
    const red = 247-14*dye - e*(26+17*dye) + 19*clear
    const green = 208-54*dye - e*(18+15*dye) + 86*clear
    const blue = 230-27*dye - e*(1+10*dye) + 34*clear
    pixels.data.set([red+(255-red)*l,green+(251-green)*l,blue+(252-blue)*l,255],k*4)
  }
  pigment.putImageData(pixels,0,0)
  he.drawImage(pigment.canvas,0,0,W,H)
  sp.fillStyle='#05071b'
  sp.fillRect(0,0,W,H)

  function oval(ctx,x,y,a,b,t) {
    ctx.beginPath()
    ctx.ellipse(x,y,a,b,t,0,2*PI)
    ctx.fill()
  }
  function angle(x,y) {
    return atan2(edge[at(x,y+8)]-edge[at(x,y-8)],edge[at(x+8,y)]-edge[at(x-8,y)])
  }
  // Thin, wavy eosinophilic bundles follow local tissue boundaries.
  he.lineCap='round'
  for (let i=0;i<15300;i++) {
    const x=random()*W, y=random()*H, k=at(x,y)
    if (region[k]>.7 || open[k]>.3) continue
    const theta=angle(x,y)+PI*.5+wiggle()*.62
    const len=7+random()*35
    const dx=len*cos(theta),dy=len*sin(theta), bend=wiggle()*.56
    he.beginPath()
    he.moveTo(x-dx,y-dy)
    he.quadraticCurveTo(x-bend*dy,y+bend*dx,x+dx,y+dy)
    he.lineWidth=.5+random()*4
    he.strokeStyle=random()<.45?'#fff8f93d':'#d4449233'
    he.stroke()
  }
  sp.globalCompositeOperation='lighter'
  // Reusable microscopy-like fluorescent shells. Each nucleus has one position
  // across both stains. The colors here are decorative channels, not markers.
  const stains = ['#23daaf','#f07e30','#fa3687','#7cfb49','#5e72ca']
  const halos = stains.map(color=>{
    const ctx=canvas(52,52)
    const ramp=ctx.createRadialGradient(26,26,0,26,26,26)
    for(const [pos,alpha] of [[0,'09'],[.29,'56'],[.43,'d0'],[.49,'9a'],[.57,'40'],[.8,'12'],[1,'00']]){
      ramp.addColorStop(pos,color+alpha)
    }
    ctx.fillStyle=ramp
    ctx.fillRect(0,0,52,52)
    return ctx.canvas
  })
  for(let j=-1;j<=H/8+1;j++) for(let i=-1;i<=W/9+1;i++){
    const x=(i+(j&1)*.5+wiggle()*.84)*9, y=(j+wiggle()*.76)*8
    const k=at(x,y), e=region[k], m=immune[k]
    if(open[k]>.35 || random()>(.13+.51*m*m)*(1-e)+.91*e) continue
    const ep=e>.45, spindle=!ep && random()>.88*m
    const t=spindle ? angle(x,y)+PI*.5+wiggle()*.5 : angle(x,y)+wiggle()*(ep?1.72:5)
    const r=ep ? 3.8+random()*2.3 : spindle? 4+random()*4 : 3+random()*1.8
    const s=r*(spindle?.2+random()*.13:ep?.46+random()*.31:.7+random()*.24)
    he.globalAlpha=.14+random()*.31
    he.fillStyle=random()<.4?'#fffafd':'#ed83bc'
    oval(he,x,y,r*1.85,s*1.98,t)
    he.globalAlpha=.45+random()*.47
    he.fillStyle=ep?'#452374':spindle?'#852e70':'#292171'
    oval(he,x,y,r,s,t)
    he.fillStyle=random()<.48?'#1c0d4d':'#c090c9'
    oval(he,x+wiggle()*s,y+wiggle()*s,s*.42,s*.37,t)
    const channel=ep ? (sin(.012*x+.007*y)+.48*cos(.02*y)+.28*wiggle()>.12?1:0) :
      spindle ? 4 : (m+wiggle()*.68>.66?2:3)
    const size=(spindle?10:ep?11.2:12)*(1+.36*wiggle())
    sp.globalAlpha=spindle ? .2 : (.17+.7*random())*(ep ? .69+.16*sin(.047*x-.039*y)+.1*cos(.082*y) : 1)
    sp.drawImage(halos[channel],x-size,y-size,size*2,size*2)
    sp.globalAlpha=.35+random()*.54
    sp.fillStyle='#3b58ef'
    oval(sp,x,y,r*.9,s*.94,t)
    sp.globalAlpha*=ep ? .68 : .94
    sp.fillStyle=stains[channel]
    for(let j=0;j<3;j++) {
      const phi=random()*2*PI
      oval(sp,x+cos(phi)*size*.44,y+sin(phi)*size*.44,.45+random()*.95,.72,phi)
    }
  }
  he.globalAlpha=sp.globalAlpha=1
  // A hexagonal capture grid over the same section; contrast follows the
  // simulated gland walls and immune-rich patches, with local variation.
  st.fillStyle='#0e2749'
  st.fillRect(0,0,W,H)
  st.globalAlpha=.16
  st.drawImage(he.canvas,0,0,W,H)
  st.globalAlpha=1
  const palette=[[17,48,94],[25,99,146],[51,161,175],[156,212,199],[246,236,183],[251,165,79],[236,87,64],[156,27,70]]
  const step=14
  for (let j=0;j*step*.866<H+step;j++) for (let i=-1;i*step<W+step;i++) {
    const x=(i+(j&1)*.5)*step, y=j*step*.866
    let value=0
    for(let u=-2;u<=2;u++) for(let v=-2;v<=2;v++) {
      const k=at(x+6*u,y+6*v)
      value+=(.14+.29*immune[k]+.51*region[k])*(1-open[k])
    }
    const intensity=clamp(value/25+.06*sin(.027*x+.018*y)+.19*wiggle())
    const index=intensity*(palette.length-1), a=min(palette.length-2,index|0)
    const rgb=palette[a].map((v,i)=>Math.round(v+(palette[a+1][i]-v)*(index-a)))
    st.fillStyle='rgb('+rgb.join(',')+')'
    oval(st,x,y,step*.494,step*.494,0)
  }
  return {he:he.canvas,sp:sp.canvas,st:st.canvas}
}

export function buildVirtual(T) {
  const group = new T.Group()
  const width=9.1, height=6.5
  const maps = paintSection()
  function texture(source) {
    const map=new T.CanvasTexture(source)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    return map
  }
  function plane(w,h,source,z,transparent=false) {
    const material=new T.MeshBasicMaterial({map:texture(source),side:T.DoubleSide,transparent,depthWrite:!transparent})
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material)
    mesh.position.z=z
    group.add(mesh)
    return mesh
  }
  // A frosted glass mount and soft contact shadow, below the shared focal plane.
  const mount=canvas(1200,920)
  mount.shadowColor='#053c5666'
  mount.shadowBlur=32
  mount.shadowOffsetY=19
  const glass=mount.createLinearGradient(0,0,840,880)
  const glassStops=['#89b7c4','#d4f6f8','#8dc8d3','#f3ffff','#a4cfda']
  glassStops.forEach((c,i)=>glass.addColorStop(i/4,c))
  mount.fillStyle=glass
  mount.beginPath()
  mount.roundRect(36,52,1128,816,18)
  mount.fill()
  mount.shadowColor='transparent'
  mount.lineWidth=3
  mount.strokeStyle='#80adb9'
  mount.stroke()
  mount.strokeStyle='#f4ffff'
  mount.strokeRect(49,65,1102,790)
  plane(10,920/120,mount.canvas,-.03,true)
  const he=plane(width,height,maps.he,0)
  const right=plane(width,height,maps.st,0)
  const divider=canvas(48,8)
  const line=divider.createLinearGradient(0,0,48,0)
  const lineStops=['#00113500','#00113562','#ffffffff','#ffffffff','#00113562','#00113500']
  lineStops.forEach((c,i)=>line.addColorStop([0,.35,.39,.61,.65,1][i],c))
  divider.fillStyle=line
  divider.fillRect(0,0,48,8)
  const marker=plane(.17,height+.06,divider.canvas,.012,true)
  marker.renderOrder=2
  // Crop via UV coordinates. The slider never regenerates a canvas.
  function crop(mesh,left,right) {
    mesh.visible=right>left
    mesh.scale.x=right-left
    mesh.position.x=width*((left+right)*.5-.5)
    const uv=mesh.geometry.attributes.uv
    for(let i=0;i<4;i++) uv.setX(i,i%2?right:left)
    uv.needsUpdate=true
  }
  let previous=-1
  function update(time,value=.48) {
    value=clamp(value)
    if(value===previous) return
    previous=value
    crop(he,0,value)
    crop(right,value,1)
    marker.position.x=width*(value-.5)
    marker.visible=value>0 && value<1
  }
  function setMode(mode) {
    const map=right.material.map
    const image=mode==='sp'?maps.sp:maps.st
    if(map.image!==image) {
      map.image=image
      map.needsUpdate=true
    }
  }
  update(0)
  return {group, update, setMode}
}
