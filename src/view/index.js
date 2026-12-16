import * as T from '../../vendor/three.js'
import { Rig } from './rig.js'
import { Player, World, TUNE } from '../index.js'
export { Rig }

function dispose(group) {
  const resources = new Set()
  group.traverse(node=>{
    if (node.geometry) resources.add(node.geometry)
    if (node.material) resources.add(node.material)
  })
  for (const obj of resources) obj.dispose()
  group.clear()
}

function lines(coords,color,opacity=1,overlay=false) {
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  const m = new T.LineBasicMaterial({color,transparent:true,opacity,depthTest:!overlay})
  const line = new T.LineSegments(g,m)
  line.renderOrder = overlay ? 9 : 2
  return line
}

// A diagnostic drawing of the caller's collision data. No implicit surfaces.
function drawGeometry(group, sim) {
  const {boxes, goal, waterY} = sim.spec
  const matrix = new T.Matrix4()
  const mesh = new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:0.78}),boxes.length)
  boxes.forEach(({min:a,max:b,kind},i)=>{
    matrix.makeScale(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    matrix.setPosition(...a.map((v,j)=>(v+b[j])/2))
    mesh.setMatrixAt(i,matrix)
    mesh.setColorAt(i,new T.Color(kind && kind!=='solid' ? 0xe6a764 : 0x75838c))
  })
  group.add(mesh)
  if (goal) {
    const {min,max} = goal
    group.add(new T.Box3Helper(new T.Box3(new T.Vector3(...min),new T.Vector3(...max)),0xaffc87))
  }
  if (waterY!==undefined) {
    const surface = new T.Mesh(new T.PlaneGeometry(1e4,1e4),
      new T.MeshBasicMaterial({color:0x3998d4,opacity:.35,transparent:true,side:T.DoubleSide,depthWrite:false}))
    surface.rotation.x=-Math.PI/2
    surface.position.set(sim.spec.spawn.x,waterY,sim.spec.spawn.z)
    group.add(surface)
  }
  const coords=[]
  for (const l of sim.world.ledges) {
    for (const u of [l.lo,l.hi]) coords.push((l.alongZ?l.e:u)+l.nx*.004,l.y+.004,(l.alongZ?u:l.e)+l.nz*.004)
  }
  const edges=lines(coords,0x6bffe4)
  group.add(edges)
  return edges
}

export class View {
  constructor(canvas) {
    this.canvas = canvas
    this.renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true})
    this.renderer.setPixelRatio(Math.min(2,window.devicePixelRatio))
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(34,1,.018,2000)
    this.geometry = new T.Group()
    this.scene.add(this.geometry,new T.HemisphereLight(0xfff7e7,0xbdbcdf,1.6))
    const light = (color,x,y,z,k) => {
      const light = new T.DirectionalLight(color,k)
      light.position.set(x,y,z)
      this.scene.add(light)
    }
    light(0xffedd7, -3,5,-4,2.1)
    light(0xffbb72, 1,2,3,3.8)
    light(0x91ceff, 4,1,-1,1.3)
    this.bones = lines(new Float32Array(14*6),0xffed9d,.95,true)
    this.bones.frustumCulled = false
    this.joints = new T.Points(this.bones.geometry,new T.PointsMaterial({size:6,sizeAttenuation:false,
      color:0xffb445,depthTest:false,transparent:true}))
    this.joints.renderOrder = 10
    this.joints.frustumCulled = false
    this.scene.add(this.bones,this.joints)
    this.showBones = false
    this.showEdges = true
    this.motion = 1
    this.first = false
    this.focus = new T.Vector3()
    this.load(null)
  }

  load(sim) {
    if (this.rig) {
      this.scene.remove(this.rig.root)
      dispose(this.rig.root)
    }
    this.sim = sim
    this.rig = new Rig()
    this.scene.add(this.rig.root)
    this.resetCamera()
    this.pose = new Player(new World())
    this.pose.onGround = true
    this.speed = 0
    this.first = false
    this.refresh()
  }

  refresh() {
    dispose(this.geometry)
    this.index = this.sim?.world
    this.edges = this.sim && drawGeometry(this.geometry,this.sim)
  }

  resetCamera() {
    this.orbit = this.sim ? (this.sim.player.yaw || 0) : Math.PI - .79
    this.elevation = this.sim ? .25 : .105
    this.distance = this.sim ? 4.8 : 3.84
  }

  draw(dt,alpha=1) {
    const {canvas,renderer,camera,rig,sim} = this
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    if (this.width!==w || this.height!==h) {
      this.width=w
      this.height=h
      renderer.setSize(w,h,false)
    }
    camera.aspect=w/h
    if (sim && sim.world!==this.index) this.refresh()
    const p=sim ? sim.player : this.pose
    if (!sim) {
      p.vel.z = -this.speed
      p.time += dt
      p.prevEye = {...p.eye}
    }
    const F=rig.update(p,dt,{first:this.first,alpha,motion:this.motion})
    const target = this.focus.copy(p.pos)
    target.y += sim ? p.eyeOff*.75 : TUNE.standH*.506
    const cp = Math.cos(this.elevation)
    if (sim && this.first) {
      camera.position.copy(rig.eye)
      camera.rotation.set(p.pitch+F.pitch,p.yaw,F.roll,'YXZ')
      camera.fov = 74+F.fov
    } else {
      const yaw=this.orbit
      camera.position.set(Math.sin(yaw)*cp,Math.sin(this.elevation),Math.cos(yaw)*cp)
      const d = this.distance * Math.max(1, .65/camera.aspect)
      if (sim) {
        const v=camera.position
        const hit=sim.world.raycast(target.x,target.y,target.z,v.x*d,v.y*d,v.z*d)
        v.multiplyScalar(hit<=1 ? Math.max(.1,hit*d-.08) : d)
      } else camera.position.multiplyScalar(d)
      camera.position.add(target)
      camera.lookAt(target)
      camera.fov=34
    }
    camera.updateProjectionMatrix()
    if (this.edges) this.edges.visible=this.showEdges
    this.bones.visible=this.joints.visible=this.showBones && !this.first
    if (this.bones.visible) {
      const attr=this.bones.geometry.attributes.position
      let i=0
      for (const segment of rig.bones()) for (const v of segment) attr.setXYZ(i++,v.x,v.y,v.z)
      attr.needsUpdate=true
    }
    renderer.render(this.scene,camera)
  }

  dispose() {
    dispose(this.scene)
    this.renderer.dispose()
  }
}
