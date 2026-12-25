// @ts-nocheck
export const specs=[
 ['enter',.8,'趴台招呼','进入关卡'],['idle',3,'呼吸待机','正常游玩'],['blink',.2,'双眼眨眼','随机触发'],['ear_twitch',.4,'耳朵抖动','随机触发'],['yawn',2,'哈欠伸懒腰','停手约 10 秒'],['combo',.8,'眯眼扫尾','连成两桌'],['nervous',.6,'紧张下看','只剩一只空碟'],['look',.4,'观察目标','使用提示'],['point',.8,'伸爪指引','找到可靠解法'],['sad',1.2,'捂脸看撤回','无合法操作'],['cheer',1.5,'翻掌欢呼','成功通关'],['wave',1.5,'挥爪告别','第 15 关收档'],
 ['approve',.7,'开心点头','第一笼送到'],
 ['curious',1.4,'歪头张望','等你动手'],
 ['talk',1.2,'招呼说话','可叠加的嘴部轨道'],
 ['point_left',1,'指向左下','左侧目标'],
 ['point_down',1,'指向下方','中间目标'],
 ['point_right',1,'指向右下','右侧目标']
]
export const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
export function sample(name,t,{tx=1,ty=0,undoX=-.82,undoY=.92}={}){
 let b={},keys={Mouth:'SmileMouth'}
 const set=(n,x=0,y=0,a=0,w=1,h=1)=>b[n]=[x,-y,-a,w,h]
 let [R,L]=[1,-1],sides=['R','L'],pi=Math.PI,rad=pi/180
 let F=(...a)=>{let i=2;while(i<a.length&&a[i]<t)i+=2;if(i>=a.length)return a.at(-1);return a[i-1]+(a[i+1]-a[i-1])*smooth((t-a[i-2])/(a[i]-a[i-2]))}
 let ease=(a,c)=>smooth((t-a)/(c-a)),pulse=(a,c,d,e)=>ease(a,c)*(1-ease(d,e))
 let headX=0,headY=0,headA=0,hw=1,hh=1,eye=1,open=0,close=0,wide=0,smile=0,eyex=0,eyey=0,brow=0,arch=0,ear=0,ears=[0,0],bell=0,bow=0,tail=0,tailA=0,whisk=0,bodyY=0,rootY=0,sx=1,sy=1,wink=0,mouth='Laugh',proud=0
 let reach=0,blinkOnly=0,tailX=0,tailY=0;let paws=[[0,0,0,0],[0,0,0,0]]
 switch(name){
 case 'enter':{
  rootY=F(0,393,.286,-6,.365,1,.46,0,.8,0)
  let stretch=pulse(.015,.15,.17,.28),land=pulse(.26,.364,.37,.53)
  sx+=.052*land-.026*stretch;sy+=.035*stretch-.073*land;headY=6*land-3*pulse(.37,.46,.47,.56)
  headA=F(0,4,.26,1,.38,3,.56,-9,.635,-8,.8,0)
  headX=F(0,-10,.26,2,.39,0,.57,10,.8,0)
  wink=pulse(.43,.51,.615,.735);brow=-wink*5;ear=F(0,0,.19,8,.34,-12,.51,6,.8,0)
  bell=F(0,0,.296,7,.44,-11,.614,4,.8,0);bow=F(0,0,.26,-8,.38,12,.515,-6,.655,2,.8,0)
  paws[0]=[-3*stretch,-21*pulse(.08,.2,.21,.27),-7*stretch,0];paws[1]=[3*stretch,-26*pulse(.11,.236,.25,.314),8*stretch,0];break}
 case 'idle':{
  let w=2*pi*t/3,move=(1-Math.cos(w))/2
  headY=-3.2*move;bodyY=-2.45*move;headX=.8*Math.sin(w)*move;headA=.5*Math.sin(w)*move
  hh+=.008*move;hw-=.006*move;bow=-3.1*move+1.4*Math.sin(w)*move;bell=1.7*Math.sin(w)*move;whisk=2.4*move;ears=[-1.4*move,.85*move]
  break}
 case 'blink':close=pulse(0,.07,.097,.2);blinkOnly=close;break
 case 'ear_twitch':ears=[F(0,0,.039,2,.104,-15,.171,5,.249,-2.5,.365,0),F(.108,0,.21,7.8,.285,-3,.4,0)];break
 case 'yawn':{
  let inhale=pulse(.01,.36,.46,.76),stretch=pulse(.28,.81,1.2,1.78),relax=pulse(1.38,1.67,1.69,1.99)
  close=pulse(.05,.51,1.46,1.92);blinkOnly=close*.72;open=pulse(.21,.85,1.075,1.565);mouth='Yawn'
  headA=F(0,0,.33,5,.88,-5,1.2,-5,1.64,3,2,0);headY=-11*stretch+6*relax+6*inhale;bodyY=-4*stretch
  hh+=.028*stretch-.027*relax;hw-=.022*stretch;ear=15*stretch;arch=12*stretch;whisk=-6*stretch;bell=7*Math.sin(2*pi*t)*stretch
  for(let j=0;j<2;j++){let q=pulse(.31+.073*j,.935+.084*j,1.175+j*.066,1.81+j*.085),turn=pulse(.47+j*.077,.958+j*.08,1.13+.07*j,1.62+.081*j);paws[j]=[(j?1:-1)*(69*q-12*Math.sin(pi*q)),-(j?97:116)*q-6*Math.sin(pi*q),(j?1:-1)*(22*q+13*turn),turn]}
  break}
 case 'combo':{
  let pop=F(0,0,.115,-.42,.29,1,.468,.12,.58,.4,.8,0)
  smile=pulse(.03,.17,.48,.7);close=smile;headY=-11*pop;headA=-5*smile;headX=6*smile
  hh+=pop*.013;ear=-6*pop;brow=-5*smile;whisk=5*smile;bell=12*pop;bow=-10*pop
  tail=1;tailA=F(0,-46,.37,9,.8,-46);tailX=F(0,-107,.34,-6,.8,-107);tailY=F(0,-37,.36,-4,.8,-37)
  break}
 case 'nervous':{
  let shock=pulse(0,.104,.376,.595),gaze=pulse(.038,.133,.395,.574)
  headY=-6*shock+15*pulse(.086,.218,.359,.6);headX=F(0,0,.114,-1.5,.173,1.7,.261,-.4,.372,0);wide=shock;eyey=gaze*5.55;eyex=0;arch=19*shock;ear=11*shock;brow=-6*shock
  open=.93*pulse(.04,.183,.34,.582);mouth='Omouth';whisk=-7*shock;bell=shock*7*Math.sin(t*22);break}
 case 'look':{
  let h=F(0,0,.055,-.09,.286,1.06,.4,1),k=ease(.012,.133)
  headX=16*tx*h;headY=(8*ty-1.8)*h;headA=-7.5*tx*h;eyex=tx*10.8*k;eyey=ty*5.6*k
  brow=-3.6*k;ears=[-tx*4*k,-tx*5*k];bell=5*Math.sin(t*pi/.4)*tx;bow=-bell*.75
  paws[tx>=0?1:0]=[7*tx*h,-7*h,6*tx*h,0];break}
 case 'point':{
  let q=F(0,0,.118,0,.381,1,.469,.952,.53,.968,.79,0),look=pulse(.02,.173,.559,.796),raise=pulse(.046,.244,.47,.744);reach=pulse(.16,.368,.543,.716)
  headA=-7*look;headX=14*look;headY=-4*q;eyex=look*10.2;eyey=look*3;brow=-5*look;ear=-4*look
  paws[1]=[101*q-10*raise*(1-q),-36*q-22*raise-10*Math.sin(pi*q),-80*reach-12*raise,0];bell=F(0,0,.32,-6,.52,3,.8,0);bow=-bell;break}
 case 'sad':{
  let hide=pulse(.03,.325,.54,.87),grief=pulse(0,.28,.64,1.1),seek=ease(.79,1.08)
  close=pulse(.071,.259,.623,.834);blinkOnly=close*.97;headY=11*grief+5*seek;headA=4*grief-6*undoX*seek
  headX=13*undoX*seek;eyex=10*undoX*ease(.755,.94);eyey=5.5*undoY*ease(.755,.94);arch=21*grief+12*seek;brow=2*grief;ear=18*grief+5*seek
  mouth='SadMouth';open=pulse(.03,.26,.783,1.187);bell=-5*hide;bow=8*hide;whisk=-6*grief
  for(let j=0;j<2;j++){let q=pulse(.073+j*.036,.329+j*.026,.541+j*.05,.85+j*.055);paws[j]=[(j?-36:40)*q+(j?1:-1)*10*Math.sin(pi*q),(-115+j*-5)*q+q*3*Math.sin((t-j*.028)*23),(j?-1:1)*(39*q+8*q*q),0]}
  break}
 case 'cheer':{
  let spring=F(0,0,.16,-.78,.49,1,.68,-.04,.92,.72,1.15,.31,1.39,-.33,1.5,0)
  close=smile=pulse(.09,.32,1.12,1.422)
  headY=-13*spring;hh+=spring*.027;hw-=spring*.015;headA=2.4*Math.sin(t*10)*smile;brow=-3*smile;ear=-10*spring;whisk=7*smile
  open=pulse(.16,.394,1.05,1.345)*(.96-.07*Math.cos(13*t));bell=14*Math.sin(t*13)*smile;bow=-.64*bell
  for(let j=0;j<2;j++){
   let u=t-j*.05,sign=j?1:-1
   let move=smooth((u-.073)/.318)*(1-smooth((u-1.062)/.331)),flip=smooth((u-.19)/.391)*(1-smooth((u-.966)/.364))
   let y=3.5*pulse(0,.092,.103,.17)-move*(79+23*flip+9*Math.sin((u-.328)*14))+3*pulse(1.36,1.391,1.392,1.45)
   paws[j]=[sign*move*(-19+44*flip),y,sign*move*(21-40*flip+5*Math.sin(14*u)),flip]
  }break}
 case 'wave':{
  let hello=pulse(.018,.373,1.12,1.494),sw=F(.268,0,.405,.97,.61,-.83,.815,.75,1.005,-.6,1.198,0),follow=F(.293,0,.45,1,.667,-.91,.867,.84,1.061,-.58,1.24,0)
  headX=-13*hello;headA=7.8*hello-1.4*sw;headY=-5*hello;bell=-7*hello+4*sw;bow=-bell*.55;ear=-4*hello
  wink=pulse(.36,.51,.8,1);open=.7*pulse(.103,.386,.85,1.19)
  paws[1]=[60*hello+19*sw+13*Math.sin(pi*hello),-113*hello+6*sw+4*sw*sw,13*hello+23*follow,pulse(.115,.388,1.084,1.415)];break}
 }
 set('Root',0,rootY,0,sx,sy);set('Neck',0,bodyY);set('Head',headX,headY,headA,hw,hh)
 set('Bell',0,0,bell);set('Bow',0,0,bow)
 set('Tail',tail?tailX:-107,tail?tailY:-37,tail?tailA:-46,.96,.96)
 for(let j=0;j<2;j++){
 let side=sides[j],sign=j?1:-1
 set('Ear'+side,0,0,sign*ear+ears[j]);set('Whiskers'+side,0,0,-sign*whisk)
 set('Brow'+side,0,brow,sign*arch)
 let shut=Math.max(close,j?0:wink),eyeH=Math.max(.002,1-shut),eyeW=1+.128*wide
 set('Eye'+side,0,0,0,eyeW,1+.18*wide)
 set('Lid'+side,0,shut*(1+blinkOnly*5),0,1-.05*shut,eyeH)
 let focus=eyex===0?0:Math.abs(eyex/10.8),px=eyex+sign*focus*5.6
 set('Iris'+side,px,eyey,0,1-.16*wide-.12*focus,1-.16*wide-.025*focus-.024*Math.abs(eyey))
 let line=Math.max(.003,smooth((shut-.52)/.48))
 set('Smile'+side,0,-13*(1-line)+line*(2+blinkOnly*4),0,.93+.07*line,Math.max(.003,line*(1-.64*blinkOnly)))
 const [x,y,a,roll]=paws[j],length=Math.hypot(x,y),f=Math.round(roll*24),k=Math.sqrt(Math.cos(roll*pi)**2+.38*Math.sin(roll*pi)**2)
 let angle=Math.atan2(x,-y)/rad
 if(length<.03||y>=0&&Math.abs(x)<2)angle=0
 let lift=smooth(length/79),elbowX=sign*lift*(name==='point'?5:11),elbowY=-5*lift
 if(length>2&&y<0)angle=Math.atan2(x-elbowX,elbowY-y)/rad
 if(y>=0&&length<10)angle=0
 set('Arm'+side,elbowX,elbowY,angle,Math.min(.99,.78+length/530,.49+.46*k),Math.max(.025,Math.hypot(x-elbowX,y-elbowY)/108))
 set('Wrist'+side,x,y,a);let s0=f/24,span=u=>Math.hypot(61*Math.cos(pi*u),37*Math.sin(pi*u))*(1-.07*u);set('Paw'+side,0,0,0,(1+.04*roll-.18*j*reach)*span(roll)/span(s0),(1+.018*roll)*(44+12*roll)/(44+12*s0))
 keys['Paw'+side]=(j===1&&reach>.125)?'Reach'+Math.round(reach*4):'Paw'+side+'_'+f
 }
 let kind=mouth==='SadMouth'?'Pout':mouth==='Laugh'?'Grin':'Part'
 let boundary=kind==='Pout'?1.01:kind==='Grin'?.47:mouth==='Omouth'?.47:.29
 if(open>.003&&open<=boundary){
  let phase=open/boundary
  keys.Mouth=kind+Math.max(1,Math.round(6*phase))
  set('Mouth',0,0,0,1-.03*phase,1)
 }else if(open>boundary){keys.Mouth=mouth;set('Mouth',0,0,0,.86+.14*open,.102+.898*open)}
 else set('Mouth',0,0,0,1+.055*smile,1+.17*smile)
 return {b,keys}
}


// x points right, y points down. Supply normalized screen offsets from the cat's eye centre.
export function aim(sk,name,x,y){
 if(!['look','sad'].includes(name)) throw Error('Only look and sad accept targets')
 if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('Expected finite coordinates')
 const norm=Math.max(1,Math.hypot(x,y)),opts={tx:x/norm,ty:y/norm,undoX:x/norm,undoY:y/norm}
 const anim=sk.animations.find(a=>a.name===name)
 if(!anim)throw Error(name)
 const rest=sample('idle',0).b
 const count=Math.round(anim.duration*60)
 const frames=Array.from({length:count+1},(_,i)=>sample(name,i/60,opts).b)
 const names=['Head','IrisR','IrisL','BrowR','BrowL','EarR','EarL','Bell','Bow']
 if(name==='look') names.push('ArmL','ArmR')
 else names.splice(names.indexOf('EarR'),2) // Keep the folded-ear keyframes in sad.
 const tracks=anim.bones.filter(t=>!names.includes(sk.bones[t.bone].name))
 for(let key of names){
  const bone=sk.bones.findIndex(b=>b.name===key)
  if(bone<0)throw Error('Missing Ginger18 bone '+key)
  let row={bone,translate:[],rotate:[],scale:[],shear:[],translateX:[],translateY:[],scaleX:[],scaleY:[],shearX:[],shearY:[],inherit:[]}
  for(let i=0;i<=count;i++){
   let a=frames[i][key],b=rest[key]
   if(key==='ArmL'||key==='ArmR'){
    // The wrist is now a child of the arm. Move only the arm in look.
    const [x,y,r]=frames[i]['Wrist'+key.slice(-1)]
    b=[0,0,0,1,1]
    a=[x,y*.76,r*.8,1+Math.max(0,-y)*.001,1]
   }
   const keyAt=(value)=>({time:i/60,value,curve:'linear'})
   row.translate.push(keyAt([a[0]-b[0],a[1]-b[1]]))
   row.rotate.push(keyAt([a[2]-b[2]]))
   row.scale.push(keyAt([a[3]/b[3],a[4]/b[4]]))
  }
  tracks.push(row)
 }
 anim.bones=tracks
 return anim
}


/** Attach one driver per RigbySkeleton after it has loaded Ginger18.
 * Screen positions use normalized x to the right and y down from the eyes.
 * Game rules decide when to call play, activity and tick.
 */
export class GingerDriver {
  private rig: any
  private busy=0
  private accent=0
  private speech=0
  private stopped=0
  private nextBlink=2.6
  private nextEar=5.3
  private yawned=false
  private finished=false
  constructor(rig: any) {
    if (!specs.every(([name])=>rig?.skeleton?.animations?.some((a:any)=>a.name===name))) throw Error('Load Ginger18 before constructing GingerDriver')
    this.rig=rig
    this.play('idle')
  }
  activity(){this.stopped=0;this.yawned=false}
  stopTalking(){
    if(this.speech>0)this.rig.clearTrack(2)
    this.speech=0
  }
  play(name:string, x?:number, y?:number){
    const row=specs.find(s=>s[0]===name)
    if(!row) throw Error('Unknown Ginger18 action '+name)
    // Speech keys only the mouth. Start the gesture first, then overlay speech.
    if(name==='talk'){
      if(this.finished)return
      if(typeof this.rig.clearTrack==='function'){
        this.rig.setAnimation(2,name,false,0)
        this.speech=Number(row[1])
        return
      }
      // A single track cannot overlay a gesture. Keep the gesture if busy.
      if(this.busy>0)return
    }
    if(this.accent>0){this.rig.clearTrack(1);this.accent=0}
    if((name==='blink'||name==='ear_twitch')&&!this.finished&&!this.busy&&typeof this.rig.clearTrack==='function'){
      this.rig.setAnimation(1,name,false,0)
      this.accent=Number(row[1])
      return
    }
    this.stopTalking()
    if(name==='look'||name==='sad'){
      aim(this.rig.skeleton,name,x??(name==='look'?1:-.82),y??(name==='look'?0:.92))
    }
    this.finished=name==='wave'
    if(name==='enter'||name==='wave')this.activity()
    const idle=name==='idle'
    const hold=name==='look'?.35:name==='sad'?.22:0
    const mix=name==='enter'?0:.045
    this.rig.setAnimation(0,name,idle,mix)
    this.busy=idle?0:Number(row[1])+hold+.12
    if(!idle&&!this.finished) this.rig.addAnimation(0,'idle',true,.12,Number(row[1])+hold)
  }
  tick(dt:number){
    if(this.finished||!Number.isFinite(dt)||dt<=0)return
    this.stopped+=dt
    this.busy=Math.max(0,this.busy-dt)
    this.nextBlink-=dt;this.nextEar-=dt
    if(this.accent>0){
      this.accent=Math.max(0,this.accent-dt)
      if(!this.accent)this.rig.clearTrack(1)
    }
    if(this.speech>0){
      if(dt>=this.speech)this.stopTalking()
      else this.speech-=dt
    }
    if(this.busy>0||this.accent>0||this.speech>0)return
    if(!this.yawned&&this.stopped>=10){
      this.yawned=true;this.play('yawn')
    }else if(this.nextBlink<=0){
      this.nextBlink=2.3+Math.random()*3.6;this.play('blink')
    }else if(this.nextEar<=0){
      this.nextEar=4.7+Math.random()*5.5;this.play('ear_twitch')
    }
  }
}
