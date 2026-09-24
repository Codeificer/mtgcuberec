import{j as s}from"./iframe-DN7-6hUC.js";import{T as u}from"./textarea-CkYxIJ-j.js";import{L as _}from"./label-Bslq4Gmh.js";import"./preload-helper-Dp1pzeXC.js";import"./utils-BqgDl_eh.js";import"./index-8JG0yVXu.js";import"./index-eCsdXym0.js";import"./index-2EtZgCa6.js";var o,t,l,d,i,m,n,p,c;const y={title:"UI/Textarea",component:u,tags:["autodocs"],argTypes:{disabled:{control:"boolean"},placeholder:{control:"text"},rows:{control:{type:"number",min:1,max:20}}}},e={args:{placeholder:"Write something…",rows:4}},r={args:{placeholder:"Disabled",disabled:!0}},a={render:()=>s.jsxs("div",{className:"space-y-1 w-80",children:[s.jsx(_,{htmlFor:"msg",children:"Message"}),s.jsx(u,{id:"msg",placeholder:"Type your message…",rows:4})]})};e.parameters={...e.parameters,docs:{...(o=e.parameters)===null||o===void 0?void 0:o.docs,source:{originalSource:`{
  args: {
    placeholder: 'Write something…',
    rows: 4
  }
}`,...(l=e.parameters)===null||l===void 0||(t=l.docs)===null||t===void 0?void 0:t.source}}};r.parameters={...r.parameters,docs:{...(d=r.parameters)===null||d===void 0?void 0:d.docs,source:{originalSource:`{
  args: {
    placeholder: 'Disabled',
    disabled: true
  }
}`,...(m=r.parameters)===null||m===void 0||(i=m.docs)===null||i===void 0?void 0:i.source}}};a.parameters={...a.parameters,docs:{...(n=a.parameters)===null||n===void 0?void 0:n.docs,source:{originalSource:`{
  render: () => <div className="space-y-1 w-80">
      <Label htmlFor="msg">Message</Label>
      <Textarea id="msg" placeholder="Type your message…" rows={4} />
    </div>
}`,...(c=a.parameters)===null||c===void 0||(p=c.docs)===null||p===void 0?void 0:p.source}}};const w=["Default","Disabled","WithLabel"];export{e as Default,r as Disabled,a as WithLabel,w as __namedExportsOrder,y as default};
