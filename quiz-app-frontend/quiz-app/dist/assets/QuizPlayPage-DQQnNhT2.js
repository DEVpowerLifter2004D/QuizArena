import{u as Me,f as Ie,r,j as e}from"./index-c7X_IAyf.js";import{q as we}from"./quizSetApi-BbDAeCa3.js";const _e=["A","B","C","D","E","F","G","H"],$e=p=>{switch(p){case"TrueFalse":return{label:"Đúng / Sai",icon:"check"};case"MultipleCorrect":return{label:"Nhiều đáp án",icon:"select_all"};case"MultipleChoice":default:return{label:"Trắc nghiệm",icon:"quiz"}}},Ae=[{key:"learn",icon:"menu_book",label:"Học",primary:!0},{key:"cards",icon:"style",label:"Thẻ ghi nhớ",primary:!0},{key:"test",icon:"fact_check",label:"Kiểm tra",primary:!0},{key:"exam",icon:"description",label:"Đề thi",primary:!0}],Ge=[{key:"stats",icon:"bar_chart",label:"Thống kê",primary:!1}],Se="quizarena.play.settings",ge={soundEnabled:!0,autoNext:!0,autoNextDelayMs:1800},Re=[1500,1800,2500];function Oe(){try{const p=localStorage.getItem(Se);return p?{...ge,...JSON.parse(p)}:ge}catch{return ge}}let L=null;function je(p){try{const g=window.AudioContext??window.webkitAudioContext;if(!g)return;L??(L=new g),L.state==="suspended"&&L.resume();const b=L,y=b.currentTime;(p?[523.25,783.99]:[196,155.56]).forEach((V,Z)=>{const z=b.createOscillator(),F=b.createGain(),D=y+Z*.09;z.type=p?"sine":"sawtooth",z.frequency.value=V,F.gain.setValueAtTime(1e-4,D),F.gain.exponentialRampToValueAtTime(.12,D+.02),F.gain.exponentialRampToValueAtTime(1e-4,D+.24),z.connect(F),F.connect(b.destination),z.start(D),z.stop(D+.26)})}catch{L=null}}function Pe(p){const g=Math.floor(p/60),b=p%60;return`${String(g).padStart(2,"0")}:${String(b).padStart(2,"0")}`}function Ne(p){if(/^[1-9]$/.test(p))return Number(p)-1;const g=p.toUpperCase();return g.length===1&&g>="A"&&g<="Z"?g.charCodeAt(0)-65:-1}const Be=r.memo(function(){const[g,b]=r.useState(0);return r.useEffect(()=>{const y=window.setInterval(()=>b(_=>_+1),1e3);return()=>window.clearInterval(y)},[]),e.jsxs("span",{className:"qp-clock",role:"timer","aria-label":"Thời gian đã dùng",children:[e.jsx("span",{className:"material-symbols-outlined",children:"timer"}),Pe(g)]})}),ve=r.memo(function({label:g,state:b,target:y,onJump:_}){return e.jsx("button",{type:"button",className:`qp-nav-item qp-nav-item--${b}`,onClick:()=>_(y),"aria-label":`Câu ${y+1}`,children:g})});function Qe(){const p=Me(),{quizSetId:g}=Ie(),[b,y]=r.useState([]),[_,V]=r.useState("Bộ đề"),[Z,z]=r.useState("Practice"),[F,D]=r.useState("Mixed"),[k,ee]=r.useState(!0),[T,ae]=r.useState(""),[c,j]=r.useState(0),[R,te]=r.useState([]),[N,$]=r.useState(new Set),[se,H]=r.useState(!1),[re,E]=r.useState(!1),[ne,ie]=r.useState(!1),[oe,le]=r.useState(!1),[fe,Ce]=r.useState("learn"),[f,ze]=r.useState(Oe),[M,Q]=r.useState(new Set),[Fe,O]=r.useState([]),[n,pe]=r.useState(!1),[Ke,ue]=r.useState(0),X=r.useRef(null),P=r.useRef(R),U=r.useRef(null);r.useEffect(()=>{P.current=R},[R]),r.useEffect(()=>{let a=!0;ee(!0),ae("");const t=Number(g);if(!Number.isFinite(t)||t<=0){ee(!1),ae("Bộ đề không hợp lệ.");return}return Promise.all([we.getPracticeQuestions(t),we.getQuizSetDetail(t).catch(()=>null)]).then(([s,l])=>{var m;if(!a)return;const x=s.length?[...s].sort(()=>Math.random()-.5):[];y(x),te(x.map(()=>null)),Q(new Set),O([]),pe(!1),ue(0),l&&(V(l.title||"Bộ đề"),z(l.categoryName||((m=l.category)==null?void 0:m.name)||"Practice"),D(l.difficultyLabel||"Mixed")),j(0)}).catch(s=>{a&&ae(s instanceof Error?s.message:"Không thể tải câu hỏi.")}).finally(()=>{a&&ee(!1)}),()=>{a=!1}},[g]);const B=n?Fe:b,w=b.length,v=B.length,i=B[c];n&&b.findIndex(a=>a.id===(i==null?void 0:i.id));const o=n?null:R[c],u=o!==null;u&&(o==null||o.isCorrect);const q=(i==null?void 0:i.questionType)==="MultipleCorrect",J=c>=v-1,me=r.useMemo(()=>$e(i==null?void 0:i.questionType),[i==null?void 0:i.questionType]),S=r.useMemo(()=>((i==null?void 0:i.options)??[]).map((a,t)=>({...a,key:a.key||_e[t]})).filter(a=>a.text.trim()),[i]),h=r.useMemo(()=>new Set(S.filter(a=>a.isCorrect).map(a=>a.key)),[S]),De=r.useMemo(()=>[...h].join(", ")||"--",[h]),Y=M.size,ce=w-Y,C=Y>=w&&w>0,Te=w>0?(c+(u?1:0))/v*100:0,de=r.useCallback(a=>{ze(t=>{const s={...t,...a};try{localStorage.setItem(Se,JSON.stringify(s))}catch{}return s})},[]),[d,A]=r.useState(null),I=r.useCallback(a=>{if(!i)return;if(n){const l=new Set(a),x=l.size===h.size&&[...l].every(m=>h.has(m));x?(A("correct"),i.id&&Q(m=>{const xe=new Set(m);return xe.add(i.id),xe})):A("wrong"),f.soundEnabled&&je(x);return}if(P.current[c])return;const t=new Set(a),s=t.size===h.size&&[...t].every(l=>h.has(l));s&&(U.current=c),te(l=>{if(l[c])return l;const x=[...l];return x[c]={chosenKeys:a,isCorrect:s},x}),s&&i.id&&Q(l=>{const x=new Set(l);return x.add(i.id),x}),f.soundEnabled&&je(s)},[h,c,i,f.soundEnabled,n,h]),W=r.useCallback(a=>{if(n){if(d)return;if(!q){I([a]);return}$(t=>{const s=new Set(t);return s.has(a)?s.delete(a):s.add(a),s});return}if(!P.current[c]){if(!q){I([a]);return}$(t=>{const s=new Set(t);return s.has(a)?s.delete(a):s.add(a),s})}},[I,c,q,n,d]),he=r.useCallback(()=>{var a;if(H(!1),$(new Set),A(null),n){if(C)E(!0);else{const t=b.filter(s=>s.id&&!M.has(s.id));t.length>0?(O(t),j(0)):E(!0)}return}if(c<v-1)j(t=>t+1),(a=X.current)==null||a.scrollTo({top:0,behavior:"smooth"});else if(C)E(!0);else{const t=b.filter(s=>s.id&&!M.has(s.id));t.length>0?(O(t),pe(!0),j(0)):E(!0)}},[c,v,C,b,M,n]),G=r.useCallback(()=>{he()},[he]),K=r.useCallback(()=>{var a;if(A(null),$(new Set),c<v-1)j(t=>t+1),(a=X.current)==null||a.scrollTo({top:0,behavior:"smooth"});else if(C)E(!0);else{const t=b.filter(s=>s.id&&!M.has(s.id));t.length>0?(O(t),j(0)):E(!0)}},[c,v,C,b,M]),qe=r.useCallback(a=>{var t;U.current=null,H(!1),$(new Set),A(null),j(a),(t=X.current)==null||t.scrollTo({top:0})},[]);r.useCallback(()=>{const a=[...b].sort(()=>Math.random()-.5);y(a),te(a.map(()=>null)),Q(new Set),O([]),pe(!1),ue(0),A(null),U.current=null,j(0),$(new Set),H(!1),E(!1)},[b]),r.useEffect(()=>{if(n||!u||!f.autoNext||U.current!==c)return;const a=window.setTimeout(G,f.autoNextDelayMs);return()=>window.clearTimeout(a)},[G,c,f.autoNext,f.autoNextDelayMs,u,n]),r.useEffect(()=>{if(!n||d!=="wrong")return;const a=window.setTimeout(()=>{K()},800);return()=>window.clearTimeout(a)},[n,d,K]);const be=r.useCallback(a=>{if(re||k||!i)return;const t=a.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.isContentEditable))return;if(n){if(d){const m=a.key;!(m==="Shift"||m==="Control"||m==="Alt"||m==="Meta"||m==="CapsLock"||m==="NumLock")&&!a.ctrlKey&&!a.altKey&&!a.metaKey&&!/^F\d{1,2}$/.test(m)&&(a.preventDefault(),K());return}if(a.key==="Enter"){a.preventDefault(),q&&N.size>0&&I([...N]);return}const x=Ne(a.key);if(x<0||x>=S.length)return;a.preventDefault(),W(S[x].key);return}const s=P.current[c];if(s&&!s.isCorrect){const x=a.key;!(x==="Shift"||x==="Control"||x==="Alt"||x==="Meta"||x==="CapsLock"||x==="NumLock")&&!a.ctrlKey&&!a.altKey&&!a.metaKey&&!/^F\d{1,2}$/.test(x)&&(a.preventDefault(),G());return}if(a.key==="Enter"){a.preventDefault(),P.current[c]?G():q&&N.size>0&&I([...N]);return}const l=Ne(a.key);l<0||l>=S.length||(a.preventDefault(),W(S[l].key))},[G,I,c,q,k,S,N,i,re,W,n,d,K]);r.useEffect(()=>(window.addEventListener("keydown",be),()=>window.removeEventListener("keydown",be)),[be]);const ye=a=>{if(Ce(a.key),ie(!1),a.to){p(a.to);return}switch(a.key){case"learn":p(`/quiz/${g}`);break;case"cards":p(`/flashcard/${g}`);break;case"test":p(`/test/${g}`);break;case"exam":p(`/exam/${g}`);break;case"stats":p("/analytics");break}},ke=a=>{if(a===c)return"current";const t=b[a];if(t!=null&&t.id&&M.has(t.id))return"correct";const s=R[a];return s?s.isCorrect?"correct":"wrong":"upcoming"},Ee=u?`qp-feedback qp-feedback--visible ${o!=null&&o.isCorrect?"qp-feedback--correct":"qp-feedback--wrong"}`:q?"qp-feedback qp-feedback--visible qp-feedback--info":"qp-feedback";return e.jsxs("div",{className:"qp-page",children:[e.jsx("style",{children:Ye}),e.jsxs("header",{className:`qp-topbar ${n?"qp-topbar--smart":""}`,children:[e.jsxs("div",{className:"qp-topbar-left",children:[e.jsxs("button",{type:"button",className:`qp-study-btn ${ne?"active":""}`,onClick:()=>{ie(a=>!a),le(!1)},"aria-haspopup":"menu",children:[e.jsx("span",{className:"material-symbols-outlined",children:"menu_book"}),"Học",e.jsx("span",{className:"material-symbols-outlined qp-chev",children:ne?"expand_less":"expand_more"})]}),n&&e.jsxs("span",{className:"qp-smart-badge",children:[e.jsx("span",{className:"material-symbols-outlined",children:"local_fire_department"}),"Ôn lại câu sai"]}),ne&&e.jsxs("nav",{className:"qp-mega","aria-label":"Học",children:[e.jsxs("div",{className:"qp-mega-head",children:[e.jsx("span",{className:"material-symbols-outlined",children:"school"}),"Học tập"]}),e.jsx("div",{className:"qp-mega-main",children:Ae.map(a=>e.jsxs("button",{type:"button",className:`qp-mega-item ${fe===a.key?"active":""}`,onClick:()=>ye(a),children:[e.jsx("span",{className:"material-symbols-outlined",children:a.icon}),a.label]},a.key))}),e.jsx("div",{className:"qp-mega-divider"}),e.jsx("div",{className:"qp-mega-extra",children:Ge.map(a=>e.jsxs("button",{type:"button",className:`qp-mega-item qp-mega-item--sm ${fe===a.key?"active":""}`,onClick:()=>ye(a),children:[e.jsx("span",{className:"material-symbols-outlined",children:a.icon}),a.label]},a.key))})]})]}),e.jsxs("div",{className:"qp-top-progress",children:[e.jsx("div",{className:"qp-progress-track",children:e.jsx("div",{className:"qp-progress-bar",style:{width:`${Te}%`}})}),e.jsx("span",{className:"qp-top-progress-label",children:n?e.jsxs(e.Fragment,{children:["Ôn lại câu sai · Còn ",e.jsx("b",{children:ce})," câu"]}):e.jsxs(e.Fragment,{children:["Câu ",e.jsx("b",{children:c+1}),"/",v]})})]}),e.jsxs("div",{className:"qp-topbar-right",children:[e.jsx(Be,{}),e.jsxs("div",{className:"qp-iconbox-wrap",children:[e.jsx("button",{type:"button",className:`qp-btn qp-btn--icon ${oe?"active":""}`,onClick:()=>{le(a=>!a),ie(!1)},"aria-label":"Cài đặt","aria-expanded":oe,children:e.jsx("span",{className:"material-symbols-outlined",children:"settings"})}),oe&&e.jsxs(e.Fragment,{children:[e.jsx("div",{className:"qp-pop-backdrop",onClick:()=>le(!1)}),e.jsxs("div",{className:"qp-settings-pop",children:[e.jsx("p",{className:"qp-settings-title",children:"Tùy chọn"}),e.jsxs("div",{className:"qp-setting-row",children:[e.jsxs("span",{children:[e.jsx("span",{className:"material-symbols-outlined",children:"volume_up"}),"Âm thanh"]}),e.jsx("button",{type:"button",role:"switch","aria-checked":f.soundEnabled,className:`qp-switch ${f.soundEnabled?"qp-switch--on":""}`,onClick:()=>de({soundEnabled:!f.soundEnabled}),children:e.jsx("span",{})})]}),e.jsxs("div",{className:"qp-setting-row",children:[e.jsxs("span",{children:[e.jsx("span",{className:"material-symbols-outlined",children:"bolt"}),"Tự động sang câu"]}),e.jsx("button",{type:"button",role:"switch","aria-checked":f.autoNext,className:`qp-switch ${f.autoNext?"qp-switch--on":""}`,onClick:()=>de({autoNext:!f.autoNext}),children:e.jsx("span",{})})]}),e.jsxs("div",{className:"qp-setting-row",children:[e.jsxs("span",{children:[e.jsx("span",{className:"material-symbols-outlined",children:"hourglass_bottom"}),"Thời gian chờ"]}),e.jsx("div",{className:"qp-seg",children:Re.map(a=>e.jsxs("button",{type:"button",className:f.autoNextDelayMs===a?"active":"",onClick:()=>de({autoNextDelayMs:a}),children:[a/1e3,"s"]},a))})]})]})]})]}),e.jsx("button",{type:"button",className:"qp-btn qp-btn--icon",onClick:()=>p("/quiz-sets"),"aria-label":"Đóng",children:e.jsx("span",{className:"material-symbols-outlined",children:"close"})})]})]}),!k&&!T&&v>0&&e.jsx("div",{className:"qp-mobilenav",children:B.map((a,t)=>{const s=n?b.indexOf(a):t;return e.jsx(ve,{label:String(t+1),state:ke(s),target:t,onJump:qe},t)})}),e.jsxs("div",{className:"qp-body",children:[!k&&!T&&w>0&&e.jsxs("aside",{className:"qp-sidebar",children:[e.jsxs("div",{children:[e.jsx("span",{className:"qp-kicker",children:Z}),e.jsx("h2",{className:"qp-set-title",children:_}),e.jsxs("div",{className:"qp-chips",children:[e.jsx("span",{className:"qp-chip",children:F}),e.jsxs("span",{className:"qp-chip",children:[w," câu"]}),n&&e.jsxs("span",{className:"qp-chip",style:{background:"rgba(255,140,0,0.2)",color:"#ff8c00"},children:["Còn ",ce," câu sai"]})]}),e.jsx("div",{className:"qp-live-stats",children:n?e.jsxs(e.Fragment,{children:[e.jsxs("span",{className:"qp-stat qp-stat--ok",children:[e.jsx("span",{className:"material-symbols-outlined",children:"check_circle"}),Y]}),e.jsxs("span",{className:"qp-stat qp-stat--no",children:[e.jsx("span",{className:"material-symbols-outlined",children:"cancel"}),ce]}),e.jsxs("span",{className:"qp-stat",children:[Math.round(Y/w*100),"%"]})]}):e.jsxs("span",{className:"qp-stat",children:["Câu ",c+1,"/",w]})})]}),e.jsxs("div",{children:[e.jsx("p",{className:"qp-nav-title",children:n?"Ôn lại câu sai":"Danh sách câu hỏi"}),e.jsx("div",{className:"qp-nav-grid",children:B.map((a,t)=>{const s=n?b.indexOf(a):t;return e.jsx(ve,{label:String(t+1).padStart(2,"0"),state:ke(s),target:t,onJump:qe},t)})})]})]}),e.jsxs("main",{className:"qp-main",ref:X,children:[k&&e.jsx("div",{className:"qp-stage",children:e.jsxs("div",{className:"qp-question qp-skeleton",children:[e.jsx("div",{className:"qp-sk qp-sk--chip"}),e.jsx("div",{className:"qp-sk qp-sk--line"}),e.jsx("div",{className:"qp-sk qp-sk--line"}),e.jsx("div",{className:"qp-sk qp-sk--opt"}),e.jsx("div",{className:"qp-sk qp-sk--opt"})]})}),!k&&T&&e.jsx("div",{className:"qp-stage",children:e.jsxs("div",{className:"qp-question qp-empty",children:[e.jsx("span",{className:"material-symbols-outlined",children:"error"}),e.jsx("h2",{children:"Không thể tải câu hỏi"}),e.jsx("p",{children:T}),e.jsx("button",{type:"button",className:"qp-primary-btn",onClick:()=>p("/quiz-sets"),children:"Quay lại"})]})}),!k&&!T&&B.length===0&&e.jsx("div",{className:"qp-stage",children:e.jsxs("div",{className:"qp-question qp-empty",children:[e.jsx("span",{className:"material-symbols-outlined",children:"quiz"}),e.jsx("h2",{children:"Bộ đề trống"}),e.jsx("p",{children:"Bộ đề này chưa có câu hỏi nào để làm."}),e.jsx("button",{type:"button",className:"qp-primary-btn",onClick:()=>p("/quiz-sets"),children:"Quay lại"})]})}),!k&&!T&&i&&e.jsxs("div",{className:"qp-stage",children:[e.jsxs("div",{className:`qp-question ${n?d==="correct"?"is-correct":d==="wrong"?"is-wrong":"":u?o!=null&&o.isCorrect?"is-correct":"is-wrong":""}`,children:[e.jsxs("div",{className:"qp-q-head",children:[e.jsxs("span",{className:"qp-type-chip",children:[e.jsx("span",{className:"material-symbols-outlined",children:me.icon}),me.label]}),n&&d&&e.jsxs("span",{className:`qp-verdict ${d==="correct"?"ok":"no"}`,children:[e.jsx("span",{className:"material-symbols-outlined",children:d==="correct"?"check_circle":"cancel"}),d==="correct"?"Chính xác!":"Chưa đúng"]}),!n&&u&&e.jsxs("span",{className:`qp-verdict ${o!=null&&o.isCorrect?"ok":"no"}`,children:[e.jsx("span",{className:"material-symbols-outlined",children:o!=null&&o.isCorrect?"check_circle":"cancel"}),o!=null&&o.isCorrect?"Chính xác":"Chưa đúng"]})]}),e.jsx("h1",{className:"qp-qtext",children:i.questionText}),i.imageUrl&&e.jsx("img",{src:i.imageUrl,alt:"",className:"qp-qimg"}),e.jsx("div",{className:"qp-options",children:S.map(a=>{const t=a.key,s=N.has(t);let l="qp-opt";return n?d==="correct"&&h.has(t)?l+=" correct":d==="wrong"&&s?l+=" wrong":d?l+=" dim":s&&(l+=" selected"):(s&&!u&&(l+=" selected"),u&&(h.has(t)?l+=" correct":o!=null&&o.chosenKeys.includes(t)?l+=" wrong":l+=" dim")),e.jsxs("button",{type:"button",className:l,onClick:()=>W(t),disabled:n&&d!==null||!n&&u,"aria-pressed":q?s:void 0,children:[e.jsx("span",{className:"qp-opt-key",children:t}),e.jsx("span",{className:"qp-opt-text",children:a.text}),n&&d==="correct"&&h.has(t)&&e.jsx("span",{className:"material-symbols-outlined qp-opt-check",children:"check_circle"}),!n&&u&&h.has(t)&&e.jsx("span",{className:"material-symbols-outlined qp-opt-check",children:"check_circle"}),!n&&u&&(o==null?void 0:o.chosenKeys.includes(t))&&!h.has(t)&&e.jsx("span",{className:"material-symbols-outlined qp-opt-check qp-opt-check--no",children:"cancel"}),!u&&q&&s&&e.jsx("span",{className:"material-symbols-outlined qp-opt-check",children:"check_box"})]},t)})}),e.jsx("div",{className:"qp-support",children:e.jsxs("button",{type:"button",className:`qp-hint ${se?"active":""}`,onClick:()=>H(a=>!a),children:[e.jsx("span",{className:"material-symbols-outlined",children:"lightbulb"}),se?"Ẩn gợi ý":"Gợi ý"]})}),se&&e.jsx("div",{className:"qp-hintbox",children:e.jsx("p",{children:i.explanationText||"Không có giải thích cho câu này."})})]}),!n&&!u&&e.jsx("p",{className:"qp-keyhint",children:q?'Chọn tất cả đáp án đúng rồi nhấn "Kiểm tra" · Phím A–H hoặc 1–8 · Enter để xác nhận':"Nhấn A–H hoặc 1–8 để chọn nhanh · Enter để sang câu tiếp theo"}),n&&!d&&e.jsx("p",{className:"qp-keyhint",children:q?'Ôn lại: Chọn đáp án đúng rồi nhấn "Kiểm tra"':"Ôn lại: Nhấn A–H hoặc 1–8 để chọn"}),n&&d==="wrong"&&e.jsx("p",{className:"qp-keyhint",style:{color:"#EF4444"},children:"Chưa đúng. Chuyển câu tiếp theo..."})]},`${n}-${c}`)]})]}),!k&&!T&&i&&e.jsx("div",{className:`${n?d==="correct"?"qp-feedback qp-feedback--visible qp-feedback--correct":d==="wrong"?"qp-feedback qp-feedback--visible qp-feedback--wrong":"qp-feedback":Ee}`,role:"status","aria-live":"polite",children:n&&d?e.jsxs(e.Fragment,{children:[e.jsx("span",{className:"material-symbols-outlined qp-feedback-icon",children:d==="correct"?"check_circle":"cancel"}),e.jsx("div",{className:"qp-feedback-body",children:e.jsx("strong",{children:d==="correct"?"Chính xác! Câu này đã hoàn thành.":"Chưa đúng. Chuyển câu tiếp theo..."})}),d==="correct"&&e.jsx("div",{className:"qp-feedback-actions",children:e.jsxs("button",{type:"button",className:"qp-primary-btn",onClick:K,children:[J&&C?"Xem kết quả":"Câu tiếp theo",e.jsx("span",{className:"material-symbols-outlined",children:J&&C?"emoji_events":"arrow_forward"})]})})]}):!n&&u&&o?e.jsxs(e.Fragment,{children:[e.jsx("span",{className:"material-symbols-outlined qp-feedback-icon",children:o.isCorrect?"check_circle":"cancel"}),e.jsxs("div",{className:"qp-feedback-body",children:[e.jsx("strong",{children:o.isCorrect?"Chính xác! Tuyệt vời.":`Chưa đúng! Đáp án đúng là ${De}.`}),i.explanationText&&e.jsx("p",{children:i.explanationText})]}),e.jsxs("div",{className:"qp-feedback-actions",children:[o.isCorrect?f.autoNext&&e.jsxs("span",{className:"qp-auto",children:[e.jsx("span",{className:"qp-auto-track",children:e.jsx("span",{className:"qp-auto-fill",style:{animationDuration:`${f.autoNextDelayMs}ms`}},`${c}-${o.chosenKeys.join("")}`)}),(f.autoNextDelayMs/1e3).toFixed(1),"s"]}):e.jsxs("span",{className:"qp-continue-hint",children:[e.jsx("span",{className:"material-symbols-outlined",children:"keyboard"}),"Nhấp vào câu trả lời đúng hoặc nhấn phím bất kỳ để tiếp tục"]}),e.jsxs("button",{type:"button",className:"qp-primary-btn",onClick:G,children:[o.isCorrect?J?"Xem kết quả":"Câu tiếp theo":"Tiếp tục",e.jsx("span",{className:"material-symbols-outlined",children:o.isCorrect&&J?"emoji_events":"arrow_forward"})]})]})]}):q&&!n?e.jsxs(e.Fragment,{children:[e.jsx("span",{className:"material-symbols-outlined qp-feedback-icon",children:"touch_app"}),e.jsx("div",{className:"qp-feedback-body",children:e.jsx("strong",{children:"Chọn tất cả đáp án đúng rồi xác nhận."})}),e.jsx("div",{className:"qp-feedback-actions",children:e.jsxs("button",{type:"button",className:"qp-primary-btn",disabled:N.size===0,onClick:()=>I([...N]),children:["Kiểm tra",e.jsx("span",{className:"material-symbols-outlined",children:"task_alt"})]})})]}):null}),re&&C&&e.jsx("div",{className:"qp-overlay",children:e.jsxs("div",{className:"qp-results qp-results--completed",children:[e.jsx("div",{className:"qp-results-confetti",children:e.jsx("span",{className:"material-symbols-outlined",children:"celebration"})}),e.jsx("p",{className:"qp-results-kicker",children:"HOÀN THÀNH!"}),e.jsx("h2",{className:"qp-results-title qp-results-title--success",children:"100%"}),e.jsxs("p",{className:"qp-results-sub",children:["Bạn đã trả lời đúng ",e.jsx("b",{children:Y}),"/",w," câu"]}),e.jsx("div",{className:"qp-results-bar",children:e.jsx("div",{style:{width:"100%"}})}),e.jsxs("p",{className:"qp-results-mastery",children:[e.jsx("span",{className:"material-symbols-outlined",children:"local_fire_department"}),"Bạn đã làm chủ bài luyện tập!"]}),e.jsx("div",{className:"qp-results-actions",children:e.jsxs("button",{type:"button",className:"qp-primary-btn",onClick:()=>p("/quiz-sets"),children:[e.jsx("span",{className:"material-symbols-outlined",children:"check"}),"Hoàn tất"]})})]})})]})}const Ye=`
.qp-page {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100dvh;
  min-height: 0;
  background:
    radial-gradient(120% 90% at 50% 0%, rgba(255, 77, 61, 0.07), transparent 55%),
    #0A0A0A;
  color: #e5e5e5;
  font-family: 'Plus Jakarta Sans', sans-serif;
  overflow: hidden;
}
.qp-page * { box-sizing: border-box; }
.qp-page .material-symbols-outlined { font-size: 20px; }

/* ── Top bar ── */
.qp-topbar {
  position: relative;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-shrink: 0;
  height: 64px;
  padding: 0 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
  background: rgba(10, 10, 10, 0.75);
  backdrop-filter: blur(18px);
}
.qp-topbar-left {
  position: relative;
  display: flex;
  align-items: center;
}
.qp-study-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 16px;
  border-radius: 12px;
  border: 1px solid rgba(255, 77, 61, 0.4);
  background: rgba(255, 77, 61, 0.12);
  color: #ff7a6b;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}
.qp-study-btn:hover,
.qp-study-btn.active {
  background: rgba(255, 77, 61, 0.22);
  border-color: rgba(255, 77, 61, 0.7);
  box-shadow: 0 0 18px rgba(255, 77, 61, 0.3);
}
.qp-study-btn .qp-chev { font-size: 16px; transition: transform 0.2s ease; }
.qp-study-btn .material-symbols-outlined { font-size: 18px; }

/* ── Top progress ── */
.qp-top-progress {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  max-width: 520px;
  margin: 0 auto;
}
.qp-top-progress .qp-progress-track { flex: 1; }
.qp-top-progress-label {
  flex-shrink: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.5);
  white-space: nowrap;
}
.qp-top-progress-label b {
  color: #ffffff;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 15px;
}

/* ── Clock ── */
.qp-clock {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 13px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.85);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.qp-clock .material-symbols-outlined { font-size: 17px; color: #FF6B4D; }

/* ── Mega menu ── */
.qp-mega {
  position: absolute;
  top: calc(100% + 10px);
  left: 0;
  width: 264px;
  display: flex;
  flex-direction: column;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  background: rgba(15, 15, 15, 0.96);
  backdrop-filter: blur(20px);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 77, 61, 0.08);
  padding: 12px;
  animation: qpMenuIn 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes qpMenuIn {
  from { opacity: 0; transform: translateY(-6px); }
  to { opacity: 1; transform: translateY(0); }
}
.qp-mega-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px 10px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: rgba(255, 255, 255, 0.4);
}
.qp-mega-head .material-symbols-outlined { font-size: 16px; color: #FF4D3D; }
.qp-mega-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.qp-mega-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 12px;
  border-radius: 10px;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.75);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
  transition: background 0.18s ease, color 0.18s ease;
}
.qp-mega-item .material-symbols-outlined { font-size: 19px; color: rgba(255, 255, 255, 0.5); }
.qp-mega-item:hover { background: rgba(255, 255, 255, 0.06); color: #ffffff; }
.qp-mega-item.active {
  background: rgba(255, 77, 61, 0.14);
  color: #ff8a7c;
}
.qp-mega-item.active .material-symbols-outlined { color: #FF4D3D; }
.qp-mega-divider {
  height: 1px;
  margin: 10px 4px;
  background: rgba(255, 255, 255, 0.09);
}
.qp-mega-extra {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.qp-mega-item--sm {
  font-size: 13px;
  font-weight: 500;
  padding: 9px 12px;
  color: rgba(255, 255, 255, 0.55);
}
.qp-mega-item--sm .material-symbols-outlined { font-size: 17px; }

/* ── Top right controls ── */
.qp-topbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.qp-primary-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 11px 20px;
  border-radius: 12px;
  border: 1px solid #FF4D3D;
  background: linear-gradient(90deg, #FF4D3D, #FF6B5E);
  color: #ffffff;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 6px 20px rgba(255, 77, 61, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.25);
  transition: transform 0.2s ease, box-shadow 0.2s ease, filter 0.2s ease;
}
.qp-primary-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.08);
  box-shadow: 0 10px 28px rgba(255, 77, 61, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.25);
}
.qp-primary-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  box-shadow: none;
}
.qp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.75);
  cursor: pointer;
  font-family: 'Space Grotesk', sans-serif;
  transition: background 0.2s ease, color 0.2s ease;
}
.qp-btn--icon {
  width: 40px;
  height: 40px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
}
.qp-btn--icon:hover,
.qp-btn--icon.active { background: rgba(255, 77, 61, 0.16); color: #ffffff; border-color: rgba(255, 77, 61, 0.45); }
.qp-btn--ghost {
  padding: 10px 18px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.05);
  color: #ffffff;
}
.qp-btn--ghost:hover { background: rgba(255, 255, 255, 0.1); }
.qp-btn--smart {
  padding: 10px 18px;
  border: 1px solid rgba(255, 140, 0, 0.5);
  border-radius: 12px;
  background: linear-gradient(135deg, #ff8c00, #ff4d3d);
  color: #fff;
  box-shadow: 0 0 20px rgba(255, 140, 0, 0.3);
  animation: qp-smart-glow 2s ease-in-out infinite;
}
.qp-btn--smart:hover {
  filter: brightness(1.1);
  box-shadow: 0 0 28px rgba(255, 140, 0, 0.5);
}
@keyframes qp-smart-glow {
  0%, 100% { box-shadow: 0 0 20px rgba(255, 140, 0, 0.3); }
  50% { box-shadow: 0 0 28px rgba(255, 140, 0, 0.5); }
}
.qp-smart-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  background: linear-gradient(135deg, #ff8c00, #ff4d3d);
  border-radius: 20px;
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  box-shadow: 0 0 16px rgba(255, 140, 0, 0.4);
  margin-left: 12px;
  animation: qp-smart-pulse 2s ease-in-out infinite;
}
.qp-smart-badge .material-symbols-outlined {
  font-size: 16px;
}
@keyframes qp-smart-pulse {
  0%, 100% { box-shadow: 0 0 16px rgba(255, 140, 0, 0.4); }
  50% { box-shadow: 0 0 24px rgba(255, 140, 0, 0.6); }
}
.qp-topbar--smart {
  border-bottom-color: rgba(255, 140, 0, 0.25);
  background: linear-gradient(180deg, rgba(255, 140, 0, 0.08) 0%, rgba(10, 10, 10, 0.75) 100%);
}
.qp-topbar--smart .qp-progress-bar {
  background: linear-gradient(90deg, #ff8c00, #ff4d3d);
  box-shadow: 0 0 12px rgba(255, 140, 0, 0.5);
}
.qp-iconbox-wrap { position: relative; }
.qp-pop-backdrop { position: fixed; inset: 0; z-index: 60; }
.qp-settings-pop {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  z-index: 61;
  width: 272px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 14px;
  background: rgba(15, 15, 15, 0.97);
  backdrop-filter: blur(20px);
  box-shadow: 0 20px 48px rgba(0, 0, 0, 0.6);
  animation: qpMenuIn 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}
.qp-settings-title {
  margin: 0;
  padding: 4px 8px 8px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: rgba(255, 255, 255, 0.4);
}
.qp-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.8);
}
.qp-setting-row:hover { background: rgba(255, 255, 255, 0.04); }
.qp-setting-row > span:first-child {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.qp-setting-row .material-symbols-outlined { font-size: 18px; color: rgba(255, 107, 77, 0.85); }
.qp-switch {
  width: 40px;
  height: 22px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.08);
  position: relative;
  cursor: pointer;
  transition: all 0.2s ease;
  flex-shrink: 0;
  padding: 0;
}
.qp-switch span {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.7);
  transition: transform 0.2s ease, background 0.2s ease;
}
.qp-switch--on {
  background: linear-gradient(90deg, #FF4D3D, #FF6B5E);
  border-color: rgba(255, 77, 61, 0.6);
}
.qp-switch--on span { transform: translateX(18px); background: #ffffff; }
.qp-seg {
  display: inline-flex;
  gap: 4px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 3px;
}
.qp-seg button {
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.55);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12px;
  font-weight: 700;
  padding: 4px 9px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.qp-seg button:hover { color: #ffffff; }
.qp-seg button.active {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  color: #ffffff;
}

/* ── Mobile navigator strip ── */
.qp-mobilenav {
  display: none;
  gap: 6px;
  padding: 10px 14px;
  overflow-x: auto;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  scrollbar-width: none;
  flex-shrink: 0;
}
.qp-mobilenav::-webkit-scrollbar { display: none; }

/* ── Body split ── */
.qp-body {
  flex: 1;
  display: flex;
  min-height: 0;
}
.qp-sidebar {
  width: 280px;
  flex-shrink: 0;
  border-right: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.015);
  padding: 22px 16px;
  display: flex;
  flex-direction: column;
  gap: 24px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.12) transparent;
}
.qp-kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(255, 122, 107, 0.85);
}
.qp-set-title {
  margin: 6px 0 0;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.3;
  color: #ffffff;
  word-break: break-word;
}
.qp-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}
.qp-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.65);
}
.qp-live-stats {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed rgba(255, 255, 255, 0.1);
}
.qp-stat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 15px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.45);
  font-variant-numeric: tabular-nums;
}
.qp-stat .material-symbols-outlined { font-size: 18px; }
.qp-stat--ok { color: #4ade80; }
.qp-stat--no { color: #ff6b5e; }
.qp-nav-title {
  margin: 0 0 10px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.4);
}
.qp-nav-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 7px;
}
.qp-nav-item {
  aspect-ratio: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.55);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
  padding: 0;
}
.qp-nav-item:hover {
  border-color: rgba(255, 77, 61, 0.45);
  color: #ffffff;
  transform: translateY(-1px);
}
.qp-nav-item--current {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  border-color: rgba(255, 77, 61, 0.7);
  color: #ffffff;
  box-shadow: 0 0 16px rgba(255, 77, 61, 0.4);
}
.qp-nav-item--correct {
  background: rgba(34, 197, 94, 0.14);
  border-color: rgba(74, 222, 128, 0.4);
  color: #86efac;
}
.qp-nav-item--wrong {
  background: rgba(255, 77, 61, 0.14);
  border-color: rgba(255, 77, 61, 0.42);
  color: #fca5a5;
}

/* ── Main stage ── */
.qp-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  justify-content: center;
  padding: 28px 24px 150px;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.12) transparent;
}
.qp-stage {
  width: 100%;
  max-width: 880px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  align-self: flex-start;
  animation: qpStageIn 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes qpStageIn {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
}
.qp-keyhint {
  margin: 0;
  text-align: center;
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.35);
}

/* Progress */
.qp-progress-track {
  height: 6px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.qp-progress-bar {
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, #FF4D3D, #FFB14D);
  box-shadow: 0 0 12px rgba(255, 77, 61, 0.6);
  transition: width 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}

/* Question block */
.qp-question {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 28px;
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background:
    radial-gradient(120% 140% at 20% 0%, rgba(255, 77, 61, 0.05), transparent 50%),
    #141414;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.4);
  transition: border-color 0.3s ease;
}
.qp-question.is-correct { border-color: rgba(74, 222, 128, 0.45); }
.qp-question.is-wrong { border-color: rgba(255, 77, 61, 0.5); }
.qp-q-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.qp-type-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 12px;
  border-radius: 99px;
  background: rgba(255, 77, 61, 0.12);
  border: 1px solid rgba(255, 77, 61, 0.3);
  color: #ff8a7c;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.qp-type-chip .material-symbols-outlined { font-size: 15px; }
.qp-verdict {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 99px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12px;
  font-weight: 700;
}
.qp-verdict .material-symbols-outlined { font-size: 16px; }
.qp-verdict.ok { background: rgba(34, 197, 94, 0.14); color: #4ade80; border: 1px solid rgba(74, 222, 128, 0.35); }
.qp-verdict.no { background: rgba(255, 77, 61, 0.14); color: #ff6b5e; border: 1px solid rgba(255, 77, 61, 0.4); }
.qp-qtext {
  margin: 0;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.4;
  color: #ffffff;
  letter-spacing: -0.01em;
}
.qp-qimg {
  align-self: flex-start;
  max-width: 100%;
  max-height: 300px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

/* 2x2 options grid */
.qp-options {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}
.qp-opt {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: #e5e5e5;
  font-family: 'Plus Jakarta Sans', sans-serif;
  font-size: 15px;
  line-height: 1.5;
  text-align: left;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, transform 0.18s ease, opacity 0.25s ease;
}
.qp-opt:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.07);
  border-color: rgba(255, 77, 61, 0.35);
  transform: translateY(-1px);
}
.qp-opt.selected {
  background: rgba(255, 77, 61, 0.14);
  border-color: #FF4D3D;
  box-shadow: 0 0 0 1px rgba(255, 77, 61, 0.4), 0 8px 24px rgba(255, 77, 61, 0.15);
}
.qp-opt.dim { opacity: 0.45; }
.qp-opt.correct {
  background: rgba(34, 197, 94, 0.14);
  border-color: rgba(74, 222, 128, 0.6);
  box-shadow: 0 0 0 1px rgba(74, 222, 128, 0.4);
  animation: qpPop 0.25s ease;
}
.qp-opt.wrong {
  background: rgba(255, 77, 61, 0.14);
  border-color: rgba(255, 77, 61, 0.6);
  animation: qpShake 0.35s ease;
}
@keyframes qpPop {
  from { transform: scale(0.98); }
  to { transform: scale(1); }
}
@keyframes qpShake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-5px); }
  50% { transform: translateX(4px); }
  75% { transform: translateX(-2px); }
}
.qp-opt:disabled { cursor: default; }
.qp-opt-key {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #ffffff;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 800;
}
.qp-opt.selected .qp-opt-key,
.qp-opt.correct .qp-opt-key {
  background: #FF4D3D;
  border-color: #FF4D3D;
}
.qp-opt.correct .qp-opt-key { background: #22C55E; border-color: #22C55E; }
.qp-opt.wrong .qp-opt-key { background: #FF4D3D; border-color: #FF4D3D; }
.qp-opt-text { flex: 1; }
.qp-opt-check {
  font-size: 19px !important;
  color: #22C55E;
}
.qp-opt-check--no { color: #FF4D3D; }

/* Support bottom-right */
.qp-support {
  display: flex;
  justify-content: flex-end;
  margin-top: -6px;
}
.qp-hint {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 14px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.6);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}
.qp-hint:hover,
.qp-hint.active {
  background: rgba(255, 179, 77, 0.12);
  border-color: rgba(255, 179, 77, 0.4);
  color: #ffc98a;
}
.qp-hint .material-symbols-outlined { font-size: 16px; }
.qp-hintbox {
  margin-top: -8px;
  padding: 14px 16px;
  border-radius: 12px;
  border-left: 3px solid #FFB14D;
  background: rgba(255, 177, 77, 0.08);
  font-size: 13.5px;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.75);
  animation: qpFade 0.25s ease;
}
@keyframes qpFade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }

/* Skeleton */
.qp-skeleton { gap: 16px; }
.qp-sk {
  border-radius: 10px;
  background: linear-gradient(90deg, rgba(255,255,255,0.05), rgba(255,255,255,0.11), rgba(255,255,255,0.05));
  background-size: 200% 100%;
  animation: qpShimmer 1.4s infinite linear;
}
@keyframes qpShimmer { to { background-position: -200% 0; } }
.qp-sk--chip { width: 120px; height: 26px; }
.qp-sk--line { width: 100%; height: 20px; }
.qp-sk--opt { width: 100%; height: 64px; }

/* Empty / error */
.qp-empty {
  align-items: center;
  text-align: center;
  padding: 60px 28px;
  gap: 14px;
}
.qp-empty > .material-symbols-outlined { font-size: 48px; color: rgba(255, 77, 61, 0.8); }
.qp-empty h2 { margin: 0; font-family: 'Space Grotesk', sans-serif; font-size: 22px; color: #ffffff; }
.qp-empty p { margin: 0; font-size: 14px; color: rgba(255, 255, 255, 0.5); }

/* ── Bottom feedback bar ── */
.qp-feedback {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 22px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(16px);
  background: rgba(15, 15, 15, 0.92);
  transform: translateY(110%);
  opacity: 0;
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease,
    background 0.2s ease, border-color 0.2s ease;
}
.qp-feedback--visible { transform: translateY(0); opacity: 1; }
.qp-feedback--correct {
  background: linear-gradient(90deg, rgba(34, 197, 94, 0.16), rgba(15, 15, 15, 0.94));
  border-top-color: rgba(74, 222, 128, 0.35);
}
.qp-feedback--wrong {
  background: linear-gradient(90deg, rgba(255, 77, 61, 0.16), rgba(15, 15, 15, 0.94));
  border-top-color: rgba(255, 77, 61, 0.35);
}
.qp-feedback-icon { font-size: 30px !important; flex-shrink: 0; }
.qp-feedback--correct .qp-feedback-icon { color: #4ade80; }
.qp-feedback--wrong .qp-feedback-icon { color: #ff6b5e; }
.qp-feedback--info .qp-feedback-icon { color: rgba(255, 255, 255, 0.5); }
.qp-feedback-body { flex: 1; min-width: 0; }
.qp-feedback-body strong {
  display: block;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 15px;
  font-weight: 700;
  color: #ffffff;
}
.qp-feedback-body p {
  margin: 3px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.6);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.qp-feedback-actions {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-shrink: 0;
}
.qp-auto {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.45);
  font-variant-numeric: tabular-nums;
}
.qp-auto-track {
  width: 74px;
  height: 4px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;
}
.qp-auto-fill {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: currentColor;
  animation: qpCountdown linear forwards;
}
@keyframes qpCountdown {
  from { width: 100%; }
  to { width: 0%; }
}
.qp-continue-hint {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.55);
}
.qp-continue-hint .material-symbols-outlined { font-size: 16px; color: #ff6b5e; }
.qp-opt--continue {
  cursor: pointer;
  animation: qpPop 0.25s ease, qpGlowPulse 1.8s ease-in-out infinite;
}
.qp-opt--continue:hover {
  background: rgba(34, 197, 94, 0.22);
  transform: translateY(-1px);
}
@keyframes qpGlowPulse {
  0%, 100% { box-shadow: 0 0 0 1px rgba(74, 222, 128, 0.4); }
  50% { box-shadow: 0 0 0 1px rgba(74, 222, 128, 0.8), 0 0 20px rgba(74, 222, 128, 0.35); }
}

/* Results overlay */
.qp-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(5, 5, 5, 0.75);
  backdrop-filter: blur(10px);
  animation: qpFade 0.25s ease;
}
.qp-results {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: min(430px, calc(100vw - 40px));
  padding: 40px 36px;
  border-radius: 22px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background:
    radial-gradient(120% 140% at 50% 0%, rgba(255, 77, 61, 0.1), transparent 55%),
    #141414;
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.7);
  animation: qpResultsIn 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes qpResultsIn {
  from { opacity: 0; transform: translateY(18px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.qp-results-icon {
  font-size: 52px !important;
  color: #FFB14D;
  filter: drop-shadow(0 0 18px rgba(255, 177, 77, 0.5));
}
.qp-results-kicker {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: rgba(255, 255, 255, 0.45);
  margin: 4px 0 0;
}
.qp-results-title {
  margin: 0;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 64px;
  font-weight: 800;
  line-height: 1;
  background: linear-gradient(92deg, #FF4D3D, #FFB14D);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.qp-results-sub { margin: 0; font-size: 14.5px; color: rgba(255, 255, 255, 0.65); }
.qp-results-sub b { color: #ffffff; font-family: 'Space Grotesk', sans-serif; }
.qp-results-bar {
  width: 100%;
  height: 8px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
  margin: 6px 0 14px;
}
.qp-results-bar > div {
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, #FF4D3D, #FFB14D);
  box-shadow: 0 0 14px rgba(255, 77, 61, 0.6);
  transition: width 0.8s cubic-bezier(0.22, 1, 0.36, 1);
}
.qp-results-actions {
  display: flex;
  gap: 10px;
  width: 100%;
}
.qp-results-actions .qp-btn--ghost,
.qp-results-actions .qp-primary-btn { flex: 1; }
.qp-results--completed {
  border-color: rgba(34, 197, 94, 0.3);
  background: linear-gradient(180deg, rgba(34, 197, 94, 0.08) 0%, rgba(10, 10, 10, 0.95) 100%);
}
.qp-results-confetti {
  font-size: 64px;
  margin-bottom: 8px;
  animation: qp-confetti-bounce 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.qp-results-confetti .material-symbols-outlined {
  font-size: 64px;
  color: #22c55e;
}
@keyframes qp-confetti-bounce {
  0% { transform: scale(0); opacity: 0; }
  50% { transform: scale(1.2); }
  100% { transform: scale(1); opacity: 1; }
}
.qp-results-title--success {
  color: #22c55e !important;
  text-shadow: 0 0 30px rgba(34, 197, 94, 0.5);
}
.qp-results-mastery {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: rgba(255, 140, 0, 0.15);
  border: 1px solid rgba(255, 140, 0, 0.3);
  border-radius: 20px;
  font-size: 14px;
  font-weight: 700;
  color: #ff8c00;
  margin: 12px 0 20px;
}
.qp-results-mastery .material-symbols-outlined {
  font-size: 18px;
  color: #ff8c00;
}
.qp-results-warning {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 16px;
  background: rgba(255, 193, 7, 0.08);
  border: 1px solid rgba(255, 193, 7, 0.2);
  border-radius: 12px;
  margin: 12px 0 20px;
  text-align: center;
}
.qp-results-warning .material-symbols-outlined {
  font-size: 20px;
  color: #fbbf24;
}
.qp-results-warning p {
  margin: 0;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.85);
}
.qp-results-warning b {
  color: #fbbf24;
}
.qp-results-warning-sub {
  font-size: 12px !important;
  color: rgba(255, 255, 255, 0.5) !important;
}

@media (max-width: 1024px) {
  .qp-sidebar { display: none; }
  .qp-mobilenav { display: flex; }
  .qp-main { padding-bottom: 150px; }
}
@media (max-width: 640px) {
  .qp-topbar { padding: 0 14px; gap: 10px; }
  .qp-options { grid-template-columns: 1fr; }
  .qp-question { padding: 20px; }
  .qp-qtext { font-size: 19px; }
  .qp-main { padding: 20px 14px 170px; }
  .qp-clock { display: none; }
  .qp-top-progress-label { display: none; }
  .qp-feedback { flex-wrap: wrap; gap: 10px; padding: 12px 14px; }
  .qp-feedback-actions { width: 100%; justify-content: space-between; }
  .qp-auto, .qp-continue-hint { display: none; }
  .qp-feedback-actions .qp-primary-btn { flex: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .qp-stage,
  .qp-opt.correct,
  .qp-opt.wrong,
  .qp-opt--continue,
  .qp-mega,
  .qp-settings-pop,
  .qp-overlay,
  .qp-results { animation: none; }
  .qp-opt:hover:not(:disabled),
  .qp-nav-item:hover { transform: none; }
}
`;export{Qe as default};
