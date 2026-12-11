import{u as $e,f as Ae,r,j as e}from"./index-4NXwjzn-.js";import{q as Se}from"./quizSetApi-DGDP1HPG.js";import{n as Ge,t as Oe}from"./studySessionApi-CWIcqr1C.js";const Ke=["A","B","C","D","E","F","G","H"],Pe=p=>{switch(p){case"TrueFalse":return{label:"Đúng / Sai",icon:"check"};case"MultipleCorrect":return{label:"Nhiều đáp án",icon:"select_all"};case"MultipleChoice":default:return{label:"Trắc nghiệm",icon:"quiz"}}},Be=[{key:"learn",icon:"menu_book",label:"Học",primary:!0},{key:"cards",icon:"style",label:"Thẻ ghi nhớ",primary:!0},{key:"test",icon:"fact_check",label:"Kiểm tra",primary:!0},{key:"exam",icon:"description",label:"Đề thi",primary:!0}],Ye=[{key:"stats",icon:"bar_chart",label:"Thống kê",primary:!1}],De="quizarena.play.settings",me={soundEnabled:!0,autoNext:!0,autoNextDelayMs:1800},Le=[1500,1800,2500];function He(){try{const p=localStorage.getItem(De);return p?{...me,...JSON.parse(p)}:me}catch{return me}}let X=null;function Ce(p){try{const u=window.AudioContext??window.webkitAudioContext;if(!u)return;X??(X=new u),X.state==="suspended"&&X.resume();const x=X,k=x.currentTime;(p?[523.25,783.99]:[196,155.56]).forEach((ae,se)=>{const z=x.createOscillator(),F=x.createGain(),D=k+se*.09;z.type=p?"sine":"sawtooth",z.frequency.value=ae,F.gain.setValueAtTime(1e-4,D),F.gain.exponentialRampToValueAtTime(.12,D+.02),F.gain.exponentialRampToValueAtTime(1e-4,D+.24),z.connect(F),F.connect(x.destination),z.start(D),z.stop(D+.26)})}catch{X=null}}function Qe(p){const u=Math.floor(p/60),x=p%60;return`${String(u).padStart(2,"0")}:${String(x).padStart(2,"0")}`}function ze(p){if(/^[1-9]$/.test(p))return Number(p)-1;const u=p.toUpperCase();return u.length===1&&u>="A"&&u<="Z"?u.charCodeAt(0)-65:-1}const Xe=r.memo(function(){const[u,x]=r.useState(0);return r.useEffect(()=>{const k=window.setInterval(()=>x(R=>R+1),1e3);return()=>window.clearInterval(k)},[]),e.jsxs("span",{className:"qp-clock",role:"timer","aria-label":"Thời gian đã dùng",children:[e.jsx("span",{className:"material-symbols-outlined",children:"timer"}),Qe(u)]})}),Fe=r.memo(function({label:u,state:x,target:k,onJump:R}){return e.jsx("button",{type:"button",className:`qp-nav-item qp-nav-item--${x}`,onClick:()=>R(k),"aria-label":`Câu ${k+1}`,children:u})});function et(){const p=$e(),{quizSetId:u}=Ae(),[x,k]=r.useState([]),[R,ae]=r.useState("Bộ đề"),[se,z]=r.useState("Practice"),[F,D]=r.useState("Mixed"),[w,re]=r.useState(!0),[E,ne]=r.useState(""),[c,N]=r.useState(0),[O,ie]=r.useState([]),[v,_]=r.useState(new Set),[oe,U]=r.useState(!1),[K,T]=r.useState(!1),[le,pe]=r.useState(!1),[ce,de]=r.useState(!1),[he,Ee]=r.useState("learn"),[g,Te]=r.useState(He),[I,J]=r.useState(new Set),[Ie,P]=r.useState([]),[n,be]=r.useState(!1),[Je,qe]=r.useState(0),W=r.useRef(null),B=r.useRef(O),V=r.useRef(null),ye=r.useRef(null),Z=r.useRef(null),xe=r.useRef(!1),$=r.useRef(new Map);r.useEffect(()=>{B.current=O},[O]),r.useEffect(()=>{let t=!0;re(!0),ne("");const a=Number(u);if(!Number.isFinite(a)||a<=0){re(!1),ne("Bộ đề không hợp lệ.");return}return Promise.all([Se.getPracticeQuestions(a),Se.getQuizSetDetail(a).catch(()=>null)]).then(([s,o])=>{var f;if(!t)return;const b=s.length?[...s].sort(()=>Math.random()-.5):[];k(b),ie(b.map(()=>null)),J(new Set),P([]),be(!1),qe(0),ye.current=new Date().toISOString(),Z.current=null,xe.current=!1,$.current=new Map,o&&(ae(o.title||"Bộ đề"),z(o.categoryName||((f=o.category)==null?void 0:f.name)||"Practice"),D(o.difficultyLabel||"Mixed")),N(0)}).catch(s=>{t&&ne(s instanceof Error?s.message:"Không thể tải câu hỏi.")}).finally(()=>{t&&re(!1)}),()=>{t=!1}},[u]);const Y=n?Ie:x,j=x.length,S=Y.length,i=Y[c];n&&x.findIndex(t=>t.id===(i==null?void 0:i.id));const l=n?null:O[c],m=l!==null;m&&(l==null||l.isCorrect);const q=(i==null?void 0:i.questionType)==="MultipleCorrect",ee=c>=S-1,ke=r.useMemo(()=>Pe(i==null?void 0:i.questionType),[i==null?void 0:i.questionType]),C=r.useMemo(()=>((i==null?void 0:i.options)??[]).map((t,a)=>({...t,key:t.key||Ke[a]})).filter(t=>t.text.trim()),[i]),h=r.useMemo(()=>new Set(C.filter(t=>t.isCorrect).map(t=>t.key)),[C]),Me=r.useMemo(()=>[...h].join(", ")||"--",[h]),L=I.size,ue=j-L,y=L>=j&&j>0,Re=j>0?(c+(m?1:0))/S*100:0,fe=r.useCallback(t=>{Te(a=>{const s={...a,...t};try{localStorage.setItem(De,JSON.stringify(s))}catch{}return s})},[]),[d,A]=r.useState(null),M=r.useCallback(t=>{if(!i)return;if(n){const o=new Set(t),b=o.size===h.size&&[...o].every(f=>h.has(f));if(i.id){const f=$.current.get(i.id)??[];f.push(t),$.current.set(i.id,f)}b?(A("correct"),i.id&&J(f=>{const Q=new Set(f);return Q.add(i.id),Q})):A("wrong"),g.soundEnabled&&Ce(b);return}if(B.current[c])return;if(i.id){const o=$.current.get(i.id)??[];o.push(t),$.current.set(i.id,o)}const a=new Set(t),s=a.size===h.size&&[...a].every(o=>h.has(o));s&&(V.current=c),ie(o=>{if(o[c])return o;const b=[...o];return b[c]={chosenKeys:t,isCorrect:s},b}),s&&i.id&&J(o=>{const b=new Set(o);return b.add(i.id),b}),g.soundEnabled&&Ce(s)},[h,c,i,g.soundEnabled,n,h]);r.useEffect(()=>{if(!K||!y||xe.current)return;const t=ye.current,a=Number(u);if(!t||!Number.isFinite(a)||a<=0)return;Z.current||(Z.current=Ge());const s=[];$.current.forEach((o,b)=>{o.forEach((f,Q)=>{s.push({questionId:b,attemptNo:Q+1,chosenOptionKey:f[0]??null,chosenOptionKeys:f,timeSpentSeconds:null})})}),s.length!==0&&(xe.current=!0,Oe({clientKey:Z.current,mode:"LEARN",quizSetId:a,startedAt:t,answers:s}))},[K,y,u]);const te=r.useCallback(t=>{if(n){if(d)return;if(!q){M([t]);return}_(a=>{const s=new Set(a);return s.has(t)?s.delete(t):s.add(t),s});return}if(!B.current[c]){if(!q){M([t]);return}_(a=>{const s=new Set(a);return s.has(t)?s.delete(t):s.add(t),s})}},[M,c,q,n,d]),we=r.useCallback(()=>{var t;if(U(!1),_(new Set),A(null),n){if(y)T(!0);else{const a=x.filter(s=>s.id&&!I.has(s.id));a.length>0?(P(a),N(0)):T(!0)}return}if(c<S-1)N(a=>a+1),(t=W.current)==null||t.scrollTo({top:0,behavior:"smooth"});else if(y)T(!0);else{const a=x.filter(s=>s.id&&!I.has(s.id));a.length>0?(P(a),be(!0),N(0)):T(!0)}},[c,S,y,x,I,n]),G=r.useCallback(()=>{we()},[we]),H=r.useCallback(()=>{var t;if(A(null),_(new Set),c<S-1)N(a=>a+1),(t=W.current)==null||t.scrollTo({top:0,behavior:"smooth"});else if(y)T(!0);else{const a=x.filter(s=>s.id&&!I.has(s.id));a.length>0?(P(a),N(0)):T(!0)}},[c,S,y,x,I]),je=r.useCallback(t=>{var a;V.current=null,U(!1),_(new Set),A(null),N(t),(a=W.current)==null||a.scrollTo({top:0})},[]);r.useCallback(()=>{const t=[...x].sort(()=>Math.random()-.5);k(t),ie(t.map(()=>null)),J(new Set),P([]),be(!1),qe(0),A(null),V.current=null,N(0),_(new Set),U(!1),T(!1)},[x]),r.useEffect(()=>{if(n||!m||!g.autoNext||V.current!==c)return;const t=window.setTimeout(G,g.autoNextDelayMs);return()=>window.clearTimeout(t)},[G,c,g.autoNext,g.autoNextDelayMs,m,n]),r.useEffect(()=>{if(!n||d!=="wrong")return;const t=window.setTimeout(()=>{H()},800);return()=>window.clearTimeout(t)},[n,d,H]);const ge=r.useCallback(t=>{if(K||w||!i)return;const a=t.target;if(a&&(a.tagName==="INPUT"||a.tagName==="TEXTAREA"||a.isContentEditable))return;if(n){if(d){const f=t.key;!(f==="Shift"||f==="Control"||f==="Alt"||f==="Meta"||f==="CapsLock"||f==="NumLock")&&!t.ctrlKey&&!t.altKey&&!t.metaKey&&!/^F\d{1,2}$/.test(f)&&(t.preventDefault(),H());return}if(t.key==="Enter"){t.preventDefault(),q&&v.size>0&&M([...v]);return}const b=ze(t.key);if(b<0||b>=C.length)return;t.preventDefault(),te(C[b].key);return}const s=B.current[c];if(s&&!s.isCorrect){const b=t.key;!(b==="Shift"||b==="Control"||b==="Alt"||b==="Meta"||b==="CapsLock"||b==="NumLock")&&!t.ctrlKey&&!t.altKey&&!t.metaKey&&!/^F\d{1,2}$/.test(b)&&(t.preventDefault(),G());return}if(t.key==="Enter"){t.preventDefault(),B.current[c]?G():q&&v.size>0&&M([...v]);return}const o=ze(t.key);o<0||o>=C.length||(t.preventDefault(),te(C[o].key))},[G,M,c,q,w,C,v,i,K,te,n,d,H]);r.useEffect(()=>(window.addEventListener("keydown",ge),()=>window.removeEventListener("keydown",ge)),[ge]);const Ne=t=>{if(Ee(t.key),pe(!1),t.to){p(t.to);return}switch(t.key){case"learn":p(`/quiz/${u}`);break;case"cards":p(`/flashcard/${u}`);break;case"test":p(`/test/${u}`);break;case"exam":p(`/exam/${u}`);break;case"stats":p("/analytics");break}},ve=t=>{if(t===c)return"current";const a=x[t];if(a!=null&&a.id&&I.has(a.id))return"correct";const s=O[t];return s?s.isCorrect?"correct":"wrong":"upcoming"},_e=m?`qp-feedback qp-feedback--visible ${l!=null&&l.isCorrect?"qp-feedback--correct":"qp-feedback--wrong"}`:q?"qp-feedback qp-feedback--visible qp-feedback--info":"qp-feedback";return e.jsxs("div",{className:"qp-page",children:[e.jsx("style",{children:Ue}),e.jsxs("header",{className:`qp-topbar ${n?"qp-topbar--smart":""}`,children:[e.jsxs("div",{className:"qp-topbar-left",children:[e.jsxs("button",{type:"button",className:`qp-study-btn ${le?"active":""}`,onClick:()=>{pe(t=>!t),de(!1)},"aria-haspopup":"menu",children:[e.jsx("span",{className:"material-symbols-outlined",children:"menu_book"}),"Học",e.jsx("span",{className:"material-symbols-outlined qp-chev",children:le?"expand_less":"expand_more"})]}),n&&e.jsxs("span",{className:"qp-smart-badge",children:[e.jsx("span",{className:"material-symbols-outlined",children:"local_fire_department"}),"Ôn lại câu sai"]}),le&&e.jsxs("nav",{className:"qp-mega","aria-label":"Học",children:[e.jsxs("div",{className:"qp-mega-head",children:[e.jsx("span",{className:"material-symbols-outlined",children:"school"}),"Học tập"]}),e.jsx("div",{className:"qp-mega-main",children:Be.map(t=>e.jsxs("button",{type:"button",className:`qp-mega-item ${he===t.key?"active":""}`,onClick:()=>Ne(t),children:[e.jsx("span",{className:"material-symbols-outlined",children:t.icon}),t.label]},t.key))}),e.jsx("div",{className:"qp-mega-divider"}),e.jsx("div",{className:"qp-mega-extra",children:Ye.map(t=>e.jsxs("button",{type:"button",className:`qp-mega-item qp-mega-item--sm ${he===t.key?"active":""}`,onClick:()=>Ne(t),children:[e.jsx("span",{className:"material-symbols-outlined",children:t.icon}),t.label]},t.key))})]})]}),e.jsxs("div",{className:"qp-top-progress",children:[e.jsx("div",{className:"qp-progress-track",children:e.jsx("div",{className:"qp-progress-bar",style:{width:`${Re}%`}})}),e.jsx("span",{className:"qp-top-progress-label",children:n?e.jsxs(e.Fragment,{children:["Ôn lại câu sai · Còn ",e.jsx("b",{children:ue})," câu"]}):e.jsxs(e.Fragment,{children:["Câu ",e.jsx("b",{children:c+1}),"/",S]})})]}),e.jsxs("div",{className:"qp-topbar-right",children:[e.jsx(Xe,{}),e.jsxs("div",{className:"qp-iconbox-wrap",children:[e.jsx("button",{type:"button",className:`qp-btn qp-btn--icon ${ce?"active":""}`,onClick:()=>{de(t=>!t),pe(!1)},"aria-label":"Cài đặt","aria-expanded":ce,children:e.jsx("span",{className:"material-symbols-outlined",children:"settings"})}),ce&&e.jsxs(e.Fragment,{children:[e.jsx("div",{className:"qp-pop-backdrop",onClick:()=>de(!1)}),e.jsxs("div",{className:"qp-settings-pop",children:[e.jsx("p",{className:"qp-settings-title",children:"Tùy chọn"}),e.jsxs("div",{className:"qp-setting-row",children:[e.jsxs("span",{children:[e.jsx("span",{className:"material-symbols-outlined",children:"volume_up"}),"Âm thanh"]}),e.jsx("button",{type:"button",role:"switch","aria-checked":g.soundEnabled,className:`qp-switch ${g.soundEnabled?"qp-switch--on":""}`,onClick:()=>fe({soundEnabled:!g.soundEnabled}),children:e.jsx("span",{})})]}),e.jsxs("div",{className:"qp-setting-row",children:[e.jsxs("span",{children:[e.jsx("span",{className:"material-symbols-outlined",children:"bolt"}),"Tự động sang câu"]}),e.jsx("button",{type:"button",role:"switch","aria-checked":g.autoNext,className:`qp-switch ${g.autoNext?"qp-switch--on":""}`,onClick:()=>fe({autoNext:!g.autoNext}),children:e.jsx("span",{})})]}),e.jsxs("div",{className:"qp-setting-row",children:[e.jsxs("span",{children:[e.jsx("span",{className:"material-symbols-outlined",children:"hourglass_bottom"}),"Thời gian chờ"]}),e.jsx("div",{className:"qp-seg",children:Le.map(t=>e.jsxs("button",{type:"button",className:g.autoNextDelayMs===t?"active":"",onClick:()=>fe({autoNextDelayMs:t}),children:[t/1e3,"s"]},t))})]})]})]})]}),e.jsx("button",{type:"button",className:"qp-btn qp-btn--icon",onClick:()=>p("/quiz-sets"),"aria-label":"Đóng",children:e.jsx("span",{className:"material-symbols-outlined",children:"close"})})]})]}),!w&&!E&&S>0&&e.jsx("div",{className:"qp-mobilenav",children:Y.map((t,a)=>{const s=n?x.indexOf(t):a;return e.jsx(Fe,{label:String(a+1),state:ve(s),target:a,onJump:je},a)})}),e.jsxs("div",{className:"qp-body",children:[!w&&!E&&j>0&&e.jsxs("aside",{className:"qp-sidebar",children:[e.jsxs("div",{children:[e.jsx("span",{className:"qp-kicker",children:se}),e.jsx("h2",{className:"qp-set-title",children:R}),e.jsxs("div",{className:"qp-chips",children:[e.jsx("span",{className:"qp-chip",children:F}),e.jsxs("span",{className:"qp-chip",children:[j," câu"]}),n&&e.jsxs("span",{className:"qp-chip",style:{background:"rgba(255,140,0,0.2)",color:"#ff8c00"},children:["Còn ",ue," câu sai"]})]}),e.jsx("div",{className:"qp-live-stats",children:n?e.jsxs(e.Fragment,{children:[e.jsxs("span",{className:"qp-stat qp-stat--ok",children:[e.jsx("span",{className:"material-symbols-outlined",children:"check_circle"}),L]}),e.jsxs("span",{className:"qp-stat qp-stat--no",children:[e.jsx("span",{className:"material-symbols-outlined",children:"cancel"}),ue]}),e.jsxs("span",{className:"qp-stat",children:[Math.round(L/j*100),"%"]})]}):e.jsxs("span",{className:"qp-stat",children:["Câu ",c+1,"/",j]})})]}),e.jsxs("div",{children:[e.jsx("p",{className:"qp-nav-title",children:n?"Ôn lại câu sai":"Danh sách câu hỏi"}),e.jsx("div",{className:"qp-nav-grid",children:Y.map((t,a)=>{const s=n?x.indexOf(t):a;return e.jsx(Fe,{label:String(a+1).padStart(2,"0"),state:ve(s),target:a,onJump:je},a)})})]})]}),e.jsxs("main",{className:"qp-main",ref:W,children:[w&&e.jsx("div",{className:"qp-stage",children:e.jsxs("div",{className:"qp-question qp-skeleton",children:[e.jsx("div",{className:"qp-sk qp-sk--chip"}),e.jsx("div",{className:"qp-sk qp-sk--line"}),e.jsx("div",{className:"qp-sk qp-sk--line"}),e.jsx("div",{className:"qp-sk qp-sk--opt"}),e.jsx("div",{className:"qp-sk qp-sk--opt"})]})}),!w&&E&&e.jsx("div",{className:"qp-stage",children:e.jsxs("div",{className:"qp-question qp-empty",children:[e.jsx("span",{className:"material-symbols-outlined",children:"error"}),e.jsx("h2",{children:"Không thể tải câu hỏi"}),e.jsx("p",{children:E}),e.jsx("button",{type:"button",className:"qp-primary-btn",onClick:()=>p("/quiz-sets"),children:"Quay lại"})]})}),!w&&!E&&Y.length===0&&e.jsx("div",{className:"qp-stage",children:e.jsxs("div",{className:"qp-question qp-empty",children:[e.jsx("span",{className:"material-symbols-outlined",children:"quiz"}),e.jsx("h2",{children:"Bộ đề trống"}),e.jsx("p",{children:"Bộ đề này chưa có câu hỏi nào để làm."}),e.jsx("button",{type:"button",className:"qp-primary-btn",onClick:()=>p("/quiz-sets"),children:"Quay lại"})]})}),!w&&!E&&i&&e.jsxs("div",{className:"qp-stage",children:[e.jsxs("div",{className:`qp-question ${n?d==="correct"?"is-correct":d==="wrong"?"is-wrong":"":m?l!=null&&l.isCorrect?"is-correct":"is-wrong":""}`,children:[e.jsxs("div",{className:"qp-q-head",children:[e.jsxs("span",{className:"qp-type-chip",children:[e.jsx("span",{className:"material-symbols-outlined",children:ke.icon}),ke.label]}),n&&d&&e.jsxs("span",{className:`qp-verdict ${d==="correct"?"ok":"no"}`,children:[e.jsx("span",{className:"material-symbols-outlined",children:d==="correct"?"check_circle":"cancel"}),d==="correct"?"Chính xác!":"Chưa đúng"]}),!n&&m&&e.jsxs("span",{className:`qp-verdict ${l!=null&&l.isCorrect?"ok":"no"}`,children:[e.jsx("span",{className:"material-symbols-outlined",children:l!=null&&l.isCorrect?"check_circle":"cancel"}),l!=null&&l.isCorrect?"Chính xác":"Chưa đúng"]})]}),e.jsx("h1",{className:"qp-qtext",children:i.questionText}),i.imageUrl&&e.jsx("img",{src:i.imageUrl,alt:"",className:"qp-qimg"}),e.jsx("div",{className:"qp-options",children:C.map(t=>{const a=t.key,s=v.has(a);let o="qp-opt";return n?d==="correct"&&h.has(a)?o+=" correct":d==="wrong"&&s?o+=" wrong":d?o+=" dim":s&&(o+=" selected"):(s&&!m&&(o+=" selected"),m&&(h.has(a)?o+=" correct":l!=null&&l.chosenKeys.includes(a)?o+=" wrong":o+=" dim")),e.jsxs("button",{type:"button",className:o,onClick:()=>te(a),disabled:n&&d!==null||!n&&m,"aria-pressed":q?s:void 0,children:[e.jsx("span",{className:"qp-opt-key",children:a}),e.jsx("span",{className:"qp-opt-text",children:t.text}),n&&d==="correct"&&h.has(a)&&e.jsx("span",{className:"material-symbols-outlined qp-opt-check",children:"check_circle"}),!n&&m&&h.has(a)&&e.jsx("span",{className:"material-symbols-outlined qp-opt-check",children:"check_circle"}),!n&&m&&(l==null?void 0:l.chosenKeys.includes(a))&&!h.has(a)&&e.jsx("span",{className:"material-symbols-outlined qp-opt-check qp-opt-check--no",children:"cancel"}),!m&&q&&s&&e.jsx("span",{className:"material-symbols-outlined qp-opt-check",children:"check_box"})]},a)})}),e.jsx("div",{className:"qp-support",children:e.jsxs("button",{type:"button",className:`qp-hint ${oe?"active":""}`,onClick:()=>U(t=>!t),children:[e.jsx("span",{className:"material-symbols-outlined",children:"lightbulb"}),oe?"Ẩn gợi ý":"Gợi ý"]})}),oe&&e.jsx("div",{className:"qp-hintbox",children:e.jsx("p",{children:i.explanationText||"Không có giải thích cho câu này."})})]}),!n&&!m&&e.jsx("p",{className:"qp-keyhint",children:q?'Chọn tất cả đáp án đúng rồi nhấn "Kiểm tra" · Phím A–H hoặc 1–8 · Enter để xác nhận':"Nhấn A–H hoặc 1–8 để chọn nhanh · Enter để sang câu tiếp theo"}),n&&!d&&e.jsx("p",{className:"qp-keyhint",children:q?'Ôn lại: Chọn đáp án đúng rồi nhấn "Kiểm tra"':"Ôn lại: Nhấn A–H hoặc 1–8 để chọn"}),n&&d==="wrong"&&e.jsx("p",{className:"qp-keyhint",style:{color:"#EF4444"},children:"Chưa đúng. Chuyển câu tiếp theo..."})]},`${n}-${c}`)]})]}),!w&&!E&&i&&e.jsx("div",{className:`${n?d==="correct"?"qp-feedback qp-feedback--visible qp-feedback--correct":d==="wrong"?"qp-feedback qp-feedback--visible qp-feedback--wrong":"qp-feedback":_e}`,role:"status","aria-live":"polite",children:n&&d?e.jsxs(e.Fragment,{children:[e.jsx("span",{className:"material-symbols-outlined qp-feedback-icon",children:d==="correct"?"check_circle":"cancel"}),e.jsx("div",{className:"qp-feedback-body",children:e.jsx("strong",{children:d==="correct"?"Chính xác! Câu này đã hoàn thành.":"Chưa đúng. Chuyển câu tiếp theo..."})}),d==="correct"&&e.jsx("div",{className:"qp-feedback-actions",children:e.jsxs("button",{type:"button",className:"qp-primary-btn",onClick:H,children:[ee&&y?"Xem kết quả":"Câu tiếp theo",e.jsx("span",{className:"material-symbols-outlined",children:ee&&y?"emoji_events":"arrow_forward"})]})})]}):!n&&m&&l?e.jsxs(e.Fragment,{children:[e.jsx("span",{className:"material-symbols-outlined qp-feedback-icon",children:l.isCorrect?"check_circle":"cancel"}),e.jsxs("div",{className:"qp-feedback-body",children:[e.jsx("strong",{children:l.isCorrect?"Chính xác! Tuyệt vời.":`Chưa đúng! Đáp án đúng là ${Me}.`}),i.explanationText&&e.jsx("p",{children:i.explanationText})]}),e.jsxs("div",{className:"qp-feedback-actions",children:[l.isCorrect?g.autoNext&&e.jsxs("span",{className:"qp-auto",children:[e.jsx("span",{className:"qp-auto-track",children:e.jsx("span",{className:"qp-auto-fill",style:{animationDuration:`${g.autoNextDelayMs}ms`}},`${c}-${l.chosenKeys.join("")}`)}),(g.autoNextDelayMs/1e3).toFixed(1),"s"]}):e.jsxs("span",{className:"qp-continue-hint",children:[e.jsx("span",{className:"material-symbols-outlined",children:"keyboard"}),"Nhấp vào câu trả lời đúng hoặc nhấn phím bất kỳ để tiếp tục"]}),e.jsxs("button",{type:"button",className:"qp-primary-btn",onClick:G,children:[l.isCorrect?ee?"Xem kết quả":"Câu tiếp theo":"Tiếp tục",e.jsx("span",{className:"material-symbols-outlined",children:l.isCorrect&&ee?"emoji_events":"arrow_forward"})]})]})]}):q&&!n?e.jsxs(e.Fragment,{children:[e.jsx("span",{className:"material-symbols-outlined qp-feedback-icon",children:"touch_app"}),e.jsx("div",{className:"qp-feedback-body",children:e.jsx("strong",{children:"Chọn tất cả đáp án đúng rồi xác nhận."})}),e.jsx("div",{className:"qp-feedback-actions",children:e.jsxs("button",{type:"button",className:"qp-primary-btn",disabled:v.size===0,onClick:()=>M([...v]),children:["Kiểm tra",e.jsx("span",{className:"material-symbols-outlined",children:"task_alt"})]})})]}):null}),K&&y&&e.jsx("div",{className:"qp-overlay",children:e.jsxs("div",{className:"qp-results qp-results--completed",children:[e.jsx("div",{className:"qp-results-confetti",children:e.jsx("span",{className:"material-symbols-outlined",children:"celebration"})}),e.jsx("p",{className:"qp-results-kicker",children:"HOÀN THÀNH!"}),e.jsx("h2",{className:"qp-results-title qp-results-title--success",children:"100%"}),e.jsxs("p",{className:"qp-results-sub",children:["Bạn đã trả lời đúng ",e.jsx("b",{children:L}),"/",j," câu"]}),e.jsx("div",{className:"qp-results-bar",children:e.jsx("div",{style:{width:"100%"}})}),e.jsxs("p",{className:"qp-results-mastery",children:[e.jsx("span",{className:"material-symbols-outlined",children:"local_fire_department"}),"Bạn đã làm chủ bài luyện tập!"]}),e.jsx("div",{className:"qp-results-actions",children:e.jsxs("button",{type:"button",className:"qp-primary-btn",onClick:()=>p("/quiz-sets"),children:[e.jsx("span",{className:"material-symbols-outlined",children:"check"}),"Hoàn tất"]})})]})})]})}const Ue=`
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
`;export{et as default};
