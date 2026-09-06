import{u as W,f as Z,r as i,j as e}from"./index-c7X_IAyf.js";import{q as P}from"./quizSetApi-BbDAeCa3.js";import{S as v}from"./StudyShell-Hs8Y4EYk.js";import{S as ee,s as ae}from"./StudySidebar-LflUcOyv.js";const I=["A","B","C","D","E","F","G","H"];function le(){const T=W(),{quizSetId:q}=Z(),[c,L]=i.useState([]),[_,N]=i.useState(!0),[D,S]=i.useState(""),[p,$]=i.useState("Đề thi"),[s,Q]=i.useState(0),[u,O]=i.useState(new Map),[y,B]=i.useState(new Set),[x,R]=i.useState("playing"),[U,k]=i.useState(!1),[f,K]=i.useState(2700),[M,J]=i.useState(2700),[te,H]=i.useState(!1),l=c.length,d=c[s],z=d?u.get(s):void 0,b=u.size,A=l-b,C=y.size,V=f<=120;i.useEffect(()=>{let a=!0;N(!0),S("");const t=Number(q);if(!Number.isFinite(t)||t<=0){N(!1),S("Bộ đề không hợp lệ.");return}return Promise.all([P.getPracticeQuestions(t),P.getQuizSetDetail(t).catch(()=>null)]).then(([n,o])=>{if(!a)return;L(n),$((o==null?void 0:o.title)||"Đề thi");const r=Math.min(Math.max(n.length*90,600),5400);J(r),K(r)}).catch(()=>{a&&S("Không thể tải đề thi.")}).finally(()=>{a&&N(!1)}),()=>{a=!1}},[q]),i.useEffect(()=>{if(x!=="playing")return;if(f<=0){G(!0);return}const a=setInterval(()=>K(t=>t-1),1e3);return()=>clearInterval(a)},[x,f]);const F=a=>{const t=Math.floor(a/60),n=a%60;return`${String(t).padStart(2,"0")}:${String(n).padStart(2,"0")}`},E=i.useCallback(a=>{x==="playing"&&O(t=>{const n=new Map(t),o=n.get(s),r=o?[...o.chosenKeys]:[],g=r.indexOf(a);return g>=0?r.splice(g,1):r.push(a),n.set(s,{chosenKeys:r}),n})},[s,x]),G=i.useCallback((a=!1)=>{k(!1),H(!1),R("result")},[]),j=i.useMemo(()=>{let a=0;return c.forEach((t,n)=>{const o=u.get(n);if(!o)return;const r=new Set((t.options??[]).filter(h=>h.isCorrect).map(h=>h.key)),g=new Set(o.chosenKeys);g.size===r.size&&[...g].every(h=>r.has(h))&&a++}),a},[c,u]),X=b-j,m=i.useCallback(a=>{Q(a)},[]);i.useEffect(()=>{if(x!=="playing")return;const a=t=>{const n=t.target;if(!((n==null?void 0:n.tagName)==="INPUT"||(n==null?void 0:n.tagName)==="TEXTAREA"||n!=null&&n.isContentEditable))if(t.key==="ArrowLeft"&&s>0)t.preventDefault(),m(s-1);else if(t.key==="ArrowRight"&&s<l-1)t.preventDefault(),m(s+1);else if(t.key>="1"&&t.key<="8"){const o=parseInt(t.key)-1;o<c.length&&(t.preventDefault(),E(I[o]))}else(t.key==="b"||t.key==="B")&&(t.preventDefault(),B(o=>{const r=new Set(o);return r.has(s)?r.delete(s):r.add(s),r}))};return window.addEventListener("keydown",a),()=>window.removeEventListener("keydown",a)},[x,s,l,c.length,m,E]);const Y=a=>{if(a===s)return"current";if(y.has(a))return"bookmarked";const t=u.get(a);return!t||t.chosenKeys.length===0?"unanswered":"correct"};if(_)return e.jsx(v,{activeKey:"exam",title:"Đề thi",subtitle:p,styles:w,children:e.jsxs("div",{className:"exam-loading",children:[e.jsx("div",{className:"exam-spinner"}),e.jsx("p",{children:"Đang tải đề thi..."})]})});if(D)return e.jsx(v,{activeKey:"exam",title:"Đề thi",subtitle:p,styles:w,children:e.jsxs("div",{className:"exam-loading",children:[e.jsx("p",{style:{color:"#EF4444"},children:D}),e.jsx("button",{className:"exam-btn exam-btn--ghost",onClick:()=>T(-1),children:"Quay lại"})]})});if(x==="result"){const a=l>0?Math.round(j/l*100):0;return e.jsx(v,{activeKey:"exam",title:"Đề thi",subtitle:p,styles:w,children:e.jsxs("div",{className:"exam-result",children:[e.jsx("h1",{className:"exam-result-title",children:"Kết quả đề thi"}),e.jsxs("div",{className:"exam-result-score",children:[e.jsxs("span",{className:"exam-result-pct",children:[a,"%"]}),e.jsxs("span",{className:"exam-result-sub",children:[j," / ",l," câu đúng"]})]}),e.jsxs("div",{className:"exam-result-stats",children:[e.jsxs("div",{className:"exam-stat exam-stat--ok",children:[e.jsx("span",{className:"material-symbols-outlined",children:"check_circle"}),j," đúng"]}),e.jsxs("div",{className:"exam-stat exam-stat--no",children:[e.jsx("span",{className:"material-symbols-outlined",children:"cancel"}),X," sai"]}),e.jsxs("div",{className:"exam-stat",children:[e.jsx("span",{className:"material-symbols-outlined",children:"schedule"}),"Thời gian đã dùng: ",F(Math.max(0,M-f))]})]}),e.jsx("div",{className:"exam-result-actions",children:e.jsxs("button",{className:"exam-btn exam-btn--ghost",onClick:()=>T("/quiz-sets"),children:[e.jsx("span",{className:"material-symbols-outlined",children:"home"}),"Về trang chủ"]})})]})})}return e.jsxs(v,{activeKey:"exam",title:"Đề thi",subtitle:p,styles:w,headerExtra:e.jsxs(e.Fragment,{children:[e.jsxs("div",{className:`exam-timer ${V?"exam-timer--warn":""}`,children:[e.jsx("span",{className:"material-symbols-outlined",children:"schedule"}),F(f)]}),e.jsx("button",{className:"exam-btn exam-btn--primary exam-btn--sm",onClick:()=>k(!0),children:"Nộp bài"})]}),children:[e.jsxs("div",{className:"exam-body",children:[e.jsxs(ee,{kicker:"Đề thi",title:p,chips:[{label:`${l} câu`},{label:`Thời gian: ${F(M)}`}],stats:[{icon:"check_circle",value:b,tone:"ok"},{icon:"help",value:A,tone:"no"},{icon:"bookmark",value:C}],navTitle:"Danh sách câu hỏi",items:c.map((a,t)=>({label:String(t+1).padStart(2,"0"),state:Y(t),target:t})),onJump:m,styles:ae,children:[e.jsxs("div",{className:"stsb-legend",children:[e.jsxs("span",{children:[e.jsx("span",{className:"stsb-dot stsb-dot--current"})," Đang làm"]}),e.jsxs("span",{children:[e.jsx("span",{className:"stsb-dot stsb-dot--correct"})," Đã trả lời"]}),e.jsxs("span",{children:[e.jsx("span",{className:"stsb-dot stsb-dot--unanswered"})," Chưa trả lời"]}),e.jsxs("span",{children:[e.jsx("span",{className:"stsb-dot stsb-dot--bookmarked"})," Đánh dấu"]})]}),e.jsxs("div",{className:"stsb-counts",children:[e.jsxs("span",{children:["Đã trả lời: ",e.jsxs("b",{children:[b," / ",l]})]}),e.jsxs("span",{children:["Đánh dấu: ",e.jsx("b",{children:C})]})]})]}),e.jsx("main",{className:"exam-main",children:d&&e.jsxs("div",{className:"exam-question",children:[e.jsxs("div",{className:"exam-q-head",children:[e.jsxs("span",{className:"exam-q-number",children:["Câu ",String(s+1).padStart(2,"0")," / ",l]}),e.jsxs("button",{className:`exam-bookmark-btn ${y.has(s)?"active":""}`,onClick:()=>{B(a=>{const t=new Set(a);return t.has(s)?t.delete(s):t.add(s),t})},children:[e.jsx("span",{className:"material-symbols-outlined",children:y.has(s)?"bookmark":"bookmark_border"}),"Đánh dấu"]})]}),e.jsx("h2",{className:"exam-qtext",children:d.questionText}),d.imageUrl&&e.jsx("img",{src:d.imageUrl,alt:"",className:"exam-qimg"}),e.jsx("div",{className:"exam-options",children:(d.options??[]).map((a,t)=>({...a,key:a.key||I[t]})).filter(a=>a.text.trim()).map(a=>{const t=(z==null?void 0:z.chosenKeys.includes(a.key))??!1;let n="exam-opt";return t&&(n+=" selected"),e.jsxs("button",{className:n,onClick:()=>E(a.key),children:[e.jsx("span",{className:"exam-opt-key",children:a.key}),e.jsx("span",{className:"exam-opt-text",children:a.text})]},a.key)})}),e.jsxs("div",{className:"exam-nav-bottom",children:[e.jsxs("button",{className:"exam-btn exam-btn--ghost",onClick:()=>m(s-1),disabled:s===0,children:[e.jsx("span",{className:"material-symbols-outlined",children:"arrow_back"}),"Trước"]}),e.jsxs("button",{className:"exam-btn exam-btn--primary",onClick:()=>m(s+1),disabled:s>=l-1,children:["Tiếp",e.jsx("span",{className:"material-symbols-outlined",children:"arrow_forward"})]})]})]})})]}),U&&e.jsx("div",{className:"exam-modal-overlay",onClick:()=>k(!1),children:e.jsxs("div",{className:"exam-modal",onClick:a=>a.stopPropagation(),children:[e.jsx("h3",{className:"exam-modal-title",children:"⚠ Nộp bài thi?"}),e.jsxs("div",{className:"exam-modal-info",children:[e.jsxs("p",{children:["Đã trả lời: ",b," / ",l]}),e.jsxs("p",{children:["Chưa trả lời: ",A]}),e.jsxs("p",{children:["Đánh dấu: ",C]})]}),e.jsx("p",{className:"exam-modal-warn",children:"Sau khi nộp, bạn không thể thay đổi câu trả lời."}),e.jsxs("div",{className:"exam-modal-actions",children:[e.jsx("button",{className:"exam-btn exam-btn--ghost",onClick:()=>k(!1),children:"Quay lại làm bài"}),e.jsx("button",{className:"exam-btn exam-btn--primary",onClick:()=>G(!1),children:"Nộp bài"})]})]})})]})}const w=`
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
`;export{le as default};
