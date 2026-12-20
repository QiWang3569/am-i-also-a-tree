'use strict';
// 展具尺寸与视点高度使用实际米。基座位置沿用展厅图纸的 x、z 轴。
// 相机为与总平面匹配而反射了 X，画芯 UV 在此单独对齐，不改原图。
window.installCollection = function({T,S,SY,root,group,V,basic,put,box,clips,obstacle,top,renderer}) {
  const {cos,sin,PI,atan2,hypot,abs,max,min}=Math;
  const art=window.TREE_ART;
  function place(n,zone,x,z,h,eyeX,eyeZ,w,ratio,angle,fov,turn=0,pan=0,eyeH=1.58) {
    const yaw=atan2(eyeX-x,eyeZ-z)+turn;
    return {n,zone,x,z,h,eyeX,eyeZ,eyeH,w,b:w/ratio,yaw,tilt:angle*PI/180,fov,pan,
      floor:n>6?top:n===2?.045:.02,...art[n-1]};
  }
  const door=atan2(7.29-5.81,11.25-12.05),a=door+1.68,R=.814;
  const works=[
    place(1,'巨木南侧',9.195,1.065,1.02,8.45,1.63,1.035,4860/3484,26,38,.281,-.166),
    place(2,'蘑菇屋',12.05+R*cos(a)/S,5.81+R*sin(a)/S,1.47,12.167,5.891,1.274,1504/648,0,77,-.015,.191),
    place(3,'巨型花海',15.86,6.94,1.37,15.53,5.98,1.66,1280/890,4,49,.16,.138),
    place(4,'高草过渡区',20.73,3.49,1.09,21.39,3.27,1.32,1.75,34,55,.13,-.126),
    place(5,'篝火休憩区',23.57,2.99,1.22,24.05,3.68,1.64,1831/1122,6,58,.082,-.269,1.45),
    place(6,'夜林短墙',25.42,.855,1.50,25.27,2.43,2.05,1280/1014,0,44,.095,.13),
    place(7,'玻璃平台入口',41.39,6.438,1.08,42.08,7.139,1.39,1.45,31,46,.103,.085),
    place(8,'平台远端',43.044,2.54,.793,41.97,2.84,1.637,1134/709,56,42,-.273,.175,1.27)
  ];
  // 使用局部坐标生成顺纹木料，弧面与直框共用。各材质自带柔和的展灯明暗。
  function finish(tint,kind=0) {
    return new T.ShaderMaterial({
      clipping:true,clippingPlanes:clips,side:T.DoubleSide,
      uniforms:{tone:{value:new T.Color(tint)},kind:{value:kind}},
      vertexShader:`
        #include <clipping_planes_pars_vertex>
        varying vec3 n,p;
        void main(){
          p=position;n=normalMatrix*normal;
          vec4 mvPosition=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*mvPosition;
          #include <clipping_planes_vertex>
        }`,
      fragmentShader:`
        #include <clipping_planes_pars_fragment>
        varying vec3 n,p;uniform vec3 tone;uniform float kind;
        void main(){
          #include <clipping_planes_fragment>
          vec3 N=normalize(n); if(!gl_FrontFacing) N=-N;
          float L=dot(N,normalize(vec3(-.4,.62,.8)));
          float k=.74+.25*L+.09*max(0.,N.y);
          if(kind>0. && kind<3.){
            vec2 q=kind==1.?p.xy:p.yx;
            float f=q.x+sin(q.y*8.+q.x*35.+p.z)*.002+sin(q.x*96.-q.y*3.)*.0007+p.z*.28;
            float rings=.5*sin(f*594.+sin(126.*f)*3.)+.22*cos(f*241.)+.3*cos(1521.*f);
            k+=.108*rings+.042*sin(115.*q.x+q.y*2.);
          }
          vec3 c=tone*k;
          if(kind==3.)c+=vec3(.58,.47,.30)*pow(max(0.,dot(N,normalize(vec3(-.26,.44,1.)))),12.);
          if(kind==4.){
            float glow=exp(-.66*p.x*p.x-1.7*abs(p.y-1.1));
            c+=vec3(.38,.28,.125)*glow+vec3(.04,.04,.01)*max(0.,1.-length(p.xy*.62));
          }
          gl_FragColor=vec4(c,1.);
        }`
    });
  }
  const oak=finish(0xc18a53,1),rim=finish(0xe8b878,2),edge=finish(0xa3683b,2);
  const lightOak=finish(0xe8ba82,1),bark=finish(0x90613f,1),dark=finish(0x533622,2);
  const brass=finish(0xb88b47,3),gold=finish(0xe4b862,3),bronze=finish(0x6f5539,3);
  const stone=finish(0x293828,4),paper=finish(0xf5e4c8,2),glow=basic(0xffe4a3);
  const bar=(g,m,x,y,z,w,h,d)=>box(g,m,V(x,y,z),w,h,d);
  function cyl(g,m,x,y,z,r,h,r2=r) {
    return put(g,new T.CylinderGeometry(r2,r,h,28),m,V(x,y,z));
  }
  function oval(g,m,x,y,z,w,h,d){
    const o=put(g,new T.SphereGeometry(1,24,14),m,V(x,y,z));o.scale.set(w,h,d);return o
  }
  function bend(g,m,points,radii) {
    const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
    const geom=new T.TubeGeometry(path,32,1,12,false);
    const attr=geom.attributes.position;
    for(let i=0;i<=32;i++){
      const t=i/32*(radii.length-1),k=min(Math.floor(t),radii.length-2);
      const r=radii[k]+(radii[k+1]-radii[k])*(t-k),p=path.getPointAt(i/32);
      for(let j=0;j<=12;j++){
        const a=i*13+j,q=V().fromBufferAttribute(attr,a).sub(p).multiplyScalar(r).add(p);
        attr.setXYZ(a,q.x,q.y,q.z)
      }
    }
    geom.computeVertexNormals();
    return put(g,geom,m)
  }
  // 按 1217 原始书页的边缘与书脊取 UV。04 是斜拍的两页，07 外面有白底。
  const topLeft=[210,203,194,184,172,160,148,137,130,129,145],
        topRight=[145,131,123,118,113,107,101,93,86,79,72];
  const mix=(a,b,t)=>a+(b-a)*t;
  function readUV(n,u,v){
    if(n===4){
      const first=u<.5,t=first?2*u:2*u-1,ys=first?topLeft:topRight;
      const k=min(9,Math.floor(t*10));
      const x0=first?mix(153,695,t):mix(695,1246,t);
      const x1=first?mix(167,797,t):mix(797,1424,t);
      const y0=mix(ys[k],ys[k+1],10*t-k)+3;
      const y1=(first?mix(914,825,t):mix(825,731,t))-3;
      return [mix(x0,x1,v)/1500,1-mix(y0,y1,v)/1011];
    }
    if(n===7)return [(u<.5?mix(83,542,2*u):mix(542,1008,2*u-1))/1080,1-mix(224,864,v)/1080];
    return [u,1-v]
  }
  const loading=[];
  function display(g,{n,w,b,image,title},book){
    const isArc=n===2;
    function warp(x,y,z){
      if(!isArc)return V(x,y,z);
      const r=R-z;
      return V(r*sin(x/R),y,R-r*cos(x/R))
    }
    function block(m,x,y,z,width,height,depth){
      const geo=new T.BoxGeometry(width,height,depth,isArc?48:1);
      if(isArc){
        const p=geo.attributes.position;
        for(let i=0;i<p.count;i++){
          const q=warp(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z);
          p.setXYZ(i,q.x-x,q.y-y,q.z-z)
        }
        geo.computeVertexNormals();
      }
      return put(g,geo,m,V(x,y,z))
    }
    const trim=book?.072:n===8?.028:.038;
    // 夹层背板、阴线、压边和书口均有实际厚度。
    block(n===8?bronze:edge,0,0,-.04,w+trim*2,b+trim*2,.071);
    if(book){
      block(rim,0,0,-.005,w+trim*2-.006,b+trim*2-.006,.013);
      block(dark,0,-.002,.006,w+.026,b+.018,.012);
      for(const s of [-1,1]){
        block(paper,s*w*.25,0,.021,w*.5+.006,b+.005,.021);
        for(let i=0;i<3;i++)block(paper,s*(w*.5+.004),0,.014+.005*i,.004,b,.002)
      }
      block(edge,0,-b/2-.036,.041,w+.144,.044,.096);
      block(rim,0,-b/2-.017,.071,w+.143,.006,.035)
    } else {
      block(dark,0,0,-.002,w+.012,b+.012,.014);
      for(const s of [-1,1]){
        block(n===8?brass:rim,0,s*(b+trim+.006)*.5,.009,w+2*trim,trim-.006,.031);
        block(n===8?brass:lightOak,s*(w+trim+.006)*.5,0,.009,trim-.006,b+.012,.031);
        block(brass,0,s*(b*.5+.004),.014,w+.012,.003,.006);
      }
    }
    const geo=new T.PlaneGeometry(w,b,80,12),pos=geo.attributes.position,uv=geo.attributes.uv;
    const colors=[];
    for(let i=0;i<pos.count;i++){
      const u=(i%81)/80,v=Math.floor(i/81)/12,d=abs(2*u-1);
      const rise=book?.032+.032*sin(PI*d)**.62+.004*sin(2*PI*d):.006;
      const p=warp((.5-u)*w,(.5-v)*b,rise);
      pos.setXYZ(i,p.x,p.y,p.z);uv.setXY(i,...readUV(n,u,v));
      const k=(n===1?.881:n===7?.869:n===3||n===8?.898:n===5?1.089:.987)*
        (book?1-.18*Math.exp(-d*44)-.032*d*d:.997-.044*v**4);
      colors.push(k,k*.994,k*.976);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    const tex=new T.TextureLoader();
    let resolve;
    loading.push(new Promise(r=>resolve=r));
    const map=tex.load(image,()=>resolve(true),undefined,()=>{console.error('画芯读取失败',title);resolve(false)});
    map.anisotropy=min(8,renderer.capabilities.getMaxAnisotropy());
    put(g,geo,basic(0xffffff,{map,vertexColors:true}),null,'画芯 · '+title);
  }
  function readingLamp(g,b,w){
    const x=.32*w,y=b*.5;
    bend(g,brass,[[x,y-.13,-.06],[x,y+.15,-.07],[x-.026,y+.191,.02],
      [x-.07,y+.18,.09],[x-.14,y+.18,.09]],[.014,.014,.012,.012,.016]);
    bar(g,bronze,0,y+.18,.09,w*.47,.043,.055);
    bar(g,glow,0,y+.157,.09,w*.44,.006,.045);
    bar(g,brass,0,y+.199,.09,w*.458,.008,.056)
  }
  for(const item of works){
    const {n,x,z,h,w,b,yaw,tilt,floor}=item;
    const base=group(root,'布展 '+('0'+n).slice(-2));
    base.position.set(x,floor,z);base.scale.set(1/S,1/SY,1/S);
    const g=group(base,item.title);g.rotation.y=yaw;
    const board=group(g,'展面');
    board.position.set(0,h,0);board.rotation.x=-tilt;
    const book=[1,4,7].includes(n);
    display(board,item,book);
    if(n!==2){
      const r=(n===6?1.52:w*.5+(book?.07:.035))/S;
      const d=(n===6?.18:(b*.5+.062)*sin(tilt)+.075)/S;
      obstacle(x-r*cos(yaw),z+r*sin(yaw),x+r*cos(yaw),z-r*sin(yaw),d)
    }
    if(n===1||n===3){
      const fork=n===3,join=h-(fork?b*.5+.249:.18);
      const woody=fork?lightOak:oak;
      bend(g,woody,[[0,-.026,-.11],[.026,.21,-.14],[.008,join*.76,-.133],
        [0,join,-.117],[-.022,join+.125,-.095]],[.171,.104,.068,.083,.069]);
      for(const s of [-1,1]){
        bend(g,woody,[[0,join-.115,-.121],[s*.065,join-.012,-.119],
          [s*.26,join+.12,-.095],[s*w*.305,join+(fork?.302:.221),-.09]],[.043,.063,.045,.026]);
        if(fork)bend(g,rim,[[s*.21,join+.094,-.102],[s*.344,join+.159,-.008],
          [s*.415,join+.222,.047],[s*.458,join+.292,.052]],[.032,.031,.022,.008]);
        for(const k of [-1,1]){
          bend(g,oak,[[0,.24,-.12],[s*.105,.096,-.12+k*.075],
            [s*.198,.037,k*.165-.118],[s*.357,.008,k*.23-.118]],[.06,.061,.034,.008]);
        }
      }
      if(fork)readingLamp(board,b,w);
    }else if(n===4){
      bar(g,oak,0,h*.46,-.139,.15,h*.94,.146);
      bar(g,bronze,0,.04,-.139,.17,.086,.168);
      bar(g,bronze,0,h-.14,-.139,.32,.055,.14);
      readingLamp(board,b,w)
    }else if(n===5){
      for(const side of [-1,1]){
        bar(g,oak,side*w*.35,h*.472,-.091,.087,h*.947,.085);
        bar(g,bronze,side*w*.35,.049,-.091,.096,.112,.098)
      }
    }else if(n===6){
      bar(g,stone,0,1.431,-.171,3.055,2.885,.18);
      bar(g,bronze,0,.034,-.17,3.062,.068,.195);
      bar(g,bronze,0,2.83,.042,1.46,.046,.252);
      bar(g,glow,0,2.804,.117,1.32,.008,.089)
    }else if(n===7){
      cyl(g,dark,0,.004,-.116,.218,.008);
      cyl(g,brass,0,.011,-.116,.207,.012,.204);
      cyl(g,bronze,0,.022,-.116,.202,.023,.195);
      cyl(g,brass,0,.042,-.116,.148,.016,.102);
      cyl(g,brass,0,h*.48,-.116,.042,h*.925,.035);
      cyl(g,bronze,0,.097,-.116,.052,.118,.048);
      bar(g,bronze,0,h-.124,-.118,.279,.061,.123);
      // 扶手上停栖的黄铜鸟，保留原有林海飞鸟。
      const bird=group(base,'栖鸟');bird.position.set((41.15-x)*S,.555*SY,(6.845-z)*S);
      bird.rotation.y=2.48;
      for(const side of [-1,1]){
        cyl(bird,bronze,side*.032,.042,0,.007,.086);
        bar(bird,brass,side*.032,.005,0,.014,.012,.074)
      }
      oval(bird,gold,0,.136,0,.071,.078,.143).rotation.x=-.34;
      oval(bird,gold,0,.209,.091,.059,.059,.068);
      for(const side of [-1,1]){
        oval(bird,brass,side*.062,.143,-.018,.017,.046,.115).rotation.x=-.32;
        for(let i=0;i<4;i++){
          oval(bird,gold,side*(.074-.003*i),.14+.008*i,-.04-.007*i,.007,.008,.086).rotation.x=-.5+.086*i;
        }
        oval(bird,dark,side*.048,.221,.119,.009,.009,.009)
      }
      oval(bird,brass,0,.09,-.161,.044,.014,.104).rotation.x=-.1;
      put(bird,new T.ConeGeometry(.023,.076,12),bronze,V(0,.211,.179)).rotation.x=PI/2
    }else if(n===8){
      for(const side of [-1,1]){
        const x=side*.364*w;
        cyl(g,bronze,x,.28,.113,.029,.56);
        cyl(g,dark,x,.006,.113,.095,.012);
        cyl(g,brass,x,.023,.113,.086,.032);
        cyl(g,bronze,x,.054,.113,.043,.041,.038);
        bar(g,brass,x,.538,.105,.086,.075,.18)
      }
    }
  }
  return {works,ready:Promise.all(loading)};
};
