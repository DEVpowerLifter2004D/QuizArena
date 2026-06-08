import{r as t,g as k,j as e,f as E,u as L,A as $}from"./index-myu65FUC.js";function F(){const[s,g]=t.useState([]),[d,f]=t.useState(!1),[r,n]=t.useState(""),i=t.useCallback(async()=>{f(!0),n("");try{const m=await k.getOpenRooms();g(m)}catch{n("Failed to load rooms.")}finally{f(!1)}},[]);return t.useEffect(()=>{i()},[i]),{rooms:s,isLoading:d,error:r,refetch:i}}const q={Hard:"room-badge--hard",Medium:"room-badge--medium",Easy:"room-badge--easy",Expert:"room-badge--expert"};function M({room:s,onJoin:g}){var m,y,u,j;const d=((m=s.players)==null?void 0:m.length)??0,f=d>=s.maxPlayers,r=s.status==="Playing",n=((y=s.quizSet)==null?void 0:y.difficultyLabel)??"Medium",i=((j=(u=s.quizSet)==null?void 0:u.category)==null?void 0:j.name)??"General";return e.jsxs("div",{className:`room-card ${f||r?"room-card--disabled":""}`,children:[e.jsx("div",{className:"room-card-glow"}),e.jsxs("div",{className:"room-card-top",children:[e.jsx("span",{className:"room-category-badge",children:i}),e.jsxs("span",{className:"room-player-count",children:[e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:15},children:"group"}),d,"/",s.maxPlayers]})]}),e.jsx("h3",{className:"room-card-title",children:s.title}),e.jsxs("div",{className:"room-card-meta",children:[e.jsxs("span",{className:"room-meta-item",children:[e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:14},children:"quiz"}),s.questionCount,"Q"]}),e.jsxs("span",{className:"room-meta-item",children:[e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:14},children:"timer"}),s.timePerQuestion,"s"]}),!s.isPublic&&e.jsxs("span",{className:"room-meta-item",children:[e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:14},children:"lock"}),"Private"]})]}),e.jsxs("div",{className:"room-card-bottom",children:[e.jsxs("div",{className:"room-card-status",children:[r?e.jsxs("span",{className:"room-status room-status--playing",children:[e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:13},children:"play_arrow"}),"In Progress"]}):e.jsxs("span",{className:"room-status room-status--waiting",children:[e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:13},children:"schedule"}),"Waiting"]}),e.jsx("span",{className:`room-difficulty ${q[n]??"room-badge--medium"}`,children:n})]}),e.jsx("button",{className:"room-join-btn",disabled:f||r,onClick:()=>g(s.roomCode),children:f?"Full":r?"Started":"Join"})]})]})}function A({onClose:s,onCreated:g}){const[d,f]=t.useState([]),[r,n]=t.useState({title:"",quizSetId:0,gameMode:"Casual",questionCount:10,timePerQuestion:30,maxPlayers:10,isPublic:!0}),[i,m]=t.useState(!1),[y,u]=t.useState("");t.useEffect(()=>{E.get("/api/QuizSets/public").then(o=>f(o.data)).catch(()=>{})},[]);const j=async o=>{var l,x;if(console.log("1. Đã bấm Submit!"),o.preventDefault(),!r.title.trim()||!r.quizSetId){console.log("2. Validate thất bại:",r),u("Please fill in title and select a quiz set.");return}m(!0),u(""),console.log("3. Đang gửi dữ liệu đi:",r);try{const p=await k.createRoom(r);console.log("4. API trả về:---------------------------------------------",p),console.log("4. Tạo phòng thành công! Room Code:",p.roomCode),g(p.roomCode),console.log("4. Tạo phòng thành công! Room 32333333333333333333333333333333:",p.roomCode)}catch(p){console.error("5. Lỗi API rồi mày ơi:",p),u(((x=(l=p==null?void 0:p.response)==null?void 0:l.data)==null?void 0:x.message)||"Failed to create room.")}finally{m(!1),console.log("6. Kết thúc luồng xử lý.")}};return e.jsx("div",{className:"modal-overlay",onClick:s,children:e.jsxs("div",{className:"modal-box",onClick:o=>o.stopPropagation(),children:[e.jsxs("div",{className:"modal-header",children:[e.jsx("h2",{className:"modal-title",children:"Create Room"}),e.jsx("button",{className:"modal-close",onClick:s,children:e.jsx("span",{className:"material-symbols-outlined",children:"close"})})]}),y&&e.jsx("div",{className:"auth-error",style:{marginBottom:16},children:y}),e.jsxs("form",{onSubmit:j,className:"modal-form",children:[e.jsxs("div",{className:"modal-field",children:[e.jsx("label",{children:"Room Title"}),e.jsx("input",{type:"text",placeholder:"e.g. Science Masters",value:r.title,onChange:o=>n(l=>({...l,title:o.target.value})),disabled:i})]}),e.jsxs("div",{className:"modal-field",children:[e.jsx("label",{children:"Quiz Set"}),e.jsxs("select",{value:r.quizSetId,onChange:o=>n(l=>({...l,quizSetId:+o.target.value})),disabled:i,children:[e.jsx("option",{value:0,children:"-- Select a quiz set --"}),d.map(o=>e.jsxs("option",{value:o.id,children:[o.title," ",o.category?`(${o.category.name})`:""," ",o.difficultyLabel?`· ${o.difficultyLabel}`:""]},o.id))]})]}),e.jsxs("div",{className:"modal-row",children:[e.jsxs("div",{className:"modal-field",children:[e.jsx("label",{children:"Questions"}),e.jsx("input",{type:"number",min:5,max:50,value:r.questionCount,onChange:o=>n(l=>({...l,questionCount:+o.target.value})),disabled:i})]}),e.jsxs("div",{className:"modal-field",children:[e.jsx("label",{children:"Secs / Question"}),e.jsx("input",{type:"number",min:10,max:120,value:r.timePerQuestion,onChange:o=>n(l=>({...l,timePerQuestion:+o.target.value})),disabled:i})]}),e.jsxs("div",{className:"modal-field",children:[e.jsx("label",{children:"Max Players"}),e.jsx("input",{type:"number",min:2,max:50,value:r.maxPlayers,onChange:o=>n(l=>({...l,maxPlayers:+o.target.value})),disabled:i})]})]}),e.jsxs("div",{className:"modal-toggles",children:[e.jsxs("button",{type:"button",className:`modal-toggle-btn ${r.isPublic?"active":""}`,onClick:()=>n(o=>({...o,isPublic:!0})),children:[e.jsx("span",{className:"material-symbols-outlined",children:"public"}),"Public"]}),e.jsxs("button",{type:"button",className:`modal-toggle-btn ${r.isPublic?"":"active"}`,onClick:()=>n(o=>({...o,isPublic:!1})),children:[e.jsx("span",{className:"material-symbols-outlined",children:"lock"}),"Private"]})]}),e.jsx("button",{type:"submit",className:"modal-submit",disabled:i,children:i?e.jsx("span",{className:"auth-spinner"}):"Create Room"})]})]})})}const Q=["Easy","Medium","Hard","Expert"];function J(){const s=L(),{rooms:g,isLoading:d,error:f,refetch:r}=F(),[n,i]=t.useState(!1),[m,y]=t.useState(""),[u,j]=t.useState(""),[o,l]=t.useState(!1),[x,p]=t.useState(""),[N,z]=t.useState([]),w=t.useMemo(()=>{const a=g.map(c=>{var b,h;return(h=(b=c.quizSet)==null?void 0:b.category)==null?void 0:h.name}).filter(Boolean);return[...new Set(a)]},[g]),v=t.useMemo(()=>g.filter(a=>{var c,b,h;if(x&&((c=a.quizSet)==null?void 0:c.difficultyLabel)!==x)return!1;if(N.length>0){const R=((h=(b=a.quizSet)==null?void 0:b.category)==null?void 0:h.name)??"";if(!N.includes(R))return!1}return!0}),[g,x,N]),S=a=>{z(c=>c.includes(a)?c.filter(b=>b!==a):[...c,a])},C=async a=>{var c,b;l(!0),j("");try{await k.joinRoom(a),s(`/room/${a}`)}catch(h){j(((b=(c=h==null?void 0:h.response)==null?void 0:c.data)==null?void 0:b.message)||"Failed to join room.")}finally{l(!1)}},P=async a=>{a.preventDefault(),m.trim()&&await C(m.trim().toUpperCase())},I=a=>{i(!1),s(`/room/${a}`)};return e.jsxs("div",{className:"arena-root",children:[n&&e.jsx(A,{onClose:()=>i(!1),onCreated:I}),e.jsxs("aside",{className:"arena-sidebar",children:[e.jsxs("div",{className:"arena-sidebar-card",children:[e.jsxs("button",{className:"arena-create-btn",onClick:()=>i(!0),children:[e.jsx("span",{className:"material-symbols-outlined",children:"add_circle"}),"Create Room"]}),e.jsx("div",{className:"arena-divider"}),e.jsx("p",{className:"arena-sidebar-label",children:"Join Private Room"}),e.jsxs("form",{onSubmit:P,className:"arena-join-form",children:[e.jsx("input",{type:"text",placeholder:"Enter Code",value:m,onChange:a=>y(a.target.value.toUpperCase()),maxLength:8,disabled:o}),e.jsx("button",{type:"submit",disabled:o||!m.trim(),children:o?e.jsx("span",{className:"auth-spinner",style:{width:14,height:14}}):e.jsx("span",{className:"material-symbols-outlined",children:"arrow_forward"})})]}),u&&e.jsx("p",{className:"arena-join-error",children:u})]}),e.jsxs("div",{className:"arena-sidebar-card",children:[e.jsx("h3",{className:"arena-filter-title",children:"Filters"}),w.length>0&&e.jsxs(e.Fragment,{children:[e.jsx("p",{className:"arena-sidebar-label",children:"Category"}),e.jsx("div",{className:"arena-filter-list",children:w.map(a=>e.jsxs("label",{className:"arena-checkbox-label",children:[e.jsx("input",{type:"checkbox",checked:N.includes(a),onChange:()=>S(a)}),e.jsx("span",{children:a})]},a))})]}),e.jsx("p",{className:"arena-sidebar-label",style:{marginTop:16},children:"Difficulty"}),e.jsxs("div",{className:"arena-difficulty-tags",children:[e.jsx("button",{className:`arena-diff-tag ${x===""?"active":""}`,onClick:()=>p(""),children:"All"}),Q.map(a=>e.jsx("button",{className:`arena-diff-tag ${x===a?"active":""}`,onClick:()=>p(a===x?"":a),children:a},a))]})]})]}),e.jsxs("section",{className:"arena-main",children:[e.jsxs("div",{className:"arena-main-header",children:[e.jsxs("div",{children:[e.jsx("h1",{className:"arena-main-title",children:"Public Arena"}),e.jsx("p",{className:"arena-main-sub",children:d?"Loading...":`${v.length} room${v.length!==1?"s":""} available`})]}),e.jsx("button",{className:"arena-refresh-btn",onClick:r,disabled:d,children:e.jsx("span",{className:`material-symbols-outlined ${d?"arena-spin":""}`,children:"refresh"})})]}),f&&e.jsx("div",{className:"auth-error",style:{marginBottom:16},children:f}),d&&e.jsx("div",{className:"arena-grid",children:[...Array(6)].map((a,c)=>e.jsx("div",{className:"room-card-skeleton"},c))}),!d&&v.length===0&&e.jsxs("div",{className:"arena-empty",children:[e.jsx("span",{className:"material-symbols-outlined",children:"sports_esports"}),e.jsx("p",{children:"No rooms found"}),e.jsx("span",{children:"Try adjusting filters or create your own room"})]}),!d&&v.length>0&&e.jsx("div",{className:"arena-grid",children:v.map(a=>e.jsx(M,{room:a,onJoin:C},a.id))})]}),e.jsx("style",{children:D})]})}const D=`
.arena-root {
  display: flex;
  gap: 20px;
  padding: 24px;
  height: 100%;
  overflow: hidden;
  font-family: 'Inter', sans-serif;
}

/* ── Sidebar ── */
.arena-sidebar {
  width: 240px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
}
.arena-sidebar-card {
  background: rgba(18,18,18,0.72);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 12px;
  padding: 16px;
}
.arena-create-btn {
  width: 100%;
  background: #fff;
  color: #000;
  border: none;
  border-radius: 8px;
  padding: 10px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: background 0.2s;
}
.arena-create-btn:hover { background: #e5e5e5; }
.arena-create-btn .material-symbols-outlined { font-size: 18px; }

.arena-divider {
  height: 1px;
  background: rgba(255,255,255,0.08);
  margin: 14px 0;
}
.arena-sidebar-label {
  font-size: 11px;
  font-weight: 700;
  color: rgba(255,255,255,0.4);
  text-transform: uppercase;
  letter-spacing: 0.6px;
  margin-bottom: 8px;
}
.arena-join-form {
  display: flex;
  gap: 6px;
}
.arena-join-form input {
  flex: 1;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 6px;
  padding: 8px 10px;
  font-size: 13px;
  color: #fff;
  outline: none;
  letter-spacing: 2px;
  font-weight: 700;
  transition: border-color 0.2s;
}
.arena-join-form input:focus { border-color: rgba(255,255,255,0.35); }
.arena-join-form input::placeholder { letter-spacing: 0; font-weight: 400; color: rgba(255,255,255,0.3); }
.arena-join-form button {
  background: rgba(255,255,255,0.08);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 6px;
  padding: 0 10px;
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  transition: background 0.2s;
}
.arena-join-form button:hover:not(:disabled) { background: rgba(255,255,255,0.15); }
.arena-join-form button:disabled { opacity: 0.4; cursor: not-allowed; }
.arena-join-form .material-symbols-outlined { font-size: 18px; }
.arena-join-error {
  font-size: 12px;
  color: #fca5a5;
  margin-top: 6px;
}

.arena-filter-title {
  font-size: 15px;
  font-weight: 700;
  color: #fff;
  margin-bottom: 14px;
}
.arena-filter-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.arena-checkbox-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: rgba(255,255,255,0.6);
  cursor: pointer;
  transition: color 0.2s;
}
.arena-checkbox-label:hover { color: #fff; }
.arena-checkbox-label input {
  width: 14px; height: 14px;
  accent-color: #b4c5ff;
}
.arena-difficulty-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.arena-diff-tag {
  padding: 4px 10px;
  border-radius: 20px;
  border: 1px solid rgba(255,255,255,0.15);
  background: transparent;
  color: rgba(255,255,255,0.5);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
}
.arena-diff-tag:hover { color: #fff; border-color: rgba(255,255,255,0.35); }
.arena-diff-tag.active {
  background: rgba(180,197,255,0.15);
  border-color: rgba(180,197,255,0.5);
  color: #b4c5ff;
}

/* ── Main ── */
.arena-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.arena-main-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 18px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(255,255,255,0.08);
}
.arena-main-title {
  font-size: 28px;
  font-weight: 900;
  color: #fff;
  letter-spacing: -0.5px;
}
.arena-main-sub {
  font-size: 13px;
  color: rgba(255,255,255,0.4);
  margin-top: 2px;
}
.arena-refresh-btn {
  background: none;
  border: none;
  color: rgba(255,255,255,0.4);
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
  transition: all 0.2s;
  display: flex;
  align-items: center;
}
.arena-refresh-btn:hover { color: #fff; background: rgba(255,255,255,0.07); }
.arena-refresh-btn .material-symbols-outlined { font-size: 22px; }
.arena-spin { animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.arena-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
  overflow-y: auto;
  padding-bottom: 8px;
  scrollbar-width: thin;
  scrollbar-color: rgba(255,255,255,0.1) transparent;
}

.arena-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: rgba(255,255,255,0.25);
  padding: 60px 0;
}
.arena-empty .material-symbols-outlined { font-size: 48px; }
.arena-empty p { font-size: 16px; font-weight: 700; color: rgba(255,255,255,0.4); }
.arena-empty span { font-size: 13px; }

/* ── Room Card ── */
.room-card {
  background: rgba(18,18,18,0.72);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  position: relative;
  overflow: hidden;
  transition: border-color 0.2s, transform 0.2s;
  cursor: pointer;
}
.room-card:hover:not(.room-card--disabled) {
  border-color: rgba(255,255,255,0.25);
  transform: translateY(-2px);
}
.room-card--disabled { opacity: 0.55; cursor: default; }
.room-card-glow {
  position: absolute; top: -16px; right: -16px;
  width: 80px; height: 80px;
  background: rgba(180,197,255,0.06);
  border-radius: 50%;
  filter: blur(20px);
  transition: transform 0.5s;
  pointer-events: none;
}
.room-card:hover .room-card-glow { transform: scale(2); }

.room-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.room-category-badge {
  font-size: 11px;
  font-weight: 700;
  background: rgba(0,0,0,0.5);
  border: 1px solid rgba(255,255,255,0.15);
  color: #fff;
  padding: 3px 8px;
  border-radius: 4px;
  letter-spacing: 0.3px;
}
.room-player-count {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 600;
  color: #b4c5ff;
}
.room-card-title {
  font-size: 16px;
  font-weight: 700;
  color: #fff;
  line-height: 1.3;
}
.room-card-meta {
  display: flex;
  gap: 10px;
}
.room-meta-item {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  color: rgba(255,255,255,0.35);
  font-weight: 600;
}
.room-card-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 2px;
}
.room-card-status { display: flex; align-items: center; gap: 8px; }
.room-status {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.3px;
}
.room-status--waiting { color: #4edea3; }
.room-status--playing { color: #fca5a5; }
.room-difficulty {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 4px;
  border: 1px solid;
}
.room-badge--easy   { color: #4ade80; border-color: rgba(74,222,128,0.3); background: rgba(74,222,128,0.08); }
.room-badge--medium { color: #facc15; border-color: rgba(250,204,21,0.3); background: rgba(250,204,21,0.08); }
.room-badge--hard   { color: #f87171; border-color: rgba(248,113,113,0.3); background: rgba(248,113,113,0.08); }
.room-badge--expert { color: #c084fc; border-color: rgba(192,132,252,0.3); background: rgba(192,132,252,0.08); }
.room-join-btn {
  background: #fff;
  color: #000;
  border: none;
  border-radius: 6px;
  padding: 5px 14px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s;
}
.room-join-btn:hover:not(:disabled) { background: #e5e5e5; }
.room-join-btn:disabled {
  background: rgba(255,255,255,0.1);
  color: rgba(255,255,255,0.3);
  cursor: not-allowed;
}

/* Skeleton */
.room-card-skeleton {
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.06);
  border-radius: 12px;
  height: 140px;
  animation: pulse 1.5s ease-in-out infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

/* ── Modal ── */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.7);
  backdrop-filter: blur(4px);
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.modal-box {
  background: rgba(20,20,22,0.96);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 16px;
  padding: 28px;
  width: 100%;
  max-width: 480px;
  font-family: 'Inter', sans-serif;
  animation: fadeUp 0.25s ease both;
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 22px;
}
.modal-title {
  font-size: 20px;
  font-weight: 700;
  color: #fff;
}
.modal-close {
  background: none;
  border: none;
  color: rgba(255,255,255,0.4);
  cursor: pointer;
  display: flex;
  transition: color 0.2s;
}
.modal-close:hover { color: #fff; }
.modal-form { display: flex; flex-direction: column; gap: 16px; }
.modal-field { display: flex; flex-direction: column; gap: 6px; }
.modal-field label {
  font-size: 12px;
  font-weight: 700;
  color: rgba(255,255,255,0.5);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.modal-field input,
.modal-field select {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 13px;
  color: #fff;
  outline: none;
  transition: border-color 0.2s;
  font-family: 'Inter', sans-serif;
}
.modal-field input:focus,
.modal-field select:focus { border-color: rgba(255,255,255,0.35); }
.modal-field select option { background: #1a1a1e; }
.modal-row { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }
.modal-toggles { display: flex; gap: 8px; }
.modal-toggle-btn {
  flex: 1;
  padding: 10px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.12);
  background: transparent;
  color: rgba(255,255,255,0.4);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: all 0.2s;
  font-family: 'Inter', sans-serif;
}
.modal-toggle-btn .material-symbols-outlined { font-size: 16px; }
.modal-toggle-btn:hover { color: #fff; border-color: rgba(255,255,255,0.3); }
.modal-toggle-btn.active {
  background: rgba(180,197,255,0.12);
  border-color: rgba(180,197,255,0.4);
  color: #b4c5ff;
}
.modal-submit {
  width: 100%;
  padding: 12px;
  background: #fff;
  color: #000;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Inter', sans-serif;
  margin-top: 4px;
}
.modal-submit:hover:not(:disabled) { background: #e5e5e5; }
.modal-submit:disabled { opacity: 0.5; cursor: not-allowed; }
`;function _(){return e.jsx($,{activeNav:"arena",children:e.jsx(J,{})})}export{_ as default};
