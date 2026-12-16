import { Simulation, TUNE, DT } from '../src/index.js'
import { View } from '../src/view/index.js'

const $ = selector => document.querySelector(selector)
const canvas = $('canvas'), dialog = $('dialog'), stage = $('#stage')
let view
try {
  view = new View(canvas)
} catch (e) {
  $('#mode').textContent = 'Preview unavailable'
  $('#guide').textContent = 'WebGL 2 is required for the viewer'
  throw e
}

const keys = new Set(), buttons = [false,false], clicks = [false,false]
let sim = null, playing = false, paused = false, drag = null
let yaw = 0, pitch = 0, accumulator = 0, last = performance.now()
const metres = n => n.toFixed(2) + ' m'
$('#height').textContent = metres(TUNE.standH)
$('.tag').textContent = Math.round(1 / DT) + ' Hz'
const orbitHint = $('#guide').textContent

function readings(entries) {
  $('#readings').replaceChildren(...Object.entries(entries).flatMap(([name,text])=>{
    const dt = document.createElement('dt'), dd = document.createElement('dd')
    dt.textContent = name
    dd.textContent = text
    return [dt,dd]
  }))
}

function telemetry() {
  if (!sim) {
    readings({'Standing height':metres(TUNE.standH),'Eye height':metres(TUNE.eyeStand),
      'Body width':metres(TUNE.halfW*2),'Arm length':metres(TUNE.armLen)})
    return
  }
  const p = sim.player
  const state = p.mode === 'loco' ? (p.onGround ? 'Grounded' : 'Airborne') : p.mode
  $('#mode').textContent = playing ? state : 'Geometry preview'
  readings({'Boxes':sim.report.boxes, 'Grip segments':sim.report.ledges,
    'Speed':Math.hypot(p.vel.x,p.vel.y,p.vel.z).toFixed(2)+' m/s','Stamina':Math.round(p.stamina*100)+'%'})
}

function setPlaying(active) {
  const ended = sim && sim.status !== 'playing'
  playing = view.first = active && !ended
  if (!playing && document.pointerLockElement===canvas) document.exitPointerLock()
  keys.clear()
  buttons.fill(false)
  clicks.fill(false)
  drag = null
  accumulator = 0
  $('#target').hidden = !playing
  $('#center').hidden = playing
  $('#start').textContent = playing ? 'Pause' : sim?.ticks ? 'Resume' : 'Play'
  $('#start').disabled = !!ended
  $('#bones').disabled = playing
  $('#end').hidden = !ended
  $('#end').textContent = sim?.status==='won' ? 'Goal reached' : 'Attempt ended'
  $('#guide').textContent = playing ? 'Esc to pause' : orbitHint
  if (sim) {
    yaw = sim.player.yaw
    pitch = sim.player.pitch
    view.orbit = yaw
  } else $('#mode').textContent = 'Rig preview'
  telemetry()
}

function load(next, label='No geometry loaded') {
  sim = next
  view.load(sim)
  stage.classList.toggle('loaded',!!sim)
  stage.classList.remove('altered')
  $('#pause').hidden = $('#poses').hidden = !!sim
  $('#play').hidden = $('#edgeRow').hidden = !sim
  $('#dataTitle').textContent = sim ? 'Simulation' : 'Body measurements'
  $('#motionTitle').textContent = sim ? 'Playback' : 'Motion'
  $('#status').classList.remove('bad')
  $('#status').textContent = [label,...(sim?.report.warnings || [])].join(' · ')
  paused = false
  $('#pause').textContent = 'Pause'
  if (!sim) $('[data-speed="0"]').click()
  setPlaying(false)
}

$('#pause').onclick = () => {
  paused = !paused
  $('#pause').textContent = paused ? 'Resume' : 'Pause'
  $('#mode').textContent = paused ? 'Paused' : 'Rig preview'
}
for (const b of document.querySelectorAll('[data-speed]')) b.onclick = () => {
  for (const el of b.parentElement.children) el.setAttribute('aria-pressed',String(el===b))
  view.speed = TUNE[b.dataset.speed] || 0
  if (paused) $('#pause').click()
}
$('#bones').onchange = e => view.showBones = e.target.checked
$('#edges').onchange = e => view.showEdges = e.target.checked
$('#clear').onclick = () => load(null)
$('#restart').onclick = () => {
  sim.reset()
  view.load(sim)
  setPlaying(false)
}
$('#start').onclick = async () => {
  if (playing) return setPlaying(false)
  setPlaying(true)
  canvas.focus({preventScroll:true})
  try { await canvas.requestPointerLock() }
  catch { $('#guide').textContent = 'Drag to look · Esc to pause' }
}
document.addEventListener('pointerlockchange',()=>{
  if (playing && document.pointerLockElement!==canvas) setPlaying(false)
})
window.addEventListener('blur',()=>{ if (playing) setPlaying(false) })
$('#center').onclick = () => {
  view.resetCamera()
  stage.classList.remove('altered')
}

const clamp = (v,min,max) => Math.min(max,Math.max(min,v))
canvas.onwheel = e => {
  if (playing) return
  e.preventDefault()
  view.distance = clamp(view.distance*Math.exp(e.deltaY*.0012),.6,sim ? 200 : 9)
  stage.classList.add('altered')
}
canvas.oncontextmenu = e => e.preventDefault()
canvas.onpointerdown = e => {
  if (playing && e.button!==1) buttons[e.button===0?0:1] = clicks[e.button===0?0:1] = true
  if (document.pointerLockElement!==canvas) {
    drag = e.pointerId
    canvas.setPointerCapture(drag)
  }
}
const release = e => {
  if (e.button===0 || e.button===2) buttons[e.button/2] = false
  if (e.pointerId===drag) drag = null
}
window.addEventListener('pointerup',release)
window.addEventListener('pointercancel',release)
canvas.onmousemove = e => {
  if (drag===null && document.pointerLockElement!==canvas) return
  if (playing) {
    yaw -= e.movementX*.0023
    pitch = clamp(pitch-e.movementY*.0023,-1.53,1.53)
  } else {
    view.orbit -= e.movementX*.009
    view.elevation = clamp(view.elevation+e.movementY*.007,-1.47,1.47)
    if (Math.abs(view.elevation-.105)>.12) stage.classList.add('altered')
  }
}
const bindings = ['KeyW','KeyS','KeyD','KeyA','ShiftLeft','ShiftRight','ControlLeft','ControlRight','KeyC','Space','KeyQ']
window.addEventListener('keydown',e=>{
  if (!playing) return
  if (e.code==='Escape') return setPlaying(false)
  if (!bindings.includes(e.code)) return
  e.preventDefault()
  keys.add(e.code)
})
window.addEventListener('keyup',e=>keys.delete(e.code))

function step() {
  const down = k=>keys.has(k)
  sim.step({yaw,pitch,mx:down('KeyD')-down('KeyA'),mz:down('KeyW')-down('KeyS'),
    run:down('ShiftLeft')||down('ShiftRight'),crouch:down('ControlLeft')||down('ControlRight')||down('KeyC'),
    jump:down('Space'),letGo:down('KeyQ'),grab:buttons.map((v,i)=>v||clicks[i])})
  clicks.fill(false)
  if (sim.status!=='playing') setPlaying(false)
}

function openJSON(raw,label) {
  const next = new Simulation(JSON.parse(raw))
  load(next,label)
}
$('#paste').onclick = () => {
  if (playing) setPlaying(false)
  $('#error').textContent = ''
  dialog.showModal()
}
$('#cancel').onclick = () => dialog.close()
$('#import').onsubmit = e => {
  e.preventDefault()
  try {
    openJSON($('textarea').value,'Pasted JSON')
    dialog.close()
    $('textarea').value = ''
  } catch (err) { $('#error').textContent = err.message }
}

async function openFile(file) {
  if (!file) return
  try {
    if (file.size>16*1024*1024) throw new Error('File exceeds 16 MiB')
    openJSON(await file.text(),file.name)
  } catch (err) {
    $('#status').classList.add('bad')
    $('#status').textContent = err.message
  }
}
$('#drop').onclick = () => $('#file').click()
$('#file').onchange = e => {
  openFile(e.target.files[0])
  e.target.value = ''
}
window.addEventListener('dragover',e=>{
  e.preventDefault()
  document.body.classList.add('dragging')
})
window.addEventListener('dragleave',()=>document.body.classList.remove('dragging'))
window.addEventListener('drop',e=>{
  e.preventDefault()
  document.body.classList.remove('dragging')
  if (!dialog.open) openFile(e.dataTransfer.files[0])
})

let lastUpdate = 0
function frame(now) {
  const dt = clamp((now-last)/1000,0,.1)
  last = now
  if (playing) {
    accumulator += dt
    while (playing && accumulator>=DT) {
      accumulator -= DT
      step()
    }
    if (now-lastUpdate>100) { telemetry(); lastUpdate=now }
  }
  view.draw((sim ? !playing : paused) ? 0 : dt,playing ? accumulator/DT : 1)
  requestAnimationFrame(frame)
}
load(null)
requestAnimationFrame(frame)
