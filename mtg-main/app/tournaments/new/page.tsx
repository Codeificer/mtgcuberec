'use client';

import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';

const schema = z.object({
  name: z.string().min(1, 'Required').max(100),
  description: z.string().max(2000).optional(),
  format: z.enum(['SWISS', 'SINGLE_ELIMINATION', 'DOUBLE_ELIMINATION', 'ROUND_ROBIN', 'TEAM', 'CUSTOM']),
  visibility: z.enum(['PUBLIC', 'UNLISTED', 'PRIVATE']),
  pairingMethod: z.enum(['auto_swiss', 'manual', 'random']),
  maxPlayers: z.number().int().positive().optional(),
  playoffFormat: z.enum(['top4', 'top8', 'none']),
});
type F = z.infer<typeof schema>;

export default function NewTournamentPage() {
  const router = useRouter();
  const { toast } = useToast();
  const create = trpc.tournaments.create.useMutation({
    onSuccess: (t) => { toast({ title: 'Tournament created!' }); router.push(`/tournaments/${t.id}`); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<F>({
    resolver: zodResolver(schema),
    defaultValues: { format: 'SWISS', visibility: 'PUBLIC', pairingMethod: 'auto_swiss', playoffFormat: 'top8' },
  });

  return (
    <div className="container max-w-2xl py-8">
      <h1 className="text-2xl font-bold mb-6">Create Tournament</h1>
      <form onSubmit={handleSubmit((v) => create.mutate(v))}>
        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="space-y-1.5">
              <Label>Tournament Name *</Label>
              <Input {...register('name')} placeholder="e.g. Spring Championship" />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea {...register('description')} rows={3} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Format</Label>
                <Select onValueChange={(v) => setValue('format', v as any)} defaultValue="SWISS">
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SWISS">Swiss</SelectItem>
                    <SelectItem value="SINGLE_ELIMINATION">Single Elimination</SelectItem>
                    <SelectItem value="DOUBLE_ELIMINATION">Double Elimination</SelectItem>
                    <SelectItem value="ROUND_ROBIN">Round Robin</SelectItem>
                    <SelectItem value="TEAM">Team</SelectItem>
                    <SelectItem value="CUSTOM">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Pairings</Label>
                <Select onValueChange={(v) => setValue('pairingMethod', v as any)} defaultValue="auto_swiss">
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto_swiss">Auto Swiss</SelectItem>
                    <SelectItem value="manual">Manual</SelectItem>
                    <SelectItem value="random">Random</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Visibility</Label>
                <Select onValueChange={(v) => setValue('visibility', v as any)} defaultValue="PUBLIC">
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PUBLIC">Public</SelectItem>
                    <SelectItem value="UNLISTED">Unlisted</SelectItem>
                    <SelectItem value="PRIVATE">Private</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Playoff Format</Label>
                <Select onValueChange={(v) => setValue('playoffFormat', v as any)} defaultValue="top8">
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="top8">Top 8</SelectItem>
                    <SelectItem value="top4">Top 4</SelectItem>
                    <SelectItem value="none">None</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Max Players</Label>
              <Input type="number" {...register('maxPlayers', { valueAsNumber: true })} placeholder="Leave blank for unlimited" />
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting || create.isLoading}>
              {create.isLoading ? 'Creating…' : 'Create Tournament'}
            </Button>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
