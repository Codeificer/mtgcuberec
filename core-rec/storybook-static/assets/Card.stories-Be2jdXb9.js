import{j as e}from"./iframe-DN7-6hUC.js";import{C as s,a as h,b as x,c as f,d as g,e as j}from"./card-Bz35xxM8.js";import{B as p}from"./button-BXT2RbIQ.js";import{B as v}from"./badge-CKtt-X3C.js";import"./preload-helper-Dp1pzeXC.js";import"./utils-BqgDl_eh.js";import"./index-eCsdXym0.js";import"./index-2EtZgCa6.js";var n,d,i,o,l,c,m,u,C;const T={title:"UI/Card",component:s,tags:["autodocs"]},r={render:()=>e.jsxs(s,{className:"w-80",children:[e.jsxs(h,{children:[e.jsx(x,{children:"Card Title"}),e.jsx(f,{children:"Card description goes here."})]}),e.jsx(g,{children:e.jsx("p",{className:"text-sm",children:"Body content with some text inside the card."})})]})},a={render:()=>e.jsxs(s,{className:"w-80",children:[e.jsxs(h,{children:[e.jsx(x,{children:"Notification"}),e.jsx(f,{children:"You have 3 unread messages."})]}),e.jsx(g,{children:e.jsx("p",{className:"text-sm text-muted-foreground",children:"Messages are waiting in your inbox."})}),e.jsxs(j,{className:"flex justify-between",children:[e.jsx(p,{variant:"outline",children:"Dismiss"}),e.jsx(p,{children:"View all"})]})]})},t={render:()=>e.jsxs(s,{className:"w-80",children:[e.jsxs(h,{children:[e.jsxs("div",{className:"flex items-start justify-between",children:[e.jsx(x,{children:"Vintage Cube"}),e.jsx(v,{children:"Featured"})]}),e.jsx(f,{children:"540 cards · Powered · Vintage"})]}),e.jsx(g,{children:e.jsx("p",{className:"text-sm text-muted-foreground",children:"A powerful cube featuring the best cards Magic has to offer."})}),e.jsx(j,{children:e.jsx(p,{variant:"outline",className:"w-full",children:"View Cube"})})]})};r.parameters={...r.parameters,docs:{...(n=r.parameters)===null||n===void 0?void 0:n.docs,source:{originalSource:`{
  render: () => <Card className="w-80">
      <CardHeader>
        <CardTitle>Card Title</CardTitle>
        <CardDescription>Card description goes here.</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm">Body content with some text inside the card.</p>
      </CardContent>
    </Card>
}`,...(i=r.parameters)===null||i===void 0||(d=i.docs)===null||d===void 0?void 0:d.source}}};a.parameters={...a.parameters,docs:{...(o=a.parameters)===null||o===void 0?void 0:o.docs,source:{originalSource:`{
  render: () => <Card className="w-80">
      <CardHeader>
        <CardTitle>Notification</CardTitle>
        <CardDescription>You have 3 unread messages.</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">Messages are waiting in your inbox.</p>
      </CardContent>
      <CardFooter className="flex justify-between">
        <Button variant="outline">Dismiss</Button>
        <Button>View all</Button>
      </CardFooter>
    </Card>
}`,...(c=a.parameters)===null||c===void 0||(l=c.docs)===null||l===void 0?void 0:l.source}}};t.parameters={...t.parameters,docs:{...(m=t.parameters)===null||m===void 0?void 0:m.docs,source:{originalSource:`{
  render: () => <Card className="w-80">
      <CardHeader>
        <div className="flex items-start justify-between">
          <CardTitle>Vintage Cube</CardTitle>
          <Badge>Featured</Badge>
        </div>
        <CardDescription>540 cards · Powered · Vintage</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">A powerful cube featuring the best cards Magic has to offer.</p>
      </CardContent>
      <CardFooter>
        <Button variant="outline" className="w-full">View Cube</Button>
      </CardFooter>
    </Card>
}`,...(C=t.parameters)===null||C===void 0||(u=C.docs)===null||u===void 0?void 0:u.source}}};const y=["Default","WithFooter","WithBadge"];export{r as Default,t as WithBadge,a as WithFooter,y as __namedExportsOrder,T as default};
