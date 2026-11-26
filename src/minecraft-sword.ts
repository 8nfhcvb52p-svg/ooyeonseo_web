import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, NearestFilter, SRGBColorSpace } from 'three'

/** Minecraft generated item: textured front/back and one-pixel-deep silhouette edges. */
export async function createDiamondSword(assetBase: string) {
  const image = new Image(); image.src = assetBase + 'textures/item/diamond_sword.png'
  await image.decode()
  const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, image.width, image.height).data
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace; texture.magFilter = texture.minFilter = NearestFilter; texture.generateMipmaps = false
  const positions: number[] = [], uvs: number[] = [], colors: number[] = []
  const quad = (vertices: number[][], coordinates: number[][], shade: number) => {
    for (const i of [0, 1, 2, 0, 2, 3]) { positions.push(...vertices[i]); uvs.push(...coordinates[i]); colors.push(shade, shade, shade) }
  }
  const front = 1 / 32, back = -1 / 32
  quad([[-.5,-.5,front],[.5,-.5,front],[.5,.5,front],[-.5,.5,front]], [[0,0],[1,0],[1,1],[0,1]], 1)
  quad([[.5,-.5,back],[-.5,-.5,back],[-.5,.5,back],[.5,.5,back]], [[1,0],[0,0],[0,1],[1,1]], .88)
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < image.width && y < image.height && pixels[(y * image.width + x) * 4 + 3] > 127
  let edgeCount = 0
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
    if (!solid(x, y)) continue
    const left = x / image.width - .5, right = (x + 1) / image.width - .5
    const top = .5 - y / image.height, bottom = .5 - (y + 1) / image.height
    const uv = [(x + .5) / image.width, 1 - (y + .5) / image.height]
    const side = (v: number[][], shade: number) => { quad(v, [uv,uv,uv,uv], shade); edgeCount++ }
    if (!solid(x-1,y)) side([[left,bottom,back],[left,bottom,front],[left,top,front],[left,top,back]], .6)
    if (!solid(x+1,y)) side([[right,bottom,front],[right,bottom,back],[right,top,back],[right,top,front]], .7)
    if (!solid(x,y-1)) side([[left,top,front],[right,top,front],[right,top,back],[left,top,back]], .9)
    if (!solid(x,y+1)) side([[left,bottom,back],[right,bottom,back],[right,bottom,front],[left,bottom,front]], .5)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  const material = new MeshBasicMaterial({ map: texture, vertexColors: true, alphaTest: .5, side: DoubleSide, toneMapped: false })
  const root = new Group(), mesh = new Mesh(geometry, material)
  root.add(mesh); root.userData.edgeCount = edgeCount
  return { root, dispose() { geometry.dispose(); material.dispose(); texture.dispose() } }
}
