'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { cubeUrl, markdownToPlainText } from '@/lib/utils';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowLeft, Plus, X, AlertCircle } from 'lucide-react';

export default function CompareCubesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [cubeIds, setCubeIds] = useState<string[]>(
    searchParams.get('ids')?.split(',').filter(Boolean) || []
  );
  const [newCubeId, setNewCubeId] = useState('');

  const { data: cubes, isLoading } = trpc.cubes.getByIds.useQuery(
    { ids: cubeIds },
    { enabled: cubeIds.length > 0 }
  );

  const handleAddCube = () => {
    if (newCubeId && !cubeIds.includes(newCubeId)) {
      const updated = [...cubeIds, newCubeId];
      setCubeIds(updated);
      setNewCubeId('');
      router.push(`/compare?ids=${updated.join(',')}`);
    }
  };

  const handleRemoveCube = (id: string) => {
    const updated = cubeIds.filter((cid) => cid !== id);
    setCubeIds(updated);
    if (updated.length > 0) {
      router.push(`/compare?ids=${updated.join(',')}`);
    } else {
      router.push('/compare');
    }
  };

  if (cubeIds.length === 0) {
    return (
      <div className="container py-8">
        <div className="mb-6">
          <Button variant="ghost" asChild>
            <Link href="/discover">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Discover
            </Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Compare Cubes</CardTitle>
            <CardDescription>
              Add cube IDs to compare their statistics and characteristics
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex gap-2">
                <div className="flex-1">
                  <Label htmlFor="cubeId">Cube ID</Label>
                  <Input
                    id="cubeId"
                    placeholder="Enter cube ID..."
                    value={newCubeId}
                    onChange={(e) => setNewCubeId(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddCube()}
                  />
                </div>
                <Button onClick={handleAddCube} disabled={!newCubeId} className="mt-auto">
                  <Plus className="mr-2 h-4 w-4" />
                  Add Cube
                </Button>
              </div>

              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  You can find cube IDs in the URL when viewing a cube (e.g., /cubes/[id])
                </AlertDescription>
              </Alert>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="container py-8">
        <Skeleton className="mb-6 h-12 w-64" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(cubeIds.length)].map((_, i) => (
            <Skeleton key={i} className="h-96" />
          ))}
        </div>
      </div>
    );
  }

  const validCubes = cubes || [];

  return (
    <div className="container py-8">
      <div className="mb-6 flex items-center justify-between">
        <Button variant="ghost" asChild>
          <Link href="/discover">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Discover
          </Link>
        </Button>
        <h1 className="text-3xl font-bold">Compare Cubes</h1>
        <div className="w-32" /> {/* Spacer for centering */}
      </div>

      {/* Add Cube Section */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                placeholder="Enter another cube ID..."
                value={newCubeId}
                onChange={(e) => setNewCubeId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddCube()}
              />
            </div>
            <Button onClick={handleAddCube} disabled={!newCubeId || cubeIds.length >= 5}>
              <Plus className="mr-2 h-4 w-4" />
              Add Cube
            </Button>
          </div>
          {cubeIds.length >= 5 && (
            <p className="mt-2 text-sm text-muted-foreground">
              Maximum 5 cubes can be compared at once
            </p>
          )}
        </CardContent>
      </Card>

      {/* Comparison Grid */}
      <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {validCubes.map((cube: any) => (
          <Card key={cube.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <CardTitle className="line-clamp-1">{cube.name}</CardTitle>
                  <CardDescription className="line-clamp-2">
                    {markdownToPlainText(cube.description) || 'No description'}
                  </CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={() => handleRemoveCube(cube.id)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h4 className="mb-2 text-sm font-medium">Basic Info</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Format:</span>
                      <Badge>{cube.format}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Size:</span>
                      <span>{cube.size} cards</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Power Level:</span>
                      <Badge variant="outline">{cube.powerLevel}</Badge>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-sm font-medium">Statistics</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Total Cards:</span>
                      <span>{cube._count?.cards || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Drafts:</span>
                      <span>{cube._count?.draftSessions || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Followers:</span>
                      <span>{cube._count?.followers || 0}</span>
                    </div>
                  </div>
                </div>

                <Button asChild className="w-full" variant="outline">
                  <Link href={`/cubes/${cubeUrl(cube)}`}>View Full Cube</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Comparison Table */}
      {validCubes.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Side-by-Side Comparison</CardTitle>
            <CardDescription>Detailed comparison of cube characteristics</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="px-4 py-3 text-left font-medium">Attribute</th>
                    {validCubes.map((cube: any) => (
                      <th key={cube.id} className="px-4 py-3 text-left font-medium">
                        {cube.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b">
                    <td className="px-4 py-3 text-muted-foreground">Format</td>
                    {validCubes.map((cube: any) => (
                      <td key={cube.id} className="px-4 py-3">
                        <Badge>{cube.format}</Badge>
                      </td>
                    ))}
                  </tr>
                  <tr className="border-b">
                    <td className="px-4 py-3 text-muted-foreground">Size</td>
                    {validCubes.map((cube: any) => (
                      <td key={cube.id} className="px-4 py-3">
                        {cube.size}
                      </td>
                    ))}
                  </tr>
                  <tr className="border-b">
                    <td className="px-4 py-3 text-muted-foreground">Power Level</td>
                    {validCubes.map((cube: any) => (
                      <td key={cube.id} className="px-4 py-3">
                        <Badge variant="outline">{cube.powerLevel}</Badge>
                      </td>
                    ))}
                  </tr>
                  <tr className="border-b">
                    <td className="px-4 py-3 text-muted-foreground">Total Cards</td>
                    {validCubes.map((cube: any) => (
                      <td key={cube.id} className="px-4 py-3">
                        {cube._count?.cards || 0}
                      </td>
                    ))}
                  </tr>
                  <tr className="border-b">
                    <td className="px-4 py-3 text-muted-foreground">Drafts Played</td>
                    {validCubes.map((cube: any) => (
                      <td key={cube.id} className="px-4 py-3">
                        {cube._count?.draftSessions || 0}
                      </td>
                    ))}
                  </tr>
                  <tr className="border-b">
                    <td className="px-4 py-3 text-muted-foreground">Visibility</td>
                    {validCubes.map((cube: any) => (
                      <td key={cube.id} className="px-4 py-3">
                        <Badge variant={cube.isPublic ? 'default' : 'secondary'}>
                          {cube.isPublic ? 'Public' : 'Private'}
                        </Badge>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-3 text-muted-foreground">Last Updated</td>
                    {validCubes.map((cube: any) => (
                      <td key={cube.id} className="px-4 py-3">
                        {new Date(cube.updatedAt).toLocaleDateString()}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
