import{u as P,f as q,r as a,j as e}from"./index-c7X_IAyf.js";import{q as G}from"./quizSetApi-BbDAeCa3.js";import{S as p}from"./StudyShell-Hs8Y4EYk.js";function M(){const b=P(),{quizSetId:D}=q(),[$,B]=a.useState([]),[u,y]=a.useState(!0),[h,j]=a.useState(""),[c,g]=a.useState(0),[o,m]=a.useState("front"),[l,T]=a.useState(new Set),[A,k]=a.useState([]),[v,N]=a.useState(!1),[w,S]=a.useState(!1),i=$,r=A.length>0?A:i,C=i.length,d=l.size,s=r[c%r.length];a.useEffect(()=>{let n=!0;y(!0),j("");const t=Number(D);if(!Number.isFinite(t)||t<=0){y(!1),j("Bộ đề không hợp lệ.");return}return G.getPracticeQuestions(t).then(f=>{n&&(B(f),k(f),T(new Set),g(0),m("front"),N(!1),S(!1))}).catch(()=>{n&&j("Không thể tải bộ đề.")}).finally(()=>{n&&y(!1)}),()=>{n=!1}},[D]);const z=a.useCallback(()=>{m(n=>n==="front"?"back":"front")},[]),E=a.useCallback(()=>{s&&(s.id&&T(n=>{const t=new Set(n);return t.add(s.id),t}),K())},[s]),F=a.useCallback(()=>{K()},[s]),K=a.useCallback(()=>{m("front");const n=c+1;if(n>=r.length){const t=i.filter(f=>f.id&&!l.has(f.id));t.length===0?S(!0):(k(t),g(0),N(!0))}else g(n)},[c,r.length,i,l]),Q=a.useCallback(()=>{const n=i.filter(t=>t.id&&!l.has(t.id));k(n),g(0),N(!1),S(!1),m("front")},[i,l]);return a.useEffect(()=>{const n=t=>{u||h||w||v||(t.key===" "||t.code==="Space"?(t.preventDefault(),z()):o==="back"&&(t.key==="ArrowLeft"?F():t.key==="ArrowRight"&&E()))};return window.addEventListener("keydown",n),()=>window.removeEventListener("keydown",n)},[o,u,h,w,v,z,E,F]),u?e.jsx(p,{activeKey:"cards",title:"Thẻ ghi nhớ",styles:x,children:e.jsxs("div",{className:"fc-loading",children:[e.jsx("div",{className:"fc-spinner"}),e.jsx("p",{children:"Đang tải thẻ..."})]})}):h?e.jsx(p,{activeKey:"cards",title:"Thẻ ghi nhớ",styles:x,children:e.jsxs("div",{className:"fc-loading",children:[e.jsx("p",{style:{color:"#EF4444"},children:h}),e.jsx("button",{className:"fc-btn fc-btn--secondary",onClick:()=>b(-1),children:"Quay lại"})]})}):w?e.jsx(p,{activeKey:"cards",title:"Thẻ ghi nhớ",styles:x,children:e.jsxs("div",{className:"fc-completion",children:[e.jsx("div",{className:"fc-completion-icon",children:"🎉"}),e.jsx("h2",{children:"Bạn đã hoàn thành!"}),e.jsxs("p",{children:["Bạn đã thuộc ",d," / ",C," thẻ."]}),e.jsx("div",{className:"fc-completion-bar",children:e.jsx("div",{style:{width:`${d/C*100}%`}})}),e.jsxs("div",{className:"fc-completion-actions",children:[e.jsxs("button",{className:"fc-btn fc-btn--primary",onClick:()=>b("/quiz-sets"),children:[e.jsx("span",{className:"material-symbols-outlined",children:"check"}),"Hoàn thành"]}),e.jsxs("button",{className:"fc-btn fc-btn--secondary",onClick:Q,children:[e.jsx("span",{className:"material-symbols-outlined",children:"replay"}),"Ôn lại"]})]})]})}):v?e.jsx(p,{activeKey:"cards",title:"Thẻ ghi nhớ",styles:x,children:e.jsxs("div",{className:"fc-completion",children:[e.jsx("div",{className:"fc-completion-icon",children:"📋"}),e.jsx("h2",{children:"Bạn đã hoàn thành vòng đầu tiên."}),e.jsxs("p",{children:["Còn ",i.length-d," thẻ cần ôn lại."]}),e.jsx("div",{className:"fc-completion-bar",children:e.jsx("div",{style:{width:`${d/C*100}%`}})}),e.jsxs("div",{className:"fc-completion-actions",children:[e.jsxs("button",{className:"fc-btn fc-btn--primary",onClick:Q,children:[e.jsx("span",{className:"material-symbols-outlined",children:"replay"}),"Ôn lại ",i.length-d," thẻ"]}),e.jsxs("button",{className:"fc-btn fc-btn--secondary",onClick:()=>b("/quiz-sets"),children:[e.jsx("span",{className:"material-symbols-outlined",children:"home"}),"Về trang chủ"]})]})]})}):e.jsxs(p,{activeKey:"cards",title:"Thẻ ghi nhớ",styles:x,progress:(c%r.length+1)/r.length*100,progressLabel:`${c%r.length+1} / ${r.length}`,children:[e.jsx("div",{className:"fc-card-area",children:e.jsx("div",{className:"fc-slider",children:e.jsxs("div",{className:`fc-card ${o==="back"?"flipped":""}`,onClick:z,children:[e.jsxs("div",{className:"fc-card-front",children:[e.jsx("span",{className:"fc-card-label",children:"CÂU HỎI"}),e.jsx("p",{className:"fc-card-text",children:(s==null?void 0:s.questionText)||"—"}),e.jsxs("span",{className:"fc-card-front-hint",children:[e.jsx("span",{className:"material-symbols-outlined",children:"touch_app"}),"Nhấn vào thẻ để xem đáp án"]})]}),e.jsxs("div",{className:"fc-card-back",children:[e.jsx("span",{className:"fc-card-label",children:"ĐÁP ÁN"}),(s==null?void 0:s.options)&&e.jsx("div",{className:"fc-card-answer",children:s.options.filter(n=>n.isCorrect).map((n,t)=>e.jsxs("span",{className:"fc-card-option",children:[n.key,". ",n.text]},t))}),(s==null?void 0:s.explanationText)&&e.jsxs("div",{className:"fc-card-explanation",children:[e.jsx("span",{className:"fc-card-explanation-label",children:"Giải thích"}),e.jsx("p",{children:s.explanationText})]}),e.jsxs("span",{className:"fc-card-back-hint",children:[e.jsx("span",{className:"material-symbols-outlined",children:"touch_app"}),"Chọn mức độ ghi nhớ của bạn"]})]})]},`${s==null?void 0:s.id}-${c}`)})}),e.jsxs("div",{className:"fc-controls",children:[o==="back"&&e.jsxs("div",{className:"fc-actions",children:[e.jsxs("button",{className:"fc-btn fc-btn--wrong",onClick:F,children:[e.jsx("span",{className:"material-symbols-outlined",children:"close"}),"Chưa thuộc"]}),e.jsxs("button",{className:"fc-btn fc-btn--correct",onClick:E,children:[e.jsx("span",{className:"material-symbols-outlined",children:"check"}),"Đã thuộc"]})]}),o==="front"&&e.jsx("div",{className:"fc-actions fc-actions--hint",children:e.jsx("span",{className:"fc-fab-hint",children:"Space để xem đáp án"})}),e.jsxs("div",{className:"fc-shortcuts",children:[e.jsxs("span",{children:[e.jsx("kbd",{children:"Space"})," xem đáp án"]}),e.jsxs("span",{children:[e.jsx("kbd",{children:"←"})," Chưa thuộc"]}),e.jsxs("span",{children:[e.jsx("kbd",{children:"→"})," Đã thuộc"]})]})]})]})}const x=`
.fc-page {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  background: radial-gradient(120% 90% at 50% 0%, rgba(255,77,61,0.06), transparent 55%), #0A0A0A;
  color: #e5e5e5;
  font-family: 'Plus Jakarta Sans', sans-serif;
  overflow: hidden;
}
.fc-page * { box-sizing: border-box; }
.fc-page .material-symbols-outlined { font-size: 20px; }

.fc-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  gap: 16px;
  color: #888;
}
.fc-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(255,77,61,0.2);
  border-top-color: #FF4D3D;
  border-radius: 50%;
  animation: fc-spin 0.8s linear infinite;
}
@keyframes fc-spin { to { transform: rotate(360deg); } }

.fc-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 24px;
  flex-shrink: 0;
  border-bottom: 1px solid rgba(255,255,255,0.06);
}
.fc-back-btn {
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
  transition: background 0.2s;
}
.fc-back-btn:hover { background: rgba(255,255,255,0.1); }
.fc-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 20px;
  font-weight: 700;
  flex: 1;
}
.fc-progress-text {
  font-size: 14px;
  color: #888;
  font-variant-numeric: tabular-nums;
}

.fc-progress-bar {
  height: 3px;
  background: rgba(255,255,255,0.06);
  flex-shrink: 0;
}
.fc-progress-bar > div {
  height: 100%;
  background: linear-gradient(90deg, #FF4D3D, #FF6B5E);
  border-radius: 0 2px 2px 0;
  transition: width 0.3s ease;
}

.fc-card-area {
  flex: 1;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 28px 24px 0;
  perspective: 1000px;
}

.fc-slider {
  width: 100%;
  max-width: 660px;
  perspective: 1000px;
}

.fc-card {
  width: 100%;
  height: 420px;
  position: relative;
  transform-style: preserve-3d;
  transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1);
  cursor: pointer;
  animation: fc-card-in 0.4s ease;
}
@keyframes fc-card-in {
  from { opacity: 0; transform: translateX(30px); }
  to { opacity: 1; transform: translateX(0); }
}
.fc-card.flipped { transform: rotateY(180deg); }

.fc-card-front, .fc-card-back {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 40px 40px;
  border-radius: 24px;
  border: 1px solid rgba(255,255,255,0.08);
  text-align: center;
}
.fc-card-front {
  background: linear-gradient(135deg, rgba(255,77,61,0.08), rgba(255,255,255,0.03));
  box-shadow: 0 20px 60px rgba(255,77,61,0.05);
}
.fc-card-back {
  background: linear-gradient(135deg, rgba(34,197,94,0.08), rgba(255,255,255,0.03));
  transform: rotateY(180deg);
  box-shadow: 0 20px 60px rgba(34,197,94,0.05);
}

.fc-card-label {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 2px;
  color: #888;
}
.fc-card-text {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 26px;
  font-weight: 600;
  line-height: 1.4;
  color: #fff;
}
.fc-card-front-hint, .fc-card-back-hint {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #555;
  margin-top: 8px;
}
.fc-card-front-hint .material-symbols-outlined,
.fc-card-back-hint .material-symbols-outlined {
  font-size: 16px;
}

.fc-card-answer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
}
.fc-card-option {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 20px;
  color: #22C55E;
  font-weight: 600;
}
.fc-card-explanation {
  max-width: 520px;
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.fc-card-explanation-label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1.5px;
  color: #888;
}
.fc-card-explanation p {
  font-size: 14px;
  color: #aaa;
  line-height: 1.6;
}

.fc-controls {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 24px 24px 28px;
  flex-shrink: 0;
}

.fc-actions {
  display: flex;
  gap: 14px;
  justify-content: center;
}
.fc-actions--hint {
  height: 48px;
}
.fc-fab-hint {
  font-size: 14px;
  color: #555;
}

.fc-shortcuts {
  display: flex;
  gap: 20px;
  align-items: center;
  font-size: 12px;
  color: #555;
}
.fc-shortcuts span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.fc-shortcuts kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 5px;
  border: 1px solid rgba(255,255,255,0.12);
  background: rgba(255,255,255,0.05);
  font-family: inherit;
  font-size: 11px;
  color: #aaa;
}

.fc-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 14px 32px;
  border-radius: 14px;
  border: none;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s, filter 0.2s;
  font-family: inherit;
}
.fc-btn--primary {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  color: #fff;
}
.fc-btn--primary:hover { filter: brightness(1.1); }
.fc-btn--secondary {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  color: #ccc;
}
.fc-btn--secondary:hover { background: rgba(255,255,255,0.1); }
.fc-btn--correct {
  background: rgba(34,197,94,0.15);
  border: 1px solid rgba(34,197,94,0.35);
  color: #22C55E;
}
.fc-btn--correct:hover { background: rgba(34,197,94,0.25); }
.fc-btn--wrong {
  background: rgba(239,68,68,0.15);
  border: 1px solid rgba(239,68,68,0.35);
  color: #EF4444;
}
.fc-btn--wrong:hover { background: rgba(239,68,68,0.25); }

.fc-completion {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 40px;
  text-align: center;
}
.fc-completion-icon { font-size: 64px; margin-bottom: 8px; }
.fc-completion h2 {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 28px;
  font-weight: 700;
  color: #fff;
}
.fc-completion p { color: #aaa; font-size: 16px; }
.fc-completion-bar {
  width: 240px;
  height: 6px;
  background: rgba(255,255,255,0.08);
  border-radius: 3px;
  overflow: hidden;
  margin: 8px 0;
}
.fc-completion-bar > div {
  height: 100%;
  background: linear-gradient(90deg, #22C55E, #4ADE80);
  border-radius: 3px;
  transition: width 0.4s ease;
}
.fc-completion-actions {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}
`;export{M as default};
