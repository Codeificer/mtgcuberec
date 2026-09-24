import type { Meta, StoryObj } from '@storybook/react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const meta: Meta<typeof Tabs> = {
  title: 'UI/Tabs',
  component: Tabs,
  tags: ['autodocs'],
};
export default meta;
type Story = StoryObj<typeof Tabs>;

export const Default: Story = {
  render: () => (
    <Tabs defaultValue="tab1" className="w-96">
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
  ),
};

export const ManyTabs: Story = {
  render: () => (
    <Tabs defaultValue="analytics" className="w-full">
      <TabsList className="flex-wrap h-auto gap-1">
        {['Analytics', 'Cubes', 'Articles', 'Users', 'Lists', 'Bugs', 'Features'].map(t => (
          <TabsTrigger key={t} value={t.toLowerCase()}>{t}</TabsTrigger>
        ))}
      </TabsList>
      {['Analytics', 'Cubes', 'Articles', 'Users', 'Lists', 'Bugs', 'Features'].map(t => (
        <TabsContent key={t} value={t.toLowerCase()} className="p-2">
          <p className="text-sm text-muted-foreground">{t} content goes here.</p>
        </TabsContent>
      ))}
    </Tabs>
  ),
};
