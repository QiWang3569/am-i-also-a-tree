// 图纸坐标下的巨木和夜林。每片林地独立采样，植被由步道、玻璃和墙体的净距限幅。
window.growGalleries=function(env){
  'use strict';
  const {V,offset,radial,Batch,elm,night,material,shadow,block,leaf,tone,blend,
    routeNear,W1,W2,entrance,hiddenInPlan}=env;
  const {min,max,hypot,cos,sin,PI,exp,pow,abs}=Math, TAU=2*PI;
  let state=176356;
  const pick=(a=0,b=1)=>a+(b-a)*((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
  const clamp=t=>max(0,min(1,t));
  const distance=(x,z)=>min(routeNear(x,z).d,W1.near(x,z).d-W1.half,W2.near(x,z).d-W2.half);
  const dayBeds=(x,z)=>min(routeNear(x,z).d,-entrance.N(x,z),x-5.17,z-.872,max(abs(x-9.195)-.36,abs(z-1.043)-.31),
    10.06-x+2.18*clamp((4.9-z)/2.23),7.59-z);
  const nightBeds=(x,z)=>min(distance(x,z),8.40-z,z-.51,x-22.63,30.8-x,
    max(x-23.26,z-3.28),max(27.47-x,z-2.55),hypot(x-24.72,z-1.65)-.66,
    hypot(x-23.55,z-1.63)-.98,
    max(abs(x-23.57)-.34,abs(z-2.99)-.49),max(abs(x-25.42)-.62,abs(z-.855)-.33));
  // 由下向上连续收束的板根。沿每条放射线测量可用的根幅，纹理周向坐标不跨缝。
  const bark=new Batch(elm,3,'山榆 · 连续板根'),cut=new Batch(elm,6,'年轮 · 心材与边材');
  const center=V(9.11,.013,4.55),edge=[],n=288;
  const ridges=Array.from({length:11},(_,i)=>[TAU*(i+pick(-.16,.16))/11,pick(.64,1),pick(34,69)]);
  const limit=Array.from({length:n},(_,i)=>{
    const a=i*TAU/n;
    let r=1.94;
    for(;r>1.32;r-=.026){
      const p=offset(center,a,r);
      if(routeNear(p.x,p.z).d>.115 && entrance.N(p.x,p.z)<-.12)break;
    }
    return r
  });
  // 主干与顶盖共用屋面标高。顶盖只用作揭顶俯视时的树干剖面。
  const topY=env.H-.002;
  function trunkPt(u,t){
    const a=u*TAU, bend=a+.118*sin(5*t+2*a)+.068*t, k=Math.round(u*n)%n;
    let rib=0;
    for(const [b,f,w] of ridges)rib+=f*exp((cos(bend-b)-1)*w);
    const fold=(.052*cos(7*bend)+.024*sin(19*bend+t)+.014*cos(36*bend-3*t)+.007*sin(81*a+4*t));
    const stem=1.16-.407*t+.128*t**6+.043*cos(4*a)+fold;
    const foot=(limit[k]-stem)*(.26+.74*min(1,rib))*pow(1-t,.94)*exp(-4.7*t);
    const p=offset(center,a,stem+foot,(topY-center.y)*t);
    p.x+=.096*sin(t*5.5); p.z+=.087*t;
    p.st=[6*u+.025*sin(a*5+t*2),2.16*t-.08*foot]; p.rib=rib;
    return p;
  }
  bark.grid(n,60,(u,v)=>{
    const p=trunkPt(u,v**1.55);
    if(v===1)edge.push(p);
    return p
  },(u,t,p)=>tone(blend(0x826153,0xcd9e79,clamp(.66*t+.41*p.rib)),.71+.18*t+.17*sin(16*PI*u+4*t)+.16*p.rib));
  const heart=V(9.04,topY,4.63);
  cut.grid(n,10,(u,t)=>heart.clone().lerp(edge[Math.round(n*u)],t),0xc69562);
  cut.finish(material(`
    void main(){
      #include <clipping_planes_fragment>
      float a=uv0.x*6.283185,r=uv0.y;
      float s=r*(1.+.017*sin(3.*a+r*2.)+.01*sin(9.*a-3.*r))+.012*sin(r*24.);
      float b=sin(157.*s);
      float line=pow(.5+.5*b,4.)*(1.-smoothstep(.16,1.,distance(cameraPosition,P*planScale+baseOffset)*.011));
      vec3 wood=mix(vec3(.70,.45,.27),vec3(.96,.804,.562),.24+.52*r+.13*sin(31.*s))-.162*line;
      wood=mix(wood,vec3(.32,.181,.142),smoothstep(.91,.95,r));
      gl_FragColor=vec4(wood,1.);
    }`));
  bark.finish();block(center.x,center.z,1.206);
  for(let i=0;i<56;i++){
    const p=trunkPt(i/56,.016);
    if(i%2===0)block(p.x*.84+center.x*.16,p.z*.84+center.z*.16,.124);
  }
  const fan=new Batch(elm,6,'巨榆 · 层孔菌与浅边'),ivy=new Batch(elm,4,'攀缘心叶');
  for(const [a,h] of [[3.84,.36],[3.24,.55],[5.35,.31],[5.92,.58],[2.74,.76]]){
    for(let i=0;i<5;i++){
      const b=a+.11*sin(5*i),p=trunkPt(b/TAU,h+i*.046),r=pick(.096,.228);
      fan.grid(18,7,(u,t)=>offset(p,b+(u-.5)*3.54,t*r,r*(.45*t-.36*t*t+.053*sin(21*u)*t)),
        (u,t)=>blend(0x99583b,0xf4d39f,clamp((t-.69)*3+.124*sin(23*t))))
    }
    const path=t=>trunkPt((a+.24+.058*sin(7*t))/TAU,.05+.56*t);
    ivy.tube(Array.from({length:18},(_,i)=>path(i/17)),[.013,.004],0x84a73c,4,22);
    for(let i=0;i<14;i++)leaf(ivy,path(i/15),a+(i%2?1:-1)*1.1,.182,-.20,.131,.049,tone(0x80a435,pick(.67,1.12)));
  }
  fan.finish();ivy.finish();
  // 枝杈从主干内侧起笔，上扬到顶棚下。玻璃一侧收短，给门楣留下空间。
  const arms=new Batch(env.ceiling,3,'巨榆 · 高枝分叉'),crown=new Batch(env.ceiling,4,'巨榆 · 伞冠');
  for(const [a,y,length] of [[3.14,1.81,2.34],[3.94,2.01,3.1],[4.69,1.57,3.04],[5.48,1.93,2.79],[.36,1.72,1.66],[1.3,2.21,2.03],[2.29,2.06,1.51]]){
    const along=t=>offset(center,a+.102*sin(t*5),.53+t*(length-.53),y+(3.53-y)*(.63*t+.37*pow(t,.56)));
    const wood=tone(0xa77d60,pick(.84,1.1));
    arms.tube([along(0),along(.18),along(.43),along(.68),along(1)],[.408,.346,.235,.16,.045],wood,16,20,.11);
    for(let j=0;j<4;j++){
      const f=.37+.17*j,b=a+(j%2?1:-1)*pick(.64,1.22),r=min(.98,length*.34);
      const q=along(f),tip=offset(q,b,r,3.59-q.y+.12*sin(a+j));
      arms.tube([q,offset(q,b+.19,.45*r,.33*(tip.y-q.y)),tip],[.148-.018*j,.076,.009],wood,8,9,.116);
      for(let k=0;k<8;k++){
        const dir=b+k*2.399,p=tip.clone().lerp(q,.091*k);
        const L=pick(.44,.92);
        if(entrance.N(p.x+L*cos(dir),p.z+L*sin(dir))>-.34)continue;
        leaf(crown,p,dir,L,-pick(.21,.75),L*.32,.182,tone(k%3?0x659637:0x96b447,pick(.76,1.19)),false,.4*sin(dir))
      }
    }
  }
  arms.finish();crown.finish();
  // 银脉蕨、带卷芽的嫩枝、带掌状侧脉的阔叶与着生兰。
  function understory(g,isNight){
    const moss=new Batch(g,0,'林床 · 丛生苔丘'),shade=new Batch(g,4,'银脉蕨与阔叶'),
      detail=new Batch(g,4,'卷芽与披针叶'),bells=new Batch(g,5,'林兰与垂花'),
      stems=new Batch(g,0,'林兰 · 花葶'),small=new Batch(g,7,'花心');
    const d=isNight?nightBeds:dayBeds;
    function bank(p,r){
      const v=pick(.71,1.21);
      const paint=tone(isNight?0x3e674e:0x758736,v);
      moss.grid(14,5,(u,t)=>{
        const a=u*TAU,sz=r*t*(.89+.069*cos(5*a)+.041*sin(7*a));
        const q=offset(p,a,sz);q.y=.014+r*.26*(1-t*t)*(.92+.132*cos(a*4+t));return q
      },(u,t)=>tone(paint,1.11-.65*t*t+.08*sin(u*TAU*4)));
      if(isNight)shadow(p.x,p.z,r*1.37,r*1.4,.59);
    }
    function fern(p,a,L,c){
      const up=pick(.28,.68)*(isNight?1:1.98),arch=pick(.23,.47)*(isNight?1:1.64);
      const frond=t=>offset(p,a,t*L,(up*t+arch*sin(PI*t*.92))*L);
      stems.tube([p,frond(.3),frond(.69),frond(1)],[.009,.005,.002,.0002],tone(c,1.28),4,7);
      for(let j=1;j<12;j++){
        const t=j/12,h=L*(.065+.177*sin(PI*t**.69));
        for(const side of [-1,1]){
          const f=t+.022*side,dl=pick(.81,1.07)*h;
          leaf(detail,frond(f),a+side*(1.34-.68*t),dl,dl*(.32-.57*t),dl*.151,dl*.116,
            tone(c,pick(.81,1.18)*(.84+.33*t)),false,side*.34)
        }
      }
    }
    function fiddle(p,a,L){
      const knot=t=>{
        const b=TAU*t*1.23,r=L*(.123-.108*t);
        return offset(p,a,.13*L-cos(b)*r,.95*L+r*sin(b))
      };
      const path=[p,offset(p,a,-.05*L,.47*L),...Array.from({length:14},(_,i)=>knot(i/13))];
      detail.tube(path,[.014,.011,.009,.005],0xb1c862,5,20);
    }
    function orchid(p,a,size){
      const H=size*pick(.92,1.41);
      const at=t=>offset(p,a,.5*size*t*t,H*t);
      stems.tube([p,at(.5),at(.83),at(1)],[.009,.005,.002],0x74873f,5);
      const color=pick()>.49?0xffc3f2:0xcc91f3;
      for(let i=0;i<5;i++){
        const q=at(.55+i*.11),s=size*(.105-.007*i),b=a+2.39*i;
        for(let j=0;j<5;j++){
          const theta=j*TAU/5;
          bells.grid(2,4,(u,t)=>{
            const w=sin(PI*t)*(.48+.12*t)*(2*u-1);
            const y=s*(cos(theta)*t+sin(theta)*w);
            return offset(offset(q,b,s*(.5*t*t+.15*sin(PI*t)),y),b+PI*.5,s*(sin(theta)*t-cos(theta)*w));
          },(u,t)=>blend(0x982893,color,t))
        }
        small.ell(offset(q,b,.14*s),s*.26,s*.23,s*.26,0xffcc46,5);
      }
    }
    function clump(p,r,style){
      const a=pick(0,TAU),c=tone(isNight?(pick()<.46?0x568e66:0x3b8c84):(pick()<.48?0x698638:0x98b73e),pick(.71,1.15));
      if(style===0){
        for(let i=0;i<4;i++)fern(p,a+i*2.4,r*pick(.51,.85),tone(c,pick(.76,1.31)));
        if(r>.34)fiddle(p,a,r*(isNight?1:2.22));
      }else{
        for(let j=0;j<9;j++){
          const f=j/9,l=r*pick(.32,.86);
          leaf(detail,p,a+2.4*j,l,(.96-f*.76)*r*(isNight?1:1.77),.16*l,.21*r,tone(c,pick(.72,1.2)),false,pick(-.6,.6))
        }
        if(style===2)orchid(p,a,r*(isNight?1.44:2.26));
      }
    }
    const count=isNight?695:785,prior=[];
    for(let i=0;i<count;i++){
      const x=isNight?pick(22.76,30.75):pick(5.19,11.88),z=isNight?pick(.46,8.46):pick(.47,7.19);
      const room=d(x,z);if(room<.154)continue;
      if(isNight){
        if(figures.some(([xx,zz])=>hypot(x-xx,z-zz)<.51))continue;
      }else if(hypot(x-9.11,z-4.55)<1.562 || (x>10.4&&z>4.2))continue;
      const r=min(room-.052,pick(.17,.54));if(r<.112||prior.some(q=>hypot(q.x-x,q.z-z)<.41*r+.32*q.r))continue;
      const p=V(x,.043,z);prior.push({x,z,r});
      bank(p,r);
      clump(p,r,r>.255&&i%3===0?0:(r>.22&&i%7===1?2:1));
    }
    if(!isNight){
      // 盛开的高大卷叶。低处在种植池内竖起，越过人头再朝路心舒展。
      for(const [x,z,h,reach,dir] of [[5.59,4.39,3.61,1.94,-.35],[5.62,3.26,3.21,1.54,0],[5.64,1.6,3.41,1.81,.43],
        [6.19,1.095,3.06,1.54,1.17],[7.37,1.045,3.73,2.27,1.46],[9.46,1.075,2.94,1.7,1.58],
        [10.22,1.05,3.66,2.24,1.69],[11.72,1.195,3.44,1.91,1.68],
        [8.38,6.17,3.55,1.43,-.93],[9.53,6.39,3.25,1.57,-.21],[10.74,2.67,3.51,1.72,-.7],
        [8.23,1.053,2.75,1.84,1.11],[10.94,1.06,3.31,2.05,1.32],[6.01,2.34,2.52,1.7,.35]]){
        const p=V(x,.051,z),space=dayBeds(x,z);
        if(space<.105)continue;
        block(x,z,.086);
        for(let j=0;j<8;j++){
          const fan=j%2?1:-1,a=dir+fan*.25*j+pick(-.117,.117);
          const ht=h*(1-.057*j)*pick(.91,1.01),width=pick(.386,.583)*(1-.036*j);
          let len=reach*pick(.79,1.11)*(1-.048*j);
          // 仅叶尖可以向路径一侧伸出，避开斜玻璃与南墙。
          while(len>.15 && (entrance.N(x+len*cos(a),z+len*sin(a))>-.38||z+len*sin(a)<.945||x+len*cos(a)<5.19))len*=.79;
          const c=tone([0x94b942,0x578b36,0x77a539,0x396d32][j%4],pick(.81,1.14));
          const mid=t=>offset(p,a,len*pow(t,2.76),ht*(.544*t+.645*sin(PI*t*.884)));
          const blade=(w,t)=>{
            const v=mid(t),q=pow(max(0,sin(t*PI)),.8)*(.95+.044*sin(43*t+j));
            const edge=width*w*q*min(1.,(space-.034)/width+max(0.,t*ht-.45)*1.04);
            // 在南墙和斜玻璃附近把叶缘向内卷起，整片叶沿墙生长。
            const u=offset(v,a+PI/2,edge,width*(.22*w+.24*w*w)*sin(t*PI));
            if(u.z<.896){u.y+=.68*(.896-u.z);u.z=.896+(v.z-.896)*.043}
            if(u.x<5.143){u.y+=.73*(5.143-u.x);u.x=5.143+(v.x-5.143)*.041}
            if(z>5.97){
              const wall=6.099+max(0,u.x-7.95)*.34;
              if(u.z>wall){u.y+=.42*(u.z-wall);u.z=wall-.024*abs(w)}
            }
            const over=entrance.N(u.x,u.z)+.072;
            if(over>0){u.x+=.751*over;u.z-=.674*over;u.y+=.57*over}
            return u;
          };
          shade.grid(8,21,(u,t)=>blade(2*u-1,t),(u,t)=>tone(c,.62+.43*t+.18*cos(PI*(u-.5))));
          const v=blend(c,0xffffa1,.295);
          shade.tube(Array.from({length:15},(_,i)=>mid(i/14)),[.028,.021,.012,.0004],v,5,27);
          for(let k=1;k<8;k++)for(const side of [-1,1]){
            const t=k*.1;shade.tube(Array.from({length:5},(_,i)=>blade(.225*side*i,t+.035*i)),[.005,.003,.0004],v,3,5)
          }
        }
      }
    }
    // 在根盘外缘与蕈林交界处加入横向展开的银脉蕨，侧羽片从卷茎交错长出。
    if(!isNight){
      for(const [x,z,h,a] of [[5.68,3.79,1.86,.28],[5.58,2.25,1.7,.11],[7.69,3.12,1.38,1.01],
        [8.94,2.53,1.04,.97],[9.92,2.47,1.71,.63],[11.66,1.23,2.33,1.96],
        [12.18,1.96,2.52,1.79],[12.52,2.58,2.89,1.84],[12.56,3.58,2.18,2.04],
        [11.24,3.79,1.69,3.41],[9.78,6.14,1.44,4.31]]){
        const room=routeNear(x,z).d;
        if(room<.151)continue;
        const root=V(x,.053,z);
        for(let j=0;j<6;j++){
          const dir=a+(j%2?1:-1)*.36*j,H=h*(1-.114*j);
          let L=(.86+.082*j)*min(1.44,room+H*.48);
          const pos=t=>offset(root,dir,L*pow(t,2.43),H*(.58*t+.65*sin(PI*.88*t)));
          // 包括下垂末端在内，整段茎低于 2.6 m 的部分都不越过路缘。
          for(let k=1;k<=18;k++){
            let q=pos(k/18);
            while(L>.04&&((q.y<1.31&&routeNear(q.x,q.z).d<.059)||q.z<.918||q.x>12.64||q.x<5.16)){
              L*=.81;q=pos(k/18);
            }
          }
          const color=tone(j%2?0x739539:0x90ac37,pick(.76,1.16));
          stems.tube(Array.from({length:11},(_,k)=>pos(k*.1)),[.019,.011,.008,.001],blend(color,0xeed689,.49),5,18);
          for(let k=1;k<15;k++)for(const side of [-1,1]){
            const t=.14+.057*k+.014*side,u=pos(t);
            let span=.29*H*pow(sin(t*PI),.79);
            const b=dir+side*(1.39-.61*t);
            if(u.y<1.43)span=min(span,(routeNear(u.x,u.z).d-.057)*.87);
            if(span<.047)continue;
            const tip=offset(u,b,span);
            if(tip.z<.91||tip.x>12.64||tip.x<5.16||entrance.N(tip.x,tip.z)>-.099)continue;
            leaf(detail,u,b,span,span*(.72-.87*t),.159*span,.14*span,tone(color,pick(.83,1.17)*(.69+.51*t)),false,side*.36)
          }
        }
      }
    }
    if(!isNight){
      // 弯道只剩一窄条种植带，攀藤沿弧墙向上，心形叶面在头顶舒展。
      const creeper=new Batch(g,4,'弧墙 · 攀援巨叶');
      for(let k=0;k<11;k++){
        const z=1.48+k*.178,x=12.748-.032*sin(k*5.51);
        const len=routeNear(x,z).d>.139?3.57+.35*cos(2.45*k):2.12+.16*sin(1.43*k);
        const stem=t=>V(x-.029*sin(t*13+k)+.012*cos(7*t),3.978-t*len,z+.06*sin(7*t+3*k));
        stems.tube(Array.from({length:17},(_,j)=>stem(j/16)),[.023,.015,.011,.006],0x618038,5,20);
        for(let j=1;j<12;j++){
          const t=(j+.26*sin(k*14.7+j*8.3))/12,p=stem(t),side=(j%2)*2-1,bend=.58*sin(k*2.384+j);
          const gap=routeNear(p.x,p.z).d;
          const reach=p.y>2.39?pick(.41,1.04):p.y>1.94?.36:Math.min(.235,.423*gap);
          if(reach<.078)continue;
          const w=min(.389,.38*reach+.122,(p.z-.963)*.644,(3.399-p.z)*.644)*pick(.69,1),h=min(.85,(reach*.65+.17)*pick(.77,1.03),p.y*.88);
          const axis=v=>V(p.x-reach*(.24*v+.76*sin(PI*.57*v)),p.y-h*v+.124*sin(v*PI),p.z+v*side*w*.625);
          const c=tone(k%3?0x487736:0x88a334,pick(.58,1.08));
          creeper.grid(6,10,(u,v)=>{
            const q=axis(v),d=2*u-1,lobe=pow(sin(PI*pow(v,.721)),.71);
            q.z+=w*d*lobe;
            q.x+=.11*reach*d*d*lobe;
            q.y+=w*(bend*d+.31*d*d-.139*sin(6*v+2*d))*lobe;
            return q;
          },(u,v)=>tone(c,.68+.395*v+.11*cos(PI*(u-.5))));
          creeper.tube(Array.from({length:10},(_,m)=>axis(m/9)),[.012,.007,.001],blend(c,0xe9e891,.475),4,10);
        }
      }
      hiddenInPlan.push(creeper.finish());
    }
    // 在书托与短墙脚下收边。蕨叶高度低于画框底边，向种植池内倾。
    const clumps=isNight?
      [[23.39,2.52,.26],[23.44,2.97,.30],[23.66,3.36,.33],[23.51,3.24,.29],[23.79,2.756,.19],
       [24.84,.99,.27],[25.09,.965,.18],[25.84,.97,.21],[26.04,1.0,.32]]:
      [[8.72,.983,.213],[8.865,1.052,.158],[9.067,.962,.115],[9.319,1.038,.134],
       [9.572,1.038,.217],[9.785,1.05,.321],[10.03,1.016,.25]];
    for(const [x,z,r] of clumps){
      const p=V(x,.041,z);
      bank(p,r*.73);
      for(let j=0;j<12;j++){
        const a=j*2.399,sz=r*pick(.64,1.23);
        fern(p,a,sz,blend(isNight?0x326248:0x46702d,isNight?0x8ba445:0xa5c254,pick()));
        if(j%6===0)fiddle(p,a+.12,sz*.86)
      }
    }
    for(const b of [moss,stems,detail,bells,small])b.finish();
    if(shade.pos.length)hiddenInPlan.push(shade.finish());
  }
  const figures=[[24.57,4.90],[27.06,5.68],[27.22,3.71],[29.20,4.88]];
  understory(elm,false);
  understory(night,true);
  // 夜林用草岛和路径之间的距离决定根径。分枝在净高以上才展开，栈道上方也留出空隙。
  state=27981;
  const wood=new Batch(night,3,'夜林 · 边缘起伏的树皮'),canopy=new Batch(night,4,'夜林 · 复叶与枝梢'),
        lantern=new Batch(night,9,'林下灯芯'),vine=new Batch(night,4,'垂藤'),pollen=new Batch(night,5,'串花');
  for(const [x,z,h,r] of [
    [23.2,7.44,3.62,.186],[22.9,6.06,2.96,.118],[24.84,6.12,3.33,.126],
    [25.26,5.69,2.86,.084],[24.32,4.17,3.45,.149],[23.91,3.34,3.19,.124],
    [23.52,.96,3.32,.138],[25.78,.89,3.02,.078],[26.84,1.08,3.68,.124],
    [26.48,3.09,3.36,.131],[26.83,4.55,3.12,.107],[27.64,6.21,3.37,.152],
    [27.05,7.68,3.45,.147],[28.34,7.89,3.07,.098],[29.15,3.75,3.06,.086],
    [29.86,5.99,3.68,.179],[30.48,4.97,2.68,.092]
  ]){
    const room=nightBeds(x,z);
    if(room<r*1.5+.052)continue;
    const p=V(x,.025,z),a=pick(0,TAU),tip=offset(p,a,.19,h),base=offset(p,a+.71,.092,h*.56);
    const col=tone(0x94705d,pick(.73,1.1));
    wood.tube([p,offset(p,a,.025,h*.132),base,tip],[r*1.39,r*.91,r*.63,r*.048],col,14,12,.11);
    shadow(x,z,.87,.79,.78);block(x,z,1.4*r);
    const spread=min(.56,room-.044);
    for(let j=0;j<7;j++){
      const b=j*2.4+a;
      wood.tube([offset(p,b,.03,r*4.33),offset(p,b,r*.84,r*1.35),offset(p,b+.1,spread*.68,.053),offset(p,b+.34,spread,-.026)],
        [r*.55,r*.63,r*.38,.002],tone(col,.86),7,7,.066);
    }
    for(let j=0;j<9;j++){
      const b=j*2.4+a,t=(j+.4)/10;
      const start=base.clone().lerp(tip,t*.92-.08);
      const branchReach=min(room+.14,1.18)*pick(.71,.98);
      const end=offset(start,b,branchReach*(1-.29*t),pick(.29,.62));
      const mid=start.clone().lerp(end,.46);mid.y-=.124;
      wood.tube([start,mid,end],[r*.48,r*.235,.011],col,7,5,.066);
      const c=pick()<.48?0x417960:0x659647;
      for(let k=-1;k<2;k++){
        const branch=offset(end,b+1.37*k,.24,.083);
        wood.tube([mid,branch],[.025,.003],col,4,2);
        for(let l=0;l<9;l++){
          const q=offset(branch,l*2.4,.24*pick(),pick(-.127,.121));
          const co=tone(c,pick(.72,1.28));
          leaf(canopy,q,b+4*l,pick(.15,.335),pick(-.151,.137),.093,.053,co);
          leaf(canopy,q,b+4*l+2.13,.167,.061,.064,.085,tone(co,.82));
        }
      }
      if(j===1 || j===4){
        const f=pick(.39,.76);
        const tail=t=>offset(end,b+sin(t*6)*.44,.18*t,-t*f);
        vine.tube([end,tail(.38),tail(.67),tail(1)],[.008,.003],0x668950,4,8);
        for(let k=0;k<10;k++){
          const q=tail(.09*(k+1)),m=b+k*2.4;
          leaf(vine,q,m,.087,-.072,.034,.03,0x72985c);
          if(k>1)pollen.ell(offset(q,m+.83,.035,-.059),.034,.063,.043,tone(0xcc92ea,pick(.72,1.12)),5,m,.34)
        }
      }
    }
    const closest=routeNear(x,z);
    const lamp=offset(p,Math.atan2(closest.qz-z,closest.qx-x),max(.12,spread-.065),.086);
    lantern.ell(lamp,.041,.026,.041,0xffd983,7);
  }
  for(const b of [wood,canopy,lantern,vine,pollen]){
    for(let i=0;i<b.pos.length;i+=3){
      const x=b.pos[i],z=b.pos[i+2];
      b.pos[i]=max(22.51,min(x,30.92));
      b.pos[i+2]=max(.47,min(8.44,z));
      b.pos[i+1]=min(3.93,b.pos[i+1]);
      if(b.pos[i+1]>1.21 && x>28.05 && (!env.laneClear(x,z,.08))){
        b.pos[i+1]=max(2.45,b.pos[i+1]);
      }
    }
    b.finish()
  }
  // 篝火内侧留给座席和通行，后侧窄带用冷色叶丛和绣线菊承接远景。
  const bank=new Batch(night,4,'篝火后方蕨带'),lilac=new Batch(night,5,'山野小花');
  for(let i=0;i<76;i++){
    const p=V(pick(23.26,26.46),.003,pick(.816,.948)),a=pick(0,TAU),h=pick(.28,1.15);
    if(abs(p.x-25.42)<.608||nightBeds(p.x,p.z)<-.06&&p.x>25)continue;
    for(let j=0;j<8;j++){
      const b=a+j*2.39;
      const h1=h*pick(.22,.92),L=min(.235,p.z-.717),w=pick(.032,.078),col=blend(0x447764,0xa8b56a,pick());
      bank.grid(2,6,(u,t)=>{
        const mid=offset(p,b,L*t*t,h1*t+.19*sin(PI*t));
        return offset(mid,b+PI/2,(u*2-1)*w*sin(PI*t),.036*abs(u-.5)*sin(PI*t))
      },(u,t)=>tone(col,.31+.82*t))
    }
    if(i%3===0){
      const q=offset(p,a,.064,h+.15);
      bank.tube([p,q],[.009,.004],0x719a4b,4,2);
      for(let j=0;j<6;j++){
        const c=offset(q,j*2.4,.068,j*.021);
        bank.tube([q,c],[.004,.002],0x719a4b,3,1);
        for(let k=0;k<5;k++)leaf(lilac,c,k*TAU/5,.045,.029,.022,.007,j%2?0xe8aaff:0xffd5cf);
        lilac.ell(c,.016,.018,.016,0xffb443,5)
      }
    }
  }
  bank.finish();lilac.finish();
  // 悬挂叶幕只在有顶的室内出现，俯视时不遮住巨木和分区。
  const roofPlant=new Batch(env.ceiling,4,'冠下 · 垂叶'),runner=new Batch(env.ceiling,0,'林缘 · 藤梢');
  state=1476932;
  for(const [ax,az,bx,bz,sag] of [
    [5.54,2.18,9.63,1.09,.49],[6.87,1.35,11.31,1.16,.25],
    [9.36,1.14,11.48,3.58,.51],[11.3,3.11,10.75,4.52,.32],
    [7.85,6.41,10.47,7.02,.54],[10.22,8.1,14.07,8.23,.29],
    [12.04,5.1,14.36,5.32,.26],[14.31,8.52,17.08,8.43,.4],
    [14.7,4.95,17.27,4.08,.35],[23.31,1.23,23.29,3.83,.38]
  ]){
    const p=t=>V(ax+(bx-ax)*t+.13*sin(t*12),3.91-sag*sin(t*PI)-.073*sin(24*t),az+(bz-az)*t+.12*sin(t*16));
    runner.tube(Array.from({length:19},(_,i)=>p(i/18)),[.051,.076,.039],0x574631,7,25,.06);
    for(let j=0;j<22;j++){
      const t=(j+.5)/22,u=p(t),dir=2.39*j,reach=pick(.18,.6);
      const q=offset(u,dir,reach,pick(-.45,-.14));
      runner.tube([u,q],[.023,.004],0x615536,4,2);
      for(let k=0;k<9;k++){
        const root=u.clone().lerp(q,pick(.39,1)),a=dir+k*2.4,r=pick(.126,.313);
        leaf(roofPlant,root,a,r,pick(-.24,.08),r*.46,r*.32,blend(0x335129,0x8ca931,pick()),false,pick(-.7,.7));
      }
      if(j%3===0&&routeNear(q.x,q.z).d>.17&&entrance.N(q.x,q.z)<-.22){
        const depth=pick(.47,1.14);
        const vine=t=>offset(q,dir+1.3*t,.13*sin(t*8),-t*depth);
        runner.tube(Array.from({length:10},(_,i)=>vine(i/9)),[.009,.002],0x6e7444,4,10);
        for(let k=0;k<13;k++)leaf(roofPlant,vine(k/13),k*2.39,.114,-.146,.069,.057,tone(0x80a435,pick(.55,1.31)))
      }
    }
  }
  roofPlant.finish();runner.finish();
  // 小尺度的实体前景挡住墙脚与墙角。只随天幕显示，不遮挡平面及鸟瞰图。
  // 单独采样，不能改变夜林、游戏与展品原有随机序列。
  {
    const old=state;
    state=135972;
    const fronds=new Batch(env.ceiling,4,'林缘 · 过渡蕨丛');
    const shadeWood=new Batch(env.ceiling,3,'林缘 · 悬枝与气根');
    const saplings=new Batch(env.ceiling,4,'林缘 · 垂叶枝梢');
    // 贴近留白的实墙内沿。叶尖、叶宽均限制在步道外，保留两侧展架的净空。
    const bed=(x,z)=>min(routeNear(x,z).d-.034,hypot(x-9.19,z-1.065)-.32,
      hypot(x-20.73,z-3.49)-.42,hypot(x-15.86,z-6.94)-.4);
    for(const [x0,z0,x1,z1,count] of [
      [7.05,1.02,8.71,.95,12],[9.7,.95,11.97,1.066,16],[12.14,1.124,12.7,1.51,7],
      [12.71,1.64,12.765,3.29,14],[12.69,3.42,12.157,4.278,10],[12.15,4.29,11.51,4.804,8],
      [12.53,5.178,14.6,5.076,12],[15.2,5.075,16.52,4.986,10],
      [18.51,3.34,18.54,.822,12],[18.56,.77,21.35,.76,17],[21.42,.87,21.54,1.65,6],
      [21.577,5.388,22.91,5.39,12]
    ]){
      for(let j=0;j<count;j++){
        const k=(j+pick(.1,.9))/count, x=x0+(x1-x0)*k,z=z0+(z1-z0)*k;
        const gap=bed(x,z);
        if(gap<.075)continue;
        const p=V(x,.042,z), reach=min(.26,gap*.69)*pick(.62,1.);
        const base=x>19.9?0x125058:0x375918, tip=x>19.9?0x5e9979:0xa3c842;
        for(let t=0;t<6;t++){
          const dir=pick(0,.55)+t*2.4,run=pick(.61,1)*reach,rise=pick(.86,1.63)*reach;
          const arc=u=>offset(p,dir,run*u,rise*(1.61*u-.78*u*u));
          const c=blend(base,tip,pick(.08,.66));
          fronds.tube([p,arc(.42),arc(.75),arc(1.)],[.0048,.002],c,3,4);
          for(let n=1;n<8;n++){
            const u=n/8,r=run*(.11+.235*sin(PI*u));
            for(let side of [-1,1])leaf(fronds,arc(u),dir+side*(1.35-.7*u),r,r*.32,r*.23,r*.17,tone(c,.63+.53*u),false,side*.41);
          }
          leaf(fronds,arc(.88),dir,run*.22,.01,run*.043,.009,c)
        }
      }
    }
    // 天幕下方的不对称枝梢与攀缘藤。最低的悬枝高于人眼，门洞和视线保持通畅。
    for(const [ax,az,bx,bz,sag,col] of [
      [12.72,2.09,11.59,4.8,.665,0x547524],
      [17.28,5.23,18.62,3.34,.47,0x8c942c],
      [18.72,3.54,18.84,.99,.53,0x6a8a35],
      [18.82,.88,20.65,.97,.48,0x456842],
      [21.53,1.6,21.66,3.69,.73,0x15473e],
      [21.76,3.72,22.07,4.65,.31,0x184155],
      [21.45,5.45,23.002,5.468,.54,0x1a514c]
    ]){
      const arch=t=>V(ax+(bx-ax)*t+.09*sin(9*t),3.989-sag*sin(PI*t)-.089*sin(5*PI*t),az+(bz-az)*t+.085*sin(11*t));
      const bark=ax>19?0x234040:0x583d22;
      shadeWood.tube(Array.from({length:16},(_,j)=>arch(j/15)),[.073,.048,.054,.028],bark,7,22,.067);
      for(let k=0;k<14;k++){
        const p=arch((k+.1)/14),angle=k*2.4;
        const tip=offset(p,angle,pick(.19,.55),pick(-.44,-.15));
        shadeWood.tube([p,offset(p,angle,.086,-.136),tip],[.026,.012,.003],bark,5,4);
        for(let j=0;j<9;j++){
          const l=pick(.116,.285);
          leaf(saplings,p.clone().lerp(tip,pick(.34,1)),angle+j*2.4,l,pick(-.19,.035),.42*l,l*.22,tone(col,pick(.62,1.45)),false,pick(-.7,.7))
        }
        if(k%4!==1)continue;
        const depth=pick(.55,1.3);
        const fall=t=>offset(tip,angle+2.1*t,.099*sin(6*t),-t*depth);
        shadeWood.tube(Array.from({length:11},(_,j)=>fall(j*.1)),[.011,.002],bark,4,12);
        for(let j=0;j<11;j++){
          const l=pick(.046,.12);
          leaf(saplings,fall(j/11),j*2.39,l,-l*1.15,.57*l,l*.42,tone(col,pick(.78,1.5)));
        }
      }
    }
    // 在凸出的墙角生长攀缘枝，沿墙脚分叉。门洞净宽和相机中心线保留。
    for(const [x,z,ax,az,side,shade] of [
      [11.173,5.107,12.256,4.364,1,0],
      [17.796,3.559,18.11,3.32,1,0],
      [21.603,3.621,21.647,2.28,-1,1],
      [21.407,5.501,21.833,5.477,1,1],
      [22.994,5.499,21.879,5.47,-1,1]
    ]){
      const bark=shade?0x1f3630:0x5b4425;
      const origin=V(x,.022,z);
      const curve=t=>offset(origin,side*PI*.8+t*7.5,.026*sin(t*9),3.965*t);
      const radius=t=>.034+.034*exp(-14*t)+.008*cos(t*13);
      shadeWood.tube(Array.from({length:25},(_,i)=>curve(i/24)),[.08,.039,.048,.042,.035,.045,.064],bark,9,36,.11);
      for(let j=0;j<3;j++){
        const dir=t=>side*7.5*t+j*TAU/3+.34*sin(13*t);
        const stem=t=>offset(curve(t),dir(t),radius(t));
        shadeWood.tube(Array.from({length:28},(_,i)=>stem(i/27)),[.021,.013,.016],tone(bark,1.46),5,38,.08);
        for(let k=0;k<44;k++){
          const t=(k+pick(0,.92))/44;
          if(t>.2&&t<.39&&k%3)continue;
          const p=stem(t),angle=dir(t)+pick(-1.,1.);
          const l=pick(.044,.121)*(t>.15&&t<.42?.6:1);
          const c=shade?blend(0x115256,0x4da4a7,pick(.1,.71)):blend(0x416629,0xb2c23b,pick(.14,.85));
          leaf(saplings,p,angle,l,pick(-.093,-.019),l*.52,l*.27,c,false,pick(-.7,.7));
        }
      }
      for(let j=0;j<15;j++){
        const t=clamp((j+pick(-.26,.26))/14);
        const p=V(x+(ax-x)*t,.021,z+(az-z)*t);
        const w=pick(.025,.073);
        fronds.ell(p,w*1.22,pick(.018,.055),w,shade?0x123131:0x42521b,7);
        for(let n=0;n<6;n++){
          const a=n*2.4,f=pick(.44,1.3);
          leaf(fronds,p,a,f*w*1.4,pick(.044,.218),.44*f*w,.045,
            tone(shade?0x236559:0x6a972d,pick(.47,1.25)),false,pick(-.6,.6));
        }
      }
    }
    fronds.finish();shadeWood.finish();saplings.finish();
    state=old;
  }
  // 弱散射沿倾斜灯束轴向衰减，深度测试由不透明展物遮挡光束。
  const shafts=new Batch(env.ceiling,9,'透叶光束');
  for(const [x,z,r] of [[24.6,5.11,.84],[27.38,5.52,.78],[26.08,2.82,.71]]){
    for(let i=0;i<6;i++){
      const axis=pick(0,TAU),w=i===0?r:pick(.12,.25)*r,d=i===0?0:pick(0,r*.92);
      shafts.grid(20,1,(u,t)=>{
        const y=.04+t*3.87;return offset(V(x-.19*y+d*cos(axis),y,z+.14*y+d*sin(axis)),u*TAU,w*(1.-.75*t));
      },i===0?0xe9c49b:0x776444)
    }
  }
  const mist=material(`
    void main(){
      #include <clipping_planes_fragment>
      vec3 v=(cameraPosition-baseOffset)/planScale-P;
      float edge=abs(dot(normalize(v),normalize(N)));
      float t=uv0.y;
      float alpha=.097*pow(edge,1.5)*smoothstep(0.,.37,t)*(1.-smoothstep(.68,1.,t));
      alpha*=smoothstep(.64,1.94,length(v))*walk;
      gl_FragColor=vec4(C,alpha);
    }`,true,{},{transparent:true,depthWrite:false,blending:env.T.AdditiveBlending,side:env.T.BackSide});
  shafts.finish(mist);
  return figures;
};
