'use client';

import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';

const schema = z.object({
  name: z.string().min(1, 'Required').max(100),
  description: z.string().max(2000).optional(),
  rules: z.string().max(5000).optional(),
  format: z.enum(['points', 'swiss', 'round_robin']),
  visibility: z.enum(['PUBLIC', 'UNLISTED', 'PRIVATE']),
  maxPlayers: z.number().int().positive().optional(),
});
type FormValues = z.infer<typeof schema>;

export default function NewLeaguePage() {
  const router = useRouter();
  const { toast } = useToast();
  const create = trpc.leagues.create.useMutation({
    onSuccess: (l) => { toast({ title: 'League created!' }); router.push(`/leagues/${l.id}`); },
    onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });
  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { format: 'points', visibility: 'PUBLIC' },
  });

  return (
    <div className="container max-w-2xl py-8">
      <h1 className="text-2xl font-bold mb-6">Create League</h1>
      <form onSubmit={handleSubmit((v) => create.mutate(v))}>
        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="space-y-1.5">
              <Label>League Name *</Label>
              <Input {...register('name')} placeholder="e.g. Friday Night Cube League" />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea {...register('description')} rows={3} placeholder="What is this league about?" />
            </div>
            <div className="space-y-1.5">
              <Label>Rules</Label>
              <Textarea {...register('rules')} rows={4} placeholder="House rules, format rules, etc." />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Format</Label>
                <Select onValueChange={(v) => setValue('format', v as any)} defaultValue="points">
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="points">Points</SelectItem>
                    <SelectItem value="swiss">Swiss</SelectItem>
                    <SelectItem value="round_robin">Round Robin</SelectItem>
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
            </div>
            <div className="space-y-1.5">
              <Label>Max Players (optional)</Label>
              <Input type="number" {...register('maxPlayers', { valueAsNumber: true })} placeholder="Leave blank for unlimited" />
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting || create.isLoading}>
              {create.isLoading ? 'Creating…' : 'Create League'}
            </Button>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
