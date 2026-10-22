import{u as re,f as ie,r,j as e}from"./index-BFdSvvNU.js";import{q as Q}from"./quizSetApi-Cy8Y5YCJ.js";import{n as oe,t as le}from"./studySessionApi-CRLY9qEG.js";import{S}from"./StudyShell-Bl3KZHFY.js";import{S as ce,s as de}from"./StudySidebar-mcbfYSdW.js";const U=["A","B","C","D","E","F","G","H"];function he(){const T=re(),{quizSetId:y}=ie(),[c,J]=r.useState([]),[X,N]=r.useState(!0),[D,z]=r.useState(""),[b,H]=r.useState("Đề thi"),[n,V]=r.useState(0),[p,Y]=r.useState(new Map),[k,B]=r.useState(new Set),[m,W]=r.useState("playing"),[Z,j]=r.useState(!1),[h,M]=r.useState(2700),[A,ee]=r.useState(2700),[xe,te]=r.useState(!1),I=r.useRef(null),C=r.useRef(null),R=r.useRef(!1),G=r.useRef({questions:[],records:new Map}),l=c.length,u=c[n],F=u?p.get(n):void 0,g=p.size,P=l-g,E=k.size,ae=h<=120;G.current={questions:c,records:p},r.useEffect(()=>{let t=!0;N(!0),z("");const a=Number(y);if(!Number.isFinite(a)||a<=0){N(!1),z("Bộ đề không hợp lệ.");return}return Promise.all([Q.getPracticeQuestions(a),Q.getQuizSetDetail(a).catch(()=>null)]).then(([s,o])=>{if(!t)return;J(s),H((o==null?void 0:o.title)||"Đề thi"),I.current=new Date().toISOString();const i=Math.min(Math.max(s.length*90,600),5400);ee(i),M(i)}).catch(()=>{t&&z("Không thể tải đề thi.")}).finally(()=>{t&&N(!1)}),()=>{t=!1}},[y]),r.useEffect(()=>{if(m!=="playing")return;if(h<=0){O(!0);return}const t=setInterval(()=>M(a=>a-1),1e3);return()=>clearInterval(t)},[m,h]);const q=t=>{const a=Math.floor(t/60),s=t%60;return`${String(a).padStart(2,"0")}:${String(s).padStart(2,"0")}`},K=r.useCallback(t=>{m==="playing"&&Y(a=>{const s=new Map(a),o=s.get(n),i=o?[...o.chosenKeys]:[],d=i.indexOf(t);return d>=0?i.splice(d,1):i.push(t),s.set(n,{chosenKeys:i}),s})},[n,m]),L=r.useCallback(()=>{if(R.current)return;const t=I.current,a=Number(y);if(!t||!Number.isFinite(a)||a<=0)return;C.current||(C.current=oe());const{questions:s,records:o}=G.current,i=[];s.forEach((d,_)=>{var $;if(!d.id)return;const x=(($=o.get(_))==null?void 0:$.chosenKeys)??[];i.push({questionId:d.id,attemptNo:1,chosenOptionKey:x[0]??null,chosenOptionKeys:x,timeSpentSeconds:null})}),i.length!==0&&(R.current=!0,le({clientKey:C.current,mode:"EXAM",quizSetId:a,startedAt:t,answers:i}))},[y]),O=r.useCallback((t=!1)=>{j(!1),te(!1),W("result"),L()},[L]),w=r.useMemo(()=>{let t=0;return c.forEach((a,s)=>{const o=p.get(s);if(!o)return;const i=new Set((a.options??[]).filter(x=>x.isCorrect).map(x=>x.key)),d=new Set(o.chosenKeys);d.size===i.size&&[...d].every(x=>i.has(x))&&t++}),t},[c,p]),se=g-w,f=r.useCallback(t=>{V(t)},[]);r.useEffect(()=>{if(m!=="playing")return;const t=a=>{const s=a.target;if(!((s==null?void 0:s.tagName)==="INPUT"||(s==null?void 0:s.tagName)==="TEXTAREA"||s!=null&&s.isContentEditable))if(a.key==="ArrowLeft"&&n>0)a.preventDefault(),f(n-1);else if(a.key==="ArrowRight"&&n<l-1)a.preventDefault(),f(n+1);else if(a.key>="1"&&a.key<="8"){const o=parseInt(a.key)-1;o<c.length&&(a.preventDefault(),K(U[o]))}else(a.key==="b"||a.key==="B")&&(a.preventDefault(),B(o=>{const i=new Set(o);return i.has(n)?i.delete(n):i.add(n),i}))};return window.addEventListener("keydown",t),()=>window.removeEventListener("keydown",t)},[m,n,l,c.length,f,K]);const ne=t=>{if(t===n)return"current";if(k.has(t))return"bookmarked";const a=p.get(t);return!a||a.chosenKeys.length===0?"unanswered":"correct"};if(X)return e.jsx(S,{activeKey:"exam",title:"Đề thi",subtitle:b,styles:v,children:e.jsxs("div",{className:"exam-loading",children:[e.jsx("div",{className:"exam-spinner"}),e.jsx("p",{children:"Đang tải đề thi..."})]})});if(D)return e.jsx(S,{activeKey:"exam",title:"Đề thi",subtitle:b,styles:v,children:e.jsxs("div",{className:"exam-loading",children:[e.jsx("p",{style:{color:"#EF4444"},children:D}),e.jsx("button",{className:"exam-btn exam-btn--ghost",onClick:()=>T(-1),children:"Quay lại"})]})});if(m==="result"){const t=l>0?Math.round(w/l*100):0;return e.jsx(S,{activeKey:"exam",title:"Đề thi",subtitle:b,styles:v,children:e.jsxs("div",{className:"exam-result",children:[e.jsx("h1",{className:"exam-result-title",children:"Kết quả đề thi"}),e.jsxs("div",{className:"exam-result-score",children:[e.jsxs("span",{className:"exam-result-pct",children:[t,"%"]}),e.jsxs("span",{className:"exam-result-sub",children:[w," / ",l," câu đúng"]})]}),e.jsxs("div",{className:"exam-result-stats",children:[e.jsxs("div",{className:"exam-stat exam-stat--ok",children:[e.jsx("span",{className:"material-symbols-outlined",children:"check_circle"}),w," đúng"]}),e.jsxs("div",{className:"exam-stat exam-stat--no",children:[e.jsx("span",{className:"material-symbols-outlined",children:"cancel"}),se," sai"]}),e.jsxs("div",{className:"exam-stat",children:[e.jsx("span",{className:"material-symbols-outlined",children:"schedule"}),"Thời gian đã dùng: ",q(Math.max(0,A-h))]})]}),e.jsx("div",{className:"exam-result-actions",children:e.jsxs("button",{className:"exam-btn exam-btn--ghost",onClick:()=>T("/quiz-sets"),children:[e.jsx("span",{className:"material-symbols-outlined",children:"home"}),"Về trang chủ"]})})]})})}return e.jsxs(S,{activeKey:"exam",title:"Đề thi",subtitle:b,styles:v,headerExtra:e.jsxs(e.Fragment,{children:[e.jsxs("div",{className:`exam-timer ${ae?"exam-timer--warn":""}`,children:[e.jsx("span",{className:"material-symbols-outlined",children:"schedule"}),q(h)]}),e.jsx("button",{className:"exam-btn exam-btn--primary exam-btn--sm",onClick:()=>j(!0),children:"Nộp bài"})]}),children:[e.jsxs("div",{className:"exam-body",children:[e.jsxs(ce,{kicker:"Đề thi",title:b,chips:[{label:`${l} câu`},{label:`Thời gian: ${q(A)}`}],stats:[{icon:"check_circle",value:g,tone:"ok"},{icon:"help",value:P,tone:"no"},{icon:"bookmark",value:E}],navTitle:"Danh sách câu hỏi",items:c.map((t,a)=>({label:String(a+1).padStart(2,"0"),state:ne(a),target:a})),onJump:f,styles:de,children:[e.jsxs("div",{className:"stsb-legend",children:[e.jsxs("span",{children:[e.jsx("span",{className:"stsb-dot stsb-dot--current"})," Đang làm"]}),e.jsxs("span",{children:[e.jsx("span",{className:"stsb-dot stsb-dot--correct"})," Đã trả lời"]}),e.jsxs("span",{children:[e.jsx("span",{className:"stsb-dot stsb-dot--unanswered"})," Chưa trả lời"]}),e.jsxs("span",{children:[e.jsx("span",{className:"stsb-dot stsb-dot--bookmarked"})," Đánh dấu"]})]}),e.jsxs("div",{className:"stsb-counts",children:[e.jsxs("span",{children:["Đã trả lời: ",e.jsxs("b",{children:[g," / ",l]})]}),e.jsxs("span",{children:["Đánh dấu: ",e.jsx("b",{children:E})]})]})]}),e.jsx("main",{className:"exam-main",children:u&&e.jsxs("div",{className:"exam-question",children:[e.jsxs("div",{className:"exam-q-head",children:[e.jsxs("span",{className:"exam-q-number",children:["Câu ",String(n+1).padStart(2,"0")," / ",l]}),e.jsxs("button",{className:`exam-bookmark-btn ${k.has(n)?"active":""}`,onClick:()=>{B(t=>{const a=new Set(t);return a.has(n)?a.delete(n):a.add(n),a})},children:[e.jsx("span",{className:"material-symbols-outlined",children:k.has(n)?"bookmark":"bookmark_border"}),"Đánh dấu"]})]}),e.jsx("h2",{className:"exam-qtext",children:u.questionText}),u.imageUrl&&e.jsx("img",{src:u.imageUrl,alt:"",className:"exam-qimg"}),e.jsx("div",{className:"exam-options",children:(u.options??[]).map((t,a)=>({...t,key:t.key||U[a]})).filter(t=>t.text.trim()).map(t=>{const a=(F==null?void 0:F.chosenKeys.includes(t.key))??!1;let s="exam-opt";return a&&(s+=" selected"),e.jsxs("button",{className:s,onClick:()=>K(t.key),children:[e.jsx("span",{className:"exam-opt-key",children:t.key}),e.jsx("span",{className:"exam-opt-text",children:t.text})]},t.key)})}),e.jsxs("div",{className:"exam-nav-bottom",children:[e.jsxs("button",{className:"exam-btn exam-btn--ghost",onClick:()=>f(n-1),disabled:n===0,children:[e.jsx("span",{className:"material-symbols-outlined",children:"arrow_back"}),"Trước"]}),e.jsxs("button",{className:"exam-btn exam-btn--primary",onClick:()=>f(n+1),disabled:n>=l-1,children:["Tiếp",e.jsx("span",{className:"material-symbols-outlined",children:"arrow_forward"})]})]})]})})]}),Z&&e.jsx("div",{className:"exam-modal-overlay",onClick:()=>j(!1),children:e.jsxs("div",{className:"exam-modal",onClick:t=>t.stopPropagation(),children:[e.jsx("h3",{className:"exam-modal-title",children:"⚠ Nộp bài thi?"}),e.jsxs("div",{className:"exam-modal-info",children:[e.jsxs("p",{children:["Đã trả lời: ",g," / ",l]}),e.jsxs("p",{children:["Chưa trả lời: ",P]}),e.jsxs("p",{children:["Đánh dấu: ",E]})]}),e.jsx("p",{className:"exam-modal-warn",children:"Sau khi nộp, bạn không thể thay đổi câu trả lời."}),e.jsxs("div",{className:"exam-modal-actions",children:[e.jsx("button",{className:"exam-btn exam-btn--ghost",onClick:()=>j(!1),children:"Quay lại làm bài"}),e.jsx("button",{className:"exam-btn exam-btn--primary",onClick:()=>O(!1),children:"Nộp bài"})]})]})})]})}const v=`
.exam-page {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  background: radial-gradient(120% 90% at 50% 0%, rgba(255,77,61,0.06), transparent 55%), #0A0A0A;
  color: #e5e5e5;
  font-family: 'Plus Jakarta Sans', sans-serif;
  overflow: hidden;
}
.exam-page * { box-sizing: border-box; }
.exam-page .material-symbols-outlined { font-size: 20px; }

.exam-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  gap: 16px;
  color: #888;
}
.exam-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(255,77,61,0.2);
  border-top-color: #FF4D3D;
  border-radius: 50%;
  animation: exspin 0.8s linear infinite;
}
@keyframes exspin { to { transform: rotate(360deg); } }

.exam-topbar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 24px;
  border-bottom: 1px solid rgba(255,255,255,0.06);
  background: rgba(10,10,10,0.85);
  backdrop-filter: blur(18px);
  flex-shrink: 0;
  z-index: 10;
}
.exam-topbar-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 16px;
  font-weight: 700;
  color: #fff;
  letter-spacing: 2px;
}
.exam-timer {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 10px;
  background: rgba(255,255,255,0.06);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 18px;
  font-weight: 600;
  color: #ccc;
  font-variant-numeric: tabular-nums;
  margin-left: auto;
}
.exam-timer--warn {
  background: rgba(239,68,68,0.15);
  color: #EF4444;
  animation: empulse 1s ease-in-out infinite;
}
@keyframes empulse { 0%,100% { opacity: 1; } 50% { opacity: 0.6; } }

.exam-body {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.exam-sidebar {
  width: 240px;
  flex-shrink: 0;
  padding: 20px;
  border-right: 1px solid rgba(255,255,255,0.06);
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow-y: auto;
}
.exam-sidebar-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  text-transform: uppercase;
  letter-spacing: 1px;
}
.exam-nav-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 5px;
}
.exam-nav-item {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 32px;
  border-radius: 6px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: #666;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.exam-nav-item:hover { background: rgba(255,255,255,0.06); color: #ccc; }
.exam-nav-item--current {
  background: rgba(255,77,61,0.2);
  border-color: rgba(255,77,61,0.5);
  color: #FF4D3D;
}
.exam-nav-item--answered {
  background: rgba(255,255,255,0.08);
  color: #fff;
}
.exam-nav-item--bookmarked {
  background: rgba(251,191,36,0.15);
  border-color: rgba(251,191,36,0.4);
  color: #FBBF24;
}
.exam-sidebar-legend {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 11px;
  color: #555;
}
.exam-sidebar-legend span {
  display: flex;
  align-items: center;
  gap: 6px;
}
.exam-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  display: inline-block;
}
.exam-dot--current { background: #FF4D3D; }
.exam-dot--answered { background: #fff; }
.exam-dot--unanswered { background: #333; }
.exam-dot--bookmarked { background: #FBBF24; }
.exam-sidebar-counts {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: #555;
  padding-top: 8px;
  border-top: 1px solid rgba(255,255,255,0.06);
}

.exam-main {
  flex: 1;
  overflow-y: auto;
  padding: 32px 40px;
}
.exam-question {
  max-width: 720px;
  margin: 0 auto;
}
.exam-q-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.exam-q-number {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: #888;
}
.exam-bookmark-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: #888;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
}
.exam-bookmark-btn:hover { background: rgba(255,255,255,0.06); }
.exam-bookmark-btn.active { color: #FBBF24; border-color: rgba(251,191,36,0.4); background: rgba(251,191,36,0.1); }

.exam-qtext {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.5;
  color: #fff;
  margin-bottom: 24px;
}
.exam-qimg {
  max-width: 100%;
  border-radius: 12px;
  margin-bottom: 24px;
}

.exam-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 32px;
}
.exam-opt {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 20px;
  border-radius: 14px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: #ccc;
  font-size: 15px;
  cursor: pointer;
  transition: all 0.15s;
  text-align: left;
}
.exam-opt:hover { background: rgba(255,255,255,0.06); border-color: rgba(255,255,255,0.12); }
.exam-opt.selected {
  background: rgba(255,77,61,0.12);
  border-color: rgba(255,77,61,0.4);
  color: #fff;
}
.exam-opt-key {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: rgba(255,255,255,0.06);
  font-weight: 700;
  font-size: 13px;
  flex-shrink: 0;
}
.exam-opt-text { flex: 1; }

.exam-nav-bottom {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.exam-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  border-radius: 12px;
  border: none;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
}
.exam-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.exam-btn--primary {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  color: #fff;
}
.exam-btn--primary:hover:not(:disabled) { filter: brightness(1.1); }
.exam-btn--ghost {
  background: none;
  color: #888;
}
.exam-btn--ghost:hover:not(:disabled) { color: #ccc; }
.exam-btn--sm { padding: 8px 16px; font-size: 13px; }

.exam-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.7);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}
.exam-modal {
  background: #1a1a1a;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 20px;
  padding: 32px;
  max-width: 440px;
  width: 90%;
}
.exam-modal-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 22px;
  font-weight: 700;
  color: #FBBF24;
  margin-bottom: 16px;
}
.exam-modal-info {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 15px;
  color: #aaa;
  margin-bottom: 12px;
}
.exam-modal-warn {
  font-size: 14px;
  color: #EF4444;
}
.exam-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 24px;
}

.exam-result {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 40px;
  text-align: center;
}
.exam-result-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 28px;
  font-weight: 700;
  color: #fff;
}
.exam-result-score {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.exam-result-pct {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 64px;
  font-weight: 700;
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.exam-result-sub { font-size: 16px; color: #aaa; }
.exam-result-stats {
  display: flex;
  gap: 24px;
  margin: 8px 0;
}
.exam-stat {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #888;
}
.exam-stat--ok { color: #22C55E; }
.exam-stat--no { color: #EF4444; }
.exam-result-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 16px;
  width: 100%;
  max-width: 320px;
}
`;export{he as default};
