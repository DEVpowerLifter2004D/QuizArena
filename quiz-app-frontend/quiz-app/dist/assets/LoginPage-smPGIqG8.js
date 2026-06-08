import{r as n,j as e,u as z,b as A,a as L,c as j}from"./index-myu65FUC.js";/**
 * @license lucide-react v1.17.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const C=(...s)=>s.filter((t,a,o)=>!!t&&t.trim()!==""&&o.indexOf(t)===a).join(" ").trim();/**
 * @license lucide-react v1.17.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const _=s=>s.replace(/([a-z0-9])([A-Z])/g,"$1-$2").toLowerCase();/**
 * @license lucide-react v1.17.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const $=s=>s.replace(/^([A-Z])|[\s-_]+(\w)/g,(t,a,o)=>o?o.toUpperCase():a.toLowerCase());/**
 * @license lucide-react v1.17.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const v=s=>{const t=$(s);return t.charAt(0).toUpperCase()+t.slice(1)};/**
 * @license lucide-react v1.17.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */var g={xmlns:"http://www.w3.org/2000/svg",width:24,height:24,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"};/**
 * @license lucide-react v1.17.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const M=s=>{for(const t in s)if(t.startsWith("aria-")||t==="role"||t==="title")return!0;return!1},E=n.createContext({}),P=()=>n.useContext(E),q=n.forwardRef(({color:s,size:t,strokeWidth:a,absoluteStrokeWidth:o,className:i="",children:r,iconNode:p,...l},m)=>{const{size:d=24,strokeWidth:h=2,absoluteStrokeWidth:f=!1,color:b="currentColor",className:w=""}=P()??{},c=o??f?Number(a??h)*24/Number(t??d):a??h;return n.createElement("svg",{ref:m,...g,width:t??d??g.width,height:t??d??g.height,stroke:s??b,strokeWidth:c,className:C("lucide",w,i),...!r&&!M(l)&&{"aria-hidden":"true"},...l},[...p.map(([x,S])=>n.createElement(x,S)),...Array.isArray(r)?r:[r]])});/**
 * @license lucide-react v1.17.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const u=(s,t)=>{const a=n.forwardRef(({className:o,...i},r)=>n.createElement(q,{ref:r,iconNode:t,className:C(`lucide-${_(v(s))}`,`lucide-${s}`,o),...i}));return a.displayName=v(s),a};/**
 * @license lucide-react v1.17.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const R=[["path",{d:"M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49",key:"ct8e1f"}],["path",{d:"M14.084 14.158a3 3 0 0 1-4.242-4.242",key:"151rxh"}],["path",{d:"M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143",key:"13bj9a"}],["path",{d:"m2 2 20 20",key:"1ooewy"}]],W=u("eye-off",R);/**
 * @license lucide-react v1.17.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const I=[["path",{d:"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0",key:"1nclc0"}],["circle",{cx:"12",cy:"12",r:"3",key:"1v7zrd"}]],B=u("eye",I);/**
 * @license lucide-react v1.17.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const F=[["line",{x1:"6",x2:"10",y1:"11",y2:"11",key:"1gktln"}],["line",{x1:"8",x2:"8",y1:"9",y2:"13",key:"qnk9ow"}],["line",{x1:"15",x2:"15.01",y1:"12",y2:"12",key:"krot7o"}],["line",{x1:"18",x2:"18.01",y1:"10",y2:"10",key:"1lcuu1"}],["path",{d:"M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z",key:"mfqc10"}]],Q=u("gamepad-2",F);/**
 * @license lucide-react v1.17.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const T=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20",key:"13o1zl"}],["path",{d:"M2 12h20",key:"9i4pu4"}]],V=u("globe",T);/**
 * @license lucide-react v1.17.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const D=[["rect",{width:"18",height:"11",x:"3",y:"11",rx:"2",ry:"2",key:"1w4ew1"}],["path",{d:"M7 11V7a5 5 0 0 1 10 0v4",key:"fwvmzm"}]],G=u("lock",D);/**
 * @license lucide-react v1.17.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const K=[["path",{d:"m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7",key:"132q7q"}],["rect",{x:"2",y:"4",width:"20",height:"16",rx:"2",key:"izxlao"}]],U=u("mail",K);/**
 * @license lucide-react v1.17.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const H=[["path",{d:"M18 6 6 18",key:"1bl5f8"}],["path",{d:"m6 6 12 12",key:"d8bk6v"}]],O=u("x",H),N=({icon:s,type:t,placeholder:a,value:o,onChange:i,required:r})=>e.jsxs("div",{className:"relative",children:[e.jsx("div",{className:"absolute left-3 top-1/2 -translate-y-1/2",children:s}),e.jsx("input",{type:t,placeholder:a,value:o,onChange:i,required:r,className:"w-full pl-10 pr-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-white/60 focus:outline-none focus:border-purple-500/50 transition-colors"})]}),y=({icon:s})=>e.jsx("button",{className:"flex items-center justify-center p-2 bg-white/5 border border-white/10 rounded-lg text-white/80 hover:bg-white/10 hover:text-white transition-colors",children:s}),X=({checked:s,onChange:t,id:a})=>e.jsxs("div",{className:"relative inline-block w-10 h-5 cursor-pointer",children:[e.jsx("input",{type:"checkbox",id:a,className:"sr-only",checked:s,onChange:t}),e.jsx("div",{className:`absolute inset-0 rounded-full transition-colors duration-200 ease-in-out ${s?"bg-purple-600":"bg-white/20"}`,children:e.jsx("div",{className:`absolute left-0.5 top-0.5 w-4 h-4 rounded-full bg-white transition-transform duration-200 ease-in-out ${s?"transform translate-x-5":""}`})})]}),Z=({videoUrl:s})=>{const t=n.useRef(null);return n.useEffect(()=>{t.current&&t.current.play().catch(a=>{console.error("Video autoplay failed:",a)})},[]),e.jsxs("div",{className:"absolute inset-0 w-full h-full overflow-hidden",children:[e.jsx("div",{className:"absolute inset-0 bg-black/30 z-10"}),e.jsxs("video",{ref:t,className:"absolute inset-0 min-w-full min-h-full object-cover w-auto h-auto",autoPlay:!0,loop:!0,muted:!0,playsInline:!0,children:[e.jsx("source",{src:s,type:"video/mp4"}),"Your browser does not support the video tag."]})]})},Y=({onSubmit:s})=>{const[t,a]=n.useState(""),[o,i]=n.useState(""),[r,p]=n.useState(!1),[l,m]=n.useState(!1),[d,h]=n.useState(!1),[f,b]=n.useState(!1),w=async c=>{c.preventDefault(),h(!0),await new Promise(x=>setTimeout(x,1e3)),b(!0),await new Promise(x=>setTimeout(x,500)),s(t,o,l),h(!1),b(!1)};return e.jsxs("div",{className:"p-8 rounded-2xl backdrop-blur-sm bg-black/50 border border-white/10",children:[e.jsxs("div",{className:"mb-8 text-center",children:[e.jsxs("h2",{className:"text-3xl font-bold mb-2 relative group",children:[e.jsx("span",{className:"absolute -inset-1 bg-gradient-to-r from-purple-600/30 via-pink-500/30 to-blue-500/30 blur-xl opacity-75 group-hover:opacity-100 transition-all duration-500 animate-pulse"}),e.jsx("span",{className:"relative inline-block text-3xl font-bold mb-2 text-white",children:"QuizArena"}),e.jsx("span",{className:"absolute -inset-0.5 bg-gradient-to-r from-purple-500/20 to-pink-500/20 blur-sm opacity-0 group-hover:opacity-100 transition-all duration-300"})]}),e.jsxs("p",{className:"text-white/80 flex flex-col items-center space-y-1",children:[e.jsxs("span",{className:"relative group cursor-default",children:[e.jsx("span",{className:"absolute -inset-1 bg-gradient-to-r from-purple-600/20 to-pink-600/20 blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-500"}),e.jsx("span",{className:"relative inline-block animate-pulse",children:"Master the Arena of Knowledge"})]}),e.jsx("span",{className:"text-xs text-white/50 animate-pulse",children:"[Challenge. Compete. Conquer.]"}),e.jsxs("div",{className:"flex space-x-2 text-xs text-white/40",children:[e.jsx("span",{className:"animate-pulse",children:"🧠"}),e.jsx("span",{className:"animate-bounce",children:"🏆"}),e.jsx("span",{className:"animate-pulse",children:"⚡"})]})]})]}),e.jsxs("form",{onSubmit:w,className:"space-y-6",children:[e.jsx(N,{icon:e.jsx(U,{className:"text-white/60",size:18}),type:"email",placeholder:"Email address",value:t,onChange:c=>a(c.target.value),required:!0}),e.jsxs("div",{className:"relative",children:[e.jsx(N,{icon:e.jsx(G,{className:"text-white/60",size:18}),type:r?"text":"password",placeholder:"Password",value:o,onChange:c=>i(c.target.value),required:!0}),e.jsx("button",{type:"button",className:"absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white focus:outline-none transition-colors",onClick:()=>p(!r),"aria-label":r?"Hide password":"Show password",children:r?e.jsx(W,{size:18}):e.jsx(B,{size:18})})]}),e.jsxs("div",{className:"flex items-center justify-between",children:[e.jsxs("div",{className:"flex items-center space-x-2",children:[e.jsx("div",{onClick:()=>m(!l),className:"cursor-pointer",children:e.jsx(X,{checked:l,onChange:()=>m(!l),id:"remember-me"})}),e.jsx("label",{htmlFor:"remember-me",className:"text-sm text-white/80 cursor-pointer hover:text-white transition-colors",onClick:()=>m(!l),children:"Remember me"})]}),e.jsx("a",{href:"#",className:"text-sm text-white/80 hover:text-white transition-colors",children:"Forgot password?"})]}),e.jsx("button",{type:"submit",disabled:d,className:`w-full py-3 rounded-lg ${f?"animate-success":"bg-purple-600 hover:bg-purple-700"} text-white font-medium transition-all duration-200 ease-in-out transform hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-opacity-50 disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none shadow-lg shadow-purple-500/20 hover:shadow-purple-500/40`,children:d?"Logging in...":"Enter QuizArena"})]}),e.jsxs("div",{className:"mt-8",children:[e.jsxs("div",{className:"relative flex items-center justify-center",children:[e.jsx("div",{className:"border-t border-white/10 absolute w-full"}),e.jsx("div",{className:"bg-transparent px-4 relative text-white/60 text-sm",children:"quick access via"})]}),e.jsxs("div",{className:"mt-6 grid grid-cols-3 gap-3",children:[e.jsx(y,{icon:e.jsx(V,{size:18}),name:"Google"}),e.jsx(y,{icon:e.jsx(O,{size:18}),name:"X"}),e.jsx(y,{icon:e.jsx(Q,{size:18}),name:"Steam"})]})]}),e.jsxs("p",{className:"mt-8 text-center text-sm text-white/60",children:["Don't have an account?"," ",e.jsx("a",{href:"#",className:"font-medium text-white hover:text-purple-300 transition-colors",children:"Create Account"})]})]})},k={LoginForm:Y,VideoBackground:Z};function ee(){const s=z(),t=A(),{isAuthenticated:a}=L(i=>i.auth),o=async(i,r,p)=>{const l=await t(j({username:i,password:r}));j.fulfilled.match(l)&&s("/dashboard",{replace:!0})};return a?null:e.jsxs("div",{className:"relative min-h-screen w-full flex items-center justify-center px-4 py-12",children:[e.jsx(k.VideoBackground,{videoUrl:"/videos/arena-bg.mp4"}),e.jsx("div",{className:"relative z-20 w-full max-w-md",children:e.jsx(k.LoginForm,{onSubmit:o})}),e.jsx("footer",{className:"absolute bottom-4 left-0 right-0 text-center text-white/60 text-sm z-20",children:"© 2024 QuizArena. Master the Arena of Knowledge."})]})}export{ee as default};
