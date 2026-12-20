// 西侧入口。D 是沿斜墙从尖端量起的距离，N 是到玻璃面的垂距（向水池为正）。
window.waterEntrance=(()=>{
  "use strict";
  const x0=2.34,z0=1.632,x1=8.63,z1=8.634;
  const len=Math.hypot(x1-x0,z1-z0),dx=(x1-x0)/len,dz=(z1-z0)/len;
  const D=(x,z)=>(x-x0)*dx+(z-z0)*dz,N=(x,z)=>(z-z0)*dx-(x-x0)*dz;
  const xy=(d,n=0)=>[x0+d*dx-n*dz,z0+d*dz+n*dx];
  // 门洞占一块半石板：西缘在第 4、5 块石板的接缝，东缘收在第 6 块石板的中线，玻璃正好盖住门后那堵墙。
  const pitch=.884,count=9,start=1.031,lo=start+4.5*pitch,hi=lo+1.5*pitch,door=(lo+hi)/2;
  const mid=.5,half=.477;
  const pool=[[x0,z0],[x0,z1],[x1,z1]];
  // 按原始轮廓的起点定位，保留收纳室和科技之门以东的折线。
  function revise(fp){
    const [x,z]=fp.o[0],shape=(o,holes=[])=>({h:fp.h,o,holes});
    if(x===16.186&&z===4.704)return [shape([...fp.o.slice(0,26),
      [4.921,3.365],[3.91,3.365],[3.91,.467],[2.34,.467],[2.34,.344],[4.054,.344],
      ...fp.o.slice(42)],[fp.holes[2]])];
    if(x===3.838&&z===8.975)return [shape([...fp.o.slice(12,31),
      [8.573,8.49],[8.781,8.49],...fp.holes[1].slice(0,8)],[fp.holes[0]]),
      shape([[3.96,8.675],[8.573,8.675],[8.573,9.249],[3.96,9.249]])];
    if(x===1.981&&z===1.021||x===.309&&(z===5.849||z===7.706))return [];
    // 管井西北角让给 ① 坡道：把井壁改到实心块内部，原井壁与门扇弧线不再外露。
    if(x===44.412&&z===9.192)return [shape([...fp.o.slice(0,14),
      [30.70,2.00],[29.65,2.00],[29.65,1.90],[30.70,1.90],...fp.o.slice(32)])];
    // 圆厅东侧白块的北端收成直墙，避免墙体伸出实心块东侧。
    if(x===20.055&&z===9.192)return [shape([...fp.o.slice(0,26),
      [22.933,9.192],[22.748,9.192],...fp.o.slice(31)])];
    return null
  }
  const row=i=>xy(start+i*pitch,mid);
  // 先沿西侧步道，再走石板到两扇开启的玻璃门中间。
  const route=[[1.15,1.35],[1.42,2.185],[2.031,2.668],row(0),row(1),row(2),row(3),
    row(4),row(5),xy(door,mid-.05),xy(door,-.118),[6.218,5.773]];
  function waterBlocked(x,z){
    if(x<x0||x>x1||z<z0||z>z1)return false;
    const n=N(x,z);
    if(n<0)return false;
    const d=D(x,z);
    return d<start-pitch/2||d>start+pitch*(count-.5)||n>mid+half-.031
  }
  function build(env){
    const {T,west,ceiling,V,group,plane,polygon,put,material,basic,uniform,Batch,obstacle,box}=env;
    const {PI,cos,sin,abs,max,min}=Math,TAU=2*PI;
    const pt=(d,h,n=0)=>{const [x,z]=xy(d,n);return V(x,h,z)};
    const silver=new Batch(west,8,'玻璃收口与池沿'),stone=new Batch(west,0,'九块沿墙石板'),
      glow=new Batch(west,9,'门洞与踏步灯带');
    const strut=(b,a,c,r,k)=>b.tube([a,c],r,k,7,1);
    const tile=material(`
      void main(){
        #include <clipping_planes_fragment>
        vec2 p=P.xz;
        vec2 f=p/vec2(1.14,.575);
        f.x+=.5*mod(floor(f.y),2.);
        vec2 edge=abs(fract(f)-.5);
        float grout=smoothstep(.489,.499,max(edge.x,edge.y));
        float grainy=texture2D(grain,p*vec2(1.05,1.94)).x-.5;
        float tone=texture2D(grain,(floor(f)+.5)/256.).g;
        vec3 c=vec3(.923,.908,.856)+.026*grainy+.031*(tone-.5)-.105*grout;
        c*=1.-.3*canopy(P,N);
        c*=.79+.21*smoothstep(.22,.71,p.x);
        c*=1.-.08*exp(-5.*abs(p.x-2.34));
        gl_FragColor=vec4(c,1.);
      }`);
    plane(west,tile,(x0+.245)/2,.034,4.75,x0-.245,9.018);
    const mirror=new T.WebGLRenderTarget(704,416,{depthBuffer:true});
    const waterMat=material(`
      uniform sampler2D reflected;
      void main(){
        #include <clipping_planes_fragment>
        vec2 q=ndc.xy/ndc.w*.5+.5;
        vec2 p=P.xz;
        float w=sin(p.x*22.+time*.73+sin(p.y*16.)+cos(p.x*15.-time*.56))+sin(p.y*39.+time+sin(12.*p.x+sin(p.y*21.)));
        float f=1.-abs(normalize((cameraPosition-baseOffset)/planScale-P).y);
        vec3 r=texture2D(reflected,clamp(q+vec2(.004*w,.009*w+.003*sin(p.x*56.+time)),.002,.998)).rgb;
        float nearEdge=min(p.x-2.34,8.634-p.y);
        float dist=dot(p-vec2(2.34,1.632),vec2(-.744,.668));
        vec3 c=mix(vec3(.48,.767,.888),vec3(.67,.865,.934),.56+.32*sin(p.y*2.8+sin(p.x*3.7)));
        c+=.013*w+vec3(.13,.112,.083)*waves(p*1.51);
        c*=.82+.18*smoothstep(.0,.30,nearEdge);
        c*=.7+.30*smoothstep(.92,1.17,dist);
        c*=1.-.26*canopy(P,N);
        c=mix(c,r,walk*(.121+.324*f*f));
        gl_FragColor=vec4(c,1.);
      }`,false,{reflected:uniform(mirror.texture)});
    const water=polygon(west,waterMat,pool,.049);water.name='三角浅水池';
    for(let i=0;i<2;i++){
      const [ax,az]=pool[i],[bx,bz]=pool[i+1];
      strut(silver,V(ax,.052,az),V(bx,.052,bz),.012,0x93b2b9)
    }
    // 局部坐标中做真正的圆角矩形。首块在岸边截平，切口贴合直道。
    for(let i=0;i<count;i++){
      const d=start+i*pitch,r=.105,hd=pitch*.465;
      stone.grid(48,5,(u,t)=>{
        const step=Math.round(48*u)%48,k=Math.floor(step/12),a=(k+step%12/11)*PI/2;
        const f=[.92,1,1,.987,.946,0][t*5];
        const sx=(k===0||k===3?1:-1)*(hd-r)+r*cos(a),sz=(k<2?1:-1)*(half-r)+r*sin(a);
        const p=pt(d+sx*f,[.014,.05,.096,.107,.111,.111][t*5],mid+sz*f);
        p.x=max(p.x,x0+.003);return p
      },(u,t)=>env.tone(0xe6dece,[.37,.49,.62,.91,1,1][t*5]));
    }
    const slabMat=material(`
      void main(){
        #include <clipping_planes_fragment>
        vec2 p=P.xz;
        float chalk=texture2D(grain,p*1.03).g-.5;
        float smudge=texture2D(grain,p*.075).x-.5;
        vec3 c=C*(1.-.3*canopy(P,N)+.019*smudge)+.05*chalk;
        c+=.013*sin(p.x*24.+p.y*3.6+smudge);
        gl_FragColor=vec4(c,1.);
      }`,true);
    stone.finish(slabMat);
    // 玻璃上落的是大片树冠的投影：墙顶连成一片，往下越来越稀，不画树干。
    // 画布按世界米铺（图纸米横向 ×2.6、竖向 ×2），这样画出来的圆在展厅里才是圆的。
    const FL=9.408,FB=3.963,WM=FL*2.6,WH=FB*2;
    const forestCanvas=document.createElement('canvas');forestCanvas.width=2048;forestCanvas.height=1024;
    const fx=forestCanvas.getContext('2d');
    fx.fillStyle='#fff';fx.fillRect(0,0,2048,1024);
    fx.scale(2048/WM,1024/WH);
    let fseed=20261217;const fr=(a,b)=>{fseed=(1664525*fseed+1013904223)>>>0;return a+(b-a)*fseed/4294967296};
    const leaf=(x,z,len,wid,rot,a)=>{
      fx.save();fx.translate(x,z);fx.rotate(rot);fx.fillStyle='rgba(0,0,0,'+a+')';
      fx.beginPath();fx.moveTo(0,0);fx.quadraticCurveTo(wid,-len*.5,0,-len);fx.quadraticCurveTo(-wid,-len*.5,0,0);fx.fill();fx.restore()
    };
    // 一团叶子：几片柔边圆斑错开叠起来，再撒几片叶子，边缘留出缺口，树冠才不是一整块。
    const clump=(x,z,r,a)=>{
      for(let i=0;i<3;i++){
        const ox=fr(-r,r)*.6,oz=fr(-r,r)*.5,rr=r*fr(.45,.7);
        const g=fx.createRadialGradient(x+ox,z+oz,rr*.3,x+ox,z+oz,rr);
        g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(1,'rgba(0,0,0,0)');
        fx.fillStyle=g;fx.beginPath();fx.arc(x+ox,z+oz,rr,0,TAU);fx.fill()
      }
      for(let i=0;i<5;i++)leaf(x+fr(-r,r)*.85,z+fr(-r,r)*.85,fr(.22,.4),fr(.07,.14),fr(0,TAU),a*fr(.7,1))
    };
    // 一大片树冠：四团叶斑叠开，再撒一圈散叶，边缘留出漏光的缺口。
    const bough=(x,z,r,a)=>{
      for(let i=0;i<4;i++)clump(x+fr(-r,r)*.5,z+fr(-r,r)*.4,r*fr(.55,.8),a);
      for(let i=0;i<12;i++)leaf(x+fr(-r,r)*.95,z+fr(-r,r)*.85,fr(.3,.55),fr(.1,.19),fr(0,TAU),a*fr(.7,1))
    };
    // 树冠投影：墙顶连成一大片，往下越来越稀，靠近地面只留零星叶影；不画树干。
    for(let i=0;i<18;i++)bough(fr(0,WM),fr(-WH*.06,WH*.3),fr(1.9,3.3),fr(.36,.52));
    for(let i=0;i<13;i++)bough(fr(0,WM),fr(WH*.28,WH*.62),fr(1.3,2.4),fr(.24,.38));
    for(let i=0;i<8;i++)bough(fr(0,WM),fr(WH*.6,WH*.9),fr(.7,1.3),fr(.12,.2));
    // 投影是柔的：整张画布做两遍盒式模糊，棱纹再把它横向抹开。
    const soften=(r,passes)=>{
      const w=2048,h=1024,img=fx.getImageData(0,0,w,h),d=img.data;
      const f=new Float32Array(w*h),t=new Float32Array(w*h);
      for(let i=0;i<f.length;i++)f[i]=d[i*4]/255;
      for(let p=0;p<passes;p++){
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          let s=0;for(let k=-r;k<=r;k++)s+=f[y*w+min(w-1,max(0,x+k))];
          t[y*w+x]=s/(2*r+1)
        }
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          let s=0;for(let k=-r;k<=r;k++)s+=t[min(h-1,max(0,y+k))*w+x];
          f[y*w+x]=s/(2*r+1)
        }
      }
      for(let i=0;i<f.length;i++){const v=255*f[i];d[i*4]=d[i*4+1]=d[i*4+2]=v;d[i*4+3]=255}
      fx.putImageData(img,0,0)
    };
    soften(3,2);
    const forestTex=new T.CanvasTexture(forestCanvas);
    forestTex.wrapS=T.ClampToEdgeWrapping;forestTex.wrapT=T.ClampToEdgeWrapping;forestTex.anisotropy=4;
    // 竖棱玻璃：每条棱是一枚横向的柱面透镜，把背后的东西压成竖条；森林的投影落在玻璃朝水池的那一面。
    const height=3.963,lintel=1.591;
    const frosted=material(`
      uniform sampler2D forest;
      void main(){
        #include <clipping_planes_fragment>
        vec3 eye=normalize((cameraPosition-baseOffset)/planScale-P);
        vec3 normal=normalize(N);
        if(dot(normal,eye)<0.)normal=-normal;
        float ph=uv0.x*6.2832/.055;
        // 站远了棱纹小于一个像素，棱的明暗和高光一起淡出，避免摩尔纹。
        float sharp=1.-smoothstep(.6,1.9,fwidth(ph));
        float rib=mix(.5,.5+.5*cos(ph),sharp);
        float grit=texture2D(grain,uv0*vec2(1.3,1.3)).x-.5;
        // 玻璃厚薄不匀的云雾感用解析函数给，采样噪声贴图在掠射角会糊成规则格子。
        float cloud=.25*(sin(uv0.x*.83+1.7*sin(uv0.y*.61))+sin(uv0.y*1.13+1.3*sin(uv0.x*.47)));
        vec2 fuv=vec2(uv0.x/9.408,uv0.y/3.963);
        // 棱纹把树影横向抹开：取三条棱宽内的七次采样求平均，再让每条棱的明暗切进影子里。
        float plant=0.;
        for(int i=0;i<7;i++)plant+=1.-texture2D(forest,fuv+vec2((float(i)-3.)*.012/9.408,0.)).r;
        plant*=.142857*(.78+.22*rib);
        vec3 tint=mix(vec3(.74,.86,.89),vec3(.93,.97,.98),.5+.9*cloud);
        tint*=.94+.06*rib;
        tint*=.99+.02*grit;
        tint=mix(tint,tint*vec3(.58,.72,.63),.78*plant);
        tint*=1.-.34*canopy(P,N);
        tint+=vec3(.05,.054,.05)*pow(rib,6.)*sharp;
        // 棱纹把背后的景物完全打散，玻璃不透出清晰的形状。
        gl_FragColor=vec4(tint,1.);
      }`,false,{forest:uniform(forestTex)},{transparent:true,depthWrite:false,extensions:{derivatives:true}});
    function glazing(name,coords,p,angle,mat){
      const profile=new T.Shape(coords.map(([u,v])=>new T.Vector2(u,v)));
      const sheet=put(west,new T.ShapeGeometry(profile),mat,p,name);
      sheet.rotation.y=-angle;sheet.renderOrder=2
    }
    // 一个凹多边形形成整块斜玻璃，门洞上方仍连续，无竖梃。
    const angle=Math.atan2(dz,dx);
    glazing('整面磨砂斜玻璃 · 一板半门洞',[[0,.032],[lo,.032],[lo,lintel],[hi,lintel],[hi,.032],[len,.032],[len,height],[0,height]],pt(0,0),angle,frosted);
    const rim=0x649ca4;
    for(const [a,b] of [[0,lo],[hi,len]]){
      const [x,z]=xy(a),[xx,zz]=xy(b);
      obstacle(x,z,xx,zz,.012);
      strut(silver,pt(a,.077),pt(b,.077),.023,rim)
    }
    strut(silver,pt(0,height),pt(len,height),.026,rim);
    strut(silver,pt(lo,lintel),pt(hi,lintel),.019,rim);
    strut(glow,pt(lo,lintel-.018),pt(hi,lintel-.018),.008,0xfff2c5);
    for(const d of [0,lo,hi,len]){
      strut(silver,pt(d,.034),pt(d,d===lo||d===hi?lintel:height),.013,rim)
    }
    // 门后那堵墙离玻璃面只有 0.2 m，站在水池边斜着看过去会从门洞里露出来；东侧加一道玻璃收口把它整个挡住。
    // 收口深度按最刁的一条视线定：门洞西缘到墙最远一角（沿墙 7.63、离玻璃 1.44），要 0.73 才挡得严。
    const jamb=.75;
    glazing('门洞东侧玻璃收口',[[0,.032],[jamb,.032],[jamb,height],[0,height]],pt(hi,0),Math.atan2(-dx,dz),frosted);
    {
      const [x,z]=xy(hi,0),[xx,zz]=xy(hi,-jamb);
      obstacle(x,z,xx,zz,.012);
      strut(silver,pt(hi,.077),pt(hi,.077,-jamb),.023,rim);
      strut(silver,pt(hi,.034,-jamb),pt(hi,height,-jamb),.013,rim)
    }
    // 门洞不装门扇：整面玻璃只留一个半板宽的洞口，石板路直接穿过去。
    for(const d of [door-.236,door+.236]){
      const nose=pt(d,.115,.318);
      for(const s of [-1,1])strut(glow,nose,pt(d+.085*s,.115,.429),.01,0xfffdeb)
    }
    // 西入口右边的收纳室与水区分开，门面退到通道外沿。
    box(west,basic(0xd7d5c9),V(x0-.013,1.99,1.025),.039,3.955,1.23);
    box(west,basic(0x888e83),V(x0-.038,.713,1.002),.023,1.392,1.037);
    box(west,basic(0xd1d2c9),V(x0-.052,.709,1.002),.017,1.365,1.016);
    strut(silver,V(x0-.088,.473,1.39),V(x0-.088,.65,1.39),.014,0x977e52);
    obstacle(x0,.398,x0,z0,.053);
    silver.finish();glow.finish();
    // 浅色实顶覆盖直道，右手边整块天窗的投影与水池同形。
    const groveRoof=plane(ceiling,env.wall,14.28,3.989,4.75,15.9,9.03);
    env.measureMural(groveRoof.geometry);
    const westRoof=plane(ceiling,env.wall,3.306,3.98,4.75,6.14,9.022);
    env.measureMural(westRoof.geometry);
    const sky=material(`
      void main(){
        #include <clipping_planes_fragment>
        vec2 p=P.xz*.052+time*.00053;
        float f=texture2D(grain,p).x;
        vec3 c=mix(vec3(.727,.857,.947),vec3(1.,.994,.945),f);
        gl_FragColor=vec4(c,1.);
      }`);
    polygon(ceiling,sky,pool,3.963);
    const frame=new Batch(ceiling,8,'浅水池上方天窗');
    for(let i=0;i<3;i++){
      const a=pool[i],b=pool[(i+1)%3];strut(frame,V(a[0],3.944,a[1]),V(b[0],3.944,b[1]),.029,0x94aaa9)
    }
    for(let i=1;i<5;i++){
      const p=pt(len*i/5,3.943);
      strut(frame,p,V(p.x,3.943,z1),.013,0xa7b6b8);
      strut(frame,p,V(x0,3.943,p.z),.013,0xa7b6b8)
    }
    frame.finish();
    return {mirror,water}
  }
  return {revise,build,route,waterBlocked,D,N,door,lo,hi,xy,row,count}
})();
