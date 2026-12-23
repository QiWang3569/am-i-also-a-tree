// 《我也是一棵树吗》  局部坐标采用图纸米，所有展品与原建筑共用同一缩放。
window.buildExhibition = function (ctx) {
  "use strict";
  const {THREE:T,S,SY,H,origin,wx,wz,px,pz,scene,renderer,camera,building,exhibitGroup:root,roofGroup,clips,
    shellMat,fitMat,floorMat,pierMat,segs}=ctx;
  const {PI,sin,cos,sqrt,pow,max,min,abs,hypot}=Math, TAU=PI*2;
  const clamp=t=>max(0,min(t,1)), mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>clamp(t)**2*(3-2*clamp(t));
  let seed=987629;
  function rand(a=0,b=1){seed=(1664525*seed+1013904223)>>>0;return mix(a,b,seed/4294967296)}
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const radial=(a,r=1,y=0)=>V(cos(a)*r,y,sin(a)*r);
  const offset=(p,a,r,y=0)=>radial(a,r,y).add(p);
  const color=c=>typeof c==='number'?new T.Color(c):c.clone();
  const tone=(c,f)=>color(c).multiplyScalar(f);
  const blend=(a,b,f)=>color(a).lerp(color(b),f);
  function group(parent,name){const g=new T.Group();g.name=name;parent.add(g);return g}
  function put(g,geo,mat,p,name){const o=new T.Mesh(geo,mat);g.add(o);if(p)o.position.copy(p);o.name=name||'';return o}
  const basic=(c,opt={})=>new T.MeshBasicMaterial({color:c,clippingPlanes:clips,side:T.DoubleSide,...opt});
  function box(g,m,p,x,y,z){return put(g,new T.BoxGeometry(x,y,z),m,p)}
  function panel(g,m,p,w,h,rot){const o=put(g,new T.PlaneGeometry(w,h),m,p);o.rotation.y=rot;return o}
  function obstacle(x,z,u,v,r=.02){segs.push({x1:x,z1:z,x2:u,z2:v,rad:.28/S+r,h:1,gap0:-1,gap1:-1})}
  const block=(x,z,r)=>obstacle(x-.002,z,x+.002,z,r);
  const west=group(root,'00 水镜'),elm=group(root,'01a 通顶巨木'),cap=group(root,'01b 菌褶'),
    poppy=group(root,'01c 花海与枝蔓画框'),night=group(root,'02 夜林'),east=group(root,'03 越过树冠'),
    ceiling=group(root,'仰视投影与灯具');
  const hiddenInPlan=[];
  const textures={};
  function texture(key,tile=false){
    if(!textures[key]){
      const tex=new T.TextureLoader().load(window.EXHIBIT_TEXTURES[key]);
      if(tile)tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
      tex.anisotropy=4;textures[key]=tex;
    }return textures[key]
  }

  // 地面接触阴影用平面坐标统一采样，跨越不同路面也不会出现贴片。
  const shade=document.createElement('canvas'); shade.width=3600;shade.height=768;
  const sc=shade.getContext('2d');sc.scale(80,80); sc.fillStyle='white';sc.fillRect(0,0,45,9.6);
  function shadow(x,z,w,h=w,k=.69,a=0){
    if(x>=4.6&&x<22.4)return;
    sc.save();sc.translate(x,z);sc.rotate(a);sc.scale(w,h);
    const f=sc.createRadialGradient(0,0,.04,0,0,1);
    f.addColorStop(0,'rgba(0,0,0,'+k+')');f.addColorStop(.45,'rgba(0,0,0,'+k*.61+')');f.addColorStop(1,'rgba(0,0,0,0)');
    sc.fillStyle=f;sc.fillRect(-1,-1,2,2);sc.restore();
  }
  const ao=new T.CanvasTexture(shade);ao.flipY=false;
  // 0 厅的大片树叶阴影：整张不重复的树冠投影，只落在天窗下的浅水池、石板和斜玻璃上。
  const CAN=9,CAN0=.3,CPX=1024/CAN;
  const leafCanvas=document.createElement('canvas');leafCanvas.width=leafCanvas.height=1024;
  const lcx=leafCanvas.getContext('2d');
  let cseed=20261217;const cr=(a,b)=>{cseed=(1664525*cseed+1013904223)>>>0;return a+(b-a)*cseed/4294967296};
  const leafShape=(c,x,z,len,wid,rot,a)=>{
    c.save();c.translate(x,z);c.rotate(rot);c.fillStyle='rgba(0,0,0,'+a+')';
    c.beginPath();c.moveTo(0,-len/2);c.quadraticCurveTo(wid,0,0,len/2);c.quadraticCurveTo(-wid,0,0,-len/2);c.fill();c.restore()
  };
  // 叶丛铺满整张画布：参考图里的树冠影是连成片的中灰，叶隙才是亮斑。
  const spots=[];
  for(let i=0;i<64;i++)spots.push([cr(CAN0,CAN0+CAN),cr(CAN0,CAN0+CAN)]);
  const paint=(c,fn,bg='#fff')=>{
    c.setTransform(CPX,0,0,CPX,-CAN0*CPX,-CAN0*CPX);
    c.fillStyle=bg;c.fillRect(CAN0,CAN0,CAN,CAN);fn(c)
  };
  // 大块叶丛：先画实心叶形和枝条，再整体模糊，叶缘全部化开成照片里的柔焦灰影。
  paint(lcx,c=>{
    for(const [x,z] of spots){
      const rad=cr(.6,1.15),g=c.createRadialGradient(x,z,0,x,z,rad);
      g.addColorStop(0,'rgba(0,0,0,.4)');g.addColorStop(1,'rgba(0,0,0,0)');
      c.fillStyle=g;c.fillRect(x-rad,z-rad,rad*2,rad*2);
      for(let j=0;j<11;j++)leafShape(c,x+cr(-.7,.7),z+cr(-.7,.7),cr(.32,.62),cr(.13,.22),cr(0,TAU),cr(.5,.9))
    }
    c.lineCap='round';
    for(let i=0;i<20;i++){
      const [x,z]=spots[Math.floor(cr(0,spots.length))],a=cr(0,TAU),l=cr(1.,2.4);
      c.strokeStyle='rgba(0,0,0,'+cr(.3,.5)+')';c.lineWidth=cr(.03,.06);
      c.beginPath();c.moveTo(x,z);
      c.quadraticCurveTo(x+cos(a)*l*.5+cr(-.3,.3),z+sin(a)*l*.5+cr(-.3,.3),x+cos(a)*l,z+sin(a)*l);c.stroke()
    }
  });
  // 叶隙的天光：几百个小光斑，边缘虚开，像镜头里失焦的亮片。
  const holeCanvas=document.createElement('canvas');holeCanvas.width=holeCanvas.height=1024;
  const hcx=holeCanvas.getContext('2d');
  paint(hcx,c=>{
    for(let i=0;i<260;i++){
      const x=cr(CAN0,CAN0+CAN),z=cr(CAN0,CAN0+CAN),rad=cr(.08,.3),g=c.createRadialGradient(x,z,0,x,z,rad);
      g.addColorStop(0,'rgba(255,255,255,'+cr(.5,1)+')');g.addColorStop(1,'rgba(255,255,255,0)');
      c.fillStyle=g;c.fillRect(x-rad,z-rad,rad*2,rad*2)
    }
    for(let i=0;i<14;i++){
      const x=cr(CAN0,CAN0+CAN),z=cr(CAN0,CAN0+CAN),rad=cr(.45,.95),g=c.createRadialGradient(x,z,0,x,z,rad);
      g.addColorStop(0,'rgba(255,255,255,'+cr(.45,.85)+')');g.addColorStop(1,'rgba(255,255,255,0)');
      c.fillStyle=g;c.fillRect(x-rad,z-rad,rad*2,rad*2)
    }
  },'#000');
  // 叠一层只轻微模糊的小叶，给柔焦里留一点疏密。
  const fineCanvas=document.createElement('canvas');fineCanvas.width=fineCanvas.height=1024;
  const fcx=fineCanvas.getContext('2d');
  paint(fcx,c=>{for(const [x,z] of spots)for(let j=0;j<4;j++)leafShape(c,x+cr(-.7,.7),z+cr(-.7,.7),cr(.18,.34),cr(.07,.13),cr(0,TAU),cr(.3,.6))});
  const lightness=c=>{const d=c.getImageData(0,0,1024,1024).data,f=new Float32Array(1024*1024);for(let i=0;i<f.length;i++)f[i]=d[i*4]/255;return f};
  const darkness=c=>{const f=lightness(c);for(let i=0;i<f.length;i++)f[i]=1-f[i];return f};
  const soften=(f,r,passes)=>{
    const tmp=new Float32Array(f.length),w=1024,h=1024,k=1/(2*r+1);
    for(let p=0;p<passes;p++){
      for(let y=0;y<h;y++){
        const o=y*w;let s=0;
        for(let x=-r;x<=r;x++)s+=f[o+(x<0?0:x>w-1?w-1:x)];
        for(let x=0;x<w;x++){
          tmp[o+x]=s*k;const a=x+r+1,b=x-r;
          s+=f[o+(a>w-1?w-1:a)]-f[o+(b<0?0:b)]
        }
      }
      for(let x=0;x<w;x++){
        let s=0;
        for(let y=-r;y<=r;y++)s+=tmp[(y<0?0:y>h-1?h-1:y)*w+x];
        for(let y=0;y<h;y++){
          f[y*w+x]=s*k;const a=y+r+1,b=y-r;
          s+=tmp[(a>h-1?h-1:a)*w+x]-tmp[(b<0?0:b)*w+x]
        }
      }
    }
    return f
  };
  const mass=soften(darkness(lcx),6,3),fine=soften(darkness(fcx),3,2),hole=soften(lightness(hcx),2,2);
  let peak=0;for(let i=0;i<mass.length;i++)peak=max(peak,mass[i]);
  const leafOut=lcx.createImageData(1024,1024);
  for(let i=0;i<mass.length;i++){
    const v=255*(1-min(1,max(mass[i],fine[i])/peak*1.12)*(1.-.9*hole[i]));
    leafOut.data[i*4]=leafOut.data[i*4+1]=leafOut.data[i*4+2]=v;leafOut.data[i*4+3]=255
  }
  lcx.setTransform(1,0,0,1,0,0);lcx.putImageData(leafOut,0,0);
  lcx.setTransform(CPX,0,0,CPX,-CAN0*CPX,-CAN0*CPX);
  // 天窗只盖住浅水池：直道是实顶、斜玻璃另一侧是 1 厅，这两处不落影。
  const wipe=(x0,z0,x1,z1,ax,az,bx,bz)=>{
    const g=lcx.createLinearGradient(ax,az,bx,bz);
    g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');
    lcx.fillStyle=g;lcx.fillRect(x0,z0,x1-x0,z1-z0)
  };
  wipe(CAN0,CAN0,2.85,9.3,2.15,0,2.85,0);
  wipe(CAN0,8.55,9.3,9.3,0,8.55,0,8.8);
  lcx.save();lcx.translate(2.34,1.632);lcx.rotate(Math.atan2(7.002,6.29));
  wipe(-1,-9,10,.12,0,-.5,0,.12);
  lcx.restore();
  const canopyTex=new T.CanvasTexture(leafCanvas);canopyTex.flipY=false;canopyTex.anisotropy=4;
  const noiseData=new Uint8Array(256*256*4);for(let i=0;i<noiseData.length;i++)noiseData[i]=rand(0,256);
  const noise=new T.DataTexture(noiseData,256,256,T.RGBAFormat);
  noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.generateMipmaps=true;
  noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter;noise.needsUpdate=true;
  const uniform=value=>({value});
  const U={baseOffset:uniform(origin),planScale:uniform(V(S,SY,S)),time:uniform(0),walk:uniform(0),weather:uniform(V(1,0,0)),grain:uniform(noise),
    bark:uniform(texture('bark',true)),dapple:uniform(texture('goboElm',true)),willow:uniform(texture('goboWillow',true)),
    ao:uniform(ao),mist:uniform(texture('weatherMist',true)),rain:uniform(texture('weatherRain',true)),sunset:uniform(texture('weatherDusk',true)),
    sunMap:uniform(null),sunTexel:uniform(new T.Vector2()),canopyTex:uniform(canopyTex)};
  const vert=`
    #include <clipping_planes_pars_vertex>
    uniform vec3 baseOffset,planScale;
    varying vec3 P,N,C;
    varying vec2 uv0;
    varying vec4 ndc;
    #ifdef GALLERY_WALL
    attribute float wallOffset;
    #endif
    void main(){
      P=((modelMatrix*vec4(position,1.)).xyz-baseOffset)/planScale;
      N=normalize(vec3(vec4(normalMatrix*normal,0.)*viewMatrix));uv0=uv;
      #ifdef GALLERY_WALL
        uv0.x=wallOffset;
      #endif
      #ifdef USE_COLOR
        C=color;
      #else
        C=vec3(1.);
      #endif
      vec4 mvPosition=modelViewMatrix*vec4(position,1.);
      gl_Position=ndc=projectionMatrix*mvPosition;
      #include <clipping_planes_vertex>
    }`;
  const head=`
    #include <clipping_planes_pars_fragment>
    uniform vec3 baseOffset,planScale;
    varying vec3 P,N,C;
    varying vec2 uv0;
    varying vec4 ndc;
    uniform float time,walk;
    uniform vec3 weather;
    uniform sampler2D grain,dapple,willow,ao,bark,mist,rain,sunset,canopyTex;
    uniform sampler2D sunMap;
    uniform vec2 sunTexel;
      float waves(vec2 p){
        vec2 v=texture2D(grain,p*.022+time*vec2(.0011,.00067)).xy-.5;
        p+=.145*v+.045*sin(3.*p.yx-time*.41);
        vec2 grid=floor(p),q=fract(p);
        float a=9.,b=9.;
        for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
          vec2 cell=vec2(float(x),float(y));
          vec2 id=texture2D(grain,(grid+cell+.5)/256.).xy;
          vec2 point=.5+.31*sin(6.28*id+time*.67);
          vec2 off=cell+point-q;
          float d=dot(off,off);
          b=min(b,max(d,a));a=min(a,d);
        }
        return 1.-smoothstep(.008,.118,b-a);
      }
    float occlusion(vec3 p){
      if(p.x<22.4||p.x>31.7||walk<.1)return 0.;
      vec2 uv=(p.xz+vec2(.52,-.34)*p.y-vec2(3.,-2.))/vec2(32.,16.);
      vec2 a=sunTexel*vec2(.94,.4),b=sunTexel*vec2(-.4,.94);
      vec4 z=vec4(texture2D(sunMap,uv+a).r,texture2D(sunMap,uv-a).r,
                  texture2D(sunMap,uv+b).r,texture2D(sunMap,uv-b).r);
      return dot(smoothstep(vec4(.009),vec4(.043),z-(.015+p.y*.23)),vec4(.25));
    }
    // 三组展灯分别落在蘑菇、巨木和夜林。以y轴高度控制光斑的半径。
    float spot(vec3 p,vec2 xz,float radius){
      vec2 q=p.xz-xz+p.y*vec2(.19,-.14);
      return exp(-dot(q,q)/(radius*radius));
    }
    vec3 weatherColor(vec3 a,vec3 b,vec3 c){return a*weather.x+b*weather.y+c*weather.z;}
    vec3 skyColor(){return weatherColor(vec3(.67,.8,.91),vec3(.42,.58,.62),vec3(.13,.25,.51));}
    vec3 horizon(vec2 uv){return weatherColor(texture2D(mist,uv).rgb,texture2D(rain,uv).rgb,texture2D(sunset,uv).rgb);}
    float sq(vec3 a){return dot(a,a);}
    float sat(float a){return clamp(a,0.,1.);}
    float nightMask(vec3 p){
      vec2 q=vec2(p.x+.56*p.y+.27*p.z,p.z-.68*p.y-.15*p.x);
      return texture2D(dapple,q*vec2(.22,.35)+.004*sin(time*.4+q.y)).a;
    }
    // 0 厅的天光从浅水池上方斜着下来：只有朝着它的面才落树冠影。
    vec3 skyLight(){return normalize(vec3(-.372,1.,.334));}
    float canopy(vec3 p,vec3 n){
      vec3 v=normalize((cameraPosition-baseOffset)/planScale-p);
      if(dot(n,v)<0.)n=-n;
      vec2 uv=(p.xz+p.y*vec2(.372,-.334)-vec2(.3))/9.;
      return (1.-texture2D(canopyTex,uv).r)*sat(dot(n,skyLight())*2.2);
    }
  `;
  function material(body,colors=false,more={},opt={}){
    return new T.ShaderMaterial({uniforms:{...U,...more},side:T.DoubleSide,clipping:true,clippingPlanes:clips,
      vertexColors:colors,vertexShader:vert,fragmentShader:head+body,...opt})
  }
  // 同一套空间光场照亮墙、地、雕塑和植物。分区由位置连续过渡。
  const shadeBody=`
    #ifdef GALLERY_WALL
    uniform sampler2D glassTree,giantTree,mushroomGrove,flowerSea,flowerGrass,nightWood;
    // 顶面只取夜林上层冠叶；白天的顶面改用分区幕景的平面投影。
    vec3 overheadGrove(){
      vec2 uv=vec2(.093*P.x+.024*P.z,.851+.074*P.z+.012*sin(P.x*1.34));
      vec3 blue=texture2D(nightWood,vec2(uv.x*1.32,.78+P.z*.053),1.1).rgb;
      return mix(blue*vec3(.58,.59,.66),vec3(.054,.087,.083),.24);
    }
    // 相邻画幅只在边缘交叠。分开两组取样坐标，避开取模处的导数断点和镜像树干。
    vec3 muralStrip(sampler2D art,vec2 uv,float bias){
      vec2 a=vec2(mod(uv.x,1.84),uv.y);
      vec2 b=vec2(mod(uv.x-.92,1.84),uv.y);
      float f=smoothstep(0.,.08,a.x)*(1.-smoothstep(.92,1.,a.x));
      return mix(texture2D(art,b,bias).rgb,texture2D(art,a,bias).rgb,f);
    }
    vec3 nightWall(){
      float h=sat(.247*P.y);
      float run=P.x+P.z+uv0.x;
      vec2 evening=vec2((run-19.76)*.174,.115+.841*h);
      vec3 midnight=muralStrip(nightWood,evening,.44);
      float fern=smoothstep(.001,.342,h);
      float crest=smoothstep(.711,1.,h);
      vec3 scene=midnight*vec3(.854,.945,.986)+vec3(.012,.02,.028);
      scene*=.726+.26*fern;
      scene*=1.-.37*crest;
      scene=mix(scene,vec3(.16,.205,.245),.077+.28*(1.-smoothstep(.015,.257,h)));
      scene*=.52+.48*smoothstep(.006,.124,h);
      scene=mix(scene,overheadGrove(),smoothstep(.882,.997,h)*.97);
      return scene;
    }
    // 零号厅玻璃与一号厅四段幕景都沿墙面世界弧长展开，只由位置决定，不随视线移动。
    vec3 dayZone(vec2 q){
      vec3 c=texture2D(glassTree,q).rgb;
      c=mix(c,texture2D(giantTree,q).rgb,smoothstep(4.8,6.,P.x));
      c=mix(c,texture2D(mushroomGrove,q).rgb,smoothstep(10.05,11.15,P.x));
      c=mix(c,texture2D(flowerSea,q).rgb,smoothstep(14.15,15.25,P.x));
      c=mix(c,texture2D(flowerGrass,q).rgb,smoothstep(17.3,18.4,P.x));
      return c;
    }
    // 夜林幕景只在穿过高草东侧的门洞（x≈22）之后淡入，门洞以西仍是花草交接。
    vec3 forestMural(){
      float h=clamp(P.y*.25,0.,1.);
      vec2 q=vec2((P.x+P.z+uv0.x)*.128+.065,.012+.976*h);
      return mix(dayZone(q),nightWall(),smoothstep(22.,23.,P.x));
    }
    vec3 forestCeiling(){
      vec2 q=vec2(.128*P.x+.016*P.z+.17,.325*P.z-.012*P.x+.31);
      return mix(dayZone(q),overheadGrove(),smoothstep(22.,23.,P.x));
    }
    vec3 gardenWall(vec3 base,vec3 n,float grit,float leafMask){
      float h=clamp(P.y*.25,0.,1.);
      vec2 q=vec2((P.x+P.z+uv0.x)*.128+.065,.012+.976*h);
      return texture2D(glassTree,q).rgb+.008*grit;
    }
    vec3 woodlandWall(vec3 base,vec3 n,float grit){return nightWall()+.01*grit;}
    #endif
    uniform int kind;
    uniform vec3 tint;
    void main(){
      #include <clipping_planes_fragment>
      vec3 v=(cameraPosition-baseOffset)/planScale-P;float d=length(v);v=normalize(v);
      vec3 n=normalize(N); if(dot(n,v)<0.)n=-n;
      float rim=1.-sat(dot(n,v));
      float west=1.-smoothstep(.61,1.74,P.x-.8983*P.z);
      float east=smoothstep(29.35,32.65,P.x);
      float night=smoothstep(20.15,23.75,P.x)*(1.-east);
      float mushroom=exp(-.56*sq((P-vec3(12.55,1.18,6.95))*vec3(.52,.82,.78)));
      float flower=exp(-.21*sq((P-vec3(16.23,1.76,6.31))*vec3(1.,.54,.89)));
      float stage=1.-smoothstep(1.35,2.21,length(P.xz-vec2(19.742,7.319)));
      float gallery=smoothstep(17.97,18.49,P.x)*(1.-smoothstep(21.61,22.35,P.x))
                   *(1.-smoothstep(3.47,4.99,P.z))*smoothstep(.23,.63,P.z);
      float dusk=smoothstep(18.72,21.42,P.x+.14*sin(P.y*1.48-P.z*1.72));
      float artLight=exp(-2.54*sq(P-vec3(15.86,.70,6.94)));
      vec3 lamp=vec3(24.72,.61,1.65)-P;
      float fire=night*(.94+.06*sin(time*3.2))/(.31+sq(lamp)*1.45);
      vec3 L=normalize(vec3(-.5,.84,.38));
      float sun=.5+.5*dot(n,L);
      // 1 厅只用面法线和渐变色塑造体积。斜墙西侧保留水镜天窗。
      bool waterSide=P.x<2.34 || (P.x<8.63 && P.z>1.632+(P.x-2.34)*1.1132);
      bool dayHall=!waterSide && P.x<22.4;
      #ifdef GALLERY_WALL
      // 近地、天幕和侧向的远林取同一方向。真实玻璃、水池、展品和墙体依然写深度。
      bool sideFace=abs(n.y)<.52 && P.z>.038;
      bool topFace=n.y<-.52 && P.y>3.935 && P.x>2.34 && P.z>.16;
      if(!waterSide && ((P.x<23. && sideFace) || (P.x<22.25 && topFace))){
        gl_FragColor=vec4(sideFace?forestMural():forestCeiling(),1.);
        return;
      }
      if(waterSide && topFace && P.x<6.38){
        gl_FragColor=vec4(.906,.898,.859,1.);
        return;
      }
      #endif
      float shadow=P.x>=22.4 ? nightMask(P) : 0.;
      float speckle=texture2D(grain,(P.xz+P.y*vec2(.5,.83))*1.3).x-.5;
      float spots=smoothstep(.01,.66,shadow);
      float leaves=waterSide?canopy(P,n):0.;
      vec3 col=C*tint;
      vec3 forest=vec3(.29,.36,.33)+vec3(.77,.75,.52)*sun*sun*(1.-.78*spots)+vec3(.05,.08,.083)*rim;
      vec3 light=mix(forest,vec3(.63,.67,.68)+vec3(.58,.53,.39)*sun*(1.-.78*leaves),west);
      light+=artLight*vec3(1.29,1.15,.81);
      light+=mushroom*vec3(.78,.442,.16)+flower*vec3(.53,.34,.28);
      light=mix(light,vec3(.14,.215,.38)+vec3(.34,.46,.58)*sun*sun,night);
      light=mix(light,vec3(.27,.33,.33)+vec3(.87,.56,.23)*sun,stage);
      light+=vec3(1.28,.63,.2)*fire*(.42+.58*max(0.,dot(n,normalize(lamp))));
      vec3 climate=weatherColor(vec3(1.,1.,.96),vec3(.61,.78,.78),vec3(.52,.45,.59));
      light=mix(light,climate*(.54+.61*sun),east);
      light=mix(light,vec3(.68+.43*sun),.52*(1.-walk));
      if(kind==1 || kind==2){
        col=mix(vec3(.29,.32,.30),vec3(.88,.86,.795),west);
        col=mix(col,vec3(.137,.17,.23),night);
        col=mix(col,vec3(.19,.28,.28),east);
        if(kind==1){
          col=mix(col,vec3(.43,.42,.34),mushroom);
          col*=.76+.24*smoothstep(.0,.5,abs(P.y));
          col*=1.-west*leaves*.3;
        }else if(kind==2){
          col*=mix(.62,1.,west);
          vec2 tile=abs(fract(P.xz*vec2(.82,1.18))-.5);
          col*=1.-.105*smoothstep(.494,.5,max(tile.x,tile.y));
        }
        col+=speckle*.043;
      }
      if(kind==3){
        vec3 b=texture2D(bark,uv0).rgb;
        col*=.43+b*1.34;
        float groove=sin(uv0.x*101.+2.3*sin(uv0.y*6.+uv0.x*11.));
        col*=.96+.075*groove;
        light+=vec3(.103,.123,.15)+.13*rim;
      }
      if(kind==4 || kind==5){
        float w=2.*abs(uv0.x-.5);
        float vein=sin(89.*(uv0.y-.085*w)+5.*w*w);
        col*=.99+.018*vein+.029*sin(uv0.x*81.)+.12*(1.-smoothstep(.0,.055,w));
        light+=vec3(.12,.134,.02)*(.67+rim);
        if(kind==5){
          light=light*.81+vec3(.19,.155,.126)+.1*rim;
          col+=.09*rim*rim;
        }
      }
      if(kind==6){
        float g=sin(130.*(P.y+.32*P.z)+5.*sin(P.x*9.+P.z*6.+P.y*11.));
        col*=.99+.031*g;
        light=vec3(.341,.29,.25)+vec3(.86,.75,.67)*sun*sun+.32*rim+fire*.39;
        light+=artLight*vec3(.32,.4,.29);
        light+=vec3(.28,.25,.22)*pow(max(0.,dot(n,normalize(L+v))),17.);
      }
      if(kind==7)light=vec3(.47,.38,.24)+sun*vec3(.65,.66,.61)+vec3(.33,.17,.07)*mushroom;
      if(kind==8)light+=.19+.43*rim*rim;
      if(kind==11) {
        float u=abs(uv0.x-.5);
        col*=.8+.23*uv0.y+.12*(1.-smoothstep(.0,.059,u))+.033*sin(49.*(uv0.y-.29*u));
        light*=.77+.15*sat(P.y*1.6)+.14*sin(3.*P.x+2.*P.z);
        light+=vec3(.18,.2,.14)*pow(sat(sun),3.)*climate;
        col+=.025*rim*rim;
      }
      if(kind==9)light=vec3(.94+.72*rim);
      vec3 rgb=col*light;
      if(gallery>0. && kind!=9){
        vec3 day=vec3(1.0,.67,.34)*(.55+.91*sun)+vec3(.39,.28,.12)*pow(rim,2.);
        vec3 blue=vec3(.16,.35,.58)*(.78+.92*sun)+vec3(.07,.29,.48)*rim*rim;
        vec3 wash=mix(day,blue,dusk)+vec3(.16,.13,.096)*sin(dusk*3.14159);
        vec3 lit=col*wash*(1.08-.43*spots);
        if(kind==3){
          float wood=dot(col,vec3(.32,.58,.1));
          float blueEdge=smoothstep(19.57,20.59,P.x+.35*(cameraPosition.x-baseOffset.x-20.04*planScale.x)/planScale.x);
          vec3 fiber=mix(vec3(.91,.61,.33),vec3(.23,.48,.68),blueEdge);
          lit=wood*fiber*(.54+.84*sun+.21*rim)*(.98-.29*spots);
        }
        if(kind==1){
          float shafts=sin(11.*P.z+3.29*P.y+5.*P.x+.21*time);
          float top=smoothstep(.21,3.6,P.y);
          vec3 sunset=mix(vec3(.17,.145,.105),vec3(.88,.61,.327),top)*(.88-.56*spots+.07*shafts);
          vec3 twilight=mix(vec3(.023,.057,.106),vec3(.106,.256,.371),top)*(.97-.38*spots);
          vec2 star=vec2(P.x*.93+P.z*.89,P.y*.73)*8.;
          float dotStar=texture2D(grain,(floor(star)+.5)/256.).x;
          twilight+=smoothstep(.89,1.,dotStar)*smoothstep(.84,1.,1.-length(fract(star)-.5))*
               vec3(.83,.84,.75)*top*(.74+.22*sin(time*1.54+dotStar*117.));
          lit=mix(sunset,twilight,dusk)+.024*speckle;
          lit+=vec3(.49,.185,.117)*exp(-1.6*sq((P-vec3(19.96,1.86,.66))*vec3(1.,.67,1.5)));
        }
        if(kind==10)lit=col*mix(vec3(1.29,.99,.69),vec3(.36,.61,.92),dusk)*(.98-.31*spots);
        rgb=mix(rgb,lit,gallery);
      }
      if(kind==1){
        vec3 plaster=vec3(.86,.867,.838)-.081*spots-.22*leaves+.036*speckle;
        rgb=mix(rgb,plaster,west*.41);
        float outLight=1.-smoothstep(-.36,1.34,P.z);
        rgb=mix(rgb,vec3(.68,.619,.498)*(.83+.22*sun)+.03*speckle,.86*outLight*(1.-night));
      }
      if(!dayHall && (kind==2 || kind==10))rgb*=texture2D(ao,P.xz/vec2(45.,9.6)).r;
      if(kind==10 || kind==2 || kind==8)rgb+=speckle*.026;
      if(kind==10)rgb+=fire*vec3(.24,.084,.018)+.054*rim;
      if(kind==0 || kind==3 || kind==4)rgb*=mix(.62,1.,smoothstep(.025,.28,P.y));
      if(dayHall && kind!=9){
        // 上层偏暖、根部偏冷。材料只按叶脊、法线和视角受光，不采样任何阴影图。
        float high=smoothstep(.08,3.52,P.y);
        if(kind==4 || kind==5){
          float through=pow(sat(dot(-v,L)),2.3);
          float sheen=pow(sat(dot(n,normalize(L+v))),15.);
          rgb=rgb*vec3(.91,.99,.91)*(.75+.35*high)+col*vec3(.99,.86,.33)*(.28*through+.105*rim);
          rgb+=vec3(.28,.32,.17)*sheen+.065*rim*rim;
        }
        if(kind==3){
          rgb*=vec3(1.,.93,.96)*(.86+.16*high);
          rgb+=vec3(.21,.12,.054)*pow(rim,2.)*(.35+.65*high);
        }
        if(kind==1){
          vec3 moss=mix(vec3(.108,.153,.122),vec3(.34,.434,.339),.52*high+.43*sun);
          rgb=mix(moss,vec3(.14,.21,.254),dusk)*(.75+.25*high);
          rgb+=vec3(.091,.047,.016)*mushroom+.011*speckle;
        }
        if(kind==10){
          vec3 clay=mix(vec3(.765,.585,.382),vec3(.906,.756,.54),sat(C.r));
          rgb=mix(rgb,clay*(.58+.29*sun),.37*(1.-dusk)*smoothstep(5.54,6.7,P.x));
        }
      }
      if(walk>.1 && P.x>=22.4 && P.x<31.7 && kind!=9){
        float inside=smoothstep(4.92,6.9,P.x)*(1.-west)*(1.-east);
        float moon=spot(P,vec2(24.63,5.12),.88)+spot(P,vec2(27.4,5.68),.72)
                  +spot(P,vec2(26.75,3.16),.74)+spot(P,vec2(29.15,4.89),.71);
        float visibility=1.-occlusion(P);
        vec3 key=vec3(.86,.67,.39)*(night*moon*.94)*(.62+.38*sun);
        float aoGround=texture2D(ao,P.xz/vec2(45.,9.6)).r;
        vec3 lit=rgb*mix(vec3(.71,.76,.86),vec3(1.08,1.06,1.),visibility);
        lit+=key*(.13+.83*col)*(.21+.79*visibility)*(.95-.34*spots);
        if(kind==4||kind==5){
          lit+=vec3(.98,.85,.41)*col*pow(max(0.,dot(-v,L)),3.)*(.09+.72*visibility);
          lit+=vec3(.27,.33,.22)*pow(max(0.,dot(n,normalize(L+v))),22.)*visibility;
        }
        if(kind==3){
          float groove=texture2D(grain,uv0*vec2(.197,.047)).b;
          lit*=.86+groove*.24;
          lit=mix(lit,lit*vec3(.87,1.06,.67),night*.58);
          float lichen=texture2D(grain,P.xz*.044).g+.31*texture2D(grain,uv0*.39).r;
          lit=mix(lit,lit.g*vec3(.76,1.23,.39)+vec3(.046,.065,.009),smoothstep(.53,1.,lichen-P.y*.62)*.88);
        }
        if(kind==0||kind==4)lit*=mix(.68+.32*aoGround,1.,smoothstep(.05,.38,P.y));
        if(kind==1||kind==2||kind==10){
          float glint=pow(sat(dot(n,normalize(v+L))),21.);
          lit+=vec3(1.,.84,.57)*(.13*glint+.06*rim*rim)*(1.-.78*spots)*visibility;
        }
        if(kind==6)lit=mix(rgb,lit,.56);
        rgb=mix(rgb,lit,inside);
      }
      #ifdef GALLERY_WALL
      if(abs(n.y)<.52 && P.z>.034 && P.x<28.08){
        vec3 back=waterSide ? gardenWall(rgb,n,speckle,leaves) : woodlandWall(rgb,n,speckle);
        float visible=smoothstep(.034,.194,P.z)*(1.-smoothstep(26.64,28.08,P.x));
        rgb=mix(rgb,back,visible);
      }else if(n.y<-.52 && P.y>3.94 && P.x>6.3 && P.x<22.24){
        rgb=forestCeiling();
      }
      #endif
      vec3 fog=mix(vec3(.36,.46,.39),vec3(.049,.103,.174),night);
      fog=mix(fog,skyColor(),east);
      float haze=(1.-exp(-max(0.,d-1.45)*(.053+.053*east+.04*night)))*walk;
      haze*=1.-.65*east*smoothstep(.31,.94,v.x);
      #ifdef GALLERY_WALL
      if(!waterSide)haze*=smoothstep(23.,23.52,P.x);
      else if(sideFace)haze*=.3;
      #endif
      gl_FragColor=vec4(mix(rgb,fog,haze),1.);
    }`;
  const surface=(kind=0,col=null)=>material(shadeBody,col===null,{kind:uniform(kind),tint:uniform(color(col===null?0xffffff:col))});
  // 墙面单独编译，不改动地板、玻璃和展品的着色。
  const wall=material(shadeBody,false,{
    kind:uniform(1),tint:uniform(color(0xffffff)),
    glassTree:uniform(texture('glassTree',true)),giantTree:uniform(texture('giantTree',true)),
    mushroomGrove:uniform(texture('mushroomGrove',true)),flowerSea:uniform(texture('flowerSea',true)),
    flowerGrass:uniform(texture('flowerGrass',true)),nightWood:uniform(texture('nightForest',true))
  },{defines:{GALLERY_WALL:1}});
  const floor=surface(2,0xffffff);
  // CAD 轮廓按折线的累计长度展开。取最长墙段作锚点，闭合接缝尽量落在南侧隐蔽处。
  // 仅给漫游的墙材质增加一个属性，原始 UV、顶点位置、碰撞框保持不变。
  function measureMural(geo){
    const pos=geo.attributes.position,nor=geo.attributes.normal;
    const offsets=new Float32Array(pos.count);
    geo.setAttribute('wallOffset',new T.BufferAttribute(offsets,1));
    const shape=geo.parameters?.shapes;
    if(geo.index||!shape?.getPoints)return;
    const key=(x,z)=>Math.round(x*1000)+':'+Math.round(z*1000);
    const at=new Map();
    for(const outline of [shape,...(shape.holes||[])]){
      const pts=outline.getPoints(12);
      if(pts.length<3)continue;
      let start=0;
      for(let j=1;j<pts.length;j++)if(pts[j].y<pts[start].y)start=j;
      const ring=pts.slice(start).concat(pts.slice(0,start));
      let len=0,longest=0,dir=1,originU=0;
      const dist=[];
      for(let j=0;j<ring.length;j++){
        const a=ring[j],b=ring[(j+1)%ring.length],seg=a.distanceTo(b);
        dist.push(len);
        if(seg>longest){
          longest=seg;
          dir=abs(b.x-a.x)>abs(b.y-a.y)?Math.sign(b.x-a.x):Math.sign(b.y-a.y);
          originU=(a.x+b.x+a.y+b.y)*.5-dir*(len+seg*.5)
        }
        len+=seg
      }
      for(let j=ring.length-1;j>=0;j--)at.set(key(ring[j].x,ring[j].y),{u:dist[j],dir,originU,len})
    }
    for(let i=0;i<pos.count;i+=3){
      if(abs(nor.getY(i))>.52)continue;
      const tri=[i,i+1,i+2].map(j=>at.get(key(pos.getX(j),pos.getZ(j))));
      if(!tri.every(Boolean))continue;
      const cut=max(...tri.map(a=>a.u))-min(...tri.map(a=>a.u))>tri[0].len*.5;
      tri.forEach(({u,dir,originU,len},k)=>{
        if(cut&&u<len*.5)u+=len;
        offsets[i+k]=originU+dir*u-pos.getX(i+k)-pos.getZ(i+k);
      })
    }
  }
  const walls=[];
  building.traverse(m=>{
    if(m.isMesh&&[fitMat,shellMat,pierMat,floorMat].includes(m.material)){
      if(m.material!==floorMat)measureMural(m.geometry);
      walls.push([m,m.material])
    }
  });

  // 同区同材质合并网格，枝杈、花丝、护栏都由连续截面扫掠。
  class Batch{
    constructor(g,kind,name){Object.assign(this,{g,kind,name,pos:[],uv:[],col:[],idx:[]});}
    grid(nx,ny,fn,c){
      const b=this.pos.length/3;
      for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
        const u=i/nx,t=j/ny,pt=fn(u,t),paint=typeof c==='function'?c(u,t,pt):c;
        const co=typeof paint==='number'?color(paint):paint;
        this.pos.push(pt.x,pt.y,pt.z);this.uv.push(...(pt.st||[u,t]));
        this.col.push(co.r,co.g,co.b);
        if(i&&j){const a=b+j*(nx+1)+i;this.idx.push(a-nx-2,a-nx-1,a,a-nx-2,a,a-1)}
      }
    }
    ell(p,w,h,d,c,div=10,angle=0,tilt=0){
      this.grid(div,Math.ceil(div*.66),(u,t)=>{
        const a=u*TAU,y=(t-.5)*PI;
        const v=V(cos(y)*w*cos(a),h*sin(y),cos(y)*d*sin(a));
        if(tilt)v.applyAxisAngle(V(0,0,1),tilt);
        if(angle)v.applyAxisAngle(V(0,1,0),-angle);
        return v.add(p)
      },c)
    }
    tube(arr,r,c,n=6,k=0,rough=0){
      const path=new T.CatmullRomCurve3(arr),steps=k||max(2,(arr.length-1)*2);
      const pts=path.getPoints(steps),a=[],b=[];
      let up=V(1,0,0);
      for(let i=0;i<=steps;i++){
        const dir=pts[min(i+1,steps)].clone().sub(pts[max(0,i-1)]).normalize();
        if(abs(dir.dot(up))>.98)up=V(0,0,1);
        const side=V().crossVectors(dir,up).normalize();

        up=V().crossVectors(side,dir).normalize();a.push(up);b.push(side)
      }
      this.grid(n,steps,(u,t)=>{
        const i=Math.round(t*steps),j=Array.isArray(r)?t*(r.length-1):0;
        const size=typeof r==='number'?r:mix(r[Math.floor(j)],r[Math.ceil(j)],j%1);
        const rad=size*(1+rough*(sin(6*PI*u+4*t)+.45*sin(16*PI*u-7*t)));
        const v=pts[i].clone().addScaledVector(a[i],rad*cos(TAU*u)).addScaledVector(b[i],rad*sin(TAU*u));
        if(this.kind===3)v.st=[u*max(.29,size*3.4),t*1.4];return v;
      },c)
    }
    finish(mat){
      if(!this.pos.length)return;
      const geo=new T.BufferGeometry();
      for(const [attr,data,n] of [['position',this.pos,3],['color',this.col,3],['uv',this.uv,2]])
        geo.setAttribute(attr,new T.Float32BufferAttribute(data,n));
      geo.setIndex(this.idx);geo.computeVertexNormals();
      this.pos=this.col=this.uv=this.idx=null;
      return put(this.g,geo,mat||surface(this.kind),null,this.name)
    }
  }
  function leaf(b,p,a,l,h,w,bend,c,large=false,tilt=.22){
    const center=t=>offset(p,a,l*t,h*t+bend*sin(PI*t));
    b.grid(large?6:2,large?18:3,(u,t)=>{
      const side=(2*u-1),sz=w*pow(max(0,sin(t*PI)),.7),twist=tilt+sin(t*4)*.23;
      const v=offset(center(t),a+PI/2,sz*side*cos(twist),sz*(side*sin(twist)+.22*abs(side)));
      return v
    },(u,t)=>tone(c,(.65+.43*t)*(1-.095*abs(2*u-1))));
    if(large)b.tube(Array.from({length:9},(_,i)=>center(i/8)),[w*.075,w*.029,.001],blend(c,0xf8d68b,.41),5,20)
  }
  const glass=material(`
    void main(){
      #include <clipping_planes_fragment>
      vec3 v=normalize((cameraPosition-baseOffset)/planScale-P);
      float f=1.-abs(dot(v,normalize(N)));
      float e=smoothstep(30.,33.,P.x);
      vec3 col=mix(vec3(.64,.86,.83),skyColor()+.12,e);
      float shine=pow(max(0.,sin(P.z*2.1-P.x*2.7-P.y*1.4+v.x*1.3)),16.);
      gl_FragColor=vec4(col+.14*shine,.072+.28*f*f+.074*shine);
    }`,false,{}, {transparent:true,depthWrite:false});
  const plane=(g,m,x,y,z,w,d)=>{const o=panel(g,m,V(x,y,z),w,d,0);o.rotation.x=-PI/2;return o};
  function polygon(g,m,points,y){
    const s=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
    const o=put(g,new T.ShapeGeometry(s),m,V(0,y,0));o.rotation.x=-PI/2;return o;
  }
  const entrance=window.waterEntrance;
  const {mirror,water}=entrance.build({T,west,ceiling,wall,measureMural,V,group,plane,polygon,put,material,basic,uniform,Batch,obstacle,box,surface,tone});
  // 3 区的两条栈道与观景平台直接读 routes.js：坡度、宽度、落点都由数据决定。
  const R=window.EXHIBIT_ROUTES,plat=R.platform,deckHeight=plat.height,clearance=.29/S;
  function lane(seg){
    const pts=seg.pts,half=seg.half,cum=[0],dirs=[];
    for(let i=1;i<pts.length;i++){
      const l=hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
      cum.push(cum[i-1]+l);dirs.push([(pts[i][0]-pts[i-1][0])/l,(pts[i][1]-pts[i-1][1])/l])
    }
    const total=cum[cum.length-1];
    // 折点取两侧法线的角平分线并按夹角放大，偏移线在折点两侧保持等距。
    const nrm=pts.map((p,i)=>{
      const a=dirs[max(0,i-1)],b=dirs[min(i,dirs.length-1)];
      const nx=-(a[1]+b[1]),nz=a[0]+b[0],l=hypot(nx,nz);
      return [nx/l/max(.3,(1+a[0]*b[0]+a[1]*b[1])/l),nz/l/max(.3,(1+a[0]*b[0]+a[1]*b[1])/l)]
    });
    // 末端接平台时把接口边摆正到平台西缘，避免斜切出一条缝。
    const last=pts.length-1;
    if(abs(pts[last][0]-plat.x0)<.02&&dirs[last-1][0]>.9)nrm[last]=[0,1];
    return {
      half,pts,cum,total,
      at(s,d=0,h=0){
        s=max(0,min(s,total));
        let i=1;while(i<cum.length-1&&cum[i]<s)i++;
        const t=(s-cum[i-1])/(cum[i]-cum[i-1]),na=nrm[i-1],nb=nrm[i];
        return V(mix(pts[i-1][0],pts[i][0],t)+mix(na[0],nb[0],t)*d,deckHeight*s/total+.041+h,
          mix(pts[i-1][1],pts[i][1],t)+mix(na[1],nb[1],t)*d)
      },
      near(x,z){
        let best=Infinity,s=0;
        for(let i=1;i<pts.length;i++){
          const dx=pts[i][0]-pts[i-1][0],dz=pts[i][1]-pts[i-1][1];
          const t=clamp(((x-pts[i-1][0])*dx+(z-pts[i-1][1])*dz)/(dx*dx+dz*dz));
          const d=hypot(x-pts[i-1][0]-dx*t,z-pts[i-1][1]-dz*t);
          if(d<best){best=d;s=cum[i-1]+t*(cum[i]-cum[i-1])}
        }
        return {d:best,s}
      }
    }
  }
  const W1=lane(R.segments.find(s=>s.id==='W1')),W2=lane(R.segments.find(s=>s.id==='W2'));
  const mouth1=W1.pts[W1.pts.length-1][1],mouth2=W2.pts[W2.pts.length-1][1];
  const laneClear=(x,z,m=0)=>W1.near(x,z).d>W1.half+m&&W2.near(x,z).d>W2.half+m;
  const onLane=(L,x,z)=>L.near(x,z).d<=L.half;
  const inPlatform=(x,z)=>x>=plat.x0&&x<=plat.x1&&z>=plat.z0&&z<=plat.z1;
  // 平台西缘只在两条栈道的接口处敞开，其余三边和西缘其余段落都有护栏。
  function onPlatform(x,z){
    if(x<plat.x0||x>plat.x1-clearance||z<plat.z0+clearance||z>plat.z1-clearance)return false;
    if(x>plat.x0+clearance)return true;
    return abs(z-mouth1)<=W1.half-clearance||abs(z-mouth2)<=W2.half-clearance
  }
  function level(x,z){
    if(x>2.1&&x<8.7&&z>1.86&&z<8.64){
      const depth=entrance.N(x,z),d=entrance.D(x,z);
      return .073*smooth((x-2.13)/.54)*smooth((depth+.275)/.65)*smooth((d-.42)/.47)
        *(1-smooth((depth-.89)/.22))
    }
    if(inPlatform(x,z))return deckHeight;
    const a=W1.near(x,z),b=W2.near(x,z);
    if(a.d<=W1.half)return deckHeight*a.s/W1.total;
    if(b.d<=W2.half)return deckHeight*b.s/W2.total;
    return 0
  }
  // 栈道、平台、出口门前可以走；3 区其余地面留给阶段 3 的林下森林。
  function edgeBlock(x,z){
    if(z<.42)return false;
    if(onPlatform(x,z))return false;
    if(W1.near(x,z).d<=W1.half-clearance||W2.near(x,z).d<=W2.half-clearance)return false;
    if(x>27.4&&x<29&&z<.8)return false;
    return !(x<W2.pts[0][0]+.12&&W1.near(x,z).d>W1.half+.05)
  }
  // 地面路网到 (x,z) 的最近点，以及到路带边缘的距离（图纸米）。陈设靠它让开夯土路。
  const routeNear=(x,z)=>{
    let best=1e9,qx=0,qz=0;
    for(const s of R.segments){
      if(s.id==='W1'||s.id==='W2')continue;
      for(let i=1;i<s.pts.length;i++){
        const a=s.pts[i-1],b=s.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
        const t=l?max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0,ux=a[0]+dx*t,uz=a[1]+dz*t;
        const d=hypot(x-ux,z-uz)-s.half;
        if(d<best){best=d;qx=ux;qz=uz}
      }
    }
    return {d:best,qx,qz}
  };
  const figures=window.growGalleries({T,H,ceiling,V,offset,radial,Batch,elm,night,material,shadow,block,leaf,
    tone,blend,routeNear,W1,W2,entrance,hiddenInPlan,laneClear});
  seed=1595864817;

  // 菌落。入门方向取自实测路心，南侧一间朝向 S7 第一个转角，避开原先 S6 侧的树根。
  {
    const chan=new Batch(cap,7,'金色菌褶与绒面菌柄'),lip=new Batch(cap,9,'圆室洗墙灯'),
          inside=new Batch(cap,10,'嵌铜门槛与室内地板'),trim=new Batch(cap,6,'菌类图谱 · 白橡框'),
          mossBed=new Batch(cap,0,'菌足苔垫'),sprouts=new Batch(cap,4,'卷蕨与林下芽');
    const anchor=(id,i)=>R.segments.find(s=>s.id===id).pts.at(i);
    const cluster=[
      {x:10.643,z:7.866,r:.75,entry:anchor('S6',-1)},{x:10.1,z:7.06,r:.37},{x:11.318,z:7.921,r:.33},
      {x:12.3,z:8.28,r:.40},{x:12.9,z:8.0,r:.22},{x:13.44,z:8.19,r:.46},
      {x:13.879,z:7.349,r:.75,entry:anchor('S7',6)},{x:12.05,z:5.81,r:.73,entry:anchor('S7',1)},
      {x:13.11,z:5.73,r:.33},{x:12.58,z:5.17,r:.37},
      {x:14.39,z:5.42,r:.13},{x:14.52,z:5.30,r:.13},{x:14.30,z:5.28,r:.13}
    ];
    // 单独的纤维与透光材质。UV 的横轴沿菌柄周向，纵轴顺菌褶从地面翻过伞缘。
    const velvet=material(`
      void main(){
        #include <clipping_planes_fragment>
        vec3 eye=normalize(cameraPosition-(P*planScale+baseOffset));
        vec3 n=normalize(N); if(dot(n,eye)<0.) n=-n;
        vec3 L=normalize(vec3(-.46,.87,.33));
        float lam=.52+.48*dot(n,L), top=smoothstep(1.98,2.16,uv0.y);
        float gill=smoothstep(.85,1.5,uv0.y)*(1.-smoothstep(1.95,2.12,uv0.y));
        float w=uv0.x+.006*sin(uv0.x*50.+uv0.y*4.5);
        float f=texture2D(grain,vec2(w*1.32,uv0.y*.134)).r-.5;
        float silky=texture2D(grain,vec2(w*3.3,uv0.y*.29)).r-.5;
        float grainy=texture2D(grain,(P.xz+P.y*vec2(.37,.9))*.91).r-.5;
        vec3 rgb=C*(1.+(.145*f+.105*silky)*(1.-.58*top)+.086*grainy);
        vec3 base=mix(vec3(.42,.308,.236),vec3(1.09,1.,.93),lam);
        base+=vec3(.23,.114,.03)*pow(1.-sat(dot(eye,n)),2.);
        base+=gill*vec3(.42,.314,.10)*(.95+.15*sin(69.*w));
        base+=top*vec3(.4,.29,.15)*pow(sat(dot(n,normalize(L+eye))),18.);
        rgb*=base;
        rgb*=.55+.45*smoothstep(.0,.42,P.y);
        rgb+=vec3(.145,.079,.012)*gill;
        // 弧框后的藏灯，距离按菌柄内壁展开，暖光仅影响这一座蘑菇屋。
        vec2 arcPos=P.xz-vec2(12.05,5.81);
        if(length(arcPos)<.36 && P.y<1.52){
          float theta=acos(clamp(dot(normalize(arcPos),vec2(-.823,-.568)),-1.,1.));
          vec2 q=vec2(.824*theta,abs(P.y-.78)*2.)-vec2(.622,.292);
          float warm=exp(-5.5*length(max(q,0.)));
          rgb+=warm*vec3(.33,.223,.081);
        }
        gl_FragColor=vec4(mix(rgb,vec3(.36,.46,.39),walk*.34*smoothstep(3.,11.,distance(P,(cameraPosition-baseOffset)/planScale))),1.);
      }`,true);
    const deck=(x,z,phi,length,side,y)=>V(x+cos(phi)*length-sin(phi)*side,y,z+sin(phi)*length+cos(phi)*side);
    let state=39749;
    const jitter=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    for(const [j,m] of cluster.entries()){
      const {x,z,r,entry}=m,room=!!entry,near=routeNear(x,z),sr=room?.403:r*.339,si=.342;
      const sh=room?(j===0?2.32:j===6?2.27:2.61):
        max(.95+r*2.78+.17*sin(j*2.46),near.d<r*1.08?1.54:0);
      const door=room?Math.atan2(entry[1]-z,entry[0]-x):0,half=.76;
      const phase=j*2.446,k=room?1:r/.75,n=room?96:r>.3?48:30;
      const wave=a=>.094*sin(4*a+phase)+.055*sin(7*a+1)+.024*sin(15*a+phase);
      const circle=(a,rad,h,v=0)=>{
        const p=radial(a,rad,h);
        const lean=(room?0:.211*r)*smooth(h/sh);
        p.x+=x+cos(phase)*lean;p.z+=z+sin(phase)*lean;
        p.st=[a/TAU,v];return p;
      };
      const stem=(a,t,inn=false)=>{
        const rib=.025*cos(11*a+t*2.7)+.014*cos(21*a-3*t)+.011*sin(34*a+t*4);
        return circle(a,inn?si:sr*(.979+rib+.16*pow(1-t,5)+.055*t**6+(room?.151*pow(t,6):.24*pow(t,4)+.14*cos(t*6.07))),.028+sh*t,t);
      };
      const jamb=.89/sh,arch=q=>jamb+(.57/sh)*sqrt(max(0,1-q*q));
      if(room){
        const arc=TAU-2*half,wallColor=(u,t)=>blend(0xad7245,0xf8d8a8,.43+.34*sin(t*PI)+.22*cos(35*u+3*sin(5*t)));
        for(const inn of [false,true]){
          const col=inn?wallColor:0xffe7ba;
          chan.grid(n,18,(u,t)=>stem(door+half+u*arc,t,inn),col);
          chan.grid(32,8,(u,t)=>stem(door+half*(u*2-1),mix(arch(u*2-1),1,t),inn),col);
        }
        for(let i=0;i<44;i++){
          const a=door+half+i*arc/44,p=circle(a,.371,0),q=circle(a+arc/44,.371,0);
          obstacle(p.x,p.z,q.x,q.z,.032)
        }
        const reveal=(a,h,t)=>stem(a,h,true).lerp(stem(a,h),t);
        chan.grid(32,4,(u,t)=>reveal(door+(2*u-1)*half,arch(2*u-1),t),0xeab77b);
        for(const s of [-1,1]){
          const a=door+s*half;
          chan.grid(5,10,(u,t)=>reveal(a,jamb*t,u),0xdca265);
          const edge=Array.from({length:10},(_,i)=>stem(a,jamb*i/9));
          for(let i=1;i<=16;i++){
            const q=cos(i*PI/32);
            edge.push(stem(door+s*half*q,arch(q)))
          }
          chan.tube(edge,.013,0xffe8b0,7,44);
          const innerEdge=edge.map(p=>p.clone().lerp(V(x,p.y,z),.12));
          lip.tube(innerEdge,.005,0xffd18b,5,40)
        }
        const ring=(rad,h)=>Array.from({length:65},(_,i)=>circle(TAU*i/64,rad,h));
        inside.grid(64,2,(u,t)=>circle(u*TAU,sr*t,.045),0xc7aa80);
        trim.tube(Array.from({length:49},(_,i)=>circle(door+half+i*arc/48,si-.008,.059)),.011,0x825324,6,62);
        // 保持原路网，门槛铺到路缘即止。
        const len=hypot(entry[0]-x,entry[1]-z)-(j===0?.35:.28);
        const step=(u,t)=>deck(x,z,door,mix(.271,len,t),(u*2-1)*(.218+.02*t),.042);
        inside.grid(4,3,step,0x95734f);
        for(const side of [0,1])trim.tube([step(side,0),step(side,1)],.005,0xf2cd82,5);
        chan.grid(64,6,(u,t)=>circle(u*TAU,sr*t,sh+.03+.081*(1-t)),0xd5a060);
        lip.tube(ring(si-.02,sh+.008),.008,0xffde96,6,72);
        for(let i=0;i<32;i++){
          const a=TAU*i/32;
          chan.tube([circle(a,.336,sh-.001),circle(a+.27,.24,sh+.022),circle(a+.5,.015,sh+.101)],[.009,.015,.001],0xffdb91,4,10);
        }
        // 背墙两幅无文字的浮雕样卡，保留换展空间；样卡及框线一批绘制。
        if(j!==7)for(const [i,a] of [door+PI-.445,door+PI+.445].entries()){
          const pt=(u,v,d=0)=>deck(x,z,a,.308-d,u,.801+v);
          trim.grid(2,2,(u,v)=>pt((u-.5)*.20,(v-.5)*.318),0xfff0d0);
          for(const s of [-1,1]){
            trim.tube([pt(.102*s,-.156),pt(.102*s,.156)],.007,0xd79d5c,6);
            trim.tube([pt(-.106,.159*s),pt(.106,.159*s)],.007,0xc1884d,6)
          }
          for(let h=0;h<3;h++){
            const xx=[0,.043,-.043][h],yy=[.061,-.014,-.028][h],w=[.056,.029,.023][h];
            trim.tube([pt(.8*xx,-.114,.006),pt(xx-.006,yy-.043,.008),pt(xx,yy,.009)],[w*.23,w*.12,w*.17],0xdaac66,5,8);
            trim.grid(10,3,(u,t)=>pt(xx+(u*2-1)*w,yy+w*sqrt(max(0,1-(u*2-1)**2))*(t*.75-.15),.009),
              (u,t)=>blend(0xffcb63,i?0xbc6020:0xa44319,t))
          }
          for(let h=-5;h<=5;h++){
            trim.tube([pt(h*.009,-.117,.011),pt(h*.011,-.073-.02*cos(h*4),.013)],[.009,.0001],h%2?0x536a30:0x9a983f,4,2)
          }
          lip.ell(pt(0,.489,.074),.021,.009,.021,0xffedc4,10);
        }
      }else{
        chan.grid(n,12,(u,t)=>stem(u*TAU,t),0xf8dcac);
        block(x,z,sr*1.12)
      }
      // 同一曲面连续生成下方的扇状褶片、肉质卷边和略微下凹的伞面。
      const flare=(a,t)=>{
        // 伞沿在门上方伸出。向墙的一侧沿原轮廓收短，窄点的伴生菌仍保持体量。
        const side=room?smooth(.37+.87*cos(a-door)):smooth(.4+.72*cos(a-Math.atan2(6.72-z,12.23-x)));
        const wide=room?.972+.30*side:1.07+.22*side;
        const p=stem(a,1),rim=circle(a,r*(wide+.41*wave(a)),
          .028+sh+r*(.469+wave(a)+.081*sin(a+phase)));
        const f=t*t*(1.42-.42*t);
        p.x=mix(p.x,rim.x,f);p.z=mix(p.z,rim.z,f);
        p.y=mix(p.y,rim.y,sin(t*PI/2));p.st[1]=1+t;return p
      };
      chan.grid(n,8,(u,t)=>flare(u*TAU,t),(u,t)=>blend(0xe6ab71,0xf69932,t));
      const fins=room?71:r>.3?38:19;
      for(let i=0;i<fins;i++){
        const base=i*TAU/fins, early=i%2===0,amp=(.068+.046*jitter())*r;
        const overDoor=room&&cos(base-door)>.66;
        const start=early?-(overDoor?.285:.76+.24*jitter()):.075+.22*jitter();
        chan.grid(4,room?14:8,(u,t)=>{
          const f=mix(start,.997,t),a=base+(u-.5)*4.9/fins*smooth(4*t)+.04*sin(4*f+phase+base*3);
          const p=f<0?stem(a,1+f*.39):flare(a,f);
          const w=pow(max(0,sin(PI*t)),.79),d=amp*w*(sin(PI*u)-.12)*(.37+.63*smooth(f+.58));
          p.x+=cos(a)*d*max(0,.71-f);p.z+=sin(a)*d*max(0,.71-f);
          p.y-=d*smooth((f+.13)*2);return p;
        },(u,t)=>blend(0xffe7ba,blend(0x9e4b12,early?0xffdf91:0xffba48,
          .06+.91*sin(PI*u)+.03*sin(13*t)),smooth(2.3*t)))
      }
      const top=(a,t)=>{
        const rim=flare(a,1);
        const tip=circle(a,0,.028+sh+r*(.624+.055*sin(phase)));
        const f=1-cos(PI*t/2);
        rim.lerp(tip,f).addScaledVector(radial(a),r*.05*sin(TAU*t));
        rim.y+=r*(.092*sin(PI*t)+.056*sin(TAU*t)+.035*sin(3*PI*t));
        rim.st[1]=2+t;return rim;
      };
      chan.grid(n,room?15:10,(u,t)=>top(u*TAU,t),(u,t)=>
        blend(0xffce72,j%3?0xd77926:0xb8501d,clamp(.81*sin(PI*.69*t)+.13*sin(39*u+3*t)**2)));
      // 蕨与苔只在门洞两侧、路带以外生长。
      const count=room?21:r>.2?10:4;
      for(let i=0;i<count;i++){
        const a=door+(room?1.01:0)+(i+.5)/count*(TAU-(room?2.02:0));
        const w=(.073+.084*jitter())*k, p=circle(a,sr*1.13+w*.28,.047);
        if(routeNear(p.x,p.z).d<w*1.86)continue;
        mossBed.ell(p,w,.69*w,w*.82,blend(0x3d5522,0x8c973b,jitter()),8);
        for(let n=0;n<5;n++){
          const b=a+2.4*n;
          if(room&&cos(a-b)<.09)continue;
          leaf(sprouts,p,b,w*(.88+.84*jitter()),w*(2.45+3.96*jitter()),w*.49,w*1.4,
            blend(0x476835,0xaeb942,jitter()));
        }
        if(i%3===1 && room){
          const curl=[p,offset(p,a,w*.15,w*2.25)];
          for(let j=0;j<18;j++){
            const th=j*.447,len=w*(.63-j*.030);
            curl.push(offset(p,a,w*.53-cos(th)*len,w*3.85+sin(th)*len))
          }
          sprouts.tube(curl,[.016,.011,.005],0xb2ba48,6,31)
        }
        if(i%2===0){
          chan.tube([circle(a,sr*.972,.42*k),circle(a-.047,sr*1.16,.12*k),offset(p,a,w*1.29,-.019)],
            [w*.008,w*.29,w*.015],0xd9ad73,6,8);
        }
      }
    }
    // 低矮的苔丘及叶丛，给门前、底座和路面留足余量。
    for(let i=0;i<365;i++){
      const x=9.86+4.83*jitter(),z=4.94+3.42*jitter();
      const w=.062+.14*jitter(),p=V(x,.039,z);
      if(routeNear(x,z).d<1.7*w||cluster.some(m=>{
        const dx=x-m.x,dz=z-m.z;
        if(hypot(dx,dz)<(m.entry?.42:m.r*.28)+w*1.33)return true;
        if(!m.entry)return false;
        const a=Math.atan2(m.entry[1]-m.z,m.entry[0]-m.x);
        return dx*cos(a)+dz*sin(a)>0&&abs(dx*sin(a)-dz*cos(a))<.26+1.36*w
      }))continue;
      mossBed.ell(p,w,w*(.32+.4*jitter()),w*.9,blend(0x334419,0x83952b,jitter()),7);
      for(let j=0;j<8;j++)leaf(sprouts,p,j*2.4+i,w*(.81+.69*jitter()),w*(2.74+4.91*jitter()),w*.49,w*1.46,
        blend(0x314f26,0x829936,jitter()));
    }
    // 蘑菇丛中的高蕨与阔叶。叶冠与根盘共享净距，避开伞柄、路面及三间圆室门前的踏步。
    const fronds=new Batch(cap,4,'伞下 · 阔叶与羽状高蕨'),rachis=new Batch(cap,0,'伞下 · 叶轴和侧脉');
    function mushroomBed(x,z){
      let gap=min(routeNear(x,z).d-.034,x-9.71,14.71-x,z-4.91,8.67-z);
      if(z<5.69&&x<12.48)gap=min(gap,z-5.427);
      for(const m of cluster){
        const dx=x-m.x,dz=z-m.z;
        gap=min(gap,hypot(dx,dz)-(m.entry?.467:m.r*.426));
        if(!m.entry)continue;
        const u=m.entry[0]-m.x,v=m.entry[1]-m.z,t=clamp((dx*u+dz*v)/(u*u+v*v));
        gap=min(gap,hypot(dx-u*t,dz-v*t)-.268)
      }
      return gap
    }
    const islands=[];
    function thicket(x,z,h,feathery){
      const r=min(.55,mushroomBed(x,z)*.96);
      if(r<.119||islands.some(q=>hypot(x-q.x,z-q.z)<.55*(r+q.r)+.118))return;
      islands.push({x,z,r});
      const base=V(x,.044,z),phase=TAU*jitter(),H=min(h,.64+r*3.69);
      const c=blend(0x376831,0x95b940,jitter()*.79);
      mossBed.ell(base,r,.132*r+.043,r*.94,tone(c,.68),9);
      for(let j=0;j<(feathery?6:9);j++){
        const a=phase+2.39996*j,f=j/(feathery?6:9);
        const L=r*(.565+.34*f),ht=H*(1-.53*f)*(.88+.13*jitter());
        const mid=t=>offset(base,a,L*t**1.83,ht*(.667*t+.50*sin(2.81*t)));
        const shade=tone(c,.88+.34*jitter());
        rachis.tube(Array.from({length:11},(_,k)=>mid(k/10)),[.014,.01,.005,.001],blend(shade,0xe1ec83,.51),5,14);
        if(feathery){
          for(let i=0;i<12;i++)for(const side of [-1,1]){
            const t=.19+i*.064+.011*side,u=mid(t),d=r*(.17+.43*sin(PI*t))*(.86+.14*jitter());
            leaf(fronds,u,a+side*(1.43-.62*t),d,d*(.51-.76*t),d*.174,d*.19,
              tone(shade,(.61+.49*t)*(.88+.25*jitter())),false,side*.27)
          }
        }else{
          // 叶面由两侧微微翻起，叶尖朝外下垂，叶柄与中脉共线。
          const w=r*(.35+.161*jitter()),curl=.34*sin(a*7);
          const surface=(v,t)=>{
            const b=sin(PI*t)**.75,k=w*v*b*(.979+.038*sin(t*34+a));
            const q=offset(mid(t),a+PI*.5,k,k*(curl+.29*v+.16*sin(4*t)));
            return q;
          };
          fronds.grid(6,14,(u,t)=>surface(2*u-1,t),(u,t)=>tone(shade,(.49+.58*t)*(.96+.092*sin(PI*u))));
          if(r>.211)for(let n=1;n<6;n++)for(const side of [-1,1]){
            const t=n*.126;
            rachis.tube([mid(t),surface(.45*side,t+.097),surface(.91*side,t+.166)],[.003,.0017,.0002],blend(shade,0xeddb86,.43),3,4)
          }
        }
      }
    }
    for(const clump of [
      [10.08,7.51,1.59,true],[10.11,6.47,1.62,false],[11.28,8.29,1.54,true],
      [11.79,8.32,1.99,false],[12.59,8.26,1.38,true],[13.88,8.25,1.72,false],
      [11.56,6.016,1.21,false],[12.34,6.72,1.02,true],[12.67,6.29,1.36,false],
      [13.44,5.24,1.74,true],[13.88,5.16,1.99,false],[14.21,5.21,1.36,true],
      [14.42,6.79,1.51,true],[14.54,7.55,1.86,false]
    ])thicket(...clump);
    for(let i=0;i<190;i++)thicket(9.96+4.59*jitter(),5.12+3.36*jitter(),.74+1.07*jitter(),i%3!==1);
    fronds.finish();rachis.finish();
    chan.finish(velvet);inside.finish();trim.finish();lip.finish();mossBed.finish();sprouts.finish();
  }


  // B6–B7 由花入草。先排有独立朝向的高花，再铺细花和成簇的穗草。
  {
    const meadow=new Batch(poppy,0,'苔丘与草甸'),stems=new Batch(poppy,4,'卷叶与花梗'),
          petals=new Batch(poppy,5,'绉纱花海'),seeds=new Batch(poppy,7,'雄蕊与花托'),
          blades=new Batch(poppy,4,'高草与芒穗');
    let state=17121641;
    function pick(a=0,b=1){
      state=(Math.imul(1664525,state)+1013904223)>>>0;
      return mix(a,b,state/4294967296)
    }
    // 扣除圆厅外墙、设备间、南门和 B/C 预留区。托框正面留出从主路走近看的开口。
    function room(x,z){
      const road=routeNear(x,z).d;
      if(road<.06)return 0;
      if(z>5.42){
        const gate=max(abs(x-15.86)-.46,z-7.43);
        const wall=max(17.32-x,6.48-z);
        return min(road,x-14.62,8.91-z,gate,wall,17.96-x,
          hypot(x-15.12,z-7.92)-.34,hypot(x-16.64,z-7.74)-.34,
          hypot(x-15.86,z-7.32)-.29,8.76-z-.45*max(0,x-16.43))
      }
      if(x<18.3){
        // 设备间北缘还有 CAD 的折墙，避免花茎穿过墙脊。
        const ridge=max(x-16.2,z-4.995);
        return min(road,ridge,x-14.64,z-3.47,max(17.75-x,z-3.73))
      }
      return min(road,5.13-z,21.53-x,z-.73,max(x-18.49,z-3.78),max(abs(x-20.73)-.46,abs(z-3.49)-.415))
    }
    const shades=[0xff7462,0xffc44c,0xffeed5,0xf692ac,0xdd5981,0xcd98dc];
    // 花瓣在径向展开，绉褶随花瓣变宽而分岔，花心向光，背面仍有透光的薄边。
    function flower(x,z,h,r,dir,co){
      const space=room(x,z),large=r>.345,big=r>.475;
      const p=V(x,.034,z),lean=min(.46*space,r*pick(.04,.225));
      const top=offset(p,dir,lean,h),mid=offset(p,dir-1.9,min(.31*r,.31*space),h*.62);
      if(x<16.23&&z<5.42&&large){
        top.z=max(top.z,5.05+.57*r);
        mid.z+=.035;
      }
      const n=radial(dir,1,big?pick(-.52,-.082):large?pick(-.27,.39):pick(.25,1.6)).normalize();
      const left=radial(dir+PI*.5),up=V().crossVectors(left,n).normalize();
      const polar=(a,d,v)=>{
        const p=top.clone().addScaledVector(left,r*d*cos(a))
          .addScaledVector(up,r*d*sin(a)).addScaledVector(n,r*v);
        // 设备间折墙、圆厅西墙和北侧弧形墙边，花瓣转向天光，保持连续弧面。
        if(p.x<16.225&&z<5.42&&p.z<5.034){p.y+=.49*(5.034-p.z);p.z=5.034+.055*(top.z-5.034)}
        if(z>6.45&&x>16.3){
          const border=17.25-.46*max(0,p.z-7.98);
          if(p.x>border){p.y+=.34*(p.x-border);p.x=border+.027*(p.x-border)}
        }
        return p;
      };
      stems.tube([p,mid,top],[r*.089,r*.049,r*.036],0x718847,large?7:4,large?10:3);
      const count=large?7:6;
      for(let i=0;i<(large?5:2);i++){
        const a=dir+i*2.4,l=min((i>2&&h>2.45?.96:.68)*space,pick(.55,1.04)*r);
        leaf(stems,p.clone().lerp(mid,.08+i*.18),a,l,l*pick(.36,1.32),l*.31,l*.48,tone(0x799447,pick(.72,1.18)),big&&i>1)
      }
      for(let j=0;j<count;j++){
        const theta=j*TAU/count,scale=pick(.86,1.02),cc=tone(co,pick(.89,1.06)),cup=pick(.14,.4);
        petals.grid(big?14:large?10:5,big?10:large?7:4,(u,t)=>{
          const f=2*u-1,a=theta+(.28+.42*sqrt(t))*f*(large?1:1.21)+.14*t;
          const ripple=(.047*sin(14*u+j+2*t)+.023*sin(34*u-j-t))*t*t;
          const d=(.025+.96*t)*(1-.25*f*f+ripple)*scale;
          return polar(a,d,cup*t*t+.115*sin(PI*t)+t*(.14*f*f+.08*f)+ripple)
        },(u,t)=>blend(0x532535,blend(cc,0xffecde,.37*t*t),smooth(t*2.93)))
      }
      seeds.ell(polar(0,0,.13),r*.161,r*.153,r*.159,large?0x562837:0xda841f,large?10:5);
      if(!large)return;
      // 交错两轮花丝，花药和下方的萼片均为几何体。
      for(let i=0;i<26;i++){
        const a=i*2.39996,v=pick(.24,.37),end=polar(a,i%2?.245:.184,v);
        seeds.tube([polar(a,.045,.05),end],[.011*r,.007*r],0xe78c32,3,1);
        seeds.ell(end,.029*r,.035*r,.021*r,i%3?0xffb53b:0xa44819,4,a)
      }
      for(let k=0;k<5;k++)stems.grid(2,4,(u,t)=>polar(k*TAU/5+.49*(2*u-1),.08+.25*t,.16*t-.082),0x839542);
      block(x,z,.071);
    }
    // 花梗在路边扎根，花盘在两人高处越过小径。按冠幅和花心方向算边界，
    // 不按细茎到路缘的距离把整朵花缩成小花。近处一层为观众留出看画的开口。
    const leaders=[
      [15.07,6.57,1.61,.425,-.81,3],[15.13,7.05,2.72,.693,-1.33,0],
      [15.28,8.24,2.14,.56,-1.04,5],[15.93,8.21,3.009,.705,-1.84,2],
      [16.65,8.27,2.19,.53,-1.99,1],[16.805,7.19,2.83,.813,-2.31,3],
      [16.72,6.53,1.48,.481,-2.59,0],[17.076,6.77,1.97,.483,-1.77,1],
      [17.51,6.36,1.13,.31,-2.08,2],[16.85,4.62,1.48,.459,2.37,1],
      [16.82,4.13,2.28,.54,1.54,4],[17.39,4.41,2.91,.786,2.10,3],
      [17.79,4.52,1.89,.598,2.35,0],[17.24,4.81,1.09,.314,2.19,2],
      [17.89,4.27,2.59,.463,1.29,1],[18.08,4.36,1.28,.278,1.15,3],
      [15.38,5.15,2.48,.604,1.78,1],[15.99,5.12,3.09,.555,1.43,5],
      [15.29,6.37,3.01,.633,-1.53,2],[16.54,6.36,2.35,.642,-1.06,5]
    ];
    // 检查花冠浸入固定墙面的风险。窄花台上的花向路心弯出。
    function specimen(x,z,h,r,a,k){
      const gap=room(x,z);
      if(gap<.078)return;
      const size=min(r,(3.92-h)/1.18,h>=1.28+r*1.23?r:.78*gap);
      if(size>.104)flower(x,z,h,size,a,shades[k])
    }
    for(const row of leaders)specimen(...row);
    // 每个草簇内的叶子有各自的弧度、叶脊和颜色，外沿自然下垂。
    function clump(p,w,h,amount){
      const phase=pick(0,TAU),c=blend(0x517446,0xd4c05e,pick(.03,.65)+amount*.17);
      for(let k=0;k<13;k++){
        const a=phase+k*2.4,l=w*pick(.35,.98),j=h*pick(.53,1.14);
        const tip=j*(1-.47*l/w),width=pick(.015,.038);
        blades.grid(1,5,(u,t)=>{
          const pt=offset(p,a,l*t*t,j*t+(.28*j-tip*.28)*sin(PI*t)-.48*(j-tip)*t*t*t);
          return offset(pt,a+PI/2,(u-.5)*width*(1.14-t),u*.006*(1-t))
        },(u,t)=>tone(c,.38+.68*t+.096*u))
      }
      if(amount>.26&&pick()<.43){
        const q=offset(p,phase,.46*w,h*1.17),t=offset(q,phase,.24*w,.16*h);
        blades.tube([p,q,t],[.005,.003,.001],0xa99a5b,3,5);
        for(let j=0;j<8;j++){
          const a=phase+j*2.4,base=q.clone().lerp(t,j/8);
          leaf(blades,base,a,.024,.062,.009,.003,j%3?0xf7da94:0xffefc5)
        }
      }
    }
    // 野花顺着地势从绉瓣大花渐变至细茎波斯菊，草穗在 U 形步道中央最高。
    function daisies(p,w,h,co){
      const a=pick(0,TAU),q=offset(p,a,.31*w,h),r=min(.61*w,pick(.066,.134));
      blades.tube([p,q],[.006,.003],0x88914c,3,1);
      for(let j=0;j<6;j++){
        const b=a+j*TAU/6;
        petals.grid(3,4,(u,t)=>offset(offset(q,b,r*t*(1.-.16*(2*u-1)**2),
          r*(.21*t+.16*sin(PI*t)+.091*abs(2*u-1)*t+.36*t*cos(b-a))),
          b+PI/2,(2*u-1)*.43*r*sin(2.51*t)),(u,t)=>blend(0xc17139,co,smooth(t*2)))
      }
      seeds.ell(offset(q,a,0,.009),.221*r,.185*r,.221*r,0xffc24c,4)
    }
    for(let ix=0;ix<32;ix++)for(let iz=0;iz<39;iz++){
      const x=14.64+(ix+pick(.06,.94))*.218,z=.73+(iz+pick(.06,.94))*.211;
      const gap=room(x,z);
      if(gap<.094)continue;
      const p=V(x,.032,z),w=min(gap*.91,pick(.16,.29));
      const field=.5+.245*sin(3.16*x+1.94*z)+.25*cos(5.21*z-1.86*x);
      const meadowMix=smooth((x-17.02+.44*sin(2.4*z))/3.26);
      const c=shades[Math.floor(5.98*field)];
      const height=mix(.303+.337*field,.76+1.16*field,meadowMix)*pick(.83,1.15)*mix(.45,1,smooth(gap*2.3));
      meadow.ell(p,w,.028+.069*field,w*.95,tone(0x586c38,pick(.68,1.02)),6);
      clump(p,w,height,meadowMix);
      const side=pick(0,TAU),q=offset(p,side,.44*w);
      if(gap>.136){
        // 偏心的第二簇，矮叶铺满基部，独立抽穗的长草在上层。
        clump(q,.52*w,height*.74,meadowMix);
        for(let j=0;j<5;j++){
          const len=pick(.55,.91)*w;
          leaf(stems,p,side+j*2.4,len,.71*height*pick(.54,.87),.29*len,.71*len,
            tone(0x93ad54,pick(.62,1.09)))
        }
      }
      if(pick()<.51*(1-.84*meadowMix)&&gap>.148&&leaders.every(([u,v])=>hypot(x-u,z-v)>.192)){
        const r=min(.334,gap*.722,pick(.18,.366));
        const angle=Math.atan2(5.62-z,15.86-x)+pick(-.72,.72);
        flower(x,z,pick(.637,1.62)+.193*meadowMix,r,angle,c)
      }
      if(gap>.113&&pick()<.964-.49*meadowMix){
        const co=pick()<.26?0xffecd3:c;
        daisies(p,w,height*pick(1.05,1.34)+.093+.16*(1-meadowMix),co);
        if(pick()<.93)daisies(p,w,height*1.04+.078,co);
        if(gap>.185&&pick()<.87)daisies(q,w*.44,height*.91+.045,co)
      }
    }
    // 低处用花心和草穗把两个高度接起来，圆厅前的转弯仍可看见下一段路。
    for(const row of [
      [14.98,7.59,1.19,.315,-1.5,1],[16.52,7.08,2.12,.415,-1.53,0],
      [16.75,8.17,1.43,.305,-1.9,3],[15.94,8.44,2.14,.417,-1.64,2],
      [16.65,4.38,1.94,.401,2.17,2],[17.39,4.67,1.54,.326,1.31,5],
      [17.35,3.92,2.03,.445,2.23,0],[17.61,6.73,1.47,.32,-1.42,4],
      [14.97,6.43,1.13,.274,-1.64,2],[15.22,6.88,1.99,.36,-1.4,1],
      [16.93,6.81,.91,.289,-1.75,5],[16.59,6.61,1.88,.35,-1.24,1],
      [17.65,4.87,2.32,.463,1.22,2],[17.68,6.18,2.33,.425,-2.11,0],
      [14.836,6.98,2.29,.511,-1.27,4],[15.494,8.581,1.37,.308,-1.44,3],
      [15.07,8.65,2.81,.542,-1.34,1],[16.265,8.39,1.66,.371,-1.65,0],
      [16.61,4.86,2.84,.58,1.3,0],[16.75,4.87,1.15,.24,2.4,3]
    ])specimen(...row);
    const silk=material(`
      void main(){
        #include <clipping_planes_fragment>
        vec3 v=(cameraPosition-baseOffset)/planScale-P;
        vec3 n=normalize(N),l=normalize(vec3(-.56,1.,.32));
        float sun=abs(dot(n,l)),rim=1.-abs(dot(n,normalize(v)));
        float u=uv0.x+.036*sin(5.*uv0.y+8.*uv0.x);
        float crease=sin(94.*u+sin(12.*uv0.y))*.032+sin(231.*u)*.017;
        float transmission=.12+.23*sun+.1*rim;
        float edge=smoothstep(.91,1.,uv0.y);
        vec3 c=C*(.59+transmission+crease+.1*sin(26.*u+uv0.y))+
               vec3(1.,.68,.42)*(.12*pow(sun,4.)+.13*edge+.11*rim*rim);
        c+=vec3(.35,.21,.09)*pow(max(0.,dot(-normalize(v),l)),4.)*(.5+.5*sun);
        c*=mix(vec3(1.),vec3(.46,.68,.91),smoothstep(18.7,21.8,P.x));
        float fog=1.-exp(-.045*max(0.,length(v)-1.7)*walk);
        gl_FragColor=vec4(mix(c,vec3(.23,.29,.29),fog),1.);
      }`,true);
    meadow.finish();stems.finish();petals.finish(silk);seeds.finish();blades.finish()
  }
  // 与树木采样解耦，保留原有的篝火与萤火序列。
  seed=2768847386;
  const nightSky=material(`
    uniform sampler2D stars;
    void main(){
      #include <clipping_planes_fragment>
      vec3 c=texture2D(stars,uv0).rgb;
      vec2 p=uv0*vec2(86.,80.);
      float v=texture2D(grain,(floor(p)+.5)/256.).g;
      c+=smoothstep(.92,1.,v)*(1.-smoothstep(.0,.123,length(fract(p)-.5)))*(.8+.2*sin(v*179.+time));
      gl_FragColor=vec4(mix(vec3(.026,.058,.104),c*1.28,smoothstep(.0,.16,min(uv0.y,1.-uv0.y))),1.);
    }`,false,{stars:uniform(texture('aurora'))});
  plane(ceiling,nightSky,26.75,3.981,4.75,9.32,9.07);
  const nightRear=material(`
    uniform sampler2D forest;
    void main(){
      #include <clipping_planes_fragment>
      vec3 c=texture2D(forest,uv0).rgb;
      vec2 border=min(uv0,1.-uv0);
      gl_FragColor=vec4(mix(vec3(.026,.056,.093),c*mix(.56,.83,smoothstep(3.,6.,P.z)),smoothstep(0.,.135,min(border.x,border.y))),1.);
    }`,false,{forest:uniform(texture('nightForest'))});

  panel(ceiling,nightRear,V(26.66,2,8.48),9.03,4,0);
  obstacle(22.2,8.48,31.13,8.48);
  panel(ceiling,nightRear,V(24.777,2,.708),3.35,4,PI);
  panel(ceiling,nightRear,V(23.102,2,1.89),2.37,4,PI/2);
  const fire=new Batch(night,9,'余烬'),seat=new Batch(night,6,'弧凳与篝火台');
  const fp=V(24.72,.0,1.65);
  block(fp.x,fp.z,.38);shadow(fp.x,fp.z,.83,.59,.88);
  seat.grid(44,6,(u,t)=>offset(fp,u*TAU,[.32,.362,.398,.4,.375,.338,.009][t*6],.03+t*.14),0x543c2d);
  const fuel=new Batch(night,0,'焦木与溪石'),coals=new Batch(night,9,'余炭');
  for(let i=0;i<18;i++){
    const a=TAU*i/18;
    fuel.ell(offset(fp,a,.357,.141),.065,.054+.012*sin(a*7),.078,i%3?0x6d5344:0x54463d,12,a);
    coals.ell(offset(fp,a,.193,.177),.06,.028,.058,i%3?0xf4590d:0xffaf30,7,a);
    if(i%3===0)fuel.tube([offset(fp,a,.321,.17),offset(fp,a+.3,.079,.35)],[.049,.035],0x78381b,10);
  }
  fuel.finish();coals.finish();
  // 火焰是绕轴折转的叶片装置，每片带有独立叶脉和透光的边。
  for(let i=0;i<10;i++){
    const a=i*2.4,f=i/9,r=.234-.14*f,h=.465+.37*f+.12*cos(i*4.);
    fire.grid(12,19,(u,t)=>{
      const v=u*2-1,w=pow(sin(PI*t),.72)*(.153-.08*f)*(1.16-.39*t);
      const b=a+1.69*t+.46*sin(t*PI),p=offset(fp,b,r*(1-t*.92)+.064*sin(TAU*t+f),.177+h*t);
      return offset(offset(p,b+PI/2,v*w),b,-w*v*v*.45)
    },(u,t)=>blend(0xffcb4e,0xed5513,t))
  }
  const flame=material(`
    void main(){
      #include <clipping_planes_fragment>
      float x=abs(uv0.x*2.-1.), t=uv0.y;
      float v=smoothstep(.88,1.,sin(65.*(t-.131*x)+1.4*sin(x*2.3)));
      float e=pow(x,5.)+.62*exp(-x*51.)+v*.31;
      float flicker=sin(time*2.+P.y*4.)*.044+.04*cos(P.x*19.+P.z*17.+time*3.6);
      vec3 c=C*vec3(1.18,.87,.54)*(1.04+flicker)+vec3(.19,.47,.16)*e;
      c+=vec3(.31,.26,.16)*pow(1.-t,3.);
      gl_FragColor=vec4(c,.79+.16*e);
    }`,true,{},{transparent:true,depthWrite:false});
  fire.finish(flame);
  const placeBench=(t,r,h)=>offset(fp,PI-.81+1.32*t,r,h);
  // 弧凳两端封口，内侧嵌入深色木边。
  for(const side of [0,1])for(let i=0;i<6;i++){
    seat.grid(18,1,(u,t)=>placeBench(side,1.106+i*.055+.03*t*cos(u*TAU),.267+.022*t*sin(u*TAU)),0x794727)
  }
  for(let i=0;i<6;i++){
    seat.grid(44,8,(u,t)=>placeBench(u,1.106+i*.055+.03*cos(t*TAU),.267+.022*sin(t*TAU)),0xb77840)
  }
  for(let i=0;i<11;i++){
    const p=placeBench(i/10,1.24,.24);
    block(p.x,p.z,.159);shadow(p.x,p.z,.36,.34,.66);
    if(i%3===0)for(const r of [1.14,1.35])seat.tube([placeBench(i/10,r,.039),placeBench(i/10,r,.25)],.03,0x593b2b,8)
  }
  seat.finish();

  // 木雕在局部坐标内沿 +X 造型，完成后整体转向步道。
  function guardian(name,x,z,yaw,k){
    const hub=group(night,name),b=new Batch(hub,6,name);
    hub.position.set(x,.006,z);hub.rotation.y=-yaw;hub.scale.set(k*SY/S,k,k*SY/S);
    const honey=0xd0904e,oak=0xa65b2d,pale=0xffdb96,ebony=0x331b10,red=0xc67036;
    const shape=(x,y,z,w,h,d,c=honey,t=0)=>b.ell(V(x,y,z),w,h,d,c,18,0,t);
    const carve=(pts,r,c,n=11)=>b.tube(pts.map(p=>V(...p)),r,c,n,18,.026);
    const isFox=name==='赤狐',isSquirrel=name==='松鼠',isMonkey=name==='猕猴';
    const material=isFox?red:honey;
    const standHeight=isFox?.101:.086;
    // 窄铜嵌线和木墩下座，让每只动物都有实际承托。
    for(const h of [.021,.052])b.tube(Array.from({length:33},(_,i)=>radial(i*TAU/32,.292,h)),.005,0xf1bd73,4,32);
    if(isMonkey){
      carve([[-.075,.045,0],[-.14,.116,0],[.009,.202,0],[.103,.249,0]],[.143,.113,.102,.062],0x774124,18);
    }
    b.grid(42,4,(u,t)=>radial(u*TAU,[.27,.297,.29,.25,.001][4*t],t*standHeight),oak);
    shadow(x,z,.61,.57,.88);block(x,z,.298*k*SY/S);
    if(isFox){
      carve([[-.273,.426,0],[-.187,.464,0],[.048,.488,0],[.215,.49,0],[.237,.71,.035],[.17,.758,.045]],
        [.043,.158,.12,.131,.106,.086],red,19);
      carve([[-.196,.491,0],[-.38,.349,0],[-.575,.251,.057],[-.547,.121,.139],[-.302,.111,.174]],
        [.08,.126,.139,.103,.055],red,16);
      carve([[-.36,.114,.174],[-.192,.119,.178],[-.131,.16,.166]],[.062,.048,.001],pale);
      for(const s of [-1,1]){
        const h=s*.065;
        carve([[-.163,.454,h],[-.137,.313,h],[-.229,.229,h],[-.195,.105,h]],[.101,.07,.039,.023],red);
        carve([[.207,.498,h],[.182,.262,h],[.211,.118,h]],[.071,.04,.023],oak);
        for(const v of [-.177,.236])shape(v,.112,h,.059,.028,.032,oak)
      }
      shape(.267,.552,.02,.091,.153,.1,pale,-.2);
    }else if(isMonkey){
      carve([[-.33,.03,0],[-.27,.205,0],[.14,.269,.0],[.376,.326,.018]],[.114,.091,.075,.031],oak);
      shape(-.029,.487,0,.168,.212,.151,honey,-.26);
      carve([[-.144,.42,-.02],[-.293,.472,-.114],[-.423,.379,-.148],[-.384,.194,-.17],[-.485,.109,-.179]],[.047,.04,.032,.017,.006],honey);
      for(const s of [-1,1]){
        shape(.046,.423,.116*s,.124,.103,.068,oak,.58);
        carve([[.108,.465,.127*s],[.019,.307,.126*s],[.131,.31,.069*s]],[.061,.043,.034],honey);
        carve([[.066,.589,.08*s],[.183,.492,.127*s],[.248,.326,.062*s]],[.052,.041,.029],honey);
        shape(.262,.326,.058*s,.042,.027,.038,oak)
      }
    }else{
      shape(-.044,.298,0,.172,.215,.156,material,-.29);
      carve([[-.08,.28,0],[.019,.443,0],[.076,.606,0]],[.17,.134,.089],material,18);
      shape(.073,.38,0,.092,.167,.101,pale,-.34);
      for(const s of [-1,1]){
        shape(-.035,.229,.126*s,.124,.092,.058,oak,.63);
        shape(.048,.099,.114*s,.14,.042,.05,honey);
        carve([[.043,.468,.084*s],[.089,.383,.126*s],[.204,.385,.072*s]],[.052,.041,.032],honey);
      }
      if(isSquirrel){
        carve([[-.113,.25,0],[-.29,.245,0],[-.391,.51,0],[-.278,.756,0],[-.123,.716,0],[-.142,.621,0]],
          [.059,.094,.136,.143,.091,.007],oak,18);
        shape(.229,.393,0,.082,.099,.076,oak);
        shape(.232,.457,0,.086,.042,.079,0x734324);
        carve([[.23,.478,0],[.258,.527,0]],[.011,.003],oak);
      }else shape(-.225,.254,0,.068,.078,.072,pale)
    }
    const start=b.pos.length/3;
    shape(0,0,0,.149,.145,.137,material);
    if(isMonkey)shape(.096,-.007,0,.065,.106,.12,pale);
    for(const s of [-1,1]){
      if(isMonkey){
        shape(-.036,-.012,s*.139,.046,.063,.031,honey);shape(-.027,-.006,s*.152,.029,.039,.024,oak)
      }else{
        const length=isFox?.147:isSquirrel?.091:.342;
        const tip=V(-.083+.026*s,.091+length,s*.104);
        const earBase=V(-.033,.088,s*.065);
        b.tube([earBase,earBase.clone().lerp(tip,.56),tip],isFox?[.08,.052,.002]:[.035,.054,.004],material,12,15);
        b.tube([earBase.clone().add(V(.048,.012,0)),earBase.clone().lerp(tip,.49).add(V(.035,0,0)),tip.clone().add(V(.004,-.03,0))],[.021,.027,.001],oak,9,12);
      }
      const zEye=(isMonkey?.055:.084)*s, xEye=isMonkey?.153:.119;
      shape(xEye,.017,zEye,.018,.023,.017,ebony);
      shape(xEye+.014,.026,zEye+.005*s,.005,.005,.005,pale)
    }
    const noseX=isFox?.254:.197;
    carve([[.064,-.035,0],[.141,-.051,0],[noseX,-.046,0]],[.105,.077,.025],pale,15);
    shape(noseX,-.038,0,.021,.019,.026,ebony);
    const pos=isFox?V(.166,.765,.027):isMonkey?V(.087,.717,.0):V(.112,.591,0);
    // 对称的雕刻眉弓、眼眶和口鼻过渡。
    for(const side of [-1,1]){
      const x=isMonkey?.15:.122,z=(isMonkey?.056:.084)*side;
      carve([[x-.007,.039,z-.017*side],[x-.004,.047,z],[x-.02,.038,z+.018*side]],[.003,.008,.002],oak,7);
      shape(x+.003,.018,z,.02,.022,.017,ebony);
      shape(x+.019,.026,z+.004*side,.005,.005,.004,0xffffdd);
      if(!isMonkey){
        for(let j=0;j<3;j++)carve([[noseX-.039,-.055+j*.011,.037*side],[noseX-.028,-.052+j*.009,.079*side],[noseX-.05,-.061+j*.015,.139*side]],[.0018,.0011,.0002],0x553627,4)
      }
    }
    const turn=isFox?1.54:isMonkey?.39:-.32;
    for(let i=start*3;i<b.pos.length;i+=3){
      V().fromArray(b.pos,i).applyAxisAngle(V(0,1,0),-turn).add(pos).toArray(b.pos,i)
    }
    b.finish();
  }
  ['松鼠','猕猴','赤狐','野兔'].forEach((name,i)=>{
    const [x,z]=figures[i],near=routeNear(x,z);
    const face=Math.atan2(near.qz-z,near.qx-x);
    guardian(name,x,z,face+[.32,-.39,-1.54,.32][i],[.89,.93,.87,.82][i])
  });
  // 萤火与星尘。亮度随相位变化，避免逐个放置实时光源。
  function sprites(g,count,get){
    const pos=[],seed=[];
    for(let i=0;i<count;i++){const p=get(i);pos.push(p.x,p.y,p.z);seed.push(rand(0,TAU))}
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('phase',new T.Float32BufferAttribute(seed,1));
    const dots=new T.Points(geo,new T.ShaderMaterial({
      uniforms:U,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
      vertexShader:`attribute float phase;uniform float time;varying float alpha;
        void main(){
          vec3 p=position;
          p+=vec3(.15*sin(time*.5+phase),.17*sin(.75*time+phase*4.),.1*cos(.4*time+phase));
          vec4 mv=modelViewMatrix*vec4(p,1.);alpha=.55+.44*sin(phase*8.+time*1.51);
          gl_Position=projectionMatrix*mv;gl_PointSize=clamp(78./max(.2,-mv.z),3.,41.);
        }`,fragmentShader:`varying float alpha;void main(){float d=length(gl_PointCoord-.5);
          gl_FragColor=vec4(vec3(1.,.81,.35),alpha*(.43*exp(-26.*d*d)+1.-smoothstep(.052,.121,d)));}`
    }));
    g.add(dots);return dots;
  }
  sprites(night,195,()=>V(rand(23,30.88),rand(.23,2.43),rand(1.3,7.64)));


  // 林间花粉保持世界坐标，随观众移动出现视差；展品近景和游戏视角避开画面中央。
  {
    const keep=seed;
    seed=120186;
    const seeds=[],phase=[];
    for(const [x,z,r,n] of [[6.65,2.42,.96,27],[10.98,2.41,1.14,34],[12.0,4.49,.69,24],
      [12.9,7.57,1.05,37],[15.45,5.57,1.54,51],[17.32,5.12,1.,31],
      [18.94,3.31,.94,32],[19.99,1.71,1.04,41],[21.04,3.88,.71,18]]){
      for(let j=0;j<n;j++){
        const p=offset(V(x,0,z),rand(0,TAU),r*sqrt(rand()),rand(.33,3.25));
        if(hypot(p.x-15.86,p.z-6.94)<.9 || hypot(p.x-20.73,p.z-3.49)<.84)continue;
        seeds.push(p.x,p.y,p.z);
        phase.push(rand(.0,TAU));
      }
    }
    seed=keep;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
    geo.setAttribute('phase',new T.Float32BufferAttribute(phase,1));
    const motes=new T.Points(geo,new T.ShaderMaterial({
      uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`attribute float phase;
        uniform float time,walk;
        varying float alpha,blue;
        void main(){
          vec3 p=position+vec3(.083*sin(time*.44+phase),.125*cos(time*.31+phase*7.),.099*sin(time*.25+phase*3.));
          vec4 mv=modelViewMatrix*vec4(p,1.);
          blue=smoothstep(18.8,21.34,p.x);
          float d=-mv.z;
          alpha=walk*smoothstep(1.1,2.55,d)*(1.-smoothstep(6.,12.,d))*(.25+.19*sin(phase*12.+time*1.34));
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp((17.+7.*sin(phase*3.))/max(1.,d),2.,11.);
        }`,
      fragmentShader:`varying float alpha,blue;
        void main(){
          float d=length(gl_PointCoord-.5);
          gl_FragColor=vec4(mix(vec3(1.,.86,.49),vec3(.52,.84,1.),blue),alpha*(.38*exp(-19.*d*d)+1.-smoothstep(.07,.238,d)));
        }`
    }));
    motes.name='花粉 · 晨光至蓝调';ceiling.add(motes);
  }
  seed=3923414308;
  // 3 区：两条玻璃栈道按 routes.js 的中心线等坡爬升，在东端平台汇合。
  const top=deckHeight+.041,metal=0x537075;
  const deck=new Batch(east,0,'玻璃栈道'),hand=new Batch(east,8,'护栏扶手与托件'),panes=new Batch(east,0,'通透夹胶玻璃'),
    strips=new Batch(east,9,'边灯与导光点'),frame=new Batch(east,8,'钢构与玻璃墙竖梃'),skyWall=new Batch(east,0,'顶到天玻璃墙');
  for(const L of [W1,W2]){
    for(let i=1;i<L.pts.length;i++){
      const a=L.cum[i-1],b=L.cum[i];
      deck.grid(3,Math.ceil((b-a)/.11),(u,t)=>L.at(mix(a,b,t),(u*2-1)*L.half),0xffffff)
    }
  }
  deck.grid(2,8,(u,t)=>V(mix(plat.x0,plat.x1,u),top,mix(plat.z0,plat.z1,t)),0xffffff);
  const railColor=warm=>warm?0x836344:metal;
  function rails(pt,n,warm=false){
    const points=h=>Array.from({length:n+1},(_,i)=>pt(i/n,h)),c=railColor(warm);
    hand.tube(points(.555),warm?.021:.015,c,8,n*3);
    hand.tube(points(-.009),.022,c,6,n*3);
    strips.tube(points(.016),.0036,warm?0xffc870:0xffe6aa,4,n*3)
  }
  function guard(pt,n,warm=false){
    rails(pt,n,warm);
    const c=railColor(warm);
    for(let i=0;i<n;i++){
      hand.tube([pt(i/n,0),pt(i/n,.557)],.0084,c,6);
      panes.grid(1,4,(u,t)=>pt((i+.012+t*.976)/n,.023+.51*u),0xffffff);
      for(const h of [.06,.44])hand.ell(pt(i/n,h),.017,.012,.017,0xb7b097,7)
    }
    hand.tube([pt(1,0),pt(1,.557)],.0084,c,6)
  }
  // 护栏按折点分段，立柱不会切过转角。
  function laneGuard(L,d,a,b,warm=false){
    for(let i=1;i<L.pts.length;i++){
      const s0=max(a,L.cum[i-1]),s1=min(b,L.cum[i]);
      if(s1-s0>.02)guard((t,h)=>L.at(mix(s0,s1,t),d,h),Math.max(1,Math.ceil((s1-s0)/.73)),warm)
    }
  }
  // ① 南缘贴着管井和卫生间，只在没有实墙的段落立护栏。
  function spans(L,d,wall,step=.01){
    const out=[],n=Math.ceil(L.total/step);let start=null;
    for(let i=0;i<=n;i++){
      const s=L.total*i/n,p=L.at(s,d),open=!wall(p.x,p.z);
      if(open&&start===null)start=s;
      if(!open&&start!==null){out.push([start,s]);start=null}
    }
    if(start!==null)out.push([start,L.total]);
    return out
  }
  for(const d of [-1,1])for(let i=1;i<W2.pts.length;i++)laneGuard(W2,d*W2.half,W2.cum[i-1],W2.cum[i]);
  for(const [a,b] of spans(W1,-W1.half,(x,z)=>z<2.05||(x>30.5&&x<40.88)))laneGuard(W1,-W1.half,a,b);
  for(let i=1;i<W1.pts.length;i++){
    const a=W1.cum[i-1],b=W1.cum[i];
    rails((t,h)=>W1.at(mix(a,b,t),W1.half,h),Math.max(1,Math.ceil((b-a)/.73)))
  }
  function platformGuard(x,z,u,v){
    guard((t,h)=>V(mix(x,u,t),top+h,mix(z,v,t)),Math.ceil(hypot(x-u,z-v)/.73))
  }
  platformGuard(plat.x0,plat.z0,plat.x0,mouth1-W1.half);
  platformGuard(plat.x0,mouth1+W1.half,plat.x0,mouth2-W2.half);
  platformGuard(plat.x0,mouth2+W2.half,plat.x0,plat.z1);
  platformGuard(plat.x0,plat.z0,plat.x1,plat.z0);
  platformGuard(plat.x1,plat.z0,plat.x1,plat.z1);
  platformGuard(plat.x0,plat.z1,plat.x1,plat.z1);
  // 顶到天玻璃墙：沿 ① 北缘从出口门西垛立到平台西缘，底边跟着栈道，顶部到天花板。
  const wallPt=(s,y)=>{const p=W1.at(s,W1.half);p.y=y;return p};
  const deckY=s=>deckHeight*s/W1.total+.041;
  for(let i=1;i<W1.pts.length;i++){
    const a=W1.cum[i-1],b=W1.cum[i],n=Math.max(1,Math.round((b-a)/W1.total*27));
    skyWall.grid(1,n,(u,t)=>{const s=mix(a,b,t);return wallPt(s,mix(deckY(s),H,u))},0xffffff);
    frame.tube(Array.from({length:n+1},(_,j)=>wallPt(mix(a,b,j/n),H)),.012,metal,6,n*2);
    for(let j=0;j<=n;j++){const s=mix(a,b,j/n);frame.tube([wallPt(s,deckY(s)),wallPt(s,H)],.0084,metal,6)}
  }
  // 栈道下的横梁与立柱。贴地的坡脚不立柱，平台四角和中段各一根。
  for(const L of [W1,W2]){
    const n=Math.ceil(L.total/.9);
    for(let i=1;i<n;i++){
      const s=L.total*i/n,a=L.at(s,-L.half,-.02),b=L.at(s,L.half,-.02);
      frame.tube([a,b],.0104,metal,5);
      if(a.y>.16)for(const p of [a,b])frame.tube([p,V(p.x,0,p.z)],.023,metal,6)
    }
  }
  for(const x of [plat.x0+.14,plat.x1-.14])for(const z of [plat.z0+.14,(plat.z0+plat.z1)/2,plat.z1-.14])
    frame.tube([V(x,0,z),V(x,deckHeight,z)],.03,metal,6);
  for(const z of [plat.z0+.14,(plat.z0+plat.z1)/2,plat.z1-.14])
    frame.tube([V(plat.x0,deckHeight-.015,z),V(plat.x1,deckHeight-.015,z)],.011,metal,5);
  // 导光箭头：② 上行、① 下行，平台上从 ② 的接口指向 ① 的接口，坡脚再指向门洞。
  const wayfinding=new Batch(root,9,'回程导光箭头');
  function chevron(p,angle,scale=.118){
    for(const s of [-1,1])wayfinding.tube([offset(p,angle+s*2.3,scale),p],.010,0xffdc8b,6,2)
  }
  for(const L of [W1,W2]){
    const dir=L===W1?-1:1;
    for(let s=1.3;s<L.total-.5;s+=1.9){
      const a=L.at(s+.2*dir,0),b=L.at(s-.2*dir,0);
      chevron(L.at(s,0,.017),Math.atan2(a.z-b.z,a.x-b.x),.1)
    }
  }
  for(const z of [6.9,5.65,4.4])chevron(V(42.2,top+.017,z),-PI/2,.1);
  chevron(V(28.25,.058,.15),-PI/2,.1);
  wayfinding.finish();

  const deckGlass=material(`
    void main(){
      #include <clipping_planes_fragment>
      vec3 v=normalize(cameraPosition-(P*planScale+baseOffset));
      float f=1.-abs(v.y);
      vec2 uv=vec2(.5+v.z*.42,.68+.28*abs(v.y));
      vec3 r=horizon(uv)*.53+skyColor()*.47;
      gl_FragColor=vec4(r+vec3(.034,.093,.085),.128+.37*f*f);
    }`,false,{}, {transparent:true,depthWrite:false});
  const ramp=deck.finish(deckGlass);ramp.renderOrder=2;
  skyWall.finish(glass).renderOrder=3;panes.finish(glass).renderOrder=3;
  hand.finish();strips.finish();frame.finish();
  // 栈道间的乔木、亚乔木和开花灌丛。树高与坡道错落，枝叶半径受最近的栈道及幕墙限制。
  // 仅用局部种子，改动林分不影响其他展品。
  {
    let state=630317;
    const pick=(a=0,b=1)=>mix(a,b,((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296));
    const timber=new Batch(east,3,'林海 · 斜生枝干'),sprays=new Batch(east,0,'林海 · 复层阔叶'),
          floret=new Batch(east,0,'林海 · 林缘花簇');
    const palette=[0x799f44,0x4b8759,0x90ab37,0x30745c,0x779c36];
    const trees=[];
    const clearanceAt=(x,z)=>min(W1.near(x,z).d-W1.half,W2.near(x,z).d-W2.half,
      plat.x0-x,8.47-z,z-3.46,x-30.52);
    // 叶柄和叶尖各用一个顶点，避免网格在两端产生退化三角形。
    function blade(foot,b,L,w,up,roll,face){
      const i=sprays.pos.length/3;
      function point(u,t){
        const d=(u*2-1)*w*pow(sin(t*PI),.67);
        const p=offset(offset(foot,b,L*t,up*t+.29*L*sin(t*PI)),b+PI/2,d*cos(roll),d*sin(roll)+abs(d)*.28);
        const light=.57+.49*t+.06*(u===.5);
        sprays.pos.push(p.x,p.y,p.z);sprays.uv.push(u,t);
        sprays.col.push(face.r*light,face.g*light,face.b*light);
      }
      point(.5,0);
      for(let j=1;j<3;j++)for(let k=0;k<3;k++)point(k/2,j/3);
      point(.5,1);
      for(let k=i+1;k<i+3;k++)
        sprays.idx.push(i,k+1,k,k,k+1,k+4,k,k+4,k+3,k+3,k+4,i+7);
    }
    function stand(x,z,h,species,flowering=false){
      const room=clearanceAt(x,z)-.079;
      if(room<.22)return;
      const R=min(room*.905,h*.67,1.25),stem=min(.102,R*(.045+.018*h)),hue=palette[species];
      trees.push([x,z,h]);
      const pos=V(x,.03,z),theta=pick(0,TAU),wood=blend(0x3d3522,0x4a5b36,pick(.08,.57));
      const spine=t=>offset(pos,theta+3.65*t,R*(.14*sin(PI*t)+.08*t),h*.87*t);
      const fork=spine(1);
      timber.tube([pos,spine(.27),spine(.55),spine(.74),fork],
        [stem*1.43,stem*.94,stem*.72,stem*.42,.006],wood,10,13,.112);
      for(let j=0;j<5;j++){
        const a=theta+j*2.4;
        timber.tube([spine(.16),offset(pos,a,R*.12,h*.036),offset(pos,a,R*.34)],
          [stem*.35,stem*.54,.004],wood,5,4,.065);
      }
      shadow(x,z,R*.95,R*.8,.63);
      // 每条侧枝分成短枝，叶丛沿枝条生长，尖端弯折。叶簇自身的暗部烘在顶点色里。
      const n=R>.8?11:R>.5?9:7;
      for(let j=0;j<=n;j++){
        const f=j/n,a=theta+2.39996*j+pick(-.25,.25);
        const origin=spine(.28+.57*f),span=R*(1-.58*pow(f,4))*pick(.41,.54);
        const tip=offset(origin,a,span,h*pick(.116,.163));
        const knee=offset(origin,a+.23,span*.48,h*.037);
        timber.tube([origin,knee,tip],[stem*(.46-.29*f),stem*.21,.006],wood,6,5,.073);
        for(let k=0;k<4;k++){
          const dir=a+(k-1.5)*.97,base=k===0?knee:tip;
          const q=offset(base,dir,R*pick(.08,.185),R*pick(.048,.161));
          timber.tube([base,q],[.012*R,.002],wood,4,2);
          const c=blend(hue,0xc5cb53,pick(.01,.27)*f);
          const twigs=R>.72?13:10;
          for(let m=0;m<twigs;m++){
            const b=dir+2.4*m,L=R*pick(.224,.307),w=L*pick(.245,.353);
            const up=L*(.63-1.38*m/twigs),roll=pick(-.87,.87);
            const foot=q.clone().lerp(base,m/twigs*.68);
            const face=tone(c,pick(.65,1.13)*(.7+.38*f));
            blade(foot,b,L,w,up,roll,face);
          }
          if(flowering&&k===2&&j%2===0){
            const center=offset(q,dir,R*.095,R*.22);
            timber.tube([q,center],[.005,.002],wood,4,2);
            for(let m=0;m<11;m++){
              const b=m*2.4,p=offset(center,b,R*.072*sqrt(m/10),-R*.089*m/10);
              for(let l=0;l<5;l++)leaf(floret,p,b+l*TAU/5,R*.023,R*.013,R*.012,R*.009,
                m%3===0?0xfbac82:0xffd6ce);
            }
          }
        }
      }
    }
    // 靠夜林处压暗，V 形折点旁形成两处近景，渐向平台降低以露出晨雾天际线。
    for(const row of [
      [31.26,5.67,3.81,3],[31.07,6.54,1.67,0],[31.75,4.88,1.45,1],
      [32.57,5.54,2.73,1],[32.26,6.48,1.12,4,true],[33.58,5.18,1.77,0,true],
      [34.32,4.94,2.46,3],[35.13,4.86,.94,2],[35.94,5.04,1.78,1,true],
      [33.55,7.97,2.19,1],[34.31,7.67,3.68,3],[35.23,7.48,2.62,4,true],
      [35.75,7.99,1.56,0],[36.26,7.98,2.39,1],[36.84,5.35,3.49,0],
      [37.38,4.91,1.03,2],[37.76,6.12,2.29,4,true],[38.87,5.74,2.56,1],
      [39.82,6.01,1.89,2],[40.28,4.98,2.45,3],[40.55,6.32,1.27,0,true],
      [39.31,4.91,1.12,1],[38.18,5.12,1.36,3],[32.83,7.99,1.46,4],
      [31.15,5.17,1.02,0],[31.86,6.26,1.49,2,true],[32.86,4.91,1.35,3],
      [33.32,5.78,1.41,2],[34.78,7.94,1.54,2],[35.68,7.58,1.06,1],
      [36.28,5.14,.86,3],[37.44,5.73,1.05,2],[37.93,5.68,1.25,0],
      [38.49,6.41,.99,3],[39.48,5.56,.96,4],[40.31,5.43,1.1,1]
    ])stand(...row);
    // 栈道从夜林升起，近处铺设矮灌木与蕨叶。保留裸露树干，到第一折后逐渐降低密度。
    const under=new Batch(east,0,'林海 · 灌丛与幼苗');
    for(let i=0;i<530;i++){
      const x=pick(30.21,38.26),z=pick(4.09,8.47);
      const space=min(W1.near(x,z).d-W1.half,W2.near(x,z).d-W2.half,8.44-z,z-3.62)-.073;
      if(space<.162||pick()<.12+.75*smooth((x-31.8)/5.5))continue;
      const p=V(x,.025,z),r=min(space*.91,pick(.19,.464)),h=pick(.23,.83);
      const col=blend(0x265742,0x82a548,pick(.03,.85));
      const a=i*2.4;
      under.ell(p,r*.81,r*.39,r*.796,tone(col,.58),6);
      for(let j=0;j<6;j++){
        const b=a+j*2.4,L=pick(.42,.77)*r;
        const q=offset(p,b,L,h*pick(.3,.98));
        timber.tube([p,q],[.008,.002],0x443828,3,1);
        for(let k=0;k<5;k++)blade(p.clone().lerp(q,1-.103*k),b+k*2.4,.28*r,.108*r,.08-.024*k,.51*sin(b),tone(col,1.04-.084*k));
      }
    }
    // 外侧狭长树带、折角和接近平台的空隙采用分层补植。侧枝优先朝着有空间的一侧生长，
    // 避开弯角与扶手；远树留出天空，近树在视平线上下交叠。
    state=925791;
    const birdSpot=W2.at(.46*W2.total,W2.half,.555);
    function copse(x,z,h,shade){
      const space=clearanceAt(x,z);
      if(space<.152||trees.some(([a,b])=>hypot(x-a,z-b)<.359))return;
      trees.push([x,z,h]);
      const foot=V(x,.027,z),thick=min(.057,h*.021,space*.19),base=palette[shade],a=pick(0,TAU);
      const lean=min(space*.21,.11),head=offset(foot,a,lean,h*.906);
      const stem=t=>offset(foot,a+.88*sin(t*TAU),lean*t,h*.906*t);
      const wood=blend(0x574732,0x243a29,pick(.06,.51));
      timber.tube([foot,stem(.31),stem(.62),head],[thick*1.22,thick*.76,thick*.48,.004],wood,7,8,.08);
      const count=space>.32?13:9;
      for(let j=0;j<=count;j++){
        const t=j/count,dir=a+j*2.4,from=stem(.36+.623*t);
        let length=pick(.28,.61)*(1.-.61*pow(t,3.));
        let tip=offset(from,dir,length,h*(.118-.073*t));
        // 缩短枝条，留出叶片、风摆和护栏构件所需的余量。
        while(length>.023&&clearanceAt(tip.x,tip.z)<.15){
          length*=.71;tip=offset(from,dir,length,h*(.118-.073*t));
        }
        const room=clearanceAt(tip.x,tip.z);
        if(room<.101||hypot(tip.x-birdSpot.x,tip.z-birdSpot.z)<.59)continue;
        const knee=from.clone().lerp(tip,.48);knee.y-=h*.037;
        timber.tube([from,knee,tip],[thick*.42,thick*.22,.002],wood,4,3);
        const c=blend(base,0xd0d960,.05+.22*t);
        const r=min(.334,room-.052,h*.23);
        for(let k=0;k<15;k++){
          const ang=dir+2.4*k,len=r*pick(.59,1),f=k/15;
          const root=tip.clone().lerp(knee,f*f*.68);
          blade(root,ang,len,len*pick(.26,.43),len*(.68-1.21*f),pick(-.74,.74),
            tone(c,(.56+.47*t)*pick(.68,1.12)));
        }
      }
    }
    // 先确定引导视线的树，再从余下的空地中填充伴生树。天际线在平台入口处逐渐打开。
    for(const row of [
      [30.83,8.14,3.41,3],[31.31,8.21,2.55,0],[31.95,8.25,3.28,1],[32.42,8.14,2.93,0],
      [30.95,4.87,2.18,1],[31.75,6.78,3.14,1],[32.82,6.01,3.49,0],[33.44,5.79,2.64,4],
      [34.59,7.08,3.37,1],[35.01,7.02,2.76,2],[35.58,7.14,3.03,3],[36.16,7.48,3.48,0],
      [34.73,5.03,2.97,1],[35.43,4.73,1.86,0],[36.39,5.53,2.96,3],[37.37,6.62,3.21,1],
      [37.98,8.315,1.49,3],[38.47,8.29,2.08,4],[38.96,8.23,2.49,0],[39.53,8.23,1.97,1],
      [40.06,8.22,1.67,0],[40.59,8.13,1.41,3],[39.33,6.68,2.41,0],[40.64,5.62,1.76,1]
    ])copse(...row);
    for(let i=0;i<1100&&trees.length<101;i++){
      const x=pick(30.73,40.95),z=pick(4.54,8.32);
      if(clearanceAt(x,z)<.192||trees.some(([a,b])=>hypot(x-a,z-b)<.44))continue;
      copse(x,z,pick(1.24,2.83)*(1.-.39*smooth((x-37.22)/3.27)),Math.floor(pick(0,palette.length)));
    }
    under.finish();
    timber.finish();floret.finish();
    const foliage=material(`
      void main(){
        #include <clipping_planes_fragment>
        vec3 delta=(cameraPosition-baseOffset)/planScale-P;
        vec3 eye=normalize(delta), n=normalize(N);
        if(dot(n,eye)<0.)n=-n;
        vec3 sunDir=normalize(vec3(.55,.52,.64));
        float diffuse=dot(n,sunDir), glow=pow(sat(dot(-eye,sunDir)),3.);
        vec2 q=P.xz-P.y*sunDir.xz/sunDir.y;
        float beam=smoothstep(.29,.79,texture2D(grain,q*.007).g*.72+texture2D(grain,q*.042).r*.28);
        float edge=abs(uv0.x-.5)*2.;
        float veins=1.+.16*(1.-smoothstep(.0,.052,edge))+.028*cos((uv0.y-edge*.22)*43.);
        vec3 warm=weatherColor(vec3(1.,.93,.54),vec3(.42,.73,.78),vec3(.96,.44,.24));
        vec3 cool=weatherColor(vec3(.5,.68,.84),vec3(.38,.53,.65),vec3(.23,.34,.57));
        vec3 sun=warm*(.36+1.22*beam)*(.32+.83*max(0.,diffuse)+(.46+glow)*max(0.,-diffuse));
        vec3 rgb=C*veins*(cool*(.62+.25*n.y)+sun)+warm*beam*(.05+.17*glow)*edge*edge;
        rgb*=.72+.32*smoothstep(.26,2.18,P.y);
        float farMist=(1.-exp(-max(0.,length(delta)-1.6)*(.068+.046*weather.y)))*walk;
        gl_FragColor=vec4(mix(rgb,skyColor(),farMist),1.);
      }`,true);
    foliage.vertexShader='uniform float time;\n'+vert.replace(/vec4\(position,/g,'vec4(leafPos,').replace('void main(){',`void main(){
      vec3 leafPos=position+uv.y*uv.y*vec3(.008,.012,.006)*sin(2.7*position.x+position.z*3.+time*1.39);
    `);
    sprays.finish(foliage);
  }


  // 用同一视线计算侧幕、顶面和透过玻璃看到的林谷。俯角超出摄影素材时
  // 逐渐接入分层的程序化树冠，避免无限重复地平线下最后一行像素。
  // 远林不重复现成照片。先在可平铺的高度场中叠出大小树冠和树梢，再取坡向，
  // 与近景同方向受光；玻璃下方随视点产生视差，远处由 mipmap 稳定轮廓。
  function canopyField(){
    const n=512,size=n*n,field=new Float32Array(size),rgba=new Uint8Array(4*size);
    let state=79351;
    const next=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
    const index=(x,y)=>(x&511)+((y&511)<<9);
    function tuftAt(x,y,r,h){
      const rad=1/(r*r);
      for(let j=Math.floor(y-r);j<y+r;j++)for(let i=Math.floor(x-r);i<x+r;i++){
        const t=1-((i-x)**2+(j-y)**2)*rad;
        if(t>0){
          const k=index(i,j);
          field[k]=max(field[k],sqrt(t)*h);
        }
      }
    }
    for(let i=0;i<540;i++){
      const x=n*next(),y=n*next(),r=6+15*next(),h=.42+.49*next();
      tuftAt(x,y,r,h*.77);
      for(let j=0;j<14;j++){
        const a=TAU*next(),l=next();
        tuftAt(x+r*l*cos(a),y+r*l*sin(a),r*(.23+.31*next()),h*(1.-.45*l)*(.77+.35*next()));
      }
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=index(i,j),dy=field[index(i-1,j-1)]-field[index(i+1,j+1)];
      rgba[k*4]=255*clamp(field[k]);
      rgba[k*4+1]=255*clamp(.42+1.64*dy);
      rgba[k*4+2]=255*next();rgba[k*4+3]=255;
    }
    const t=new T.DataTexture(rgba,n,n,T.RGBAFormat);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.magFilter=T.LinearFilter;
    t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;
    return t
  }
  const backdrop=material(`
    uniform sampler2D groveTex;
    float grove(vec2 p) {
      vec3 broad=texture2D(grain,p*.0015).rgb;
      float rolling=texture2D(grain,p*.006).r;
      float branches=texture2D(grain,p*.021).g;
      float twig=texture2D(grain,p*.075).b;
      return .25*broad.r+.09*broad.b+.29*rolling+.21*branches+.16*twig;
    }
    vec3 valley(vec3 dir){
      // 视线与下层虚拟林床相交，走到平台边缘时远近树冠有不同的视差。
      vec2 p=(cameraPosition.xz-baseOffset.xz)*.73+dir.xz*(8.4+cameraPosition.y*.73)/max(.17,-dir.y);
      vec3 lobe=texture2D(groveTex,p*.021+texture2D(grain,p*.029).gb*.003).rgb;
      float h=.54*grove(p)+.46*lobe.r;
      float detail=texture2D(grain,p*.159).r;
      float sunlight=clamp((lobe.g-.49)*1.7+.42*h+.48*(detail-.49),0.,1.)*smoothstep(.16,.62,h);
      float warm=texture2D(grain,p*.00093).g;
      vec3 low=weatherColor(vec3(.048,.139,.108),vec3(.028,.092,.091),vec3(.018,.045,.091));
      vec3 high=weatherColor(vec3(.304,.495,.243),vec3(.113,.294,.226),vec3(.052,.147,.209));
      vec3 c=mix(low,high,smoothstep(.296,.782,h));
      c+=weatherColor(vec3(.515,.404,.108),vec3(.165,.21,.15),vec3(.085,.113,.159))*sunlight*(.41+warm);
      float veil=smoothstep(.35,.76,texture2D(grain,p*.00155+vec2(.0,time*.0004)).b);
      c=mix(c,skyColor(),(.035+.09*weather.y+.15*veil)*(1.16+.53*dir.y));
      return c;
    }
    void main(){
      #include <clipping_planes_fragment>
      vec3 ray=normalize(P*planScale+baseOffset-cameraPosition);
      vec2 uv=vec2(.5+atan(-ray.z,ray.x)*.31831,.46+.915*ray.y);
      float side=smoothstep(.4,.85,abs(uv.x-.5));
      uv.x+=.004*side*sin(uv.y*19.);
      // 先完成过渡，再到达画幅边界。
      float toForest=1.-smoothstep(.065,.265,uv.y);
      float b=smoothstep(.79,1.,uv.y);
      vec3 sky=skyColor();
      uv.y=clamp(uv.y,.052,.997);
      vec3 photo=horizon(uv);
      float u=abs(uv.x-.5);
      if(u>.428){
        vec2 reverse=vec2(.51+.72*(1.-u)+.027*sin(uv.y*11.),uv.y+.025*sin(u*12.));
        photo=mix(photo,horizon(reverse),smoothstep(.428,.57,u));
      }
      vec3 c=mix(photo,sky,.073+.927*b);
      c=mix(c,sky,.28*side);
      if(toForest>0.) c=mix(c,valley(ray),toForest);
      float transition=1.-smoothstep(26.8,32.5,(cameraPosition.x-baseOffset.x)/planScale.x);
      c=mix(c,vec3(.045,.092,.163),.76*transition);
      float gate=(1.-smoothstep(31.28,36.66,P.x));
      float towardNight=smoothstep(.08,.97,-ray.x/max(.001,length(ray.xz)));
      gate=max(gate*.68,towardNight*(1.-smoothstep(.69,.98,abs(ray.y))));
      gate=mix(gate,1.,1.-smoothstep(31.08,32.47,P.x));
      vec3 twilight=mix(vec3(.026,.064,.079),vec3(.128,.215,.278),smoothstep(-.39,.19,ray.y));
      twilight+=.105*smoothstep(.12,.42,ray.y)*vec3(.15,.36,.48);
      c=mix(c,twilight+.155*c,gate);
      gl_FragColor=vec4(c,1.);
    }`,false,{groveTex:uniform(canopyField())});
  plane(ceiling,backdrop,38.04,3.982,4.75,13.45,9.05);
  polygon(ceiling,backdrop,[[30.88,3.421],[40.83,3.421],[40.83,.75],[44.22,.75],[44.22,8.51],[30.88,8.51]],.0285);
  const cyclo=new Batch(ceiling,0,'连续弧幕');
  function panorama(f,n){
    cyclo.grid(n,2,(u,t)=>{const [x,z]=f(u);return V(x,.021+3.97*t,z)},0xffffff)
  }
  panorama(t=>[mix(30.81,43.13,t),8.485],12);
  panorama(t=>[43.13+1.043*sin(t*PI/2),7.14+1.345*cos(t*PI/2)],28);
  panorama(t=>[44.173,mix(7.14,2.14,t)],10);
  panorama(t=>[43.18+.993*cos(t*PI/2),2.14-1.295*sin(t*PI/2)],24);
  panorama(t=>[mix(43.18,41.72,t),.845],4);
  panorama(t=>[41.72-.81*sin(t*PI/2),1.655-.81*cos(t*PI/2)],16);
  panorama(t=>[40.91,mix(1.655,3.438,t)],4);
  panorama(t=>[mix(40.91,30.81,t),3.438],10);
  cyclo.finish(backdrop);
  // 临时展位只吸附现有扶手。足爪踩在金属圆杆上，身体沿栏杆侧转，收翼露出长叉尾。
  function roost(p,yaw,scale){
    const node=group(east,'停栖的家燕');node.position.copy(p);node.rotation.y=yaw;node.scale.setScalar(scale);
    const bird=new Batch(node,0,'靛蓝覆羽与叉尾'),ink=0x172638,blue=0x294865,cream=0xf2deba;
    bird.tube([V(0,.052,-.091),V(0,.068,-.028),V(0,.087,.013),V(0,.114,.032)],
      [.009,.038,.037,.019],ink,14,12);
    bird.tube([V(0,.038,-.067),V(0,.049,-.008),V(0,.081,.034),V(0,.108,.042)],
      [.005,.03,.025,.009],cream,12,11);
    bird.ell(V(0,.12,.036),.029,.032,.032,blue,16);
    bird.ell(V(0,.11,.057),.024,.021,.016,0xc46836,13);
    bird.ell(V(0,.134,.056),.019,.013,.011,0xae5128,12);
    bird.tube([V(0,.124,.061),V(0,.122,.087)],[.009,.0006],0x221815,9);
    for(const s of [-1,1]){
      bird.ell(V(s*.024,.127,.05),.006,.006,.006,0x101011,10);
      bird.ell(V(s*.028,.13,.052),.0017,.0017,.0017,0xffffff,7);
      for(let i=0;i<6;i++){
        const v=i/5;
        bird.grid(4,9,(u,t)=>V(s*(.019+.023*sin(PI*t)-.013*t+.002*sin(PI*u)),
          .096+.011*v+.015*sin(PI*t)-t*(.044+.02*v)+(u-.5)*.017,
          .017-.155*t+.03*v), (u,t)=>tone(blend(blue,ink,v),.83+.13*sin(PI*t)+.16*u));
      }
      bird.grid(3,7,(u,t)=>V(s*(.008+.041*t+.011*(u-.5)*(1.-t)),.063-.057*t,-.059-.134*t),ink);
      const toe=V(s*.013,.008,.004);
      bird.tube([V(s*.014,.045,-.011),toe],[.004,.002],0x7a5836,6);
      for(let j=-1;j<=1;j++)bird.tube([toe,V(s*.013+.005*j,.007,.009),V(s*.013+.006*j,-.003,.012)],.0014,0x725238,5,4);
    }
    bird.finish()
  }
  roost(W2.at(.46*W2.total,W2.half,.555),-1.94,1.16);
  roost(V(plat.x1,top+.555,5.74),-.44,1.27);
  roost(V(plat.x1,top+.555,5.21),-2.9,1.06);
  const rainField=new T.BufferGeometry(),drops=[];
  for(let i=0;i<1070;i++){
    const x=rand(32,44.28),y=rand(0,3.5),z=rand(3.6,8.45);
    drops.push(x,y,z,x+.013,y-.129,z)
  }
  rainField.setAttribute('position',new T.Float32BufferAttribute(drops,3));
  const rainMat=new T.LineBasicMaterial({color:0xcde2e9,transparent:true,opacity:0,depthWrite:false,clippingPlanes:clips});
  const sheet=new T.LineSegments(rainField,rainMat);east.add(sheet);
  function animate(dt,t){
    sheet.visible=U.weather.value.y>.012;
    if(sheet.visible){
      rainMat.opacity=.255*U.weather.value.y;
      const a=rainField.attributes.position;
      for(let j=1;j<drops.length;j+=6){
        a.array[j]=((drops[j]-t*2.13)%3.5+3.5)%3.5+.16;
        a.array[j+3]=a.array[j]-.129;
      }a.needsUpdate=true
    }
  }


  const game=window.buildTreeTheatre({T,root,clips,wx,wz,px,pz,S,SY,camera,group,Batch,put,material,uniform,
    V,offset,radial,blend,tone,block,obstacle,shadow,leaf,smooth,mix,clamp,panel,basic,sprites,leave:ctx.leaveGame});


  // 导览分成观景和回程两段。平台停留时间由观众决定。
  function itinerary(points){
    const curve=new T.CatmullRomCurve3(points.map(([x,z])=>V(x,0,z)));
    curve.arcLengthDivisions=950;
    return {curve,len:curve.getLength()}
  }
  // 导览沿 routes.js 的路网走。圆厅只在门口回转：沿 B1 走到台前，停留后从西侧退回并入 S9。
  const leg=id=>R.segments.find(s=>s.id===id).pts;
  const visit=[[18.72,5.85],[18.96,6.37],[18.86,6.72],[18.49,6.67],[18.42,6.2],[18.3,5.6],[18.3,5.0]];
  // 导览绕进南侧蘑菇屋看 02 号展品：沿门轴进屋到阅读位，停留后原路退回，接回 S7。
  const visit02=[[11.383,7.043],[11.563,6.627],[11.789,6.171],[12.167,5.891],[11.774,6.173],[11.578,6.578],[11.408,6.998]];
  // 栈道折点处按 0.6 m 加密，样条贴着中心线走，不会切过护栏。
  const densify=(pts,step=.6)=>pts.flatMap((p,i)=>{
    if(!i)return [];
    const q=pts[i-1],n=Math.ceil(hypot(p[0]-q[0],p[1]-q[1])/step);
    return Array.from({length:n},(_,j)=>[mix(q[0],p[0],(j+1)/n),mix(q[1],p[1],(j+1)/n)])
  });
  // 入口路线末点与 S4 起点重合，去掉 1 mm 内的重复点，样条不会在该处急转。
  const dedupe=pts=>pts.filter((p,i)=>!i||hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1])>1e-3);
  const outbound=itinerary(dedupe(entrance.route.concat(
    leg('S4').slice(1),leg('S5').slice(1),leg('S6').slice(1),visit02,leg('S7').slice(1),leg('S8').slice(1,-1),visit,
    leg('S9').slice(2),leg('S10').slice(1),leg('S11').slice(1),leg('S12').slice(1),leg('S13').slice(1),
    leg('S14').slice(1),leg('S15').slice(1),leg('S16').slice(1),leg('S17').slice(1),
    densify(W2.pts),[[42.2,6.1]]
  )));
  const down=[W1.pts[W1.pts.length-1],...densify(W1.pts.slice().reverse())];
  const exitWalk=[[28.1,-.02],[28.045,-.47],[28.088,-1.06]];
  const homeward=itinerary([[42.3,5.4],[41.7,4.2],...down,...exitWalk]);
  const stops=[
    [6.8,4.0,9.11,4.55,.12,2.4],[10.78,5.52,12.6,6.7,.17,1.6],[12.167,5.891,11.792,5.726,-.115,3.0],
    [15.4,5.68,15.86,6.94,-.08,1.73],[18.86,6.72,19.95,7.52,.082,4.2],
    [19.2,4.1,20.4,2.7,.15,2.0],[20.3,1.62,20.6,3.4,.15,1.4],
    [24.24,7.0,26.85,5.75,.032,1.2],[25.45,2.3,24.72,1.65,-.075,1.2],
    [28.35,4.1,28.94,4.84,-.04,1.1],[35.1,5.83,42.0,7.2,.02,.8]
  ].map(([x,z,...view])=>[nearer(outbound,x,z,3600).at*outbound.len,...view]);
  let guided=false,route=outbound,travel=0,wait=0,watch=0,parting=false,transit=false;
  const flag=document.getElementById("auto");
  const touchUI=()=>document.body.classList.contains("touchui");
  const pastExit=(x,z)=>z<.25 && x>27&&x<29.2;
  function nearer(path,x,z,samples=960){
    let best=Infinity,at=0;
    for(let i=0;i<=samples;i++){
      const p=path.curve.getPointAt(i/samples),d=hypot(x-p.x,z-p.z);
      if(d<best){best=d;at=i/samples}
    }
    return {best,at}
  }
  // 从展品侧面回到导览线时，只在附近找可行走的折线。直路可走时无需搜索。
  // 采样复用漫游碰撞，避免用两点插值越过玻璃、台座、树根或长凳。
  function joinRoute(x,z,goal){
    const start=V(x,0,z),clear=(a,b)=>{
      const n=Math.ceil(a.distanceTo(b)/.047);
      for(let i=1;i<=n;i++)
        if(ctx.blocked(wx(mix(a.x,b.x,i/n)),wz(mix(a.z,b.z,i/n))))return false;
      return true
    };
    if(clear(start,goal))return [];
    const step=.119,visited=new Set([0]),queue=[{i:0,j:0,p:start}];
    const dirs=[[1,0],[0,1],[-1,0],[0,-1]];
    for(let head=0;head<queue.length;head++){
      const q=queue[head];
      if(q.p.distanceTo(goal)<step*1.52&&clear(q.p,goal)){
        const chain=[goal],out=[];
        for(let k=q;k;k=k.prev)chain.push(k.p);
        for(let i=chain.length-1;i>0;){
          let j=0;
          while(j<i-1&&!clear(chain[i],chain[j]))j++;
          if(j)out.push(chain[j]);
          i=j
        }
        return out
      }
      for(const [di,dj] of dirs){
        const i=q.i+di,j=q.j+dj,id=256*i+j;
        if(abs(i)>34||abs(j)>34||visited.has(id))continue;
        visited.add(id);
        const p=V(x+step*i,0,z+step*j);
        if(!ctx.blocked(wx(p.x),wz(p.z))&&clear(q.p,p))queue.push({i,j,p,prev:q})
      }
    }
    return null
  }
  let notice='',expires=0,rejoin=[];
  function updateRouteHUD(x,z,zone){
    const platform=onPlatform(x,z),exit=pastExit(x,z);
    let text='';
    if(zone[0]==='00'){
      const d=entrance.D(x,z);
      text=x<2.34?'从浅水池尖端踏上石板':d<entrance.lo?'沿石板走向门洞':
        d>entrance.hi?'沿原路返回中间门洞':'穿过门洞进入巨木区'
    }
    if(exit){zone[0]='↗';zone[1]='南侧过道';text=touchUI()?'已出展厅　·　点「退出」回总览':'已出展厅　·　Esc 总览'}
    else if(platform){
      zone[1]='观景平台';text=touchUI()?'点「自动导览」沿 ① 栈道返回展厅':'G 沿 ① 栈道返回展厅'
    }else if(onLane(W1,x,z)){
      zone[0]='04';zone[1]='回程栈道';text='沿金色箭头下行至出口'
    }else if(onLane(W2,x,z)){
      zone[0]='03';zone[1]='上行栈道';text='沿金色箭头走向观景平台'
    }else if(x>27.25&&x<29.62&&z<4.61&&z>0){
      text='唯一出口在 ① 栈道尽头'
    }
    if(guided)text=(parting?'回程':'导览')+'中　·　'+(touchUI()?'点「暂停导览」结束':'G 暂停');
    else if(performance.now()<expires)text=notice;
    if(flag.textContent!==text)flag.textContent=text;
    flag.hidden=!text;
  }
  function setTour(active){
    guided=false;expires=0;wait=0;transit=false;rejoin=[];
    if(!active)return;
    const x=px(camera.position.x),z=pz(camera.position.z);
    const near=nearer(outbound,x,z),back=nearer(homeward,x,z);
    parting=onPlatform(x,z)||onLane(W1,x,z)||(x>27.25&&back.best<near.best&&back.best<.81);
    route=parting?homeward:outbound;
    let {best,at}=parting?back:near;
    // 平台任意位置起步时，从当前位置走向开口，不瞬移。
    if(onPlatform(x,z)){
      route=itinerary([[x,z],...((x>41.9||z>4.6)?[[41.7,4.2]]:[]),...down,...exitWalk]);
      best=at=0
    }
    // 游戏结束后从台前退回门口，沿 B1 西侧接回草甸环线。
    if(!parting&&game.isHere(x,z)){
      at=(stops[4][0]+.11)/route.len;
      best=hypot(x-18.86,z-6.72)
    }
    if(x>2.34&&x<8.63&&z<8.634&&entrance.N(x,z)>0&&entrance.D(x,z)>entrance.door){
      at=nearer(outbound,...entrance.xy(entrance.door,.445),3000).at;
      best=.5;
    }
    if(x<2.34&&z>2.69){
      at=nearer(outbound,2.03,2.668).at;best=.5
    }
    const inGallery=x>18.48&&x<21.6&&z>.62&&z<4.78;
    if((best>.85&&!game.isHere(x,z)&&!inGallery)||at>=.999){
      notice=pastExit(x,z)?(touchUI()?'已出展厅　·　点「退出」回总览':'已出展厅　·　Esc 总览'):(touchUI()?'回到主路后再点「自动导览」':'回到主路后按 G');
      expires=performance.now()+2600;
      return
    }
    wait=0;travel=route.len*at;
    transit=best>.006;
    if(transit&&!parting){
      rejoin=joinRoute(x,z,route.curve.getPointAt(at));
      if(!rejoin){notice=touchUI()?'请靠近步道后再点「自动导览」':'请靠近步道后按 G';expires=performance.now()+2200;return}
    }
    watch=stops.findIndex(v=>v[0]>=travel+.024);
    if(watch<0)watch=stops.length;
    guided=true
  }
  function guide(dt,blocked,yaw,pitch){
    if(!guided)return;
    let view=parting||transit?null:stops[watch];
    const x=px(camera.position.x),z=pz(camera.position.z);
    if(view && travel>=view[0]&&!transit){
      wait+=dt;
      if(wait>view[4]+.82){wait=0;view=stops[++watch]}
    }
    const local=!parting&&travel>stops[4][0]-1.9&&travel<stops[6][0]+3.4;
    const look=rejoin[0]||route.curve.getPointAt(min(1,(travel+(transit?0:parting?.83:local?.73:1.55))/route.len));
    let tx=look.x,tz=look.z,ang=parting?-.1:(x>31&&x<39?.048:-.033);
    if(!parting&&x<5.87)ang=-.053-.172*smooth((5.87-x)/1.45);
    if(view){
      const weight=wait>0?1-smooth((wait-view[4])/.82):smooth(1-(view[0]-travel)/.986);
      tx=mix(tx,view[1],weight);tz=mix(tz,view[2],weight);ang=mix(ang,view[3],weight)
    }
    if(!parting&&x>40.25){
      const f=smooth((x-40.25)/1.27);
      tx=mix(tx,44.17,f);tz=mix(tz,6.52,f);ang=mix(ang,-.115,f)
    }
    if(parting&&z<.69){
      const f=smooth((.69-z)/1.36);
      tx=mix(tx,32.2,f);tz=mix(tz,-1.12,f);ang=mix(ang,-.028,f)
    }
    const diff=Math.atan2(x-tx,z-tz)-yaw;
    const turn=Math.atan2(sin(diff),cos(diff));
    const ease=1-Math.exp(-dt*3.7);
    if(!wait){
      const stride=dt*(parting?1.7:local?1.5:1.75)/S * (1-.83*smooth((abs(turn)-.58)/1.34));
      if(!transit)travel=min(route.len,travel+stride);
      const next=rejoin[0]||route.curve.getPointAt(travel/route.len);
      const factor=min(1,stride/max(.00001,hypot(next.x-x,next.z-z)));
      const nx=wx(mix(x,next.x,factor)),nz=wz(mix(z,next.z,factor));
      if(blocked(nx,nz)){
        setTour(false);notice=touchUI()?'回到通道中央后再点「自动导览」':'回到通道中央后按 G';expires=performance.now()+2200;
        return
      }
      if(factor>=.999){
        if(rejoin.length)rejoin.shift();
        else transit=false;
      }
      camera.position.x=nx;camera.position.z=nz;
      if(travel>=route.len)setTour(false)
    }
    return [yaw+turn*ease,mix(pitch,ang,ease)]
  }



  // 这些点只标示可布展的净空，无实体和碰撞。位置使用原图坐标，尺寸为世界米。
  const collection=window.installCollection({T,S,SY,root,group,V,basic,put,box,clips,obstacle,top,renderer});
  const bays=group(root,'展品点位 01–08');
  const bayToggle=document.getElementById('togBays'),pins=[];
  for(const {x,z,n,floor,h} of collection.works){
    const code=String(n).padStart(2,'0');
    const icon=document.createElement('canvas');icon.width=icon.height=128;
    const c=icon.getContext('2d');
    c.beginPath();c.arc(64,64,58,0,TAU);c.fillStyle='#b45329';c.fill();
    c.strokeStyle='#fff2d8';c.lineWidth=8;c.stroke();
    c.fillStyle='#fff7e9';c.textAlign='center';c.font='bold 63px Georgia';c.fillText(code,64,85);
    const pin=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(icon),transparent:true,depthTest:false,depthWrite:false}));
    pin.position.set(x,floor+h/SY,z);pin.renderOrder=14;bays.add(pin);pins.push(pin)
  }
  function showBays(walking){
    bays.visible=bayToggle.checked;
    if(!bays.visible)return;
    for(const pin of pins){
      pin.visible=!walking&&wx(pin.position.x)<clips[0].constant;
      if(!pin.visible)continue;
      const distance=camera.position.distanceTo(pin.getWorldPosition(V()));
      const size=distance*Math.tan(camera.fov*PI/360)*2*29/max(390,innerHeight);
      pin.scale.set(-size/S,size/SY,1);
    }
  }


  const reflectedCamera=new T.PerspectiveCamera();
  const flip=new T.Matrix4().makeScale(1,-1,1).setPosition(0,2*.049*SY,0);
  let lastReflection=-1,prevMode='';
  const target=V(1,0,0);
  function prepare(walking,plan){
    const x=px(camera.position.x),z=pz(camera.position.z);
    U.walk.value=walking?1:0;
    game.prepare(x,z,walking,guided);
    showBays(walking);
    const mode=[walking,root.visible,plan,roofGroup.visible].join();
    if(mode!==prevMode){
      prevMode=mode;
      for(const [m,old] of walls)m.material=old===floorMat?(root.visible?floor:old):(walking?wall:old);
      ceiling.visible=roofGroup.visible;
      for(const m of hiddenInPlan)m.visible=!plan;
    }
    if(walking){
      const zone=x<5.35||(x<8.67&&entrance.N(x,z)>0)?['00','水镜']:x<10.7?['01','巨木之下']:x<14.69?['01','菌褶之间']:
        game.isHere(x,z)?['01','互动圆厅']:x<17.86?['01','花海']:x<22.1?['01','高草草甸']:x<W2.pts[0][0]+.12?['02','夜林']:['03','林海'];
      const place=document.getElementById('place');
      updateRouteHUD(x,z,zone);
      if(place.textContent!==zone[1]){
        document.getElementById('stage').textContent=zone[0];place.textContent=zone[1];
        document.body.classList.toggle('canopy',zone[0]==='03'||zone[0]==='04')
      }
    }
    for(const [g,a,b] of [[west,0,10.4],[elm,0,20],[cap,4.8,21],[poppy,11.5,27],[night,16,44.5],[east,22.4,46]])
      g.visible=!walking||(x>=a&&x<=b);
    if(walking&&x<7.9&&z>0&&U.time.value-lastReflection>1/30){
      lastReflection=U.time.value;
      camera.updateMatrixWorld();
      reflectedCamera.projectionMatrix.copy(camera.projectionMatrix);
      reflectedCamera.matrixAutoUpdate=false;
      reflectedCamera.matrix.multiplyMatrices(flip,camera.matrixWorld);
      reflectedCamera.matrixWorldNeedsUpdate=true;
      const hide=[water,building.getObjectByName("sitePad"),building.getObjectByName("siteBase"),...walls.filter(([m,old])=>old===floorMat).map(([m])=>m),cap,elm,poppy].filter(m=>m&&m.visible);
      hide.forEach(m=>m.visible=false);
      const old=renderer.getRenderTarget();
      renderer.setRenderTarget(mirror);renderer.render(scene,reflectedCamera);renderer.setRenderTarget(old);
      hide.forEach(m=>m.visible=true);
    }
  }
  // 仅在创建场景时，从同一方向投一次静态光深度。漫游只做四点软采样。
  // XZ 斜投影按图纸坐标计算，物件用真实的世界矩阵，包括有局部变换的木雕。
  function bakeSun(){
    const width=min(2048,renderer.capabilities.maxTextureSize),height=width/2;
    const map=new T.WebGLRenderTarget(width,height,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
    const projection=new T.ShaderMaterial({
      uniforms:{baseOffset:U.baseOffset,planScale:U.planScale},side:T.DoubleSide,
      vertexShader:`
        uniform vec3 baseOffset,planScale;
        void main(){
          vec3 q=((modelMatrix*vec4(position,1.)).xyz-baseOffset)/planScale;
          vec2 uv=(q.xz+vec2(.52,-.34)*q.y-vec2(3.,-2.))/vec2(32.,16.);
          gl_Position=vec4(uv*2.-1.,.97-.46*q.y,1.);
        }`,
      fragmentShader:`void main(){gl_FragColor=vec4(vec3(1.-gl_FragCoord.z),1.);}`
    });
    const stage=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,80);
    building.updateMatrixWorld(true);
    for(const g of [night])g.traverse(m=>{
      if(!m.isMesh||m.material.transparent||m.isInstancedMesh)return;
      const proxy=new T.Mesh(m.geometry,projection);
      proxy.matrixAutoUpdate=false;proxy.matrix.copy(m.matrixWorld);
      proxy.frustumCulled=false;stage.add(proxy)
    });
    const oldTarget=renderer.getRenderTarget(),bg=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
    renderer.setRenderTarget(map);renderer.setClearColor(0x000000,1);
    renderer.render(stage,cam);renderer.setRenderTarget(oldTarget);renderer.setClearColor(bg,alpha);
    projection.dispose();
    U.sunMap.value=map.texture;
    U.sunTexel.value.set(1/width,1/height);
  }
  bakeSun();
  ao.needsUpdate=true;
  return {
    prepare,guide,setTour,game,collection,get guiding(){return guided},
    Batch,surface,
    blocked:(x,z)=>entrance.waterBlocked(x,z)||game.onStage(x,z)||edgeBlock(x,z),
    groundHeightAt:(x,z)=>SY*level(px(x),pz(z)),
    setWeather(idx){target.set(+(idx===0),+(idx===1),+(idx===2))},
    update(dt,t){
      U.time.value=t;U.weather.value.lerp(target,1-Math.exp(-dt*2.5));
      animate(dt,t);
      game.animate(dt,t);
    }
  };
};


