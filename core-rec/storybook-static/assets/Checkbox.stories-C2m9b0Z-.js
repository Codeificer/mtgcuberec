import{j as e,r as S}from"./iframe-DN7-6hUC.js";import{C as a}from"./checkbox-BDEE6x8Q.js";import{L as g}from"./label-Bslq4Gmh.js";import"./preload-helper-Dp1pzeXC.js";import"./index-eCsdXym0.js";import"./index-D59_zoid.js";import"./index-CF_YoujL.js";import"./index-B50ebUk_.js";import"./index-neBNJ6iE.js";import"./index-sE7MnIa-.js";import"./index-Biwj68uP.js";import"./index-8JG0yVXu.js";import"./utils-BqgDl_eh.js";import"./check-DX-3AX8U.js";import"./createLucideIcon-CdwWsAfb.js";import"./index-2EtZgCa6.js";var i,n,l,m,p,u,h,v,_,b,C,k,x,f,L;const J={title:"UI/Checkbox",component:a,tags:["autodocs"]},s={render:()=>e.jsx(a,{})},t={render:()=>e.jsx(a,{defaultChecked:!0})},o={render:()=>e.jsx(a,{disabled:!0})},d={render:()=>{const[r,j]=S.useState(!1);return e.jsxs("div",{className:"flex items-center gap-2",children:[e.jsx(a,{id:"cb",checked:r,onCheckedChange:D=>j(!!D)}),e.jsx(g,{htmlFor:"cb",children:"Accept terms and conditions"})]})}},c={render:()=>e.jsx("div",{className:"space-y-2",children:["Artifacts","Creatures","Enchantments","Instants","Lands"].map(r=>e.jsxs("div",{className:"flex items-center gap-2",children:[e.jsx(a,{id:r,defaultChecked:r==="Creatures"}),e.jsx(g,{htmlFor:r,children:r})]},r))})};s.parameters={...s.parameters,docs:{...(i=s.parameters)===null||i===void 0?void 0:i.docs,source:{originalSource:`{
  render: () => <Checkbox />
}`,...(l=s.parameters)===null||l===void 0||(n=l.docs)===null||n===void 0?void 0:n.source}}};t.parameters={...t.parameters,docs:{...(m=t.parameters)===null||m===void 0?void 0:m.docs,source:{originalSource:`{
  render: () => <Checkbox defaultChecked />
}`,...(u=t.parameters)===null||u===void 0||(p=u.docs)===null||p===void 0?void 0:p.source}}};o.parameters={...o.parameters,docs:{...(h=o.parameters)===null||h===void 0?void 0:h.docs,source:{originalSource:`{
  render: () => <Checkbox disabled />
}`,...(_=o.parameters)===null||_===void 0||(v=_.docs)===null||v===void 0?void 0:v.source}}};d.parameters={...d.parameters,docs:{...(b=d.parameters)===null||b===void 0?void 0:b.docs,source:{originalSource:`{
  render: () => {
    const [checked, setChecked] = useState(false);
    return <div className="flex items-center gap-2">
        <Checkbox id="cb" checked={checked} onCheckedChange={v => setChecked(!!v)} />
        <Label htmlFor="cb">Accept terms and conditions</Label>
      </div>;
  }
}`,...(k=d.parameters)===null||k===void 0||(C=k.docs)===null||C===void 0?void 0:C.source}}};c.parameters={...c.parameters,docs:{...(x=c.parameters)===null||x===void 0?void 0:x.docs,source:{originalSource:`{
  render: () => <div className="space-y-2">
      {['Artifacts', 'Creatures', 'Enchantments', 'Instants', 'Lands'].map(t => <div key={t} className="flex items-center gap-2">
          <Checkbox id={t} defaultChecked={t === 'Creatures'} />
          <Label htmlFor={t}>{t}</Label>
        </div>)}
    </div>
}`,...(L=c.parameters)===null||L===void 0||(f=L.docs)===null||f===void 0?void 0:f.source}}};const K=["Default","Checked","Disabled","WithLabel","Group"];export{t as Checked,s as Default,o as Disabled,c as Group,d as WithLabel,K as __namedExportsOrder,J as default};
