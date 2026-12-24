import type {ManifoldToplevel,Manifold,Vec3,Box} from 'manifold-3d'
import {model,deg,type Food} from './produce.ts'

export type Piece={vertices:Float32Array;indices:Uint32Array;skinStart:number;skinEnd:number;volume:number;box:Box;genus:number}
export type Action={angle:number;roll:number;at:number;label:string;tip:string;pitch?:number}
export type Stroke=Action & {normal:Vec3;offset:number;before:number[];plus:number[];minus:number[];saved:number[];removed:number[];start:number;end:number;parents:[number,number,number][]}
export type Lesson={pieces:Piece[];strokes:Stroke[];results:number[];duration:number;waste:number[]}
export type Manual={angle:number;turn:number;at:number}
export const intro=2.4
export function plane(angle:number,roll:number,at:number){
 const a=angle*deg,b=roll*deg
 const normal:Vec3=[Math.sin(a),-Math.cos(a)*Math.sin(b),-Math.cos(a)*Math.cos(b)]
 return {normal,offset:at*(angle===0?1:Math.sin(a))}
}

export function buildLesson(api:ManifoldToplevel,f:Food,cut:string,manual?:Manual[]):Lesson{
 const pieces:Piece[]=[], strokes:Stroke[]=[],waste:number[]=[],done:number[]=[]
 const solids=new Map<number,Manifold>()
 const source=model(api,f),skin=source.originalID()
 function register(s:Manifold){
   const data=s.getMesh(),run=data.runOriginalID.indexOf(skin)
   const id=pieces.length
   pieces.push({vertices:data.vertProperties,indices:data.triVerts,skinStart:data.runIndex[run]??0,skinEnd:data.runIndex[run+1]??0,volume:s.volume(),box:s.boundingBox(),genus:s.genus()})
   solids.set(id,s)
   return id
 }
 let active=[register(source)],time=intro,roll=0
 const L=f.length/2,R=f.diameter/2
 type Keep='both'|'minus'|'plus'|'save'
 function split(action:Action,keep:Keep='both'){
   const {normal,offset}=plane(action.angle,action.roll,action.at)
   const before=active,plus:number[]=[],minus:number[]=[],parents:Stroke['parents']=[]
   for(const index of before){
     const s=solids.get(index)!
     const [p,m]=s.splitByPlane(normal,offset)
     if(p.volume()<.001||m.volume()<.001){
       ;(p.volume()>m.volume()?plus:minus).push(index)
     }else{
       const a=register(p),b=register(m)
       parents.push([index,a,b]);plus.push(a);minus.push(b)
       s.delete();solids.delete(index)
       continue
     }
     p.delete();m.delete()
   }
   if(!parents.length)return false
   active=keep==='both'?[...plus,...minus]:keep==='plus'?plus:minus
   const removed=keep==='plus'?minus:keep==='minus'?plus:[]
   const saved=keep==='save'?plus:[]
   waste.push(...removed);done.push(...saved)
   const start=time
   time+=action.roll!==roll?3.6:strokes.length<3?2.7:1.82
   strokes.push({...action,normal,offset,before,plus,minus,parents,saved,removed,start,end:time})
   roll=action.roll
   return true
 }
 function cross(at:number,angle:number,label:string,tip:string,keep:Keep='both',pitch?:number){
   return split({angle,roll,at,label,tip,pitch},keep)
 }
 function along(at:number,rotation:number,label:string,tip:string,keep:Keep='both',pitch?:number){
   return split({angle:0,roll:rotation,at,label,tip,pitch},keep)
 }
 function series(radius:number,step:number,rotation:number,label:string,tip:string){
   for(let at=Math.floor((radius-1)/step)*step;at>=-radius+1;at-=step){
     if(rotation===-1)cross(at,90,label,tip,'both',step)
     else along(at,rotation,label,tip,'both',step)
   }
 }
 try{
 if(manual){
   for(const m of manual){
     if(!split({angle:m.angle,roll:roll+m.turn,at:m.at,label:'实验切割',tip:'只滚动剩余食材，观察相邻切面的交线。'},'save'))throw Error('切割面没有穿过余料，请调整落刀位置。')
   }
 }else if(cut==='roll'){
   let hi=L,lo=-L
   if(f.id==='carrot'){
     hi-=13;lo+=6
     cross(lo,90,'切去根蒂','先切掉带叶的一端，留出干净的切面。','plus')
     cross(hi,90,'修去细尖','薄薄切去尖端，避免细尖在炖煮时过早变软。','minus')
   }
   const count=Math.max(4,Math.round(pieces[active[0]].volume/22000))
   for(let i=1;i<count;i++){
     if(i>1)roll+=90
     const {normal}=plane(45,roll,0)
     const rem=solids.get(active[0])!,target=rem.volume()/(count-i+1)
     let a=lo-R,b=hi+R
     for(let j=0;j<11;j++){
       const mid=(a+b)/2,part=rem.trimByPlane(normal,mid*normal[0])
       if(part.volume()>target)a=mid
       else b=mid
       part.delete()
     }
     const at=(a+b)/2
     cross(at,45,i===1?'斜切第一块':i===count-1?'分匀最后两块':'滚动后再斜切',i===1?'从右端斜切，刀身竖直。细的一端多留一点长度。':'抬刀后滚动余料，参考上一刀的切面调整落点，尽量让两块体积接近。','save',hi-at)
     hi=at
   }
 }else if(cut==='diamond'){
    const d=Math.min(14,L*.22)
    cross(d,52,'斜切取段','两刀保持平行，先留出一个斜段。','minus')
    cross(-d,52,'取出斜段','两端另留，继续处理中央这段。','plus')
    series(R,4,90,'翻稳切片','将斜段转四分之一圈，沿长轴切薄片，观察平行四边形。')
 }else if(['dice','stick'].includes(cut)){
    const size=cut==='dice'?14:9
    series(R,size,0,'纵切厚片','沿长轴切出等厚的片，留意弧形边料。')
    series(R,size,90,'转向切条','把片放平并排齐，沿长轴按相同宽度切条。')
    if(cut==='dice')series(L,size,-1,'横切成丁','刀刃与长条垂直，按条宽等距横切。')
 }else{
    const a=cut==='bias'?52:90
    const pitch=7
    for(let at=L-pitch;at>-L+1;at-=pitch)cross(at,a,'等距切片','每刀保持平行，向左移动相同距离。','both',pitch)
 }
 return {pieces,strokes,results:[...done,...active],duration:time+2,waste}
 }finally{for(const s of solids.values())s.delete()}
}
