// A deterministic illustration. All three layers share the same model coordinates.
export function buildTissue(T) {
  const group = new T.Group()
  const layers = Array.from({ length: 3 }, () => new T.Group())
  group.add(...layers)
  let seed = 230519
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
  const { sin, cos, PI } = Math
  const vec = (x,y,z) => new T.Vector3(x,y,z)
  const V = new T.Object3D()
  const tint = new T.Color()
  const double = T.DoubleSide
  const width=6.7, depth=4.65
  // Irregular tumor nests separated by narrow bands of collagen.
  const surface = (x,z) => .43+.084*sin(2.9*x+sin(3*z))+.09*cos(3.1*z+sin(2*x))+.04*sin(6*x+3*z)
  const clusters=[[-2.53,-1.38,.51],[-1.35,.2,.55],[.65,-1.4,.62],[1.36,1.1,.71],[2.87,-.28,.37],[-.72,1.98,.3]]
  function field(x,z) {
    let radius=8
    for(const [cx,cz,r] of clusters) radius=Math.min(radius,Math.hypot(x-cx,z-cz)/r)
    return radius + .16*sin(x*9+z*5)
  }
  function sphereBatch(shape,material,data) {
    const batch=new T.InstancedMesh(shape,material,data.length)
    data.forEach(([x,y,z,r,c],i)=>{
      V.position.set(x,y,z)
      V.rotation.set(random()*3,random()*3,random()*3)
      V.scale.set(r*(.83+random()*.4),r*(.8+random()*.42),r)
      V.updateMatrix()
      batch.setMatrixAt(i,V.matrix)
      batch.setColorAt(i,tint.set(c).multiplyScalar(.76+random()*.35))
    })
    layers[0].add(batch)
  }
  const cells=[], nuclei=[], dots=[]
  const colors=['#0a7382','#018a93','#054e65','#479caa','#236f8a']
  for(let i=0;i<37;i++) for(let j=0;j<27;j++){
    const x=(i-18)*.174+(random()-.5)*.11, z=(j-13)*.163+(random()-.5)*.103
    const h=surface(x,z)
    const hot=field(x,z)<.77+random()*.34
    const zone=sin(x*2.1+cos(z*3.2))+sin(z*3.5-x*.5)
    const color=hot?'#f96954':colors[Math.floor((zone+2)*1.18)]
    dots.push({x,z,color})
    for(let k=0;k<4;k++){
      if(k>0 && i>0 && i<36 && j>0 && j<26 && k!==3) continue
      const y=h-k*(h+.19)/3
      const a=x+(random()-.5)*.08,b=z+(random()-.5)*.08
      const r=.104+random()*.051
      const coral=hot && random()>.12
      cells.push([a,y,b,r,coral?'#ff8164':zone>1.05?'#e1f7f7':zone<-.6?'#4eb7bc':'#86d5d8'])
      nuclei.push([a,y+.032,b,r*.67,coral?'#ce422a':color])
    }
  }
  sphereBatch(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({
    roughness:.35,transparent:true,opacity:.52,depthWrite:false
  }),cells)
  sphereBatch(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.6}),nuclei)
  const vesselMat=new T.MeshStandardMaterial({color:0xe16767,roughness:.39})
  const veinMat=new T.MeshStandardMaterial({color:0xff9391,roughness:.36})
  const strands = []
  for(let i=0;i<135;i++){
    const start=random()*5.5-3.3, z=random()*4.2-2.1, len=Math.min(.35+random()*1.3,3.33-start)
    let prev
    for(let t=0;t<=14;t++){
      const x=start+len*t/14, b=z+.08*sin(x*6+z)+.06*sin(t*.32)
      const p=vec(x,surface(x,b)+.106+.028*sin(x*8+z),b)
      if(prev)strands.push(prev,p)
      prev=p
    }
  }
  layers[0].add(new T.LineSegments(new T.BufferGeometry().setFromPoints(strands),
    new T.LineBasicMaterial({color:0xf1ffff,transparent:true,opacity:.5})))
  function vessel(curve,r,mat) {
    const geometry=new T.TubeGeometry(new T.CatmullRomCurve3(curve),60,r,9,false)
    layers[0].add(new T.Mesh(geometry,mat))
  }
  const path=(t)=>[-3.24+t*6.44,1.43-2.18*t+.55*sin(6*t)+.21*cos(12*t)]
  function capillary(coords,r,mat) {
    const points=Array.from({length:50},(_,i)=>{
      const [x,z]=coords(i/49)
      return vec(x,surface(x,z)+.085,z)
    })
    vessel(points,r,mat)
  }
  capillary(path,.097,vesselMat)
  for(const [t,d,len] of [[.16,-1,3.7],[.43,1,1.22],[.59,-1,1.8],[.8,1,2.9],[.89,-1,.89]]){
    const [x,z]=path(t)
    capillary(u=>[x+u*.36+.17*sin(7*u),z+d*u*len],.045,veinMat)
  }
  // Draw the expression map and proximity graph into canvases once, in tissue coordinates.
  function slide(index) {
    const g=layers[index], w=1340, h=930
    const surfaceMap=document.createElement('canvas')
    surfaceMap.width=w
    surfaceMap.height=h
    const ctx=surfaceMap.getContext('2d')
    const project=(x,z)=>[(x/width+.5)*w,(z/depth+.5)*h]
    ctx.fillStyle='#d7f7fa'
    ctx.fillRect(0,0,w,h)
    ctx.lineWidth=1
    ctx.strokeStyle='#a9dee4'
    for(let x=0;x<w;x+=26) ctx.strokeRect(x,0,26,h)
    for(let y=0;y<h;y+=26) ctx.strokeRect(0,y,w,26)
    const vertices=index===1 ? dots : dots.filter((_,i)=>i%4===0)
    if(index===2){
      ctx.lineWidth=1.8
      ctx.strokeStyle='#07546a99'
      ctx.beginPath()
      for(const [i,a] of vertices.entries()) {
        for(let j=i+1;j<vertices.length;j++){
          const b=vertices[j]
          if(Math.hypot(a.x-b.x,a.z-b.z)>.58) continue
          ctx.moveTo(...project(a.x,a.z))
          ctx.lineTo(...project(b.x,b.z))
        }
      }
      ctx.stroke()
    }
    for(const p of vertices) {
      ctx.fillStyle=index===2?'#013f65':p.color
      ctx.beginPath()
      ctx.arc(...project(p.x,p.z),index===2?6:13+random()*4,0,2*PI)
      ctx.fill()
    }
    const texture=new T.CanvasTexture(surfaceMap)
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=4
    const plane=new T.Mesh(new T.PlaneGeometry(width,depth),new T.MeshBasicMaterial({map:texture,side:double,transparent:true,opacity:.85}))
    plane.rotation.x=-PI/2
    const glass=new T.BoxGeometry(width+.06,.064,depth+.06)
    const block=new T.Mesh(glass,new T.MeshPhongMaterial({color:0x8de2e9, transparent:true, opacity:.24,depthWrite:false}))
    block.position.y=-.04
    const edges=new T.LineSegments(new T.EdgesGeometry(glass),new T.LineBasicMaterial({color:0x28a4b0}))
    edges.position.y=-.04
    g.add(plane,block,edges)
  }
  slide(1)
  slide(2)
  function update(time,value) {
    layers[0].position.y=.24+value*1.64
    layers[1].position.y=-.22
    layers[2].position.y=-.47-value*1.65
  }
  update(0,.5)
  return {group,update,layers}
}
