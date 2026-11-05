import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { BugReportModal } from '@/components/bug-report-modal';
import { DonateModal } from '@/components/donate-modal';
import { Button } from '@/components/ui/button';

const meta: Meta = {
  title: 'Components/Modals',
  tags: ['autodocs'],
};
export default meta;
type Story = StoryObj;

export const BugReport: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button variant="outline" onClick={() => setOpen(true)}>Open Bug Report</Button>
        <BugReportModal open={open} onOpenChange={setOpen} />
      </>
    );
  },
};

export const Donate: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button variant="outline" onClick={() => setOpen(true)}>Open Donate Modal</Button>
        <DonateModal open={open} onOpenChange={setOpen} />
      </>
    );
  },
};
