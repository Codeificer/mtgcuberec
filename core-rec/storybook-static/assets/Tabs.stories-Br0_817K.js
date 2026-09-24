import{j as e}from"./iframe-DN7-6hUC.js";import{T as u,a as p,b as r,c as n}from"./tabs-BXB6XTVm.js";import"./preload-helper-Dp1pzeXC.js";import"./index-CF_YoujL.js";import"./index-B50ebUk_.js";import"./index-D59_zoid.js";import"./index-Bo0hLdj8.js";import"./index-C-2lSqJO.js";import"./index-eCsdXym0.js";import"./index-B2757Sqf.js";import"./index-8JG0yVXu.js";import"./index-BV2NVYpw.js";import"./index-Biwj68uP.js";import"./utils-BqgDl_eh.js";var l,o,i,c,m,b;const A={title:"UI/Tabs",component:u,tags:["autodocs"]},s={render:()=>e.jsxs(u,{defaultValue:"tab1",className:"w-96",children:[e.jsxs(p,{children:[e.jsx(r,{value:"tab1",children:"Tab One"}),e.jsx(r,{value:"tab2",children:"Tab Two"}),e.jsx(r,{value:"tab3",children:"Tab Three"})]}),e.jsx(n,{value:"tab1",className:"p-2",children:e.jsx("p",{className:"text-sm",children:"Content for the first tab."})}),e.jsx(n,{value:"tab2",className:"p-2",children:e.jsx("p",{className:"text-sm",children:"Content for the second tab."})}),e.jsx(n,{value:"tab3",className:"p-2",children:e.jsx("p",{className:"text-sm",children:"Content for the third tab."})})]})},t={render:()=>e.jsxs(u,{defaultValue:"analytics",className:"w-full",children:[e.jsx(p,{className:"flex-wrap h-auto gap-1",children:["Analytics","Cubes","Articles","Users","Lists","Bugs","Features"].map(a=>e.jsx(r,{value:a.toLowerCase(),children:a},a))}),["Analytics","Cubes","Articles","Users","Lists","Bugs","Features"].map(a=>e.jsx(n,{value:a.toLowerCase(),className:"p-2",children:e.jsxs("p",{className:"text-sm text-muted-foreground",children:[a," content goes here."]})},a))]})};s.parameters={...s.parameters,docs:{...(l=s.parameters)===null||l===void 0?void 0:l.docs,source:{originalSource:`{
  render: () => <Tabs defaultValue="tab1" className="w-96">
      <TabsList>
        <TabsTrigger value="tab1">Tab One</TabsTrigger>
        <TabsTrigger value="tab2">Tab Two</TabsTrigger>
        <TabsTrigger value="tab3">Tab Three</TabsTrigger>
      </TabsList>
      <TabsContent value="tab1" className="p-2">
        <p className="text-sm">Content for the first tab.</p>
      </TabsContent>
      <TabsContent value="tab2" className="p-2">
        <p className="text-sm">Content for the second tab.</p>
      </TabsContent>
      <TabsContent value="tab3" className="p-2">
        <p className="text-sm">Content for the third tab.</p>
      </TabsContent>
    </Tabs>
}`,...(i=s.parameters)===null||i===void 0||(o=i.docs)===null||o===void 0?void 0:o.source}}};t.parameters={...t.parameters,docs:{...(c=t.parameters)===null||c===void 0?void 0:c.docs,source:{originalSource:`{
  render: () => <Tabs defaultValue="analytics" className="w-full">
      <TabsList className="flex-wrap h-auto gap-1">
        {['Analytics', 'Cubes', 'Articles', 'Users', 'Lists', 'Bugs', 'Features'].map(t => <TabsTrigger key={t} value={t.toLowerCase()}>{t}</TabsTrigger>)}
      </TabsList>
      {['Analytics', 'Cubes', 'Articles', 'Users', 'Lists', 'Bugs', 'Features'].map(t => <TabsContent key={t} value={t.toLowerCase()} className="p-2">
          <p className="text-sm text-muted-foreground">{t} content goes here.</p>
        </TabsContent>)}
    </Tabs>
}`,...(b=t.parameters)===null||b===void 0||(m=b.docs)===null||m===void 0?void 0:m.source}}};const D=["Default","ManyTabs"];export{s as Default,t as ManyTabs,D as __namedExportsOrder,A as default};
