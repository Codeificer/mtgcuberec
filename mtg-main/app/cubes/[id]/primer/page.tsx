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
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Save, Edit, Eye, Plus, Trash2 } from 'lucide-react';

export default function CubePrimerPage() {
  const params = useParams();
  const cubeId = params.id as string;
  const { toast } = useToast();

  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [sections, setSections] = useState<Array<{ title: string; content: string }>>([]);

  const { data: cube, isLoading: cubeLoading } = trpc.cubes.getById.useQuery({ id: cubeId });
  const { data: primer, isLoading: primerLoading } = trpc.community.primer.get.useQuery({ cubeId });

  const utils = trpc.useContext();

  const createPrimer = trpc.community.primer.create.useMutation({
    onSuccess: () => {
      utils.community.primer.get.invalidate({ cubeId });
      setIsEditing(false);
      toast({
        title: 'Primer Created',
        description: 'Your cube primer has been created',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const updatePrimer = trpc.community.primer.update.useMutation({
    onSuccess: () => {
      utils.community.primer.get.invalidate({ cubeId });
      setIsEditing(false);
      toast({
        title: 'Primer Updated',
        description: 'Your cube primer has been updated',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const handleSave = () => {
    if (!title || !content) {
      toast({
        title: 'Error',
        description: 'Please fill in title and content',
        variant: 'destructive',
      });
      return;
    }

    if (primer) {
      updatePrimer.mutate({
        id: primer.id,
        cubeId,
        title,
        content,
        sections,
      });
    } else {
      createPrimer.mutate({
        cubeId,
        title,
        content,
        sections,
        visibility: 'PUBLIC',
      });
    }
  };

  const addSection = () => {
    setSections([...sections, { title: '', content: '' }]);
  };

  const removeSection = (index: number) => {
    setSections(sections.filter((_, i) => i !== index));
  };

  const updateSection = (index: number, field: 'title' | 'content', value: string) => {
    const newSections = [...sections];
    if (newSections[index]) {
      newSections[index][field] = value;
      setSections(newSections);
    }
  };

  // Initialize form when primer loads
  if (primer && !isEditing && !title) {
    setTitle(primer.title);
    setContent(primer.content);
    setSections(primer.sections || []);
  }

  if (cubeLoading || primerLoading) {
    return (
      <div className="container py-8">
        <Skeleton className="mb-6 h-10 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!cube) {
    return (
      <div className="container py-8">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">Cube not found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container max-w-4xl py-8">
      {/* Header */}
      <div className="mb-8">
        <Button variant="ghost" asChild className="mb-4">
          <Link href={`/cubes/${cubeId}`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Cube
          </Link>
        </Button>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="mb-2 text-4xl font-bold">Cube Primer</h1>
            <p className="text-muted-foreground">{cube.name}</p>
          </div>
          {primer && !isEditing && (
            <Button onClick={() => setIsEditing(true)}>
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Button>
          )}
        </div>
      </div>

      {/* View Mode */}
      {!isEditing && primer ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{primer.title}</CardTitle>
              <div className="flex items-center gap-2">
                <Badge>{primer.visibility}</Badge>
                <span className="text-sm text-muted-foreground">
                  Last updated {new Date(primer.updatedAt).toLocaleDateString()}
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="prose prose-sm max-w-none">
                <p className="whitespace-pre-wrap">{primer.content}</p>
              </div>
            </CardContent>
          </Card>

          {primer.sections && primer.sections.length > 0 && (
            <div className="space-y-4">
              {primer.sections.map((section: any, index: number) => (
                <Card key={index}>
                  <CardHeader>
                    <CardTitle className="text-xl">{section.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="prose prose-sm max-w-none">
                      <p className="whitespace-pre-wrap">{section.content}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Edit Mode */
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{primer ? 'Edit Primer' : 'Create Primer'}</CardTitle>
              <CardDescription>Write a comprehensive guide for your cube</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  placeholder="Enter primer title..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="content">Introduction</Label>
                <Textarea
                  id="content"
                  placeholder="Write an introduction to your cube..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={8}
                />
              </div>
            </CardContent>
          </Card>

          {/* Sections */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">Sections</h2>
              <Button onClick={addSection} variant="outline">
                <Plus className="mr-2 h-4 w-4" />
                Add Section
              </Button>
            </div>

            {sections.map((section, index) => (
              <Card key={index}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Section {index + 1}</CardTitle>
                    <Button variant="ghost" size="icon" onClick={() => removeSection(index)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Section Title</Label>
                    <Input
                      placeholder="Enter section title..."
                      value={section.title}
                      onChange={(e) => updateSection(index, 'title', e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Section Content</Label>
                    <Textarea
                      placeholder="Write section content..."
                      value={section.content}
                      onChange={(e) => updateSection(index, 'content', e.target.value)}
                      rows={6}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Actions */}
          <div className="flex gap-4">
            <Button
              onClick={handleSave}
              disabled={createPrimer.isLoading || updatePrimer.isLoading}
              className="flex-1"
            >
              <Save className="mr-2 h-4 w-4" />
              {createPrimer.isLoading || updatePrimer.isLoading ? 'Saving...' : 'Save Primer'}
            </Button>
            {primer && (
              <Button
                variant="outline"
                onClick={() => {
                  setIsEditing(false);
                  setTitle(primer.title);
                  setContent(primer.content);
                  setSections(primer.sections || []);
                }}
              >
                Cancel
              </Button>
            )}
          </div>
        </div>
      )}

      {/* No Primer Yet */}
      {!primer && !isEditing && (
        <Card>
          <CardContent className="py-12 text-center">
            <Eye className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">No Primer Yet</h3>
            <p className="mb-4 text-muted-foreground">
              Create a primer to help others understand your cube's design and strategy
            </p>
            <Button onClick={() => setIsEditing(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Primer
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
