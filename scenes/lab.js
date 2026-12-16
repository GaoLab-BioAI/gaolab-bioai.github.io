// The diorama is assembled in model space. Each moving assembly has
// its own origin at the actual joint. No texture requests or global listeners.
export function buildLab(THREE) {
  const T = THREE, pi = Math.PI, half = pi / 2
  const group = new T.Group()
  const pivot = (parent, x, y, z) => {
    const node = new T.Group()
    node.position.set(x, y, z)
    parent.add(node)
    return node
  }
  const floor = pivot(group, 0, -1.31, 0)
  let frame = floor

  const satin = new T.MeshStandardMaterial({roughness: .42, metalness: .06})
  const metal = new T.MeshStandardMaterial({roughness: .35, metalness: .4})
  const led = new T.MeshBasicMaterial()
  const glass = new T.MeshStandardMaterial({
    transparent: true, opacity: .22, depthWrite: false, roughness: .13
  })
  const tone = (hex, material = satin) => ({color: new T.Color(hex), material})
  const white = tone(0xf7faf8), ivory = tone(0xfffef6), ice = tone(0xd7e7ed)
  const steel = tone(0x9ebdc9, metal), chrome = tone(0xe2f3f7, metal)
  const navy = tone(0x152e47), blue = tone(0x274e67), graphite = tone(0x0a2033)
  const teal = tone(0x008c9e), aqua = tone(0x51d6da), coral = tone(0xff725d)
  const clear = tone(0x4bc4d4, glass), edge = tone(0x8ad6e1)
  const cyan = tone(0x2ce9f2, led), light = tone(0xd6ffff, led), signal = tone(0xff896d, led)

  // Batch repeated parts by geometry, finish and rigid body, including
  // individual LED colours. Only the parent pivots move after assembly.
  const batches = new Map(), cache = new Map()
  const pose = new T.Object3D()
  function part(geometry, paint, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const material = paint.material
    const key = frame.id + '/' + geometry.id + '/' + material.id
    if (!batches.has(key)) batches.set(key, {frame, geometry, material, parts: []})
    pose.position.set(x, y, z)
    pose.rotation.set(rx, ry, rz)
    pose.scale.set(sx, sy, sz)
    pose.updateMatrix()
    batches.get(key).parts.push([pose.matrix.clone(), paint.color])
  }
  const cube = new T.BoxGeometry()
  function box(paint, x, y, z, w, h, d, r = 0, rx = 0, ry = 0, rz = 0) {
    if (!r) return part(cube, paint, x, y, z, rx, ry, rz, w, h, d)
    const key = [w,h,d,r].join('/')
    if (!cache.has(key)) {
      // Stretch the flat middle faces while preserving a circular fillet.
      const geom = new T.BoxGeometry(2, 2, 2, 5, 5, 5)
      const { position, normal } = geom.attributes
      const n = new T.Vector3(), c = new T.Vector3()
      for (let i = 0; i < position.count; i++) {
        n.fromBufferAttribute(position, i)
        c.set(Math.sign(n.x), Math.sign(n.y), Math.sign(n.z))
        n.addScaledVector(c, -.2).normalize()
        normal.setXYZ(i, n.x, n.y, n.z)
        position.setXYZ(i, c.x*(w/2-r)+r*n.x, c.y*(h/2-r)+r*n.y, c.z*(d/2-r)+r*n.z)
      }
      cache.set(key, geom)
    }
    part(cache.get(key), paint, x, y, z, rx, ry, rz)
  }
  const drum = new T.CylinderGeometry(1, 1, 1, 32)
  function cyl(paint, x, y, z, r, length, rx = 0, rz = 0) {
    part(drum, paint, x, y, z, rx, 0, rz, r, length, r)
  }
  function wire(paint, points, radius) {
    const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
    part(new T.TubeGeometry(path, 8 * points.length, radius, 8, false), paint, 0, 0, 0)
    return path
  }
  // Soft contact shadows stay attached to each work surface in every view.
  const ao = new T.PlaneGeometry(2, 2, 20, 20)
  const rgba = []
  for (let i = 0; i < ao.attributes.position.count; i++) {
    const x = ao.attributes.position.getX(i), y = ao.attributes.position.getY(i)
    rgba.push(1, 1, 1, Math.pow(Math.max(0, 1-x*x)*Math.max(0, 1-y*y), 1.8))
  }
  ao.setAttribute('color', new T.Float32BufferAttribute(rgba, 4))
  const shadow = tone(0x124462, new T.MeshBasicMaterial({
    transparent: true, opacity: .38, vertexColors: true, depthWrite: false
  }))
  function shade(x, y, z, w, d) {
    part(ao, shadow, x, y, z, -half, 0, 0, w*.5, d*.5, 1)
  }

  // Ambient occlusion is baked once onto the floor. For a narrow
  // contact, evaluate the distance to each machine footprint in plan.
  function ambientPlane(y, width, depth, opacityAt) {
    const geom = new T.PlaneGeometry(width, depth, 72, 64)
    const xy = geom.attributes.position
    const colors = []
    for (let i=0; i<xy.count; i++) {
      const x = xy.getX(i), z = -xy.getY(i)
      colors.push(1, 1, 1, Math.min(1, opacityAt(x,z)))
    }
    geom.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
    part(geom, shadow, 0, y, 0, -half)
  }
  const rectDist = (x,z,w,d) => Math.hypot(Math.max(0,Math.abs(x)-w/2),Math.max(0,Math.abs(z)-d/2))
  const falloff = (d,r) => Math.exp(-Math.max(d,0)/r)
  ambientPlane(.006,6.53,5.56,(x,z) => {
    const base = Math.hypot(x+1.798,z-1.324)-.91
    const bench = rectDist(x-.74,z-.62,2.21,2.44)
    const rack = rectDist(x-1.18,z+1.942,3.87,1.5)
    const wall = rectDist(x+3.17,z+1.18,.25,3.08)
    const cables = rectDist(x-.62,z-2.36,3.73,.23)
    const edgeFade = Math.min(1, (3.265-Math.abs(x))*6, (2.78-Math.abs(z))*6)
    return edgeFade * (falloff(Math.min(base,bench,rack,wall),.28) +
      .47*falloff(cables,.111) + .44*falloff(rectDist(x+.61,z+.69,3.6,1.7),.71))
  })
  ambientPlane(-.548,8.1,7.2,(x,z) =>
    .6 * Math.exp(-Math.pow(rectDist(x,z,5.79,4.93)/.667,2)))

  // Floating plinth and laminated clean-room floor.
  box(steel, 0, -.43, 0, 6.48, .20, 5.53, .09)
  box(navy, 0, -.31, 0, 6.62, .17, 5.66, .07)
  box(cyan, 0, -.245, 0, 6.63, .035, 5.67)
  box(tone(0xe4ecee), 0, -.12, 0, 6.8, .24, 5.83, .115)
  for (let i = -2; i <= 2; i++) {
    box(chrome, i*1.25, .001, 0, .012, .002, 5.56)
    box(chrome, 0, .001, i*1.1, 6.53, .002, .012)
  }

  // Back wall, glass enclosure and an illuminated rail.
  box(ice, -3.17,.12,-1.18, .25,.24,3.08,.04)
  box(ice, -1.9,.12,-2.64, 2.69,.24,.24,.04)
  for (const z of [-2.64, -1.14, .34]) {
    box(chrome, -3.18,1.43,z, .083,2.84,.085)
    box(white, -3.18,2.6,z,.125,.14,.115)
  }
  for (const z of [-1.89,-.4]) box(clear, -3.18,1.45,z,.035,2.55,1.39)
  box(steel,-3.18,2.85,-1.15,.13,.1,3.1)
  box(light,-3.112,2.82,-1.15,.012,.04,3.02)
  box(clear,-1.86,1.49,-2.65,2.56,2.51,.035)
  box(white,-1.87,2.85,-2.65,2.72,.11,.13)
  box(edge,-1.87,2.78,-2.65,2.61,.027,.09)
  for (let i=0; i<4; i++) box(edge,-3.155,1.0+i*.085,-1.18,.01,.025,2.98)

  // The compute bay. Blades, rails, ventilation, optical links.
  box(blue,1.18,.115,-1.943,3.87,.21,1.5,.055)
  box(steel,1.18,.235,-1.943,3.93,.095,1.52,.032)
  for (let i=0; i<3; i++) {
    const x = -.068 + i*1.25
    box(navy,x,1.73,-1.97,1.215,2.94,1.387,.046)
    box(graphite,x,1.67,-1.265,.998,2.56,.065)
    for (const side of [-1,1]) {
      box(steel,x+side*.567,1.74,-1.254,.047,2.86,.078)
      box(teal,x+side*.489,1.71,-1.219,.028,2.55,.03)
    }
    box(ice,x,3.19,-1.972,1.204,.105,1.38,.037)
    for (let k=0; k<10; k++) {
      box(blue,x,3.244,-2.435+k*.1,.82,.008,.041)
    }
    for (let j=0; j<12; j++) {
      const y = .523+j*.204
      box(j%3===0 ? blue : navy, x,y,-1.208,.883,.172,.091)
      box(graphite,x+.006,y,-1.157,.486,.111,.014)
      for (let k=0; k<3; k++) {
        box((i+j+k)%7===0 ? signal : cyan,x-.38+k*.053,y,-1.158,.027,.062,.018)
      }
      box(j%4===0 ? cyan : steel, x+.343,y,-1.158,.103,.023,.018)
    }
    box(cyan,x,3.053,-1.263,.72,.025,.035)
    box(light,x-.242,3.053,-1.238,.236,.018,.016)
    for (let j=0; j<8; j++) box(blue,x-.425+j*.123,1.71,-2.673,.056,2.54,.028)
  }
  box(white,3.047,1.738,-1.97,.143,2.94,1.386,.055)
  box(blue,3.115,1.741,-1.974,.045,2.53,.994)
  for (let i=0; i<13; i++) box(navy,3.14,1.741,-2.396+i*.07,.021,2.425,.035)
  box(cyan,3.157,1.73,-1.539,.025,2.49,.021)

  // Sample bench and indexed microplates under the end effector.
  box(blue,.74,.153,.62,2.19,.304,2.44,.08)
  box(white,.74,.53,.62,2.35,.64,2.56,.075)
  box(navy,.74,.843,.62,2.42,.08,2.61,.035)
  box(ice,.74,.921,.62,2.52,.11,2.72,.04)
  box(ice,.74,.982,.62,2.38,.03,2.57)
  box(steel,.745,.542,1.905,2.13,.024,.021)
  for (const y of [.415,.721]) box(steel,.74,y,1.915,.71,.046,.046)
  for (let i=0; i<10; i++) box(blue,1.917,.43,.127+i*.064,.015,.21,.026)
  box(teal,1.923,.704,.415,.016,.045,.68)
  const sampleZ = i => 1.693 - 2.12*i
  for (let i=0; i<5; i++) {
    const z = sampleZ(i/4)
    shade(.342,1.0,z,1.65,.87)
    box(blue,.352,1.039,z,1.25,.076,.425,.03)
    box(white,.352,1.088,z,1.145,.033,.36)
    for (let j=0; j<7; j++) {
      for (let k=-1; k<=1; k++) {
        cyl((j+3*i+k)%5===0 ? coral : i%2===0 ? aqua : teal,
          .352+(j-3)*.133,1.111,z+k*.107,.042,.018)
      }
    }
  }
  // Rack and translucent vials with coloured caps.
  shade(1.48,1.0,1.37,1.2,1.56)
  shade(1.47,1.0,-.42,1.12,1.01)
  box(navy,1.47,1.04,1.333,.68,.081,1.03,.03)
  box(edge,1.47,1.224,1.333,.68,.038,1.03)
  for (const x of [1.278,1.473,1.668]) {
    for (let j=0; j<4; j++) {
      const z = 1.005+j*.218
      cyl(clear,x,1.289,z,.073,.411)
      cyl(j%2 ? edge : teal,x,1.273,z,.062,.317)
      cyl(j===0 || x>1.6 && j===2 ? coral : white,x,1.523,z,.082,.086)
    }
  }
  // Instrument console, tilted towards the operator.
  cyl(steel,1.472,1.29,-.42,.051,.565)
  cyl(blue,1.472,1.02,-.42,.221,.036)
  const screen = pivot(floor,1.472,1.648,-.42)
  screen.rotation.set(-.217,.22,0)
  frame = screen
  box(white,0,0,0,1.027,.738,.113,.05)
  box(navy,0,0,.052,.947,.652,.032)
  box(cyan,-.241,.216,.072,.308,.021,.012)
  for (let i=0; i<14; i++) {
    const h=.1+.244*Math.pow(Math.sin(i*.83),2)
    box(i===5 || i===12 ? signal : aqua,-.382+i*.058,h/2-.229,.072,.031,h,.008)
  }

  // Rotating pedestal, bearing rings and safety markings.
  frame = floor
  const baseX = -1.798, baseZ = 1.324
  for (let i=0; i<32; i++) {
    const t = i*pi/16
    box(i%8 ? steel : teal,baseX+1.063*Math.cos(t),.01,baseZ-1.063*Math.sin(t),
        i%8 ? .048 : .126, .006,.028,0,0,t)
  }
  cyl(navy,baseX,.09,baseZ,.933,.158)
  cyl(white,baseX,.211,baseZ,.885,.126)
  for (let i=0; i<10; i++) {
    const a = pi*i/5
    cyl(steel,baseX+.784*Math.cos(a),.291,baseZ+.784*Math.sin(a),.049,.048)
  }
  cyl(steel,baseX,.31,baseZ,.701,.12)
  cyl(navy,baseX,.394,baseZ,.65,.09)
  cyl(cyan,baseX,.462,baseZ,.644,.045)
  const turret = pivot(floor, baseX, .48, baseZ)
  frame = turret
  cyl(ivory,0,.111,0,.642,.224)
  cyl(ice,0,.242,0,.594,.114)
  box(white,0,.412,0,.892,.441,.871,.11)
  box(teal,.013,.111,.633,.239,.071,.021)
  function joint(radius, depth) {
    cyl(blue,0,0,0,radius,depth,half)
    for (const sign of [-1,1]) {
      const cap = (color, r, z, thickness) => cyl(color,0,0,sign*(depth/2+z),r*radius,thickness,half)
      cap(ivory,1.056,.007,.148)
      cap(steel,.805,.087,.032)
      cap(navy,.724,.112,.039)
      cap(cyan,.61,.136,.018)
      cap(blue,.504,.151,.026)
      cap(chrome,.255,.174,.024)
      for (let i=0; i<6; i++) {
        const a = i*pi/3
        cyl(steel,.919*radius*Math.cos(a),.919*radius*Math.sin(a),sign*(depth/2+.082),.024,.013,half)
      }
    }
  }
  const upper = pivot(turret,0,.598,0)
  const L1=2.18, L2=2.43
  frame = upper
  joint(.492,.894)
  box(ivory,1.082,0,0,2.055,.811,.742,.191)
  for (const side of [-1,1]) {
    box(ice,1.114,0,side*.364,1.248,.453,.036,.017)
    box(steel,1.114,.098,side*.385,.928,.032,.01)
    box(teal,1.294,.101,side*.393,.581,.044,.01)
    for (let i=0; i<4; i++) box(blue,.804+i*.117,-.093,side*.39,.045,.162,.012,0,0,0,-.31)
  }
  cyl(steel,1.117,-.449,0,.105,1.332,0,half)
  cyl(chrome,1.734,-.449,0,.066,.486,0,half)
  for (const z of [-.213, .213]) {
    wire(navy,[[.082,.338,z],[.269,.611,z],[.842,.682,z],[1.836,.595,z],[2.158,.373,z]],.063)
  }
  const fore = pivot(upper,L1,0,0)
  frame = fore
  joint(.465,.843)
  box(white,1.093,0,0,1.951,.646,.642,.133)
  box(blue,1.612,0,0,.216,.651,.649,.086)
  box(aqua,1.592,0,0,.064,.653,.654,.028)
  box(ice,2.068,0,0,.568,.516,.531,.087)
  for (const sign of [-1,1]) {
    box(teal,1.0,.008,sign*.326,.729,.084,.014)
    box(coral,1.288,.009,sign*.336,.143,.085,.009)
    wire(navy,[[.02,.21,.168*sign],[.193,.633,.168*sign],[.587,.658,.168*sign],
        [1.335,.427,.168*sign],[2.037,.416,.168*sign],[2.368,.224,.168*sign]],.063)
  }
  const wrist = pivot(fore,L2,0,0)
  frame = wrist
  joint(.305,.506)
  box(white,.241,0,0,.444,.366,.463,.059)
  cyl(navy,.463,-.035,0,.236,.358)
  cyl(edge,.463,-.206,0,.23,.073)
  cyl(ivory,.463,-.417,0,.212,.36)
  cyl(blue,.463,-.613,0,.176,.059)
  cyl(coral,.463,-.661,0,.16,.042)
  cyl(chrome,.463,-.745,0,.118,.139)
  const head = pivot(wrist,.463,0,0)
  frame = head
  box(navy,0,-.843,0,.437,.114,.174,.038)
  for (let i=-1; i<=1; i++) {
    cyl(steel,i*.133,-.992,0,.031,.226)
    cyl(teal,i*.133,-1.153,0,.018,.12)
  }

  // Optical paths and moving packets, from pedestal to processor.
  frame = floor
  const packets = []
  const pulseShape = new T.SphereGeometry(1, 12, 8)
  const pulseMaterial = new T.MeshBasicMaterial({color: 0xcdffff})
  for (let line=0; line<3; line++) {
    const x=2.461+line*.114, z=2.264+line*.134
    const points = [
      [baseX+.226,.112,2.019],[-1.019,.118,z-.052],[-.551,.099,z],
      [x-.523,.091,z],[x-.092,.148,z-.092],[x,.24,1.835],[x,.499,.75],
      [x,1.165,-.041],[x,1.742+line*.27,-.736],[x,1.768+line*.27,-1.179]
    ]
    cyl(steel,x,1.768+line*.27,-1.126,.087,.129,half)
    cyl(navy,x,1.768+line*.27,-1.054,.073,.035,half)
    cyl(cyan,x,1.768+line*.27,-1.026,.056,.029,half)
    const path = wire(line===1 ? cyan : teal,points,.032)
    for (let p=0; p<3; p++) {
      const mesh = new T.Mesh(pulseShape, pulseMaterial)
      mesh.scale.set(.057,.057,.155)
      floor.add(mesh)
      packets.push({mesh,path,phase:(p+line*.45)/3})
    }
  }
  for (const {frame, geometry, material, parts} of batches.values()) {
    const mesh = new T.InstancedMesh(geometry, material, parts.length)
    parts.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,color)
    })
    frame.add(mesh)
  }

  const tangent = new T.Vector3(), forward = new T.Vector3(0,0,1)
  function update(time, value = .5) {
    // Two-link inverse kinematics keeps the head vertical and above the tray.
    const dx = .352 - baseX, dz = sampleZ(value) - baseZ
    const reach = Math.hypot(dx, dz) - .463
    const height = 1.508 + .173*Math.sin(1.7*time)
    const elbow = -Math.acos((reach*reach+height*height-L1*L1-L2*L2)/(2*L1*L2))
    const shoulder = Math.atan2(height,reach) - Math.atan2(L2*Math.sin(elbow),L1+L2*Math.cos(elbow))
    turret.rotation.y = -Math.atan2(dz,dx)
    head.rotation.y = -turret.rotation.y
    upper.rotation.z = shoulder
    fore.rotation.z = elbow
    wrist.rotation.z = -shoulder-elbow
    for (const {mesh,path,phase} of packets) {
      const t = (phase + .245*time)%1
      path.getPointAt(t,mesh.position)
      mesh.quaternion.setFromUnitVectors(forward,path.getTangentAt(t,tangent))
    }
  }
  update(0)
  return {group,update}
}
