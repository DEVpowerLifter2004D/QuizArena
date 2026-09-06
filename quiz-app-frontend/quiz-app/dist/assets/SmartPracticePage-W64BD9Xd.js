import{u as P,f as $,o as _,r as o,j as e}from"./index-c7X_IAyf.js";import{q as G}from"./quizSetApi-BbDAeCa3.js";import{S as f}from"./StudyShell-Hs8Y4EYk.js";const m=["A","B","C","D","E","F","G","H"];function Z(){var O;const y=P(),{quizSetId:D}=$(),p=(O=_().state)==null?void 0:O.wrongQuestions,[U,X]=o.useState([]),[k,j]=o.useState(!0),[g,w]=o.useState(""),[d,v]=o.useState([]),[l,N]=o.useState(0),[i,S]=o.useState(null),[c,q]=o.useState(new Set),[T,A]=o.useState(!1),[R,Q]=o.useState(0),[C,I]=o.useState(0),[z,B]=o.useState(!1),r=d[l],E=(r==null?void 0:r.questionType)==="MultipleCorrect",L=d.length,u=o.useMemo(()=>new Set(((r==null?void 0:r.options)??[]).filter(s=>s.isCorrect).map(s=>s.key)),[r]);o.useEffect(()=>{let s=!0;j(!0),w("");const t=Number(D);if(!Number.isFinite(t)||t<=0){j(!1),w("Bộ đề không hợp lệ.");return}return(async()=>{try{if(p&&p.length>0)s&&(v([...p]),I(p.length));else{const a=await G.getPracticeQuestions(t);s&&(v([...a]),I(a.length))}}catch{s&&w("Không thể tải câu hỏi.")}finally{s&&j(!1)}})(),()=>{s=!1}},[D,p]);const F=o.useCallback(s=>{i||q(t=>{const n=new Set(t);return n.has(s)?n.delete(s):n.add(s),n})},[i]),K=o.useCallback(s=>{if(!r||i)return;const t=new Set(s);t.size===u.size&&[...t].every(a=>u.has(a))?(S("correct"),Q(a=>a+1)):S("wrong")},[r,u,i]),x=o.useCallback(()=>{if(S(null),q(new Set),A(!1),i==="correct"){const s=d.filter((t,n)=>n!==l);s.length===0?B(!0):(v(s),N(t=>t>=s.length?0:t))}else l<d.length-1?N(s=>s+1):N(0)},[i,d,l]);o.useEffect(()=>{if(i!=="wrong")return;const s=window.setTimeout(x,1200);return()=>window.clearTimeout(s)},[i,x]),o.useEffect(()=>{const s=t=>{var b;if(k||g||z)return;const n=t.target;if((n==null?void 0:n.tagName)==="INPUT"||(n==null?void 0:n.tagName)==="TEXTAREA"||n!=null&&n.isContentEditable)return;if(i){!["Shift","Control","Alt","Meta","CapsLock","NumLock"].includes(t.key)&&!t.ctrlKey&&!t.altKey&&!t.metaKey&&!/^F\d{1,2}$/.test(t.key)&&(t.preventDefault(),x());return}if(t.key==="Enter"&&E&&c.size>0){t.preventDefault(),K([...c]);return}const a=M(t.key);a>=0&&a<(((b=r==null?void 0:r.options)==null?void 0:b.length)||0)&&(t.preventDefault(),F(m[a]))};return window.addEventListener("keydown",s),()=>window.removeEventListener("keydown",s)},[k,g,z,i,x,E,c,K,F,r]);function M(s){const t=s.toLowerCase(),n=m.findIndex(b=>b.toLowerCase()===t);if(n>=0)return n;const a=parseInt(s);return!isNaN(a)&&a>=1&&a<=m.length?a-1:-1}return k?e.jsx(f,{activeKey:"smart",title:"Ôn lại câu sai",styles:h,children:e.jsxs("div",{className:"sp-loading",children:[e.jsx("div",{className:"sp-spinner"}),e.jsx("p",{children:"Đang tải..."})]})}):g?e.jsx(f,{activeKey:"smart",title:"Ôn lại câu sai",styles:h,children:e.jsxs("div",{className:"sp-loading",children:[e.jsx("p",{style:{color:"#EF4444"},children:g}),e.jsx("button",{className:"sp-btn sp-btn--ghost",onClick:()=>y(-1),children:"Quay lại"})]})}):z?e.jsx(f,{activeKey:"smart",title:"Ôn lại câu sai",styles:h,children:e.jsxs("div",{className:"sp-completion",children:[e.jsx("div",{className:"sp-completion-icon",children:"🎉"}),e.jsx("h2",{children:"Ôn tập hoàn thành!"}),e.jsxs("p",{children:["Bạn đã làm đúng tất cả ",C," câu cần ôn."]}),e.jsxs("div",{className:"sp-completion-score",children:[e.jsxs("span",{children:[C," / ",C]}),e.jsx("span",{className:"sp-completion-pct",children:"100%"})]}),e.jsxs("div",{className:"sp-completion-actions",children:[e.jsxs("button",{className:"sp-btn sp-btn--primary",onClick:()=>y("/quiz-sets"),children:[e.jsx("span",{className:"material-symbols-outlined",children:"check"}),"Hoàn thành"]}),e.jsxs("button",{className:"sp-btn sp-btn--secondary",onClick:()=>y(-1),children:[e.jsx("span",{className:"material-symbols-outlined",children:"visibility"}),"Xem lại kết quả"]})]})]})}):e.jsx(f,{activeKey:"smart",title:"Ôn lại câu sai",styles:h,progress:(l+(i==="correct"?1:0))/L*100,progressLabel:`${l+1} / ${L}`,children:e.jsx("main",{className:"sp-main",children:r&&e.jsxs("div",{className:"sp-question",children:[e.jsx("div",{className:"sp-q-head",children:e.jsxs("span",{className:`sp-verdict ${i==="correct"?"ok":i==="wrong"?"no":""}`,children:[i==="correct"&&e.jsxs(e.Fragment,{children:[e.jsx("span",{className:"material-symbols-outlined",children:"check_circle"})," Chính xác!"]}),i==="wrong"&&e.jsxs(e.Fragment,{children:[e.jsx("span",{className:"material-symbols-outlined",children:"cancel"})," Chưa đúng. Hãy thử lại."]})]})}),e.jsx("h1",{className:"sp-qtext",children:r.questionText}),r.imageUrl&&e.jsx("img",{src:r.imageUrl,alt:"",className:"sp-qimg"}),e.jsx("div",{className:"sp-options",children:(r.options??[]).map((s,t)=>({...s,key:s.key||m[t]})).filter(s=>s.text.trim()).map(s=>{const t=c.has(s.key);let n="sp-opt";return i==="correct"&&u.has(s.key)?n+=" correct":i==="wrong"&&t?n+=" wrong":i?n+=" dim":t&&(n+=" selected"),e.jsxs("button",{className:n,onClick:()=>F(s.key),disabled:i!==null,children:[e.jsx("span",{className:"sp-opt-key",children:s.key}),e.jsx("span",{className:"sp-opt-text",children:s.text})]},s.key)})}),!i&&e.jsxs("div",{className:"sp-bottom",children:[e.jsxs("button",{className:"sp-hint-btn",onClick:()=>A(s=>!s),children:[e.jsx("span",{className:"material-symbols-outlined",children:"lightbulb"}),T?"Ẩn gợi ý":"Xem gợi ý"]}),E&&e.jsxs("button",{className:"sp-btn sp-btn--primary",disabled:c.size===0,onClick:()=>K([...c]),children:["Kiểm tra",e.jsx("span",{className:"material-symbols-outlined",children:"task_alt"})]})]}),T&&e.jsx("div",{className:"sp-hintbox",children:e.jsx("p",{children:r.explanationText||"Không có giải thích cho câu này."})}),i==="correct"&&e.jsx("div",{className:"sp-actions",children:e.jsxs("button",{className:"sp-btn sp-btn--primary",onClick:x,children:["Tiếp tục",e.jsx("span",{className:"material-symbols-outlined",children:"arrow_forward"})]})})]},`sp-${r.id}-${l}`)})})}const h=`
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
`;export{Z as default};
