import{r as s,j as e}from"./iframe-DN7-6hUC.js";import{C as y,S as C,a as _}from"./card-display-controls-bFvPMho_.js";import"./preload-helper-Dp1pzeXC.js";import"./button-BXT2RbIQ.js";import"./index-eCsdXym0.js";import"./index-2EtZgCa6.js";import"./utils-BqgDl_eh.js";import"./index-8JG0yVXu.js";import"./image-DRN0ToYy.js";import"./card-Bz35xxM8.js";import"./select-BxDS8bk-.js";import"./index-BdQq_4o_.js";import"./index-CF_YoujL.js";import"./index-B50ebUk_.js";import"./index-C-2lSqJO.js";import"./index-D59_zoid.js";import"./index-DXSEp3eu.js";import"./index-BV2NVYpw.js";import"./Combination-EYU60eSt.js";import"./index-B2757Sqf.js";import"./index-DzkYVM1t.js";import"./index-sE7MnIa-.js";import"./index-Biwj68uP.js";import"./index-neBNJ6iE.js";import"./index-DEMZj12L.js";import"./chevron-down-DjS0nOa3.js";import"./createLucideIcon-CdwWsAfb.js";import"./check-DX-3AX8U.js";var m,l,c,p,S,g,u,v,x;const W={title:"Components/CardDisplayControls",tags:["autodocs"]},a={render:()=>{const[r,o]=s.useState("md"),[t,n]=s.useState("image");return e.jsxs("div",{className:"space-y-3",children:[e.jsx(y,{cardSize:r,onCardSizeChange:o,viewMode:t,onViewModeChange:n}),e.jsxs("p",{className:"text-sm text-muted-foreground",children:["Size: ",e.jsx("strong",{children:r})," · Mode: ",e.jsx("strong",{children:t})]})]})}},i={name:"SortSelect",render:()=>{const[r,o]=s.useState("name"),[t,n]=s.useState("asc");return e.jsxs("div",{className:"space-y-2",children:[e.jsx(C,{sortBy:r,onSortChange:o,sortDir:t,onSortDirChange:n}),e.jsxs("p",{className:"text-sm text-muted-foreground",children:["Sorting by ",e.jsx("strong",{children:r})," (",t,")"]})]})}},d={name:"CardViewToggle",render:()=>{const[r,o]=s.useState("image");return e.jsxs("div",{className:"space-y-2",children:[e.jsx(_,{mode:r,onChange:o}),e.jsxs("p",{className:"text-sm text-muted-foreground",children:["Mode: ",e.jsx("strong",{children:r})]})]})}};a.parameters={...a.parameters,docs:{...(m=a.parameters)===null||m===void 0?void 0:m.docs,source:{originalSource:`{
  render: () => {
    const [cardSize, setCardSize] = useState<CardSize>('md');
    const [viewMode, setViewMode] = useState<ViewMode>('image');
    return <div className="space-y-3">
        <CardDisplayControls cardSize={cardSize} onCardSizeChange={setCardSize} viewMode={viewMode} onViewModeChange={setViewMode} />
        <p className="text-sm text-muted-foreground">Size: <strong>{cardSize}</strong> · Mode: <strong>{viewMode}</strong></p>
      </div>;
  }
}`,...(c=a.parameters)===null||c===void 0||(l=c.docs)===null||l===void 0?void 0:l.source}}};i.parameters={...i.parameters,docs:{...(p=i.parameters)===null||p===void 0?void 0:p.docs,source:{originalSource:`{
  name: 'SortSelect',
  render: () => {
    const [sortBy, setSortBy] = useState<SortBy>('name');
    const [sortDir, setSortDir] = useState<SortDir>('asc');
    return <div className="space-y-2">
        <SortSelect sortBy={sortBy} onSortChange={setSortBy} sortDir={sortDir} onSortDirChange={setSortDir} />
        <p className="text-sm text-muted-foreground">Sorting by <strong>{sortBy}</strong> ({sortDir})</p>
      </div>;
  }
}`,...(g=i.parameters)===null||g===void 0||(S=g.docs)===null||S===void 0?void 0:S.source}}};d.parameters={...d.parameters,docs:{...(u=d.parameters)===null||u===void 0?void 0:u.docs,source:{originalSource:`{
  name: 'CardViewToggle',
  render: () => {
    const [mode, setMode] = useState<ViewMode>('image');
    return <div className="space-y-2">
        <CardViewToggle mode={mode} onChange={setMode} />
        <p className="text-sm text-muted-foreground">Mode: <strong>{mode}</strong></p>
      </div>;
  }
}`,...(x=d.parameters)===null||x===void 0||(v=x.docs)===null||v===void 0?void 0:v.source}}};const X=["FullToolbar","SortSelectStory","ViewToggleStory"];export{a as FullToolbar,i as SortSelectStory,d as ViewToggleStory,X as __namedExportsOrder,W as default};
