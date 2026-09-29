import{u as nt,f as rt,r,j as t}from"./index-CT9WZSvR.js";import{q as $}from"./quizSetApi-Bc1Pj9i_.js";import{n as at,t as it}from"./studySessionApi-Cm3b9K0M.js";import{S as N}from"./StudyShell-Ddt3fGFW.js";import{S as ot,s as lt}from"./StudySidebar-Bsw3uyUw.js";const U=["A","B","C","D","E","F","G","H"];function xt(){const S=nt(),{quizSetId:h}=rt(),[u,J]=r.useState([]),[X,C]=r.useState(!0),[q,z]=r.useState(""),[D,H]=r.useState("Bộ đề"),[a,V]=r.useState(0),[b,Y]=r.useState(new Map),[k,W]=r.useState(new Set),[p,B]=r.useState("playing"),[Z,j]=r.useState(!1),[y,R]=r.useState(600),A=r.useRef(null),I=r.useRef(null),F=r.useRef(null),M=r.useRef(!1),G=r.useRef({questions:[],records:new Map}),c=u.length,l=u[a],K=l?b.get(a):void 0,f=b.size,L=c-f,tt=y<=60;G.current={questions:u,records:b},r.useEffect(()=>{let e=!0;C(!0),z("");const s=Number(h);if(!Number.isFinite(s)||s<=0){C(!1),z("Bộ đề không hợp lệ.");return}return Promise.all([$.getPracticeQuestions(s),$.getQuizSetDetail(s).catch(()=>null)]).then(([n,i])=>{if(!e)return;J(n),H((i==null?void 0:i.title)||"Bộ đề"),I.current=new Date().toISOString();const o=Math.min(Math.max(n.length*60,300),1800);R(o)}).catch(()=>{e&&z("Không thể tải bộ đề.")}).finally(()=>{e&&C(!1)}),()=>{e=!1}},[h]),r.useEffect(()=>{if(p!=="playing")return;if(y<=0){O();return}const e=setInterval(()=>R(s=>s-1),1e3);return()=>clearInterval(e)},[p,y]);const P=e=>{const s=Math.floor(e/60),n=e%60;return`${String(s).padStart(2,"0")}:${String(n).padStart(2,"0")}`},E=r.useCallback(e=>{p==="playing"&&Y(s=>{const n=new Map(s),i=n.get(a),o=i?[...i.chosenKeys]:[],d=o.indexOf(e);return d>=0?o.splice(d,1):o.push(e),n.set(a,{chosenKeys:o}),n})},[a,p]),_=r.useCallback(()=>{if(M.current)return;const e=I.current,s=Number(h);if(!e||!Number.isFinite(s)||s<=0)return;F.current||(F.current=at());const{questions:n,records:i}=G.current,o=[];n.forEach((d,m)=>{var Q;if(!d.id)return;const x=((Q=i.get(m))==null?void 0:Q.chosenKeys)??[];o.push({questionId:d.id,attemptNo:1,chosenOptionKey:x[0]??null,chosenOptionKeys:x,timeSpentSeconds:null})}),o.length!==0&&(M.current=!0,it({clientKey:F.current,mode:"TEST",quizSetId:s,startedAt:e,answers:o}))},[h]),O=r.useCallback(()=>{j(!1),B("result"),_()},[_]),w=r.useMemo(()=>{let e=0;return u.forEach((s,n)=>{const i=b.get(n);if(!i)return;const o=new Set((s.options??[]).filter(x=>x.isCorrect).map(x=>x.key)),d=new Set(i.chosenKeys);d.size===o.size&&[...d].every(x=>o.has(x))&&e++}),e},[u,b]),T=f-w,g=r.useCallback(e=>{var s;V(e),(s=A.current)==null||s.scrollTo({top:0,behavior:"smooth"})},[]);r.useEffect(()=>{if(p!=="playing")return;const e=s=>{const n=s.target;if(!((n==null?void 0:n.tagName)==="INPUT"||(n==null?void 0:n.tagName)==="TEXTAREA"||n!=null&&n.isContentEditable)){if(s.key==="ArrowLeft"&&a>0)s.preventDefault(),g(a-1);else if(s.key==="ArrowRight"&&a<c-1)s.preventDefault(),g(a+1);else if(s.key>="1"&&s.key<="8"){const i=parseInt(s.key)-1;i<u.length&&(s.preventDefault(),E(U[i]))}}};return window.addEventListener("keydown",e),()=>window.removeEventListener("keydown",e)},[p,a,c,u.length,g,E]);const et=e=>{if(e===a)return"current";const s=b.get(e);return!s||s.chosenKeys.length===0?"unanswered":k.has(e)?"bookmarked":"correct"};if(X)return t.jsx(N,{activeKey:"test",title:"Kiểm tra",styles:v,children:t.jsxs("div",{className:"test-loading",children:[t.jsx("div",{className:"test-spinner"}),t.jsx("p",{children:"Đang tải..."})]})});if(q)return t.jsx(N,{activeKey:"test",title:"Kiểm tra",styles:v,children:t.jsxs("div",{className:"test-loading",children:[t.jsx("p",{style:{color:"#EF4444"},children:q}),t.jsx("button",{className:"test-btn test-btn--ghost",onClick:()=>S(-1),children:"Quay lại"})]})});if(p==="result"){const e=c>0?Math.round(w/c*100):0;return t.jsx(N,{activeKey:"test",title:"Kiểm tra",styles:v,children:t.jsxs("div",{className:"test-result",children:[t.jsx("h1",{className:"test-result-title",children:"Kết quả kiểm tra"}),t.jsxs("div",{className:"test-result-score",children:[t.jsxs("span",{className:"test-result-pct",children:[e,"%"]}),t.jsxs("span",{className:"test-result-sub",children:[w," / ",c," câu đúng"]})]}),t.jsxs("div",{className:"test-result-stats",children:[t.jsxs("div",{className:"test-stat test-stat--ok",children:[t.jsx("span",{className:"material-symbols-outlined",children:"check_circle"}),w," đúng"]}),t.jsxs("div",{className:"test-stat test-stat--no",children:[t.jsx("span",{className:"material-symbols-outlined",children:"cancel"}),T," sai"]}),t.jsxs("div",{className:"test-stat",children:[t.jsx("span",{className:"material-symbols-outlined",children:"schedule"}),"Thời gian: ",P(600-y)]})]}),t.jsxs("div",{className:"test-result-actions",children:[T>0&&t.jsxs("button",{className:"test-btn test-btn--primary",onClick:()=>S(`/smart-practice/${h}`,{state:{wrongQuestions:u.filter((s,n)=>{const i=b.get(n);if(!i)return!0;const o=new Set((s.options??[]).filter(m=>m.isCorrect).map(m=>m.key)),d=new Set(i.chosenKeys);return!(d.size===o.size&&[...d].every(m=>o.has(m)))}),fromTest:!0}}),children:[t.jsx("span",{className:"material-symbols-outlined",children:"local_fire_department"}),"Ôn lại ",T," câu sai"]}),t.jsxs("button",{className:"test-btn test-btn--secondary",onClick:()=>B("playing"),children:[t.jsx("span",{className:"material-symbols-outlined",children:"visibility"}),"Xem lại đáp án"]}),t.jsxs("button",{className:"test-btn test-btn--ghost",onClick:()=>S("/quiz-sets"),children:[t.jsx("span",{className:"material-symbols-outlined",children:"home"}),"Về trang chủ"]})]})]})})}l==null||l.questionType;const st=l&&(l.options??[]).filter(e=>e.isCorrect).map(e=>e.key).join(", ")||"--";return t.jsxs(N,{activeKey:"test",title:"Kiểm tra",subtitle:D,styles:v,headerExtra:t.jsxs(t.Fragment,{children:[t.jsxs("div",{className:`test-timer ${tt?"test-timer--warn":""}`,children:[t.jsx("span",{className:"material-symbols-outlined",children:"schedule"}),P(y)]}),t.jsx("button",{className:"test-btn test-btn--primary test-btn--sm",onClick:()=>j(!0),disabled:f===0,children:"Nộp bài"})]}),children:[t.jsxs("div",{className:"test-body",children:[t.jsxs(ot,{kicker:"Kiểm tra",title:D,chips:[{label:`${c} câu`}],stats:[{icon:"check_circle",value:f,tone:"ok"},{icon:"help",value:c-f,tone:"no"}],navTitle:"Danh sách câu hỏi",items:u.map((e,s)=>({label:String(s+1).padStart(2,"0"),state:et(s),target:s})),onJump:g,styles:lt,children:[t.jsxs("div",{className:"stsb-legend",children:[t.jsxs("span",{children:[t.jsx("span",{className:"stsb-dot stsb-dot--current"})," Đang làm"]}),t.jsxs("span",{children:[t.jsx("span",{className:"stsb-dot stsb-dot--correct"})," Đã trả lời"]}),t.jsxs("span",{children:[t.jsx("span",{className:"stsb-dot stsb-dot--unanswered"})," Chưa trả lời"]}),t.jsxs("span",{children:[t.jsx("span",{className:"stsb-dot stsb-dot--bookmarked"})," Đánh dấu"]})]}),t.jsxs("div",{className:"stsb-counts",children:[t.jsxs("span",{children:["Đã trả lời: ",t.jsxs("b",{children:[f," / ",c]})]}),t.jsxs("span",{children:["Đánh dấu: ",t.jsx("b",{children:k.size})]})]})]}),t.jsx("main",{className:"test-main",ref:A,children:l&&t.jsxs("div",{className:"test-question",children:[t.jsxs("div",{className:"test-q-head",children:[t.jsxs("span",{className:"test-q-number",children:["Câu ",String(a+1).padStart(2,"0")," / ",c]}),t.jsx("button",{className:`test-bookmark-btn ${k.has(a)?"active":""}`,onClick:()=>{W(e=>{const s=new Set(e);return s.has(a)?s.delete(a):s.add(a),s})},children:t.jsx("span",{className:"material-symbols-outlined",children:k.has(a)?"bookmark":"bookmark_border"})})]}),t.jsx("h2",{className:"test-qtext",children:l.questionText}),l.imageUrl&&t.jsx("img",{src:l.imageUrl,alt:"",className:"test-qimg"}),t.jsx("div",{className:"test-options",children:(l.options??[]).map((e,s)=>({...e,key:e.key||U[s]})).filter(e=>e.text.trim()).map(e=>{const s=(K==null?void 0:K.chosenKeys.includes(e.key))??!1;let n="test-opt";return s&&(n+=" selected"),p==="result"&&(e.isCorrect?n+=" correct":s?n+=" wrong":n+=" dim"),t.jsxs("button",{className:n,onClick:()=>E(e.key),disabled:p!=="playing",children:[t.jsx("span",{className:"test-opt-key",children:e.key}),t.jsx("span",{className:"test-opt-text",children:e.text})]},e.key)})}),p==="result"&&t.jsxs("div",{className:"test-answer-reveal",children:["Đáp án đúng: ",t.jsx("strong",{children:st}),l.explanationText&&t.jsx("p",{children:l.explanationText})]}),t.jsxs("div",{className:"test-nav-bottom",children:[t.jsxs("button",{className:"test-btn test-btn--ghost",onClick:()=>g(a-1),disabled:a===0,children:[t.jsx("span",{className:"material-symbols-outlined",children:"arrow_back"}),"Trước"]}),t.jsxs("button",{className:"test-btn test-btn--primary",onClick:()=>g(a+1),disabled:a>=c-1,children:["Tiếp",t.jsx("span",{className:"material-symbols-outlined",children:"arrow_forward"})]})]})]})})]}),Z&&t.jsx("div",{className:"test-modal-overlay",onClick:()=>j(!1),children:t.jsxs("div",{className:"test-modal",onClick:e=>e.stopPropagation(),children:[t.jsx("h3",{className:"test-modal-title",children:"Nộp bài kiểm tra?"}),t.jsxs("p",{className:"test-modal-text",children:["Bạn đã trả lời ",f," / ",c," câu."]}),L>0&&t.jsxs("p",{className:"test-modal-warn",children:["⚠ ",L," câu chưa trả lời."]}),t.jsx("p",{className:"test-modal-text",children:"Bạn có chắc muốn nộp bài không?"}),t.jsxs("div",{className:"test-modal-actions",children:[t.jsx("button",{className:"test-btn test-btn--ghost",onClick:()=>j(!1),children:"Quay lại"}),t.jsx("button",{className:"test-btn test-btn--primary",onClick:O,children:"Nộp bài"})]})]})})]})}const v=`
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
`;export{xt as default};
