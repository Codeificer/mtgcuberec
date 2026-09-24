import type { Meta, StoryObj } from '@storybook/react';
import { UserAvatar } from '@/components/user-avatar';

const meta: Meta<typeof UserAvatar> = {
  title: 'Components/UserAvatar',
  component: UserAvatar,
  tags: ['autodocs'],
  argTypes: {
    size: { control: 'radio', options: ['sm', 'md', 'lg', 'xl'] },
    linkToProfile: { control: 'boolean' },
  },
};
export default meta;
type Story = StoryObj<typeof UserAvatar>;

const USER_WITH_IMAGE = {
  id: 'user-1',
  name: 'Alice Cube',
  slug: 'alice-cube',
  image: 'https://github.com/shadcn.png',
};

const USER_NO_IMAGE = {
  id: 'user-2',
  name: 'Bob Builder',
  slug: 'bob-builder',
  image: null,
};

const USER_NO_NAME = {
  id: 'user-3',
  name: null,
  slug: null,
  image: null,
};

export const WithImage: Story = {
  args: { user: USER_WITH_IMAGE, size: 'md', linkToProfile: false },
};

export const FallbackInitials: Story = {
  args: { user: USER_NO_IMAGE, size: 'md', linkToProfile: false },
};

export const FallbackNoName: Story = {
  args: { user: USER_NO_NAME, size: 'md', linkToProfile: false },
};

export const Sizes: Story = {
  render: () => (
    <div className="flex items-center gap-4">
      <UserAvatar user={USER_NO_IMAGE} size="sm" linkToProfile={false} />
      <UserAvatar user={USER_NO_IMAGE} size="md" linkToProfile={false} />
      <UserAvatar user={USER_NO_IMAGE} size="lg" linkToProfile={false} />
      <UserAvatar user={USER_NO_IMAGE} size="xl" linkToProfile={false} />
    </div>
  ),
};

export const SizesWithImage: Story = {
  render: () => (
    <div className="flex items-center gap-4">
      <UserAvatar user={USER_WITH_IMAGE} size="sm" linkToProfile={false} />
      <UserAvatar user={USER_WITH_IMAGE} size="md" linkToProfile={false} />
      <UserAvatar user={USER_WITH_IMAGE} size="lg" linkToProfile={false} />
      <UserAvatar user={USER_WITH_IMAGE} size="xl" linkToProfile={false} />
    </div>
  ),
};
