'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ArrowLeft, Plus, Trash2, ExternalLink, AlertCircle, Lightbulb } from 'lucide-react';

export default function InspirationBoardDetailPage() {
  const params = useParams();
  const boardId = params.id as string;
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { data: board, isLoading } = trpc.community.inspiration.getById.useQuery({ id: boardId });
  const utils = trpc.useContext();

  const [formData, setFormData] = useState({
    type: 'card' as 'card' | 'cube' | 'archetype' | 'note',
    title: '',
    description: '',
    referenceId: '',
    url: '',
  });

  const addItem = trpc.community.inspiration.addItem.useMutation({
    onSuccess: () => {
      utils.community.inspiration.getById.invalidate({ id: boardId });
      setIsDialogOpen(false);
      setFormData({
        type: 'card',
        title: '',
        description: '',
        referenceId: '',
        url: '',
      });
    },
  });

  const removeItem = trpc.community.inspiration.removeItem.useMutation({
    onSuccess: () => {
      utils.community.inspiration.getById.invalidate({ id: boardId });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addItem.mutate({
      boardId,
      ...formData,
    });
  };

  const handleRemoveItem = (itemId: string) => {
    if (confirm('Remove this item from the board?')) {
      removeItem.mutate({ id: itemId });
    }
  };

  if (isLoading) {
    return (
      <div className="container py-8">
        <Skeleton className="mb-6 h-12 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!board) {
    return (
      <div className="container py-8">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>Board not found</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container py-8">
      <div className="mb-6">
        <Button variant="ghost" asChild>
          <Link href="/inspiration">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Boards
          </Link>
        </Button>
      </div>

      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="mb-2 text-3xl font-bold">{board.name}</h1>
          {board.description && <p className="text-muted-foreground">{board.description}</p>}
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Item
            </Button>
          </DialogTrigger>
          <DialogContent>
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle>Add Inspiration Item</DialogTitle>
                <DialogDescription>
                  Add a card, cube, archetype, or note to your board
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div>
                  <Label htmlFor="type">Item Type</Label>
                  <Select
                    value={formData.type}
                    onValueChange={(value: any) => setFormData({ ...formData, type: value })}
                  >
                    <SelectTrigger id="type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="card">Card</SelectItem>
                      <SelectItem value="cube">Cube</SelectItem>
                      <SelectItem value="archetype">Archetype</SelectItem>
                      <SelectItem value="note">Note</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="title">Title</Label>
                  <Input
                    id="title"
                    placeholder="e.g., Lightning Bolt"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    required
                  />
                </div>

                {formData.type === 'card' && (
                  <div>
                    <Label htmlFor="referenceId">Scryfall ID (optional)</Label>
                    <Input
                      id="referenceId"
                      placeholder="Card Scryfall ID"
                      value={formData.referenceId}
                      onChange={(e) => setFormData({ ...formData, referenceId: e.target.value })}
                    />
                  </div>
                )}

                {formData.type === 'cube' && (
                  <div>
                    <Label htmlFor="referenceId">Cube ID (optional)</Label>
                    <Input
                      id="referenceId"
                      placeholder="Cube ID"
                      value={formData.referenceId}
                      onChange={(e) => setFormData({ ...formData, referenceId: e.target.value })}
                    />
                  </div>
                )}

                <div>
                  <Label htmlFor="url">URL (optional)</Label>
                  <Input
                    id="url"
                    type="url"
                    placeholder="https://..."
                    value={formData.url}
                    onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                  />
                </div>

                <div>
                  <Label htmlFor="description">Notes</Label>
                  <Textarea
                    id="description"
                    placeholder="Why is this inspiring? What ideas does it spark?"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={4}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={addItem.isLoading}>
                  {addItem.isLoading ? 'Adding...' : 'Add Item'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {board.items && board.items.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {board.items.map((item: any) => (
            <Card key={item.id} className="transition-shadow hover:shadow-lg">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="mb-2 flex items-center gap-2">
                      <Badge variant="outline" className="capitalize">
                        {item.type}
                      </Badge>
                    </div>
                    <CardTitle className="line-clamp-1">{item.title}</CardTitle>
                    {item.description && (
                      <CardDescription className="mt-2 line-clamp-2">
                        {item.description}
                      </CardDescription>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveItem(item.id)}
                    disabled={removeItem.isLoading}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {item.url && (
                    <Button asChild variant="outline" size="sm" className="w-full">
                      <a href={item.url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="mr-2 h-4 w-4" />
                        View Link
                      </a>
                    </Button>
                  )}
                  {item.referenceId && item.type === 'cube' && (
                    <Button asChild variant="outline" size="sm" className="w-full">
                      <Link href={`/cubes/${item.referenceId}`}>
                        <ExternalLink className="mr-2 h-4 w-4" />
                        View Cube
                      </Link>
                    </Button>
                  )}
                  <div className="text-xs text-muted-foreground">
                    Added {new Date(item.createdAt).toLocaleDateString()}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Lightbulb className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <p className="mb-4 text-muted-foreground">No items in this board yet</p>
            <Button onClick={() => setIsDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add First Item
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
