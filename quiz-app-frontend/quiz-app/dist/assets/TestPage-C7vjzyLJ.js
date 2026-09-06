import{u as Y,f as W,r,j as t}from"./index-c7X_IAyf.js";import{q as P}from"./quizSetApi-BbDAeCa3.js";import{S as v}from"./StudyShell-Hs8Y4EYk.js";import{S as Z,s as tt}from"./StudySidebar-LflUcOyv.js";const _=["A","B","C","D","E","F","G","H"];function rt(){const N=Y(),{quizSetId:S}=W(),[p,I]=r.useState([]),[Q,C]=r.useState(!0),[T,z]=r.useState(""),[q,R]=r.useState("Bộ đề"),[a,$]=r.useState(0),[b,O]=r.useState(new Map),[y,U]=r.useState(new Set),[d,D]=r.useState("playing"),[J,k]=r.useState(!1),[f,B]=r.useState(600),A=r.useRef(null),l=p.length,o=p[a],F=o?b.get(a):void 0,x=b.size,M=l-x,X=f<=60;r.useEffect(()=>{let e=!0;C(!0),z("");const s=Number(S);if(!Number.isFinite(s)||s<=0){C(!1),z("Bộ đề không hợp lệ.");return}return Promise.all([P.getPracticeQuestions(s),P.getQuizSetDetail(s).catch(()=>null)]).then(([n,i])=>{if(!e)return;I(n),R((i==null?void 0:i.title)||"Bộ đề");const c=Math.min(Math.max(n.length*60,300),1800);B(c)}).catch(()=>{e&&z("Không thể tải bộ đề.")}).finally(()=>{e&&C(!1)}),()=>{e=!1}},[S]),r.useEffect(()=>{if(d!=="playing")return;if(f<=0){L();return}const e=setInterval(()=>B(s=>s-1),1e3);return()=>clearInterval(e)},[d,f]);const G=e=>{const s=Math.floor(e/60),n=e%60;return`${String(s).padStart(2,"0")}:${String(n).padStart(2,"0")}`},E=r.useCallback(e=>{d==="playing"&&O(s=>{const n=new Map(s),i=n.get(a),c=i?[...i.chosenKeys]:[],m=c.indexOf(e);return m>=0?c.splice(m,1):c.push(e),n.set(a,{chosenKeys:c}),n})},[a,d]),L=r.useCallback(()=>{k(!1),D("result")},[]),j=r.useMemo(()=>{let e=0;return p.forEach((s,n)=>{const i=b.get(n);if(!i)return;const c=new Set((s.options??[]).filter(h=>h.isCorrect).map(h=>h.key)),m=new Set(i.chosenKeys);m.size===c.size&&[...m].every(h=>c.has(h))&&e++}),e},[p,b]),K=x-j,u=r.useCallback(e=>{var s;$(e),(s=A.current)==null||s.scrollTo({top:0,behavior:"smooth"})},[]);r.useEffect(()=>{if(d!=="playing")return;const e=s=>{const n=s.target;if(!((n==null?void 0:n.tagName)==="INPUT"||(n==null?void 0:n.tagName)==="TEXTAREA"||n!=null&&n.isContentEditable)){if(s.key==="ArrowLeft"&&a>0)s.preventDefault(),u(a-1);else if(s.key==="ArrowRight"&&a<l-1)s.preventDefault(),u(a+1);else if(s.key>="1"&&s.key<="8"){const i=parseInt(s.key)-1;i<p.length&&(s.preventDefault(),E(_[i]))}}};return window.addEventListener("keydown",e),()=>window.removeEventListener("keydown",e)},[d,a,l,p.length,u,E]);const H=e=>{if(e===a)return"current";const s=b.get(e);return!s||s.chosenKeys.length===0?"unanswered":y.has(e)?"bookmarked":"correct"};if(Q)return t.jsx(v,{activeKey:"test",title:"Kiểm tra",styles:w,children:t.jsxs("div",{className:"test-loading",children:[t.jsx("div",{className:"test-spinner"}),t.jsx("p",{children:"Đang tải..."})]})});if(T)return t.jsx(v,{activeKey:"test",title:"Kiểm tra",styles:w,children:t.jsxs("div",{className:"test-loading",children:[t.jsx("p",{style:{color:"#EF4444"},children:T}),t.jsx("button",{className:"test-btn test-btn--ghost",onClick:()=>N(-1),children:"Quay lại"})]})});if(d==="result"){const e=l>0?Math.round(j/l*100):0;return t.jsx(v,{activeKey:"test",title:"Kiểm tra",styles:w,children:t.jsxs("div",{className:"test-result",children:[t.jsx("h1",{className:"test-result-title",children:"Kết quả kiểm tra"}),t.jsxs("div",{className:"test-result-score",children:[t.jsxs("span",{className:"test-result-pct",children:[e,"%"]}),t.jsxs("span",{className:"test-result-sub",children:[j," / ",l," câu đúng"]})]}),t.jsxs("div",{className:"test-result-stats",children:[t.jsxs("div",{className:"test-stat test-stat--ok",children:[t.jsx("span",{className:"material-symbols-outlined",children:"check_circle"}),j," đúng"]}),t.jsxs("div",{className:"test-stat test-stat--no",children:[t.jsx("span",{className:"material-symbols-outlined",children:"cancel"}),K," sai"]}),t.jsxs("div",{className:"test-stat",children:[t.jsx("span",{className:"material-symbols-outlined",children:"schedule"}),"Thời gian: ",G(600-f)]})]}),t.jsxs("div",{className:"test-result-actions",children:[K>0&&t.jsxs("button",{className:"test-btn test-btn--primary",onClick:()=>N(`/smart-practice/${S}`,{state:{wrongQuestions:p.filter((s,n)=>{const i=b.get(n);if(!i)return!0;const c=new Set((s.options??[]).filter(g=>g.isCorrect).map(g=>g.key)),m=new Set(i.chosenKeys);return!(m.size===c.size&&[...m].every(g=>c.has(g)))}),fromTest:!0}}),children:[t.jsx("span",{className:"material-symbols-outlined",children:"local_fire_department"}),"Ôn lại ",K," câu sai"]}),t.jsxs("button",{className:"test-btn test-btn--secondary",onClick:()=>D("playing"),children:[t.jsx("span",{className:"material-symbols-outlined",children:"visibility"}),"Xem lại đáp án"]}),t.jsxs("button",{className:"test-btn test-btn--ghost",onClick:()=>N("/quiz-sets"),children:[t.jsx("span",{className:"material-symbols-outlined",children:"home"}),"Về trang chủ"]})]})]})})}o==null||o.questionType;const V=o&&(o.options??[]).filter(e=>e.isCorrect).map(e=>e.key).join(", ")||"--";return t.jsxs(v,{activeKey:"test",title:"Kiểm tra",subtitle:q,styles:w,headerExtra:t.jsxs(t.Fragment,{children:[t.jsxs("div",{className:`test-timer ${X?"test-timer--warn":""}`,children:[t.jsx("span",{className:"material-symbols-outlined",children:"schedule"}),G(f)]}),t.jsx("button",{className:"test-btn test-btn--primary test-btn--sm",onClick:()=>k(!0),disabled:x===0,children:"Nộp bài"})]}),children:[t.jsxs("div",{className:"test-body",children:[t.jsxs(Z,{kicker:"Kiểm tra",title:q,chips:[{label:`${l} câu`}],stats:[{icon:"check_circle",value:x,tone:"ok"},{icon:"help",value:l-x,tone:"no"}],navTitle:"Danh sách câu hỏi",items:p.map((e,s)=>({label:String(s+1).padStart(2,"0"),state:H(s),target:s})),onJump:u,styles:tt,children:[t.jsxs("div",{className:"stsb-legend",children:[t.jsxs("span",{children:[t.jsx("span",{className:"stsb-dot stsb-dot--current"})," Đang làm"]}),t.jsxs("span",{children:[t.jsx("span",{className:"stsb-dot stsb-dot--correct"})," Đã trả lời"]}),t.jsxs("span",{children:[t.jsx("span",{className:"stsb-dot stsb-dot--unanswered"})," Chưa trả lời"]}),t.jsxs("span",{children:[t.jsx("span",{className:"stsb-dot stsb-dot--bookmarked"})," Đánh dấu"]})]}),t.jsxs("div",{className:"stsb-counts",children:[t.jsxs("span",{children:["Đã trả lời: ",t.jsxs("b",{children:[x," / ",l]})]}),t.jsxs("span",{children:["Đánh dấu: ",t.jsx("b",{children:y.size})]})]})]}),t.jsx("main",{className:"test-main",ref:A,children:o&&t.jsxs("div",{className:"test-question",children:[t.jsxs("div",{className:"test-q-head",children:[t.jsxs("span",{className:"test-q-number",children:["Câu ",String(a+1).padStart(2,"0")," / ",l]}),t.jsx("button",{className:`test-bookmark-btn ${y.has(a)?"active":""}`,onClick:()=>{U(e=>{const s=new Set(e);return s.has(a)?s.delete(a):s.add(a),s})},children:t.jsx("span",{className:"material-symbols-outlined",children:y.has(a)?"bookmark":"bookmark_border"})})]}),t.jsx("h2",{className:"test-qtext",children:o.questionText}),o.imageUrl&&t.jsx("img",{src:o.imageUrl,alt:"",className:"test-qimg"}),t.jsx("div",{className:"test-options",children:(o.options??[]).map((e,s)=>({...e,key:e.key||_[s]})).filter(e=>e.text.trim()).map(e=>{const s=(F==null?void 0:F.chosenKeys.includes(e.key))??!1;let n="test-opt";return s&&(n+=" selected"),d==="result"&&(e.isCorrect?n+=" correct":s?n+=" wrong":n+=" dim"),t.jsxs("button",{className:n,onClick:()=>E(e.key),disabled:d!=="playing",children:[t.jsx("span",{className:"test-opt-key",children:e.key}),t.jsx("span",{className:"test-opt-text",children:e.text})]},e.key)})}),d==="result"&&t.jsxs("div",{className:"test-answer-reveal",children:["Đáp án đúng: ",t.jsx("strong",{children:V}),o.explanationText&&t.jsx("p",{children:o.explanationText})]}),t.jsxs("div",{className:"test-nav-bottom",children:[t.jsxs("button",{className:"test-btn test-btn--ghost",onClick:()=>u(a-1),disabled:a===0,children:[t.jsx("span",{className:"material-symbols-outlined",children:"arrow_back"}),"Trước"]}),t.jsxs("button",{className:"test-btn test-btn--primary",onClick:()=>u(a+1),disabled:a>=l-1,children:["Tiếp",t.jsx("span",{className:"material-symbols-outlined",children:"arrow_forward"})]})]})]})})]}),J&&t.jsx("div",{className:"test-modal-overlay",onClick:()=>k(!1),children:t.jsxs("div",{className:"test-modal",onClick:e=>e.stopPropagation(),children:[t.jsx("h3",{className:"test-modal-title",children:"Nộp bài kiểm tra?"}),t.jsxs("p",{className:"test-modal-text",children:["Bạn đã trả lời ",x," / ",l," câu."]}),M>0&&t.jsxs("p",{className:"test-modal-warn",children:["⚠ ",M," câu chưa trả lời."]}),t.jsx("p",{className:"test-modal-text",children:"Bạn có chắc muốn nộp bài không?"}),t.jsxs("div",{className:"test-modal-actions",children:[t.jsx("button",{className:"test-btn test-btn--ghost",onClick:()=>k(!1),children:"Quay lại"}),t.jsx("button",{className:"test-btn test-btn--primary",onClick:L,children:"Nộp bài"})]})]})})]})}const w=`
.test-page {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  background: radial-gradient(120% 90% at 50% 0%, rgba(255,77,61,0.06), transparent 55%), #0A0A0A;
  color: #e5e5e5;
  font-family: 'Plus Jakarta Sans', sans-serif;
  overflow: hidden;
}
.test-page * { box-sizing: border-box; }
.test-page .material-symbols-outlined { font-size: 20px; }

.test-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  gap: 16px;
  color: #888;
}
.test-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(255,77,61,0.2);
  border-top-color: #FF4D3D;
  border-radius: 50%;
  animation: tspin 0.8s linear infinite;
}
@keyframes tspin { to { transform: rotate(360deg); } }

.test-topbar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 24px;
  border-bottom: 1px solid rgba(255,255,255,0.06);
  background: rgba(10,10,10,0.8);
  backdrop-filter: blur(18px);
  flex-shrink: 0;
  z-index: 10;
}
.test-topbar-back {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 16px;
  font-weight: 700;
  color: #fff;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
}
.test-timer {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 10px;
  background: rgba(255,255,255,0.06);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 16px;
  font-weight: 600;
  color: #ccc;
  font-variant-numeric: tabular-nums;
  margin-left: auto;
}
.test-timer--warn {
  background: rgba(239,68,68,0.15);
  color: #EF4444;
  animation: tpulse 1s ease-in-out infinite;
}
@keyframes tpulse { 0%,100% { opacity: 1; } 50% { opacity: 0.6; } }

.test-body {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.test-sidebar {
  width: 260px;
  flex-shrink: 0;
  padding: 20px;
  border-right: 1px solid rgba(255,255,255,0.06);
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow-y: auto;
}
.test-sidebar-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 16px;
  font-weight: 700;
  color: #fff;
}
.test-nav-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
}
.test-nav-item {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: #888;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.test-nav-item:hover { background: rgba(255,255,255,0.06); color: #ccc; }
.test-nav-item--current {
  background: rgba(255,77,61,0.2);
  border-color: rgba(255,77,61,0.5);
  color: #FF4D3D;
}
.test-nav-item--answered {
  background: rgba(255,255,255,0.08);
  color: #fff;
}
.test-nav-item--bookmarked {
  background: rgba(251,191,36,0.15);
  border-color: rgba(251,191,36,0.4);
  color: #FBBF24;
}
.test-sidebar-legend {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: #666;
}
.test-sidebar-legend span {
  display: flex;
  align-items: center;
  gap: 6px;
}
.test-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.test-dot--current { background: #FF4D3D; }
.test-dot--answered { background: #fff; }
.test-dot--unanswered { background: #444; }
.test-sidebar-count {
  font-size: 13px;
  color: #666;
  padding-top: 8px;
  border-top: 1px solid rgba(255,255,255,0.06);
}

.test-main {
  flex: 1;
  overflow-y: auto;
  padding: 32px 40px;
}
.test-question {
  max-width: 720px;
  margin: 0 auto;
}
.test-q-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.test-q-number {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: #888;
}
.test-bookmark-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: #888;
  cursor: pointer;
  transition: all 0.15s;
}
.test-bookmark-btn:hover { background: rgba(255,255,255,0.06); }
.test-bookmark-btn.active { color: #FBBF24; border-color: rgba(251,191,36,0.4); background: rgba(251,191,36,0.1); }

.test-qtext {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.5;
  color: #fff;
  margin-bottom: 24px;
}
.test-qimg {
  max-width: 100%;
  border-radius: 12px;
  margin-bottom: 24px;
}

.test-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 32px;
}
.test-opt {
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
.test-opt:hover { background: rgba(255,255,255,0.06); border-color: rgba(255,255,255,0.12); }
.test-opt.selected {
  background: rgba(255,77,61,0.12);
  border-color: rgba(255,77,61,0.4);
  color: #fff;
}
.test-opt.correct {
  background: rgba(34,197,94,0.12);
  border-color: rgba(34,197,94,0.4);
  color: #22C55E;
}
.test-opt.wrong {
  background: rgba(239,68,68,0.12);
  border-color: rgba(239,68,68,0.4);
  color: #EF4444;
}
.test-opt.dim { opacity: 0.4; }
.test-opt-key {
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
.test-opt-text { flex: 1; }

.test-answer-reveal {
  padding: 16px 20px;
  border-radius: 12px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.08);
  margin-bottom: 24px;
  color: #aaa;
  font-size: 14px;
  line-height: 1.6;
}
.test-answer-reveal strong { color: #22C55E; }

.test-nav-bottom {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.test-btn {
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
.test-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.test-btn--primary {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  color: #fff;
}
.test-btn--primary:hover:not(:disabled) { filter: brightness(1.1); }
.test-btn--secondary {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  color: #ccc;
}
.test-btn--secondary:hover:not(:disabled) { background: rgba(255,255,255,0.1); }
.test-btn--ghost {
  background: none;
  color: #888;
}
.test-btn--ghost:hover:not(:disabled) { color: #ccc; }
.test-btn--sm { padding: 8px 16px; font-size: 13px; }

.test-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.7);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}
.test-modal {
  background: #1a1a1a;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 20px;
  padding: 32px;
  max-width: 420px;
  width: 90%;
}
.test-modal-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 22px;
  font-weight: 700;
  color: #fff;
  margin-bottom: 12px;
}
.test-modal-text {
  font-size: 15px;
  color: #aaa;
  margin-bottom: 8px;
}
.test-modal-warn {
  font-size: 14px;
  color: #FBBF24;
  margin-bottom: 8px;
}
.test-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 24px;
}

.test-result {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 40px;
  text-align: center;
}
.test-result-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 28px;
  font-weight: 700;
  color: #fff;
}
.test-result-score {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.test-result-pct {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 64px;
  font-weight: 700;
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.test-result-sub { font-size: 16px; color: #aaa; }
.test-result-stats {
  display: flex;
  gap: 24px;
  margin: 8px 0;
}
.test-stat {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #888;
}
.test-stat--ok { color: #22C55E; }
.test-stat--no { color: #EF4444; }
.test-result-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 16px;
  width: 100%;
  max-width: 320px;
}
`;export{rt as default};
