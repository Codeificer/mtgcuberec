import{j as e,r as b}from"./iframe-DN7-6hUC.js";import{M as r,c as E,a as O}from"./card-display-controls-bFvPMho_.js";import"./preload-helper-Dp1pzeXC.js";import"./button-BXT2RbIQ.js";import"./index-eCsdXym0.js";import"./index-2EtZgCa6.js";import"./utils-BqgDl_eh.js";import"./index-8JG0yVXu.js";import"./image-DRN0ToYy.js";import"./card-Bz35xxM8.js";import"./select-BxDS8bk-.js";import"./index-BdQq_4o_.js";import"./index-CF_YoujL.js";import"./index-B50ebUk_.js";import"./index-C-2lSqJO.js";import"./index-D59_zoid.js";import"./index-DXSEp3eu.js";import"./index-BV2NVYpw.js";import"./Combination-EYU60eSt.js";import"./index-B2757Sqf.js";import"./index-DzkYVM1t.js";import"./index-sE7MnIa-.js";import"./index-Biwj68uP.js";import"./index-neBNJ6iE.js";import"./index-DEMZj12L.js";import"./chevron-down-DjS0nOa3.js";import"./createLucideIcon-CdwWsAfb.js";import"./check-DX-3AX8U.js";var p,v,u,C,g,w,_,x,y,T,M,f,G,V,A,N,S,L,I,B,j,h,R,H;const ge={title:"Components/MTGCard",component:r,tags:["autodocs"],argTypes:{viewMode:{control:"radio",options:["image","text"]},rarity:{control:"select",options:["common","uncommon","rare","mythic"]},showHoverPreview:{control:"boolean"}}},o={name:"Lightning Bolt",imageUrl:"https://cards.scryfall.io/normal/front/e/3/e3285e6b-3e79-4d7c-bf96-d920f973b122.jpg",manaCost:"{R}",type:"Instant",colors:["R"],rarity:"common",oracleText:"Lightning Bolt deals 3 damage to any target."},U={name:"Serra Angel",imageUrl:"https://cards.scryfall.io/normal/front/4/4/44f75e0c-2bb1-4b31-98c5-c6afe3e50923.jpg",manaCost:"{3}{W}{W}",type:"Creature — Angel",colors:["W"],rarity:"uncommon",power:"4",toughness:"4",oracleText:"Flying, vigilance"},P={name:"Black Lotus",imageUrl:"https://cards.scryfall.io/normal/front/b/d/bd8fa327-dd41-4737-8f19-2cf5eb2a7596.jpg",manaCost:"{0}",type:"Artifact",colors:[],rarity:"rare",oracleText:"{T}, Sacrifice Black Lotus: Add three mana of any one color."},a={args:{...o,viewMode:"image"}},t={args:{...o,viewMode:"text"}},s={args:{...U,viewMode:"image"}},i={args:{...P,viewMode:"image"}},m={args:{...o,showHoverPreview:!1}},d={render:()=>e.jsxs("div",{className:"flex flex-wrap gap-3",children:[e.jsx(r,{name:"White Card",manaCost:"{W}",type:"Creature",colors:["W"],rarity:"common",viewMode:"text"}),e.jsx(r,{name:"Blue Card",manaCost:"{U}",type:"Instant",colors:["U"],rarity:"common",viewMode:"text"}),e.jsx(r,{name:"Black Card",manaCost:"{B}",type:"Sorcery",colors:["B"],rarity:"common",viewMode:"text"}),e.jsx(r,{name:"Red Card",manaCost:"{R}",type:"Instant",colors:["R"],rarity:"common",viewMode:"text"}),e.jsx(r,{name:"Green Card",manaCost:"{G}",type:"Creature",colors:["G"],rarity:"common",viewMode:"text"}),e.jsx(r,{name:"Gold Card",manaCost:"{W}{U}",type:"Creature",colors:["W","U"],rarity:"rare",viewMode:"text"}),e.jsx(r,{name:"Artifact",manaCost:"{2}",type:"Artifact",colors:[],rarity:"uncommon",viewMode:"text"})]})},n={render:()=>{const[l,W]=b.useState("image");return e.jsxs("div",{className:"space-y-4",children:[e.jsx(O,{mode:l,onChange:W}),e.jsxs("div",{className:"flex gap-3 flex-wrap",children:[e.jsx(r,{...o,viewMode:l}),e.jsx(r,{...U,viewMode:l})]})]})}},c={name:"CardTextView",render:()=>e.jsx(E,{...o})};a.parameters={...a.parameters,docs:{...(p=a.parameters)===null||p===void 0?void 0:p.docs,source:{originalSource:`{
  args: {
    ...LIGHTNING_BOLT,
    viewMode: 'image'
  }
}`,...(u=a.parameters)===null||u===void 0||(v=u.docs)===null||v===void 0?void 0:v.source}}};t.parameters={...t.parameters,docs:{...(C=t.parameters)===null||C===void 0?void 0:C.docs,source:{originalSource:`{
  args: {
    ...LIGHTNING_BOLT,
    viewMode: 'text'
  }
}`,...(w=t.parameters)===null||w===void 0||(g=w.docs)===null||g===void 0?void 0:g.source}}};s.parameters={...s.parameters,docs:{...(_=s.parameters)===null||_===void 0?void 0:_.docs,source:{originalSource:`{
  args: {
    ...SERRA_ANGEL,
    viewMode: 'image'
  }
}`,...(y=s.parameters)===null||y===void 0||(x=y.docs)===null||x===void 0?void 0:x.source}}};i.parameters={...i.parameters,docs:{...(T=i.parameters)===null||T===void 0?void 0:T.docs,source:{originalSource:`{
  args: {
    ...BLACK_LOTUS,
    viewMode: 'image'
  }
}`,...(f=i.parameters)===null||f===void 0||(M=f.docs)===null||M===void 0?void 0:M.source}}};m.parameters={...m.parameters,docs:{...(G=m.parameters)===null||G===void 0?void 0:G.docs,source:{originalSource:`{
  args: {
    ...LIGHTNING_BOLT,
    showHoverPreview: false
  }
}`,...(A=m.parameters)===null||A===void 0||(V=A.docs)===null||V===void 0?void 0:V.source}}};d.parameters={...d.parameters,docs:{...(N=d.parameters)===null||N===void 0?void 0:N.docs,source:{originalSource:`{
  render: () => <div className="flex flex-wrap gap-3">
      <MTGCard name="White Card" manaCost="{W}" type="Creature" colors={['W']} rarity="common" viewMode="text" />
      <MTGCard name="Blue Card" manaCost="{U}" type="Instant" colors={['U']} rarity="common" viewMode="text" />
      <MTGCard name="Black Card" manaCost="{B}" type="Sorcery" colors={['B']} rarity="common" viewMode="text" />
      <MTGCard name="Red Card" manaCost="{R}" type="Instant" colors={['R']} rarity="common" viewMode="text" />
      <MTGCard name="Green Card" manaCost="{G}" type="Creature" colors={['G']} rarity="common" viewMode="text" />
      <MTGCard name="Gold Card" manaCost="{W}{U}" type="Creature" colors={['W', 'U']} rarity="rare" viewMode="text" />
      <MTGCard name="Artifact" manaCost="{2}" type="Artifact" colors={[]} rarity="uncommon" viewMode="text" />
    </div>
}`,...(L=d.parameters)===null||L===void 0||(S=L.docs)===null||S===void 0?void 0:S.source}}};n.parameters={...n.parameters,docs:{...(I=n.parameters)===null||I===void 0?void 0:I.docs,source:{originalSource:`{
  render: () => {
    const [mode, setMode] = useState<ViewMode>('image');
    return <div className="space-y-4">
        <CardViewToggle mode={mode} onChange={setMode} />
        <div className="flex gap-3 flex-wrap">
          <MTGCard {...LIGHTNING_BOLT} viewMode={mode} />
          <MTGCard {...SERRA_ANGEL} viewMode={mode} />
        </div>
      </div>;
  }
}`,...(j=n.parameters)===null||j===void 0||(B=j.docs)===null||B===void 0?void 0:B.source}}};c.parameters={...c.parameters,docs:{...(h=c.parameters)===null||h===void 0?void 0:h.docs,source:{originalSource:`{
  name: 'CardTextView',
  render: () => <CardTextView {...LIGHTNING_BOLT} />
}`,...(H=c.parameters)===null||H===void 0||(R=H.docs)===null||R===void 0?void 0:R.source}}};const we=["ImageView","TextView","Creature","Artifact","NoHoverPreview","AllColors","ViewToggle","CardTextViewStory"];export{d as AllColors,i as Artifact,c as CardTextViewStory,s as Creature,a as ImageView,m as NoHoverPreview,t as TextView,n as ViewToggle,we as __namedExportsOrder,ge as default};
