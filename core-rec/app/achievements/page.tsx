'use client';

import { useSession } from 'next-auth/react';
import { trpc } from '@/lib/trpc/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Trophy, Star, Zap } from 'lucide-react';

const TIER_STYLES: Record<string, string> = {
  bronze: 'bg-amber-700 text-white',
  silver: 'bg-gray-400 text-white',
  gold: 'bg-yellow-400 text-black',
  platinum: 'bg-sky-300 text-black',
};

const CATEGORY_LABELS: Record<string, string> = {
  drafting: 'Drafting', cube_building: 'Cube Building', community: 'Community',
  competitive: 'Competitive', special: 'Special',
};

function XPBar({ xp, level }: { xp: number; level: number }) {
  const xpForCurrent = Math.floor(100 * Math.pow(level, 1.5));
  const xpForNext = Math.floor(100 * Math.pow(level + 1, 1.5));
  const progress = ((xp - xpForCurrent) / (xpForNext - xpForCurrent)) * 100;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="font-semibold">Level {level}</span>
        <span className="text-muted-foreground">{xp} XP · Next level: {xpForNext - xp} XP away</span>
      </div>
      <Progress value={Math.max(0, Math.min(100, progress))} className="h-3" />
    </div>
  );
}

export default function AchievementsPage() {
  const { data: session } = useSession();
  const { data: defs, isLoading: defsLoading } = trpc.achievements.listDefs.useQuery({});
  const { data: earned, isLoading: earnedLoading } = trpc.achievements.myAchievements.useQuery(undefined, { enabled: !!session });
  const { data: xpData } = trpc.achievements.myXP.useQuery(undefined, { enabled: !!session });
  const { data: leaderboard } = trpc.achievements.leaderboard.useQuery({ limit: 10 });
  const { data: challenges } = trpc.achievements.listChallenges.useQuery({});

  const earnedIds = new Set(earned?.map((e: any) => e.achievementId) ?? []);
  const categories = Array.from(new Set(defs?.map((d: any) => d.category) ?? []));

  return (
    <div className="container max-w-5xl py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Achievements</h1>
        <p className="text-muted-foreground mt-1">Earn XP and unlock badges by drafting, building cubes, and contributing to the community.</p>
      </div>

      {session && xpData && (
        <Card>
          <CardContent className="pt-5 pb-4">
            <XPBar xp={xpData.totalXP} level={xpData.level} />
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All ({defs?.length ?? 0})</TabsTrigger>
          {session && <TabsTrigger value="earned">Earned ({earned?.length ?? 0})</TabsTrigger>}
          <TabsTrigger value="challenges">Challenges</TabsTrigger>
          <TabsTrigger value="leaderboard">Leaderboard</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-6 mt-4">
          {categories.map((cat) => {
            const catDefs = defs?.filter((d: any) => d.category === cat) ?? [];
            return (
              <section key={cat}>
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">{CATEGORY_LABELS[cat] ?? cat}</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {catDefs.map((def: any) => {
                    const isEarned = earnedIds.has(def.id);
                    return (
                      <Card key={def.id} className={isEarned ? 'ring-2 ring-primary/40' : 'opacity-60'}>
                        <CardContent className="p-4 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-medium text-sm">{def.name}</span>
                            <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${TIER_STYLES[def.tier] ?? ''}`}>{def.tier}</span>
                          </div>
                          <p className="text-xs text-muted-foreground">{def.description}</p>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground pt-1">
                            <Zap className="h-3 w-3" />{def.xpValue} XP
                            {isEarned && <span className="ml-auto text-primary font-medium">✓ Earned</span>}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </TabsContent>

        {session && (
          <TabsContent value="earned" className="space-y-3 mt-4">
            {earned?.length === 0 ? (
              <p className="text-muted-foreground text-center py-12">No achievements yet — start drafting!</p>
            ) : earned?.map((e: any) => (
              <Card key={e.id}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{e.achievement.name}</span>
                      <span className={`text-xs px-1.5 py-0.5 rounded ${TIER_STYLES[e.achievement.tier] ?? ''}`}>{e.achievement.tier}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{e.achievement.description}</p>
                  </div>
                  <span className="text-xs text-muted-foreground">{new Date(e.earnedAt).toLocaleDateString()}</span>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        )}

        <TabsContent value="challenges" className="space-y-3 mt-4">
          {challenges?.length === 0 ? <p className="text-muted-foreground text-sm">No active challenges.</p> : challenges?.map((c: any) => (
            <Card key={c.id}>
              <CardContent className="p-4 space-y-1">
                <div className="flex items-start justify-between">
                  <span className="font-medium">{c.name}</span>
                  <Badge variant="secondary" className="text-xs"><Zap className="h-3 w-3 mr-1" />{c.xpReward} XP</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{c.description}</p>
                {(c.startDate || c.endDate) && (
                  <p className="text-xs text-muted-foreground">{c.startDate ? `Starts ${new Date(c.startDate).toLocaleDateString()}` : ''}{c.endDate ? ` · Ends ${new Date(c.endDate).toLocaleDateString()}` : ''}</p>
                )}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="leaderboard" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="p-3 w-8">#</th>
                    <th className="p-3">Player</th>
                    <th className="p-3 text-right">Level</th>
                    <th className="p-3 text-right">XP</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard?.map((row: any, i: number) => (
                    <tr key={row.userId} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="p-3 text-muted-foreground">{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</td>
                      <td className="p-3">{row.userId}</td>
                      <td className="p-3 text-right">{row.level}</td>
                      <td className="p-3 text-right font-semibold">{row.totalXP.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
