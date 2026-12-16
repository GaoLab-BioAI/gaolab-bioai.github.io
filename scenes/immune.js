// A stylised cutaway, not a measurement or a simulation of a specific cell type.
export function buildImmune(THREE) {
  const T = THREE, V = T.Vector3
  const group = new T.Group(), cell = new T.Group()
  group.add(cell)
  // Compose the opening view in specimen coordinates, with +Z towards the lens.
  cell.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(
    new V(6,4.8,8), new V(), new V(0,1,0)
  ))
  let seed = 20341
  const random = () => ((seed = Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const tau = Math.PI*2
  const direction = () => {
    const z = 2*random()-1, a = tau*random(), r = Math.sqrt(1-z*z)
    return new V(Math.cos(a)*r,Math.sin(a)*r,z)
  }
  const time = {value:0}, drive = {value:.5}
  const uniforms = { time, drive }

  const basicVertex = `
    varying vec3 P, N, R;
    void main() {
      P = position;
      N = normalMatrix*normal;
      R = normalMatrix*normalize(position);
      gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `
  // Domain-warped ridges and granules follow the surface as the specimen turns.
  const common = `
    uniform float time, drive;
    varying vec3 P, N, R;
    float waves(vec3 p) { return dot(sin(p.xyz),cos(p.yzx))*.3333; }
    float grains(vec3 p) {
      p=fract(p*.1031);
      p+=dot(p,p.yzx+31.5);
      return fract((p.x+p.y)*p.z);
    }
    float field(vec3 p) {
      vec3 q=p+.31*sin(p.yzx*2.6+.6*cos(p.zxy*2.9));
      return waves(q*2.6)+.48*waves(q*6.8)+.215*waves(q*14.5)+.09*waves(q*35.7);
    }
    float spec(vec3 n,vec3 light,float shininess){
      return pow(max(dot(n,normalize(light+vec3(0.,0.,1.))),0.),shininess);
    }
    vec3 bump(vec3 n,float height,float power) {
      float k=height*power;
      return normalize(n-vec3(dFdx(k),dFdy(k),0.));
    }
  `
  function surface(geometry, shader, options = {}, order = 0) {
    const material = new T.ShaderMaterial({
      uniforms, vertexShader:basicVertex, fragmentShader:common+shader, ...options
    })
    const mesh = new T.Mesh(geometry,material)
    mesh.renderOrder = order
    cell.add(mesh)
    return mesh
  }
  function sculpt(w,h,deform) {
    const g = new T.SphereGeometry(1,w,h), pos = g.attributes.position
    const v = new V()
    for (let i=0; i<pos.count; i++) {
      deform(v.fromBufferAttribute(pos,i))
      pos.setXYZ(i,v.x,v.y,v.z)
    }
    g.computeVertexNormals()
    return g
  }
  const {sin,cos,abs} = Math
  function radius({x,y,z}) {
    const a=3.5*x+.61*sin(5*y+.5*sin(9*z)), b=3.8*y+.72*cos(6*z), c=3.8*z+.63*sin(7*x)
    const ridge = sin(3.7*a+b)+cos(3.3*c-a)+sin(3.9*b+c)
    return 2.61+.11*sin(a)*cos(b)+.072*cos(c+b)+.104*sin(c)*cos(a)+
      .115*(.64-abs(ridge))+.037*sin(7*a+3*b)*cos(8*c)
  }
  const membrane = sculpt(208,126,v => v.multiplyScalar(radius(v)))
  const cytoplasm = sculpt(92,62,v=>v.multiplyScalar(radius(v)-.034))
  surface(cytoplasm,`
    void main(){
      if(normalize(R).z>.05) discard;
      vec3 n=normalize(-N);
      float textureField=field(P*2.);
      float edge=pow(1.-abs(normalize(R).z),1.7);
      vec3 c=mix(vec3(.012,.074,.23),vec3(.016,.42,.52),.39+.31*n.y+.28*textureField);
      c+=vec3(.035,.19,.17)*edge+vec3(.018,.104,.19)*drive;
      gl_FragColor=vec4(c,1.);
    }`,{side:T.BackSide})
  surface(membrane,`
    void main(){
      vec3 r=normalize(R);
      float face=max(r.z,0.);
      float rim=pow(1.-face,1.6);
      float grain=grains(floor(P*132.));
      float fine=field(P*2.2+.092*sin(P.yzx*9.));
      float ridge=1.-smoothstep(.01,.39,abs(fine));
      float fold=field(P*1.3)+.041*sin(time*.81+P.y*1.47);
      vec3 n=bump(normalize(N),ridge+.19*grain,.39);
      vec3 sun=normalize(vec3(-.51,.82,.62));
      float diffuse=dot(n,sun)*.5+.5;
      float shadow=clamp((length(P)-2.38)*2.12,.05,1.);
      float d=clamp(.41+.45*fold+.27*r.y-.14*r.x+.12*fine,0.,1.);
      vec3 base=mix(vec3(.039,.15,.39),vec3(.033,.562,.626),d);
      base*=.47+.49*diffuse+.37*shadow;
      base+=vec3(.12,.26,.28)*(ridge*.5+grain*.13)*shadow;
      base+=vec3(.71,.94,1.)*(.29*spec(n,sun,27.)+.38*spec(n,sun,126.));
      base+=vec3(.22,.50,.54)*pow(1.-abs(n.z),3.)*(.35+.65*diffuse);
      base+=vec3(.095,.255,.262)*rim;
      base+=vec3(.04,.22,.19)*smoothstep(.93,1.,grain)*ridge;
      float alpha=mix(.99,.07,pow(drive,.78))*(.84+.16*ridge)+rim*.79;
      alpha+=.09*spec(n,sun,17.)+.17*pow(1.-abs(n.z),4.);
      gl_FragColor=vec4(base,clamp(alpha,.04,1.));
    }`,{transparent:true,depthWrite:false},5)

  // A lobed nucleus with a chromatin-like interior and a luminous envelope.
  const coreCenter = new V(-.34,.134,-.03)
  const nucleus = sculpt(128,82,v => {
    const {x,y,z} = v
    const r = 1.51+.124*sin(4*x+z)*cos(3*y)+.06*cos(7*z+3*x)*sin(5*y)+.033*sin(14*x+2*y)*cos(12*z)
    v.multiplyScalar(r)
    v.x-=.36*Math.exp(-y*y*4.8)*Math.max(x,0)
    v.y*=1.028
    v.z*=.88
  })
  const core = surface(nucleus,`
    void main() {
      float f=field(P*2.+.16*sin(P.zxy*4.4+time*.13));
      float grain=grains(floor(P*90.));
      float strand=1.-smoothstep(.023,.185,abs(f+.16));
      float dark=field(P*6.7);
      vec3 n=bump(normalize(N),strand*.47+dark*.32+.12*grain,.59);
      vec3 sun=normalize(vec3(-.62,.76,.64));
      float edge=pow(1.-abs(normalize(R).z),1.4);
      vec3 c=mix(vec3(.032,.037,.216),vec3(.387,.254,.689),.55+f*.42+dark*.24);
      c+=vec3(.43,.24,.42)*drive*(.19+.34*strand+.36*dark);
      c*=.91+.37*dot(n,sun);
      c+=vec3(.25,.27,.58)*(.45*strand+.22*grain);
      c+=vec3(.255,.55,.82)*(edge*.81+pow(1.-abs(n.z),3.8)*.74);
      c+=vec3(.36,.5,.87)*(.27*spec(n,sun,19.)+.47*spec(n,sun,118.));
      vec3 direction=normalize(P);
      float q=min(length(direction-vec3(-.31,.25,.915)),
                  1.6*length(direction-vec3(.58,-.35,.735)));
      q+=.031*dark;
      float wall=1.-smoothstep(.009,.045,abs(q-.244));
      float node=1.-smoothstep(.176,.256,q);
      c=mix(c,vec3(.127,.073,.374)+vec3(.29,.18,.33)*(dark*.8+.35+strand*.52),node*.9);
      c+=vec3(.37,.316,.44)*wall*.46;
      float pin=smoothstep(.966,1.,grain);
      c+=vec3(.8,.6,.72)*pin*(.75+.25*cos(P.x*11.+time))*.59;
      gl_FragColor=vec4(c,1.);
    }`)
  core.position.copy(coreCenter)

  // Curved, striated organelles and stacked cisternae around the nucleus.
  const bean = sculpt(44,24,v=>{
    const bend = v.x*v.x
    v.y=.336*v.y+.34*bend-.168
    v.z*=.395
  })
  const organelle = `
    void main() {
      float band=sin(P.x*25.+sin(P.y*12.+P.z*5.)*1.1+sin(P.z*17.));
      float gap=smoothstep(.4,.89,band);
      vec3 n=bump(normalize(N),band,.48);
      vec3 sun=normalize(vec3(-.52,.66,.69));
      vec3 c=mix(vec3(.67,.174,.29),vec3(.996,.61,.332),.88-.53*gap+.12*field(P*3.));
      c*=.81+.35*dot(n,sun);
      c+=vec3(.54,.53,.29)*(.52*pow(1.-abs(n.z),2.)+.68*spec(n,sun,24.));
      gl_FragColor=vec4(c,1.);
    }`
  const beanBase = surface(bean,organelle)
  function scatter(prototype, locations) {
    locations.forEach(([x,y,z,s,a,b],i) => {
      const child = i===0 ? prototype : prototype.clone()
      child.position.set(x,y,z)
      child.scale.setScalar(s)
      child.rotation.set(.08,b,a,'ZXY')
      if (i) cell.add(child)
    })
  }
  scatter(beanBase,[
    [1.47,.92,.65,.58,-.77,.22],[-1.29,-1.42,.93,.56,-.87,-.3],
    [-.83,1.83,.65,.45,.41,.33],[.83,-1.65,.68,.47,.53,.54],
    [.07,.56,-1.82,.58,-.41,.62],[1.29,-.88,-1.04,.48,.92,.68],
    [-1.82,.61,-1.01,.63,1.12,.31]
  ])
  const disc = sculpt(36,14,v=>{
    v.y=v.y*.092-.29*v.x*v.x+.067*sin(v.x*5.)
    v.z*=.617
  })
  const cisterna = surface(disc,`
    void main(){
      vec3 n=normalize(N);
      vec3 c=mix(vec3(.07,.29,.54),vec3(.33,.95,.854),.56+.42*n.y+.105*field(P*2.));
      c+=vec3(.26,.52,.67)*pow(1.-abs(n.z),2.);
      gl_FragColor=vec4(c,1.);
    }`)
  const stacks = []
  for(let i=0; i<6; i++) {
    const s=.664-.026*(i-2)*(i-2)
    stacks.push([1.13+.137*i,-.224-.049*i,1.031+.067*sin(i),s,-1.818,.16])
    stacks.push([-.44+.148*i,-1.676-.061*i,-.652,s,.55,.72])
  }
  scatter(cisterna,stacks)

  // Batched tapered membrane folds, microvilli and Y-shaped receptors.
  const branches = [], branchColor = [], indices = []
  const cross = new V()
  function filament(path, radii, start, end) {
    const dir = path[path.length-1].clone().sub(path[0]).normalize()
    const u=direction().cross(dir).normalize(), v=cross.crossVectors(dir,u)
    const startIndex=branches.length/3, size=6
    for(let j=0; j<path.length; j++) {
      const p=path[j], r=radii[j], f=j/(path.length-1)
      for(let i=0; i<size; i++) {
        const a=tau*i/size, h=r*cos(a), k=r*sin(a)
        branches.push(p.x+u.x*h+v.x*k,p.y+u.y*h+v.y*k,p.z+u.z*h+v.z*k)
        for(let l=0; l<3; l++) branchColor.push(start[l]+f*(end[l]-start[l]))
        if(j>0) {
          const m=startIndex+(j-1)*size+i, n=startIndex+(j-1)*size+(i+1)%size
          indices.push(m,n,m+size, n,n+size,m+size)
        }
      }
    }
  }
  for(let i=0; i<926; i++) {
    const dir=direction(), r=radius(dir), root=dir.clone().multiplyScalar(r)
    const length=.077+.214*random()**2*(1+.36*cos(dir.x*11+dir.z*7))
    const thick=.028+.057*random()**2
    const tangent=direction().cross(dir).normalize().multiplyScalar(.23*random())
    const stalk = t => root.clone().addScaledVector(dir,t*length).addScaledVector(tangent,t*(1.52-.56*t))
    filament([root.clone().addScaledVector(dir,-.047),stalk(.36),stalk(.78),stalk(.95),stalk(1.03),stalk(1.08)],
      [thick*1.24,thick*.849,thick*.811,thick*.782,thick*.543,.002],
      [.027,.186,.352],[.149+.19*random(),.634+.17*random(),.604+.284*random()])
  }

  // Point sprites are shaded analytically so small vesicles remain round
  // at phone resolution. Size derives from the projected size of the scene.
  const cloudPos=[], cloudAttr=[], cloudColors=[]
  function bead(pos, size, rgb, kind) {
    cloudPos.push(pos.x,pos.y,pos.z)
    cloudColors.push(...rgb)
    cloudAttr.push(size,kind,random())
  }
  for(let i=0; i<1650; i++) {
    const d=direction()
    const pos=d.clone().multiplyScalar(1.51+.98*random())
    const size=.009+.066*random()**4
    const color=random()<.78?[.047,.636,.738]:[.266,.342,.868]
    bead(pos,size,color,0)
  }
  for(let i=0; i<97; i++) {
    const d=direction().multiplyScalar(1.83+.42*random())
    bead(d,.055+.267*random()**2,random()<.77?[.089,.674,.694]:[.407,.347,.768],1)
  }
  for(let i=0; i<510; i++) {
    const d=direction().multiplyScalar(2.8+random()**1.52*1.83)
    bead(d,.013+.087*random()**3,random()<.85?[.17,.63,.73]:[.98,.426,.273],2)
  }
  const spots=new T.BufferGeometry()
  spots.setAttribute('position',new T.Float32BufferAttribute(cloudPos,3))
  spots.setAttribute('traits',new T.Float32BufferAttribute(cloudAttr,3))
  spots.setAttribute('rgb',new T.Float32BufferAttribute(cloudColors,3))
  const viewport={value:800}
  const flecks = new T.Points(spots,new T.ShaderMaterial({
    uniforms:{...uniforms,viewport},transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 traits,rgb;
      varying vec3 colorV, attr;
      uniform float time,drive,viewport;
      void main(){
        colorV=rgb;
        attr=traits;
        vec3 p=position;
        p+=sin(p.yzx*2.34+vec3(2.,-.72,.9)*time*.54+traits.z*16.)*(traits.y>1.5?.092:.022);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=max(1.45,traits.x*viewport*.5*projectionMatrix[1][1]);
      }`,
    fragmentShader:`
      varying vec3 colorV, attr;
      uniform float time,drive;
      void main(){
        vec2 uv=(gl_PointCoord-.5)*2.;
        float rr=dot(uv,uv);
        if(rr>1.) discard;
        float gloss=pow(max(0.,1.-length(uv+vec2(.3,.38))),5.);
        vec3 color=colorV*(.65-.24*uv.y)+vec3(.4,.56,.66)*rr+gloss;
        float a=(attr.y>.5?.83:.56);
        if(attr.y>1.5) a=.28+.53*attr.z;
        if(attr.y<.5) color+=(.21+.26*drive)*(.5+.5*sin(attr.z*44.+time*1.82));
        gl_FragColor=vec4(color,a*(1.-smoothstep(.79,1.,rr)));
      }`
  }))
  const size = new T.Vector2()
  flecks.onBeforeRender = renderer => { viewport.value=renderer.getDrawingBufferSize(size).y }
  flecks.renderOrder=2
  cell.add(flecks)

  // A family of incoming ligands docks on the receptor tips. Moving luminous
  // fronts travel along curved paths towards the nucleus as activation rises.
  const sites = [
    [.85,.335,.61],[-.93,-.167,.42],[.36,-.84,.49],[-.55,-.75,.39],
    [-.35,.95,.51],[.86,-.12,-.58],[-.65,.34,-.82],[-.15,-.62,-.82]
  ].map(xyz=>new V(...xyz).normalize())
  const ligandGeometry = sculpt(32,18,v=>{
    const {x,y,z} = v
    v.multiplyScalar(.142+.029*sin(6*x+z*2)*cos(7*y)+.024*cos(5*z-2*x))
  })
  const ligand = surface(ligandGeometry,`
    void main(){
      vec3 n=normalize(N);
      vec3 sun=normalize(vec3(-.57,.83,.62));
      vec3 hot=mix(vec3(.89,.146,.084),vec3(1.,.669,.318),.51+.48*dot(n,sun));
      hot+=vec3(.71,.821,.964)*spec(n,sun,28.);
      hot+=vec3(.25,.36,.18)*pow(1.-abs(n.z),2.);
      gl_FragColor=vec4(hot,1.);
    }`)
  const trailShader = new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 track;
      void main(){
        track=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 track;
      uniform float time,drive;
      void main(){
        float x=track.x;
        float t=fract(x-time*.55-track.y);
        float pulse=exp(-pow(abs(t-.54)*5.4,2.));
        float enabled=smoothstep(.24,.48,drive);
        float leading=1.-smoothstep(drive*1.89-.06,drive*1.89+.31,x);
        float beam=enabled*leading*(.32+pulse);
        vec3 c=mix(vec3(1.,.343,.177),vec3(1.,.945,.546),pulse);
        gl_FragColor=vec4(c,min(beam,1.));
      }`
  })
  // Light is composited over the membrane only where the receptor or
  // messenger is in front of the nucleus.
  const sparks = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(sites.length*3*3),3)
  const phases = new T.BufferAttribute(new Float32Array(sites.length*3),1)
  sparks.setAttribute('position',positions)
  sparks.setAttribute('power',phases)
  const signal = new T.Points(sparks,new T.ShaderMaterial({
    uniforms:{...uniforms,viewport},depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float power;
      uniform float viewport;
      varying float weight;
      void main(){
        weight=power;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=.5*viewport*projectionMatrix[1][1]*1.02;
      }`,
    fragmentShader:`
      varying float weight;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float halo=(1.-smoothstep(0.,.92,d))*.76;
        float pin=1.-smoothstep(.055,.139,d);
        vec3 color=mix(vec3(1.,.242,.089),vec3(1.,.796,.42),pin);
        gl_FragColor=vec4(color,weight*(halo*halo+.74*pin));
      }`
  }))
  signal.frustumCulled=false
  signal.renderOrder=7
  cell.add(signal)
  const ligands=[]
  for (const [index,d] of sites.entries()) {
    const base = d.clone().multiplyScalar(radius(d))
    const axis = new V(-d.y,d.x,.05).normalize()
    const key = base.clone().addScaledVector(d,.31)
    filament([base.clone().addScaledVector(d,-.08),base,key],[.108,.087,.055],
      [.21,.38,.72],[.88,.79,.77])
    for (const side of [-1,1]) {
      const tip = key.clone().addScaledVector(axis,.147*side).addScaledVector(d,.157)
      filament([key.clone().addScaledVector(d,-.09),tip,tip.clone().addScaledVector(d,.066)],
        [.056,.061,.014],[.37,.72,.92],[1.,.68,.47])
    }
    const orb = index===0?ligand:ligand.clone()
    if(index) cell.add(orb)
    const path = new T.CatmullRomCurve3([
      base,
      base.clone().multiplyScalar(.834).addScaledVector(axis,.194),
      coreCenter.clone().addScaledVector(d,1.69).addScaledVector(axis,-.12).add(new V(0,0,.33)),
      coreCenter.clone().addScaledVector(d,.85)
    ])
    ligands.push({orb, d, base, path})
    const fiber = new T.TubeGeometry(path,45,.019,6)
    const uv = fiber.attributes.uv
    for(let k=0; k<uv.count; k++) uv.setY(k,index*.135)
    const arc = new T.Mesh(fiber,trailShader)
    arc.renderOrder=3
    cell.add(arc)
  }
  const folds = new T.BufferGeometry()
  folds.setAttribute('position',new T.Float32BufferAttribute(branches,3))
  folds.setAttribute('tint',new T.Float32BufferAttribute(branchColor,3))
  folds.setIndex(indices)
  folds.computeVertexNormals()
  surface(folds,`
    varying vec3 shade;
    void main(){
      vec3 n=normalize(N);
      float rim=pow(1.-abs(normalize(P).z),1.38);
      vec3 sun=normalize(vec3(-.55,.81,.46));
      float sunlit=.76+.41*dot(n,sun);
      vec3 c=shade*sunlit+vec3(.43,.66,.78)*spec(n,sun,15.);
      float opacity=.16+.88*rim-.12*drive+.74*smoothstep(.35,.46,shade.r);
      gl_FragColor=vec4(c,clamp(opacity,.04,1.));
    }`,{
      transparent:true,depthWrite:false,
      vertexShader:`
        attribute vec3 tint;
        varying vec3 shade, P, N;
        void main(){
          N=normalMatrix*normal;
          shade=tint;
          P=normalMatrix*position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`
    },6)
  const temp = new V()
  function update(t, value=.5) {
    time.value=t
    drive.value=value
    for (const [i,{orb,d,base,path}] of ligands.entries()) {
      const travel = .48+Math.max(0,1-value*2.17)*(.736+.13*sin(t*1.62+i))
      orb.position.copy(base).addScaledVector(d,travel)
      orb.rotation.set(.42*t,i+t*.32,i)
      const activation = T.MathUtils.smoothstep(value,.22,.52)
      positions.setXYZ(i*3,base.x,base.y,base.z)
      phases.setX(i*3,activation*(.69+.18*cos(t*4.2+i*.75)))
      for(let p=0; p<2; p++) {
        const u=(.55*t+.54+p*.5+i*.135)%1
        path.getPointAt(u,temp)
        positions.setXYZ(i*3+p+1,temp.x,temp.y,temp.z)
        phases.setX(i*3+p+1,activation*(.86+.23*value))
      }
    }
    positions.needsUpdate=true
    phases.needsUpdate=true
    core.scale.setScalar(1+.042*value+.013*value*sin(t*2.75))
  }
  update(0)
  return {group, update}
}
