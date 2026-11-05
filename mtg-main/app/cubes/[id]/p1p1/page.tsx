import { redirect } from 'next/navigation';

export default function CubeP1P1Page({ params }: { params: { id: string } }) {
  redirect(`/cubes/${params.id}/games`);
}
