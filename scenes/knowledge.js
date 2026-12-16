// A conceptual graph with three selectable examples from the bibliography.
// Decorative nodes illustrate the workflow, not inferred relationships.
export function buildKnowledge(T) {
  const group=new T.Group(), core=new T.Group()
  group.add(core)
  const V=(x,y,z)=>new T.Vector3(x,y,z)
  const {PI,cos,sin}=Math
  const lightBlue=0x4ac6ec, dark=0x194d9b
  const materials=[0x008699,0x4757b9,0xd97054]
  const pods=[], streams=[]
  let seed = 1537, active = null
  const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  function disk(y,r,height,hex,glow=false) {
    const obj=new T.Mesh(new T.CylinderGeometry(r,r,height,72),
      glow?new T.MeshBasicMaterial({color:hex}):new T.MeshStandardMaterial({color:hex,roughness:.25,metalness:.28}))
    obj.position.y=y
    core.add(obj)
    return obj
  }
  for(let i=-1;i<=1;i++){
    disk(i*.84-.08,1.29,.61,0x17529e)
    disk(i*.84-.32,1.305,.06,0x27b6da,true)
    disk(i*.84+.23,1.29,.075,0xb2f7ff)
    disk(i*.84+.258,1.15,.06,0x41b9d7)
    const ring=new T.Mesh(new T.TorusGeometry(1.14,.023,6,80),new T.MeshBasicMaterial({color:0xefffff}))
    ring.position.y=i*.84+.3
    ring.rotation.x=PI/2
    core.add(ring)
    for(let j=0;j<14;j++){
      const a=2*PI*j/14
      const lamp=new T.Mesh(new T.SphereGeometry(.058,10,8), new T.MeshBasicMaterial({color:j%3===0?0xffffff:0x26ccff}))
      lamp.position.set(1.29*sin(a),i*.84-.03,1.29*cos(a))
      core.add(lamp)
    }
  }
  const positions=[V(-2.93,1.09,.37),V(2.46,1.54,-1.45),V(1,-1.53,2.61)]
  const shape=new T.SphereGeometry(1,16,12)
  const halo=new T.Mesh(new T.SphereGeometry(1.58,32,20),new T.MeshPhongMaterial({color:lightBlue,transparent:true,opacity:.1,depthWrite:false}))
  core.add(halo)
  for(let i=0;i<3;i++){
    const pod=new T.Group()
    group.add(pod)
    const hue=materials[i]
    const material=new T.MeshStandardMaterial({color:hue,roughness:.22,metalness:.12})
    const edgeMat=new T.LineBasicMaterial({color:hue,transparent:true,opacity:.43})
    const nodes=new T.InstancedMesh(shape,material,50)
    const pts=[positions[i]], lines=[]
    nodes.userData.category=i
    const m=new T.Matrix4()
    for(let j=0;j<50;j++){
      if(j>0){
        const radius=.44+random()*1.36
        const a=random()*PI*2,b=random()*PI
        const p=positions[i].clone().add(V(sin(a)*sin(b),cos(b),cos(a)*sin(b)).multiplyScalar(radius))
        pts.push(p)
        lines.push(p,pts[Math.floor(random()*j)],p,pts[0])
      }
      const r=j===0?.31:random()<.21?.129:.045+random()*.036
      nodes.setMatrixAt(j,m.makeScale(r,r,r).setPosition(pts[j]))
    }
    pod.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(lines),edgeMat),nodes)
    const curve=new T.QuadraticBezierCurve3(positions[i],positions[i].clone().multiplyScalar(.5).add(V(-.1,.8,.6)),V(0,(i-1)*.84,0))
    const tube=new T.Mesh(new T.TubeGeometry(curve,36,.023,7),new T.MeshBasicMaterial({color:hue}))
    pod.add(tube)
    const pulse=new T.Mesh(shape,new T.MeshBasicMaterial({color:0x3edeff}))
    pulse.scale.setScalar(.095)
    pod.add(pulse)
    streams.push({curve,pulse})
    pods.push({pod,edgeMat,material,tube})
  }
  function highlight(index) {
    active=index
    pods.forEach(({pod,edgeMat,material,tube},i)=>{
      const show=index===null||index===i
      material.transparent=!show
      material.opacity=show?1:.32
      material.depthWrite=show
      material.needsUpdate=true
      tube.visible=show
      edgeMat.opacity=show ? .52 : .14
      streams[i].pulse.visible=show
    })
  }
  function update(t){
    core.rotation.y=t*.32
    streams.forEach(({curve,pulse},i)=>{
      curve.getPoint((t*.58+i*.31)%1,pulse.position)
      pods[i].pod.position.y=active===i?.09*sin(t*2):0
    })
  }
  update(0)
  return {group,update,highlight,colors:materials.map(c=>'#'+c.toString(16).padStart(6,'0'))}
}
