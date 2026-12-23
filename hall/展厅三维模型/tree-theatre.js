// 《一棵树》圆厅。游戏画面与游览共用一座舞台，镜头切换不改动游客的位置。
window.buildTreeTheatre=function(env){
  'use strict';
  const {T,root,clips,wx,wz,px,pz,S,SY,camera,group,Batch,put,material,uniform,
    V,offset,radial,blend,tone,block,obstacle,shadow,leaf,smooth,mix,clamp}=env;
  const {sin,cos,abs,max,min,hypot,PI,pow}=Math,TAU=PI*2;
  const hall=group(root,'01d 一棵树 · 互动环幕厅');
  const center=V(19.742,0,7.319),axis=.764,span=2.11,radius=1.75,grow=radius/1.665;
  const at=(d,y=0,l=0)=>offset(offset(center,axis,d,y),axis-PI/2,l);
  const onArc=(a,r,y)=>offset(center,axis+a,r,y);
  const plinth=at(.294,.03);
  let seed=1934;
  function rand(a=0,b=1){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return mix(a,b,seed/4294967296)}
  // 环幕由三套独立的山水、楼群剪影组成。只在选地点时换景，水纹、流光由着色器更新。
  const panorama=document.createElement('canvas');
  panorama.width=3072;panorama.height=1024;
  const brush=panorama.getContext('2d');
  const map=new T.CanvasTexture(panorama);map.anisotropy=4;
  function paint(scene){
    seed=371;
    const b=brush,w=panorama.width,h=panorama.height,c=scene===0,river=scene===1;
    const colors=c?['#1c3446','#71647a','#fd9875','#ffe2a1','#d67750','#372d3c']:
      river?['#102e47','#428697','#afd8ca','#ffedb7','#448a88','#102f35']:
      ['#0d2930','#367074','#d5b573','#ffdf93','#476e59','#102e31'];
    const grad=b.createLinearGradient(0,0,0,h);
    [0,.24,.443,.57,.78,1].forEach((v,i)=>grad.addColorStop(v,colors[i]));
    b.fillStyle=grad;b.fillRect(0,0,w,h);
    const ellipse=(x,y,r,s,f)=>{b.beginPath();b.ellipse(x,y,r,s,0,0,TAU);b.fillStyle=f;b.fill()};
    const sx=c?1750:1305,sy=c?440:434;
    const haze=b.createRadialGradient(sx,sy,30,sx,sy,495);
    haze.addColorStop(0,'#fff7aaed');haze.addColorStop(.46,'#ffd07756');haze.addColorStop(1,'#fff0ae00');
    b.fillStyle=haze;b.fillRect(0,0,w,h);
    for(let i=0;i<340;i++){
      const x=rand(0,w),y=rand(5,480);
      ellipse(x,y,rand(.35,1.78),rand(.53,1.94),'#fff9da83')
    }
    for(let i=0;i<105;i++){
      const x=rand(0,w),y=rand(225,590);
      for(let j=0;j<8;j++)ellipse(x+rand(-120,120),y+rand(-15,13),rand(16,108),rand(.6,5.6),'#fffac50d')
    }
    ellipse(sx,sy,89,89,'#fffbda');
    for(const r of [99,136,345]){
      b.beginPath();b.arc(sx,sy,r,0,TAU);b.strokeStyle='#fff1b688';b.lineWidth=1;b.stroke()
    }
    function pine(x,y,len,ink){
      b.fillStyle=ink;b.fillRect(x-len*.012,y-len,len*.024,len*1.05);
      b.beginPath();
      for(let j=0;j<11;j++){
        const r=(.024+j*.014)*len,top=y-len*(1-j*.074);
        b.moveTo(x,top);b.lineTo(x-r*rand(.79,1.31),top+.18*len);
        b.lineTo(x,top+.147*len);b.lineTo(x+r*rand(.79,1.3),top+.18*len);b.lineTo(x,top)
      }b.fill();
    }
    const inks=c?['#d4856f','#a86c68','#714e5d','#443948','#25283a']:
      river?['#93b6a2','#70a598','#427876','#205261','#102e3c']:
      ['#bba361','#918e52','#587549','#295544','#133636'];
    for(let i=0;i<5;i++){
      const f=x=>min(1,abs(x-w*.5)/750);
      const rise=x=>535+i*82+(i===4?58:0)-f(x)*(134+i*43)
        +sin(.012*x+i*4)*32+sin(.005*x-i*2)*38+sin(.03*x)*7;
      b.beginPath();b.moveTo(0,h);
      for(let x=0;x<=w;x+=3)b.lineTo(x,rise(x)+rand(-4,4));
      b.lineTo(w,h);b.fillStyle=inks[i];b.fill();
      if(c){
        for(let x=0;x<w;){
          const width=rand(17,76)+i*6,y=rise(x)-rand(18,48)-rand(0,180)*f(x)*.7;
          b.fillStyle=inks[i];b.fillRect(x,y,width,h-y);b.fillRect(x+width*.21,y-7,width*.22,7);
          if(rand()>.69)b.fillRect(x+width*.57,y-34,2,35);
          for(let k=x+6;k<x+width-7;k+=9+i)for(let j=y+10;j<min(h,y+312);j+=13)
            if(rand()>.74){b.fillStyle=rand()<.5?'#ffdc8bb8':'#ffb86982';b.fillRect(k,j,5,5+i)}
          x+=width+rand(0,7)
        }
      }else for(let x=0;x<w;x+=rand(3,10)+1.3*i){
        const d=rand(.26,1)*(.09+f(x))*(55+37*i);
        pine(x,rise(x)+9,d,inks[i])
      }
      if(river&&i===2){
        const water=b.createLinearGradient(0,656,0,950);
        water.addColorStop(0,'#d1cf9f');water.addColorStop(1,'#2e6b77');
        b.fillStyle=water;b.fillRect(0,658,w,366);
        for(let j=0;j<1340;j++)ellipse(rand(800,2160),rand(660,975),rand(4,52),rand(.7,2.4),'#fff6b54e')
      }
    }
    if(!c){
      for(let i=0;i<52;i++){
        const x=(i%2?1:-1)*rand(527,1452)+1536;
        pine(x,876,rand(270,660),'#112f30')
      }
    }
    b.strokeStyle=c?'#342435':'#243d36';b.lineWidth=4;b.lineCap='round';
    for(let j=0;j<7;j++){
      const x=rand(1320,1640)+78,y=rand(278,396),k=rand(.41,.9);
      b.beginPath();b.moveTo(x-19*k,y-7*k);b.quadraticCurveTo(x-8*k,y-7*k,x,y+4*k);
      b.quadraticCurveTo(x+9*k,y-10*k,x+24*k,y-9*k);b.stroke()
    }
    map.needsUpdate=true
  }
  paint(2);
  const screen=new Batch(hall,9,'环形放映幕');
  screen.grid(128,1,(u,v)=>onArc((1-u*2)*span,radius,.173+v*2.47),0xffffff);
  const film=material(`
    uniform sampler2D sceneMap;
    uniform float stream,progress;
    void main(){
      #include <clipping_planes_fragment>
      vec2 uv=uv0;
      float y=uv.y;
      float water=stream*(1.-smoothstep(.17,.36,y));
      uv.x+=water*.0021*sin(338.*y+time*2.6);
      vec3 c=texture2D(sceneMap,uv).rgb;
      c+=.038*(texture2D(grain,uv*vec2(10.,3.)).r-.5);
      c+=water*vec3(.10,.17,.18);
      c=mix(c,c*vec3(.69,.83,1.07),progress*.64);
      c*=.84+.16*smoothstep(.0,.09,min(uv.x,1.-uv.x));
      c*=.75+.25*smoothstep(0.,.18,y);
      gl_FragColor=vec4(c,1.);
    }`,false,{sceneMap:uniform(map),stream:uniform(0),progress:uniform(0)});
  screen.finish(film);
  const wood=new Batch(hall,6,'弧形木座与年轮台'),trim=new Batch(hall,9,'环幕灯槽与刻度'),
    metal=new Batch(hall,8,'黄铜边与屏架'),base=new Batch(hall,10,'圆厅铺地');
  const arc=(a,b,r,y,n=54)=>Array.from({length:n+1},(_,i)=>onArc(mix(a,b,i/n),r,y));
  const line=(b,p,q,r,col)=>b.tube([p,q],r,col,6,1);
  const ring=(b,o,r,y,width,col,n=72,f=0)=>b.tube(Array.from({length:n+1},(_,i)=>{
    const a=i*TAU/n;
    return offset(o,a,r*(1+f*(cos(a*3)+.4*sin(7*a))),y)
  }),width,col,6,n);
  base.grid(108,1,(u,t)=>onArc(u*TAU,t*1.697*grow,.043),0x453a2c);
  for(let i=0;i<8;i++){
    const r=(.533+i*.146)*grow;
    ring(i===1||i===6?trim:metal,center,r,.047,i===6?.007:.004,i===6?0xffdb85:0xae8956,84,.013);
  }
  for(let i=0;i<72;i++){
    const a=i*TAU/72;
    line(trim,onArc(a,.95*grow,.052),onArc(a,(i%6===0?1.072:1.003)*grow,.052),.005,0xffcf75);
  }
  for(const y of [.143,2.665]){
    wood.tube(arc(-span,span,1.676*grow,y),.061,0x82502e,9,94);
    trim.tube(arc(-span,span,1.609*grow,y),.011,0xfbdd93,6,94)
  }
  for(let j=0;j<=58;j++){
    const a=-span+2*span*j/58;
    line(wood,onArc(a,1.71*grow,2.65),onArc(a,1.71*grow,3.93),.036,0x765335);
    if(j===0||j===58){
      line(metal,onArc(a,1.657*grow,.05),onArc(a,1.657*grow,2.7),.049,0xa87549);
      line(trim,onArc(a,1.603*grow,.07),onArc(a,1.603*grow,2.69),.012,0xffda86)
    }
    if(j<58)obstacle(...[onArc(a,1.68*grow,0),onArc(a+span/29,1.68*grow,0)].flatMap(v=>[v.x,v.z]),.042)
  }
  for(const s of [-1,1]){
    const up=s*1.09,down=s*2.12;
    for(let j=0;j<6;j++)wood.tube(arc(up,down,1.193+.044*j,.229,24),.023,0xb67a46,7,28);
    for(let j=0;j<3;j++)wood.tube(arc(up,down,1.408+.01*j,.335+j*.055,24),.027,0xa36740,7,28);
    trim.tube(arc(up,down,1.184,.157,24),.008,0xffb952,6,30);
    for(let j=0;j<=9;j++){
      const a=mix(up,down,j/9),p=onArc(a,1.3,.029);
      block(p.x,p.z,.149);
      if(j%3===0){
        wood.tube([p,onArc(a,1.3,.18),onArc(a,1.45,.201),onArc(a,1.46,.46)],.031,0x55362c,6,8);
        shadow(p.x,p.z,.48,.35,.81)
      }
    }
  }
  // 可近观的年轮感应台，压低前缘，视线越过台面看树。
  const lathe=(b,profile,c)=>b.grid(88,profile.length-1,(u,v)=>{
    const [r,y]=profile[Math.round(v*(profile.length-1))];return offset(plinth,u*TAU,r,y)
  },c);
  lathe(wood,[[.46,.009],[.47,.052],[.42,.092],[.336,.236],[.42,.279],[.431,.321],[.4,.34],[0,.34]],0x865335);
  lathe(metal,[[.424,.277],[.436,.296],[.436,.308]],0xc69455);
  for(const [r,h] of [[.461,.065],[.42,.322],[.27,.345],[.386,.345]])ring(trim,plinth,r,h,.007,0xffd27c);
  for(let i=0;i<9;i++)ring(wood,plinth,.068+i*.035,.343,.005,0xd59b56,64,.023);
  block(plinth.x,plinth.z,.471);shadow(plinth.x,plinth.z,.91,.83,.92);
  for(const r of [.83,.862]){
    // 置于树后方的金属圆环，正面和侧面均有独立轮廓。
    const pts=Array.from({length:93},(_,i)=>{const a=i*TAU/92;return at(.943,1.193+sin(a)*r*S/SY,r*cos(a))});
    (r>.84?metal:trim).tube(pts,r>.84?.014:.007,r>.84?0xbd8f49:0xffe7a2,7,92)
  }
  // 木质弓形台托住金属环。幕布后场与观众平层在台沿分开。
  const front=.872,side=Math.sqrt(radius*radius-front*front);
  wood.grid(76,2,(u,t)=>{
    const lateral=side*(u*2-1);
    return at(t<1?front:Math.sqrt(radius*radius-lateral*lateral),t===0?.043:.158,lateral)
  },0x765138);
  line(trim,at(front,.147,-side),at(front,.147,side),.008,0xe8b96d);
  const onStage=(x,z)=>{
    const dx=x-center.x,dz=z-center.z;
    return dx*dx+dz*dz<radius*radius&&dx*cos(axis)+dz*sin(axis)>front-.096
  };
  base.finish();metal.finish();wood.finish();trim.finish();
  const plant=group(hall,'由选择塑造的树');
  plant.position.copy(plinth);plant.position.y+=.342;
  const trunk=new Batch(plant,6,'枝与根'),leaves=new Batch(plant,5,'生长的叶冠'),fruit=new Batch(plant,9,'种子与果实');
  const trunkPoints=[V(0,0,0),V(.015,.21,-.015),V(-.041,.47,.028),V(.039,.71,-.038),V(.015,.88,-.09),V(-.041,1.19,.028),V(.038,1.348,-.017)];
  const stem=new T.CatmullRomCurve3(trunkPoints);
  trunk.tube(trunkPoints,[.115,.057,.044,.037,.028,.013,.004],0x77452b,14,29,.108);
  for(let i=0;i<11;i++){
    const a=i*2.39996;
    trunk.tube([stem.getPoint(.146),offset(V(),a,.07,.062),offset(V(),a+.124,.184,.019),offset(V(),a,.27,.005)],
      [.026,.033,.014,.001],0x885136,6,7,.08);
  }
  for(let j=0;j<17;j++){
    const angle=j*2.4+.19,p=stem.getPoint(.33+.037*j),l=.21+.32*sin((.22+j/21)*PI),
      elbow=offset(p,angle-.27,l*.56,.162),q=offset(p,angle,l,rand(.17,.314));
    trunk.tube([p,elbow,q],[.021,.012,.003],0x815234,7,8,.06);
    for(let k=0;k<6;k++){
      const alpha=angle+(k%2?1:-1)*rand(.41,1.53),start=elbow.clone().lerp(q,k/6),
        end=offset(start,alpha,rand(.07,.206),rand(.05,.149));
      trunk.tube([start,offset(start,alpha,.07,.071),end],[.009,.005,.001],0x925830,5,4);
      const baseColor=blend(0x427354,0xffcc48,clamp((end.y-.68)*.75+rand(-.26,.2)));
      for(let i=0;i<19;i++){
        const a=i*2.4,l=rand(.058,.147),root=offset(end,a,rand(.018,.095),rand(-.078,.045));
        leaf(leaves,root,a,l,rand(-.044,.084),l*rand(.22,.37),l*.25,tone(baseColor,rand(.74,1.27)),false,rand(-.91,.77))
      }
      if(k%3===1)fruit.ell(offset(end,angle,.037,-.078),.02,.033,.02,0xffbd59,7)
    }
  }
  trunk.finish();
  const foliage=leaves.finish(),seeds=fruit.finish();
  const hallMotes=env.sprites(hall,72,()=>offset(plinth,rand(0,TAU),rand(.18,1.05),rand(.34,2.27)));
  const frame=new Batch(hall,6,'互动游戏悬牌');
  const signY=1.603,sd=-1.546;
  for(const side of [-1,1]){
    line(frame,at(sd,signY,.497*side),at(sd,3.98,.497*side),.006,0xb57b3d);
    line(frame,at(sd,signY-.121,.584*side),at(sd,signY+.121,.584*side),.014,0xb57b3d)
  }
  for(const y of [signY-.12,signY+.12])line(frame,at(sd,y,-.608),at(sd,y,.608),.016,0xcc9557);
  const hanging=frame.finish();
  const sign=document.createElement('canvas');sign.width=1152;sign.height=192;
  const g=sign.getContext('2d');g.fillStyle='#152e2a';g.fillRect(0,0,1152,192);
  g.fillStyle='#ffe2a5';g.font='600 91px "Songti SC", SimSun,serif';g.textAlign='center';
  g.fillText('一 棵 树   ·   互动游戏',576,123);
  const plate=new T.CanvasTexture(sign);plate.anisotropy=4;
  const board=env.panel(hall,env.basic(0xffffff,{map:plate}),at(sd,signY),1.17,.24,-PI/2-axis);
  board.scale.x=-1;
  const back=env.panel(hall,env.basic(0x26403a),at(sd+.005,signY),1.17,.24,-PI/2-axis);
  const signage=group(hall,'入口悬牌');
  signage.add(board,back,hanging);
  // 圆厅只负责场地与环幕；游戏本体是《一棵树》实际工程。源码版读同目录文件，单文件分享版读内嵌数据。
  const ui=document.getElementById('seedGame'),prompt=document.getElementById('playCue'),
    gameFrame=document.getElementById('treeFrame');
  const isHere=(x,z)=>{
    const dx=x-center.x,dz=z-center.z;
    return hypot(dx,dz)<1.81||(hypot(dx,dz)<2.39&&z>5.67&&x>17.62&&x<19.15&&z<6.65)
  };
  function gameSource(){
    if(!window.TREE_GAME_B64)return 'tree-game.html';
    const bin=atob(window.TREE_GAME_B64),bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes],{type:'text/html'}))
  }
  let active=false,url='';
  // 键盘焦点在游戏框内时，E / Esc（未开图鉴弹窗）也能回到展厅。
  function bindFrame(){
    try{
      const w=gameFrame.contentWindow,d=w.document;
      w.focus();
      w.addEventListener('keydown',e=>{
        if(e.code==='KeyE'){e.preventDefault();env.leave()}
        else if(e.key==='Escape'&&d.getElementById('modal').hidden){e.preventDefault();env.leave()}
      })
    }catch(_){}
    // file:// 打开分享版时游戏框跨域，只保留框内键盘焦点；返回用左上角按钮。
    gameFrame.focus()
  }
  gameFrame.addEventListener('load',bindFrame);
  document.getElementById('leaveGame').onclick=env.leave;
  function open(){
    if(active)return;
    active=true;
    ui.hidden=false;prompt.hidden=true;document.body.classList.add('playing');
    if(!url){url=gameSource();gameFrame.src=url}else gameFrame.focus()
  }
  function close(){
    active=false;ui.hidden=true;document.body.classList.remove('playing');
    if(ui.contains(document.activeElement))document.activeElement.blur()
  }
  function view(){return camera}
  function prepare(x,z,walking,guide){
    hall.visible=!walking||(x>10.4&&x<28.6);
    const available=walking&&!active&&isHere(x,z);
    prompt.hidden=!available;
    if(available&&prompt.lastElementChild.textContent!=='体验《一棵树》')prompt.lastElementChild.textContent='体验《一棵树》';
    if(!hall.visible)return;
    // 脱离第一人称后收起门口的悬牌和绳索，留出俯视窗口。
    signage.visible=walking&&!active;
    hallMotes.visible=walking
  }
  function animate(dt,t){
    if(!hall.visible)return;
    plant.scale.set(.78,.71,.78);
    plant.rotation.z=.011*sin(t*1.91);
    plant.rotation.x=.014*cos(t*1.2);
    plant.rotation.y=.14*sin(t*.31)
  }
  return {isHere,onStage,open,close,view,animate,prepare,get active(){return active}}
};
