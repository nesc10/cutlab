import type {Manifold,ManifoldToplevel,Vec3} from 'manifold-3d'

export type Food = {
 id:string; name:string; en:string; category:string; length:number; diameter:number; skin:string; flesh:string
 prep:string; dishes:string[]; cuts:string[]; structure:string
}
export const foods:Food[]=[
 {id:'carrot', name:'胡萝卜', en:'Carrot',category:'根茎类',length:185,diameter:45,skin:'#f16b1d',flesh:'#ff963c',structure:'细端渐尖，中心有较浅的芯。',prep:'刷洗擦干，按需削皮，切去两端。',dishes:['胡萝卜炖牛腩','胡萝卜炒肉片','胡萝卜炒饭'],cuts:['roll','round','bias','diamond','stick','dice']},
 {id:'potato',name:'土豆', en:'Potato',category:'根茎类',length:100,diameter:64,skin:'#c99a60',flesh:'#ffe6a2',structure:'外形不规则，边缘自然带弧度。',prep:'选结实的小土豆，洗净擦干，按需削皮。大个先分半。',dishes:['土豆炖牛腩','香煎土豆片','土豆焖饭'],cuts:['roll','dice','stick','round']},
 {id:'lotus',name:'莲藕', en:'Lotus root',category:'根茎类',length:136,diameter:65,skin:'#d8b085',flesh:'#fff1d1',structure:'纵向气孔贯穿藕节，横切能保留孔环。',prep:'去节，洗净孔中泥沙，擦干表面。',dishes:['莲藕排骨汤','清炒藕片','酸辣藕丁'],cuts:['round','roll','dice']}
]

export const deg=Math.PI/180
export function model(api:ManifoldToplevel,f:Food):Manifold{
 const {Mesh,Manifold:M}=api, {length:L,diameter:D,id}=f
 const r=D/2, vs:number[]=[], tris:number[]=[]
 const N=48, rings=36
 for(let i=0;i<=rings;i++){
  const u=i/rings, t=(1-Math.cos(u*Math.PI))/2
  const x=(t-.5)*L
  for(let j=0;j<N;j++){
   const a=2*Math.PI*j/N
   let radius=r, y=0,z=0, aspect=1
   if(id==='carrot'){
     radius*=Math.pow(1-Math.pow(1-t,32),.36)*Math.pow(1-t,.54)*(.96+.058*Math.sin(9*t)+.017*Math.sin(4*a+7*t)+.01*Math.sin(9*a+t*5)+.012*Math.cos(71*t))
     z=2.2*Math.sin(5*t)
   }else if(id==='potato'){
     radius*=Math.pow(Math.sin(u*Math.PI),.83)*(1+.042*Math.sin(3*a+6*t)+.026*Math.cos(5*a-5*t)+.03*Math.sin(a-11*t))
     y=2*Math.sin(8*t);z=1.5*Math.cos(5*t); aspect=.89
   }else if(id==='lotus'){
     radius*=.89+.1*Math.sin(Math.PI*t)+.019*Math.cos(5*a+2*t)
   }
   vs.push(x,y+radius*aspect*Math.cos(a),z+radius*Math.sin(a))
   const b=i*N+j,c=i*N+(j+1)%N
   if(i<rings)tris.push(b,c,b+N,c,c+N,b+N)
   if(i===0&&j>0&&j<N-1)tris.push(0,j+1,j,rings*N,rings*N+j,rings*N+j+1)
  }
 }
 const mesh=new Mesh({numProp:3,vertProperties:new Float32Array(vs),triVerts:new Uint32Array(tris)})
 mesh.merge()
 let food=new M(mesh)
 function bore(rad:number,offset:Vec3){
   const base=M.cylinder(L+8,rad,rad,24,true),turned=base.rotate(0,90,0), hole=turned.translate(offset)
   const next=food.subtract(hole)
   food.delete();base.delete();turned.delete();hole.delete();food=next
 }
 if(id==='lotus'){
   bore(3.8,[0,0,0])
   for(let j=0;j<8;j++){
     const a=j*Math.PI/4
     bore(5.3+.55*Math.cos(a*3),[0,17.5*Math.cos(a),17.5*Math.sin(a)])
   }
 }
 const original=food.asOriginal()
 food.delete()
 return original
}
