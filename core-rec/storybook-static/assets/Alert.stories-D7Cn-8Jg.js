import{r as A,j as e}from"./iframe-DN7-6hUC.js";import{c as j}from"./index-2EtZgCa6.js";import{c as _}from"./utils-BqgDl_eh.js";import{c as y}from"./createLucideIcon-CdwWsAfb.js";import{C as N}from"./check-circle-2-wrim0qEn.js";import"./preload-helper-Dp1pzeXC.js";const T=j("relative w-full rounded-lg border p-4 [&>svg~*]:pl-7 [&>svg+div]:translate-y-[-3px] [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:text-foreground",{variants:{variant:{default:"bg-background text-foreground",destructive:"border-destructive/50 text-destructive dark:border-destructive [&>svg]:text-destructive"}},defaultVariants:{variant:"default"}}),r=A.forwardRef(({className:t,variant:s,...a},D)=>e.jsx("div",{ref:D,role:"alert",className:_(T({variant:s}),t),...a}));r.displayName="Alert";const n=A.forwardRef(({className:t,...s},a)=>e.jsx("h5",{ref:a,className:_("mb-1 font-medium leading-none tracking-tight",t),...s}));n.displayName="AlertTitle";const o=A.forwardRef(({className:t,...s},a)=>e.jsx("div",{ref:a,className:_("text-sm [&_p]:leading-relaxed",t),...s}));o.displayName="AlertDescription";r.__docgenInfo={description:"",methods:[],displayName:"Alert"};n.__docgenInfo={description:"",methods:[],displayName:"AlertTitle"};o.__docgenInfo={description:"",methods:[],displayName:"AlertDescription"};/**
 * @license lucide-react v0.323.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const k=y("AlertTriangle",[["path",{d:"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z",key:"c3ski4"}],["path",{d:"M12 9v4",key:"juzpu7"}],["path",{d:"M12 17h.01",key:"p32p05"}]]);/**
 * @license lucide-react v0.323.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const w=y("Info",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"M12 16v-4",key:"1dtifu"}],["path",{d:"M12 8h.01",key:"e9boi3"}]]);var d,m,u,p,v,g,f,h,x;const R={title:"UI/Alert",component:r,tags:["autodocs"],argTypes:{variant:{control:"select",options:["default","destructive"]}}},i={render:()=>e.jsxs(r,{children:[e.jsx(w,{className:"h-4 w-4"}),e.jsx(n,{children:"Info"}),e.jsx(o,{children:"This is an informational alert message."})]})},l={render:()=>e.jsxs(r,{variant:"destructive",children:[e.jsx(k,{className:"h-4 w-4"}),e.jsx(n,{children:"Error"}),e.jsx(o,{children:"Something went wrong. Please try again."})]})},c={render:()=>e.jsxs(r,{className:"border-green-500/50 text-green-700 dark:text-green-400 [&>svg]:text-green-600",children:[e.jsx(N,{className:"h-4 w-4"}),e.jsx(n,{children:"Success"}),e.jsx(o,{children:"Your changes have been saved successfully."})]})};i.parameters={...i.parameters,docs:{...(d=i.parameters)===null||d===void 0?void 0:d.docs,source:{originalSource:`{
  render: () => <Alert>
      <Info className="h-4 w-4" />
      <AlertTitle>Info</AlertTitle>
      <AlertDescription>This is an informational alert message.</AlertDescription>
    </Alert>
}`,...(u=i.parameters)===null||u===void 0||(m=u.docs)===null||m===void 0?void 0:m.source}}};l.parameters={...l.parameters,docs:{...(p=l.parameters)===null||p===void 0?void 0:p.docs,source:{originalSource:`{
  render: () => <Alert variant="destructive">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>Error</AlertTitle>
      <AlertDescription>Something went wrong. Please try again.</AlertDescription>
    </Alert>
}`,...(g=l.parameters)===null||g===void 0||(v=g.docs)===null||v===void 0?void 0:v.source}}};c.parameters={...c.parameters,docs:{...(f=c.parameters)===null||f===void 0?void 0:f.docs,source:{originalSource:`{
  render: () => <Alert className="border-green-500/50 text-green-700 dark:text-green-400 [&>svg]:text-green-600">
      <CheckCircle2 className="h-4 w-4" />
      <AlertTitle>Success</AlertTitle>
      <AlertDescription>Your changes have been saved successfully.</AlertDescription>
    </Alert>
}`,...(x=c.parameters)===null||x===void 0||(h=x.docs)===null||h===void 0?void 0:h.source}}};const P=["Default","Destructive","Success"];export{i as Default,l as Destructive,c as Success,P as __namedExportsOrder,R as default};
