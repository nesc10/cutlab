import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { paint } from './surface.ts'
import type { Food } from './produce.ts'

export function add(
  parent: T.Object3D,
  g: T.BufferGeometry,
  m: T.Material | T.Material[],
  x = 0,
  y = 0,
  z = 0,
) {
  const shape = new T.Mesh(g, m)
  shape.position.set(x, y, z)
  shape.receiveShadow = shape.castShadow = true
  parent.add(shape)
  return shape
}
const surface = (color: string, roughness = 0.6) => new T.MeshStandardMaterial({ color, roughness })
function texture(
  name: string,
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, rand: () => number) => void,
) {
  let seed = 52
  const map = paint(name, w, h, (g) =>
    draw(g, () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296),
  )
  map.name = name
  map.colorSpace = T.SRGBColorSpace
  return map
}
export function softShadow() {
  const map = texture('spot', 128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, 'rgba(49,24,4,.74)')
    grad.addColorStop(0.55, 'rgba(52,22,1,.36)')
    grad.addColorStop(1, 'rgba(45,19,4,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
  })
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
}
export function board() {
  const group = new T.Group()
  const map = texture('board', 2048, 1360, (g, r) => {
    g.fillStyle = '#e5be8c'
    g.fillRect(0, 0, 2048, 1360)
    for (let j = 0; j < 10; j++) {
      g.save()
      g.translate(0, j * 136)
      g.beginPath()
      g.rect(0, 0, 2048, 136)
      g.clip()
      g.fillStyle = ['#e7c497', '#e0b984', '#e2bc8d', '#e7c293', '#deba8c'][j % 5]
      g.fillRect(0, 0, 2048, 136)
      const amp = 2 + r() * 8,
        off = r() * 900
      for (let i = 0; i < 460; i++) {
        const y = r() * 160 - 12,
          x0 = r() * 2600 - 650,
          len = r() * 1900
        g.strokeStyle =
          r() > 0.45 ? 'rgba(120,61,13,' + r() * 0.12 + ')' : 'rgba(255,249,207,' + r() * 0.26 + ')'
        g.lineWidth = 0.4 + r() * 1.7
        g.beginPath()
        for (let x = x0; x < x0 + len; x += 12)
          g.lineTo(
            x,
            y + amp * Math.sin(x / 230 + y / 85 + off) + 1.3 * Math.sin(x / 81 + off) + r() * 0.7,
          )
        g.stroke()
      }
      g.restore()
    }
    for (let i = 0; i < 65000; i++) {
      g.fillStyle = 'rgba(117,63,20,.13)'
      g.fillRect(r() * 2048, r() * 1360, 1 + r() * 9, 0.9)
    }
    for (const [dy, w, color] of [
      [2, 21, '#edcf9e'],
      [-3, 15, '#be915c'],
      [0, 9, '#d0a673'],
      [4, 6, '#e2bc89'],
    ] as const) {
      g.beginPath()
      g.roundRect(62, 62 + dy, 1924, 1236, 70)
      g.strokeStyle = color
      g.lineWidth = w
      g.stroke()
    }
  })
  const shape = new T.Shape()
  const w = 170,
    h = 113,
    r = 18
  shape.moveTo(-w + r, -h)
  shape.lineTo(w - r, -h)
  shape.quadraticCurveTo(w, -h, w, -h + r)
  shape.lineTo(w, h - r)
  shape.quadraticCurveTo(w, h, w - r, h)
  shape.lineTo(-w + r, h)
  shape.quadraticCurveTo(-w, h, -w, h - r)
  shape.lineTo(-w, -h + r)
  shape.quadraticCurveTo(-w, -h, -w + r, -h)
  const hole = new T.Path()
  hole.absarc(-144, 86, 7.5, 0, Math.PI * 2, true)
  shape.holes.push(hole)
  const geo = new T.ExtrudeGeometry(shape, {
    depth: 12,
    bevelSize: 2.5,
    bevelThickness: 2.5,
    bevelSegments: 6,
  })
  const uv = geo.getAttribute('uv'),
    vs = geo.getAttribute('position')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, vs.getX(i) / 340 + 0.5, vs.getY(i) / 226 + 0.5)
  const edgeMap = map.clone()
  edgeMap.repeat.set(0.9, 0.06)
  edgeMap.offset.set(0.05, 0.43)
  const edge = new T.MeshStandardMaterial({ map: edgeMap, color: 0xe8d2b9 })
  add(
    group,
    geo,
    [new T.MeshStandardMaterial({ map, roughness: 0.78 }), edge],
    0,
    -14.5,
  ).rotation.x = -Math.PI / 2
  const shadow = texture('shadow', 512, 384, (g) => {
    g.shadowBlur = 22
    g.shadowColor = 'rgba(54,36,12,.48)'
    g.fillStyle = '#886136'
    g.beginPath()
    g.roundRect(46, 51, 420, 280, 24)
    g.fill()
  })
  const ground = add(
    group,
    new T.PlaneGeometry(415, 310),
    new T.MeshBasicMaterial({ map: shadow, transparent: true, opacity: 0.74, depthWrite: false }),
    2,
    -17.5,
    5,
  )
  ground.rotation.x = -Math.PI / 2
  ground.castShadow = ground.receiveShadow = false
  return group
}

export function cleaver() {
  const group = new T.Group()
  const metal = texture('blade', 768, 384, (g, r) => {
    const grad = g.createLinearGradient(0, 0, 730, 270)
    ;['#90999d', '#c1c8ca', '#f7f8f7', '#b3bec1', '#e2e6e4', '#99a2a7'].forEach((c, i) =>
      grad.addColorStop(i / 5, c),
    )
    g.fillStyle = grad
    g.fillRect(0, 0, 768, 384)
    for (let i = 0; i < 3800; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.1)' : 'rgba(7,22,28,.067)'
      g.fillRect(r() * 768 - 100, r() * 384, r() * 360, 0.65)
    }
    g.fillStyle = '#676f72'
    g.font = 'bold 21px Georgia'
    g.fillText('Cutlab', 570, 87)
    g.fillStyle = '#e8eeed'
    g.fillRect(0, 354, 768, 30)
    g.fillStyle = '#a6afb1'
    g.fillRect(0, 351, 768, 3)
  })
  const path = new T.Shape()
  path.moveTo(-87, 0)
  path.lineTo(82, 0)
  path.quadraticCurveTo(86, 0, 86, 4)
  path.lineTo(86, 65)
  path.quadraticCurveTo(86, 69, 82, 69)
  path.lineTo(-82, 69)
  path.quadraticCurveTo(-88, 69, -88, 62)
  path.lineTo(-88, 3)
  path.closePath()
  const g = new T.ExtrudeGeometry(path, {
    depth: 1.6,
    bevelThickness: 0.45,
    bevelSize: 0.45,
    bevelSegments: 3,
  })
  const pos = g.getAttribute('position'),
    uv = g.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + 88) / 174, pos.getY(i) / 69)
  const silver = surface('#9ca6a8', 0.24)
  add(
    group,
    g,
    [new T.MeshStandardMaterial({ map: metal, roughness: 0.36, metalness: 0.07 }), silver],
    0,
    0.45,
    -1.25,
  )
  add(group, new RoundedBoxGeometry(24, 20, 17, 4, 4), silver, 95, 55)
  const wood = texture('handle', 512, 128, (ctx, r) => {
    ctx.fillStyle = '#473329'
    ctx.fillRect(0, 0, 512, 128)
    for (let j = 0; j < 500; j++) {
      ctx.strokeStyle = r() > 0.5 ? '#130b0540' : '#9e634529'
      ctx.beginPath()
      const y = r() * 128
      ctx.moveTo(0, y)
      ctx.bezierCurveTo(230, y + r() * 13, 400, y - r() * 10, 512, y)
      ctx.stroke()
    }
  })
  add(
    group,
    new RoundedBoxGeometry(94, 23, 21, 6, 6),
    new T.MeshStandardMaterial({ map: wood }),
    152,
    55,
  )
  for (const x of [122, 154, 184])
    add(group, new T.CylinderGeometry(2.8, 2.8, 21.4, 24), surface('#d9cbab'), x, 55).rotation.x =
      Math.PI / 2
  return group
}

export function stalk(length: number) {
  const group = new T.Group()
  for (let i = -3; i <= 3; i++) {
    const stem = add(
      group,
      new T.CylinderGeometry(1.6, 2.9, 17 + Math.cos(i * 7) * 6, 10),
      surface(i % 2 ? '#659324' : '#8ba832'),
      -length / 2 - 5,
      3 * i,
      Math.sin(i * 3) * 4,
    )
    stem.rotation.z = Math.PI / 2 - i * 0.095
  }
  return group
}

// Sample in the original solid's coordinates so every child keeps the same grain.
function musclePattern(id: string, skin: boolean) {
  if (id === 'salmon')
    return `
    float bands = (p.x + 0.53*abs(p.z+7.) + 0.009*p.z*p.z + 0.35*p.y + 1.1*sin(p.z*.18+p.x*.03))*.086;
    float edge = abs(fract(bands)-.5);
    diffuseColor.rgb *= .87+.21*noise2(p.xz*.2)+.085*sin(37.*bands);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(1.,.78,.62),.74*(1.-smoothstep(.019,.091,edge)));`
  if (id === 'seabass')
    return `
    float bands = (p.x + 0.45*abs(p.z) + 0.006*p.z*p.z + 0.25*p.y)*.095;
    float edge = abs(fract(bands)-.5);
    diffuseColor.rgb *= .88+.14*noise2(p.xz*.22)+.04*sin(32.*bands);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.76,.80,.82),.36*(1.-smoothstep(.02,.09,edge)));
    float bloodline = exp(-((p.z+2.)*(p.z+2.))/32.)*smoothstep(-4.,2.,p.y);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.76,.62,.60),bloodline*.24);
    ${
      skin
        ? `float under = 1.-smoothstep(-8.8,-5.2,p.y);
    vec3 fishSkin = mix(vec3(.20,.26,.30),vec3(.44,.51,.55),.45+.45*noise2(p.xz*.45))*((.88+.12*sin(p.x*1.1+p.z*.9)));
    diffuseColor.rgb = mix(diffuseColor.rgb,fishSkin,under);`
        : ''
    }`
  return `
    vec2 section = p.yz + vec2(.9*sin(p.x*.073+p.z*.08),1.25*sin(.061*p.x+p.y*.12));
    float fibers = noise2(section*1.36 + .028*p.x);
    float strands = noise2(section*.42 + .011*p.x);
    diffuseColor.rgb *= .66 + .37*fibers + .31*strands;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.,.78,.68),.25*smoothstep(.70,.99,strands));
    ${
      id === 'beef'
        ? `
      float vein = abs(noise2(vec2(p.x*.055+.044*p.y,p.z*.093+.052*p.y))-.48);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.96,.78,.64),.74*(1.-smoothstep(.008,.058,vein))*smoothstep(.44,.76,noise2(section*.12)));`
        : ''
    }
  `
}

function leafPattern(id: string) {
  const light = id.startsWith('napa')
  const whole = id === 'napaHalf' || id === 'napaHead'
  const rib = id === 'spinach' ? 1.8 : light ? 21 : 12
  return `
    float side = ${whole ? 'abs(sin(ang*3.5+along*1.4+sin(ang*3.)*.27))*24.' : 'abs(p.z)'};
    float width = ${rib.toFixed(1)}*(1.-along*.96);
    float vein = 1.-smoothstep(.54,1.35,side/width);
    float branches = abs(fract((p.x-.74*side-.012*side*side+sin(p.x*.11)*1.8)*.072)-.5);
    float smallVeins = (1.-smoothstep(.01,.079,branches))*(1.-smoothstep(5.,42.,side));
    float fold = noise2(vec2(p.x*.22,side*.29));
    float base = smoothstep(.17,.76,along+.006*side+fold*.12);
    vec3 leaf = diffuseColor.rgb * (.71+.33*fold+.22*noise2(vec2(p.x,side)));
    vec3 white = ${id === 'spinach' ? 'vec3(.22,.48,.11)' : 'vec3(.91,.92,.73)'};
    diffuseColor.rgb = mix(white,leaf,base*(1.-vein*(1.-.66*along))*(1.-.66*smallVeins));
    diffuseColor.rgb *= .91+.09*noise2(vec2(p.x*.093,side*1.7));
    ${id === 'napaHalf' ? 'if(p.y<.001) diffuseColor.rgb=mix(vec3(.91,.88,.69),vec3(.56,.64,.19),along);' : ''}`
}

export function foodMaterial(f: Food, skin: boolean) {
  const mat = surface(skin ? f.skin : f.flesh, skin ? 0.66 : 0.58)
  if (f.meat) mat.roughness = 0.46
  if (f.category === '海鲜类') mat.roughness = 0.42
  if (skin && ['pepper', 'bell'].includes(f.id)) mat.roughness = 0.31
  mat.flatShading = !skin
  mat.customProgramCacheKey = () => f.id + skin
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec3 stock;\nvarying vec3 vLocal;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvLocal=stock;',
      )
    const id = f.halfOf ?? f.section?.base ?? f.id
    const inner =
      id === 'napaHead' || id === 'napaHalf'
        ? 'diffuseColor.rgb=mix(vec3(.815,.793,.635),vec3(.41,.56,.09),smoothstep(.28,.94,along)*(.4+rad*.59));'
        : id === 'carrot'
          ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.49,.088),1.-smoothstep(.32,.36,rad));'
          : ['onion', 'cabbage', 'leek'].includes(id)
            ? 'diffuseColor.rgb*=mix(vec3(1.),' +
              (id === 'onion' ? 'vec3(.53,.22,.56)' : 'vec3(.43,.55,.23)') +
              ',smoothstep(.76,1.,fract(length(vec2(rad,(along-.5)*2.))*9.)));'
            : id === 'tomato'
              ? 'float pocket=rad+.1*cos(ang*4.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87,.17,.04),smoothstep(.32,.36,pocket)*(1.-smoothstep(.65,.69,pocket))); diffuseColor.rgb+=vec3(.36,.47,.12)*smoothstep(.77,.9,noise2(p.yz*.52))*step(.35,rad)*step(rad,.64);'
              : ['cucumber', 'zucchini'].includes(id)
                ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.59,.77,.36),1.-smoothstep(.49,.56,rad+.075*cos(3.*ang))); diffuseColor.rgb+=vec3(.33,.26,.22)*smoothstep(.68,.81,noise2(p.yz*.59+vec2(p.x*.05)))*step(rad,.53);'
                : ''
    shader.fragmentShader =
      `varying vec3 vLocal;
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.7,289.3)))*48913.37);}
    float noise2(vec2 p){vec2 f=fract(p),h=floor(p);f=f*f*(3.-2.*f);return mix(mix(hash(h),hash(h+vec2(1.,0.)),f.x),mix(hash(h+vec2(0.,1.)),hash(h+1.),f.x),f.y);}
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
     vec3 p=${f.halfOf || id === 'shiitakeWhole' ? 'vec3(vLocal.x,vLocal.z,-vLocal.y)' : 'vLocal'}; p.x+=${(f.section?.centre ?? 0).toFixed(2)};float along=p.x/${(f.section?.length ?? f.length).toFixed(2)}+.5;
     float ang=atan(p.z,p.y);
     float rad=length(p.yz)/${(f.diameter / 2).toFixed(2)} /${id === 'carrot' ? 'sqrt(max(.015,1.-along))' : '1.'};
     vec2 st=vec2(p.x+sin(ang*4.+p.x*.2)*.45,ang*20.);
     float fleck=noise2(st*1.9);
     float line=noise2(st*vec2(1.7,.12));
     ${
       f.meat
         ? musclePattern(id, skin)
         : skin
           ? `diffuseColor.rgb*=.82+.24*noise2(st*.11)+fleck*.13;
      ${
        id === 'squid'
          ? `float under = 1.-smoothstep(-4.0,-1.4,p.y);
      float speck = smoothstep(.54,.9,noise2(p.xz*.38));
      vec3 outer = mix(vec3(.84,.72,.69),vec3(.68,.36,.40),speck*.62);
      vec3 innerMeat = vec3(.93,.88,.84)*(.91+.1*noise2(p.xz*.18)+.04*sin(p.x*.35));
      diffuseColor.rgb = mix(innerMeat,outer,under);`
          : ''
      }
      ${
        id === 'squidTube'
          ? `float speck = smoothstep(.56,.92,noise2(vec2(p.x*.34,ang*9.)));
      diffuseColor.rgb = mix(vec3(.92,.86,.82)*(.9+.12*noise2(st*.2)),vec3(.74,.38,.42),speck*.55);`
          : ''
      }
      ${
        id === 'shrimp'
          ? `float band = smoothstep(.3,.86,sin(along*37.7)*sin(along*37.7));
      float back = smoothstep(-3.,8.,p.y);
      vec3 coral = mix(vec3(.94,.82,.74),vec3(.90,.42,.28),band*back*.74);
      coral = mix(coral,vec3(.88,.34,.22),smoothstep(.78,.97,along)*.72);
      float vein = (1.-smoothstep(0.6,1.8,abs(p.z)))*smoothstep(3.,9.,p.y)*smoothstep(.08,.2,along)*(1.-smoothstep(.86,.95,along));
      diffuseColor.rgb = mix(coral*(.9+.12*noise2(p.xz*.25)),vec3(.22,.18,.16),vein*.62);`
          : ''
      }
      ${
        id === 'carrot' || id === 'lotus' || id === 'yam'
          ? `diffuseColor.rgb*=1.-.35*smoothstep(.72,.95,line);
      diffuseColor.rgb+=vec3(.17,.103,.042)*smoothstep(.74,.96,noise2((st+vec2(.47,0.))*vec2(1.7,.12)));`
          : ''
      }
      ${['bok', 'napa', 'napaHead', 'napaHalf', 'spinach', 'shanghaiLeaf', 'cabbageLeaf'].includes(id) ? leafPattern(id) : ''}
      ${id === 'bokHead' ? 'diffuseColor.rgb=mix(vec3(.91,.92,.76),diffuseColor.rgb,smoothstep(.26,.62,along+.08*sin(ang*5.)));' : ''}
      ${id === 'shanghai' ? 'diffuseColor.rgb=mix(vec3(.52,.74,.29),diffuseColor.rgb,smoothstep(.28,.63,along));diffuseColor.rgb*=.8+.32*noise2(vec2(p.x*.087,ang*39.));' : ''}
      ${id === 'daikon' ? 'diffuseColor.rgb=mix(vec3(.56,.69,.266),diffuseColor.rgb,smoothstep(.015,.31,along+.043*line));' : ''}
      ${id === 'celery' ? 'diffuseColor.rgb*=.79+.17*sin(p.z*1.68)+.24*line;' : ''}
      ${id === 'bean' || id === 'longbean' ? 'diffuseColor.rgb*=.86+.21*line-.25*smoothstep(.89,.97,abs(sin(ang)));' : ''}
      ${id === 'ginger' ? 'diffuseColor.rgb*=.76+.28*fleck+.18*sin(along*76.+sin(ang)*2.);' : ''}
      ${
        id === 'shiitake' || id === 'shiitakeWhole'
          ? `
        if(p.y< -3.7){
          diffuseColor.rgb=vec3(.67,.49,.29)*(.79+.25*noise2(p.xz*1.7));
        }else{
        float rays=atan(p.x,p.z);
        float gill=1.-smoothstep(-1.2,.64,p.y);
        diffuseColor.rgb*=.65+.51*noise2(p.xz*.16)+.11*fleck;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.62,.4)*(.81+.19*sin(rays*97.)),gill);}`
          : ''
      }
      ${id === 'onion' ? 'diffuseColor.rgb*=.78+.32*noise2(vec2(p.x*.031,ang*36.))+.16*sin(ang*15.);diffuseColor.rgb=mix(vec3(.78,.51,.52),diffuseColor.rgb,smoothstep(.02,.15,along));' : ''}
      ${id === 'tomato' ? 'diffuseColor.rgb=mix(vec3(.62,.37,.07),diffuseColor.rgb,smoothstep(.002,.018,along+.004*sin(ang*5.)));' : ''}
      ${['cucumber', 'zucchini'].includes(id) ? 'diffuseColor.rgb*=.67+.43*noise2(vec2(p.x*.035,ang*16.))+.24*smoothstep(.66,.91,fleck)+.12*sin(ang*13.);' : ''}
      ${['broccoli', 'cauliflower'].includes(id) ? 'diffuseColor.rgb=mix(vec3(.48,.69,.21),diffuseColor.rgb,smoothstep(.54,.77,along));diffuseColor.rgb*=.72+.44*noise2(p.xz*2.2);' : ''}
      ${
        id === 'king'
          ? `
        float cap = smoothstep(.846,.874,along+.011*sin(ang*3.)+.009*cos(ang*7.));
        float gills = smoothstep(.748,.842,along)*(1.-cap);
        vec3 stem = vec3(.92,.828,.665)*(.82+.22*noise2(vec2(p.x*.064,ang*35.))+.05*fleck);
        stem *= 1.-.19*gills*(.55+.45*cos(ang*82.));
        vec3 top = vec3(.317,.188,.11)*(.61+.66*noise2(p.yz*.103)+.22*fleck);
        diffuseColor.rgb = mix(stem,top,cap);`
          : ''
      }
      ${['lotus', 'pumpkin', 'yam', 'cucumber', 'zucchini', 'lettuce'].includes(id) ? 'if(along<.0001||along>.9999)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.89,.64),.55);' : ''}
      ${id === 'potato' ? 'diffuseColor.rgb*=1.-.55*smoothstep(.8,1.,noise2(st*.65));' : ''}`
           : `${inner} diffuseColor.rgb*=.93+fleck*.08+.045*sin(90.*rad+fleck);`
     }
     ${
       id === 'leek' || id === 'scallion'
         ? `
       float leaf=smoothstep(${id === 'leek' ? '.32,.7' : '.14,.46'},along+.022*sin(ang*4.));
       vec3 sheath=mix(vec3(.961,.92,.689),vec3(.442,.665,.167),min(1.,leaf*2.6));
       vec3 tip=mix(vec3(.085,.312,.035),vec3(.026,.135,.022),smoothstep(.52,.99,along));
       diffuseColor.rgb=mix(sheath,tip,smoothstep(.18,1.,leaf))*(.91+.12*noise2(vec2(ang*39.,p.x*.03)));
       if(along<.078) diffuseColor.rgb=vec3(.61,.423,.223);
       ${skin ? '' : 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.935,.43),.23);diffuseColor.rgb*=.75+.24*smoothstep(.1,.29,fract(rad*4.));'}
     `
         : ''
     }
     ${
       id.startsWith('pumpkin')
         ? `
       vec3 q=${id === 'pumpkinWhole' ? 'vec3(-p.y,p.x,p.z)' : 'vec3(p.x,p.z,-p.y)'};
       float core=length(q/vec3(29.,45.,45.));
       float az=atan(q.z,q.y);
       float ribs=pow(.5-.5*cos(10.*az+.3),2.);
       float shell=length(vec2(q.x/56.,length(q.yz)/(74.*(1.03-.108*ribs))));
       float mottling = noise2(vec2(az*28.,q.x*.19))*.66+fleck*.34;
       vec3 peel=mix(vec3(.014,.062,.024),vec3(.14,.224,.071),smoothstep(.46,.88,mottling));
       peel*=(1.-.29*ribs)*(.82+.24*line);
       if(length(q.yz)<8. && q.x< -44.)peel=mix(vec3(.27,.135,.053),vec3(.61,.47,.23),fleck);
       vec3 flesh=vec3(.98,.43,.035)*(.92+.09*fleck);
       float rind=max(smoothstep(.958,.994,shell),step(44.,abs(q.x))*(1.-smoothstep(6.,12.,length(q.yz))));
       ${skin && id === 'pumpkinWhole' ? 'if(core>1.05)rind=1.;' : ''}
       diffuseColor.rgb=mix(flesh,peel,rind);
       ${
         id === 'pumpkinWhole'
           ? `
         vec2 grid=vec2(az*4.2,q.x*.128);
         grid.x+=.41*floor(grid.y)+.33*noise2(q.xy*.2);
         grid.y+=.45*noise2(q.yz*.21);
         float seed=1.-smoothstep(.24,.39,length((fract(grid)-.5)*vec2(1.32,.84)));
         vec3 pulp=mix(vec3(.62,.196,.018)*(.62+.5*fleck),vec3(.96,.794,.404),seed);
         diffuseColor.rgb=mix(diffuseColor.rgb,pulp,1.-smoothstep(.955,1.,core));`
           : ''
       }
       `
         : ''
     }
     ${
       id === 'eggplant' && !skin
         ? `
       float rows = 1.-smoothstep(.08,.26,abs(rad-.47));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.45,.23),rows*smoothstep(.65,.83,noise2(vec2(p.x, p.z+p.y)*.65)));
       `
         : ''
     }
     ${
       id.startsWith('winter')
         ? `
       vec3 wp=${id === 'winterWhole' ? 'vec3(p.x,-p.z,p.y)' : 'p'};
       float r=length(wp.xz);
       float pulp=1.-smoothstep(22.,26.,r+noise2(wp.xz*.31)*2.+max(0.,abs(wp.y)-65.)*.73);
       vec3 winter=mix(vec3(.92,.936,.746),vec3(.587,.801,.337),smoothstep(62.,75.,r));
       vec2 grain=vec2(atan(wp.z,wp.x)*2.33+.25*noise2(wp.xz*.22),r*.15);
       grain.x+=.42*floor(grain.y);
       float seed=(1.-smoothstep(.28,.4,length((fract(grain)-.5)*vec2(1.4,.89))))*step(8.,r);
       vec3 fibres=mix(vec3(.72,.65,.39),vec3(.98,.83,.46),seed);
       fibres*=.76+.28*noise2(wp.xz*.47);
       winter=mix(winter,fibres,pulp);
       vec3 rind=vec3(.032,.126,.043)*(.6+.9*noise2(p.xz*.43+p.y*.1))+.085*smoothstep(.57,.9,fleck);
       diffuseColor.rgb=mix(winter,rind,smoothstep(73.,74.5,r));
       ${
         skin && id === 'winterWhole'
           ? `
         diffuseColor.rgb=mix(rind,vec3(.39,.565,.328),.15+.47*noise2(p.xy*.091+p.z*.073)+.14*fleck);
         if(r<5.)diffuseColor.rgb=vec3(.24,.173,.058);`
           : ''
       }`
         : ''
     }
     ${
       id === 'pepper' || id === 'bell'
         ? `
       if(along<.1 || (along<.195 && rad<.4)){
         diffuseColor.rgb = vec3(.132,.235,.018)*(.82+line*.56);
       } else if(along<.47 && rad<.38 && along>.205){
         vec2 seed = vec2(ang*3.3,p.x*.31);
         seed.x += .42*floor(seed.y)+.31*noise2(p.yz*.29);
         float dots = 1.-smoothstep(.31,.45,length(fract(seed)-.5));
         diffuseColor.rgb = mix(vec3(.69,.52,.23),vec3(.99,.89,.64),dots);
       } else {
         float ribs=pow(.5-.5*cos(4.*ang+.18*along),6.);
         float inside=(1.-smoothstep(.63,.82,rad+.125*ribs))*smoothstep(.18,.26,along)*(1.-smoothstep(.85,.98,along));
         diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.89,.79,.381),(.32+.54*ribs)*inside);
       }`
         : ''
     }
    ${
      f.halfOf && skin
        ? `if(vLocal.y<.0001){diffuseColor.rgb=vec3(${new T.Color(f.flesh)
            .toArray()
            .map((v) => v.toFixed(5))
            .join(',')});${inner}}`
        : ''
    }
    ${f.section && skin ? `if(abs(vLocal.x)>${(f.length / 2 - 0.001).toFixed(3)})diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.97,.78),.24);` : ''}
    ${id.endsWith('Panel') && skin ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.69,.32),.35*(1.-smoothstep(28.,36.,length(p.yz))));' : ''}
    `,
      )
  }
  return mat
}
