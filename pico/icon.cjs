// Package the same vector mark used by the app as PNG entries in a Windows icon.
const fs=require("node:fs"),path=require("node:path")
module.exports=async function buildIcon(tools,url,dest){
 const {chromium}=require(path.resolve(tools,"node_modules/playwright-core"))
 const browser=await chromium.launch({channel:"chrome",headless:true})
 try{
  const page=await browser.newPage()
  const sizes=[16,24,32,48,64,96,128,256]
  const entries=await page.evaluate(async({url,sizes})=>{
   const image=new Image()
   image.src=url
   await image.decode()
   return sizes.map(size=>{
    const canvas=document.createElement("canvas")
    canvas.width=canvas.height=size
    canvas.getContext("2d").drawImage(image,0,0,size,size)
    return canvas.toDataURL().split(",")[1]
   })
  },{url,sizes})
  const header=Buffer.alloc(6+16*sizes.length)
  header.writeUInt16LE(1,2)
  header.writeUInt16LE(sizes.length,4)
  let offset=header.length
  const images=entries.map((data,i)=>{
   const bytes=Buffer.from(data,"base64"),base=6+i*16
   header[base]=header[base+1]=sizes[i]%256
   header.writeUInt16LE(1,base+4)
   header.writeUInt16LE(32,base+6)
   header.writeUInt32LE(bytes.length,base+8)
   header.writeUInt32LE(offset,base+12)
   offset+=bytes.length
   return bytes
  })
  fs.writeFileSync(dest,Buffer.concat([header,...images]))
 }finally{await browser.close()}
}
