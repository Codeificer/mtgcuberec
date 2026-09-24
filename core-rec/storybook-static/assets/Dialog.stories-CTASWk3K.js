import{j as e}from"./iframe-DN7-6hUC.js";import{D as c,e as u,a as g,b as D,c as h,d as x,f as j}from"./dialog-uTStTr3C.js";import{B as i}from"./button-BXT2RbIQ.js";import{I as m}from"./input-BxN4E1sr.js";import{L as p}from"./label-Bslq4Gmh.js";import"./preload-helper-Dp1pzeXC.js";import"./index-CF_YoujL.js";import"./index-B50ebUk_.js";import"./index-eCsdXym0.js";import"./index-D59_zoid.js";import"./index-B2757Sqf.js";import"./index-DXSEp3eu.js";import"./index-8JG0yVXu.js";import"./index-BV2NVYpw.js";import"./Combination-EYU60eSt.js";import"./index-Biwj68uP.js";import"./utils-BqgDl_eh.js";import"./createLucideIcon-CdwWsAfb.js";import"./index-2EtZgCa6.js";var r,n,t,l,s,d;const U={title:"UI/Dialog",component:c,tags:["autodocs"]},a={render:()=>e.jsxs(c,{children:[e.jsx(u,{asChild:!0,children:e.jsx(i,{variant:"outline",children:"Open Dialog"})}),e.jsxs(g,{children:[e.jsxs(D,{children:[e.jsx(h,{children:"Dialog Title"}),e.jsx(x,{children:"This is a description for the dialog. It can span multiple lines."})]}),e.jsx("p",{className:"text-sm",children:"Body content goes here."}),e.jsxs(j,{children:[e.jsx(i,{variant:"outline",children:"Cancel"}),e.jsx(i,{children:"Confirm"})]})]})]})},o={render:()=>e.jsxs(c,{children:[e.jsx(u,{asChild:!0,children:e.jsx(i,{children:"Edit Profile"})}),e.jsxs(g,{children:[e.jsxs(D,{children:[e.jsx(h,{children:"Edit Profile"}),e.jsx(x,{children:"Make changes to your profile here."})]}),e.jsxs("div",{className:"space-y-4 py-2",children:[e.jsxs("div",{className:"space-y-1",children:[e.jsx(p,{htmlFor:"name",children:"Name"}),e.jsx(m,{id:"name",defaultValue:"Alice Cube"})]}),e.jsxs("div",{className:"space-y-1",children:[e.jsx(p,{htmlFor:"username",children:"Username"}),e.jsx(m,{id:"username",defaultValue:"alice-cube"})]})]}),e.jsx(j,{children:e.jsx(i,{type:"submit",children:"Save changes"})})]})]})};a.parameters={...a.parameters,docs:{...(r=a.parameters)===null||r===void 0?void 0:r.docs,source:{originalSource:`{
  render: () => <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Open Dialog</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Dialog Title</DialogTitle>
          <DialogDescription>This is a description for the dialog. It can span multiple lines.</DialogDescription>
        </DialogHeader>
        <p className="text-sm">Body content goes here.</p>
        <DialogFooter>
          <Button variant="outline">Cancel</Button>
          <Button>Confirm</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
}`,...(t=a.parameters)===null||t===void 0||(n=t.docs)===null||n===void 0?void 0:n.source}}};o.parameters={...o.parameters,docs:{...(l=o.parameters)===null||l===void 0?void 0:l.docs,source:{originalSource:`{
  render: () => <Dialog>
      <DialogTrigger asChild>
        <Button>Edit Profile</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Profile</DialogTitle>
          <DialogDescription>Make changes to your profile here.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label htmlFor="name">Name</Label>
            <Input id="name" defaultValue="Alice Cube" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="username">Username</Label>
            <Input id="username" defaultValue="alice-cube" />
          </div>
        </div>
        <DialogFooter>
          <Button type="submit">Save changes</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
}`,...(d=o.parameters)===null||d===void 0||(s=d.docs)===null||s===void 0?void 0:s.source}}};const k=["Default","WithForm"];export{a as Default,o as WithForm,k as __namedExportsOrder,U as default};
