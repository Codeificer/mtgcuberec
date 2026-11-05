'use client';

import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useState } from 'react';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, ArrowRight, Scissors, ChevronDown, ChevronRight } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';

const CHANGE_TYPE_STYLES: Record<string, { label: string; color: string }> = {
  add: { label: 'Added', color: 'bg-green-100 text-green-800' },
  cut: { label: 'Cut', color: 'bg-red-100 text-red-800' },
  swap_in: { label: 'Swap In', color: 'bg-blue-100 text-blue-800' },
  swap_out: { label: 'Swap Out', color: 'bg-orange-100 text-orange-800' },
  printing_change: { label: 'Printing', color: 'bg-purple-100 text-purple-800' },
  tag_change: { label: 'Tag', color: 'bg-gray-100 text-gray-800' },
  archetype_change: { label: 'Archetype', color: 'bg-yellow-100 text-yellow-800' },
};

export default function CubeChangelogPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const { toast } = useToast();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [newOpen, setNewOpen] = useState(false);

  const { data, isLoading, refetch } = trpc.changes.listForCube.useQuery({ cubeId: id, limit: 20 });
  const vote = trpc.changes.vote.useMutation({ onSuccess: () => toast({ title: 'Vote recorded' }) });

  const toggle = (updateId: string) => {
    setExpanded(prev => { const s = new Set(prev); s.has(updateId) ? s.delete(updateId) : s.add(updateId); return s; });
  };

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Changelog</h1>
          <p className="text-muted-foreground text-sm mt-0.5">All published changes to this cube.</p>
        </div>
        {session && <Button onClick={() => setNewOpen(true)}><Plus className="mr-2 h-4 w-4" />Log Changes</Button>}
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : data?.items.length === 0 ? (
        <p className="text-muted-foreground text-center py-10">No changes logged yet.</p>
      ) : (
        <div className="space-y-3">
          {data?.items.map((upd: any) => {
            const isExpanded = expanded.has(upd.id);
            const adds = upd.changes.filter((c: any) => c.changeType === 'add').length;
            const cuts = upd.changes.filter((c: any) => c.changeType === 'cut').length;
            return (
              <Card key={upd.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      {upd.title && <CardTitle className="text-base">{upd.title}</CardTitle>}
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                        <span>{upd.author.name}</span>
                        <span>·</span>
                        <span>{formatDistanceToNow(new Date(upd.createdAt), { addSuffix: true })}</span>
                        {adds > 0 && <span className="text-green-600">+{adds}</span>}
                        {cuts > 0 && <span className="text-red-600">-{cuts}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-muted-foreground">{upd.changes.length} changes</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggle(upd.id)}>
                        {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                  {upd.description && <p className="text-sm text-muted-foreground">{upd.description}</p>}
                </CardHeader>
                {isExpanded && (
                  <CardContent className="pt-0">
                    <div className="divide-y">
                      {upd.changes.map((c: any) => {
                        const style = CHANGE_TYPE_STYLES[c.changeType] ?? { label: c.changeType, color: '' };
                        return (
                          <div key={c.id} className="flex items-center gap-3 py-2">
                            <Badge className={`text-xs ${style.color}`}>{style.label}</Badge>
                            {c.prevCardName && (
                              <><span className="text-sm text-muted-foreground line-through">{c.prevCardName}</span><ArrowRight className="h-3 w-3 text-muted-foreground" /></>
                            )}
                            <span className="text-sm font-medium">{c.cardName}</span>
                            {c.reason && <span className="text-xs text-muted-foreground ml-auto italic">"{c.reason}"</span>}
                          </div>
                        );
                      })}
                    </div>
                    {session && (
                      <div className="flex items-center gap-2 mt-3 pt-3 border-t">
                        <Button variant="outline" size="sm" onClick={() => vote.mutate({ updateId: upd.id, vote: 'approve' })}>👍 Approve ({upd.votes.filter((v: any) => v.vote === 'approve').length})</Button>
                        <Button variant="outline" size="sm" onClick={() => vote.mutate({ updateId: upd.id, vote: 'reject' })}>👎 Reject ({upd.votes.filter((v: any) => v.vote === 'reject').length})</Button>
                        <span className="text-xs text-muted-foreground ml-auto">{upd._count.comments} comments</span>
                      </div>
                    )}
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <NewUpdateDialog open={newOpen} onClose={() => setNewOpen(false)} cubeId={id} onSuccess={() => { setNewOpen(false); refetch(); }} />
    </div>
  );
}

function NewUpdateDialog({ open, onClose, cubeId, onSuccess }: { open: boolean; onClose: () => void; cubeId: string; onSuccess: () => void }) {
  const { toast } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [changes, setChanges] = useState([{ changeType: 'add', cardName: '', scryfallId: '', reason: '' }]);
  const create = trpc.changes.create.useMutation({ onSuccess, onError: (e) => toast({ title: 'Error', description: e.message, variant: 'destructive' }) });

  const addChange = () => setChanges([...changes, { changeType: 'add', cardName: '', scryfallId: '', reason: '' }]);
  const removeChange = (i: number) => setChanges(changes.filter((_, idx) => idx !== i));
  const updateChange = (i: number, field: string, val: string) => setChanges(changes.map((c, idx) => idx === i ? { ...c, [field]: val } : c));

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Log Cube Changes</DialogTitle></DialogHeader>
        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          <div className="space-y-1.5"><Label>Update Title (optional)</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. April Update" /></div>
          <div className="space-y-1.5"><Label>Description</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} /></div>
          <div className="space-y-2">
            <div className="flex items-center justify-between"><Label>Changes</Label><Button variant="outline" size="sm" onClick={addChange}><Plus className="h-3 w-3 mr-1" />Add</Button></div>
            {changes.map((c, i) => (
              <div key={i} className="grid grid-cols-[120px_1fr_1fr_auto] gap-2 items-center">
                <Select value={c.changeType} onValueChange={(v) => updateChange(i, 'changeType', v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(CHANGE_TYPE_STYLES).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Input className="h-8 text-xs" placeholder="Card name" value={c.cardName} onChange={(e) => updateChange(i, 'cardName', e.target.value)} />
                <Input className="h-8 text-xs" placeholder="Reason (optional)" value={c.reason} onChange={(e) => updateChange(i, 'reason', e.target.value)} />
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => removeChange(i)}><Scissors className="h-3.5 w-3.5" /></Button>
              </div>
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={create.isLoading || changes.some((c) => !c.cardName.trim())}
            onClick={() => create.mutate({ cubeId, title: title || undefined, description: description || undefined, changes: changes.map((c) => ({ ...c, scryfallId: c.scryfallId || c.cardName, changeType: c.changeType as 'add' | 'cut' | 'swap_in' | 'swap_out' | 'printing_change' | 'tag_change' | 'archetype_change' })) })}
          >
            {create.isLoading ? 'Saving…' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
