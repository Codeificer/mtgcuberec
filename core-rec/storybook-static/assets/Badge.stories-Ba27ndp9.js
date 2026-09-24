import{j as S}from"./iframe-DN7-6hUC.js";import{B as x}from"./badge-CKtt-X3C.js";import"./preload-helper-Dp1pzeXC.js";import"./index-2EtZgCa6.js";import"./utils-BqgDl_eh.js";var n,i,d,l,c,u,v,p,m,_,g,f,y,h,D;const U={title:"UI/Badge",component:x,tags:["autodocs"],argTypes:{variant:{control:"select",options:["default","secondary","outline","destructive"]}}},r={args:{children:"Badge",variant:"default"}},a={args:{children:"Secondary",variant:"secondary"}},t={args:{children:"Outline",variant:"outline"}},s={args:{children:"Destructive",variant:"destructive"}},o={render:()=>S.jsx("div",{className:"flex flex-wrap gap-2",children:["default","secondary","outline","destructive"].map(e=>S.jsx(x,{variant:e,children:e.charAt(0).toUpperCase()+e.slice(1)},e))})};r.parameters={...r.parameters,docs:{...(n=r.parameters)===null||n===void 0?void 0:n.docs,source:{originalSource:`{
  args: {
    children: 'Badge',
    variant: 'default'
  }
}`,...(d=r.parameters)===null||d===void 0||(i=d.docs)===null||i===void 0?void 0:i.source}}};a.parameters={...a.parameters,docs:{...(l=a.parameters)===null||l===void 0?void 0:l.docs,source:{originalSource:`{
  args: {
    children: 'Secondary',
    variant: 'secondary'
  }
}`,...(u=a.parameters)===null||u===void 0||(c=u.docs)===null||c===void 0?void 0:c.source}}};t.parameters={...t.parameters,docs:{...(v=t.parameters)===null||v===void 0?void 0:v.docs,source:{originalSource:`{
  args: {
    children: 'Outline',
    variant: 'outline'
  }
}`,...(m=t.parameters)===null||m===void 0||(p=m.docs)===null||p===void 0?void 0:p.source}}};s.parameters={...s.parameters,docs:{...(_=s.parameters)===null||_===void 0?void 0:_.docs,source:{originalSource:`{
  args: {
    children: 'Destructive',
    variant: 'destructive'
  }
}`,...(f=s.parameters)===null||f===void 0||(g=f.docs)===null||g===void 0?void 0:g.source}}};o.parameters={...o.parameters,docs:{...(y=o.parameters)===null||y===void 0?void 0:y.docs,source:{originalSource:`{
  render: () => <div className="flex flex-wrap gap-2">
      {(['default', 'secondary', 'outline', 'destructive'] as const).map(v => <Badge key={v} variant={v}>{v.charAt(0).toUpperCase() + v.slice(1)}</Badge>)}
    </div>
}`,...(D=o.parameters)===null||D===void 0||(h=D.docs)===null||h===void 0?void 0:h.source}}};const w=["Default","Secondary","Outline","Destructive","AllVariants"];export{o as AllVariants,r as Default,s as Destructive,t as Outline,a as Secondary,w as __namedExportsOrder,U as default};
