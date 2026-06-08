import{f as v,a as Ae,r as m,j as e,A as $e}from"./index-myu65FUC.js";const Be=t=>Object.fromEntries(Object.entries(t).filter(([,a])=>a!=null&&a!=="")),q={getPublicQuizSets:async()=>{const{data:t}=await v.get("/api/QuizSets/public");return t},getMyQuizSets:async()=>{const{data:t}=await v.get("/api/QuizSets/my");return t},getQuizSetDetail:async t=>{const{data:a}=await v.get(`/api/QuizSets/${t}`);return{...a,questions:a.questions??[]}},createQuizSet:async t=>{const{data:a}=await v.post("/api/QuizSets",t);return a},updateQuizSet:async(t,a)=>{const{data:n}=await v.patch(`/api/QuizSets/${t}`,a);return n},deleteQuizSet:async t=>{await v.delete(`/api/QuizSets/${t}`)},addQuestionToQuizSet:async(t,a)=>{const{data:n}=await v.post(`/api/QuizSets/${t}/questions`,a);return n},getCategories:async()=>{const{data:t}=await v.get("/api/Questions/categories");return t},getQuestions:async()=>{const{data:t}=await v.get("/api/Questions");return t},createQuestion:async t=>{const{data:a}=await v.post("/api/Questions",t);return a},updateQuestion:async(t,a)=>{const{data:n}=await v.put(`/api/Questions/${t}`,a);return n},deleteQuestion:async t=>{await v.delete(`/api/Questions/${t}`)},getRandomQuestions:async t=>{const{data:a}=await v.get("/api/Questions/random",{params:Be({categoryId:t.categoryId,difficulty:t.difficulty,count:t.count??5})});return a}},Z="ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""),Ue=[{value:"MultipleChoice",label:"Multiple choice"},{value:"TrueFalse",label:"True / False"},{value:"MultipleCorrect",label:"Multiple correct"}],ee=[{value:1,label:"Easy"},{value:2,label:"Medium"},{value:3,label:"Hard"}],Re={title:"",description:"",categoryId:null,isPublic:!1},S=(t,a="",n=!1)=>({key:Z[t]??String(t+1),text:a,isCorrect:n,displayOrder:t+1}),W=(t=null,a=null)=>({questionText:"",imageUrl:"",explanationText:"",categoryId:t,quizSetId:a,difficulty:1,questionType:"MultipleChoice",options:[S(0,"",!0),S(1),S(2),S(3)]}),ve=t=>t.totalQuestions??t.questionCount??0,we=t=>{var a;return t.categoryName??((a=t.category)==null?void 0:a.name)??"No category"},Ne=t=>{var a;return t.creatorUsername??((a=t.creator)==null?void 0:a.username)??"Unknown"},ke=t=>t.difficultyLabel??Ve("questions"in t?t.questions:[]),Ve=(t=[])=>{if(!t.length)return"Mixed";const a=t.reduce((n,i)=>n+(i.difficulty||1),0)/t.length;return a<1.5?"Easy":a<2.5?"Medium":"Hard"},X=t=>{const a=t.trim();return a.length?a:null},E=t=>t.map((a,n)=>({...a,key:Z[n]??String(n+1),displayOrder:n+1})),ye=(t,a)=>{if(!a)return!1;const n=a.trim().toLowerCase();return t.key.toLowerCase()===n||t.text.trim().toLowerCase()===n},Ce=t=>{var n;return(n=t.options)!=null&&n.length?E([...t.options].sort((i,l)=>(i.displayOrder||0)-(l.displayOrder||0)).map((i,l)=>({...i,key:i.key||Z[l],isCorrect:!!i.isCorrect||ye(i,t.correctAnswer),displayOrder:i.displayOrder||l+1}))):[t.optionA,t.optionB,t.optionC,t.optionD].map((i,l)=>S(l,i??"",!1)).filter(i=>i.text.trim().length>0).map(i=>({...i,isCorrect:ye(i,t.correctAnswer)}))},_e=(t,a=null,n=null)=>{const i=Ce(t),b=i.some(c=>c.isCorrect)?i:i.map((c,u)=>({...c,isCorrect:u===0}));return{id:t.id,questionText:t.questionText??"",imageUrl:t.imageUrl??"",explanationText:t.explanationText??"",categoryId:t.categoryId??a,quizSetId:t.quizSetId??n,difficulty:t.difficulty||1,questionType:t.questionType||"MultipleChoice",options:b.length?E(b):W(a,n).options}},Ye=(t,a)=>{var l,b,c,u;const n=E(t.options).map(x=>({...x,text:x.text.trim(),imageUrl:x.imageUrl??null})).filter(x=>x.text.length>0),i=n.find(x=>x.isCorrect)??n[0];return{id:t.id,categoryId:t.categoryId,quizSetId:a??t.quizSetId,questionText:t.questionText.trim(),imageUrl:X(t.imageUrl),explanationText:X(t.explanationText),difficulty:t.difficulty,questionType:t.questionType,options:n,optionA:((l=n[0])==null?void 0:l.text)??"",optionB:((b=n[1])==null?void 0:b.text)??"",optionC:((c=n[2])==null?void 0:c.text)??"",optionD:((u=n[3])==null?void 0:u.text)??"",correctAnswer:(i==null?void 0:i.text)??""}},He=t=>{const a=t.options.filter(i=>i.text.trim().length>0),n=a.filter(i=>i.isCorrect).length;return t.questionText.trim()?a.length<2?"Add at least two options.":t.options.some(i=>!i.text.trim())?"Remove empty options or fill them in.":t.questionType==="MultipleCorrect"&&n<1?"Choose at least one correct option.":t.questionType!=="MultipleCorrect"&&n!==1?"Choose exactly one correct option.":null:"Question text is required."},T=t=>{var i;const a=t,n=(i=a.response)==null?void 0:i.data;return typeof n=="string"?n:n!=null&&n.message?n.message:n!=null&&n.title?n.title:n!=null&&n.errors?Object.values(n.errors).flat().join(" "):a.message??"Something went wrong."};function te({difficulty:t}){return e.jsx("span",{className:`qs-difficulty qs-difficulty--${t.toLowerCase()}`,children:t})}function Qe({isPublic:t}){return e.jsxs("span",{className:`qs-status ${t?"qs-status--public":"qs-status--private"}`,children:[e.jsx("span",{className:"material-symbols-outlined",children:t?"public":"lock"}),t?"Public":"Private"]})}function Ge({quizSet:t,selected:a,canManage:n,onSelect:i,onEdit:l,onDelete:b,onAddQuestion:c}){const u=(x,o)=>{x.stopPropagation(),o()};return e.jsxs("article",{className:`qs-card ${a?"qs-card--selected":""}`,onClick:i,children:[e.jsxs("div",{className:"qs-card-top",children:[e.jsx("span",{className:"qs-category-pill",children:we(t)}),e.jsx(Qe,{isPublic:t.isPublic})]}),e.jsx("h3",{children:t.title}),e.jsx("p",{children:t.description||"No description yet."}),e.jsxs("div",{className:"qs-card-meta",children:[e.jsxs("span",{children:[e.jsx("span",{className:"material-symbols-outlined",children:"quiz"}),ve(t)," questions"]}),e.jsxs("span",{children:[e.jsx("span",{className:"material-symbols-outlined",children:"person"}),Ne(t)]}),e.jsx(te,{difficulty:ke(t)})]}),n&&e.jsxs("div",{className:"qs-card-actions",children:[e.jsxs("button",{type:"button",onClick:x=>u(x,c),children:[e.jsx("span",{className:"material-symbols-outlined",children:"add"}),"Add"]}),e.jsxs("button",{type:"button",onClick:x=>u(x,l),children:[e.jsx("span",{className:"material-symbols-outlined",children:"edit"}),"Edit"]}),e.jsxs("button",{type:"button",className:"qs-danger-link",onClick:x=>u(x,b),children:[e.jsx("span",{className:"material-symbols-outlined",children:"delete"}),"Delete"]})]})]})}function Ke({title:t,categories:a,initialValue:n,isSaving:i,onClose:l,onSubmit:b}){const[c,u]=m.useState(n),[x,o]=m.useState(""),P=async g=>{if(g.preventDefault(),!c.title.trim()){o("Title is required.");return}o(""),await b(c)};return e.jsx("div",{className:"qs-modal-overlay",role:"dialog","aria-modal":"true",children:e.jsxs("div",{className:"qs-modal",children:[e.jsxs("div",{className:"qs-modal-header",children:[e.jsx("h2",{children:t}),e.jsx("button",{type:"button",className:"qs-icon-btn",onClick:l,"aria-label":"Close",children:e.jsx("span",{className:"material-symbols-outlined",children:"close"})})]}),e.jsxs("form",{className:"qs-form",onSubmit:P,children:[x&&e.jsx("div",{className:"qs-form-error",children:x}),e.jsxs("label",{children:[e.jsx("span",{children:"Title"}),e.jsx("input",{value:c.title,onChange:g=>u(N=>({...N,title:g.target.value})),maxLength:100,disabled:i,autoFocus:!0})]}),e.jsxs("label",{children:[e.jsx("span",{children:"Description"}),e.jsx("textarea",{value:c.description,onChange:g=>u(N=>({...N,description:g.target.value})),rows:3,disabled:i})]}),e.jsxs("div",{className:"qs-form-row",children:[e.jsxs("label",{children:[e.jsx("span",{children:"Category"}),e.jsxs("select",{value:c.categoryId??"",onChange:g=>u(N=>({...N,categoryId:g.target.value?Number(g.target.value):null})),disabled:i,children:[e.jsx("option",{value:"",children:"No category"}),a.map(g=>e.jsx("option",{value:g.id,children:g.name},g.id))]})]}),e.jsxs("label",{className:"qs-check-label",children:[e.jsx("input",{type:"checkbox",checked:c.isPublic,onChange:g=>u(N=>({...N,isPublic:g.target.checked})),disabled:i}),e.jsx("span",{children:"Public quiz set"})]})]}),e.jsxs("div",{className:"qs-modal-actions",children:[e.jsx("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:l,disabled:i,children:"Cancel"}),e.jsx("button",{type:"submit",className:"qs-btn qs-btn--primary",disabled:i,children:i?"Saving...":"Save"})]})]})]})})}function Je({title:t,categories:a,initialValue:n,isSaving:i,onClose:l,onSubmit:b}){const[c,u]=m.useState(n),[x,o]=m.useState(""),P=r=>{u(d=>{var w,y,Q,k;if(r==="TrueFalse")return{...d,questionType:r,options:[S(0,((w=d.options[0])==null?void 0:w.text)||"True",((y=d.options[0])==null?void 0:y.isCorrect)??!0),S(1,((Q=d.options[1])==null?void 0:Q.text)||"False",((k=d.options[1])==null?void 0:k.isCorrect)??!1)]};const h=d.options.length>=2?d.options:[S(0,"",!0),S(1)];return{...d,questionType:r,options:E(h)}})},g=(r,d)=>{u(h=>({...h,options:h.options.map((w,y)=>y===r?{...w,...d}:w)}))},N=(r,d)=>{u(h=>({...h,options:h.options.map((w,y)=>({...w,isCorrect:h.questionType==="MultipleCorrect"?y===r?d:w.isCorrect:y===r}))}))},U=()=>{u(r=>({...r,options:[...r.options,S(r.options.length)]}))},R=r=>{u(d=>{const h=d.options.filter((Q,k)=>k!==r),w=h.some(Q=>Q.isCorrect),y=E(h).map((Q,k)=>({...Q,isCorrect:w?Q.isCorrect:k===0}));return{...d,options:y}})},D=async r=>{r.preventDefault();const d=He(c);if(d){o(d);return}o(""),await b(c)},O=c.questionType==="TrueFalse";return e.jsx("div",{className:"qs-modal-overlay",role:"dialog","aria-modal":"true",children:e.jsxs("div",{className:"qs-modal qs-modal--wide",children:[e.jsxs("div",{className:"qs-modal-header",children:[e.jsx("h2",{children:t}),e.jsx("button",{type:"button",className:"qs-icon-btn",onClick:l,"aria-label":"Close",children:e.jsx("span",{className:"material-symbols-outlined",children:"close"})})]}),e.jsxs("form",{className:"qs-form",onSubmit:D,children:[x&&e.jsx("div",{className:"qs-form-error",children:x}),e.jsxs("label",{children:[e.jsx("span",{children:"Question text"}),e.jsx("textarea",{value:c.questionText,onChange:r=>u(d=>({...d,questionText:r.target.value})),rows:3,maxLength:1e3,disabled:i,autoFocus:!0})]}),e.jsxs("div",{className:"qs-form-row qs-form-row--thirds",children:[e.jsxs("label",{children:[e.jsx("span",{children:"Category"}),e.jsxs("select",{value:c.categoryId??"",onChange:r=>u(d=>({...d,categoryId:r.target.value?Number(r.target.value):null})),disabled:i,children:[e.jsx("option",{value:"",children:"No category"}),a.map(r=>e.jsx("option",{value:r.id,children:r.name},r.id))]})]}),e.jsxs("label",{children:[e.jsx("span",{children:"Difficulty"}),e.jsx("select",{value:c.difficulty,onChange:r=>u(d=>({...d,difficulty:Number(r.target.value)})),disabled:i,children:ee.map(r=>e.jsx("option",{value:r.value,children:r.label},r.value))})]}),e.jsxs("label",{children:[e.jsx("span",{children:"Question type"}),e.jsx("select",{value:c.questionType,onChange:r=>P(r.target.value),disabled:i,children:Ue.map(r=>e.jsx("option",{value:r.value,children:r.label},r.value))})]})]}),e.jsxs("div",{className:"qs-form-row",children:[e.jsxs("label",{children:[e.jsx("span",{children:"Image URL"}),e.jsx("input",{value:c.imageUrl,onChange:r=>u(d=>({...d,imageUrl:r.target.value})),disabled:i})]}),e.jsxs("label",{children:[e.jsx("span",{children:"Explanation"}),e.jsx("input",{value:c.explanationText,onChange:r=>u(d=>({...d,explanationText:r.target.value})),disabled:i})]})]}),e.jsxs("div",{className:"qs-options-editor",children:[e.jsxs("div",{className:"qs-options-header",children:[e.jsx("span",{children:"Options"}),!O&&e.jsxs("button",{type:"button",className:"qs-small-btn",onClick:U,disabled:i||c.options.length>=8,children:[e.jsx("span",{className:"material-symbols-outlined",children:"add"}),"Add option"]})]}),e.jsx("div",{className:"qs-option-rows",children:c.options.map((r,d)=>e.jsxs("div",{className:"qs-option-row",children:[e.jsx("span",{className:"qs-option-key",children:r.key}),e.jsx("input",{value:r.text,onChange:h=>g(d,{text:h.target.value}),placeholder:`Option ${r.key}`,disabled:i}),e.jsxs("label",{className:"qs-option-correct",title:"Correct answer",children:[e.jsx("input",{type:c.questionType==="MultipleCorrect"?"checkbox":"radio",name:"correct-option",checked:r.isCorrect,onChange:h=>N(d,h.target.checked),disabled:i}),e.jsx("span",{className:"material-symbols-outlined",children:"check"})]}),!O&&c.options.length>2&&e.jsx("button",{type:"button",className:"qs-icon-btn qs-icon-btn--danger",onClick:()=>R(d),disabled:i,"aria-label":`Remove option ${r.key}`,children:e.jsx("span",{className:"material-symbols-outlined",children:"remove"})})]},`${r.key}-${d}`))})]}),e.jsxs("div",{className:"qs-modal-actions",children:[e.jsx("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:l,disabled:i,children:"Cancel"}),e.jsx("button",{type:"submit",className:"qs-btn qs-btn--primary",disabled:i,children:i?"Saving...":"Save question"})]})]})]})})}function J({questions:t,canManage:a,onEdit:n,onDelete:i}){return t.length?e.jsx("div",{className:"qs-question-list",children:t.map((l,b)=>{var x;const c=Ce(l),u=((x=ee.find(o=>o.value===l.difficulty))==null?void 0:x.label)??"Easy";return e.jsxs("article",{className:"qs-question-card",children:[e.jsxs("div",{className:"qs-question-head",children:[e.jsxs("div",{children:[e.jsxs("span",{className:"qs-question-number",children:["Question ",b+1]}),e.jsx("h3",{children:l.questionText})]}),e.jsxs("div",{className:"qs-question-actions",children:[e.jsx(te,{difficulty:u}),a&&l.id&&e.jsxs(e.Fragment,{children:[e.jsx("button",{type:"button",className:"qs-icon-btn",onClick:()=>n==null?void 0:n(l),"aria-label":"Edit question",children:e.jsx("span",{className:"material-symbols-outlined",children:"edit"})}),e.jsx("button",{type:"button",className:"qs-icon-btn qs-icon-btn--danger",onClick:()=>i==null?void 0:i(l),"aria-label":"Delete question",children:e.jsx("span",{className:"material-symbols-outlined",children:"delete"})})]})]})]}),l.imageUrl&&e.jsx("img",{className:"qs-question-image",src:l.imageUrl,alt:""}),e.jsx("div",{className:"qs-option-list",children:c.map(o=>e.jsxs("div",{className:`qs-option-view ${o.isCorrect?"qs-option-view--correct":""}`,children:[e.jsxs("span",{children:[o.key,"."]}),e.jsx("p",{children:o.text}),o.isCorrect&&e.jsx("span",{className:"material-symbols-outlined",children:"check_circle"})]},`${l.id}-${o.key}`))}),l.explanationText&&e.jsx("p",{className:"qs-explanation",children:l.explanationText})]},l.id??`${l.questionText}-${b}`)})}):e.jsxs("div",{className:"qs-empty",children:[e.jsx("span",{className:"material-symbols-outlined",children:"quiz"}),e.jsx("p",{children:"No questions found."})]})}function Ze(){const{user:t}=Ae(s=>s.auth),[a,n]=m.useState("public"),[i,l]=m.useState([]),[b,c]=m.useState([]),[u,x]=m.useState([]),[o,P]=m.useState(null),[g,N]=m.useState([]),[U,R]=m.useState([]),[D,O]=m.useState(""),[r,d]=m.useState("all"),[h,w]=m.useState(""),[y,Q]=m.useState("all"),[k,V]=m.useState({categoryId:null,difficulty:null,count:10}),[se,A]=m.useState(!1),[ze,ae]=m.useState(!1),[ie,ne]=m.useState(!1),[_,oe]=m.useState(!1),[re,M]=m.useState(!1),[le,f]=m.useState(""),[ce,C]=m.useState(""),[Se,Y]=m.useState(!1),[I,H]=m.useState(null),[z,F]=m.useState(null),Ie=m.useMemo(()=>je(i,D,r),[i,D,r]),Te=m.useMemo(()=>je(b,D,r),[b,D,r]),G=m.useMemo(()=>{const s=h.trim().toLowerCase();return g.filter(p=>{const j=!s||p.questionText.toLowerCase().includes(s),K=y==="all"||p.categoryId===y;return j&&K})},[g,h,y]),de=!!(o!=null&&o.creatorId&&(t!=null&&t.id)&&o.creatorId===t.id)||b.some(s=>s.id===(o==null?void 0:o.id));m.useEffect(()=>{pe()},[]),m.useEffect(()=>{a==="bank"&&g.length===0&&L()},[a]);async function pe(){A(!0),f("");try{const[s,p,j]=await Promise.all([q.getPublicQuizSets(),q.getMyQuizSets(),q.getCategories()]);l(s),c(p),x(j.filter(K=>K.isActive!==!1))}catch(s){f(T(s))}finally{A(!1)}}async function $(){A(!0),f("");try{const[s,p]=await Promise.all([q.getPublicQuizSets(),q.getMyQuizSets()]);l(s),c(p)}catch(s){f(T(s))}finally{A(!1)}}async function L(){ne(!0),f("");try{const s=await q.getQuestions();N(s)}catch(s){f(T(s))}finally{ne(!1)}}async function ue(s){ae(!0),f("");try{const p=await q.getQuizSetDetail(s);P(p)}catch(p){f(T(p))}finally{ae(!1)}}async function B(s=o==null?void 0:o.id){if(!s)return;const p=await q.getQuizSetDetail(s);P(p)}const Me=()=>{H(null),Y(!0)},me=s=>{H(s),Y(!0)},xe=s=>{F({title:`Add question to ${s.title}`,initialValue:W(s.categoryId??null,s.id),quizSetId:s.id,mode:"add-to-set"})},Pe=()=>{F({title:"Create question",initialValue:W(null,null),quizSetId:null,mode:"create-bank"})},be=s=>{F({title:"Edit question",initialValue:_e(s,(o==null?void 0:o.categoryId)??null,(o==null?void 0:o.id)??null),quizSetId:s.quizSetId??(o==null?void 0:o.id)??null,mode:"edit"})},ge=()=>{Y(!1),H(null)},De=async s=>{M(!0),f(""),C("");const p={title:s.title.trim(),description:X(s.description),categoryId:s.categoryId,isPublic:s.isPublic,isAIGenerated:!1};try{if(I){const j=await q.updateQuizSet(I.id,p);C("Quiz set updated."),(o==null?void 0:o.id)===I.id&&await B(j.id)}else{const j=await q.createQuizSet(p);C("Quiz set created."),await ue(j.id),n("my")}ge(),await $()}catch(j){f(T(j))}finally{M(!1)}},he=async s=>{if(window.confirm(`Delete "${s.title}"?`)){M(!0),f(""),C("");try{await q.deleteQuizSet(s.id),(o==null?void 0:o.id)===s.id&&P(null),C("Quiz set deleted."),await $()}catch(p){f(T(p))}finally{M(!1)}}},Fe=async s=>{if(!z)return;M(!0),f(""),C("");const p=Ye(s,z.quizSetId);try{z.mode==="add-to-set"&&z.quizSetId?(await q.addQuestionToQuizSet(z.quizSetId,p),await B(z.quizSetId),C("Question added to quiz set.")):z.mode==="edit"&&s.id?(await q.updateQuestion(s.id,p),o&&await B(o.id),a==="bank"&&await L(),C("Question updated.")):(await q.createQuestion(p),await L(),C("Question created.")),await $(),F(null)}catch(j){f(T(j))}finally{M(!1)}},fe=async s=>{if(!(!s.id||!window.confirm("Delete this question?"))){M(!0),f(""),C("");try{await q.deleteQuestion(s.id),o&&await B(o.id),a==="bank"&&await L(),await $(),C("Question deleted.")}catch(p){f(T(p))}finally{M(!1)}}},Le=async s=>{s.preventDefault(),oe(!0),f("");try{const p=await q.getRandomQuestions(k);R(p)}catch(p){f(T(p))}finally{oe(!1)}},Ee=I?{title:I.title,description:I.description??"",categoryId:I.categoryId??null,isPublic:I.isPublic}:Re,qe=a==="my"?Te:Ie,Oe=a==="my";return e.jsxs($e,{activeNav:"quizsets",children:[e.jsxs("div",{className:"qs-page",children:[e.jsxs("div",{className:"qs-header",children:[e.jsxs("div",{children:[e.jsx("h1",{children:"Quiz Sets"}),e.jsx("p",{children:"Browse public sets, manage your own sets, and maintain question content."})]}),e.jsxs("div",{className:"qs-header-actions",children:[e.jsxs("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:()=>void pe(),disabled:se,children:[e.jsx("span",{className:"material-symbols-outlined",children:"refresh"}),"Refresh"]}),e.jsxs("button",{type:"button",className:"qs-btn qs-btn--primary",onClick:Me,children:[e.jsx("span",{className:"material-symbols-outlined",children:"add"}),"New quiz set"]})]})]}),e.jsx("div",{className:"qs-tabs",children:[["public","Public sets","public"],["my","My sets","folder_managed"],["bank","Question bank","inventory_2"],["practice","Random practice","shuffle"]].map(([s,p,j])=>e.jsxs("button",{type:"button",className:a===s?"active":"",onClick:()=>n(s),children:[e.jsx("span",{className:"material-symbols-outlined",children:j}),p]},s))}),le&&e.jsx("div",{className:"qs-alert qs-alert--error",children:le}),ce&&e.jsx("div",{className:"qs-alert qs-alert--success",children:ce}),(a==="public"||a==="my")&&e.jsxs("div",{className:"qs-layout",children:[e.jsxs("aside",{className:"qs-list-pane",children:[e.jsxs("div",{className:"qs-toolbar",children:[e.jsxs("label",{className:"qs-search",children:[e.jsx("span",{className:"material-symbols-outlined",children:"search"}),e.jsx("input",{value:D,onChange:s=>O(s.target.value),placeholder:"Search title"})]}),e.jsxs("select",{value:r,onChange:s=>d(s.target.value==="all"?"all":Number(s.target.value)),children:[e.jsx("option",{value:"all",children:"All categories"}),u.map(s=>e.jsx("option",{value:s.id,children:s.name},s.id))]})]}),se?e.jsxs("div",{className:"qs-skeleton-stack",children:[e.jsx("div",{}),e.jsx("div",{}),e.jsx("div",{})]}):qe.length?e.jsx("div",{className:"qs-card-list",children:qe.map(s=>e.jsx(Ge,{quizSet:s,selected:(o==null?void 0:o.id)===s.id,canManage:Oe,onSelect:()=>void ue(s.id),onEdit:()=>me(s),onDelete:()=>void he(s),onAddQuestion:()=>xe(s)},s.id))}):e.jsxs("div",{className:"qs-empty",children:[e.jsx("span",{className:"material-symbols-outlined",children:"folder_off"}),e.jsx("p",{children:"No quiz sets found."})]})]}),e.jsx("section",{className:"qs-detail-pane",children:ze?e.jsx("div",{className:"qs-detail-loading",children:"Loading detail..."}):o?e.jsxs(e.Fragment,{children:[e.jsxs("div",{className:"qs-detail-header",children:[e.jsxs("div",{children:[e.jsx("div",{className:"qs-detail-kicker",children:we(o)}),e.jsx("h2",{children:o.title}),e.jsx("p",{children:o.description||"No description yet."}),e.jsxs("div",{className:"qs-detail-meta",children:[e.jsxs("span",{children:[ve(o)," questions"]}),e.jsx(te,{difficulty:ke(o)}),e.jsx(Qe,{isPublic:o.isPublic}),e.jsxs("span",{children:["Creator: ",Ne(o)]})]})]}),de&&e.jsxs("div",{className:"qs-detail-actions",children:[e.jsxs("button",{type:"button",className:"qs-btn qs-btn--primary",onClick:()=>xe(o),children:[e.jsx("span",{className:"material-symbols-outlined",children:"add"}),"Add question"]}),e.jsxs("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:()=>me(o),children:[e.jsx("span",{className:"material-symbols-outlined",children:"edit"}),"Edit set"]}),e.jsxs("button",{type:"button",className:"qs-btn qs-btn--danger",onClick:()=>void he(o),children:[e.jsx("span",{className:"material-symbols-outlined",children:"delete"}),"Delete set"]})]})]}),e.jsx(J,{questions:o.questions??[],canManage:de,onEdit:be,onDelete:s=>void fe(s)})]}):e.jsxs("div",{className:"qs-empty qs-empty--detail",children:[e.jsx("span",{className:"material-symbols-outlined",children:"view_list"}),e.jsx("p",{children:"Select a quiz set to view questions."})]})})]}),a==="bank"&&e.jsxs("section",{className:"qs-full-pane",children:[e.jsxs("div",{className:"qs-pane-header",children:[e.jsxs("div",{children:[e.jsx("h2",{children:"Question Bank"}),e.jsxs("p",{children:[G.length," question",G.length===1?"":"s"]})]}),e.jsxs("div",{className:"qs-header-actions",children:[e.jsxs("button",{type:"button",className:"qs-btn qs-btn--ghost",onClick:()=>void L(),disabled:ie,children:[e.jsx("span",{className:"material-symbols-outlined",children:"refresh"}),"Refresh"]}),e.jsxs("button",{type:"button",className:"qs-btn qs-btn--primary",onClick:Pe,children:[e.jsx("span",{className:"material-symbols-outlined",children:"add"}),"New question"]})]})]}),e.jsxs("div",{className:"qs-toolbar qs-toolbar--wide",children:[e.jsxs("label",{className:"qs-search",children:[e.jsx("span",{className:"material-symbols-outlined",children:"search"}),e.jsx("input",{value:h,onChange:s=>w(s.target.value),placeholder:"Search questions"})]}),e.jsxs("select",{value:y,onChange:s=>Q(s.target.value==="all"?"all":Number(s.target.value)),children:[e.jsx("option",{value:"all",children:"All categories"}),u.map(s=>e.jsx("option",{value:s.id,children:s.name},s.id))]})]}),ie?e.jsx("div",{className:"qs-detail-loading",children:"Loading questions..."}):e.jsx(J,{questions:G,canManage:!0,onEdit:be,onDelete:s=>void fe(s)})]}),a==="practice"&&e.jsxs("section",{className:"qs-full-pane",children:[e.jsx("div",{className:"qs-pane-header",children:e.jsxs("div",{children:[e.jsx("h2",{children:"Random Practice"}),e.jsx("p",{children:"Fetch random questions by category, difficulty, and count."})]})}),e.jsxs("form",{className:"qs-random-form",onSubmit:Le,children:[e.jsxs("label",{children:[e.jsx("span",{children:"Category"}),e.jsxs("select",{value:k.categoryId??"",onChange:s=>V(p=>({...p,categoryId:s.target.value?Number(s.target.value):null})),children:[e.jsx("option",{value:"",children:"Any category"}),u.map(s=>e.jsx("option",{value:s.id,children:s.name},s.id))]})]}),e.jsxs("label",{children:[e.jsx("span",{children:"Difficulty"}),e.jsxs("select",{value:k.difficulty??"",onChange:s=>V(p=>({...p,difficulty:s.target.value?Number(s.target.value):null})),children:[e.jsx("option",{value:"",children:"Any difficulty"}),ee.map(s=>e.jsx("option",{value:s.value,children:s.label},s.value))]})]}),e.jsxs("label",{children:[e.jsx("span",{children:"Count"}),e.jsx("input",{type:"number",min:1,max:50,value:k.count,onChange:s=>V(p=>({...p,count:Math.max(1,Number(s.target.value)||1)}))})]}),e.jsxs("button",{type:"submit",className:"qs-btn qs-btn--primary",disabled:_,children:[e.jsx("span",{className:"material-symbols-outlined",children:"shuffle"}),_?"Loading...":"Fetch"]})]}),_?e.jsx("div",{className:"qs-detail-loading",children:"Loading random questions..."}):e.jsx(J,{questions:U})]})]}),Se&&e.jsx(Ke,{title:I?"Edit quiz set":"Create quiz set",categories:u,initialValue:Ee,isSaving:re,onClose:ge,onSubmit:De}),z&&e.jsx(Je,{title:z.title,categories:u,initialValue:z.initialValue,isSaving:re,onClose:()=>F(null),onSubmit:Fe}),e.jsx("style",{children:We})]})}function je(t,a,n){const i=a.trim().toLowerCase();return t.filter(l=>{const b=!i||l.title.toLowerCase().includes(i),c=n==="all"||l.categoryId===n;return b&&c})}const We=`
.qs-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
  height: 100%;
  min-height: 0;
  font-family: 'Inter', sans-serif;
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
  background: #fff;
  color: #0b0b0d;
  border-color: #fff;
}
.qs-btn--primary:hover:not(:disabled) { background: #e8e8e8; }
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
  background: rgba(18,18,18,0.55);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 13px;
  font-weight: 700;
}
.qs-tabs button.active,
.qs-tabs button:hover {
  color: #fff;
  border-color: rgba(180,197,255,0.45);
  background: rgba(180,197,255,0.12);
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
  background: rgba(18,18,18,0.72);
  backdrop-filter: blur(18px);
  border: 1px solid rgba(255,255,255,0.09);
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
  border-color: rgba(180,197,255,0.55);
}
.qs-toolbar select option,
.qs-form select option,
.qs-random-form select option {
  background: #16161a;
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
  border-color: rgba(180,197,255,0.45);
  background: rgba(180,197,255,0.08);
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
  color: #bfdbfe;
  background: rgba(59,130,246,0.12);
  border: 1px solid rgba(96,165,250,0.28);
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
.qs-difficulty--mixed { color: #c4b5fd; border-color: rgba(139,92,246,0.34); background: rgba(139,92,246,0.08); }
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
  color: #bfdbfe;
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
  border-left: 2px solid rgba(180,197,255,0.45);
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
  background: rgba(20,20,23,0.98);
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
  accent-color: #b4c5ff;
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
.qs-option-row {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) 38px 34px;
  gap: 8px;
  align-items: center;
}
.qs-option-key {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #bfdbfe;
  background: rgba(59,130,246,0.12);
  border: 1px solid rgba(96,165,250,0.22);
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
    grid-template-columns: 32px minmax(0, 1fr) 36px 32px;
  }
}
`;export{Ze as default};
