import{a as Me,u as Te,r as c,j as e}from"./index-4NXwjzn-.js";import{A as Ae}from"./AppLayout-KRFfTAXR.js";import{q as y}from"./quizSetApi-DGDP1HPG.js";import"./react-BfzQvDCH.js";import"./x-CfG1wsS9.js";import"./createLucideIcon-itLjrfeU.js";const ae="ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""),Ie=[{value:"MultipleChoice",label:"Single Choice"},{value:"MultipleCorrect",label:"Multiple Choice"},{value:"TrueFalse",label:"True / False"}],be=[{value:1,label:"Easy"},{value:2,label:"Medium"},{value:3,label:"Hard"}],Pe={title:"",description:"",categoryId:null,isPublic:!1},M=(t,i="",s=!1)=>({key:ae[t]??String(t+1),text:i,isCorrect:s,displayOrder:t+1}),ge=(t=null,i=null)=>({questionText:"",imageUrl:"",explanationText:"",categoryId:t,quizSetId:i,difficulty:1,questionType:"MultipleChoice",options:[M(0,"",!0),M(1),M(2),M(3)]}),ue=t=>t.totalQuestions??t.questionCount??0,xe=t=>{var i;return t.categoryName??((i=t.category)==null?void 0:i.name)??"No category"},de=t=>{var i;return t.creatorUsername??((i=t.creator)==null?void 0:i.username)??"Unknown"},Ee=t=>t.difficultyLabel??Oe("questions"in t?t.questions:[]),Be=t=>{const i=(t||"").toLowerCase();return/science|physics|chem|bio|geology/i.test(i)?"science":/program|code|web|tech|soft|computer|dev|coding/i.test(i)?"code":/math/i.test(i)?"calculate":/business|econ|marketing|finance/i.test(i)?"business_center":/history|social|geo/i.test(i)?"history_edu":"quiz"},Le=t=>{const i=(t||"").toLowerCase();return/science|physics|chem|bio|geology/i.test(i)?"linear-gradient(135deg, #6366F1 0%, #8B5CF6 55%, #FF4D3D 130%)":/program|code|web|tech|soft|computer|dev|coding/i.test(i)?"linear-gradient(135deg, #06B6D4 0%, #3B82F6 55%, #FF4D3D 135%)":/math/i.test(i)?"linear-gradient(135deg, #F59E0B 0%, #F97316 55%, #FF4D3D 135%)":/business|econ|marketing|finance/i.test(i)?"linear-gradient(135deg, #FF4D3D 0%, #FF7A45 60%, #F97316 130%)":/history|social|geo/i.test(i)?"linear-gradient(135deg, #14B8A6 0%, #10B981 55%, #FF4D3D 135%)":"linear-gradient(135deg, #1F1F1F 0%, #232323 45%, #FF4D3D 160%)"},Oe=(t=[])=>{if(!t.length)return"Mixed";const i=t.reduce((s,r)=>s+(r.difficulty||1),0)/t.length;return i<1.5?"Easy":i<2.5?"Medium":"Hard"},ee=t=>{const i=t.trim();return i.length?i:null},X=t=>t.map((i,s)=>({...i,key:ae[s]??String(s+1),displayOrder:s+1})),ce=(t,i)=>{if(!i)return!1;const s=i.trim().toLowerCase();return t.key.toLowerCase()===s||t.text.trim().toLowerCase()===s},fe=t=>{var s;return(s=t.options)!=null&&s.length?X([...t.options].sort((r,b)=>(r.displayOrder||0)-(b.displayOrder||0)).map((r,b)=>({...r,key:r.key||ae[b],isCorrect:!!r.isCorrect||ce(r,t.correctAnswer),displayOrder:r.displayOrder||b+1}))):[t.optionA,t.optionB,t.optionC,t.optionD].map((r,b)=>M(b,r??"",!1)).filter(r=>r.text.trim().length>0).map(r=>({...r,isCorrect:ce(r,t.correctAnswer)}))},Ue=(t,i=null,s=null)=>{const r=fe(t),f=r.some(l=>l.isCorrect)?r:r.map((l,d)=>({...l,isCorrect:d===0}));return{id:t.id,questionText:t.questionText??"",imageUrl:t.imageUrl??"",explanationText:t.explanationText??"",categoryId:t.categoryId??i,quizSetId:t.quizSetId??s,difficulty:t.difficulty||1,questionType:t.questionType||"MultipleChoice",options:f.length?X(f):ge(i,s).options}},te=(t,i)=>{var b,f,l,d;const s=X(t.options).map(u=>({...u,text:u.text.trim(),imageUrl:u.imageUrl??null})).filter(u=>u.text.length>0),r=s.find(u=>u.isCorrect)??s[0];return{id:t.id,categoryId:t.categoryId,quizSetId:i??t.quizSetId,questionText:t.questionText.trim(),imageUrl:ee(t.imageUrl),explanationText:ee(t.explanationText),difficulty:t.difficulty,questionType:t.questionType,options:s,optionA:((b=s[0])==null?void 0:b.text)??"",optionB:((f=s[1])==null?void 0:f.text)??"",optionC:((l=s[2])==null?void 0:l.text)??"",optionD:((d=s[3])==null?void 0:d.text)??"",correctAnswer:(r==null?void 0:r.text)??""}},Re=t=>{const i=t.options.filter(f=>f.text.trim().length>0),s=i.filter(f=>f.isCorrect).length,r=i.map(f=>f.text.trim().toLowerCase()),b=r.length!==new Set(r).size;return t.questionText.trim()?t.questionText.trim().length<10?"Question text must be at least 10 characters.":i.length<2?"Add at least two options.":t.options.some(f=>!f.text.trim())?"Remove empty options or fill them in.":b?"Duplicate options are not allowed.":t.questionType==="TrueFalse"&&s!==1?"Select exactly one correct answer.":t.questionType==="MultipleCorrect"&&s<2?"Choose at least two correct options.":t.questionType==="MultipleChoice"&&s!==1?"Select exactly one correct answer.":null:"Question text is required."},T=t=>{var r;const i=t,s=(r=i.response)==null?void 0:r.data;return typeof s=="string"?s:s!=null&&s.message?s.message:s!=null&&s.title?s.title:s!=null&&s.errors?Object.values(s.errors).flat().join(" "):i.message??"Something went wrong."};function me({difficulty:t}){return e.jsx("span",{className:`qs-difficulty qs-difficulty--${t.toLowerCase()}`,children:t})}function Ye({isPublic:t,className:i="qs-status"}){return e.jsxs("span",{className:`${i} ${t?"qs-status--public":"qs-status--private"}`,children:[e.jsx("span",{className:"material-symbols-outlined",children:t?"public":"lock"}),t?"Public":"Private"]})}function _e({quizSet:t,canManage:i,onPlay:s,onManage:r,onEdit:b,onDelete:f}){const l=(u,C)=>{u.stopPropagation(),C()},d=xe(t);return e.jsxs("article",{className:"qs-card",children:[e.jsxs("div",{className:"qs-card-art",style:{background:Le(d)},children:[e.jsx("span",{className:"qs-art-icon",children:e.jsx("span",{className:"material-symbols-outlined",children:Be(d)})}),d!=="No category"&&e.jsx("span",{className:"qs-art-cat",children:d}),e.jsx(Ye,{isPublic:t.isPublic,className:"qs-status-pill"})]}),e.jsxs("div",{className:"qs-card-body",children:[e.jsx("h3",{title:t.title,children:t.title}),e.jsx("p",{children:t.description||"No description yet."}),e.jsxs("div",{className:"qs-card-meta",children:[e.jsxs("span",{className:"qs-meta-count",children:[e.jsx("span",{className:"material-symbols-outlined",children:"quiz"}),ue(t)," questions"]}),e.jsx(me,{difficulty:Ee(t)})]}),e.jsxs("div",{className:"qs-card-foot",children:[e.jsx("span",{className:"qs-avatar",children:de(t).charAt(0).toUpperCase()}),e.jsx("span",{className:"qs-creator",children:de(t)}),e.jsx("button",{type:"button",className:"qs-card-play",onClick:s,"aria-label":`Practice ${t.title}`,children:e.jsx("span",{className:"material-symbols-outlined",children:"play_arrow"})})]})]}),i&&e.jsxs("div",{className:"qs-card-actions",children:[e.jsxs("button",{type:"button",className:"qs-manage-link",onClick:u=>l(u,r),children:[e.jsx("span",{className:"material-symbols-outlined",children:"quiz"}),"Questions"]}),e.jsxs("button",{type:"button",className:"qs-manage-link",onClick:u=>l(u,b),children:[e.jsx("span",{className:"material-symbols-outlined",children:"edit"}),"Edit"]}),e.jsxs("button",{type:"button",className:"qs-danger-link",onClick:u=>l(u,f),children:[e.jsx("span",{className:"material-symbols-outlined",children:"delete"}),"Delete"]})]})]})}function $e({title:t,categories:i,initialValue:s,isSaving:r,onClose:b,onSubmit:f}){const[l,d]=c.useState(s),[u,C]=c.useState(""),h=async x=>{if(x.preventDefault(),!l.title.trim()){C("Title is required.");return}C(""),await f(l)};return e.jsx("div",{className:"qs-modal-overlay",role:"dialog","aria-modal":"true",children:e.jsxs("div",{className:"qs-modal",children:[e.jsxs("div",{className:"qs-modal-header",children:[e.jsx("h2",{children:t}),e.jsx("button",{type:"button",className:"qs-icon-btn",onClick:b,"aria-label":"Close",children:e.jsx("span",{className:"material-symbols-outlined",children:"close"})})]}),e.jsxs("form",{className:"qs-form",onSubmit:h,children:[u&&e.jsx("div",{className:"qs-form-error",children:u}),e.jsxs("label",{children:[e.jsx("span",{children:"Title"}),e.jsx("input",{value:l.title,onChange:x=>d(w=>({...w,title:x.target.value})),maxLength:100,disabled:r,autoFocus:!0})]}),e.jsxs("label",{children:[e.jsx("span",{children:"Description"}),e.jsx("textarea",{value:l.description,onChange:x=>d(w=>({...w,description:x.target.value})),rows:3,disabled:r})]}),e.jsxs("div",{className:"qs-form-row",children:[e.jsxs("label",{children:[e.jsx("span",{children:"Category"}),e.jsxs("select",{value:l.categoryId??"",onChange:x=>d(w=>({...w,categoryId:x.target.value?Number(x.target.value):null})),disabled:r,children:[e.jsx("option",{value:"",children:"No category"}),i.map(x=>e.jsx("option",{value:x.id,children:x.name},x.id))]})]}),e.jsxs("label",{className:"qs-check-label",children:[e.jsx("input",{type:"checkbox",checked:l.isPublic,onChange:x=>d(w=>({...w,isPublic:x.target.checked})),disabled:r}),e.jsx("span",{children:"Public quiz set"})]})]}),e.jsxs("div",{className:"qs-modal-actions",children:[e.jsx("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:b,disabled:r,children:"Cancel"}),e.jsx("button",{type:"submit",className:"qs-btn qs-btn--primary",disabled:r,children:r?"Saving...":"Save"})]})]})]})})}function he({title:t,categories:i,initialValue:s,isSaving:r,onClose:b,onSubmit:f}){const[l,d]=c.useState(s),[u,C]=c.useState(""),[h,x]=c.useState({}),[w,j]=c.useState(""),[A,z]=c.useState(!1),N=c.useRef([]);l.questionType;const I=l.questionType==="MultipleCorrect",k=l.questionType==="TrueFalse",R=2,Y=o=>{if(o==="TrueFalse"){d(n=>({...n,questionType:o,options:[M(0,"True",!0),M(1,"False",!1)]}));return}d(n=>{const g=n.options.length>=2?n.options:[M(0,"",!0),M(1)];return{...n,questionType:o,options:X(g)}})},L=(o,n)=>{d(g=>({...g,options:g.options.map((q,D)=>D===o?{...q,text:n}:q)})),x(g=>{const q={...g};return delete q[o],q})},K=o=>{d(n=>({...n,options:n.options.map((g,q)=>({...g,isCorrect:I?q===o?!g.isCorrect:g.isCorrect:q===o}))}))},P=()=>{d(o=>({...o,options:[...o.options,M(o.options.length)]}))},O=o=>{d(n=>{if(n.options.length<=R)return n;const g=n.options.filter((D,_)=>_!==o),q=g.some(D=>D.isCorrect);return{...n,options:X(g).map((D,_)=>({...D,isCorrect:q?D.isCorrect:_===0}))}})},m=(o,n)=>{o.key==="Enter"&&!o.shiftKey&&(o.preventDefault(),!k&&l.options.length<10&&(P(),setTimeout(()=>{var g;return(g=N.current[l.options.length])==null?void 0:g.focus()},0))),o.key==="Backspace"&&!l.options[n].text&&l.options.length>R&&(O(n),setTimeout(()=>{var q;const g=Math.min(n,l.options.length-2);(q=N.current[g])==null||q.focus()},0))},F=()=>{const o=w.split(`
`).map(g=>g.trim()).filter(Boolean);if(o.length<2)return;const n=o.map((g,q)=>M(q,g,!1));d(g=>({...g,options:n})),z(!1),j("")},U=async o=>{o.preventDefault();const n=Re(l);if(n){C(n);return}C(""),await f(l)};return e.jsx("div",{className:"qs-modal-overlay",role:"dialog","aria-modal":"true",children:e.jsxs("div",{className:"qs-modal qs-modal--wide",children:[e.jsxs("div",{className:"qs-modal-header",children:[e.jsx("h2",{children:t}),e.jsx("button",{type:"button",className:"qs-icon-btn",onClick:b,"aria-label":"Close",children:e.jsx("span",{className:"material-symbols-outlined",children:"close"})})]}),e.jsxs("form",{className:"qs-form",onSubmit:U,children:[u&&e.jsx("div",{className:"qs-form-error",children:u}),e.jsxs("label",{children:[e.jsx("span",{children:"Question text"}),e.jsx("textarea",{value:l.questionText,onChange:o=>d(n=>({...n,questionText:o.target.value})),rows:2,maxLength:1e3,disabled:r,autoFocus:!0})]}),e.jsxs("div",{className:"qs-form-row qs-form-row--thirds",children:[e.jsxs("label",{children:[e.jsx("span",{children:"Category"}),e.jsxs("select",{value:l.categoryId??"",onChange:o=>d(n=>({...n,categoryId:o.target.value?Number(o.target.value):null})),disabled:r,children:[e.jsx("option",{value:"",children:"No category"}),i.map(o=>e.jsx("option",{value:o.id,children:o.name},o.id))]})]}),e.jsxs("label",{children:[e.jsx("span",{children:"Difficulty"}),e.jsx("select",{value:l.difficulty,onChange:o=>d(n=>({...n,difficulty:Number(o.target.value)})),disabled:r,children:be.map(o=>e.jsx("option",{value:o.value,children:o.label},o.value))})]}),e.jsxs("label",{children:[e.jsx("span",{children:"Question type"}),e.jsx("select",{value:l.questionType,onChange:o=>Y(o.target.value),disabled:r,children:Ie.map(o=>e.jsx("option",{value:o.value,children:o.label},o.value))})]})]}),e.jsxs("div",{className:"qs-form-row",children:[e.jsxs("label",{children:[e.jsx("span",{children:"Image URL"}),e.jsx("input",{value:l.imageUrl,onChange:o=>d(n=>({...n,imageUrl:o.target.value})),disabled:r})]}),e.jsxs("label",{children:[e.jsx("span",{children:"Explanation"}),e.jsx("input",{value:l.explanationText,onChange:o=>d(n=>({...n,explanationText:o.target.value})),disabled:r})]})]}),e.jsxs("div",{className:"qs-options-editor",children:[e.jsxs("div",{className:"qs-options-header",children:[e.jsx("span",{children:"Options"}),e.jsxs("div",{style:{display:"flex",gap:6},children:[!k&&e.jsxs("button",{type:"button",className:"qs-small-btn",onClick:()=>z(!0),disabled:r,children:[e.jsx("span",{className:"material-symbols-outlined",children:"playlist_add"}),"Bulk Add"]}),!k&&l.options.length<10&&e.jsxs("button",{type:"button",className:"qs-small-btn",onClick:P,disabled:r,children:[e.jsx("span",{className:"material-symbols-outlined",children:"add"}),"Add option"]})]})]}),e.jsx("div",{className:"qs-option-rows",children:l.options.map((o,n)=>e.jsxs("div",{className:"qs-option-row qs-option-row--new",children:[e.jsxs("label",{className:`qs-option-select ${o.isCorrect?"qs-option-select--active":""}`,children:[e.jsx("input",{type:I?"checkbox":"radio",name:"correct-option",checked:o.isCorrect,onChange:()=>K(n),disabled:r}),e.jsx("span",{className:"material-symbols-outlined",children:I?o.isCorrect?"check_box":"check_box_outline_blank":o.isCorrect?"radio_button_checked":"radio_button_unchecked"})]}),e.jsx("span",{className:"qs-option-key",children:o.key}),e.jsx("input",{ref:g=>{N.current[n]=g},value:o.text,onChange:g=>L(n,g.target.value),onKeyDown:g=>m(g,n),placeholder:k?"":`Option ${o.key}`,disabled:r||k,className:h[n]?"qs-input--error":""}),!k&&l.options.length>R&&e.jsx("button",{type:"button",className:"qs-icon-btn qs-icon-btn--danger",onClick:()=>O(n),disabled:r,"aria-label":`Remove option ${o.key}`,children:e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:16},children:"close"})}),k&&e.jsx("div",{style:{width:34}})]},`${o.key}-${n}`))})]}),e.jsxs("div",{className:"qs-modal-actions",children:[e.jsx("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:b,disabled:r,children:"Cancel"}),e.jsx("button",{type:"submit",className:"qs-btn qs-btn--primary",disabled:r,children:r?"Saving...":"Save question"})]})]}),A&&e.jsx("div",{className:"qs-modal-overlay",role:"dialog","aria-modal":"true",style:{zIndex:300},children:e.jsxs("div",{className:"qs-modal",style:{maxWidth:420},children:[e.jsxs("div",{className:"qs-modal-header",children:[e.jsx("h2",{children:"Bulk Add Options"}),e.jsx("button",{type:"button",className:"qs-icon-btn",onClick:()=>z(!1),"aria-label":"Close",children:e.jsx("span",{className:"material-symbols-outlined",children:"close"})})]}),e.jsx("p",{style:{color:"rgba(255,255,255,0.45)",fontSize:12,marginBottom:8},children:"Paste each option on a new line:"}),e.jsx("textarea",{value:w,onChange:o=>j(o.target.value),rows:6,style:{width:"100%",background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.12)",borderRadius:8,color:"#fff",padding:10,outline:"none",fontSize:13,resize:"vertical"},placeholder:`Java
Python
HTML
CSS`,autoFocus:!0}),e.jsxs("div",{className:"qs-modal-actions",style:{marginTop:12},children:[e.jsx("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:()=>z(!1),children:"Cancel"}),e.jsxs("button",{type:"button",className:"qs-btn qs-btn--primary",onClick:F,children:[e.jsx("span",{className:"material-symbols-outlined",children:"check"}),"Confirm"]})]})]})})]})})}function Xe({questions:t,canManage:i,onEdit:s,onDelete:r,isAdmin:b,onApprove:f,onReject:l}){return t.length?e.jsx("div",{className:"qs-question-list",children:t.map((d,u)=>{var x;const C=fe(d),h=((x=be.find(w=>w.value===d.difficulty))==null?void 0:x.label)??"Easy";return e.jsxs("article",{className:"qs-question-card",children:[e.jsxs("div",{className:"qs-question-head",children:[e.jsxs("div",{children:[e.jsx("span",{className:"qs-question-number",children:String(u+1).padStart(2,"0")}),e.jsx("h3",{children:d.questionText})]}),e.jsxs("div",{className:"qs-question-actions",children:[e.jsx(me,{difficulty:h}),d.isApproved===!1&&e.jsxs("span",{className:"qs-status qs-status--private",title:"Awaiting admin review",children:[e.jsx("span",{className:"material-symbols-outlined",children:"hourglass_top"}),"Draft"]}),i&&d.id&&e.jsxs(e.Fragment,{children:[e.jsx("button",{type:"button",className:"qs-icon-btn",onClick:()=>s==null?void 0:s(d),"aria-label":"Edit question",children:e.jsx("span",{className:"material-symbols-outlined",children:"edit"})}),e.jsx("button",{type:"button",className:"qs-icon-btn qs-icon-btn--danger",onClick:()=>r==null?void 0:r(d),"aria-label":"Delete question",children:e.jsx("span",{className:"material-symbols-outlined",children:"delete"})}),b&&d.isApproved===!1&&e.jsx("button",{type:"button",className:"qs-icon-btn",onClick:()=>f==null?void 0:f(d),"aria-label":"Approve question",title:"Approve",children:e.jsx("span",{className:"material-symbols-outlined",children:"check_circle"})}),b&&d.isApproved!==!1&&e.jsx("button",{type:"button",className:"qs-icon-btn qs-icon-btn--danger",onClick:()=>l==null?void 0:l(d),"aria-label":"Reject question",title:"Reject (unapprove)",children:e.jsx("span",{className:"material-symbols-outlined",children:"block"})})]})]})]}),d.imageUrl&&e.jsx("img",{className:"qs-question-image",src:d.imageUrl,alt:""}),e.jsx("div",{className:"qs-option-list",children:C.map(w=>e.jsxs("div",{className:`qs-option-view ${w.isCorrect?"qs-option-view--correct":""}`,children:[e.jsxs("span",{children:[w.key,"."]}),e.jsx("p",{children:w.text}),w.isCorrect&&e.jsx("span",{className:"material-symbols-outlined",children:"check_circle"})]},`${d.id}-${w.key}`))}),d.explanationText&&e.jsxs("details",{className:"qs-explanation",children:[e.jsxs("summary",{children:[e.jsx("span",{className:"material-symbols-outlined",children:"lightbulb"}),"Explanation"]}),e.jsx("p",{children:d.explanationText})]})]},d.id??`${d.questionText}-${u}`)})}):e.jsxs("div",{className:"qs-empty",children:[e.jsx("span",{className:"material-symbols-outlined",children:"quiz"}),e.jsx("p",{children:"No questions found."})]})}function at(){const{user:t}=Me(a=>a.auth),i=Te(),[s,r]=c.useState("public"),[b,f]=c.useState([]),[l,d]=c.useState([]),[u,C]=c.useState([]),[h,x]=c.useState(null),[w,j]=c.useState([]),[A,z]=c.useState(""),[N,I]=c.useState("all"),[k,R]=c.useState(null),[Y,L]=c.useState(!1),[K,P]=c.useState(!1),[O,m]=c.useState(!1),[F,U]=c.useState(!1),[o,n]=c.useState(""),[g,q]=c.useState(""),[D,_]=c.useState(null),S=c.useRef({public:null,my:null,questions:null}),Q=c.useRef({public:!0,my:!0,questions:!0}),se=c.useRef(null),[qe,G]=c.useState(!1),[E,H]=c.useState(null),[B,re]=c.useState(null),ye=c.useMemo(()=>pe(b,A,N),[b,A,N]),we=c.useMemo(()=>pe(l,A,N),[l,A,N]);h!=null&&h.creatorId&&(t!=null&&t.id)&&h.creatorId===t.id||l.some(a=>a.id===(h==null?void 0:h.id)),c.useMemo(()=>{const a=new Map;for(const p of b)p.id&&a.set(p.id,p);for(const p of l)p.id&&a.set(p.id,p);return Array.from(a.values())},[b,l]),c.useEffect(()=>{oe()},[]);async function oe(){L(!0),n(""),S.current={public:null,my:null,questions:null},Q.current={public:!0,my:!0,questions:!0};try{const[a,p,v]=await Promise.all([y.getPublicQuizSetsCursor(null,20),y.getMyQuizSetsCursor(null,20),y.getCategories()]);f(a.items),S.current.public=a.nextCursor,Q.current.public=a.hasMore,d(p.items),S.current.my=p.nextCursor,Q.current.my=p.hasMore,C(v.filter($=>$.isActive!==!1))}catch(a){n(T(a))}finally{L(!1)}}async function V(){L(!0),n(""),S.current={public:null,my:null,questions:null},Q.current={public:!0,my:!0,questions:!0};try{const[a,p]=await Promise.all([y.getPublicQuizSetsCursor(null,20),y.getMyQuizSetsCursor(null,20)]);f(a.items),S.current.public=a.nextCursor,Q.current.public=a.hasMore,d(p.items),S.current.my=p.nextCursor,Q.current.my=p.hasMore}catch(a){n(T(a))}finally{L(!1)}}async function ve(){const a=s==="public"?"public":"my";if(!(O||!Q.current[a])){m(!0);try{const p=S.current[a],$=await(s==="public"?y.getPublicQuizSetsCursor:y.getMyQuizSetsCursor)(p,20);(s==="public"?f:d)(le=>{const Qe=new Set(le.map(Z=>Z.id)),De=$.items.filter(Z=>!Qe.has(Z.id));return[...le,...De]}),S.current[a]=$.nextCursor,Q.current[a]=$.hasMore}catch{}finally{m(!1)}}}c.useEffect(()=>{const a=se.current;if(!a)return;const p=new IntersectionObserver(v=>{v[0].isIntersecting&&(s==="public"||s==="my")&&ve()},{rootMargin:"200px"});return p.observe(a),()=>p.disconnect()},[s,O,h]);async function ke(a){P(!0),n(""),S.current.questions=null,Q.current.questions=!0;try{const[p,v]=await Promise.all([y.getQuizSetDetail(a),y.getQuizSetQuestionsCursor(a,null,20)]);x(p),j(v.items),S.current.questions=v.nextCursor,Q.current.questions=v.hasMore}catch(p){n(T(p))}finally{P(!1)}}async function J(a=h==null?void 0:h.id){if(a){P(!0),S.current.questions=null,Q.current.questions=!0;try{const[p,v]=await Promise.all([y.getQuizSetDetail(a),y.getQuizSetQuestionsCursor(a,null,20)]);x(p),j(v.items),S.current.questions=v.nextCursor,Q.current.questions=v.hasMore}catch{}finally{P(!1)}}}const je=()=>{H(null),G(!0)},ie=a=>{H(a),G(!0)},ne=()=>{G(!1),H(null)},Ne=async a=>{U(!0),n(""),q("");const p={title:a.title.trim(),description:ee(a.description),categoryId:a.categoryId,isPublic:a.isPublic,isAIGenerated:!1};try{if(E){const v=await y.updateQuizSet(E.id,p);q("Quiz set updated."),(h==null?void 0:h.id)===E.id&&await J(v.id)}else{const v=await y.createQuizSet(p);q("Quiz set created."),await ke(v.id),r("my")}ne(),await V()}catch(v){n(T(v))}finally{U(!1)}},ze=async a=>{if(window.confirm(`Delete "${a.title}"?`)){U(!0),n(""),q("");try{await y.deleteQuizSet(a.id),(h==null?void 0:h.id)===a.id&&x(null),q("Quiz set deleted."),await V()}catch(p){n(T(p))}finally{U(!1)}}},Ce=async a=>{if(!B)return;U(!0),n(""),q("");const p=te(a,B.quizSetId);try{B.quizSetId&&a.id?(await y.updateQuestion(a.id,p),h&&await J(h.id),q("Question updated.")):B.quizSetId?(await y.addQuestionToQuizSet(B.quizSetId,p),await J(B.quizSetId),q("Question added to quiz set.")):a.id?(await y.updateQuestion(a.id,p),q("Question updated.")):(await y.createQuestion(p),q("Question created.")),await V(),re(null)}catch(v){n(T(v))}finally{U(!1)}},Fe=E?{title:E.title,description:E.description??"",categoryId:E.categoryId??null,isPublic:E.isPublic}:Pe,W=s==="my"?we:ye,Se=s==="my";return e.jsxs(Ae,{children:[e.jsxs("div",{className:"qs-page",children:[e.jsx("div",{className:"qs-ambient","aria-hidden":!0}),e.jsxs("div",{className:"qs-header",children:[e.jsxs("div",{children:[e.jsx("h1",{children:"Quiz Sets"}),e.jsx("p",{children:"Browse public sets, manage your own sets, and maintain question content."})]}),e.jsxs("div",{className:"qs-header-actions",children:[e.jsxs("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:()=>void oe(),disabled:Y,children:[e.jsx("span",{className:"material-symbols-outlined",children:"refresh"}),"Refresh"]}),e.jsxs("button",{type:"button",className:"qs-btn qs-btn--primary",onClick:je,children:[e.jsx("span",{className:"material-symbols-outlined",children:"add"}),"New quiz set"]})]})]}),e.jsx("div",{className:"qs-tabs",children:[["public","Public sets","public"],["my","My sets","folder_managed"]].map(([a,p,v])=>e.jsxs("button",{type:"button",className:s===a?"active":"",onClick:()=>r(a),children:[e.jsx("span",{className:"material-symbols-outlined",children:v}),p]},a))}),o&&e.jsx("div",{className:"qs-alert qs-alert--error",children:o}),g&&e.jsx("div",{className:"qs-alert qs-alert--success",children:g}),(s==="public"||s==="my")&&e.jsxs("div",{className:"qs-browse",children:[e.jsxs("div",{className:"qs-toolbar",children:[e.jsxs("label",{className:"qs-search",children:[e.jsx("span",{className:"material-symbols-outlined",children:"search"}),e.jsx("input",{value:A,onChange:a=>z(a.target.value),placeholder:"Search title"})]}),e.jsxs("select",{value:N,onChange:a=>I(a.target.value==="all"?"all":Number(a.target.value)),children:[e.jsx("option",{value:"all",children:"All categories"}),u.map(a=>e.jsx("option",{value:a.id,children:a.name},a.id))]}),e.jsxs("span",{className:"qs-count",children:[W.length," quiz sets"]})]}),Y?e.jsxs("div",{className:"qs-skeleton-stack",children:[e.jsx("div",{}),e.jsx("div",{}),e.jsx("div",{})]}):W.length?e.jsxs("div",{className:"qs-grid",children:[W.map(a=>e.jsx(_e,{quizSet:a,canManage:Se,onPlay:()=>i(`/quiz/${a.id}`),onManage:()=>_(a),onEdit:()=>ie(a),onDelete:()=>void ze(a)},a.id)),e.jsx("div",{ref:se,style:{height:1}}),O&&e.jsxs("div",{className:"qs-loading-more",children:[e.jsx("span",{className:"qs-pulse-dot"}),"Loading more quiz sets…"]})]}):e.jsxs("div",{className:"qs-empty",children:[e.jsx("span",{className:"material-symbols-outlined",children:"folder_off"}),e.jsx("p",{children:"No quiz sets found. Try adjusting your search or filters."})]})]})]}),qe&&e.jsx($e,{title:E?"Edit quiz set":"Create quiz set",categories:u,initialValue:Fe,isSaving:F,onClose:ne,onSubmit:Ne}),B&&e.jsx(he,{title:B.title,categories:u,initialValue:B.initialValue,isSaving:F,onClose:()=>re(null),onSubmit:Ce}),D&&e.jsx(Ke,{quizSet:D,categories:u,onEditSet:()=>ie(D),onClose:()=>_(null),onChanged:()=>void V(),isAdmin:(t==null?void 0:t.role)==="Admin"}),e.jsx("style",{children:Ve})]})}function Ke({quizSet:t,categories:i,onEditSet:s,onClose:r,onChanged:b,isAdmin:f}){const[l,d]=c.useState([]),[u,C]=c.useState(!0),[h,x]=c.useState(!1),[w,j]=c.useState(""),[A,z]=c.useState(""),[N,I]=c.useState(null),k=c.useCallback(async()=>{C(!0),j("");try{const m=await y.getQuizSetDetail(t.id);d(m.questions??[])}catch(m){j(T(m))}finally{C(!1)}},[t.id]);c.useEffect(()=>{k()},[k]);const R=()=>{I({title:`Add question to ${t.title}`,initialValue:ge(t.categoryId??null,t.id),mode:"add"})},Y=m=>{I({title:"Edit question",initialValue:Ue(m,t.categoryId??null,t.id),mode:"edit"})},L=async m=>{if(N){x(!0),j(""),z("");try{if(N.mode==="edit"){if(!m.id)throw new Error("Missing question id.");await y.updateQuestion(m.id,te(m,t.id))}else await y.addQuestionToQuizSet(t.id,te(m,t.id));z(N.mode==="edit"?"Question updated.":"Question added."),I(null),await k(),b()}catch(F){j(T(F))}finally{x(!1)}}},K=async m=>{if(m.id&&window.confirm(`Delete question "${m.questionText||"Untitled"}"?`)){x(!0),j(""),z("");try{await y.deleteQuestion(m.id),z("Question deleted."),await k(),b()}catch(F){j(T(F))}finally{x(!1)}}},P=async m=>{if(m.id){x(!0),j(""),z("");try{await y.approveQuestion(m.id),z("Question approved."),await k(),b()}catch(F){j(T(F))}finally{x(!1)}}},O=async m=>{if(m.id){x(!0),j(""),z("");try{await y.rejectQuestion(m.id),z("Question moved back to draft."),await k(),b()}catch(F){j(T(F))}finally{x(!1)}}};return e.jsxs("div",{className:"qs-modal-overlay",role:"dialog","aria-modal":"true",children:[e.jsxs("div",{className:"qs-modal qs-modal--wide qs-manage-modal",children:[e.jsxs("div",{className:"qs-modal-header qs-manage-header",children:[e.jsxs("div",{children:[e.jsx("h2",{children:t.title}),e.jsxs("p",{className:"qs-manage-sub",children:[ue(t)," questions · ",xe(t)," ·"," ",t.isPublic?"Public":"Private"]})]}),e.jsx("button",{type:"button",className:"qs-icon-btn",onClick:r,"aria-label":"Close",children:e.jsx("span",{className:"material-symbols-outlined",children:"close"})})]}),A&&e.jsx("div",{className:"qs-alert qs-alert--success",children:A}),w&&e.jsx("div",{className:"qs-alert qs-alert--error",children:w}),e.jsxs("div",{className:"qs-manage-actions",children:[e.jsxs("div",{className:"qs-manage-actions-left",children:[e.jsxs("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:()=>void k(),disabled:u,children:[e.jsx("span",{className:"material-symbols-outlined",children:"refresh"}),"Reload"]}),e.jsxs("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:s,children:[e.jsx("span",{className:"material-symbols-outlined",children:"edit"}),"Edit set"]})]}),e.jsxs("button",{type:"button",className:"qs-btn qs-btn--primary",onClick:R,children:[e.jsx("span",{className:"material-symbols-outlined",children:"add"}),"Add question"]})]}),e.jsx("div",{className:"qs-manage-body",children:u?e.jsxs("div",{className:"qs-skeleton-stack",children:[e.jsx("div",{}),e.jsx("div",{}),e.jsx("div",{})]}):l.length?e.jsx(Xe,{questions:l,canManage:!0,onEdit:Y,onDelete:m=>void K(m),isAdmin:f,onApprove:m=>void P(m),onReject:m=>void O(m)}):e.jsxs("div",{className:"qs-empty",children:[e.jsx("span",{className:"material-symbols-outlined",children:"help_center"}),e.jsx("p",{children:"No questions yet. Add a first question to start practicing."})]})})]}),N&&e.jsx(he,{title:N.title,categories:i,initialValue:N.initialValue,isSaving:h,onClose:()=>I(null),onSubmit:L})]})}function pe(t,i,s){const r=i.trim().toLowerCase();return t.filter(b=>{const f=!r||b.title.toLowerCase().includes(r),l=s==="all"||b.categoryId===s;return f&&l})}const Ve=`
.qs-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
  height: 100%;
  min-height: 0;
}
.qs-header,
.qs-pane-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(255,255,255,0.08);
}
.qs-header h1,
.qs-pane-header h2 {
  font-size: 28px;
  font-weight: 900;
  color: #fff;
  letter-spacing: -0.5px;
}
.qs-header p,
.qs-pane-header p {
  margin-top: 4px;
  font-size: 13px;
  color: rgba(255,255,255,0.45);
}
.qs-header-actions,
.qs-detail-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.qs-btn {
  border: 1px solid rgba(255,255,255,0.14);
  border-radius: 8px;
  padding: 9px 12px;
  font-size: 13px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: all 0.2s;
}
.qs-btn .material-symbols-outlined { font-size: 17px; }
.qs-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.qs-btn--primary {
  background: linear-gradient(135deg,#FF4D3D,#FF6B3D);
  color: #fff;
  border-color: rgba(255,77,61,0.5);
}
.qs-btn--primary:hover:not(:disabled) { filter: brightness(1.1); }
.qs-btn--ghost {
  background: rgba(255,255,255,0.06);
  color: rgba(255,255,255,0.78);
}
.qs-btn--ghost:hover:not(:disabled) {
  color: #fff;
  border-color: rgba(255,255,255,0.3);
}
.qs-btn--danger {
  background: rgba(248,113,113,0.12);
  color: #fca5a5;
  border-color: rgba(248,113,113,0.28);
}
.qs-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.qs-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: rgba(255,255,255,0.48);
  border: 1px solid rgba(255,255,255,0.1);
  background: rgba(11,16,32,0.55);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 13px;
  font-weight: 700;
}
.qs-tabs button.active,
.qs-tabs button:hover {
  color: #fff;
  border-color: rgba(255,77,61,0.45);
  background: rgba(255,77,61,0.12);
}
.qs-tabs .material-symbols-outlined { font-size: 17px; }
.qs-alert {
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 13px;
  font-weight: 600;
}
.qs-alert--error {
  color: #fecaca;
  background: rgba(239,68,68,0.12);
  border: 1px solid rgba(239,68,68,0.28);
}
.qs-alert--success {
  color: #bbf7d0;
  background: rgba(34,197,94,0.12);
  border: 1px solid rgba(34,197,94,0.26);
}
.qs-layout {
  display: grid;
  grid-template-columns: minmax(300px, 380px) minmax(0, 1fr);
  gap: 16px;
  min-height: 0;
  flex: 1;
}
.qs-list-pane,
.qs-detail-pane,
.qs-full-pane {
  background: rgba(11,16,32,0.76);
  backdrop-filter: blur(18px);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 12px;
  min-height: 0;
}
.qs-list-pane {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: hidden;
}
.qs-detail-pane,
.qs-full-pane {
  padding: 18px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255,255,255,0.12) transparent;
}
.qs-full-pane {
  flex: 1;
  min-height: 0;
}
.qs-toolbar {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}
.qs-toolbar--wide {
  grid-template-columns: minmax(240px, 1fr) 220px;
  margin: 16px 0;
}
.qs-search {
  position: relative;
}
.qs-search .material-symbols-outlined {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 18px;
  color: rgba(255,255,255,0.35);
}
.qs-search input {
  padding-left: 34px;
}
.qs-toolbar input,
.qs-toolbar select,
.qs-form input,
.qs-form textarea,
.qs-form select,
.qs-random-form input,
.qs-random-form select {
  width: 100%;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 8px;
  color: #fff;
  padding: 10px 11px;
  outline: none;
  font-size: 13px;
}
.qs-toolbar input:focus,
.qs-toolbar select:focus,
.qs-form input:focus,
.qs-form textarea:focus,
.qs-form select:focus,
.qs-random-form input:focus,
.qs-random-form select:focus {
  border-color: rgba(255,77,61,0.55);
}
.qs-toolbar select option,
.qs-form select option,
.qs-random-form select option {
  background: #0B1020;
  color: #fff;
}
.qs-card-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  padding-right: 2px;
  scrollbar-width: thin;
  scrollbar-color: rgba(255,255,255,0.12) transparent;
}
.qs-card {
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 10px;
  padding: 14px;
  background: rgba(255,255,255,0.045);
  transition: border-color 0.2s, transform 0.2s, background 0.2s;
  cursor: pointer;
}
.qs-card:hover,
.qs-card--selected {
  border-color: rgba(255,77,61,0.45);
  background: rgba(255,77,61,0.08);
}
.qs-card:hover { transform: translateY(-1px); }
.qs-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 9px;
}
.qs-card h3 {
  font-size: 16px;
  line-height: 1.25;
  color: #fff;
  margin-bottom: 5px;
}
.qs-card p {
  font-size: 12px;
  color: rgba(255,255,255,0.48);
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.qs-category-pill {
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  font-weight: 700;
  color: #c4b5fd;
  background: rgba(255,77,61,0.12);
  border: 1px solid rgba(255,77,61,0.28);
  border-radius: 6px;
  padding: 3px 7px;
}
.qs-status {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
  border-radius: 6px;
  padding: 3px 7px;
}
.qs-status .material-symbols-outlined { font-size: 13px; }
.qs-status--public {
  color: #bbf7d0;
  background: rgba(34,197,94,0.12);
  border: 1px solid rgba(34,197,94,0.24);
}
.qs-status--private {
  color: #fed7aa;
  background: rgba(249,115,22,0.12);
  border: 1px solid rgba(249,115,22,0.26);
}
.qs-card-meta,
.qs-detail-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 11px;
  color: rgba(255,255,255,0.48);
  font-size: 12px;
}
.qs-card-meta span,
.qs-detail-meta span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.qs-card-meta .material-symbols-outlined { font-size: 15px; }
.qs-difficulty {
  display: inline-flex;
  align-items: center;
  border-radius: 6px;
  padding: 3px 7px;
  border: 1px solid rgba(255,255,255,0.14);
  font-size: 11px;
  font-weight: 800;
}
.qs-difficulty--easy { color: #86efac; border-color: rgba(34,197,94,0.3); background: rgba(34,197,94,0.08); }
.qs-difficulty--medium { color: #fde68a; border-color: rgba(245,158,11,0.34); background: rgba(245,158,11,0.08); }
.qs-difficulty--hard { color: #fca5a5; border-color: rgba(239,68,68,0.34); background: rgba(239,68,68,0.08); }
.qs-difficulty--mixed { color: #ffb38f; border-color: rgba(255,138,77,0.34); background: rgba(255,138,77,0.08); }
.qs-card-actions {
  display: flex;
  gap: 6px;
  margin-top: 12px;
  flex-wrap: wrap;
}
.qs-card-actions button,
.qs-small-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: rgba(255,255,255,0.72);
  background: rgba(255,255,255,0.07);
  border: 1px solid rgba(255,255,255,0.11);
  border-radius: 7px;
  padding: 6px 8px;
  font-size: 12px;
  font-weight: 700;
}
.qs-card-actions button:hover,
.qs-small-btn:hover {
  color: #fff;
  border-color: rgba(255,255,255,0.24);
}
.qs-card-actions .material-symbols-outlined,
.qs-small-btn .material-symbols-outlined {
  font-size: 15px;
}
.qs-danger-link {
  color: #fca5a5 !important;
}
.qs-detail-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  padding-bottom: 18px;
  border-bottom: 1px solid rgba(255,255,255,0.08);
  margin-bottom: 16px;
}
.qs-detail-kicker {
  font-size: 11px;
  color: #c4b5fd;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin-bottom: 4px;
}
.qs-detail-header h2 {
  color: #fff;
  font-size: 24px;
  line-height: 1.15;
  margin-bottom: 6px;
}
.qs-detail-header p {
  color: rgba(255,255,255,0.5);
  font-size: 13px;
}
.qs-question-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.qs-question-card {
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 10px;
  background: rgba(255,255,255,0.04);
  padding: 14px;
}
.qs-question-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
  margin-bottom: 12px;
}
.qs-question-number {
  display: block;
  font-size: 11px;
  color: rgba(255,255,255,0.35);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-weight: 800;
  margin-bottom: 3px;
}
.qs-question-card h3 {
  font-size: 16px;
  line-height: 1.35;
  color: #fff;
}
.qs-question-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.qs-icon-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  color: rgba(255,255,255,0.65);
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.qs-icon-btn:hover {
  color: #fff;
  border-color: rgba(255,255,255,0.25);
}
.qs-icon-btn .material-symbols-outlined { font-size: 18px; }
.qs-icon-btn--danger {
  color: #fca5a5;
  border-color: rgba(239,68,68,0.18);
}
.qs-question-image {
  width: 100%;
  max-height: 240px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.09);
  margin-bottom: 12px;
}
.qs-option-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.qs-option-view {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 8px 10px;
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 8px;
  background: rgba(0,0,0,0.18);
}
.qs-option-view span:first-child {
  font-size: 12px;
  color: rgba(255,255,255,0.42);
  font-weight: 800;
}
.qs-option-view p {
  font-size: 13px;
  color: rgba(255,255,255,0.72);
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.qs-option-view--correct {
  border-color: rgba(34,197,94,0.38);
  background: rgba(34,197,94,0.1);
}
.qs-option-view--correct p,
.qs-option-view--correct span:first-child,
.qs-option-view--correct .material-symbols-outlined {
  color: #bbf7d0;
}
.qs-option-view .material-symbols-outlined { font-size: 17px; }
.qs-explanation {
  margin-top: 12px;
  color: rgba(255,255,255,0.55);
  font-size: 13px;
  border-left: 2px solid rgba(255,77,61,0.45);
  padding-left: 10px;
}
.qs-empty,
.qs-detail-loading {
  min-height: 220px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: rgba(255,255,255,0.36);
  gap: 8px;
  text-align: center;
}
.qs-empty .material-symbols-outlined { font-size: 42px; }
.qs-empty p,
.qs-detail-loading {
  font-size: 14px;
  font-weight: 700;
}
.qs-empty--detail {
  height: 100%;
}
.qs-skeleton-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.qs-skeleton-stack div {
  height: 150px;
  border-radius: 10px;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.06);
  animation: qsPulse 1.4s ease-in-out infinite;
}
@keyframes qsPulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}
.qs-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 22px;
  background: rgba(0,0,0,0.72);
  backdrop-filter: blur(5px);
}
.qs-modal {
  width: min(520px, 100%);
  max-height: min(88vh, 860px);
  overflow-y: auto;
  border-radius: 14px;
  background: rgba(11,16,32,0.96);
  border: 1px solid rgba(255,255,255,0.14);
  box-shadow: 0 24px 70px rgba(0,0,0,0.45);
  padding: 22px;
}
.qs-modal--wide {
  width: min(780px, 100%);
}
.qs-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
}
.qs-modal-header h2 {
  color: #fff;
  font-size: 20px;
  font-weight: 800;
}
.qs-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.qs-form label,
.qs-random-form label {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.qs-form label > span,
.qs-random-form label > span,
.qs-options-header {
  color: rgba(255,255,255,0.55);
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}
.qs-form textarea {
  resize: vertical;
  min-height: 86px;
}
.qs-form-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.qs-form-row--thirds {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.qs-check-label {
  justify-content: flex-end;
  min-height: 64px;
}
.qs-check-label input {
  width: auto;
  accent-color: #FF4D3D;
}
.qs-check-label {
  flex-direction: row !important;
  align-items: center;
}
.qs-check-label span {
  text-transform: none !important;
  letter-spacing: 0 !important;
  color: rgba(255,255,255,0.72) !important;
  font-size: 13px !important;
}
.qs-form-error {
  color: #fecaca;
  background: rgba(239,68,68,0.1);
  border: 1px solid rgba(239,68,68,0.25);
  border-radius: 8px;
  padding: 9px 11px;
  font-size: 13px;
  font-weight: 600;
}
.qs-options-editor {
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 10px;
  padding: 12px;
  background: rgba(255,255,255,0.035);
}
.qs-options-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}
.qs-option-rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.qs-option-row--new {
  display: grid;
  grid-template-columns: 36px 34px minmax(0, 1fr) 34px;
  gap: 8px;
  align-items: center;
}
.qs-option-select {
  display: flex !important;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.1);
  cursor: pointer;
  transition: all 0.15s;
}
.qs-option-select:hover {
  border-color: rgba(255,77,61,0.3);
  background: rgba(255,77,61,0.08);
}
.qs-option-select--active {
  border-color: rgba(34,197,94,0.35);
  background: rgba(34,197,94,0.1);
}
.qs-option-select input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.qs-option-select .material-symbols-outlined {
  font-size: 20px;
  color: rgba(255,255,255,0.25);
}
.qs-option-select--active .material-symbols-outlined {
  color: #86efac;
}
.qs-option-key {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #c4b5fd;
  background: rgba(255,77,61,0.12);
  border: 1px solid rgba(255,77,61,0.22);
  font-size: 13px;
  font-weight: 900;
}
.qs-option-correct {
  display: flex !important;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 34px;
  border-radius: 8px;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  cursor: pointer;
}
.qs-option-correct input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.qs-option-correct .material-symbols-outlined {
  font-size: 18px;
  color: rgba(255,255,255,0.28);
}
.qs-option-correct:has(input:checked) {
  background: rgba(34,197,94,0.14);
  border-color: rgba(34,197,94,0.38);
}
.qs-option-correct:has(input:checked) .material-symbols-outlined {
  color: #86efac;
}
.qs-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 4px;
}
.qs-random-form {
  display: grid;
  grid-template-columns: minmax(180px, 1fr) 180px 110px auto;
  gap: 12px;
  align-items: end;
  margin: 16px 0;
}
@media (max-width: 1100px) {
  .qs-layout {
    grid-template-columns: 1fr;
  }
  .qs-list-pane {
    max-height: 460px;
  }
}
@media (max-width: 760px) {
  .qs-header,
  .qs-pane-header,
  .qs-detail-header {
    align-items: stretch;
    flex-direction: column;
  }
  .qs-toolbar--wide,
  .qs-form-row,
  .qs-form-row--thirds,
  .qs-option-list,
  .qs-random-form {
    grid-template-columns: 1fr;
  }
  .qs-option-row {
    grid-template-columns: 32px 32px minmax(0, 1fr) 32px;
  }
}
.qs-practice-full {
  display: flex;
  flex-direction: column;
  gap: 0;
  flex: 1;
  min-height: 0;
}
/* ── Select step ── */
.qs-practice-select {
  display: flex;
  gap: 12px;
  align-items: start;
  flex-wrap: wrap;
  padding: 0 0 8px;
}
.qs-practice-set-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 10px;
  overflow-y: auto;
  flex: 1;
  min-height: 0;
  padding-right: 4px;
}
.qs-practice-set-card {
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 10px;
  padding: 14px;
  background: rgba(255,255,255,0.045);
  cursor: pointer;
  transition: all 0.2s;
}
.qs-practice-set-card:hover {
  border-color: rgba(255,77,61,0.35);
  background: rgba(255,77,61,0.06);
}
.qs-practice-set-card.selected {
  border-color: rgba(255,77,61,0.55);
  background: rgba(255,77,61,0.1);
  box-shadow: 0 0 20px rgba(255,77,61,0.15);
}
.qs-practice-set-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.qs-practice-set-card h3 {
  font-size: 15px;
  color: #fff;
  margin-bottom: 4px;
}
.qs-practice-set-card p {
  font-size: 12px;
  color: rgba(255,255,255,0.45);
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
/* ── Practice / deck ── */
.qs-practice-deck {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
}
.qs-practice-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.qs-practice-progress {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}
.qs-progress-label {
  font-size: 13px;
  color: rgba(255,255,255,0.5);
  font-weight: 600;
}
.qs-progress-label strong {
  color: #c4b5fd;
  font-weight: 800;
}
.qs-practice-bar {
  height: 5px;
  background: rgba(255,255,255,0.08);
  border-radius: 6px;
  overflow: hidden;
}
.qs-practice-bar div {
  height: 100%;
  background: linear-gradient(90deg,#FF4D3D,#FF8A4D);
  border-radius: 6px;
  transition: width 0.3s ease;
}
.qs-live-stats {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-shrink: 0;
}
.qs-live-stat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 800;
  color: rgba(255,255,255,0.4);
}
.qs-live-stat .material-symbols-outlined { font-size: 18px; }
.qs-live-stat--known { color: #86efac; }
.qs-live-stat--unknown { color: #fca5a5; }
/* ── 3D Flip Card ── */
.qs-flashcard-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
  padding: 0;
}
.qs-flashcard-scene {
  width: 100%;
  max-width: min(960px, 82vw);
  height: 55vh;
  min-height: 460px;
  max-height: 680px;
  perspective: 2000px;
  cursor: pointer;
}
.qs-flashcard-inner {
  position: relative;
  width: 100%;
  height: 100%;
  transition: transform 0.5s ease;
  transform-style: preserve-3d;
}
.qs-flashcard-scene.flipped .qs-flashcard-inner {
  transform: rotateX(180deg);
}
.qs-flashcard-face {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  border-radius: 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 44px 40px;
  border: 1px solid rgba(255,77,61,0.25);
  background: linear-gradient(145deg,rgba(255,77,61,0.18),rgba(255,107,61,0.06));
  overflow-y: auto;
  box-shadow: 0 8px 50px rgba(255,77,61,0.12), inset 0 1px 0 rgba(255,255,255,0.05);
}
.qs-flashcard-back {
  transform: rotateX(180deg);
  background: linear-gradient(145deg,rgba(12,18,38,0.98),rgba(25,22,65,0.95));
  border-color: rgba(34,197,94,0.25);
  box-shadow: 0 8px 50px rgba(34,197,94,0.1), inset 0 1px 0 rgba(255,255,255,0.04);
}
.qs-flashcard-face:hover {
  border-color: rgba(255,77,61,0.5);
  box-shadow: 0 12px 60px rgba(255,77,61,0.2), inset 0 1px 0 rgba(255,255,255,0.06);
}
.qs-flashcard-back:hover {
  border-color: rgba(34,197,94,0.4);
  box-shadow: 0 12px 60px rgba(34,197,94,0.15), inset 0 1px 0 rgba(255,255,255,0.04);
}
.qs-card-icon {
  font-size: 56px;
  color: rgba(255,77,61,0.3);
  margin-bottom: 24px;
  filter: drop-shadow(0 0 20px rgba(255,77,61,0.15));
}
.qs-card-text {
  font-size: 28px;
  line-height: 1.5;
  font-weight: 700;
  color: #fff;
  max-width: 720px;
}
.qs-card-img {
  max-height: 200px;
  border-radius: 14px;
  margin-top: 16px;
  max-width: 100%;
  object-fit: contain;
  box-shadow: 0 4px 20px rgba(0,0,0,0.3);
}
.qs-card-tap {
  margin-top: 32px;
  font-size: 14px;
  color: rgba(255,255,255,0.2);
  font-weight: 600;
  animation: qsPulse 1.6s ease-in-out infinite;
  letter-spacing: 0.04em;
}
.qs-active-options {
  margin-top: 18px;
}
.qs-card-answer {
  font-size: 34px;
  line-height: 1.4;
  font-weight: 800;
  color: #22c55e;
  margin-bottom: 12px;
  text-shadow: 0 0 30px rgba(34,197,94,0.2);
}
.qs-card-explain {
  font-size: 16px;
  color: rgba(255,255,255,0.55);
  line-height: 1.7;
  max-width: 580px;
  margin-bottom: 16px;
}
.qs-card-options {
  width: 100%;
  max-width: 660px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 10px;
}
.qs-co-option {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-radius: 12px;
  font-size: 16px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.08);
  color: rgba(255,255,255,0.6);
  text-align: left;
  transition: all 0.15s;
}
.qs-co-option--correct {
  background: rgba(34,197,94,0.15);
  border-color: rgba(34,197,94,0.35);
  color: #bbf7d0;
  box-shadow: 0 0 20px rgba(34,197,94,0.06);
}
.qs-co-key {
  font-weight: 800;
  color: rgba(255,255,255,0.35);
  flex-shrink: 0;
}
.qs-co-option--correct .qs-co-key {
  color: #86efac;
}
.qs-card-diff {
  font-size: 12px;
  color: rgba(255,77,61,0.4);
}
/* ── Slide transitions ── */
.qs-slide-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  min-height: 0;
  transition: transform 0.35s ease, opacity 0.35s ease;
}
.qs-slide-out--left {
  transform: translateX(-110%);
  opacity: 0;
}
.qs-slide-out--right {
  transform: translateX(110%);
  opacity: 0;
}
.qs-card-enter {
  animation: qsCardEnter 0.3s ease;
}
@keyframes qsCardEnter {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
/* ── Know / Don't Know buttons ── */
.qs-card-actions-row {
  display: flex;
  justify-content: center;
  gap: 14px;
  padding-top: 6px;
}
.qs-btn--known {
  background: linear-gradient(135deg,rgba(34,197,94,0.2),rgba(34,197,94,0.08));
  color: #86efac;
  border: 1px solid rgba(34,197,94,0.35);
  padding: 16px 52px;
  font-size: 16px;
  font-weight: 800;
  border-radius: 14px;
  box-shadow: 0 0 24px rgba(34,197,94,0.06);
}
.qs-btn--known:hover:not(:disabled) {
  background: linear-gradient(135deg,rgba(34,197,94,0.35),rgba(34,197,94,0.15));
  border-color: rgba(34,197,94,0.6);
  box-shadow: 0 0 36px rgba(34,197,94,0.18);
  transform: translateY(-2px);
}
.qs-btn--unknown {
  background: linear-gradient(135deg,rgba(239,68,68,0.2),rgba(239,68,68,0.08));
  color: #fca5a5;
  border: 1px solid rgba(239,68,68,0.35);
  padding: 16px 52px;
  font-size: 16px;
  font-weight: 800;
  border-radius: 14px;
  box-shadow: 0 0 24px rgba(239,68,68,0.06);
}
.qs-btn--unknown:hover:not(:disabled) {
  background: linear-gradient(135deg,rgba(239,68,68,0.35),rgba(239,68,68,0.15));
  border-color: rgba(239,68,68,0.6);
  box-shadow: 0 0 36px rgba(239,68,68,0.18);
  transform: translateY(-2px);
}
.qs-btn--known:disabled,
.qs-btn--unknown:disabled {
  opacity: 0.3;
  cursor: not-allowed;
  transform: none !important;
  box-shadow: none !important;
}

/* ═══════════════════ NEON KNOWLEDGE ARENA — v2 visual system ═══════════════════ */
.qs-page {
  --q-ease: cubic-bezier(0.22, 1, 0.36, 1);
  position: relative;
}
/* ── Ambient animated background (20-30s slow drift) ── */
.qs-ambient {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
}
.qs-ambient::before,
.qs-ambient::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  will-change: transform;
}
.qs-ambient::before {
  top: -22vh;
  left: -12vw;
  width: 56vw;
  height: 56vw;
  background: radial-gradient(circle, rgba(255, 77, 61, 0.30), rgba(255, 46, 99, 0.12) 55%, transparent 72%);
  filter: blur(105px);
  animation: qsDriftA 27s ease-in-out infinite;
}
.qs-ambient::after {
  bottom: -24vh;
  right: -10vw;
  width: 60vw;
  height: 60vw;
  background: radial-gradient(circle, rgba(255, 122, 69, 0.26), rgba(255, 77, 61, 0.10) 55%, transparent 74%);
  filter: blur(115px);
  animation: qsDriftB 33s ease-in-out infinite;
}
@keyframes qsDriftA {
  0%, 100% { transform: translate(0, 0) scale(1); }
  50% { transform: translate(14vw, 10vh) scale(1.08); }
}
@keyframes qsDriftB {
  0%, 100% { transform: translate(0, 0) scale(1); }
  50% { transform: translate(-12vw, -9vh) scale(1.06); }
}
.qs-page > *:not(.qs-ambient) { position: relative; z-index: 1; }

/* ── Hero header + red light streak ── */
.qs-header,
.qs-pane-header {
  position: relative;
  padding-bottom: 18px;
  border-bottom: none;
}
.qs-header::after,
.qs-pane-header::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  background: linear-gradient(90deg, transparent, rgba(255, 77, 61, 0.9) 30%, rgba(255, 122, 69, 0.7) 60%, transparent);
  box-shadow: 0 0 18px rgba(255, 77, 61, 0.35);
}
.qs-header h1,
.qs-pane-header h2 {
  font-size: 32px;
  font-weight: 750;
  letter-spacing: -0.03em;
  text-transform: uppercase;
}
.qs-header h1 {
  background: linear-gradient(92deg, #fff, #ffd9d0 60%, #FF7A45);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.qs-header p,
.qs-pane-header p { color: rgba(255, 255, 255, 0.42); }

/* ── Segmented glass tab navigation + light beam ── */
.qs-tabs {
  gap: 4px;
  flex-wrap: nowrap;
  width: fit-content;
  max-width: 100%;
  padding: 5px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 14px;
  backdrop-filter: blur(14px);
  overflow-x: auto;
}
.qs-tabs button {
  position: relative;
  flex-shrink: 0;
  color: rgba(255, 255, 255, 0.5);
  background: transparent;
  border: none;
  border-radius: 10px;
  padding: 9px 16px;
  font-size: 13px;
  transition: color 0.25s var(--q-ease), background 0.25s var(--q-ease), box-shadow 0.25s var(--q-ease);
}
.qs-tabs button::after {
  content: '';
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: -3px;
  height: 2px;
  background: linear-gradient(90deg, #FF4D3D, #FF7A45);
  box-shadow: 0 0 12px rgba(255, 77, 61, 0.8);
  transform: scaleX(0);
  opacity: 0;
  transition: transform 0.35s var(--q-ease), opacity 0.35s var(--q-ease);
}
.qs-tabs button:hover { color: #fff; }
.qs-tabs button.active {
  color: #fff;
  background: linear-gradient(135deg, rgba(255, 77, 61, 0.22), rgba(255, 122, 69, 0.08));
  box-shadow: 0 0 30px rgba(255, 77, 61, 0.15), inset 0 1px 0 rgba(255, 255, 255, 0.06);
}
.qs-tabs button.active::after { transform: scaleX(1); opacity: 1; }
@media (max-width: 760px) {
  .qs-tabs { width: 100%; }
  .qs-tabs button { flex: 1; justify-content: center; }
}

/* ── Panes deeper glass ── */
.qs-list-pane,
.qs-detail-pane,
.qs-full-pane {
  background: linear-gradient(165deg, rgba(14, 21, 36, 0.82), rgba(10, 13, 22, 0.62));
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 16px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.05);
}
.qs-layout { grid-template-columns: minmax(320px, 440px) 1fr; }
@media (max-width: 1100px) {
  .qs-layout { grid-template-columns: 1fr; }
}

/* ── Library pane head ── */
.qs-pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.qs-pane-title {
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.16em;
  color: rgba(255, 255, 255, 0.5);
}
.qs-pane-count {
  font-size: 11px;
  font-weight: 700;
  color: rgba(255, 122, 69, 0.85);
}

/* ── Quiz set card: glass depth + hover lift + light sweep ── */
.qs-card {
  position: relative;
  overflow: hidden;
  background: linear-gradient(160deg, rgba(16, 22, 41, 0.72), rgba(12, 17, 31, 0.6));
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 14px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.045);
  backdrop-filter: blur(12px);
  transition: transform 0.25s var(--q-ease), box-shadow 0.25s ease, border-color 0.25s ease, background 0.25s ease;
  will-change: transform;
}
.qs-card:hover {
  transform: translateY(-3px) scale(1.01);
  border-color: rgba(255, 77, 61, 0.5);
  background: linear-gradient(160deg, rgba(24, 31, 54, 0.82), rgba(14, 18, 33, 0.66));
  box-shadow: 0 14px 44px rgba(0, 0, 0, 0.5), 0 0 34px rgba(255, 77, 61, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.07);
}
.qs-card::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: -80%;
  width: 45%;
  background: linear-gradient(105deg, transparent, rgba(255, 255, 255, 0.09), rgba(255, 255, 255, 0.02), transparent);
  transform: skewX(-18deg);
  pointer-events: none;
  transition: left 0.6s var(--q-ease);
}
.qs-card:hover::after { left: 130%; }
.qs-card--selected {
  border-color: rgba(255, 77, 61, 0.65);
  background: linear-gradient(160deg, rgba(30, 24, 42, 0.85), rgba(14, 11, 31, 0.7));
  box-shadow: 0 0 30px rgba(255, 77, 61, 0.15);
}

/* ── Difficulty energy dots ── */
.qs-difficulty {
  position: relative;
  padding-left: 17px;
}
.qs-difficulty::before {
  content: '';
  position: absolute;
  left: 6px;
  top: 50%;
  transform: translateY(-50%);
  width: 6px;
  height: 6px;
  border-radius: 50%;
}
.qs-difficulty--easy {
  color: #35E6A5;
  border-color: rgba(53, 230, 165, 0.32);
  background: rgba(53, 230, 165, 0.08);
}
.qs-difficulty--easy::before { background: #35E6A5; box-shadow: 0 0 12px rgba(53, 230, 165, 0.8); }
.qs-difficulty--medium {
  color: #FFB547;
  border-color: rgba(255, 181, 71, 0.32);
  background: rgba(255, 181, 71, 0.08);
}
.qs-difficulty--medium::before { background: #FFB547; box-shadow: 0 0 12px rgba(255, 181, 71, 0.75); }
.qs-difficulty--hard {
  color: #FF5A76;
  border-color: rgba(255, 90, 118, 0.34);
  background: rgba(255, 90, 118, 0.08);
}
.qs-difficulty--hard::before { background: #FF5A76; box-shadow: 0 0 12px rgba(255, 46, 99, 0.8); }
.qs-difficulty--mixed {
  color: #FFC9A3;
  border-color: rgba(255, 138, 92, 0.36);
  background: linear-gradient(135deg, rgba(255, 77, 61, 0.14), rgba(255, 122, 69, 0.1));
}
.qs-difficulty--mixed::before {
  background: linear-gradient(135deg, #FF4D3D, #FF7A45);
  box-shadow: 0 0 10px rgba(255, 77, 61, 0.7);
}
.qs-option-view--correct { box-shadow: 0 0 18px rgba(53, 230, 165, 0.14); }

/* ── Detail hero identity (category ambient) ── */
.qs-detail-header {
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 16px;
  padding: 18px 24px 20px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 8px 32px rgba(0, 0, 0, 0.35);
}
.qs-detail-header::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  background: linear-gradient(180deg, rgba(5, 7, 13, 0.1), rgba(5, 7, 13, 0.38));
}
.qs-detail-header > * { position: relative; z-index: 1; }
.qs-detail-kicker { color: #FF7A45; text-shadow: 0 0 16px rgba(255, 122, 69, 0.5); }
.qs-detail-header h2 {
  font-size: 26px;
  font-weight: 750;
  letter-spacing: -0.02em;
  text-shadow: 0 2px 20px rgba(0, 0, 0, 0.4);
}

/* ── Question knowledge modules ── */
.qs-question-card {
  position: relative;
  overflow: hidden;
  border-radius: 14px;
  background: linear-gradient(160deg, rgba(14, 19, 36, 0.7), rgba(10, 13, 24, 0.5));
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
}
.qs-question-card h3 {
  position: relative;
  z-index: 1;
  padding-right: 46px;
}
.qs-question-head { position: relative; z-index: 1; }
.qs-question-actions { position: relative; z-index: 2; }
.qs-question-number {
  position: absolute;
  top: -2px;
  right: 10px;
  z-index: 0;
  font-size: 64px;
  font-weight: 900;
  line-height: 1;
  color: rgba(255, 77, 61, 0.07);
  letter-spacing: 0;
  pointer-events: none;
}

/* ── Command modal (fade + scale) ── */
.qs-modal-overlay {
  background: rgba(12, 15, 24, 0.72);
  backdrop-filter: blur(12px);
}
.qs-modal {
  border-radius: 18px;
  background: linear-gradient(170deg, rgba(17, 24, 42, 0.97), rgba(9, 12, 24, 0.96));
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 30px 90px rgba(0, 0, 0, 0.6), 0 0 60px rgba(255, 77, 61, 0.07);
  animation: qsModalIn 0.3s var(--q-ease);
}
@keyframes qsModalIn {
  from { opacity: 0; transform: translateY(10px) scale(0.965); }
  to { opacity: 1; transform: none; }
}
.qs-modal-header h2 {
  background: linear-gradient(92deg, #fff, #ffd9d0 60%, #FF7A45);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

/* ── Micro-interactions ── */
.qs-btn { border-radius: 10px; transition: all 0.2s var(--q-ease); }
.qs-btn--primary:hover:not(:disabled) {
  filter: brightness(1.1);
  transform: translateY(-1px);
  box-shadow: 0 8px 24px rgba(255, 77, 61, 0.35);
}
.qs-btn--ghost:hover:not(:disabled) { transform: translateY(-1px); }
.qs-icon-btn { border-radius: 9px; transition: all 0.2s var(--q-ease); }
.qs-icon-btn:hover { transform: translateY(-1px); }

/* ── Practice Arena: progress bar living ── */
.qs-practice-bar div {
  background: linear-gradient(90deg, #FF2E63, #FF4D3D, #FF8A4D);
  box-shadow: 0 0 12px rgba(255, 77, 61, 0.7);
  position: relative;
  overflow: hidden;
}
.qs-practice-bar div::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  width: 60%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.55), transparent);
  animation: qsBarSweep 2.2s linear infinite;
}
@keyframes qsBarSweep {
  from { transform: translateX(-100%); }
  to { transform: translateX(230%); }
}
.qs-live-stats {
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 12px;
  padding: 8px 14px;
  backdrop-filter: blur(8px);
}
.qs-stat-pop { display: inline-block; animation: qsStatPop 0.4s var(--q-ease); }
@keyframes qsStatPop {
  0% { transform: scale(1); }
  40% { transform: scale(1.25); }
  100% { transform: scale(1); }
}

/* ── 3D flip (rotateY) + arena faces ── */
.qs-flashcard-scene { perspective: 1400px; }
.qs-flashcard-inner { transform-style: preserve-3d; }
.qs-flashcard-scene.flipped .qs-flashcard-inner { transform: rotateY(180deg); }
.qs-flashcard-face { border-radius: 28px; }
.qs-flashcard-front {
  background: radial-gradient(120% 160% at 18% 0%, rgba(255, 77, 61, 0.16), rgba(16, 23, 41, 0.2) 46%, #0d1220 78%) !important;
  border-color: rgba(255, 77, 61, 0.28);
}
.qs-flashcard-back {
  transform: rotateY(180deg);
  background: radial-gradient(120% 150% at 15% 0%, rgba(53, 230, 165, 0.1), rgba(10, 17, 30, 0.4) 45%, #0b1424 80%) !important;
  border-color: rgba(53, 230, 165, 0.28);
}
.qs-flashcard-scene.flipped .qs-flashcard-back { animation: qsAnswerPulse 1.4s ease-out; }
@keyframes qsAnswerPulse {
  0% { text-shadow: none; }
  30% { text-shadow: 0 0 34px rgba(53, 230, 165, 0.9); }
  100% { text-shadow: 0 0 20px rgba(53, 230, 165, 0.2); }
}
.qs-practice-full { position: relative; }
.qs-practice-full::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  border-radius: 16px;
  background: radial-gradient(circle at 50% 25%, rgba(255, 77, 61, 0.08), transparent 60%);
}

/* ── Know / Don't Know flash ── */
.qs-flash--known { animation: qsFlashKnown 0.3s ease; }
.qs-flash--unknown { animation: qsFlashUnknown 0.3s ease; }
@keyframes qsFlashKnown {
  0% { box-shadow: 0 0 0 rgba(53, 230, 165, 0); }
  30% { box-shadow: 0 0 60px rgba(53, 230, 165, 0.5); }
  100% { box-shadow: 0 0 0 rgba(53, 230, 165, 0); }
}
@keyframes qsFlashUnknown {
  0% { transform: translateX(0); }
  20% { transform: translateX(-9px); }
  40% { transform: translateX(8px); }
  60% { transform: translateX(-6px); }
  80% { transform: translateX(4px); }
  100% { transform: translateX(0); }
}

/* ── Cinematic results ── */
.qs-results { padding: 40px 20px 48px; }
.qs-results-icon {
  font-size: 76px;
  color: rgba(255, 77, 61, 0.85);
  filter: drop-shadow(0 0 30px rgba(255, 77, 61, 0.5));
  animation: qsResultPop 0.8s var(--q-ease) both;
}
@keyframes qsResultPop {
  0% { transform: scale(0.4); opacity: 0; }
  60% { transform: scale(1.15); }
  100% { transform: scale(1); opacity: 1; }
}
.qs-results-title {
  font-size: 30px;
  font-weight: 800;
  letter-spacing: -0.02em;
  text-transform: uppercase;
  background: linear-gradient(92deg, #fff, #ffd9d0 60%, #FF7A45);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: qsFadeUp 0.7s var(--q-ease) 0.15s both;
}
.qs-results-stats { gap: 14px; }
.qs-stat-card {
  min-width: 140px;
  padding: 20px 16px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.1);
  animation: qsFadeUp 0.7s var(--q-ease) both;
}
.qs-stat-card:nth-child(2) { animation-delay: 0.25s; }
.qs-stat-card:nth-child(3) { animation-delay: 0.4s; }
.qs-stat-card--correct { border-color: rgba(53, 230, 165, 0.3); background: rgba(53, 230, 165, 0.06); }
.qs-stat-card--wrong { border-color: rgba(255, 77, 61, 0.3); background: rgba(255, 46, 99, 0.06); }
.qs-stat-value {
  font-size: 44px;
  font-weight: 900;
  color: #fff;
  display: block;
}
.qs-stat-card--correct .qs-stat-value { color: #35E6A5; text-shadow: 0 0 24px rgba(53, 230, 165, 0.4); }
.qs-stat-card--wrong .qs-stat-value { color: #FF5A76; text-shadow: 0 0 24px rgba(255, 46, 99, 0.4); }
.qs-stat-label {
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: rgba(255, 255, 255, 0.45);
  margin-top: 4px;
  display: block;
}
@keyframes qsFadeUp {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: none; }
}
.qs-results .qs-btn { animation: qsFadeUp 0.6s var(--q-ease) 0.5s both; }

/* ═══════════ v2.1 — breathing room + hierarchy (UI review) ═══════════ */
.qs-page { gap: 16px; }
.qs-header,
.qs-pane-header { padding-bottom: 14px; }
.qs-header h1 {
  font-size: 24px;
  font-weight: 750;
  letter-spacing: -0.02em;
  text-transform: none;
}
.qs-pane-header h2 { font-size: 20px; }
.qs-header p { margin-top: 6px; }

/* Tabs */
.qs-tabs { padding: 6px; }
.qs-tabs button { padding: 10px 18px; border-radius: 10px; }
.qs-tabs button.active {
  background: linear-gradient(135deg, rgba(255, 77, 61, 0.3), rgba(255, 122, 69, 0.12));
  box-shadow: 0 0 34px rgba(255, 77, 61, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

/* Left library */
.qs-list-pane { padding: 18px; gap: 14px; }
.qs-pane-head,
.qs-toolbar { flex-shrink: 0; }
.qs-card-list {
  flex: 1 1 0%;
  min-height: 0;
  overflow-y: auto;
  gap: 12px;
}
.qs-card {
  padding: 13px 15px;
  flex-shrink: 0;
  min-height: 0;
}
.qs-card h3 { font-size: 15px; font-weight: 700; }
.qs-card p { line-height: 1.5; }
.qs-card-meta { margin-top: 12px; }
.qs-card-foot {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}
.qs-avatar {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 800;
  color: #fff;
  background: linear-gradient(135deg, #8B5CF6, #6366F1);
  box-shadow: 0 0 12px rgba(139, 92, 246, 0.4);
  text-transform: uppercase;
}
.qs-creator { font-size: 12px; font-weight: 700; color: rgba(255, 255, 255, 0.62); }
.qs-card-actions {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}
.qs-category-pill {
  color: #C4B5FD;
  background: rgba(139, 92, 246, 0.14);
  border-color: rgba(139, 92, 246, 0.3);
}

/* Detail: breathing room + stat chips */
.qs-detail-pane { padding: 24px; }
.qs-detail-header { padding: 26px 28px; margin-bottom: 20px; }
.qs-detail-meta span:not(.qs-difficulty):not(.qs-status) {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.62);
}

/* Questions: refined number + aligned options + collapsible explain */
.qs-question-list { gap: 14px; }
.qs-question-card { padding: 16px 18px; }
.qs-question-card h3 { padding-right: 0; }
.qs-question-head { margin-bottom: 12px; }
.qs-question-number {
  position: static;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgba(255, 77, 61, 0.62);
  margin-bottom: 5px;
}
.qs-option-list { gap: 10px; }
.qs-option-view {
  padding: 10px 12px;
  border-radius: 10px;
  border-color: rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.03);
}
.qs-option-view--correct {
  border-color: rgba(53, 230, 165, 0.38);
  background: linear-gradient(135deg, rgba(53, 230, 165, 0.13), rgba(53, 230, 165, 0.04));
  box-shadow: 0 0 18px rgba(53, 230, 165, 0.08);
}
.qs-option-view--correct p { color: #B5F7D6; }
.qs-explanation {
  margin-top: 14px;
  border: 1px solid rgba(255, 77, 61, 0.18);
  border-left: 2px solid rgba(255, 77, 61, 0.6);
  border-radius: 10px;
  background: rgba(255, 77, 61, 0.05);
  padding: 10px 14px;
}
.qs-explanation summary {
  cursor: pointer;
  list-style: none;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(255, 180, 150, 0.9);
  user-select: none;
}
.qs-explanation summary::-webkit-details-marker { display: none; }
.qs-explanation summary .material-symbols-outlined { font-size: 15px; }
.qs-explanation[open] summary { color: #ff9d7a; }
.qs-explanation p {
  margin-top: 10px;
  font-size: 13px;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.6);
  border: none;
  padding: 0;
}

/* Infinite scroll indicator */
.qs-loading-more {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 6px 0 2px;
  font-size: 12px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.4);
}
.qs-pulse-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #FF4D3D;
  box-shadow: 0 0 10px rgba(255, 77, 61, 0.8);
  animation: qsPulse 1.2s ease-in-out infinite;
}

/* ============ v2.2 full-screen grid ============ */
.qs-browse {
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex: 1;
  min-height: 0;
}
.qs-browse .qs-toolbar {
  display: grid;
  grid-template-columns: minmax(240px, 420px) 220px auto;
  gap: 10px;
  align-items: center;
}
.qs-browse .qs-count {
  font-size: 12px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.42);
  white-space: nowrap;
  text-align: right;
}
.qs-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 14px;
  overflow-y: auto;
  padding: 2px 4px 6px;
  align-content: start;
}
.qs-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex-shrink: 0;
  background: linear-gradient(170deg, rgba(18, 18, 18, 0.9), rgba(13, 13, 13, 0.95));
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 16px;
  overflow: hidden;
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.25s ease, box-shadow 0.25s ease;
}
.qs-card:hover {
  transform: translateY(-4px);
  border-color: rgba(255, 77, 61, 0.45);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 77, 61, 0.12);
}
.qs-card-art {
  position: relative;
  height: 84px;
  margin: 10px 10px 0;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  isolation: isolate;
}
.qs-card-art-overlay {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(80% 120% at 20% 0%, rgba(255, 255, 255, 0.22), transparent 55%),
    linear-gradient(180deg, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.28));
  z-index: -1;
}
.qs-art-rings {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 34px;
  z-index: -1;
}
.qs-art-rings span {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.28);
  opacity: 0.7;
}
.qs-art-rings span:nth-child(2) {
  width: 30px;
  height: 30px;
  border-color: rgba(255, 255, 255, 0.45);
}
.qs-card-play {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.38);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.25);
  color: #ffffff;
  cursor: pointer;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), background 0.22s ease, box-shadow 0.22s ease;
  margin-left: auto;
  margin-right: 14px;
}
.qs-card-play .material-symbols-outlined { font-size: 24px; }
.qs-card-play:hover {
  transform: scale(1.12);
  background: rgba(255, 77, 61, 0.92);
  box-shadow: 0 0 26px rgba(255, 77, 61, 0.55);
}
.qs-status-pill {
  position: absolute;
  top: 8px;
  left: 8px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}
.qs-status-pill.qs-status--public {
  color: #4ade80;
  background: rgba(34, 197, 94, 0.16);
  border: 1px solid rgba(74, 222, 128, 0.4);
}
.qs-status-pill.qs-status--private {
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(251, 191, 36, 0.4);
}
.qs-status-pill .material-symbols-outlined { font-size: 12px; }
.qs-art-cat {
  position: absolute;
  bottom: 8px;
  left: 10px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.85);
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
}
.qs-card-body {
  padding: 12px 16px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  min-height: 0;
}
.qs-card-body h3 {
  font-size: 15px;
  font-weight: 500;
  color: #ffffff;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.qs-card-body p {
  font-size: 13px;
  font-weight: 400;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.5);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 39px;
}
.qs-card-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 2px;
}
.qs-card-foot {
  margin-top: auto;
  padding-top: 10px;
  display: flex;
  align-items: center;
  gap: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}
.qs-card-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 14px 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}
.qs-card-actions button {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 7px 10px;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.75);
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid transparent;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}
.qs-card-actions button:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
  border-color: rgba(255, 255, 255, 0.14);
}
.qs-card-actions button.qs-danger-link {
  color: rgba(255, 120, 108, 0.85);
}
.qs-card-actions button.qs-danger-link:hover {
  color: #ff8a7c;
  background: rgba(255, 77, 61, 0.12);
  border-color: rgba(255, 77, 61, 0.35);
}
.qs-card-actions .material-symbols-outlined { font-size: 16px; }

/* Manage modal */
.qs-manage-modal {
  max-height: 88vh;
}
.qs-manage-header h2 { font-size: 20px; }
.qs-manage-sub {
  margin-top: 4px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.45);
}
.qs-manage-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 20px 0;
  flex-wrap: wrap;
}
.qs-manage-actions-left {
  display: flex;
  align-items: center;
  gap: 8px;
}
.qs-manage-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 20px 20px;
}

/* Practice page shell */
.qs-page--practice {
  padding-top: 8px;
}
.qs-practice-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}
.qs-practice-bar-label {
  font-size: 14px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.65);
}

@media (max-width: 768px) {
  .qs-browse .qs-toolbar {
    grid-template-columns: 1fr;
  }
  .qs-browse .qs-count {
    text-align: left;
  }
  .qs-manage-actions {
    flex-direction: column;
    align-items: stretch;
  }
}

/* Theme sync overrides (drop navy tint, adopt app dark palette) */
.qs-full-pane,
.qs-detail-pane {
  background:
    radial-gradient(120% 160% at 15% 0%, rgba(255, 77, 61, 0.06), transparent 50%),
    rgba(15, 15, 15, 0.92) !important;
  border: 1px solid rgba(255, 255, 255, 0.09) !important;
}
.qs-modal,
.qs-form {
  background-color: #141414 !important;
}
.qs-toolbar select option,
.qs-form select option {
  background-color: #111111;
  color: #e5e5e5;
}

/* ============ v2.3 sync with /home (app-wide fonts + type scale) ============ */
.qs-page,
.qs-page input,
.qs-page select,
.qs-page textarea,
.qs-page button {
  font-family: 'Plus Jakarta Sans', sans-serif;
}
.qs-page h1,
.qs-page h2,
.qs-page h3,
.qs-pane-title,
.qs-btn,
.qs-tabs button,
.qs-card-actions button,
.qs-manage-link,
.qs-art-cat,
.qs-status-pill {
  font-family: 'Space Grotesk', sans-serif;
}
.qs-header h1 {
  font-size: 30px;
  font-weight: 700;
  letter-spacing: -0.01em;
  text-transform: none;
  background: none;
  -webkit-background-clip: initial;
  background-clip: initial;
  color: #ffffff;
}
.qs-header p {
  font-size: 13.5px;
  color: rgba(255, 255, 255, 0.5);
}
.qs-header h1::after {
  content: '';
  display: block;
  width: 42px;
  height: 3px;
  margin-top: 10px;
  border-radius: 99px;
  background: linear-gradient(90deg, #FF4D3D, #FF8A5E);
  box-shadow: 0 0 14px rgba(255, 77, 61, 0.6);
}
.qs-avatar {
  background: linear-gradient(135deg, #FF4D3D, #FF8A5E) !important;
  box-shadow: 0 0 12px rgba(255, 77, 61, 0.4) !important;
}
.qs-tabs,
.qs-tabs button {
  font-family: 'Space Grotesk', sans-serif;
}

/* ============ v2.4 cards + controls match /home palette ============ */
.qs-grid .qs-card {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 16px;
  backdrop-filter: blur(16px);
  box-shadow: none;
}
.qs-grid .qs-card::after { display: none; }
.qs-grid .qs-card:hover {
  transform: translateY(-6px);
  border-color: rgba(255, 77, 61, 0.4);
  background: rgba(255, 255, 255, 0.05);
  box-shadow: 0 20px 44px rgba(255, 77, 61, 0.15);
}
.qs-card-art {
  height: 108px;
  margin: 12px 12px 0;
  border-radius: 14px;
}
.qs-card-art .qs-card-play {
  width: 50px;
  height: 50px;
}
.qs-card-body h3 { color: #ffffff; }
.qs-card-body p { color: rgba(255, 255, 255, 0.5); }
.qs-card-meta .qs-difficulty--easy {
  color: #22C55E;
  background: rgba(34, 197, 94, 0.08);
  border-color: rgba(74, 222, 128, 0.3);
}
.qs-card-meta .qs-difficulty--easy::before {
  background: #22C55E;
  box-shadow: 0 0 10px rgba(34, 197, 94, 0.6);
}
.qs-card-meta .qs-difficulty--medium {
  color: #FBBF24;
  background: rgba(251, 191, 36, 0.08);
  border-color: rgba(251, 191, 36, 0.3);
}
.qs-card-meta .qs-difficulty--medium::before {
  background: #FBBF24;
  box-shadow: 0 0 10px rgba(251, 191, 36, 0.6);
}
.qs-card-meta .qs-difficulty--hard {
  color: #F87171;
  background: rgba(248, 113, 113, 0.08);
  border-color: rgba(248, 113, 113, 0.3);
}
.qs-card-meta .qs-difficulty--hard::before {
  background: #F87171;
  box-shadow: 0 0 10px rgba(248, 113, 113, 0.6);
}
.qs-card-meta .qs-difficulty--mixed {
  color: #FFB4A6;
  background: linear-gradient(135deg, rgba(255, 77, 61, 0.16), rgba(255, 122, 69, 0.1));
}
.qs-browse .qs-search input {
  background: #161616;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 999px;
  color: #ffffff;
  padding: 9px 14px 9px 38px;
}
.qs-browse .qs-search input::placeholder { color: rgba(255, 255, 255, 0.35); }
.qs-browse .qs-search input:focus {
  border-color: rgba(255, 77, 61, 0.6);
  box-shadow: 0 0 0 1px rgba(255, 77, 61, 0.4), 0 0 15px rgba(255, 77, 61, 0.2);
}
.qs-browse .qs-toolbar select {
  background: #161616;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 999px;
  color: #e5e5e5;
  padding: 9px 12px;
}
.qs-browse .qs-toolbar select:focus {
  border-color: rgba(255, 77, 61, 0.6);
  outline: none;
}
.qs-browse .qs-toolbar select option { background: #161616; color: #ffffff; }
.qs-browse .qs-card-actions button {
  background: rgba(255, 255, 255, 0.05);
  color: rgba(255, 255, 255, 0.7);
}
.qs-browse .qs-card-actions button:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
}

/* ============ v2.5 page background matches /home exactly ============ */
.qs-page {
  background: transparent;
}
.qs-ambient {
  display: none;
}

/* ============ v2.6 clean card layout (art band + compact play) ============ */
.qs-card-art {
  height: 56px;
  margin: 12px 12px 0;
  border-radius: 12px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 10px;
}
.qs-art-icon {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.28);
  color: #ffffff;
}
.qs-art-icon .material-symbols-outlined {
  font-size: 18px;
  font-variation-settings: 'FILL' 1;
}
.qs-art-cat {
  position: static;
  flex: 1;
  min-width: 0;
  text-align: left;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.85);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.qs-card-art .qs-status-pill {
  position: static;
  flex-shrink: 0;
}
.qs-card-play {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  margin: 0 0 0 auto;
  background: linear-gradient(135deg, #FF4D3D, #FF6B3D);
  border: 1px solid rgba(255, 255, 255, 0.25);
  box-shadow: 0 4px 14px rgba(255, 77, 61, 0.35);
}
.qs-card-play:hover {
  transform: scale(1.1);
  background: linear-gradient(135deg, #FF5A45, #FF7A45);
  box-shadow: 0 6px 22px rgba(255, 77, 61, 0.55);
}
.qs-card-foot {
  padding-top: 10px;
  margin-top: auto;
}
.qs-card-foot .qs-creator {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
`;export{at as default};
