import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Box3, Group, Mesh, Raycaster, Vector3 } from 'three'
import { Controller } from '../src/cnc/controller'
import { TOOLS, VF2 } from '../src/cnc/machine'
import { exchangePose } from '../src/scene/carousel'
import { m } from '../src/scene/parts'
import { spindle } from '../src/scene/spindle'

const station = new Vector3(0, VF2.tableHeight + VF2.maxNose, 0)
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, a + ' != ' + b)

function fixture(current = 1) {
  const root = new Group()
  const head = spindle(root)
  const s = new Controller()
  s.modal.tool = current
  s.machine.z = 0
  function render() {
    head.update(s, 0)
    root.updateMatrixWorld(true)
    assert.ok(head.shaft.children.length <= 1)
    assert.equal(head.tools.length, VF2.pockets)
    for (const [i, tool] of head.tools.entries()) {
      assert.ok(tool.visible)
      assert.ok(tool.parent === head.shaft || tool.parent === head.magazine.pockets[i])
    }
  }
  function advance(f: number) {
    s.tick((f - s.toolChange) * s.segment!.seconds)
    render()
  }
  render()
  return { s, head, render, advance }
}

test('Every pocket docks on axis and indexes by the shortest route only while lifted', () => {
  const step = (2 * Math.PI) / VF2.pockets
  for (let a = 1; a <= VF2.pockets; a++) {
    for (let b = 1; b <= VF2.pockets; b++) {
      if (a === b) continue
      const pose = (f: number) => exchangePose(a, b, f)
      const start = pose(0.24)
      const end = pose(0.76)
      close(start.angle, -(a - 1) * step)
      close(Math.cos(end.angle + (b - 1) * step), 1)
      assert.ok(Math.abs(end.angle - start.angle) <= Math.PI + 1e-6)
      for (const f of [0, 0.1, 0.22, 0.24, 0.3, 0.36, 0.5, 0.64, 0.7, 0.76, 0.78, 0.9, 1]) {
        const p = pose(f)
        if (p.angle !== start.angle && p.angle !== end.angle) {
          assert.equal(p.attached, 0)
          assert.ok(p.lift > 100)
        }
        if (p.lift > 0) {
          close(p.x, start.x)
          assert.equal(p.open, 1)
        }
        if (p.attached) assert.equal(p.lift, 0)
      }
    }
  }
})

test('The open shroud, fork pins and both coolant lines clear the spindle at exchange height', () => {
  const { s, head, advance } = fixture()
  const { rail, disk } = head.magazine
  const hoses = new Box3()
  head.moving.traverse((part) => {
    if (part instanceof Mesh && (part.material === m.blue || part.material === m.orange))
      hoses.expandByObject(part, true)
  })
  assert.ok(!hoses.isEmpty())
  assert.ok(s.changeTool(2))
  for (const f of [0.12, 0.18, 0.21, 0.23, 0.24, 0.5, 0.76, 0.78, 0.84]) {
    advance(f)
    assert.ok(new Box3().setFromObject(rail, true).max.x < hoses.min.x)
    assert.ok(new Box3().setFromObject(disk, true).max.y < station.y)
    // Probe the actual meshes from the open side of the magazine. The old
    // solid drum crossed the spindle centerline by 37 mm at the 12.1 mm section.
    for (const [y, radius] of [
      [1, 52],
      [5, 68],
      [12.1, 70],
      [24, 81],
      [35, 85],
      [44, 110],
    ]) {
      for (const z of [0.23, -radius * 0.8, radius * 0.8]) {
        const probe = new Raycaster(new Vector3(200, station.y + y, z), new Vector3(-1, 0, 0))
        const hit = probe.intersectObject(rail)[0]
        const edge = -Math.sqrt(radius ** 2 - z ** 2)
        assert.ok(!hit || hit.point.x < edge, `ATC ${f} hits spindle at height ${y}, depth ${z}`)
      }
    }
  }
})

test('Both fork fingers support the upper lip and clear the neck at each handoff', () => {
  const { s, head, advance } = fixture()
  const { disk } = head.magazine
  function surface(part: Group, y: number, z: number, dy: number, dz = 0) {
    const origin = new Vector3(0, station.y + y, z)
    const hit = new Raycaster(origin, new Vector3(0, dy, dz)).intersectObject(part)[0]
    assert.ok(hit, 'Missing fork or holder surface')
    return hit.point
  }
  assert.ok(s.changeTool(2))
  for (const [f, tool] of [
    [0.23, 1],
    [0.77, 2],
  ]) {
    advance(f)
    const holder = head.tools[tool - 1]
    for (const sign of [-1, 1]) {
      // Probe the two lips from inside the groove, and the fork from outside.
      const z = sign * 28
      const upper = surface(holder, -12.5, z, 1)
      const lower = surface(holder, -12.5, z, -1)
      close(surface(disk, 0, z, -1).y, upper.y)
      assert.ok(surface(disk, -25, z, 1).y > lower.y)
      const neck = surface(holder, -12.5, z, 0, -sign)
      const finger = surface(disk, -12.5, 0, 0, sign)
      assert.ok(Math.abs(finger.z) > Math.abs(neck.z))
    }
  }
})

test('M06 transfers each intact tool at the same position and freezes correctly during feed hold', () => {
  const { s, head, advance, render } = fixture(20)
  const old = head.tools[19],
    next = head.tools[0]
  assert.ok(s.start('T01 M06\nM30'))
  const position = (part: Group) => part.getWorldPosition(new Vector3())
  for (const f of [0.23, 0.25]) {
    advance(f)
    close(position(old).distanceTo(station), 0)
    close(new Box3().setFromObject(old, true).min.y, station.y - TOOLS[19].length)
    assert.equal(old.parent, f < 0.24 ? head.shaft : head.magazine.pockets[19])
  }
  advance(0.5)
  assert.equal(head.shaft.children.length, 0)
  assert.ok(head.moving.position.y > station.y)
  const before = head.tools.map(position)
  s.hold()
  s.tick(2)
  render()
  assert.deepEqual(head.tools.map(position), before)
  assert.ok(s.start(''))
  for (const f of [0.75, 0.77]) {
    advance(f)
    close(position(next).distanceTo(station), 0)
    close(new Box3().setFromObject(next, true).min.y, station.y - TOOLS[0].length)
    assert.equal(next.parent, f < 0.76 ? head.magazine.pockets[0] : head.shaft)
  }
  s.tick(5)
  render()
  assert.equal(s.modal.tool, 1)
  assert.equal(s.modal.h, 1)
  assert.equal(next.parent, head.shaft)
  assert.equal(old.parent, head.magazine.pockets[19])
  close(position(next).distanceTo(station), 0)
})

test('Manual release keeps the wheel indexed, raises the empty spindle first and can be interrupted', () => {
  const { s, head, render, advance } = fixture(7)
  const pocket = head.magazine.pockets[6]
  const parked = pocket.getWorldPosition(new Vector3())
  s.modal.h = s.modal.tool = 0
  render()
  assert.deepEqual(pocket.getWorldPosition(new Vector3()), parked)
  assert.ok(s.changeTool(12))
  advance(0.1)
  assert.deepEqual(pocket.getWorldPosition(new Vector3()), parked)
  assert.ok(head.moving.position.y > station.y)
  advance(0.5)
  assert.equal(head.shaft.children.length, 0)
  s.eStop()
  render()
  assert.deepEqual(pocket.getWorldPosition(new Vector3()), parked)
  assert.equal(head.moving.position.y, station.y)
  assert.equal(head.shaft.children.length, 0)
})
