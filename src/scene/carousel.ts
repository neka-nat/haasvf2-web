import * as T from 'three'
import { VF2 } from '../cnc/machine'
import { batch, box, canvasMap, cylinder, group, m, mesh, profile } from './parts'

const TURN = Math.PI * 2
const STEP = TURN / VF2.pockets
const PITCH_RADIUS = 288
const TRAVEL = 455
const LIFT = 105
const smooth = (from: number, to: number, f: number) => T.MathUtils.smoothstep(f, from, to)

// The controller owns the 4.2 s M06 clock. The shuttle, spindle and indexer
// all use that clock, so a feed hold or a skipped frame cannot desynchronize them.
export function exchangePose(current: number, target: number, f: number, lastPocket = 1) {
  const first = (current || lastPocket) - 1
  const half = VF2.pockets / 2
  const steps = T.MathUtils.euclideanModulo(target - 1 - first + half, VF2.pockets) - half
  // With an empty spindle the carousel is full. Lift before the first pocket arrives.
  const travel = current ? smooth(0, 0.22, f) : smooth(0.12, 0.34, f)
  const lift = current ? smooth(0.24, 0.36, f) : smooth(0, 0.12, f)
  return {
    x: -PITCH_RADIUS - TRAVEL * (1 - travel + smooth(0.78, 1, f)),
    lift: LIFT * (lift - smooth(0.64, 0.76, f)),
    angle: -(first + steps * smooth(0.36, 0.64, f)) * STEP,
    open: smooth(0, 0.14, f) - smooth(0.86, 1, f),
    attached: f < 0.24 ? current : f < 0.76 ? 0 : target,
  }
}

function support(parent: T.Group) {
  const mount = group(parent)
  const outline: [number, number][] = [
    [-405, 0],
    [405, 0],
    [405, 273],
    [317, 388],
    [-310, 388],
    [-405, 277],
  ]
  profile(mount, m.dark, outline, 616, -655, 1725, -99, 4)
  box(mount, m.carbon, 742, 60, 655, -650, 1701, -91, 5)
  box(mount, m.red, 759, 26, 54, -653, 1680, 235, 5)
  for (const z of [-256, 248]) {
    box(mount, m.gunmetal, 688, 58, 65, -679, 1540, z, 6)
    box(mount, m.chrome, 600, 11, 54, -645, 1512, z, 3)
  }
  box(mount, m.dark, 165, 134, 704, -1000, 1593, 0, 6)
  for (let i = 0; i < 12; i++) box(mount, m.carbon, 432, 5, 9, -651, 1846 + i * 16, 212, 1)
  batch(mount)
}

// Extrude a plan view in X/Z, with the top face at the specified height.
type Point = [number, number]
function plate(g: T.Group, material: T.Material, points: Point[], top: number, thickness: number) {
  const piece = profile(g, material, points, thickness, 0, top, thickness / 2)
  piece.rotation.x = Math.PI / 2
}

function arc(radius: number, start: number, end: number, segments: number, x = 0): Point[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const a = start + ((end - start) * i) / segments
    return [x + radius * Math.cos(a), radius * Math.sin(a)]
  })
}

// The shroud travels with the shuttle but does not index with the forks.
// Keep the opening on the spindle side throughout the entire change.
function shroud(rail: T.Group) {
  const shell = group(rail)
  const outer = 328,
    inner = 323,
    throat = 124
  const angle = Math.asin(throat / outer)
  const rim = arc(outer, angle, TURN - angle, 112)
  const slot = arc(throat, -Math.PI / 2, (-3 * Math.PI) / 2, 40, PITCH_RADIUS)
  plate(shell, m.ivory, [...rim, ...slot], 38, 5)
  const skirt = [...rim, ...arc(inner, TURN - angle, angle, 112)]
  plate(shell, m.ivory, skirt, 33, 76)
  plate(shell, m.satin, skirt, -43, 5)
  plate(shell, m.gunmetal, skirt, -48, 4)
  for (const sign of [-1, 1]) {
    box(shell, m.satin, 220, 18, 8, 152, 24, sign * 129, 1)
    box(shell, m.gunmetal, 220, 5, 12, 152, 17.5, sign * 119, 1)
  }
  // Central shaft and bridge to the two fixed guide rails.
  cylinder(shell, m.gunmetal, 30, 41, 0, 17.5, 0)
  cylinder(shell, m.satin, 63, 15, 0, 45.5)
  box(shell, m.carbon, 170, 63, 232, -41, 84, 0, 8)
  box(shell, m.dark, 80, 44, 412, -109, 90, 0, 6)
  for (const z of [-256, 248]) {
    box(shell, m.gunmetal, 117, 15, 98, -109, 59, z, 2)
    box(shell, m.dark, 95, 56, 29, -109, 88, z - Math.sign(z) * 50, 4)
  }
  batch(shell)

  // A sliding cover withdraws inside the shell ahead of the spindle nose.
  const door = group(rail)
  const end = Math.asin(122 / 318)
  plate(door, m.satin, [[168, -122], ...arc(318, -end, end, 24), [168, 122]], 25, 5)
  box(door, m.gunmetal, 8, 4, 218, 181, 27, 0, 1)
  batch(door)

  // Sample the rotating number ring only along the solid part of the skirt.
  const labels = canvasMap(2048, 64, (c) => {
    c.fillStyle = '#282b30'
    c.font = 'bold 46px sans-serif'
    c.textAlign = 'center'
    for (let i = 0; i < VF2.pockets; i++) c.fillText(String(i + 1), ((i + 0.5) * 2048) / VF2.pockets, 49)
  })
  labels.wrapS = T.RepeatWrapping
  labels.repeat.x = 1 - (2 * angle) / TURN
  mesh(
    rail,
    new T.MeshStandardMaterial({ map: labels, transparent: true, depthWrite: false }),
    new T.CylinderGeometry(outer + 1, outer + 1, 56, 112, 1, true, Math.PI / 2 + angle, TURN - 2 * angle),
    0,
    -4,
  )
  return (pose: ReturnType<typeof exchangePose>) => {
    door.position.x = -126 * pose.open
    labels.offset.x = (angle - pose.angle + STEP / 2) / TURN
  }
}

// The two thin fingers slide into the holder's 5 mm groove. Leave the
// mouth open radially so the clamped tool can exit as the shuttle retracts.
function fork(pocket: T.Group) {
  box(pocket, m.gunmetal, 50, 15, 56, -62, -13, 0, 3)
  for (const sign of [-1, 1]) {
    const outline: Point[] = [
      [-66, 9],
      [-29, 9],
      [-23, 17],
      [-16, 23],
      [-8, 26.5],
      [10, 26.5],
      [18, 30],
      [18, 36],
      [10, 39],
      [-28, 37],
      [-66, 30],
    ]
    plate(
      pocket,
      m.satin,
      outline.map(([x, z]) => [x, sign * z]),
      -10,
      4,
    )
    cylinder(pocket, m.steel, 7, 3, -48, -4.5, sign * 19, 7, 16)
    cylinder(pocket, m.gunmetal, 3.5, 1, -48, -2.5, sign * 19, 3.5, 6)
  }
}

export function carousel(parent: T.Group) {
  support(parent)
  const rail = group(parent, 0, VF2.tableHeight + VF2.maxNose, 0)
  const cover = shroud(rail)
  const wheel = group(rail)
  const disk = group(wheel)
  cylinder(disk, m.base, 236, 22, 0, -14, 0, 236, 96)
  cylinder(disk, m.satin, 215, 6, 0, -28, 0, 215, 96)
  cylinder(disk, m.carbon, 185, 19, 0, -40, 0, 174, 80)
  cylinder(disk, m.gunmetal, 71, 13, 0, -56)
  const pockets = Array.from({ length: VF2.pockets }, (_, i) => {
    const a = i * STEP
    const x = PITCH_RADIUS * Math.cos(a),
      z = -PITCH_RADIUS * Math.sin(a)
    const base = group(disk, x, 0, z)
    base.rotation.y = a
    fork(base)
    const pocket = group(wheel, x, 0, z)
    pocket.rotation.y = a
    return pocket
  })
  batch(disk)
  return {
    rail,
    disk,
    pockets,
    update(pose: ReturnType<typeof exchangePose>) {
      rail.position.x = pose.x
      wheel.rotation.y = pose.angle
      cover(pose)
    },
  }
}
