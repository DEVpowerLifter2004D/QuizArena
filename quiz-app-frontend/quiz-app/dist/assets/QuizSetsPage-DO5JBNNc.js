import{b as z,a as Ee,r as p,j as e,A as Ae}from"./index-CPiYaD6p.js";const Le=s=>Object.fromEntries(Object.entries(s).filter(([,t])=>t!=null&&t!=="")),N={getPublicQuizSets:async()=>{const{data:s}=await z.get("/api/QuizSets/public");return s},getPublicQuizSetsCursor:async(s,t=20)=>{const{data:r}=await z.get("/api/QuizSets/public/cursor",{params:{cursor:s,limit:t}});return r},getMyQuizSets:async()=>{const{data:s}=await z.get("/api/QuizSets/my");return s},getMyQuizSetsCursor:async(s,t=20)=>{const{data:r}=await z.get("/api/QuizSets/my/cursor",{params:{cursor:s,limit:t}});return r},getQuizSetDetail:async s=>{const{data:t}=await z.get(`/api/QuizSets/${s}`);return{...t,questions:t.questions??[]}},getQuizSetQuestionsCursor:async(s,t,r=20)=>{const{data:i}=await z.get(`/api/QuizSets/${s}/questions/cursor`,{params:{cursor:t,limit:r}});return i},getPracticeQuestions:async s=>{const{data:t}=await z.get(`/api/QuizSets/${s}/practice`);return t},createQuizSet:async s=>{const{data:t}=await z.post("/api/QuizSets",s);return t},updateQuizSet:async(s,t)=>{const{data:r}=await z.patch(`/api/QuizSets/${s}`,t);return r},deleteQuizSet:async s=>{await z.delete(`/api/QuizSets/${s}`)},addQuestionToQuizSet:async(s,t)=>{const{data:r}=await z.post(`/api/QuizSets/${s}/questions`,t);return r},getCategories:async()=>{const{data:s}=await z.get("/api/Questions/categories");return s},getQuestions:async()=>{const{data:s}=await z.get("/api/Questions");return s.items??s},createQuestion:async s=>{const{data:t}=await z.post("/api/Questions",s);return t},updateQuestion:async(s,t)=>{const{data:r}=await z.put(`/api/Questions/${s}`,t);return r},deleteQuestion:async s=>{await z.delete(`/api/Questions/${s}`)},getRandomQuestions:async s=>{const{data:t}=await z.get("/api/Questions/random",{params:Le({categoryId:s.categoryId,difficulty:s.difficulty,count:s.count??5})});return t}},ne="ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""),Re=[{value:"MultipleChoice",label:"Single Choice"},{value:"MultipleCorrect",label:"Multiple Choice"},{value:"TrueFalse",label:"True / False"}],ae=[{value:1,label:"Easy"},{value:2,label:"Medium"},{value:3,label:"Hard"}],$e={title:"",description:"",categoryId:null,isPublic:!1},L=(s,t="",r=!1)=>({key:ne[s]??String(s+1),text:t,isCorrect:r,displayOrder:s+1}),we=(s=null,t=null)=>({questionText:"",imageUrl:"",explanationText:"",categoryId:s,quizSetId:t,difficulty:1,questionType:"MultipleChoice",options:[L(0,"",!0),L(1),L(2),L(3)]}),te=s=>s.totalQuestions??s.questionCount??0,le=s=>{var t;return s.categoryName??((t=s.category)==null?void 0:t.name)??"No category"},oe=s=>{var t;return s.creatorUsername??((t=s.creator)==null?void 0:t.username)??"Unknown"},ve=s=>s.difficultyLabel??Oe("questions"in s?s.questions:[]),Oe=(s=[])=>{if(!s.length)return"Mixed";const t=s.reduce((r,i)=>r+(i.difficulty||1),0)/s.length;return t<1.5?"Easy":t<2.5?"Medium":"Hard"},re=s=>{const t=s.trim();return t.length?t:null},ee=s=>s.map((t,r)=>({...t,key:ne[r]??String(r+1),displayOrder:r+1})),ye=(s,t)=>{if(!t)return!1;const r=t.trim().toLowerCase();return s.key.toLowerCase()===r||s.text.trim().toLowerCase()===r},Ne=s=>{var r;return(r=s.options)!=null&&r.length?ee([...s.options].sort((i,u)=>(i.displayOrder||0)-(u.displayOrder||0)).map((i,u)=>({...i,key:i.key||ne[u],isCorrect:!!i.isCorrect||ye(i,s.correctAnswer),displayOrder:i.displayOrder||u+1}))):[s.optionA,s.optionB,s.optionC,s.optionD].map((i,u)=>L(u,i??"",!1)).filter(i=>i.text.trim().length>0).map(i=>({...i,isCorrect:ye(i,s.correctAnswer)}))},Be=(s,t=null,r=null)=>{const i=Ne(s),h=i.some(d=>d.isCorrect)?i:i.map((d,x)=>({...d,isCorrect:x===0}));return{id:s.id,questionText:s.questionText??"",imageUrl:s.imageUrl??"",explanationText:s.explanationText??"",categoryId:s.categoryId??t,quizSetId:s.quizSetId??r,difficulty:s.difficulty||1,questionType:s.questionType||"MultipleChoice",options:h.length?ee(h):we(t,r).options}},_e=(s,t)=>{var u,h,d,x;const r=ee(s.options).map(f=>({...f,text:f.text.trim(),imageUrl:f.imageUrl??null})).filter(f=>f.text.length>0),i=r.find(f=>f.isCorrect)??r[0];return{id:s.id,categoryId:s.categoryId,quizSetId:t??s.quizSetId,questionText:s.questionText.trim(),imageUrl:re(s.imageUrl),explanationText:re(s.explanationText),difficulty:s.difficulty,questionType:s.questionType,options:r,optionA:((u=r[0])==null?void 0:u.text)??"",optionB:((h=r[1])==null?void 0:h.text)??"",optionC:((d=r[2])==null?void 0:d.text)??"",optionD:((x=r[3])==null?void 0:x.text)??"",correctAnswer:(i==null?void 0:i.text)??""}},Ue=s=>{const t=s.options.filter(h=>h.text.trim().length>0),r=t.filter(h=>h.isCorrect).length,i=t.map(h=>h.text.trim().toLowerCase()),u=i.length!==new Set(i).size;return s.questionText.trim()?t.length<2?"Add at least two options.":s.options.some(h=>!h.text.trim())?"Remove empty options or fill them in.":u?"Duplicate options are not allowed.":s.questionType==="TrueFalse"&&r!==1?"Select exactly one correct answer.":s.questionType==="MultipleCorrect"&&r<1?"Choose at least one correct option.":s.questionType==="MultipleChoice"&&r!==1?"Select exactly one correct answer.":null:"Question text is required."},Y=s=>{var i;const t=s,r=(i=t.response)==null?void 0:i.data;return typeof r=="string"?r:r!=null&&r.message?r.message:r!=null&&r.title?r.title:r!=null&&r.errors?Object.values(r.errors).flat().join(" "):t.message??"Something went wrong."};function ce({difficulty:s}){return e.jsx("span",{className:`qs-difficulty qs-difficulty--${s.toLowerCase()}`,children:s})}function de({isPublic:s}){return e.jsxs("span",{className:`qs-status ${s?"qs-status--public":"qs-status--private"}`,children:[e.jsx("span",{className:"material-symbols-outlined",children:s?"public":"lock"}),s?"Public":"Private"]})}function We({quizSet:s,selected:t,canManage:r,onSelect:i,onEdit:u,onDelete:h,onAddQuestion:d}){const x=(f,l)=>{f.stopPropagation(),l()};return e.jsxs("article",{className:`qs-card ${t?"qs-card--selected":""}`,onClick:i,children:[e.jsxs("div",{className:"qs-card-top",children:[e.jsx("span",{className:"qs-category-pill",children:le(s)}),e.jsx(de,{isPublic:s.isPublic})]}),e.jsx("h3",{children:s.title}),e.jsx("p",{children:s.description||"No description yet."}),e.jsxs("div",{className:"qs-card-meta",children:[e.jsxs("span",{children:[e.jsx("span",{className:"material-symbols-outlined",children:"quiz"}),te(s)," questions"]}),e.jsxs("span",{children:[e.jsx("span",{className:"material-symbols-outlined",children:"person"}),oe(s)]}),e.jsx(ce,{difficulty:ve(s)})]}),r&&e.jsxs("div",{className:"qs-card-actions",children:[e.jsxs("button",{type:"button",onClick:f=>x(f,d),children:[e.jsx("span",{className:"material-symbols-outlined",children:"add"}),"Add"]}),e.jsxs("button",{type:"button",onClick:f=>x(f,u),children:[e.jsx("span",{className:"material-symbols-outlined",children:"edit"}),"Edit"]}),e.jsxs("button",{type:"button",className:"qs-danger-link",onClick:f=>x(f,h),children:[e.jsx("span",{className:"material-symbols-outlined",children:"delete"}),"Delete"]})]})]})}function Ke({title:s,categories:t,initialValue:r,isSaving:i,onClose:u,onSubmit:h}){const[d,x]=p.useState(r),[f,l]=p.useState(""),I=async y=>{if(y.preventDefault(),!d.title.trim()){l("Title is required.");return}l(""),await h(d)};return e.jsx("div",{className:"qs-modal-overlay",role:"dialog","aria-modal":"true",children:e.jsxs("div",{className:"qs-modal",children:[e.jsxs("div",{className:"qs-modal-header",children:[e.jsx("h2",{children:s}),e.jsx("button",{type:"button",className:"qs-icon-btn",onClick:u,"aria-label":"Close",children:e.jsx("span",{className:"material-symbols-outlined",children:"close"})})]}),e.jsxs("form",{className:"qs-form",onSubmit:I,children:[f&&e.jsx("div",{className:"qs-form-error",children:f}),e.jsxs("label",{children:[e.jsx("span",{children:"Title"}),e.jsx("input",{value:d.title,onChange:y=>x(k=>({...k,title:y.target.value})),maxLength:100,disabled:i,autoFocus:!0})]}),e.jsxs("label",{children:[e.jsx("span",{children:"Description"}),e.jsx("textarea",{value:d.description,onChange:y=>x(k=>({...k,description:y.target.value})),rows:3,disabled:i})]}),e.jsxs("div",{className:"qs-form-row",children:[e.jsxs("label",{children:[e.jsx("span",{children:"Category"}),e.jsxs("select",{value:d.categoryId??"",onChange:y=>x(k=>({...k,categoryId:y.target.value?Number(y.target.value):null})),disabled:i,children:[e.jsx("option",{value:"",children:"No category"}),t.map(y=>e.jsx("option",{value:y.id,children:y.name},y.id))]})]}),e.jsxs("label",{className:"qs-check-label",children:[e.jsx("input",{type:"checkbox",checked:d.isPublic,onChange:y=>x(k=>({...k,isPublic:y.target.checked})),disabled:i}),e.jsx("span",{children:"Public quiz set"})]})]}),e.jsxs("div",{className:"qs-modal-actions",children:[e.jsx("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:u,disabled:i,children:"Cancel"}),e.jsx("button",{type:"submit",className:"qs-btn qs-btn--primary",disabled:i,children:i?"Saving...":"Save"})]})]})]})})}function He({title:s,categories:t,initialValue:r,isSaving:i,onClose:u,onSubmit:h}){const[d,x]=p.useState(r),[f,l]=p.useState(""),[I,y]=p.useState({}),[k,S]=p.useState(""),[A,C]=p.useState(!1),q=p.useRef([]);d.questionType;const M=d.questionType==="MultipleCorrect",Q=d.questionType==="TrueFalse",P=2,_=n=>{if(n==="TrueFalse"){x(c=>({...c,questionType:n,options:[L(0,"True",!0),L(1,"False",!1)]}));return}x(c=>{const g=c.options.length>=2?c.options:[L(0,"",!0),L(1)];return{...c,questionType:n,options:ee(g)}})},R=(n,c)=>{x(g=>({...g,options:g.options.map((m,j)=>j===n?{...m,text:c}:m)})),y(g=>{const m={...g};return delete m[n],m})},K=n=>{x(c=>({...c,options:c.options.map((g,m)=>({...g,isCorrect:M?m===n?!g.isCorrect:g.isCorrect:m===n}))}))},$=()=>{x(n=>({...n,options:[...n.options,L(n.options.length)]}))},U=n=>{x(c=>{if(c.options.length<=P)return c;const g=c.options.filter((j,v)=>v!==n),m=g.some(j=>j.isCorrect);return{...c,options:ee(g).map((j,v)=>({...j,isCorrect:m?j.isCorrect:v===0}))}})},O=(n,c)=>{n.key==="Enter"&&!n.shiftKey&&(n.preventDefault(),!Q&&d.options.length<10&&($(),setTimeout(()=>{var g;return(g=q.current[d.options.length])==null?void 0:g.focus()},0))),n.key==="Backspace"&&!d.options[c].text&&d.options.length>P&&(U(c),setTimeout(()=>{var m;const g=Math.min(c,d.options.length-2);(m=q.current[g])==null||m.focus()},0))},B=()=>{const n=k.split(`
`).map(g=>g.trim()).filter(Boolean);if(n.length<2)return;const c=n.map((g,m)=>L(m,g,!1));x(g=>({...g,options:c})),C(!1),S("")},F=async n=>{n.preventDefault();const c=Ue(d);if(c){l(c);return}l(""),await h(d)};return e.jsx("div",{className:"qs-modal-overlay",role:"dialog","aria-modal":"true",children:e.jsxs("div",{className:"qs-modal qs-modal--wide",children:[e.jsxs("div",{className:"qs-modal-header",children:[e.jsx("h2",{children:s}),e.jsx("button",{type:"button",className:"qs-icon-btn",onClick:u,"aria-label":"Close",children:e.jsx("span",{className:"material-symbols-outlined",children:"close"})})]}),e.jsxs("form",{className:"qs-form",onSubmit:F,children:[f&&e.jsx("div",{className:"qs-form-error",children:f}),e.jsxs("label",{children:[e.jsx("span",{children:"Question text"}),e.jsx("textarea",{value:d.questionText,onChange:n=>x(c=>({...c,questionText:n.target.value})),rows:2,maxLength:1e3,disabled:i,autoFocus:!0})]}),e.jsxs("div",{className:"qs-form-row qs-form-row--thirds",children:[e.jsxs("label",{children:[e.jsx("span",{children:"Category"}),e.jsxs("select",{value:d.categoryId??"",onChange:n=>x(c=>({...c,categoryId:n.target.value?Number(n.target.value):null})),disabled:i,children:[e.jsx("option",{value:"",children:"No category"}),t.map(n=>e.jsx("option",{value:n.id,children:n.name},n.id))]})]}),e.jsxs("label",{children:[e.jsx("span",{children:"Difficulty"}),e.jsx("select",{value:d.difficulty,onChange:n=>x(c=>({...c,difficulty:Number(n.target.value)})),disabled:i,children:ae.map(n=>e.jsx("option",{value:n.value,children:n.label},n.value))})]}),e.jsxs("label",{children:[e.jsx("span",{children:"Question type"}),e.jsx("select",{value:d.questionType,onChange:n=>_(n.target.value),disabled:i,children:Re.map(n=>e.jsx("option",{value:n.value,children:n.label},n.value))})]})]}),e.jsxs("div",{className:"qs-form-row",children:[e.jsxs("label",{children:[e.jsx("span",{children:"Image URL"}),e.jsx("input",{value:d.imageUrl,onChange:n=>x(c=>({...c,imageUrl:n.target.value})),disabled:i})]}),e.jsxs("label",{children:[e.jsx("span",{children:"Explanation"}),e.jsx("input",{value:d.explanationText,onChange:n=>x(c=>({...c,explanationText:n.target.value})),disabled:i})]})]}),e.jsxs("div",{className:"qs-options-editor",children:[e.jsxs("div",{className:"qs-options-header",children:[e.jsx("span",{children:"Options"}),e.jsxs("div",{style:{display:"flex",gap:6},children:[!Q&&e.jsxs("button",{type:"button",className:"qs-small-btn",onClick:()=>C(!0),disabled:i,children:[e.jsx("span",{className:"material-symbols-outlined",children:"playlist_add"}),"Bulk Add"]}),!Q&&d.options.length<10&&e.jsxs("button",{type:"button",className:"qs-small-btn",onClick:$,disabled:i,children:[e.jsx("span",{className:"material-symbols-outlined",children:"add"}),"Add option"]})]})]}),e.jsx("div",{className:"qs-option-rows",children:d.options.map((n,c)=>e.jsxs("div",{className:"qs-option-row qs-option-row--new",children:[e.jsxs("label",{className:`qs-option-select ${n.isCorrect?"qs-option-select--active":""}`,children:[e.jsx("input",{type:M?"checkbox":"radio",name:"correct-option",checked:n.isCorrect,onChange:()=>K(c),disabled:i}),e.jsx("span",{className:"material-symbols-outlined",children:M?n.isCorrect?"check_box":"check_box_outline_blank":n.isCorrect?"radio_button_checked":"radio_button_unchecked"})]}),e.jsx("span",{className:"qs-option-key",children:n.key}),e.jsx("input",{ref:g=>{q.current[c]=g},value:n.text,onChange:g=>R(c,g.target.value),onKeyDown:g=>O(g,c),placeholder:Q?"":`Option ${n.key}`,disabled:i||Q,className:I[c]?"qs-input--error":""}),!Q&&d.options.length>P&&e.jsx("button",{type:"button",className:"qs-icon-btn qs-icon-btn--danger",onClick:()=>U(c),disabled:i,"aria-label":`Remove option ${n.key}`,children:e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:16},children:"close"})}),Q&&e.jsx("div",{style:{width:34}})]},`${n.key}-${c}`))})]}),e.jsxs("div",{className:"qs-modal-actions",children:[e.jsx("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:u,disabled:i,children:"Cancel"}),e.jsx("button",{type:"submit",className:"qs-btn qs-btn--primary",disabled:i,children:i?"Saving...":"Save question"})]})]}),A&&e.jsx("div",{className:"qs-modal-overlay",role:"dialog","aria-modal":"true",style:{zIndex:300},children:e.jsxs("div",{className:"qs-modal",style:{maxWidth:420},children:[e.jsxs("div",{className:"qs-modal-header",children:[e.jsx("h2",{children:"Bulk Add Options"}),e.jsx("button",{type:"button",className:"qs-icon-btn",onClick:()=>C(!1),"aria-label":"Close",children:e.jsx("span",{className:"material-symbols-outlined",children:"close"})})]}),e.jsx("p",{style:{color:"rgba(255,255,255,0.45)",fontSize:12,marginBottom:8},children:"Paste each option on a new line:"}),e.jsx("textarea",{value:k,onChange:n=>S(n.target.value),rows:6,style:{width:"100%",background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.12)",borderRadius:8,color:"#fff",padding:10,outline:"none",fontSize:13,resize:"vertical"},placeholder:`Java
Python
HTML
CSS`,autoFocus:!0}),e.jsxs("div",{className:"qs-modal-actions",style:{marginTop:12},children:[e.jsx("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:()=>C(!1),children:"Cancel"}),e.jsxs("button",{type:"button",className:"qs-btn qs-btn--primary",onClick:B,children:[e.jsx("span",{className:"material-symbols-outlined",children:"check"}),"Confirm"]})]})]})})]})})}function Ye({questions:s,canManage:t,onEdit:r,onDelete:i}){return s.length?e.jsx("div",{className:"qs-question-list",children:s.map((u,h)=>{var f;const d=Ne(u),x=((f=ae.find(l=>l.value===u.difficulty))==null?void 0:f.label)??"Easy";return e.jsxs("article",{className:"qs-question-card",children:[e.jsxs("div",{className:"qs-question-head",children:[e.jsxs("div",{children:[e.jsxs("span",{className:"qs-question-number",children:["Question ",h+1]}),e.jsx("h3",{children:u.questionText})]}),e.jsxs("div",{className:"qs-question-actions",children:[e.jsx(ce,{difficulty:x}),t&&u.id&&e.jsxs(e.Fragment,{children:[e.jsx("button",{type:"button",className:"qs-icon-btn",onClick:()=>r==null?void 0:r(u),"aria-label":"Edit question",children:e.jsx("span",{className:"material-symbols-outlined",children:"edit"})}),e.jsx("button",{type:"button",className:"qs-icon-btn qs-icon-btn--danger",onClick:()=>i==null?void 0:i(u),"aria-label":"Delete question",children:e.jsx("span",{className:"material-symbols-outlined",children:"delete"})})]})]})]}),u.imageUrl&&e.jsx("img",{className:"qs-question-image",src:u.imageUrl,alt:""}),e.jsx("div",{className:"qs-option-list",children:d.map(l=>e.jsxs("div",{className:`qs-option-view ${l.isCorrect?"qs-option-view--correct":""}`,children:[e.jsxs("span",{children:[l.key,"."]}),e.jsx("p",{children:l.text}),l.isCorrect&&e.jsx("span",{className:"material-symbols-outlined",children:"check_circle"})]},`${u.id}-${l.key}`))}),u.explanationText&&e.jsx("p",{className:"qs-explanation",children:u.explanationText})]},u.id??`${u.questionText}-${h}`)})}):e.jsxs("div",{className:"qs-empty",children:[e.jsx("span",{className:"material-symbols-outlined",children:"quiz"}),e.jsx("p",{children:"No questions found."})]})}function es(){const{user:s}=Ee(a=>a.auth),[t,r]=p.useState("public"),[i,u]=p.useState([]),[h,d]=p.useState([]),[x,f]=p.useState([]),[l,I]=p.useState(null),[y,k]=p.useState([]),[S,A]=p.useState(""),[C,q]=p.useState("all"),[M,Q]=p.useState(null),P=(a,b)=>{if(!b.length){c("This quiz set has no questions.");return}const w=[...b].sort(()=>Math.random()-.5);Q({title:a.title,questions:w,initialIndex:0})},[_,R]=p.useState(!1),[K,$]=p.useState(!1),[U,O]=p.useState(!1),[B,F]=p.useState(!1),[n,c]=p.useState(""),[g,m]=p.useState(""),j=p.useRef({public:null,my:null,questions:null}),v=p.useRef({public:!0,my:!0,questions:!0}),V=p.useRef(null),[X,W]=p.useState(!1),[D,G]=p.useState(null),[E,H]=p.useState(null),o=p.useMemo(()=>je(i,S,C),[i,S,C]),T=p.useMemo(()=>je(h,S,C),[h,S,C]),pe=!!(l!=null&&l.creatorId&&(s!=null&&s.id)&&l.creatorId===s.id)||h.some(a=>a.id===(l==null?void 0:l.id)),ke=p.useMemo(()=>{const a=new Map;for(const b of i)b.id&&a.set(b.id,b);for(const b of h)b.id&&a.set(b.id,b);return Array.from(a.values())},[i,h]);p.useEffect(()=>{ue()},[]);async function ue(){R(!0),c(""),j.current={public:null,my:null,questions:null},v.current={public:!0,my:!0,questions:!0};try{const[a,b,w]=await Promise.all([N.getPublicQuizSetsCursor(null,20),N.getMyQuizSetsCursor(null,20),N.getCategories()]);u(a.items),j.current.public=a.nextCursor,v.current.public=a.hasMore,d(b.items),j.current.my=b.nextCursor,v.current.my=b.hasMore,f(w.filter(Z=>Z.isActive!==!1))}catch(a){c(Y(a))}finally{R(!1)}}async function J(){R(!0),c(""),j.current={public:null,my:null,questions:null},v.current={public:!0,my:!0,questions:!0};try{const[a,b]=await Promise.all([N.getPublicQuizSetsCursor(null,20),N.getMyQuizSetsCursor(null,20)]);u(a.items),j.current.public=a.nextCursor,v.current.public=a.hasMore,d(b.items),j.current.my=b.nextCursor,v.current.my=b.hasMore}catch(a){c(Y(a))}finally{R(!1)}}async function Ce(){const a=t==="public"?"public":"my";if(!(U||!v.current[a])){O(!0);try{const b=j.current[a],Z=await(t==="public"?N.getPublicQuizSetsCursor:N.getMyQuizSetsCursor)(b,20);(t==="public"?u:d)(qe=>{const Fe=new Set(qe.map(ie=>ie.id)),De=Z.items.filter(ie=>!Fe.has(ie.id));return[...qe,...De]}),j.current[a]=Z.nextCursor,v.current[a]=Z.hasMore}catch{}finally{O(!1)}}}p.useEffect(()=>{const a=V.current;if(!a)return;const b=new IntersectionObserver(w=>{w[0].isIntersecting&&(t==="public"||t==="my")&&Ce()},{rootMargin:"200px"});return b.observe(a),()=>b.disconnect()},[t,U,l]);async function me(a){$(!0),c(""),j.current.questions=null,v.current.questions=!0;try{const[b,w]=await Promise.all([N.getQuizSetDetail(a),N.getQuizSetQuestionsCursor(a,null,20)]);I(b),k(w.items),j.current.questions=w.nextCursor,v.current.questions=w.hasMore}catch(b){c(Y(b))}finally{$(!1)}}async function se(a=l==null?void 0:l.id){if(a){$(!0),j.current.questions=null,v.current.questions=!0;try{const[b,w]=await Promise.all([N.getQuizSetDetail(a),N.getQuizSetQuestionsCursor(a,null,20)]);I(b),k(w.items),j.current.questions=w.nextCursor,v.current.questions=w.hasMore}catch{}finally{$(!1)}}}const ze=()=>{G(null),W(!0)},xe=a=>{G(a),W(!0)},be=a=>{H({title:`Add question to ${a.title}`,initialValue:we(a.categoryId??null,a.id),quizSetId:a.id,mode:"add-to-set"})},Se=a=>{H({title:"Edit question",initialValue:Be(a,(l==null?void 0:l.categoryId)??null,(l==null?void 0:l.id)??null),quizSetId:a.quizSetId??(l==null?void 0:l.id)??null,mode:"edit"})},he=()=>{W(!1),G(null)},Qe=async a=>{F(!0),c(""),m("");const b={title:a.title.trim(),description:re(a.description),categoryId:a.categoryId,isPublic:a.isPublic,isAIGenerated:!1};try{if(D){const w=await N.updateQuizSet(D.id,b);m("Quiz set updated."),(l==null?void 0:l.id)===D.id&&await se(w.id)}else{const w=await N.createQuizSet(b);m("Quiz set created."),await me(w.id),r("my")}he(),await J()}catch(w){c(Y(w))}finally{F(!1)}},ge=async a=>{if(window.confirm(`Delete "${a.title}"?`)){F(!0),c(""),m("");try{await N.deleteQuizSet(a.id),(l==null?void 0:l.id)===a.id&&I(null),m("Quiz set deleted."),await J()}catch(b){c(Y(b))}finally{F(!1)}}},Te=async a=>{if(!E)return;F(!0),c(""),m("");const b=_e(a,E.quizSetId);try{E.quizSetId&&a.id?(await N.updateQuestion(a.id,b),l&&await se(l.id),m("Question updated.")):E.quizSetId?(await N.addQuestionToQuizSet(E.quizSetId,b),await se(E.quizSetId),m("Question added to quiz set.")):a.id?(await N.updateQuestion(a.id,b),m("Question updated.")):(await N.createQuestion(b),m("Question created.")),await J(),H(null)}catch(w){c(Y(w))}finally{F(!1)}},Ie=async a=>{if(!(!a.id||!window.confirm("Delete this question?"))){F(!0),c(""),m("");try{await N.deleteQuestion(a.id),l&&await se(l.id),await J(),m("Question deleted.")}catch(b){c(Y(b))}finally{F(!1)}}},Me=D?{title:D.title,description:D.description??"",categoryId:D.categoryId??null,isPublic:D.isPublic}:$e,fe=t==="my"?T:o,Pe=t==="my";return e.jsxs(Ae,{children:[e.jsxs("div",{className:"qs-page",children:[e.jsxs("div",{className:"qs-header",children:[e.jsxs("div",{children:[e.jsx("h1",{children:"Quiz Sets"}),e.jsx("p",{children:"Browse public sets, manage your own sets, and maintain question content."})]}),e.jsxs("div",{className:"qs-header-actions",children:[e.jsxs("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:()=>void ue(),disabled:_,children:[e.jsx("span",{className:"material-symbols-outlined",children:"refresh"}),"Refresh"]}),e.jsxs("button",{type:"button",className:"qs-btn qs-btn--primary",onClick:ze,children:[e.jsx("span",{className:"material-symbols-outlined",children:"add"}),"New quiz set"]})]})]}),e.jsx("div",{className:"qs-tabs",children:[["public","Public sets","public"],["my","My sets","folder_managed"],["practice","Flashcard Practice","auto_stories"]].map(([a,b,w])=>e.jsxs("button",{type:"button",className:t===a?"active":"",onClick:()=>r(a),children:[e.jsx("span",{className:"material-symbols-outlined",children:w}),b]},a))}),n&&e.jsx("div",{className:"qs-alert qs-alert--error",children:n}),g&&e.jsx("div",{className:"qs-alert qs-alert--success",children:g}),(t==="public"||t==="my")&&e.jsxs("div",{className:"qs-layout",children:[e.jsxs("aside",{className:"qs-list-pane",children:[e.jsxs("div",{className:"qs-toolbar",children:[e.jsxs("label",{className:"qs-search",children:[e.jsx("span",{className:"material-symbols-outlined",children:"search"}),e.jsx("input",{value:S,onChange:a=>A(a.target.value),placeholder:"Search title"})]}),e.jsxs("select",{value:C,onChange:a=>q(a.target.value==="all"?"all":Number(a.target.value)),children:[e.jsx("option",{value:"all",children:"All categories"}),x.map(a=>e.jsx("option",{value:a.id,children:a.name},a.id))]})]}),_?e.jsxs("div",{className:"qs-skeleton-stack",children:[e.jsx("div",{}),e.jsx("div",{}),e.jsx("div",{})]}):fe.length?e.jsxs("div",{className:"qs-card-list",children:[fe.map(a=>e.jsx(We,{quizSet:a,selected:(l==null?void 0:l.id)===a.id,canManage:Pe,onSelect:()=>void me(a.id),onEdit:()=>xe(a),onDelete:()=>void ge(a),onAddQuestion:()=>be(a)},a.id)),e.jsx("div",{ref:V,style:{height:1}}),U&&e.jsxs("div",{className:"qs-skeleton-stack",children:[e.jsx("div",{}),e.jsx("div",{}),e.jsx("div",{})]})]}):e.jsxs("div",{className:"qs-empty",children:[e.jsx("span",{className:"material-symbols-outlined",children:"folder_off"}),e.jsx("p",{children:"No quiz sets found."})]})]}),e.jsx("section",{className:"qs-detail-pane",children:K?e.jsx("div",{className:"qs-detail-loading",children:"Loading detail..."}):l?e.jsxs(e.Fragment,{children:[e.jsxs("div",{className:"qs-detail-header",children:[e.jsxs("div",{children:[e.jsx("div",{className:"qs-detail-kicker",children:le(l)}),e.jsx("h2",{children:l.title}),e.jsx("p",{children:l.description||"No description yet."}),e.jsxs("div",{className:"qs-detail-meta",children:[e.jsxs("span",{children:[te(l)," questions"]}),e.jsx(ce,{difficulty:ve(l)}),e.jsx(de,{isPublic:l.isPublic}),e.jsxs("span",{children:["Creator: ",oe(l)]})]})]}),e.jsxs("div",{className:"qs-detail-actions",children:[e.jsxs("button",{type:"button",className:"qs-btn qs-btn--primary",onClick:()=>{P(l,y)},children:[e.jsx("span",{className:"material-symbols-outlined",children:"playing_cards"}),"Practice"]}),pe&&e.jsxs(e.Fragment,{children:[e.jsxs("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:()=>be(l),children:[e.jsx("span",{className:"material-symbols-outlined",children:"add"}),"Add question"]}),e.jsxs("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:()=>xe(l),children:[e.jsx("span",{className:"material-symbols-outlined",children:"edit"}),"Edit set"]}),e.jsxs("button",{type:"button",className:"qs-btn qs-btn--danger",onClick:()=>void ge(l),children:[e.jsx("span",{className:"material-symbols-outlined",children:"delete"}),"Delete set"]})]})]})]}),e.jsx(Ye,{questions:y,canManage:pe,onEdit:Se,onDelete:a=>void Ie(a)}),v.current.questions&&e.jsx("div",{ref:V,style:{height:1}}),K&&e.jsxs("div",{className:"qs-skeleton-stack",style:{marginTop:8},children:[e.jsx("div",{}),e.jsx("div",{})]})]}):e.jsxs("div",{className:"qs-empty qs-empty--detail",children:[e.jsx("span",{className:"material-symbols-outlined",children:"view_list"}),e.jsx("p",{children:"Select a quiz set to view questions."})]})})]}),t==="practice"&&e.jsx(Ve,{quizSets:ke,isLoadingQuizSets:_,onRefresh:()=>void J()})]}),X&&e.jsx(Ke,{title:D?"Edit quiz set":"Create quiz set",categories:x,initialValue:Me,isSaving:B,onClose:he,onSubmit:Qe}),E&&e.jsx(He,{title:E.title,categories:x,initialValue:E.initialValue,isSaving:B,onClose:()=>H(null),onSubmit:Te}),M&&e.jsx("div",{className:"qs-modal-overlay",role:"dialog","aria-modal":"true",style:{zIndex:1e3},children:e.jsxs("div",{className:"qs-modal",style:{maxWidth:700,minHeight:500},children:[e.jsxs("div",{className:"qs-modal-header",children:[e.jsxs("h2",{children:["Practice: ",M.title]}),e.jsx("button",{type:"button",className:"qs-icon-btn",onClick:()=>Q(null),"aria-label":"Close",children:e.jsx("span",{className:"material-symbols-outlined",children:"close"})})]}),e.jsx(Xe,{questions:M.questions,initialIndex:M.initialIndex,onClose:()=>Q(null)})]})}),e.jsx("style",{children:Ge})]})}function Ve({quizSets:s,isLoadingQuizSets:t,onRefresh:r}){var G,E,H;const[i,u]=p.useState("select"),[h,d]=p.useState(null),[x,f]=p.useState(""),[l,I]=p.useState(!1),[y,k]=p.useState([]),[S,A]=p.useState(0),[C,q]=p.useState(!1),[M,Q]=p.useState([]),[P,_]=p.useState(null),[R,K]=p.useState(!1),[$,U]=p.useState(0),O=p.useRef(!1);p.useEffect(()=>{P?requestAnimationFrame(()=>{requestAnimationFrame(()=>{K(!0)})}):K(!1)},[P]);const B=p.useMemo(()=>{const o=x.trim().toLowerCase();return s.filter(T=>!o||T.title.toLowerCase().includes(o)||(T.categoryName??"").toLowerCase().includes(o))},[s,x]);s.find(o=>o.id===h);const F=async()=>{if(h){I(!0);try{const T=[...await N.getPracticeQuestions(h)].sort(()=>Math.random()-.5);k(T),A(0),q(!1),Q([]),u("practice")}catch{}finally{I(!1)}}},n=o=>{O.current||(Q(T=>[...T,o]),S<y.length-1?(O.current=!0,_("left")):u("results"))},c=()=>{!O.current||!P||(O.current=!1,A(P==="left"?o=>o+1:o=>o-1),q(!1),_(null),U(o=>o+1))},g=()=>{const o=[...y].sort(()=>Math.random()-.5);k(o),A(0),q(!1),Q([]),u("practice")},m=y[S],j=M.filter(Boolean).length,v=M.length,V=v>0?Math.round(j/v*100):0,X=(G=m==null?void 0:m.options)==null?void 0:G.find(o=>o.isCorrect),W=((E=m==null?void 0:m.options)==null?void 0:E.filter(o=>o.text.trim()))??[],D=((H=ae.find(o=>o.value===((m==null?void 0:m.difficulty)??1)))==null?void 0:H.label)??"Easy";return i==="practice"&&y.length>0?e.jsx("section",{className:"qs-full-pane qs-practice-full",children:e.jsxs("div",{className:"qs-practice-deck",children:[e.jsxs("div",{className:"qs-practice-top",children:[e.jsxs("div",{className:"qs-practice-progress",children:[e.jsxs("span",{className:"qs-progress-label",children:["Question ",e.jsx("strong",{children:S+1})," of ",y.length]}),e.jsx("div",{className:"qs-practice-bar",children:e.jsx("div",{style:{width:`${(S+1)/y.length*100}%`}})})]}),e.jsxs("div",{className:"qs-live-stats",children:[e.jsxs("span",{className:"qs-live-stat qs-live-stat--known",children:[e.jsx("span",{className:"material-symbols-outlined",children:"check_circle"}),j]}),e.jsxs("span",{className:"qs-live-stat qs-live-stat--unknown",children:[e.jsx("span",{className:"material-symbols-outlined",children:"cancel"}),v-j]}),v>0&&e.jsxs("span",{className:"qs-live-stat",children:[V,"%"]})]})]}),P?e.jsxs("div",{className:`qs-slide-wrap ${R?`qs-slide-out--${P}`:""}`,onTransitionEnd:R?c:void 0,children:[e.jsx("div",{className:"qs-flashcard-wrap",children:e.jsx("div",{className:`qs-flashcard-scene ${C?"flipped":""}`,onClick:()=>q(o=>!o),children:e.jsxs("div",{className:"qs-flashcard-inner",children:[e.jsxs("div",{className:"qs-flashcard-face qs-flashcard-front",children:[e.jsx("span",{className:"material-symbols-outlined qs-card-icon",children:"lightbulb"}),e.jsx("p",{className:"qs-card-text",children:m.questionText}),m.imageUrl&&e.jsx("img",{src:m.imageUrl,alt:"",className:"qs-card-img"}),e.jsx("div",{className:"qs-card-options qs-active-options",children:W.map((o,T)=>e.jsxs("div",{className:"qs-co-option",children:[e.jsxs("span",{className:"qs-co-key",children:[o.key,"."]}),e.jsx("span",{children:o.text})]},T))}),e.jsx("p",{className:"qs-card-tap",children:"Tap card to reveal answer"})]}),e.jsxs("div",{className:"qs-flashcard-face qs-flashcard-back",children:[e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:48,color:"rgba(34,197,94,0.8)",marginBottom:8},children:"check_circle"}),e.jsx("p",{className:"qs-card-answer",children:X?X.text:"No correct answer defined"}),m.explanationText&&e.jsx("p",{className:"qs-card-explain",children:m.explanationText}),e.jsx("div",{className:"qs-card-options",children:W.map((o,T)=>e.jsxs("div",{className:`qs-co-option ${o.isCorrect?"qs-co-option--correct":""}`,children:[e.jsxs("span",{className:"qs-co-key",children:[o.key,"."]}),e.jsx("span",{children:o.text}),o.isCorrect&&e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:18,marginLeft:"auto"},children:"check"})]},T))}),e.jsxs("span",{className:"qs-card-diff",children:["Difficulty: ",D]})]})]})})}),e.jsxs("div",{className:"qs-card-actions-row",children:[e.jsxs("button",{className:"qs-btn qs-btn--known",disabled:!0,children:[e.jsx("span",{className:"material-symbols-outlined",children:"check_circle"})," I Know"]}),e.jsxs("button",{className:"qs-btn qs-btn--unknown",disabled:!0,children:[e.jsx("span",{className:"material-symbols-outlined",children:"cancel"})," I Don't Know"]})]})]}):e.jsxs("div",{className:"qs-slide-wrap qs-card-enter",children:[e.jsx("div",{className:"qs-flashcard-wrap",children:e.jsx("div",{className:`qs-flashcard-scene ${C?"flipped":""}`,onClick:()=>q(o=>!o),children:e.jsxs("div",{className:"qs-flashcard-inner",children:[e.jsxs("div",{className:"qs-flashcard-face qs-flashcard-front",children:[e.jsx("span",{className:"material-symbols-outlined qs-card-icon",children:"lightbulb"}),e.jsx("p",{className:"qs-card-text",children:m.questionText}),m.imageUrl&&e.jsx("img",{src:m.imageUrl,alt:"",className:"qs-card-img"}),e.jsx("div",{className:"qs-card-options qs-active-options",children:W.map((o,T)=>e.jsxs("div",{className:"qs-co-option",children:[e.jsxs("span",{className:"qs-co-key",children:[o.key,"."]}),e.jsx("span",{children:o.text})]},T))}),e.jsx("p",{className:"qs-card-tap",children:"Tap card to reveal answer"})]}),e.jsxs("div",{className:"qs-flashcard-face qs-flashcard-back",children:[e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:48,color:"rgba(34,197,94,0.8)",marginBottom:8},children:"check_circle"}),e.jsx("p",{className:"qs-card-answer",children:X?X.text:"No correct answer defined"}),m.explanationText&&e.jsx("p",{className:"qs-card-explain",children:m.explanationText}),e.jsx("div",{className:"qs-card-options",children:W.map((o,T)=>e.jsxs("div",{className:`qs-co-option ${o.isCorrect?"qs-co-option--correct":""}`,children:[e.jsxs("span",{className:"qs-co-key",children:[o.key,"."]}),e.jsx("span",{children:o.text}),o.isCorrect&&e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:18,marginLeft:"auto"},children:"check"})]},T))}),e.jsxs("span",{className:"qs-card-diff",children:["Difficulty: ",D]})]})]})})}),e.jsxs("div",{className:"qs-card-actions-row",children:[e.jsxs("button",{className:"qs-btn qs-btn--known",onClick:()=>n(!0),disabled:!C,children:[e.jsx("span",{className:"material-symbols-outlined",children:"check_circle"})," I Know"]}),e.jsxs("button",{className:"qs-btn qs-btn--unknown",onClick:()=>n(!1),disabled:!C,children:[e.jsx("span",{className:"material-symbols-outlined",children:"cancel"})," I Don't Know"]})]})]},$)]})}):i==="results"?e.jsx("section",{className:"qs-full-pane qs-practice-full",children:e.jsxs("div",{className:"qs-results",children:[e.jsx("span",{className:"material-symbols-outlined qs-results-icon",children:"rating"}),e.jsx("h2",{className:"qs-results-title",children:"Practice Complete!"}),e.jsxs("div",{className:"qs-results-stats",children:[e.jsxs("div",{className:"qs-stat-card qs-stat-card--correct",children:[e.jsx("span",{className:"qs-stat-value",children:j}),e.jsx("span",{className:"qs-stat-label",children:"Correct"})]}),e.jsxs("div",{className:"qs-stat-card qs-stat-card--wrong",children:[e.jsx("span",{className:"qs-stat-value",children:v-j}),e.jsx("span",{className:"qs-stat-label",children:"Wrong"})]}),e.jsxs("div",{className:"qs-stat-card",children:[e.jsxs("span",{className:"qs-stat-value",children:[V,"%"]}),e.jsx("span",{className:"qs-stat-label",children:"Accuracy"})]})]}),e.jsxs("div",{style:{display:"flex",gap:16,marginTop:32},children:[e.jsxs("button",{className:"qs-btn qs-btn--primary",onClick:g,style:{padding:"16px 36px",fontSize:15,fontWeight:700},children:[e.jsx("span",{className:"material-symbols-outlined",children:"refresh"}),"Practice Again"]}),e.jsxs("button",{className:"qs-btn qs-btn--ghost",onClick:()=>u("select"),style:{padding:"16px 36px",fontSize:15,fontWeight:700},children:[e.jsx("span",{className:"material-symbols-outlined",children:"arrow_back"}),"Back to Sets"]})]})]})}):e.jsxs("section",{className:"qs-full-pane qs-practice-full",children:[e.jsxs("div",{className:"qs-pane-header",children:[e.jsxs("div",{children:[e.jsx("h2",{children:"Flashcard Practice"}),e.jsx("p",{children:"Select a quiz set and study its questions as flashcards."})]}),e.jsxs("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:r,disabled:t,children:[e.jsx("span",{className:"material-symbols-outlined",children:"refresh"}),"Refresh"]})]}),e.jsxs("div",{className:"qs-practice-select",children:[e.jsxs("label",{className:"qs-search",style:{flex:1},children:[e.jsx("span",{className:"material-symbols-outlined",children:"search"}),e.jsx("input",{value:x,onChange:o=>f(o.target.value),placeholder:"Search quiz sets..."})]}),e.jsxs("div",{style:{display:"flex",gap:8,alignItems:"end"},children:[e.jsxs("select",{value:h??"",onChange:o=>d(o.target.value?Number(o.target.value):null),style:{minWidth:260,background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.12)",borderRadius:8,color:"#fff",padding:"10px 11px",outline:"none",fontSize:13},children:[e.jsx("option",{value:"",children:"Choose a quiz set..."}),B.map(o=>e.jsxs("option",{value:o.id,children:[o.title,o.categoryName?` (${o.categoryName})`:""," — ",te(o)," questions"]},o.id))]}),e.jsxs("button",{className:"qs-btn qs-btn--primary",onClick:F,disabled:!h||l,style:{padding:"10px 20px",marginBottom:0},children:[e.jsx("span",{className:"material-symbols-outlined",children:"playing_cards"}),l?"Loading...":"Start Practice"]})]})]}),t&&e.jsx("div",{className:"qs-detail-loading",children:"Loading quiz sets..."}),B.length===0&&!t&&e.jsxs("div",{className:"qs-empty",style:{flex:1},children:[e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:56},children:"auto_stories"}),e.jsx("p",{style:{fontSize:16},children:"No quiz sets found. Create or explore public sets first!"})]}),B.length>0&&!t&&e.jsx("div",{className:"qs-practice-set-list",children:B.slice(0,20).map(o=>e.jsxs("div",{className:`qs-practice-set-card ${h===o.id?"selected":""}`,onClick:()=>d(o.id),children:[e.jsxs("div",{className:"qs-practice-set-top",children:[e.jsx("span",{className:"qs-category-pill",children:le(o)}),e.jsx(de,{isPublic:o.isPublic})]}),e.jsx("h3",{children:o.title}),e.jsx("p",{children:o.description||"No description"}),e.jsxs("div",{className:"qs-card-meta",children:[e.jsxs("span",{children:[e.jsx("span",{className:"material-symbols-outlined",children:"quiz"}),te(o)," questions"]}),e.jsxs("span",{children:[e.jsx("span",{className:"material-symbols-outlined",children:"person"}),oe(o)]})]})]},o.id))})]})}function Xe({questions:s,initialIndex:t,onClose:r}){var S,A,C;const[i,u]=p.useState(t),[h,d]=p.useState(!1),x=s[i],f=()=>{i<s.length-1&&(u(q=>q+1),d(!1))},l=()=>{i>0&&(u(q=>q-1),d(!1))};if(!x)return e.jsx("div",{className:"qs-detail-loading",children:"No questions."});const I=(S=x.options)==null?void 0:S.find(q=>q.isCorrect),y=((A=x.options)==null?void 0:A.filter(q=>q.text.trim()))??[],k=((C=ae.find(q=>q.value===x.difficulty))==null?void 0:C.label)??"Easy";return e.jsxs("div",{style:{padding:"24px 0"},children:[e.jsxs("div",{style:{textAlign:"center",marginBottom:16,color:"rgba(255,255,255,0.4)",fontSize:13},children:[i+1," / ",s.length]}),e.jsx("div",{onClick:()=>d(q=>!q),style:{minHeight:280,background:"linear-gradient(135deg, rgba(255,77,61,0.15), rgba(255,107,61,0.1))",border:"1px solid rgba(255,77,61,0.25)",borderRadius:16,padding:32,cursor:"pointer",display:"flex",flexDirection:"column",justifyContent:"center",alignItems:"center",textAlign:"center",transition:"all 0.3s",userSelect:"none"},children:h?e.jsxs(e.Fragment,{children:[e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:32,color:"rgba(34,197,94,0.6)",marginBottom:16},children:"check_circle"}),e.jsx("p",{style:{fontSize:20,lineHeight:1.5,fontWeight:600,color:"#22c55e",marginBottom:16},children:I?I.text:"No correct answer defined"}),x.explanationText&&e.jsx("p",{style:{fontSize:14,color:"rgba(255,255,255,0.6)",lineHeight:1.5,maxWidth:500},children:x.explanationText}),e.jsx("div",{style:{marginTop:16,width:"100%",maxWidth:400},children:y.map((q,M)=>e.jsxs("div",{style:{padding:"8px 12px",marginBottom:4,borderRadius:8,fontSize:14,background:q.isCorrect?"rgba(34,197,94,0.15)":"rgba(255,255,255,0.05)",border:`1px solid ${q.isCorrect?"rgba(34,197,94,0.3)":"rgba(255,255,255,0.08)"}`,color:q.isCorrect?"#22c55e":"rgba(255,255,255,0.5)"},children:[e.jsxs("span",{style:{fontWeight:700,marginRight:8},children:[q.key,"."]}),q.text,q.isCorrect&&e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:16,marginLeft:8,verticalAlign:"middle"},children:"check"})]},M))}),e.jsxs("span",{style:{marginTop:12,fontSize:11,color:"rgba(255,77,61,0.4)"},children:["Difficulty: ",k]})]}):e.jsxs(e.Fragment,{children:[e.jsx("span",{className:"material-symbols-outlined",style:{fontSize:32,color:"rgba(255,77,61,0.5)",marginBottom:16},children:"lightbulb"}),e.jsx("p",{style:{fontSize:20,lineHeight:1.5,fontWeight:600,marginBottom:8},children:x.questionText}),x.imageUrl&&e.jsx("img",{src:x.imageUrl,alt:"",style:{maxHeight:150,borderRadius:8,marginTop:8}}),e.jsx("p",{style:{marginTop:16,fontSize:12,color:"rgba(255,255,255,0.3)"},children:"Tap to reveal answer"})]})}),e.jsxs("div",{style:{display:"flex",justifyContent:"space-between",marginTop:20},children:[e.jsxs("button",{className:"qs-btn qs-btn--ghost",onClick:l,disabled:i===0,style:{minWidth:100},children:[e.jsx("span",{className:"material-symbols-outlined",children:"chevron_left"}),"Previous"]}),e.jsxs("button",{className:"qs-btn qs-btn--primary",onClick:r,style:{minWidth:100},children:[e.jsx("span",{className:"material-symbols-outlined",children:"close"}),"Exit"]}),e.jsxs("button",{className:"qs-btn qs-btn--ghost",onClick:f,disabled:i>=s.length-1,style:{minWidth:100},children:["Next",e.jsx("span",{className:"material-symbols-outlined",children:"chevron_right"})]})]})]})}function je(s,t,r){const i=t.trim().toLowerCase();return s.filter(u=>{const h=!i||u.title.toLowerCase().includes(i),d=r==="all"||u.categoryId===r;return h&&d})}const Ge=`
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
`;export{es as default};
