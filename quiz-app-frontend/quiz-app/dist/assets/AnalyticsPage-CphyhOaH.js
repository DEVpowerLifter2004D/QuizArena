import{u as n,r as l,j as a,A as r}from"./index-c7X_IAyf.js";const o=[{name:"REST API",accuracy:48},{name:"Authentication",accuracy:61},{name:"HTTP Protocol",accuracy:72},{name:"C# Basics",accuracy:91}],d=[{type:"test",title:"Test REST API",score:"78%",time:"Hôm nay"},{type:"practice",title:"Practice HTTP Protocol",score:"91%",time:"Hôm qua"},{type:"exam",title:"Exam #03",score:"72%",time:"24/08"},{type:"flashcard",title:"Flashcards Authentication",score:"18 / 20 đã thuộc",time:"23/08"}];function f(){const c=n(),[t,e]=l.useState("7d");return a.jsx(r,{children:a.jsxs("div",{className:"analytics-page",children:[a.jsx("style",{children:p}),a.jsx("div",{className:"analytics-header",children:a.jsxs("h1",{className:"analytics-title",children:[a.jsx("span",{className:"material-symbols-outlined",children:"bar_chart"}),"Thống kê học tập"]})}),a.jsxs("div",{className:"analytics-summary",children:[a.jsxs("div",{className:"analytics-card",children:[a.jsx("span",{className:"analytics-card-value",children:248}),a.jsx("span",{className:"analytics-card-label",children:"Tổng câu đã làm"})]}),a.jsxs("div",{className:"analytics-card analytics-card--accent",children:[a.jsxs("span",{className:"analytics-card-value",children:[78,"%"]}),a.jsx("span",{className:"analytics-card-label",children:"Độ chính xác"})]}),a.jsxs("div",{className:"analytics-card analytics-card--fire",children:[a.jsxs("span",{className:"analytics-card-value",children:[6," 🔥"]}),a.jsx("span",{className:"analytics-card-label",children:"Chuỗi học"})]}),a.jsxs("div",{className:"analytics-card",children:[a.jsxs("span",{className:"analytics-card-value",children:[12," giờ"]}),a.jsx("span",{className:"analytics-card-label",children:"Thời gian học"})]})]}),a.jsxs("div",{className:"analytics-section",children:[a.jsxs("div",{className:"analytics-section-header",children:[a.jsxs("h2",{className:"analytics-section-title",children:[a.jsx("span",{className:"material-symbols-outlined",children:"trending_up"}),"Tiến độ của bạn"]}),a.jsx("div",{className:"analytics-filters",children:["7d","30d","all"].map(s=>a.jsx("button",{className:`analytics-filter ${t===s?"active":""}`,onClick:()=>e(s),children:s==="7d"?"7 ngày":s==="30d"?"30 ngày":"Tất cả"},s))})]}),a.jsx("div",{className:"analytics-chart",children:a.jsxs("div",{className:"analytics-chart-placeholder",children:[a.jsxs("svg",{viewBox:"0 0 400 120",className:"analytics-chart-svg",children:[a.jsx("defs",{children:a.jsxs("linearGradient",{id:"chartGrad",x1:"0",y1:"0",x2:"0",y2:"1",children:[a.jsx("stop",{offset:"0%",stopColor:"#FF4D3D",stopOpacity:"0.3"}),a.jsx("stop",{offset:"100%",stopColor:"#FF4D3D",stopOpacity:"0"})]})}),a.jsx("path",{d:"M0,100 C30,95 60,80 100,70 C140,60 170,55 200,40 C230,25 260,35 300,30 C340,25 370,20 400,15 L400,120 L0,120 Z",fill:"url(#chartGrad)"}),a.jsx("path",{d:"M0,100 C30,95 60,80 100,70 C140,60 170,55 200,40 C230,25 260,35 300,30 C340,25 370,20 400,15",fill:"none",stroke:"#FF4D3D",strokeWidth:"2.5",strokeLinecap:"round"}),a.jsx("circle",{cx:"400",cy:"15",r:"4",fill:"#FF4D3D"})]}),a.jsxs("div",{className:"analytics-chart-labels",children:[a.jsx("span",{children:"T2"}),a.jsx("span",{children:"T3"}),a.jsx("span",{children:"T4"}),a.jsx("span",{children:"T5"}),a.jsx("span",{children:"T6"}),a.jsx("span",{children:"T7"}),a.jsx("span",{children:"CN"})]})]})})]}),a.jsxs("div",{className:"analytics-section",children:[a.jsxs("h2",{className:"analytics-section-title",children:[a.jsx("span",{className:"material-symbols-outlined",children:"warning"}),"Chủ đề cần cải thiện"]}),a.jsx("div",{className:"analytics-topics",children:o.map(s=>{const i=s.accuracy<50?"#EF4444":s.accuracy<70?"#FBBF24":"#22C55E";return a.jsxs("div",{className:"analytics-topic",children:[a.jsxs("div",{className:"analytics-topic-info",children:[a.jsx("span",{className:"analytics-topic-name",children:s.name}),a.jsxs("span",{className:"analytics-topic-pct",style:{color:i},children:[s.accuracy,"%"]})]}),a.jsx("div",{className:"analytics-topic-bar",children:a.jsx("div",{style:{width:`${s.accuracy}%`,background:i}})})]},s.name)})})]}),a.jsxs("div",{className:"analytics-section analytics-recommendation",children:[a.jsxs("h2",{className:"analytics-section-title",children:[a.jsx("span",{className:"material-symbols-outlined",children:"lightbulb"}),"Gợi ý cho bạn"]}),a.jsxs("p",{className:"analytics-rec-text",children:["Bạn đang yếu ở chủ đề ",a.jsx("strong",{children:"REST API"}),". Bạn đã sai 12 trong 25 câu."]}),a.jsxs("button",{className:"analytics-btn analytics-btn--primary",onClick:()=>c("/quiz-sets"),children:[a.jsx("span",{className:"material-symbols-outlined",children:"local_fire_department"}),"Ôn REST API"]})]}),a.jsxs("div",{className:"analytics-section",children:[a.jsxs("h2",{className:"analytics-section-title",children:[a.jsx("span",{className:"material-symbols-outlined",children:"history"}),"Hoạt động gần đây"]}),a.jsx("div",{className:"analytics-activities",children:d.map((s,i)=>a.jsxs("div",{className:"analytics-activity",children:[a.jsx("span",{className:"analytics-activity-icon material-symbols-outlined",children:s.type==="test"?"quiz":s.type==="practice"?"school":s.type==="exam"?"emoji_events":"style"}),a.jsxs("div",{className:"analytics-activity-info",children:[a.jsx("span",{className:"analytics-activity-title",children:s.title}),a.jsx("span",{className:"analytics-activity-score",children:s.score})]}),a.jsx("span",{className:"analytics-activity-time",children:s.time})]},i))})]})]})})}const p=`
.analytics-page {
  padding: 24px;
  max-width: 1100px;
  margin: 0 auto;
}
.analytics-page .material-symbols-outlined { font-size: 20px; }

.analytics-header {
  margin-bottom: 24px;
}
.analytics-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 26px;
  font-weight: 700;
  color: #fff;
}

.analytics-summary {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 32px;
}
.analytics-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 20px;
  border-radius: 16px;
  border: 1px solid rgba(255,255,255,0.06);
  background: rgba(255,255,255,0.03);
}
.analytics-card--accent {
  border-color: rgba(255,77,61,0.2);
  background: rgba(255,77,61,0.06);
}
.analytics-card--fire {
  border-color: rgba(251,191,36,0.2);
  background: rgba(251,191,36,0.06);
}
.analytics-card-value {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 32px;
  font-weight: 700;
  color: #fff;
}
.analytics-card-label {
  font-size: 13px;
  color: #888;
}

.analytics-section {
  margin-bottom: 28px;
}
.analytics-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.analytics-section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 18px;
  font-weight: 700;
  color: #fff;
  margin-bottom: 16px;
}
.analytics-section-header .analytics-section-title { margin-bottom: 0; }

.analytics-filters {
  display: flex;
  gap: 6px;
}
.analytics-filter {
  padding: 6px 14px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: #888;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
}
.analytics-filter:hover { background: rgba(255,255,255,0.06); color: #ccc; }
.analytics-filter.active {
  background: rgba(255,77,61,0.12);
  border-color: rgba(255,77,61,0.3);
  color: #FF4D3D;
}

.analytics-chart {
  padding: 24px;
  border-radius: 16px;
  border: 1px solid rgba(255,255,255,0.06);
  background: rgba(255,255,255,0.03);
}
.analytics-chart-placeholder {
  position: relative;
}
.analytics-chart-svg {
  width: 100%;
  height: auto;
}
.analytics-chart-labels {
  display: flex;
  justify-content: space-between;
  padding: 8px 0 0;
  font-size: 12px;
  color: #555;
}

.analytics-topics {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.analytics-topic {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 18px;
  border-radius: 12px;
  border: 1px solid rgba(255,255,255,0.06);
  background: rgba(255,255,255,0.03);
}
.analytics-topic-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.analytics-topic-name {
  font-size: 14px;
  font-weight: 600;
  color: #ccc;
}
.analytics-topic-pct {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
}
.analytics-topic-bar {
  height: 6px;
  border-radius: 3px;
  background: rgba(255,255,255,0.06);
  overflow: hidden;
}
.analytics-topic-bar > div {
  height: 100%;
  border-radius: 3px;
  transition: width 0.4s ease;
}

.analytics-recommendation {
  padding: 24px;
  border-radius: 16px;
  border: 1px solid rgba(255,77,61,0.15);
  background: rgba(255,77,61,0.04);
}
.analytics-rec-text {
  font-size: 15px;
  color: #aaa;
  line-height: 1.6;
  margin-bottom: 16px;
}
.analytics-rec-text strong { color: #FF4D3D; }

.analytics-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: 10px;
  border: none;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
}
.analytics-btn--primary {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  color: #fff;
}
.analytics-btn--primary:hover { filter: brightness(1.1); }

.analytics-activities {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.analytics-activity {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.04);
  background: rgba(255,255,255,0.02);
}
.analytics-activity-icon {
  font-size: 18px;
  color: #888;
}
.analytics-activity-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.analytics-activity-title {
  font-size: 14px;
  font-weight: 500;
  color: #ccc;
}
.analytics-activity-score {
  font-size: 12px;
  color: #22C55E;
}
.analytics-activity-time {
  font-size: 12px;
  color: #555;
}
`;export{f as default};
