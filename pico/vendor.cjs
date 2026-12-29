// Optional vendor refresh: run with the node_modules directory containing
// three@0.180.0 and esbuild-wasm@0.25.12. No dependency is loaded at runtime.
const fs=require("fs"),path=require("path"),dir=path.resolve(process.argv[2])
const esbuild=require(path.join(dir,"esbuild-wasm"))
const entry='export { WebGLRenderer,Scene,PerspectiveCamera,Group,Vector3,Mesh,PlaneGeometry,Shape,ExtrudeGeometry,MeshBasicMaterial,MeshStandardMaterial,CanvasTexture,RepeatWrapping,SRGBColorSpace,NearestFilter,DirectionalLight,HemisphereLight,Color } from "three"; export {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js"'
esbuild.buildSync({stdin:{contents:entry,resolveDir:path.dirname(dir)},platform:"browser",bundle:true,format:"iife",globalName:"PicoGL",minify:true,target:"chrome110",outfile:path.join(__dirname,"../lib/pico-three.js")})
fs.copyFileSync(path.join(dir,"three/LICENSE"),path.join(__dirname,"../lib/THREE-LICENSE.txt"))
