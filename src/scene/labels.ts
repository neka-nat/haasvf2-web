import { canvasMap } from './parts'

// Generic equipment markings for the enclosure and the simulated pendant.
export function machinePlate(text: 'VMC' | 'CNC') {
  return canvasMap(512, 288, (c) => {
    c.fillStyle = '#172e44'
    c.fillRect(0, 0, 512, 288)
    c.lineWidth = 6
    c.strokeStyle = '#b9c6d2'
    c.strokeRect(8, 8, 496, 272)
    c.fillStyle = '#f5f9fd'
    c.textAlign = 'center'
    c.font = 'bold 160px Arial, sans-serif'
    c.fillText(text, 256, 184)
    c.fillStyle = '#59d6d0'
    c.fillRect(92, 222, 328, 13)
  })
}

export function zAxisLabel() {
  return canvasMap(256, 256, (c) => {
    c.fillStyle = '#e2e9ef'
    c.fill(new Path2D('M24 85L66 24L108 85H76V226H56V85Z'))
    c.font = 'bold 140px Arial, sans-serif'
    c.fillText('Z', 126, 225)
    c.fillStyle = '#59d6d0'
    c.fillRect(130, 63, 80, 16)
    c.fillRect(162, 31, 16, 80)
  })
}

export function warnings(count = 3) {
  return canvasMap(384, 60 + 96 * count, (c) => {
    c.fillStyle = '#fafafa'
    c.fillRect(0, 0, 384, c.canvas.height)
    c.fillStyle = '#db2018'
    c.fillRect(0, 0, 384, 55)
    c.fillStyle = '#fff'
    c.font = 'bold 37px sans-serif'
    c.fillText('⚠   WARNING', 65, 42)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < count; j++) {
        c.save()
        c.translate(i * 96 + 48, j * 96 + 107)
        c.strokeStyle = j === 0 ? '#28261d' : j === 1 ? '#c31e26' : '#006946'
        c.lineWidth = 7
        c.fillStyle = j === 0 ? '#ffd531' : 'white'
        c.beginPath()
        if (j === 0) {
          c.moveTo(0, -43)
          c.lineTo(45, 33)
          c.lineTo(-45, 33)
          c.closePath()
        } else c.arc(0, 0, 37, 0, Math.PI * 2)
        c.fill()
        c.stroke()
        c.fillStyle = '#20252b'
        c.textAlign = 'center'
        c.font = '900 43px sans-serif'
        c.fillText(['!', 'ϟ', '✹', '▲', '✋', '≠', '×', '!'][(i + j * 2) % 8], 0, 22)
        if (j === 1) {
          c.beginPath()
          c.moveTo(-25, -26)
          c.lineTo(25, 26)
          c.stroke()
        }
        c.restore()
      }
  })
}
export function specLabel() {
  return canvasMap(256, 384, (c) => {
    c.fillStyle = 'white'
    c.fillRect(0, 0, 256, 384)
    c.lineWidth = 4
    c.strokeRect(2, 2, 252, 380)
    c.fillStyle = '#1a1d20'
    c.fillRect(0, 0, 256, 46)
    c.fillStyle = 'white'
    c.font = '900 29px sans-serif'
    c.fillText('3-AXIS MILL', 36, 34)
    c.fillStyle = '#222'
    c.strokeRect(75, 66, 100, 98)
    c.strokeRect(48, 81, 152, 58)
    c.strokeRect(98, 164, 54, 30)
    c.fillRect(8, 209, 240, 5)
    for (let i = 0; i < 12; i++) c.fillRect(12, 225 + 12 * i, 120 + Math.sin(i) * 55 + 45, 5)
  })
}
