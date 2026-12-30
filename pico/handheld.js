// All dimensions in millimetres. The body origin is the centre of its front face.
// Layout coordinates (x,y) use +y down. Geometry is modelled in right-handed XYZ.
function modelFor(system,source){
 const T=PicoGL, tv=system==="n64",advance=system==="gba",color=system==="gbc",dmg=system==="gb"
 const W=tv?160:advance?144:color?78:90,H=tv?145:advance?82:color?133:148,D=tv?66:advance?23:color?25:31
 const sw=tv?112:advance?61.2:color?44:47,sh=sw*source.height/source.width,sy=tv?-19:advance?-1.5:color?-34:-32
 const root=new T.Group(),parts=[],textures=new Set(),mats=new Set(),geos=new Set()
 const tau=Math.PI*2
 function canvas(w,h,paint,grain=false){
  const c=document.createElement("canvas")
  c.width=w;c.height=h
  paint(c.getContext("2d"),w,h)
  const tex=new T.CanvasTexture(c)
  textures.add(tex);tex.anisotropy=4
  if(!grain)tex.colorSpace=T.SRGBColorSpace
  return tex
 }
 const grain=canvas(256,256,(c,w,h)=>{
  const d=c.createImageData(w,h)
  for(let i=0;i<d.data.length;i+=4){
   let v=Math.random()*255
   d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255
  }
  c.putImageData(d,0,0)
 },true)
 grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(.035,.035)
 const plastic=(hex,roughness=.54,texture=false)=>new T.MeshStandardMaterial({color:hex,roughness,metalness:.025,...(texture?{bumpMap:grain,bumpScale:.085}:{})})
 const ink=new T.MeshBasicMaterial({color:0x100f19})
 const shell=plastic(advance?0x5246a0:color?0x079297:0xcdccc4,.54,true)
 const rear=plastic(advance?0x3c3580:color?0x007679:0xb8b7b0,.58,true)
 const edge=plastic(advance?0x201c43:color?0x004848:0x777777,.65)
 const dark=plastic(0x1d1c24,.44),black=plastic(0x0b0c12,.7)
 const rubber=plastic(advance?0xb7b8bf:color?0x252631:0x76767a,.69)
 const action=plastic(advance?0xd4d3dd:color?0x2d2b37:0x9b1749,.32)
 const rim=plastic(advance?0x302a67:color?0x07636a:0xadaaab,.64)
 const bodyPrint=advance?"#e1ddfa":color?"#092e3d":"#232c60"
 function mesh(geo,mat,x,y,z,parent=root){
  geos.add(geo);mats.add(mat)
  const obj=new T.Mesh(geo,mat)
  obj.position.set(x,-y,z);parent.add(obj);return obj
 }
 function plane(w,h,x,y,z,tex,opacity=1,parent=root){
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,opacity,depthWrite:false})
  const p=mesh(new T.PlaneGeometry(w,h),mat,x,y,z,parent)
  p.renderOrder=Math.round(z*100)
  return p
 }
 // Bevels are built into the contour. Weld face vertices so curved chamfers
 // receive continuous highlights, including the asymmetric DMG bottom corner.
 function solid(path,depth,z,bevel,mat,x=0,y=0,parent=root){
  const geo=new T.ExtrudeGeometry(path,{depth:Math.max(.01,depth-2*bevel),bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:6,curveSegments:12})
  geo.deleteAttribute("normal")
  const smooth=T.mergeVertices(geo,.0001);geo.dispose();smooth.computeVertexNormals()
  return mesh(smooth,mat,x,y,z-depth+bevel,parent)
 }
 function rounded(w,h,r,b=0){
  const s=new T.Shape(),u=w/2-b,v=h/2-b
  let [tl,tr,br,bl]=(Array.isArray(r)?r:[r,r,r,r]).map(k=>Math.max(.015,Math.min(u,v,k-b)))
  s.moveTo(-u+tl,v);s.lineTo(u-tr,v);s.absarc(u-tr,v-tr,tr,tau/4,0,true)
  s.lineTo(u,-v+br);s.absarc(u-br,-v+br,br,0,-tau/4,true)
  s.lineTo(-u+bl,-v);s.absarc(-u+bl,-v+bl,bl,-tau/4,-tau/2,true)
  s.lineTo(-u,v-tl);s.absarc(-u+tl,v-tl,tl,tau/2,tau/4,true);s.closePath()
  return s
 }
 function box(w,h,r,x,y,z,d,b,mat,parent){
  return solid(rounded(w,h,r,b),d,z,b,mat,x,y,parent)
 }
 function circle(size,x,y,z,d,b,mat,parent){
  const shape=new T.Shape()
  shape.absarc(0,0,size/2-b,0,tau,false)
  return solid(shape,d,z,b,mat,x,y,parent)
 }
 function group(x,y,z,angle=0,parent=root){
  const g=new T.Group();g.position.set(x,-y,z);g.rotation.z=angle;parent.add(g);return g
 }
 function decal(w,h,x,y,z,draw,parent=root,density=18){
  const tex=canvas(Math.round(w*density),Math.round(h*density),(ctx,n,m)=>{
   ctx.translate(n/2,m/2);ctx.scale(n/w,m/h)
   draw(ctx)
  })
  return plane(w,h,x,y,z,tex,1,parent)
 }
 function text(c,s,x,y,size,fill,weight=700,italic=false,align="center",max=200){
  c.textAlign=align;c.textBaseline="middle"
  c.fillStyle=fill;c.font=(italic?"italic ":"")+weight+" "+size+"px Arial"
  c.fillText(s,x,y,max)
 }
 // Painted ambient occlusion below the raised controls.
 const ao=canvas(128,128,c=>{
  const g=c.createRadialGradient(64,64,5,64,64,64)
  for(const [t,a] of [[0,.94],[.56,.74],[.71,.42],[.86,.12],[1,0]])g.addColorStop(t,"rgba(9,8,19,"+a+")")
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 const shade=(w,h,x,y,z,a=.7,parent)=>plane(w,h,x,y,z,ao,a,parent)
 function press(obj,bit,dist){
  parts.push({obj,bit,dist,z:obj.position.z})
  return obj
 }
 function outline(inset,b){
  if(!advance)return rounded(W-2*inset,H-2*inset,dmg?[5,5,21,5]:[11,11,16,16],b)
  const s=new T.Shape(),x=W*.5-inset-b,y=H*.5-inset-b
  // Curved handgrips and the shallow recesses at the shoulders.
  s.moveTo(-35,y-.4)
  s.bezierCurveTo(-14,y+.14,14,y+.14,35,y-.4)
  for(const i of [1,-1]){
   if(i<0)s.lineTo(-34,-y+2)
   if(i>0){
    s.bezierCurveTo(39,y-.5,40,y-3,43,y-4)
    s.bezierCurveTo(x-3,y-9,x,22,x,2)
    s.bezierCurveTo(x,-22,x-6,-y+3,34,-y+2)
   }else{
    s.bezierCurveTo(-x+6,-y+3,-x,-22,-x,2)
    s.bezierCurveTo(-x,22,-x+3,y-9,-43,y-4)
    s.bezierCurveTo(-40,y-3,-39,y-.5,-35,y-.4)
   }
  }
  return s
 }
 if(tv){
  const charcoal=plastic(0x30333e,.47,true),frame=plastic(0x464853,.52,true)
  const silver=plastic(0x9fa3aa,.48),well=plastic(0x10121a,.5)
  const red=new T.MeshBasicMaterial({color:0xff402f})
  // TV cabinet, tapered tube housing, separate bezel and stereo speaker grilles.
  shade(246,192,4,-10,-68,.96)
  box(122,92,17,0,-18,-17,49,7,dark)
  box(152,102,7,0,-18,-12,17,3.8,charcoal)
  box(154,103,7,0,-18,-10,3,1,black)
  box(155,104,7,0,-18,0,10.6,2.1,frame)
  box(121,93,6,0,sy,.43,1.3,.46,well)
  box(119,91,5,0,sy,.64,1,.33,charcoal)
  box(115.5,87.5,3,0,sy,.88,.84,.35,black)
  for(const side of [-1,1]){
   const x=side*68.6
   box(12,86,3,x,sy,.25,1,.32,dark)
   decal(11,84,x,sy,.38,c=>{
    for(let i=-5;i<=5;i++)for(let j=-43;j<=43;j++){
     c.fillStyle="#111319";c.beginPath();c.arc(i*.91,j*.94+(i%2)*.35,.32,0,tau);c.fill()
    }
   })
   const panel=group(77.45*side,-18,-6)
   panel.rotation.y=side*Math.PI/2
   for(let i=0;i<17;i++)box(5,.76,.35,0,i*1.6-40,.12,.25,.1,well,panel)
   box(19,3,1.2,side*52,35,-4,19,1,black)
  }
  decal(37,6,0,29.3,.18,c=>text(c,"SES",0,0,4.7,"#d4d7de",900,true))
  for(let i=0;i<5;i++)box(4,1.7,.65,36+i*5,29.5,.51,1,.32,dark)
  box(6,3,1,67,29.4,.75,1,.36,black)
  circle(1.05,61,29.4,.4,.5,.1,new T.MeshBasicMaterial({color:0x91f1c0}))
  for(let i=0;i<3;i++){
   circle(3.2,-64+i*5,29.4,.4,.6,.21,plastic([0xfbc44d,0xf1efef,0xc83535][i]))
   circle(1.82,-64+i*5,29.4,.48,.4,.13,well)
  }
  // Cartridge and the arched base with four recessed controller sockets.
  shade(156,43,0,64,-24,.96)
  box(91,13,5,0,65,21,54,2.4,well)
  box(94,13.4,5,0,60.9,22.4,54,2.6,charcoal)
  box(56,5,2,0,54.1,9,25,1.6,charcoal)
  box(42,1.5,.7,0,51.7,1,6,.45,black)
  box(38,18,[7,7,1,1],0,46.6,0,4,.63,silver)
  box(28,11,1,0,46.5,.32,.6,.16,well)
  decal(27,10,0,46.5,.48,c=>{
   const grad=c.createLinearGradient(-14,-4,14,4)
   grad.addColorStop(0,"#242b6e");grad.addColorStop(1,"#288cb5")
   c.fillStyle=grad;c.fillRect(-14,-5,28,10)
   text(c,"NINTENDO",-.9,-.6,2.95,"#fff",900,true)
   text(c,"64",9.1,-1.7,2.65,"#ffdf69",900)
  })
  for(const side of [-1,1]){
   box(10,2.4,1,side*37,54,16,8,.74,black)
   box(8,2.2,1,side*37,53.35,15,5,.83,frame)
   for(let i=0;i<7;i++)box(.71,.8,.31,side*(15+1.6*i),54,16,15,.25,well)
  }
  box(19,17,3,0,62.2,23.2,6,1.2,dark)
  box(12.5,11,2,0,60.9,23.45,1,.42,well)
  decal(12,10,0,61,23.53,c=>{
   text(c,"NINTENDO",0,-3.3,1.42,"#eee",700)
   text(c,"64",4.55,-3.47,1.12,"#ed595a")
   for(const [x,y,col] of [[.7,-.5,"#f8c64b"],[.58,.1,"#456fd9"],[0,.35,"#58ac4a"]])text(c,"N",x,y+1,7.8,col,1000)
  })
  box(3.1,1.3,.46,0,68.1,23.4,.9,.3,red)
  for(const x of [-35,-18,18,35]){
   circle(10.3,x,62.5,22.66,1,.4,black)
   circle(9.4,x,62.5,22.9,1,.35,silver)
   circle(7.7,x,62.5,23,1,.4,well)
   box(6.7,3.15,.84,x,62.5,23.1,.4,.16,rubber)
   for(let i=-1;i<=1;i++)circle(1.15,x+i*2.03,62.5,23.23,.52,.13,ink)
  }
 }else{
 solid(outline(.9,4),D-10,-11,4,rear)
 solid(outline(.35,1),3,-9.6,1,edge)
 solid(outline(0,advance?4.7:color?3.5:2.1),10.75,0,advance?4.7:color?3.5:2.1,shell)
 // Project soft contact and broad penumbra onto the studio surface.
 const shadow=canvas(768,768,(c,m,n)=>{
  const pts=outline(0,0).getPoints(28),scale=768/(Math.max(W,H)+84)
  for(const [spread,off,opacity] of [[10,8,.52],[4,4,.65],[1.6,1,.65]]){
   c.save();c.translate(m/2+off*scale*.57,n/2+off*scale)
   c.scale(scale,scale);c.filter="blur("+spread*scale+"px)"
   c.beginPath();for(const p of pts)c.lineTo(p.x,-p.y)
   c.closePath();c.fillStyle="rgba(3,6,14,"+opacity+")";c.fill();c.restore()
  }
 })
 const span=Math.max(W,H)+84
 plane(span,span,0,0,-D-1,shadow)
 if(dmg){
  // Top casing seam, power switch and molded direction markings.
  for(const [w,h,x,y] of [[87,.78,0,-65.7],[.86,7.6,-33,-70],[.86,7.6,33,-70]]){
   box(w,h,.34,x,y,.048,.14,.05,edge)
   box(w,.14,.07,x,y+h/2,.055,.1,.036,plastic(0xe4e2dc))
  }
  box(11,2,1,-24,-74,-5,4,.65,rubber)
  for(let i=-4;i<=4;i++)box(.36,2,.12,-24+i,-74,-4.8,1,.1,rubber)
  decal(24,5,-21,-69.4,.08,c=>{
   for(const [y,col] of [[.23,"#f8f6ea"],[0,"#91908c"]])text(c,"◀ OFF • ON",0,y,2.4,col)
  })
 }
 if(!advance){
  // Side moulding, ribbed controls and link socket remain visible when tilted.
  const edgePanel=(side,y,z)=>{
   const face=group(side*(W/2-.23),y,z)
   face.rotation.y=side*Math.PI/2
   return face
  }
  const wheel=edgePanel(dmg?1:-1,dmg?-16:0,-7.2)
  box(4.4,15,1.25,0,0,.54,1,.33,black,wheel)
  box(3.2,12.6,1.06,0,0,1.33,1.4,.51,dark,wheel)
  for(let i=-6;i<=6;i++)box(3.18,.43,.15,0,i*.87,1.46,.31,.11,rubber,wheel)
  const socket=edgePanel(1,dmg?-39:-25,-7.9)
  box(6.7,12,1.1,0,0,.4,.6,.22,edge,socket)
  box(5.5,10.7,.85,0,0,.52,.45,.2,dark,socket)
  box(4.2,9.3,.68,0,0,.57,.17,.07,ink,socket)
  box(1.1,7.3,.3,0,0,.62,.2,.08,rubber,socket)
  if(color){
   const switcher=edgePanel(1,2,-7)
   box(4.2,14,.9,0,0,.55,1,.32,edge,switcher)
   box(3.6,7,1,0,-2.5,1.7,1.86,.52,dark,switcher)
  }
 }
 if(advance){
  for(const side of [-1,1]){
   const g=group(52*side,-32,-5,-.35*side)
   press(g,side===1?512:256,1.35)
   box(31,11,5,0,0,0,10,2.6,plastic(0xbcbdce,.3),g)
   box(26,3,1.35,0,-4,.04,.14,.06,rubber,g)
   for(let j=0;j<5;j++)box(.62,2.2,.25,side*(3+j*1.5),-4.1,.14,.2,.08,action,g)
   box(5.2,38,2.5,side*70,0,-3,14,2.5,rubber)
  }
 }
 const bw=advance?78:color?68:78,bh=advance?62:color?57:56
 const by=advance?0:color?-31:-32
 const radius=advance?[6,6,12,12]:color?[5,5,7,7]:[3,3,13,3]
 box(bw+.75,bh+.75,radius,0,by,.15,.55,.18,edge)
 box(bw,bh,radius,0,by,.82,.96,.38,plastic(dmg?0x545365:0x1d1d27,.34))
 box(sw+2.25,sh+2.25,1.13,0,sy,.88,.36,.15,plastic(0x11131b,.32))
 box(sw+.74,sh+.74,.46,0,sy,.93,.25,.1,black)
 }
 const display=new T.CanvasTexture(source)
 textures.add(display)
 display.magFilter=display.minFilter=T.NearestFilter
 display.generateMipmaps=false;display.colorSpace=T.SRGBColorSpace
 mesh(new T.PlaneGeometry(sw,sh),new T.MeshBasicMaterial({map:display,toneMapped:false}),0,sy,1)
 // Glass reflection and inner rim. Keep the centre clear at high magnification.
 const glass=decal(sw,sh,0,sy,1.035,c=>{
  const gradient=c.createLinearGradient(-sw*.48,-sh*.5,sw*.34,sh*.5)
  for(const [t,a] of [[0,.15],[.29,.047],[.295,.014],[.69,0],[1,.035]])gradient.addColorStop(t,"rgba(218,237,255,"+a+")")
  c.fillStyle=gradient;c.fillRect(-sw/2,-sh/2,sw,sh)
  c.strokeStyle="#12172266";c.lineWidth=.34;c.strokeRect(-sw/2,-sh/2,sw,sh)
 })
 if(tv)return {root,W,H,sy,sw,sh,display,glass,update(mask,face){display.image=face;display.needsUpdate=true},dispose(){
  for(const p of [...textures,...mats,...geos])p.dispose()
 }}
 if(dmg){
  decal(72,4,0,-56.6,.89,c=>{
   for(const [x,w] of [[-33,19],[25,8]]){
    c.fillStyle="#9f3259";c.fillRect(x,-1,w,.62)
    c.fillStyle="#272754";c.fillRect(x,.35,w,.55)
   }
   text(c,"DOT MATRIX WITH STEREO SOUND",5,0,1.98,"#e1e2e8",500)
  })
  decal(54,5.6,-11.2,.95,.08,c=>{
   text(c,"Nintendo",-26.2,0,3.7,bodyPrint,800,false,"left",16.3)
   text(c,"GAME BOY",-8.3,-.33,5.55,bodyPrint,900,true,"left",31.5)
   text(c,"™",25,-1.7,1.7,bodyPrint)
  })
 }else{
  decal(53,7,0,advance?24.95:-9.05,.9,c=>{
   text(c,"GAME BOY",advance?-11.6:-9.45,0,5.35,"#e7e7ef",900,true,"center",25.5)
   if(advance)text(c,"A D V A N C E",13.9,.36,3.35,"#dbdce8",800,true,"center",20.8)
   else [..."COLOR"].forEach((l,i)=>text(c,l,6.6+i*3.86,[0,.36,-.24,.15,.33][i],5.35,["#fd4177","#9486ed","#77bb52","#ffd52c","#40b8d7"][i],900,true))
  })
  decal(20,5,0,advance?-35:2.6,.1,c=>{
   const col=advance?"#ccc8ff":"#035e64"
   c.strokeStyle=col;c.lineWidth=.36;c.beginPath();c.roundRect(-8.7,-2.05,17.4,4.1,2.04);c.stroke()
   text(c,"Nintendo",0,.1,3.18,col,800)
  })
 }
 const lx=advance?48:color?-28:-31,ly=advance?-22:color?-36:-34,lz=advance?.1:.9
 circle(2.75,lx,ly,lz+.12,.28,.09,dark)
 circle(1.95,lx,ly,lz+.25,.32,.14,new T.MeshBasicMaterial({color:advance?0x79ff60:0xff3120}))
 const glow=canvas(64,64,c=>{
  const grd=c.createRadialGradient(32,32,1,32,32,32)
  grd.addColorStop(0,"#ffffff");grd.addColorStop(.24,advance?"#6bff53ae":"#ff433bbc");grd.addColorStop(1,"transparent")
  c.fillStyle=grd;c.fillRect(0,0,64,64)
 })
 plane(6,6,lx,ly,lz+.32,glow)
 decal(11,3,lx,ly+3.1,lz+.04,c=>text(c,dmg?"BATTERY":"POWER",0,0,1.75,"#eceaf1",500))
 function cross(x,y,size){
  const f=size/24
  shade(size*1.41,size*1.41,x+.35,y+.7,.04,.54)
  circle(size*1.16,x,y,.16,.54,.24,rim)
  circle(size*1.085,x,y,.19,.3,.1,plastic(advance?0x392f75:color?0x006e74:0xbcbab6))
  const pivot=group(x,y,.23)
  function shape(k){
   const s=new T.Shape(),a=k*3.62,b=k*11.42
   s.moveTo(-a,b)
   for(const [u,v] of [[a,b],[a,a],[b,a],[b,-a],[a,-a],[a,-b],[-a,-b],[-a,-a],[-b,-a],[-b,a],[-a,a]])s.lineTo(u,v)
   s.closePath();return s
  }
  solid(shape(f*1.045),.28,.19,.1,black,0,0,pivot)
  solid(shape(f*.977),2.85,2.9,.53,advance?action:dark,0,0,pivot)
  circle(5.1*f,0,0,2.94,.18,.08,advance?rubber:black,pivot)
  for(let i=0;i<4;i++){
   const arm=group(0,0,2.93,Math.PI*.5*i,pivot)
   decal(6*f,5*f,0,-8*f,.04,c=>{
    c.scale(f,f)
    for(const [dy,col] of [[.26,"#ffffff5e"],[0,"#03051a90"]]){
     c.fillStyle=col;c.beginPath();c.moveTo(0,-1.84+dy);c.lineTo(2.18,1.3+dy);c.lineTo(-2.18,1.3+dy);c.fill()
    }
   },arm)
  }
  return pivot
 }
 const dpad=cross(advance?-53:color?-20.1:-23.5,advance?-4:color?17.4:20,advance?20:color?21.6:24)
 const bx=advance?53:color?19.9:23,abY=advance?-4:color?17.7:19
 const buttons=group(bx,abY,0,.43)
 const spacing=advance?7.3:color?7.1:8.2,diameter=advance?10.3:color?10.7:11.5
 if(dmg)box(34.4,17.4,8.65,0,0,.24,.68,.26,plastic(0xb6b4b1),buttons)
 for(let i of [-1,1]){
  const x=i*spacing,label=i<0?"B":"A"
  shade(18.6,18.3,x+.24,.94,.265,.76,buttons)
  circle(diameter+1.25,x,0,.37,.45,.2,black,buttons)
  const key=press(group(x,0,.42,0,buttons),i===1?1:2,1.3)
  circle(diameter,0,0,2.61,2.8,.85,action,key)
  if(dmg)decal(6,4,x,10.55,.14,c=>text(c,label,0,0,3.22,bodyPrint),buttons)
  else decal(7,7,0,0,2.65,c=>{
   text(c,label,0,.27,4.6,"#ffffff80",800);text(c,label,0,0,4.6,advance?"#9998a8":"#15141c",800)
  },key)
 }
 for(let side of [-1,1]){
  const x=advance?-49:side*(color?6.6:7.8),y=advance?(side>0?13:22):color?39:45
  const g=group(x,y,0,dmg?.43:0)
  const len=advance?5.4:color?9.8:12.4
  shade(len+6,10,0,.25,.07,.63,g)
  box(len+1.6,5.3,2.65,0,0,.22,.54,.2,rim,g)
  box(len+.68,4.5,2.25,0,0,.31,.38,.16,black,g)
  press(box(len,3.88,1.94,0,0,1.96,2,.84,rubber,g),side===1?8:4,.94)
  decal(15,4,advance?-10.2:0,advance?0:5.1,.1,c=>text(c,side>0?"START":"SELECT",0,0,dmg?2.45:2.14,bodyPrint,700,false,"center",12.5),g)
 }
 const sp=group(advance?49:color?22:27,advance?18:color?52:54,.12,advance?-.19:color?.37:.43)
 if(color){
  decal(21,19,0,0,.02,c=>{
   for(let y=-4;y<=4;y++)for(let x=-5;x<=5;x++)if(x*x+y*y<26){
    for(const [t,col] of [[.25,"#b9ffeb88"],[0,"#102529"]]){
     c.fillStyle=col;c.beginPath();c.arc(x*1.75,y*1.75+t,.52,0,tau);c.fill()
    }
   }
  },sp)
 }else for(let i=0;i<6;i++){
  const h=advance?11.8-Math.abs(2.5-i)*.85:14.6,x=(i-2.5)*(advance?2.4:3.55)
  box(advance?1.57:1.75,h+.4,.87,x,.27,.12,.19,.08,plastic(advance?0x7768b2:0xe5e2d9),sp)
  box(advance?1.18:1.42,h,.7,x,0,.16,.25,.1,edge,sp)
  box(advance?.9:1.05,h-1,.55,x,-.1,.19,.2,.07,ink,sp)
 }
 if(dmg)decal(30,5,0,70,.12,c=>{
  for(const [off,col] of [[.22,"#faf7f0"],[0,"#93938e"]])text(c,"◖ PHONES ◗",0,off,2.15,col)
 })
 return {root,W,H,sy,sw,sh,display,glass,update(mask,face){
  display.image=face
  display.needsUpdate=true
  for(const k of parts)k.obj.position.z=k.z-((mask&k.bit)?k.dist:0)
  dpad.rotation.x=((mask&32?1:0)-(mask&16?1:0))*.102
  dpad.rotation.y=((mask&128?1:0)-(mask&64?1:0))*.102
 },dispose(){
  for(const p of [...textures,...mats,...geos])p.dispose()
 }}
}
