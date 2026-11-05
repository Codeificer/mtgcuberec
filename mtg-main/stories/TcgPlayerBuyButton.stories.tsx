import type { Meta, StoryObj } from '@storybook/react';
import { TcgPlayerBuyButton } from '@/components/tcgplayer-buy-button';

const meta: Meta<typeof TcgPlayerBuyButton> = {
  title: 'Components/TcgPlayerBuyButton',
  component: TcgPlayerBuyButton,
  tags: ['autodocs'],
  argTypes: {
    cardName: { control: 'text' },
  },
};
export default meta;
type Story = StoryObj<typeof TcgPlayerBuyButton>;

export const Default: Story = { args: { cardName: 'Lightning Bolt' } };
export const BlackLotus: Story = { args: { cardName: 'Black Lotus' } };
export const SerraAngel: Story = { args: { cardName: 'Serra Angel' } };
