import{u as W,f as J,s as V,r,j as t}from"./index-CT9WZSvR.js";import{q as Y}from"./quizSetApi-Bc1Pj9i_.js";import{n as Z,p as ee}from"./studySessionApi-Cm3b9K0M.js";import{S as j}from"./StudyShell-Ddt3fGFW.js";const b=["A","B","C","D","E","F","G","H"];function ce(){var $;const N=W(),{quizSetId:h}=J(),d=($=V().state)==null?void 0:$.wrongQuestions,[se,ne]=r.useState([]),[S,C]=r.useState(!0),[y,E]=r.useState(""),[u,z]=r.useState([]),[l,F]=r.useState(0),[o,K]=r.useState(null),[c,q]=r.useState(new Set),[O,P]=r.useState(!1),[re,G]=r.useState(0),[D,L]=r.useState(0),[x,H]=r.useState(!1),T=r.useRef(new Map),k=r.useRef(null),A=r.useRef(null),M=r.useRef(!1),Q=r.useRef(null),i=u[l],f=(i==null?void 0:i.questionType)==="MultipleCorrect",B=u.length,w=r.useMemo(()=>new Set(((i==null?void 0:i.options)??[]).filter(e=>e.isCorrect).map(e=>e.key)),[i]);r.useEffect(()=>{let e=!0;C(!0),E("");const s=Number(h);if(!Number.isFinite(s)||s<=0){C(!1),E("Bộ đề không hợp lệ.");return}return(async()=>{try{if(d&&d.length>0)e&&(z([...d]),L(d.length),k.current=new Date().toISOString());else{const a=await Y.getPracticeQuestions(s);e&&(z([...a]),L(a.length),k.current=new Date().toISOString())}}catch{e&&E("Không thể tải câu hỏi.")}finally{e&&C(!1)}})(),()=>{e=!1}},[h,d]);const I=r.useCallback(e=>{o||q(s=>{const n=new Set(s);return n.has(e)?n.delete(e):n.add(e),n})},[o]),g=r.useCallback(e=>{if(!i||o)return;const s=new Set(e),n=s.size===w.size&&[...s].every(a=>w.has(a));if(i.id){const a=T.current.get(i.id)??[];a.push([...e]),T.current.set(i.id,a)}n?(K("correct"),G(a=>a+1)):K("wrong")},[i,w,o]),m=r.useCallback(()=>{if(K(null),q(new Set),P(!1),o==="correct"){const e=u.filter((s,n)=>n!==l);e.length===0?H(!0):(z(e),F(s=>s>=e.length?0:s))}else l<u.length-1?F(e=>e+1):F(0)},[o,u,l]);r.useEffect(()=>{if(o!=="wrong")return;const e=window.setTimeout(m,1200);return()=>window.clearTimeout(e)},[o,m]),r.useEffect(()=>{if(!x||M.current)return;M.current=!0,A.current||(A.current=Z());const e=Number(h);if(!Number.isFinite(e)||e<=0||!k.current)return;const s=[];if(T.current.forEach((a,p)=>{a.forEach((R,X)=>{s.push({questionId:p,attemptNo:X+1,chosenOptionKey:R[0]??null,chosenOptionKeys:R,timeSpentSeconds:null})})}),s.length===0)return;const n=ee({clientKey:A.current,mode:"SMART_PRACTICE",quizSetId:e,startedAt:k.current,answers:s});Q.current=n,n.catch(()=>{})},[x,h]);const _=e=>async()=>{try{await Promise.race([Q.current??Promise.resolve(),new Promise(s=>window.setTimeout(s,2e3))])}catch{}e()};r.useEffect(()=>{const e=s=>{var p;if(S||y||x)return;const n=s.target;if((n==null?void 0:n.tagName)==="INPUT"||(n==null?void 0:n.tagName)==="TEXTAREA"||n!=null&&n.isContentEditable)return;if(o){!["Shift","Control","Alt","Meta","CapsLock","NumLock"].includes(s.key)&&!s.ctrlKey&&!s.altKey&&!s.metaKey&&!/^F\d{1,2}$/.test(s.key)&&(s.preventDefault(),m());return}if(s.key==="Enter"&&f&&c.size>0){s.preventDefault(),g([...c]);return}const a=U(s.key);a>=0&&a<(((p=i==null?void 0:i.options)==null?void 0:p.length)||0)&&(s.preventDefault(),f?I(b[a]):g([b[a]]))};return window.addEventListener("keydown",e),()=>window.removeEventListener("keydown",e)},[S,y,x,o,m,f,c,g,I,i]);function U(e){const s=e.toLowerCase(),n=b.findIndex(p=>p.toLowerCase()===s);if(n>=0)return n;const a=parseInt(e);return!isNaN(a)&&a>=1&&a<=b.length?a-1:-1}return S?t.jsx(j,{activeKey:"smart",title:"Ôn lại câu sai",styles:v,children:t.jsxs("div",{className:"sp-loading",children:[t.jsx("div",{className:"sp-spinner"}),t.jsx("p",{children:"Đang tải..."})]})}):y?t.jsx(j,{activeKey:"smart",title:"Ôn lại câu sai",styles:v,children:t.jsxs("div",{className:"sp-loading",children:[t.jsx("p",{style:{color:"#EF4444"},children:y}),t.jsx("button",{className:"sp-btn sp-btn--ghost",onClick:()=>N(-1),children:"Quay lại"})]})}):x?t.jsx(j,{activeKey:"smart",title:"Ôn lại câu sai",styles:v,children:t.jsxs("div",{className:"sp-completion",children:[t.jsx("div",{className:"sp-completion-icon",children:"🎉"}),t.jsx("h2",{children:"Ôn tập hoàn thành!"}),t.jsxs("p",{children:["Bạn đã làm đúng tất cả ",D," câu cần ôn."]}),t.jsxs("div",{className:"sp-completion-score",children:[t.jsxs("span",{children:[D," / ",D]}),t.jsx("span",{className:"sp-completion-pct",children:"100%"})]}),t.jsxs("div",{className:"sp-completion-actions",children:[t.jsxs("button",{className:"sp-btn sp-btn--primary",onClick:()=>void _(()=>N("/quiz-sets"))(),children:[t.jsx("span",{className:"material-symbols-outlined",children:"check"}),"Hoàn thành"]}),t.jsxs("button",{className:"sp-btn sp-btn--secondary",onClick:()=>void _(()=>N(-1))(),children:[t.jsx("span",{className:"material-symbols-outlined",children:"visibility"}),"Xem lại kết quả"]})]})]})}):t.jsx(j,{activeKey:"smart",title:"Ôn lại câu sai",styles:v,progress:(l+(o==="correct"?1:0))/B*100,progressLabel:`${l+1} / ${B}`,children:t.jsx("main",{className:"sp-main",children:i&&t.jsxs("div",{className:"sp-question",children:[t.jsx("div",{className:"sp-q-head",children:t.jsxs("span",{className:`sp-verdict ${o==="correct"?"ok":o==="wrong"?"no":""}`,children:[o==="correct"&&t.jsxs(t.Fragment,{children:[t.jsx("span",{className:"material-symbols-outlined",children:"check_circle"})," Chính xác!"]}),o==="wrong"&&t.jsxs(t.Fragment,{children:[t.jsx("span",{className:"material-symbols-outlined",children:"cancel"})," Chưa đúng. Hãy thử lại."]})]})}),t.jsx("h1",{className:"sp-qtext",children:i.questionText}),i.imageUrl&&t.jsx("img",{src:i.imageUrl,alt:"",className:"sp-qimg"}),t.jsx("div",{className:"sp-options",children:(i.options??[]).map((e,s)=>({...e,key:e.key||b[s]})).filter(e=>e.text.trim()).map(e=>{const s=c.has(e.key);let n="sp-opt";return o==="correct"&&w.has(e.key)?n+=" correct":o==="wrong"&&s?n+=" wrong":o?n+=" dim":s&&(n+=" selected"),t.jsxs("button",{className:n,onClick:()=>{f?I(e.key):g([e.key])},disabled:o!==null,children:[t.jsx("span",{className:"sp-opt-key",children:e.key}),t.jsx("span",{className:"sp-opt-text",children:e.text})]},e.key)})}),!o&&t.jsxs("div",{className:"sp-bottom",children:[t.jsxs("button",{className:"sp-hint-btn",onClick:()=>P(e=>!e),children:[t.jsx("span",{className:"material-symbols-outlined",children:"lightbulb"}),O?"Ẩn gợi ý":"Xem gợi ý"]}),f&&t.jsxs("button",{className:"sp-btn sp-btn--primary",disabled:c.size===0,onClick:()=>g([...c]),children:["Kiểm tra",t.jsx("span",{className:"material-symbols-outlined",children:"task_alt"})]})]}),O&&t.jsx("div",{className:"sp-hintbox",children:t.jsx("p",{children:i.explanationText||"Không có giải thích cho câu này."})}),o==="correct"&&t.jsx("div",{className:"sp-actions",children:t.jsxs("button",{className:"sp-btn sp-btn--primary",onClick:m,children:["Tiếp tục",t.jsx("span",{className:"material-symbols-outlined",children:"arrow_forward"})]})})]},`sp-${i.id}-${l}`)})})}const v=`
.sp-page {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  background: radial-gradient(120% 90% at 50% 0%, rgba(255,77,61,0.06), transparent 55%), #0A0A0A;
  color: #e5e5e5;
  font-family: 'Plus Jakarta Sans', sans-serif;
  overflow: hidden;
}
.sp-page * { box-sizing: border-box; }
.sp-page .material-symbols-outlined { font-size: 20px; }

.sp-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  gap: 16px;
  color: #888;
}
.sp-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(255,77,61,0.2);
  border-top-color: #FF4D3D;
  border-radius: 50%;
  animation: spspin 0.8s linear infinite;
}
@keyframes spspin { to { transform: rotate(360deg); } }

.sp-topbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 24px;
  border-bottom: 1px solid rgba(255,255,255,0.06);
  background: rgba(10,10,10,0.8);
  backdrop-filter: blur(18px);
  flex-shrink: 0;
  flex-wrap: wrap;
}
.sp-topbar-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  border: 1px solid rgba(255,255,255,0.1);
  background: rgba(255,255,255,0.05);
  color: #ccc;
  cursor: pointer;
}
.sp-topbar-back:hover { background: rgba(255,255,255,0.1); }
.sp-topbar-info {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
}
.sp-topbar-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 20px;
  background: rgba(255,77,61,0.15);
  border: 1px solid rgba(255,77,61,0.3);
  color: #FF4D3D;
  font-size: 13px;
  font-weight: 600;
}
.sp-progress-text {
  font-size: 14px;
  color: #888;
  font-variant-numeric: tabular-nums;
}
.sp-progress-bar-wrap {
  width: 100%;
  height: 3px;
  background: rgba(255,255,255,0.06);
  border-radius: 2px;
  flex-basis: 100%;
}
.sp-progress-bar {
  height: 100%;
  background: linear-gradient(90deg, #FF4D3D, #FF6B5E);
  border-radius: 2px;
  transition: width 0.3s ease;
}

.sp-main {
  flex: 1;
  overflow-y: auto;
  display: flex;
  justify-content: center;
  padding: 32px 24px;
}
.sp-question {
  width: 100%;
  max-width: 680px;
}

.sp-q-head {
  margin-bottom: 16px;
}
.sp-verdict {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  color: transparent;
  transition: color 0.2s;
}
.sp-verdict.ok { color: #22C55E; }
.sp-verdict.no { color: #EF4444; }

.sp-qtext {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.5;
  color: #fff;
  margin-bottom: 24px;
}
.sp-qimg {
  max-width: 100%;
  border-radius: 12px;
  margin-bottom: 24px;
}

.sp-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sp-opt {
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
.sp-opt:hover:not(:disabled) { background: rgba(255,255,255,0.06); border-color: rgba(255,255,255,0.12); }
.sp-opt.selected {
  background: rgba(255,77,61,0.12);
  border-color: rgba(255,77,61,0.4);
  color: #fff;
}
.sp-opt.correct {
  background: rgba(34,197,94,0.12);
  border-color: rgba(34,197,94,0.4);
  color: #22C55E;
}
.sp-opt.wrong {
  background: rgba(239,68,68,0.12);
  border-color: rgba(239,68,68,0.4);
  color: #EF4444;
}
.sp-opt.dim { opacity: 0.4; }
.sp-opt-key {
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
.sp-opt-text { flex: 1; }

.sp-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 20px;
}
.sp-hint-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: #888;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
}
.sp-hint-btn:hover { background: rgba(255,255,255,0.06); color: #ccc; }
.sp-hint-btn.active { color: #FBBF24; border-color: rgba(251,191,36,0.3); }

.sp-hintbox {
  margin-top: 16px;
  padding: 16px 20px;
  border-radius: 12px;
  background: rgba(251,191,36,0.06);
  border: 1px solid rgba(251,191,36,0.15);
  color: #ccc;
  font-size: 14px;
  line-height: 1.6;
}

.sp-actions {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}

.sp-btn {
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
.sp-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.sp-btn--primary {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  color: #fff;
}
.sp-btn--primary:hover:not(:disabled) { filter: brightness(1.1); }
.sp-btn--secondary {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  color: #ccc;
}
.sp-btn--secondary:hover:not(:disabled) { background: rgba(255,255,255,0.1); }
.sp-btn--ghost {
  background: none;
  color: #888;
}
.sp-btn--ghost:hover:not(:disabled) { color: #ccc; }

.sp-completion {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 40px;
  text-align: center;
}
.sp-completion-icon { font-size: 64px; margin-bottom: 8px; }
.sp-completion h2 {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 28px;
  font-weight: 700;
  color: #fff;
}
.sp-completion p { color: #aaa; font-size: 16px; }
.sp-completion-score {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 8px 0;
}
.sp-completion-score span:first-child { font-size: 18px; color: #ccc; }
.sp-completion-pct {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 48px;
  font-weight: 700;
  background: linear-gradient(135deg, #22C55E, #4ADE80);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.sp-completion-actions {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}
`;export{ce as default};
