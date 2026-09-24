import{j as g}from"./iframe-DN7-6hUC.js";import{c as A}from"./utils-BqgDl_eh.js";import{E as L}from"./external-link-BIaATr6O.js";import"./preload-helper-Dp1pzeXC.js";import"./createLucideIcon-CdwWsAfb.js";var T={},s;const v=(s=T.NEXT_PUBLIC_TCGPLAYER_AFFILIATE_ID)!==null&&s!==void 0?s:"",N="affiliate",y="mtgcuberec",E="mtgcuberec";function h(o){const e=new URLSearchParams({q:o,utm_medium:N,utm_source:y,utm_campaign:E});return v&&e.set("partner",v),`https://www.tcgplayer.com/search/magic/product?${e.toString()}`}function f({cardName:o,className:e}){return g.jsxs("a",{href:h(o),target:"_blank",rel:"noopener noreferrer",onClick:B=>B.stopPropagation(),className:A("inline-flex items-center gap-1.5 rounded-md px-3 py-1.5","bg-[#E35A1B] text-xs font-semibold text-white hover:bg-[#c94e17]","whitespace-nowrap transition-colors",e),children:[g.jsx(L,{className:"h-3 w-3 shrink-0"}),"Buy on TCGPlayer"]})}f.__docgenInfo={description:"",methods:[],displayName:"TcgPlayerBuyButton",props:{cardName:{required:!0,tsType:{name:"string"},description:""},className:{required:!1,tsType:{name:"string"},description:""}}};var n,c,i,l,m,d,u,p,_;const C={title:"Components/TcgPlayerBuyButton",component:f,tags:["autodocs"],argTypes:{cardName:{control:"text"}}},r={args:{cardName:"Lightning Bolt"}},a={args:{cardName:"Black Lotus"}},t={args:{cardName:"Serra Angel"}};r.parameters={...r.parameters,docs:{...(n=r.parameters)===null||n===void 0?void 0:n.docs,source:{originalSource:`{
  args: {
    cardName: 'Lightning Bolt'
  }
}`,...(i=r.parameters)===null||i===void 0||(c=i.docs)===null||c===void 0?void 0:c.source}}};a.parameters={...a.parameters,docs:{...(l=a.parameters)===null||l===void 0?void 0:l.docs,source:{originalSource:`{
  args: {
    cardName: 'Black Lotus'
  }
}`,...(d=a.parameters)===null||d===void 0||(m=d.docs)===null||m===void 0?void 0:m.source}}};t.parameters={...t.parameters,docs:{...(u=t.parameters)===null||u===void 0?void 0:u.docs,source:{originalSource:`{
  args: {
    cardName: 'Serra Angel'
  }
}`,...(_=t.parameters)===null||_===void 0||(p=_.docs)===null||p===void 0?void 0:p.source}}};const U=["Default","BlackLotus","SerraAngel"];export{a as BlackLotus,r as Default,t as SerraAngel,U as __namedExportsOrder,C as default};
